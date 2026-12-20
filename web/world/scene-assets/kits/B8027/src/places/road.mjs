// 山壁凿道。名义步距与 B5589 一致，肩部、开槽和缺边都不增加可走宽度。
import {Kit,TAU,steps,add,mul,socket,X,NX,Y,NY,Z,NZ,O,S,circle} from '../jobs/kit.mjs';
const axes={N:NZ,S:Z,E:X,W:NX},turn={S:0,E:1,N:2,W:3};
const gaps=[null,[-.4,.4,.2,1],[-.4,.4,.2,1],[-.2,.2,-1,1],[-.2,.2,-.6,.6]];
export function routeInfo(group,n){
 const shoulder=group==='A'&&n===3,narrow=group==='A'&&n===2,ramp=group==='A'&&n===4;
 const taper=group==='B'&&n===5,exits=group==='B'?['','WS','WES','WENS','W','WE'][n]:'WE';
 const w=shoulder?.5:narrow?1:2,damage=group==='C'?n:0;
 return {shoulder,narrow,ramp,taper,exits,damage,w,width:x=>taper?1.5-.5*x:w,rise:x=>ramp?.18*(x+1):0};
}
function chips(k,s,far){
 // 内缘凿痕逐次向背坡走，端头留出相邻出口。顶面齐零，凿痕仅在肩带上。
 const N=far?5:10;
 for(let j=0;j<N;j++){
   const x=-1+(j+.5)*2/N,wide=2/N;
   if(s.damage===3&&Math.abs(x)<.2-1e-6)continue; // 槽的北口和南口均留水道。
   const h=k.random(.095,.203);
   k.slab('cliff',x,-.195,-s.w/2+.076,wide-.002,h+.195,.148,.01,k.random(.69,1.01),.019);
   for(let i=0;i<(far?1:3);i++){
     const a=[x+wide*(.28-i*.27),.013,-s.w/2+.154],b=add(a,[.031,h*.61,-.007]);
     k.bar('cliff',a,b,.022,.016,.002,.41);
     k.bar('cliff',add(a,[.013,.007,0]),add(b,[.012,.006,.001]),.008,.012,.001,1.48);
   }
 }
}
function scarp(k,s,far){
 const N=far?7:15,side=s.w/2;
 for(let j=0;j<N;j++){
   const x=(j+.5)*2/N-1,h=k.random(.071,.256);
   if(s.damage&&s.damage<=2&&Math.abs(x)<.46||s.damage===3&&Math.abs(x)<.29)continue;
   const reach=k.random(.047,.133);
   k.slab('cliff',x,-.294,side-.077,2/N-.005,h+.039,reach*1.18,.011,k.random(.61,.91),.012);
   k.slab('cliff',x,-.127,side-.091,2/N-.001,.126,.109,.008,k.random(.83,1.22),.011);
 }
}
function tread(k,s,far){
 const z=s.w*.5,a=s.damage,slot=a>=3,edge=a===1||a===2;
 const patch=points=>k.cut('cliff',points.map(([x,z])=>[z,x]),-.253,0,.97,1);
 if(edge)patch([[-1,-z],[1,-z],[1,z],[.4,z],[.4,.2],[-.4,.2],[-.4,z],[-1,z]]);
 else if(slot){
   for(const t of S)patch([[t,-z],[t*.2,-z],[t*.2,z],[t,z]]);
   if(a===4)for(const t of S)patch([[-.2,.6*t],[.2,.6*t],[.2,t],[-.2,t]]);
   const depth=a===3?2:1.2;
   k.slab('cliff',0,-.281,0,.4,.076,depth,.006,.47);
   k.block(a===3?'wet':'iron',0,-.207,0,.25,.019,depth-.043,.003,a===3?[.12,.2,.25]:1.03);
   for(const side of S)k.block('iron',side*.175,-.089,0,.048,.082,depth,.006,.84);
 }else{
   // 裸露外缘只在两端之间退入，端部仍为整宽。路肩内线保持平直。
   const points=[[-1,-z],[1,-z],[1,z]];
   if(!s.exits.includes('S'))for(let j=1;j<14;j++)points.push([1-j/7,z-k.random(.008,.067)]);
   points.push([-1,z]);patch(points);
 }
 // 压实走向只用窄条和磨损的浅层。十字中心无预绘方向标。
 for(const d of s.exits){
   k.turn(turn[d]*TAU/4,O,()=>{
     const l=far?3:8;
     for(let j=0;j<l;j++){
       const x=k.random(-z*.59,z*.59),u=.102+j*.84/l;
       if(s.damage&&u<.52)continue;
       const len=k.random(.05,.135),t=k.random(.006,.019);
       k.cut('cliff',[[u-len*.5,x],[u,x-t],[u+len*.5,x],[u+.015,x+t*.46]],-.014,.0015,k.random(.63,1.43),1);
     }
   });
 }
 if(s.shoulder){
    // 肩内侧的承舌从下方嵌进路板缺沿。上缘下降 .018，给不规则的断面留余量。
    k.block('cliff',0,-.113,-.287,2,.19,.092,.003,.89);scarp(k,s,far);return;
 }
 if(!s.exits.includes('N'))chips(k,s,far);
 if(!s.exits.includes('S'))scarp(k,s,far);
 for(const d of ['E','W'])if(!s.exits.includes(d))k.turn((turn[d]+2)*TAU/4,O,()=>chips(k,s,true));
 if(edge)for(const side of S)for(let i=0;i<4;i++)
   k.slab('cliff',side*.409,-.15,.32+i*.175,.071,.13,.153,.012,.55+i*.13,.019);
 if(a===2)k.layer('repair',q=>{
   for(const x of S)q.block('oak',x*.276,-.125,.534,.097,.094,.925,.007,.75);
   for(let i=0;i<6;i++){
     const z=.268+.133*i;
     q.block('oak',0,-.04,z,.794,.08,.13,.004,q.random(.89,1.15));
     for(const t of S)q.bolt(t*.276,-.003,z,.013,Y,'iron');
   }
 });
 if(slot)k.layer('grate',q=>{
   const m=a===3?15:9;
   for(let i=0;i<m;i++)q.block('iron',0,-.024,(i-(m-1)/2)*.133,.399,.048,.074,.006,.95+(.15*(i%2)));
   for(const u of S)q.block('iron',u*.179,-.016,0,.028,.032,a===3?1.992:1.194,.005,1.31);
 });
}
export function road(name,g,n,opt){
 const s=routeInfo(g,n),k=new Kit(1403+71*(s.damage===2?1:n)+193*opt.variant);
 k.map(([x,y,z])=>[x,y+s.rise(x),z*s.width(x)/s.w],()=>tread(k,s,opt.far));
 const ports=[...s.exits].map(key=>{
   const [x,,z]=axes[key],p=socket(key,[x,s.rise(x),z],axes[key],s.shoulder?'路肩端':'路心');
   p.width=s.width(x);return p;
 });
 if(s.damage)ports.push(socket('gap',[0,0,s.damage<3?.2:0],Y,s.damage<3?'缺口后沿':'检修口'));
 if(s.shoulder)ports.push(socket('inner',[0,0,-.25],NZ,'肩内侧'));
 return k.finish(name,ports,{exits:s.exits,width:s.w,walk:s.shoulder?0:s.taper||s.narrow?.8:1.6,
  dy:s.ramp?.36:0,gap:gaps[s.damage],blocks:!!(s.shoulder||s.damage),logic:'follow-path',collision:s.shoulder?'rim':s.damage?'reserve':'path'});
}
