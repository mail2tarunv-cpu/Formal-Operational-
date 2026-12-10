import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createStrokeBuffer,createFramePainter} from '../src/lib/strokeBuffer.js';
const stroke=(x,tool='pen')=>({tool,color:'#2843AA',size:6,points:[[x,x]]});
test('a queued frame cannot erase the stroke when pointer-up commits before React renders',()=>{
 const b=createStrokeBuffer();const frames=[];const painted=[];const p=createFramePainter(()=>painted.push(b.visible().map(s=>s.points.map(p=>[...p]))),cb=>{frames.push(cb);return frames.length},()=>{});
 b.begin(stroke(10));p.flush();b.add([20,20]);p.schedule();b.add([30,30]);p.schedule();assert.equal(frames.length,1);
 assert.equal(b.finish(),true);p.flush();const expected=[[[10,10],[20,20],[30,30]]];assert.deepEqual(painted.at(-1),expected);
 frames[0]();assert.deepEqual(painted.at(-1),expected);assert.equal(painted.length,2);
 b.begin(stroke(40));p.flush();b.finish();p.flush();assert.equal(b.snapshot().strokes.length,2);assert.equal(b.visible().length,2);
});
test('rapid stroke commits, undo, redo, eraser and clear all use the same history',()=>{
 const b=createStrokeBuffer({strokes:[stroke(1)],redo:[]});b.begin(stroke(2,'marker'));b.finish();b.begin(stroke(3,'eraser'));b.finish();assert.deepEqual(b.visible().map(s=>s.tool),['pen','marker','eraser']);assert.ok(b.undo());assert.deepEqual(b.visible().map(s=>s.tool),['pen','marker']);assert.ok(b.redo());assert.equal(b.visible().length,3);b.undo();b.begin(stroke(4));b.finish();assert.equal(b.snapshot().redo.length,0);b.clear();assert.deepEqual(b.snapshot(),{strokes:[],redo:[]});
});
test('duplicate pointer-up and lost capture do not duplicate strokes; final point is preserved',()=>{
 const b=createStrokeBuffer();b.begin(stroke(0));b.add([0,0]);b.add([1,1]);assert.ok(b.finish());assert.equal(b.finish(),false);assert.deepEqual(b.visible()[0].points,[[0,0],[1,1]]);
});
test('Canvas renders from the live buffer and exports after a synchronous flush',()=>{
 const a=readFileSync(new URL('../src/components/Canvas.jsx',import.meta.url),'utf8');assert.ok(a.includes('for(const stroke of buffer.visible())'));assert.ok(a.includes('if(buffer.finish())syncHistory()'));assert.ok(a.includes('painter.schedule()'));assert.ok(a.includes('finish();painter.flush();commit({paused:true})'));assert.ok(a.includes('onLostPointerCapture={finish}'));assert.ok(!a.includes('requestAnimationFrame(drawAll)'));assert.ok(a.includes("'destination-out'"));
});
