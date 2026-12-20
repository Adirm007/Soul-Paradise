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

import type { Owner } from './cities/types.ts'
import { foot } from './cities/types.ts'
import { hookIdForRoom, primaryRoomId } from './contracts.ts'

// 米制坐标与精装模型共用。入口、楼梯及家具操作面均按房间局部坐标登记。
// 各层是同一房间的承载面，地下卷宗间同样不用另造房号。
export function cityInterior(place:Owner) {
  const id=primaryRoomId(place.id),home='tier' in place
  const full=home||place.interior==='full'
  const basement=home?0:place.basements??0
  const halfX=full?8:3,halfZ=full?7:2
  const service=home?['起居','来客','收纳']:place.facilities
  const activities=(place as {activities?:string[]}).activities
  const zones=(full?[foot(-4,0,1),foot(0,0,-2),foot(3,3,-4)]:[foot(-1,0,1),foot(1,0,1)])
    .map((front,i)=>({front,at:foot(front.x,front.y,front.z-1),label:activities?.[i]??place.name,
      service:service[i%service.length]??'inspect'}))
  const surfaces=[{floor:0,y:0,x0:-halfX,x1:halfX,z0:-halfZ,z1:halfZ}]
  const stairs:{from:number;to:number;path:ReturnType<typeof foot>[]}[]=[]
  if(full) {
    surfaces.push({floor:1,y:3,x0:-8,x1:8,z0:-7,z1:-3})
    // 二十级、级高 15 cm、进深 30 cm，楼板在末级收口。
    stairs.push({from:0,to:1,path:Array.from({length:21},(_,i)=>foot(6,i*15/100,3-i*30/100))})
  }
  for(let n=1;n<=basement;n++) {
    const x=n%2?-6:6
    surfaces.push({floor:-n,y:-3*n,x0:-8,x1:8,z0:-7,z1:7})
    stairs.push({from:1-n,to:-n,path:Array.from({length:21},(_,i)=>foot(x,3-3*n-i*15/100,3-i*30/100))})
    zones.push({front:foot(0,-3*n,0),at:foot(0,-3*n,-1),label:activities?.[2+n]??'地下'+n+'层',service:service.at(-1)??'inspect'})
  }
  // 与地契的一基槽位一致。墙面连续编组，中轴、上下梯口和操作面不计入槽数。
  const bays=[
    ...[-7,-6,-5,-4,-3,-2,2,3,4,5,6,7].map(x=>({at:foot(x,0,6),front:foot(x,0,5)})),
    ...[-7,-6,-5,-4,-3,-2,-1,0,1,5,6,7].map(x=>({at:foot(x,3,-6),front:foot(x,3,-5)})),
    ...[1,2,3,4].map(z=>({at:foot(-7,0,z),front:foot(-6,0,z)}))
  ]
  const slots=home?bays.slice(0,place.modSlots).map((p,i)=>({index:i+1,...p})):[]
  const solids=zones.map(({at})=>({...at,halfX:full?1.25:.45,halfZ:full ? .9 : .45}))
  // 压力罐、陈列柜和床布置在侧壁，避开中轴与通向夹层的横道。
  if(full)solids.push({...foot(-4,0,-1),halfX:1.25,halfZ:1.4},
    {...foot(0,0,-4),halfX:1.5,halfZ:1.25},{...foot(3,3,-6),halfX:1.4,halfZ:.85})
  return {id,model:hookIdForRoom(id),door:foot(0,0,halfZ),clearance:2.7,surfaces,stairs,zones,slots,solids,
    ...(home||!place.shellKit?{}:{shellKit:place.shellKit})}
}

// 地契编号连续不保证相邻。门洞、夹层和转角两侧的格位不能合放同一件家具。
export function roomSpan(room:ReturnType<typeof cityInterior>,first:number,count:number) {
  const start=room.slots[first-1]
  if(!start||first+count-1>room.slots.length)return false
  for(let i=1;i<count;i++){
    const next=room.slots[first+i-1]!
    if(next.at.y!==start.at.y||Math.hypot(next.at.x-start.at.x,next.at.z-start.at.z)!==i||
      Math.hypot(next.front.x-start.front.x,next.front.z-start.front.z)!==i)return false
  }
  return true
}

// 住客与寻路使用同一楼板和净高，避免把人摆进柜子、楼梯斜面和预留装修位。
export function roomFoot(room:ReturnType<typeof cityInterior>,p:ReturnType<typeof foot>){
  const slab=room.surfaces.find(f=>f.y===p.y)
  if(!slab||p.x<slab.x0||p.x>slab.x1||p.z<slab.z0||p.z>slab.z1)return false
  if(room.solids.some(b=>b.y===p.y&&Math.abs(p.x-b.x)<b.halfX&&Math.abs(p.z-b.z)<b.halfZ)||
    room.slots.some(({at})=>at.x===p.x&&at.y===p.y&&at.z===p.z))return false
  return !room.stairs.some(l=>{
    const first=l.path[0]!,last=l.path.at(-1)!
    if(Math.abs(p.x-first.x)>1)return false
    if(p.y===first.y&&first.y>last.y)return p.z<3&&p.z>=-3
    return p.y===Math.min(first.y,last.y)&&(first.y>last.y?p.z>-3&&p.z<=1:p.z<3&&p.z>=-1)
  })
}

