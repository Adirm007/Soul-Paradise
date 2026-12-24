import type {FloorPlan} from './depth-types.ts'
import {pickFrom,type Site} from './map.ts'
import {opposite,routesFrom,type SceneLayout} from './scene.ts'
import type {SceneWork} from './scene-transition.ts'
import {navigation,position,halfWidth,halfDepth,type Point,type Space} from './space.ts'
import {wildBiome} from '../../web/world/landscape.js'
import {generateWildV4,type Biome,type Semantic} from './procgen/wild-v4.ts'
import {buildWilderness as buildLegacy} from './procgen/wild-v3.ts'
import {code,type Signature} from './procgen/dedupe.ts'
export {streamAt} from './procgen/wild-v3.ts'
export {generateWildV4}

export type WildNodeSeat={deck:string;foot:Point;node?:string;room?:string};
export function wildNodeSeats(space:Space,delve?:FloorPlan):WildNodeSeat[] {
  const tiles=navigation(space);
  if(!tiles) return [];
  const used=new Set([position(space.foot),...space.decks.flatMap(d=>(d.marks??[]).map(m=>position(m.front)))]);
  const decks=space.decks.filter(d=>d.style==='wild' && d.id!=='entry');
  if(!decks.length) return [];
  const seats:WildNodeSeat[]=[];
  const nodes=delve?.nodes??decks.map(d=>({id:'',room:d.id}));
  const rooms=new Map(delve?.rooms.map((room,i)=>[room.id,room.kind==='boss'?space.semantic?.dungeon?.boss??'peak':
    room.id===delve.stairs.down?space.semantic?.dungeon?.down??'summit':decks[i%decks.length]!.id]));
  for(const node of nodes) {
    const deck=rooms.get(node.room)??node.room;
    const d=decks.find(q=>q.id===deck);
    if(!d) continue;
    const cells=[...tiles.values()].filter(p=>p.deck===deck && !used.has(p.key) &&
      Math.abs(p.x-d.x)<halfWidth(d) && Math.abs(p.z-d.z)<halfDepth(d) && p.x!==d.x && p.z!==d.z);
    if(!cells.length) continue;
    const {x,y,z,key}=pickFrom((delve?.seed??'harvest')+'/'+node.room+'/'+node.id)(cells);
    used.add(key);
    seats.push({deck,foot:{x,y,z},...(delve?{node:node.id,room:node.room}:{})});
  }
  return seats;
}


// 现场与灯桩共用同一个布局编号。区段释放时只留计数与不可逆的相似度特征。
export type WildLayout=SceneLayout & {
  generatorVersion?:3|4; seed?:string; semantic?:Semantic; serial?:number
}
export type WildHistory=Partial<Record<Biome,{next:number;recent:Signature[]}>>
export function buildWilderness(work:SceneWork,delve?:FloorPlan,onNodes?:(site:Site,seats:WildNodeSeat[])=>void){
  const {s,scene}=work,layout=work.layout as WildLayout
  if(layout.generatorVersion===3||scene.anchor&&!layout.generatorVersion)return buildLegacy(work,delve,onNodes)
  for(const site of work.sites){
    const ground=s.map.area.ground
    const exits=routesFrom(s.map,site.id)
    const via=exits.find(e=>e.route.id===layout.via)??exits[0]
    const seed=layout.seed??layout.id+'/'+site.id+(delve?'/'+delve.seed+'/'+delve.floor:'')
    const biome=layout.semantic?.biome??wildBiome(layout.id,ground) as Biome
    const history=s.map.wildHistory??={}
    const counter=history[biome]??={next:0,recent:[]}
    const serial=layout.serial??(delve?code(seed):counter.next)
    const result=generateWildV4(seed,biome,ground,{serial,region:s.seed+'/'+s.map.area.id,
      recent:delve?[]:counter.recent,name:site.name,...(via?{along:opposite[via.from.side]}:{}),
      exits:exits.map(e=>({id:e.route.id,side:e.from.side})),...(layout.semantic?{retry:layout.semantic.retry}:{})})
    if(!delve&&layout.serial===undefined){
      counter.next++
      counter.recent.push(result.fingerprint)
      if(counter.recent.length>64)counter.recent.shift()
    }
    Object.assign(layout,{generatorVersion:4,semantic:result.semantic,serial,seed})
    site.space=result.space
    layout.origins[site.id]={x:0,y:0,z:0}
    onNodes?.(site,wildNodeSeats(site.space,delve))
  }
  return true
}
