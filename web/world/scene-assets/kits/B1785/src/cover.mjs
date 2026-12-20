import {T,PI,TAU,sin,cos,hypot,abs,min,max,range,rand,lerp,clamp,pick,lit,scale,add,sub,offset,unit,at,X,U,Z,both,beam,box,cord,pin,hoop,sleeve,stud,skin,plate,clod,leaf} from './brush.mjs';
import {datum} from './profile.mjs';

// 先造受力层。挂入穿顶件时受力层与面层都要裁孔，破损时保留可见的肋架。
export function skeleton(p,s) {
 const {b,width,id,P,line,frame,cone,arch,cover}=s;
 if(id==='07')glazingBars(p,s);
 if(id==='13')sawWall(p,s);
 if(id==='08'){
   for(const x of [-b,b])line(p,'oak',[x*.954,-1],[x*.954,1],-.081,.059,.083,.83);
   for(const z of [-.961,.961])line(p,'oak',[-b,z],[b,z],-.068,.066,.081,.96);
   return;
 }
 if(id==='12'){
   for(const z of [-.842,.842]){
     line(p,'oak',[-b,z],[b,z],-.128,.134,.18,.9);
     for(const x of [-b+.105,b-.105]){
       box(p,'oak',x,s.H(z)-.272,z,.154,.144,.165,.86);
       box(p,'iron',x,s.H(z)-.226,z,.166,.04,.174,1.13,.003);
       cord(p,'iron',[P(x,z+.044,-.25),P(x,z+.117,-.22),P(x,z+.134,-.124),P(x,z+.111,-.096)],.019,1.36,7);
     }
   }
   for(const x of range(width*2,i=>-b+.25+i*.5))line(p,'oak',[x,-1],[x,1],-.033,.067,.086);
   return;
 }
 const stone=id==='14'||arch;
 const spacing=stone?1:.5;
 for(let i=0;i<width/spacing;i++){
   const x=-b+spacing*(i+.5),r=id==='15'?.137:stone?.118:cone?.047:.077;
   if(id==='15'||id==='09'){
     for(let k=0;k<10;k++){
       const z=1-k*.2;
       cover(p,k%3?'lime':frame,x-r/2,x+r/2,z-.2,z,-.069,id==='15'?.177:.117,.93+k%2*.19,{nx:1,nz:1});
     }
   }else{
     line(p,frame,[x,-1],[x,1],-.126,r,stone?.168:.112,.88);
   }
 }
 for(const z of (id==='07'||id==='13'?[-.963,-.34,.34,.963]:[-.923,-.36,.26,.89])){
   line(p,frame,[-b,z],[b,z],-.051,stone?.118:cone?.044:.071,.092,1.03);
 }
 if(id==='15')for(const x of [-b+.15,b-.15]){
   box(p,'rock',x,.347,.946,.21,.47,.21,.91,.018);
   box(p,'lime',x,.492,1.028,.256,.13,.17,1.17,.014);
   box(p,'pitch',x,.315,1.06,.118,.167,.025,.81,.003);
   for(const i of both)box(p,'lime',x+i*.083,.315,1.057,.042,.206,.074,.99,.003);
 }
}
function thatch(p,s){
 const {P,width,b,lap,cover,path,line,random:r}=s;
 cover(p,'straw',-b,b,-1,1,.061,.105,.72,{sides:'cut',back:'willow',nx:width*3,nz:4});
 for(let j=0;j<4;j++){
   const near=1-j*.5,far=near-.5;
   const n=width*4;
   for(let i=0;i<n;i++){
     const x=-b+(i+.5)*.25,off=r(-.011,.011);
     const z1=near+(j?lap:0)-r(.001,.02),z0=far;
     const tonal=r(.85,1.21),height=(u,v)=>.098+.069*(1-v)+off+.03*sin(u*PI);
     cover(p,'straw',x-.125,x+.125,z0,z1,(x,z,u,v)=>height(u,v),.076,tonal,
       {nx:p.lod?1:3,nz:1,sides:k=>k===0?'cut':'straw',back:'straw',edge:1.08});
     if(!p.lod){
       for(let k=0;k<3;k++){
         const t=r(.17,.83),u=x+(t-.5)*.25;
         const f=v=>P(u+(v-.5)*off,lerp(z1,z0,v),height(t,v)+.001);
         cord(p,k===2?'twine':'straw',[f(-r(.01,.052)),f(.21),f(.78)],r(.003,.006),k?1.21:.71,3);
       }
       // 每束压出两道绳凹，沿左右穿到下方的瓦条。
       if(i%2===0){
         const z=near-.106;
         cord(p,'twine',[P(x-.104,z,-.055),P(x-.112,z,.154),P(x,z,.192),P(x+.114,z,.15),P(x+.103,z,-.055)],.012,.85,5);
       }
     }
   }
   const z=near-.093;
   line(p,'willow',[-b,z],[b,z],.173,.032,.025,.72,1);
   if(!p.lod)for(let i=0;i<width*2;i++){
     const x=-b+.262+i*.5;
     for(const sign of both)cord(p,'twine',[P(x-.061,z-.05*sign,.159),P(x,z,.199),P(x+.061,z+.05*sign,.147)],.011,1.23,4);
   }
 }
}

// 各主面生产函数按委托顺序注册。半跨同样从支撑面构造，避免整体缩放。
const makers={'04':thatch};
export function surface(p,s){return makers[s.id](p,s)}

// ROF-05 立边咬合、氧化条带、下端卷唇和实心铜扣。
function copper(p,s){
 const {b,P,lap,width,line,cover,random:r}=s;
 cover(p,'oak',-b,b,-1,1,-.004,.044,.68,{nx:width*2,nz:3});
 for(let i=0;i<width*2;i++){
   const x=-b+.5*i,m=x+.5;
   for(const j of [0,1]){
     const z0=j-1,z1=j+(j?0:lap);
     cover(p,'copper',x,m,z0,z1,(x,z,u,v)=>.024+(1-v)*.014+.009*(1-sin(PI*u)),.034,r(.94,1.14),
       {nx:3,nz:2,uv:(u,v)=>[u*.25+i%4*.25,v*.5+j*.5],sides:'bronze'});
     if(j===0)line(p,'patina',[x,z1],[m,z1],.046,.031,.027,.94);
   }
   const k=x+.021;
   line(p,'patina',[k,-1],[k,1],.037,.064,.025,r(.97,1.25));
   line(p,'copper',[k,-1],[k,1],.071,.024,.065,1.22);
   line(p,'bronze',[k+.008,-1],[k+.008,1],.103,.034,.021,1.23);
   if(!p.lod){
     for(const z of [-.815,.72]){
       line(p,'copper',[k,z],[k+.096,z],.063,.044,.027,1.06);
       stud(p,P(k+.079,z,.07),s.normal(k,z),.014,'iron');
     }
     for(let j=0;j<7;j++){
       const z=r(-.827,.895),u=k+r(.021,.062);
       cover(p,'patina',u,u+r(.012,.028),z-.122,z+r(.02,.092),.043,.006,r(.77,1.34));
     }
   }
 }
 cord(p,'bronze',[P(-b,1,.046),P(b,1,.046)],.026,1.17,9);
}
makers['05']=copper;
// ROF-06 波纹的谷底和背肋均为网格。螺座在波峰处局部压扁。
function corrugated(p,s){
 const {P,width,b,cover,line,random:r}=s;
 const count=width*4,n=p.lod?4:8,rows=[-.75,0,.75];
 const wave=(x,z)=>{
   const height=.5-.5*cos((x+b)*TAU*4);
   const dip=rows.reduce((a,t)=>max(a,max(0,1-abs(z-t)/.114)),0);
   return .009+height*(.077-dip*.027);
 };
 for(let i=0;i<count;i++){
   const x0=-b+i*.25,x1=x0+.25;
   cover(p,'zinc',x0,x1,-1,1,wave,.021,r(.87,1.22),{nx:n,nz:p.lod?8:24,back:'iron',edge:1.26,
     uv:(u,v)=>[(i+u)/count,v]});
   if(i%2===0)line(p,'iron',[x0+.127,-1],[x0+.127,1],-.017,.044,.084,.94);
   if(!p.lod||i%2===0)for(const z of rows){
     const x=x0+.125;
     const q=P(x,z,wave(x,z)+.004),N=s.normal(x,z);
     pin(p,'iron',offset(q,N,-.014),offset(q,N,.004),.034,.96,8);
     stud(p,q,N,.018,i%3?'iron':'bronze',1.46);
   }
 }
 for(const v of both){
   const z=v*.99;
   const edge=range(count*n+1,i=>{const x=-b+i*width/(n*count);return P(x,z,wave(x,z)-.004)});
   cord(p,'iron',edge,.015,1.38,5);
   line(p,'iron',[v*(b-.014),-1],[v*(b-.014),1],.019,.028,.063,1.17);
 }
}
makers['06']=corrugated;
// ROF-07 分片压搭厚玻璃，窄金属搁栅和减振承托留在框层。
function greenhouse(p,s){
 const {b,width,P,cover,lap,random:r}=s;
 const cols=width*3,d=width/cols;
 for(let i=0;i<cols;i++){
   const x=-b+d*i;
   for(let j=0;j<3;j++){
     const z1=1-2*j/3+(j?lap:0),z0=1-2*(j+1)/3;
     cover(p,'glass',x+.011,x+d-.011,z0,z1,(x,z,u,v)=>.043+(1-v)*.035,.023,
       pick(r,['#d6f3ff','#f8f4ff','#b3dcf1','#cadbf7']),{back:'glass',sides:'glass',under:1.07,edge:1.65});
   }
 }
}
function glazingBars(p,s){
 const {b,width,P,line,lap}=s;
 const cols=width*3;
 for(let i=0;i<=cols;i++){
   const x=lerp(-b+.018,b-.018,i/cols);
   line(p,'iron',[x,-1],[x,1],.027,.042,.121,1.13);
   line(p,'patina',[x,-1],[x,1],.091,.032,.016,1.38);
   for(const z of [-.968,.968])stud(p,P(x,z,.093),s.normal(x,z),.014,'brass');
 }
 for(let j=0;j<4;j++){
   const z=j===0?.984:j===3?-.984:1-j*2/3+lap*.4;
   line(p,'bronze',[-b,z],[b,z],.063,.038,.053,1.09);
   if(!p.lod)for(let i=0;i<cols;i++)stud(p,P(-b+(i+.5)/3,z,.084),s.normal(0,z),.013,'brass');
 }
 for(const dir of both){
   beam(p,'iron',P(-b+.016,dir*.927,-.104),P(b-.016,-dir*.927,-.115),.025,.033,1.19);
   pin(p,'bronze',P(0,0,-.137),P(0,0,-.067),.06,1.05,8);
 }
}
makers['07']=greenhouse;
// ROF-08 拉力由四角和腹带分担。切开时仍有朝内的背纹面。
export function canvasSag(s,x,z){
 const u=clamp(1-(x/s.b)**2),v=clamp(1-z*z);
 return .029-(.103*s.width*u*v+.033*u+.026*v)
       +.013*sin(x*17+sin(z*4))*v*u;
}
function canvasCover(p,s){
 const {b,width,P,cover}=s;
 const get=(x,z)=>canvasSag(s,x,z);
 for(let i=0;i<width*2;i++){
   const x=-b+i*.5;
   cover(p,i===0||i===width*2-1?'band':'cloth',x,x+.5,-1,1,get,.017,1.08,
     {nx:p.lod?3:6,nz:p.lod?8:14,back:'flax',sides:'twine'});
   for(const l of [.009,.491]){
     const edge=t=>P(x+l,t,get(x+l,t)+.006);
     cord(p,'flax',range(15,i=>edge(i/7-1)),.006,1.12,4);
     if(!p.lod)for(let j=0;j<12;j++){
       const z=j/6-.964;
       cord(p,'twine',[edge(z),edge(z+.071)],.008,.84,4);
     }
   }
 }
 for(const sign of both){
   const point=t=>P(sign*t*b,t,get(sign*t*b,t)-.032);
   cord(p,'flax',range(21,j=>point(j/10-1)),.026,.9,6);
   const hem=t=>P(t*b,sign,get(t*b,sign)+.01);
   cord(p,'twine',range(15,j=>hem(j/7-1)),.017,1.16);
 }
 for(const i of both)for(const j of both){
   const x=i*(b-.064),z=j*.919,y=get(x,z);
   const a=P(x,z,y+.009);
   sleeve(p,'brass',a,offset(a,U,.022),.053,.026,1.16,10);
   cord(p,'twine',[offset(a,U,.047),P(i*(b-.018),.984*j,.02),P(i*(b-.022),.977*j,-.12),P(x,.92*j,-.144),a],.013,1.29);
   if(!p.lod)for(let h=0;h<2;h++){
     const z1=z-j*(.057+h*.064);
     cord(p,'flax',[P(x,z1,get(x,z1)+.01),P(x-.106*i,z1-j*.079,get(x-.106*i,z1-j*.079)+.01)],.009,.9,5);
   }
 }
}
makers['08']=canvasCover;

// ROF-09 半穹：楔砖的外弧长于内弧。顶部的薄夯土皮压住分段券石。
function earthVault(p,s){
 const {P,width,b,cover,random:r}=s;
 cover(p,'clay',-b,b,-1,1,.018,.124,.63,{nz:16,nx:width*3,back:'lime'});
 for(let j=0;j<8;j++){
   const start=1-j*.25,end=start-.25;
   const cols=width*2+(j%2);
   for(let i=0;i<cols;i++){
     const x=-b+i*width/cols,x1=x+width/cols;
     const geo=(u,v)=>{
       const z=lerp(start-.004,end+.004,v);
       return P(lerp(x+.006,x1-.006,u),z,.083+.013*sin(u*PI)*sin(v*PI));
     };
     skin(p,'clay',p.lod?1:3,3,geo,(u,v,q)=>{
       const z=lerp(start-.017,end+.017,v);
       return P(lerp(x+.009,x1-.009,u),z,-.052);
     },r(.83,1.16),{back:'lime',sides:j%2?'clay':'lime'});
   }
 }
 // 剖面处露出楔形拱砖。下缘另包一条外伸滴水唇。
 for(const sign of both){
   const x=b*sign-.049*sign;
   for(let j=0;j<10;j++){
     const z0=1-j*.2;
     const point=(u,v)=>P(x+(u-.5)*.098,lerp(z0-.002,z0-.198,v),.126);
     skin(p,j%4===1?'clay':'lime',1,2,point,(u,v)=>P(x+(u-.5)*.098,lerp(z0-.012,z0-.188,v),-.129),
       r(.81,1.13),{sides:'clay',edge:1.05});
   }
 }
 s.line(p,'clay',[-b,.973],[b,.973],.122,.102,.068,1.15);
 s.line(p,'lime',[-b,.991],[b,.991],.091,.069,.027,.93);
}
makers['09']=earthVault;
// ROF-10 互压的长树皮。卷边随纤维翘起，压石只落在迎风边。
function birch(p,s){
 const {P,width,b,lap,cover,random:r}=s;
 cover(p,'bark',-b,b,-1,1,.014,.057,.98,{nx:width*2,nz:4});
 for(let j=0;j<3;j++){
   const z1=1-j*2/3+(j?lap:0),z0=1-(j+1)*2/3,n=width*2+j%2;
   for(let i=0;i<n;i++){
     const x0=-b+i*width/n,x1=x0+width/n;
     const f=(u,v)=>{
       const x=lerp(x0,x1,u);
       const z=lerp(z1,z0,v)-.033*(.51+.43*sin(i+u*11+j*3))*(1-v);
       const curl=.076*max(0,1-5*v)**2*(.47+.53*sin(PI*u));
       const ridge=.013*cos(13*u-.7*v)+.016*sin(4*u);
       return P(x,z,.055+.032*(1-v)+curl+ridge);
     };
     skin(p,j===1&&i%4===0?'bark':'peel',p.lod?3:7,p.lod?2:5,f,.032,r(.84,1.11),{back:'bark',sides:'rings',edge:.91});
     if(!p.lod)for(let k=0;k<4;k++){
       const u=r(.09,.91),a=f(u,.12),q=f(u,0);
       cord(p,'willow',[a,offset(q,U,r(.004,.022)),offset(offset(q,Z,r(.022,.066)),U,r(.012,.039))],.005,1.37,3);
     }
   }
 }
 for(const sign of both)for(let j=0;j<3;j++){
   const x=sign*(b-.108),z=.81-j*.686;
   clod(p,P(x,z,.135),[.097,r(.068,.109),.124],r(.84,1.36),r,{mat:'rock',n:6,rough:.08});
   if(!p.lod)cord(p,'twine',[P(x-.078,z,.114),P(x-.045,z,.219),P(x+.06,z,.21),P(x+.089,z,.087)],.009,1.02,5);
 }
}
makers['10']=birch;
// ROF-16 三种独立剖面，土块从边缘让出一圈露皮；草叶沿坡生长。
function sod(p,s){
 const {P,b,width,random:r,cover,line}=s;
 cover(p,'bark',-b,b,-1,1,.016,.061,.85,{nx:width*3,nz:5});
 cover(p,'soil',-b,b,-1,1,.151,.146,1.04,{nx:width*4,nz:5,sides:'soil',edge:1.1});
 const t=(x,z)=>.181+.015*cos(7*x+3*z)*sin(11*z)+.009*sin(12*x-9*z);
 cover(p,'turf',-b,b,-1,1,t,.049,(i,j)=>1.01+.079*sin(i+j),{nx:width*6,nz:13,sides:'soil',back:'soil'});
 for(let j=0;j<width*(p.lod?23:87);j++){
   const x=r(-b+.034,b-.034),z=r(-.977,.981),A=P(x,z,t(x,z)-.012);
   const k=r(.49,1.43),h=r(.039,.124);
   for(let i=0;i<(p.lod?2:4);i++){
     const u=r(-.023,.023),d=offset(A,X,u),v=r(.005,.027);
     const B=add(d,[u+v,r(.56,1.32)*h,r(-.044,.04)]);
     const L=offset(d,Z,.016);
     p.tri(d,offset(L,X,.019),B,[.54*k,.82*k,k*1.52],'turf',[[0,0],[.13,0],[.08,.31]]);
     if(!p.lod)p.tri(L,B,offset(d,X,-.022),[.76*k,k*1.51,.69*k],'leaf');
   }
   if(!p.lod&&j%24===4){
     const D=offset(A,U,.112);cord(p,'leaf',[A,D],.006,.78,3);
     for(let i=0;i<4;i++)pin(p,i%3?'flax':'straw',D,add(D,[.025*sin(PI*.5*i),.008,.021*cos(PI*.5*i)]),.012,1.15,4,.007);
   }
 }
 for(let j=0;j<width*6;j++){
   const x=-b+.08+j/6;
   if(!p.lod)cord(p,'twine',[P(x,1,.156),P(x+.006,1.009,.112),P(x-.019,1.01,r(.024,.103))],.005,.59,3);
 }
 for(const z of [-.967,.968])line(p,'oak',[-b,z],[b,z],.119,.068,.201,1.08);
 for(const x of [-b+.098,b-.098]){
   line(p,'bark',[x,1],[x,.826],.052,.082,.125,1.23);
   stud(p,P(x,.966,.214),U,.026,'iron');
 }
}
makers['16']=sod;

// ROF-11 每跨 90°，半跨 45°。铅叶在外缘展宽，顶部托环分扇相接，B5 为唯一插座。
function tower(p,s){
 const {b,P,width,path,cover,random:r}=s;
 const count=width*4;
 for(let i=0;i<count;i++){
   const x=-b+i*.25,q=x+.25;
   for(let j=0;j<3;j++){
     const z=1-2*j/3;
     cover(p,'lead',x,q,z-2/3,z+(j?s.lap:0),(x,z,u,v)=>.034+.019*sin(PI*u)+.027*(1-v),.048,
       r(.8,1.28),{nx:3,nz:2,sides:'iron',back:'iron',uv:(u,v)=>[(i%4+u)/4,(j+v)/3]});
   }
   const seam=path(x+.019,.995,x+.019,-1,.071,4);
   cord(p,i%4===0?'bronze':'lead',seam,j=>.023-j*.003,1.32,6);
   for(const z of [.867,.371,-.297]){
     if(!p.lod||z>.8)stud(p,P(x+.03,z,.067),s.normal(x,z),.015,'brass');
   }
 }
 // 锻铁顶圈留真实孔，环边不越过放射面。
 const ring=(r,y,t)=>[r*sin(t*PI/4),y+s.H(-1),r*cos(t*PI/4)];
 const profile=[[.18,-.027],[.197,.026],[.114,.117],[.072,.127],[.072,.067],[.153,-.028]];
 for(let i=0;i<profile.length;i++){
   const [a,h]=profile[i],[q,k]=profile[(i+1)%profile.length];
   for(let j=0;j<count;j++){
     const x=-b+.25*j,v=x+.25;
     p.quad(ring(a,h,x),ring(a,h,v),ring(q,k,v),ring(q,k,x),i===2?1.3:.92,i===1?'bronze':'iron');
   }
 }
}
makers['11']=tower;
// ROF-12 留出真实空格。每片叶都有折脉，枝蔓随木条上下盘绕。
function trellis(p,s){
 const {P,width,b,line,random:r}=s;
 for(let j=0;j<8;j++){
   const z=-.898+j*.256;
   line(p,'oak',[-b,z],[b,z],.043,.058,.064,r(.82,1.14));
   if(!p.lod)for(let i=0;i<width*2;i++){
     const x=-b+.25+i*.5;
     cord(p,'twine',[P(x-.049,z-.047,-.046),P(x-.021,z-.036,.08),P(x+.025,z+.033,.08),P(x+.047,z+.048,-.05)],.008,.92,4);
   }
 }
 for(let i=0;i<width+1;i++){
   const origin=-b+.22+(width-.44)*i/width,off=r(0,TAU);
   const stem=(t)=>P(origin+.104*sin(t*9+off),t,.09+.035*cos(t*15+off));
   cord(p,'bark',range(20,j=>stem(j*.1-.96)),j=>.022-j*.00072,1.33,5);
   for(let j=0;j<(p.lod?6:12);j++){
     const a=stem((j/(p.lod?6:12))*1.72-.89),dir=(j%2?1:-1),k=r(.72,1.17);
     const x=clamp(a[0]+dir*r(.068,.154),-b+.077,b-.077);
     const d=[x,a[1]+r(.012,.086),a[2]+r(-.07,.086)];
     if(!p.lod)cord(p,'willow',[a,d],.008,.73,4);
     for(let l=0;l<3;l++){
       const angle=dir+.69*(l-1),tip=add(d,[.078*sin(angle)*k,r(-.012,.051),.089*cos(angle)*k]);
       tip[0]=clamp(tip[0],-b+.044,b-.044);
       leaf(p,d,tip,.042*k,r(.82,1.62),U,.39,'leaf');
     }
     if(j%5===1){
       cord(p,'willow',[d,add(d,[0,-.119,.033])],.009,.7,4);
       for(let z=0;z<3;z++)for(let v=0;v<3-z;v++){
         const center=add(d,[(v-(2-z)/2)*.044,-.099-z*.048,.023+r(-.026,.026)]);
         pin(p,'berry',offset(center,U,-.022),offset(center,U,.022),.029,r(.85,1.56),5,.021);
       }
     }
   }
 }
}
makers['12']=trellis;
// ROF-13 单跨锯齿：背墙是垂直采光带。压灰实板顺下坡泄入谷槽。
function sawWall(p,s){
 const {b,width,H,P,line}=s;
 const y0=datum+.089,y1=H(-1)-.093,z=-.948;
 for(const y of [y0,y1,(y0+y1)/2]){
   box(p,'iron',0,y,z,width,.057,.079,1.21);
   box(p,'zinc',0,y+.019,z-.038,width,.025,.031,.96);
 }
 for(let j=0;j<=width*3;j++){
   const x=lerp(-b+.024,b-.024,j/(width*3));
   box(p,j%3?'iron':'zinc',x,(y0+y1)*.5,z,.048,y1-y0+.083,.089,1.18);
   for(const y of [y0,y1])stud(p,[x,y,z-.041],[0,0,-1],.017,'bronze');
 }
 for(const x of [-b+.089,b-.089])beam(p,'iron',[x,y0,z],[x,y1-.03,z+.16],.055,.042,1.22);
 for(let j=0;j<5;j++){
   const a=j*PI/5,da=PI/5;
   skin(p,'zinc',2,1,(u,v)=>[lerp(-b,b,u),y0-.088*sin(a+v*da),z+.102-.097*cos(a+v*da)],.021,1.09,{back:'iron'});
 }
}
function saw(p,s){
 const {P,cover,width,b,H,line,random:r}=s;
 const y0=datum+.089,y1=H(-1)-.093;
 for(let i=0;i<width*3;i++){
   const x=-b+i/3;
   for(const j of [0,1]){
     const bottom=lerp(y0,y1,j/2),top=lerp(y0,y1,(j+1)/2);
     skin(p,'glass',1,1,(u,v)=>[x+.009+.315*u,lerp(bottom+.011,top-.011,v),-.953],
       (u,v,q)=>offset(q,Z,.027),j?'#fff6d1':'#cfe7ff',{back:'glass',sides:'glass',edge:1.38,under:1.13});
   }
 }
 cover(p,'iron',-b,b,-1,1,-.003,.046,.89,{nx:width*3,nz:3});
 for(let i=0;i<width*2;i++){
   const x=-b+i*.5;
   cover(p,'soot',x,x+.5,-1,1,.046,.052,r(.94,1.34),{nz:3,back:'iron',uv:(u,v)=>[(i%2+u)*.5,v]});
   line(p,'zinc',[x+.021,-1],[x+.021,1],.057,.04,.064,1.07);
   if(!p.lod)for(let j=0;j<6;j++){
     const u=r(.036,.397);
     const z=r(-.67,.91);
     cover(p,j%3?'soot':'zinc',x+u,x+u+r(.014,.062),z-.249,z,.048,.007,r(.65,1.44));
   }
 }
 for(const z of [-.96,.12,.93]){
   line(p,'iron',[-b,z],[b,z],.059,.054,.045,1.34);
   for(let j=0;j<width*2;j++)stud(p,P(-b+.047+j*.5,z,.086),s.normal(0,z),.017,'bronze');
 }
}
makers['13']=saw;

// ROF-14 内低外高的压边只放在平屋的上沿，连续横铺不重复砌女儿墙。
function paving(p,s){
 const {P,b,width,cover,line,random:r}=s;
 cover(p,'pitch',-b,b,-1,1,.017,.079,1,{nx:width*3,nz:5,back:'rock'});
 for(let j=0;j<5;j++){
   const z=.8-.4*j;
   const edges=[-b,...range(width*2+(j%2)-1,i=>-b+.5*(i+1)-.25*(j%2)),b];
   for(let i=0;i<edges.length-1;i++){
     const x0=edges[i],x1=edges[i+1],w=x1-x0,x=x0+w*.5;
     const h=r(.073,.083);
     const contour=[[-.5,.426],[-.468,.485],[.439,.485],[.5,.344],[.5,-.436],[.41,-.49],[-.43,-.49],[-.5,-.421]];
     const ring=(k,y)=>contour.map(([u,v])=>P(x+u*(w-.009)*k,z+.4*v*k,y));
     const A=ring(.946,h),B=ring(1,h-.012);
     plate(p,j%3===0&&i===1?'lime':'rock',A,ring(.943,.009),r(.86,1.18),{sides:'rock',uv:contour.map(([u,v])=>[.5+u,.5+v])});
     for(let j=0;j<8;j++){
       const k=(j+1)%8;
       p.quad(A[j],B[j],B[k],A[k],j%2?.93:1.32,'rock');
       p.quad(B[j],offset(B[j],U,-.052),offset(B[k],U,-.052),B[k],.64,'rock');
     }
   }
 }
 for(let j=0;j<width*2;j++){
   const x=-b+.25+.5*j;
   box(p,'rock',x,s.H(-.9)+.116,-.908,.496,.158,.167,.97,.016);
   box(p,'lime',x,s.H(-.9)+.211,-.893,.495,.063,.206,1.03,.011);
 }
 for(const x of [-b+.091,b-.091])for(let i=0;i<3;i++){
   if(!p.lod)clod(p,P(x+r(-.04,.04),r(-.816,-.747),.082),[.052,.031,.041],r(.84,1.36),r,{mat:'salt',n:5});
 }
}
makers['14']=paving;
// ROF-15 裂面板岩逐行掩压，少量鱼尾形缺口。外沿深檐下两条尖券石肋留飞扶壁受口。
function lancet(p,s){
 const {b,width,cover,lap,random:r,P}=s;
 cover(p,'pitch',-b,b,-1,1,.017,.098,1,{nx:width*3,nz:15,back:'rock'});
 for(let j=0;j<9;j++){
   const end=1-2*j/9,start=end-2/9;
   const n=width*3+j%2;
   for(let i=0;i<n;i++){
     const x0=-b+i*width/n,x1=x0+width/n,c=(x0+x1)*.5;
     const z=end+(j?lap:0)-r(.003,.014),d=r(.019,.061);
     const f=(u,v)=>{
       const tip=max(0,abs(u-.5)*2-.69)*3.22;
       const toe=z-d*tip-(j%3&&i%3===1?.017*sin(PI*u):0);
       return P(lerp(x0+.003,x1-.003,u),lerp(toe,start,v),.077-.036*v+.006*cos(5*u));
     };
     skin(p,'slate',p.lod?2:5,3,f,.037,r(.75,1.36),{sides:'lead',edge:1.34,back:'slate'});
   }
 }
 for(const x of [-b+.052,b-.052])for(let i=0;i<10;i++){
   const z=1-.2*i;
   cover(p,i%4?'rock':'lime',x-.051,x+.051,z-.2,z,.138,.241,r(.94,1.24),{nz:2,sides:'rock'});
   if(!p.lod&&i%2===0)stud(p,P(x,z-.095,.139),s.normal(x,z-.095),.02,'bronze');
 }
}
makers['15']=lancet;
