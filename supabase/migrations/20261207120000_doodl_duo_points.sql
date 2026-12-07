-- 1-on-1 chats have no voting: each doodle submitted in a revealed 1-on-1 round earns the same 10 points.
-- A player who did not submit has no submission, so earns 0. Group rounds keep 10 points per vote received.
create or replace function public.user_points(p_user_id uuid)
returns bigint language sql stable security definer
set search_path = '' as $$
 select (
  coalesce((select sum(case when public.round_phase(v.round_id) = 'revealed' then 10 else 0 end)
            from public.submissions s join public.votes v on v.submission_id = s.id
            where s.user_id = p_user_id), 0)
  +
  coalesce((select sum(case when public.round_phase(s.round_id) = 'revealed' then 10 else 0 end)
            from public.submissions s
            join public.rounds r on r.id = s.round_id
            join public.circles c on c.id = r.circle_id
            where s.user_id = p_user_id and c.kind = 'duo'), 0)
 )::bigint;
$$;
