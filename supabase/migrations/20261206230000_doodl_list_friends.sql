-- Lists the caller's friends (with points) for the New chat screen.
-- Run after 20261206210000_doodl_friend_codes.sql.
create function public.list_friends()
returns table (friend_id uuid, display_name text, points bigint, created_at timestamptz)
language sql stable security definer
set search_path = '' as $$
 select p.id, p.display_name, public.user_points(p.id), f.created_at
 from public.friendships f
 join public.profiles p
   on p.id = case when f.user_low = (select auth.uid()) then f.user_high else f.user_low end
 where (select auth.uid()) in (f.user_low, f.user_high)
   and not exists (
     select 1 from public.user_blocks b
     where (b.blocker_id = (select auth.uid()) and b.blocked_id = p.id)
        or (b.blocker_id = p.id and b.blocked_id = (select auth.uid())))
 order by public.user_points(p.id) desc, p.display_name;
$$;
revoke execute on function public.list_friends() from public, anon;
grant execute on function public.list_friends() to authenticated;
