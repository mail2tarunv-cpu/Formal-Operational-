
create schema if not exists doodl_private;
revoke all on schema doodl_private from public, anon, authenticated;
create table if not exists public.doodl_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete cascade,
 circle_id uuid references public.circles(id) on delete cascade,
 round_id uuid references public.rounds(id) on delete cascade,
 kind text not null check (kind in ('message','friend','invite','submitted','vote','reveal','prompt','comment','reaction')),
 event_key text not null,
 created_at timestamptz not null default now(),
 read_at timestamptz,
 unique(recipient_id,event_key)
);
create index if not exists doodl_notifications_inbox on public.doodl_notifications(recipient_id,created_at desc);
alter table public.doodl_notifications enable row level security;
revoke all on public.doodl_notifications from public,anon,authenticated;
grant select,update(read_at) on public.doodl_notifications to authenticated;
create policy doodl_notification_select on public.doodl_notifications for select to authenticated using (
 recipient_id=(select auth.uid()) and
 (circle_id is null or kind='invite' or public.is_circle_member(circle_id)) and
 not exists(select 1 from public.user_blocks b where b.blocker_id=(select auth.uid()) and b.blocked_id=actor_id)
);
create policy doodl_notification_read on public.doodl_notifications for update to authenticated using (recipient_id=(select auth.uid())) with check(recipient_id=(select auth.uid()));
alter publication supabase_realtime add table public.doodl_notifications;
create or replace function doodl_private.emit_notice() returns trigger language plpgsql security definer set search_path='' as $$
declare cid uuid; rid uuid; actor uuid; target uuid; k text; ek text;
begin
 case tg_table_name
 when 'messages' then
   if new.kind <> 'user' or new.user_id is null then return new; end if;
   cid:=new.circle_id; actor:=new.user_id; k:='message'; ek:='message:'||new.id;
 when 'friendships' then
   actor:=new.added_by; target:=new.code_owner; k:='friend'; ek:='friend:'||new.user_low||':'||new.user_high;
 when 'chat_invites' then
   if new.status<>'pending' then return new; end if;
   cid:=new.circle_id; actor:=new.inviter_id; target:=new.invitee_id; k:='invite'; ek:='invite:'||cid||':'||target||':'||new.created_at;
 when 'submissions' then
   rid:=new.round_id; actor:=new.user_id; k:='submitted'; ek:='submitted:'||new.id;
   select circle_id into cid from public.rounds where id=rid;
 when 'comments' then
   actor:=new.user_id; k:='comment'; ek:='comment:'||new.id;
   select s.user_id,s.round_id,r.circle_id into target,rid,cid from public.submissions s join public.rounds r on r.id=s.round_id where s.id=new.submission_id;
 when 'reactions' then
   actor:=new.user_id; k:='reaction'; ek:='reaction:'||new.submission_id||':'||actor||':'||new.emoji;
   select s.user_id,s.round_id,r.circle_id into target,rid,cid from public.submissions s join public.rounds r on r.id=s.round_id where s.id=new.submission_id;
 else return new;
 end case;
 insert into public.doodl_notifications(recipient_id,actor_id,circle_id,round_id,kind,event_key)
 select u,actor,cid,rid,k,ek from (
  select target as u where target is not null
  union select m.user_id from public.circle_members m where target is null and m.circle_id=cid
 ) recipients where u is distinct from actor and
 (cid is null or k='invite' or exists(select 1 from public.circle_members m where m.circle_id=cid and m.user_id=u))
 and not exists(select 1 from public.user_blocks b where (b.blocker_id=u and b.blocked_id=actor) or (b.blocker_id=actor and b.blocked_id=u))
 on conflict(recipient_id,event_key) do nothing;
 return new;
end $$;
revoke all on function doodl_private.emit_notice() from public,anon,authenticated;
create trigger doodl_notice_message after insert on public.messages for each row execute function doodl_private.emit_notice();
create trigger doodl_notice_friend after insert on public.friendships for each row execute function doodl_private.emit_notice();
create trigger doodl_notice_invite after insert on public.chat_invites for each row execute function doodl_private.emit_notice();
create trigger doodl_notice_submission after insert on public.submissions for each row execute function doodl_private.emit_notice();
create trigger doodl_notice_comment after insert on public.comments for each row execute function doodl_private.emit_notice();
create trigger doodl_notice_reaction after insert on public.reactions for each row execute function doodl_private.emit_notice();
-- Reconcile time-based phases for the authenticated recipient only.
create or replace function public.sync_doodl_round_notices() returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r record; k text;
begin
 if me is null then raise exception 'Sign in first'; end if;
 for r in select rr.id,rr.circle_id,public.round_phase(rr.id) as phase
 from public.rounds rr join public.circles c on c.id=rr.circle_id
 join public.circle_members m on m.circle_id=rr.circle_id and m.user_id=me
 where rr.day >= (now() at time zone c.timezone)::date-1
 and rr.day <= (now() at time zone c.timezone)::date
 and exists(select 1 from public.round_parts p where p.round_id=rr.id and p.user_id=me)
 loop
 k:=case when r.phase='drawing' and not exists(select 1 from public.submissions s where s.round_id=r.id and s.user_id=me) then 'prompt'
 when r.phase='voting' and not exists(select 1 from public.votes v where v.round_id=r.id and v.voter_id=me) then 'vote'
 when r.phase='revealed' and exists(select 1 from public.submissions s where s.round_id=r.id) then 'reveal' end;
 if k is not null then
 insert into public.doodl_notifications(recipient_id,circle_id,round_id,kind,event_key)
 values(me,r.circle_id,r.id,k,k||':'||r.id) on conflict(recipient_id,event_key) do nothing;
 end if;
 end loop;
end $$;
revoke all on function public.sync_doodl_round_notices() from public,anon;
grant execute on function public.sync_doodl_round_notices() to authenticated;
