// 所有根组以安装面为零高。端口向量使用 XYZ。与 B31 对齐，台阶差由 0.36 分解。
// 坡道的高度求值和取景使用同一份分片线性函数。
import {range,lerp,TAU,clamp,mod} from './pixel.mjs';
import {anchor,group,at,unit,sub,add,color} from './builder.mjs';
import {coat} from './mineral.mjs';
import {sideEnds} from './outline.mjs';
import {topUV,stoneKey} from './materials.mjs';

export const dirs='NESW',axes=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]];
export const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
export const mounts=Array.from(dirs,edge=>[edge,-.5,.5]);
export const qturn=-Math.PI/2;

export function mask(s,min=0){
  if(typeof s!=='string'||/[^NESW]/.test(s))throw Error('朝向为 NESW 的组合');
  const list=[...dirs].filter(d=>s.includes(d)).join('');
  if(list.length<min)throw Error('转弯或岔路至少需要两个不同方向');
  return list;
}
export function setup(name,f,kind,opts) {
  const {variant,arms,faces,grid,turn,far}=opts;
  const root=group(name);
  const patch=kind==='A4'||kind==='D4',slice=kind.startsWith('B'),relief=kind.startsWith('D');
  const depth=patch?0:kind==='B5'?.36:.72;
  const label=patch?'overlay':slice?'edge':relief?'relief':arms?'path':'terrain';
  const road=arms!=='';const step=kind==='A3'?.36:kind==='C3'||kind==='C4'?.18:0;
  const id=kind[0];
  const paint=patch?null:stoneKey(f.no,road?kind:'tile',opts);
  const bank=patch?null:stoneKey(f.no,'bank');
  const walkable=!slice&&!relief;
  root.userData={node:name,biome:f.key,kind:label,version:1,variant,far,paint,section:bank,arms,turn,
    grid:grid??null,step:1,bank:depth,footprint:[1,1],ports:[],blocks:!walkable,
    support:[0,0,0],north:0,south:-step,interactive:false,light:false,
    collision:patch?(relief?'reserve':'detail'):walkable?(step?'slope':'level'):slice?'drop':'reserve',
    clearWidth:walkable?.4:0};
  anchor(root,'support',[0,0,0]);
  const strips=kind==='A3'?8:step?6:1;
  const height=(x,z)=>{
    const t=z+.5;
    return !step?0:kind==='C3'?-.18*(2*t-t*t):kind==='C4'?-.18*t*t:
      -.36*t+.019*Math.sin(t*TAU)*Math.cos(x*Math.PI);
  };
  const cols=kind==='A3'?6:1;
  const xyz=(i,j)=>{
    const x=i/cols-.5,z=j/strips-.5;
    return [x,height(x,z),z];
  };
  const atFloor=(x,z)=>{
    if(!step)return 0;
    const v=clamp(z+.5)*strips,u=clamp(x+.5)*cols,j=clamp(Math.floor(v),0,strips-1),i=clamp(Math.floor(u),0,cols-1);
    const a=u-i,b=v-j,y=(i,j)=>xyz(i,j)[1];
    const lo=y(i,j),hi=y(i+1,j+1);
    return a>b?lo+(hi-lo)*b+(y(i+1,j)-lo)*(a-b):lo+(hi-lo)*a+(y(i,j+1)-lo)*(b-a);
  };
  const uv=pt=>topUV(pt,road?null:grid);
  return {name,root,kind,id,f,variant,arms,turn,faces,depth,far,paint,bank,grid,uv,step,strips,cols,xyz,atFloor};
}
export function port(ctx,side,min=-.5,max=.5,profile){
  const {root,arms,atFloor,strips,step}=ctx;
  const ix=dirs.indexOf(side),atX=ix%2===0;
  const [a,b]=sideEnds(side,min,max),normal=axes[ix].slice();
  const point=at(a,b,.5);
  if(!profile){
    const count=!atX&&step?strips:1;
    profile=range(count+1,j=>{
      const [x,,z]=at(a,b,j/count);
      return [atX?x:z,atFloor(x,z)];
    });
  }
  const line=profile.map(v=>v[1]),gully=ctx.kind==='D3'&&atX;
  point[1]=gully?Math.min(...line):atFloor(point[0],point[2]);
  const pin=anchor(root,'rim.'+side,point,normal);
  pin.userData.profile=line;
  const kind=gully?'gully':arms.includes(side)?'path':!atX&&step?'slope':'earth';
  root.userData.ports.push({edge:side,point,normal,kind,span:[min,max],line,profile});
}
export function top(p,ctx,verts,shade='#ffffff') {
  p.face(ctx.paint,verts,shade,verts.map(ctx.uv));
}
export function sole(p,ctx,verts){
  const v=verts.map(([x,y,z])=>[x,y-ctx.depth,z]).reverse();
  p.face(ctx.bank,v,'#8c7f81',v.map(([x,y,z])=>[(x+.5)/2,.48+z*.77]));
}
export function roof(p,ctx) {
  const {cols,strips,xyz}=ctx;
  for(let i=0;i<cols;i++)for(let j=0;j<strips;j++){
    const v=[xyz(i,j),xyz(i,j+1),xyz(i+1,j+1),xyz(i+1,j)];
    top(p,ctx,v);sole(p,ctx,v);
  }
}
export function panel(p,ctx,a,b,depth=ctx.depth,start=0){
  const [x,y,z]=a,[u,v,w]=b,d=Math.hypot(x-u,z-w);
  p.quad(a,b,[u,v-depth,w],[x,y-depth,z],['#fff9f0','#fff9f0','#b2a1aa','#b2a1aa'],ctx.bank,
    [[start,.997],[start+d*.5,.997],[start+d*.5,.997-depth],[start,.997-depth]]);
}
export function clipFace(p,ctx,side,min=-.5,max=.5){
  const pts=sideEnds(side,min,max),ix=dirs.indexOf(side);
  if(ix>=2)pts.reverse();
  const n=ix%2&&ctx.step?ctx.strips:1;
  const vertex=i=>{
    const [x,,z]=at(pts[0],pts[1],i/n);
    return [x,ctx.atFloor(x,z),z];
  };
  for(let i=0;i<n;i++)panel(p,ctx,vertex(i),vertex(i+1),ctx.depth,i/(2*n)+ix*.5);
}
export function portsOnly(ctx){
  for(const side of dirs)port(ctx,side);
  if(ctx.step){
    // 供测量和脚底定位使用。数值顺序北 → 南。
    const {root,xyz,strips,cols}=ctx;
    root.userData.surface=range(strips+1,j=>range(cols+1,i=>xyz(i,j)));
    for(const [key,point,normal] of [['upper',[0,0,-.5],axes[0]],['lower',[0,-ctx.step,.5],axes[2]]])anchor(root,key,point,normal);
  }
}
export function captureCliff(ctx,upper,lower,normals,closed) {
  const cliff={upper,lower,normals,closed};
  ctx.root.userData.cliff=cliff;
  const mid=Math.floor((upper.length-1)/2);
  for(const k of ['upper','lower'])anchor(ctx.root,k,cliff[k][mid],normals[mid]);
}
export function skin(p,ctx,top,rows,normals,closed=false,stretch=1,offset=ctx.variant*.126) {
  const len=top.length-1;
  let u=offset;
  const last=rows[0].length-1;
  for(let i=0;i<len;i++){
    const a=rows[i],b=rows[i+1],dx=Math.hypot(top[i][0]-top[i+1][0],top[i][2]-top[i+1][2])*.5*stretch;
    const uv=(j,row,side)=>[u+side*dx,.997+(row[j][1]-row[0][1])*(['ore','travertine'].includes(ctx.f.key)?.72/ctx.depth:1)];
    const tone=j=>color('#fff9f3',j===0?1:j===1?.96:j===last?.61:j===last-1?.71:.81);
    for(let k=1;k<=last;k++)p.quad(a[k-1],b[k-1],b[k],a[k],[tone(k-1),tone(k-1),tone(k),tone(k)],ctx.bank,
      [uv(k-1,a,0),uv(k-1,b,1),uv(k,b,1),uv(k,a,0)]);
    u+=dx;
  }
  if(normals)captureCliff(ctx,top,rows.map(v=>v.at(-1)),normals,closed);
}
export function finish(ctx,main,loose){
  const {root,name}=ctx;
  const detail=stoneKey(ctx.f.no,'inlay');
  coat(main,detail,ctx.id==='D'?2:1);coat(loose,detail,2);
  main.attach(root,name+'/body');
  if(loose.parts.size){
    const node=group('scatter',root);
    node.userData={layer:'scatter',blocks:false};
    loose.attach(node,name+'/scatter');
  }
  return root;
}
