import {settlementField} from '../../../web/world/landscape.js'
import {hookIdForBuilding,hookIdForProperty,primaryRoomId} from '../contracts.ts'
import type {Atlas,Block} from '../cities/types.ts'
import {settlementData,type Landform} from '../cities/templates.ts'
import {bounds2,boundaryDistance,closestOnSegment,cross,lerp2,overlap,planar,pointInRing,segmentEvery,unionRings} from '../space3d/polygon.ts'
import {along,pathLength,relative,translated,samplePolyline,checkedConnection} from '../space3d/connection.ts'
import {dressStreet,hiddenFromStreet,streetEye,streetDistance,streetProgram,workPlaces,type StreetBay} from './settlement-dressing.ts'
import type {CityLayoutV4,Connection,DistrictLayout,Lot,Ring,SettlementTerrain,Surface,SurfaceKind,V2,V3} from '../space3d/types.ts'
import {chooseLayout,code,districtPrint,fingerprint,stream,streetCycle,streetOrdinal,structure,type Signature,type StreetPrint} from './dedupe.ts'

const tau=2*Math.PI
type Roll=(limit:number)=>number
type Side=-1|1
type Edge=[number,number]
type Street={
  p:V3;s:Surface;span:number;width:number;walls:Side[];dir:V2;normal:V2
  point:(fraction:number,offset?:number)=>V3
}
type Port={v:Street;at:V3;out:V2}
type Hop={a:Port;b:Port;w:number;bridge:boolean;bow:number}
type District={
  layout:DistrictLayout & {terrain:SettlementTerrain}
  nodes:Street[];edges:Edge[];ground:Float32Array
  reservations:{a:V2;b:V2;r:number;road?:Connection}[]
  lanes:Lane[]
}
export type Template={blueprint:Atlas;culture:string;ground:string;form:string;serial?:number;landform?:string;
  recent?:Signature[]}
type Quarter=Atlas & {lotVersion?:number;landform?:string;innTopology?:string;townScale?:string;structure?:number;layoutSerial?:number;signature?:Signature}
const landforms=settlementData.landforms
const round=(n:number)=>Math.round(n*1000)/1000+0
const unit=(yaw:number)=>({x:Math.sin(yaw),z:Math.cos(yaw)})
const add=(a:V2,d:V2,r:number)=>({x:a.x+d.x*r,z:a.z+d.z*r})
const orient=(p:V2,yaw:number)=>({x:p.x*Math.cos(yaw)+p.z*Math.sin(yaw),z:p.z*Math.cos(yaw)-p.x*Math.sin(yaw)})
const dot=(p:V2,q:V2)=>p.x*q.x+p.z*q.z
const diff=(p:V2,q:V2)=>({x:p.x-q.x,z:p.z-q.z})
const normal=(p:V2)=>({x:-p.z,z:p.x})
const direction=(p:V2,q:V2)=>({x:(q.x-p.x)/planar(p,q),z:(q.z-p.z)/planar(p,q)})
const scaleBy=(v:V2,n:number)=>({x:v.x*n,z:v.z*n})
const head=(v:Street):Port=>({v,at:v.point(0),out:scaleBy(v.dir,-1)})
const tail=(v:Street):Port=>({v,at:v.point(1),out:v.dir})

// 从街芯的真实桩号出发，沿法线找到收边线。扩出的集市和斜削的河岸也能正接阶头。
function flank(v:Street,f:number,side:Side):Port{
  const p=v.point(f),out=scaleBy(v.normal,side),target=add(p,out,1)
  const ring=v.s.outline
  let t=Infinity
  for(const [i,a] of ring.entries()){
    const b=ring[(i+1)%ring.length]!,da=cross(p,target,a),db=cross(p,target,b)
    if(da*db>0||da===db)continue
    const dist=cross(a,b,p)/(db-da)
    if(dist>0)t=Math.min(t,dist)
  }
  return {v,at:{...add(p,out,t),y:p.y},out}
}
const left=(v:Street,f:number)=>flank(v,f,-1)
const right=(v:Street,f:number)=>flank(v,f,1)
function hull(points:V2[]):Ring{
  const line=(rows:V2[])=>{
    const a:V2[]=[]
    for(const p of rows){
      while(a.length>1){
        const u=a.at(-2)!,v=a.at(-1)!
        if((v.x-u.x)*(p.z-u.z)>(v.z-u.z)*(p.x-u.x))break
        a.pop()
      }
      a.push({x:p.x,z:p.z})
    }
    a.pop()
    return a
  }
  const sorted=points.slice().sort((a,b)=>a.x-b.x||a.z-b.z)
  return [...line(sorted),...line(sorted.reverse())]
}

export function eligible(ground:string,culture:string,small:boolean){
  const order=(id:string)=>{
    const keys=landforms[id]!.keys
    return (keys.includes(culture)?4:0)+(keys.includes(ground)?2:0)+code(culture+'/'+ground+'/'+id)/4294967296
  }
  return Object.keys(landforms).filter(k=>!small||!['L03','L07','L13'].includes(k))
    .sort((a,b)=>order(b)-order(a)).slice(0,8)
}

// 1.5 m 网格与 web/world/landscape.js 共用，屋基、引道和地表读取相同的高度。
const cell=(p:V2)=>Math.round(p.x/1.5)+32+(Math.round(p.z/1.5)+32)*64

// 跨区干道优先连通，绕开第三片街区，再加短回路。区内通行关系由每种地貌单独规定。
function graph(points:V3[],family:number,roll:Roll):Edge[]{
  const candidates:{a:number;b:number;cost:number}[]=[]
  for(const [i,p] of points.entries())for(let j=i+1;j<points.length;j++){
    const q=points[j]!,direct=planar(p,q)
    const near=points.some((o,k)=>k!==i&&k!==j&&planar(closestOnSegment(o,p,q),o)<38)
    const bias=[Math.abs(p.z-q.z),Math.abs(p.x-q.x),Math.abs(p.y-q.y)*2,
      Math.abs(Math.hypot(p.x,p.z)-Math.hypot(q.x,q.z)),Math.abs(i-j),Math.abs(p.x+p.z-q.x-q.z)][family]!
    candidates.push({a:i,b:j,cost:direct*(.9+roll(25)/100)+.32*bias+(near?500:0)})
  }
  const group=points.map((_,i)=>i),edges:Edge[]=[],extras:Edge[]=[]
  for(const {a,b,cost} of candidates.sort((x,y)=>x.cost-y.cost)){
    const root=group[a]!,replace=group[b]!
    if(root===replace){
      if(cost<500)extras.push([a,b])
      continue
    }
    edges.push([a,b])
    for(const [i,n] of group.entries())if(n===replace)group[i]=root
  }
  const loops=1+Math.floor(points.length/6)
  edges.push(...extras.slice(0,loops))
  return edges
}

// 折线按实际弧长放样。平坡用连续高程，石阶把进深分给踏步、缓台和两端引道。
// 每跑不超过十五级。保留引道上的折点，不能用首尾弦线抄过山脊。
function connect(id:string,a:Port,b:Port,via:V2[],width:number,bridge:boolean):Connection{
  const p=a.at,q=b.at,dy=q.y-p.y,rise=Math.abs(dy)
  const row:V2[]=[p,...via,q],ms=[0]
  for(let i=1;i<row.length;i++)ms.push(ms.at(-1)!+planar(row[i-1]!,row[i]!))
  const length=ms.at(-1)!
  const line=row.map(({x,z},i)=>({x,z,y:p.y+dy*ms[i]!/length}))
  line[0]=p;line[line.length-1]=q
  const c:Connection={id,from:{at:p,surface:a.v.s.id},to:{at:q,surface:b.v.s.id},width,clearance:2.6,
    kind:bridge?'bridge':'ramp',centerline:line}
  if(rise<=length/8)return c
  const count=Math.ceil(rise/.18-1e-7),riser=rise/count,tread=.31
  const run=tread*count+1.32*Math.floor((count-1)/15)
  if(rise>6||length<run+.22||rise>length/3){
    // 崖梯无法展开时保留两端水平引道，井筒在折点垂直升降。
    const approach=via.length?via:[lerp2(p,q,.5)]
    const turn=Math.floor(approach.length/2)
    const low=approach.slice(0,turn+1).map(v=>({...v,y:p.y}))
    const high=approach.slice(turn).map(v=>({...v,y:q.y}))
    c.centerline=[p,...low,...high,q]
    c.landings=[low.at(-1)!,high[0]!].map(at=>({at,size:{x:width,z:width}}))
    c.kind='lift';c.machine={kind:'cage',stops:[p.y,q.y]}
    return c
  }
  c.kind=bridge?'quaystep':via.length>3?'arc':via.length?'dogleg':'straight'
  const anchors=[p],landings:NonNullable<Connection['landings']>=[]
  const sample=(m:number,y:number)=>{
    const j=Math.max(1,ms.findIndex(v=>v>=m))
    return {...lerp2(row[j-1]!,row[j]!,(m-ms[j-1]!)/(ms[j]!-ms[j-1]!)),y}
  }
  function flat(from:number,to:number,y:number){
    for(const [i,m] of ms.entries())if(m>from+.01&&m<to-.01)anchors.push({...row[i]!,y})
  }
  let m=(length-run)/2
  flat(0,m,p.y);anchors.push(sample(m,p.y))
  for(let i=1;i<=count;i++){
    const y=i===count?q.y:p.y+dy*i/count
    m+=tread
    while(m<length-.03&&planar(anchors.at(-1)!,sample(m,y))<.281)m+=.01
    anchors.push(sample(m,y))
    if(i%15===0&&i<count){
      landings.push({at:sample(m+.66,y),size:{x:1.5,z:1.5}})
      flat(m,m+1.32,y);m+=1.32;anchors.push(sample(m,y))
    }
  }
  flat(m,length,q.y);anchors.push(q)
  c.steps={riser,tread,anchors};c.centerline=anchors
  if(landings.length)c.landings=landings
  return c
}

function bowPath(a:Port,b:Port,bend:number){
  const p=a.at,q=b.at,n=normal(direction(p,q)),span=planar(p,q)
  if(!bend)return []
  const count=Math.max(4,Math.ceil(span/5))
  return Array.from({length:count-1},(_,i)=>{
    const t=(i+1)/count
    return add(lerp2(p,q,t),n,bend*Math.sin(t*Math.PI))
  })
}

// 各条路只铺到所在台面的实边。分岔在台面内部完成，不让两套踏步和护栏从边上同一点出发。
// 弯道按连续线段并上圆端扫掠；井筒覆盖整个行程。区内表与全城表都使用世界坐标。
type Sweep={a:V3;b:V3;r:number;x0:number;x1:number;z0:number;z1:number;lo:number;hi:number}
type Lane={parts:Sweep[];x0:number;x1:number;z0:number;z1:number;span:boolean}
function sweep(a:V3,b:V3,r:number):Sweep{
  return {a,b,r,x0:Math.min(a.x,b.x)-r,x1:Math.max(a.x,b.x)+r,z0:Math.min(a.z,b.z)-r,z1:Math.max(a.z,b.z)+r,
    lo:Math.min(a.y,b.y),hi:Math.max(a.y,b.y)}
}
function lane(c:Connection,origin?:V3):Lane{
  const world=(p:V3)=>origin?translated(p,origin):p
  const path=c.centerline.map(world),parts:Sweep[]=[]
  // 区际桥的歇台随桥面放宽 0.47 m，另给栏柱和弯道外沿留量。
  const r=c.width*.5+.18+(!origin&&pathLength(path)>14?.47:0)
  for(let i=1;i<path.length;i++)parts.push(sweep(path[i-1]!,path[i]!,r))
  for(const l of c.landings??[]){
    const p=world(l.at)
    parts.push(sweep(p,p,Math.hypot(l.size.x,l.size.z)*.5+.18))
  }
  return {parts,x0:Math.min(...parts.map(p=>p.x0)),x1:Math.max(...parts.map(p=>p.x1)),
    z0:Math.min(...parts.map(p=>p.z0)),z1:Math.max(...parts.map(p=>p.z1)),span:c.kind==='bridge'||c.kind==='quaystep'}
}
const adjacent=(a:Pick<Lane,'x0'|'x1'|'z0'|'z1'>,b:Pick<Lane,'x0'|'x1'|'z0'|'z1'>)=>
  a.x1>b.x0&&a.x0<b.x1&&a.z1>b.z0&&a.z0<b.z1
function separated(a:Sweep,b:Sweep){
  const gap=a.r+b.r
  // 包围盒已相交。交叉的线段距离为零，其余最短距离必有一端在端点上。
  if(cross(a.a,a.b,b.a)*cross(a.a,a.b,b.b)<0&&cross(b.a,b.b,a.a)*cross(b.a,b.b,a.b)<0)return false
  const clear=(p:V3,s:Sweep)=>planar(p,closestOnSegment(p,s.a,s.b))>=gap
  return clear(a.a,b)&&clear(a.b,b)&&clear(b.a,a)&&clear(b.b,a)
}
function available(route:Lane,taken:Lane[]){
  for(const old of taken){
    if(!adjacent(route,old))continue
    for(const a of route.parts)for(const b of old.parts){
      if(!adjacent(a,b))continue
      // 保守使用整段最低桥面和下方最高踏面。3 m 含 2.2 m 净高、.36 m 桥腹和两级踏鼻余量。
      if(route.span&&a.lo-b.hi>=3||old.span&&b.lo-a.hi>=3)continue
      if(!separated(a,b))return false
    }
  }
  return true
}

// 路口保留到街道中线的横穿路径。与区际路同样按整段扫宽预留，含转台，不靠离散点碰运气。
function reserve(d:District,c:Connection,global=false){
  const local=(p:V3)=>global?relative(p,d.layout.origin):p
  for(const end of [c.from,c.to]){
    const n=d.nodes.find(v=>v.s.id===end.surface)
    if(!n)continue
    const p=local(end.at),to=closestOnSegment(p,n.point(0),n.point(1))
    d.reservations.push({a:p,b:to,r:Math.min(1.3,c.width*.39)})
    for(const [j,a] of n.s.outline.entries()){
      const b=n.s.outline[(j+1)%n.s.outline.length]!
      if(planar(p,closestOnSegment(p,a,b))<c.width*.5+.15)n.s.edge[j]={kind:'open'}
    }
  }
  for(const [j,v] of c.centerline.entries())if(j){
    const a=local(c.centerline[j-1]!),b=local(v)
    if(planar(closestOnSegment({x:0,z:0},a,b),{x:0,z:0})<48)
      d.reservations.push({a,b,r:c.width/2+.22,road:c})
  }
  for(const l of c.landings??[]){
    const p=local(l.at)
    d.reservations.push({a:p,b:p,r:Math.hypot(l.size.x,l.size.z)/2+.12})
  }
}

function street(id:string,{a,b,w,bridge,bow}:Hop,d:District){
  const span=planar(a.at,b.at),rise=Math.abs(a.at.y-b.at.y)
  const turn=(Math.sign(bow)||1)*Math.min(span*.22,Math.max(span>13?1.9:0,Math.abs(bow)))
  const reach=Math.sqrt(Math.max(0,(3.1*rise)**2-span**2))*.55
  const choices=new Set([turn,-turn,...(span<13?[0]:[]),Math.max(1.6,reach),-Math.max(1.6,reach),
    ...((rise<=6&&reach>0)?[reach*1.34,-reach*1.34]:[])])
  let lift:Connection|undefined
  for(const bend of choices){
    const line=bowPath(a,b,bend)
    if(line.some(p=>Math.max(Math.abs(p.x),Math.abs(p.z))>31.8))continue
    for(const width of [w,Math.min(2.35,w),1.65]){
      const c=connect(id,a,b,line,width,bridge)
      if(!available(lane(c,d.layout.origin),d.lanes))continue
      try{
        checkedConnection(c,d.layout.surfaces)
        if(!c.machine)return c
        lift??=c
        break
      }catch{ /* 向另一侧借坡，或改走窄阶。 */ }
    }
  }
  return lift
}

// 先用地貌图纸的桩位。相邻支路靠得太近时，沿同一台面的空侧重新找口，保留原街环。
function rerouteHop(id:string,hop:Hop,d:District){
  const first=street(id,hop,d)
  if(first)return first
  const adjacentPorts=(p:Port,q:Port)=>{
    const v=p.v,ports=[p,head(v),tail(v)]
    for(const side of [-1,1] as const){
      if(v.walls.includes(side)&&dot(v.normal,p.out)*side<.9)continue
      const count=Math.max(1,Math.floor(v.span/4))
      for(let i=0;i<count;i++)ports.push(flank(v,(i+.5)/count,side))
    }
    return ports.filter(o=>o===p||planar(p.at,o.at)>.6&&dot(direction(o.at,q.at),o.out)>.1)
  }
  const candidates=adjacentPorts(hop.a,hop.b).flatMap(a=>adjacentPorts(hop.b,hop.a).map(b=>
    ({a,b,cost:planar(a.at,b.at)+planar(a.at,hop.a.at)+planar(b.at,hop.b.at)})))
  for(const {a,b} of candidates.sort((a,b)=>a.cost-b.cost)){
    if(a===hop.a&&b===hop.b||dot(direction(a.at,b.at),a.out)<-.05||dot(direction(b.at,a.at),b.out)<-.05)continue
    const c=street(id,{...hop,a,b},d)
    if(c)return c
  }
}

// 地貌图纸使用未镜像的米制局部坐标。外缘与水道共用变形，岬尖、谷口和支流一起伸缩。
// 外坡分区随山肩变形。长河道延伸至街区以外，预留水面连续性。
function relief(land:Landform,yaw:number,flip:number,roll:Roll){
  const wing=roll(2)?1:-1,stretch=.15+roll(17)/100
  const bow=(roll(2)?1:-1)*(1.8+roll(24)/10),phase=roll(628)/100
  const warp=([x,z]:[number,number])=>{
    const u=x+wing*Math.abs(x)*stretch+bow*Math.sin(z*.16+phase)
    const v=z-wing*Math.abs(z)*stretch*.65+bow*Math.cos(u*.18-phase)
    return orient({x:u*flip,z:v},yaw)
  }
  const raw=land.rim.map(warp)
  const scale=Math.min(1,31.9/Math.max(...raw.flatMap(p=>[Math.abs(p.x),Math.abs(p.z)])))
  const local=({x,z}:V2)=>({x:round(x*scale),z:round(z*scale)})
  const ring=raw.map(local)
  const zones=land.slope.zones.map(({material,ring})=>{
    const polygon=ring.map(warp).map(local)
    return {material,ring:flip<0?polygon.reverse():polygon}
  })
  const {main,cliff,foot}=land.slope
  return {boundary:flip<0?ring.reverse():ring,channels:land.channels.map(line=>line.map(warp).map(local)),
    slope:{main:[...main],cliff,foot,zones}}
}

// 图纸顺序只控制主骨架。屋面、市场工序、引道、内街顺序均使用各自的子流。
const streetPlans:Record<string,string[]>={
  L01:['驿鞍双坡','山梁驮市','关桥丁口','飞脊回马'],
  L02:['堰下内湾','双岸纤道','河心磨坊','断堤长埠'],
  L03:['菜洲网巷','内港横栈','沙脊外洲','鱼骨三滩'],
  L04:['茶垄折坂','扇柄高市','断崖双院','三阶放射','横腰双弧','灯市回山'],
  L05:['淬火双环','炉沿内折','熔沟蝶场','开口炉阶'],
  L06:['藏书折廊','悬鼻风庭','石龛竖街','一线栈楼'],
  L07:['峰堡错桥','双肩栈桥','谷底三岔','越谷长梁'],
  L08:['斜岬串港','渔骨泊位','双湖夹市','石堤孤洲','伸栈半湾','新月渡'],
  L09:['药圃树廊','树井四院','双林窗','根脊叶巷'],
  L10:['斜栈编网','水槽错齿','芦沟鱼叉','浮仓串埠'],
  L11:['斜穿雪脊','八字鞍口','风栅三院','折谷背风'],
  L12:['灯崖关税','堤港回坡','礁岬双脊','背风长滩'],
  L13:['切槽斜梯','装车盘坑','坑底回车','双坑分矿'],
  L14:['斜院晒谷','绕窑折田','渠脊分畦','长垄半月'],
  L15:['山顶中轴','错峰吊桥','角堡盘关','山腹十字','斜庭方山','环庭双关'],
  L16:['谷口三汊','河阶双埠','桥市过水','单岸回湾']
}

// 每片都从街和岸线放样。桩号 0/1 是街的两端，左右由行进方向决定。
// fronts = ±1 单边开铺，2 双面，0 留给桥头、台阶、河埠。临街侧为连续基线，
// 另一侧按用途外扩成卸货位、林窗或市集。主街两端削角，曲岸和崖肩的收口各不相同。
function quarter(key:string,block:Block,land:Landform,form:string,style:number,side:number,pattern:number,skeleton:string,split:boolean):District|undefined{
  const hr=stream(key,'height'),roll=stream(key,'road'),cut=stream(key,'terrace')
  const yaw=side*Math.PI/2+(hr(33)-16)*.012,flip=hr(2)?1:-1
  const sx=.94+hr(11)*.01,sz=.94+hr(11)*.01
  const skew=(hr(27)-13)/100
  const project=(x:number,z:number)=>orient({x:(x*sx+skew*z)*flip,z:z*sz},yaw)
  const nodes:Street[]=[],hops:Hop[]=[]
  const {id}=block,basin=land.water
  const phase=hr(50),variant=(style+roll(6))%6,wide=variant%2===0,high=variant>=3
  // 主街在选路前已锁定。重试只重选桩距、转角和次街。
  const branch=['驿鞍双坡','堰下内湾','菜洲网巷','三阶放射','淬火双环','藏书折廊','峰堡错桥',
    '伸栈半湾','药圃树廊','斜栈编网','斜穿雪脊','灯崖关税','切槽斜梯','斜院晒谷','斜庭方山'].includes(skeleton)
  const approach=Math.floor(pattern/7)%(form==='L02'||form==='L03'?4:5)
  const market=form==='L13'?(skeleton==='坑底回车'?(pattern%2?3:0):branch?1+pattern%2:pattern%3):
    form==='L01'?pattern%4:Number(branch)+(pattern+approach)%3
  const fair=(index:number,kind:SurfaceKind='street'):SurfaceKind=>index===market?'plaza':kind
  const estuary=skeleton==='谷口三汊'?'fork':skeleton==='河阶双埠'?'locks':skeleton==='桥市过水'?'crossing':'cove'
  let waterways:[number,number][][]|undefined
  const vary=(r:number)=>(roll(201)-100)*r/100
  const rise=[.9,1,1.1][hr(3)]!
  function strip(x:number,z:number,u:number,v:number,y:number,w:number,fronts:-1|0|1|2,kind:SurfaceKind='street'){
    const a=project(x,z),b=project(u,v),span=planar(a,b)
    const dir=direction(a,b),across=scaleBy(normal(dir),flip)
    const palmBank=form==='L10'&&kind==='plaza'
    const crossingYard=['L01','L06','L09','L14'].includes(form)&&
      (kind==='yard'||kind==='terrace'||kind==='plaza')&&w>=7.2&&span>=15
    const width=round((crossingYard?Math.max(w,9.65):w)+(cut(61)-30)*.01)
    const walls:Side[]=fronts===2?[-1,1]:fronts?[fronts]:[]
    const level=round(Math.round(y*rise/.3)*.3)
    const point=(fraction:number,offset=0)=>({...add(lerp2(a,b,fraction),across,offset),y:level})
    const bank=(s:Side)=>{
      const widthAt=width*.5*s,plot=walls.includes(s)
      const clip=Math.min(.12,(plot ? .42 : 1.1)/span)
      const t=(f:number,delta=0)=>{const {x,z}=point(f,widthAt+delta*s);return {x,z}}
      const start=clip*(.6+cut(41)/100),end=1-clip*(.6+cut(41)/100)
      const apron=plot?0:palmBank?1.95:kind==='plaza'?1.6:kind==='quay'?1.04:kind==='boardwalk'?.44:.72
      const mid=.36+cut(29)/100,depth=apron*(.58+cut(43)/100)
      const curb=plot?[]:kind==='plaza'||kind==='yard'?[t(mid-.16,depth),t(mid+.16,depth)]:
        ['L02','L04','L08','L09','L12'].includes(form)?
          [t(.22,depth*.62),t(.5,depth),t(.78,depth*.62)]:[t(mid,depth)]
      return [t(0,-.35-cut(35)*.01),t(start),...curb,t(end),t(1,-.35-cut(35)*.01)]
    }
    // 三汊埠的岸尖随水口左右移动，宽处留卸货面，窄处削掉临河的两个角。
    const tip=.33+.086*approach,shore=high?4.95:3.72
    const outline=form==='L16'&&estuary==='fork'&&kind==='plaza'?
      [point(0,-3.2),point(.18+.05*approach,-shore),point(.89,-3.8),point(1,-2.9),point(1,.34),
        point(tip+.21,wide?4.2:3.1),point(tip,wide?5.35:4.7),point(tip-.21,4.1),point(0,.52)]
        .map(({x,z})=>({x,z})):
      [...bank(-1),...bank(1).reverse()]
    if(flip<0)outline.reverse()
    const p=point(.41+cut(19)/100)
    const deck=kind==='boardwalk'||kind==='tree_deck'
    const s:Surface={id:id+'.s.'+nodes.length,kind,layer:0,holes:[],outline,elevation:{kind:'flat',y:level},
      material:deck?'boardwalk':land.paving[kind==='plaza'||kind==='pit'||kind==='yard'?1:0],edge:[]}
    const n:Street={p,s,span,width,walls,dir,normal:across,point}
    nodes.push(n);return n
  }
  function join(a:Port,b:Port,w=3.4,bow=0,bridge=false){
    hops.push({a,b,w:round(w+vary(.17)),bridge,bow:bow*flip})
  }
  // 长跨度在实际桥台或转运台换向。可抄近的次桥和下坡岔街由种子选择。
  function crossing(a:Port,b:Port,w:number,elbow:number,split:boolean,bridge=true){
    if(!split){join(a,b,w,elbow,bridge);return}
    const dir=direction(a.at,b.at)
    const m=add(lerp2(a.at,b.at,.5+vary(.06)),normal(dir),elbow*flip)
    const raw=orient(m,-yaw),axis=orient(dir,-yaw),h=2.1+roll(6)*.1
    const start=(raw.z-axis.z*h)/sz,end=(raw.z+axis.z*h)/sz
    const landing=strip(((raw.x-axis.x*h)*flip-skew*start)/sx,start,
      ((raw.x+axis.x*h)*flip-skew*end)/sx,end,
      Math.round((a.at.y+b.at.y)/(.6*rise))*.3,w+.9,0,bridge?'boardwalk':'landing')
    join(a,head(landing),w,0,bridge);join(tail(landing),b,w,0,bridge)
  }

  switch(form){
    case 'L01': { // 驿脊在鞍部转向，马市与驿舍分居两坡。
      if(skeleton==='关桥丁口'){
        // 驿路沿高脊横贯，驮市从丁口下探。两条侧路只在下方马场相会。
        const ridge=strip(-23,-11,16,-18,2.7,7.2,-1)
        const post=strip(-3,-2,1,18,0,8.1,2,'plaza')
        const horse=strip(-22,4,-13,22,-2.7,6.8,1,'yard')
        const gate=strip(21,-6,14,20,1.2,6.7,-1,'terrace')
        join(right(ridge,.47),head(post),4,.95)
        join(head(ridge),head(horse),3.75,1.9)
        join(tail(horse),tail(post),4.25,1.32)
        join(tail(ridge),head(gate),3.3,-1.4)
        if(high)join(tail(gate),left(post,.74),3.2,-1.2)
        break
      }
      if(skeleton==='飞脊回马'){
        const row=strip(-18,-21,-19,16,1.5,7,1)
        const far=strip(12,-22,21,11,3.9,7.6,-1,'plaza')
        const gate=strip(-10,22,15,19,0,6.8,1,'yard')
        const shrine=strip(-5,8,3,-7,-2.4,6,-1,'terrace')
        crossing(left(row,.18),right(far,.22),3.75,-3.5,true)
        join(tail(far),tail(gate),4.1,-1)
        join(head(gate),tail(row),4.4,-1.35)
        join(left(gate,.32),head(shrine),3.9,.88)
        if(wide)join(tail(shrine),right(far,.55),3.05,-1)
        break
      }
      if(branch){
        // 脊线在鞍部错开，驿站夹在两段坡街之间。南面通过马市绕回上街。
        const crown=strip(-9,-24,-4,-4,0,7.2,2,fair(0))
        const bend=strip(4,2,13,23,1.8,7.6,-1,fair(2,'terrace'))
        const stable=strip(-21,-11,-17,15+vary(4),-3,6.3,1,fair(3,'yard'))
        const path=strip(-11,20,1,21,-1.5,6,1,'lane')
        const post=strip(9,-18,20,-6,-1.8,6.8,-1,fair(1))
        join(tail(crown),head(bend),4.6,-1.2)
        join(right(crown,.33),head(stable),3.8,-1.4)
        join(tail(stable),head(path),3.2,.83)
        join(tail(path),right(bend,.83),3.4,1.6)
        join(left(crown,.48),head(post),3.4,1.4)
        if(high)join(tail(post),left(bend,.25),3.1,-1.5)
        if(wide)join(left(stable,.59),right(bend,.28),2.9,3.1)
        break
      }
      // 驿脊分段登高。马队在西坡拐进宽院，越过狭颈是往东折去的上街；
      // 驮工从院后回到坡顶，铁匠巷只在有第二处坡口时抄近道。
      const neck=vary(2.1),spur=approach%2===0
      const spine=strip(3+neck,-25,-5,-4,0,wide?8.2:6.6,2,fair(0))
      const mules=strip(-22,-15,-17,7+vary(3),-2.4,6.2,1,fair(1,'lane'))
      const inn=strip(2,3,21,12+vary(4),2.4,7.2,-1,fair(2))
      const court=strip(-15,18,7+neck,21,0,8.2,1,fair(3,'yard'))
      const forge=spur?strip(13,-17,21,-4,-1.8,5.9,-1,'yard'):
        strip(12,-11,23,-16,-1.2,5.7,-1,'lane')
      join(tail(spine),head(inn),4.6,-1.55)
      join(right(spine,.4),head(mules),3.1,1.95)
      join(tail(mules),head(court),3.75,-.75)
      join(tail(court),right(inn,.72),3.5,-1.34)
      join(left(spine,spur?.22:.62),head(forge),3.7,1.3)
      if(high||!spur)join(tail(forge),left(inn,.89),3.1,1.55)
      if(wide)join(right(spine,.91),left(court,.33),2.65,2)
      break
    }
    case 'L02': { // 两岸沿弯道错开。上游湿阶，下游木桥落在内湾或独立埠头。
      if(skeleton==='河心磨坊'){
        const mill=strip(-5,-10,6,7,0,8.5,2,'plaza')
        const west=strip(-22,-18,-16,9,2.1,6.4,1,'quay')
        const dam=strip(-8,21,18,16,1.2,7,1,'yard')
        const east=strip(19,6,22,-19,3,6.5,1,'quay')
        join(left(west,.17),head(mill),3.75,2.2,true)
        join(tail(west),head(dam),3.8,1.2)
        join(tail(dam),head(east),4.2,1.3)
        join(tail(mill),left(dam,.5),4.25,-1.5,true)
        if(wide)join(left(mill,.7),left(east,.24),3.4,1.36,true)
        waterways=[[[-1,-45],[-11,-14],[-10,2],[0,12],[13,9],[43,14]],[[1,-38],[4,-13],[13,0],[13,9]]]
        break
      }
      if(skeleton==='断堤长埠'){
        const levee=strip(-23,13,1,21,1.2,7.4,1,'street')
        const toe=strip(9,18,22,-4,0,7.6,1,'plaza')
        const grain=strip(-17,-20,18,-14,3.3,6.9,-1,'yard')
        const raft=strip(-19,-7,-5,2,0,5.6,1,'boardwalk')
        join(tail(levee),head(toe),4.6,.97)
        join(tail(toe),tail(grain),3.75,-1.1)
        join(head(grain),head(raft),3.4,1.14)
        join(tail(raft),left(levee,.64),3.6,-2,true)
        if(high)crossing(right(grain,.62),left(toe,.33),3.45,2.8,true)
        waterways=[[[-44,-6],[-22,4],[-7,8],[6,5],[12,-7],[25,-12],[45,-5]]]
        break
      }
      const k=vary(3.2),z=vary(1.4)
      if(branch){
        // 河道在堰下转弯。内港回接谷仓，西岸高市单独跨河至船台。
        const quay=strip(-24,-9+z,10+k,-15,1.5,7.8,-1,fair(1,'quay'))
        const upstream=market===1
        const lock=strip(19,-10,upstream?16:21,11,0,6.4,-1,'quay')
        const boats=strip(-21,upstream?7:17,-6,upstream?16:8,0,6.7,1,fair(3,'boardwalk'))
        const scale=strip(1,upstream?18:11,12,upstream?9:18,0,8.8,1,fair(2,'yard'))
        join(tail(quay),head(lock),4.6,-1.5)
        join(head(boats),right(quay,.11),3.6,-2.6,true)
        join(tail(boats),head(scale),4.1,-.9,true)
        join(tail(scale),tail(lock),3.3,1.2)
        crossing(right(quay,.64),wide?left(boats,.74):left(scale,.5),3.4,wide?-2.3:2.8,high)
        break
      }
      const mill=strip(-24,-10+z,k-3,-9,1.5,7.3,-1,fair(0,'quay'))
      const lock=strip(k+3,-10,22,-15,0,6.6,-1,fair(1,'quay'))
      const tow=strip(-23,10+z,23,wide?6:12,0,7.7,1,fair(2,'quay'))
      join(tail(mill),head(lock),4.7)
      join(right(mill,.24+vary(.1)),left(tow,.14),4.3,1.35)
      crossing(right(lock,.54),left(tow,.76+vary(.08)),3.8,wide?-2.6:1.4,high)
      if(variant===0||variant===3||variant===5){
        const weir=strip(-14,23,4+vary(4),24,1.5,5.4,0,'yard')
        join(right(tow,.38+vary(.1)),left(weir,.34),3.1,.8)
      }
      break
    }
    case 'L03': { // 河汊分流的三洲鱼市。菜岛经网棚支桥，南沙嘴可接成第二个小环。
      if(skeleton==='鱼骨三滩'){
        // 高沙嘴旁分出一列长栈，鱼市从北侧接岸，南边两洲由短桥串接。
        const spine=strip(3,-22,-2,18,1.5,7.2,2,'boardwalk')
        const market=strip(-22,-13,-7,-20,3,8,-1,'plaza')
        const fish=strip(-22,-4,-12,16,0,6.4,1,'quay')
        const point=strip(20,-14,14,4,0,6.9,-1,'quay')
        const sand=strip(8,20,23,13,1.5,6.2,1,'quay')
        join(head(spine),tail(market),4.2,1.5,true)
        join(head(market),head(fish),3.3,.84)
        join(tail(fish),right(spine,.78),3.8,1.2,true)
        join(left(spine,.25),head(point),3.15,1.25,true)
        join(tail(spine),head(sand),3.5,-.75,true)
        if(wide)join(tail(point),tail(sand),3.6,1.15,true)
        waterways=[[[-44,-8],[-23,-8],[-9,-6],[-8,14],[-13,47]],[[-9,-6],[9,-12],[9,7],[17,9],[46,2]]]
        break
      }
      const bar=vary(3)
      if(skeleton==='沙脊外洲'){
        // 沙脊从西岸插入，鱼市移到斜向的外洲。内港两端分别接卸鱼梯和绳作栈道。
        const dune=strip(-19,-21,-8,1+bar,2.4,7.4,1,'street')
        const pier=strip(-17,11,5,20,0,7.1,1,'quay')
        const outer=strip(20,14,16,-9,1.2,8.3,1,'plaza')
        const loft=strip(9,-19,-7,-20,0,6.3,1,'boardwalk')
        const float=strip(3,-9,4+bar,6,0,5.7,0,'boardwalk')
        join(tail(dune),head(pier),3.7,1.85)
        crossing(tail(pier),head(outer),4,2.1,high)
        join(tail(outer),head(loft),3.4,.86)
        join(tail(loft),left(dune,.22),3.3,-1.1)
        join(right(loft,.36),head(float),3,.71,true)
        join(tail(float),left(pier,.75),3.6,-1,true)
        if(wide)join(left(float,.58),left(outer,.5),2.9,1.25,true)
        break
      }
      const fish=strip(-22,-13,branch?1:-5,-17,1.2,7.8,-1,fair(1,'quay'))
      const ropes=strip(branch?13:8,-18,branch?21:17,branch?4:-3,0,7.2,-1,'boardwalk')
      const nets=strip(-19,-1,branch?-22:-15,17,0,6.4,1,'boardwalk')
      const shoal=strip(branch?-12:-6,branch?20:16,branch?14:19,11+vary(2),1.2,7.6,1,fair(branch?3:2,'quay'))
      const court=branch?strip(-7,-5,bar,9,0,7.7,-1,fair(2,'quay')):
        strip(-7+bar,-3,5+bar,1,0,9.1,0,fair(0,'boardwalk'))
      crossing(tail(fish),head(ropes),3.4,-1.8,variant%3===0)
      join(right(fish,.24),head(nets),3.8,1.2)
      join(tail(nets),head(shoal),3.1,1.5,true)
      join(tail(ropes),left(shoal,.84),4.3,-1.2,true)
      if(branch){
        join(head(court),right(fish,.58),3.2,.75,true)
        join(tail(court),left(shoal,.44),3.6,.5,true)
        crossing(left(court,.58),right(ropes,.52),3.6,-1.6,high)
        if(wide)join(right(court,.42),left(nets,.62),2.5,1.56,true)
        break
      }
      join(head(court),left(nets,wide?.2:.48),3,.7,true)
      join(tail(court),right(ropes,.83),3.8,0,true)
      if(high)join(right(court,.63),left(shoal,.42),2.65,1.05,true)
      if(!wide){
        const slip=strip(22,0,25,6,0,3.3,0,'boardwalk')
        join(left(ropes,.89),head(slip),2.2,0,true)
      }
      break
    }
    case 'L04': { // 扇心在坡脚。街市沿等高线展开，三道放射阶左右不对称，最高处另设茶院。
      const skew=vary(3),pin=.44+vary(.15)
      if(skeleton==='茶垄折坂'){
        // 一条连续的之字登山路。低街斜上西折点，过坡腰交货场，再沿东墙上茶垄。
        const low=strip(20,20,-11,13+skew,0,6.6,-1,'lane')
        const turn=strip(-21,11,-22,-11,1.8,7.2,-1,'terrace')
        const trade=strip(-11,-4,11,2,3.6,8.3,2,'plaza')
        const stair=strip(21,-2,16,-18,5.1,6.5,1,'terrace')
        const tea=strip(6,-21,-14,-18,7.2,6.6,1,'yard')
        join(tail(low),head(turn),4,.89)
        join(right(turn,.66),head(trade),4,-1.3)
        join(tail(trade),head(stair),3.7,1.1)
        join(tail(stair),head(tea),3.3,1.4)
        join(right(low,.31),right(trade,.78),3.4,1.65)
        if(high)join(left(trade,.28),left(tea,.64),2.95,-1.35)
        break
      }
      if(skeleton==='扇柄高市'){
        // 低处两道商街收于坡腰，穿过双面铺脊才在高处岔开。东面留一截望台。
        const west=strip(-23,5,-11,23,0,7.1,1)
        const east=strip(21,16,9,22,1.2,6.4,-1,'yard')
        const ridge=strip(0,12,-4,-9,3.3,7.4,2)
        const market=strip(-22,-16,7+skew,-21,6.3,8.6,-1,'plaza')
        const peak=strip(19,-16,17,4,8.1,6.3,-1,'terrace')
        join(tail(west),head(ridge),4.2,-1.3)
        join(tail(east),right(ridge,.23),3.65,1.1)
        join(tail(ridge),right(market,.61),4.1,.6)
        join(tail(market),head(peak),3.45,-1.74)
        join(head(east),tail(peak),3.1,2)
        const overlook=strip(-23,-2,-15,-9,2.4,5.4,-1,'terrace')
        join(head(west),head(overlook),3.35,-.82)
        join(tail(overlook),right(market,.23),3.1,-.73)
        if(wide)join(right(overlook,.58),left(ridge,.71),2.9,1.5)
        break
      }
      if(skeleton==='断崖双院'){
        // 高院与低院仅在西坡换向，南北各有自己的短回路，东崖不接通。
        const stair=strip(-20,-18,-17,19,3.6,6.9,1,'terrace')
        const highRow=strip(-9,-21,18,-18,7.5,6.8,-1,'street')
        const play=strip(-5,-7,19,-3+vary(2),5.4,8.2,1,'plaza')
        const low=strip(-8,21,14,20,0,7,1)
        const shed=strip(20,13,5,8,1.8,6.3,1,'yard')
        join(head(stair),head(highRow),3.3,1.4)
        join(tail(highRow),tail(play),4.2,-1.7)
        join(head(play),left(stair,.32),3.85,-.9)
        join(tail(stair),head(low),4.5,1.3)
        join(tail(low),head(shed),3.6,1.05)
        join(tail(shed),left(stair,.73),3.35,2.5)
        break
      }
      if(skeleton==='灯市回山'){
        // 坡腰被茶院截断，灯市沿山脚起弧，西阶沿坡横切，另一端绕东院登顶。
        const lamps=strip(-22,7,0,20,0,7.8,1,'street')
        const gate=strip(12,17,21,-3,1.8,6.8,1,'terrace')
        const tea=strip(16,-16,-8+skew,-21,6.6,7.3,1,'yard')
        const stage=strip(-19,-15,-19,-3,3.3,7.1,1,'terrace')
        const court=strip(-8,-6,7,3,3.3,9.3,-1,'plaza')
        join(head(lamps),tail(stage),3.8,-1.22)
        join(tail(lamps),head(gate),4,1.15)
        join(tail(gate),head(tea),3.3,-2.2)
        join(tail(tea),head(stage),3.65,-1.45)
        join(left(lamps,pin),right(court,.33),3.1,1)
        join(tail(court),left(gate,.53),4.3,-.8)
        if(wide)join(head(court),left(stage,.55),2.85,1)
        break
      }
      if(branch){
        const yard=strip(-14,18,8+skew,19,0,8,1,fair(2))
        const west=strip(-21,8,-17,-10,2.4,7,-1,fair(1,'terrace'))
        const middle=strip(-7,7,skew,-8,4.8,6.8,2,'terrace')
        const east=strip(18,12,17,-8+vary(2),2.4,6.9,1,fair(3))
        const top=strip(-12,-19,17,-17,7.2,6.2,-1,'yard')
        join(head(yard),head(west),4,1.34)
        join(tail(yard),head(east),3.4,-1.6)
        join(left(yard,.52),head(middle),3.7,.86)
        join(tail(middle),right(top,.42),4.2,1.4)
        join(tail(west),head(top),3.4,-1.4)
        if(wide)join(tail(east),tail(top),2.75,1.2)
        else join(left(east,pin),right(middle,.34),3.1,-1.1)
        break
      }
      const base=strip(-9+skew,18,10+skew,18,0,8.4,1,fair(0))
      const belt=strip(-17,3+vary(1.4),16,3,2.4,6.4,2,fair(1))
      const west=strip(-23,-10,-4,-14,4.8,7.1,-1,fair(2,'terrace'))
      const east=strip(4,-14,23,-9,4.8,7.1,-1,'terrace')
      join(left(base,.17),right(belt,.14),4.2,1.65)
      join(left(base,.83),right(belt,.88),3.2,-1.25)
      join(left(belt,.21),right(west,.35),3.3,.88)
      join(left(belt,.8),right(east,.65),4.2,-1.44)
      if(wide)join(left(base,pin),right(belt,pin),2.5)
      if(high){
        const tea=strip(-10,-24,11,-24,7.2,5.4,0,'yard')
        join(left(west,.86),right(tea,.15),3,-1.3)
        join(right(tea,.87),left(east,.19),3.1,1.7)
      }else join(tail(west),head(east),4.2,-1.2)
      break
    }
    case 'L05': { // 绕火口盘升，留南豁口。炉前小环和内侧窄阶不跨坑心。
      if(skeleton==='熔沟蝶场'){
        // 两座炉场对角嵌在熔沟两侧，炉口间由一条长斜街连成两个三角环。
        const spine=strip(-11,13,10,-13,3,7.2,2,'street')
        const low=strip(-21,4,-20,-16,0,6.7,-1,'yard')
        const grate=strip(-10,-22,6,-22,1.5,6.3,-1,'pit')
        const cast=strip(19,-11,22,15,6,7.8,-1,'plaza')
        const vent=strip(-7,22,12,19,4.5,6.1,1,'catwalk')
        join(head(spine),head(low),4,-1.24)
        join(tail(low),head(grate),3.3,-1.2)
        join(tail(grate),tail(spine),3.6,-.94)
        join(right(spine,.86),head(cast),3.6,1.4)
        join(tail(cast),tail(vent),4.1,-1.65)
        join(head(vent),right(spine,.18),3.8,.74)
        break
      }
      if(skeleton==='开口炉阶'){
        const north=strip(-21,-14,17,-18,6,7,-1,'terrace')
        const west=strip(-20,-4,-15,20,3.9,6.8,1,'street')
        const pit=strip(-8,3,11,4,0,8.4,1,'plaza')
        const south=strip(-5,21,18,18,1.8,6,1,'yard')
        join(head(north),head(west),4.1,.87)
        join(tail(west),head(south),3.3,1.3)
        join(tail(south),tail(pit),3.7,-1)
        join(head(pit),left(west,.38),3.6,.86)
        if(high)crossing(right(north,.75),left(pit,.75),3.1,2.65,true,false)
        break
      }
      if(branch){
        // 北坡熔沟迫使上环断开，出炉和入炉分别沿内外两圈去往南侧淬火场。
        const forge=strip(-19,-10,-4,-19,6,7,-1,fair(2,'terrace'))
        const casting=strip(10,-17,20,1,3,6.6,-1,'street')
        const basin=strip(20,11,1,21,1.5,8,-1,fair(1,'yard'))
        const west=strip(-9,21,-20,7,0,6.5,-1,'terrace')
        const kiln=strip(-6,8,8,5,3,6.1,1,fair(3,'pit'))
        join(tail(forge),head(casting),3.5,-2.8)
        join(tail(casting),head(basin),4.4,-1.3)
        join(tail(basin),head(west),3.4,-1.1)
        join(tail(west),head(kiln),3.7,-1.4)
        join(tail(kiln),right(casting,.66),3.15,1.3)
        if(high)join(head(forge),left(west,.86),2.8,2.7)
        else join(left(kiln,.24),right(forge,.58),2.5,-3)
        break
      }
      const south=strip(-13,17,8+vary(3),18,0,6.8,1,fair(0))
      const west=strip(-18,-11,-18,10,1.5,6,1,fair(1))
      const nw=strip(-13,-17,3,-19,3,6.8,-1,fair(2,'terrace'))
      const ne=strip(10,-16,19,-5,4.5,5.9,-1)
      const east=strip(19,2,15,15,6,6.4,-1,'terrace')
      const inner=strip(9,10,10,-2,7.5,4.2,0,'catwalk')
      join(head(south),tail(west),4.4,-1.1)
      join(head(west),head(nw),3.9,-1.45)
      join(tail(nw),head(ne),3.6,-1.2)
      join(tail(ne),head(east),3.5,-1.15)
      join(tail(east),head(inner),3.1,.65)
      join(tail(inner),right(ne,.74),2.5,1.7)
      if(high){
        const slag=strip(-9,-6,-10,6,3,4.6,0,'pit')
        join(left(west,.53),right(slag,.52),2.7)
        if(wide)join(head(slag),right(nw,.44),2.6,-.7)
      }
      if(variant!==2)join(left(south,.22),left(west,.73),2.45,1.4)
      break
    }
    case 'L06': { // 顺崖下凿长廊，向阳面留出俯瞰平台，上岩架折向悬鼻。
      if(skeleton==='石龛竖街'){
        const stair=strip(-4,-10,-2,19,0,7.4,2)
        const shelf=strip(-22,-9,-17,21,-3,6.5,1,'catwalk')
        const guild=strip(-15,-21,11,-17,2.4,8.1,-1,'plaza')
        const balcony=strip(20,-10,13,11,6,6.1,-1,'terrace')
        join(tail(shelf),tail(stair),3.4,2.3,true)
        join(head(stair),right(guild,.42),4.4,-1.1)
        join(head(guild),head(shelf),3.3,1.35)
        join(tail(guild),head(balcony),3.6,-1.24)
        if(high)join(tail(balcony),left(stair,.72),3.1,-1.77,true)
        break
      }
      if(skeleton==='一线栈楼'){
        const lip=strip(-21,6,19,17,-1.5,7.2,1,'catwalk')
        const library=strip(-21,-16,0,-8,1.2,7.7,-1,'plaza')
        const keep=strip(12,-17,21,3,4.2,6.6,-1,'terrace')
        const low=strip(-21,21,-5,24,-3.6,5.7,1,'lane')
        join(head(lip),head(library),3.85,-1.95)
        join(tail(library),head(keep),4.45,-1.34)
        join(tail(keep),tail(lip),3.55,-1.22)
        join(right(lip,.22),head(low),3.34,1)
        if(wide)join(tail(library),left(lip,.55),3.3,-2.7,true)
        break
      }
      const y=high?4.5:3
      if(branch){
        const upper=strip(-21,-13,12,-20,y,6.5,-1,fair(3,'catwalk'))
        const turn=strip(20,-14,17,6,0,7.4,-1,fair(1))
        const books=strip(-14,6,7,-3,0,7.1,2,fair(2))
        const low=strip(-9,20,16,18,-3,6,1,'lane')
        join(tail(upper),head(turn),3.85,-1.5)
        join(right(turn,.61),tail(books),4.35,.97)
        join(head(books),right(upper,.17),3.6,-2)
        join(right(books,.22),head(low),3.2,-.43)
        if(wide)join(tail(turn),tail(low),3.75,1.1)
        if(high)join(right(upper,.59),left(books,.8),2.6,1.8)
        break
      }
      // 长廊从崖背向悬鼻挑出，折返的高廊围出三面风庭。低街与崖鼻
      // 夹角随山肩宽度变化，窄岩架从望台跨回街尾，宽岩架从书铺穿出。
      const lip=vary(2.4),spur=approach%2===1
      const arcade=strip(-21,-3+lip,3,7,0,7.7,2,fair(0))
      const shelf=strip(-19,-16,5,-21+lip,y,6.3,-1,fair(1,'catwalk'))
      const look=strip(16,-15,22,3+vary(3),high?6:4.5,6.7,-1,fair(3,'terrace'))
      const low=strip(-20,12,-4+lip,22,-3,5.9,1,fair(2,'lane'))
      const point=strip(8,20,20,13+lip,-1.5,5.3,1,'catwalk')
      join(left(arcade,.13),right(shelf,.24),3.25,1.4)
      join(tail(shelf),head(look),3.55,-1.85)
      join(right(arcade,.74),left(point,.42),4.15,.93)
      join(right(arcade,.16),head(low),3.45,-2.2)
      join(tail(low),head(point),3.1,1.35)
      if(wide||spur)join(right(look,.72),tail(arcade),3.4,1.9,true)
      if(!wide||!spur)join(tail(look),tail(point),3.1,-1.32)
      if(high)crossing(right(shelf,.81),left(arcade,.75),2.8,2,spur)
      break
    }
    case 'L07': { // 峡底工街和峰上双街，前后桥换岸。有时中段偏出观谷台，桥墩落谷底。
      const r=15+vary(1.75),notch=vary(2.2)
      if(skeleton==='谷底三岔'){
        // 纵谷穿过双面铺街。上方两个桥门在南端合流，北侧另有吊升机房。
        const floor=strip(-4,-10,2,19,-4.5,7.4,2,'plaza')
        const leftBank=strip(-21,-17,-15,7+notch,1.5,6.7,1,'yard')
        const rightBank=strip(12,-19,22,4,3.6,6.2,-1,'terrace')
        const wind=strip(-9,-22,4,-20,0,6,-1,'catwalk')
        const keep=strip(9,22,22,14,-1.5,6.5,1,'street')
        join(head(leftBank),head(wind),3.6,-1.2,true)
        join(tail(wind),head(rightBank),3.2,-.68,true)
        join(right(wind,.48),head(floor),4.2,.94)
        join(tail(leftBank),right(floor,.78),3.8,2.1)
        join(tail(floor),head(keep),4,-.7)
        join(tail(keep),tail(rightBank),3.3,1.1,true)
        if(wide)join(right(rightBank,.42),left(floor,.25),3.1,1.4)
        waterways=[[[-11,-46],[-10,-20],[-11,-6],[-7,9],[-13,43]]]
        break
      }
      if(skeleton==='越谷长梁'){
        // 桥身有集市，跨谷后沿一侧转上铁匠台。短吊桥只接谷中采台，不穿过主桥。
        const forge=strip(-22,-21,-15,14,4.5,7.8,1,'yard')
        const bridge=strip(-8,-5,9,4+notch,4.5,7.4,-1,'plaza')
        const tower=strip(18,15,22,-15,4.5,6.8,1,'terrace')
        const ore=strip(-6,20,10,18,-3,6.1,1,'pit')
        const cliff=strip(-8,-20,13,-17,7.2,6.3,-1,'catwalk')
        join(left(forge,.43),head(bridge),4.6,.5,true)
        join(tail(bridge),left(tower,.31),4.4,-.65,true)
        join(head(forge),head(cliff),3.2,-.95)
        join(tail(cliff),tail(tower),3,1.55,true)
        join(tail(forge),head(ore),3.65,1.5)
        if(high)join(tail(ore),head(tower),3.1,1.1)
        waterways=[[[11,-42],[5,-16],[-2,-6],[3,9],[-4,24],[-1,45]]]
        break
      }
      if(branch){
        // 下层石工道插进两座山肩之间。高桥去东堡，低桥在溪边接锻场。
        const west=strip(-22,-18,-13,13+notch,3,7.1,1,fair(1))
        const keep=strip(4,-19,22,-14,3,7.5,-1,fair(2,'terrace'))
        const east=strip(21,-4,15,17,0,6.8,-1,'street')
        const saw=strip(-9,21,8,21,0,6.4,1,fair(3,'yard'))
        const quarry=strip(-3,-8,2,9,-6,5.1,0,'pit')
        crossing(left(west,.19),head(keep),4.55,-3.4,high)
        join(tail(keep),head(east),3.8,-.88)
        join(tail(east),tail(saw),4,-1.02,true)
        join(head(saw),tail(west),3.5,-1.15)
        join(right(east,.21),head(quarry),2.8,2.3)
        join(tail(quarry),left(saw,.57),3,1.3)
        if(wide)join(left(west,.68),right(east,.6),3.6,-3.3,true)
        break
      }
      // 河谷收口处两岸错位。工坊集市沿下游展开，高市则把堡台探向谷心。
      const shoulder=market===2?4:market===1?-3:0
      const abut=strip(-r,-24,-r-1+shoulder,notch-4-shoulder,3,7.6,1,fair(0))
      const lo=strip(-r+1+shoulder,notch+5-shoulder,-r,24,0,6.1,1)
      // 峡肩向外挑出，铁匠街绕过山嘴折回河谷，桥端跟随两段街的法线。
      const elbow=4.5+approach*.62
      const keep=strip(r-elbow,-23,r+6,notch-5+shoulder,3,6.4,-1,fair(1))
      const smith=strip(r+6,notch+5+shoulder,r-elbow,23,0,7.4,-1,fair(2,'yard'))
      join(tail(abut),head(lo),4.3,1.45)
      join(tail(keep),head(smith),3.2,-1.1)
      const overlook=market===1||market===0&&high
      crossing(left(abut,.38),right(keep,wide?.73:.26),4.6,2.6,overlook)
      crossing(left(lo,.72),right(smith,.45+vary(.21)),3.6,-2.8,!overlook)
      if(variant%3!==1){
        const mine=strip(-3,-4,3,5,-6,5,0,'pit')
        join(tail(lo),tail(mine),2.5,2.15)
        if(wide)join(head(mine),right(smith,.24),2.3,-1.75)
      }
      break
    }
    case 'L08': { // 半湖留空。新月岸街绕至双岬，一到两条伸向湖心的栈指。
      if(skeleton==='斜岬串港'){
        // 斜插湖中的商街把内外港分开。高处绕仓屋，外港只从岬尖下栈。
        const cape=strip(-12,-10,10,11,1.8,7.4,2)
        const port=strip(-21,2,-10,21,0,8,1,'plaza')
        const net=strip(-1,23,16,19,0,5.8,1,'boardwalk')
        const hill=strip(-21,-19,9,-21,4.2,6.6,-1,'yard')
        const outer=strip(21,6,19,-12,0,6.5,1,'quay')
        join(head(cape),right(hill,.27),4,-1)
        join(head(hill),head(port),3.7,2)
        join(tail(port),head(net),4.2,1.25,true)
        join(left(net,.62),tail(cape),3.8,.62,true)
        join(left(cape,.87),head(outer),3.25,.87)
        if(high)join(tail(hill),tail(outer),3.1,-1.5)
        waterways=[[[43,23],[22,12],[12,5],[9,-6],[13,-16]],[[4,47],[0,19],[-7,10],[-11,4]]]
        break
      }
      if(skeleton==='渔骨泊位'){
        // 单岸长街向水面伸出三座不同进深的鱼埠，外端由横渡串起两支。
        const shore=strip(-23,-11,19,-18,2.1,7.2,-1,'quay')
        const salt=strip(-20,0,-15,22,0,6.1,1,'boardwalk')
        const fish=strip(-4,-1,-1,14,0,8.3,2,'plaza')
        const boats=strip(13,-5,22,13,1.2,6,-1,'quay')
        join(right(shore,.09),head(salt),4.35,-.85,true)
        join(right(shore,.44),head(fish),4.15,1.3)
        join(right(shore,.86),head(boats),3.8,-1.1)
        join(tail(salt),tail(fish),3.15,2.7,true)
        if(wide)join(left(fish,.65),right(boats,.72),3,2.4,true)
        waterways=[[[-4,45],[-11,18],[-12,2],[-8,-8]],[[-4,45],[8,19],[7,4],[4,-8]]]
        break
      }
      if(skeleton==='双湖夹市'){
        // 长堤两端各咬入一片坡村，东村沿上湖折回来，西村台阶连到下湖。
        const dyke=strip(-12,4,11,-3,1.2,7.1,2,'quay')
        const west=strip(-20,13,-21,-11,2.4,7,-1,'street')
        const east=strip(20,-13,19,18,3.9,8.6,-1,'plaza')
        const inn=strip(-7,-14,10,-21,1.2,6.6,-1,'yard')
        const bar=strip(-13,21,5,16,0,5.7,1,'boardwalk')
        join(right(west,.37),head(dyke),4.4,.78)
        join(tail(dyke),right(east,.36),4.2,-.84)
        join(head(east),tail(inn),3.6,1.4)
        join(head(inn),left(dyke,.28),3.3,1.25,true)
        join(head(west),head(bar),3.8,1.6)
        join(tail(bar),right(dyke,.73),3.3,1.95,true)
        if(high)join(tail(west),left(inn,.16),3.2,-1.25)
        waterways=[[[5,-45],[-12,-20],[-9,-7],[3,-9]],[[3,45],[12,20],[8,8],[2,10]]]
        break
      }
      if(skeleton==='石堤孤洲'){
        // 两段弯岸在岛上相会。滩尾与山背都不横穿湖心。
        const highBank=strip(-22,17,-14,-12,3.9,6.5,1,'terrace')
        const beach=strip(-7,-19,21,-13,1.8,7.3,-1,'quay')
        const isle=strip(1,0,8,18,0,8.1,2,'plaza')
        const tip=strip(22,-3,21,7,0,5.1,0,'boardwalk')
        join(head(beach),tail(highBank),4,1.25)
        join(tail(beach),head(tip),3.6,-1,true)
        join(tail(tip),left(isle,.5),3.2,1.6,true)
        crossing(head(highBank),tail(isle),3.75,3.3,true)
        join(head(isle),right(beach,wide?.29:.64),3.55,1.45,true)
        waterways=[[[9,46],[-5,22],[-7,5],[-4,-7],[9,-6],[15,4],[9,46]],[[15,4],[43,18]]]
        break
      }
      if(branch){
        const headland=strip(-18,-13,-22,13,2.4,7.1,1,'street')
        const rim=strip(-11,-19,9,-17,1.2,6.4,-1,fair(1,'quay'))
        const shore=strip(15,-11,23,12,0,7.2,-1,fair(3,'quay'))
        const landing=strip(-10,1,3,-3,0,6.7,-1,fair(2,'boardwalk'))
        const pier=strip(-13,19,5+vary(4),15,0,5.8,1,'boardwalk')
        join(head(headland),head(rim),4.1,-1.4)
        join(tail(rim),head(shore),4.45,-1.3)
        join(tail(headland),head(pier),3.6,.74,true)
        join(left(headland,.49),head(landing),3.2,.92,true)
        crossing(tail(landing),right(shore,.45),3.7,-1.9,wide)
        if(high)join(right(landing,.58),left(pier,.73),2.8,-1.4,true)
        break
      }
      const market=strip(-13,-16,12,-17,2.4,7.4,-1,fair(0))
      const leftBay=strip(-19,-10,-16,14+vary(3),0,6.8,1,fair(1,'quay'))
      const rightBay=strip(19,-10,16,9+vary(2),0,6.5,-1,fair(2,'quay'))
      const ferry=strip(-9,9,3+vary(3),6,0,5.2,1,'boardwalk')
      join(head(market),head(leftBay),4.5,1.28)
      join(tail(market),head(rightBay),4.1,-1.26)
      join(left(leftBay,.8),head(ferry),3.1,.46,true)
      join(left(ferry,.33),right(market,.35+vary(.14)),3.1,-2.7,true)
      if(high||variant===2){
        const fish=strip(9,-6,8,3+vary(1.2),0,3.9,0,'boardwalk')
        join(head(fish),right(rightBay,.23),2.8,0,true)
        if(high)join(tail(fish),tail(ferry),2.3,-1.16,true)
      }else join(tail(ferry),right(rightBay,.69),2.5,1.8,true)
      break
    }
    case 'L09': { // 林间三个院子围出不规则树井，药圃藏在第四个林窗。林道绕树分岔。
      if(skeleton==='双林窗'){
        // 药市独占贯通两片林窗的脊线。两院在街的不同端下接树根小径。
        const market=strip(-18,6,16,-5,1.5,7.5,2,'plaza')
        const grove=strip(-23,-15,-4,-21,3.6,6.8,-1,'tree_deck')
        const hut=strip(5,-20,20,-14,2.1,6.3,-1,'lane')
        const herb=strip(-8,21,11,18,-1.5,8,1,'yard')
        const log=strip(23,15,23,2,0,6.4,1,'tree_deck')
        join(head(market),head(grove),3.6,-2.3)
        join(tail(grove),head(hut),3.7,-1.16,true)
        join(tail(hut),tail(market),3.5,-.88)
        join(right(market,.34),head(herb),4,1.05)
        join(tail(herb),head(log),3.4,1.5)
        join(tail(log),right(market,.84),3.3,1.2)
        break
      }
      if(skeleton==='根脊叶巷'){
        const ridge=strip(-8,-20,3,21,0,7.2,2)
        const loft=strip(-21,-17,-15,8,2.4,6.6,1,'tree_deck')
        const lodge=strip(2,-18,22,-6,1.2,7.6,-1,'plaza')
        const herb=strip(19,4,13,21,-2.1,7.4,-1,'yard')
        join(head(ridge),head(loft),3.6,-1.34,true)
        join(tail(loft),right(ridge,.7),3.3,1.8)
        join(left(ridge,.13),head(lodge),3.65,.78)
        join(left(ridge,.71),head(herb),4.2,-1.15)
        if(high)join(tail(lodge),right(herb,.26),3.6,1.45)
        break
      }
      const offset=vary(2)
      if(branch){
        // 从木场进入下院，沿树井切线爬到药市。木工街与树廊相向，
        // 两边都留林窗，穿院捷径在药市和树屋之间择一开口。
        const east=approach%2===0
        const spine=strip(-13,3,-4,-9+offset,0,7.4,-1,fair(2))
        const herb=strip(-15,-19,9+offset,-20,2.1,7.9,-1,fair(1,'yard'))
        const fern=strip(18,-12,22,6+offset,3.6,6.2,-1,'tree_deck')
        const logs=strip(-8,20,14,15+offset,-1.5,8.7,1,fair(3,'yard'))
        const lodge=strip(-23,-6,-18,14,0,6.1,1,'tree_deck')
        const bower=strip(3,-2,9,5+offset,1.5,5.4,0,'tree_deck')
        join(head(spine),left(lodge,.52),3.2,-1.28)
        join(tail(lodge),head(logs),3.7,1.32)
        join(tail(spine),right(herb,.51),4.1,-.88)
        join(tail(herb),head(fern),3.45,-1.15)
        join(tail(fern),tail(logs),3.15,-1.66)
        join(head(bower),right(spine,.72),3.05,1.16,true)
        join(tail(bower),east?right(fern,.69):left(logs,.49),2.9,-.52,true)
        if(high)join(head(herb),head(lodge),2.7,1.16)
        if(wide)join(head(spine),left(logs,.23),3.35,1.36)
        break
      }
      // 薪场绕老树外展，溪水自西或自东入林。药圃和临池树台
      // 的高端互相错开，院落与树井之间保留楔形林地。
      const slope=approach%2===0?1:-1
      const yard=strip(-22,-8,-16,10+offset,0,9.7,1,fair(0,'yard'))
      const herb=strip(-11,-18+3*slope,9,-18-3*slope,2.1,8.4,-1,fair(1,'yard'))
      const wood=strip(16,-8,22+offset,9,1.2,8.3,-1,fair(2,'yard'))
      const pool=strip(-9,19-3*slope,12,18+3*slope,-1.2,6.6,1,'tree_deck')
      join(head(yard),head(herb),3.85,-2.1)
      join(tail(herb),head(wood),4.3,-1.4)
      join(tail(wood),tail(pool),3.5,-1.8)
      join(head(pool),tail(yard),3.1,-2.15)
      if(wide){
        const tree=strip(-6,-1,5,1+offset,1.2,6.4,0,'tree_deck')
        join(left(yard,.6),head(tree),3,-1.4)
        join(tail(tree),right(wood,.28),2.5,1.1)
        if(high)join(left(tree,.46),right(herb,.6),2.4,1.3)
      }else if(high)join(left(pool,.65),right(wood,.72),2.6,-1.3)
      break
    }
    case 'L10': { // 高脚屋沿水道错齿，两条横栈共用编网埠。留出两条可辨识的开敞水槽。
      if(skeleton==='芦沟鱼叉'){
        const stem=strip(-3,-2,5,21,1.2,7.7,2,'plaza')
        const west=strip(-9,-10,-22,9,0,6,-1,'boardwalk')
        const east=strip(7,-12,20,9,0,6.3,-1,'boardwalk')
        const dam=strip(-20,-20,12,-22,2.1,6.8,-1,'yard')
        const slip=strip(-16,20,-9,22,0,4.5,0,'boardwalk')
        join(head(stem),left(west,.33),4.1,.95,true)
        join(left(stem,.17),right(east,.33),3.6,1.2,true)
        join(right(dam,.31),head(west),3.4,.75,true)
        join(tail(dam),head(east),3.1,-1.3,true)
        join(tail(west),head(slip),3.25,-1.1,true)
        if(wide)join(tail(slip),right(stem,.85),3.15,.86,true)
        waterways=[[[-17,44],[-10,11],[-4,-7],[2,-17],[-10,-45]],[[-4,-7],[9,5],[16,22],[35,45]]]
        break
      }
      if(skeleton==='浮仓串埠'){
        const quay=strip(-22,13,16,19,1.8,7.2,1,'quay')
        const warehouse=strip(-20,-4,-1,0,0,6.2,-1,'boardwalk')
        const weir=strip(19,8,17,-20,1.2,6.6,1,'boardwalk')
        const net=strip(-12,-18,6,-13,0,7.8,-1,'plaza')
        join(tail(quay),head(weir),4.3,.84,true)
        join(left(weir,.75),tail(net),3.5,1.05,true)
        join(head(net),head(warehouse),3.7,-1.4,true)
        join(tail(warehouse),left(quay,.61),4,1.95,true)
        if(high)join(right(warehouse,.12),head(quay),3.2,-1.35,true)
        else crossing(right(warehouse,.82),left(weir,.24),3.2,2,true)
        waterways=[[[-46,5],[-13,7],[7,8],[9,-3],[11,-19],[21,-44]],[[9,-3],[-5,-9],[-46,-19]],[[7,8],[26,9],[44,21]]]
        break
      }
      const drift=vary(2)
      if(branch){
        const long=strip(-20,-17,13,-20+drift,1.2,6.5,-1,'boardwalk')
        const west=strip(-21,-9,-16,12,0,6.4,1,fair(3,'boardwalk'))
        const docks=strip(-8,19,16,17+drift,0,6.6,1,'boardwalk')
        const marsh=strip(20,-14,19,8,1.2,6.4,-1,fair(2,'boardwalk'))
        const net=strip(-8,-3,9,4,0,7.6,1,fair(1,'boardwalk'))
        join(head(long),head(west),3.6,1.2,true)
        join(tail(long),head(marsh),3.5,-1.2,true)
        join(tail(marsh),tail(docks),3.35,.7,true)
        join(head(docks),tail(west),3.8,-1.8,true)
        join(head(net),left(west,.34),3.05,-1.23,true)
        join(tail(net),right(marsh,.77),3.9,.8,true)
        if(wide)crossing(right(long,.64),left(net,.69),2.9,-1.4,high)
        else join(right(net,.37),left(docks,.42),2.9,1.73,true)
        break
      }
      const mat=strip(-18,-22,-20,4+drift,1.2,6.1,1,'boardwalk')
      const bend=strip(-14,13,1,19,0,5.5,1,fair(2,'boardwalk'))
      const weaver=strip(-1,-11,0,10,0,9.3,wide?-1:1,fair(0,'boardwalk'))
      const north=strip(5,-19,19,-14,1.2,5.2,-1,'boardwalk')
      const landing=strip(19,-7,16,21+drift,0,6.3,-1,fair(1,'boardwalk'))
      join(tail(mat),head(bend),3.5,1.2,true)
      join(left(bend,.69),tail(weaver),4.2,.7,true)
      join(head(weaver),head(north),4.3,-.9,true)
      join(tail(north),head(landing),3.2,0,true)
      crossing(left(mat,.31+vary(.12)),right(weaver,.16),3.4,-1.1,high)
      crossing(tail(bend),right(landing,.76),3.1,1.55,wide)
      if(variant===1)join(left(weaver,.71),right(landing,.4),2.1,.95,true)
      // 北滩修船位，南段留倒船水道。转运口的数量与横栈互相独立。
      const shed=strip(-11,-22,-4,-22,1.2,5.4,0,'boardwalk')
      join(left(mat,.12),head(shed),3.35,0,true)
      if(!high)join(tail(shed),left(north,.25),2.7,-1.25,true)
      if(variant!==1&&variant!==3){
        const slip=strip(9,-5,8,5+vary(1.4),0,3.6,0,'boardwalk')
        join(tail(slip),left(weaver,.73),2.8,0,true)
        if(high)join(head(slip),right(north,.44),2.45,-.74,true)
        if(variant===4)join(left(slip,.42),right(landing,.31),2.3,.72,true)
      }
      break
    }
    case 'L11': { // 鞍口狭长风道夹在两坡之间，雪峰暖驿呈八字，山后小径围一圈。
      if(skeleton==='风栅三院'){
        const gate=strip(-21,-13,-18,18,3,6.9,1,'terrace')
        const central=strip(-8,-5,12,-8,-1.5,7.9,2,'plaza')
        const den=strip(-8,17,19,21,0,6.6,1,'yard')
        const ice=strip(-15,-21,9,-22,1.5,6.1,-1,'lane')
        const peak=strip(22,-13,16,9,4.5,6.4,-1,'terrace')
        join(left(gate,.33),head(central),4.2,.84)
        join(tail(central),right(peak,.36),3,-1.35)
        join(head(peak),tail(ice),3.5,-1.24)
        join(head(ice),head(gate),3.1,1.02)
        join(tail(gate),head(den),3.9,1.11)
        if(high)join(right(central,.66),left(den,.61),3.55,-2.2)
        break
      }
      if(skeleton==='折谷背风'){
        const pit=strip(-21,12,6,21,-3,7.3,1,'street')
        const post=strip(14,17,22,-5,-1.5,6.5,1,'lane')
        const market=strip(12,-13,-17,-20,1.5,8.3,1,'plaza')
        const screen=strip(-20,-9,-6,4,4.5,6,-1,'terrace')
        join(tail(pit),head(post),4.2,1)
        join(tail(post),head(market),3.65,1.3)
        join(tail(market),head(screen),3.55,1)
        join(tail(screen),left(pit,.37),3.2,-1.54)
        if(wide)join(left(post,.54),left(screen,.83),3.3,-2.35)
        break
      }
      if(branch){
        // 雪脊从暖驿斜穿主街，南北风口分别落在卸货坪和上坡关卡。
        const snow=strip(-10,-22,14,-14,3,7.2,-1,fair(2,'terrace'))
        const gate=strip(21,-8,17,10,1.5,6.6,-1,fair(3,'yard'))
        const pass=strip(-16,-5,8,5,-3,8.1,2,fair(1))
        const lean=strip(-16,13,11,20,0,6.5,1,'lane')
        const lodge=strip(-23,-18,-22,-10,0,5.8,1,'landing')
        join(head(snow),head(lodge),3.4,1.4)
        join(tail(lodge),head(pass),3.2,1.06)
        join(tail(snow),head(gate),3.7,-1.3)
        join(tail(gate),tail(lean),3.35,-1.1)
        join(right(pass,.19),left(lean,.16),3.8,1.45)
        join(tail(pass),right(gate,.5),3.6,-1.1)
        if(!wide)join(left(pass,.55),right(snow,.57),3,1.1)
        break
      }
      const pass=strip(vary(1.4),-7,0,12,-3,8.3,2,fair(0))
      const west=strip(-17,-9,-13,14,0,6.1,1,fair(1))
      const east=strip(17,-9,13,14,0,6.2,-1,fair(2))
      const hut=strip(-15,-19,-1,-21,3,6.1,-1,'terrace')
      const forge=strip(7,-21,20,-15,high?6:3,5.4,-1,'yard')
      join(head(hut),head(west),3.5,1.8)
      join(tail(hut),head(forge),2.8,.95)
      join(tail(forge),head(east),3.25,-1.6)
      join(left(west,.28),right(pass,.33),4.4,1.5)
      join(right(east,.59+vary(.13)),left(pass,.67),3.3,1.1)
      if(!high)join(head(pass),right(hut,.81),2.5,2.7)
      if(wide||high){
        const gate=strip(-12,21,12,22,-3,5.4,1,'lane')
        join(tail(pass),left(gate,.5),4.3)
        join(tail(east),tail(gate),2.9,-1.3)
        if(wide)join(tail(west),head(gate),2.8,1.2)
      }
      break
    }
    case 'L12': { // 海岬上行到狭窄灯台，下方环抱避风港，船坞和堤头沿两条不同坡道回城。
      if(skeleton==='礁岬双脊'){
        // 双脊自背坡市场放射，一脊托灯塔，另一脊护着下方卸货栈。
        const fairway=strip(-19,-16,17,-20,4.5,8.2,-1,'plaza')
        const spit=strip(-20,-6,-8,16,6.6,6.5,1,'terrace')
        const beacon=strip(-2,22,9,21,9,5.3,0,'landing')
        const point=strip(21,-10,16,14+vary(2),1.5,6.9,-1,'quay')
        const slip=strip(-5,-4,4,9,0,6.3,1,'boardwalk')
        join(head(fairway),head(spit),4,1.35)
        join(tail(spit),head(beacon),3,-1.3)
        join(tail(fairway),head(point),3.8,-1.6)
        join(right(fairway,.48),head(slip),4.1,1.45)
        join(tail(slip),right(point,.72),3.6,-1.1,true)
        if(high)join(tail(beacon),tail(point),2.95,-1.5)
        waterways=[[[8,46],[8,19],[11,8],[5,-5]],[[44,18],[20,24],[4,30],[-40,23]]]
        break
      }
      if(skeleton==='背风长滩'){
        // 退潮长街，两片错落的高村共享关口，防波堤从东村反折入海。
        const quay=strip(-22,9,20,14,0,7.8,1,'quay')
        const rise=strip(-22,-13,-5,-8,3,7.3,-1,'street')
        const market=strip(4,-4,22,-11,4.8,8.3,-1,'plaza')
        const beacon=strip(-4,-22,12,-22,8.1,5.5,0,'terrace')
        const mole=strip(23,22,5,24,0,4.3,0,'boardwalk')
        join(left(quay,.13),head(rise),4.1,-2)
        join(tail(rise),head(market),4.5,.85)
        join(tail(market),left(quay,.88),3.7,-1.45)
        join(left(market,.63),tail(beacon),3.5,-1.3)
        join(tail(quay),head(mole),3.6,1.2,true)
        if(wide)join(head(beacon),left(rise,.61),3,1.1)
        else join(right(quay,.51),tail(mole),2.7,-.97,true)
        waterways=[[[-44,21],[-19,23],[7,19],[24,17],[45,12]]]
        break
      }
      if(branch){
        const cliff=strip(-15,-11,-8,14,6,6.7,1,fair(2,'terrace'))
        const lamp=strip(-3,-22,11,-19,9,6.2,0,'terrace')
        const port=strip(20,-12,22,10+vary(3),0,7.3,-1,fair(1,'quay'))
        const custom=strip(3,-8,8,9,3,7.1,2,fair(3))
        const beach=strip(-4,21,16,18,0,6.3,1,'quay')
        join(head(cliff),head(lamp),3.5,-1.7)
        join(tail(lamp),head(custom),2.9,.91)
        join(left(cliff,.48),right(custom,.55),3.6,1.5)
        join(left(custom,.27),right(port,.36),4.3,.94)
        join(tail(port),tail(beach),4.6,-1.23)
        if(high)join(head(beach),tail(cliff),3.4,1.22)
        else join(left(beach,.64),tail(custom),3.15,1.65)
        if(wide)join(head(port),left(lamp,.78),2.9,2.2)
        break
      }
      const jetty=strip(-21,16,17+vary(3),13,0,7.9,1,fair(1,'quay'))
      const port=strip(-17,-11,-15,4,1.5,6.8,1,fair(0,'quay'))
      const ridge=strip(-5,-7,12+vary(2),1,4.5,6.9,-1,fair(2))
      const beacon=strip(2,-22,10,-17,9,5.9,0,'terrace')
      join(left(jetty,.16),tail(port),4.2,1.1)
      join(left(port,.31),head(ridge),4.3,-.88)
      join(tail(ridge),left(jetty,.87),3.7,1.8)
      join(head(port),head(beacon),2.8,-2.65)
      join(left(ridge,.61),tail(beacon),3.6,1.8)
      if(!high||variant===5){
        const mole=strip(22,6,24,-9,0,4.3,0,'boardwalk')
        join(tail(jetty),head(mole),3,1.12,true)
        if(wide)join(tail(mole),left(ridge,.83),2.55,-1)
      }
      break
    }
    case 'L13': { // 采坑以北沿为零点。东口只接高处出料坪，折行车道降到西侧，再进底仓。
      if(skeleton==='双坑分矿'){
        // 两处坑底互不相通，东坑接装运线，西坑接卷扬。中脊市街是一条连续的高岸。
        const ridge=strip(4,-22,-4,18,0,7.4,2,'plaza')
        const mine=strip(-20,-16,-15,4,-6,6.4,1,'pit')
        const wheel=strip(-23,12,-12,22,-3,6.2,1,'yard')
        const ore=strip(19,21,18,-4,-10.5,6.8,1,'pit')
        const drop=strip(22,-13,13,-21,-4.5,6.2,1,'catwalk')
        join(right(ridge,.17),head(mine),3.6,2.35)
        join(tail(mine),head(wheel),3.95,1.15)
        join(tail(wheel),tail(ridge),4.05,.8)
        join(left(ridge,.75),head(ore),3.65,-2.7)
        join(tail(ore),head(drop),3.3,1.05)
        join(tail(drop),head(ridge),3.15,1.4)
        break
      }
      if(skeleton==='坑底回车'){
        // 在三面坑壁凿回车弯。矿市落在坑底南端，车道绕空坑走，矿梯斜切进中层台。
        const wall=strip(-21,-12,-19,13+vary(2),0,7.3,1,'terrace')
        const north=strip(-15,-19,4,-21,0,7.1,-1,fair(3))
        const chute=strip(11,-17,20,1,-3,6.6,-1,'catwalk')
        const rail=strip(18,10,3,20,-6,7.4,-1,'yard')
        const pit=strip(-7,16,-10,-4,-9,8.5,-1,fair(0,'pit'))
        const forge=strip(-2,-9,8,-4,-12,5.8,0,'pit')
        join(head(wall),head(north),4.5,-1.2)
        join(tail(north),head(chute),3.8,-1.35)
        join(tail(chute),head(rail),3.65,-1.47)
        join(tail(rail),head(pit),4.3,-1.23)
        join(tail(pit),head(forge),3.2,-.76)
        join(tail(forge),right(chute,.58),3.05,1.52)
        if(wide)join(left(wall,.77),left(pit,.39),2.6,-.75)
        else join(right(north,.46),left(forge,.31),3.15,-1.15)
        if(high)join(right(pit,.55),right(rail,.66),2.9,1.5)
        break
      }
      if(branch){
        // 西北装料台与东南石匠巷之间留出斜向采槽。内外两条运石线经不同石阶回到南沿。
        const pit=strip(-9,-4,9,6+vary(2),-9,8.2,2,fair(1,'pit'))
        const jaw=strip(-21,-10,1,-21,0,7.2,-1,fair(2))
        const cut=strip(11,-19,21,-3,-3,6.8,-1,'terrace')
        const cart=strip(-21,0,-17,20,-3,6.9,1,'street')
        const yard=strip(-8,21,17,18,-6,6.6,1,'yard')
        join(head(jaw),head(cart),4,-1.4)
        join(tail(jaw),head(cut),4.5,-1.2)
        join(tail(cart),head(yard),3.9,1.2)
        join(right(cut,.52),left(pit,.68),3.4,-1.68)
        join(tail(pit),left(yard,.82),4.1,-1.1)
        join(head(pit),left(cart,.36),3.1,.9)
        if(high)join(tail(cut),tail(yard),3.65,-2.35)
        else{
          const foot=strip(13,-2,16,9,-12,4.3,0,'pit')
          join(head(foot),tail(cut),2.35,-1.6)
          join(tail(foot),tail(yard),2.8,1.8)
        }
        break
      }
      const lip=strip(-24,-18,15,-18,0,7.3,-1,'street')
      const dispatch=strip(22,-12,22,7+vary(1.6),0,6.8,-1,fair(1))
      const ramp=strip(-15,-5,10,-6+vary(2),-3,5.7,0,fair(2,'catwalk'))
      const winch=strip(-21,3,-21,17,-6,6.5,1,'terrace')
      const pit=strip(-10,15,15,15,-9,7.4,1,fair(0,'pit'))
      const vault=strip(0,4,11,4,-12,5.3,0,'yard')
      join(tail(lip),head(dispatch),4.8,-1.44)
      join(right(lip,.19),left(ramp,.18),3.2,1.3)
      join(right(dispatch,.39),tail(ramp),4.2,1.85)
      join(head(ramp),head(winch),4.4,-1.45)
      join(tail(winch),head(pit),4.3,1.25)
      join(left(pit,high?.46:.84),high?head(vault):tail(vault),3.5,-1.6)
      if(!wide){
        const bench=strip(15,1,14,8,-4.5,4.15,0,'landing')
        join(right(ramp,.84),head(bench),3.15,-.6)
        join(tail(bench),tail(pit),2.6,.95)
      }else join(right(ramp,.79),left(vault,.36),2.5)
      break
    }
    case 'L14': { // 折田巷随田埂左右掉头，沿水渠穿过隔行近道，晒谷台在中腰。
      if(skeleton==='渠脊分畦'){
        const ridge=strip(-8,16,3,-13,3.9,7.3,2,'terrace')
        const barn=strip(-21,9,-16,-14,2.1,6.7,-1,'yard')
        const gate=strip(-8,-21,16,-19,7.5,6.4,-1,'lane')
        const rice=strip(21,-11,14,7,5.7,8.2,-1,'plaza')
        const well=strip(1,21,21,17,0,6.3,1,'yard')
        join(head(barn),head(ridge),4,-.87)
        join(tail(barn),head(gate),3.5,-1.35)
        join(right(gate,.45),tail(ridge),3.8,1.1)
        join(right(ridge,.61),tail(rice),3.4,2.1)
        join(head(well),right(ridge,.13),4.1,1.35)
        if(high)join(head(rice),tail(gate),3.3,-1)
        else join(tail(rice),tail(well),3.5,-1.1)
        break
      }
      if(skeleton==='长垄半月'){
        const flood=strip(-23,-5,-10,19,0,6.5,1,'lane')
        const barn=strip(-2,22,19,11,1.8,6.6,1,'yard')
        const court=strip(11,0,-10,-8,3.6,8,1,'plaza')
        const top=strip(-18,-21,18,-16,6.6,6.3,-1,'terrace')
        join(tail(flood),head(barn),4.2,1.04)
        join(tail(barn),head(court),4.15,.85)
        join(tail(court),head(flood),3.6,1.1)
        join(right(court,.34),tail(top),3.55,1.6)
        if(wide)join(head(top),head(flood),3.2,-1.4)
        break
      }
      const step=vary(2)
      if(branch){
        // 晒谷院斜嵌两道等高线，坡下水车巷与坡上茶园沿短边围住谷仓。
        const row=strip(-22,18,6+step,22,0,7,1,fair(2,'lane'))
        const barn=strip(14,17,22,-4,1.5,7.3,1,'yard')
        const court=strip(-10,3,6,8,3,8.6,-1,fair(1,'terrace'))
        const tea=strip(-21,9,-17,-11,4.5,6.4,-1,'lane')
        const gate=strip(-11,-20,13,-16,7.5,6.7,-1,fair(3,'terrace'))
        const grain=strip(-6,-8,9,-5,6,5.8,1,'yard')
        join(tail(row),head(barn),4.3,1.2)
        join(left(barn,.42),tail(court),3.8,1.24)
        join(head(court),right(tea,.39),3.6,-.86)
        join(tail(tea),head(gate),3.15,-1.22)
        join(right(gate,.58),left(grain,.58),3.7,.88)
        join(tail(grain),tail(barn),3.45,-1.4)
        if(high)join(head(tea),left(row,.21),3.2,.84)
        else join(left(row,.62),right(court,.49),3.8,-1.3)
        if(wide)join(head(grain),left(court,.27),2.6,.82)
        break
      }
      // 田埂从水车脚折向窑院，晒谷台斜跨两级，尽端茶祠在背坡上。
      // 由谷仓转上山或由窑边走小阶，沿途可回望下田。
      const kilnSide=approach%2===1
      const tow=strip(-22,10,-5+step,21,0,5.85,1,'lane')
      const kiln=strip(5,21,21,10+step,1.5,6.4,1,'yard')
      const lower=strip(6,7,-9,1+step,3,8.25,1,fair(2,'terrace'))
      const grain=strip(-20,0,-15,-18,4.5,6.95,-1,fair(0,'yard'))
      const upper=strip(21,1,15,-16+step,6,5.6,1,fair(3,'terrace'))
      const shrine=strip(-6,-21,8,-17+step,7.5,6.3,-1,fair(1,'lane'))
      join(tail(tow),head(kiln),4.1,-1)
      join(left(kiln,.37),head(lower),3.9,-.84)
      join(tail(lower),right(grain,.26),3.6,.91)
      join(tail(grain),head(shrine),3.3,-1.34)
      join(tail(upper),tail(shrine),3.1,-.81)
      if(kilnSide||high)join(tail(kiln),head(upper),3.2,1.31)
      if(!kilnSide||wide)join(right(lower,.16),left(upper,.29),3.55,1.46)
      if(high)join(head(tow),head(grain),2.8,-.95)
      else join(left(tow,.52),left(lower,.57),2.85,-1.21)
      break
    }
    case 'L15': { // 方山顶保留完整内院，市街绕中庭。崖下一座关台，两条高差路线各自回山。
      const cutOff=vary(2)
      if(skeleton==='山顶中轴'){
        // 关前卸车，两次上折抵达山顶。顶街是贯通的双面长巷，后市横封巷口。
        const neck=strip(-18,21,9+cutOff,19,0,6.8,1,'yard')
        const ramp=strip(20,14,18,-6,3.6,6.5,-1,'terrace')
        const gate=strip(0,10,-3,-9,7.5,7.7,2)
        const peak=strip(-21,-18,16,-21,9,8.4,-1,'plaza')
        const cut=strip(-20,-8,-14,10,5.1,5.8,1,'catwalk')
        join(tail(neck),head(ramp),4.3,-1.3)
        join(left(ramp,.26),head(gate),4,-2.2)
        join(tail(gate),right(peak,.5),3.8,.78)
        join(head(peak),head(cut),3.3,1.5)
        join(tail(cut),left(neck,.21),3.5,1.26)
        if(wide)join(tail(ramp),tail(peak),3.2,-1.55)
        break
      }
      if(skeleton==='错峰吊桥'){
        // 一低一高两座方山，以斜向吊桥相通。矿市在山脚，北坡是独立关门。
        const west=strip(-21,13,-15,-18,6.3,7.8,-1,'terrace')
        const east=strip(14,-20,20,-3,9,7,-1,'terrace')
        const lift=strip(22,4,15,10,4.2,5.3,-1,'landing')
        const market=strip(-12,22,14,16,0,8.2,1,'plaza')
        const guard=strip(-6,-20,5,-14,3,6.3,-1,'landing')
        crossing(right(west,.55),right(east,.71),4.1,3.3,true)
        join(head(west),head(market),3.85,.94)
        join(tail(market),tail(lift),3.4,1.27)
        join(head(lift),tail(east),3.3,.9)
        join(tail(west),head(guard),3.6,-1.1)
        if(high)join(tail(guard),head(east),3.2,1)
        break
      }
      if(skeleton==='角堡盘关'){
        // 从山角关堡绕到上层，先南后北攀升。山顶街偏到西北，东侧贴壁开采。
        const gate=strip(1,20,22,12,0,7.1,1,'street')
        const low=strip(-21,9,-8,20,2.4,6.3,1,'landing')
        const wall=strip(-22,-21,-20,0,5.4,6.6,1,'terrace')
        const fort=strip(-11,-16,14,-21,9,7.7,-1,'plaza')
        const shaft=strip(21,-12,14,6,4.5,6.4,-1,'pit')
        const court=strip(-9,-4,4,4,9,6.6,2,'yard')
        join(head(gate),tail(low),3.8,-1.3)
        join(head(low),tail(wall),3.75,.94)
        join(head(wall),head(fort),3.5,-.96)
        join(right(fort,.22),head(court),4.5,1.2)
        join(tail(court),right(shaft,.66),3,1.33)
        join(head(shaft),tail(fort),3.45,-1.63)
        if(high)join(tail(gate),tail(shaft),3.4,1.21)
        else join(right(court,.31),left(wall,.54),3.5,.7)
        break
      }
      if(skeleton==='山腹十字'){
        // 上部马蹄矿街，山腰斜十字分别接前关、矿井和山侧弃土场。
        const upper=strip(-22,-14,7,-20,9,7,-1,'terrace')
        const mill=strip(16,-14,22,13,7.2,6.5,-1,'yard')
        const pass=strip(-9,6,7,-3,4.5,8.4,-1,'plaza')
        const guard=strip(-3,22,16,20,0,6.8,1,'street')
        const dump=strip(-21,-3,-17,19,1.8,5.9,1,'pit')
        join(tail(upper),head(mill),4,-1.5)
        join(right(mill,.41),tail(pass),3.7,-1.46)
        join(left(pass,.44),right(upper,.35),4.1,.75)
        join(right(pass,.38),head(guard),4,1.5)
        join(head(pass),left(dump,.53),3.5,.85)
        if(high)join(tail(dump),left(guard,.19),3.1,1.6)
        else join(tail(mill),tail(guard),3.1,-1.25)
        break
      }
      if(branch){
        const rear=strip(-14,-20,17,-16,9,7.9,-1,fair(3,'yard'))
        const wing=strip(-22,-13,-19,11,9,6.6,1,'terrace')
        const crossCourt=market!==2
        const court=strip(-9,crossCourt?-6:4,9+cutOff,crossCourt?4:-5,9,8.7,2,fair(2,'yard'))
        const lower=strip(21,-6,18,16,4.5,6.5,-1,fair(1,'street'))
        const gate=strip(-16,20,10,20,0,6.9,1,'landing')
        join(head(rear),head(wing),4.3,-1.25)
        join(left(wing,crossCourt?.31:.68),head(court),4.5,1.1)
        join(left(court,crossCourt?.37:.72),right(rear,.58),4.6,1.42)
        join(tail(court),right(lower,crossCourt?.51:.21),3.6,.99)
        join(tail(lower),tail(gate),3.85,-1.13)
        if(wide)join(tail(rear),head(lower),3.2,-1.5)
        if(high)join(tail(wing),head(gate),3.45,-1.43)
        else join(right(court,.58),left(gate,.59),3.2,1.55)
        break
      }
      const square=strip(-13,-14,14,-14,9,8.8,-1,fair(0))
      const west=strip(-18,-7,-17,10+cutOff,9,6.3,1,fair(1))
      const east=strip(18,-7,17,11,9,6.8,-1,fair(2))
      const hall=strip(-9,7,9,8,9,6.6,-1,'yard')
      const guard=strip(-14,22,12,22,0,6.3,1,'landing')
      join(head(square),head(west),5.15,.75)
      join(tail(square),head(east),5.15,-.66)
      join(left(west,.72),head(hall),4.8)
      join(tail(hall),right(east,.77),4.6)
      if(high)join(right(square,.38+vary(.2)),left(hall,.32),4.2,-1.9)
      const ledge=strip(-25,14,-20,19,4.5,4.9,0,'terrace')
      join(tail(west),head(ledge),2.85,-1.1)
      join(tail(ledge),head(guard),3.1,1.32)
      if(wide){
        const stair=strip(24,13,24,22,4.5,5,0,'landing')
        join(tail(east),head(stair),3.6,-1.3)
        join(tail(stair),tail(guard),3.1,.83)
      }else join(tail(east),tail(guard),3.5,-1.34)
      break
    }
    case 'L16': {
      const drift=approach-2
      if(estuary==='locks'){
        // 河阶双埠。上仓和低驳岸隔一段斜阶，两座短桥错开，不再共用三向梯口。
        const ridge=strip(-22,-17,0,-21,4.5,6.5,-1,'yard')
        const upper=strip(-18,-6,-3,-8+drift,2.1,8.4,1,'plaza')
        const lower=strip(6,3,18,15+drift,0,7.2,-1,'quay')
        const west=strip(-21,6,-9,23,0,6.9,1,'quay')
        const warehouse=strip(13,-20,22,-3,2.1,6.5,-1,'street')
        join(right(ridge,.3),left(upper,.25),3.4,.93)
        join(head(upper),head(west),4.1,-1.23)
        join(tail(upper),head(lower),4,-2)
        crossing(tail(west),right(lower,.62),3.65,3,high)
        join(tail(lower),tail(warehouse),3.2,2,true)
        join(head(warehouse),tail(ridge),3.3,1.45)
        if(wide)join(left(upper,.84),right(warehouse,.5),2.8,1.5,true)
        break
      }
      if(estuary==='crossing'){
        // 桥市横在两岸之间，北支桥直达粮场，南面留通船的开口。
        const west=strip(-21,-15,-16,11,1.5,7.3,1,'street')
        const east=strip(16,-10,21,14,1.5,6.7,-1,'quay')
        const market=strip(-7,drift,7,3-drift,1.5,8,0,'plaza')
        const quay=strip(-11,21,10,18,0,6.4,1,'quay')
        const store=strip(-10,-20,11,-19,3.6,7,-1,'yard')
        join(left(west,.58),head(market),4.45,-.9,true)
        join(tail(market),right(east,.56),3.45,1,true)
        crossing(left(market,.5),right(store,.5),3.5,1.6,true)
        join(tail(store),head(east),3.4,-1.3)
        join(tail(west),head(quay),3.2,1.3)
        join(tail(quay),tail(east),4,-1.35)
        if(high)join(head(west),head(store),3.6,-1.12)
        break
      }
      if(estuary==='cove'){
        // 单岸长埠向湾内折回，石仓背山，前端仅以窄桥通往对岸驿馆。
        const dock=strip(-21,-13,-12+drift,15,0,8.2,1,'quay')
        const headland=strip(-4+drift,21,15,18,1.5,6.6,1,'plaza')
        const inn=strip(21,7,16,-12,3,6.8,1,'street')
        const upper=strip(9,-21,-12,-20,3,7,1,'yard')
        const finger=strip(-9,-6,4,3+drift,0,5.3,0,'boardwalk')
        join(tail(dock),head(headland),4.3,1.6)
        join(tail(headland),head(inn),3.35,1.52)
        join(tail(inn),head(upper),3.6,-1.36)
        join(tail(upper),head(dock),3.2,1.63)
        join(left(dock,.32),head(finger),3.4,.5,true)
        crossing(tail(finger),left(inn,.31),3.1,1.9,wide)
        if(high)join(left(upper,.43),left(finger,.62),3,-2.3)
        break
      }
      // 将汇口推向上游，主街沿东汊拐到外滩。西汊只设驿路和一座过水桥。
      const fork=strip(-12,-6,-2,-5,1.2,8.8,0,'plaza')
      const west=strip(-23,-21,-17,-11,3,6.2,2,'quay')
      const east=strip(5,-12,22,-19,3,7.2,2,'quay')
      const tailway=strip(-8,5,-13,24,0,6.7,2,'quay')
      const court=strip(8,1,18,20,1.2,8.1,-1,'yard')
      join(tail(west),head(fork),4.2,1.26)
      join(tail(fork),head(east),4.3,-1.2)
      join(right(fork,.48),head(tailway),4.2,-.7)
      join(right(east,wide?.32:.75),head(court),3.4,.85)
      crossing(tail(court),left(tailway,.72),3.6,-2.4,high)
      if(wide)join(left(west,.26),left(east,.23),2.9,-3.3,true)
      if(market===2)join(right(court,.38),left(tailway,.19),2.85,1.75,true)
      break
    }
    default:throw Error('缺少聚落街道 '+form)
  }

  // 同一主街在下一轮扩村时，择一段长街错台。前后两排房子各有坡向、地坪和街墙，
  // 原有岔口按里程接回相应半街。无净空时改试另一段，绝不拆掉原有通路。
  if(split){
    const spans=nodes.filter(n=>n.span>=23&&n.s.kind!=='plaza'&&n.walls.length)
    if(!spans.length)spans.push(...nodes.filter(n=>n.span>=20.5&&n.walls.length))
    if(spans.length){
      const old=spans[roll(spans.length)]!,index=nodes.indexOf(old)
      const pivot=.5+vary(.06),gap=3/old.span,step=(roll(2)?1:-1)*(2.8+roll(24)/10)
      const h=old.p.y/rise
      const up=h<1.8||basin!==null?1:-1
      const y=h+up*(1.2+roll(4)*.3)
      const walls=old.walls.length===2?2:old.walls[0]!
      const local=(p:V2):[number,number]=>{
        const u=orient(p,-yaw),z=u.z/sz
        return [(u.x*flip-z*skew)/sx,z]
      }
      const kind=old.s.kind==='plaza'?'lane':old.s.kind
      const a=strip(...local(old.point(0)),...local(old.point(pivot-gap,step)),h,
        Math.min(old.width,7.2),walls,old.s.kind)
      const b=strip(...local(old.point(pivot+gap,step*.32)),...local(old.point(1)),y,
        Math.min(old.width,6.6),walls,kind)
      nodes.splice(nodes.length-2,1)
      a.s.id=old.s.id;nodes[index]=a;b.s.id=id+'.s.'+(nodes.length-1)
      function port(p:Port){
        if(p.v!==old)return p
        const along=dot(old.dir,p.out)
        if(along>.9)return tail(b)
        if(along<-.9)return head(a)
        const f=dot(diff(p.at,old.point(0)),old.dir)/old.span
        const side=dot(p.out,old.normal)>0?1:-1
        return f<pivot?flank(a,Math.min(.8,f/(pivot-gap)),side):flank(b,Math.max(.2,(f-pivot-gap)/(1-pivot-gap)),side)
      }
      for(const hop of hops){hop.a=port(hop.a);hop.b=port(hop.b)}
      join(tail(a),head(b),3.5,step*.23,kind==='quay'||kind==='boardwalk')
    }
  }

  const centres=nodes.map(n=>n.p),first=nodes[0]!
  // 变体的凸岸不能盖住下一片的通行边。
  for(const [i,v] of nodes.entries()){
    if(v.s.outline.some(p=>Math.max(Math.abs(p.x),Math.abs(p.z))>31.95)||
       nodes.slice(0,i).some(u=>overlap(v.s.outline,u.s.outline)))return undefined
  }
  const bands=[...new Set([0,...centres.map(p=>p.y)])]
  const layers=bands.slice().sort((a,b)=>a-b),low=Math.min(...bands,basin??Infinity)
  const terrain:SettlementTerrain={centres,basin,phase,form,material:land.ground,yaw,flip,openSky:true,exits:[],
    ...relief(land,yaw,flip,stream(key,'rim'))}
  if(form==='L16'&&estuary!=='fork'){
    const delta=approach-2
    const courses: [number,number][][]=estuary==='locks'?
      [[[2,-45],[5,-17],[1,-4],[-3,8],[2,20],[5,44]],[[-3,8],[-18,1],[-44,-3]]]:
      estuary==='crossing'?
      [[[-38,-10],[-14,-12],[0,-9],[3,delta],[0,11],[9,23],[18,46]],[[0,-9],[14,-15],[38,-19]]]:
      [[[0,-10],[7,-4],[6,5+delta],[-3,11],[-15,21],[-33,42]],[[7,-4],[21,-17],[43,-18]]]
    terrain.channels=courses.map(line=>line.map(([x,z])=>project(x,z)))
  }
  if(waterways)terrain.channels=waterways.map(line=>line.map(([x,z])=>project(x,z)))
  else if(form==='L10'){
    // 与街道共用投影和弯向，不再让固定水槽穿过市场。由中央栈街两侧
    // 分出一宽一窄的汊道，在编网埠上游合流。末两点决定远岸出水方向。
    const flow=stream(key,'inlet'),delta=flow(9)-4
    const channel=(points:[number,number][])=>points.map(([x,z])=>project(x,z))
    terrain.channels=branch?[
      channel([[-11+delta,-46],[-5,-23],[4,-10],[12,0],[8,10],[-2,24],[delta-12,45]]),
      channel([[4,-10],[-7,-11],[-13,-2],[-8,9],[-2,24]]),
      channel([[-46,delta+11],[-24,9],[-8,9]]),
      channel([[12,0],[26,-6],[45,-9+delta]])
    ]:[
      channel([[-18+delta,-44],[-11,-18],[-8,-7],[-10,5],[-5,14],[3,22],[11+delta,44]]),
      channel([[-11,-18],[2,-15],[11,-7],[12,7],[7,15],[3,22]]),
      channel([[-10,5],[-23,10],[-46,12+delta]]),
      channel([[12,7],[24,12],[45,19-delta]])
    ]
  }
  for(const {p,s,normal:n,walls} of nodes){
    s.layer=layers.indexOf(p.y)
    const drop=p.y-low+(basin===null?3.6:.72)
    const ring=s.outline
    s.edge=ring.map((a,i)=>{
      const b=ring[(i+1)%ring.length]!,mid=lerp2(a,b,.5)
      // 屋墙和岸壁有自己的收口。只在没有门面的长外缘放挡土石，栈道留水下空隙。
      if(s.kind==='boardwalk'||s.kind==='tree_deck'||walls.some(k=>dot(diff(mid,p),n)*k>0))return {kind:'open'}
      if(basin!==null)return {kind:'water',drop}
      if(form==='L09'||form==='L11'||planar(a,b)<3)return {kind:'skirt',style:land.skirt,drop}
      return {kind:'retain',style:'retainAshlar',drop}
    })
  }
  const layout:District['layout']={id,origin:{...block.center},terrain,bands,surfaces:nodes.map(n=>n.s),connections:[],lots:[],
    gates:[],views:[],backdrop:[],framing:[],spawn:{at:first.p,surface:first.s.id,facing:yaw}}
  const d:District={nodes,layout,edges:[],reservations:[],lanes:[],ground:settlementField(centres,basin,phase,form)}
  for(const n of nodes)d.reservations.push({a:n.point(0),b:n.point(1),r:Math.min(1.05,n.width*.13)})
  for(const [i,hop] of hops.entries()){
    const c=rerouteHop(id+'.c.'+i,hop,d)
    if(!c)return undefined
    d.lanes.push(lane(c,layout.origin))
    d.edges.push([nodes.indexOf(hop.a.v),nodes.indexOf(hop.b.v)])
    layout.connections.push(c);reserve(d,c)
  }
  return d
}

// 城邦特色开间与通用构件混排。窄面只上一开间，宽面并置两个不同开间。
const localBays:Record<string,string[]>={
  alden:['SunArch','MillLoft','Colonnade','RoseDoor'],
  ashport:['TarWharf','IronLantern','NetLoft','CustomsArch'],
  velk:['RedTimber','CopperPipe','IceWindow','WindDoor'],
  kalmor:['BasaltBay','GlassKiln','IronArcade','SmokeDoor'],
  sylvane:['CarvedRail','HangHouse','RootDoor','LeafScreen'],
  blackwell:['SlateBay','GasLamp','BookFront','VelvetDoor'],
  mornhall:['StoneWindow','CageGate','OreFront','BellArch'],
  yoimi:['Koshi','Noren','BrickWestern','Engawa']
}
const infills=['arch.cornerBuilding.chamfer.s9','arch.cornerBuilding.round.s9','arch.cornerBuilding.acuteWedge.s9',
  'arch.cornerBuilding.turret.s9','arch.backyardWorkshop.shedYard.s8','arch.backyardWorkshop.courtWallL.s8',
  'arch.backyardWorkshop.courtWallU.s8','arch.backyardWorkshop.gateYard.s8']

// 把屋基、岸线和通路投到同一条街沿。裁剪时计入整个扫掠半径，
// 两个交叉口之间只剩一小段的地方可以放窄铺，但不能把两段标成一面街墙。
type Front={v:Street;start:V3;dir:V2;out:V2;span:number;priority:number}
type Slice={lo:number;hi:number}
function plots(d:District,front:Front,depth:number,lots:Lot[]){
  const {v,start,dir,out,span}=front
  let free:Slice[]=[{lo:.44,hi:span-.44}]
  function exclude(a:number,b:number){
    if(b<0||a>span||a>b)return
    const next:Slice[]=[]
    for(const {lo,hi} of free){
      if(a>=hi||b<=lo)next.push({lo,hi})
      else{
        if(a-lo>=4)next.push({lo,hi:a})
        if(hi-b>=4)next.push({lo:b,hi})
      }
    }
    free=next
  }
  for(const axis of ['x','z'] as const){
    const x=start[axis],dx=dir[axis],z=x+out[axis]*depth
    const L=-31.82-Math.min(x,z),H=31.82-Math.max(x,z)
    if(Math.abs(dx)<1e-8){if(L>0||H<0)return []}
    else{
      exclude(-Infinity,Math.min(L/dx,H/dx))
      exclude(Math.max(L/dx,H/dx),Infinity)
    }
  }
  // 仅截取投影与进深相交的部分。长路、斜街都不能用整条包围盒占掉街面。
  function blocked(points:Ring,pad:number){
    let min=Infinity,max=-Infinity
    const a=-pad,b=depth+pad
    const prev=diff(points.at(-1)!,start)
    let x=dot(prev,dir),z=dot(prev,out)
    for(const p of points){
      const vec=diff(p,start),u=dot(vec,dir),t=dot(vec,out)
      if(t>=a&&t<=b){min=Math.min(min,u);max=Math.max(max,u)}
      if((z<a&&t>=a)||(z>a&&t<=a)){
        const s=x+(u-x)*(a-z)/(t-z);min=Math.min(min,s);max=Math.max(max,s)
      }
      if((z<b&&t>=b)||(z>b&&t<=b)){
        const s=x+(u-x)*(b-z)/(t-z);min=Math.min(min,s);max=Math.max(max,s)
      }
      x=u;z=t
    }
    exclude(min-pad,max+pad)
  }
  for(const n of d.nodes)if(n!==v)blocked(n.s.outline,.28)
  for(const l of lots)blocked(l.footprint,.42)
  for(const {a,b,r} of d.reservations)blocked([a,b],r)
  return free.filter(i=>i.hi-i.lo>=4).sort((a,b)=>(b.hi-b.lo)-(a.hi-a.lo))
}

function makeLots(d:District,seed:string,desired:number,culture:string,scale:string,innerStreet:boolean){
  const roll=stream(seed,'parcel'),facade=stream(seed,'facade'),{layout:l}=d
  const fronts:Front[]=[]
  for(const v of d.nodes){
    if(v.s.kind==='landing'&&v.span<10||v.span<6)continue
    for(const side of [-1,1] as const){
      const planned=v.walls.includes(side)
      const priority=(planned?100:0)+Math.min(30,v.span)+roll(8)+(v.s.kind==='plaza'?5:0)
      // 两侧屋檐向宽坪回收。阶头、联络道和门到街芯的过道仍按原扫宽留出。
      const inset=Math.min(.88,.16+Math.max(0,v.width-6.2)*.29)
      const at=v.point(0,side*(v.width*.5-inset))
      fronts.push({v,start:at,dir:v.dir,out:scaleBy(v.normal,side),span:v.span,priority})
    }
    // 尾街可形成挡景山墙。横向路口仍由已登记的扫掠线留空。
    if(v.width>=6.2)for(const {out,at} of [head(v),tail(v)]){
      const start={...add(at,v.normal,-v.width/2),y:at.y}
      fronts.push({v,start,dir:v.normal,out,span:v.width,priority:roll(4)})
    }
  }
  fronts.sort((a,b)=>b.priority-a.priority)
  const roofs:Record<string,string[]>={
    yoimi:['irimoya','hip','gable'],kalmor:['flatTerrace','sawtooth','shed'],
    mornhall:['gable','flatTerrace','shed'],ashport:['mansard','hip','gable'],
    velk:['gable','hip','mansard'],sylvane:['hip','shed','gable']
  }
  const regional=roofs[culture]??['gable','hip','shed','mansard']
  function house(front:Front,x:number,width:number,depth:number,index:number,stories:number):Lot{
    const {v,start,dir,out}=front,normal=scaleBy(out,-1),yaw=Math.atan2(normal.x,normal.z)
    const threshold={...add(start,dir,x),y:v.p.y}
    const axis=unit(yaw+Math.PI/2)
    const point=(u:number,z:number)=>add(add(threshold,axis,u),normal,z)
    const h=width*.5
    const footprint=[point(-h,-depth),point(h,-depth),point(h,0),point(-h,0)]
    const outside={...point(0,1.18),y:v.p.y}
    const base=Math.min(...footprint.map(q=>d.ground[cell(q)]!))
    const roof=regional[facade(regional.length)]!
    const bay=['shopfront','balcony','loggia','arcade','jetty','bayWindow','window2'][facade(7)]
    const store='arch.facadeBay.'+bay+'.w'+(width<6?'45':'6')
    const local=localBays[culture],special=local?'arch.facadeBayRegional.'+culture+local[facade(local.length)]+'.w45':store
    const bays=width>=6.4&&local?(facade(2)?[store,special]:[special,store]):[facade(3)?special:store]
    const owner=l.id+'.infill.'+index
    return {owner,footprint,base:{y:v.p.y,plinth:round(Math.max(.32,v.p.y-base+.36))},
      yaw,stories,roof:'arch.roofModule.'+roof+'.w'+(width<7?6:9),facade:{edge:2,bays},hookId:owner,
      door:{threshold,outside,facing:yaw,surface:v.s.id,room:''}}
  }
  // 大开间优先，每个街段独立选进深。遇到狭窄的坡间街就整段缩进，
  // 不零散删房。只有间距、标高与朝向都连续的三间以上才记街墙。
  let best:Lot[]=[]
  for(const pass of [0,1,2,3]){
    const lots:Lot[]=[]
    let walls=0
    const dense=pass>0
    const order=pass<2?fronts.slice():fronts.map(f=>({f,key:f.priority+roll(23)})).sort((a,b)=>b.key-a.key).map(t=>t.f)
    // 第一段落成后，下一面街墙优先转向另一个院子。候补顺序只调一次，
    // 窄巷回填仍按原顺序，无法转向时保留连续门面。
    let first:Front|undefined
    for(let j=0;j<order.length;j++){
      if(lots.length>=desired&&walls>=2)break
      if(first&&j<fronts.length){
        const {v,out}=first
        const rank=(g:Front)=>g.priority-54*Math.abs(dot(out,g.out))**3-(g.v===v?24:0)
        const rest=order.slice(j,fronts.length).sort((a,b)=>rank(b)-rank(a))
        order.splice(j,rest.length,...rest)
        first=undefined
      }
      const f=order[j]!
      if(j>=fronts.length&&walls<2)break
      const depth=pass===0?5.95:pass===1?5.1:pass===2?4.55:4.1
      const options=plots(d,f,depth,lots)
      if(!options.length)continue
      const extra=!dense?plots(d,f,10,lots):[]
      const medium=!dense?plots(d,f,8,lots):[]
      const fits=(slices:Slice[],x:number,w:number)=>slices.some(i=>i.lo<=x-w/2&&i.hi>=x+w/2)
      for(const {lo,hi} of options){
        const space=hi-lo
        const normalGap=dense?.3+roll(18)*.01:.56+roll(32)*.01
        const gap=innerStreet&&space>=12.6?Math.min(normalGap,(space-12)/2):normalGap
        const capacity=Math.floor((space+gap)/(4+gap))
        const typical=Math.round((space+gap)/(4.95+roll(121)/100+gap))
        // 内街末段若还容得下完整的三开间，沿街补齐，避免把可连成片的铺子截成孤户。
        const remaining=desired-lots.length
        const fill=innerStreet&&remaining>0&&capacity>=3?Math.max(3,remaining):remaining
        const cap=!dense&&f.span>23?4:capacity
        const count=Math.min(capacity,cap,dense?capacity:Math.max(typical,Math.min(3,capacity)),
          fill,24-lots.length)
        if(count<=0)continue
        if(walls<2&&count<3){
          // 先保住完整街墙，余下的转角窄铺待回填时再按已建屋基裁一次。
          if(j<fronts.length&&!order.includes(f,fronts.length))order.push(f)
          continue
        }
        const covered=Math.min(space,count*(dense?5.1:6.4)+(count-1)*gap)
        const spare=covered-count*4-gap*(count-1)
        const parts=Array.from({length:count},()=>.8+roll(41)*.01)
        const total=parts.reduce((sum,n)=>sum+n,0)
        let x=lo+(space-covered)*(.2+roll(61)*.01)
        const row:Lot[]=[]
        const height=scale==='camp'?1:1+facade(scale==='small_city'?3:2)
        const peak=facade(count)
        for(const [k,portion] of parts.entries()){
          const w=4+spare*portion/total,center=x+w/2
          const size=fits(extra,center,w)&&roll(5)===0?10:fits(medium,center,w)&&roll(2)?8:depth
          const stories=count>=3&&k===peak?(height===3?2:height+1):
            Math.min(3,Math.max(1,height+(facade(3)===0?k%2?1:-1:0)))
          const lot=house(f,center,w,size,lots.length+row.length,stories)
          const p=lot.door!.outside
          if(!pointInRing(p,f.v.s.outline)||boundaryDistance(p,f.v.s.outline)<.48)break
          if(row.at(-1)?.roof.split('.')[2]===lot.roof.split('.')[2]){
            const choices=regional.filter(r=>r!==lot.roof.split('.')[2])
            lot.roof='arch.roofModule.'+choices[facade(choices.length)]+'.w'+(w<7?6:9)
          }
          row.push(lot)
          x+=w+gap
        }
        if(row.length<count)continue
        if(row.length>=3){
          if(!walls)first=f
          const wall=l.id+'.front.'+j+'.'+walls++
          for(const lot of row)lot.streetWall=wall
        }
        lots.push(...row)
      }
    }
    if(walls>=2&&lots.length>best.length)best=lots
    if(best.length>=14)break
  }
  return best
}

// 街角楼只落在端头，窄联排按实际开间选型。岸边挑楼、崖边吊脚屋和小院分别装配。
function infill(lot:Lot,form:string,scale:string,seed:string){
  const random=stream(seed,lot.owner)
  const width=planar(lot.footprint[2]!,lot.footprint[3]!)
  if(scale==='camp'&&lot.stories===1&&random(3)!==0)
    return random(2)?'arch.backyardWorkshop.shedYard.s8':'arch.backyardWorkshop.gateYard.s8'
  if(random(4)===0){
    if(['L02','L03','L08','L10','L12','L16'].includes(form))return 'arch.overhangHouse.bridgeHouse.w6'
    if(['L01','L06','L07','L13','L15'].includes(form))return 'arch.overhangHouse.cantileverCliff.w6'
    return 'arch.overhangHouse.jettied.w6'
  }
  // 单层铺面也保留有屋顶的挑楼、门院及围墙，不让连续低屋都成为同一个敞棚。
  if(lot.streetWall&&lot.stories===1&&['L03','L04','L07','L16'].includes(form))
    return random(4)===0?'arch.overhangHouse.jettied.w6':infills[4+random(4)]!
  if(lot.streetWall&&lot.stories===1&&random(3)!==0)
    return form==='L09'?'arch.backyardWorkshop.courtWallL.s8':'arch.backyardWorkshop.shedYard.s8'
  if(lot.streetWall)return 'arch.rowhouseNarrow.s'+Math.max(2,lot.stories)+'.w'+Math.min(6,Math.round(width))
  const yard=lot.stories===1||form==='L09'
  return infills[(yard?4:0)+random(4)]!
}

// 以实际相邻屋基为准。转角两端、对街窄巷即使分属不同 streetWall 也会同时入镜。
// 窄联排在画面端按开间重定宽度，因此整族视为同款。只替换无门牌的完整模型。
function varyNeighbors(lots:Lot[],seed:string){
  // 四种院墙背后的木棚、烟囱和瓶架是同一幢主体，也按一族排除。
  const family=(id:string)=>id.startsWith('arch.rowhouseNarrow.')?'row':
    id.startsWith('arch.backyardWorkshop.')?'yard':id
  const done:Lot[]=[]
  for(const lot of lots){
    const current=lot.facade.bays[0]
    if(lot.door||lot.service||!current?.startsWith('arch.'))continue
    const used=new Set<string>()
    for(const o of done){
      const close=lot.streetWall&&lot.streetWall===o.streetWall?5.6:3.6
      if(Math.abs(o.base.y-lot.base.y)>3.3)continue
      if(o.footprint.some(p=>boundaryDistance(p,lot.footprint)<close)||
        lot.footprint.some(p=>boundaryDistance(p,o.footprint)<close))used.add(family(o.facade.bays[0]!))
    }
    if(used.has(family(current))){
      const index=code(seed+'/'+lot.owner)%4
      const corners=[0,1,2,3].map(i=>infills[(index+i)%4]!)
      const low=[infills[4+index]!,'arch.rowhouseNarrow.s2.w5']
      const projecting=['arch.overhangHouse.jettied.w6','arch.overhangHouse.bridgeHouse.w6','arch.overhangHouse.cantileverCliff.w6']
      const options=lot.stories===1?[...low,...projecting,...corners]:[...corners,...projecting,...low]
      const other=options.find(id=>!used.has(family(id)))
      if(other)lot.facade.bays=[other]
    }
    done.push(lot)
  }
}

// 仅向外拓出被屋基和路口占用的局部地块，保留河湾、凹岸和采坑的折线。
function parcelBoundary(d:District){
  const {terrain,lots}=d.layout
  const rim=terrain.boundary
  const edges=[...d.nodes.map(n=>n.s.outline),...lots.map(l=>l.footprint)]
  const extra=edges.filter(r=>r.some(p=>!pointInRing(p,rim)))
  if(!extra.length)return rim
  // 水上独立栈指也需要一条至岸线的投影，在桥面以下仍保留水槽。
  const pieces=extra.map(r=>{
    const centre=r.reduce((p,q)=>add(p,q,1/r.length),{x:0,z:0})
    const foot=rim.reduce((near,a,k)=>{
      const b=closestOnSegment(centre,a,rim[(k+1)%rim.length]!)
      return planar(centre,near)<planar(centre,b)?near:b
    },rim[0]!)
    return pointInRing(centre,rim)?r:hull([...r,add(foot,{x:1,z:0},1.15),add(foot,{x:1,z:0},-1.15),
      add(foot,{x:0,z:1},1.15),add(foot,{x:0,z:1},-1.15)])
  })
  const clip=(n:number)=>Math.max(-31.95,Math.min(31.95,n))
  const shape=pieces.map(r=>r.map(({x,z})=>({x:clip(x),z:clip(z)})))
  return unionRings([rim,...shape])[0]??rim
}

// 货场优先吃掉路对面的空坪。用同一套道路扫宽和屋基裁剪取整开间，
// 主路转角或短巷无余地时才把该段的一间非入户铺改成敞院。不占活动门牌。
const works:Record<string,string[]>={
  L01:['street.coveredWagon','street.tradeSet.unloading','street.tradeSet.cartRepair'],
  L02:['street.tradeSet.grainScale','street.tradeSet.drying','street.winch.t2'],
  L03:['street.tradeSet.fishLine','street.tradeSet.fishLine.m','street.signFish'],
  L04:['street.tradeSet.lanternRack','street.tradeSet.stallCanopy','street.tradeSet.lanternRack.m'],
  L05:['street.boiler.t2','arch.forgeFlue','street.tradeSet.slagPile'],
  L06:['street.tradeSet.bookStall','interior.workCluster.paperBench','street.tradeSet.bookStall.m'],
  L07:['street.tradeSet.cartRepair','street.cart','street.winch.t2'],
  L08:['street.rowboat','street.tradeSet.drying.m','street.tradeSet.drying'],
  L09:['interior.workCluster.mortarBench','street.signHerb','street.flowerBox'],
  L10:['street.tradeSet.ropeCoil','street.tradeSet.ropeCoil.m'],
  L11:['street.boiler.t2','street.pipes.t2','street.tradeSet.cornerClutter'],
  L12:['street.anchor','street.winch.t2','street.quayBitts'],
  L13:['street.winch.t2','street.oreCart','street.tradeSet.oreCart'],
  L14:['street.tradeSet.grainScale.m','street.tradeSet.grainScale','street.drawWell'],
  L15:['street.guildBoard','street.noticeBoard','street.tradeSet.slagPile.m'],
  L16:['street.tradeSet.unloading.m','street.tradeSet.grainScale.m','street.coveredWagon']
}
function workCourts(d:District,seed:string){
  const {layout:l}=d,form=l.terrain.form,list=works[form]
  if(!list)return
  const pick=stream(seed,'workCourt')
  const priorities:Record<string,SurfaceKind[]>={
    L01:['yard','street','plaza'],L02:['quay','yard','boardwalk'],L03:['plaza','quay','street'],
    L04:['terrace','plaza','street'],L05:['pit','terrace','yard'],L06:['terrace','street','lane'],
    L07:['street','plaza','yard'],L08:['boardwalk','quay','yard'],L09:['yard','tree_deck','terrace'],
    L10:['boardwalk','plaza','quay'],L11:['street','lane','plaza'],L12:['quay','terrace','street'],
    L13:['plaza','pit','yard'],L14:['terrace','yard','plaza'],L15:['plaza','yard','street'],
    L16:['plaza','boardwalk','quay']
  }
  const sequence=priorities[form]??['plaza','street','yard']
  const order=d.nodes.filter(v=>v.span>=9&&!['landing','catwalk'].includes(v.s.kind))
    .map(v=>{
      const rank=sequence.indexOf(v.s.kind)
      const lined=l.lots.filter(o=>o.footprint.some(p=>boundaryDistance(p,v.s.outline)<1)).length
      return {v,score:(rank<0?0:12-rank*3)+Math.min(8,v.width)+pick(7)-Math.max(0,lined-3)*2}
    }).sort((a,b)=>b.score-a.score)
  let index=0
  for(const {v} of order){
    if(index>=list.length)break
    const turn=pick(2)?1:-1
    const choices=[]
    if(l.lots.length<24)for(const side of [turn,-turn]){
      const inset=Math.min(.94,Math.max(.12,(v.width-5.8)*.4))
      const out=scaleBy(v.normal,side),start=v.point(0,side*(v.width*.5-inset))
      const front={v,out,start,span:v.span,dir:v.dir,priority:0}
      for(const depth of [5.6,4.4,3.25,2.56]){
        const ranges=plots(d,front,depth,l.lots)
        for(const {lo,hi} of ranges){
          const w=Math.min(6.25+pick(18)*.1,hi-lo)
          const x=Math.max(lo+w/2,Math.min(hi-w/2,v.span*(.36+pick(27)*.01)))
          const at=add(start,v.dir,x),yaw=Math.atan2(-out.x,-out.z)
          const sideAxis=unit(yaw+Math.PI/2)
          const corners=(offset:number)=>add(at,sideAxis,offset*w/2)
          const footprint=[add(corners(-1),out,depth),add(corners(1),out,depth),corners(1),corners(-1)]
          const y=v.p.y,min=Math.min(...footprint.map(p=>d.ground[cell(p)]!))
          const score=w+depth*.58-Math.abs(x-v.span*.5)*.09+pick(120)*.01
          choices.push({footprint,yaw,base:{y,plinth:round(Math.max(.32,y-min+.36))},score})
        }
        if(ranges.length)break
      }
    }
    const chosen=choices.sort((a,b)=>b.score-a.score)[0]
    if(!chosen){
      const lot=l.lots.find(o=>!o.door&&!o.service&&o.base.y===v.p.y&&
        boundaryDistance(o.footprint[o.facade.edge]!,v.s.outline)<1)
      if(!lot)continue
      lot.facade.bays=[list[index++]!]
      lot.service=true
      lot.stories=1
      continue
    }
    const owner=l.id+'.infill.court.'+index
    const {footprint,yaw,base}=chosen
    l.lots.push({owner,footprint,yaw,base,stories:1,service:true,hookId:owner,
      roof:'arch.roofModule.shed.w6',facade:{edge:2,bays:[list[index++]!]}})
  }
  if(!index){
    const spare=l.lots.find(o=>!o.door&&!o.service&&o.facade.edge===2)
    if(spare){spare.service=true;spare.stories=1;spare.facade.bays=[list[0]!]}
  }
}

function screen(at:V2,angle:number,p:V2){
  const x=p.x-at.x,z=p.z-at.z
  return {across:x*Math.cos(angle)-z*Math.sin(angle),depth:x*Math.sin(angle)+z*Math.cos(angle)}
}

// 顺街找入口。每个候选都从可走台面朝某一端看，并检查前方路口及其后数米的去向。
// 沿岸看栈桥，坡村看上街，崖顶和采坑让出谷底。近侧台阶、栏杆和屋顶不能遮住脚下。
function vistas(d:District,focus:number,side:number,seed:string,program:StreetPrint){
  const {layout:l,nodes}=d
  const form=l.terrain.form
  const bank=['L02','L03','L07','L08','L10','L12','L16'].includes(form)
  const climb=['L01','L04','L05','L11','L14','L15'].includes(form)
  const quarry=form==='L13'
  // 入镇先认路，再挑主景。来路决定看哪侧门面与哪种出口，不能总由最宽的台心胜出。
  const approach=stream(seed,'arrival')
  const varied=!!works[form]
  const hand=approach(2)?1:-1,routeType=approach(3),depth=3.5+approach(4)*.8
  const tight=['porch','kink','slot'].includes(program.shape)
  const axial=['fold','rake','fork'].includes(program.shape)
  const floor=Math.min(...l.bands)
  const turns=l.connections.flatMap(c=>[false,true].map(back=>{
    const end=back?c.to:c.from,goal=back?c.from:c.to
    const t=Math.min(1,6/pathLength(c.centerline))
    return {end,goal,at:along(c.centerline,back?1-t:t),dy:goal.at.y-end.at.y,kind:c.kind}
  }))
  const approaches=[...l.connections.map(c=>({line:c.centerline,r:c.width*.5})),
    ...l.terrain.exits.map(line=>({line,r:2.3}))]
  const rails=approaches.flatMap(({line,r})=>line.slice(1).map((b,k)=>({a:line[k]!,b,r})))
  const blocks=[...l.lots.map(o=>({ring:o.footprint,top:o.base.y+o.stories*3.35+2.6,roof:true})),
    ...nodes.map(n=>({ring:n.s.outline,top:n.p.y,roof:false}))]
  const shoulders=blocks.filter(b=>!b.roof)
  const courts=l.lots.filter(o=>o.service)
  const walls=l.lots.map(o=>{
    const [a,b]=o.footprint.slice(o.facade.edge)
    // 近屋可把无门的前进改作分号。保留门牌、屋界、巷内楼层和所有通行预留。
    const spare=!o.door&&!o.service&&o.facade.edge===2&&o.footprint.length===4&&
      planar(a!,b!)>=4.08&&planar(a!,o.footprint[1]!)>=3.75
    return {p:lerp2(a!,b!,.5),y:o.base.y,yaw:o.yaw,work:o.service?courts.indexOf(o):0,spare}
  })
  // 斜桥的侧壁往往只挡住街边工位。按实际坡度将它切为短段，再从两位工人
  // 和机具向街景眼位检查。跨过街心的前屋会整体让视，不把它误当成永久障碍。
  const abutments=rails.flatMap(({a,b,r})=>{
    if(planar(a,b)<.01)return []
    const out=normal(direction(a,b)),n=Math.max(1,Math.ceil(Math.abs(a.y-b.y)/.66))
    return Array.from({length:n},(_,i)=>{
      const p=lerp2(a,b,i/n),q=lerp2(a,b,(i+1)/n)
      const top=a.y+(b.y-a.y)*(i+(b.y>a.y?1:0))/n+.62
      return {ring:[add(p,out,r),add(q,out,r),add(q,out,-r),add(p,out,-r)],top}
    })
  })
  function visibleWork(at:V3,angle:number,lot:Lot){
    const eye=streetEye(at,angle,-.03),base=lerp2(lot.footprint[2]!,lot.footprint[3]!,.5)
    // 门脸太斜时两手在画面上重叠，最近的交谈对象还会触发整屋让视。
    // 前沿与角色留出一小段装卸空间，斜街则检查门脸两端的实际投影。
    const front=screen(at,angle,base),face=Math.cos(lot.yaw-angle)
    if(face<.58||Math.abs(front.across)<1.89||planar(at,base)<3.42)return false
    const axis=unit(lot.yaw+Math.PI/2),out=unit(lot.yaw)
    const near=blocks.filter((b,i)=>{
      if(!b.roof)return true
      if(l.lots[i]===lot)return false
      const xs=b.ring.map(p=>screen(at,angle,p))
      return xs.every(p=>p.depth<.45)||xs.every(p=>p.across>1.33)||xs.every(p=>p.across< -1.33)
    })
    for(const x of [0,-1.17,1.17]){
      const p={...add(add(base,axis,x),out,x?.41:-.65),y:lot.base.y}
      if(hiddenFromStreet(near,eye,p,1.09)||hiddenFromStreet(abutments,eye,p,.96))return false
    }
    return true
  }
  function score(at:V3,angle:number,entry=false){
    let cost=0
    for(const {ring,top,roof} of blocks){
      if(top<at.y+.5)continue
      let left=Infinity,right=-Infinity,front=Infinity,back=-Infinity
      for(const v of ring){
        const {across,depth}=screen(at,angle,v)
        left=Math.min(left,across);right=Math.max(right,across)
        front=Math.min(front,depth);back=Math.max(back,depth)
      }
      const gap=Math.max(left,-right)
      if(entry&&roof&&back>1&&front<26){
        // 按近景投影宽度与檐口高度扣分，保留路口两侧摊位。
        const h=top-at.y-2.3
        const depth=Math.max(1,front)
        const scale=1/Math.max(.32,1-(depth*.94+h*.342)/streetDistance)
        const eave=(h*.94-depth*.342)*scale
        const span=Math.min(11.4,right*scale)-Math.max(-11.4,left*scale)
        if(span>0&&eave> -7)
          cost+=span*Math.min(1,(7+eave)/7)*Math.min(1,back/4)*(gap<1?.21:.87)
      }
      if(entry&&back<0&&back>-3&&gap<1.7)cost+=(1.7-gap)*(3+back)
      if(back<=0||front>31||top<at.y+.5*Math.max(0,front))continue
      if(gap<1.45)cost+=(1.45-gap)*(roof&&entry?4:26)
      else if(gap<4)cost+=(4-gap)*1.4
    }
    if(entry)for(const {a,b,r} of rails){
      const p=screen(at,angle,a),q=screen(at,angle,b)
      if(Math.max(p.depth,q.depth)<0||Math.min(p.depth,q.depth)>24)continue
      const height=Math.max(a.y-.36*p.depth,b.y-.36*q.depth)+1.1-at.y
      if(height<-.35)continue
      const margin=Math.max(Math.min(p.across,q.across),-Math.max(p.across,q.across))-r
      if(margin<1.35)cost+=(1.35-margin)*8
    }
    let near=0
    for(const w of walls){
      const {depth,across}=screen(at,angle,w.p)
      if(depth>1||depth<-16||Math.abs(across)>12||Math.abs(w.y-at.y)>6)continue
      const facing=Math.cos(w.yaw-angle)
      if(facing<-.15)continue
      if(entry&&facing>.84&&depth> -9&&depth< -4&&Math.abs(across)<7)cost-=3
      near+=(1-Math.abs(facing-.52))*(1.2+Math.max(0,1-Math.abs(depth+5)*.19))
    }
    return cost-Math.min(6,near)*(entry?2.3:1)
  }
  function best(n:Street,at:V3,base:number){
    let angle=base,cost=Infinity
    for(let i=-6;i<=6;i++){
      const a=base+i*.18
      const penalty=score(at,a)+i*i*.24
      if(penalty<cost){angle=a;cost=penalty}
    }
    return {n,at,angle,cost}
  }
  // 山肩在镜头附近即使只抬高半米也会遮住整个下沿。沿近裁面测三点，
  // 顺向额外查一段，给雪坎、碎石和岩层收边留出高度。
  function shoulder(at:V3,angle:number){
    const eye=streetEye(at,angle,-.03)
    let worst=0
    for(const depth of [.71,.87,.97]){
      const p=lerp2(at,eye,depth)
      for(const s of [-1,0,1]){
        const v=add(p,unit(angle+Math.PI/2),s*(1-depth)*8)
        if(Math.max(Math.abs(v.x),Math.abs(v.z))>46)continue
        const h=(d.ground[cell(v)]??0)-at.y
        worst=Math.max(worst,h-depth*(eye.y-at.y)+2.6)
      }
    }
    // 峡谷的岩层、矿坡的崩石和高山积雪伸出地床采样面。让镜头优先停在
    // 内沿，离中心较远时朝下一个台面回望，避免从地表挂件后面起步。
    const ridge=d.layout.terrain.basin===null&&at.y<5.4
    const outside=Math.max(0,Math.hypot(eye.x,eye.z)-(ridge?30:36))
    return Math.min(155,worst*16+outside*(ridge?6.9:1.1))
  }
  const views:{n:Street;at:V3;angle:number;cost:number;work:Lot|undefined}[]=[]
  for(const n of nodes){
    if(n.span<9||['landing','catwalk'].includes(n.s.kind))continue
    const exits=turns.filter(t=>t.end.surface===n.s.id)
    const preferred=bank&&['quay','boardwalk'].includes(n.s.kind)||quarry&&n.s.kind==='pit'||
      climb&&n.p.y<Math.max(...l.bands)-1.5
    // 上仓低埠之间的来路从半山卸货场起步，看得到向下的驳岸与向上的仓阶。
    const exchange=form==='L16'&&n.s.kind==='plaza'&&n.p.y>0&&
      exits.some(e=>e.dy< -1)&&exits.some(e=>e.dy>1)&&n.span>=12
    const baseCost=-(exchange?9:0)+Math.abs(n.width-(tight?5.3:axial?6.8:8.6))*1.9-(preferred?4:0)-
      (n===nodes[(focus+side)%nodes.length]?1.4:0)
    for(const sign of [1,-1]){
      const base=Math.atan2(-sign*n.dir.x,-sign*n.dir.z)
      const frontStops=courts.flatMap(o=>{
        if(o.base.y!==n.p.y)return []
        const mid=lerp2(o.footprint[2]!,o.footprint[3]!,.5)
        if(boundaryDistance(mid,n.s.outline)>1.45)return []
        const f=dot(diff(mid,n.point(0)),n.dir)/n.span
        return [Math.min(.89,Math.max(.11,(sign===1?f:1-f)-(axial?6.3:3.4)/n.span))]
      })
      const stations=[...(n.span>18?[.14,.33,.56,.76]:[.22,.46,.68]),...frontStops]
      for(const t of stations){
        const at=n.point(sign===1?t:1-t)
        if(exits.some(e=>planar(e.end.at,at)<2.65))continue
        for(const tilt of [-1.45,-1.21,-.96,-.72,-.48,-.24,.24,.48,.72,.96,1.21,1.45]){
          const angle=base+tilt
          let route=0
          for(const e of exits){
            const p=screen(at,angle,e.end.at),q=screen(at,angle,e.at)
            if(p.depth> -1.8||p.depth< -15||Math.abs(p.across)>10||q.depth> -3)continue
            const up=.94*(e.at.y-at.y)-q.depth*.342
            const slope=climb&&e.dy>0?7:quarry&&e.dy<0?8:Math.abs(e.dy)>1?3:0
            // 谷底越深，越应在过桥前看清换岸方向。高桥的优先级随落差上升。
            const bridge=bank&&(e.kind==='bridge'||e.kind==='quaystep')?
              8+Math.min(14,Math.max(0,at.y-floor-2)*2):0
            // 让坡阶延伸至第二个台面，避免只看见画幅上沿的半截梯。岸桥可以
            // 横向穿过画面，落点与坡口要在投影中拉开，不能一前一后叠在一起。
            const landing=screen(at,angle,e.goal.at)
            const height=.94*e.dy-landing.depth*.342
            const run=Math.hypot(landing.across-p.across,height+p.depth*.342)
            // 下坡与街面在投影中等高时，贴角屋和高台会藏住实际弯道。
            const eye=streetEye(at,angle)
            if(e.dy<0&&hiddenFromStreet(blocks,eye,e.at,.24))continue
            const visible=landing.depth< -2&&Math.abs(landing.across)<12&&height> -4&&height<6.6&&
              (e.dy>=0||!hiddenFromStreet(blocks,eye,e.goal.at,.24))
            const interest=18+slope+bridge+(visible?Math.min(9,run*1.65):0)-(e.kind==='lift'?6:0)-
              Math.abs(p.depth+5)*1.2-Math.abs(Math.abs(p.across)-2.6)*.8-
              Math.abs(q.across)*.48-Math.max(0,Math.abs(up-2.8)-2.6)*2.3
            const match=routeType===0?e.dy>1:routeType===1?e.dy< -1:Math.abs(e.dy)<=1
            route=Math.max(route,interest+(varied&&match?9:0))
          }
          const tiltCost=Math.abs(Math.abs(tilt)-(axial?.52:tight?.87:1.19))*12
          let frontage=0
          let work:Lot|undefined
          if(varied){
            for(const [i,w] of walls.entries()){
              const q=screen(at,angle,w.p)
              if(q.depth>0||q.depth< -14||Math.cos(w.yaw-angle)<.02)continue
              const lot=l.lots[i]!
              if(Math.abs(w.y-at.y)>3.5||Math.abs(q.across)>9.4)continue
              const adjacent=w.y===at.y&&boundaryDistance(w.p,n.s.outline)<1.65
              const spare=w.spare&&adjacent
              const active=lot.service?111-w.work*2:spare?79:lot.door?7:lot.stories>1?4:0
              const face=Math.cos(w.yaw-angle)
              const reach=tight?3.01:axial?3.28:3.48
              const offset=Math.min(Math.abs(q.across-reach*hand),Math.abs(q.across+reach*hand)+2.5)
              const remote=Math.max(0,Math.hypot(q.across,q.depth)-5.15)
              const approach=Math.max(0,2.56-Math.abs(q.across))+
                Math.max(0,3.65-Math.hypot(q.across,q.depth))
              const value=10+active+(adjacent?21:0)-offset*5.7-Math.abs(q.depth+depth*.81)*5.7-
                Math.abs(w.y-at.y)*11-Math.max(0,.73-face)*97-remote*9-approach*12
              if(value>frontage){frontage=value;work=lot.service||spare?lot:undefined}
            }
          }
          const cost=baseCost+score(at,angle,true)+tiltCost-route*(varied?.59:1)-frontage+
            (work?shoulder(at,angle):0)
          views.push({n,at,angle,cost,work})
        }
      }
    }
  }
  // 瓦檐、窄排屋和高台在视线轴两侧都要让出人物轮廓。按上坡时的低
  // 俯角验脚边和双肩，给烟囱及檐挑预留余量。
  views.sort((a,b)=>a.cost-b.cost)
  const clear=({at,angle}:{at:V3;angle:number})=>{
    const eye=streetEye(at,angle,-.03)
    // 会整组退让的前景屋允许经过视线，实台不得遮脚。镜头越过坑口标高前，
    // 视线须留在内场，不能穿出半径 26 m 的采槽进入外坡。
    if(quarry&&at.y< -6){
      const lip=lerp2(at,eye,Math.min(1,-at.y/(eye.y-at.y)))
      if(Math.hypot(lip.x,lip.z)>26)return false
    }
    return [-.66,0,.66].every(x=>{
      const p={...add(at,unit(angle+Math.PI/2),x),y:at.y}
      return !hiddenFromStreet(shoulders,eye,p,.08)
    })
  }
  const aligned=views.find(v=>v.work&&clear(v)&&visibleWork(v.at,v.angle,v.work))
  const entry=aligned??views.find(v=>v.work&&clear(v))??views.find(clear)??views[0]!
  if(entry.work&&!entry.work.service){
    const assets=works[form]!
    entry.work.service=true
    entry.work.facade.bays=[assets[code(program.job)%assets.length]!]
  }
  const spawn=entry.n
  const choice=nodes.filter(n=>n!==spawn).sort((a,b)=>{
    const rank=(n:Street)=>{
      const {depth,across}=screen(entry.at,entry.angle,n.p)
      return Math.abs(depth+16)+Math.abs(across)*.48-n.p.y*.36
    }
    return rank(a)-rank(b)
  })
  const key=choice[0]!,turn=choice[1+(focus%(choice.length-1))]!
  const look=(n:Street,p:V2)=>best(n,n.p,Math.atan2(n.p.x-p.x,n.p.z-p.z))
  const arrival=bank?'沿岸看桥埠':climb?'从坡口望上街':quarry?'沿采槽望运石道':'从巷口望台地'
  for(const [i,v] of [entry,look(turn,key.p),look(key,entry.at)].entries())
    l.views.push({id:l.id+'.view.'+i,at:{...v.at},angle:v.angle,note:[arrival,'转角望高台','回望高低街'][i]!})
  l.spawn={at:{...entry.at},surface:spawn.s.id,facing:entry.angle+Math.PI}
  for(const gate of l.gates)Object.assign(gate,l.spawn)
  return {spawn,key,work:entry.work??courts[0]}
}

// 地标的基座与街面并为一个可走的侧院。只在空着的岸肩拓地，底边接入原街，
// 避开桥台、转弯和其它屋基。沿用原有的出入口开边，远离主街的三面单独收边。
function landmarkCourt(d:District,landmark:string,free:(p:V3,r:number)=>boolean,occupy:(p:V3,r:number)=>void){
  const l=d.layout,view=l.views[0]!
  const size:Record<string,[number,number]>={
    'arch.windmill':[8.2,5.4],'arch.snowDome':[7.3,7.8],'arch.machiya':[7.3,6.7],
    'arch.stoneGate':[7.1,2.45],'arch.hillKeep':[9.2,5.7],'arch.mineBell':[5.4,4.6],
    'arch.watchTower':[5.4,4.6],'arch.waterwheel':[5,3.2]
  }
  const [w,h]=size[landmark]??[4.3,4.3]
  const radius=Math.hypot(w,h)*.5
  const choices=d.nodes.flatMap(v=>v.span<w+2?[]:([-1,1] as const).flatMap(side=>{
    const out=scaleBy(v.normal,side),end=(w/2+.9)/v.span
    return [end,.5,1-end].map(f=>{
      const p=v.point(f,side*(v.width/2+h*.5+1.1))
      const {depth,across}=screen(view.at,view.angle,p)
      return {v,out,p,f,score:Math.abs(depth+15)+Math.abs(across)*.75-.5*p.y+(depth>-6?80:0)}
    })
  })).sort((a,b)=>a.score-b.score)
  for(const {v,out,p} of choices){
    if(screen(view.at,view.angle,p).depth>-6||!free(p,radius))continue
    const point=(x:number,z:number)=>add(add(p,v.dir,x),out,z)
    const x=w*.5+.46,back=h*.5+.47,front=-h*.5-1.8
    const ring=[point(-x,front),point(x,front),point(x,back-.8),point(x-.8,back),point(-x+.5,back),point(-x,back-.5)]
    if(ring.some(a=>Math.max(Math.abs(a.x),Math.abs(a.z))>31.75)||
      d.nodes.some(n=>n!==v&&overlap(n.s.outline,ring))||l.lots.some(o=>overlap(o.footprint,ring)))continue
    const {outline,edge}=v.s
    const pieces=unionRings([outline,ring])
    if(pieces.length!==1)continue
    const next=pieces[0]!
    const trim=next.map((a,i)=>{
      const mid=lerp2(a,next[(i+1)%next.length]!,.5)
      const k=outline.findIndex((b,j)=>planar(closestOnSegment(mid,b,outline[(j+1)%outline.length]!),mid)<1e-5)
      return k<0?{kind:'open' as const}:edge[k]!
    })
    // 扩出的院角也不得吞掉端点或压在下层路线的净空里。
    if(d.reservations.some(({a,b,r})=>
      boundaryDistance(a,ring)<r||boundaryDistance(b,ring)<r||
      ring.some(point=>planar(point,closestOnSegment(point,a,b))<r)||
      !segmentEvery(a,b,[ring],q=>!pointInRing(q,ring))))continue
    v.s.outline=next;v.s.edge=trim
    l.framing.push({kind:'landmark',asset:landmark,at:p,yaw:Math.atan2(-out.x,-out.z),footprint:ring})
    occupy(p,radius);return
  }
  // 双岸夹街、满铺岩架未必容得下独立塔院。这时用视线尽头的街角屋作望楼，
  // 挑高屋顶保留原有的实地屋基，避免盖住引道或把塔放到水里。
  const distant=l.lots.flatMap(lot=>{
    if(lot.door||lot.service)return []
    const [a,b]=lot.footprint.slice(lot.facade.edge)
    const {depth,across}=screen(view.at,view.angle,lerp2(a!,b!,.5))
    if(depth>-6)return []
    const rank=Math.abs(depth+14)+Math.abs(across)*.86-lot.base.y*.65-planar(a!,b!)*.5
    return [{lot,rank}]
  }).sort((a,b)=>a.rank-b.rank)[0]?.lot
  if(distant){
    distant.stories=3
    distant.facade.bays=[l.terrain.form==='L10'?'arch.overhangHouse.bridgeHouse.w6':'arch.cornerBuilding.turret.s9']
  }
}

// 街肩的实际平面。坐标为该段外缘的宽度和外挑进深比例，起止均在原直边上。
// 岸凹、双指、拐尺、跨沟口的折点也进入碰撞、寻路及小地图，不另铺悬空的装饰板。
const shoulderProfiles:Record<string,[number,number][]>={
  cove:[[-.5,1],[-.27,.96],[-.22,.44],[.27,.44],[.31,.81],[.5,.68]],
  fork:[[-.48,.69],[-.15,.8],[-.13,.38],[.04,.38],[.08,1],[.43,1],[.5,.72]],
  slot:[[-.5,.8],[-.19,1],[-.12,.34],[.12,.29],[.18,.91],[.48,.91]],
  stoop:[[-.41,.49],[-.26,.86],[-.04,1],[.18,.94],[.36,.66],[.47,.39]],
  kink:[[-.5,.45],[-.03,.45],[-.03,.94],[.34,1],[.5,.66]],
  rake:[[-.47,.21],[.18,1],[.43,.9],[.5,.52]],
  porch:[[-.5,.61],[-.37,.86],[.18,.86],[.18,.55],[.47,.55]],
  fold:[[-.5,.86],[-.34,1],[.22,1],[.22,.53],[.5,.53]],
  court:[[-.5,.71],[-.29,.81],[-.1,.55],[.29,.84],[.5,.68]]
}

// 已有排屋和河岸往往没有向外拓地的余量。沿没有门的街肩内收成错台，
// 扣除的完整矩形必须避开行车带、转角、桥墩和门前通道；主体仍是同一张可走面。
function carveShoulder(d:District,street:Street,program:StreetPrint,work:Lot){
  const {s}=street,{outline,edge}=s,{layout}=d,{at,angle}=layout.views[0]!
  const [a,b]=work.footprint.slice(2),side=Math.sign(screen(at,angle,lerp2(a!,b!,.5)).across)
  const choices=[]
  const doors=layout.lots.flatMap(lot=>lot.door?[lot.door]:[])
  const point=street.point(0),end=street.point(1)
  const axisView=unit(angle)
  for(const [i,p] of outline.entries()){
    const q=outline[(i+1)%outline.length]!,len=planar(p,q)
    if(len<3.1)continue
    const axis=direction(p,q),inside=normal(axis)
    if(dot(axisView,inside)>.28)continue
    for(let u=1.54;u<len-1.54;u+=.72){
      const mid=add(p,axis,u),pos=screen(at,angle,mid)
      if(pos.depth<-.8||pos.depth>8.1||Math.abs(pos.across)>10.15)continue
      const width=Math.min(6.38,Math.min(u,len-u)*2-.36)
      const rank=width*1.26-Math.abs(Math.abs(pos.across)-4.45)-Math.abs(pos.depth-3.35)-
        (pos.across*side>0?1.98:0)
      choices.push({i,mid,axis,inside,width,rank})
    }
  }
  for(const {i,mid,axis,inside,width} of choices.sort((a,b)=>b.rank-a.rank)){
    const far=planar(mid,closestOnSegment(mid,point,end))
    for(const w of [width,Math.max(2.6,width*.72)])for(const r of [2.62,1.86,1.23]){
      const depth=Math.min(r,far-1.71)
      if(depth<1.04)continue
      const p=(x:number,z:number)=>add(add(mid,axis,x*w),inside,z*depth)
      const rect=[p(-.5,.001),p(.5,.001),p(.5,1),p(-.5,1)]
      if(rect.some(v=>!pointInRing(v,outline)||planar(v,closestOnSegment(v,point,end))<1.62)||
        outline.some(v=>pointInRing(v,rect))||d.nodes.some(n=>n!==street&&overlap(rect,n.s.outline)))continue
      const clear=(v:V2,r:number)=>!pointInRing(v,rect)&&boundaryDistance(v,rect)>r
      if(!clear(at,2.1)||!clear(street.p,1.62)||layout.views.some(v=>!clear(v.at,1.35))||
        doors.some(v=>!clear(v.outside,1.44)||!clear(v.threshold,1.16))||
        layout.lots.some(o=>(o.service||o.door)&&overlap(o.footprint,rect)))continue
      if(d.reservations.some(({a,b,r})=>!clear(a,r+.12)||!clear(b,r+.12)||
        rect.some(v=>planar(v,closestOnSegment(v,a,b))<r+.12)||
        !segmentEvery(a,b,[rect],v=>!pointInRing(v,rect))))continue
      const profile=shoulderProfiles[program.shape]!
      const extra=[p(-.5,0),...profile.map(([x,z])=>p(x,z)),p(.5,0)]
      outline.splice(i+1,0,...extra)
      edge.splice(i+1,0,...extra.map((_,k)=>k+1===extra.length?{...edge[i]!}:{kind:'open' as const}))
      return {at:{...mid,y:street.p.y},yaw:Math.atan2(inside.x,inside.z),w,d:depth,profile}
    }
  }
}
function extendShoulder(d:District,street:Street,program:StreetPrint,free:(p:V3,r:number)=>boolean):StreetBay|undefined{
  const {s}=street,{outline,edge}=s,{at,angle}=d.layout.views[0]!
  const spots=[]
  for(const [i,a] of outline.entries()){
    const b=outline[(i+1)%outline.length]!,length=planar(a,b)
    if(length<3.8)continue
    const axis=direction(a,b),inside=normal(axis)
    const yaw=Math.atan2(inside.x,inside.z),y=street.p.y
    for(let station=1.9;station<=length-1.9;station+=1.05){
      const w=Math.min(6.2,Math.min(station,length-station)*2-.46)
      const mid=add(a,axis,station),q=screen(at,angle,mid)
      if(q.depth< -3.5||q.depth>7.3||Math.abs(q.across)>10.3)continue
      const score=w-Math.abs(q.depth-2.65)*1.85-Math.abs(Math.abs(q.across)-4.9)
      spots.push({i,mid,axis,inside,yaw,w,y,score})
    }
  }
  for(const {i,mid,axis,inside,yaw,w,y} of spots.sort((a,b)=>b.score-a.score)){
    for(const reach of [2.44,1.42]){
      const p=(x:number,z:number)=>add(add(mid,axis,x*w),inside,-z*reach)
      const region=[p(-.5,.003),p(-.5,1),p(.5,1),p(.5,.003)]
      if(region.some(q=>Math.max(Math.abs(q.x),Math.abs(q.z))>31.6)||
         d.nodes.some(n=>overlap(n.s.outline,region))||d.layout.lots.some(o=>overlap(o.footprint,region)))continue
      const sweep=Math.hypot(w/12,reach/6)+.12
      if(![-5,-3,-1,1,3,5].every(u=>[1,3,5].every(v=>free({...p(u/12,v/6),y},sweep))))continue
      const extra=[p(-.5,0),...shoulderProfiles[program.shape]!.map(([u,v])=>p(u,v)),p(.5,0)]
      outline.splice(i+1,0,...extra)
      edge.splice(i+1,0,...extra.map(()=>({...edge[i]!})))
      // 货柜退进半个开间。凹岸两边伸出系船耳，中间保留卸绳的一段。
      const split=['cove','slot','fork'].includes(program.shape)
      return {at:{...p(split?-.306:0,split?.47:.22),y},yaw,surface:s.id,
        w:split?w*.31:w*.69,d:split?reach*.45:reach*.54}
    }
  }
}

// 在分配完原宅地后才减小支路的扫宽，不改选路、桥台坐标和旧门牌。
// 沿用大车道选址时的宽度作为上限，仅给作坊街一侧的步行连接减宽。
function narrowApproach(d:District,n:Street,form:string){
  const cap=form==='L07'?2.66:form==='L10'?2.78:form==='L15'?2.94:0
  if(!cap)return
  const changed=new Set<Connection>()
  for(const c of d.layout.connections){
    if(c.width<=cap||c.kind!==(form==='L15'?'ramp':'bridge')||
       c.from.surface!==n.s.id&&c.to.surface!==n.s.id)continue
    c.width=cap
    changed.add(c)
  }
  for(const sweep of d.reservations)if(sweep.road&&changed.has(sweep.road))
    sweep.r=sweep.road.width/2+.22
}

// 把矿坪的侧引道接到街芯外缘，原来的坡口作为新引道的第二个落脚点保留。
// 不碰跨区路、折返梯或端头的纵向连接。检查失败时保留原出口和岸线。
function insetRamp(d:District,n:Street){
  const l=d.layout,{outline,edge}=n.s,v=l.views[0]!
  for(const c of l.connections){
    if(c.kind!=='ramp'||c.steps||c.machine)continue
    const start=c.from.surface===n.s.id
    if(!start&&c.to.surface!==n.s.id)continue
    const port=start?c.from:c.to,at=port.at
    const {depth,across}=screen(v.at,v.angle,at)
    if(depth<2.6||depth>6.3||Math.abs(across)>2.75)continue
    const i=outline.findIndex((p,k)=>planar(at,closestOnSegment(at,p,outline[(k+1)%outline.length]!))<.002)
    if(i<0)continue
    const p=outline[i]!,q=outline[(i+1)%outline.length]!,axis=direction(p,q),inside=normal(axis)
    const h=c.width/2,space=Math.min(planar(p,at),planar(q,at))-.12
    if(space<h+.13||Math.abs(dot(axis,n.dir))<.91)continue
    const reach=Math.min(3.1,planar(at,closestOnSegment(at,n.point(0),n.point(1)))-1.42)
    if(reach<1.34)continue
    const point=(x:number,z:number)=>add(add(at,axis,x),inside,z)
    const next={...point(0,reach),y:at.y}
    const outer=Math.min(space,h+1.43),inner=Math.min(outer,h+.42)
    const mouth=[point(-outer,0),point(-inner,reach),point(inner,reach),point(outer,0)]
    const test=[point(-outer,.002),mouth[1]!,mouth[2]!,point(outer,.002)]
    const clear=(a:V2,r:number)=>!pointInRing(a,test)&&boundaryDistance(a,test)>r
    if(!clear(n.p,1.23)||!clear(v.at,1.25)||test.some(a=>!pointInRing(a,outline))||
      outline.some(a=>pointInRing(a,test))||n.s.holes.some(r=>overlap(r,test))||
      l.lots.some(o=>o.door&&(!clear(o.door.outside,1)||!clear(o.door.threshold,.93))||
        o.service&&overlap(o.footprint,test))||
      d.nodes.some(m=>n!==m&&overlap(m.s.outline,test)))continue
    if(d.reservations.some(({a,b,r,road})=>road&&road!==c&&
      (!clear(a,r)||!clear(b,r)||test.some(t=>planar(t,closestOnSegment(t,a,b))<r))))continue
    const trial={...c,from:start?{...port,at:next}:c.from,to:start?c.to:{...port,at:next},
      centerline:start?[next,...c.centerline]:[...c.centerline,next]}
    const copy={...n.s,outline:outline.slice()}
    copy.outline.splice(i+1,0,...mouth)
    try{checkedConnection(trial,l.surfaces.map(s=>s===n.s?copy:s),l.lots)}catch{continue}
    Object.assign(c,trial)
    outline.splice(i+1,0,...mouth)
    edge.splice(i+1,0,{kind:'open'},{kind:'open'},{kind:'open'},{...edge[i]!})
    d.reservations.push({a:at,b:next,r:h+.22,road:c})
    return {at,yaw:Math.atan2(inside.x,inside.z),inner,outer,reach}
  }
}

// 在余下的实岸沿街找第二个作业口，四角和整个扫掠区域都须避让门道、旧落点和桥头。
// 货道沿街心保留至少 2.56m。切口属于 Surface 本身，岸线、导航网格和裙墙共用折线。
function workingBank(d:District,n:Street,program:StreetPrint){
  const {form,job}=program
  const use=form==='L10'&&job==='oars'?'slip':form==='L07'&&job==='cable'?'winch':
    form==='L15'?job==='chute'?'siding':'cut':
    form==='L16'&&job==='hoist'?'wharf':form==='L09'&&job==='seedlings'?'bed':
    form==='L13'&&job==='winch'?'shaft':undefined
  if(!use)return
  const {outline,edge,holes}=n.s,l=d.layout,{at,angle}=l.views[0]!
  const stops=l.lots.flatMap(o=>o.door?[o.door]:[])
  const a=n.point(0),b=n.point(1)
  const sites=[]
  for(const [i,p] of outline.entries()){
    const q=outline[(i+1)%outline.length]!,len=planar(p,q)
    if(len<2.28)continue
    const axis=direction(p,q),inside=normal(axis)
    if(dot(unit(angle),inside)>-.32)continue
    for(let u=1.12;u<len-1.1;u+=.34){
      const mid=add(p,axis,u),v=screen(at,angle,mid)
      if(v.depth<.25||v.depth>9.38||Math.abs(v.across)>8.6)continue
      const maxDepth=Math.min(planar(mid,closestOnSegment(mid,a,b))-1.29,3.28)
      const target=use==='slip'?1.22:use==='cut'?4.3:use==='siding'?3.8:use==='winch'?.8:1.4
      const penalty=Math.abs(v.across-target)*.87+Math.abs(v.depth-3.5)*.23
      for(const w of [7.4,6.2,5.1,4.2,3.55,3.01,2.55,2.02]){
        if(w>2*Math.min(u,len-u)-.21)continue
        for(let depth=maxDepth;depth>.85;depth-=.35){
          const score=w*depth-penalty-(Math.abs(v.across)>6.5?8:0)
          sites.push({i,mid,axis,inside,w,depth,score})
        }
      }
    }
  }
  for(const {i,mid,axis,inside,w,depth} of sites.sort((a,b)=>b.score-a.score)){
    const p=(x:number,z:number)=>add(add(mid,axis,x*w),inside,z*depth)
    const rect=[p(-.5,.002),p(.5,.002),p(.5,1),p(-.5,1)]
    const clear=(v:V2,r:number)=>!pointInRing(v,rect)&&boundaryDistance(v,rect)>r
    if(!clear(at,1.36)||!clear(n.p,1.32)||l.views.some(v=>!clear(v.at,1.28))||
      stops.some(t=>!clear(t.outside,1)||!clear(t.threshold,.99))||
      rect.some(v=>!pointInRing(v,outline)||planar(v,closestOnSegment(v,a,b))<1.28)||
      outline.some(v=>pointInRing(v,rect))||holes.some(h=>overlap(h,rect))||
      l.lots.some(o=>o.service&&overlap(o.footprint,rect)||o.door&&overlap(o.footprint,
        [p(-.5,.64/depth),p(.5,.64/depth),p(.5,1),p(-.5,1)]))||
      d.nodes.some(o=>o!==n&&overlap(o.s.outline,rect)))continue
    if(d.reservations.some(({a,b,r})=>!clear(a,r+.08)||!clear(b,r+.08)||
      rect.some(v=>planar(v,closestOnSegment(v,a,b))<r+.08)||
      !segmentEvery(a,b,[rect],v=>!pointInRing(v,rect))))continue
    const profile=use==='cut'?[p(-.38,.73),p(.17,1),p(.36,.84)]:
      use==='bed'?[p(-.31,.79),p(-.09,1),p(.31,.67)]:
      use==='siding'?[p(-.41,1),p(.26,1),p(.46,.62)]:
      [p(-.5,1),p(.5,1)]
    const extra=[p(-.5,0),...profile,p(.5,0)]
    outline.splice(i+1,0,...extra)
    edge.splice(i+1,0,...extra.map((_,k)=>k+1===extra.length?{...edge[i]!}:{kind:'open' as const}))
    return {use,at:{...mid,y:n.p.y},yaw:Math.atan2(inside.x,inside.z),w,d:depth,profile}
  }
}

function decorate(d:District,land:Landform,focus:number,side:number,landmark:string,seed:string,culture:string,scale:string,program:StreetPrint){
  const roll=stream(seed,'prop'),{layout:l,nodes}=d
  workCourts(d,seed)
  const {spawn,key,work}=vistas(d,focus,side,seed,program)
  const {terrain:t}=l,view=l.views[0]!
  const occupied:{p:V3;r:number}[]=[]
  const occupy=(p:V3,r:number)=>{occupied.push({p,r})}
  const doors=l.lots.flatMap(lot=>{
    const e=lot.door
    if(!e)return []
    const v=nodes.find(n=>n.s.id===e.surface)!
    return [{e,target:closestOnSegment(e.outside,v.point(0),v.point(1))}]
  })
  const buildings=l.lots.map(o=>({ring:o.footprint,...bounds2(o.footprint)}))
  const visible=(p:V3,r:number)=>l.views.every(v=>{
    const {depth,across}=screen(v.at,v.angle,p)
    return depth<-r||depth>30||Math.abs(across)>r+(v===view?2.3:1.12)
  })
  if(work)narrowApproach(d,spawn,t.form)
  const pocket=work&&carveShoulder(d,spawn,program,work)
  const bank=work&&workingBank(d,spawn,program)
  const ramp=work&&t.form==='L15'?insetRamp(d,spawn):undefined
  const routes=d.reservations.map(s=>({...s,...bounds2([s.a,s.b])}))
  function free(p:V3,r:number,flush=false,low=false){
    // 嵌入铺地的沟盖可穿过视线及通行预留带。门槛、操作面和摊位仍须留空。
    if(!flush){
      // 矮案和工人只占街肩。其余两个回望点从远处看不到矮案，近处仍保留头胸和脚下。
      if(low?l.views.some(v=>{
        const q=screen(v.at,v.angle,p)
        return planar(p,v.at)<r+1.63||q.depth>=-r&&q.depth<7+r&&Math.abs(q.across)<r+1.36
      }):!visible(p,r)||planar(p,view.at)<r+1.85)return false
    }
    if(occupied.some(o=>planar(p,o.p)<r+o.r+.08))return false
    if(buildings.some(o=>p.x>o.x0-r&&p.x<o.x1+r&&p.z>o.z0-r&&p.z<o.z1+r&&
       (pointInRing(p,o.ring)||boundaryDistance(p,o.ring)<r+.03)))return false
    if(doors.some(({e,target})=>planar(p,e.outside)<r+.86||
       planar(p,closestOnSegment(p,e.threshold,target))<r+.61))return false
    return flush||!routes.some(o=>{
      const gap=r+o.r
      return p.x>o.x0-gap&&p.x<o.x1+gap&&p.z>o.z0-gap&&p.z<o.z1+gap&&
        planar(p,closestOnSegment(p,o.a,o.b))<gap
    })
  }
  if(work){
    const apron=pocket||bank||ramp?undefined:extendShoulder(d,spawn,program,free)
    const lane={a:spawn.point(0),b:spawn.point(1),width:spawn.width}
    const junction=workPlaces({layout:l,free:(p,r)=>free(p,r,false,true),occupy},program,seed,work,spawn.s,lane,apron)
    if(pocket)Object.assign(junction,{pocket})
    if(bank)Object.assign(junction,{bank})
    if(ramp)Object.assign(junction,{ramp})
    Object.assign(t,{junction})
    if(spawn.s.kind!=='boardwalk'&&spawn.s.kind!=='tree_deck'){
      const grade=['porch','kink','slot','rake','stoop','cove','fork','fold','court'].indexOf(program.shape)
      const yard=land.water!==null?'wetCobble':t.form==='L11'?'snowSlush':t.form==='L09'?'laneSylvane':'weatheredStone'
      const hard=land.water!==null?'ashportTarGranite':t.form==='L09'?'boardwalk':land.paving[0]
      const paving=[land.paving[1],yard,land.paving[0],hard,land.paving[0],hard,land.paving[1],yard,yard]
      spawn.s.material=paving[grade]!
      // 苗圃铺可排水的花岗岩，草药院留湿石，木栈只在真实树台或木作间连续。
      if(t.form==='L09'){
        if(program.job==='seedlings'||program.job==='greens')spawn.s.material='weatheredStone'
        else if(program.job==='potions')spawn.s.material='wetCobble'
        else if(program.job==='tea')spawn.s.material='mossJoint'
      }else if(t.form==='L15'&&program.job==='sample')spawn.s.material='weatheredStone'
      else if(t.form==='L06'&&program.job==='ink')spawn.s.material='laneBlackwell'
    }
  }
  // 9 m 跨街屋以正立面为锚，底层两翼中心距街芯 3.38 m，梁下 3.05 m。
  // 只跨完整宽院，逐段验支脚、门道与阶头，不把跨街屋当一块实心宅地。
  const spans=nodes.filter(v=>v.width>=9.3&&v.span>=14&&
    ['L01','L06','L09','L14'].includes(t.form))
  outer:for(const v of spans){
    for(const f of [.5,.32,.68]){
      const mid=v.point(f)
      const {depth,across}=screen(view.at,view.angle,mid)
      if(depth>-7&&Math.abs(across)<10||planar(mid,view.at)<9)continue
      const pads=[-1,1].flatMap(s=>Array.from({length:7},(_,i)=>v.point(f+(i-3)/v.span,s*3.38)))
      if(!pads.every(p=>pointInRing(p,v.s.outline)&&boundaryDistance(p,v.s.outline)>.86&&free(p,.89)))continue
      const dir=dot(diff(view.at,mid),v.dir)>0?1:-1
      const at=v.point(f+dir*4/v.span)
      l.framing.push({kind:'arch',at,yaw:Math.atan2(dir*v.dir.x,dir*v.dir.z),asset:'arch.overhangHouse.bridgeHouse.w9'})
      pads.forEach(p=>occupy(p,.89))
      break outer
    }
  }
  landmarkCourt(d,landmark,free,occupy)
  const boundary=parcelBoundary(d)
  t.boundary=boundary
  if(land.water!==null){
    l.backdrop.push({kind:'water',ring:boundary,height:land.water,style:land.ground})
  }else{
    // 截取镜头远侧的山肩，山口、路口与近侧全部留空。两点线段不封成围墙。
    const peaks=boundary.map((a,i)=>{
      const b=boundary[(i+1)%boundary.length]!,m=lerp2(a,b,.5)
      const {depth}=screen(view.at,view.angle,m)
      const exit=t.exits.some(line=>line.some((p,k)=>k&&planar(closestOnSegment(m,line[k-1]!,p),m)<7))
      return {a,b,m,score:exit||depth>-9||planar(a,b)<3?-1:-depth+roll(10)}
    }).sort((a,b)=>b.score-a.score)
    const used:V2[]=[]
    for(const {a,b,m,score} of peaks){
      if(score<0||used.length>=3)break
      if(used.some(p=>planar(p,m)<11))continue
      used.push(m)
      const top=Math.max(...l.bands)
      l.backdrop.push({kind:land.edge,ring:[a,b],height:top+(t.form==='L06'?11:3)+roll(8),style:land.ground})
    }
  }
  // 主街摊群优先，先向入口交代生意，再做近景植被和排水。独立子流不改变宅地和门牌。
  const life=dressStreet({layout:l,form:t.form,culture,scale,free,occupy,roll:stream(seed,'market')})
  l.framing.push(...life)
  if(t.form==='L14'){
    // 顺真实等高街沿寻找能容纳两至四畦的空地。两端错开，院墙、屋后坡和下一级台面之间留排水沟。
    const garden=stream(seed,'terraceGarden')
    for(const v of nodes){
      if(v.span<12||v.p.y===Math.min(...l.bands)||v.p.y===Math.max(...l.bands))continue
      const bed=(f:number,s:Side,w:number)=>v.point(f,s*(v.width*.5+w))
      for(const s of [-1,1] as const){
        const step=2.28/v.span
        const patches:V3[][]=[]
        for(const w of [2.3,3.7,5.1]){
          let row:V3[]=[]
          for(let f=.07+garden(5)*.01;f<.96;f+=step){
            const p=bed(f,s,w)
            if(!pointInRing(p,boundary)||nodes.some(n=>pointInRing(p,n.s.outline)||boundaryDistance(p,n.s.outline)<1.07)||
              !free(p,1.07)){row=[];continue}
            if(!row.length)patches.push(row)
            row.push({...p,y:d.ground[cell(p)]!})
          }
        }
        const best=patches.sort((a,b)=>b.length-a.length)[0]
        if(!best||best.length<2)continue
        const beds=best.slice(0,3+garden(2))
        const first=beds[0]!,last=beds.at(-1)!
        const corners=[add(first,v.dir,-1),add(last,v.dir,1)]
        const ring=hull(corners.flatMap(p=>[add(p,v.normal,1.15),add(p,v.normal,-1.15)]))
        if(ring.every(p=>pointInRing(p,boundary)))t.slope?.zones?.unshift({ring,material:garden(2)?'mud':'sylvaneMossFoot'})
        for(const [i,at] of beds.entries()){
          const asset=i===0?'nature.shrub.hedge':garden(3)?'nature.shrub.flowerBed':'nature.shrub.grassTuft'
          l.framing.push({kind:'verge',at,asset,yaw:Math.atan2(v.normal.x,v.normal.z)})
          occupy(at,1.07)
        }
      }
    }
  }
  const frame=land.water!==null?'reedFront':t.form==='L09'?'canopyEdge':'rockLip'
  let framed=false
  for(const n of [key,spawn,...nodes.filter(n=>n!==key&&n!==spawn)]){
    const ring=n.s.outline,start=roll(ring.length)
    let plants=0
    for(let j=0;j<ring.length;j++){
      const i=(start+j)%ring.length
      const edge=lerp2(ring[i]!,ring[(i+1)%ring.length]!,.5)
      const at={...lerp2(edge,n.p,Math.min(.48,1.08/planar(edge,n.p))),y:n.p.y}
      if(!pointInRing(at,ring)||boundaryDistance(at,ring)<.53)continue
      const pos=screen(view.at,view.angle,at)
      const yaw=Math.atan2(n.p.x-at.x,n.p.z-at.z)
      if(!framed&&Math.abs(pos.across)>10&&Math.abs(pos.across)<14&&Math.abs(pos.depth)<6&&free(at,2)){
        l.framing.push({kind:'foreground',asset:'nature.foregroundFrame.'+frame,at,yaw})
        occupy(at,2);framed=true;continue
      }
      if(plants>=Math.ceil(n.span/18))continue
      const plant=land.verge[roll(land.verge.length)]!,r=plant.startsWith('rockSet')?1.12:.76
      if(!free(at,r))continue
      l.framing.push({kind:'verge',asset:'nature.'+plant,at,yaw})
      occupy(at,r);plants++
    }
    // 各查一次街道两侧。沿墙已有摊群、门面或阶头时无需再添物件。
    // 沟盖嵌回石面，只把系缆桩放在临水的实边。
    // 宽院的铺门只照顾墙根，台心另留横沟。低盖与路面齐平，避开门道、摊群和屋基。
    if(n!==spawn&&n.s.kind==='yard'&&n.width>=9&&n.span>16){
      const sections=Math.ceil(n.span/8)
      for(let i=0;i<sections;i++){
        const f=(i+.5)/sections
        const p=[0,-1.25,1.25].map(offset=>n.point(f,offset)).find(p=>
          free(p,.71,true)&&!l.framing.some(o=>Math.abs(p.y-o.at.y)<1.65&&planar(p,o.at)<3.3))
        if(!p)continue
        l.framing.push({kind:'detail',asset:'street.drainage.gutterCover',at:{...p,y:p.y-.22},yaw:Math.atan2(n.dir.x,n.dir.z)})
        occupy(p,.71)
      }
    }
    const count=Math.ceil(n.span/6.4)
    for(let j=0;j<count;j++){
      for(const k of [-1,1] as const){
        const f=(j+.4+roll(21)*.01)/count
        const quay=(n.s.kind==='quay'||n.s.kind==='boardwalk')&&!n.walls.includes(k)
        const at=n.point(f,k*(quay?n.width/2-.75:Math.min(2.8,n.width*.29)))
        // 以行人能到达的外沿判断这一侧是否有内容。窄栈道对面店门离沟盖虽近，
        // 距外沿却常逾四米，不能用它把这一整侧的灯桩和排水都省掉。
        const rim=n.point(f,k*(n.width/2-.2))
        if(n===spawn&&planar(at,view.at)<8.2)continue
        const nearby=(p:V3)=>Math.abs(p.y-at.y)<1.65&&planar(p,rim)<3.45
        if(l.framing.some(q=>nearby(q.at))||doors.some(({e})=>nearby(e.outside))||
          l.connections.some(c=>nearby(c.from.at)||nearby(c.to.at))||
          l.lots.some(o=>!o.door&&Math.abs(o.base.y-at.y)<1.65&&boundaryDistance(rim,o.footprint)<3.3))continue
        const yaw=Math.atan2(n.normal.x*k,n.normal.z*k)
        if(n.s.kind==='catwalk'&&j%2===1){
          const lamp=n.point(f,k*(n.width/2-.62))
          if(pointInRing(lamp,ring)&&boundaryDistance(lamp,ring)>.52&&free(lamp,.52)){
            l.framing.push({kind:'detail',asset:'street.streetLight.boundaryPost',at:lamp,yaw})
            occupy(lamp,.52);continue
          }
        }
        if(quay&&pointInRing(at,ring)&&boundaryDistance(at,ring)>=.66&&free(at,.64)){
          l.framing.push({kind:'detail',asset:'street.mooringPost',at,yaw})
          occupy(at,.64)
          continue
        }
        // 弯岸、斜街与桥头的人行侧沟，顺坡横向退让。1 m 方盖全部落在本层实铺内。
        const drain=[0,-.86,.86].map(delta=>n.point(f+delta/n.span,k*Math.min(2.8,n.width*.29)))
          .find(p=>pointInRing(p,ring)&&boundaryDistance(p,ring)>=.71&&free(p,.71,true))
        if(!drain)continue
        const asset=t.form==='L11'?'street.drainage.heatGrate':'street.drainage.gutterCover'
        l.framing.push({kind:'detail',asset,at:{...drain,y:drain.y-.22},yaw})
        occupy(drain,.71)
      }
    }
  }
  // 林窗和鞍口让树冠承担巷间的分隔；田埂在两层街之间成簇种植。
  // 坡地上的 verge 由地床取高，不能占到实铺路面和引道的净宽。
  if(['L01','L04','L09','L11','L14'].includes(t.form)){
    const grove=t.form==='L09',snow=t.form==='L11'
    const species=grove?['oak','cedar','pine']:['cedar','pine']
    const shoots=stream(seed,'garden')
    let count=0
    for(let j=0;j<72&&count<(grove?8:5);j++){
      const pos=orient({x:(shoots(481)-240)/10,z:(shoots(401)-200)/10},t.yaw)
      const at={...pos,y:d.ground[cell(pos)]!},tree=grove||snow||t.form==='L01'
      const r=tree?3.15:1.05
      if(!free(at,r)||!pointInRing(at,boundary)||nodes.some(n=>pointInRing(at,n.s.outline)||boundaryDistance(at,n.s.outline)<r-.12))continue
      const {across,depth}=screen(view.at,view.angle,at)
      if(tree&&Math.abs(across)<10&&depth>-14)continue
      // 雪地沿用有层叠枝片的杉、松，霜色由地貌材质提供。留出山肩，不用圆锥简模。
      const asset=tree?snow?(count%2?'tree.cedar.a':'tree.pine.b'):'tree.'+species[shoots(species.length)]+'.'+'abc'[shoots(3)]:
        land.verge[shoots(land.verge.length)]!
      l.framing.push({kind:'verge',asset:'nature.'+asset,at,yaw:shoots(628)/100})
      occupy(at,r);count++
    }
  }
  // 长跨度随桥弯分段，矮桩依附桥缘，不占用踏步中心。
  for(const c of l.connections){
    if(c.machine)continue
    const length=pathLength(c.centerline),spans=Math.ceil(length/10.6)
    for(let j=1;j<spans;j++){
      // 折返段的中点可能正落在三条视线的交叠处。沿栏杆找同侧支脚，
      // 最多前后让 1.54 m，均受遮挡时用栏外的低端桩，不留下整段无标识的长梯。
      const places=[0,-.77,.77,-1.54,1.54].flatMap(delta=>{
        const t=j/spans+delta/length,p=along(c.centerline,t),q=along(c.centerline,t+.12/length)
        const yaw=Math.atan2(q.z-p.z,p.x-q.x)
        return [-1,1].map(k=>({at:{...add(p,unit(yaw),k*(c.width/2-.16)),y:p.y},yaw}))
      })
      const clear=places.find(v=>visible(v.at,.4))
      const asset=!clear||c.kind==='bridge'?'street.bollard':'street.streetLight.boundaryPost'
      const mark=clear??places.slice(0,2).sort((a,b)=>planar(view.at,b.at)-planar(view.at,a.at))[0]!
      l.framing.push({kind:'post',asset,...mark})
    }
  }
  return boundary
}

// 用地貌剖面的极值确定聚落各片的增长方向，片数超过采样点时向未占用的山肩扩展。
function origins(land:Landform,count:number,style:number,side:number,roll:Roll){
  const order=land.sites.slice(),out:V3[]=[]
  const yaw=side*Math.PI/2+(roll(50)-25)/100
  while(out.length<count){
    const [x,z,y]=order.length?order.splice(roll(order.length),1)[0]!:[roll(50)-25,roll(50)-25,0]
    const dir=orient({x:x!,z:z!},yaw)
    const goal={x:dir.x*5.2,z:dir.z*5.2}
    let best=Infinity,next={x:0,z:0}
    for(const p of out){
      for(let i=0;i<24;i++){
        const angle=yaw+tau*i/24
        const q=add(p,unit(angle),68+roll(8))
        if(out.some(n=>planar(n,q)<67))continue
        // 最初三片须能围成街环，横跨两端的回路不能切过中间街区。
        if(out.length===2&&[out[0]!,out[1]!,q].some((p,i,ring)=>
          planar(p,closestOnSegment(p,ring[(i+1)%3]!,ring[(i+2)%3]!))<44))continue
        const cost=planar(q,goal)+(style===0?Math.abs(q.z)*.65:style===1?Math.abs(q.x)*.6:
          style===2?Math.abs(Math.hypot(q.x,q.z)-88):0)+roll(8)
        if(cost<best){best=cost;next=q}
      }
    }
    out.push({x:Math.round(next.x)+0,z:Math.round(next.z)+0,y:y!+0})
  }
  return out
}
// 引道从街尾或无房的岸口出发。采坑的装车坪在坑沿，运料路优先从该层出山。
function outlets(d:District,taken:Lane[]){
  const {terrain,origin}=d.layout
  return d.nodes.flatMap(v=>{
    const ports=[head(v),tail(v)]
    if(v.span>8)for(const side of [-1,1] as const){
      // 无房的岸和街尾优先。外侧街墙也能在角楼前留出侧巷，由地块排布扣掉该路口。
      const stations=v.walls.includes(side)?v.span>=15?[.15,.85]:[]:
        v.span>17?[.18,.36,.56,.8]:v.span>12?[.26,.74]:[.5]
      for(const t of stations)ports.push(flank(v,t,side))
    }
    return ports.flatMap(p=>{
      const at=translated(p.at,origin)
      const mouth=sweep(at,at,2.45/2+.18)
      if(!available({...mouth,parts:[mouth],span:false},taken))return []
      const wall=v.walls.some(side=>dot(p.out,v.normal)*side>.9)
      const low=terrain.form==='L13'?Math.max(0,-p.at.y)*3:0
      const penalty=low+(wall?22:0)+(v.span<7?7:0)
      return [{...p,at,penalty}]
    })
  })
}

// 两端按各自的采样场读数给绕行代价。长路每 8–12 m 设一个选线断面，
// 遇到高于路面的脊线先往两侧借道，最后的三维折线也供渲染端切坡。
function approach(a:District,b:District,p:Port,q:Port,sense:number){
  const span=planar(p.at,q.at),dir=direction(p.at,q.at),n=normal(dir)
  const count=Math.max(3,Math.ceil(span/11)),amplitude=Math.min(5.4,span*.125)
  const sample=(d:District,v:V2)=>{
    const r=diff(v,d.layout.origin)
    return Math.max(Math.abs(r.x),Math.abs(r.z))<45?d.ground[cell(r)]!+d.layout.origin.y:undefined
  }
  const row:Ring=[]
  for(let i=1;i<count;i++){
    const t=i/count,base=lerp2(p.at,q.at,t),elevation=p.at.y+(q.at.y-p.at.y)*t
    const shift=sense*amplitude*Math.sin(Math.PI*t)*(span>35?Math.cos(Math.PI*t*1.55):1)
    let best=Infinity,choice=base
    for(const m of [1,.62,1.32,-.68,-1.12]){
      const v=add(base,n,shift*m)
      const y=sample(a,v)??sample(b,v)??elevation
      const g=sample(b,v)
      const cost=Math.max(0,y-elevation,g===undefined?0:g-elevation)*3+
        Math.abs(y-elevation)*.07+Math.abs(m-1)+.15*planar(row.at(-1)??p.at,v)
      if(cost<best){best=cost;choice=v}
    }
    row.push(choice)
  }
  return row
}

function road(a:District,b:District,index:number,bridge:boolean,style:number,all:District[],taken:Lane[]){
  const id=a.layout.id+'.road.'+index,right=outlets(b,taken)
  const pairs=outlets(a,taken).flatMap(p=>right.map(q=>{
    const dir=direction(p.at,q.at),length=planar(p.at,q.at),rise=Math.abs(p.at.y-q.at.y)
    const u=dot(dir,p.out),v=-dot(dir,q.out)
    return {p,q,length,alignment:Math.min(u,v),cost:length+p.penalty+q.penalty+
      12*(2-u-v)+rise*.86+(rise>6&&rise>length/8?32:0)}
  })).sort((a,b)=>a.cost-b.cost)
  const bounds=all.flatMap(({nodes,layout:{origin}})=>nodes.map(({s,p})=>{
    const outline=s.outline.map(v=>add(v,origin,1))
    return {s:{...s,outline,elevation:{kind:'flat' as const,y:p.y+origin.y}},...bounds2(outline)}
  }))
  const signs=(style+index)%2?[1,-1]:[-1,1]
  for(const mode of [0,1,2]){
    const narrow=mode>0
    for(const {p,q,length,alignment} of pairs){
      if(alignment<(mode===2?-.34:narrow?.06:.28))continue
      const width=narrow?2.45:Math.min(4.55,Math.max(3.3,Math.min(p.v.width,q.v.width)-1.3))
      const box=bounds2([p.at,q.at])
      const near=bounds.filter(r=>r.x1>box.x0-11&&r.x0<box.x1+11&&r.z1>box.z0-11&&r.z0<box.z1+11).map(r=>r.s)
      const other=near.filter(s=>s.id!==p.v.s.id&&s.id!==q.v.s.id)
      for(const sense of signs){
        const via=mode===2?bowPath(p,q,sense*Math.min(10,length*.24)):
          length>12?approach(a,b,p,q,sense):bowPath(p,q,sense*length*.082)
        const c=connect(id,p,q,via,width,bridge)
        if(c.machine&&!narrow)continue
        const route=lane(c)
        if(!available(route,taken))continue
        // 不能从第三座街坊钻出，也不把山谷上方的桥画到屋墙里。
        if(!narrow&&samplePolyline(c.centerline).some(v=>other.some(s=>pointInRing(v,s.outline))))continue
        try{checkedConnection(c,near)}catch{continue}
        taken.push(route)
        for(const d of all)reserve(d,c,true)
        a.layout.terrain.exits.push(c.centerline.map(v=>relative(v,a.layout.origin)))
        b.layout.terrain.exits.push(c.centerline.map(v=>relative(v,b.layout.origin)).reverse())
        return c
      }
    }
  }
}

// 先沿街走到路口桩号，再转向桥头。路网图与去重的折线都按实际步行方向记录。
function entryPath(v:Street,at:V3){
  const p=closestOnSegment(at,v.point(0),v.point(1))
  return planar(p,at)<.03||planar(p,v.p)<.03?[v.p]:[v.p,{...p,y:v.p.y}]
}

// 跨区线仍以真实桥头为首尾（渲染器用它判定上下行），另画桥头至街心的同层引道。
// 在区内图上只裁去无出口的尽端支巷，保留所有环与环间通路，区名锚在最靠中心的交点。
function survey(d:District,roads:Connection[],overview:CityLayoutV4['overview']){
  const {layout:l,nodes}=d
  const local=new Map(nodes.map(n=>[n.s.id,n]))
  const world=(p:V2)=>({x:p.x+l.origin.x,z:p.z+l.origin.z})
  const streetsInDistrict:CityLayoutV4['overview']['roads']=[]
  const degree=new Map(nodes.map(n=>[n.s.id,0]))
  const count=(id:string,by:number)=>degree.set(id,degree.get(id)!+by)
  for(const c of roads)for(const port of [c.from,c.to]){
    const n=local.get(port.surface)
    if(!n)continue
    const {x,z}=port.at
    count(port.surface,1)
    const approach=entryPath(n,relative(port.at,l.origin)).map(world).reverse()
    streetsInDistrict.push({id:l.id+'.approach.'+c.id,poly:[{x,z},...approach],layers:[n.s.layer,n.s.layer]})
  }
  const streets=new Set(l.connections)
  for(const c of streets){count(c.from.surface,1);count(c.to.surface,1)}
  for(let prior=0;prior!==streets.size;){
    prior=streets.size
    for(const c of streets){
      if(degree.get(c.from.surface)!>1&&degree.get(c.to.surface)!>1)continue
      streets.delete(c);count(c.from.surface,-1);count(c.to.surface,-1)
    }
  }
  for(const c of streets){
    const a=local.get(c.from.surface)!,b=local.get(c.to.surface)!
    const line=c.centerline.filter((p,i,row)=>!i||i===row.length-1||Math.abs(cross(row[i-1]!,p,row[i+1]!))>1e-7)
    const poly=[...entryPath(a,c.from.at),...line,...entryPath(b,c.to.at).reverse()].map(world)
    streetsInDistrict.push({id:c.id,poly,layers:[a.s.layer,b.s.layer]})
  }
  const rank=(n:Street)=>Math.hypot(n.p.x,n.p.z)-1.5*degree.get(n.s.id)!
  const hub=nodes.filter(n=>degree.get(n.s.id)!>1).sort((a,b)=>rank(a)-rank(b))[0]!
  // 动态扩建会重投影城界与跨区道路。区名锚点随原街区保留，携带实际引道和轮廓供简图复原。
  const footprint=l.terrain.boundary.map(world)
  overview.labels[l.id]=Object.assign(world(hub.p),{streets:streetsInDistrict,footprint})
  overview.outline[l.id]=footprint
  overview.roads.push(...streetsInDistrict)
}

// 从到达街开始循街踏勘，分岔原路折回。以真实线位而非台面编号的串联测转向，
// 同一对长街上游与下游两座桥也会留下不同的路线特征。
function itinerary(quarters:District[],roads:Connection[]){
  const table=new Map(quarters.flatMap(d=>d.nodes.map(v=>[v.s.id,{v,origin:d.layout.origin}] as const)))
  const neighbors=new Map<string,{id:string;to:string;line:V3[];kind:Connection['kind'];w:number}[]>()
  const attach=(c:Connection,origin?:V3)=>{
    const a=table.get(c.from.surface)!,b=table.get(c.to.surface)!
    const mid=origin?c.centerline.map(p=>translated(p,origin)):c.centerline
    const start=entryPath(a.v,relative(mid[0]!,a.origin)).map(p=>translated(p,a.origin))
    const end=entryPath(b.v,relative(mid.at(-1)!,b.origin)).map(p=>translated(p,b.origin))
    const line=[...start,...mid,...end.reverse()]
    for(const [from,to,path] of [[a,b,line],[b,a,line.slice().reverse()]] as const){
      const adj=neighbors.get(from.v.s.id)??[]
      adj.push({id:c.id,to:to.v.s.id,line:path,kind:c.kind,w:c.width})
      neighbors.set(from.v.s.id,adj)
    }
  }
  for(const {layout:l} of quarters)for(const c of l.connections)attach(c,l.origin)
  for(const c of roads)attach(c)
  const route:V3[]=[],used=new Set<string>(),actions:string[]=[]
  let crossings=0
  function trace(surface:string){
    for(const {id,to,line,kind,w} of neighbors.get(surface)??[]){
      if(used.has(id))continue
      used.add(id)
      const p=line[0]!,q=line.at(-1)!,h=q.y-p.y
      const t=Math.atan2(q.z-p.z,q.x-p.x)
      const via=table.get(to)!.v.s.kind
      if(kind==='bridge'||kind==='quaystep')crossings++
      actions.push(kind==='lift'?'吊升':kind==='bridge'?'过桥':kind==='quaystep'?'涉岸':
        h>.3?'登阶':h<-.3?'下阶':w>4?'过市':'穿巷',
        Math.cos(t)>.5?'东折':Math.cos(t)<-.5?'西折':Math.sin(t)>0?'南转':'北转')
      if(via==='plaza')actions.push('入市')
      else if(via==='boardwalk'||via==='quay')actions.push('沿水')
      else if(via==='catwalk'||via==='terrace')actions.push('绕坡')
      route.push(...line.slice(route.length?1:0))
      trace(to)
      route.push(...line.slice(0,-1).reverse())
    }
  }
  trace(quarters[0]!.layout.spawn.surface)
  return {route:route.filter((p,i,a)=>!i||planar(p,a[i-1]!)>.02),actions,crossings}
}

export function generateSettlementV4(seed:string,origin:string,template:Template){
  const {culture,ground,blueprint:base,form}=template
  const region=ground+'/'+culture,count=base.districts.length
  const serial=template.serial??code(seed+'/'+origin)
  const slot=structure('settlement',region,serial)
  const [terrain,family,focus,side,inn]=slot.digits
  const key=template.landform??eligible(ground,culture,count<=3)[terrain]!
  const land=landforms[key]
  if(!land)throw Error('未知地貌 '+key)
  const preferred=['straight','cross','ring','slope','canal','viaduct'].indexOf(form)
  const style=(family+Math.max(0,preferred))%6
  const plans=streetPlans[key]!
  const ordinal=template.serial??streetOrdinal(seed,serial)
  const cycle=streetCycle(key,plans,ordinal,template.recent??[])
  const lap=Math.floor(ordinal/plans.length)
  function generate(retry:number):{blueprint:Quarter;layout:CityLayoutV4;fingerprint:Signature}{
    const town:Quarter=structuredClone(base),id=seed+'/'+origin+'/'+key+'/'+retry
    // 首区沿地区序号轮换，内街各用一次未出场图纸。换批时重新排列，避免相邻重复。
    const chosen=[cycle[retry%6%cycle.length]!],pick=stream(id,'districts')
    let pool:string[]=[]
    while(chosen.length<count){
      if(!pool.length)pool=plans.filter(p=>p!==chosen.at(-1))
      chosen.push(pool.splice(pick(pool.length),1)[0]!)
    }
    const roadRoll=stream(id,'road'),parcels=stream(id,'parcel')
    const ps=origins(land!,count,style,side,stream(id,'height'))
    const scale=town.townScale??'town'
    const recipe=graph(ps,style,roadRoll)
    const sizes:Record<string,number>={outpost:14,camp:15,town:17,small_city:19}
    const targets=town.districts.map(q=>Math.min(24,(sizes[scale]??16)+parcels(6)+(q.id===town.entry?0:2)))
    const attempts=town.districts.map(()=>0)
    const roads:Connection[]=[],overview:CityLayoutV4['overview']={roads:[],labels:{},outline:{}}
    const quarters:District[]=[],cuts:Lot[][]=[]
    // 在原结构槽内重选局部街坊。每轮按同一子流复建未动的街道，旧的跨区预留不会叠加。
    for(const [i,d] of town.districts.entries()){
      d.center=ps[i]!;d.level=Math.round(d.center.y/1.5)+0;d.adj=[]
      d.terrainProfile=key
    }
    for(let round=0;;round++){
      if(round>=24){
        if(retry<30)return generate(retry+6)
        throw Error(town.id+' · '+key+' 街道净空或连续门面不足')
      }
      let reroute=false
      quarters.length=0;roads.length=0;cuts.length=0
      for(const [i,d] of town.districts.entries()){
        const split=lap!==0&&(i===0||chosen.indexOf(chosen[i]!)!==i)&&attempts[i]!<6
        const district=quarter(id+'/'+i+'/route'+attempts[i],d,land!,key,(style+i)%6,(side+i)%4,slot.index+3*i,chosen[i]!,split)
        if(!district){attempts[i]!++;reroute=true;break}
        quarters.push(district)
      }
      if(reroute)continue
      const taken:Lane[]=[]
      for(const [i,d] of quarters.entries()){
        if(d.lanes.some(r=>!available(r,taken))){attempts[i]!++;reroute=true;break}
        taken.push(...d.lanes)
      }
      if(reroute)continue
      for(const [i,[a,b]] of recipe.entries()){
        const c=road(quarters[a]!,quarters[b]!,i,land!.water!==null||key==='L07',style,quarters,taken)
        if(!c){attempts[a]!++;attempts[b]!++;reroute=true;break}
        roads.push(c)
      }
      if(reroute)continue
      for(const [i,d] of quarters.entries()){
        const lots=makeLots(d,id+'/'+i,targets[i]!,culture,scale,d.layout.id!==town.entry)
        if(lots.length<14){attempts[i]!++;reroute=true}
        cuts.push(lots)
      }
      if(!reroute)break
    }
    town.roads=[]
    for(const [i,[a,b]] of recipe.entries()){
      const start=town.districts[a]!,end=town.districts[b]!,c=roads[i]!
      start.adj.push(end.id);end.adj.push(start.id)
      town.roads.push({from:start.id,to:end.id,width:c.width,kind:c.kind})
      const layer=(q:District,id:string)=>q.nodes.find(n=>n.s.id===id)!.s.layer
      overview.roads.push({id:c.id,poly:c.centerline.map(({x,z})=>({x,z})),
        layers:[layer(quarters[a]!,c.from.surface),layer(quarters[b]!,c.to.surface)]})
    }
    const layout:CityLayoutV4={cityId:town.id,layoutVersion:4,topology:key+' · '+land!.name+' · '+form,
      districts:{},roads,overview,legacy:{doors:{},anchors:{}}}
    const graphNodes:V3[]=[],edges:Edge[]=[],angles:number[]=[]
    const trade=stream(id,'trade')
    // 每片原有门牌保持在本区。旅舍、铺面优先占临街的长段，其余房屋只用 infill 门牌。
    const ownership=quarters.map(q=>[...town.buildings,...town.properties].filter(o=>o.district===q.layout.id))
    const inns=town.buildings.filter(b=>b.facilities.includes('inn'))
    const innId=land!.inn[(inn+code(culture+'/'+(town.buildings[1]?.kind??'')))%3]!
    inns.forEach((b,i)=>Object.assign(b,{innTopology:'N'+String((Number(innId.slice(1))-1+5*i)%12+1).padStart(2,'0')}))
    const recent=(template.recent??[]).flatMap(v=>v.street?[v.street]:[])
    const programs=new Map<string,StreetPrint>()
    // 入口先选，避免区数组顺序影响地区历史。其它街区接着轮换同一行业的不同工序。
    for(const district of [town.entry,...town.districts.map(x=>x.id).filter(x=>x!==town.entry)]){
      const program=streetProgram(id+'/'+district,key,recent,land!.water!==null)
      programs.set(district,program)
      recent.push(program)
    }
    for(const [i,d] of quarters.entries()){
      const district=town.districts[i]!,l=d.layout
      const owners=ownership[i]!,lots=cuts[i]!
      if(lots.length<owners.length)throw Error(l.id+' · 门牌多于街面')
      const order=lots.map(lot=>({lot,score:trade(40)+(lot.streetWall?22:0)+planar(lot.footprint[2]!,lot.footprint[3]!)}))
      l.lots=order.sort((a,b)=>b.score-a.score).map(o=>o.lot)
      for(const [k,lot] of l.lots.entries()){
        const owner=owners[k]
        angles.push(Math.PI/2-lot.yaw)
        if(owner){
          lot.owner=owner.id;lot.door!.room=primaryRoomId(owner.id)
          lot.hookId='tier' in owner?hookIdForProperty(owner.id):hookIdForBuilding(owner.id)
        }else{
          delete lot.door
          lot.facade.bays=[infill(lot,key,scale,id)]
        }
      }
      for(const gate of town.gates.filter(g=>g.district===l.id)){
        const n=d.nodes[(side*2+focus)%d.nodes.length]!
        l.gates.push({gateId:gate.id,surface:n.s.id,at:{...n.p},facing:side*Math.PI/2})
        l.spawn={at:{...n.p},surface:n.s.id,facing:side*Math.PI/2}
      }
      const landmark=(town as Atlas&{coreLandmark?:string}).coreLandmark??'arch.clockTower'
      const outline=decorate(d,land!,focus,side,landmark,id+'/'+i,culture,scale,programs.get(l.id)!)
      varyNeighbors(l.lots,id)
      survey(d,roads,overview)
      district.width=2*Math.max(...outline.map(q=>Math.abs(q.x)));district.depth=2*Math.max(...outline.map(q=>Math.abs(q.z)))
      layout.districts[l.id]=l
      const offset=graphNodes.length
      for(const n of d.nodes)graphNodes.push(translated(n.p,l.origin))
      for(const [a,b] of d.edges)edges.push([a+offset,b+offset])
    }
    const surfaceIds=quarters.flatMap(d=>d.nodes.map(n=>n.s.id))
    for(const c of roads)edges.push([surfaceIds.indexOf(c.from.surface),surfaceIds.indexOf(c.to.surface)])
    const fingerprintValue=fingerprint({edges,nodes:graphNodes,angles,...itinerary(quarters,roads)})
    fingerprintValue.street=programs.get(town.entry)!
    fingerprintValue.settlement={form:key,districts:quarters.map((d,i)=>
      districtPrint(chosen[i]!,d.nodes.map(n=>[n.point(0),n.point(1)])))}
    const boundary=hull(Object.values(overview.outline).flat())
    layout.civilization=boundary.map(p=>add(p,unit(Math.atan2(p.x,p.z)),3))
    town.levels=new Set(graphNodes.map(p=>p.y)).size
    Object.assign(town,{lotVersion:2,layoutVersion:4,layoutV4:layout,layoutSerial:serial,structure:slot.index,landform:key,
      innTopology:innId,signature:fingerprintValue})
    return {blueprint:town,layout,fingerprint:fingerprintValue}
  }
  return chooseLayout(template.recent??[],generate)
}
