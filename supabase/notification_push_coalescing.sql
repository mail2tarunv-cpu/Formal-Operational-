alter table doodl_private.push_attempts add column if not exists attempts integer not null default 1;
create or replace function public.doodl_push_claim(p_token text) returns table(notice_id uuid,endpoint text,p256dh text,auth text,kind text,circle_id uuid,recipient_id uuid) language plpgsql security definer set search_path='' as $$
begin
 if public.doodl_push_worker_config(p_token) is null then return; end if;
 perform pg_catalog.pg_advisory_xact_lock(83465211);
 perform doodl_private.scheduled_round_notices();
 return query with eligible as (
 select distinct on (s.endpoint,case when n.kind='message' then 'chat:'||n.circle_id::text else n.kind||':'||coalesce(n.circle_id::text,'') end) n.id,n.kind,n.circle_id,n.recipient_id,s.endpoint,s.p256dh,s.auth
 from public.doodl_notifications n join public.push_subscriptions s on s.user_id=n.recipient_id
 left join public.doodl_notification_preferences p on p.user_id=n.recipient_id
 where n.read_at is null and n.created_at>=greatest(s.created_at,now()-interval '10 minutes')
 and n.kind in ('message','friend','invite','prompt','vote','reveal','comment')
 and not(s.foreground and coalesce(s.last_seen_at, '-infinity'::timestamptz)>now()-interval '45 seconds')
 and (not coalesce(p.quiet_hours,true) or extract(hour from now() at time zone (case when exists(select 1 from pg_catalog.pg_timezone_names z where z.name=s.timezone) then s.timezone else 'America/New_York' end))>=8 and extract(hour from now() at time zone (case when exists(select 1 from pg_catalog.pg_timezone_names z where z.name=s.timezone) then s.timezone else 'America/New_York' end))<21)
 and case when n.kind in ('message','friend','invite') then coalesce(p.messages,true) when n.kind='prompt' then coalesce(p.reminders,true) else coalesce(p.drawing_updates,true) end
 and (n.circle_id is null or (n.kind='invite' and exists(select 1 from public.chat_invites i where i.circle_id=n.circle_id and i.invitee_id=n.recipient_id and i.status='pending')) or (n.kind<>'invite' and exists(select 1 from public.circle_members m where m.circle_id=n.circle_id and m.user_id=n.recipient_id)))
 and not exists(select 1 from public.user_blocks b where (b.blocker_id=n.recipient_id and b.blocked_id=n.actor_id) or (b.blocker_id=n.actor_id and b.blocked_id=n.recipient_id))
 and (n.kind<>'prompt' or (doodl_private.scheduled_phase(n.round_id)='drawing' and not exists(select 1 from public.submissions x where x.round_id=n.round_id and x.user_id=n.recipient_id)))
 and (n.kind<>'vote' or (doodl_private.scheduled_phase(n.round_id)='voting' and not exists(select 1 from public.votes x where x.round_id=n.round_id and x.voter_id=n.recipient_id)))
 and not exists(select 1 from doodl_private.push_attempts a where a.notice_id=n.id and a.endpoint=s.endpoint and not(a.attempts<3 and a.status in ('failed','claimed') and a.attempted_at<now()-interval '2 minutes'))
 and not exists(select 1 from doodl_private.push_attempts a join public.doodl_notifications prior on prior.id=a.notice_id where a.endpoint=s.endpoint and a.status='sent' and n.kind='message' and prior.kind='message' and prior.circle_id=n.circle_id and prior.created_at>=n.created_at)
 order by s.endpoint,case when n.kind='message' then 'chat:'||n.circle_id::text else n.kind||':'||coalesce(n.circle_id::text,'') end,n.created_at desc limit 24
 ), claimed as (
 insert into doodl_private.push_attempts(notice_id,endpoint) select e.id,e.endpoint from eligible e
 on conflict on constraint push_attempts_pkey do update set attempted_at=now(),status='claimed',attempts=doodl_private.push_attempts.attempts+1
 returning push_attempts.notice_id,push_attempts.endpoint
 )
 select e.id,e.endpoint,e.p256dh,e.auth,e.kind,e.circle_id,e.recipient_id from eligible e join claimed a on a.notice_id=e.id and a.endpoint=e.endpoint;
end $$;
revoke all on function public.doodl_push_claim(text) from public,anon,authenticated;
grant execute on function public.doodl_push_claim(text) to service_role;
