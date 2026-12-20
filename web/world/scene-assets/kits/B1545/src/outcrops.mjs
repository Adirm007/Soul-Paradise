// 隆起与脱落体分别建模。脊块随地基一起用，散落体落在任意零高支撑面。
// 不添拾取标记、光源或有生物含义的节点。凝灰岩的盲孔和釉壳都是矿物形体。
import {range,TAU,rand,clamp,lerp} from './pixel.mjs';
import {Pen,add,sub,at,unit,offset,up,radial,color,pick,tube} from './builder.mjs';
import {stone,round,cobble,slab,breakage,flake,crystal,tooth,grit,cord,lozenge,hollow,bankRidge,chip,grainType,localPen} from './forms.mjs';
const {sin,cos,abs,sqrt}=Math;
const beds={};
const dot=(x,z)=>[x,0,z];
const crop=(p,f,r,loose,far)=>({p,f,r,loose,far,a:f.rock,b:f.accent});
const stripes=(p,list,ink,size)=>cord(p,list,ink,size,5,{fade:.48});
function stones(c,count,baseRadius=.355){
  const {p,f,r}=c;
  for(let i=0;i<count;i++){
    const t=i*2.3931,h=r(.62,1),s=r(.023,.067);
    chip(p,r,f,baseRadius*h*sin(t),baseRadius*h*cos(t),s,0,i,r(.61,1.04));
  }
}
function curtain(p,r,pt,size,ink,shag,drop=.24){
  const [x,y,z]=pt;
  for(let j=0;j<shag;j++){
    const dx=r(-size,size),t=r(.52,1.23)*drop,dz=r(-.027,.029),v=y-t,s=r(.003,.01);
    cord(p,[[x+dx*.54,y,z+dz-.071],[x+dx*.83,y-.034,z+dz+.016],
      [x+dx*.97,v+.037,z+dz+.043],[x+dx+r(-.026,.026),v,z+dz+.041]],pick(r,ink),s,3,{fade:.16});
  }
}
beds.clay=c=>{
  const {p,r,a,b,loose,far}=c;
  if(!loose){
    // 破裂隆起的多边形土皮，翘口留出暗红的湿泥夹层。
    for(const [x,z,h,w,d,lean] of [[-.234,.023,.234,.182,.21,.19],[-.017,-.077,.405,.193,.249,-.28],[.223,-.056,.301,.183,.202,-.37],[.106,.183,.166,.158,.139,.24]]){
      stone(p,r,[x,0,z],w,h,d,a[3],{n:7,slope:[lean,-.22],start:.17,rough:.077,profile:[[0,.93],[.26,.99],[.47,.85],[.69,.77],[.8,1.02],[.92,1.06],[1,.96]],
        rock:[a[2],a[3],b[1],a[3],a[4],a[7]],cap:pick(r,[a[5],a[6]])});
      for(let j=0;j<(far?1:4);j++){
        const v=[x+r(-w*.53,w*.43),h*r(.29,.58),z+d*.668],s=r(.013,.029);
        stone(p,r,v,s,s*1.42,s*.81,b[4+j%2],{n:5,profile:grit});
      }
    }
    hollow(p,r,[-.15,.155,.19],[0,.36,.93],[1,0,0],.063,.81,.038,[a[2],b[4],a[6],a[2],a[0]]);
  }else{
    // 原位翻落的扁片，断面一层深红、一层浅橙。
    for(let i=0;i<12;i++){
      const t=2.4*i,s=(1-i/23)*r(.118,.164),q=i/12;
      stone(p,r,radial(t,.296*q),s,.024+.136*(1-q)**2,s*.81,a[3],{
        profile:slab,n:5+i%3,rough:.17,slope:[.43*sin(t),-.34*cos(t)],rock:[b[2],a[4],a[7]],cap:a[4+i%3]});
    }
    for(const [x,z,s] of [[.217,.162,.05],[-.125,.209,.037],[.145,-.211,.047]])
      stone(p,r,[x,0,z],s,s*1.37,s*.83,b[4],{n:6,profile:cobble,cap:b[5]});
  }
  stones(c,far?5:16);
};
beds.slate=c=>{
  const {p,r,a,b,loose,far}=c;
  if(!loose)stone(p,r,[0,0,.027],.35,.145,.204,a[2],{profile:breakage,n:8,cap:a[3]});
  const n=loose?13:9;
  for(let j=0;j<n;j++){
    const t=j/(n-1),w=r(.081,.142),h=loose?r(.037,.107)*(1-.3*t):.193+.341*sin(t*3.35)**2+r(-.056,.087),
      z=loose?sin(2.4*j)*(.027+.28*t):.214-.465*t,x=loose?cos(2.4*j)*(.037+.258*t):-.225+.35*t+.031*cos(t*21),
      lean=loose?.041:.079;
    const {hi}=stone(p,r,[x,0,z],loose?w*1.17:w,h,loose?.069:.062,a[2+j%3],{
      n:5,profile:[[0,1],[.32,.96],[.86,.67],[.954,.63],[1,.56]],start:.29,rough:.114,
      yaw:loose?r(.23,1.26):-.16+r(-.04,.23),lean:[lean,loose?.019:-.041],slope:[.31,.087],
      rock:[a[2],a[3+j%3],j%3===1?b[2]:a[4],a[7]],cap:a[6]});
    if(j%3===1&&!far){
      const u=hi[0],v=hi[1];
      stripes(p,[u,offset(at(u,v,.39),up,.004),v],b[4],.006);
    }
  }
  stones(c,far?4:15);
};
beds.travertine=c=>{
  const {p,r,a,b,loose,far}=c;
  // 池唇沿弧线延展，背部最高，朝观者的低处保留退水后的细褐线。
  const count=loose?3:4;
  for(let j=0;j<count;j++){
    const h=loose?.051+.029*j:.112+j*.074,scale=loose?.72:1;
    const track=range(15,i=>{
      const u=i/14,x=(u-.5)*(.713-.072*j),z=.219-.144*j+.065*cos(x*9.6+j*.92)+.034*sin(x*19.8+j*.4);
      return [x*scale,z*scale,scale*(.084+.058*sin(u*Math.PI)),h*(.55+.45*sin(Math.PI*u)+.045*sin(5.51*i))];
    });
    const strips=bankRidge(p,track,0,[a[2],b[2],a[5],a[7],a[8],a[5],a[3]],{
      shape:[[-1,0],[-.91,.32],[-.98,.71],[-.85,.98],[-.53,1],[.74,.86],[1,0]]});
    if(!far)cord(p,strips.map(s=>add(s.path[3],[0,.003,.003])),a[8],.009,5);
  }
  if(!loose){
    for(let i=0;i<6;i++){
      const x=-.217+i*.087,z=.253+.047*cos(x*10);
      stone(p,r,[x,0,z],.054,r(.038,.101),.05,a[5],{profile:cobble,n:6,cap:a[7]});
    }
  }else stones(c,far?6:19,.324);
};
beds.halite=c=>{
  const {p,r,a,b,loose,far}=c;
  if(!loose){
    bankRidge(p,range(10,i=>[-.368+i*.081,.071*cos(i*.56),.16,.117+.132*sin(i*.55)**2]),0,
      [b[1],b[2],a[4],a[6],a[5],b[3],b[1]]);
  }
  for(let j=0;j<(far?15:loose?39:49);j++){
    const t=j*2.397,q=(j+.25)/(far?15:loose?39:49),angle=r(-.46,.49);
    const x=loose?.331*q*cos(t):r(-.333,.321),z=loose?.293*q*sin(t):.077*cos((x+.368)*6.7)+sin(t)*q*.202;
    const h=(loose?.15:.32)*(1-.58*q)*r(.65,1.49),s=r(.044,.103)*(1-q*.36);
    stone(p,r,[x,0,z],s,h,s*.76,a[5+j%3],{n:4,profile:crystal,start:.786,yaw:angle,
      lean:[q*.023*sin(t),q*.021*cos(t)],rough:.041,slope:[.134,.074],mat:'polish',cap:a[7+j%2],rock:[a[4+j%3],a[7]]});
    if(j%5===0)lozenge(p,r,[x+s*.64,0,z+s*.61],s*.76,a[6],angle,.92);
  }
  stones(c,far?4:12,.379);
};
beds.alluvium=c=>{
  const {p,r,a,b,loose,far}=c;
  if(!loose)bankRidge(p,[[-.363,.132,.084,.107],[-.19,.024,.188,.186],[.027,-.039,.197,.204],[.328,-.121,.099,.084]],0,
    [a[2],a[4],a[5],a[6],a[5],a[4],a[1]]);
  const n=loose?18:15;
  for(let i=0;i<n;i++){
    const q=(i+.5)/n,t=2.399*i,s=(loose?.118:.154)*(1-.56*q)*r(.85,1.24);
    const x=sin(t)*.315*q,z=.181*q*cos(t)-x*.41;
    const h=s*(loose?1.06:1.74)+(!loose?.053:0);
    const dye=i%3?b:a;
    stone(p,r,[x,0,z],s,h,s*.79,dye[2+i%4],{n:far?6:8,rough:.086,profile:round,yaw:.415,
      rock:i%5===2?[dye[2],dye[3],a[7],dye[4]]:[],slope:[r(-.13,.13),.08]});
  }
  stones(c,far?5:23,.366);
};
beds.dune=c=>{
  const {p,r,a,loose,far}=c;
  const w=loose?.81:1;
  for(let j=0;j<(loose?3:2);j++){
    const track=range(17,i=>{
      const t=i/16,x=(t-.5)*.809*w,peak=sin(t*Math.PI)**1.48;
      const z=(.147-.281*peak+.156*j+.031*sin(t*7.2))*w;
      return [x,z,w*(.041+.153*peak)*(1-.28*j),(.039+.298*peak)*(loose?.46:1)*(1-.29*j)];
    });
    const stroke=bankRidge(p,track,0,[a[2],a[2],a[5],a[7],a[6],a[5],a[4],a[3]],{
      shape:[[-1,0],[-.41,.41],[-.194,.86],[-.089,1],[.036,.92],[.34,.55],[.696,.236],[1,0]],lean:-.16
    });
    if(!far){
      cord(p,stroke.map(({path})=>path[3]),a[7],.006,4);
      for(let k=4;k<12;k+=2){
        const v=stroke[k].path;
        for(let j=0;j<4;j++){
          const uv=at(v[1],v[0],(j+.36)*.23),s=r(.006,.015);
          stone(p,r,uv,s,s*.89,s,a[3+j%3],{profile:grit,n:4});
        }
      }
    }
  }
  stones(c,far?6:23,.359);
};
beds.clinker=c=>{
  const {p,r,a,b,loose,far}=c;
  for(let i=0;i<(loose?15:17);i++){
    const q=i/16,s=.145-q*.062,x=.304*q*cos(i*2.401),z=.274*q*sin(i*2.401),h=(loose?.177:.345)*(1-.64*q);
    const brick=i%3===1;
    stone(p,r,[x,0,z],s*1.15,h,s*.89,brick?b[4]:a[2+i%3],{
      n:brick?4:6,start:brick?.785:.29,yaw:i*.49,lean:[.03*sin(i),.044*cos(i)],slope:[.29,-.12],
      profile:breakage,cap:brick?b[5]:a[5],rock:brick?[b[2],b[3],b[5]]:[]});
  }
  if(!loose){
    for(const [x,z,h,w] of [[-.163,.201,.28,.119],[.056,.197,.218,.096],[.227,.13,.177,.097]]){
      stone(p,r,[x,0,z],w,h,w*.83,a[3],{profile:cobble,n:7,rough:.12,slope:[.135,.01]});
      hollow(p,r,[x,h*.57,z+w*.67],[0,.13,1],[1,0,0],w*.56,1.18,.032,[a[1],a[4],a[6],a[1],a[0]],8);
    }
    cord(p,[[-.15,.325,.07],[-.131,.29,.148],[-.08,.266,.219],[-.054,.219,.237],[-.064,.167,.261]],'#39546a',.032,7,{mat:'resin',fade:.44});
  }
  stones(c,far?6:17);
};
beds.ore=c=>{
  const {p,r,a,b,loose,far}=c;
  const n=loose?10:7;
  const run=[];
  for(let i=0;i<n;i++){
    const t=i/(n-1),x=.649*t-.324,z=.106*sin(t*6.3),s=r(.077,.136),h=(loose?.182:.419)*(.52+.53*sin(t*Math.PI))*r(.88,1.14);
    const {hi}=stone(p,r,[x,0,z],s,h,s*1.29,a[2+i%3],{profile:breakage,n:6,lean:[.013,.019],slope:[.21,-.23],start:0,cap:a[4+i%3]});
    run.push(add(hi[0],[0,-.034,.009]));
    stone(p,r,[x,0,z+.064],s*.72,h*.84,s*.97,a[2+i%2],{profile:slab,n:6,lean:[-.014,.02],slope:[.23,-.27],cap:b[1+i%3]});
  }
  const vein=run.map((v,i)=>[...v,loose?.022:.041+.008*cos(i*3.13)]);
  cord(p,vein,b[2],.037,6,{mat:'polish'});
  cord(p,run.map(o=>add(o,[.003,.012,loose?.016:.035])),b[4],loose?.009:.014,5,{mat:'polish'});
  if(!loose)for(const i of [2,4]){
    const v=run[i];
    cord(p,[v,add(v,[-.026,-.057,.047]),add(v,[.006,-.124,.063]),add(v,[.041,-.205,.079])],b[3],.023,5,{fade:.28});
  }
  stones(c,far?6:21);
};
beds.ash=c=>{
  const {p,r,a,b,loose,far}=c;
  if(loose){
    // 塌散的浮灰只有一面见压痕，黑色细砾积在破裂的涡窝一侧。
    for(let j=0;j<14;j++){
      const t=j*2.392,q=j/14,d=.31*q,s=.078+.067*(1-q);
      stone(p,r,[sin(t)*d,0,cos(t)*d*.78],s*1.13,.025+.104*(1-q),s*.74,a[3+j%3],{
        profile:cobble,n:6,yaw:r(.19,.74),slope:[.19,.03],cap:a[5+j%2],rock:[a[2],a[3],a[5]]});
    }
    for(let i=0;i<22;i++){
      const t=i*.211-1.4,x=sin(t)*.256,z=cos(t)*.171;
      chip(p,r,c.f,x,z,r(.021,.063),0,i,1.26,b[1+i%3]);
    }
    stones(c,far?4:21,.351);return;
  }
  const comb=range(6,i=>{
    const x=-.261+i*.102+r(-.029,.029),z=-x*.51+.083*sin(i*2.17),h=.162+.103*sin(i*1.87)+r(-.034,.092);
    return [x,z,h];
  });
  for(const [x,z,h] of comb){
    // 顺风的灰尾沿地面没入，背风处嵌着火山砾。
    const length=r(.284,.473);
    const track=range(7,j=>{
      const t=j/6;
      return [x+.154*(t-.5),z+(t-.5)*length,.059+.069*sin(Math.PI*t),.011+h*sin(Math.PI*t)**.71*(1.25-t)];
    });
    bankRidge(p,track,0,[a[1],a[3],a[5],a[6],a[4],a[3],a[2]]);
    if(h>.116)stone(p,r,[x-.038,0,z-.093],.061,h*1.24,.052,b[2],{profile:tooth,lean:[.048,-.024],slope:[.28,.09],n:5,cap:b[4]});
  }
  for(let i=0;i<14;i++){
    const x=r(-.27,.22),z=.218-.4*x+r(-.031,.031);
    chip(p,r,c.f,x,z,r(.015,.049),0,i,1.42,b[i%4]);
  }
  stones(c,far?4:12,.328);
};
beds.cullet=c=>{
  const {p,r,a,b,loose,far}=c;
  // 扇形断口在厚壳中内凹。九条径向弦和同心弧共同围成前后两片。
  function shell(x,z,w,h,d,angle,index){
    const co=cos(angle),si=sin(angle);
    const panel=localPen(p,([u,v,q])=>[x+co*u+si*q,v,z+co*q-si*u]);
    const n=far?7:13;
    const rays=range(n,i=>{
      const t=i/(n-1),u=2*t-1;
      return [u,h*(.43+.57*sin(t*Math.PI)**.85)*r(.93,1.06)];
    });
    const front=range(7,j=>rays.map(([u,v],i)=>{
      const t=j/6;
      return [u*w*(.31+.69*t),v*t,d*(.34+.64*u*u+.24*t*t-.24*sin(Math.PI*t))];
    }));
    const back=front.at(-1).map(([u,v,q])=>[u,v*.91,q-d*.78]);
    const lo=front[0].map(([u,v,q])=>[u*1.98,0,-d*.57]);
    const inks=[a[2],a[3],a[4],a[2],a[4],a[3],a[6]];
    for(let i=0;i<n-1;i++){
      for(let j=1;j<=6;j++){
        const l=front[j-1],u=front[j];
        panel.quad(l[i],l[i+1],u[i+1],u[i],[inks[j-1],inks[j-1],inks[j],inks[j]],'polish');
      }
      const hi=front.at(-1);
      panel.quad(hi[i],hi[i+1],back[i+1],back[i],a[5],'polish');
      panel.quad(back[i],back[i+1],lo[i+1],lo[i],i%3?a[2]:b[2],'polish');
      panel.quad(lo[i],lo[i+1],front[0][i+1],front[0][i],a[1]);
    }
    for(const j of [0,n-1]){
      for(let k=0;k<6;k++)panel.tri(lo[j],front[k][j],front[k+1][j],a[1+j%3],'polish');
      panel.tri(lo[j],front[6][j],back[j],a[2],'polish');
    }
    if(index===0&&!far){
      cord(panel,front[4],a[5],.0054,4,{mat:'polish'});
      const v=front[3][Math.floor(n*.48)];
      hollow(panel,r,v,[0,0,1],[1,0,0],.029,.86,.011,[a[3],a[5],a[6],a[2],a[0]],9);
    }
  }
  if(!loose){
    shell(-.068,-.073,.247,.454,.124,-.191,0);
    shell(.227,.079,.137,.273,.091,.59,1);
    shell(-.251,.099,.117,.245,.087,-.57,2);
    shell(.069,.155,.161,.198,.078,.41,3);
  }else{
    shell(-.051,-.028,.201,.172,.079,1.187,1);
    shell(.138,.049,.125,.141,.068,-.58,2);
  }
  for(let i=0;i<(loose?14:7);i++){
    const q=i*.059,t=2.39*i;
    const x=sin(t)*(.154+q*.18),z=cos(t)*(.152+q*.186);
    stone(p,r,[x,0,z],.091,.054+r(.029,.081),.053,a[2+i%4],{
      n:5,profile:flake,lean:[x*.16,z*.24],slope:[.51,-.16],mat:'polish',cap:a[5],yaw:t});
  }
  stones(c,far?5:19);
};
beds.prism=c=>{
  const {p,r,a,b,loose,far}=c;
  // 断柱间刻意留细缝，沿六个邻位排布。独立散砾中有两根已经侧倒的柱节。
  const radius=loose?.081:.098;
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
    const dist=Math.max(abs(i),abs(j),abs(i+j));
    if(dist>2||loose&&dist===2&&r()<.56)continue;
    const x=radius*1.74*(i+j*.5),z=1.507*radius*j;
    const h=loose?r(.031,.177):clamp(.485-z*.41-.127*dist+r(-.123,.112),.092,.658);
    const join=h>.347&&r()<.51;
    const options={n:6,profile:[[0,.94],[.061,1],[.934,.98],[1,.904]],rough:.021,
      start:0,chip:.044,cap:a[4+((i+2*j+6)%4)],slope:[r(-.072,.11),r(-.088,.094)],rock:[a[1],a[2+((j+2)%3)],a[6]]};
    if(join){
      const y=h*r(.28,.68);
      stone(p,r,[x,0,z],radius*.967,y,radius*.969,a[2],options);
      stone(p,r,[x,y-.0008,z],radius*.954,h-y,radius*.966,a[3],{...options,start:.052});
    }else stone(p,r,[x,0,z],radius*.968,h,radius*.97,a[2],options);
  }
  if(loose){
    for(const j of [-1,1]){
      const x=.243*j,z=.136*j;
      cord(p,[[x-.086,.054,z+.047],[x+.072,.054,z-.046]],a[4],.061,6,{phase:.525,axis:up,ringTint:[a[2],a[5]]});
    }
  }
  stones(c,far?3:12);
};
beds.tuff=c=>{
  const {p,r,a,b,loose,far}=c;
  const n=loose?9:3;
  for(let j=0;j<n;j++){
    const x=loose?(.025+.038*j)*sin(j*2.39):-.225+j*.213;
    const z=loose?(.031+.029*j)*cos(j*2.39):.074*cos(j*2.61);
    const w=loose?r(.068,.131):j===1?.206:.164;
    const h=loose?.221-.019*j+r(-.02,.018):j===1?.441:.269;
    const ridge=stone(p,r,[x,0,z],w,h,w*.96,a[5],{profile:[[0,.88],[.24,1],[.32,.94],[.68,.917],[.76,.95],[.88,.81],[1,.71]],
      n:8,rough:.104,slope:[.141,-.103],start:.15,cap:a[6],rock:[a[2],a[5],a[4],a[3],a[4],a[5]]});
    if(j<3){
      for(let k=0;k<(loose||far?1:4);k++){
        const d=w*(.24-.031*k),u=(k-1.7)*w*.316;
        const y=h*(.52+.134*sin(k*1.3));
        hollow(p,r,[x+u,y,z+w*.78],[0,.127,1],[1,0,0],d,.98,d*1.04,[a[3],a[5],a[6],a[1],a[0]],8);
      }
      if(!loose)for(let k=0;k<4;k++){
        const v=ridge.rings[2][(k+6)%8];
        stone(p,r,v,.035,.061,.034,b[3],{n:5,profile:grit,cap:b[4]});
      }
    }
  }
  stones(c,far?5:18);
};
beds.flowstone=c=>{
  const {p,r,a,b,loose,far}=c;
  const n=loose?12:16;
  for(let j=0;j<n;j++){
    const v=j/(n-1),x=loose?(.037+.024*j)*sin(j*2.415):-.326+.652*v,z=loose?(.047+.017*j)*cos(j*2.415):.115*cos(v*5.57+.92);
    const h=loose?.207-.013*j+r(-.03,.023):.118+.37*sin(v*Math.PI)**.76+.081*cos(j*1.85);
    const w=r(.041,.094);
    stone(p,r,[x,0,z],w,h,w*.97,a[5+j%2],{profile:[[0,1],[.16,.79],[.451,.708],[.743,.58],[.938,.44],[1,.231]],
      n:far?5:7,lean:[.038,-.031],rock:[a[4],a[5],a[4+j%4],a[6],a[7]],cap:a[8]});
    if(!loose&&j%2===0){
      cord(p,[[x+.03,h*.91,z-.019,.031],[x+.041,h*.76,z+.041,.025],
        [x+.032,h*.46,z+.067,.021],[x+.043,h*.32,z+.071,.011],[x+.047,h*.24,z+.068,.004]],a[7],.023,6,
        {mat:'polish',ringTint:[a[6],a[5],a[7],a[6],a[8]]});
    }
  }
  for(let j=0;j<(loose?5:8);j++){
    const x=r(-.268,.261),z=r(.116,.265),s=r(.046,.091);
    stone(p,r,[x,0,z],s,s*1.09,s*.76,a[5],{n:8,rough:.09,profile:round,rock:[a[3],b[4],a[6],a[7]]});
  }
  stones(c,far?5:13);
};
beds.peat=c=>{
  const {p,r,a,b,loose,far}=c;
  for(let j=0;j<(loose?9:4);j++){
    const x=loose?(.03+j*.027)*sin(2.38*j):-.246+j*.163,z=loose?(.033+j*.027)*cos(2.38*j):.081*cos(j*2.1);
    const h=loose?r(.09,.138):.207+.147*sin(j*1.113),w=loose?.14:.159;
    stone(p,r,[x,0,z],w,h,w*.94,b[2],{profile:[[0,.92],[.33,.974],[.63,.76],[.859,1],[1,.97]],
      n:7,rough:.07,cap:a[4],rock:[b[1],b[3],b[2],a[3]]});
    for(let i=0;i<(far?4:10);i++){
      const t=i*2.4,s=r(.032,.075),dx=.58*w*sin(t),dz=.66*w*cos(t);
      stone(p,r,[x+dx,h-.024,z+dz],s,r(.035,.081),s,a[3+i%5],{profile:cobble,n:5,rough:.13,cap:a[4+i%4]});
    }
    curtain(p,r,[x,h*.87,z+w*.79],w*.68,b.slice(0,4),far?4:13,h*.585);
  }
  if(!loose)cord(p,[[-.331,.132,.157],[-.152,.123,.144],[-.024,.196,.116],[.225,.132,.129],[.343,.083,.164]],b[1],.043,6,{ringTint:b.slice(0,5),fade:.55});
  stones(c,far?4:16,.359);
};
beds.silt=c=>{
  const {p,r,a,b,loose,far}=c;
  const m=loose?.62:1;
  for(let i=0;i<6;i++){
    const x=-.249+.099*i,z=.107*sin(i*1.15);
    const h=(.141+.182*sin(i*.712)**2)*m;
    stone(p,r,[x,0,z],.159,h,.146,a[i%3+2],{n:7,profile:round,cap:a[4+i%2],rough:.081,slope:[.14,.115],mat:i%2?'polish':'grain'});
  }
  // 泥在根的外侧挤出，不画脚印、路标或可拾取物。
  for(let i=0;i<(far?2:5);i++){
    const x=-.229+.11*i;
    const line=range(10,j=>{
      const t=j/9,y=.009+.086*(1-t)*m+.157*sin(t*3.14)*m;
      return [x+.081*sin(t*4+i*1.63),y,.005+.238*t+.041*sin(6*t)];
    });
    cord(p,line,a[5],.021,5,{fade:.19});
    const v=line[5],end=add(v,[.11,.014-v[1],.131]);
    cord(p,[v,add(at(v,end,.56),[.03,.006,-.021]),end],a[6],.012,4,{fade:.17});
  }
  stones(c,far?4:21,.323);
};
export function mass(p,ctx,r,detached=false) {
  // 把碎屑和细根约束在格内，保留实际的接触高度。
  const brush=localPen(p,([x,y,z])=>[x*.973,y,z*.973]);
  beds[ctx.f.key](crop(brush,ctx.f,r,detached,ctx.far));
}
