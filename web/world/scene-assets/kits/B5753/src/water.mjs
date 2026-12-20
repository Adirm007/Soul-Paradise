// 水道共有的断面。局部水流沿 +Z，岸段沿 X，直岸北干南湿。
// 除水纹和泡层外均为实面。结构、湿痕、流动层和摆散物分开合批。
import {rand,range,TAU,clamp,lerp} from './pixel.mjs';
import {add,sub,scale,unit,offset,at,radial,up,color,pick,group,port,layer,rail,clod,block,
  arc,capsule,plusY,leaf} from './builder.mjs';
export const waters={
  1:{name:'林间冷泉',h:-.145,top:'fir.mat.0',wall:'fir.bank',bed:'shingle',water:'#53c5db',ink:'#c8f9fc',low:'#2b617d',base:'#80b1bd'},
  5:{name:'城内石渠',h:-.19,top:'rock',wall:'rock',bed:'rock',water:'#739cbf',ink:'#b1d6ef',low:'#525f7b',base:'#929ba9'},
  6:{name:'林沼暗水',h:-.125,top:'bog.mat.0',wall:'bog.bank',bed:'bog.mat.0',water:'#365163',ink:'#8798b1',low:'#3b3546',base:'#75707c'},
  13:{name:'高架木水槽',h:-.16,top:'timber',wall:'timber',bed:'timber',water:'#71acbd',ink:'#d9eedd',low:'#425876',base:'#948776'},
  14:{name:'厂区冷却池',h:-.215,top:'iron',wall:'iron',bed:'iron',water:'#6479b1',ink:'#96cbea',low:'#494372',base:'#9295ab'}
};
export const drop=.72, bottom=-.72, bed=-.455;
const N=[0,0,-1],E=[1,0,0],S=[0,0,1],W=[-1,0,0],pi=Math.PI;
const natural=id=>id===1||id===6;
const rect=(a,b,c,d)=>[[a,b],[a,d],[c,d],[c,b]];
const flat=q=>[q[0]+.5,q[2]+.5];
const bedUV=(q,m)=>m==='timber'?[(q[2]+.5)/2,q[0]+.5]:m==='rock'?flat(q).map(x=>x*.5):flat(q);
function drawFace(p,ps,colors,m,uv){
  const ids=[0,1,2,3].filter((i)=>i===0||Math.hypot(...sub(ps[i],ps[i-1]))>1e-7);
  if(Math.hypot(...sub(ps[ids.at(-1)],ps[0]))<1e-7)ids.pop();
  if(ids.length>2)p.face(m,ids.map(i=>ps[i]),Array.isArray(colors)?ids.map(i=>colors[i]):colors,ids.map(i=>uv[i]));
}
function waterFace(p,ps,w){
  drawFace(p,ps,w.water,'water',ps.map(flat));
}
function bedFace(p,ps,w,col=w.base){
  drawFace(p,ps,col,w.bed,ps.map(q=>bedUV(q,w.bed)));
}
// 凸岸以西北角为圆心，凹湾以东南角为圆心，端切线均垂直于格边。
// 第四种在中段退岸并抬起水下砾滩，端口仍是相同断面。
export function section(k,u){
  const a=u*pi*.5,c=Math.cos(a),s=Math.sin(a),m=1/Math.max(c,s)-.5;
  const n=k===2?[s,0,c]:k===3?[c,0,s]:S;
  const o=k===2?[-.5+.5*s,0,-.5+.5*c]:k===3?[.5-.5*c,0,.5-.5*s]:[u-.5,0,0];
  const dir=[n[2],0,-n[0]],shoal=k===4?Math.sin(u*pi)**2:0;
  return {o,n,dir,dry:k===3?-m:-.5,wet:k===2?m:.5,shoal,
    point:(x,y)=>plusY(offset(o,n,x),y)};
}
const station=(k,u,x,y)=>section(k,u).point(x,y);
const line=(k,u,x=0,y=0)=>station(k,u,x-.142*section(k,u).shoal,y);
function bankCross(id,k,u){
  const w=waters[id],{dry,wet,shoal:b,point}=section(k,u),h=w.h,nat=natural(id);
  const q=(x,y)=>point(x-.142*b,y);
  return [
    point(dry,0),q(-.184,0),q(nat?-.074:-.027,nat?-.032:-.012),q(0,h),
    q(nat?.048:.009,h-.067),q(.126+.115*b,bed+.16*b),q(.25+.12*b,bed+.10*b),point(wet,bed)
  ];
}
function tank(p,ps,m,c){
  for(let i=0;i<ps.length-1;i++){
    const a=ps[i],b=ps[i+1];
    const t=[b[0],bottom,b[2]],s=[a[0],bottom,a[2]];
    const d=Math.hypot(...sub(a,b));
    if(d<1e-7)continue;
    drawFace(p,[a,b,t,s],[c,c,color(c,.58),color(c,.58)],m,[[0,-a[1]],[d*.5,-b[1]],[d*.5,.72],[0,.72]]);
  }
}
function bankSolid(p,id,k){
  const w=waters[id],count=k===1?6:16,shades=['#ffffff','#f9f7fb','#b3b4bb','#676579','#777383',w.base,w.base];
  let prev;
  for(let i=0;i<=count;i++){
    const u=i/count,cur=bankCross(id,k,u);
    if(i===0||i===count)tank(p,cur,w.wall,'#97909e');
    if(i){
      for(let j=0;j<7;j++){
        const ps=[prev[j],prev[j+1],cur[j+1],cur[j]],color=shades[j];
        const m=j<1?w.top:j===1&&natural(id)?w.top:j===4&&id===1?'sand':j<5?w.wall:w.bed;
        const uv=j===0||j===1&&natural(id)||j>4?ps.map(q=>bedUV(q,m)):
          ps.map((q,v)=>[(u-Number(v<2)/count)*(m==='timber'||m==='rock'||m.includes('bank')?.5:1),-q[1]]);
        drawFace(p,ps,color,m,uv);
      }
      for(const j of [0,7])tank(p,[prev[j],cur[j]],w.wall,j===0?'#ab9da2':w.base);
      const underside=[prev[0],cur[0],cur[7],prev[7]].map(([x,y,z])=>[x,bottom,z]);
      drawFace(p,underside,'#605765',w.wall,underside.map(flat));
    }
    prev=cur;
  }
}
function bankWater(p,id,k){
  const w=waters[id],count=k===1?6:16;
  for(let i=0;i<count;i++){
    const a=bankCross(id,k,i/count),b=bankCross(id,k,(i+1)/count);
    waterFace(p,[a[3],plusY(a[7],w.h-bed),plusY(b[7],w.h-bed),b[3]],w);
  }
}
// 沿弧长分块收口，顶面与端面各有自己的取纹方向。倒角落在砂浆或麻絮缝上方。
function course(p,k,u1,u2,a,b,y1,y2,m,c,bevel=.008){
  const n=Math.max(1,Math.ceil((u2-u1)*(k===1?1:12)));
  const levels=[ [a+bevel,y1],[a,y1-bevel],[a,y2+bevel],[a+bevel,y2],
    [b-bevel,y2],[b,y2+bevel],[b,y1-bevel],[b-bevel,y1] ];
  const ring=u=>levels.map(([x,y])=>line(k,u,x,y));
  for(let j=0;j<n;j++){
    const q=ring(lerp(u1,u2,j/n)),r=ring(lerp(u1,u2,(j+1)/n));
    for(let i=0;i<8;i++){
      const f=(i+1)%8,t=i===5?1:i===3?.68:i===0||i===4?1.21:i===2||i===6?.61:.88;
      const ps=[q[i],q[f],r[f],r[i]],u0=.12+j*(u2-u1)/n*.5;
      const v=.2+Math.hypot(...sub(q[i],q[f]));
      p.face(m,ps,color(c,t),rect(u0,.2,u0+.5*(u2-u1)/n,v));
    }
    for(const [seq,end] of [[q,j===0],[r,j===n-1]])if(end){
      for(let f=1;f<7;f++){
        const ids=[0,f,f+1];
        p.face(m==='timber'?'end':m,ids.map(t=>seq[t]),color(c,.81),ids.map(t=>
          [.5+levels[t][0]*1.4,.48+(levels[t][1]-y2)]));
      }
    }
  }
}
function stud(p,a,n,r=.013,m='copper'){
  rail(p,[offset(a,n,-r*.35),offset(a,n,r*.43),offset(a,n,r*.67)],[r,r,r*.63],'#f3e6d3',m,6,{base:false,u:.06,v:.5});
}
function masonry(p,id,k,r){
  const w=waters[id],h=w.h,bow=k===2||k===3;
  if(id===5){
    for(let j=0;j<3;j++){
      const n=bow?3:4;
      for(let i=0;i<(j===1?n+1:n);i++){
        const a=Math.max(0,(i-(j===1?.5:0))/n),b=Math.min(1,(i+1-(j===1?.5:0))/n);
        const t=pick(r,['#ded4d2','#eee4dc','#cdc3ca','#d9dcea']);
        course(p,k,a+.003,b-.003,j===0?-.205:-.057,j===0?.029:.017,-.002-j*.14,-.136-j*.14,'rock',color(t,[1.31,.91,.68][j]),.012);
      }
    }
    // 石材咬合处的苔痕，不把水位直接画到整面墙上。
    for(let i=0;i<21;i++){
      const u=r(.063,.937),o=line(k,u,.019,h+r(-.012,.031));
      clod(p,o,[.036,r(.011,.035),.026],pick(r,['#798457','#494c3c','#536043','#617143']),r,{n:5,profile:[[-1,.61],[.3,1],[1,.4]]});
    }
  }else if(id===13){
    for(let j=0;j<4;j++)course(p,k,.001,.999,-.154,.018,-j*.119,-.114-j*.119,'timber',
      ['#f3dcba','#ba9888','#897779','#756268'][j],.005);
    for(const u of [.13,.87]){
      const {dir,n}=section(k,u);
      block(p,line(k,u,.035,-.228),[.058,.44,.044],'#ece3da','iron',dir,.004);
      block(p,line(k,u,-.068,-.004),[.058,.017,.244],'#fdebda','iron',dir,.003);
      for(const y of [-.057,-.178,-.361])stud(p,line(k,u,.059,y),n,.013);
      stud(p,line(k,u,-.146,.005),up,.012);
    }
  }else{
    for(let i=0;i<3;i++){
      course(p,k,i/3+.003,(i+1)/3-.003,-.171,.018,-.008,-.448,'iron',i===1?'#cdd0dc':'#bfb7b7',.007);
      for(const du of [.052,.281]){
        const u=i/3+du,{n}=section(k,u);
        for(const y of [-.059,-.16,-.365])stud(p,line(k,u,.021,y),n,.015,y===-.16?'copper':'iron');
        stud(p,line(k,u,-.081,-.006),up,.015,'iron');
      }
    }
    course(p,k,.001,.999,-.075,.032,-.001,-.035,'copper','#d4b197',.004);
    for(let j=0;j<3;j++)for(let i=1;i<17;i++){
      if((i+j*3)%7===0)continue;
      const y=h+.036-j*.015,y2=y+r(-.007,.007),x=.0205+.001*j;
      p.quad(line(k,i/18,x,y),line(k,i/18,x,y-.009),line(k,(i+1)/18,x,y2-.007),
        line(k,(i+1)/18,x,y2),['#ab9786','#ccb896','#716c70'][j]);
    }
  }
}

function stone(p,o,d,r,bright=false){
  const c=pick(r,bright?['#c1bbb0','#d2b996','#dfd4b6','#93999d']:['#7b7472','#807878','#655f6b','#777f7e','#8f8481']);
  clod(p,o,[d,d*r(.37,.85),d*r(.58,1)],c,r,{n:6,profile:[[-1,.65],[-.32,1],[.58,.8],[1,.41]],rough:.126});
}
function oldLeaf(p,o,r,a=r(-pi,pi),s=1){
  const t=add(o,radial(a,.063*s,.003)),col=pick(r,['#93503c','#bf7d40','#ceab58','#855337','#815233','#a17d45']);
  const d=radial(a+pi/2,.021*s),m=at(o,t,.47),k=plusY(m,.006*s);
  p.quad(o,add(m,d),t,k,col);p.quad(o,k,t,sub(m,d),color(col,.63));
  p.tri(o,sub(o,scale(d,.18)),add(o,radial(a,-.019*s,.002)),'#674131');
}
// 只移动松散物的落点，不裁掉石块截面，也不改动岸线或水口的共用坐标。
function inset([x,y,z],r){
  const m=.5-r;
  return [clamp(x,-m,m),y,clamp(z,-m,m)];
}
function organic(p,id,k,r){
  const w=waters[id],sw=id===6;
  for(let i=0;i<13;i++){
    const u=.085+i*.068+r(-.016,.016),pt=inset(line(k,u,r(-.143,-.042),-.024),.09),l=r(.039,.075);
    if(i===0||i===6||r()<.31){
      if(sw)clod(p,pt,[l,l*.84,l],pick(r,['#6e7247','#505838','#796d4b']),r);
      else stone(p,pt,l,r);
      for(let j=0;j<6;j++){
        const t=add(pt,radial(r(0,TAU),r(.011,.052),r(.017,.034)));
        leaf(p,t,inset(add(t,radial(r(0,TAU),r(.02,.07),r(.044,.116))),.013),.012,
          pick(r,sw?['#65713c','#989149','#c0a05e']:['#586a3b','#779451','#c0b96e']),up,.38);
      }
    }
    if(sw&&i%4===2){
      const {dir}=section(k,u);
      const a=line(k,u,-.24,0),b=line(k,u,-.105,.021),c=line(k,u,.015,w.h+.064),d=line(k,u,.065,w.h-.092);
      rail(p,[a,b,offset(c,dir,.039),d],[.034,.025,.022,.009],'#b2947a','oak.bark',5,{u:.16,v:.65});
      rail(p,[c,offset(d,dir,-.064),offset(plusY(d,-.09),dir,-.105)],[.01,.008,.0022],'#ad8961','oak.bark',4,{u:.06,v:.68});
    }
  }
  for(let i=0;i<22;i++){
    const u=r(.098,.902),s=r(.06,.91),cross=bankCross(id,k,u);
    const o=s<.46?at(cross[5],cross[6],s/.46):at(cross[6],cross[7],(s-.46)/.54),z=i%3===0?r(.042,.061):r(.018,.035);
    stone(p,inset(plusY(o,z*.24),z*1.13+.001),z,r,!sw);
  }
  if(!sw&&k===4)for(let i=0;i<8;i++){
    const u=r(.279,.693),cross=bankCross(id,k,u);
    stone(p,at(cross[4],cross[5],r(.23,.91)),r(.029,.067),r,true);
  }
}
function shoreMarks(p,id,k,r){
  const w=waters[id],nm=id===5?7:4;
  for(let i=0;i<nm;i++){
    const x=(natural(id)?.019:.071)+i*(id===5?.019:.037),u=r(.038,.17);
    for(let j=0;j<15;j++){
      const a=j*.053+u,b=a+.054;
      if(b>.986||(j+i*2)%6===0||r()<.16)continue;
      const l=x+.011*Math.sin(a*13+i),v=x+.011*Math.sin(b*13+i),y=w.h+.003+i*.0003,d=.009+.007*r();
      p.quad(line(k,a,l,y),line(k,b,v,y),line(k,b,v+d,y),line(k,a,l+d,y),i%2?w.ink:color(w.ink,.68),'wake');
    }
  }
  if(id===6)for(let i=0;i<18;i++){
    const u=clamp((i%2?.225:.715)+r(-.14,.14),.095,.9);
    oldLeaf(p,line(k,u,r(.04,.205),w.h+.009+i*.0003),r,r(-2.49,1.31),r(.65,1.2));
  }
}
function shore(root,id,k,r){
  const w=waters[id];
  layer(root,'bank',p=>bankSolid(p,id,k));
  if(!natural(id))layer(root,'lining',p=>masonry(p,id,k,r));
  else layer(root,'scatter',p=>organic(p,id,k,r));
  layer(root,'surface',p=>bankWater(p,id,k));
  layer(root,'wet',p=>shoreMarks(p,id,k,r));
  const borders=[null,'DOWO','OWWO','DOOD','DOWO'][k];
  for(let i=0;i<4;i++){
    const n=[N,E,S,W][i],kind=borders[i];
    port(root,'NESW'[i],plusY(scale(n,.5),kind==='D'?0:w.h),n,{edge:kind,step:1});
  }
  for(const u of [0,1]){
    const f=section(k,u);
    port(root,u?'end':'start',line(k,u,0,w.h),scale(f.dir,u?1:-1),{across:f.n,profile:bankCross(id,k,u)});
  }
  if(id===5)port(root,'pier',line(k,.5,.214,w.h),section(k,.5).n,{width:.22,foot:bed});
  if(id===13)port(root,'saddle',[0,bottom,0],[0,-1,0],{span:1});
}
function clearBed(p,w){
  const pts=[[-.5,bed,-.5],[-.5,bed,.5],[.5,bed,.5],[.5,bed,-.5]];
  bedFace(p,pts,w);
  for(let i=0;i<4;i++)tank(p,[pts[i],pts[(i+1)%4]],w.wall,w.base);
  const bottomFace=pts.map(([x,,z])=>[x,bottom,z]).reverse();
  p.face(w.bed,bottomFace,'#595461',bottomFace.map(q=>bedUV(q,w.bed)));
}
function squareWater(p,w){
  waterFace(p,[[-.5,w.h,-.5],[-.5,w.h,.5],[.5,w.h,.5],[.5,w.h,-.5]],w);
}
function springBed(p,r,center,y){
  const o=plusY(center,y);
  for(let i=0;i<26;i++){
    const a=i*TAU/26,b=(i+1)*TAU/26;
    const q=(v,k)=>add(o,radial(v,k*(1+.086*Math.sin(v*7)),.012*k));
    const pts=[q(a,.067),q(a,.308),q(b,.308),q(b,.067)];
    p.face('sand',pts,['#73645e','#ffe6b6','#ffe6b6','#73645e'],pts.map(flat));
    p.tri(o,q(a,.067),q(b,.067),'#484051','shingle');
    if(i%3===0||i%7===0)stone(p,q(a,.274),r(.026,.046),r,true);
  }
}
function circleWakes(root,w,o,r,count=3){
  for(let i=0;i<count;i++){
    const tag={pulse:'spring',phase:i/count};
    const g=layer(root,'pulse'+i,p=>{
      for(let j=0;j<3;j++){
        const a=j*2.094+r(0,.37);
        arc(p,[0,0,0],.296,a,r(.98,1.89),r(.009,.022),j%2?w.ink:'#d5f0e9','wake',.91,11,i);
      }
    },tag);
    g.position.set(...plusY(o,w.h+.006+i*.0004));
  }
}
// 水片本体四边齐平，细纹、扰动、回流均收在内部。贴岸与角涡单独取名，便于复用到岸片。
function slick(p,w,x,z,r,rad=.3){
  for(let i=0;i<4;i++)arc(p,[x,w.h+.005+i*.0003,z],rad*(.36+i*.18),i*.7,2.13,.048,
    ['#c7907b','#a796cd','#7cabc5','#ccb68a'][i],'film',.68,19);
}
function threads(p,w,k,r){
  const n=k===3?17:8;
  for(let i=0;i<n;i++){
    const x=k===3?r(-.205,.205):r(-.413,.413),z=r(-.42,.25),l=r(.072,.235),t=r(.006,.015);
    const q=(a,s)=>[x+Math.sin((z+a*l)*9+4*x)*.042+s*t*(.12+.88*Math.sin(a*pi)),w.h+.0022+i*.00011,z+a*l];
    for(let j=0;j<5;j++){
      const a=j/5,b=(j+1)/5;
      p.quad(q(a,0),q(b,0),q(b,1),q(a,1),i%3?w.ink:w.low,'wake');
    }
    if(i%4===0){
      const a=q(.92,.5);
      p.tri(add(a,[.005,.00021,0]),add(a,[-.011,.00021,.008]),add(a,[0,.00021,.038]),w.ink,'wake');
    }
  }
}
function eddy(p,w,o,r){
  for(let i=0;i<16;i++){
    const a=i*.528,rad=.04+.013*i;
    arc(p,[o[0],w.h+.006+i*.00017,o[2]],rad,a,r(1.36,2.83),r(.009,.022),i%3?w.ink:w.low,'wake',.83,12,i);
  }
}
function pool(root,id,k,r){
  const w=waters[id],spring=[-.022,0,.01];
  layer(root,'bed',p=>clearBed(p,w));
  layer(root,'surface',p=>squareWater(p,w));
  if(id===1||id===6){
    layer(root,'scatter',p=>{
      if(k===3&&id===1)springBed(p,r,spring,bed+.004);
      for(let i=0;i<(id===1&&k===1?9:17);i++){
        const x=r(-.43,.43),z=r(-.43,.43);
        if(id===1&&k===3&&Math.hypot(x,z)<.286)continue;
        stone(p,[x,bed+.017,z],r(.014,.062),r,id===1);
      }
      if(id===6)for(let i=0;i<(k===1?6:14);i++){
        const x=r(-.43,.33),z=k===2?r(-.437,-.26):k===4?-.14+.16*Math.sin(8*x)+r(-.09,.09):.12*Math.sin(8*x)+r(-.137,.115);
        oldLeaf(p,[x,w.h+.012+i*.00031,z],r,r(-.64,1.5),r(.87,1.35));
      }
    });
  }
  if(id===13)layer(root,'battens',p=>{
    for(let i=-1;i<=1;i++)block(p,[i*.25,bed+.001,0],[1,.007,.012],'#7a5544','timber',S);
  });
  if(id===1&&k===3)circleWakes(root,w,spring,r);
  if(id===14){
    layer(root,'inlet',p=>{
      const o=[-.197,w.h+.001,-.211];
      for(let i=0;i<5;i++)arc(p,plusY(o,.001+i*.00056),.049+i*.046,i*.56,4.68,.014,'#d2e4eb','wake',.78,20);
    });
    layer(root,'film',p=>slick(p,w,.122,.14,r));
  }
  if(k===4)layer(root,'eddy',p=>eddy(p,w,[-.176,0,-.173],r));
  else if(k===2)layer(root,'fringe',p=>{
    for(let i=0;i<(id===5?11:7);i++){
      const z=-.476+i*(id===5?.015:.025);
      for(let j=0;j<4;j++){
        const x=r(-.48,.297),l=r(.052,.151),t=r(.004,.012);
        const f=(u,v)=>[u,w.h+.003+i*.00026,z+.054*u*u+.01*Math.sin(14*u+i)+v];
        p.quad(f(x,0),f(x+l*.54,t),f(x+l,0),f(x+l*.54,-t),i%3?w.ink:w.low,'wake');
      }
    }
  });
  else layer(root,'current',p=>threads(p,w,k,r));
  if(k===4||k===2)layer(root,'drift',p=>threads(p,w,1,r));
  for(const [i,n] of [N,E,S,W].entries())port(root,'NESW'[i],plusY(scale(n,.5),w.h),n,{edge:'W',step:1});
}

// 落差的可交换组件。收束口（z=-1）、水舌与湿壁（z=0）、冲刷窝（z=1,y=-.72）。
const throat=.305,mouth=.354;
function conduit(p,id,high,r){
  const w=waters[id],a=high?.5:mouth,b=high?throat:.5;
  const floorZ=high?bed:bed-.092;
  const width=t=>high?lerp(a,b,t*t*(3-2*t)):lerp(a,b,Math.sin(pi*t/2));
  const atSide=(s,t)=>[s*width(t),w.h,t-.5];
  for(let i=0;i<8;i++){
    const l=i/8,u=(i+1)/8;
    const mid=[atSide(-1,l),atSide(-1,u),atSide(1,u),atSide(1,l)];
    waterFace(p,mid,w);
    const base=mid.map(([x,,z])=>[x,high?bed:bed-.092*Math.sin((z+.5)*pi),z]);
    bedFace(p,base,w);
    if(i===0)tank(p,[base[0],base[3]],w.wall,w.base);
    if(i===7)tank(p,[base[1],base[2]],w.wall,w.base);
    for(const sign of [-1,1]){
      const edge=(s,y)=>[sign*width(s),y,s-.5],out=(s,y)=>[sign*.5,y,s-.5];
      const t=high?-.009:-.062;
      let pts=[edge(l,t),edge(u,t),out(u,t),out(l,t)];
      drawFace(p,pts,'#eedfca',w.top,pts.map(q=>bedUV(q,w.top)));
      pts=[edge(l,t),edge(l,bottom),edge(u,bottom),edge(u,t)];
      drawFace(p,pts,['#d7c5b8','#534858','#534858','#d7c5b8'],w.wall,rect(l*.5,0,u*.5,.72));
      tank(p,[out(l,t),out(u,t)],w.wall,'#baaca2');
      if(i===0&&!high)tank(p,[out(0,t),edge(0,t)],w.wall,'#a39597');
      if(i===7&&high)tank(p,[out(1,t),edge(1,t)],w.wall,'#a39597');
    }
  }
  const foot=[[-.5,bottom,-.5],[-.5,bottom,.5],[.5,bottom,.5],[.5,bottom,-.5]].reverse();
  p.face(w.wall,foot,'#696075',foot.map(flat));
}
function collar(p,id,high,r){
  const w=waters[id];
  for(const d of [-1,1]){
    if(natural(id)){
      for(let j=0;j<6;j++){
        const z=high?.411-j*.11:-.416+j*.079,t=1-j/7;
        const q=[d*(.5-t*.099),-.117+j*-.011,z];
        const radius=.086*t;
        stone(p,q,radius,r,id===1&&j===2);
        if(j<3){
          const a=[d*(.453-.018*j),high?-.025:-.069,z];
          clod(p,a,[.044,.037,.066],id===1?'#829150':'#767144',r);
        }
      }
      if(!high){
        const a=[d*.377,-.432,-.13];
        for(let j=0;j<9;j++)stone(p,add(a,[-d*r(.017,.146),0,r(-.23,.31)]),r(.031,.082),r,true);
      }
    }else{
      const c=high?.414:-.434,q=[d*(high?.399:.428),high?-.021:-.073,c];
      block(p,q,[high?.185:.131,.081,.131],'#f6e8d2',w.wall,E,.011);
      if(id===13||id===14){
        block(p,plusY(q,.044),[.032,.014,.14],'#e2d5c3',id===13?'iron':'copper',E,.003);
        stud(p,plusY(q,.052),up,.012);
      }
    }
  }
  if(id===13&&high)block(p,[0,w.h-.055,.457],[.77,.072,.082],'#a7805d','timber',E,.005);
  if(id===5&&high)block(p,[0,w.h-.062,.443],[.61,.082,.108],'#b6b2ae','rock',E,.009);
  if(id===14&&high){
    const a=[-.322,w.h+.013,.228];
    rail(p,[a,offset(a,E,.161)],[.075,.074],'#ecd2b7','iron',10,{u:.23,cap:false});
    const tip=offset(a,E,.157);
    rail(p,[offset(tip,W,.031),tip],[.087,.087],'#aa9581','copper',12,{u:.26,cap:false});
    rail(p,[offset(tip,W,.004),tip],[.063,.067],'#3e384c','iron',10,{u:.07});
  }
}
function splashIn(p,id,high,r){
  const w=waters[id];
  if(high){
    for(let j=0;j<13;j++){
      const x=r(-.32,.32),a=r(-.45,.19),b=r(.24,.498);
      const q=(s,d)=>[x*(1-.38*(s+.5))+d,w.h+.002+j*.00018,s];
      const z=(a+b)/2;
      p.quad(q(a,0),q(z,.008),q(b,0),q(z,-.006),j%4?w.ink:'#e1e8dc','wake');
    }
    if(id===14)for(let j=0;j<5;j++)arc(p,[-.142,w.h+.007+j*.00033,.24],.043+j*.043,.22,2.9,.017,'#d2e7ed','wake',.79,12);
  }else{
    for(let i=0;i<7;i++)arc(p,[0,w.h+.002+i*.00034,-.255],.15+i*.041,-1.1,2.3,.016,i%2?w.ink:w.low,'wake',1.26,19);
  }
}
function curtainPath(id,u,x){
  const w=waters[id],t=clamp((u-.065)/.91);
  // 抛物线顶端切平，落入下池前摊开。木槽分水舌只在中段打开气隙。
  const v=lerp(throat,mouth,t)*(1-.143*Math.sin(t*pi));
  const split=id===13?Math.sign(x)*.073*Math.sin(t*pi)**2*(1-Math.abs(x)):0;
  const fall=.5-.5*Math.cos(pi*t**1.54);
  return [x*v+split,w.h-drop*fall+.011*Math.sin(17*x+7*t)*Math.sin(t*pi),
    -.5+u+.096*Math.sin(t*pi)*(1+.58*Math.cos(x*13+t*8))];
}
function waterfall(p,id,r){
  const w=waters[id];
  for(const side of [-1,1])for(let j=0;j<7;j++){
    const x=side*(j||.00000001)/7,y=side*(j+1)/7;
    for(let i=0;i<16;i++){
      const t=i/16,u=(i+1)/16;
      const ps=[curtainPath(id,t,x),curtainPath(id,u,x),curtainPath(id,u,y),curtainPath(id,t,y)];
      const light=.87+.15*Math.sin(i*.41)+.16*Math.cos(j*.79);
      p.face('veil',ps,color(w.water,light),rect(.5+x*throat,t,.5+y*throat,u));
    }
  }
}
function fallsSpume(p,id,r){
  const w=waters[id];
  for(let j=0;j<37;j++){
    const s=j%2===0?-1:1,x=r(.02,.93),a=r(.018,.88),b=clamp(a+r(.07,.51),0,.996);
    const v=r(.009,.054),delta=.005+r()*.007;
    for(let k=0;k<7;k++){
      const point=(t,z)=>{
        const y=lerp(a,b,t),edge=(.18+.82*Math.sin(t*pi))*v;
        return add(curtainPath(id,y,s*(x+z*edge)),[0,delta,delta]);
      };
      const q=k/7,l=(k+1)/7;
      p.quad(point(q,0),point(l,0),point(l,1),point(q,1),j%3===0?'#e6f8f4':w.ink,j%3===0?'froth':'wake',
        rect(0,q*.45,.042,l*.45));
    }
  }
  for(let i=0;i<16;i++){
    const t=r(.31,.95),x=r(-.289,.289);
    const q=add(curtainPath(id,t,x<0?-.74:.74),[x*.21,.002,r(.022,.082)]);
    const s=r(.005,.014);
    p.tri(q,add(q,[s,.027,0]),add(q,[-s*.5,.072,-.009]),w.ink,'froth');
  }
}
function froth(p,id,r){
  const w=waters[id];
  for(let i=0;i<27;i++){
    const x=r(-.285,.285),z=r(-.433,-.19),a=r(.024,.096),q=[x,r(.009,.022),z];
    arc(p,q,a,r(-2,-.5),r(1.4,4.2),r(.008,.032),i%3?w.ink:'#f3f7e7','froth',r(.42,.91),9,i);
    if(i%3===0){
      const b=add(q,[0,r(.044,.132),.033]),n=offset(b,E,.021);
      p.quad(add(q,[-.058,0,0]),b,n,add(q,[.041,0,.025]),'#e4f0e8','froth');
      capsule(p,plusY(b,.021),.011,'#cedee6',r,{mat:'froth',n:4});
    }
  }
  for(let j=0;j<9;j++){
    const s=j%2===0?1:-1;
    arc(p,[.184*s,.006+j*.00042,-.023],.084+j*.012,.65*j,2.78,.014,w.ink,'wake',1.14);
  }
}
function buttress(p,id,r,side){
  const w=waters[id],s=side==='east'?1:-1;
  const x=s*.413,shade=id===6?'#ac9a87':'#d3ced7';
  const qs=[[0,-.009],[.19,-.009],[.47,-.22],[.69,-.58],[1,-.773]];
  if(id===1||id===6||id===5){
    for(let j=1;j<qs.length;j++){
      const [z,a]=qs[j-1],[z2,b]=qs[j],h=bottom-drop;
      const pts=(x,y,y2)=>[[x,y,z-.5],[x,y2,z2-.5]];
      const u=pts(s*.5,a,b),v=pts(s*(id===5?.321:.332),a,b);
      p.face(w.top,[u[0],u[1],v[1],v[0]],shade,rect(.03,z,.2,z2));
      for(const edge of [u,v]){
        const f=edge.map(([x,y,z])=>[x,h,z]);
        p.face(w.wall,[edge[0],edge[1],f[1],f[0]],[shade,shade,'#665962','#665962'],[[z*.5,-a],[z2*.5,-b],[z2*.5,-h],[z*.5,-h]]);
        if(edge===u)p.face(w.wall,[f[0],f[1],[v[1][0],h,f[1][2]],[v[0][0],h,f[0][2]]],'#6f6263');
      }
      if(j===1||j===qs.length-1){
        const k=j===1?0:1;
        p.face(w.wall,[u[k],v[k],[v[k][0],h,v[k][2]],[u[k][0],h,u[k][2]]],shade,rect(0,0,.19,.69));
      }
    }
    for(let i=0;i<4;i++){
      const z=-.375+i*.25,y=[-.034,-.165,-.467,-.721][i];
      if(id===5){
        for(let j=0;j<3;j++)block(p,[s*.41,y-j*.195,z],[.24,.19,.183],color(shade,1.09-.22*j),'rock',S,.009);
      }else{
        for(let j=0;j<4;j++){
          const pt=[s*r(.354,.432),y-j*.135,z+r(-.047,.04)];
          clod(p,pt,[.094,r(.084,.145),r(.097,.154)],j===0?shade:color(shade,.74-j*.085),r,{mat:'rock'});
        }
        if(i===0||i===2)clod(p,[x,y+.076,z],[.075,.05,.094],id===1?'#748344':'#756a40',r);
      }
    }
  }else{
    const m=w.wall;
    for(let j=0;j<3;j++){
      const ceil=-.029-j*.252,z=-.437+j*.438;
      block(p,[x,(ceil-1.44)/2,z],[.104,1.44+ceil,.097],shade,m,E,.007);
      block(p,[x,-1.413,z],[.134,.054,.121],'#ded8cd','iron',E,.005);
      if(j<2){
        const o=[x,-1.31,z],t=[x,-.604-.339*j,z+.434];
        rail(p,[o,t],.032,'#b19e88',m,4,{phase:Math.PI/4,u:.16,v:.77});
      }
    }
    for(let i=0;i<4;i++){
      const [a,y]=qs[i],[b,y2]=qs[i+1],pt=[x,y-.063,a-.5],end=[x,y2-.063,b-.5];
      for(let j=0;j<4;j++){
        const t=j*.137,q=plusY(pt,-t),f=plusY(end,-t);
        // 叠板贴住变坡处，并以金属压缝。
        const panel=(dx,dy)=>[add(q,[dx,dy,0]),add(f,[dx,dy,0])];
        const edges=[panel(-.076,.066),panel(.076,.066),panel(.076,-.066),panel(-.076,-.066)];
        const c=color(shade,1.3-.21*j);
        for(let a=0;a<4;a++){
          const e=edges[a],d=edges[(a+1)%4];
          p.face(m,[e[0],d[0],d[1],e[1]],c,rect(.03,.2,.03+Math.hypot(...sub(q,f))*.5,.34));
        }
        for(let a=0;a<2;a++)p.face(id===13?'end':'iron',edges.map(e=>e[a]),c,rect(.3,.3,.46,.46));
      }
      if(i===3)continue;
      const o=[x,y2-.266,b-.5];
      block(p,o,[.166,.544,.049],'#ae9b8d','iron',E,.005);
      for(const d of [-1,1])for(const y of [-.16,.17])stud(p,add(o,[d*.085,y,0]),[d,0,0],.013);
    }
  }
}
function footing(p,id,r){
  const w=waters[id],H=bottom-drop;
  if(natural(id)){
    block(p,[0,bottom-drop/2,0],[1,drop,1],'#948a92',w.wall);
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const q=[side*.501,bottom-.151-j*.118,r(-.081,.081)];
        const d=side*.004,sz=r(.181,.336),col=pick(r,['#5b4540','#3d3038','#4c3734']);
        p.quad(add(q,[0,.011,-sz]),add(q,[d,0,-.095]),add(q,[d,-.019,.092]),add(q,[0,.013,sz]),col);
      }
    }
  }else if(id===5){
    block(p,[0,bottom-drop/2,0],[.992,.72,.997],'#77727a','rock');
    for(let j=0;j<4;j++)for(const s of [-1,1]){
      const n=j%2?3:2;
      for(let k=0;k<n;k++){
        const q=[s*.468,bottom-.09-.18*j,(k+.5)/n-.5];
        block(p,q,[1/n-.005,.176,.064],j%2?'#96918f':'#978d89','rock',S,.007);
      }
    }
  }else{
    const m=w.wall;
    for(const z of [-.388,.379]){
      block(p,[0,bottom-.054,z],[.984,.107,.142],'#ead4bc',m,E,.005);
      for(const d of [-1,1]){
        const x=d*.395;
        block(p,[x,-1.133,z],[.138,.614,.13],'#d3c4b7',m,E,.006);
        block(p,[x,H+.029,z],[.177,.058,.176],'#bdad9b','iron',E,.004);
        block(p,[x,-.874,z],[.153,.047,.142],'#aba5a6','iron',E,.004);
        stud(p,[d*.474,-.874,z],[d,0,0],.014);
      }
    }
    for(let s of [-1,1]){
      const x=s*.437,o=[x,-1.31,-.381],b=[x,-.872,.392];
      rail(p,[o,b],.052,'#c3b69f',m,4,{phase:Math.PI/4,u:.21,v:.74});
      if(id===14)rail(p,[[x,-.872,-.381],[x,-1.31,.392]],.035,'#b7a689',m,4,{phase:Math.PI/4,u:.17,v:.73});
      for(const q of [o,b])stud(p,offset(q,[s,0,0],.039),[s,0,0],.016);
    }
  }
}
function fall(root,id,k,r,side){
  const w=waters[id],H=w.h;
  if(k===1||k===3){
    const high=k===1,a=high?1:2*mouth,b=high?2*throat:1;
    // 把通水片独立于结构取出，灯影和关水由调用端决定。
    layer(root,'channel',p=>conduit(p,id,high,r));
    const g=root.getObjectByName('channel'),water=g.children.find(m=>m.material.name==='water');
    if(water)group('surface',root).add(water);
    layer(root,'socket',p=>collar(p,id,high,r));
    layer(root,'inlet',p=>splashIn(p,id,high,r));
    if(id===14)layer(root,'film',p=>slick(p,w,.054,high?-.113:.073,r,.243));
    port(root,'in',[0,H,-.5],N,{width:a});port(root,'out',[0,H,.5],S,{width:b});
    if(high){
      layer(root,'footing',p=>footing(p,id,r));
      port(root,'foundation',[0,-1.44,0],[0,-1,0],{width:1,depth:1});
    }else port(root,'spume',[0,H,0],up);
  }else if(k===2){
    layer(root,'surface',p=>waterfall(p,id,r));
    layer(root,'streak',p=>fallsSpume(p,id,r));
    port(root,'in',[0,H,-.5],N,{width:2*throat});port(root,'out',[0,H-drop,.5],S,{width:2*mouth});
    for(const d of [-1,1])port(root,d<0?'west':'east',[d*.413,0,0],[d,0,0]);
  }else if(k===4){
    layer(root,'foam',p=>froth(p,id,r));
    port(root,'spume',[0,0,0],[0,-1,0]);
  }else{
    layer(root,'wall',p=>buttress(p,id,r,side));
    const s=side==='east'?1:-1;
    port(root,'mount',[s*.413,0,0],[-s,0,0]);
    port(root,'in',[s*.413,H,-.5],N);port(root,'out',[s*.413,H-drop,.5],S);
  }
}
export function buildWater(id,letter,k,opt){
  const root=group('watercourse'),w=waters[id],r=rand(165113*id+771*k+973*opt.variant);
  root.userData={surface:letter==='C'&&k===4?0:w.h,flow:[0,0,1],shore:letter==='A',step:1};
  if(letter==='A')shore(root,id,k,r);
  if(letter==='B')pool(root,id,k,r);
  if(letter==='C')fall(root,id,k,r,opt.side);
  cuts(root,id,letter,k,opt.cuts);
  return root;
}

// 仅在地块裸露的截面补水体厚度。铺内部边时不生成透明隔断。
function cuts(root,id,letter,k,mask){
  if(!mask||letter==='C'&&![1,3].includes(k))return;
  const w=waters[id],h=w.h;
  const edge=([x,y,z])=>Math.abs(z+.5)<1e-6?'N':Math.abs(x-.5)<1e-6?'E':Math.abs(z-.5)<1e-6?'S':'W';
  layer(root,'section',p=>{
    const span=(a,b)=>{
      const d=Math.hypot(...sub(b,a));
      if(!mask.includes(edge(at(a,b,.5)))||d<1e-6)return;
      const ps=[[a[0],h,a[2]],a,b,[b[0],h,b[2]]];
      const colors=ps.map(q=>color(w.low,.81).lerp(color(w.water),clamp((q[1]-bed)/(h-bed))));
      drawFace(p,ps,colors,'cutwater',[[0,0],[0,h-a[1]],[d,h-b[1]],[d,0]]);
    };
    if(letter==='A'){
      for(const u of [0,1]){
        const row=bankCross(id,k,u);for(let j=3;j<7;j++)span(row[j],row[j+1]);
      }
      const n=k===1?6:16;
      for(let i=0;i<n;i++)span(bankCross(id,k,i/n)[7],bankCross(id,k,(i+1)/n)[7]);
    }else if(letter==='B'){
      const pts=[[-.5,bed,-.5],[.5,bed,-.5],[.5,bed,.5],[-.5,bed,.5]];
      pts.forEach((pt,i)=>span(pt,pts[(i+1)%4]));
    }else{
      const a=k===1?.5:mouth,b=k===1?throat:.5;
      span([-a,bed,-.5],[a,bed,-.5]);span([b,bed,.5],[-b,bed,.5]);
    }
  });
}
