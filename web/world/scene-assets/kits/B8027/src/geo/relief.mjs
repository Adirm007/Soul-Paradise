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
  granite:[.217,.362,.821,.39,.219,.213,.127,'#87756c'],
  strand:[.154,.406,.776,.44,.132,.261,.117,'#977b70'],
  reef:[.233,.392,.862,.34,.219,.194,.139,'#778882'],
  tundra:[.183,.359,.812,.37,.191,.211,.076,'#9ba6b6'],
  floe:[.263,.391,.702,.26,.294,.162,.106,'#7393b8'],
  tafoni:[.198,.375,.925,.51,.196,.231,.091,'#c6855b'],
  verdigris:[.226,.381,.714,.29,.263,.147,.133,'#baa38a'],
  sedge:[.159,.419,.839,.53,.145,.248,.153,'#655542'],
  druse:[.311,.384,.804,.32,.267,.218,.075,'#9677a1'],
  hypha:[.208,.388,.857,.415,.215,.217,.119,'#bd9d7b'],
  ropeflow:[.254,.349,.929,.345,.243,.228,.113,'#845861']
};
function finishFloor(p,ctx,pts,ink){
  const tone={strand:'#2b2c37',reef:'#3c6871',floe:'#2a6081',sedge:'#33343e',tundra:'#718999'}[ctx.f.key];
  if(tone)p.face('resin',pts,tone,pts.map(([x,y,z])=>[x*1.88+.5,z*1.88+.5]));
  else top(p,ctx,pts,ink);
}
function trimming(p,ctx,r,lip,next,base,i){
  const {key,rock:a,accent:b}=ctx.f,v=at(lip,next,.54);
  if(key==='sedge'||key==='hypha'){
    for(let j=0;j<4;j++){
      const d=r(-.014,.014);
      cord(p,[add(lip,[d,.001,-d]),add(next,[d,.007,-d]),add(base,[.006,.006,d])],b[2+j%3],.008,4,{fade:.27});
    }
  }else if(key==='reef'||key==='tafoni'){
    hollow(p,r,add(lip,[0,-.005,0]),up,[1,0,0],.031,.89,.024,[a[4],a[6],key==='reef'?b[5]:a[7],a[3],a[1]],7);
  }else if(key==='verdigris'){
    cord(p,[lip,add(next,[0,.007,0]),base],b[3],.021,5,{fade:.54});
    cord(p,[lip,add(next,[.008,.023,0]),base],a[6],.009,4,{mat:'copper'});
  }else if(key==='druse'||key==='floe'||key==='tundra'){
    const h=r(.076,.132);
    stone(p,r,add(v,[0,-h*.39,0]),.034,h,.029,b[3+i%2],{n:6,profile:crystal,mat:'polish',lean:[-.026,.016],slope:[.2,.06]});
  }else if(key==='ropeflow'){
    stone(p,r,add(v,[0,-.029,0]),.038,.077,.046,a[4],{profile:grit,n:5,cap:a[6]});
  }else{
    chip(p,r,ctx.f,v[0],v[2],r(.038,.069),v[1]-.016,i);
  }
}
function basin(p,q,ctx,r){
  const {f,root,far}=ctx,key=f.key;
  const [deep,radius,aspect,core,,,,bottom]=profiles[key];
  const n=key==='druse'?16:far?16:28;
  const cx=r(-.041,.042),cz=r(-.045,.029),center=[cx,-deep,cz];
  const step=['sedge','reef','tafoni','hypha','druse'].includes(key);
  const locations=step?[1,.91,.86,.72,.677,core+.082,core]:[1,.934,.824,.715,.612,core+.051,core];
  const depths=step?[0,.06,.36,.391,.702,.782,1]:[0,.144,.283,.526,.749,.939,1];
  const rings=range(n,i=>{
    const a=i*TAU/n+Math.PI/4,h=sin(a),v=cos(a),lim=.5/Math.max(abs(h),abs(v));
    const scale=r(.9,1.073)*radius*(1+.03*sin(a*3.01+.65));
    const contact=[clamp(h*lim,-.5,.5),0,clamp(v*lim,-.5,.5)];
    const inside=locations.map((w,k)=>{
      const factor=w*Math.min(scale,key==='sedge'?.374:.438);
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
  if(['hypha','floe','reef','sedge','ropeflow'].includes(key)&&!far){
    const ridges=[2,4,6];
    for(const j of ridges){
      const loop=[...rings,rings[0]].map(a=>a[j]);
      cord(q,loop,key==='sedge'?f.accent[j/2]:f.rock[key==='floe'?4:j===2?7:5],j===2?.009:.006,4,{cap:false,mat:key==='floe'?'polish':'grain'});
    }
  }
  exterior(p,ctx,r);
  sole(p,ctx,[[-.5,0,-.5],[-.5,0,.5],[.5,0,.5],[.5,0,-.5]]);
  portsOnly(ctx);anchor(root,'basin',center);
  root.userData.depression={depth:deep,floor:center,lip:rings.map(r=>r[1])};
}
function channel(p,q,ctx,r){
  const {root,f,far}=ctx,[,,,,h,width,bend,bottom]=profiles[f.key];
  const steps=far?8:16,needle=f.key==='floe'||f.key==='verdigris',prism=f.key==='druse';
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
