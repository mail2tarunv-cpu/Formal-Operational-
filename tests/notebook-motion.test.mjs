import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8'),css=readFileSync(new URL('../src/live.css',import.meta.url),'utf8');
const book=app.slice(app.indexOf('const tutorialPages='),app.indexOf('function IllustratedMenu('));
test('onboarding has four chapters, no invite or notification controls, and saves the real profile',()=>{
 assert.ok(book.includes('const [page,setPage]=useState(0)'));
 assert.ok(book.includes('await onSave(name.trim(),avatar,avatarTouched);setClosing(true)'));
 assert.ok(book.includes('<CharacterPicker'));
 assert.ok(book.includes('setClosing(true)'));
 for(const label of ['myFriendCode()','addFriendByCode(','Allow notifications','Not now','onboard-code','Copy invite code'])assert.ok(!book.includes(label),label);
 assert.ok(book.includes('Chats or your profile'));
 assert.ok(book.includes('in Settings'));
});
test('notebook opens on first chapter, then translates to a fixed reading position without a page-dependent size jump',()=>{
 assert.ok(book.includes('useState(()=>!reducedMotion())'));
 assert.ok(book.includes('opening||closing'));
 assert.ok(book.includes("e.animationName==='notebook-enter-frame'"));
 assert.ok(book.includes('const reading=(turn?turn.to:page)!==3'));
 assert.ok(!book.includes('page===1?" notebook-reading"'));
 assert.ok(css.includes('grid-row:2/4;align-self:center;transform:translate3d(0,var(--notebook-y),0)'));
 assert.ok(css.includes('transition:transform 680ms'));
 assert.ok(!css.includes('.notebook-reading .notebook-spread'));
 assert.ok(css.includes('@keyframes notebook-cover-open'));
 assert.ok(css.includes('to{transform:rotateY(-180deg)}'));
 assert.ok(css.includes('to{transform:rotateY(180deg)}'));
});
test('page changes are locked during opening, saving and animation; final close has a fallback',()=>{
 assert.ok(book.includes('opening||closing||lock.current'));
 assert.ok(book.includes('saveLock.current'));
 assert.ok(book.includes('timer.current=setTimeout(finishTurn,960)'));
 assert.ok(book.includes('reducedMotion()?0:1480'));
 assert.ok(book.includes('finishedRef.current=true'));
 assert.ok(css.includes('@keyframes notebook-back-shrink'));
});
