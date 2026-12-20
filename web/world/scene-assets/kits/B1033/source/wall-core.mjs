// 墙轴沿 +X，地面中心为零，正面 +Z。楼层压条在 y=2.56 独立装卸。
import * as T from '/three.module.js';
import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import * as market from '../../B505/assets.mjs';
export const step=.5,top=2.56,cap=2.76,gate=1.34,jamb=.33,head=2.20,foot=.18;
export const table={
 '01':{title:'半木构灰墙',sill:.953,thickness:.22,reach:.232,material:'plaster'},
 '03':{title:'横木墙',sill:.94,thickness:.306,reach:.20,material:'walk'},
 '04':{title:'竖板仓墙',sill:.94,thickness:.174,reach:.206,material:'ash'},
 '07':{title:'荒原土堡墙',sill:.94,thickness:.52,reach:.322,material:'sand'}
};
export function wallProfile(k){return {...table[k],key:k,foot,top,cap,step,head,gate,jamb}}
export const keyOf=(k,s,i)=>'WAL_'+k+s+'_'+i;
export const section=(k,code,len,build,o={})=>{
 const {variant=0,openA=false,openB=false,crown=false}=o;
 if(!(len>=.24&&len<=2.00001))throw RangeError('墙段长度应在 0.24 至 2 间');
 const id=code,cacheKey=[len,variant,openA,openB,crown,o.restored??false];
 return cached(id,cacheKey,g=>{
  const p=wallProfile(k);
  const layers=['base','middle','frame','head'].map((v,j)=>new Shop(202+variant*41+j*119));
  Object.assign(g.userData,{length:len,profile:p,variant,openA,openB,crown});
  build(g,layers,p);
  for(const [i,b] of layers.entries()){
   if(!b.idx.length)continue;
   // 相邻端口不留重合的封面。裸露的侧切面由单件或切层盖板负责。
   const mesh=b.finish(g,['base','middle','frame','head'][i]);
   mesh.userData.band=i;
   openEnds(mesh,len,openA,openB);
  }
  const h=g.userData.portY??0;
  mount(g,'left',[-len/2,h,0],[-1,0,0]);mount(g,'right',[len/2,h,0],X);
  mount(g,'face',[0,h,p.thickness/2],Z);
 });
};
export function openEnds(mesh,len,a,b){
 if(!(a||b))return;
 const g=mesh.geometry,ix=g.index,p=g.attributes.position,keep=[];
 for(let j=0;j<ix.count;j+=3){
  const tri=[ix.getX(j),ix.getX(j+1),ix.getX(j+2)];
  if((a&&tri.every(i=>Math.abs(p.getX(i)+len/2)<1e-6))||(b&&tri.every(i=>Math.abs(p.getX(i)-len/2)<1e-6)))continue;
  keep.push(...tri);
 }
 g.setIndex(keep);
}
// 前置 WAL-01A 的横剖保留了抹刀纹、侧托和分层截面。
export function frame01(len,o={}){
 const g=market.bay(len,{variant:o.variant??1,crown:o.crown??false,openA:o.openA,openB:o.openB});
 g.userData.profile=wallProfile('01');
 return g;
}
export function setCut(g,level='full'){
 if(!['full','frame','sill','base','hide'].includes(level))throw RangeError('收墙层级');
 g.visible=level!=='hide';g.userData.cut=level;
 const max=['base','sill','frame','full'].indexOf(level);
 g.traverse(m=>{
  if(!m.isMesh)return;
  if(m.userData.band!=null)m.visible=m.userData.band<=max;
  else if(m.name==='head')m.visible=level==='full';
  else if(m.name==='frame')m.visible=max>=2;
  else if(m.name==='floorLid')m.visible=max<2;
  else if(m.name==='frameLid')m.visible=level==='frame';
 });
 return g;
}
export function footing(b,l,r,k,v){
 const W=r-l,D=k==='07'?.607:k==='03'?.358:k==='04'?.312:.312;
 const n=Math.ceil(W/.47);
 b.box('salt',[(l+r)/2,.08,0],[W,.16,D-.043],0,.73);
 for(let i=0;i<n;i++)b.box(k==='07'?'slab':'salt',[l+(i+.5)*W/n,.081,0],[W/n-.004,.162,D],.009,.93+roll(i,41,v)*.38);
 b.box(k==='07'?'flag':'slab',[(l+r)/2,.169,0],[W,.022,D+.016],.002,1.12);
}
export function capRail(b,l,r,k,variant){
 const W=r-l,x=(r+l)/2;
 if(k==='07'){
  const n=Math.max(1,Math.round(W/.246));
  b.box('sand',[x,2.623,0],[W,.126,.554],.004,1.19);
  for(let i=0;i<n;i++)b.box('fired',[l+(i+.5)*W/n,2.708,0],[W/n-.003,.104,.603],.005,1.27+roll(i,5,variant)*.27,2);
  return;
 }
 const raw=k==='03';
 b.box('nut',[x,2.591,0],[W,.062,raw?.342:.298],0,1.17);
 b.box(raw?'grain':'ash',[x,2.663,0],[W,.082,raw?.372:.344],.003,raw?.95:.80);
 b.box('nut',[x,2.732,0],[W,.056,raw?.392:.39],.003,1.13);
 for(const s of both){
  const count=W>1.3?2:1;
  for(let i=0;i<count;i++){
   const u=l+W*(i+.5)/count;
   b.box('iron',[u,2.66,s*(raw?.187:.172)],[.058,.091,.012],.002,1.33);
   b.stud([u,2.657,s*(raw?.193:.178)],.012,2,'bronze',1.68,s);
  }
 }
}
export function nail(b,x,y,z,s=1,bronze=false){
 b.cyl('nut',[x,y,z],.015,.005,7,.49,2,0);
 b.stud([x,y,z+s*.003],.011,2,bronze?'bronze':'iron',1.41,s);
}
export function wedge(b,x,y,z,s,width=.064){
 b.box('end',[x,y,z],[width,.047,.023],.003,1.17);
 nail(b,x,y,z+s*.012,s,true);
}
export function lintel(b,x,y,z,w,d,tex='nut'){
 b.box(tex,[x,y+.062,z],[w,.124,d],.005,1.14,0);
 for(const s of both)for(const t of both)nail(b,x+t*(w/2-.096),y+.062,z+s*d/2,s,true);
}
