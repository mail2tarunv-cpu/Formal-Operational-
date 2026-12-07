-- Emoji reactions on doodles. Only people in the chat can react or see reactions, once voting
-- has opened, and nobody can react to their own doodle. Clients use the two functions below.
-- Run after 20261207080000_doodl_no_edit_after_submit.sql.
create table public.reactions (
 submission_id uuid not null references public.submissions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 emoji text not null,
 created_at timestamptz not null default now(),
 primary key (submission_id, user_id, emoji)
);
alter table public.reactions enable row level security;
revoke all on public.reactions from anon, authenticated;

-- Allowed reactions: heart, laugh, wow, clap, fire, heart-eyes, palette, thumbs up.
create function public.allowed_reaction(p_emoji text)
returns boolean language sql immutable
set search_path = '' as $$
 select p_emoji = any(array[E'❤️', E'\U0001F602', E'\U0001F62E', E'\U0001F44F',
                            E'\U0001F525', E'\U0001F60D', E'\U0001F3A8', E'\U0001F44D']);
$$;
revoke execute on function public.allowed_reaction(text) from public, anon, authenticated;

-- Add my reaction, or take it back if I already reacted with it. Returns true when it is now on.
create function public.toggle_reaction(p_submission_id uuid, p_emoji text)
returns boolean language plpgsql volatile security definer
set search_path = '' as $$
declare me uuid := auth.uid(); owner uuid; rid uuid; removed integer;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if not public.allowed_reaction(p_emoji) then raise exception 'That reaction is not available'; end if;
 select s.user_id, s.round_id into owner, rid from public.submissions s where s.id = p_submission_id;
 if owner is null then raise exception 'Doodle unavailable'; end if;
 if public.round_phase(rid) not in ('voting', 'revealed') then raise exception 'Reactions open when everyone has finished'; end if;
 if owner = me then raise exception 'You can react to your friends'' doodles'; end if;
 delete from public.reactions where submission_id = p_submission_id and user_id = me and emoji = p_emoji;
 get diagnostics removed = row_count;
 if removed > 0 then return false; end if;
 insert into public.reactions(submission_id, user_id, emoji) values(p_submission_id, me, p_emoji);
 return true;
end; $$;

-- Reaction counts for one doodle, and which ones are mine.
create function public.list_reactions(p_submission_id uuid)
returns table(emoji text, count integer, mine boolean)
language sql stable security definer
set search_path = '' as $$
 select x.emoji, count(*)::integer, bool_or(x.user_id = (select auth.uid()))
 from public.reactions x
 join public.submissions s on s.id = x.submission_id
 where x.submission_id = p_submission_id
   and public.round_phase(s.round_id) in ('voting', 'revealed')
   and not exists(select 1 from public.user_blocks b
        where b.blocker_id = (select auth.uid()) and b.blocked_id = x.user_id)
 group by x.emoji
 order by count(*) desc, min(x.created_at);
$$;
revoke execute on function public.toggle_reaction(uuid, text), public.list_reactions(uuid) from public, anon;
grant execute on function public.toggle_reaction(uuid, text), public.list_reactions(uuid) to authenticated;
