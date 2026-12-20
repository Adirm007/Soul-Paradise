import * as T from '/three.module.js';
import {rand,lerp,range,TAU,clamp} from './pixel.mjs';
import {Pen,add,at,offset,up,radial,pick,anchor,unit,sub} from './builder.mjs';
import {setup,top,sole,portsOnly,port,roof,finish,axes,clipFace,dirs} from './joins.mjs';
import {stone,slab,grit,flake,cobble,round,chip,cord,lozenge,hollow,grainType} from './forms.mjs';
import {exterior,escarpment} from './faults.mjs';
import {coastline} from './outline.mjs';

const {sin,cos,abs}=Math;
const makeSeed=ctx=>ctx.f.seed+ctx.variant*9277+ctx.kind.charCodeAt(0)*841+ctx.kind.charCodeAt(1)*133;
function corner(p,ctx,r,x,z,scale,idx,rich=false){
  const {f,atFloor}=ctx,{key,rock:a,accent:b}=f;
  const u=Math.sign(x),v=Math.sign(z),hill=atFloor(x,z),y=rich?0:hill-.009;
  const s=scale,seed=[x,y,z],soft=key==='silt'||key==='peat'||key==='granite';
  if(key==='clay'||key==='slate'||key==='cullet'){
    const flint=key==='slate',glass=key==='cullet',n=flint?3:2;
    for(let k=0;k<n;k++){
      const dx=(k-.65)*s*.29,dz=(k-.75)*s*.45;
      const pt=[x+dx,rich?0:atFloor(x+dx,z+dz)-.009,z+dz];
      const c=flint?4+k:glass?3+k:4+k;
      stone(p,r,pt,s*(1-k*.126),s*(flint?.41:.28),s*(flint?.28:.65),
        a[c],{n:flint?5:6,yaw:flint?.59:idx*1.726+k*.83,profile:flake,
          rough:.09,slope:[.55,.18],rock:[a[c-2],a[c+1]],cap:a[c+1],mat:glass?'polish':'grain'});
    }
  }else if(key==='travertine'||key==='flowstone'||key==='halite'){
    const n=rich?6:3;
    for(let j=0;j<n;j++){
      const dx=sin(j*2.42)*s*.62,dz=cos(j*2.42)*s*.62;
      const pos=[x+dx,rich?0:atFloor(x+dx,z+dz)-.006,z+dz];
      if(key==='halite')lozenge(p,r,pos,s*r(.37,.64),a[5+j%4],j*.71,1.44);
      else stone(p,r,pos,s*.37,s*r(.31,.8),s*.49,a[4+j%4],
        {profile:key==='travertine'?slab:cobble,n:6,rough:.11,cap:a[7],slope:[.1,.13]});
    }
  }else if(soft){
    if(key==='silt'){
      const path=range(7,i=>{
        const X=x+u*(.045-.013*i)+sin(i*1.31)*.016,Z=z+v*(i-3)*.028;
        return [X,rich?.009:atFloor(X,Z)+.003,Z];
      });
      cord(p,path,a[6],.009,4,{fade:.18});
      cord(p,[path[2],add(path[2],[-.028*u,.003,-.014*v]),add(path[2],[-.061*u,-.001,.014*v])],a[5],.006,3,{fade:.19});
    }
    for(let j=0;j<(rich?6:3);j++){
      const dx=s*.67*sin(j*2.39),dz=s*.61*cos(j*2.39);
      stone(p,r,[x+dx,rich?0:atFloor(x+dx,z+dz)-.009,z+dz],s*r(.31,.66),s*r(.32,.53),s*.42,
        key==='silt'?a[3+j%3]:b[2+j%4],{profile:grit,n:5,mat:key==='silt'?'polish':'grain'});
    }
  }else if(key==='dune'){
    for(let j=0;j<3;j++){
      const v=z+s*(j-1)*.5;
      stone(p,r,[x,rich?0:atFloor(x,v)-.006,v],s*(1-.17*j),s*.21,s*.22,a[4+j%3],{profile:grit,n:6,yaw:.29,rough:.08});
    }
  }else {
    chip(p,r,f,x,z,s,y,idx,rich?1.17:1);
    if(key==='clinker'&&rich&&idx%2===0)chip(p,r,f,x+.023*u,z+s*.51,s*.7,0,0,1,b[4]);
  }
}
// 留出两条贯通的 0.4 格落脚线。独立 A4 的凹口也可叠在同材地面，不带假底。
export function scatter(q,ctx,r) {
  const {kind,atFloor,f,variant,far}=ctx,rich=kind==='A4',road=kind[0]==='C';
  if(far&&!rich)return;
  const xy=[[-1,-1],[1,1],[1,-1],[-1,1]],count=rich?4:kind==='C2'?4:road?2:2+variant%2;
  for(let i=0;i<count;i++){
    const [sx,sz]=xy[(i+variant)%4];
    const x=sx*r(.314,.375),z=sz*r(.321,.37),s=rich?r(.064,.089):road?r(.037,.049):r(.047,.079);
    corner(q,ctx,r,x,z,s,i,rich);
    const smallCount=rich?10:road?4:5;
    for(let j=0;j<smallCount;j++){
      const X=sx*r(.263,.437),Z=sz*r(.261,.438);
      const h=rich?0:atFloor(X,Z)-.004;
      chip(q,r,f,X,Z,r(.011,rich?.044:.031),h,i*5+j,r(.64,1.16),
        f.key==='clinker'&&rich&&j%3?'#d19688':null);
    }
  }
  if(!road)return;
  if(kind==='C2'||kind==='C3'||kind==='C4')for(const side of [-1,1]){
    const foot=kind==='C3',end=kind==='C4',n=foot||end?7:11;
    for(let j=0;j<n;j++){
      const t=j/(n-1),z=foot?.053+t*.329:end?-.414+t*.341:-.41+t*.82;
      const x=side*(.304+.029*sin(j*.83)+r(-.021,.041)),s=r(.019,foot?.047:.041);
      chip(q,r,f,x,z,s,atFloor(x,z)-.005,j,foot?.72:.94);
    }
    if(f.key==='silt'||f.key==='clay'||f.key==='dune'){
      const roadLip=range(12,j=>{
        const t=j/11,z=t*.831-.414,x=side*(.279+.023*sin(t*7+variant)+r(-.012,.016));
        return [x,atFloor(x,z)-.004,z,r(.011,.023)];
      });
      cord(q,roadLip,f.rock[4],.022,5,{mat:f.key==='silt'?'polish':'grain'});
    }
  }
}
export function foundation(name,f,n,opts){
  const ctx=setup(name,f,'A'+n,opts),p=new Pen(),q=new Pen(),seed=makeSeed(ctx);
  if(n!==4){
    roof(p,ctx);
    exterior(p,ctx,rand(seed),n===2);
    portsOnly(ctx);
    if(n===2){
      ctx.root.userData.sectionFace='S';
      anchor(ctx.root,'section',[0,-.36,.5],axes[2]);
    }
  }
  scatter(q,ctx,rand(seed+227));
  return finish(ctx,p,q);
}
// 直边、凸角、凹角和孤台复用前置的实际安装跨度。只扰动中间的岩唇。
function headland(f,n,r,variant){
  const path=coastline(n,r),{arc,closed}=path;
  const hard=f.key==='prism',soft=['dune','silt','ash'].includes(f.key);
  for(let j=1;j<arc.length-1;j++){
    const a=arc[j],t=j/(arc.length-1);
    if(n===1||n===5){
      a[1]=hard?.3+.037*(Math.floor(j/2)%2-.5):soft?.3+.042*sin(t*TAU):a[1]+.013*sin(t*TAU*2);
    }
    if((n===1||n===5)&&f.key==='travertine'){
      a[1]=.30+sin(Math.PI*t)*(.084*sin(1.24*TAU*t+1.61*variant)+.019*sin(3.23*TAU*t+variant));
    }
    if(n===2&&hard){
      a[0]=Math.round(a[0]*28)/28;a[1]=Math.round(a[1]*28)/28;
    }
    if(n===3&&j>=2&&j<=8){a[0]+=r(-.009,.009);a[1]+=r(-.012,.012);}
    if(closed){
      const m=soft?.355+.029*sin(j*TAU/6):hard?.334+.027*(j%3):Math.hypot(...a);
      const alpha=j*TAU/(arc.length-1);
      a[0]=cos(alpha)*m;a[1]=sin(alpha)*m;
    }
  }
  return path;
}
export function cut(name,f,n,opts){
  const ctx=setup(name,f,'B'+n,opts),p=new Pen(),q=new Pen(),seed=makeSeed(ctx),r=rand(seed);
  const {arc,closed,outline,ports}=headland(f,n,r,ctx.variant);
  const surface=outline.map(([x,z])=>[x,0,z]);
  const indices=T.ShapeUtils.triangulateShape(outline.map(([x,z])=>new T.Vector2(x,z)),[]);
  for(const [a,b,c] of indices){
    const v=[surface[a],surface[c],surface[b]];
    top(p,ctx,v);sole(p,ctx,v);
  }
  for(const [edge,a,b] of ports){port(ctx,edge,a,b);clipFace(p,ctx,edge,a,b);}
  const edge=arc.map(([x,z])=>[x,0,z]);
  escarpment(p,ctx,edge,r,{cliff:true,tight:n===3,closed});
  ctx.root.userData.outline=outline;
  if(!ctx.far){
    // 贴缘处向内退，不把崩落石变成悬空挂件。
    const normals=ctx.root.userData.cliff.normals;
    for(let j=1;j<edge.length-1;j++){
      if(n===3&&j>2&&j<8||r()<.31)continue;
      const t=offset(edge[j],normals[j],n===3?-.04:r(-.102,-.047));
      const s=r(.023,n===3?.034:.048);
      chip(q,r,f,t[0],t[2],s,-.005,j);
      if(j%3===1)chip(q,r,f,t[0]+.02,t[2]-.03,s*.65,-.004,j+5);
    }
  }
  return finish(ctx,p,q);
}
export function path(name,f,n,opts) {
  const ctx=setup(name,f,'C'+n,opts),p=new Pen(),q=new Pen(),seed=makeSeed(ctx);
  roof(p,ctx);exterior(p,ctx,rand(seed));portsOnly(ctx);
  scatter(q,ctx,rand(seed+221));
  ctx.root.userData.route={exits:ctx.arms,clearWidth:.4,center:[0,ctx.atFloor(0,0),0]};
  return finish(ctx,p,q);
}
