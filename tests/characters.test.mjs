import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {CHARACTER_COUNT,CHARACTER_INDICES,validCharacter,characterAsset,characterIndex} from '../src/lib/characters.js';
test('twenty selectable characters keep all original indices and bundle every additional image',()=>{
 assert.equal(CHARACTER_COUNT,20);assert.equal(new Set(CHARACTER_INDICES).size,20);
 for(const i of CHARACTER_INDICES){assert.ok(validCharacter(i));const src=characterAsset(i);if(i<4)assert.equal(src,null);else {assert.ok(existsSync(new URL('../public'+src,import.meta.url)));assert.ok(readFileSync(new URL('../public'+src,import.meta.url)).subarray(8,12).equals(Buffer.from('WEBP')))}}
 for(const bad of [null,undefined,-1,20,'20','x','04'])assert.equal(validCharacter(bad),false);
 assert.ok(characterIndex('sample')>=0&&characterIndex('sample')<20);
});
test('onboarding and profile use the same accessible picker and saved avatar upload',()=>{
 const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
 assert.equal((app.match(/<CharacterPicker value=/g)||[]).length,2);
 assert.ok(app.includes('CHARACTER_INDICES.map'));
 assert.ok(app.includes('await uploadAvatar(userId,new File'));
 assert.ok(app.includes('if(changed||!profile.avatar_path)'));
});
