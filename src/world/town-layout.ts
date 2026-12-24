import { randomFrom } from '../furniture.ts';
import { axis, buildPassage, type Cover } from './passage.ts';
import { opposite } from './scene.ts';
import { located, type Waterway } from './scene-surfaces.ts';
import { halfDepth, halfWidth, type Deck, type Point, type Side, type Space } from './space.ts';
import type { Site } from './map.ts';

// 地区格只管邻接。路幅、河宽、岸高和单栋进深在本地排，不把内景按街面等比缩放。
export const districtNames={
  gate:'城门',avenue:'主街',market:'集市',bridge:'桥头',quay:'河岸码头',arcade:'沿街敞廊',lane:'后巷',
};
export type District=keyof typeof districtNames;
export const townOrigin=(x:number,y:number):Point=>({x:x*32,y:0,z:y*32});
export const compass:Side[]=['north','east','south','west'];

// 沿城门向内生长，市集的侧巷与主街围出街坊。留一面临街地块给抵达后提出的新去处。
export function streetPlan(seed:string) {
  const roll=randomFrom(seed+'/streets');
  const along=compass[roll(4)]!,flank=compass[(compass.indexOf(along)+(roll(2)?1:3))%4]!;
  const [dx,dy]=axis[along],[tx,ty]=axis[flank];
  // 负向街轴乘零会产生 -0。持久化前就使用唯一的格点零值，保证原状态能无损重放。
  const slot=(a:number,b=0)=>({x:a*dx+b*tx+0,y:a*dy+b*ty+0});
  const rows:{district:District;from:District;x:number;y:number}[]=[];
  function extend(district:District,from:District,a:number,b=0) {
    rows.push({district,from,...slot(a,b)});
  }
  const market=2+roll(2);
  extend('avenue','gate',1);
  if (market>2) extend('lane','avenue',2);
  extend('market',market>2?'lane':'avenue',market);
  extend('bridge','market',market+1);
  extend('quay','bridge',market+2);
  extend('arcade','market',market,1);
  // 两条街沿各自墙面开门，通向同一栋有前后门的楼。
  return {along,flank,rows,market,slot,gate:slot(0),wild:slot(-1),inn:slot(0,-1),
    reserved:slot(0,1),shop:slot(market+1,1),extra:roll(2)?slot(market,-1):null};
}

export function streetBlock(site:Site,district:District) {
  site.district=district;
  const d=site.space.decks[0]!,roll=randomFrom(site.id+'/front');
  d.purpose=districtNames[district];
  d.halfWidth=district==='market'?8:6+roll(2);
  d.halfDepth=district==='market'?7:6+roll(2);
  if (district==='market') {
    (site.space.covers??=[]).push({x:-3,y:9,z:0,kind:'canopy',width:5,depth:2*d.halfDepth-2});
  }
}

export const reach=(d:Deck,side:Side)=>axis[side][0]?halfWidth(d):halfDepth(d);
export const margin=(d:Deck,side:Side,offset=0)=>located(d,side,offset,reach(d,side));
export const dimensions=(side:Side,across:number,along:number)=>
  axis[side][0]?{width:along,depth:across}:{width:across,depth:along};

// 同段的上桥从街台一直铺到对岸接缝。梯脚与上层门槛正对，两层共用投影、各有实际落脚面。
// 河床占桥跨末端，临水的低岸沿桥下贯通。下行只能走真正的梯段。
export function waterfront(site:Site,along:Side,flank:Side) {
  const space:Space & {stream?:Waterway}=site.space;
  const high=space.decks[0]!,side=opposite[flank];
  const bank:Deck={x:high.x,y:high.y-10,z:high.z,id:'bank',name:'桥下步道',style:'terrace',
    halfWidth:axis[along][0]?3:halfWidth(high),halfDepth:axis[along][1]?3:halfDepth(high),
    layout:{version:2,items:[],fallback:false}};
  const steps=buildPassage(margin(bank,side),side,'stairs').steps;
  space.decks.push(bank);
  space.links.push({from:high.id,to:bank.id,way:'down',side,access:'stairs',broad:true,path:steps.map(s=>s.p).reverse()});
  const road=Object.entries(high.extensions??{}).find(([,path])=>path.length &&
    path[0]!.x===margin(high,along).x+axis[along][0] && path[0]!.z===margin(high,along).z+axis[along][1]);
  if (!road || road[1].length<5) throw new Error('桥前没有连续的岸台');
  const [id,span]=road;
  const crossing:Cover={...located(span[0]!,along,0,(span.length-1)/2),
    ...dimensions(along,3,span.length),kind:'bridge'};
  // 桥头到最后一格都能靠边走。跨段仍从中央的双向门槛离开。
  high.extensions![id+'/edges']=span.flatMap(p=>[located(p,along,-1,0),located(p,along,1,0)]);
  const width=3+randomFrom(site.id+'/channel')(2);
  const river=located(span.at(-1)!,along,0,-(width-1)/2);
  space.stream={...river,y:bank.y-1,bed:bank.y-4,flow:flank,crossing,
    ...dimensions(along,2*reach(bank,flank)+16,width)};
  (space.covers??=[]).push(crossing);
  const walk:Point[]=[];
  for (let i=reach(bank,along)+1;i<=reach(high,along)+span.length-width;i++) {
    const half=i>reach(high,along)?reach(bank,flank):1;
    for (let j=-half;j<=half;j++) walk.push(located(bank,along,j,i));
  }
  bank.extensions={towpath:walk};
}

// 铺宽入口和巷道，最末一格收回到能双向跨越的接缝。桥面本身的跨度由 waterfront 单列。
export function pave(site:Site,id:string,side:Side) {
  const d=site.space.decks[0]!,paths=d.extensions;
  if (!paths || !paths[id]?.length) return;
  const spine=paths[id];
  if (site.district==='arcade') {
    // 从街口到拐角再转向市集。两条檐面在中央方板外共边，不占铺门一侧的净空。
    const over=site.space.covers??=[];
    if (!over.length) over.push({x:d.x,z:d.z,y:d.y+9,kind:'canopy',width:3,depth:3});
    const length=reach(d,side)-1;
    over.push({...located(d,side,0,1.5+length/2),...dimensions(side,3,length),y:d.y+9,kind:'canopy'});
  }
  paths[id+'/edges']=spine.slice(0,-1).flatMap(p=>[located(p,side,-1,0),located(p,side,1,0)]);
}

import type { Atlas, Block, Road } from './cities/types.ts'
import type { CityInfillLot } from './doors.ts'
import { block, delta, foot, invariant } from './cities/types.ts'
import { hookIdForDistrict } from './contracts.ts'

// 街区局部坐标。首点必须接入整数街格，其余节点落在实际踏面或平台上。
// 纵向为 z，横向为 x。转入另一街区的通道另用 cityRoad，不把吊笼接成斜坡。
export type StreetSteps={width:number;path:Point[]}
type Flight=[end:number,height:number,count?:number]
const quaySteps:Record<string,[number,number[],number?]>={
  // 水深、南堤梯位、侧堤朝向（0 为东、西两侧）。
  bridge_west:[2,[-12,12],1],customs_row:[2.2,[-12,12]],dry_docks:[2,[-34,34]],
  shipyard:[2,[-12,12],-1],fish_market:[2,[-12,12]],sailors_row:[2,[-12,12],1],
  warehouses:[2,[-4,4],1],breakwater:[2,[0,-28],0],bilge_slums:[2,[-18,18]],
  salvage_beach:[1.4,[20],-1]
}
export function streetSteps(d:Block):StreetSteps[]{
  if(d.layoutV4)return d.layoutV4.connections.flatMap(c=>c.steps?[{width:c.width,path:c.steps.anchors}]:[])
  const out:StreetSteps[]=[],hd=d.depth/2,hw=d.width/2
  const [city,kind,name]=d.id.split('.')
  // 南岸两处踏步与 arch.quaySteps 的十块踏面中心对齐。第一格接整米堤沿。
  if(city==='gen'&&kind==='s'&&(['harbor','harbor_slope'].includes(d.terrainProfile??'')||
    townForms.canal!.includes(d.streetLayout??''))){
    for(const sign of [-1,1]){
      const x=sign*(Math.round(d.width*.28)-4)
      const path=[foot(x,0,hd)]
      for(let i=0;i<10;i++)path.push(foot(x,-18*i/100+0,hd+(2+4*i)/10))
      out.push({width:3.4,path})
    }
    return out
  }
  if(kind!=='d'||!name||name.startsWith('new_'))return out
  const round=(n:number)=>Math.round(n*1e5)/1e5
  function line(lane:number,start:number,width:number,sections:Flight[],across=false){
    const at=(u:number,y:number)=>across?foot(round(u),round(y),lane):foot(lane,round(y),round(u))
    const path=[at(start,0)]
    let low=0
    for(const [end,high,n=Math.ceil(Math.abs(end-start))] of sections){
      for(let i=1;i<=n;i++)path.push(at(start+(end-start)*i/n,low+(high-low)*i/n))
      start=end;low=high
    }
    out.push({width,path})
  }
  if(city==='yoimi'){
    const harbor=name==='harbor_town',pier=name==='pier_ocean'
    const sea=harbor||pier||name==='concession'
    const festive=harbor||['soba_alley','lantern_slope','rain_alleys','hanamachi','tram_terminus','concession'].includes(name)
    // 鸟居前有两跑，门下有平段，北侧石阶落回街心。保留每一级，允许走到中途转身。
    if(harbor)line(0,-5,6.4,[[-5.2,0],[-6.78,.65,3],[-7,.65],[-7.02,.65],[-8.6,1.45,3],
      [-9,1.45],[-9.62,1.45],[-12.5,0,6],[-13,0]])
    for(const side of [-1,1]){
      if(!pier){
        const start=festive?5.2:4.6,turn=harbor?6.91:6.18
        line(side*10.5,-Math.floor(start),2.12,[[-start,0],[-turn,festive ? .65 : .55,3],[-7.57,harbor?1.45:1.35,3]])
        const south=harbor?5.2:4.6
        line(side*7.525,Math.floor(south),2.82,harbor?
          [[south,0],[6.29,-.45,3],[6.64,-.45],[7.32,-.95,3],[7.56,-.95]]:
          [[south,0],[6.45,-.45,3],[6.8,-.45]])
      }
      // 外沿两级石垣分列过街口左右，中间净宽留给跨街坡道。
      for(const sign of sea?[-1]:[-1,1]){
        const a=sign<0?1.5:-1.6,b=sign<0?3.3:-3.4
        line(side*5,sign*hd,3.4,[[sign*(hd+4.45),a,7],[sign*(hd+10.7),a],
          [sign*(hd+15.15),b,8],[sign*(hd+21),b]])
      }
      if(sea)line(side*24,hd-1,4.2,[[hd-.3,-.04],[hd+2.9,-1.44,5]])
    }
  }
  if(city==='blackwell'&&(name==='riverside_low'||name==='tenth_arch')){
    for(const x of [-24,24])line(x,hd-8,5.4,[[hd-7.4,-.05],[hd-4,-1.45,5]])
  }
  const quay=city==='ashport'&&quaySteps[name]
  if(quay){
    const [drop,xs,side]=quay
    const steps=(edge:number,dir:number):Flight[]=>[[edge+dir*.35,-drop/14],[edge+dir*3.83,-13*drop/14,6]]
    for(const x of xs)line(x,hd,3.6,steps(hd,1))
    if(side!==undefined)for(const dir of side?[side]:[-1,1])line(hd-11,dir*hw,3.6,steps(dir*hw,dir),true)
  }
  return out
}

import { pathOf, pathLength, relative, reverse, transformConnection } from './space3d/connection.ts'
import type { Connection } from './space3d/types.ts'

// 接缝按两侧街心线裁剪。网格只规定朝向，净跨、起点、终点均从实际承载面反推。
export function cityRoad(city:Atlas,road:Road) {
  const a=block(city,road.from),b=block(city,road.to)
  if(city.compiledV4){
    const inA=(id:string)=>a.layoutV4!.surfaces.some(s=>s.id===id)
    const inB=(id:string)=>b.layoutV4!.surfaces.some(s=>s.id===id)
    const c=city.compiledV4.roads.find(c=>road.connectionId?road.connectionId===c.id:inA(c.from.surface)&&inB(c.to.surface)||inB(c.from.surface)&&inA(c.to.surface))
    invariant(c,'缺少街区连接件。')
    const backward=!inA(c.from.surface)
    const connection=transformConnection(backward?reverse(c):c,p=>relative(p,a.center))
    const start=connection.from.at,end=connection.to.at,path=pathOf(connection)
    return {...road,cityId:city.id,architectureStyle:city.architectureStyle,landmarkModel:hookIdForDistrict(a.id),
      interiorTheme:b.role,start,end,path,clearance:c.clearance,shaft:['lift','winch','ladder'].includes(c.kind),
      steps:!!c.steps,folded:['switchback','dogleg','spiral'].includes(c.kind),run:pathLength(path),rise:end.y-start.y,
      connection,blocked:backward&&!!c.oneWay}
  }
  const v=delta(b.center,a.center),dx=Math.sign(v.x),dz=Math.sign(v.z)
  invariant(Math.abs(dx)+Math.abs(dz)===1,'跨段通路必须经过相向的街口。')
  const start=foot(dx*a.width/2,0,dz*a.depth/2)
  const end=foot(v.x-dx*b.width/2,v.y,v.z-dz*b.depth/2)
  const gap=Math.hypot(end.x-start.x,end.z-start.z),height=Math.abs(v.y)
  invariant(gap>0&&road.width>=2,'接缝缺少落脚平台。')
  const shaft=['winch','lift','ladder'].includes(road.kind)
  const steps=road.kind==='stairs'&&height>0
  const count=steps?Math.ceil(height/.18):Math.max(1,Math.ceil(gap))
  const at=(fraction:number,h:number)=>foot(start.x+dx*gap*fraction,h,start.z+dz*gap*fraction)
  const folded=steps&&gap/count<.24
  const path=shaft?[start,at(.5,0),at(.5,v.y),end]:folded?[]:
    Array.from({length:count+1},(_,i)=>at(i/count,v.y*i/count))
  if(folded){
    const leg=Math.ceil(count/3)
    invariant((gap-4)/leg>=.24&&road.width>=6,'净跨放不下三跑实踏步。')
    path.push(start)
    for(let j=0;j<3;j++)for(let i=0;i<=leg;i++){
      const ratio=j===1?1-i/leg:i/leg
      const p=at((2+(gap-4)*ratio)/gap,(j+i/leg)*v.y/3)
      path.push(foot(p.x-dz*(j-1)*1.8,p.y,p.z+dx*(j-1)*1.8))
    }
    path.push(end)
  }
  return {...road,cityId:city.id,architectureStyle:city.architectureStyle,landmarkModel:hookIdForDistrict(a.id),
    interiorTheme:b.role,start,end,path,connection:undefined as Connection|undefined,blocked:false,clearance:2.8,shaft,steps,folded,run:gap,rise:v.y}
}

// 保持六种街网提案的名称稳定。落地时细分为不同的平面骨架、层级和过街方式。
export const townForms:Record<string,string[]>={
  straight:['mill_rows','ore_spine','arc_lane'],
  cross:['cross_market','radial_plaza','rebuilt_keep'],
  ring:['sun_court','pit_ring'],
  slope:['stepped_fields','lantern_slope'],
  canal:['canal_mesh','crescent_bay','twin_islands'],
  viaduct:['cedar_hold','cliff_walk']
}
export type GridPitch={x:number;z:number}
const defaultPitch={x:132,z:108}
type Cell=[x:number,z:number,level?:number]
// 每个前缀都连通。环城先闭四边，再分配奇数余下的一座门楼。
function court(n:number):Cell[]{
  const w=n>=8?Math.floor(n/2)-1:2,h=n>=8?3:2
  const cells:Cell[]=[]
  for(let i=0;i<w;i++)cells.push([i,0])
  for(let j=1;j<h;j++)cells.push([w-1,j])
  for(let i=w-2;i>=0;i--)cells.push([i,h-1])
  for(let j=h-2;j>0;j--)cells.push([0,j])
  for(let x=-1;cells.length<n;x--)cells.push([x,0])
  return cells
}

function townCells(form:string,n:number):Cell[]{
  const sequence=(fn:(i:number)=>Cell)=>Array.from({length:n},(_,i)=>fn(i))
  const arm=(i:number):Cell=>{
    const r=Math.ceil(i/4)
    return i===0?[0,0]:([[r,0],[0,r],[-r,0],[0,-r]] as Cell[])[(i-1)%4]!
  }
  switch(form){
    case 'sun_court':case 'pit_ring':{
      const rim=court(n)
      return sequence(i=>{
        const [x,z]=rim[i]!
        return [x,z,form==='pit_ring'?Math.max(0,3-Math.min(3,Math.abs(x)+z)):0]
      })
    }
    case 'radial_plaza':return sequence(i=>i<5?arm(i):i<9?
      [i<7?1:-1,i%2?1:-1]:arm(i-4))
    case 'rebuilt_keep':{
      // 缺墙的旧内堡，跨出残垣后往山脚两侧续街。
      const wall:Cell[]=[[0,0],[1,0],[1,1],[1,2],[0,2],[-1,2],[-1,1],[2,0,1],[2,-1,1],[3,-1,1]]
      return sequence(i=>wall[i]??[-2-(i-wall.length),1])
    }
    case 'cross_market':case 'cross':return sequence(arm)
    case 'stepped_fields':return sequence(i=>[Math.floor(i/3),i%3,i%3])
    case 'lantern_slope':case 'slope':return sequence(i=>[Math.ceil(i/2),Math.floor(i/2),i])
    case 'cedar_hold':return sequence(i=>{
      const row=Math.floor(i/3),branch=i%3
      return branch===1?[row*2,row%2?-1:1,2]:[row*2+(branch===2?1:0),0,0]
    })
    case 'cliff_walk':return sequence(i=>[Math.floor(i/2),i%2,(i%2)+Math.floor(i/6)])
    case 'canal_mesh':return sequence(i=>[Math.floor(i/2),i%2])
    case 'twin_islands':return sequence(i=>[Math.floor(i/3),[0,1,-1][i%3]!])
    case 'crescent_bay':return sequence(i=>{
      // 两座岬角向同一侧收拢，湾口留海；第二段起隔河接两岸。
      const turn=Math.max(1,Math.floor(n/4)),far=Math.max(turn+1,n-1-turn)
      return i<=turn?[0,i]:i<=far?[i-turn,turn]:[far-turn,turn-(i-far)]
    })
    case 'arc_lane':return sequence(i=>[Math.min(i,Math.floor(n/2)),Math.max(0,i-Math.floor(n/2))])
    case 'ore_spine':return sequence(i=>[Math.floor((i+1)/2),i>0&&i%2===0?(i%4?1:-1):0,i%2?0:i?1:0])
    case 'mill_rows':return sequence(i=>[i,0])
    // 保留最小扩展包 atlas() 的旧网格。
    case 'ring':case 'viaduct':return sequence(i=>[Math.floor(i/2),i%2,form==='viaduct'?i%2:0])
    case 'canal':return sequence(i=>[i%3,Math.floor(i/3)])
    default:return sequence(i=>[i,0])
  }
}

export function settlementGrid(layout:string,n:number,roll:(n:number)=>number,pitch=defaultPitch) {
  const turn=roll(4),flip=roll(2)?1:-1
  return townCells(layout,n).map(([x,z,level=0])=>{
    let a=x,b=z*flip
    for(let i=0;i<turn;i++) [a,b]=[-b,a]
    return {x:a*pitch.x+0,z:b*pitch.z+0,level}
  })
}

export function connectGrid(districts:Block[],layout:string,pitch=defaultPitch) {
  const roads:Road[]=[]
  const water=townForms.canal!.includes(layout),high=layout==='viaduct'||townForms.viaduct!.includes(layout)
  const acrossX=water&&districts[1]?.center.x!==districts[0]?.center.x
  for(const [index,end] of districts.entries())for(const start of districts.slice(0,index)){
    const dist=Math.abs(start.center.x-end.center.x)/pitch.x+Math.abs(start.center.z-end.center.z)/pitch.z
    if(dist!==1)continue
    const bridge=(water||layout==='canal')&&(acrossX?start.center.x!==end.center.x:start.center.z!==end.center.z)
    const kind=bridge?'bridge':start.level===end.level?(high?'gallery':'street'):
      high||layout==='ore_spine'?'lift':index%2?'stairs':'ramp'
    for(const [a,b] of [[start,end],[end,start]] as const){
      a.adj.push(b.id)
      if(a.level!==b.level)(a.verticalLinks??=[]).push({to:b.id,kind})
    }
    roads.push({from:start.id,to:end.id,kind,width:bridge?4:high?3.6:6})
  }
  return roads
}

export type TownAtlas=Atlas & {
  cultureCityId?:string; streetLayout?:string; townScale?:string; lotVersion?:number
  coreLandmark?:string; squareModel?:string
}
type Front={id:string;at:Point;yaw:number;solid:CityInfillLot['solid']|null;door:{outside:Point}|null}
type TownLot=CityInfillLot & {fixture?:string}

// 在 cityFronts 返回之前一次排定。门前、寻路、居民和渲染都用这里的实尺矩形。
// 不按当前店铺数平分面宽，扩建占用下一空位时不移动原有门牌。
export function settlementFronts<T extends {doors:Front[];infill:CityInfillLot[]}>(city:TownAtlas,d:Block,result:T){
  const {cultureCityId,coreLandmark,townScale,squareModel}=city
  const meta={cultureCityId,coreLandmark,townScale,squareModel}
  // 已游历的街区不能把旧档中的脚点、门址或道路改进新墙内。
  if(!city.lotVersion)return {...result,...meta}
  const roll=randomFrom(d.id+'/frontage')
  const form=d.streetLayout??city.streetLayout??'mill_rows'
  const square=['sun_court','radial_plaza','cross_market','pit_ring','rebuilt_keep'].includes(form)
  const water=townForms.canal!.includes(form)
  const compact=townScale==='outpost'||townScale==='camp'
  const hw=d.width/2,hd=d.depth/2
  const alley=square?4:compact?2:3
  const frontage=hw-5-alley
  const west=roll(2)?1:-1
  const plots=Array.from({length:8},(_,n)=>{
    const outer=n>=4
    const sx=n%4===0||n%4===3?west:-west,sz=n%2?1:-1
    const half=Math.floor(frontage/2)
    const width=outer?frontage-half:half
    const edge=outer?4+half+alley:4
    const lane=sz<0?(square?10:8):water?10:square?9:6
    const front=outer?(square?6:lane-1+roll(3)):lane+roll(2)
    const back=hd-1-(water&&sz>0?2:0)
    const turn=outer&&(square||form==='cedar_hold'||form==='arc_lane')
    const x=sx*(edge+width/2),z=sz*(front+back)/2
    const at=turn?foot(sx*edge,0,Math.round(z)):foot(Math.round(x),0,sz*front)
    // 偶数/奇数开间都把门落在整数格；保留半格滴水檐和两间之间的侧巷。
    const solid={x:turn?x:at.x,z:turn?at.z:z,width:width-.5,depth:back-front-.5}
    const yaw=turn?-sx*Math.PI/2:sz>0?Math.PI:0
    const outside=turn?foot(at.x-sx,0,at.z):foot(at.x,0,at.z-sz)
    return {at,solid,yaw,outside}
  })
  const doors=result.doors.map((row,n)=>{
    const {at,yaw,solid,outside}=plots[n]!
    return {...row,at,yaw,solid,door:row.door?{...row.door,outside}:null}
  })
  const fill=townScale==='outpost'?3:townScale==='camp'?4+roll(2):water?5+roll(2):square?7+roll(2):6+roll(3)
  const infill:TownLot[]=[]
  for(let n=doors.length;n<fill;n++){
    const {at,yaw,solid}=plots[n]!
    const low=at.z>0||compact
    infill.push({id:d.id+'.infill.'+n,at,yaw,solid,stories:low?1:2+roll(2),variant:roll(6),lowFront:low})
  }
  // 码头空角、林寨与残垒留给公用堆场；扩铺只替换对应编号的场地。
  if(!compact&&(water||form==='cedar_hold'||form==='rebuilt_keep')){
    for(let n=Math.max(doors.length,fill);n<8;n++){
      const {solid,yaw}=plots[n]!
      const at=foot(solid.x,0,solid.z)
      infill.push({id:d.id+'.yard.'+n,at,yaw,solid,stories:0,variant:n,fixture:'yard'})
    }
  }
  // 摊、灯座和井台也占地。±3m 十字消防道和门前一格不占，居民按同一清单避让。
  function fixture(kind:string,x:number,z:number,width:number,depth:number){
    infill.push({id:d.id+'.court.'+infill.length,at:foot(x,0,z),yaw:z<0?0:Math.PI,solid:{x,z,width,depth},
      fixture:kind,stories:0,variant:roll(6)})
  }
  const plaza=d.id===city.entry||square
  const focal=form==='rebuilt_keep'?'nature.mileStele':plaza?squareModel:'street.guildBoard'
  const bazaar=roll(2)?1:-1
  fixture(focal??'street.drawWell',-5.5*bazaar,square?-6:-5,3.6,3.6)
  const trade=water&&d.id!==city.entry?'dock':form==='ore_spine'?'smithy':form==='cedar_hold'?'nursery':'market'
  fixture(trade,5.5*bazaar,square?-5.5:-4.75,4,3)
  if(!compact){
    fixture(water?'street.quayBitts':'street.streetPlanter',-5.5*bazaar,4.25,3,1.5)
    fixture('lamp',5*bazaar,4,1.2,1.2)
    for(const sign of [-1,1]){
      const x=sign*(4+Math.floor(frontage/2)+alley/2)
      fixture(form==='ore_spine'||form==='pit_ring'?'street.oreCart':'street.coveredWagon',x,-4.5,4.8,2.4)
    }
  }
  return {...result,...meta,doors,infill} as T & typeof meta
}
