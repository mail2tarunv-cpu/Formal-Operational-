-- The person who creates a group chat is its admin (circles.owner_id). Only the admin can remove people.
create function public.remove_circle_member(p_circle_id uuid, p_user_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare c record; removed_name text;
begin
 select id, kind, owner_id into c from public.circles where id = p_circle_id;
 if c is null or c.owner_id is distinct from auth.uid() then raise exception 'Only the chat admin can remove people'; end if;
 if c.kind <> 'group' then raise exception 'People can only be removed from group chats'; end if;
 if p_user_id = auth.uid() then raise exception 'The admin can''t remove themselves'; end if;
 if not exists(select 1 from public.circle_members where circle_id = p_circle_id and user_id = p_user_id) then return; end if;
 select display_name into removed_name from public.profiles where id = p_user_id;
 -- Don't leave a round waiting on someone who is gone and never drew.
 delete from public.round_parts rp
 where rp.user_id = p_user_id
   and exists(select 1 from public.rounds r where r.id = rp.round_id and r.circle_id = p_circle_id)
   and not exists(select 1 from public.submissions s where s.round_id = rp.round_id and s.user_id = p_user_id);
 delete from public.circle_members where circle_id = p_circle_id and user_id = p_user_id;
 insert into public.messages(circle_id, user_id, kind, body)
 values(p_circle_id, null, 'system', coalesce(removed_name, 'Someone') || ' was removed from the chat');
end; $$;
revoke execute on function public.remove_circle_member(uuid, uuid) from public, anon;
grant execute on function public.remove_circle_member(uuid, uuid) to authenticated;
