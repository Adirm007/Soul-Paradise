// 体块由真实截面围合。约定 at 为安装中心，w / d 是两条水平半径，h 是高度。
// 切片既用于地基夹杂，也可转到局部切线坐标系作崩边和沉积脊。
import {TAU,range,clamp,lerp,rand} from './pixel.mjs';
import {add,at,sub,scale,cross,unit,offset,radial,tube,up,color,pick} from './builder.mjs';
export const round=[ [0,.69],[.37,1],[.74,.88],[.97,.52],[1,.29] ];
export const cobble=[ [0,.76],[.36,1],[.85,.79],[1,.47] ];
export const slab=[ [0,.81],[.68,1],[.89,.96],[1,.81] ];
export const breakage=[ [0,.81],[.22,1],[.87,.95],[1,.72] ];
export const flake=[ [0,.75],[.75,1],[1,.84] ];
export const crystal=[ [0,.94],[.81,1],[1,.79] ];
export const tooth=[ [0,.88],[.45,1],[.88,.37],[1,.14] ];
export const grit=[ [0,.86],[.56,1],[1,.57] ];
const white='#ffffff';
export function stone(p,r,base,w,h,d,shade,options={}){
  const {n=6,profile=breakage,yaw=0,start=r(0,.8),rough=.16,lean=[0,0],slope=[0,0],
    mat='grain',cap=shade,rock=[],chip=.13,shift=0,uvScale=1,bottom=true}=options;
  const co=Math.cos(yaw),si=Math.sin(yaw),x0=base[0],z0=base[2];
  const rim=range(n,i=>{
    const a=TAU*i/n+start,rx=(1+r(-rough,rough))*Math.sin(a),rz=(1+r(-rough,rough))*Math.cos(a);
    return [rx,rz,r(-chip,chip)];
  });
  const rings=profile.map(([v,s],j)=>rim.map(([rx,rz,dh])=>{
    const angle=shift*v;
    const x=(rx*Math.cos(angle)+rz*Math.sin(angle))*w*s+lean[0]*v;
    const z=(rz*Math.cos(angle)-rx*Math.sin(angle))*d*s+lean[1]*v;
    const y=h*v*(1+slope[0]*rx+slope[1]*rz+(j===profile.length-1?0:dh*.42));
    return [x0+x*co+z*si,base[1]+y,z0+z*co-x*si];
  }));
  function vmap(a){return [a[0]*uvScale+.5,a[2]*uvScale+.5];}
  for(let j=1;j<rings.length;j++){
    const a=rings[j-1],b=rings[j],top=j===rings.length-1;
    const dye=rock[j-1]??shade;
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      const gain=1+.08*Math.sin(4.17*i+start);
      const low=color(dye,(.58+.41*profile[j-1][0])*gain),high=color(dye,(top?1.12:.67+.36*profile[j][0])*gain);
      const l=i/n*Math.PI*(w+d)*uvScale,u=(i+1)/n*Math.PI*(w+d)*uvScale,v=profile[j-1][0]*h*uvScale,t=profile[j][0]*h*uvScale;
      p.quad(a[i],a[k],b[k],b[i],[low,low,high,high],mat,[[l,v],[u,v],[u,t],[l,t]]);
    }
  }
  // 三角扇无中心点，便于低面数孤立碎片复用。
  const lo=rings[0],hi=rings.at(-1);
  for(let i=1;i<n-1;i++){
    if(bottom){
      const v=[lo[0],lo[i+1],lo[i]];
      p.face(mat,v,color(shade,.49),v.map(vmap));
    }
    const v=[hi[0],hi[i],hi[i+1]];
    p.face(mat,v,color(cap,1.05),v.map(vmap));
  }
  return {rings,lo,hi};
}
// 从走向和竖直方向生成条带，不随相机旋转。可用于场景里的流痕、刃纹或根。
export function cord(p,points,col,size,n=4,opts={}) {
  const {fade=1,mat='grain',...other}=opts;
  return tube(p,points.map((pt,i)=>[...pt.slice(0,3),pt[3]??size*lerp(1,fade,i/(points.length-1))]),col,
    {mat,n,u:Math.min(1,.08+size*6),v:1.34,...other});
}
export function lozenge(p,r,o,s,ink,angle=0,height=1) {
  return stone(p,r,o,s,.66*s*height,s*.92,ink,{n:4,profile:crystal,start:Math.PI/4,yaw:angle,mat:'polish',rough:.02,chip:0,slope:[.079,.017]});
}
// 独立闭合的环壁和盲底。近看有真实深度，暗孔背面永远封闭。
export function hollow(p,r,center,normal,uAxis,outer,ratio,depth,swatch,n=10){
  const dir=unit(normal),u=unit(uAxis),v=unit(cross(dir,u));
  const radial=range(n,j=>r(.85,1.12)),axis=range(n,j=>{
    const angle=j*TAU/n;
    return add(scale(u,Math.cos(angle)*outer*radial[j]),scale(v,Math.sin(angle)*outer*ratio*radial[j]));
  });
  const rim=[[1.07,-depth*.12],[.91,depth*.72],[.63,depth],[.51,depth*.48],[.38,depth*.12]].map(
    ([s,d])=>axis.map(a=>offset(add(center,scale(a,s)),dir,d)));
  for(let i=0;i<n;i++){
    const k=(i+1)%n;
    for(let j=1;j<rim.length;j++){
      const a=rim[j-1],b=rim[j];
      p.quad(a[i],a[k],b[k],b[i],swatch[j-1],'grain',[[i/n,.1],[k/n,.1],[k/n,.22],[i/n,.22]]);
    }
    p.tri(rim.at(-1)[i],rim.at(-1)[k],center,swatch.at(-1));
    const inner=offset(center,dir,-depth*.16);
    p.tri(rim[0][k],rim[0][i],inner,swatch[0]);
  }
}
// 曲脊按多条等距截面起伏。ctrl[i] = [x,z,半宽,高度]，两端和底均封实。
export function bankRidge(p,ctrl,base,tones,{shape,mat='grain',lean=0}={}){
  const levels=shape??[[-1,0],[-.86,.43],[-.46,.87],[0,1],[.48,.78],[.91,.36],[1,0]];
  let dist=0;
  const slices=ctrl.map(([x,z,w,h],i)=>{
    const a=ctrl[Math.max(i-1,0)],b=ctrl[Math.min(i+1,ctrl.length-1)];
    const v=unit([b[1]-a[1],0,a[0]-b[0]]);
    if(i)dist+=Math.hypot(x-a[0],z-a[1]);
    const path=levels.map(([q,t])=>offset([x,base+h*t,z],v,w*(q+t*lean)));
    return {path,dist};
  });
  for(let i=1;i<slices.length;i++){
    const {path:a,dist:u}=slices[i-1],{path:b,dist:v}=slices[i];
    for(let j=1;j<levels.length;j++){
      const y=levels[j-1][0]*.25+.5,z=levels[j][0]*.25+.5;
      const [c,d]=[tones[(j-1)%tones.length],tones[j%tones.length]];
      p.quad(a[j-1],b[j-1],b[j],a[j],[c,c,d,d],mat,[[u,y],[v,y],[v,z],[u,z]]);
    }
    p.quad(a.at(-1),b.at(-1),b[0],a[0],tones[0],mat);
  }
  for(const [j,flip] of [[0,true],[slices.length-1,false]]){
    const a=slices[j].path;
    for(let k=1;k<a.length-1;k++)p.tri(a[0],a[flip?k+1:k],a[flip?k:k+1],tones[k%tones.length],mat);
  }
  return slices;
}
// B31 的 Pen 提供按材质合并。一次微变换只作用于随后增加的顶点。
export function localPen(p,fn) {
  return {
    face(m,pts,...rest){p.face(m,pts.map(fn),...rest);},
    tri(a,b,c,col,m='grain',uv){p.tri(fn(a),fn(b),fn(c),col,m,uv);},
    quad(a,b,c,d,col,m='grain',uv){p.quad(fn(a),fn(b),fn(c),fn(d),col,m,uv);}
  };
}
export function grainType(f,i,r){
  const {key,rock:a,accent:b}=f,choose=list=>pick(r,list);
  switch(key){
    case 'clay':return i%4===0?b[5]:choose([a[3],a[4],a[5],a[6]]);
    case 'slate':return i%7===4?b[3]:choose([a[3],a[4],a[5],a[6]]);
    case 'halite':return i%5===3?b[3]:choose([a[5],a[6],a[7],a[8]]);
    case 'clinker':return i%3?choose([a[3],a[4],a[5],a[6]]):choose([b[3],b[4],b[5]]);
    case 'ore':return i%3===0?choose([b[2],b[4],b[3]]):choose([a[1],a[2],a[4],a[5]]);
    case 'alluvium':return i%2?choose([b[2],b[3],b[4],b[5]]):choose([a[3],a[4],a[5],a[6]]);
    case 'cullet':return i%5===1?b[3]:choose([a[2],a[3],a[4],a[5],a[6]]);
    case 'ash':return i%3===1?b[2]:choose([a[3],a[4],a[5],a[6]]);
    case 'peat':return i%3?choose([a[4],a[5],a[6]]):b[2];
    case 'granite':return i%4===1?b[3]:choose([a[3],a[4],a[5],a[6],a[7]]);
    default:return choose([a[3],a[4],a[5],a[6],a[7]]);
  }
}
export function chip(p,r,f,x,z,s,y=0,i=1,tall=1,ink){
  const {key}=f,c=ink??grainType(f,i,r);
  const k={n:5,profile:grit,rough:.14,slope:[.11,.07],yaw:r(-.72,.75)};
  let w=s,h=s*.52,d=s*r(.5,.89);
  if(key==='slate'||key==='cullet'||key==='clay'&&i%4){
    k.yaw=key==='slate'?.5+r(-.22,.22):r(0,3);
    k.n=key==='clay'?6:5;k.slope=[.36,.02];
    h=s*(key==='slate'?.42:.31);d=s*(key==='clay'?.74:.41);
    if(key==='cullet')k.mat='polish';
  }
  if(key==='halite'){
    k.n=4;k.start=Math.PI*.25;k.rough=.04;d=s*.88;h=s*.69;k.mat='polish';
  }
  if(key==='clinker'&&i%3===0){k.n=4;k.rough=.06;k.start=.71;k.cap='#f6cbb2';}
  if(key==='prism'){k.n=6;k.rough=.072;k.start=.39;k.profile=crystal;h=s*.91;}
  if(key==='alluvium'||key==='granite'||key==='peat'){k.profile=cobble;k.n=6;h=s*.61;}
  if(key==='dune')h=s*.34;
  if(key==='silt')k.mat='polish';
  stone(p,r,[x,y,z],w,h*tall,d,c,k);
}
