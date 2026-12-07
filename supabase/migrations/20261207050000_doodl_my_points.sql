-- The signed-in player's own total points (10 per vote received on a revealed round),
-- shown as the "pts" pill on the Chats home. Run after 20261207040000_doodl_round_status.sql.
create function public.my_points()
returns bigint language sql stable security definer
set search_path = '' as $$
 select public.user_points((select auth.uid()));
$$;
revoke execute on function public.my_points() from public, anon;
grant execute on function public.my_points() to authenticated;
