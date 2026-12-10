-- "Votes are in!" message from Doodl Connect in a group chat once results can be viewed. One per round.
create function public.post_votes_in_message(p_round_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare r record; titles text[] := array['Martian City','Underwater Future','Last Arcade','Floating Market','Tiny Planet','Secret Library','Moon Carnival','Robot Garden','Future Train','Monster Cafe','Cloud City','Midnight Museum','Underwater World'];
begin
 select rr.id, rr.circle_id, rr.theme_index into r
 from public.rounds rr join public.circles c on c.id = rr.circle_id
 where rr.id = p_round_id and c.player_count >= 3;
 if r is null or public.round_phase(r.id) <> 'revealed' then return; end if;
 if not exists(select 1 from public.votes v where v.round_id = r.id) then return; end if;
 insert into public.messages(circle_id, user_id, kind, round_id, body)
 values(r.circle_id, null, 'system', r.id,
   'Votes are in!' || E'\n' || 'Theme: ' || coalesce(titles[r.theme_index + 1], 'Daily Doodle'))
 on conflict (circle_id, round_id) where kind = 'system' and round_id is not null do nothing;
end; $$;

create function public.votes_in_after_vote()
returns trigger language plpgsql volatile security definer set search_path = '' as $$
begin perform public.post_votes_in_message(new.round_id); return new; end; $$;
create trigger votes_in_after_vote after insert on public.votes
 for each row execute function public.votes_in_after_vote();

-- Also called when a member opens the chat, for rounds that reveal on the clock (7 AM) instead of the last vote.
create function public.post_votes_in(p_circle_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare rid uuid;
begin
 if not public.is_circle_member(p_circle_id) then return; end if;
 select id into rid from public.rounds where circle_id = p_circle_id order by day desc limit 1;
 if rid is not null then perform public.post_votes_in_message(rid); end if;
end; $$;
revoke execute on function public.post_votes_in_message(uuid), public.votes_in_after_vote(), public.post_votes_in(uuid) from public, anon, authenticated;
grant execute on function public.post_votes_in(uuid) to authenticated;
