import test from 'node:test';
import assert from 'node:assert/strict';
import {UNDERWATER_INDEX,UNDERWATER_THEME,alphaBounds,fitArtwork,underwaterSlot} from '../src/lib/underwater.js';
test('fixed underwater theme has the three requested prompts',()=>{assert.equal(UNDERWATER_INDEX,12);assert.deepEqual(UNDERWATER_THEME.prompt.slice(0,3),['Sea creature','Boat','Submarine'])});
test('transparent margins are cropped without removing white ink',()=>{const p=new Uint8ClampedArray(4*4*4);p.set([255,255,255,255],(1*4+2)*4);p.set([0,0,0,100],(2*4+3)*4);assert.deepEqual(alphaBounds(p,4,4),{x:2,y:1,w:2,h:2});assert.equal(alphaBounds(new Uint8ClampedArray(16),2,2),null)});
test('artwork fits a designated slot without distortion and the boat sits on the waves',()=>{for(let i=0;i<4;i++){const slot=underwaterSlot(i),dest=fitArtwork({w:100,h:50},slot,i);assert.equal(dest.w/dest.h,2);assert.ok(dest.w<=slot.w&&dest.h<=slot.h);assert.ok(dest.x>=slot.x&&dest.y>=slot.y);if(i===1)assert.equal(dest.y+dest.h,slot.y+slot.h)}assert.equal(underwaterSlot(4),null)});
