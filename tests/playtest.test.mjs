import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PLAYTEST_DEVICES,getPlaytestDevice,isPlaytestDashboard,deviceAuthOptions,scopedStorage,deviceUrl} from '../src/lib/playtest.js';
test('the three phones have separate persistent auth keys and cannot reuse the normal app session',()=>{
 const keys=PLAYTEST_DEVICES.map(slot=>deviceAuthOptions(slot).storageKey);
 assert.equal(new Set(keys).size,3);assert.deepEqual(deviceAuthOptions(null),{});
 for(const slot of PLAYTEST_DEVICES){assert.equal(deviceAuthOptions(slot).detectSessionInUrl,false);assert.equal(getPlaytestDevice(deviceUrl(slot).split('?')[1]),slot)}
 assert.equal(getPlaytestDevice('?device=other'),null);
});
test('dashboard never recurses inside its phone frames',()=>{assert.equal(isPlaytestDashboard('?playtest=1'),true);for(const slot of PLAYTEST_DEVICES)assert.equal(isPlaytestDashboard('?playtest=1&device='+slot),false);assert.equal(isPlaytestDashboard('?test=1'),false)});
test('browser data is isolated by device while preserving normal app keys',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const a=scopedStorage(storage,'a'),b=scopedStorage(storage,'b'),c=scopedStorage(storage,'c'),normal=scopedStorage(storage,null);
 for(const [s,v] of [[a,'a'],[b,'b'],[c,'c'],[normal,'normal']])s.setItem('draft',v);
 assert.deepEqual([a,b,c,normal].map(s=>s.getItem('draft')),['a','b','c','normal']);a.removeItem('draft');assert.equal(b.getItem('draft'),'b');assert.equal(normal.getItem('draft'),'normal');
});
test('phone harness connects to real app, not fixture data, and does not claim browser push endpoints',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.ok(read('src/lib/client.js').includes('...deviceAuthOptions(PLAYTEST_DEVICE)'));
 assert.ok(read('src/lib/push.js').includes('!PLAYTEST_DEVICE&&'));
 assert.ok(read('src/components/PlaytestDesk.jsx').includes('src={deviceUrl(slot)}'));
 assert.ok(!deviceUrl('a').includes('test=1'));
});

test('legacy sample links resolve to the real app without losing deep links',async()=>{const {retireSampleRoute}=await import('../src/lib/playtest.js');assert.equal(retireSampleRoute('https://formalop.vercel.app/?test=1&empty=1&joined=1'),'https://formalop.vercel.app/');assert.equal(retireSampleRoute('https://formalop.vercel.app/?test=1&playtest=1'),'https://formalop.vercel.app/?playtest=1');assert.equal(retireSampleRoute('https://formalop.vercel.app/?test=1&join=ABC#section'),'https://formalop.vercel.app/?join=ABC#section');assert.equal(retireSampleRoute('https://formalop.vercel.app/?device=b'),'https://formalop.vercel.app/?device=b')});
