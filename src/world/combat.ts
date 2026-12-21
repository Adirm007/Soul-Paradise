import { stamina, outfit } from './expedition.ts';
import { helper, memberLabel, remember, rememberHere, rosterName, supportOf, type Member } from './company.ts';
import { watchEffect } from './watch.ts';
import { cycle } from '../initiative.ts';
import { add } from '../souls.ts';
import { benefit, find, safe, use, type Creature, type Foe, type Trouble } from './events.ts';
import { library, type Library } from './library.ts';
import type { State } from './simulation.ts';
import { board } from './space.ts';

export type Combat={type:'fight'; move:'enter'|'guard'|'pulse'|'leave'} |
  {type:'fight';move:'step';cell:number}|{type:'claim'};
const cells=Array.from({length:9},(_,i)=>i);
const row=(i:number)=>Math.floor(i/3);
const col=(i:number)=>i%3;
const distance=(a:number,b:number)=>Math.abs(row(a)-row(b))+Math.abs(col(a)-col(b));
const normal=(foe:Foe,kind:Creature)=>{
  const beat=foe.odd?.behavior==='repeat'?Math.floor(foe.beat/2):foe.beat;
  return beat%kind.moves.length;
};
const moveFor=(foe:Foe,kind:Creature)=>{
  const move=kind.moves[foe.plan?.move??normal(foe,kind)]!;
  return {...move,power:move.power+(foe.odd?.power??0)};
};

// 只在一次预告结束后重选。按地点和个体当时的事实匹配，资料顺序决定优先级。
// 预告做出后即使先撤离、移动、延迟一拍或改变光照，本次的招式和危险格也保留。
function plan(s:State,kit:Library,foe:Foe,kind:Creature,moved:boolean):NonNullable<Foe['plan']> {
  if (!foe.beat) return {move:normal(foe,kind)};
  if (foe.odd?.behavior==='repeat' && foe.beat%2 && foe.plan) return {...foe.plan};
  const close=distance(foe.position,foe.cell)<=1;
  const conditions:Record<string,boolean>={
    close,far:!close,hurt:foe.hp*2<=kind.hp+(foe.odd?.health??0),winded:s.stamina<2,
    moved,alone:!helper(s),lit:benefit(s,kit)==='light' || (s.troubles[s.at]?.glowUntil??0)>s.ticks ||
      (s.expedition.light[s.at+'/entry']??0)>s.ticks || !!watchEffect(s,s.at,'beacon'),
  };
  for(const r of kit.campaign.reactions) {
    if(r.id===foe.plan?.reaction || !r.when.every(c=>conditions[c])) continue;
    const i=kind.moves.findIndex(m=>m.shape===r.shape);
    if(i>=0) return {move:i,reaction:r.id};
  }
  return {move:normal(foe,kind)};
}

function aim(foe:Foe,kind:Creature) {
  const {position:p,cell}=foe;
  const {shape}=moveFor(foe,kind);
  foe.intent=cells.filter(i=>{
    if (i===cell) return false;
    if(foe.odd?.behavior==='mirror' && i===8-p) return true;
    switch(shape) {
      case 'column':return col(i)===col(p);
      case 'row':return row(i)===row(p);
      case 'diagonal':return Math.abs(row(i)-row(p))===Math.abs(col(i)-col(p));
      case 'near':return distance(i,cell)<=2;
      default:throw new Error('不支持的预告范围');
    }
  });
}
function next(foe:Foe,kind:Creature,ally:Member|undefined,delay=false) {
  const night=ally && ally.id===foe.aidBy?foe.aidGauge??0:0;
  const {order,gauge}=cycle({speed:kind.speed,gauge:{foe:foe.gauge,player:100,night}},!!ally,delay);
  return {acts:order.includes('foe'),remainder:gauge.foe,assist:order.includes('night'),aid:gauge.night,order};
}
export function previewFoe(s:State,kit:Library,t:Trouble) {
  if (!t.foe) return null;
  const f=t.foe,kind=find(kit.creatures,f.kind);
  const {tell,power}=moveFor(f,kind);
  const active=f.phase==='active';
  const ally=helper(s),turn=next(f,kind,ally);
  const aid=ally && supportOf(ally,kit),mark=watchEffect(s,s.at,'warning');
  const observer=mark && mark.subject===f.id?mark.worker:'';
  const warning=safe(t)?'':benefit(s,kit)==='signal'?'测距管':s.faith.warningUntil>s.ticks?'祈愿':
    observer?rosterName(s.company.members[observer]!)+'的报信':'';
  let warned='';
  if (active && warning) {
    const later={...f,beat:f.beat+1};
    later.plan=plan(s,kit,later,kind,false);
    warned=moveFor(later,kind).tell;
  }
  const reaction=active && f.plan?.reaction?find(kit.campaign.reactions,f.plan.reaction):null;
  const {plan:held,aidBy,...publicFoe}=f;
  return {...publicFoe,name:kind.name,art:kind.art,maxHp:kind.hp+(f.odd?.health??0),speed:kind.speed,
    aid:active && ally && turn.assist?rosterName(ally):'',order:active?turn.order:[],
    assistance:active && ally && aid?{id:ally.id,name:rosterName(ally),method:aid.name,detail:aid.note,
      gauge:ally.id===aidBy?f.aidGauge??0:0,cover:ally.id===aidBy?f.cover??0:0}:null,
    reaction:reaction?.note??'',warning, warned,
    board:active || f.remains?board(s.map.sites[s.at]!.space):[],
    acts:active && turn.acts,tell:active?tell:'',power:active?power:0,
    reachable:active && s.stamina?cells.filter(i=>i!==f.cell && distance(i,f.position)===1):[],
  };
}

type Response={reason:string}|{text:string;ended:boolean};
export type BattleSkill={type:'ability';text:string;damage:number;guard:number;delay:boolean};
export function combat(s:State,kit:Library,t:Trouble,a:Combat|{type:'use';id:string}|BattleSkill):Response {
  if (!t.foe) return {reason:'unavailable'};
  const f=t.foe, kind=find(kit.creatures,f.kind);
  const note=(fact:string)=>rememberHere(s,s.map.sites[s.at]!.name+' · '+(f.odd?.name??kind.name)+'。'+fact);
  if (a.type==='claim') {
    if (f.phase!=='won'||!f.remains) return {reason:'no_remains'};
    const gain=f.remains;
    s.jug=add(s.jug,gain);
    f.remains=0;
    note('旅人收起了地上的残魂。');
    return {text:'就地收回 '+gain+' 份残魂。',ended:false};
  }
  if (safe(t)) return {reason:'unavailable'};
  if (a.type==='fight' && a.move==='enter') {
    if (f.phase==='active') return {reason:'unchanged'};
    f.phase='active';
    if (!f.plan) {
      f.plan=plan(s,kit,f,kind,false);
      aim(f,kind);
    }
    note('旅人停下来与它对峙。');
    return {text:'停下脚步，留意'+kind.name+'的动向。',ended:false};
  }
  if (f.phase!=='active') return {reason:'not_engaged'};
  const report:string[]=[];
  let guard=0,power=0,delay=false;
  if (a.type==='ability') {
    report.push(a.text);
    guard=a.guard;power=a.damage;delay=a.delay;
  } else if (a.type==='use') {
    const impact=use(s,kit,a.id);
    if (!impact.text) return {reason:impact.reason!};
    report.push(impact.text);
    guard=impact.guard;
    if (safe(t)) {
      note('它平静下来了。');
      return {text:report.join(''),ended:true};
    }
  } else switch (a.move) {
    case 'leave':
      f.phase='withdrawn';
      delete f.cover;
      note('旅人拉开了距离。');
      return {text:'拉开距离，双方的伤势仍在。',ended:true};
    case 'step':
      if (!cells.includes(a.cell) || a.cell===f.cell || distance(f.position,a.cell)!==1) return {reason:'unreachable'};
      if (!s.stamina) return {reason:'tired'};
      s.stamina--;
      f.position=a.cell;
      report.push('移到第 '+(a.cell+1)+' 格。');
      break;
    case 'guard':
      guard=kit.opening.guard+(outfit(s,kit)?.guard??0);
      s.stamina=Math.min(stamina(s,kit),s.stamina+2);
      report.push('守住位置，调整呼吸。');
      break;
    case 'pulse':{
      if (s.stamina<2) return {reason:'tired'};
      s.stamina-=2;
      power=kit.opening.pulse+s.expedition.power+Number(distance(f.position,f.cell)<=1);
      report.push('魂力震荡。');
      break;
    }
    default:return {reason:'invalid_action'};
  }
  if (power) {
    if (f.odd?.behavior==='shelter' && f.hp>kind.hp && distance(f.position,f.cell)>1) {
      power=Math.max(1,power-2);
      report.push('外壳替它挡住了一部分冲击。');
    }
    f.hp=Math.max(0,f.hp-power);
    report.push(kind.name+'生命余 '+f.hp+'。');
    if (!f.hp) {
      f.phase='won';
      f.remains=kind.souls+(f.odd?2:0);
      s.expedition.victories++;
      note('它倒下了，原处留下了残魂。');
      report.push('脚下留下 '+f.remains+' 份残魂。');
      return {text:report.join(''),ended:true};
    }
  }
  const ally=helper(s);
  const {acts,remainder,aid,order}=next(f,kind,ally,delay);
  if (!ally || f.aidBy!==ally.id) delete f.cover;
  if (ally) f.aidBy=ally.id;
  else delete f.aidBy;
  f.aidGauge=aid;
  f.turns=(f.turns??0)+1;
  f.gauge=remainder;
  // 先后次序和预览使用同一速度条。后到的援护留给下一击，不追回伤害或叠满多次格挡。
  for (const who of order) {
    if (who==='night' && ally) {
      const aid=supportOf(ally,kit),before=s.stamina;
      f.cover=Math.max(f.cover??0,aid.guard);
      s.stamina=Math.min(stamina(s,kit),s.stamina+aid.stamina);
      const saved=s.stamina-before;
      report.push(memberLabel(ally,s)+'援护'+(f.cover?'，待用格挡 '+f.cover:'')+(saved?'，恢复 '+saved+' 点体力':'')+'。');
      remember(ally,s.ticks,'在'+s.map.sites[s.at]!.name+'遇到'+kind.name+'，负责援护。'+aid.name+'。');
    }
    if(who!=='foe') continue;
    const power=moveFor(f,kind).power;
    const targeted=f.intent.includes(f.position),hidden=s.faith.veil && targeted;
    const loss=!hidden && targeted?Math.max(0,power-guard-(f.cover??0)):0;
    if(targeted && !hidden) delete f.cover;
    if(hidden){s.faith.veil=false;report.push('眼睑合拢，对方看漏了这一拍。');}
    s.hp=Math.max(0,s.hp-loss);
    report.push(!loss?'这一拍没有受伤。':'生命减少 '+loss+'。');
    f.beat++;
    if (!s.hp) { f.phase='withdrawn';delete f.cover;report.push('你倒下了。');note('旅人在交手时倒下了。');break; }
  }
  if (acts) {
    f.plan=plan(s,kit,f,kind,a.type==='fight' && a.move==='step');
    aim(f,kind);
  } else report.push(kind.name+'还在蓄力。');
  return {text:report.join(''),ended:!s.hp};
}

import { navigation, position as spatialKey, type Space } from './space.ts';
import type { WorldRegistry, V2State, StatData, Monster, Weapon, WorldOp, LightLevel } from './contracts.ts';
import { arg, amount, demand, draw, domain, sample, gear, give, take, hit, emit, traits, mod, mind, skill, fieldState,
  emptyBoard, tagged, blessing, type FieldTurn, type Cell, type Threat } from './races.ts';
import { aboard, anomaly, biome, casualties, collapse, distort, encounterPool, kingAction, monsterEffect, respondMask, shipBattle } from './events.ts';
import { castAction } from './magic.ts';
import { relicAction } from './relics.ts';
import { resolveDevotion } from './devotion.ts';

import { actorData } from './growth.ts';
import { forgeModule, gearStats, versus } from './forge.ts';
import { chooseAct, situationOf, tacticSeed, retinueModule } from './retinue.ts';
import { arenaModule } from './arena.ts';
import { delveModule } from './delve.ts';
import { commissionsModule } from './commissions.ts';
import { makeAnomalous, anomalyEffects } from './anomaly.ts';
import { depthMods } from './depth-bus.ts';
import { vialHit, vialEffect } from './cookery.ts';
export const tacticalRadius=4;
// 以落脚格为圆心，只保留导航图确实联通的边，楼梯和上下层同平面坐标不会合并。
export function tacticalScene(space:Space,radius=tacticalRadius,ambient:LightLevel='pitch'):Cell[]{
  const tiles=navigation(space),key=spatialKey(space.foot);
  if(!tiles?.has(key))return [];
  const ids=new Map([[key,0]]);
  for(const [id] of ids)for(const next of tiles.get(id)!.exits){
    const p=tiles.get(next)!;
    if(!ids.has(next)&&Math.max(Math.abs(p.x-space.foot.x),Math.abs(p.z-space.foot.z),Math.abs(p.y-space.foot.y))<=radius)
      ids.set(next,ids.size);
  }
  return [...ids].map(([key,id])=>{
    const p=tiles.get(key)!;
    return {id,key,x:p.x,y:p.y,z:p.z,light:ambient,edge:false,bridge:!p.deck,links:p.exits.filter(k=>ids.has(k)).map(k=>ids.get(k)!)};
  });
}
// 无三维现场的酒馆文字战使用开放地形，现场一旦给定就不补虚格。
function openGround():Cell[]{
  const n=2*tacticalRadius+1;
  return Array.from({length:n*n},(_,id)=>{
    const x=id%n,z=Math.floor(id/n);
    return {id,x,y:0,z,light:'pitch',edge:false,links:[x>0?id-1:-1,x<n-1?id+1:-1,id+n,id-n].filter(i=>i>=0&&i<n*n)};
  });
}
const dist=(a:Cell,b:Cell)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z),Math.abs(a.y-b.y));
const get=(t:FieldTurn,id:number)=>t.s.combat.board.find(c=>c.id===id)!;
const player=(t:FieldTurn)=>get(t,t.s.combat.position);
const spec=(t:FieldTurn,x:Threat)=>t.r.monsters.get(x.kind)!;
function refreshGrid(t:FieldTurn){
  const {s}=t,f=s.combat,l=s.pack.lamp;
  const lights:Cell[]=[];
  if(l.lit&&l.oilTicks>0)lights.push(player(t));
  if(f.torch>0&&get(t,f.throwAt))lights.push(get(t,f.throwAt));
  const radius=f.raised?3:l.oilTicks<3?1:2;
  for(const c of f.board){
    const d=Math.min(...lights.map(p=>dist(c,p)));
    const source=s.monsters.scene.find(x=>x.id===c.id);
    const daylight=(s.where.civic||s.where.tags.includes('ambient_light'))&&!s.where.tags.includes('lamp_only');
    const ambient=daylight?s.where.lit:source?.light??(d<=radius+1?'dark':'pitch');
    c.light=d<radius||ambient==='bright'?'bright':d===radius?'dim':ambient;
    if ((f.dimUntil?.[c.id]??-1)>=f.round) c.light='dim';
    c.edge=c.light==='dim';
  }
  for(const c of f.board)if(c.light==='dark')c.edge=c.links.some(id=>get(t,id)?.light==='bright');
}
function free(t:FieldTurn,c:Cell){
  const f=t.s.combat;
  return c.id!==f.position&&!f.foes.some(x=>x.cell===c.id)&&!Object.values(f.friends).includes(c.id)&&!f.blocked.includes(c.id);
}
function telegraph(t:FieldTurn,x:Threat){
  const f=t.s.combat,m=spec(t,x),p=player(t),at=get(t,x.cell);
  let index=(x.odd==='repeat'?Math.floor(x.beat/2):x.beat)%m.moves.length;
  // 沿用原有应变条件与预告锁定。只在前一招结算后按新的距离、光照、伤势改招。
  if(x.beat>0&&m.moves.length>1&&!m.personalOnly&&x.beat%3===2){
    const close=dist(p,at)<=1;
    const conditions:Record<string,boolean>={close,far:!close,hurt:x.hp*2<=m.hp,winded:t.s.pc.stamina.cur<2,
      moved:t.op.op==='step',alone:!t.s.party?.length,lit:p.light==='bright'};
    const reaction=library.campaign.reactions.find(row=>row.when.every(k=>conditions[k])&&
      m.moves.some((v,i)=>i!==x.move&&v.shape===row.shape));
    if(reaction)index=m.moves.findIndex((v,i)=>i!==x.move&&v.shape===reaction.shape);
  }
  if(m.signature==='extinguish_lamp'){
    const wanted=t.s.pack.lamp.lit?'extinguish':'dive';
    const selected=m.moves.findIndex(v=>v.effect===wanted);
    if(selected>=0)index=selected;
  }
  if(x.odd==='repeat'&&x.beat%2)return;
  x.move=index;
  const move=m.moves[index]!;
  const aim=f.lure>=0&&(m.senses.includes('sound')||m.senses.includes('vibration'))?get(t,f.lure)??p:p;
  const line=move.effect==='charge'?at:aim;
  x.intent=f.board.filter(c=>{
    if(m.personalOnly)return c.id===p.id;
    if(m.signature==='charge_furrow'&&move.effect==='charge')return c.x===at.x;
    if(f.lure>=0&&m.senses.includes('sound')&&move.effect==='sound_track')return c.z===aim.z&&Math.abs(c.x-aim.x)<=2;
    if(x.odd==='mirror'&&c.x+p.x===2*at.x&&c.z+p.z===2*at.z)return true;
    if(move.shape==='near')return dist(at,c)<=1;
    if(move.shape==='row')return c.z===line.z;
    if(move.shape==='column')return c.x===line.x;
    return Math.abs(c.x-line.x)===Math.abs(c.z-line.z);
  }).map(c=>c.id);
}
type Encounter={id:string;anomalies:string[];hpMul:number;initial:boolean};
function spawn(t:FieldTurn,m:Monster,pursuit=false,plan?:Encounter){
  const {s}=t,f=s.combat;
  const valid=f.board.filter(c=>free(t,c)&&(!pursuit||!['dim','bright'].includes(c.light)));
  const edge=valid.filter(c=>c.edge);
  const pool=m.signature==='edge_stalk'&&edge.length?edge:valid.filter(c=>c.light!=='bright');
  const n=f.serial++;
  const at=m.personalOnly?player(t):sample(t,pool.length?pool:valid,'arrival/'+n);
  const x:Threat={id:'foe.r'+s.rev+'.n'+n+'.t'+f.round+'.k'+f.history.length,kind:m.id,hp:m.hp,cell:at.id,gauge:0,beat:0,move:0,intent:[],stun:0,slow:0,weak:0,bleed:0};
  if(m.personalOnly)x.owner='pc';
  x.initial=plan?.initial??(!pursuit&&!f.round);
  if (plan) {
    const variant=makeAnomalous(t.r,m,plan.id,plan.anomalies);
    Object.assign(x,{id:plan.id,name:variant.name,anomalies:variant.anomalies,tags:variant.tags,hp:Math.ceil(m.hp*plan.hpMul)});
    if (variant.tags.length) emit(t,'anomaly',variant.name+' · '+variant.effects.join('，'),{foe:x.id});
  } else anomaly(t,m,x);
  x.maxHp=x.hp;
  if(m.signature==='gravity_snow'){s.where.tags.push('reverse_snow');emit(t,'omen','雪从木板缝里升起，钢索正把声音传向远处。');}
  if(m.signature==='rail_vibration'&&f.trainMoving)x.gauge=80;
  if(m.signature==='bridge_bearing')emit(t,'warning','杯中水面正在倾斜。杀死或惊走支撑桥面的东西会切断退路。');
  if(mod(t,'hearing'))x.stun++;
  f.foes.push(x);telegraph(t,x);
}
export function forceThreats(t:FieldTurn){
  const {s,r}=t,f=s.combat;
  if(!f.active||!f.board.length||arenaModule.read(s).active)return;
  if(s.monsters.nightmare.pc!==undefined&&!f.foes.some(x=>x.owner==='pc')){
    const nightmare=[...r.monsters.values()].find(x=>x.personalOnly&&!x.retired);
    if(nightmare)spawn(t,nightmare);
  }
  for(const id of s.monsters.forced.splice(0)){
    const m=r.monsters.get(id);
    if(!m||m.retired)continue;
    if(!f.board.some(c=>free(t,c)))s.monsters.forced.push(id);
    else spawn(t,m);
  }
}
function engage(t:FieldTurn){
  const {s,r,op}=t;
  demand(!s.combat.active,'已经身在战斗。');
  const bout=arenaModule.read(s).active,a=delveModule.read(s).active;
  const site=bout?.id??(a?a.id+'.'+a.floor:s.where.zone);
  const id=arg(op.monster??op.target??op.kind??op.id);
  if(!bout&&!a&&(r.nightKings.has(id)||s.nightKings.active!=='none'&&s.monsters.nightmare.pc===undefined&&!s.monsters.forced.length)){kingAction({...t,op:{op:'challenge',king:id&&r.nightKings.has(id)?id:s.nightKings.active}});return;}
  if(s.combat.site===site&&(s.combat.foes.length||s.combat.pursuit.length)){
    s.combat.active=true;refreshGrid(t);return;
  }
  const carry=s.combat;
  if(carry.board.length&&carry.site!==site)s.monsters.sites['site/'+carry.site]=carry;
  const saved=s.monsters.sites['site/'+site];
  if(saved&&(saved.foes.length||saved.pursuit.length)){
    s.combat=saved;delete s.monsters.sites['site/'+site];s.combat.active=true;refreshGrid(t);return;
  }
  const f=s.combat=emptyBoard();
  delete s.monsters.sites['site/'+site];
  f.active=true;f.site=site;f.delayOil=carry.delayOil;f.hideName=carry.hideName;f.mute=carry.mute;
  f.guard=carry.guard;f.teamGuard=carry.teamGuard;f.revealed=carry.revealed;f.skip=carry.skip;f.noise=carry.noise;
  f.serial=carry.serial;
  f.remains=(saved??(carry.site===site?carry:null))?.remains??0;
  f.board=s.monsters.scene.length?structuredClone(s.monsters.scene):openGround();
  f.position=s.monsters.scene.length?f.board[0]!.id:Math.floor(f.board.length/2);
  if(s.monsters.closedRoutes.includes(site))f.blocked.push(...f.board.filter(x=>x.bridge).map(x=>x.id));
  refreshGrid(t);
  if (bout) {
    if (bout.line==='ward') {f.friends[bout.member]=f.position;f.allyHp[bout.member]=20;}
    spawn(t,r.monsters.get(bout.monster)!,false,{id:bout.foe,anomalies:[],initial:true,hpMul:1});
    const foe=f.foes[0]!;
    foe.cell=player(t).links[0]!;
    telegraph(t,foe);
    emit(t,'encounter','斗坑单挑 · '+foe.name,{ids:[foe.id],actor:bout.member});
    return;
  }
  const escorts=Object.values(retinueModule.read(s).members).filter(m=>m.temp&&m.temp.hp>0);
  for(const friend of [...s.party??[],...escorts]){
    const place=f.board.find(c=>player(t).links.includes(c.id)&&free(t,c))??f.board.find(c=>free(t,c));
    if(place){f.friends[friend.id]=place.id;f.allyHp[friend.id]=carry.allyHp[friend.id]??20;}
  }
  if (a) {
    const group=a.plan.foes.filter(x=>x.room===a.room);
    const foes=group.length?group:a.plan.foes;
    demand(foes.length,'本层初始敌人已清空，请前往下一层。'); // gate:G8
    for (const x of foes) spawn(t,r.monsters.get(x.monster)!,false,x);
    emit(t,'encounter',f.foes.map(x=>x.name).join('、'),{ids:f.foes.map(x=>x.id)});
    return;
  }
  const marks=Object.values(commissionsModule.read(s).orders).filter(c=>!c.progress&&c.settledAt==null&&c.foe&&c.monster&&c.zone===s.where.wild?.regionId);
  if (marks.length) {
    const c=marks.find(c=>c.foe===id||c.monster===id)??marks[0]!;
    spawn(t,r.monsters.get(c.monster!)!,false,{id:c.foe!,initial:true,anomalies:c.anomalies??[],hpMul:1});
    emit(t,'encounter',c.title,{ids:[c.foe]});
    return;
  }
  const forced=s.monsters.forced.splice(0),pool=encounterPool(t);
  const nightmare=[...r.monsters.values()].find(x=>x.personalOnly&&!x.retired);
  if(s.monsters.nightmare.pc!==undefined&&nightmare)forced.push(nightmare.id);
  const wanted=Array.isArray(op.enemies)?op.enemies.map(arg):id?[id]:[];
  const {booking}=aboard(t);
  if(booking?.monster&&!s.monsters.passages.includes(booking.id)&&r.monsters.has(booking.monster)){
    forced.push(booking.monster);s.monsters.passages.push(booking.id);
  }
  const ids=forced.length?forced:wanted;
  demand(!s.where.civic||forced.length||s.where.tags.includes('infiltration'),'运转中的聚落不会自然生怪。');
  const city=r.regions.get(s.where.wild?.regionId??'')?.nearestCityId;
  const surge=delveModule.read(s).events[city??'']?.effects.wildFoes??0;
  const count=ids.length||Math.min(Math.min(4,biome(t)?.dangerTier??2)+surge,f.board.filter(c=>free(t,c)).length);
  demand(count>0&&count<=f.board.length,'附近没有可交锋的位置。');
  for(let i=0;i<count;i++){
    const m=ids[i]?r.monsters.get(ids[i]!):sample(t,pool,'species/'+i);
    demand(m&&!m.retired&&(!m.personalOnly||s.monsters.nightmare.pc!==undefined)&&(!m.habitat.includes('ship')||shipBattle(t)),'这个对象不在当前现场。');
    spawn(t,m);
  }
  emit(t,'encounter',f.foes.map(x=>{const m=spec(t,x);return m.name+'。'+m.moves[x.move]!.tell;}).join(' '),{ids:f.foes.map(x=>x.id)});
}
function pursuit(t:FieldTurn){
  const f=t.s.combat,pool=encounterPool(t);
  if(!t.s.where.civic&&f.noise>=2&&pool.length){
    const count=Math.max(1,f.noise-2-mod(t,'scentVeil'));
    for(let i=0;i<count;i++)f.pursuit.push({round:f.round+1+i+Math.max(0,4-f.noise),kind:sample(t,pool,'noise/'+i).id});
    emit(t,'pursuit','响声越过光圈。黑暗里传来几阵由远及近的脚步。',{noise:f.noise,count,arrival:f.pursuit.at(-1)!.round});
  }
  f.noise=0;
  for(const wave of [...f.pursuit]){
    if(wave.round>f.round||!f.board.some(x=>free(t,x)&&['pitch','dark'].includes(x.light)))continue;
    spawn(t,t.r.monsters.get(wave.kind)!,true);
    f.pursuit.splice(f.pursuit.indexOf(wave),1);emit(t,'arrival','追兵从灯火外侧赶到。',{kind:wave.kind});
  }
}
function enemyTurn(t:FieldTurn,x:Threat){
  const {s}=t,f=s.combat,m=spec(t,x),p=player(t),at=get(t,x.cell),move=m.moves[x.move]!;
  const bout=arenaModule.read(s).active;
  if (bout?.line==='ward') {
    const ally=bout.member;
    f.allyHp[ally]=Math.max(0,f.allyHp[ally]!-Math.max(0,move.power-f.teamGuard-(equipped(t,ally,'armor')?.stats.guard??0)));
    x.beat++;telegraph(t,x);return;
  }
  if(x.stun>0){x.stun--;return;}
  if(m.signature==='rail_vibration'&&!f.trainMoving&&f.lure<0)return;
  if(m.personalOnly){x.cell=p.id;x.intent=[p.id];}
  if(m.signature==='edge_stalk'&&!at.edge){
    const border=f.board.filter(y=>y.edge&&free(t,y)).sort((a,b)=>dist(a,at)-dist(b,at))[0];
    if(border){x.cell=border.id;telegraph(t,x);}
    return;
  }
  const edge=m.signature==='edge_stalk',hidden=f.hideName>0&&(m.signature==='mimic_ally'||x.mask);
  const missed=s.relics.stitched&&s.pack.lamp.lit&&dist(p,at)>2&&!m.personalOnly&&draw(t,'miss/'+x.id)<.8;
  const isolated=Object.values(f.friends).every(id=>dist(get(t,id),p)>1);
  if(!missed&&!hidden&&(!edge||p.light!=='bright'&&(isolated||s.pack.lamp.oilTicks<=3))){
    const landed=x.intent.includes(p.id);
    monsterEffect(t,x,m,move,landed,p);
    if(landed){
      const fx=anomalyEffects(t.r,x.anomalies??[],'hit');
      s.pack.lamp.oilTicks=Math.max(0,s.pack.lamp.oilTicks-fx.oil);
      if(fx.corrode)emit(t,'corrode','夜蚀 +'+fx.corrode,{amount:fx.corrode});
      const raw=move.power+Number(!!x.odd)+(move.effect==='dive'&&!s.pack.lamp.lit?3:0);
      const armor=gear(t),guard=(m.personalOnly?0:f.guard+f.teamGuard+(equipped(t,'pc','armor')?.stats.guard??armor?.guard??0)+Number(!!armor?.traits.includes('resist:'+move.wound)));
      hit(t,Math.max(0,raw-guard),move.wound,move.wound==='fracture'?'right_leg':'torso');
      if(!m.personalOnly&&f.stance==='counter'&&dist(p,at)<=1)x.hp-=3;
    }
    if(!m.personalOnly)for(const [id,index] of Object.entries(f.friends)){
      if(!x.intent.includes(index))continue;
      const loss=Math.max(0,move.power-f.teamGuard-(equipped(t,id,'armor')?.stats.guard??0));
      if(f.protect===id)hit(t,Math.max(0,loss-f.guard),move.wound,'left_arm');
      else f.allyHp[id]=Math.max(0,(f.allyHp[id]??20)-loss);
    }
  }
  if(!m.personalOnly&&!missed&&m.signature!=='bridge_bearing'&&!(m.signature==='rail_vibration'&&!f.trainMoving)){ 
    const target=m.senses.includes('sound')&&f.lure>=0?get(t,f.lure)??p:p;
    const path=f.board.filter(c=>free(t,c)&&(!edge||c.edge)&&(x.odd==='blink'?c.light!=='bright':at.links.includes(c.id)))
      .sort((a,b)=>dist(a,target)-dist(b,target));
    if(path[0]&&(edge||dist(p,at)>1||x.odd==='blink')){
      x.cell=path[0].id;f.noise+=anomalyEffects(t.r,x.anomalies??[],'move').noise;
    }
  }
  if(x.bleed>0){x.hp-=2;x.bleed--;}
  x.beat++;telegraph(t,x);
}
function turns(t:FieldTurn,n:number){
  const {s}=t,f=s.combat;
  for(let step=0;step<n&&s.pc.hp.cur&&f.active;step++){
    f.round++;refreshGrid(t);casualties(t);forceThreats(t);
    const bout=arenaModule.read(s).active;
    emit(t,'round','交锋第 '+f.round+' 回合',{actors:bout?[bout.member]:['pc',...Object.keys(f.friends)]});
    for (const id of Object.keys(f.friends)) if ((f.allyHp[id]??0)>0) companionTurn(t,id);
    casualties(t);
    for(const x of [...f.foes]) {
      const fx=anomalyEffects(t.r,x.anomalies??[],'round',{round:f.round});
      if (fx.sanity) emit(t,'anomaly','异变影响全队理智 '+fx.sanity,{sanityParty:fx.sanity});
      if (fx.summon&&f.board.some(c=>free(t,c))) {
        const m=[...t.r.monsters.values()].find(m=>m.tier===1&&!m.personalOnly&&!m.retired);
        if (m) spawn(t,m);
      }
    }
    const aid=!bout&&Object.values(f.allyHp).some(n=>n>0);
    const broken=s.pc.wounds.some(x=>x.kind==='fracture');
    const order:{x:Threat,when:number}[]=[];
    for(const x of f.foes){
      const m=spec(t,x),speed=Math.max(1,m.speed-x.slow+(broken?2:0));
      const a=cycle({speed,gauge:{player:100,night:0,foe:x.gauge}},false);
      const count=a.order.filter(y=>y==='foe').length;
      for(let i=0;i<count;i++)order.push({x,when:(100*(i+1)-x.gauge)/speed});
      x.gauge=a.gauge.foe;
    }
    const assist=cycle({speed:0,gauge:{player:100,night:f.aidGauge,foe:0}},aid);
    let when=assist.order.includes('night')?(100-f.aidGauge)/7:Infinity;
    f.aidGauge=assist.gauge.night;
    for(const turn of order.sort((a,b)=>a.when-b.when)){
      if(when<=turn.when){f.teamGuard+=2+mod(t,'formation');when=Infinity;}
      if(s.pc.hp.cur>0&&turn.x.hp>0)enemyTurn(t,turn.x);
    }
    f.guard=0;f.teamGuard=Number.isFinite(when)?2:0;f.protect='none';
    f.torch=Math.max(0,f.torch-1);f.root=Math.max(0,f.root-1);f.hideName=Math.max(0,f.hideName-1);f.revealed=Math.max(0,f.revealed-1);
    if(f.round%4===0)s.sanity.tick++;
    if(f.lure>=0&&f.foes.some(x=>spec(t,x).senses.includes('sound')&&dist(get(t,x.cell),get(t,f.lure)??player(t))<=1))f.lure=-1;
    casualties(t);if(!bout)pursuit(t);
    f.active=s.pc.hp.cur>0&&(f.foes.length>0||f.pursuit.length>0);
    if(!f.active&&s.pc.hp.cur>0&&f.round%4)s.sanity.tick++;
  }
}

function weapon(t:FieldTurn){
  const {s,r,op}=t;
  const gear=forgeModule.read(s).gear;
  const available=s.pack.weapons.filter(x=>!x.uid||!gear[x.uid]?.holder||gear[x.uid]?.holder==='pc');
  const id=arg(op.weapon)||(s.arms.weapon!=='none'?s.arms.weapon:available[0]?.id);
  const w=id&&r.weapons.get(id);
  demand(w&&!w.retired&&(available.some(x=>x.id===id)||s.pack.items.some(x=>x.id===id&&x.n>0)),'需要携带这件武器。');
  demand(!w.mountedOnly||shipBattle(t),'这件武装只能装在船上。');
  s.arms.weapon=w.id;return w;
}
function gunData(t:FieldTurn,w:Weapon){
  const uid=equipped(t,'pc','weapon',w.id)?.g.uid;
  const gear=forgeModule.read(t.s).gear;
  const gun=t.s.pack.weapons.find(x=>uid?x.uid===uid:x.id===w.id&&(!x.uid||!gear[x.uid]?.holder)),spec=w.firearm;
  demand(gun&&spec,'需要可装填的枪械。');
  const key=gun.uid??gun.id;
  if(t.s.arms.rounds[key]?.length!==gun.loaded)t.s.arms.rounds[key]=Array.from({length:gun.loaded},()=>spec.ammo[0]!);
  const rounds=t.s.arms.rounds[key]!;
  return {gun,spec,rounds};
}
function reload(t:FieldTurn){
  const {s,r,op}=t,w=weapon(t),{gun,spec,rounds}=gunData(t,w);
  const have=(id:string)=>s.pack.items.some(x=>x.id===id&&x.n>0)||(gun.ammo[id]??0)>0;
  const id=arg(op.ammo)||spec.ammo.find(have);
  demand(id&&spec.ammo.includes(id)&&r.ammo.has(id),'需要匹配口径的弹药。');
  const n=amount(op.n??1);
  demand(gun.loaded+n<=spec.capacity,'弹仓没有足够的空位。');
  for(let i=0;i<n;i++){
    if(s.pack.items.some(x=>x.id===id&&x.n>0))take(s,id);
    else {demand(gun.ammo[id]!>0,'备弹不足。');gun.ammo[id]!--;}
    gun.loaded++;rounds.push(id);
  }
  const time=spec.reloadTicksPerRound*n*(equipped(t,'pc','weapon',w.id)?.stats.reloadMul??mod(t,'reloadMul',1));
  if(!s.combat.active){
    s.arms.reload+=time;const whole=Math.floor(s.arms.reload+1e-9);s.sanity.tick+=whole;s.arms.reload=Math.max(0,s.arms.reload-whole);
  }
  emit(t,'reload',w.name+'装进 '+n+' 发。每发装填都给敌人留出了空隙。',{ammo:id,n,time});
  return Math.max(n,Math.ceil(time*3));
}
// 射程按最大轴距计，遮挡按两格中心的三维直线判定。实际路网通常是四邻，
// 正好穿过格角时允许从任一相接的侧格通过，不能穿过两个封死的角或绕道越墙。
export function attackLine(f:ReturnType<typeof emptyBoard>,x:Threat,w:Weapon|undefined){
  const cells=new Map(f.board.map(a=>[a.id,a]));
  const from=cells.get(f.position),to=cells.get(x.cell);
  if(!from||!to||!w)return null;
  const distance=dist(from,to),aimed=f.aim===x.id;
  const bonus=w.firearm?1+Number(w.traits.includes('scope')):0;
  const reach=w.reach+(aimed?bonus:0);
  const crosses=(a:Cell)=>{
    let enter=0,exit=1;
    for(const axis of ['x','y','z'] as const){
      const delta=to[axis]-from[axis],offset=a[axis]-from[axis];
      if(!delta){if(Math.abs(offset)>.5)return false;continue;}
      const center=offset/delta,half=.5/Math.abs(delta);
      enter=Math.max(enter,center-half);
      exit=Math.min(exit,center+half);
      if(enter>exit+1e-9)return false;
    }
    return true;
  };
  const seen=new Set([from]);
  for(const c of seen){
    if(c===to)break;
    for(const id of c.links){
      const a=cells.get(id);
      if(a&&!seen.has(a)&&!f.blocked.includes(id)&&crosses(a))seen.add(a);
    }
  }
  return {distance,reach,aimReach:w.reach+bonus,clear:seen.has(to),aimed};
}
function attack(t:FieldTurn,action:string){
  const {s,r}=t,f=s.combat;
  const x=f.foes.find(e=>!t.op.target||t.op.target===e.id||t.op.target===e.kind);
  demand(x&&!x.owner,'找不到可以击中的实体。梦魇需要靠恢复理智驱散。');
  const w=weapon(t),shot=!!w.firearm,heavy=action==='heavy';
  demand(!heavy||!shot,'重击需要近战武器。');
  demand(!['shoot','fire'].includes(action)||shot,'需要火器。');
  const line=attackLine(f,x,w);
  demand(line,'目标不在战场内。');
  const p=player(t),c=get(t,x.cell);
  const {distance,reach,aimed}=line;
  demand(distance<=reach,'目标超出武器可及范围。');
  if(distance>1)demand(s.magic.blindUntil<=t.tick,'失明时无法远射。');
  demand(line.clear,'墙体或断口阻隔了攻击线。');
  const cost=Math.max(1,(heavy?4:2)+Number(w.traits.includes('heavy'))-Math.min(mod(t,'heavy'),Number(w.traits.includes('heavy'))*2)-Number(w.traits.includes('quick')));
  demand(s.pc.stamina.cur>=cost,'体力不足，先守住架势。');
  s.pc.stamina.cur-=cost;
  const effects=[...w.traits];
  const equippedWeapon=equipped(t,'pc','weapon',w.id),st=equippedWeapon?.stats;
  const dmg=st?.dmg??w.damage;
  let damage=dmg[0]+Math.floor(draw(t,'attack')*(1+dmg[1]-dmg[0]));
  if (!st&&(shot||w.cls==='bow')) damage+=mod(t,'aimDmg');
  if (st) damage+=versus(st.vs,spec(t,x).tier,[...x.tags??[],...spec(t,x).habitat,...x.mask?['mask']:[],...x.odd?['odd']:[]]);
  let wound=w.wound[0];
  if(shot){
    const {gun,spec:fire,rounds}=gunData(t,w);
    demand(gun.loaded>0,'弹仓是空的。');
    const ammo=r.ammo.get(rounds.shift()!);demand(ammo,'弹仓里没有匹配弹药。');
    gun.loaded--;effects.push(...ammo.traits);wound=(ammo as typeof ammo & {wound?:string[]}).wound?.[0]??wound;
    const a=fire.misfire,weather=s.time?.weather;
    const wet=weather?.indoor?0:weather?.kind==='rain'?a.rain:weather?.kind==='fog'?a.fog:0;
    const intensity=weather?Math.max(.1,weather.intensity>1?weather.intensity/100:weather.intensity):1;
    if(wet&&ammo.dampSensitive&&!gear(t)?.traits.includes('waterproof')&&draw(t,'rain')<wet*intensity*3)gun.damp=true;
    const tuned=Number((s.facilities?.tuned as Record<string,number>|undefined)?.[w.id])>t.tick;
    const risk=Math.min(1,Math.max(0,a.base+wet*intensity+(gun.damp?a.damp:0)+(ammo.misfireDelta??0)-skill(t,'gunsmith')*.01-(tuned ? .08 : 0)));
    f.aim='none';
    if(draw(t,'misfire')<risk){emit(t,'misfire','击锤只响了一声。哑弹卡在退壳口，损失一发。',{risk,weapon:w.id,ammo:ammo.id});return;}
    damage+=(ammo.damageBonus??0)+(aimed?4:0);
    const cartridge=ammo as typeof ammo & {noise?:number};
    f.noise=Math.max(0,Math.max(st?.noise??w.noise,cartridge.noise??0)-f.mute);f.mute=0;
    if(effects.includes('knockdown'))x.stun++;
    if(effects.includes('pin'))x.slow+=2;
  }else{
    if(effects.includes('bolt')){
      const ammo=r.ammo.get(w.traits.find(x=>x.startsWith('requires:'))?.slice(9)??'');demand(ammo,'没有匹配弩矢。');take(s,ammo.id);damage+=mod(t,'bow');
    }
    if(!st) damage+=skill(t,w.cls)+(w.cls==='bow'?0:skill(t,'strength')+mod(t,'burst'));
    if(s.party?.length)damage+=mod(t,'packHunt');
    if(heavy)damage+=4+mod(t,'maul');
    if(f.stance==='brace'&&effects.includes('brace'))damage+=3;
    if(effects.includes('bleed'))x.bleed=2;
    if(effects.includes('riposte'))f.stance='counter';
  }
  if(x.odd==='shelter'&&distance>1&&!x.weak&&!effects.includes('penetrate'))damage=Math.ceil(damage*.5);
  if(x.weak){damage+=4;x.weak--;}
  if(heavy||effects.includes('break')){x.weak+=2;if(heavy)x.stun++;}
  if(p.y>c.y)damage+=2;
  if(s.race.weakUntil>t.tick)damage=Math.ceil(damage*.6);
  if(s.pc.sanity.cur<=15)damage=Math.floor(damage*mod(t,'frenzyDamageMul',1));
  const accuracy=(st?.hit??mod(t,'hit'))+(shot?mod(t,'ranged'):0);
  const critical=draw(t,'critical')<mod(t,'crit');
  if(critical) damage=Math.ceil(damage*1.5);
  x.hp-=damage;x.lastActor='pc';
  const reaction=anomalyEffects(r,x.anomalies??[],'hurt',{first:!x.reflected,damage,hpRatio:x.hp/(x.maxHp??spec(t,x).hp)});
  x.reflected=true;
  if(reaction.reflect)hit(t,reaction.reflect,'cut');
  if(reaction.flee) x.cell=f.board.filter(c=>free(t,c)).sort((a,b)=>dist(b,p)-dist(a,p))[0]?.id??x.cell;
  if(effects.some(v=>['sweep','spread','blast'].includes(v)))for(const other of f.foes){
    if(other!==x&&!other.owner&&dist(get(t,other.cell),c)<=1)other.hp-=Math.ceil(damage/2);
  }
  if(!st&&!blessing(t,'unbreakable'))s.arms.wear[w.id]=(s.arms.wear[w.id]??0)+1;
  emit(t,shot||w.cls==='bow'?'shot':'strike',x.owner?'武器穿过了影子，必须恢复理智。':w.name+(critical?'暴击':'命中')+spec(t,x).name+'，造成 '+damage+' 点伤害。',{target:x.id,damage:x.owner?0:damage,wound,weapon:w.id,uid:equippedWeapon?.g.uid,hit:accuracy,critical});
}
function rescue(t:FieldTurn,action:string){
  const {s,op}=t,f=s.combat,target=arg(op.target)||'pc',mate=s.party?.find(x=>x.id===target);
  demand(mate||target==='pc','这位同伴不在场。');
  if(action==='feed'){
    const food=tagged(t,'hot');demand(food,'没有能喂下的热食。');take(s,food.id);
  }
  if(action==='drag'){
    const dest=f.board.find(c=>c.light==='bright'&&(free(t,c)||c.id===f.position));
    demand(dest,'附近没有亮处。');
    if(mate)f.friends[target]=dest.id;else f.position=dest.id;
  }
  if(mate){
    if(mate.band==='nightmare'||mate.band==='breaking'){mate.band='danger';mate.mood='逐渐平静';delete s.monsters.nightmare[target];}
    else mate.band='shaken';
  }else{
    if(action!=='raise')demand(s.party?.some(x=>(f.allyHp[x.id]??1)>0),'没有同伴能施救。');
    mind(s,action==='raise'?-10:-20);
    if(s.pc.sanity.cur>15)f.foes=f.foes.filter(x=>x.owner!=='pc');
  }
  if(action==='call')f.noise=Math.max(f.noise,2);
  emit(t,'rescue','同伴看不见袭击者，只看见皮肤上新添的血痕。',{target,action});
}
export function useFieldItem(t:FieldTurn){
  const {s,r,op}=t,id=arg(op.item??op.id),item=r.items.get(id);
  demand(item&&!item.retired,'找不到物品。');take(s,id);
  let used=false;
  for(const effect of item.effects){
    const n=effect.value??1;
    switch(effect.op){
      case 'meal':demand(!mod(t,'noMeal'),'发条只接受上弦。');s.pc.hunger.mealsToday+=Math.floor(n/100);break;
      case 'comfort':mind(s,-(n+(item.tags.includes('herb')?skill(t,'herbalism')+mod(t,'brew'):0)));break;
      case 'heal':s.pc.hp.cur+=n;break;
      case 'fuel':s.pack.lamp.oilTicks+=n;break;
      case 'lamp':s.pack.lamp.kind=id;break;
      case 'soul':demand(s.pack.jug.stored+n<=s.pack.jug.capacity,'餐壶装不下这一盏。');s.pack.jug.stored+=n;break;
      case 'shine':s.combat.torch=n;s.combat.throwAt=s.combat.position;break;
      case 'guard':s.combat.guard+=n;break;
      case 'delay':for(const x of s.combat.foes)x.gauge=Math.max(0,x.gauge-n);break;
      case 'bandage':{
        const wound=s.pc.wounds.find(x=>x.bleeding&&!x.treated)??s.pc.wounds.find(x=>!x.treated);
        demand(wound,'没有需要包扎的创口。');wound.bleeding=false;wound.treated=true;
        if(gear(t)?.traits.includes('medic'))s.pc.hp.cur+=2;break;
      }
      case 'seal':{
        const doc=s.monsters.archive.find(x=>x.id===op.target);demand(doc,'需要指定要保存的文书。');doc.sealed=true;break;
      }
      default:continue;
    }
    used=true;
  }
  demand(used,'请在对应的设备或服务处使用。');
  emit(t,'item',item.name+'。'+item.description);
}
export function combatAction(t:FieldTurn){
  const {s,r,op}=t,f=s.combat,l=s.pack.lamp;
  const action=op.op==='combat'?arg(op.action):op.op;
  if(action==='fight'){engage(t);return;}
  if(arenaModule.read(s).active?.line==='ward'){turns(t,1);return;}
  if(action==='claim'){
    const n=Math.min(f.remains,s.pack.jug.capacity-s.pack.jug.stored);
    demand(f.site===s.where.zone&&n>0,'没有能装进餐壶的残魂。');
    s.pack.jug.stored+=n;f.remains-=n;emit(t,'claim','收取 '+n+' 厘残魂。');return;
  }
  if(s.nightKings.active!=='none'&&['flee','attack','retreat','detour','challenge'].includes(action)){kingAction(t);return;}
  if(distort(t,action))return;
  demand(f.active||['reload','equip','dry','cast','use_item','use_relic','light','bandage','call','feed','raise','drag'].includes(action),'请先进入战斗。');
  const target=arg(op.target),cell=f.board.find(x=>x.id===op.cell);
  let steps=1;
  switch(action){
    case 'equip':{
      const armor=arg(op.armor);
      if(armor){
        demand(r.armor.has(armor)&&s.pack.items.some(x=>x.id===armor&&x.n>0),'需要携带护具。');s.arms.armor=armor;
      }else weapon(t);
      break;
    }
    case 'reload':steps=reload(t);break;
    case 'unload':{
      const w=weapon(t),{gun,rounds}=gunData(t,w);
      demand(gun.loaded>0&&gun.loaded===rounds.length,'弹仓已经空了。');
      for(const id of rounds.splice(0))give(s,id);
      steps=gun.loaded;gun.loaded=0;emit(t,'unload','退出实弹，放回弹袋。');break;
    }
    case 'dry':{
      if(op.ammo){
        const damp=r.ammo.get(arg(op.ammo)),out=damp?.traits.find(x=>x.startsWith('dry:'))?.slice(4);
        demand(damp?.dryable&&out&&r.ammo.has(out),'湿毁弹不能复原。');
        take(s,damp.id);give(s,out);
      }else gunData(t,weapon(t)).gun.damp=false;
      s.sanity.tick++;break;
    }
    case 'throw_vial':
      demand(op.op==='throw_vial','请选择 1 瓶随身药剂投掷。'); // gate:G5
      throwVial(t,op.target,op.effect as ReturnType<typeof vialEffect>,'pc');break;
    case 'attack':case 'heavy':case 'fire':case 'shoot':attack(t,action);break;
    case 'stance':demand(['counter','brace','neutral'].includes(arg(op.stance)),'请选择架势。');f.stance=arg(op.stance);f.guard+=3;break;
    case 'guard':f.guard+=5+(r.weapons.get(s.arms.weapon)?.traits.includes('cover')?4:0);s.pc.stamina.cur+=4;break;
    case 'swap':case 'protect':{
      const index=f.friends[target];
      demand(index!==undefined&&player(t).links.includes(index),'同伴必须在相邻格。');
      if(action==='swap'){f.friends[target]=f.position;f.position=index;}
      else {f.protect=target;f.guard+=7;}break;
    }
    case 'step':demand(cell&&player(t).links.includes(cell.id)&&free(t,cell)&&!f.root,'这一步不可达。');
      demand(s.pc.stamina.cur>0,'体力不足。');s.pc.stamina.cur--;f.position=cell.id;
      if(!mod(t,'softStep')){
        const armor=gear(t) as (ReturnType<typeof gear> & {noise?:number})|undefined;
        if((armor?.noise??0)>0||!armor?.traits.includes('nimble'))f.lure=cell.id;
        if(armor?.noise)for(const x of f.foes)if(spec(t,x).senses.includes('sound'))x.gauge=Math.min(99,x.gauge+armor.noise*5);
      }
      break;
    case 'aim':{
      const x=f.foes.find(x=>x.id===target||!target);
      demand(x&&s.magic.blindUntil<=t.tick,'看不清目标。');f.aim=x.id;break;
    }
    case 'raise':demand(l.oilTicks>0,'灯油不足。');l.lit=true;f.raised=true;rescue(t,action);break;
    case 'light':case 'shade':l.lit=action==='light'&&(op.on===undefined?!l.lit:!!op.on);demand(!l.lit||l.oilTicks>0,'灯油不足。');f.raised=false;break;
    case 'throw_lamp':demand(cell&&l.lit,'先点灯并指定落点。');f.torch=Math.ceil(l.oilTicks*4);f.throwAt=cell.id;l.lit=false;l.oilTicks=0;break;
    case 'bandage':useFieldItem({...t,op:{op:'use_item',item:tagged(t,'bandage')?.id}});break;
    case 'call':case 'drag':case 'feed':rescue(t,action);break;
    case 'cast':castAction(t);break;
    case 'pray':case 'divine':{
      const result=resolveDevotion(s,r,op,{rev:s.rev,tick:t.tick,seed:t.seed});
      demand(result.verdict.ok,result.verdict.why??'祈祷未能送达。');
      Object.assign(s,result.state);t.hooks.push(...result.hooks);break;
    }
    case 'use_relic':relicAction(t);break;
    case 'use_item':useFieldItem(t);break;
    case 'ring':case 'metal':
      if(action==='ring')demand(cell,'指定远站铃的格子。');
      f.lure=cell?.id??f.position;
      for(const x of f.foes){
        const m=spec(t,x);
        if(m.weak.includes('metal'))x.stun++;
        if(m.senses.includes('sound')&&m.weak.includes('bell'))telegraph(t,x);
      }break;
    case 'scare':{
      const x=f.foes.find(x=>x.id===target);demand(x&&!x.owner,'需要指定实体。');
      if(spec(t,x).signature==='bridge_bearing')collapse(t,x);
      else demand(x.weak>0||x.stun>0,'要先制造破绽。');
      f.foes=f.foes.filter(y=>y!==x);break;
    }
    case 'stop_train':demand(f.trainMoving,'列车已经停下。');f.trainMoving=false;f.lure=-1;break;
    case 'mask':case 'answer':case 'follow':case 'sit':respondMask(t);break;
    case 'flee':case 'retreat':
      demand(!f.root||f.hideName>0||mod(t,'bound')>0,'脚被困住，必须等束缚松开。');
      if(!f.hideName&&!f.skip&&f.foes.some(x=>x.intent.includes(f.position))&&!mod(t,'bound'))hit(t,2,'cut');
      f.active=false;s.sanity.tick++;emit(t,'retreat','沿原路脱离交锋，敌人的伤势和未落的一击仍留在现场。');return;
    default:demand(false,'未知战术动作。');
  }
  if(s.combat.active)turns(t,steps);
  if(!s.where.civic&&!s.where.tags.includes('ambient_light')){
    if(!s.where.tags.includes('lamp_only')&&l.lit&&['pitch','dark'].includes(s.where.lit))s.where.tags.push('lamp_only');
    if(s.where.tags.includes('lamp_only')||s.where.tags.includes('eternal'))s.where.lit=l.lit?'bright':'pitch';
  }
  if(s.combat.board.length)refreshGrid(t);
}
export const resolveCombat=domain(combatAction);
export function projectCombat(state:V2State,r:WorldRegistry):Partial<StatData>{
  const s=fieldState(state),f=s.combat;
  const hooks=f.foes.filter(x=>f.active&&(!x.owner||x.owner==='pc')).map(x=>{
    const m=r.monsters.get(x.kind)!;
    const warned=f.revealed||traits(s,r).hearing;
    return {id:'h.'+x.id,kind:x.owner?'vision':'intent',text:(x.name??m.name)+'。'+m.moves[x.move]!.tell,must:true,
      meta:{target:x.id,kind:x.kind,hp:x.hp,cell:x.cell,cells:x.intent,owner:x.owner??null,
        next:warned?m.moves[(x.move+1)%m.moves.length]!.tell:null}};
  });
  return {hooks};
}
export function combatMenu(state:V2State,r:WorldRegistry){
  const s=fieldState(state),f=s.combat,rows:{label:string,op:WorldOp}[]=[];
  const add=(label:string,op:string,params:Record<string,unknown>={})=>rows.push({label,op:{op,...params}});
  if(!s.pack||!s.where)return rows;
  if(f.remains)add('收取残魂','claim');
  if(!f.active&&!s.where.civic){
    add('迎战附近猎手','fight');
    const area=r.regions.get(s.where.wild?.regionId??'');
    for(const id of area?.monsterPool??[]){
      const m=r.monsters.get(id);
      if(m&&!m.retired&&!m.personalOnly&&(!m.habitat.includes('ship')||s.where.tags.includes('sea')||s.monsters.ship))
        add('追踪'+m.name,'fight',{target:id});
    }
  }
  if(!f.active&&(s.transport?.tickets as {status:string,monster?:string}[]|undefined)?.some(x=>x.status==='aboard'&&x.monster))
    add('迎击截停载具的怪物','fight');
  for(const g of s.pack.weapons){
    const w=r.weapons.get(g.id);
    if(!w)continue;
    add('持用'+w.name,'equip',{weapon:w.id});
    if(g.loaded)add('退出实弹 · '+w.name,'unload',{weapon:w.id});
    if(g.damp)add('擦干'+w.name,'dry',{weapon:w.id});
    for(const ammo of w.firearm?.ammo??[])if((g.ammo[ammo]??0)>0||s.pack.items.some(x=>x.id===ammo&&x.n))
      add(w.name+'装入'+r.ammo.get(ammo)?.name,'reload',{weapon:w.id,ammo});
  }
  for(const x of s.pack.items){
    const armor=r.armor.get(x.id);if(armor)add('穿上'+armor.name,'equip',{armor:x.id});
    if(r.weapons.has(x.id))add('装备'+r.weapons.get(x.id)!.name,'equip',{weapon:x.id});
  }
  if(!f.active)return rows;
  for(const g of r.deities.values())if(!g.retired&&s.pc.faith.depth[g.id]){
    add('祈告 · '+g.name,'pray',{deity:g.id});
    for(const art of g.arts.filter(a=>!a.passive&&a.minDepth<=s.pc.faith.depth[g.id]!))
      add(art.name,'divine',{deity:g.id,art:art.id});
  }
  for(const x of f.foes.filter(x=>!x.owner)){
    const name=(x.name??r.monsters.get(x.kind)?.name)+' · '+x.cell+'格';
    for(const [op,label] of Object.entries({attack:'攻击',heavy:'重击',aim:'瞄准',shoot:'开枪',scare:'逼退'}))add(label+name,op,{target:x.id});
    if(x.mask){
      add('不理会怪谈','mask',{action:'ignore',target:x.id});
      const mask=library.campaign.masks.find(m=>m.behavior===x.mask);
      if(mask)add('回应'+mask.name,'mask',{action:mask.trigger,target:x.id});
    }
    if(r.monsters.get(x.kind)?.signature==='voice_of_room')add('坐在旧桌旁','sit');
    if(r.monsters.get(x.kind)?.signature==='mimic_ally')add('循声追过去','follow');
    if(r.monsters.get(x.kind)?.signature==='rail_vibration')add('切断列车震动','stop_train');
  }
  for(const [op,name] of Object.entries({guard:'格挡换气',raise:'举灯',shade:'遮灯',metal:'敲击金属',flee:'撤退',call:'喊出名字',feed:'喂热食',drag:'拖回亮处',bandage:'包扎'}))add(name,op);
  add('反击架势','stance',{stance:'counter'});add('抵住冲锋','stance',{stance:'brace'});
  for(const id of s.combat.board.find(c=>c.id===f.position)?.links??[])add('移动至 '+id,'step',{cell:id});
  for(const x of s.party??[]){
    for(const [op,name] of Object.entries({swap:'换位',protect:'替挡',call:'呼名',feed:'喂热食',drag:'拖回亮处',raise:'举灯'}))add(name+' · '+x.name,op,{target:x.id});
  }
  for(const c of f.board.filter(x=>x.edge||x.id===f.board.at(-1)?.id)){
    add('引铃至 '+c.id,'ring',{cell:c.id});add('抛灯至 '+c.id,'throw_lamp',{cell:c.id});
  }
  return rows;
}

function equipped(t:FieldTurn,id:string,slot:string,base?:string) {
  const g=Object.values(forgeModule.read(t.s).gear).find(x=>x.holder===id&&x.slot===slot&&(!base||x.base===base));
  if (!g) return;
  const a=actorData(t.s,t.r,id);
  return {g,stats:gearStats(t.r,g,a.skills,a.attrs)};
}
function throwVial(t:FieldTurn,target:unknown,effect:ReturnType<typeof vialEffect>,actor:string) {
  const f=t.s.combat,cell=get(t,f.foes.find(x=>x.id===target)?.cell??Number(target));
  demand(cell&&effect,'请选 1 个战场格或在场敌人。'); // gate:G5
  if (effect.light) (f.dimUntil??={})[cell.id]=f.round+(effect.rounds??6);
  for(const x of f.foes) {
    const inside=x.cell===cell.id||(effect.area==='adjacent'&&cell.links.includes(x.cell))||
      (effect.area==='square'&&dist(get(t,x.cell),cell)<=1);
    if(!inside||x.owner)continue;
    const hp=x.hp;
    Object.assign(x,vialHit(x,effect));
    if(hp>x.hp||effect.bleed)x.lastActor=actor;
    emit(t,'vial_hit','药瓶命中 '+(x.name??spec(t,x).name)+'，伤害 '+(hp-x.hp),{actor,target:x.id,damage:hp-x.hp});
  }
}
function companionTurn(t:FieldTurn,id:string) {
  const {s,r}=t,f=s.combat,member=retinueModule.read(s).members[id];
  if(!member)return;
  const {act,because}=chooseAct(member,situationOf(s,id),tacticSeed(s,id));
  emit(t,'tactic',member.name+' · '+because,{member:id,tactic:act});
  const w=equipped(t,id,'weapon'),gun=w&&s.pack.weapons.find(x=>x.uid===w.g.uid);
  const at=get(t,f.friends[id]!);
  const targets=f.foes.filter(x=>x.hp>0&&!x.owner).sort((a,b)=>dist(at,get(t,a.cell))-dist(at,get(t,b.cell)));
  const target='target' in act?act.target==='self'?id:act.target:'pc';
  const heal=(amount:number)=>{
    if (target==='pc') s.pc.hp.cur=Math.min(s.pc.hp.max,s.pc.hp.cur+amount);
    else f.allyHp[target]=Math.min(20,(f.allyHp[target]??0)+amount);
  };
  switch(act.act) {
    case 'guard':case 'protect':f.teamGuard+=3;break;
    case 'reload':if(gun) {
      const spare=Object.keys(gun.ammo).find(k=>gun.ammo[k]!>0);
      if(spare){gun.ammo[spare]!--;gun.loaded++;}
    }break;
    case 'bandage':take(s,'itm.bandage');heal(5);break;
    case 'feed_hot':take(s,'itm.hot_meal');heal(2);mind(s,-3);break;
    case 'call_name':mind(s,-4);break;
    case 'raise_lamp':s.pack.lamp.lit=true;f.raised=true;break;
    case 'retreat':{
      const x=targets[0];if(!x)break;
      const choices=at.links.map(k=>get(t,k)).filter(c=>free(t,c));
      const p=get(t,x.cell);f.friends[id]=choices.sort((a,b)=>dist(b,p)-dist(a,p))[0]?.id??at.id;break;
    }
    case 'throw_vial':{
      const vial=s.pack.items.find(x=>x.n>0&&x.id.startsWith('vial.')&&vialEffect(r,x.id).throwable);
      if (vial&&targets[0]) {take(s,vial.id);throwVial(t,targets[0].id,vialEffect(r,vial.id,vial.q),id);}
      break;
    }
    case 'attack':case 'shoot':{
      if(act.pick==='weakest')targets.sort((a,b)=>a.hp-b.hp);
      else if(act.pick==='strongest')targets.sort((a,b)=>b.hp-a.hp);
      const x=(act.pick.startsWith('tag:')&&targets.find(y=>y.tags?.includes(act.pick.slice(4))))||targets[0];
      if(!x)break;
      const p=get(t,x.cell);
      if(act.act==='attack'&&dist(at,p)>1) {
        const choices=at.links.map(k=>get(t,k)).filter(c=>free(t,c));
        f.friends[id]=choices.sort((a,b)=>dist(a,p)-dist(b,p))[0]?.id??at.id;break;
      }
      if(act.act==='shoot'&&gun)gun.loaded--;
      const st=w?.stats;
      let damage=st?st.dmg[0]+Math.floor(draw(t,id)*(st.dmg[1]-st.dmg[0]+1))+versus(st.vs,spec(t,x).tier,x.tags??[]):2+member.level;
      const critical=draw(t,'critical.'+id)<(depthMods(s,r,id).crit??0);
      if(critical) damage=Math.ceil(damage*1.5);
      x.hp-=damage;x.lastActor=id;
      emit(t,act.act==='shoot'?'shot':'strike',member.name+' 命中，伤害 '+damage,
        {actor:id,weapon:w?.g.base,uid:w?.g.uid,target:x.id,damage,hit:st?.hit??0,critical});
      break;
    }
  }
  f.allyStamina[id]=Math.max(0,Math.min(10,(f.allyStamina[id]??10)+(['shoot','attack'].includes(act.act)?-1:2)));
}
