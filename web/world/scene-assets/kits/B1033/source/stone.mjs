import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {profile,half,flightPorts,landingPorts,joinPorts,saw} from './flight.mjs';
const p=profile();
const {count:n,going:d,w,depth:D,length:L,rise:r,entry:E}=p;
// 开口的矿化贝脊。凹下的末一室刻意不接回起点。
export function whorl(b,x,y,z,size=.12,dir=2){
 const pts=Array.from({length:19},(_,j)=>{
  const a=j*.464-.6,R=size*(1-j*.044);
  return [x+R*cos(a),y+R*sin(a),z];
 });
 b.tube('bronze',pts,size*.057,5,1.26);
 for(let i=1;i<8;i+=2){
  const a=pts[i],c=pts[i+11];b.tube('verdigris',[a,c],size*.045,5,1.3);
 }
}
export function ashlar(b,x,y,z,width,height,depth,light=1){
 b.box('salt',[x,y,z],[width,height,depth],Math.min(.014,height*.16),light);
}
// 重用 v1 的切角踏石、磨铜止口。取消单元方墩，齿形石芯连续落在两道侧券上。
export function WAY_05_1({variant=0}={}){
 return cached('WAY_05_1',variant,g=>{
  flightPorts(g,p);
  const b=new Shop(701+variant*23);
  b.shape('salt',saw(p,.059,.39),0,-w/2+.014,w/2-.014,0,.92,2);
  for(const s of both){
   const x=s*(w/2-.059);
   b.shape('slab',[[-.29,0],[-.43,0],[-L,half-.449],[-L,half-.322]],0,x-.051,x+.051,.004,1.18,2);
   b.shape('salt',[[-.205,.026],[-.319,.028],[-L,half-.345],[-L,half-.264]],0,x-.058,x+.058,.002,.72,2);
   // 侧边几处楔形浅凿，不把承重面分断。
   for(let i=1;i<n-1;i++){
    const z=-(i+.27)*d,y=(i+.20)*r-.069;
    b.cyl('flag',[s*(w/2-.013),y,z],.037,.01,8,1.28,0,.003);
    if(i%3===1)b.stud([s*(w/2-.007),y,z],.019,0,'verdigris',1.42,s);
   }
  }
  for(let j=0;j<n-1;j++){
   const y=(j+1)*r,z=-j*d,cut=(j%2?1:-1)*(.155+.075*roll(j,variant));
   // 净进深不计磨掉的倒角。鼻口与踏石外边均齐踢面，不占相邻步面。
   for(const s of both){
    const len=w/2-s*cut;
    b.shape('slab',rect((s*w/2+cut)/2,z-(d+.058)/2,len-.003,d-.061,.011),1,y-.061,y,.004,1.14+.31*roll(j,s,variant));
   }
   b.shape('flag',rect(0,z-.029,w-.002,.058,.009),1,y-.084,y,.004,1.50);
   b.box('salt',[0,y-.109,z+.0005],[w-.054,.04,.006],.002,.54);
   for(const s of both){
    b.box('bronze',[s*(w/2-.137),y-.051,z+.001],[.116,.012,.006],.002,1.27);
   }
  }
  b.finish(g,'stone-flight');
 });
}
// 平台的两道横拱采用各自的拱脚和拱心石。拱背实心，承接转向台。
export function stoneTrestle(b,W,D,H=half){
 const R=W/2-.343,base=-H,h=-.24,cy=-1.14,rise=.62,rx=R+.145,ry=rise+.144;
 for(const z of [-.17,-D+.17]){
  for(const s of both){
   const x=s*(W/2-.177);
   ashlar(b,x,base+.076,z,.354,.152,.34,1.18);
   ashlar(b,x,base+.19,z,.306,.078,.313,.87);
   for(let j=0;j<2;j++)ashlar(b,x,base+.23+(j+.5)*.177,z,.267,.177,.267,.93+j*.22);
   ashlar(b,x,cy-.054,z,.354,.108,.332,1.25);
   const back=[];
   for(let j=0;j<=8;j++){
    const a=j*PI/16;back.push([s*rx*cos(a),cy+ry*sin(a)]);
   }
   back.push([0,h],[s*W/2,h],[s*W/2,cy]);
   b.shape('salt',back,2,z-.13,z+.13,0,.96);
  }
  for(let j=0;j<13;j++){
   const a=PI*j/13+.002,c=PI*(j+1)/13-.002,k=j===6;
   const block=[[R*cos(a),cy+rise*sin(a)],[R*cos(c),cy+rise*sin(c)],[rx*cos(c),cy+ry*sin(c)],[rx*cos(a),cy+ry*sin(a)]];
   b.shape(k?'flag':'slab',block,2,z-(k?.18:.154),z+(k?.18:.154),.004,k?1.35:1.05+.16*(j%2));
  }
  for(const s of both)ashlar(b,s*(W/2-.174),cy+.076,z,.29,.152,.266,1.01);
  if(z<-.5)b.frame([0,cy+.698,z-.183],[0,PI,0],()=>whorl(b,0,0,0,.054));
 }
 for(const s of both){
  const x=s*(W/2-.157);
  b.box('slab',[x,-.348,-D/2],[.257,.205,D-.29],.009,1.03);
  b.box('flag',[x,-.255,-D/2],[.302,.048,D-.01],.005,1.16);
 }
}
export function stonePave(b,W,depth,theme=0){
 b.box('salt',[0,-.125,-depth/2],[W,.237,depth],.006,.84);
 const rows=4;
 for(let j=0;j<rows;j++){
  const z=-(j+.5)*depth/rows,count=theme?2+(j%2):4+(j%2);
  for(let i=0;i<count;i++){
   const len=W/count,x=(i-(count-1)/2)*len;
   b.shape((j+i+theme)%3?'slab':'flag',rect(x,z,len-.003,depth/rows-.003,.009),1,-.065,0,.003,1.19+.22*roll(i,j,theme));
  }
 }
 for(const s of both){
  b.box('flag',[0,-.128,s>0?-.01:-depth+.01],[W-.01,.049,.027],.004,1.38);
  b.box('salt',[s*(W/2-.013),-.163,-depth/2],[.03,.039,depth-.02],.004,1.22);
 }
}
export function WAY_05_2(){
 return cached('WAY_05_2',0,g=>{
  landingPorts(g,p);
  const top=new Shop(730),base=new Shop(740);
  stonePave(top,2*w,D);top.finish(g,'landing-surface');
  stoneTrestle(base,2*w,D);base.finish(g,'vault');
 });
}
function stoneEnd(upper){
 return cached('WAY_05_'+(upper?3:4),0,g=>{
  joinPorts(g,p,upper);
  const b=new Shop(upper?792:782);
  b.frame([0,0,0],[0,PI,0],()=>stonePave(b,w,E,upper?1:2));
  if(upper){
   // 楼面方向设有一对真正落地的支柱和斜托，梁下留出横穿位置。
   for(const s of both){
    const x=s*(w/2-.122),z=E-.154;
    b.box('nut',[x,-1.86,z],[.164,3.244,.164],.009,1.15);
    for(const y of [-3.502,-.347])ashlar(b,x,y,z,.239,.196,.253,1.04);
    b.box('iron',[x,-.498,z],[.19,.107,.19],.008,1.29);
    b.beam('grain',[x,-.84,z],[x,-.291,.448],.121,.107,.005,1.03,X);
    b.box('nut',[x,-.319,E/2],[.134,.15,E],.006,1.02);
    b.box('iron',[x,-.262,.043],[.148,.208,.091],.005,1.33);
    b.stud([x,-.301,-.006],.033,2,'bronze',1.62,-1);
   }
   b.box('salt',[0,-.326,.103],[w-.076,.176,.19],.006,.87);
  }else{
   for(const s of both)b.box('flag',[s*(w/2-.11),-.238,E/2],[.199,.043,E],.006,.91);
  }
  b.finish(g,upper?'head-bed':'foot-bed');
 });
}
export const WAY_05_3=()=>stoneEnd(true),WAY_05_4=()=>stoneEnd(false);
