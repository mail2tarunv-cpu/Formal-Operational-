import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('chat and doodle comments share one gradient with a transparent composer and white input',()=>{const css=readFileSync(new URL('../src/live.css',import.meta.url),'utf8');assert.ok(css.includes('.compact-chat-room,.doodle-screen{background:linear-gradient(180deg,#fff 0%,#f4f6fd 58%,#edf1fc 100%)}'));assert.ok(css.includes('.doodle-screen .doodle-comments,.doodle-screen .reaction-row,.doodle-screen .doodle-compose{background:transparent}'));assert.ok(css.includes('.doodle-screen .doodle-compose input{background:#fff}'));});
