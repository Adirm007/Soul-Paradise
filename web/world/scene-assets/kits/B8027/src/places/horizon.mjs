// 雾区只交远中近三层静物，挂点不含灯芯或激活结果。
import {T,Kit,X,Y,Z,NX,NY,NZ,O,S,TAU,mul,steps,socket,polar,add,sub,at,circle,rect,unit,cross,dye,tone as c,ring,vessel,pebble,conduit,openBin} from '../jobs/detail.mjs';
const {cos,sin,PI}=Math;
function drift(k,n,p){
 const pale=[1.48,1.66,1.83];
 if(n===1){
   const path=[[-.732,.132,-.094],[-.483,.142,-.018],[.011,.101,.032],[.402,.114,.062],[.761,.069,-.027]];
   k.sweep('bark',path.map((o,i)=>[...o,[.089,.122,.11,.076,.064][i]]),circle(0,0,1,9),pale,Y,{tip:'end'});
   for(const s of S){
     const o=path[s<0?1:3];
     k.sweep('bark',[o,add(o,[.138*s,.07,.171*s]),add(o,[.198*s,.151,.203*s])].map((v,j)=>[...v,.054-.018*j]),circle(0,0,1,7),pale,Y,{tip:'end'});
   }
   for(let j=0;j<5;j++){
     const o=path.at(-1),b=add(o,[.005,.019*cos(j*1.253),.036*sin(j*1.253)]);
     k.rod('oak',b,add(b,[k.random(.045,.19),.012,.018]),.014,pale,6,.004);
   }
   for(let i=0;i<11;i++)pebble(k,'slip',[-.28+.029*i,.174,.121],.029,.033,.026,c.salt,6);
 }else if(n===2){
   vessel(k,'glass',O,[[0,0,.6],[.132,0,.62],[.157,.059,.89],[.136,.272,1.03],[.072,.361,.78],[.058,.441,.96],[.078,.453,1.13],[.058,.493,1.14],[.046,.452,.89],[.054,.369,.71],[.118,.26,.61],[.123,.066,.59],[0,.047,.54]],c.sea,14);
   ring(k,'slip',[0,.448,0],.079,.034,.018,c.blue,14);
   for(let i=0;i<4;i++){
     const pts=steps(15,j=>polar(i*1.57+.248*j,.158-.008*Math.max(0,j-9),.043+j*.019));
     k.sweep('pulp',pts,rect(-.004,-.021,.008,.042,.002),i%2?dye('607844'):dye('8a974a'),Y);
     const a=pts[0];k.pipe('pulp',[a,add(a,[.074,.038,.05]),add(a,[.146,-.03,.112])],[.016,.014,.006],Y,5,dye('677c3d'));
   }
 }else if(n===3){
   k.map(([x,y,z])=>[y-.102,z+.079,-x],()=>vessel(k,'pulp',O,[[0,0,.62],[.064,0,.79],[.073,.034,.93],[.076,.174,1.1],[.082,.194,.89],[.074,.212,1.14],[0,.212,.92]],c.sand,11));
   for(let i=0;i<9;i++){
     const p=[k.random(-.083,.074),.151,k.random(-.026,.032)];pebble(k,'biscuit',p,.018,.007,.011,c.earth,5);
   }
   k.loop('weave',[.047,.077,0],.078,.078,.006,c.linen,12,X);
 }else{
   // 无盖、无锁扣，敞开的断板和露钉不能呈现为可搜刮箱。
   for(let j=0;j<4;j++)k.block('oak',-.073+j*.032,.043,j*.146-.218,.918-.047*j,.081,.141,.007,pale);
   for(const x of S)for(const z of S)k.block('iron',x*.386,.153,z*.236,.067,.299,.079,.005,.71);
   for(let i=0;i<3;i++){
     k.block('oak',0,.135+i*.094,-.261,.862,.092,.059,.004,pale);
     k.block('oak',-.413,.136+i*.094,0,.058,.091,.542,.006,pale);
   }
   for(let i=0;i<2;i++)k.cut('oak',[[-.42,.082+i*.106],[.244-i*.152,.082+i*.106],[.092-i*.17,.125+i*.106],[.183-i*.146,.182+i*.106],[-.42,.182+i*.106]],.218,.279,pale);
   k.bar('oak',[.386,.104,-.183],[.527,.031,.413],.108,.069,.006,pale);
   for(let j=0;j<6;j++)pebble(k,'reef',[.268+j*.037,.011,.031+j*.024],.059,.043,.046,1,6);
   for(let j=0;j<5;j++)k.bolt(-.41,.139+j*.038,.278,.012,Z,'iron');
 }
 p.push(socket('rest',O,NY,'海蚀残片支承面'));
}
function caldera(k,m,rad,high,width,arc=TAU,n=38,broken=false){
 const sections=steps(n+1,j=>{
   const t=j/n,a=t*arc,drift=.13*sin(3*a)+.097*cos(8*a);
   const h=high*(.93+.26*cos(a*3)+.08*sin(a*13))*(broken?.24+.79*sin(t*PI)**.55:1);
   const edge=rad+drift;
   return [[edge-width*.53,0],[edge-width*.36,h*.72],[edge-width*.196,h],[edge+width*.26,h*.74],[edge+width*.54,0]].map(([r,y])=>polar(a,r,y));
 });
 const shades=[.54,.79,1.26,.83,.66];
 for(let i=0;i<n;i++)for(let j=0;j<5;j++){
   const a=sections[i],b=sections[i+1],t=(j+1)%5;
   k.face(m,[a[j],a[t],b[t],b[j]],[[i*.18,0],[i*.18,.21],[(i+1)*.18,.21],[(i+1)*.18,0]],shades[j]);
 }
 if(broken)for(const [i,out] of [[0,NX],[n,[cos(arc),0,-sin(arc)]]]){
   const a=sections[i];k.face(m,a,[[0,0],[.17,.72],[.33,1],[.76,.74],[1,0]],.69,out);
 }
}
function sea(k,n,p,far){
 if(n===1){
   const outer=[[-1.37,0],[-1.069,.78],[-1.283,1.61],[-.864,2.66],[-.747,3.581],[-.317,3.132],[.107,3.316],[.321,2.646],[.661,1.724],[.463,1.113],[.818,0]];
   const hole=steps(16,i=>[-.309+.536*cos(i*TAU/16),1.383+.809*sin(i*TAU/16)]);
   k.cut('reef',outer,-.536,.526,.79,2,[hole]);
   for(const s of S)for(const [x,y] of [[-.912,.647],[-.778,2.736],[.307,.285]])pebble(k,'reef',[x,y,.491*s],.321,.413,.133,1.11,7);
 }else if(n===2){
   caldera(k,'reef',2.387,.588,.841);
   for(let j=0;j<(far?9:24);j++){
     const o=polar(j*2.39,k.random(2.66,2.992),0);
     pebble(k,'reef',o,.332,k.random(.158,.434),.294,.91,6);
   }
 }else if(n===3){
   for(let j=0;j<7;j++){
     const x=j*.743-2.23,h=.78+.714*sin(j*.827)**2;
     for(let i=0;i<5;i++)k.slab('reef',x,i*h/5,.079*sin(j*1.769),.793-.028*i,h/5+.02,.85+.086*cos(j+i),.032,.63+i*.157,.123);
   }
 }else{
   pebble(k,'reef',O,.968,.748,.898,.72,11);
   vessel(k,'calc',[0,.493,0],[[.631,0,.75],[.491,.392,.85],[.291,2.032,1.17],[.436,2.178,1.02],[.437,2.273,.73],[.273,2.294,1.1],[0,2.294,.84]],1,10);
   for(let j=0;j<6;j++){
     const o=polar(j*TAU/6,.276,2.738);
     k.rod('iron',o,add(o,[0,.573,0]),.029);
   }
   k.rod('shale',[0,3.273,0],[0,3.549,0],.429,1.13,8,.054);
   k.loop('iron',[0,2.989,0],.287,.287,.013,.91,12,Y);
   p.push(socket('empty',[0,3.04,0],Y,'空灯室，无光源'));
 }
}
function ash(k,n,p,far){
 if(n<=2){
   caldera(k,'lava',n===1?2.92:2.41,n===1?1.15:1.816,n===1?1.284:1.117,n===1?TAU:TAU*.784,far?23:47,n===2);
   p.push(socket('vent',O,Y,'火口中心'));
 }else if(n===3){
   for(let j=0;j<6;j++){
     const o=polar(j*2.39,.641+.176*j,0),h=.668+.51*(1+sin(j*2.42));
     vessel(k,'lava',o,[[.539,0,.7],[.321,h*.73,.89],[.233,h,1.25],[.137,h,.72],[.073,h*.28,.48],[.17,0,.61],[.539,0,.71]],1,8);
     p.push(socket('vent'+j,add(o,[0,h,0]),Y,'烟孔'));
   }
 }else{
   for(let j=0;j<11;j++){
     const h=1.143+2.6*sin(j*.421)**2,x=j*.391-2;
     pebble(k,'lava',[x,0,.32*sin(j*1.713)],.362,h,.31,.64+j%3*.21,5,.151,[[0,1],[.49,.712],[.91,.23],[1,.071]]);
     if(j%3===1)p.push(socket('vent'+j,[x+.1*h,.52*h,0],Y,'背风缺口'));
   }
 }
}
export function horizon(name,group,id,n,opt){
 const k=new Kit(1979+id*47+n*191+opt.variant*59),p=[];
 const far=group==='FAR';
 if(!far)drift(k,n,p);else if(id===10)sea(k,n,p,opt.far);else ash(k,n,p,opt.far);
 const root=k.finish(name,p,{blocks:false,interactive:false,light:false,collision:far?'distant':'detail',parallax:far?[.19,.32,.54]:null});
 // 附着物最低点接实面，漂木和破箱不以地图格中心重算受力边。
 if(!far){
   const dy=-new T.Box3().setFromObject(root,true).min.y;
   for(const a of root.children)a.position.y+=dy;
   root.getObjectByName('@rest').position.y=0;
   for(const port of p)port.p=root.getObjectByName('@'+port.name).position.toArray();
 }
 return root;
}
