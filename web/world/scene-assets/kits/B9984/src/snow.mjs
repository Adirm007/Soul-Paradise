// 地物在同一局部坐标里生成，换镜头不换纹理。路段用 X 轴，河道沿 +Z 下泄。
import {S,X,Y,Z,O,D,PI,half,TAU,seq,loop,cos,sin,min,max,abs,hypot,clamp,lerp,hideable,put,group} from './work.mjs';
const west=[-1,0,0],north=[0,0,-1];
export const compass={N:north,E:X,S:Z,W:west};
export function edges(b,dirs,width=1,top=()=>0,sz=1){
 for(const d of dirs){
   const [i,,j]=compass[d],x=i*sz/2,z=j*sz/2;
   b.anchor(d,[x,top(x,z),z],compass[d],'接线宽 '+width);
 }
}
export function patch(b,k,xx,zz,ny,fn,c=1){
 const rows=zz.map(z=>xx.map(x=>[x,fn(x,z),z]));
 for(let j=1;j<zz.length;j++)for(let i=1;i<xx.length;i++){
   const a=rows[j-1],d=rows[j],p=[a[i-1],a[i],d[i],d[i-1]],shade=typeof c==='function'?c((a[i-1][0]+a[i][0])/2,(a[i][2]+d[i][2])/2):c;
   b.face(typeof k==='string'?k:k(p[0],p[2]),p,shade);
 }
 if(ny==null)return;
 for(const row of [rows[0],rows.at(-1),rows.map(a=>a[0]),rows.map(a=>a.at(-1))])for(let i=1;i<row.length;i++){
   const a=row[i-1],p=row[i],q=(v,h)=>[v[0],h,v[2]];
   const low=v=>q(v,typeof ny==='function'?ny(v[0],v[2]):ny);
   b.face(typeof k==='string'?k:'pack',[a,p,low(p),low(a)],.89);
 }
 b.face(typeof k==='string'?k:'pack',[[xx[0],zz[0]],[xx.at(-1),zz[0]],[xx.at(-1),zz.at(-1)],[xx[0],zz.at(-1)]].map(([x,z])=>[x,typeof ny==='function'?ny(x,z):ny,z]),.78);
}
const grid=(n,lo=-.5,hi=.5)=>seq(n,t=>lo+(hi-lo)*t);
function cap(b,x,z,y,s,w=.053,k='snow'){
 b.rock(k,[x,y+.22*w,z],[s,w,s*.69],.97+.11*b.rand(1,Math.round(x*147)),6);
}
function wind(b,count,from,to,top=()=>0){
 for(let i=0;i<count;i++){
   const x=from[0]+(to[0]-from[0])*b.rand(i,8),z=from[1]+(to[1]-from[1])*b.rand(i,6);
   const s=.012+.045*b.rand(i,54);
   b.rock(i%5?'snow':'ice',[x,top(x,z)+.003,z],[s,.006+s*.21,.37*s],.94+.13*b.rand(i,45),5);
 }
}
function earth(b,fn,base=-.37,k='snow',n=10,x1=-.5,x2=.5,z1=-.5,z2=.5){
 const xx=grid(n,x1,x2),zz=grid(n,z1,z2);
 const surface=(x,z)=>fn(x,z)-.069;
 patch(b,k,xx,zz,surface,fn);
 patch(b,'pack',xx,zz,base,surface,.95);
}
function slab(b,n){
 const soft=(x,z)=>.032*sin(PI*(x+.5))*sin(PI*(z+.5))*sin(4*PI*x+3*z);
 if(n===4){
   hideable(b,'loose',a=>{wind(a,26,[-.43,-.37],[.43,-.23]);wind(a,9,[-.38,.25],[.36,.41])});
   b.anchor('contact',O,D,'贴地，可整层撤销');return;
 }
 const top=n===3?(x,z)=>.18*(x+.5)+soft(x,z)*.44:()=>0;
 earth(b,top,n===2?-.58:-.29);
 if(n===2){
   for(let j=0;j<6;j++){
     const z=.501+j*.0018;
     const h=x=>-.136-.071*j+.012*cos(9*x+j);
     for(let q=0;q<10;q++){
       const a=q/10-.5,d=a+.1;
       b.face(j%2?'ice':'snow',[[a,h(a),z],[d,h(d),z],[d,h(d)-.017,z],[a,h(a)-.017,z]],j%2?.93:.85);
     }
   }
   for(let i=0;i<7;i++)cap(b,-.418+i*.14,.486,-.017,.081,.034);
 }
 if(n===3){edges(b,'WE',1,top);b.anchor('crest',[.5,.18,0],X)}
 else edges(b,n===1?'NESW':'NEW');
 b.anchor('sole',[0,top(0,0),0]);
}
function cut(b,n){
 // 折线的每个点同时给出雪唇、冻结带和断崖脚。轴端坐标固定，不累计旋转误差。
 const shapes=[
 [[-.5,-.5],[.5,-.5],[.5,.2],[.31,.24],[.08,.21],[-.29,.23],[-.5,.2]],
 [[-.5,-.5],[.5,-.5],[.5,.2],[.45,.36],[.36,.462],[.2,.5],[-.5,.5]],
 [[-.5,-.5],[.5,-.5],[.5,.2],[.259,.08],[.095,.133],[.047,.32],[.2,.5],[-.5,.5]],
 loop(9,t=>[.425*cos(t),.45*sin(t)]),
 [[-.5,-.5],[.5,-.5],[.5,.2],[.29,.18],[-.13,.21],[-.5,.2]]];
 const poly=shapes[n-1],lo=n===5?-.18:-.68;
 b.poly('pack',poly,lo,-.078,1,.94);b.poly('snow',poly,-.078,0,1);
 const lines=n===4?[...poly,poly[0]]:poly.slice(2,n===1||n===5?undefined:-1);
 for(let i=1;i<lines.length;i++){
   const a=lines[i-1],z=lines[i],d=[z[0]-a[0],z[1]-a[1]],l=hypot(...d);
   const extr=(t,r,y)=>[a[0]+t*d[0]+r*d[1]/l,y,a[1]+t*d[1]-r*d[0]/l];
   b.beam('ice',extr(.04,.003,lo*.59),extr(.96,.003,lo*.59),.022,.022,.004,1.25);
   for(let j=0;j<Math.ceil(l/.104);j++){
     const p=extr((j+.5)/Math.ceil(l/.104),0,-.027);
     b.rock('snow',p,[.066,.034,.058],1.03,6);
   }
 }
 if(n===5)b.b('pack',[0,-.218,.35],[1,.076,.3],.006);
 const m=lines[Math.floor(lines.length/2)];
 b.anchor('edge',[m[0],0,m[1]],Y);b.anchor('foot',[m[0],lo,m[1]],D);
 edges(b,['NEW','NW','NW','','NEW'][n-1]);
}
function path(b,n){
 const fn=n===3?x=>.18*(x+.5):n===4?x=>.18*(.5-x):()=>0;
 const w=n===2?.37:.314;
 const height=(x,z)=>fn(x)+(n===5&&z<0&&abs(x)<w?0:clamp((abs(z)-w)*7)*(.05+.016*sin(14*x))*(n===2?1.6:1));
 earth(b,height,-.235,(a,d)=>abs((a[2]+d[2])/2)<w||n===5&&a[2]<0&&abs(a[0])<w?'pack':'snow',12);
 if(n===2)hideable(b,'rim',a=>wind(a,24,[-.44,.39],[.42,.453],height));
 if(n!==2)edges(b,n===5?'WNE':'WE',.628,fn);else b.anchor('shoulder',[0,0,-.5],north,'侧肩不增通路');
 b.anchor('sole',[0,fn(0),0]);
}
function feature(b,n){
 if(n===4){
   for(let i=0;i<21;i++){
     const a=i*2.4,t=.37*sqrt01(i/21),r=.062+.063*b.rand(i,5);cap(b,cos(a)*t,sin(a)*t,0,r,r*.69);
   }
 }else{
   const fn=(x,z)=>{
     const f=max(0,(1-4*x*x)*(1-4*z*z));
     if(n===1)return f*(.18+.13*cos(8*x+1.53*sin(5*z)));
     if(n===2)return -.22*f*f;
     return -.207*max(0,1-7*abs(x+.05*sin(z*8)))*(1-.26*cos(z*7));
   };
   earth(b,fn,-.48,(a,d)=>a[1]<-.109?'ice':a[1]<-.04?'pack':'snow',16);
   b.anchor(n===1?'ridge':'bed',[0,fn(0,0),0]);
 }
 b.anchor('base',O,D,n===4?'碎雪可撤':'占地体积，禁以外包代替落脚面');
}
const sqrt01=t=>Math.sqrt(clamp(t));
export function snow(b,s,n){
 ({A:slab,B:cut,C:path,D:feature})[s](b,n);
}

export const river={top:0,water:-.19,bed:-.61,below:-.73};
function swash(b,p,start=0){
 for(let i=0;i<6;i++){
   const r=.093+.035*i;
   b.wire(i%2?'froth':'water',seq(11,u=>[p[0]+r*cos(start+u*4.52+i*.54),p[1]+i*.001,p[2]+r*sin(start+u*4.52+i*.54)*.81]),.006+.001*i,.88+i*.059,5);
 }
}
function foam(b,p,d,n){
 for(let i=0;i<n;i++){
   const a=i*2.4,s=(.23+.77*b.rand(i,31));
   b.rock('froth',[p[0]+cos(a)*d[0]*s,p[1]+.018*b.rand(i,57),p[2]+sin(a)*d[1]*s],[.017+.041*b.rand(i,79),.013,.04+.038*b.rand(i,4)],1.16,5);
 }
}
function banks(b,n){
 const {water,bed}=river;
 const curve=n===2?seq(12,t=>[-.5+.5*sin(t*half),.5-.5*cos(t*half)]):
  n===3?seq(12,t=>[.5-.5*cos(t*half),.5-.5*sin(t*half)]):seq(12,t=>[t-.5,.044*sin(t*TAU)*sin(PI*t)]);
 const dry=n===2?[[-.5,-.5],[.5,-.5],[.5,.5],...curve.slice().reverse()]:
  n===3?[[-.5,-.5],[.5,-.5],...curve.slice().reverse(),[-.5,.5]]:[[-.5,-.5],[.5,-.5],...curve.slice().reverse()];
 const wet=n===2?[...curve,[-.5,.5]]:n===3?[...curve,[.5,.5]]:[...curve,[.5,.5],[-.5,.5]];
 b.poly('slate',dry,bed,-.136,1,1.12);
 b.poly('pack',dry,-.136,-.053,1);b.poly('snow',dry,-.053,0,1);
 b.poly(n===4?'sand':'stone',wet,bed,n===4?-.224:-.429,1);
 b.poly('water',wet,water-.027,water,1);
 for(let j=1;j<curve.length-1;j++){
   const [x,z]=curve[j];
   if(j%3)cap(b,x,z,-.013,.058,.04);
   if(j%2)b.rock('ice',[x,-.115,z],[.051,.089,.063],1.14,5);
   if(j%4===0){
     b.rock('slate',[x-.029,water-.073,z+.084],[.113,.139,.088],1.18,6);
     foam(b,[x,water+.004,z+.137],[.109,.07],7);
   }
   if(n===4){
     const u=.18+.218*b.rand(4,j);
     b.rock(j%3?'sand':'loam',[x,-.2,u],[.047,.025,.081],1.23,7);
   }
 }
 const ends=[['W','E'],['W','S'],['S','E'],['W','E']][n-1];
 for(const [j,d] of ends.entries()){
   const [x,z]=j?curve.at(-1):curve[0];
   b.anchor(d,[x,water,z],compass[d],'水线');b.anchor(d+'-dry',[x,0,z],compass[d],'岸顶');
 }
 b.anchor('bed',[0,bed,0],D);
}
function current(b,n){
 const y=river.water;
 if(n===1){b.b('water',[0,y-.029,0],[1,.058,1],0);edges(b,'NESW',1,()=>y)}
 if(n===2){
   const pts=seq(12,t=>[t-.5,y+.005,.046*sin(TAU*t)*sin(PI*t)+.014]);
   b.wire('froth',pts,t=>.009+.01*sin(t*PI),1.1);
   b.poly('film',[[-.5,0],[.5,0],[.5,.044],[.253,.023],[.088,.102],[-.34,.051],[-.5,.031]],y+.001,y+.003,1);
 }
 if(n===3)for(let i=0;i<8;i++){
   const x=(i-3.5)*.106;
   b.wire(i%2?'water':'froth',seq(10,t=>[x+.026*sin(TAU*t+i),y+.004+i*.001,t*.68-.42+.118*b.rand(i,2)]),t=>.002+sin(t*PI)*.008,1.09,5);
 }
 if(n===4){swash(b,[.063,y+.008,-.022]);foam(b,[.109,y+.012,.156],[.148,.043],9)}
 b.anchor('flow',[0,y,0],Z,'水面附层随河道转');
}
function fall(b,n){
 const {water:y,below:h}=river;
 if(n===1){
   b.poly('water',[[-.5,-.5],[.5,-.5],[.328,.5],[-.328,.5]],y-.064,y,1,1.05);
   for(const s of S){
     b.poly('slate',[[s*.5,-.498],[s*.328,.5],[s*.5,.5]],-.78,-.061,1);
     for(let j=0;j<6;j++)b.rock('snow',[s*(.487-.013*j),-.067,-.212+.122*j],[.046+.008*j,.042,.088],1.08,6);
   }
   b.anchor('mouth',[0,y,.5],Z,'宽 0.656');b.anchor('river',[0,y,-.5],north);
 }else if(n===2){
   const p=t=>[.308*t,y+(h-y)*t*t];
   for(let i=0;i<13;i++){
     const x=(i-6)*.05;
     const front=seq(12,t=>{const [z,u]=p(t);return [x,u,z+.011*sin(t*PI)*cos(i*2)]});
     if(i%2===0)b.wire('froth',front,.008,.89+.39*b.rand(i,24),5);
   }
   const arc=seq(14,p);b.poly('water',[...arc,...arc.map(([z,t])=>[z-.013,t-.046]).reverse()],-.328,.328,0,1.28);
   b.anchor('in',[0,y,0],north);b.anchor('out',[0,h,.308],Z);
 }else if(n===3){
   patch(b,'slate',grid(10),grid(10),h-.386,(x,z)=>h-.069-.242*max(0,1-5*(x*x+z*z)));
   b.b('water',[0,h-.016,0],[1,.032,1],0,1.04);
   swash(b,[0,h+.004,-.12]);b.anchor('down',[0,h,.5],Z);b.anchor('hit',[0,h,-.192],north);
 }else if(n===4){
   foam(b,[0,h+.013,0],[.367,.181],42);swash(b,[.039,h+.018,.122]);b.anchor('hit',[0,h,0],Y);
 }else{
   b.poly('slate',[[-.5,-.912],[.5,-.912],[.5,-.524],[.23,-.462],[-.17,-.088],[-.5,-.05]],-.091,.091,0);
   for(let i=0;i<9;i++){
     const z=-.411+.103*i;
     b.rock(i%2?'stone':'slate',[-.064,-.168-i*.058,z],[.081,.153,.081],1.26,7);
     b.rod('ice',[-.113,-.111-.058*i,z],[-.114,-.268-i*.066,z],.02,.006,1.29,6);
   }
   b.anchor('cliff',[0,y,0],X,'湿壁在落水两侧');
 }
}
export function water(b,s,n){({A:banks,B:current,C:fall})[s](b,n)}

function bloom(b,x,y,z,h,dry,lean,n){
 const tip=[x+h*lean,y+h*(1-abs(lean)*.6),z+h*.083];
 b.wire(dry?'hemp':'leaf',[[x,y,z],[x+h*lean*.42,y+h*.47,z],tip],.006,1.09,5);
 for(let j=0;j<n;j++){
   const a=j*2.4,dx=h*(.39+.28*b.rand(j,45)),p=[x,y-.025,z];
   const point=(r,v,t)=>[x+cos(a)*dx*r+v*sin(a),y+h*t,z+sin(a)*dx*r-v*cos(a)];
   const u=point(.49,.018,.36),v=point(.49,-.017,.39),m=point(.55,0,.44),e=point(1,0,dry?.042:.23+.16*b.rand(j,52));
   b.face(dry?'straw':'leaf',[p,u,m],1.26);b.face(dry?'hemp':'leaf',[p,m,v],.94);
   b.face(dry?'straw':'leaf',[u,e,m],1.43);b.face(dry?'hemp':'moss',[m,e,v],1.21);
 }
 const r=h*.208;
 b.rock(dry?'hemp':'ivory',tip,[r,r,r],1.2,7);
 for(let i=0;i<(dry?4:12);i++){
   const a=i*2.4,t=Math.acos((i+.5)/6-1);
   const end=[tip[0]+r*cos(a)*sin(t),tip[1]+r*cos(t),tip[2]+r*sin(a)*sin(t)];
   b.rock(dry?'straw':i%3?'snow':'violet',end,[r*.51,r*.51,r*.48],1.16,5);
 }
}
export function herb(b,s,n,opts){
 const band=s==='B',N=(band?[8,4,3,4]:[1,3,6,2])[n-1],slope=clamp(opts.slope??0,-.36,.36);
 const dry=band&&n===4;
 for(let j=0;j<N;j++){
   const t=TAU*j/N;
   const x=band?(j-(N-1)/2)*(n===1?.18:.115):N===1?0:cos(t)*(.129+.072*b.rand(j,2)),
     z=band?n===2?.017*sin(t):.072*sin(t):N===1?0:sin(t)*.141;
   const h=(band?.21:n===4?.112:n===3?.315:.248)*(.81+.31*b.rand(j,6));
   bloom(b,x,x*slope,z,h,dry,band&&n===3?.978:.28*cos(t),n===4?4:7);
   if(j%2===0)b.rod('straw',[x,x*slope-.012,z],[x+.083,x*slope+.007,z+.068],.012,.002,1.14,5);
   b.anchor('root'+j,[x,x*slope,z],D,'坡度 '+slope);
 }
 if(band&&n===1){b.anchor('W',[-.72,-.72*slope,0],west);b.anchor('E',[.72,.72*slope,0],X)}
}

export function routeData(s,n){
 const narrow=s==='A'&&n===2,lip=s==='A'&&n===3,ramp=s==='A'&&n===4;
 const dirs=s==='B'?['WN','WNE','WNES','W','WE'][n-1]:'WE';
 const gap=s==='C'&&n===4,drain=s==='C'&&n===3,loose=s==='C'&&n===1,patch=s==='C'&&n===2;
 const width=x=>narrow?1:lip?.5:s==='B'&&n===5?1.5-.5*x:2;
 const grade=x=>ramp?.18*(x+1):0;
 const profile=(x,z)=>{
   const w=width(x),v=abs(z)/w;
   let dist=abs(v-.1875)*w,u=v;
   if(s==='B'&&n===1){
     const r=hypot(x+1,z+1);dist=abs(abs(r-1)-.375);u=abs(r-1)/2;
   }else if(s==='B'&&(n===2||n===3)){
     if(n===3||z<0){dist=min(dist,abs(abs(x)-.375));u=min(u,abs(x)*.5)}
   }else if(s==='B'&&n===4){u=max(u,(x+.042)*.58);if(x>.497)dist=2}
   if(lip)return [v*.133+.022*cos(4*x)*sin(PI*v),'snow'];
   let dy=dist<.054?-.026*(1-dist/.054):0,mat=dist<.063?'ice':'pack';
   if(u>.344){
     const r=clamp((u-.344)/.156);
     dy=.08*sin(PI*r)**2*(1+.19*sin(13*x+z)*sin(PI*x));mat='snow';
   }
   if(drain&&abs(x)<.094){dy-=.08*(1-abs(x)/.094);mat='ice'}
   return [dy+grade(x),mat];
 };
 return {s,n,dirs,gap,drain,loose,patch,lip,ramp,width,grade,profile};
}
export function route(b,s,n){
 const f=routeData(s,n),{width,grade,profile}=f;
 const geo=(x1,x2,z1,z2)=>{
   const xx=grid(max(4,Math.round(24*(x2-x1))),x1,x2),zz=grid(max(2,Math.round(24*(z2-z1))),z1,z2);
   const sheet=zz.map(t=>xx.map(x=>{const z=width(x)*.5*t;return [x,profile(x,z)[0],z]}));
   for(let j=1;j<sheet.length;j++)for(let i=1;i<xx.length;i++){
     const a=sheet[j-1],q=sheet[j],x=(a[i-1][0]+q[i][0])/2,z=(a[i-1][2]+q[i][2])/2;
     const k=profile(x,z)[1];b.face(k,[a[i-1],a[i],q[i],q[i-1]],k==='ice'?1.27:1.04);
   }
   for(const row of [sheet[0],sheet.at(-1),sheet.map(r=>r[0]),sheet.map(r=>r.at(-1))]){
     for(let i=1;i<row.length;i++){
       const a=row[i-1],z=row[i],low=(p,h)=>[p[0],grade(p[0])-h,p[2]];
       b.face('ice',[a,z,low(z,.149),low(a,.149)],.93);
       b.face('pack',[low(a,.149),low(z,.149),low(z,.296),low(a,.296)],.86);
     }
   }
   const foot=(x,t)=>[x,grade(x)-.296,width(x)*.5*t];
   b.face('pack',[foot(x1,z1),foot(x1,z2),foot(x2,z2),foot(x2,z1)],.78);
 };
 if(f.gap||f.patch||f.loose){
   geo(-1,-.25,-1,1);geo(.25,1,-1,1);
   if(f.loose){
     geo(-.25,.25,-1,.46);
     for(let i=0;i<8;i++)b.rock(i%3?'pack':'slate',[-.209+i*.057,-.098,.485+.045*sin(i)],[.049,.099,.113],1.07,6);
   }else{
     b.b('slate',[0,-.348,0],[.5,.083,2],.002);
     for(let j=0;j<6;j++)b.rock('ice',[.186*cos(j),-.274,-.877+.33*j],[.064,.043,.096],1.16,6);
     if(f.patch)hideable(b,'repair',q=>{
       for(const z of S)q.b('nut',[0,-.102,z*.59],[.5,.071,.135],.005,1.31);
       // 榫舌置于接缝下。拆板时与面板一同移除。
       for(const x of [-.125,0,.125])q.b('oak',[x,-.013,0],[.026,.017,1.747],.001);
       for(let i=0;i<4;i++){
         const x=(i-1.5)*.125;
         q.b('pine',[x,-.031,0],[.123,.071,1.77],.005,1.16);
         for(const z of S)q.cyl('iron',[x,.004,z*.59],.014,.009,1,1.13,7);
       }
     },'repair');
   }
   b.anchor('gapL',[-.25,0,f.loose?.46:0],X);b.anchor('gapR',[.25,0,f.loose?.46:0],west);
 }else geo(-1,1,-1,1);
 if(s==='B')hideable(b,'plough',q=>{
   for(const t of S){
     if(n===1&&t===-1)continue;
     for(let j=0;j<6;j++){
       const a=.171+j*.244,x=t*.797-.103*t*cos(a),z=.718+.143*sin(a);
       if(n===5||n===4&&t<0)continue;
       cap(q,x,z,profile(x,z)[0]+.007,.078,.046);
     }
   }
 });
 if(f.drain)b.anchor('gutter',[0,-.08,0],Z,'横沟宽 0.188，另验跨越');
 for(const d of f.dirs){
   const [x,,z]=compass[d];
   b.anchor(d,[x,grade(x),z],compass[d],(f.lip?'肩宽 ':'断面宽 ')+width(x)+'，实走由现场核对');
 }
 b.g.userData.route={dirs:f.dirs,passage:f.gap||f.drain||f.lip||f.loose||f.patch?'check':'surface',ramp:f.ramp};
}
