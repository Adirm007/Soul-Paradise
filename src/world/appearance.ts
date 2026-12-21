// 只在建立身份时挑一次，之后随本人保存 art。目录顺序也是居民图集的索引。
// 换名、换班或更换楼面时不重新分配。这里不接触人物账、浏览器或资料加载器。
export const residentCatalog = [
  ['courier','送信人','邮差','信使'],
  ['lamplighter','管灯人','掌灯人','守灯人'],
  ['baker','面包师','糕点师'],
  ['porter','搬运工','码头工'],
  ['tailor','织补工','裁缝'],
  ['ranger','巡路人','斥候'],
  ['fisher','渔夫','钓手','渔民'],
  ['smith','铁匠','维修工','锻工'],
  ['granny','老太太','老妇人','祖母'],
  ['adventurer','冒险者','领队','向导'],
  ['child','小孩','孩子','学童'],
  ['apothecary','药剂师','草药师','医生'],
  ['knight','女骑士','骑士','护卫'],
  ['priest','牧师','修女','神官'],
  ['hunter','猎人','猎手'],
  ['server','酒馆侍者','侍者','酒馆女侍','女侍'],
  ['merchant','商贩','商人','小贩'],
  ['surveyor','测绘员','绘图师'],
  ['clerk','理货员','店员','账房'],
  ['custodian','保管员','库管','钥匙保管人'],
  ['florist','花商','卖花人','花匠'],
  ['bard','吟游诗人','琴师','乐师'],
  ['shepherd','牧羊人','牧羊女'],
  ['sailor','水手','船员'],
  ['miner','矿工','采石工'],
  ['scholar','学者','抄写员','图书管理员'],
  ['witch','女巫','法师','占星师'],
  ['falconer','驯鹰人','驯兽师'],
  ['ferryman','船夫','摆渡人'],
  ['miller','磨坊主','磨坊工'],
  ['tinker','修理匠','工匠','维修工'],
  ['captain','卫队长','领队','守卫'],
  ['sundial','校晷员','日晷匠'],
  ['inspector','监察执事','监察官','审判官'],
  ['bellguard','铜铃护卫','商队护卫'],
  ['navigator','海图师','领航员','航海士'],
  ['salvager','打捞工','潜水员'],
  ['soupkeeper','施粥修士','炊事修士'],
  ['cablewatch','缆道巡检','缆道巡守'],
  ['glassblower','封盏吹制师','吹玻璃工','玻璃匠'],
  ['kilnhand','窑炉技工','窑工'],
  ['perfumer','暖房调香师','调香师'],
  ['shadowreader','暗室抄写员','暗室书记'],
  ['notary','公证员','公证官'],
  ['velvet','巡演演员','演员','名伶'],
  ['anatomist','解剖助教','解剖师'],
  ['liftwright','升降机匠','升降机技师'],
  ['raildispatch','轨道扳道员','扳道员'],
  ['warder','除厄师','巫女'],
  ['tramguide','电车车掌','车掌','电车乘务员'],
] as const;
export type ResidentArt=typeof residentCatalog[number][0];
export const legacyArt={
  'flax-rope':'sailor','flax-pack':'courier','cart':'merchant',
  'pine-rope':'fisher','pine-pack':'porter','sentry':'captain',
} as const satisfies Record<string,ResidentArt>;
export const revivedArt=['revived_hare','revived_goat','revived_horse','revived_bees','revived_hound','revived_stag','revived_mastiff','revived_sabertooth','revived_dawnbird'] as const;
export const creatureArt=['herd','wing',...revivedArt] as const;
export const avatarKeys=['traveler_m1','traveler_m2','traveler_m3','traveler_f1','traveler_f2','traveler_f3'] as const;
export type AvatarKey=typeof avatarKeys[number];
export function isAvatar(value:unknown):value is AvatarKey {
  return typeof value==='string' && avatarKeys.some(key=>key===value);
}
export const avatarOf=(value:unknown):AvatarKey=>isAvatar(value)?value:avatarKeys[0];
export const travelerArt='traveler' as const;
export const residentArtKeys:readonly ResidentArt[]=Object.freeze(residentCatalog.map(row=>row[0]));
const residents=new Set<string>(residentArtKeys);

export function isResidentArt(value:unknown):boolean {
  return typeof value==='string' && (residents.has(value) || Object.hasOwn(legacyArt,value));
}
export function isCreatureArt(value:unknown):boolean {
  return typeof value==='string' && creatureArt.some(key=>key===value);
}
export function baseArt(key:unknown):ResidentArt|undefined {
  if(typeof key!=='string') return;
  if(residents.has(key)) return key as ResidentArt;
  if(Object.hasOwn(legacyArt,key)) return legacyArt[key as keyof typeof legacyArt];
}

// 每条规则只管地图造型和公开职业。阵营、信仰、血统和能力仍取本人的资料。
export type Origin={culture:string;race:string;lineage:string|null};
type Speciality={art:ResidentArt;culture:string;race:string;lineage?:string;services:string[]};
export const specialities:Speciality[]=[
  {art:'sundial',culture:'alden',race:'human',services:['temple','school']},
  {art:'inspector',culture:'alden',race:'human',services:['temple','notary','bank']},
  // 奥尔登本地兽人谱系是猫与鹿，商队护卫用钝角护具，不另造可玩血统。
  {art:'bellguard',culture:'alden',race:'beastfolk',lineage:'deer',services:['station','jobboard','bank']},
  {art:'navigator',culture:'ashport',race:'human',services:['dock','school','library']},
  {art:'salvager',culture:'ashport',race:'beastfolk',lineage:'aquatic',services:['dock','workshop','jobboard']},
  {art:'soupkeeper',culture:'velk',race:'human',services:['canteen','meal','temple']},
  {art:'cablewatch',culture:'velk',race:'beastfolk',lineage:'wolf',services:['cable','station','jobboard']},
  {art:'glassblower',culture:'kalmor',race:'demon',services:['shop_lamps','workshop','prosthetics']},
  {art:'kilnhand',culture:'kalmor',race:'soul_doll',services:['workshop','shop_lamps','shop_arms']},
  {art:'perfumer',culture:'sylvane',race:'elf',services:['shop_herbs','sanatorium','hospital']},
  {art:'shadowreader',culture:'sylvane',race:'elf',services:['darkroom','library','school']},
  {art:'notary',culture:'blackwell',race:'vampire',services:['notary','bank','appraisal']},
  {art:'velvet',culture:'blackwell',race:'vampire',services:['theater','salon','casino']},
  {art:'anatomist',culture:'blackwell',race:'human',services:['hospital','sanatorium','school']},
  {art:'liftwright',culture:'mornhall',race:'dwarf',services:['lift','workshop','prosthetics']},
  {art:'raildispatch',culture:'mornhall',race:'soul_doll',services:['station','lift']},
  {art:'warder',culture:'yoimi',race:'beastfolk',lineage:'fox',services:['temple','shop_herbs']},
  {art:'tramguide',culture:'yoimi',race:'human',services:['tram','station']},
];
export const matchesOrigin=(job:Speciality,person:Pick<Origin,'race'|'lineage'>)=>
  person.race==='race.'+job.race && (!job.lineage || person.lineage?.split('.').at(-1)===job.lineage);
// 建城时会批量按职业查找，同名职业保留目录中的全部候选。
const byRole=new Map<string,ResidentArt[]>();
const roleNames=new Map<ResidentArt,string>();
for(const [key,...titles] of residentCatalog) {
  roleNames.set(key,titles[0]);
  for(const title of titles) {
    const keys=byRole.get(title)??[];
    keys.push(key);
    byRole.set(title,keys);
  }
}
const conventional=residentArtKeys.filter(art=>!specialities.some(job=>job.art===art));
export const publicRole=(key:ResidentArt)=>roleNames.get(key)!;

// 独立于世界随机流，也不使用每次可能不同的显示名和坐标。
function identity(id:string) {
  let value=2166136261;
  for(let i=0;i<id.length;i++) value=Math.imul(value^id.charCodeAt(i),16777619);
  return value>>>0;
}

/** 新人入册时优先采用明定造型，其次按职业和未占轮廓选择。传回值写入本人。 */
export function residentArt(id:string,role='',preferred?:string,used:Iterable<string>=[],origin?:Origin):ResidentArt {
  const explicit=baseArt(preferred);
  if(explicit && preferred===explicit) return explicit;
  const roleKeys=byRole.get(role);
  if(roleKeys?.length===1) return roleKeys[0]!;
  if(!roleKeys && explicit) return explicit;
  let choices:readonly ResidentArt[]=roleKeys??residentArtKeys;
  if(!roleKeys && origin) {
    const locals=specialities.filter(job=>job.culture===origin.culture && matchesOrigin(job,origin));
    choices=locals.length?locals.map(job=>job.art):conventional;
  }
  const occupied=new Set(Array.from(used,baseArt));
  const free=choices.filter(key=>!occupied.has(key));
  const pool=free.length?free:choices;
  return pool[identity(id)%pool.length]!;
}
