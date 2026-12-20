import {PI,TAU,sin,cos,abs,min,max,lerp,range,pick,at,add,offset,unit,sub,both,U,X,Z,beam,box,cord,pin,hoop,sleeve,stud,skin,clod} from './brush.mjs';
import {datum,step} from './profile.mjs';
// 可单拆的檐下衬板，最外一根齐檐口。透空结构只在檐下窄带设置衬面。
export function soffit(p,s){
 const {id,b,frame,P,line,cover,cone}=s,open=['07','08','12'].includes(id),m=id==='08'?'flax':frame;
 const count=open?2:4;
 for(let i=0;i<count;i++){
   const z=1-.161*i;
   cover(p,m,-b,b,z-.156,z,-.226,.052,i%2?.79:.98,{back:m,under:.89});
 }
 for(const x of [-.801,-.281,.281,.801]){
   line(p,id==='04'?'willow':frame,[x,1],[x,.974-.16*count],-.302,.055,.067,.97);
   if(!p.lod)stud(p,P(x,.928,-.334),[0,-1,0],.016,'bronze');
 }
 if(id==='04'||id==='16'||id==='10'){
   for(const x of [-.77,.77])cord(p,'twine',[P(x-.04,.969,-.14),P(x-.055,1,-.324),P(x,.988,-.346),P(x+.06,.94,-.246)],.014,1.21,5);
 }
}
// 有底、背和两片侧唇的外伸石嘴，空心方口。 
export function spout(p,x,y,z,m='lime',size=.18){
 const k=size/.18,w=size+.074*k;
 for(const i of both)box(p,m,x+i*(size*.5+.018*k),y,z+.143*k,.036*k,.184*k,.35*k,1.01,.006);
 box(p,m,x,y-.089*k,z+.143*k,w,.048*k,.35*k,.85);
 box(p,'pitch',x,y-.064*k,z+.158*k,size,.014*k,.302*k,.71,.002);
 box(p,m,x,y+.078*k,z+.24*k,w,.04*k,.153*k,1.18);
}
export function fascia(p,s,broken=false){
 const {id,mat,cap,frame,lip,b,path,P,cover,line,cone,random:r}=s;
 const x0=-b,x1=broken?.455:b;
 const stone=['09','14','15'].includes(id),metal=['05','06','07','11','13'].includes(id);
 const m=stone?'lime':metal?(id==='05'?'copper':id==='11'?'lead':'iron'):frame;
 const end=id==='16'?.193:id==='14'||id==='15'?.212:id==='08'?.04:.022;
 if(id==='08'){
   for(let i=0;i<(broken?6:8);i++){
     const x=-1+i*.25;
     skin(p,i%3===0?'band':'cloth',p.lod?2:6,1,(u,v)=>P(x+u*.25,1.018,.019-(1-v)*(.137+.07*sin(u*PI))),(_,v,q)=>offset(q,Z,-.027),1,{sides:'flax'});
     if(!p.lod)cord(p,'flax',range(7,k=>P(x+k/24,1.021,-.107-.066*sin(k*PI/6))),.009,1,4);
   }
   cord(p,'twine',[P(x0,1.018,.008),P(x1,1.018,.008)],.023,.94,7);return;
 }
 if(stone){
   const pieces=broken?4:6;
   for(let k=0;k<pieces;k++){
     const a=lerp(x0,x1,k/pieces),d=lerp(x0,x1,(k+1)/pieces);
     if(k===1&&id!=='09')continue;
     box(p,k%3?m:mat,(a+d)*.5,datum+end-.201,1.067,d-a-.008,.403,.152,.76+k%3*.14,.019);
     box(p,m,(a+d)*.5,datum+end+.015,1.067,d-a-.006,.061,.196,1.13,.009);
   }
   if(id!=='09'){
     const x=lerp(x0,x1,1.5/pieces);
     spout(p,x,datum+.11,1,m,.217);
     box(p,m,x,datum-.091,1.06,(x1-x0)/pieces-.006,.158,.141,.81,.013);
   }else{
     line(p,'clay',[x0,1.142],[x1,1.142],.209,.104,.058,1.14);
   }
 }else{
   line(p,m,[x0,1.045],[x1,1.045],end-.111,.092,.227,.92);
   line(p,id==='04'?'willow':metal?'bronze':m,[x0,1.072],[x1,1.072],end-.007,.091,.039,1.21);
   if(id==='04'){
     const n=broken?16:22;
     for(let i=0;i<n;i++){
       const x=lerp(x0+.066,x1-.066,i/(n-1));
       cover(p,'cut',x-.04,x+.04,.992,r(1.026,1.072),r(.168,.198),r(.124,.177),r(.85,1.18),{sides:'cut',edge:1.05});
       if(!p.lod)for(let j=0;j<3;j++){
         const u=x+r(-.043,.043),h=r(.075,.182);
         cord(p,'straw',[P(u,.999,h),P(u+r(-.015,.015),r(1.067,1.123),h-.007)],r(.004,.009),r(.91,1.47),4);
       }
     }
   }
   if(metal){
     // 卷口接 U 形槽，留出通长水路。
     const channel=id==='05'?'copper':id==='07'?'patina':'zinc';
     for(let i=0;i<5;i++){
       const a=PI*i/5,c=PI*(i+1)/5;
       skin(p,channel,cone?15:2,1,(u,v)=>{
         const t=lerp(a,c,v),z=1.171-.077*cos(t);
         const q=P(lerp(x0,x1,u),z);q[1]=datum-.036-.088*sin(t);return q;
       },(u,v,q)=>offset(q,[0,-sin(lerp(a,c,v)),cos(lerp(a,c,v))],.014),1);
     }
     cord(p,'bronze',path(x0,1.252,x1,1.252,0).map(([x,y,z])=>[x,datum-.028,z]),.019,1.26,7);
   }
   if(id==='10'||id==='16')for(let j=0;j<(broken?4:6);j++){
     const x=lerp(x0+.09,x1-.09,j/(broken?3:5));
     if(id==='10'){
       box(p,'peel',x,datum+.001,1.045,.204,.076,.137,.92,.008);
       clod(p,[x,datum+.099,1.038],[.108,.082,.101],r(.87,1.36),r,{mat:'rock',rough:.08});
       if(!p.lod)cord(p,'twine',[[x-.051,datum-.019,1.11],[x-.046,datum+.097,1.143],[x+.008,datum+.181,1.063],[x+.021,datum+.156,.992],[x+.049,datum+.012,.966]],.011,1.21,5);
     }
     else {
       box(p,'iron',x,datum+.012,1.105,.058,.396,.047,1.1);
       stud(p,[x,datum+.12,1.13],Z,.018);
     }
   }
 }
 const n=broken?3:4;
 for(let j=0;j<n;j++){
   const x=lerp(x0+.118,x1-.118,j/(n-1));
   if(!stone){
     line(p,metal?'iron':'bark',[x,1.136],[x,.935],-.11,.059,.135,1.14);
     stud(p,P(x,1.129,-.098),s.normal(x,1),.026,id==='04'?'twine':'brass');
   }
 }
 if(broken){
   for(let i=0;i<8;i++)beam(p,i%2?m:frame,P(x1-.047,1.056,end-.023-i*.023),P(x1+r(.02,.235),1.071,end-r(.003,.062)-i*.024),.045,.021,r(.69,1.09),.003);
   cord(p,metal?'iron':'twine',[P(.39,1.06,-.084),P(.504,1.1,-.179),P(.57,1.121,-.268),P(.68,1.13,-.25)],.012,.94);
 }
}

// B1/B5 沿脊或圆锥上环。草束层另压一层交叉绳网，端面对外。
export function ridge(p,s,plug=false){
 const {id,frame,mat,cap,lip,rise,cone,arch,b,H,P,cover}=s;
 if(cone){
   const y=H(-1);
   if(plug){
     sleeve(p,'iron',[0,y+.051,0],[0,y+.346,0],.082,.039,1.28,12,{r2:.071});
     for(const h of [.091,.281])sleeve(p,'brass',[0,y+h,0],[0,y+h+.032,0],.09,.071,1,12);
     sleeve(p,'lead',[0,y-.084,0],[0,y+.072,0],.225,.039,1.13,16,{r2:.102});
     return;
   }
   cover(p,'lead',-1,1,-1.055,-.794,(x,z)=>.119-(z+1)*.126,.079,1.12,{nx:16});
   for(const z of [-1.04,-.838])cord(p,'bronze',s.path(-1,z,1,z,.131),.021,1.2);
   return;
 }
 const y=H(-1)+lip,m=id==='04'?'straw':id==='07'?'patina':id==='12'?'oak':id==='16'?'turf':id==='08'?'band':mat;
 const capMat=id==='04'?'twine':id==='08'?'flax':id==='12'?'iron':id==='10'||id==='16'?'bark':id==='09'||id==='14'||id==='15'?'lime':'bronze';
 const span=id==='04'?.281:id==='14'?.18:.203;
 const section=(x,a,t=0)=>{
   const dz=span*(1-t)*sin(a),k=arch?H(-1+abs(dz))-H(-1):-abs(dz)*rise/2;
   return [x,y+k+.093*cos(a)+.025-t*.083,-1+dz];
 };
 if(plug){
   const x=1.052;
   // 独立脊端封住截面，中央错位的蜗线只刻在封头上。
   for(let i=0;i<8;i++){
     const a=PI*(i/8-.5),c=a+PI/8;
     const b=section(x,a),d=section(x,c),bot=y-.196-span*rise*.5;
     skin(p,m,1,1,(u,v)=>[x,lerp(bot,lerp(b[1],d[1],u),v),lerp(b[2],d[2],u)],(u,v,q)=>offset(q,X,-.092),1,{sides:capMat});
   }
   const center=[x+.018,y-.05,-1];
   pin(p,id==='04'?'bronze':capMat,offset(center,X,-.03),center,.124,1.08,12,.097);
   cord(p,id==='04'?'twine':'brass',range(19,i=>{
     const a=i*.52;return [x+.023,y-.05+(.008+i*.0041)*sin(a),-1+(.008+i*.0041)*cos(a)];
   }),.008,1.24,5);
   for(const sign of both)stud(p,[x,y-.117,-1+sign*.147],X,.021,'iron');
   return;
 }
 skin(p,m,8,2,(u,v)=>section(2*v-1,(u-.5)*PI),(u,v,q)=>offset(q,U,id==='04'?-.137:-.081),1.09,{back:frame,sides:id==='04'?'cut':capMat});
 const n=id==='04'?12:5;
 for(let i=0;i<n;i++){
   const x=(i+.5)/n*2-1;
   if(id==='04'){
     for(const dir of both)cord(p,'twine',range(9,j=>offset(section(x+dir*(j/8-.5)*.16,(j/8-.5)*PI),U,.016+dir*.004)),.0117,dir>0?1.34:.79,5);
   }else if(id==='10'){
     clod(p,section(x,0),[.113,.109,.118],.9,s.random,{mat:'rock'});
   }else{
     cord(p,capMat,range(9,j=>offset(section(x,(j/8-.5)*PI),U,.008)),id==='09'||id==='14'||id==='15'?.035:.017,1.16,6);
     if(!p.lod)stud(p,offset(section(x,0),U,.021),U,.019,'brass');
   }
 }
 for(const dir of both)beam(p,capMat,section(-1,dir*PI/2),section(1,dir*PI/2),.045,.044,.97);
}
// 四边形双翼沿交线转折，褶边和汇水槽有真实凹凸截面。
// 普通面与正交面在 x=z 处裁齐，锥面沿扇段的放射边搭接。
export function diagonal(p,s,valley){
 const {id,mat,cap,frame,lip,cone,P,H}=s;
 const m=valley?(['09','14','15'].includes(id)?'rock':id==='08'?'band':'patina'):id==='07'?'iron':id==='12'?'oak':mat;
 const trim=id==='04'||id==='08'?'twine':id==='10'||id==='16'?'bark':id==='09'||id==='15'?'lime':'bronze';
 const wide=valley?.162:.132;
 const fn=(t,d)=>{
   const v=2*t-1,q=d*wide;
   const extra=lip+.009+(valley?d*d*.113:(1-abs(d))*.131);
   if(cone)return offset(P(1,v,extra),s.across(1,v),q);
   const x=v+q,z=v-q;
   return [x,H(valley?min(x,z):max(x,z))+extra,z];
 };
 const n=s.arch?18:10;
 skin(p,m,6,n,(u,v)=>fn(v,u*2-1),valley?.061:.079,1.1,{sides:trim,back:frame});
 for(const k of valley?[-1,1]:[-1,0,1])cord(p,trim,range(n+1,i=>fn(i/n,k)),valley?.02:k?.013:.025,k?.91:1.28,6);
 for(let i=0;i<6;i++){
   const t=(i+.5)/6;
   if(valley){
     for(const d of both)stud(p,fn(t,.83*d),U,.016,'iron');
   }else{
     cord(p,trim,range(7,j=>offset(fn(t,j/3-1),U,.012)),.013,1.13,5);
     if(id==='04')cord(p,trim,range(7,j=>offset(fn(t+(j-3)*.017,j/3-1),U,.014)),.015,.83,5);
   }
 }
}
// 左低右高，落差 0.42。两侧均翻上，低边留泄水余地。
export function stepJoint(p,s,wall=false){
 const {id,frame,cap,mat,lip,H,P,cone}=s,x=wall?1:0;
 const m=id==='04'||id==='12'?'oak':id==='08'?'band':id==='09'||id==='14'||id==='15'?'lime':id==='10'||id==='16'?'bark':id==='05'?'copper':'zinc';
 const v=s.arch?12:6,d=wall?.284:step;
 const pos=(t,k,h)=>{
   const z=2*t-1;
   return offset(P(x,z,lip+h),s.across(x,z),k);
 };
 skin(p,m,1,v,(u,t)=>pos(t,0,lerp(-.046,d+.055,u)),(u,t,q)=>offset(q,s.across(x,0),-.049),.94,{sides:frame});
 for(const dir of (wall?[-1]:both)){
   const high=dir>0?d:0;
   skin(p,m,1,v,(u,t)=>pos(t,dir*.167*u,high+.052-.033*u),.041,1.09,{sides:'bronze'});
   cord(p,id==='04'?'twine':cap==='leaf'?'iron':id==='07'?'iron':cap,range(v+1,i=>pos(i/v,dir*.15,high+.025)),.019,1.31);
 }
 for(let i=0;i<5;i++){
   const t=(i+.5)/5;
   beam(p,frame,pos(t,-.05,.022),pos(t,-.05,d+.039),.044,.049,.86);
   stud(p,pos(t,-.075,d-.017),s.across(x,0).map(v=>-v),.018,'brass');
 }
}
