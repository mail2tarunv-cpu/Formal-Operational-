import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isSampleId,initSampleData,sampleReady,qaCall} from '../src/lib/qaData.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('sample IDs cannot be confused with real UUIDs',()=>{assert.equal(isSampleId('qa-maya'),true);assert.equal(isSampleId('a1c0c2e0-1f30-4c7b-8cd2-81afee7e8841'),false);assert.equal(isSampleId(null),false);assert.equal(sampleReady(),false)});
test('live list views merge starter examples while real groups reject sample participants',()=>{const data=read('src/lib/data.js');for(const name of ['listChats','listFriends','readCircles','listChatInvites'])assert.ok(data.includes("'"+name+"'"));assert.ok(data.includes('friendIds.some(isSampleId)'));assert.ok(data.includes("sampleReady()&&isSampleId(circleId)"));assert.ok(read('src/App.jsx').includes('friends={friends.filter(f=>!f.sample)}'))});
test('both auth paths initialize sample data and production still uses the real backend',()=>{const app=read('src/App.jsx');assert.ok(app.includes('initSampleData(guest.id)'));assert.ok(app.includes('initSampleData(session.user.id)'));assert.ok(read('src/lib/client.js').includes('backendConfigured ? createClient('));assert.ok(app.includes('composeUnderwater(submissions)'))});
test('real guest receives independent example history and can explore sample messages without real friends',()=>{
 const ctx=new Proxy({}, {get:(target,k)=>target[k]??(()=>{}),set:(target,k,v)=>{target[k]=v;return true}});
 globalThis.document={createElement:()=>({getContext:()=>ctx,toDataURL:()=> 'data:image/png;base64,fixture'})};
 try {
  const guest='a1c0c2e0-1f30-4c7b-8cd2-81afee7e8841';initSampleData(guest);assert.ok(sampleReady());
  const chats=qaCall('listChats',[]);assert.ok(chats.length>=6&&chats.every(c=>c.sample&&isSampleId(c.circle_id)));
  const ocean=chats.find(c=>c.theme_index===12&&c.phase==='revealed');
  const board=qaCall('loadRound',[ocean.circle_id,guest]);assert.equal(board.parts.length,3);assert.ok(board.parts.some(p=>p.user_id===guest));
  assert.deepEqual(board.submissions.map(s=>s.prompt_index),[0,1,2]);
  assert.ok(qaCall('listFriends',[]).every(f=>f.sample));
  const chat=chats.find(c=>c.phase==='drawing');qaCall('sendMessage',[chat.circle_id,guest,'Local example']);assert.equal(qaCall('listMessages',[chat.circle_id]).at(-1).body,'Local example');
  initSampleData('b1c0c2e0-1f30-4c7b-8cd2-81afee7e8841');assert.ok(qaCall('listChats',[]).every(c=>!c.people.includes(guest)));
 }finally{delete globalThis.document;}
});
