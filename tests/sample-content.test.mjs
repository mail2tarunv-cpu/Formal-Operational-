import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isSampleId,initSampleData,sampleReady} from '../src/lib/qaData.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('sample IDs cannot be confused with real UUIDs',()=>{assert.equal(isSampleId('qa-maya'),true);assert.equal(isSampleId('a1c0c2e0-1f30-4c7b-8cd2-81afee7e8841'),false);assert.equal(isSampleId(null),false);assert.equal(sampleReady(),false)});
test('live list views merge starter examples while real groups reject sample participants',()=>{const data=read('src/lib/data.js');for(const name of ['listChats','listFriends','readCircles','listChatInvites'])assert.ok(data.includes("'"+name+"'"));assert.ok(data.includes('friendIds.some(isSampleId)'));assert.ok(data.includes("sampleReady()&&isSampleId(circleId)"));assert.ok(read('src/App.jsx').includes('friends={friends.filter(f=>!f.sample)}'))});
test('both auth paths initialize sample data and production still uses the real backend',()=>{const app=read('src/App.jsx');assert.ok(app.includes('initSampleData(guest.id)'));assert.ok(app.includes('initSampleData(session.user.id)'));assert.ok(read('src/lib/client.js').includes('!TEST_MODE && backendConfigured'));assert.ok(app.includes('composeUnderwater(submissions)'))});
