// 共用编枝。每行过桩时换到相反一面，转弯处的横截面随枝条转向。
import {Pen,PI,TAU,sin,cos,range,lerp,unit,offset,sub,add,at,scale,both,U,X,Z,cord,pin,tube,leaf,stud,hoop,clod} from './brush.mjs';
export function pole(p,a,b,r,shade=1,m='bark',segments=8,cut=true){
 const d=unit(sub(b,a));
 const points=[a,at(a,b,.39),at(a,b,.93),b].map((q,i)=>[...q,r*[1,.91,.93,.84][i]]);
 tube(p,points,shade,{mat:m,n:p.lod?5:segments,tip:cut?'rings':true,u:Math.min(1,5.1*r),v:.73});
 if(!p.lod&&r>.054){
   const t=offset(b,d,-.088);
   cord(p,'willow',[offset(t,Z,r*.86),add(t,[r*.47,-.027,r*1.11])],r*.146,1.15,5);
 }
}
export function bind(p,q,axis,r,n=3,w=.013,shade=1){
 const normal=unit(axis),x=unit(Math.abs(normal[1])<.9?[0,1,0]:[1,0,0]);
 const v=unit([normal[1]*x[2]-normal[2]*x[1],normal[2]*x[0]-normal[0]*x[2],normal[0]*x[1]-normal[1]*x[0]]);
 const m=p.lod?6:10;
 const pts=range(m*n+1,i=>offset(offset(offset(q,normal,(i/m-n/2)*w*1.89),x,r*cos(i*TAU/m)),v,r*sin(i*TAU/m)));
 cord(p,'twine',pts,w,shade,p.lod?3:5);
 if(!p.lod)cord(p,'twine',[add(q,[-r*.53,-w*n,r*.88]),offset(q,Z,r+w),add(q,[r*.54,w*n,r*.91])],w*.83,shade*.7,4);
}
export function weave(p,{length=2,rows=10,n=8,y=.16,spacing=.082,slope=0,start=0,r,point,diagonal=0,stakes=true,depth=.046,rad=.029,phase=0,tips=false,seed=0}){
 const base=t=>start+slope*t,at=(t,h,z)=>point(t,base(t)+h,z);
 if(stakes)for(let i=1;i<n;i++){
   const t=i/n,top=y+spacing*(rows-.22)+(tips?r(.018,.117):.04),q=at(t,top,0);
   pole(p,at(t,Math.max(.02,y-.097),0),q,.026,r(.79,1.26),'willow',6);
   if(tips&&i%2){
     const x=at(t,top-.12,0),b=at(t+r(.025,.053),top+r(0,.09),-.034);
     cord(p,'bark',[x,b],j=>j?.008:.018,1.32,5);
     if(!p.lod)leaf(p,at(t+.013,top-.043,-.013),offset(b,Z,.025),.027,.9,U,.23,'leaf');
   }
 }
 const samples=p.lod?2:4;
 for(let j=0;j<rows;j++){
   const sign=(j+phase)%2?1:-1,offset0=r(-.006,.006),w=rad*r(.76,1.103);
   const h=t=>y+j*spacing+offset0+diagonal*(t-.5)+.011*sin(TAU*t*(1+j%3)+j+seed);
   const q=t=>at(t,h(t),depth*sign*cos(t*n*PI));
   const pts=range(n*samples+1,i=>q(i/(n*samples)));
   cord(p,j%3===1?'bark':'willow',pts,i=>w*(1-.19*i/(n*samples)),r(.85,1.29),p.lod?4:6);
   if(!p.lod&&j%3!==1){
     const t=sign>0?.013:.023;
     cord(p,'willow',pts.map((a,i)=>offset(a,U,w*.84+.005*sin(i*.57))),w*.31,r(.96,1.42),4);
   }
   if(tips&&j===rows-1)for(let i=1;i<n;i+=3){
     const t=(i+.37)/n,a=q(t),b=at(t+.04,h(t)+r(.066,.16),.039);
     cord(p,'willow',[a,at(t+.016,h(t)+.06,.012),b],j=>.016-j*.005,.86,4);
   }
 }
}
