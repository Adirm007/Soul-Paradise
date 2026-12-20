import {Kit,O,TAU,S,X,NX,Y,NY,Z,NZ,socket,rect,add,mul,steps,clamp,lerp} from './kit.mjs';
import {pin,strap} from './joinery.mjs';
export const routeAxes={W:NX,E:X,N:NZ,S:Z};
const dirs=['','WS','WES','WENS','W','WE'];
export function routeInfo(id,step,n){
  const shoulder=step==='A'&&n===3,thin=step==='A'&&n===2;
  const ramp=step==='A'&&n===4,taper=step==='B'&&n===5;
  const exits=step==='B'?dirs[n]:'WE';
  const damage=step==='C'?n:0;
  const w=shoulder?.5:thin?1:2;
  const width=x=>taper?1.5-x*.5:w;
  const rise=x=>ramp?(x+1)*.18:0;
  const crown=(x,z)=>{
    if(shoulder)return .025-.1*(z+.25);
    if(step!=='B'||taper)return -.045*(2*z/width(x))**2;
    // 各臂的横坡在同一对角线上相交，四个口与直段断面相同。
    return -.045*Math.min(1,Math.min(...[...exits].map(d=>{
      const a=routeAxes[d],q=Math.max(0,x*a[0]+z*a[2]);
      return (x-q*a[0])**2+(z-q*a[2])**2;
    })));
  };
  const height=(x,z)=>rise(x)+(id===1?crown(x,z):0);
  return {id,step,n,shoulder,ramp,taper,thin,exits,damage,w,width,rise,height};
}
// 板端铁钉与钉眼齐平。湿面在同一块板的局部 Z 边和枕下，转镜不会变色。
export function nail(k,x,z,y=0,r=.015,empty=false){
  k.rod('iron',[x,y-.004,z],[x,y+.0012,z],r,empty?.21:.51,6);
  if(!empty)k.rod('iron',[x,y+.001,z],[x,y+.003,z],r*.66,1.65,6);
}
export function board(k,x0,x1,z0,z1,{y=0,d=.092,ink=1,far=false,nails=true,wet=true,gap=.005}={}){
  const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,l=z1-z0;
  const pts=rect(z0+gap,x0+gap,l-2*gap,w-2*gap,Math.min(.014,w*.14,l*.075));
  const before=k.stocks.get('oak')?.pos.length??0;
  k.cut('oak',pts,y-d,y,ink,1);
  const {pos,color}=k.stocks.get('oak');
  if(wet){
    for(let i=before;i<pos.length;i+=3){
      const v=clamp((pos[i+2]-z0)/l),s=pos[i+1]<y-.01?.48:1;
      color[i]*=s*(.88-.58*v);color[i+1]*=s*(1-.47*v);color[i+2]*=s*(1.20-.42*v);
    }
  }
  if(!far){
    if(nails&&l>.25)for(const side of S){
      const u=x+side*w*.114,v=z+side*(l*.5-Math.min(l*.21,.112));
      nail(k,u,v,y,.015,k.random()<.235);
      if(w>.195)nail(k,x-side*w*.186,v-side*.015,y,.0125);
    }
    if(l>.38){
      // 踩亮的细边、劈口和岸侧油渍均以局部截面为基准。
      const u=x0+.012;
      k.block('oak',u,y-.003,z-l*.081,.012,.008,l*.704,.002,mul(ink,1.23),2);
      if(w>.163&&wet){
        k.cut('oak',[[z1-.009,x+.031],[z1-.009,x+.042],[z1-.076,x+.05],[z1-l*.147,x+.042]],y-.003,y+.001,mul(ink,.42),1);
        const wetEdge=Math.min(l*.15,k.random(.057,.214));
        k.cut('oak',[[z1-.014,x0+.018],[z1-.016,x1-.018],[z1-wetEdge*.7,x1-.028],
          [z1-wetEdge*.53,x+.011],[z1-wetEdge,x-.044]],y-.005,y+.0008,[.23,.37,.57],1);
      }
    }
  }
}
function sleepers(k,s){
  const {w,damage,thin,shoulder}=s;
  for(const z of shoulder?[0]:thin?[-.344,.344]:[-.794,0,.794]){
    let ranges=[[-1,1]];
    if((damage===1||damage===2)&&z>0)ranges=[[-1,-.40],[.4,1]];
    if(damage===4&&z===0)ranges=[[-1,-.205],[.205,1]];
    if(damage===3)ranges=[[-1,-.20],[.20,1]];
    for(const [a,b] of ranges)k.block('oak',(a+b)*.5,-.161,z,b-a,.142,.112,.009,z>0?[.34,.41,.53]:.62,0);
  }
  for(const x of (damage?[.506,-.506]:[-.742,0,.742])){
    k.block('oak',x,-.264,0,.136,.076,w-.06,.009,[.48,.52,.59],2);
    if(!shoulder)for(const z of S)k.bolt(x,-.258,z*(w*.5-.03),.021,mul(Z,z),'iron',.94);
  }
}
function straightPlanks(k,s,far){
  const {w,damage}=s;
  sleepers(k,s);
  for(let i=0;i<10;i++){
    const a=i*.2-1,b=(i+1)*.2-1;
    let width=[[-w/2,w/2]];
    if((damage===1||damage===2)&&i>=3&&i<7)width=[[-1,.20]];
    if(damage===3&&[4,5].includes(i))continue;
    if(damage===4&&[4,5].includes(i))width=[[-1,-.60],[.60,1]];
    for(const [p,q] of width)board(k,a,b,p,q,{far,ink:mul([.89,.98,1.07],k.random(.8,1.21)),gap:.0045});
  }
  if(s.shoulder){
    k.block('oak',0,.036,.182,2,.072,.107,.008,.56,0);
    for(const x of [-.69,.69])k.bolt(x,.072,.182,.024,Y,'iron',1.24);
  }
  if(damage===1||damage===2){
    k.block('oak',0,-.142,.132,.914,.102,.096,.006,.55,0);
    if(!far)for(let i=0;i<8;i++){
      const x=-.35+.10*i;
      k.cut('oak',[[.188,x-.033],[.204,x+.025],[k.random(.224,.295),x+.014]],-.076,-.009,k.random(.64,1.26),1);
    }
  }
}
function timberCrossing(k,s,far){
  // 四分拼板。侧向板材在斜缝处切断，每一条缝下面都有叉枕。
  for(let i=0;i<4;i++)k.turn(i*TAU/4,O,()=>{
    const open=s.exits.includes('SENW'[i]);
    for(let j=0;j<4;j++){
      const a=.20+j*.2+.004,b=.4+j*.2-.004;
      const tone=open?k.random(.93,1.29):k.random(.65,.88);
      k.cut('oak',[[a,-a+.006],[a,a-.006],[b,b-.006],[b,-b+.006]],-.092,0,tone,1,[],1);
      if(!far)for(const side of S)nail(k,side*((a+b)/2-.104),(a+b)/2,.0001,.014);
    }
    k.bar('oak',[0,-.15,0],[.94,-.15,.94],.125,.115,.008,.64,Y);
    k.block('oak',0,-.151,.929,1.865,.126,.115,.009,.55,0);
    if(!open){
      k.block('oak',0,.033,.932,1.84,.066,.122,.007,.72,0);
      if(!far)for(const x of [-.67,.67])k.bolt(x,.065,.929,.023,Y,'iron',1.4);
    }
  });
  for(const j of [0,1])board(k,-.20+j*.2,j*.2,-.20,.20,{ink:1.36,far,wet:false});
  k.block('oak',0,-.211,0,.148,.08,1.88,.009,.62,2);
}
function repair(k,s,far){
  const wood=s.id===2;
  if(s.damage===2){
    k.layer('repair',p=>{
      // C2 下的 C1 保持原样，插板只借两侧实面落座。
      for(const z of [.319,.917])p.block('oak',0,-.121,z,1.018,.069,.104,.008,.72,0);
      for(let i=0;i<4;i++)board(p,-.4+i*.2,-.2+i*.2,.202,1,{ink:[1.3,1.64,1.84][i%3],wet:false,far,y:.009});
      for(const z of [.34,.837]){
        p.block('iron',0,.018,z,.964,.027,.074,.004,1.1,0);
        if(!far)for(const x of [-.432,-.124,.21,.438])p.bolt(x,.032,z,.016,Y,'iron',1.68);
      }
    });
  }else if(s.damage===3){
    k.block(wood?'oak':'stone',0,-.188,0,.407,.064,1.995,.011,[.35,.41,.52],2);
    for(const x of S)k.block('iron',x*.183,-.093,0,.032,.122,1.99,.005,1.12,2);
    k.layer('grate',p=>{
      for(const x of S)p.block('iron',x*.167,-.027,0,.05,.044,1.993,.004,1.28,2);
      for(let j=0;j<15;j++)p.block('iron',0,-.022,(j-7)*.133,.337,.044,.073,.006,1.32,0);
      if(!far)for(const z of S)for(const x of S)p.bolt(x*.167,-.005,z*.881,.015,Y);
    });
  }else if(s.damage===4){
    for(const x of S)k.block('iron',x*.2,-.069,0,.042,.143,1.238,.005,1.18,2);
    for(const z of S)k.block('iron',0,-.073,z*.596,.39,.151,.037,.006,1.24,0);
    if(!far)for(const z of S)for(const x of S)nail(k,x*.195,z*.558,.003,.019,true);
  }
}
function timber(k,s,far){
  const f=()=>{
    if(s.step==='B'&&!s.taper)timberCrossing(k,s,far);
    else straightPlanks(k,s,far);
    repair(k,s,far);
  };
  if(s.ramp||s.taper)k.map(([x,y,z])=>[x,y+s.rise(x),z*s.width(x)/2],f);
  else f();
}

// 01 · 分层卵石。每块石头有一圈收腰和磨圆的顶，每行独立错缝。
export function cobble(k,x0,x1,z0,z1,ink=1,far=false,y=0){
  const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
  const a=Math.min(w,d)*k.random(.179,.315);
  const pts=rect(-w*.5+.002,-d*.5+.002,w-.004,d-.004,a);
  const uv=pts.map(([u,v])=>[u*k.random(.94,1),v*k.random(.94,1)]);
  const ring=(height,f)=>uv.map(([u,v])=>[x+u*f,y+height,z-v*f]);
  const s=k.random(.731,.896);
  if(far)k.loft('stone',[ring(-.031,1),ring(0,s)],ink,{tones:[.39,1.08]});
  else k.loft('stone',[ring(-.056,.968),ring(-.012,1),ring(0,s)],ink,{tones:[.45,.73,1.12]});
}
const rocks=[[1.08,1.05,1.06],[.78,.84,.99],[1.28,1.08,.88],[1.04,1.14,1.24],[.85,.81,.93]];
function bedRow(k,a,b,p,q,far,worn,edge){
  const w=b-a,d=q-p;
  // 砂浆在石面退低 0.014。每一行在宽度方向细分，横坡不会被一块平板截穿。
  const divisions=Math.ceil(d/.25);
  for(let j=0;j<divisions;j++){
    const l=p+j*d/divisions,r=p+(j+1)*d/divisions;
    k.block('stone',(a+b)/2,-.093,(l+r)/2,w,.158,r-l,0,[.391,.371,.46],2);
  }
  const n=Math.max(1,Math.round(d/(edge?.375:k.random(.228,.315))));
  const cuts=steps(n+1,i=>p+(i+(i>0&&i<n?k.random(-.195,.195):0))*d/n);
  for(let i=0;i<n;i++){
    const x=.5*(a+b),z=.5*(cuts[i]+cuts[i+1]),scale=worn(x,z)*k.random(.84,1.15);
    const ink=mul(rocks[Math.floor(k.random(0,rocks.length))],scale);
    cobble(k,a,b,cuts[i],cuts[i+1],ink,far,-k.random(0,.0035));
  }
}
function streetStone(k,s,far){
  const {w,exits,damage}=s,side=w/2;
  const worn=(x,z)=>{
    const d=Math.min(...[...exits].map(t=>{
      const v=routeAxes[t],q=Math.max(0,x*v[0]+z*v[2]);
      return Math.hypot(x-q*v[0],z-q*v[2]);
    }));
    return .8+.355*Math.exp(-d*d*4.9);
  };
  const f=()=>{
    for(let i=0;i<10;i++){
      const a=i*.2-1,b=(i+1)*.2-1,at=damage&&[4,5].includes(i);
      if(damage===3&&at)continue;
      const spans=(damage===1||damage===2)&&i>=3&&i<7?[[-side,.2]]:
        damage===4&&at?[[-side,-.6],[.6,side]]:[[-side,side]];
      for(const [p,q] of spans)bedRow(k,a,b,p,q,far,worn,s.shoulder);
    }
    if(s.shoulder){
      for(let j=0;j<4;j++){
        k.slab('stone',-.75+.5*j,-.017,.116,.496,.109,.233,.011,.93,.02);
        if(!far)k.block('shale',-.75+.5*j,-.003,-.128,.497,.015,.057,.006,.68);
      }
    }else if(s.step==='B'&&!s.taper){
      for(let i=0;i<4;i++)if(!exits.includes('SENW'[i])){
        k.turn(i*TAU/4,O,()=>{
          for(let j=0;j<5;j++)k.slab('stone',-.716+.358*j,-.014,.91,.353,.087,.167,.011,[1.22,1.13,1.04],.017);
        });
      }
    }
    if((damage===1||damage===2)&&!far){
      for(const x of [-.309,-.207,.085,.294])k.slab('stone',x,-.128,.205,.091,.084,.069,.009,.64);
    }
    repair(k,s,far);
  };
  k.map(([x,y,z])=>{
    const v=z*s.width(x)/w;
    return [x,y+s.height(x,v),v];
  },f);
}
export function road(name,id,step,n,opts){
  if(![1,2].includes(id)||(n>4&&step!=='B'))throw Error(name);
  const s=routeInfo(id,step,n),v=(step==='C'&&n===2)?1:n;
  const k=new Kit(id*715+v*57+opts.variant*1159+step.charCodeAt(0)*29);
  if(id===2)timber(k,s,opts.far);else streetStone(k,s,opts.far);
  const ports=[...s.exits].map(d=>{
    const [x,,z]=routeAxes[d];
    const a=socket(d,[x,s.height(x,z),z],routeAxes[d],s.shoulder?'侧肩端':'面心轴线');
    a.width=s.width(x);return a;
  });
  if(s.damage===1||s.damage===2)ports.push(socket('break',[0,s.height(0,.2),.2],Z,'外缘塌口'));
  if(s.damage===3||s.damage===4)ports.push(socket('slot',O,Y,s.damage===3?'横沟':'检修口'));
  if(s.shoulder)ports.push(socket('inner',[0,s.height(0,-.25),-.25],NZ,'内拼线'));
  const gaps=[null,[-.4,.4,.20,1],[-.4,.4,.20,1],[-.2,.2,-1,1],[-.2,.2,-.6,.6]];
  return k.finish(name,ports,{width:s.w,exits:s.exits,dy:s.ramp?.36:0,material:id===1?'stone':'oak',
    gap:gaps[s.damage],walk:s.shoulder?0:s.thin||s.taper?.8:1.6,logic:'follow-path'});
}
