import {PI,TAU,sin,cos,abs,min,max,lerp,range,offset,add,at,scale,unit,sub,both,U,X,Z,beam,box,cord,pin,stud,skin,sleeve,clod,plate} from './brush.mjs';
import {canvasSag} from './cover.mjs';
import {datum,opening} from './profile.mjs';
import {hole,excise,deform,refine} from './clip.mjs';

// 洞的切口位于内壁与外壁之间。沿坡落下的下圈和水平上圈连成有厚度的套口。
export function throat(p,s,k) {
 const {id,mat,cap,frame,lip,Y}=s;
 const {n,a,cx,cz,contour,y}=opening(s,k);
 const glass=id==='07',stone=['09','14','15'].includes(id);
 const body=stone?'lime':k===2?'iron':glass?'patina':frame;
 const trim=stone?'clay':id==='04'||id==='08'?'twine':id==='10'||id==='16'?'bark':'bronze';
 const rim=(dist,h,flat=false)=>contour(dist).map(([x,z])=>[x,(flat?y:Y(x,z))+h,z]);
 const join=(A,B,m,shade=1)=>{
   for(let i=0;i<n;i++){
     const j=(i+1)%n;
     const uv=[[0,0],[1,0],[1,1],[0,1]];
     p.quad(A[i],A[j],B[j],B[i],shade,m,uv);
   }
 };
 const I=rim(0,0,true),J=rim(0,-.211),K=rim(.091,-.211),L=rim(.091,0,true);
 join(I,J,k===2?'soot':body,.64);join(J,K,body,.81);join(K,L,body);join(L,I,stone?'lime':'brass',1.06);
 // 翻边盖住交线，穿透口不设底；内圈保持通空。
 const A=rim(.079,lip+.068),B=rim(.161,lip-.003),C=rim(.163,lip-.078),D=rim(.079,lip-.086);
 join(A,B,glass?'iron':stone?'rock':mat==='turf'?'bark':mat,1.15);
 join(B,C,body);join(C,D,frame,.78);join(D,A,body);
 const edge=rim(.098,-.033,true);
 for(let i=0;i<n;i++){
   const j=(i+1)%n;
   beam(p,trim,edge[i],edge[j],.044,.063,1.13,.006);
   if(id==='08'||id==='04'){
     const q=rim(.114,lip+.046),t=rim(.136,lip+.007);
     for(const pts of [q,t])cord(p,'twine',[pts[i],pts[j]],.016,1.12);
   }
   if(stone){
     const below=rim(.02,-.151);
     for(let u=0;u<3;u++){
       const v=(u+.5)/3;
       const h1=at(below[i],below[j],v-.155),h2=at(below[i],below[j],v+.155);
       beam(p,u%2?'rock':'clay',h1,h2,.081,.131,1.19,.007);
     }
   }
   const point=at(I[i],L[i],.54);
   stud(p,point,U,.019,stone?'rock':'iron');
 }
}
export function outlet(p,s) {
 const {id,lip,cone,P}=s,stone=['09','14','15'].includes(id);
 const m=stone?'lime':id==='05'?'copper':'zinc',band=id==='08'||id==='04'?'twine':stone?'rock':'bronze';
 const q=P(.717,1),[x,,z]=q,y=datum+lip+.01;
 const n=stone?4:10,phase=stone?PI*.25:0;
 const R=stone?.16:.132,r=stone?.094:.081;
 sleeve(p,m,[x,.112,z],[x,y-.107,z],R*.76,r,1.06,n,{inside:'pitch',phase});
 sleeve(p,m,[x,y-.107,z],[x,y,z],R*.76,r,1,n,{inside:'pitch',r2:R*1.46,i2:R,phase});
 for(const h of [.146,.237,y-.035]){
   const radius=h>.3?R*1.42:R*.92;
   sleeve(p,band,[x,h,z],[x,h+.028,z],radius,radius-.029,1.14,n,{phase});
 }
 // 两个安装耳和偏心盐蚀盲孔，中心出水口始终通空。
 for(const i of both){
   const tangent=s.across(.717,1);
   const a=offset([x,y-.061,z],tangent,i*R),b=offset([x,y-.061,z],tangent,i*(R+.121));
   beam(p,m,a,b,.077,.041);
   stud(p,offset(b,U,.016),U,.017,'iron');
 }
 if(!p.lod)for(let j=0;j<4;j++){
   const t=-.34+j*.22;
   const a=[x+R*.77*sin(t),.183+j*j*.004,z+R*.77*cos(t)];
   pin(p,'salt',offset(a,Z,-.006),offset(a,Z,.004),.012-j*.001,1.13,7);
   pin(p,'pitch',a,offset(a,Z,.006),.007-j*.0009,.8,6);
 }
}
export function cutHole(p,s,k){hole(p,opening(s,k).contour(.044))}
// 裂口走向受材料约束，不能用同一个圆洞代替缺瓦、折断、撕开和滑土。
function damageShape(s){
 switch(s.id){
 case '04':return [[-.39,-.255],[-.29,-.49],[.27,-.379],[.36,.251],[.287,.417],[-.315,.391]];
 case '05':return [[-.46,-.318],[.223,-.474],[.418,-.214],[.41,.387],[-.435,.332]];
 case '06':return [[-.416,-.391],[.229,-.463],[.426,-.027],[.352,.405],[-.331,.325]];
 case '07':return [[-.33,-.335],[.33,-.335],[.33,.335],[-.33,.335]];
 case '08':return [[-.472,.204],[-.193,-.204],[.274,-.42],[.435,-.258],[.18,.171],[-.31,.389]];
 case '09':return [[-.483,-.145],[-.261,-.44],[.15,-.494],[.439,-.223],[.489,.168],[.171,.412],[-.307,.327]];
 case '10':return [[-.446,-.324],[.209,-.429],[.476,-.275],[.465,.219],[-.226,.354],[-.481,.24]];
 case '16':return [[-.52,-.175],[-.291,-.443],[.083,-.494],[.366,-.342],[.488,-.014],[.367,.303],[-.111,.463],[-.421,.249]];
 case '11':return [[-.209,-.411],[.231,-.383],[.51,.351],[.198,.409],[-.476,.398]];
 case '12':return [[-.518,-.304],[.429,-.433],[.486,.327],[-.491,.349]];
 case '13':return [[-.481,-.151],[.22,-.494],[.437,-.32],[.428,.282],[.011,.379],[-.492,.244]];
 case '14':return [[-.444,-.361],[.231,-.406],[.455,-.177],[.434,.359],[-.251,.401],[-.473,.097]];
 case '15':return [[-.434,.22],[-.296,-.194],[.008,-.486],[.368,-.107],[.401,.364],[-.279,.441]];
 }
}
export function cutWound(p,s){
 const {cx,cz}=s;
 hole(p,damageShape(s).map(([x,z])=>[cx+x,cz+z]));
}
export function brokenRim(p,s){
 const {id,mat,frame,lip,Y,cx,cz,random:r}=s;
 const glass=id==='07',organic=['04','08','10','12','16'].includes(id);
 const rim=damageShape(s);
 const loc=(i,k,h)=>{
   const a=rim[i],b=rim[(i+1)%rim.length];
   const x=cx+lerp(a[0],b[0],k),z=cz+lerp(a[1],b[1],k);
   return [x,Y(x,z)+h+(id==='08'?canvasSag(s,x,z)-.013:0),z];
 };
 for(let i=0;i<rim.length;i++){
   if(id==='08'){
     const q=range(11,j=>loc(i,j/10,.004));cord(p,'flax',q,.018,.96,5);
   }else if(id!=='12')beam(p,frame,loc(i,0,-.043),loc(i,1,-.043),.048,.071,.73,.003);
   const n=glass?6:id==='12'?2:organic?5:3;
   for(let j=0;j<n;j++){
     const u=(j+.5)/n,a=loc(i,u-.49/n,lip*.41),b=loc(i,u+.45/n,lip*.42);
     const q=at(a,b,.5),to=unit(sub([cx,q[1],cz],q));
     const end=offset(offset(q,to,r(.021,glass?.18:organic?.116:.071)),U,r(-.097,.058));
     const folded=['05','06','11','13'].includes(id);
     const shard=folded?[a,offset(at(a,end,.75),U,.048),offset(at(b,end,.58),U,.017),b]:[a,end,b];
     plate(p,mat,shard,shard.map(t=>offset(t,U,glass?-.021:-.043)),r(.76,1.19),
       {sides:glass?'glass':id==='04'?'cut':frame,back:glass?'glass':frame});
     if(id==='08'&&!p.lod)cord(p,'flax',[a,offset(end,U,-.049),offset(offset(end,U,-.106),to,.025)],.007,1.14,4);
     if(organic&&!p.lod){
       for(let u=0;u<3;u++)cord(p,id==='10'?'peel':'twine',[at(a,b,u/3),offset(end,U,r(.009,.038)),offset(end,to,r(.017,.059))],.006,r(.8,1.28),4);
     }
   }
 }
}
export function sink(p,s){
 const {cz,cx}=s;
 refine(p,p.lod?.333:.2,cz);
 deform(p,(x,y,z)=>{
   const [u,v]=s.cone?s.world(x,z):[x-cx,z-cz];
   const t=max(0,1-(u/.922)**2)*max(0,1-(v/.907)**2);
   return [x,y-(.268+.054*cos(9*x)*sin(12*(z-cz)))*t*t,z];
 });
}
// 由内向外抬起补片。恢复时移除这一层，旧伤和椽条仍保留。
export function patch(p,s){
 const {id,frame,mat,lip,Y,cz,cx}=s;
 const stone=['09','14','15'].includes(id);
 const repair=stone?'lime':id==='07'?'glass':id==='04'?'straw':id==='08'?'band':id==='10'||id==='16'?'peel':id==='12'?'willow':id==='05'?'patina':'zinc';
 const pos=(u,v,h=0)=>{
   const x=cx+u,z=cz+v;return [x,Y(x,z)+lip+.064+h+(id==='08'?canvasSag(s,x,z)-.06:0),z];
 };
 const rows=id==='12'?4:stone?3:2;
 for(let i=0;i<rows;i++){
   const v0=-.596+i*1.126/rows,v1=v0+1.126/rows;
   skin(p,repair,6,4,(u,v)=>pos(u*1.19-.611,lerp(v1+(id==='12'?-.1:.022),v0,v),.018*(1-v)),.062,
      i%2?.91:1.14,{sides:repair==='glass'?'glass':id==='08'?'flax':frame,back:repair==='glass'?'glass':id==='08'?'flax':frame});
 }
 const tie=id==='08'||id==='04'?'twine':id==='12'?'oak':stone?'rock':'bronze';
 for(const f of both){
   const pt=t=>pos(f*.478+.037*t,t*.566-.031,.027);
   cord(p,tie,range(11,i=>pt(i/5-1)),.026,1.08,7);
   for(let k=0;k<4;k++)stud(p,pt(k/1.5-1),U,.038,stone?'iron':'brass');
 }
 if(!p.lod&&id==='08')for(const v of [-.558,.499])for(let j=0;j<12;j++){
   const x=-.545+j*.092;
   cord(p,'flax',[pos(x,v-.046,.024),pos(x+.057,v+.045,.021)],.01,1,4);
 }
}
