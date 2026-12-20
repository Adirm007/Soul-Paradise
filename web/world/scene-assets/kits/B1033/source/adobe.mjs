// 荒原墙的窄盲口保留厚实背芯。不注册为门窗，不能透过墙芯进入下一室。
import {Shop,cached,group,mount,both,PI,TAU,sin,cos,roll,rect,X,Y,Z} from './forge.mjs';
import {section,keyOf,top,foot,footing,capRail} from './wall-core.mjs';
const C=1.947,R=.107,base=1.229;
function arch(b,x,half,side,v){
 const z=side*.261,tint=side>0?1:.94;
 const curve=(r,a)=>[x+r*cos(a),C+r*sin(a)];
 // 逐块辐射砌筑。切出内轮廓，暗部由真实凹进的窄口与背芯提供。
 const angle=PI/9;
 const cut=[[x-half,.94],[x-R,.94],[x-R,C]];
 for(let i=8;i>=0;i--)cut.push(curve(R,i*angle));
 cut.push([x+R,.94],[x+half,.94],[x+half,top],[x-half,top]);
 b.shape('plaster',cut,2,side>0?.16:-.261,side>0?.261:-.16,0,tint);
 b.box('plaster',[x,(base+.94)/2,z*.81],[R*2,base-.94,.1],0,tint);
 for(let j=0;j<9;j++){
  const r=j===4?.226:.192;
  const a=j*angle+.009,u=(j+1)*angle-.009;
  const panel=[curve(R-.003,a),curve(r,a),curve(r,u),curve(R-.003,u)];
  b.shape('fired',panel,2,z-.026,z+.026,.002,1.15+.33*roll(j,v));
 }
 for(const s of both){
  for(let j=0;j<5;j++){
   const h=(C-base)/5;
   b.box(j%2?'sand':'fired',[x+s*(R+.034),base+(j+.5)*h,z],[.077,h-.006,.046],.003,1.13+.21*roll(j,s,v));
  }
  b.box('flag',[x+s*(R+.038),C-.039,z],[.121,.051,.084],.004,1.15);
 }
 b.box('slab',[x,base-.027,z],[.492,.077,.122],.006,1.12);
 b.box('sand',[x,base+.316,side*.159],[.207,.668,.012],.003,.32);
}
// 灰皮脱落处露出分层土坯、碎石和麻筋。各段裂纹只依赖局部种子。
function scar(b,x,y,z,d,side,v){
 const tex=v%3?'sand':'fired';
 const hull=[[-.48,-.04],[-.192,-.23],[.23,-.19],[.51,-.07],[.299,.073],[.161,.184],[-.026,.216],[-.372,.093]];
 const surface=hull.map(([u,h],j)=>[x+u*d,y+h*d*(.42+roll(v,j))]);
 b.shape(tex,surface,2,z-.005,z+.005,0,1.13);
 for(let j=0;j<3;j++)b.box('sand',[x+(.22-j*.166)*d,y+.013*j,z+side*.006],[d*(.053+.13*roll(j,v)),.011,.006],.001,1.51);
}
export function adobe(n,o={}){
 const W=o.length??[0,1,2,.50,1][n],l=-W/2,r=W/2,v=o.variant??1;
 return section('07',keyOf('07','A',n),W,(g,B)=>{
  const [stone,lower,upper,head]=B;
  if(n===4){capRail(head,l,r,'07',v);g.userData.portY=top;mount(g,'seat',[0,top,0],[0,-1,0]);return}
  footing(stone,l,r,'07',v);
  lower.box('salt',[0,.349,0],[W,.338,.514],0,.84);
  for(let j=0;j<2;j++){
   const N=Math.ceil(W/.374)+(j%2);
   for(let i=0;i<N;i++)lower.box(i%3?'slab':'salt',[l+(i+.5)*W/N,.272+j*.168,0],[W/N-.006,.165,.554+.027*roll(i,j,v)],.009,1.28+.29*roll(i,v,j));
  }
  lower.box('flag',[0,.521,0],[W,.051,.57],.003,1.22);
  lower.box('sand',[0,.741,0],[W,.398,.523],.001,1.14);
  upper.box('sand',[0,(top+.94)/2,0],[W,top-.94,.324],0,.82);
  const count=W<.75?0:W<1.63?1:2;
  for(const s of both){
   if(count)for(let i=0;i<count;i++)arch(upper,l+(i+.5)*W/count,W/count/2,s,v+i);
   else upper.box('plaster',[0,(top+.94)/2,s*.21],[W,top-.94,.102],0,1.01);
   for(let j=0;j<Math.ceil(W*2.7);j++){
    const x=l+(j+.5)*W/Math.ceil(W*2.7);
    const d=.194+.096*roll(j,s,v);
    scar(lower,x,.71+.135*roll(j,10,v),s*.262,d,s,v+j);
   }
   for(let i=0;i<(count||1);i++){
    const a=W/(count||1),x=l+(i+.5)*a;
    if(a>.72)scar(upper,x+s*(a/2-.113),1.154+.74*roll(i,v,s),s*.261,.193,s,v+i);
    const u=x-s*a*.326,z=s*.265;
    upper.tube('sand',[[u,2.54,z],[u+.034,2.397,z],[u+.013,2.342,z],[u+.041,2.277,z]],.006,4,.79);
   }
  }
  if(o.crown)capRail(head,l,r,'07',v);
  g.userData.blindSlots=count;mount(g,'cap',[0,top,0]);
 },o);
}
