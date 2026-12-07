-- Chats with friends. A chat is a room (circle) that is created from your friends list.
-- Friends are invited and must accept before they can see anything in the chat.
-- Run after 20261206230000_doodl_list_friends.sql.

-- 1. Up to four people per chat. Rooms of three or more people vote on each round.
alter table public.circles drop constraint if exists circles_player_count_check;
alter table public.circles add constraint circles_player_count_check check (player_count between 1 and 4);

create or replace function public.round_phase(p_round_id uuid)
returns text language plpgsql stable security definer
set search_path = '' as $$
declare t record; opening timestamptz; voting timestamptz; reveal timestamptz;
begin
 select r.day, r.quick_started_at, c.timezone, c.id as circle_id, c.player_count into t
 from public.rounds r join public.circles c on c.id = r.circle_id where r.id = p_round_id;
 if t is null or not public.is_circle_member(t.circle_id) then return 'none'; end if;
 if t.quick_started_at is not null then
   if now() < t.quick_started_at + interval '10 minutes' then return 'drawing'; end if;
   if t.player_count >= 3 and now() < t.quick_started_at + interval '15 minutes' then return 'voting'; end if;
   return 'revealed';
 end if;
 opening := (t.day::timestamp + interval '7 hours') at time zone t.timezone;
 voting  := (t.day::timestamp + interval '19 hours') at time zone t.timezone;
 reveal  := ((t.day + 1)::timestamp + interval '7 hours') at time zone t.timezone;
 return case when now() < opening then 'upcoming'
             when now() < voting then 'drawing'
             when t.player_count >= 3 and now() < reveal then 'voting'
             else 'revealed' end;
end; $$;

create or replace function public.cast_vote(p_round_id uuid, p_submission_id uuid)
returns void language plpgsql volatile security definer
set search_path = '' as $$
declare target_user uuid; circle_size integer;
begin
 if public.round_phase(p_round_id) <> 'voting' then raise exception 'Voting is closed'; end if;
 select c.player_count into circle_size
 from public.rounds r join public.circles c on c.id = r.circle_id where r.id = p_round_id;
 if circle_size < 3 then raise exception 'Voting is only available in a group chat'; end if;
 select s.user_id into target_user from public.submissions s
 where s.id = p_submission_id and s.round_id = p_round_id;
 if target_user is null then raise exception 'Drawing unavailable'; end if;
 if target_user = auth.uid() then raise exception 'Cannot vote for yourself'; end if;
 insert into public.votes(round_id, voter_id, submission_id)
 values(p_round_id, auth.uid(), p_submission_id)
 on conflict(round_id, voter_id) do update
 set submission_id = excluded.submission_id, cast_at = now();
end; $$;

-- 2. Messages can come from the app itself ("Doodl Connect"): no user, tied to a round.
alter table public.messages alter column user_id drop not null;
alter table public.messages add column kind text not null default 'user' check (kind in ('user','system'));
alter table public.messages add column round_id uuid references public.rounds(id) on delete cascade;
alter table public.messages add constraint messages_system_has_no_user check ((kind = 'system') = (user_id is null));
create unique index messages_one_result_per_round on public.messages(circle_id, round_id)
 where kind = 'system' and round_id is not null;
-- Existing policies already stop clients from inserting rows with user_id null.

-- 3. Who has read a chat up to when (for the "New" badge).
create table public.chat_reads (
 circle_id uuid not null references public.circles(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 last_read_at timestamptz not null default now(),
 primary key (circle_id, user_id)
);
alter table public.chat_reads enable row level security;
create policy chat_reads_own on public.chat_reads for select to authenticated
using (user_id = (select auth.uid()));
revoke all on public.chat_reads from anon, authenticated;
grant select on public.chat_reads to authenticated;

-- 4. Chat invitations. Nobody joins a chat until they accept.
create table public.chat_invites (
 circle_id uuid not null references public.circles(id) on delete cascade,
 invitee_id uuid not null references auth.users(id) on delete cascade,
 inviter_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check (status in ('pending','accepted','declined')),
 created_at timestamptz not null default now(),
 responded_at timestamptz,
 primary key (circle_id, invitee_id),
 check (invitee_id <> inviter_id)
);
create index chat_invites_invitee_idx on public.chat_invites(invitee_id) where status = 'pending';
alter table public.chat_invites enable row level security;
create policy chat_invites_own on public.chat_invites for select to authenticated
using (invitee_id = (select auth.uid()));
revoke all on public.chat_invites from anon, authenticated;
grant select on public.chat_invites to authenticated;
alter publication supabase_realtime add table public.chat_invites;

-- 5. Internal: are two people friends and not blocking each other?
create function public.can_chat_with(p_a uuid, p_b uuid)
returns boolean language sql stable security definer
set search_path = '' as $$
 select p_a <> p_b
  and exists(select 1 from public.friendships f
             where f.user_low = least(p_a, p_b) and f.user_high = greatest(p_a, p_b))
  and not exists(select 1 from public.user_blocks b
             where (b.blocker_id = p_a and b.blocked_id = p_b) or (b.blocker_id = p_b and b.blocked_id = p_a));
$$;
revoke execute on function public.can_chat_with(uuid, uuid) from public, anon, authenticated;

-- 6. Start a chat with friends. One friend = 1-on-1. Two or three friends = group.
create function public.create_chat(p_name text, p_friend_ids uuid[], p_timezone text)
returns uuid language plpgsql volatile security definer
set search_path = '' as $$
declare me uuid := auth.uid(); ids uuid[]; fid uuid; cid uuid; chat_name text; friend_name text; open_invites integer;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select coalesce(array_agg(distinct x), '{}') into ids from unnest(coalesce(p_friend_ids, '{}')) x where x is not null and x <> me;
 if cardinality(ids) < 1 then raise exception 'Choose at least one friend'; end if;
 if cardinality(ids) > 3 then raise exception 'A chat can have up to 4 people'; end if;
 if not exists(select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then raise exception 'Unknown timezone'; end if;
 foreach fid in array ids loop
   if not public.can_chat_with(me, fid) then raise exception 'You can only start chats with your friends'; end if;
 end loop;
 select count(*) into open_invites from public.chat_invites where inviter_id = me and status = 'pending';
 if open_invites + cardinality(ids) > 30 then raise exception 'Too many chat invitations are waiting. Try again later.'; end if;

 if cardinality(ids) = 1 then
   -- A pair only ever has one 1-on-1 chat.
   select c.id into cid from public.circles c
   where c.kind = 'duo'
     and exists(select 1 from public.circle_members m where m.circle_id = c.id and m.user_id = me)
     and (exists(select 1 from public.circle_members m where m.circle_id = c.id and m.user_id = ids[1])
          or exists(select 1 from public.chat_invites i where i.circle_id = c.id and i.invitee_id = ids[1] and i.status = 'pending'))
   limit 1;
   if cid is not null then return cid; end if;
   select p.display_name into friend_name from public.profiles p where p.id = ids[1];
   chat_name := coalesce(friend_name, 'Chat');
 else
   chat_name := btrim(coalesce(p_name, ''));
   if char_length(chat_name) not between 2 and 48 then raise exception 'Name your group chat (2-48 characters)'; end if;
 end if;

 insert into public.circles(name, kind, player_count, timezone, owner_id)
 values(chat_name, case when cardinality(ids) = 1 then 'duo' else 'group' end, cardinality(ids) + 1, p_timezone, me)
 returning id into cid;
 insert into public.circle_members(circle_id, user_id) values(cid, me);
 insert into public.chat_invites(circle_id, invitee_id, inviter_id)
 select cid, x, me from unnest(ids) x;
 return cid;
end; $$;

-- 7. Invitations waiting for me.
create function public.list_chat_invites()
returns table(circle_id uuid, kind text, name text, inviter_id uuid, inviter_name text, member_count integer, created_at timestamptz)
language sql stable security definer
set search_path = '' as $$
 select i.circle_id, c.kind, c.name, i.inviter_id, p.display_name,
        (select count(*)::integer from public.circle_members m where m.circle_id = c.id), i.created_at
 from public.chat_invites i
 join public.circles c on c.id = i.circle_id
 join public.profiles p on p.id = i.inviter_id
 where i.invitee_id = (select auth.uid()) and i.status = 'pending'
   and not exists(select 1 from public.user_blocks b
        where (b.blocker_id = i.invitee_id and b.blocked_id = i.inviter_id)
           or (b.blocker_id = i.inviter_id and b.blocked_id = i.invitee_id))
 order by i.created_at desc;
$$;

-- 8. Accept or decline. Returns true when the person joined.
create function public.respond_chat_invite(p_circle_id uuid, p_accept boolean)
returns boolean language plpgsql volatile security definer
set search_path = '' as $$
declare me uuid := auth.uid(); inv record; cap integer; members integer; my_name text;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select * into inv from public.chat_invites where circle_id = p_circle_id and invitee_id = me for update;
 if inv is null or inv.status <> 'pending' then return false; end if;
 if not p_accept then
   update public.chat_invites set status = 'declined', responded_at = now() where circle_id = p_circle_id and invitee_id = me;
   -- A 1-on-1 chat nobody joined is removed; groups carry on without them.
   if not exists(select 1 from public.circle_members m where m.circle_id = p_circle_id and m.user_id <> inv.inviter_id)
      and not exists(select 1 from public.chat_invites i where i.circle_id = p_circle_id and i.status = 'pending')
      and exists(select 1 from public.circles c where c.id = p_circle_id and c.kind = 'duo') then
     delete from public.circles where id = p_circle_id;
   end if;
   return false;
 end if;
 select c.player_count into cap from public.circles c where c.id = p_circle_id for update;
 select count(*) into members from public.circle_members where circle_id = p_circle_id;
 if members >= cap then raise exception 'This chat is full'; end if;
 insert into public.circle_members(circle_id, user_id) values(p_circle_id, me) on conflict do nothing;
 update public.chat_invites set status = 'accepted', responded_at = now() where circle_id = p_circle_id and invitee_id = me;
 select display_name into my_name from public.profiles where id = me;
 insert into public.messages(circle_id, user_id, kind, body)
 values(p_circle_id, null, 'system', coalesce(my_name, 'Someone') || ' joined the chat');
 -- Their own join notice is not "new" to them.
 insert into public.chat_reads(circle_id, user_id, last_read_at) values(p_circle_id, me, now())
 on conflict(circle_id, user_id) do update set last_read_at = now();
 return true;
end; $$;

-- 9. Mark a chat as read.
create function public.mark_chat_read(p_circle_id uuid)
returns void language plpgsql volatile security definer
set search_path = '' as $$
begin
 if not public.is_circle_member(p_circle_id) then return; end if;
 insert into public.chat_reads(circle_id, user_id, last_read_at) values(p_circle_id, auth.uid(), now())
 on conflict(circle_id, user_id) do update set last_read_at = now();
end; $$;

-- 10. Post the "results" message for the latest finished round, once. Called when someone opens the chat.
create function public.post_round_results(p_circle_id uuid)
returns void language plpgsql volatile security definer
set search_path = '' as $$
declare r record; top_votes integer; names text; winners integer; reveal_at timestamptz;
begin
 if not public.is_circle_member(p_circle_id) then return; end if;
 if not exists(select 1 from public.circles where id = p_circle_id and player_count >= 3) then return; end if;
 select rr.id, rr.day, rr.quick_started_at, c.timezone into r
 from public.rounds rr join public.circles c on c.id = rr.circle_id
 where rr.circle_id = p_circle_id and public.round_phase(rr.id) = 'revealed'
   and exists(select 1 from public.votes v where v.round_id = rr.id)
 order by rr.day desc limit 1;
 if r is null then return; end if;
 with tally as (
   select s.user_id, count(v.voter_id)::integer as n
   from public.submissions s left join public.votes v on v.submission_id = s.id
   where s.round_id = r.id group by s.user_id)
 select max(n), count(*) filter (where n = (select max(n) from tally)),
        string_agg(p.display_name, ' and ' order by p.display_name) filter (where n = (select max(n) from tally))
 into top_votes, winners, names
 from tally t join public.profiles p on p.id = t.user_id;
 if top_votes is null or top_votes = 0 then return; end if;
 reveal_at := case when r.quick_started_at is not null then r.quick_started_at + interval '15 minutes'
                   else ((r.day + 1)::timestamp + interval '7 hours') at time zone r.timezone end;
 insert into public.messages(circle_id, user_id, kind, round_id, body, created_at)
 values(p_circle_id, null, 'system', r.id,
   case when winners = 1 then names || ' won the round with ' || top_votes || case when top_votes = 1 then ' vote' else ' votes' end
        else names || ' tied for the win with ' || top_votes || case when top_votes = 1 then ' vote each' else ' votes each' end end,
   reveal_at)
 on conflict (circle_id, round_id) where kind = 'system' and round_id is not null do nothing;
end; $$;

-- 11. The chat list: one row per chat I belong to, with everything the home screen shows.
create function public.list_chats()
returns table(
 circle_id uuid, name text, kind text, player_count integer, owner_id uuid,
 member_count integer, pending_count integer, other_user_id uuid, other_name text,
 round_id uuid, theme_index integer, phase text, has_part boolean, has_drawn boolean, has_voted boolean,
 unread_count integer, last_body text, last_kind text, last_sender_id uuid, last_sender_name text,
 last_at timestamptz, created_at timestamptz)
language plpgsql volatile security definer
set search_path = '' as $$
declare me uuid := auth.uid(); c record;
begin
 if me is null then raise exception 'Sign in first'; end if;
 for c in select m.circle_id from public.circle_members m where m.user_id = me loop
   perform public.ensure_daily_round(c.circle_id);
   perform public.post_round_results(c.circle_id);
 end loop;
 return query
 select ci.id, ci.name, ci.kind, ci.player_count, ci.owner_id,
  (select count(*)::integer from public.circle_members x where x.circle_id = ci.id),
  (select count(*)::integer from public.chat_invites i where i.circle_id = ci.id and i.status = 'pending'),
  oth.uid, op.display_name,
  r.id, r.theme_index, public.round_phase(r.id),
  exists(select 1 from public.round_parts rp where rp.round_id = r.id and rp.user_id = me),
  exists(select 1 from public.submissions s where s.round_id = r.id and s.user_id = me),
  exists(select 1 from public.votes v where v.round_id = r.id and v.voter_id = me),
  (select count(*)::integer from public.messages mm
    where mm.circle_id = ci.id and mm.user_id is distinct from me
      and mm.created_at > coalesce(cr.last_read_at, '-infinity'::timestamptz)
      and not exists(select 1 from public.user_blocks b where b.blocker_id = me and b.blocked_id = mm.user_id)),
  lm.body, lm.kind, lm.user_id,
  case when lm.kind = 'system' then 'Doodl Connect' else lp.display_name end,
  lm.created_at, ci.created_at
 from public.circles ci
 join public.circle_members mine on mine.circle_id = ci.id and mine.user_id = me
 left join lateral (select rr.* from public.rounds rr where rr.circle_id = ci.id order by rr.day desc limit 1) r on true
 left join lateral (
   select coalesce(
     (select x.user_id from public.circle_members x where x.circle_id = ci.id and x.user_id <> me order by x.joined_at limit 1),
     (select i.invitee_id from public.chat_invites i where i.circle_id = ci.id and i.status = 'pending' order by i.created_at limit 1)) as uid) oth on true
 left join public.profiles op on op.id = oth.uid
 left join public.chat_reads cr on cr.circle_id = ci.id and cr.user_id = me
 left join lateral (
   select mm.body, mm.kind, mm.user_id, mm.created_at from public.messages mm
   where mm.circle_id = ci.id
     and not exists(select 1 from public.user_blocks b where b.blocker_id = me and b.blocked_id = mm.user_id)
   order by mm.created_at desc limit 1) lm on true
 left join public.profiles lp on lp.id = lm.user_id
 order by coalesce(lm.created_at, ci.created_at) desc;
end; $$;

-- 12. Rooms and join codes are retired. Existing rooms stay and open as group chats.
revoke execute on function public.create_circle(text, integer, text) from authenticated;
revoke execute on function public.join_circle(text) from authenticated;

revoke execute on function public.create_chat(text, uuid[], text) from public, anon;
revoke execute on function public.list_chat_invites() from public, anon;
revoke execute on function public.respond_chat_invite(uuid, boolean) from public, anon;
revoke execute on function public.mark_chat_read(uuid) from public, anon;
revoke execute on function public.post_round_results(uuid) from public, anon;
revoke execute on function public.list_chats() from public, anon;
grant execute on function public.create_chat(text, uuid[], text), public.list_chat_invites(),
 public.respond_chat_invite(uuid, boolean), public.mark_chat_read(uuid),
 public.post_round_results(uuid), public.list_chats() to authenticated;
