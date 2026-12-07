-- Shows each chat member's progress on today's round (Not started / Drawing / Done)
-- without revealing the drawings themselves. Members of the chat only.
-- Run after 20261207030000_doodl_chats.sql.
create function public.chat_round_status(p_round_id uuid)
returns table(user_id uuid, state text)
language sql stable security definer
set search_path = '' as $$
 select rp.user_id,
        case when s.user_id is not null then 'done'
             when ds.user_id is not null then 'drawing'
             else 'not_started' end
 from public.round_parts rp
 join public.rounds r on r.id = rp.round_id
 left join public.submissions s on s.round_id = rp.round_id and s.user_id = rp.user_id
 left join public.drawing_sessions ds on ds.round_id = rp.round_id and ds.user_id = rp.user_id
 where rp.round_id = p_round_id and public.is_circle_member(r.circle_id);
$$;
revoke execute on function public.chat_round_status(uuid) from public, anon;
grant execute on function public.chat_round_status(uuid) to authenticated;
