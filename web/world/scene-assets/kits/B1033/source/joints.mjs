import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {wallProfile,keyOf,top,cap,foot,nail,gate,head,frame01,setCut} from './wall-core.mjs';
import {slot} from './flight.mjs';
import {wallA} from './timber.mjs';
import {opening} from './cuts.mjs';
import * as market from '../../B505/assets.mjs';
const seedA=10331;
import {lengths} from '../../B505/walls.mjs';
import {adobe} from './adobe.mjs';
const masks=['ES','WN','EWS','ESWN','W'],dirs='ESWN';
const v={E:X,S:Z,W:[-1,0,0],N:[0,0,-1]};
const yaw=d=>-dirs.indexOf(d)*PI/2;
const fitKey=(j,d)=>dirs[(dirs.indexOf(d)+j)%4];
const centre=.207;
const axis=(s)=>v[s].map(x=>x/2);
function row(b,g,n,name){
 if(!b.idx.length)return;
 const m=b.finish(g,name);m.userData.band=n;
}
function post(G,k,i,p){
 const [B,L,F,C]=[31,72,91,166].map(n=>new Shop(n+i)),A=centre;
 const t=k==='03'?'grain':'nut';
 B.box('salt',[0,.071,0],[A*2,.142,A*2],.005,1.04);
 B.box('slab',[0,.161,0],[A*2+.011,.038,A*2+.011],.005,1.25);
 for(const [b,lo,hi] of [[L,foot,p.sill],[F,p.sill,top]]){
  b.box(t,[0,(lo+hi)/2,0],[A*2,hi-lo,A*2],.004,k==='03'?.84:1.42,1);
  // 只有临空面镶箍板，避免与四个短翼共面。
  for(const d of dirs)if(!masks[i-1].includes(d)){
   b.frame([0,0,0],[0,yaw(d)+PI/2,0],()=>{
    for(const y of [lo+.084,hi-.091]){
     b.box('iron',[0,y,A],[.399,.08,.021],.004,1.21);
     for(const s of both)nail(b,.128*s,y,A+.012,1,true);
    }
    if(i===2&&hi===top){
     b.box('nut',[0,1.725,A+.009],[.139,1.15,.044],.006,1.16);
     b.ring('iron',[0,1.761,A+.085],.064,.079,.014,2,12,1.51);
     b.cyl('bronze',[0,1.832,A+.054],.027,.092,9,1.26,2,.003);
    }
   });
  }
 }
 C.box('nut',[0,2.659,0],[.414,.198,.414],.003,1.26);
 C.box('iron',[0,2.729,0],[.425,.041,.425],.004,1.33);
 if(i===3||i===4){
  C.box('end',[0,2.755,0],[.375,.01,.375],.004,.95);
  for(const a of both)for(const b of both)C.stud([a*.122,2.758,b*.122],.018,1,'iron',1.48);
 }
 const core=group('shared-post');G.add(core);
 row(B,core,0,'base');row(L,core,1,'lower-cap');row(F,core,2,'upright');row(C,core,3,'cap');
}
export function junction(k,i,{variant=1,open=false}={}){
 if(!['03','04'].includes(k)||!masks[i-1])throw RangeError('转接');
 const code=keyOf(k,'B',i),mask=masks[i-1];
 return cached(code,[variant,open],g=>{
  const p=wallProfile(k);g.userData.profile=p;g.userData.mask=mask;
  if(i===5){
   slot(g,wallA(k,3,{crown:true,variant,openA:open}),-.25,0,0);
   const b=new Shop(77),l=new Shop(87);
   // 端头保留年轮，压铁只占两道窄条，不在整个断面上盖板。
   for(const s of both)for(const [lo,hi,f] of [[foot,p.sill,l],[p.sill,top,b]]){
    const x=.006,z=s*(k==='03'?.110:.067);
    f.box('iron',[x,(lo+hi)/2,z],[.026,hi-lo,.026],.003,1.49);
    for(const y of [lo+.102,hi-.097])f.stud([.02,y,z],.017,0,'bronze',1.42);
   }
   row(b,g,2,'strap');row(l,g,1,'lower-strap');
  }else{
   post(g,k,i,p);
   for(const d of mask){
    const extrude=.5-centre;
    const a=wallA(k,3,{length:extrude,openA:true,openB:open,crown:true,variant:variant+dirs.indexOf(d)});
    const [x,,z]=v[d].map(t=>t*(.5+centre)/2);
    slot(g,a,x,0,z,yaw(d),'arm-'+d);
   }
  }
  for(const d of mask)mount(g,d,axis(d),v[d]);
 });
}
export function wallRun(k,length=7,{openA=false,openB=false,seed=seedA,cut='full'}={}){
 const parts=lengths(length),g=group('line-'+k),p=wallProfile(k);
 Object.assign(g.userData,{profile:p,parts,length});
 let x=-length/2;
 for(const [i,L] of parts.entries()){
  const opt={length:L,variant:(seed+i)%8,crown:true,openA:i>0||openA,openB:i<parts.length-1||openB};
  const n=L>1?2:L===.5?3:1;
  const a=k==='01'?frame01(L,opt):k==='07'?adobe(n,opt):wallA(k,n,opt);
  slot(g,a,x+L/2,0,0);x+=L;
 }
 mount(g,'left',[-length/2,0,0],[-1,0,0]);mount(g,'right',[length/2,0,0],X);
 return setCut(g,cut);
}
// 由 B505 的已验中心线求交器划分半格短翼。开口两侧只留一个交点主体。
export function network(k,lines,{seed=seedA,outer=[]}={}){
 const plan=market.floorPlan(lines);
 const groupRoot=group('network-'+k),nodes=new Map();
 const transforms=[];
 function place(key,part,x,z,turn=0){
  slot(groupRoot,part,x,0,z,-turn*PI/2);part.updateMatrix();
  for(const i of [0,2,8,10])part.matrix.elements[i]=Math.round(part.matrix.elements[i]);
  part.matrixAutoUpdate=false;
  part.userData.installKey=key;nodes.set(key,part);
 }
 for(const [i,j] of plan.nodes.entries()){
  const n=j.dirs.length;
  const type=n===1?5:n===4?4:n===3?3:j.dirs.includes('E')&&j.dirs.includes('W')||j.dirs.includes('S')&&j.dirs.includes('N')?0:
    outer.some(q=>q.join(',')===j.key)?2:1;
  const dir=type?masks[type-1]:'EW';
  const t=[0,1,2,3].find(t=>[...dir].every(d=>j.dirs.includes(fitKey(t,d))));
  if(t==null)throw Error('方向错误 '+j.key);
  const item=type?junction(k,type,{variant:(seed+i)%8,open:true}):wallRun(k,1,{openA:true,openB:true,seed});
  place(j.key,item,...j.p,t);
 }
 for(const e of plan.edges){
  if(e.length>1){
   const section=wallRun(k,e.length-1,{seed,openA:true,openB:true});
   place(e.key,section,(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2,e.d0==='E'?0:1);
  }
  // 一侧收墙时才给另一侧加截面。两侧都全高时同平面没有端片。
  const attach=(a,b,at,d)=>{
   const [x,z]=at,normal=v[d],h=wallProfile(k).sill;
   const cap=group('seam'),spans=[[0,foot,.154,'slab'],[foot,h,k==='03'?.094:.076,'end'],[h,top,k==='03'?.094:.076,'end'],[top,2.76,.158,'end']];
   for(let i=0;i<4;i++){
    const [lo,hi,r,tex]=spans[i],q=new Shop(i+30);
    q.face(tex,[[-r,lo,0],[r,lo,0],[r,hi,0],[-r,hi,0]],Z,.96);
    q.finish(cap,'cut-'+i);
   }
   slot(groupRoot,cap,x,0,z,yaw(d)+PI/2);
   transforms.push(()=>{
    const aHeight=['hide','base','sill','frame','full'].indexOf(nodes.get(a).userData.cut);
    const bHeight=['hide','base','sill','frame','full'].indexOf(nodes.get(b).userData.cut);
    for(const [i,m] of cap.children.entries())m.visible=i<aHeight&&i>=bHeight;
   });
  };
  const ends=[[e.from,e.a,e.d0],[e.to,e.b,e.d1]];
  for(const [from,at,d] of ends){
   const to=e.length>1?e.key:from===e.from?e.to:e.from;
   const stop=[at[0]+v[d][0]/2,at[1]+v[d][2]/2];
   attach(from,to,stop,d);
   if(e.length>1)attach(to,from,stop,fitKey(2,d));
  }
 }
 groupRoot.parts=nodes;groupRoot.userData.plan=plan;
 groupRoot.setCut=level=>{
  for(const [key,g] of nodes)setCut(g,typeof level==='function'?level(key,g):level);
  transforms.forEach(f=>f());return groupRoot;
 };
 groupRoot.nearSide=yaw=>groupRoot.setCut((key,g)=>g.position.x*Math.sin(yaw)+g.position.z*Math.cos(yaw)>.06?'sill':'full');
 return groupRoot.setCut('full');
}
export function cornerSample(k,{seed=seedA}={}){
 const lines=[[-2,1,-2,-1],[-2,-1,0,-1],[0,-1,0,0],[0,0,2,0],[1,-1.5,1,1.5],[-1,-1,-1,1]];
 return network(k,lines,{seed,outer:[[-2,-1]]});
}
export function openingLine(k,{length=7,doors=[0],windows=[-2,2],seed=seedA}={}){
 const g=group('openings-'+k),item=(x,type)=>({x,type}),openings=[...doors.map(x=>item(x,'door')),...windows.map(x=>item(x,'window'))].sort((a,b)=>a.x-b.x);
 if(!['01','03','04'].includes(k))throw RangeError('仅支持有洞口的三个系列');
 let begin=-length/2;
 const fill=(end,last=false)=>{
  const w=end-begin;
  if(w<-.00001||w>.00001&&w<.249999)throw Error('洞口间隔不够');
  if(w>.00001)slot(g,wallRun(k,w,{seed,openA:begin> -length/2,openB:!last}),(begin+end)/2,0,0);
 };
 for(const {x,type} of openings){
  fill(x-1);
  const f=group(type+'-'+x,[x,0,0]);g.add(f);
  const opt={variant:seed%8,crown:true};
  slot(f,opening(k,1,{...opt,openA:x-1> -length/2}),-.835,0,0);
  slot(f,opening(k,2,{...opt,openB:x+1<length/2}),.835,0,0);
  const lintel=opening(k,type==='door'?3:5,{...opt,openA:true,openB:true});
  f.add(lintel);
  if(type==='window')f.add(opening(k,4,{...opt,openA:true,openB:true}));
  mount(g,type+':'+x,[x,type==='door'?0:wallProfile(k).sill,0],Z);
  begin=x+1;
 }
 fill(length/2,true);
 Object.assign(g.userData,{length,openings,profile:wallProfile(k)});return g;
}
