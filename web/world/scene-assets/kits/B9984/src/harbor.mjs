import {T,S,O,D,X,Y,Z,PI,TAU,half,sin,cos,sqrt,abs,seq,loop,clamp,add,mul,lerp,v,put,group,build,port,arch,bricks,gear,setState,hideable} from './work.mjs';
export const harbor={quay:0,floor:-.302,sea:-.655,river:-.19,depth:-2.8,deck:1.22642,gunwale:1.22432,
  ramp:2.42,hinge:.058,wheel:.086,axle:-.066,heave:.292};
const q=harbor;
export function pitch(water=.5){
 const a=(.5-clamp(water))*2*Math.asin(q.heave/q.ramp);
 const y=q.hinge-q.ramp*sin(a)+q.axle*cos(a),z=q.ramp*cos(a)+q.axle*sin(a);
 return {a,y,z,deck:y-q.wheel};
}
export function chain(b,p,e,n=12,r=.033,k='iron',c=1.28){
 // 链节上下相扣，单环轴向随直段转，端点是两端内弧。
 const dir=v(e).sub(v(p)),len=dir.length(),dy=len/(n+.45),R=dy*.354;
 const quat=new T.Quaternion().setFromUnitVectors(v(Y),dir.normalize());
 const rot=new T.Euler().setFromQuaternion(quat);
 b.frame(p,[rot.x,rot.y,rot.z],a=>{
   for(let j=0;j<n;j++){
     const y=dy*(j+.71);
     a.frame([0,y,0],[0,j%2?half:0,0],m=>{
       const u=Math.min(R,r),h=dy*.701-u;
       const P=seq(5,t=>[u*cos(t*PI),h+u*sin(PI*t),0]);
       const arc=[...P,...P.map(([x,y])=>[-x,-y,0]),P[0]];
       m.wire(k,arc,u*.32,c,5);
     });
   }
 });
}
function spool(b,p,r,h,axis=1){
 b.cyl('nut',p,r*.61,h,axis,1.28,12);
 for(const s of S){
   const pin=p.slice();pin[axis]+=s*h*.5;
   b.cyl('oak',pin,r,h*.134,axis,1.31,12);
   b.ring('iron',pin,r*.936,r*.118,axis,1.21,12,h*.161);
 }
 for(let j=0;j<7;j++){
   const at=p.slice();at[axis]+=h*(j-3)*.122;
   b.ring('hemp',at,r*.687,h*.11,axis,1.13,14,h*.115);
 }
}
function quay(b,n,o){
 const bottom=clamp(o.bottom??q.depth,-6,-1.52),a=q.floor-.185,bearing=a-.072;
 if(n===1){
   b.cyl('nut',[0,(bottom+bearing)/2,0],.123,bearing-bottom,1,1.16,10,.11);
   for(const y of [bearing-.133,bottom+.19])b.ring('iron',[0,y,0],.119,.019,1,1.24,10,.082);
   for(let j=0;j<7;j++){
     const t=j*TAU/7;
     b.rod('oak',[.108*cos(t),bottom,.108*sin(t)],[.121*cos(t),bearing-.21,.121*sin(t)],.018,.009,1.26,5);
   }
   b.layer('water-stain',[0,q.sea,0],(m,s)=>{
     const water=s.waterY??q.sea;
     m.position.y=clamp(water,bottom+.19,bearing-.064);
     m.visible=water>=bottom+.19&&water<=bearing-.064;
   },m=>{
     m.ring('green',O,.122,.017,1,.91,10,.09);
     for(let i=0;i<8;i++)m.rock(i%3?'moss':'ivory',[.12*cos(i*2.4),-.048-.076*m.rand(i,71),.12*sin(i*2.4)],[.021,.025,.018],1.2,5);
   },{field:'waterY',travel:'附着水线沿桩身升降，承座不随水动'});
   b.anchor('toe',[0,bottom,0],D);b.anchor('top',[0,bearing,0],Y);return;
 }
 if(n===2){
   const foot=[0,a-.74,0],head=[.57,a,0];
   b.beam('oak',foot,head,.123,.14,.009,1.22);
   for(const p of [lerp(foot,head,.092),lerp(foot,head,.94)]){
     b.cyl('iron',p,.027,.169,2,1.11,7);
     for(const s of S)b.cyl('lead',add(p,[0,0,s*.086]),.04,.011,2,1.11,7);
   }
   b.anchor('heel',foot,[0,0,-1]);b.anchor('head',head,Y);
 }else if(n===3){
   b.b('oak',[0,(q.floor+a)/2,0],[2,.185,.196],.012,1.21);
   for(const s of S){
     b.b('iron',[s*.756,(q.floor+a)/2,0],[.096,.188,.204],.006);
     for(const z of S)b.cyl('gold',[s*.756,a+.089,z*.105],.022,.015,2,1.26,8);
     b.anchor('shoe'+s,[s*.756,a,0],D);
   }
   b.anchor('timber',[0,q.floor,0],Y,'接 RTE-02A v2 实腹');
 }else{
   b.cyl('iron',[0,bearing+.036,0],.147,.072,1,1.37,10);
   b.ring('lead',[0,bearing-.031,0],.12,.02,1,1.15,10,.098);
   for(let i=0;i<6;i++)b.cyl('gold',[.128*cos(i*PI/3),a-.014,.128*sin(i*PI/3)],.009,.021,1);
   b.anchor('socket',[0,bearing,0],D);b.anchor('load',[0,a,0],Y);
 }
}
function edge(b,n){
 if(n===1){
   b.b('iron',[0,.026,0],[.356,.052,.278],.011);
   for(const x of S)for(const z of S)b.cyl('lead',[x*.127,.055,z*.09],.022,.029,1,1.03,6);
   b.lathe('iron',O,[[.048,0],[.048,.117],[.079,.113],[.124,.073],[.298,.08],[.325,.148],[.379,.14],[.393,.083],[.396,0]],12,1,1.34);
   b.ring('gold',[0,.287,0],.083,.01,1,.98,12,.04);
   b.anchor('tow',[0,.212,.083],Z);
 }else if(n===2){
   b.b('oak',[0,.144,-.214],[.112,.487,.129],.009,1.21);
   b.beam('nut',[0,.131,-.218],[0,.345,.061],.061,.062,.004,1.23);
   b.b('oak',[0,.369,-.044],[.108,.076,.382],.007);
   b.cyl('iron',[0,.342,.102],.026,.16,0);
   for(const y of [-.054,.047])b.cyl('lead',[0,y,-.128],.021,.111,2);
   b.layer('lanyard',[0,.342,.102],(m,s)=>m.scale.y=s.high?.059:.336,q=>{
     for(const s of S)q.cyl('hemp',[s*.014,-.5,0],.012,1,1,1.12,6);
   },{field:'high',travel:'换挂高低两挡，系绳长 0.059 或 0.336'});
   b.layer('fender',O,(m,s)=>m.position.y=s.high?.283:.006,q=>{
     for(let i=0;i<8;i++){
       const a=i*TAU/8;
       q.wire('hemp',seq(11,t=>[.111*cos(a+2.15*t)*sin(PI*t),-.71*t,.11+.111*sin(a+2.15*t)*sin(PI*t)]),.023,.93+.17*(i%3));
     }
     q.rock('nut',[0,-.354,.11],[.106,.322,.106],1.1,9);
     for(let j=0;j<7;j++)q.ring('hemp',[0,-.172-j*.057,.11],.124-.007*(j-3)**2,.029,1,1.13,10,.04);
     q.ring('hemp',[0,-.028,.102],.068,.032,2);
     q.anchor('eye',[0,0,.102],Y);
   },{field:'high',travel:'高舷系点 0.283，低舷系点 0.006，随护舷变位'});
   b.anchor('post',[0,0,-.214],D,'护舷吊架落岸');
 }else if(n===3){
   for(let j=0;j<3;j++){
     b.b(j===2?'nut':'oak',[0,-.12-.151*j,.057],[1.961,.147,.113],.008,1.16);
     for(const s of S)b.cyl('iron',[s*.667,-.12-.151*j,.132],.023,.066,2,1.29,7);
   }
   for(const s of S)b.b('iron',[s*.667,-.272,.114],[.09,.455,.022],.004,1.11);
   b.anchor('edge',O,[0,0,-1],'正侧挂，+Z 为水侧');
 }else{
   b.wire('iron',[[-.191,0,-.019],[-.191,0,.133],[-.147,0,.203],[.149,0,.203],[.191,0,.147],[.191,0,-.019]],.027,1.36,8);
   for(const s of S)b.cyl('lead',[s*.191,0,.019],.056,.038,2,1.23,8);
   for(let j=-5;j<=5;j++)b.ring('gold',[j*.023,0,.203],.028,.007,0,1.13,8,.012);
   b.anchor('step',[0,.031,.203],Y,'仅作登岸单踏，非跨层通路');
 }
}
function deck(b,n){
 if(n===1){
   b.cyl('iron',[0,.047,0],.343,.094,1,1.11,12);
   b.layer('capstan',O,(g,s)=>g.rotation.y=clamp(s.turn??0)*TAU,a=>{
     spool(a,[0,.35,0],.282,.459);
     a.cyl('iron',[0,.656,0],.129,.151,1,1.19,10);
     for(let j=0;j<3;j++)a.frame([0,.667+j*.004,0],[0,j*PI/3,0],p=>p.b('pine',O,[1.019,.053,.048],.005,1.16));
     a.anchor('cable',[0,.351,.211],Z);
   },{field:'turn',travel:'绞盘绕 Y 转一圈'});
 }else if(n===2){
   // 由绞盘侧面出链，穿过护栏和索之间，绕过舷侧以后才下垂。
   // 导轮脚落在中段的内侧压舷木，不借用栏杆作吊点。轴向与船身平行。
   const foot=[0,-.2455,1.167],axle=[0,-.029,1.167];
   b.b('iron',[0,-.228,1.167],[.238,.035,.133],.004,1.13);
   for(const s of S){
     b.b('iron',[s*.079,-.102,1.167],[.026,.224,.084],.003,1.24);
     b.cyl('gold',[s*.097,-.029,1.167],.021,.019,0,1.22,8);
     b.cyl('lead',[s*.055,-.029,1.167],.073,.016,0,1.27,14);
   }
   b.cyl('gold',axle,.039,.104,0,1.14,12);
   b.layer('chain-run',O,null,m=>{
     chain(m,[0,.043,0],[0,.043,1.597],21,.032);
     chain(m,[0,.043,1.593],[0,-.762,1.616],11,.035);
   });
   b.anchor('drum',[0,.043,0],Y);b.anchor('drop',[0,-.762,1.616],D);
   b.anchor('roller',axle,X);b.anchor('bearing',foot,D,'对 DOC-07 中段压舷木顶，比甲板高 0.0625');
 }else if(n===3){
   b.b('oak',[0,.499,0],[.187,.998,.235],.011,1.31);
   b.b('nut',[0,.046,0],[.658,.092,.541],.006,1.29);
   for(const x of S)b.beam('nut',[x*.239,.057,0],[0,.548,0],.111,.102,.006,1.13);
   b.cyl('gold',[0,.909,.137],.091,.417,2,1.12,12);
   b.layer('helm',[0,.909,.311],(m,p)=>m.rotation.z=((p.turn??.5)-.5)*PI,a=>{
     a.ring('oak',O,.354,.079,2,1.42,24,.056);
     a.ring('gold',O,.387,.015,2,1.17,24,.067);
     for(let j=0;j<8;j++)a.frame(O,[0,0,j*PI/4],p=>{
       p.cyl('pine',[0,.235,0],.019,.417,1,1.24,8);
       p.cyl('nut',[0,.467,0],.028,.122,1,1.54,8);
       p.cyl('gold',[0,.526,0],.03,.023,1,1.21,8);
     });
     a.cyl('gold',O,.099,.122,2,1.2,10);a.anchor('handle',[0,.477,0],Z);
   },{field:'turn',travel:'轴沿 +Z，左右各 90°'});
   b.anchor('axle',[0,.909,0],Z);
 }else if(n===4){
   b.b('iron',[0,.012,0],[.19,.024,.117],.007);
   b.cyl('gold',[0,.047,0],.029,.088,0,1.16,8);
   b.layer('hatch-ring',[0,.047,.009],(m,p)=>m.rotation.x=-clamp(p.open??0)*half,a=>{
     a.ring('gold',[0,0,.097],.096,.029,1,1.18,14,.023);a.anchor('pull',[0,0,.188],Y);
   },{field:'open',travel:'绕 X 抬起 90°'});
 }else{
   b.lathe('iron',O,[[0,0],[0,.153],[.036,.158],[.068,.07],[.24,.043],[.26,.12],[.293,.12],[.293,0]],10,1,1.17);
   for(const s of S)b.wire('gold',[[s*.112,.286,0],[s*.116,.373,0],[s*.099,.391,0]],.012);
   b.anchor('lamp',[0,.293,0],Y,'只挂灯，无自发光');
 }
 b.anchor('floor',O,D,'甲板向上，船首 +X');
}
function cabin(b,n){
 if(n===1){
   const sag=(t,u)=>[1.59*(t-.5),1.232-.485*sin(PI*t)-.123*(1-u*u)*sin(PI*t),.366*u*(.128+.872*sin(PI*t))];
   for(let i=0;i<16;i++)for(let j=0;j<10;j++){
     const p=(x,z)=>sag((i+x)/16,(j+z)*.2-1);
     b.face(j===1||j===8?'claret':'flax',[p(0,0),p(1,0),p(1,1),p(0,1)],.94+.088*(j%2));
   }
   for(const s of S){
     const x=s*1.012,eye=[x,1.387,0];
     b.b('nut',[x,.767,0],[.087,1.534,.135],.007,1.21);
     b.ring('iron',eye,.05,.019,2,1.27,10);
     for(let j=-2;j<=2;j++)b.rod('hemp',sag(s<0?0:1,j/2),eye,.009);
     b.wire('hemp',seq(18,t=>sag(t,s)),.016,1.25);
     b.anchor('end'+s,eye,[s,0,0],'吊带落在端柱');
   }
 }else if(n===2){
   // 后缘依船腹收分，留出舷内肋骨。
   b.poly('nut',[[-.194,0],[-.291,.81],[.229,.81],[.229,0]],-.843,.843,0,1.25);
   for(let i=0;i<3;i++){
     b.b('oak',[0,.163+i*.244,.251],[1.612,.219,.046],.007,1.26);
     for(const s of S)b.ring('gold',[s*.407,.141+.244*i,.298],.047,.016,2);
   }
   b.b('pine',[0,.849,-.016],[1.763,.078,.587],.007);
   for(const s of S)b.cyl('ivory',[s*.63,.932,-.021],.048,.431,2,1.09,9);
   b.anchor('chart',[0,.888,0],Y);
 }else if(n===3){
   for(const s of S)b.beam('oak',[s*.31,.037,.319],[s*.31,1.19,-.321],.093,.079,.004,1.24);
   for(let j=0;j<4;j++){
     const y=.232*(j+1),z=.337-.126*(j+1);
     b.b('pine',[0,y-.024,z],[.629,.048,.158],.004,1.14);
     for(const s of S)b.cyl('iron',[s*.265,y-.003,z],.012,.014);
     b.anchor('tread'+j,[0,y,z],Y,'舱内短梯踏板');
   }
   b.anchor('dock',[0,1.16,-.293],Y,'接高舱台，不作为楼层梯');
 }else{
   for(let i=0;i<5;i++){
     b.b('oak',[0,.014,(i-2)*.192],[1.123,.028,.062],.006,1.22);
     for(const s of S)b.cyl('lead',[s*.487,.027,(i-2)*.192],.013,.009,1,1.14,7);
   }
   b.anchor('sole',O,D,'顺甲板敷设');
 }
}

function ramp(b,n){
 if(n===4){
   for(const s of S){
     const x=s*.568;
     b.poly('oak',[[-.327,0],[.071,0],[.071,.154],[-.066,.158]],x-.066,x+.066,0,1.33);
     b.cyl('iron',[x,q.hinge,0],.047,.192,0,1.21,9);
     b.b('iron',[x,.017,-.149],[.145,.034,.086],.004);
     b.anchor('hinge'+s,[x,q.hinge,0],X);
   }
   return;
 }
 b.layer('apron',[0,q.hinge,0],(m,s)=>m.rotation.x=pitch(s.tide).a,p=>{
   if(n===1){
     for(const s of S){
       p.b('nut',[s*.407,-.039,q.ramp/2],[.101,.084,q.ramp],.006,1.37);
       p.b('oak',[s*.46,.058,q.ramp/2],[.049,.097,q.ramp],.005,1.15);
     }
     for(let i=0;i<14;i++){
       const z=q.ramp*(i+.5)/14;
       p.b(i%3?'pine':'oak',[0,.021,z],[.913,.045,q.ramp/14-.004],.004,1.17);
       for(const x of S)p.cyl('iron',[x*.403,.043,z],.014,.01,1,1.17,7);
       if(i%2)p.b('nut',[0,.048,z],[.813,.014,.027],.003,1.34);
     }
     p.cyl('lead',O,.044,1.173,0,1.17,10);
     p.anchor('fixed',O,X);p.anchor('wheel',[0,q.axle,q.ramp],X);
     p.anchor('exit',[0,.044,q.ramp],Z);
   }else if(n===2){
     p.cyl('iron',[0,q.axle,q.ramp],.027,.99,0,1.27,8);
     for(const s of S){
       p.cyl('oak',[s*.281,q.axle,q.ramp],q.wheel,.23,0,1.19,16);
       for(const j of S)p.cyl('iron',[s*.281+j*.097,q.axle,q.ramp],q.wheel,.031,0,1.27,16);
     }
     p.anchor('axle',[0,q.axle,q.ramp],X);
   }else{
     for(const s of S){
       const x=s*.461;
       for(const z of [.049,2.302]){
         p.cyl('iron',[x,.452,z],.028,.771,1,1.33,8);
         p.ring('gold',[x,.83,z],.047,.014,0,1.22,10);
       }
       for(const i of S)chain(p,[x,i<0?.829:.659,i<0?.048:1.18],[x,i<0?.659:.829,i<0?1.18:2.303],12,.039,'lead');
       p.anchor('lift'+s,[x,.829,2.303],Y);
     }
   }
 },{field:'tide',travel:'绕岸端 X 轴，活动端高差 ±0.292，承面取实时滚轮最低点'});
 b.anchor('shore',[0,q.hinge,0],X);
}
function tideGauge(b,n){
 if(n===1){
   b.b('slate',[0,-.739,0],[.239,1.928,.163],.012,1.14);
   b.b('chalk',[0,-.688,.083],[.174,1.741,.028],.004);
   for(let i=0;i<36;i++){
     const y=.115-i*.047;
     b.b(i%5?'iron':'rust',[-.056+(i%5?0:.036),y,.103],[i%5?.051:.127,.012,.015],.002);
   }
   b.anchor('zero',O,Z,'刻线只作尺度，不写水位');
 }else if(n===2){
   spool(b,[0,.254,0],.213,.339,0);
   for(const s of S)b.poly('oak',[[-.197,0],[.207,0],[.036,.336],[-.05,.336]],s*.219-.035,s*.219+.035,0,1.31);
   b.wire('hemp',[[.051,.262,.129],[.073,.138,.44],[.071,-.26,.49],[.083,-.786,.49]],.012,1.15,6);
   b.cyl('lead',[.083,-.88,.49],.062,.18,1,1.16,8,.034);
   b.anchor('plumb',[.083,-.97,.49],D);
 }else if(n===3){
   b.layer('float',[0,q.sea,0],(m,s)=>m.position.y=clamp(s.waterY??q.sea,-1.19,-.32),q=>{
     q.lathe('green',O,[[-.153,0],[-.145,.073],[-.078,.096],[.118,.094],[.173,.043],[.174,0]],12,1,1.17);
     q.cyl('gold',[0,.735,0],.017,1.17,1,1.28,8);
     for(const y of [-.084,.083])q.ring('gold',[0,y,0],.095,.012,1,1.11,12,.019);
     q.b('rust',[0,1.325,0],[.14,.045,.067],.004);
     q.anchor('water',O,Y,'动态水线');
   },{field:'waterY',travel:'在 −1.19 到 −0.32 格内沿 Y 升降'});
 }else{
   for(let j=0;j<4;j++){
     const y=-1.386+.379*j;
     b.ring('stone',[0,y,0],.169,.062,1,1.13,12,.333);
     for(const x of S)b.b('iron',[x*.166,y,0],[.032,.388,.027],.003,1.31);
   }
   b.ring('iron',[0,-.017,0],.164,.068,1,1.36,12,.043);
   b.anchor('shaft',O,Y,'内孔半径 0.138，套浮筒');
 }
}
function lock(b,n){
 const w=1.186,angle=p=>clamp(p.open??0)*half;
 if(n===1)for(const s of S){
   b.layer('gate'+s,[s*w,0,0],(m,p)=>m.rotation.y=s*angle(p),a=>{
     for(let j=0;j<9;j++){
       const x=-s*(j+.5)*.131;
       a.b(j%3?'oak':'nut',[x,-.312,0],[.129,1.68,.147],.008,1.24,1);
       if(j%2===0)a.b('green',[x,-.467,.074],[.029,.623,.013],.003,.9);
     }
     for(const z of S){
       for(const y of [-.976,-.108,.372]){
         a.b('iron',[-s*.585,y,z*.081],[1.159,.087,.039],.007,1.25);
         for(const x of [.095,.561,1.113])a.cyl('lead',[-s*x,y,z*.108],.016,.021,2,1.28,8);
       }
       a.beam('nut',[-s*.079,-.874,z*.096],[-s*1.071,.267,z*.096],.054,.081,.006,1.39);
     }
     a.cyl('lead',[0,-.29,0],.054,1.937,1,1.23,10);
     a.anchor('tip'+s,[-s*1.179,0,0],[-s,0,0]);
   },{field:'open',travel:'对开 90°，顺 +Z 贴壁。限深槽，闸前后水面独立'});
 }else if(n===2){
   for(const s of S){
     bricks(b,'stone',s*1.698,-1.314,0,.758,1.75,3.114,6,.376);
     b.b('chalk',[s*1.699,.504,0],[.782,.126,3.14],.008);
     for(const y of [-1.106,.432]){
       b.b('iron',[s*1.272,y,-.013],[.245,.11,.212],.006,1.16);
       b.ring('gold',[s*1.186,y,0],.073,.031,1,1.16,10,.128);
     }
     b.anchor('seat'+s,[s*w,0,0],Y);
     b.anchor('walk'+s,[s*1.719,.567,0],Z,'另接岸上人行段');
   }
 }else if(n===3){
   b.b('nut',[0,.143,0],[.131,.286,.237],.006,1.41);
   b.layer('ratchet',[0,.367,.139],(m,p)=>m.rotation.z=clamp(p.open??0)*PI,a=>gear(a,'iron',O,.211,14),{field:'open',travel:'轴 +Z 转半周'});
   chain(b,[.167,.411,.157],[.167,-.422,.157],11,.025);
   b.anchor('sprocket',[0,.367,.139],Z);
 }else{
   for(const x of S)b.b('iron',[x*.311,0,0],[.05,.58,.087],.006,1.17);
   for(const y of S)b.b('iron',[0,y*.267,0],[.617,.05,.087],.006,1.17);
   for(let j=-3;j<=3;j++)b.cyl('lead',[j*.077,0,0],.017,.507,1,1.18,7);
   b.anchor('vent',O,Z,'另设旁通阀口');
 }
}
function net(b,n,opts){
 if(n===1){
   for(const s of S){
     b.cyl('oak',[s*.878,.889,0],.057,1.778,1,1.29,9);
     for(let j=0;j<4;j++)b.ring('hemp',[s*.878,1.488+j*.042,0],.074,.028,1,1.16,9,.027);
     b.anchor('rope'+s,[s*.878,1.547,.068],Z);
   }
   b.cyl('pine',[0,1.547,.054],.047,2.161,0,1.09,9);
 }else if(n===2){
   const N=opts.far?5:9;
   // 网股用稀疏实绳。折叠后留出边缘空隙，远处降低网格密度。
   const p=(u,v)=>[(u-.5)*1.22,.062+.215*(1-4*(u-.5)**2)*sin(v*PI)+.039*cos(3*TAU*u+v*2),.69*(v-.5)+.058*sin(3*PI*u+v)];
   for(let i=0;i<=N;i++)for(const k of [0,1]){
     b.wire(i%2?'hemp':'nut',seq(N+1,t=>k?p(i/N,t):p(t,i/N)),i===0||i===N?.016:.008,1.16,5);
   }
   b.anchor('net',p(.5,.5),Y);
 }else if(n===3){
   const f=t=>[1.516*(t-.5),.079+.065*sin(PI*t*2+.7),.082*cos(PI*t*1.6)];
   b.wire('hemp',seq(18,f),.012,1.24);
   for(let j=0;j<7;j++){
     const p=f((j+.5)/7);
     b.cyl('pine',p,.057,.121,0,1.42,8);b.ring('hemp',p,.057,.009,0,.85,8,.021);
   }
   b.anchor('tie',f(0),[-1,0,0]);
 }else{
   for(let j=0;j<5;j++){
     const p=[(j-2)*.194,.071,.042*sin(j*2.4)];
     b.rock('slate',p,[.085,.069,.081],1.17,7);
     b.ring('hemp',p,.086,.013,0,1.31,10,.016);
     b.ring('hemp',add(p,[0,.094,0]),.029,.012,2,1.16,8);
   }
   b.anchor('weight',[0,.161,0],Y);
 }
}
function wreck(b,n,o){
 if(n===1||n===2){
   const fore=n===1;
   const rib=(t,u)=>[1.94*(t-.5),.078+1.18*abs(u)**1.7+(fore?.439*t*t:0),u*(fore?1.207-.978*t:1.097)];
   for(let j=0;j<5;j++){
     const x=j/4;
     b.wire('nut',seq(12,t=>rib(x,(t*2-1)*(j===1?.7:1))),.063,1.27,7);
   }
   b.beam('oak',rib(0,0),rib(1,0),.102,.161,.008,1.09);
   for(const s of S)for(let j=0;j<(fore?8:5);j++){
     const u=(j+.5)/8*s,stop=fore?[.87,1,.761,1,.894,1,.68,.913][j]:.36+.265*b.rand(j,2);
     const line=seq(5,t=>rib(fore?1-(1-t)*stop:t*stop,u));
     for(let i=1;i<line.length;i++)b.beam(i%2?'oak':'nut',line[i-1],line[i],.135,.081,.005,1.13);
     const a=fore?line[0]:line.at(-1);
     b.rod('end',a,add(a,[fore?-.149:.112,.044,.014]),.039,.004,1.4,5);
   }
   b.anchor('keel',rib(0,0),[-1,0,0]);
 }else if(n===3){
   b.frame([0,.156,0],[.18,0,-.672],a=>{
     a.poly('oak',[[-.287,-.443],[.161,-.535],[.296,.065],[.144,.642],[-.072,.555],[-.031,.214],[-.302,.117]],-.051,.051,2,1.14);
     a.b('nut',[.133,.26,0],[.083,1.501,.137],.004);
     for(const y of [-.19,.074])a.b('iron',[0,y,0],[.416,.067,.135],.007);
   });
   b.anchor('cut',O,Y,'此线以下埋砂');
 }else{
   b.b('nut',[0,.073,0],[.684,.146,.713],.009,1.35);
   b.cyl('oak',[0,.329,0],.188,.413,1,1.24,10);
   b.ring('iron',[0,.219,0],.186,.026,1,1.21,10,.138);
   for(let i=0;i<11;i++)b.rod(i%3?'pine':'oak',[.157*cos(i*2.4),.514,.157*sin(i*2.4)],[.19*cos(i*2.4),.615+.249*b.rand(i,7),.19*sin(i*2.4)],.046,.008,1.12,5);
   b.anchor('base',O,D);
 }
}
function buoy(b,n){
 if(n===1){
   b.lathe('rust',O,[[-.42,0],[-.42,.144],[-.331,.332],[.084,.472],[.253,.447],[.518,.237],[.547,0]],16,1,1.22);
   for(const y of [.085,.231]){
     b.ring('iron',[0,y,0],.469,.026,1,1.17,16,.076);
     for(let i=0;i<16;i++)b.rock('gold',[.481*cos(TAU*i/16),y,.481*sin(TAU*i/16)],[.015,.018,.015],1.24,5);
   }
   b.anchor('water',O,Y);b.anchor('crown',[0,.532,0],Y);b.anchor('bottom',[0,-.414,0],D);
 }else if(n===2){
   b.lathe('iron',O,[[-.784,0],[-.769,.213],[-.548,.247],[-.522,.099],[-.414,.112],[-.414,0]],12,1,1.21);
   b.ring('gold',[0,-.537,0],.165,.027,1,1.11,12,.041);
   b.anchor('eye',[0,-.771,0],D);
 }else if(n===3){
   for(const s of S)b.beam('iron',[s*.177,.492,0],[s*.218,1.166,0],.04,.041,.005,1.35);
   b.b('lead',[0,1.165,0],[.492,.051,.05],.006);
   b.layer('bell',[0,1.129,0],(m,s)=>m.rotation.z=clamp(s.bell??0,-1,1)*.19,a=>{
     a.lathe('gold',O,[[-.303,.153],[-.28,.137],[-.21,.101],[-.102,.093],[-.053,.068],[0,.018],[0,0],[-.078,0],[-.078,.071],[-.221,.084],[-.303,.126],[-.303,.153]],12,1,1.19);
     a.cyl('iron',[0,-.21,0],.014,.227);
     a.rock('lead',[0,-.321,0],[.031,.046,.031],1.3);
   },{field:'bell',travel:'绕上销摆 ±0.19 弧度'});
   b.anchor('bell-pin',[0,1.129,0],Z);
 }else{
   chain(b,[0,-.77,0],[0,-2.03,0],14,.042);
   b.b('slate',[0,-2.158,0],[.64,.283,.489],.024,1.26);
   b.ring('iron',[0,-2.052,0],.086,.024,2);
   b.anchor('anchor',[0,-2.299,0],D);
 }
}
const list={1:quay,2:edge,9:deck,10:cabin,11:ramp,12:tideGauge,14:lock,15:net,16:wreck,18:buoy};
export function dockPart(b,id,n,opts){
 list[id](b,n,opts);
 b.anchor('basis',O,id===9||id===10?Y:Z,id===9||id===10?'甲板向上，船首沿 +X':'水侧 +Z，重力 −Y');
}

export function dockAssembly(take,id,opts={}){
 const name='DOC_'+String(id).padStart(2,'0'),g=group(name),part=(i,p=O,r=0)=>put(g,take(name+'_'+i,opts),p,r);
 const list={
   2:[[0,0,-.22],[-.576,0,.152],O,[.521,-.241,.115]],
   9:[[-1.17,0,-.36],[-1.032,.308,-.217],[.785,0,.291],[-.254,0,.532],[1.45,0,-.71]],
   10:[[0,0,.674],[0,0,-.776],[1.57,0,-.62],[.26,0,0]],
   11:[O,O,O,O],12:[[.462,0,0],[-.682,0,-.208],O,O],
   14:[O,O,[1.48,.565,-.501],[-1.76,-.298,1.538]],
   15:[O,[0,0,.286],[0,0,-.336],[0,0,.811]],
   16:[[1.09,0,.059],[-.89,0,0],[-2.06,-.089,.643],[-.91,.109,.064]],
 };
 if(+id===1){
   for(const z of S){
     part(3,[0,0,z*.681]);
     for(const x of S){
       const p=[x*.756,0,z*.681];part(1,p);part(2,p,x===1?PI:0);part(4,p);
     }
   }
 }else if(+id===18){
   const bob=put(g,group('float-shell'));
   for(let i=1;i<=3;i++)bob.add(take(name+'_'+i,opts));
   const line=part(4);
   // 壳体随浪，链锚保持竖直，链顶追随压舱块下缘。
   bob.action=(m,s)=>{
     m.rotation.z=.195*clamp(s.roll??0,-1,1);
     line.position.set(.771*sin(m.rotation.z),.771*(1-cos(m.rotation.z)),0);
   };
 }else list[+id].forEach((p,i)=>part(i+1,p,+id===10&&i===2?-half:0));
 g.state=s=>setState(g,s);return g.state(opts);
}
