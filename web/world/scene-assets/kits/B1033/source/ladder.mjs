// 固定梯局部基准是墙面 z=0 与下层完成面 y=0 的交线，+Z 为接近侧。
import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {level} from './flight.mjs';
export const ladderProfile=Object.freeze({height:level,offset:.2,half:.275,inside:.48,pitch:.30,count:12,grip:1.10,
 posts:[.45,1.35,2.25,3.15],opening:{x:[-.45,.45],z:[.079,.939]}});
const p=ladderProfile,d=p.offset,R=p.half,H=p.height;
export function WAY_13_1(){
 return cached('WAY_13_1',0,g=>{
  const b=new Shop(913);
  for(const s of both){
   const x=s*R;
   b.box('scale',[x,H/2,d],[.070,H,.078],.006,1.41);
   b.box('iron',[x+s*.033,H/2,d-.011],[.021,H-.054,.058],.004,1.26);
   b.box('lead',[x,H/2,d+.038],[.028,H-.086,.008],.003,1.46);
   for(let j=1;j<=p.count;j++){
    const y=j*p.pitch-.024;
    b.cyl('iron',[x+s*.039,y,d],.035,.025,8,1.36,0,.004);
    b.stud([x+s*.052,y,d],.022,0,j%3?'lead':'bronze',1.56,s);
    mount(g,'rung-'+s+'-'+j,[s*.24,y,d],[-s,0,0]);
   }
   for(let j=0;j<3;j++)b.box('bronze',[x,.10+j*.018,d],[.075,.012,.087],.002,1.24);
   mount(g,'grip-'+s,[x,H,d]);mount(g,'base-'+s,[x,0,d],[0,-1,0]);
  }
  b.finish(g,'rails');
 });
}
// 一根独立横档。y=0 为贴鞋的最高点，档轴比脚点低 0.024 格。
export function WAY_13_2({index=1}={}){
 return cached('WAY_13_2',index%3,g=>{
  const b=new Shop(932+index%3);
  b.shape('iron',[[d-.036,-.012],[d-.029,-.003],[d+.029,-.003],[d+.036,-.011],[d+.03,-.035],[d+.017,-.047],[d-.024,-.047],[d-.036,-.034]],0,-.246,.246,.002,1.54,0);
  for(let j=-9;j<=9;j++)b.box('lead',[j*.022,-.003,d],[.009,.006,.062],.001,1.35);
  for(const s of both){
   b.cyl(index%3?'scale':'bronze',[s*.223,-.024,d],.026,.033,8,1.51,0,.002);
   mount(g,'shoe-'+s,[s*.099,0,d]);
   mount(g,'grasp-'+s,[s*.172,-.024,d],[0,0,1]);
   mount(g,'end-'+s,[s*.24,-.024,d],[s,0,0]);
  }
  b.finish(g,'rung');
 });
}
// 一对同高锚臂。背楔压进凹凸砌块。夹板收在侧梁外，横档后方留空。
export function WAY_13_3(){
 return cached('WAY_13_3',0,g=>{
  const b=new Shop(946);
  for(const s of both){
   const x=s*R;
   b.shape('scale',[[x-.077,-.101],[x-.051,-.138],[x+.051,-.138],[x+.077,-.101],[x+.077,.105],[x,.154],[x-.077,.105]],2,-.054,.025,.004,1.48);
   b.box('iron',[x,0,.111],[.060,.057,.186],.004,1.38);
   b.beam('iron',[x,-.094,.023],[x,-.018,.172],.036,.049,.003,1.28,X);
   b.box('bronze',[x,0,d],[.097,.057,.103],.006,1.45);
   for(const j of both){
    b.cyl('iron',[x,j*.095,-.037],.019,.149,8,1.22,2,.002);
    b.stud([x,j*.095,.036],.025,2,'bronze',1.43);
    mount(g,'bolt-'+s+'-'+j,[x,j*.095,0],[0,0,-1]);
   }
   mount(g,'wall-'+s,[x,0,0],[0,0,-1]);mount(g,'neck-'+s,[x,0,d],Z);
  }
  b.finish(g,'anchors');
 });
}
export function WAY_13_4(){
 return cached('WAY_13_4',0,g=>{
  const b=new Shop(951);
  for(const s of both){
   const x=R*s;
   b.shape('iron',rect(x,d,.176,.261,.035),1,0,.036,.005,1.39);
   b.box('scale',[x,.070,d],[.109,.112,.129],.006,1.46);
   for(const j of both){
    b.cyl('iron',[x,.031,d+j*.091],.015,.034,6,1.63,1,.002);
    b.stud([x,.046,d+j*.091],.017,1,'bronze',1.31);
   }
   b.stud([x,.082,d+.064],.022,2,'bronze',1.34);
   mount(g,'seat-'+s,[x,0,d],[0,-1,0]);
  }
  b.finish(g,'sockets');
 });
}
export function ladder({missing=false}={}){
 const g=group('fixed-ladder');g.add(WAY_13_1(),WAY_13_4());
 for(let j=1;j<=p.count;j++){
  const q=WAY_13_2({index:j});q.position.y=j*p.pitch;q.name='rung-'+j;g.add(q);
 }
 for(const [j,y] of p.posts.entries()){
  if(missing&&j===2)continue;
  const bracket=WAY_13_3();bracket.position.y=y;bracket.name='anchor-'+j;g.add(bracket);
 }
 mount(g,'bottom',[0,0,.674],Z);mount(g,'through',[0,H,d]);
 g.userData.profile=p;return g;
}
// WAY-14 的四件都把原点放在上层墙线，不占用穿出的中线。
export function WAY_14_1(){
 return cached('WAY_14_1',0,g=>{
  const b=new Shop(962);
  for(const s of both){
   const x=.488*s;
   b.box('nut',[x,-.109,.506],[.076,.205,1.005],.004,1.46);
   b.box('iron',[x,-.074,.501],[.081,.022,.989],.003,1.36);
   b.box('grain',[x,-.013,.499],[.075,.026,.991],.003,1.23);
   b.box('iron',[x,-.223,.514],[.105,.078,1.018],.004,1.34);
   for(let j=0;j<4;j++)b.stud([x,-.002,.144+j*.238],.012,1,'bronze',1.43);
  }
  b.box('nut',[0,-.119,.975],[.9,.225,.072],.005,1.40);
  b.box('bronze',[0,-.019,.954],[.9,.031,.025],.004,1.38);
  mount(g,'void',[0,0,.5]);mount(g,'beam',[0,-.23,.976],[0,-1,0]);
  g.userData.opening=p.opening;
  b.finish(g,'throat');
 });
}
export function WAY_14_2(){
 return cached('WAY_14_2',0,g=>{
  const b=new Shop(972);
  for(const s of both){
   const x=s*R,u=s*.35;
   const h=p.grip-.028;
   b.tube('iron',[[x,0,d],[x,.139,d],[u,.338,d],[u,h-.115,d],[u,h-.04,d-.032],[u,h,d-.094],[u,h,-.182],[u,h-.029,-.259],[u,h-.106,-.304],[u,.021,-.304]],.028,10,1.71,{ref:X});
   b.box('iron',[x,.05,d],[.077,.10,.085],.006,1.41);
   for(const y of [.11,.59,.941]){
    b.cyl('bronze',[y===.11?x:u,y,d],.034,.045,10,1.51,1,.004);
   }
   b.cyl('lead',[u,h,-.035],.030,.264,10,1.31,2,.003);
   b.cyl('iron',[u,.022,-.304],.067,.044,8,1.22,1,.004);
   b.stud([u,.064,-.278],.021,2,'bronze',1.45);
   mount(g,'socket-'+s,[x,0,d],[0,-1,0]);mount(g,'clasp-'+s,[u,h,-.035],Z);
   mount(g,'step-out-'+s,[u,.020,-.304],[0,-1,0]);
  }
  b.finish(g,'handles');
 });
}
export function WAY_14_3(){
 return cached('WAY_14_3',0,g=>{
  const b=new Shop(985);
  for(const x of [-.512,.512])for(const z of [.092,.974]){
   b.lathe('iron',[x,0,z],[[0,.051],[.063,.047],[.092,.024],[.86,.025],[.882,.04],[.922,.04],[.961,.028]],8,1.62);
   b.cyl('bronze',[x,.917,z],.044,.034,8,1.44,1,.005);
   mount(g,'foot-'+x+'-'+z,[x,0,z],[0,-1,0]);
  }
  for(const [x,z,a,L] of [[-.512,.533,0,.882],[.512,.533,0,.882],[0,.974,PI/2,1.024]]){
   b.frame([x,0,z],[0,a,0],()=>{
    b.box('nut',[0,.891,0],[.061,.069,L],.009,1.42);
    b.box('iron',[0,.184,0],[.022,.039,L],.004,1.42);
    for(let i=0;i<3;i++){
     const u=L/3,center=(i-1)*u;
     if(i)b.box('iron',[0,.53,center-u/2],[.022,.67,.022],.002,1.45);
     for(const s of both)b.tube('iron',[[0,.198,center+s*.081],[0,.658,center+s*.081],[0,.742,center+s*.062],[0,.843,center]],.012,5,1.42);
     b.ring('bronze',[0,.571,center],.046,.068,.009,0,10,1.29);
    }
   });
  }
  b.finish(g,'guard');
 });
}
export function WAY_14_4(){
 return cached('WAY_14_4',0,g=>{
  const b=new Shop(997);
  b.box('nut',[0,-.085,-.165],[1,.08,.487],.004,1.18);
  for(let i=0;i<3;i++)b.box('grain',[0,-.029,-.333+i*.158],[.998,.058,.154],.004,1.38);
  b.box('iron',[0,-.032,.066],[.899,.064,.025],.003,1.37);
  for(let j=-8;j<=8;j++)b.box('bronze',[j*.047,-.002,.052],[.014,.007,.038],.001,1.51);
  for(const s of both)b.stud([s*.45,.001,-.197],.016,1,'iron',1.44);
  mount(g,'first',[0,0,.036],Z);mount(g,'exit',[0,0,-.41],[0,0,-1]);b.finish(g,'sill');
 });
}
export function hatch(){
 const g=group('open-hatch');
 g.add(WAY_14_1(),WAY_14_2(),WAY_14_3(),WAY_14_4());return g;
}
