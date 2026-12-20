import {S,O,X,Y,Z,D,PI,half,TAU,sin,cos,seq,abs,max,min,clamp,group,put,port,setState,arch,bricks} from './work.mjs';
const table={
 7:[.52,2.56,.2,'loam','brick'],15:[.32,2.70,.18,'slate','stone'],16:[.22,2.7,.15,'nut','pine'],
 17:[.35,2.7,.21,'stone','chalk'],18:[.148,2.7,.13,'blue','oak'],19:[.45,2.7,.17,'pack','salt'],20:[.39,2.7,.19,'slate','bark']};
export function wallProfile(id){
 if(!table[+id])throw Error('本批没有此墙型');
 const [thick,H,cap,k,edge]=table[+id];
 return {id:+id,thick,H,cap,k,edge,hole:1.34,head:2.19,sill:.794,pitch:.5};
}
const axes={E:X,W:[-1,0,0],N:[0,0,-1],S:Z};
function levels(b,h,y,f){
 // 近墙逐带截取。切层只改变显示，拼缝、洞口及尺寸始终不变。
 const low=[0,.71,1.35,2.05,10];
 for(let i=0;i<4;i++){
   const s=max(y,low[i]),e=min(y+h,low[i+1]);if(e-s<.0001)continue;
   b.layer('course-'+i,O,(m,o)=>m.visible=(o.cut??4)>i,q=>f(q,s,e-s,i),{field:'cut',course:i+1});
 }
}
function salt(b,x,y,z,s,r){
 b.rod('salt',[x,y,z],[x+r*.22,y+r,z+s*r*.33],r*.29,r*.23,1.21,5);
 b.rod('marble',[x+r*.22,y+r,z+s*r*.33],[x+r*.31,y+r*1.33,z+s*r*.38],r*.23,.002,1.17,5);
}
function cloth(b,x,w,y,h,d,s,hole){
 for(let i=0;i<8;i++){
   const pt=(t,u)=>[x+w*(t-.5),y+h*u,s*(d*.47+.022*sin(PI*u)*sin(PI*t)+.009*cos(TAU*t*3+u*.4))];
   for(let j=0;j<4;j++){
     const a=i/8,c=(i+1)/8,p=j/4,q=p+.25;
     b.face(s>0?'claret':'flax',[pt(a,p),pt(c,p),pt(c,q),pt(a,q)],.84+.14*cos(.5*i));
   }
 }
 for(const a of S){
   const u=x+a*(w/2-.022);
   b.cyl(hole?'hemp':'oak',[u,y+h/2,s*d*.28],.021,h,1,1.23,7);
   for(let j=0;j<h/.115-.8;j++){
     const z=s*(d*.48+.009);
     b.rod('hemp',[u-a*.036,y+j*.115+.03,z],[u+a*.012,y+j*.115+.074,z],.006,.006,1.22,5);
   }
 }
 b.wire('hemp',seq(7,t=>[x+w*(t-.5),y+h-.026-.018*sin(PI*t),s*(d*.48+.019)]),.011,1.24,6);
}
function segment(b,f,x,w,y,h,{hole=false,peel=false,trim=true}={}){
 const {id,thick:d,k,edge}=f;
 if(w<.073||h<.03)throw Error('墙肢余长不足');
 levels(b,h,y,(a,Y0,H,i)=>{
   const mid=Y0+H/2;
   if(id===18){
     for(const s of S)cloth(a,x,w,Y0,H,d,s,hole);
     a.b('nut',[x,Y0+.023,0],[w,min(.046,H),d*.86],.004);
     for(const t of S)a.b('oak',[x+t*(w/2-.028),mid,0],[.054,H,d*.9],.004);
     return;
   }
   a.b(id===16?'nut':id===7?'loam':'seam',[x,mid,0],[w,H,d],.0015,id===7?.78:.92);
   for(const s of S){
     if(peel&&i===1&&s>0)continue;
     const z=s*d/2;
     if(id===16){
       const count=max(1,Math.round(H/.183)),v=H/count;
       for(let j=0;j<count;j++){
         const low=Y0+v*j;
         a.poly(s>0?'oak':'pine',[[z,low],[z+s*.047,low],[z+s*.025,low+v-.004],[z,low+v-.004]],x-w/2+.001,x+w/2-.001,0,.92+.25*a.rand(i,j),0);
         for(const u of S)a.cyl('end',[x+u*(w*.5-min(.071,w*.22)),low+.033,z+s*.044],.012,.013,2,1.43,7);
       }
       if(trim)a.b('pine',[x-w*.5+.037,mid,z+s*.039],[.067,H,.041],.003);
       if(i===0)a.b('nut',[x,Y0+.033,z+s*.046],[w,.052,.055],.006);
       continue;
     }
     const rows=max(1,Math.round(H/(id===7?.31:id===19?.14:.274)));
     for(let j=0;j<rows;j++){
       const count=max(1,Math.round(w/(id===7?.61:id===19?.91:.47))+(j%2));
       const v=H/rows,W=w/count;
       for(let q=0;q<count;q++){
         const depth=(id===15?.05:id===19?.054:.034)*(.67+.33*a.rand(q,j+26));
         const m=id===7?(i===0&&j===0?'stone':hole?'loam':'chalk'):id===19?['marble','salt','chalk'][(j+i)%3]:k;
         a.b(m,[x-w/2+(q+.5)*W,Y0+v*(j+.5),z+s*(depth*.5-.003)],[W-.003,v-.004,depth+.006],id===15?.012:.006,.84+.32*a.rand(j,q+5));
       }
     }
     if(id===7&&i===0)a.b('slate',[x,Y0+.05,z+s*.044],[w,.097,.036],.006,1.19);
     if(id===15){
       a.b('iron',[x,mid,z+s*.049],[min(.254,w*.75),.035,.019],.003);
       for(const u of S)a.cyl('lead',[x+u*min(w*.26,.088),mid,z+s*.061],.013,.011,2,1.16,6);
     }
     if(id===17){
       for(const dy of [.025,.084])a.b(edge,[x,Y0+min(dy,H-.021),z+s*.052],[w,.04,dy<.04?.115:.082],.005);
       if(w>.24)for(let t=-1;t<=1;t++){
         const u=x+t*.074;
         a.cyl(t?'chalk':'marble',[u,mid,z+s*.082],t?.039:.049,H,1,1,9);
         for(const dy of [.043,H-.043])a.cyl('chalk',[u,Y0+dy,z+s*.082],t?.043:.054,.037);
       }
       if(!hole&&w>.58)for(const u of S){
         const q=x+u*.201;
         a.poly('chalk',[[q-.044,mid],[q,mid+.112],[q+.044,mid],[q,mid-.092]],z+s*.026,z+s*.049);
       }
     }
     if(id===19){
       for(let j=0;j<Math.ceil(w*4);j++){
         const u=x+w*((j+.35)/Math.ceil(w*4)-.5);
         salt(a,u,Y0+H*(.13+.44*a.rand(j,45)),z+s*.041,s,min(H*.33,.045+.155*a.rand(32,j),w*.29));
       }
       if(hole)a.b('chalk',[x,Y0+.022,z+s*.059],[w,.044,.05],.005,1.22);
     }
     if(id===20){
       const N=max(1,Math.round(w/.48));
       for(let j=0;j<N;j++)for(let q=0;q<3;q++){
         const radius=min(q===0?.054:.014,w*.112);
         const path=seq(8,t=>[x+w*((j+.5)/N-.5)+w*.25/N*sin((Y0+t*H)*6+j+q*.75),Y0+t*H,z+s*(.054+.013*cos(t*TAU+q))]);
         a.wire(q===0?'bark':q===1?'nut':'oak',path,radius,1.16,6);
         if(q===0&&hole)a.rod('end',path[5],[path[5][0],path[5][1]+.054,z+s*.143],radius*.67,radius*.62,1.23,7);
       }
     }
   }
 });
}
function ends(b,l,r,y=0){
 b.anchor('W',[l,y,0],axes.W);b.anchor('E',[r,y,0],X);
}
function plain(b,f,n,opts){
 const w=opts.length??[0,1,2,.5,1][n];
 if(!(w>=.125&&w<=9))throw Error('墙长不在 0.125 到 9 格内');
 if(n<4)segment(b,f,0,w,0,f.H);
 else{
   const {cap,edge,thick}=f;
   levels(b,cap,0,(q,y,h)=>{
     q.b(edge,[0,h*.39,0],[w,h*.78,thick+.084],.009,1.17);
     q.b(f.id===16?'nut':f.id===18?'hemp':'stone',[0,h*.875,0],[w,h*.25,thick+.12],.005,1.13);
     if(f.id===16||f.id===18)for(const s of S){
       q.cyl('iron',[s*w*.31,h*.982,0],.017,.012,1,1.21,7);
     }
   });
   b.anchor('seat',O,D,'独立置于 '+f.H+' 高墙顶');
 }
 ends(b,-w/2,w/2);
}
function joint(b,f,n){
 const L=.75,r=f.thick/2+.085;
 const dirs=['','EN','WS','WES','WENS','W'][n];
 // 中心柱单独挤出，臂段只做到柱侧。每个端口保留一次封边。
 levels(b,f.H,0,(q,y,h,i)=>{
   q.b(f.edge,[0,y+h/2,0],[2*r,h,2*r],.015,1+.14*(i%2));
   if(f.id===18||f.id===16)q.b('iron',[0,y+h-.076,0],[2*r+.012,.067,2*r+.012],.006);
   else if(f.id===19)for(const s of S)salt(q,s*r*.81,y+.21,r,1,.124);
   else if(f.id===20)q.wire('nut',seq(12,t=>[(r+.009)*cos(PI*t*1.45),y+t*h,(r+.009)*sin(PI*t*1.45)]),.038,1.3);
   else for(const s of S)q.cyl('lead',[s*(r-.041),y+h/2,r],.021,.029,2,1,7);
 });
 for(const d of dirs){
   b.frame(O,[0,{E:0,W:PI,N:half,S:-half}[d],0],q=>segment(q,f,(L+r)/2,L-r,0,f.H,{trim:false}));
   b.anchor(d,axes[d].map(a=>a*L),axes[d]);
 }
 if(n===5)b.anchor('cap',[r,0,0],X,'自由端不得继续穿接');
}
function opening(b,f,n,opts){
 const h=f.H,clear=opts.width??f.hole,w=opts.length??.83,side=n===1?-1:1;
 if(n<=2){
   segment(b,f,0,w,0,h,{hole:true});ends(b,-w/2,w/2);
   const a=-side*w/2;
   if(f.id===15||f.id===7){
     // 玄岩内退的窗洞切角留在墙肢内侧，门洞中心 ±0.67 不添装饰。
     const r=f.thick/2;
     for(let i=0;i<8;i++){
       const z=r+.041;
       b.poly(f.id===15?'stone':'brick',[[a+side*.003,-r],[a+side*.124,-z-.052],[a+side*.156,-z],[a+side*.156,z],[a+side*.003,z]],i*h/8+.002,(i+1)*h/8-.002,1,.9+i%2*.15);
     }
   }
   b.anchor('jamb',[a,0,0],[-side,0,0],'净口起线');return;
 }
 const y=n===4?0:f.head;
 segment(b,f,0,clear,y,n===4?f.sill:h-y,{hole:true,trim:false});
 if(f.id===7&&n!==4){
   for(const s of S){
     arch(b,'brick',0,y+.042,s*.315,.266,.094,.067,9);
     b.b('brick',[0,y+.024,s*.297],[clear,.046,.073],.006);
   }
 }
 if(n===4)b.b(f.edge,[0,f.sill-.032,0],[clear,.064,f.thick+.161],.005,1.06);
 ends(b,-clear/2,clear/2,y);b.anchor(n===4?'sill':'lintel',[0,n===4?f.sill:y,0],n===4?Y:D);
}
function breakWall(b,f,n,opts){
 const w=opts.length??1.5;
 if(n===3||opts.restored){
   segment(b,f,0,w,0,f.H,{peel:!opts.restored});
   if(!opts.restored)for(let j=0;j<4;j++){
     const x=-.355+j*.241;
     b.b(f.edge,[x,.891+.091*(j%2),f.thick*.47],[.234,.26,.087],.012,1.23);
     b.beam('seam',[x,.91,f.thick*.5+.041],[x+.095,1.024,f.thick*.5+.043],.011,.019,.002);
   }
 }else{
   const N=5,l=w/N;
   const heights=n===1?[f.H,2.23,1.81,1.37,1.073]:n===2?[.77,.548,.361,.51,.63]:[f.H,1.21,.914,1.416,f.H];
   for(let j=0;j<N;j++){
     const x=-w*.5+(j+.5)*l,h=heights[j];
     segment(b,f,x,l,0,h,{trim:false});
     if(h<f.H)for(let t=0;t<3;t++){
       b.rock(t===2?f.edge:f.k,[x+(t-1)*l*.246,h+.016,(t-1)*f.thick*.16],[l*.235,.041+.085*b.rand(j,t),f.thick*.23],1.17,5);
     }
   }
   if(n===4){
     for(const s of S){
       for(const t of S)b.beam('oak',[-w*.417,1.74+t*.67,s*(f.thick/2+.108)],[w*.417,1.74-t*.67,s*(f.thick/2+.108+.036*t)],.064,.127,.006);
       for(let j=0;j<4;j++)b.b('pine',[(j-1.5)*w*.13,1.719,s*.033],[w*.121,1.252+.195*b.rand(j,1),.056],.008);
     }
   }
 }
 b.g.userData.blocked=true;b.anchor('W',[-w/2,0,0],axes.W,'断面仍阻挡');if(n!==1)b.anchor('E',[w/2,0,0],X);
}
export function wall(b,id,s,n,opts){
 const f=wallProfile(id);b.g.userData.profile=f;
 ({A:plain,B:joint,C:opening,D:breakWall})[s](b,f,n,opts);
}
export function wallLine(take,id,{length=7,doors=[0],windows=[],seed=9359,cut=4}={}){
 const f=wallProfile(id),g=group('wall-'+id),key='WAL_'+String(id).padStart(2,'0'),W=f.hole;
 const holes=[...doors.map(x=>({x,door:true})),...windows.map(x=>({x,door:false}))].sort((a,b)=>a.x-b.x);
 let u=-length/2,j=0;
 function fill(end,left,right){
   let d=end-u;if(d<.125)throw Error('墙口相交或余长太短');
   while(d>.00001){
     let size=d>2.125?2:d;
     const tag=id<16||left||right?'C_'+(right?1:2):'A_'+(size>1?2:size<.76?3:1);
     put(g,take(key+tag,{seed:seed+j++,length:size}),[u+size/2,0,0]);u+=size;d=end-u;
   }
 }
 for(const [i,{x,door}] of holes.entries()){
   fill(x-W/2,i>0,true);u=x+W/2;
   for(const n of door?[3]:[4,5])put(g,take(key+'C_'+n,{seed:seed+j++}),[x,0,0]);
   port(g,'hole-'+i,[x,door?0:f.sill,0],Z,door?'待装门':'待装窗');
 }
 fill(length/2,holes.length>0,false);
 g.userData.openings=holes;g.userData.length=length;g.state=s=>setState(g,s);return setState(g,{cut});
}
