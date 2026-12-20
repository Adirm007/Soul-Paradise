import * as T from '/three.module.js';
import {Smith,TAU,steps,add,sub,len,dot,cross,unit,polar} from './smith.mjs';
import {surfaces} from './materials.mjs';
import {oakUV,regions} from './oak.mjs';
import {rand,lerp,clamp,mod} from './pixel.mjs';
export {T,TAU,steps,add,sub,len,dot,cross,unit,polar,rand,lerp,clamp,mod};
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0],NX=[-1,0,0],NY=[0,-1,0],NZ=[0,0,-1],S=[-1,1];
export const mul=(v,f)=>Array.isArray(v)?v.map(c=>c*f):v*f;
export const at=(p,q,t)=>add(p,sub(q,p),t);
export const circle=(u,v,r,n=12,a=0,ry=r)=>steps(n,i=>[u+r*Math.cos(a+i*TAU/n),v+ry*Math.sin(a+i*TAU/n)]);
export const rect=(x,y,w,h,c=0)=>c?[[x+c,y],[x+w-c,y],[x+w,y+c],[x+w,y+h-c],
  [x+w-c,y+h],[x+c,y+h],[x,y+h-c],[x,y+c]]:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
export const chamfer=(w,d,b)=>rect(-w/2,-d/2,w,d,Math.min(b,w*.24,d*.24));
export const rot=(p,a)=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],-p[0]*Math.sin(a)+p[2]*Math.cos(a)];
export function socket(name,p,n,kind='接面'){return {name,p:p.map(x=>+x.toFixed(6)),n:n.map(x=>+x.toFixed(6)),kind};}
export const faces=(h)=>[socket('foot',O,NY,'底面'),socket('seat',[0,h,0],Y,'顶面')];
function oriented(ring,outer=true){
  const points=ring.map(([x,y])=>new T.Vector2(x,y));
  if((T.ShapeUtils.area(points)>0)!==outer)points.reverse();
  return points;
}
const density=m=>['ice','cliff','loam','calc','salt','lava','reef','silk','sludge','cave','ore'].includes(m)?.2:m==='stone'?.5:['slip','biscuit','weave','glass','wet','frost','burnish','pulp'].includes(m)?.75:1;
// 面的横向坐标用局部实际长度。橡木的长纤维和端木分别取样，纹向随构件转动。
function boardUV(u,v,id,max,across,cap=false){
  if(cap){
    const a=id%2===0?regions.endA:regions.endB;
    return oakUV(a,.5+u/Math.max(1,max*1.06),.5+v/Math.max(1,across*1.06));
  }
  const w=Math.min(246,96*max),h=Math.min(90,96*across);
  const s=mod(id*137,251)/251, t=mod(id*71,223)/223;
  return oakUV(regions.long,(5+s*(246-w)+w*(.5+u/max))/256,(3+t*(90-h)+h*(.5+v/across))/96);
}
export class Kit extends Smith{
  constructor(seed=1){super(T);this.serial=seed|0;this.random=rand(seed);this.transform=null;this.layers=[];}
  face(m,p,uv,t=1,out=null,tones=null){
    if(this.transform){
      const [f,r]=this.transform;
      if(r){p=[...p].reverse();uv=[...uv].reverse();if(tones)tones=[...tones].reverse();}
      p=p.map(f);if(out)out=sub(f(out),f(O));
    }
    super.face(m,p,uv,t,out,tones);
  }
  map(fn,body,flip=false){
    const save=this.transform;
    this.transform=save?[p=>save[0](fn(p)),flip!==save[1]]:[fn,flip];
    try{body(this)}finally{this.transform=save}
  }
  turn(a,offset,body){this.map(p=>add(rot(p,a),offset),body);}
  layer(name,body){
    const k=new Kit(this.serial+23);k.transform=this.transform;body(k);
    this.layers.push(k.finish(name));
  }
  finish(name,ports=[],spec={}){
    const g=this.group(name,surfaces(this.stocks.keys()));
    for(const node of this.layers)g.add(node);
    for(const p of ports){
      const a=new T.Object3D();a.name='@'+p.name;a.position.set(...p.p);
      a.userData={normal:p.n,role:p.kind,...(p.width!=null?{width:p.width}:{})};g.add(a);
    }
    g.userData={...spec,ports,layers:this.layers.map(g=>g.name)};
    return g;
  }
  // 一道异形材沿折线扫掠。木纹按弧长排布，不贴到剖头。
  sweep(m,path,section,tone=1,guide=Z,{ends=true,loop=false,tip=null,ringTone=null}={}){
    const id=++this.serial,n=section.length,bounds=[0,1].map(i=>Math.max(...section.map(s=>Math.abs(s[i])))*2);
    const spine=path.map(p=>p.slice(0,3));
    const dist=[0];for(let i=1;i<path.length;i++)dist.push(dist[i-1]+len(sub(spine[i],spine[i-1])));
    const L=dist.at(-1);
    let v=guide;
    const frames=spine.map((p,i)=>{
      const d=unit(sub(spine[i+1]??(loop?spine[1]:p),spine[i-1]??(loop?spine.at(-2):p)));
      if(Math.abs(dot(d,v))>.997)v=Math.abs(d[1])>.85?Z:Y;
      const u=unit(cross(v,d));v=cross(d,u);
      return section.map(([x,y])=>add(add(p,u,x*(path[i][3]??1)),v,y*(path[i][4]??path[i][3]??1)));
    });
    const perim=[0];for(let j=0;j<n;j++)perim.push(perim[j]+len(sub(section[j],section[(j+1)%n])));
    for(let i=1;i<path.length;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,a=frames[i-1],b=frames[i],s=perim[j],e=perim[j+1];
      const tex=(u,q)=>m==='oak'?boardUV(u-L/2,q-(s+e)/2,id+j,L,e-s):
        m==='bark'?[q/perim[n],u]:m==='rope'?[q/perim[n],u]:[q*density(m),u*density(m)];
      const factor=n===8&&j%2!==0&&m!=='rope'?1.15:1;
      const c=mul(tone,factor),t1=mul(c,ringTone?.[i-1]??1),t2=mul(c,ringTone?.[i]??1);
      this.face(m,[a[j],a[k],b[k],b[j]], [tex(dist[i-1],s),tex(dist[i-1],e),tex(dist[i],e),tex(dist[i],s)],c,null,[t1,t1,t2,t2]);
    }
    if(ends&&!loop){
      for(const i of [0,path.length-1]){
        const cap=tip??(m==='bark'?'end':m);
        const uv=section.map(([x,y])=>m==='oak'?boardUV(x,y,id+i,...bounds,true):
          cap==='end'?[.5+x*.92/bounds[0],.5+y*.92/bounds[1]]:[x*density(m)+.5,y*density(m)+.5]);
        const dir=sub(path[i],path[i===0?1:i-1]).slice(0,3);
        this.face(cap,frames[i],uv,mul(tone,m==='oak'?1.18:.94),dir);
      }
    }
  }
  bar(m,a,b,w,d,bevel=.009,t=1,guide=Z){this.sweep(m,[a,b],chamfer(w,d,bevel),t,guide);}
  block(m,x,y,z,w,h,d,b=.009,t=1,grain){
    const size=[w,h,d],c=[x,y,z];
    const dir=grain??size.indexOf(Math.max(...size)),axis=[X,Y,Z][dir],r=size[dir]/2;
    const [i,j]=[[1,2],[0,2],[0,1]][dir];
    this.bar(m,add(c,axis,-r),add(c,axis,r),size[i],size[j],b,t,dir===2?Y:Z);
  }
  rod(m,a,b,r,t=1,n=8,R=r){
    const axis=Math.abs(dot(unit(sub(b,a)),Y))>.96?Z:Y;
    const id=++this.serial;
    if(m==='bark'||m==='oak')this.sweep(m,[a,[...b,R/r]],circle(0,0,r,n,id*.13),t,axis);
    else this.pipe(m,[a,b],[r,R],axis,n,t,true,Math.PI/n);
  }
  bolt(x,y,z,r=.024,dir=Z,m='copper',t=1.35){
    this.rod(m,add([x,y,z],dir,-.004),add([x,y,z],dir,r*.62),r,t,6,r*.79);
  }
  // 轴垂直于截面。外廓、内孔和底面取各自绕序。可切拱券、减重孔和检修槽。
  cut(m,shape,lo,hi,t=1,axis=2,holes=[],grain=0){
    const id=++this.serial,outer=oriented(shape),inner=holes.map(h=>oriented(h,false)),rings=[outer,...inner];
    const [u,v]=[[1,2],[2,0],[0,1]][axis],norm=[X,Y,Z][axis];
    const project=(p,q)=>{const a=[];a[u]=p.x;a[v]=p.y;a[axis]=q;return a;};
    const all=rings.flat(),tri=T.ShapeUtils.triangulateShape(outer,inner);
    const min=[Math.min(...outer.map(p=>p.x)),Math.min(...outer.map(p=>p.y))];
    const dim=[Math.max(...outer.map(p=>p.x))-min[0],Math.max(...outer.map(p=>p.y))-min[1]];
    const uv=p=>{
      const a=[p.x-min[0]-dim[0]/2,p.y-min[1]-dim[1]/2];
      return m==='oak'?boardUV(a[grain],a[1-grain],id,dim[grain],dim[1-grain]):
        [p.x*density(m)+.173*id,p.y*density(m)+.127*id];
    };
    for(const q of [lo,hi])for(const ix of tri){
      const verts=ix.map(j=>all[j]);
      // 阶梯型凹多边形的共线角在耳切后可能只剩一条边。
      if(Math.abs(T.ShapeUtils.area(verts))<1e-11)continue;
      this.face(m,verts.map(p=>project(p,q)),verts.map(uv),t,mul(norm,q===lo?-1:1));
    }
    for(const ring of rings)for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],L=a.distanceTo(b);
      const end=Math.abs(grain?b.y-a.y:b.x-a.x)<.48*L;
      const st=(s,d)=>m==='oak'?boardUV(s-L/2,d-(hi+lo)/2,id+i,L,hi-lo,end):
        [s*density(m)+id*.1,d*density(m)];
      this.face(m,[project(a,lo),project(b,lo),project(b,hi),project(a,hi)],
        [st(0,lo),st(L,lo),st(L,hi),st(0,hi)],mul(t,end&&m==='oak'?1.22:ring===outer?.91:.61));
    }
  }
  // 砌体和不规则石料分层收口。截面按 +Z 向 +X 绕行。
  loft(m,rings,t=1,{cap=true,tones=null,grain=false}={}){
    const id=++this.serial,n=rings[0].length;
    const bottom=rings[0],top=rings.at(-1);
    const cu=steps(n+1,i=>i?len(sub(bottom[i%n],bottom[i-1])):0);
    for(let i=1;i<=n;i++)cu[i]+=cu[i-1];
    const H=Math.max(...top.map(p=>p[1]))-Math.min(...bottom.map(p=>p[1]));
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j-1],b=rings[j],s=cu[i],e=cu[i+1];
      const uv=(p,q)=>m==='oak'?boardUV(p[1]-bottom[0][1]-H/2,q-(s+e)/2,id+i,H,e-s):
        [q*density(m)+.137*id,p[1]*density(m)+.183*id];
      const c=mul(t,tones?.[j-1]??1),d=mul(t,tones?.[j]??1);
      this.face(m,[a[i],a[k],b[k],b[i]],[uv(a[i],s),uv(a[k],e),uv(b[k],e),uv(b[i],s)],t,null,[c,c,d,d]);
    }
    if(cap)for(const r of [bottom,top]){
      const pts=r.map(([x,,z])=>new T.Vector2(x,z)),tri=T.ShapeUtils.triangulateShape(pts,[]);
      const mid=r.reduce((a,b)=>add(a,b,1/n),O);
      for(const ix of tri){
        const verts=ix.map(j=>r[j]);
        this.face(m,verts,verts.map(([x,,z])=>m==='oak'?boardUV(x-mid[0],z-mid[2],id,1,1,true):
          [x*density(m)+.137*id,z*density(m)+.183*id]),mul(t,r===top?(tones?.at(-1)??1):.77),r===top?Y:NY);
      }
    }
  }
  slab(m,x,y,z,w,h,d,b=.014,t=1,corner=b*1.5){
    b=Math.min(b,h*.29,w*.18,d*.18);
    const ring=(j,s)=>chamfer(w-2*s,d-2*s,Math.min(corner*.82,(w-2*s)*.2,(d-2*s)*.2)).map(([u,v])=>[x+u,y+j,z-v]);
    if(!b)return this.loft(m,[ring(0,0),ring(h,0)],t);
    this.loft(m,[ring(0,b),ring(b,0),ring(h-b,0),ring(h,b)],t,{tones:[.66,.9,1,1.19]});
  }
  band(m,y,h,r,wall=.021,t=1,n=16,c=O){
    const b=Math.min(wall*.34,h*.18);
    this.spin(m,[[r-wall,y,.7],[r-b,y,.77],[r,y+b,t],[r,y+h-b,t],[r-b,y+h,1.32*t],[r-wall,y+h,t],[r-wall,y,.7]],n,Math.PI/n,c);
  }
  loop(m,c,rx,ry,r,t=1,n=14,guide=Z){
    const h=guide===Y?Z:Y,w=guide===X?Z:X;
    const path=steps(n+1,i=>add(add(c,w,rx*Math.cos(i*TAU/n)),h,ry*Math.sin(i*TAU/n)));
    this.sweep(m,path,circle(0,0,r,5),t,guide,{loop:true});
  }
}
