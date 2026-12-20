// 取 B337 已验木作共用 Shop 与合批方法，改用本批图集。增补厚玻璃和可逆遮挡。
// 小型造型工具。局部坐标烘进同一几何，只有要独立移动、显隐的实物另分组。
import * as T from '/three.module.js';
import {width,height,atlas,UV} from './chips.mjs';
export const {PI,abs,sin,cos,atan2,hypot,max,min,sqrt}=Math,TAU=PI*2;
export const both=[-1,1],X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
export const plus=(p,q)=>p.map((v,i)=>v+q[i]),minus=(p,q)=>p.map((v,i)=>v-q[i]);
export const mul=(p,f)=>p.map(v=>v*f),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
export const unit=p=>mul(p,1/(hypot(...p)||1)),clamp=(x,a=0,b=1)=>max(a,min(b,x));
export const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const fract=x=>x-Math.floor(x);
export function roll(x,y,s=0){
 let n=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(s,83492791));
 n=Math.imul(n^(n>>>13),0x51d7348d);return ((n^(n>>>16))>>>0)/4294967296;
}
let pending,body,ghost,glass;
const pool=new Map(),materials=new WeakMap();
export async function prepare(loader=new T.TextureLoader()){
 if(!pending)pending=(async()=>{
   const [map,hrm]=await Promise.all(['stonewood','relief'].map(k=>loader.loadAsync(new URL('../maps/'+k+'.png',import.meta.url).href)));
   for(const texture of [map,hrm]){
     const color=texture===map;
     if(texture.image.width!==width||texture.image.height!==height)throw Error('图集尺寸不符');
     texture.name=color?'B1033.color':'B1033.height-rough-metal';
     texture.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
     texture.magFilter=color?T.NearestFilter:T.LinearFilter;
     texture.minFilter=T.LinearMipmapLinearFilter;
     texture.anisotropy=4;texture.generateMipmaps=true;texture.needsUpdate=true;
   }
   body=new T.MeshStandardMaterial({name:'B1033 · 盐井藏阶',vertexColors:true,map,bumpMap:hrm,bumpScale:.0021,
      roughnessMap:hrm,roughness:1,metalnessMap:hrm,metalness:1,envMapIntensity:.87});
   ghost=body.clone();ghost.name='B1033 · 遮挡';ghost.transparent=true;ghost.opacity=.115;ghost.depthWrite=false;
   glass=body.clone();glass.name='B1033 · 厚玻璃';
   Object.assign(glass,{roughness:.62,metalness:.34,transparent:true,opacity:.66,depthWrite:false,side:T.DoubleSide,forceSinglePass:false});
   return body;
 })().catch(e=>{pending=null;throw e});
 return pending;
}
export function finishes(){return {body,glass,ghost}}
export function release(){
 for(const master of pool.values())master.traverse(o=>o.geometry?.dispose());
 pool.clear();
 if(body){body.map.dispose();body.roughnessMap.dispose();body.dispose();ghost.dispose();glass.dispose()}
 body=ghost=glass=pending=undefined;
}
export function cutaway(root,on=true){
 root.traverse(o=>{
   if(!o.isMesh||o.material!==body&&o.material!==glass&&o.material!==ghost)return;
   if(on&&!materials.has(o)){materials.set(o,[o.castShadow,o.material]);o.material=ghost;o.castShadow=false}
   if(!on&&materials.has(o)){[o.castShadow,o.material]=materials.get(o);materials.delete(o)}
 });
 return root;
}
export function group(name,origin=[0,0,0]){
 const g=new T.Group();g.name=name;g.position.set(...origin);return g;
}
export function mount(root,name,pos,normal=Y){
 const o=new T.Object3D();o.name=name;o.position.fromArray(pos);o.userData.normal=normal;
 root.add(o);(root.userData.anchors??={})[name]=[...pos];return o;
}
export function cached(id,key,build){
 if(!body)throw Error('先 await prepare() 加载 B1033 的两张贴图');
 const k=id+'/'+key;
 if(!pool.has(k)){
   const r=group(id);r.userData.node=id;r.userData.anchors={};
   build(r);pool.set(k,r);
 }
 return pool.get(k).clone(true);
}
export function instance(list){
 // 调用方仅传入固定姿态，保留源根与子网格的局部变换。
 const seen=new Map(),batch=group('B1033.static');
 for(const root of list){
   if(root.parent)throw Error('请传入无父级的独立根');
   root.updateMatrixWorld(true);
   root.traverseVisible(m=>{
     if(!m.isMesh)return;
     if(m.material!==body)throw Error('请只合批 B1033 未淡出的固定件');
     if(!seen.has(m.geometry))seen.set(m.geometry,[]);
     seen.get(m.geometry).push(m.matrixWorld.clone());
   });
 }
 for(const [geo,matrices] of seen){
   const mesh=new T.InstancedMesh(geo,body,matrices.length);mesh.name=geo.name;
   matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;
   mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();batch.add(mesh);
 }
 return batch;
}
const idMatrix=new T.Matrix4(),axis=[X,Y,Z],v3=new T.Vector3();
const wood=['grain','nut','walk','ash','bark'];
function projectedUV(points,n,tex,along,seed){
 const ag=atlas[tex],major=abs(n[0])>abs(n[1])?(abs(n[0])>abs(n[2])?0:2):(abs(n[1])>abs(n[2])?1:2);
 const a=along!=null&&along!==major?along:major===0?2:0;
 const b=3-major-a,us=points.map(p=>p[a]),vs=points.map(p=>p[b]);
 const lowU=min(...us),lowV=min(...vs);
 const du=max(...us)-lowU,dv=max(...vs)-lowV;
 const su=min(ag.density/ag.w,.992/(du+.00001)),sv=min(ag.density/ag.h,.992/(dv+.00001));
 const u0=(1-du*su)*fract(.177+seed*.6180339),v0=(1-dv*sv)*fract(.42+seed*.3472963);
 return us.map((u,i)=>[u0+(u-lowU)*su,v0+(vs[i]-lowV)*sv]);
}
export class Shop{
 constructor(seed=7){this.pos=[];this.col=[];this.nor=[];this.uv=[];this.idx=[];this.seq=seed;this.matrix=idMatrix}
 frame(at,rot,draw){
   const prev=this.matrix;
   const m=rot?.isMatrix4?rot.clone():new T.Matrix4().makeRotationFromEuler(new T.Euler(...(rot??[0,0,0])));
   m.setPosition(...at);
   this.matrix=new T.Matrix4().multiplyMatrices(prev,m);
   try{draw(this)}finally{this.matrix=prev}
   return this;
 }
 face(tex,pts,normal,shade=1,uv,along,seed=this.seq){
   let n=unit(cross(minus(pts[1],pts[0]),minus(pts[2],pts[0])));
   if(!dot(n,n))throw Error('退化面 '+tex+' '+JSON.stringify(pts));
   const reverse=normal&&dot(n,normal)<0;
   if(reverse)n=mul(n,-1);
   const u=uv??projectedUV(pts,n,tex,along,seed);
   const base=this.pos.length/3;
   const vec=v3.fromArray(n).transformDirection(this.matrix).toArray();
   for(let i=0;i<pts.length;i++){
     const s=typeof shade==='function'?shade(pts[i],i):shade;
     const rgb=Array.isArray(s)?s:[s,s,s];
     const p=v3.fromArray(pts[i]).applyMatrix4(this.matrix);
     this.pos.push(p.x,p.y,p.z);this.nor.push(...vec);this.col.push(...rgb);
     this.uv.push(...UV(tex,clamp(u[i][0]),clamp(u[i][1])));
   }
   for(let i=1;i<pts.length-1;i++)this.idx.push(base,base+(reverse?i+1:i),base+(reverse?i:i+1));
   return this;
 }
 // 六面顺纹板、十二道削边与八处角切。用实际最长轴决定纤维，横截面独取年轮。
 box(tex,at,size,bevel=0,shade=1,along=null){
   const r=size.map(x=>x*.5),b=clamp(bevel,0,min(...r)*.88),q=r.map(x=>x-b);
   if(min(...r)<=0)throw Error('板件尺寸无效 '+size);
   const grain=along??size.indexOf(max(...size)),seed=this.seq++;
   const corner=(s,normal)=>s.map((d,i)=>at[i]+d*(i===normal?r:q)[i]);
   const strip=(u,v,w,i)=>{const p=[];p[i]=u;p[(i+1)%3]=v;p[(i+2)%3]=w;return p};
   for(let i=0;i<3;i++)for(const s of both){
     const n=mul(axis[i],s),cap=grain===i&&wood.includes(tex);
     const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([j,k])=>corner(strip(s,j,k,i),i));
     this.face(cap?'end':tex,pts,n,shade*(cap?(tex==='nut'?.49:.91):1),null,grain,seed);
     if(!b)continue;
     for(const t of both){
       const j=(i+1)%3,p=strip(s,t,-1,i),q=strip(s,t,1,i);
       this.face(tex,[corner(p,i),corner(q,i),corner(q,j),corner(p,j)],plus(n,mul(axis[j],t)),shade*1.13,null,grain,seed);
     }
   }
   if(b)for(const i of both)for(const j of both)for(const k of both){
     const n=[i,j,k];this.face(tex,axis.map((_,d)=>corner(n,d)),n,shade*1.17,null,grain,seed);
   }
   return this;
 }
 beam(tex,a,b,w,d=w,bevel=0,shade=1,reference=Z){
   const x=unit(minus(b,a)),ref=abs(dot(x,reference))>.997?Y:reference;
   const y=unit(cross(ref,x)),z=unit(cross(x,y));
   const basis=new T.Matrix4().makeBasis(...[x,y,z].map(p=>new T.Vector3(...p)));
   return this.frame(mul(plus(a,b),.5),basis,()=>this.box(tex,[0,0,0],[hypot(...minus(b,a)),w,d],bevel,shade,0));
 }
 // 凸形或内凹轮廓，点列位于 XY 或 XZ，挤出轴由 dir 指定，缩边沿重心内收。
 shape(tex,path,dir,lo,hi,bevel=0,shade=1,along=0,cap=tex){
   const i=dir===0?2:0,j=3-dir-i,seed=this.seq++;
   const point=([x,y],z)=>{const p=[];p[i]=x;p[j]=y;p[dir]=z;return p};
   const poly=path.map(p=>new T.Vector2(...p));
   const area=T.ShapeUtils.area(poly),sign=Math.sign(area);
   if(abs(area)<1e-9||hi<=lo)throw Error('异常轮廓 '+tex);
   const N=path.length,side=n=>{const a=path[n%N],b=path[(n+1)%N];return unit([sign*(b[1]-a[1]),-sign*(b[0]-a[0])])};
   const b=min(bevel,(hi-lo)*.46),inset=path.map((p,k)=>{
     const a=side(k+N-1),d=side(k);
     const v=[a[0]+d[0],a[1]+d[1]],den=max(.28,v[0]*a[0]+v[1]*a[1]);
     return [p[0]-v[0]*b/den,p[1]-v[1]*b/den];
   });
   const tris=T.ShapeUtils.triangulateShape(inset.map(p=>new T.Vector2(...p)),[]);
   for(const s of both){
     const n=mul(axis[dir],s),h=s>0?hi:lo;
     const points=inset.map(p=>point(p,h)),uv=projectedUV(points,n,cap,along,seed);
     // 等距齿尖严格共线。耳切法在浮点取整时偶尔多给一条零面积的边。
     for(const tri of tris){
      const [a,b,c]=tri.map(k=>points[k]);
      if(hypot(...cross(minus(b,a),minus(c,a)))>1e-10)
       this.face(cap,[a,b,c],n,shade,tri.map(k=>uv[k]));
     }
     if(b)for(let k=0;k<N;k++){
       const t=(k+1)%N;
       this.face(tex,[points[k],points[t],point(path[t],h-s*b),point(path[k],h-s*b)],n,shade*1.15,null,along,seed);
     }
   }
   for(let k=0;k<N;k++){
     const a=path[k],c=path[(k+1)%N];
     this.face(tex,[point(a,lo+b),point(c,lo+b),point(c,hi-b),point(a,hi-b)],point(side(k),0),shade*.91,null,along,seed);
   }
   return this;
 }
 // 回转体母线按下至上列 [高度,半径,亮度]。不以重复零半径顶点封口。
 lathe(tex,at,profile,segments=12,shade=1,{caps=true,phase=0,cap=tex}={}){
   const seed=this.seq++,pt=(n,[y,r])=>plus(at,[r*sin(TAU*n/segments+phase),y,r*cos(TAU*n/segments+phase)]);
   const t=atlas[tex],maxR=max(...profile.map(p=>p[1]));
   const length=hypot(profile.at(-1)[0]-profile[0][0],maxR*.03);
   const du=min(.996,t.density*TAU*maxR/t.w),dh=min(.996,t.density*length/t.h);
   const u0=fract(.618*seed)*(1-du),v0=fract(.416*seed)*(1-dh);
   for(let n=0;n<segments;n++){
     const a=phase+TAU*(n+.5)/segments;
     for(let j=1;j<profile.length;j++){
       const p=profile[j-1],q=profile[j];
       const normal=[(q[0]-p[0])*sin(a),p[1]-q[1],(q[0]-p[0])*cos(a)];
       const lo=u0+du*n/segments,hi=u0+du*(n+1)/segments;
       const v1=v0+dh*(p[0]-profile[0][0])/length,v2=v0+dh*(q[0]-profile[0][0])/length;
       this.face(tex,[pt(n,p),pt(n+1,p),pt(n+1,q),pt(n,q)],normal,
        (_,k)=>shade*(k<2?p[2]??1:q[2]??1),[[lo,v1],[hi,v1],[hi,v2],[lo,v2]]);
     }
   }
   if(caps)for(const s of both){
     const p=s<0?profile[0]:profile.at(-1);
     const uv=Array.from({length:segments},(_,n)=>{
       const a=phase+TAU*n/segments,t=atlas[cap];
       return [.5+sin(a)*min(.49,p[1]*t.density/t.w),.5+cos(a)*min(.49,p[1]*t.density/t.h)];
     });
     const pts=uv.map((_,n)=>pt(n,p));
     this.face(cap,pts,mul(Y,s),shade*(p[2]??1),uv);
   }
   return this;
 }
 cyl(tex,at,r,h,n=12,shade=1,dir=1,bevel=0,rTop=r){
   const a=min(r*.4,rTop*.4,h*.42,bevel),hh=h/2;
   const profile=a?[[-hh,r-a,.97],[-hh+a,r,1.06],[hh-a,rTop],[hh,rTop-a,1.13]]:[[-hh,r],[hh,rTop]];
   return this.frame(at,dir===0?[0,0,-PI/2]:dir===2?[PI/2,0,0]:[0,0,0],
     ()=>this.lathe(tex,[0,0,0],profile,n,shade,{cap:wood.includes(tex)?'end':tex}));
 }
 stud(at,r=.014,dir=2,tex='bronze',shade=1.4,s=1){
   const turn=dir===0?[0,0,-s*PI/2]:dir===2?[s*PI/2,0,0]:[s<0?PI:0,0,0];
   return this.frame(at,turn,()=>this.lathe(tex,[0,0,0],[[-r*.27,r],[r*.22,r*.91,1.09],[r*.55,r*.56,1.29]],8,shade));
 }
 // 沿折线平移截面，适用于铜扣、粗绳和木饰条。闭环首尾共用同一截面。
 tube(tex,path,r,n=6,shade=1,{loop=false,ref=Z,caps=true}={}){
   const count=path.length,span=loop?count:count-1;
   const tangent=i=>{
     const prev=path[i===0?(loop?count-1:0):i-1],next=path[i===count-1?(loop?0:i):i+1];
     return unit(minus(next,prev));
   };
   let up=ref;
   const frames=path.map((p,i)=>{
     const t=tangent(i);
     if(abs(dot(t,up))>.985)up=abs(t[1])<.8?Y:X;
     const q=unit(cross(t,up));up=unit(cross(q,t));
     const rad=typeof r==='function'?r(i):r;
     return Array.from({length:n},(_,j)=>{
       const a=TAU*j/n;return plus(p,plus(mul(q,rad*cos(a)),mul(up,rad*sin(a))));
     });
   });
   const seed=this.seq++;
   for(let i=0;i<span;i++){
     const h=(i+1)%count;
     for(let j=0;j<n;j++){
       const k=(j+1)%n;
       const p=frames[i][j],q=frames[i][k];
       this.face(tex,[p,q,frames[h][k],frames[h][j]],minus(mul(plus(p,q),.5),path[i]),shade,null,null,seed+i);
     }
   }
   if(!loop&&caps){
     this.face(tex,frames[0],mul(tangent(0),-1),shade);
     this.face(tex,frames.at(-1),tangent(count-1),shade);
   }
   return this;
 }
 ring(tex,at,rx,ry,r,dir=2,n=18,shade=1){
   const pts=Array.from({length:n},(_,i)=>{
     const a=TAU*i/n,x=rx*cos(a),y=ry*sin(a);
     return plus(at,dir===2?[x,y,0]:dir===1?[x,0,y]:[0,y,x]);
   });
   return this.tube(tex,pts,r,6,shade,{loop:true,ref:axis[dir]});
 }
 grid(tex,nu,nv,f,normal,shade=1,uv=(u,v)=>[u,v]){
   const row=[];
   for(let y=0;y<=nv;y++){
     const v=y/nv,r=[];row.push(r);
     for(let x=0;x<=nu;x++){
       const u=x/nu;
       r.push({p:f(u,v),uv:uv(u,v),shade:typeof shade==='function'?shade(u,v):shade});
       if(x&&y){
         const corners=[row[y-1][x-1],row[y-1][x],r[x],r[x-1]];
         const d=typeof normal==='function'?normal((x-.5)/nu,(y-.5)/nv):normal;
         this.face(tex,corners.map(c=>c.p),d,(_,k)=>corners[k].shade,corners.map(c=>c.uv));
       }
     }
   }
   return this;
 }
 finish(root,name,translucent=false){
   // 同一固定网格里，接长梁和砌块常有一对相抵的内部端面。
   // 按 Float32 坐标去掉反向的一对，同向面只留第一次。活动件和透明片不跨网格合并。
   const seen=new Map(),positions=new Map(),keys=[],idx=[];
   for(let i=0;i<this.pos.length;i+=3){
    const key=[0,1,2].map(j=>Math.round(Math.fround(this.pos[i+j])*1e6)).join('/');
    if(!positions.has(key))positions.set(key,positions.size);
    keys.push(positions.get(key));
   }
   for(let i=0;i<this.idx.length;i+=3){
    const a=this.idx[i],b=this.idx[i+1],c=this.idx[i+2];
    const key=[keys[a],keys[b],keys[c]].sort((x,y)=>x-y).join('/');
    const prev=seen.get(key);
    if(prev!==undefined){
     const w=idx[prev];
     if(w!==-1&&[0,1,2].reduce((s,j)=>s+this.nor[a*3+j]*this.nor[w*3+j],0)<-.999)
      idx[prev]=idx[prev+1]=idx[prev+2]=-1;
     continue;
    }
    seen.set(key,idx.length);idx.push(a,b,c);
   }
   this.idx=idx.filter(i=>i>=0);
   const geo=new T.BufferGeometry();geo.name=name;
   for(const [key,array,n] of [['position',this.pos,3],['normal',this.nor,3],['uv',this.uv,2],['color',this.col,3]]){
     geo.setAttribute(key,new T.Float32BufferAttribute(array,n));
   }
   geo.setIndex(this.idx);geo.computeBoundingBox();geo.computeBoundingSphere();
   const m=new T.Mesh(geo,translucent?glass:body);m.name=name;m.castShadow=!translucent;m.receiveShadow=true;root.add(m);
   return m;
 }
}
export function rect(x,z,w,d,c=.02){
 const a=w*.5,b=d*.5,k=min(c,.46*w,.46*d);
 return [[x-a+k,z-b],[x+a-k,z-b],[x+a,z-b+k],[x+a,z+b-k],[x+a-k,z+b],[x-a+k,z+b],[x-a,z+b-k],[x-a,z-b+k]];
}
// 将已经定姿的一组同材质节点合并，烘进新网格而不改输入。保留根相对坐标，忽略隐藏层。
// 交互件用原根。楼梯可按三段分别合并，保留遮挡淡出的粒度。
export function consolidate(root){
 if(root.parent)throw Error('只合并无父级的根');
 root.updateMatrixWorld(true);
 const parts=[];
 let vc=0,ic=0;
 root.traverseVisible(m=>{
   if(!m.isMesh)return;
   if(m.material!==body||m.isInstancedMesh||!m.geometry.index)throw Error('只合并 B1033 普通同材质网格');
   parts.push(m);vc+=m.geometry.attributes.position.count;ic+=m.geometry.index.count;
 });
 if(!parts.length)throw Error('没有可合并的面');
 const g=new T.BufferGeometry(),v=new T.Vector3();
 for(const [key,n] of [['position',3],['normal',3],['uv',2],['color',3]]){
   const attr=new T.BufferAttribute(new Float32Array(vc*n),n);
   let at=0;
   for(const mesh of parts){
     const source=mesh.geometry.attributes[key],normal=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
     if(key==='position'||key==='normal'){
       for(let j=0;j<source.count;j++){
         v.fromBufferAttribute(source,j);
         if(key==='position')v.applyMatrix4(mesh.matrixWorld);else v.applyNormalMatrix(normal);
         attr.setXYZ(at+j,v.x,v.y,v.z);
       }
     }else attr.array.set(source.array,at*n);
     at+=source.count;
   }
   g.setAttribute(key,attr);
 }
 const index=new (vc>65534?Uint32Array:Uint16Array)(ic);
 let at=0,offset=0;
 for(const m of parts){
   const g=m.geometry;
   for(let j=0;j<g.index.count;j++)index[at++]=offset+g.index.getX(j);
   offset+=g.attributes.position.count;
 }
 g.setIndex(new T.BufferAttribute(index,1));g.computeBoundingBox();g.computeBoundingSphere();
 const merged=new T.Mesh(g,body);merged.name=root.name+'.static';
 merged.castShadow=merged.receiveShadow=true;
 merged.userData={meshes:parts.length};return merged;
}
