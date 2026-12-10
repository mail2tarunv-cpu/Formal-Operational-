import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {challengeTitle,challengeStatus} from '../src/lib/challengeCard.js';
test('each theme has exactly two display words, including Underwater World',()=>{for(let i=0;i<13;i++)assert.equal(challengeTitle(i).split(' ').length,2);assert.equal(challengeTitle(12),'Underwater World')});
test('pinned status covers drawing, waiting, voting and completed rounds without changing game state',()=>{assert.equal(challengeStatus({waiting:true}),'Waiting for friends');assert.equal(challengeStatus({phase:'drawing'}),'Your turn to draw');assert.equal(challengeStatus({phase:'drawing',submitted:true,done:2,total:3}),'2 of 3 finished');assert.equal(challengeStatus({phase:'voting'}),'Time to vote');assert.equal(challengeStatus({phase:'voting',voted:true}),'Vote submitted');assert.equal(challengeStatus({phase:'revealed'}),'Reveal ready!')});
test('collapsed card retains the existing controls and protects hidden controls from focus',()=>{const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');const room=app.slice(app.indexOf("screen==='room'&&group&&(()=>"),app.indexOf("screen==='month'&&group&&<ChatMonth"));assert.ok(app.includes('aria-expanded={expanded}'));assert.ok(app.includes('inert={!expanded?true:undefined}'));assert.ok(room.includes('<PinnedChallenge'));assert.ok(room.includes('viewDoodle(m.user_id)'));assert.ok(room.includes("switchTab(board.session?'draw':'prompt')"));assert.ok(room.includes("switchTab('galleryround')"));assert.ok(room.includes('className="message-compose"'));assert.ok(room.includes('className="room-pills"')&&room.indexOf('className="room-pills"')<room.indexOf('className="room-chat"'));assert.ok(!app.includes('className="room-shortcuts"'))});

test('blue challenge expands to natural content height inside the single conversation scroll region',()=>{
 const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8'),css=readFileSync(new URL('../src/live.css',import.meta.url),'utf8');
 const room=app.slice(app.indexOf("screen==='room'&&group&&(()=>"),app.indexOf("screen==='month'&&group&&<ChatMonth"));
 assert.ok(room.indexOf('className="room-conversation-scroll" ref={chatScroll}')<room.indexOf('<PinnedChallenge'));
 assert.ok(room.indexOf('</PinnedChallenge>')<room.indexOf('className="messages-scroll"'));
 assert.ok(room.includes('<div ref={chatEnd}/></div>\n    </div>\n    <form className="message-compose"'));
 assert.ok(app.includes("closest('.room-conversation-scroll')"));
 assert.ok(app.includes("!el.querySelector('.pinned-challenge.is-expanded')"));
 assert.ok(css.includes('background:#2843aa;color:#fff;border:1px solid #2843aa'));
 assert.ok(css.includes('.room-conversation-scroll>.pinned-challenge:not(.is-expanded){position:sticky'));
 assert.ok(css.includes('.pinned-challenge.is-expanded .pinned-challenge-body{grid-template-rows:1fr'));
 for(const match of css.matchAll(/\.pinned-challenge-detail\s*\{([^}]+)\}/g))assert.ok(!/max-height|overflow-y\s*:\s*auto/.test(match[1]));
 assert.ok(css.includes('height:auto;overflow:visible;padding:16px'));
});
