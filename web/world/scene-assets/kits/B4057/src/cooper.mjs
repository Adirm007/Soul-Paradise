import {PI,TAU,both,sin,cos,radial,range} from './shop.mjs';
const O=[0,0,0];
// OBJ-08 v1，半径取顶点，16 片桶板标签中心位于 2πi/16。边缝与原桶一致。
export const curve=y=>.399-.061*((y-.495)/.496)**2;
export const levels=[0,.034,.193,.358,.497,.67,.824,.943,.978];
function stave(b,i){
 const a=TAU*i/16;
 const edge=(y,s,t=0)=>radial(a+s*.976*PI/16,curve(y)-t,y);
 const shade=.81+.42*Math.abs(sin(i*5.41));
 for(let j=1;j<levels.length;j++){
   const u=levels[j-1],v=levels[j];
   for(const s of both){
     const d=s===1?0:.05;
     b.face('grain',[edge(u,-1,d),edge(u,1,d),edge(v,1,d),edge(v,-1,d)],radial(a,s),s>0?shade:shade*.85,
       [[.081+u*.37,.26],[.081+u*.37,.416],[.081+v*.37,.416],[.081+v*.37,.26]]);
     b.face('nut',[edge(u,s),edge(v,s),edge(v,s,.05),edge(u,s,.05)],radial(a+s*PI/2),.91);
   }
 }
 for(const s of both){
   const y=s===1?.978:0;
   b.face('end',[edge(y,-1),edge(y,1),edge(y,1,.05),edge(y,-1,.05)],[0,s,0],1.21);
 }
}
function hoop(b,y,rad,w,material='iron'){
 const a=rad-.015,c=rad+.005,d=w/2;
 b.lathe(material,[0,y,0],[[-d,a],[-d,c],[-d+.005,c+.003],[d-.005,c+.003],[d,c],[d,a],[-d,a]],16,1.28,{phase:PI/16,caps:false});
 b.B('lead',0,y,rad*cos(PI/16)+.011,.114,w-.007,.012,1.32);
 for(const s of both)b.stud([.035*s,y,rad*cos(PI/16)+.023],.011);
}
function disk(b,y=0){
 const r=.292;
 for(let j=0;j<5;j++){
   const z1=-r+.0016+j*r*.4,z2=z1+r*.4-.0032;
   const profile=[];
   for(const s of both)for(let i=0;i<=6;i++){
     const z=z1+(z2-z1)*(s===1?i/6:1-i/6);
     profile.push([s*Math.sqrt(r*r-z*z),z]);
   }
   b.shape('grain',profile,1,y,y+.026,.002,.93+.097*(j%3));
 }
}
export const cooper=[
 // 10
 b=>{
   b.stand(1.049,1.038,.311);
   hoop(b,.384,.371,.124);
   for(const s of both)for(const q of both){
     b.B('nut',s*.365,.421,q*.303,.071,.227,.083);
     b.D('bronze',[s*.368,.512,q*.303],[s*.245,.412,q*.228],.034,.064,1.37);
   }
   b.work(0,.311,0,'底板定位，装配圈内收半径 0.356。');
 },
 b=>{
   b.stand(1.35,.69,.48);
   for(const s of both){
     b.frame([s*.02,.597,.25*s],[0,0,-PI/2],()=>{
       b.T('grain',range(9,j=>[0,j*.124-.496,curve(.122*j)-.334]),.069,1.38,7);
     });
     b.B('iron',s*.51,.753,0,.066,.562,.644,1.33);
     b.axle(.508*s,.925,0,.046,.734,2,'bronze');
   }
   b.vessel([0,.48,0],.232,.134,'bronze',.016);
   b.move('form',[0,.939,0],{y:-.183},g=>{
     g.D('grain',[-.457,0,0],[.456,0,0],.189,.349,1.36);
     g.C('nut',0,-.06,0,.089,.363,2);
   });
   b.work(0,.714,0,'两道弯模夹持蒸软桶板，中央压梁下降。');
 },
 b=>{
   b.C('nut',0,.128,0,.45,.256,1,1.31,16);b.C('iron',0,.292,0,.251,.081);
   b.move('turn',[0,.34,0],{ry:TAU},g=>{
     g.C('grain',0,.052,0,.455,.104,1,1.06,16);
     hoop(g,.071,.464,.061);
     for(let i=0;i<4;i++)g.frame(O,[0,i*PI/2,0],()=>g.B('iron',0,.14,.414,.101,.071,.071,1.44));
   });
   b.work(0,.444,0,'原成桶底心落到盘心，回转半径含桶塞。');
 },
 b=>{
   b.stand(1.397,.987,.53);
   hoop(b,.592,.425,.086);
   for(const s of both){
     b.B('iron',s*.494,.651,.318,.102,.238,.136,1.33);
     b.D('nut',[s*.472,.685,.315],[s*.297,.67,.283],.067);
   }
   b.move('screw',[0,.698,.396],{rx:TAU*3},g=>{
     g.axle(0,0,0,.034,1.416,0,'iron');g.spiral(O,.04,1.086,18,'bronze',.009,0);
     g.axle(.645,0,0,.018,.319,1);
   });
   b.work(0,.547,0,'前轴调紧，环内留空。');
 },
 // 11
 b=>{
   b.handle([-.083,.087,0],.607,.037);
   b.B('iron',.196,.086,0,.139,.171,.173,1.41,.016);
   b.C('lead',.196,.088,.104,.078,.061,2,1.34,8);
   b.D('iron',[.196,.087,-.062],[.196,.056,-.239],.084,.093,1.26);
   b.grip(-.253,.087,0,'平头敲箍，尖头起钉。');
 },
 b=>{
   b.T('lead',range(15,i=>[(i-7)*.036,.042,.158*cos((i-7)*.178)]),.036,1.6);
   for(const s of both)b.axle(.341*s,.058,.038,.048,.236);
   b.T('iron',range(15,i=>[(i-7)*.035,.047,.158*cos((i-7)*.178)+.041]),.013,1.4);
   b.grip(.375,.055,.037,'双柄拉刨，腹刃随弧面。');
 },
 b=>{
   b.R('nut',O,.268,.268,.028);
   b.B('grain',0,.034,0,.624,.062,.089);
   b.C('bronze',0,.073,0,.043,.144);
   b.B('lead',.233,-.024,0,.031,.143,.041,1.63);
   b.grip(0,.139,0,'中钮旋转定槽。');
 },
 b=>{
   for(const s of both){
     const arm=g=>g.T('iron',[[-.293,0,.128*s],[-.143,0,.091*s],[0,0,0],[.102,0,-.093*s],[.148,0,-.019*s]],.023,1.54);
     if(s===1)b.frame([0,.032,0],O,()=>arm(b));
     else b.move('tong',[0,.083,0],{ry:.112},arm);
   }
   b.C('bronze',0,.054,0,.039,.108);b.grip(-.241,.06,.11,'两钩夹箍边，铆轴限位。');
 },
 // 12
 b=>{stave(b,0);b.S('datum',O)},
 b=>{disk(b);b.S('datum',[0,0,0])},
 b=>{hoop(b,.033,curve(.285)+.014,.061);b.S('datum',[0,.033,0])},
 b=>{
   for(let i=2;i<=12;i++)stave(b,i);
   disk(b,.033);hoop(b,.07,curve(.07)+.014,.072);
   b.S('datum',O);b.root.userData.use='已立 11 片，前开口保留五片余量。';
 }
];
