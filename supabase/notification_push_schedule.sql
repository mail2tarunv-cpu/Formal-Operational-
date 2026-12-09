
create or replace function doodl_private.invoke_push_worker() returns bigint language sql security definer set search_path='' as $$
 select net.http_post(
 url:='https://efhibksyoztceeyvfysn.supabase.co/functions/v1/doodl-notifications',
 headers:=jsonb_build_object('Content-Type','application/json','x-doodl-scheduler',(select decrypted_secret from vault.decrypted_secrets where name='doodl_push_scheduler_token')),
 body:='{}'::jsonb,timeout_milliseconds:=25000);
$$;
revoke all on function doodl_private.invoke_push_worker() from public,anon,authenticated;
select cron.schedule('doodl-notification-delivery','* * * * *','select doodl_private.invoke_push_worker()');
