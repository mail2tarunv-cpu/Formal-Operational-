-- The 10-minute doodle timer pauses when the player leaves and resumes when they come back.
-- Run after 20261207060000_doodl_demo_round_flow.sql.
alter table public.drawing_sessions add column paused_at timestamptz;
alter table public.drawing_sessions add column paused_total interval not null default interval '0';

-- Internal: when this player's timer runs out, counting time spent paused.
create function public.session_end(p_round_id uuid, p_user_id uuid)
returns timestamptz language sql stable security definer
set search_path = '' as $$
 select ds.started_at + ds.duration_seconds * interval '1 second' + ds.paused_total
        + coalesce(now() - ds.paused_at, interval '0')
 from public.drawing_sessions ds where ds.round_id = p_round_id and ds.user_id = p_user_id;
$$;
revoke execute on function public.session_end(uuid, uuid) from public, anon, authenticated;

create or replace function public.drawing_deadline(p_round_id uuid)
returns timestamptz language sql stable security definer
set search_path = '' as $$
 select case when r.quick_started_at is not null
             then least(public.session_end(r.id, ds.user_id), r.quick_started_at + interval '10 minutes')
             else public.session_end(r.id, ds.user_id) end
 from public.drawing_sessions ds
 join public.rounds r on r.id = ds.round_id
 join public.circles c on c.id = r.circle_id
 where ds.round_id = p_round_id and ds.user_id = auth.uid()
   and public.is_circle_member(c.id);
$$;

create or replace function public.can_submit(p_round uuid, p_path text)
returns boolean language sql stable security definer
set search_path = '' as $$
 select exists(
  select 1 from public.rounds r join public.drawing_sessions ds
   on ds.round_id = r.id and ds.user_id = (select auth.uid())
  where r.id = p_round and public.is_circle_member(r.circle_id)
    and public.round_phase(r.id) = 'drawing'
    and now() <= public.session_end(r.id, ds.user_id) + interval '30 seconds'
    and exists(select 1 from public.round_parts rp where rp.round_id = r.id and rp.user_id = (select auth.uid()))
    and p_path like r.circle_id::text || '/' || r.id::text || '/' || (select auth.uid())::text || '/%'
 );
$$;

-- Pause my own timer (safe to call more than once).
create function public.pause_drawing_session(p_round_id uuid)
returns void language sql volatile security definer
set search_path = '' as $$
 update public.drawing_sessions set paused_at = now()
 where round_id = p_round_id and user_id = (select auth.uid()) and paused_at is null;
$$;

-- Resume my own timer and return the new deadline.
create function public.resume_drawing_session(p_round_id uuid)
returns timestamptz language plpgsql volatile security definer
set search_path = '' as $$
begin
 if public.round_phase(p_round_id) <> 'drawing' then raise exception 'Drawing is not open'; end if;
 update public.drawing_sessions
 set paused_total = paused_total + (now() - paused_at), paused_at = null
 where round_id = p_round_id and user_id = auth.uid() and paused_at is not null;
 return public.drawing_deadline(p_round_id);
end; $$;

revoke execute on function public.pause_drawing_session(uuid), public.resume_drawing_session(uuid) from public, anon;
grant execute on function public.pause_drawing_session(uuid), public.resume_drawing_session(uuid) to authenticated;
