// 水位和阀口来自宿主提供的世界坐标。所有层使用物件空间，低动效可直接卸下。
import {rand,range,TAU} from '../geo/pixel.mjs';
import {add,at,scale,unit,cross,plusY,up,radial,rail,arc,clod,capsule,port,layer,group,leaf} from './builder.mjs';
import {hollow} from '../geo/forms.mjs';
import {waters} from './water.mjs';
import {register} from './paints.mjs';
register('vapor',null,{source:'chalk',rough:1,alpha:.28,order:6});
const {sin,cos}=Math;
function water(p,n,w,r,far){
 if(n===1){
   for(let j=0;j<(far?15:39);j++){
     const x=r(-.427,.427),z=.033+.044*cos(x*12)+r(.011,.072);
     const s=r(.009,.042);
     arc(p,[x,.003+j*.00013,z],s,r(0,3),r(2,5),s*.67,j%6?w.ink:'#aaced4','froth',.66,8);
   }
 }else if(n===2){
   for(let i=0;i<8;i++){
     const d=i%2?1:-1,j=Math.floor(i/2);
     for(let t=0;t<12;t++){
       const q=(a,side)=>[d*(.112+.184*a+.031*j+.015*sin(a*7))+.014*side*(1.21-a),.004+i*.00083,.021+a*.826+.013*j];
       p.quad(q(t/12,0),q(t/12,1),q((t+1)/12,1),q((t+1)/12,0),j%2?w.ink:w.water,'wake');
     }
   }
 }else if(n===3){
   for(let j=0;j<5;j++)for(let i=0;i<3;i++)arc(p,[0,.011-j*.0014,0],.062+j*.081,i*TAU/3+j*.493,r(1.61,2.06),.012,w.ink,'wake',1,far?7:14,j);
 }else{
   for(let j=0;j<19;j++){
     const o=[r(-.382,.369),r(.002,.009),r(-.394,.357)];
     if(j%3)leaf(p,o,add(o,radial(r(-.79,.78),r(.069,.137),.005)),.022,'#97702e',up,.104,'husk');
     else rail(p,[o,add(o,[.031,.002,.067]),add(o,[.049,.003,.11])],[.009,.008,.003],'#a68362','chalk',4);
   }
 }
}
function condensate(p,n,w,r,far){
 if(n===1||n===4){
   const count=n===1?8:13;
   for(let i=0;i<count;i++){
     const t=i/count,d=n===1?.033+.091*t:.112+.079*sin(t*3.1);
     const o=n===1?[.061*sin(t*7.67),.063+t*.654,.147*t]:[.069*sin(t*9),.083+t*.281,.047*cos(t*13)];
     clod(p,o,[d,d*(n===1?1.337:.85),d],i%2?'#d0dadd':'#f7eddb',r,{n:far?5:8,mat:'vapor',rough:.211});
   }
 }else if(n===2){
   for(let i=0;i<14;i++){
     const o=[-.334+i*.051,.013*sin(i*1.31)-r(.004,.031),.015],s=r(.008,.023);
     clod(p,o,[s,s*1.36,s],i%2?w.ink:'#aec5cc',r,{mat:'film',rough:.04});
     capsule(p,add(o,[-s*.39,s*.64,s*.81]),s*.21,'#dfe9e7',r,{mat:'wake'});
   }
 }else{
   for(let j=0;j<6;j++){
     const x=r(-.017,.017),h=r(.024,.068),o=[x,-.044-j*.086,0];
     rail(p,[o,add(o,[0,-h,0])],[.002,.008],w.ink,'film',5);
     capsule(p,add(o,[0,-h,0]),.012,'#d1dbe2',r,{mat:'wake'});
   }
 }
}
function tide(p,n,w,r,far){
 if(n===1){
   for(let i=0;i<(far?9:21);i++){
     const o=[r(-.424,.405),r(-.084,.066),0],s=r(.023,.059);
     hollow(p,r,o,[0,0,1],[1,0,0],s,.93,s*.81,['#756868','#b7a898','#e1d6b5','#826a5b','#403744'],7);
   }
 }else if(n===2){
   for(let i=0;i<10;i++){
     const a=TAU*i/10,d=r(.244,.518);
     const f=(t,s)=>add(radial(a,.126+.019*sin(t*7),-.012-d*t),[s*.033*sin(.331+2.57*t),0,.054*t]);
     for(let j=0;j<7;j++)p.quad(f(j/7,-1),f(j/7,1),f((j+1)/7,1),f((j+1)/7,-1),i%2?'#788a54':'#4a8062','leaf');
     capsule(p,f(.34,0),.018,'#bdad68',r,{mat:'fruit'});
   }
 }else if(n===3){
   for(let j=0;j<21;j++){
     const o=[r(-.385,.387),.003+j*.00032,r(.011,.217)];
     arc(p,o,r(.028,.083),r(-2,1.6),r(1,4.3),.009,w.ink,'wake',.61,9);
   }
 }else{
   // 整段跟随船舷局部变换，水位独立。湿缝没有人物、文字或交互提示。
   for(let j=0;j<5;j++){
     const f=(x,t)=>[x,-.041*j+t+.011*sin(x*15+j),.004+.001*j];
     for(let i=0;i<22;i++){
       const a=i/22-.5,b=a+1/22;
       p.quad(f(a,0),f(b,0),f(b,.038),f(a,.038),j===0?'#d6dfc9':'#46606b','film');
     }
   }
   for(let j=0;j<24;j++)capsule(p,[r(-.475,.475),r(-.014,.021),.011],r(.006,.014),w.ink,r,{mat:'wake'});
 }
}
export function effect(name,id,n,opt){
 const root=group(name),w=waters[id===8?2:id===9?4:11],r=rand(1087+id*113+n*47+opt.variant*401);
 const vapor=id===9&&(n===1||n===4),drip=id===9&&n===3,wet=id===12&&(n===1||n===4)||id===9&&n===2;
 const host=vapor||drip?'valve':wet?'hull':id===12&&n===2?'post':'surface';
 const g=layer(root,'fx',p=>(id===8?water:id===9?condensate:tide)(p,n,w,r,opt.far));
 if(vapor||drip||id===8||id===12&&n===3)g.userData.pulse=vapor?'steam':drip?'drip':id===8&&n===3?'ring':'drift';
 const normal=wet?[0,0,-1]:vapor?[0,-1,0]:drip?up:[0,-1,0];
 port(root,'mount',[0,0,0],normal,{host});port(root,'flow',[0,0,0],[0,0,1]);
 root.userData={blocks:false,collision:'detail',host,level:w.h,flow:[0,0,1],postRadius:host==='post'?.111:null};
 return root;
}
