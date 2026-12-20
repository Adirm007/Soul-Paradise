import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {profile,half,sawAssembly} from './flight.mjs';
import {WAY_05_1,WAY_05_2,WAY_05_3,WAY_05_4} from './stone.mjs';
const woods=['01','04','06'],forged=['00','02','03','07','11'];
export const metal=p=>p.key==='07'?'lead':p.key==='02'?'scale':p.key==='11'?'verdigris':'iron';
const grip=p=>({'00':'nut','01':'grain','02':'lead','03':'bronze','04':'bark','06':'ash','07':'lead','11':'bronze'}[p.key]);
const stem=p=>woods.includes(p.key)?p.key==='04'?'bark':p.key==='06'?'ash':'nut':metal(p);
const foot=(g,x,z,y,i)=>mount(g,'post-'+i,[x,y,z],[0,-1,0]);
export function post(b,p,x,z,y,top,terminal=false){
 const H=top-y,wood=woods.includes(p.key),kind=stem(p);
 if(H<.21)throw RangeError('端柱高度不足');
 if(wood){
  if(p.key==='04')b.cyl(kind,[x,y+H*.5,z],.04,H,8,1.32,1,.002,.033);
  else b.box(kind,[x,y+H/2,z],[.069,H,.069],.005,1.25);
  b.box('iron',[x,y+.043,z],[.087,.086,.087],.004,1.24);
  if(p.key==='06'||p.key==='04')for(let i=0;i<3;i++)
   b.ring('cord',[x,top-.115+i*.017,z],.044,.044,.008,1,9,1.05);
  if(p.key==='01')for(const h of [.14,H-.15])b.box('bronze',[x,y+h,z],[.079,.029,.079],.002,1.45);
 }else{
  b.lathe(kind,[x,y,z],[[0,.049],[.037,.049],[.052,.037],[.09,.033],[.115,.022],[H-.235,.023],[H-.172,.037],[H-.138,.026],[H-.065,.029],[H-.044,.042],[H,.04]],8,1.42);
  for(const cy of [.065,H-.179])b.cyl(p.key==='07'?'verdigris':'bronze',[x,y+cy,z],.038,.02,8,1.47,1,.002);
 }
 if(terminal){
  b.lathe(kind,[x,top,z],[[0,.042],[.061,.042],[.079,.029],[.096,.022]],8,1.38);
  b.lathe(p.key==='04'?'grain':'bronze',[x,top,z],[[.078,.023],[.093,.036],[.122,.037],[.151,.019],[.163,.007]],8,1.44);
 }
}
// 垂直切端的八角扶手，保证上升段的两头和水平段截面相同。
export function handrail(b,p,z0,z1,h0,h1,x=0){
 const dz=z1-z0;
 const path=[[-.034,-.024],[-.028,-.033],[.028,-.033],[.034,-.024],[.034,.018],[.022,.032],[-.022,.032],[-.034,.018]];
 const ends=(z,h)=>path.map(([a,c])=>[x+a,h+c,z]);
 const l=ends(z0,h0),r=ends(z1,h1);
 for(let j=0;j<8;j++){
  const k=(j+1)%8,n=[path[j][0]+path[k][0],path[j][1]+path[k][1],0];
  b.face(grip(p),[l[j],r[j],r[k],l[k]],n,j===5?1.85:j%2?1.16:1.44,null,2);
 }
 b.face(grip(p),l,[0,0,-Math.sign(dz)],1.04);b.face(grip(p),r,[0,0,Math.sign(dz)],1.04);
 if(forged.includes(p.key))b.beam(metal(p),[x,h0-.049,z0],[x,h1-.049,z1],.035,.026,.003,1.24,X);
}
function tracery(b,p,a,c,ya,yc){
 const tex=metal(p),wood=woods.includes(p.key),H=p.hand;
 const f=(t,dy)=>[0,ya+(yc-ya)*t+dy,a+(c-a)*t];
 if(p.key==='04'||p.key==='06'){
  for(const y of [-.34,-.665]){
   if(p.key==='04')b.tube('cord',[f(0,y),f(.34,y-.036),f(.68,y-.036),f(1,y)],.017,6,1.2);
   else b.beam('ash',f(0,y),f(1,y),.078,.023,.004,1.07,X);
  }
  return;
 }
 const h=H-.29;
 b.beam(wood?'grain':tex,f(0,-h),f(1,-h),.039,.022,.002,1.21,X);
 if(p.key==='01'||p.key==='02'){
  const N=Math.max(2,Math.round(Math.abs(c-a)/.176));
  for(let j=1;j<N;j++){
   const [x,y,z]=f(j/N,0);
   if(wood)b.lathe('grain',[0,y-h,z],[[0,.025],[.12,.025],[.172,.016],[.254,.032],[.301,.024],[.393,.015],[h-.14,.018],[h-.10,.029],[h-.02,.026]],6,1.33);
   else b.beam('scale',f(j/N,-h),f(j/N,-.055),.026,.026,.002,1.49);
  }
 }else if(p.key==='11'){
  for(const s of [0,1])b.tube('verdigris',[f(s,-.084),f(1-s,-h)],.013,6,1.4);
 }else{
  // 两道收尖的冷弯铁花。中间留负形，远景仍能看到脚。
  const count=Math.max(1,Math.round(Math.abs(c-a)/.42));
  for(let k=0;k<count;k++){
   const point=(t,y)=>f((k+t)/count,y);
   if(k)b.tube(tex,[point(0,-h),point(0,-.049)],.011,5,1.32);
   for(const s of both){
    const path=[[.148,-h],[.148,-.405],[.193,-.296],[.282,-.207],[.50,-.081]]
     .map(([u,y])=>point(.5+s*(.5-u),y));
    b.tube(tex,path,.012,5,p.key==='07'?1.35:1.47);
   }
   if(p.key==='03')b.ring('bronze',point(.5,-.345),.071,.092,.013,0,10,1.34);
   if(p.key==='07')b.tube('verdigris',[point(.5,-.09),point(.5,-h)],.011,6,1.18);
   if(p.key==='00'){
    b.ring('verdigris',point(.5,-.311),.061,.076,.009,0,12,1.62);
    b.tube('bronze',[point(.5,-.385),point(.5,-h)],.01,5,1.5);
   }
  }
 }
}
export function sideRail(p,id){
 return cached(id,p.key,g=>{
  const {length:L,going:d,rise:r,count:n,hand:h}=p;
  const b=new Shop(401);
  const marks=[0];handrail(b,p,0,-L,h,h+half);
  for(let i=1;i<4;i++){
   const j=Math.round(i*(n-1)/4-.5),u=(j+.5)*d,y=(j+1)*r;
   post(b,p,0,-u,y,h+u*half/L);
   foot(g,0,-u,y,i);marks.push(u);
  }
  marks.push(L);
  for(let j=1;j<marks.length;j++){
   const a=marks[j-1],c=marks[j];
   tracery(b,p,-a,-c,h+a*half/L,h+c*half/L);
  }
  b.finish(g,'inclined');
  mount(g,'low',[0,h,0],Z);mount(g,'high',[0,h+half,-L],[0,0,-1]);
 });
}
function curve(b,p){
 // 绕中缝回折的短扶手，整段等高。两个立柱都落在转向台内。
 const h=p.hand;
 const shape=Array.from({length:13},(_,j)=>[-.05*cos(j*PI/12),h,-.052-.05*sin(j*PI/12)]);
 b.tube(grip(p),[[-.05,h,.001],...shape,[.05,h,.001]],.033,8,1.48,{ref:Y});
 for(const s of both){
  post(b,p,s*.05,-.052,0,h);
  b.cyl('bronze',[s*.05,h,-.009],.036,.02,8,1.48,2,.002);
 }
}
export function innerRail(p,id){
 return cached(id,p.key,g=>{
  const b=new Shop(419);curve(b,p);b.finish(g,'bend');
  for(const s of both){foot(g,s*.05,-.052,0,s);mount(g,'grip-'+s,[s*.05,p.hand,0],Z)}
 });
}
export function levelRail(p,id,include=false,walls={}){
 const {lower,upper,back}=walls;
 return cached(id,[p.key,!!lower,!!upper,!!back,include],g=>{
  const b=new Shop(442),W=p.w-.05,D=p.depth-.05,h=p.hand;
  for(const s of both){
   const x=s*W;
   if(s<0?lower:upper){
    if(!back){post(b,p,x,-D,0,h,true);foot(g,x,-D,0,'rear-end-'+s)}
    continue;
   }
   b.frame([x,0,0],null,()=>{
    handrail(b,p,0,-D,h,h);
    tracery(b,p,-.052,-D,h,h);
    post(b,p,0,-.052,0,h);post(b,p,0,-D,0,h,true);
   });
   foot(g,x,-.052,0,'front-'+s);foot(g,x,-D,0,'back-'+s);
   mount(g,'rail-'+s,[x,h,0],Z);
  }
  if(!back)b.frame([0,0,-D],[0,PI/2,0],()=>{
   handrail(b,p,-W,W,h,h);
   for(let i=0;i<4;i++){
    const a=-W+i*W/2,c=a+W/2;tracery(b,p,a,c,h,h);
    if(i){post(b,p,0,a,0,h);foot(g,a,-D,0,'far-'+i)}
   }
  });
  if(b.idx.length)b.finish(g,'horizontal');
  if(include)g.add(innerRail(p,'inner-stone'));
 });
}
export function terminal(p,id,{upper=false,short=false}={}){
 return cached(id,[p.key,upper,short],g=>{
  const b=new Shop(467),h=p.hand,E=p.entry;
  post(b,p,0,.053,0,h,true);foot(g,0,.053,0,0);
  if(!short){
   handrail(b,p,0,E,h,h);
   post(b,p,0,E-.054,0,h,true);foot(g,0,E-.054,0,1);
   tracery(b,p,.053,E-.054,h,h);
  }else handrail(b,p,0,.083,h,h);
  mount(g,'grip',[0,h,0],[0,0,-1]);mount(g,'hall',[0,h,short?.083:E],Z);
  if(upper)for(const s of both)b.stud([s*.044,.12,.053],.015,0,'bronze',1.44,s);
  b.finish(g,'newel');
 });
}
const p=profile();
export const WAY_06_1=()=>sideRail(p,'WAY_06_1');
export const WAY_06_2=({walls={}}={})=>levelRail(p,'WAY_06_2',true,walls);
export const WAY_06_3=o=>terminal(p,'WAY_06_3',o);
export const WAY_06_4=o=>terminal(p,'WAY_06_4',{...o,upper:true});
export function stoneStair(o={}){
 return sawAssembly(p,{
  run:i=>WAY_05_1({variant:i}),land:WAY_05_2,shoe:hi=>hi?WAY_05_3():WAY_05_4(),
  turnRail:walls=>levelRail(p,'WAY_06_2',false,walls),inner:()=>innerRail(p,'stone-bend'),
  slope:WAY_06_1,post:hi=>hi?WAY_06_4({short:o.shortTop}):WAY_06_3({short:o.shortBottom})
 },o);
}
