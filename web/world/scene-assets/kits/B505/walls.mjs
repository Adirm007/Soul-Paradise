// 墙线先在整数化平面求交，交点各保留半格。其余段在两拼口之间分成可复用长度。
// 这里只转换用户给出的墙线和空区，不生成游戏出口或碰撞。
import {group,rng} from './geom.mjs';
import {bay,wallProfile} from './wall.mjs';
import {junction,exposedEnd,portsByKind,unit,headingYaw,headings} from './junctions.mjs';
const {abs,max,min,PI}=Math;
const step=1e5,round=x=>Math.round(x*step)/step;
const tag=([x,z])=>round(x)+','+round(z);
const fmt=a=>a.map(round);
const levelCheck=k=>{if(!wallProfile.cut.includes(k))throw Error('层级 '+k);return k};
export function lengths(length){
  if(!Number.isFinite(length)||length<.25)throw RangeError('墙身至少 0.25 格');
  let rem=round(length);
  const out=[];
  while(rem>2.000001){
    const n=rem<2.25?1:2;out.push(n);rem=round(rem-n);
  }
  if(rem===1.5)out.push(1,.5);else out.push(rem);
  return out;
}
export function wallRun(length,{openA=false,openB=false,variant=1,cut='full'}={}){
  const segments=lengths(length),root=group('run.'+length,{
    W:{p:[-length/2,0,0],n:[-1,0,0]},E:{p:[length/2,0,0],n:[1,0,0]}
  },{segments,length});
  let pos=-length/2;
  segments.forEach((l,i)=>{
    const g=bay(l,{crown:true,variant:variant+i,openA:openA||i>0,openB:openB||i+1<segments.length});
    g.position.x=pos+l/2;pos+=l;
    root.add(g);
  });
  const nodes=[...root.children];
  root.setCut=k=>{
    root.userData.cut=levelCheck(k);
    nodes.forEach(n=>n.setCut(k));
    return root;
  };
  return root.setCut(cut);
}
export const rectangle=(w=9,d=7,x=0,z=0)=>{
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
  return [[a,c,b,c],[a,e,b,e],[a,c,a,e],[b,c,b,e]];
};
export function openedLine(start,stop,offset=0,half=.67){
  if(!(start<offset-half&&offset+half<stop&&half>0))throw RangeError('开口必须在墙段内');
  return [[start,round(offset-half)],[round(offset+half),stop]];
}
export function floorPlan(lines){
  if(!Array.isArray(lines)||!lines.length)throw RangeError('没有墙线');
  const nodes=new Map(),edges=[];
  const assign=(p,d)=>{
    const k=tag(p);
    if(!nodes.has(k))nodes.set(k,{key:k,p,dirs:[]});
    const item=nodes.get(k);
    if(item.dirs.includes(d))throw Error('重复占用 '+k+' '+d);
    item.dirs.push(d);
    return item;
  };
  const rows=lines.map((line,i)=>{
    if(line.length!==4||!line.every(Number.isFinite))throw TypeError('墙线 '+i);
    const [x,z,u,v]=fmt(line);
    if((x===u)===(z===v))throw RangeError('需非零的轴向段 '+i);
    const along=z===v;
    const a=along?min(x,u):min(z,v),b=along?max(x,u):max(z,v);
    return {i,along,a,b,k:along?z:x,breaks:new Set([a,b])};
  });
  for(let i=0;i<rows.length;i++)for(const q of rows.slice(i+1)){
    const p=rows[i];
    if(p.along===q.along){
      if(p.k===q.k&&max(p.a,q.a)<min(p.b,q.b))throw Error('重叠墙线 '+i+' '+q.i);
    }else if(q.k>=p.a&&q.k<=p.b&&p.k>=q.a&&p.k<=q.b){
      p.breaks.add(q.k);q.breaks.add(p.k);
    }
  }
  for(const row of rows){
    const items=[...row.breaks].sort((a,b)=>a-b);
    const point=t=>row.along?[t,row.k]:[row.k,t];
    for(let j=1;j<items.length;j++){
      const a=point(items[j-1]),b=point(items[j]);
      const d0=row.along?'E':'S',d1=row.along?'W':'N';
      const start=assign(a,d0),end=assign(b,d1);
      const length=round(items[j]-items[j-1]);
      if(length<1||(length>1&&length<1.25))throw RangeError('两转接中心至少相距 1 格，余量须为 0 或至少 0.25 格');
      edges.push({a,b,length,key:start.key+' → '+end.key,from:start.key,to:end.key,d0,d1,line:row.i});
    }
  }
  return {nodes:[...nodes.values()],edges};
}
function jointOrientation(dirs,outer){
  const n=dirs.length;
  const kind=n===4?4:n===3?3:n===1?5:dirs.includes('E')&&dirs.includes('W')||dirs.includes('N')&&dirs.includes('S')?0:outer?2:1;
  const ports=kind?portsByKind[kind-1]:['E','W'];
  const rot=headings.findIndex((_,i)=>ports.every(p=>dirs.includes(headings[(headings.indexOf(p)+i)%4])));
  if(rot<0)throw Error('转接口方向不成立 '+dirs);
  return {kind,rot};
}
export function wallNetwork(lines,{seed=505,outer=[],cut='full'}={}){
  const plan=floorPlan(lines);
  const root=group('wallNetwork',{}, {lines,plan,seed});
  const R=rng(seed),variant=()=>Math.floor(R()*100);
  const parts=new Map(),joins=[];
  const exteriors=new Set(outer.map(tag));
  function component(id,g,x,z,turn){
    g.position.set(x,0,z);g.rotation.y=-turn*PI/2;g.userData.id=id;
    // 直角旋转矩阵取精确的 0、±1。两侧射线恰落在同一条拼口边时也应重合。
    // 内部站点固定，外层墙组仍可正常移动、旋转。
    g.updateMatrix();
    for(const i of [0,2,8,10])g.matrix.elements[i]=Math.round(g.matrix.elements[i]);
    g.matrixAutoUpdate=false;
    parts.set(id,g);root.add(g);return g;
  }
  for(const j of plan.nodes){
    const {kind,rot}=jointOrientation(j.dirs,exteriors.has(j.key));
    const el=kind?junction(kind,{open:true,variant:variant()}):bay(1,{openA:true,openB:true,crown:true,variant:variant()});
    component(j.key,el,...j.p,rot);
    j.kind=kind;j.rot=rot;
  }
  function register(key,worldDir,other){
    const part=parts.get(key);
    const r=Math.round(-part.rotation.y/(PI/2));
    const local=headings[(headings.indexOf(worldDir)+4-r)%4];
    const show=exposedEnd(part,local,(part.userData.length??1)/2);
    joins.push(()=>show(part.userData.cut,parts.get(other).userData.cut));
  }
  for(const e of plan.edges){
    if(e.length>1){
      const center=e.a.map((v,i)=>(v+e.b[i])/2);
      const run=wallRun(round(e.length-1),{variant:variant(),openA:true,openB:true});
      component(e.key,run,...center,e.d0==='E'?0:1);
      register(e.from,e.d0,e.key);register(e.key,e.d1,e.from);
      register(e.to,e.d1,e.key);register(e.key,e.d0,e.to);
    }else{
      register(e.from,e.d0,e.to);register(e.to,e.d1,e.from);
    }
  }
  root.parts=parts;
  root.setCut=level=>{
    const changes=[...parts].map(([id,g])=>[g,levelCheck(typeof level==='function'?level(id,g):level)]);
    changes.forEach(([g,k])=>g.setCut(k));joins.forEach(apply=>apply());return root;
  };
  root.nearSide=(azimuth,level='base')=>{
    const sx=Math.sin(azimuth),sz=Math.cos(azimuth);
    const ranks=new Map();
    for(const e of plan.edges){
      const normal=e.d0==='E'?sz:sx;
      const mid=e.d0==='E'?e.a[1]:e.a[0];
      const state=normal*mid>.04?level:'full';
      ranks.set(e.key,state);
      for(const id of [e.from,e.to])if(state==='full'||!ranks.has(id))ranks.set(id,state);
    }
    return root.setCut(key=>ranks.get(key));
  };
  return root.setCut(cut);
}
