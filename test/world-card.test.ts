import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ejs from 'ejs';
import { readPicture } from '../src/guest-png.ts';
import {createHash} from 'node:crypto';
import {card,legacyFile,bridge} from '../st/legacy.mjs';
import { worldBook, cardFile, bookFile,pictureFile,pictureCard } from '../src/world/card.ts';
import { worldVersion } from '../src/world/edition.ts';
import { WorldGame } from '../src/world/game.ts';
import { worldRegistry } from '../src/world/components.ts';
import { BOOK_FILE, blankStat, ejsEntries, parseReply, renderSegments, OP_SPECS, loreEntries, STAT_ENGINE, STAT_LIMIT_BYTES } from '../src/world/narrative-sync.ts';

const archive=(name:string)=>new URL('../tavern/world/'+name,import.meta.url);
const read=(name:string)=>readFileSync(name===BOOK_FILE?archive(name):legacyFile(name),'utf8');

test('已发行的历史回归件仍逐字节保持 12 月 20 日版本，封面、原书及卡内数据一致',()=>{
  const hashes=[
    [cardFile,'a1913ec381ac685276983f176e6d8989eacd6eabe4f4d853df80b78aa980e666'],
    [bookFile,'50d38052454d5e845a8bfb671c53ba132a02f19eabc20fe18910de5aa68a91e5'],
    [pictureFile,'87392315afc4650ac48b46d19634e5edb37bb9d5a1ff7cbd2441b097cfbe1b3b'],
  ] as const;
  for(const [file,hash] of hashes) assert.equal(createHash('sha256').update(readFileSync(archive(file))).digest('hex'),hash,file);
  const old=JSON.parse(readFileSync(archive(cardFile),'utf8'));
  const book=JSON.parse(readFileSync(archive(bookFile),'utf8')).entries;
  assert.ok(readFileSync(archive(pictureFile)).equals(pictureCard(old)));
  for(const entry of old.data.character_book.entries) assert.equal(entry.content,book[entry.id].content);
  for(const [i,entry] of Object.entries(JSON.parse(read(BOOK_FILE)).entries)) assert.deepEqual(entry,book[i]);
});

test('夜历主卡、开局、随卡资料与实际注册表一致。脚本只指向新版服务，无固定试玩和私有路径',()=>{
  assert.ok(JSON.stringify(JSON.parse(read(cardFile)))===JSON.stringify(card),'兼容卡与源码不一致，运行 node st/legacy.mjs');
  assert.equal(read('bridge.js'),bridge);
  assert.equal(card.spec,'chara_card_v2');
  assert.equal(card.spec_version,'2.0');
  const {data}=card;
  assert.equal(data.character_version,worldVersion);
  assert.match(data.system_prompt,/独见.*当事人/);
  assert.match(data.system_prompt,/文学正文.*<world_ops>/);
  for(const field of [data.description,data.first_mes,data.scenario,data.system_prompt]) assert.ok(field.length>=36);
  assert.match(data.first_mes,/你.*\n/);
  assert.match(data.first_mes,/自定义开局/);
  assert.doesNotMatch(data.first_mes,/JSON|启动|脚本|点击|选择一项|运行|测试|呈现|语感|篇章|本聚落|风格指令|写作指令|风物提示/);
  for(const alt of data.alternate_greetings) assert.doesNotMatch(alt,/呈现|语感|篇章|本聚落|风格指令|写作指令|风物提示/);
  const reg=worldRegistry();
  const cities=[...reg.cities.values()].filter(c=>!c.retired);
  assert.equal(data.alternate_greetings.length,cities.length);
  for(const city of cities) {
    assert.ok(data.first_mes.includes(city.name));
    assert.ok(data.alternate_greetings.some(s=>s.includes(city.name)));
  }
  const {scripts}=data.extensions.tavern_helper;
  assert.equal(scripts.length,1);
  const script=scripts[0]!;
  const [before,after]=read('bridge.js').split('/*__SOUL_DATA__*/null');
  assert.ok(before && after && script.content.startsWith(before) && script.content.endsWith(after));
  const embedded=JSON.parse(script.content.slice(before.length,-after.length));
  assert.equal(embedded.engine,STAT_ENGINE);
  assert.equal(embedded.statLimitBytes,STAT_LIMIT_BYTES);
  assert.deepEqual(embedded.races.flatMap((r:{lineages:{id:string}[]})=>r.lineages.map(l=>l.id)),
    [...reg.races.values()].flatMap(r=>r.lineages?.map(l=>l.id)??[]));
  assert.deepEqual(embedded.spells.map((s:{id:string})=>s.id),[...reg.spells.values()].filter(s=>!s.retired).map(s=>s.id));
  for(const key of ['cities','weapons','items','relics','deities','races','spells','properties','jobs','courses','facilities','lines'] as const)
    assert.equal(embedded[key].length,reg[key].size,key);
  assert.equal(embedded.games.length,reg.casinoGames.size);
  assert.deepEqual(embedded.ops,OP_SPECS.map(({op,label,tier})=>({op,label,tier})));
  for(const spec of OP_SPECS)assert.deepEqual(embedded.limits[spec.op],
    Object.entries(spec.fields).filter(([,f])=>['int','num','bool','str'].includes(f.kind)));
  assert.match(script.content,/127\.0\.0\.1:47835/);
  assert.match(script.content,/soul-world-port/);
  assert.match(script.content,/进入世界/);
  assert.doesNotThrow(()=>new Function(script.content));
  const example=parseReply(data.mes_example);
  assert.ok(example.found && !example.issues.length && example.ops.length===2);
  assert.ok(reg.items.has(String(example.ops[0]!.item)));
  for(const file of [cardFile,bookFile]) assert.doesNotMatch(read(file),
    /丰饶纪|七天档|回程灯|4783[1-4]|east-bridge\.json|first-week\.json|\b[A-Z]:[\\/]|api[_-]?key|Bearer /i);
});

test('PNG 和 JSON 使用完全相同的主卡与脚本文本。封面数据与发行卡面原稿一致',()=>{
  const png=readFileSync(legacyFile(pictureFile));
  assert.ok(png.equals(pictureCard(card)),pictureFile+' 与当前世界卡脚本不一致');
  const unpacked=readPicture(png,true);
  assert.ok(unpacked.card);
  assert.deepEqual(JSON.parse(Buffer.from(unpacked.card,'base64').toString('utf8')),card);
  const cover=readFileSync(new URL('../release-assets/天亮只到城门-卡面.png',import.meta.url));
  assert.ok(Buffer.concat([png.subarray(0,cover.length-12),png.subarray(-12)]).equals(cover));
  assert.ok(unpacked.png===readPicture(cover).png);
});

test('单列书完整保留 89 条原文与配置，内嵌书逐项同源，追加八个 SP 动态条目',()=>{
  assert.deepEqual(JSON.parse(read(bookFile)),worldBook);
  assert.equal(card.data.extensions.world,card.data.character_book.name);
  const original=JSON.parse(read(BOOK_FILE)).entries;
  assert.equal(Object.keys(original).length,89);
  const dynamic=ejsEntries();
  assert.equal(dynamic.length,8);
  const entries=card.data.character_book.entries;
  assert.equal(entries.length,97);
  assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
  assert.equal(new Set(entries.map(e=>e.comment)).size,entries.length);
  assert.equal(Object.keys(worldBook.entries).length,entries.length);
  for(const entry of entries) {
    const row=worldBook.entries[entry.id]!;
    assert.equal(row.uid,entry.id);
    assert.equal(row.comment,entry.comment);
    assert.deepEqual(row.key,entry.keys);
    assert.deepEqual(row.keysecondary,entry.secondary_keys);
    assert.equal(row.content,entry.content);
    assert.equal(row.order,entry.insertion_order);
    assert.equal(row.position,entry.extensions.position);
    assert.equal(row.constant,entry.constant);
    assert.equal(row.selective,entry.selective);
    assert.equal(row.disable,!entry.enabled);
    if (entry.id<89) assert.deepEqual(row,original[entry.id]);
    else {
      assert.match(row.comment,/^SP·/);
      assert.equal(row.content,dynamic[entry.id-89]!.content);
      assert.ok(row.constant && !row.disable && row.preventRecursion && row.excludeRecursion);
      assert.doesNotMatch(row.content,/\{\{|\}\}|<(?:user|char|bot)>/iu);
    }
  }
});

test('按宿主装入八个 EJS 条目。正常生成与独立分段完全一致，静默、未初始化时不出字',async t=>{
  const game=new WorldGame(':memory:',{seed:'纸页之间'});t.after(()=>game.close());
  const ref={saveId:'solo',branchId:'main'};
  game.open(ref);
  const payload={...ref,mode:'tavern',expectedVersion:0,requestId:'first',prompt:'我选维尔克，做个普通人。'};
  const prepared=await game.handle({...payload,op:'tell'});
  assert.ok('prompt' in prepared && prepared.prompt.includes('<现场参考>') && prepared.prompt.includes('<输出协议>'));
  const text='背后是昼夜不息的风，面前是门楣上第一线晨光。<world_ops>[{"op":"begin","race":"race.human","city":"velk"}]</world_ops>';
  const response=await game.handle({...payload,op:'finish',text});
  assert.ok('page' in response && response.page.requests===1);
  const stat=game.open(ref).statData;
  assert.equal(stat._rev,1);
  assert.ok(stat.verdict[0]!.ok);
  const book=new Map(loreEntries().map(e=>[e.comment,e.content]));
  const message='我在日井附近问火器的价钱。';
  for (const [value,type] of [[blankStat(),'normal'],[stat,'normal'],[stat,'quiet'],[null,'normal']] as const) {
    const out:string[]=[];
    let sp:unknown;
    for(const {content} of card.data.character_book.entries.slice(89)) {
      const html=await ejs.render(content.replace(/^@@.*\r?\n/gm,''),{
        define:(key:string,v:unknown)=>{assert.equal(key,'SP');sp=v;},SP:sp,
        getwi:async(name:string)=>book.get(name),getvar:(k:string)=>k==='stat_data'?value:null,
        runType:'generate',generateType:type,lastUserMessage:message,lastCharMessage:'',
      },{async:true});
      if(html.trim()) out.push(html.trim());
    }
    const expected=type==='quiet'||!value?[]:renderSegments(value,{mode:'linked',recent:message+'\n'}).map(r=>r.text.trim());
    assert.deepEqual(out,expected);
  }
});

test('文学正文没有指令也原样留下，文字中的魂、光照和动作不直接改账，历史折叠不吞正文',async t=>{
  const game=new WorldGame(':memory:',{seed:'三枚魂'});t.after(()=>game.close());
  const ref={saveId:'solo',branchId:'main'};
  const initial=game.open(ref);
  const payload={...ref,mode:'tavern',expectedVersion:0,requestId:'first',prompt:'请看看附近'};
  await game.handle({...payload,op:'tell'});
  const prose='雨把炉边的光抹得很淡。有人笑着说，“刚才我得了三盏魂。”';
  const response=await game.handle({...payload,op:'finish',text:prose});
  assert.ok('page' in response && response.page.requests===1 && response.page.text===prose);
  const after=game.open(ref);
  assert.equal(after.statData.pack.zhan,initial.statData.pack.zhan);
  const [fold,trim]=card.data.extensions.regex_scripts;
  assert.ok(fold?.markdownOnly && trim?.promptOnly && trim.minDepth===3);
  const line=prose+'<world_ops>[]</world_ops>';
  const replace=(r:typeof fold)=>line.replace(new RegExp(r.findRegex.slice(1,-2),'g'),r.replaceString);
  assert.ok(replace(fold).startsWith(prose+'<details'));
  assert.equal(replace(trim),prose);
  assert.match(card.data.post_history_instructions,/承接上轮裁决.*<world_ops>.*不要在正文里复述/);
  assert.doesNotMatch(card.data.post_history_instructions,/城门外始终是永夜/);
  assert.match(card.data.creator_notes,/精简引擎.*重新连上.*并入/);
});
