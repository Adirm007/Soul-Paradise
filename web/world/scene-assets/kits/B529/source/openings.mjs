import {hash,mix,lerp} from '../surface.mjs';
import {frame,front,rect} from './mesh.mjs';
import {D,H,HEAD,GAP,uncovered} from './profile.mjs';
import {stone,bed,dressed,rolling,courses,rough,red,lime} from './blocks.mjs';
import {solid,boundary,coping,crossSection} from './wall.mjs';

// 将洞口安装净矩形以上的形状直接公布给独立门窗。所有采样都是折线实点。
export function intrados(kind,window=false,flat=false){
  const n=kind===red?(window?11:13):kind===lime?(window?8:10):(window?5:3);
  const span=GAP/2;
  const lift=kind===red?window?.151:.227:kind===lime?window?.182:.251:window?.078:0;
  const rise=u=>flat?0:lift*(kind===red?1-u*u:kind===lime?1-.52*Math.abs(u)-.48*u*u:1-Math.abs(u));
  const list=[];
  for(let j=0;j<=n;j++){
    const t=2*j/n-1;
    const a=kind===rough&&!window&&Math.abs(t)<.99?t*.62:t;
    list.push([a*span,rise(a)]);
  }
  return list;
}
function voussoirs(o,c,k){
  const {kind,mat,options}=c;
  const win=c.key==='C5',span=GAP/2,roof=H-HEAD;
  const inner=intrados(kind,win,options.flat);
  const n=inner.length-1;
  const brick=kind===red,rock=kind===rough;
  const outer=inner.map(([x,y])=>{
    const u=x/span,delta=(1-Math.abs(u))*x;
    const r=brick?.34:rock?.56:.28;
    const band=rock?win?.242:.296:brick?win?.177:.187:.202;
    const ht=y+band-(brick?.086:.055)*Math.abs(u)*(1-Math.abs(u));
    return [x+r*delta,ht];
  });
  o.band(3);
  for(const side of [1,-1]){
    const f=front(side,D);
    for(let j=0;j<n;j++){
      const seed=rolling(k+side*43,j),a=inner[j],b=inner[j+1],d=outer[j],e=outer[j+1];
      // 核心填到拱背。每一道砖缝都接到底面，背面另取烧色或石层。
      o.patch(f,[a,b,[b[0],roof],[a[0],roof]],mat.mortar,.81,seed);
      const center=Math.abs(j+.5-n/2)<.51, spring=j===0||j===n-1;
      const shell=center&&rock&&!win&&side===1&&!o.fossil;
      if(shell)o.fossil=true;
      const tile=brick?center?(win?19:22):j%3===0?26:16+seed%8:
        (shell?mat.mark:mat.face+(j+seed)%8);
      const hd=center?.055:spring?.045:.036;
      const line=[a,b,e,d];
      const ink=center?1.17:brick&&j%3===0?.96:.96+hash(k,j,side)*.15;
      if(!rock){
        // 凹槽两边分别砌，倒角跟着放射方向走。
        const v=brick?.20:.24,u=brick?.78:.76;
        const p=lerp(a,d,v),q=lerp(b,e,v),m=lerp(a,d,u),l=lerp(b,e,u);
        dressed(o,f,[a,b,q,p],brick?mat.cap:mat.face+1,seed+4,{h:hd+.009,hard:true,
          ink:1.06,bevel:.006,chip:.004,gap:.002});
        dressed(o,f,[p,q,l,m],tile,seed,{h:hd,hard:true,ink,bevel:.009,chip:.007,gap:.004});
        dressed(o,f,[m,l,e,d],brick?mat.face+5:mat.cap,seed+14,{h:hd+.01,hard:true,
          ink:1.08,bevel:.006,chip:.005,gap:.002});
      }else{
        dressed(o,f,line,tile,seed,{h:hd,hard:true,ink,bevel:.018,chip:.023,gap:.006,center});
      }
      const above=[d,e,[e[0],roof],[d[0],roof]];
      const split=brick&&d[1]<.28&&e[1]<.28;
      if(split){
        const p=[d[0],.36],q=[e[0],.36];
        stone(o,f,c,[d,e,q,p],seed+1,{tile:17+seed%6,h:.022});
        stone(o,f,c,[p,q,above[2],above[3]],seed+2,{tile:16+seed%8,h:.021});
      }else{
        stone(o,f,c,above,seed+4,{tile:mat.face+seed%8,h:.022,chip:rock?.016:.008});
      }
    }
  }
  for(let j=0;j<n;j++){
    const [x,y]=inner[j],[u,v]=inner[j+1];
    const id=rolling(k,j);
    const edge=j===0||j===n-1;
    const h=brick?.008:.011;
    const pt=t=>[mix(x,u,t),mix(y,v,t)];
    const frac=h/(u-x);
    const limits=[0,frac,1-frac,1];
    for(let t=0;t<3;t++){
      const [l,a]=pt(limits[t]),[r,b]=pt(limits[t+1]);
      const tile=t===1?(brick&&edge?mat.foot+1:mat.face+id%8):mat.mortar;
      o.quad([[l,a,D],[l,a,-D],[r,b,-D],[r,b,D]],tile,.91,id);
    }
  }
  const list=boundary(c);
  for(const a of list)if(a.side){
    for(const [l,r] of uncovered(c,a.side,0,roof))
      bed(o,a.f,-D,D,l,r,mat.heart,k);
  }
  crossSection(o,c,list,roof,c.cap?'t3':'3',k+142);
  if(c.cap)coping(o,c,list,k+51,roof);
}

// 真实的窗台截面。石灰岩在外挑下方回凿 0.023 格深的滴水槽，装配平台保持水平。
function sill(o,c,b,t,k){
  const {kind,mat}=c;
  const extent=c.w/2;
  const section=kind===lime?[[D,b],[.178,.77],[.194,.778],[.204,.779],[.206,.802],[.22,.802],
    [.224,.779],[.243,.779],[.256,.794],[.256,.862],[.231,.879],[.16,t]]:
    kind===red?[[D,b],[.184,.763],[.214,.79],[.229,.824],[.229,.868],[.201,.885],[.16,t]]:
    [[D,b],[.18,.777],[.217,.798],[.231,.863],[.213,.879],[.16,t]];
  const id=kind===red?56:mat.cap;
  const profile=section.concat(section.slice().reverse().map(([z,y])=>[-z,y]));
  for(let i=1;i<profile.length;i++){
    const [z0,y0]=profile[i-1],[z1,y1]=profile[i];
    const slot=kind===lime&&Math.abs((z0+z1)/2)>.204&&Math.abs((z0+z1)/2)<.224;
    const cuts=kind===rough?[-extent,-.18,.18,extent]:[-extent,0,extent];
    for(let j=1;j<cuts.length;j++){
      const x0=cuts[j-1],x1=cuts[j];
      o.quad([[x0,y0,z0],[x1,y0,z0],[x1,y1,z1],[x0,y1,z1]],slot?mat.mortar:id,
        slot?.70:.95+.12*hash(k,j),k+i*11+j);
    }
  }
  for(const side of [1,-1]){
    const f=frame([side*extent,0,0],[0,0,-side],[0,1,0]);
    if(uncovered(c,side>0?'E':'W',b,t).length){
      o.cap(f,profile.map(([z,y])=>[-z*side,y]),id,.91,k);
    }else{
      // 在接缝处只封超出墙心的檐唇，避免与墙肢断面重叠。
      for(const dir of [-1,1]){
        const p=section.slice(0,-1);
        const [z,y]=p.at(-1),[s,v]=section.at(-1);
        p.push([D,mix(y,v,(D-z)/(s-z))]);
        o.cap(f,p.map(([z,y])=>[-z*dir*side,y]),id,.87,k+dir);
      }
    }
  }
}
function jamb(o,c,a,b,t,k){
  const {kind,mat,key}=c;
  if(key!=='C1'&&key!=='C2')return;
  const handed=(key==='C1'?1:-1)*a.n[2];
  const edge=handed>0?a.right:a.left;
  for(const {bottom,top,index} of courses(kind,b,t)){
    const spring=top>=2.15&&bottom<2.2;
    const id=rolling(k,index);
    let u=Math.min(.125,a.len*(index%2?.39:.23));
    if(spring||kind===rough&&index%2===0)u=a.len;
    const breakAt=edge-handed*u;
    const lo=Math.min(edge,breakAt),hi=Math.max(edge,breakAt);
    if(u<a.len-.01){
      const p=handed>0?rect(a.left,bottom,lo,top):rect(hi,bottom,a.right,top);
      stone(o,a.f,c,p,id+10,{header:kind===red&&index%2===1});
    }
    const tile=kind===red?index%3===0?mat.foot+id%8:mat.face+id%8:mat.face+(id+1)%8;
    stone(o,a.f,c,rect(lo,bottom,hi,top),id,{h:spring?.054:.039,gap:.004,bevel:.009,
      hard:true,chip:.011,tile,ink:spring?1.2:1.08});
    if(spring){
      const y=top-(top-bottom)*.31;
      dressed(o,a.f,rect(lo,y,hi,top-.005),mat.cap,id+6,
        {z:.048,h:.024,hard:true,chip:.005,bevel:.007,ink:1.05});
    }
  }
  return false;
}
export function opening(o,c,k){
  if(c.bridge)voussoirs(o,c,k);
  else solid(o,c,k,{sill,surface:jamb});
}
