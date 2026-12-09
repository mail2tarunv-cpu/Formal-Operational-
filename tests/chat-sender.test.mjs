import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('incoming chat bubbles display the sender name from room profiles alongside their avatar',()=>{const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');assert.ok(app.includes('<Avatar profile={people[m.user_id]} size={28}/>'));assert.ok(app.includes('m.user_id!==user.id&&<span className="message-name">{people[m.user_id]?.display_name'));assert.ok(app.includes("m.kind==='system'?"));});
