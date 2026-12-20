import {S,O,D,X,Y,Z,PI,TAU,half,sin,cos,max,min,abs,seq,loop,add,mul,put,group,arch,clamp} from './work.mjs';
function gable(b,x,z,w,h,d,roof='slate',wall='stone',y=0){
 b.b(wall,[x,y+h/2,z],[w,h,d],.009,1.06);
 b.poly(roof,[[z-d*.561,y+h-.017],[z,y+h+d*.769],[z+d*.561,y+h-.017]],x-w*.532,x+w*.532,0,1.26);
 for(const s of S)b.b('nut',[x,y+h-.065,z+s*d*.507],[w,.098,.053],.002,1.26);
}
function belfry(b,x,z,h,w,tone=1){
 const a=h-w*1.06;
 b.b('stone',[x,a*.5,z],[w,a,w],.01,tone);
 for(const s of S){
   b.b('chalk',[x+s*w*.409,a+.368*w,z],[w*.164,w*.736,w],.01,tone);
   for(const t of S)b.b('stone',[x+s*w*.458,a*.5,z+t*w*.458],[w*.17,a,w*.17],.005,tone*1.17);
 }
 arch(b,'chalk',x,a+.705*w,z,.329*w,.157*w,w,7);
 b.cyl('slate',[x,h+.63*w,z],w*.876,w*1.38,1,1.11*tone,4,.033);
 b.cyl('gold',[x,h+1.464*w,z],.024,w*.58,1,1.23*tone,6);
}
function abbey(b,n){
 if(n===1){belfry(b,-.81,.273,3.856,.897);belfry(b,.899,-.471,4.411,.921,1.21);gable(b,0,-.063,1.709,1.653,.889)}
 if(n===2){
   gable(b,0,0,5.142,2.131,1.268);
   b.frame([.953,0,0],[0,half,0],q=>gable(q,0,0,3.125,2.298,1.02));
   for(let i=-3;i<=3;i++)b.b('slate',[i*.654,1.576,.644],[.189,.806,.026],.004);
 }
 if(n===3)for(let i=0;i<5;i++){
   const x=(i-2)*.789;
   b.b('stone',[x,.643,.521],[.239,1.286,.412],.011,1.26);
   b.beam('chalk',[x,1.243,.544],[x,2.613,-.522],.199,.221,.004,1.11);
   b.b('slate',[x,1.315,-.564],[.264,2.63,.275],.006,1.23);
   b.cyl('slate',[x,1.548,.521],.248,.579,1,1.34,4,.021);
 }
 if(n===4){
   belfry(b,0,0,2.87,1.094);
   b.lathe('gold',[0,2.067,0],[[-.219,.246],[-.114,.179],[.104,.128],[.146,.043],[.31,.029]],8,1,1.14);
   for(const s of S)b.b('slate',[s*.736,.603,0],[.367,1.206,1.13],.01);
 }
}
function stack(b,p,h,r,k='brick',ruin=false){
 const neck=r*(ruin?.462:.664);
 b.lathe(k,p,[[0,r*1.014],[h*.216,r],[h*.523,r*.881],[h,neck],[h,neck*.688],[h*.752,neck*.714]],10,1,1.13);
 for(let j=0;j<2;j++)b.ring('iron',add(p,[0,h*(.68+.226*j),0]),r*(ruin?.61-j*.069:.837-j*.105),.04,1,1.27,10,.087);
 if(ruin)for(let i=0;i<5;i++)b.rock(k,add(p,[neck*cos(i*.576),h,neck*sin(i*.576)]),[.137,.166+.102*b.rand(i,23),.119],1.07,5);
 b.anchor('vent-'+p[0],[p[0],p[1]+h,p[2]],Y,'只提供烟口');
}
function kiln(b,n){
 if(n<3){
   for(let j=0;j<3;j++){
     const x=(j-1)*1.47,z=.451*cos(j*2.4),h=(n===1?2.941:1.724)-.65*b.rand(j,8);
     if(n===1)stack(b,[x,0,z],h,.453,'loam');
     else{
       b.lathe('chalk',[x,0,z],[[0,.653],[.664,.634],[1.036,.524],[h,.384],[h,.273],[.988,.352]],9,1,1.06);
       for(let i=0;i<4;i++)b.rock('brick',[x+.356*sin(i*.767),h,z+.328*cos(i*.767)],[.13,.182,.116],1.13,5);
     }
     arch(b,'brick',x,.326,z+.503,.263,.114,.528,7);
     for(const s of S)b.b('brick',[x+s*.311,.164,z+.512],[.116,.328,.49],.004);
   }
 }else if(n===3){
   for(let j=0;j<13;j++){
     const t=-.651+j*.339;
     b.rock(j%2?'loam':'chalk',[2.1*cos(t),.118+.184*sin(t*3),1.317*sin(t)],[.542,.611,.478],1.19,6);
   }
 }else for(let i=0;i<8;i++)b.rock(i%2?'chalk':'marble',[(i-3.5)*.693,.093,.641*sin(i*2.4)],[1.049,.251+.581*b.rand(i,49),.912],1.17,7);
}
function furnace(b,n){
 if(n===1)for(let i=-1;i<=1;i++){
   const x=i*1.453,z=.189*sin(i*3.129);
   stack(b,[x,0,z],2.032+.631*b.rand(i,42),.641,'slate');
   for(let s of S)b.beam('iron',[x+s*.699,0,z+.144],[x+s*.31,1.981,z+.144],.074,.083,.004);
 }
 if(n===2)for(let i=0;i<2;i++){
   const y=1.271+i*.87,z=.451-i*.972;
   b.b('nut',[0,y,z],[4.48,.129,.582],.005,1.32);
   for(const s of S){
     b.b('iron',[s*2.119,y*.5,z],[.131,y,.221],.006,1.37);
     b.b('iron',[0,y+.364,z+s*.269],[4.438,.049,.053],.004,1.21);
     for(let j=0;j<9;j++)b.beam('iron',[-2.201+j*.487,y+.068,z+s*.269],[-1.719+j*.487,y+.358,z+s*.269],.029,.038,0,1.31);
   }
 }
 if(n===3){
   stack(b,[0,0,0],4.017,.531,'brick',true);
   stack(b,[.993,0,-.223],2.236,.399,'slate',true);
   b.wire('iron',[[-.391,.458,0],[-.928,.787,.036],[-.912,2.013,.054],[-.369,2.321,0]],.117,1.34);
 }
 if(n===4)for(let j=0;j<11;j++){
   const x=(j-5)*.615,a=.611+1.027*b.rand(j,12);
   b.rock('slate',[x,a*.211,.654*sin(j*2.4)],[.996,a,.732],.96+.23*b.rand(j,81),6);
   if(j%2)b.rod('rust',[x,.084,.451],[x+.519,a*.984,.611],.208,.083,1.12,5);
 }
}
function basalt(b,n){
 const N=n===4?3:n===3?10:8;
 for(let j=0;j<N;j++){
   const gap=n===3?(j<5?-.741:.741):0,x=(j-(N-1)/2)*(n===4?.269:.493)+gap;
   const h=n===4?3.32-.068*j:1.41+.36*j+(n===2?-j*.25:0)+1.334*b.rand(j,16);
   const z=(n===2?-.124:.311)*j+.231*sin(j*2.4),r=.314+.091*b.rand(j,6);
   b.frame([x,0,z],[.031,.329*j,(n===2?.167:-.091)*b.rand(j,4)],q=>{
     q.cyl('slate',[0,h*.5,0],r*1.16,h,1,1.14,6,r*.961);
     q.cyl('stone',[0,h,0],r*.99,.227,1,1.1,6,r*.879);
     if(j%2)q.b('stone',[.141,h*.332,.295],[.18,h*.648,.16],.008);
   });
 }
}
function city(b,n){
 if(n===1)for(let i=0;i<7;i++){
   const x=(i-3)*.791,h=1.047+.831*b.rand(i,22),z=.229*sin(i*2.3);
   gable(b,x,z,.756,h,.814,i%3?'slate':'brick',i%2?'stone':'loam');
   b.b('brick',[x+.18,h+.411,z-.208],[.161,.911,.184],.005,1.16);
   b.b('nut',[x,h*.625,z+.411],[.669,.044,.051],.003);
 }
 if(n===2){
   for(const x of [-2,0,2])b.b('stone',[x,.484,0],[.386,1.116,.759],.013,1.19);
   for(const x of S)arch(b,'stone',x,.746,0,.802,.196,.761,11);
   b.b('slate',[0,1.789,0],[4.391,.18,.894],.009,1.18);
 }
 if(n===3)for(let j=-2;j<=2;j++){
   const h=2.14+1.455*b.rand(j,65),z=.466*sin(j*2.4),x=.719*j;
   b.rod('nut',[x,-.16,z],[x,h,z],.058,.029,1.39,7);
   b.b('oak',[x,h*.717,z],[.895,.053,.056],.004,1.26);
   for(const s of S)b.wire('hemp',[[x+s*.537,.131,z+.274],[x,h*.809,z]],.012,1.06,4);
 }
 if(n===4)for(const x of S){
   for(const s of S)for(const z of S)b.b('nut',[x*1.047+s*.796,.561,z*.44],[.088,1.422,.098],.004,1.29);
   gable(b,x*1.047,0,1.94,.11,1.147,'oak','nut',1.218);
   b.b('oak',[x*1.047,.013,0],[2.092,.141,1.238],.004,1.12);
 }
 b.anchor('water',[0,-.19,0],Y,'远岸接石渠水线');
}
function anomaly(b,n){
 if(n===1){
   b.frame([0,1.639,0],[-.681,.492,.31],a=>{
     arch(a,'slate',0,0,0,1.67,.436,.42,21,PI*1.773,.434);
     for(let j=0;j<7;j++)a.frame(O,[0,0,j*.798+.487],q=>q.b('stone',[1.954,0,0],[.456,.144,.544],.011,1.27));
   });
 }else if(n===2){
   for(const s of S){
     b.poly('slate',[[s*.071,0],[s*1.431,0],[s*1.233,4.613],[s*.169,5.293]],-.312,.276,2,1.28);
     b.b('stone',[s*1.343,2.375,.177],[.262,4.751,.526],.01);
   }
   b.b('seam',[0,2.611,-.341],[.51,5.222,.087],.002);
 }else if(n===3)for(let j=0;j<9;j++){
   const x=(j-4)*.479,y=.782+.279*j+.59*sin(j*2.3),z=.552*cos(j*2.4);
   b.beam('stone',[x,y,z],[x+.87,y+.419*cos(j),z+.478],.214,.259,.004,1.21);
   if(j%2)b.rock('slate',[x,y+.312,z],[.148,.286,.184],1.23,5);
 }else for(let j=0;j<4;j++){
   const x=(j-1.5)*.788,h=1.64+1.462*b.rand(j,9);
   b.cyl('stone',[x,-h*.5,.434*sin(j)],.269,h,1,1.09,7,.451);
   b.cyl('slate',[x,-h-.529,.434*sin(j)],.018,1.161,1,1.28,7,.382);
 }
}
function alpine(b,n){
 const count=n===3?9:6;
 for(let i=0;i<count;i++){
   const gap=n===4?(i<3?-.574:.574):0,x=(i-(count-1)/2)*(n===3?.396:.759)+gap;
   const z=.421*cos(i*2.4);
   if(n===3){
     const h=.651+1.374*b.rand(i,21);
     b.rock('snow',[x,.093,z],[.529,.312,.48],1.19,6);
     b.rod('ice',[x,0,z],[x-.053,-h,z],.311,.016,1.27,6);
   }else{
     const h=(n===2?.908:1.419)+(n===4?abs(i-2.5)*.661:1.54*b.rand(i,31));
     const p=[x+.437,h,z];
     for(let j=0;j<7;j++){
       const f=t=>[x+cos(t)*1.008,-.241,z+sin(t)*.791],a=f(TAU*j/7),d=f(TAU*(j+1)/7);
       const u=n===2?.14:.592+.204*b.rand(j,i),aa=add(a,mul([p[0]-a[0],p[1]-a[1],p[2]-a[2]],u)),dd=add(d,mul([p[0]-d[0],p[1]-d[1],p[2]-d[2]],u));
       b.face(j%2?'slate':'stone',[a,d,dd,aa],1.14);b.face(j%3?'snow':'pack',[aa,dd,p],.93+.2*b.rand(i,j));
     }
   }
 }
}
function hollow(b,n){
 for(let i=0;i<9;i++){
   const x=(i-4)*.567+(n===4?(i<4?-.438:.438):0),r=.372+.274*b.rand(i,44),z=sin(i*2.4)*.64;
   if(n===1)b.rod('chalk',[x,0,z],[x+.106,-.814-2.371*b.rand(i,13),z],r,.032,1.13,6);
   if(n===2){
     b.rock('slate',[x,.302,z],[r,1.273,r*.84],1.18,6);
     b.rock('green',[x,-.181,z+.286],[r,.103,.196],.86,5);
   }
   if(n===3)b.rod('stone',[x,0,z],[x-.217,.561+2.728*b.rand(i,2),z],r,.14,1.17,6);
   if(n===4)for(let j=0;j<3;j++)b.rock(j%2?'stone':'slate',[x,-.52*j-(i<4?.441:0),z],[.656,.365,.642],1.08,6);
 }
}
const types={2:abbey,4:kiln,5:furnace,6:basalt,7:city,8:anomaly,9:alpine,11:hollow};
export function distant(b,id,n){
 types[id](b,n);
 b.anchor('horizon',O,Y,'远景，无遮蔽授权与通行意义');
 b.g.userData.background=true;
}
// 远景三层是不同地点的真体量。跟随相机只移动水平视差，亮度保持由场景雾和灯控制。
export function panorama(take,id,{seed=9359,spacing=3.695}={}){
 const root=group('far-'+id),layers=[];
 for(const [i,[parts,parallax]] of [[[1],.28],[[2,4],.54],[[3],.82]].entries()){
   const layer=put(root,group('distance-'+(i+1)),[0,0,-i*spacing]);layers.push(layer);
   layer.userData.parallax=parallax;
   for(const [j,n] of parts.entries()){
     const obj=take('FAR_'+String(id).padStart(2,'0')+'_'+n,{seed:seed+n*5});
     const x=parts.length>1?(j-.5)*6.28:(i?-.913:.875);
     const hanging=id===8&&n===4||id===9&&n===3||id===11&&n===1;
     put(layer,obj,[x,hanging?4.14:i*.161,0],(j-.5)*.311);
   }
 }
 root.follow=(dx,dz=0)=>{layers.forEach((m,i)=>{m.position.x=dx*m.userData.parallax;m.position.z=-i*spacing+dz*m.userData.parallax});return root};
 return root;
}
