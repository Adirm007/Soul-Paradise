// B529 · 独立 Three.js 环境部件。传入项目已有的 THREE，不复制运行库。
import {Mason,setCut as markCut,disposeGeometry,frame,rect} from './source/mesh.mjs';
import {D,TOE,SILL,H,CAP,describe,match,nodeOf,profile,catalog,close} from './source/profile.mjs';
import {solid} from './source/wall.mjs';
import {opening,intrados} from './source/openings.mjs';
import {broken} from './source/damage.mjs';
import {rolling} from './source/blocks.mjs';
export {types,loadMasonry,stoneMaterial,disposeMasonry} from './surface.mjs';
export {catalog,profile,describe,intrados,nodeOf,disposeGeometry};

function make(o,c,k){
  o.bind(c.origin,c.rotation);
  if(c.family==='C')opening(o,c,k);
  else if(c.family==='D')broken(o,c,k);
  else solid(o,c,k);
}
const groupKey=c=>String(c.options.zone??'wall');
// 采用拼装表中的稳定次序或逐件明示的种子。改变位置或朝向不改变石块本身。
function chooseSeed(c,seed){
  return rolling(c.options.seed??(c.ordinal===0?seed:rolling(seed,c.ordinal)),
    +c.kind*113+c.index*17+c.family.charCodeAt(0));
}
// 局部消隐时，仅封住邻段未遮盖的截口。两边同高时连同这张切面一起隐藏。
function cover(T,m,root,c,p,other,from,to){
  const o=new Mason(T,true);
  const n=p.out,u=[n[2],0,-n[0]],f=frame([p.point[0],0,p.point[2]],u,[0,1,0]);
  const y=p.point[1];
  for(const [top,band] of [[y+TOE,1],[y+SILL,2],[y+H,3],[y+H+CAP,4]]){
    const b=Math.max(from,y+[0,TOE,SILL,H][band-1]),t=Math.min(top,to);
    if(t-b<1e-6)continue;
    o.band(band);
    const w=band===4?.198:band===1?.189:D;
    const rows=Math.max(1,Math.round((t-b)/.255));
    for(let j=0;j<rows;j++){
      const a=b+(t-b)*j/rows,d=b+(t-b)*(j+1)/rows;
      o.patch(f,rect(-w,a,w,d),c.mat.heart,j%2?.82:.94,j*19);
    }
  }
  const end=o.finish(m,'截面');
  end.userData.between=[groupKey(c),groupKey(other)];
  root.add(end);
}
export function setCut(g,level=4){
  if(!g.userData.zones)return markCut(g,level);
  const cuts={};
  for(const key of g.userData.zones){
    const v=typeof level==='number'?level:level[key]??4;
    if(!Number.isInteger(v)||v<0||v>4)throw RangeError('cut 应为 0 至 4 的整数');
    cuts[key]=v;
  }
  for(const group of g.children){
    const boundary=group.userData.between;
    if(boundary){
      const [a,b]=boundary;
      for(const m of group.children){
        const band=+m.userData.stratum;
        m.visible=cuts[a]>=band&&cuts[b]<band;
      }
    }else markCut(group,cuts[group.userData.zone]);
  }
  g.userData.cut=cuts;
  return g;
}
// 接口和灰床仍按件对齐。同向相邻的 A 段共排一遍面石，整块砖可跨越原来的分段线。
function bondCoats(parts,seams){
  const next=new Map(),previous=new Set();
  for(const seam of seams){
    const [i,j]=seam.side==='E'?[seam.a,seam.b]:[seam.b,seam.a];
    const a=parts[i],b=parts[j];
    if(a.family!=='A'||b.family!=='A'||a.coping||b.coping||a.kind!==b.kind||
      a.rotation!==b.rotation||groupKey(a)!==groupKey(b)||!close(a.origin[1],b.origin[1]))continue;
    next.set(i,j);previous.add(j);
  }
  for(const start of next.keys())if(!previous.has(start)){
    let i=start,more=0;
    while(next.has(i)){
      i=next.get(i);
      parts[i].coat={skip:true};more+=parts[i].w;
    }
    parts[start].coat={more};
  }
}
function mountCaps(parts){
  const mounted=[];
  for(const [j,b] of parts.entries())if(b.coping){
    for(const [i,a] of parts.entries()){
      if(a.family!=='A'||a.coping||a.rotation%2!==b.rotation%2||!close(a.w,b.w)||
        ![0,2].every(d=>close(a.origin[d],b.origin[d]))||!close(a.origin[1]+H,b.origin[1]))continue;
      if(groupKey(a)!==groupKey(b)||a.cap||a.covered)throw RangeError('压顶应与承托墙同区且仅铺一次');
      a.covered=true;b.options.mounted=true;mounted.push([i,j]);
    }
  }
  return mounted;
}
// 独立件本地原点为支撑面中心。拼装表中也可用 pivot:'axis' 直接定位转接轴心。
export function assemble(T,m,plan,{seed=529,far=false,cap=false,cut=4,name='B529',flat=false,damaged=true,bond=true}={}){
  if(!Number.isSafeInteger(seed))throw TypeError('seed 应为整数');
  if(!m?.isMaterial||!Array.isArray(plan)||!plan.length)throw TypeError('请传入材质及非空拼装表');
  const parts=plan.map((p,ordinal)=>({...describe(p.node,{cap,flat,damaged,...p}),ordinal}));
  const seams=match(parts),out=new T.Group(),groups=new Map();
  if(bond)bondCoats(parts,seams);
  const mounted=mountCaps(parts);
  out.name=name;
  for(const c of parts){
    const key=groupKey(c);
    if(!groups.has(key))groups.set(key,new Mason(T,far));
    make(groups.get(key),c,chooseSeed(c,seed));
  }
  for(const [key,group] of groups){
    const sub=group.finish(m,name+'/'+key);
    sub.userData.zone=key;
    out.add(sub);
  }
  for(const seam of seams){
    const {a,b,side,mate,low,high}=seam;
    if(groupKey(parts[a])===groupKey(parts[b]))continue;
    for(const [i,j,d] of [[a,b,side],[b,a,mate]]){
      const c=parts[i],p=c.ports.find(port=>port.side===d);
      cover(T,m,out,c,p,parts[j],low,high);
    }
  }
  Object.assign(out.userData,{zones:[...groups.keys()],seed,far,seams,mounted,parts:parts.map(c=>({
    node:c.node,name:c.name,ports:c.ports,at:c.origin,turn:c.rotation,axis:c.axis,zone:groupKey(c),
    seed:chooseSeed(c,seed),length:c.w??null,cap:c.cap
  }))});
  return setCut(out,cut);
}
export function createPart(T,m,node,options={}){
  return assemble(T,m,[{node,...options}],{...options,name:node});
}
const factory=node=>(T,m,options)=>createPart(T,m,node,options);
export const WAL_02A_1=factory('WAL_02A_1');
export const WAL_02A_2=factory('WAL_02A_2');
export const WAL_02A_3=factory('WAL_02A_3');
export const WAL_02A_4=factory('WAL_02A_4');
export const WAL_02B_1=factory('WAL_02B_1');
export const WAL_02B_2=factory('WAL_02B_2');
export const WAL_02B_3=factory('WAL_02B_3');
export const WAL_02B_4=factory('WAL_02B_4');
export const WAL_02B_5=factory('WAL_02B_5');
export const WAL_02C_1=factory('WAL_02C_1');
export const WAL_02C_2=factory('WAL_02C_2');
export const WAL_02C_3=factory('WAL_02C_3');
export const WAL_02C_4=factory('WAL_02C_4');
export const WAL_02C_5=factory('WAL_02C_5');
export const WAL_02D_1=factory('WAL_02D_1');
export const WAL_02D_2=factory('WAL_02D_2');
export const WAL_02D_3=factory('WAL_02D_3');
export const WAL_02D_4=factory('WAL_02D_4');
export const WAL_05A_1=factory('WAL_05A_1');
export const WAL_05A_2=factory('WAL_05A_2');
export const WAL_05A_3=factory('WAL_05A_3');
export const WAL_05A_4=factory('WAL_05A_4');
export const WAL_05B_1=factory('WAL_05B_1');
export const WAL_05B_2=factory('WAL_05B_2');
export const WAL_05B_3=factory('WAL_05B_3');
export const WAL_05B_4=factory('WAL_05B_4');
export const WAL_05B_5=factory('WAL_05B_5');
export const WAL_05C_1=factory('WAL_05C_1');
export const WAL_05C_2=factory('WAL_05C_2');
export const WAL_05C_3=factory('WAL_05C_3');
export const WAL_05C_4=factory('WAL_05C_4');
export const WAL_05C_5=factory('WAL_05C_5');
export const WAL_05D_1=factory('WAL_05D_1');
export const WAL_05D_2=factory('WAL_05D_2');
export const WAL_05D_3=factory('WAL_05D_3');
export const WAL_05D_4=factory('WAL_05D_4');
export const WAL_06A_1=factory('WAL_06A_1');
export const WAL_06A_2=factory('WAL_06A_2');
export const WAL_06A_3=factory('WAL_06A_3');
export const WAL_06A_4=factory('WAL_06A_4');
export const WAL_06B_1=factory('WAL_06B_1');
export const WAL_06B_2=factory('WAL_06B_2');
export const WAL_06B_3=factory('WAL_06B_3');
export const WAL_06B_4=factory('WAL_06B_4');
export const WAL_06B_5=factory('WAL_06B_5');
export const WAL_06C_1=factory('WAL_06C_1');
export const WAL_06C_2=factory('WAL_06C_2');
export const WAL_06C_3=factory('WAL_06C_3');
export const WAL_06C_4=factory('WAL_06C_4');
export const WAL_06C_5=factory('WAL_06C_5');
export const WAL_06D_1=factory('WAL_06D_1');
export const WAL_06D_2=factory('WAL_06D_2');
export const WAL_06D_3=factory('WAL_06D_3');
export const WAL_06D_4=factory('WAL_06D_4');

// 用于可固定的远景或多次复用同一状态。仅合并当前可见的层，原装配仍可调高度。
export function freezeVisible(T,g){
  let material=null;
  const arrays={position:[],normal:[],uv:[],color:[]},idx=[];
  g.updateWorldMatrix(true,true);
  const inv=g.matrixWorld.clone().invert();
  g.traverseVisible(o=>{
    if(!o.isMesh)return;
    if(material&&material!==o.material)throw TypeError('合批要求共用同一材质');
    material=o.material;
    const k=arrays.position.length/3;
    const part=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    for(const key of Object.keys(arrays))
      for(const num of part.attributes[key].array)arrays[key].push(num);
    for(const i of part.index.array)idx.push(k+i);
    part.dispose();
  });
  if(!material)throw Error('没有可合批的可见墙面');
  const geometry=new T.BufferGeometry();
  for(const [key,arr] of Object.entries(arrays))geometry.setAttribute(key,new T.Float32BufferAttribute(arr,key==='uv'?2:3));
  geometry.setIndex(idx);geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,material);
  mesh.name=g.name+'/固定';mesh.castShadow=true;mesh.receiveShadow=true;
  return mesh;
}
export {linePlan,roomPlan,bayPlan,networkPlan,placePlan,roomCut} from './source/layout.mjs';
