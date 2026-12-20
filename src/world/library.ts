import data from '../../content/world.json' with {type:'json'};

import campaign from '../../content/campaign.json' with {type:'json'};
import { isCreatureArt, isResidentArt } from './appearance.ts';
import { validProposal } from '../furniture.ts';
import { seasons } from './calendar.ts';

export type PlantCost={souls?:number;ticks?:number;item?:{id:string;count:number}};
export type Library=Omit<typeof data,"opening"> & {
  opening:Omit<typeof data.opening,"plant"> & {plant?:PlantCost;start?:'generated';stock?:'full'};
  campaign:typeof campaign;
  extension?:{id:string;name:string;version:number};
};
export const library:Library={...data,campaign};
export type Place=Library['places'][number];
export type Climate=Library['climates'][number];
export const weatherKinds=['clear','cloudy','rain','fog','snow'] as const;
export type WeatherKind=typeof weatherKinds[number];

export const landmarks=new Map([
  ['linen','晾衣架'],['stall','布棚摊位'],['barrow','手推车'],['cairn','碎石路标'],
  ['spire','风化石笋'],['stump','老树桩'],['column','断柱'],
]);

// 校验与手记共用同一套事实名。资料只引用这些编号，不能以显示文字冒充已取得的证据。
export const proofNames:Record<string,string>={
  trace:'路况勘查',study:'原个体的观察记录',fixture:'设备恢复运转',peace:'原个体已平息',
  won:'原个体已战胜',camp:'营地已供灯',witness:'同行者在场',watch:'核实交班效果',
  ticket:'两地直达票根',freight:'普通寄件签收单',shipment:'公共仓库入仓单',reply:'本人收信的回邮',report:'已拆阅的航报',
};

function check(ok:unknown,what:string):asserts ok {
  if (!ok) throw new Error('世界资料中的'+what+'无效');
}
const label=(s:string)=>typeof s==='string' && s.trim() && s.isWellFormed() && s.length<=180;
const identifier=(id:unknown)=>typeof id==='string' && /^[a-z][a-z0-9_.-]*$/.test(id) && !Object.hasOwn(Object.prototype,id);
const within=(n:number,min=1,max=99999999)=>Number.isSafeInteger(n) && n>=min && n<=max;
const labels=(names:string[])=>Array.isArray(names) && names.length && names.every(label);
const fields=(row:unknown,keys:readonly string[])=>!!row && typeof row==='object' && !Array.isArray(row) &&
  Object.keys(row).every(k=>keys.includes(k));

function validatePlant(cost:PlantCost,items:Library['items']) {
  check(fields(cost,['souls','ticks','item']) && (!Object.hasOwn(cost,'souls') || within(cost.souls!,0)) &&
    (!Object.hasOwn(cost,'ticks') || within(cost.ticks!,0,48)),'插灯费用或耗时');
  if (!Object.hasOwn(cost,'item')) return;
  const part=cost.item;
  check(part && fields(part,['id','count']) && identifier(part.id),'插灯物品');
  const spec=items.find(i=>i.id===part.id);
  check(spec && within(part.count,1,spec.charges),'插灯物品编号、数量或库存上限');
}

function validateClimate(c:Climate) {
  const range=(values:number[],min:number,max:number)=>Array.isArray(values) && values.length===2 &&
    within(values[0]!,min,max) && within(values[1]!,values[0]!,max);
  check(fields(c,['id','name','cold','morningFog','initial','patterns']) &&
    typeof c.cold==='boolean' && within(c.morningFog,1,10) && Array.isArray(c.patterns) &&
    within(c.patterns.length,1,weatherKinds.length),'气候表');
  const types=new Set<string>();
  for (const p of c.patterns) {
    check(fields(p,['kind','duration','intensity','wind','next']) && weatherKinds.some(k=>k===p.kind) &&
      !types.has(p.kind) && (p.kind!=='snow' || c.cold),'气候表中的天气种类或降雪条件');
    types.add(p.kind);
    check(range(p.duration,1,96) && range(p.intensity,1,100) && range(p.wind,0,100),'天气持续段、强度或风力区间');
  }
  // 固定五个权重槽。初始和每种后继都必须能抽到已配置的天气。
  function options(weights:Climate['initial']) {
    check(fields(weights,weatherKinds) && weatherKinds.every(k=>Object.hasOwn(weights,k) &&
      within(weights[k],0) && (!weights[k] || types.has(k))),'天气权重或后继');
    const choices=weatherKinds.filter(k=>weights[k]>0);
    check(choices.length,'天气权重总和');
    return choices;
  }
  const reachable=new Set(options(c.initial));
  const edges=new Map<string,WeatherKind[]>();
  for (const p of c.patterns) {
    const next=options(p.next);
    check(!(p.kind==='rain' && next.includes('snow') || p.kind==='snow' && next.includes('rain')),'雨雪直接转移');
    edges.set(p.kind,next);
  }
  for (const kind of reachable) for (const k of edges.get(kind)!) reachable.add(k);
  check(reachable.size===types.size,'气候表中的不可达天气');
}

// 在建库前检查全部引用。用途是资料中的词，效果和可观察到的事实才由规则定义。
export function validateLibrary(kit:Library) {
  check(kit && within(kit.version),'版本');
  validateLoreMap(kit.loreMap,kit.campaign.history.map(x=>x.uid));
  check(fields(kit.calendar,['seasonDays','startSeason']) && within(kit.calendar.seasonDays,1,366) &&
    seasons.some(name=>name===kit.calendar.startSeason),'历书季长或起始季节');
  const c=kit.campaign;
  check(c && within(c.version) && identifier(c.id),'世界资料包');
  const courier=c.courier;
  const postage=c.postage;
  check(postage && within(postage.letter,0,1200) && within(postage.parcel,0,1200) && within(postage.record,0,1200) &&
    label(postage.greeting),'寄运价目与平安信');
  check(courier && within(courier.fee,1,1200) && within(courier.seal,1,24) &&
    labels([courier.lit,courier.dark,courier.used,courier.kept,courier.missing,courier.blocked]),'留守通信');
  const {opening:o,density:d}=kit;
  check(o && within(o.souls) && within(o.sanity,1,100) && within(o.hp) && within(o.stamina,2) &&
    within(o.dayCost,0) && within(o.lampLife) && within(o.guard) && within(o.pulse),'开局与日程');
  check(d && within(d.foes,0,100) && within(d.devices,0,100),'密度');
  const {supply}=kit;
  check(supply && within(supply.price) && within(supply.wage) && within(supply.darkTicks) &&
    Array.isArray(supply.shifts) && supply.shifts.every(s=>within(s.ticks,1,24) && label(s.intent)),'补给与工作');
  check(Array.isArray(c.residents) && c.residents.every(r=>r && label(r.role)),'居民');
  for (const list of [kit.places,kit.regions,kit.climates,kit.fixtures,kit.creatures,kit.motives,kit.errands,kit.items,supply.shifts,c.disciplines,c.faiths,c.outfits,c.anomalies,c.journeys,c.shipments,c.fleets,c.expeditions,c.investigations,c.handoffs,c.settlements,c.stories,c.reactions,c.assists,c.duties,c.residents.map(r=>({...r,name:r.role}))]) {
    check(Array.isArray(list),'条目');
    const ids=new Set<string>();
    for (const row of list) {
      check(row && identifier(row.id) && !ids.has(row.id) && label(row.name),'编号或名称');
      ids.add(row.id);
    }
  }
  check(c.disciplines.length && c.disciplines.every(a=>label(a.use) && within(a.cost,0) && within(a.power) &&
    ['blade','arcane','divine','relic'].includes(a.school)),'能力');
  check(c.outfits.length && c.outfits.every(r=>label(r.detail) && within(r.guard,0) && within(r.stamina,0) &&
    typeof r.resilient==='boolean'),'装备');
  check(c.anomalies.length && c.anomalies.every(a=>label(a.tell) && within(a.health) && within(a.power,0) &&
    label(a.behavior)),'异常');
  check(c.faiths.length && c.faiths.every(f=>label(f.link) && label(f.sign) && label(f.identity) &&
    ['广传','秘传'].includes(f.reach) && within(f.power) && labels(f.impulse) && f.impulse.length===3 &&
    ['echo','share','locate','veil','warmth','warn'].includes(f.gift)),'信仰');
  check(labels(c.residentNames) && c.residents.length && c.residents.every(r=>label(r.work) && ['guide','comfort'].includes(r.talent) &&
    isResidentArt(r.art) && typeof r.nightborn==='boolean'),'居民');
  check(c.town && ['stock','dailyImport','meal','fuel','camp','outpost','found','hands'].every(k=>
    within(c.town[k as keyof typeof c.town])) && c.town.hands<=c.residents.length,'聚落');
  check(c.journeys.length && c.journeys.every(j=>label(j.detail) && within(j.ticks,1,48) && within(j.fare,0) &&
    typeof j.lit==='boolean' && within(j.post,1,48) && within(j.offset,-24,24) && within(j.daylight,1,18)),'远行');
  check(c.shipments.length && c.shipments.every(v=>within(v.amount) && within(v.fee,0,3000) && within(v.count,1,14)),'跨区调拨');
  check(c.fleets.length>=2 && c.fleets.every(v=>labels([v.log,v.object,v.mark,v.finding])),'船队记录');
  check(c.expeditions.some(v=>v.aid==='copy') && c.expeditions.every(v=>['copy','light'].includes(v.aid) &&
    within(v.ticks,1,96) && labels([v.departure,v.report])),'远航送行');
  // 资料可替换调查组合、运送方式和交接结果。所有分支都须有不依赖特定人物的退路。
  const proof=Object.keys(proofNames);
  const subset=(keys:string[],allowed:string[])=>Array.isArray(keys) &&
    new Set(keys).size===keys.length && keys.every(key=>allowed.includes(key));
  check(c.reactions.every(r=>label(r.note) && r.when.length &&
    subset(r.when,['close','far','hurt','lit','winded','moved','alone']) &&
    !(r.when.includes('close') && r.when.includes('far')) &&
    ['near','column','row','diagonal'].includes(r.shape)),'应变条件');
  const talents=['guide','comfort'];
  check(talents.every(t=>c.assists.some(a=>a.talents.includes(t))) && c.assists.every(a=>
    subset(a.talents,talents) && a.talents.length && within(a.guard,0,1200) && within(a.stamina,0,1200) &&
    a.guard+a.stamina>0 && label(a.note)),'援护方式');
  check(c.duties.some(d=>d.effect==='rest' && !d.cost) && c.duties.every(d=>
    ['rest','warning','beacon'].includes(d.effect) && within(d.segments,2,24) && within(d.duration,1,48) &&
    within(d.cost,d.effect==='beacon'?1:0,12) && labels([d.note,d.voice,d.question])),'值守工作');
  const w=c.workday;
  check(w && within(w.start,0,23) && within(w.end,w.start+1,24) &&
    within(w.required,1,(w.end-w.start)*2) && within(w.pay,1,3000),'居民出工');
  check(c.investigations.length && c.investigations.every(v=>label(v.note) &&
    subset(v.proofs,proof) && within(v.minimum,1,v.proofs.length) &&
    v.minimum<=v.proofs.length-Number(v.proofs.includes('peace') && v.proofs.includes('won'))),'调查条件');
  check(c.handoffs.some(h=>h.mode==='carry') && c.handoffs.every(h=>label(h.note) &&
    ['mail','carry','witness'].includes(h.mode)),'交接方式');
  check(c.settlements.every(r=>label(r.note) && ['post','supply','fare'].includes(r.benefit) &&
    subset(r.requires,proof) && subset(r.via,c.handoffs.map(v=>v.id)) && r.via.length) &&
    c.handoffs.every(h=>c.settlements.some(r=>r.via.includes(h.id) && !r.requires.length)),'交接去向');
  check(c.stories.length && c.stories.every(r=>labels([r.start,r.middle,r.end]) &&
    subset(r.paths,c.investigations.map(p=>p.id)) &&
    c.investigations.some(p=>r.paths.includes(p.id) && p.minimum===1 && p.proofs.includes('trace')) &&
    ['fixture','trace','calm','ticket','report'].includes(r.need)) && c.stories.some(r=>r.need!=='report'),'旅程');
  check(kit.regions.length && kit.regions.every(r=>labels(r.stems) && label(r.detail) &&
    label(r.ground)),'地域');
  for (const climate of kit.climates) validateClimate(climate);
  const climateIds=new Set(kit.climates.map(c=>c.id));
  check(kit.regions.every(r=>climateIds.has(r.climate)),'地区气候引用');
  const kinds=['room','wild','town'];
  check(kinds.every(k=>kit.places.some(p=>p.kind===k)),'地形种类');
  for (const p of kit.places) {
    check(kinds.includes(p.kind) && label(p.detail),'地点');
    if (p.kind!=='room') check(p.landmark && landmarks.has(p.landmark),'场景地标');
    if (p.kind==='room') check(validProposal({furniture:p.furniture,rules:[]}),'家具');
  }
  check(Array.isArray(kit.signs) && kit.signs.every(s=>s && identifier(s.id) && label(s.text)) &&
    new Set(kit.signs.map(s=>s.id)).size===kit.signs.length,'线索');
  const levels=['up','down','side'];
  check(Array.isArray(kit.rooms) && levels.every(l=>kit.rooms.some(r=>r.levels?.includes(l))),'空间类型');
  for (const r of kit.rooms) check(label(r.name) && labels(r.levels) && r.levels.every(l=>levels.includes(l)) &&
    labels(r.styles) && r.styles.every(s=>['stone','timber','terrace'].includes(s)) &&
    validProposal({furniture:r.furniture,rules:[]}),'空间部件');
  const effects=new Set([...data.items.flatMap(i=>i.effects.map(e=>e.op)),'guard']);
  const traits=new Set<string>();
  for (const item of kit.items) {
    check(within(item.charges) && labels(item.tags),'物品用途或次数');
    item.tags.forEach(tag=>traits.add(tag));
    check(Array.isArray(item.effects) && item.effects.every(e=>
      label(e.op) && effects.has(e.op) && within(e.value,-999)),'物品效果');
  }
  if (Object.hasOwn(o,'plant')) validatePlant(o.plant!,kit.items);
  check(!c.expeditions.some(v=>v.aid==='light') || kit.items.some(i=>i.effects.some(e=>e.op==='shine')),'远航照明物资');
  check(!d.devices || kit.fixtures.length,'设备密度');
  for (const f of kit.fixtures) {
    check(traits.has(f.need),'设备所需用途');
    check(['light','shelter','signal'].includes(f.benefit) && label(f.clue) && label(f.done),'设备效果');
  }
  check(!d.foes || kit.creatures.length,'生物密度');
  for (const c of kit.creatures) {
    check(within(c.speed,1,10) && within(c.hp) && within(c.souls),'生物速度、生命或残魂');
    check(labels(c.calm) && c.calm.every(tag=>traits.has(tag)),'安抚所需用途');
    check(isCreatureArt(c.art) && Array.isArray(c.moves) && c.moves.length &&
      c.moves.every(m=>within(m.power) && label(m.tell) && ['near','column','row','diagonal'].includes(m.shape)),'生物行动');
  }
  check(!(kit.motives.length || kit.errands.length) || labels(kit.people),'委托人');
  for (const e of kit.errands) {
    check(within(e.reward,0) && label(e.role) && label(e.intent),'室内委托人或报酬');
    check(traits.has(e.need),'室内委托所需用途');
  }
  for (const m of kit.motives) {
    check(within(m.reward,0) && label(m.role) && label(m.intent),'委托人或报酬');
    check(Array.isArray(m.goals) && m.goals.length && m.goals.every(g=>Array.isArray(g) && g.length &&
      g.every(fact=>['active','safe','traced'].includes(fact))),'任务条件');
  }
}


import { isValidId, mergeContentPack, type WorldRegistry, type ContentExtensionPack, type LoreMappingEntry } from './contracts.ts';

// JSON 数组在 TS 中是 number[]，导入后统一核对元组、交叉引用与不可放宽的规则。
const {format,id,name,version,loreMap,regions,narrativeStyles,races,weapons,ammo,armor,items,spells,
  backfires,relics,minorRelicTemplates,monsters,nightKings}=data;
export const defaultS1Pack={format,id,name,version,loreMap,regions,narrativeStyles,races,weapons,ammo,armor,items,
  spells,backfires,relics,minorRelicTemplates,monsters,nightKings} as unknown as ContentExtensionPack;
export {loreMap};
export function validateLoreMap(map:LoreMappingEntry[]=loreMap,required=campaign.history.map(x=>x.uid)){
  const seen=new Set<number>();
  for(const row of map){
    check(within(row.uid,0)&&!seen.has(row.uid)&&row.targets.length&&row.targets.every(isValidId),'世界书映射 '+row.uid);
    seen.add(row.uid);
  }
  check(required.every(uid=>seen.has(uid)),'世界书缺页');
  return seen.size;
}
export function validateS1(r:WorldRegistry) {
  validateLoreMap(r.loreMap);
  for(const group of [r.races,r.weapons,r.ammo,r.armor,r.items,r.spells,r.backfires,r.relics,r.monsters,r.nightKings,r.regions]){
    for(const x of group.values()) check(isValidId(x.id)&&label(x.name),x.id);
  }
  for(const race of r.races.values()) check(race.traits.length&&race.social&&race.mods,race.id);
  for(const x of [...r.weapons.values(),...r.armor.values(),...r.items.values(),...r.ammo.values()]){
    check(x.price.length===2&&within(x.price[0],0)&&within(x.price[1],x.price[0]),x.id+'定价');
  }
  for(const w of r.weapons.values()){
    const g=w.firearm;
    check(w.wound.length&&within(w.damage[0])&&within(w.damage[1],w.damage[0])&&within(w.noise,0,g?4:1),w.id+'杀伤');
    if(g) check(within(g.capacity)&&g.reloadTicksPerRound>0&&g.ammo.length&&g.ammo.every(a=>r.ammo.has(a))
      &&Object.values(g.misfire).every(p=>p>=0&&p<=1),w.id+'弹仓');
  }
  for(const x of r.spells.values()) check(x.needs.unobserved&&['dark','pitch'].includes(x.needs.maxLight)&&x.civicMul>0&&x.civicMul<=.4&&
    x.tiers.length===3&&x.tiers.every(t=>within(t.sanity)&&within(t.anomaly,0,5)&&t.power>0&&t.range>0)
    &&x.backfire.length&&x.backfire.every(id=>r.backfires.has(id)),x.id+'观测与反噬');
  for(const x of r.relics.values()) check(labels([x.rule,x.limit,x.cost,x.mechanic])&&x.fakeChance>=0&&x.fakeChance<=1,x.id+'代价');
  for(const x of r.monsters.values()) check(x.moves.length>=3&&x.moves.every(m=>label(m.tell)&&m.power>=0)&&label(x.signature),x.id+'招式');
  for(const x of r.nightKings.values()) check(x.omens.length>=3&&label(x.law)&&x.persistent&&x.killable===false,x.id+'领域');
  for(const x of r.regions.values()) check(x.monsterPool.every(id=>r.monsters.has(id))&&x.nightKingPool?.every(id=>r.nightKings.has(id))!==false,x.id+'栖息地');
}
export function registerS1(registry:WorldRegistry) {
  mergeContentPack(registry,defaultS1Pack);
  validateS1(registry);
  return registry;
}

// 供集中联验在合并扩展包后调用。数量随包变化，不用首版数字裁断后续资料。
export function projectS1Inventory(registry:WorldRegistry){
  const r=registry,arms=[...r.weapons.values()].filter(x=>!x.retired);
  const monsters=[...r.monsters.values()].filter(x=>!x.retired);
  const races=[...r.races.values()].filter(x=>!x.retired);
  const spells=[...r.spells.values()].filter(x=>!x.retired);
  const references=new Set<string>([defaultS1Pack.id]);
  for(const map of Object.values(r))if(map instanceof Map)for(const id of map.keys())references.add(id);
  const unresolved=r.loreMap.flatMap(x=>x.targets.filter(id=>!references.has(id)).map(id=>({uid:x.uid,id})));
  const minor=r.minorRelicTemplates;
  return {
    lore:r.loreMap.filter(x=>x.targets.length).length,unresolved,regions:r.regions.size,items:r.items.size,
    races:races.map(x=>({id:x.id,mods:Object.keys(x.mods).length,traits:x.traits.length,
      social:Object.keys(x.social.cityAttitude).length+Object.keys(x.social.orgAttitude).length,lineages:x.lineages?.length??0})),
    melee:arms.filter(x=>!x.firearm).length,firearms:arms.filter(x=>x.firearm&&!x.mountedOnly).length,
    mounted:arms.filter(x=>x.mountedOnly).length,ammunition:r.ammo.size,armor:r.armor.size,
    spells:spells.length,tiers:spells.reduce((a,x)=>a+x.tiers.length,0),phenomena:[...new Set(spells.map(x=>x.phenomenon))],
    techniques:campaign.techniques.length,backfires:r.backfires.size,relics:r.relics.size,
    rules:minor.filter(x=>x.kind==='rule').length,costs:minor.filter(x=>x.kind==='cost').length,
    anomalies:campaign.anomalies.length,masks:campaign.masks.length,wounds:campaign.wounds.length,
    monsters:monsters.length,moves:monsters.reduce((a,x)=>a+x.moves.length,0),
    kings:[...r.nightKings.values()].map(x=>({id:x.id,omens:x.omens.length,law:x.lawId,persistent:x.persistent,killable:x.killable}))
  };
}
