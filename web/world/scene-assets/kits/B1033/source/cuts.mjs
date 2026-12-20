import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {section,keyOf,wallProfile,frame01,openEnds,top,gate,jamb,head,foot,footing,capRail,nail,wedge,lintel} from './wall-core.mjs';
import {slot} from './flight.mjs';
import {logRows,vertical} from './timber.mjs';
import * as market from '../../B505/assets.mjs';
const log=(...args)=>logRows(...args);
export function opening(k,i,o={}){
 const p=wallProfile(k),code=keyOf(k,'C',i),label=i<3?'jamb':i===3?'door-head':i===4?'apron':'window-head';
 const len=i<=2?jamb:gate;
 const g=section(k,code,len,(g,B)=>{
  const [base,waist,frame,headBeam]=B,l=-len/2,r=len/2,v=o.variant??1;
  g.userData.purpose=label;
  if(i<=2){
   const s=i===1?1:-1;
   if(k==='01'){
    const original=frame01(len,o),wood=original.getObjectByName('frame');
    // 立边板仅覆盖框内，石脚和顶部的端面仍须封闭。
    if(wood)openEnds(wood,len,s===-1,s===1);
    g.add(original);
   }
   else{
    footing(base,l,r,k,v);
    if(k==='03'){
     log(waist,s===1?l:l+.035,s===1?r-.035:r,foot,p.sill,4,v);
     log(frame,s===1?l:l+.035,s===1?r-.035:r,p.sill,top,9,v+4);
    }else{
     vertical(waist,s===1?l:l+.035,s===1?r-.035:r,foot,p.sill,v,{riser:true});
     vertical(frame,s===1?l:l+.035,s===1?r-.035:r,p.sill,top,v,{narrow:true});
    }
    if(o.crown)capRail(headBeam,l,r,k,v);
   }
   // 仅加固墙洞切边。安装线以内没有框、扇、窗芯、门槛或隐含地面。
   const x=s*(r-.039),D=k==='03'?.343:k==='04'?.324:.348;
   for(const [lo,hi,b] of [[foot,p.sill,waist],[p.sill,top,frame]]){
    b.box('nut',[x,(hi+lo)/2,0],[.078,hi-lo,D],.003,1.24,1);
    for(const f of both){
     b.box('iron',[x,lo+.082,f*D/2],[.076,.093,.014],.002,1.28);
     nail(b,x,lo+.082,f*(D/2+.009),f,true);
    }
   }
   for(const f of both){
    frame.shape('nut',[[s*(r-.08),1.876],[s*(r-.08),2.20],[-s*(r-.011),2.20]],2,f*.144-.018,f*.144+.018,.003,1.15,1);
    wedge(frame,x,2.175,f*(D/2+.011),f,.060);
   }
   mount(g,'reveal',[s*r,0,0],[s,0,0]);mount(g,'head-line',[s*r,head,0],[s,0,0]);
   mount(g,'sill-line',[s*r,p.sill,0],[s,0,0]);
  }else if(i===4){
   footing(base,l,r,k,v);
   if(k==='01'){
    waist.box('nut',[0,.243,0],[len,.126,.293],.003,1.15);
    waist.box('plaster',[0,.563,0],[len,.531,.22],0,1.05);
    for(const f of both){
     waist.box('nut',[0,.564,f*.129],[.083,.532,.066],.004,1.19);
     for(const s of both){
      waist.beam('nut',[s*.046,.327,f*.136],[s*.607,.805,f*.136],.079,.052,.004,1.29);
      nail(waist,s*.523,.739,f*.164,f);
     }
    }
    waist.box('nut',[0,.879,0],[len,.148,.299],.003,1.25);
   }else if(k==='03')log(waist,l,r,foot,p.sill,4,v);
   else vertical(waist,l,r,foot,p.sill,v,{riser:true});
   waist.box(k==='04'?'ash':'grain',[0,p.sill-.03,0],[len,.06,.348],.004,1.12);
   mount(g,'sill',[0,p.sill,0]);g.userData.clearTop=p.sill;
  }else{
   g.userData.portY=head;
   const thick=k==='03'?.334:.301;
   lintel(frame,0,head,0,len,thick,k==='04'?'grain':'nut');
   if(k==='01'){
    frame.box('plaster',[0,2.355,0],[len,.064,.22],0,.92);
    frame.box('nut',[0,2.442,0],[len,.113,.298],0,1.18);
    frame.box('nut',[0,2.529,0],[len,.062,.322],0,.92);
   }else if(k==='03')log(frame,l,r,head+.124,top,1,v+11);
   else vertical(frame,l,r,head+.124,top,v,{header:true});
   for(const f of both){
    const studs=i===3?[-.49,.49]:[-.534,0,.534];
    for(const x of studs){
     frame.box(i===3?'iron':'nut',[x,2.389,f*(thick/2+.006)],[i===3?.056:.074,.307,.025],.003,1.18);
     for(const y of [2.28,2.493])nail(frame,x,y,f*(thick/2+.019),f,true);
    }
    if(i===5)frame.box('grain',[0,2.234,f*(thick/2+.006)],[len,.039,.038],.004,1.03);
   }
   if(o.crown){
    if(k==='01')g.add(market.WAL_01A_4({length:len,openA:!!o.openA,openB:!!o.openB,variant:v}));
    else capRail(headBeam,l,r,k,v);
   }
   mount(g,'soffit',[0,head,0],[0,-1,0]);
  }
 },o);
 return g;
}
// 低墙和露芯断面都保留从左到右的实体墙脚。断口的木丝、填心与断榫分开造型。
function laths(b,l,r,y0,y1,z,seed){
 for(let j=0;j<5;j++){
  const x=l+(j+.5)*(r-l)/5;
  b.cyl('ash',[x,(y0+y1)/2,z],.015,y1-y0,6,.87,1);
 }
 const rows=Math.floor((y1-y0)/.055);
 for(let j=0;j<rows;j++){
  const y=y0+(j+.5)*(y1-y0)/rows;
  const path=Array.from({length:7},(_,q)=>[l+(r-l)*q/6,y+.022*(roll(j,q,seed)-.5),z+((j+q)%2?-.02:.02)]);
  b.tube('grain',path,.014,5,.98+.22*roll(j,0,seed));
 }
}
function fractured(B,p,W,kind,v){
 const [base,low,b]=B,k=p.key,a=-W/2,c=W/2;
 const first=kind===1;
 const h=x=>first?Math.min(top,.53+2.60*(c-x)/W+.134*sin(x*16)+.061*cos(x*32)):.573+.147*sin(x*4.5+v)+.086*cos(x*14+2);
 const color=k==='04'?'ash':k==='03'?'walk':'plaster';
 const D=k==='01'?.107:k==='03'?.119:.082;
 // 斜向崩掉的两层面皮。背面略高，留出灌浆和草筋的真实宽度。
 const m=first?14:17;
 const path=Array.from({length:m+1},(_,i)=>{
  const x=c-i*W/m;return [x,h(x)-.016*roll(i,v)];
 });
 const poly=[[a,foot],[c,foot],...path];
 const visible=first?b:low;
 visible.shape(k==='01'?'sand':'nut',poly,2,-D+.02,D-.026,0,.78);
 if(k==='01'){
  for(const s of both){
   const q=path.map(([x,y],i)=>[x,Math.max(foot+.077,y-(s===1?.169:.043)-.138*roll(i,v+s))]);
   visible.shape('plaster',[[a,foot],[c,foot],...q],2,s*(D-.017)-.018,s*(D-.017)+.018,.002,s===1?1.09:.96);
   visible.box('nut',[0,.243,s*.126],[W,.118,.059],.003,1.16);
  }
  laths(visible,a+.021,c-.021,foot,.35,.082,v);
  for(let i=1;i<m;i+=2){
   const [x,y]=path[i];
   visible.beam('ash',[x,y-.119,.061],[x+.056,y+.039,.064],.027,.032,.002,.91);
  }
  if(first){
   // 断榫旁露出拧断的柳条，贴着裂口往下走，背面没有相同的破损轮廓。
   for(let j=2;j<m-1;j++){
    const [x,y]=path[j],[u,h]=path[j-1];
    visible.tube('grain',[[x-.012,y-.108,.089],[(u+x)/2,(y+h)/2-.152,.098],[u+.027,h-.115,.093]],.016,5,1.23);
    if(j%2)visible.beam('ash',[x,y-.229,.097],[x+.057,y-.013,.083],.027,.023,.001,1.12);
   }
   visible.box('nut',[-.22,.892,.112],[1.06,.099,.075],.004,1.13);
   wedge(visible,-.638,.887,.157,1);
   visible.box('nut',[a+.083,1.392,0],[.128,2.336,.312],.004,1.22);
   visible.box('nut',[a+.144,2.476,0],[.288,.153,.311],.005,1.19);
   for(const s of both){
    visible.beam('nut',[a+.132,1.968,s*.14],[.266,.66,s*.14],.129,.073,.004,1.21);
    wedge(visible,a+.14,1.94,s*.18,s);
   }
  }
 }else if(k==='03'){
  const n=first?13:3;
  for(let j=0;j<n;j++){
   const y=foot+.094+j*.183;
   const end=first?Math.min(c,c-W*(y-.55)/2.6+.129*(roll(j,v)-.5)):j===2?.11:c;
   if(end<=a+.05)continue;
   log(visible,a,end,y-.092,y+.091,1,j+v);
   if(end<c-.06)for(let i=0;i<3;i++){
    const z=-.059+i*.054;
    visible.shape('ash',[[end-.07,y-.032],[end+.037+.084*roll(i,j),y-.016],[end-.002,y+.026]],2,z-.014,z+.014,0,.86);
   }
  }
  if(!first){
   visible.frame([.425,.562,0],[0,-.067,-.14],()=>{
    visible.cyl('walk',[0,0,0],.078,.887,11,1.18,0,.005);
    visible.cyl('iron',[.304,0,0],.085,.051,10,1.57,0);
   });
  }
 }else{
  for(let i=0;i<11;i++){
   const w=W/11,x=a+w*(i+.5),y=Math.max(.32,h(x));
   for(const s of both){
    visible.shape('ash',[[x-w*.48,foot],[x+w*.48,foot],[x+w*.48,y-.06],[x+w*.35,y+.085*roll(i,v)],[x+w*.19,y-.045],[x-w*.07,y+.04],[x-w*.48,y-.091]],2,s*.078-.023,s*.078+.023,.001,.75+roll(i,s,v)*.37,1);
    nail(visible,x,.267,s*.104,s);
   }
  }
  visible.box('grain',[0,.251,.124],[W,.11,.061],.003,1.28);
  if(first)visible.beam('nut',[a+.061,2.23,-.14],[c-.256,.316,-.14],.108,.084,.005,1.08);
 }
 for(let j=0;j<13;j++){
  const x=a+.103+(W-.206)*roll(j,v,117),z=(roll(v,j,23)>.5?1:-1)*(.135+.037*roll(j,2));
  const r=.029+.062*roll(v,j);
  visible.cyl(j%3?'salt':'sand',[x,r*.51,z],r,r,5,1.05,1,.004,r*.74);
 }
}
function reveal(B,p,W,v){
 const [base,low,b]=B,k=p.key,l=-W/2,r=W/2;
 if(k==='01'){
  low.box('nut',[0,.246,0],[W,.132,.298],.004,1.07);
  low.box('plaster',[0,.579,0],[W,.536,.22],0,1.06);
  low.box('nut',[0,.894,0],[W,.125,.305],.003,1.18);
  b.box('plaster',[0,1.649,-.035],[W,1.392,.15],0,.94);
  laths(b,-.44,.48,.966,2.316,.074,v);
  const left=[[l,.953],[.05,.953],[-.139,1.11],[-.211,1.116],[-.172,1.348],[-.42,1.63],[-.405,1.87],[-.193,2.092],[-.29,2.156],[-.143,2.345],[l,2.345]];
  const right=[[r,.953],[r,2.345],[-.15,2.345],[.202,2.128],[.131,2.04],[.424,1.781],[.295,1.652],[.331,1.44],[.196,1.389],[.109,1.181],[.044,.953]];
  for(const P of [left,right])b.shape('plaster',P,2,.039,.112,.002,1.07);
  b.box('nut',[0,2.453,0],[W,.214,.302],.004,1.13);
  for(const s of both){
   b.box('nut',[l+.148,1.559,s*.136],[.121,1.75,.078],.003,1.26);
   b.beam('nut',[l+.213,2.333,s*.14],[r-.082,.966,s*.14],.112,.061,.004,1.18);
   wedge(b,l+.148,.903,s*.182,s);
  }
 }else if(k==='03'){
  log(low,l,r,foot,p.sill,4,v);log(b,l,r,p.sill,top,9,v+4);
  for(let i=0;i<5;i++){
   const y=p.sill+.27+i*.18,w=W*(.31+.086*(i%3));
   b.shape('ash',[[-w*.62,y+.022],[-w*.36,y-.058],[w*.399,y-.066],[w*.568,y-.035],[w*.44,y+.003],[w*.59,y+.027],[-w*.394,y+.058]],2,.125,.159,.002,.96,0);
   b.tube('nut',[[-w*.45,y+.012,.161],[-.016,y+.022,.161],[w*.397,y-.027,.161]],.005,4,.86);
  }
 }else{
  vertical(low,l,r,foot,p.sill,v,{riser:true});vertical(b,l,r,p.sill,top,v,{peel:true});
  for(const x of [-.17,.16])b.beam('grain',[x,1.001,.11],[x+.076,1.451,.143],.042,.03,.002,1.42);
 }
}
export function damage(k,i,o={}){
 const len=[0,1.50,2,1.50,2][i],code=keyOf(k,'D',i),v=o.variant??1;
 return section(k,code,len,(g,B,p)=>{
  const [base,low,b]=B;
  g.userData={...g.userData,solidFoot:true,through:false,state:o.restored?'repaired':'damaged'};
  if(o.restored||i===4){
   if(k==='01')g.add(frame01(len,o));
   else{
    footing(base,-len/2,len/2,k,v);
    if(k==='03'){log(low,-len/2,len/2,foot,p.sill,4,v);log(b,-len/2,len/2,p.sill,top,9,v+4)}
    else{vertical(low,-len/2,len/2,foot,p.sill,v,{riser:true});vertical(b,-len/2,len/2,p.sill,top,v)}
   }
   if(!o.restored){
    // 事故后的封补仍然连到未拆的两侧实墙。没有门扇轮廓或把手。
    const z=k==='01'?.20:k==='03'?.164:.178;
    for(const s of both){
     const x=s*.475;
     b.box('nut',[x,1.379,z-.011],[.074,1.766,.099],.004,1.12);
     for(const h of [.59,2.17])b.stud([x,h,z+.046],.023,2,'iron',1.75);
    }
    if(k==='03'){
     for(const s of both){
      const x=s*.45,z0=z+.065;
      b.box('iron',[x,1.325,z0],[.098,1.31,.039],.006,1.49);
      for(let j=0;j<6;j++)b.stud([x,.882+j*.179,z0+.022],.025,2,'bronze',1.46);
      b.box('iron',[0,1.365+s*.51,z0+.041],[1.226,.091,.047],.007,1.24);
     }
     for(let i=0;i<3;i++)b.cyl('grain',[.034*(i-1),1.12+.18*i,z+.028],.086,.779-i*.023,10,1.19,0,.008);
     for(const x of [-.274,.248])for(let j=0;j<5;j++)b.ring('cord',[x+.014*j,1.296,z+.022],.093,.276,.009,0,14,1.19);
    }else if(k==='04'){
     for(let j=0;j<5;j++){
      const x=(j-2)*.18;
      b.box(j===1?'grain':'ash',[x,1.27+.032*(j%2),z+.048],[.168,1.42+.18*roll(j,v),.046],.005,.81+roll(j,0,v)*.35,1);
     }
     for(const s of both){
      b.box('nut',[0,1.31+s*.562,z+.084],[1.267,.121,.055],.004,1.26);
      for(const x of [-.48,.48])nail(b,x,1.31+s*.562,z+.116,1,true);
     }
     b.beam('grain',[-.459,.796,z+.113],[.465,1.834,z+.113],.124,.061,.005,1.36);
     for(const x of [-.374,.374])b.stud([x,1.310+x*1.13,z+.144],.021,2,'iron',1.68);
    }else{
    for(let j=0;j<6;j++){
     const width=1.16+roll(j,v)*.24,y=.87+.19*j,x=.064*sin(j*6.92);
     b.box(j%3?'ash':'walk',[x,y,z+.062],[width,.187,.046],.003,.88+.34*roll(j,17));
     for(const s of both)nail(b,s*.475,y,z+.087,1,j%3===2);
    }
    b.beam('iron',[-.578,.821,z+.094],[.586,1.887,z+.094],.061,.019,.004,1.39);
    for(let i=0;i<5;i++)b.stud([-.578+i*.291,.821+i*.2665,z+.105],.016,2,'bronze',1.37);
    }
   }
  }else{
   footing(base,-len/2,len/2,k,v);
   if(i<3)fractured(B,p,len,i,v);else reveal(B,p,len,v);
  }
  mount(g,'blocking',[0,.09,0],Z);
 },o);
}
