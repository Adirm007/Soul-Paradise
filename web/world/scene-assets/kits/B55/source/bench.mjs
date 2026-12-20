// 静件按局部节点和材质合并。可动部位各自保留局部轴。
import * as T from '/three.module.js';
import { recipes, pigments, surface, disposeSurfaces } from './surfaces.mjs';
import {anchors} from './sockets.mjs';

export const tau=2*Math.PI, sides=[-1,1];
const V=(a)=>new T.Vector3(...a);
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,s)=>a.map(x=>x*s);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const lerp=(a,b,t)=>add(mul(a,1-t),mul(b,t));
const axis=(i,s=1)=>[i===0?s:0,i===1?s:0,i===2?s:0];
const zero=[0,0,0], ones=[1,1,1];
const matrix=(pos,angle,scale=ones)=>new T.Matrix4().compose(V(pos),
  angle?.isQuaternion?angle:new T.Quaternion().setFromEuler(new T.Euler(...(angle??zero))),V(scale));
const unitY=new T.Vector3(0,1,0);
const metric=key=>recipes[key][1]/128;
export const radial=(r,a,y=0)=>[r*Math.sin(a),y,r*Math.cos(a)];
export const arc=(a,b,c,n=6)=>Array.from({length:n+1},(_,i)=>lerp(lerp(a,b,i/n),lerp(b,c,i/n),i/n));
export const curve=(pts,n=10)=>new T.CatmullRomCurve3(pts.map(V)).getPoints(n).map(v=>v.toArray());
export const stop=(t,a=0,b=1)=>Math.max(a,Math.min(b,t));
const get=(name)=>{
  if(!pigments[name])throw new Error('没有颜料 '+name);
  return pigments[name];
};

class Buffer {
  constructor(key) {
    this.key=key; this.p=[];this.c=[];this.n=[];this.uv=[];this.index=[];
  }
  push(m,nm,p,n,uv,c,t) {
    const P=V(p).applyMatrix4(m), N=V(n).applyNormalMatrix(nm);
    this.p.push(P.x,P.y,P.z);this.n.push(N.x,N.y,N.z);
    this.uv.push(uv[0],uv[1]);
    this.c.push(c.r*t,c.g*t,c.b*t);
    return this.p.length/3-1;
  }
  mesh() {
    const geo=new T.BufferGeometry();
    for(const [name,arr,step] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2],['color',this.c,3]])
      geo.setAttribute(name,new T.Float32BufferAttribute(arr,step));
    geo.setIndex(this.index);geo.computeBoundingBox();geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,surface(this.key));
    mesh.castShadow=!mesh.material.transparent;mesh.receiveShadow=true;
    mesh.name=this.key;
    return mesh;
  }
}
export class Bench {
  constructor(group=new T.Group(),bins=new Map(),m=new T.Matrix4()) {
    this.group=group; this.bins=bins; this.m=m; this.nm=new T.Matrix3().getNormalMatrix(m);
  }
  bin(key) {
    if(!this.bins.has(key))this.bins.set(key,new Buffer(key));
    return this.bins.get(key);
  }
  finish(){
    for(const buf of this.bins.values())if(buf.index.length)this.group.add(buf.mesh());
    this.bins.clear();
    return this.group;
  }
  // pose 把变换焊入静件。layer 单独建组，适合挂点、液面、夹具和分层玻片。
  pose(pos,angle,draw,scale=ones) {
    const m=this.m.clone().multiply(matrix(pos,angle,scale));
    const local=new Bench(this.group,this.bins,m);
    draw(local);
  }
  layer(name,pos,draw,angle=zero,data={}) {
    const g=new T.Group();g.name=name;g.userData={...data};
    this.m.clone().multiply(matrix(pos,angle)).decompose(g.position,g.quaternion,g.scale);
    this.group.add(g);
    const bench=new Bench(g);draw(bench);bench.finish();
    return g;
  }
  // 法向朝外，任意凸面三角扇
  face(paint,p,aim,uv=null,shade=1,otherKey) {
    const {color,key:base}=get(paint), key=otherKey??base, buf=this.bin(key);
    const e=sub(p[1],p[0]), a=cross(e,sub(p[2],p[0])), sign=dot(a,aim)<0?-1:1;
    if(Math.hypot(...a)<1e-10)throw new Error('退化面 '+paint);
    const n=mul(norm(a),sign);
    if(!uv) {
      const U=norm(e), W=cross(n,U);
      uv=p.map(q=>[dot(q,U)*metric(key),dot(q,W)*metric(key)]);
    }
    const i=buf.p.length/3;
    p.forEach((v,j)=>buf.push(this.m,this.nm,v,n,uv[j],color,shade));
    for(let j=2;j<p.length;j++)
      buf.index.push(i,i+j-(sign>0?1:0),i+j-(sign>0?0:1));
  }
  // 六块独立 UV，倒角面与八个角真实闭合。沿木件最长边走纹，端面取年轮。
  box(paint,x,y,z,w,h,d,b=.005,grain=null,shade=1) {
    const k=get(paint).key, ctr=[x,y,z], a=[w/2,h/2,d/2];
    if(!(Math.min(...a)>0))throw Error('无效尺寸 '+[paint,w,h,d]);
    const e=Math.min(Math.min(...a)*.45,b), I=a.map(v=>v-e);
    const dir=grain??a.indexOf(Math.max(...a));
    const offset=k==='grain'?((x*2.3+y*.7+z*4.62)%1+1):.42;
    for(let i=0;i<3;i++)for(const s of sides) {
      const u=(i+1)%3,v=(i+2)%3;
      const p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([l,m])=>{
        const q=axis(i,s*a[i]);q[u]=I[u]*l;q[v]=I[v]*m;return q;
      });
      const end=k==='grain'&&dir===i;
      const A=dir===v?v:u, B=A===u?v:u, f=metric(k);
      const uv=p.map(q=>[f*q[A]+(end?.5:offset),f*q[B]+(end?.5:offset*.63)]);
      this.face(paint,p.map(q=>add(ctr,q)),axis(i,s),uv,shade,end?'end':k);
    }
    if(e===0)return;
    for(let i=0;i<3;i++)for(const s of sides)for(const t of sides){
      const u=(i+1)%3,v=(i+2)%3;
      const p=[[-1,0],[1,0],[1,1],[-1,1]].map(([l,m])=>{
        const q=axis(i,l*I[i]);q[u]=(m?I[u]:a[u])*s;q[v]=(m?a[v]:I[v])*t;
        return add(q,ctr);
      });
      const N=add(axis(u,s),axis(v,t));
      this.face(paint,p,N,null,shade*(k==='grain'?1.18:1.06));
    }
    for(const l of sides)for(const m of sides)for(const n of sides){
      const N=[l,m,n];
      this.face(paint,[0,1,2].map(i=>add(ctr,I.map((v,j)=>N[j]*(i===j?a[j]:v)))),N,null,shade*1.1);
    }
  }
  // 从底心到内底逆时针绘制剖面。每行 [半径,高度,下一段釉色,亮度]。
  lathe(x,y,z,profile,count=24,opts={}) {
    const {warp,flat=false,blend=false}=opts;
    let paint=opts.paint, path=0;
    const normals=profile.slice(1).map(([r,h],i)=>norm([h-profile[i][1],profile[i][0]-r]));
    const normalAt=(i,j)=>{
      const a=normals[i], b=normals[i+(j?1:-1)];
      return !flat&&b&&dot(a,b)>.62?norm(add(a,b)):a;
    };
    const R=Math.max(...profile.map(p=>p[0]));
    for(let i=0;i<profile.length-1;i++) {
      const [r1,h1,name,q=1]=profile[i], [r2,h2]=profile[i+1];
      if(name)paint=name;
      const {key,color}=get(paint),buf=this.bin(key), f=metric(key);
      const next=blend&&profile[i+1][2]&&get(profile[i+1][2]).key===key?get(profile[i+1][2]).color:color;
      const a=normalAt(i,0), b=normalAt(i,1);
      const length=Math.hypot(r1-r2,h1-h2);
      if(length<1e-7 || Math.max(r1,r2)===0)continue;
      const planar=Math.abs(h1-h2)<Math.abs(r1-r2)*.32||r1===0||r2===0;
      let last;
      for(let j=0;j<=count;j++) {
        const phi=j/count*tau, theta=flat?(j+.5)/count*tau:phi;
        const pair=(s,t)=>{
          const [r,h]=profile[i+s], N=s?b:a;
          const p=warp?warp(r,h,phi,i+s):radial(r,phi,h);
          const uv=planar?[.5+p[0]*f,.5+p[2]*f]:[j/count*R*tau*f+.08,(path+length*s)*f+.14];
          return buf.push(this.m,this.nm,add(p,[x,y,z]),radial(N[0],t,N[1]),uv,s?next:color,q);
        };
        if(flat&&j===count)break;
        let now=[pair(0,theta),pair(1,theta)];
        if(flat){
          last=now;
          const nphi=(j+1)/count*tau;
          now=[0,1].map(s=>{
            const [r,h]=profile[i+s],N=s?b:a;
            const p=warp?warp(r,h,nphi,i+s):radial(r,nphi,h);
            const uv=planar?[.5+p[0]*f,.5+p[2]*f]:[(j+1)/count*R*tau*f+.08,(path+length*s)*f+.14];
            return buf.push(this.m,this.nm,add(p,[x,y,z]),radial(N[0],theta,N[1]),uv,color,q);
          });
        }
        if(last) {
          if(r1>0)buf.index.push(last[0],now[0],last[1]);
          if(r2>0)buf.index.push(now[1],last[1],now[0]);
        }
        last=now;
      }
      path+=length;
    }
  }
  cyl(p,x,y,z,r,h,n=16,top=r,b=0) {
    const lo=y-h/2, hi=y+h/2;
    const a=b?[[0,lo,p],[r-b,lo],[r,lo+b],[top,hi-b],[top-b,hi],[0,hi]]:[[0,lo,p],[r,lo],[top,hi],[0,hi]];
    this.lathe(x,0,z,a,n);
  }
  ring(p,x,y,z,r,t,n=24,m=6) {
    const prof=Array.from({length:m+1},(_,i)=>[r+Math.cos(tau*i/m)*t,Math.sin(tau*i/m)*t,p]);
    this.lathe(x,y,z,prof,n);
  }
  egg(p,x,y,z,a,b=a,c=a,n=10,m=6,flat=false) {
    const prof=Array.from({length:m+1},(_,i)=>[i===0||i===m?0:a*Math.sin(Math.PI*i/m),-b*Math.cos(Math.PI*i/m),p]);
    this.pose([x,y,z],zero,s=>s.lathe(0,0,0,prof,n,{flat}),[1,1,c/a]);
  }
  rod(p,a,b,r,n=8,r2=r) {
    const vec=sub(b,a),h=Math.hypot(...vec);
    if(h<1e-7)throw Error('零长杆 '+p);
    this.pose(lerp(a,b,.5),new T.Quaternion().setFromUnitVectors(unitY,V(vec).normalize()),s=>s.cyl(p,0,0,0,r,h,n,r2));
  }
  beam(p,a,b,w,d,bv=.004) {
    const vec=sub(b,a),h=Math.hypot(...vec);
    this.pose(lerp(a,b,.5),new T.Quaternion().setFromUnitVectors(unitY,V(vec).normalize()),s=>s.box(p,0,0,0,w,h,d,bv,1));
  }
  // 平行移动截面，允许半径渐变和中空管口。参数 bore 是壁厚。
  tube(p,points,r,n=8,bore=0) {
    const {key,color}=get(p),f=metric(key),buf=this.bin(key);
    const radii=Array.isArray(r)?r:points.map(()=>r);
    let U, dist=0;
    const s=points.map((P,i)=>{
      const tangent=norm(sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)]));
      U=U?norm(sub(U,mul(tangent,dot(U,tangent)))):norm(cross(tangent,Math.abs(tangent[1])>.85?[0,0,1]:[0,1,0]));
      if(i)dist+=Math.hypot(...sub(P,points[i-1]));
      const W=cross(tangent,U);
      const units=Array.from({length:n},(_,j)=>add(mul(U,Math.cos(j*tau/n)),mul(W,Math.sin(j*tau/n))));
      if(!(radii[i]>bore))throw Error('管径太小 '+p);
      return {P,tangent,dist,units};
    });
    const pt=(i,j,inner)=>add(s[i].P,mul(s[i].units[j%n],radii[i]-inner));
    for(const t of bore?[0,bore]:[0]){
      const rings=s.map(({dist,units},i)=>Array.from({length:n+1},(_,j)=>buf.push(this.m,this.nm,
        pt(i,j,t),mul(units[j%n],t?-1:1),[f*dist,f*radii[0]*tau*j/n],color,t?.46:1)));
      for(let i=1;i<s.length;i++)for(let j=0;j<n;j++){
        const a=rings[i-1][j],b=rings[i-1][j+1],c=rings[i][j+1],d=rings[i][j];
        if(t)buf.index.push(a,d,b,c,b,d);else buf.index.push(a,b,d,c,d,b);
      }
    }
    for(const i of [0,s.length-1]){
      const N=mul(s[i].tangent,i===0?-1:1);
      if(!bore)this.face(p,s[i].units.map((_,j)=>pt(i,j,0)),N);
      else for(let j=0;j<n;j++)this.face(p,[pt(i,j,0),pt(i,j+1,0),pt(i,j+1,bore),pt(i,j,bore)],N);
    }
  }
  // 玻片和木板用 XZ 平面凸多边形，y 为板厚中心。
  tile(p,pts,y,h,shade=1) {
    const up=pts.map(([x,z])=>[x,y+h/2,z]), dn=pts.map(([x,z])=>[x,y-h/2,z]);
    const cent=mul(up.reduce(add),1/up.length);
    const uv=pts.map(([x,z])=>[.5+x*metric(get(p).key),.5+z*metric(get(p).key)]);
    this.face(p,up,[0,1,0],uv,shade); this.face(p,dn,[0,-1,0],uv,shade*.92);
    for(let i=0;i<pts.length;i++){
      const j=(i+1)%pts.length;
      this.face(p,[up[i],up[j],dn[j],dn[i]],sub(up[i],cent),null,shade*.76);
    }
  }
}
const templates=new Map();
export function factory(name,draw,meta={},cacheKey=name) {
  const build=()=>{
    if(!templates.has(cacheKey)) {
      const s=new Bench();
      s.group.name='datum';
      draw(s);s.finish();s.group.updateMatrixWorld(true);
      const box=new T.Box3().setFromObject(s.group,true);
      const offset=box.getCenter(new T.Vector3()).negate();
      offset.y=-box.min.y;
      if(name==='OBJ_03_1')offset.set(0,0,0);
      s.group.position.copy(offset);
      const root=new T.Group();root.add(s.group);root.name=name;
      root.userData={...meta,id:name,datum:offset.toArray(),anchors:anchors(name,offset.toArray())};
      root.updateMatrixWorld(true);
      templates.set(cacheKey,root);
    }
    return templates.get(cacheKey).clone(true);
  };
  Object.defineProperty(build,'name',{value:name});
  return build;
}
export function disposeBatch(){
  templates.forEach(g=>g.traverse(o=>o.geometry?.dispose()));
  templates.clear();disposeSurfaces();
}

