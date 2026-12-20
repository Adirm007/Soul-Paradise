// B8027 取自 B5753 v2，后者 复用并适配已验 B31 v1 · src/builder.mjs
import * as T from '/three.module.js';
import {material} from './paints.mjs';
import {TAU,range,lerp} from '../geo/pixel.mjs';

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
      mesh.name=geo.name;mesh.castShadow=!mesh.material.transparent;mesh.receiveShadow=true;mesh.renderOrder=mesh.material.userData.order??0;parent.add(mesh);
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
    const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
    const t=i===0&&opt.baseAxis?opt.baseAxis:unit(sub(next,prev));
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

// 每个开关对应一层，材质只合并到本层。端口作为不绘制的 Object3D 参与世界变换。
export function layer(root,name,draw,tag){
  const g=group(name,root),p=new Pen();
  if(tag)g.userData=tag;
  draw(p,g);p.attach(g,name);return g;
}
export function port(root,name,point,normal,info={}){
  const a=anchor(root,name,point,normal);
  Object.assign(a.userData,info);return a;
}
export function rail(p,path,radii,c,mat='chalk',n=5,opt={}){
  return tube(p,path.map((q,i)=>[...q,typeof radii==='number'?radii:radii[i]]),c,{mat,n,...opt});
}
export function capsule(p,pt,r,c,rnd,opt={}){
  const dims=typeof r==='number'?[r,r,r]:r;
  clod(p,pt,dims,c,rnd,{n:5,rough:.05,profile:[[-1,.43],[0,1],[.74,.74],[1,.31]],...opt});
}
// 以局部 X 顺纹，长边沿 dir，y 为竖向，+Z 为正面。木端单独取横截面。
export function block(p,at,size,c,m='chalk',dir=[1,0,0],bevel=0){
  const [w,h,d]=size,r=[-dir[2],0,dir[0]],b=Math.min(bevel,w*.4,h*.4,d*.4);
  function loop(y,t){
    return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z])=>
       add(offset(offset(at,dir,x*(w/2-t)),r,z*(d/2-t)),[0,y,0]));
  }
  const rings=b?[loop(-h/2,b),loop(-h/2+b,0),loop(h/2-b,0),loop(h/2,b)]:[loop(-h/2,0),loop(h/2,0)];
  const tx=(u,v)=>[[0,0],[0,v],[u,v],[u,0]],l=m==='timber'?2:1;
  p.face(m,rings[0].slice().reverse(),color(c,.61),tx(w/l,d));
  p.face(m,rings.at(-1),c,tx(w/l,d));
  for(let i=0;i<4;i++){
    const j=(i+1)%4,end=m==='timber'&&i%2===0,dx=i%2?w:d;
    for(let k=1;k<rings.length;k++){
      const a=rings[k-1],b=rings[k],q=end?'end':m,t=bevel&&k===3?1.26:k===1&&bevel?.62:.87;
      p.quad(a[i],a[j],b[j],b[i],color(c,t),q,[[0,0],[dx/(end?1:l),0],[dx/(end?1:l),h],[0,h]]);
    }
  }
}
export const plusY=(pt,h)=>[pt[0],pt[1]+h,pt[2]];
export function arc(p,o,rad,start,span,width,c,mat='wake',zScale=1,segments=9,phase=0){
  // 断弧在两头渐细，保留实体的背面。细线不使用与屏幕大小挂钩的 LineBasicMaterial。
  const point=(t,side)=>{
    const a=start+t*span,b=rad*(1+.041*Math.sin(a*5+phase))+(side-.5)*width*(.14+.86*Math.sin(Math.PI*t));
    return add(o,[Math.sin(a)*b,0,Math.cos(a)*b*zScale]);
  };
  for(let i=0;i<segments;i++){
    const s=i/segments,t=(i+1)/segments;
    p.quad(point(s,0),point(s,1),point(t,1),point(t,0),c,mat);
  }
}
