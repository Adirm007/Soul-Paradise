import type { Hook, StatData, V2State, WorldOp, WorldRegistry } from './contracts.ts';
import type { DepthCtx, DepthModule, DepthPreview, DepthSignal, LootSpec } from './depth-types.ts';
import type { MenuEntry, OpEnvironment } from './narrative-sync.ts';
import type { WorldState } from './scene.ts';
import { growthModule, actorData, hash, itemName, facilityLabels, placeName, skillName } from './growth.ts';
import { forgeModule, rollGear } from './forge.ts';
import { cookeryModule, dishEffect } from './cookery.ts';
import { nightmarkModule } from './nightmark.ts';
import { delveModule, spawnDelves, roomName, siteName } from './delve.ts';
import { anomalyModule, context } from './anomaly.ts';
import { commissionsModule, boardFor, commissionTitle } from './commissions.ts';
import { arenaModule } from './arena.ts';
import { gatheringModule, facts } from './gathering.ts';
import { husbandryModule } from './husbandry.ts';
import { enterpriseModule } from './enterprise.ts';
import { standingModule } from './standing.ts';
import { retinueModule, partyIds } from './retinue.ts';
import { monitor, completeGuildOrder } from './factions.ts';
import { worldRegistry } from './components.ts';
import { avatarOf } from './appearance.ts';

export const depthModules:DepthModule[]=[growthModule,forgeModule,cookeryModule,nightmarkModule,
  delveModule,anomalyModule,commissionsModule,arenaModule,gatheringModule,husbandryModule,enterpriseModule,standingModule,retinueModule];
const clocks=[gatheringModule,husbandryModule,enterpriseModule,standingModule,retinueModule,
  delveModule,anomalyModule,commissionsModule,arenaModule,growthModule,forgeModule,cookeryModule,nightmarkModule];
export const depthOp=(o:WorldOp):WorldOp=>o.op==='strengthen'&&o.skill?{...o,op:'absorb'}:o;
export function depthOwner(o:WorldOp) {
  const op=depthOp(o);
  return depthModules.find(m=>m.ops.includes(op.op)&&(!m.accepts||m.accepts(op)));
}
export function depthMods(v:V2State,r:WorldRegistry,actor='pc') {
  const out:Record<string,number>={};
  if (!r.depth?.attrs.size) return out;
  for (const m of depthModules) if (m.mods) for (const [k,x] of Object.entries(m.mods(v,r,actor))) {
    if (Number.isFinite(x)) out[k]=k.endsWith('Mul')?(out[k]??1)*x:(out[k]??0)+x;
  }
  return out;
}
export function materialize(v:V2State,r:WorldRegistry,loot:LootSpec[],ctx:DepthCtx):V2State {
  if (!loot.length) return v;
  const s=structuredClone(v) as WorldState, actor=actorData(v,r);
  const f=forgeModule.read(s);
  let seq=Object.keys(f.gear).length;
  for (const [i,x] of loot.entries()) {
    const seed=[ctx.seed,ctx.tick,ctx.rev,'loot',i].join('|');
    if (x.kind==='gear') {
      let g;
      do {g=rollGear(r,seed+'|'+seq++,x,actor.skills,actor.feats);} while (f.gear[g.uid]);
      f.gear[g.uid]=g;
      if (g.slot==='weapon') s.pack.weapons.push({id:g.base,uid:g.uid,loaded:0,ammo:{},damp:false});
      s.forge=f;
      continue;
    }
    const keys=[...r.depth.affixes.keys()];
    const id=x.kind==='fragment'?'frag.'+(x.family??keys[Math.floor(hash(seed)*keys.length)]??'joint').replace(/^aff\./,'')+'.'+x.power:
      x.kind==='ingot'?'itm.ingot.'+x.material.replace(/^mat\./,''):x.id;
    const n=x.kind==='fragment'?1:x.n;
    const q=x.kind==='item'?x.q:undefined;
    const darkAge=x.kind==='item'?x.darkAge??(id.startsWith('itm.specimen')?delveModule.read(s).active?.plan.darkAge:undefined):undefined;
    const row=s.pack.items.find(y=>y.id===id&&y.q===q&&y.darkAge===darkAge);
    if (row) row.n+=n;
    else s.pack.items.push({id,n,...(q!=null?{q}:{}),...(darkAge!=null?{darkAge}:{})});
  }
  return s;
}

function practiced(signals:DepthSignal[],v:V2State,r:WorldRegistry) {
  const extra:DepthSignal[]=[];
  const paid=new Set(signals.flatMap(x=>x.k==='xp'?[x.actor+'|'+x.src]:[]));
  for (const x of signals) {
    if (!('actor' in x)||paid.has(x.actor+'|'+x.k)) continue;
    const xp=(skill:string|undefined,base:number)=>{if (skill&&base>0) extra.push({k:'xp',actor:x.actor,base,skill,src:x.k});};
    switch (x.k) {
      case 'strike':case 'shot':case 'kill': {
        const weapon=('weapon' in x?x.weapon:undefined)??Object.values(forgeModule.read(v).gear)
          .find(g=>g.holder===x.actor&&g.slot==='weapon')?.base??String(v.arms?.weapon);
        xp(r.weapons.get(weapon)?.cls??'melee',x.k==='kill'?12*x.tier:x.k==='shot'?5:6);
        break;
      }
      case 'cast':xp('sorcery',10*x.tier);break;
      case 'plant':if (x.meta?.success!==false) xp('cartography',25);break;
      case 'trap':if (x.how==='defuse') xp('sleight',8+x.difficulty);break;
      case 'craft':xp(x.skill,(8+2*Number(x.meta?.level??0))*(x.amount??1));break;
      case 'job':xp(x.skill,12);break;
      case 'study':xp(x.skill,15);break;
      case 'trade':xp('trade',3);break;
      case 'perform':xp('performance',10);break;
      case 'gather':{
        const node=gatheringModule.read(v).nodes.find(n=>n.id===x.meta?.node);
        xp(x.skill,6+Number(x.meta?.darkAge??node?.darkAge??delveModule.read(v).active?.plan.darkAge??0));break;
      }
    }
  }
  return [...signals,...extra];
}
export function signalsOf(before:V2State,after:V2State,op:WorldOp,hooks:Hook[],ctx:DepthCtx,r:WorldRegistry=worldRegistry()):DepthSignal[] {
  const old=before as WorldState,s=after as WorldState,w=s.where;
  const out:DepthSignal[]=[], actor='pc';
  const city=ctx.city??w?.settlement??w?.city??'';
  const active=delveModule.read(s).active;
  for (const h of hooks) {
    const m=h.meta??{};
    if (Array.isArray(m.emit)) out.push(...m.emit as DepthSignal[]);
    const who=String(m.actor??actor);
    switch (h.kind) {
      case 'strike':case 'shot':out.push({k:h.kind,actor:who,target:String(m.target),damage:Number(m.damage),
        weapon:String(m.weapon??s.arms?.weapon),...(m.uid?{uid:String(m.uid)}:{})});break;
      case 'kill':out.push({k:'kill',actor:who,monster:String(m.monster),foe:String(m.foe),initial:!!m.initial,
        anomalies:m.anomalies as string[]??[],zone:String(m.zone??w.zone),tier:Number(m.tier??1)});break;
      case 'cast':out.push({k:'cast',actor:who,spell:String(m.id??op.spell),tier:Number(m.tier??op.tier??1)});break;
      case 'encounter':if(!active&&w.wild) out.push({k:'job',actor,meta:{zone:w.wild.regionId,initialIds:m.ids}});break;
      case 'round':{
        const actors=m.actors as string[]??['pc',...s.party.map(x=>x.id)];
        const gear=Object.values(forgeModule.read(s).gear);
        out.push({k:'round',actors,holders:Object.fromEntries(actors.map(id=>[id,gear.filter(x=>x.holder===id).map(x=>x.uid)]))});break;
      }
      case 'slept':out.push({k:'slept',actors:['pc',...s.party.map(x=>x.id)],quality:Number(m.quality??1),
        civic:!!(m.civic??w.civic),at:Number(m.at??ctx.tick),...(m.cook?{cook:String(m.cook)}:{})});break;
      case 'eat':out.push({k:'ate',actor:who,item:String(m.item??op.item??op.kind??'meal'),...(m.q!=null?{q:Number(m.q)}:{})});break;
      case 'loan':if (m.breach) out.push({k:'job',actor:who,meta:{breach:true}});break;
      case 'study':case 'job':case 'perform':case 'trade':
        if (!m.emit) out.push({k:h.kind,actor:who,meta:m,...(m.skill?{skill:String(m.skill)}:{})});
        break;
      case 'corrode':out.push({k:'corrode',amount:Number(m.amount)});break;
      case 'inquiry':if (m.crossed) out.push({k:'crime',city,kind:'monitor',seen:true});break;
      case 'theft':case 'assault':out.push({k:'crime',city,kind:h.kind,seen:m.seen!==false});break;
    }
  }
  if (op.op==='kill') out.push({k:'crime',city,kind:'kill',seen:true});
  if (op.op==='ticket'&&op.action!=='refund') out.push({k:'job',actor,meta:{journeyLeg:op.line}});
  if (op.op==='give'&&op.item) out.push({k:'deliver',item:String(op.item),to:String(op.who),city});
  if (op.op==='plant'||op.op==='unplant') out.push({k:op.op,actor,meta:{room:active?.room,zone:active?active.id+'.'+active.floor:w.wild?.stakeId??old.where.wild?.stakeId??w.zone,success:true}});
  if (op.op==='rest'&&ctx.tick-Number(before.tick)>=12&&!out.some(x=>x.k==='slept'))
    out.push({k:'slept',actors:[actor,...s.party.map(x=>x.id)],quality:w.civic?1:w.wild?.anchored?.5:.25,civic:w.civic,at:ctx.tick});
  if (old.pc?.hp.cur>0&&s.pc.hp.cur<=0&&!arenaModule.read(s).active) out.push({k:'job',actor,meta:{died:actor}});
  if (old.where&&w&&!out.some(x=>x.k==='zone')) {
    const loc=(p:typeof w)=>p.room??p.building??p.settlement??p.city??p.zone;
    if (old.where.wild&&!w.wild) out.push({k:'zone',from:old.where.wild.regionId,to:loc(w)});
    if (loc(old.where)!==loc(w)||old.where.zone!==w.zone||old.where.district!==w.district)
      out.push({k:'zone',from:loc(old.where),to:loc(w)});
    if (city&&city!==(old.where.settlement??old.where.city)) out.push({k:'job',actor,meta:{arrived:city}});
  }
  return practiced(out,s,r);
}

// 模块已收付封盏、本地币与物品。这里只处理共享账本的净差额。
function shared(s:WorldState,r:WorldRegistry,hooks:Hook[],ctx:DepthCtx) {
  const generated:Hook[]=[];
  const add=(n:number,d:unknown,max:number)=>Math.max(0,Math.min(max,n+Number(d??0)));
  for (const h of hooks) {
    const m=h.meta;
    if (!m) continue;
    const {hp,stamina,sanity,wounds}=s.pc;
    const trap=m.trapEffect as Record<string,number>|undefined;
    if (m.jugDelta) s.pack.jug.stored=add(s.pack.jug.stored,m.jugDelta,s.pack.jug.capacity);
    if (m.staminaDelta) stamina.cur=add(stamina.cur,m.staminaDelta,stamina.max);
    if (m.hpDelta||trap) hp.cur=add(hp.cur,Number(m.hpDelta??0)-(trap?.damage??0),hp.max);
    if (m.sanityDelta||m.sanityParty||trap) sanity.cur=add(sanity.cur,Number(m.sanityDelta??0)+Number(m.sanityParty??0)-(trap?.sanity??0),sanity.cap);
    if (trap?.stamina) stamina.cur=add(stamina.cur,trap.stamina,stamina.max);
    if (trap?.noise||trap?.root) {
      const combat=s.combat??={};
      combat.noise=Number(combat.noise??0)+(trap.noise??0);
      combat.root=Math.max(Number(combat.root??0),trap.root??0);
    }
    if (trap?.oil) s.pack.lamp.oilTicks=Math.max(0,s.pack.lamp.oilTicks-trap.oil);
    if (trap?.bleed) wounds.push({kind:'cut',part:'left_leg',grade:1,bleeding:true,treated:false});
    const treated=m.treatedWound as {index:number;actor:string;delta:number}|undefined;
    if (treated?.actor==='pc') {
      const wound=wounds[treated.index];
      if (wound&&wound.grade>1) wound.grade=(wound.grade-1) as typeof wound.grade;
      else if (wound) wounds.splice(treated.index,1);
    }
    if (m.bandage) s.needs={...s.needs,bandage:Number(m.bandage)};
    const meal=m.meal as {sanity?:number;stamina?:number}|undefined;
    for (const p of s.party) {
      const ally=p as typeof p & {sanity?:number;stamina?:number};
      const fed=p.id===m.actor;
      if (m.sanityParty||fed&&(m.actorSanityDelta||meal)) {
        ally.sanity=add(ally.sanity??100,Number(m.sanityParty??0)+(fed?Number(m.actorSanityDelta??meal?.sanity??0):0),100);
        p.band=ally.sanity<=0?'nightmare':ally.sanity<=15?'breaking':ally.sanity<=35?'danger':ally.sanity<=60?'shaken':'steady';
      }
      if (fed&&meal?.stamina) ally.stamina=add(ally.stamina??10,meal.stamina,10);
    }
    const rep=m.rep as {org:string;delta:number}|undefined;
    if (rep?.org) s.pc.rep[rep.org]=(s.pc.rep[rep.org]??0)+rep.delta;
    const store=m.storage as {property:string;item:string;delta:number}|undefined;
    if (store) {
      const items=facts(s).housing?.homes?.[store.property]?.storage;
      if (items) items[store.item]=(items[store.item]??0)+store.delta;
    }
    const exhibit=m.display as {item:string;uid?:string;remove:boolean}|undefined;
    if (exhibit) {
      const key=exhibit.uid??exhibit.item;
      const display=(s.onDisplay??={}) as Record<string,unknown>;
      if (exhibit.remove) {
        if (display[key]) {
          const row=display[key] as {gear?:ReturnType<typeof forgeModule.read>['gear'][string]; relic?:WorldState['pack']['relics'][number];weapon?:WorldState['pack']['weapons'][number]};
          if (row.gear) {const f=forgeModule.read(s);f.gear[key]=row.gear;s.forge=f;}
          if (row.weapon) s.pack.weapons.push(row.weapon);
          if (row.relic) s.pack.relics.push(row.relic);
          delete display[key];
        }
      } else if (exhibit.uid) {
        const f=forgeModule.read(s),gear=f.gear[key];
        if (gear) {
          display[key]={gear:{...gear,holder:null},weapon:s.pack.weapons.find(x=>x.uid===key)};
          delete f.gear[key];s.forge=f;
          s.pack.weapons=s.pack.weapons.filter(x=>x.uid!==key);
        }
      } else {
        display[key]={relic:s.pack.relics.find(x=>x.id===key)};
        s.pack.relics=s.pack.relics.filter(x=>x.id!==key);
      }
    }
    const equip=m.gear as {uid:string;holder:string}|undefined;
    if (equip) {
      const result=forgeModule.resolve(s,r,{op:'equip',...equip},ctx);
      if (result.verdict.ok) Object.assign(s,result.state);
    }
    if (m.liveMap) {
      const orgs=s.orgs??={};
      orgs.liveMap=[...new Set([...(orgs.liveMap as string[]??[]),...m.liveMap as string[]])];
    }
    if (m.commission&&typeof m.success==='boolean') {
      const order=commissionsModule.read(s).orders[String(m.commission)];
      if (m.success&&order?.family==='fam.retrieve') {
        // 找回任务的原物由交接点收走。供货、料理与递送已经在委托域扣除。
        const item=s.pack.items.find(x=>x.id===order.item&&x.n>0);
        if (item) {
          if (!--item.n) s.pack.items.splice(s.pack.items.indexOf(item),1);
          generated.push({id:h.id+'.returned',kind:'job',text:'归还失物，信誉 +3',must:false,meta:{returnedLost:true}});
        }
      }
      const works=s.orgs?.work as {id:string;order:string;org:string}[]|undefined;
      const w=works?.find(x=>x.id===m.commission);
      if (w) {
        works!.splice(works!.indexOf(w),1);
        if (m.success) completeGuildOrder(s,r,w);
      }
    }
    if (m.track) s.monsters={...s.monsters,tracks:m.track};
    if (m.mail) {
      const sent=Number(m.tick??ctx.tick),city=ctx.city??s.time.clockCity;
      const mail=((s.transport??={}).mail??=[]) as {id:string}[];
      const letter={id:h.id,from:city,to:city,sent,due:sent,returnAt:sent,path:[],words:h.text,
        recipient:'pc',address:s.pc.name,receipt:true,status:'received'};
      if (!mail.some(x=>x.id===letter.id)) mail.push(letter);
      s.salaryNotice={...m.mail as object,tick:sent};
    }
    if (m.hospital) s.hospitalVisit={building:m.hospital,costMul:m.costMul};
    if (m.arenaEnd&&s.combat) {
      // 斗坑败北止于倒地，不能把场中的伤亡写成永久死亡。
      hp.cur=Math.max(1,hp.cur);
      Object.assign(s.combat,{active:false,foes:[],friends:{},pursuit:[],allyHp:{}});
    }
    if (m.monitorDelta) monitor({s,r,op:{op:'monitor'},seed:ctx.seed,tick:ctx.tick,city:ctx.city??'',hooks:generated},'heir',Number(m.monitorDelta));
  }
  return generated;
}

function synchronize(s:WorldState,r:WorldRegistry) {
  s.depthVersion=1;
  const roster=retinueModule.read(s), members=roster.members;
  const team=partyIds(s,r),prior=s.party;
  const artByRole:Record<string,string>={vanguard:'knight',marksman:'hunter',lampbearer:'lamplighter',medic:'apothecary',scout:'ranger'};
  for (const m of Object.values(members)) {
    m.art??=prior.find(x=>x.id===m.id)?.art??s.present.find(x=>x.id===m.id)?.art??
      String(r.depth.hirelings?.get(m.id)?.art??artByRole[m.role]??'adventurer');
  }
  s.party=team.flatMap(id=>{
    const m=members[id],old=prior.find(x=>x.id===id);
    if (!m) return old?[old]:[];
    const art=m.art!;
    return [{...(old??{id,name:m.name,race:m.species??'race.human',mood:'同行',band:'steady' as const,expression:'neutral' as const}),art}];
  });
  if (s.where.wild||s.where.tags.includes('private_darkroom')) s.where.observed=s.party.length>0||s.present.length>0;
  const f=forgeModule.read(s);
  if (s.forge) {
    for (const m of Object.values(members)) m.gear={};
    for (const g of Object.values(f.gear)) if (g.holder&&members[g.holder]) members[g.holder]!.gear[g.slot]=g.uid;
    for (const slot of ['weapon','armor']) {
      const g=Object.values(f.gear).find(x=>x.slot===slot&&x.holder==='pc');
      if (g) (s.arms??={})[slot]=g.base;
      else if (s.arms&&Object.values(f.gear).some(x=>x.slot===slot&&x.base===s.arms?.[slot])) s.arms[slot]='none';
    }
  }
}
function depthContext(env:OpEnvironment) {
  return context(env.state.v2!,{tick:env.tick,rev:env.rev,seed:env.seed??String(env.state.seed??'soul'),confirmed:!!env.confirmed});
}
// resolve/advance 的 emit 与 loot 在外层取，observe 只取结果对象，防止同一奖品入账两次。
export function settleDepth(env:OpEnvironment,signals:DepthSignal[]):Hook[] {
  const r=env.registry,ctx=depthContext(env),events:Hook[]=[];
  let s=env.state.v2!,batch=signals;
  for (let round=0;round<2&&batch.length;round++) {
    const next:DepthSignal[]=[],facts=practiced(batch,s,r);
    for (const m of depthModules) {
      const result=m.observe(s,r,facts,ctx);
      s=result.state;
      const extra=shared(s as WorldState,r,result.hooks,ctx);
      events.push(...result.hooks,...extra);
      if (extra.length) next.push(...signalsOf(s,s,{op:'monitor'},extra,ctx,r));
      if (result.emit) next.push(...result.emit);
      if (result.loot) s=materialize(s,r,result.loot,ctx);
    }
    batch=next;
  }
  env.state.v2=s;
  synchronize(s as WorldState,r);
  return events;
}
export function finishDepth(env:OpEnvironment,before:V2State,op:WorldOp,hooks:Hook[],from:number) {
  const ctx=depthContext(env),r=env.registry,s=env.state.v2! as WorldState;
  // 未给 uid 的旧指令先由 S1 验证携带和部位，首次穿戴后才建立实例。
  if (op.op==='equip'&&!op.uid&&!op.armor&&s.arms?.weapon) {
    const f=forgeModule.read(s);
    const row=s.pack.weapons.find(w=>w.id===s.arms?.weapon&&(!w.uid||!f.gear[w.uid]?.holder||f.gear[w.uid]?.holder==='pc'));
    if (row) {
      let uid=row.uid??row.id;
      if (!row.uid) {
        const used=new Set([...Object.keys(f.gear),...s.pack.weapons.map(w=>w.uid)]);
        for (let i=1;used.has(uid);i++) uid=row.id+'.legacy.'+i;
      }
      const linked=forgeModule.resolve(s,r,{op:'equip',uid,holder:'pc'},ctx);
      if (linked.verdict.ok) {
        Object.assign(s,linked.state);
        hooks.push(...linked.hooks);
      }
    }
  }
  hooks.push(...shared(s,r,hooks,ctx));
  const loot=hooks.flatMap(h=>Array.isArray(h.meta?.loot)?h.meta.loot as LootSpec[]:[]);
  env.state.v2=materialize(s,r,loot,ctx);
  const facts=signalsOf(before,s,op,hooks,ctx,r);
  const offset=(r.cities.get(ctx.city??'')?.clockOffsetMin??0)/30;
  const active=delveModule.read(s).active;
  for (let i=from+1;i<=ctx.tick;i++) {
    if (s.where.wild||active) facts.push({k:'exposure',ticks:1,darkAge:active?.plan.darkAge??1,
      lamp:(active?.plan.anchored??s.where.wild?.anchored)?'anchored':s.pack.lamp.lit&&s.pack.lamp.oilTicks>=i-from?'lit':'dark',
      deepened:!!active?.deepened});
    const day=Math.floor((i+offset)/48);
    if (day>Math.floor((i-1+offset)/48)) facts.push({k:'day',day,tick:i});
  }
  hooks.push(...settleDepth(env,facts));
}
export function advanceDepth(env:OpEnvironment,events:Hook[],first:number) {
  const r=env.registry,ctx=depthContext(env);
  const generated=events.slice(first);
  if (generated.length) {
    const facts=signalsOf(env.state.v2!,env.state.v2!,{op:'clock'},generated,ctx,r);
    if (facts.length) events.push(...settleDepth(env,facts));
  }
  for (const mod of clocks) {
    const hooks:Hook[]=[];
    env.state.v2=mod.advance(env.state.v2!,r,ctx.tick,ctx.seed,hooks);
    if (!hooks.length) continue;
    finishDepth(env,env.state.v2!,{op:'clock'},hooks,ctx.tick);
    events.push(...hooks);
  }
  synchronize(env.state.v2 as WorldState,r);
}

function projections(v:V2State,r:WorldRegistry) {
  const pc={},time={},pack={},depth:Record<string,Record<string,unknown>>={};
  for (const mod of depthModules) {
    const part=mod.project(v,r);
    Object.assign(pc,part.pc);
    Object.assign(time,part.time);
    Object.assign(pack,part.pack);
    if (part.depth) depth[mod.key]=part.depth;
  }
  return {pc,time,pack,depth};
}
export function projectDepth(v:V2State,r:WorldRegistry):Partial<StatData> {
  const p=projections(v,r),summary=structuredClone(p.depth);
  const depth:Record<string,unknown>={...summary,commissions:summary.commissions?.active,retinue:summary.retinue?.members};
  // 只裁剪对话投影，完整账本和面板不受影响。为后续字段保留至少 496 字节。
  const budget=3600;
  const large=()=>Buffer.byteLength(JSON.stringify(depth))>budget;
  for (const list of [depth.commissions,depth.retinue,summary.enterprise?.staff,summary.standing?.bills,
    summary.gathering?.fossils,...Object.values(summary).flatMap(x=>Object.values(x))]) {
    if (!large()) break;
    if (!Array.isArray(list)||!list.length) continue;
    // 数百张委托也只扫描一次，按序移除最早的条目。
    let excess=Buffer.byteLength(JSON.stringify(depth))-budget,cut=0;
    while(cut<list.length&&excess>0) {
      excess-=Buffer.byteLength(JSON.stringify(list[cut])??'null')+Number(cut+1<list.length);
      cut++;
    }
    list.splice(0,cut);
  }
  for (const key of Object.keys(depth)) if (large()) delete depth[key];
  return {...p,depth} as Partial<StatData>;
}

export const edible=(id:string)=>id.startsWith('dish.')||['vial.purge','vial.cold','vial.heat'].includes(id);
type StakeQuote=(place:boolean)=>DepthPreview;
function localPreview(v:WorldState,r:WorldRegistry,o:WorldOp,stake?:StakeQuote):DepthPreview {
  const p:DepthPreview={ok:true,tier:1,needs:[],gain:[],cost:{}};
  const a=delveModule.read(v).active;
  if (o.op==='eat') {
    if (o.actor&&o.actor!=='pc'&&!v.party.some(m=>m.id===o.actor))
      p.needs.push({gate:'G5',what:'请从旅人和同行者中选择 1 位食用者',have:0,want:1}); // gate:G5
    const row=v.pack.items.find(x=>x.id===o.item&&x.n>0&&(o.q==null||x.q===o.q));
    if (row&&edible(row.id)) {
      const effects:Record<string,string>={hit:'命中',stamina:'体力上限',coldResist:'御寒',heatResist:'耐火',darkRelief:'永夜理智减损',bandage:'绷带效果'};
      const effect=dishEffect(r,row);
      p.cost={items:{[row.id]:1},ticks:1};
      p.gain.push((itemName(r,row.id))+' · 品质 '+effect.q+'，不增加饱腹',
        ...Object.entries({理智:effect.sanity,体力:effect.stamina,夜蚀:effect.corrode,持续段数:effect.ticks,...effect.mods})
          .filter(([,n])=>n).map(([k,n])=>(effects[k]??k)+' '+n));
    } else p.needs.push({gate:'G1',what:'请准备 1 份料理或可饮用的药剂',have:0,want:1}); // gate:G1
  } else if (o.op==='plant'||o.op==='unplant') {
    p.tier=2;
    const place=o.op==='plant';
    if (stake) Object.assign(p,stake(place));
    else if (!(v.where.wild||a)) p.needs.push({gate:'G2',what:'请到野地或秘境操作界灯',have:0,want:1}); // gate:G2
    p.gain.push(place?'固定本层，保留重访路线，读地基础熟练 +25':'收回界灯，离场后重新生成');
  } else if (o.op==='delve'&&o.action==='room'&&a?.plan.rooms.find(x=>x.id===a.room)?.links.includes(String(o.room))) {
    p.gain.push('前往 '+roomName(a.plan,String(o.room)));
  } else if (o.op==='delve'&&o.action==='chest'&&a?.plan.chests.some(c=>c.room===a.room&&c.id===o.chest)) {
    p.gain.push('开启本室宝箱，战利品收入行囊');
  } else p.needs.push({gate:'G5',what:'请从当前现场选择 1 个可用对象',have:0,want:1}); // gate:G5
  p.ok=!p.needs.length;
  return p;
}
export function depthPreview(v:WorldState,r:WorldRegistry,o:WorldOp,seed:string,stake?:StakeQuote) {
  const mod=depthOwner(o),ctx=context(v,{seed,rev:v.rev+1,tick:v.tick});
  const preview=mod&&!(o.op==='delve'&&['room','chest'].includes(String(o.action)))?
    mod.preview(v,r,depthOp(o),ctx):localPreview(v,r,o,stake);
  const {li,ticks,coins,items,stamina,sanity}=preview.cost;
  const jug=(preview as DepthPreview & {jug?:number}).jug;
  const needs=preview.needs.map(x=>{
    if (typeof x.have==='string'&&(x.gate==='G2'||x.gate==='G4'))
      return x.what+'，当前在'+x.have+(x.what.includes(String(x.want))?'':'，需到'+x.want);
    if (x.gate==='G1'&&typeof x.have==='number'&&typeof x.want==='number'&&!/现有|还差/.test(x.what))
      return x.what+'（现有 '+x.have+'，需要 '+x.want+'）';
    return x.what;
  });
  const cost=[li&&li+' 厘',jug&&'餐壶 '+jug+' 厘',ticks&&ticks+' 段',
    ...Object.entries({...coins,...items}).map(([id,n])=>itemName(r,id)+' ×'+n),
    stamina&&'体力 −'+stamina,sanity&&'理智 −'+sanity,preview.chance!=null?'成功率 '+Math.round(100*preview.chance)+'%':''].filter(Boolean).join('，');
  const detail=[...needs,cost,...preview.gain,preview.next,preview.tier===2?'需要确认':''].filter(Boolean).join('\n');
  return {preview,detail:detail||'即时生效'};
}
const panelsByModule:Record<string,string>={growth:'character',nightmark:'character',forge:'forge',cookery:'forge',
  delve:'delve',gathering:'delve',arena:'commissions',commissions:'commissions',retinue:'retinue',
  husbandry:'enterprise',standing:'enterprise',enterprise:'enterprise'};
export function depthView(v:WorldState,r:WorldRegistry,seed:string,stake?:StakeQuote) {
  const summary=projections(v,r).depth;
  const delve=delveModule.read(v),active=delve.active??null,city=v.where.settlement??v.where.city??'';
  const members=Object.values(retinueModule.read(v).members);
  const actors=Object.fromEntries(['pc',...members.map(x=>x.id)].map(id=>[id,actorData(v,r,id)]));
  const region=v.where.wild?.regionId??r.cities.get(city)?.regionId??'region.'+city;
  const sites=city||v.where.wild?spawnDelves(v,r,region,v.tick,seed).map(d=>({...d,name:siteName(d.name)})):[];
  const panels:Record<string,(MenuEntry&{module:string;detail:string;preview:DepthPreview})[]>=
    {character:[],forge:[],delve:[],commissions:[],enterprise:[],retinue:[]};
  const add=(module:string,entry:MenuEntry)=>panels[panelsByModule[module]!]!.push({...entry,module,...depthPreview(v,r,entry.op,seed,stake)});
  const boards=new Set<string>();
  if (v.where.zone!=='opening') {
    for (const m of depthModules) for (const entry of m.menu(v,r)) {
      if (entry.op.op==='commission'&&entry.op.action==='accept') boards.add(String(entry.op.org));
      add(m.key,entry);
    }
    for (const row of v.pack.items) if (edible(row.id)) add('cookery',{label:'食用 '+(itemName(r,row.id)),
      op:{op:'eat',item:row.id,...(row.q!=null?{q:row.q}:{})}});
    if (active||v.where.wild) {
      const fixed=active?.plan.anchored??v.where.wild?.anchored;
      add('delve',{label:fixed?'撤灯':'插灯',op:{op:fixed?'unplant':'plant'}});
    }
    if (active) {
      for (const room of active.plan.rooms.find(x=>x.id===active.room)?.links??[])
        add('delve',{label:'前往 '+roomName(active.plan,room),op:{op:'delve',action:'room',room}});
      for (const c of active.plan.chests.filter(x=>x.room===active.room))
        add('delve',{label:'打开宝箱',op:{op:'delve',action:'chest',chest:c.id}});
    }
  }
  const catalog=Object.fromEntries(Object.entries(r.depth).map(([k,b])=>[k,[...b.values()]]));
  const assets={enterprise:enterpriseModule.read(v),husbandry:husbandryModule.read(v),gathering:gatheringModule.read(v),
    standing:standingModule.read(v),arena:arenaModule.read(v),cookery:cookeryModule.read(v),nightmark:nightmarkModule.read(v),
    commissions:commissionsModule.read(v),delveBook:delve.book};
  const names:Record<string,string>={...facilityLabels};
  for (const row of [...r.cities.values(),...r.orgs.values()]) names[row.id]=row.name;
  for (const key of r.depth.skillGroups.keys()) names[key]=skillName(r,key);
  for (const id of [...Object.keys(facts(v).housing?.homes??{}),...Object.keys(assets.husbandry.plots)])
    names[id]=placeName(r,id,'地产');
  for (const row of v.pack.items) names[row.id]=itemName(r,row.id);
  for (const row of r.items.values()) if(row.id.startsWith('frag.')||row.id.startsWith('itm.ore.')) names[row.id]=row.name;
  for (const g of Object.values(forgeModule.read(v).gear)) names[g.base]=itemName(r,g.base);
  for (const w of v.pack.weapons) names[w.id]=itemName(r,w.id);
  const board=[...boards].flatMap(org=>boardFor(v,r,city,org,v.tick,seed)).map(c=>({...c,title:commissionTitle(v,c)}));
  return {names,avatar:avatarOf(v.pc.avatar),affinity:v.pc.affinity??actors.pc!.affinity,actors,panels,catalog,summary,
    gear:Object.values(forgeModule.read(v).gear),sites,active,board,members,assets};
}
