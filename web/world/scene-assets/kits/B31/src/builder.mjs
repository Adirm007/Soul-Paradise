import * as T from '/three.module.js';
import {material} from './pigments.mjs';
import {TAU,range,lerp} from './pixel.mjs';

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
const corners=[[0,0],[1,0],[1,1],[0,1]];
const uniform=(c,n)=>Array.isArray(c)?c:Array(n).fill(c);
// 每一层按材质合并为单个网格，保留可撤附件为独立的层。
export class Pen {
  constructor(){this.parts=new Map();}
  face(key,ps,shades='#ffffff',uvs=corners,indices) {
    if(!this.parts.has(key))this.parts.set(key,{pos:[],uv:[],rgb:[],ix:[]});
    const f=this.parts.get(key),base=f.pos.length/3;
    const colors=uniform(shades,ps.length);
    for(let i=0;i<ps.length;i++){
      const c=colors[i].isColor?colors[i]:new T.Color(colors[i]);
      const p=ps[i];
      f.pos.push(p[0],p[1],p[2]);f.uv.push(uvs[i][0],uvs[i][1]);
      f.rgb.push(c.r,c.g,c.b);
    }
    for(const i of indices??(ps.length===3?[0,1,2]:[0,1,2,0,2,3]))f.ix.push(base+i);
  }
  tri(a,b,c,col,m='chalk',uvs){this.face(m,[a,b,c],col,uvs);}
  quad(a,b,c,d,col,m='chalk',uvs){this.face(m,[a,b,c,d],col,uvs);}
  attach(parent,name) {
    for(const [key,f] of this.parts){
      const geo=new T.BufferGeometry();geo.name=name+'/'+key;
      geo.setAttribute('position',new T.Float32BufferAttribute(f.pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(f.rgb,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(f.uv,2));
      geo.setIndex(f.ix);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,material(key));
      mesh.name=geo.name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
    }
    return parent;
  }
}

// 由截面沿折线生成管体，截面沿前一段平行移动，枝条转弯时纹理跟着走。
// 路径为 [x,y,z,半径,可选的第二半径]。木材端面有单独的 UV。
export function tube(p,points,shade,opt={}) {
  const {n=6,mat='chalk',cap=true,tip=cap,base=cap,phase=0,u=1,v=1,off=0,axis,ringTint}=opt;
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
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    for(let j=0;j<n;j++){
      const k=(j+1)%n,s=u*j/n,t=u*(j+1)/n;
      p.quad(a.verts[j],a.verts[k],b.verts[k],b.verts[j],[a.tint,a.tint,b.tint,b.tint],mat,
        [[s,a.v],[t,a.v],[t,b.v],[s,b.v]]);
    }
  }
  for(const [r,end,flip] of [[rings[0],base,true],[rings.at(-1),tip,false]]){
    if(!end)continue;
    const uv=j=>[.5+.45*Math.cos(j*TAU/n+phase),.5+.45*Math.sin(j*TAU/n+phase)];
    const m=typeof end==='string'?end:mat;
    for(let j=0;j<n;j++){
      const k=(j+1)%n,a=flip?k:j,b=flip?j:k;
      p.tri(r.pt,r.verts[a],r.verts[b],end==='oak.end'?'#fff0d8':r.tint,m,[[.5,.5],uv(a),uv(b)]);
    }
  }
  return rings;
}

// 碎石、苔团与土块只用不规则的少量截面。上下界可精确控制。
export function clod(p,center,radii,shade,r,opt={}) {
  const {n=6,profile=[[-1,.54],[-.18,1],[.59,.79],[1,.41]],mat='chalk',rough=.17,turn=r(0,TAU)}=opt;
  const ray=range(n,()=>r(1-rough,1+rough));
  const ring=profile.map(([h,s],k)=>range(n,j=>{
    const a=turn+j*TAU/n+.1*k,x=Math.sin(a)*ray[j]*s,z=Math.cos(a)*ray[j]*s;
    const y=k===0||k===profile.length-1?h:h+r(-rough,rough);
    return add(center,[radii[0]*x,radii[1]*y,radii[2]*z]);
  }));
  const tone=profile.map(([h])=>color(shade,.74+.31*h));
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
export function leaf(p,base,tip,width,shade,axis=up,fold=.15,mat='chalk'){
  const dir=unit(sub(tip,base)),mid=at(base,tip,.48);
  const across=unit(cross(dir,Math.abs(dot(dir,axis))>.994?[1,0,0]:axis));
  const l=offset(mid,across,width),r=offset(mid,across,-width),rib=offset(mid,axis,fold*width);
  const dark=color(shade,.50),bright=color(shade,1.26);
  p.quad(l,tip,rib,base,[shade,bright,bright,dark],mat,[[.32,.25],[.58,0],[.32,0],[0,0]]);
  p.quad(r,base,rib,tip,[color(shade,.72),dark,bright,bright],mat,[[.28,.6],[0,.31],[.28,.31],[.61,.31]]);
}
export function fan(p,o,a,radius,r) {
  // 环带沿帽缘展开。每片菌盖有扇形菌褶、浅色厚唇和起伏的外缘。
  const n=12, tilt=r(-.08,.08);
  function pt(i,k){
    const t=i/n,b=(t-.5)*2.58,w=radius*k*(1+.06*Math.cos(i*1.7)+.035*Math.sin(i*3.1));
    return add(o,radial(a+b*.94,w,radius*(.14*Math.sin(k*2.71)+.052*k*Math.cos(i*1.8)+tilt*(t-.5)-k*k*.16)));
  }
  const outer=range(n+1,i=>pt(i,1));
  const lower=outer.map(v=>offset(v,up,-radius*.105));
  const stem=offset(o,up,-.33*radius);
  for(let i=0;i<n;i++){
    const j=i+1,s=i/n,t=j/n;
    for(const [h,k] of [[.18,.63],[.63,1]]){
      p.quad(pt(i,h),pt(i,k),pt(j,k),pt(j,h),'#ffffff','oak.fan',[[s,h],[s,k],[t,k],[t,h]]);
    }
    p.tri(o,pt(i,.18),pt(j,.18),'#803829');
    p.quad(outer[i],lower[i],lower[j],outer[j],'#f9dea3');
    p.tri(stem,lower[j],lower[i],i%2?'#bb7650':'#dfaa6a');
  }
  for(const j of [0,n]){
    p.quad(o,pt(j,.18),pt(j,.63),stem,'#a95431');
    p.quad(stem,pt(j,.63),outer[j],lower[j],'#e29950');
  }
}
export function fern(p,base,size,a,r,shade='#91a64d',count=6) {
  const f=radial(a,size),q=radial(a+Math.PI*.5,size);
  const pos=t=>offset(add(base,scale(f,t)),up,size*(1.86*t-1.34*t*t));
  const v=range(5,i=>[...pos(i/4),size*(.018-.0028*i)]);
  tube(p,v,'#aea04f',{n:3,cap:false});
  for(let i=0;i<count;i++){
    const t=.15+.71*i/count,b=pos(t),w=.20*Math.sin(Math.PI*(t+.05))+.052;
    for(const s of [-1,1]){
      const end=offset(offset(pos(t+.15),q,w*s),up,size*r(.005,.075));
      leaf(p,b,end,size*.059,color(shade,.6+t*.56),up,.47);
    }
  }
  leaf(p,pos(.83),offset(pos(1),f,.09),size*.058,shade);
}
