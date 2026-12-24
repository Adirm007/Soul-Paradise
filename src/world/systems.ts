import { type Action, type State } from './simulation.ts';
import type { Library } from './library.ts';
import { field, knownRemains, lostPlace, rememberFall } from './expedition.ts';
import { prayers, hear, hearWatch, voices } from './devotion.ts';
import { community, establish, handover, stationDesk } from './settlements.ts';
import { watchEffect } from './watch.ts';
import { clockCompany, rosterName, standTogether, together, villagers, bondTargets, bondHistory, follow } from './company.ts';
import { areaOf, closeTicket, connections, freight, locations, post, recordLeg, roadReserve, ticketBook } from './travel.ts';
import { advanceCourier, mailbox, readWaitingLetters } from './courier.ts';
import { loadAtDawn, unload } from './shipments.ts';
import { advanceStory, records, stories } from './chronicle.ts';
import { returnLogs, seaJournal } from './voyage.ts';
import type { PassageEnd } from './scene.ts';
import { atDeck, position } from './space.ts';
import { counterGuide, postGuide, reunion, returnRoutes, type Address } from './wayfinding.ts';
import { advanceWeather } from './weather.ts';
import { nightfall, recordResolution, safe } from './events.ts';
import type { Context, Decision, Effect } from './decisions.ts';

export function prepareRegion(s:State,kit:Library) {
  establish(s,kit);
  villagers(s,kit);
}
const pages={field,people:together,faith:prayers,town:community,travel:connections,story:stories};
function accessible(ctx:Context) {
  // 接上城市后，同行、信仰、聚落和邮路都归世界账本，野外只翻远征这一页。
  if(!ctx.s.hp || cityVisit(ctx.s.v2)) return [field];
  if(ctx.s.travel.road) return voices(ctx.s).pending.length?[connections,prayers]:[connections];
  if(ctx.engaged) return [field];
  return Object.values(pages);
}
function context(s:State,kit:Library,lit:boolean):Context {
  return {s,kit,lit,entry:atDeck(s.map.sites[s.at]!.space)?.id==='entry',
    engaged:s.troubles[s.at]?.foe?.phase==='active'};
}

export function decide(s:State,action:Decision,kit:Library,lit:boolean):Effect {
  const ctx=context(s,kit,lit),section=action.id.split('/')[0]!;
  const factory=Object.hasOwn(pages,section)?pages[section as keyof typeof pages]:undefined;
  if (!factory || !accessible(ctx).includes(factory)) return {reason:'unavailable'};
  const effect=factory(ctx).run(action);
  if (ctx.engaged && effect.text && !effect.battle) return {reason:'in_encounter'};
  return effect;
}

export function notebook(s:State,kit:Library,lit:boolean,view:ReturnType<typeof import('./space.ts').spatial>,ends?:PassageEnd[],known?:Address[]) {
  const routes=known??(ends && !s.travel.road?returnRoutes(s,new Set(s.visited),view,ends,lit):undefined);
  const ctx=context(s,kit,lit);
  const panels=accessible(ctx).map(f=>f(ctx).panel);
  const social=!s.travel.road && s.hp>0 && !ctx.engaged;
  const targets=bondTargets(s,lit);
  const {party,actors}=standTogether(s,lit,view);
  const people=party.map(person=>{
    const member=s.company.members[person.id]!;
    const guide=member.met && member.stay && !person.here?reunion(s,kit,view,lit,member,member.fallSeen?'倒下的地方':'留守地',routes):null;
    return {...person,guide};
  });
  const bonds=Object.entries(s.company.bonds).map(([id,b])=>({id,name:b.name,score:b.score,latest:b.latest,history:bondHistory(s,b),
    guide:b.skills.includes(40)?reunion(s,kit,view,lit,b,'结缘地',routes):null,
    skills:b.skills,place:b.skills.includes(40)?b.place:'',site:b.skills.includes(40)?b.site:'',area:b.skills.includes(40)?b.area:''}));
  const shelter=!s.travel.road && ctx.entry && lit?s.society.stations[s.at]:null;
  const services=!s.travel.road && ctx.entry && lit?(['rest','beacon','warning'] as const).flatMap(kind=>{
    const effect=watchEffect(s,s.at,kind);
    if(!effect || effect.subject && (s.troubles[s.at]?.foe?.id!==effect.subject || safe(s.troubles[s.at]!))) return [];
    const name=rosterName(s.company.members[effect.worker]!),from=s.map.sites[effect.from]!.name;
    const detail={rest:'在光下休息，每段多恢复 2 点理智',beacon:'路口挂了一盏灯',warning:'留下了关于这个个体的预警'}[kind];
    return [{kind,line:from+'的'+name+' · '+detail+'，还剩 '+(effect.until-s.ticks)+' 段。'}];
  }):[];
  const byId=new Map(s.travel.letters.map(m=>[m.id,m]));
  const letters=mailbox(s,kit).map(m=>({...m,guide:postGuide(s,kit,view,lit,byId.get(m.id)!,routes)}));
  const parcels=freight(s,kit).map(m=>({...m,guide:m.taken?null:counterGuide(s,kit,view,lit,m.destination,'取件柜台',routes)}));
  const counter=counterGuide(s,kit,view,lit,s.map.area.id,'出发柜台',routes);
  const remains=knownRemains(s).map(drop=>{
    const space=areaOf(s,drop.area)!.map.sites[drop.site]!.space,location=lostPlace(space,drop);
    const label=drop.who+'残魂 · '+(cityVisit(s.v2)?drop.amount/100+' 盏':drop.amount+' 份');
    const guide=reunion(s,kit,view,lit,location,'找回'+drop.who+'残魂',routes);
    const {point}=drop;
    const visible=point && social && lit && s.at===drop.site && s.map.area.id===drop.area &&
      (!!location.crossing || view.deck?.id===location.zone) && view.tiles.some(t=>t.key===position(point));
    return {id:drop.id,label,guide,point:visible?point:null};
  });
  const sea=seaJournal(s,kit);
  const charts=sea?[...sea.unopened.map(v=>({id:v.id,file:v.id,guide:counterGuide(s,kit,view,lit,v.area,v.title,routes)})),
    ...sea.files.flatMap(v=>v.goals.map(g=>({
      id:v.id+'-'+(g.site?'trail':'port')+'-'+g.area,file:v.id,guide:reunion(s,kit,view,lit,g,g.title,routes),
    })))]:[];
  return {panels,targets,bonds,desk:stationDesk(ctx),services,calls:voices(s),journal:records(s,kit,lit),sea,charts,remains,tickets:ticketBook(s),
    mailbox:letters,freight:parcels,counter,party:people,actors,road:s.travel.road?{
    from:s.travel.services[s.travel.road.from]!.name,back:s.travel.road.back,reserved:roadReserve(s,kit),
    mode:s.travel.road.route.id,lit:s.travel.road.route.lit,passed:s.travel.road.passed,total:s.travel.road.route.ticks,to:s.travel.services[s.travel.road.to]!.name,
  }:null,shelter:shelter?{name:shelter.housing,style:shelter.style,stage:shelter.stage,beds:shelter.beds,lit:shelter.supplied}:null};
}

// 不在场的地区照常推进。使用绝对到期时刻，切区时无需补算第二份时长。
export function during(s:State,kit:Library,lit:boolean,rest:boolean,danger:boolean,aid?:string,borrowed=false,local=false) {
  follow(s,lit && !local);
  // 有些光只持续本段。等灯油扣完再读，会漏掉同乘者借来的灯。
  if(lit) readWaitingLetters(s,kit,!local);
  clockCompany(s,kit,lit,rest,danger,aid,borrowed,local);
  if(s.travel.road) recordLeg(s,lit);
  const present=new Set(Object.values(s.company.members).filter(p=>p.alive && !p.removed && !(p.joined && s.travel.road)).map(p=>p.site));
  for(const drop of s.expedition.remains) present.add(drop.site);
  if (!s.travel.road) present.add(s.at);
  const bright=new Set(Object.values(s.society.stations).filter(p=>p.supplied).map(p=>p.site));
  for (const a of Object.values(s.society.services)) if (a.effect==='beacon' && a.until>s.ticks) bright.add(a.target);
  for (const [ref,until] of Object.entries(s.expedition.light)) {
    if (until<=s.ticks) delete s.expedition.light[ref];
    else if (ref.endsWith('/entry')) bright.add(ref.split('/')[0]!);
  }
  if (lit && !local && !s.travel.road && atDeck(s.map.sites[s.at]!.space)?.id==='entry') bright.add(s.at);
  for(const region of locations(s)) nightfall(region,kit,s.ticks,present,bright);
}
export function crossTick(s:State,kit:Library,linked=false) {
  advanceWeather(s,kit);
  // 交通、契约及委托由总线收口。没有在途邮件和托运时不必再巡查柜台。
  if (linked && !s.travel.letters.length && !s.travel.shipments.length && !s.travel.mail.length) return;
  post(s);
  returnLogs(s);
  unload(s);
  handover(s,kit);
  loadAtDawn(s,kit);
  // 收信时按这一刻交班后的供灯、晨光和路况判断。新点的灯从下一段开始消耗。
  advanceCourier(s,kit);
  hearWatch(s,kit);
}

export function aftermath(s:State,kit:Library,a:Action,lit:boolean) {
  // 仅在已确认或独立试算的副本上写入；单纯读取现场不会改变认知。
  s.company.witness++;
  if(s.hp) {
    follow(s,lit);
    readWaitingLetters(s,kit,lit);
  }
  const event=s.troubles[s.at],f=event?.foe;
  if (event && f && lit && !s.travel.road && atDeck(s.map.sites[s.at]!.space)?.id==='entry') event.seenFoe=f.id;
  if (event && f && safe(event)) {
    recordResolution(s);
    const record=s.expedition.observations[f.id];
    if(record) record.outcome=f.phase==='won'?'已战胜':'已平息';
  }
  if (!s.hp) {
    const riding=!!s.travel.road;
    if(riding) {
      closeTicket(s,kit,'interrupted');
      s.travel.road=null;
      follow(s,false);
    }
    return (riding?'途中遇险，随身物品交回出发地。':'')+rememberFall(s);
  }
  hear(s,kit);
  if (a.type==='choose' && a.id.startsWith('story/')) return '';
  return advanceStory(s,kit,lit);
}

// V2 分派。四域在同一个动作副本上依次结算；时间只由总线在本轮末端追平。
import { advanceS1, projectS1, resolveS1, s1Menu, s1Ops } from './expedition.ts';
import { advanceS2, projectS2, resolveS2, s2Menu, s2Ops } from './newspaper.ts';
import { advanceS3, projectS3, resolveS3, s3Menu, s3Ops } from './life-sim.ts';
import { advanceS4, projectS4, resolveS4, s4Menu, s4Ops, starts, atlas, landing, journal,
  generateSettlement, refresh, type Ledger as CityLedger } from './cities/index.ts';
import { depthOwner, depthOp, depthPreview, depthModules, finishDepth, advanceDepth, projectDepth } from './depth-bus.ts';
import { isAvatar } from './appearance.ts';
import { commissionsModule } from './commissions.ts';
import { delveModule } from './delve.ts';
import { syncDelveFloor } from './scene-transition.ts';
import { relayRumors } from './newspaper.ts';
import { scopedRegistry } from './components.ts';
import { cityVisit, worldPlace, type WorldState } from './scene.ts';
import { crossWorldBoundary, alignRegion } from './scene-transition.ts';
import { cleanOp } from './commands.ts';
import { OpBus, narrativeOf, type DomainModule, type OpEnvironment, type OpHandler, type OpOutcome } from './narrative-sync.ts';
import { LI_PER_ZHAN, type Hook, type WorldOp, type V2State, type WorldRegistry } from './contracts.ts';

const fail=(why:string):OpOutcome=>({ok:false,why});
function success(e:OpEnvironment,kind:string,text:string,tick=e.tick):OpOutcome {
  return {ok:true,tick,hooks:[{id:'h.'+kind+'.'+e.rev+'.'+tick,kind,text,must:true}]};
}
const end=(key:keyof V2State)=>(v:V2State)=>{
  const tick=(v[key] as {tick?:number}|undefined)?.tick;
  return typeof tick==='number'?tick:undefined;
};
const combatOps=new Set(['pray','divine','cast','use_item','use_relic','light']);
const societyOp=(o:WorldOp)=>o.op==='surgery'?!!o.org:o.op!=='sign'||o.kind==='will'||o.kind==='share'||
  o.kind==='throat' && o.due!==undefined;
const livingOp=(o:WorldOp)=>o.op==='surgery'?!o.org:o.op!=='sign'||o.kind==='loan'||o.kind==='credit'||
  o.kind==='throat' && o.days!==undefined && o.due===undefined;

function begin(e:OpEnvironment,o:WorldOp,kit:Library):OpOutcome {
  const s=e.state as State,r=e.registry,old=s.v2;
  if (cityVisit(old) || old.where.zone!=='opening') return fail('旅程已经开始。');
  const choices=starts(r);
  const city=o.city?choices.find(c=>[c.id,c.name,c.alias].includes(String(o.city))):choices[0];
  if (!city) return fail('请核对开局聚落。');
  const ctx={rev:e.rev,tick:e.tick,seed:s.seed};
  const visit=resolveS4(old,r,{op:'city',action:'start',city:city.id},ctx);
  if (!visit.verdict.ok) return fail(visit.verdict.why??'起点不可达。');
  const v=visit.state as WorldState;
  v.pc.name=String(o.name??'旅人').trim()||'旅人';
  if (o.origin) v.origin=String(o.origin);
  const race=o.race??(v.pc.race||[...r.races.values()].find(x=>!x.retired)?.id);
  const result=o.op==='city' && !o.race && !v.pc.race?
    {state:v,verdict:visit.verdict,hooks:[]}:resolveS1(v,r,{op:'race',race,lineage:o.lineage??v.pc.lineage},ctx);
  if (!result.verdict.ok) return fail(result.verdict.why??'无法登记血脉。');
  const state=result.state as WorldState;
  if (o.deity) {
    const deity=r.deities.get(String(o.deity)),people=r.races.get(state.pc.race);
    if (!deity || deity.retired || deity.requiresMark || deity.forbiddenRaces?.includes(state.pc.race) ||
        people?.forbiddenDeities?.includes(deity.id)) return fail('该信仰与出身或所需印记不符。');
    state.pc.faith.primary=deity.id;state.pc.faith.depth[deity.id]=1;
  }
  if (o.avatar!==undefined) {
    if (!isAvatar(o.avatar)) return fail('请从 6 种旅人外观中选择 1 种。'); // gate:G5
    state.pc.avatar=o.avatar;
  }
  if (o.affinity!==undefined && state.pc.race==='race.human') {
    if (!Array.isArray(o.affinity)||o.affinity.some(x=>typeof x!=='string'||!r.depth.skillGroups.has(x))||new Set(o.affinity).size>3)
      return fail('请从技能目录任选至多 3 项天赋。'); // gate:G5
    state.pc.affinity=[...new Set<string>(o.affinity)];
  }
  const pack=state.pack;
  pack.jug.stored=Math.min(kit.opening.dayCost,pack.jug.capacity,kit.opening.souls);
  pack.zhan=kit.opening.souls-pack.jug.stored;
  pack.lamp={kind:[...r.items.values()].find(item=>item.tags.includes('lamp')&&!item.retired)?.id??'lamp.brass',
    oilTicks:16,lit:false};
  pack.items=Object.entries(s.charges).flatMap(([id,n])=>n>0&&r.items.has(id)?[{id,n}]:[]);
  const j=journal(state as CityLedger,e.tick);
  if (o.wild || o.settlement) {
    const home=atlas(r,city.id);
    const gate=home.gates.find(g=>g.to==='wild' && g.district)??home.gates.find(g=>g.to!=='line'&&g.district);
    if (!gate) return fail('该起点没有城外通道。');
    j.visit={...landing(home,gate.district),gate:gate.id,outside:true,via:gate.to};
    refresh(state as CityLedger,r);
    if (o.settlement) {
      const found=generateSettlement(r,{city:city.id,seed:s.seed,origin:gate.id,tick:e.tick});
      found.blueprint.name=String(o.settlement);
      found.ruined=false;
      state.settlements={byId:{[found.blueprint.id]:found}};
      j.returnTo=j.visit;
      j.visit=landing(found.blueprint);
      refresh(state as CityLedger,r);
    }
  }
  const trial=structuredClone(s);
  trial.v2=state;
  if (!crossWorldBoundary(trial,kit,scopedRegistry(state),old)) return fail('起点没有可行的通道。');
  if (!trial.society.areas[trial.map.area.id]) prepareRegion(trial,kit);
  Object.assign(s,trial);
  return {ok:true,hooks:[...result.hooks,...(o.wild||o.settlement?
    success(e,'arrival','旅程从'+(o.settlement??'城外永夜')+'开始。').hooks!:visit.hooks)]};
}

function interpersonal(env:OpEnvironment,op:WorldOp):OpOutcome {
  const v=env.state.v2 as WorldState;
  const who=String(op.who??op.with??op.beneficiary);
  const party=v.party.find(p=>p.id===who);
  const guest=narrativeOf(v).npcs[who];
  const seen=v.present.find(p=>p.id===who)??(guest&&(!guest.place||guest.place===worldPlace(v))?guest:undefined);
  const person=party??seen;
  if (!person) return fail('此人不在现场。');
  const name=person.name;
  const syncObserved=()=>{
    if (v.where.wild && !v.where.civic) v.where.observed=v.party.length>0;
    else if (v.where.tags.includes('private_darkroom')) v.where.observed=v.present.length>0||v.party.length>0;
  };
  switch (op.op) {
    case 'talk':{
      const out=success(env,'talk','同'+name+'交谈'+(op.topic?'，说起'+op.topic:'')+'。',env.tick+1);
      const claim=Object.values(commissionsModule.read(v).orders).find(c=>c.family==='fam.retrieve'&&c.holder===who&&!c.progress&&c.settledAt==null);
      if (claim?.item) {
        v.pack.items.push({id:claim.item,n:1});
        out.hooks![0]!.meta={emit:[{k:'trade',actor:'pc',meta:{from:who,item:claim.item,commission:claim.id}}]};
        out.hooks![0]!.text+='取回了'+(env.registry.items.get(claim.item)?.name??'委托物品')+'。';
      }
      return out;
    }
    case 'join':
      if (party || !seen || seen.attitude+(v.attitudes?.[who]??0)<0) return fail('对方没有同意同行。');
      v.party.push({id:who,name,...('art' in seen&&typeof seen.art==='string'?{art:seen.art}:{}),race:seen.race??'',band:'steady',mood:'同行',expression:seen.expression});
      v.present=v.present.filter(p=>p.id!==who);
      syncObserved();
      return success(env,'join',name+'加入了队伍。');
    case 'leave':
      if (!party) return fail('对方并非同行者。');
      v.party=v.party.filter(p=>p.id!==who);
      const members=(v.retinue as {members?:Record<string,unknown>})?.members;
      if (members) delete members[who];
      syncObserved();
      return success(env,'leave',name+'留在了此地。');
    case 'kill': {
      if (!env.confirmed) return fail('须由旅人确认。');
      const t=v.transport??={};
      t.lostResidents=[...new Set([...(t.lostResidents as string[]??[]),who])];
      v.party=v.party.filter(p=>p.id!==who);v.present=v.present.filter(p=>p.id!==who);
      const roster=(v.retinue as {members?:Record<string,unknown>})?.members;
      if (roster) delete roster[who];
      syncObserved();
      return success(env,'casualty',name+'死在了这里。',env.tick+1);
    }
    default: {
      const amount=Number(op.zhan!==undefined?Math.round(Number(op.zhan)*LI_PER_ZHAN):op.amount??0);
      const item=v.pack.items.find(i=>i.id===op.item),n=Number(op.n??1);
      if (!Number.isSafeInteger(amount)||amount<0||amount>v.pack.zhan || !amount&&!item ||
          op.item && (!item || !Number.isSafeInteger(n) || n<1 || item.n<n)) return fail('物品或封盏不足。');
      if (amount>50*LI_PER_ZHAN && !env.confirmed) return fail('大额转交须确认。');
      v.pack.zhan-=amount;
      if (item) {item.n-=n;v.pack.items=v.pack.items.filter(i=>i.n>0);}
      return success(env,'gift',name+'收下了'+[amount?' '+amount+' 厘':'',item?(env.registry.items.get(item.id)?.name??'物品')+' ×'+n:''].filter(Boolean).join('和')+'。');
    }
  }
}

function depthAction(env:OpEnvironment,input:WorldOp):OpOutcome {
  const o=depthOp(input),v=env.state.v2 as WorldState,r=env.registry;
  const mod=depthOwner(o)!;
  const ctx={tick:env.tick,rev:env.rev,seed:env.seed??String(env.state.seed),city:v.where.settlement??v.where.city,confirmed:!!env.confirmed};
  if (o.op==='delve'&&['room','chest'].includes(String(o.action))) {
    const {preview,detail}=depthPreview(v,r,o,ctx.seed);
    if (!preview.ok) return fail(detail); // gate:G5
    const room=o.action==='room'?o.room:delveModule.read(v).active!.room;
    const out=success(env,'delve',detail);
    out.hooks![0]!.meta={emit:[{k:'job',actor:'pc',meta:{room,...(o.action==='chest'?{chest:o.chest}:{})}}]};
    return out;
  }
  const result=mod.resolve(v,r,o,ctx);
  if (!result.verdict.ok) return {...fail(result.verdict.why??'请按预览补齐所需对象'),...(result.pending?{pending:result.pending}:{})};
  const hooks=result.hooks;
  const arena=hooks.some(h=>h.meta?.arenaStart);
  const vial=hooks.find(h=>h.meta?.vialEffect);
  const cost=hooks.reduce((n,h)=>n+Number(h.meta?.ticks??0),0);
  let state=result.state, tick=ctx.tick+cost;
  if (arena||vial) {
    const battle=resolveS1(state,r,arena?{op:'fight'}:{op:'throw_vial',target:vial!.meta!.target,effect:vial!.meta!.vialEffect},ctx);
    if (!battle.verdict.ok) return fail(battle.verdict.why??'请选择 1 个战场目标。'); // gate:G5
    state=battle.state;
    hooks.push(...battle.hooks);
    tick=Math.max(tick,Number(state.sanity?.tick??ctx.tick));
  }
  env.state.v2=state;
  return {ok:true,hooks,tick,...(result.verdict.why?{why:result.verdict.why}:{})};
}
export type NativeRoute=(e:OpEnvironment,op:WorldOp)=>OpOutcome;
class WorldBus extends OpBus {
  readonly kit:Library;
  constructor(kit:Library) {super();this.kit=kit;}
  override route(op:WorldOp) {
    const route=super.route(op);
    if (!route) return;
    const handler:OpHandler=(env,given)=>{
      const v=env.state.v2!;
      env.registry=scopedRegistry(v);
      const clean=cleanOp(given);
      const prior={...v,where:structuredClone(v.where),pc:structuredClone(v.pc)};
      let outcome:OpOutcome;
      if (v.combat?.active && combatOps.has(clean.op)&&!depthOwner(clean)) {
        const result=resolveS1(v,env.registry,clean,{tick:env.tick,rev:env.rev,seed:String(env.state.seed)});
        env.state.v2=result.state;
        outcome={ok:result.verdict.ok,hooks:result.hooks,tick:Number(result.state.sanity?.tick??env.tick),
          ...(result.verdict.why?{why:result.verdict.why}:{})};
      } else if (clean.op==='city'&&clean.action==='return'&&delveModule.read(v).active) {
        outcome=depthAction(env,{op:'delve',action:'leave'});
      } else outcome=route.handler(env,clean);
      if (!outcome.ok) return outcome;
      const state=env.state.v2 as WorldState;
      // 一段正文可同时包含下车和进门。先解析站台，末尾再统一追平各域时钟。
      if (clean.op==='ticket' && clean.action!=='refund') {
        const where=state.where,place=where.city??where.settlement;
        if (place) {
          const j=journal(state as CityLedger,env.tick);
          j.visit=landing(atlas(env.registry,place),where.district,where.building);
          delete j.returnTo;
          refresh(state as CityLedger,env.registry);
        }
      }
      const hooks=outcome.hooks??=[];
      const end=Math.max(env.tick,outcome.tick??0);
      const next={...env,tick:end};
      finishDepth(next,prior,clean,hooks,env.tick);
      const world=env.state as State;
      if (delveModule.read(prior).active||delveModule.read(world.v2).active) {
        syncDelveFloor(world,this.kit,env.registry,prior as WorldState,clean,clean.action==='return'||hooks.some(h=>h.meta?.flare));
      }
      const hospital=hooks.find(h=>h.meta?.hospital)?.meta?.hospital;
      if (hospital&&world.v2.where.city) {
        const j=journal(world.v2,end);
        j.visit=landing(atlas(env.registry,world.v2.where.city),undefined,String(hospital));
        refresh(world.v2,env.registry);
      }
      return outcome;
    };
    return {...route,handler};
  }
  override advance(env:OpEnvironment,events:Hook[]) {
    const s=env.state as State;
    env.registry=scopedRegistry(s.v2);
    const before=s.map.area.id;
    if (!alignRegion(s,this.kit,env.registry)) throw new Error('跨区换景未完成。');
    if (s.map.area.id!==before) prepareRegion(s,this.kit);
    // 先推进同一份天气记录，受潮、停运和本地灯光都读当前地区。原生动作已走过的段数不重复计时。
    const steps=env.tick-s.v2.tick;
    if (!Number.isSafeInteger(steps)) throw new Error('段号无效。');
    for (let i=0;i<steps;i++) {s.ticks++;crossTick(s,this.kit,true);}
    const weather=s.weather[s.map.area.id]!;
    s.v2.time.weather={kind:weather.kind,intensity:weather.intensity,indoor:!!s.v2.where.room};
    const first=events.length;
    const held=s.v2.where.tags.includes('detained');
    super.advance(env,events);
    if (held&&!s.v2.where.tags.includes('detained')) s.v2.where.tags.push('detained');
    advanceDepth(env,events,first);
    relayRumors(s.v2,env.registry,events.slice(first),env.tick);
    for (const p of Object.values(s.company.members)) {
      const m=(s.v2.retinue as {members?:Record<string,{post?:unknown}>})?.members?.[p.id];
      if (m) {p.joined=s.v2.party.some(x=>x.id===p.id);p.stay=!p.joined;}
    }
    if (events.some(h=>h.kind==='engine' && h.id.startsWith('h.advance.'))) throw new Error('跨域过日未完成，整笔撤回。');
  }
}
export function worldBus(kit:Library,native:NativeRoute) {
  const bus=new WorldBus(kit);
  const city:OpHandler=(env,o)=>{
    const s=env.state as State,old=s.v2;
    if (o.action==='start') return begin(env,o,kit);
    if (o.op==='move' && cityVisit(old)?.outside) return native(env,o);
    const result=resolveS4(old,env.registry,o,{tick:env.tick,rev:env.rev,seed:s.seed});
    if (!result.verdict.ok) return fail(result.verdict.why??'通行受阻。');
    const next=result.state as WorldState;
    if (!!cityVisit(old)?.outside!==!!cityVisit(next)?.outside) {
      const trial=structuredClone(s);
      trial.v2=next;
      if (!crossWorldBoundary(trial,kit,scopedRegistry(next),old)) return fail('野地出入口无法落脚，位置保持不变。');
      Object.assign(s,trial);
    } else s.v2=next;
    return {ok:true,hooks:result.hooks,tick:Number(next.cities?.tick??env.tick)};
  };
  bus.register('avatar',(e,o)=>{
    if (!isAvatar(o.avatar)) return fail('请选择 6 种外观中的 1 种。'); // gate:G5
    (e.state.v2 as WorldState).pc.avatar=o.avatar;
    return success(e,'avatar','已更换旅人外观。');
  });
  const ops=new Set([...depthModules.flatMap(m=>m.ops),'strengthen']);
  const accepts=(o:WorldOp)=>!!depthOwner(o);
  bus.register([...ops],depthAction,accepts,'S5');
  bus.register('begin',(e,o)=>begin(e,o,kit));
  bus.register('time',(e,o)=>{
    const state=e.state.v2 as WorldState;
    const elapsed=state.minute+Number(o.minutes);
    if (!Number.isSafeInteger(elapsed) || elapsed<1) return fail('经过时长无效。');
    state.minute=elapsed%30;
    return success(e,'time','经过了 '+o.minutes+' 分钟。',e.tick+Math.floor(elapsed/30));
  });
  bus.register(['talk','give','kill','join','leave'],interpersonal);
  bus.register('sign',interpersonal,o=>o.kind==='transfer');
  bus.register('explore',city,o=>!!o.place,'S4');
  bus.register(['annex','shortcut','plant','unplant','act'],native);
  bus.register('news',(e,o)=>bus.routes.get('press')![0]!.handler(e,{...o,op:'press',id:o.id??o.press,action:o.action??'buy'}));
  bus.register('treat',(e,o)=>bus.routes.get('bandage')![0]!.handler(e,{...o,op:'bandage'}));
  const modules:DomainModule[]=[
    {name:'S2',ops:s2Ops,accepts:societyOp,resolve:resolveS2,advance:advanceS2,endTick:end('transport'),menu:s2Menu,project:projectS2},
    {name:'S3',ops:s3Ops,accepts:livingOp,resolve:resolveS3,advance:advanceS3,endTick:end('needs'),menu:s3Menu,project:projectS3},
    {name:'S1',ops:s1Ops,resolve:resolveS1,advance:advanceS1,endTick:end('sanity'),menu:s1Menu,project:projectS1},
    {name:'S4',ops:s4Ops,resolve:resolveS4,advance:advanceS4,endTick:end('cities'),menu:s4Menu,project:projectS4}
  ];
  for (const mod of modules) bus.registerModule(mod);
  // 完整的深度菜单由六页手册读取，现场只挂直接依赖当前地形和战斗的动作。
  bus.modules.push({name:'S5',ops,accepts,project:projectDepth,
    resolve:(v,r,o,c)=>depthOwner(o)!.resolve(v,r,depthOp(o),c),
    menu:(v,r)=>depthModules.filter(m=>m.key==='gathering'||m.key==='delve'||v.combat?.active&&m.key==='cookery')
      .flatMap(m=>m.menu(v,r)).filter(x=>x.op.op!=='revive')});
  // S4 的门、升降井、车轨和过境还要同步原生地图。保持注册域与可用操作字典一致。
  for (const name of s4Ops) bus.routes.get(name)!.find(r=>r.module==='S4')!.handler=city;
  return bus;
}
