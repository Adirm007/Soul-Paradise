import { standTogether } from './company.ts';
import { consume } from './expedition.ts';
import { litStakeTiles, stake } from './illumination.ts';
import type { Library } from './library.ts';
import { axis, clearStep, fitsLinks, type Barrier } from './passage.ts';
import { hasLayout, opposite, routesFrom, sameSceneRef, sceneOf, sceneRef, type SceneRef } from './scene.ts';
import { fitsNeighbors, landingAt, sectionFits, spaceInteractions, validSpace } from './scene-space.ts';
import { atDeck, board, gate, navigation, onFloor, position, roomPosition, same, spatial,
  type Point, type Side, type Space } from './space.ts';
import type { State } from './simulation.ts';

// 玩家只交现场与意向落点。光程、花费、朝向、保留范围和操作面重新从所处世界求出。
export type Plant={type:'plant';at:SceneRef;deck:string;to:string};
export type LampSeat={deck:string;foot:Point;front:Point;facing:Side;lift:number;radius:number;remaining:number;litTiles:string[]};
export type PlantPreview=LampSeat & {
  name:string;scope:string;location:string;souls:number;ticks:number;item:{id:string;name:string;count:number}|null;
};
type Plan={reason:string}|{action:Plant;preview:PlantPreview};
type View=ReturnType<typeof spatial>;
const sides:Side[]=['north','east','south','west'];
const point=({x,y,z}:Point):Point=>({x,y,z});
export const plantScope=(name:string)=>'整片'+name+'，含片内支路和附属建筑，止于通往城镇或邻地的边界。';
const pedestal=(foot:Point):Barrier=>({...point(foot),kind:'lantern',height:1.2,width:.48,depth:.48});

function reserved(s:State,space:Space,view:View) {
  const deck=atDeck(space)!;
  const points=spaceInteractions(space).filter(f=>f.deck===deck.id).flatMap(f=>[f.front,f.at]);
  for (const link of space.links) points.push(link.path[0]!,link.path.at(-1)!);
  if (deck.id==='entry') {
    points.push(...board(space),...sides.map(side=>gate(space,side)));
    for (const {route,from} of routesFrom(s.map,s.at)) {
      const landing=landingAt(s.map,route,from);
      if (landing) points.push(landing.foot);
    }
  }
  // 角色与未领物不占导航格，也不能在他们脚下打桩。实际视图中的站位与地图相同。
  points.push(...standTogether(s,true,view).actors);
  for (const bed of deck.beds??[]) points.push(bed.end);
  const keys=new Set(points.map(position));
  for (const claim of Object.values(deck.claims??{})) keys.add(claim);
  return keys;
}

// 站在原地伸手插灯。只考虑同层相邻、可从本人脚下迈到的整格地面。
// 先把候选格从邻接图取走再走一遍，避免堵掉唯一退路或切断没有门的岔路。
function leavesRoute(tiles:NonNullable<ReturnType<typeof navigation>>,start:string,skip:string) {
  const seen=new Set([start]);
  for (const key of seen) for (const next of tiles.get(key)!.exits) if (next!==skip) seen.add(next);
  return seen.size+1===tiles.size;
}

export function planPlant(s:State,kit:Library,request?:Plant,view?:View):Plan {
  if (!s.hp) return {reason:'fallen'};
  if (s.travel.road) return {reason:'in_transit'};
  if (request && (!request.at || !sameSceneRef(request.at,sceneRef(s)))) return {reason:'stale_scene'};
  const scene=sceneOf(s.map,s.at),site=s.map.sites[s.at]!;
  if (scene.kind!=='wild' || !hasLayout(s.map,s.at)) return {reason:'unavailable'};
  if (s.troubles[s.at]?.foe?.phase==='active') return {reason:'in_encounter'};
  if (scene.anchor) return {reason:'already_planted'};
  const space=site.space,deck=atDeck(space);
  if (!deck || deck.style!=='wild' || deck.id==='entry' && site.settled || !onFloor(deck,space.foot))
    return {reason:'plant_ground'};
  if (request && request.deck!==deck.id) return {reason:'invalid_target'};
  const {souls=0,ticks=0,item:cost}=kit.opening.plant??{};
  const item=cost && kit.items.find(i=>i.id===cost.id);
  if (souls>s.jug) return {reason:'insufficient'};
  if (cost && (!item || (s.charges[cost.id]??0)<cost.count)) return {reason:'empty'};
  const tiles=navigation(space),start=position(space.foot);
  if (!tiles?.has(start)) return {reason:'blocked_layout'};
  const blocked=reserved(s,space,view?.marks.length?view:spatial(space,true));
  const priority=space.facing?[space.facing,...sides.filter(d=>d!==space.facing)]:sides;
  for (const side of priority) {
    const [dx,dz]=axis[side],front=point(space.foot);
    const foot={x:front.x+dx,y:front.y,z:front.z+dz},to=position(foot);
    if (request && request.to!==to || !tiles.get(start)!.exits.includes(to) || blocked.has(to) ||
        !onFloor(deck,foot) || tiles.get(to)?.deck!==deck.id || !clearStep(front,foot,space.barriers) ||
        !leavesRoute(tiles,start,to)) continue;
    const nextBarriers=[...(space.barriers??[]),pedestal(foot)];
    if (!fitsLinks(space.links,nextBarriers)) continue;
    const trial:Space={...space,barriers:nextBarriers};
    if (!validSpace(trial) || !fitsNeighbors(s.map,s.at,trial)) continue;
    const name=site.name;
    const litTiles=view?litStakeTiles(space,deck,foot,view.tiles):[];
    const preview:PlantPreview={name,scope:plantScope(name),deck:deck.id,foot,front,facing:opposite[side],...stake,
      location:deck.name+' · '+roomPosition(foot,deck),remaining:kit.opening.lampLife,litTiles,souls,ticks,
      item:cost && item?{id:item.id,name:item.name,count:cost.count}:null};
    return {action:{type:'plant',at:sceneRef(s),deck:deck.id,to},preview};
  }
  return {reason:'blocked_layout'};
}

// 仅供 resolve 的副本在耗时结算完毕后调用。再次核对眼下的物资、在场者、交互面和通路。
export function plantLamp(s:State,kit:Library,action:Plant,view:View):{reason:string}|{preview:PlantPreview;text:string} {
  const plan=planPlant(s,kit,action,view);
  if ('reason' in plan) return plan;
  const {preview}=plan,{foot,front,deck,facing,item,souls}=preview;
  const space=s.map.sites[s.at]!.space;
  (space.barriers??=[]).push(pedestal(foot));
  if (!same(front,space.foot) || !validSpace(space) || !sectionFits(s.map,s.at)) return {reason:'blocked_layout'};
  if (!consume(s,souls)) return {reason:'insufficient'};
  if (item) s.charges[item.id]!-=item.count;
  const anchor={section:s.at,deck,foot:point(foot),front:point(front),facing,tick:s.ticks};
  sceneOf(s.map,s.at).anchor=anchor;
  return {preview,text:'在'+preview.location+'插好了灯。重返时保留'+preview.scope+
    '灯火只照到同层 '+preview.radius+' 格内无遮挡的地方，熄灭后路还在。'};
}
