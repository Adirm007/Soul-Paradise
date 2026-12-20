// 按实物登记。一项代表一套独立的剪影、衣装与职业用品，不把旧键或色差另算。
export const traveler='traveler';
export const residents=[
  ['courier','送信人','短翘马尾、翼章便帽','绛红短外套、信囊与信封'],
  ['lamplighter','管灯人','乌蓝发髻、铜发圈','靛青兜领、铜柄罩灯'],
  ['baker','面包师','蜜桃色卷刘海、蓬松白帽','白围裙、十字刀纹麦包'],
  ['porter','搬运工','寸头、厚眉和宽肩','束腰皮背心、绳捆货箱'],
  ['tailor','织补工','墨紫及腰直发、绣花发带','收腰蓬裙、大剪和针线'],
  ['ranger','巡路人','红棕高马尾、偏侧长羽','橄榄短披肩、羽箭筒'],
  ['fisher','渔夫','灰蓝鬓毛、宽沿油布帽','油布短褂、长钓竿和鱼'],
  ['smith','铁匠','赤铜乱丸髻、护目镜','焦褐皮围裙、短柄锻锤'],
  ['granny','老太太','灰白发髻、半月镜','弓背紫披巾、曲柄手杖'],
  ['adventurer','冒险者','斜分碎发、细红头巾','高开衩外套、卷毯与短刃'],
  ['child','小孩','栗色翘发、圆眼','宽袖背带裤、木兔玩具'],
  ['apothecary','药剂师','薰衣草双麻花辫、叶片','开摆浅色长衣、球底药瓶'],
  ['knight','女骑士','白金长马尾、金属额冠','亮钢肩甲、风筝盾'],
  ['priest','牧师','金发、深色包头巾','长法衣、金色仪杖'],
  ['hunter','猎人','栗色蓬发、狼毛兜帽','毛皮短甲、反曲弓'],
  ['server','酒馆侍者','草莓色双卷尾、蕾丝头巾','打褶裙和白围裙、木杯托盘'],
  ['merchant','商贩','卷须、插羽扁帽','镶边外套、悬盘秤'],
  ['surveyor','测绘员','琥珀短发、黄铜单片镜','短夹克、测距镜和图筒'],
  ['clerk','理货员','偏分短发、耳后短笔','纽扣背心、木夹账板'],
  ['custodian','保管员','霜灰侧卷、黑发箍','立领长衣、大铜钥匙'],
  ['florist','花商','浅金松卷、花冠','荷叶裙、玫瑰提篮'],
  ['bard','吟游诗人','焰色长卷、长翎贝雷帽','彩边斗篷、鲁特琴'],
  ['shepherd','牧羊人','浅麦双辫、软布帽','羊毛围肩、长牧杖'],
  ['sailor','水手','海蓝翘卷、条纹头巾','水手翻领、缆绳与小锚'],
  ['miner','矿工','浓须、铆钉皮盔','厚皮护胸、矿镐'],
  ['scholar','学者','黑蓝内扣短发、圆眼镜','方领学袍、厚书'],
  ['witch','女巫','紫长发、弯顶宽边帽','星纹袍、水晶杖'],
  ['falconer','驯鹰人','沙金碎发、束额皮带','高护领、鹰与厚手套'],
  ['ferryman','船夫','银须、深皱眉','麻布长衣、木桨'],
  ['miller','磨坊主','蜜色低马尾、方巾','卷袖长围裙、面粉袋'],
  ['tinker','修理匠','莓红短双尾、皮革耳罩','斜扣工装、开口扳手'],
  ['captain','卫队长','白鬓、红鬃护鼻盔','锁甲披风、长枪'],
].map(([key,role,hair,dress])=>Object.freeze({key,role,hair,dress}));

export const aliases=Object.freeze({
  'flax-rope':'sailor','flax-pack':'courier',cart:'merchant',
  'pine-rope':'fisher','pine-pack':'porter',sentry:'captain',
});
export const castKeys=[traveler,...residents.map(r=>r.key)];
export const characterFiles=[
  'catalog.js','motion.js','equipment.png','creatures.png','traveler-dialogue.png','traveler-portrait.png',
  ...castKeys.map(key=>key+'.png'),
].map(file=>'characters/'+file);

export function artOf(action) {
  if(typeof action!=='string') return;
  if(['player','player-lit','climb','climb-left','climb-lit','climb-lit-left'].includes(action)) return traveler;
  if(Object.hasOwn(aliases,action)) return aliases[action];
  if(castKeys.includes(action)) return action;
}
export const drawings=Object.freeze({
  [traveler]:Object.freeze({
    neutral:{portrait:'/characters/traveler-portrait.png',illustration:'/characters/traveler-dialogue.png'},
  }),
});
export function dialogueArt(art,expression='neutral') {
  const key=artOf(art);
  if(!key || !Object.hasOwn(drawings,key)) return;
  const set=drawings[key],base=set.neutral;
  return Object.hasOwn(set,expression)?{...base,...set[expression]}:base;
}
