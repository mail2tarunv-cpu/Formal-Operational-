import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('main app has only three navigation tabs',()=>{
 const app=read('src/App.jsx');
 for(const tab of ["label:'Today'","label:'Gallery'","label:'Chat'"])assert.ok(app.includes(tab),tab);
 assert.ok(!app.includes("screen==='circles'"));
 assert.ok(!app.includes("screen==='ranks'"));
 assert.ok(!app.includes("modal==='notifications'"));
});
test('drawing timer is backed by Supabase session RPC',()=>{
 const canvas=read('src/components/Canvas.jsx');
 const data=read('src/lib/data.js');
 assert.ok(canvas.includes('onStartSession(duration*60)'));
 assert.ok(canvas.includes('remaining(sessionInfo.deadline)'));
 assert.ok(data.includes("rpc('start_drawing_session'"));
});
test('prototype migration covers artwork privacy and artist consent',()=>{
 const migration=read('supabase/migrations/20261123204117_doodl_secure_gameplay_and_quick_rounds.sql');
 for(const name of ['can_read_art','can_export_round','drawing_sessions','share_consent_insert','drawings_view','activate_quick_round'])assert.ok(migration.includes(name),name);
 assert.ok(!migration.includes('p.round_id = p.round_id'));
});
test('friend invite codes are private, rate limited and callable only when signed in',()=>{
 const m=read('supabase/migrations/20261206210000_doodl_friend_codes.sql');
 for(const name of ['friend_codes','friendships','friend_code_attempts','add_friend_by_code','pending_friend_notices','mark_friend_notice_seen','Too many tries'])assert.ok(m.includes(name),name);
 for(const table of ['friend_codes','friendships','friend_code_attempts'])assert.ok(m.includes('alter table public.'+table+' enable row level security'),table);
 assert.ok(m.includes('revoke execute on function public.user_points(uuid) from public, anon, authenticated'));
 assert.ok(m.includes('revoke execute on function public.add_friend_by_code(text) from public, anon'));
 const data=read('src/lib/data.js');
 for(const rpc of ["rpc('my_friend_code'","rpc('add_friend_by_code'","rpc('pending_friend_notices'","rpc('mark_friend_notice_seen'"])assert.ok(data.includes(rpc),rpc);
});
test('friend list is a signed-in-only RPC that hides blocked people',()=>{
 const m=read('supabase/migrations/20261206230000_doodl_list_friends.sql');
 assert.ok(m.includes('public.user_blocks'));
 assert.ok(m.includes('revoke execute on function public.list_friends() from public, anon'));
 assert.ok(read('src/lib/data.js').includes("rpc('list_friends'"));
});
