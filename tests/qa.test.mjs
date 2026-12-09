import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('only real authentication is available and example mutations stay ID-scoped',()=>{
 const client=read('src/lib/client.js'),app=read('src/App.jsx'),push=read('src/lib/push.js'),data=read('src/lib/data.js');
 assert.ok(client.includes('backendConfigured ? createClient('));
 assert.ok(app.includes('await startGuestSession()'));
 assert.ok(push.includes('!PLAYTEST_DEVICE&&'));
 for(const path of ['src/lib/client.js','src/App.jsx','src/lib/data.js','src/lib/push.js','src/lib/activity.js','src/lib/qaData.js'])assert.ok(!read(path).includes('TEST_MODE'),path);
 for(const m of data.matchAll(/return qaCall\('([^']+)'/g)){
  const line=data.slice(data.lastIndexOf('\n',m.index)+1,data.indexOf('\n',m.index));
  assert.ok(line.includes('sampleReady()&&isSampleId('),m[1]);
 }
 assert.ok(data.includes('friendIds.some(isSampleId)'));
});
test('starter examples support drawing, voting, results, history, friends and messages',async()=>{
 const ctx=new Proxy({}, {get:(target,k)=>target[k]??(()=>{}),set:(target,k,v)=>{target[k]=v;return true}});
 globalThis.document={createElement:()=>({getContext:()=>ctx,toDataURL:()=> 'data:image/png;base64,fixture'})};
 try{
  const {qaCall,initSampleData}=await import('../src/lib/qaData.js');
  const me='f38da38e-38cc-4148-87c6-e9d037340d77';initSampleData(me);
  const chats=qaCall('listChats',[]);
  assert.ok(chats.some(c=>c.phase==='drawing'));
  assert.ok(chats.some(c=>c.phase==='voting'));
  assert.ok(chats.some(c=>c.phase==='revealed'));
  assert.ok(chats.some(c=>c.member_count===1));
  assert.ok(qaCall('listFriends',[]).length>=4);
  assert.ok(qaCall('listChatInvites',[]).length>0);
  const c=chats.find(c=>c.phase==='drawing'),b=qaCall('loadRound',[c.circle_id,me]);
  assert.ok(b.submissions.every(s=>s.user_id===me||!s.url));
  assert.throws(()=>qaCall('getRoundDetails',[b.round.id]),/not been revealed/);
  const history=qaCall('listRoundHistory',[c.circle_id,b.round.day]);
  assert.ok(history.length>0);
  assert.ok(qaCall('getRoundDetails',[history[0].id]).submissions.every(s=>s.url));
  const session=qaCall('startDrawingSession',[b.round.id,600]);
  assert.ok(Date.parse(session.deadline)>Date.now());
  qaCall('sendMessage',[c.circle_id,me,'Testing']);
  assert.equal(qaCall('listMessages',[c.circle_id]).at(-1).body,'Testing');
  const voting=chats.find(c=>c.phase==='voting'),vb=qaCall('loadRound',[voting.circle_id,me]);
  qaCall('castVote',[vb.round.id,vb.submissions.find(s=>s.user_id!==me).id]);
  assert.equal(qaCall('loadRound',[voting.circle_id,me]).phase,'revealed');
  assert.ok(chats.every(c=>c.sample));
  assert.ok(qaCall('listFriends',[]).every(f=>f.sample));
  assert.throws(()=>qaCall('unknown',[]),/No isolated/);
 }finally{delete globalThis.window;delete globalThis.document;}
});
