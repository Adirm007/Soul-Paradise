import { catalog, directions, fits, footprint, inspectLayout, randomFrom, roomSize,
  validProposal, type Furniture, type Item, type Layout } from '../furniture.ts';

// 以靠近主入口的一端为前场。工作桌偏向来客一侧，床和衣橱放在后段，取用面尽量朝向中间。
// 同一套家具按门向旋转分区。位置只是排序，不能替代提案的硬约束、通行或交互校验。
function preference(item:Item,width:number,depth:number,door:[number,number]) {
  const cx=(roomSize.cols-1)/2,cz=(roomSize.rows-1)/2;
  const x=item.x+(width-1)/2-cx,z=item.y+(depth-1)/2-cz;
  const dx=door[0]-cx,dz=door[1]-cz;
  const normal=Math.abs(dx/cx)>Math.abs(dz/cz)?[Math.sign(dx),0] as const:[0,Math.sign(dz)] as const;
  const [nx,nz]=normal,near=x*nx+z*nz,across=z*nx-x*nz;
  const [fx,fz]=footprint(item).front;
  const facesCenter=Math.hypot(fx-cx,fz-cz)<Math.hypot(x,z);
  const rest=item.id==='cot' || item.id==='cupboard' || item.id==='screen';
  const work=item.id==='counter' || item.id==='stool';
  const row=rest?-2:work?1:0,column=rest?2:work?-1.6:2.7;
  return (facesCenter?36:0)-Math.abs(near-row)*26-Math.abs(across-column)*18;
}

export function furnish(seed:string,proposal:unknown,doors:[number,number][]=[]):Layout|undefined {
  if (!validProposal(proposal)) return;
  const {furniture,rules,facing}=proposal;
  const random=randomFrom(seed);
  const {cols,rows}=roomSize;
  // 独立大屋可以在摆设画布以外多留一圈回廊。门口在画布外时，从回廊走到最近的内边。
  const entries=doors.map(([x,y]):[number,number]=>[Math.max(0,Math.min(cols-1,x)),Math.max(0,Math.min(rows-1,y))]);
  const principal:[number,number]=entries.at(-1)??[(cols-1)/2,rows-1];
  const weight=(s:Furniture)=>rules.filter(r=>r.item===s || r.target===s).length*8+
    Number(!!facing?.[s])*4+catalog[s].width*catalog[s].depth;
  const parts=[...furniture].sort((a,b)=>weight(b)-weight(a));
  const candidates=parts.map(id=>{
    const list:{item:Item;score:number}[]=[];
    const face=facing?.[id];
    for (const dir of face?[face]:directions) {
      const {width,depth}=footprint({id,x:0,y:0,facing:dir});
      for (let y=0;y<=rows-depth;y++) for (let x=0;x<=cols-width;x++) {
        const item={id,x,y,facing:dir};
        const [a,b]=footprint(item).front;
        if (a<0 || b<0 || a>=cols || b>=rows || entries.some(([u,v])=>x<=u && u<x+width && y<=v && v<y+depth)) continue;
        const wall=dir==='north'?y+depth===rows:dir==='south'?y===0:dir==='west'?x+width===cols:x===0;
        const score=random(84)+preference(item,width,depth,principal)+(wall?(catalog[id].opaque?180:12):0);
        list.push({item,score});
      }
    }
    return list.sort((a,b)=>b.score-a.score).map(r=>r.item);
  });
  const placed:Item[]=[];
  let budget=15000;
  function fill(i:number):boolean {
    if (i===parts.length) return true;
    const set=new Set(parts.slice(0,i+1));
    const checks=rules.filter(r=>set.has(r.item) && set.has(r.target) && (r.item===parts[i]||r.target===parts[i]));
    for (const option of candidates[i]!) {
      if (--budget<0) return false;
      placed.push(option);
      if (checks.every(rule=>fits(placed,rule)) && !inspectLayout(placed,[],undefined,entries).length && fill(i+1)) return true;
      placed.pop();
    }
    return false;
  }
  if (fill(0)) return {version:2,items:placed,fallback:false};
}

import { foot, type Archetype, type Bounds, type Interior, type InteriorPlan, type Owner } from './cities/types.ts'
import { buildInteriorV4, interiorDoorV4, onRoomGrid, rectOf } from './space3d/interior-v4.ts'

type Foot=ReturnType<typeof foot>

// 旧档扩街、聚落的原始房宽仅用于换算坐标，沿用当时抽取次序。
function design(place:Owner):InteriorPlan {
  if(place.interiorPlan)return place.interiorPlan
  const roll=randomFrom('interior/'+place.district+'/'+place.id)
  const home='tier' in place
  const pick=<T>(values:T[])=>values[roll(values.length)]!
  const mirror=!!roll(2)
  const kit=home?'shellResidence':place.shellKit
  const civic=kit==='shellOffice'||kit==='shellBank'||kit==='shellPost'
  const trade=kit==='shellWarehouse'||kit==='shellWorkshop'
  const services=home?[]:place.facilities
  const large=home||place.interior==='full'||!!place.basements||trade||kit==='shellResidence'||
    kit==='shellGuild'||kit==='shellClinic'||services.some(k=>['inn','theater','arena','school','station','canteen','bath'].includes(k))
  if(!large){
    const archetype=pick<Archetype>(civic?['shop','studio']:['shop','stall','parlour','studio'])
    const paired=archetype==='stall'||archetype==='studio'
    return {archetype,width:12+roll(3)*2,depth:10+roll(3)*2,mirror,
      portalCenters:paired?[-2-roll(2),2+roll(2)]:[roll(7)-3]}
  }
  const candidates:Archetype[]=home?['manor','gallery','lodge','quay']:
    services.includes('inn')||kit==='shellResidence'?['lodge','cloister','manor']:
    services.includes('theater')||services.includes('arena')?['theatre','nave']:
    kit==='shellClinic'?['ward','cloister']:trade?['forge','tower','quay']:
    civic?['court','archive','exchange']:['nave','tower','gallery','ward','lodge']
  const archetype=pick(candidates)
  const grand=home?place.tier>=4:place.interior==='full'
  return {archetype,mirror,width:(grand?26:22)+2*roll(4),depth:(archetype==='exchange'||grand?24:20)+2*roll(4),
    stair:!home&&place.basements?'wing':pick(['return','elbow','wing'] as const)}
}

export const interiorEntrance=interiorDoorV4
const within=(r:Bounds,p:Foot,gap=0)=>p.x>=r.x0-gap&&p.x<=r.x1+gap&&p.z>=r.z0-gap&&p.z<=r.z1+gap
const same=(a:Foot,b:Foot)=>a.x===b.x&&a.y===b.y&&a.z===b.z

// 城市场景、居民排位、交互菜单多次请求同一房间。保留最近一批纯布局，不缓存角色或装修状态。
const rooms=new Map<string,ReturnType<typeof buildInteriorV4>>()
export function cityInterior(place:Owner & {innTopology?:string;interiorTopology?:string}){
  const k=JSON.stringify([place.id,place.interiorPlan?.archetype,place.innTopology??place.interiorTopology,
    ...('tier' in place?[place.modSlots]:[place.shellKit,place.facilities,place.activities])])
  let r=rooms.get(k)
  if(!r){
    r=buildInteriorV4(place)
    if(rooms.size>=96)rooms.delete(rooms.keys().next().value!)
    rooms.set(k,r)
  }
  return r
}

export function roomFloor(room:Interior,y:number){
  return room.surfaces.reduce((a,b)=>Math.abs(b.y-y)<Math.abs(a.y-y)?b:a).floor
}
function supported(room:Interior,p:Foot,m:number){
  return room.surfaces.some(b=>{
    if(b.y!==p.y||!within(b,p,-m))return false
    const slab=room.planV4?.slabs.find(s=>s.id===(b as typeof b & {slabId?:string}).slabId)
    return !slab?.holes.some(h=>within(rectOf(h),p,m-.0001)&&!room.planV4?.slabs.some(a=>
      a.kind==='landing'&&a.y===p.y&&a.outline[0]!.x===h[0]!.x&&a.outline[0]!.z===h[0]!.z&&
      a.outline[2]!.x===h[2]!.x&&a.outline[2]!.z===h[2]!.z))
  })
}

// 旧层号与新楼板一一就近匹配。直接枚举该层连通格，避免隔墙或挑空把旧档脚点困在孤岛。
export function mapLegacyInterior(place:Owner,at:Foot):Foot{
  const room=cityInterior(place),old=design(place)
  const floor=Math.round(at.y/3)
  const diff=(n:number)=>Math.abs(n-floor)
  const target=room.surfaces.reduce((a,b)=>diff(b.floor)<diff(a.floor)?b:a).floor
  const slabs=room.surfaces.filter(b=>b.floor===target)
  const bounds=(x:'x0'|'x1'|'z0'|'z1',op:typeof Math.min)=>op(...slabs.map(b=>b[x]))
  const x0=bounds('x0',Math.min),x1=bounds('x1',Math.max),z0=bounds('z0',Math.min),z1=bounds('z1',Math.max)
  const u=(x0+x1)/2+at.x*(x1-x0)/old.width,v=(z0+z1)/2+at.z*(z1-z0)/old.depth
  let best=room.door,cost=Infinity
  for(let x=Math.ceil(x0);x<=x1;x++)for(let z=Math.ceil(z0);z<=z1;z++){
    const p=foot(x,slabs[0]!.y,z),d=(x-u)**2+(z-v)**2
    if(d<cost&&roomSlab(room,p)){cost=d;best=p}
  }
  return {...best}
}

export function roomSpan(room:Interior,first:number,count:number) {
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(count)||first<1||count<1||first+count-1>room.slots.length)return false
  const start=room.slots[first-1]!
  const dx=start.at.x===start.front.x?1:0,dz=1-dx
  for(let i=0;i<count;i++){
    const next=room.slots[first+i-1]!
    if(next.index!==first+i||next.roomId!==start.roomId||next.at.y!==start.at.y||next.front.y!==start.front.y||
      next.at.x!==start.at.x+i*dx||next.at.z!==start.at.z+i*dz||
      next.front.x!==start.front.x+i*dx||next.front.z!==start.front.z+i*dz||
      !supported(room,next.at,.45)||!roomSlab(room,next.front))return false
  }
  return true
}

export function roomStandingMargin(_place:Owner){return .45}
export function roomFoot(room:Interior,p:Foot){
  return roomSlab(room,p)||room.stairs.some(s=>s.path.some(q=>same(q,p)))
}

export function roomSlab(room:Interior,p:Foot,margin=0){
  if(!margin&&Number.isInteger(p.x)&&Number.isInteger(p.z)){
    const allowed=onRoomGrid(room,p)
    if(allowed!==undefined)return allowed
  }
  if(same(room.door,p))return !margin
  const landing=room.stairs.some(s=>same(s.path[0]!,p)||same(s.path.at(-1)!,p))
  if(landing)return !margin
  const m=Math.max(.449,margin)
  if(!supported(room,p,m))return false
  if(room.stairs.some(s=>(s.path[0]!.y===p.y||s.path.at(-1)!.y===p.y)&&s.runs.some(b=>within(b,p,m))))return false
  if(room.solids.some(b=>p.y===b.y&&Math.abs(p.x-b.x)<b.halfX+m&&Math.abs(p.z-b.z)<b.halfZ+m))return false
  if(room.slots.some(({at})=>p.y===at.y&&Math.abs(p.x-at.x)<.45+m&&Math.abs(p.z-at.z)<.45+m))return false
  if(margin>0){
    if(room.partitions.some(w=>w.y===p.y&&Math.abs((w.axis==='x'?p.z:p.x)-w.at)<1+margin&&
      w.openings.some(o=>Math.abs((w.axis==='x'?p.x:p.z)-o.center)<o.width/2+margin)))return false
    if(room.corridors.some(b=>b.y===p.y&&within(b,p)))return false
  }
  return true
}

// 键盘每次约走一米。只走当前方向的连续踏级，在转台上可以换向或原路折返。
function onStair(path:Foot[],from:Foot,to:Foot){
  const i=path.findIndex(p=>same(p,from))
  if(i<0)return
  const dx=to.x-from.x,dz=to.z-from.z
  if(Math.abs(Math.hypot(dx,dz)-1)>.001)return
  for(const dir of [-1,1]){
    let j=i
    while(path[j+dir]){
      const a=path[j]!,b=path[j+dir]!
      if((b.x-a.x)*dx+(b.z-a.z)*dz<=0||Math.hypot(b.x-from.x,b.z-from.z)>1.001)break
      j+=dir
    }
    if(j!==i)return path[j]
  }
}

// 显式三维点按真实梯级、转台及楼层命中。沿用高度的平面指令只在梯井范围吸附，
// 从平台侧面走过不会掉进下层，同一投影上的不同地库梯段也不能捷径直穿。
export function roomDestination(room:Interior,from:Foot,to:Foot):Foot {
  const held=from.y===to.y
  const target=foot(Math.round(to.x),to.y,Math.round(to.z))
  for(const {path} of room.stairs){
    const exact=path.find(p=>same(p,to))
    if(exact)return exact
    if(held){
      const next=onStair(path,from,to)
      if(next)return next
    }
  }
  if(roomSlab(room,target))return target
  let best:Foot|undefined,score=Infinity
  for(const s of room.stairs){
    const y0=s.path[0]!.y,y1=s.path.at(-1)!.y
    if(to.y<Math.min(y0,y1)||to.y>Math.max(y0,y1))continue
    for(let i=1;i<s.path.length;i++){
      const a=s.path[i-1]!,b=s.path[i]!,dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
      const along=((to.x-a.x)*dx+(to.z-a.z)*dz)/length
      const across=Math.abs((to.x-a.x)*dz-(to.z-a.z)*dx)/length
      if(across>s.width/2+.001||along<-.001||along>length+.001)continue
      const p=held||a.y===b.y?along<length/2?a:b:b
      if(!held&&Math.abs(p.y-to.y)>.02)continue
      const cost=across+Math.abs(to.y-p.y)*.01
      if(cost<score){best=p;score=cost}
    }
  }
  return best??target
}
