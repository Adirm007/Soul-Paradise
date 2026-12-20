// 以已验 WAL-01A v1（B505）的构造器为基础。尺度为格。几何在建模时直接合到局部坐标，每个可拆层按材质各一份缓冲。
import * as T from '/three.module.js';
import {materials,tile,uv} from './materials.mjs';
export const TAU=2*Math.PI,S=[-1,1],X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0];
const {hypot,max,min,abs,cos,sin,PI}=Math;
export const clamp=(x,a=0,b=1)=>max(a,min(b,x));
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mul=(a,x)=>[a[0]*x,a[1]*x,a[2]*x];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>hypot(...a);
export const norm=a=>mul(a,1/(len(a)||1));
export const lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
export const points=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
export const circle=(n,fn,angle=0)=>Array.from({length:n},(_,i)=>fn(TAU*i/n+angle,i));
export const tone=(a=1,f=1)=>typeof a==='number'?[a*f,a*f,a*f]:mul(a,f);
export const rng=(s=1)=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
export function group(name,ports={},extra={}) {
  const root=new T.Group();
  root.name=name;root.userData={ports,...extra};
  return root;
}
export function size(root,visible=false) {
  root.updateWorldMatrix(true,true);
  const box=new T.Box3();
  const p=new T.Vector3();
  const measure=o=>{
    if(!o.isMesh)return;
    if(o.isInstancedMesh){o.computeBoundingBox();box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));return}
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++)box.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld));
  };
  if(visible)root.traverseVisible(measure);else root.traverse(measure);
  return box;
}
export function disposeGeometry(root){
  const gs=new Set();
  root.traverse(m=>{
    if(!m.isMesh)return;
    if(m._base&&m.material!==m._base.material){
      m.material.dispose();m.material=m._base.material;m.castShadow=m._base.cast;
    }
    gs.add(m.geometry);if(m.isInstancedMesh)m.dispose();
  });
  gs.forEach(g=>g.dispose());
}
const basicUV=[[0,0],[1,0],[1,1],[0,1]];
const timber=id=>id==='oak'||id==='board';
// 按实际长度裁顺纹，旋转到局部最长轴。种子只依赖几何构造顺序和部件编号。
function strip(id,length,depth,seed=1,density=96){
  const t=tile(id),w=clamp(length*density/t.w,Math.min(3/t.w,1),1),h=clamp(depth*density/t.h,Math.min(3/t.h,1),1);
  const u0=(1-w)*Math.abs(Math.sin(seed*72.319)),v0=(1-h)*Math.abs(Math.sin(seed*31.9+.4));
  return [[u0,v0],[u0+w,v0],[u0+w,v0+h],[u0,v0+h]];
}
export class Build{
  constructor(seed=1){
    this.seed=seed;this.p=[];this.c=[];this.uv=[];this.idx=[];this.matrix=new T.Matrix4();
    this.ids=new Set();
  }
  local(p,r,fn,scale=[1,1,1]){
    const prev=this.matrix;
    const m=new T.Matrix4().compose(new T.Vector3(...p),new T.Quaternion().setFromEuler(new T.Euler(...r)),new T.Vector3(...scale));
    this.matrix=prev.clone().multiply(m);fn();this.matrix=prev;
  }
  vertex(p,st,col,tex){
    const v=new T.Vector3(...p).applyMatrix4(this.matrix);
    this.p.push(v.x,v.y,v.z);
    this.uv.push(...uv(tex,st[0],st[1]));
    this.c.push(...tone(col));
    this.ids.add(tex);
    return this.p.length/3-1;
  }
  tri(i,j,k){
    const a=this.p,ti=i*3,tj=j*3,tk=k*3;
    const u=[a[tj]-a[ti],a[tj+1]-a[ti+1],a[tj+2]-a[ti+2]];
    const v=[a[tk]-a[ti],a[tk+1]-a[ti+1],a[tk+2]-a[ti+2]];
    if(len(cross(u,v))<1e-10)throw Error('退化面 '+[this.seed,i,j,k]);
    this.idx.push(i,j,k);
  }
  // 三角形和四角面。out 指定外侧时自动选择绕序。
  face(tex,v,c=1,coords=basicUV,out){
    const off=this.p.length/3;
    const flip=out&&dot(cross(sub(v[1],v[0]),sub(v[2],v[0])),out)<0;
    v.forEach((p,i)=>this.vertex(p,coords[i],typeof c==='function'?c(i,p):c,tex));
    for(let i=1;i<v.length-1;i++)this.tri(off,off+i+(flip?1:0),off+i+(flip?0:1));
  }
  // 曲布和薄层。默认 u 向右、v 向下，外侧法向为 dv × du。
  grid(tex,n,m,fn,c=1,opts={}){
    const off=this.p.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m;
      this.vertex(fn(u,v,i,j),opts.st?opts.st(u,v):[u,v],typeof c==='function'?c(u,v,i,j):c,tex);
    }
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const a=off+j*(n+1)+i,b=a+1,d=a+n+1,e=d+1;
      if(opts.flip){this.tri(a,b,d);this.tri(b,e,d)}else{this.tri(a,d,b);this.tri(b,d,e)}
    }
  }
  // 无倒角板，允许为拼装省去指定端面。±X、±Y、±Z 分别为 E/W、U/D、S/N。
  box(tex,p,d,c=1,opts={}){
    const axis=opts.axis??d.indexOf(max(...d));
    const names=['WE','DU','NS'];
    for(let k=0;k<3;k++)for(const side of S){
      const name=names[k][(side+1)/2];
      if(opts.omit?.includes(name))continue;
      const i=k===axis?(axis+1)%3:axis,j=3-i-k;
      const v=basicUV.map(([a,b])=>{
        const q=p.slice();q[k]+=side*d[k]/2;q[i]+=(a-.5)*d[i];q[j]+=(b-.5)*d[j];return q;
      });
      const key=opts.faces?.[name]??(k===axis&&timber(tex)?'end':tex);
      const st=opts.st?.[name]??strip(key,d[i],d[j],this.seed++,opts.density);
      const col=k===axis&&timber(tex)?tone(c,.85):c;
      this.face(key,v,col,st,mul([X,Y,Z][k],side));
    }
  }
  // 沿端点连线放一根削棱的梁。w 是正面宽度，d 是前后厚度。保留两端年轮。
  beam(tex,a,b,w,d=w,c=1,opts={}){
    const z=norm(sub(b,a)),l=len(sub(b,a));
    const face=opts.face??(abs(z[2])>.87?Y:Z);
    const x=norm(cross(z,face)),y=cross(x,z),hw=w/2,hd=d/2;
    const r=clamp(opts.bevel??min(.012,min(w,d)*.115),0,min(hw,hd)*.89);
    const coords=r>0?[[hw-r,hd],[-hw+r,hd],[-hw,hd-r],[-hw,-hd+r],[-hw+r,-hd],[hw-r,-hd],[hw,-hd+r],[hw,hd-r]]:
      [[hw,hd],[-hw,hd],[-hw,-hd],[hw,-hd]];
    const ring=coords.map(([u,v])=>add(mul(x,u),mul(y,v)));
    const n=ring.length;
    for(let i=0;i<n;i++){
      const j=(i+1)%n,dir=add(ring[i],ring[j]);
      const k=opts.faces?.[i]??tex;
      const v=[add(a,ring[i]),add(b,ring[i]),add(b,ring[j]),add(a,ring[j])];
      const gain=r&&i%2?(opts.wear??1.23):1;
      this.face(k,v,tone(c,gain),opts.st?.[i]??strip(k,l,len(sub(ring[j],ring[i])),this.seed++,opts.density),dir);
    }
    const end=opts.end??(timber(tex)?'end':tex);
    const st=coords.map(([u,v])=>[.5+u/w*.83,.5+v/d*.83]);
    for(const s of S)if(!(s<0?opts.openA:opts.openB))this.face(end,ring.map(p=>add(s<0?a:b,p)),tone(c,.9),st,mul(z,s));
  }
  // 水平车削剖面，可留空心和内壁。角度绕 +Y，由 +X 朝 +Z。
  turn(tex,center,profile,n=12,c=1,opts={}){
    const {scale=[1,1],angle=0}=opts;
    const ring=(y,r)=>circle(n,a=>add(center,[r*scale[0]*cos(a),y,r*scale[1]*sin(a)]),angle);
    const rings=profile.map(([y,r])=>ring(y,r));
    for(let k=1;k<rings.length;k++){
      const [y0,r0]=profile[k-1],[y1,r1,shade=1]=profile[k];
      const v0=(k-1)/(rings.length-1),v1=k/(rings.length-1);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        const col=tone(typeof c==='function'?c(i,k):c,shade);
        const a=rings[k-1],b=rings[k];
        const st=[[i/n,v0],[i/n,v1],[(i+1)/n,v1],[(i+1)/n,v0]];
        if(r0===0)this.face(tex,[a[i],b[i],b[j]],col,st);
        else if(r1===0)this.face(tex,[a[i],b[i],a[j]],col,[st[0],st[1],st[3]]);
        else this.face(tex,[a[i],b[i],b[j],a[j]],col,st);
      }
    }
    if(opts.cap!==false)for(const s of S){
      const k=s<0?0:rings.length-1;
      if(!profile[k][1])continue;
      const tag=opts.end??(timber(tex)?'end':tex);
      const st=circle(n,a=>[.5+.48*cos(a),.5+.48*sin(a)],angle);
      this.face(tag,rings[k],typeof c==='function'?c(0,k):c,st,mul(Y,s));
    }
  }
  orb(tex,p,d,c=1,n=9,m=5){
    this.turn(tex,p,points(m,(t,i)=>[-d[1]*cos(PI*t),i===0||i===m?0:sin(PI*t)]),n,c,{scale:[d[0],d[2]],cap:false});
  }
  // 平行输运截面，闭环的第一节和最后一节共用同一套坐标。
  path(tex,ps,r,c=1,n=6,closed=false){
    const l=ps.length,wrap=i=>closed?(i+l)%l:clamp(i,0,l-1);
    let ref,dist=0;
    const rings=ps.map((p,i)=>{
      const t=norm(sub(ps[wrap(i+1)],ps[wrap(i-1)]));
      if(!ref||abs(dot(t,ref))>.97)ref=abs(t[2])<.91?Z:Y;
      const x=norm(cross(t,ref)),y=cross(x,t);ref=y;
      const radius=typeof r==='function'?r(i/(l-1),i):r;
      return circle(n,a=>add(p,add(mul(x,radius*cos(a)),mul(y,radius*sin(a)))));
    });
    const total=ps.reduce((d,p,i)=>d+(i||closed?len(sub(p,ps[wrap(i-1)])):0),0);
    const start=this.p.length/3;
    for(let i=0;i<l+Number(closed);i++){
      const k=i%l;
      if(i)dist+=len(sub(ps[k],ps[i-1]));
      for(let q=0;q<=n;q++)this.vertex(rings[k][q%n],[clamp(dist/total),q/n],typeof c==='function'?c(k,q%n):c,tex);
      if(i)for(let q=0;q<n;q++){
        const a=start+(i-1)*(n+1)+q,b=a+1,d=a+n+1,e=d+1;
        this.tri(a,d,b);this.tri(b,d,e);
      }
    }
    if(!closed)for(const s of S){
      const j=s<0?0:l-1;
      this.face(tex,rings[j],typeof c==='function'?c(j,0):c,circle(n,a=>[.5+.48*cos(a),.5+.48*sin(a)]),sub(ps[j],ps[j-s]));
    }
  }
  rod(tex,a,b,r,c=1,n=8){this.path(tex,[a,b],r,c,n)}
  loop(tex,p,rx,ry,r,c=1,axis='y',n=20,k=6){
    const ring=circle(n,a=>{
      const x=rx*cos(a),y=ry*sin(a);
      return add(p,axis==='y'?[x,0,y]:axis==='x'?[0,x,y]:[x,y,0]);
    });
    this.path(tex,ring,r,c,k,true);
  }
  mesh(root,name='body',mode='main'){
    if(!this.idx.length)throw Error('无网格 '+name);
    const g=new T.BufferGeometry();
    for(const [id,arr,d] of [['position',this.p,3],['uv',this.uv,2],['color',this.c,3]])
      g.setAttribute(id,new T.Float32BufferAttribute(arr,d));
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    const m=new T.Mesh(g,materials[mode]);m.name=name;
    m.castShadow=mode==='main'||mode==='needle';m.receiveShadow=true;
    m.renderOrder=({oil:1,water:2,glass:3,frost:3})[mode]??0;
    m.userData.tiles=[...this.ids];
    root.add(m);return m;
  }
}
export function piece(name,ports,fn,seed=1725){
  const root=group(name,ports);
  const b=new Build(seed);
  fn(b,root);if(b.idx.length)b.mesh(root);
  return root;
}
