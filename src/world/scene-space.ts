import { footprint } from '../furniture.ts';
import { componentFrame, doorMounts, projectStreetStream } from './components.ts';
import { streamFor } from './scene-surfaces.ts';
import { streetProfiles } from '../../web/world/scene-assets/layout.js';
import { axis, bodyHeight, clearStep, fitsLinks, scaleY, machinery, sectionBounds, separate, slabDepth, type Barrier, type Cover } from './passage.ts';
import { atDeck, cell, crossingIndex, extensionTiles, gate, halfDepth, halfWidth, navigation, onFloor, position, sideLanes,
  same, validDeck, type Deck, type Point, type Side, type Space, type spatial } from './space.ts';
import { hasLayout, opposite, routesFrom, sceneOf, sceneRef, type Endpoint, type PassageEnd, type SceneRoute } from './scene.ts';
import type { Region, Site } from './map.ts';
import type { State } from './simulation.ts';

const point=({x,y,z}:Point):Point=>({x,y,z});
const round=(n:number)=>Math.round(n*100000)/100000+0;
const shift=(p:Point,d:Point,sign=1):Point=>({
  x:round(p.x+sign*d.x),y:round(p.y+sign*d.y),z:round(p.z+sign*d.z),
});
export function siteOrigin(map:Region,siteId:string) {
  const origin=sceneOf(map,siteId).layout?.origins[siteId];
  if (!origin) throw new Error('此区段还没有落位');
  return point(origin);
}
export const worldPoint=(map:Region,siteId:string,p:Point)=>shift(p,siteOrigin(map,siteId));
export const localPoint=(map:Region,siteId:string,p:Point)=>shift(p,siteOrigin(map,siteId),-1);

export type Bearing=Point & {
  deck:string|null;kind:'floor'|'street'|'hall'|'stairs'|'straight'|'ladder';
  link:number|null;step:number|null;phase:string;climbing:boolean;
};
// 以实际可站的楼面或踏段查询人物脚点。光照、画质、镜头都不是选层条件。
export function supportAt(space:Space,foot=space.foot):Bearing|undefined {
  const tile=navigation(space)?.get(position(foot));
  if (!tile) return;
  if (tile.deck) {
    const deck=space.decks.find(d=>d.id===tile.deck)!;
    return {...point(foot),deck:tile.deck,kind:onFloor(deck,foot)?'floor':'street',
      link:null,step:null,phase:'stand',climbing:false};
  }
  for (const [link,l] of space.links.entries()) {
    if (l.closed) continue;
    const step=crossingIndex(l,position(foot));
    if (step<1 || step>=l.path.length-1) continue;
    const phase=l.kind==='curve'?'curve':machinery(l)?.steps[step]?.section??'hall';
    return {...point(foot),deck:null,kind:l.access??'hall',link,step,phase,
      climbing:phase==='climb' || phase==='grasp'};
  }
}

export type SupportSurface=Point & {
  deck:string|null;link:number|null;kind:'floor'|'street'|'hall'|'landing'|'tread'|'rung'|'base'|'hatch';
  width:number;depth:number;thickness:number; yaw?:number; run?:number;
};
// 这些面与导航使用同一原点，y 是承载面的顶面。D/E 可在这份列表上附加组件和实际遮雨面。
export function spaceSurfaces(space:Space):SupportSurface[] {
  const surfaces:SupportSurface[]=[];
  for (const d of space.decks) {
    surfaces.push({...point(d),deck:d.id,link:null,kind:'floor',width:2*halfWidth(d)+1,depth:2*halfDepth(d)+1,thickness:slabDepth});
    for (const p of extensionTiles(d)) surfaces.push({...point(p),deck:d.id,link:null,kind:'street',width:1,depth:1,thickness:slabDepth});
  }
  for (const [link,l] of space.links.entries()) {
    if(l.curve){
      for(const [i,p] of l.path.slice(1,-1).entries()){
        const a=l.path[i]!,b=l.path[i+2]!,{nx,nz,width}=l.curve.sections[i+1]!;
        const run=Math.hypot(b.x-a.x,b.z-a.z)/2;
        surfaces.push({...point(p),deck:null,link,kind:'hall',width,depth:run,yaw:Math.atan2(-nz,nx),run,thickness:slabDepth});
      }
      continue;
    }
    const rig=machinery(l);
    if (!rig) {
      for (const p of l.path.slice(1,-1)) surfaces.push({...point(p),deck:null,link,kind:'hall',width:l.broad && !axis[l.side][0]?3:1,depth:l.broad && !axis[l.side][1]?3:1,thickness:slabDepth});
      continue;
    }
    for (const s of rig.surfaces) {
      if (s.part==='frame' || s.part==='beam' || s.part==='back') continue;
      surfaces.push({...point(s),deck:null,link,kind:s.part,width:s.width,depth:s.depth,thickness:s.thickness});
    }
  }
  return surfaces;
}

export type InteractionFace={deck:string;kind:'item'|'mark'|'bed'|'portal';id:string;at:Point;front:Point};
export function spaceInteractions(space:Space):InteractionFace[] {
  const faces:InteractionFace[]=[];
  for (const d of space.decks) {
    for (const item of d.layout.items) faces.push({deck:d.id,kind:'item',id:item.id,
      at:cell(d,item.x,item.y),front:cell(d,...footprint(item).front)});
    for (const m of d.marks??[]) faces.push({deck:d.id,kind:'mark',id:m.role,at:point(m),front:point(m.front)});
    for (const [i,b] of (d.beds??[]).entries()) faces.push({deck:d.id,kind:'bed',id:String(i),at:point(b),front:point(b.front)});
  }
  for (const [id,p] of Object.entries(space.portals??{}))
    faces.push({deck:p.deck,kind:'portal',id,at:point(p.foot),front:point(p.foot)});
  return faces;
}

// 楼板底与踏段之间也要够高。上层在当前镜头不可见时，仍然参加碰撞和遮雨。
export function validSpace(space:Space) {
  if (!space.decks.some(d=>d.id==='entry') || !space.decks.every(d=>validDeck(space,d))) return false;
  const tiles=navigation(space);
  if (!tiles?.has(position(space.foot)) || !fitsLinks(space.links,space.barriers)) return false;
  if (spaceInteractions(space).some(f=>tiles.get(position(f.front))?.deck!==f.deck)) return false;
  const slabs:Barrier[]=spaceSurfaces(space).filter(s=>!!s.deck).map(s=>({
    x:s.x,y:s.y-s.thickness/scaleY(space),z:s.z,kind:'slab',width:s.width,depth:s.depth,height:s.thickness,
  }));
  if (space.links.some(l=>[l.path,...sideLanes(l)].some(path=>path.some((p,i)=>
    !clearStep(path[i-1]??p,p,slabs,scaleY(space)) || path!==l.path && !clearStep(l.path[i+1]!,p,slabs,scaleY(space)))))) return false;
  // 已关的地门可以再次打开。验收建造时要查整条原路，通行时仍用上面的现状图。
  const open=space.links.some(l=>l.closed)?navigation({...space,links:space.links.map(({closed,...l})=>l)}):tiles;
  if (!open) return false;
  const seen=new Set([position(space.foot)]);
  for (const key of seen) for (const next of open.get(key)!.exits) seen.add(next);
  return seen.size===open.size;
}

export type Landing={deck:string;foot:Point;facing:Side;offset:number};
export function landingAt(map:Region,route:SceneRoute,end:Endpoint):Landing|undefined {
  if (!hasLayout(map,end.site)) return;
  const {space}=map.sites[end.site]!;
  const explicit=space.portals?.[route.id];
  const deck=space.decks.find(d=>d.id===(explicit?.deck??'entry'));
  if (!deck) return;
  const foot=point(explicit?.foot??gate(space,end.side));
  const [dx,dz]=axis[end.side];
  return {deck:deck.id,foot,facing:explicit?.facing??opposite[end.side],
    offset:(foot.z-deck.z)*dx-(foot.x-deck.x)*dz};
}
export function validLanding(space:Space,place:Landing) {
  const tiles=navigation(space);
  const tile=tiles?.get(position(place.foot));
  return !!tile && tile.deck===place.deck && tile.exits.some(key=>tiles!.get(key)?.deck===place.deck);
}

// 新增门、侧翼、街道后从本区段重查所有门前和相邻实体。未生成的野地没有可比的坐标。
export function sectionFits(map:Region,id:string) {
  if (!hasLayout(map,id)) return false;
  const {space}=map.sites[id]!;
  const tiles=navigation(space),addresses=new Set<string>();
  if (!tiles) return false;
  for (const {route,from} of routesFrom(map,id)) {
    const landing=landingAt(map,route,from);
    if (!landing) return false;
    const key=position(landing.foot),tile=tiles.get(key);
    if (tile?.deck!==landing.deck || addresses.has(key) ||
        !tile.exits.some(next=>tiles.get(next)?.deck===landing.deck)) return false;
    addresses.add(key);
  }
  return fitsNeighbors(map,id,space);
}

// 只复核本区段新增加的体积与邻区的关系。问路时的候选还没有家具或真实门牌。
export function fitsNeighbors(map:Region,id:string,trial:Space) {
  const envelope=(section:string)=>{
    const space=section===id?trial:map.sites[section]!.space;
    const clearances:Barrier[]=spaceSurfaces(space).filter(s=>!!s.deck).map(s=>({
      x:s.x,y:s.y-s.thickness/scaleY(space),z:s.z,kind:'slab',width:s.width,depth:s.depth,height:s.thickness+bodyHeight,
    }));
    return sectionBounds(siteOrigin(map,section),[...clearances,...(space.barriers??[])],space.links);
  };
  const others=sceneOf(map,id).sections.filter(other=>other!==id);
  if (!others.length) return true;
  const own=envelope(id);
  return others.every(other=>hasLayout(map,other) && separate(own,envelope(other)));
}

function pavement(site:Site,id:string,deck:string) {
  return site.space.decks.find(d=>d.id===deck)?.extensions?.[id]??[];
}
export function seamPoint(map:Region,route:SceneRoute,end:Endpoint,landing:Landing) {
  const path=pavement(map.sites[end.site]!,route.id,landing.deck);
  return point(path.at(-1)??landing.foot);
}

// 两侧各自保存从门前到接缝的铺面。两端最后一格的边重合，格心相距一格，
// 起终点从任何一边倒序读取都只有一份。校验跨边时，两侧的障碍物均在本侧坐标验算。
export function sharedEdge(map:Region,route:SceneRoute) {
  const {a,b}=route;
  if (route.kind!=='street' || map.sites[a.site]?.scene!==map.sites[b.site]?.scene ||
      opposite[a.side]!==b.side) return;
  const first=landingAt(map,route,a),last=landingAt(map,route,b);
  if (!first || !last) return;
  const path=(end:Endpoint,p:Landing)=>[p.foot,...pavement(map.sites[end.site]!,route.id,p.deck)];
  const left=path(a,first),right=path(b,last);
  const valid=(end:Endpoint,landing:Landing,points:Point[])=>{
    const tiles=navigation(map.sites[end.site]!.space);
    return points.every((p,i)=>{
      const tile=tiles?.get(position(p));
      return tile?.deck===landing.deck && (!i || tile.exits.includes(position(points[i-1]!)));
    });
  };
  if (!valid(a,first,left) || !valid(b,last,right)) return;
  const p=worldPoint(map,a.site,left.at(-1)!),q=worldPoint(map,b.site,right.at(-1)!);
  const [dx,dz]=axis[a.side];
  if (q.x-p.x!==dx || q.z-p.z!==dz || p.y!==q.y) return;
  for (const end of [a,b]) {
    if (!clearStep(localPoint(map,end.site,p),localPoint(map,end.site,q),map.sites[end.site]!.space.barriers)) return;
  }
  return {a:p,b:q,center:{x:p.x+dx/2,y:p.y,z:p.z+dz/2},side:a.side};
}

export function joinStreet(map:Region,route:SceneRoute) {
  const {a,b,id}=route;
  const left=landingAt(map,route,a),right=landingAt(map,route,b);
  if (route.kind!=='street' || !left || !right || opposite[a.side]!==b.side) return false;
  const start=worldPoint(map,a.site,left.foot),end=worldPoint(map,b.site,right.foot);
  const [dx,dz]=axis[a.side];
  const ahead=(end.x-start.x)*dx+(end.z-start.z)*dz;
  const across=(end.z-start.z)*dx-(end.x-start.x)*dz;
  if (start.y!==end.y || !Number.isSafeInteger(ahead) || !Number.isSafeInteger(across) ||
      ahead<1 || across && ahead<3) return false;
  const split=Math.floor((ahead-1)/2);
  const near:Point[]=[],far:Point[]=[];
  const step=(forward:number,offset:number)=>({x:start.x+forward*dx-offset*dz,y:start.y,z:start.z+forward*dz+offset*dx});
  for (let i=1;i<=split;i++) near.push(step(i,0));
  for (let j=1;j<=Math.abs(across);j++) near.push(step(split,j*Math.sign(across)));
  for (let i=ahead-1;i>split;i--) far.push(step(i,across));
  const link=(end:Endpoint,p:Landing,points:Point[])=>{
    const deck=map.sites[end.site]!.space.decks.find(d=>d.id===p.deck)!;
    const previous=deck.extensions;
    deck.extensions={...previous,[id]:points.map(v=>localPoint(map,end.site,v))};
    return ()=>{if (previous) deck.extensions=previous;else delete deck.extensions;};
  };
  const undoA=link(a,left,near),undoB=link(b,right,far);
  if (sharedEdge(map,route) && [a,b].every(end=>validSpace(map.sites[end.site]!.space) && sectionFits(map,end.site))) return true;
  undoB();undoA();
  return false;
}

// 以下只组织可见几何，没有触发器、随机数或时钟。加载器用 layout 和块坐标作缓存键。
export function renderChunks(layout:string,center:Point,facing:Side='south',size=12,radius=1) {
  if (!Number.isSafeInteger(size) || size<1 || !Number.isSafeInteger(radius) || radius<0) return [];
  const [dx,dz]=axis[facing],x=Math.floor(center.x/size),z=Math.floor(center.z/size);
  const chunks=[];
  for (let v=-radius+Math.min(0,dz);v<=radius+Math.max(0,dz);v++) {
    for (let u=-radius+Math.min(0,dx);u<=radius+Math.max(0,dx);u++) {
      const preload=Math.abs(v)>radius || Math.abs(u)>radius;
      chunks.push({id:layout+'/'+(x+u)+','+(z+v),x:x+u,z:z+v,size,preload});
    }
  }
  return chunks;
}

type SectionView={id:string;origin:Point;surfaces:SupportSurface[];covers:Cover[]};
// 各街段在自己的坐标里排一次外墙。邻段只公布无门号、无开口状态的实心轮廓，
// 进入街段才用本段可见的真门替换对应墙面。层内房间、居民、路网均不随屋脊投影。
function frontage(map:Region,part:SectionView) {
  const space=map.sites[part.id]!.space;
  const deck=space.decks.find(d=>d.id==='entry' && d.style==='town');
  if (!deck || !part.surfaces.some(p=>p.deck===deck.id && p.kind==='floor')) return [];
  const edges=routesFrom(map,part.id).flatMap(({route,from})=>{
    const landing=landingAt(map,route,from);
    return landing?.deck===deck.id?[{id:route.id,kind:route.kind,side:from.side,gate:landing.foot,
      open:route.open,locked:route.locked}]:[];
  });
  return streetProfiles(deck,part,edges,doorMounts(space,edges),spaceSurfaces(space),space.links,space.covers??[],streamFor(space));
}
export function visibleEnds(map:Region,at:string,lit:boolean,visited:string[]):PassageEnd[] {
  const deck=atDeck(map.sites[at]!.space);
  if (!deck) return [];
  const known=sceneOf(map,at).layout?.knownExits;
  return routesFrom(map,at).filter(({route,from,to})=>
    (lit || visited.includes(to.site) && known?.includes(route.id)) && landingAt(map,route,from)?.deck===deck.id);
}

type View=ReturnType<typeof spatial>;
export function sceneFrame(s:State,view:View,lit:boolean,ends:PassageEnd[]) {
  const ref=sceneRef(s),{map,at}=s;
  const road=s.travel.road,space=road?.space??map.sites[at]!.space;
  const scene=road?null:sceneOf(map,at);
  const origin=road?{x:0,y:0,z:0}:siteOrigin(map,at);
  const foot=shift(view.foot,origin);
  const visible=new Set(space.links.flatMap((link,i)=>view.links.some(l=>l.from===link.from && l.to===link.to)?[i]:[]));
  const surfaces:SupportSurface[]=lit?spaceSurfaces(space).filter(f=>f.link===null?
    f.deck===view.deck?.id:visible.has(f.link)):view.tiles.map(t=>({
    ...point(t),deck:view.deck?.id??null,link:null,kind:'floor',width:1,depth:1,thickness:slabDepth,
  }));
  const sections:SectionView[]=[{id:ref.section,origin,surfaces,covers:[]}];
  const edges=ends.map(({route,from,to})=>{
    const landing=landingAt(map,route,from)!;
    const approach=seamPoint(map,route,from,landing);
    const continuous=route.kind==='street';
    const target=continuous?landingAt(map,route,to):undefined;
    const across=target?seamPoint(map,route,to,target):null;
    // 邻段只预载入口承载面。人物、战况、物件和门后布局不随视距或预载一起公布。
    if (lit && target && !sections.some(v=>v.id===to.site)) {
      const adjacent=map.sites[to.site]!.space;
      const road=[...pavement(map.sites[to.site]!,route.id,target.deck),
        ...pavement(map.sites[to.site]!,route.id+'/edges',target.deck)];
      sections.push({id:to.site,origin:siteOrigin(map,to.site),covers:[],
        surfaces:spaceSurfaces(adjacent).filter(p=>p.deck===target.deck &&
          (p.kind==='floor' || road.some(cell=>same(cell,p))))});
    }
    return {id:route.id,kind:route.kind,side:from.side,to:to.site,locked:route.locked,open:route.open,ticks:route.ticks,
      gate:worldPoint(map,at,landing.foot),seam:worldPoint(map,at,approach),
      across:across?worldPoint(map,to.site,across):null,
      action:{type:'go' as const,to:to.site,exit:route.id,at:ref},
      step:across && same(view.foot,approach)?{type:'walk' as const,to:position(across),exit:route.id,at:ref}:null};
  });
  const components=componentFrame(space,view,lit,edges,ref.section,origin);
  // 在低岸已看到整座桥，但上层街口不在可操作出口中。只投影另一端确实
  // 衔接桥座的铺面，沿桥宽收至第一段岸台，不传邻区编号、道路、门或人物。
  const abutments:Point[]=[];
  const span=components.stream?.crossing;
  if(lit && scene?.kind==='town' && span && components.surfaces.some(s=>s.bridge)) {
    for(const {route,from,to} of routesFrom(map,at)) {
      if(route.kind!=='street' || sections.some(v=>v.id===to.site)) continue;
      const deck=landingAt(map,route,from),other=landingAt(map,route,to);
      if(!deck || !other) continue;
      const p=seamPoint(map,route,from,deck);
      if(p.y!==span.y || Math.abs(p.x-span.x)>=span.width/2 || Math.abs(p.z-span.z)>=span.depth/2) continue;
      const [dx,dz]=axis[from.side],neighbor=map.sites[to.site]!;
      const cells=[...pavement(neighbor,route.id,other.deck),...pavement(neighbor,route.id+'/edges',other.deck)];
      const cross=dx?span.depth:span.width;
      for(const c of cells) {
        const q=localPoint(map,at,worldPoint(map,to.site,c));
        const distance=(q.x-p.x)*dx+(q.z-p.z)*dz;
        if(q.y===p.y && distance>0 && distance<=6 &&
           Math.abs((q.x-span.x)*dz-(q.z-span.z)*dx)<cross/2) abutments.push(q);
      }
    }
  }
  sections[0]!.covers=components.covers.map(({x,y,z,width,depth,kind})=>({x,y,z,width,depth,kind}));
  for (const part of sections.slice(1)) {
    const neighbor=map.sites[part.id]!.space;
    const stream=projectStreetStream(neighbor,part.surfaces,part.origin,origin,lit);
    components.stream??=stream;
    for (const c of neighbor.covers??[]) {
      if (!['eave','canopy'].includes(c.kind) && !(c.kind==='bridge' && stream)) continue;
      const center=shift(c,part.origin);
      if (sections.some(v=>v.surfaces.some(p=>p.y+v.origin.y<=center.y &&
          Math.abs(p.x+v.origin.x-center.x)<(p.width+c.width)/2 &&
          Math.abs(p.z+v.origin.z-center.z)<(p.depth+c.depth)/2)))
        part.covers.push({...point(c),kind:c.kind,width:c.width,depth:c.depth});
    }
  }
  const fronts=lit && scene?.kind==='town'?sections.flatMap(part=>frontage(map,part.id===ref.section?
    {...part,surfaces:components.surfaces}:part)):[];
  const floor=(s.v2?.delve as import('./delve.ts').DelveState|undefined)?.active;
  return {...ref,...(space.generatorVersion===4?{metre:true}:{}),...(floor?{delve:{id:floor.id,floor:floor.floor,room:floor.room,biome:floor.plan.biome}}:{}),kind:scene?.kind??'transit',visit:scene?.layout?.visit??1,retained:!!scene && (scene.kind!=='wild'||!!scene.anchor),
    origin,foot,support:supportAt(space)??null,sections,edges,chunks:renderChunks(ref.layout,foot,view.facing),
    components,fronts,...(abutments.length?{abutments}:{}),interactions:components.interactions};
}

import { projectCityScene } from './cities/projection.ts';
import { worldSceneRef } from './scene.ts';
import { cityFacts } from './scene-facts.ts';
import type { WorldRegistry } from './contracts.ts';

// S4 已校验双向道路、门槛与楼梯，保持原局部米制坐标。不能用旧街面格号代替升降井层号。
export function citySpace(s:State,reg:WorldRegistry) {
  const scene=projectCityScene(s.v2,reg);
  if (!scene) return null;
  const facts=cityFacts(s.v2);
  const ref=worldSceneRef(s.v2);
  return {...scene,ref:ref&&'layoutVersion' in scene&&scene.layoutVersion===4?
    {...ref,at:scene.at,floor:scene.floor,layoutVersion:4}:ref,details:facts.details,
    residents:scene.residents.map(p=>({...p,expression:facts.faces[p.id]??p.expression,
      attitude:p.attitude+(s.v2.attitudes?.[p.id]??0)})),
    furniture:scene.furniture.map(item=>({...item,description:facts.details[item.mod]??facts.details[item.name]}))};
}
