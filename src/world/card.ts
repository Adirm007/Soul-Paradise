import { readFileSync, writeFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { buildWorldRegistry } from './components.ts';
import { worldVersion } from './edition.ts';
import type { WorldRegistry } from './contracts.ts';
import {
  BOOK_FILE, OP_SPECS, STAT_ENGINE, STAT_LIMIT_BYTES, ejsEntries, loadLoreBook, loreEntries, openingChoices, regexScripts, type LoreEntry,
} from './narrative-sync.ts';

// 夜历四百年主卡。89 条世界书原样收录（关键词、常驻、顺序不变），再追加 8 个 SP 动态条目。
// SP 条目与独立模式的提示词来自 narrative-sync.ts 的同一份分段源；开局选项、语感和物价从数据读取。
const directory=new URL('../../tavern/world/',import.meta.url);
export const cardFile='天亮只到城门.json';
export const pictureFile='天亮只到城门.png';
export const coverFile='release-assets/天亮只到城门-卡面.png';
export const bookFile='天亮只到城门-世界见闻.json';
export const cardName='天亮只到城门 · 夜历四百年';
const bookName='夜历四百年 · 世界书';
const scriptName='夜历四百年 · 世界联动';
const bridge=readFileSync(new URL('bridge.js',directory),'utf8');

/** 原书条目 → 酒馆世界书格式，字段逐项保留。 */
function bookEntry(e:LoreEntry) {
  return {
    ...e,
    uid:e.uid,key:[...(e.key??[])],keysecondary:[...(e.keysecondary??[])],comment:e.comment,content:e.content,
    constant:!!e.constant,selective:e.selective??true,order:e.order??100,position:e.position??0,disable:!!e.disable,
  };
}
/** 原书条目 → 角色卡内嵌 character_book 格式（V2 规范）。 */
function cardEntry(e:ReturnType<typeof bookEntry>,id:number) {
  return {
    id,keys:e.key,secondary_keys:e.keysecondary,comment:e.comment,name:e.comment,content:e.content,
    constant:e.constant,selective:e.selective,insertion_order:e.order,enabled:!e.disable,
    position:e.position===1?'after_char':'before_char',
    extensions:{
      position:e.position,depth:e.depth??4,role:e.role??0,
      exclude_recursion:e.excludeRecursion??true,prevent_recursion:e.preventRecursion??true,
      match_whole_words:e.matchWholeWords??false,probability:e.probability??100,useProbability:e.useProbability??true,
      selectiveLogic:e.selectiveLogic??0,group:e.group??'',scan_depth:e.scanDepth??null,case_sensitive:e.caseSensitive??null,
    },
  };
}

/** 纯酒馆精简引擎用的数据：从注册表压缩，缺项时 bridge 用内置的物价标尺。 */
function tavernData(registry?:WorldRegistry) {
  const opening=openingChoices(registry);
  const data:Record<string,unknown>={
    engine:STAT_ENGINE,book:bookName,statLimitBytes:STAT_LIMIT_BYTES,
    cities:opening.map(c=>({id:c.id,name:c.name,alias:c.alias,loreUids:c.loreUids})),
    ops:OP_SPECS.map(s=>({op:s.op,tier:s.tier,label:s.label})),
    limits:Object.fromEntries(OP_SPECS.map(s=>[s.op,
      Object.entries(s.fields).filter(([,f])=>['int','num','bool','str'].includes(f.kind))])),
  };
  if (!registry) return data;
  const price=(p:[number,number])=>Math.round((p[0]+p[1])/2);
  data.cities=[...registry.cities.values()].filter(c=>!c.retired).map(c=>({id:c.id,name:c.name,alias:c.alias,nation:c.nationId??null,
    priceIndex:c.priceIndex??1,clockOffsetMin:c.clockOffsetMin,
    style:c.narrativeStyle?{id:c.narrativeStyle.id,tonePrompt:c.narrativeStyle.tonePrompt}:null,
    currency:c.localCurrency?{id:c.localCurrency.id,name:c.localCurrency.name,rate:c.localCurrency.baseLiRate}:null,
    loreUids:[...new Set(c.lore.map(l=>l.uid))],
    districts:c.districts.map(d=>[d.id,d.name]),buildings:c.buildings.map(b=>[b.id,b.name,b.kind,b.facilities])}));
  data.items=[...registry.items.values()].map(i=>[i.id,i.name,price(i.price),i.category,i.city??[],i.alias??null]);
  data.weapons=[...registry.weapons.values()].map(w=>[w.id,w.name,price(w.price),w.firearm?.capacity??0]);
  data.ammo=[...registry.ammo.values()].map(a=>[a.id,a.name,price(a.price)]);
  data.relics=[...registry.relics.values()].map(r=>[r.id,r.name,r.usesPerDay,r.lore?.uid??null]);
  data.deities=[...registry.deities.values()].map(d=>({id:d.id,name:d.name,jealous:d.jealous,costs:d.costs,
    forbiddenRaces:d.forbiddenRaces??[],requiresMark:d.requiresMark??null,dark:d.darknessPenaltyPerDepth??0,lore:d.lore.uid}));
  data.races=[...registry.races.values()].map(r=>({id:r.id,name:r.name,diet:r.diet??'meals',forbidden:r.forbiddenDeities??[],lore:r.lore.uid,
    lineages:r.lineages?.map(l=>({id:l.id,name:l.name}))??[],
    hp:r.mods.hp??0,sanity:r.mods.sanityBase??0,sorceryDrain:r.mods.sorceryDrain??1}));
  data.spells=[...registry.spells.values()].filter(s=>!s.retired).map(s=>({id:s.id,name:s.name,civicMul:s.civicMul,maxLight:s.needs.maxLight,
    tiers:s.tiers.map(t=>[t.power,t.sanity,t.anomaly])}));
  data.properties=[...registry.properties.values()].map(p=>[p.id,p.name,p.city??'',p.price?price(p.price):0,p.rent?price(p.rent.li):0,p.rent?.per??'']);
  data.jobs=[...registry.jobs.values()].map(j=>[j.id,j.name,price(j.wage),j.shiftTicks,j.city??[]]);
  data.courses=[...registry.courses.values()].map(c=>[c.id,c.name,c.fee,c.sessions,c.sessionTicks,c.exam.pass,c.city??c.school.split('.')[0]??'']);
  data.games=[...registry.casinoGames.values()].map(g=>[g.id,g.name,g.minBet,g.maxBet,g.houseEdge,g.city??g.venue.split('.')[0]??'']);
  data.facilities=[...registry.facilities.values()].map(f=>[f.id,f.name,price(f.price),f.ticks,f.kind]);
  data.lines=[...registry.lines.values()].map(l=>[l.id,l.name,price(l.fare),l.hours,l.stops.map(s=>s.place)]);
  return data;
}

/** 开局：八城（或数据里的任意数量）与自定义开局，全部由数据生成。 */
function greetings(registry?:WorldRegistry) {
  const cities=openingChoices(registry);
  const list=cities.map((c,i)=>(i+1)+'. '+c.name+'（'+c.alias+'）—— '+c.summary).join('\n');
  const first='夜历四百年。城门外再也没有天亮。\n\n'+
    '赶夜路的人如今会多问一句：“你说的这一会儿，是多久，还是多远？”有人走了整整一夜，在最后一户人家门口看见了清晨。'+
    '屋里的猫眯着眼晒太阳，门外的人还得举着灯，才能看清自己鞋带散了。\n\n'+
    '轮到你了。先选一座城醒来：\n\n'+list+'\n\n'+
    (cities.length+1)+'. 自定义开局 —— 直接说出你的名字、种族、来历，想在哪座城、哪片荒野或哪个小聚落睁开眼。\n\n'+
    '回复编号或城名即可，也可以顺带说说你是谁。';
  const alternate=cities.map(c=>'夜历四百年，'+c.name+'（'+c.alias+'）。\n\n'+c.summary+'\n\n'+
    '你在这里醒来。先说说你是谁——名字、种族、身上带着什么——再说你睁眼时在做什么。');
  return {first,alternate};
}

export async function buildCard(registry:WorldRegistry=buildWorldRegistry()) {
  const book=loadLoreBook();
  const original=loreEntries(book).map(bookEntry);
  const dynamic=ejsEntries(book).map((e,i)=>bookEntry({
    uid:original.length+i,key:e.key,keysecondary:[],comment:e.title,content:e.content,constant:true,selective:false,
    order:e.order,position:e.position,depth:e.depth,role:0,disable:false,
    matchWholeWords:false,preventRecursion:true,excludeRecursion:true,probability:100,useProbability:true,
    addMemo:true,ignoreBudget:e.title!=='SP·按需设定',
  } as LoreEntry));
  const entries=[...original,...dynamic];
  const {first,alternate}=greetings(registry);
  const script=bridge.replace('/*__SOUL_DATA__*/null',()=>JSON.stringify(tavernData(registry)));
  const card={
    spec:'chara_card_v2',spec_version:'2.0',
    data:{
      name:cardName,
      description:'你叙述索兰大陆，扮演旅途中相遇的人。夜历四百年：只有有人长住的聚落迎来早晨，城门外是永夜。'+
        '魂是饭、是灯油、也是货币；理智会在黑暗里流失；武技、火器、黑暗观测魔法、神术与遗物各有代价。'+
        '把故事落在旅人这一步能看见、听到、碰到的事上。世界设定见内嵌世界书「'+bookName+'」。',
      personality:'译本质感的中文，名词具体、句子克制。不同的人有不同的口音、习惯和手头要紧的事。'+
        '他们会误解、还价、犹豫，也会记得旅人做过什么。用器物、光线、气味和声音写情绪。',
      scenario:'夜历400年，索兰大陆。八座大城与无数小聚落在永夜之间各自运转，靠白炉、灰轨、气灯与封盏维系。'+
        '买房、上学、打工、赌一把、追查一桩危机，或者只是把今天过好，都是旅人自己的决定。',
      first_mes:first,
      alternate_greetings:alternate,
      mes_example:'<START>\n{{user}}: 我推开餐馆的门，要一份热汤和面包。\n{{char}}: 门上的铜铃晃了两下。柜台后的女人抬头看你一眼，先看的是你的提灯。\n\n“热汤有，面包才出炉。”她把一只碗推过来，指了指墙上的价目牌，粉笔字被蒸汽熏得发糊。\n\n<world_ops>\n[{"op":"buy","item":"itm.hot_meal","n":1},{"op":"time","minutes":20}]\n</world_ops>',
      creator_notes:'直接回复开局编号或说出你的来历即可开始。正文自由书写，末尾折叠的〔世界变动〕由本卡脚本交给本地游戏结算：'+
        '有本地服务（先运行 Tavern.cmd 或 npm.cmd run world）时以本机账本为准，地图与聊天互通；没有本地服务时，脚本内置的精简引擎在酒馆变量里记账，战斗与三维地图暂不可用，重新连上后可一键并入。'+
        '买房、签喉契、插灯、远洋等高风险操作会在消息下方出现确认按钮，也可以在输入框里回复“确认 cf.N”。'+
        '请启用酒馆助手与提示词模板（EJS），并导入内嵌世界书。切换、编辑或删除楼层时，账本会回到对应版本。',
      system_prompt:'你是《天亮只到城门》的叙述者。写自由的文学正文：环境、动作、多人对话、氛围都由你来写，'+
        '先承接旅人刚做或刚说的事，再写在场者的反应，把旅人的台词、心意和决定留给玩家。'+
        '人物只知道亲历或听来的事，独见与梦魇只出现在当事人的视野里。'+
        '正文结束后，按〈输出协议〉在末尾附一段 <world_ops>，写明这一轮发生或旅人明确要做的世界变动；数字由引擎核定，以下一轮的裁决为准。',
      post_history_instructions:'承接上轮裁决与本轮必须呈现的事，正文后附 <world_ops>。世界规则只供遵守，不要在正文里复述，除非本轮情节正在野外或涉及插灯。',
      tags:['原创','永夜','黑暗奇幻','自由探索','单人角色扮演','生活模拟'],
      creator:'Soul Paradise',character_version:worldVersion,
      character_book:{
        name:bookName,extensions:{},
        entries:entries.map((e,i)=>cardEntry(e,i)),
      },
      extensions:{
        world:bookName,
        regex_scripts:regexScripts(),
        tavern_helper:{
          scripts:[{type:'script',enabled:true,name:scriptName,id:'338c8b9c-3093-4358-b9fc-71d7b20f8ff7',
            content:script,info:'同步正文与本地游戏：解析〔世界变动〕、镜像 stat_data、确认高风险操作、跟随改页与删改回溯；本地服务未启动时以精简引擎记账。',
            button:{enabled:false,buttons:[]},data:{},export_with:{data:false,button:false}}],
          variables:{},
        },
      },
    },
  };
  const worldBook={entries:Object.fromEntries(entries.map(e=>[String(e.uid),e]))};
  return {card,worldBook,counts:{book:original.length,dynamic:dynamic.length}};
}

// 制卡和验卡必须使用同一份完整注册表。资料错误直接中止，避免误发缺少物价与城市的卡。
const built=await buildCard();
export const card=built.card;
export const worldBook=built.worldBook;
// 在发行卡面的 IEND 前插入 V2 的 chara 文本块，原有图像块逐字节保留。
export function pictureCard(value:unknown=card) {
  const image=readFileSync(new URL('../../'+coverFile,import.meta.url));
  if (image.toString('ascii',image.length-8,image.length-4)!=='IEND') throw Error('封面文件无效。');
  const content=Buffer.from('chara\0'+Buffer.from(JSON.stringify(value)).toString('base64'),'ascii');
  const chunk=Buffer.alloc(12+content.length);
  chunk.writeUInt32BE(content.length);
  chunk.write('tEXt',4,4,'ascii');
  content.copy(chunk,8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),chunk.length-4);
  return Buffer.concat([image.subarray(0,-12),chunk,image.subarray(-12)]);
}
if (import.meta.main) {
  const {counts}=built;
  const leaked=JSON.stringify(card).match(/丰饶纪/g);
  if (leaked) throw Error('主卡仍含旧纪年字样 '+leaked.length+' 处。');
  if (counts.book!==Object.keys(loadLoreBook().entries).length) throw Error('世界书条目数不一致：'+BOOK_FILE);
  writeFileSync(new URL(pictureFile,directory),pictureCard(card));
  writeFileSync(new URL(cardFile,directory),JSON.stringify(card,null,2)+'\n');
  writeFileSync(new URL(bookFile,directory),JSON.stringify(worldBook,null,2)+'\n');
  console.log('已生成 '+cardName+' '+worldVersion+'：世界书 '+counts.book+' 条，动态条目 '+counts.dynamic+' 条。');
}
