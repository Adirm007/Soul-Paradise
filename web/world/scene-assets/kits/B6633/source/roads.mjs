// RTE · 东西轴直段，3 × 3 路口母格。材料剖面只由直段提供，所有支路按实际路向旋转。
import {sides,PI,tau,half,abs,min,max,sin,cos,hypot,row,range,pick,port,X,Y,Z,O,radial,loop,bolt,stoneSlab,veil,loopTube,leaf,spanPorts} from './kit.mjs';
const skins={
  '08':['纵向分缝的厚石板，二次补石不等长，肩石收口。',.249],
  '06':['上面削平，底部保留弯根和小根，横楔接在相邻木料的沟内。',.407],
  '07':['横向枝束落在湿泥层上，侧桩和双绳锁紧。',.338],
  '09':['受力框与压格分层，格孔透光，磨痕在踩踏带。',.212]
};
const rock=['granite','stone','grit','ashlar','granite','stone'];
function paving(s,L,W,rng,{core=false,shoulder=false}={}){
  const n=max(1,Math.round(W/.5));
  s.box('coalstone',0,-.137,0,L,.203,W,.004);
  row(n,W,(z,j,w)=>{
    const count=max(1,Math.round(L/(j%2?.81:1.1)));
    let a=-L/2;
    for(let i=0;i<count;i++){
      const b=i===count-1?L/2:-L/2+L*(i+1+rng(-.18,.18))/count,x=(a+b)/2;
      const p=pick(rock,Math.floor(rng(0,6)));
      const h=rng(.146,.198),len=b-a;
      const shade=(abs(z)<.595&&!shoulder?1.21:.95)*rng(.92,1.1);
      stoneSlab(s,p,x,-h/2,z,len-.013,h,w-.014,rng(.018,.057),shade);
      // 脱落的石皮与一段细凿痕。只在边沿，表面不做箭头或发亮符记。
      if(i===1||j%2){
        const k=i%2?1:-1;
        s.tile('slate',[[a+.042,z+k*(w/2-.011)],[a+.097,z+k*(w/2-.062)],[a+.16,z+k*(w/2-.011)]],-.0015,.004,.94);
      }
      if(j===1&&i===0&&len>.53){
        s.box('granite',x+.016,.0004,z,rng(.16,.331),.0016,.009,0);
        s.box('grit',x-.014,.00045,z+.016,.098,.0013,.005,0);
      }
      a=b;
    }
  });
  if(core){
    // 小块八角补石压掉纵横缝交汇处的易碎尖角。
    stoneSlab(s,'slate',0,-.019,0,.528,.042,.53,.106);
    stoneSlab(s,'lime',0,-.007,0,.434,.02,.44,.084,.9);
  }
}
function roots(s,L,W,rng,{shoulder=false}={}){
  const count=max(1,Math.round(W/.363)),n=max(3,Math.round(L/.26));
  row(count,W,(z,j,w)=>{
    const phase=rng(0,tau),p=pick(['teak','walnut','oak','teak','cut','walnut'],j);
    const rings=range(n+1,i=>{
      const x=L*(i/n-.5),f=sin(i/n*PI),center=z+.028*sin(i*1.3+phase)*f;
      const R=(.138+.054*cos(phase+i*.68))*(.72+w*.88),y=-.137-R*.62;
      const at=(dy,dz)=>[x,dy,center+w*dz];
      const line=k=>k===0||k===count?0:Math.min(.068,w*.209)*f*sin(k*3.573+2.092*x+sin(x*.72));
      const l=z-w*.5+.006+line(j),r=z+w*.5-.006+line(j+1);
      return [[x,0,l],[x,0,r],[x,-.071,r+.003],at(y+.027,.417),at(y-R*.62,.109),at(y-.028,-.176),at(y+.036,-.415),[x,-.06,l-.003]];
    });
    for(let i=0;i<n;i++)for(let k=0;k<8;k++){
      const u=(k+1)%8,a=rings[i],b=rings[i+1],verts=[a[k],b[k],b[u],a[u]];
      const aim=[0,[1,1,-.2,-1,-1,-1,0,1][k],[0,1,1,.5,0,-1,-1,-1][k]];
      s.face(k===0?p:k===1||k===7?'bark':'rough',verts,aim,
        verts.map(([x,y,q])=>k===0?[x*.375+j*.32,q*.375]:[x*.75+j*.184,(q+y)*.75]),(k===0?1.12:.89)*(1+.036*sin(i*.72+phase)));
    }
    for(const k of sides)s.face('cut',rings[k===1?n:0],[k,0,0],null,.89,'end');
    if(j%2===0){
      const pts=range(8,i=>[L*(i/7-.5),-.272+.049*cos(i*1.142),z+w*.18*sin(i+phase)]);
      s.tube('pine',pts,[.063,.084,.053,.047,.05,.044,.032,.027],7);
    }
  });
  // 外缘的侧根保留树皮和分枝。切分维修槽的短边不添侧根。
  if(!shoulder&&L>.626&&W>=1.2)for(const k of sides){
    const branch=range(9,i=>[L*(i/8-.5)*.965,-.111-.047*cos(i*.981),k*(W/2-.022+.029*sin(i*1.607))]);
    s.tube('rough',branch,[.035,.067,.077,.042,.065,.071,.046,.044,.022],7);
    for(const i of [2,5]){
      const [x,y,z]=branch[i];
      s.tube('pine',[[x,y,z],[x+.051,y-.09,z+k*.057],[x+.137,y-.139,z+k*.049],[x+.186,y-.138,z-k*.011]],[.037,.026,.02,.009],6);
      leaf(s,'cedar',[x,y+.036,z],[x+.124,y+.083,z+.034*k],[.012,-.024,.052*k],.4);
    }
  }
  if(!shoulder)for(const k of sides){
    const x=k*L*.282;
    s.box('pine',x,-.21,0,min(.098,L*.2),.095,W*.95,.011);
    for(let i=1;i<count;i++)s.pose([x*(i%2?.953:1.021),-.029,W*(i/count-.5)],[0,0,0],t=>{
      const q=min(.131,L*.25),d=W/count*.571;
      t.box('bark',0,.023,0,q,.014,d,.006);
      t.tile(i%2?'cut':'oak',[[-q*.338,-d*.455],[q*.328,-d*.455],[q*.445,d*.421],[-q*.445,d*.421]],.0295,.003);
      t.cyl('wrought',0,.029,0,.015,.006,7);
    });
  }
}
function branches(s,L,W,rng,{sidesOn=true,shoulder=false}={}){
  s.box('mud',0,-.214,0,L,.222,W,.012);
  s.box('peat',0,-.115,0,L,.072,W-.013,.008);
  const n=max(2,Math.round(L/.121));
  row(n,L,(x,i,u)=>{
    const w=u*.477,h=rng(.083,.103);
    const r=(i%5===0?'twig':pick(['bark','pine','rough','twig'],i));
    // 每支都刨出水平窄面，仍看得到端部断面。
    s.pose([x,0,0],[half,0,0],t=>{
      t.lathe(0,0,0,[[0,-W/2,'cut'],[w*.87,-W/2,r],[w,-W*.461],[w*.982,W*.352],[w*.856,W/2,'cut'],[0,W/2]],8,
        {flat:true,warp:(q,z,a)=>[sin(a)*q,z,h*.512-min(h*.512,-cos(a)*q*1.24)]});
    });
    if(i%3===1)s.box('oak',x,-.004,0,u*.42,.008,W*.62,.002);
  });
  for(const a of sides){
    const z=a*(W*.5-.105);
    for(const b of sides){
      const pts=range(n*2+1,i=>[L*(i/(n*2)-.5),i%2===1?.003:-.023,z+b*.022+.008*sin(i*.78)]);
      s.tube(b<0?'sack':'rope',pts,.011,5);
    }
    if(sidesOn&&!shoulder)row(max(1,Math.round(L/.73)),L,(x,i)=>{
      s.cyl('rough',x,-.103,a*(W/2-.056),.051,.346,7,.053);
      s.cyl('cut',x,.068,a*(W/2-.056),.052,.006,7);
      for(const dy of [.011,.032])s.ring('sack',x,dy,a*(W/2-.056),.056,.011,8,4);
      s.rod('rope',[x-.073,.008,z-a*.022],[x+.041,.029,z+a*.027],.011,6);
    });
  }
}
function grating(s,L,W,rng,{shoulder=false,core=false}={}){
  // 主梁与副梁之间留真实空腔。上翼缘的稀疏亮齿只出现在两条踏带。
  const frame=min(.084,min(W,L)*.135),l=L-frame*2,w=W-frame*2;
  for(const a of sides){
    s.box('wrought',a*(L-frame)/2,-.09,0,frame,.18,W,.004);
    s.box('iron',0,-.094,a*(W-frame)/2,l,.188,frame,.006);
    s.box('steel',0,-.011,a*(W-.024)/2,l,.022,.021,.003);
    s.box('coal',0,-.182,a*(W-frame)/2,L,.048,frame*1.12,.004);
    for(const b of sides){
      const x=(L-frame)*.5*b,z=(W-frame)*.5*a;
      s.cyl('bronze',x,-.007,z,.03,.014,8);
      s.cyl('brass',x,-.004,z,.016,.008,6);
    }
  }
  const cols=max(1,Math.round(l/.149)),rows=max(1,Math.round(w/.147));
  row(rows,w,(z,j)=>{
    s.box(j%3?'iron':'wrought',0,-.051,z,l,.098,.032,0);
  });
  row(cols,l,(x,i)=>{
    s.box(i%4?'iron':'wrought',x,-.042,0,.036,.084,w,0);
    if(!shoulder)for(const a of sides){
      const z=a*w*.194;
      s.box('steel',x,-.002,z,.034,.004,min(.274,w*.254),0);
      if(i%3!==1)s.box('tin',x,-.0009,z+a*.034,.027,.002,.036,0);
    }
  });
  if(L>1&&W>.7){
    for(const a of sides)s.box('wrought',a*l*.25,-.132,0,.067,.076,w,.003);
    s.box('iron',0,-.157,0,l,.044,.069,.003);
  }
}
const bed={'08':paving,'06':roots,'07':branches,'09':grating};
const dirs={west:[-1,0,0],east:X,north:[0,0,-1],south:Z};
const ports=(ways,width=2)=>Object.fromEntries(ways.map(k=>[k,port(dirs[k].map(v=>v*1.5),dirs[k],{width})]));
const all=['west','east','north','south'];
function edge(s,id,l,x,z,rot){
  const p={'08':'lime','06':'rough','07':'pine','09':'steel'}[id];
  s.pose([x,0,z],[0,rot,0],a=>{
    a.box(p,0,-.046,0,l,.092,.097,.006);
    for(const i of sides)a.cyl(id==='08'?'grit':'old',i*(l/2-.094),-.008,0,.023,.016,6);
  });
}
// 束枝外沿有实桩，窄段也只报扣掉两侧外缘后的保守净宽。
const roundWidth=(w,id)=>Number((w-(id==='07'?.26:.2)).toFixed(3));
export function makeRoad(s,node,rng){
  const id=node.slice(4,6),type=node.at(6)+node.at(-1),[detail,depth]=skins[id],build=bed[id];
  const meta={kind:'road',fixed:true,detail,depth,step:3,width:2,usable:1.8,level:0,ports:ports(all.slice(0,2))};
  const block=(x,z,L,W,angle=0,opts={})=>s.pose([x,0,z],[0,angle,0],b=>build(b,L,W,rng,opts));
  if(type[0]==='A'){
    const w=type==='A2'?1.25:type==='A3'?.5:2,h=type==='A4'?.54:0;
    build(s,3,w,rng,{shoulder:type==='A3'});
    if(type==='A3')edge(s,id,3,0,.2,0);
    return {...meta,width:w,usable:type==='A3'?0:roundWidth(w,id),rise:h,
      ports:{west:port([-1.5,0,0],[-1,0,0],{width:w}),east:port([1.5,h,0],X,{width:w})},
      ...(h?{deform:(x,y,z)=>[x,y+(x+1.5)*.18,z]}:{})};
  }
  if(type==='B5'){
    build(s,3,2,rng);
    return {...meta,ports:{...ports(['west']),...ports(['east'],1.25)},usable:roundWidth(1.25,id),
      taper:[2,1.25],deform:(x,y,z)=>[x,y,z*(1-.125*(x+1.5))]};
  }
  if(type[0]==='B'){
    const ways={B1:['west','north'],B2:all.slice(0,3),B3:all,B4:['west']}[type];
    build(s,2,2,rng,{core:true,sidesOn:false});
    for(const k of all){
      const [x,,z]=dirs[k],a=z?half:0;
      if(ways.includes(k))block(x*1.25,z*1.25,.5,2,a,{sidesOn:false});
      else edge(s,id,z?2:1.81,.951*x,.951*z,z?0:half);
    }
    if(type==='B4')edge(s,id,1.83,.811,0,half);
    return {...meta,ports:ports(ways),ways};
  }
  const chipped=type==='C1'||type==='C2',drain=type==='C3';
  const h=chipped?.56:drain?.144:.389,m=chipped?.27:drain?-1:-.556,M=chipped||drain?1:.556;
  const gap=[-h,h,m,M];
  for(const a of sides)block(a*(1.5+h)*.5,0,1.5-h,2);
  if(m>-1)block(0,(m-1)/2,2*h,m+1,0,{sidesOn:false});
  if(M<1)block(0,(M+1)/2,2*h,1-M,0,{sidesOn:false});
  if(chipped){
    // 缺边可见下沉根土和参差断茬，绝不以平面暗纹代替。
    for(const a of sides)for(let j=0;j<4;j++){
      const z=.381+j*.161;
      s.pose([a*(h-.039),-.129-rng(.004,.053),z],[a*.12,0,a*.37],b=>{
        if(id==='09')b.box('rust',0,0,0,.21,.042,.035,.003);
        if(id==='08')stoneSlab(b,pick(rock,j),0,0,0,.177,.084,.132,.041);
        if(id==='06')b.rod('rough',[-.126,0,0],[.071,.031,0],.036,6,.066);
        if(id==='07')b.egg('mud',0,-.057,0,.171,.107,.157,8,4,true);
      });
    }
    if(id==='07')s.egg('peat',0,-.283,.53,.571,.148,.391,12,5,true);
    if(type==='C2')veil(s,'patch',t=>{
      for(const a of sides)t.box('bark',a*.377,-.098,.636,.075,.069,.698,.004);
      row(4,.72,(z,i,d)=>{
        t.box(i%2?'teak':'oak',0,-.033,z,1.111,.066,d-.011,.006);
        for(const a of sides)t.cyl('steel',a*.379,-.002,z,.018,.005,6);
      },.635);
      for(const a of sides)t.box('wrought',a*.498,-.006,.634,.052,.012,.721,.002);
    });
  }else if(drain){
    s.box('coalstone',0,-.194,0,h*2,.052,2,.005);
    for(const a of sides)s.box('slate',a*.125,-.1,0,.034,.196,2,.004);
    veil(s,'grate',t=>{
      row(14,2,(z,i)=>t.box(i%3?'iron':'steel',0,-.029,z,.28,.058,.058,.004));
      for(const a of sides)t.box('wrought',a*.081,-.064,0,.031,.041,2,.003);
    });
  }else{
    for(const a of sides){
      s.box('wrought',a*.364,-.091,0,.05,.182,1.111,.005);
      s.box('iron',0,-.089,a*.528,.698,.178,.053,.005);
      for(const b of sides)s.cyl('brass',a*.364,-.003,b*.499,.016,.006,6);
    }
    for(const j of [0,1,2])s.rod(j===1?'copper':'wrought',[-.4,-.252,(j-1)*.28],[.4,-.252,(j-1)*.28],.048,9);
    veil(s,'cover',t=>{
      row(5,.99,(z,i,d)=>t.box(i%2?'iron':'steel',0,-.029,z,.669,.058,d-.007,.004));
      for(const a of sides)t.box('wrought',a*.241,-.067,0,.061,.054,.988,.004);
    },false);
  }
  return {...meta,gap,repair:type==='C2'?'patch':type==='C3'?'grate':type==='C4'?'cover':null,
    usable:type==='C1'?1.07:type==='C4'?0:roundWidth(2,id),
    warning:chipped?'缺口仅余北侧实面，铺补可单独卸下。':drain?'明沟下凹，格盖可单拆。':'槽内管道不作实面，盖板默认移除。'};
}
