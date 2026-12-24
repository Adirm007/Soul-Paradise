import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readPicture } from '../src/guest-png.ts';
import { buildCard, cardName, coverFile, pictureCard } from '../src/world/card.ts';
import { worldRegistry } from '../src/world/components.ts';
import { WorldGame } from '../src/world/game.ts';
import { loreEntries, parseReply } from '../src/world/narrative-sync.ts';

const card=buildCard(),{data}=card;

test('卡名、世界书、脚本同名，每座城各有一条开局，卡内没有本机路径和密钥',()=>{
  assert.equal(card.spec,'chara_card_v2');
  assert.equal(cardName,'Soul Paradise');
  const {world,tavern_helper}=data.extensions;
  for(const name of [data.name,world,data.character_book.name,tavern_helper.scripts[0]!.name]) assert.equal(name,cardName);
  assert.equal(tavern_helper.scripts.length,1);
  const cities=[...worldRegistry().cities.values()].filter(c=>!c.retired);
  assert.equal(data.alternate_greetings.length,cities.length);
  for(const city of cities) {
    assert.ok(data.first_mes.includes(city.name));
    assert.ok(data.alternate_greetings.some(s=>s.includes(city.name)));
  }
  assert.match(data.first_mes,/自定义开局/);
  for(const text of [data.first_mes,...data.alternate_greetings])
    assert.doesNotMatch(text,/JSON|脚本|点击|测试|语感|篇章|风格指令|写作指令/);
  const example=parseReply(data.mes_example);
  assert.ok(example.found && !example.issues.length && example.ops.length===2);
  assert.ok(worldRegistry().items.has(String(example.ops[0]!.item)));
  assert.doesNotMatch(JSON.stringify(card),/天亮只到城门|\b[A-Z]:[\\/]{1,2}\w|api[_-]?key|Bearer /i);
});

test('内嵌世界书逐条来自资料，编号与标题不重复',()=>{
  const {entries}=data.character_book,source=loreEntries();
  assert.equal(entries.length,89);
  assert.equal(source.length,entries.length);
  assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
  assert.equal(new Set(entries.map(e=>e.comment)).size,entries.length);
  for(const [i,entry] of entries.entries()) {
    assert.equal(entry.content,source[i]!.content);
    assert.deepEqual(entry.keys,[...(source[i]!.key??[])]);
  }
});

test('写进封面的卡能原样读回，画面与发行卡面一致',()=>{
  const png=pictureCard(card),unpacked=readPicture(png,true);
  assert.ok(unpacked.card);
  assert.deepEqual(JSON.parse(Buffer.from(unpacked.card,'base64').toString('utf8')),JSON.parse(JSON.stringify(card)));
  const cover=readFileSync(new URL('../'+coverFile,import.meta.url));
  assert.ok(unpacked.png===readPicture(cover).png);
});

test('文学正文没有指令也原样留下，文字中的魂不直接改账，历史折叠不吞正文',async t=>{
  const game=new WorldGame(':memory:',{seed:'三枚魂'});t.after(()=>game.close());
  const ref={saveId:'solo',branchId:'main'},initial=game.open(ref);
  const payload={...ref,mode:'tavern',expectedVersion:0,requestId:'first',prompt:'请看看附近'};
  await game.handle({...payload,op:'tell'});
  const prose='雨把炉边的光抹得很淡。有人笑着说，“刚才我得了三盏魂。”';
  const response=await game.handle({...payload,op:'finish',text:prose});
  assert.ok('page' in response && response.page.requests===1 && response.page.text===prose);
  assert.equal(game.open(ref).statData.pack.zhan,initial.statData.pack.zhan);
  const [fold,trim]=data.extensions.regex_scripts;
  assert.ok(fold?.markdownOnly && trim?.promptOnly && trim.minDepth===3);
  const line=prose+'<world_ops>[]</world_ops>';
  const replace=(r:typeof fold)=>line.replace(new RegExp(r.findRegex.slice(1,-2),'g'),r.replaceString);
  assert.ok(replace(fold).startsWith(prose+'<details'));
  assert.equal(replace(trim),prose);
});
