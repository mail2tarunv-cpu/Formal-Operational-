import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('QA session has no Supabase client, push registration or production account writes',()=>{
 const client=read('src/lib/client.js'),app=read('src/App.jsx'),push=read('src/lib/push.js'),data=read('src/lib/data.js');
 assert.ok(client.includes('!TEST_MODE && backendConfigured ? createClient('));
 assert.ok(app.includes('if(TEST_MODE){bootGuest();return}'));
 assert.ok(app.includes('setUser(TEST_USER)'));
 assert.ok(push.includes("if(TEST_MODE)return qaCall('enablePush',[])"));
 assert.ok(push.includes("if(TEST_MODE)return qaCall('disablePush',[])"));
 for(const m of data.matchAll(/export (?:async )?function (\w+)\([^)]*\)\s*\{\s*([^\n]+)/g)) assert.ok(m[2].includes("if(TEST_MODE)return qaCall('"+m[1]+"'"),m[1]);
});
test('QA fixture routes support drawing, voting, results, history, friends and messages',async()=>{
 globalThis.window={location:{search:'?test=1'}};
 const ctx=new Proxy({}, {get:(target,k)=>target[k]??(()=>{}),set:(target,k,v)=>{target[k]=v;return true}});
 globalThis.document={createElement:()=>({getContext:()=>ctx,toDataURL:()=> 'data:image/png;base64,fixture'})};
 try{
  const {qaCall,TEST_USER}=await import('../src/lib/qaData.js');
  const data=read('src/lib/data.js');
  const {qa}=await import('../src/lib/qaData.js');
  for(const m of data.matchAll(/export (?:async )?function (\w+)\(/g)) assert.equal(typeof qa[m[1]],'function',m[1]);
  const chats=qaCall('listChats',[]),me=TEST_USER.id;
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
  assert.equal(qaCall('addFriendByCode',['DOOD-1234']).display_name,'Avery');
  assert.throws(()=>qaCall('addFriendByCode',['DOOD-0000']),/not found/);
  assert.throws(()=>qaCall('unknown',[]),/No isolated/);
 }finally{delete globalThis.window;delete globalThis.document;}
});
