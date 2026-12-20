// 基于 FOR-01 v1 (B31) 的 Pen、平移截面、土块与折叶。按不透明件和玻璃分别合批。
import * as T from '/three.module.js';
import {material,pigmentUV} from './materials.mjs';
import {TAU,range,lerp,clamp,rand} from './pixel.mjs';

export const add=(p,q)=>[p[0]+q[0],p[1]+q[1],p[2]+q[2]];
export const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];
export const scale=(p,k)=>[p[0]*k,p[1]*k,p[2]*k];
export const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
export const cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
export const len=p=>Math.hypot(p[0],p[1],p[2]);
export const unit=p=>scale(p,1/(len(p)||1));
export const offset=(p,d,k)=>add(p,scale(d,k));
export const at=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t),lerp(p[2],q[2],t)];
export const radial=(a,r=1,y=0)=>[Math.sin(a)*r,y,Math.cos(a)*r];
export const up=[0,1,0];
export const color=(c,k=1)=>new T.Color(c).multiplyScalar(k);
export const lerpColor=(a,b,t)=>color(a).lerp(color(b),t);
export const pick=(r,a)=>a[Math.min(a.length-1,Math.floor(r(0,a.length)))];
export function group(name,parent) {
  const g=new T.Group();g.name=name;parent?.add(g);return g;
}
export function anchor(g,name,point,normal=up){
  const a=new T.Object3D();a.name=name;a.position.set(...point);
  a.userData.normal=normal;g.add(a);return a;
}
export {T,TAU,range,lerp,clamp,rand};
export const {PI,sin,cos,sqrt,hypot,abs,min,max,atan2,pow}=Math;
export const both=[-1,1],east=[1,0,0],front=[0,0,1],U=up,X=east,Z=front;
const tints=new Map();
export function ink(t){
  if(t?.isColor)return t;
  if(!tints.has(t))tints.set(t,typeof t==='number'?new T.Color(t,t,t):new T.Color(t));
  return tints.get(t);
}
export const lit=(shade,k)=>ink(shade).clone().multiplyScalar(k);
const corners=[[0,0],[1,0],[1,1],[0,1]];
const uniform=(c,n)=>Array.isArray(c)?c:Array(n).fill(c);
// 每一层按材质合并为单个网格，保留可撤附件为独立的层。
export class Pen {
  constructor({lod=false}={}){this.parts=new Map();this.lod=lod;this.paints=new Set();}
  face(key,ps,shades='#ffffff',uvs=corners,indices) {
    this.paints.add(key);const id=key;key=key==='glass'?'glass':'solid';
    if(!this.parts.has(key))this.parts.set(key,{pos:[],uv:[],rgb:[],ix:[]});
    const f=this.parts.get(key),base=f.pos.length/3;
    const colors=uniform(shades,ps.length);
    for(let i=0;i<ps.length;i++){
      const c=ink(colors[i]);
      const p=ps[i];
      f.pos.push(p[0],p[1],p[2]);f.uv.push(...pigmentUV(id,uvs[i][0],uvs[i][1]));
      f.rgb.push(c.r,c.g,c.b);
    }
    for(const i of indices??(ps.length===3?[0,1,2]:[0,1,2,0,2,3]))f.ix.push(base+i);
  }
  tri(a,b,c,col,m='salt',uvs){this.face(m,[a,b,c],col,uvs);}
  quad(a,b,c,d,col,m='salt',uvs){this.face(m,[a,b,c,d],col,uvs);}
  attach(parent,name) {
    for(const [key,f] of this.parts){
      const geo=new T.BufferGeometry();geo.name=name+'/'+key;
      geo.setAttribute('position',new T.Float32BufferAttribute(f.pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(f.rgb,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(f.uv,2));
      geo.setIndex(f.ix);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,material(key));
      mesh.name=geo.name;mesh.castShadow=key!=='glass';mesh.receiveShadow=true;mesh.userData.surface=key;parent.add(mesh);
    }
    parent.userData.paints=[...this.paints];return parent;
  }
}

// 由截面沿折线生成管体，截面沿前一段平行移动，枝条转弯时纹理跟着走。
// 路径为 [x,y,z,半径,可选的第二半径]。木材端面有单独的 UV。
export function tube(p,points,shade,opt={}) {
  const {n=6,mat='salt',cap=true,tip=cap,base=cap,phase=0,u=1,v=1,off=0,axis,ringTint}=opt;
  let d=0,normal=axis;
  const rings=points.map((pt,i)=>{
    const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],t=unit(sub(next,prev));
    if(!normal||Math.abs(dot(t,normal))>.994)normal=Math.abs(t[1])>.82?[1,0,0]:up;
    const side=unit(cross(t,normal));normal=unit(cross(side,t));
    if(i)d+=len(sub(pt,prev));
    const verts=range(n,j=>{
      const a=TAU*j/n+phase;
      return offset(offset(pt,normal,pt[3]*Math.cos(a)),side,(pt[4]??pt[3])*Math.sin(a));
    });
    return {pt,verts,v:off+v*d,tint:ringTint?ringTint[i]:shade};
  });
  const factor=Math.max(1,rings.at(-1).v);
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    for(let j=0;j<n;j++){
      const k=(j+1)%n,s=u*j/n,t=u*(j+1)/n;
      p.quad(a.verts[j],a.verts[k],b.verts[k],b.verts[j],[a.tint,a.tint,b.tint,b.tint],mat,
        [[s,a.v/factor],[t,a.v/factor],[t,b.v/factor],[s,b.v/factor]]);
    }
  }
  for(const [r,end,flip] of [[rings[0],base,true],[rings.at(-1),tip,false]]){
    if(!end)continue;
    const uv=j=>[.5+.45*Math.cos(j*TAU/n+phase),.5+.45*Math.sin(j*TAU/n+phase)];
    const m=typeof end==='string'?end:mat;
    for(let j=0;j<n;j++){
      const k=(j+1)%n,a=flip?k:j,b=flip?j:k;
      p.tri(r.pt,r.verts[a],r.verts[b],end==='rings'?'#fff0d8':r.tint,m,[[.5,.5],uv(a),uv(b)]);
    }
  }
  return rings;
}

// 碎石、苔团与土块只用不规则的少量截面。上下界可精确控制。
export function clod(p,center,radii,shade,r,opt={}) {
  const {n=6,profile=[[-1,.54],[-.18,1],[.59,.79],[1,.41]],mat='salt',rough=.17,turn=r(0,TAU)}=opt;
  const ray=range(n,()=>r(1-rough,1+rough));
  const ring=profile.map(([h,s],k)=>range(n,j=>{
    const a=turn+j*TAU/n+.1*k,x=Math.sin(a)*ray[j]*s,z=Math.cos(a)*ray[j]*s;
    const y=k===0||k===profile.length-1?h:h+r(-rough,rough);
    return add(center,[radii[0]*x,radii[1]*y,radii[2]*z]);
  }));
  const tone=profile.map(([h])=>lit(shade,.83+.31*h));
  for(let k=1;k<ring.length;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,a=ring[k-1],b=ring[k];
    p.quad(a[i],a[j],b[j],b[i],[tone[k-1],tone[k-1],tone[k],tone[k]],mat,
      [[i/n,.1*k],[(i+1)/n,.1*k],[(i+1)/n,.1*k+.29],[i/n,.1*k+.29]]);
  }
  for(let i=1;i<n-1;i++){
    p.tri(ring[0][0],ring[0][i+1],ring[0][i],tone[0],mat);
    p.tri(ring.at(-1)[0],ring.at(-1)[i],ring.at(-1)[i+1],tone.at(-1),mat);
  }
}
export function leaf(p,base,tip,width,shade,axis=up,fold=.15,mat='salt'){
  const dir=unit(sub(tip,base)),mid=at(base,tip,.48);
  const across=unit(cross(dir,Math.abs(dot(dir,axis))>.994?[1,0,0]:axis));
  const l=offset(mid,across,width),r=offset(mid,across,-width),rib=offset(mid,axis,fold*width);
  const dark=lit(shade,.50),bright=lit(shade,1.26);
  p.quad(l,tip,rib,base,[shade,bright,bright,dark],mat,[[.32,.25],[.58,0],[.32,0],[0,0]]);
  p.quad(r,base,rib,tip,[lit(shade,.72),dark,bright,bright],mat,[[.28,.6],[0,.31],[.28,.31],[.61,.31]]);
}

// 梁的轴为 a → b，高度优先对齐 axis，长面沿纹，截面截取年轮。
export function beam(p,m,a,b,w,h=w,shade=1,bevel=.008,axis=U) {
 const t=unit(sub(b,a)),d=len(sub(b,a));
 if(!d||w<=0||h<=0)throw Error('梁尺寸无效 '+[a,b,w,h]);
 const fixed=abs(dot(t,axis))>.998?(abs(t[2])<.8?Z:X):axis;
 const x=unit(cross(fixed,t)),y=unit(cross(t,x));
 const A=w/2,B=h/2,l=p.lod?0:min(bevel,A*.78,B*.78);
 const contour=l?[[-A+l,-B],[A-l,-B],[A,-B+l],[A,B-l],[A-l,B],[-A+l,B],[-A,B-l],[-A,-B+l]]:[[-A,-B],[A,-B],[A,B],[-A,B]];
 const rim=q=>contour.map(([u,v])=>offset(offset(q,x,u),y,v)),r=rim(a),s=rim(b),n=r.length;
 const end=['oak','bark','willow'].includes(m)?'rings':m;
 for(let i=0;i<n;i++){
   const j=(i+1)%n,mid=(contour[i][1]+contour[j][1])/h;
   const v=i*.183%1*.35,scaleV=min(.62,1.1*len(sub(r[i],r[j]))),long=min(1,d*.75),q=(1-long)*(.37*i%1);
   const c=lit(shade,(l&&i%2?1.32:1)*(.93+mid*.13));
   p.quad(r[i],r[j],s[j],s[i],c,m,[[q,v],[q,v+scaleV],[q+long,v+scaleV],[q+long,v]]);
 }
 const uv=i=>[.5+contour[i][0]/w,.5+contour[i][1]/h];
 for(let i=1;i<n-1;i++){
   p.tri(r[0],r[i+1],r[i],lit(shade,.88),end,[uv(0),uv(i+1),uv(i)]);
   p.tri(s[0],s[i],s[i+1],shade,end,[uv(0),uv(i),uv(i+1)]);
 }
}
export function box(p,m,x,y,z,w,h,d,shade=1,bevel=.007){
 if(w>=max(h,d))return beam(p,m,[x-w/2,y,z],[x+w/2,y,z],d,h,shade,bevel);
 if(h>=d)return beam(p,m,[x,y-h/2,z],[x,y+h/2,z],w,d,shade,bevel,Z);
 return beam(p,m,[x,y,z-d/2],[x,y,z+d/2],w,h,shade,bevel);
}
export function cord(p,m,points,r,shade=1,n=6,cap=true){
 const R=typeof r==='function'?r:()=>r;
 return tube(p,points.map((v,i)=>[...v.slice(0,3),R(i,points.length)]),shade,
   {n:p.lod?min(n,5):n,mat:m,cap,u:min(1,TAU*R(0,points.length)*1.5),v:m==='twine'?1.8:.8});
}
export function pin(p,m,a,b,r,shade=1,n=8,r2=r){
 return tube(p,[[...a,r],[...b,r2]],shade,{mat:m,n:p.lod?min(n,7):n,u:min(1,TAU*r),v:1.4});
}
export function stud(p,q,axis,r=.023,m='brass',shade=1){
 const a=unit(axis);
 if(!p.lod)pin(p,'pitch',offset(q,a,-r*.37),offset(q,a,r*.23),r*1.2,.85,7);
 pin(p,m,offset(q,a,-r*.14),offset(q,a,.73*r),r,shade,7,r*.7);
}
// 空心件。两端中心 d1,d2 定轴，内壁、外壁和两端密封环口均独立铺色。
export function sleeve(p,m,d1,d2,ro,ri,shade=1,n=16,{r2=ro,i2=ri,inside=m,phase=0,axis}={}){
 const t=unit(sub(d2,d1)),e=axis|| (abs(dot(t,U))>.8?X:U),a=unit(cross(e,t)),b=cross(t,a);
 const ring=(d,r)=>range(n,j=>offset(offset(d,a,r*sin(TAU*j/n+phase)),b,r*cos(TAU*j/n+phase)));
 const A=ring(d1,ro),B=ring(d2,r2),C=ring(d2,i2),D=ring(d1,ri);
 for(let i=0;i<n;i++){
   const j=(i+1)%n,uv=[[i/n,0],[i/n,1],[(i+1)/n,1],[(i+1)/n,0]];
   p.quad(A[i],B[i],B[j],A[j],shade,m,uv);
   p.quad(B[i],C[i],C[j],B[j],lit(shade,1.21),m,uv);
   p.quad(C[i],D[i],D[j],C[j],lit(shade,.55),inside,uv);
   p.quad(D[i],A[i],A[j],D[j],lit(shade,.81),m,uv);
 }
}
export function hoop(p,m,center,axis,r,w,shade=1,n=18){
 const t=unit(axis),a=unit(cross(abs(t[1])>.8?X:U,t)),b=cross(t,a);
 cord(p,m,range(n+1,j=>offset(offset(center,a,r*sin(TAU*j/n)),b,r*cos(TAU*j/n))),w,shade,6,false);
}
export function plate(p,m,top,bottom,shade=1,{sides=m,back=m,uv,sideGain=.76,backGain=.61}={}){
 const n=top.length;
 for(let i=0;i<n;i++){
   const j=(i+1)%n,d=len(sub(top[i],top[j])),h=len(sub(top[i],bottom[i]));
   const a=m==='straw'?min(1,d*2):min(1,d*.82),b=m==='straw'?min(1,h*2):min(1,h*.92);
   p.quad(top[i],bottom[i],bottom[j],top[j],lit(shade,sideGain),typeof sides==='function'?sides(i):sides,[[0,b],[0,0],[a,0],[a,b]]);
 }
 for(let i=1;i<n-1;i++){
   const faces=[0,i,i+1],rev=[0,i+1,i];
   p.face(m,faces.map(j=>top[j]),shade,uv?faces.map(j=>uv[j]):undefined);
   p.face(back,rev.map(j=>bottom[j]),lit(shade,backGain),uv?rev.map(j=>uv[j]):undefined);
 }
}
// 参数壳以 u 向东、v 向北建面，四边有侧截面，不产生开口的单层反面。
export function skin(p,m,nx,nz,point,thick,shade=1,opt={}){
 const {back=m,sides=m,uv=(u,v)=>[u,v],edge=.79,under=.68}=opt;
 const g=range(nz+1,j=>range(nx+1,i=>{
   const u=i/nx,v=j/nz,a=point(u,v);
   return {a,b:typeof thick==='function'?thick(u,v,a):offset(a,U,-thick),q:uv(u,v)};
 }));
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const h=[g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]];
   const c=typeof shade==='function'?shade(i,j):shade;
   p.face(m,h.map(s=>s.a),c,h.map(s=>s.q));
   const r=[h[3],h[2],h[1],h[0]];
   p.face(back,r.map(s=>s.b),lit(c,under),r.map(s=>s.q));
   for(const [k,outer] of [j===0,i===nx-1,j===nz-1,i===0].entries()){
     if(!outer)continue;
     const a=h[k],b=h[(k+1)%4],d=len(sub(a.a,b.a)),w=len(sub(a.a,a.b));
     const u=(k%2?j:i)*d,span=min(1,d),top=min(1,w*1.43),start=min(1-span,u%1);
     p.quad(a.a,a.b,b.b,b.a,lit(c,edge),typeof sides==='function'?sides(k):sides,[[start,top],[start,0],[start+span,0],[start+span,top]]);
   }
 }
}

// 所有根节点共享机器可读的安装信息。标记为空节点，不增加几何或调用。
export function rootPart(name,opt={},extra={}){
 const root=group(name);
 root.userData={part:name,version:1,seed:opt.seed??1785,lod:opt.lod?'map':'near',anchors:{},...extra};
 return root;
}
export function port(root,id,point,normal=U,role='接合'){
 const n=unit(normal);
 const a=anchor(root,id,point,n);a.userData.role=role;
 root.userData.anchors[id]={point:point.slice(),normal:n,role};
 return a;
}
export function place(parent,o,x=0,y=0,z=0,angle=0){
 parent?.add(o);o.position.set(x,y,z);o.rotation.y=angle;return o;
}
export const bounds=o=>new T.Box3().setFromObject(o,true);
const old=new WeakMap();
export function fade(root,k=1){
 k=clamp(k);root.visible=k>0;
 root.traverse(o=>{
   if(!o.isMesh)return;
   if(!old.has(o))old.set(o,[o.material,o.castShadow]);
   const [m,s]=old.get(o);
   if(o.material!==m)o.material.dispose();
   o.material=m;o.castShadow=k===1&&s;
   if(k>0&&k<1){
     const ghost=m.clone();ghost.transparent=true;ghost.opacity=m.opacity*k;ghost.depthWrite=false;ghost.forceSinglePass=true;
     o.material=ghost;
   }
 });
 return root;
}
export function release(root){
 root.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(old.has(o)&&old.get(o)[0]!==o.material)o.material.dispose()}});
}
