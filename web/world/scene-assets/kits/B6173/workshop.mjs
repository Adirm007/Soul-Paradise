// 墙、沿街构件与远景共用。除单独开合、隐藏或透光的层外，直接写入同一顶点缓冲。
import * as T from '/three.module.js';
import {Build,TAU,S,X,Y,Z,O,group,points,circle,clamp,add,sub,mul,norm,len,lerp,tone,rng,cross,dot} from './geom.mjs';
import {tile} from './materials.mjs';
export * from './geom.mjs';
export {T};
export const {abs,min,max,sin,cos,atan2,PI,hypot,sqrt,floor,ceil,round}=Math;
export const line=(a,b,t)=>a+(b-a)*t;
export const diamond=(x,y,w,h)=>[[x-w,y],[x,y-h],[x+w,y],[x,y+h]];
export const oval=(x,y,rx,ry,n=16,ang=0)=>circle(n,a=>[x+cos(a)*rx,y+sin(a)*ry],ang);
export const sweep=(x,y,r,a0,a1,n=9,ry=r)=>points(n,t=>[x+r*cos(line(a0,a1,t)),y+ry*sin(line(a0,a1,t))]);
export const bez=(a,b,c,d,n=9)=>points(n,t=>a.map((v,i)=>(1-t)**3*v+3*(1-t)**2*t*b[i]+3*(1-t)*t*t*c[i]+t**3*d[i]));
export const atZ=(p,z=0)=>p.map(([x,y])=>[x,y,z]);
export const atY=(p,y=0)=>p.map(([x,z])=>[x,y,z]);
export const cyl=(b,t,x,y,z,r,h,c=1,n=12)=>b.turn(t,[x,y,z],[[0,r],[h,r]],n,c);
export const stud=(b,x,y,z,r=.024,s=1,t='brass',c=1)=>b.rod(t,[x,y,z],[x,y,z+s*r*.66],r,c,6);
export const ring=(b,t,p,r,y0,y1,w,c=1,n=16,scale=[1,1])=>{
  const k=r-w;b.turn(t,p,[[y0,r],[y1,r],[y1,k,1.23],[y0,k,.65],[y0,r,.7]],n,c,{cap:false,scale});
};
export const port=(p,n=Z)=>({p,n});
export function put(root,o,p=O,y=0){
  o.position.set(...p);o.rotation.y=y;root.add(o);return o;
}
export function layer(root,name,fn,mode='main',p=O,r=O,seed=1725){
  const b=new Build(seed);fn(b);
  const m=b.mesh(root,name,mode);m.position.set(...p);m.rotation.set(...r);
  return m;
}
export function motor(root,part,axis,lo,hi,{p=O,kind='rotate',name=part.name,initial=0}={}){
  const meta={name,kind,axis,range:[lo,hi],pivot:p};
  (root.userData.joints??=[]).push(meta);
  const set=t=>{
    const q=line(lo,hi,clamp(t));
    if(kind==='show')part.visible=q>=.5;
    else if(kind==='slide')part.position[axis]=q;
    else part.rotation[axis]=q;
    meta.value=q;
    return root;
  };
  (root.controls??={})[name]=set;set(initial);return set;
}
export function toggle(r,m,on=true){
  return motor(r,m,'-',0,1,{kind:'show',initial:on?1:0,p:m.position.toArray()});
}
export function joint(r,m,axis,a,b,t=0){return motor(r,m,axis,a,b,{initial:t,p:m.position.toArray()})}
export function item(name,o,mount,ports,draw){
  const root=group(name,ports,{mount,seed:o.seed??1725});
  const b=new Build(root.userData.seed);
  draw(b,root);
  if(b.idx.length)b.mesh(root,'body');
  return root;
}
export function fade(obj,value=1){
  const v=clamp(value);
  obj.traverse(m=>{
    if(!m.isMesh)return;
    if(!m._base)m._base={material:m.material,cast:m.castShadow};
    const b=m._base;
    if(m.material!==b.material)m.material.dispose();
    m.material=v===1?b.material:Object.assign(b.material.clone(),{transparent:true,opacity:b.material.opacity*v,depthWrite:false,forceSinglePass:true});
    m.castShadow=v===1&&b.cast;
  });
  return obj;
}
export function mapRect(id,w,h,k=0,density=96){
  const t=tile(id);
  const uw=clamp(w*density/t.w,.035,1),vh=clamp(h*density/t.h,.035,1);
  const u=(1-uw)*abs(sin(k*31.51)),v=(1-vh)*abs(cos(k*19.811));
  return (x,y)=>[u+uw*clamp(x),v+vh*clamp(y)];
}
// 实体裁边，正背使用同一轮廓，孔壁为独立窄面。孔内没有遮罩。
export function poly(b,tex,path,z,d,c=1,holes=[],trim=tex){
  const signed=p=>p.reduce((s,[x,y],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-u*y},0);
  const loops=[path,...holes].map((p,i)=>{
    const q=p.slice();if(signed(q)*(i?-1:1)<0)q.reverse();
    return q;
  });
  const verts=loops.flat(),ps=loops.map(row=>row.map(([x,y])=>new T.Vector2(x,y)));
  const tris=T.ShapeUtils.triangulateShape(ps[0],ps.slice(1));
  const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
  const x0=min(...xs),y1=max(...ys),w=max(...xs)-x0,h=y1-min(...ys);
  const uv=mapRect(tex,w,h,b.seed++);
  for(const s of S){
    const off=b.p.length/3;
    for(const [x,y] of verts)b.vertex([x,y,z+s*d/2],uv((x-x0)/w,(y1-y)/h),c,tex);
    for(const [i,j,k] of tris)b.tri(off+i,off+(s>0?j:k),off+(s>0?k:j));
  }
  for(const row of loops)for(let i=0;i<row.length;i++){
    const [x,y]=row[i],[u,v]=row[(i+1)%row.length];
    const low=z-d/2,high=z+d/2,f=mapRect(trim,hypot(u-x,v-y),d,b.seed++);
    b.face(trim,[[x,y,low],[u,v,low],[u,v,high],[x,y,high]],tone(c,trim!==tex?1:1.08),[f(0,0),f(1,0),f(1,1),f(0,1)]);
  }
}
// 多面棱石，顶底找平。斜角以小块切去，端面见暗芯，主皮沿砌层裁样。
export function block(b,t,p,d,c=1,bevel=.018,rough=0,seed=1){
  const [x,y,z]=p,[w,h,l]=d,R=rng(1381+(seed|0)*1359);
  const a=min(w*.22,h*.30,l*.27,bevel),k=min(a*.51,h*.15,l*.17);
  const half=w/2,dep=l/2,up=h/2;
  const edges=[[-half+a,-dep],[half-a,-dep],[half,-dep+a],[half,dep-a],[half-a,dep],[-half+a,dep],[-half,dep-a],[-half,-dep+a]];
  const outline=edges.map(([u,v])=>[u,v+(R()-.5)*rough]);
  const sections=[[-up,k],[-up+k,0],[up-k,0],[up,k]].map(([dy,r])=>outline.map(([u,v])=>[x+u*(1-r/half),y+dy,z+v*(1-r/dep)]));
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    const f=mapRect(t,len(sub(sections[1][j],sections[1][i])),h,b.seed++);
    for(let m=0;m<3;m++){
      const A=sections[m],B=sections[m+1],u=(A[i][1]-y+up)/h,v=(B[i][1]-y+up)/h;
      const tint=(m===0?.73:m===2?1.22:1)*(i%2?.92:1);
      b.face(t,[A[i],B[i],B[j],A[j]],tone(c,tint),[f(0,u),f(0,v),f(1,v),f(1,u)]);
    }
  }
  const uv=mapRect(t,w,l,b.seed++);
  for(const s of S)b.face(t,sections[s>0?3:0],tone(c,s>0?1.08:.78),outline.map(([u,v])=>uv(u/w+.5,v/l+.5)),mul(Y,s));
}
export function wedge(b,tex,x,z,y,h,ri,ro,a0,a1,c=1,n=3){
  const path=[...sweep(x,z,ro,a0,a1,n),...sweep(x,z,ri,a1,a0,n)];
  b.local([0,y+h/2,0],[PI/2,0,0],()=>poly(b,tex,path,0,h,c));
}
export function chain(b,path,count,r=.027,gauge=.007,tex='iron',c=1){
  for(let i=0;i<count;i++){
    const a=path(i/count),d=path((i+1)/count),v=sub(d,a);
    const m=lerp(a,d,.5),t=norm(v),axis=abs(t[0])<.9?X:Z;
    const side=norm(cross(t,axis)),q=i%2?cross(side,t):side;
    b.path(tex,circle(8,u=>add(m,add(mul(t,(len(v)/2+gauge*1.1)*cos(u)),mul(q,r*sin(u))))),gauge,c,4,true);
  }
}
export function sprig(b,p,dir,w,t='leaf',c=1){
  const end=add(p,dir),across=mul(norm(cross(dir,abs(dir[2])<.7?Z:Y)),w);
  const mid=lerp(p,end,.47),ridge=add(mid,mul(norm(cross(across,dir)),w*.34));
  for(const s of S){
    const edge=add(mid,mul(across,s));
    b.face(t,[p,edge,ridge],tone(c,.92),[[.5,1],[.5+s*.46,.51],[.5,.5]]);
    b.face(t,[edge,end,ridge],tone(c,s<0?1.15:1),[[.5+s*.46,.51],[.5,.01],[.5,.5]]);
  }
}
export function rivetBand(b,p,d,n=3,tex='iron',cap='brass',s=1){
  b.box(tex,p,d,.91);
  const u=d[0]>d[1]?0:1;
  for(let i=0;i<n;i++){
    const a=p.slice();a[u]+=d[u]*.77*(n===1?0:i/(n-1)-.5);
    stud(b,a[0],a[1],a[2]+s*d[2]/2,min(.024,d[1-u]*.26),s,cap);
  }
}

export function fitting(id,num,o={}){
  const name=id.replace('-','_')+'_'+num;
  return (mount,ports,draw,position=O,rotation=0)=>{
    const r=item(name,o,mount,ports,draw);
    r.userData.place={position,rotation};
    return r;
  };
}
export function hang(root,m){
  const {position,rotation}=m.userData.place;return put(root,m,position,rotation);
}
export function portWorld(m,key){
  const {p,n}=m.userData.ports[key];m.updateWorldMatrix(true,false);
  return {p:new T.Vector3(...p).applyMatrix4(m.matrixWorld).toArray(),n:new T.Vector3(...n).transformDirection(m.matrixWorld).toArray()};
}
