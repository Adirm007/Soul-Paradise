// 折面边界在本格内向里凿，接口的端点始终是直立实边。岩层附件按弧长跟随断面。
// face 的正视局部坐标从左到右 0…1、从顶到底 0…−0.72，正 Z 朝外。
import {TAU,range,lerp,rand,clamp} from './pixel.mjs';
import {Pen,add,sub,offset,scale,at,unit,len,radial,up,color,pick} from './builder.mjs';
import {axes,dirs,corners,skin,clipFace} from './joins.mjs';
import {oreLine,limeBand} from './wallpaint.mjs';
import {stone,slab,cobble,breakage,flake,round,crystal,grit,cord,lozenge,hollow,localPen} from './forms.mjs';

const ledges={
  clay:[[0,0],[.052,.1],[.134,.18],[.188,.78],[.337,1],[.46,.62],[.62,1.14],[.79,1.18],[.928,.38],[1,0]],
  slate:[[0,0],[.11,.32],[.23,.87],[.3,.34],[.45,1.18],[.59,.57],[.74,1.09],[.85,.38],[1,0]],
  travertine:[[0,0],[.104,.12],[.198,.68],[.36,1],[.424,.15],[.563,.97],[.716,1],[.805,.32],[.946,.53],[1,0]],
  halite:[[0,0],[.069,.09],[.21,.21],[.26,.73],[.371,1.32],[.528,1.28],[.711,.81],[.843,.56],[1,0]],
  alluvium:[[0,0],[.113,.49],[.23,.97],[.351,.47],[.543,1.19],[.652,.75],[.814,.82],[.93,.26],[1,0]],
  dune:[[0,0],[.115,.39],[.263,1],[.321,.49],[.415,.81],[.593,1.27],[.764,.69],[.885,.34],[1,0]],
  clinker:[[0,0],[.152,.56],[.264,.81],[.34,1.28],[.56,.89],[.674,1.23],[.862,.61],[1,0]],
  ore:[[0,0],[.094,.63],[.235,.99],[.436,1.22],[.636,.88],[.77,1.23],[.866,.54],[1,0]],
  ash:[[0,0],[.104,.24],[.172,1.18],[.328,.94],[.465,.58],[.674,1.1],[.742,.7],[.86,.78],[1,0]],
  cullet:[[0,0],[.063,.29],[.186,.22],[.343,.93],[.45,1.23],[.587,1.02],[.733,1.21],[.88,.46],[1,0]],
  prism:[[0,0],[.102,.78],[.219,1.13],[.624,1.14],[.696,.77],[.805,.96],[.939,.31],[1,0]],
  tuff:[[0,0],[.081,.19],[.187,1.06],[.36,1.18],[.421,.72],[.53,1.21],[.75,1.04],[.826,.42],[1,0]],
  flowstone:[[0,0],[.079,.31],[.165,.52],[.284,1.26],[.48,1.47],[.663,1.29],[.764,.69],[.837,.77],[1,0]],
  peat:[[0,0],[.108,.39],[.184,.86],[.316,1.18],[.438,.84],[.542,1.1],[.73,1.27],[.863,.49],[1,0]],
  silt:[[0,0],[.098,.17],[.212,.6],[.31,1.23],[.47,1.17],[.627,.82],[.748,.96],[.864,.39],[1,0]],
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
veins.clay=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  const n=hero?7:4;
  for(let i=0;i<n;i++){
    const x=.112+i*.776/(n-1),z=r(-.084,-.064),w=hero?.081:.101;
    stone(p,r,[x,-.164+r(-.022,.02),z],w,.067,.059,a[3+i%3],
      {profile:slab,yaw:r(-.17,.17),slope:[r(-.24,.34),.21],rough:.083,rock:[a[2],a[3],a[5]],cap:a[6]});
    const y=r(-.56,-.31),s=r(.024,.059);
    stone(p,r,[x,y,-.071],s,s*1.42,s*.85,i%3===2?a[5]:b[4],{n:5,profile:cobble,cap:b[5]});
  }
  seam(p,r,.072,.928,-.409,.034,.042,[b[1],b[3]],12,-.18,true);
  if(hero){
    // 侧壁埋着断开的中空陶结核，芯部呈暗色，不透光。
    for(const [x,y,d] of [[.349,-.293,.105],[.527,-.265,.056],[.63,-.31,.032]]){
      hollow(p,r,[x,y,-.064],[0,0,1],[1,0,0],d,.75,.051,[a[2],b[4],a[6],b[1],a[0]],10);
    }
  }
};
veins.slate=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  for(let i=0;i<(hero?11:6);i++){
    const x=.21+(i%3)*.284+r(-.047,.051),y=-.603+floorLayer(i,3)*.109+r(-.018,.022);
    const s=r(.113,.159),angle=r(.42,.61);
    const center=[x,y,-.068];
    stone(p,r,center,s,.054,.048,a[2+i%4],{n:5,profile:flake,rough:.14,lean:[.048,0],
      slope:[.94,.05],rock:[a[2],a[6]],cap:a[5+i%3],start:.35});
    const path=[[-.97,-.77],[-.38,-.27],[.42,.42],[1,.88]].map(([u,v])=>[x+u*s,y+.08+v*s*angle,-.054]);
    cord(p,path,i%4===1?b[4]:a[6],i%4===1?.009:.0054,4,{fade:.41});
  }
};
const floorLayer=(i,n)=>Math.floor(i/n);
veins.travertine=(p,r,f,hero,mapU)=>{
  const {rock:a,accent:b}=f;
  const drift=r(-1.42,1.42);
  for(let k=0;k<3;k++){
    const level=x=>-(9.88+8.51*k+limeBand(mapU(x))+.22*sin(14*x+k+drift))/48;
    const steps=hero?27:19;
    const path=range(steps,j=>{
      const x=j/(steps-1),t=(k+x*3.58+drift)*2.93;
      const w=.012+.016*(.8+.41*cos(t)+.32*sin(x*22.41+k))*(hero?1.28:.97);
      const grow=Math.min(1,x*10,(1-x)*10);
      return [x,level(x)+r(-.003,.003),-.056+r(-.006,.005),w*(.31+.69*grow)];
    });
    cord(p,path,k===2?b[3]:a[5],.028,6,{axis:up});
    cord(p,path.map(([x,y,z,w])=>[x,y+.38*w,z+.79*w,w*.36]),k===2?b[2]:a[8],.011,4);
    if(k===2)continue;
    const cluster=r(.17,.79),count=hero?7:4;
    for(let j=0;j<count;j++){
      const x=clamp(cluster+(j-(count-1)/2)*.059+r(-.018,.018),.084,.916);
      const h=r(.029,.109),s=r(.022,.049);
      stone(p,r,[x,level(x)-h*.84,-.053],s,h,.042,a[6],{n:6,profile:[[0,.27],[.51,.77],[1,1]],rough:.15});
    }
  }
  if(hero)for(let i=0;i<6;i++)hollow(p,r,[.216+i*.103,r(-.459,-.4),-.081],[0,0,1],[1,0,0],r(.022,.043),.77,.044,[a[3],a[6],a[7],b[2],a[0]],7);
};
veins.halite=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  const n=hero?21:10;
  for(let j=0;j<n;j++){
    const x=.081+.829*j/(n-1),s=r(.024,.064);
    const h=-.176-.051*sin(x*9)-r(.01,.057);
    stone(p,r,[x,h,-.063],s,1.41*s,s,a[6+j%3],{n:4,profile:crystal,start:.79,yaw:r(-.31,.39),slope:[.156,.02],rough:.044,mat:'polish'});
    if(j%4===0)lozenge(p,r,[x+.028,h-s*.61,-.055],s*.39,a[6],.31);
  }
  seam(p,r,.079,.914,-.444,.067,.022,[b[1],b[3]],12,-.09,true);
  if(hero)for(let i=0;i<5;i++){
    const x=.337+i*.074;
    cord(p,[[x,-.225,-.062],[x-.011,-.311,-.043],[x+.019,r(-.485,-.368),-.063]],b[2],.008,4,{fade:.33,mat:'polish'});
  }
};
veins.alluvium=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  for(let row=0;row<3;row++){
    const count=(hero?11:7)+row,rad=[.057,.032,.046][row];
    for(let j=0;j<count;j++){
      const x=.093+.818*j/(count-1),y=-.193-.179*row+.039*sin(x*7.3),s=rad*r(.75,1.22);
      const colors=r()<.51?a:b;
      stone(p,r,[x,y,-.064],s*1.29,s*r(.74,1.49),s*.86,pick(r,colors.slice(2,6)),
        {n:6,profile:cobble,rough:.12,yaw:r(-.41,.33),slope:[r(-.27,.27),.07]});
    }
  }
};
veins.dune=(p,r,f,hero)=>{
  const {rock:a}=f;
  for(let j=0;j<(hero?4:2);j++){
    seam(p,r,.071,.924,-.225-j*.104,.041,.022,[a[j%2?2:3],a[j%2?4:6]],13,.19);
  }
  // 被风掏空的薄层下面滚落一小束砂，靠着坡脚，表面有实心的微砾。
  for(let j=0;j<(hero?28:13);j++){
    const x=.484+r(-.24,.203),s=r(.009,.032),h=-.61+.23*(1-Math.abs(x-.46)*4)*r(.16,.91);
    stone(p,r,[x,h,-.056],s,s*.85,s*.79,a[3+j%4],{profile:grit,n:4});
  }
};
veins.clinker=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  for(let i=0;i<(hero?11:5);i++){
    const x=.12+(i%4)*.246+r(-.047,.036),y=-.568+floorLayer(i,4)*.16+r(-.043,.051);
    const s=r(.065,.1);
    stone(p,r,[x,y,-.077],s*1.17,s*r(1.17,1.76),.061,i%3===1?b[4]:a[3+i%3],
      {n:i%3===1?4:6,profile:breakage,start:.79,yaw:r(-.2,.2),slope:[r(-.28,.26),0],cap:i%3===1?b[5]:a[5]});
    if(i%3===0)hollow(p,r,[x,y+s*.56,-.036],[0,0,1],[1,0,0],s*.37,.76,.026,[a[2],a[4],a[6],a[1],a[0]],7);
    if(i%3===2)cord(p,[[x-.03,y+s,-.03],[x,y+s*.64,-.019],[x+.028,y+.012,-.037]],'#45606a',.011,5,{mat:'resin',fade:.4});
  }
};
veins.ore=(p,r,f,hero,mapU)=>{
  const {rock:a,accent:b}=f;
  // 沿 bank UV 反算交点，矿带随实际弧长伸展，凹处收窄。
  const path=range(25,j=>{
    const x=j/24;
    const y=-(oreLine(mapU(x))+.33)/48;
    return [x,y,-.059,.007+Math.min(1,x*7,(1-x)*7)*(.018+.006*cos(x*23.5))];
  });
  cord(p,path,b[2],.034,6,{mat:'polish'});
  cord(p,path.map(([x,y,z,s])=>[x,y+.007,z+s*.93,s*.32]),b[4],.012,5);
  for(let j=3;j<23;j+=hero?3:5){
    const [x,y,z]=path[j],s=r(.029,.056);
    stone(p,r,[x,y-s*.56,z],s,s*1.28,s*.84,j%3===0?b[4]:b[2],{profile:crystal,mat:'polish',n:5,slope:[.31,0]});
    const node=[x+.031,y-.096,-.058];
    cord(p,[[x,y,-.046],node,[x+.024,Math.max(-.687,y-r(.137,.239)),-.091]],b[1],.012,4,{fade:.29});
  }
};
veins.ash=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  seam(p,r,.055,.945,-.145,.023,.033,[a[4],a[7]],13,.052);
  for(let j=0;j<3;j++){
    const n=hero?13:6;
    for(let i=0;i<n;i++){
      const x=.104+.792*i/(n-1),s=r(.013,.055),y=-.264-j*.167+.047*sin(x*7+j*.58)+r(-.016,.016);
      stone(p,r,[x,y,-.054],s,s*.91,s*.89,j===1?a[2+i%3]:b[i%3+1],{n:5,profile:grit,slope:[.21,.14]});
    }
  }
};
veins.cullet=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  for(const [x,y,s] of [[.291,-.289,.18],[.687,-.438,.16],[.6,-.211,.082]].slice(0,hero?3:2)){
    // 断口并非透明片，局部流线从宽弧收进贝壳状小弧。高光随现场，边不发亮。
    stone(p,r,[x,y-s*.71,-.085],s*1.03,s*1.41,.05,a[2],{profile:cobble,n:7,slope:[.14,.09],mat:'polish'});
    for(let j=0;j<(hero?4:3);j++){
      const pts=range(10,i=>{
        const d=s*(.26+j*.185),ang=i*.337-1.74;
        return [x+sin(ang)*d,y+s*.22-cos(ang)*d*.81,i===0||i===9?-.064:-.038-.005*j,
          (.029+.026*sin(i*.32))*s];
      });
      cord(p,pts,j===2?b[3]:a[4+j%2],.013,4,{mat:'polish'});
    }
    hollow(p,r,[x+.011,y+.048,-.058],[0,0,1],[1,0,0],s*.151,.92,.024,[a[2],a[4],a[6],a[1],a[0]],8);
  }
};
veins.prism=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  const n=hero?8:6,w=.403/(n-1);
  for(let j=0;j<n;j++) {
    const x=.097+j*.806/(n-1),cut=r(-.52,-.19),lo=r(-.676,-.59),hi=r(-.182,-.066);
    for(const [u,v] of [[lo,cut],[cut+.013,hi]]){
      if(v-u<.049)continue;
      stone(p,r,[x,u,-.067],w*1.15,(v-u)*.968,.055,a[2+(j%4)],{
        profile:[[0,.91],[.18,1],[.89,1],[1,.81]],start:0,n:6,rough:.052,chip:0,cap:a[6],slope:[r(-.069,.077),-.04]
      });
    }
  }
};
veins.tuff=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  const n=hero?13:6;
  for(let i=0;i<n;i++){
    const x=.111+(i%5)*.193+r(-.034,.034),y=-.241-.166*floorLayer(i,5)+r(-.044,.044);
    const s=r(.039,.084);
    if(i%3===2)stone(p,r,[x,y,-.067],s,s*1.26,.052,b[2+i%3],{n:6,profile:cobble,cap:b[4]});
    else hollow(p,r,[x,y,-.077],[0,0,1],[1,0,0],s,.69,.052,[a[3],a[5],a[6],a[1],a[0]],8);
  }
  if(hero)for(let j=0;j<6;j++){
    const x=.455+.055*j;
    hollow(p,r,[x,-.429-.032*sin(j*.74),-.058],[0,0,1],[1,0,0],.026-.0029*j,.73,.019,[a[3],a[5],a[7],a[1],a[0]],7);
  }
};
veins.flowstone=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  const n=hero?13:8;
  for(let j=0;j<n;j++){
    const x=.117+.765*j/(n-1),y=-.128-r(0,.043),d=r(.168,.321)+.114*sin(x*9)**2;
    const s=r(.025,.054);
    const pts=[[x,y+.046,-.081,s*1.36],[x-.013,y-.019,-.066,s],[x,y-.102,-.048,s*.78],
      [x+.016,y-d*.74,-.045,s*.54],[x+.018,y-d,-.052,.008]];
    cord(p,pts,a[5+j%3],s,7,{ringTint:[a[4],a[6],a[5+j%3],a[5],a[7]]});
    if(j%3===1)cord(p,pts.slice(1).map(([x,y,z,u])=>[x+u*.47,y,z+u*.64,u*.34]),b[4],.012,4,{mat:'polish'});
  }
  seam(p,r,.086,.913,-.526,.027,.032,[a[3],a[6]],12,.047);
};
veins.peat=(p,r,f,hero)=>{
  const b=f.accent;
  for(let j=0;j<3;j++){
    seam(p,r,.061,.939,-.171-j*.143,.026,.032,[b[3-j],b[4-j]],11,.027);
  }
  for(let j=0;j<9;j++){
    const x=.11+j*.097,h=r(.11,.214),pos=[x,-.169-h,-.05];
    stone(p,r,pos,.049,h,.036,b[1+j%3],{n:5,profile:[[0,.38],[.45,1],[1,.76]]});
    for(let i=0;i<3;i++){
      const u=x+r(-.033,.033);
      cord(p,[[u,-.179,-.048],[u+.016,-.289,-.019],[u,-.362,-.023],[u+.024,-r(.401,.56),-.042]],b[i],r(.005,.011),3,{fade:.11});
    }
  }
};
veins.silt=(p,r,f,hero)=>{
  const {rock:a,accent:b}=f;
  for(let i=0;i<(hero?4:2);i++){
    const points=seam(p,r,.074,.916,-.234-.062*i,.053,.024,[a[i%2?4:2],a[i%2?6:5]],9,i%2?.195:-.21,true);
    for(const j of [2,4,6]) {
      const [x,y,z]=points[j],w=r(-.076,.076);
      const q=[x+w*.6,y-.063,-.047];
      cord(p,[[x,y,z],q,[x+w,y-.112,-.059],[x+w*1.4,y-.167,-.078]],a[4],.011,4,{fade:.181});
      cord(p,[q,[x-w*.43,y-.122,-.071]],a[6],.007,3,{fade:.18});
    }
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
  const aligned=f.key==='ore'||f.key==='travertine';
  const repeat=aligned?(closed?2:1):length;
  const parity=ctx.grid?Math.abs(ctx.grid[0]+ctx.grid[1])%2:ctx.variant%2;
  const shift=aligned?parity*.5:ctx.variant*.126;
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
      if(['slate','ore','prism','flowstone','peat','silt','travertine','clay'].includes(f.key))veins[f.key](l,r,f,false,mapU);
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
