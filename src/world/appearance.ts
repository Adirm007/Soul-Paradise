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
  ['server','酒馆侍者','侍者','酒馆女侍'],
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
] as const;
export type ResidentArt=typeof residentCatalog[number][0];
export const legacyArt={
  'flax-rope':'sailor','flax-pack':'courier','cart':'merchant',
  'pine-rope':'fisher','pine-pack':'porter','sentry':'captain',
} as const satisfies Record<string,ResidentArt>;
export const creatureArt=['herd','wing'] as const;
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

// 独立于世界随机流，也不使用每次可能不同的显示名和坐标。
function identity(id:string) {
  let value=2166136261;
  for(let i=0;i<id.length;i++) value=Math.imul(value^id.charCodeAt(i),16777619);
  return value>>>0;
}

/** 新人入册时优先采用明定造型，其次按职业和未占轮廓选择。传回值写入本人。 */
export function residentArt(id:string,role='',preferred?:string,used:Iterable<string>=[]):ResidentArt {
  const explicit=baseArt(preferred);
  if(explicit && preferred===explicit) return explicit;
  const roleKeys=residentCatalog.filter(([, ...roles])=>roles.some(label=>label===role)).map(row=>row[0]);
  const choices=roleKeys.length?roleKeys:explicit?[explicit]:residentArtKeys;
  const occupied=new Set(Array.from(used,baseArt));
  const free=choices.filter(key=>!occupied.has(key));
  const pool=free.length?free:choices;
  return pool[identity(id)%pool.length]!;
}
