-- Submitted doodles are visible to chat members right away, so friends can react and comment
-- without waiting for everyone to finish. Voting and results stay phase-gated.
create or replace function public.can_read_art(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(
  select 1 from public.submissions s join public.rounds r on r.id = s.round_id
  where s.storage_path = p_path and public.is_circle_member(r.circle_id)
 );
$$;

drop policy if exists "drawings_view" on public.submissions;
create policy "drawings_view" on public.submissions for select to authenticated
using (exists (select 1 from public.rounds r where r.id = submissions.round_id and public.is_circle_member(r.circle_id)));

drop policy if exists "comments_view" on public.comments;
create policy "comments_view" on public.comments for select to authenticated
using (exists (select 1 from public.submissions s join public.rounds r on r.id = s.round_id
  where s.id = comments.submission_id and public.is_circle_member(r.circle_id)));

drop policy if exists "comments_create" on public.comments;
create policy "comments_create" on public.comments for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.submissions s join public.rounds r on r.id = s.round_id
  where s.id = comments.submission_id and public.is_circle_member(r.circle_id)));

create or replace function public.toggle_reaction(p_submission_id uuid, p_emoji text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); owner uuid; cid uuid; removed integer;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if not public.allowed_reaction(p_emoji) then raise exception 'That reaction is not available'; end if;
 select s.user_id, r.circle_id into owner, cid from public.submissions s join public.rounds r on r.id = s.round_id where s.id = p_submission_id;
 if owner is null or not public.is_circle_member(cid) then raise exception 'Doodle unavailable'; end if;
 if owner = me then raise exception 'You can react to your friends'' doodles'; end if;
 delete from public.reactions where submission_id = p_submission_id and user_id = me and emoji = p_emoji;
 get diagnostics removed = row_count;
 if removed > 0 then return false; end if;
 insert into public.reactions(submission_id, user_id, emoji) values(p_submission_id, me, p_emoji);
 return true;
end; $$;

create or replace function public.list_reactions(p_submission_id uuid)
returns table(emoji text, count integer, mine boolean)
language sql stable security definer set search_path = '' as $$
 select x.emoji, count(*)::integer, bool_or(x.user_id = (select auth.uid()))
 from public.reactions x
 join public.submissions s on s.id = x.submission_id
 join public.rounds r on r.id = s.round_id
 where x.submission_id = p_submission_id and public.is_circle_member(r.circle_id)
   and not exists(select 1 from public.user_blocks b
        where b.blocker_id = (select auth.uid()) and b.blocked_id = x.user_id)
 group by x.emoji
 order by count(*) desc, min(x.created_at);
$$;
