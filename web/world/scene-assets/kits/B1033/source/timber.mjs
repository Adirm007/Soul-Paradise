import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {ShapeUtils,Vector2} from '/three.module.js';
import {section,keyOf,wallProfile,top,gate,jamb,head,foot,footing,capRail,nail,wedge,lintel} from './wall-core.mjs';
// 半圆木的内芯顶底压平，前面和背面分别展开。截面另取整枚年轮，朝向与表皮顺纹相交。
export function logRows(b,l,r,base,high,count,seed){
 const dy=(high-base)/count,W=r-l;
 for(let j=0;j<count;j++){
  const y=base+dy*(j+.5),t=.88+roll(j,seed,49)*.37;
  const path=[[-.075,-.50],[.075,-.50],[.103,-.44],[.134,-.32],[.153,-.11],[.153,.069],[.14,.29],[.106,.438],[.073,.5],[-.073,.5],[-.103,.443],[-.137,.303],[-.153,.10],[-.151,-.102],[-.135,-.32],[-.103,-.45]];
  // 在榫口上留一道可见的刻槽。相邻圆木下舌嵌进去，最上和最下一根仍收平。
  if(j<count-1)path.splice(9,0,[.037,.5],[.031,.252],[-.031,.252],[-.037,.5]);
  if(j>0)path.splice(1,0,[-.033,-.50],[-.027,-.728],[.027,-.728],[.033,-.50]);
  const faces=ShapeUtils.triangulateShape(path.map(q=>new Vector2(...q)),[]);
  const point=(x,k)=>[x,y+dy*path[k][1],path[k][0]];
  const tex=(j+seed)%3?'walk':'grain';
  const u0=roll(j,seed,2)*.16,v0=roll(j,seed,7)*.64;
  for(let i=0;i<path.length;i++){
   const k=(i+1)%path.length,n=[0,path[i][0]-path[k][0],path[k][1]-path[i][1]];
   const v=a=>v0+(.50+path[a][1])*.292;
   const u1=u0+Math.min(.838,W*(tex==='walk'?.252:.37));
   const dark=Math.max(.35,1-.43*(Math.abs(path[i][1]+path[k][1])**2));
   b.face(tex,[point(l,i),point(r,i),point(r,k),point(l,k)],n,t*dark,[[u0,v(i)],[u1,v(i)],[u1,v(k)],[u0,v(k)]]);
  }
  for(const s of both){
   const x=s<0?l:r;
   const uv=path.map(([z,h])=>[.48+z*2.59+.052*sin(seed+j),.51+h*.61]);
   for(const tri of faces)b.face('end',tri.map(i=>point(x,i)),[s,0,0],t*1.15,tri.map(i=>uv[i]));
   // 背后的夹缝可见麻絮。细绳不伸进相邻端的装配面。
   const z=s*.111;
   b.cyl('cord',[(l+r)/2,y+dy*.414,z],.011,W-.003,6,.89,0);
   for(let q=0;q<Math.floor(W*2.6);q++){
    const u=(q+.24)*.378+l+(j%2)*.049;
    b.tube('cord',[[u,y+dy*.42,z],[u+.047,y+dy*.417,s*.126],[u+.109,y+dy*.385,s*.135],[u+.14,y+dy*.39,s*.127]],.004,4,1.13);
   }
  }
 }
}
// 竖纹固定在板面。每一组钉位由板边向内求出，不会落在两块板的缝里。
export function vertical(b,l,r,base,high,seed,{riser=false,header=false,narrow=false,peel=false}={}){
 const W=r-l,H=high-base,m=Math.max(2,Math.round(W/.173));
 const ratios=Array.from({length:m},(_,j)=>.69+roll(j,seed,43)*.71);
 const sum=ratios.reduce((a,v)=>a+v,0);
 b.box('nut',[(l+r)/2,base+H/2,0],[W,H,.104],0,.68);
 const xs=[];let x=l;
 for(let j=0;j<m;j++){
  const w=W*ratios[j]/sum,xc=x+w/2;
  xs.push(xc);
  for(const s of both){
   let h=H;
   if(peel&&s===1&&Math.abs(xc)<.29){
    h=.35+.43*roll(j,15);
    b.box('walk',[xc,high-h/2,s*.066],[w-.004,h,.034],.003,1.13,1);
    b.shape('ash',[[x+.003,high-h+.013],[x+w-.004,high-h+.016],[x+w-.03,high-h-.113],[xc+.008,high-h-.036],[x+.04,high-h-.169]],2,.049,.087,0,1.11,1);
    continue;
   }
   const width=w-(j===0||j===m-1?.003:.005);
   const shade=.68+roll(j,seed+s,77)*.45;
   const a=s*(.069+roll(j,seed+s)*.005);
   b.box(j%4?'ash':'walk',[xc,base+h/2,a],[width,h,.044],.003,shade,1);
   if(!header&&w>.147&&(j+seed)%3===0){
    b.box('nut',[x+.034,high-.09,a+s*.022],[.006,.178,.004],0,.64,1);
   }
  }
  x+=w;
 }
 const heights=riser?[base+.065,high-.078]:header?[high-.079]:[high-.108,base+.056];
 for(const [i,y] of heights.entries()){
  const s=riser||header?1:i===0?1:-1;
  b.box('grain',[(r+l)/2,y,s*.118],[W,.116,.067],.004,.91+i*.16,0);
  for(const xc of xs)nail(b,xc,y+(i?-.015:.013),s*.153,s);
 }
 if(!riser&&!header&&W>.29){
  const dir=seed%2?1:-1,s=-1;
  const a=[(dir===1?l:r)+dir*.072,base+.123,-.133],c=[(dir===1?r:l)-dir*.072,high-.113,-.133];
  b.beam('nut',a,c,.11,.072,.005,1.34);
  for(const pt of [a,c])nail(b,pt[0],pt[1],-.172,-1,true);
  b.box('nut',[(r+l)/2,high-.055,-.119],[W,.109,.069],.003,1.16);
 }
}
export function wallA(k,i,o={}){
 const L=o.length??[0,1,2,.5,1][i],l=-L/2,r=L/2,v=o.variant??1;
 if(!['03','04'].includes(k))throw RangeError(k);
 return section(k,keyOf(k,'A',i),L,(g,B,p)=>{
  const [base,waist,body,cap]=B;
  if(i===4){capRail(cap,l,r,k,v);g.userData.portY=top;mount(g,'seat',[0,top,0],[0,-1,0]);return}
  footing(base,l,r,k,v);
  if(k==='03'){
   logRows(waist,l,r,foot,p.sill,4,v);
   logRows(body,l,r,p.sill,top,9,v+4);
  }else{
   vertical(waist,l,r,foot,p.sill,v,{riser:true});
   vertical(body,l,r,p.sill,top,v);
  }
  mount(g,'cap',[0,top,0]);if(o.crown)capRail(cap,l,r,k,v);
 },o);
}
