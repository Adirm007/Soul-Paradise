// 装配通用量尺。世界轴为 X 东、Y 上、Z 南，单位为格。
import {T,Kit,add,sub,mul,unit,len,steps,circle,chamfer,O,X,Y,Z,NY,TAU,rot,socket} from './kit.mjs';
export const PI=Math.PI;
export const pair=[-1,1];
export const even=(n,w=2,c=0)=>steps(n,i=>c+w*((i+.5)/n-.5));
export const polarAt=(o,r,a,y=0)=>add(o,[r*Math.cos(a),y,r*Math.sin(a)]);
export const axis=(k,name,point,normal,role)=>socket(name,point,normal,role);
export function place(parent,child,at=O,yaw=0){
  child.position.set(...at);child.rotation.y=yaw;parent.add(child);return child;
}
export function group(name,parent,at=O){
  const g=new T.Group();g.name=name;g.position.set(...at);if(parent)parent.add(g);return g;
}
export function addPort(parent,p){
  const mark=new T.Object3D();mark.name='@'+p.name;mark.position.set(...p.p);
  mark.userData={normal:p.n,role:p.kind};parent.add(mark);return mark;
}
export function drawLayer(k,name,draw,offset=O,rotation=O,visible=true){
  k.layer(name,draw);
  const g=k.layers.at(-1);g.position.set(...offset);g.rotation.set(...rotation);g.visible=visible;
  return g;
}
// 灌铸件和木料在同一图元内按材质并网。刨边留给受力面，手掌以下的横档用矩形截面。
export function tube(k,m,points,r,t=1,n=6,guide=Z,options={}){
  const radii=Array.isArray(r)?r:points.map(()=>r);
  k.sweep(m,points.map((p,i)=>[...p,radii[i]/radii[0]]),circle(0,0,radii[0],n,PI/n),t,guide,options);
}
export function lace(k,a,b,sag=.05,r=.013,m='rope',ink=1,n=6){
  const p=steps(n+1,i=>{
    const u=i/n;return add(add(a,sub(b,a),u),Y,-4*sag*u*(1-u));
  });
  tube(k,m,p,r,ink,5,Math.abs(b[2]-a[2])>.4?X:Z);
}
export function rock(k,m,pos,w,h,d,t=1,n=6,far=false){
  const f=k.random(.02,.42),r=steps(n,i=>f+TAU*(i+k.random(-.155,.155))/n);
  const rim=r.map(a=>[Math.cos(a)*k.random(.82,1),-Math.sin(a)*k.random(.82,1)]);
  const at=(y,b,u=0)=>rim.map(([x,z])=>add(pos,[(x*b+u)*w/2,y*h,z*d*b/2]));
  const rings=far?[at(0,1),at(1,.63,.06)]:[at(0,.81),at(.43,1),at(1,.66,.09)];
  k.loft(m,rings,t,{tones:far?[.61,1.1]:[.5,.86,1.19]});
}
export function vessel(k,m,x,y,z,shape,t=1,n=14,phase=PI/n){
  k.spin(m,shape.map(([r,v,f=1,key])=>[r,v,mul(t,f),key]),n,phase,[x,y,z]);
}
export function upright(k,x,y,z,h,w=.084,m='oak',ink=1){
  k.block(m,x,y+h*.5,z,w,h,w,.007,ink,1);
}
export function studs(k,points,m='iron',r=.016,dir=Y,t=1.28){
  for(const p of points)k.bolt(...p,r,dir,m,t);
}
export function cords(k,x,y,z,r,h,n,mat='rope',ink=1){
  for(let i=0;i<n;i++)k.band(mat,y+i*h/n,h/n*.9,r,.016,ink*(i%2?.91:1.08),10,[x,0,z]);
}
export function halfArc(k,m,c,rx,ry,rad,ink=1,n=10,side=Z){
  const arc=steps(n+1,i=>add(add(c,side===Z?X:Z,rx*Math.cos(i*PI/n)),Y,ry*Math.sin(i*PI/n)));
  tube(k,m,arc,rad,ink,6,side);
}
// 布片按经纬走向分条，正反两面分色，四边收口。控制点可以随曲面改变。
// dir 设 -1 时翻转外表。底层沿 inner 偏移，透明只用于施加在玻璃和汁液上的局部材质。
export function cloth(k,m,fn,cols,rows,inner=[0,-.012,0],ink=1,dir=1){
  const grid=steps(rows+1,j=>steps(cols+1,i=>fn(i/cols,j/rows)));
  const uv=grid.map((row,j)=>row.map((p,i)=>[
    len(sub(row.at(-1),row[0]))*i/cols,len(sub(grid.at(-1)[i],grid[0][i]))*j/rows]));
  const face=(a,b,c,d,paint,sign,back=false)=>{
    const q=[a,b,c,d];if(sign<0)q.reverse();
    k.face(m,q.map(([i,j])=>add(grid[j][i],inner,back?1:0)),q.map(([i,j])=>uv[j][i]),paint);
  };
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const pts=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
    face(...pts,ink,dir);face(...pts,mul(ink,.59),-dir,true);
  }
  const edge=(a,b)=>{
    const l=len(sub(b,a)),v=len(inner);
    const q=[a,add(a,inner),add(b,inner),b];if(dir<0)q.reverse();
    k.face(m,q,[[0,0],[0,v],[l,v],[l,0]],mul(ink,1.31));
  };
  for(let i=0;i<cols;i++){edge(grid[0][i],grid[0][i+1]);edge(grid[rows][i+1],grid[rows][i]);}
  for(let j=0;j<rows;j++){edge(grid[j+1][0],grid[j][0]);edge(grid[j][cols],grid[j+1][cols]);}
}
export function tripod(k,h,r,top=.04,m='oak',span=.065,tilt=PI/2,ink=1){
  const pts=[];
  for(let i=0;i<3;i++){
    const a=tilt+TAU*i/3,p=polarAt(O,r,a),q=polarAt(O,top,a,h);
    k.rod(m,p,q,span/2,ink,7,span*.41);pts.push(p);
  }
  cords(k,0,h-.071,0,top+span*.7,.071,3);
  return pts;
}
export function planks(k,x,y,z,w,d,h,n,t=1,along=0,far=false){
  const s=along===0?d/n:w/n;
  for(let j=0;j<n;j++){
    const a=(j-(n-1)*.5)*s;
    k.block('oak',x+(along===0?0:a),y-h/2,z+(along===0?a:0),
      along===0?w:s-.004,h,along===0?s-.004:d,far?0:.004,
      mul(t,k.random(.85,1.18)),along);
  }
}
export function rangeCheck(x,a=0,b=1,label='参数'){
  if(!Number.isFinite(x)||x<a||x>b)throw RangeError(label+' 取 '+a+' 至 '+b);
  return x;
}
