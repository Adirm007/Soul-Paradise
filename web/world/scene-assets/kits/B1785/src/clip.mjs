// 在实际三角形上裁屋面。各出口裁去覆盖层和内衬，插口内壁由单独的翻折实体封边。
// 逐个半平面取互斥差集。相交点同步插值 uv、顶点色，不把背面图片贴进洞里。
import {cross,sub,len,lerp} from './brush.mjs';
const read=(f,i)=>({source:i,p:f.pos.slice(i*3,i*3+3),q:f.uv.slice(i*2,i*2+2),c:f.rgb.slice(i*3,i*3+3)});
function split(poly,signed) {
 const inside=[],outside=[];
 let a=poly.at(-1),da=signed(a.p);
 for(const b of poly){
   const db=signed(b.p);
   if((da<0)!==(db<0)){
     const t=da/(da-db),point={};
     for(const k of ['p','q','c'])point[k]=a[k].map((n,i)=>lerp(n,b[k][i],t));
     outside.push(point);inside.push(point);
   }
   (db<0?inside:outside).push(b);
   a=b;da=db;
 }
 return [inside,outside];
}
function indexed(g){
 const ids=new Map();
 function index(v){
   const key=v.source??v;
   if(!ids.has(key)){
     ids.set(key,g.pos.length/3);
     g.pos.push(...v.p);g.uv.push(...v.q);g.rgb.push(...v.c);
   }
   return ids.get(key);
 }
 return (a,b,c)=>{
   if(len(cross(sub(b.p,a.p),sub(c.p,a.p)))<1e-9)return;
   g.ix.push(index(a),index(b),index(c));
 };
}
export function excise(p,planes) {
 for(const [id,f] of p.parts){
   const g={pos:[],uv:[],rgb:[],ix:[]};
   const emit=indexed(g);
   for(let i=0;i<f.ix.length;i+=3){
     let poly=[0,1,2].map(j=>read(f,f.ix[i+j]));
     if(planes.some(s=>poly.every(v=>s(v.p)>=0))){emit(...poly);continue}
     for(const s of planes){
       const [inside,outside]=split(poly,s);
       for(let j=1;j<outside.length-1;j++)emit(outside[0],outside[j],outside[j+1]);
       if(inside.length<3)break;
       poly=inside;
     }
   }
   if(g.ix.length)p.parts.set(id,g);else p.parts.delete(id);
 }
}
export function hole(p,contour){
 // 俯视逆时针按 X、Z 升序定义的凸轮廓，内侧取负。
 const planes=contour.map(([x,z],i)=>{
   const [u,v]=contour[(i+1)%contour.length];
   return ([a,,b])=>(a-x)*(v-z)-(b-z)*(u-x);
 });
 excise(p,planes);
}
export function deform(p,f){
 for(const {pos} of p.parts.values())
   for(let i=0;i<pos.length;i+=3){
     const q=f(pos[i],pos[i+1],pos[i+2]);
     for(let j=0;j<3;j++)pos[i+j]=q[j];
   }
}

// 下陷前沿局部格线切开长边。只拆跨格三角形，窄杆沿长度分段，
// 避免同时对子边递归二分。边界、压条和相邻面共享同一组切分平面。
export function refine(p,resolution=.2,cz=0){
 const k=Math.round(1/resolution);
 const axes=[0,2].flatMap(a=>Array.from({length:2*k-1},(_,i)=>[a,(a?cz:0)+(i+1-k)/k]));
 for(const [id,f] of p.parts){
   const g={pos:[],uv:[],rgb:[],ix:[]};
   const emit=indexed(g);
   for(let i=0;i<f.ix.length;i+=3){
     const tri=[0,1,2].map(j=>read(f,f.ix[i+j]));
     let polygons=[tri];
     const x=tri.map(t=>t.p[0]),z=tri.map(t=>t.p[2]);
     if(Math.max(Math.max(...x)-Math.min(...x),Math.max(...z)-Math.min(...z))<resolution*1.28){emit(...tri);continue}
     if(!(Math.min(...x)>=.93||Math.max(...x)<=-.93||Math.max(...z)<=cz-.93||Math.min(...z)>=cz+.93)){
       for(const [a,t] of axes){
         const q=a===0?x:z;
         if(Math.min(...q)>=t-1e-7||Math.max(...q)<=t+1e-7)continue;
         const list=[];
         for(const poly of polygons){
           const [u,v]=split(poly,w=>w[a]-t);
           if(u.length>=3)list.push(u);
           if(v.length>=3)list.push(v);
         }
         polygons=list;
       }
     }
     for(const poly of polygons){
       const pts=poly.filter((a,i)=>len(sub(a.p,poly[(i+1)%poly.length].p))>1e-6);
       if(pts.length<3)continue;
       for(let j=1;j<pts.length-1;j++)emit(pts[0],pts[j],pts[j+1]);
     }
   }
   p.parts.set(id,g);
 }
}
