import { readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { buildWorldRegistry } from './components.ts';
import type { WorldRegistry } from './contracts.ts';
import { loreEntries, openingChoices, regexScripts, type LoreEntry } from './narrative-sync.ts';

// 角色卡正文、开局和内嵌世界书。脚本内容与版本号由 st/build.mjs 打包时填入。
export const cardName='Soul Paradise';
export const coverFile='release-assets/Soul-Paradise-卡面.png';

/** 世界书条目 → 角色卡内嵌 character_book 格式（V2 规范）。关键词、常驻和顺序原样收录。 */
function cardEntry(e:LoreEntry,id:number) {
  return {
    id,keys:[...(e.key??[])],secondary_keys:[...(e.keysecondary??[])],comment:e.comment,name:e.comment,content:e.content,
    constant:!!e.constant,selective:e.selective??true,insertion_order:e.order??100,enabled:!e.disable,
    position:e.position===1?'after_char':'before_char',
    extensions:{
      position:e.position??0,depth:e.depth??4,role:e.role??0,
      exclude_recursion:e.excludeRecursion??true,prevent_recursion:e.preventRecursion??true,
      match_whole_words:e.matchWholeWords??false,probability:e.probability??100,useProbability:e.useProbability??true,
      selectiveLogic:e.selectiveLogic??0,group:e.group??'',scan_depth:e.scanDepth??null,case_sensitive:e.caseSensitive??null,
    },
  };
}

/** 开局：注册表里的每座城，加一条自定义开局。 */
function greetings(registry:WorldRegistry) {
  const cities=openingChoices(registry);
  const list=cities.map((c,i)=>(i+1)+'. '+c.name+'（'+c.alias+'）—— '+c.summary).join('\n');
  const first='夜历四百年。有人住的地方，才会天亮。\n\n'+
    '赶夜路的人如今会多问一句：“你说的这一会儿，是多久，还是多远？”有人走了整整一夜，在最后一户人家门口看见了清晨。'+
    '屋里的猫眯着眼晒太阳，门外的人还得举着灯，才能看清自己鞋带散了。\n\n'+
    '轮到你了。先选一座城醒来：\n\n'+list+'\n\n'+
    (cities.length+1)+'. 自定义开局 —— 直接说出你的名字、种族、来历，想在哪座城、哪片荒野或哪个小聚落睁开眼。\n\n'+
    '回复编号或城名即可，也可以顺带说说你是谁。';
  const alternate=cities.map(c=>c.name+'（'+c.alias+'）。\n\n'+c.summary+'\n\n'+
    '你在这里醒来。先说说你是谁——名字、种族、身上带着什么——再说你睁眼时在做什么。');
  return {first,alternate};
}

export function buildCard(registry:WorldRegistry=buildWorldRegistry()) {
  const {first,alternate}=greetings(registry);
  return {
    spec:'chara_card_v2',spec_version:'2.0',
    data:{
      name:cardName,
      description:'你叙述索兰大陆，扮演旅途中相遇的人。夜历400年：只有有人长住的聚落迎来早晨，城门外是永夜。'+
        '魂是饭、是灯油、也是货币；理智会在黑暗里流失；武技、火器、黑暗观测魔法、神术与遗物各有代价。'+
        '把故事落在旅人这一步能看见、听到、碰到的事上。世界设定见内嵌世界书「'+cardName+'」。',
      personality:'译本质感的中文，名词具体、句子克制。不同的人有不同的口音、习惯和手头要紧的事。'+
        '他们会误解、还价、犹豫，也会记得旅人做过什么。用器物、光线、气味和声音写情绪。',
      scenario:'夜历400年，索兰大陆。八座大城与无数小聚落在永夜之间各自运转，靠白炉、灰轨、气灯与封盏维系。'+
        '买房、上学、打工、赌一把、追查一桩危机，或者只是把今天过好，都是旅人自己的决定。',
      first_mes:first,
      alternate_greetings:alternate,
      mes_example:'<START>\n{{user}}: 我推开餐馆的门，要一份热汤和面包。\n{{char}}: 门上的铜铃晃了两下。柜台后的女人抬头看你一眼，先看的是你的提灯。\n\n“热汤有，面包才出炉。”她把一只碗推过来，指了指墙上的价目牌，粉笔字被蒸汽熏得发糊。\n\n<world_ops>\n[{"op":"buy","item":"itm.hot_meal","n":1},{"op":"time","minutes":20}]\n</world_ops>',
      creator_notes:'导入本卡的世界书、正则和酒馆助手脚本，允许脚本运行。首次打开会自动下载固定版本的内容，准备好后点「进入世界」。'+
        '地图、战斗、聊天和存档共用一份浏览器账本，请保留当前浏览器里酒馆的站点数据。',
      system_prompt:'你是《'+cardName+'》的叙述者。写自由的文学正文：环境、动作、多人对话、氛围都由你来写，'+
        '先承接旅人刚做或刚说的事，再写在场者的反应，把旅人的台词、心意和决定留给玩家。'+
        '人物只知道亲历或听来的事，独见与梦魇只出现在当事人的视野里。'+
        '正文结束后，按〈输出协议〉在末尾附一段 <world_ops>，写明这一轮发生或旅人明确要做的世界变动；数字由引擎核定，以下一轮的裁决为准。',
      post_history_instructions:'承接上轮裁决与本轮必须呈现的事，正文后附 <world_ops>。世界规则只供遵守，不要在正文里复述，除非本轮情节正在野外或涉及插灯。',
      tags:['原创','永夜','黑暗奇幻','自由探索','单人角色扮演','生活模拟'],
      creator:'Soul Paradise',character_version:'',
      character_book:{name:cardName,extensions:{},entries:loreEntries().map(cardEntry)},
      extensions:{
        world:cardName,
        regex_scripts:regexScripts(),
        tavern_helper:{
          scripts:[{type:'script',enabled:true,name:cardName,id:'338c8b9c-3093-4358-b9fc-71d7b20f8ff7',
            content:'',info:'下载并校验完整资源，在本浏览器中运行地图与账本，跟随聊天切页、编辑和回溯。',
            button:{enabled:false,buttons:[]},data:{},export_with:{data:false,button:false}}],
          variables:{},
        },
      },
    },
  };
}

// 在发行卡面的 IEND 前插入 V2 的 chara 文本块，原有图像块逐字节保留。
export function pictureCard(card:unknown) {
  const image=readFileSync(new URL('../../'+coverFile,import.meta.url));
  if (image.toString('ascii',image.length-8,image.length-4)!=='IEND') throw Error('封面文件无效。');
  const content=Buffer.from('chara\0'+Buffer.from(JSON.stringify(card)).toString('base64'),'ascii');
  const chunk=Buffer.alloc(12+content.length);
  chunk.writeUInt32BE(content.length);
  chunk.write('tEXt',4,4,'ascii');
  content.copy(chunk,8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),chunk.length-4);
  return Buffer.concat([image.subarray(0,-12),chunk,image.subarray(-12)]);
}
