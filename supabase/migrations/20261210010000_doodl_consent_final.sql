-- Once someone has agreed to share a round, they can't withdraw that permission.
create or replace function public.keep_share_consent()
returns trigger language plpgsql set search_path = '' as $$
begin
 if old.approved and not new.approved then
   raise exception 'Sharing permission can''t be withdrawn once given';
 end if;
 return new;
end; $$;
drop trigger if exists share_consent_final on public.share_consents;
create trigger share_consent_final before update on public.share_consents
for each row execute function public.keep_share_consent();
