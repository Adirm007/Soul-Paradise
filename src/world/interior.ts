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

import { foot, type Aperture, type Archetype, type Bounds, type Interior, type InteriorPlan,
  type Owner, type RoomSolid, type RoomStair, type RoomSurface, type SubRoom, type WorkFace } from './cities/types.ts'
import { hookIdForRoom, primaryRoomId } from './contracts.ts'

type Foot = ReturnType<typeof foot>

// 游历生成的铺面、扩建门牌和无显式方案的扩展包用相同的本地算法。门牌决定变体，
// 不依赖当前时间、居民人数或访问顺序。大铺即使使用 shell 美术，也有自己的夹层。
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

// 街面只索取门槛，避免为每一个未进入的邻居展开内景。
function entrance(plan:InteriorPlan){return foot(0,0,plan.depth/2)}
export function interiorEntrance(place:Owner){return entrance(design(place))}

const surface=(floor:number,x0:number,x1:number,z0:number,z1:number):RoomSurface=>({floor,y:3*floor,x0,x1,z0,z1})
const within=(r:Bounds,p:Foot,gap=0)=>p.x>=r.x0-gap&&p.x<=r.x1+gap&&p.z>=r.z0-gap&&p.z<=r.z1+gap
const same=(a:Foot,b:Foot)=>a.x===b.x&&a.y===b.y&&a.z===b.z
const overlaps=(p:Foot,b:RoomSolid,hx:number,hz:number)=>p.y===b.y&&Math.abs(p.x-b.x)<hx+b.halfX&&Math.abs(p.z-b.z)<hz+b.halfZ

// 建筑各层只登记一次。夹层朝南开敞，踏步终点落在板边。转角两侧各让一米做水平平台，
// 内角不重叠两个不同高度的踏面。runs 是楼板开孔、低净高与扶手共同占用的水平包络。
function stair(kind:RoomStair['kind'],from:number,x:number):RoomStair {
  const up=kind==='cellar'?-1:1,side=Math.sign(x),width=1.8
  const path:Foot[]=[],runs:Bounds[]=[]
  const point=(x:number,i:number,z:number)=>foot(Math.round(x*100)/100,3*from+up*i*.15,Math.round(z*100)/100)
  function run(a:Foot,b:Foot,n:number,padA=0,padB=0){
    const dx=b.x-a.x,dz=b.z-a.z
    if(!path.length)path.push(a)
    for(let i=1;i<=n;i++)path.push(foot(Math.round(100*(a.x+dx*i/n))/100,
      Math.round(100*(a.y+(b.y-a.y)*i/n))/100,Math.round(100*(a.z+dz*i/n))/100))
    const ax=a.x-Math.sign(dx)*padA,az=a.z-Math.sign(dz)*padA
    const bx=b.x+Math.sign(dx)*padB,bz=b.z+Math.sign(dz)*padB
    const w=dx?0:width/2,d=dz?0:width/2
    runs.push({x0:Math.min(ax,bx)-w,x1:Math.max(ax,bx)+w,z0:Math.min(az,bz)-d,z1:Math.max(az,bz)+d})
  }
  if(kind==='return'){
    run(point(-x,0,-3),point(-x,10,0),10)
    run(point(-x,10,0),point(-x,10,1),1,0,.9)
    run(point(-x,10,1),point(x,10,1),2*Math.abs(x))
    run(point(x,10,1),point(x,10,0),1,.9)
    run(point(x,10,0),point(x,20,-3),10)
  }else if(kind==='elbow'){
    run(point(x-side*4,0,1),point(x-side,10,1),10)
    run(point(x-side,10,1),point(x,10,1),1,0,.9)
    run(point(x,10,1),point(x,10,0),1,.9)
    run(point(x,10,0),point(x,20,-3),10)
  }else run(point(x,0,3),point(x,20,-3),20)
  return {from,to:from+up,kind,width,path,runs}
}

// 历史浴场以米为单位的石池、木桶与低案。新隔墙在池区之外，装配无需按铺面二次缩放。
type Fixture=[x:number,z:number,halfX:number,halfZ:number]
const sento:Fixture[]=[[2.1,-.09,.8,.94],[1.105,.44,.195,.2],[1.05,-.33,.23,.24]]
const bathFixtures:Record<string,Fixture[]>={
  'yoimi.b.ryokan_moon':[
    [-4.46,4.53,3.46,2.52],[-6.25,-.92,.7,.44],
    [2.76,3.54,1.18,1.05],[2.76,2.25,.61,.24],[2.76,4.83,.61,.24],[4.215,3.27,.275,.48]
  ],
  'yoimi.b.ryokan_cedar':[
    [-4,4.11,2.48,1.83],[-1.355,5.34,.165,.4],[-7.07,4,.49,.66],[3.09,4.12,1.35,.48]
  ],
  'yoimi.p.onsen_annex':[[2.72,1.42,2.65,2.04],[1.31,-.865,.46,.245],[4.37,-1.075,.53,.455]],
  'yoimi.p.machiya':[[2.72,1.24,1.56,1.16]],
  'yoimi.b.public_sento':sento,
  'yoimi.b.slope_bath_stall':sento
}

const roomNames:Record<string,string[]>={
  home:['会客厅','起居间','书斋','膳间','客房','衣帽间','盥洗间'],
  temple:['礼拜堂','祭器室','抄经间','静祷室','告解室','圣器库','守灯室'],
  school:['讲堂','演习室','书库','研修室','备课间','教员室','档案室'],
  hospital:['接诊厅','诊疗间','病房','药局','消毒间','静养室','值班室'],
  inn:['迎客厅','寄存间','客房','汤间','茶室','配膳间','账房'],
  meal:['食厅','后厨','雅座','备餐间','酒窖','储粮间','洗碗间'],
  bath:['汤堂','更衣间','茶憩间','蒸室','浴衣间','司水间','花汤间'],
  workshop:['工场','装配间','原料库','检修间','制图室','冷却间','成品库'],
  theater:['演艺厅','后台','包厢','道具间','排演厅','化妆间','服装间'],
  station:['候行厅','检票间','调度室','托运间','值班室','寄存间','候客室'],
  library:['阅览厅','校勘室','借阅处','文献库','装订室','典藏室','阅卷间'],
  dock:['水运厅','调度间','系缆间','船具库','理货间','报关室','值班室'],
  press:['发行厅','排印间','校样间','编辑室','纸库','账房','值班室'],
  darkroom:['遮光厅','观测室','净室','隔离间','药剂室','准备室','器材库'],
  arena:['入场厅','竞赛场','看台','选手室','器材间','备战室','医护室'],
  shop_herbs:['药堂','配药间','烘干室','药材库','温室','育苗室','研磨间'],
  casino:['牌厅','筹码间','私局','兑付间','账房','观局席','茶歇间'],
  office:['接待厅','办事间','会客室','档案室','议事间','值班室','文印间'],
  shop:['前店','后坊','账房','料库','试样间','厢房','货房']
}

function useOf(place:Owner){
  if('tier' in place)return 'home'
  if(place.facilities.includes('sanatorium'))return 'hospital'
  if(place.facilities.includes('onsen')&&!place.facilities.includes('inn'))return 'bath'
  if(place.facilities.includes('lift'))return 'station'
  const service=place.facilities.find(s=>Object.hasOwn(roomNames,s))
  if(service)return service
  if(place.shellKit==='shellWorkshop'||place.shellKit==='shellWarehouse')return 'workshop'
  if(place.shellKit==='shellShop'||place.facilities.some(s=>s.startsWith('shop_')))return 'shop'
  return 'office'
}

// 从门厅向外分割。每次切下的翼室都向余下的厅开门，横墙收口不跨过既有门洞。
// 墙的坐标落在整米网格线上，门洞直接从阻挡段扣掉。三维装配和寻路都读取这些边界。
function divide(room:Interior,place:Owner,plan:InteriorPlan){
  const ground=room.surfaces[0]!,{archetype,mirror}=plan
  const sign=mirror?-1:1
  const use=useOf(place),names=roomNames[use]!
  const paper=place.id.startsWith('yoimi.')||place.architectureStyle?.includes('纸屏')
  const privateDoor=paper?'screen':'door'
  const sections:RoomSurface[]=[]
  let hall=ground
  function area(b:RoomSurface,name:string,theme:string,list=room.subRooms){
    const sub=list===room.subRooms
    list.push({...b,id:(sub?'room.':'pass.')+list.length,name:sub?plan.names?.[list.length]??name:name,theme})
  }
  function wall(b:RoomSurface,axis:'x'|'z',at:number,centers:number[],kind:Aperture['kind']=privateDoor){
    const {floor,y}=b,alongX=axis==='x'
    const [start,end]=alongX?[b.x0,b.x1]:[b.z0,b.z1]
    const id='wall.'+room.partitions.length,thickness=.24,height=room.clearance
    const openings=centers.map(center=>({center,width:kind==='arch'?3.2:2.2,kind}))
    room.partitions.push({id,floor,y,axis,at,start,end,thickness,height,openings})
    let a=start
    const segment=(b:number)=>{
      const u=(a+b)/2,w=(b-a)/2
      room.solids.push({...foot(alongX?u:at,y,alongX?at:u),kind:'wall',source:id,
        halfX:alongX?w:thickness/2,halfZ:alongX?thickness/2:w})
    }
    for(const opening of openings){
      segment(opening.center-opening.width/2)
      a=opening.center+opening.width/2
    }
    segment(end)
  }

  // 纵翼在整进深上展开。卧房和病房各自通向大厅，长廊则通向南北两端。
  function wing(side:number,count:number,width=5){
    const x=side*(ground.x1-width),z=ground.z1
    const bay=side<0?{...hall,x1:x}:{...hall,x0:x}
    hall=side<0?{...hall,x0:x}:{...hall,x1:x}
    const offset=Math.ceil((z+3)/2)
    const gates=count===1?[0]:count===3?[-offset,0,offset]:[-offset,offset]
    wall(bay,'z',x,gates,count<=1?'arch':privateDoor)
    if(!count){area(bay,'侧回廊','gallery',room.corridors);return}
    let z0=-z
    for(const z1 of count===3?[-3,3,z]:count===2?[0,z]:[z]){
      sections.push({...bay,z0,z1})
      if(z1!==z)wall(bay,'x',z1,[])
      z0=z1
    }
  }

  // 前排在入口处留出一间完整门厅，后排可附一条独立的横向走廊。
  function row(front:boolean,count:number,gallery=false){
    const {x0,x1}=hall
    const z=front?5:gallery?-8:-5
    const band=front?{...hall,z0:z}:{...hall,z1:z}
    hall=front?{...hall,z1:z}:{...hall,z0:gallery?-5:z}
    const dividers=count===3?[-4,4]:count===2?[front?sign*4:0]:[]
    if(gallery){
      wall(hall,'x',-5,[0],'arch')
      area({...hall,z0:z,z1:-5},'横廊','gallery',room.corridors)
    }
    for(const x of dividers)wall(band,'z',x,[])
    let a=x0
    const gates:number[]=[]
    for(const b of [...dividers,x1]){
      const center=a<0&&b>0?0:Math.round((a+b)/2)
      gates.push(center)
      sections.push({...band,x0:a,x1:b})
      a=b
    }
    wall(band,'x',z,gates,count===1?'arch':privateDoor)
  }

  switch(archetype){
    case 'shop':case 'stall':{
      const z=archetype==='shop'?-1:0
      wall(hall,'x',z,plan.portalCenters??(archetype==='shop'?[2*sign]:[-3,3]),archetype==='shop'?privateDoor:'arch')
      sections.push({...hall,z1:z})
      hall={...hall,z0:z}
      break
    }
    case 'parlour':case 'studio':{
      const x=sign*2
      wall(hall,'z',x,plan.portalCenters??(archetype==='studio'?[-2,2]:[sign]),archetype==='studio'?privateDoor:'arch')
      sections.push(sign<0?{...hall,x1:x}:{...hall,x0:x})
      hall=sign<0?{...hall,x0:x}:{...hall,x1:x}
      break
    }
    case 'nave':wing(-1,1);wing(1,1);row(false,1);break
    case 'quay':wing(-sign,1,6);row(false,2);break
    case 'tower':wing(-sign,1);row(true,2);row(false,1);break
    case 'forge':wing(-sign,2,6);row(true,2);break
    case 'ward':wing(-sign,3,6);row(false,2);break
    case 'cloister':wing(-1,3);wing(1,3);break
    case 'exchange':row(false,3,true);break
    case 'gallery':row(false,2);row(true,3);break
    case 'archive':row(false,2);row(true,2);break
    case 'manor':wing(-sign,2);row(false,2);row(true,1);break
    case 'court':wing(-sign,0,3);row(false,1);row(true,1);break
    case 'lodge':wing(-1,2);wing(1,2);row(true,1);break
    case 'theatre':wing(-1,2);wing(1,2);row(false,1);break
    case 'ryokan':row(false,3);break
  }
  // 入口引道与横廊留净空。引道是厅内开放区域，铺装时无需另加墙体。
  area({...ground,x0:-1,x1:1,z0:plan.stair?4:1},'门厅引道','entry',room.corridors)
  if(plan.stair)area({...hall,z0:-4.75,z1:-3.25},'梯后通道','passage',room.corridors)
  area(hall,names[0]!,use)
  sections.forEach((b,i)=>{
    const vestibule=b.z1===ground.z1&&b.x0<0&&b.x1>0
    area(b,vestibule?'门厅':names[i+1]??'侧室 '+(i+1),vestibule?'entry':use)
  })

  if(plan.stair){
    // 侧墙距梯轴至少三米，靠墙一侧仍有整米通道可进入翼室。
    const end=plan.stairX??sign*(plan.stair==='return'?2:Math.min(9,(sign>0?hall.x1:-hall.x0)-3))
    const upper=surface(1,ground.x0+1,ground.x1-1,ground.z0,-3)
    room.surfaces.push(upper)
    room.stairs.push(stair(plan.stair,0,end))
    const x=end>0?-2:2
    wall(upper,'z',x,[Math.round((upper.z0+upper.z1)/2)])
    const primary=end>0?{...upper,x0:x}:{...upper,x1:x}
    const secondary=end>0?{...upper,x1:x}:{...upper,x0:x}
    area(primary,use==='home'?'卧房':use==='inn'?'上房':'楼上正厅',use)
    area(secondary,use==='home'?'藏书间':use==='inn'?'客舍':'阁间',use)
  }
  for(let n=1;n<=('basements' in place?place.basements??0:0);n++){
    const pocket=sign>0?-hall.x0:hall.x1
    const x=(plan.cellarX??-sign*Math.min(6,pocket-3))*(n%2?1:-1)
    room.stairs.push(stair('cellar',1-n,x))
    const cellar=surface(-n,ground.x0,ground.x1,ground.z0,ground.z1)
    room.surfaces.push(cellar)
    const z=n%2?-5:5
    wall(cellar,'x',z,[0],'arch')
    area(z<0?{...cellar,z0:z}:{...cellar,z1:z},'地下'+n+'层','cellar')
    area(z<0?{...cellar,z1:z}:{...cellar,z0:z},use==='theater'?'后台密室':'封存间','vault')
  }
}

function passages(room:Interior){
  const clear:RoomSolid[]=[]
  for(const w of room.partitions)for(const o of w.openings){
    const alongX=w.axis==='x',radius=o.width/2
    clear.push({...foot(alongX?o.center:w.at,w.y,alongX?w.at:o.center),source:w.id,kind:'wall',
      halfX:alongX?radius:1.4,halfZ:alongX?1.4:radius})
  }
  return clear
}

function inFlight(s:RoomStair,p:Foot,hx:number,hz:number){
  return (p.y===s.from*3||p.y===s.to*3)&&s.runs.some(b=>
    p.x+hx>=b.x0&&p.x-hx<=b.x1&&p.z+hz>=b.z0&&p.z-hz<=b.z1)
}

// 逐面列出靠墙的连续整米格。向室内退一米是操作面。顺序由分室边界决定，
// 不能按相近的索引把墙角、门洞或不同房间里的床位接在一起。
function wallFaces(b:SubRoom){
  const {x0,x1,z0,z1,y,id:roomId}=b
  const walls:WorkFace[][]=[]
  for(const [z,dz] of [[z0+1,1],[z1-1,-1]] as const){
    const row:WorkFace[]=[]
    for(let x=x0+1;x<x1;x++)row.push({roomId,at:foot(x,y,z),front:foot(x,y,z+dz)})
    walls.push(row)
  }
  for(const [x,dx] of [[x0+1,1],[x1-1,-1]] as const){
    const row:WorkFace[]=[]
    for(let z=z0+1;z<z1;z++)row.push({roomId,at:foot(x,y,z),front:foot(x+dx,y,z)})
    walls.push(row)
  }
  return walls
}

function fitOut(room:Interior,place:Owner){
  const home='tier' in place
  const services=home?['起居','来客','收纳']:place.facilities
  const activities=home?[]:place.activities??[]
  const fixtures=bathFixtures[place.id]??[]
  for(const [i,[x,z,halfX,halfZ]] of fixtures.entries()){
    room.solids.push({...foot(x,0,z),kind:'fixture',source:'bath.'+i,halfX,halfZ})
  }
  const reserved=passages(room)
  for(const c of room.corridors)reserved.push({...foot((c.x0+c.x1)/2,c.y,(c.z0+c.z1)/2),
    halfX:(c.x1-c.x0)/2,halfZ:(c.z1-c.z0)/2,kind:'wall',source:c.id})
  // 留出转身和踏上平台的空间，家具前也留出一整格。
  function free(p:Foot,hx:number,hz:number){
    return !room.solids.some(b=>overlaps(p,b,hx,hz))&&!reserved.some(b=>overlaps(p,b,hx,hz))&&
      !room.stairs.some(s=>inFlight(s,p,hx+.7,hz+.7))
  }
  const available=(p:WorkFace,hx:number,hz:number)=>free(p.at,hx,hz)&&free(p.front,.36,.36)
  const reserve=(p:Foot,half:number)=>reserved.push({...p,source:'face',kind:'zone',halfX:half,halfZ:half})
  const walls=room.subRooms.map(b=>({b,rows:wallFaces(b)}))
  if(home){
    // 沿用登记地契的 6、12、21、24 处分组断点，避免旧家具跨墙。
    // 小住宅将尾组安排在楼上。大住宅依次用两面一楼墙、两面夹层墙和最后的侧室。
    const total=place.modSlots
    while(room.slots.length<total){
      const used=room.slots.length,first=total<=6?Math.max(2,total-2):6
      const y=used<first||total>12&&used<12||used>=24?0:3
      const count=Math.min(total,[first,12,21,24].find(n=>n>used)??total)-used
      let group:WorkFace[]=[]
      const availableWalls=walls.filter(({b})=>b.y===y)
      const occupied=(b:SubRoom)=>Number(room.slots.some(s=>s.roomId===b.id))
      for(const {b,rows} of availableWalls.sort((a,b)=>occupied(a.b)-occupied(b.b))){
        for(const row of rows){
          if(y===3&&row[0]?.at.z===-4&&row[0].front.z===-5)continue // 夹层前沿只设栏杆
          let run:WorkFace[]=[]
          for(const p of row){
            if(!available(p,.48,.48)){run=[];continue}
            run.push(p)
            if(run.length>group.length)group=run.slice()
            if(group.length===count)break
          }
          if(group.length===count)break
        }
        if(group.length===count)break
      }
      if(!group.length)throw new Error(place.id+' 无可用装修墙面。')
      for(const p of group){
        room.slots.push({...p,index:room.slots.length+1})
        reserve(p.at,.49);reserve(p.front,.46)
      }
    }
  }
  const ground=walls.filter(({b})=>b.floor===0),upper=walls.filter(({b})=>b.floor===1)
  const below=walls.filter(({b})=>b.floor<0)
  if(room.archetype==='nave'&&useOf(place)==='temple')ground.unshift(ground.splice(1,1)[0]!)
  // 既有活动按一楼两项、夹层一项、逐层地库排列，其余厢房另有操作面。
  const order=[...ground.slice(0,2),...upper.slice(0,1),...below.filter(({b})=>b.theme==='cellar'),
    ...ground.slice(2),...upper.slice(1),...below.filter(({b})=>b.theme!=='cellar')]
  for(const [i,{b,rows}] of order.entries()){
    const add=(face:WorkFace,halfX:number,halfZ:number)=>{
      room.zones.push({...face,label:activities[i]??b.name,service:services[i%services.length]??'inspect'})
      room.solids.push({...face.at,halfX,halfZ,kind:'zone',source:b.id})
      reserve(face.front,.46)
    }
    if(i===0&&place.id==='yoimi.b.ryokan_moon'){
      add({roomId:b.id,at:foot(-4,0,0),front:foot(-4,0,1)},1.2,.65)
      continue
    }
    // 主厅优先把问讯台放在来客视野内。其余房间贴最长的可用墙面，从中间向两侧试放。
    const faces=rows.sort((a,b)=>b.length-a.length).flatMap(row=>{
      const mid=(row.length-1)/2
      return row.map((p,i)=>({p,delta:Math.abs(i-mid)})).sort((a,b)=>a.delta-b.delta).map(v=>v.p)
    })
    if(b===room.subRooms[0]&&room.stairs.length&&!fixtures.length){
      for(const x of [3,-3])faces.unshift({roomId:b.id,at:foot(x,0,2),front:foot(x,0,3)})
    }
    for(const width of [1.18,.72,.46]){
      const face=faces.find(p=>{
        const hx=p.at.x===p.front.x?width:.62,hz=p.at.z===p.front.z?width:.62
        return p.at.x-hx>b.x0+.12&&p.at.x+hx<b.x1-.12&&p.at.z-hz>b.z0+.12&&p.at.z+hz<b.z1-.12&&
          available(p,hx,hz)
      })
      if(!face)continue
      add(face,face.at.x===face.front.x?width:.62,face.at.z===face.front.z?width:.62)
      break
    }
  }
}

export function cityInterior(place:Owner):Interior {
  const id=primaryRoomId(place.id),plan=design(place),x=plan.width/2,z=plan.depth/2
  const room:Interior={id,model:hookIdForRoom(id),archetype:plan.archetype,door:entrance(plan),clearance:2.7,
    surfaces:[surface(0,-x,x,-z,z)],subRooms:[],corridors:[],partitions:[],stairs:[],zones:[],slots:[],solids:[],
    ...('shellKit' in place&&place.shellKit?{shellKit:place.shellKit}:{})}
  divide(room,place,plan)
  fitOut(room,place)
  return room
}

export function roomSpan(room:Interior,first:number,count:number) {
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(count)||first<1||count<1||first+count-1>room.slots.length)return false
  const start=room.slots[first-1]!
  const dx=start.at.x===start.front.x?1:0,dz=1-dx
  for(let i=1;i<count;i++){
    const next=room.slots[first+i-1]!
    if(next.roomId!==start.roomId||next.at.y!==start.at.y||next.front.y!==start.front.y||
      next.at.x!==start.at.x+i*dx||next.at.z!==start.at.z+i*dz||
      next.front.x!==start.front.x+i*dx||next.front.z!==start.front.z+i*dz)return false
  }
  return true
}

// 门前、工作面与梯口是通路，不分配居民。在门洞内行走和长期站位使用不同的净空。
export function roomStandingMargin(_place:Owner){return .5}

export function roomFoot(room:Interior,p:Foot){
  return roomSlab(room,p)||room.stairs.some(s=>s.path.some(q=>same(q,p)))
}

export function roomSlab(room:Interior,p:Foot,margin=0){
  const slab=room.surfaces.find(f=>f.y===p.y)
  if(!slab||!within(slab,p))return false
  if(same(room.door,p))return !margin
  const landing=room.stairs.some(s=>same(s.path[0]!,p)||same(s.path.at(-1)!,p))
  if(landing)return !margin
  if(!within(slab,p,-Math.max(.32,margin)))return false
  if(room.stairs.some(s=>inFlight(s,p,Math.max(.24,margin),Math.max(.24,margin))))return false
  if(room.solids.some(b=>{
    const gap=b.kind==='wall'?Math.max(.24,margin):margin
    return overlaps(p,b,gap,gap)
  }))return false
  if(room.slots.some(({at})=>p.y===at.y&&Math.abs(p.x-at.x)<.48+margin&&Math.abs(p.z-at.z)<.48+margin))return false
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
    if(to.y<3*Math.min(s.from,s.to)||to.y>3*Math.max(s.from,s.to))continue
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
