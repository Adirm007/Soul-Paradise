import * as T from '../three.module.js';
import {createCityKit,disposeCityKit,hd2dMaterial,disposeCityMaterial,cityMaterials} from './city-kit-base.js';
import {extras,modelSpec,acquireSurface} from './models.js';
import {settlementField} from '../landscape.js';
import {terrainPlan,stepsOf,surfaceY,onSurface,inRing,ringBounds,stableCode} from './layout.js';

const regional={
  alden:['aldenLoessWall','aldenPlinth','aldenRoofOchre','laneAlden','laneAlden','cobble','sandstone'],
  ashport:['granite','weatheredStone','ashportRoofZinc','ashportFloorDeck','laneAshport','granite','wetCobble'],
  velk:['velkIceBrick','granite','velkRoofSnow','velkFloorGrate','laneVelk','granite','velkFloorGrate'],
  kalmor:['kalmorBasaltCol','basalt','kalmorRoofIron','kalmorFloorPlate','laneKalmor','basalt','kalmorFloorPlate'],
  sylvane:['sylvaneCarvedCedar','sylvaneMossFoot','sylvaneRoofBark','sylvaneFloorRing','laneSylvane','cedarWood','boardwalk'],
  blackwell:['blackwellShale','blackwellDampFoot','blackwellRoofSlate','wetCobble','laneBlackwell','wetCobble','blackwellDampFoot'],
  mornhall:['mornhallCutRock','blackwellShale','mornhallRoofCage','mornhallFloorShale','laneMornhall','granite','slate'],
  yoimi:['yoimiRedBrick','yoimiIshigaki','yoimiBlackTile','yoimiFloorTatamiEdge','laneYoimi','weatheredStone','granite']
};
// 两种坡肩、断面岩层、坡脚。地貌优先于聚落借用的建筑文化。
const slopeDefaults={
  L01:['strataRock','lichenRock','blackwellShale','weatheredStone'],
  L02:['lichenRock','riverPebble','strataRock','blackwellDampFoot'],
  L03:['sandRipple','riverPebble','strataRock','tidalWet'],
  L04:['sandRipple','strataRock','ochreCliff','lichenRock'],
  L05:['ash','kalmorSlagFoot','kalmorBasaltCol','blackwellShale'],
  L06:['blackwellShale','lichenRock','mornhallCutRock','blackwellDampFoot'],
  L07:['weatheredStone','lichenRock','blackwellShale','blackwellDampFoot'],
  L08:['sylvaneMossFoot','sandRipple','lichenRock','tidalWet'],
  L09:['sylvaneMossFoot','fenMud','lichenRock','mossJoint'],
  L10:['fenMud','sylvaneMossFoot','lichenRock','blackwellDampFoot'],
  L11:['snowSlush','snow','blackwellShale','blackwellDampFoot'],
  L12:['weatheredStone','sandRipple','ashportTarGranite','tidalWet'],
  L13:['strataRock','ash','mornhallCutRock','blackwellShale'],
  L14:['sylvaneMossFoot','mud','lichenRock','blackwellDampFoot'],
  L15:['strataRock','sandRipple','ochreCliff','kalmorSlagFoot'],
  L16:['lichenRock','weatheredStone','strataRock','riverPebble'],
  alden:['sandRipple','sylvaneMossFoot','strataRock','lichenRock'],
  ashport:['sandRipple','weatheredStone','ashportTarGranite','tidalWet'],
  velk:['snowSlush','snow','blackwellShale','blackwellDampFoot'],
  kalmor:['ash','blackwellShale','kalmorBasaltCol','kalmorSlagFoot'],
  sylvane:['sylvaneMossFoot','fenMud','lichenRock','blackwellDampFoot'],
  blackwell:['lichenRock','weatheredStone','blackwellShale','blackwellDampFoot'],
  mornhall:['strataRock','blackwellShale','mornhallCutRock','blackwellDampFoot'],
  yoimi:['sylvaneMossFoot','lichenRock','strataRock','yoimiIshigaki']
};
export const materialKey=(id,base)=>cityMaterials.includes(id)||Object.hasOwn(extras,id)?id:base;
function slopePalette(t,city) {
  const [a,b,rock,base]=slopeDefaults[t?.form]??slopeDefaults[city]??slopeDefaults.L01;
  const slope=t?.slope;
  const main=[...new Set((slope?.main??[]).filter(id=>materialKey(id))
    .map(id=>id==='snowSpring'?'snow':id))].slice(0,3);
  if(!main.length) main.push(a,b);
  if(main.length===1) main.push(main[0]===b?a:b);
  const cliff=materialKey(slope?.cliff,rock),foot=materialKey(slope?.foot,base);
  const zones=(slope?.zones??[]).filter(z=>z.ring?.length>=3&&materialKey(z.material))
    .map(z=>({material:z.material,distance:patchDistance(z.ring)}));
  // fenMud 的明绿斑适合小块露头。整片泥洲使用低对比苔土，湿滩和泥沙
  // 沿真实岸线、浅沟混合，避免俯瞰时每隔几米重复同一块黄绿斑纹。
  if(t?.form==='L10') return {main:['sylvaneMossFoot','tidalWet','mud'],cliff,foot,zones};
  return {main,cliff,foot,zones};
}
export function cityPalette(city) {
  const [wall,foot,roof,paving,road,tread,landing]=regional[city]??[];
  return {wall:materialKey(wall,'weatheredStone'),foot:materialKey(foot,'granite'),
    roof:materialKey(roof,'slate'),paving:materialKey(paving,'stone'),road:materialKey(road,'cobble'),
    tread:materialKey(tread,'weatheredStone'),landing:materialKey(landing,'granite')};
}
const span=s=>['bridge_deck','catwalk','boardwalk','tree_deck','roof_walk','mezzanine'].includes(s.kind);
const shellDepth=s=>span(s)?.3:Math.max(.3,...s.edge.map(e=>(e.drop??0)+.3));
const mid=(a,b,t=.5)=>({x:a.x*(1-t)+b.x*t,z:a.z*(1-t)+b.z*t});
const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const sign=r=>Math.sign(r.reduce((v,p,i)=>v+p.x*r[(i+1)%r.length].z-p.z*r[(i+1)%r.length].x,0));
const v2=r=>r.map(p=>new T.Vector2(p.x,p.z));
const solidGeometry=new WeakSet();
export function releaseSkin(root) {
  const materials=new Set();
  root.traverse(o=>{
    if(!solidGeometry.has(o)) return;
    solidGeometry.delete(o);
    o.geometry.dispose();
    materials.add(o.material);
  });
  for(const m of materials) disposeCityMaterial(m);
}

// Earcut 在串接共线洞口时可能生成横跨多个短边的长边。按原顶点拆回，
// 避免洞口的墙和顶底盖在不同位置取样、形成 T 形接缝。
function splitEdges(faces,points) {
  for(let i=0;i<faces.length;i++) {
    const face=faces[i];
    for(let j=0;j<3;j++) {
      const u=face[j],v=face[(j+1)%3],w=face[(j+2)%3],a=points[u],b=points[v];
      const dx=b.x-a.x,dz=b.z-a.z;
      const k=points.findIndex((p,index)=>index!==w&&
        (p.x-a.x)*(p.x-b.x)+(p.z-a.z)*(p.z-b.z)<0&&
        Math.abs((p.x-a.x)*dz-(p.z-a.z)*dx)<1e-10);
      if(k<0) continue;
      faces[i--]=[u,k,w];
      faces.push([k,v,w]);
      break;
    }
  }
}

// 顶面、底面和每个洞口共享同一细分边界。装饰件尚未加载时，核心地表也完整封闭。
function shell(s,base,output,height=p=>surfaceY(s,p),joined=()=>false) {
  const rings=[s.outline,...s.holes??[]],points=rings.flat();
  const faces=T.ShapeUtils.triangulateShape(v2(s.outline),rings.slice(1).map(v2));
  if(rings.length>1||faces.length<points.length-2) splitEdges(faces,points);
  const e=s.elevation;
  const subdivisions=e.kind==='samples'?Math.min(6,Math.ceil(Math.log2(Math.max(1,
    ...faces.flatMap(f=>f.map((j,i)=>length(points[j],points[f[(i+1)%3]])/e.grid*2)))))):0;
  const at=(p,lower)=>[p.x,lower?base(p):height(p),p.z];
  function fill(a,b,c,depth) {
    if(depth) {
      const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
      fill(a,ab,ca,depth-1);fill(b,bc,ab,depth-1);fill(c,ca,bc,depth-1);fill(ab,bc,ca,depth-1);
      return;
    }
    if(sign([a,b,c])<0) [b,c]=[c,b];
    output.top.push(...at(a),...at(c),...at(b));
    output.side.push(...at(a,true),...at(b,true),...at(c,true));
  }
  for(const [i,j,k] of faces) fill(points[i],points[j],points[k],subdivisions);
  for(const [hole,r] of rings.entries()) {
    const reverse=(hole?-1:1)*sign(r)<0,n=2**subdivisions;
    for(let i=0;i<r.length;i++) {
      if(!hole&&s.edge[i]?.kind==='open'&&joined(i)) continue;
      const a=r[i],b=r[(i+1)%r.length];
      for(let j=0;j<n;j++) {
        // 未细分的断面沿用原端点，保留逐点顶高和埋深。
        let p=n===1?a:mid(a,b,j/n),q=n===1?b:mid(a,b,(j+1)/n);
        if(reverse) [p,q]=[q,p];
        output.side.push(...at(p),...at(q),...at(q,true),...at(p),...at(q,true),...at(p,true));
      }
    }
  }
}

function addSolid(parent,positions,material,label,normals) {
  if(!positions.length) return;
  const g=new T.BufferGeometry(),uv=[];
  // 侧裙和洞口沿主法线投影，纯东西向的立面也有完整 UV。
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<positions.length;i+=9) {
    a.fromArray(positions,i);
    const n=b.fromArray(positions,i+3).sub(a).cross(c.fromArray(positions,i+6).sub(a));
    const x=Math.abs(n.x),y=Math.abs(n.y),z=Math.abs(n.z);
    const wall=y<Math.max(x,z);
    for(let j=i;j<i+9;j+=3) uv.push(positions[j+(wall&&x>=z?2:0)]/2,positions[j+(wall?1:2)]/2);
  }
  g.setAttribute('position',new T.BufferAttribute(positions instanceof Float32Array?positions:new Float32Array(positions),3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(normals) g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  else g.computeVertexNormals();
  g.computeBoundingSphere();
  const mesh=new T.Mesh(g,material);
  mesh.name=label;mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.terrainShell=true;
  solidGeometry.add(mesh);
  parent.add(mesh);
  return mesh;
}

// 分水线上方的转运市台有独立栈道送货。低岸车马院继续铺石。
export function transferMarket(layout) {
  if(layout?.terrain?.form==='L16'&&layout.surfaces.some(s=>s.kind==='boardwalk'))
    return layout.surfaces.find(s=>s.kind==='plaza'&&s.elevation.kind==='flat'&&s.elevation.y>0);
}

export function lotFrame(lot) {
  const a=lot.footprint[lot.facade.edge],b=lot.footprint[(lot.facade.edge+1)%lot.footprint.length];
  const front=lot.door?.threshold??mid(a,b),cs=Math.cos(lot.yaw),sn=Math.sin(lot.yaw);
  const polygon=lot.footprint.map(p=>({x:(p.x-front.x)*cs-(p.z-front.z)*sn,z:(p.x-front.x)*sn+(p.z-front.z)*cs}));
  const {x0,x1,z0,z1}=ringBounds(polygon);
  return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,x0,x1,z0,z1,polygon,front};
}

const use=(k,id,opt)=>{
  if(!id||!k.hasModel(id)) return false;
  k.addModel(id,opt);
  return true;
};
// 屋基的原点在临街顶棱，模型实体在 +Z，宅地则在门面的 -Z。
// 削角与凹院只装到门后第一道折点，余下部分由实际宅地轮廓封实。
function plinthBand(lot) {
  const {front,polygon,z1}=lotFrame(lot);
  const n=polygon.length,i=lot.facade.edge,a=polygon[i],b=polygon[(i+1)%n];
  const left=polygon[(i+n-1)%n],right=polygon[(i+2)%n];
  if(Math.max(Math.abs(a.z-z1),Math.abs(b.z-z1))>.001) return;
  const d=Math.min(...polygon.filter(p=>p.z<z1-.001).map(p=>z1-p.z));
  if(!Number.isFinite(d)||d<.1||Math.min(z1-left.z,z1-right.z)<.001) return;
  const x0=Math.max(Math.min(a.x,b.x),Math.min(mid(a,left,d/(z1-left.z)).x,mid(b,right,d/(z1-right.z)).x));
  const x1=Math.min(Math.max(a.x,b.x),Math.max(mid(a,left,d/(z1-left.z)).x,mid(b,right,d/(z1-right.z)).x));
  if(x1-x0<.15||!inRing({x:(x0+x1)/2,z:z1-d*.5},polygon)) return;
  return {front,x:(x0+x1)/2,z:z1-.018,w:x1-x0,d:d-.036};
}
// 取整圈而不只取四角，斜穿谷沟时，最低点常在一条长边的中途。
function buriedBase(ring,at,low) {
  for(const {a,b,d} of segments(ring,true)) {
    const n=Math.ceil(Math.sqrt(d)/.55);
    for(let i=0;i<n;i++) low=Math.min(low,at(mid(a,b,i/n))-.62);
  }
  return low;
}
// 楼屋让视后留下的室内平面。矮墙、门洞、地板和低矮陈设都在膝线附近，
// 站在屋后仍看得见全身，也不会把整块宅地读成空台。
// 每城几种室内地面。同一片街区先用没铺过的，色调压低，不与街面抢明度。
const planFloors={
  alden:[['parquet',0xc9b49a],['terracotta',0xb89a86],['terrazzo',0xb9a88e],['herringbone',0xa78b72]],
  ashport:[['ashportFloorDeck',0xd2cabc],['terrazzo',0xa9b0b2],['parquet',0x9c8a78],['wainscot',0x9c948a]],
  velk:[['parquet',0xb79a84],['wainscot',0xa88f7e],['herringbone',0x8d7466],['parquet',0x7d7a80]],
  kalmor:[['kalmorFloorPlate',0xffffff],['kilnTile',0xa58c80],['parquet',0x8f7868],['terrazzo',0x8d8782]],
  sylvane:[['parquet',0xa99a76],['sylvaneFloorRing',0xc4b18c],['rattan',0xa89a78],['herringbone',0x8e8264]],
  blackwell:[['parquet',0x8e7a72],['wainscot',0x776c74],['herringbone',0x7d6660],['terrazzo',0x85838f]],
  mornhall:[['mornhallFloorShale',0xffffff],['parquet',0x8b8078],['wainscot',0x857c74],['terrazzo',0x8f9198]],
  yoimi:[['tatami',0xe0dcc4],['parquet',0x9d806a],['terrazzo',0x9b9890],['herringbone',0x86695a]]
};
const planTrims={alden:'aldenPlinth',ashport:'darkWood',velk:'velkRedLacquer',kalmor:'castIron',
  sylvane:'sylvaneCarvedCedar',blackwell:'darkWood',mornhall:'basalt',yoimi:'cedarWood'};
// 剖面里的低矮陈设。局部 -Z 靠墙，+Z 朝屋内，均低于 1.25 米。
// 写法：[占地宽, 占地深, 'wall' | 'free', 绘制]。
const planModel=(id,w,d,cz=0,place='free')=>[w,d,place,(k,c)=>
  k.addModel('interior.'+id,{x:0,z:-cz,lights:false,remap:c.remap}),'interior.'+id];
const crossLegs=(k,m,w,d,h)=>{
  for(const x of [-1,1]) for(const z of [-1,1]) k.box(m,x*(w/2-.07),h/2,z*(d/2-.07),.09,h,.09);
};
const planPieces={
  round:planModel('diningCluster.round4',2.74,2.71),
  long:planModel('diningCluster.long8',3.45,2.3),
  square:planModel('diningCluster.square4',2.65,2.65),
  stools:planModel('diningCluster.stoolRow',2.75,.67),
  low:planModel('diningCluster.lowTable',2.33,2.37),
  bed:planModel('sleepCluster.bedSide',2.02,2.35,1.175,'wall'),
  futon:planModel('sleepCluster.futon',2.14,2.36,1.18,'wall'),
  daybed:planModel('daybed',2.28,1.06,0,'wall'),
  kotatsu:planModel('kotatsu',1.86,1.44),
  tub:planModel('bathCluster.tubBath',1.97,1.97),
  cedarBath:planModel('cedarBath',2.2,1.17,0,'wall'),
  washstand:planModel('washstand',1.19,.71,0,'wall'),
  anvil:planModel('workCluster.anvilForge',2.29,1.18),
  draft:planModel('workCluster.draftTable',2.38,1.28),
  dissect:planModel('workCluster.dissectTable',2.36,1.21),
  pew:planModel('ritualCluster.pewRow',2.96,1.56,-.78),
  display:planModel('storageCluster.displayIsland',3,.8,.4,'wall'),
  soba:planModel('kitchenCluster.sobaCounter',3,1.15,.58,'wall'),
  books:[1.9,.46,'wall',(k,c)=>{
    k.box(c.trim,0,.49,-.17,1.9,.98,.06);
    for(const x of [-.92,0,.92]) k.box(c.trim,x,.49,0,.06,.98,.4);
    for(const y of [.05,.5,.97]) k.box(c.trim,0,y,0,1.9,.05,.42);
    for(let i=0;i<22;i++) {
      const h=.2+(c.code>>>i%9&3)*.045,row=i%2;
      k.box('leather',-.82+(i>>1)*.158,row*.45+.08+h/2,.05,.1,h,.26,0,0,i%7===5?.16:0,c.dyes[(i+c.code)%c.dyes.length]);
    }
    k.box('parchment',.42,1.02,.02,.42,.05,.3,0,.2);
  }],
  hearth:[1.7,.95,'wall',(k,c)=>{
    k.box('brick',0,.1,.05,1.7,.2,.9);
    for(const x of [-.66,.66]) k.box('brick',x,.52,-.08,.36,.72,.66);
    k.box('brick',0,.55,-.34,1,.78,.16);
    k.box('copingStone',0,.93,-.06,1.74,.12,.74);
    k.box('cinder',0,.23,.02,.9,.08,.44);
    for(const [x,r] of [[-.2,.3],[.17,-.4],[0,.05]]) k.box('bark',x,.31,.04,.5,.1,.1,0,r);
    k.cylinder('castIron',.42,1.1,-.05,.19,.15,.22,10);
    k.ring('castIron',.42,1.2,-.05,.19,.022,Math.PI/2);
  }],
  casks:[1.9,1.2,'wall',(k,c)=>{
    for(const [x,z,h] of [[-.6,-.18,.92],[.12,-.2,.92],[.68,.16,.66]]) {
      k.cylinder('wood',x,h/2,z,.3,.27,h,10,0xa98a68);
      for(const y of [.2,.8]) k.ring('castIron',x,h*y,z,.3,.02,Math.PI/2);
      k.cylinder('darkWood',x,h+.005,z,.25,.25,.03,10);
    }
    k.box('cedarWood',-.36,.17,.36,.52,.34,.38,0,.24);
  }],
  loom:[1.75,1.35,'free',(k,c)=>{
    for(const x of [-.74,.74]) {
      k.box(c.trim,x,.58,-.42,.1,1.16,.12);k.box(c.trim,x,.36,.44,.1,.72,.12);
      k.box(c.trim,x,.34,0,.08,.09,.92);
    }
    k.rod(c.trim,[-.78,1.1,-.42],[.78,1.1,-.42],.07);k.rod('cedarWood',[-.78,.7,.44],[.78,.7,.44],.1);
    for(let i=0;i<13;i++) k.rod('linen',[-.6+i*.1,1.13,-.4],[-.6+i*.1,.77,.4],.012);
    k.box('brocade',0,.785,.26,1.24,.03,.38,.42,0,0,c.dyes[c.code%c.dyes.length]);
    k.box('cedarWood',0,.42,.62,1,.07,.24);
  }],
  chests:[1.75,.78,'wall',(k,c)=>{
    for(const [x,w,h,r] of [[-.42,.86,.5,.05],[.5,.66,.4,-.14]]) {
      k.box('cedarWood',x,h/2,0,w,h,.52,0,r);
      k.box(c.trim,x,h+.05,0,w+.06,.1,.56,0,r);
      for(const s of [-.32,.32]) k.box('brass',x+s*w,h/2+.03,.02,.05,h+.1,.55,0,r);
    }
    k.box('linen',-.42,.63,0,.56,.08,.36,0,.12,0,c.dyes[(c.code>>>3)%c.dyes.length]);
    k.box('linen',-.4,.7,.01,.5,.06,.32,0,-.05);
  }],
  wheel:[1.6,1.5,'free',(k,c)=>{
    k.cylinder('wood',-.22,.07,0,.56,.56,.14,14);k.cylinder(c.trim,-.22,.34,0,.07,.07,.5,8);
    k.cylinder('stone',-.22,.62,0,.34,.34,.07,14);
    k.cylinder('terracotta',-.22,.77,0,.14,.09,.24,10);k.ring('terracotta',-.22,.89,0,.14,.024,Math.PI/2);
    k.box('cedarWood',.55,.43,0,.36,.08,.9);crossLegs(k,c.trim,.4,.7,.4);
    for(let i=0;i<3;i++) k.cylinder('terracotta',.55,.58,-.3+i*.3,.09,.07+i*.02,.22,8,[0xb48a70,0x8c9a96,0xb5a07a][i]);
  }],
  sacks:[1.5,.95,'wall',(k,c)=>{
    for(const [x,y,z,r] of [[-.46,.2,-.1,.1],[.06,.21,-.16,-.2],[.5,.2,.02,.3],[-.2,.53,-.12,.05]])
      k.ball('canvas',x,y,z,.3,.21,.25,0xb6a486);
    k.cylinder('reedRoof',.46,.12,.34,.24,.19,.24,10);k.ball('terracotta',.46,.25,.34,.2,.07,.2,0xc7b06a);
  }],
  counter:[2.3,.8,'wall',(k,c)=>{
    k.box(c.trim,0,.42,0,2.2,.84,.56);k.box('cedarWood',0,.88,.02,2.3,.08,.7);
    for(let i=0;i<4;i++) {
      k.box('cedarWood',-.8+i*.535,.42,.29,.46,.6,.03);k.ball('brass',-.8+i*.535,.46,.32,.035,.035,.025);
    }
    for(let i=0;i<4;i++) k.cylinder('ceramicTile',.98-i*.24,1.02,-.12,.075,.09,.2+(i&1)*.07,8,[0x7a9a96,0xb59a68,0x8c6f7d,0x91a06e][i]);
    k.box('parchment',-.62,.94,.08,.46,.03,.34,0,.18);
  }],
  bench:[2.1,.85,'wall',(k,c)=>{
    k.box('splitLog',0,.8,0,2.1,.13,.7);crossLegs(k,c.trim,2,.62,.75);
    k.box(c.trim,0,.24,0,1.8,.05,.5);
    k.box('castIron',-.72,.96,.12,.24,.2,.24);k.rod('castIron',[-.72,.96,.24],[-.72,.96,.46],.035);
    k.box('wood',.2,.9,.05,.8,.06,.2,0,.12,0,0xc2a27a);
    k.rod('wood',[.66,.9,-.16],[.9,.9,.1],.03);k.box('iron',.93,.92,.13,.14,.09,.08,0,.8);
    k.box('wood',-.3,.36,0,.5,.2,.36,0,0,0,0x9b8064);
  }],
  desk:[1.5,1.3,'wall',(k,c)=>{
    k.box('cedarWood',0,.76,-.2,1.5,.07,.72);
    for(const x of [-.55,.55]) k.box(c.trim,x,.37,-.2,.34,.72,.62);
    k.box('paper',-.1,.81,-.12,.44,.02,.32,0,.1);k.box('leather',.46,.85,-.26,.26,.1,.34,0,-.2,0,c.dyes[c.code%c.dyes.length]);
    k.cylinder('brass',-.56,.93,-.3,.06,.1,.28,8);
    k.box(c.trim,.05,.42,.42,.44,.06,.42,0,.3);k.box(c.trim,.12,.74,.62,.44,.6,.05,0,.3);
  }],
  cot:[1.05,2.05,'free',(k,c)=>{
    k.box(c.trim,0,.26,0,1,.12,2);
    for(const z of [-1,1]) k.box(c.trim,0,z<0?.45:.32,z*.99,1.02,z<0?.9:.6,.07);
    k.box('linen',0,.39,0,.9,.16,1.86);
    k.box('brocade',0,.44,.3,.95,.14,1.2,0,0,0,c.dyes[(c.code>>>5)%c.dyes.length]);
    k.box('linen',0,.52,-.7,.66,.13,.34,0,.08);
  }],
  stove:[1.1,1.05,'wall',(k,c)=>{
    k.box('brick',0,.05,0,1.1,.1,1);k.cylinder('castIron',0,.58,0,.33,.38,.84,10);
    k.cylinder('castIron',0,1.03,0,.38,.36,.07,10);k.box('rust',0,.5,.35,.3,.26,.06);
    k.cylinder('copper',.05,1.13,0,.13,.17,.18,9);
    for(let i=0;i<4;i++) k.rod('bark',[-.48,.16+(i>>1)*.13,-.3+(i&1)*.15],[-.48,.16+(i>>1)*.13,.3+(i&1)*.1],.06);
  }],
  altar:[2,.9,'wall',(k,c)=>{
    k.box('stone',0,.1,0,2,.2,.9);k.box('marble',0,.55,-.05,1.5,.7,.52);
    k.box('velvet',0,.7,.2,.6,.62,.03,0,0,0,c.dyes[0]);k.box('marble',0,.93,-.05,1.7,.08,.62);
    for(const x of [-.6,-.42,.6]) k.cylinder('plaster',x,1.06,-.05,.035,.04,.18+(x>0?.05:0),7);
    k.ring('brass',.1,1.1,-.1,.12,.022);
  }]
};
const planSets={
  home:['round','bed','hearth','tub','chests','cot','loom','washstand','square','stove','daybed'],
  shop:['counter','stools','display','casks','round','sacks','books','long','square','stove'],
  works:['bench','anvil','casks','stove','wheel','dissect','draft','sacks','loom','desk'],
  study:['desk','books','square','draft','daybed','dissect','stove','chests','cot'],
  hall:['altar','pew','books','chests','square'],
  mat:['kotatsu','futon','low','soba','chests','loom','books','hearth','casks','cedarBath']
};
function planUse(lot,city,code) {
  const name=lot.owner.split('.').at(-1);
  if(/altar|chapel|cathedral|shrine|temple|church|parish|tower/.test(name)) return 'hall';
  if(/forge|smith|works|foundry|mill|kiln|glass|boiler|yard|engraver|cutler|repair/.test(name)) return 'works';
  if(/college|school|library|office|guild|clinic|apothec|notary|lighthouse/.test(name)) return 'study';
  if(city==='yoimi') return 'mat';
  if(/inn|tavern|shop|stall|bakery|market|cafe|salon|store/.test(name)) return 'shop';
  return ['home','shop','home','works','study'][code%5];
}
// 当街作业区占去宅地前段时，屋子后退，平面也只画后退后的那一间。
function recessed(lot,depth) {
  if(!depth) return lot;
  const {front,polygon,d}=lotFrame(lot),cs=Math.cos(lot.yaw),sn=Math.sin(lot.yaw),f=(d-depth)/d;
  return {...lot,footprint:polygon.map(p=>{
    const z=p.z*f-depth;
    return {x:front.x+p.x*cs+z*sn,z:front.z-p.x*sn+z*cs};
  })};
}
function floorPlan(k,lot,city,palette,sill,used,stands) {
  const {x0,x1,z0,z1,w,d,polygon,front}=lotFrame(lot),code=stableCode(lot.owner);
  // 相邻房屋先挑本街区用得少的地面和陈设，次数相同再看门牌。
  const count=key=>used.get(key)??0,take=key=>used.set(key,count(key)+1);
  const rank=list=>list.map((v,i)=>({v,n:count(v.key??v),o:stableCode(lot.owner+'/'+i)})).sort((a,b)=>a.n-b.n||a.o-b.o).map(e=>e.v);
  // 地面取离同款最远的一种，过道两侧转镜时也不成对。
  const heart=lot.footprint.reduce((p,q)=>({x:p.x+q.x/lot.footprint.length,z:p.z+q.z/lot.footprint.length}),{x:0,z:0});
  const apart=key=>Math.min(60,...(used.get('at/'+key)??[]).map(p=>length(p,heart)));
  const [floor,dye]=rank((planFloors[city]??planFloors.alden).map((v,i)=>Object.assign([...v],{key:'floor/'+i})))
    .sort((a,b)=>apart(b.key)-apart(a.key)).slice(0,1)
    .map(v=>(take(v.key),used.set('at/'+v.key,[...used.get('at/'+v.key)??[],heart]),v))[0];
  const trim=planTrims[city]??'darkWood',ccw=sign(polygon);
  k.withTransform({x:front.x,z:front.z,y:lot.base.y,yaw:lot.yaw},()=>{
    // 逐条铺板并按斜角收短，墙根压住板头。
    const rows=Math.ceil(d/.46);
    function reach(z) {
      const xs=[];
      for(const {a,b} of segments(polygon,true)) if((a.z<=z)!==(b.z<=z)) xs.push(a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z));
      return [Math.min(...xs),Math.max(...xs)];
    }
    for(let i=0;i<rows;i++) {
      const z=z0+d*(i+.5)/rows,[l,r]=reach(z);
      if(r-l>.3) k.box(floor,(l+r)/2,.055,z,r-l-.08,.12,d/rows+.004,0,0,0,dye);
    }
    const low=-Math.max(.22,sill),half=.68;
    for(const [i,{a,b,x,z,d:sq}] of segments(polygon,true).entries()) {
      const L=Math.sqrt(sq),yaw=Math.atan2(-z,x),n={x:-ccw*z/L*.13,z:ccw*x/L*.13};
      const spans=[[0,L]];
      if(i===lot.facade.edge) {
        const at=lot.door?clamp((-a.x*x-a.z*z)/sq)*L:L/2;
        spans.splice(0,1,[0,at-half],[at+half,L]);
        const p=mid(a,b,at/L);
        k.box(palette.landing,p.x+n.x,.024,p.z+n.z,half*2,.14,.5,0,yaw);
      }
      for(const [u,v] of spans) {
        if(v-u<.16) continue;
        const p=mid(a,b,(u+v)/2/L);
        k.box(palette.wall,p.x+n.x,(low+.31)/2,p.z+n.z,v-u,.31-low,.26,0,yaw);
        k.box(trim,p.x+n.x,.335,p.z+n.z,v-u+.05,.07,.34,0,yaw);
      }
    }
    const inside=(x,z,a,b)=>[-1,1].every(s=>[-1,1].every(t=>inRing({x:x+s*a/2,z:z+t*b/2},polygon)));
    // 侧间隔墙留出过道。小屋只有一间。
    const side=code&1?1:-1,cut=w>5.4&&d>3.6?(x0+x1)/2+side*w*.13:null;
    if(cut!==null) {
      const from=z0+.24,to=z1-Math.max(1.5,d*.34);
      if(to-from>1.1&&inside(cut,(from+to)/2,.3,to-from)) {
        k.box(palette.wall,cut,.18,(from+to)/2,.2,.26,to-from);
        k.box(trim,cut,.335,(from+to)/2,.27,.06,to-from+.04);
      }
    }
    const rooms=cut===null?[[x0,x1]]:side>0?[[x0,cut],[cut,x1]]:[[cut,x1],[x0,cut]];
    const doorway=lot.door?0:(x0+x1)/2,taken=[[doorway-.62,doorway+.62,z1-1.5,z1]];
    const clear=(x,z,a,b)=>taken.every(([l,r,n,f])=>x+a/2<l||x-a/2>r||z+b/2<n||z-b/2>f);
    // 后墙一角的断梯提示楼上仍有房间，止在矮墙之上两级。
    if(lot.stories>1&&w>4.4) {
      const s=-side,x=s>0?x1-1.05:x0+1.05;
      for(let i=0;i<4;i++) {
        const z=z0+.55+(3-i)*.29,h=.17*(i+1);
        if(inside(x,z,1.1,.3)) k.box(trim,x,.05+h/2,z,1.02,h,.29);
      }
      taken.push([x-.6,x+.6,z0,z0+1.7]);
    }
    const set=planSets[planUse(lot,city,code)],tones=[0x8f5d58,0x546c78,0x7c7050,0x62566f,0x5f7462];
    const c={trim,code,dyes:tones,remap:city==='velk'?{wood:'parquet',darkWood:'wainscot',cedarWood:'parquet'}:{}};
    // 十八米内不摆同一种陈设，四向转镜时相邻两栋也不会成对。
    const world=(x,z)=>({x:front.x+x*Math.cos(lot.yaw)+z*Math.sin(lot.yaw),z:front.z-x*Math.sin(lot.yaw)+z*Math.cos(lot.yaw)});
    const centre=world((x0+x1)/2,(z0+z1)/2),near=(name,d)=>(used.get('at/'+name)??[]).some(p=>length(p,centre)<d);
    const others=['chests','casks','sacks','books','desk','bench','counter','loom','wheel','cot'].filter(v=>!set.includes(v));
    for(const [l,r] of rooms) {
      const target=Math.min(4,Math.max(1,Math.round((r-l)*d/6.5)));
      let placed=0,modelled=0;
      const order=[...rank(set),...rank(others)];
      // 房屋密集时放宽到九米，至少摆下一件。
      for(const [i,name] of [...order,...order].entries()) {
        if(placed>=(i<order.length?target:1)) break;
        if(near(name,i<order.length?18:9)) continue;
        const [a,b,place,draw,id]=planPieces[name];
        if(id&&(modelled||!k.hasModel(id))) continue;
        // 靠墙件依次试后墙和两侧墙，散放件从房间中部向后退让。
        const back=z0+.3+b/2,mid=(l+r)/2,left=l+.34+b/2,right=r-.34-b/2,spots=place==='wall'
          ?[[mid,back,0],[l+.4+a/2,back,0],[r-.4-a/2,back,0],...[z0+.5+a/2,(z0+z1)/2-.3,z1-1.3-a/2]
            .flatMap(z=>code&2?[[left,z,Math.PI/2],[right,z,-Math.PI/2]]:[[right,z,-Math.PI/2],[left,z,Math.PI/2]])]
          :[(z0+z1)/2-.2,z0+.45+b/2,z1-1.1-b/2].flatMap(z=>[[mid,z,0],[l+.45+a/2,z,0],[r-.45-a/2,z,0]]);
        const spot=spots.find(([x,z,yaw])=>{
          const [u,v]=yaw?[b,a]:[a,b];
          // 默认落点就在墙外时，陈设退开三米，台沿不压鞋。
          if(stands.some(p=>length(p,world(x,z))-Math.max(u,v)/2<3)) return false;
          return x-u/2>l+.16&&x+u/2<r-.16&&inside(x,z,u+.24,v+.24)&&clear(x,z,u+.3,v+.3);
        });
        if(!spot) continue;
        const [x,z,yaw]=spot,[u,v]=yaw?[b,a]:[a,b];
        if(place==='free'&&!placed) {
          k.box(trim,x,.116,z,u+.3,.022,v+.3);
          k.box(city==='yoimi'?'tatami':'velvet',x,.124,z,u+.16,.024,v+.16,0,0,0,tones[code>>>5&3]);
        }
        k.withTransform({x,y:.125,z,yaw},()=>draw(k,c));
        taken.push([x-u/2,x+u/2,z-v/2,z+v/2]);
        take(name);used.set('at/'+name,[...used.get('at/'+name)??[],centre]);placed++;if(id) modelled++;
      }
    }
  });
}
function foundations(root,bed,palette,mesh,decks,audit) {
  const {layout}=bed,feet=new Map(),used=new Map(),parent=root.parent;
  for(const lot of layout.lots) {
    const {y,plinth}=lot.base;
    const surface=layout.surfaces.find(s=>s.id===lot.door?.surface)??
      layout.surfaces.find(s=>lot.footprint.some(p=>onSurface(s,p)&&Math.abs(y-surfaceY(s,p))<.3));
    const bank=decks.get(surface?.id);
    const sill=Math.min(y-plinth,...lot.footprint.map(p=>surface?surfaceY(surface,p):y));
    // 悬廊、树台和跨街挑楼由承重面托住，不能让砌体伸入下一层。
    const onQuay=bed.form&&surface?.kind==='boardwalk'&&bed.water!==null;
    const elevated=bank&&!onQuay||bed.forest||lot.footprint.some(p=>hasLowerRoute(bed,p,y,.12,surface));
    const low=elevated?sill:buriedBase(lot.footprint,bed.at,sill);
    const height=y-low;
    if(height<.01) continue;
    const data={top:[],side:[]},foot=new T.Group();
    foot.name='footing/'+lot.owner;
    (bank?.deck??root).add(foot);
    shell({outline:lot.footprint,holes:[],edge:[],elevation:{kind:'flat',y:y-.024}},()=>low-.3,data);
    // 裸露的高墙下部逐跨加宽，在斜坡上留一阶可见的台脚，临街面和下穿口留净空。
    if(!elevated&&!onQuay&&height>2.4) for(const [i,{a,b,x,z,d}] of segments(lot.footprint,true).entries()) {
      if(i===lot.facade.edge) continue;
      const L=Math.sqrt(d),nx=sign(lot.footprint)*z/L,nz=-sign(lot.footprint)*x/L;
      const count=Math.ceil(L/2.4);
      for(let j=0;j<count;j++) {
        const p=mid(a,b,(j+.5)/count),q={x:p.x+nx*.46,z:p.z+nz*.46};
        const drop=y-bed.at(q);
        if(drop<1.9||hasLowerRoute(bed,q,y,L/count*.58,surface)) continue;
        const u=L/count*.49,r=Math.min(.86,drop*.19);
        const outline=[[-u,-.15],[u,-.15],[u*.89,r],[-u*.89,r]].map(([v,w])=>
          ({x:p.x+v*x/L+nx*w,z:p.z+v*z/L+nz*w}));
        const top=y-drop*(.61+(j%3)*.085);
        const bottom=buriedBase(outline,bed.at,top-.53);
        shell({outline,edge:[],elevation:{kind:'flat',y:top}},()=>bottom,data);
      }
    }
    mesh(data.side.concat(data.top),palette.foot,'plinth/'+lot.owner,foot);
    if(audit) continue;
    feet.set(lot.owner,foot);
    if(bed.lod>1&&(lot.door||!lot.service)) {
      const k=bed.kit(),node=new T.Group();
      node.name='plan/'+lot.owner;
      node.userData.cutKind='plan';node.userData.planOf=lot.owner;node.userData.base=y;
      (bank?.deck??root).add(node);
      floorPlan(k,recessed(lot,layout.terrain?.junction?.fore?.find(f=>f.owner===lot.owner)?.d),bed.culture,palette,elevated||onQuay?0:height+.1,used,
        [layout.spawn?.at,...(layout.views??[]).map(v=>v.at)].filter(p=>p&&Math.abs(p.y-y)<1.2));
      node.add(k.finish());
      node.traverse(mesh=>{
        if(!mesh.isMesh) return;
        mesh.castShadow=false;mesh.userData.noPick=true;mesh.raycast=()=>{};
      });
    }
    const band=plinth>.15&&plinthBand(lot);
    if(!band) continue;
    const k=bed.kit();
    const {front,x,z,w,d}=band;
    const style=surface?.elevation.kind==='plane'?'sloped':height>1.5?'stepped':'flat';
    const id='arch.plinth.'+style+'.w'+(w<10?8:w<14?12:16);
    k.withTransform({x:front.x,z:front.z,y:y-.045,yaw:lot.yaw},()=>{
      if(use(k,id,{x,z,w:w+.046,h:Math.min(height,3.6)+.3,d,yaw:Math.PI,
        remap:{retainAshlar:palette.foot,mortar:bed.form?bed.slope.foot:palette.foot}})) return;
      const depth=Math.min(d,.24);
      k.box(palette.wall,x,-.09,z-depth/2,w,.18,depth);
      for(let i=.12;i<w-.08;i+=1.2) k.box(palette.foot,x+i-w/2,-height/2,z-.08,.15,height,.16);
    });
    foot.add(k.finish());
  }
  // cityChunk 先建地表再装街屋。区块入场时街屋齐备，把屋基挂进相同的让视组。
  function bind() {
    parent.removeEventListener('added',bind);
    for(const house of parent.children) {
      const foot=feet.get(house.userData.lot?.owner);
      if(!foot) continue;
      foot.matrixAutoUpdate=false;
      foot.matrix.copy(house.matrix).invert();
      house.add(foot);
    }
    feet.clear();
  }
  if(feet.size) parent.addEventListener('added',bind);
}
const clamp=t=>Math.min(1,Math.max(0,t));
const lerp=(a,b,t)=>a+(b-a)*t;
function ease(a,b,v) {
  const t=clamp((v-a)/(b-a));
  return t*t*(3-2*t);
}
function segments(line,loop=false) {
  const out=[];
  for(let i=1;i<line.length+(loop?1:0);i++) {
    const a=line[i-1],b=line[i%line.length],x=b.x-a.x,z=b.z-a.z,d=x*x+z*z;
    if(d>1e-10) out.push({a,b,x,z,d});
  }
  return out;
}
const along=(s,p)=>clamp(((p.x-s.a.x)*s.x+(p.z-s.a.z)*s.z)/s.d);
function gap(p,line) {
  let best=Infinity;
  for(const s of line) {
    const t=along(s,p);
    best=Math.min(best,(p.x-s.a.x-t*s.x)**2+(p.z-s.a.z-t*s.z)**2);
  }
  return Math.sqrt(best);
}
function contour(ring) {
  const line=segments(ring,true);
  return p=>gap(p,line)*(inRing(p,ring)?-1:1);
}
function patchDistance(ring) {
  const boundary=contour(ring),{x0,x1,z0,z1}=ringBounds(ring);
  return (p,r=Infinity)=>p.x<x0-r||p.x>x1+r||p.z<z0-r||p.z>z1+r?Infinity:boundary(p);
}
function outcrops(layout) {
  return (layout.backdrop??[]).filter(b=>b.kind!=='water').map(b=>{
    // 两点或山腰的一串折线不跨过街道合龙。围合的坑壁与林缘才取末段。
    const loop=b.ring.length>2&&(b.closed??(!!layout.terrain||b.kind==='cavern'||
      inRing(layout.spawn?.at??{x:0,z:0},b.ring)));
    return {...b,line:segments(b.ring,loop)};
  });
}

// 在样地坐标中计算河槽两岸、分水岭和坡脚。水道点由生成器给出，越过端点后继续
// 沿末段切向出谷，远处再交给相应的河曲、三角洲汊口、第三条支流等剖面。
function watercourses(t) {
  const f=t.phase;
  const channels=(t.channels??[]).flatMap(line=>segments(line));
  const cuts=(t.channels??[]).flatMap(line=>{
    if(line.length<2) return [];
    const ends=[];
    for(const [a,b] of [[line[1],line[0]],[line.at(-2),line.at(-1)]]) {
      const d=length(a,b);
      if(d<.01||Math.hypot(b.x,b.z)<12) continue;
      const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d;
      const run=[b];
      for(let i=1;i<=12;i++) {
        const drift=4*Math.sin(i*.7+f)*ease(0,3,i);
        run.push({x:b.x+dx*i*12-dz*drift,z:b.z+dz*i*12+dx*drift});
      }
      ends.push(...segments(run));
    }
    return ends;
  });
  return channels.concat(cuts);
}
function landform(t,water,streams) {
  const {phase:f,form,flip=1,yaw=0}=t,cs=Math.cos(yaw),sn=Math.sin(yaw);
  return (p,edge,n)=>{
    const u=flip*(p.x*cs-p.z*sn),v=p.z*cs+p.x*sn;
    const across=u+3*Math.sin(.085*v+f),down=v+2.8*Math.cos(.105*u-f);
    const ch=gap(p,streams),ripple=Math.sin(.29*u+f)*Math.sin(.21*v)*.42;
    const ridge=Math.abs(across),hills=n*2.6+Math.cos(v*.073+u*.14)*1.9;
    const coast=distance=>water+Math.max(-3.2,Math.min(1.7,(distance+ripple)*.58))+.34*n;
    const branch=(natural,width)=>coast((streams.length?ch:natural)-width);
    const apron=ease(2,28,edge);
    switch(form) {
      case 'L01': { // 纵脊，北段有越岭鞍口
        const spine=5-Math.min(14,ridge*.48)-4*ease(-6,16,down);
        return spine+hills*(.42+apron)-3.8*Math.exp(-((v+26)**2)/48);
      }
      case 'L02': // 河湾，水线向两侧冲积地逐渐抬升
        return branch(Math.abs(down-3*Math.sin(u*.08)),4.3+1.5*n)+ease(8,29,ch)*(.9+hills*.52);
      case 'L03': { // 分汊滩岛，向外海渐没
        const fork=Math.min(Math.abs(down+across*.48),Math.abs(across-.41*down),Math.abs(down-6));
        return branch(fork,3.5+2*apron)+ripple-.8*apron-2.8*ease(26,70,v);
      }
      case 'L04':
        return 4+Math.min(12,Math.max(-11,(-down+.19*ridge)*.36))+hills*.68;
      case 'L05': { // 火山口破口朝南，熔沟切开外肩
        const notch=ease(6,24,down)*(1-ease(2,11,Math.abs(across+6)));
        return 5+8*Math.exp(-((edge-7)**2)/112)+hills*1.3-11*notch-5*apron;
      }
      case 'L06':
        return -6+19*ease(-1,13,-down)-5*ease(12,32,down)+hills;
      case 'L07': {
        const axis=streams.length?ch:ridge;
        return coast(axis-3.7)+ease(4,23,axis)*(13+Math.max(-7,Math.min(6,-v*.24))+hills);
      }
      case 'L08': { // 月牙内滩接远岸，内湖水面越过街区边界
        const lake=Math.hypot(across*.96,down-29)-32;
        return coast(Math.min(lake,ch-3))+ease(0,18,lake)*(2+hills);
      }
      case 'L09':
        return 1.7+hills*.73+Math.max(0,4.5-Math.abs(across*.64+down*.48))*apron+ripple;
      case 'L10': { // 沿主汊延伸的两岸泥洲，中间留出宽水道。小尺度起伏只改变高程。
        const bend=u+5.6*Math.sin(v*.065+f)+2.1*Math.sin(v*.127-f);
        const spit=Math.abs(bend-7*Math.sin(f))-(16+3*Math.cos(.081*v+f));
        const cut=Math.abs(v+6*Math.cos(.075*bend-f)+12*Math.sin(f))-(3.8+1.6*n);
        const bank=Math.min(spit,cut,ch-3.7)+1.3*n;
        return water+lerp(-1.65,.89,ease(-3,3.8,bank))+.2*n+.25*ripple+.54*ease(8,27,bank);
      }
      case 'L11':
        return -4+ease(2,30,ridge)*(16+4*n)+hills*.6+3*ease(0,26,-down);
      case 'L12': { // 岬岩自陆侧探入海中，岬端散布离岸礁
        const cape=Math.min(18-down,15-ridge-.28*down);
        return coast(Math.min(cape,ch-2))+ease(0,16,cape)*(6+hills)+
          Math.max(0,4.1-1.7*Math.abs(ridge-19))*Math.max(0,n);
      }
      case 'L13': {
        const haul=ease(2,9,Math.abs(down+.42*u));
        const level=Math.min(14,edge*.71)+hills*.76+.66*Math.sin(.19*down+.13*across);
        const ledge=3.15*Math.floor(level/3.15);
        const bench=lerp(level,ledge+3.15*ease(1.36,2.99,level-ledge),.88);
        return -3+bench*haul+Math.min(0,edge*.35)+ripple;
      }
      case 'L14': {
        const level=4.8+Math.max(-8,Math.min(12,-.36*down+.09*across+hills*.33));
        const stair=Math.floor(level/1.5)*1.5;
        return stair+1.5*ease(.64,1.5,level-stair)+.11*n;
      }
      case 'L15': {
        const breakAt=Math.min(8,7-.35*down)+1.2*n;
        return 9-14*ease(breakAt-3,breakAt+2,edge)-4*apron+hills*(.24+apron);
      }
      case 'L16': {
        const axis=streams.length?ch:Math.min(Math.abs(ridge+.86*down),Math.hypot(across,Math.min(0,v)));
        return coast(axis-3.5)+ease(4,24,axis)*(6+hills*1.3);
      }
      default:return hills;
    }
  };
}

// 天然坡不铺规整的墙砖，地方石材保留色调，岩层和积土提供颗粒。
function natural(id) {
  if(['yoimiIshigaki','mornhallCutRock','aldenLoessWall','aldenPlinth','weatheredStone','ashportTarGranite'].includes(id))
    return 'strataRock';
  if(id==='blackwellDampFoot') return 'lichenRock';
  return id==='kalmorBasaltCol'?'basalt':id;
}
// 三层纹理在一张连续的地床上插值，指定区、岸线、坡脚共享同一套权重。
function slopeSkin(grid,count,palette,context,mesh) {
  const {main,cliff,foot,zones}=palette;
  const {layout,water,pools,phase,datum,walls,foundations}=context;
  const banks=pools.map(b=>({level:b.height,distance:patchDistance(b.ring)}));
  const edges=walls.filter(w=>!['skyline','canopy'].includes(w.kind));
  const sites=[...context.sites.values()].flat();
  const swales=stableCode(layout.id)*.000003+phase,form=layout.terrain?.form;
  const ids=[...new Set([...main,cliff,foot,...zones.map(z=>z.material)])];
  const layers=[...new Set([cliff,...main,foot,'lichenRock','strataRock','mud'].map(natural))].slice(0,3);
  const colors=new Map();
  for(const id of ids) {
    const sample=acquireSurface(id);
    if(!sample) continue;
    try {colors.set(id,new T.Color(sample.spec.baseColor));}
    finally {sample.release();}
  }
  const rock=colors.get(cliff),tint=new T.Color();
  const field=grid.map(([x,y,z],i)=>{
    const p={x,z},left=grid[i%count?i-1:i],right=grid[i%count<count-1?i+1:i];
    const near=grid[i-count]??grid[i],far=grid[i+count]??grid[i];
    const dx=(right[1]-left[1])/(right[0]-left[0]),dz=(far[1]-near[1])/(far[2]-near[2]);
    const grade=Math.hypot(dx,dz),scale=1/Math.hypot(grade,1);
    const vertex={xyz:grid[i],normal:[-dx*scale,scale,-dz*scale]};
    if(!rock) return vertex;
    const lift=y-datum,basin=(left[1]+right[1]+near[1]+far[1])*.25-y;
    const u=x+4*Math.sin(.11*z+.15*y+phase),v=z+3*Math.cos(.13*x-.18*y-swales);
    const grain=Math.sin(.42*u+.31*v+swales)*Math.cos(.24*v-.39*u+phase);
    const fold=.48*Math.sin(u*.136+v*.071+phase)+.34*Math.cos(v*.216-u*.043+swales)+
      .22*grain+.2*Math.sin(lift*.73+.12*v);
    const wet=form==='L10'?.18+.09*grain:.68+.31*grain+.24*fold;
    let shore=water===null?0:1-ease(wet-.38,wet+.9,y-water),root=0;
    for(const b of banks) shore=Math.max(shore,(1-ease(wet-.38,wet+.9,y-b.level))*
      (1-ease(1,5,b.distance(p,5)-fold)));
    for(const distance of foundations) root=Math.max(root,1-ease(-.4,3.6,distance(p,5)-.86*grain-.63*fold));
    for(const w of edges) root=Math.max(root,(1-ease(.8,5,gap(p,w.line)-fold))*ease(0,3,w.height-y));
    const steep=ease(.28,1.23,grade+.14*grain+.18*fold);
    // 在凹坡、墙根和冲积带汇集湿土。梯田的湿痕沿真实的坎脚衰减，避免悬空短渠。
    const hollow=ease(.025,.62,basin+.08*grain);
    const toe=Math.max(shore,.83*root,hollow,water===null?.64*(1-ease(-1.8,.5,lift-.6*fold)):0);
    const weights=[0,0,0];
    tint.setRGB(0,0,0);
    function mix(id,t) {
      if(t<=0) return;
      tint.lerp(colors.get(id)??rock,t);
      const j=Math.max(0,layers.indexOf(natural(id)));
      for(let k=0;k<3;k++) weights[k]=lerp(weights[k],Number(j===k),t);
    }
    mix(main[0],1);
    mix(main[1],ease(-.38,.62,fold));
    if(main[2]) mix(main[2],.83*(1-ease(-.82,.08,fold+.23*grain)));
    for(const zone of zones) {
      const dist=zone.distance(p,6)-1.26*grain-.91*fold;
      mix(zone.material,.86*(1-ease(-2.9,3.7,dist)));
    }
    mix(cliff,.93*steep);
    mix(foot,.92*toe*(1-.38*steep));
    // 相邻材质共用一部分母岩色。雪盖与下层岩面仍保留足够的亮度差。
    const snow=form==='L11'||main.includes('snowSlush');
    tint.lerp(rock,snow?.08:.29);
    let contact=0,track=0;
    for(const site of sites) {
      if(Math.abs(site.p.x-x)>32||Math.abs(site.p.z-z)>32) continue;
      contact=Math.max(contact,1-ease(site.width*.32,site.width*.94,length(site.p,p)));
      track=Math.max(track,1-ease(.48,2.4,gap(p,site.track)+.41*grain));
    }
    tint.lerp(rock,track*.49);
    const shade=(1+.064*grain+.087*fold-.14*root-.16*shore-(form==='L14'?.24:.12)*hollow)*
      (1-.51*contact)*(1+.36*track);
    vertex.tint=tint.multiplyScalar(shade).toArray();
    vertex.weights=[weights[1],weights[2]];
    return vertex;
  });
  const points=[],normals=[],dyes=[],blends=[];
  function face(a,b,c) {
    for(const q of [field[a],field[b],field[c]]) {
      points.push(...q.xyz);normals.push(...q.normal);
      if(q.tint) {dyes.push(...q.tint);blends.push(...q.weights);}
    }
  }
  for(let j=1;j<count;j++) for(let i=1;i<count;i++) {
    const a=(j-1)*count+i-1,b=a+count;
    face(a,b,a+1);face(a+1,b,b+1);
  }
  const node=mesh(points,layers[0],'earth/'+layout.id,null,normals,dyes.length?layers:null);
  if(node.material.userData.hd2d&&dyes.length) {
    node.geometry.setAttribute('color',new T.Float32BufferAttribute(dyes,3));
    node.geometry.setAttribute('cover',new T.Float32BufferAttribute(blends,2));
    node.material.vertexColors=true;
  }
  const rim=[],last=count*count-1;
  for(let i=0;i<count-1;i++) rim.push(grid[i]);
  for(let i=count-1;i<last;i+=count) rim.push(grid[i]);
  for(let i=last;i>last-count+1;i--) rim.push(grid[i]);
  for(let i=last-count+1;i>0;i-=count) rim.push(grid[i]);
  return rim;
}
// 网格中心仍用规则端 1.5 m 的同一批 Float32 样本。坡脚以外逐渐疏采样，
// 远端仍连在同一张网中，只有雾后的最外圈有侧壁和底盖。
function groundField(layout,plan,city,low,mesh) {
  const t=layout.terrain,form=t?.form,forest=!t&&city==='sylvane'&&layout.origin.y>=24;
  const walls=outcrops(layout),water=t?(t.basin??(form==='L07'?low-1:null)):null;
  const pools=(layout.backdrop??[]).filter(b=>b.kind==='water');
  const shores=t?[]:pools.map(b=>({height:b.height,distance:patchDistance(b.ring)}));
  const datum=Math.min(low,forest?-25:Infinity,...pools.map(b=>b.height-1.6),
    ...(!t&&city==='velk'?walls.map(b=>b.height-3):[]));
  const samples=t?.centres?.length?settlementField(t.centres,t.basin,t.phase,form):null;
  const channels=t?watercourses(t):[];
  const extension=t&&landform(t,water,channels),f=t?.phase??stableCode(layout.id)%628*.01;
  const footprint=layout.surfaces.flatMap(s=>s.outline).concat(layout.lots.flatMap(l=>l.footprint));
  const {x0,x1,z0,z1}=ringBounds(footprint);
  const bounds=t?.boundary?.length?t.boundary:plan.outline.length?plan.outline:
    t&&layout.backdrop?.[0]?.ring.length>2?layout.backdrop[0].ring:[{x:x0,z:z0},{x:x1,z:z0},{x:x1,z:z1},{x:x0,z:z1}];
  const district=contour(bounds);
  const links=plan.links.flatMap(c=>segments(stepsOf(c)).map(s=>({...s,c,r:c.width/2})));
  const exits=(t?.exits??[]).flatMap(line=>segments(line));
  const remote=plan.neighbors.map(b=>({...b,distance:b.outline.length?patchDistance(b.outline):p=>length(b.origin,p)-9}));
  // 沼堤、汇口和海岬的相邻街区标高不同，不能把本区水面水平铺到低岸桥板上。
  // 仅对下降的桥段和接岸短巷退水。水面和河床使用同一个局部落差，保留河槽深度。
  const falls=t?.basin!=null?links.filter(s=>Math.min(s.a.y,s.b.y)<water+.55):[];
  function waterAt(p) {
    let level=water;
    for(const s of falls) {
      const t=along(s,p),d=Math.hypot(p.x-s.a.x-t*s.x,p.z-s.a.z-t*s.z)-s.r;
      if(d>23) continue;
      const under=Math.min(s.a.y,s.b.y)-.58;
      level=Math.min(level,lerp(under,water,ease(6,23,d)));
    }
    for(const n of falls.length?remote:[]) {
      const under=Math.min(n.origin.y+water,n.at.y-.58);
      level=Math.min(level,lerp(under,water,ease(12,32,length(p,n.at))));
    }
    return level;
  }
  const reserved=layout.surfaces.map(s=>({s,distance:patchDistance(s.outline),deck:span(s)}));
  const lots=layout.lots.map(l=>({y:l.base.y,distance:patchDistance(l.footprint)}));
  const slope=slopePalette(t,city),rocks=slope.cliff,soil=slope.main[0];
  function clearance(p) {
    let clear=gap(p,exits)-2.25;
    for(const s of links) clear=Math.min(clear,gap(p,[s])-s.r);
    for(const lot of lots) clear=Math.min(clear,lot.distance(p));
    for(const pad of reserved) clear=Math.min(clear,pad.distance(p));
    for(const b of remote) clear=Math.min(clear,b.distance(p),length(b.at,p)-4);
    return clear;
  }
  // 走面以下保留一道埋深。所有道路都限高；实地路另做带斜肩的连续填方，
  // 水道、桥腹与高架木廊只限高，不抬起河床或谷底。
  // 旧快照未必附带邻区 connection，但仍有含标高的出口折线。
  const corridors=links.concat(exits.filter(s=>Number.isFinite(s.a.y)&&Number.isFinite(s.b.y))
    .map(s=>({...s,r:2.25})));
  function grade(p,y,pad) {
    // 先求最高填方，再以它为共同起点向每条低路、低台退坡。
    // 若直接用原地高插值，刚进入相邻台地影响圈的一点便会清空整列填方。
    const limits=[];
    let fill=y;
    for(const s of corridors) {
      const a=s.a,b=s.b,r=s.r+pad+4;
      if(p.x<Math.min(a.x,b.x)-r||p.x>Math.max(a.x,b.x)+r||
         p.z<Math.min(a.z,b.z)-r||p.z>Math.max(a.z,b.z)+r) continue;
      const u=along(s,p),d=Math.hypot(p.x-a.x-u*s.x,p.z-a.z-u*s.z)-s.r;
      if(d>=pad+4) continue;
      const h=lerp(a.y,b.y,u),air=s.c&&overpass(s.c,forest,form);
      const weight=1-ease(pad,pad+4,d);
      // 路口外一整格也要受限，防止斜穿网格的道路被高侧的第三顶点盖住。
      const rise=Math.abs(b.y-a.y),margin=Math.min(rise,pad*rise/Math.sqrt(s.d));
      limits.push(h-(air?.96:.36)-margin-Math.max(0,d)*.16,weight);
      if(t&&s.c&&!air) fill=Math.max(fill,lerp(y,h-.52-Math.max(0,d)*.63,weight));
    }
    for(const {s,distance,deck} of reserved) {
      const d=distance(p,pad+2.5);
      if(d>pad+2.5) continue;
      const h=surfaceY(s,p),w=1-ease(pad,pad+2.5,d);
      limits.push(h-(deck?.76:.21),w);
      if(t&&!deck) fill=Math.max(fill,lerp(y,h-.55-Math.max(0,d)*.85,w));
    }
    for(const lot of lots) {
      const d=lot.distance(p,pad+2.5);
      if(d>pad+2.5) continue;
      const w=1-ease(pad,pad+2.5,d);
      limits.push(lot.y-.25,w);
      if(t) fill=Math.max(fill,lerp(y,lot.y-.66-Math.max(0,d)*.79,w));
    }
    for(const b of remote) {
      const d=b.distance(p,pad+13),end=length(p,b.at);
      if(d>pad+13&&end>pad+18) continue;
      const shoulder=ease(4,18,end);
      const fold=Math.sin(.217*p.x+.083*p.z+f)+.52*Math.sin(.39*p.z-.135*p.x+f);
      const delta=Math.max(-5,Math.min(5,b.origin.y-b.at.y));
      // 沼堤远岸通常仅高出水面 0.6 m。邻区限高线反复穿水会切出等距圆塘，
      // 只在接桥处压低泥面，保留由河槽和外岸剖面形成的水道。
      const lowBank=water!==null&&Math.min(b.at.y,b.origin.y)-water<1;
      const ripple=lowBank?.10:.46;
      const toe=b.at.y+delta*ease(7,29,end)-.65+shoulder*ripple*fold;
      const coast=Math.min(d,end-7)+1.43*fold*shoulder;
      const bank=1-ease(-2,pad+10,coast);
      limits.push(toe+.31*shoulder,bank);
      // 木廊等高架出口的对岸用桩落地，不能沿邻区整个轮廓拔起几十米。
      if(!forest&&form!=='L10'&&!(city==='sylvane'&&b.at.y>low+12))
        fill=Math.max(fill,lerp(y,toe-.26-Math.max(0,coast)*.33,bank));
    }
    let top=fill;
    for(let i=0;i<limits.length;i+=2) top=Math.min(top,lerp(fill,limits[i],limits[i+1]));
    return top;
  }
  const radius=Math.max(155,Math.max(x1,z1,-x0,-z0)*3.5+36-datum,
    ...plan.links.flatMap(c=>stepsOf(c).map(p=>Math.max(Math.abs(p.x),Math.abs(p.z))+38)));
  const extent=Math.max(70,...corridors.map(s=>Math.max(Math.abs(s.a.x),Math.abs(s.a.z),
    Math.abs(s.b.x),Math.abs(s.b.z))+6));
  const positive=[0],step=t?1.5:3;
  while(positive.at(-1)<radius) {
    const u=positive.at(-1);
    positive.push(u+(u<46?step:u<Math.min(120,extent)?3:u<140?7:Math.min(26,u*.1)));
  }
  const axis=positive.slice(1).reverse().map(x=>-x).concat(positive);
  const count=axis.length,grid=[],side=[];
  let floor=Infinity;
  for(let j=0;j<count;j++) for(let i=0;i<count;i++) {
    const x=axis[i],z=axis[j],p={x,z};
    const n=Math.sin(x*.163+f)*Math.cos(.119*z-f)*.68+Math.sin(.37*z-.28*x+f)*.31+
      Math.sin(.56*x+.23*z)*.16;
    const d=district(p);
    let y,channel=Infinity;
    if(t) {
      const hi=extension(p,d,n);
      const ix=x/1.5+32,iz=z/1.5+32;
      const interior=ix>=0&&ix<64&&iz>=0&&iz<64&&Number.isInteger(ix)&&Number.isInteger(iz);
      const blend=Math.max(ease(-5,9,d),ease(33,45,Math.max(Math.abs(x),Math.abs(z))));
      y=interior&&samples?lerp(samples[iz*64+ix]-.09,hi,blend):hi;
      if(channels.length&&water!==null) {
        // 从原内场剖出低于水位的河槽，村心与远坡使用相同的水脉。后续填方只在实岸回填。
        const bank=gap(p,channels)-(form==='L10'?1.6:form==='L07'?3.7:form==='L03'?3.5:2.9);
        channel=ease(-1.3,2.6,bank);
        y=Math.min(y,lerp(water-1.34+n*.23,y,channel));
      }
    } else {
      // 地下城、码头和栈道均按其实际最低水位留出底层深度。
      y=datum+n*.31;
      const shore=shores.some(b=>b.distance(p,0)<0);
      if(!shore) y+=ease(3,35,d)*(forest?1:4.2+3*n+2*Math.sin(f+x*.064+z*.073));
      for(const b of walls) {
        const dist=gap(p,b.line),cliff=!['skyline','canopy','shore'].includes(b.kind);
        if(dist>=18||forest) continue;
        const h=cliff?b.height-1.5+n*1.9:Math.min(b.height-4,low+2+n);
        const lift=(1-ease(1,cliff?13:9,dist+n))*ease(-2,7,d);
        if(!shore||cliff) y=Math.max(y,lerp(datum,h,lift));
      }
      // 在手绘水面的边线以内浅滩起坡，保留原水口，遮住水片的竖切端和悬空水沿。
      // 水面比地床低很多的暗渠由原有挡墙围合。桥面和踏步仍由下方的限高统一处理。
      for(const b of shores) {
        const bank=b.distance(p,11);
        if(bank< -4||bank>11||b.height<datum) continue;
        const lip=ease(-4,-.48,bank+.87*n)*(1-ease(3,11,bank));
        y=Math.max(y,lerp(y,b.height+1.08+.41*n,lip));
      }
    }
    const stride=Math.hypot(Math.max(axis[i+1]-x||step,x-axis[i-1]||step),
      Math.max(axis[j+1]-z||step,z-axis[j-1]||step));
    const beforeFill=y;
    y=grade(p,y,stride);
    // 填方只能由河岸向外抬升。高桥两侧的宅地限高不能成为横断河心的堤坝。
    if(channel<1&&beforeFill<water) y=Math.min(y,lerp(beforeFill,y,channel));
    if(form==='L08'&&beforeFill<water-.28) y=Math.min(y,lerp(beforeFill,y,ease(-1.24,-.28,beforeFill-water)));
    if(falls.length) y=Math.min(y,y+(waterAt(p)-water)*ease(-.3,1.3,water+1.35-y));
    y=Math.fround(y);
    grid.push([x,y,z]);floor=Math.min(floor,y-1.1);
  }
  const index=(i,j)=>j*count+i;
  // 只向下削尖峰，保持限高与过水断面。按实际网距处理过渡到远景的稀疏网格。
  // 斜邻点也参与，防止在两条斜交的街道间留下单顶点高脊。
  const maxRise=form==='L13'?1.28:t?1.05:city==='mornhall'?2.4:1.34;
  for(const dir of [1,-1]) {
    const begin=dir>0?1:count-2;
    for(let j=begin;j>0&&j<count-1;j+=dir) for(let i=begin;i>0&&i<count-1;i+=dir) {
      const a=index(i,j),p=grid[a];
      for(const delta of [-dir,-dir*count,-dir*count+1,-dir*count-1]) {
        const q=grid[a+delta];
        p[1]=Math.min(p[1],Math.fround(q[1]+maxRise*Math.hypot(p[0]-q[0],p[2]-q[2])));
      }
    }
  }
  const sites=bankSites({at,layout,water,waterAt,plan,links,district,form,pools},city);
  const rim=slopeSkin(grid,count,slope,{layout,water,pools,phase:f,datum,walls,sites,
    foundations:[...lots,...reserved.filter(p=>!p.deck)].map(p=>p.distance)},mesh);
  for(const [i,a] of rim.entries()) {
    const b=rim[(i+1)%rim.length],u=[a[0],floor,a[2]],v=[b[0],floor,b[2]];
    side.push(...a,...b,...v,...a,...v,...u,...u,...v,0,floor,0);
  }
  mesh(side,rocks,'earth-rim/'+layout.id);
  function cell(x) {
    let a=0,b=count-1;
    while(b>a+1) {
      const k=(a+b)>>1;
      if(axis[k]>x)b=k;else a=k;
    }
    return a;
  }
  function at({x,z}) {
    const i=cell(x),j=cell(z),a=index(i,j),b=a+count;
    const u=clamp((x-axis[i])/(axis[i+1]-axis[i])),v=clamp((z-axis[j])/(axis[j+1]-axis[j]));
    return u+v<=1?grid[a][1]*(1-u-v)+grid[a+1][1]*u+grid[b][1]*v:
      grid[b+1][1]*(u+v-1)+grid[a+1][1]*(1-v)+grid[b][1]*(1-u);
  }
  const borders=layout.surfaces.flatMap(s=>[s.outline,...s.holes??[]].flatMap(r=>segments(r,true)));
  return {at,walls,water,waterAt,falling:!!falls.length,channels,pools,rocks,soil,slope,form,city,
    radius,clearance,district,forest,plan,layout,links,borders,sites};
}
function overpass(c,forest,form) {
  return forest||(form&&c.kind==='quaystep')||['bridge','cable','ferry','zipline','ladder','lift','winch'].includes(c.kind);
}

// 露头沿等高线生长。每种地貌给出成簇数量、典型走向长度、露高、进深比、断面和覆盖层。
// 河漫滩以低矮冲积舌为主，峡谷和采坑能看清岩阶，雪坡、林地则有较厚的覆盖层。
const strata={
  L01:[31,7.8,1.7,.54,'strataRock','lichenRock'],
  L02:[23,8.2,.74,.47,'lichenRock','riverPebble'],
  L03:[25,7.5,.51,.64,'riverPebble','sandRipple'],
  L04:[25,9.3,1.6,.46,'ochreCliff','sandRipple'],
  L05:[37,5.5,2.2,.68,'basalt','kalmorSlagFoot'],
  L06:[29,9.2,2.6,.38,'blackwellShale','strataRock'],
  L07:[32,10.2,2.6,.46,'blackwellShale','strataRock'],
  L08:[21,6.2,.84,.71,'lichenRock','sandRipple'],
  L09:[23,5.7,1.2,.76,'lichenRock','sylvaneMossFoot'],
  L10:[21,6.5,.44,.64,'fenMud','sylvaneMossFoot'],
  L11:[28,8.1,2.1,.58,'strataRock','snowSlush'],
  L12:[36,6.7,1.8,.67,'strataRock','lichenRock'],
  L13:[39,9.8,2.7,.52,'blackwellShale','strataRock'],
  L14:[24,9.1,.94,.58,'lichenRock','sylvaneMossFoot'],
  L15:[32,8.6,2.5,.43,'ochreCliff','strataRock'],
  L16:[25,7.8,.87,.52,'strataRock','riverPebble'],
  alden:[18,8.9,.96,.67,'ochreCliff','sandRipple'],
  kalmor:[26,6.6,2.05,.58,'basalt','kalmorSlagFoot'],
  yoimi:[28,8.4,1.54,.59,'strataRock','lichenRock'],
  velk:[20,8.7,1.95,.46,'strataRock','snowSlush']
};
// 沿高台和道路填方的真实侧棱采石。每层都是单独封底的岩体，后缘埋进
// 原侧墙，凿孔与劈裂从正面轮廓切进去。通道、井口、架空桥下不填石。
function quarryFaces(bed,mesh,seed) {
  const {at,layout}=bed;
  let piece=0;
  function solid(ring,rock) {
    const data={top:[],side:[]},name='quarry/'+piece++;
    shell({outline:ring,elevation:{kind:'flat'},edge:[]},p=>p.bottom,data,p=>p.y);
    mesh(data.top,'strataRock',name);
    mesh(data.side,rock,name);
  }
  function cut(owner,a,b,key) {
    const len=length(a,b);
    if(len<.72||Math.abs(b.y-a.y)>len*.47) return;
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
    const point=(u,v)=>({x:a.x+dx*u+dz*v,z:a.z+dz*u-dx*v});
    const count=Math.ceil(len/7.2);
    for(let i=0;i<count;i++) {
      const code=stableCode([seed,owner.id,key,i].join('/'));
      const width=len/count,u0=i*width,midU=u0+width*.5;
      const top=Math.min(a.y,b.y)+Math.abs(a.y-b.y)*(a.y<b.y?i:count-1-i)/count-.19;
      const floor=at(point(midU,.56)),drop=top-floor;
      if(drop<1.12) continue;
      let reach=Math.min(2.22,.34*drop+.36);
      // 沿采面向外试探，窄处先收坡脚，最后才断开整段。
      const samples=Math.ceil(width/.42);
      for(let j=0;j<=samples&&reach>.19;j++) {
        const pos=u0+width*j/samples;
        while(reach>.19&&hasLowerRoute(bed,point(pos,reach*.5),top,reach*.5+.22,owner)) reach-=.19;
      }
      if(reach<.2) continue;
      // 开采台阶横贯一段山体。每个断面由后缘、岩唇、斜向凿面和坡脚组成。
      // 台阶逐层向外放，楔孔止于岩唇，只有大裂隙深入下半段。
      const layers=Math.min(11,Math.max(1,Math.round(drop/(.93+code%13*.026))));
      for(let j=0;j<layers;j++) {
        const bit=stableCode(code+'/bench/'+j),t=j/layers,phase=bit%628*.01;
        const y=top-t*drop-(bit%17)*.012,depth=reach*(.21+.59*t+(bit>>>8)%12*.017);
        const foot=top-drop*(j+1)/layers-.37;
        const face=[],cap=[],name='quarry/'+piece++;
        const crack=.24+(bit>>>16)%53*.01,slot=crack>.5?.16:.69;
        const cuts=[[0,0],[.09,0],[.91,0],[1,0],[crack-.068,0],[crack,1],[crack+.062,0]];
        if(width>2.3&&bit%3) for(let m=0;m<3;m++) {
          const f=slot+.068*m;
          cuts.push([f-.018,0],[f,.43],[f+.018,0]);
        }
        let prev;
        for(const [f,notch] of cuts.sort((a,b)=>a[0]-b[0])) {
          const u=u0+width*f,wave=Math.sin(phase+5*f);
          const line=y+.11*wave-.115*f-.084*notch;
          const edge=.46+.54*ease(0,.12+.08*Math.sin(phase),Math.min(f,1-f));
          const d=depth*edge*(.90+.086*wave);
          const base=j===layers-1?Math.min(foot,at(point(u,d))-.24):foot;
          const v=(out,h,shift=0)=>{
            const p=point(u+shift,out);
            return [p.x,h,p.z];
          };
          // 下缘沿切面方向偏移，保留相邻切线的次序，裂隙顺石理斜落。
          const shift=width*.081*Math.sin(Math.PI*f)*Math.cos(phase);
          const flare=width<2?.32+.51*Math.sin(phase+f):.14*Math.sin(phase+4*f);
          const row=[v(-.16,line),v(d*(.77-.25*notch),line-.044),
            v(d*(1-.36*notch),line-.15-.19*notch),
            v(Math.min(reach,d*((notch===1?.57:.88)+flare)),base+.19,shift),
            v(d*.66,base,shift),v(-.16,base,shift)];
          if(prev) for(let k=0;k<row.length;k++) {
            const m=(k+1)%row.length,side=k===0?cap:face;
            side.push(...prev[k],...row[k],...row[m],...prev[k],...row[m],...prev[m]);
          }
          if(f===0||f===1) for(let k=1;k<row.length-1;k++) {
            const [a,b]=f===0?[k,k+1]:[k+1,k];
            face.push(...row[0],...row[a],...row[b]);
          }
          prev=row;
        }
        mesh(cap,'mornhallFloorShale',name);
        mesh(face,'blackwellShale',name);
      }
      // 坠石随坡脚沉积。每块取坡面实高，外缘石屑逐渐变细。
      for(let j=0;j<Math.ceil(width*3);j++) {
        const bit=stableCode(code+'/chip/'+j),f=j/(width*3);
        const u=u0+width*(.1+(bit%81)*.01),v=reach*(.65+.75*f);
        const r=(.26+(bit>>>9)%23*.013)*(1-.68*f),p=point(u,v);
        if(bed.clearance(p)<r+.08||at(p)>top-1) continue;
        const ring=[];
        for(let k=0;k<6;k++) {
          const theta=(k+bit%13*.21)*Math.PI/3;
          const q=point(u+r*Math.cos(theta),v+r*.76*Math.sin(theta));
          ring.push({...q,y:at(q)+r*(.46+.32*Math.sin(theta+bit)),bottom:at(q)-r-.12});
        }
        solid(ring,bit%3?'blackwellShale':'strataRock');
      }
    }
  }
  for(const s of layout.surfaces) if(!span(s)) {
    const reverse=sign(s.outline)<0;
    for(const [i,p] of s.outline.entries()) {
      const [a,b]=[p,s.outline[(i+1)%s.outline.length]].map(q=>({...q,y:surfaceY(s,q)}));
      cut(s,reverse?b:a,reverse?a:b,i);
    }
  }
  for(const [c,route] of bed.routes) if(!overpass(c,false,bed.form)) {
    // 区际道以半米左右的短段描弧，同向短段合成一个开采口，弯折处断开。
    for(const {rows,i} of route.runs) for(const side of [0,1]) {
      for(let j=0,end;j<rows.length-1;j=end) {
        const a=rows[j][side];
        end=j+1;
        if(suspended(a,c,bed)||suspended(rows[end][side],c,bed)) continue;
        while(end+1<rows.length) {
          const b=rows[end+1][side];
          if(length(a,b)>6.8||suspended(b,c,bed)) break;
          const line=segments([a,b]);
          if(!line.length||rows.slice(j+1,end+1).some(row=>gap(row[side],line)>.095||
            Math.abs(row[side].y-lerp(a.y,b.y,along(line[0],row[side])))>.12)) break;
          end++;
        }
        const b=rows[end][side];
        cut(c,side?a:b,side?b:a,i+'/'+j+'/'+side);
      }
    }
  }
}

// 井沿背景线围绕原点顺序闭合。按同一条径向剖面贯通岩背、檐口、冰瀑和崩积坡。
// 每段都沿用存档标高，桥口下切处只在地床以下接续，避免穿过索桥。
function rimShelf(bed,mesh) {
  const {backdrop,bands}=bed.layout,low=Math.min(...bands);
  const profiles=[],snow=[],shale=[],ice=[];
  let offset=0;
  for(const [i,wall] of backdrop.entries()) {
    const [a,b]=wall.ring,len=length(a,b),n=Math.ceil(len/.42);
    const prev=backdrop[(i+backdrop.length-1)%backdrop.length],next=backdrop[(i+1)%backdrop.length];
    const notch=wall.height<low-.18;
    for(let j=0;j<n;j++) {
      const u=j/n,p=mid(a,b,u),r=Math.hypot(p.x,p.z),s=offset+u*len;
      const point=d=>({x:p.x*(1-d/r),z:p.z*(1-d/r)});
      const vertex=(d,y)=>{const q=point(d);return [q.x,y,q.z];};
      const fold=Math.sin(s*.53+.8*Math.cos(s*.51)),fault=Math.sin(s*1.62+i*.33);
      const grain=Math.sin(s*13.18),flute=.5+.5*Math.sin(s*4.7+2*fold);
      const drift=wall.style==='snowSlush',fall=!notch&&wall.style==='glacier'&&
        u>.06+.07*Math.sin(i)&&u<.88+.08*Math.cos(i*1.8)&&fault+fold*.72>-.96;
      const flow=fall?.23+.54*flute:0;
      const join=u<.5?prev:next;
      const level=lerp(Math.min(wall.height,join.height),wall.height,ease(0,1.7,len*Math.min(u,1-u)));
      const height=level-.29+.43*fold+.11*fault+.04*grain;
      const ridge=1.32+.66*fold+.38*fault+.14*grain+flow;
      const shelf=fall?.17:.18+1.05*ease(-.62,.5,Math.cos(.74*s)+.42*fault);
      const apron=4.63+.24*Math.sin(.38*s)+.12*fold;
      const toe=Math.max(ridge+shelf+.92,apron),earth=bed.at(point(toe));
      const top=notch?Math.min(height,earth-.5):height;
      const crust=.17+.13*flute+(drift?.31:.04);
      const lip=top-crust,foot=Math.min(lip-1.63,earth-.86);
      const base=Math.min(earth-2.3,foot-1.4,bed.at(point(-3))-1.5,bed.at(point(toe+.47))-1.4);
      const seam=lerp(lip,foot,.32+.12*Math.sin(s*.56)+.03*fault);
      const face=ridge+.12+.15*fault,step=face+shelf;
      const fan=Math.max(step+.25,toe-.58+.06*fault);
      const bank=Math.min(seam-.42,bed.at(point(fan))+.16+.15*fold+.06*fault);
      // 两道错位断层。冰流沿同一网格的凹槽下行，落脚摊宽；碎雪只留在缓坡。
      profiles.push({fall,shelf,points:[
        vertex(-3,base),vertex(-3,Math.min(top-.6,bed.at(point(-3))-.25)),
        vertex(-1.6,top-.22+.25*fault),vertex(ridge-.48,top+.1),
        vertex(ridge,top),vertex(ridge+.12,lip),
        vertex(face,lerp(lip,seam,.57)),vertex(face+(fall?.07:.12),seam),
        vertex(step,seam-.08),vertex(step+.11,seam-.23),
        vertex(lerp(step,fan,.61)+.06*grain,lerp(seam,bank,.52+.15*fault)),
        vertex(fan,bank),
        vertex(toe,foot),vertex(toe+.47,base)
      ]});
    }
    offset+=len;
  }
  for(const [i,{points:a,fall,shelf}] of profiles.entries()) {
    const b=profiles[(i+1)%profiles.length].points;
    const rock=fall?ice:shale;
    const layers=[shale,snow,snow,snow,snow,rock,rock,
      fall?ice:shelf>.56?snow:shale,rock,rock,rock,rock,shale,shale];
    for(const [j,out] of layers.entries()) {
      const k=(j+1)%a.length;
      out.push(...a[j],...a[k],...b[k],...a[j],...b[k],...b[j]);
    }
  }
  for(const [key,data] of [['snowSlush',snow],['blackwellShale',shale],['glacier',ice]])
    mesh(data,key,'well-rim');
}

function rockShelves(bed,mesh,seed) {
  const {at,form,water,city}=bed,profile=strata[form??city];
  const iceRim=!form&&bed.layout.id==='velk.d.well_rim';
  if(iceRim) rimShelf(bed,mesh);
  bed.groves=[];
  if(!profile) return;
  const [count,width,height,aspect,rock,cover]=profile;
  const quarry=form==='L13',terraced=form==='L14',snow=form==='L11'||(!form&&city==='velk');
  // 晒谷坡口的靠山侧留出视廊。按存档街轴整体挪开岩棚与伴生树，不裁切地床。
  const approach=terraced&&bed.layout.views?.[0];
  function acrossApproach(p,w) {
    if(!approach) return false;
    const {at:origin,angle}=approach,c=Math.cos(angle),s=Math.sin(angle);
    const x=p.x-origin.x,z=p.z-origin.z,v=x*s+z*c;
    return v>0&&v<25+w*.6&&Math.abs(x*c-z*s)<8+w*.7&&at(p)>origin.y-1.5;
  }
  const mudflat=['L02','L03','L08','L10','L16'].includes(form);
  const seedAngle=(seed%628)*.01,sites=[...bed.sites.values()].flat();
  const dry=p=>water===null?!bed.pools.some(b=>at(p)<b.height&&inRing(p,b.ring)):at(p)>bed.waterAt(p)-(form==='L12'?1.4:.23);
  const safe=(p,r)=>(form?bed.clearance(p)>r:
    bed.district(p)>r+1.5&&bed.links.every(s=>gap(p,[s])>s.r+r+1.4)&&
    bed.plan.neighbors.every(n=>length(p,n.at)>r+n.width*.5+4.8))&&
    !sites.some(s=>length(p,s.p)<r+s.width*.72||gap(p,s.track)<r+.65);
  let made=0;
  const used=[];
  for(let i=0;i<count*6&&used.length<count;i++) {
    const code=stableCode(seed+'/ledge/'+i);
    const angle=seedAngle+i*2.39996+code%19*.032;
    const radius=form?17+(code>>>8)%471*.1:23+(code>>>8)%351*.1;
    const p={x:Math.cos(angle)*radius,z:Math.sin(angle)*radius};
    const w=width*(.65+code%61*.01);
    if(acrossApproach(p,w)) continue;
    if(!dry(p)||!safe(p,w*.58+.44)||used.some(q=>length(p,q)<.49*(w+q.w))) continue;
    const gx=at({x:p.x-2,z:p.z})-at({x:p.x+2,z:p.z});
    const gz=at({x:p.x,z:p.z-2})-at({x:p.x,z:p.z+2});
    const grade=Math.hypot(gx,gz)/4;
    if(grade<.18&&!mudflat&&!quarry&&i<count*2) continue;
    if(grade>.7&&mudflat) continue;
    const bearing=Math.atan2(gz,gx)+(code%17-8)*.023;
    const dx=Math.cos(bearing),dz=Math.sin(bearing);
    const shift=(u,v)=>({x:p.x+dz*u+dx*v,z:p.z-dx*u+dz*v});
    const h=height*(.58+(code>>>11)%61*.01)*(.82+.48*Math.min(1,grade));
    const d=w*aspect*(.78+(code>>>15)%33*.012);
    // 保留同一走向的多道节理。肩线缓倾入山，崖脚逐段埋入采样坡面以下。
    function block(u,v,l,depth,rise,salt,debris=false) {
      const center=shift(u,v);
      if(!dry(center)||!safe(center,l*.52+.23)) return;
      const n=debris?6:10+(salt%5),ring=[],floor=[],head=[],lip=[],foot=[];
      const cap=[],face=[],vein=[],ground=at(center),y=ground+rise*(debris?.91:.82);
      const tilt=(salt%21-10)*(debris?.119:quarry?.014:.029);
      const sin=Math.sin(tilt),cos=Math.cos(tilt);
      let bottom=Infinity;
      for(let j=0;j<n;j++) {
        const bit=stableCode(salt+'/seam/'+j);
        const a=(j+.29+bit%19*.017)*Math.PI*2/n;
        const radius=.41+(bit>>>7)%15*.01;
        const x=l*radius*Math.cos(a),z=depth*radius*Math.sin(a)+(terraced?.66*x*x/l:0);
        const q=shift(u+cos*x-sin*z,v+sin*x+cos*z);
        const g=at(q),back=debris?0:ease(.01,.42,-z/depth);
        const crest=y+(g-ground)*(debris?.61:terraced?.19:.29)+rise*(bit%19-9)*.019;
        // 岩肩向山侧没入土中，正面留断口，缓坡外缘摊作崩积扇。
        const top=lerp(crest,g-.52,back);
        const toe=mid(center,q,1.13+(bit%13)*.019);
        const low=Math.min(top-rise*.6,lerp(at(toe),top,.13));
        ring.push({q,top,toe,low});
        bottom=Math.min(bottom,g-.74,low-.62);
      }
      for(const {q,top,toe,low} of ring) {
        const a=mid(center,q,debris?.53:snow?.68:quarry?.86:.73),b=mid(center,q,.95);
        head.push([a.x,top,a.z]);
        lip.push([b.x,top-rise*(snow?.34:debris?.46:.19),b.z]);
        foot.push([q.x,low,q.z]);
        floor.push([toe.x,bottom,toe.z]);
      }
      // 井沿的风蚀雪面分两坡收边。雪壳和岩层共用肩线，岩身从肩线向外渐展。
      const crust=[];
      if(iceRim) for(let j=0;j<n;j++) {
        const {q,top}=ring[j],wave=Math.sin(salt+j*1.89);
        const p=mid(center,q,.36+.07*wave);
        crust.push([p.x,lerp(y,top,.45)+rise*(.09+.05*wave),p.z]);
        head[j][1]=lerp(y,top,.74);
        lip[j][1]=top-rise*(.24+.06*wave);
      }
      const top=[center.x,y+rise*.1,center.z],base=[center.x,bottom,center.z];
      // 只让采坑里少数裸露的矿石断面见金。借用同一块石头的一面，避免叠面。
      const ore=quarry&&debris&&salt%11===0?(salt>>>6)%n:-1;
      for(let j=0;j<n;j++) {
        const k=(j+1)%n;
        if(iceRim) cap.push(...top,...crust[k],...crust[j],
          ...crust[j],...crust[k],...head[k],...crust[j],...head[k],...head[j]);
        else cap.push(...top,...head[k],...head[j]);
        cap.push(...head[j],...head[k],...lip[k],...head[j],...lip[k],...lip[j]);
        face.push(...base,...floor[j],...floor[k]);
        const band=(upper,lower)=>(j===ore?vein:face).push(...upper[j],...upper[k],...lower[k],...upper[j],...lower[k],...lower[j]);
        if(debris) band(lip,floor);
        else {
          band(lip,foot);
          band(foot,floor);
        }
      }
      const name='ledge/'+made++;
      mesh(face,iceRim?'blackwellShale':rock,name);mesh(cap,debris&&!snow?rock:cover,name);
      if(vein.length) mesh(vein,'mornhallOreVein',name);
    }
    block(0,0,w,d,h,code);
    used.push({...p,w});
    if((!form&&city!=='kalmor'||['L01','L02','L07','L08','L09','L11','L14','L16'].includes(form))&&code%4!==1) {
      // 在背坡和岩阶两翼成林，中间留山口。屋前步道、手绘水面和桥头不种树。
      const trees=form==='L07'?1+code%2:city==='yoimi'?3+code%4:2+code%3;
      for(let j=0;j<trees;j++) {
        const bit=stableCode(code+'/shelter/'+j);
        const q=shift(w*((j+.5)/trees-.5)*1.59,-d*(.56+bit%37*.018));
        if(!safe(q,2.2)||!dry(q)) continue;
        bed.groves.push({p:q,h:2.6+bit%43*.11,code:bit});
      }
    }
    const side=code%2?1:-1;
    const steps=quarry?2+code%3:mudflat?1:1+code%3;
    for(let j=1;j<=steps;j++) {
      const bit=stableCode(code+'/bench/'+j);
      block(side*w*(j%2?.36:-.34),d*(j*.25-.18),w*(.48+bit%37*.01),
        d*(.53+(bit>>>8)%33*.01),h*(.9-.15*j),bit);
    }
    // 碎屑在下坡一侧呈扇形沉积，粒径向外递减。
    const pieces=quarry?11:mudflat||terraced?3:6;
    for(let j=0;j<pieces;j++) {
      const bit=stableCode(code+'/talus/'+j),t=j/pieces;
      const size=(1-.57*t)*(.72+(bit%23)*.067);
      block(w*((bit>>>7)%99-49)*(.009+t*.005),d*(.41+t*.68),size,
        size*(.47+bit%31*.017),size*(.22+bit%15*.016),bit,true);
    }
  }
}

// 沿台沿连续缝合内外两条折线。相邻段共用角点法向及坡脚，同一条坡只在
// 遇到挡墙、桥洞或路口时收端。外沿压进实际地床，任何角度下都没有裸边。
function slopeApron(k,s,bed,mesh,seed) {
  if(span(s)) return;
  const ring=s.outline,N=ring.length,reverse=sign(ring)<0;
  const edge=i=>s.edge[(i+N)%N];
  const slope=i=>['skirt','water'].includes(edge(i)?.kind);
  if(!s.edge.some((_,i)=>slope(i))) return;
  const at=i=>ring[(i+N)%N];
  const normals=ring.map((p,i)=>{
    const q=at(i+1),f=(reverse?-1:1)/length(p,q);
    return {x:(q.z-p.z)*f,z:(p.x-q.x)*f};
  });
  const out=[],footing=[],shoulder=[];
  function row(p,n,r) {
    const y=surfaceY(s,p)-.038,q={x:p.x+r*n.x,z:p.z+r*n.z};
    const h=Math.min(y-.16,bed.at(q)-.32);
    const t=.55+.16*Math.sin(p.x*1.23+p.z*.86);
    const seam=[lerp(p.x,q.x,t),lerp(y,h,t),lerp(p.z,q.z,t)];
    return [[p.x,y,p.z],[q.x,h,q.z],[p.x,h-.6,p.z],[q.x,h-.6,q.z],seam];
  }
  const corners=ring.map((p,i)=>{
    const a=normals[(i+N-1)%N],b=normals[i];
    const n=slope(i-1)&&slope(i)?mid(a,b):slope(i)?b:a;
    const reach=Math.min(1.87,.37*length(p,at(i-1)),.37*length(p,at(i+1)));
    return row(p,n,reach);
  });
  function quad(a,b,c,d,dest=out) {
    if(reverse) [b,d]=[d,b];
    dest.push(...a,...b,...c,...a,...c,...d);
  }
  function end(a,m,b,c,d) {
    if(reverse) [a,b,c,d]=[b,a,d,c];
    out.push(...a,...m,...d,...m,...b,...c,...m,...c,...d);
  }
  for(let i=0;i<N;i++) {
    if(!slope(i)) continue;
    const p=at(i),q=at(i+1),L=length(p,q),steps=Math.max(2,Math.ceil(L/1.25));
    const n=normals[i],wet=edge(i).kind==='water';
    let [a,A,u,U,M]=corners[i];
    if(!slope(i-1)) end(a,M,A,U,u);
    for(let j=1;j<=steps;j++) {
      const point=mid(p,q,j/steps),code=stableCode([seed,s.id,i,j].join('/'));
      const reach=Math.min(L*.41,(wet?1.24:2.1)*(.8+.4*(code%101)/100));
      const [b,B,v,V,P]=j===steps?corners[(i+1)%N]:row(point,n,reach);
      const steep=a[1]-A[1]+b[1]-B[1]>reach*1.58;
      quad(a,b,P,M,steep?out:shoulder);quad(M,P,B,A,footing);
      quad(u,U,V,v);quad(a,u,v,b);quad(B,V,U,A);
      if(j===steps&&!slope(i+1)) end(B,P,b,v,V);
      [a,A,u,U,M]=[b,B,v,V,P];
      if(j===steps||code%(bed.form==='L09'?3:9)||reach<.58) continue;
      const foot={x:B[0],z:B[2]},y=bed.at(foot);
      if(bed.clearance(foot)<.5||bed.water!==null&&y<bed.water-.32) continue;
      const root=bed.form==='L09'||['rootLoam','sylvaneMossFoot'].includes(bed.soil);
      const id=root?'nature.rootSystem.buttress.s6':'nature.rockSet.'+
        (bed.form==='L11'?'moraine':wet?'reef':'rubble')+'.m';
      const scale=.4+((code>>>5)%31)*.01;
      if(!use(k,id,{...foot,y:y-.21,yaw:code%628*.01,scale:root?scale*.53:scale,lod:1,lights:false}))
        k.ball(bed.rocks,foot.x,y-.1,foot.z,scale,scale*.47,scale*.66);
    }
  }
  mesh(out,bed.form==='L09'?'sylvaneMossFoot':natural(bed.rocks),'slope/'+s.id);
  // 潮港栈板下向外露出的坡肩与卵石岸共材，湿脚埋入冲积层。
  mesh(shoulder,bed.form==='L03'?'riverPebble':bed.soil,'slope/'+s.id);
  mesh(footing,natural(bed.slope.foot),'slope/'+s.id);
}

// 相邻压顶石共享角平分断面。急角按两侧实际长度收窄，不延伸到道路口。
function coping(s,i,mesh,mat,deck) {
  const ring=s.outline,n=ring.length,at=j=>ring[(j+n)%n];
  function joint(j) {
    const p=at(j),a=at(j-1),b=at(j+1),l=length(a,p),r=length(p,b);
    const dx=(p.x-a.x)/l+(b.x-p.x)/r,dz=(p.z-a.z)/l+(b.z-p.z)/r;
    const d=Math.hypot(dx,dz);
    if(d<1e-5) return null;
    const w=Math.min(.32/d,.23*l,.23*r)/d;
    return [w,-w].map(u=>({x:p.x-u*dz,y:surfaceY(s,p)+.055,z:p.z+u*dx}));
  }
  const a=joint(i),b=joint(i+1);
  if(!a||!b) return;
  const data={top:[],side:[]},rows=[a,b];
  loft(rows,rows.map(r=>r[0].y),false,0,p=>p.y-.24,data);
  mesh(data.top.concat(data.side),mat,'coping/'+s.id+'/'+i,deck);
}

// 每段只装上栏和本段的柱，板下承重梁留在原桥组。短段在 kit 内烘焙成带色顶点，
// 由 batchStreetPieces 合成整区材质批，剔除时只从共享索引中移除命中的一侧。
function handrail(bed,id,support,draw) {
  const node=bed.piece('bridge','handrail/'+id,draw);
  if(!node) return;
  node.userData.staticScenery=true;
  if(support) node.userData.bridgeSupport=support;
}
function trimEdge(k,s,edge,a,b,city,palette,base,index,bed,mesh,deck) {
  if(!edge||['open','skirt','water'].includes(edge.kind)) return;
  const L=length(a,b);
  if(L<.01) return;
  const yaw=Math.atan2(b.z-a.z,a.x-b.x);
  const n=Math.max(1,Math.ceil(L/(edge.kind==='retain'?4:6)),Math.ceil(Math.abs(surfaceY(s,b)-surfaceY(s,a))/.24));
  const w=L/n,stone=bed.form?bed.slope.foot:palette.foot;
  if(edge.kind==='retain') coping(s,index,mesh,bed.form==='L11'?'snowSlush':stone,deck);
  if(edge.kind==='rail') {
    const point=t=>{const p=mid(a,b,t);return {...p,y:surfaceY(s,p)};};
    for(const [u,v] of railSpans(bed,s,point(0),point(1))) {
      const p=point(u),q=point(v),count=Math.ceil((v-u)*L/2.4);
      const timber=s.kind==='tree_deck'||s.kind==='boardwalk',mat=timber?'wood':'iron';
      k.rod(mat,[p.x,p.y-.18,p.z],[q.x,q.y-.18,q.z],.12);
      for(let i=0;i<count;i+=2) {
        const last=Math.min(count,i+2);
        handrail(bed,s.id+'/'+index+'/'+u+'/'+i,span(s)&&s.id,kit=>{
          for(let j=i;j<=last;j++) {
            const r=point(lerp(u,v,j/count));
            if(j<last||last===count) kit.box(mat,r.x,r.y+.38,r.z,.12,1.18,.12);
          }
          const l=point(lerp(u,v,i/count)),r=point(lerp(u,v,last/count));
          for(const h of [.38,.88])
            kit.rod(timber?'cedarWood':'brass',[l.x,l.y+h,l.z],[r.x,r.y+h,r.z],.048);
        });
      }
    }
    return;
  }
  if(edge.kind==='wall') {
    bed.piece('lot','wall/'+s.id+'/'+index,wall=>{
      const h=edge.height,dy=surfaceY(s,b)-surfaceY(s,a);
      wall.withTransform({...mid(a,b),y:(surfaceY(s,b)+surfaceY(s,a))*.5,yaw},()=>{
        for(let j=0;j<n;j++) wall.box(palette.wall,L/2-w*(j+.5),
          dy*((j+.5)/n-.5)+h/2-.08,-.08,w+.025,h+.19,.32);
        wall.box(stone,0,h,-.08,Math.hypot(L,dy)+.04,.16,.44,0,0,-Math.atan2(dy,L));
      });
    });
    return;
  }
  for(let i=0;i<n;i++) {
    const p=mid(a,b,(i+.5)/n),y=surfaceY(s,p);
    const h=Math.max(.3,edge.drop??y-base(p)-.3);
    const draw=k=>k.withTransform({...p,y,yaw},()=>{
      const props={w:w+.015,h:h+.3,z:.05,y:-.17,lights:false};
      let id;
      if(edge.kind==='retain') {
        const size=h<=1.2?12:h<=2.4?24:h<=3.6?36:48;
        const family='arch.retainWallRegional.'+city+'.h'+(size<=24?24:48);
        const part='arch.retainWall.straight.h'+size;
        id=k.hasModel(edge.style)?edge.style:k.hasModel(family)?family:part;
        props.remap={...(modelSpec(id)?.mount?.materialMap??{retainAshlar:palette.wall,moss:stone})};
        props.remap.copingStone=stone;
        // 干岸砌体不沿用水线处的藤壶和焦油斑。雪地聚落仍由地貌覆盖。
        if(city==='ashport') Object.assign(props.remap,{retainAshlar:'weatheredStone',copingStone:'basalt',moss:'tidalWet'});
        if(bed.form==='L11') Object.assign(props.remap,{retainAshlar:'granite',copingStone:'snowSlush',moss:'snow',grass:'snow'});
        if(city==='kalmor') Object.assign(props.remap,{retainAshlar:'kalmorBasaltCol',moss:'basalt'});
        if(city==='mornhall') props.remap.moss='blackwellShale';
        if(bed.form==='L01') Object.assign(props.remap,{retainAshlar:'granite',moss:'lichenRock'});
      } else if(edge.kind==='void') {
        for(const y of [-.24,-.84]) k.box('darkWood',0,y,0,w+.03,.14,.16);
        const count=Math.ceil(w/1.4);
        for(let j=0;j<count;j++) {
          const x=w*(j/count-.5);
          k.rod('iron',[x,j%2?-.84:-.24,0],[x+w/count,j%2?-.24:-.84,0],.065);
        }
        return;
      } else {
        const timber=s.kind==='tree_deck'||s.kind==='boardwalk';
        const mat=timber?'wood':'iron',posts=Math.max(1,Math.ceil(w/2.4));
        for(let j=0;j<posts;j++) k.box(mat,w*(j/posts-.5),.38,0,.12,1.18,.12);
        for(const y of [.38,.88]) k.box(timber?'cedarWood':'brass',0,y,0,w+.025,.07,.08);
        k.box(mat,0,-.18,0,w+.03,.25,.2);
        return;
      }
      if(!use(k,id,props)) {
        const count=Math.max(1,Math.ceil(w/1.6));
        for(let j=0;j<count;j++) {
          const x=w*((j+.5)/count-.5);
          k.box((index+j)%3?stone:palette.wall,x,-h/2-.24,-.09,w/count+.012,h+.3,.29);
        }
      }
    });
    if(edge.kind==='retain'&&h>1.55&&hasLowerRoute(bed,p,y,w*.5+2.3,s)) {
      const node=bed.piece('lot','retain/'+s.id+'/'+index+'/'+i,draw);
      if(node) node.userData.staticScenery=true;
    } else draw(k);
  }
}

// 贴边的石作和排水。先裁掉与街道、梯跑、邻台相交的段，再沿剩下的顶棱向内铺。
// 各段 +x 沿边，+z 朝街内。踏面和水密壳不动，所有构件咬入原台身。
function kerbs(k,bed,s,depth,seed) {
  if(span(s)||s.elevation.kind==='samples'||s.material==='boardwalk') return;
  const land=bed.form??bed.city;
  const cold=['velk','L11'].includes(land),mine=['mornhall','L13'].includes(land);
  const works=cold||mine||['kalmor','L05','L15'].includes(land);
  const quay=['ashport','L03','L08','L12','L16'].includes(land);
  const wood=['sylvane','L09','L10'].includes(land);
  const stone=wood?'darkWood':mine?'blackwellShale':works?'granite':
    land==='alden'?'aldenPlinth':land==='yoimi'?'yoimiIshigaki':'weatheredStone';
  const cap=cold?'snowSlush':quay?'granite':mine?'mornhallCutRock':wood?'cedarWood':'copingStone';
  const reverse=sign(s.outline)<0;
  for(const [i,edge] of s.edge.entries()) {
    let a=s.outline[i],b=s.outline[(i+1)%s.outline.length];
    if(reverse) [a,b]=[b,a];
    const L=length(a,b);
    if(L<1.15||edge.kind==='void') continue;
    const dx=(b.x-a.x)/L,dz=(b.z-a.z)/L,yaw=Math.atan2(-dz,dx);
    const site=(x,z=0)=>{
      const p={x:a.x+dx*x-dz*z,z:a.z+dz*x+dx*z};
      return {...p,y:surfaceY(s,p)};
    };
    const start=site(0),end=site(L),grade=(end.y-start.y)/L;
    const cross=site(0,1).y-start.y;
    if(Math.abs(grade)>.36||Math.abs(cross)>.12) continue;
    const tilt=Math.atan(grade),stretch=Math.hypot(1,grade);
    const retained=edge.kind==='retain',wall=edge.kind==='wall';
    const apron=edge.kind==='water'||edge.kind==='skirt';
    const curb=(retained||wall)?.28:.045;
    for(const [u,v] of railSpans(bed,s,start,end)) {
      const lo=u*L+.28,hi=v*L-.28;
      if(hi-lo<.72) continue;
      const code=stableCode([seed,s.id,i,lo].join('/'));
      // 砌块分缝错开，靠低端留沉沙槽。小路、门槛与同高相邻面留空。
      const gutter=!wood&&!apron&&hi-lo>3.6&&(hi-lo>7||code%3===1);
      const slot=grade>.035?0:1+code%Math.max(1,Math.floor((hi-lo)/2));
      let x=lo;
      for(let j=0;x<hi-.01;j++) {
        const bit=stableCode(code+'/'+j);
        const w=hi-x<1.82?hi-x:.77+bit%61*.01;
        const cx=x+w*.5,p=site(cx);
        x+=w;
        if(![cx-w*.48,cx,cx+w*.48].every(t=>onSurface(s,site(t,curb+.34)))) continue;
        if(bed.layout.lots.some(l=>l.door?.threshold&&Math.abs(l.base.y-p.y)<1.2&&
          length(p,l.door.threshold)<1.24+w*.5)) continue;
        if(edge.kind==='open'&&bed.layout.surfaces.some(n=>n!==s&&
          Math.abs(surfaceY(n,p)-p.y)<.33&&onSurface(n,site(cx,-.15)))) continue;
        const drop=p.y-bed.at(site(cx,-.3));
        if(edge.kind==='open'&&drop<.17) continue;
        k.withTransform({...p,yaw},()=>{
          const wear=.041+((bit>>>7)%37)*.001;
          const block=(mat,z,top,h,d,tint)=>k.box(mat,0,z*cross+top-h*.5,z,
            w*stretch-.021,h,d,0,0,tilt,tint);
          const tint=works?[0x787982,0x97989d,0x898890]:[0xa69980,0x978678,0x827969];
          block(bit%4?stone:cap,curb,wear,.235,.26+.01*(bit%6),tint[bit%3]);
          const drain=gutter&&(grade<-.035?x>=hi-.01:j===slot);
          if(drain) {
            block('basalt',curb+.234,.021,.078,.18,0x35303a);
            for(let t=-w*.44;t<w*.45;t+=.154)
              k.box('iron',t,t*grade+(curb+.234)*cross+.022,curb+.234,.045,.039,.19,0,0,tilt);
          } else if(gutter&&(grade<-.035?hi-x<2.3:Math.abs(j-slot)<=2)) {
            block(stone,curb+.224,.014,.084,.145,0x514c48);
            block(cap,curb+.309,.033,.089,.049,tint[bit%3]);
          } else if((bit>>>12)%4===0) {
            // 石缝下的碎屑、冰堆和墙根草，短根埋入石脚。
            for(let m=-2;m<=2;m++) {
              const z=curb+.18+((bit>>>(m+4))%7)*.014,t=.068*m;
              const h=.048+((bit>>>(m+8))%9)*.012;
              const tuft=!works&&!quay&&m%2;
              k.box(tuft?'moss':cold?'snowSlush':stone,t,t*grade+z*cross+h*.18,z,
                tuft?.052:.154,tuft?h*2.4:h,.094,.28,m*.45,-m*.27,tuft?0x809044:tint[(m+2)%3]);
            }
          }
          // 现成的挡墙已有压顶。裸台上缘补挑檐，管托和扶壁只落在下方无路的实台身上。
          if(retained||apron||wall||depth<.4||drop<.32) return;
          block(stone,-.04,-.19,.16,.21,tint[(bit+1)%3]);
          if(hasLowerRoute(bed,p,p.y,.97,s)) return;
          const h=Math.min(depth,drop+.12);
          if(h>.78&&j%3===code%3) {
            k.box(stone,0,-h*.5-.09,-.069,.39,h-.18,.38);
            k.box(cap,0,-.35,-.106,.54,.17,.46);
            if(h>1.58) k.box(stone,0,-h*.81,-.148,.64,h*.38,.54);
          }
          if(works&&h>.84&&drain) {
            const y=Math.min(1.35,h-.18);
            k.rod('iron',[0,-.21,-.31],[0,-y,-.31],.096);
            for(const level of [-.27,-y]) k.box('iron',0,level,-.19,.25,.094,.51);
          }
        });
      }
    }
  }
}

// 墩、桥台、架空栈桥共享下层净空。沿桥台扫掠全宽及厚度，遇下穿路改为两侧分脚。
function hasLowerRoute(bed,p,y,r,owner) {
  if(bed.layout.surfaces.some(s=>s!==owner&&surfaceY(s,p)<y-1.55&&
    (onSurface(s,p)||gap(p,segments(s.outline,true))<=r||s.holes?.some(h=>inRing(p,h))))) return true;
  return bed.links.some(s=>{
    if(s.c===owner||Math.min(s.a.y,s.b.y)>=y-1.55) return false;
    const t=along(s,p);
    return lerp(s.a.y,s.b.y,t)<y-1.55&&Math.hypot(p.x-s.a.x-t*s.x,p.z-s.a.z-t*s.z)<s.r+r;
  });
}
function abutment(bed,owner,a,b,city,piles=false,deckKit) {
  const w=length(a,b),p=mid(a,b),y=(a.y+b.y)*.5;
  const d=Math.min(1.35,w*.38),n=Math.ceil(w/.42);
  // 模型的原点在顶前棱，实体沿局部 +Z 展开。把前后缘都嵌入桥头，
  // 在整个承台足迹下取最低点，陡坡外侧不能只靠中心处的地面高度。
  const yaw=Math.atan2(b.z-a.z,a.x-b.x),nx=Math.sin(yaw),nz=Math.cos(yaw);
  let split=piles,low=y-.5;
  for(let i=0;i<=n;i++) {
    const q=mid(a,b,i/n);
    if(!split) split=hasLowerRoute(bed,q,y,d*.5+.32,owner);
    for(const t of [-.5,-.25,0,.25,.5])
      low=Math.min(low,bed.at({x:q.x+t*d*nx,z:q.z+t*d*nz})-.86);
  }
  const h=y-low,style=city==='sylvane'?'timber':city==='kalmor'?'ironTruss':'stoneArch';
  const id='arch.bridgeAbutment.'+style+'.h'+(h<=3?3:6);
  const stone=cityPalette(city).foot;
  const name='abutment/'+owner.id+'/'+p.x+'/'+p.z;
  const draw=k=>k.withTransform({...p,y:y-.16,yaw},()=>{
    if(!split) {
      // 长石台按米铺水平砌层，与台裙共材。深谷里把预制拱脚拉长会变成斜纹尖板。
      if(style==='stoneArch'&&(bed.form||h>4.8)) {
        k.box(stone,0,-h*.5,0,w+.04,h,d);
        k.box(stone,0,-.18,0,w+.18,.4,d+.18);
        k.box(stone,0,-h+.36,0,w+.26,.85,d+.28);
        return;
      }
      if(use(k,id,{w:w+.04,h:h+.14,d,z:-d*.5,remap:{stone}})) return;
    }
    for(const u of [-.43,.43]) {
      if(hasLowerRoute(bed,mid(a,b,.5-u),y,.57,owner)) continue;
      const x=u*w;
      if(piles) k.cylinder('darkWood',x,-h*.5,0,.17,.22,h,7);
      else k.box(stone,x,-h/2,0,.46,h+.3,.64);
      k.box(piles?'wood':stone,x,-.31,0,.65,.42,.83);
    }
    k.box(piles?'darkWood':stone,0,-.13,0,w,.24,.71);
  });
  if(deckKit&&h<5) draw(deckKit);
  else return bed.piece('lot',name,draw);
}

// 只有级数、进深和升高完全等距的直梯才套用预制件，转折和扇形踏步用逐级锚点。
function straightModel(k,c,city,tread) {
  if(!c.steps||c.kind!=='straight') return false;
  const line=stepsOf(c),n=line.length-1;
  const material=({sylvane:'timber',yoimi:'timber',ashport:'granite',velk:'granite',alden:'brick',kalmor:'iron'})[city]??'stone';
  const id='arch.stairStraight.'+material+'.r'+n;
  const spec=modelSpec(id);
  if(!spec?.steps||!k.hasModel(id)) return false;
  const pts=line;
  const a=pts[0],b=pts[n],run=length(a,b);
  if(run<.01||b.y<=a.y||pts.some((p,i)=>length(p,mid(a,b,i/n))>.008||
    Math.abs(a.y+(b.y-a.y)*i/n-p.y)>.006)) return false;
  return use(k,id,{x:a.x,y:a.y,z:a.z,yaw:Math.atan2(a.x-b.x,a.z-b.z),
    remap:{stone:tread,brick:tread,iron:tread,granite:tread,terracotta:tread},
    scale:[c.width/spec.steps.width,(b.y-a.y)/(n*spec.steps.riser),run/(n*spec.steps.tread)]});
}

// 在弧长窗口内平摊一次转向，横断面始终经过原踏步锚点。
// 切向角先展开，避免绕过 ±π 时翻面。斜接外伸限制为半宽的 √2 倍。
function sections(pts,width) {
  const tangents=[],arc=[0],r=width*.5;
  for(let i=1;i<pts.length;i++) {
    const a=pts[i-1],b=pts[i],d=length(a,b);
    arc.push(arc[i-1]+d);
    let t=Math.atan2(b.z-a.z,b.x-a.x);
    if(tangents.length)t+=Math.round((tangents.at(-1)-t)/(2*Math.PI))*2*Math.PI;
    tangents.push(t);
  }
  const radii=pts.map(()=>[Infinity,Infinity]);
  const dirs=pts.map((p,i)=>{
    const start=tangents[i-1]??tangents[0],end=tangents[i]??start;
    let t=(start+end)*.5;
    const reach=width*1.5,limit=Math.max(Math.PI*.45,Math.abs(start-end)*.5);
    for(let j=i-1;j>0&&arc[i]-arc[j]<reach;j--)
      t-=(tangents[j]-tangents[j-1])*.5*(1-(arc[i]-arc[j])/reach);
    for(let j=i+1;j<tangents.length&&arc[j]-arc[i]<reach;j++)
      t+=(tangents[j]-tangents[j-1])*.5*(1-(arc[j]-arc[i])/reach);
    t=Math.min(Math.min(start,end)+limit,Math.max(Math.max(start,end)-limit,t));
    // 平台的放宽也参与下方的交点限制，不能在斜接后把内缘推过相邻断面。
    const half=r+Math.min(.47,r*.37)*(p.rest??0);
    const w=half/Math.max(Math.SQRT1_2,Math.cos(start-t),Math.cos(end-t));
    return {w,x:-Math.sin(t),z:Math.cos(t)};
  });

  // 急弯内侧限制在相邻断面的交点内，回头弯需同时看向另一段梯跑。
  for(let i=1;i<pts.length;i++) for(let j=i-1;j>=0&&arc[i]-arc[j]<width*4;j--){
    const u=dirs[j],v=dirs[i],dx=pts[i].x-pts[j].x,dz=pts[i].z-pts[j].z;
    const den=u.x*v.z-u.z*v.x;
    if(Math.abs(den)<1e-8) continue;
    const a=(dx*v.z-dz*v.x)/den,b=(dx*u.z-dz*u.x)/den;
    if(i-j>1&&(a*b<=0||Math.max(Math.abs(a),Math.abs(b))>width*Math.SQRT1_2)) continue;
    const side=a>0?0:1;
    if(i-j===1||Math.abs(a)>=Math.abs(b)*.8) radii[j][side]=Math.min(radii[j][side],Math.abs(a)*.9);
    if(i-j===1||Math.abs(b)>=Math.abs(a)*.8) radii[i][side]=Math.min(radii[i][side],Math.abs(b)*.9);
  }
  return pts.map((p,i)=>radii[i].map((w,j)=>{
    // 在未触及交点的一侧补回净宽。
    const d=Math.min(w,Math.max(dirs[i].w,width-radii[i][1-j])),f=j?-d:d;
    return {x:p.x+f*dirs[i].x,y:p.y,z:p.z+f*dirs[i].z};
  }));
}
// 断面在每个路台交点切分。只在已有断面间插值，不改变斜接、踏高和路宽。
function refineBand(pts,cross,steps,bed) {
  const rows=[cross[0]],levels=[pts[0].y];
  for(let i=1;i<pts.length;i++) {
    const a=pts[i-1],b=pts[i],left=cross[i-1],right=cross[i],L=length(a,b);
    const n=Math.ceil(L/1.45),cuts=[];
    for(let j=1;j<n;j++) cuts.push(j/n);
    for(const [u,v] of [[a,b],[left[0],right[0]],[left[1],right[1]]]) {
      const dx=v.x-u.x,dz=v.z-u.z;
      for(const line of bed.borders) {
        const den=dx*line.z-dz*line.x;
        if(Math.abs(den)<1e-9) continue;
        const x=line.a.x-u.x,z=line.a.z-u.z;
        const t=(x*line.z-z*line.x)/den,r=(x*dz-z*dx)/den;
        if(t>0&&t<1&&r>=0&&r<=1) cuts.push(t);
      }
    }
    let last=0;
    for(const t of cuts.sort((u,v)=>u-v)) {
      if((t-last)*L<.014||(1-t)*L<.014) continue;
      const y=lerp(a.y,b.y,t),row=left.map((p,j)=>({...mid(p,right[j],t),y}));
      if(row.some((p,j)=>length(p,rows.at(-1)[j])<.001||length(p,right[j])<.001)) continue;
      rows.push(row);levels.push(steps?Math.max(a.y,b.y):y);last=t;
    }
    rows.push(right);levels.push(steps?Math.max(a.y,b.y):b.y);
  }
  return {rows,levels};
}
// 雾桥挂在上下层廊台间的折返跨没有实地填方，踏面、横档和护栏同属一座高架桥。
const stairBridge=(bed,c)=>bed.city==='blackwell'&&!bed.form&&c.kind==='switchback'&&
  !bed.plan.neighbors.some(n=>n.link===c.id);
function suspended(p,c,bed) {
  if(stairBridge(bed,c)) return true;
  if(overpass(c,bed.forest,bed.form)) return true;
  // 相交的下层走面、井口和下穿道路仍需留空。
  if(bed.layout.surfaces.some(s=>s.holes?.some(r=>inRing(p,r))||
    (onSurface(s,p)&&p.y-surfaceY(s,p)>1.8))) return true;
  return bed.links.some(s=>{
    if(s.c===c||Math.max(p.y-s.a.y,p.y-s.b.y)<1.8) return false;
    const t=along(s,p);
    return p.y-lerp(s.a.y,s.b.y,t)>1.8&&
      Math.hypot(p.x-s.a.x-t*s.x,p.z-s.a.z-t*s.z)<s.r+c.width*.54;
  });
}
function roadBase(p,c,bed) {
  const cap=p.y-.36;
  return suspended(p,c,bed)?cap:Math.min(cap,bed.at(p)-.64);
}

// 斜交时，梯宽两侧并不一定同时到达平台。在轮廓的最近边与实踏面之间收小三角，
// 与台沿和路侧稍有埋交，不跨井洞，不把桥腹填成整墙。
function shoulders(c,rows,bed,mesh,palette,deck) {
  for(const [end,row] of [[c.from,rows[0]],[c.to,rows.at(-1)]]) {
    const s=bed.layout.surfaces.find(s=>s.id===end.surface);
    if(!s||!row||span(s)||overpass(c,bed.forest,bed.form)) continue;
    const p=end.at;
    for(const [j,a] of row.entries()) {
      if(onSurface(s,a)||s.holes?.some(r=>inRing(a,r))) continue;
      let b=null,d=Infinity;
      for(const line of segments(s.outline,true)) {
        let q=mid(line.a,line.b,along(line,a));
        if(length(q,p)<.015) {
          const target=length(p,line.a)>length(p,line.b)?line.a:line.b;
          q=mid(p,target,Math.min(1,c.width*.28/length(p,target)));
        }
        const dist=length(a,q);
        if(dist<d) {b=q;d=dist;}
      }
      if(d<.025||d>c.width*.67||Math.abs((a.x-p.x)*(b.z-p.z)-(a.z-p.z)*(b.x-p.x))<.003) continue;
      const outline=[p,a,b],data={top:[],side:[]};
      const y=Math.min(p.y,surfaceY(s,b))-.025;
      shell({outline,edge:[],elevation:{kind:'flat',y}},q=>Math.min(y-.36,roadBase({...q,y},c,bed)),data);
      mesh(data.top.concat(data.side),palette.landing,'cheek/'+c.id+'/'+(end===c.from?0:1)+'/'+j,deck);
    }
  }
}

// 先用铺面本身的两片三角形登记每一段。平台、斜接和台阶都采用 loft
// 那一条对角线和踏高；支路是否开口不取决于绘制顺序。
function walkFace(bed,owner,a,b,c) {
  const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z;
  const det=ux*vz-uz*vx;
  if(Math.abs(det)<1e-8) return;
  const gx=((b.y-a.y)*vz-(c.y-a.y)*uz)/det,gz=((c.y-a.y)*ux-(b.y-a.y)*vx)/det;
  bed.walk.push({owner,a,gx,gz,low:Math.min(a.y,b.y,c.y),...ringBounds([a,b,c]),ring:det>0?[a,b,c]:[c,b,a]});
}
function routeRuns(bed,c,city) {
  const pts=stepsOf(c),remote=bed.plan.neighbors.some(n=>n.link===c.id);
  const shaft=c.kind==='lift'&&(remote&&city==='blackwell'&&!bed.form||bed.form&&
    pts.some((p,i)=>i>1&&i<pts.length-1&&length(p,pts[i-1])<1e-5));
  const local=c.kind==='rail'||!bed.form&&remote&&city==='ashport'&&['lift','straight'].includes(c.kind);
  const runs=[];
  if(!['ferry','zipline','cable'].includes(c.kind)) for(let i=0;i<pts.length-1;) {
    let end=i;
    while(end+1<pts.length&&length(pts[end],pts[end+1])>=1e-5) end++;
    if(end>i) {
      const path=pts.slice(i,end+1),stations=[];
      // 井位仍是逻辑终点，铺装在站板近边收住，避免扶手继续穿过站板。
      if(shaft) for(const [j,k] of [[i,i+1],[end,end-1]]) {
        if(!j||j===pts.length-1) continue;
        const p=pts[j],q=pts[k],d=length(p,q);
        const reach=stationDepth(c,p,q),r=c.width*.5,yaw=Math.atan2(p.x-q.x,p.z-q.z);
        path[j-i]={...mid(p,q,(reach-.025)/d),y:p.y};
        const ring=[[-r,-reach],[r,-reach],[r,reach],[-r,reach]].map(([x,z])=>({
          x:p.x+x*Math.cos(yaw)+z*Math.sin(yaw),z:p.z-x*Math.sin(yaw)+z*Math.cos(yaw),y:p.y
        }));
        stations.push({p,yaw,reach,r,ring});
        walkFace(bed,c,ring[0],ring[1],ring[2]);walkFace(bed,c,ring[0],ring[2],ring[3]);
      }
      const {pts:run,steps}=flight(path,c,local),rows=sections(run,c.width);
      const band=refineBand(run,rows,steps,bed);
      runs.push({i,end,run,steps,rows,band,stations});
      for(let j=1;j<band.rows.length;j++) {
        const [a,b]=band.rows[j-1].map(p=>({...p,y:band.levels[steps?j:j-1]}));
        const [u,v]=band.rows[j].map(p=>({...p,y:band.levels[j]}));
        walkFace(bed,c,a,u,v);walkFace(bed,c,a,v,b);
      }
    }
    i=end+1;
  }
  for(const {at,size} of shaft&&bed.form?[]:c.landings??[]) {
    const [a,b,u,v]=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>({x:at.x+x*size.x/2,z:at.z+z*size.z/2,y:at.y}));
    walkFace(bed,c,a,b,u);walkFace(bed,c,a,u,v);
  }
  return {runs,local,shaft,remote};
}

// 在栏杆线段上裁出落入其它走面的区间，先裁 xz，再裁插值后的高差。
// 只在汇合处给立柱留半径，分层跨越的上下两副栏均保持连续。
function railSpans(bed,owner,a,b,postTop=.26) {
  const d=length(a,b);
  if(d<1e-6) return [];
  const gaps=[],x0=Math.min(a.x,b.x),z0=Math.min(a.z,b.z),x1=Math.max(a.x,b.x),z1=Math.max(a.z,b.z);
  let lo,hi;
  function clip(u,v) {
    if(u<0&&v<0) return false;
    if(u<0) lo=Math.max(lo,u/(u-v));
    if(v<0) hi=Math.min(hi,u/(u-v));
    return lo<=hi;
  }
  for(const t of bed.walk) {
    if(t.owner===owner||x1<t.x0||x0>t.x1||z1<t.z0||z0>t.z1) continue;
    lo=0;hi=1;
    const dy=p=>p.y-t.a.y-t.gx*(p.x-t.a.x)-t.gz*(p.z-t.a.z);
    const u=dy(a),v=dy(b);
    // 下行梯内侧可能仍在上街投影内。柱脚已低于路面时，扶手和柱帽也要整段埋清。
    const rise=t.owner.outline?postTop:.26;
    if(!clip(.26-u,.26-v)||!clip(rise+u,rise+v)) continue;
    let inside=true;
    for(let i=0;i<3;i++) {
      const p=t.ring[i],q=t.ring[(i+1)%3];
      const cross=r=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x);
      if(!clip(cross(a),cross(b))) {inside=false;break;}
    }
    if(inside&&hi-lo>1e-6) gaps.push([lo,hi]);
  }
  const spans=[];
  let start=0;
  for(const [u,v] of gaps.sort((a,b)=>a[0]-b[0])) {
    const end=u-.16/d;
    if(end>start) spans.push([start,end]);
    start=Math.max(start,v+.16/d);
  }
  if(start<1) spans.push([start,1]);
  return spans;
}
// 一段连续梯跑只在首尾封口。下缘沿地床爬坡，上缘保留逐级踏面。
// 侧面在较低踏面标高处分边，踢面和侧面严格共边。
function loft(cross,levels,steps,offset,bottom,{top,side},stoneSteps=false) {
  const at=(p,y)=>[p.x,y,p.z];
  const base=cross.map(row=>row.map(p=>at(p,bottom(p))));
  const tread=levels.map(y=>Math.fround(y-offset));
  const cap=(a,b,faces=side)=>faces.push(...a[1],...a[0],...b[0],...a[1],...b[0],...b[1]);
  const flank=(a,b,A,B,u,v)=>{
    // a,b 是底边，A,B 是踏面。沿对角线 a–B 分成两扇。
    side.push(...B,...u,...a,...a,...b,...v);
    if(u!==A) side.push(...B,...A,...u);
    if(v!==B) side.push(...a,...v,...B);
  };
  let last=base[0];
  for(let i=1;i<cross.length;i++) {
    const y=steps?tread[i]:tread[i-1];
    const start=cross[i-1].map(p=>at(p,y)),end=cross[i].map(p=>at(p,tread[i]));
    // 踢面沿用同一块踏石的表面。两端封口和梯腹仍用基础石。
    if(last[0][1]!==y) cap(last,start,stoneSteps&&i>1?top:side);
    const a=base[i-1],b=base[i];
    top.push(...start[0],...end[0],...end[1],...start[0],...end[1],...start[1]);
    side.push(...a[0],...b[1],...b[0],...a[0],...a[1],...b[1]);
    const left=i>1&&tread[i-1]<y?last:start;
    const right=steps&&tread[i+1]<tread[i]?cross[i].map(p=>at(p,tread[i+1])):end;
    flank(a[0],b[0],start[0],end[0],left[0],right[0]);
    flank(b[1],a[1],end[1],start[1],right[1],left[1]);
    last=end;
  }
  cap(last,base.at(-1));
}

// 同一块石料的磨圆上沿接到天光，下沿保留踏面下的暗线。
// 只改路面批次内的竖直三角形法线，实阶、封口、侧裙和投影轮廓不动。
function softenRisers(g,start,count) {
  const {normal,position}=g.attributes;
  for(let i=start;i<start+count;i+=3) {
    if(Math.abs(normal.getY(i))>.001) continue;
    const high=Math.max(position.getY(i),position.getY(i+1),position.getY(i+2));
    for(let j=i;j<i+3;j++) {
      const y=position.getY(j)===high?.79:.38,k=Math.sqrt(1-y*y);
      normal.setXYZ(j,normal.getX(j)*k,y,normal.getZ(j)*k);
    }
  }
}

function pierLine(c,pts,bed,palette,deckKit) {
  const line=segments(pts),total=line.reduce((sum,s)=>sum+Math.sqrt(s.d),0);
  const count=Math.max(Math.ceil(total/8),Math.round(total/6.45));
  let run=0,i=0;
  for(let j=1;j<count;j++) {
    const dist=j*total/count;
    while(i+1<line.length&&run+Math.sqrt(line[i].d)<dist) run+=Math.sqrt(line[i++].d);
    const {a,b,d,x,z}=line[i],L=Math.sqrt(d),t=(dist-run)/L;
    const p=mid(a,b,t),y=lerp(a.y,b.y,t)-.25;
    // 桥下有低层通路时向桥缘分脚，中央航洞和可走净宽保持畅通。
    const w=c.width,leg=Math.min(.48,w*.13),wood=bed.form==='L10'||bed.forest;
    const feet=[-.36,.36].map(u=>({x:p.x+z*w*u/L,z:p.z-x*w*u/L}));
    const low=Math.min(bed.at(p),...feet.map(bed.at))-.63;
    const h=y-low;
    if(h<.29) continue;
    const mat=wood?'darkWood':palette.foot;
    const draw=k=>k.withTransform({...p,y,yaw:Math.atan2(x,z)},()=>{
      const open=hasLowerRoute(bed,p,y+.25,w*.55,c);
      k.box(mat,0,open?-.05:-.18,0,w+.22,open?.19:.38,.83);
      for(const [j,q] of feet.entries()) {
        if(hasLowerRoute(bed,q,y+.25,leg*1.7,c)) continue;
        const u=w*(j?.36:-.36);
        k.cylinder(mat,u,-h/2,0,leg*.75,leg,h,wood?7:8);
        k.box(wood?'wood':'granite',u,-h+.28,0,leg*2.4,.65,leg*2.86);
        k.box(wood?'iron':'copingStone',u,-.42,0,leg*2.3,.19,.94);
        if(h>1.5&&!open) k.rod(mat,[u,-Math.min(1.65,h*.68),0],[u*.26,-.23,0],leg*.41);
        if(h>5) for(let v=3.5;v<h-.6;v+=3.5) k.box(mat,u,-v,0,leg*2.2,.21,leg*2.35);
      }
    });
    // 浅水栈桥的短排桩连同横梁、栏杆一起退场。谷底高墩仍可独立避让下穿视线。
    if(deckKit&&h<5) draw(deckKit);
    else bed.piece('lot','pier/'+c.id+'/'+p.x+'/'+p.z,draw);
  }
}
function landingShell(c,bed,mesh,material,side,deck) {
  for(const [i,{at,size}] of (c.landings??[]).entries()) {
    const outline=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>({x:at.x+x*size.x*.5,z:at.z+z*size.z*.5}));
    const data={top:[],side:[]},name=c.id+'/landing/'+i;
    shell({outline,edge:[],elevation:{kind:'flat',y:at.y-.012}},p=>roadBase({...p,y:at.y},c,bed),data);
    mesh(data.top,material,'route/'+name,deck);
    mesh(data.side,side,'fascia/'+name,deck);
  }
}

// 旧聚落的斜梯和绞盘只有两端标高；按实高补级，不动编译器已给出的逐级锚点。
// 长跨的歇脚台由同一张桥面放宽、收回，沿中心线转向，不再叠一块穿过桥面的方板。
function flight(run,c,local) {
  const arc=[0];
  let steps=!!c.steps;
  for(let i=1;i<run.length;i++) {
    const d=length(run[i-1],run[i]);
    arc.push(arc[i-1]+d);
    if(!local&&Math.abs(run[i].y-run[i-1].y)>Math.max(.06,d*.125)) steps=true;
  }
  if(local) return {pts:run,steps};
  if(c.steps) {
    // 保留设计稿每一级与转角。仅在等高休息段外侧扩出平台，踏鼻不移位。
    if(!c.landings?.length&&arc.at(-1)<=14) return {pts:run,steps};
    const pts=run.map((p,i)=>{
      if(!i||i===run.length-1) return p;
      const rest=[run[i-1],run[i+1]].some(q=>Math.abs(p.y-q.y)<.001&&length(p,q)>1);
      return rest?{...p,rest:.8}:p;
    });
    return {pts,steps};
  }
  const total=arc.at(-1),stops=Math.ceil(total/14)-1,centers=[];
  if(!c.landings?.length) for(let j=1;j<=stops;j++) {
    const s=total*j/(stops+1);
    // 若临近折角，尽量让折角本身成为平台中心。
    const corner=arc.find(d=>Math.abs(d-s)<1.6);
    centers.push(corner??s);
  }
  function sample(d) {
    const i=Math.max(1,arc.findIndex(s=>s>=d));
    const t=clamp((d-arc[i-1])/(arc[i]-arc[i-1]));
    return {...mid(run[i-1],run[i],t),y:lerp(run[i-1].y,run[i].y,t)};
  }
  const marks=arc.slice();
  for(const d of centers) for(const offset of [-1.54,-.85,.85,1.54]) {
    const s=d+offset;
    if(arc.every(x=>Math.abs(x-s)>.12)) marks.push(s);
  }
  const stations=marks.sort((a,b)=>a-b).map(d=>{
    const p=sample(d),center=centers.find(s=>Math.abs(s-d)<1.54);
    if(center!==undefined) {
      p.rest=1-ease(.85,1.54,Math.abs(d-center));
      // 站板同高。坡陡时保持净踏高，平台在两旁放宽。
      const y=sample(center).y;
      if(Math.abs(p.y-y)<=.115) p.y=lerp(p.y,y,p.rest);
    }
    return p;
  });
  if(!steps) return {pts:stations,steps};
  const pts=[stations[0]];
  for(let i=1;i<stations.length;i++) {
    const a=stations[i-1],b=stations[i];
    const count=Math.ceil(Math.abs(a.y-b.y)/.175);
    for(let j=1;j<count;j++) {
      const t=j/count;
      pts.push({...mid(a,b,t),y:lerp(a.y,b.y,t),rest:lerp(a.rest??0,b.rest??0,t)});
    }
    pts.push(b);
  }
  return {pts,steps};
}

function guardRails(k,pts,rows,timber,deck,city,bed,c,support,start) {
  const capY=1.02,capHeight=.093;
  const post=timber?'darkWood':'castIron';
  const rail=timber?'wood':city==='yoimi'?'lacquerRed':city==='alden'?'brass':'iron';
  const tie=timber?'ropeHemp':'castIron',pitch=timber?1.94:1.68;
  function upright(k,p,end) {
    const w=end?.185:.124;
    k.box(post,p.x,p.y+.39,p.z,w,1.23,w);
    k.box(tie,p.x,p.y+.83,p.z,w+.046,.094,w+.046);
    if(end) k.box(rail,p.x,p.y+capY,p.z,w+.066,capHeight,w+.066);
  }
  for(let side=0;side<2;side++) {
    let prev=null,since=0,part=0;
    let cuts=[];
    function flush() {
      if(!cuts.length) return;
      handrail(bed,c.id+'/'+start+'/'+side+'/'+part++,support,kit=>{
        for(const draw of cuts) draw(kit);
      });
      cuts=[];
    }
    function endSpan() {
      const end=prev;
      if(end&&since>.18) cuts.push(kit=>upright(kit,end,true));
      flush();prev=null;
    }
    for(let i=1;i<pts.length;i++) {
      const a=rows[i-1][side],b=rows[i][side];
      const point=t=>({...mid(a,b,t),y:lerp(a.y,b.y,t)});
      for(const [u,v] of railSpans(bed,c,a,b,capY+capHeight/2)) {
        const p=point(u),q=point(v),d=length(p,q);
        if(prev&&length(prev,p)>.001) endSpan();
        if(!prev) {cuts.push(kit=>upright(kit,p,true));since=0;}
        if(deck) k.rod(post,[p.x,p.y-.31,p.z],[q.x,q.y-.31,q.z],.113);
        const n=Math.max(1,Math.ceil(d/3.2));
        for(let j=0;j<n;j++) {
          if(cuts.length>=3) flush();
          const l=point(lerp(u,v,j/n)),r=point(lerp(u,v,(j+1)/n)),len=d/n;
          cuts.push(kit=>{
            kit.rod(rail,[l.x,l.y+.93,l.z],[r.x,r.y+.93,r.z],.061);
            kit.rod(tie,[l.x,l.y+.46,l.z],[r.x,r.y+.46,r.z],.031);
          });
          for(let m=pitch-since;m<len;m+=pitch) {
            const at=point(lerp(u,v,(j+m/len)/n));
            cuts.push(kit=>upright(kit,at,false));
          }
          since=(since+len)%pitch;
        }
        prev=q;
      }
      if(deck&&!side&&pts[i].rest&&!pts[i-1].rest) {
        const u=rows[i][1];
        k.rod(post,[b.x,b.y-.29,b.z],[u.x,b.y-.29,u.z],.18);
      }
    }
    endSpan();
  }
}

// 两层分别沿实路入井，站板的 -Z 侧敞开。导轨在两条入井轴的角平分线
// 两侧，按投影净宽外移，斜接层也没有横穿开口的交叉撑。
const stationDepth=(c,p,q)=>Math.min(1.38,c.width*.5,length(p,q)*.45);
function liftStation(k,{p,yaw,r,reach:d,ring},mesh,approach,name) {
  const data={top:[],side:[]};
  shell({outline:ring,edge:[],elevation:{kind:'flat',y:p.y-.016}},()=>p.y-.336,data);
  mesh(data.top.concat(data.side),'boardwalk',name,approach);
  k.withTransform({...p,yaw},()=>{
    for(const x of [-r,r]) {
      k.box('castIron',x,-.34,0,.26,.29,2*d+.27);
      k.box('brass',x,.9,0,.102,.105,2*d);
      for(const z of [-d,d]) k.box('iron',x,.39,z,.15,1.19,.15);
    }
    for(const y of [.46,.92]) k.box('iron',0,y,d,2*r,.09,.12);
  });
}
function liftGuides(bed,c,pts,i) {
  const a=pts[i-1],b=pts[i],low=Math.min(a.y,b.y),top=Math.max(a.y,b.y),r=c.width*.5;
  const stations=[];
  for(const [p,q] of [[a,pts[i-2]],[b,pts[i+1]]]) if(q) stations.push(Math.atan2(p.x-q.x,p.z-q.z));
  if(!stations.length) return;
  const delta=(stations[1]??stations[0])-stations[0];
  const angle=(delta-Math.round(delta/Math.PI)*Math.PI)*.5;
  const yaw=stations[0]+angle,offset=(r+.22)/Math.cos(angle);
  for(const side of [-1,1]) bed.piece('lot','guide/'+c.id+'/'+i+'/'+side,k=>{
    const x=offset*side;
    const base=Math.min(low-.78,bed.at({x:a.x+x*Math.cos(yaw),z:a.z-x*Math.sin(yaw)}))-.65,h=top+3-base;
    k.withTransform({x:a.x,z:a.z,yaw},()=>{
      k.box('castIron',x,base+h/2,0,.26,h,.31);
      k.box('granite',x,base+.57,0,.64,1.16,.72);
      k.rod('ropeHemp',[x,low-.15,.21],[x,top+3,.21],.054);
      for(const y of [low,top]) k.box('iron',x*.5,y-.35,0,offset+.26,.23,.37);
      if(side===1) k.box('iron',0,top+3,0,2*offset+.55,.29,.37);
      k.rod('castIron',[x,top+2.1,0],[x*.52,top+3,0],.11);
    });
  });
}

function connection(shared,c,bed,palette,mesh,city) {
  const pts=stepsOf(c),bridge=c.kind==='bridge';
  if(pts.length<2) return;
  const {remote,shaft,local,runs}=bed.routes.get(c);
  // 林城跨区木梯常从镜头与主角之间盘过，也各自成组，压住画底时整跨退出。
  // 阁楼挑出的折梯连转台共用一组，踏鼻与梯裙随上端楼板一起让视。
  const loftStair=c.id==='sylvane.d.crown_lofts.c.cabin';
  const deck=(bridge&&!c.steps||local&&c.kind==='lift'||stairBridge(bed,c)||loftStair||
    remote&&!shaft&&bed.forest&&!bed.form)&&bed.deck(c.id);
  if(loftStair) deck.userData.bridgeSupport=c.to.surface;
  const k=deck?bed.kit():shared;
  const timber=bridge||bed.form==='L10'||bed.forest||['ferry','ladder','lift','cable','winch','zipline'].includes(c.kind);
  const material=timber?'boardwalk':c.steps?palette.tread:palette.road;
  const side=timber?'darkWood':palette.foot;
  const stair=(!timber||bed.forest)&&straightModel(k,c,city,material);
  const rails=['cable','zipline','rail','ferry'].includes(c.kind);
  const output={top:[],side:[]};
  for(const {i,end,run,rows,steps,band:surface,stations} of runs) {
    // 升降井上下两跨分组，各自封口。把两跨并在一个包围盒会让下站跟着上站消失。
    const approach=shaft&&bed.deck(c.id),work=approach?bed.kit():k;
    const band=approach?{top:[],side:[]}:output;
    // 斜街的外角伸入平台时，板面压入平台少许；底边和通行标高保持原位。
    const offset=stair?.024:.008;
    loft(surface.rows,surface.levels,steps,offset,p=>roadBase(p,c,bed)-(stair?offset:0),band,steps&&!stair&&!timber);
    // 石阶的踢面与踏面已经共边。另铺一根浅石圆杆会在斜视时反复闪白。
    if(steps&&!stair&&timber) for(let j=1;j<run.length;j++) {
      const a=run[j-1],b=run[j];
      if(Math.abs(a.y-b.y)<.001) continue;
      const y=Math.max(a.y,b.y)-.017,[u,v]=rows[b.y<a.y?j:j-1];
      work.rod('wood',[u.x,y,u.z],[v.x,y,v.z],.034);
    }
    const high=shaft||bridge||bed.form&&['lift','ladder','quaystep'].includes(c.kind);
    const custom=!bed.form&&!remote&&steps&&(
      ['alden','kalmor','velk'].includes(city)||
      city==='ashport'&&['quaystep','switchback','dogleg','tunnel','arc'].includes(c.kind)||
      city==='sylvane'&&['spiral','arc','dogleg'].includes(c.kind));
    if(!local&&!custom&&(high||steps||run.some(p=>p.rest)))
      guardRails(work,run,rows,timber,high,city,bed,c,deck&&c.id,i);
    if(approach) {
      approach.name='lift-approach/'+c.id+'/'+i;
      for(const [j,station] of stations.entries())
        liftStation(work,station,mesh,approach,'station/'+c.id+'/'+i+'/'+j);
      mesh(band.top,material,'route/'+c.id+'/'+i,approach);
      mesh(band.side,side,'fascia/'+c.id+'/'+i,approach);
      approach.add(work.finish());
    }
    if(c.kind==='rail') for(let j=1;j<rows.length;j++) for(let side=0;side<2;side++) {
      const a=rows[j-1][side],b=rows[j][side];
      k.rod('iron',[a.x,a.y+.06,a.z],[b.x,b.y+.06,b.z],.065);
    }
    if(high&&!local) {
      const support=bed.form&&deck?k:null;
      if(i===0) abutment(bed,c,...rows[0],city,bed.forest||bed.form==='L10',support);
      if(end===pts.length-1) abutment(bed,c,...rows.at(-1).slice().reverse(),city,bed.forest||bed.form==='L10',support);
      if(!(city==='alden'&&!bed.form&&remote)) pierLine(c,run,bed,palette,support);
    }
    if(i===0&&end===pts.length-1) shoulders(c,rows,bed,mesh,palette,deck);
  }
  for(let i=1;i<pts.length;i++) {
    const a=pts[i-1],b=pts[i],d=length(a,b);
    if(d<1e-5) {
      const h=Math.abs(a.y-b.y);
      if(h<.01) continue;
      if(shaft) {liftGuides(bed,c,pts,i);continue;}
      // 宵见轿井已有带箍和灯托的四角导轨。保留站板与承梁，不重画中间两支立柱。
      if(bed.form||city!=='yoimi'||c.machine?.kind!=='cage')
        for(const x of [-1,1]) k.box('iron',a.x+x*c.width*.45,(a.y+b.y)/2,a.z,.12,h,.12);
      // 斜接井口时，直导索外端可能落在站板之外。上下站各设一根承梁，
      // 索头以抱箍和斜撑收进梁腹，不侵入通行面。
      if(c.kind==='lift'&&h>1.6) for(const y of [a.y,b.y]) {
        k.box('iron',a.x,y-.27,a.z,c.width+.36,.23,.38);
        for(const s of [-1,1]) {
          const x=a.x+s*c.width*.45;
          k.box('castIron',x,y-.23,a.z,.35,.36,.49);
          if(y===Math.max(a.y,b.y)) k.rod('iron',[x,y-1.18,a.z],[a.x+s*c.width*.14,y-.32,a.z],.083);
        }
      }
      if(c.kind==='ladder') for(let j=.23;j<h;j+=.29) k.box('wood',a.x,Math.min(a.y,b.y)+j,a.z,c.width,.08,.1);
      else k.box('wood',a.x,a.y-.14,a.z,c.width,.28,c.width);
      continue;
    }
    if(rails && c.kind!=='rail') {
      if(c.kind!=='ferry') k.rod('iron',[a.x,a.y+2.7,a.z],[b.x,b.y+2.7,b.z],.055);
      else if(i===1) {
        // 船身长约 5.14 m，沿首段航向让开木趸，站点仍在原处。
        const t=d>3?2.65/d:.45,yaw=Math.atan2(b.x-a.x,b.z-a.z);
        const berth={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
        let water=bed.water,nearest=Infinity;
        for(const pool of bed.pools) {
          if(!Number.isFinite(pool.height)) continue;
          const distance=contour(pool.ring)(berth);
          if(distance<nearest) {nearest=distance;water=pool.height;}
          if(distance<=0) break;
        }
        const y=Number.isFinite(water)?water-.08:a.y;
        // 短航段斜靠时，船尾两角会比轴线更靠岸，按首段长度限制船长。
        const id='street.mooring.ferry',depth=Math.min(d,modelSpec(id)?.dimensions[2]??4);
        if(!use(k,id,{...berth,y,yaw,d:depth}))
          k.box('wood',berth.x,y-.19,berth.z,c.width,.38,depth,0,yaw);
      }
      continue;
    }
  }
  // 生成聚落的井位已由 liftStation 按出入方向铺板，不能再叠一层轴对齐的方板。
  if(!shaft||!bed.form) landingShell(c,bed,mesh,timber?'boardwalk':palette.landing,side,deck);
  mesh(output.top,material,'route/'+c.id,deck);
  mesh(output.side,side,'fascia/'+c.id,deck);
  if(deck) deck.add(k.finish());
}
export function sceneryLayer(node,layer) {
  node.traverse(o=>{
    o.layers.set(layer);
    o.userData.noPick=true;
    o.userData.layer=layer===2?'foreground':'backdrop';
    o.castShadow=false;
  });
}
// 主城手绘水口保留原边界（包括干坞的凹口）。聚落的远水面一直延到地床外，
// 由高程网穿过水位形成岸线，水下还有完整的河床。
function waterSheets(bed,mesh) {
  const sheets=bed.form?[]:bed.pools.slice();
  if(bed.falling) {
    // 顶盖逐点跟随降水线，底盖、四壁共用边界点。3 m 网格对角线小于桥两边的缓冲带。
    const n=Math.ceil(bed.radius/3),grid=[],rim=[],out=[];
    const base=bed.water-2-Math.max(0,...bed.plan.neighbors.map(b=>-b.origin.y),
      ...bed.links.map(s=>-Math.min(s.a.y,s.b.y)));
    for(let j=-n;j<=n;j++) {
      const row=[];
      for(let i=-n;i<=n;i++) {
        const x=i*3,z=j*3;
        row.push([x,bed.waterAt({x,z}),z]);
      }
      grid.push(row);
    }
    const m=2*n;
    for(let j=0;j<m;j++) {
      for(let i=0;i<m;i++) {
        const a=grid[j][i],b=grid[j+1][i],c=grid[j][i+1],d=grid[j+1][i+1];
        out.push(...a,...b,...c,...c,...b,...d);
      }
      rim.push(grid[0][j]);
    }
    for(let i=0;i<m;i++) rim.push(grid[i][m]);
    for(let i=m;i>0;i--) rim.push(grid[m][i]);
    for(let i=m;i>0;i--) rim.push(grid[i][0]);
    for(const [i,a] of rim.entries()) {
      const b=rim[(i+1)%rim.length],u=[a[0],base,a[2]],v=[b[0],base,b[2]];
      out.push(...a,...b,...v,...a,...v,...u,...u,...v,0,base,0);
    }
    mesh(out,'water','backdrop/water/0');
    return;
  }
  if(bed.water!==null) {
    const ring=Array.from({length:36},(_,i)=>{
      const a=i*Math.PI/18,r=bed.radius*(1.38+.04*Math.sin(a*5)+.07*Math.cos(a*7));
      return {x:r*Math.cos(a),z:r*Math.sin(a)};
    });
    sheets.push({ring,height:bed.water});
  }
  for(const [i,{ring,height}] of sheets.entries()) {
    if(ring.length<3) continue;
    const data={top:[],side:[]};
    shell({outline:ring,edge:[],elevation:{kind:'flat',y:height}},()=>height-.18,data);
    mesh(data.top.concat(data.side),'water','backdrop/water/'+i);
  }
}

// 火口只在南坡破口铺凝结带，遇到道路或突变的高差就地收口。
function gullies(bed,mesh) {
  if(bed.form!=='L05') return;
  const {yaw=0,flip=1,phase}=bed.layout.terrain,cs=Math.cos(yaw),sn=Math.sin(yaw);
  let line=[],piece=0;
  function finish() {
    if(line.length>=6) {
      const data={top:[],side:[]},rows=sections(line,.68);
      loft(rows,line.map(p=>p.y),false,0,p=>Math.min(p.y-.25,bed.at(p)-.28),data);
      mesh(data.top.concat(data.side),'lavaGlass','gully/0/'+piece++);
    }
    line=[];
  }
  for(let j=0;j<=120;j++) {
    const v=j*.5+6,u=-6-3*Math.sin(.085*v+phase)+.33*Math.sin(v);
    const p={x:u*flip*cs+v*sn,z:v*cs-u*flip*sn},y=bed.at(p)+.048;
    if(bed.clearance(p)<1.2||bed.district(p)<-9) {finish();continue;}
    if(line.length&&Math.abs(line.at(-1).y-y)>1.2) finish();
    line.push({...p,y});
  }
  finish();
}
function silhouette(k,p,y,w,h,yaw,code,palette,bed,wing=false) {
  k.withTransform({...p,y,yaw},()=>{
    const d=w*(.74+(code%41)*.01),cs=Math.cos(yaw),sn=Math.sin(yaw);
    const face=code%2?palette.wall:palette.foot;
    const bearing=bed.slope.foot==='blackwellDampFoot'?'lichenRock':bed.slope.foot,frame='darkWood';
    const ground=(x,z)=>bed.at({x:p.x+x*cs+z*sn,z:p.z+z*cs-x*sn})-y;
    // 砌体两边分台入土。坡脚的肩石随每一跨的落差、进深变化，背坡自然埋进山体。
    for(let i=0;i<3;i++) {
      const x=(i-1)*w/3;
      for(const side of [-1,1]) {
        const z=side*d*.5;
        const slope=Math.min(ground(x,z),ground(x-w/6,z),ground(x+w/6,z));
        const base=Math.min(-.13,slope-.48,ground(x,0)-.4);
        const reach=d*.5+.12+((code>>>i)%7)*.036;
        k.box(bearing,x,(base+1.1)*.5,side*(reach*.5-.012),w*.338,1.1-base,reach);
        if(slope<1.08&&i!==(side<0?0:2)) {
          const run=.63+((code>>>(i+5))%7)*.13;
          const toe=ground(x,z+side*run);
          const foot=Math.min(.77,slope+.21),bottom=Math.min(foot-.38,toe-.68);
          k.box(bearing,x,(bottom+foot)*.5,z+side*.33,w*.38,foot-bottom,run+.54,
            .08*side,.11*(i-1),.09*Math.sin(code+i));
        }
      }
    }
    k.box(palette.foot,0,1.13,0,w+.3,.23,d+.4);
    const bw=wing?w*.7:w,cx=wing?-w*.15:0;
    k.box(face,cx,h*.5+.5,0,bw,h-1,d);
    k.box(frame,cx,h-.12,0,bw+.18,.24,d+.16);
    const land=bed.form??bed.city;
    const shed=['L05','L13','L15','kalmor','mornhall'].includes(land);
    const snow=land==='L11'||land==='velk';
    const quay=['L02','L03','L08','L10','L12','ashport'].includes(land);
    const pitch=Math.min(snow?3.6:2.4,d*((snow?.51:quay?.24:.31)+.035*(code%4)));
    if(shed&&code%3) {
      k.box(palette.roof,cx,h+.08,0,bw+.45,.28,d+.52);
      k.box(palette.foot,cx,h+.36,-d*.48,bw+.18,.38,.26);
      for(const side of [-1,1]) k.box(palette.foot,cx+side*bw*.49,h+.32,0,.22,.39,d);
      k.box(frame,cx-bw*.21,h+.66,-.17*d,.88,.98,.81);
      k.box(palette.roof,cx-bw*.21,h+1.12,-.17*d,1.1,.21,1);
    } else if(!snow&&(wing||code%3===0)) k.add('hipRoof',{x:cx,w:bw+.56,d:d+.64,y:h,h:pitch,mat:palette.roof,trim:frame});
    else {
      k.add('pitchedRoof',{x:cx,w:bw+.45,d:d+.6,y:h,h:pitch,mat:palette.roof,trim:frame});
      for(let j=0;j<6;j++) k.box(face,cx,h+pitch*(j+.5)/6,0,bw,pitch/6+.02,d*(1-j/6));
    }
    if(wing) {
      k.box(frame,w*.35,h*.31+.44,0,.32*w,h*.62,d*.83);
      k.box(palette.roof,w*.35,h*.62+.45,0,.41*w,.24,d*.92,0,0,-.29);
    }
    if(!shed&&code%3===1) k.box(palette.foot,cx+bw*.24,h+pitch*.53,-.22*d,.5,pitch+.85,.58);
    const porch=quay?1.38:snow?1.07:.69;
    k.box(frame,0,2.06,d*.5+.08,1.16,1.86,.24);
    k.box(palette.roof,0,3.05,d*.5+porch*.45,quay?bw+.24:2.09,.16,porch+.24,.21);
    if(quay||snow) for(const x of [-.85,.85]) {
      const z=d*.5+porch*.8,foot=Math.min(.93,ground(x,z)-.24);
      k.box(frame,x,(foot+2.96)*.5,z,.14,2.96-foot,.14);
    }
    // 转镜能看见山墙、后窗和楼层间的挑梁。窗格留暗，少量亮窗贴近屋内。
    for(let side=0;side<4;side++) {
      if(wing&&side===1) continue;
      const width=side%2?d:bw,depth=side%2?bw:d;
      k.withTransform({x:cx,yaw:side*Math.PI/2},()=>{
        const z=depth/2;
        for(const x of [-width*.43,width*.43]) k.box(frame,x,(h+1)*.5,z,.13,h-1,.14);
        const count=Math.max(1,Math.floor(width/(side?1.94:1.57)));
        for(let f=2.12,level=0;f<h-.38;f+=2.54,level++) {
          k.box(frame,0,f-.62,z,width+.04,.16,.2);
          for(let j=0;j<count;j++) {
            const x=width*.78*((j+.5)/count-.5),lit=(code+side*7+level*5+j*3)%8===0;
            if(!side&&!level&&Math.abs(x+cx)<1.01) continue;
            k.box(frame,x,f,z,.87,1.12,.15);
            k.box(lit?'stainedAmber':bearing,x,f,z+.085,.6,.8,.05);
            k.box(frame,x,f,z+.124,.085,.81,.07);
            k.box(frame,x,f+.55,z+.16,1.03,.11,.42);
          }
        }
      });
    }
  });
}
// 两块同时挂入同一场景时，互相撤去代画的远岸。卸下旧块时恢复。
// 只跟随实际入场和离场事件，离屏预装、材质换代、独立检查均不占位。
const liveDistricts=new WeakMap();
function overlap(parent,city,id,proxies) {
  let group;
  const entry={city,id,proxies};
  function refresh() {
    for(const item of group) for(const [target,node] of item.proxies)
      node.visible=![...group].some(other=>other.city===item.city&&other.id===target);
  }
  function enter() {
    if(!liveDistricts.has(parent.parent)) liveDistricts.set(parent.parent,new Set());
    group=liveDistricts.get(parent.parent);
    group.add(entry);refresh();
  }
  parent.addEventListener('added',enter);
  parent.addEventListener('removed',()=>{
    group?.delete(entry);
    if(group) refresh();
    group=null;
  });
  if(parent.parent) enter();
}
// 邻屋的位置先由地床确定，再把桥头到各门前的泥径与屋脚接触阴影写回同一张坡面。
function bankSites(bed,city) {
  const sites=new Map(),occupied=[];
  for(const n of bed.plan.neighbors) {
    const {at,approach,origin,outline}=n,d=length(at,approach);
    if(d<.05) continue;
    const code=stableCode(n.link),dx=(at.x-approach.x)/d,dz=(at.z-approach.z)/d;
    const pos=(x,z)=>({x:at.x+dz*x+dx*z,z:at.z-dx*x+dz*z});
    const half=n.width*.5+.78;
    // 在桥头两侧接出短巷，围绕真实标高找低坡。相距太远或临空的候选不拉高成塔。
    const side=code%2?1:-1,land=bed.form??city;
    const narrow=['L01','L06','L07','L11','L15','L16','velk','mornhall'].includes(land);
    const terraced=['L04','L14','alden','yoimi'].includes(land);
    const limit=narrow?1+code%2:terraced?2+code%2:1+(code>>>6)%3;
    const front=half+2.94+((code>>>8)%12)*.14;
    const bends=[pos(side*front,3.7+(code%23)*.14),
      pos(side*(front+(narrow?.42:2.1)),11.2+(code%19)*.19),
      pos(-side*(front+.52),terraced?5.3:8.2),pos(-side*front,14.9)];
    const candidates=outline.filter(p=>length(p,at)>5&&length(p,at)<26)
      .map(p=>mid(p,origin,.23)).sort((a,b)=>length(a,at)-length(b,at));
    const houses=[];
    // 九桥的两岸已有本城街屋；接岸平台仍随邻区装卸。
    for(const [index,p] of (!bed.form&&city==='blackwell'?[]:[...bends,...candidates,origin]).entries()) {
      const id=stableCode(n.link+'/'+index),width=4.2+id%17*.11,r=width*.72;
      if(length(p,at)<r+2.9||length(p,at)>(bed.form==='L10'?17:25)||bed.district(p)<r||
        occupied.some(q=>length(q.p,p)<q.r+r-.38)||bed.links.some(s=>gap(p,[s])<s.r+r)) continue;
      if(index<bends.length&&outline.length&&gap(p,segments(outline,true))>4&&!inRing(p,outline)) continue;
      const y=bed.at(p);
      if(bed.water!==null&&y<bed.waterAt(p)+.22||bed.pools.some(pool=>y<pool.height+.15&&inRing(p,pool.ring))||
        Math.abs(at.y-y)>6.5) continue;
      const heights=Array.from({length:8},(_,j)=>bed.at({
        x:p.x+r*Math.cos(j*Math.PI/4),z:p.z+r*Math.sin(j*Math.PI/4)}));
      if(Math.max(...heights)-Math.min(...heights)>4.6) continue;
      const base=Math.max(y-1.22,Math.min(y-.81,Math.min(...heights)+.49));
      const h=1.1+width*((narrow?.88:terraced?.64:.71)+((id>>>5)%7)*.084);
      const aim=bed.form==='L10'?pos(0,3.9):pos((id%13-6)*.17,3.5+((id>>>6)%17)*.07);
      const yaw=Math.atan2(aim.x-p.x,aim.z-p.z);
      const bend=mid(p,aim,.57),turn=(id%19-9)*.15;
      bend.x+=Math.cos(yaw)*turn;bend.z-=Math.sin(yaw)*turn;
      const track=segments([p,bend,aim]);
      if(occupied.some(q=>gap(q.p,track)<q.r*.86)||houses.some(q=>gap(p,q.track)<r*.86)) continue;
      houses.push({id,p,base,width,h,yaw,track});occupied.push({p,r});
      if(houses.length===limit) break;
    }
    sites.set(n,houses);
  }
  return sites;
}
// 沼泽水道不抬成土堤。邻区民居的前门各接一段短桩道，桥头平台与低屋之间按高差收阶。
function marshWalk(k,bed,from,y,{p,base,width,id}) {
  const L=length(from,p),inset=width*(.74+(id%41)*.01)*.5;
  const span=L-inset+.21;
  if(span<1.1) return;
  const end=bed.water===null?base+1.18:Math.max(bed.waterAt(p)+.32,base+1.18),dy=end-y;
  const yaw=Math.atan2(p.x-from.x,p.z-from.z),n=Math.max(1,Math.ceil(Math.abs(dy)/.22));
  const level=t=>y+dy*t;
  k.withTransform({...from,yaw},()=>{
    for(let i=0;i<n;i++) k.box('cedarWood',0,level((i+.5)/n)-.16,(i+.5)*span/n,1.52,.26,span/n+.022);
    for(const side of [-.56,.56]) {
      k.rod('darkWood',[side,y-.31,0],[side,end-.31,span],.12);
      const count=Math.ceil(span/3.1);
      for(let i=1;i<=count;i++) {
        const t=(i-.4)/count,z=t*span;
        const foot=bed.at(mid(from,p,z/L))-.58,top=level(t)+.31;
        if(top-foot>.2) k.cylinder('darkWood',side,(top+foot)*.5,z,.095,.14,top-foot,7);
      }
    }
  });
}
// 接岸平台和门槛之间逐段采地。松散踏石在高差处缩短变台阶，两侧的基脚压到坡下。
function bankLane(k,bed,y,{track,base,id,width},stone) {
  const total=track.reduce((sum,s)=>sum+Math.sqrt(s.d),0);
  const threshold=width*(.74+(id%41)*.01)*.48;
  let run=0;
  function level(p,d) {
    const soil=bed.at(p),fromDoor=ease(threshold,threshold+2.7,d);
    const h=lerp(base+1.21,soil+.082,fromDoor);
    return lerp(y-.04,h,ease(1.36,4.6,total-d));
  }
  for(const s of track) {
    const len=Math.sqrt(s.d),yaw=Math.atan2(s.x,s.z);
    const count=Math.ceil(len/.77);
    for(let j=0;j<count;j++) {
      const d=run+(j+.5)*len/count;
      if(d<threshold-.29||total-d<.98) continue;
      const a=mid(s.a,s.b,j/count),b=mid(s.a,s.b,(j+1)/count),p=mid(a,b);
      const rise=level(p,d),g=bed.at(p);
      if(Math.abs(rise-g)>2.4||bed.water!==null&&rise<bed.waterAt(p)+.07||
         bed.pools.some(pool=>rise<pool.height+.08&&inRing(p,pool.ring))) continue;
      const floor=Math.min(rise-.28,g-.32,bed.at(a)-.21,bed.at(b)-.21);
      const bit=stableCode(id+'/lane/'+d),w=1.29+(bit%14)*.037;
      k.box(stone,p.x,(floor+rise)/2,p.z,w,rise-floor,len/count+.024,0,yaw+.009*(bit%9-4),0,
        bit%3?0xb19878:0x948572);
    }
    run+=len;
  }
}
function farBanks(parent,ctx,bed,palette,seed,audit) {
  const groups=new Map(),city=ctx.cultureCityId??ctx.cityId;
  const material=audit?id=>new T.MeshBasicMaterial({name:id}):id=>streetMaterial(id,seed);
  for(const n of bed.plan.neighbors) {
    const {at,approach,width:w}=n;
    const d=length(at,approach);
    if(d<.05) continue;
    let node=groups.get(n.id);
    if(!node) {
      node=new T.Group();node.name='far-bank/'+n.id;
      parent.add(node);groups.set(n.id,node);
    }
    const code=stableCode(n.link),dx=(at.x-approach.x)/d,dz=(at.z-approach.z)/d;
    const pos=(x,z)=>({x:at.x+dz*x+dx*z,z:at.z-dx*x+dz*z});
    const half=w*.5+.78;
    const ring=[[-half,-.12],[half,-.12],[half+.9,2.7],[half,5.3],[-.25,6.2],[-half-.66,4.6]]
      .map(([x,z])=>pos(x,z));
    const data={top:[],side:[]},y=at.y-.028;
    const onPiles=bed.forest||bed.form==='L10'||city==='sylvane'&&y-bed.at(at)>10;
    const bottom=onPiles?y-.42:buriedBase(ring,bed.at,y-.52);
    shell({outline:ring,edge:[],elevation:{kind:'flat',y}},()=>bottom,data);
    const mat=onPiles?'boardwalk':palette.landing;
    const arrival=new T.Group();
    arrival.name='arrival-group/'+n.link;
    if(onPiles||y>(bed.layout.spawn?.at.y??0)+1.5) arrival.userData.cutKind='bridge';
    node.add(arrival);
    addSolid(arrival,data.top.concat(data.side),material(mat),'arrival/'+n.link);
    if(audit) continue;
    const kit=createCityKit({city,lod:0,seed:code,scope:parent.id});
    if(onPiles) for(const x of [-half+.44,half-.44]) for(const z of [.76,4.4]) {
      const p=pos(x,z),height=Math.max(.48,y-bed.at(p)+.65);
      kit.cylinder('darkWood',p.x,y-height/2,p.z,.19,.29,height,7);
      const q=pos(x*.15,z);
      kit.rod('cedarWood',[p.x,y-Math.min(height,2.2),p.z],[q.x,y-.28,q.z],.14);
    }
    // 出生点与实际行走位置不同。每栋接岸屋的基脚、墙身和屋顶始终一起让视，
    // 不连带相邻建筑、承台或通向门前的接坡小径。
    for(const [index,site] of bed.sites.get(n).entries()) {
      const {id,p,base,width,h,yaw}=site;
      const house=createCityKit({city,lod:0,seed:id,scope:parent.id});
      if(onPiles) marshWalk(kit,bed,pos(0,3.9),y,site);
      else bankLane(kit,bed,y,site,palette.foot);
      silhouette(house,p,base,width,h,yaw,id,palette,bed,id%4===1);
      const proxy=house.finish();
      proxy.name='bank-house/'+n.link+'/'+index;
      proxy.userData.cutKind='lot';
      node.add(proxy);
    }
    for(const x of [-half+.2,half-.2]) {
      const p=pos(x,.9);
      kit.box(palette.foot,p.x,y+.32,p.z,.36,.91,.36);
      kit.box('copingStone',p.x,y+.81,p.z,.49,.15,.49);
    }
    arrival.add(kit.finish());
  }
  for(const node of groups.values()) {
    sceneryLayer(node,3);
    // 俯瞰保留低岸聚落，只在街道镜头做视线测试。网格仍全部走背景层。
    for(const part of node.children) if(part.userData.cutKind==='lot') {
      part.layers.set(0);
      delete part.userData.layer;
    }
  }
  if(!audit) overlap(parent.parent,ctx.cityId,bed.layout.id,groups);
}

// 高窟的开采断面。在围岩的转折处让垂直节理穿过多层采面，向外张开为崩积脚。
// 中央的住户开口、栈道与升降井留空，分段随洞壁让视。
function faultSpurs(bed,line,height,seed) {
  const handed=sign(line.map(l=>l.a));
  for(const [i,{a,b,x,z,d}] of line.entries()) {
    const w=Math.sqrt(d);
    if(w<10) continue;
    const code=stableCode(seed+'/fault/'+i);
    const yaw=Math.atan2(-z*handed,x*handed);
    for(const side of [-1,1]) {
      const bit=stableCode(code+'/'+side),extent=Math.min(w*.39,7.2+bit%29*.14);
      const p=mid(a,b,.5+side*handed*(.5-extent*.59/w));
      const toe={x:p.x-z*handed*3.8/w,z:p.z+x*handed*3.8/w};
      // 相邻街区的轮廓投影会盖住这一面岩壁。按本区实际桥面限高，
      // 桥口上方的岩肩嵌回洞壁，洞底仍有四米以上的通行净高。
      let low=Math.min(bed.at(p),bed.at(toe))-2;
      for(const f of bed.walk) {
        const dx=Math.max(f.x0-toe.x,toe.x-f.x1,0),dz=Math.max(f.z0-toe.z,toe.z-f.z1,0);
        if(Math.hypot(dx,dz)<extent*.72+3.3)
          low=Math.max(low,...f.ring.map(q=>q.y+8));
      }
      const high=height*(.79+(bit>>>8)%21*.01);
      if(high-low<6) continue;
      const node=bed.piece('lot','fault/'+i+'/'+side,kit=>kit.withTransform({...p,yaw},()=>{
        const lean=side*(.116+(bit>>>6)%13*.01);
        let y=low;
        for(let j=0;y<high;j++) {
          const cut=stableCode(bit+'/fault/'+j);
          const h=Math.min(high-y,5.7+cut%81*.108);
          const u=extent*(.94+.12*Math.cos(j+bit));
          const x=side*Math.sin(j+bit)*.095*extent;
          const tilt=lean*(j%2?-.84:1.14);
          // 岩芯向墙内延伸。尖棱由收分不同的两块多棱岩相交形成，避免一排平头。
          kit.box('blackwellShale',x,y+h*.5,.21,u,h+1.95,7.6,
            -.13,.17*Math.sin(cut),tilt,cut%2?0x758197:0x627184);
          const rib=(offset,r,top,foot,turn,tone)=>{
            kit.withTransform({x:x+u*offset,y:y+h*.5,z:2.37,yaw:turn,scale:[u*r,1,3.3]},()=>{
              kit.cylinder('blackwellShale',0,0,0,top,foot,h+2.26,5+cut%3,tone);
            });
          };
          rib(.18*side,.41,.73,1.14,tilt,0x778595);
          rib(-.21*side,.36,1.09,.65,-tilt*1.3,0x697688);
          if(j===0||cut%3===1)
            kit.box('blackwellShale',x,y+h*.32,3.11,u*.81,h*.31,3.94,
              -.27,.19,side*.54,0x647383);
          y+=h;
        }
      }));
      sceneryLayer(node,3);
    }
  }
}

// 从坡面沿法线寻找岩肩和低脚。崖模用顶边定位，崩石、树根和芦苇用实地最低点埋根。
function relief(k,bed,city,palette,seed) {
  const form=bed.form,ice=form==='L11'||(!form&&city==='velk');
  const volcanic=form==='L05'||(!form&&city==='kalmor');
  const barren=ice||volcanic||['L06','L07','L13','L15'].includes(form);
  const stone=ice?'moraine':form==='L05'?'basaltColumns':form==='L12'?'reef':'boulder';
  // 独立的崖柱与近屋可整件让视；远处碎石和连续林缘留在远景批次。
  function upright(p,code,draw) {
    if(length(p,bed.layout.spawn?.at??{x:0,z:0})>36) return draw(k);
    const node=bed.piece('lot','outcrop/'+code,draw);
    sceneryLayer(node,3);
  }
  function rock(p,w,h,code,kind=stone) {
    const y=bed.at(p)-h*.35;
    function draw(kit) {
      if(!use(kit,'nature.rockSet.'+kind+'.m',{...p,y,w,h,d:w*.74,yaw:code%628*.01,lod:1,lights:false}))
        kit.ball(bed.rocks,p.x,y,p.z,w*.53,h,w*.42);
    }
    if(h>2.5) upright(p,code,draw);
    else draw(k);
  }
  function tree(p,h,code) {
    const y=bed.at(p)-.48;
    const id=ice?(code%2?'nature.tree.cedar.a':'nature.tree.pine.b'):form==='L09'?'nature.tree.cedar.a':form==='L10'?'nature.tree.palm.a':
      !form&&city==='alden'?'nature.tree.oak.a':!form&&city==='yoimi'&&code%3?'nature.tree.bambooClump.a':'nature.tree.pine.b';
    function draw(kit) {
      // 井口逆光时用贴干的密枝代替稀疏叶片。每层的雪枝都穿入树心。
      if(!form&&bed.layout.id==='velk.d.well_rim') {
        kit.cylinder('bark',p.x,y+h*.42,p.z,h*.014,h*.04,h*1.1,7);
        kit.cylinder('leaf',p.x,y+h*.6,p.z,h*.005,h*.15,h*.89,8,0x32485c);
        for(let j=0;j<29;j++) {
          const u=j/29,phase=code*.01+j*2.4;
          const r=h*(.23-.19*u)*(1+.22*Math.cos(phase*1.7));
          const base=y+h*(.24+.75*u+.022*Math.sin(phase));
          kit.withTransform({...p,y:base,yaw:phase},()=>{
            kit.rod('leaf',[0,h*.05,0],[r*.87,-h*.008,0],r*.115,0x396580);
            kit.cylinder('leaf',r*.52,h*.024,0,r*.09,r*.59,r*.86,7,0x446e89);
            if(j%4) kit.cylinder('snowSlush',r*.52,h*.024+r*.17,0,r*.04,r*.49,r*.63,7,0xbdd2eb);
          });
        }
        return;
      }
      const remap=ice?{leaf:'frost',rootBark:'snowSlush'}:undefined;
      if(!bed.forest&&use(kit,id,{...p,y,h:h+.5,w:h*.56,d:h*.6,yaw:code%628*.01,lod:1,lights:false,remap})) return;
      const w=Math.min(5.5,h*.39);
      kit.cylinder('bark',p.x,y+h*.48,p.z,w*.1,w*.25,h,7);
      for(const x of [-w*.27,w*.31]) kit.ball(ice?'snow':'leaf',p.x+x,y+h+x*.62,p.z,w*.8,w*.7,w);
    }
    // 从每片真实踏面最低点向外扫一圈，涵盖转向、拉近和斜坡的视线。
    // 近树留在主图层，batchStreetPieces 按可见株重写共享实例；远林仍在背景大批次。
    const crown=y+h*(bed.forest?1.4:1)+.55,r=h*.49+1.4;
    const near=bed.walk.some(face=>{
      const rise=crown-face.low;
      if(rise<0) return false;
      const dx=Math.max(0,face.x0-p.x,p.x-face.x1),dz=Math.max(0,face.z0-p.z,p.z-face.z1);
      return dx*dx+dz*dz<=(r+rise*2.55)**2;
    });
    if(!near) return draw(k);
    const node=bed.piece('lot','grove/'+code,draw);
    node.userData.staticScenery=true;
    node.traverse(o=>{o.castShadow=false;});
  }
  for(const {kind,line,height,style} of bed.walls) {
    if(kind==='cavern'&&!form&&city==='mornhall') {
      if(bed.layout.id.endsWith('.stone_tiers')) faultSpurs(bed,line,height,seed);
      continue;
    }
    if(!form&&(city==='sylvane'&&kind==='canopy'||city==='velk'&&kind==='cliff')) continue;
    for(const {a,b,x,z,d} of line) {
      const L=Math.sqrt(d),count=Math.max(1,Math.round(L/(kind==='skyline'?6.6:9)));
      for(let j=0;j<count;j++) {
        const code=stableCode([seed,style,a.x,a.z,j].join('/'));
        const p=mid(a,b,(j+.32+(code%33)*.01)/count),w=Math.min(9,L/count+.38);
        if(w<.8||bed.clearance(p)<Math.min(4,w*.52)) continue;
        const y=bed.at(p),yaw=Math.atan2(-p.x,-p.z);
        const h=Math.max(1,height-y)*(1-(code%23)*.013);
        if(kind==='skyline') {
          const span=w*(.79+(code%17)*.009);
          const samples=[p,...[-1,1].flatMap(i=>[-1,1].map(j=>({x:p.x+i*span*.48,z:p.z+j*span*.48})))].map(bed.at);
          const drop=y-Math.min(...samples);
          if(h>2.3&&drop<3.5&&Math.max(...samples)-y<3.3) {
            const rise=Math.min(h+1,span*(.91+((code>>>4)%9)*.058),8.6);
            upright(p,code,kit=>silhouette(kit,p,y-.88-Math.min(.47,drop*.26),span,rise,
              yaw+(code%13-6)*.045,code,palette,bed,code%3===1));
          } else if(drop>1.5) rock(p,w*.64,1.57,code);
        } else if(kind==='canopy') {
          tree(p,Math.max(3,h),code);
        } else if(kind==='shore') {
          rock(p,w*.65,1.1,code,'reef');
        } else {
          const sample=u=>({x:p.x+z*u/L,z:p.z-x*u/L});
          const run=[-4,-2,0,2,4].map(sample).sort((u,v)=>bed.at(u)-bed.at(v));
          const toe=run[0],crest=run.at(-1);
          const peak=Math.min(height,bed.at(crest)+(volcanic?.29:.96)+(code%17)*.067,bed.at(toe)+9.1);
          const drop=peak-bed.at(toe)+.82;
          if(drop<2||code%4===0||run.some(q=>bed.clearance(q)<w*.47+.35)) {
            rock(p,w*.67,1.1+code%3,code);continue;
          }
          const face=kind==='quarry'||form==='L13'?'ledge':code%2?'convex':'concave';
          const id=style?.startsWith('nature.cliffFace.')&&k.hasModel(style)?style:
            'nature.cliffFace.'+face+'.h'+(drop<8?6:drop<17?12:24);
          const mat=volcanic?'basalt':natural(form?bed.rocks:materialKey(style,bed.rocks));
          const turn=Math.atan2(toe.x-crest.x,toe.z-crest.z)+(volcanic?.039:.011)*(code%17-8);
          const extent=Math.min(volcanic?3.8:5,length(toe,crest)+.35);
          upright(p,code,kit=>{
            if(!use(kit,id,{...crest,y:peak,yaw:turn,
              w:w*(volcanic?.51+code%27*.01:.72+code%21*.01),h:drop,d:extent,lod:1,lights:false,
              remap:{moss:volcanic?'kalmorSlagFoot':ice?'snowSlush':barren?mat:'lichenRock',ochreCliff:mat,
                lichenRock:ice?'granite':barren?mat:'lichenRock',strataRock:ice?'granite':mat}}))
              kit.ball(mat,p.x,y,p.z,w*.44,Math.max(1.2,peak-y),w*.36);
          });
          if(code%3) rock(toe,w*.42,.6+code%4*.3,code,ice?'moraine':'rubble');
        }
      }
    }
  }
  for(const {p,h,code} of bed.groves) tree(p,h,code);
  if(!form) {
    // 接岸小径旁的边坡随水位和屋脚布置，留出接岸平台与街道净空。
    for(const [n,sites] of bed.sites) for(const site of sites) {
      const {p,width,id}=site;
      for(let j=0;j<4;j++) {
        const code=stableCode(id+'/foot/'+j),a=site.yaw+1.72+j*.88+(code%39)*.01;
        const r=width*(.54+(code%21)*.012),q={x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r};
        const y=bed.at(q);
        if(length(q,n.at)<n.width*.62+3||gap(q,site.track)<1.42||
          bed.links.some(s=>gap(q,[s])<s.r+1.6)||bed.district(q)<1||
          bed.pools.some(b=>b.height>y+.2&&inRing(q,b.ring))) continue;
        if((j===2||code%5===1)&&!['mornhall','kalmor'].includes(city)) tree(q,3.3+code%21*.11,code);
        else if(j===0||code%3===1) rock(q,2.5+code%19*.13,.74+code%19*.066,code,ice?'moraine':'rubble');
      }
    }
    return;
  }
  // 沿不规则岸弧和远坡错开簇群，不在出口正面或可走台面上种树。
  const forest=form==='L09',wet=bed.water!==null;
  for(let i=0;i<(forest?155:84);i++) {
    const code=stableCode(seed+'/bank/'+i);
    const a=(i+(code%41)*.01)*2.399963,r=19+((code>>>8)%470)*.1;
    const p={x:r*Math.sin(a),z:r*Math.cos(a)},y=bed.at(p);
    if(bed.clearance(p)<2.6) continue;
    const bank=wet?y-bed.waterAt(p):Infinity,w=1.6+code%21*.13;
    if(bank<-.62) continue;
    // 沿等高线找小片同生林和下泄的碎石，取每一株、每块石头下方的真实地面。
    const grove=(!barren||ice)&&form!=='L12'&&r>26&&(forest||code%3);
    if(r>24&&bank>.61&&code%5!==1) {
      const dx=bed.at({x:p.x+1,z:p.z})-bed.at({x:p.x-1,z:p.z});
      const dz=bed.at({x:p.x,z:p.z+1})-bed.at({x:p.x,z:p.z-1});
      const angle=Math.atan2(-dz,-dx);
      const count=2+(code>>>6)%4;
      for(let j=0;j<count;j++) {
        const salt=stableCode(code+'/'+j),drift=(salt%37-18)*.031;
        const t=angle+(j%2?1:-1)*(grove?1.36:.81)+drift;
        const run=1.6+j*.81+((salt>>>8)%15)*.11;
        const q={x:p.x+run*Math.cos(t),z:p.z+run*Math.sin(t)};
        if(bed.clearance(q)<2.45||wet&&bed.at(q)<bed.waterAt(q)+.3) continue;
        if(grove&&j%2===0) tree(q,2.8+(salt%26)*.12,salt);
        else rock(q,1.24+(salt%27)*.092,.49+((salt>>>9)%14)*.073,salt,ice?'moraine':'rubble');
      }
    }
    if(bank<.64&&form!=='L12') {
      if(!use(k,'nature.shrub.reed',{...p,y:y-.16,yaw:a,w:2,h:1.2,d:1.5,lod:1,lights:false}))
        rock(p,1.8,.61,code,'reef');
    } else if((form==='L04'||form==='L14')&&code%5===1&&bed.district(p)>8) {
      if(bed.clearance(p)>(w+2)*.7)
        upright(p,code,kit=>silhouette(kit,p,y-.95,w+2,4.5+(code%4),Math.atan2(-p.x,-p.z),code,palette,bed));
    } else if(grove) {
      tree(p,(forest?6.5:3.7)+code%37*.14,code);
    } else if(code%3===0||barren||form==='L12') rock(p,w,.62+code%7*.31,code);
  }
}

// 坡脚断面、积雪、灌丛和水草统一在街区坐标内烘焙。色调取地貌，只有岩面颗粒
// 和植被明暗随顶点变化。没有逐石材质、灯光或独立阴影提交。
const slopeGroups={
  fields:['alden','L04','L14'],
  woods:['sylvane','L09'],
  frost:['velk','L11'],
  marsh:['L02','L08','L10','L16'],
  coast:['ashport','L03','L12'],
  slag:['kalmor','L05'],
  quarry:['L13'],
  ravine:['blackwell','mornhall','L06','L07'],
  bluff:['L01','L15'],
  garden:['yoimi']
};
// 岩脚、受光面、林下、草尖、簇间距、最大露高、轮廓半长
const slopeColors={
  fields:[0x806447,0xb4935a,0x757344,0xbd9b51,8,.63,10],
  woods:[0x514838,0x756746,0x324e3c,0x768246,5,1.24,6],
  frost:[0x525967,0xc8d9dc,0x364950,0x869d98,8,1.42,9],
  marsh:[0x635749,0x9b8c6a,0x455939,0x91853f,7,.64,7],
  coast:[0x51535b,0x928575,0x466865,0x92a074,8,1.13,8],
  slag:[0x42383c,0x775247,0x553d32,0x996749,7,1.58,7],
  quarry:[0x46434d,0x81777a,0x514751,0x90847c,8,1.37,8],
  ravine:[0x45444d,0x6b6669,0x3b4740,0x76806a,8,1.52,11],
  bluff:[0x745740,0xa07a57,0x5c6944,0xa7925b,10,1.19,12],
  garden:[0x535353,0x9b9283,0x455333,0x889557,6,.93,5]
};

function terrainFringe(parent,bed,seed) {
  const land=bed.form??bed.city;
  const kind=Object.keys(slopeGroups).find(k=>slopeGroups[k].includes(land))??'bluff';
  const [stone,cap,dark,light,pitch,rise,reach]=slopeColors[kind];
  const snow=kind==='frost',fields=kind==='fields',mineral=kind==='slag'||kind==='quarry'||land==='mornhall';
  const {at,clearance}=bed,sites=[...bed.sites.values()].flat();
  const positions=[],colors=[],tone=new T.Color();
  const point=(p,a,u,v=0)=>({x:p.x+u*Math.cos(a)-v*Math.sin(a),z:p.z+u*Math.sin(a)+v*Math.cos(a)});
  const wet=p=>bed.water!==null?bed.waterAt(p):bed.pools.find(b=>inRing(p,b.ring))?.height??-Infinity;
  const free=(p,r)=>clearance(p)>r&&!sites.some(s=>length(s.p,p)<s.width*.76+r||gap(p,s.track)<r+.75);
  function face(a,b,c,tint,gain) {
    positions.push(...a,...b,...c);
    const {r,g,b:blue}=tone.setHex(tint).multiplyScalar(gain);
    colors.push(r,g,blue,r,g,blue,r,g,blue);
  }
  // 多边形岩脚或矮灌丛。每个角都按三角网重采，防止坡下侧悬空。
  function mound(p,a,w,d,h,code,base,top,wall=false) {
    const n=wall?4:5+code%3,roof=[],root=[];
    const y=at(p),gain=.83+(code%29)*.012;
    const peak=[p.x,y+h,p.z],floor=[p.x,y-.31,p.z];
    for(let j=0;j<n;j++) {
      const k=(code>>>(3*j))%13;
      const r=wall?.71:.43+k*.012,t=(j+(wall?.5:.02*k))*Math.PI*2/n;
      const q=point(p,a,Math.cos(t)*w*r,Math.sin(t)*d*r);
      const b=mid(p,q,wall?.95:.54+k*.021);
      const g=at(q);
      roof.push([b.x,lerp(y,g,wall?.22:.46)+h*(wall?.98:.48+k*.031),b.z]);
      root.push([q.x,Math.min(g-.22,roof[j][1]-.19),q.z]);
    }
    for(let j=0;j<n;j++) {
      const l=(j+1)%n;
      face(peak,roof[l],roof[j],top,gain*(1+.046*(j%3)));
      face(roof[j],roof[l],root[l],base,gain);
      face(roof[j],root[l],root[j],base,gain*.79);
      face(floor,root[j],root[l],base,.61);
    }
  }
  function tuft(p,a,h,code) {
    const y=at(p)-.075;
    for(let i=0;i<4+code%5;i++) {
      const t=a+i*2.4,bit=(code>>>(i*3))%13;
      const root=point(p,t,h*.14),l=point(root,t,0,-h*.071),r=point(root,t,0,h*.071);
      const tip=point(root,t,h*(.14+bit*.026)),v=[tip.x,y+h*(.64+bit*.041),tip.z];
      const left=[l.x,Math.min(y,at(l)-.05),l.z],right=[r.x,Math.min(y,at(r)-.05),r.z];
      face(left,right,v,i%3?dark:light,1.08);
      face(right,left,v,i%3?dark:light,.81);
    }
  }

  // 手绘水面的外沿埋进坡下，内沿沉到水下。两岸共享每个采样断面，
  // 即使下穿路限高压低一整格地床，水面边缘也由连续的堤脚接住。
  if(!bed.form) for(const pool of bed.pools) {
    const {ring,height}=pool,rows=[],dir=sign(ring);
    const line=segments(ring,true);
    for(const [i,s] of line.entries()) {
      const b=line[(i+line.length-1)%line.length],l=Math.sqrt(s.d);
      const a=Math.atan2(s.z,s.x),prev=Math.atan2(b.z,b.x),n=Math.ceil(l/1.15);
      for(let j=0;j<n;j++) {
        const p=mid(s.a,s.b,j/n),code=stableCode(seed+'/lip/'+i+'/'+j);
        const yaw=j?a:Math.atan2(Math.sin(a)+Math.sin(prev),Math.cos(a)+Math.cos(prev));
        const reach=.86+code%23*.05+.35*Math.sin(p.x*.48+p.z*.32);
        const inside=point(p,yaw,0,dir*reach),out=point(p,yaw,0,-dir*(1.74+reach*.86));
        const crown=height+.18+code%17*.026,level=Math.max(crown,at(p)-.12);
        const low=Math.min(height-.44,at(inside)-.24);
        const foot=Math.min(level-.21,at(out)-.36);
        const rim=point(p,yaw,0,dir*.12);
        const exposed=at(p)<height+.62&&free(p,.46);
        const row=[[inside.x,low,inside.z],[rim.x,crown,rim.z],[p.x,level+.044,p.z],[out.x,foot,out.z]];
        if(dir===1) row.reverse();
        rows.push({row,exposed});
        if(exposed&&code%5<3&&at(p)>height-.72) {
          mound(p,a,1.14+code%11*.11,.82,Math.max(.37,crown-at(p)),code,stone,cap);
          if(code%2&&!mineral) tuft(p,a,.67,code);
        }
      }
    }
    for(let i=0;i<rows.length;i++) {
      const a=rows[i],b=rows[(i+1)%rows.length];
      if(!a.exposed&&!b.exposed) continue;
      for(let j=0;j<3;j++) {
        const l=a.row[j],r=b.row[j],u=a.row[j+1],v=b.row[j+1];
        face(l,u,v,j===1?cap:stone,.96);
        face(l,v,r,j===1?cap:stone,.91);
      }
    }
  }

  // 由低坡向坡顶接出弧形田埂、风积雪脊、残墙和岩阶，疏处显露土面。
  // 每簇从局部等高线起步，后续碎石和草梢只跟随这一条脊的背坡、坡脚。
  const used=[];
  const flow=p=>{
    const x=at({x:p.x-1,z:p.z})-at({x:p.x+1,z:p.z});
    const z=at({x:p.x,z:p.z-1})-at({x:p.x,z:p.z+1});
    return Math.atan2(z,x)-Math.PI*.5;
  };
  function ridge(p,code,near) {
    const tangent=flow(p),bend=(code%2?1:-1)*(.015+(code>>>8)%12*.002);
    const len=(near?.54:1)*reach*(.56+(code>>>4)%43*.015);
    const rows=fields&&!near?2+code%3:1;
    const hedge=kind==='garden'||kind==='woods'||kind==='marsh';
    const wall=!hedge&&!snow&&code%4===0;
    if(land==='sylvane') {
      // 林下只留零散苔石，蕨叶跟在背坡和石缝里，不沿等高线排成围栏。
      const yaw=tangent+(code%17-8)*.084;
      const size=(near?.69:1)*(.79+(code>>>9)%23*.057);
      for(let i=0;i<3+code%4;i++) {
        const bit=stableCode(code+'/fern/'+i),angle=yaw+i*2.39996;
        const q=point(p,angle,size*Math.sqrt(i)*(.53+bit%27*.021));
        const w=size*(i===0?1.6:.38+(bit>>>9)%17*.042);
        if(!free(q,w*.72)||at(q)<wet(q)-.08) continue;
        if(i<2||bit%4===0)
          mound(q,angle,w,.73*w,w*(.22+(bit>>>6)%11*.023),bit,stone,i?dark:cap);
        const r=point(q,angle,.35*w,-.37*w);
        if(free(r,.48)&&at(r)>wet(r)) tuft(r,angle,.44+bit%19*.036,bit);
      }
      return;
    }
    const scree=land==='L06'||land==='L07'||land==='L15';
    if(kind==='quarry'||snow||scree) {
      // 旧矿坑的片岩顺层劈开，松散岩屑滑到坡底。冰坡的背风面则堆成
      // 长短不齐的雪舌，断口偶尔露出母岩。两者都不排成等距方柱。
      const face=point(p,tangent,0,1),side=at(face)<at(p)?1:-1;
      const count=scree||snow?2+code%3:3+code%4;
      for(let j=0;j<count;j++) {
        const bit=stableCode(code+'/scree/'+j),size=.65+(bit%33)*.026;
        const u=len*((j+(bit>>>7)%37/37)/count-.5)*1.64;
        const v=bend*u*u+side*((bit>>>10)%29-12)*(scree?.19:.082);
        const q=point(p,tangent,u,v),turn=tangent+Math.atan(2*bend*u)+((bit>>>16)%17-8)*.047;
        const w=Math.min(len,size*(snow?4.85:land==='L15'?3.64:land==='L07'?2.36:3.12)),d=size*(snow?2.24:1.57);
        if(!free(q,w*.61)||at(q)<wet(q)-.16) continue;
        const h=rise*size*(near?.62:.89)*(land==='L15'?.57:1);
        mound(q,turn,w,d,h,bit,snow&&bit%4?cap:stone,cap);
        const rim=bed.layout.id==='velk.d.well_rim',fall=snow?2:4+(bit>>>12)%4;
        for(let i=0;i<fall;i++) {
          // 冰井的陡坡不留单独竖起的碎片，碎屑沿雪舌根部展开。
          const chip=stableCode(bit+'/fall/'+i),r=point(q,turn,
            ((chip>>>6)%41-20)*.033*w,side*(rim?.29*d+.18*i:.38*d+.36*i));
          const width=(1-.61*i/fall)*(.44+chip%23*.031);
          if(rim) {
            if(free(r,width*1.28)&&at(r)>wet(r)-.13&&Math.abs(at(r)-at(q))<width*.48)
              mound(r,turn+.11*i,width*2.08,width*1.44,width*.23,chip,stone,cap);
          } else if(free(r,width*.75)&&at(r)>wet(r)-.13)
            mound(r,turn+chip%23*.071,width*1.3,.82*width,width*.54,chip,stone,chip%3||snow?cap:dark);
        }
      }
      return;
    }
    if(land==='kalmor') {
      // 让炉渣沿等高线结壳。相邻断面共用脊顶和坡脚，遇路断开，两端收进土中。
      const side=code%2?1:-1,run=4+(code>>>6)%3;
      const start=len*(.13+(code>>>10)%21*.01),step=near?.53:.68;
      let prev;
      for(let i=0;i<=run;i++) {
        const u=side*(start+step*(i-1)),q=point(p,tangent,u,bend*u*u);
        const bit=stableCode(code+'/remnant/'+i);
        if(!free(q,1.14)||at(q)<wet(q)-.19) {prev=null;continue;}
        const taper=Math.sin(Math.PI*i/run),w=.32+(.34+bit%13*.024)*taper;
        const h=rise*(near?.34:.55)*taper*(.76+(bit>>>6)%19*.018);
        const row=[-1,-.37,.17,.57,1].map((v,j)=>{
          const r=point(q,tangent+Math.atan(2*bend*u),0,v*w*side);
          const lift=j===0||j===4?-.24:j===1?.63*h:j===2?h:.41*h;
          return [r.x,at(r)+lift-.08,r.z];
        });
        if(prev) for(let j=0;j<4;j++) {
          const color=j===1?cap:j===2?dark:stone;
          face(prev[j],prev[j+1],row[j],color,.93);
          face(row[j],prev[j+1],row[j+1],color,.82+bit%9*.021);
        }
        prev=row;
      }
      const heaps=near?1:2+(code>>>15)%2;
      for(let i=0;i<heaps;i++) {
        const bit=stableCode(code+'/spoil/'+i);
        const u=-side*len*(.21+.68*(i+bit%23/23)/heaps);
        const v=bend*u*u+((bit>>>6)%43-21)*(near?.06:.12);
        const q=point(p,tangent,u,v),a=tangent+((bit>>>12)%33-16)*.09;
        const size=(near?.65:1)*(.94+(bit>>>18)%23*.093);
        if(!free(q,size*.8)||at(q)<wet(q)-.19) continue;
        mound(q,a,size*1.28,size*.89,size*.53,bit,stone,bit%3?cap:dark);
        for(let k=0;k<4+bit%5;k++) {
          const chip=stableCode(bit+'/chip/'+k),angle=tangent+.23+chip%29*.095;
          const r=point(q,angle,size*.34+.18*k+(chip>>>6)%13*.055);
          const w=size*(.51-.049*k)*(.63+(chip>>>12)%17*.044);
          if(free(r,w*.75)&&at(r)>wet(r)-.19)
            mound(r,angle+k,w*1.24,w*.81,w*.61,chip,stone,k<2?cap:stone);
        }
      }
      return;
    }
    const count=Math.max(2,Math.ceil(len/(wall?1.12:1.54)));
    for(let row=0;row<rows;row++) for(let j=-count;j<=count;j++) {
      const bit=stableCode(code+'/row/'+row+'/'+j),s=j/count;
      if((!fields&&bit%8===0)||row&&Math.abs(s)>.93-row*.1) continue;
      const u=len*s,v=bend*u*u+row*2.18+.19*Math.sin(u+code);
      const q=point(p,tangent,u,v),a=tangent+Math.atan(2*bend*u);
      const w=len/count*(.96+bit%17*.031),d=fields?.93:hedge?1.23:1.48+bit%17*.062;
      if(!free(q,Math.max(w,d)*.61)||at(q)<wet(q)-.19) continue;
      const scale=(1-.65*Math.abs(s))*(.72+(bit>>>9)%22*.025);
      const h=rise*scale*(near?.68:1),leaf=hedge&&bit%4;
      const tint=fields&&row%2?light:leaf?dark:stone;
      mound(q,a,w,d,h,bit,tint,leaf?bit%3?dark:light:cap,wall);
      if(fields||leaf||bit%3===1) {
        const r=point(q,a,.4,-d*.51);
        if(free(r,.57)&&at(r)>wet(r)-.1) {
          if(mineral||snow) mound(r,a,.84,.61,h*.73,bit,stone,cap);
          else tuft(r,a,.46+bit%19*.032,bit);
        }
      }
      if(row||bit%3===0) continue;
      for(let k=0;k<(hedge?2:3);k++) {
        const v=.51*d+.36+k*.54,r=point(q,a,(bit%13-6)*.12*(k+1),v);
        if(!free(r,.54)||at(r)<wet(r)-.24) continue;
        const size=(.96-.23*k)*(.71+(bit>>>(k*4))%16*.039);
        if(hedge&&k===1) tuft(r,a,.65,bit);
        else mound(r,a+.81*k,size,size*.73,size*.44,bit+k,stone,snow||!k?cap:stone);
      }
    }
  }
  const phase=seed%628*.01;
  for(let i=0;i<185;i++) {
    const code=stableCode(seed+'/slope/'+i),angle=phase+i*2.399963;
    const r=14+(code>>>7)%561*.1,p={x:r*Math.cos(angle),z:r*Math.sin(angle)};
    if(!free(p,1.4)||at(p)<wet(p)-.1||used.some(q=>length(q,p)<pitch)) continue;
    const near=bed.district(p)<6;
    ridge(p,code,near);
    used.push(p);
    if(used.length>=(kind==='woods'?42:fields?24:34)) break;
  }

  // 沿生成器给出的真实河槽两翼寻找高程过水点。只在河曲和冲积滩成簇，保留开敞水口。
  if(bed.water!==null) for(const [i,s] of bed.channels.entries()) {
    const a=Math.atan2(s.z,s.x),n=Math.ceil(Math.sqrt(s.d)/3);
    for(let j=0;j<n;j++) for(const side of [-1,1]) {
      const code=stableCode(seed+'/shoal/'+i+'/'+j+'/'+side);
      if(code%5===0) continue;
      const q=mid(s.a,s.b,(j+.38)/n);
      if(Math.hypot(q.x,q.z)>70) continue;
      let last=q;
      for(let d=1;d<16;d+=1.2) {
        const p=point(q,a,0,d*side),g=at(p)-wet(p);
        if(g>=0&&at(last)<wet(last)) {
          const edge=mid(last,p,clamp((wet(last)-at(last))/(g+wet(last)-at(last))));
          if(free(edge,1.06)) {
            const shore=flow(edge);
            mound(edge,shore,2.26,1.31,.37+code%11*.047,code,stone,cap);
            for(let k=-2;k<=2;k++) {
              const t=point(edge,shore,.46*k,-.64-.13*Math.sin(k+code));
              if(!free(t,.54)||at(t)<wet(t)-.24) continue;
              if(kind==='marsh'||code%4===0) tuft(t,shore,.87+.29*Math.cos(k+code),code+k);
              else mound(t,shore,.85,.67,.36,code+k,stone,stone);
            }
          }
          break;
        }
        last=p;
      }
    }
  }
  if(!positions.length) return;
  const m=hd2dMaterial('lichenRock',{seed});
  m.vertexColors=true;
  if(m.userData.hd2d) {
    const compile=m.onBeforeCompile;
    m.onBeforeCompile=function(shader,renderer) {
      compile.call(this,shader,renderer);
      shader.uniforms.hdDye={value:.94};
      shader.uniforms.hdShared.value.z=0;
    };
  }
  const group=addSolid(parent,positions,m,'slope-detail/'+bed.layout.id);
  group.userData.terrainShell=false;
  group.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  sceneryLayer(group,3);
}

function isLamp({asset,kind,lightId}) {
  return !!lightId||/^street\.(streetLight\.|lantern\.|stoneLantern|snowLantern)/.test(asset)||
    ['gas','turn','folio','bracket'].includes(kind);
}
// 街景装配层注册聚落边坡装饰。地形闭合检查可以独立于 DOM 和街景材质运行。
let settlementRim;
export function registerSettlementRim(draw) {
  settlementRim=draw;
}
function dressing(parent,layout,city,lod,seed,bed,palette,scope) {
  terrainFringe(parent,bed,seed);
  if(bed.form) settlementRim?.(parent,bed,seed,lod);
  const snow=bed.form==='L11'||(!bed.form&&city==='velk');
  for(const entry of layout.framing??[]) {
    const {at,yaw,asset,kind,lightId}=entry;
    const k=createCityKit({city,lod,seed,scope});
    const fixture=isLamp(entry),street=kind?.startsWith('streetLife/');
    const foreground=/^nature\.(foregroundFrame|frame)\./.test(asset)||kind==='ice';
    const y=bed.form&&kind==='verge'&&!layout.surfaces.some(s=>onSurface(s,at))?bed.at(at)-.08:at.y;
    k.withTransform({...at,y,yaw},()=>{
      const remap=snow?{moss:'snow',grass:'snowSlush',lichenRock:'granite',leaf:'frost'}:undefined;
      if(use(k,asset,{lights:false,remap})) return;
      if(kind==='ice'||/icicles/i.test(asset)) {
        for(let i=-4;i<=4;i++) {
          const h=.64+(stableCode(asset+i)%132)/100;
          k.cylinder('frost',i*.31,-h*.5,0,.16,.014,h,5);
        }
      } else if(kind==='bracket') {
        k.box('iron',0,2.42,0,.13,.85,.14);
        k.box('iron',0,2.76,.26,.12,.11,.62);
        k.add('lantern',{y:2.45,z:.51,scale:.58});
      } else if(fixture) {
        k.cylinder('iron',0,1.22,0,.052,.1,2.44,6);
        k.box('stainedAmber',0,2.62,0,.32,.4,.32);
        k.box('iron',0,2.85,0,.45,.08,.45);
      } else if(street) {
        // 清单尚未就绪时以低矮货箱占位，不能让街边散件回退成遮屏树枝。
        k.box('wood',0,.31,0,.83,.62,.56);
        for(const x of [-.31,.31]) k.box('darkWood',x,.31,0,.07,.66,.6);
      } else if(/eave|arch/i.test(asset)) {
        k.box(palette.roof,0,-.25,0,4,.5,.96);
        for(let i=-1.8;i<2;i+=.4) k.box('darkWood',i,-.5,0,.18,.22,1);
      } else if(/lantern/i.test(asset)) {
        for(const x of [-1,0,1]) k.add('lantern',{x,y:-1.2-Math.abs(x)*.4});
      } else if(snow||/rock|cliff/i.test(asset)) {
        k.ball(snow?'granite':bed.rocks,0,.2,0,.82,.56,.64);
        if(snow) k.ball('snowSlush',0,.61,0,.73,.23,.55);
      } else {
        for(let i=-4;i<=4;i++) {
          const h=.54+(stableCode(kind+i)%170)/100;
          const hanging=/hangingBranch|eaveCorner|archSpandrel|canopyEdge|icicles|lanternFront/i.test(asset);
          k.rod('bark',[i*.4,0,0],[i*.43,hanging?-h:h,.19],.04);
          k.ball('leaf',i*.43,hanging?-h:h,.19,.32,.5,.3);
        }
      }
    });
    const node=k.finish();
    node.name=kind+'/'+asset;
    if(!foreground) {
      const small=(modelSpec(asset)?.dimensions?.[1]??2)<1.3;
      node.userData.cutKind=fixture||small||kind==='detail'?'fixture':'lot';
      node.userData.staticScenery=true;
      if(entry.bridgeSupport) node.userData.bridgeSupport=entry.bridgeSupport;
      if(lightId) node.userData.lightId=lightId;
      node.traverse(o=>{o.userData.noPick=true;});
    } else {
      node.userData.cutKind='frame';
      sceneryLayer(node,2);
    }
    parent.add(node);
  }
  const k=createCityKit({city,seed,lod:0,scope});
  relief(k,bed,city,palette,seed);
  const back=k.finish();
  sceneryLayer(back,3);
  parent.add(back);
}

// 灯杆须立在阶端或路口所属的真实踏面上，退到通道净宽以外，避开门口和相邻灯池。
function waylights(bed,layout,roads,city,lights,plan) {
  const seen=layout.lots.map(l=>l.door?.threshold).filter(Boolean);
  for(const item of layout.framing??[]) if(isLamp(item)) seen.push(item.at);
  const stalls=(layout.framing??[]).filter(f=>f.kind?.startsWith('streetLife/'));
  const posts={yoimi:'lanternPole',blackwell:'gasLamp',mornhall:'minerLamp',kalmor:'minerLamp'};
  const roadIds=new Set(roads?.map(r=>r.connection?.id));
  for(const c of plan.links) {
    const main=roadIds.has(c.id);
    if(!c.steps&&!main&&c.kind!=='bridge') continue;
    const pts=stepsOf(c);
    if(pts.length<2) continue;
    const first=main?layout.surfaces.some(s=>s.id===c.from.surface):pts[0].y>pts.at(-1).y;
    const end=first?c.from:c.to,p=end.at,b=first?pts[1]:pts.at(-2);
    const s=layout.surfaces.find(surface=>surface.id===end.surface);
    if(!s) continue;
    const d=length(p,b);
    if(d<.02) continue;
    const dx=(b.x-p.x)/d,dz=(b.z-p.z)/d,side=stableCode(c.id)%2?1:-1;
    for(const offset of [side,-side]) {
      const r=(c.width*.5+.36)*offset;
      const q={x:p.x-dx*.6+dz*r,z:p.z-dz*.6-dx*r};
      if(!onSurface(s,q)) continue;
      q.y=surfaceY(s,q);
      if(Math.abs(q.y-p.y)>.45||seen.some(a=>length(q,a)<4.2&&Math.abs(a.y-q.y)<2.4)||
        stalls.some(f=>length(q,f.at)<.35+(modelSpec(f.asset)?.dimensions?.[0]??2)*.55&&Math.abs(f.at.y-q.y)<2.4)||
        layout.lots.some(l=>Math.abs(l.base.y-q.y)<3&&inRing(q,l.footprint))) continue;
      const id='street.streetLight.'+(posts[city]??'post'),spec=modelSpec(id);
      const yaw=Math.atan2(p.x-q.x,p.z-q.z);
      const lamp=bed.piece('fixture','waylight/'+c.id,k=>{
        if(use(k,id,{...q,yaw,lights:false})) return;
        k.box('iron',q.x,q.y+1.36,q.z,.12,2.8,.12);
        k.box('granite',q.x,q.y+.21,q.z,.38,.42,.38);
        k.add('lantern',{x:q.x,z:q.z,y:q.y+2.94});
      });
      lamp.userData.lightId=c.id+'/head';
      const emitter=spec?.lights?.[0],local=emitter?.point??emitter?.at??[0,2.95,0];
      const point=new T.Vector3().fromArray(local).applyAxisAngle(new T.Vector3(0,1,0),yaw).add(q);
      lights.push({id:c.id+'/head',kind:emitter?.kind??'cone',point,main,surface:s.id,drop:local[1],target:p});
      seen.push(q);
      break;
    }
  }
  const landmark=layout.framing?.find(f=>f.kind==='landmark');
  if(landmark) {
    const {at,yaw}=landmark;
    const point=new T.Vector3(at.x+Math.sin(yaw)*3,at.y+4.2,at.z+Math.cos(yaw)*3);
    lights.push({id:layout.id+'/accent',kind:'flood',point,target:{...at,y:at.y+1.4},drop:4.2});
  }
}

// 避免雪盖每四米重复同一丛蓝点。共用同一张雪图，迎风侧薄、背风侧积雪，
// 街上保留磨出的铁格和石砖；野坡以大块的积雪起伏为主。全程用世界坐标。
function driftCover(shader,street) {
  shader.fragmentShader=shader.fragmentShader
    .replace('float hdFrost=hdShared.w',`
      vec2 wind=mat2(.91,-.41,.41,.91)*hdWorld.xz;
      vec2 bank=wind*vec2(.046,.085)+.23*hdNoise
        +.15*sin(.22*wind.yx+.066*wind.xy);
      float drift=smoothstep(-.72,.81,hdNoise+.34*sin(wind.y*.52+hdNoise+wind.x*.09));
      float hdFrost=mix(${street?'.36,.80':'.34,.67'},drift)*hdShared.w`)
    .replace('texture2D(hdSnow,hdWorld.xz/4.).rgb',`
       mix(vec3(.51,.61,.74),texture2D(hdSnow,bank).rgb,.39+.3*drift)`);
}

// 整张地床只绘制一次。主岩层供给法线和 ORM，土壤与植被只借两张底色。
// 纹理与其它城市材质共用引用计数，释放材质时同步归还。
function earthMaterial(key,seed,layers) {
  const m=hd2dMaterial(key,{seed});
  m.transparent=false;m.opacity=1;m.alphaTest=0;m.depthWrite=true;m.side=T.FrontSide;
  if(!m.userData.hd2d||!layers) return m;
  const leases=layers.slice(1).map(kind=>acquireSurface(kind,{albedoOnly:true}));
  m.addEventListener('dispose',()=>{for(const lease of leases) lease?.release();});
  const uniforms={};
  for(const [i,lease] of leases.entries()) {
    const name='soilMap'+i;
    m[name]=lease?.maps.albedo??m.map;
    uniforms[name]={value:m[name]};
    uniforms['soilBase'+i]={value:new T.Color(lease?.spec.baseColor??0xffffff)};
  }
  const compile=m.onBeforeCompile,cache=m.customProgramCacheKey;
  m.normalScale.setScalar(.24);
  const frost=layers.includes('snowSlush');
  m.customProgramCacheKey=()=>cache.call(m)+'/earth-blend'+(frost?'/drift':'');
  m.onBeforeCompile=function(shader,renderer) {
    compile.call(this,shader,renderer);
    if(frost) driftCover(shader,false);
    Object.assign(shader.uniforms,uniforms);
    // DampFoot 作为墙脚时固定湿润，铺到干崖会在低粗糙度的三角尖上反射白光。
    shader.uniforms.hdWetLine={value:false};
    shader.vertexShader='attribute vec2 cover; varying vec2 soilCover;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsoilCover=cover;');
    shader.fragmentShader=`
      varying vec2 soilCover;
      uniform sampler2D soilMap0,soilMap1;
      uniform vec3 soilBase0,soilBase1;
    `+shader.fragmentShader.replace('vec3 p=hdWorld/hdTile;',`
      vec3 weathered=hdWorld;
      weathered.xz+=1.32*sin(hdWorld.zx*vec2(.137,.173)+hdWorld.y*.08)
                   +.36*cos(hdWorld.xz*.47+hdWorld.zx*.29);
      weathered.y+=.23*sin(hdWorld.x*.42+hdWorld.z*.34);
      vec3 p=weathered/hdTile;`)
      .replace('hdWeights=smoothstep(vec3(hdDominant-.2),vec3(hdDominant),hdA);',
        'hdWeights=pow(hdA,vec3(3.2));')
      .replace('vec3 hdDyeColor=hdTint;',`
        vec3 w=vec3(max(0.,1.-soilCover.x-soilCover.y),soilCover);
        vec3 detail=hdTex.rgb*w.x/max(hdBase,vec3(.001))
          +hdRead(soilMap0,hdTurn*1.18).rgb*w.y/max(soilBase0,vec3(.001))
          +hdRead(soilMap1,mat2(.65,-.48,.48,.65)).rgb*w.z/max(soilBase1,vec3(.001));
        hdTex.rgb=hdBase*mix(vec3(1.),clamp(detail,vec3(.21),vec3(2.1)),.87);
        vec3 hdDyeColor=hdTint;`)
      .replace('float hdStrength=hdDye;','float hdStrength=1.;')
      // 铺地的 11 m 水洼遮罩硬切在向阳平坡上会周期性出现黑划痕。
      // 石坡只在缓坡凹窝积潮，湿痕跟随冲沟和起伏，边界连续。
      .replace('step(1.-wetness*.45,texture2D(hdPuddle,hdWorld.xz/11.).r)',
        '.43*smoothstep(.81-wetness*.36,1.,texture2D(hdPuddle,hdWorld.xz/23.+.12*hdNoise).r)')
      .replace('float hdWall=(1.-smoothstep(.25,.75,hdA.y))*smoothstep(.65,1.55,hdHeight.x+hdHeight.y);',
        'float hdWall=0.;')
      .replace('roughnessFactor=mix(roughnessFactor,.88,hdFrost);',
        'roughnessFactor=max(mix(roughnessFactor,.88,hdFrost),mix(.76,.55,smoothstep(.52,.95,hdN.y)));');
  };
  return m;
}
// 有排水缝的木栈道只吸潮。整片积水遮罩会把木纹法线清零并将粗糙度硬切至 .24，
// 在斜对太阳的桥面留下大块白斑。雨天的整体湿润、积雪及木纹响应仍由原材质计算。
function streetMaterial(key,seed,frost) {
  const m=hd2dMaterial(key,{seed});
  if(!m.userData.hd2d||(!frost&&key!=='boardwalk')) return m;
  const compile=m.onBeforeCompile,cache=m.customProgramCacheKey;
  m.customProgramCacheKey=()=>cache.call(m)+(frost?'/street-snow':'')+(key==='boardwalk'?'/drained-deck':'');
  m.onBeforeCompile=function(shader,renderer) {
    compile.call(this,shader,renderer);
    if(frost) driftCover(shader,true);
    if(key!=='boardwalk') return;
    const shared=shader.uniforms.hdShared.value.clone();
    shared.z=0;
    shader.uniforms.hdShared={value:shared};
    shader.fragmentShader=shader.fragmentShader.replace('roughnessFactor=mix(roughnessFactor,.88,hdFrost);',
      'roughnessFactor=max(.52,mix(roughnessFactor,.88,hdFrost));');
  };
  return m;
}

export function terrainSkin(parent,ctx,{audit=false,lights=[],joins}={}) {
  const layout=ctx.districtLayout;
  if(!layout||ctx.room) return;
  const city=ctx.cultureCityId??ctx.cityId,lod=ctx.lod??1,seed=ctx.seed??stableCode(layout.id);
  const frost=(layout.terrain?.form??city)==='velk'||layout.terrain?.form==='L11';
  const low=Math.min(...layout.surfaces.flatMap(s=>s.outline.map(p=>surfaceY(s,p))))-2.4;
  const palette=cityPalette(city),k=createCityKit({city,lod,seed,scope:parent.id});
  const materials=new Map(),solids=new Map(),routes=new WeakSet(),root=new T.Group();
  root.name='terrain-skin/'+layout.id;parent.add(root);
  function mesh(positions,key,name,group,normals,layers) {
    if(!positions.length) return;
    if(normals) {
      const material=audit?new T.MeshBasicMaterial({name:key}):earthMaterial(key,seed,layers);
      return addSolid(root,positions,material,name,normals);
    }
    if(!materials.has(key)) materials.set(key,audit?new T.MeshBasicMaterial({name:key}):streetMaterial(key,seed,frost));
    // 桥段各有自己的剖切包围盒。水面保持独立排序，水密检查保留逐面来源。
    const material=materials.get(key);
    const stoneRoute=!audit&&key!=='boardwalk'&&name.startsWith('route/');
    if(group||audit||key==='water'||material.transparent) {
      const node=addSolid(group||root,positions,material,name);
      if(stoneRoute) softenRisers(node.geometry,0,positions.length/3);
      if(key==='water') sceneryLayer(root.children.at(-1),3);
      return;
    }
    if(stoneRoute) routes.add(positions);
    if(!solids.has(key)) solids.set(key,[]);
    solids.get(key).push(positions);
  }
  const plan=ctx.terrainPlan??terrainPlan(layout,ctx.roads,ctx.cityOverview,ctx.map);
  const bed=groundField(layout,plan,city,low,mesh);
  if(!audit) root.userData.groundAt=bed.at;
  // 让视以实体为边界，桥面、裙边和扶手共享桥组。基础构件仍交给城市 kit 合批。
  bed.deck=id=>{
    const node=new T.Group();
    node.name='bridge/'+id;node.userData.cutKind='bridge';root.add(node);
    return node;
  };
  bed.lod=lod;bed.culture=city;
  bed.kit=()=>createCityKit({city,lod,seed,scope:parent.id});
  bed.piece=(kind,id,draw)=>{
    if(audit) return;
    const kit=bed.kit();
    draw(kit);
    const node=kit.finish();
    node.name=id;node.userData.cutKind=kind;
    node.traverse(o=>{o.userData.noPick=true;});
    root.add(node);
    return node;
  };
  bed.walk=[];
  bed.routes=new Map(plan.links.map(c=>[c,routeRuns(bed,c,city)]));
  waterSheets(bed,mesh);
  gullies(bed,mesh);
  rockShelves(bed,mesh,seed);
  farBanks(root,ctx,bed,palette,seed,audit);
  const decks=new Map(),market=transferMarket(layout);
  // 双侧设铺的实街可能整圈 open，楼基只承托各自的宅地。沿实街轮廓埋入地床，
  // 保留真正架空的栈桥、下穿口和有井洞的台面。相邻面的共边判定沿用同一底深。
  const depths=new Map(layout.surfaces.map(s=>{
    let depth=shellDepth(s);
    if(bed.form&&!span(s)&&!s.holes?.length&&s.edge.every(e=>e.kind==='open')) {
      let buried=depth;
      for(const [i,a] of s.outline.entries()) {
        const b=s.outline[(i+1)%s.outline.length],n=Math.ceil(length(a,b)/.5);
        for(let j=0;j<n;j++) {
          const p=mid(a,b,j/n),y=surfaceY(s,p);
          if(hasLowerRoute(bed,p,y,.2,s)) return [s,depth];
          buried=Math.max(buried,y-bed.at(p)+.58);
        }
      }
      depth=buried;
    }
    return [s,depth];
  }));
  for(const s of layout.surfaces) {
    const data={top:[],side:[]},deck=span(s)&&bed.deck(s.id),edges=s.edge;
    const depth=depths.get(s);
    const base=p=>surfaceY(s,p)-depth;
    // 共边只有上下沿完全咬合时省略内部侧面。窄梯与宽台相接处仍须封住台缘。
    shell(s,base,data,undefined,i=>{
      const a=s.outline[i],b=s.outline[(i+1)%s.outline.length];
      const neighbor=layout.surfaces.find(n=>n!==s&&
        Math.abs(depth-depths.get(n))<1e-5&&n.outline.some((p,j)=>{
        const q=n.outline[(j+1)%n.outline.length];
        return n.edge[j]?.kind==='open'&&(length(a,p)+length(b,q)<1e-5||length(a,q)+length(b,p)<1e-5)&&
          [a,b].every(v=>Math.abs(surfaceY(s,v)-surfaceY(n,v))<1e-5);
      }));
      if(neighbor) joins?.push([s.id,neighbor.id]);
      return !!neighbor;
    });
    // 矿层只在断口出露。运输路、门厅和采坑底仍然铺板岩。
    const paving=s.material==='mornhallOreVein'?'mornhallFloorShale':materialKey(s.material,palette.paving);
    mesh(data.top,s===market?'boardwalk':paving,s.id,deck);
    mesh(data.side,deck?'darkWood':palette.foot,'skirt/'+s.id,deck);
    slopeApron(k,s,bed,mesh,seed);
    const flip=sign(s.outline)<0,ends=[],rim=deck?bed.kit():k;
    for(let i=0;i<s.outline.length;i++) {
      let a=s.outline[i],b=s.outline[(i+1)%s.outline.length];
      if(flip) [a,b]=[b,a];
      trimEdge(rim,s,edges[i],a,b,city,palette,base,i,bed,mesh,deck);
      if(deck) ends.push({a,b,open:edges[i]?.kind==='open',d:length(a,b)});
    }
    if(deck) {
      decks.set(s.id,{deck,rim});
      ends.sort((a,b)=>Number(b.open)-Number(a.open)||a.d-b.d);
      const start=ends[0],center=mid(start.a,start.b);
      const end=ends.slice(1).sort((a,b)=>length(mid(b.a,b.b),center)-length(mid(a.a,a.b),center))[0];
      // 竖井中间停靠层不一定是连接端点。按井心和停层标高认领站板，
      // 托石跟随该层显隐，独立包围盒不参与站板的让视判定。
      const station=s.kind==='catwalk'&&layout.connections.some(({from,to,machine})=>
        machine?.kind==='cage'&&length(from.at,to.at)<1e-5&&onSurface(s,from.at)&&
        machine.stops.some(y=>Math.abs(surfaceY(s,from.at)-y)<1e-5));
      for(const edge of [start,end]) {
        const [a,b]=[edge.a,edge.b].map(p=>({...p,y:surfaceY(s,p)}));
        const support=abutment(bed,s,a,b,city,s.kind==='boardwalk'||bed.forest,bed.form?rim:null);
        if(station&&support) support.userData.bridgeSupport=s.id;
      }
    }
  }
  // 路侧栏杆进入同高平台时也要退让。保留洞口，不能将桥下的街面算作出口。
  for(const s of layout.surfaces) {
    const rings=[s.outline,...s.holes??[]],points=rings.flat().map(p=>({...p,y:surfaceY(s,p)}));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(v2(s.outline),rings.slice(1).map(v2)))
      walkFace(bed,s,points[a],points[b],points[c]);
  }
  if(!audit) for(const s of layout.surfaces) kerbs(k,bed,s,depths.get(s),seed);
  for(const link of plan.links) connection(k,link,bed,palette,mesh,city);
  if(bed.form==='L13') quarryFaces(bed,mesh,seed);
  foundations(root,bed,palette,mesh,decks,audit);
  for(const {deck,rim} of decks.values()) deck.add(rim.finish());
  for(const [key,parts] of solids) {
    const positions=new Float32Array(parts.reduce((n,p)=>n+p.length,0));
    let offset=0;
    for(const p of parts) {positions.set(p,offset);offset+=p.length;}
    const node=addSolid(root,positions,materials.get(key),'terrain/'+key);
    offset=0;
    for(const p of parts) {
      if(routes.has(p)) softenRisers(node.geometry,offset/3,p.length/3);
      offset+=p.length;
    }
  }
  if(!audit) waylights(bed,layout,ctx.roads,city,lights,plan);
  root.add(k.finish());
  if(!audit) dressing(root,layout,city,lod,seed,bed,palette,parent.id);
  return root;
}

// 逐实体核对 Float32 实际送绘坐标。地台允许在敞开边相接，桥、路、屋基
// 则必须各自闭合。这样即使俯拍看不到底盖，少一面也无法通过核验。
export function checkShells(root,joins=[]) {
  const edges=new Map(),points=new Map(),links=new Map(),volumes=new Map();
  function component(id) {
    while(links.has(id)) id=links.get(id);
    return id;
  }
  for(const [a,b] of joins) {
    const u=component(a),v=component(b);
    if(u!==v) links.set(u,v);
  }
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  function vertex(p) {
    const key=p.x+','+p.y+','+p.z;
    if(!points.has(key)) points.set(key,points.size);
    return points.get(key);
  }
  root.traverse(node=>{
    if(!node.userData.terrainShell) return;
    const name=node.name,pos=node.geometry.attributes.position;
    const group=component(name.replace(/^skirt\//,'').replace(/^fascia\//,'route/').replace(/^earth-rim\//,'earth/'));
    for(let i=0;i<pos.count;i+=3) {
      a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2);
      const ids=[vertex(a),vertex(b),vertex(c)];
      const normal=b.sub(a).cross(c.sub(a)),area=normal.lengthSq();
      if(!Number.isFinite(area)||area<=0) throw Error('退化地表三角形 '+name+' #'+i/3);
      // 成对的边仍可能整壳翻面，累加有向体积再核对一次内外方向。
      volumes.set(group,(volumes.get(group)??0)+a.dot(normal));
      for(let j=0;j<3;j++) {
        const u=ids[j],v=ids[(j+1)%3],key=group+':'+Math.min(u,v)+'/'+Math.max(u,v);
        const edge=edges.get(key);
        if(!edge) edges.set(key,{name,from:u,paired:false});
        else if(edge.paired||edge.from===u) throw Error('重边或反向地表 '+name+' #'+i/3);
        else edge.paired=true;
      }
    }
  });
  for(const edge of edges.values()) if(!edge.paired) throw Error('未封闭地表 '+edge.name);
  for(const [id,v] of volumes) if(!(v>0&&Number.isFinite(v))) throw Error('反向或空地表 '+id);
}

// 正交相机下统一用 1/256 px 的光栅坐标做覆盖和深度插值。恰好落在
// 共享棱上的样本只用该棱两端按固定顺序求深度，避免两个平面的浮点
// 舍入差把背面推到前面。其余片元保留硬件深度，无偏移或容差。
function auditMaterial(side,size) {
  return new T.ShaderMaterial({
    side,depthFunc:T.LessEqualDepth,
    uniforms:{extent:{value:size*128}},
    vertexShader:`attribute vec3 code,second,third;
      uniform float extent;
      flat varying vec3 id,a,b,c;
      vec3 projectPoint(vec3 p) {
        vec4 q=projectionMatrix*modelViewMatrix*vec4(p,1.);
        return vec3(round(q.xy*extent),q.z*.5+.5);
      }
      void main() {
        id=code;
        a=projectPoint(position); b=projectPoint(second); c=projectPoint(third);
        gl_Position=vec4(a.xy/extent,a.z*2.-1.,1.);
      }`,
    fragmentShader:`uniform float extent;
      flat varying vec3 id,a,b,c;
      bool onEdge(vec3 u,vec3 v,vec2 p) {
        vec2 x=u.xy-p,y=v.xy-p;
        return x.x*y.y==x.y*y.x;
      }
      float edgeDepth(vec3 u,vec3 v,vec2 p) {
        if(u.x>v.x||(u.x==v.x&&u.y>v.y)){vec3 tmp=u;u=v;v=tmp;}
        vec2 d=v.xy-u.xy;
        float t=abs(d.x)>abs(d.y)?(p.x-u.x)/d.x:(p.y-u.y)/d.y;
        return mix(u.z,v.z,t);
      }
      void main() {
        vec2 p=gl_FragCoord.xy*256.-extent;
        gl_FragDepth=gl_FragCoord.z;
        if(onEdge(a,b,p)) gl_FragDepth=edgeDepth(a,b,p);
        else if(onEdge(b,c,p)) gl_FragDepth=edgeDepth(b,c,p);
        else if(onEdge(c,a,p)) gl_FragDepth=edgeDepth(c,a,p);
        gl_FragColor=vec4(${side===T.BackSide?'id':'vec3(0.)'},1.);
      }`
  });
}

// 先写背面的 24 位编号，正面后写黑色。仅等深时正面优先，两遍使用同一深度缓冲。
export function auditTerrain(layout,{renderer,roads=[],cityOverview,map,size=768,cityId,cultureCityId}={}) {
  const own=!renderer;
  renderer??=new T.WebGLRenderer({antialias:false});
  const before=renderer.getRenderTarget(),clear=renderer.autoClear;
  const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  const root=new T.Group(),scene=new T.Scene(),cam=new T.OrthographicCamera();
  const rt=new T.WebGLRenderTarget(size,size,{depthBuffer:true});
  const pixels=new Uint8Array(size*size*4),views=[],all=new Set();
  const back=auditMaterial(T.BackSide,size),front=auditMaterial(T.FrontSide,size);
  try {
    const joins=[];
    terrainSkin(root,{districtLayout:layout,roads,cityOverview,map,cityId,cultureCityId,lod:0},{audit:true,joins});
    renderer.setClearColor(0,0);
    let count=0;
    const ids=[];
    root.traverse(node=>{
      if(!node.userData.terrainShell) return;
      const g=node.geometry,n=g.attributes.position.count,colors=[];
      const pos=g.attributes.position.array,second=new Float32Array(pos.length),third=new Float32Array(pos.length);
      for(let i=0;i<n;i+=3) {
        const id=++count;
        if(id>0xffffff) throw Error('背面编号溢出 '+layout.id);
        ids[id]=node.name;
        for(let v=0;v<3;v++) {
          colors.push(id&255,(id>>8)&255,(id>>16)&255);
          const j=3*(i+(v+1)%3),k=3*(i+(v+2)%3);
          second.set(pos.subarray(j,j+3),3*(i+v));
          third.set(pos.subarray(k,k+3),3*(i+v));
        }
      }
      g.setAttribute('second',new T.BufferAttribute(second,3));
      g.setAttribute('third',new T.BufferAttribute(third,3));
      g.setAttribute('code',new T.Uint8BufferAttribute(colors,3,true));
      const face=new T.Mesh(g,front);
      face.renderOrder=1;
      scene.add(new T.Mesh(g,back),face);
    });
    if(!count) throw Error('无地表三角形 '+layout.id);
    const sphere=new T.Box3().setFromObject(scene).getBoundingSphere(new T.Sphere()),r=sphere.radius*1.03;
    Object.assign(cam,{left:-r,right:r,top:r,bottom:-r,near:.01,far:r*5});
    cam.updateProjectionMatrix();
    renderer.autoClear=true;
    renderer.setRenderTarget(rt);
    for(const angle of [0,90,180,270]) for(const elevation of [.44,.60]) {
      cam.position.setFromSphericalCoords(2*r,Math.PI/2-elevation,angle*Math.PI/180).add(sphere.center);
      cam.lookAt(sphere.center);
      renderer.render(scene,cam);
      renderer.readRenderTargetPixels(rt,0,0,size,size,pixels);
      const hits=new Set();
      let visible=0,coverage=0;
      for(let i=0;i<pixels.length;i+=4) {
        if(pixels[i+3]) coverage++;
        const id=pixels[i]+256*pixels[i+1]+65536*pixels[i+2];
        if(id) {hits.add(id);all.add(id);visible++;}
      }
      if(!coverage) throw Error('离屏地形未写入像素 '+layout.id+' @ '+angle);
      views.push({angle,elevation,coverage,backfaces:hits.size,pixels:visible,surfaces:[...new Set([...hits].map(id=>ids[id]))]});
    }
    checkShells(root,joins);
    return {district:layout.id,triangles:count,views,backfaces:all.size};
  } finally {
    renderer.autoClear=clear;renderer.setClearColor(color,alpha);renderer.setRenderTarget(before);
    rt.dispose();back.dispose();front.dispose();releaseSkin(root);disposeCityKit(root);
    if(own) {renderer.dispose();renderer.forceContextLoss();}
  }
}
