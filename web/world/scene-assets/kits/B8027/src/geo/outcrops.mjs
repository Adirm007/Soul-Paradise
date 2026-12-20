// 地貌特写。D1 的基岩接地基，D4 的每个独立落脚点都接 y=0。
import {range,TAU} from './pixel.mjs';
import {add,at,scale,radial,up} from './builder.mjs';
import {stone,round,slab,cobble,flake,breakage,grit,hollow,bankRidge,cord,chip,localPen} from './forms.mjs';
const {sin,cos}=Math;
function shell(p,r,a,b,x,y,z,s){
  hollow(p,r,[x,y,z],up,[1,0,0],s,.77,s*.52,[a[3],b[3],b[5],a[3],a[0]],8);
}
function strand({p,r,a,b,loose,far}){
 for(let k=0;k<3;k++){
   const line=range(13,j=>{
     const t=j/12,bow=sin(t*Math.PI);
     return [(t-.5)*.79,.178*(k-1)-bow*.087,.046+bow*.101,(.047+bow*(loose?.068:.17))*(k===1?1:.65)];
   });
   const rows=bankRidge(p,line,0,[a[1],a[3],a[5],a[6],a[4],a[3],a[2]]);
   for(let i=2;i<12;i+=far?4:2){
     const [x,y,z]=rows[i].path[3];
     shell(p,r,a,b,x,y-.007,z,.022+.002*i);
   }
 }
}
function granite({p,r,a,b,loose,far}){
 for(let i=0;i<5;i++){
   const [x,,z]=radial(i*2.39,i?.223:0),h=(i?.236:.482)*(loose?.59:1);
   const base=[x,0,z],sz=i?.168:.233;
   const {rings}=stone(p,r,base,sz,h,sz*.89,a[i%3+4],{n:far?7:10,profile:round,yaw:i,cap:b[i%3+2],rock:[a[2],a[4],a[5],b[2]],rough:.078});
   if(!far)for(let j=0;j<10;j++){
     const v=rings[3][j];
     if(j%3===2){
       cord(p,[rings[1][j],rings[2][j],rings[3][j]],a[1],.007,4);
       continue;
     }
     stone(p,r,add(v,[0,-.024,0]),.048,.052,.045,b[2+j%3],{profile:cobble,n:5});
   }
 }
}
function reef({p,r,a,b,loose,far}){
 for(let i=0;i<6;i++){
   const pos=radial(i*TAU/6,.215),h=(.156+.044*(i%3))*(loose?.65:1);
   const {hi}=stone(p,r,pos,.176,h,.161,a[4],{profile:slab,n:8,cap:a[6],rock:[a[1],a[4],a[5]]});
   const center=add(pos,[0,h,0]);
   hollow(p,r,center,up,[1,0,0],.064,.82,.028,[a[5],a[6],a[7],a[3],a[0]],9);
   if(!far)for(let j=0;j<5;j++){
     const [x,y,z]=at(center,hi[j],.79);
     shell(p,r,a,b,x,y-.004,z,r(.016,.028));
   }
 }
}
function tundra({p,r,a,b,loose,far}){
 for(let i=0;i<7;i++){
   const [x,,z]=radial(i*2.4,i?.24:0),h=(i?.198:.338)*(loose?.58:1);
   stone(p,r,[x,0,z],.161,h,.153,a[4],{profile:breakage,n:6,cap:a[6],rock:[a[1],a[3],a[5]],yaw:i*.78,slope:[.311,.07]});
   const pt=[x-.054,0,z-.068];
   stone(p,r,pt,.046,h*1.18,.062,b[4],{profile:flake,n:5,cap:b[5],mat:'polish',lean:[-.059,.047]});
   if(!far)for(let j=0;j<5;j++){
     const q=add([x,0,z],radial(1.8+j*.39,.147));
     stone(p,r,q,.043,.068,.034,b[j%3],{profile:cobble,n:5});
   }
 }
}
function cones({p,r,a,b,loose,far,f}){
 const ice=f.key==='floe',count=far?7:ice?11:19;
 for(let i=0;i<count;i++){
   const d=Math.sqrt(i/count)*.282,[x,,z]=radial(i*2.396,d);
   const h=(.64-d*1.63)*r(.73,1.07)*(loose?.64:1),s=ice?.118:.083;
   const o=[x,0,z],lean=[x*.19+.046,z*.2];
   const {rings}=stone(p,r,o,s,h,ice?s*.61:s*.88,ice?a[6]:b[3],{profile:ice?[[0,.94],[.56,1],[1,.61]]:[[0,.94],[.72,1],[.82,.94],[1,.1]],n:ice?5:6,
     rough:.05,chip:.06,cap:ice?a[8]:b[5],lean,mat:'polish',rock:ice?[a[3],a[6]]:[b[1],b[2],b[4]],slope:[ice?.22:.041,.026]});
   if(ice&&!far){
     const shell=(j,k)=>at(o,rings[j][k],1.018),u=shell(1,0),v=shell(1,1);
     p.quad(u,v,shell(2,1),shell(2,0),a[7],'ice.face');
     for(let j=0;j<3;j++)stone(p,r,at(u,v,.19+j*.28),.012,.021,.012,b[4],{n:5,profile:grit});
   }
   if(!ice)stone(p,r,o,.105,h*.43,.096,a[i%3+2],{profile:breakage,n:5,rough:.147});
 }
}
function tafoni({p,r,a,b,loose,far}){
 for(let i=0;i<3;i++){
   const x=(i-1)*.236,z=sin(i*2.2)*.087,h=(i===1?.541:.331)*(loose?.58:1);
   stone(p,r,[x,0,z],.164,h,.179,a[5],{profile:[[0,1],[.19,.7],[.33,.58],[.51,.75],[.646,.93],[.78,.92],[.9,1],[1,.95]],
     n:far?7:10,rock:[a[3],a[3],a[4],a[5],a[4],a[6],a[7]],rough:.071,chip:.046,cap:a[6]});
   for(let j=0;j<(far?2:7);j++){
     const ang=(j-2.8)*.61,dir=radial(ang);
     const o=add([x,h*(j%2?.32:.51),z],scale(dir,j%2?.09:.12));
     hollow(p,r,o,dir,radial(ang+Math.PI/2),j%2?.029:.037,.83,.019,[a[2],a[5],a[6],a[3],a[0]],7);
   }
 }
}
function copper({p,r,a,b,loose,far}){
 for(let i=0;i<5;i++){
   const x=(i-2)*.134,z=sin(i*1.97)*.1,h=(.442-Math.abs(x)*.82)*(loose?.56:1);
   const {rings}=stone(p,r,[x,0,z],.116,h,.174,a[4],{profile:breakage,n:7,cap:a[5],lean:[.035,.025],rock:[a[1],a[3],a[5]]});
   for(let j=0;j<7;j+=far?4:2){
     const v=rings.map(l=>l[j]);cord(p,v,b[2],.026,5);
     cord(p,v.map(t=>add(t,scale(radial(j*TAU/7),.017))),a[6],.012,5,{mat:'copper'});
     stone(p,r,v[2],.029,.053,.028,b[4],{profile:grit,n:5});
   }
 }
}
function fibres({p,r,a,b,loose,far,f}){
 const reed=f.key==='sedge',h=loose?.107:.232;
 for(let i=0;i<4;i++){
   const v=radial(i*1.57,.143);
   stone(p,r,v,.194,h,.184,a[3+i%2],{profile:cobble,n:7,cap:a[4+i%2]});
 }
 for(let i=0;i<(far?6:reed?22:15);i++){
   const ang=i*2.39,d=r(.2,.366),dir=radial(ang);
   const path=range(9,j=>{
     const t=j/8,s=sin(Math.PI*t);
     return add(scale(dir,(2*t-1)*d),radial(ang+1.57,.079*sin(i+t*6.3),(reed?.013:.019)+h*1.07*s));
   });
   const radius=reed?.013:.019;
   cord(p,path,b[2+i%3],radius,5);
   if(!reed){
     const q=add(path[5],[.022,.053,.034]);cord(p,[path[3],q],b[3],.027,6);
     hollow(p,r,q,up,[1,0,0],.033,.89,.017,[b[2],b[3],b[5],b[2],a[0]],7);
   }else if(i%2){
     const q=add(path[5],[.038,h*.69,.046]);
     cord(p,[path[5],q],b[4],.009,5,{fade:.55});
   }
 }
}
function lava({p,r,a,b,loose,far}){
 for(let i=0;i<7;i++){
   const x=(i-3)*.093;
   const line=range(12,j=>{
     const t=j/11,s=sin(t*Math.PI);
     return [x+.057*sin(t*5.3+i*.39),.704*(t-.5),.032+.038*s,(.063+.174*s*(1+cos(i*.94)*.54))*(loose?.55:1)];
   });
   bankRidge(p,line,0,[a[1],a[2],a[3],a[5],a[4],a[2],a[1]],{lean:.16});
 }
 for(let j=0;j<(far?6:12);j++){
   const pos=radial(j*2.39,.339);
   stone(p,r,pos,.066,r(.058,.127),.065,a[3+j%2],{profile:breakage,n:5,rough:.21,slope:[.39,.18],cap:a[5]});
 }
}
const beds={granite,strand,reef,tundra,floe:cones,tafoni,verdigris:copper,sedge:fibres,druse:cones,hypha:fibres,ropeflow:lava};
export function mass(p,ctx,r,loose=false){
 const {f,far}=ctx,scaleY=loose?.88:1;
 const brush=localPen(p,([x,y,z])=>[x*.94,y*scaleY,z*.94]);
 beds[f.key]({p:brush,f,r,a:f.rock,b:f.accent,loose,far});
 if(!far)for(let i=0;i<(loose?24:13);i++){
   const [x,,z]=radial(i*2.394,r(.306,.423));chip(p,r,f,x,z,r(.016,.052),0,i);
 }
}
