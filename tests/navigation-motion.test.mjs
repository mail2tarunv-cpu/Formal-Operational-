import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8'),css=readFileSync(new URL('../src/live.css',import.meta.url),'utf8');
const motion=css.slice(css.indexOf('/* Navigation motion —'));
test('all four destinations and chat rooms get targeted entry motion, not animated scroll containers',()=>{
 for(const [route,element] of [['home','deck-stage'],['gallery','paper-thumbnail'],['profile','profile-reference-card'],['settings','settings-studio>section'],['room','pinned-challenge'],['menu','personal-greeting']])assert.ok(motion.includes('[data-screen="'+route+'"] .'+element),route);
 assert.ok(!/\.live-scroll\[data-screen[^\]]*\]\s*\{[^}]*animation:/.test(motion));
 assert.ok(app.includes('useLayoutEffect(()=>{if(scrollRegion.current)scrollRegion.current.scrollTop=0},[screen])'));
});
test('gallery entry preserves original paper transforms and caps stagger; deck spring is not overridden',()=>{
 assert.ok(app.includes("Math.min(i%12,8)*24+'ms'"));
 const paper=motion.match(/@keyframes doodl-nav-paper\{([\s\S]*?)\n\}/)[1];
 assert.ok(paper.includes('translate:'));assert.ok(!paper.includes('transform:'));
 assert.ok(!/\.deck-card\s*\{/.test(motion));
});
test('motion respects reduced motion and settings switches use a real animated thumb',()=>{
 assert.ok(motion.includes('@media(prefers-reduced-motion:reduce)'));
 assert.ok(motion.includes('.doodl-reduced-motion'));
 assert.ok(motion.includes('.settings-switch.on i{transform:translateX(18px)}'));
 assert.ok(motion.includes('transition:transform 240ms'));
});
