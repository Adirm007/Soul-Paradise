// B529 · 在局部面坐标中砌筑。U×V 为表面法向，地平面使用 +X / -Z。
import {SIZE,PX,PAD,CELL,clamp,hash} from '../surface.mjs';
export const V=(x,y,z)=>[x,y,z];
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const mul=(p,s)=>[p[0]*s,p[1]*s,p[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const mag=a=>Math.hypot(...a);
export const unit=a=>mul(a,1/(mag(a)||1));
export const tint=(c,v)=>typeof c==='number'?c*v:mul(c,v);
export function turn(p,k){
  const c=[1,0,-1,0][k],s=[0,1,0,-1][k];
  return [c*p[0]-s*p[2],p[1],s*p[0]+c*p[2]];
}
export const rect=(l,b,r,t)=>[[l,b],[r,b],[r,t],[l,t]];
export const mid=p=>p.reduce((a,b)=>a.map((v,i)=>v+b[i]/p.length),p[0].map(()=>0));
export const span=(p,i)=>Math.max(...p.map(v=>v[i]))-Math.min(...p.map(v=>v[i]));
export function frame(o,u,v,n=cross(u,v)){
  const at=([x,y,z=0])=>[
    o[0]+x*u[0]+y*v[0]+z*n[0],
    o[1]+x*u[1]+y*v[1]+z*n[1],
    o[2]+x*u[2]+y*v[2]+z*n[2]
  ];
  return {o,u,v,n,at};
}
export const front=(side,d=0)=>frame([0,0,side*d],[side,0,0],[0,1,0]);
export const top=y=>frame([0,y,0],[1,0,0],[0,0,-1]);

// 每块砖随机选取一段本地石层。大于一格的基面由上层切开，窄面仍保持方纹素。
function project(poly,id,k,center){
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
  const l=Math.min(...xs),b=Math.min(...ys),w=span(poly,0),h=span(poly,1);
  const sx=Math.min(PX, PX/(w||1)),sy=Math.min(PX,PX/(h||1));
  const x0=id%8*CELL+PAD+Math.round((PX-w*sx)*(center?.5:hash(k,45)));
  const y0=(id>>3)*CELL+PAD+Math.round((PX-h*sy)*(center?.5:hash(k,88)));
  return ([x,y])=>[(x0+clamp(x-l,0,w)*sx)/SIZE,1-(y0+clamp(b+h-y,0,h)*sy)/SIZE];
}
const straight=p=>p;
class BufferList {
  pos=[];norm=[];uv=[];color=[];index=[];tileUse=new Set();
  face(points,tile,coords,tones,k,center=false,projector=null){
    const n=points.length;
    if(n<3)return;
    let normal=cross(sub(points[1],points[0]),sub(points[2],points[0]));
    if(mag(normal)<1e-11){
      if(n===4)this.face([points[0],points[2],points[3]],tile,[coords[0],coords[2],coords[3]],
        [tones[0],tones[2],tones[3]],k,center,projector);
      return;
    }
    normal=unit(normal);
    const uv=projector||project(coords,tile,k,center);
    // 近景倒角偶尔不共面。逐三角保留法向，仍在同一块纹理坐标上取样。
    for(let j=3;j<n;j++){
      const faceNormal=cross(sub(points[j-1],points[0]),sub(points[j],points[0]));
      if(dot(faceNormal,normal)<.995*mag(faceNormal)){
        for(let q=2;q<n;q++){
          const select=arr=>[arr[0],arr[q-1],arr[q]];
          this.face(select(points),tile,select(coords),select(tones),k,center,uv);
        }
        return;
      }
    }
    const first=this.pos.length/3;
    for(let j=0;j<n;j++){
      this.pos.push(...points[j]);
      this.norm.push(...normal);
      this.uv.push(...uv(coords[j]));
      const col=tones[j];
      if(typeof col==='number')this.color.push(col,col,col);
      else this.color.push(...col);
    }
    for(let j=2;j<n;j++){
      const a=sub(points[j-1],points[0]),b=sub(points[j],points[0]);
      if(mag(cross(a,b))>1e-11)this.index.push(first,first+j-1,first+j);
    }
    this.tileUse.add(tile);
  }
  build(T,material,name){
    if(!this.index.length)return;
    const g=new T.BufferGeometry();
    for(const [id,list,size] of [['position',this.pos,3],['normal',this.norm,3],['uv',this.uv,2],['color',this.color,3]])
      g.setAttribute(id,new T.Float32BufferAttribute(list,size));
    g.setIndex(this.index);g.computeBoundingBox();g.computeBoundingSphere();
    const m=new T.Mesh(g,material);
    m.name=name;m.castShadow=true;m.receiveShadow=true;
    m.userData.tiles=[...this.tileUse].sort((a,b)=>a-b);
    return m;
  }
}
export class Mason {
  layers=new Map();key='1';place=straight;
  constructor(T,far=false){this.T=T;this.far=far;}
  bind(origin,k){
    this.place=p=>add(origin,turn(p,k));
  }
  band(id){this.key=String(id);return this}
  get dst(){
    if(!this.layers.has(this.key))this.layers.set(this.key,new BufferList());
    return this.layers.get(this.key);
  }
  // convex 多边形，逆时针。需要切割的凹多边形走 cap()。
  patch(f,p,id,ink=1,k=0,z=0,options={}){
    const ps=p.map(v=>this.place(f.at([v[0],v[1],(v[2]??0)+z])));
    this.dst.face(ps,id,p,options.inks??p.map(()=>ink),k,options.center);
  }
  quad(p,id,ink=1,k=0,uv=null,inks=null){
    const points=p.map(this.place);
    const poly=uv||rect(0,0,mag(sub(p[0],p[1])),mag(sub(p[0],p[3])));
    this.dst.face(points,id,poly,inks??p.map(()=>ink),k);
  }
  cap(f,p,id,ink,k,z=0){
    const m=p.map(q=>new this.T.Vector2(q[0],q[1]));
    const projectUV=project(p,id,k,false);
    for(const tri of this.T.ShapeUtils.triangulateShape(m,[])){
      const q=tri.map(i=>p[i]);
      this.dst.face(q.map(v=>this.place(f.at([v[0],v[1],z]))),id,q,[ink,ink,ink],k,false,projectUV);
    }
  }
  // 侧面沿底环、面环封合。实体压入灰床，背面由灰床闭合。
  ring(f,foot,face,id,ink=1,k=0,edges=null){
    for(let j=0;j<foot.length;j++){
      if(edges&&!edges[j])continue;
      const l=(j+1)%foot.length;
      const pts=[foot[j],foot[l],face[l],face[j]];
      const a=pts.map(f.at);
      const d0=mag(sub(a[0],a[3])),d1=mag(sub(a[1],a[2]));
      const w=mag(sub(a[0],a[1]));
      this.quad(a,id,ink,k+j,[[0,0],[w,0],[w,d1],[0,d0]],
        [tint(ink,.62),tint(ink,.62),tint(ink,1.05),tint(ink,1.05)]);
    }
  }
  // 将浅浮雕沿法向推起。石皮的侧壁、崩角和迎光缝均是实面。
  relief(f,p,id,{k=1,z=0,h=.025,bevel=.012,ink=1,random=0,center=false,hard=false}={}){
    const c=mid(p),w=span(p,0),t=span(p,1);
    if(w<.00001||t<.00001)return;
    const a=Math.min(.36,2*bevel/w),b=Math.min(.36,2*bevel/t);
    const foot=p.map(([x,y])=>[x,y,z]);
    const slopeX=(hash(k,742)-.5)*random/w,slopeY=(hash(k,524)-.5)*random/t;
    const raised=p.map(([x,y])=>[
      x+(c[0]-x)*a,y+(c[1]-y)*b,z+h+(x-c[0])*slopeX+(y-c[1])*slopeY
    ]);
    if(this.far&&!hard){
      // 远景保留轮廓和材质，在非剪影区域压平石皮。
      const p2=p;
      this.patch(f,p2,id,tint(ink,.91),k,z+.002,{center});
      return;
    }
    this.ring(f,foot,raised,id,ink,k);
    const inks=raised.map((v,j)=>tint(ink, (.9+.1*(v[1]-c[1])/t)+hash(j,150,k)*.17));
    this.patch(f,raised,id,ink,k,0,{inks,center});
  }
  finish(material,name){
    const g=new this.T.Group();g.name=name;
    for(const [key,list] of this.layers){
      const m=list.build(this.T,material,name+'/'+key);if(!m)continue;
      m.userData.stratum=key;g.add(m);
    }
    return g;
  }
}
// 1 地脚，2 窗裙，3 墙身，4 压顶。t1 / t2 / t3 只在相应高度露出剖面。
export function setCut(g,level=4){
  if(!Number.isInteger(level)||level<0||level>4)throw RangeError('cut 应为 0 至 4 的整数');
  g.traverse(o=>{
    let key=o.userData.stratum;
    if(!key)return;
    o.visible=key[0]==='t'?level===+key[1]:level>=+key[0];
  });
  g.userData.cut=level;
  return g;
}
export function disposeGeometry(root){
  const done=new Set();
  root.traverse(o=>{
    if(o.isMesh&&!done.has(o.geometry)){o.geometry.dispose();done.add(o.geometry);}
  });
}
