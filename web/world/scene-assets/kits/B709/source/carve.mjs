// 有厚度的截面、线脚与分件。每个独立运动节点按材质合并，共享几何。
import {hue} from '../surfaces.mjs';
export const pi=Math.PI, rad=pi/180, signs=[-1,1], clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export const mix=(a,b,t)=>a+(b-a)*t, lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
export const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,c)=>a.map(v=>v*c);
export const len=a=>Math.hypot(...a),norm=a=>mul(a,1/(len(a)||1));
const dot=(a,b)=>a.reduce((t,x,i)=>t+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const cross2=(a,b)=>a[0]*b[1]-a[1]*b[0];
const AXES=[[1,0,0],[0,1,0],[0,0,1]];
export const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
export const arc=(x,y,r,a,b,n)=>seq(n+1,i=>[x+r*Math.cos(mix(a,b,i/n)),y+r*Math.sin(mix(a,b,i/n))]);
export const ellipse=(x,y,rx,ry,n=12,p=0)=>seq(n,i=>[x+rx*Math.cos(p+2*pi*i/n),y+ry*Math.sin(p+2*pi*i/n)]);
export const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]];
export const dist=(a,b)=>len(sub(a,b));
export const area=p=>p.reduce((s,a,i)=>s+cross2(a,p[(i+1)%p.length]),0)/2;
export function clean(p,epsilon=1e-7){
  p=p.filter((a,i)=>dist(a,p[(i+1)%p.length])>epsilon);
  if(p.length<3)return [];
  return p.filter((a,i)=>Math.abs(cross2(sub(a,p[(i+p.length-1)%p.length]),sub(p[(i+1)%p.length],a)))>1e-10);
}
export function inset(p,d) {
  return p.map((q,i)=>{
    const [x,y]=norm(sub(q,p[(i+p.length-1)%p.length])),[u,v]=norm(sub(p[(i+1)%p.length],q));
    const t=d/Math.max(.0001,1+x*u+y*v);
    return [q[0]-t*(y+v),q[1]+t*(x+u)];
  });
}
export function clip(points,N,bound) {
  const out=[];
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length],u=dot(a,N)-bound,v=dot(b,N)-bound;
    if(u<=1e-8)out.push(a);
    if((u< -1e-8 && v>1e-8)||(u>1e-8 && v< -1e-8))out.push(lerp(a,b,u/(u-v)));
  });
  return clean(out);
}
export function trim(p,box){
  for(const [x,y,c] of [[-1,0,-box[0]],[1,0,box[2]],[0,-1,-box[1]],[0,1,box[3]]])
    p=clip(p,[x,y],c);
  return p;
}
export function curve(a,b,c,n=5){
  return seq(n+1,i=>lerp(lerp(a,b,i/n),lerp(b,c,i/n),i/n));
}
const hsh=x=>{x=Math.imul(x^x>>>15,0x2c1b3c6d);x=Math.imul(x^x>>>12,0x297a2d39);return ((x^x>>>15)>>>0)/4294967296};
export const noise=(x,y=0)=>hsh(Math.imul(x|0,379721)+Math.imul(y|0,69011));
function projected(points,n,grain,kind,seed){
  let u=AXES[grain],end=Math.abs(dot(u,n))>.84;
  if(end)u=AXES[(grain+1)%3];
  u=norm(sub(u,mul(n,dot(u,n))));
  const v=norm(cross(n,u));
  const a=points.map(p=>dot(u,p)),b=points.map(p=>dot(v,p));
  const ua=Math.min(...a),va=Math.min(...b);
  const r=noise(seed,13),s=noise(seed,273);
  if(kind==='oak'){
    const x=end?(r<.5?240:368):240,y=end?144:16,w=end?96:256,h=96;
    const du=Math.min(96,(w-1)/(Math.max(...a)-ua+.0001)),dv=Math.min(96,(h-1)/(Math.max(...b)-va+.0001));
    const u0=x+.5+r*(w-1-du*(Math.max(...a)-ua)),v0=y+.5+s*(h-1-dv*(Math.max(...b)-va));
    return a.map((t,i)=>[(u0+(t-ua)*du)/512,1-(v0+(b[i]-va)*dv)/256]);
  }
  const k=kind==='rock'?.5:1;
  return a.map((t,i)=>[r+t*k,s+b[i]*k]);
}
function pack(T,bucket) {
  const g=new T.BufferGeometry();
  for(const k of ['position','normal','color','uv'])g.setAttribute(k,new T.Float32BufferAttribute(bucket[k],k==='uv'?2:3));
  g.setIndex(bucket.index);g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}
export class Carver {
  constructor(T,materials,name,far=false){
    this.T=T;this.materials=materials;this.far=far;
    this.root=new T.Group();this.root.name=name;
    this.mat=new T.Matrix4();this.pools=new Map();this.seed=101;
  }
  // 把装配变换焊在顶点上。运动轴保留为独立 Object3D。
  at(pos,rot,draw){
    const saved=this.mat,T=this.T;
    const m=rot?.isMatrix4?rot.clone():new T.Matrix4().makeRotationFromEuler(new T.Euler(...(rot??[0,0,0])));
    m.setPosition(...pos);this.mat=saved.clone().multiply(m);draw(this);this.mat=saved;
  }
  branch(name,at,draw,action=null,rotation=[0,0,0]){
    const child=new Carver(this.T,this.materials,name,this.far);
    child.seed=this.seed++;
    draw(child);
    const g=child.finish();g.position.set(...at);g.rotation.set(...rotation);
    g.applyMatrix4(this.mat);
    if(action)g.userData.action=action;
    this.root.add(g);
    return g;
  }
  face(dye,points,opt={}){
    const [kind,r,g,b]=hue(dye,opt.shade??1);
    const T=this.T,n=opt.normal??norm(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    if(len(n)<.9)throw Error('退化面 '+this.root.name+' '+JSON.stringify(points));
    const tex=opt.uv??projected(points,n,opt.grain??0,kind,opt.seed??++this.seed);
    if(points.length===4&&!opt.indices&&Math.abs(dot(n,sub(points[3],points[0])))>1e-7){
      // 扩口窗洞的两道拱弧不同心，用同一套 UV 分三角算真实法线。
      for(const f of [[0,1,2],[0,2,3]])
        this.face(dye,f.map(i=>points[i]),{...opt,uv:f.map(i=>tex[i])});
      return;
    }
    let data=this.pools.get(kind);
    if(!data){data={position:[],normal:[],color:[],uv:[],index:[]};this.pools.set(kind,data)}
    const offset=data.position.length/3;
    const normal=new T.Vector3(...n).transformDirection(this.mat).toArray();
    points.forEach((p,i)=>{
      const a=new T.Vector3(...p).applyMatrix4(this.mat);
      data.position.push(a.x,a.y,a.z);
      data.normal.push(...normal);data.color.push(r,g,b);data.uv.push(...tex[i]);
    });
    if(opt.indices)for(const tri of opt.indices)for(const i of tri)data.index.push(offset+i);
    else for(let i=1;i<points.length-1;i++)data.index.push(offset,offset+i,offset+i+1);
  }
  // XY 闭合轮廓，前后压边与侧壁。复杂多边形保留凹角。
  poly(dye,points,z0,z1,bevel=0,opt={}){
    if(!(z1>z0))throw Error(this.root.name+' 截面厚度');
    let p=clean(points);
    if(p.length<3||Math.abs(area(p))<1e-10)throw Error(this.root.name+' 空轮廓');
    if(area(p)<0)p.reverse();
    bevel=this.far?0:Math.min(bevel,(z1-z0)*.42);
    let q=bevel?inset(p,bevel):p;
    // 切板刚好擦过拱段端点时，减小这一片的倒角，避免短边向内翻面。
    if(bevel){
      let factor=1;
      for(let i=0;i<p.length;i++){
        const j=(i+1)%p.length,u=sub(p[j],p[i]);
        const ratio=dot(sub(q[j],q[i]),u)/dot(u,u);
        if(ratio<.22)factor=Math.min(factor,.78/(1-ratio));
      }
      if(factor<1){bevel*=factor;q=inset(p,bevel)}
    }
    const T=this.T,seed=++this.seed;
    const faces=T.ShapeUtils.triangulateShape(q.map(a=>new T.Vector2(...a)),[]);
    if(!faces.length)throw Error(this.root.name+' 截面无三角形');
    const pt=(a,z)=>[...a,z];
    this.face(dye,q.map(a=>pt(a,z1)),{...opt,seed,normal:[0,0,1],indices:faces});
    this.face(dye,q.slice().reverse().map(a=>pt(a,z0)),{...opt,seed:seed+1,normal:[0,0,-1],indices:faces.map(f=>f.map(i=>q.length-1-i).reverse()),uv:opt.uv?.slice().reverse()});
    const edgeOpt={grain:opt.grain,seed:seed+2};
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length,a=p[i],b=p[j],c=q[i],d=q[j];
      this.face(dye,[pt(a,z0+bevel),pt(b,z0+bevel),pt(b,z1-bevel),pt(a,z1-bevel)],{...edgeOpt,shade:opt.edge??.89});
      if(bevel){
        const shade=opt.lip??1.17;
        this.face(dye,[pt(a,z1-bevel),pt(b,z1-bevel),pt(d,z1),pt(c,z1)],{...edgeOpt,shade});
        this.face(dye,[pt(c,z0),pt(d,z0),pt(b,z0+bevel),pt(a,z0+bevel)],{...edgeOpt,shade});
      }
    }
  }
  block(dye,x,y,z,w,h,d,b=0,grain){
    if(Math.min(w,h,d)<=0)throw Error('尺寸为负 '+this.root.name);
    const e=this.far?0:Math.min(w*.21,h*.21,b);
    const p=e?[[-w/2+e,-h/2],[w/2-e,-h/2],[w/2,-h/2+e],[w/2,h/2-e],
      [w/2-e,h/2],[-w/2+e,h/2],[-w/2,h/2-e],[-w/2,-h/2+e]].map(([a,b])=>[a+x,b+y]):rect(x,y,w,h);
    this.poly(dye,p,z-d/2,z+d/2,e*.68,{grain:grain??(w>h?(w>d?0:2):(h>d?1:2))});
  }
  plan(dye,p,y0,y1,b=0){
    this.at([0,0,0],[pi/2,0,0],s=>s.poly(dye,p,-y1,-y0,b));
  }
  beam(dye,a,b,w,d=w,bevel=0,extra=0){
    const T=this.T,dir=norm(sub(b,a)),size=dist(a,b);
    if(size<1e-7)throw Error('零长线段 '+this.root.name);
    const up=norm(cross(Math.abs(dir[2])<.97?[0,0,1]:[0,1,0],dir));
    const basis=new T.Matrix4().makeBasis(...[dir,up,cross(dir,up)].map(p=>new T.Vector3(...p)));
    this.at(lerp(a,b,.5),basis,s=>s.block(dye,0,0,0,size+extra,w,d,bevel,0));
  }
  line(dye,path,w,d=w,z=0,overlap=w*.42){
    for(let i=1;i<path.length;i++){
      const pt=p=>p.length===2?[...p,z]:p;
      this.beam(dye,pt(path[i-1]),pt(path[i]),w,d,0,overlap);
    }
  }
  pin(dye,x,y,z,r,depth,n=8,bevel=0){
    this.poly(dye,ellipse(x,y,r,r,this.far?Math.min(n,6):n,pi/n),z-depth/2,z+depth/2,bevel);
  }
  rod(dye,a,b,r,n=8){
    const T=this.T,dir=norm(sub(b,a));
    const u=norm(cross(Math.abs(dir[2])<.97?[0,0,1]:[0,1,0],dir));
    const basis=new T.Matrix4().makeBasis(...[u,cross(dir,u),dir].map(p=>new T.Vector3(...p)));
    this.at(lerp(a,b,.5),basis,s=>s.poly(dye,ellipse(0,0,r,r,this.far?Math.min(n,6):n,pi/n),-dist(a,b)/2,dist(a,b)/2,0,{grain:2}));
  }
  // 变断面敞口，环按从 +Z 看逆时针给出。外表与孔壁反向。
  skin(dye,lo,hi,flip=false,loop=true,shade=1){
    const count=lo.length;
    if(count!==hi.length)throw Error('接口点数不同');
    for(let i=0;i<count-(loop?0:1);i++){
      const j=(i+1)%count,p=[lo[i],lo[j],hi[j],hi[i]];
      this.face(dye,flip?p.reverse():p,{shade,grain:Math.abs(lo[i][0]-lo[j][0])>.001?0:1});
    }
  }
  finish(){
    for(const [kind,data] of this.pools) {
      const mesh=new this.T.Mesh(pack(this.T,data),this.materials[kind]);
      mesh.name=this.root.name+'/'+kind;
      mesh.userData.finish=kind;
      mesh.castShadow=kind!=='glass';mesh.receiveShadow=true;
      this.root.add(mesh);
    }
    this.pools.clear();return this.root;
  }
}
