import societyData from '../../content/society.json' with { type: 'json' }
import { clockAt, hourAt, ticksPerDay } from '../time.ts';
import { panicLine } from '../sanity.ts';
import { address, generateMap, pickFrom, type Region } from './map.ts';
import { populate, type Job, type Trouble } from './events.ts';
import { atDeck, firstSpace, type Space } from './space.ts';
import { consume, timeToRescue } from './expedition.ts';
import { chapter, type Context } from './decisions.ts';
import { memberLabel, remember, rescueLeft, type Member } from './company.ts';
import { postalOrders, type Mailbag } from './courier.ts';
import type { Shipment } from './shipments.ts';
import type { Library } from './library.ts';
import type { State } from './simulation.ts';
import { arriveHome, discardUnentered, releaseRegion } from './scene-transition.ts';
import { cityVisit } from './scene.ts';

export type RegionSave={map:Region;visited:string[];jobs:Record<string,Job>;troubles:Record<string,Trouble>};
type Passage=Library['campaign']['journeys'][number];
type Service={name:string;area:string;route:Passage;offset:number;daylight:number};
// 乘员名按出发时的签名保留。见闻和交接始终用完整编号，不能由同名或编号尾码推断。
type Aid={who:string;borrowed:boolean};
type Leg={at:number;passed:number;back:boolean;lit:boolean;aboard:string[];meal:number;aid?:Aid};
type Manifest={id:string;from:string;to:string;start:number;turns:number;crew:string[];crewIds:string[];legs:Leg[];
  report?:{id:string;aid:string}};
type Road=Manifest & {route:Passage;passed:number;space:Space;back:boolean;dayCost:number;aid?:Aid};
type Ticket=Manifest & {vehicle:string;service:string;total:number;end:number;
  fare:number;meals:number;result:'arrived'|'returned'|'interrupted'};
type Letter={id:string;from:string;to:string;sent:number;due:number;service:string;fee:number;kind:'letter'|'parcel'|'record';
  words:string;dossier?:string;item?:string;reply?:string;arrived?:number;taken:boolean;received?:number};
export function travel(seed:string,map:Region,kit:Library) {
  const home=map.area.id;
  const services:Record<string,Service>={};
  for (const [i,r] of kit.regions.entries()) {
    const route=pickFrom(seed+'/service/'+i)(kit.campaign.journeys);
    services[r.id]={name:r.name,area:r.id,route:{...route},offset:home===r.id?0:route.offset,daylight:home===r.id?12:route.daylight};
  }
  return {home,services,away:{} as Record<string,RegionSave>,mail:[] as Letter[],letters:[] as Mailbag[],
    postage:{...kit.campaign.postage},tickets:[] as Ticket[],shipments:[] as Shipment[],road:null as Road|null,trips:0};
}
export type Travel=ReturnType<typeof travel>;

export function localTime(s:State,area=s.map.area.id,ticks=s.ticks) {
  const service=s.travel.services[area]!;
  // 从城里走到野外，看的还是城里那只钟。
  if (s.v2 && cityVisit(s.v2)) {
    const {day,clock}=s.v2.time,[h,m]=clock.split(':').map(Number);
    const total=(day-1)*1440+h!*60+m!+(ticks-s.ticks)*30,minute=((total%1440)+1440)%1440,hour=Math.floor(minute/60);
    return {clock:String(hour).padStart(2,'0')+':'+String(minute%60).padStart(2,'0'),day:Math.floor(total/1440)+1,hour,
      sunny:hour>=6 && hour<6+service.daylight,dawn:hour===6 && minute%60<30};
  }
  const shifted=ticks+service.offset;
  const positive=shifted+ticksPerDay;
  const hour=hourAt(positive);
  return {clock:clockAt(positive),day:Math.floor(shifted/ticksPerDay)+1,hour,
    sunny:hour>=6 && hour<6+service.daylight,dawn:shifted%ticksPerDay===0};
}
export function stamp(s:State,area:string,ticks:number) {
  const {day,clock}=localTime(s,area,ticks);
  return (day>0?'第 '+day+' 日':'前一日')+' '+clock;
}
export const locations=(s:State):RegionSave[]=>[s,...Object.values(s.travel.away)];
export const areaOf=(s:State,id:string):RegionSave|undefined=>id===s.map.area.id?s:s.travel.away[id];
// 初次生成与日后扩建使用同一地区种子，避免别区同坐标的营地、见证物或灯光串号。
export const areaSeed=(s:State,area=s.map.area.id)=>area===s.travel.home?s.seed:address(s.seed,'area/'+area);
export const atPort=(s:State)=>s.at===s.map.start && !s.travel.road && atDeck(s.map.sites[s.at]!.space)?.id==='entry';
export const sameLine=(from:string,to:string,a:string,b:string)=>from===a && to===b || from===b && to===a;
export const completedTrip=(s:State,from:string,to:string)=>s.travel.tickets.findLast(t=>
  t.result==='arrived' && sameLine(from,to,t.from,t.to));

// 车票按一程计，三餐沿用旅人的出发地昼夜。预留只限制这趟路的可用余额，真正扣餐仍交给段钟。
export function journeyCost(s:State,kit:Library,ticks:number) {
  return Math.floor((s.ticks%ticksPerDay+ticks)/ticksPerDay)*kit.opening.dayCost;
}
export function roadReserve(s:State,kit:Library) {
  const r=s.travel.road;
  return r?journeyCost(s,kit,r.back?r.passed:r.route.ticks-r.passed):0;
}
// 先区分连标价也付不起，还是付得起但会动用餐费。预留不会从壶中扣两次。
export function spendingLimit(s:State,kit:Library,cost:number,meal=roadReserve(s,kit)) {
  if(s.jug<cost) return 'insufficient';
  if(s.jug-cost<meal) return 'journey_rations';
}
function itinerary(s:State,kit:Library,to:string,segments:number,fare=0) {
  const meal=journeyCost(s,kit,segments);
  const missing=fare+meal-s.jug;
  const when=meal?stamp(s,s.travel.home,s.ticks+ticksPerDay-s.ticks%ticksPerDay):'';
  const detail='预计 '+segments+' 段后到'+s.travel.services[to]!.name+'，当地 '+stamp(s,to,s.ticks+segments)+'。'+
    (meal?'途中要为'+s.travel.services[s.travel.home]!.name+'时间 '+when+' 的三餐留 '+meal+' 份魂。':'')+
    (missing>0?'还差 '+missing+' 份。'+(s.travel.road?'可沿当前方向继续。':'可在街面出工。'):'');
  return {meal,detail};
}

function saveRegion({map,visited,jobs,troubles}:State):RegionSave {
  return {map,visited,jobs,troubles};
}

// 先厘清离区现场，away 只接城镇、长期保留的野地、道路和独立事实。到站前不生成新区。
function arrive(s:State,kit:Library,to:string) {
  const old=s.map.area.id;
  let next=s.travel.away[to];
  if (!next) {
    const map=generateMap(areaSeed(s,to),kit,to);
    const {jobs,troubles}=populate(map,kit);
    discardUnentered(map);
    next={map,jobs,troubles,visited:[map.start]};
  }
  if (!releaseRegion(s,kit)) return false;
  const previous=saveRegion(s);
  s.travel.away[old]=previous;
  delete s.travel.away[to];
  Object.assign(s,next);
  if (!arriveHome(s)) return false;
  s.travel.trips++;
  s.travel.road=null;
  return true;
}

// 邮件始终用同一只绝对时钟，时差只影响显示和当地日程。无人到场时不替玩家签收。
export function post(s:State) {
  for(const m of s.travel.mail) if (!m.reply && s.ticks>=m.due) {
    const office=s.travel.services[m.to]!;
    m.arrived=m.due;
    m.reply=office.name+'回执 · '+stamp(s,m.to,m.arrived)+' 已收到'+(m.item?'货单和信件':m.dossier?'调查专信':'来信')+'。';
  }
}

function kind(m:Letter,kit:Library) {
  return m.item?kit.items.find(it=>it.id===m.item)!.name:m.dossier?'调查专信':'信件';
}
const ticket=(m:Letter,i:number,kit:Library)=>'第 '+(i+1)+' 件 · '+kind(m,kit);

// 普通寄运以目的地签收为终点。只读出寄件时写下的附言和真实发生的签收。
export function freight(s:State,kit:Library) {
  const {mail,services}=s.travel;
  return mail.map((m,i)=>{
    const {taken,words,id}=m,ready=!!m.reply && !taken;
    const where=services[m.from]!.name+' → '+services[m.to]!.name;
    const status=taken?'已签收':ready?'到站待领':'在途 · 还剩 '+(m.due-s.ticks)+' 段';
    const clock=(taken?'签收于 ':ready?'到站于 ':'预计到站 ')+stamp(s,m.to,m.received??m.due);
    return {id,label:ticket(m,i,kit),status,where,sent:stamp(s,m.from,m.sent),clock,destination:m.to,
      kind:m.kind,fee:m.fee,words,receipt:taken?m.reply??'':'',ready,taken};
  }).reverse();
}

// 在段钟真正走动、乘员已结算后登记。点灯、查看下一段或只答祈求都不增加里程。
export function recordLeg(s:State,lit:boolean) {
  const r=s.travel.road;
  if(!r || r.legs.at(-1)?.at===s.ticks+1) return;
  const aboard=r.crewIds.filter(id=>{
    const p=s.company.members[id];
    return p?.joined && p.alive && !p.removed;
  });
  const at=s.ticks+1,meal=at%ticksPerDay===0?r.dayCost:0;
  r.legs.push({at,passed:r.passed,back:r.back,lit,aboard,meal,...(r.aid && aboard.includes(r.aid.who)?{aid:r.aid}:{})});
  delete r.aid;
}

function legText(s:State,r:Manifest,index:number,who?:string) {
  const leg=r.legs[index]!;
  const direction=leg.back?'折回':'前进';
  const aid=leg.aid;
  const name=aid?r.crew[r.crewIds.indexOf(aid.who)]:'';
  const help=!aid?'':who?(aid.who!==who?'':aid.borrowed?'，我把灯借给了旅人':'，旅人陪我坐了一段'):
    aid.borrowed?'，'+name+'借出一盏灯':'，陪'+name+'坐了一段';
  const report=index===0 && r.report?(r.report.aid==='light'?'，按航报点起返航灯':'，按航报改走近路'):'';
  const previous=r.legs[index-1]?.aboard??r.crewIds;
  const missing=who?[]:previous.filter(id=>!leg.aboard.includes(id)).map(id=>r.crew[r.crewIds.indexOf(id)]);
  return stamp(s,r.from,leg.at)+' · '+direction+'，距出发地 '+leg.passed+' 段，'+(leg.lit?'有光':'无光')+report+help+
    (missing.length?'，'+missing.join('、')+'没有继续这一段':'')+
    (!who && leg.meal?'，三餐扣 '+leg.meal+' 份魂':'')+'。';
}

// 只取本人走过的段。不会因出发时同车就获知未到的站、旅人的账本或后来同车人的经历。
export function passengerNotes(s:State,who:string) {
  const {tickets,road,services}=s.travel;
  const rides:(Road|Ticket)[]=road?[...tickets,road]:tickets;
  return rides.flatMap((r,i)=>{
    if(!r.crewIds.includes(who)) return [];
    const vehicle='route' in r?r.route.name:r.vehicle;
    const title='第 '+(i+1)+' 程 · '+services[r.from]!.name+'的'+vehicle+' · ';
    return r.legs.flatMap((leg,n)=>{
      if(!leg.aboard.includes(who)) return [];
      const end='result' in r && r.end===leg.at?r.result:undefined;
      const reached=end==='arrived'?'到达'+services[r.to]!.name+'。':end==='returned'?'回到出发地。':'';
      return [{at:leg.at,line:title+legText(s,r,n,who)+reached}];
    });
  });
}

// 票根只记确实经过的路段。折返、换向和出发地的交班不重收票价。
export function closeTicket(s:State,_kit:Library,result:Ticket['result']) {
  const r=s.travel.road;
  if(!r || s.travel.tickets.at(-1)?.id===r.id) return;
  const {id,from,to,route,start,turns,crew,crewIds,legs}=r;
  s.travel.tickets.push({id,from,to,vehicle:route.name,service:route.id,total:route.ticks,turns,start,end:s.ticks,
    crew,crewIds,legs,fare:route.fare,meals:legs.reduce((n,l)=>n+l.meal,0),result,...(r.report?{report:r.report}:{})});
}

export function ticketBook(s:State) {
  const {services,tickets}=s.travel;
  return tickets.map((t,i)=>{
    const {from,to,start,end,result}=t;
    const station=result==='arrived'?to:from;
    const status=result==='arrived'?'抵达':result==='returned'?'折回':'中途遇险，行李送回';
    return {id:t.id,number:i+1,label:t.vehicle+' · '+services[from]!.name+' → '+services[to]!.name,
      start:stamp(s,from,start),end:stamp(s,station,end),result:status+services[station]!.name,
      ticks:end-start,turns:t.turns,fare:t.fare,meals:t.meals,crew:t.crew,crewIds:t.crewIds,
      steps:t.legs.map((_,n)=>legText(s,t,n)),report:t.report?.id??''};
  }).reverse();
}

export function afterLeg(s:State,kit:Library) {
  const r=s.travel.road;
  if (!r || !s.hp) return '';
  if (r.passed===0) {
    closeTicket(s,kit,'returned');
    s.travel.road=null;
    return '回到了'+s.map.area.name+'的出发地。';
  }
  if (r.passed<r.route.ticks) return '';
  closeTicket(s,kit,'arrived');
  if (!arrive(s,kit,r.to)) return {reason:'blocked_layout'};
  return '抵达'+s.map.area.name+'，当地时间 '+localTime(s).clock+'。';
}

// 记录双向共用。改线只影响下一张票或新寄件，路上和邮袋中的旧记录仍按原时刻结算。
export function serviceLine(s:State,to:string,area=s.map.area.id) {
  const {home,services}=s.travel;
  const base=services[area===home?to:to===home?area:[area,to].sort()[0]!]!.route;
  const history=s.chronicle.complete.filter(c=>sameLine(area,to,c.origin,c.target));
  const quicker=base.post>1 && history.some(c=>c.benefit==='post');
  const cheaper=base.fare>0 && history.some(c=>c.benefit==='fare');
  const crossing=s.chronicle.charts.find(c=>sameLine(area,to,c.origin,c.target))?.crossing;
  const aid=crossing?.read!==undefined?crossing.aid:undefined;
  const shorter=aid==='copy' && base.ticks>1,beacon=aid==='light' && !base.lit;
  const report=crossing && (shorter || beacon)?{id:crossing.id,aid:crossing.aid}:null;
  return {...base,post:Math.max(1,base.post-Number(quicker)),fare:Math.max(0,base.fare-Number(cheaper)),quicker,cheaper,
    ticks:base.ticks-Number(shorter),lit:base.lit || beacon,shorter,beacon,report,
    detail:beacon?'沿途已按航报安排照明，全程有灯。':base.detail};
}

export function dispatch(s:State,to:string,words:string,item?:string,dossier?:string) {
  const {mail,services,postage}=s.travel,area=s.map.area.id;
  if(!atPort(s) || !Object.hasOwn(services,to) || to===area) return {reason:'unavailable'} as const;
  const thread=s.chronicle.thread;
  if(dossier && (item || thread?.id!==dossier || thread.step!=='send' || thread.origin!==area || thread.target!==to ||
    mail.some(m=>m.dossier===dossier))) return {reason:'unavailable'} as const;
  if(item && (!Object.hasOwn(s.charges,item) || !s.charges[item])) return {reason:'empty'} as const;
  const kind=item?'parcel':dossier?'record':'letter',fee=postage[kind];
  const line=serviceLine(s,to),id=address(s.seed,'mail/'+mail.length),due=s.ticks+line.post;
  if(!consume(s,fee)) return {reason:'insufficient'} as const;
  if(item) s.charges[item]!--;
  mail.push({id,from:area,to,sent:s.ticks,due,taken:false,words,kind,fee,service:line.id,
    ...(item?{item}:{}),...(dossier?{dossier}:{})});
  witnessCounter(s,'在'+services[area]!.name+'，我看到旅人寄了'+(item?'一份包裹':dossier?'一封调查专信':'一封信')+'。');
  return {id,text:'寄往'+services[to]!.name+'，运费 '+fee+' 份魂。预计当地 '+stamp(s,to,due)+' 到。'} as const;
}

// 柜台旁的同行者能看到交接动作。封在里面的话只存进对应邮件。
export function witnessCounter(s:State,line:string) {
  for(const p of Object.values(s.company.members)) {
    if(p.joined && p.alive && !p.removed) remember(p,s.ticks,line);
  }
}

export function connections(ctx:Context) {
  const {s,kit,lit,entry}=ctx,{services,road,mail,postage}=s.travel;
  const book=chapter('travel','远行与邮递'),{lines,add:offer}=book;
  const area=s.map.area.id;
  if (road) {
    const reserved=roadReserve(s,kit);
    const day=Math.floor(s.ticks/ticksPerDay);
    const party=timeToRescue(s.sanity,s.pursuit)===0?[]:
      Object.values(s.company.members).filter(p=>p.joined && p.alive && !p.removed && rescueLeft(p)!==0);
    lines.push(services[road.from]!.name+' → '+services[road.to]!.name+' · '+road.route.name,
      road.route.detail,'已走 '+road.passed+' / '+road.route.ticks+' 段。每段半小时。'+(road.back?'正在折返。':''),
      '三餐预留 '+reserved+' 份，余下 '+(s.jug-reserved)+' 份魂可用。');
    if(road.legs.length) lines.push('上一段 · '+legText(s,road,road.legs.length-1));
    for (const dir of [1,-1]) {
      const label=dir>0?'前进一段':'往回一段';
      const terms=itinerary(s,kit,dir>0?road.to:road.from,dir>0?road.route.ticks-road.passed:road.passed);
      const proceed=(p?:Member,borrow=false)=>{
        const reason=spendingLimit(s,kit,0,terms.meal);
        if(reason) return {reason};
        if(p) road.aid={who:p.id,borrowed:borrow};
        if(p && borrow) p.lastAid=day;
        if(road.back!==(dir<0)) road.turns++;
        road.back=dir<0;
        road.passed+=dir;
        const aid=p?borrow?memberLabel(p,s)+'借了你一盏灯，陪你坐了一程。':'你在光下陪着'+memberLabel(p,s)+'。':'';
        return {text:aid+label+'，距出发地 '+road.passed+' / '+road.route.ticks+' 段。',ticks:1,
          ...(p?{companionship:p.id,context:{rest:true}}:{}),...(borrow?{borrowed:true as const}:{})};
      };
      const code=dir>0?'on':'back';
      const route=(dir<0?'原路折返，不另收路费。':'')+terms.detail;
      offer(code,label,route,()=>proceed());
      for(const p of party) {
        const name=memberLabel(p,s);
        const afraid=p.mind && p.mind.current<=panicLine;
        if(afraid && lit) offer(code+'/comfort/'+p.id,'陪'+name+'坐下，'+label,
          '借眼前的光一起休息。同行中的其他人照常赶路。'+route,()=>proceed(p));
        if(!afraid && s.sanity.current<=panicLine && p.lastAid!==day)
          offer(code+'/rescue/'+p.id,'请'+name+'借灯，'+label,
            '借灯照亮这一段，坐下陪你休息。与平时求助共用今天的机会。'+route,()=>proceed(p,true));
      }
    }
    return book;
  }
  const port=entry && atPort(s);
  const local=localTime(s),office=s.map.sites[s.map.start]!;
  lines.push('当地 '+local.clock+' · '+office.name+'交接。'+(port?'':'要出发或取件，请先回到那里。'));
  for (const dest of Object.values(services)) {
    if (dest.area===area) continue;
    // 往返使用同一条线路，结算途中不抽取新地点。
    const line=serviceLine(s,dest.area);
    if(line.quicker || line.cheaper || line.shorter || line.beacon) lines.push(dest.name+' · '+
      [line.quicker?'邮件改走近路':'',line.cheaper?'班次减费':'',line.shorter?'航报让行程少走一段':'',line.beacon?'返航灯已点亮':''].filter(Boolean).join('、')+'。');
    lines.push(dest.name+' · 当地 '+localTime(s,dest.area).clock+'，日照 '+dest.daylight+' 小时。');
    if (!port) continue;
    const terms=itinerary(s,kit,dest.area,line.ticks,line.fare);
    offer('depart/'+dest.area,'去'+dest.name,line.name+' · '+line.fare+' 份魂，'+line.ticks/2+' 小时。'+line.detail+terms.detail,()=>{
      const reason=spendingLimit(s,kit,line.fare,terms.meal);
      if(reason) return {reason};
      if(!consume(s,line.fare)) return {reason:'insufficient'};
      const space=firstSpace(address(s.seed,area+'/'+dest.area),line.name,'wild');
      const party=Object.values(s.company.members).filter(p=>p.joined && p.alive && !p.removed && rescueLeft(p)!==0);
      const id=address(s.seed,'ticket/'+s.travel.tickets.length);
      const crew=party.map(p=>memberLabel(p,s)),crewIds=party.map(p=>p.id);
      s.travel.road={id,from:area,to:dest.area,route:line,passed:1,space,back:false,start:s.ticks,turns:0,
        dayCost:kit.opening.dayCost,legs:[],crew,crewIds,...(line.report?{report:line.report}:{})};
      return {text:'付 '+line.fare+' 份魂，乘'+line.name+'前往'+dest.name+'。走完第一段。',ticks:1};
    });
    if (!lit) continue;
    const eta=(fee:number)=>'运费 '+fee+' 份魂，'+line.post+' 段后到达，目的地当地 '+stamp(s,dest.area,s.ticks+line.post)+' 可签收。';
    offer('post/'+dest.area,'寄信到'+dest.name,eta(postage.letter),
      words=>dispatch(s,dest.area,words||postage.greeting),'信上写些什么？');
    for(const item of kit.items.filter(i=>s.charges[i.id]))
      offer('ship/'+dest.area+'/'+item.id,'托运'+item.name+'到'+dest.name,'随信寄出一份。'+eta(postage.parcel),
        words=>dispatch(s,dest.area,words,item.id),'随货附言');
  }
  for(const [i,m] of mail.entries()) {
    if(!m.reply || m.taken || m.to!==area || !port || !lit) continue;
    const label=ticket(m,i,kit)+' → '+services[m.to]!.name;
    offer('receive/'+m.id,'签收'+label,m.reply,()=>{
      if(m.item) {
        const item=kit.items.find(it=>it.id===m.item)!;
        if(s.charges[m.item]!>=item.charges) return {reason:'full'};
        s.charges[m.item]!++;
      }
      m.taken=true;m.received=s.ticks;
      witnessCounter(s,'在'+services[area]!.name+'，我看到旅人签收了第 '+(i+1)+' 件'+(m.item?'包裹':'邮件')+'。');
      return {text:'签收了'+kind(m,kit)+'。'+m.reply};
    });
  }
  postalOrders(ctx,book);
  return book;
}

// 夜历交通。时刻一律以绝对半小时段存档，本地日晷只用于印票和排班。
import type { Line, LineStop, WorldRegistry, V2State, StatData } from './contracts.ts'
import { active, activeEffect, announce, chance, field, requireFact, shock, spend, transaction, type Ledger, type Turn } from './factions.ts'
import { TICKS_PER_DAY as DAY } from './contracts.ts'

type FleetLog={id:string,name:string,log:string,object:string,mark:string,finding:string}
export type Route=Line & {
  local?:boolean,feeders?:boolean,notice?:string,tax?:number,periodic?:boolean,
  fleet?:FleetLog[],interval?:number,omen?:string,clock?:string,closedHours?:[number,number]
}
type RouteData=Omit<Route,'fare'|'closedHours'> & {fare:number[],closedHours?:number[]}
function readRoute(row:RouteData):Route {
  const {fare,closedHours}=row
  if(fare.length!==2 || closedHours && closedHours.length!==2) throw new Error(row.id+' 的票价或停运时段无效')
  if(!row.schedule.length || row.stops.length<2) throw new Error(row.id+' 缺少班次或站点')
  return row as Route
}
export const defaultLines:Route[]=societyData.lines.map(readRoute)
export const fleetLogs=defaultLines.find(line=>line.fleet)?.fleet??[]
const {feederFacilities,mail:postage,voyage:shipping}=societyData.transport

export function transportLines(s:V2State,r:WorldRegistry) {
  const lines=active(r.lines) as Route[]
  for(const base of lines.filter(l=>l.feeders)) {
    const generated=s.settlements?.byId as Record<string,{ruined:boolean,blueprint:{buildings:{id:string,facilities:string[]}[]}}>|undefined
    for(const [id,x] of Object.entries(generated??{})) {
      const at=x.blueprint.buildings.find(b=>b.facilities.some(f=>feederFacilities.includes(f)))?.id??x.blueprint.buildings[0]?.id
      const gate=base.stops[Math.floor(chance(id,base.id)*base.stops.length)]
      if(gate && at && !x.ruined) lines.push({...base,id:base.id+'.'+id,feeders:false,stops:[gate,{place:id,at}]})
    }
  }
  return lines
}
export function minuteOfDay(hhmm:string) {return Number(hhmm.split(':')[0])*60+Number(hhmm.split(':')[1])}
const offset=(r:WorldRegistry,city:string)=>r.cities.get(city)?.clockOffsetMin??0
export function cityClock(r:WorldRegistry,city:string,tick:number) {
  const min=tick*30+offset(r,city),day=Math.floor(min/1440),m=min-day*1440
  return {day,hour:Math.floor(m/60),minute:m,stamp:'第'+(day+1)+'日 '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
}
function departure(r:WorldRegistry,l:Route,from:string,tick:number) {
  const city=l.clock??from
  return Math.min(...l.schedule.map(slot=>{
    const period=Math.max(1,slot.everyDays)*DAY,zero=Math.ceil((minuteOfDay(slot.departLocal)-offset(r,city))/30)
    return zero+Math.ceil((tick-zero)/period)*period
  }))
}
function lengthTicks(l:Route,dist:number) {return Math.max(1,Math.ceil(l.hours*2*dist))}
import type { Voyage } from './voyage-book.ts'
export { voyageBook, type Voyage } from './voyage-book.ts'
type Booking={id:string,line:string,from:LineStop,to:LineStop,fare:number,depart:number,due:number,
  issued:number,status:'reserved'|'aboard'|'arrived'|'refund',delay:number,check:number,monster?:string}
type Postmark={id:string,from:string,to:string,path:string[],sent:number,due:number,returnAt:number,
  words:string,recipient:string,address:string,receipt:boolean,status:'sent'|'returning'|'signed'|'returned'|'received'}
function emptyTransit() {
  return {tick:0,tickets:[] as Booking[],voyages:[] as Voyage[],mail:[] as Postmark[],archive:[] as string[],
    stops:{} as Record<string,string>,resume:{} as Record<string,number>,serial:0,lostResidents:[] as string[],passenger:null as string|null}
}
type Transit=ReturnType<typeof emptyTransit>
function transit(s:V2State) {
  if(!s.transport?.tickets) s.transport={...emptyTransit(),...s.transport}
  return s.transport as Transit
}
function disruption(s:Ledger,l:Route,origin:string) {
  const cities=s.crises?.cities as Record<string,{closed:string[]}>|undefined
  const collapsed=s.monsters?.closedRoutes
  if(l.stops.some(v=>{
    const closure=cities?.[v.place]?.closed
    return closure?.includes(l.id)||closure?.includes(l.kind)||
      Array.isArray(collapsed) && (collapsed.includes(v.at)||collapsed.includes(v.at+'.i.main'))
  })) return '沿线封锁'
  const manual=(s.transport?.stops as Record<string,string>|undefined)?.[l.id]
  if(manual) return manual
  if(origin!==(s.where.settlement??s.where.city??s.time?.clockCity)) return undefined
  return l.disrupt.find(tag=>s.where.tags.includes(tag)||s.time?.weather.kind===tag)
}
// 最早可到达路线。纸媒可混乘，普通信另等邮袋封发和逐站交接。
export function postalPath(s:Ledger,r:WorldRegistry,from:string,to:string,start:number,mail=false,network=transportLines(s,r)) {
  const frontier=new Set([from]),dist=new Map([[from,{tick:start,path:[] as string[]}]])
  while(frontier.size) {
    const city=[...frontier].sort((a,b)=>dist.get(a)!.tick-dist.get(b)!.tick)[0]!
    frontier.delete(city)
    const node=dist.get(city)!
    if(city===to) return node
    for(const l of network) {
      const at=l.stops.findIndex(x=>x.place===city)
      if(at<0 || l.local || disruption(s,l,city)) continue
      for(const [i,stop] of l.stops.entries()) {
        if(i===at) continue
        const tick=departure(r,l,city,node.tick)+lengthTicks(l,Math.abs(i-at))+(mail?postage.transferDays*DAY:0)
        if(tick<(dist.get(stop.place)?.tick??Infinity)) {
          dist.set(stop.place,{tick,path:[...node.path,l.id]});frontier.add(stop.place)
        }
      }
    }
  }
  return undefined
}
function endpoint(line:Route,city:string,at:string|null,to:string) {
  if(to) {
    const b=line.stops.findIndex(v=>v.at===to || v.place===to && v.place!==city)
    const a=line.stops.findIndex((v,i)=>v.place===city && i!==b && (!at||v.at===at))
    return {a,b,ambiguous:false}
  }
  const a=line.stops.findIndex(v=>v.place===city && (!at||v.at===at))
  if(a<0) return {a:-1,b:-1,ambiguous:false}
  const others=line.stops.map((_,i)=>i).filter(i=>i!==a)
  if(others.length===1) return {a,b:others[0]!,ambiguous:false}
  return {a,b:-1,ambiguous:others.length>1}
}
export function timetable(state:V2State,r:WorldRegistry,tick:number) {
  const s=state as Ledger,city=s.where.settlement??s.where.city
  if(!city) return []
  const table=[]
  for(const l of transportLines(s,r)) for(const [i,from] of l.stops.entries()) if(from.place===city) {
    for(const [j,to] of l.stops.entries()) if(i!==j) {
      const depart=departure(r,l,city,tick),due=depart+lengthTicks(l,Math.abs(j-i))
      const rank=r.orgs.get(l.operator)?.ranks.findLast(k=>k.rep<=(s.pc.rep[l.operator]??0))
      const rate=(Math.abs(i-j)-1)/Math.max(1,l.stops.length-2)
      const fare=Math.max(l.fare[0],Math.round((l.fare[0]+(l.fare[1]-l.fare[0])*rate)*(1-(rank?.priceDiscount??0))))+(l.tax??0)
      table.push({line:l.id,name:l.name,from,to,depart,due,leave:cityClock(r,city,depart).stamp,arrive:cityClock(r,to.place,due).stamp,
        fare,disruption:disruption(s,l,city)??null})
    }
  }
  return table
}


function fleets(t:Turn,b:Transit,lines:Route[]) {
  for(const l of lines.filter(x=>x.fleet?.length)) {
    const from=l.stops[0]!.place,to=l.stops.at(-1)!.place
    const interval=(l.interval??shipping.intervalDays)*DAY
    const depart=departure(t.r,l,from,(Math.floor(t.tick/interval)+1)*interval)
    if(b.voyages.some(v=>v.line===l.id && v.depart>=depart)) continue
    const i=Math.floor(depart/interval),log=l.fleet![i%l.fleet!.length]!
    const mission=shipping.missions[i%shipping.missions.length]!
    b.voyages.push({id:'voyage.'+l.id+'.'+depart,line:l.id,name:log.name+' · 第'+i+'航次',from,to,
      depart,due:depart+lengthTicks(l,mission.legs),status:'open',risk:Math.min(shipping.riskCap,l.risk+mission.extraRisk),
      mission:mission.name,cargo:0,premium:0,payout:0})
  }
  for(const v of b.voyages) {
    if(v.status==='open' && t.tick>=v.depart) {
      const l=lines.find(x=>x.id===v.line)
      if(!l || disruption(t.s,l,v.from)) {
        if(b.passenger===v.id) {
          b.passenger=null
          announce(t,'ticket',v.name+' 延航，船员暂时离船。请在通航后重新登记。',v.from)
        }
        v.depart+=DAY;v.due+=DAY
        announce(t,'traffic',v.name+' 封港顺延一天。',v.from,{voyage:v.id},false);continue
      }
      v.status='sailing'
      announce(t,'voyage',v.name+' 起锚。'+v.mission,v.from,{voyage:v.id},false)
    }
    if(v.status==='sailing' && t.tick>=v.due) {
      const passenger=b.passenger===v.id
      const lost=chance(t.seed,'sea',v.id)<v.risk
      v.status=lost?'lost':'returned'
      v.cargo=lost?0:Math.round(shipping.cargoBase+chance(t.seed,v.id,'hold')*shipping.cargoRange)
      v.payout=lost?Math.floor(v.premium/v.risk*shipping.payoutRate):0
      t.s.pack.zhan+=v.payout
      if(passenger) {
        b.passenger=null
        if(lost) t.s.pc.hp.cur=0
        else t.s.pack.zhan+=Math.floor(v.cargo/shipping.shareDivisor)
      }
      announce(t,'voyage',v.name+(lost?' 逾期，公会确认全船失联。':' 返港交卸 '+v.cargo+' 厘。'),v.from,
        {voyage:v.id,status:v.status,payout:v.payout},passenger||!!v.premium)
    }
  }
}
export function tickTransport(t:Turn,network=transportLines(t.s,t.r)) {
  const {s,tick,r}=t,b=transit(s)
  b.tick=tick
  for(const [id,until] of Object.entries(b.resume)) if(tick>=until) {
    delete b.resume[id];delete b.stops[id]
    const l=network.find(x=>x.id===id)
    if(l) announce(t,'traffic',l.name+' 已完成检修，恢复售票。',l.stops[0]?.place,{line:id},false)
  }
  fleets(t,b,network)
  for(const m of b.mail) {
    if(m.status==='sent') {
      const blocked=m.path.some(id=>{
        const line=network.find(x=>x.id===id)
        return !line || line.stops.some(stop=>disruption(s,line,stop.place))
      })
      if((blocked && !activeEffect(s,'tide_pass',tick)) || tick>=m.due && b.lostResidents.includes(m.recipient)) {
        m.status='returning';m.returnAt=tick+Math.max(1,tick-m.sent)
      } else if(tick>=m.due) {
        m.status='signed';announce(t,'mail',m.recipient+' 已在 '+m.address+' 签收。',m.to,{mail:m.id},false)
      }
    }
    if(tick>=m.returnAt && (m.status==='returning' || m.status==='signed')) {
      const refused=m.status==='returning'
      m.status=refused?'returned':'received'
      if(refused || m.receipt) announce(t,'postmark',refused?'原件盖退件戳返回，未能投递。':m.recipient+' 的签收回执已送回。',m.from,{mail:m.id})
    }
  }
  for(const ticket of b.tickets.filter(v=>v.status==='aboard' && tick>=v.depart)) {
    const line=network.find(l=>l.id===ticket.line)
    const reason=line?disruption(s,line,ticket.from.place):'线路撤除'
    if(ticket.monster && b.resume[ticket.line] && reason===b.stops[ticket.line]) continue
    if(!line || reason) {
      ticket.status='refund';s.pack.zhan+=ticket.fare
      announce(t,'traffic',reason+'，停运并原路退票。',ticket.from.place,{line:ticket.line});continue
    }
    if(tick===ticket.check) {
      const evade=activeEffect(s,'alarm',tick)||line.fleet && activeEffect(s,'veil_ship',tick)
      if(!evade && line.encounterPool?.length && chance(t.seed,ticket.id,'hit')<line.risk) {
        const pool=line.encounterPool
        const enemy=pool[Math.floor(chance(t.seed,ticket.id,'foe')*pool.length)]!
        ticket.monster=enemy
        const trap=line.disrupt.includes(enemy)
        const delay=trap?DAY:2+Math.floor(8*chance(t.seed,ticket.id,'late'))
        ticket.delay+=delay;ticket.due+=delay
        if(trap) {b.stops[line.id]=enemy;b.resume[line.id]=tick+delay}
        const mods=s.faith?.mods as Record<string,number>|undefined
        shock(s,3+(mods?.delay??0))
        if(!activeEffect(s,'foresee',tick)) s.pc.hp.cur=Math.max(0,s.pc.hp.cur-(line.lit?3:7))
        announce(t,'traffic',(r.monsters.get(enemy)?.name??enemy)+' 迫使'+line.name+(trap?'紧急停运':'绕行')+'，预计推迟 '+delay/2+' 小时。',
          ticket.from.place,{monster:enemy,line:line.id,ticket:ticket.id})
      } else if(chance(t.seed,ticket.id,'schedule')<line.risk/2) {
        ticket.delay+=4;ticket.due+=4
        announce(t,'traffic',line.name+' 检查灯路，延误两小时。',ticket.from.place,{line:line.id})
      }
    }
    if(tick>=ticket.due) {
      ticket.status='arrived'
      const stop=ticket.to,city=r.cities.get(stop.place),station=city?.buildings.find(x=>x.id===stop.at)
      const generated=!!(s.settlements?.byId as Record<string,unknown>|undefined)?.[stop.place]
      Object.assign(s.where,{city:generated?null:stop.place,settlement:generated?stop.place:null,nation:city?.nationId??null,
        district:station?.district??null,building:stop.at,room:null,zone:stop.at,wild:null,civic:true,tags:[line.kind,'station']})
      if(s.time) s.time.clockCity=stop.place
      t.city=stop.place
      announce(t,'arrival',line.name+' 抵达 '+(station?.name??stop.at)+'，当地 '+cityClock(r,stop.place,tick).stamp+'。',stop.place,{ticket:ticket.id})
    }
  }
}
export function travelAction(t:Turn) {
  const {op,s,r,city,tick}=t,b=transit(s),lines=transportLines(s,r)
  const to=field(op.to)
  if(op.op==='post') {
    const path=postalPath(s,r,city,to,tick,true,lines)
    requireFact(path && to!==city,'目的地不通邮。')
    const address=field(op.address)||[field(op.street),field(op.number),field(op.room)].filter(Boolean).join(' ')
    const recipient=field(op.recipient??op.who),words=field(op.words??op.text)
    requireFact(address && recipient && words,'请写明收件人、街道门牌、房间和信文。')
    const receipt=op.receipt===true
    const fee=Math.min(postage.ceiling,postage.base+postage.perTransfer*(path.path.length-1)+(receipt?postage.receipt:0))
    spend(t,fee)
    const id='mail.'+(++b.serial)
    b.mail.push({id,from:city,to,path:path.path,sent:tick,due:path.tick,returnAt:2*path.tick-tick,address,
      recipient,words,receipt,status:'sent'})
    announce(t,'postmark','已封发，收取 '+fee+' 厘。预计 '+cityClock(r,to,path.tick).stamp+' 投递。',city,{mail:id})
    return
  }
  if(op.op==='voyage'||op.op==='insure') {
    const target=op.voyage??op.id
    const v=target?b.voyages.find(x=>x.id===target):b.voyages.filter(x=>x.line===op.line &&
      x.from===city && x.status==='open' && x.depart>tick && (!op.to || x.to===op.to)).sort((a,z)=>a.depart-z.depart)[0]
    requireFact(v && v.status==='open' && tick<v.depart && v.from===city,'只能在起锚前于出发港登记。')
    if(op.op==='insure') {
      const li=Number(op.amount)
      requireFact(Number.isSafeInteger(li) && li>0,'保费需为正整数厘。')
      spend(t,li);v.premium+=li
    } else {
      requireFact(!b.passenger,'已在另一艘船的名单中。')
      b.passenger=v.id
      const known=lines.find(l=>l.id===v.line)?.fleet
      if(known?.every(x=>b.archive.includes(x.id)) && !v.charted) {
        v.risk=Math.max(shipping.chartedFloor,v.risk-shipping.chartedDiscount);v.charted=true
      }
    }
    announce(t,'voyage',v.name+' 已列入公证账，风险 '+Math.round(v.risk*100)+'%。',city,{voyage:v.id})
    return
  }
  const route=lines.find(v=>v.id===(op.line??op.id))
  if(op.action==='refund') {
    const ticket=b.tickets.find(x=>x.id===op.ticket && x.status==='aboard' && x.depart>tick)
    requireFact(ticket,'没有未发车的票。');ticket.status='refund';s.pack.zhan+=ticket.fare
    announce(t,'ticket','退回 '+ticket.fare+' 厘。');return
  }
  requireFact(route && (s.where.city||s.where.settlement),'请在聚落选择线路。')
  const closed=disruption(s,route,city)
  requireFact(!closed,'本班停运。'+closed)
  const {a,b:end,ambiguous}=endpoint(route,city,field(op.from)||s.where.building,to)
  requireFact(!ambiguous,'该线路有多个可达站点，请写明目的地。')
  requireFact(a>=0 && end>=0 && (!s.where.building || route.stops[a]?.at===s.where.building),'请到出发站选择可达站点。')
  const row=timetable(s,r,tick).find(x=>x.line===route.id && x.from.at===route.stops[a]!.at && x.to.at===route.stops[end]!.at)
  requireFact(row && Number.isFinite(row.depart),'没有可售班次。')
  requireFact(!b.tickets.some(v=>v.status==='aboard'),'正在候车或途中。')
  const hour=cityClock(r,city,tick).hour
  if(route.omen && route.closedHours && hour>=route.closedHours[0] && hour<route.closedHours[1]) {
    shock(s,4);announce(t,'omen',route.omen)
  }
  spend(t,row.fare)
  const id='ticket.'+(++b.serial)
  b.tickets.push({id,line:route.id,from:row.from,to:row.to,fare:row.fare,depart:row.depart,due:row.due,
    check:row.depart+Math.max(1,Math.floor((row.due-row.depart)/2)),issued:tick,status:'aboard',delay:0})
  announce(t,'ticket',route.name+'，'+row.leave+' 出发，'+row.arrive+' 到站。'+(route.notice??'检票入座。'),city,{ticket:id,until:row.due})
}
export const resolveTravel=transaction(travelAction)
export function projectTravel(state:V2State,_r:WorldRegistry):Partial<StatData> {
  const s=state as Ledger
  return {where:structuredClone(s.where),pack:structuredClone(s.pack)}
}
