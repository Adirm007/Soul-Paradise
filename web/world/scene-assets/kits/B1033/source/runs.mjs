// STP 的三包共用一个剖面。每一件都从自己的拼口起算，不能把单件包围盒当作行走面。
import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z,mul} from './forge.mjs';
import {register,profile,half,level,flightPorts,joinPorts,saw,slot} from './flight.mjs';
export const series=['01','02','03','04','06','07','11'];
register('01','室内木梯',10,.27,1.03,1.18,'timber');
register('02','铸铁格梯',9,.25,.94,1.06,'grate');
register('03','砖砌宽阶',12,.32,1.52,1.68,'brick');
register('04','林坡木坎',12,.41,1.32,1.49,'bank',.94);
register('06','临搭仓梯',9,.26,.96,1.09,'trestle',.95);
register('07','玻璃楼梯',10,.30,1.20,1.35,'glass');
register('11','链吊踏梯',10,.29,1.00,1.15,'chain');
export const id=(p,pack,n)=>'STP_'+p.key+pack+'_'+n;
const apron={ '01':.041,'02':.036,'03':.072,'04':.119,'06':.049,'07':.035,'11':.042 };
const thick={'01':.069,'02':.050,'03':.048,'04':.084,'06':.055,'07':.066,'11':.086};
export const skin=p=>thick[p.key];
export function pin(b,x,y,z,r=.014,tex='iron'){
 b.cyl(tex,[x,y-.001,z],r,.006,7,1.5,1,.001);
}
export function lash(b,x,y,z,axis=2){
 for(let j=-1;j<=1;j++){
  const point=[x,y,z];point[axis]+=j*.015;
  b.ring('cord',point,.059,.062,.009,axis,9,1.22);
 }
}
export function angle(b,p,x,extra=0){
 const L=p.length,cap=skin(p),d=p.going,r=p.rise;
 const y0=-cap-.029-extra,y1=half-r-cap-.029-extra;
 const material=p.key==='07'?'verdigris':p.key==='06'?'nut':'scale';
 // 齿底与斜梁相交的实心三角托。底端在两根侧梁外设有落脚铁，切到完成面。
 const z0=.019,z1=L;
 const y=u=>r-cap-.271+u*r/d;
 const low=extra?-.15:0;
 const upper=u=>r-cap+u*r/d-r;
 const path=[[-d*.28,Math.max(0,upper(d*.28))],[-z1,upper(z1)],[-z1,y(z1)],[-(cap+.271-r)*d/r,0],[-d*.28,0]];
 if(path[0][1]<.001)path.splice(0,1);
 b.shape(material,path,0,x-.032,x+.032,0,1.42,2);
 const u=(cap+.244-r)*d/r;
 b.shape(material,[[-u,0],[-L,y(L)+.027],[-L,y(L)+.064],[-u+.041,.016]],0,x-.053,x+.053,.001,1.7,2);
 for(let j=0;j<p.count-1;j++){
  const z=-d*j,H=(j+1)*r-cap;
  b.shape(material,[[z,H],[z-d,H],[z-d,H-.073],[z,H-r*.89]],0,x-.044,x+.044,.002,1.28,2);
  b.stud([x+Math.sign(x)*.044,H-.038,z-.072],.016,0,p.key==='02'?'bronze':'lead',1.33,Math.sign(x));
 }
}
export function grate(b,w,d,y,z,{step=false}={}){
 const t=.049,fe='scale';
 // 扁钢纵横咬合，横肋顶面低 0.001 格。孔中没有底板。
 const side=.097;
 for(const s of both)b.box(fe,[s*(w-side)/2,y-t/2,z],[side,t,d],.002,1.2);
 const n=Math.ceil((w-2*side)/.082),v=(w-2*side)/n;
 for(let j=0;j<=n;j++)b.box(fe,[-w/2+side+v*j,y-.012,z],[.019,.024,d],0,1.37);
 const m=Math.ceil(d/.074);
 for(let j=0;j<=m;j++){
  const zz=z+(j/m-.5)*(d-.016);
  b.box(fe,[0,y-.025,zz],[w-2*side,.048,.016],0,1.14);
 }
 if(step)for(const s of both)pin(b,s*(w/2-.048),y,z,.012,'lead');
}
export function brickRow(b,w,d,y,z,depth=.05,seed=0,n=Math.ceil(w/.29)){
 const dx=w/n;
 for(let i=0;i<n;i++){
  const x=-w/2+dx*(i+.5),tone=.91+roll(i,seed,69)*.58;
  b.box('fired',[x,y-depth/2,z],[dx-.004,depth,d-.004],.003,tone);
 }
}
export function tiles(b,w,d,y,z,seed=0){
 const rows=Math.ceil(d/.204),step=d/rows;
 b.box('slab',[0,y-.046,z],[w,.072,d],.002,.72);
 for(let j=0;j<rows;j++)brickRow(b,w,step,y,z+(j-(rows-1)/2)*step,.049,seed+j,Math.ceil(w/.27)+(j%2));
}
export function pane(b,p,w,d,y,z){
 // 独立透明厚片与不透明角鞋，切换深度顺序时逐板排序。
 const t=new Shop(525+Math.round(Math.abs(y)*100));
 t.shape('pane',rect(0,z,w-.04,d-.015,.021),1,y-.065,y,.004,1.14);
 const pane=group('glass-leaf');
 t.finish(pane,'tread',true);
 for(const s of both){
  const x=s*(w/2-.055);
  b.box('verdigris',[x,y-.051,z],[.104,.055,d],.003,1.17);
  for(const a of both){
   const zz=z+a*(d/2-.037);
   b.box('lead',[x,y-.044,zz],[.11,.088,.073],.006,1.32);
   pin(b,x,y,zz,.014,'bronze');
  }
  b.box('lead',[s*(w/2-.012),y-.028,z],[.017,.056,d-.01],.002,1.38);
 }
 // 蚀纹稀短，两个偏心潮线从包边起向内衰减。
 for(const s of both)for(let k=0;k<3;k++){
  const x=s*(w/2-.165-k*.049);
  b.box('pane',[x,y-.0007,z],[.009,.004,d*(.65-.14*k)],.001,1.56);
 }
 p.add(pane);
}
export function chain(b,x,z,lo,hi,far=false){
 if(!(hi>lo))throw Error('吊点');
 const steps=Math.ceil((hi-lo)/.139),pitch=(hi-lo)/steps;
 if(far){b.cyl('iron',[x,(hi+lo)/2,z],.018,hi-lo,6,1.49);return}
 // 扁长环逐节转 90°，链端穿过两只耳板，双侧吊点独立。
 for(let j=0;j<steps;j++){
  const y=lo+(j+.5)*pitch;
  const path=[[-.026,-pitch*.36],[0,-pitch*.61],[.026,-pitch*.36],[.026,pitch*.36],[0,pitch*.61],[-.026,pitch*.36]]
   .map(([u,v])=>[x+(j%2?u:0),y+v,z+(j%2?0:u)]);
  b.tube(j%5?'iron':'verdigris',path,.009,4,1.66,{loop:true,ref:j%2?Z:X});
 }
}
// 剖坡外侧是压实土层。夹石、断根和成簇地衣都留在边桩以外，贴墙版本收回外凸断面。
function cuts(b,p,foot,index,buried){
 const {count:n,w,rise:r,going:d}=p;
 const x=-w/2;
 for(let i=0;i<n-1;i++){
  const top=(i+1)*r,z=-(i+.57)*d;
  for(let j=0;j<6;j++){
   const X=x+.035+roll(i,j,74)*.082,Z=z+(roll(i,j,55)-.5)*.248;
   const R=.035+.042*roll(i,j,3);
   b.cyl(j===2?'flag':'moss',[X,top-.003,Z],R,.019+.022*roll(j,i),6,1.08+.43*roll(i,13,j),1,.004,R*.73);
   if(j<3&&!buried){
    const y=top-.031,k=.073+.127*roll(j,i);
    b.tube('moss',[[x+.06,y+.023,Z],[x-.014,y,Z-.02],[x-.033,y-k*.52,Z+.015],[x-.02,y-k,Z-.02]],t=>.035-.008*t,5,1.06);
   }
  }
  if(buried)continue;
  const height=top-foot;
  for(let j=0;j<Math.floor(height/.222);j++){
   const v=roll(i,j,32+index);if(v<.71)continue;
   const u=z+.196*(roll(i,j,32)-.5),y=top-.201-j*.216+.109*(roll(i,j,82)-.5);
   const W=.054+.189*roll(i,j,492),H=.024+.121*roll(i,j,175);
   const poly=[[-.64,-.46],[.17,-.6],[.75,-.35],[.57,.2],[-.23,.6],[-.84,.27]].map(([a,h])=>[u+W*a,y+h*H]);
   b.shape(j%4?'salt':'slab',poly,0,x-.007-.041*v,x+.041,.004,.54+.19*v,2);
   if(i%3===1)b.cyl('moss',[x-.031,y+.28*H,u-.047],.052,.023,7,.92,0,.003,.034);
  }
  if(height>.93&&i%2===0){
   const Y0=top-.14;
   const curve=[[x+.025,Y0,z+.14],[x-.025,Y0-.13,z+.098],[x-.068,Y0-.39,z-.044],[x-.064,Y0-.57,z-.025],[x-.043,Y0-.74,z+.111],[x+.023,Y0-.82,z+.135]];
   b.tube('bark',curve,t=>.052-.008*t,7,1.34);
   b.tube('bark',[curve[2],[x-.06,Y0-.47,z-.165],[x+.03,Y0-.59,z-.316]],t=>.027-.01*t,6,1.32);
  }
 }
}
function stringers(b,p,index,far,buried){
 const {key,count:n,w,length:L,rise:r,going:d}=p,cap=skin(p),foot=-index*half;
 for(const s of both){
  const x=s*(w/2-.114);
  if(key==='01'){
   b.shape('nut',saw(p,cap,.41),0,x-.058,x+.058,.003,1.34,2);
   for(let j=0;j<n-1;j++){
    const z=-(j+.54)*d,y=(j+1)*r-cap;
    b.box('grain',[x,y-.041,z],[.147,.082,.165],.004,.97);
    b.cyl('ash',[x,y-.041,z],.024,.171,8,1.08,0,.002);
    b.box('iron',[x-s*.073,y-.042,z],[.015,.082,.046],.002,1.24);
    b.shape('ash',[[z+.049,y-.013],[z-.063,y-.02],[z+.049,y-.051]],0,x-.088,x+.088,.001,1.21,2);
   }
  }
  if(['02','06','07'].includes(key)){
   angle(b,p,x);
   b.box('iron',[x,(r-cap)/2,-.045],[.127,r-cap,.088],.004,1.29);
  }
  if(key==='06'){
   const marks=[.18,L*.51,L-.105];
   for(let j=0;j<marks.length;j++){
    const u=marks[j],h=u*r/d+.04;
    b.box('nut',[x,(foot+h)/2,-u],[.083,h-foot,.087],.004,1.45);
    b.box('ash',[x,foot+.034,-u],[.14,.068,.14],.004,1.02);
    if(!j)continue;
    const a=marks[j-1],ya=a*r/d-.03,yc=h-.081;
    b.beam('grain',[x-.046,foot+.061,-a],[x-.046,yc,-u],.061,.039,.002,1.07,X);
    b.beam('ash',[x+.046,foot+.061,-u],[x+.046,ya,-a],.057,.039,.002,.91,X);
    lash(b,x,yc-.044,-u,1);
   }
  }
  if(key==='11'){
   const X0=s*(w/2-.046);
   const slope=u=>2.42+u*r/d;
   b.beam('nut',[X0,slope(0),0],[X0,slope(L),-L],.146,.104,.005,1.27,X);
   for(let j=0;j<n-1;j++){
    const z=-(j+.234)*d,y=r*(j+1);
    b.box('iron',[X0,y-.028,z],[.09,.148,.062],.003,1.14);
    b.box('bronze',[X0,slope(-z),z],[.117,.186,.071],.003,1.33);
    chain(b,X0,z,y+.031,slope(-z)-.072,far);
   }
  }
 }
 if(key==='03'){
  b.shape('salt',saw(p,cap,.438),0,-w/2+.027,w/2-.027,0,.77,2);
  for(const s of both){
   const x=s*(w/2-.025);
   b.shape('salt',saw(p,cap,.401),0,x-.023,x+.023,0,1.01,2);
   for(let j=0;j<n-1;j++){
    const z=-(j+.5)*d,y=(j+1)*r-cap;
    for(let k=0;k<2;k++)b.box('fired',[x,y-.035-.073*k,z],[.051,.068,d-.006],.003,1.12+.22*((j+k)%2));
   }
  }
 }
 if(key==='04'){
  const path=saw(p,.045,.38).slice(0,-3);
  path.push([-L,foot],[0,foot]);
  b.shape('earth',path,0,-w/2+.013,w/2-.013,0,1.20,2);
  cuts(b,p,foot,index,buried);
  if(!buried)for(let i=1;i<n-1;i+=2){
   const y=r*i-.08,z=-d*(i+.44);
   for(let k=0;k<3;k++)b.tube('bark',[[-w/2+.037,y,z+.08-k*.022],[-w/2-.027,y-.096,z+k*.012],[-w/2-.061,y-.126-k*.05,z-.115+k*.078],[-w/2-.066,y-.274-k*.044,z-.196+k*.112],[-w/2,y-.336-k*.048,z-.18+k*.161]],j=>.027-.005*j,5,.92);
  }
 }
}
export function run(p,{index=0,far=false,variant=0,walls={}}={}){
 const {key,count:n,w,rise:r,going:d}=p,code=id(p,'A',1);
 const buried=key==='04'&&!!(index?walls.upper:walls.lower);
 return cached(code,[index,far,variant,buried],g=>{
  flightPorts(g,p);
  const b=new Shop(602+index*41+variant*11),lip=apron[key],cap=skin(p);
  stringers(b,p,index,far,buried);
  for(let i=0;i<n-1;i++){
   const y=(i+1)*r,z=-i*d-(d+lip)/2,D=d-lip;
   mount(g,'edge-'+i,[0,y,-i*d],Z);
   if(key==='01'){
    b.box('grain',[0,y-cap/2,z],[w-.002,cap,D-.002],.004,1.12+.31*roll(i,variant),0);
    for(const s of both)for(const t of both)pin(b,s*(w/2-.115),y,z+t*.057,.011);
   }
   if(key==='02')grate(b,w,D,y,z,{step:true});
   if(key==='03'){
    b.box('slab',[0,y-.028,z],[w-.008,.05,D],.002,.74);
    brickRow(b,w,D,y,z,cap,i,6+i%2);
    brickRow(b,w,.05,y-cap,-i*d-.027,r-cap- .003,i+32,7);
   }
   if(key==='04'){
    b.box('earth',[0,y-.032,z],[w-.012,.064,D],.006,1.27);
    for(const s of both){
     b.cyl('bark',[s*(w/2-.056),y-.098,-i*d-.026],.047,.224,8,1.08,1,.003);
     // 挡土木桩上部切平，边缘保留一小簇贴地苔。
     for(let j=0;j<3;j++){
      const u=s*(w/2-.09-.025*j);
      b.cyl('verdigris',[u,y+.004,z-.089],.042-.007*j,.015,6,1.17,1,.002);
     }
    }
   }
   if(key==='06'||key==='11'){
    for(const a of both)b.box(key==='11'?'nut':'ash',[0,y-cap/2,z+a*D/4],[w-.003,cap,D/2-.005],.004,key==='11'?1.51:1.02+roll(i,a)*.33);
    for(const s of both){
     const x=s*(w/2-.091);pin(b,x,y,z+.047,.013);pin(b,x,y,z-.046,.011);
     b.box('iron',[x,y-cap-.015,z+lip*.47],[.061,.033,d-.007],.003,1.19);
     if(key==='11')b.box('verdigris',[x+s*.04,y-cap*.52,z],[.085,cap+.005,D-.009],.003,1.23);
     if(key==='06')for(let k=0;k<2;k++)pin(b,x-s*(.094+.023*k),y-.001,z+.041-k*.081,.008,'nut');
    }
   }
   if(key==='07')pane(b,g,w,D,y,z);
  }
  b.finish(g,'stairs');
 });
}
export function edge(p){
 const {key,w}=p,D=apron[key],cap=skin(p);
 return cached(id(p,'A',4),0,g=>{
  const b=new Shop(695);
  if(key==='04'){
   b.cyl('bark',[0,-.061,-D/2],.06,w+.012,10,1.07,0,.004);
   b.box('earth',[0,-.077,-D*.7],[w-.118,.081,D*.6],.003,1.14);
  }else if(key==='03'){
   const n=Math.ceil(w/.103);
   b.box('slab',[0,-.066,-D/2],[w-.004,.121,D-.004],.001,.6);
   brickRow(b,w,D,0,-D/2,.139,183,n);
  }else{
   const tex=({'01':'grain','02':'iron','06':'ash','07':'lead','11':'bronze'})[key];
   b.box(tex,[0,-cap/2,-D/2],[w-.002,cap,D],.003,key==='01'?1.38:1.22);
   if(key==='02'){
    for(let i=-19;i<=19;i++)b.box('lead',[i*w/40,.001,-D*.45],[.008,.005,D*.71],0,1.12);
   }else{
    b.box(key==='06'?'nut':key==='07'?'pane':'bronze',[0,-.013,.0007],[w-.098,.009,.004],.001,1.33);
    for(const s of both)pin(b,s*(w/2-.135),0,-D*.51,.011,key==='11'?'iron':'bronze');
   }
  }
  b.finish(g,'lip');mount(g,'seat',[0,0,0],[0,0,-1]);
 });
}
export function equipped(p,options={}){
 const f=run(p,options);
 for(let i=0;i<p.count-1;i++)slot(f,edge(p),0,p.rise*(i+1),-i*p.going);
 return f;
}
