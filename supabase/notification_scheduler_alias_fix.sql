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
 select r.id,r.circle_id,doodl_private.scheduled_phase(r.id) phase from public.rounds r join public.circles ci on ci.id=r.circle_id
 where r.day between ((now() at time zone ci.timezone)::date-1) and (now() at time zone ci.timezone)::date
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
