-- Leaderboard for a 1-on-1 chat: points earned in this chat (10 per submitted doodle once revealed)
-- and each person's total across all chats. Members only.
create function public.duo_leaderboard(p_circle_id uuid)
returns table(user_id uuid, chat_points bigint, total_points bigint)
language sql stable security definer
set search_path = '' as $$
 select m.user_id,
   coalesce((select sum(case when public.round_phase(s.round_id) = 'revealed' then 10 else 0 end)
             from public.submissions s join public.rounds r on r.id = s.round_id
             where s.user_id = m.user_id and r.circle_id = p_circle_id), 0)::bigint,
   public.user_points(m.user_id)
 from public.circle_members m
 where m.circle_id = p_circle_id and public.is_circle_member(p_circle_id)
 order by 2 desc, m.user_id;
$$;
revoke execute on function public.duo_leaderboard(uuid) from public, anon;
grant execute on function public.duo_leaderboard(uuid) to authenticated;
