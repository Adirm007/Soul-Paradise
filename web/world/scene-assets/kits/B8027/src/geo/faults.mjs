// 折面边界在本格内向里凿，接口的端点始终是直立实边。岩层附件按弧长跟随断面。
// face 的正视局部坐标从左到右 0…1、从顶到底 0…−0.72，正 Z 朝外。
import {TAU,range,lerp,rand,clamp} from './pixel.mjs';
import {Pen,add,sub,offset,scale,at,unit,len,radial,up,color,pick} from './builder.mjs';
import {axes,dirs,corners,skin,clipFace} from './joins.mjs';
import {stone,slab,cobble,breakage,flake,round,crystal,grit,cord,lozenge,hollow,localPen} from './forms.mjs';

const ledges={
  strand:[[0,0],[.075,.21],[.14,.49],[.29,.83],[.39,.42],[.53,.47],[.66,.89],[.81,.65],[1,0]],
  reef:[[0,0],[.102,.24],[.169,.92],[.308,1.27],[.389,.61],[.47,.84],[.58,.51],[.722,1.26],[.86,.81],[1,0]],
  tundra:[[0,0],[.156,.53],[.241,.63],[.368,1.15],[.522,.72],[.651,1.03],[.792,.73],[1,0]],
  floe:[[0,0],[.086,.62],[.329,1.08],[.52,.87],[.625,1.09],[.83,.51],[1,0]],
  tafoni:[[0,0],[.12,.26],[.198,.74],[.312,.51],[.44,.91],[.582,1.03],[.723,1.51],[.855,1.24],[1,0]],
  verdigris:[[0,0],[.162,.61],[.32,.46],[.395,1.14],[.553,.92],[.713,.87],[.879,.49],[1,0]],
  sedge:[[0,0],[.078,.25],[.19,.72],[.261,1.19],[.43,1.3],[.581,.78],[.66,1.26],[.851,.86],[1,0]],
  druse:[[0,0],[.165,.31],[.391,1.12],[.487,1.26],[.558,.76],[.761,1.14],[.849,.98],[1,0]],
  hypha:[[0,0],[.128,.43],[.287,.73],[.452,1.12],[.599,1.27],[.737,.89],[.852,.63],[1,0]],
  ropeflow:[[0,0],[.098,.34],[.172,.26],[.25,1.11],[.38,.87],[.536,1.15],[.73,.68],[.842,.77],[1,0]],
  granite:[[0,0],[.11,.32],[.225,.64],[.364,.98],[.467,.83],[.55,1.26],[.695,1.07],[.852,.53],[1,0]]
};
const {sin,cos}=Math;
function seam(p,r,x0,x1,base,wave,size,inks,n=12,lean=0,polish=false) {
  const phase=r(-1.3,1.3);
  const points=range(n,i=>{
    const x=lerp(x0,x1,i/(n-1)),y=base+wave*sin(x*8+phase)+lean*(x-.5)+r(-.009,.009);
    return [x,y,-.061,size*(.67+.34*sin(1.62*i))];
  });
  cord(p,points,inks[0],size,6,{axis:up,mat:polish?'polish':'grain'});
  if(inks[1])cord(p,points.map(([x,y,z,w])=>[x,y+w*.36,z+w*.78,w*.27]),inks[1],size*.48,4);
  return points;
}
// 夹层和外缘都可共用的断面语汇。每一类均有独立形体和沉积方向。
const veins={};
const floorLayer=(i,n)=>Math.floor(i/n);
const bore=(p,r,f,x,y,s,bleach=false)=>{
 const a=f.rock,b=f.accent;
 hollow(p,r,[x,y,-.057],[0,0,1],[1,0,0],s,r(.65,1.07),s*.43,
   [a[3],bleach?b[3]:a[5],bleach?b[5]:a[7],a[2],a[0]],7);
};
veins.strand=(p,r,f,rich)=>{
 const {rock:a,accent:b}=f;
 for(const [i,level] of [-.2,-.42,-.53].entries()){
   const l=seam(p,r,.04,.96,level,.026,.012,[a[i+1],a[i+5]],13,.05);
   for(let j=1;j<12;j+=rich?1:2) {
     const v=add(l[j],[r(-.023,.016),-.004,.002]);
     stone(p,r,v,.028,.017,.018,j%3?a[4+j%3]:b[j%4+2],{profile:flake,n:5,slope:[.37,0]});
   }
 }
};
veins.reef=(p,r,f,rich)=>{
 for(let i=0;i<(rich?17:10);i++){
   const x=.087+i%6*.158+r(-.024,.034),y=-.145-.18*Math.floor(i/6)+r(-.058,.049);
   bore(p,r,f,x,y,r(.033,.073),i<6);
 }
 seam(p,r,.03,.95,-.271,.031,.012,[f.rock[1],f.accent[3]]);
};
veins.tundra=(p,r,f,rich)=>{
 const {rock:a,accent:b}=f;
 for(let i=0;i<3;i++){
   const x=.16+i*.314;
   const path=[[x-.014,-.048,-.061,.069],[x+.034,-.197,-.063,.061],[x-.026,-.399,-.056,.033],[x,-.62,-.063,.006]];
   cord(p,path,b[3],.04,5,{mat:'resin',ringTint:[b[5],b[4],b[3],a[4]]});
   for(let j=0;j<4;j++)stone(p,r,[x+.072+r(-.021,.04),-.157,-.067],.034,.074,.036,b[j%3],{profile:cobble,n:5});
 }
};
veins.floe=(p,r,f,rich)=>{
 const {rock:a,accent:b}=f;
 for(let j=0;j<5;j++){
   const x=.04+j*.178,d=.09+r(0,.065);
   const A=[x,-.066,-.058],B=[x+d,-.101,-.052],C=[x+d+.064,-.633,-.051],D=[x+.053,-.576,-.059];
   p.quad(A,B,C,D,[b[4],a[6],a[3],a[5]],'ice.face');
   cord(p,[A,at(B,C,.39),C],b[j%3===0?4:2],.008,4,{mat:'polish',fade:.16});
   for(let i=0;i<(rich?7:4);i++){
     const h=r(.24,.82);
     stone(p,r,add(at(A,D,h),[r(.008,.086),-.01,.006]),.014,.019,.012,b[i%2+4],{profile:cobble,n:5,mat:'polish'});
   }
 }
};
veins.tafoni=(p,r,f,rich)=>{
 const a=f.rock;
 for(let i=0;i<3;i++)seam(p,r,.022,.978,-.134-.226*i,.008,.013,[a[2+i],a[6]],13);
 for(let i=0;i<(rich?16:11);i++)bore(p,r,f,.087+i%7*.134+r(-.014,.024),-.55+.127*Math.floor(i/7)+r(-.034,.031),r(.027,.063)*(i>=7?.73:1));
};
veins.verdigris=(p,r,f,rich)=>{
 const {rock:a,accent:b}=f;
 for(let i=0;i<3;i++){
   const x=.172+i*.303;
   const vein=range(10,j=>[x+.021*sin(1.81*j)+.019*(j-4),-.066-.064*j,-.055,r(.019,.039)]);
   cord(p,vein,b[2],.032,6);
   const strip=vein.map(([x,y,z,s])=>[x+.006,y,z+s*.79,s*.45]);
   cord(p,strip,a[6],.021,5,{mat:'copper',ringTint:strip.map((_,i)=>a[4+i%4])});
   for(let j=1;j<9;j+=rich?1:2)stone(p,r,add(vein[j],[j%2?-.048:.049,0,-.007]),.024,.051,.028,b[2+j%3],{profile:grit,n:5});
 }
};
veins.sedge=(p,r,f,rich)=>{
 const b=f.accent;
 for(let j=0;j<(rich?13:8);j++){
   const x=.081+j*.84/(rich?13:8);
   const d=r(.14,.43),l=r(-.067,.067);
   cord(p,[[x,-.052,-.061],[x+l,-.133,-.055],[x-.04,-d,-.054],[x+l,-d-.152,-.071]],b[2+j%3],.014,5,{fade:.24});
 }
 for(let j=0;j<3;j++)seam(p,r,.054,.946,-.098-j*.066,.022,.014,[b[2],b[4]],14,.07);
};
veins.druse=(p,r,f,rich)=>{
 for(let j=0;j<(rich?17:10);j++){
   const x=.09+j*.79/(rich?17:10),s=r(.03,.061),y=-.427+.095*sin(9*x);
   stone(p,r,[x,y,-.066],s,r(.064,.257),s*.86,f.accent[2+j%3],
    {profile:[[0,.88],[.7,1],[1,.12]],n:6,rough:.05,chip:0,lean:[.039,.019],rock:[f.accent[1],f.accent[3]],cap:f.accent[5],mat:'polish'});
 }
};
veins.hypha=(p,r,f,rich)=>{
 const b=f.accent;
 for(let j=0;j<4;j++){
   const l=seam(p,r,.058,.942,-.121-.137*j,.067,j===1?.043:.016,[b[1],b[4]],16,.057);
   for(let k=1;k<14;k+=4){
     const v=l[k];cord(p,[v,add(v,[.041,-.069,.01]),add(v,[.145,-.096,.011])],b[4],.008,4,{fade:.34});
   }
   bore(p,r,f,.154+j*.223,l[4][1],.054,true);
 }
};
veins.ropeflow=(p,r,f,rich)=>{
 const a=f.rock;
 for(let j=0;j<4;j++)seam(p,r,.038,.962,-.078-.059*j,.026,.029,[a[3+j%2],a[5]],16,.03);
 for(let j=0;j<7;j++){
   const h=r(.094,.22);
   stone(p,r,[.11+j*.13,-.565+r(-.071,.09),-.08],.093,h,.058,a[2+j%3],
     {profile:breakage,n:5,rough:.23,slope:[.23,.16],cap:a[5]});
 }
};
veins.granite=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  for(let i=0;i<(hero?7:4);i++) {
    const x=.147+.221*(i%4),y=-.294-.192*floorLayer(i,4)+r(-.033,.046);
    stone(p,r,[x,y,-.079],.112,r(.128,.204),.068,a[3+i%3],{n:7,profile:round,rough:.09,cap:i%3===0?b[3]:a[6]});
    for(let j=0;j<(hero?4:2);j++)stone(p,r,[x+r(-.084,.086),y+.134,-.061],.036,.041,.037,b[2+j%3],{profile:grit,n:5});
  }
  const path=seam(p,r,.054,.946,-.533,.053,.03,['#5c382e','#a76b42'],11,.053);
  for(const j of [2,5,8])cord(p,[path[j],[.12+.087*j,-.593,-.049],[.094+.087*j,-.663,-.093]],'#79422f',.013,4,{fade:.16});
};

// 两端约束保持顶边和脚边不动。弧长参数防止在凹角挤成一团。
export function escarpment(p,ctx,top,r,{hero=false,cliff=false,closed=false,tight=false,part=1}={}){
  const {f,depth,far}=ctx,span=top.length-1;
  const lengths=[0],profile=ledges[f.key];
  for(let i=0;i<span;i++)lengths.push(lengths[i]+Math.hypot(top[i+1][0]-top[i][0],top[i+1][2]-top[i][2]));
  const length=lengths[span],recess=(tight?.27:1)*(hero?.116:cliff?.076:.054)*(depth/.72);
  const normals=top.map((q,i)=>{
    const a=top[i===0?closed?span-1:0:i-1],b=top[i===span?closed?1:span:i+1];
    return unit([b[2]-a[2],0,a[0]-b[0]]);
  });
  // 在实际三角面上逐点内插，不能把悬臂层的外缘当作深处的锚面。
  // 与 skin 的三角剖分同向。平面参数是沿边距离和绝对高度。
  function seat(s,y,z){
    let j=0;
    s=clamp(s,.014*length,.986*length);
    while(j<span-1&&lengths[j+1]<s)j++;
    const u=(s-lengths[j])/(lengths[j+1]-lengths[j]),n=unit(at(normals[j],normals[j+1],u));
    const a=rows[j],b=rows[j+1];
    const origin=at(a[0],b[0],u),h=origin[1]+y*depth/.72;
    let k=1;
    while(k<a.length-1&&lerp(a[k][1],b[k][1],u)>h)k++;
    const diag=at(a[k-1],b[k],u);
    const v=at(a[k-1],b[k-1],u),w=at(a[k],b[k],u);
    const point=h>diag[1]&&u>1e-9?at(v,diag,(v[1]-h)/(v[1]-diag[1])):u<1-1e-9?at(diag,w,(diag[1]-h)/(diag[1]-w[1])):w;
    const gap=Math.max(.001,Math.hypot(point[0]-origin[0],point[2]-origin[2]));
    const dx=(z+.054)*(depth/.72)*(tight?.24:closed?.76:1);
    // 安装直面在格界内保留一层薄皮。外露切面可沿法向伸出短小崩片。
    const height=cliff?dx:dx<=0?dx:gap*.91*Math.tanh(dx/(gap*.91));
    return offset(point,n,height);
  }
  const rows=top.map((pt,i)=>{
    const x=lengths[i],gain=closed?1:Math.min(1,7*x/length,7-7*x/length);
    const line=far&&!hero?[[0,0],[.36,.68],[1,0]]:profile;
    return line.map(([h,d],j)=>{
      if(j===0)return pt;
      if(j===line.length-1)return add(pt,[0,-depth,0]);
      const jitter=(f.key==='prism'?.006:.019)*gain;
      const k=h+sin(6.47*x+1.7*j)*jitter+r(-.59,.59)*jitter;
      const dz=-(d+r(-.076,.076))*recess*gain;
      return add(offset(pt,normals[i],dz),[0,-k*depth,0]);
    });
  });
  if(closed)rows[span]=rows[0];
  const aligned=['tafoni','verdigris','floe'].includes(f.key);
  const repeat=aligned?(closed?2:1):length;
  const parity=ctx.grid?Math.abs(ctx.grid[0]+ctx.grid[1])%2:ctx.variant%2;
  const shift=aligned?part*.5:ctx.variant*.126;
  skin(p,ctx,top,rows,cliff?normals:null,closed,repeat/length,shift);
  if(far&&!hero)return;
  const count=closed?3:length>1.58?2:1;
  for(let i=0;i<count;i++){
    const project=([x,y,z])=>{
      const t=(i+.063+.874*x)/count;
      const distance=length*(1-t);
      return seat(distance,y,z);
    };
    const l=localPen(p,project);
    const mapU=x=>shift+(1-(i+.063+.874*x)/count)*repeat*.5;
    if(hero||cliff)veins[f.key](l,r,f,hero||closed&&i===1,mapU);
    else {
      // 内接的平直侧面保留材料自己的主要夹层，细小颗粒只在剖面和切边加密。
      if(['floe','verdigris','tundra','tafoni'].includes(f.key))veins[f.key](l,r,f,false,mapU);
      else{
        const a=f.rock;
        for(let j=0;j<5;j++){
          const x=.133+.184*j,y=r(-.528,-.203),s=r(.025,.052);
          stone(l,r,[x,y,-.054],s*1.42,s*1.2,.039,a[3+j%3],{profile:grit,n:5});
        }
      }
    }
  }
}
export function exterior(p,ctx,r,section=false,skip=''){
  const {faces,step,atFloor,far}=ctx;
  for(let i=0;i<4;i++){
    const side=dirs[i],hero=section&&i===2;
    if(skip.includes(side))continue;
    if(!hero&&(!faces.includes(side)||far||step&&i%2)){
      clipFace(p,ctx,side);continue;
    }
    const [x,z]=corners[i],[u,w]=corners[(i+1)%4],n=hero?18:8;
    const top=range(n+1,j=>{
      const a=lerp(x,u,j/n),b=lerp(z,w,j/n);
      return [a,atFloor(a,b),b];
    });
    escarpment(p,ctx,top,r,{hero,part:i});
  }
}
