import {add,turn} from './mesh.mjs';
import {nodeOf,HEAD,GAP,JAMB} from './profile.mjs';
import {types} from '../surface.mjs';
export const placePlan=(list,origin=[0,0,0],k=0,zone)=>list.map(p=>({
  ...p,at:add(origin,turn(p.at??[0,0,0],k)),turn:((p.turn??0)+k)%4,...(zone?{zone}:{})
}));
const part=(type,key,x,z=0,y=0,extras={})=>({node:nodeOf(type,key),at:[x,y,z],...extras});
export function bayPlan(kind='02',window=false){
  const off=(JAMB+GAP)/2;
  const plan=[part(kind,'C1',-off),part(kind,'C2',off),part(kind,window?'C5':'C3',0,0,HEAD)];
  if(window)plan.push(part(kind,'C4',0));
  return plan;
}
// 开口中心是已验证的局部横向偏移，门肢只占各自的 0.33 格，相邻两洞共享 0.66 格实墙。
export function linePlan(kind='02',length=7,{doors=[],windows=[],split=false}={}){
  if(!types[kind]||!Number.isFinite(length)||length<.125||length>32)throw RangeError('墙段规格');
  const openings=[...doors.map(x=>[x,false]),...windows.map(x=>[x,true])].sort((a,b)=>a[0]-b[0]);
  const chunks=[],radius=GAP/2+JAMB;
  let cursor=-length/2;
  function wall(end){
    if(end-cursor<-.000001)throw RangeError('洞口重叠或越界');
    if(end-cursor<.000001)return;
    if(end-cursor<.125)throw RangeError('余墙不足 0.125 格');
    for(let i=0;cursor<end-1e-6;i++){
      const available=end-cursor;
      const target=split?[1,2,.5,2,1,.5][i%6]:available;
      const n=available-target<.125?available:target;
      const role=n<.75?'A3':n<=1.25?'A1':'A2';
      chunks.push(part(kind,role,cursor+n/2,0,0,{length:n}));
      cursor+=n;
    }
  }
  for(const [x,win] of openings){
    if(!Number.isFinite(x))throw RangeError('洞位');
    wall(x-radius);
    chunks.push(...placePlan(bayPlan(kind,win),[x,0,0]));
    cursor=x+radius;
  }
  wall(length/2);
  return chunks;
}
const ids=['north','east','south','west'];
export function roomPlan(kind='02',spec={}){
  const p=[];
  for(const [idx,zone] of ids.entries()){
    const options=spec[zone]??{};
    const side=options.kind??kind;
    const length=idx%2?6:8;
    const origin=turn([0,0,idx%2?-4.5:-3.5],idx);
    p.push(...placePlan(linePlan(side,length,options),origin,idx,zone));
  }
  // 四角由单枚 L 形件闭合。根定位在轴交点，两向各占半格。
  const corners=[[-4.5,-3.5,'B1',0],[4.5,-3.5,'B2',3],[4.5,3.5,'B2',0],[-4.5,3.5,'B1',3]];
  for(const [idx,[x,z,key,rot]] of corners.entries()){
    const side=spec[ids[idx]]?.kind??kind;
    p.push(part(side,key,x,z,0,{turn:rot,zone:'corner'+idx,pivot:'axis'}));
  }
  return p;
}
export function roomCut(az,near=1,far=4){
  const levels={};
  for(let i=0;i<4;i++)levels[ids[i]]=Math.cos(az+i*Math.PI/2)>.02?far:near;
  for(let i=0;i<4;i++)levels['corner'+i]=Math.min(levels[ids[i]],levels[ids[(i+3)%4]]);
  return levels;
}
// 供转角验图使用。每一方向都有实际接件，含凹角、外凸、丁字与十字交汇。
export function networkPlan(kind='02',mirror=false){
  const p=[];
  function joint(x,z,key,k){
    p.push(part(kind,key,x,z,0,{turn:k,pivot:'axis'}));
  }
  function link(x,z,key,rot=0){p.push(part(kind,key,x,z,0,{turn:rot}));}
  joint(-2,-2,'B1',0);joint(0,-2,'B3',2);joint(2,-2,'B2',3);
  joint(-2,0,'B3',1);joint(0,0,'B4',0);joint(2,0,'B1',2);
  joint(-2,2,'B2',1);joint(0,2,'B3',0);
  for(const z of [-2,0])for(const x of [-1,1])link(x,z,'A1');
  link(-1,2,'A1');
  for(const x of [-2,0])for(const z of [-1,1])link(x,z,'A1',1);
  link(2,-1,'A1',1);
  link(1,2,'A1');link(1.75,2,'B5');
  return mirror?placePlan(p,[0,0,0],2):p;
}
