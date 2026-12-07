-- Friends by invite code (DOOD-1234). Friendships are mutual and immediate;
-- the code owner is told through a one-time "friend joined" notice.

-- A private, per-user code. Only the owner can read it.
create table public.friend_codes (
 user_id uuid primary key references auth.users(id) on delete cascade,
 code text not null unique check (code ~ '^DOOD-[0-9]{4}$'),
 created_at timestamptz not null default now()
);

-- One row per friend pair, stored once with user_low < user_high.
create table public.friendships (
 user_low uuid not null references auth.users(id) on delete cascade,
 user_high uuid not null references auth.users(id) on delete cascade,
 code_owner uuid not null references auth.users(id) on delete cascade,
 added_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 owner_seen_at timestamptz,
 primary key (user_low, user_high),
 check (user_low < user_high),
 check (code_owner in (user_low, user_high) and added_by in (user_low, user_high) and code_owner <> added_by)
);
create index friendships_code_owner_idx on public.friendships (code_owner) where owner_seen_at is null;

-- Failed lookups, used only for rate limiting. No client access at all.
create table public.friend_code_attempts (
 user_id uuid not null references auth.users(id) on delete cascade,
 attempted_at timestamptz not null default now()
);
create index friend_code_attempts_idx on public.friend_code_attempts (user_id, attempted_at);

alter table public.friend_codes enable row level security;
alter table public.friendships enable row level security;
alter table public.friend_code_attempts enable row level security;

create policy friend_codes_own on public.friend_codes for select to authenticated
using (user_id = (select auth.uid()));
create policy friendships_participants on public.friendships for select to authenticated
using ((select auth.uid()) in (user_low, user_high));

revoke all on public.friend_codes, public.friendships, public.friend_code_attempts from anon, authenticated;
grant select on public.friend_codes, public.friendships to authenticated;

-- Internal helper, never callable by clients: total points for one person
-- (10 per vote received on a revealed round, same rule as the room leaderboard).
create function public.user_points(p_user_id uuid)
returns bigint language sql stable security definer
set search_path = '' as $$
 select coalesce(sum(case when public.round_phase(v.round_id) = 'revealed' then 10 else 0 end), 0)::bigint
 from public.submissions s
 join public.votes v on v.submission_id = s.id
 where s.user_id = p_user_id;
$$;
revoke execute on function public.user_points(uuid) from public, anon, authenticated;

-- The caller's own code; created on first use.
create function public.my_friend_code()
returns text language plpgsql volatile security definer
set search_path = '' as $$
declare me uuid := auth.uid(); existing text; candidate text; tries integer := 0;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select code into existing from public.friend_codes where user_id = me;
 if existing is not null then return existing; end if;
 loop
  tries := tries + 1;
  candidate := 'DOOD-' || lpad((1000 + floor(random() * 9000))::int::text, 4, '0');
  begin
   insert into public.friend_codes (user_id, code) values (me, candidate)
   on conflict (user_id) do nothing;
  exception when unique_violation then
   if tries > 50 then raise exception 'Could not create a friend code. Try again.'; end if;
   continue;
  end;
  select code into existing from public.friend_codes where user_id = me;
  if existing is not null then return existing; end if;
  if tries > 50 then raise exception 'Could not create a friend code. Try again.'; end if;
 end loop;
end;
$$;

-- Add a friend by their code. Returns the new friend's name and points, or no rows
-- when the code is not found (so failed attempts are counted).
create function public.add_friend_by_code(p_code text)
returns table (friend_id uuid, display_name text, points bigint, already_friends boolean)
language plpgsql volatile security definer
set search_path = '' as $$
declare
 me uuid := auth.uid(); clean text := upper(btrim(coalesce(p_code, '')));
 owner uuid; low uuid; high uuid; inserted integer;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if (select count(*) from public.friend_code_attempts a
     where a.user_id = me and a.attempted_at > now() - interval '15 minutes') >= 10 then
  raise exception 'Too many tries. Please wait a few minutes and try again.';
 end if;
 select c.user_id into owner from public.friend_codes c where c.code = clean;
 -- Unknown code, or someone who has blocked you / whom you blocked: same answer.
 if owner is null or exists (
   select 1 from public.user_blocks b
   where (b.blocker_id = me and b.blocked_id = owner) or (b.blocker_id = owner and b.blocked_id = me)) then
  insert into public.friend_code_attempts (user_id) values (me);
  delete from public.friend_code_attempts a where a.attempted_at < now() - interval '1 day';
  -- Return nothing instead of raising: an exception would roll back the attempt just recorded.
  return;
 end if;
 if owner = me then raise exception 'That is your own code'; end if;
 low := least(me, owner); high := greatest(me, owner);
 insert into public.friendships (user_low, user_high, code_owner, added_by)
 values (low, high, owner, me) on conflict do nothing;
 get diagnostics inserted = row_count;
 return query select owner, p.display_name, public.user_points(owner), inserted = 0
   from public.profiles p where p.id = owner;
end;
$$;

-- Friends who joined with MY code and I have not been told about yet.
create function public.pending_friend_notices()
returns table (friend_id uuid, display_name text, points bigint, code text, created_at timestamptz)
language sql stable security definer
set search_path = '' as $$
 select f.added_by, p.display_name, public.user_points(f.added_by), c.code, f.created_at
 from public.friendships f
 join public.profiles p on p.id = f.added_by
 left join public.friend_codes c on c.user_id = f.code_owner
 where f.code_owner = (select auth.uid()) and f.owner_seen_at is null
 order by f.created_at;
$$;

create function public.mark_friend_notice_seen(p_friend_id uuid)
returns void language sql volatile security definer
set search_path = '' as $$
 update public.friendships set owner_seen_at = now()
 where code_owner = (select auth.uid()) and added_by = p_friend_id and owner_seen_at is null;
$$;

revoke execute on function public.my_friend_code() from public, anon;
revoke execute on function public.add_friend_by_code(text) from public, anon;
revoke execute on function public.pending_friend_notices() from public, anon;
revoke execute on function public.mark_friend_notice_seen(uuid) from public, anon;
grant execute on function public.my_friend_code(), public.add_friend_by_code(text),
 public.pending_friend_notices(), public.mark_friend_notice_seen(uuid) to authenticated;

-- Lets the code owner's open app learn about a new friend immediately (RLS still applies).
alter publication supabase_realtime add table public.friendships;
