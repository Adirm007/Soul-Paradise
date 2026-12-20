import {S,O,Y,Z,X,D,PI,cos,sin,clamp} from './work.mjs';
// 以 WAY-14 的上层落脚面和墙线为零。两块等长叶片在底棱铰接，
// 前片沿导向槽后退，环把与套筒始终留在各自的活动组。
export const hinge={fixed:.88,pitch:.397,height:.014,angle:82*PI/180,clear:[-.45,.45,.079,.939]};
export function fold(t){
 const a=clamp(t)*hinge.angle,l=hinge.pitch,c=cos(a),z=hinge.fixed;
 return {a,back:z,front:z-2*l*c,knuckle:[0,hinge.height+l*sin(a),z-l*c],clear:t>=1};
}
function flap(b,near,name,fn){
 const start=fold(0),sign=near?1:-1;
 b.layer(name,[0,hinge.height,near?start.front:start.back],(m,s)=>{
   const {a,front,back}=fold(s.open??0);
   m.position.z=near?front:back;m.rotation.x=-sign*a;
 },fn,{field:'open',travel:near?'Z=0.88−0.794 cos α，绕 X 负转 82°':'绕 X 正转 82°'});
}
function wood(q,near){
 const d=near?1:-1;
 // 头端让出两只抓手的金属脚。中舌在顶档之上滑过，固定鞍片封住两翼。
 q.b('nut',[0,.006,d*.1985],[near?.426:.855,.005,.394],.001,.82,0);
 if(near)for(const s of S)q.b('nut',[s*.32,.006,.296],[.215,.005,.199],.001,.82,0);
 for(let j=0;j<8;j++){
   const x=(j-3.5)*.107,L=near&&(j<2||j>5)?.194:0;
   q.b(j%3===2?'pine':'oak',[x,.023,d*((.393+L)/2+.001)],[.1058,.031,.391-L],.0025,1.07+(j%2)*.16,2);
 }
 for(const s of S){
   const t=near?.25:.09;
   q.b('iron',[s*.319,.043,d*t],[.033,.009,.115],.002,1.17);
   q.b('nut',[0,.005,d*t],[.844,.009,.034],.002);
   q.b('iron',[s*.144,.044,d*.337],[.028,.009,.106],.002,1.18);
   for(const z of [t-.039,t+.035,.344])q.cyl('gold',[s*(z===.344?.144:.319),.049,d*z],.009,.007,1,1.22,7);
 }
 q.b('iron',[0,.005,d*.355],[.849,.01,.026],.002,1.21);
 q.anchor(near?'front-joint':'back-joint',[0,0,d*.397],X,'共用折线');
}
function frame(b){
 for(const s of S){
   // 梯梁脚在 x=±0.275，内侧避让档箍，外侧另避开梯梁的顶端销头。
   const x=s*.275;
   b.b('nut',[s*.333,.008,.106],[.228,.015,.048],.002,1.18);
   b.b('iron',[s*.333,.007,.263],[.228,.014,.02],.002,1.12);
   // 顶档末端有高出档心的铜箍。内鞍条底升到 0.006，从箍面上方越过。
   for(const [u,w] of [[.221,.014],[.395,.102]])b.b('iron',[s*u,.011,.193],[w,.010,.125],.002);
   b.b('gold',[x,.016,.114],[.069,.006,.022],.001);
   b.b('nut',[s*.449,-.024,.593],[.025,.047,.642],.002);
   b.b('iron',[s*.445,.005,.593],[.03,.01,.642],.001,1.3);
   for(const z of [.295,.72,.886])b.cyl('gold',[s*.446,.012,z],.008,.005,1,1,7);
   b.anchor('cheek'+s,[s*.448,0,.593],D,'叠装在井壁上沿');
 }
 b.b('nut',[0,-.018,.923],[.888,.036,.044],.004);
 b.b('iron',[0,.003,.93],[.894,.006,.016],.002);
 b.anchor('rear',[0,0,.939],Z,'井壁内侧');
}
function seats(b){
 for(const s of S){
   const x=s*.408;
   b.b('iron',[x,.007,.892],[.067,.014,.068],.003);
   b.cyl('lead',[x,.014,.88],.013,.084,0,1.2,10);
   b.cyl('gold',[s*.446,.014,.88],.014,.008,0);
   b.anchor('pin'+s,[x,.014,.88],X);
 }
 flap(b,false,'barrel',q=>{
   q.cyl('iron',[0,0,-.397],.009,.846,0,1.23);
   for(let i=-3;i<=3;i++)q.cyl(i%2?'gold':'lead',[i*.121,0,-.397],.013,.101,0,1.11);
   q.anchor('crease',[0,0,-.397],X);
 });
}
function stop(b){
 for(const s of S){
   const x=s*.445;
   b.b('iron',[x,.021,.785],[.022,.036,.062],.003,1.27);
   b.cyl('gold',[x,.044,.79],.009,.016,1,1,8);
   b.b('hemp',[x,.025,.75],[.025,.028,.013],.002);
   b.anchor('stop'+s,[x,.025,.744],[0,0,-1]);
 }
 // 导向蹄随前片运动，端部始终落在边槽旁。
 flap(b,true,'runner',q=>{
   for(const s of S){
     q.b('iron',[s*.419,.018,.226],[.017,.027,.052],.002);
     q.cyl('lead',[s*.426,.01,.213],.012,.014,0);
   }
 });
}
function grip(b){
 flap(b,true,'pull',q=>{
   for(const s of S){
     q.b('iron',[s*.086,.043,.069],[.039,.009,.079],.002);
     q.cyl('gold',[s*.086,.049,.045],.009,.008,1,1.1);
   }
   q.wire('lead',[[-.086,.043,.085],[-.086,.081,.085],[-.059,.095,.085],[.059,.095,.085],[.086,.081,.085],[.086,.043,.085]],.011,1.14,8);
   q.cyl('gold',[0,.095,.085],.013,.11,0);
   q.anchor('grab',[0,.095,.085],Y,'上侧凹弧把');
   // 下侧拉片在顶档后方，收拢时贴合木板下缘。
   q.b('iron',[0,.002,.264],[.157,.011,.047],.003);
   q.anchor('push',[0,-.0035,.264],D,'下方推片');
 });
}
function bolt(b){
 flap(b,true,'hasp',q=>{
   q.b('iron',[.156,.041,.047],[.071,.009,.089],.003,1.28);
   q.cyl('gold',[.156,.053,.043],.021,.021,1);
   q.layer('catch',[.156,.066,.043],(m,s)=>m.rotation.y=clamp((s.open??0)*22)*PI/2,a=>{
     a.b('lead',[0,0,-.033],[.022,.014,.095],.003);
     a.cyl('gold',[0,.009,-.065],.011,.014,1);
   },{field:'open',travel:'前 1/22 行程向内解锁'});
 });
 b.b('iron',[.156,.008,.063],[.036,.012,.027],.002);
 b.anchor('catch-seat',[.156,.015,.063],Y);
}
function trim(b){
 for(const front of [true,false])flap(b,front,front?'nose':'binding',q=>{
   const d=front?1:-1;
   for(const s of S){
     q.b('lead',[s*.423,.025,d*(front?.293:.2)],[.012,.038,front?.193:.38],.001,1.09);
     if(front)q.b('gold',[s*.208,.027,.101],[.009,.032,.196],.001);
   }
   q.b('iron',[0,.027,d*.008],[front?.424:.844,.037,.012],.002,1.08);
 });
}
function mark(b){
 flap(b,true,'tally',q=>{
   q.poly('iron',[[-.063,.157],[0,.104],[.063,.157],[0,.218]],.039,.044,1);
   q.ring('gold',[0,.047,.16],.033,.009,1,1.31,10);
   q.poly('gold',[[-.01,.166],[0,.127],[.01,.166]],.046,.051,1);
   q.anchor('mark',[0,.05,.16],Y,'无字，随扇翻起');
 });
}
export function hatchPart(b,s,n){
 const f=s==='A'?[q=>{flap(q,false,'fixed-leaf',a=>wood(a,false));flap(q,true,'traveller',a=>wood(a,true))},frame,seats,stop]:[grip,bolt,trim,mark];
 f[n-1](b);b.anchor('wall-line',O,[0,0,-1],'与 WAY-14 上层墙线重合');
}
