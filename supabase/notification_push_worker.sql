
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
alter table public.push_subscriptions add column if not exists last_seen_at timestamptz;
alter table public.push_subscriptions add column if not exists foreground boolean not null default false;
create table if not exists public.doodl_notification_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 messages boolean not null default true,
 reminders boolean not null default true,
 drawing_updates boolean not null default true,
 quiet_hours boolean not null default true
);
alter table public.doodl_notification_preferences enable row level security;
revoke all on public.doodl_notification_preferences from public,anon,authenticated;
grant select,insert,update on public.doodl_notification_preferences to authenticated;
create policy doodl_pref_self on public.doodl_notification_preferences for all to authenticated
 using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create table doodl_private.push_attempts (
 notice_id uuid not null references public.doodl_notifications(id) on delete cascade,
 endpoint text not null references public.push_subscriptions(endpoint) on delete cascade,
 attempted_at timestamptz not null default now(),
 status text not null default 'claimed',
 primary key(notice_id,endpoint)
);
create table doodl_private.push_configuration (
 singleton boolean primary key default true check(singleton),
 public_key text not null
);
do $$begin
 if not exists(select 1 from vault.secrets where name='doodl_push_scheduler_token') then
 perform vault.create_secret(replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),'doodl_push_scheduler_token','Doodl internal scheduled delivery authentication');
 end if;
end$$;
-- Only a server using the service role can bootstrap or read signing material.
create or replace function public.doodl_push_worker_config(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or not exists(select 1 from vault.decrypted_secrets where name='doodl_push_scheduler_token' and decrypted_secret=p_token) then return null; end if;
 return jsonb_build_object('public_key',(select public_key from doodl_private.push_configuration where singleton),
 'private_key',(select decrypted_secret from vault.decrypted_secrets where name='doodl_vapid_private'));
end $$;
revoke all on function public.doodl_push_worker_config(text) from public,anon,authenticated;
grant execute on function public.doodl_push_worker_config(text) to service_role;
create or replace function public.doodl_push_bootstrap(p_token text,p_public text,p_private text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if public.doodl_push_worker_config(p_token) is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(83465210);
 if not exists(select 1 from doodl_private.push_configuration) then
 perform vault.create_secret(p_private,'doodl_vapid_private','Doodl web push signing key');
 insert into doodl_private.push_configuration(public_key) values(p_public);
 end if;
 return true;
end $$;
revoke all on function public.doodl_push_bootstrap(text,text,text) from public,anon,authenticated;
grant execute on function public.doodl_push_bootstrap(text,text,text) to service_role;
create or replace function public.doodl_push_public_key() returns text language sql stable security definer set search_path='' as $$
 select public_key from doodl_private.push_configuration where singleton and (select auth.uid()) is not null;
$$;
revoke all on function public.doodl_push_public_key() from public,anon;
grant execute on function public.doodl_push_public_key() to authenticated;
-- Determine round phase without impersonating a user; mirrors the existing game logic.
create or replace function doodl_private.scheduled_phase(p_round uuid) returns text language plpgsql stable security definer set search_path='' as $$
declare t record; parts int; subs int; votes int;
begin
 select r.day,r.quick_started_at,c.timezone,c.player_count into t from public.rounds r join public.circles c on c.id=r.circle_id where r.id=p_round;
 if t is null then return 'none'; end if;
 if t.quick_started_at is not null then
  if now()<t.quick_started_at+interval '10 minutes' then return 'drawing'; end if;
  if t.player_count>=3 and now()<t.quick_started_at+interval '15 minutes' then return 'voting'; end if;
  return 'revealed';
 end if;
 if now()>=((t.day+1)::timestamp+interval '7 hours') at time zone t.timezone then return 'revealed'; end if;
 select count(*) into parts from public.round_parts where round_id=p_round;
 select count(*) into subs from public.submissions where round_id=p_round;
 if parts<least(2,t.player_count) or subs<parts then return 'drawing'; end if;
 if t.player_count>=3 then select count(*) into votes from public.votes where round_id=p_round; if votes<parts then return 'voting'; end if; end if;
 return 'revealed';
end $$;
revoke all on function doodl_private.scheduled_phase(uuid) from public,anon,authenticated;
-- Create today's round for groups with an opted-in device even while all apps are closed.
create or replace function doodl_private.scheduled_round_notices() returns void language plpgsql security definer set search_path='' as $$
declare c record; rd date; rid uuid; player record; idx int;
begin
 for c in select ci.id,ci.timezone from public.circles ci
 where (select count(*) from public.circle_members m where m.circle_id=ci.id)>=2
 and exists(select 1 from public.circle_members m join public.push_subscriptions s on s.user_id=m.user_id where m.circle_id=ci.id)
 loop
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(c.id::text,0));
 rd:=((now() at time zone c.timezone)-interval '7 hours')::date;
 select id into rid from public.rounds where circle_id=c.id and day=rd;
 if rid is null then
 insert into public.rounds(circle_id,day,theme_index) values(c.id,rd,(((rd-date '2020-01-01')%12)+12)%12) on conflict(circle_id,day) do nothing returning id into rid;
 if rid is null then select id into rid from public.rounds where circle_id=c.id and day=rd; end if;
 end if;
 for player in select m.user_id from public.circle_members m where m.circle_id=c.id and not exists(select 1 from public.round_parts p where p.round_id=rid and p.user_id=m.user_id) order by m.joined_at,m.user_id loop
 select n into idx from pg_catalog.generate_series(0,4) n where not exists(select 1 from public.round_parts p where p.round_id=rid and p.prompt_index=n) order by n limit 1;
 if idx is not null then insert into public.round_parts(round_id,user_id,prompt_index) values(rid,player.user_id,idx) on conflict(round_id,user_id) do nothing; end if;
 end loop;
 end loop;
 with phases as (
 select r.id,r.circle_id,doodl_private.scheduled_phase(r.id) phase from public.rounds r join public.circles c on c.id=r.circle_id
 where r.day between ((now() at time zone c.timezone)::date-1) and (now() at time zone c.timezone)::date
 and (select count(*) from public.circle_members m where m.circle_id=r.circle_id)>=2
 ), wanted as (
 select m.user_id,p.id,p.circle_id,case
 when p.phase='drawing' and not exists(select 1 from public.submissions s where s.round_id=p.id and s.user_id=m.user_id) then 'prompt'
 when p.phase='voting' and not exists(select 1 from public.votes v where v.round_id=p.id and v.voter_id=m.user_id) then 'vote'
 when p.phase='revealed' and exists(select 1 from public.submissions s where s.round_id=p.id) then 'reveal'
 end kind from phases p join public.round_parts m on m.round_id=p.id
 join public.circle_members cm on cm.circle_id=p.circle_id and cm.user_id=m.user_id
 )
 insert into public.doodl_notifications(recipient_id,circle_id,round_id,kind,event_key)
 select user_id,circle_id,id,kind,kind||':'||id from wanted where kind is not null
 on conflict(recipient_id,event_key) do nothing;
end $$;
revoke all on function doodl_private.scheduled_round_notices() from public,anon,authenticated;
-- Claim up to one notification per device and conversation in each delivery pass.
create or replace function public.doodl_push_claim(p_token text) returns table(notice_id uuid,endpoint text,p256dh text,auth text,kind text,circle_id uuid,recipient_id uuid) language plpgsql security definer set search_path='' as $$
begin
 if public.doodl_push_worker_config(p_token) is null then return; end if;
 perform pg_catalog.pg_advisory_xact_lock(83465211);
 perform doodl_private.scheduled_round_notices();
 return query with eligible as (
 select distinct on (s.endpoint,coalesce(n.circle_id::text,n.kind)) n.id,n.kind,n.circle_id,n.recipient_id,s.endpoint,s.p256dh,s.auth
 from public.doodl_notifications n join public.push_subscriptions s on s.user_id=n.recipient_id
 left join public.doodl_notification_preferences p on p.user_id=n.recipient_id
 where n.read_at is null and n.created_at>=greatest(s.created_at,now()-interval '10 minutes')
 and n.kind in ('message','friend','invite','prompt','vote','reveal','comment')
 and not(s.foreground and coalesce(s.last_seen_at, '-infinity'::timestamptz)>now()-interval '45 seconds')
 and (not coalesce(p.quiet_hours,true) or extract(hour from now() at time zone (case when exists(select 1 from pg_catalog.pg_timezone_names z where z.name=s.timezone) then s.timezone else 'America/New_York' end))>=8 and extract(hour from now() at time zone (case when exists(select 1 from pg_catalog.pg_timezone_names z where z.name=s.timezone) then s.timezone else 'America/New_York' end))<21)
 and case when n.kind in ('message','friend','invite') then coalesce(p.messages,true) when n.kind='prompt' then coalesce(p.reminders,true) else coalesce(p.drawing_updates,true) end
 and (n.circle_id is null or (n.kind='invite' and exists(select 1 from public.chat_invites i where i.circle_id=n.circle_id and i.invitee_id=n.recipient_id and i.status='pending')) or (n.kind<>'invite' and exists(select 1 from public.circle_members m where m.circle_id=n.circle_id and m.user_id=n.recipient_id)))
 and not exists(select 1 from public.user_blocks b where (b.blocker_id=n.recipient_id and b.blocked_id=n.actor_id) or (b.blocker_id=n.actor_id and b.blocked_id=n.recipient_id))
 and not exists(select 1 from doodl_private.push_attempts a where a.notice_id=n.id and a.endpoint=s.endpoint)
 order by s.endpoint,coalesce(n.circle_id::text,n.kind),n.created_at desc limit 60
 ), claimed as (
 insert into doodl_private.push_attempts(notice_id,endpoint) select e.id,e.endpoint from eligible e
 on conflict do nothing returning push_attempts.notice_id,push_attempts.endpoint
 )
 select e.id,e.endpoint,e.p256dh,e.auth,e.kind,e.circle_id,e.recipient_id from eligible e join claimed a on a.notice_id=e.id and a.endpoint=e.endpoint;
end $$;
revoke all on function public.doodl_push_claim(text) from public,anon,authenticated;
grant execute on function public.doodl_push_claim(text) to service_role;
create or replace function public.doodl_push_finish(p_token text,p_notice uuid,p_endpoint text,p_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.doodl_push_worker_config(p_token) is null then return; end if;
 update doodl_private.push_attempts set status=left(p_status,40) where notice_id=p_notice and endpoint=p_endpoint;
 if p_status='expired' then delete from public.push_subscriptions where endpoint=p_endpoint; end if;
end $$;
revoke all on function public.doodl_push_finish(text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.doodl_push_finish(text,uuid,text,text) to service_role;
