import { catalog, pose } from '../furniture.ts';
import { axis, bodyHeight, clearStep, lift, slabDepth, type Barrier, type Cover } from './passage.ts';
import { spaceInteractions, type InteractionFace, type SupportSurface } from './scene-space.ts';
import { eaveLines, located, openingsFor, portalSide, roomHeight, rainLayers, streamFor, supportPlanes, wallOffset,
  type Finish, type Layer, type Plane, type Waterway } from './scene-surfaces.ts';
import { cell, indoors, position, supports, type Deck, type Point, type Side, type Space, type spatial } from './space.ts';

// 一次试建只读取实物和已接受的朝向。所有尺寸为实体格，Point 仍是区段内部坐标。
type View=ReturnType<typeof spatial>;
type Edge={id:string;side:Side;kind:string;gate:Point;open:boolean;locked:boolean};
type Extent={width:number;depth:number;height:number};
type Mount={
  id:string;deck:string;kind:InteractionFace['kind'];at:Point;front:Point;
  size:Extent;angle:number;material:Finish;opaque:boolean;cast:boolean;receive:boolean;
};
// 以完整件最高点留空，包括高柜顶饰、折床的四层软装、果篮提梁及箱盖全行程。
const itemHeights={counter:.82,cot:.874,cupboard:2.495,chest:1.316,screen:1.962,stool:.534,barrel:.978,basket:.858,crate:.983};
const zero={x:0,y:0,z:0};
const xyz=({x,y,z}:Point):Point=>({x,y,z});
const num=(n:number)=>Math.round(n*100000)/100000;
const local=(p:Point,o:Point):Point=>({x:num(p.x-o.x),y:num(p.y-o.y),z:num(p.z-o.z)});

function fittings(space:Space,faces:InteractionFace[]) {
  const mounts:Mount[]=[];
  for (const d of space.decks) {
    for (const item of d.layout.items) {
      const a=pose(item);
      const at=cell(d,item.x+(a.width-1)/2,item.y+(a.depth-1)/2);
      mounts.push({id:item.id,kind:'item',deck:d.id,at,front:cell(d,...a.front),
        size:{width:a.width,depth:a.depth,height:itemHeights[item.id]},angle:a.angle,
        material:item.id==='screen'||item.id==='cot'||item.id==='crate'?'cloth':'wood',
        opaque:catalog[item.id].opaque,cast:true,receive:true});
    }
    for (const face of faces.filter(f=>f.deck===d.id && (f.kind==='mark' || f.kind==='bed'))) {
      const {at,front}=face;
      if (face.kind==='mark' && (face.id==='person' || face.id==='foe')) continue;
      const bed=face.kind==='bed'?d.beds?.[Number(face.id)]:undefined;
      const center=bed?{x:(bed.x+bed.end.x)/2,y:bed.y,z:(bed.z+bed.end.z)/2}:at;
      const size=bed?{width:Math.abs(bed.x-bed.end.x)+1,depth:Math.abs(bed.z-bed.end.z)+1,height:1.65}:
        {width:1,depth:1,height:1.9};
      mounts.push({...face,at:center,size,angle:num(Math.atan2(at.x-front.x,front.z-at.z)*180/Math.PI),
        material:bed?'cloth':'wood',opaque:false,cast:true,receive:true});
    }
  }
  return mounts;
}

// 内开木门和玻璃店门采用 B649 的原轴与自带框。轴在楼面边沿以外，扇、把手和横栓均向门斗摆动。
// 不把 2.20 格旧洞套在这两扇门上。相同门号在街侧和屋侧选同一门型。
const profiles={
  '01':{pivot:-.568,edge:.641,clear:2.322,handle:.465,hand:1.052,grip:.18},
  '08':{pivot:.566,edge:-.637,clear:2.355,handle:-.533,hand:.993,grip:.213},
};
export function doorway(edge:Edge,d:Deck,foot:Point,side=edge.side) {
  const model=(edge.id.charCodeAt(edge.id.length-1)&1)?'01':'08';
  const spec=profiles[model],origin=located(foot,side,0,.78);
  const pivot=located(origin,side,spec.pivot,0);
  const sign=Math.sign(spec.edge-spec.pivot);
  const radius=Math.abs(spec.edge-spec.pivot);
  const open=edge.open && !edge.locked;
  const freeEdge=(angle:number)=>located(pivot,side,sign*radius*Math.cos(angle),radius*Math.sin(angle));
  const sweep=Array.from({length:10},(_,i)=>freeEdge(i*Math.PI/18));
  const grip=located(pivot,side,open?sign*spec.grip:spec.handle-spec.pivot,
    open?Math.abs(spec.handle-spec.pivot):-spec.grip,spec.hand);
  // 整个开合过程的包络含把手，向前预留 .23，向后 1.21。端部再留少量装配缝。
  const center=located(origin,side,0,.49);
  const wide=axis[side][0]!==0;
  const envelope:Barrier={...center,kind:'swing',width:wide?1.46:1.6,depth:wide?1.6:1.46,height:2.37};
  return {id:edge.id,deck:d.id,side,model,origin,pivot,front:xyz(foot),offset:wallOffset(d,foot,side),grip,
    open,locked:edge.locked,sweep,envelope,clearWidth:1.34,clearHeight:spec.clear,lintel:2.82,
    swing:sign*90,angle:open?sign*90:0,room:indoors(d),radius};
}
export type Door=ReturnType<typeof doorway>;

// 供选址和验收复用。门框和转轴属于门件自身；门斗占用尽头之外的空间，不挤入室内通路。
export function doorFits(space:Space,door:Door) {
  if (door.clearHeight<bodyHeight || door.clearWidth<.53 ||
      !clearStep(door.front,door.front,[door.envelope,...(space.barriers??[])])) return false;
  const box=door.envelope;
  const intersects=(b:Barrier)=>Math.abs(box.x-b.x)<(box.width+b.width)/2-.0001 &&
    Math.abs(box.z-b.z)<(box.depth+b.depth)/2-.0001 &&
    (box.y-b.y)*lift<b.height-.0001 && (b.y-box.y)*lift<box.height-.0001;
  return !space.barriers?.some(b=>b.kind!=='swing' && intersects(b)) &&
    !space.links.some(l=>l.path.some((p,i)=>!clearStep(l.path[i-1]??p,p,[box])));
}

// 建造端可把同一扇门在另一侧的门前记录交给本函数。没有边资料时只推导门口，不推测锁态。
export function doorMounts(space:Space,edges:Edge[],origin:Point=zero) {
  return edges.flatMap(edge=>{
    if (edge.kind!=='door') return [];
    const portal=space.portals?.[edge.id],foot=portal?.foot??local(edge.gate,origin);
    const d=space.decks.find(r=>r.id===(portal?.deck??'entry'));
    if (!d) return [];
    const side=portal?.facing?portalSide(d,foot,portal.facing):edge.side;
    return [doorway(edge,d,foot,side)];
  });
}

// 支承和让视分开。土台或桥下已有可走面时，柱脚须退到路外，梁底保留完整净高。
export function bridgeSeats(bridge:Cover,planes:Plane[],bed:number) {
  const east=bridge.width>=bridge.depth,side=east?'east':'south';
  const length=Math.max(bridge.width,bridge.depth),width=Math.min(bridge.width,bridge.depth);
  const posts:{foot:Point;top:Point;size:number}[]=[];
  const seats=[-1,1].map(s=>located(bridge,side,0,s*length/2));
  const count=Math.max(1,Math.ceil(length/4)),size=width>=3?.36:.21,margin=size/2+.06;
  for (let i=0;i<=count;i++) {
    const along=(length-.32)*(i/count-.5);
    for (const sign of [-1,1]) {
      const at=located(bridge,side,sign*(width/2-.14),along);
      const top=located(at,side,0,0,-slabDepth);
      const occupied=planes.some(p=>p.y<at.y && p.y>=bed &&
        Math.abs(p.x-at.x)<p.width/2+margin && Math.abs(p.z-at.z)<p.depth/2+margin);
      if (!occupied && bed<top.y) posts.push({foot:{...at,y:bed},top,size});
    }
  }
  return {side,length,width,seats,posts};
}

// 先用完整低岸排柱，再只带出几何点。两端用相同精度，连柱顶的逻辑高度一起换算。
function projectedWater(w:Waterway,planes:Plane[],from:Point,origin:Point) {
  const offset=local(origin,from);
  const move=(p:Point)=>local(p,offset);
  const b=w.crossing,{seats,posts}=bridgeSeats(b,planes,w.bed);
  const crossing:Cover={...move(b),kind:'bridge',width:b.width,depth:b.depth};
  return {...move(w),width:w.width,depth:w.depth,flow:w.flow,bed:num(w.bed-offset.y),crossing,
    seats:seats.map(move),posts:posts.map(({foot,top,size})=>({foot:move(foot),top:move(top),size}))};
}

// surfaces 是这一街口获准公开的邻段局部铺面。低岸、贴边铺宽、同段其他街口都不授权展示桥。
export function projectStreetStream(space:Space,surfaces:readonly SupportSurface[],from:Point,origin:Point,lit:boolean) {
  if (!lit) return null;
  const w=streamFor(space);
  if (!w || !surfaces.some(p=>p.kind==='street' && p.y===w.crossing.y && overlaps(p,w.crossing))) return null;
  return projectedWater(w,supportPlanes(space),from,origin);
}

function project(space:Space,edges:Edge[],origin:Point) {
  const surfaces=supportPlanes(space);
  const covers=rainLayers(space,surfaces);
  const windows=space.decks.flatMap(d=>openingsFor(space,d));
  const doors=doorMounts(space,edges,origin);
  const eaves=eaveLines(space,covers);
  const interactions=spaceInteractions(space);
  for (const door of doors) if (!interactions.some(i=>i.kind==='portal' && i.id===door.id))
    interactions.push({kind:'portal',deck:door.deck,id:door.id,at:door.origin,front:door.front});
  const mounts=fittings(space,interactions);
  const stream=streamFor(space);
  return {surfaces,covers,windows,eaves,doors,mounts,interactions,stream,
    solids:(space.barriers??[]).map(b=>({...b}))};
}
export const assembleSpace=(space:Space,edges:Edge[]=[],origin:Point=zero)=>project(space,edges,origin);

function blank(section:string) {
  return {section,roomHeight:0,surfaces:[] as Plane[],covers:[] as Layer[],windows:[] as ReturnType<typeof openingsFor>,
    doors:[] as Door[],eaves:[] as ReturnType<typeof eaveLines>,mounts:[] as Mount[],solids:[] as Barrier[],
    interactions:[] as InteractionFace[],stream:null};
}
const overlaps=(a:Point & {width:number;depth:number},b:Point & {width:number;depth:number})=>
  Math.abs(a.x-b.x)<(a.width+b.width)/2 && Math.abs(a.z-b.z)<(a.depth+b.depth)/2;

// 直接提供给 sceneFrame，所有结果均为局部坐标。野地的跨谷桥和附屋由 wilderness 最后裁定，
// 这里不能借挡雨、挂点、阴影或倒影提前给出一座未见的房子。
export function componentFrame(space:Space,view:View,lit:boolean,edges:Edge[],section:string,origin:Point=zero) {
  if (!lit) return blank(section);
  const current=view.deck?.id;
  const parts=project(space,edges,origin);
  const links=new Set(space.links.flatMap((l,i)=>view.links.some(v=>v.from===l.from && v.to===l.to)?[i]:[]));
  const visibleDecks=new Set(view.landings.map(d=>d.id));
  // 本段的低岸步道与街台相连，沿桥底直到水线。邻段只取 projectStreetStream 的几何。
  const water=parts.stream;
  const surfaces=parts.surfaces.filter(s=>s.link==null?
    s.deck===current || !!s.deck && visibleDecks.has(s.deck) && (s.kind==='floor' ||
      s.kind==='street' && water && (s.bridge || s.y<water.crossing.y)):links.has(s.link));
  const covers=parts.covers.filter(c=>{
    if (c.kind==='bridge') return !space.decks.some(d=>d.style==='wild') &&
      surfaces.some(p=>p.y<=c.y && overlaps(p,c));
    if (c.link!==null) return links.has(c.link);
    if (c.deck===current) return true;
    return c.kind==='floor' && surfaces.some(s=>s.y<c.y && overlaps(s,c));
  });
  const solids=parts.solids.filter(b=>b.kind!=='lantern' && b.kind!=='monument' && b.kind!=='cliff' && surfaces.some(s=>s.y<=b.y &&
    (b.y-s.y)*lift<3.6 && overlaps(b,s)));
  const windows=parts.windows.filter(w=>w.deck===current);
  const doors=parts.doors.filter(d=>d.deck===current);
  const eaves=parts.eaves.filter(e=>e.deck===current && covers.some(c=>e.id===c.id+'/'+e.side));
  const mounts=parts.mounts.filter(m=>m.deck===current);
  const interactions=parts.interactions.filter(f=>f.deck===current &&
    (f.kind!=='portal' || edges.some(e=>e.id===f.id)));
  const stream=water && surfaces.some(s=>overlaps(s,water) || overlaps(s,water.crossing))?
    projectedWater(water,parts.surfaces,zero,zero):null;
  const deck=space.decks.find(d=>d.id===current);
  return {section,roomHeight:deck && indoors(deck)?roomHeight(space,deck):0,
    surfaces,covers,windows,eaves,doors,mounts,solids,interactions,stream};
}

// 两侧门前、家具正面与插灯操作格共用检查口。组件查询不替代导航，也不改变任何可走格。
export function supportedFace(d:Deck,f:InteractionFace) {
  return f.deck===d.id && supports(d,f.front);
}
export function mountKey(section:string,deck:string,kind:string,id:string,at:Point) {
  return JSON.stringify([section,deck,kind,id,position(at)]);
}

// 服务启动时读入扩展目录。当前进程锁定同一份规则和版本指纹，保证预览、提交和回放一致。
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createEmptyRegistry, isValidId, mergeContentPack, type ContentExtensionPack,
  type V2State, type WorldRegistry } from './contracts.ts';
import { registerS1, validateS1 } from './library.ts';
import { createRequire } from 'node:module';
const loadWorldModule=createRequire(import.meta.url);
import { registerS3, withApprenticeships } from './life-sim.ts';
import { registerS4, atlas, baseAtlas, validateAtlas, starts, cityManifest } from './cities/registry.ts';
import { settlementData, withSettlements } from './cities/settlement.ts';
import { residentName } from './cities/residents.ts';
import type { Atlas } from './cities/types.ts';

import { depthModules } from './depth-bus.ts';
const extensionRoot=fileURLToPath(new URL('../../content/extensions/',import.meta.url));
function extensions(dir:string) {
  return existsSync(dir)?readdirSync(dir,{withFileTypes:true}).filter(e=>e.isFile() && /\.json$/i.test(e.name))
    .map(e=>join(dir,e.name)).sort():[];
}
function loadPack(file:string,registry:WorldRegistry) {
  const p=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''), (key,value:unknown)=>{
    if (['__proto__','constructor','prototype'].includes(key)) throw new Error('扩展包字段无效 '+file);
    return value;
  }) as ContentExtensionPack;
  if (!p || p.format!=='soul-v2-pack/1' || !isValidId(p.id) || !p.name?.trim() || !Number.isSafeInteger(p.version))
    throw new Error('世界扩展包格式或版本错误 '+file);
  for (const [group,rows] of Object.entries(p)) {
    if (['format','id','name','version'].includes(group)) continue;
    if (group==='depth' && rows && typeof rows==='object' && !Array.isArray(rows)) {
      for (const [bucket,defs] of Object.entries(rows)) {
        const keys=Array.isArray(defs)?defs.map(x=>x?.id):Object.keys(defs as object);
        if (!/^[a-z][a-zA-Z0-9_]*$/.test(bucket)||keys.some(x=>typeof x!=='string'||!isValidId(x))||new Set(keys).size!==keys.length)
          throw new Error(file+' 重复或无效编号 depth.'+bucket);
      }
      continue;
    }
    if (!Object.hasOwn(registry,group) || !Array.isArray(rows)) throw new Error(file+' 数据组无效 '+group);
    const ids=new Set<unknown>();
    for (const row of rows) {
      const key=group==='loreMap'?row?.uid:row?.id;
      if (ids.has(key) || (group==='loreMap'?!Number.isSafeInteger(key):typeof key!=='string'||!isValidId(key)))
        throw new Error(file+' 重复或无效编号 '+group+' '+key);
      ids.add(key);
    }
  }
  mergeContentPack(registry,p);
  return p;
}

export function buildWorldRegistry(dir=extensionRoot): WorldRegistry {
  const reg=createEmptyRegistry();
  // 交通模块本身要读取地图组件。延迟取 S2 可避免从 travel.ts 进入时在初始化前读取 defaultLines。
  const {registerS2}=loadWorldModule('./newspaper.ts') as typeof import('./newspaper.ts');
  registerS1(reg);
  registerS2(reg);
  registerS4(reg);
  registerS3(reg);
  for (const mod of depthModules) mod.register(reg);
  const ids=new Set<string>();
  for (const file of extensions(dir)) {
    const pack=loadPack(file,reg);
    if (ids.has(pack.id)) throw new Error('重复的世界扩展包 '+pack.id);
    ids.add(pack.id);
  }
  if (ids.size) {
    validateS1(reg);
    for (const city of reg.cities.values()) {
      if (city.retired) continue;
      if (city.nationId && !reg.nations.has(city.nationId)) throw new Error('未知的所属国家 '+city.nationId);
      validateAtlas(atlas(reg,city.id));
    }
  }
  return reg;
}
let cache:{registry:WorldRegistry;digest:string}|undefined;
export function worldRegistry() {
  if (!cache) {
    const registry=buildWorldRegistry();
    const digest=createHash('sha256').update(JSON.stringify(registry,(_,v)=>v instanceof Map?[...v]:v)).digest('hex');
    cache={registry,digest};
  }
  return cache.registry;
}
export function registryDigest() {worldRegistry();return cache!.digest;}
export function scopedRegistry(v2:V2State,reg=worldRegistry()) {
  return withApprenticeships(withSettlements(v2,reg));
}
const nameTables=new WeakMap<WorldRegistry,Record<string,string>>();
function itemNames(reg:WorldRegistry) {
  const names:Record<string,string>={};
  for(const p of settlementData.prototypes) names[p.id]=p.name;
  for (const group of [reg.items,reg.ammo,reg.weapons,reg.armor,reg.homeMods,reg.courses,reg.jobs,reg.casinoGames,
    reg.orgs,reg.presses,reg.spells,reg.facilities,reg.lines,reg.relics,reg.properties,reg.races,reg.cities])
    for (const entry of group.values()) names[entry.id]=entry.name;
  // 执照没有单独的条目，随发证的课程、分会和见证过的事件取名。
  for(const c of reg.courses.values()) for(const g of c.grants??[])
    if('license' in g&&g.license) names[g.license]=c.name.replace(/许可$/,'')+(c.name.endsWith('许可')?'许可':'执照');
  for(const org of reg.orgs.values() as Iterable<{id:string;name:string;services?:object;stories?:{grant:string;title:string}[]}>) {
    for(const q of org.stories??[]) names[q.grant]=org.name+'凭证「'+q.title+'」';
    for(const service of Object.keys(org.services??{})) names['lic.'+org.id+'.'+service]=org.name+'许可';
  }
  return Object.assign(names,{'lic.safe_passage':'清白通行证','lic.vault':'禁书地库阅览证','lic.apprentice':'学徒册'});
}
/** 各部门按编号记账。写进菜单、短讯和裁决给人看时，编号一律换成名称。 */
export function plain(reg:WorldRegistry,text:string):string {
  return text.replace(/\b[a-z]+(?:\.[\w-]+)+/g,id=>{
    if(id.startsWith('hunter.')) return '无名猎手';
    const town=reg.cities.get(/^npc\.r\.(.+)\.\d+$/.exec(id)?.[1]??'');
    if(town) return residentName(town as unknown as Atlas,id)??id;
    const home=/^witness\.(.+)$/.exec(id)?.[1];
    if(home) return (reg.cities.get(home)?.name??'远方')+'的街坊';
    const ward=/^lic\.shelter\.(.+)$/.exec(id)?.[1];
    if(ward) return '收容凭证（'+plain(reg,ward)+'）';
    let table=nameTables.get(reg);
    if(!table) {
      table=itemNames(reg);
      for(const god of reg.deities.values()) for(const face of [god,...god.aliases]) table[face.id]=face.name;
      for(const city of reg.cities.values()) for(const place of [...city.districts,...city.buildings,...city.gates]) if('name' in place) table[place.id]=place.name as string;
      nameTables.set(reg,table);
    }
    return Object.hasOwn(table,id)?table[id]!:id;
  });
}
export function cityCatalog(reg=worldRegistry()) {
  const cities=starts(reg).map(row=>{
    const entry=cityManifest.cities.find(e=>e.id===row.id);
    const city=baseAtlas(reg,row.id); // 只列名目，不编译立体结构：八座城全编译要好几秒
    const module='/scene-assets/'+(entry?.module??'cities/'+row.id+'/index.js');
    const addresses=[...city.buildings,...city.properties].filter(p=>!p.retired).map(p=>({
      id:p.id,name:p.name,district:p.district,facilities:'facilities' in p?p.facilities:[],
      ...('tenure' in p?{tenure:p.tenure,modSlots:p.modSlots}:{})}));
    const hooksUrl=module.replace(/index\.js$/,'hooks.json');
    const custom=entry || [module,hooksUrl].every(file=>existsSync(new URL('../../web/world'+file,import.meta.url)));
    return {...row,addresses,...(custom?{module,hooksUrl}:{}),levels:city.levels,
      greeting:city.greeting,architectureStyle:city.architectureStyle,
      lightingPreset:city.lightingPreset,loreUids:city.lore.map(l=>l.uid)};
  });
  return {version:cityManifest.version,cities,names:itemNames(reg),
    games:[...reg.casinoGames.values()].filter(g=>!g.retired).map(({id,name,kind,venue,minBet,maxBet,houseEdge})=>
      ({id,name,kind,venue,minBet,maxBet,houseEdge})),
    races:[...reg.races.values()].filter(r=>!r.retired),
    deities:[...reg.deities.values()].filter(d=>!d.retired).map(({id,name})=>({id,name}))};
}
