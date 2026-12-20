// 接 B5753 v2 的八点岸肩、退岸浅滩和六件跌水组合。水量与通行权取决于现场。
import {material,register} from './paints.mjs';
import {family} from '../geo/strata.mjs';
import {hollow,stone as shard,slab,crystal,cord} from '../geo/forms.mjs';
import {rand,range,TAU,clamp,lerp} from '../geo/pixel.mjs';
import {add,sub,scale,unit,offset,at,radial,up,color,pick,group,port,layer,rail,clod,block,
  arc,capsule,plusY} from './builder.mjs';
function stream(id,name,geo,h,water,ink,low,base,opacity,pace){
  const prefix='geo.'+geo+'.',surface='water.'+id;
  register(surface,null,{source:'water',data:'rills',bump:pace*.013,alpha:opacity,env:.87,order:1});
  return {id,name,geo,h,water,ink,low,base,surface,pace,top:prefix+'tile',wall:prefix+'bank',bed:prefix+'tile'};
}
export const waters={
  2:stream(2,'砾石溪流','06',-.145,'#4fb8c9','#d8f8f3','#2c5f72','#b5c8cc',.49,1.3),
  3:stream(3,'白石浅池','04',-.122,'#78c6c9','#f3efe1','#518c97','#dfd5c4',.43,.73),
  4:stream(4,'矿山排水渠','02',-.198,'#8c919a','#ffe3b8','#624345','#c29b85',.66,1.59),
  7:stream(7,'洞窟暗河','17',-.216,'#354c78','#809ac5','#171832','#8985aa',.73,.83),
  8:stream(8,'红泥浑流','01',-.153,'#b96543','#f5bf85','#6c3532','#b7785e',.78,1.21),
  9:stream(9,'浓盐卤水','05',-.147,'#806e92','#eee3df','#5d405a','#c5b8c3',.7,.69),
  11:stream(11,'礁岸潮水','19',-.18,'#498aa6','#bddfd9','#264363','#8c9b9a',.54,1.36),
  12:stream(12,'热泉支流','28',-.137,'#788f9a','#98b4b4','#56606b','#b1937f',.67,.58)
};
export function waterMaterial(id){return material(waters[id].surface)}
const {sin,cos}=Math;
export const drop=.72, bottom=-.72, bed=-.455;
const N=[0,0,-1],E=[1,0,0],S=[0,0,1],W=[-1,0,0],pi=Math.PI;
const natural=id=>![4,7,9].includes(id);
const rect=(a,b,c,d)=>[[a,b],[a,d],[c,d],[c,b]];
const flat=q=>[q[0]+.5,q[2]+.5];
const bedUV=(q,m)=>m==='timber'?[(q[2]+.5)/2,q[0]+.5]:m==='rock'?flat(q).map(x=>x*.5):flat(q);
function drawFace(p,ps,colors,m,uv){
  const ids=[0,1,2,3].filter((i)=>i===0||Math.hypot(...sub(ps[i],ps[i-1]))>1e-7);
  if(Math.hypot(...sub(ps[ids.at(-1)],ps[0]))<1e-7)ids.pop();
  if(ids.length>2)p.face(m,ids.map(i=>ps[i]),Array.isArray(colors)?ids.map(i=>colors[i]):colors,ids.map(i=>uv[i]));
}
function waterFace(p,ps,w){
  drawFace(p,ps,w.water,w.surface,ps.map(flat));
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
        const m=j<1?w.top:j===1&&natural(id)?w.top:j<5?w.wall:w.bed;
        const uv=j===0||j===1&&natural(id)||j>4?ps.map(q=>bedUV(q,m)):
          ps.map((q,v)=>[(u-Number(v<2)/count)*(m.includes('bank')?.5:1),1+q[1]]);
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

// 按真实岸段截面放置附着件，观测过渡时可单独移除。
function spall(p,r,id,o,s=.04,wet=false){
 const w=waters[id],f=family(w.geo),a=f.rock;
 const c=pick(r,[a[3],a[4],a[5],a[6]]),t=wet?'fruit':'chalk';
 if(id===9||id===7){
   shard(p,r,plusY(o,-s*.53),s,s*(id===9?.78:1.71),s*.81,c,{mat:t,n:id===9?4:6,profile:crystal,slope:[.17,.07],cap:a[7],rough:.07});
 }else clod(p,o,[s,s*r(id===3?.22:.42,id===3?.44:.86),s*r(.56,.99)],c,r,{n:7,mat:t,rough:id===2?.071:.148});
}
function contour(p,id,k,r){
 const w=waters[id],h=w.h,a=family(w.geo).rock;
 // 自流渠铆板钉在凿面上，氧化带集中在常水位上下。
 if(id===4){
   for(let i=0;i<4;i++){
     const start=i*.25+.004,end=start+.242;
     course(p,k,start,end,-.131,.013,.001,h-.094,'iron','#ddd4c5',.01);
     course(p,k,start,end,.006,.025,h+.029,h-.056,'chalk',i%2?'#995032':'#854734',.003);
     for(const u of [start+.027,end-.027]){
       stud(p,line(k,u,-.042,.002),up,.016);
       stud(p,line(k,u,.017,h+.071),section(k,u).n,.014);
       rail(p,[line(k,u,.018,h+.055),line(k,u+.008,.022,h-.017)],[.013,.004],'#ae6138','chalk',4);
     }
   }
   return;
 }
 if(id===9){
   for(let i=0;i<6;i++)course(p,k,i/6+.003,(i+1)/6-.003,-.177,-.044,.036,-.067,w.wall,'#eee1ce');
   for(let j=0;j<24;j++){
     const u=r(.048,.953);spall(p,r,id,line(k,u,.005,h+r(-.013,.018)),r(.021,.059));
   }
 }
 if(id===3||id===12){
   for(let j=0;j<(id===3?3:6);j++){
     const dx=.01+j*(id===3?.034:.012),base=h+(id===3?.062:.053)-j*(id===3?.028:.013);
     const linePts=range(23,i=>line(k,.016+.968*i/22,dx+.007*sin(i*1.4),base+.006*cos(i*.75)));
     const col=id===3?['#e6d9ae','#f5e8ce','#ecdcb9'][j]:['#98614a','#bb774f','#d5ac7e','#d2c9a5','#cbdbcd','#729b98'][j];
     rail(p,linePts,id===3?.033:.012,col,'chalk',6);
   }
 }
 if(id===8)for(let j=0;j<3;j++){
   const linePts=range(16,i=>line(k,.031+.944*i/15,-.117+j*.043,-.008-.012*j+.006*cos(i*.71)));
   rail(p,linePts,[...linePts].map((_,i)=>.019+.011*sin(i*1.24)),'#bb6846','chalk',6);
 }
 if(id===7)for(let j=0;j<7;j++){
   const u=(j+.5)/7;
   course(p,k,u-.065,u+.065,-.166,.014,r(-.014,.117),h-.155,w.wall,'#9086a0',.009);
   if(j%2===0)rail(p,[line(k,u,.014,-.017),line(k,u,.023,-.128),line(k,u+.022,.026,h-.037)],[.03,.021,.007],'#b4abc0','chalk',6);
 }
 if(id===11){
   for(let j=0;j<6;j++){
     const u=.088+.163*j;
     const o=line(k,u,-.029,h+.058),s=r(.067,.096);
     shard(p,r,plusY(o,-.131),s,.157,s,a[5],{mat:'chalk',profile:slab,n:8,cap:a[6]});
     hollow(p,r,plusY(o,.022),up,E,s*.52,.84,.019,[a[4],a[6],'#e8dcb7',a[2],a[0]],7);
     for(let n=0;n<4;n++)capsule(p,add(o,radial(n*1.42,s*.66,.023)),.016,'#e3d9b8',r);
   }
 }
 const count=id===2?22:id===7?6:13;
 for(let j=0;j<count;j++){
   const u=r(.098,.908),row=bankCross(id,k,u);
   const i=id===2?j%6:1+j%5;
   const o=at(row[i],row[i+1],r(.11,.88));
   spall(p,r,id,o,r(.024,id===2?.078:.046),i>2);
 }
}
function shoreMarks(p,id,k,r){
 const w=waters[id],h=w.h;
 for(let i=0;i<4;i++){
   const x=(id===3?.11:id===11?.096:.036)+.035*i;
   for(let j=0;j<15;j++){
     const a=.047+j*.061,b=a+.059;
     if((j+2*i)%6===0||r()<.16)continue;
     const l=x+.011*sin(a*13+i),v=x+.011*sin(b*13+i),y=h+.004+i*.0007,d=.008+.009*r();
     p.quad(line(k,a,l,y),line(k,b,v,y),line(k,b,v+d,y),line(k,a,l+d,y),i%2?w.ink:color(w.ink,.68),'wake');
   }
 }
 if([2,8,11].includes(id))for(let j=0;j<4;j++){
   const u=.159+j*.221;
   for(let i=0;i<5;i++)capsule(p,line(k,u+r(-.048,.047),r(.135,.227),h+.006),[.016,.006,.012],w.ink,r,{n:4,mat:'froth'});
 }
}
function shore(root,id,k,r){
  const w=waters[id];
  layer(root,'bank',p=>bankSolid(p,id,k));
  layer(root,'lining',p=>contour(p,id,k,r));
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
  port(root,'waterline',line(k,.5,0,w.h),up,{mount:'FX-08/12'});
  if(id===4)port(root,'valve',line(k,.5,-.052,.002),up,{mount:'FX-09'});
  if(id===12)port(root,'steam',line(k,.5,.207,w.h),up,{mount:'FX-09'});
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
function threads(p,w,k,r){
  const n=k===3?17:8;
  for(let i=0;i<n;i++){
    const x=k===3?r(-.205,.205):r(-.413,.413),z=r(-.42,.25),l=r(.066,.228)*(.69+.29*w.pace),t=r(.006,.015);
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
 const w=waters[id];
 layer(root,'bed',p=>clearBed(p,w));
 layer(root,'surface',p=>squareWater(p,w));
 layer(root,'scatter',p=>{
   const n=id===7?4:id===2?23:13;
   for(let i=0;i<n;i++){
     const x=r(-.394,.394),z=r(-.39,.39);
     spall(p,r,id,[x,bed+.009,z],r(.024,id===2?.084:.063),true);
   }
   if(id===3||id===12)for(let j=1;j<5;j++)arc(p,[0,bed+.004+j*.001,0],j*.088,.51+j*.45,5.79,.016,w.ink,'chalk',.74,22,j);
   if(id===4)for(let i=0;i<4;i++){
     block(p,[-.31+i*.203,bed+.016,.032],[.87,.029,.019],i%2?'#c5663d':'#7e4938','chalk',S);
   }
 });
 if(id===7)circleWakes(root,w,[-.117,0,.062],r);
 if(id===8||id===9||id===12)layer(root,'deposit',p=>{
    for(let i=0;i<11;i++){
      const x=r(-.35,.36),z=r(-.422,.171),t=r(.026,.074),l=r(.137,.277);
      const f=(u,v)=>[x+v+.033*sin(u*3.6+i),w.h-.039-i*.008,z+u*l];
      p.quad(f(0,0),f(.41,t),f(1,0),f(.6,-t),i%3?w.low:w.ink,'film');
    }
 });
 if(id===12)port(root,'steam',[0,w.h,0],up,{mount:'FX-09'});
  if(k===4)layer(root,'eddy',p=>eddy(p,w,[-.176,0,-.173],r));
  else if(k===2)layer(root,'fringe',p=>{
    for(let i=0;i<(id===4?11:7);i++){
      const z=-.476+i*(id===4?.015:.025);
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
   const z=high?.414:-.418,x=d*(high?.402:.428),y=high?-.009:-.062;
   if(id===4||id===9){
     block(p,[x,y+.024,z],[high?.182:.144,.086,.15],'#ebe3d6',id===4?'iron':w.wall,E,.009);
     if(id===4)for(const s of [-1,1])stud(p,[x+d*.034,y+.072,z+s*.047],up,.014);
   }
   for(let j=0;j<6;j++){
     const q=[d*(.399+.014*j),y+.005,z+(high?-1:1)*j*.064];
     spall(p,r,id,q,(.078-.012*j)*(id===4?.51:1));
   }
   if(!high)for(let j=0;j<6;j++)spall(p,r,id,[d*r(.19,.358),bed-.046,r(-.21,.21)],r(.046,.088),true);
 }
 if(id===9&&high)block(p,[0,w.h-.047,.435],[.63,.09,.1],'#eac8ae',w.wall,E,.007);
 if(id===11&&high)for(const d of [-1,1])spall(p,r,id,[d*.282,w.h-.038,.393],.081);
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
    if(id===4)for(let j=0;j<5;j++)arc(p,[-.142,w.h+.007+j*.00033,.24],.043+j*.043,.22,2.9,.017,'#d2e7ed','wake',.79,12);
  }else{
    for(let i=0;i<7;i++)arc(p,[0,w.h+.002+i*.00034,-.255],.15+i*.041,-1.1,2.3,.016,i%2?w.ink:w.low,'wake',1.26,19);
  }
}
function curtainPath(id,u,x){
  const w=waters[id],t=clamp((u-.065)/.91);
  // 抛物线顶端切平，落入下池前摊开。礁下分水舌只在中段打开气隙。
  const v=lerp(throat,mouth,t)*(1-.143*Math.sin(t*pi));
  const split=id===11?Math.sign(x)*.073*Math.sin(t*pi)**2*(1-Math.abs(x)):0;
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
  for(let j=0;j<(id===12?13:31);j++){
    const s=j%2===0?-1:1,x=r(.02,.93),a=r(.018,.88),b=clamp(a+r(.07,.51),0,.996);
    const v=r(.009,.054),delta=.005+r()*.007;
    for(let k=0;k<7;k++){
      const point=(t,z)=>{
        const y=lerp(a,b,t),edge=(.18+.82*Math.sin(t*pi))*v;
        return add(curtainPath(id,y,s*(x+z*edge)),[0,delta,delta]);
      };
      const q=k/7,l=(k+1)/7;
      p.quad(point(q,0),point(l,0),point(l,1),point(q,1),id!==12&&j%3===0?'#e6f8f4':w.ink,j%3===0?'froth':'wake',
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
  const x=s*.413,shade='#efe6d6';
  const qs=[[0,-.009],[.19,-.009],[.47,-.22],[.69,-.58],[1,-.773]];
  {
    for(let j=1;j<qs.length;j++){
      const [z,a]=qs[j-1],[z2,b]=qs[j],h=bottom-drop;
      const pts=(x,y,y2)=>[[x,y,z-.5],[x,y2,z2-.5]];
      const u=pts(s*.5,a,b),v=pts(s*.332,a,b);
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
      if(id===4){
        const x=s*.391;
        block(p,[x,y-.112,z],[.243,.27,.134],'#e2ccba','iron',S,.012);
        for(const dz of [-.083,.083])stud(p,[x-.066*s,y-.11,z+dz],[-s,0,0],.012);
      }else{
        for(let j=0;j<3;j++)spall(p,r,id,[s*.416,y-.078-j*.142,z],r(.071,.094),true);
      }
      const a=[s*.327,y-.14,z-.088],b=[s*.327,y-.16,z+.102];
      rail(p,[a,b],[.016,.011],id===4?'#bb6b41':w.low,'fruit',5);
    }
  }
}
function footing(p,id,r){
 const w=waters[id];
 block(p,[0,bottom-drop/2,0],[1,drop,1],'#a59ba5',w.wall);
 if(id===4)for(const s of [-1,1])for(let j=0;j<4;j++){
   const x=s*.483,y=bottom-.09-.18*j;
   block(p,[x,y,0],[.992,.178,.038],'#aaa8b5','iron',S,.006);
   for(const z of [-.421,.411])stud(p,[s*.506,y,z],[s,0,0]);
 }
}
function fall(root,id,k,r,side){
  const w=waters[id],H=w.h;
  if(k===1||k===3){
    const high=k===1,a=high?1:2*mouth,b=high?2*throat:1;
    // 把通水片独立于结构取出，灯影和关水由调用端决定。
    layer(root,'channel',p=>conduit(p,id,high,r));
    const g=root.getObjectByName('channel'),water=g.children.find(m=>m.material.name===w.surface);
    if(water)group('surface',root).add(water);
    layer(root,'socket',p=>collar(p,id,high,r));
    layer(root,'inlet',p=>splashIn(p,id,high,r));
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
  root.userData={foundation:w.geo,shoreHeight:0,bed:letter==='C'&&k===4?null:bed,drop:letter==='C'&&[2,5].includes(k)?drop:0,blocks:true,collision:'water',surface:letter==='C'&&k===4?0:w.h,flow:[0,0,1],shore:letter==='A',step:1};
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

export function cascade(id,opt={}){
  if(!waters[id])throw Error('未登记的水岸系列');
  const groupRoot=group('cascade'),H=waters[id].h;
  for(const [i,y,z,side] of [[1,0,-1],[2,0,0],[3,-drop,1],[4,H-drop,1],[5,0,0,'west'],[5,0,0,'east']]){
    const key='WTR_'+String(id).padStart(2,'0')+'C_'+i;
    const o=opt.factory?opt.factory(key,{...opt,side,turn:0}):buildWater(+id,'C',i,{variant:0,...opt,side});
    o.name=key+(side?'.'+side:'');o.position.set(0,y,z);groupRoot.add(o);
  }
  groupRoot.rotation.y=-Math.PI*.5*(opt.turn??0);return groupRoot;
}
