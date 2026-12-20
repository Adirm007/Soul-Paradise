// 双层折叶。背面、厚边和叶脉都在物件空间，近景没有透明色带。
import {range,TAU} from '../geo/pixel.mjs';
import {add,at,scale,radial,up,color,pick,rail,capsule,clod,plusY} from './builder.mjs';
const {sin,cos}=Math;
function ribbon(p,rows,ink,mat='leaf',th=.003){
 const n=rows.length-1;
 for(let j=0;j<n;j++){
   const a=rows[j],b=rows[j+1];
   const level=.57+.66*j/n;
   for(let i=0;i<2;i++){
     const u=i*.5,v=u+.5,y=j/n,z=(j+1)/n;
     const pts=[a[i],a[i+1],b[i+1],b[i]];
     const tex=[[u,y],[v,y],[v,z],[u,z]],tint=color(ink,level*(i?.98:1.24));
     p.face(mat,pts,tint,tex);
     p.face(mat,pts.map(pt=>plusY(pt,-th)),color(ink,level*.48),tex);
   }
   for(const i of [0,2])p.quad(a[i],b[i],plusY(b[i],-th),plusY(a[i],-th),color(ink,level*1.25),mat);
 }
 for(const a of [rows[0],rows.at(-1)])for(let j=0;j<2;j++)p.quad(a[j],a[j+1],plusY(a[j+1],-th),plusY(a[j],-th),ink,mat);
}
function frond(p,r,n,axis,w,ang,c,mat='leaf',fold=.008){
 const rows=range(n+1,j=>{
   const t=j/n,o=axis(t),dir=radial(ang+.31*sin(t*5),w(t));
   const g=fold*(.2+.8*sin(t*3));
   return [add(o,dir),plusY(o,g),add(o,scale(dir,-1))];
 });
 ribbon(p,rows,c,mat);return rows;
}
function kelp({p,f,r,a,thin,young,exposed,dry,far}){
 const low=exposed||dry,n=young?3:thin?4:7;
 for(let i=0;i<n;i++){
   const ang=a+i*2.399,drift=radial(ang,.094),h=r(.267,.492),sway=r(.044,.113);
   const axis=t=>add(scale(drift,sin(t*2.3)),[sway*sin(t*6.7+ang)*t,.009+h*(low?.118*sin(t*2.9):.87*t+.061*sin(t*6)),t*(low?.331:.172)+.047*sin(t*7)*t]);
   const ink=['#70925c','#b3aa43','#519076','#88b695'][i%4];
   const rows=frond(p,r,far?4:8,axis,t=>.007+.037*sin(t*3.03)*(.82+.18*cos(t*22)),ang*.29,ink);
   if(!far){
     const o=rows[3+i%4][2];
     capsule(f,o,[.018,.024,.021],i%2?'#bac458':'#cd9839',r,{mat:'fruit'});
     if(!thin)rail(f,rows.map(v=>v[1]),.0032,'#92a460','leaf',4);
   }
 }
 clod(p,[0,.014,0],[.069,.014,.054],'#536541',r,{mat:'moss'});
}
function lichen({p,f,r,a,thin,young,far}){
 const n=young?4:thin?6:10;
 for(let i=0;i<n;i++){
   const ang=i*TAU/n+a,l=r(.095,.189),s=r(.033,.067),h=r(.027,.075);
   const axis=t=>radial(ang,t*l,.009+.013*(i%2)+h*t**3);
   frond(p,r,far?3:6,axis,t=>s*(.16+.79*sin(t*2.61))*(1+.25*sin(t*15+i)),ang+Math.PI/2,
     ['#bdc590','#84a497','#d8d39a','#a9b9a6'][i%4],'moss',.011);
   if(!far&&i%2===0){
     const o=plusY(axis(.67),.014);
     capsule(f,o,[.022,.008,.019],'#b46238',r,{mat:'husk'});capsule(f,plusY(o,.008),[.013,.006,.011],'#733a31',r);
   }
 }
 clod(p,[0,.013,0],[.053,.013,.047],'#818873',r,{mat:'moss'});
}
function wool({p,f,r,a,thin,young,dry,far}){
 for(let i=0;i<(thin?6:10);i++){
   const ang=a+i*2.39;
   frond(p,r,3,t=>radial(ang,.154*t,.007+.091*t+.027*sin(4*t)),t=>.006+.019*sin(3.12*t),ang+Math.PI/2,'#87936c');
 }
 const count=young?1:thin?2:3;
 for(let i=0;i<count;i++){
   const o=radial(a+i*2.094,.091,r(.254,.389)),stem=at([0,0,0],o,.58);
   rail(p,[[0,0,0],add(stem,[-.021,0,.017]),o],[.011,.008,.006],'#a4a275','chalk',5);
   const n=thin?6:8;
   for(let j=0;j<n;j++){
     const ang=a+TAU*j/n;
     frond(p,r,3,t=>add(o,radial(ang,t*.071,.004+.026*sin(t*2.43))),t=>.004+.018*sin(t*2.98),ang+Math.PI/2,j%2?'#dcd9c4':'#fcf3e3','petal',.004);
     if(!far&&!dry)capsule(f,add(o,radial(ang,.026,.027)),.014,'#fff7e8',r,{n:4});
   }
   capsule(p,plusY(o,.029),[.023,.024,.024],'#e9bc58',r,{mat:'husk'});
 }
}
function rush({p,f,r,a,thin,young,dry,far}){
 for(let i=0;i<(young?5:thin?8:14);i++){
   const ang=a+i*2.39,h=r(.285,.603)*(dry?.66:1),bend=r(.063,.181);
   const path=range(5,j=>radial(ang,.031+(j/4)**1.8*bend,h*j/4));
   const c=pick(r,['#9d9e51','#718346','#a99f4c','#57815c']);
   const n=far?4:6;
   rail(p,path,[.011,.011,.009,.008,.007],c,'fruit',n,{tip:false});
   if(!far){
     const end=path.at(-1);
     rail(f,[plusY(end,-.008),end],[.004,.0043],'#4b4833','chalk',n);
     if(i%3===0)for(let j=0;j<5;j++){
       const v=add(path[3],radial(ang+j*2.39,r(.009,.036),r(.021,.067)));
       rail(f,[path[3],v],.0037,'#9a723c','chalk',4);
       capsule(f,v,[.011,.021,.012],j%2?'#bd8741':'#74412b',r,{mat:'husk',n:5});
     }
   }
 }
}
export const forms={22:kelp,23:lichen,30:wool,36:rush};
