import {S,O,D,X,Y,Z,PI,half,TAU,cos,sin,abs,max,min,clamp,seq,loop,add,lerp,mul,put,group,arch,gear,bricks,setState,emissive,hideable} from './work.mjs';
import {leaf} from './span.mjs';
export function metal(b,n){
 if(n===1){
   for(let j=0;j<6;j++){
     const x=(j%3-1)*.188,z=(Math.floor(j/3)-.5)*.369;
     b.poly(j%3?'iron':'lead',[[x-.082,0],[x-.063,.116],[x+.064,.116],[x+.082,0]],z-.159,z+.159,2,.97+.17*(j%3));
     b.b('slate',[x,.116,z],[.052,.004,.092],.001);
   }
   emissive(b,'heat',a=>{
     for(let j=0;j<3;j++)a.b('amber',[(j-1)*.188,.117,-.256],[.112,.003,.118],.001);
   },'hot');
 }else if(n===3){
   b.cyl('nut',[0,.022,0],.234,.044,1,1.17,12);
   for(let j=0;j<12;j++){
     const t=j*PI/6;
     b.rod('pine',[.214*cos(t),0,.214*sin(t)],[.294*cos(t),.418,.294*sin(t)],.014,.011,1.12,5);
   }
   for(let i=0;i<9;i++){
     const y=.047+i*.044;
     b.wire(i%2?'hemp':'oak',seq(36,t=>{
       const r=.218+.18*y+.012*cos(6*TAU*t+i*PI);
       return [r*cos(t*TAU),y,r*sin(t*TAU)];
     }),.021,1.21,5);
   }
   for(const s of S)b.ring('hemp',[s*.297,.43,0],.082,.029,0,1.09,10);
   for(let i=0;i<27;i++){
     const r=.212*Math.sqrt(i/27);
     b.rock(i%3?'seam':'slate',[r*cos(i*2.4),.453-.086*i/27,r*sin(i*2.4)],[.056,.065,.093],1.14,6);
   }
 }else{
   for(let i=0;i<17;i++){
     const r=.318*Math.sqrt(i/17),x=r*cos(2.4*i),z=r*sin(2.4*i),t=.044+.058*b.rand(i,4);
     if(n===2){
       const poly=[[x-t,z-.51*t],[x-.39*t,z+t],[x+.85*t,z+.194*t],[x+.47*t,z-.64*t]];
       b.poly(i%2?'brick':'loam',poly,0,.039+t*.413,1,1.12);
       if(i%3===0)b.poly('seam',poly,.039+t*.413,.046+t*.413,1,.89);
     }else{
       b.rock(i%2?'slate':'iron',[x,t*.59,z],[t,.68*t,t*.75],.89+.33*b.rand(i,55),7);
       b.rock(i%4?'green':'rust',[x,t*1.18,z],[t*.41,t*.16,t*.33],1.03,5);
     }
   }
   if(n===4)emissive(b,'heat',a=>{
     for(let j=0;j<7;j++)a.rock('amber',[.157*cos(j),.084,.147*sin(j)],[.041,.018,.023],1.12,5);
   },'hot');
 }
 b.anchor('take',[0,n===3?.397:.097,.279],Z,'备料与成品分排');
}
function clerestory(b,n){
 const span=1.5;
 for(let i=-1;i<=1;i++){
   const x=i*span;
   if(n===1){
     for(const s of S){
       b.b('stone',[x+s*.637,.634,0],[.131,1.212,.32],.008,1.2);
       b.cyl('chalk',[x+s*.642,.631,.163],.042,1.221,1,1.04,8);
     }
     arch(b,'chalk',x,1.17,0,.574,.131,.326,11,PI,0,1.348);
     b.b('stone',[x,.063,0],[1.46,.119,.361],.007);
     b.anchor('window'+i,[x,0,0],Z,'拱脚 1.17，切口宽 1.148，接 WIN-03A');
   }else if(n===2){
     const p=[[-.568,.124],[.568,.124],...seq(16,t=>[.568*cos(t*PI),1.17+.757*sin(t*PI)])].map(([a,h])=>[a+x,h]);
     b.poly('glass',p,-.011,.012,2,1.14);
     for(let j=-2;j<=2;j++){
       const u=j*.196,top=1.17+.75*Math.sqrt(1-(u/.568)**2);
       b.cyl('iron',[x+u,(top+.124)/2,0],.011,top-.124,1,1.17,6);
     }
     for(const y of [.434,1.074])b.b('lead',[x,y,0],[1.146,.022,.037],.003);
     for(const s of S){
       const stars=[[x-.437,.79],[x-.219,1.023+i*.031],[x-.103,.902],[x+.089,1.403],[x+.237,1.25],[x+.384,1.477]];
       stars.forEach(([u,y],j)=>{
         const p=[u,y,s*.021];
         b.cyl(j%3?'ivory':'gold',p,j%3?.018:.034,.011,2,1.19,5);
         if(j&&j!==i+3)b.rod('gold',p,[...stars[j-1],s*.021],.005,.005,1.23,5);
       });
     }
   }else if(n===3){
     b.poly('chalk',[[-.71,-.142],[-.71,-.066],[.18,.116],[.18,-.142]],x-.745,x+.745,0,1.12);
     for(const s of S)b.b('marble',[x+s*.689,-.056,-.271],[.067,.173,.819],.007);
   }else{
     b.poly('stone',[[-.608,.017],[-.229,1.391],[-.167,2.222],[.14,2.222],[.13,0]],x-.749,x-.593,0,1.05);
     b.b('chalk',[x-.671,1.172,-.223],[.196,.083,.278],.007);
   }
 }
 b.anchor('datum',O,Z,'独立布光，室内 −Z');
}
export function curtain(b,w,h,d=0,k='claret',tear=false,drop=1){
 const cols=36;
 const p=(i,y,s)=>{
   const t=i/cols,r=tear?.035+.147*(.5+.5*sin(i*1.64))+(i===12||i===24?.19:0):.034*sin(t*PI*5);
   const z=d+.054*sin(t*TAU*7)+.019*cos(t*TAU*4+y*.711);
   return [w*(t-.5)*(1-.024*y),h-(1-y)*drop*(h-r),z+s*.008];
 };
 for(let i=1;i<=cols;i++)for(const s of S){
   for(const [a,e] of [[0,.071],[.071,.128],[.128,.781],[.781,.929],[.929,1]]){
     b.face(a===.071||a===.929?'hemp':s>0?k:'blue',[p(i-1,a,s),p(i,a,s),p(i,e,s),p(i-1,e,s)],(s>0?1.16:.78)+.17*sin(1.22*i));
   }
   if(s>0)b.face('nut',[p(i-1,0,-1),p(i-1,0,1),p(i,0,1),p(i,0,-1)],1.11);
 }
}
function windowCase(b,n){
 const frame=[[-.841,.125],[-.514,.701],[.514,.701],[.841,.125]];
 if(n===1){
   for(const [x,z] of frame){
     b.b('oak',[x,.731,z],[.077,1.386,.074],.006,1.25);
     for(const y of [.122,1.334])b.b('gold',[x,y,z],[.084,.096,.081],.003);
   }
   for(let i=0;i<3;i++){
     const p=t=>[frame[t][0],.714,frame[t][1]];
     const a=p(i),d=p(i+1);
     const m=lerp(a,d,.5),l=Math.hypot(a[0]-d[0],a[2]-d[2]);
     b.frame(m,[0,-Math.atan2(d[2]-a[2],d[0]-a[0]),0],q=>{
       q.b('glass',O,[l-.041,1.213,.024],.002,.95);
       for(const s of S)q.b('nut',[0,s*.63,0],[l,.091,.093],.004,1.41);
       if(i===1)q.b('lead',[0,0,0],[.022,1.217,.029],.002);
     });
   }
   b.poly('oak',frame,1.381,1.424,1,1.13);
 }else if(n===2){
   b.poly('nut',frame,.034,.111,1,1.24);
   for(const s of S)for(const z of [.169,.652]){
     b.b('iron',[s*(z>.3?.497:.784),.023,z],[.079,.046,.068],.006,1.26);
   }
   for(let j=0;j<2;j++){
     const y=.16+j*.466,z=.279+j*.043;
     b.b('pine',[0,y,z],[1.214,.047,j?.377:.276],.004,1.18);
     b.b('gold',[0,y+.008,z+(j?.188:.138)],[1.193,.012,.007],.002,1.07);
     for(const s of S)b.b('oak',[s*.54,(y+.086)/2,z],[.059,y-.061,.145],.004);
     b.anchor('shelf'+j,[0,y+.0235,z],Y,'商品独立');
   }
 }else if(n===3){
   b.layer('blind',[0,.09,-.074],(m,s)=>{const r=1-.91*clamp(s.open??0);m.scale.y=r;m.position.y=.09+1.264*(1-r)},q=>curtain(q,1.68,1.264,0,'blue'),{field:'open',travel:'自下向上收束，顶杆固定'});
   b.cyl('lead',[0,1.366,-.074],.026,1.853,0);
 }else for(const s of S){
   b.b('iron',[s*.519,.443,.746],[.054,.25,.019],.003,1.14);
   b.ring('gold',[s*.519,.418,.787],.057,.013,2,1.11,12,.017);
   b.cyl('gold',[s*.519,.473,.764],.019,.061,2,1.23);
 }
 b.anchor('sill',O,Z,'沿 WIN-05A 折角，内侧遮布独立');
}
function gate(b,n){
 if(n===1){
   arch(b,'stone',0,2.492,.864,1.031,.357,.32,15);
   arch(b,'chalk',0,2.492,1.056,1.041,.083,.085,15);
   for(const s of S){
     bricks(b,'slate',s*1.221,0,.879,.366,2.492,.356,8,.33);
     b.b('chalk',[s*1.214,2.422,.907],[.514,.14,.477],.011,1.07);
   }
   b.anchor('gate',O,Z,'配 DRS-03A v1，墙外拱圈 z≥0.704');
 }else if(n===2){
   for(const s of S){
     bricks(b,'slate',s*1.672,0,0,.449,5.114,1.477,13,.45);
     b.b('iron',[s*1.458,2.52,.639],[.042,5.032,.073],.003,1.34);
     b.b('stone',[s*1.675,5.213,0],[.566,.198,1.552],.013);
     for(let i=0;i<9;i++)b.cyl('lead',[s*1.556,.231+i*.565,.753],.044,.043,2,1.09,7);
   }
   b.b('slate',[0,5.235,0],[2.911,.291,.911],.009,1.29);
   b.anchor('slot',[0,5.034,0],Y,'栅闸竖向保留空间');
 }else if(n===3){
   const poly=[[-.691,0],[-.507,.572],[.513,.572],[.691,0]];
   for(const y of [.044,1.038])b.poly('stone',poly,y,y+.133,1,1.18);
   for(const [x,z] of poly)b.b('oak',[x,.623,z],[.066,.912,.069],.005,1.29);
   for(let i=0;i<3;i++){
     const p=(j,y)=>[poly[j][0],y,poly[j][1]];
     b.beam('glass',p(i,.609),p(i+1,.609),.027,.84,.002);
     for(let j=1;j<4;j++){
       const a=lerp(p(i,.61),p(i+1,.61),j/4);b.cyl('iron',a,.014,.891,1,1.26,6);
     }
   }
   for(const s of S)b.beam('stone',[s*.441,-.326,0],[s*.441,.071,.47],.108,.131,.004);
   b.anchor('overhang',O,[0,0,-1]);
 }else{
   const shield=[[-.374,.449],[.374,.449],[.333,-.082],[.203,-.298],[0,-.441],[-.213,-.304],[-.347,-.086]];
   b.poly('iron',shield,-.062,.061,2,1.29);
   b.poly('slate',shield.map(([x,y])=>[x*.83,y*.83]),.062,.078,2);
   b.wire('lead',[...shield,shield[0]].map(([x,y])=>[x,y,.063]),.021,1.16);
   for(const [x,y] of shield)b.cyl('gold',[x*.91,y*.91,.089],.022,.019,2,1.21,7);
   b.anchor('blank',[0,0,.078],Z,'保留空白徽面');
 }
}
function mill(b,n){
 const cy=.74,r=1.048;
 if(n===1){
   b.layer('paddles',[0,cy,0],(m,s)=>m.rotation.z=TAU*clamp(s.turn??0),a=>{
     for(const s of S){
       a.ring('oak',[0,0,s*.229],r-.111,.112,2,1.39,24,.074);
       a.ring('iron',[0,0,s*.229],r-.054,.026,2,1.14,24,.08);
     }
     for(let i=0;i<16;i++){
       const t=i*PI/8;
       a.frame(O,[0,0,t],q=>{
         q.b('pine',[0,r-.029,0],[.154,.052,.578],.006,1.21);
         if(i%2===0)for(const s of S){
           q.b('nut',[0,.508,s*.222],[.079,.861,.079],.006,1.53);
           q.cyl('gold',[0,r-.11,s*.271],.024,.036,2,1.09,7);
         }
       });
     }
     a.cyl('iron',O,.099,1.582,2,1.38,12);
     a.cyl('oak',O,.187,.554,2,1.34,12);
   },{field:'turn',travel:'轮心 y=0.74，绕 Z 转一周，渠水 y=−0.19'});
   hideable(b,'wetted',q=>{
     for(const s of S)q.wire('green',seq(12,t=>[.996*sin((t-.5)*.661),-.249+.041*(t-.5)**2,s*.274]),.013,1.39,6);
   },'wet');
   b.anchor('shaft',[0,cy,0],Z);
 }else if(n===2){
   b.layer('feed',O,(m,s)=>m.position.y=.562*clamp(s.open??0),q=>{
     for(let j=0;j<4;j++)q.b('oak',[0,-.302+.141*j,0],[.077,.138,.93],.005,1.28);
     for(const s of S)q.b('iron',[0,-.087,s*.37],[.101,.551,.063],.005);
     q.ring('gold',[0,.249,0],.069,.012,0);
   },{field:'open',travel:'导水板沿 Y 提升 0.562'});
   for(const s of S)b.b('nut',[0,.115,s*.498],[.162,1.14,.083],.007,1.36);
 }else if(n===3){
   b.layer('drive',[0,cy,0],(m,s)=>m.rotation.z=TAU*clamp(s.turn??0),a=>{
     gear(a,'oak',O,.496,18);a.cyl('iron',O,.127,.199,2,1.18);
   },{field:'turn',travel:'同轴 18 齿'});
   b.anchor('hub',[0,cy,0],Z);
 }else{
   for(const s of S){
     for(const x of S)b.beam('nut',[x*.44,-.455,s*.444],[0,cy,s*.444],.113,.103,.007,1.42);
     b.b('stone',[0,-.405,s*.444],[1.194,.1,.229],.008,1.17);
     b.ring('iron',[0,cy,s*.444],.13,.047,2,1.36,14,.169);
     b.anchor('bearing'+s,[0,cy,s*.444],Z);
   }
 }
 b.anchor('water',[0,-.19,0],Y,'城内石渠，床顶 −0.455');
}
export function street(b,id,n){({4:windowCase,24:gate,28:mill})[id](b,n)}
export {clerestory};

export function instrument(b,n){
 if(n===1){
   const p=(a,r)=>{
     const melt=max(0,sin(a-.963))**7;
     return [r*cos(a)+.091*melt,r*sin(a)-.114*melt,.074*melt];
   };
   for(let j=0;j<44;j++){
     const a=TAU*j/44,e=TAU*(j+1)/44;
     b.beam(j%4?'gold':'green',p(a,.711),p(e,.711),.044,.065,.003,1.14,Z);
     if(j>20&&j<24)continue;
     b.rod('lead',p(a,.71),p(a,j%4?.756:.794),.009,.006,1.17,5);
   }
   b.anchor('missing',p(PI,.748),Z,'缺损刻度不补全');
 }else if(n===2){
   b.layer('fork',O,(m,s)=>m.rotation.z=PI*(clamp(s.turn??.5)-.5),q=>{
     q.poly('gold',[[-.052,-.268],[.05,-.268],[.024,.276],[.093,.607],[.039,.553],[0,.362],[-.041,.494],[-.086,.537],[-.023,.251]],.078,.096,2,1.13);
     q.cyl('iron',[0,0,.104],.094,.09,2,1.31,10);
     q.ring('gold',[0,0,.158],.057,.019,2,1.21,12);
     q.anchor('split',[0,.451,.104],Z,'两端留缝');
   },{field:'turn',travel:'绕局部 Z 轴 ±90°'});
 }else if(n===3){
   b.ring('green',[.063,0,0],.506,.054,2,1.3,32,.051);
   for(let j=0;j<30;j++)b.frame([.063,0,0],[0,0,-j*TAU/30],q=>{
     q.b(j%5?'lead':'gold',[0,.482,.024],[.012,j%5?.057:.111,.014],.003,1.23);
     if(j%5===0)q.rod('gold',[0,.451,.026],[.034,.477,.026],.009,.003,1.23);
   });
   b.anchor('eccentric',[.063,0,0],Y);
 }else{
   b.layer('free-wheel',[0,0,-.084],(m,s)=>m.rotation.z=TAU*clamp(s.spin??0),a=>gear(a,'iron',O,.262,20),{field:'spin',travel:'空转一周，不联动指针'});
   b.cyl('gold',[0,0,-.018],.039,.226,2,1.09,10);
   b.b('nut',[0,-.483,-.165],[.168,.931,.119],.007,1.44);
   b.b('iron',[0,-.994,-.146],[.729,.114,.503],.013,1.24);
 }
 b.anchor('axis',O,Z,'星盘中心 y=1.147，展架倾角 −25°');
}
export function sprout(b,p,h,angle=0,k='straw'){
 b.frame(p,[0,angle,0],a=>{
   const z=[h*.21,h,.039*h];
   a.wire('hemp',[O,[-.011,h*.48,0],z],.006,1.19,5);
   for(const s of S)leaf(a,k,[0,h*.41,0],[s*h*.32,h*.677,h*.041],h*.087,1.11);
   for(let j=0;j<7;j++)a.rock(j%3?k:'ivory',add(z,[.037*cos(j*2.4),.032*sin(j*2.4),.015*cos(j)]),[.021,.017,.021],1.24,5);
 });
}
export function personal(b,n){
 if(n===1){
   b.b('nut',[0,.025,0],[.642,.05,.642],.009,1.22);
   for(let j=0;j<8;j++)for(let i=0;i<8;i++){
     b.b((i+j)%2?'oak':'ivory',[(i-3.5)*.072,.051,(j-3.5)*.072],[.071,.009,.071],.001,.81+.27*b.rand(i,j));
   }
   for(const s of S){
     b.b('gold',[s*.299,.049,0],[.009,.007,.602],.001);
     b.b('gold',[0,.049,s*.299],[.603,.007,.009],.001);
   }
   for(let i=0;i<8;i++)b.rod('pine',[.225,.056,.173+i*.012],[.24+.025*b.rand(2,i),.056,.192+i*.012],.002,.001,1.09,4);
   b.anchor('board',[0,.0555,0],Y);
 }else if(n===2){
   b.lathe('gold',O,[[0,0],[0,.093],[.014,.113],[.039,.107],[.044,.093],[.014,.09],[.014,0]],18,1,1.11);
   b.ring('lead',[0,.023,0],.084,.008,1,1.22,16,.009);
   b.cyl('nut',[0,.021,-.126],.019,.034,2);
   b.ring('gold',[0,.022,-.156],.034,.009,1);
   b.layer('lid',[.107,.041,0],(o,p)=>o.rotation.z=-clamp(p.open??.89)*2.57,q=>{
     q.cyl('gold',[-.106,.007,0],.105,.015,1,1.12,18);
     q.ring('green',[-.106,.017,0],.079,.009,1,1.23,16);
     q.ring('gold',[-.106,.022,0],.032,.008,1);
   },{field:'open',travel:'空壳绕 Z 负转 147.25°'});
   b.anchor('hollow',[0,.016,0],Y,'留空表芯');
 }else if(n===3){
   b.b('flax',[0,.013,0],[.369,.025,.503],.004,1.14);
   for(const s of S){
     b.b('nut',[s*.177,.05,0],[.024,.09,.52],.004,1.28);
     b.b('oak',[0,.05,s*.251],[.346,.09,.023],.003,1.07);
   }
   b.frame([-.039,.046,.156],[-half,0,0],q=>sprout(q,O,.289,0,'violet'));
   b.b('glass',[0,.091,0],[.332,.008,.479],.001);
   b.anchor('case',[0,.097,0],Y);
 }else{
   for(const s of S){
     b.b('claret',[0,.039+s*.027,0],[.284,.017,.393],.006);
     b.b('nut',[.096,.039+s*.027,0],[.068,.024,.397],.003,1.42);
   }
   b.cyl('nut',[-.133,.041,0],.039,.392,2,1.42,9);
   for(let i=0;i<11;i++)b.rod('hemp',[.069,.083,(i-5)*.03],[.083,.083,(i-5)*.03+.012],.002,.002,1.27,5);
   for(const z of S)b.ring('gold',[-.131,.04,z*.117],.04,.007,2,1.16,9,.013);
   b.anchor('pocket',[.14,.044,0],X);
 }
 b.anchor('table',O,D,'桌面底锚');
}
export function camp(b,n){
 if(n===1){
   for(const s of S){
     const x=s*1.087;
     b.cyl('pine',[x,.923,.64],.056,1.846,1,1.11,8);
     b.beam('oak',[x,.087,-.921],[x,1.826,.731],.085,.119,.007,1.32);
     b.beam('nut',[x,.781,.627],[x,1.29,.202],.062,.064,.004,1.23);
     b.wire('hemp',[[x,1.764,.664],[s*1.454,.068,.96]],.016,1.26,6);
     b.cyl('iron',[s*1.454,.071,.961],.024,.142);
   }
   for(let i=0;i<4;i++)b.cyl('oak',[0,.13+i*.568,-.853+i*.525],.046,2.384,0,1.29,8);
   b.beam('blue',[0,.087,-1.064],[0,1.961,.812],2.47,.071,.004,1.24);
   for(const s of S)b.beam('hemp',[s*1.206,.131,-1.062],[s*1.206,2.004,.815],.048,.057,.003,1.17);
   hideable(b,'snow',a=>{
     for(let j=0;j<12;j++){
       const x=(j-5.5)*.196;
       a.beam('snow',[x,.133,-1.093],[x,2.011,.79],[.19,.208,.176][j%3],.063,.013,1.03);
       a.rock('snow',[x,.039,-1.07],[.142,.122,.158],1.12,7);
     }
   },'snow');
   b.anchor('mouth',[0,0,.652],Z,'棚口净区，向后檐降低');
 }else if(n===2){
   for(const s of S){
     const x=s*.375;
     b.poly('nut',[[-.998,.001],[.761,.001],[.986,.112],[1.092,.329],[1.023,.345],[.927,.165],[.746,.074],[-.998,.074]],x-.043,x+.043,0,1.34);
     b.b('iron',[x,.004,-.108],[.069,.008,1.74],.002,1.24);
     for(const z of [-.834,-.164,.698])b.b('oak',[x,.171,z],[.071,.211,.069],.006);
     b.anchor('runner'+s,[x,0,0],D,'有效滑面 −0.978…0.761');
   }
   for(let i=0;i<8;i++)b.b(i%2?'pine':'oak',[0,.282,(i-3.5)*.216-.091],[.914,.055,.206],.004,1.24);
   b.wire('hemp',[[-.381,.336,1.061],[-.007,.142,1.531],[.381,.339,1.061]],.015,1.21);
   b.anchor('load',[0,.309,0],Y);
   hideable(b,'snow',p=>{for(let j=0;j<6;j++)p.rock('snow',[.355,.313,-.78+j*.105],[.076,.023,.071],1.07,5)},'snow');
 }else if(n===3){
   for(const s of S){
     b.b('nut',[s*.448,.097,0],[.097,.194,.449],.007,1.31);
     b.b('oak',[0,.239,s*.142],[1.046,.098,.102],.005,1.25);
   }
   for(let j=0;j<4;j++)for(const s of S){
     const x=(j-1.5)*.232;
     b.rod('pine',[x,.263,s*.142],[x+.036,.675,s*.161],.039,.029,1.17,8);
     b.rock('oak',[x+.049,.691,s*.165],[.081,.046,.059],1.24);
   }
   b.anchor('dry',[0,.697,0],Y,'仅晾靴，不含装备');
 }else{
   b.cyl('slate',[0,.032,0],.241,.063,1,1.23,9);
   for(const x of S)for(const z of S)b.cyl('iron',[x*.136,.315,z*.128],.016,.558,1,1.26,7);
   for(const x of S)b.b('glass',[x*.135,.302,0],[.012,.463,.243],.002);
   b.b('glass',[0,.31,-.133],[.261,.463,.013],.002);
   b.cyl('iron',[0,.668,0],.301,.189,1,1.26,8,.073);
   b.ring('gold',[0,.829,0],.088,.021,2);
   hideable(b,'snow',a=>a.cyl('snow',[0,.693,0],.307,.181,1,1.13,8,.077),'snow');
   b.anchor('light',[0,.064,0],Y,'正面敞口，另装风灯');
 }
}
