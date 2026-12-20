import {S,O,D,X,Y,Z,PI,half,TAU,cos,sin,abs,seq,add,lerp,group,put,build,min,max,arch,bricks,port,setState} from './work.mjs';
// 以每跑 1.80 为共同端面，最后一个踢面属到层收口，平台不重复叠踏板。
const runs={
 5:[10,.313,1.22,1.45,'stone','slate','iron','chalk','岩窝'],
 8:[12,.317,1.64,1.85,'marble','stone','gold','chalk','礼堂'],
 9:[11,.342,1.29,1.57,'pack','ice','oak','hemp','雪坡'],
 10:[10,.302,1.18,1.42,'loam','brick','nut','pine','坯阶'],
 12:[12,.332,1.34,1.59,'salt','chalk','stone','marble','钙华']};
export function stepProfile(id){
 if(!runs[+id])throw Error('本批没有此梯型');
 const [count,going,width,depth,k,back,rail,trim,title]=runs[+id];
 const rise=1.8/count,L=(count-1)*going,halfWidth=width*.5+.125,foot=halfWidth-.049;
 return {id:+id,count,going,width,depth,k,back,rail,trim,title,rise,L,halfWidth,foot,
    contacts:seq(count-2,(t,i)=>[0,(i+1)*rise,-(i+.5)*going]),landing:1.8,grip:.956};
}
function cheek(b,f,i){
 const {going:d,halfWidth:r,rise:h,k,back,id}=f;
 const z=-i*d,w=2*r,y=(i+1)*h;
 // 截面四点连续到下一竖缝，保留踏下斜腹及细踢面。第一级落地。
 const lo=max(0,y-.34-h),hi=max(0,y-.34);
 const profile=[[z-d,hi],[z,lo],[z,y-.037],[z-d,y-.037]];
 b.poly(back,profile,-r,r,0,.94+.07*(i%3));
 b.b(k,[0,y-.019,z-d*.5],[w,.038,d],.003,1.07);
 for(const s of S){
   const X=s*(r-.061);
   if(id===5){
     // 凿窝收至后侧，翼石接回山皮。
     const poly=[[s*(r-.128),z-.013],[s*r,z-.013],[s*r,z-d],[s*(r-.06),z-d]];
     b.poly(k,poly,y-.043,y+.034,1,1.19);
     for(let j=0;j<3;j++)b.rock('slate',[X,y+.019,z-.065-.092*j],[.045,.027,.059],.97,5);
   }else if(id===8){
     b.b('chalk',[X,y+.017,z-d*.5],[.119,.047,d-.005],.006,1.11);
     b.b('iron',[s*(r-.141),y-.001,z-d*.51],[.012,.009,d*.88],.001,.78);
     for(const p of [.07,d-.056])b.cyl('gold',[X,y+.04,z-p],.012,.009,1,1.3,7);
   }else if(id===9){
     b.rock('snow',[X,y+.018,z-d*.5],[.092,.067,d*.52],1.11,8);
     b.cyl('nut',[X,y+.045,z-.054],.029,.161,1,1.04,7);
     b.ring('hemp',[X,y+.092,z-.054],.034,.012,1,1,9,.026);
   }else if(id===10){
     for(const j of [0,1])b.b('brick',[X,y+.02,z-(j?.215:.07)],[.098,.056,.126],.007,1.12);
     b.b('seam',[s*(r-.112),y+.003,z-d+.036],[.043,.009,.052],.002);
     b.b('brick',[s*(r-.112),y+.008,z-d+.069],[.068,.014,.011],.003);
   }else{
     for(let j=0;j<3;j++){
       const r=.048+.011*j;
       b.rock(j%2?'marble':'salt',[X,y+.008,z-.043-.106*j],[r,.019+.007*j,r],1+j*.088,6);
     }
   }
 }
 if(id===5||id===10)for(let j=0;j<3;j++){
   const x=(j-1)*.352+.056*b.rand(i,j);
   b.beam(id===10?'brick':'slate',[x,y-.104,z+.001],[x+.085,y-.075,z+.001],.006,.01,.001,.87);
 }
 b.anchor('step-'+(i+1),[0,y,z-d*.5],Y,'第 '+(i+1)+' 级，净宽 '+f.width);
 b.anchor('nose-'+(i+1),[0,y,z],Z);
}
function rise(b,f,n){
 const {L,rise:h,count:N,halfWidth:r,going:d,k,back}=f;
 if(n===1){
   for(let i=1;i<N-2;i++)cheek(b,f,i);
   // 双斜带把踏下连成一跑。下脚收在地面内，后端压入平台头梁。
   for(const s of S){
     const z0=-d*(.356/h),y0=.356-.34,z1=-L,y1=1.8-h-.34;
     const x=s*(r-.121);
     b.poly(back,[[z0,0],[z1,y1-.126],[z1,y1+.041],[z0,y0+.044]],x-.086,x+.086,0,1.13);
   }
   b.anchor('join-start',[0,h,-d],Z);b.anchor('join-end',[0,(N-2)*h,-L+d],[0,0,-1]);
 }else if(n===2){
   cheek(b,f,0);
   for(const s of S)b.b(back,[s*(r-.175),.037,-d*.32],[.223,.074,.174],.01,1.27);
   b.anchor('bottom',O,Z,'起步向 −Z');
 }else if(n===3){
   cheek(b,f,N-2);
   b.b(back,[0,1.8-h-.177,-L+.024],[2*r,.337,.048],.004,1.13);
   b.b(k,[0,1.8-h*.5,-L-.024],[2*r,h,.048],.003,1.03);
   b.anchor('arrival',[0,1.8,-L],[0,0,-1],'第 '+N+' 级为到层面，连接平台');
 }else{
   const width=f.width;
   if(f.id===9){
     // 绳子压入踏面，只有距侧桩 0.07 以内才上抬打结。
     b.wire('hemp',seq(24,t=>[(2*t-1)*(r-.061),-.006+.092*max(0,1-11*(1-abs(2*t-1)))**2,-.054-.005*sin(TAU*t)]),.012,1.27);
     for(const s of S)b.b('ice',[s*.24,.001,-.094],[.213,.005,.12],.001,1.19);
   }else if(f.id===8){
     b.cyl('chalk',[0,-.014,-.01],.015,width+.012,0,1.18,10);
     b.b('gold',[0,.001,-.036],[width,.004,.011],.001,.98);
   }else if(f.id===12){
     for(let j=0;j<8;j++)b.b(j%2?'marble':'ivory',[(j-3.5)*width/8,-.006,-.028-.008*sin(j)],[width/8-.002,.018,.057],.004,1.09);
   }else if(f.id===10){
     for(let j=0;j<4;j++)b.b('brick',[(j-1.5)*width*.25,-.016,-.048],[width/4-.003,.037,.105],.006,1.24);
   }else for(let j=0;j<7;j++){
     b.b(j===4?'stone':'chalk',[(j-3)*width/7,-.009,-.026],[width/7-.004,.02,.061-.004*(j%3)],.004,j===4?1.13:.89);
   }
   b.anchor('fasten',O,D,'逐级对 nose 插座');
 }
}
function platform(b,f,n,opts){
 const {halfWidth:r,depth:d,k,back,trim}=f;
 const wide=n===1||n>2&&!opts.straight,w=wide?4*r:2*r;
 if(n<3){
   b.b(back,[0,-.165,-d*.5],[w,.197,d],.009);
   const m=wide?6:3;
   for(let i=0;i<m;i++)for(let j=0;j<4;j++){
     b.b(k,[w*((i+.5)/m-.5),-.034,-(j+.5)*d/4],[w/m-.002,.068,d/4-.002],.005,.97+.14*b.rand(i,j));
   }
   if(n===1){
     b.anchor('in',[-r,0,0],Z);b.anchor('out',[r,0,0],Z);
   }else{b.anchor('in',O,Z);b.anchor('out',[0,0,-d],[0,0,-1])}
   b.anchor('support',[0,-.2635,-d*.5],D,'B4 四脚托架');return;
 }
 if(n===3){
   for(const s of S){
     const x=s*(w/2-.064);
     b.b(trim,[x,.013,-d/2],[.115,.041,d-.009],.005);
     for(const z of [-.091,-d+.091]){
       b.b(back,[x,-.157,z],[.139,.285,.156],.013,1.17);
       b.cyl('iron',[x,.036,z],.018,.022,1,1.39,7);
     }
   }
   if(wide)b.b(trim,[0,.013,-d+.057],[w-.244,.041,.11],.005);
   b.anchor('lip',[0,0,-d],Z);
 }else{
   for(const t of S){
     const z=t>0?-.138:-d+.138;
     b.b(back,[0,-.354,z],[w,.184,.242],.008,1.14);
     for(const s of S){
       const x=s*(w*.5-.169);
       b.b(k,[x,-1.136,z],[.249,1.328,.256],.011,1.14);
       b.b(back,[x,-.474,z],[.309,.109,.321],.011);
       b.b(back,[x,-1.713,z],[.315,.174,.321],.009,1.08);
       b.beam(back,[x,-.971,z],[x-s*.498,-.427,z],.16,.162,.006,1.24);
       b.anchor('foot'+s+'-'+t,[x,-1.8,z],D,'半层平台下封闭');
     }
   }
   b.anchor('bed',[0,-.2635,-.138],Y);
 }
}
function rail(b,f,n,opts){
 const {L,halfWidth:r,foot,depth:d,grip:H,rail:k,trim,going:a,count:N}=f;
 const x=(opts.side??1)*foot,wide=!opts.straight;
 const cap=(p,z)=>{b.cyl('iron',p,.046,.047,1,1.19,8);b.cyl(trim,add(p,[0,.026,0]),.048,.016,1,1.27,9)};
 if(n===1){
   const head=[x,H,0],tail=[x,H+1.8,-L];
   b.beam(k,head,tail,.064,.068,.011,1.31);
   b.beam(trim,add(head,[0,-.089,0]),add(tail,[0,-.089,0]),.031,.03,.005,1.14);
   for(let i=1;i<N-1;i++){
     const t=(i+.5)/(N-1),p=[x,H+t*1.8,-L*t],y=f.rise*(i+1);
     const wide=i%3===1;
     b.cyl(k,[x,(p[1]+y)/2,p[2]],wide?.03:.016,p[1]-y,1,1.14,8);
     if(wide){
       cap([x,y+.043,p[2]]);cap([x,p[1]-.153,p[2]]);
       b.cyl('iron',[x,y+.011,p[2]],.047,.063,1,1.03);
     }
   }
   b.anchor('low',head,Z);b.anchor('high',tail,[0,0,-1]);
 }else if(n===2){
   const span=opts.rear?4*r-.098:d-.049;
   b.b(k,[0,H,-span*.5],[.064,.068,span],.011,1.31);
   b.b(trim,[0,H-.089,-span*.5],[.03,.028,span],.005);
   const count=Math.ceil(span/.265);
   for(let j=0;j<=count;j++){
     if(j===0&&opts.skipStart||j===count&&opts.skipEnd)continue;
     const z=-span*j/count;
     b.cyl(k,[0,H*.5,z],j===0||j===count?.033:.018,H,1,1.11,8);
     if(j===0||j===count)cap([0,.05,z]);
   }
   b.anchor('start',[0,H,0],Z);b.anchor('end',[0,H,-span],[0,0,-1]);
 }else if(n===3){
   const y=opts.flat?0:f.rise,z=opts.flat?0:-.067;
   b.b(k,[x,(H+y)/2,z],[.076,H-y,.071],.008,1.14);
   cap([x,y+.047,z]);cap([x,H-.075,z]);
   b.cyl(trim,[x,H+.015,z],.049,.043,1,1.22,8,.029);
   b.anchor('heel',[x,y,z],D);b.anchor('grip',[x,H,z],Z);
 }else{
   const R=r-foot;
   // 回头在平台内侧同高折返，两腿沿本端平台面和前一踏实面各自落脚。
   b.wire(k,seq(12,t=>[-R*cos(PI*t),H,-R*sin(PI*t)]),.036,1.38,8);
   for(const s of S){
     b.cyl('iron',[s*R,H/2,-.023],.022,H,1,1.23,8);
     cap([s*R,.042,-.023]);
     b.anchor('joint'+s,[s*R,H,0],Z,'内弯握点');
   }
 }
}
export function steps(b,id,s,n,opts){
 const f=stepProfile(id);b.g.userData.profile=f;
 ({A:rise,B:platform,C:rail})[s](b,f,n,opts);
}

export function stairs(take,id,{straight=false,seed=9359,rails=true,fault='',walls={}}={}){
 const p=stepProfile(id),{halfWidth:r,depth:d,L,going:a,k,back,foot,count:N}=p;
 const prefix='STP_'+String(id).padStart(2,'0'),g=group('stairs-'+id);
 const entry=straight?0:-r,exit=straight?0:r,zTop=straight?-2*L-d:0;
 const part=(s,n,opts={})=>take(prefix+s+'_'+n,{straight,seed,...opts});
 function run(x,y,z,rot,idx){
   const q=put(g,group('run-'+idx),[x,y,z],rot);
   for(const i of [2,1,3])q.add(part('A',i));
   for(let j=0;j<N-1;j++)put(q,part('A',4),[0,p.rise*(j+1),-j*a]);
   if(rails)for(const side of S){
     if(side<0&&(idx===1?walls.lower:walls.upper))continue;
     q.add(part('C',1,{side}));
     if(idx===1)q.add(part('C',3,{side}));
     if(idx===2)put(q,part('C',3,{side,flat:true}),[0,1.8,-L]);
   }
 }
 run(entry,0,0,0,1);run(exit,1.8,-L-(straight?d:0),straight?0:PI,2);
 const landing=put(g,group('landing'),[0,1.8,-L]);
 landing.add(part('B',straight?2:1),part('B',3),part('B',4));
 if(rails){
   if(!straight){
     landing.add(part('C',4));
     if(!walls.back)put(landing,part('C',2,{rear:true,skipStart:true,skipEnd:true}),[-r-foot,0,-d+.049],-half);
   }
   for(const s of S)if(!(s<0?walls.lower:walls.upper)){
     const rail=part('C',2);
     put(landing,rail,[s*(foot+(straight?0:r)),0,0]);
     if(straight){
       const ext=build('straight-sleeve',{seed},b=>b.b(p.rail,[0,p.grip,-d+.023],[.064,.068,.054],.005));
       put(landing,ext,[s*foot,0,0]);
     }
   }
 }
 // 两端各有一个完整站位。下穿样带位于上跑高处，半层平台下封闭。
 for(const high of [false,true]){
   const dir=high&&straight?-1:1,x=high?exit:entry,y=high?3.6:0,z=high?zTop:0;
   const pad=build(high?'upper-floor':'lower-floor',{seed},b=>{
     b.b(back,[0,-.144,dir*.655],[2*r,.184,1.31],.005);
     for(let i=0;i<4;i++)b.b(k,[0,-.027,dir*(i+.5)*1.31/4],[2*r,.054,1.31/4-.002],.003,1.09);
     if(high)for(const s of S){
       b.b(back,[s*(r-.106),-1.9,dir*1.146],[.151,3.4,.149],.009);
       b.beam(back,[s*(r-.106),-.866,dir*1.146],[s*(r-.106),-.225,dir*.55],.113,.127,.003);
     }
   });
   put(g,pad,[x,y,z]);port(g,high?'exit':'entry',[x,y,z+dir*.73],[0,0,dir]);
 }
 if(fault==='beam')put(g,build('blocked',{seed},b=>b.b('nut',[0,1.665,0],[2*r,.18,.17],.006)),[entry,0,-a*.51]);
 if(fault==='turn')put(g,build('blocked',{seed},b=>b.b('iron',[0,1,0],[.5,2,.5],.006)),[0,1.8,-L-d/2]);
 const route=[];
 function push(at,yaw,phase){route.push({at,yaw,phase})}
 push([entry,0,.83],0,'start');push([entry,0,.176],0,'approach');
 for(const a of p.contacts)push(add(a,[entry,0,0]),0,'run-1');
 const z=-L,turn=d*.5,steps=Math.ceil(turn/.09);
 for(let j=0;j<=steps;j++)push([entry,1.8,z-.088-(turn-.088)*j/steps],0,'level');
 if(straight){
   for(let j=1;j<=steps;j++)push([0,1.8,z-turn-(turn-.088)*j/steps],0,'level');
 }else{
   const M=Math.ceil(2*r/.086);
   for(let j=1;j<=M;j++)push([entry+2*r*j/M,1.8,z-turn],-half,'turn');
   for(let j=1;j<=steps;j++)push([exit,1.8,z-turn+(turn-.088)*j/steps],PI,'level');
 }
 for(const [x,y,z] of p.contacts)push([exit+x,1.8+y,straight?-L-d+z:-L-z],straight?0:PI,'run-2');
 for(const l of [.154,.83])push([exit,3.6,zTop+(straight?-l:l)],straight?0:PI,'exit');
 g.userData={profile:p,route,straight,seed};
 return g;
}
