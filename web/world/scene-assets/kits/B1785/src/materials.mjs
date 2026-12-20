// B1785 · 灰潮线。共享 32 个局部色块，纹素原点左下。
// FOR-01 / OBJ-01 / WAY-01 / LIT-01 / OBJ-02 v1 的笔触在 inks.mjs，出处可逐片核对。
import * as T from '/three.module.js';
import {samples} from './inks.mjs';
import {Paint,rand,ramp,field,mod,tint,clamp,mix,TAU} from './pixel.mjs';
const {sin,cos,round,floor,abs,hypot}=Math;
// 暗、中、亮、磨损，线性粗糙度、金属度。
export const dyes={
 straw:['麦秆','673822 b87734 e6af54 ffd989',.95,0],
 cut:['秆截面','6b3824 c58a43 f5be72 fce0a1',.92,0],
 twine:['麻索','6b3c2a b97b42 d99f54 f4ce8d',.9,0],
 oak:['油橡木','46252a 794332 b97244 dea366',.79,0],
 bark:['老树皮','301f27 50352d 8a5741 bf8860',.95,0],
 rings:['年轮','562e2b b16a3d d99b5d f4cf8e',.85,0],
 willow:['柳枝','503125 94603b c18a50 e3b874',.8,0],
 flax:['粗麻背带','8b6047 d8b785 f7d99e ffeacc',.94,0],
 copper:['折边铜','573236 b06443 da9061 f8c588',.56,.38],
 bronze:['铸铜','4b2b2c b36c3b e3aa51 f7d58b',.53,.52],
 iron:['锻铁','242332 505163 717888 a0a8b4',.63,.44],
 zinc:['镀锌板','38343d 767d8d a7b4bd d3d8d4',.61,.37],
 glass:['厚玻璃','283148 627b96 91b8cb c1d9de',.25,.03],
 lead:['铅皮','222638 43516f 7189a4 acb9cd',.66,.26],
 soot:['煤尘','25232c 504745 866756 b79a78',.92,.08],
 rubber:['胶圈','100f1a 211e28 393541 625261',.87,0],
 clay:['夯土','633737 a55439 d2814d ecac71',.93,0],
 lime:['石灰岩','44394a 96847a c6ad92 f0d7ac',.87,0],
 rock:['灰紫石','302d39 686573 9196a3 aaa9ac',.85,0],
 slate:['夜色板岩','202334 38425a 5d7190 8899b1',.77,.06],
 soil:['腐土','211b25 473132 664439 a17854',.96,0],
 turf:['海草地','293131 525e34 929340 cfc46b',.95,0],
 leaf:['葡萄叶','202739 3c5943 86944c c5b764',.88,0],
 berry:['葡萄皮','261e38 493054 875675 d39683',.57,0],
 cloth:['酒红帆布','481e35 883244 b95849 e9966a',.91,0],
 band:['蓝染包边','152237 304365 546388 a4afbb',.92,0],
 peel:['桦皮','44282a 945d3f c79163 fbd498',.91,0],
 patina:['铜绿','243342 44615e 7f9c83 b7c2a0',.84,.12],
 brass:['磨亮黄铜','7e4829 e3aa51 f4cc82 ffe7a5',.42,.54],
 salt:['积盐','645a60 a8a097 d7cfba f7eace',.86,0],
 hide:['马具皮','32182a 682e2b a54933 c27e51',.72,0],
 pitch:['密封沥青','181523 2b2230 413443 76615c',.82,.05]
};
const N=96;
const source=(s,x,y)=>s.pal[parseInt(s.rows[mod(y,s.h)][mod(x,s.w)],32)];
function texel(id,i){
 const r=rand(2521+71*i),p=new Paint(N,N),a=ramp(dyes[id][1]);
 const basic=samples[id];
 p.fill((x,y)=>{
   const b=field(x/12,y/12,i,8,8),c=field(x/4,y/4,i+23,24,24),l=field(x/8,y/2,i+7,12,48),
     v=field(x/2,y/16,315+i,48,6),e=field(x/24,y/8,i+11,4,12),f=field(x/3,y/3,44,32,32);
   const q=t=>mix(a[clamp(floor(t),0,3)],a[clamp(floor(t)+1,0,3)],t-floor(t));
   if(id==='rings')return source(basic,floor(x*basic.w/N),floor(y*basic.h/N));
   if(id==='oak')return tint(source(basic,x,y),.84+.12*b);
   if(id==='glass'){
     const g=source(basic,x,y),d=mod(x-.61*y,48);
     return mix(g,a[3],(d<2.2?.41:d>6&&d<13?.17:.07)+b*.14);
   }
   if(id==='twine')return tint(source(basic,x,y),mod(x+y*.48,5)<1.3?.72:1.06);
   if(basic)return source(basic,x,y);
   const t= .54 + b*.55+c*.32+(f>.83?.27:0);
   if(id==='straw')return q(.37+v*1.65+.26*c-.2*e);
   if(id==='willow')return q(.46+l*.98+.32*e);
   if(id==='zinc'||id==='lead'||id==='soot'){
     const dust=mix(q(.59*b+.46*c+.52*v+.34),source(samples.iron,x,y),.23);
     return id==='zinc'&&b+c+v>2.11?mix(dust,[147,74,44],.79):dust;
   }
   if(id==='copper'){
     const k=b*.82+.25*v+.19*f;
     const m=mix(q(.67+b*.67+v*.45),source(samples.bronze,x,y),.4);
     return k>.93?mix(m,k>1.04?[125,158,132]:[65,98,92],.82):m;
   }
   if(id==='cloth'||id==='band')return tint(q(.69+b*.34+e*.21),source(samples.flax,x,y)[1]/184);
   if(id==='clay')return q(.38+.52*e+.47*b+.26*c+.32*l);
   if(id==='slate'||id==='lime')return mix(q(.6+.52*e+.42*b+.17*f),source(samples.rock,x,y),id==='lime'?.17:.29);
   if(id==='peel')return mix(q(.3+.73*l+.62*b+.48*v),source(samples.bark,x,y),.18);
   if(id==='soil')return q(.28+.67*e+.36*f+.39*l);
   if(id==='turf'||id==='leaf')return q(.14+.91*b+.68*c+.36*l);
   if(id==='brass')return mix(tint(source(samples.bronze,x,y),1.25),q(t+.37),.67);
   return q(t);
 });
 if(id==='straw'||id==='willow'){
   const vertical=id==='straw';
   for(let j=0;j<460;j++){
     const x=r(0,N),y=r(0,N),len=r(3,vertical?31:18),f=r(-1,1);
     const s=a[j%5===0?3:j%3?0:2];
     p.dash(x,y,x+(vertical?f:len),y+(vertical?len:f),s,r(.16,.68));
     if(j%8===0)p.dash(x,y,x+2,y-1,a[2],.61);
   }
 } else if(id==='cut') {
   for(let j=-1;j<25;j++)for(let i=0;i<22;i++){
     const x=i*4.5+(j%2)*2.3+r(-1,1),y=4*j+r(-1,1),s=r(1.1,2.3);
     p.oval(x,y,s,s*.84,a[0]);p.oval(x,y+.6,s*.93,s*.72,a[j%4?2:3]);p.oval(x,y+.6,s*.54,s*.44,a[0]);
   }
 } else if(['copper','bronze','iron','zinc','lead','soot','brass','patina'].includes(id)) {
   for(let j=0;j<130;j++){
     const x=r(0,N),y=r(0,N),k=r(1,5);
     p.oval(x,y,k,k*.56,a[j%2?2:0],.12);
     if(j%4===0)p.dash(x,y,x+r(-3,2),y+k,a[j%8?0:3],.47);
   }
   if(id==='copper'||id==='zinc')for(let n=0;n<N;n++){
     for(const x of [0,24,48,72,96]){
       const k=field(n/6,x,332,16)*6;
       for(let u=0;u<k;u++)if(r()>.14)p.px(x+u,n,id==='copper'?['#2d4849','#86a58b','#477565'][u%3]:'#793a30',.45);
     }
   }
 } else if(['rock','lime','slate','peel','soil','clay','turf'].includes(id)){
   const plant=id==='turf';
   p.flecks(r,145,plant?3:6,2,a);
   for(let j=0;j<(plant?680:122);j++){
     const x=r(0,N),y=r(0,N),k=r(.5,plant?4:8);
     if(plant)p.dash(x,y,x+r(-3,2),y+k,a[j%3===0?2:j%7?0:3],r(.38,.78));
     else {
       p.dash(x,y,x+k,y+r(-1,1),a[0],.42);
       p.dash(x,y+1,x+k*.7,y+1,a[3],.31);
     }
   }
   if(id==='soil')for(let j=0;j<32;j++){
     let x=r(0,N),y=r(0,N);
     for(let u=0;u<11;u++){p.px(x,y,a[2],.78);x+=r(-1,1);y-=1}
   }
 }
 if(['cloth','band'].includes(id))for(const x of [2,93])for(let y=0;y<N;y++){
   p.px(x-1,y,a[0],.7); if(y%4<2)p.px(x,y,'#e6bc78',.82);
 }
 return p;
}
const ids=Object.keys(dyes),pad=16,stride=128,w=1024,h=512;
export const layout=Object.fromEntries(ids.map((id,i)=>[id,{x:i%8*stride+pad,y:(i>>3)*stride+pad,w:N,h:N}]));
export function pigmentUV(id,u,v){
 const q=layout[id]; if(!q)throw Error('未知色块 '+id);
 return [(q.x+clamp(u)*95+.5)/w,(q.y+clamp(v)*95+.5)/h];
}
let cache;
export function atlas() {
 if(cache)return cache;
 const color=new Paint(w,h),response=new Paint(w,h);
 ids.forEach((id,i)=>{
   const p=texel(id,i),{x,y}=layout[id],[,,rough,metal]=dyes[id];
   for(let v=-pad;v<N+pad;v++)for(let u=-pad;u<N+pad;u++){
     const U=clamp(u,0,N-1),V=clamp(v,0,N-1),c=p.get(U,V);
     const polish=(c[0]+c[1]+c[2]-338)/820;
     color.px(x+u,y+v,c);
     response.px(x+u,y+v,[0,round(255*clamp(rough-polish*(metal?.32:.13))),round(255*metal),255]);
   }
 });
 const texture=(p,name,space)=>{
   const t=new T.DataTexture(p.data,w,h,T.RGBAFormat,T.UnsignedByteType);
   Object.assign(t,{name,colorSpace:space,generateMipmaps:true,magFilter:T.NearestFilter,minFilter:T.LinearMipmapLinearFilter,anisotropy:4});
   t.needsUpdate=true;return t;
 };
 const map=texture(color,'B1785 / 颜色',T.SRGBColorSpace),rm=texture(response,'B1785 / 粗糙金属',T.NoColorSpace);
 const mat=new T.MeshStandardMaterial({name:'B1785 · 混合表面',map,metalnessMap:rm,roughnessMap:rm,metalness:1,roughness:1,side:T.DoubleSide,shadowSide:T.DoubleSide,vertexColors:true});
 const glass=mat.clone();
 Object.assign(glass,{name:'B1785 · 夹厚玻璃',transparent:true,opacity:.41,depthWrite:false,forceSinglePass:false});
 return cache={color,response,layout,pad,mat,glass,map,rm};
}
export const material=(key='solid')=>key==='glass'?atlas().glass:atlas().mat;
export function disposeAtlas(){
 if(cache){for(const k of ['mat','glass','map','rm'])cache[k].dispose();cache=null}
}
