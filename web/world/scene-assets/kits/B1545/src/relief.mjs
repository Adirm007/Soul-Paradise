import {TAU,range,rand,lerp,clamp} from './pixel.mjs';
import {Pen,add,at,unit,offset,up,radial,color,pick,anchor} from './builder.mjs';
import {setup,port,portsOnly,top,sole,roof,clipFace,finish,corners,dirs} from './joins.mjs';
import {exterior} from './faults.mjs';
import {stone,slab,grit,cobble,crystal,chip,bankRidge,cord,lozenge,hollow,localPen} from './forms.mjs';
import {mass} from './outcrops.mjs';
const {sin,cos,abs}=Math;
// 露出的下层依次为湿泥、基岩、沉积芯等。按母材改变盆的深度、长短轴、剖坡和沟宽。
// 盆深、盆长轴半径、短长轴比、最内阶宽、沟深、沟半宽、主弯幅和底色。
const profiles={
  clay:[.178,.379,.792,.36,.177,.215,.104,'#bf8276'],
  slate:[.232,.36,.747,.34,.256,.192,.121,'#a4afcf'],
  travertine:[.172,.401,.83,.45,.137,.238,.083,'#b6b8a7'],
  halite:[.201,.349,.867,.49,.134,.189,.149,'#8c8898'],
  alluvium:[.157,.416,.746,.47,.131,.267,.075,'#d6c6af'],
  dune:[.146,.388,.745,.29,.124,.226,.15,'#bb8979'],
  clinker:[.229,.348,.989,.311,.233,.223,.115,'#b58d91'],
  ore:[.25,.391,.782,.272,.257,.153,.145,'#cf876a'],
  ash:[.216,.381,.716,.256,.204,.183,.098,'#a79caa'],
  cullet:[.167,.352,.898,.43,.209,.226,.143,'#9bb1d6'],
  prism:[.294,.391,.789,.427,.278,.213,.071,'#9590a5'],
  tuff:[.275,.389,.904,.36,.188,.207,.107,'#b39e94'],
  flowstone:[.204,.364,.917,.33,.171,.19,.12,'#d9af96'],
  peat:[.282,.397,.849,.414,.237,.233,.132,'#7f828a'],
  silt:[.173,.372,.824,.534,.15,.196,.169,'#8a7680']
};
function finishFloor(p,ctx,vertices,ink) {
  const {f}=ctx;
  if(['peat','silt','halite','clay','cullet','ore'].includes(f.key)){
    const tone=({peat:'#27303b',silt:'#463638',halite:'#686672',clay:'#773636',ore:'#663326',cullet:'#1b3448'})[f.key];
    p.face('resin',vertices,tone,vertices.map(([x,y,z])=>[x*1.87+.5,z*1.86+.5]));
  }else top(p,ctx,vertices,ink);
}
function trimming(p,ctx,r,lip,next,base,i){
  const f=ctx.f,{rock:a,accent:b,key}=f,x=lip[0],z=lip[2];
  if(['peat','silt'].includes(key)){
    const bog=key==='peat',n=bog?5:2;
    for(let j=0;j<n;j++){
      const v=add(lip,[r(-.021,.02),.003,r(-.021,.02)]);
      const bend=add(next,[.013*sin(i),.012,.007*cos(i)]);
      const q=at(bend,base,r(.27,.83));
      cord(p,[v,bend,add(q,[.016,.012,-.014]),q],bog?b[j%3]:a[j?5:4],bog?.009:.012,4,{fade:.162});
      if(!bog&&j===1)cord(p,[bend,add(q,[-.023,.02,.01]),add(q,[-.042,.012,.027])],a[5],.006,3,{fade:.16});
    }
    if(bog)for(let j=0;j<3;j++)stone(p,r,add(lip,[r(-.026,.026),-.009,r(-.027,.026)]),.042,.041,.034,a[(i+j)%4+3],{n:5,profile:cobble});
  }else if(key==='slate'||key==='prism'){
    const v=at(next,base,.51);
    const h=key==='slate'?.067:.119;
    stone(p,r,add(v,[0,-h*.77,0]),.055,h,key==='prism'?.056:.029,a[3+i%3],{
      profile:crystal,yaw:i*.438,n:6,slope:[key==='slate'?.46:.13,.12],cap:a[6]});
  }else if(key==='flowstone'||key==='travertine'){
    const v=at(lip,next,.48);
    cord(p,[[...v,.026],[...at(next,base,.39),.015],[...at(next,base,.72),.006]],a[6+i%2],.018,6,{mat:'polish'});
  }else if(key==='halite'){
    for(let j=0;j<3;j++)lozenge(p,r,at(lip,next,j*.17),r(.019,.037),a[6+j%3],i*.713);
  }else if(key==='ore'){
    cord(p,[lip,add(next,[0,.007,0]),base],b[2+i%3],.019,5,{fade:.15,mat:'polish'});
  }else if(key==='alluvium'){
    for(let j=0;j<4;j++){
      const [u,h,v]=at(lip,base,r(.16,.94));
      chip(p,r,f,u,v,r(.035,.071),h-.019,i+j);
    }
  }else if(key==='tuff'||key==='clinker'||key==='ash'){
    const v=at(next,base,.29);
    stone(p,r,v,.041,.048,.037,b[1+i%3],{n:5,profile:grit});
    if(i%2===0)hollow(p,r,[x,lip[1]-.011,z],up,[1,0,0],.039,.75,.023,[a[3],a[5],a[6],a[2],a[0]],7);
  }else{
    const v=at(next,base,.61);
    chip(p,r,f,v[0],v[2],r(.028,.069),v[1]-.006,i);
  }
}
function basin(p,q,ctx,r){
  const {f,root,far}=ctx,key=f.key;
  const [deep,radius,aspect,core,,,,bottom]=profiles[key];
  const n=key==='prism'?16:far?16:28;
  const cx=r(-.041,.042),cz=r(-.045,.029),center=[cx,-deep,cz];
  const step=['peat','travertine','clay','flowstone','prism'].includes(key);
  const locations=step?[1,.91,.86,.72,.677,core+.082,core]:[1,.934,.824,.715,.612,core+.051,core];
  const depths=step?[0,.06,.36,.391,.702,.782,1]:[0,.144,.283,.526,.749,.939,1];
  const rings=range(n,i=>{
    const a=i*TAU/n+Math.PI/4,h=sin(a),v=cos(a),lim=.5/Math.max(abs(h),abs(v));
    const scale=r(.9,1.073)*radius*(1+.03*sin(a*3.01+.65));
    const contact=[clamp(h*lim,-.5,.5),0,clamp(v*lim,-.5,.5)];
    const inside=locations.map((w,k)=>{
      const factor=w*Math.min(scale,key==='peat'?.374:.438);
      return [cx+h*factor,-deep*depths[k]*(k===0||k===6?1:r(.979,1.012)),cz+v*factor*aspect];
    });
    return [contact,...inside];
  });
  let u=0;
  for(let i=0;i<n;i++){
    const a=rings[i],b=rings[(i+1)%n],l=Math.hypot(a[1][0]-b[1][0],a[1][2]-b[1][2])*.5;
    for(let j=1;j<=7;j++) {
      const pts=[a[j-1],b[j-1],b[j],a[j]];
      if(j===1||step&&(j===4||j===6))top(p,ctx,pts,j===1?'#ffffff':j===4?'#ede4cf':'#c5b8b8');
      else p.face(ctx.bank,pts,color('#fff6e6',1-j*.077),pts.map((o,k)=>[k===1||k===2?u+l:u,.997+o[1]]));
    }
    finishFloor(p,ctx,[a.at(-1),b.at(-1),center],bottom);
    if(!far&&i%3===0)trimming(q,ctx,r,a[1],a[4],a.at(-1),i);
    if(i%3===1){
      const v=at(center,a.at(-1),r(.48,.91));
      chip(p,r,f,v[0],v[2],r(.014,.043),-deep-.003,i,.85);
    }
    u+=l;
  }
  // 泥底的两道浅台、盘曲盐口与盲孔各自拥有真实的垂直剖面。
  if(['flowstone','cullet','travertine','peat','halite'].includes(key)&&!far){
    const ridges=[2,4,6];
    for(const j of ridges){
      const loop=[...rings,rings[0]].map(a=>a[j]);
      cord(q,loop,key==='peat'?f.accent[j/2]:f.rock[key==='cullet'?4:j===2?7:5],j===2?.009:.006,4,{cap:false,mat:key==='cullet'?'polish':'grain'});
    }
  }
  exterior(p,ctx,r);
  sole(p,ctx,[[-.5,0,-.5],[-.5,0,.5],[.5,0,.5],[.5,0,-.5]]);
  portsOnly(ctx);anchor(root,'basin',center);
  root.userData.depression={depth:deep,floor:center,lip:rings.map(r=>r[1])};
}
function channel(p,q,ctx,r){
  const {root,f,far}=ctx,[,,,,h,width,bend,bottom]=profiles[f.key];
  const steps=far?8:16,needle=f.key==='ash'||f.key==='ore',prism=f.key==='prism';
  const t=needle?.126:prism?.38:.325;
  const xs=[-1,-.812,-.581,-t,t,.581,.812,1].map(x=>x*width);
  const profile=[[-.5,0],...xs.map((x,i)=>[x,-h*[0,.167,.369,1,1,.369,.167,0][i]]),[.5,0]];
  const sections=range(steps+1,j=>{
    const u=j/steps,s=sin(TAU*u);
    const dx=bend*(s+.21*sin(2*TAU*u));
    const edge=j===0||j===steps;
    return profile.map(([x,y],k)=>{
      if(edge||k===0||k===9)return [x,y,u-.5];
      const widen=1+(prism?.126:.17)*s+.046*sin(TAU*u*4);
      return [x*widen+dx,y*(1+.08*s),u-.5];
    });
  });
  for(let j=0;j<steps;j++){
    const a=sections[j],b=sections[j+1];
    for(let i=0;i<9;i++){
      const v=[a[i],b[i],b[i+1],a[i+1]],k=Math.min(i,8-i);
      if(k===4)finishFloor(p,ctx,v,bottom);
      else if(k===0||k===1||k===2&&!prism)top(p,ctx,v,k===0?'#ffffff':k===1?'#fff1df':'#dbd2ce');
      else p.face(ctx.bank,v,'#e7d9d7',v.map(([x,y,z])=>[.5*(z+.5),.998+y]));
    }
    if(!far&&j%2===1&&j<steps-1){
      const left=j%4===1;
      trimming(q,ctx,r,a[left?1:8],a[left?3:6],a[left?4:5],j);
    }
    if(j%3===1){
      const [x,y,z]=at(a[4],a[5],r(.1,.9));
      chip(p,r,f,x,z,.021,y-.004,j,.79);
    }
  }
  exterior(p,ctx,r,false,'NS');
  for(const [s,sl] of [['N',sections[0]],['S',sections.at(-1)]]){
    for(let i=0;i<sl.length-1;i++){
      const [a,b]=s==='N'?[sl[i],sl[i+1]]:[sl[i+1],sl[i]];
      const v=[a,b,[b[0],-ctx.depth,b[2]],[a[0],-ctx.depth,a[2]]];
      p.face(ctx.bank,v,['#f2e9d9','#f2e9d9','#b6aaae','#b6aaae'],v.map(([x,y,z])=>[.5*x+.25,.997+y]));
    }
  }
  sole(p,ctx,[[-.5,0,-.5],[-.5,0,.5],[.5,0,.5],[.5,0,-.5]]);
  for(const s of dirs)port(ctx,s,-.5,.5,s==='N'||s==='S'?profile:undefined);
  root.userData.gully={depth:h,mouth:profile,axis:'Z',thalweg:sections.map(a=>at(a[4],a[5],.5))};
  anchor(root,'floor',root.userData.gully.thalweg[steps/2]);
}
export function relief(name,f,n,opts){
  const ctx=setup(name,f,'D'+n,opts),p=new Pen(),q=new Pen();
  const r=rand(f.seed+2527*n+ctx.variant*1139),back=rand(f.seed+29+ctx.variant*99);
  if(n===1){
    roof(p,ctx);portsOnly(ctx);exterior(p,ctx,back);
    mass(p,ctx,r);
    if(!ctx.far)for(let i=0;i<18;i++){
      const [x,,z]=radial(i*2.39,r(.347,.414));
      chip(q,r,f,x,z,r(.014,.036),-.003,i);
    }
  }else if(n===2)basin(p,q,ctx,r);
  else if(n===3)channel(p,q,ctx,r);
  else mass(p,ctx,r,true);
  return finish(ctx,p,q);
}
