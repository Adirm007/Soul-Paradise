import { axis, scaleY, type Curve, buildPassage, certified, clearStep, climbing, finitePoint, fitsLinks, headroom, machinery, spanName, vertical, type Access, type Barrier, type Cover } from './passage.ts';
import { furnish } from './interior.ts';
import { routeTo } from '../roads.ts';
import { catalog, footprint, inspectLayout, occupied, pose, randomFrom, roomSize, validProposal, type Layout, type Proposal } from '../furniture.ts';
import type { RoomLight } from './illumination.ts';

// x 向东，z 向南，v4 野地 y 为米，其余场景 y 以 0.36 格为单位，允许小数。同高的转身平台不抬升。
export type Point={x:number;y:number;z:number};
export type Clue={on:string;sign:string;leads:string};
export type Mark=Point & {role:'landmark'|'person'|'device'|'foe';art:string;name:string;front:Point;jobId?:string};
export type Bunk=Point & {end:Point;front:Point};
export type Deck=Point & {beds?:Bunk[];id:string;name:string;style:string;layout:Layout;marks?:Mark[];entrance?:Side;observed?:true;added?:true;purpose?:string;
  halfWidth?:number;halfDepth?:number;extensions?:Record<string,Point[]>;
  clues?:Clue[];examined?:Record<string,string>;storage?:Record<string,Record<string,number>>;light?:RoomLight;
  claims?:Record<string,string>};
export type Side='north'|'south'|'east'|'west';
export type Way=Side|'up'|'down';
export type Zone={id:string;name:string;from:string;way:Way;style:string;access?:Access;layout?:Proposal;clues?:Clue[]};
export type Link={kind?:'curve'|'straight'|'vertical';curve?:Curve;from:string;to:string;way:Way;side:Side;path:Point[];access?:Access;closed?:true;broad?:true};
export type Portal={deck:string;foot:Point;facing?:Side};
export type Space={
  generatorVersion?:3|4;semantic?:import('./procgen/wild-v4.ts').Semantic;
  decks:Deck[];links:Link[];foot:Point;seen:string[];facing?:Side;barriers?:Barrier[];
  portals?:Record<string,Portal>;covers?:Cover[]};
export const same=(a:Point,b:Point)=>a.x===b.x && a.y===b.y && a.z===b.z;
export const position=(p:Point)=>[p.x,p.y,p.z].join(',');
const baseX=(roomSize.cols-1)/2,baseZ=(roomSize.rows-1)/2;
type FloorSize={halfWidth?:number;halfDepth?:number};
export const halfWidth=(d:FloorSize)=>d.halfWidth??baseX;
export const halfDepth=(d:FloorSize)=>d.halfDepth??baseZ;
export const extensionTiles=(d:Deck)=>Object.values(d.extensions??{}).flat();
export const onFloor=(d:Deck,p:Point)=>d.y===p.y &&
  Math.abs(p.x-d.x)<=halfWidth(d) && Math.abs(p.z-d.z)<=halfDepth(d);
export const supports=(d:Deck,p:Point)=>onFloor(d,p) ||
  !!d.extensions && Object.values(d.extensions).some(path=>path.some(q=>same(p,q)));
export const atDeck=(space:Space)=>space.decks.find(d=>supports(d,space.foot));
export function firstSpace(id:string,name:string,kind:string,furniture?:string[],proposal?:unknown,entrance?:Side):Space {
  const clear=entrance?[doorTile(entrance)]:[];
  const layout:Layout=kind==='room'?(furnish(id,proposal??{furniture,rules:[]},clear)??{version:2,items:[],fallback:true}):{version:2,items:[],fallback:false};
  const deck:Deck={x:0,y:0,z:0,id:'entry',name,style:kind==='room'?'timber':kind,layout,...(entrance?{entrance}:{})};
  return {decks:[deck],links:[],foot:{x:0,y:0,z:kind==='room'?3:1},seen:['entry']};
}

const sides:Side[]=['north','east','south','west'];
const reverse:Record<Way,Way>={north:'south',south:'north',east:'west',west:'east',up:'down',down:'up'};
const returnSide=(link:Link)=>link.curve?.back??(vertical(link.way)?link.side:reverse[link.side] as Side);
const room=(space:Space,id:string)=>space.decks.find(d=>d.id===id)!;
// 路程和两端入口仍取原中线。三格宽的平桥另留两条能停步、横移和回身的边道，
// 梯段则严格沿已验算的逐级足点。侧道与同一横断面的中线共用步序。
export function sideLanes(link:Link) {
  if (!link.broad || link.access) return [];
  if(link.curve){
    const {sections}=link.curve;
    const round=(n:number)=>Math.round(n*100000)/100000;
    return [-1,1].map(sign=>link.path.slice(1,-1).map((p,i)=>{
      const {nx,nz,width}=sections[i+1]!,d=sign*(width/2-.38);
      return {x:round(p.x+nx*d),z:round(p.z+nz*d),y:p.y};
    }));
  }
  const [dx,dz]=axis[link.side];
  return [-1,1].map(s=>link.path.slice(1,-1).map(p=>({x:p.x-dz*s,y:p.y,z:p.z+dx*s})));
}
export function crossingIndex(link:Link,key:string) {
  const index=link.path.findIndex(p=>position(p)===key);
  if (index>=0) return index;
  for(const lane of sideLanes(link)) {
    const at=lane.findIndex(p=>position(p)===key);
    if(at>=0) return at+1;
  }
  return -1;
}
const trackKeys=(link:Link)=>[...link.path,...sideLanes(link).flat()].map(position);
const onPath=(space:Space,link:Link)=>crossingIndex(link,position(space.foot))>=0;

// 两端都是室内的通路也有屋顶。通向街面或露台的外梯可以见到天光。
const sky=(deck:Deck)=>deck.style==='town' || deck.style==='terrace' || deck.style==='wild';
export const indoors=(deck:Deck)=>!sky(deck);
export function openAir(space:Space) {
  const deck=atDeck(space);
  if (deck) return sky(deck);
  const link=space.links.find(l=>onPath(space,l));
  return !!link && (sky(room(space,link.from)) || sky(room(space,link.to)));
}
const point=(p:Point)=>({x:p.x,y:p.y,z:p.z});
const add=(p:Point,dx:number,dy:number,dz:number)=>({x:p.x+dx,y:p.y+dy,z:p.z+dz});
const keyPoint=(p:Point)=>({...point(p),key:position(p)});
const door=(d:Point & FloorSize,side:Side)=>add(d,axis[side][0]*halfWidth(d),0,axis[side][1]*halfDepth(d));
const doorTile=(side:Side,d:FloorSize={}):[number,number]=>[baseX+halfWidth(d)*axis[side][0],baseZ+halfDepth(d)*axis[side][1]];
export function gate(space:Space,side:Side) {
  const p=door(room(space,'entry'),side);
  // 内部通路已经从边中央出发。外门偏向相反一侧，给折返梯和护栏留出净空。
  const deck=room(space,'entry');
  const offset=ports(space,'entry').includes(side)?-Math.min(2,axis[side][0]?halfDepth(deck):halfWidth(deck)):0;
  const [dx,dz]=axis[side];
  return {...keyPoint(add(p,-dz*offset,0,dx*offset)),offset};
}
export const wayName={north:'向北',south:'向南',east:'向东',west:'向西',up:'上楼',down:'下楼'};
export const sameName=(s:string)=>s.normalize('NFKC').replaceAll(' ','').toLowerCase();

export function validZones(value:unknown):value is Zone[] {
  if (!Array.isArray(value) || value.length>9) return false;
  const ids=new Set(['entry']), names=new Set<string>();
  for (const v of value as Zone[]) {
    if (!v || typeof v!=='object' || !Object.keys(v).every(k=>['id','name','from','way','style','access','layout','clues'].includes(k)) ||
        typeof v.id!=='string' || !/^[a-z][a-z0-9-]{0,22}$/.test(v.id) || ids.has(v.id) ||
        typeof v.name!=='string' || v.name!==v.name.normalize('NFC').trim() || !/^[\p{L}\p{N}· ]{1,18}$/u.test(v.name) || !v.name.trim() || names.has(sameName(v.name)) ||
        typeof v.from!=='string' || !ids.has(v.from) || typeof v.way!=='string' || !Object.hasOwn(reverse,v.way) || !['timber','stone','terrace'].includes(v.style) ||
        (v.access!==undefined && (!vertical(v.way) || !['stairs','straight','ladder'].includes(v.access))) ||
        (v.layout!==undefined && !validProposal(v.layout))) return false;
    ids.add(v.id);
    names.add(sameName(v.name));
  }
  return true;
}

// 只为明确需要攀登的检修口或阁楼建爬梯。步行通路放不下时可改用直跑。
function spans(a:Point,b:Point,from:string,to:string,way:Way,side:Side,access?:Access):Link[] {
  const p=door(a,side), [dx,dz]=axis[side];
  if (!vertical(way)) {
    const q=door(b,reverse[side] as Side);
    const path=Array.from({length:Math.abs(q.x-p.x)+Math.abs(q.z-p.z)+1},(_,i)=>add(p,dx*i,0,dz*i));
    return [{from,to,way,side,path}];
  }
  const kinds:Access[]=access?[access]:['stairs','straight'];
  return kinds.map(kind=>{
    const steps=buildPassage(way==='up'?p:door(b,side),side,kind).steps;
    const path=steps.map(s=>s.p);
    return {from,to,way,side,access:kind,path:way==='up'?path:path.reverse()};
  });
}

export function ports(space:Space,id:string) {
  return space.links.flatMap(link=>link.from===id?[link.side]:link.to===id?[returnSide(link)]:[]);
}

function centerFor(a:Deck,way:Way,target:FloorSize={}) {
  const [dx,dz]=vertical(way)?[0,0]:axis[way as Side];
  // 新房取内容库的标准进深。不同宽度的楼面以相对的边线留出同样长的通廊。
  return {...add(a,dx*(halfWidth(a)+8+halfWidth(target)),way==='up'?10:way==='down'?-10:0,dz*(halfDepth(a)+8+halfDepth(target))),
    ...(vertical(way) && a.halfWidth!==undefined?{halfWidth:a.halfWidth}:{}),
    ...(vertical(way) && a.halfDepth!==undefined?{halfDepth:a.halfDepth}:{})};
}

function makeDeck(a:Deck,zone:Zone):Deck {
  return {...centerFor(a,zone.way),id:zone.id,name:zone.name,style:zone.style,
    ...(zone.clues?{clues:zone.clues}:{}),layout:{items:[],version:2,fallback:false}};
}

function fitDeck(space:Space,d:Deck,seed:string,request?:Proposal) {
  const clear=ports(space,d.id).map(side=>doorTile(side,d));
  if (d.entrance) {
    const p=gate(space,d.entrance);
    clear.push([p.x-d.x+baseX,p.z-d.z+baseZ]);
  }
  for (let n=0;n<5;n++) {
    if (request && (d.id!=='entry'||n)) {
      const layout=furnish(seed+'/'+d.id+'/'+n,request,clear);
      if (!layout) break;
      d.layout=layout;
    }
    if (!d.layout.fallback && validDeck(space,d)) return true;
  }
  return false;
}

export function assemble(space:Space,seed:string,zones:Zone[],root?:Proposal) {
  const requests=new Map<string,Proposal|undefined>([['entry',root]]);
  const edges:{a:Deck;b:Deck;zone:Zone}[]=[];
  for (const zone of zones) {
    const a=room(space,zone.from);
    const b=makeDeck(a,zone);
    if (space.decks.some(d=>same(d,b) || sameName(d.name)===sameName(zone.name))) return false;
    space.decks.push(b);
    requests.set(b.id,zone.layout);
    edges.push({a,b,zone});
  }
  // 平廊的方向不可改动。先留好它，再为每一层寻找可容纳楼梯的两侧落脚点。
  edges.sort((e,f)=>Number(vertical(e.zone.way))-Number(vertical(f.zone.way)));
  const random=randomFrom(seed+'/stairs');
  function connect(i:number):boolean {
    if (i===edges.length) return true;
    const {a,b,zone}=edges[i]!;
    const {way,access}=zone;
    const first=random(sides.length);
    const choices=vertical(way)?[...sides.slice(first),...sides.slice(0,first)]:[way as Side];
    for (const side of choices) for (const link of spans(a,b,a.id,b.id,way,side,access)) {
      if (ports(space,a.id).includes(side) || ports(space,b.id).includes(returnSide(link))) continue;
      // 直跑的回廊横过街门偏移后的落脚处。折返梯和直梯仍能在门格另一侧留出通道。
      if (link.access==='straight' && (a.entrance===side || b.entrance===side || a.style==='town' || b.style==='town')) continue;
      space.links.push(link);
      if (fitsLinks(space.links,space.barriers) && connect(i+1)) return true;
      space.links.pop();
    }
    return false;
  }
  if (!connect(0)) return false;
  for (const d of space.decks) if (!fitDeck(space,d,seed,requests.get(d.id))) return false;
  return !!navigation(space);
}

// 初建时能给通廊让位，重访时街门和旧楼梯的位置已经确定。
// 水平通廊只能接在指定的一边，楼梯可选任意一面仍有落脚点的墙。房间数只受几何净空与通路校验约束（R9-10）。
const ways:Way[]=['up','down',...sides];
function reservedSides(space:Space,from:Deck) {
  const used=new Set(ports(space,from.id));
  if (from.entrance) used.add(from.entrance);
  for (const p of Object.values(space.portals??{}))
    if (p.deck===from.id && p.facing) used.add(reverse[p.facing] as Side);
  return used;
}
function freeSides(space:Space,from:Deck) {
  const free=freeTiles(from,space.barriers),used=reservedSides(space,from);
  return sides.filter(side=>!used.has(side) && free.has(position(door(from,side))));
}

// 调整家具后的候选落位仍须能从屋里走到门位。
export function reachesDoor(deck:Deck,side:Side) {
  return freeTiles(deck).has(position(door(deck,side)));
}
function passages(space:Space,from:Deck,available:Side[],way:Way,to:string,access?:Access) {
  const center=space.decks.find(d=>d.id===to)??centerFor(from,way);
  const choices=available.filter(side=>vertical(way) || side===way);
  const allowed=(kind?:Access)=>choices.flatMap(side=>spans(from,center,from.id,to,way,side,kind))
    .filter(link=>fitsLinks([...space.links,link],space.barriers));
  if (access || !vertical(way)) return allowed(access);
  const stairs=allowed('stairs');
  return stairs.length?stairs:allowed('straight');
}
function extensions(space:Space,from:Deck,available:Side[],way:Way,to:string,access?:Access) {
  // 宽入口和标准屋连成折廊时，回到旧址的中心可能相差一两格。
  // 预览、挪门和提交都按完整承载面与板下净高排除相交楼面。
  const deck=makeDeck(from,{id:to,from:from.id,way,name:'',style:'stone'});
  if (!floorsFit({...space,decks:[...space.decks,deck]})) return [];
  return passages(space,from,available,way,to,access);
}
export function roomAccess(space:Space,lit:boolean,fits?:(trial:Space)=>boolean) {
  const from=atDeck(space);
  if (!lit || !from || from.style==='town' || from.style==='wild')
    return {ways:[],blockedDoors:[]};
  const available=freeSides(space,from);
  const possible=(way:Way,free:Side[])=>{
    const id=from.id+'/survey';
    const paths=extensions(space,from,free,way,id);
    if (!paths.length || !fits) return paths.length>0;
    const deck=makeDeck(from,{id,from:from.id,way,name:'',style:'stone'});
    const decks=[...space.decks,deck];
    return paths.some(link=>fits({...space,decks,links:[...space.links,link]}));
  };
  const open=ways.filter(way=>possible(way,available));
  const used=reservedSides(space,from);
  // 只提示眼前确实压住门槛的物件。若是通往旧屋的门，对面也得看清过、能落脚。
  const blockedDoors=sides.flatMap(side=>{
    if (available.includes(side) || used.has(side)) return [];
    const [u,v]=doorTile(side,from);
    const item=from.layout.items.find(p=>occupied(p).some(([x,z])=>x===u && z===v));
    if (!item) return [];
    const next=space.decks.find(d=>same(d,centerFor(from,side,d)));
    if (next && (!from.observed || !next.observed || next.style==='town' || next.style==='wild' ||
        !freeSides(space,next).includes(reverse[side] as Side))) return [];
    if (next?!passages(space,from,[side],side,next.id).length:!possible(side,[side])) return [];
    const name=catalog[item.id].name;
    const toward=next?'通往'+next.name+'的':'的';
    return [{side,id:item.id,name,cell:[u,v] as const,...(next?{destination:next.name}:{}),
      text:name+'挡住了'+wayName[side].slice(1)+'侧'+toward+'门位。'}];
  });
  return {ways:open,blockedDoors};
}

// 旧楼面只读。试过门口、净高、新屋布置和全程通行后才把两项新增记录一并交回。
export function attachRoom(space:Space,seed:string,zone:Zone,accept?:(next:Space)=>boolean):Space|undefined {
  const from=atDeck(space);
  if (!from || from.id!==zone.from || from.style==='town' || from.style==='wild') return;
  const options=extensions(space,from,freeSides(space,from),zone.way,zone.id,zone.access);
  const first=options.length?randomFrom(seed+'/stairs')(options.length):0;
  for (const link of [...options.slice(first),...options.slice(0,first)]) {
    const deck=makeDeck(from,zone);
    deck.added=true;
    const next={...space,decks:[...space.decks,deck],links:[...space.links,link]};
    if (validDeck(next,from) && fitDeck(next,deck,seed,zone.layout) && (accept?accept(next):navigation(next))) return next;
  }
}

// 只在确实看清过的两间旧屋之间补一条边。原有街门、梯段和物件都不能为近路挪位。
export function shortcut(space:Space,to:string,site:string,access?:Access) {
  const a=atDeck(space),b=space.decks.find(d=>d.id===to);
  if (!a?.observed || !b?.observed || a===b || a.style==='town' || b.style==='town' ||
      a.style==='wild' || b.style==='wild') return;
  const way=ways.find(w=>same(centerFor(a,w,b),b));
  if (!way || access && !vertical(way)) return;
  if (space.links.some(l=>l.from===a.id && l.to===b.id || l.to===a.id && l.from===b.id)) return;
  const path=routeTo(deckGraph(space),a.id,id=>id===b.id);
  if (!path || path.length<2) return;
  // 楼梯以较高一端为准选择门位、平台和转角。无论从哪头试找，都只会看到同一座梯子。
  const [start,end]=way==='up'?[b,a]:[a,b];
  const direction=way==='up'?'down':way;
  const other=freeSides(space,end);
  const sides=freeSides(space,start).filter(s=>other.includes(vertical(direction)?s:reverse[s] as Side));
  const options=passages(space,start,sides,direction,end.id,access);
  if (!options.length) return;
  const first=randomFrom(site+'/shortcut/'+start.id+'/'+end.id)(options.length);
  for (const candidate of [...options.slice(first),...options.slice(0,first)]) {
    const link:Link=way==='up'?{...candidate,from:a.id,to,way,side:candidate.side,path:candidate.path.toReversed()}:candidate;
    const next={...space,links:[...space.links,link]};
    if (validDeck(next,a) && validDeck(next,b) && navigation(next))
      return {next,link,legs:path.length};
  }
}

// 家具提案使用内容库的局部画布，居中嵌入楼面。大街的可走边界由楼面本身决定。
export const cell=(deck:Deck,x:number,z:number)=>add(deck,x-baseX,0,z-baseZ);
const furnitureCells=(deck:Deck)=>new Set(deck.layout.items.flatMap(item=>occupied(item).map(([x,z])=>position(cell(deck,x,z)))));
function freeTiles(deck:Deck,barriers?:Barrier[],solids=furnitureCells(deck),unit?:number) {
  for (const m of deck.marks??[]) solids.add(position(m));
  for (const bed of deck.beds??[]) {solids.add(position(bed));solids.add(position(bed.end));}
  const tiles=new Map<string,Point>();
  const extra=new Set(extensionTiles(deck).map(position));
  const width=halfWidth(deck),depth=halfDepth(deck);
  if (!finitePoint(deck) || ![width,depth].every(v=>Number.isSafeInteger(v) && v>=1)) return tiles;
  // 优先从原来的南侧门槛起算。局部封板可以封住一侧，不能把起点强行设在墙内。
  const seed=(p:Point)=>{
    const key=position(p);
    if (!solids.has(key) && clearStep(p,p,barriers,unit)) tiles.set(key,p);
  };
  seed(door(deck,'south'));
  for (let z=-depth;!tiles.size && z<=depth;z++) for (let x=-width;!tiles.size && x<=width;x++) seed(add(deck,x,0,z));
  for (const p of tiles.values()) for (const [dx,dz] of Object.values(axis)) {
    const q=add(p,dx,0,dz),id=position(q);
    if (!tiles.has(id) && !solids.has(id) && (onFloor(deck,q) || extra.has(id)) &&
        clearStep(p,q,barriers,unit)) tiles.set(id,q);
  }
  return tiles;
}
export function validDeck(space:Space,deck:Deck) {
  if (deck.layout.fallback || inspectLayout(deck.layout.items).length ||
      deck.layout.items.some(item=>occupied(item).some(([x,z])=>!onFloor(deck,cell(deck,x,z))))) return false;
  const solids=furnitureCells(deck);
  const stationary=[...(deck.marks??[]),...(deck.beds??[]).flatMap(b=>[b,b.end])];
  const marks=stationary.map(position);
  if (new Set(marks).size!==marks.length || marks.some(key=>solids.has(key))) return false;
  if (stationary.some(p=>!supports(deck,p) || !clearStep(p,p,space.barriers,scaleY(space)))) return false;
  const free=freeTiles(deck,space.barriers,solids,scaleY(space));
  if (!free.size || extensionTiles(deck).some(p=>!free.has(position(p)))) return false;
  // 地上的残魂不占路，但要留得出可走到的落点。同一格上可能有几次不同的掉落。
  if(deck.claims && !Object.values(deck.claims).every(key=>free.has(key))) return false;
  const light=deck.light?.anchor;
  if (light && 'at' in light && !free.has(position(light.at))) return false;
  const required=space.links.flatMap(l=>l.from===deck.id?[l.path[0]!]:l.to===deck.id?[l.path.at(-1)!]:[]);
  if (deck.entrance) required.push(gate(space,deck.entrance));
  // 街面及野地还可能增加新出口，四面都预留一个落脚点。
  if (deck.id==='entry' && (deck.style==='town'||deck.style==='wild')) required.push(...sides.map(side=>gate(space,side)));
  for (const portal of Object.values(space.portals??{})) if (portal.deck===deck.id) required.push(portal.foot);
  const front=(p:Point,q:Point)=>free.has(position(q)) && clearStep(p,q,space.barriers,scaleY(space));
  return required.every(p=>free.has(position(p))) &&
    (deck.marks??[]).every(m=>front(m,m.front) && !free.has(position(m))) &&
    (deck.beds??[]).every(b=>front(b,b.front) && !free.has(position(b)) && !free.has(position(b.end))) &&
    (atDeck(space)!==deck || free.has(position(space.foot))) &&
    deck.layout.items.every(item=>free.has(position(cell(deck,...footprint(item).front))));
}

type Tile=Point & {key:string;exits:string[];deck?:string};

// 两层可共用水平投影，低层的站立面与上层板底之间要放得下人物。
function floorsFit(space:Space) {
  const seen=new Set<string>();
  for (const [i,a] of space.decks.entries()) {
    if (seen.has(a.id) || !finitePoint(a) ||
        ![halfWidth(a),halfDepth(a)].every(v=>Number.isSafeInteger(v) && v>=1)) return false;
    seen.add(a.id);
    const extra=extensionTiles(a);
    if (extra.some(p=>p.y!==a.y || !finitePoint(p) || onFloor(a,p)) ||
        new Set(extra.map(position)).size!==extra.length) return false;
    for (const b of space.decks.slice(0,i)) {
      if (headroom(Math.min(a.y,b.y),Math.max(a.y,b.y),scaleY(space))) continue;
      if (Math.abs(a.x-b.x)<halfWidth(a)+halfWidth(b)+1 &&
          Math.abs(a.z-b.z)<halfDepth(a)+halfDepth(b)+1 ||
          extra.some(p=>supports(b,{...p,y:b.y})) ||
          extensionTiles(b).some(p=>supports(a,{...p,y:a.y}))) return false;
    }
  }
  return true;
}

export function navigation(space:Space) {
  // 新装的梁、吊灯或封板也会影响已经造好的通路，不能只在试建时查一次。
  if (!floorsFit(space) || space.links.some(link=>!certified(link)) ||
      space.barriers?.length && !fitsLinks(space.links,space.barriers)) return;
  const tiles=new Map<string,Tile>();
  for (const d of space.decks) {
    const free=freeTiles(d,space.barriers,undefined,scaleY(space));
    for (const [key,p] of free) {
      const exits=Object.values(axis).map(([x,z])=>position(add(p,x,0,z)))
        .filter(k=>free.has(k) && clearStep(p,free.get(k)!,space.barriers,scaleY(space)));
      if (tiles.has(key)) return;
      tiles.set(key,{...p,key,deck:d.id,exits});
    }
  }
  for (const link of space.links) {
    const {path}=link;
    const start=room(space,link.from),end=room(space,link.to);
    if(!start||!end)return;
    const port=(d:Deck,s:Side,p:Point)=>{
      if(link.kind!=='curve')return same(door(d,s),p);
      const [dx,dz]=axis[s];
      return onFloor(d,p)&&(p.x-d.x)*dx+(p.z-d.z)*dz===(dx?halfWidth(d):halfDepth(d));
    };
    if(!port(start,link.side,path[0]!)||!port(end,returnSide(link),path.at(-1)!))return;
    if (link.closed) continue;
    for (const p of path.slice(1,-1)) {
      const key=position(p);
      if (tiles.has(key)) return;
      tiles.set(key,{...p,key,exits:[]});
    }
    for (let i=1;i<path.length;i++) {
      const a=tiles.get(position(path[i-1]!)),b=tiles.get(position(path[i]!));
      if (!a || !b) return;
      if (a.x===b.x && a.z===b.z && (link.access!=='ladder' || a.y===b.y)) return;
      a.exits.push(b.key);b.exits.push(a.key);
    }
    for(const lane of sideLanes(link)) {
      let previous:Tile|undefined;
      for(const [i,p] of lane.entries()) {
        const key=position(p),center=tiles.get(position(path[i+1]!))!;
        if(tiles.has(key) || !clearStep(center,p,space.barriers,scaleY(space)) ||
            previous && !clearStep(previous,p,space.barriers,scaleY(space))) return;
        const tile:Tile={...p,key,exits:[center.key]};
        tiles.set(key,tile);
        center.exits.push(key);
        if(previous) {previous.exits.push(key);tile.exits.push(previous.key);}
        previous=tile;
      }
    }
  }
  return tiles;
}

function nearby(space:Space,lit:boolean) {
  const d=atDeck(space);
  const links=space.links.filter(link=>{
    if (!d) return onPath(space,link);
    const other=link.from===d.id?link.to:link.to===d.id?link.from:null;
    return !!other && (lit || space.seen.includes(other));
  });
  const connections=links.flatMap(link=>{
    if (link.closed) return [];
    const kind=link.access?spanName[link.access]:link.curve?.label??'通廊';
    const verb=(w:Way)=>link.access==='ladder'?climbing(w):wayName[w];
    const forward={kind,verb:verb(link.way),from:link.from,toDeck:link.to,way:link.way,side:link.side,name:room(space,link.to).name,to:position(link.path.at(-1)!)};
    const back={kind,verb:verb(reverse[link.way]),from:link.to,toDeck:link.from,way:reverse[link.way],side:returnSide(link),name:room(space,link.from).name,to:position(link.path[0]!)};
    return d?[d.id===link.from?forward:back]:[forward,back]
      .filter(c=>lit || space.seen.includes(c===forward?link.to:link.from))
      .map(c=>lit || space.seen.includes(c.from)?c:{...c,from:''});
  });
  return {d,links,connections};
}

export function deckGraph(space:Space,includeClosed=false) {
  const graph=Object.fromEntries(space.decks.map(d=>[d.id,{exits:[] as string[]}]));
  for (const link of space.links) {
    if (link.closed && !includeClosed) continue;
    graph[link.from]!.exits.push(link.to);
    graph[link.to]!.exits.push(link.from);
  }
  return graph;
}

// 先找实际路线，再核对这一段是否看得见或走过。看不见正路时不能把背向目标的路当成替代。
export function nextConnection(space:Space,view:ReturnType<typeof spatial>,goal:string) {
  if (view.deck?.id===goal) return;
  const graph=deckGraph(space);
  if (view.deck) {
    const path=routeTo(graph,view.deck.id,id=>id===goal);
    return view.connections.find(c=>c.toDeck===path?.[0]);
  }
  const crossing=space.links.find(link=>onPath(space,link));
  if (!crossing) return;
  const path=routeTo(graph,goal,id=>id===crossing.from || id===crossing.to);
  return path && view.connections.find(c=>c.toDeck===(path.at(-1)??goal));
}

export function walk(space:Space,to:string,lit:boolean) {
  const tiles=navigation(space);
  const from=position(space.foot);
  if (!tiles || !tiles.has(from) || !tiles.has(to) || to===from) return;
  const {d,links}=nearby(space,lit);
  const allowed=new Set(links.filter(l=>!l.closed).flatMap(trackKeys));
  const tree=new Map<string,string>([[from,'']]);
  for (const id of tree.keys()) {
    if (id===to) break;
    for (const next of tiles.get(id)!.exits) {
      const tile=tiles.get(next)!;
      if ((!d || tile.deck!==d.id) && !allowed.has(next)) continue;
      if (!lit && tile.deck && !space.seen.includes(tile.deck)) continue;
      if (!tree.has(next)) tree.set(next,id);
    }
  }
  if (!tree.has(to)) return;
  const path=[];
  for (let p=to;p!==from;p=tree.get(p)!) path.unshift(keyPoint(tiles.get(p)!));
  const last=path.at(-1)!,prev=path.at(-2)??space.foot;
  const crossing=links.find(l=>crossingIndex(l,last.key)>=0);
  const face=crossing && machinery(crossing)?.steps.find(e=>same(e.p,last))?.face;
  space.facing=face??(last.x>prev.x?'east':last.x<prev.x?'west':last.z>prev.z?'south':'north');
  space.foot=point(tiles.get(to)!);
  const arrived=atDeck(space);
  if (arrived && !space.seen.includes(arrived.id)) space.seen.push(arrived.id);
  return path;
}

export const containers=new Set(['chest','crate','cupboard','basket','barrel']);
export function roomPosition(foot:Point,deck?:Deck) {
  const x=foot.x-(deck?.x??0),z=foot.z-(deck?.z??0);
  return [x?(x<0?'西 ':'东 ')+Math.abs(x):'',z?(z<0?'北 ':'南 ')+Math.abs(z):''].filter(Boolean).join(' · ')||'中央';
}
function footnote(foot:Point,deck:Deck|undefined,link:Link|undefined) {
  const where=roomPosition(foot,deck);
  if (deck) return where;
  if (!link || !vertical(link.way)) return where+' · 通廊';
  const step=machinery(link)?.steps.find(s=>same(s.p,foot));
  return (step?.label??'途中')+' · '+spanName[link.access!];
}

const levelName=(floor:number|null)=>floor===null?'途中':floor===0?'入口层':floor>0?'地上 '+(floor+1)+' 层':'地下 '+(-floor)+' 层';

// 试建只交给画面门槛、踏步和目标楼面的位置。近路的终点可以是任意一个旧楼面。
export function passagePreview(space:Space) {
  const link=space.links.at(-1)!;
  const {side,way,path,to}=link;
  const deck=room(space,to);
  return {side,way,path,center:point(deck),level:levelName(deck.y/10),
    ...(link.access?{kind:spanName[link.access],structure:machinery(link)}:{})};
}

// 只画这次近路替代的那一条旧路。没看清中途某间屋时，只说段数，不补画轮廓。
export function detourPreview(space:Space) {
  const {from,to}=space.links.at(-1)!;
  const old={...space,links:space.links.slice(0,-1)};
  const path=routeTo(deckGraph(old),from,id=>id===to)!;
  const name=room(old,to).name,legs=path.length;
  const rooms=path.slice(0,-1).map(id=>room(old,id));
  if (!rooms.every(d=>d.observed)) return {name,legs,via:[],paths:[]};
  const via=rooms.map(d=>({...point(d),name:d.name}));
  const paths=path.map((end,i)=>{
    const start=i===0?from:path[i-1]!;
    const link=old.links.find(l=>l.from===start && l.to===end || l.from===end && l.to===start)!;
    return link.from===start?link.path:link.path.toReversed();
  });
  return {name,legs,via,paths};
}

export function spatial(space:Space,lit:boolean) {
  const {d,connections,links}=nearby(space,lit);
  const tiles=navigation(space)!;
  const foot=keyPoint(space.foot);
  const active=tiles.get(foot.key)!;
  const crossing=!d?links[0]:undefined;
  const name=d?.name??(crossing?.access==='ladder'?'直爬梯':crossing?.access?'楼梯':'通廊');
  const at=crossing?crossingIndex(crossing,foot.key):-1;
  const rig=crossing && machinery(crossing);
  const motion=rig?.steps[at];
  const transit=crossing&&(!crossing.curve||lit)?{part:motion?.section??'hall',progress:at,total:crossing.path.length-1,
    kind:crossing.access??'hall',climbing:motion?.section==='climb'||motion?.section==='grasp'}:null;
  const floor=d&&space.generatorVersion!==4?d.y/10:null;
  const track=new Set(links.flatMap(trackKeys));
  // 失去光源时，只留下脚边能摸到的一步和记住的通路终点。空格的形状也会泄露远处的实体。
  const accessible=Array.from(tiles.values()).filter(t=>((d && t.deck===d.id)||track.has(t.key)) &&
    (lit || ((!t.deck || space.seen.includes(t.deck)) &&
      (t.key===foot.key || active.exits.includes(t.key) || connections.some(c=>c.to===t.key)))));
  const parts=lit && d?d.layout.items.map(item=>{
    const p=pose(item);
    const front=keyPoint(cell(d,...p.front));
    const face=['南','西南','西','西北','北','东北','东','东南'][Math.round(p.angle/45)%8]!;
    const location=(item.x+p.width/2<3.5?'西':item.x+p.width/2>5.5?'东':'')+
      (item.y+p.depth/2<2.8?'北':item.y+p.depth/2>4.2?'南':'');
    const closed=item.id==='chest' && !item.open;
    return {...item,...p,name:catalog[item.id].name,front,near:foot.key===front.key,face,location:location||'中央',
      clue:closed?null:d.examined?.[item.id]??null,contents:closed?{}:d.storage?.[item.id]??{},
      container:containers.has(item.id)};
  }):[];
  const level=space.generatorVersion===4?'标高 '+Math.round(foot.y*10)/10+' 米':levelName(floor);
  const marks=lit && d?(d.marks??[]).map(m=>({...m,key:position(m),front:keyPoint(m.front),
      location:((m.x<d.x?'西':m.x>d.x?'东':'')+(m.z<d.z?'北':m.z>d.z?'南':''))||'中央'})):[];
  const location=footnote(foot,d,links[0]);
  const hatches=lit && d?links.filter(l=>l.access==='ladder').map(l=>{
    const toward=l.from===d.id?l.to:l.from;
    return {name:room(space,toward).name,to:toward,side:l.side,open:!l.closed};
  }):[];
  const facts=[name+' · '+level,...(lit && d?.purpose && d.purpose!==name?['这里用作'+d.purpose]:[]),
    '你的位置为'+location,...marks.map(m=>m.location+'有'+m.name),
    ...parts.map(p=>p.location+'的'+p.name+'朝'+p.face+(p.id==='chest'?(p.open?'，箱盖开着':'，箱盖合着'):'')+(p.clue?'。'+p.clue.replace(/。$/,''):'')),
    ...hatches.filter(h=>!h.open).map(h=>wayName[h.side]+'通往'+h.name+'的地门关着'),
    ...connections.map(c=>(d && vertical(c.way)?wayName[c.side]+'走到'+c.kind+'，':'')+c.verb+'通往'+c.name)].join('。');
  const known=(id:string)=>lit || space.seen.includes(id);
  const landings=space.decks.filter(r=>(!space.semantic||lit) && r!==d && known(r.id) && links.some(l=>l.from===r.id || l.to===r.id))
    // 过阶时只能看到接驳面的实体栏沿。既不把上层陈设提前交给前端，也不在黑暗中补出外廓。
    .map(r=>({...point(r),id:r.id,halfWidth:halfWidth(r),halfDepth:halfDepth(r),
      ...(lit && crossing && r.style==='terrace'?{terrace:true}:{})}));
  const visible=links.filter(l=>lit||!l.curve).map(l=>({...l,...(l.access?{structure:l===crossing?rig:machinery(l)}:{}),from:known(l.from)?l.from:'',to:known(l.to)?l.to:''}));
  return {name,level,floor,facts,foot,location,transit,hatches,facing:space.facing,connections,parts,marks,links:visible,landings,deck:d?{id:d.id,...point(d),style:d.style,
    halfWidth:halfWidth(d),halfDepth:halfDepth(d),ports:links.map(l=>l.from===d.id?l.side:returnSide(l))}:null,
    tiles:accessible.map(keyPoint),adjacent:active.exits.filter(k=>accessible.some(t=>t.key===k)).map(k=>{
      const tile=tiles.get(k)!,p=keyPoint(tile);
      const dir=tile.x>foot.x?'东':tile.x<foot.x?'西':tile.z>foot.z?'南':'北';
      const label=crossing?.access==='ladder' && tile.x===foot.x && tile.z===foot.z?
        (tile.y>foot.y?'攀上':'爬下')+'一档':crossing?.access==='ladder' && tile.y===foot.y &&
        (motion?.section==='exit' && rig?.steps.some(s=>s.section==='climb' && same(s.p,tile)) ||
          motion?.section==='climb') && !tile.deck?
        (motion?.section==='exit'?'转身抓住侧梁':'跨上出口平台'):
        '向'+dir+'走一步'+(tile.y===foot.y?'':tile.y>foot.y?'，上一级':'，下一级');
      return {...p,label};
    })};
}

export type Hatch={type:'hatch';from:string;zone:string;to:string;open:boolean};
export function setHatch(space:Space,a:Hatch) {
  const d=atDeck(space);
  if (!d || d.id!==a.zone) return;
  const link=space.links.find(l=>l.access==='ladder' && (l.from===a.zone && l.to===a.to || l.to===a.zone && l.from===a.to));
  if (!link || a.open===!link.closed) return;
  if (a.open) delete link.closed;
  else link.closed=true;
  if (!fitsLinks(space.links,space.barriers) || !navigation(space)) {
    if (a.open) link.closed=true;
    else delete link.closed;
    return;
  }
  return (a.open?'拉开':'合上')+'通往'+room(space,a.to).name+'的地门。';
}

// 九格是入口层上的九个实际落点。场地只画一次，切入对峙时保留既有地形和光源。
export function board(space:Space) {
  const center=room(space,'entry');
  return Array.from({length:9},(_,i)=>keyPoint(add(center,i%3-1,0,Math.floor(i/3)-1)));
}

// 空地上后来出现的生物不能让原有设施和地标换位置。没有完整的九格就保留空地。
export function settleFoe(space:Space,cell:number,name:string,art:string) {
  const deck=room(space,'entry');
  if (!deck) return false;
  const marks=deck.marks??=[];
  const tiles=board(space);
  if (marks.some(m=>m.role==='foe' || tiles.some(p=>same(p,m)))) return false;
  const p=tiles[cell]!;
  marks.push({...point(p),front:add(p,0,0,1),role:'foe',name,art});
  if (validDeck(space,deck)) return true;
  marks.pop();
  return false;
}

type Role=Pick<Mark,'role'|'name'|'art'|'jobId'>;

export function anchor(space:Space,seed:string,roles:Role[],foeCell?:number,deckId='entry') {
  const deck=space.decks.find(d=>d.id===deckId);
  if (!deck || (foeCell!==undefined && deckId!=='entry')) return false;
  deck.marks=[];
  return placeRoles(space,deck,seed,roles,foeCell);
}

export function addPerson(space:Space,seed:string,deckId:string,person:Pick<Mark,'name'|'art'|'jobId'>):boolean {
  const deck=space.decks.find(d=>d.id===deckId);
  if (!deck || space.decks.some(d=>d.marks?.some(m=>m.role==='person'))) return false;
  const hadMarks=!!deck.marks;
  const placed=placeRoles(space,deck,seed,[{role:'person',...person}]);
  if (!placed && !hadMarks) delete deck.marks;
  return placed;
}

// 给现场实体预留落点和面对面的位置。既不能挡住别的实体，也不能截断任何门口。
function placeRoles(space:Space,deck:Deck,seed:string,roles:Role[],foeCell?:number) {
  const random=randomFrom(seed+'/agents');
  const marks=deck.marks??=[];
  const terrain=foeCell===undefined?[]:board(space);
  if (foeCell!==undefined) {
    const r=roles.find(m=>m.role==='foe')!;
    const spot=point(terrain[foeCell]!);
    marks.push({...spot,front:add(spot,0,0,1),...r});
  }
  for (const r of roles) {
    if (r.role==='foe' && terrain.length) continue;
    const edge=r.role==='landmark';
    const cells=Array.from(freeTiles(deck,space.barriers,undefined,scaleY(space)).values())
      .filter(p=>onFloor(deck,p) && Math.abs(p.x-deck.x)>=(edge?2:1) && Math.abs(p.z-deck.z)<=(edge?2:1))
      .map(p=>({p,score:random(100)+(edge&&p.z<0?80:0)})).sort((a,b)=>b.score-a.score);
    let placed=false;
    for (const {p} of cells) {
      if (terrain.some(t=>same(t,p))) continue;
      if (marks.some(m=>Math.abs(m.x-p.x)+Math.abs(m.z-p.z)<3) || same(space.foot,p)) continue;
      const front=add(p,-Math.sign(p.x-deck.x),0,0);
      if (marks.some(m=>same(m.front,front))) continue;
      marks.push({...p,front,...r});
      if (validDeck(space,deck)) {placed=true;break;}
      marks.pop();
    }
    if (!placed) return false;
  }
  return true;
}
