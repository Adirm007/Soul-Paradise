import * as T from '/three.module.js';
import {Paint,range,rand,TAU,field,clamp,mod} from '../../B31/src/pixel.mjs';
import {paintWith,material} from '../../B31/src/pigments.mjs';
import {add,sub,scale,unit,cross,offset,at,radial,up,color,tube,clod,leaf,anchor} from '../../B31/src/builder.mjs';
const {cos,sin,PI,sqrt,pow,abs}=Math;
export const mats=['coppice','needle','palmate','lace','rib','shale','char','ice','bough','pulp'];
const key=id=>'B4057.'+id;
const grey=(n,a=255)=>[n,n,n,a];
// 先画主脉，再逐枚做叶缘和翻亮的一侧。边缘透明像素保留灰度，缩小时没有黑框。
function plume(kind){
 const p=new Paint(48,48,grey(155,0),false),r=rand(591+kind*832);
 const twig=(x,y,u,v,tone)=>{p.dash(x-1,y,u-1,v,grey(tone*.61));p.dash(x,y,u,v,grey(tone))};
 function blade(x,y,u,v,w,t){
   const l=Math.hypot(u-x,v-y)||1,nx=(v-y)/l,ny=(x-u)/l;
   for(let j=0;j<l;j+=.65){
     const k=j/l,a=x+(u-x)*k,b=y+(v-y)*k;
     const span=w*pow(sin(PI*k),kind===2?.57:.74)*(kind===2&&j%3<1?.71:1);
     p.dash(a,b,a-span*nx,b-span*ny,grey(t*.74));
     p.dash(a,b,a+span*nx,b+span*ny,grey(t*.97));
     if(w>1.5&&k<.82)p.px(a,b,grey(Math.min(255,t*1.18)));
   }
 }
 twig(23,0,26,39,168);
 for(const s of [-1,1])for(let j=0;j<4;j++){
   const x=23+.49*j,y=2+j*8+(s===1?2:0),u=x+s*(14-j*1.98),v=y+10;
   twig(x,y,u,v,134+j*16);
   const count=kind===1?11:kind===3?8:4;
   for(let k=0;k<count;k++){
     const a=x+(u-x)*k/count,b=y+(v-y)*k/count;
     for(const sign of [-1,1]){
       const dx=sign===1?s*r(5,9):s*r(-2,2),dy=sign===1?r(.2,5):r(5.5,10),tone=r(123,195)+j*9+k*3;
       if(kind===2)for(const f of [-1,0,1])blade(a,b,a+dx*1.15+f*3,b+dy+1-abs(f),2.4,tone);
       else blade(a,b,a+dx,b+dy,[3,.72,2,1.14][kind],tone);
     }
   }
 }
 for(let i=-1;i<=1;i++)blade(26,34,25+i*5,47-abs(i)*3,kind===1?1:3,239);
 return p;
}
function canopy(){
 const p=new Paint(48,48,grey(84)),r=rand(9017);
 // 含顶端反光、中脉与右下部的叠叶影，几簇短线走向随枝序改变。
 for(let j=0;j<42;j++){
   const x=r(0,48),y=r(0,48),a=r(-PI,PI),v=r(127,213);
   for(let i=0;i<6;i++){
     const t=a+(i%2?-1:1)*r(.61,1.36),u=x+i*cos(a),z=y+i*sin(a),l=r(3,6),q=v+r(-23,28);
     p.dash(u-1,z-1,u+l*cos(t),z+l*sin(t)-1,grey(q*.52));
     for(let k=0;k<l;k++){
       const ax=u+k*cos(t),ay=z+k*sin(t),w=sin(PI*k/l)*1.59;
       p.dash(ax-w*sin(t),ay+w*cos(t),ax+w*sin(t),ay-w*cos(t),grey(q*.83));
       p.px(ax,ay+1,grey(q));
     }
   }
 }
 return p;
}
function surface(kind){
 if(kind==='bough')return canopy();
 if(kind==='pulp'){
    const p=new Paint(48,48,grey(212)),r=rand(35187);
    for(let i=0;i<534;i++){
       const x=r(0,48),y=r(0,48),a=r(0,TAU),l=r(1.27,6.28);
       p.dash(x,y,x+l*cos(a),y+l*sin(a),grey(i%4?240:127),r(.42,.77));
    }
    return p;
 }
 const p=new Paint(48,48),r=rand(4057);
 p.fill((x,y)=>{
   const f=field(x/6,y/8,54,8,6),g=field(x/3,y/2,91,16,24);
   const split=mod(x+f*6,9),vein=mod(y-abs(x-24)*.46+f*2,8);
   if(kind==='rib')return grey(abs(x-24)<1?254:Math.min(250,(x<24?156:193)+25*f+(vein<1.1?27:0)));
   if(kind==='ice')return grey(Math.round(132+f*46+g*40)+(split<1?34:0));
   if(kind==='char')return grey(split<1.12||vein<1&&f<.54?75:split<2.1?225:141+Math.floor(f*5)*15);
   return grey(117+Math.floor(f*4)*23+Math.floor(g*3)*16+(vein<1&&g>.6?31:0));
 });
 if(kind==='shale')for(let i=0;i<114;i++){
   const x=r(0,48),y=r(0,48),d=r(1,4);
   p.oval(x,y,d,d*.65,grey(r(62,150)),.64);
   p.dash(x-d,y+d*.6,x+1,y+d*.6,grey(r(174,254)),.92);
 }
 return p;
}
mats.forEach((name,i)=>paintWith(key(name),()=>i<4?plume(i):surface(name),i<4?{clamp:true,cutoff:.38}:{roughness:i===7?.27:.87}));
let mineral;
export function finish(p,g,name){
 p.attach(g,name);
 for(const m of g.children)if(m.isMesh&&m.material===material(key('ice'))){
    if(!mineral){
      mineral=m.material.clone();mineral.transparent=true;mineral.opacity=.68;mineral.depthWrite=false;
      mineral.forceSinglePass=false;
    }
    m.material=mineral;m.castShadow=false;
 }
}
export function clearIce(){mineral?.dispose();mineral=null}
export const species={
 // 皮色乘数、背阴、受光、叶块尺寸、梢面
  8:[0xc7d6bd,0x234341,0x96b16b,.57,'needle'],
  9:[0xffd1ab,0x344631,0xa4ba52,.43,'coppice'],
 10:[0xffd6a8,0x284738,0x98bc53,.61,'coppice'],
 11:[0xc4bc97,0x195042,0x86c260,.62,'lace'],
 12:[0xffd3ba,0x1b3f45,0x659571,.60,'needle'],
 13:[0xb4be9e,0x234136,0x72a358,.78,'coppice'],
 14:[0xffdfa8,0x215248,0x99bb56,.68,'rib'],
 15:[0xffad98,0x54605b,0xc1be97,.44,'lace'],
 16:[0xffefca,0x56432d,0xd1a64e,.37,'coppice'],
 17:[0x534553,0x6b3732,0xe78c40,.36,'coppice'],
 18:[0xc4cac7,0x303849,0x75916c,.49,'coppice'],
 19:[0xe5b49b,0x1b2e3c,0x4f8068,.55,'needle'],
 20:[0xcbc4b8,0x303448,0x738b82,.55,'coppice'],
 21:[0xffbd83,0x772634,0xf5843e,.57,'palmate'],
 22:[0xe9eff3,0x43545b,0xb5c8a1,.49,'coppice'],
 23:[0xf2d1a5,0x273b39,0x669442,.60,'palmate'],
 24:[0xf4b799,0x473454,0xe88583,.34,'ice']
};
export function sprig(ctx,base,a,span,lift,w,tint,kind,roll=0){
 const p=ctx.f,ax=radial(a+PI/2,w*cos(roll),w*sin(roll)),v=add(base,radial(a,span,lift));
 const A=offset(base,ax,-.39),B=offset(base,ax,.39),C=offset(v,ax,1),D=offset(v,ax,-1);
 const mid=add(at(base,v,.53),[0,.17*w,0]),L=offset(mid,ax,-.88),R=offset(mid,ax,.88);
 const bottom=color(tint,.51),tip=color(tint,1.32);
 p.quad(A,B,R,L,[bottom,bottom,tint,tint],key(kind),[[0,0],[1,0],[1,.52],[0,.52]]);
 p.quad(L,R,C,D,[tint,tint,tip,tip],key(kind),[[0,.52],[1,.52],[1,1],[0,1]]);
}
export function blade(p,o,a,l,h,w,c,k=.34,back){
 const m=add(o,radial(a,l*.46,.48*h)),b=add(o,radial(a,l,h));
 const L=add(m,radial(a+PI/2,w)),R=add(m,radial(a-PI/2,w)),M=offset(m,up,k*w);
 const f=(v,t,uv)=>{
  const s=[color(c,.6),color(c,t),color(c,1.27),c];
  p.face(key('rib'),[o,v,b,M],s,[[.5,0],[uv,.5],[.5,1],[.5,.5]],[0,1,3,1,2,3]);
  if(back){
   const d=[0,-.0018,0];
   p.quad(...[M,b,v,o].map(x=>add(x,d)),back,key('rib'),[[.5,.5],[.5,1],[uv,.5],[.5,0]]);
  }
 };
 f(L,.97,0);f(R,.81,1);
}
// 闭合不规则叶团提供体积。外层弧片随枝散开，内腔留给穿过的枝干。
export function tuft(ctx,o,a,s=1,shade=1){
 const {id,f,pal,far}=ctx,r=rand(50458+Math.floor(ctx.r()*60000));
 const m=pal[3]*s,flat=[8,12,19].includes(id),thin=id===15;
 const y=m*(flat?.30:thin?.78:id===22?.99:.66),q=color(pal[1]).lerp(color(pal[2]),r(.41,.86)).multiplyScalar(shade);
 const center=add(o,radial(a,m*.12,y*.06));
 if(!thin||far)clod(f,center,[m*.69,y*.74,m*.62],color(q,1.44),r,{mat:key('bough'),n:far?6:8,rough:.26});
 const n=far?7:thin?24:flat?22:25;
 for(let i=0;i<n;i++){
   const t=i*2.4+a,h=(i+.6)/n,w=sqrt(1-(h-.32)**2),base=add(center,radial(t,m*.26*w,y*(h-.53)*.55));
   const tint=q.clone().multiplyScalar(r(.73,1.4)*(.46+1.65*h));
   if(thin&&i%3===1)tint.lerp(color(0xf4dace),.55);
   sprig(ctx,base,t,r(.56,.935)*m*w,(h-.37)*y*1.58,m*(thin?.203:.324),tint,pal[4],r(-.95,.95));
 }
 if(id===21||id===23||id===22)for(let j=0;j<(far?2:7);j++){
   const t=a+j*2.4,org=add(center,radial(t,m*.47,r(0,y*.54)));
   const c=color(pal[2],r(.84,1.73));
   if(id===22)blade(f,org,t,.51*m,r(-.18,.15),.154*m,c,.54,color(0xe6ecdd));
   else for(let i=-2;i<=2;i++)blade(f,org,t+i*.55,(.59-abs(i)*.094)*m,((id===21?.2:-.14)-.075*abs(i))*m,.126*m,c);
 }
}
export function berry(p,o,radius,hue=0xd14a27,ratio=1){
 const r=radius;
 tube(p,[[...offset(o,up,-r*.91*ratio),r*.38],[...offset(o,up,-r*.22*ratio),r*.98],[...offset(o,up,r*.51*ratio),r*.88],[...offset(o,up,r*.88*ratio),r*.48]],hue,
 {n:r>.057?8:5,mat:'fruit',ringTint:[color(hue,.48),color(hue,.85),color(hue,1.54),color(hue,.91)]});
}
export const fruitR=.081;
export function crystal(c,o,a,length,tilt=.55){
 const {f,r}=c;
 const point=(k,s)=>[...add(o,radial(a,length*tilt*k,length*k)),abs(length)*s];
 tube(f,[point(0,.27),point(.74,.246),point(1,.024)],0xffbfb1,{n:5,mat:key('ice'),ringTint:[0x996796,0xffbeb7,0xfff6cd]});
 tube(f,[point(0,.156),point(.46,.11),point(.88,.016)],0xfbe2c3,{n:5,mat:key('shale'),ringTint:[0x963c52,0xdb7476,0xffdeba]});
}
export function frond(c,o,a,l,h,dry=false){
 const {id,f,far,pal}=c,r=rand(Math.floor(c.r()*80000)),palm=id===14;
 const pt=t=>add(o,radial(a,l*t,l*(h*t+1.62*t*(1-t))));
 const tint=dry?0xb27c42:pal[2];
 tube(f,range(9,i=>[...pt(i/8),l*(.024-i*.0024)]),color(tint,1.1),{n:4,mat:'willow'});
 const n=far?6:palm?12:16;
 for(let i=0;i<n;i++)for(const sign of [-1,1]){
   const t=.10+.82*i/n+(sign<0?.018:0),s=sin(PI*(.11+t*.85));
   const b=pt(t),k=s*l*(palm?.35:.23);
   const tone=color(tint,r(.71,1.26)*(.45+t));
   blade(f,b,a+sign*(palm?.95:1.24),k,l*((palm?-.11:.013)-t*.11),l*(palm?.078:.047)*(far?1.65:1),tone,palm?.7:.43);
 }
 blade(f,pt(.88),a,l*.18,l*(-.23+h*.09),l*.047,tint);
}
export function crozier(c,o,a,size){
 const path=[[...o,size*.027],[...add(o,radial(a,.09*size,size*.43)),size*.023]];
 for(let i=0;i<=15;i++){
   const angle=i*.43,rad=size*(.177-i*.009);
   path.push([...add(o,radial(a,(.32*size-rad*cos(angle)),.66*size+rad*sin(angle))),size*(.022-i*.00065)]);
 }
 tube(c.f,path,0xcbd678,{n:5,mat:'willow'});
}
