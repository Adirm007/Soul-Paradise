import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { card, worldBook } from '../src/card.ts';

test('可导入的 V2 主卡、精简世界书和唯一助手脚本与源码一致', () => {
  const saved = JSON.parse(readFileSync(new URL('../tavern/Soul-Paradise.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, card, '请运行 npm.cmd run card 更新主卡');
  assert.equal(saved.spec, 'chara_card_v2');
  assert.equal(saved.data.character_book.entries.length, 7);
  const tram=saved.data.character_book.entries[6]!;
  assert.ok(tram.keys.some(key=>key==='芬恩'));
  assert.match(tram.content,/缆车.*白崖.*灰港.*六点/);
  assert.doesNotMatch(tram.content,/听铃鳐|签收|喊话|战胜|绕行/);
  const home=saved.data.character_book.entries[5]!;
  assert.ok(home.keys.some(key=>key==='回程灯'));
  assert.match(home.content,/木箱.*魂.*回程灯/);
  assert.doesNotMatch(home.content,/夹层|压痕|白陶碗|轮齿/);
  const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  assert.equal(saved.data.character_version,pkg.version);
  assert.match(saved.data.character_book.entries[4]!.content,/同行.*生命.*好感/);
  assert.doesNotMatch(JSON.stringify(saved.data),/购物袋|与人或物结缘|物件.*结缘/);
  assert.match(saved.data.system_prompt,/玩家.*做法.*在场.*玩家/);
  assert.doesNotMatch(saved.data.personality+saved.data.system_prompt,/不替|不擅|禁止|避免|切勿/);
  assert.match(saved.data.system_prompt,/结缘.*JSON/);
  assert.match(saved.data.character_book.entries[3]!.content,/日井镇.*四小时/);
  assert.ok(saved.data.character_book.entries[3]!.keys.some(key=>key==='灯罩'));
  assert.match(saved.data.character_book.entries[3]!.content,/诺尔/);
  assert.doesNotMatch(saved.data.character_book.entries[3]!.content,/太阳正照着井沿|银背镜片/);
  assert.equal(saved.data.extensions.tavern_helper.scripts.length, 1);
  assert.match(saved.data.first_mes, /铜锅/);
});

test('单独导入的精简世界书与主卡七条同源，只在命中关键词时启用', () => {
  const saved = JSON.parse(readFileSync(new URL('../tavern/灰港-旅行见闻.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, worldBook);
  assert.equal(Object.keys(saved.entries).length, 7);
  for (const entry of card.data.character_book.entries) {
    const row = worldBook.entries[entry.id]!;
    assert.equal(row.uid,entry.id);
    assert.equal(row.content,entry.content);
    assert.equal(row.comment,entry.name);
    // SillyTavern 转换内嵌书时从 comment 读标题，未指定位置则排在角色定义之后。
    assert.equal(entry.comment,row.comment);
    assert.equal(entry.position,'before_char');
    assert.equal(row.position,0);
    assert.equal(entry.selective,row.selective);
    assert.equal(row.matchWholeWords,false);
    assert.equal(entry.extensions.match_whole_words,false);
    assert.deepEqual(row.key,entry.keys);
    assert.equal(row.order,entry.insertion_order);
    assert.equal(row.disable,false);
    assert.equal(row.constant,false);
  }
});
