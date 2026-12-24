import { randomFrom, type Proposal } from '../furniture.ts';
import { assemble, firstSpace, sameName, type Space, type Zone, type Way, type Side } from './space.ts';
import { validateRoads } from '../roads.ts';
import type { Library, Place } from './library.ts';
import { address, connectSections, opposite, registerSection, sideBetween, type SceneIndex } from './scene.ts';
import { validSpace } from './scene-space.ts';
import { buildPassage } from './passage.ts';
import { margin, streetBlock, streetPlan, townOrigin, type District } from './town-layout.ts';
import { connectTown } from './town.ts';
export { address } from './scene.ts';

export type Site={
  id:string; scene:string; x:number; y:number; name:string; detail:string; template:string;
  settled:boolean; exits:string[]; kind:string; space:Space;
  nodeSeats?:import('./wild-layout.ts').WildNodeSeat[];
  added?:true;sunrise?:number;district?:District;
};
export type Region=SceneIndex & {
  wildHistory?:import('./wild-layout.ts').WildHistory;
  start:string; area:Library['regions'][number]; sites:Record<string,Site>;
};

export function pickFrom(seed:string) {
  const roll=randomFrom(seed);
  return <T>(list:readonly T[]):T=>{
    if (!list.length) throw new Error('内容库缺少可选条目');
    return list[roll(list.length)]!;
  };
}

const offsets=[[0,-1],[1,0],[0,1],[-1,0]] as const;
type Slot={x:number;y:number;from?:Site};
export function toward(a:Slot,b:Slot):Side {
  return sideBetween(a,b);
}
export function openings(map:Region,origins:Site[]) {
  const used=new Set(Object.values(map.sites).map(site=>site.x+','+site.y));
  return origins.flatMap(from=>from.kind==='room'?[]:offsets.map(([dx,dy])=>({from,x:from.x+dx,y:from.y+dy}))
    .filter(p=>!used.has(p.x+','+p.y)));
}

// 内容库允许长说明和标点。只有自动生成的名字需要取短名，玩家确认的原名直接使用。
function labelFor(text:string,limit:number,fallback:string,index=1) {
  const base=text.normalize('NFC').replace(/[^\p{L}\p{N}·]+/gu,' ').trim() || fallback;
  const suffix=index===1?'':' '+index;
  return Array.from(base).slice(0,limit-suffix.length).join('').trimEnd()+suffix;
}
function unused(used:Set<string>,label:(n:number)=>string,start=1) {
  let name=label(start);
  for (let n=start+1;used.has(sameName(name));n++) name=label(n);
  return name;
}

export function streetName(map:Region,part:Place,pick:ReturnType<typeof pickFrom>) {
  const used=new Set(Object.values(map.sites).map(s=>sameName(s.name)));
  const names=map.area.stems.map(stem=>labelFor(stem+part.name,20,'路口')).filter(n=>!used.has(sameName(n)));
  if (names.length) return pick(names);
  return unused(used,n=>labelFor(part.name,20,'路口',n),used.size+1);
}

export function place(map:Region,seed:string,{x,y,from}:Slot,part:Place,name?:string,decor?:unknown) {
  const id=address(seed,x+','+y);
  const label=name??streetName(map,part,pickFrom(id));
  if (map.sites[id] || Object.values(map.sites).some(s=>s.x===x && s.y===y)) throw new Error('地址已经占用');
  const town=part.kind==='town';
  const scene=address(seed,town?'town':'scene/'+id);
  const site:Site={id,scene,x,y,template:part.id,name:label,detail:part.detail,settled:part.kind!=='wild',exits:[],
    kind:part.kind,space:firstSpace(id,label,part.kind,part.furniture,decor,
      from && part.kind==='room'?toward({x,y},from):undefined)};
  map.sites[id]=site;
  // 地区坐标只用于选址。街上的楼层与侧翼也要落在自己的街区内，独立房间另起原点。
  registerSection(map,site,seed,town?townOrigin(x,y):{x:0,y:0,z:0});
  if (from) connectSections(map,from,site);
  return site;
}

// 城门、集市和河岸以出城方向为基准，街区从同一个地区种子确定。房间的另一扇门独立编号。
export function generateMap(seed:string,kit:Library,area?:string):Region {
  const pick=pickFrom(seed+'/land');
  const chosen=pick(kit.regions);
  const map:Region={start:'',area:structuredClone(area?kit.regions.find(r=>r.id===area)!:chosen),sites:{},scenes:{},routes:{}};
  const all=()=>Object.values(map.sites);
  const grow=(kind:string,slot:Slot,district?:District)=>{
    const parts=kit.places.filter(p=>p.kind===kind);
    const landmark=district==='market'?'stall':district==='quay'?'barrow':undefined;
    const desired=landmark?parts.filter(p=>p.landmark===landmark):[];
    const other=parts.filter(p=>p.id!==slot.from?.template);
    const site=place(map,seed,slot,pick(desired.length?desired:other.length?other:parts));
    if (district) streetBlock(site,district);
    return site;
  };
  const plan=streetPlan(seed),{along,flank,slot,reserved}=plan;
  const start=grow('town',plan.gate,'gate');
  map.start=start.id;
  grow('wild',{from:start,...plan.wild});
  grow('room',{from:start,...plan.inn});
  const blocks=new Map<District,Site>([['gate',start]]);
  for (const {district,x,y,from} of plan.rows)
    blocks.set(district,grow('town',{from:blocks.get(from)!,x,y},district));
  const market=blocks.get('market')!,bridge=blocks.get('bridge')!,arcade=blocks.get('arcade')!;
  let rear=arcade;
  for (let i=plan.market-1;i>=1;i--) {
    rear=grow('town',{from:rear,...slot(i,1)},'lane');
    if (i===1 || pick([false,true]))
      connectSections(map,rear,blocks.get(i===1?'avenue':'lane')!);
  }
  const through=grow('room',{from:bridge,...plan.shop});
  connectSections(map,arcade,through);
  if (plan.extra) grow('room',{from:market,...plan.extra});
  const reserves=[reserved,slot(1,-1)];
  const frontier=(origins:Site[])=>openings(map,origins).filter(p=>!reserves.some(q=>p.x===q.x && p.y===q.y));
  const wild=()=>all().filter(s=>!s.settled);
  const extent=pick([5,6,7,8,9]);
  for(let i=1;i<extent;i++) {
    const edge=frontier(wild());
    grow('wild',pick(edge));
  }
  for (const a of all()) for (const b of all()) {
    if (a.id>=b.id || a.kind!=='wild' || b.kind!=='wild' || a.exits.includes(b.id)) continue;
    if (Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1 && pick([true,false])) connectSections(map,a,b);
  }
  stack(start,kit,opposite[along]);
  stack(blocks.get('avenue')!,kit,undefined,opposite[flank]);
  for (const site of all()) if (site.kind==='room') stack(site,kit);
  validateRoads(map.sites,map.start);
  connectTown(map,bridge,blocks.get('quay')!,along,flank);
  return map;
}

const layoutFor=(furniture:string[]):Proposal=>({furniture:furniture as Proposal['furniture'],rules:[]});
export function completeZones(kit:Library,seed:string,zones:Zone[]):Zone[] {
  return zones.map(zone=>{
    if (zone.layout) return zone;
    const match=kit.rooms.filter(r=>r.styles.includes(zone.style));
    const room=pickFrom(seed+'/'+zone.id)(match.length?match:kit.rooms);
    return {...zone,layout:layoutFor(room.furniture)};
  });
}

export const stockRoomName=(name:string,index=1)=>labelFor(name,18,'房间',index);
export const roomName=(name:string,used:Set<string>)=>unused(used,n=>stockRoomName(name,n));

// 同一个建造器也给没有模型的旅程使用。楼层用途和家具来自内容库，方向、邻接关系随地点变化。
function stack(site:Site,kit:Library,gallery?:Side,cellar?:Side) {
  const pick=pickFrom(site.id+'/levels');
  const compass=['east','west','north','south'] as const;
  const zones:Zone[]=[];
  const used=new Set([sameName(site.name)]);
  const purposes=new Map<string,string>();
  const add=(way:Way,from='entry')=>{
    const level=way==='up'||way==='down'?way:'side';
    const choices=kit.rooms.filter(r=>r.levels.includes(level));
    const living=choices.filter(r=>r.furniture.includes('cot'));
    const group=site.kind==='room' && way==='up' && living.length?living:choices;
    const fresh=group.filter(r=>!used.has(sameName(stockRoomName(r.name))));
    const part=pick(fresh.length?fresh:group);
    const name=roomName(part.name,used);
    used.add(sameName(name));
    const id='z'+zones.length;
    if (name!==part.name) purposes.set(id,part.name);
    zones.push({id,name,way,from,style:pick(part.styles),layout:layoutFor(part.furniture)});
    return id;
  };
  // 普通房间在初次生成时就有机会留下记号。入口家具只在建图时为新通路让位。
  const root=site.kind==='room'?layoutFor(kit.places.find(p=>p.id===site.template)!.furniture!):undefined;
  if (root) {
    const entry=site.space.decks[0]!;
    entry.halfWidth=5+pick([0,1]);
    entry.halfDepth=4+pick([0,1]);
    const above=add('up');
    add(pick(compass),above);
    if (pick([true,false])) add('down');
  } else if (cellar) add('down');
  else {
    const high=add('up'),low=add('down');
    add(pick(compass),high);
    add(pick(compass),low);
    if (gallery) add(gallery);
  }
  if (kit.signs.length) for (const z of zones) {
    if (randomFrom(site.id+'/'+z.id)(3)===0 && z!==zones[0]) continue;
    z.clues=[{on:pick(z.layout!.furniture),sign:pick(kit.signs).id,leads:z.from}];
  }
  for (let n=0;n<12;n++) {
    const space=structuredClone(site.space);
    const built=assemble(space,site.id+'/'+n,zones,root);
    if (built && cellar) {
      // 主街的三面接路，沿空余一面下到库房。换侧后重新校验两个门口和楼下物件。
      const link=space.links[0]!,low=space.decks[1]!;
      link.side=cellar;
      link.path=buildPassage(margin(low,cellar),cellar,'stairs').steps.map(s=>s.p).reverse();
    }
    if (built && validSpace(space)) {
      for(const deck of space.decks) {
        const purpose=purposes.get(deck.id);
        if (purpose) deck.purpose=purpose;
      }
      site.space=space;
      return;
    }
    if (n>=3 && root && zones.length>1) zones.pop();
    if (n>=3 && gallery && zones.length>3) zones.splice(zones.length-2,1);
  }
  throw new Error('无法为聚落保留通路 '+site.id);
}

import { buildWilderness } from './wild-layout.ts'
import type { SceneWork } from './scene-transition.ts'
import { axis, machinery } from './passage.ts'
import type { Deck, Point, Link } from './space.ts'

// #510 量的是入口至首个坡顶的主轴净跨。实测视宽约 20.61 格，按 22 格留余量，
// 另扣两端各 7 格落地偏移。在入口和岔路间铺一段带侧坪的宽路，不改流向与高桥。
export function buildS4Wilderness(work:SceneWork) {
  const plan=(work.s.v2?.delve as import('./delve.ts').DelveState|undefined)?.active?.plan
  if(!buildWilderness(work,plan,(site,seats)=>{site.nodeSeats=seats}))return false
  for(const site of work.sites){
    const space=site.space
    const {entry='entry',fork='fork',peak:top='peak'}=space.semantic?.legacy??{}
    const peak=space.decks.find(d=>d.id===top)
    if(space.semantic){
      const route=space.semantic.main
      const start=space.decks.find(d=>d.id===entry)
      if(!peak||!start||route[0]!==entry||!route.includes(fork)||!route.includes(top)||
        route.slice(1).some((to,i)=>!space.links.some(l=>l.from===route[i]&&l.to===to)))return false
      const dx=Math.abs(peak.x-start.x)-(peak.halfWidth??4)-(start.halfWidth??4)
      const dz=Math.abs(peak.z-start.z)-(peak.halfDepth??3)-(start.halfDepth??3)
      if(Math.max(dx,dz)<4*27.2)return false
      continue
    }
    const first=space.links.find(l=>l.from==='entry'&&l.to==='fork')
    if(!peak||!first)return false
    const [dx,dz]=axis[first.side]
    const shift=Math.max(0,4*22+14-peak.x*dx-peak.z*dz)
    if(!shift)continue
    const move=(p:Point)=>{p.x+=shift*dx;p.z+=shift*dz}
    for(const d of space.decks)if(d.id!=='entry'){
      move(d)
      for(const m of d.marks??[]){move(m);move(m.front)}
    }
    for(const c of space.covers??[])move(c)
    for(const b of space.barriers??[])if(b.deck!=='entry')move(b)
    for(const l of space.links)if(l!==first){
      for(const p of l.path)move(p)
      // 折返梯的分数坐标平移后可能相差一个浮点单位。按新门槛重造整段，保留严格逐步校验。
      const rig=machinery(l)
      if(rig)l.path=rig.steps.map(step=>step.p)
    }
    const base=first.path[0]!,last=first.path.length-1+shift
    const at=(n:number)=>({x:base.x+dx*n,y:base.y,z:base.z+dz*n})
    const path=(from:number,to:number)=>Array.from({length:to-from+1},(_,i)=>at(from+i))
    if(last<14)first.path=path(0,last)
    else{
      const midpoint=Math.floor(last/2),span=Math.min(6,midpoint-3)
      const deck:Deck={...at(midpoint),id:'approach',name:pickFrom(work.layout.id)(['旧石路的避风坪','风蚀浅湾','碎岩分水岭']),
        style:'wild',halfWidth:dx?span:5,halfDepth:dz?span:5,layout:{version:2,items:[],fallback:false}}
      const second:Link={...first,from:deck.id,path:path(midpoint+span,last)}
      first.to=deck.id;first.path=path(0,midpoint-span)
      space.links.push(second);space.decks.push(deck)
    }
  }
  return true
}
