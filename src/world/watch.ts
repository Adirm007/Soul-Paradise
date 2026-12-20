import { add } from '../souls.ts';
import { pathsFrom } from '../roads.ts';
import { sceneOf, type SceneRoute } from './scene.ts';
import { address } from './map.ts';
import { areaOf, localTime, type RegionSave } from './travel.ts';
import { remember, rosterName, type Member } from './company.ts';
import type { Chapter } from './decisions.ts';
import type { Station } from './settlements.ts';
import type { Library } from './library.ts';
import type { State } from './simulation.ts';

type Duty=Library['campaign']['duties'][number];
type Plan={duty:string;target:string};
type Shift=Plan & {subject?:string;id:string;worker:string;start:number;due:number;progress:number;prayer?:string};
type Report=Plan & {
  subject?:string;id:string;worker:string;start:number;end:number;progress:number;reason:string;
  warehouse:number;donated:number;until:number;
};
export type Watch={
  plan:Plan;shift?:Shift;pot:number;reports:Report[];changes:string[];
};
export type Service={
  shift:string;from:string;target:string;worker:string;effect:string;until:number;subject?:string;
};
export const dutyOf=(kit:Library,id:string)=>kit.campaign.duties.find(d=>d.id===id)!;
export const newWatch=(site:string,kit:Library):Watch=>({
  plan:{duty:kit.campaign.duties.find(d=>d.effect==='rest' && !d.cost)!.id,target:site},pot:0,reports:[],changes:[],
});
export const readyForWork=(p:Member)=>p.alive && !p.removed && (!p.mind || p.mind.current>30);
export const assigned=(s:State,post:Station)=>post.crew.map(id=>s.company.members[id]!).filter(person=>
  person.alive && !person.removed && person.area===post.area && person.site===post.site &&
  person.zone==='entry' && person.post===post.site && !person.joined && !person.stay);

export function watchEffect(s:State,target:string,kind:'warning'|'beacon'|'rest') {
  const value=s.society.services[target+'/'+kind];
  return value && value.until>s.ticks?value:undefined;
}

export function commuters(s:State,kit:Library,area:string,ticks=s.ticks) {
  const hour=localTime(s,area,ticks).hour,{start,end}=kit.campaign.workday;
  return hour>=start && hour<end;
}

// 轮班单从居民的实际位置出发。只走已开通的街路，城外须先探过，并让路上的个体平静下来。
export function passable(region:RegionSave,id:string) {
  const site=region.map.sites[id]!,t=region.troubles[id],f=t?.foe;
  if(site.settled) return true;
  if(!region.visited.includes(id)) return false;
  if(t?.absent) return t.absent.passable && (!f || f.phase==='won' || f.phase==='peace');
  return !f || f.phase==='won' || f.phase==='peace';
}
// 地区道路独立存在。只让居民按已开通的门通勤，寄件时只抄走过的出口号，
// 不用远方此刻的锁、危险或伤亡状态反推现场。锁和通行条件在本人实际经过时再查。
function familiar(region:RegionSave,r:SceneRoute,publicStreet=true) {
  return publicStreet && r.kind==='street' || [r.a.site,r.b.site].some(id=>
    region.troubles[id]?.passages?.includes(r.id) || sceneOf(region.map,id).layout?.knownExits.includes(r.id));
}
export function servicePath(region:RegionSave,from:string,to:string,mode:'staff'|'return'|'mail'='staff') {
  const roads=new Map<string,Map<string,string>>();
  function link(a:string,b:string,id:string) {
    const exits=roads.get(a)??new Map<string,string>();
    if(!exits.has(b)) exits.set(b,id);
    roads.set(a,exits);
  }
  for(const r of Object.values(region.map.routes)) {
    if((mode!=='mail' && (!r.open || r.locked)) || !familiar(region,r,mode==='staff')) continue;
    const a=r.a.site,b=r.b.site;
    if(!region.map.sites[a]?.exits.includes(b) || !region.map.sites[b]?.exits.includes(a)) continue;
    link(a,b,r.id);link(b,a,r.id);
  }
  for(const path of pathsFrom(region.map.sites,from,(id,via)=>
    !!roads.get(via)?.has(id) && (mode==='staff' || region.visited.includes(id)) &&
    (mode==='mail' || passable(region,id)))) {
    if(path.at(-1)===to) return path.slice(1).map((site,i)=>({site,via:roads.get(path[i]!)!.get(site)!}));
  }
  return null;
}
export function availableCrew(s:State,area:string,target:string) {
  const region=areaOf(s,area)!;
  return Object.values(s.company.members).flatMap(p=>{
    if (!p.resident || p.origin!==area || p.area!==area || p.joined || p.stay || p.post || p.recovering ||
        p.zone!=='entry' || !readyForWork(p)) return [];
    const path=servicePath(region,p.site,target);
    return path?[{person:p,segments:path.length}]:[];
  }).sort((a,b)=>a.segments-b.segments);
}

// 按个人和实际在岗的半小时登记。同一天不会因去另一座城、换班或退回工作重领工钱。
export function workSegment(s:State,kit:Library,p:Member,lit:boolean) {
  if(!p.resident || p.area!==p.origin || p.zone!=='entry' || p.joined || p.stay || p.recovering || !readyForWork(p)) return;
  if (p.post) {
    const active=s.society.stations[p.post]?.watch.shift;
    if (active && active.worker===p.id && p.site===p.post && (lit || !p.mind)) active.progress++;
    return;
  }
  if (!lit || !commuters(s,kit,p.area) || p.site!==p.workplace) return;
  const hours=s.society.areas[p.area]!.hours,w=kit.campaign.workday;
  if ((hours[p.id]??0)>=w.required) return;
  const worked=hours[p.id]=(hours[p.id]??0)+1;
  if (worked===w.required)
    remember(p,s.ticks+1,'在'+areaOf(s,p.area)!.map.sites[p.site]!.name+'做完这一班。下个清晨商队会交 '+w.pay+' 份魂给仓库。');
}

export const mealReserve=(s:State,kit:Library,area:string)=>kit.campaign.town.meal*
  Object.values(s.company.members).filter(p=>p.alive && !p.removed && p.resident && p.origin===area).length;

// 值守赠魂单列，先用到岗的赠魂。钱不够时两边都不扣，代管时也要保住下一日口粮。
export function payStation(s:State,kit:Library,p:Station,due:number) {
  const store=s.society.areas[p.area]!;
  const donated=Math.min(p.watch.pot,due),warehouse=due-donated;
  if (warehouse && store.stock-warehouse<(p.automatic?mealReserve(s,kit,p.area):0)) return;
  p.watch.pot=add(p.watch.pot,-donated);
  store.stock=add(store.stock,-warehouse);
  return {warehouse,donated};
}
function targetPossible(region:RegionSave,p:Station,duty:Duty,target:string) {
  if(duty.effect==='rest') return target===p.site;
  const site=region.map.sites[target];
  return !!site && region.map.sites[p.site]!.exits.includes(target) && region.visited.includes(target) &&
    site.kind==='wild' && !site.settled && Object.values(region.map.routes).some(r=>
      (r.a.site===p.site && r.b.site===target || r.b.site===p.site && r.a.site===target) &&
      r.open && !r.locked && familiar(region,r));
}

// 同段、同一路口、同一效果先核对能维持最久的班。并列沿用设岗顺序，其余前哨照原顺序交接。
export function handoverOrder(stations:Station[],kit:Library,ticks:number) {
  if(stations.length<2) return stations;
  const order=stations.slice(),groups=new Map<string,number[]>();
  for(const [i,p] of stations.entries()) {
    const active=p.watch.shift;
    if (!active || active.due>ticks) continue;
    const key=active.target+'/'+dutyOf(kit,active.duty).effect;
    const group=groups.get(key);
    if(group) group.push(i);
    else groups.set(key,[i]);
  }
  const duration=(p:Station)=>dutyOf(kit,p.watch.shift!.duty).duration;
  for(const indexes of groups.values()) {
    if(indexes.length<2) continue;
    const longest=indexes.map(i=>stations[i]!).sort((a,b)=>duration(b)-duration(a));
    indexes.forEach((i,j)=>order[i]=longest[j]!);
  }
  return order;
}

export function finishShift(s:State,kit:Library,p:Station,reason='') {
  const active=p.watch.shift;
  if(!active) return;
  const {worker,duty,target,id,start,progress}=active;
  const d=dutyOf(kit,duty),region=areaOf(s,p.area)!,person=s.company.members[worker]!;
  const foe=region.troubles[target]?.foe;
  const key=target+'/'+d.effect,old=s.society.services[key];
  const subject=d.effect==='warning'?active.subject:undefined;
  const report:Report={worker,duty,target,id,start,progress,end:s.ticks,reason,warehouse:0,donated:0,until:0,
    ...(subject?{subject}:{})};
  if (!reason) {
    if (!assigned(s,p).includes(person) || !readyForWork(person)) report.reason='值守人离岗或需要休息';
    else if (progress<d.segments) report.reason='能看清的时间不够';
    else if (!targetPossible(region,p,d,target)) report.reason=region.map.sites[target]?.settled?'这条路已经并入住区':'这条路不再通行';
    else if (d.effect==='warning' && (!foe || foe.id!==subject || foe.phase==='won' || foe.phase==='peace')) report.reason='没有需要提防的动静';
    else if (old && old.subject===subject && old.until>=s.ticks+d.duration)
      report.reason='已有同样的安排，这班不能延长效力';
    else {
      const payment=payStation(s,kit,p,d.cost);
      if (!payment) report.reason=p.automatic?'要先留足口粮':'储备不足';
      else {
        report.warehouse=payment.warehouse;
        report.donated=payment.donated;
        report.until=s.ticks+d.duration;
        const service:Service={shift:id,from:p.site,target,worker,effect:d.effect,until:report.until};
        if (subject) service.subject=subject;
        s.society.services[key]=service;
        if (payment.warehouse) {
          const store=s.society.areas[p.area]!;
          store.expenses=add(store.expenses,payment.warehouse);
        }
      }
    }
  }
  p.watch.reports.push(report);
  if (p.watch.reports.length>12) p.watch.reports.shift();
  if(person.alive) remember(person,s.ticks,region.map.sites[p.site]!.name+' · '+d.name+'。'+
    (report.reason?report.reason+'，这次没做成。':'我把这一班交了出去。'));
  const call=s.faith.petitions.find(c=>c.id===active.prayer);
  if (call && !call.reply) {call.reply='ended';call.mark='这一班已经结束。';}
  delete p.watch.shift;
  if(p.crew.length) p.turn=(p.crew.indexOf(worker)+1)%p.crew.length;
}

function needsBreak(p:Member) {
  return !!p.mind && (p.mind.current<=50 || p.mind.recoverableMax<=64);
}
function relief(s:State,p:Station,person:Member,next:Member) {
  const region=areaOf(s,p.area)!;
  if(person.alive && !servicePath(region,person.site,person.home)) return;
  const i=p.crew.indexOf(person.id);
  if(i<0 || person.id===p.watch.shift?.worker) return;
  p.crew[i]=next.id;
  next.post=p.site;
  delete person.post;
  if(person.alive) person.recovering=true;
  const text=localTime(s,p.area).clock+'　'+(person.alive?rosterName(person)+'回城休整，':'岗位空缺，')+rosterName(next)+'动身接班。';
  p.watch.changes.push(text);
  if(p.watch.changes.length>4) p.watch.changes.shift();
  if(person.alive) remember(person,s.ticks,text);
  remember(next,s.ticks,text);
  return text;
}

// 每段结束时先结上一班。新到的人能从这时起值守，赶来的那一段不补算工时。
export function rotate(s:State,kit:Library,p:Station) {
  if(p.stage<2) return;
  const active=p.watch.shift;
  if (active && (s.ticks>=active.due || !assigned(s,p).some(person=>person.id===active.worker && readyForWork(person))))
    finishShift(s,kit,p);
  if (p.automatic) {
    const tired=p.crew.map(id=>s.company.members[id]!).find(person=>
      person.id!==p.watch.shift?.worker && (!person.alive || person.site===p.site && needsBreak(person)));
    if (tired) {
      const next=availableCrew(s,p.area,p.site).find(v=>!needsBreak(v.person));
      if(next) relief(s,p,tired,next.person);
    }
  }
  const present=assigned(s,p).filter(readyForWork);
  if (p.watch.shift || !present.length) return;
  const next=[...p.crew.slice(p.turn),...p.crew.slice(0,p.turn)].find(id=>present.some(person=>person.id===id))!;
  p.turn=p.crew.indexOf(next);
  const {duty,target}=p.watch.plan;
  const id=address(p.site,'shift/'+next+'/'+s.ticks);
  const spec=dutyOf(kit,duty);
  const event=areaOf(s,p.area)?.troubles[target];
  const subject=spec.effect==='warning' && (!event?.absent || event.seenFoe===event.foe?.id)?event?.foe?.id:undefined;
  p.watch.shift={id,worker:next,duty,target,start:s.ticks,due:s.ticks+spec.segments,progress:0,...(subject?{subject}:{})};
}

function describePlan(s:State,kit:Library,v:Plan) {
  const d=dutyOf(kit,v.duty);
  return d.name+(d.effect==='rest'?'':' · '+s.map.sites[v.target]!.name);
}
export function watchOrders(s:State,kit:Library,book:Chapter,p:Station) {
  const site=s.map.sites[p.site]!,active=p.watch.shift;
  const reserve=availableCrew(s,p.area,p.site).find(v=>!needsBreak(v.person));
  for(const person of assigned(s,p)) {
    if(needsBreak(person)) book.lines.push(rosterName(person)+'需要回城休整。'+(reserve?'等手里的工作交完就能换人。':'暂时没有人能替班。'));
    if(person.id===active?.worker || !reserve) continue;
    book.add('relieve/'+person.id+'/'+reserve.person.id,'让'+rosterName(person)+'回城休整',
      rosterName(reserve.person)+'沿路来接班，预计需要 '+reserve.segments+' 段。原班照旧。',()=>{
        const text=relief(s,p,person,reserve.person);
        return text?{text,ticks:1}:{reason:'unreachable'};
      });
  }
  for (const duty of kit.campaign.duties) {
    const targets=duty.effect==='rest'?[p.site]:site.exits;
    for (const target of targets) {
      if (!targetPossible(s,p,duty,target) || duty.id===p.watch.plan.duty && target===p.watch.plan.target) continue;
      const plan={duty:duty.id,target},label=describePlan(s,kit,plan);
      book.add('duty/'+duty.id+'/'+target,'下一班 · '+label,
        duty.segments+' 段工作，维持 '+duty.duration+' 段。'+(duty.cost?'交班时付 '+duty.cost+' 份魂。':'')+duty.note,()=>{
          p.watch.plan=plan;
          return {text:'轮班单已改为'+label+'。'+(active?'正在做的这班照旧。':'从下一班开始。')};
        });
    }
  }
  if (!site.exits.some(id=>s.visited.includes(id) && !s.map.sites[id]!.settled))
    book.lines.push('想把灯或消息送出去，先沿相邻的路去一趟野外。');
}

const signed=(n:number)=>n?' −'+n:'';
export function shiftBook(s:State,kit:Library,p:Station) {
  const {plan,shift,pot,reports}=p.watch,area=s.map.area.id,site=s.map.sites[p.site]!;
  const clock=(ticks:number)=>localTime(s,area,ticks).clock;
  const team=p.crew.map(id=>{
    const person=s.company.members[id]!;
    const status=person.fallSeen?'缺员':id===shift?.worker?'值守':!person.inSight?'已排班':
      !readyForWork(person)?'需要休息':person.site!==p.site?'在路上':'轮休';
    return {id,name:rosterName(person),status,tired:!!person.inSight && needsBreak(person)};
  });
  const record=reports.slice(-5).reverse().map(r=>{
    const worker=rosterName(s.company.members[r.worker]!);
    const label=clock(r.end)+'　'+worker+' · '+describePlan(s,kit,r);
    const detail=r.reason?r.reason+'，没有支出。':'交班完成'+
      (r.warehouse?'，仓库'+signed(r.warehouse):'')+(r.donated?'，赠魂'+signed(r.donated):'')+'。'+
      (r.until>s.ticks?'原定维持到 '+clock(r.until)+'。':'这一班的效力已结束。');
    return {label,detail,end:r.end,success:!r.reason};
  });
  return {at:site.id,place:site.name,team,pot,record,changes:p.watch.changes.slice().reverse(),plan:describePlan(s,kit,plan),light:p.supplied,
    active:shift?{label:describePlan(s,kit,shift),worker:rosterName(s.company.members[shift.worker]!),
      left:shift.due-s.ticks,until:clock(shift.due),progress:Math.min(shift.progress,dutyOf(kit,shift.duty).segments),
      total:dutyOf(kit,shift.duty).segments}:null};
}
