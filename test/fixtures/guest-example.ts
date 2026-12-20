import { readFileSync, writeFileSync } from 'node:fs';
import { bytes, chunk } from './visitors.ts';
import { guestFormat, previewGuest } from '../../src/guest-files.ts';

const example=(name:string)=>new URL('../../examples/'+name,import.meta.url);

const card={
  spec:'chara_card_v2',spec_version:'2.0',
  data:{
    name:'伊沃·维恩',
    description:'五十四岁的制灯师，住在渡口。常把两股白麻拧成一根，一股往左，一股往右。走远路前，他会用指甲在灯芯上掐一道印。过桥时烧到那儿，就该回头了。',
    personality:'说话慢。记得每一家的窗子有多高，记不住人名。别人问起他的手艺，总先谈起哪一段路上风大。',
    scenario:'昨夜的渡船停开了。他提着一盏刚换好芯的灯，推开了食堂的门。',
    first_mes:'“窗台上还有空位吗？这截麻线淋了雨。等它晒干，你的灯就能用了。”',
    mes_example:'<START>\n{{user}}：你不怕带错灯芯？\n{{char}}：“河对岸第三扇窗，两指宽。给他家送粗了，头一个晚上就得熏黑房梁。”',
    creator_notes:'原创普通来客，供试走角色导入。可另用来客包查看独立地图棋子。',
    alternate_greetings:['“桥头那扇窗，昨天还没离河这么近吧？”'],creator:'Soul Paradise',character_version:'1.0',
    tags:['渡口','制灯师'],system_prompt:'',post_history_instructions:'',extensions:{},
  },
};

export function generateGuestExample() {
  const portrait=readFileSync(example('伊沃-肖像.png'));
  const token=readFileSync(example('伊沃-棋子.png'));
  const png=Buffer.concat([portrait.subarray(0,-12),chunk('tEXt',Buffer.from('chara\0'+bytes(card))),portrait.subarray(-12)]);
  const {source,profile}=previewGuest({file:png.toString('base64'),images:{token:token.toString('base64')}});
  const pack={format:guestFormat,version:1,...source,profile:{...profile,name:'伊沃',origin:'芦苇渡口'}};
  return {card,png,pack};
}

if (import.meta.main) {
  const {card,png,pack}=generateGuestExample();
  writeFileSync(example('伊沃.v2.json'),JSON.stringify(card,null,2)+'\n');
  writeFileSync(example('伊沃.v2.png'),png);
  writeFileSync(example('伊沃.guest.json'),JSON.stringify(pack)+'\n');
  console.log('已生成制灯师 V2 JSON、PNG 和来客包。');
}
