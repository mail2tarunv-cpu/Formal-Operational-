-- Likes on doodle comments. One like per person per comment; members of the chat only.
create table public.comment_likes (
 comment_id uuid not null references public.comments(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key (comment_id, user_id)
);
alter table public.comment_likes enable row level security;
revoke all on public.comment_likes from anon, authenticated;

create function public.toggle_comment_like(p_comment_id uuid)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); cid uuid; removed integer;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select r.circle_id into cid from public.comments c
   join public.submissions s on s.id = c.submission_id
   join public.rounds r on r.id = s.round_id where c.id = p_comment_id;
 if cid is null or not public.is_circle_member(cid) then raise exception 'Comment unavailable'; end if;
 delete from public.comment_likes where comment_id = p_comment_id and user_id = me;
 get diagnostics removed = row_count;
 if removed > 0 then return false; end if;
 insert into public.comment_likes(comment_id, user_id) values(p_comment_id, me);
 return true;
end; $$;

create function public.list_comment_likes(p_submission_id uuid)
returns table(comment_id uuid, count integer, mine boolean)
language sql stable security definer set search_path = '' as $$
 select l.comment_id, count(*)::integer, bool_or(l.user_id = (select auth.uid()))
 from public.comment_likes l
 join public.comments c on c.id = l.comment_id
 join public.submissions s on s.id = c.submission_id
 join public.rounds r on r.id = s.round_id
 where c.submission_id = p_submission_id and public.is_circle_member(r.circle_id)
   and not exists(select 1 from public.user_blocks b
        where b.blocker_id = (select auth.uid()) and b.blocked_id = l.user_id)
 group by l.comment_id;
$$;
revoke execute on function public.toggle_comment_like(uuid), public.list_comment_likes(uuid) from public, anon;
grant execute on function public.toggle_comment_like(uuid), public.list_comment_likes(uuid) to authenticated;
