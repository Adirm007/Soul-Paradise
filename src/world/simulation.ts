import { isDeepStrictEqual } from 'node:util';
import { condition, panicLine, type Segment } from '../sanity.ts';
import { ticksPerDay } from '../time.ts';
import type { GuestAction } from '../guest-store.ts';
import type { Decision, SegmentOptions } from './decisions.ts';
import { afterLeg, areaOf, areaSeed, journeyCost, localTime, locations, spendingLimit, stamp, travel, type Travel } from './travel.ts';
import { changeBond, company, editVisitor, fallenAtStart, follow, memberLabel, rescueLeft, type BondAction, type Company } from './company.ts';
import { society, campLight, type Society } from './settlements.ts';
import { watchEffect } from './watch.ts';
import { chronicle, type Chronicle } from './chronicle.ts';
import { dailyFaith, devotions, type Faith } from './devotion.ts';
import { consume, expedition, outfit, ownVision, settleMind, prayerLight, stamina, timeToRescue, vitality, type Expedition } from './expedition.ts';
import { aftermath, crossTick, decide, during, notebook, prepareRegion } from './systems.ts';
import { add } from '../souls.ts';
import { routeTo } from '../roads.ts';
import type { Library } from './library.ts';
import { generateMap, type Region, type Site } from './map.ts';
import { sameSceneRef, sceneOf, sceneRef, type Motion, type SceneRef } from './scene.ts';
import { fitsNeighbors, landingAt, sceneFrame, sectionFits, validSpace, visibleEnds } from './scene-space.ts';
import { arriveHome, crossScene, discardUnentered, releaseScene, sceneSteps, selectedExit, type Crossing, type SceneStep } from './scene-transition.ts';
import { deposits, errandStep, returnRoutes, roomRoutes } from './wayfinding.ts';
import { benefit, deal, errands, invite, jobHere, meet, populate, progress, prospects, situation, supply, trade, use, type Events, type Work } from './events.ts';
import { combat, previewFoe, type BattleSkill, type Combat } from './combat.ts';
import { extend, templates, type Explore } from './planning.ts';
import { atDeck, board, indoors, openAir, position, roomAccess, spatial, walk, setHatch, type Hatch, type Point } from './space.ts';
import { interact, type Interaction } from './objects.ts';
import { clearSpentLights, leaveLight, roomLight, shineDuration, stakeLight } from './illumination.ts';
import { planPlant, plantLamp, type Plant, type PlantPreview } from './plant-lamp.ts';
import { civilized, stakeView, wilderness } from './wilderness.ts';
import { initialWeather, observeWeather } from './weather.ts';
import { calendarAt } from './calendar.ts';
import { attach, connectRooms, roomKinds, shortcuts, type Annex, type Shortcut } from './annex.ts';

export type State=Events & {
  v2:WorldState;
  expedition:Expedition;faith:Faith;company:Company;society:Society;travel:Travel;chronicle:Chronicle;
  weather:ReturnType<typeof initialWeather>;
  seed:string; map:Region; at:string; visited:string[]; ticks:number;
  jug:number; consumed:number; fuel:number; on:boolean;
  hp:number; stamina:number; pursuit:number;
  sanity:{current:number;recoverableMax:number;baseMax:number};
};
export type Action=(WorldAction|Motion|Plant|{type:'lamp'}|{type:'rest';until?:'dawn'}|Work|Combat|Explore|Interaction|Annex|Shortcut|Hatch|Decision|GuestAction|BondAction) & {at?:SceneRef};
export type Turn={text:string;ticks:number;souls:number;sanity:number;from:string;to:string;path?:(Point & {key:string})[];
  scenePath?:SceneStep[];crossing?:Crossing;plant?:PlantPreview;topic?:'faith'|'mail'|'bond'|'vision'};
export type Outcome={reason:string;turn?:never}|{turn:Turn;reason?:never};
export type Interval={
  ticks:number;clock:string;end:string;source:string|null;fuel:number;cost:number;sanity:number;limit:number;roomLeft?:number;
  delta:number;causes:Record<string,number>;
};

export function create(seed:string,kit:Library):State {
  const map=generateMap(seed,kit);
  // 第一眼就是聚落清晨的街面。记下看清过的门口，离开后仍能认路。
  map.sites[map.start]!.space.decks[0]!.observed=true;
  const {souls,hp,stamina,sanity}=kit.opening;
  const network=travel(seed,map,kit);
  const s:State={v2:newWorldState(kit),seed,map,...populate(map,kit),travel:network,weather:initialWeather(seed,kit,network),company:company(),society:society(),
    faith:devotions(kit),expedition:expedition(),chronicle:chronicle(),at:map.start,visited:[map.start],ticks:0,jug:souls,consumed:0,fuel:0,on:false,hp,stamina,
    pursuit:0,sanity:{current:sanity,recoverableMax:100,baseMax:100}};
  for(const school of new Set(kit.campaign.disciplines.map(d=>d.school)))
    s.expedition.equipped.push(kit.campaign.disciplines.find(d=>d.school===school)!.id);
  discardUnentered(map);
  prepareRegion(s,kit);
  follow(s,true);
  return s;
}

export function here(state:State):Site {
  const road=state.travel.road;
  if (!road) return state.map.sites[state.at]!;
  return {id:'in-transit',scene:road.id,name:road.route.name,x:0,y:0,detail:road.route.detail,template:'',kind:'wild',
    exits:[],settled:false,space:road.space};
}
function lightingKit(s:State,kit:Library):Library {
  if (!s.v2?.where.wild) return kit;
  const spec=stakeSpec(scopedRegistry(s.v2),s.v2.pc.skills.cartography??0);
  return {...kit,opening:{...kit.opening,lampLife:spec.lifeTicks}};
}
export function light(s:State,kit:Library) {
  const place=here(s),time=localTime(s);
  const settled=civilized(place);
  const sky=!settled || place.sunrise!==undefined?'eternal':!time.sunny?'night':time.hour<9?'morning':'day';
  const outdoor=openAir(place.space);
  const deck=atDeck(place.space);
  const local=roomLight(deck,s.ticks,kit);
  const road=s.travel.road,lantern=s.on && s.fuel>0?'lamp':null;
  const entry=deck?.id==='entry';
  const source=road?(road.route.lit?'vehicle':lantern):outdoor && sky!=='night' && sky!=='eternal'?'sun':
    entry && benefit(s,kit)==='light'?'fixture':local?'room':entry && campLight(s,s.at)?'camp':
    entry && watchEffect(s,s.at,'beacon')?'beacon':
    prayerLight(s)?'magic':entry && (s.troubles[s.at]?.glowUntil??0)>s.ticks?'glow':lantern ??
    (stakeLight(s.map,s.at,place.space.foot,s.ticks,lightingKit(s,kit))?'stake':null);
  return {sky,outdoor,source,lit:!!source,canSpawn:!settled && !source,room:!!deck && indoors(deck),roomLight:local};
}
function sceneEnds(s:State,kit:Library,sky=light(s,kit)) {
  if (s.travel.road) return [];
  const ends=visibleEnds(s.map,s.at,sky.lit,s.visited);
  if (sky.source!=='stake') return ends;
  const known=visibleEnds(s.map,s.at,false,s.visited);
  return ends.filter(e=>known.some(k=>k.route.id===e.route.id) ||
    stakeLight(s.map,s.at,landingAt(s.map,e.route,e.from)!.foot,s.ticks,kit));
}
function exits(s:State,kit:Library) {
  return sceneEnds(s,kit).map(e=>e.to.site);
}
// 一盏近处的灯可以照到脚下，不能借它隔着整片空地接触未照到的人或设备。
function clearView(s:State,kit:Library) {
  const sky=light(s,kit);
  return sky.lit && sky.source!=='stake';
}
export function status(s:State) {
  const mood=condition({alive:s.hp>0,sanity:s.sanity});
  return {hp:s.hp,stamina:s.stamina,jug:s.jug,consumed:s.consumed,earned:s.earned,traded:s.traded,sanity:s.sanity,
    ticks:s.ticks,day:1+Math.floor(s.ticks/ticksPerDay),localDay:localTime(s).day,clock:localTime(s).clock,mood,
    rescue:s.hp?timeToRescue(s.sanity,s.pursuit):null,private:ownVision(s),on:s.on,fuel:s.fuel};
}
// 只向前走已确认的半小时。跨日扣费失败时，调用方整体丢弃动作副本。
function tick(s:State,kit:Library,context:Pick<Segment,'danger'|'rest'|'memory'>,forecast?:Interval[],options:SegmentOptions={}) {
  const {companionship:aid,borrowed=false,lastMeal=false}=options;
  const sky=light(s,kit);
  const lit=sky.lit || borrowed,source=borrowed && !sky.lit?'help':sky.source,roomLight=sky.roomLight;
  const before=status(s);
  const daily=(s.ticks+1)%ticksPerDay===0?dailyFaith(s):0;
  const balance=settleMind(s.sanity,s.pursuit,{lit,outside:!civilized(here(s)),faith:{daily},
    care:!s.travel.road && atDeck(here(s).space)?.id==='entry' && !!watchEffect(s,s.at,'rest'),
    resilient:!!outfit(s,kit)?.resilient || !s.travel.road && atDeck(here(s).space)?.id==='entry' && benefit(s,kit)==='shelter',...context});
  s.sanity=balance.next;
  s.pursuit=balance.pursuit;
  during(s,kit,lit,!!context.rest,!!context.danger,aid,borrowed,sky.source==='stake' && !borrowed);
  const linked=!!cityVisit(s.v2);
  if (linked) {
    // 行李、饥饿、理智和灯油由本轮末端的四域时钟结算。
    s.ticks++;crossTick(s,kit,true);
    return;
  }
  if (s.on && s.expedition.holdFuel) s.expedition.holdFuel=false;
  else if (s.on && --s.fuel===0) s.on=false;
  // 只有旅人明确确认断粮结局才用尽余量。普通行动依旧整笔拒绝，预览不会改账。
  if (++s.ticks%ticksPerDay===0 && !consume(s,lastMeal?Math.min(s.jug,kit.opening.dayCost):kit.opening.dayCost)) return 'insufficient';
  crossTick(s,kit);
  forecast?.push({ticks:before.ticks,clock:before.clock,end:localTime(s).clock,source,fuel:before.fuel,cost:before.jug-s.jug,sanity:s.sanity.current,
    ...(roomLight?{roomLeft:roomLight.remaining}:{}),
    limit:s.sanity.recoverableMax,delta:balance.delta,causes:balance.sources});
  if (context.rest) {
    s.stamina=stamina(s,kit);
    if (lit) s.hp=Math.min(vitality(s,kit),s.hp+2);
  }
}

// 同一世界的排班、同行和委托会持有本人或单据的引用。只在成功提交时按稳定编号
// 更新这些记录，连已消失的可选字段一并清理。更换布局或编号后不复用旧对象。
function refresh<T extends object>(current:T,value:T) {
  for (const field of Object.keys(current)) if (!Object.hasOwn(value,field)) Reflect.deleteProperty(current,field);
  return Object.assign(current,value);
}
function sameRecord<T extends {id:string}>(before:T|undefined,after:T):T {
  return before && before.id===after.id?refresh(before,after):after;
}
function keepRecords<T extends object>(before:Record<string,T>,after:Record<string,T>) {
  for (const [key,value] of Object.entries(after)) {
    const current=before[key];
    if (!current || current===value || 'id' in current && 'id' in value && current.id!==value.id) continue;
    after[key]=refresh(current,value);
  }
}
function keepRows<T extends {id:string}>(before:T[],after:T[]) {
  const old=Object.fromEntries(before.map(v=>[v.id,v])),fresh=Object.fromEntries(after.map(v=>[v.id,v]));
  keepRecords<T>(old,fresh);
  for (const [i,v] of after.entries()) after[i]=fresh[v.id]!;
}
function commitScene(s:State,next:State) {
  const prev=s.chronicle,story=next.chronicle;
  const threads=prev.thread?[prev.thread,...prev.pending]:prev.pending;
  if(story.thread) story.thread=sameRecord(threads.find(t=>t.id===story.thread!.id),story.thread);
  keepRows(threads,story.pending);
  for(const c of story.charts) {
    const old=prev.charts.find(v=>v.id===c.id);
    if(c.crossing) c.crossing=sameRecord(old?.crossing,c.crossing);
  }
  keepRows(prev.charts,story.charts);
  for(const run of next.travel.shipments) {
    const prevRun=s.travel.shipments.find(v=>v.id===run.id);
    if(prevRun) keepRows(prevRun.loads,run.loads);
  }
  for(const [id,station] of Object.entries(next.society.stations)) {
    const old=s.society.stations[id];
    if(old && station.watch.shift)
      station.watch.shift=sameRecord(old.watch.shift,station.watch.shift);
  }
  keepRows(s.faith.petitions,next.faith.petitions);
  keepRecords(s.company.members,next.company.members);
  keepRecords(s.society.stations,next.society.stations);
  keepRecords(s.society.areas,next.society.areas);
  keepRows(s.travel.mail,next.travel.mail);
  keepRows(s.travel.letters,next.travel.letters);
  keepRows(s.travel.shipments,next.travel.shipments);
  for(const fresh of locations(next)) {
    const old=areaOf(s,fresh.map.area.id);
    if(!old) continue;
    keepRecords(old.jobs,fresh.jobs);
    for(const [id,issue] of Object.entries(fresh.troubles)) {
      if (issue.foe) issue.foe=sameRecord(old.troubles[id]?.foe,issue.foe);
    }
    keepRecords(old.troubles,fresh.troubles);
    for(const [id,site] of Object.entries(fresh.map.sites)) {
      const previous=old.map.sites[id],layout=fresh.map.scenes[site.scene]?.layout?.id;
      if(previous && layout && old.map.scenes[previous.scene]?.layout?.id===layout) {
        keepRows(previous.space.decks,site.space.decks);
        site.space=refresh(previous.space,site.space);
      }
    }
    keepRecords(old.map.sites,fresh.map.sites);
    keepRecords(old.map.routes,fresh.map.routes);
    keepRecords(old.map.scenes,fresh.map.scenes);
  }
  refresh(s,next);
}

function resolveLegacy(s:State,a:LegacyAction,kit:Library,forecast?:Interval[]):Outcome {
  if (a.at && !sameSceneRef(a.at,sceneRef(s))) return {reason:'stale_scene'};
  // Journal 另有版本、分支和动作号事务。直接调用规则、估算返程也不能留下半张地图或失败的一段账。
  const moves=a.type==='go' || a.type==='walk' && a.exit!==undefined ||
    a.type==='choose' && (a.id==='field/return' || a.id.startsWith('travel/')) ||
    a.type==='plant' || a.type==='explore' || a.type==='annex' || a.type==='shortcut';
  if (!moves) {
    // 脚步、提灯和地门只在通过全部条件后写入。长休、战斗与交班可能在中途拒绝。
    if (a.type==='walk' || a.type==='lamp' || a.type==='hatch') return applyAction(s,a,kit,forecast);
    const before=structuredClone(s),frames:Interval[]=[];
    const result=applyAction(s,a,kit,forecast?frames:undefined);
    if (!result.turn) {
      if (!isDeepStrictEqual(s,before)) commitScene(s,before);
    }
    else forecast?.push(...frames);
    return result;
  }
  const next=structuredClone(s),frames:Interval[]=[];
  const result=applyAction(next,a,kit,forecast?frames:undefined);
  if (result.turn) {
    commitScene(s,next);
    forecast?.push(...frames);
  }
  return result;
}

function applyAction(s:State,a:LegacyAction,kit:Library,forecast?:Interval[]):Outcome {
  const {at,jug,ticks}=s, mind=s.sanity.current;
  let reports='',caught=false;
  let motion:{scenePath:SceneStep[];crossing:Crossing}|undefined;
  const finish=(text:string,path?:Turn['path']):Outcome=>{
    const site=here(s);
    if (s.hp) {
      const deck=atDeck(site.space);
      if (deck && !s.travel.road && clearView(s,kit)) deck.observed=true;
      if (deck?.light && deck.light.until>ticks && deck.light.until<=s.ticks) text+=deck.name+'的光源熄灭了。';
    }
    if (s.ticks>ticks) clearSpentLights(s);
    text=reports+text+aftermath(s,kit,a,clearView(s,kit));
    const turn:Turn={text,...(path?{path}:{}),from:at,to:s.at,ticks:s.ticks-ticks,souls:add(s.jug,-jug),sanity:s.sanity.current-mind};
    if (motion) Object.assign(turn,motion);
    else if (path?.length && at===s.at && !s.travel.road) turn.scenePath=sceneSteps(s.map,at,path);
    if (a.type==='choose' && a.id.startsWith('faith/')) turn.topic='faith';
    if (a.type==='bond') turn.topic='bond';
    if (a.type==='choose' && /^travel\/(letter|collect|post|ship|receive)\//.test(a.id)) turn.topic='mail';
    if (caught) turn.topic='vision';
    return {turn};
  };
  // 只在真正要花时间的动作前调用。命令和长休的后续各段都在此处核对，失败不借用下一段的灯或晨光。
  function beginSegment():Outcome|undefined {
    reports+=fallenAtStart(s,clearView(s,kit));
    if(timeToRescue(s.sanity,s.pursuit)!==0) return;
    s.hp=0;
    caught=true;
    return finish('独见的黑影在 '+localTime(s).clock+' 追上了你。');
  }
  if (s.hp<=0 && a.type!=='choose') return {reason:'fallen'};
  if (s.travel.road && a.type!=='choose' && a.type!=='lamp') return {reason:'in_transit'};
  const place=here(s);
  const deck=atDeck(place.space);
  const entry=deck?.id==='entry';
  const event=s.troubles[at];
  const engaged=event?.foe?.phase==='active';
  if (a.type==='plant') {
    const lampKit=lightingKit(s,kit);
    const plan=planPlant(s,lampKit,a);
    if ('reason' in plan) return plan;
    for (let i=0;i<plan.preview.ticks;i++) {
      const stopped=beginSegment();
      if (stopped) return stopped;
      const reason=tick(s,kit,{},forecast);
      if (reason) return {reason};
    }
    const change=plantLamp(s,lampKit,a,spatial(place.space,light(s,kit).lit));
    if ('reason' in change) return change;
    const result=finish(change.text);
    if (result.turn) result.turn.plant=change.preview;
    return result;
  }
  function battle(move:Combat|BattleSkill|{type:'use';id:string}):Outcome {
    if (!event || !clearView(s,kit)) return {reason:'unavailable'};
    if (move.type==='fight' && move.move==='enter') {
      if (status(s).mood==='hunted') return {reason:'panic'};
      if ((s.ticks+1)%ticksPerDay===0 && s.jug<kit.opening.dayCost) return {reason:'insufficient'};
    }
    const result=combat(s,kit,event,move);
    if ('reason' in result) return result;
    const foe=event.foe!;
    const deck=atDeck(place.space)!;
    if (foe.phase==='won') deck.marks=deck.marks?.filter(m=>m.role!=='foe')??[];
    const target=board(place.space)[move.type==='claim'?foe.cell:foe.position]!;
    const path=position(place.space.foot)===target.key?[]:walk(place.space,target.key,true);
    if (!path) return {reason:'unreachable'};
    // 不能在清晨前把最后一餐用在术式上，导致下次无法结束对峙。
    if (!result.ended && foe.phase==='active' && (s.ticks+1)%ticksPerDay===0 && s.jug<kit.opening.dayCost)
      return {reason:'insufficient'};
    if (result.ended && s.hp) {
      const stopped=beginSegment();
      if(stopped) return stopped;
      const error=tick(s,kit,{danger:true},forecast);
      if (error) return {reason:error};
    }
    return finish(result.text,path);
  }
  if (a.type==='choose' || a.type==='guest' || a.type==='bond') {
    if (engaged && a.type!=='choose') return {reason:'in_encounter'};
    const lit=clearView(s,kit);
    if (a.type==='choose' && s.hp && (timeToRescue(s.sanity,s.pursuit)===0 ||
        Object.values(s.company.members).some(p=>rescueLeft(p)===0))) {
      // 预备动作可能扣票、换班或留下记录。黑影已追上时，不能先改这些事实再跳过耗时。
      const trial=decide(structuredClone(s),a,kit,lit);
      if (trial.reason!==undefined) return {reason:trial.reason};
      if (trial.ticks) {
        const stopped=beginSegment();
        if(stopped) return stopped;
      }
    }
    const effect=a.type==='choose'?decide(s,a,kit,lit):a.type==='bond'?changeBond(s,a,lit):editVisitor(s,a);
    if (effect.reason!==undefined) return {reason:effect.reason};
    if (a.type==='choose' && a.id==='field/return') {
      const previous=sceneOf(s.map,at);
      if (!arriveHome(s) || previous.id!==sceneOf(s.map,s.at).id && !releaseScene(s,kit,previous))
        return {reason:'blocked_layout'};
    }
    if (effect.battle) return battle({type:'ability',text:effect.text,...effect.battle});
    for(let i=0;i<(effect.ticks??0);i++) {
      if (i>0) {
        const stopped=beginSegment();
        if(stopped) return stopped;
      }
      const error=tick(s,kit,effect.context??{},forecast,effect);
      if(error) return {reason:error};
    }
    // 有时长的交接只在实际走完所需段数后签字。闭包只存在于本轮本地试算。
    if(s.hp>0) effect.afterTime?.();
    const arrival=a.type==='choose' && a.id.startsWith('travel/')?afterLeg(s,kit):'';
    if (typeof arrival!=='string') return arrival;
    if (arrival) prepareRegion(s,kit);
    return finish(effect.text+arrival,effect.path);
  }
  if (a.type==='hatch') {
    if (s.troubles[at]?.foe?.phase==='active') return {reason:'in_encounter'};
    if (!clearView(s,kit)) return {reason:'need_light'};
    const text=a.from===at && setHatch(place.space,a);
    return text?finish(text):{reason:'unavailable'};
  }
  if (a.type==='shortcut') {
    if (!civilized(place)) return {reason:'unavailable'};
    if (!light(s,kit).lit) return {reason:'need_light'};
    const text=connectRooms(s,a);
    return text && validSpace(place.space) && sectionFits(s.map,at)?finish(text):{reason:'blocked_layout'};
  }
  if (a.type==='annex') {
    if (!civilized(place)) return {reason:'invalid_target'};
    if (!light(s,kit).lit) return {reason:'need_light'};
    const result=attach(s,kit,a);
    if (!result.text) return {reason:result.reason!};
    return validSpace(place.space) && sectionFits(s.map,at)?finish(result.text):{reason:'blocked_layout'};
  }
  // 手边的一份照明物可以摸黑使用。楼梯和通廊不归任意一个房间。
  if (a.type==='use' && deck && indoors(deck)) {
    const item=kit.items.find(i=>i.id===a.id);
    if (item && shineDuration(item)) {
      if (!s.charges[a.id]) return {reason:'empty'};
      const change=leaveLight(deck,s.ticks,item,{at:{...place.space.foot}});
      if ('reason' in change) return change;
      s.charges[a.id]!--;
      return finish(change.text);
    }
  }
  if (a.type==='fight' || a.type==='claim' || (engaged && a.type==='use')) return battle(a);
  if (engaged) return {reason:'in_encounter'};
  if (a.type==='go' || a.type==='walk' && a.exit!==undefined) {
    const sky=light(s,kit),lit=sky.lit;
    const end=selectedExit(s,a,lit);
    if (!end || sky.source==='stake' && !sceneEnds(s,kit,sky).some(e=>e.route.id===end.route.id))
      return {reason:entry?'unreachable':'entrance'};
    if (end.route.locked || !end.route.open && end.route.kind!=='door') return {reason:'unavailable'};
    if (end.route.ticks) {
      // 追杀耗尽时只有合法的耗时行动才触发倒下。拒绝的门址、伪造的接缝不能推进段首。
      if (timeToRescue(s.sanity,s.pursuit)===0) {
        const trial=structuredClone(s);
        const attempt=crossScene(trial,kit,areaSeed(trial),a,selectedExit(trial,a,lit)!,lit);
        if ('reason' in attempt) return attempt;
      }
      const stopped=beginSegment();
      if (stopped) return stopped;
    }
    const change=crossScene(s,kit,areaSeed(s),a,end,lit);
    if ('reason' in change) return change;
    if (end.route.ticks) {
      const reason=tick(s,kit,{},forecast);
      if (reason) return {reason};
    }
    motion={crossing:change.crossing,scenePath:change.scenePath};
    return finish((end.route.kind==='street'?'沿街走到':'来到')+here(s).name+'。',change.path);
  }
  if (a.type==='walk') {
    const {lit,source}=light(s,kit);
    if (!lit && !spatial(place.space,false).tiles.some(t=>t.key===a.to)) return {reason:'unreachable'};
    if (source==='stake' && !stakeView(s,kit).tiles.some(t=>t.key===a.to)) return {reason:'unreachable'};
    const path=walk(place.space,a.to,lit);
    if (!path) return {reason:'unreachable'};
    // 过街、穿门和换区已由上面的 crossing 处理。普通脚步仍走 finish，保留现场事件。
    const afterLight=light(s,kit).lit;
    if (lit===afterLight && atDeck(place.space)?.id===deck?.id) return finish('',path);
    const v=spatial(place.space,afterLight);
    const climbing=v.transit?.kind==='ladder' || place.space.links.some(l=>l.access==='ladder' &&
      l.path.slice(1,-1).some(p=>path.some(t=>position(p)===t.key)));
    const verb=climbing?(v.transit?.climbing?'攀到':v.deck?'沿直梯到达':'走到'):'走到';
    return finish(verb+v.name+(v.transit?' · '+v.location:'')+'。',path);
  }
  if (a.type==='explore') {
    if (!clearView(s,kit)) return {reason:'need_light'};
    const change=extend(s,kit,a);
    if (!change.site) return {reason:change.reason!};
    const site=change.site;
    const end=visibleEnds(s.map,at,true,s.visited).find(e=>e.to.site===site.id);
    if (!end || !sectionFits(s.map,at) || !validSpace(site.space) ||
        site.kind!=='wild' && !sectionFits(s.map,site.id)) return {reason:'blocked_layout'};
    discardUnentered(s.map);
    return finish(change.text);
  }
  if (a.type==='lid' || a.type==='arrange' || a.type==='study' || a.type==='store' || a.type==='take' || a.type==='kindle') {
    if (!clearView(s,kit)) return {reason:'need_light'};
    const change=interact(s,place.space,kit,a);
    return change.text?finish(change.text,change.path):{reason:change.reason!};
  }
  if (a.type==='lamp') {
    if (!s.on && !s.fuel) {
      const reason=spendingLimit(s,kit,1);
      if (reason) return {reason};
      if (!consume(s,1)) return {reason:'insufficient'};
      s.fuel=kit.opening.lampLife;
    }
    s.on=!s.on;
    return finish(s.on?'点亮提灯。':'收起提灯，保留余油。');
  }
  if (a.type==='meet' || a.type==='errand') {
    if (!clearView(s,kit)) return {reason:'need_light'};
    const text=a.type==='meet'?meet(s,kit,a):invite(s,kit,a);
    return text?finish(text):{reason:'unavailable'};
  }
  if (a.type==='shift' || a.type==='supply' || (a.type==='rest' && a.until==='dawn')) {
    if (!civilized(place) || !deck) return {reason:'unavailable'};
    const lit=clearView(s,kit);
    if (a.type==='supply' && !lit) return {reason:'need_light'};
    if (a.type==='shift' && status(s).mood==='hunted') return {reason:'panic'};
    if (a.type==='shift' && supply(s,kit,lit)?.shift?.id!==a.id) return {reason:'unavailable'};
    // 出工会先走到摊位领预付工钱，同行者的段首落点要取这次移动前的位置。
    if(a.type!=='supply') {
      const stopped=beginSegment();
      if(stopped) return stopped;
    }
    const shifted=ticks+s.travel.services[s.map.area.id]!.offset;
    const change=a.type==='rest'?{ticks:ticksPerDay-(shifted+ticksPerDay)%ticksPerDay,text:'在'+deck.name+'休息到次日清晨。',path:undefined}:
      trade(s,kit,a,lit);
    if ('reason' in change && change.reason) return {reason:change.reason};
    for(let i=0;i<change.ticks;i++) {
      if(i>0) {
        const stopped=beginSegment();
        if(stopped) return stopped;
      }
      const error=tick(s,kit,{rest:a.type==='rest'},forecast);
      if (error) return {reason:error};
    }
    const meal=Math.floor(s.ticks/ticksPerDay)>Math.floor(ticks/ticksPerDay)?'旅途三餐扣去 '+kit.opening.dayCost+' 份魂。':'';
    return finish(change.text+meal,change.path);
  }
  if (a.type==='accept'||a.type==='report'||a.type==='use') {
    if (!clearView(s,kit)) return {reason:'need_light'};
    const litBefore=event?.active,phaseBefore=event?.foe?.phase;
    const change=a.type==='use'?use(s,kit,a.id):deal(s,kit,a);
    if (!change.text) return {reason:change.reason!};
    const roles=a.type!=='use'?['person']:[
      ...(!litBefore && event?.active?['device']:[]),
      ...(phaseBefore!==event?.foe?.phase?['foe']:[]),
    ];
    const path:NonNullable<Turn['path']>=[];
    for (const role of roles) {
      const target=atDeck(place.space)?.marks?.find(m=>m.role===role);
      if (!target) return {reason:'invalid_target'};
      if (position(place.space.foot)===position(target.front)) continue;
      const steps=walk(place.space,position(target.front),true);
      if (!steps) return {reason:'unreachable'};
      path.push(...steps);
    }
    return finish(change.text,path);
  }
  if (a.type!=='rest' && a.type!=='trace') return {reason:'invalid_action'};
  if (a.type==='trace' && (!clearView(s,kit) || !s.troubles[s.at] || s.troubles[s.at]!.traced)) return {reason:'unavailable'};
  const stopped=beginSegment();
  if(stopped) return stopped;
  const reason=tick(s,kit,{rest:a.type==='rest',danger:a.type==='trace'},forecast);
  if (reason) return {reason};
  if (a.type==='trace') {
    s.troubles[s.at]!.traced=true;
    return finish('记下了'+place.name+'的路况和设备现状。');
  }
  const resting=()=>deck?.name??spatial(place.space,light(s,kit).lit).name;
  return finish('在'+resting()+'休整了半小时。');
}

function brief({id,x,y,name,settled}:Site) { return {id,x,y,name,settled}; }

export const travellingParty=(s:State)=>Object.values(s.company.members)
  .filter(p=>p.joined && p.alive && !p.removed).map(p=>({id:p.id,name:memberLabel(p,s)}));
type Travellers=ReturnType<typeof travellingParty>;
function watchParty(crew:Travellers,alarms:Set<string>,s:State) {
  for(const p of crew) {
    const after=s.company.members[p.id]!;
    if(!after.alive || after.mind && after.mind.current<=panicLine) alarms.add(p.name);
  }
}

// 出发前只用本支已经走过的街道规划退路。初到一个路口，唯一有把握的是原路折返。
export function trailhead(s:State,kit:Library,to:string) {
  if(!s.hp || s.travel.road || !exits(s,kit).includes(to)) return null;
  const {sites}=s.map,site=sites[to]!;
  if(site.settled) return null;
  const known=s.visited.includes(to);
  const streets=routeTo(sites,known?to:s.at,id=>sites[id]!.settled,id=>s.visited.includes(id));
  if(!streets) return null;
  const path=known?streets:[s.at,...streets];
  const source=light(s,kit).source;
  const lightAt=source && source!=='lamp'?{name:here(s).name,source}:null;
  const meal=journeyCost(s,kit,path.length+1);
  return {known,path,lightAt,meal,short:Math.max(0,meal-s.jug),crew:travellingParty(s)};
}

// 试算用的副本已走完眼前这一步。只带回预计费用与风险，之后发生的投信、交班、敌情均不带回。
export function returnOutlook(s:State,kit:Library,plan:NonNullable<ReturnType<typeof trailhead>>,first:Interval[]) {
  const next=structuredClone(s),later:Interval[]=[],alarms=new Set<string>();
  const {path,meal,short,lightAt,known,crew}=plan;
  const sites=s.map.sites,stops=path.map(id=>sites[id]!.name);
  watchParty(crew,alarms,s);
  let reason='';
  for(const id of path) {
    if(!next.hp) break;
    const result=resolve(next,{type:'go',to:id},kit,later);
    if(!result.turn) {reason=result.reason;break;}
    watchParty(crew,alarms,next);
  }
  const arrived=!!next.hp && !reason && next.at===path.at(-1) && !!next.map.sites[next.at]?.settled;
  const frames=[...first,...later];
  const lights=frames.map((frame,i)=>({name:i?stops[i-1]!:here(s).name,source:frame.source}));
  const relight=lights.slice(1).find(v=>v.source && v.source!=='lamp');
  return {stops,arrived,fallen:!next.hp,meal,short,lightAt,relight,known,
    eta:stamp(s,s.map.area.id,s.ticks+path.length),alarms:[...alarms],
    dark:frames.filter(p=>!p.source).length,segments:frames.length,
    fuel:next.fuel,jug:next.jug,mind:next.sanity.current,limit:next.sanity.recoverableMax,
    rescue:status(next).rescue};
}

// 行动预览仍只确认一段。继续试走的副本只交回旅人可估计的耗时、油粮与同行风险。
// 随后才会收到的信、未亲眼确认的见闻和异地现场都留在副本里。
export function passageOutlook(s:State,kit:Library,first:Interval[],crew=travellingParty(s)) {
  const road=s.travel.road;
  if(!road || !s.hp) return null;
  const next=structuredClone(s);
  const stop=road.back?road.from:road.to,remaining=road.back?road.passed:road.route.ticks-road.passed;
  const later:Interval[]=[];
  const alarms=new Set<string>();
  watchParty(crew,alarms,next);
  for(let i=0;i<remaining && next.hp && next.travel.road;i++) {
    const move=resolve(next,{type:'choose',id:road.back?'travel/back':'travel/on'},kit,later);
    if(!move.turn) break;
    watchParty(crew,alarms,next);
  }
  const frames=[...first,...later];
  return {destination:s.travel.services[stop]!.name,eta:stamp(s,stop,s.ticks+remaining),remaining,
    arrived:!next.travel.road && next.hp>0,fallen:!next.hp,alarms:[...alarms],
    segments:frames.length,dark:frames.filter(p=>!p.source).length,
    meal:frames.reduce((sum,p)=>sum+p.cost,0),jug:next.jug,fuel:next.fuel,
    mind:next.sanity.current,limit:next.sanity.recoverableMax};
}

export function observe(s:State,kit:Library) {
  kit=lightingKit(s,kit);
  const place=here(s), sky=light(s,kit);
  const {sites,area}=s.map;
  const entry=atDeck(place.space)?.id==='entry';
  const seen=new Set(s.visited);
  const local=sky.source==='stake',clear=sky.lit && !local;
  const space=local?stakeView(s,kit):spatial(place.space,sky.lit);
  const riding=!!s.travel.road;
  const present=clear && !riding?jobHere(s):undefined;
  const job=present?progress(s,kit,present):null;
  const jobs=Object.values(s.jobs).filter(j=>j.accepted).map(j=>progress(s,kit,j));
  const home=riding?null:routeTo(sites,s.at,id=>sites[id]!.settled,id=>seen.has(id));
  const ends=sceneEnds(s,kit,sky);
  const frame=sceneFrame(s,space,clear,ends);
  const field=wilderness(s,kit,space,frame,sky.lit,local);
  const routes=riding?[]:returnRoutes(s,seen,space,ends,clear);
  const {ways,blockedDoors}=roomAccess(place.space,!!(clear && civilized(place) && s.hp),
    place.kind==='town'?trial=>fitsNeighbors(s.map,place.id,trial):undefined);
  const knownRooms=s.hp && !field?roomRoutes(place,space,clear,sceneRef(s)):[];
  const canRequest=kit.errands.length>0 && kit.signs.length>0;
  return {
    area:area.name,ground:area.ground,space,frame,wilderness:field,weather:observeWeather(s,kit),
    calendar:calendarAt(s,kit,localTime(s),sky.sky==='eternal'),
    templates:riding?[]:templates(s,kit,clear),
    ...notebook(s,kit,clear,space,ends,routes),
    roomWays:ways,blockedDoors,
    roomRoutes:knownRooms,
    shortcuts:riding || field?[]:shortcuts(s,clear),
    roomKinds:ways.length?roomKinds(kit,knownRooms,!place.added):[],
    canMarkRoom:!!(ways.length && kit.signs.length),
    canRoomEvent:!!(ways.length && place.kind==='room' && canRequest && !s.jobs[s.at]),
    canRequest,
    supply:riding?null:supply(s,kit,clear),
    dayCost:kit.opening.dayCost,mealClock:localTime(s,s.map.area.id,s.ticks+ticksPerDay-s.ticks%ticksPerDay).clock,
    canStay:!!(civilized(place) && atDeck(place.space) && s.hp),
    job,jobs,errandStep:!riding && clear && s.hp?errandStep(place,space,job??jobs.find(j=>j.origin===s.at)):null,
    prospects:!riding && entry && clear?prospects(s,kit):[],
    errands:!riding && clear?errands(s,kit):[],
    trouble:!riding && entry && clear && s.troubles[s.at]?{...situation(s.troubles[s.at]!,kit),foe:previewFoe(s,kit,s.troubles[s.at]!)}:null,
    here:{...brief(place),settled:civilized(place),...sky,detail:entry && clear?place.detail:null,layout:clear?atDeck(place.space)?.layout??null:null},
    routes,deposits:riding?[]:deposits(s,kit,space,routes),
    exits:ends.map(({route,from,to},i)=>{
      const {foot,offset}=landingAt(s.map,route,from)!;
      return {...brief(sites[to.site]!),side:from.side,gate:{...foot,key:position(foot),offset},
        exit:route.id,kind:route.kind,open:route.open,locked:route.locked,ticks:route.ticks,action:frame.edges[i]!.action};
    }),
    visited:s.visited.map(id=>({...brief(sites[id]!),exits:sites[id]!.exits.filter(to=>seen.has(to))})),
    home:home?.map(id=>sites[id]!.name)??[],
  };
}

// 安装在场景事务外层，使预览、分支回放、独立正文和酒馆回写走相同入口。
import { newWorldState, worldPlace, cityVisit, type WorldState, type WorldReceipt } from './scene.ts';
import { finishDepth } from './depth-bus.ts';
import { worldBus } from './systems.ts';
import { alignRegion, crossWorldBoundary } from './scene-transition.ts';
import { syncWildFacts } from './scene-facts.ts';
import { scopedRegistry } from './components.ts';
import { planRoom } from './annex.ts';
import { stakeSpec } from './expedition.ts';
import { cleanOp, type WorldAction } from './commands.ts';
import { TICKS_PER_DAY, type StatData, type WorldOp, type WorldRegistry } from './contracts.ts';
import { DEFAULT_SEASONS, DEFAULT_YEAR, DAYS_PER_SEASON, STAT_LIMIT_BYTES, OP_INDEX, availableIds, expandAct, stageOf, project,
  confirmPending, ingestOps, narrativeOf, adoptNotes, mergeHooks, queueMapAction, validateStatData,
  type OpEnvironment, type OpOutcome, type LinkedStat, type IdPools, type ActEntry } from './narrative-sync.ts';
import { atlas, journal, landing, generateSettlement, refresh as refreshCity, type Ledger as CityLedger } from './cities/index.ts';
import type { Resident } from './economy.ts';

type LegacyAction=Exclude<Action,WorldAction>;
const buses=new WeakMap<Library,ReturnType<typeof worldBus>>();
const nativeMenu=new WeakMap<State,Action[]>();
export function opBus(kit:Library) {
  let bus=buses.get(kit);
  if (!bus) {
    bus=worldBus(kit,(env,o)=>nativeOp(env,o,kit));
    buses.set(kit,bus);
  }
  return bus;
}
import type { DepthPreview } from './depth-types.ts';
import { retinueModule } from './retinue.ts';
export function stakeQuote(s:State,kit:Library) {
  return (place:boolean):DepthPreview=>{
    const p:DepthPreview={tier:2,ok:true,needs:[],gain:[],cost:{}};
    const fail=(what:string,have=0,want=1,gate:'G1'|'G2'|'G3'|'G8'='G2')=>{
      p.ok=false;p.needs.push({gate,what,have,want});return p;
    };
    if(!s.v2.where.wild) return fail('请在野地或秘境操作界灯'); // gate:G2
    const scene=sceneOf(s.map,s.at),anchor=scene.anchor;
    if (!place) {
      if(!anchor||anchor.section!==s.at||position(anchor.front)!==position(s.map.sites[s.at]!.space.foot))
        return fail('请回到界灯正面撤灯'); // gate:G2
      return p;
    }
    const cost=kit.opening.plant??{},item=cost.item;
    p.cost={li:cost.souls??0,ticks:cost.ticks??0,...(item?{items:{[item.id]:item.count}}:{})};
    const result=planPlant(s,lightingKit(s,kit));
    if(!('reason' in result)) {p.gain.push(result.preview.location);return p;}
    switch(result.reason) {
      case 'empty':return fail('请备齐插灯材料',s.charges[item!.id]??0,item!.count,'G1'); // gate:G1
      case 'insufficient':return fail('请备齐插灯用的封盏',s.jug,cost.souls,'G1'); // gate:G1
      case 'already_planted':return fail('本层已有 1 盏界灯',1,0,'G8'); // gate:G8
      case 'in_encounter':return fail('请先结束现场的 1 场遭遇',1,0,'G3'); // gate:G3
      default:return fail('请站在野地平地，身旁须有 1 格可落灯且不阻断通路'); // gate:G2
    }
  };
}
function removeStake(s:State) {
  const scene=sceneOf(s.map,s.at),anchor=scene.anchor;
  if (!anchor) return false;
  const space=s.map.sites[anchor.section]!.space;
  space.barriers=space.barriers?.filter(b=>b.kind!=='lantern'||position(b)!==position(anchor.foot))??[];
  const stations=s.v2.relics?.stations as Record<string,{lit:boolean;until?:number}>|undefined;
  const station=stations?.[scene.id];
  if (station) {station.lit=false;delete station.until;}
  delete scene.anchor;
  if (!validSpace(space)) return false;
  syncWildFacts(s);
  return true;
}
function nativeOp(env:OpEnvironment,o:WorldOp,kit:Library):OpOutcome {
  const s=env.state as State;
  const trial=structuredClone(s);
  if (cityVisit(trial.v2)) toNative(trial,kit);
  let action:Action|undefined;
  if (o.op==='unplant') {
    const scene=sceneOf(trial.map,trial.at),anchor=scene.anchor,space=trial.map.sites[trial.at]!.space;
    if (!env.confirmed || !anchor || anchor.section!==trial.at || position(anchor.front)!==position(space.foot))
      return {ok:false,why:'请先回到界灯正面。'};
    if (!removeStake(trial)) return {ok:false,why:'无法安全撤灯。'};
    Object.assign(s,trial);
    return {ok:true,hooks:[{id:'h.unplant.'+env.rev,kind:'unplant',must:true,text:'已撤灯，再次离开后地形将归于黑暗。'}]};
  }
  if (o.op==='plant') {
    const plan=planPlant(trial,lightingKit(trial,kit));
    if ('reason' in plan) {
      const blocked=stakeQuote(trial,kit)(true).needs[0];
      return {ok:false,why:blocked?blocked.what+'（'+blocked.have+' / '+blocked.want+'）':plan.reason};
    }
    action=plan.action;
  }
  if (o.op==='move' && typeof o.to==='string') action={type:'go',to:o.to};
  if (o.op==='annex') action=planRoom(trial,kit,o.annex,clearView(trial,kit)).action;
  if (o.op==='shortcut') action=shortcuts(trial,clearView(trial,kit)).find(x=>x.name===o.name)?.action;
  if (o.op==='act') action=nativeMenu.get(s)?.[Number(String(o.id).split('.')[1])-1];
  if (!action || isWorldAction(action) || action.type==='guest'||action.type==='plant'&&!env.confirmed)
    return {ok:false,why:'当前现场没有这项可执行动作。'};
  if (cityVisit(s.v2) && !cityVisit(s.v2)?.outside) return {ok:false,why:'城内请按街道和门牌行动。'};
  const result=resolveLegacy(trial,action,kit);
  if (!result.turn) return {ok:false,why:result.reason};
  if (cityVisit(s.v2)?.outside && sceneOf(trial.map,trial.at).kind!=='wild')
    return {ok:false,why:'从来路城门返回。'};
  fromNative(trial);
  trial.v2.tick+=result.turn.ticks;
  Object.assign(s,trial);
  return {ok:true,tick:env.tick+result.turn.ticks,hooks:result.turn.text?
    [{id:'h.map.'+env.rev,kind:o.op,must:true,text:result.turn.text}]:[]};
}
function fromNative(s:State) {
  if (!cityVisit(s.v2)) return;
  const {pc,pack}=s.v2;
  pc.hp.cur=s.hp;pc.stamina.cur=s.stamina;
  pack.zhan=s.jug;
  pack.lamp.oilTicks=s.fuel;pack.lamp.lit=s.on;
  const native=new Set(Object.keys(s.charges));
  pack.items=[...pack.items.filter(i=>!native.has(i.id)),...Object.entries(s.charges).flatMap(([id,n])=>n>0?[{id,n}]:[])];
  syncWildFacts(s);
}
function toNative(s:State,kit:Library) {
  const {pc,pack}=s.v2;
  s.hp=pc.hp.cur;s.stamina=pc.stamina.cur;
  s.sanity={current:pc.sanity.cur,recoverableMax:pc.sanity.cap,baseMax:pc.sanity.base};
  s.jug=pack.zhan;s.on=pack.lamp.lit;s.fuel=pack.lamp.oilTicks;
  for (const item of kit.items) s.charges[item.id]=pack.items.find(i=>i.id===item.id)?.n??0;
}
function updateClock(s:State,kit:Library,absolute:number,reg:WorldRegistry) {
  const v=s.v2;
  if (!Number.isSafeInteger(absolute)||absolute<0) throw new Error('世界时间无效。');
  v.tick=absolute;
  const city=reg.cities.get(cityVisit(v)?.city??'');
  const local=absolute*30+v.minute+(city?.clockOffsetMin??0);
  const days=Math.floor(local/1440),m=((local%1440)+1440)%1440;
  const season=Math.floor(days/DAYS_PER_SEASON),count=DEFAULT_SEASONS.length;
  const weather=s.weather[s.map.area.id]!;
  const pad=(n:number)=>String(n).padStart(2,'0');
  Object.assign(v.time,{year:DEFAULT_YEAR+Math.floor(season/count),day:1+((days%DAYS_PER_SEASON)+DAYS_PER_SEASON)%DAYS_PER_SEASON,
    season:DEFAULT_SEASONS[((season%count)+count)%count],tick:Math.floor(m/30),clock:pad(Math.floor(m/60))+':'+pad(m%60),
    clockCity:city?.id??v.time.clockCity,weather:{kind:weather.kind,intensity:weather.intensity,indoor:!!v.where.room}});
  if (cityVisit(v)?.outside) {
    const station=v.where.wild?.stakeId;
    if (station && v.where.zone===station) {
      const stop=s.map.scenes[station]?.anchor;
      if (!stop || !s.map.sites[stop.section]) throw new Error('目的地界灯已经撤除。');
      s.at=stop.section;
      s.map.sites[s.at]!.space.foot={...stop.front};
      s.map.sites[s.at]!.space.facing=stop.facing;
    }
    syncWildFacts(s);
    v.where.lit=light(s,kit).lit?'bright':'pitch';
    v.where.observed=v.party.length>0;
    const stations=v.relics?.stations as Record<string,{lit:boolean;until?:number}>|undefined;
    const life=lightingKit(s,kit).opening.lampLife;
    for (const [id,point] of Object.entries(stations??{})) {
      const anchor=s.map.scenes[id]?.anchor;
      if (!anchor) continue;
      point.until??=absolute+anchor.tick+life-s.ticks;
      point.lit=absolute<point.until;
    }
  }
}

export function worldActs(v:WorldState,kit:Library,reg=scopedRegistry(v),offset=0) {
  const list=opBus(kit).acts(v,reg,offset);
  const visible=list.filter(a=>v.where.zone!=='opening'||a.op?.op==='city'||a.op?.op==='race');
  if (v.where.wild) visible.push(v.where.wild.anchored?
    {id:'',label:'撤下界灯',op:{op:'unplant'}}:{id:'',label:'插灯定路',op:{op:'plant'}});
  // 同一排序用于菜单编号和提示词。压缩提示时先保留现场动作，公会的整本委托簿排后。
  const priority=(a:ActEntry)=>{
    const op=a.op?.op;
    if (!op) return 6;
    if (v.combat?.active && ['attack','shoot','guard','reload','flee','step','aim','protect','heavy'].includes(op)) return 0;
    if (['plant','unplant','camp','outpost','handover','frontier','detour','fight'].includes(op)) return 1;
    if (op==='city') return 2;
    if (v.where.building && ['venue','buy','sell','home','buy_home','rent_home','renovate','study','gamble','press','chips','bill','ticket'].includes(op)) return 3;
    return op==='guild'?5:4;
  };
  return visible.sort((a,b)=>priority(a)-priority(b)).map((a,i)=>({...a,id:'act.'+(offset+i+1)}));
}

function worldIds(s:State,reg:WorldRegistry,current=s.v2.where.settlement??s.v2.where.city,forStat=false) {
  const city=current?reg.cities.get(current):undefined;
  const distId=s.v2.where.district;
  const curDist=city?.districts.find(d=>d.id===distId);
  const adjSet=new Set(curDist?.adj??[]);
  const placeRank=(id:string,district?:string)=>id===distId?0:district===distId?1:district&&adjSet.has(district)||adjSet.has(id)?2:3;
  let addresses:string[];
  if (city) {
    const entries:[string,number][]=[
      ...city.districts.map(d=>[d.id,placeRank(d.id)] as [string,number]),
      ...city.buildings.flatMap(b=>[
        [b.id,placeRank(b.id,b.district)] as [string,number],
        ...(!forStat||s.v2.where.room===b.id+'.i.main'?[[b.id+'.i.main',placeRank(b.id,b.district)] as [string,number]]:[]),
      ]),
      ...city.properties.flatMap(p=>[
        [p.id,placeRank(p.id,p.district)] as [string,number],
        ...(!forStat||s.v2.where.room===p.id+'.i.main'?[[p.id+'.i.main',placeRank(p.id,p.district)] as [string,number]]:[]),
      ]),
      ...city.gates.map(g=>[g.id,placeRank(g.id,g.district)] as [string,number]),
    ];
    entries.sort((a,b)=>a[1]-b[1]);
    addresses=[...new Set(entries.map(e=>e[0]))];
  } else {
    addresses=s.map.sites[s.at]!.exits;
  }
  const local=(id:string)=>!!city?.buildings.some(b=>b.id===id);
  const facKinds=new Set(city?.buildings.flatMap(b=>b.facilities)??[]);
  const localLines=[...reg.lines.values()].filter(l=>!l.retired).sort((a,b)=>{
    const ah=current&&a.stops.some(st=>st.place===current)?0:1;
    const bh=current&&b.stops.some(st=>st.place===current)?0:1;
    return ah-bh;
  }).map(l=>l.id);
  return {places:addresses,cities:[...reg.cities.keys()],spells:[...reg.spells.keys()],races:[...reg.races.keys()],
    lineages:[...reg.races.values()].flatMap(r=>r.lineages?.map(l=>l.id)??[]),deities:[...reg.deities.values()].flatMap(d=>[d.id,...d.aliases.map(a=>a.id)]),
    properties:city?.properties.map(p=>p.id)??[],games:[...reg.casinoGames.values()].filter(g=>local(g.venue)).map(g=>g.id),
    facilities:[...reg.facilities.values()].filter(f=>!f.retired&&(!facKinds.size||facKinds.has(f.kind))).map(f=>f.id),
    jobs:[...reg.jobs.values()].filter(j=>!j.retired&&(!j.city?.length||!current||j.city.includes(current))).map(j=>j.id),
    goods:[...reg.items.keys(),...reg.weapons.keys(),...reg.ammo.keys(),...reg.armor.keys()],
    courses:[...reg.courses.values()].filter(c=>local(c.school)).map(c=>c.id),mods:[...reg.homeMods.keys()],
    lines:localLines,orgs:[...reg.orgs.keys()],presses:[...reg.presses.keys()]};
}

export function exportStatData(s:State,kit:Library,reg=scopedRegistry(s.v2),acts=worldActs(s.v2,kit,reg)):LinkedStat {
  const v=s.v2,where=v.where,pools=worldIds(s,reg,undefined,true);
  // 商铺只带本柜可购买的编号，背包另有 pack 池。全部商品和非本地货架仍可由完整注册表查询。
  const stock=[...new Set(acts.flatMap(({op})=>op?.op==='buy'&&typeof op.item==='string'?[op.item]:[]))];
  if(stock.length) pools.goods=stock;
  const stage=v.combat?.active?['combat']:[];
  const town=reg.cities.get(where.city??where.settlement??'');
  const building=town?.buildings.find(b=>b.id===where.building);
  if (building?.facilities.includes('arena')) stage.push('arena');
  const stat=project({registry:reg,rev:v.rev,base:v.base,mode:'linked',v2:v,acts,...(v.anchor?{anchor:v.anchor}:{}),
    legacy:{pc:v.pc,time:v.time,where,party:v.party,present:v.present,pack:v.pack,_ids:pools,_stage:stage},
    partials:opBus(kit).partials(v,reg)});
  stat.time={...stat.time,clock:v.time.clock,tick:v.time.tick};
  const lost=new Set((v.transport?.lostResidents??[]) as string[]);
  stat.present=stat.present.filter(p=>!lost.has(p.id)&&!v.party.some(x=>x.id===p.id)).map(p=>({...p,
    attitude:p.attitude+(v.attitudes?.[p.id]??0)}));
  if (v.where.tags.includes('detained')&&!stat.where.tags.includes('detained')) stat.where.tags.push('detained');
  const members=retinueModule.read(v).members;
  for (const m of Object.values(members)) {
    if(!m.art||lost.has(m.id)) continue;
    const seen=stat.present.find(x=>x.id===m.id);
    if(seen) seen.art=m.art;
    else if(m.post&&m.post.property===where.building||m.temp) stat.present.push({id:m.id,name:m.name,art:m.art,
      race:m.species??'race.human',role:m.role,attitude:1,talkable:true,secretTag:null,expression:'neutral'});
  }
  stat.hooks=stat.hooks.filter(h=>!v.acknowledged?.includes(h.id));
  if (v.origin) stat._notes=[v.origin,...stat._notes??[]];
  if (where.wild) Object.assign(stat.where,{wild:where.wild,lit:where.lit,observed:where.observed});
  // 超限时先裁历史与辅助，保留在场者与本城核心编号，与 fitStatData 同序（R9-5）。
  const large=()=>Buffer.byteLength(JSON.stringify(stat))>STAT_LIMIT_BYTES;
  if (large()) stat.world.news=stat.world.news.slice(-5).map(({body:_b,...rest})=>rest);
  if (large()) { stat.verdict=stat.verdict.slice(-8); stat.world.secrets=stat.world.secrets.slice(-8); stat.assets.contracts=stat.assets.contracts.slice(-8); }
  if (large()) { stat.world.news=[]; stat._notes=[]; stat.quests=[]; }
  if (large()) {
    const keep=new Set([where.nation,where.city,where.district,where.settlement,where.room,where.building,
      stat.pc.race,stat.pc.lineage,stat.pc.faith.primary,
      ...stat.present.flatMap(p=>[p.id,p.race]),...stat.party.flatMap(p=>[p.id,p.race]),
      ...stat.pack.items.map(i=>i.id),...stat.pack.weapons.map(w=>w.id),...stat.pack.relics.map(i=>i.id),
      ...stat.assets.homes.map(h=>h.id),...stat.assets.courses.map(c=>c.id),
      ...(stat._ids?.courses??[]),...(stat._ids?.games??[]),...(stat._ids?.lines??[]),...(stat._ids?.properties??[]),
      ...(stat._ids?.facilities??[]),...(stat._ids?.deities??[]),...(stat._ids?.spells??[]),...(stat._ids?.foes??[]),
      ...(stat._ids?.places??[])]);
    stat._names=Object.fromEntries(Object.entries(stat._names??{}).filter(([id])=>keep.has(id)));
  }
  if (large()) stat.hooks=stat.hooks.map(({meta,...h})=>h);
  while (large() && stat._acts?.length) stat._acts.pop();
  while (large() && stat.pack.gear?.length) stat.pack.gear.pop();
  if (large() && stat._ids) {
    for (const k of ['goods','jobs','orgs','mods','presses']) if (stat._ids[k]?.length) stat._ids[k]=[];
  }
  if (large()) stat._ids={};
  for (const list of [stat.assets.contracts,stat.assets.courses,stat.assets.bets,stat.assets.bills,stat.assets.debts,
    stat.assets.homes,stat.pack.items,stat.pack.weapons,stat.pack.relics,stat.present]) {
    while (list.length && large()) list.pop();
  }
  // 压缩时商品名可能整组移除。按完整现场菜单的顺序补回仍在编号池内的名称，
  // 用实际序列化字节计费，避免长货架后半段只剩编号。
  // 超长货架先保留现场、人物、物品名称和常用动作，逐步省去远处的目录。
  // 不改完整菜单、原账本、在场者或深度投影，短货架仍沿用常规预算。
  if(stock.length && stat._ids && stat._names) {
    const shelf:Record<string,string>={};
    for(const id of stock) {
      const def=reg.weapons.get(id)??reg.ammo.get(id)??reg.armor.get(id)??reg.items.get(id);
      if(def) shelf[id]=def.name;
    }
    const districts=town?.districts.map(d=>d.id)??[];
    const districtNames:Record<string,string>=Object.fromEntries((town?.districts??[]).map(d=>[d.id,d.name]));
    const ids:IdPools={...stat._ids,goods:stock,...(districts.length?{places:[...new Set([...stat._ids.places??[],...districts])]}:{})};
    const candidate={...stat,_ids:ids,_names:{...stat._names,...districtNames,...shelf}};
    const fits=()=>Buffer.byteLength(JSON.stringify(candidate))<=STAT_LIMIT_BYTES;
    if(!fits()) {
      const keep=new Set([where.nation,where.city,where.settlement,where.district,where.building,where.room,
        stat.pc.race,stat.pc.lineage,stat.pc.faith.primary,...ids.people??[],...ids.pack??[],...ids.foes??[],
        ...ids.courses??[],...ids.homes??[],...districts,...stock]);
      candidate._names=Object.fromEntries(Object.entries(candidate._names).filter(([id])=>keep.has(id)));
      for(const key of ['jobs','mods','deities','presses','facilities','lines','lineages','orgs','games','properties']) {
        if(fits()) break;
        delete ids[key];
      }
      if(!fits()&&candidate._acts&&candidate._acts.length>8) {
        candidate._acts=candidate._acts.slice(0,8);
        ids.acts=candidate._acts.map(a=>a.id);
      }
      if(!fits()&&ids.places) {
        const keepPlaces=new Set([...ids.places.slice(0,8),...districts]);
        ids.places=ids.places.filter(id=>keepPlaces.has(id));
      }
      if(!fits()&&candidate._acts&&candidate._acts.length>4) {
        candidate._acts=candidate._acts.slice(0,4);
        ids.acts=candidate._acts.map(a=>a.id);
      }
      if(!fits()&&ids.places) ids.places=ids.places.slice(0,8);
    }
    if(fits()) Object.assign(stat,candidate);
  }
  const names=stat._names,goods=new Set(stat._ids?.goods);
  if (names && goods.size) {
    let room=STAT_LIMIT_BYTES-Buffer.byteLength(JSON.stringify(stat));
    let comma=Object.keys(names).length?1:0;
    for (const {op} of acts) {
      if (!op) continue;
      for (const id of [op.item,op.weapon,op.ammo,op.armor]) {
        if (typeof id!=='string'||!goods.delete(id)||Object.hasOwn(names,id)) continue;
        const def=reg.weapons.get(id)??reg.ammo.get(id)??reg.armor.get(id)??reg.items.get(id);
        if (!def) continue;
        const bytes=Buffer.byteLength(JSON.stringify({[id]:def.name}))-2+comma;
        if (bytes>room) continue;
        names[id]=def.name;
        room-=bytes;
        comma=1;
      }
    }
  }
  if (large()) {stat._names={};stat.world.cities={};stat.hooks=[];stat.verdict=[];}
  if (large()) {delete stat.depth;delete stat.pc.temper;delete stat.pc.wanted;}
  if (!validateStatData(stat).ok) throw new Error('镜像与世界账本不一致。');
  return stat;
}

export function ackNarratedEvents(v:WorldState,ids:string[]) {
  const n=narrativeOf(v);
  n.hooks=n.hooks.filter(h=>!ids.includes(h.id));
  v.acknowledged=[...new Set([...v.acknowledged??[],...ids])].slice(-96);
  v.narrative={...n};
}
function adoptSnapshot(s:State,a:Extract<WorldAction,{type:'world_adopt'}>,kit:Library,env:OpEnvironment):WorldReceipt {
  const stat=structuredClone(a.stat);
  if (!validateStatData(stat).ok) throw new Error('酒馆快照无效。');
  const old=s.v2,v=structuredClone(old);
  const {time,where,pc,pack,assets,present,party}=stat;
  const anchored=where.wild?.anchored;
  const season=DEFAULT_SEASONS.indexOf(time.season);
  const date=((time.year-DEFAULT_YEAR)*DEFAULT_SEASONS.length+season)*DAYS_PER_SEASON+time.day-1;
  const cityId=where.settlement??where.city??time.clockCity;
  const local=env.registry.cities.get(cityId);
  const minutes=Number(time.clock.slice(3))%30;
  const stamp=(date*TICKS_PER_DAY+time.tick)*30+minutes-(local?.clockOffsetMin??0);
  const absolute=Math.max(0,Math.floor(stamp/30));
  v.minute=((stamp%30)+30)%30;
  if (season<0 || !Number.isSafeInteger(absolute) || !Number.isSafeInteger(time.day) || time.day<1 ||
      time.day>DAYS_PER_SEASON || pc.race&&!env.registry.races.has(pc.race) || where.city&&!env.registry.cities.has(where.city))
    throw new Error('快照的日历或地点无效。');
  Object.assign(v,{time,where,pc,pack,party,present,tick:absolute,anchor:a.anchor});
  v.sanity={...v.sanity,tick:absolute,processed:absolute};
  v.needs={...v.needs,tick:absolute,credited:pc.hunger.mealsToday};
  if (pc.race) v.race={...v.race,applied:pc.race};
  const j=journal(v as CityLedger,absolute);
  j.tick=absolute;
  if (where.settlement && !local) {
    const found=generateSettlement(env.registry,{seed:s.seed,origin:where.settlement,tick:absolute,
      ...(where.city?{city:where.city}:{})});
    found.blueprint.name=(stat as LinkedStat)._names?.[where.settlement]??where.settlement;
    found.ruined=false;
    v.settlements={byId:{...v.settlements?.byId as object,[found.blueprint.id]:found}};
    where.settlement=found.blueprint.id;
  }
  if (where.settlement) where.city=null;
  if (where.wild) {where.city=null;where.settlement=null;}
  const reg=scopedRegistry(v);
  if (where.zone==='opening') delete j.visit;
  else {
    const city=atlas(reg,where.settlement??where.city??(local?.id||reg.cities.keys().next().value!));
    const district=city.districts.some(d=>d.id===where.district)?where.district:null;
    j.visit=landing(city,district,where.building);
    if (where.wild || where.zone==='wild' || where.zone==='sea') {
      const gate=city.gates.find(g=>g.to!=='line');
      j.visit={...landing(city,gate?.district),outside:true,via:gate?.to??'wild',gate:gate?.id??city.id};
    }
    refreshCity(v as CityLedger,reg);
  }
  const n=narrativeOf(old);
  adoptNotes(n,(stat as LinkedStat)._notes,env.rev,v.origin);
  n.hooks=stat.hooks;n.verdict=stat.verdict;n.pcExpression=pc.expression;
  n.pending=stat.pending.map(p=>({...p,op:cleanOp(p.op),createdRev:env.rev}));
  for (const p of n.pending) n.seq=Math.max(n.seq,Number(p.id.replace(/^cf\./,''))||0);
  for (const p of present) {
    n.faces[p.id]=p.expression;
    if (!v.present.some(x=>x.id===p.id)) n.npcs[p.id]={...p,createdRev:env.rev,place:worldPlace(v),memory:[]};
  }
  for (const q of stat.quests) n.quests[q.id]={...q,rev:env.rev};
  v.narrative={...n};
  s.v2=v;
  if (!crossWorldBoundary(s,kit,reg,old)) throw new Error('酒馆快照无法落地。');
  if (anchored!==undefined && cityVisit(s.v2)?.outside) {
    // 降级页只有定路事实，本机重算合法桩位。离线已支付桩价，不再扣物资或时间。
    const stake=sceneOf(s.map,s.at).anchor;
    if (anchored && !stake) {
      const light=lightingKit(s,kit);
      const paid={...light,opening:{...light.opening}};
      delete paid.opening.plant;
      const plan=planPlant(s,paid);
      if ('reason' in plan || 'reason' in plantLamp(s,paid,plan.action,spatial(s.map.sites[s.at]!.space,true)))
        throw new Error('没有安全的界灯落点。');
    }
    if (!anchored && stake && !removeStake(s)) throw new Error('无法恢复撤灯记录。');
    syncWildFacts(s);
  }
  // 精简引擎已支付离线期间的生活开支，补齐其它域时不再扣第二遍。
  env.tick=absolute;
  opBus(kit).advance(env,[]);
  const dest=s.v2 as WorldState & Resident;
  dest.pc=pc;dest.pack=pack;
  const until=(x:string|undefined,fallback:number)=>x&&Number.isSafeInteger(Number(x))?Number(x):fallback;
  dest.economy.bills=assets.bills.filter(x=>!x.id.startsWith('tax.'));
  const tax=assets.bills.filter(x=>x.id.startsWith('tax.'));
  if (tax.length) {
    const own=dest.assets as Partial<StatData['assets']>|undefined;
    const rows=new Map((own?.bills??[]).map(b=>[b.id,b]));
    for(const x of tax) rows.set(x.id,x);
    dest.assets={...own,bills:[...rows.values()]};
  }
  dest.economy.debts=assets.debts.map(d=>{
    const known=dest.economy.debts.find(x=>x.id===d.id);
    const kind=known?.kind??assets.contracts.find(c=>c.id===d.id)?.kind??'loan';
    return {kind,throat:kind==='throat',...known,...d,due:until(d.due,known?.due??absolute+30*TICKS_PER_DAY)};
  });
  for (const c of assets.contracts) if (!dest.economy.contracts.some(x=>x.id===c.id))
    dest.economy.contracts.push({...c,due:until(c.due,0)});
  const homes=dest.housing.homes;
  dest.housing.homes={};
  for (const h of assets.homes) {
    const p=reg.properties.get(h.id);
    if (!p) continue;
    dest.housing.homes[h.id]={key:true,storage:{},paid:0,condition:100,capacity:p.tier*8,guests:[],visitors:[],
      nextTax:absolute+30*TICKS_PER_DAY,proceeds:0,paper:'ct.'+h.id,...homes[h.id],id:h.id,tenure:h.tenure,
      mods:h.mods,slots:Object.fromEntries(h.mods.map((m,i)=>[m,homes[h.id]?.slots[m]??i+1])),
      ...(h.tenure==='rent'?{until:until(h.until,absolute+7*TICKS_PER_DAY)}:{})};
  }
  for (const c of assets.courses) dest.schools.records[c.id]={practice:0,attempts:0,terms:0,pass:false,answer:0,
    ...dest.schools.records[c.id],attended:c.attended,of:c.of,exam:c.exam??'听课'};
  return {verdicts:[{op:'adopt',ok:true,rev:env.rev}],hooks:[],ops:[]};
}

function isWorldAction(a:Action):a is WorldAction & {at?:SceneRef} {return a.type.startsWith('world_');}
function prepareOp(o:WorldOp):WorldOp {
  const clean=cleanOp(o);
  if (o.home && ['buy_home','rent_home','sell_home','renovate'].includes(o.op)) clean.property??=o.home;
  if (clean.op==='gamble' && Number(clean.amount??clean.stake??clean.bet)>5000) clean.op='bet_big';
  return clean;
}

function cityStep(op:WorldOp|undefined) {
  return op?.op==='city' && (op.action==='walk'||op.action==='stairs');
}

export function syncNarrativeOps(s:State,kit:Library,action:WorldAction,env:OpEnvironment):WorldReceipt {
  const bus=opBus(kit),v=s.v2;
  if (action.type==='world_adopt') return adoptSnapshot(s,action,kit,env);
  if (action.type==='world_ack') {
    ackNarratedEvents(v,action.ids);
    return {verdicts:[{op:'ack',ok:true,rev:env.rev}],hooks:[],ops:[]};
  }
  if (action.type==='world_confirm') {
    const item=narrativeOf(v).pending.find(p=>p.id===action.id);
    const {verdict,hooks}=confirmPending(env,bus,action.id,action.accept);
    const n=narrativeOf(s.v2);
    s.v2.narrative={...n,verdict:[verdict]};
    return {verdicts:[verdict],hooks,ops:item?[item.op]:[]};
  }
  const page=action.type==='world_reply'?action:undefined;
  const menu=page?.menu??[];
  const reg=env.registry;
  const list=worldActs(v,kit,reg,menu.length);
  const acts:ActEntry[]=[...menu.map((_,i)=>({id:'act.'+(i+1),label:'现场动作'})),...list];
  const stat=exportStatData(s,kit,reg,acts);
  env.stat=stat;
  const ops=(action.type==='world_op'?[action.op]:action.ops).map(prepareOp);
  // 法术的规模 tier 属于技能参数。先拆出它，随后按 cast 的 1–3 级规则校验。
  let requests=ops.map(o=>{
    if (o.op!=='act') return o;
    const expanded=expandAct(o,acts);
    if (expanded.op==='cast') return {...expanded,tier:o.tier??expanded.tier};
    if (expanded.op==='gamble') return prepareOp(expanded);
    return o;
  });
  // 投影只携带有限大小的提示词词典。账本按本档完整注册表和现场校验。
  const start=v.where.zone==='opening'?ops.find(o=>o.op==='begin'||o.op==='city'&&o.action==='start'):undefined;
  const full=worldIds(s,reg,typeof start?.city==='string'?start.city:undefined);
  const pools={...stat._ids,...availableIds(stat),...full,acts:acts.map(x=>x.id)};
  const all=availableIds({...stat,_ids:pools,present:[...stat.present,...v.present],party:v.party,pack:v.pack});
  Object.assign(pools,all);
  if (page) {
    v.opsHash=page.opsHash;v.textHash=page.textHash;
    if (page.anchor) v.anchor=page.anchor;
    nativeMenu.set(s,menu);
    ackNarratedEvents(v,stat.hooks.map(h=>h.id));
  } else {
    // 地图沿用后端声明的参数模板。Tier 仍由协议和领域确定，绝不从请求读。
    const op=ops[0]!;
    const local=list.find(a=>a.op?.op===op.op && a.op.action===op.action &&
      Object.entries(a.op).every(([k,x])=>a.fields?.[k]!==undefined || op[k]===x));
    if (local && op.op!=='give' && op.op!=='cast' && op.zhan===undefined && op.op!=='act') {
      acts.push({id:'act.local',label:local.label,op});
      requests=[{op:'act',id:'act.local'}];
    }
  }
  const prior=narrativeOf(v);
  // 同一段楼梯也可以从现场 act 菜单发起。按实际动作判定，不能让菜单标签变成待叙正文。
  const localOp=action.type==='world_op'?expandAct(ops[0]!,acts):undefined;
  if (localOp && cityStep(localOp)) ops[0]=localOp;
  const outcome=ingestOps(env,{ops:requests,prose:page?.prose??'',found:page?.found??true,issues:page?.issues??[],raw:''},
    bus,pools,stageOf(stat),()=>worldPlace(env.state.v2 as WorldState),acts,cityStep(localOp));
  const n=outcome.narrative;
  if (!page) n.mapQueue=prior.mapQueue;
  if (page?.hooks) n.hooks=mergeHooks(n.hooks,page.hooks);
  const lost=new Set(s.v2.transport?.lostResidents as string[]??[]);
  for (const id of lost) delete n.npcs[id];
  for (const {op} of outcome.settled) {
    if (op.op==='attitude' && !n.npcs[String(op.who)]) {
      const scores=s.v2.attitudes??={};
      scores[String(op.who)]=Math.max(-3,Math.min(3,(scores[String(op.who)]??0)+Number(op.delta)));
    }
  }
  s.v2.narrative={...n};
  return {verdicts:outcome.verdicts,hooks:outcome.hooks,ops};
}

export function resolve(s:State,a:Action,kit:Library,forecast?:Interval[],revision=s.v2.rev+1):Outcome {
  if (a.at && !sameSceneRef(a.at,sceneRef(s))) return {reason:'stale_scene'};
  const next=structuredClone(s),before=s.v2,base=before.rev;
  const env:OpEnvironment={state:next,registry:scopedRegistry(before),rev:revision,tick:before.tick,seed:s.seed};
  next.v2.rev=revision;next.v2.base=base;
  delete next.v2.anchor;delete next.v2.opsHash;delete next.v2.textHash;delete next.v2.receipt;
  let turn:Turn,receipt:WorldReceipt;
  if (isWorldAction(a)) {
    if (a.type==='world_confirm' && !narrativeOf(before).pending.some(p=>p.id===a.id)) return {reason:'unknown_pending'};
    receipt=syncNarrativeOps(next,kit,a,env);
    const last=receipt.verdicts.at(-1);
    if (a.type==='world_op' && last && !last.ok && !receipt.verdicts.some(v=>v.ok)) return {reason:last.why??'unavailable'};
    // 静默步行照常提交位置、修订和动画路径。跨界、换区及实际事件以本次新回执为准。
    const step=a.type==='world_op'&&cityStep(receipt.ops[0]);
    const label=a.type==='world_op'?OP_INDEX.get(a.op.op)?.label:undefined;
    const text=receipt.hooks.map(h=>h.text).join(' ')||last?.why||(step?'':label||'世界记录已更新。');
    turn={text,from:worldPlace(before),to:worldPlace(next.v2),ticks:env.tick-before.tick,
      souls:next.v2.pack.zhan-before.pack.zhan,sanity:next.v2.pc.sanity.cur-before.pc.sanity.cur};
  } else {
    const result=resolveLegacy(next,a,kit,forecast);
    if (!result.turn) return result;
    // 独立的生成地图也可直接开局。只有成功在该地图上行动才离开选城页。
    if (!cityVisit(before) && before.where.zone==='opening' && a.type!=='guest')
      next.v2.where.zone=next.travel.road?'road':next.map.sites[next.at]!.settled?'town':'wild';
    turn=result.turn;
    receipt={ops:[],hooks:[],verdicts:[{op:a.type,ok:true,rev:revision}]};
    env.tick+=turn.ticks;
    if (cityVisit(before)) {
      fromNative(next);
      next.v2.tick+=turn.ticks;
      if (cityVisit(before)?.outside && sceneOf(next.map,next.at).kind!=='wild') {
        const returned=opBus(kit).route({op:'city'})!.handler(env,{op:'city',action:'return'});
        if (!returned.ok) return {reason:'blocked_layout'};
      }
      finishDepth(env,before,{op:a.type},receipt.hooks,before.tick);
      opBus(kit).advance(env,receipt.hooks);
      if (!turn.text && receipt.hooks.length) turn.text=receipt.hooks.map(h=>h.text).join(' ');
    }
  }
  const state=next.v2;
  state.rev=revision;state.base=base;state.receipt=receipt;
  if (cityVisit(state)) {
    if (!alignRegion(next,kit,scopedRegistry(state))) return {reason:'blocked_layout'};
    toNative(next,kit);
  }
  updateClock(next,kit,env.tick,scopedRegistry(state));
  // 生成地图通过 facts 按当前楼层交接。跨层重放整串回执会把私信和旧屋内容带入新场景。
  if (turn.text && !turn.topic && (a.type==='world_op'||!isWorldAction(a) && cityVisit(state))) queueMapAction(state,revision,turn.text);
  // 第三方资料可能省略可选字段，统一落为无 undefined 的 JSON 值再进入 Journal。
  next.v2=JSON.parse(JSON.stringify(state)) as WorldState;
  commitScene(s,next);
  return {turn};
}
