import { test } from 'node:test';
import assert from 'node:assert/strict';
import { align } from '../web/history.js';

const a = { pageId: '1a', branchId: 'main', version: 1, actionId: 'pour' };
const b = { ...a, pageId: '1b' };
const c = { ...a, pageId: '2a', version: 2, actionId: 'drink' };
const pages = [a, b, c];
const past = [{ hash: 'opening' }, { hash: 'p', pageId: '1a' }, { hash: 'q', pageId: '2a' }];

test('原生切到同一事件的另一文字页可保留后续行动，前文改写或删页只定位到最后一致的动作', () => {
  const reroll = [past[0], { hash: 'r', pageId: '1b' }, past[2]];
  assert.deepEqual(align(past, reroll, pages), { ok: true, version: 2, selected: ['1b', '2a'] });
  for (const changed of [
    [{ hash: 'edited' }, ...past.slice(1)], [past[0], past[2]], [past[0], { hash: 'native-swipe' }, past[2]],
    [past[0], { hash: 'r', pageId: 'missing' }, past[2]], [past[0], { hash: 'edit', pageId: '1a' }, past[2]],
  ]) {
    assert.deepEqual(align(past, changed, pages), { ok: false, version: 0, selected: [] });
  }
  assert.deepEqual(align(past, past.slice(0, 2), pages), { ok: false, version: 1, selected: ['1a'] });
});

test('已经追问第一版时改成另一版，会停在追问前。上楼和追问一起改成相应版本可接续',()=>{
  const first={...a,pageId:'answer-a',replyTo:a.pageId};
  const second={...a,pageId:'answer-b',replyTo:b.pageId};
  const known=[...pages,first,second];
  const initial=[past[1],{hash:'aa',pageId:first.pageId}];
  const other={hash:'bb',pageId:b.pageId};
  assert.deepEqual(align(initial,[other,initial[1]],known),{ok:false,version:1,selected:['1b']});
  assert.deepEqual(align([],[other,initial[1]],known),{ok:false,version:1,selected:['1b']});
  assert.deepEqual(align([],[other,{hash:'ab',pageId:second.pageId}],known),
    {ok:true,version:1,selected:['1b','answer-b']});
  // 分支明确保留过的上楼在核对范围外，第一条新回应仍然可以接它。
  assert.deepEqual(align([],[initial[1]],known),{ok:true,version:1,selected:['answer-a']});
});
