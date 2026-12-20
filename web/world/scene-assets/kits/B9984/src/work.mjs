import * as T from '/three.module.js';
import {material,paints,hash,releasePaint} from './pigment.mjs';
export {T,material,hash};
export const PI=Math.PI,TAU=2*PI,half=PI/2,{cos,sin,sqrt,hypot,abs,min,max}=Math;
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],D=[0,-1,0],O=[0,0,0],S=[-1,1];
export const v=a=>new T.Vector3(...a),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
export const mul=(a,k)=>a.map(x=>x*k),lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
export const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
export const loop=(n,f)=>Array.from({length:n},(_,i)=>f(TAU*i/n,i));
export const group=(name='')=>{const g=new T.Group();g.name=name;return g};
export function put(g,m,p=O,ry=0){m.position.set(...p);m.rotation.y=ry;g.add(m);return m}
export function port(g,name,p=O,out=Y,note=''){
 const m=new T.Object3D();m.name=name;m.userData={port:true,out,note};m.position.set(...p);g.add(m);return m;
}
export function setState(g,state={}){
 g.traverse(m=>{if(m.action)m.action(m,state);if(m.linked)m.linked(state)});
 g.updateMatrixWorld(true);return g;
}
export function combine(name,parts){
 const g=group(name);g.add(...parts);g.state=s=>setState(g,s);return g;
}
const freed=new Set(),privateMats=new Set();
export function discard(g){
 g.traverse(o=>{if(!o.isMesh)return;
   if(freed.delete(o.geometry))o.geometry.dispose();
   if(privateMats.delete(o.material))o.material.dispose();
 });
}
export function releaseResources(){
 for(const geo of freed)geo.dispose();freed.clear();
 for(const m of privateMats)m.dispose();privateMats.clear();releasePaint();
}
// 三个点不共线时取主轴投影，细长件让最长龙骨顺纹，木端面另取年轮。
const align=(p,k)=>k===0?[p[2],p[1]]:k===1?[p[0],p[2]]:[p[0],p[1]];
const pos=(a,b,c,k)=>k===0?[c,b,a]:k===1?[a,c,b]:[a,b,c];
const vec=(a,b,k)=>k===0?[b[2]-a[2],b[1]-a[1]]:k===1?[b[0]-a[0],b[2]-a[2]]:[b[0]-a[0],b[1]-a[1]];
const grain=k=>['oak','pine','nut','bark','hemp'].includes(k);
function mat(p,r){
 const m=new T.Matrix4();
 return m.makeRotationFromEuler(new T.Euler(...r)).setPosition(...p);
}
export class Shop{
 constructor(g,s=9359){this.g=g;this.seed=s;this.pools=new Map();this.m=new T.Matrix4();this.serial=0}
 rand(i=0,j=0){return hash(i,j,this.seed)}
 frame(p,r,f){const old=this.m;this.m=old.clone().multiply(mat(p,r));f(this);this.m=old}
 anchor(k,p,out=Y,note=''){return port(this.g,k,v(p).applyMatrix4(this.m).toArray(),v(out).transformDirection(this.m).toArray(),note)}
 face(k,points,c=1,grainAxis=-1,offset=0,bevel=0){
   const [a,b,d]=points;
   const normal=v(b).sub(v(a)).cross(v(d).sub(v(a)));
   const ns=normal.toArray().map(Math.abs),ax=ns.indexOf(max(...ns));
   if(ns[ax]<1e-12)return;
   if(grainAxis===ax&&['oak','pine','nut'].includes(k))k='end';
   if(!paints[k])throw Error('色板缺项 '+k);
   let pile=this.pools.get(k);
   if(!pile){pile={p:[],uv:[],c:[]};this.pools.set(k,pile)}
   const scale=paints[k][4]/96,swap=grainAxis>=0&&(ax===1?grainAxis===2:grainAxis===1);
   const shade=c*(1+bevel),aUV=align(a,ax);
   const rgb=Array.isArray(c)?c:[shade,shade,shade];
   const ps=points.map(p=>v(p).applyMatrix4(this.m).toArray());
   const uv=points.map(p=>{let [u,t]=align(p,ax);if(swap)[u,t]=[t,u];return [u*scale+offset,t*scale+offset*.487]});
   for(let i=2;i<points.length;i++)for(const j of [0,i-1,i]){
     pile.p.push(...ps[j]);pile.uv.push(...uv[j]);pile.c.push(...rgb);
   }
 }
 // 挤出任意平面多边形。截面按正面 XY、上面 XZ 或侧面 ZY 给出。
 poly(k,poly,lo,hi,axis=2,c=1,ga=-1){
   const pts=poly.map(([a,b])=>new T.Vector2(a,b)),faces=T.ShapeUtils.triangulateShape(pts,[]);
   const p=poly.map(([x,y])=>pos(x,y,lo,axis)),q=poly.map(([x,y])=>pos(x,y,hi,axis));
   const ofs=this.rand(++this.serial,73);
   for(const tri of faces){this.face(k,tri.map(i=>p[i]),c,ga,ofs);this.face(k,tri.map(i=>q[i]).reverse(),c,ga,ofs)}
   for(let j=0;j<p.length;j++){const n=(j+1)%p.length;this.face(k,[p[j],p[n],q[n],q[j]],c,ga,ofs)}
 }
 // 倒棱面与暗面分开。末参数为顺纹方向。
 b(k,p,size,e=.005,c=1,ga=-1){
   const h=size.map(t=>t*.5),r=max(0,min(e,...h.map(t=>t*.75)));
   if(h.some(t=>!(t>0)))throw Error('无厚度 '+k+' '+size);
   if(ga<0&&grain(k))ga=h.indexOf(max(...h));
   const off=this.rand(++this.serial,71),corner=(i,s,j,t,l,u,ri=0,rj=0,rl=0)=>{
     const v=p.slice();v[i]+=s*(h[i]-ri);v[j]+=t*(h[j]-rj);v[l]+=u*(h[l]-rl);return v};
   for(let i=0;i<3;i++){
     const j=(i+1)%3,l=(i+2)%3;
     for(const s of S){
       const f=(t,u)=>corner(i,s,j,t,l,u,0,r,r);
       this.face(k,[f(-1,-1),f(1,-1),f(1,1),f(-1,1)],c,ga,off);
       if(!r)continue;
       for(const t of S){
         const a=u=>corner(i,s,j,t,l,u,0,r,r),b=u=>corner(i,s,j,t,l,u,r,0,r);
         this.face(k,[a(-1),a(1),b(1),b(-1)],c,ga,off,.13);
         if(i===0)for(const u of S)this.face(k,[a(u),b(u),corner(i,s,j,t,l,u,r,r,0)],c,ga,off,.19);
       }
     }
   }
 }
 // 绕轴回转。轮廓是偏心量、高度方向半径对，允许返回内壁与凹底。
 lathe(k,p,profile,n=10,axis=1,c=1,start=0){
   const o=this.rand(++this.serial,30),rows=profile.map(([a,r])=>loop(n,t=>add(p,pos(cos(t+start)*r,sin(t+start)*r,a,axis))));
   for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
     const z=(i+1)%n,a=rows[j-1],b=rows[j];
     const poly=profile[j-1][1]===0?[a[i],b[z],b[i]]:profile[j][1]===0?[a[i],a[z],b[i]]:[a[i],a[z],b[z],b[i]];
     this.face(k,poly,c,axis,o);
   }
 }
 cyl(k,p,r,h,axis=1,c=1,n=10,rt=r){
   this.lathe(k,p,[[-h/2,0],[-h/2,r],[h/2,rt],[h/2,0]],n,axis,c,PI/n);
 }
 ring(k,p,r,w,axis=2,c=1,n=16,h=w){
   this.lathe(k,p,[[-h/2,r-w/2],[-h/2,r+w/2],[h/2,r+w/2],[h/2,r-w/2],[-h/2,r-w/2]],n,axis,c);
 }
 beam(k,a,b,w,h=w,e=.003,c=1,ref=Y){
   const dir=v(b).sub(v(a)),len=dir.length();if(len<1e-8)return;
   const x=dir.normalize(),t=v(ref);
   if(abs(t.dot(x))>.995)t.set(0,0,1);
   const z=x.clone().cross(t).normalize(),y=z.clone().cross(x).normalize();
   const old=this.m;this.m=old.clone().multiply(new T.Matrix4().makeBasis(x,y,z).setPosition(...lerp(a,b,.5)));
   this.b(k,O,[len,h,w],e,c,0);this.m=old;
 }
 rod(k,a,b,r,t=r,c=1,n=7){
   const dir=v(b).sub(v(a)),len=dir.length();if(len<1e-8)return;
   const old=this.m;this.m=old.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(
     new T.Quaternion().setFromUnitVectors(v(Y),dir.normalize())).setPosition(...lerp(a,b,.5)));
   this.cyl(k,O,r,len,1,c,n,t);this.m=old;
 }
 wire(k,pts,r,c=1,n=6){
   const o=this.rand(++this.serial,51);
   let normal;
   const rows=pts.map((p,i)=>{
     const d=v(pts[min(i+1,pts.length-1)]).sub(v(pts[max(i-1,0)])).normalize();
     if(!normal||abs(normal.dot(d))>.98)normal=v(abs(d.y)>.9?X:Y);
     const back=normal.clone().cross(d).normalize();normal=d.clone().cross(back).normalize();
     const radius=typeof r==='function'?r(i/(pts.length-1)):r;
     return loop(n,t=>v(p).addScaledVector(normal,cos(t)*radius).addScaledVector(back,sin(t)*radius).toArray());
   });
   for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
     const a=rows[j-1],b=rows[j],z=(i+1)%n;this.face(k,[a[i],a[z],b[z],b[i]],c,-1,o);
   }
   this.face(k,rows[0],c);this.face(k,rows.at(-1),c);
 }
 // 切面块体，半径按三轴分别给出。底脚压在指定面，包含背面。
 rock(k,p,r,c=1,n=7,rough=.19){
   const seed=++this.serial,s=(a,b)=>1-rough*(this.rand(seed+a,b)-.25);
   const rows=[[-1,.61],[-.28,1],[.54,.85],[1,.47]].map(([dy,f],j)=>loop(n,(a,i)=>{
     const t=a+(seed%9)*.91+(j%2)*.17;
     return add(p,[cos(t)*r[0]*f*s(i,j+1),dy*r[1],sin(t)*r[2]*f*s(i,j+4)]);
   }));
   for(let j=1;j<4;j++)for(let i=0;i<n;i++){
     const u=(i+1)%n,a=rows[j-1],b=rows[j];this.face(k,[a[i],a[u],b[u],b[i]],c*(.84+j*.066),-1,seed*.092);
   }
   this.face(k,rows[0],c*.74);this.face(k,rows[3],c*1.13);
 }
 // 闭合器物，足圈、唇、内壁和底腔在同一个轮廓上。
 jar(k,p,r,h,c=1){
   this.lathe(k,p,[[0,0],[0,.64],[.07,.65],[.14,.56],[.46,1],[.7,.94],[.85,.5],[.92,.52],[.96,.64],[1,.59],[1,.43],[.88,.39],[.67,.84],[.47,.9],[.17,.46],[.17,0]].map(([t,a])=>[t*h,a*r]),12,1,c);
 }
 layer(name,p,action,fn,opt={}){
   const g=group(name);g.applyMatrix4(this.m.clone().multiply(new T.Matrix4().makeTranslation(...p)));
   this.g.add(g);g.action=action;g.userData={...opt,axisBase:p};
   const b=new Shop(g,this.seed+this.serial++);fn(b,g);b.finish(opt);return g;
 }
 finish({glow=false,film=false}={}){
   for(const [k,{p,c,uv}] of this.pools){
     const a=new T.BufferGeometry();
     a.setAttribute('position',new T.Float32BufferAttribute(p,3));a.setAttribute('color',new T.Float32BufferAttribute(c,3));
     a.setAttribute('uv',new T.Float32BufferAttribute(uv,2));a.computeVertexNormals();a.computeBoundingBox();a.computeBoundingSphere();
     freed.add(a);
     let m=material(k);
     if(glow||film){
       m=m.clone();privateMats.add(m);
       if(glow){m.emissive.set(0xffab55);m.emissiveMap=m.map;m.emissiveIntensity=0}
       if(film){m.transparent=true;m.depthWrite=false;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1}
     }
     const mesh=new T.Mesh(a,m);mesh.name=this.g.name+'/'+k;
     mesh.castShadow=!m.transparent;mesh.receiveShadow=true;if(m.transparent)mesh.renderOrder=film?5:3;
     this.g.add(mesh);
   }
   this.pools.clear();return this.g;
 }
}
export function build(name,opts,fn){
 const g=group(name),seed=opts.seed??9359,b=new Shop(g,seed);
 g.userData={asset:name,seed};port(g,'root',O,D,'局部装配原点');
 fn(b,g);b.finish();g.state=s=>setState(g,s);
 return setState(g,opts);
}
export function hideable(b,name,fn,field='decor'){
 return b.layer(name,O,(o,s)=>o.visible=s[field]!==false,fn,{field});
}
export function emissive(b,name,fn,field='lit'){
 return b.layer(name,O,(o,s)=>{
   o.visible=!!s[field];
   for(const m of o.children)if(m.isMesh)m.material.emissiveIntensity=o.visible?clamp(Number(s[field]),0,1):0;
 },fn,{glow:true,field});
}
export function arch(b,k,cx,y,z,r,t,depth,n=11,angle=PI,side=0,stretch=1){
 for(let i=0;i<n;i++){
   const a=side+angle*i/n+.002,d=side+angle*(i+1)/n-.002;
   const pt=(q,v)=>[cx+cos(q)*v,y+sin(q)*v*stretch];
   const key=i===(n-1)/2,th=t*(key?1.14:1);
   b.poly(k,[pt(a,r),pt(a,r+th),pt(d,r+th),pt(d,r)],z-depth/2-(key?.014:0),z+depth/2+(key?.014:0),2,key?1.23:.86+.22*b.rand(i,75));
 }
}
export function gear(b,k,p,r,n,axis=2,c=1){
 const h=r*.22;
 b.cyl(k,p,.26*r,h*1.5,axis,c,10);b.ring(k,p,.815*r,.17*r,axis,c,n*2,h);
 for(let i=0;i<n;i++){
   const a=i*TAU/n,rot=axis===2?[0,0,a]:axis===1?[-half,0,a]:[0,half,a];
   b.frame(p,rot,q=>{
     q.b(k,[r*.94,0,0],[r*.21,r*2.59/n,h*.91],.006,c);
     if(i%2===0)q.b(k,[r*.47,0,0],[.59*r,r*.087,h*.78],.004,c*.89);
   });
 }
}
export function bricks(b,k,x,y,z,w,h,d,rows=4,len=.39){
 b.b('seam',[x,y+h/2,z],[w-.009,h-.009,d*.86],.003);
 for(let j=0;j<rows;j++){
   let x0=0,i=0;
   while(x0<w-.0001){
     let l=min(w-x0,(j%2===1&&!i?.63:1)*len*(.87+.24*b.rand(i,j)));
     if(w-x0-l<.155)l=w-x0;
     b.b(k,[x-w/2+x0+l/2,y+h*(j+.5)/rows,z],[l-.004,h/rows-.006,d*(.93+.07*b.rand(i,j+16))],.012,.83+.35*b.rand(i,j+71));
     x0+=l;i++;
   }
 }
}
