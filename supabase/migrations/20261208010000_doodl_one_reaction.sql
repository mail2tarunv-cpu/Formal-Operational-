-- One reaction per person per doodle. Picking a different emoji replaces the old one;
-- picking the same emoji again removes it.
delete from public.reactions r
using public.reactions newer
where r.submission_id = newer.submission_id and r.user_id = newer.user_id
  and (r.created_at, r.emoji) < (newer.created_at, newer.emoji);
create unique index if not exists reactions_one_per_user on public.reactions(submission_id, user_id);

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
 delete from public.reactions where submission_id = p_submission_id and user_id = me;
 insert into public.reactions(submission_id, user_id, emoji) values(p_submission_id, me, p_emoji);
 return true;
end; $$;
