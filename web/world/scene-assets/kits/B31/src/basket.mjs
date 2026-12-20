import {TAU,rand,range,lerp} from './pixel.mjs';
import {group,Pen,add,radial,offset,tube,clod,color,pick,anchor,at,leaf,up} from './builder.mjs';

const stakeCount=20;
const rx=y=>.267+.36*y+.026*Math.sin(y*6.82);
const rz=y=>.211+.289*y+.022*Math.sin(y*6.82);
const shell=(a,y,w=0)=>[(rx(y)+w)*Math.sin(a),y,(rz(y)+w)*Math.cos(a)];
const reed={mat:'willow',n:5,u:.16,v:2};
function weave(p,r,far) {
  const ink=['#cd924f','#d7a35e','#e1aa64','#efa952','#bf7939'];
  const step=.0362;
  // 二十条立筋。横篾越过一条立筋再穿回里侧，下一圈错一根。
  for(let i=0;i<stakeCount;i++){
    const a=i*TAU/stakeCount;
    const steps=far?2:5,path=range(steps+1,j=>[...shell(a,.016+.335*j/steps),.0125,.012]);
    tube(p,path,i%2?'#9c5e38':'#b87843',{...reed,n:far?4:5,cap:false});
  }
  for(let row=0;row<9;row++){
    const shade=pick(r,ink);
    const size=stakeCount*2;
    const point=(i,h,d)=>{
      const a=i*TAU/size,y=.039+step*row+h+.0026*Math.sin(a*5+row);
      return shell(a,y,Math.cos(i*Math.PI*.5+row*Math.PI)*.016+d);
    };
    for(let i=0;i<size;i++) {
      const j=i+1,outer=(i+row*2)%4<2?1.08:.89;
      const a=point(i,-.015,.004),b=point(j,-.015,.004),c=point(j,.014,.004),d=point(i,.014,.004);
      const e=point(i,-.015,-.004),f=point(j,-.015,-.004),g=point(j,.014,-.004),h=point(i,.014,-.004);
      const u=i*.11,v=j*.11;
      const t=row/9,k=.68+.32*t;
      const warm=color(shade,k*outer),edge=color(shade,k*1.38),inside=color(shade,.47+.38*t);
      p.quad(a,b,c,d,[color(warm,.76),color(warm,.76),warm,warm],'willow',[[u,0],[v,0],[v,.24],[u,.24]]);
      if(far)continue;
      p.quad(f,e,h,g,inside,'willow',[[v,.13],[u,.13],[u,.39],[v,.39]]);
      p.quad(d,c,g,h,edge,'willow');
      p.quad(e,f,b,a,color(warm,.56),'willow');
    }
  }
  // 内底的辐条与外底压圈是独立的收口，空篮从上方也能看见。
  const ring=range(33,i=>[.275*Math.sin(i*TAU/32),.016,.22*Math.cos(i*TAU/32),.016]);
  tube(p,ring,'#a96b38',{...reed,n:6,cap:false,phase:0,axis:up});
  for(let i=0;i<32;i++){
    const a=ring[i],b=ring[i+1];
    p.tri([0,.017,0],b,a,'#724432','willow');
    p.tri([0,.026,0],add(a,[0,.01,0]),add(b,[0,.01,0]),i%2?'#ba7741':'#995b33','willow');
  }
  for(let j=far?2:0;j<4;j+=far?2:1){
    const q=.19+.193*j;
    tube(p,range(21,i=>[.273*q*Math.sin(i*TAU/20),.027,.218*q*Math.cos(i*TAU/20),.0085]),'#d09b60',
      {...reed,cap:false,n:4});
  }
  // 外沿为两条拧绳，内侧是深色的锁边。两种边在侧面皮扣下汇合。
  if(far){
    for(const s of [-1,1]){
      tube(p,range(33,i=>[...shell(i*TAU/32,.351+.008*s+.004*Math.sin(i*TAU*13/32),.004+.006*s+.004*Math.cos(i*TAU*13/32)),.019]),
        s>0?'#eeb66f':'#b47243',{...reed,n:4,cap:false,axis:up});
    }
    return;
  }
  for(let j=0;j<2;j++){
    const path=range(121,i=>{
      const a=i*TAU/120,b=a*20+j*Math.PI;
      return [...shell(a,.351+.009*Math.sin(b),.007+.012*Math.cos(b)),.014];
    });
    tube(p,path,j?'#f6c779':'#c07b41',{...reed,n:5,cap:false,axis:up});
  }
  tube(p,range(41,i=>[...shell(i*TAU/40,.339,-.022),.012]),'#8b4b2b',{...reed,cap:false});
}

function fasten(p,s,far) {
  const x=(y,off=0)=>s*(rx(y)+off);
  const band=[[.22,.026,.038],[.246,.028,.052],[.337,.03,.05],[.374,.02,.046],
      [.381,-.006,.046],[.353,-.036,.047],[.299,-.03,.04]];
  function pos(j,t){const [y,w,z]=band[j];return [x(y,w),y,t*z];}
  for(let j=1;j<band.length;j++){
    const a=pos(j-1,-1),b=pos(j-1,1),c=pos(j,1),d=pos(j,-1);
    p.quad(a,b,c,d,j%2?'#874129':'#7c3729');
    if(far)continue;
    for(const u of [-1,1]){
      const left=pos(j-1,u),right=pos(j,u);
      p.quad(left,right,add(right,[-s*.007,-.001,0]),add(left,[-s*.007,-.001,0]),'#54282a');
      tube(p,[[...pos(j-1,u*.83),.0022],[...pos(j,u*.83),.0022]],'#e49655',{n:3,cap:false});
    }
  }
  for(const z of [-.028,.028]){
    tube(p,[[x(.267,.027),.267,z,.012],[x(.267,.035),.267,z,.010],
      [x(.267,.038),.267,z,.006]],'#efae50',{mat:'brass',n:7,base:false});
  }
  for(let i=0;i<(far?1:2);i++){
    const y=.391+i*.026;
    tube(p,range(13,j=>[.394*s+.039*Math.cos(j*TAU/12),y,.037*Math.sin(j*TAU/12),.011]),
      i?'#b75534':'#67312a',{n:5,cap:false});
  }
}
function handle(p,far) {
  // 两条沿 +X/-X 立起的柳枝。顶部柔软的皮握柄只包住横梁。
  const point=(t,side=0,w=.017)=>{
    const a=Math.PI*t;
    return [.395*Math.cos(a),.325+.498*Math.sin(a),side,w];
  };
  for(const s of [-1,1]){
    const steps=far?14:28;
    tube(p,range(steps+1,i=>point(i/steps,s*.012,.017)),s===1?'#eab562':'#af6b38',
      {...reed,n:far?5:7,axis:[0,0,1]});
    fasten(p,s,far);
  }
  if(far){
    tube(p,range(7,i=>point(.397+i*.206/6,0,.035)), '#984c2a',{n:6,axis:[0,0,1]});
    return;
  }
  const wrap=range(177,i=>{
    const t=.056+.888*i/176,a=22*TAU*i/176,q=point(t,.031*Math.cos(a),.0058);
    q[0]+=.021*Math.sin(a)*Math.cos(t*Math.PI);q[1]+=.021*Math.sin(a)*Math.sin(t*Math.PI);
    return q;
  });
  tube(p,wrap,'#f5c574',{...reed,n:4,cap:false});
  tube(p,range(11,i=>point(.397+i*.0206,0,.034)), '#843e28',{n:9,axis:[0,0,1]});
  for(let i=0;i<7;i++){
    const t=.401+i*.033;
    tube(p,[point(t-.005,0,.036),point(t+.005,0,.036)],i===0||i===6?'#d6984d':'#a55634',
      {n:9,mat:i===0||i===6?'brass':'willow',cap:false,axis:[0,0,1]});
  }
}

function apple(p,x,y,z,size,kind,r,far) {
  const pear=kind===2,plum=kind===3;
  const palette=['#d73027','#fd9328','#c5ae3b','#6e4775','#a4212e'];
  const hue=palette[kind],n=far?6:9,phase=r(0,TAU),rib=pear?[.53,.91,1,.81,.49,.33,.14]:[.48,.85,1,.96,.74,.43,.14];
  const high=pear?[-.91,-.65,-.25,.23,.74,1.11,1.14]:[-.79,-.57,-.04,.39,.705,.84,.695];
  const rows=rib.map((k,j)=>range(n,i=>{
    const a=phase+TAU*i/n,u=k*(1+.035*Math.sin(5*a)),h=high[j]+.034*Math.cos(5*a);
    return [x+size*(u*Math.sin(a)+(pear?.18*h:0)),y+size*h,z+size*u*Math.cos(a)];
  }));
  if(far) {rows.splice(4,1);rows.splice(1,1);}
  for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++) {
    const k=(i+1)%n,v=.79+.18*Math.sin(i*TAU/n+phase)+j*.046;
    const light=color(hue,j===6?v*.67:v);
    p.quad(rows[j-1][i],rows[j-1][k],rows[j][k],rows[j][i],
      [color(hue,v*.74),color(hue,v*.84),light,light],'fruit');
  }
  const top=[x+(pear?.193*size:0),y+size*high.at(-1),z];
  for(let i=1;i<n-1;i++){
    p.tri(rows[0][0],rows[0][i+1],rows[0][i],color(hue,.58),'fruit');
    p.tri(rows.at(-1)[0],rows.at(-1)[i],rows.at(-1)[i+1],'#58342d');
  }
  const end=add(top,radial(phase,size*.22,size*(plum?.24:.48)));
  tube(p,[[...top,.007],[...end,.004]],'#623627',{n:4,base:false});
  if(!plum){
    const o=at(top,end,.63);
    leaf(p,o,add(o,radial(phase+.3,size*.9,.019)),size*.233,pick(r,['#789b42','#699640','#a0af44']),up,.37);
  }
}
export function basket({contents=true,far=false}={}) {
  const g=group('OBJ_09_1'),p=new Pen(),r=rand(95212);
  weave(p,r,far);handle(p,far);p.attach(g,'osier');
  const fruit=group('contents',g),q=new Pen();
  // 底层填实，拿掉整组时仍然能看见编底。
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    clod(q,[.196*Math.sin(a),.125,.151*Math.cos(a)],[.092,.10,.088],
      i%2?'#9c3328':'#7a2930',r,{n:7,mat:'fruit',rough:.039});
  }
  clod(q,[0,.167,0],[.118,.141,.111],'#ba4123',r,{n:8,mat:'fruit',rough:.051});
  for(const [x,y,z,u,k] of [
    [-.202,.307,.111,.104,0],[.003,.305,.171,.099,2],[.19,.308,.145,.088,3],
    [.25,.31,-.035,.086,1],[.139,.32,-.16,.098,0],[-.046,.321,-.157,.092,3],
    [-.21,.307,-.112,.092,2],[-.066,.389,.012,.107,4],[.105,.406,-.007,.086,1]
  ])apple(q,x,y,z,u,k,r,far);
  q.attach(fruit,'harvest');fruit.visible=contents;
  fruit.userData={layer:'contents',blocks:false};
  anchor(g,'light',[0,.36,.5],[0,0,1]);anchor(g,'front',[0,0,.5],[0,0,1]);anchor(g,'stand',[0,0,1],[0,0,1]);
  anchor(g,'grip',[0,.823,0]);
  g.userData={kind:'basket',far,forward:'+Z',footprint:[1,1],opaque:false,transmits:true,blocks:true};
  return g;
}
