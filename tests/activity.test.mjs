import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('activity listens across screens and suppresses notifications in the relevant room and canvas',()=>{
 const activity=read('src/lib/activity.js'),app=read('src/App.jsx');
 assert.ok(activity.includes("table:'doodl_notifications',filter:'recipient_id=eq.'+userId"));
 assert.ok(activity.includes("screen==='activity'||(screen==='room'&&event.circle_id===groupId"));
 assert.ok(activity.includes("screen==='draw'||screen==='prompt'||document.hidden"));
 assert.ok(activity.includes("document.addEventListener('visibilitychange',resume)"));
 assert.ok(!app.includes("setScreen('friendjoined')"));
 assert.ok(app.includes('activityCount={activityCount}'));
});
test('notification records and read watermarks are recipient-scoped',()=>{
 const schema=read('supabase/notification_activity.sql'),watermark=read('supabase/notification_read_watermark.sql');
 assert.ok(schema.includes('unique(recipient_id,event_key)'));
 assert.ok(schema.includes('enable row level security'));
 assert.ok(schema.includes('grant select,update(read_at)'));
 assert.ok(schema.includes('recipient_id=(select auth.uid())'));
 assert.ok(watermark.includes('greatest(public.chat_reads.last_read_at,excluded.last_read_at)'));
 assert.ok(watermark.includes('where circle_id=p_circle_id and id=p_message_id'));
 assert.ok(watermark.includes('n.recipient_id=me'));
});
test('push is registered from server-generated public key and uses generic lock-screen copy',()=>{
 const push=read('src/lib/push.js'),worker=read('supabase/functions/doodl-notifications/index.ts'),sw=read('public/sw.js');
 assert.ok(push.includes("rpc('doodl_push_public_key')"));
 assert.ok(push.includes("if(TEST_MODE)return qaCall('enablePush',[])"));
 assert.ok(push.includes('foreground:!document.hidden'));
 assert.ok(worker.includes('x-doodl-scheduler'));
 assert.ok(worker.includes('safeEndpoint(job.endpoint)'));
 assert.ok(worker.includes('title:"Doodl Connect",body:titles[job.kind]'));
 assert.ok(sw.includes('next.pathname+next.search'));
 assert.ok(sw.includes("type:'DOODL_ACTIVITY'"));
});
test('scheduled delivery filters quiet hours, obsolete prompts and duplicate messages',()=>{
 const schema=read('supabase/notification_push_worker.sql'),retry=read('supabase/notification_push_coalescing.sql'),schedule=read('supabase/notification_push_schedule.sql');
 assert.ok(schema.includes('not coalesce(p.quiet_hours,true)'));
 assert.ok(schema.includes('s.foreground'));
 assert.ok(schema.includes("grant execute on function public.doodl_push_worker_config(text) to service_role"));
 assert.ok(retry.includes('prior.created_at>=n.created_at'));
 assert.ok(retry.includes('a.attempts<3'));
 assert.ok(retry.includes("doodl_private.scheduled_phase(n.round_id)='drawing'"));
 assert.ok(schedule.includes("'* * * * *'"));
});
