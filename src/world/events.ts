import { residentArt } from './appearance.ts';
import { hasLayout, sceneOf } from './scene.ts';
import type { DetachedFacts } from './scene-facts.ts';
import { vitality } from './expedition.ts';
import { routeTo } from '../roads.ts';
import { add } from '../souls.ts';
import { ticksPerDay } from '../time.ts';
import { catalog, randomFrom } from '../furniture.ts';
import { address, pickFrom, type Region } from './map.ts';
import { addPerson, anchor, atDeck, board, position, settleFoe, walk, type Mark, type Space } from './space.ts';
import { landmarks, type Library } from './library.ts';
import type { State } from './simulation.ts';
import { shineDuration, stakeLight } from './illumination.ts';

export type Creature=Library['creatures'][number];
export type Item=Library['items'][number];
export type Foe={
  id:string; kind:string; calm:string; hp:number; phase:'watch'|'active'|'won'|'peace'|'withdrawn';
  odd?:Library['campaign']['anomalies'][number];aidGauge?:number;turns?:number;
  plan?:{move:number;reaction?:string};aidBy?:string;cover?:number;
  remains:number; gauge:number; beat:number; cell:number; position:number; intent:number[];
};
export type Trouble={
  id:string; fixture?:string; active:boolean; traced:boolean; glowUntil:number; foe?:Foe;
  absent?:DetachedFacts;
  passages?:string[];seenFoe?:string;
  vacant?:number; darkHistory?:number;births?:number;
};
export type Errand={motive:string;speaker:string;zone:string;on:string};
export type Visit={type:'errand';from:string;event:Errand};
export type Job={
  id:string; origin:string; destination:string; route:string[]; person:string; art:string; motive:string;
  subject?:string; resolved?:{id:string;phase:'peace'|'won';at:number};
  inside?:Omit<Errand,'motive'>;
  delivered?:string;
  accepted:boolean; paid:boolean; reserve:number;
};
export type Events={
  jobs:Record<string,Job>; troubles:Record<string,Trouble>; charges:Record<string,number>;
  earned:number;traded:number;lastShift:number;
};
export type Meeting={type:'meet';destination:string;motive:string};
export type Market={type:'shift'|'supply';id:string};
export type Work={type:'accept';id:string}|{type:'report';id:string;item?:string}|{type:'use';id:string}|{type:'trace'}|Meeting|Market|Visit;

export function find<T extends {id:string}>(pool:T[],id:string):T {
  const row=pool.find(row=>row.id===id);
  if (!row) throw new Error('内容引用不存在 '+id);
  return row;
}

function life(seed:string,kind:Creature,pick:ReturnType<typeof pickFrom>):Foe {
  return {id:address(seed,'life'),kind:kind.id,hp:kind.hp,calm:pick(kind.calm),phase:'watch',remains:0,
    gauge:0,beat:0,cell:pick([0,1,2]),position:7,intent:[]};
}

export function trouble(at:string,kit:Library,fixture?:string,creature?:string):Trouble {
  const pick=pickFrom(at+'/sign');
  const t:Trouble={id:address(at,'situation'),active:false,traced:false,glowUntil:0};
  if (fixture || randomFrom(at+'/device')(100)<kit.density.devices)
    t.fixture=fixture??pick(kit.fixtures).id;
  if (creature || randomFrom(at+'/wild')(100)<kit.density.foes) {
    const kind=creature?find(kit.creatures,creature):pick(kit.creatures);
    t.foe=life(at,kind,pick);
  }
  return t;
}

// 邻接灯路只压低生成倾向，既有个体的特征终身固定。新旧地区走同一张交班表。
export function nature(map:Region,events:Pick<Events,'troubles'>,key:string,kit:Library) {
  const t=events.troubles[key]!,foe=t.foe;
  if (!foe || foe.odd || !kit.campaign.anomalies.length) return;
  const steady=(id:string)=>{
    const event=events.troubles[id];
    return map.sites[id]!.settled || !!(event?.active && event.fixture && find(kit.fixtures,event.fixture).benefit==='light');
  };
  const route=routeTo(map.sites,key,steady);
  const depth=route?.length??0;
  const history=t.darkHistory??0;
  const reach=map.sites[key]!.exits.filter(id=>!steady(id)).length;
  const bias=Math.min(56,Math.max(0,depth-1)*5+Math.max(0,reach-1)*2+Math.floor(history/48));
  if (depth<2 || randomFrom(foe.id+'/chance')(100)>=bias) return;
  foe.odd=structuredClone(pickFrom(foe.id+'/trait')(kit.campaign.anomalies));
  foe.hp+=foe.odd.health;
}
export type Habitat=Pick<Events,'troubles'> & {map:Region};
export function nightfall(region:Habitat,kit:Library,ticks:number,present:Set<string>,bright:Set<string>) {
  if (!kit.density.foes) return;
  for (const [key,t] of Object.entries(region.troubles)) {
    const site=region.map.sites[key]!;
    if (!hasLayout(region.map,key)) continue;
    const dark=!site.settled && !bright.has(key) && t.glowUntil<=ticks &&
      !(t.active && t.fixture && find(kit.fixtures,t.fixture).benefit==='light');
    if (dark) t.darkHistory=(t.darkHistory??0)+1;
    if (!dark || present.has(key) || (t.foe && (t.foe.phase!=='won' || t.foe.remains))) {
      delete t.vacant;
      continue;
    }
    t.vacant=(t.vacant??0)+1;
    if (t.vacant<kit.supply.darkTicks) continue;
    delete t.vacant;
    const seed=address(sceneOf(region.map,key).layout!.id,key+'/dark/'+ticks);
    if (randomFrom(seed)(100)>=kit.density.foes) continue;
    const pick=pickFrom(seed),kind=pick(kit.creatures);
    const foe=life(seed,kind,pick);
    if (stakeLight(region.map,key,board(site.space)[foe.cell]!,ticks,kit)) continue;
    if (settleFoe(site.space,foe.cell,kind.name,kind.art)) {
      t.foe=foe;
      t.births=(t.births??0)+1;
      nature(region.map,region,key,kit);
    }
  }
}

function possible(t:Trouble,group:string[]) {
  return group.every(key=>key==='safe'?!!t.foe:key==='active'?!!t.fixture:key==='traced');
}

// 委托寻找实际可往返的地点。先分配近处的目标，按人物需要选择可验的结果。
// 现场物件、敌人、委托各自有编号。途中无须接单，也能和它们交互。
function offer(map:Region,events:Events & Partial<Pick<State,'company'>>,origin:string,kit:Library,request?:Meeting,allowed?:(id:string)=>boolean) {
  if (events.jobs[origin]) return;
  const pick=pickFrom(origin+'/work');
  const used=Object.values(events.jobs);
  const matches=(key:string)=>kit.motives.filter(m=>(!request || m.id===request.motive) &&
    m.goals.some(group=>possible(events.troubles[key]!,group)));
  const candidates=Object.keys(events.troubles)
    .filter(key=>(!request || request.destination===key) && !used.some(job=>job.destination===key) && matches(key).length)
    .map(key=>routeTo(map.sites,origin,id=>id===key,allowed)!)
    .filter(path=>path?.length).sort((a,b)=>a.length-b.length);
  if (!candidates.length) return;
  const route=pick(candidates.filter(path=>path.length<=candidates[0]!.length+1));
  const next=pick(matches(route.at(-1)!));
  const names=kit.people.filter(n=>!used.some(job=>job.person===n));
  const id=address(origin,'request');
  const art=residentArt(id,next.role,'art' in next && typeof next.art==='string'?next.art:undefined,
    [...used.map(j=>j.art),...Object.values(events.company?.members??{}).map(p=>p.art)]);
  const subject=events.troubles[route.at(-1)!]!.foe?.id;
  events.jobs[origin]={id,art,origin,destination:route.at(-1)!,route,...(subject?{subject}:{}),
    person:pick(names.length?names:kit.people),motive:next.id,accepted:false,paid:false,reserve:next.reward};
}

export function populate(map:Region,kit:Library) {
  const events:Events={jobs:{},troubles:{},charges:Object.fromEntries(kit.items.map(i=>[i.id,kit.opening.stock==='full'?i.charges:Number(i.tags.includes('bandage')||i.tags.includes('oil'))])),earned:0,traded:0,lastShift:-1};
  for (const site of Object.values(map.sites)) if (!site.settled) events.troubles[site.id]=trouble(site.id,kit);
  for (const key of Object.keys(events.troubles)) nature(map,events,key,kit);
  for (const site of Object.values(map.sites)) if (site.kind==='town') offer(map,events,site.id,kit);
  for (const site of Object.values(map.sites)) if (!markSite(map,events,site.id,kit))
    throw new Error('现场实体没有可用位置');
  return events;
}

// 人物和报酬来自本地资料。楼层内的物件号可以重名，必须和所在楼面及可查的记号一起核对。
function draftErrand(s:State,kit:Library,id:string,request:Errand,space=s.map.sites[id]!.space):Job|undefined {
  const site=s.map.sites[id]!;
  const {motive,speaker,zone,on}=request;
  const spec=kit.errands.find(e=>e.id===motive);
  const target=space.decks.find(d=>d.id===zone);
  if (site.kind!=='room' || s.jobs[id] || !spec || !space.decks.some(d=>d.id===speaker) ||
      !target?.layout.items.some(i=>i.id===on) || !target.clues?.some(c=>c.on===on)) return;
  const used=new Set(Object.values(s.jobs).map(j=>j.person));
  const names=kit.people.filter(n=>!used.has(n));
  const person=pickFrom(id+'/person')(names.length?names:kit.people);
  const jobId=address(id,'request');
  const art=residentArt(jobId,spec.role,'art' in spec && typeof spec.art==='string'?spec.art:undefined,
    [...Object.values(s.jobs),...Object.values(s.company.members)].map(p=>p.art));
  return {id:jobId,art,origin:id,destination:id,route:[],person,motive,inside:{speaker,zone,on},
    accepted:false,paid:false,reserve:spec.reward};
}

export function placeErrand(s:State,kit:Library,id:string,request:Errand) {
  const job=draftErrand(s,kit,id,request);
  if (!job) return false;
  s.jobs[id]=job;
  return true;
}

const portrait=(job:Job)=>({jobId:job.id,name:job.person,art:job.art});

export function visitRoom(s:State,kit:Library,space:Space,event:Errand) {
  const job=draftErrand(s,kit,s.at,event,space);
  if (job && addPerson(space,s.at,event.speaker,portrait(job))) return job;
}

// 提案只能选看清过的家具。到过一层和看清那一层是两件事，查过的记号另存在原物件上。
export function errands(s:State,kit:Library) {
  const site=s.map.sites[s.at]!,{space}=site,here=atDeck(space);
  if (site.kind!=='room' || !here || s.jobs[s.at] || !s.hp || !kit.errands.length) return [];
  const targets=space.decks.flatMap(deck=>{
    if (deck!==here && !deck.observed) return [];
    return (deck.clues??[]).flatMap(clue=>{
      const item=deck.layout.items.find(i=>i.id===clue.on);
      if (!item) return [];
      return [{zone:deck.id,on:item.id,place:deck.name,part:catalog[item.id].name,ready:!!deck.examined?.[item.id]}];
    });
  });
  if (!targets.length || !addPerson(structuredClone(space),site.id,here.id,{name:'',art:''})) return [];
  return targets.flatMap(({zone,on,place,part,ready})=>kit.errands.map(({id,role,name,need,reward})=>{
    const action:Visit={type:'errand',from:site.id,event:{speaker:here.id,zone,on,motive:id}};
    const label='拟在'+here.name+'遇到一位'+role+'，商量「'+name+'」。'+
      (ready?'你已查过'+place+'的'+part+'，可以用先前的记录':'可去细看'+place+'的'+part)+
      '，也可交一份能提供「'+need+'」的物品';
    return {action,label,role,name,place,part,need,ready,reward};
  }));
}

export function invite(s:State,kit:Library,a:Visit) {
  if (a.from!==s.at) return;
  const {speaker,zone,on,motive}=a.event;
  const option=errands(s,kit).find(({action:{event:e}})=>e.speaker===speaker && e.zone===zone && e.on===on && e.motive===motive);
  if (!option) return;
  const job=visitRoom(s,kit,s.map.sites[s.at]!.space,option.action.event);
  if (!job) return;
  s.jobs[s.at]=job;
  return '遇到'+option.role+job.person+'。'+job.person+'想请你核对'+option.place+'的'+option.part+'上的记号。';
}

export function jobHere(s:State) {
  const job=s.jobs[s.at];
  const deck=atDeck(s.map.sites[s.at]!.space);
  return job && deck?.id===(job.inside?.speaker??'entry') &&
    deck.marks?.some(m=>m.role==='person' && m.jobId===job.id && m.art===job.art)?job:undefined;
}

export function markSite(map:Region,events:Events,id:string,kit:Library,seed=id) {
  const site=map.sites[id]!;
  const art=find(kit.places,site.template).landmark;
  const roles:Pick<Mark,'role'|'art'|'name'|'jobId'>[]=[];
  if (art) roles.push({role:'landmark',name:landmarks.get(art)!,art});
  const job=events.jobs[id],t=events.troubles[id];
  if (job) roles.push({role:'person',...portrait(job)});
  if (t?.fixture) {
    const device=find(kit.fixtures,t.fixture);
    roles.push({role:'device',name:device.name,art:device.benefit});
  }
  if (t?.foe) {
    const foe=find(kit.creatures,t.foe.kind);
    roles.push({role:'foe',name:foe.name,art:foe.art});
  }
  if (roles.length && !anchor(site.space,seed,roles,t?.foe?.cell,job?.inside?.speaker)) return false;
  // 已胜的个体只保留战场九格上的领取位置，不能再摆一个活人标记。
  if (t?.foe?.phase==='won') {
    const entry=site.space.decks.find(d=>d.id==='entry')!;
    entry.marks=(entry.marks??[]).filter(m=>m.role!=='foe');
  }
  return true;
}

// 同一批动机也可以在普通房间产生委托。只有已经实地勘查的地点才有可交谈的依据。
export function prospects(s:State,kit:Library) {
  const room=s.map.sites[s.at]!;
  const jobs=Object.values(s.jobs);
  if (room.kind!=='room' || s.jobs[s.at] || s.hp<=0 || !kit.people.length) return [];
  const used=new Set(jobs.map(j=>j.destination)),seen=new Set(s.visited);
  const choices=Object.entries(s.troubles).flatMap(([destination,event])=>{
    if (!event.traced || used.has(destination) || !seen.has(destination) ||
        !routeTo(s.map.sites,s.at,id=>id===destination,id=>seen.has(id))) return [];
    return kit.motives.filter(m=>m.goals.some(g=>possible(event,g))).map(m=>({
      destination,motive:m.id,role:m.role,place:s.map.sites[destination]!.name,name:m.name,
    }));
  });
  if (!choices.length || !anchor(structuredClone(room.space),s.at,[{role:'person',name:'',art:''}])) return [];
  return choices;
}

export function meet(s:State,kit:Library,request:Meeting) {
  if (!prospects(s,kit).some(p=>p.destination===request.destination && p.motive===request.motive)) return;
  offer(s.map,s,s.at,kit,request,id=>s.visited.includes(id));
  const job=s.jobs[s.at];
  if (!job || !markSite(s.map,s,s.at,kit)) return;
  const spec=find(kit.motives,job.motive);
  return spec.role+job.person+'来打听'+s.map.sites[job.destination]!.name+'的情况。';
}
export const safe=(t:Trouble)=>t.foe?.phase==='peace' || t.foe?.phase==='won';
export function benefit(s:State,kit:Library) {
  const t=s.troubles[s.at];
  return t?.active && t.fixture?find(kit.fixtures,t.fixture).benefit:null;
}
const measures={safe:'通路恢复平静',active:'设备运转',traced:'实地勘查'};
// 只在原个体确实被解决时写入。替换、消失或生成另一只都不构成完成证据。
export function recordResolution(s:State) {
  const foe=s.troubles[s.at]?.foe;
  if (!foe || foe.phase!=='peace' && foe.phase!=='won') return;
  for (const job of Object.values(s.jobs)) if (!job.resolved && job.destination===s.at && job.subject===foe.id)
    job.resolved={id:foe.id,phase:foe.phase,at:s.ticks};
}

export function progress(s:State,kit:Library,job:Job) {
  if (job.inside) {
    const {speaker,zone,on}=job.inside;
    const site=s.map.sites[job.origin]!;
    const spec=find(kit.errands,job.motive);
    const at=find(site.space.decks,speaker),target=find(site.space.decks,zone);
    const part=catalog[find(target.layout.items,on).id].name;
    const ready=!!target.examined?.[on];
    const check='细看'+target.name+'的'+part;
    return {...job,name:spec.name,role:spec.role,intent:spec.intent,reward:spec.reward,
      place:target.name,originName:at.name,directions:[target.name],ready,
      goals:[[{name:check,done:ready}]],inside:{...job.inside,part,need:spec.need,site:site.name}};
  }
  const spec=find(kit.motives,job.motive);
  const issue=s.troubles[job.destination]!;
  // 委托只跟踪提出时的目标。原个体离场后，后来的生物既不抹掉结论，也不凭空添加新条件。
  const facts={safe:!!job.subject && (job.resolved?.id===job.subject || issue.foe?.id===job.subject && safe(issue)),active:issue.active,traced:issue.traced};
  const goals=spec.goals.filter(group=>possible(issue,group.filter(k=>k!=='safe')) && (job.subject || !group.includes('safe'))).map(group=>group.map(key=>({
    name:measures[key as keyof typeof facts],done:facts[key as keyof typeof facts],
  })));
  const {subject,resolved,inside,...brief}=job;
  return {...brief,inside:null,name:spec.name,role:spec.role,intent:spec.intent,reward:spec.reward,goals,
    place:s.map.sites[job.destination]!.name,originName:s.map.sites[job.origin]!.name,
    directions:job.route.map(id=>s.map.sites[id]!.name),
    ready:goals.some(group=>group.every(g=>g.done))};
}
export function deal(s:State,kit:Library,a:Work & {type:'accept'|'report'}) {
  const job=jobHere(s);
  if (!job || a.id!==job.id || job.paid) return {reason:'unavailable'};
  const {ready,inside,place}=progress(s,kit,job);
  if (a.type==='accept') {
    if (job.accepted) return {reason:'unchanged'};
    job.accepted=true;
    return {text:'答应'+job.person+(inside?'，核对'+place+'的'+inside.part+'上的记号。':'，去看一看'+place+'的情况。')};
  }
  if (!job.accepted) return {reason:'unfinished'};
  let proof='核对现场记录';
  if (a.item!==undefined) {
    const item=kit.items.find(i=>i.id===a.item);
    if (!inside || !item?.tags.includes(inside.need)) return {reason:'invalid_target'};
    if (!s.charges[item.id]) return {reason:'empty'};
    s.charges[item.id]!--;
    job.delivered=item.id;
    proof='收下你递来的一份'+item.name;
  } else if (!ready) return {reason:'unfinished'};
  s.jug=add(s.jug,job.reserve);
  const text=job.person+proof+'，把约好的 '+job.reserve+' 厘魂转入你的壶里。';
  job.reserve=0;
  job.paid=true;
  return {text};
}

export function inventory(s:State,kit:Library) {
  return kit.items.map(item=>({...item,charges:s.charges[item.id]!,capacity:item.charges,shine:shineDuration(item)}));
}

// 按实际工作段计酬。上一份货单交接后，下一份可直接领取。
export function supply(s:State,kit:Library,lit=true) {
  const site=s.map.sites[s.at]!;
  const deck=atDeck(site.space);
  const stall=deck?.marks?.find(m=>m.role==='landmark');
  if (site.kind!=='town' || !stall || !s.hp) return null;
  const day=Math.floor(s.ticks/ticksPerDay);
  const {price,wage,shifts}=kit.supply;
  const seed=address(site.id,'work/'+day);
  const spec=!shifts.length ? null:pickFrom(seed+'/'+s.ticks)(shifts);
  const shift=spec?{...spec,id:address(seed+'/'+s.ticks,spec.id),wage:Math.floor(wage*spec.ticks/16)}:null;
  if (!lit && !shift) return null;
  return {shift,price,place:lit?stall.name:'招呼声传来的地方',lit};
}

export function trade(s:State,kit:Library,a:Market,lit:boolean) {
  const market=supply(s,kit,lit);
  if (!market) return {reason:'unavailable'} as const;
  const space=s.map.sites[s.at]!.space;
  const front=position(atDeck(space)!.marks!.find(m=>m.role==='landmark')!.front);
  const path=front===position(space.foot)?[]:walk(space,front,true);
  if (!path) return {reason:'unreachable'} as const;
  if (a.type==='shift') {
    const shift=market.shift;
    if (!shift || shift.id!==a.id) return {reason:'unavailable'} as const;
    s.lastShift=Math.floor(s.ticks/ticksPerDay);
    s.earned=add(s.earned,shift.wage);
    s.jug=add(s.jug,shift.wage);
    return {path,ticks:shift.ticks,text:'远行队预付了 '+shift.wage+' 厘魂。你'+(lit?'在'+market.place+'旁':'循声过去')+shift.name+'。'};
  }
  const item=kit.items.find(i=>i.id===a.id);
  if (!item) return {reason:'invalid_target'} as const;
  if (s.charges[item.id]!>=item.charges) return {reason:'full'} as const;
  const price=item.price[0]??market.price;
  if (s.jug<price) return {reason:'insufficient'} as const;
  s.jug=add(s.jug,-price);
  s.traded=add(s.traded,price);
  s.charges[item.id]!++;
  return {path,ticks:0,text:'付给远行队 '+price+' 厘魂，补充一份'+item.name+'。'};
}
export function situation(t:Trouble,kit:Library) {
  const fixture=t.fixture?find(kit.fixtures,t.fixture):null;
  return {id:t.id,active:t.active,traced:t.traced,name:fixture?.name??null,need:fixture?.need??null,
    text:fixture?(t.active?fixture.done:fixture.clue):null,benefit:fixture?.benefit??null};
}

export function use(s:State,kit:Library,id:string) {
  const item=kit.items.find(i=>i.id===id);
  if (!item || !s.charges[id]) return {reason:'empty'};
  const t=s.troubles[s.at], report:string[]=[];
  let guard=0;
  if (t) {
    const fixture=t.fixture?find(kit.fixtures,t.fixture):null;
    if (fixture && !t.active && item.tags.includes(fixture.need)) {
      t.active=true;
      report.push(fixture.done);
    }
    if (t.foe && !safe(t) && item.tags.includes(t.foe.calm)) {
      t.foe.phase='peace';
      report.push(find(kit.creatures,t.foe.kind).name+'收起了戒备，给你让开了路。');
    }
  }
  for (const {op,value} of item.effects) {
    if (t?.foe?.phase==='active' && op==='guard') {
      guard+=value;
      report.push('这一拍能抵消 '+value+' 点伤害。');
    }
    if (t?.foe?.phase==='active' && op==='delay' && t.foe.gauge) {
      t.foe.gauge=Math.max(0,t.foe.gauge-value);
      report.push('对方的速度条退到 '+t.foe.gauge+'。');
    }
    if (op==='heal' && s.hp<vitality(s,kit)) {
      const gain=Math.min(vitality(s,kit)-s.hp,value);
      s.hp+=gain;
      report.push('生命恢复 '+gain+'。');
    }
  }
  const duration=shineDuration(item);
  if (duration && t && t.glowUntil<s.ticks+duration) {
    t.glowUntil=s.ticks+duration;
    report.push('这里会再亮 '+duration+' 段。');
  }
  if (!report.length) return {reason:'unchanged'};
  s.charges[id]!--;
  return {text:'使用'+item.name+'。'+report.join(''),guard};
}

import { library as baseLibrary } from './library.ts';
import type { MonsterMove, Monster, WorldRegistry, StatData, V2State } from './contracts.ts';
import { domain, demand, draw, emit, sample, hit, fieldState, mod, skill, gear, give, mind, arg,
  type FieldTurn, type Threat, type Cell } from './races.ts';

export function biome(t:FieldTurn){
  const w=t.s.where;
  return t.r.regions.get(w.wild?.regionId??t.r.cities.get(t.city)?.regionId??'');
}
export function aboard(t:FieldTurn){
  const tickets=t.s.transport?.tickets as {id:string,status:string,line:string,monster?:string}[]|undefined;
  const booking=tickets?.find(a=>a.status==='aboard');
  return {booking,line:booking?t.r.lines.get(booking.line):undefined};
}
export function shipBattle(t:FieldTurn){
  return t.s.monsters.ship||t.s.where.tags.includes('sea')||t.s.where.tags.includes('ship')||aboard(t).line?.kind==='ship';
}
export function encounterPool(t:FieldTurn){
  const region=biome(t),sea=shipBattle(t),line=aboard(t).line;
  const pool=line?.encounterPool?.length?line.encounterPool:region?.monsterPool;
  return [...t.r.monsters.values()].filter(m=>!m.retired&&!m.personalOnly&&
    (sea?m.habitat.includes('ship'):!m.habitat.includes('ship')&&(!pool||pool.includes(m.id))));
}
export function anomaly(t:FieldTurn,m:Monster,x:Threat){
  const {s}=t,b=biome(t),dark=s.monsters.history,far=s.monsters.distance;
  if(!m.personalOnly&&draw(t,'odd/'+x.id)<Math.min(.92,m.anomalyChance+dark/1200+far*.025+(b?.dangerTier??1)*.015)){
    const odd=sample(t,baseLibrary.campaign.anomalies,'behavior/'+x.id);
    x.odd=odd.behavior;x.hp+=odd.health;
    emit(t,'anomaly',odd.name+'。'+odd.tell,{foe:x.id});
  }
  if(!m.personalOnly&&(b?.tags?.includes('folklore')||s.where.tags.includes('folklore'))){
    const mask=sample(t,baseLibrary.campaign.masks,'mask/'+x.id);
    x.mask=mask.behavior;emit(t,'mask',mask.tell,{trigger:mask.trigger,foe:x.id});
  }
}
export function kingLaw(t:FieldTurn){
  const k=t.s.nightKings;
  return k.records[k.active]?.law;
}
export function kingAction(t:FieldTurn){
  const {s,r,op}=t,k=s.nightKings,key=arg(op.king??op.id??op.target),action=arg(op.action)||op.op;
  if(['retreat','detour','flee','bypass'].includes(action)){
    const def=r.nightKings.get(k.active);demand(def,'当前没有需要绕行的领域。');
    s.monsters.detour=t.tick+(action==='detour'?12:5);s.sanity.tick+=action==='detour'?3:1;
    k.active='none';s.monsters.distance=Math.max(0,s.monsters.distance-3);
    emit(t,'retreat',def.retreat,{id:def.id});return;
  }
  const def=r.nightKings.get(key||k.active);
  demand(def&&!def.retired&&!s.where.civic,'此处没有夜王领域。');
  const record=k.records[def.id]??={id:def.id,known:false,lastOmen:def.omens[0]!,visits:0,law:def.lawId??def.law,domain:def.domain};
  k.active=def.id;
  if(['fight','kill','attack','land','challenge'].includes(action)){
    s.pc.hp.cur=0;for(const mate of s.party??[])s.combat.allyHp[mate.id]=0;
    emit(t,'fatal',def.name+'的领域吞没了挑战者，连一次交锋的机会也没有。',{id:def.id});return;
  }
  record.lastOmen=def.omens[record.visits%def.omens.length]!;
  record.visits++;record.known=record.known||record.visits+mod(t,'omen')>=2;
  emit(t,'omen',record.lastOmen+'。'+(record.known?def.law+def.retreat:'最好循原路撤退。'),{king:def.id,known:record.known});
}
export function distort(t:FieldTurn,action:string){
  const {s}=t;
  switch(kingLaw(t)){
    case 'moving_coast':
      if(['step','land','move'].includes(action)){s.pc.hp.cur=0;emit(t,'death','海湾朝船头闭合。记录中断。');}
      break;
    case 'tide':
      if(!s.where.tags.includes('eyes_closed')){s.pack.lamp.lit=false;mind(s,8);}
      break;
    case 'root_sleep':
      if(action==='step'){s.combat.blocked.push(s.combat.position);mind(s,5);}
      break;
    case 'echo_name':
      if(['call','answer','pray'].includes(action)){hit(t,14,'tear');mind(s,16);s.combat.root+=2;}
      break;
    case 'loop':
      if(['step','move'].includes(action)){mind(s,8);s.sanity.tick++;emit(t,'loop','里程碑仍是刚才那块，半小时已经过去。');return true;}
      break;
  }
  return !s.pc.hp.cur;
}
export function wildernessPulse(t:FieldTurn){
  const {s,r}=t,p=s.monsters,region=biome(t);
  if(s.where.civic){
    p.distance=0;s.nightKings.active='none';
    if(p.shadows){emit(t,'shadow','过了城门，脚边仍多出一道影子。值守人要重新核对同行者。',{count:p.shadows});mind(s,3);p.shadows=0;}
    return;
  }
  p.history++;p.distance=Math.max(p.distance,s.where.wild?.anchored?1:2);
  if(s.nightKings.active!=='none'){distort(t,'time');return;}
  if(t.tick<p.detour||!region)return;
  const pool=region.nightKingPool?.filter(id=>r.nightKings.has(id))??[];
  if(pool.length&&p.distance+mod(t,'omen')>=4&&draw(t,'domain')<Math.min(.5,(p.history/600+p.distance/140)*region.dangerTier))
    kingAction({...t,op:{op:'omen',king:sample(t,pool,'king')}});
}
export function eraseText(t:FieldTurn){
  const {s}=t;
  if(s.where.tags.includes('lit_archive'))return;
  const rows=[...s.monsters.archive,...s.assets?.contracts??[],...((s.orgs?.contracts??[]) as {id:string,summary?:string}[]),
    ...((s.economy?.contracts??[]) as {id:string,summary?:string}[]),
    ...(Array.isArray(s.narrative?.notes)?s.narrative?.notes as {id:string,text?:string}[]:[])];
  const docs=rows as {id:string,sealed?:boolean,coordinates?:string,signature?:string,summary?:string,text?:string}[];
  for(const doc of docs){
    if(doc.sealed)continue;
    for(const key of ['coordinates','signature','summary','text'] as const){
      if(!doc[key])continue;
      for(const copy of docs)if(copy.id===doc.id)delete copy[key];
      if(key==='text'&&Array.isArray(s.narrative?.notes))s.narrative.notes=s.narrative.notes.filter(x=>x.id!==doc.id);
      s.monsters.missing.push(doc.id+'/'+key);mind(s,4);
      emit(t,'ink','纸上留下一小片苍白。翻阅的人连刚读过的内容也记不清了。',{document:doc.id,key});return;
    }
  }
  const route=s.monsters.tracks.pop();
  if(route){mind(s,3);emit(t,'ink','手绘地图最后一行坐标被蛾群啃净了。');}
  else emit(t,'ink','白蛾扑向匣底，没有找到裸露的墨迹。');
}
export function collapse(t:FieldTurn,x:Threat){
  const {s}=t,f=s.combat;
  if(f.bridgeDown)return;
  f.bridgeDown=true;
  const tiles=f.board.filter(c=>c.bridge);
  const at=f.board.find(c=>c.id===x.cell);
  f.blocked.push(...(tiles.length?tiles:f.board.filter(c=>c.x===at?.x)).map(c=>c.id));
  for(const c of f.board)c.links=c.links.filter(id=>!f.blocked.includes(id));
  if(f.blocked.includes(f.position))hit(t,14,'fracture','left_leg');
  if(!s.monsters.closedRoutes.includes(f.site))s.monsters.closedRoutes.push(f.site);
  s.monsters.scene=s.monsters.scene.filter(c=>!f.blocked.includes(c.id)).map(c=>({...c,links:c.links.filter(id=>!f.blocked.includes(id))}));
  s.where.tags.push('bridge_collapsed');
  emit(t,'collapse','支撑松脱，整段桥面塌入河里。原路被切断。',{zone:f.site,cells:f.blocked});
}
export function casualties(t:FieldTurn){
  const {s,r}=t,f=s.combat;
  for(const x of f.foes.filter(x=>x.hp<=0)){
    const m=r.monsters.get(x.kind)!;
    if(m.personalOnly)continue;
    emit(t,'kill',(x.name??m.name)+'倒下。',{actor:x.lastActor??'pc',monster:m.id,foe:x.id,initial:x.initial??true,
      anomalies:x.anomalies??[],zone:s.delve&&(s.delve as {active?:unknown}).active?f.site:s.where.wild?.regionId??f.site,tier:m.tier});
    if((s.arena as {active?:unknown})?.active) continue;
    if(m.signature==='bridge_bearing')collapse(t,x);
    if(x.odd==='spore'){hit(t,3,'burn');mind(s,6);}
    const li=m.souls[0]+Math.floor(draw(t,'souls/'+x.id)*(m.souls[1]-m.souls[0]+1));
    f.remains+=li;s.monsters.blood[x.id]={at:t.tick,li:30};
    if(draw(t,'drop/'+x.id)<(x.odd?0.6:.08)+skill(t,'anatomy')*.05){
      const drop=[...r.items.values()].find(x=>x.tags.includes('rare')&&!x.retired);
      if(drop)give(s,drop.id);
    }
    f.history.push(m.name+'倒在第'+x.cell+'格。');
    emit(t,'fallen',m.name+'倒下，地上留下 '+li+' 厘魂。',{id:x.id,li});
  }
  f.foes=f.foes.filter(x=>x.hp>0);
}
export function respondMask(t:FieldTurn){
  const {s}=t,f=s.combat,action=arg(t.op.action??t.op.response??t.op.op);
  if(['sit','follow'].includes(action)){
    const lure=f.foes.find(x=>t.r.monsters.get(x.kind)?.signature===(action==='sit'?'voice_of_room':'mimic_ally'));
    demand(lure,'这里没有回应你的声音。');
    if(f.hideName>0&&action==='follow'){lure.stun++;return;}
    f.root=2;hit(t,5,'tear');s.pack.lamp.lit=false;emit(t,'lure','手指在黑暗里合拢，把人拖出灯火。');return;
  }
  const x=f.foes.find(e=>e.mask&&(!t.op.target||e.id===t.op.target));
  demand(x,'没有听见怪谈的动静。');
  const mask=baseLibrary.campaign.masks.find(m=>m.behavior===x.mask)!;
  if(action!==mask.trigger||f.hideName>0){x.stun++;delete x.mask;emit(t,'mask','继续向有灯的一头走，身后的声音渐渐落远。');return;}
  switch(x.mask){
    case 'umbrella':s.pack.lamp.lit=false;s.pack.lamp.oilTicks=0;break;
    case 'mirror':mind(s,15);s.magic.blindUntil=t.tick+2;break;
    case 'tram':f.root=3;s.sanity.tick+=4;s.monsters.distance+=4;break;
    case 'name':hit(t,10,'tear','head');s.monsters.shadows++;break;
  }
  delete x.mask;emit(t,'mask','湿纸一样的面孔裂开。露出的黑口已经贴到眼前。');
}
export function monsterEffect(t:FieldTurn,x:Threat,m:Monster,move:MonsterMove,contact:boolean,player:Cell){
  const {s}=t,f=s.combat,a=s.monsters,l=s.pack.lamp;
  if(x.odd==='detach'||m.signature==='shadow_detach'&&!x.beat)a.shadows++;
  if(x.odd==='howl'&&!x.beat)f.noise=4;
  if(x.odd==='smother')l.oilTicks=Math.max(0,l.oilTicks-2);
  if(x.odd==='leech'&&s.pc.wounds.some(w=>w.bleeding))x.hp+=3;
  if(move.effect==='erase')eraseText(t);
  if(move.effect==='old_voice'||move.effect==='cry'){
    const voice=move.effect==='cry'?(s.party?.[0]?.name??'走散的同伴')+'在树后求救。':a.voices.at(-1)??'再来一碗热汤。';
    emit(t,'mimic',voice,{source:x.id});f.lure=x.cell;
    if(t.op.action==='sit'||t.op.action==='follow')f.root+=2;
  }
  if(move.effect==='rail'&&f.trainMoving){f.trainMoving=false;f.hull-=30;emit(t,'derail','岩层被撞穿，铁轨断裂，列车被迫停下。');}
  if(move.effect==='capsize'){f.hull-=40;f.water+=25;}
  if(move.effect==='bilge_swarm'){f.water+=10;f.root++;hit(t,3,'tear','left_leg');}
  if(move.effect==='flood')f.water+=30;
  if(f.hull<=0||f.water>=100){f.hull=0;hit(t,16,'drown');emit(t,'wreck','载具断裂，队伍必须立刻撤离。');}
  if(!l.oilTicks)l.lit=false;
  if(!contact)return;
  switch(move.effect){
    case 'detach':a.shadows++;break;
    case 'charge':case 'break':f.guard=0;break;
    case 'extinguish':if(!gear(t)?.traits.includes('windproof'))l.lit=false;break;
    case 'root':f.root+=2;break;
    case 'panic':mind(s,7);break;
    case 'drain':l.oilTicks=Math.max(0,l.oilTicks-4);break;
    case 'tilt':f.root++;s.pc.stamina.cur-=2;break;
    case 'blind':s.magic.blindUntil=t.tick+2;break;
    case 'separate':f.teamGuard=0;break;
    case 'choke':s.pc.stamina.cur-=3;break;
    case 'mud':case 'drag':{
      const c=f.board.find(c=>c.id===x.cell)!;
      const next=f.board.filter(p=>player.links.includes(p.id)&&!f.foes.some(y=>y.cell===p.id))
        .sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];
      if(next)f.position=next.id;
      if(move.effect==='mud'){l.lit=false;f.root+=2;}break;
    }
  }
  if(!l.oilTicks)l.lit=false;
}
export const resolveNightKing=domain(kingAction);
export function projectEvents(state:V2State,_r:WorldRegistry):Partial<StatData>{
  const s=fieldState(state);
  return {world:{cities:{},news:[],secrets:[],...s.world,nightKings:Object.values(s.nightKings.records).map(({id,known,lastOmen})=>({id,known,lastOmen}))}};
}
