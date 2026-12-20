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
import { block, delta, foot, invariant } from './cities/types.ts'
import { hookIdForDistrict } from './contracts.ts'

// 接缝按两侧街心线裁剪。网格只规定朝向，净跨、起点、终点均从实际承载面反推。
export function cityRoad(city:Atlas,road:Road) {
  const a=block(city,road.from),b=block(city,road.to)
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
    interiorTheme:b.role,start,end,path,clearance:2.8,shaft,steps,folded,run:gap,rise:v.y}
}

// 中小聚落的朝向来自种子，通道来自地形。环路最后一边在两排尽头闭合。
export function settlementGrid(layout:string,n:number,roll:(n:number)=>number) {
  const turn=roll(4),flip=roll(2)?1:-1
  const rotate=([x,z]:number[])=>{
    let a=x!,b=z!*flip
    for(let i=0;i<turn;i++) [a,b]=[-b,a]
    return {x:a*132+0,z:b*108+0}
  }
  return Array.from({length:n},(_,i)=>{
    const arm=Math.ceil(i/4)
    const raw=layout==='cross'?(i?[[arm,0],[0,arm],[-arm,0],[0,-arm]][(i-1)%4]!:[0,0]):
      layout==='ring'?[Math.floor(i/2),i%2]:
      layout==='canal'?[i%3,Math.floor(i/3)]:
      layout==='slope'?[Math.ceil(i/2),Math.floor(i/2)]:
      layout==='viaduct'?[Math.floor(i/2),i%2?1:0]:[i,0]
    const level=layout==='slope'?i:layout==='viaduct'?i%2:0
    return {...rotate(raw),level}
  })
}

export function connectGrid(districts:Block[],layout:string) {
  const roads:Road[]=[]
  for(const [index,end] of districts.entries())for(const start of districts.slice(0,index)){
    const dist=Math.abs(start.center.x-end.center.x)/132+Math.abs(start.center.z-end.center.z)/108
    if(dist!==1)continue
    const kind=layout==='canal'&&start.center.z!==end.center.z?'bridge':
      start.level===end.level?(layout==='viaduct'?'gallery':'street'):layout==='viaduct'?'lift':index%2?'stairs':'ramp'
    for(const [a,b] of [[start,end],[end,start]] as const){
      a.adj.push(b.id)
      if(a.level!==b.level)(a.verticalLinks??=[]).push({to:b.id,kind})
    }
    roads.push({from:start.id,to:end.id,kind,width:kind==='bridge'?4:6})
  }
  return roads
}

