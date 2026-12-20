import {T,PI,TAU,sin,cos,range,rand,rootPart,port,place,group,scale,offset,add,Pen,both,U,X,Z,pin,beam,cord,stud,leaf,clod} from './brush.mjs';
import {pole,bind,weave} from './weave.mjs';
const relief=.36;
function stake(p,q,r,variant='plain'){
 const capital=variant==='mouth',end=variant==='end',corner=variant==='corner';
 const R=capital?.097:corner?.083:.073,h=capital?1.243:corner?1.114:end?1.098:1.044;
 pole(p,q,offset(q,U,h),R,1.06,'bark',9);
 for(const y of [.155,.843])bind(p,offset(q,U,y),U,R*1.08,capital?3:2,.013,1.17);
 if(capital){
   for(const y of [.224,.975]){
     const a=offset(q,U,y);
     pin(p,'iron',offset(a,U,-.039),offset(a,U,.039),.107,1.17,10);
     stud(p,offset(a,Z,.105),Z,.021);
   }
   pin(p,'oak',offset(q,U,1.136),offset(q,U,1.248),.108,1.17,9,.082);
   pin(p,'pitch',offset(q,U,1.236),offset(q,U,1.258),.084,.91,9,.049);
 }
 if(end||capital){
   beam(p,'oak',add(q,[-.328,.037,.027]),add(q,[0,.526,0]),.066,.072,.93);
   pole(p,add(q,[-.321,0,0]),add(q,[-.321,.176,0]),.046,1.36,'bark',6);
   bind(p,add(q,[-.313,.126,0]),U,.051,2,.009);
   for(let i=0;i<7;i++){
     const y=.201+i*.099;
     const rear=i%2?1:-1;
     cord(p,i%3?'willow':'bark',[add(q,[-.158,y,rear*.042]),add(q,[-.064,y+.012,rear*.081]),add(q,[.038,y,rear*.092]),add(q,[R,y-.012,0]),add(q,[.042,y+.022,-rear*.081]),add(q,[-.102,y+.04,-rear*.039])],.017,1.12,5);
   }
 }
 // 低处一簇未清理的枯茎。限在篱内，开口一侧保持空白。
 for(let i=0;i<(p.lod?2:6);i++){
   const a=add(q,[-r(.044,.131),.006,r(-.079,.077)]);
   const b=add(a,[-r(.012,.091),r(.071,.216),r(-.055,.064)]);
   leaf(p,a,b,.026,r(.79,1.34),Z,.22,i%2?'turf':'straw');
 }
}
function section(p,a,b,r,seed,cells,phase=0){
 const [x,y,z]=a,dx=b[0]-x,dz=b[2]-z,dy=b[1]-y;
 const L=Math.hypot(dx,dz),u=dx/L,v=dz/L;
 const point=(t,h,d)=>[x+dx*t-d*v,y+h,z+dz*t+d*u];
 weave(p,{length:L,rows:10,n:cells,y:.139,spacing:.078,slope:dy,r,phase,seed,point,tips:true,rad:.028,depth:.054});
 // 成束的顺坡上下缘。接口由独立立柱或回绞端头收住。
 for(const h of [.093,.89]){
   const pts=range(cells+1,j=>point(j/cells,h+dy*j/cells+.013*sin(j*1.65),-.013));
   cord(p,'willow',pts,.026,h>.8?1.21:.91,6);
 }
 for(let j=1;j<cells;j+=2){
   const q=point(j/cells,.862+dy*j/cells,-.002);
   if(!p.lod)bind(p,q,U,.05,2,.008,.92);
 }
}
export function fence(f,k,opt={}){
 const name='BDR_02'+f+'_'+k;
 const g=rootPart(name,opt,{front:Z,outside:'+Z',inside:'-Z',grade:0,step:relief,linear:true,blocksWalk:true,posts:[]});
 const r=rand((opt.seed??1785)+k*113+(f==='B'?312:0)),p=new Pen(opt);
 const mark=(q,kind)=>{stake(p,q,r,kind);g.userData.posts.push(q)};
 const edge=(name,point,normal)=>port(g,name,point,normal,'沿边拼口');
 const span=(a,b,n,phase=0)=>section(p,a,b,r,opt.seed??1785,n,phase);
 port(g,'base',[0,0,0],[0,-1,0],'边线支撑');
 if(f==='A'&&k===3){
   mark([0,0,0],'plain');edge('left',[0,0,0],[-1,0,0]);edge('right',[0,0,0],X);
 }else if(f==='A'&&k===4||f==='B'&&k===5){
   const x=f==='A'?-.135:-.164;
   mark([x,0,0],f==='A'?'end':'mouth');
   edge('left',[x,0,0],[-1,0,0]);port(g,'exit',[0,0,0],X,'出口线，向外留空');
 }else if(f==='B'&&k<=2){
   const dir=k===1?-1:1;
   span([-.5,0,0],[0,0,0],2);
   span([0,0,0],[0,0,dir*.5],2,1);
   mark([0,0,0],'corner');
   for(const y of [.228,.716]){
     cord(p,'twine',[[-.131,y,.073],[.046,y+.02,.089],[.095,y,.009],[.067,y-.016,dir*.132]],.015,1.13,5);
   }
   edge('left',[-.5,0,0],[-1,0,0]);edge('right',[0,0,dir*.5],[0,0,dir]);
   g.userData.linear=false;g.userData.outerNormals=[[0,0,1],[-dir,0,0]];
 }else{
   const w=f==='A'&&k===2?1:2;
   const x=w/2,h=f==='A'?0:k===3?relief:relief/2;
   if(f==='B'&&k===4){
     span([-x,0,0],[0,h,0],4);
     span([0,h,0],[x,h,0],4);
     mark([0,h,0],'plain');
   }else span([-x,0,0],[x,h,0],w*4);
   edge('left',[-x,0,0],[-1,0,0]);edge('right',[x,h,0],X);
   g.userData.grade=h;
 }
 p.attach(g,name);return g;
}
export function fenceAssembly(kind='field',opt={}){
 const g=group('BDR_02/'+kind),seed=opt.seed??1785;
 function put(f,k,x,y,z=0,yaw=0){
   return place(g,fence(f,k,{...opt,seed:seed+g.children.length}),x,y,z,yaw);
 }
 if(kind==='field'){
   // 两端收在 ±0.77 以内的外侧，中央 1.54 格保持自由。
   put('A',1,-1.905,0);put('A',4,-.77,0);
   put('B',5,.77,0,0,PI);put('A',2,1.434,0);
   put('A',3,-2.905,0);put('A',3,1.934,0);
 }else if(kind==='incline'){
   put('B',3,-1,0);put('B',4,1,relief);
   put('A',2,2.5,relief*1.5);
   for(const [x,y] of [[-2,0],[0,relief],[2,relief*1.5],[3,relief*1.5]])put('A',3,x,y);
 }else if(kind==='inner'||kind==='outer'){
   const dir=kind==='inner'?-1:1;
   put('A',2,-1,0);put('B',dir===1?2:1,0,0);put('A',2,0,0,dir,-dir*PI/2);
   for(const x of [-1.5,-.5])put('A',3,x,0);
   for(const z of [.5,1.5])put('A',3,0,0,z*dir);
 }else throw Error('未知篱段试拼 '+kind);
 return g;
}
