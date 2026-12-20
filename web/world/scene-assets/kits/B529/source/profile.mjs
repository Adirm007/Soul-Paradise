import {types} from '../surface.mjs';
import {add,turn} from './mesh.mjs';
export const D=.16,EXT=.20,TOE=.18,SILL=.90,HEAD=2.2,H=2.7,CAP=.18,GAP=1.34,JAMB=.33;
export const sign={W:[-1,0,0],E:[1,0,0],S:[0,0,1],N:[0,0,-1]};
export const names={
  A:['一格实墙','双格长墙','半格补段','墙顶压条'],
  B:['内拐段','外拐段','丁字接墙','十字接墙','自由端封面'],
  C:['门左墙肢','门右墙肢','门上残墙','窗下墙裙','窗顶墙带'],
  D:['露芯断墙','坍塌低段','剥面墙段','拆修封口']
};
export const profile=Object.freeze({halfCore:D,halfFace:EXT,toe:TOE,sill:SILL,head:HEAD,
  height:H,coping:CAP,opening:GAP,jamb:JAMB,increment:.5,lift:.36});
export const catalog=Object.entries(types).flatMap(([kind,mat])=>Object.entries(names)
  .flatMap(([family,labels])=>labels.map((name,i)=>({
    node:'WAL_'+kind+family+'_'+(i+1),ticket:'WAL-'+kind+family,kind,family,index:i+1,
    name:mat.label+'·'+name
  }))));
const table=new Map(catalog.map(c=>[c.node,c]));
export const nodeOf=(type,part)=>'WAL_'+type+part[0]+'_'+part[1];
export const axisFor=(mask,extent=EXT)=>{
  const center=(a,b)=>((mask.includes(a)?.5:extent)-(mask.includes(b)?.5:extent))*.5;
  return [-center('E','W'),0,-center('S','N')];
};
export function describe(node,options={}){
  const entry=table.get(node);
  if(!entry)throw RangeError('未知部件 '+node);
  const {kind,family,index:n}=entry,key=family+n;
  const mask=({B1:'ES',B2:'WN',B3:'WEN',B4:'WENS',B5:'W',D1:'W'})[key]||'WE';
  const junction=family==='B'&&n<5;
  const base=key==='A4'?1:({A1:1,A2:2,A3:.5,B5:.5,C1:JAMB,C2:JAMB,C3:GAP,C4:GAP,C5:GAP,D1:1.5,D2:2,D3:1.5,D4:2})[key];
  const w=options.length??base;
  if(options.length!==undefined&&family!=='A')throw RangeError('仅 A 段可裁');
  if(!junction&&(!Number.isFinite(w)||w<.125||w>32))throw RangeError('段长限 0.125 至 32 格');
  const axis=junction?axisFor(mask):[0,0,0];
  const bridge=key==='C3'||key==='C5',coping=key==='A4',skirt=key==='C4';
  const ruined=family==='D'&&n<=2&&options.damaged!==false;
  const height=coping?CAP:bridge?H-HEAD:skirt||ruined&&n===2?SILL:H;
  const cap=!!options.cap&&!coping&&!skirt&&!ruined;
  const sockets=(key==='D1'?'WE':mask).split('').map(side=>{
    const dir=sign[side],len=junction?.5:w/2;
    return {side,at:add(axis,dir.map(x=>x*len)),normal:dir,low:0,high:ruined&&key==='D1'&&side==='E'?SILL:height+(cap?CAP:0)};
  });
  const at=options.at??[0,0,0],rotation=options.turn??0;
  if(!Number.isInteger(rotation)||rotation<0||rotation>3)throw RangeError('turn 取 0..3');
  if(!Array.isArray(at)||at.length!==3||!at.every(Number.isFinite))throw TypeError('at 为 [x,y,z]');
  if(options.seed!==undefined&&!Number.isSafeInteger(options.seed))throw TypeError('seed 应为整数');
  const origin=options.pivot==='axis'?add(at,turn(axis.map(x=>-x),rotation)):at;
  const ports=sockets.map(p=>({...p,point:add(origin,turn(p.at,rotation)),out:turn(p.normal,rotation)}));
  return {...entry,mat:types[kind],key,mask,junction,axis,w,height,bridge,coping,skirt,ruined,
    cap,ports,origin,rotation,contacts:{},options};
}
export const close=(a,b)=>Math.abs(a-b)<1e-6;
export function match(parts){
  // 仅删去同一截面上两边都占有的高度区间。门肢仍露出洞内侧面。
  const seams=[];
  for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
    const a=parts[i],b=parts[j];
    for(const p of a.ports)for(const q of b.ports){
      if(![0,2].every(k=>close(p.point[k],q.point[k])&&p.out[k]===-q.out[k]))continue;
      const low=Math.max(p.point[1]+p.low,q.point[1]+q.low);
      const high=Math.min(p.point[1]+p.high,q.point[1]+q.high);
      if(high-low<1e-6)continue;
      for(const [obj,port] of [[a,p],[b,q]]){
        const list=obj.contacts[port.side]??=[];
        const range=[low-port.point[1],high-port.point[1]];
        if(list.some(([l,r])=>Math.min(range[1],r)-Math.max(range[0],l)>1e-6))
          throw Error('拼口重复 '+obj.node+' '+port.side);
        list.push(range);
      }
      seams.push({a:i,b:j,side:p.side,mate:q.side,low,high,point:[p.point[0],p.point[2]]});
    }
  }
  return seams;
}
export function uncovered(part,side,b,t){
  let spans=[[b,t]];
  for(const [lo,hi] of part.contacts[side]??[])
    spans=spans.flatMap(([u,v])=>[[u,Math.min(lo,v)],[Math.max(hi,u),v]])
      .filter(([u,v])=>v>u+1e-6);
  return spans;
}
