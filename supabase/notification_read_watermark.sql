create or replace function public.mark_doodl_chat_seen(p_circle_id uuid,p_message_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); seen_at timestamptz;
begin
 if me is null or not public.is_circle_member(p_circle_id) then return; end if;
 select created_at into seen_at from public.messages where circle_id=p_circle_id and id=p_message_id;
 if seen_at is null then return; end if;
 insert into public.chat_reads(circle_id,user_id,last_read_at) values(p_circle_id,me,seen_at)
 on conflict(circle_id,user_id) do update set last_read_at=greatest(public.chat_reads.last_read_at,excluded.last_read_at);
 update public.doodl_notifications n set read_at=coalesce(n.read_at,now())
 where n.recipient_id=me and n.circle_id=p_circle_id and n.kind='message' and n.read_at is null
 and exists(select 1 from public.messages m where m.circle_id=p_circle_id and 'message:'||m.id=n.event_key and m.created_at<=seen_at);
end $$;
revoke all on function public.mark_doodl_chat_seen(uuid,uuid) from public,anon;
grant execute on function public.mark_doodl_chat_seen(uuid,uuid) to authenticated;
