-- Prototype round flow: a round ends when everyone has finished, not at a fixed clock time.
--   drawing  -> until every member has added their doodle
--   voting   -> (groups of 3+) until every member has voted
--   revealed -> results are in
-- A round that is still open when the next day starts (7 AM) is revealed so old rounds never get stuck.
-- Quick rounds keep their own 10 + 5 minute clock. Run after 20261207050000_doodl_my_points.sql.
create or replace function public.round_phase(p_round_id uuid)
returns text language plpgsql stable security definer
set search_path = '' as $$
declare t record; reveal timestamptz; parts integer; subs integer; cast_votes integer;
begin
 select r.day, r.quick_started_at, c.timezone, c.id as circle_id, c.player_count into t
 from public.rounds r join public.circles c on c.id = r.circle_id where r.id = p_round_id;
 if t is null or not public.is_circle_member(t.circle_id) then return 'none'; end if;
 if t.quick_started_at is not null then
   if now() < t.quick_started_at + interval '10 minutes' then return 'drawing'; end if;
   if t.player_count >= 3 and now() < t.quick_started_at + interval '15 minutes' then return 'voting'; end if;
   return 'revealed';
 end if;
 reveal := ((t.day + 1)::timestamp + interval '7 hours') at time zone t.timezone;
 if now() >= reveal then return 'revealed'; end if;
 select count(*) into parts from public.round_parts where round_id = p_round_id;
 select count(*) into subs from public.submissions where round_id = p_round_id;
 if parts < least(2, t.player_count) or subs < parts then return 'drawing'; end if;
 if t.player_count >= 3 then
   select count(*) into cast_votes from public.votes where round_id = p_round_id;
   if cast_votes < parts then return 'voting'; end if;
 end if;
 return 'revealed';
end; $$;

-- A person's drawing deadline is their own timer (5, 7 or 10 minutes); there is no 7 PM cut-off.
create or replace function public.drawing_deadline(p_round_id uuid)
returns timestamptz language sql stable security definer
set search_path = '' as $$
 select case when r.quick_started_at is not null
             then least(ds.started_at + ds.duration_seconds * interval '1 second', r.quick_started_at + interval '10 minutes')
             else ds.started_at + ds.duration_seconds * interval '1 second' end
 from public.drawing_sessions ds
 join public.rounds r on r.id = ds.round_id
 join public.circles c on c.id = r.circle_id
 where ds.round_id = p_round_id and ds.user_id = auth.uid()
   and public.is_circle_member(c.id);
$$;
