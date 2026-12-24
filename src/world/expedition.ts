import { add } from '../souls.ts';
import { condition, pursuitLine, rescueTicks, resolveFaith, resolveSegment, type Sanity, type Segment } from '../sanity.ts';
import { ticksPerDay } from '../time.ts';
import { atDeck, crossingIndex, position, walk, type Point, type Space } from './space.ts';
import type { State } from './simulation.ts';
import type { Library } from './library.ts';
import { chapter, type Context, type Effect } from './decisions.ts';
import { address } from './map.ts';
import { cityVisit } from './scene.ts';

export type Remains={area:string;site:string;where:string;point?:Point;zone?:string;id:string;amount:number;who:string;owner?:string};
export const knownRemains=(s:State)=>s.expedition.remains.filter(r=>!r.owner || s.company.members[r.owner]?.fallSeen);

// 跌入追杀的这一段不扣救援时间。即时支出只改变理智，不走钟也不刷新原有的追杀。
export function timeToRescue(mind:Sanity|null,pursuit:number) {
  return mind && mind.current<=pursuitLine?Math.max(0,rescueTicks-pursuit):null;
}
export function settleMind(before:Sanity,pursuit:number,segment:Segment) {
  const balance=resolveSegment(before,segment);
  const continuing=before.current<=pursuitLine && balance.next.current<=pursuitLine;
  return {...balance,pursuit:continuing?pursuit+1:0};
}
export function ownVision(s:State) {
  const left=s.hp?timeToRescue(s.sanity,s.pursuit):null;
  if(left===null) return '';
  const sign=left===rescueTicks?'它在模仿你的动作。':left?'它贴着你的脚后跟走。':'它已经抓住了你。';
  return '你独自看见一团黑影。'+sign+'还剩 '+left+' 段。';
}
export function leaveRemains(s:State,space:Space,drop:Remains) {
  if(drop.point) {
    const deck=atDeck({...space,foot:drop.point});
    if(deck) (deck.claims??={})[drop.id]=position(drop.point);
  }
  s.expedition.remains.push(drop);
}
export function lostPlace(space:Space,drop:Remains):{area:string;site:string;zone:string;crossing?:string} {
  const {point}=drop;
  if(!point) return {area:drop.area,site:drop.site,zone:drop.zone??'entry'};
  const deck=atDeck({...space,foot:point});
  const edge=!deck && space.links.find(l=>crossingIndex(l,position(point))>=0);
  const zone=deck?.id??(edge && space.seen.includes(edge.from)?edge.from:edge?edge.to:'entry');
  return {area:drop.area,site:drop.site,zone,...(edge?{crossing:position(point)}:{})};
}
export function expedition() {
  return {
    vigor:0,agility:0,power:0,outfit:'',equipped:[] as string[],remains:[] as Remains[],deaths:0,
    light:{} as Record<string,number>,bellDay:-1,holdFuel:false,
    victories:0,observations:{} as Record<string,{at:string;site:string;species:string;tell:string;outcome:string}>,
  };
}
export type Expedition=ReturnType<typeof expedition>;
export const outfit=(s:State,kit:Library)=>kit.campaign.outfits.find(o=>o.id===s.expedition.outfit);
const linked=(s:State)=>!!s.v2 && !!cityVisit(s.v2);
export const vitality=(s:State,kit:Library)=>linked(s)?s.v2.pc.hp.max:kit.opening.hp+s.expedition.vigor*2;
export const stamina=(s:State,kit:Library)=>linked(s)?s.v2.pc.stamina.max:
  kit.opening.stamina+s.expedition.agility+(outfit(s,kit)?.stamina??0);
// 接上城市的账以厘记，读给人听时折成盏。
const worth=(s:State,n:number,unit='厘')=>linked(s)?n/100+' 盏':n+' '+unit;
const inArea=(s:State)=>s.map.area.id;
export function localKey(s:State) {
  const space=s.map.sites[s.at]!.space;
  const deck=atDeck(space);
  if (deck) return s.at+'/'+deck.id;
  const link=space.links.find(l=>crossingIndex(l,position(space.foot))>=0);
  return s.at+'/'+link?.from+'/'+link?.to;
}
// 旧地图在此读取神术留在房间的光。黑暗观测术没有照明通道。
export const prayerLight=(s:State)=> (s.expedition.light[localKey(s)]??0)>s.ticks;
export function consume(s:State,n:number) {
  if (s.jug<n) return false;
  s.jug=add(s.jug,-n);s.consumed=add(s.consumed,n);
  return true;
}
export function costOfFaith(s:State,bill:Parameters<typeof resolveFaith>[1]) {
  const before=s.sanity.current;
  const change=resolveFaith(s.sanity,bill);
  s.sanity=change.next;
  if (before>pursuitLine || s.sanity.current>pursuitLine) s.pursuit=0;
  return change.sources;
}

export function rememberFall(s:State) {
  const e=s.expedition,site=s.map.sites[s.at]!;
  const amount=s.jug;
  if(amount) leaveRemains(s,site.space,{area:inArea(s),site:s.at,where:site.name,point:{...site.space.foot},who:'你的',
    amount,id:address(s.seed,'fall/'+e.deaths)});
  e.deaths++;
  s.jug=0;
  s.on=false;
  const foe=s.troubles[s.at]?.foe;
  if(foe?.phase==='active') foe.phase='withdrawn';
  return amount?'在'+site.name+'留下 '+worth(s,amount,'份')+'残魂。':'壶里已没有魂。';
}

function useAbility(ctx:Context,skill:Library['campaign']['disciplines'][number]):Effect {
  const {s,kit,engaged,entry}=ctx,t=s.troubles[s.at],e=s.expedition;
  const foe=t?.foe,cost=skill.cost;
  const battle={damage:0,guard:0,delay:false};
  let text=skill.name+'。';
  switch(skill.school) {
    case 'blade':
      if (!entry || !ctx.lit || !t) return {reason:'need_light'};
      if(s.stamina<cost) return {reason:'tired'};
      if(engaged && foe) {
        const distance=Math.abs(foe.position%3-foe.cell%3)+Math.abs(Math.floor(foe.position/3)-Math.floor(foe.cell/3));
        if (distance>2) return {reason:'too_far'};
        battle.damage=skill.power+e.power;
      } else {
        if (t.traced) return {reason:'unchanged'};
        t.traced=true;
        text+='清开路面，记下了通路和设备的情况。';
      }
      s.stamina-=cost;
      break;
    case 'divine':{
      const linked=s.faith.taught;
      if (!linked) return {reason:'not_learned'};
      if (!engaged && s.hp>=vitality(s,kit)) return {reason:'uninjured'};
      const n=cost+(s.faith.depth[linked]??0);
      costOfFaith(s,{miracle:n});
      const before=s.hp;
      s.hp=Math.min(vitality(s,kit),s.hp+skill.power);
      battle.guard=skill.power;
      text+='施术消耗 '+n+' 点理智，恢复 '+(s.hp-before)+' 点生命。';
      break;
    }
    default:return {reason:'invalid_action'};
  }
  return {text,...(engaged?{battle}:{})};
}

export function field(ctx:Context) {
  const {s,kit,lit,engaged,entry}=ctx;
  const part=chapter('field','远征'),{add:offer,lines}=part,e=s.expedition;
  const site=s.map.sites[s.at]!,deck=atDeck(site.space),t=s.troubles[s.at];
  if (!s.hp) {
    lines.push('死亡后世界仍保留变化。回到本区出发地，也可以从手记另开分支。');
    offer('return','从聚落复归','恢复生命和体力，永夜留下的灰区仍需休整。',()=>{
      const start=s.map.sites[s.map.start]!;
      s.at=start.id;
      start.space.foot={x:0,y:0,z:1};
      delete start.space.facing;
      s.hp=vitality(s,kit);s.stamina=stamina(s,kit);
      s.sanity.current=Math.min(s.sanity.recoverableMax,Math.max(31,s.sanity.current));
      s.pursuit=0;
      s.travel.road=null;
      return {text:'在'+start.name+'醒来。失去的魂要到原处找回。'};
    });
    return part;
  }
  lines.push('生命 '+s.hp+' / '+vitality(s,kit)+'　体力 '+s.stamina+' / '+stamina(s,kit)+'　力量 '+e.power);
  // 个人追杀只随旅人的 status 下发，公共手册和共用的模型现场不持有这段描述。
  const canEquip=site.settled && (site.kind!=='wild' || entry) && !!deck && lit && !engaged;
  const price=100*(2+e.vigor+e.power+e.agility);
  if (canEquip) {
    for (const [id,name] of [['vigor','生命上限 +2'],['agility','体力上限 +1'],['power','力量 +1']] as const) {
      offer('train/'+id,'强化 · '+name,price+' 厘魂，当前生命与体力不变。',()=>{
        if(!consume(s,price)) return {reason:'insufficient'};
        e[id]++;
        return {text:'用 '+price+' 厘魂强化自身，'+name+'。'};
      });
    }
    for (const gear of kit.campaign.outfits) {
      if (gear.id===e.outfit) {lines.push('穿戴 · '+gear.name+'。'+gear.detail);continue;}
      offer('wear/'+gear.id,'换上'+gear.name,gear.detail,()=>{
        e.outfit=gear.id;
        s.stamina=Math.min(s.stamina,stamina(s,kit));
        return {text:'换上'+gear.name+'。'+gear.detail};
      });
    }
  }
  for (const ability of kit.campaign.disciplines) {
    const {school,id,name}=ability;
    if (school==='divine' && !s.faith.taught) continue;
    if (e.equipped.includes(id)) {
      if (school==='blade' && (!entry || !lit || !t || (!engaged && t.traced))) continue;
      if (school==='divine' && !engaged && s.hp>=vitality(s,kit)) continue;
      const tag=school==='blade'?ability.cost+' 体力':
        school==='divine'?(ability.cost+(s.faith.depth[s.faith.taught!]??0))+' 理智':'每日一次';
      offer('cast/'+id,name,tag+' · '+ability.use,()=>useAbility(ctx,ability));
    } else if (canEquip) {
      offer('equip/'+id,'携带'+name,'替换同类能力。'+ability.use,()=>{
        e.equipped=e.equipped.filter(key=>kit.campaign.disciplines.find(x=>x.id===key)?.school!==school);
        e.equipped.push(id);
        return {text:'准备好'+name+'。'};
      });
    }
  }
  if (engaged) return part;
  const missing=kit.opening.dayCost-s.jug;
  if(!linked(s) && missing>0 && (s.ticks+1)%ticksPerDay===0) {
    lines.push('下一段要付三餐，还差 '+missing+' 厘魂。先看能否收回残魂、交委托或找人帮忙。');
    offer('empty','断粮后在此倒下','最后的选择。只走半小时，用尽手里剩下的魂。你会倒下，手记和世界保留，之后可从本区聚落复归。',()=>({
      text:'用尽壶里剩下的 '+s.jug+' 厘魂，仍不够撑过这一日。你倒下了。',ticks:1,lastMeal:true,
      afterTime:()=>{s.hp=0;},
    }));
  }
  for (const drop of knownRemains(s)) {
    lines.push(drop.who+'残魂 · '+drop.where+'，'+worth(s,drop.amount)+'。');
    if (drop.site!==s.at || !lit || drop.area!==inArea(s)) continue;
    const {point}=drop;
    if (!point) continue;
    const onSpot=position(site.space.foot)===position(point);
    const sameDeck=deck && atDeck({...site.space,foot:point})?.id===deck.id;
    if (!onSpot && !sameDeck) continue;
    offer('recover/'+drop.id,'取回'+drop.who+'残魂',worth(s,drop.amount,'份')+' · '+drop.where,()=>{
      if (!e.remains.includes(drop)) return {reason:'no_remains'};
      const key=position(point);
      const path=onSpot?[]:walk(site.space,key,true);
      if (!path) return {reason:'unreachable'};
      s.jug=add(s.jug,drop.amount);
      if(deck?.claims) {
        delete deck.claims[drop.id];
        if(!Object.keys(deck.claims).length) delete deck.claims;
      }
      e.remains=e.remains.filter(r=>r.id!==drop.id);
      return {text:'从原处取回 '+worth(s,drop.amount)+'魂。',path};
    });
  }
  if (lit && entry && t?.foe && t.foe.phase!=='won' && !e.observations[t.foe.id]) {
    const foe=t.foe;
    offer('record/'+foe.id,'观察足迹','花半小时。留下这一个体的记录。',()=>{
      const species=kit.creatures.find(c=>c.id===foe.kind)!.name;
      const tell=foe.odd?.tell??'脚印和动作相合，还没有观察到别的异常。';
      e.observations[foe.id]={at:site.name,site:site.id,species,tell,outcome:'曾目击'};
      return {text:species+'。'+tell,ticks:1,context:{danger:true}};
    });
  }
  for (const record of Object.values(e.observations).slice(-6)) lines.push(record.at+' · '+record.species+' · '+record.outcome+'。'+record.tell);
  if (condition({alive:true,sanity:s.sanity})==='panic') lines.push('手在发抖。可以先休息，或请同行的人陪你一会儿。');
  return part;
}


import { TICKS_PER_DAY, type BodyPart, type StatData,type V2State,type WorldRegistry,type WorldOp,type DomainResolver } from './contracts.ts';
import { domain, demand, draw, emit, fieldState, gear, mod, hit, mind, arg, amount, applyRace, raceAction, racialExposure,
  blessing, type FieldTurn } from './races.ts';
import { library } from './library.ts';
import { attackLine, combatAction, combatMenu, forceThreats, projectCombat } from './combat.ts';
import { aboard, kingAction, projectEvents, wildernessPulse, encounterPool } from './events.ts';
import { refreshRelics, rememberRoom, relicAction, projectRelics } from './relics.ts';

function episode(t:FieldTurn,rest:boolean,danger:boolean){
  const {s,r}=t,m=s.pc.sanity,b=s.sanity,c=s.combat,l=s.pack.lamp;
  const wild=!s.where.civic||!!aboard(t).booking,numb=blessing(t,'numb'),managed=Number(s.needs?.managedRestUntil??-1)>=t.tick;
  const dark=!l.lit&&!aboard(t).line?.lit&&!(c.active&&c.torch)&&(['dark','pitch'].includes(s.where.lit)||s.where.tags.includes('lamp_only'))&&!blessing(t,'steady_light')&&!blessing(t,'drive_dark');
  const faith=s.faith?.depth as Record<string,number>|undefined;
  let factor=1;
  if(dark||wild)for(const [id,n] of Object.entries(faith??s.pc.faith.depth))
    factor+=n*(r.deities.get(id)?.darknessPenaltyPerDepth??0);
  const causes={
    night:wild&&!numb?-6:0,blackout:dark&&!numb?-Math.ceil(6*mod(t,'darkShock',1)):0,
    danger:danger?-4:0,miracle:s.where.tags.includes('divine_manifest')?-Math.ceil(5*mod(t,'divineShock',1)):0,
    panic:m.cur<=15?-3:m.cur<=35?-1:0,light:dark?0:4,
    rest:rest&&!managed?(dark?5:6):0,morale:blessing(t,'morale')?2:0
  };
  b.lastCauses=causes;
  if(wild){
    b.exposure++;
    if(!numb&&!s.faith?.capProtected&&b.exposure%3===0)m.cap=Math.max(1,m.cap-1-Math.floor(Math.min(96,b.exposure)/32));
  }else if(rest){
    if(!managed)m.cap=Math.min(m.base,m.cap+3);
    b.exposure=Math.max(0,b.exposure-4);
  }
  const delta=Object.values(causes).reduce((sum,n)=>sum+(n<0?Math.floor(n*factor):n),0);
  mind(s,-delta);
  if(rest&&!managed)s.pc.stamina.cur=Math.min(s.pc.stamina.max,s.pc.stamina.cur+4);
  if(l.lit){
    if(c.delayOil)c.delayOil--;
    else l.oilTicks=Math.max(0,l.oilTicks-(s.relics.stitched ? .5 : 1)*mod(t,'oilMul',1));
    if(!l.oilTicks){l.lit=false;if(wild&&!s.where.tags.includes('ambient_light'))s.where.lit='pitch';emit(t,'blackout','提灯耗尽最后一滴油。');}
  }
  if(s.magic.heat>0&&s.where.civic&&s.magic.heat>=3&&draw(t,'inquiry')<.15){
    emit(t,'inquisition',s.magic.heat>=6?'两位监察员递来拘捕令。':'监察员请旅人说明进出暗室的理由。');
    s.magic.heat--;
  }
  const armor=gear(t);
  if(wild&&!s.time?.weather.indoor){
    const cold=s.time?.weather.kind==='snow'||s.where.tags.includes('cold');
    const heat=s.where.tags.includes('heat');
    if(cold||heat){
      const hitBy=cold?3-mod(t,'coldResist')-(armor?.coldResist??0):3-mod(t,'heatResist')-(armor?.heatResist??0);
      if(hitBy>0)s.pc.stamina.cur=Math.max(0,s.pc.stamina.cur-hitBy);
    }
    if(['fog','rain'].includes(s.time?.weather.kind??'')&&!armor?.traits.includes('waterproof')&&Number(s.facilities?.waterproof??0)<=t.tick)
      for(const gun of s.pack.weapons){
        const risk=r.weapons.get(gun.id)?.firearm?.misfire;
        if(risk&&draw(t,'damp/'+gun.id)<(s.time?.weather.kind==='fog'?risk.fog:risk.rain))gun.damp=true;
      }
  }
  const wounds=s.pc.wounds;
  hit(t,wounds.filter(x=>x.bleeding).reduce((total,x)=>total+x.grade,0));
  if(!b.baseStamina)b.baseStamina=s.pc.stamina.max;
  s.pc.stamina.max=Math.max(1,b.baseStamina-wounds.reduce((n,x)=>n+(x.treated?Number(x.grade>1):x.grade),0));
  s.pc.stamina.cur=Math.min(s.pc.stamina.cur,s.pc.stamina.max);
  racialExposure(t);
  refreshRelics(t);
  wildernessPulse(t);
  for(const ally of s.party??[]){
    if(ally.band==='nightmare'){
      const n=s.monsters.nightmare[ally.id]=(s.monsters.nightmare[ally.id]??0)+1;
      c.allyHp[ally.id]=Math.max(0,(c.allyHp[ally.id]??20)-n*2);
      ally.expression='pain';ally.mood=c.allyHp[ally.id]?'抽搐，颈部渗血':'已无呼吸';
      emit(t,'rescue',ally.name+'缩在角落，颈部凭空渗血。可以举灯、呼名、喂热食或拖回亮处。',{target:ally.id});
    }
  }
  if(s.monsters.nightmare.pc!==undefined&&(!c.active||t.op.op==='advance_s1')){
    const n=++s.monsters.nightmare.pc;
    if(n>1)hit(t,Math.min(12,n*2),'tear');
    emit(t,'vision','只有你看见它逼近。手臂上的裂口却是真的。',{owner:'pc'});
  }
}
function updateField(t:FieldTurn){
  const {s}=t,pc=s.pc;
  mind(s,0);
  if(pc.sanity.cur<=0&&mod(t,'scream')&&!s.sanity.scream){
    s.combat.noise=mod(t,'scream');s.sanity.scream=true;
    emit(t,'scream','胸腔里的发条尖啸起来，声音越过了灯火。');
  }else if(pc.sanity.cur>15)s.sanity.scream=false;
  if(!pc.hp.cur){s.combat.active=false;return;}
  // 在城镇时梦魇不会触发普通夜生，也不会把一次私人遇袭公布给同伴。
  if(s.monsters.forced.length||s.monsters.nightmare.pc!==undefined){
    if(!s.combat.active)combatAction({...t,op:{op:'fight'}});
    forceThreats(t);
  }else if(s.combat.foes.some(x=>x.owner==='pc')){
    s.combat.foes=s.combat.foes.filter(x=>x.owner!=='pc');
    if(!s.combat.foes.length&&!s.combat.pursuit.length)s.combat.active=false;
  }
  if(s.where.tags.includes('solar_miracle')){
    if(mod(t,'sunBurn')>0&&s.race.weakUntil<=t.tick)racialExposure(t);
    s.where.tags=s.where.tags.filter(x=>x!=='solar_miracle');
  }
}
function advance(t:FieldTurn,end:number,rest=false,danger=false){
  const s=t.s;
  const from=s.sanity.processed<0?t.tick:s.sanity.processed;
  for(let tick=from+1;tick<=end&&s.pc.hp.cur>0;tick++){
    const now={...t,tick};
    episode(now,rest||tick<=s.sanity.restUntil,danger||s.combat.active);
    updateField(now);
  }
  s.sanity.tick=Math.max(end,s.sanity.tick);
  s.sanity.processed=Math.max(from,end);
}
function hazard(t:FieldTurn){
  const {s,op}=t;
  const kind=arg(op.kind),w=s.where,tags=w.tags;
  const heat=tags.includes('heat')||tags.includes('forge'),cold=s.time?.weather.kind==='snow';
  const wet=tags.includes('water')||tags.includes('ship')||tags.includes('swamp');
  const limits:Record<string,number>={burn:heat?4:0,fire:heat?4:0,frost:cold?3:0,cold:cold?3:0,
    drown:wet?4:0,fall:tags.includes('height')||tags.includes('bridge')?4:0,cut:s.combat.active?2:0,
    collapse:s.combat.bridgeDown?4:0};
  const risk=Object.hasOwn(limits,kind)?limits[kind]!:0;
  demand(risk,'现场没有这种风险。');
  const wound=({fire:'burn',cold:'frost',fall:'fracture',collapse:'fracture'} as Record<string,string>)[kind]??kind;
  const resist=wound==='burn'?mod(t,'heatResist'):wound==='frost'?mod(t,'coldResist'):wound==='drown'&&mod(t,'dive')?4:0;
  const parts:BodyPart[]=['head','torso','left_leg','right_leg','left_arm','right_arm'];
  const damage=Math.max(0,Math.min(amount(op.severity??1),risk)-resist)*2;
  hit(t,damage,wound,parts.find(x=>x===op.part)??'torso');
  emit(t,'hazard','按现场风险结算，生命损失 '+damage+'。',{kind});
}
function act(t:FieldTurn){
  const {s,op}=t;
  if(['race','choose_race','strengthen','blood_feed','social'].includes(op.op))raceAction(t);
  else {
    applyRace(t);
    switch(op.op){
      case 'appraise':case 'appraise_relic':case 'salvage_relic':case 'collect_box':relicAction(t);break;
      case 'relic_bind':{
        const id=arg(op.relic);
        demand(s.pack.relics.some(x=>x.id===id&&x.appraised&&!x.fake),'需要已鉴定的真品。');
        const target=arg(op.target);
        if(target){
          demand(s.party?.some(x=>x.id===target)||s.present?.some(x=>x.id===target),'配对的持有人必须在场。');
          s.relics.plates[target]??={items:[],hunger:0};
        }
        if(!s.pc.faith.marks.includes(id))s.pc.faith.marks.push(id);
        emit(t,'bind','在器物底部刻下了持有人的印记。',{id});break;
      }
      case 'night_king':case 'omen':case 'detour':case 'challenge':case 'bypass':kingAction(t);break;
      case 'hazard':hazard(t);break;
      case 'archive':{
        const text=arg(op.text);
        demand(text,'没有可记录的文字。');
        s.monsters.archive.push({id:'note.r'+s.rev+'.n'+s.monsters.archive.length,text});break;
      }
      case 'scout':{
        demand(!s.where.civic,'要在永夜边界外侦查。');
        s.monsters.distance++;s.sanity.tick++;
        const candidates=encounterPool(t),n=1+mod(t,'hearing')+mod(t,'darkSight')+mod(t,'echoRange')+mod(t,'smell');
        const tracks=candidates.slice(0,n).map(m=>m.name+' · '+m.moves[0]!.tell);
        s.monsters.tracks.push(...tracks);
        s.monsters.archive.push({id:'map.r'+s.rev+'.n'+s.monsters.archive.length,coordinates:s.where.zone,text:tracks.join(' ')});
        emit(t,'scout',tracks.join(' ')||'脚边没有留下新的印痕。');break;
      }
      case 'advance_s1':case 'sanity':case 'rest':
        s.sanity.tick=t.tick+amount(op.ticks??1);
        if(op.op==='rest'&&s.sanity.tick-t.tick>=12)emit(t,'slept','休整后恢复火候。',{at:s.sanity.tick,civic:s.where.civic,quality:s.where.civic?1:s.where.wild?.anchored?.5:.25});
        break;
      default:combatAction(t);
    }
  }
  if(s.sanity.tick>t.tick)advance(t,s.sanity.tick,op.op==='rest'||op.rest===true,op.danger===true);
  updateField(t);
}
const dispatchS1=domain(act);
export function resolveS1(state:V2State,r:WorldRegistry,op:WorldOp,ctx?:{rev:number,tick:number,seed?:string,confirmed?:boolean}):ReturnType<DomainResolver>{
  if(op.op==='relic_bind'&&!ctx?.confirmed){
    const rev=ctx?.rev??state.rev;
    return {state,verdict:{ok:false,op:op.op,rev,tier:2,why:'认主需要明确确认。'},hooks:[],
      pending:{id:'cf.s1.r'+rev,op:structuredClone(op),say:'要在这件遗物上刻下自己的印记吗？',expires:rev+3,createdRev:rev}};
  }
  return dispatchS1(state,r,op,ctx);
}
export const resolveExpedition=resolveS1;
export const resolveSanity:DomainResolver=domain(t=>act({...t,op:{...t.op,op:'sanity'}}));
// 同一绝对段只扣一次。总线可在跨域移动、信仰、上课和旅馆休整后统一推进。
export function advanceS1(state:V2State,r:WorldRegistry,tick:number,seed='solan'):V2State{
  const s=fieldState(state);
  if(!s.where||!s.pc||!s.pack)return state;
  const t:FieldTurn={s,r,tick:s.sanity.tick,seed,hooks:[],city:s.where.settlement??s.where.city??'wild',op:{op:'advance_s1'}};
  applyRace(t);rememberRoom(t);advance(t,tick);t.tick=tick;refreshRelics(t);updateField(t);
  s.sanity.hooks=t.hooks;
  return s;
}
export function projectS1(state:V2State,r:WorldRegistry):Partial<StatData>{
  const s=fieldState(state);
  if(!s.pc||!s.pack||!s.where)return {};
  const combat=projectCombat(s,r);
  const focus=[...s.combat.foes.map(x=>x.kind),s.nightKings.active,s.magic.last,...s.pack.relics.map(x=>x.id),
    s.pc.race,s.pc.faith.primary,s.where.city,s.where.wild?.regionId,s.arms.weapon];
  const direct=focus.flatMap(id=>id?[r.monsters.get(id),r.nightKings.get(id),r.spells.get(id),r.relics.get(id),
    r.races.get(id),r.deities.get(id),r.weapons.get(id)].flatMap(x=>x?.lore?[x.lore.uid]:[]):[]);
  const matching=r.loreMap.filter(x=>!x.category?.includes('隐秘')&&x.targets.some(id=>focus.includes(id)));
  const loreUids=[...new Set([...direct,...s.where.loreUids??[],...matching.map(x=>x.uid)])];
  return {pc:s.pc,...projectRelics(s,r),...projectEvents(s,r),where:{...s.where,loreUids},
    hooks:[...s.sanity.hooks,...combat.hooks??[]]};
}
export const projectExpedition=projectS1;
export function s1Menu(state:V2State,r:WorldRegistry){
  const s=fieldState(state),rows:Array<{label:string,op:WorldOp,detail?:string,fields?:Record<string,string[]|string|number[]>}>=combatMenu(s,r);
  if(!s.pc||!s.pack||!s.where)return rows;
  if(s.nightKings.active!=='none'){
    rows.push({label:'认准预兆并绕行',op:{op:'detour'}},{label:'立刻撤退',op:{op:'retreat'}});return rows;
  }
  if(!s.combat.active){
    for(const person of s.present??[])if(person.talkable&&!s.race.fed['met:'+(s.where.settlement??s.where.city??'wild')+':'+person.id])
      rows.push({label:'向'+person.name+'说明来历',op:{op:'social',target:person.id}});
    const station=s.where.wild?.stakeId;
    if(station&&s.relics.stations[station]?.stored)rows.push({label:'收取寄存在站台木箱里的魂',op:{op:'collect_box'}});
    if(!s.where.civic)rows.push({label:'勘查黑暗深处',op:{op:'scout'}});
    for(const [key,label] of Object.entries({vigor:'筋骨',strength:'力量',agility:'体能'}))
      rows.push({label:'吸收魂强化'+label,op:{op:'strengthen',skill:key}});
    if(r.races.get(s.pc.race)?.mods.bloodFeed)for(const id of [...Object.keys(s.monsters.blood),...s.present?.map(x=>x.id)??[]])
      rows.push({label:'榨取残魂 · '+id,op:{op:'blood_feed',target:id}});
    if(s.where.tags.includes('salvage')||s.pack.items.some(x=>r.items.get(x.id)?.tags.some(k=>['rare','salvage'].includes(k))))
      rows.push({label:'从回收品里挑出遗物',op:{op:'salvage_relic'}});
  }
  for(const row of s.pack.items){
    const def=r.items.get(row.id);
    if(def?.effects.some(x=>['meal','comfort','bandage','guard','delay','fuel','shine','heal','lamp','seal','soul'].includes(x.op)))
      rows.push({label:'使用'+def.name,op:{op:'use_item',item:row.id},detail:def.description,
        ...(def.effects.some(e=>e.op==='seal')?{fields:{target:s.monsters.archive.filter(x=>!x.sealed).map(x=>x.id)}}:{})});
    if(r.ammo.get(row.id)?.dryable)rows.push({label:'晾干弹药',op:{op:'dry',ammo:row.id}});
  }
  for(const row of s.pack.relics){
    const def=r.relics.get(row.id)??s.relics.definitions[row.id];
    if(!def)continue;
    if(!row.appraised&&s.where.civic)rows.push({label:'鉴定'+def.name,op:{op:'appraise',relic:row.id}});
    if(row.appraised&&!row.fake&&!s.pc.faith.marks.includes(row.id))rows.push({label:'认主 · '+def.name,op:{op:'relic_bind',relic:row.id},
      ...(def.mechanic==='paired_transfer'?{fields:{target:[...s.party??[],...s.present??[]].map(x=>x.id)}}:{})});
    if(row.usedToday)continue;
    const fields:Record<string,string|string[]|number[]>={};
    if(def.mechanic==='ferry_between_stakes'){
      fields.mode=['front','back'];fields.target=Object.keys(s.relics.stations).filter(x=>x!==s.where.wild?.stakeId);
    }else if(def.mechanic==='paired_transfer'){
      fields.target=[...new Set([...Object.keys(s.relics.plates),...s.party?.map(p=>p.id)??[]])];
      fields.item=s.pack.items.filter(x=>r.items.get(x.id)?.tags.some(tag=>['palm','掌心','living'].includes(tag))).map(x=>x.id);
    }else if(def.mechanic==='bell_warning'){
      fields.target=[...s.present??[],...s.party??[]].map(x=>x.id);fields.text='十字以内的警告';
    }else if(def.mechanic==='script_foresight')fields.mode=['skim','read','edit'];
    else if(def.mechanic==='delay_change'){fields.mode=s.combat.active?['attack','oil']:['oil'];fields.target=s.combat.foes.map(x=>x.id);}
    else if(def.mechanic==='reveal_moved_things')fields.ticks='凝视段数';
    else if(def.mechanic.startsWith('minor:foot:'))fields.cell=s.combat.board.map(c=>c.id);
    rows.push({label:'动用'+def.name,op:{op:'use_relic',relic:row.id},detail:row.appraised?def.rule+def.limit+def.cost:'未鉴定，须自行承担代价。',fields});
  }
  for(const spell of r.spells.values())if(!spell.retired)rows.push({label:spell.name,detail:spell.description,op:{op:'cast',spell:spell.id,tier:1},
    fields:{tier:spell.tiers.map((_,i)=>i+1),technique:library.campaign.techniques.map(x=>x.id),
      ...(s.combat.active?{target:s.combat.foes.filter(x=>!x.owner).map(x=>x.id),
        origin:s.combat.board.filter(c=>['dark','pitch'].includes(c.light)).map(c=>c.id)}:{})}});
  return rows;
}

// 给地图和酒馆共用同一份界灯油箱，不读取手提灯的续航。
export function stakeSpec(registry:WorldRegistry,cartography=0){
  const stake=[...registry.items.values()].find(x=>!x.retired&&x.tags.includes('stake'));
  const capacityLi=stake?.effects.find(x=>x.op==='capacity')?.value;
  const interval=stake?.effects.find(x=>x.op==='interval')?.value;
  demand(stake&&capacityLi&&interval,'资料中缺失界灯储量或燃烧间隔。');
  const intervalTicks=Math.ceil(interval/Math.max(.2,1-Math.max(0,cartography)*.02));
  return {id:stake.id,capacityLi,intervalTicks,lifeTicks:Math.floor(capacityLi*intervalTicks/100)};
}
export const s1Ops=[
  'race','choose_race','social','strengthen','blood_feed','scout','hazard','archive',
  'appraise','appraise_relic','salvage_relic','relic_bind','collect_box','use_item','use_relic','cast',
  'night_king','omen','challenge','detour','bypass','retreat','fight','combat','claim',
  'attack','heavy','shoot','fire','reload','unload','dry','equip','guard','stance','swap','protect','step','aim',
  'raise','shade','light','throw_lamp','call','feed','drag','bandage','metal','ring','stop_train','scare','mask','follow','sit','flee'
];
export {defaultS1Pack,registerS1} from './library.ts';

// 给 J2 的战术面板。只发当前招式和已经辨认的预兆，不投影赝品底账与夜王隐藏资料。
export function s1View(state:V2State,r:WorldRegistry){
  const s=fieldState(state),f=s.combat;
  if(!s.pc||!s.where||!s.pack)return null;
  const player=f.board.find(x=>x.id===f.position);
  const weapon=r.weapons.get(s.arms.weapon==='none'?s.pack.weapons[0]?.id??'':s.arms.weapon);
  const foes=f.foes.filter(x=>!x.owner||x.owner==='pc').map(x=>{
    const def=r.monsters.get(x.kind),move=def?.moves[x.move];
    return {id:x.id,kind:x.kind,name:x.name??def?.name,art:def?.art,anomalies:x.anomalies??[],initial:x.initial??true,hp:x.hp,cell:x.cell,owner:x.owner,stun:x.stun,
      line:x.owner?null:attackLine(f,x,weapon),
      gauge:x.gauge,action:move?.name,tell:move?.tell,intent:x.intent,power:move?.power,weak:x.weak,
      anomaly:library.campaign.anomalies.find(y=>y.behavior===x.odd)?.name,mask:library.campaign.masks.find(y=>y.behavior===x.mask)?.name};
  });
  const law=s.nightKings.records[s.nightKings.active];
  return {
    combat:{active:f.active,round:f.round,position:f.position,board:f.board,foes,friends:f.friends,allyHp:f.allyHp,
      reachable:player?.links.filter(id=>!f.root&&!f.blocked.includes(id)&&!f.foes.some(x=>!x.owner&&x.cell===id)&&!Object.values(f.friends).includes(id))??[],
      blocked:f.blocked,stance:f.stance,hull:f.hull,water:f.water,torch:f.torch,remains:f.remains,
      pursuit:f.pursuit.map(x=>({round:x.round,remaining:x.round-f.round}))},
    race:{name:r.races.get(s.pc.race)?.name,lineage:r.races.get(s.pc.race)?.lineages?.find(x=>x.id===s.pc.lineage)?.name,
      attitude:s.race.attitude,citizenship:s.race.citizenship,weakUntil:s.race.weakUntil},
    arms:{weapon:s.arms.weapon,armor:s.arms.armor,loaded:s.arms.rounds,wear:s.arms.wear},
    sanity:{...s.pc.sanity,exposure:s.sanity.exposure,causes:s.sanity.lastCauses},
    magic:{...s.magic,techniques:library.campaign.techniques},
    relics:s.pack.relics.map(x=>({id:x.id,name:(r.relics.get(x.id)??s.relics.definitions[x.id])?.name,
      reset:s.relics.resets[x.id],appraised:x.appraised,usedToday:x.usedToday,...(x.appraised?{fake:x.fake}: {})})),
    omen:law?{lastOmen:law.lastOmen,known:law.known,...(law.known?{name:r.nightKings.get(law.id)?.name,law:r.nightKings.get(law.id)?.law}:{})}:null
  };
}
