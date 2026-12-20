import { existsSync } from 'node:fs';
import { validateRoads } from './roads.ts';
import { hourAt, ticksPerDay } from './time.ts';
import east from '../content/east-bridge.json' with { type:'json' };
import snow from '../content/snow.json' with { type:'json' };

export { east, snow };
export type Site = {name:string; settled:boolean; covered:boolean; exits:string[]; detail:string};
export type SiteId = keyof typeof east.sites | keyof typeof snow.sites;
type Resident = typeof snow.lives['well-keeper'];
type Pack = {
  id:string; version:number; name:string; requires:Record<string,number>; start?:string;
  offset:number; sunHours:number[]; sites:Record<string,Site>; entry?:{from:string;to:string};
  objects?:Record<string,{name:string;home:string}>;
  lives?:Record<string,Resident>;
  patrons?:Record<string,{name:string}>;
  events?:Record<string,typeof snow.events.mail>;
  jobs?:Record<string,typeof snow.jobs.wash>;
  miracles?:Record<string,typeof snow.miracles.chime>;
  returnLamp?:typeof east.returnLamp;
  tram?:typeof snow.tram;
};

function check(value:unknown,reason:string):asserts value {
  if (!value) throw new Error('内容包'+reason);
}
const key = /^[a-z][a-z0-9-]{0,62}$/;
const image = (file:string)=>existsSync(new URL('../web/'+file,import.meta.url));
const text = (s:unknown)=>typeof s==='string' && s.trim();

// 全部通过后才交给游戏。安装顺序不决定出口、编号或物资归属，原始定义可以重复加载。
export function compilePacks(packs:readonly Pack[],hasImage=image) {
  const versions=new Map<string,number>();
  const sites:Record<string,Site>=Object.create(null);
  const area:Record<string,Pack>=Object.create(null);
  const lives:Record<string,Omit<Resident,'sprite'> & {sprite:string|null}>=Object.create(null);
  const ids = new Map<string,{kind:string;owner:string}>();
  const missing = new Set<string>();
  for(const pack of packs) {
    check(!versions.has(pack.id),'编号重复 '+pack.id);
    check(key.test(pack.id) && Number.isSafeInteger(pack.version) && pack.version>0,'版本无效');
    versions.set(pack.id,pack.version);
    const [open,close]=pack.sunHours;
    check(pack.sunHours.length===2 && Number.isInteger(open) && Number.isInteger(close) &&
      open!>=0 && open!<close! && close!<=24 && Number.isSafeInteger(pack.offset) &&
      Math.abs(pack.offset)<48,'时钟无效 '+pack.id);
    for(const kind of ['sites','lives','objects','events','miracles','patrons','jobs'] as const) {
      for(const [id,value] of Object.entries(pack[kind]??{})) {
        check(key.test(id) && text(value.name),'条目无效 '+id);
        check(!ids.has(id),'编号重复 '+id);
        ids.set(id,{kind,owner:pack.id});
      }
    }
    for(const [id,place] of Object.entries(pack.sites)) {
      check(typeof place.settled==='boolean' && typeof place.covered==='boolean' && text(place.detail)
        && Array.isArray(place.exits),'地点无效 '+id);
      sites[id]=structuredClone(place);
      area[id]=pack;
    }
  }
  const pending = new Set(packs);
  const installed = new Set<string>();
  while (pending.size) {
    const pack=[...pending].find(pack=>Object.entries(pack.requires).every(([id,v])=>
      installed.has(id) && versions.get(id)===v));
    check(pack,'依赖缺失、版本不符或有循环');
    installed.add(pack.id);
    pending.delete(pack);
    if (pack.entry) {
      const {from,to}=pack.entry;
      check(sites[from] && area[to]===pack && Object.hasOwn(pack.requires,area[from]!.id),'入口依赖无效');
      sites[from].exits.push(to);
    }
  }
  const roots=packs.filter(pack=>pack.start!==undefined);
  const start=roots[0]?.start;
  check(start && roots.length===1 && area[start]===roots[0],'需要一个属于本包的起点');
  validateRoads(sites,start);
  for(const pack of packs) {
    function has(id:string,kind:string) {
      const ref=ids.get(id);
      return ref?.kind===kind && (ref.owner===pack.id || Object.hasOwn(pack.requires,ref.owner));
    }
    if (pack.id==='east-bridge' || pack.returnLamp) {
      const lamp=pack.returnLamp;
      check(lamp && text(lamp.name) && Number.isSafeInteger(lamp.cost) && lamp.cost>0 &&
        Number.isSafeInteger(lamp.duration) && lamp.duration>0 &&
        lamp.rooms && Object.keys(lamp.rooms).length===3 &&
        (['cellar','hall','room'] as const).every(at=>area[at]===pack && lamp.rooms[at]==='chest') &&
        lamp.reflect==='room','回程灯的房间、木箱或费用无效');
    }
    for(const [id,person] of Object.entries(pack.lives??{})) {
      check(has(person.home,'sites') && Number.isFinite(person.souls) && person.souls>=0 &&
        typeof person.nightborn==='boolean','人物地点或初值无效 '+id);
      check(/^[a-z0-9-]+\.png$/.test(person.sprite),'素材路径无效 '+id);
      if (!hasImage(person.sprite)) missing.add(person.sprite);
      lives[id]={...person,sprite:missing.has(person.sprite)?null:person.sprite};
    }
    for(const item of Object.values(pack.objects??{})) check(has(item.home,'sites'),'物件地点无效 '+item.name);
    for(const event of Object.values(pack.events??{})) {
      const {path,keeper,up,down,target,hold}=event;
      check(has(keeper,'lives') && pack.lives?.[keeper]?.home===path.at(-1),'守信人无效');
      check(has(up,'objects') && has(down,'objects') && up!==down &&
        pack.objects?.[up]?.home===path[0] && pack.objects?.[down]?.home===path.at(-1),'货物无效');
      check(path.length>=2 && new Set(path).size===path.length && path.includes(target) &&
        path.every((id,i)=>has(id,'sites') && (!i || sites[id]!.exits.includes(path[i-1]!))) &&
        Number.isSafeInteger(hold) && hold>0 && text(event.sun) && text(event.shade),'邮路或回信无效');
    }
    for (const job of Object.values(pack.jobs??{})) {
      const route=pack.events?.[job.route];
      check(route && has(job.route,'events') && has(job.item,'objects') &&
        ![route.up,route.down].includes(job.item) && pack.objects?.[job.item]?.home===route.path[0] &&
        Number.isSafeInteger(job.fee) && job.fee>0 && Number.isSafeInteger(job.duration) && job.duration>0,
        '委托引用或费用无效 '+job.name);
    }
    if (pack.id==='snow' || pack.tram) {
      const tram=pack.tram;
      check(tram && text(tram.name),'缺少缆车配置');
      const {from,to,job,operator,ticket,boss,hours}=tram;
      const route=pack.events?.[pack.jobs?.[job]?.route??''];
      check(route && route.path[0]===from && route.path[2]===to && sites[to]?.exits.includes(route.path.at(-1)!) &&
        pack.lives?.[operator]?.home===route.path.at(-1) && operator!==route.keeper &&
        pack.objects?.[ticket]?.home===to && hours?.length===2 && hours.every(Number.isInteger) &&
        hours[0]!>=0 && hours[1]!<=24 && hours[0]!<hours[1]!,'缆车线路、班次或车票无效');
      check(boss && key.test(boss.id) && !ids.has(boss.id) && text(boss.name) &&
        [boss.souls,boss.maxHealth,boss.speed,boss.force].every(n=>Number.isSafeInteger(n) && n>0) && boss.speed<=10,
        '缆车首领配置无效');
      ids.set(boss.id,{kind:'boss',owner:pack.id});
    }
    for(const entry of Object.values(pack.miracles??{}))
      check(has(entry.event,'events') && has(entry.patron,'patrons') &&
        ['small','medium','large'].includes(entry.cost),'神术指向无效 '+entry.name);
  }
  return {start,sites,area,lives,missing:[...missing],version:[...installed].map(id=>id+'-'+versions.get(id)).join('+')};
}

export const content = compilePacks([east,snow]);
export const sites = content.sites as Record<SiteId,Site>;
export const localTime=(ticks:number,id:string)=>(ticks%ticksPerDay+ticksPerDay+content.area[id]!.offset)%ticksPerDay;
export function sunWindow(ticks:number,id:string) {
  const hour=hourAt(localTime(ticks,id));
  const [open,close]=content.area[id]!.sunHours;
  return hour>=6 && hour<18 && hour>=open! && hour<close!;
}
