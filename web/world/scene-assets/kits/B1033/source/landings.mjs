// 平台顶在 y=0。折返与直行平台可择一安装。角鞋与台下托独立拆装。
import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {profile,half,level,landingPorts,joinPorts,slot} from './flight.mjs';
import {id,grate,pane,tiles,pin,chain,lash} from './runs.mjs';
import {ashlar,stoneTrestle,whorl} from './stone.mjs';
export function panel(b,g,p,W,D){
 const k=p.key,wide=W>p.w+.1;
 if(k==='02'){
  grate(b,W,D,0,-D/2);
  // 内弯双柱与后栏中柱在格眼上方，另铆实心底板，与底部角钢连接。
  if(wide)for(const z of [-.056,-D+.056]){
   for(const x of z>-.2?[0]:[0,-(W/2-.05)/2,(W/2-.05)/2]){
    const len=x===0?.238:.126;
    b.box('iron',[x,-.025,z],[len,.053,.109],.002,1.29);
    for(const s of both)pin(b,x+s*(len/2-.012),.001,z,.009,'bronze');
   }
  }
 }
 if(k==='03')tiles(b,W,D,0,-D/2,169);
 if(k==='04'){
  b.box('earth',[0,-.054,-D/2],[W,.108,D],.006,1.12);
  for(const s of both){
   b.cyl('bark',[s*(W/2-.057),-.061,-D/2],.057,D,10,1.11,2,.003);
   for(const t of both)b.cyl('grain',[s*(W/2-.079),-.067,-D/2+t*(D/2-.094)],.048,.138,8,1,1,.004);
  }
  for(let i=0;i<8;i++){
   const x=(i%2?1:-1)*(W/2-.11-.024*(i%4));
   b.cyl(i%3?'salt':'verdigris',[x,-.008,-D*(.24+roll(i,71)*.59)],.032+.028*roll(i,5),.035,6,1.23,1,.004);
  }
 }
 if(k==='01'||k==='06'||k==='11'){
  const N=Math.round(D/(k==='06'?.125:.195)),d=D/N;
  const t=k==='11'?'nut':k==='01'?'grain':'ash';
  for(let j=0;j<N;j++){
   const z=-d*(j+.5);
   b.box(t,[0,-.035,z],[W-.002,.07,d-.004],.003,(k==='11'?1.3:.94)+roll(1,j)*.34);
   for(const x of wide?[-W/2+.112,-.098,.098,W/2-.112]:[-W/2+.112,W/2-.112])
    pin(b,x,0,z,.011,k==='01'?'bronze':'iron');
  }
 }
 if(k==='07'){
  const columns=wide?2:1,N=3;
  for(let i=0;i<columns;i++)for(let j=0;j<N;j++){
   const x=(i-(columns-1)/2)*p.w,z=-D*(j+.5)/N;
   const temp=slot(g,group('cradle'),x,0,0);
   b.frame([x,0,0],null,()=>pane(b,temp,p.w-.005,D/N-.005,0,z));
   b.box('verdigris',[x,-.099,z+D/N*.5-.042],[p.w-.038,.041,.063],.002,1.15);
  }
 }
 const h=k==='02'?.049:k==='07'?.086:k==='03'?.08:k==='04'?.106:.07;
 const mat=({'01':'nut','02':'scale','03':'fired','04':'bark','06':'grain','07':'verdigris','11':'iron'})[k];
 const xlist=wide?[-W/2+.086,-.085,.085,W/2-.086]:[-W/2+.086,W/2-.086];
 for(const x of xlist)b.box(mat,[x,-(h+.205)/2,-D/2],[.113,.205-h,D-.003],.005,1.23);
 for(const z of [-.057,-D+.057]){
  if(k==='03'){
   const n=Math.ceil(W/.19);
   for(let i=0;i<n;i++)b.box('fired',[-W/2+(i+.5)*W/n,-.136,z],[W/n-.004,.118,.115],.004,1.24+(i%2)*.14);
  }else b.box(mat,[0,-(h+.184)/2,z],[W,.184-h,.103],.004,1.19);
  if(k==='02'||k==='07'||k==='11')b.box(k==='07'?'lead':'iron',[0,-.163,z],[W-.015,.024,.108],.002,1.51);
 }
}
function shore(b,p,W,D,H,far=false){
 const k=p.key;
 if(k==='04'){
  bank(b,W,D,H);
  return;
 }
 const steel=['02','07'].includes(k),iron=k==='07'?'verdigris':'scale',mat=steel?iron:k==='06'?'grain':'nut';
 const thickness=steel?.105:k==='06'?.093:.139;
 for(const z of [-.147,-D+.147]){
  b.box(mat,[0,-.265,z],[W-.033,.133,.128],.006,1.06);
  if(steel)b.box('lead',[0,-.302,z],[W-.033,.017,.135],.002,1.05);
  for(const s of both){
   const x=s*(W/2-.12);
   b.box(mat,[x,-(H+.318)/2,z],[thickness,H-.318,thickness],.005,1.28);
   if(steel){
    b.box(iron,[x,-(H+.32)/2,z],[thickness+.038,H-.322,.026],.002,1.47);
    b.box('iron',[x,-H+.038,z],[.201,.076,.177],.005,1.27);
    for(const t of both)pin(b,x+t*.075,-H+.076,z);
   }else ashlar(b,x,-H+.068,z,.201,.136,.185,1.09);
   b.box('iron',[x,-.343,z],[thickness+.037,.1,thickness+.037],.005,1.25);
   b.stud([x,-.344,z+.086],.021,2,'bronze',1.51);
   if(k==='06'){
    b.beam('ash',[x,-H+.12,z+s*.028],[-x,-.36,z+s*.028],.077,.047,.002,1.25);
    lash(b,x,-.371,z,1);
   }else{
    const reach=Math.min(W*.3,.534);
    b.beam(mat,[x,-.34-reach,z],[x-s*reach,-.26,z],steel?.057:.104,.079,.004,1.18);
    if(k==='01')b.cyl('ash',[x,-.295,z+.073],.023,.034,8,1.21,2,.002);
   }
  }
 }
 for(const s of both){
  const x=s*(W/2-.12);
  b.beam(mat,[x,-.838,-.149],[x,-.245,-D*.483],steel?.044:.073,.067,.003,1.14,X);
  if(k==='06')b.beam('ash',[x,-.35,-.144],[x,-H+.105,-D+.152],.059,.048,.003,1.11,X);
 }
}
export function headFrame(b,p,W,D,isMid,far=false){
 // 两根独立的吊梁各由门架收口。端架夹在外缘，人员从横梁下通过。
 const levels=isMid?[2.42-p.rise,2.42]:[2.42-p.rise];
 const centers=isMid?[-W/4,W/4]:[0];
 for(let i=0;i<centers.length;i++){
  const h=levels[i],cx=centers[i];
  for(const s of both){
   const x=cx+s*(p.w/2-.046);
   b.box('nut',[x,h,-D/2],[.1,.141,D],.005,1.42);
   for(const z of [-.119,-D+.113]){
    b.box('bronze',[x,h,z],[.119,.168,.066],.005,1.26);
    if(!isMid||Math.abs(x)>.1)chain(b,x,z,-.079,h-.083,far);
   }
  }
 }
 // 平台上的吊索落在外侧，内弯上方无竖向链条。
 const high=2.42;
 for(const z of [-.114,-D+.117]){
  b.box('iron',[0,high,z],[W+.102,.174,.128],.007,1.51);
  for(const s of both){
   const x=s*(W/2+.018);
   b.box('nut',[x,(high-.2)/2,z],[.094,high+.2,.103],.005,1.22);
   b.box('bronze',[x,high-.137,z],[.105,.061,.122],.003,1.67);
   b.box('iron',[x,-.115,z],[.116,.164,.128],.005,1.55);
  }
  const x=centers[0];for(const s of both)
   b.box('iron',[x+s*(p.w/2-.046),high-p.rise/2,z],[.106,p.rise+.074,.055],.002,1.5);
 }
}
export function landing(p,{straight=false}={}){
 return cached(id(p,'B',straight?2:1),0,g=>{
  landingPorts(g,p,straight);
  const b=new Shop(805);panel(b,g,p,p.w*(straight?1:2),p.depth);b.finish(g,'land');
 });
}
export function corner(p){
 return cached(id(p,'B',3),0,g=>{
  // 拐角在原点，两条边分别伸向 +X 和 -Z。背板低于走面，护栏另装。
  const b=new Shop(826),k=p.key,m=({'01':'iron','02':'lead','03':'fired','04':'bark','06':'nut','07':'bronze','11':'verdigris'})[k];
  for(let j=0;j<2;j++)b.frame([0,0,0],[0,j?PI/2:0,0],()=>{
   const z=j?-.002:.002;
   b.box(m,[.113,-.121,z],[.218,.139,.021],.004,1.32);
   b.box(k==='03'?'slab':m,[.124,-.181,z],[.242,.033,.034],.002,1.19);
   for(const x of [.04,.172])b.stud([x,-.117,z+(j?-.011:.011)],.017,2,k==='04'?'grain':'bronze',1.48,j?-1:1);
  });
  b.finish(g,'corner');mount(g,'install',[0,0,0],[0,0,1]);mount(g,'return',[0,0,0],[-1,0,0]);
 });
}
export function support(p,{straight=false,far=false}={}){
 return cached(id(p,'B',4),[straight,far],g=>{
  const b=new Shop(849),W=straight?p.w:2*p.w,D=p.depth;
  if(p.key==='03'){
   b.box('salt',[0,-.202,-D/2],[W-.006,.09,D-.002],.004,.85);
   stoneTrestle(b,W,D);
   for(const s of both)for(const z of [-.171,-D+.171]){
    for(let i=0;i<4;i++)b.box('fired',[s*(W/2-.179),-1.602+.096*i,z],[.299,.087,.292],.005,1.11+.16*(i%2));
   }
  }else{
   shore(b,p,W,D,half,far);
   if(p.key==='11')headFrame(b,p,W,D,!straight,far);
  }
  b.finish(g,'support');
  mount(g,'base',[0,-half,-D/2],[0,-1,0]);mount(g,'bed',[0,0,-D/2]);
 });
}
export function fullLand(p,{straight=false,far=false}={}){
 const g=landing(p,{straight}),w=p.w*(straight?.5:1);
 g.add(support(p,{straight,far}));
 const corners=[[-w,0,0],[w,0,PI/2],[w,-p.depth,PI],[-w,-p.depth,-PI/2]];
 for(const [x,z,a] of corners)slot(g,corner(p),x,0,z,a);
 return g;
}
export function shoe(p,top=false,{far=false}={}){
 return cached(id(p,'A',top?3:2),far,g=>{
  const W=p.w,D=p.entry,k=p.key;
  joinPorts(g,p,top);
  const deck=slot(g,group('shoe-top'),0,0,0,PI),b=new Shop(801);
  panel(b,deck,p,W,D);
  if(top){
   if(k==='03'){
    b.box('salt',[0,-.27,-D/2],[W,.19,D],.006,1.04);
    for(const s of both){
     const x=s*(W/2-.154),z=-D+.171;
     b.box('salt',[x,-1.88,z],[.235,3.44,.247],.005,.92);
     for(let i=0;i<21;i++)b.box('fired',[x,-3.52+i*.151,z],[.277,.143,.276],.006,1.18+(i%3)*.12);
     b.box('slab',[x,-.429,z],[.299,.154,.304],.005,1.18);
     b.beam('salt',[x,-.95,z],[x,-.316,-.413],.196,.181,.007,.91,X);
    }
   }else shore(b,p,W,D,level,far);
  }
  if(k==='11'){
   headFrame(b,p,W,D,false,far);
   if(!top)for(const s of both)b.box('iron',[s*(W/2-.046),2.349,-.041],[.112,.229,.082],.004,1.44);
  }
  b.finish(deck,'shoe');
 });
}
// 林坡的土台保留不透底的土芯。夹砾、旧根和苔簇只占边皮，桩头埋在顶缘。
// 高台的外面分三带，每带独立留出错落的沉积层，避免把长木面拉伸到整层高。
function bank(b,W,D,H){
 const depth=D-.105,mid=-D/2+.047;
 b.box('earth',[0,-(H+.103)/2,mid],[W-.112,H-.103,depth],.007,1.04);
 const rows=Math.ceil((H-.23)/.51),h=(H-.118)/rows;
 for(const s of both){
  // 支桩挡住侧土，桩心落在墙线内。根须盘在左右贴皮之间。
  for(let j=0;j<3;j++){
   const z=mid-((j-1)*depth/3),x=s*(W/2-.072);
   b.cyl('bark',[x,-H/2-.041,z],.067,H-.082,9,1.09+j*.11,1,.003);
   for(let i=0;i<rows;i++){
    const y=-.136-(i+.42)*h;
    const r=.078+.066*roll(i,j,592+s),c=z+.154+.033*roll(i,s,j);
    const x0=s*(W/2-.051),x1=x0+s*(.019+.016*roll(i,j,s));
    const a=r*(.41+.44*roll(j,i,s));
    const rock=[[c-r*.65,y-a*.33],[c+.2*r,y-a*.56],[c+.72*r,y-a*.25],[c+r*.83,y+a*.12],[c-.15*r,y+a*.39],[c-.62*r,y+a*.22]];
    if((i+j)%3!==1)b.shape(i%3?'salt':'slab',rock,0,Math.min(x0,x1)-.008,Math.max(x0,x1)+.008,.004,.66+.24*roll(j,i,234),2);
   }
   const y=-.118,x2=s*(W/2-.034),edge=s*(W/2-.023),d=j%2?-1:1;
   const root=[[x,y,z],[x2,-.165,z+d*.081],[edge,-.40,z+d*.12],[edge,-.541,z+d*.18],[x,-.727,z+d*.182]];
   b.tube('bark',root,u=>.028-.005*u,6,1.25);
   b.tube('grain',[root[2],[edge,-.45,z+d*.174],[x,-.568,z+d*.211]],u=>.016-.005*u,5,.81);
   for(let k=0;k<3;k++)b.cyl('moss',[x2,y-.06*k,z-d*(.068+.016*k)],.067-k*.009,.032,6,.89+.19*k,0,.003);
  }
 }
 const n=Math.ceil((H-.22)/.32);
 for(let i=0;i<n;i++){
  const y=-.202-i*(H-.313)/n;
  b.cyl('bark',[0,y,-D+.071],.068,W-.008,10,.81+.39*roll(i,18),0,.004);
 }
 // 前沿压住两跑的斜底。每一段切面里的石片都嵌回土芯，不伸进踏鼻。
 const m=Math.ceil(W/.47);
 for(let i=0;i<m;i++)for(let j=0;j<rows;j++){
  const x=W*((i+.511)/m-.5),y=-.27-j*h-.112*roll(i,j),r=.057+.163*roll(i,j,74);
  if(roll(j,i,41)>.22)b.shape((i+j)%4?'earth':'flag',[[x-r,y],[x-.42*r,y-.052],[x+.71*r,y-.047],[x+r,y+.012],[x+.074,y+.064],[x-.58*r,y+.039]],2,-.021,-.001-.002*roll(i,j),.003,.74+.36*roll(j,i,4));
  if(!j&&i%2){
   const u=x-.097;
   b.tube('bark',[[u,-.13,-.024],[u-.067,-.258,-.013],[u+.045,-.364,-.013],[u+.018,-.611,-.021]],j=>.021-.005*j,6,1.14);
   for(let q=0;q<4;q++)b.cyl('moss',[u+.041*q,-.158-.059*(q%2),-.011],.052-q*.005,.023,7,1.23,2,.004);
  }
 }
}
