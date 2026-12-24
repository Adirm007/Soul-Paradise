import { axis, bodyHeight, covered, finitePoint, lift, scaleY, slabDepth, type Cover } from './passage.ts';
import { halfDepth, halfWidth, indoors, ports, position, type Deck, type Point, type Side, type Space } from './space.ts';
import { localPoint, siteOrigin, spaceSurfaces, supportAt, worldPoint, type SupportSurface } from './scene-space.ts';
import { hasLayout, opposite, sceneOf } from './scene.ts';
import type { Region } from './map.ts';

// 全部点（含窗台、檐口、河床）使用同一逻辑 y。长度、厚度、净空和法线用实体格。
// 只读一份布局。这里不能依赖相机角度、点灯与否、粒子开关或当前画质。
export type Waterway=Point & {bed:number;width:number;depth:number;flow:Side;crossing:Cover};
export type Finish='stone'|'earth'|'wood'|'metal'|'cloth'|'water'|'tile'|'glass'|'leaf';
export type WindowOpening=Point & {
  id:string;deck:string;side:Side;offset:number;width:number;height:number;thickness:number;normal:Point;tracery?:true;
};
export type Eave={id:string;deck:string|null;side:Side;start:Point;end:Point;outlet:Point;lip:Point;drain:Point};
export type Layer=Cover & {
  id:string;deck:string|null;link:number|null;material:Finish;normal:Point;thickness:number;
};
export type Plane=SupportSurface & {
  id:string;material:Finish;normal:Point;bridge:boolean;cast:boolean;receive:boolean;
};
type Size=Point & {width:number;depth:number};
const sides:Side[]=['north','east','south','west'];
const up=():Point=>({x:0,y:1,z:0});
const point=({x,y,z}:Point):Point=>({x,y,z});
const round=(n:number)=>Math.round(n*100000)/100000;
const within=(p:Point,r:Size,extra=0)=>
  Math.abs(p.x-r.x)<=r.width/2+extra && Math.abs(p.z-r.z)<=r.depth/2+extra;
const inside=(a:Size,b:Size)=>Math.abs(a.x-b.x)+a.width/2<=b.width/2+.00001 &&
  Math.abs(a.z-b.z)+a.depth/2<=b.depth/2+.00001;
const usable=(r:Size)=>finitePoint(r) && [r.width,r.depth].every(n=>Number.isFinite(n) && n>0);
export const outward=(side:Side):Point=>({x:axis[side][0],y:0,z:axis[side][1]});
export function located(p:Point,side:Side,along:number,out:number,height=0,unit=lift):Point {
  const [dx,dz]=axis[side];
  return {x:round(p.x-dz*along+dx*out),z:round(p.z+dx*along+dz*out),y:round(p.y+height/unit)};
}
export function wallOffset(deck:Deck,foot:Point,side:Side) {
  const [dx,dz]=axis[side];
  return (foot.z-deck.z)*dx-(foot.x-deck.x)*dz;
}
export function portalSide(deck:Deck,p:Point,facing?:Side):Side {
  if (facing) return opposite[facing];
  return halfWidth(deck)-Math.abs(p.x-deck.x)<halfDepth(deck)-Math.abs(p.z-deck.z)?
    p.x>deck.x?'east':'west':p.z>deck.z?'south':'north';
}

// 高厅仅占足够宽的独立楼上空间。叠建、夹层或已有顶盖时保持楼层原高。
export function roomHeight(space:Space,d:Deck) {
  if(!indoors(d) || d.y<=0 || halfWidth(d)<5 || halfDepth(d)<4) return 3.06;
  const above=(p:Point,w:number,h:number)=>p.y>d.y && (p.y-d.y)*scaleY(space)<8.1 &&
    Math.abs(p.x-d.x)<halfWidth(d)+.5+w/2 && Math.abs(p.z-d.z)<halfDepth(d)+.5+h/2;
  if(space.decks.some(a=>above(a,2*halfWidth(a)+1,2*halfDepth(a)+1)) ||
      space.covers?.some(c=>above(c,c.width,c.depth)) ||
      space.links.some(l=>l.path.some(p=>above(p,1,1)))) return 3.06;
  return halfWidth(d)>=6?7.92:7.2;
}

// 窗口宽度和两侧留缝与 WAL 的两格窗段一致。梯井及相邻内廊占用的墙面不开外窗。
// 未明确落门的老式单入口从 entrance 取门位。地下和实心挡墙后没有临街窗。
export function openingsFor(space:Space,d:Deck) {
  const windows:WindowOpening[]=[];
  if (!indoors(d) || d.y<0) return windows;
  const exits=Object.values(space.portals??{}).filter(p=>p.deck===d.id);
  const linked=ports(space,d.id),height=roomHeight(space,d);
  for (const side of sides) {
    if (linked.includes(side) && space.links.some(l=>l.access && l.side===side &&
        (l.from===d.id || l.to===d.id))) continue;
    const dx=axis[side][0],span=dx?halfDepth(d):halfWidth(d),depth=dx?halfWidth(d):halfDepth(d);
    const cuts=exits.filter(p=>portalSide(d,p.foot,p.facing)===side).map(p=>wallOffset(d,p.foot,side));
    if (linked.includes(side) || d.entrance===side) cuts.push(0);
    // 只在完整外墙上开一个大洞，保留侧墙的小窗和门作为视距参照。
    if (height>4 && !cuts.length && span>=4 && !windows.some(w=>w.tracery)) {
      const p=located(d,side,0,depth+.75,.90,scaleY(space)),width=span>=5?4.5:3.6;
      if (!space.barriers?.some(b=>b.kind==='wall' && within(p,b,width/2) &&
          b.y<d.y+height/scaleY(space) && (b.y-p.y)*scaleY(space)+b.height>0)) {
        windows.push({...p,id:d.id+'/window/'+side+'/0',deck:d.id,side,offset:0,
          width,height:height-1.62,thickness:.5,normal:outward(side),tracery:true});
        continue;
      }
    }
    for (const offset of [-2,2]) {
      // 内廊北、东侧的移门沿本地 +X 收入实墙，不能在收门口后方再开窗。
      if (linked.includes(side) && (side==='north' || side==='east') && offset===2) continue;
      if (Math.abs(offset)+1>span+.5 || cuts.some(v=>Math.abs(v-offset)<2)) continue;
      const p=located(d,side,offset,depth+.75,.90,scaleY(space));
      if (space.barriers?.some(b=>b.kind==='wall' && within(p,b,.25) &&
          b.y<=p.y && (b.y-p.y)*scaleY(space)+b.height>0)) continue;
      windows.push({...p,id:d.id+'/window/'+side+'/'+offset,deck:d.id,side,offset,
        width:1.32,height:1.25,thickness:.5,normal:outward(side)});
    }
  }
  return windows;
}

export function streamFor(space:Space):Waterway|null {
  const water=(space as Space & {stream?:Waterway}).stream;
  if (!water || !usable(water) || !Number.isFinite(water.bed) ||
      !(water.bed<water.y && water.y<water.crossing?.y) || !sides.includes(water.flow) ||
      water.crossing.kind!=='bridge' || !usable(water.crossing)) return null;
  return {...water,crossing:{...water.crossing}};
}

// 城街和野地高跨用 BRG-05 的锌板，溪上低跨用 BRG-03 的木板。
function bridgeFinish(space:Space,y:number):Finish {
  const entry=space.decks.find(d=>d.id==='entry');
  return entry && (entry.style==='town' || entry.style==='wild' && y>entry.y)?'metal':'wood';
}

export function supportPlanes(space:Space):Plane[] {
  const bridge=(space.covers??[]).filter(c=>c.kind==='bridge');
  const water=streamFor(space);
  if (water) bridge.push(water.crossing);
  return spaceSurfaces(space).map(s=>{
    const deck=space.decks.find(d=>d.id===s.deck);
    const link=s.link===null?undefined:space.links[s.link];
    const onBridge=link?.curve?!!link.curve.over:bridge.some(c=>c.y===s.y && inside(s,c));
    const feature=link?.curve&&!onBridge?'earth':onBridge?bridgeFinish(space,s.y):s.kind==='rung'?'metal':s.kind==='hatch' || s.kind==='hall'?'wood':
      deck?.style==='wild'?'earth':deck?.style==='timber'?'wood':'stone';
    return {...s,id:(s.deck??'route-'+s.link)+'/'+s.kind+'/'+position(s),material:feature,normal:up(),
      bridge:onBridge,cast:true,receive:true};
  });
}

function belongsTo(space:Space,c:Cover) {
  if (c.kind==='bridge') return null;
  const options=space.decks.filter(d=>c.kind==='floor'?d.y===c.y:d.y<c.y);
  const host=options.filter(d=>Math.abs(d.x-c.x)<=halfWidth(d)+.5+c.width/2 &&
    Math.abs(d.z-c.z)<=halfDepth(d)+.5+c.depth/2).sort((a,b)=>b.y-a.y ||
      Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];
  return host?.id??null;
}

// 显式桥面优先于同高的逐格通廊。楼板、平台和合上的地门也能挡雨，横档间保持开口。
// 上层屋面的标高只在没有楼板或既有屋面时补入，不在下层头顶复制一张低屋顶。
export function rainLayers(space:Space,planes=supportPlanes(space)):Layer[] {
  const out:Layer[]=[];
  function add(c:Cover,deck:string|null,link:number|null,material:Finish,thickness:number) {
    if (!usable(c) || !('yaw' in c)&&out.some(r=>r.y===c.y && inside(c,r))) return;
    out.push({...point(c),...('yaw' in c?{yaw:c.yaw}:{}),width:c.width,depth:c.depth,kind:c.kind,deck,link,material,thickness,
      id:[deck??'passage',link??'',c.kind,position(c),c.width,c.depth].join('/'),normal:up()});
  }
  const water=streamFor(space);
  if (water) add(water.crossing,null,null,bridgeFinish(space,water.crossing.y),slabDepth);
  for (const c of space.covers??[]) {
    // 曲桥按每个切向踏面测遮雨。中心点的旧版标识只用于文案和模型定位。
    if (space.generatorVersion===4 && c.kind==='bridge') continue;
    const material=c.kind==='bridge'?bridgeFinish(space,c.y):c.kind==='roof'?'tile':c.kind==='canopy'?'cloth':c.kind==='floor'?'stone':'wood';
    add(c,belongsTo(space,c),null,material,c.kind==='canopy'?.04:c.kind==='roof' || c.kind==='eave'?.14:slabDepth);
  }
  for (const p of planes) if (p.kind!=='rung') add({...p,kind:p.bridge?'bridge':'floor'},p.deck,p.link,p.material,p.thickness);
  for (const d of space.decks) {
    if (!indoors(d)) continue;
    const area={...point(d),width:2*halfWidth(d)+1,depth:2*halfDepth(d)+1};
    if (out.some(c=>c.y>d.y && (c.y-d.y)*scaleY(space)<=3.61 && inside(area,c) &&
        (c.kind==='floor' || c.kind==='roof'))) continue;
    add({...area,y:round(d.y+roomHeight(space,d)/scaleY(space)),kind:'roof'},d.id,null,'tile',.14);
  }
  for (const [link,l] of space.links.entries()) {
    const rooms=space.decks.filter(d=>d.id===l.from || d.id===l.to);
    if (rooms.length!==2 || !rooms.every(indoors)) continue;
    const parts=planes.filter(p=>p.link===link);
    if (!parts.length) continue;
    const x0=Math.min(...parts.map(p=>p.x-p.width/2)),x1=Math.max(...parts.map(p=>p.x+p.width/2));
    const z0=Math.min(...parts.map(p=>p.z-p.depth/2)),z1=Math.max(...parts.map(p=>p.z+p.depth/2));
    add({kind:'roof',x:(x0+x1)/2,z:(z0+z1)/2,y:round(Math.max(...rooms.map(d=>d.y))+3.06/scaleY(space)),
      width:x1-x0,depth:z1-z0},null,link,'tile',.14);
  }
  return out;
}

export function eaveLines(space:Space,layers=rainLayers(space)) {
  const lines:Eave[]=[];
  for (const c of layers) {
    if (c.kind!=='roof' && c.kind!=='eave' && c.kind!=='canopy') continue;
    const d=space.decks.find(d=>d.id===c.deck);
    if (!d || d.y<0) continue;
    const side=portalSide(d,c);
    const faces:Side[]=c.kind==='roof'?(c.width>=c.depth?['north','south']:['east','west']):[opposite[side]];
    for (const edge of faces) {
      const [dx]=axis[edge],w=(dx?c.depth:c.width)/2,run=(dx?c.width:c.depth)/2;
      const start=located(c,edge,-w,run),end=located(c,edge,w,run);
      // 檐水沿槽流到墙侧再落下，停步格一侧不插落管。
      const outlet=located(c,edge,Math.max(0,w-.18),c.kind==='roof'?run:-run+.196,-.08,scaleY(space));
      // STR-14 从墙面到立管中心 .196，弯管嘴伸至 .655。街沟接嘴下，不埋在立管脚内。
      const drain=located({...outlet,y:d.y},edge,0,.459);
      const lip=located(drain,edge,0,0,.145,scaleY(space));
      lines.push({id:c.id+'/'+edge,deck:d.id,side:edge,start,end,outlet,lip,drain});
    }
  }
  return lines;
}

export function layersAt(layers:Layer[],p:Point) {
  return layers.filter(c=>{
    if(c.y<=p.y+.00001)return false;
    const plane=c as Layer & {yaw?:number};
    if(plane.yaw==null)return covered(p,c);
    const a=Math.cos(plane.yaw),b=Math.sin(plane.yaw),x=p.x-c.x,z=p.z-c.z;
    return Math.abs(x*a-z*b)<=c.width/2&&Math.abs(x*b+z*a)<=c.depth/2;
  }).sort((a,b)=>a.y-b.y);
}
function roomAt(space:Space,p:Point,support:ReturnType<typeof supportAt>) {
  const d=space.decks.find(d=>d.id===support?.deck);
  if (d) return {deck:d,indoors:indoors(d),underground:d.y<0 && indoors(d)};
  const link=support?.link!=null?space.links[support.link]:undefined;
  const ends=link?space.decks.filter(v=>v.id===link.from || v.id===link.to):[];
  const enclosed=ends.length===2 && ends.every(indoors);
  return {deck:undefined,indoors:enclosed,underground:enclosed && p.y<0};
}
function headspace(space:Space,p:Point,layers:Layer[]) {
  const ceiling=layers.map(c=>(c.y-p.y)*scaleY(space)-c.thickness);
  for (const b of space.barriers??[]) if (b.y>p.y && within(p,b)) ceiling.push((b.y-p.y)*scaleY(space));
  return ceiling.length?round(Math.max(0,Math.min(...ceiling))):null;
}

export function surfaceAt(space:Space,foot=space.foot) {
  const support=supportAt(space,foot);
  const place=roomAt(space,foot,support);
  const planes=supportPlanes(space),layers=rainLayers(space,planes);
  const covers=layersAt(layers,foot);
  const current=planes.find(p=>p.y===foot.y && (within(foot,p)||p.yaw!==undefined&&Math.hypot(foot.x-p.x,foot.z-p.z)<=p.width/2) &&
    (support?.deck!=null?p.deck===support.deck:p.link===support?.link));
  const clearance=headspace(space,foot,covers);
  return {support:support??null,cover:covers[0]??null,covers,exposed:!!support && !place.indoors && !covers.length,
    indoors:place.indoors,underground:place.underground,
    windows:place.deck?openingsFor(space,place.deck):[],
    eaves:eaveLines(space,layers).filter(e=>e.deck===support?.deck),clearance,
    headroom:!!support && (clearance===null || clearance>=bodyHeight-.0001),
    material:current?.material??'stone',normal:current?.normal??up()};
}

// 只有此入口接收场景坐标。相邻段的桥悬在本段上方时，两段都以同一点查询。
// 不把邻段开口、交互或未实例化的地形返回给观察者。
export function sceneSurfaceAt(map:Region,section:string,foot:Point) {
  if (!hasLayout(map,section)) return null;
  const space=map.sites[section]!.space,p=localPoint(map,section,foot);
  const at=surfaceAt(space,p);
  const covers:Layer[]=[];
  for (const id of sceneOf(map,section).sections) {
    if (!hasLayout(map,id)) continue;
    const other=map.sites[id]!.space;
    const over=id===section?at.covers:layersAt(rainLayers(other),localPoint(map,id,foot));
    for (const c of over) covers.push({...c,...worldPoint(map,id,c),id:id+'/'+c.id});
  }
  covers.sort((a,b)=>a.y-b.y);
  const shift=(v:Point)=>worldPoint(map,section,v);
  const clearance=headspace(space,p,covers.map(c=>({...c,...localPoint(map,section,c)})));
  return {...at,section,origin:siteOrigin(map,section),covers,cover:covers[0]??null,
    exposed:at.exposed && !covers.length,clearance,
    headroom:!!at.support && (clearance===null || clearance>=bodyHeight-.0001),
    support:at.support?{...at.support,...shift(at.support)}:null,
    windows:at.windows.map(w=>({...w,...shift(w)})),
    eaves:at.eaves.map(e=>({...e,start:shift(e.start),end:shift(e.end),outlet:shift(e.outlet),
      lip:shift(e.lip),drain:shift(e.drain)}))};
}
