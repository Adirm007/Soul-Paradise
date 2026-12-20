import * as T from '/three.module.js';
import {rand,lerp,range,TAU,clamp} from './pixel.mjs';
import {Pen,add,at,offset,up,radial,pick,anchor,unit,sub} from './builder.mjs';
import {setup,top,sole,portsOnly,port,roof,finish,axes,clipFace,dirs} from './joins.mjs';
import {stone,slab,grit,flake,crystal,cobble,round,chip,cord,lozenge,hollow,grainType} from './forms.mjs';
import {exterior,escarpment} from './faults.mjs';
import {coastline} from './outline.mjs';

const {sin,cos,abs}=Math;
const makeSeed=ctx=>ctx.f.seed+ctx.variant*9277+ctx.kind.charCodeAt(0)*841+ctx.kind.charCodeAt(1)*133;
function corner(p,ctx,r,x,z,s,i,rich){
  const {f,atFloor}=ctx,{key,rock:a,accent:b}=f,y=rich?0:atFloor(x,z)-.004;
  if(key==='sedge'||key==='hypha'){
    for(let j=0;j<(rich?5:3);j++){
      const u=x+r(-.022,.018),v=z+r(-.022,.023);
      const knots=range(5,k=>{
        const t=(k-2)*.42*s,X=u+t,Z=v+sin(k+j)*.022;
        return [X,(rich?0:atFloor(X,Z))+.008+.006*sin(k*.75),Z];
      });
      cord(p,knots,b[2+j%3],.008,5,{fade:.47});
    }
    return;
  }
  if(key==='reef'||key==='strand'||key==='tafoni'){
    for(let j=0;j<(rich?3:1);j++){
      const X=x+j*.019,Z=z-j*.022,Y=(rich?0:atFloor(X,Z));
      const rad=s*(j?.34:.58);
      hollow(p,r,[X,Y-.0004,Z],up,[1,0,0],rad,.81,rad*.64,
        [a[4],b[3],key==='tafoni'?a[7]:b[5],a[3],a[1]],7);
    }
    return;
  }
  const sharp=['druse','floe','verdigris'].includes(key);
  for(let j=0;j<(rich?5:3);j++){
    const X=x+Math.sin(j*2.43)*.036,Z=z+Math.cos(j*2.43)*.035;
    const c=key==='tundra'?b[j%6]:key==='verdigris'?j%2?b[3]:a[6]:sharp?b[1+j%4]:a[3+j%4];
    const t=s*r(.39,.68);
    stone(p,r,[X,rich?0:atFloor(X,Z)-.005,Z],t,t*(key==='druse'?1.65:.7),t*.71,c,
      {profile:sharp?crystal:key==='tundra'?cobble:grit,n:sharp?6:5,rough:.088,yaw:i*.47,
        lean:[.34*t,-.15*t],slope:[.27,.09],mat:sharp?(key==='verdigris'&&j%2===0?'copper':'polish'):'grain'});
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
        f.key==='ropeflow'&&rich&&j%3?'#815753':null);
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
    if(f.key==='sedge'||f.key==='strand'||f.key==='tafoni'){
      const roadLip=range(12,j=>{
        const t=j/11,z=t*.831-.414,x=side*(.279+.023*sin(t*7+variant)+r(-.012,.016));
        return [x,atFloor(x,z)-.004,z,r(.011,.023)];
      });
      cord(q,roadLip,f.rock[4],.022,5,{mat:f.key==='sedge'?'polish':'grain'});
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
  const hard=['druse','floe'].includes(f.key),soft=['strand','sedge','hypha'].includes(f.key);
  for(let j=1;j<arc.length-1;j++){
    const a=arc[j],t=j/(arc.length-1);
    if(n===1||n===5){
      a[1]=hard?.3+.037*(Math.floor(j/2)%2-.5):soft?.3+.042*sin(t*TAU):a[1]+.013*sin(t*TAU*2);
    }
    if((n===1||n===5)&&f.key==='reef'){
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
