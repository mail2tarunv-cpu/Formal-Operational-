-- 1-on-1 chats start immediately between friends; group chats keep the accept step.
create or replace function public.create_chat(p_name text, p_friend_ids uuid[], p_timezone text)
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
 if cardinality(ids) = 1 then
   -- Friends can start a 1-on-1 chat without asking; only group chats need an accepted invite.
   insert into public.circle_members(circle_id, user_id) values(cid, ids[1]);
 else
   insert into public.chat_invites(circle_id, invitee_id, inviter_id)
   select cid, x, me from unnest(ids) x;
 end if;
 return cid;
end; $$;
