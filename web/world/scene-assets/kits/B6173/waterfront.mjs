import {S,X,Y,Z,O,port,fitting,block,poly,ring,cyl,rivetBand,wedge,stud,layer,toggle,joint,motor,chain,
  line,sweep,bez,atZ,atY,oval,diamond,cos,sin,PI,TAU,points,circle,lerp,add,mul,clamp,max,min,sqrt,atan2,rng,sprig} from './workshop.mjs';

export function canopy(o={}){
  const t=clamp(o.open??1),z=.24+1.03*t,dy=.06+.338*t;
  return {t,z,dy,post:1.285,height:2.91,edge:2.91-dy};
}
function awning(i,o){
  const f=fitting('STR-09',i,o),{t,z,dy,post:a,height,edge}=canopy(o);
  const back={wallL:port([-a,dy,0],[0,0,-1]),wallR:port([a,dy,0],[0,0,-1]),lipL:port([-a,0,z]),lipR:port([a,0,z])};
  if(i===1)return f('立面双轴滚布。给 open 传 0～1，后轴高 2.91，前沿随两侧支杆伸缩。',back,b=>{
    b.rod('iron',[-1.403,dy,0],[1.403,dy,0],.046,1.36);
    b.rod('port',[-1.336,dy,0],[1.336,dy,0],.078+.056*(1-t),1.1,14);
    b.rod('oak',[-1.354,.008,z],[1.354,.008,z],.038,1.4,10);
    for(const s of S)b.rod('brass',[s*1.316,.008,z],[s*1.385,.008,z],.052,1.2,8);
    const n=9,w=2.67/n;
    for(let j=0;j<n;j++){
      const x=j*w-1.335,tex=j%2?'ivory':'port';
      const loc=(u,v)=>[x+u*w,dy*(1-v)+.058-.049*t*sin(PI*v)+.011*sin(u*PI),v*z];
      b.grid(tex,4,9,loc,(u,v)=>.83+.34*sin(PI*u)+.12*v);
      b.path('hem',points(8,v=>loc(.035,v)),.006,1,4);
      const hem=(u,v)=>[x+w*u,.055-v*(.125+.073*sin(PI*u)),z+.012+.035*sin(PI*v)+.014*(1-cos(PI*u*2))*v];
      b.grid(tex,6,3,hem,(u,v)=>1.16-.35*v+.07*cos(u*TAU));
      b.path('twine',points(8,u=>hem(u,1)),.009,1.19,4);
    }
  },[0,edge,.14]);
  if(i===2)return f('相邻店面左侧三角边帆，墙顶两孔与篷端一个绳扣，随展深收拢。',{west:port([-.872,.606,0],[0,0,-1]),east:port([0,.185,0],[0,0,-1]),tip:port([0,0,z])},b=>{
    const A=[-.872,.606,0],B=[0,.185,0],C=[0,0,z];
    const pos=(u,v)=>add(lerp(lerp(A,B,u),C,v),[0,-.127*sin(PI*v)*t-.031*sin(u*PI)*(1-v),0]);
    b.grid('lake',6,9,(u,v)=>pos(u,.982*v),.95);
    for(const s of [0,1])b.path('twine',points(9,v=>pos(s,v)),.015,1.3);
    b.path('hem',points(6,u=>pos(u,0)),.019,1.12);
    for(const p of [A,B,C])b.loop('brass',p,.039,.035,.012,1,'z',9,5);
    b.path('flax',points(8,v=>pos(.22,v)),.021,1.1,5);
  },[-1.344,edge,.14]);
  if(i===3)return f('成对折臂，轴向 X。前后轴之间两根等长杆在中部向下折，支架位于洞口两侧。',back,b=>{
    const d=sqrt(z*z+dy*dy),h=sqrt(.682**2-(d/2)**2);
    for(const s of S){
      const x=a*s,A=[x,dy,0],E=[x,0,z],M=[x,dy*.5-z*h/d,z*.5-dy*h/d];
      b.beam('iron',A,M,.056,.067,1.32);b.beam('iron',M,E,.052,.056,1.16);
      b.box('plate',[x,dy,-.117],[.096,.325,.046]);
      b.beam('iron',[x,dy,-.11],A,.084,.076,1.31);
      for(const p of [A,M,E])b.rod('brass',add(p,[-.054,0,0]),add(p,[.054,0,0]),.047,1.05,8);
      for(const q of [-.12,.12])stud(b,x,dy+q,-.091,.019);
    }
  },[0,edge,.14]);
  return f('右边帘沿侧杆收放。下摆只在 x 大于 1.32 的墙肢侧，不进入门宽。',{front:port([0,1.29,z]),rear:port([0,1.29+dy,0],[0,0,-1])},b=>{
    const pos=(u,v)=>[.042*sin(PI*10*u)+.035*v,1.29+dy*(1-u)-v*(1.16+dy*(1-u)+.076*cos(u*PI)),u*z];
    b.rod('iron',[0,1.29+dy,0],[0,1.29,z],.023,1.35);
    b.grid('port',24,6,pos,(u,v)=>.91+.26*cos(PI*10*u)+v*.15);
    for(const v of [.912,.964])b.path('flax',points(24,u=>pos(u,v)),.012,1.13,4);
    for(let j=0;j<=5;j++)b.loop('brass',pos(j/5,0),.042,.039,.009,1.3,'y',9,4);
  },[1.388,edge-1.29,.14]);
}

function fountain(i,o){
  const f=fitting('STR-10',i,o),N=10;
  if(i===1)return f('浅盘底座落地。外缘十瓣，水面独立，预留中央柱座与南侧溢水位。',{center:port([0,.172,0],Y),overflow:port([0,.357,1.107])},(b,r)=>{
    b.turn('foot',O,[[0,1.195],[.063,1.25],[.136,1.216],[.172,1.118]],30,1.25);
    b.turn('oxide',O,[[.17,1.11],[.19,1.088]],30,1.18);
    for(let j=0;j<N;j++){
      const a0=(j-.5)*TAU/N+PI/2,a1=a0+TAU/N;
      const arc=(a,w)=>w+.08*sin((a-a0)*N/2);
      const y=j===0?.354:.484;
      const profile=[[.143,1.114],[.184,1.192],[y-.085,1.137],[y-.05,1.184],[y,1.179],[y,1.029],[y-.043,1.005],[.17,1.036]];
      const p=(u,v)=>{const a=line(a0,a1,u),[y,r]=profile[v],d=arc(a,r);return [cos(a)*d,y,sin(a)*d]};
      for(let k=0;k<profile.length-1;k++){
        b.grid(k===1?'rock':k===2?'oxide':'ashlar',6,1,(u,v)=>p(u,k+v),1.12+(j%3)*.095+(k===4?.21:0));
      }
      for(const s of [0,1])if(!j||j===1&&s===0||j===9&&s===1){
        const a=s?a1:a0;
        b.local(O,[0,-a,0],()=>poly(b,'ashlar',profile.map(([y,r])=>[r,y]),s?.001:-.001,.001,1.19));
      }
      if(j)b.path('brass',points(8,u=>p(u,3)),.012,.85,5);
    }
    const water=layer(r,'pool',m=>{
      const row=circle(60,a=>[cos(a)*(1.006+.079*Math.abs(cos(a*5))),.363,sin(a)*(1.006+.079*Math.abs(cos(a*5)))]);
      for(let j=0;j<60;j++){
        const u=row[j],v=row[(j+1)%60];
        m.face('water',[[0,.363,0],u,v],1.23,[[.5,.5],[.5+u[0]*.45,.5+u[2]*.45],[.5+v[0]*.45,.5+v[2]*.45]],Y);
      }
      for(const x of [-.7,.7])m.loop('glass',[x,.372,0],.117,.108,.009,2.1,'y',14,4);
    },'water');
    toggle(r,water,o.wet!==false);
  });
  if(i===2)return f('中心石柱底压浅盘。背面向 −Z 留检修门和合页，门轴沿 Y。',{foot:port(O,[0,-1,0]),head:port([0,1.074,0],Y),service:port([0,.631,-.241],[0,0,-1])},(b,r)=>{
    b.turn('ashlar',O,[[0,.394],[.157,.377],[.179,.413],[.254,.412],[.275,.316],[.386,.214],[.932,.215],[.997,.32],[1.074,.326]],12,1.33);
    for(const [y,rad] of [[.185,.416],[.337,.275],[.906,.246],[1.026,.347]])ring(b,'oxide',O,rad,y,y+.044,.066,1.28,12);
    for(let j=0;j<9;j++){
      const a=TAU*j/9;
      b.path('rock',points(7,t=>[.236*cos(a+t*.66),.35+.582*t,.236*sin(a+t*.66)]),t=>.026+.012*sin(PI*t),1.37,6);
    }
    b.box('black',[0,.626,-.248],[.255,.352,.04]);
    const hatch=layer(r,'service',m=>{
      m.box('plate',[.121,0,0],[.242,.307,.027]);
      for(const y of [-.121,.121])rivetBand(m,[.115,y,-.018],[.217,.033,.012],2,'copper','brass',-1);
      m.loop('brass',[.186,0,-.033],.031,.041,.01,1.16,'z',9,4);
    },'main',[-.121,.626,-.282]);
    joint(r,hatch,'y',0,1.6,o.service??0);
  },[0,.172,0]);
  if(i===3)return f('双喙与螺冠同轴，水柱单独撤装。水舌落在盘内。',{collar:port(O,[0,-1,0]),left:port([-.563,.103,0],[-1,0,0]),right:port([.563,.103,0],X)},(b,r)=>{
    b.turn('oxide',O,[[0,.317],[.056,.365],[.103,.31],[.153,.187],[.26,.121],[.359,.049]],14,1.34);
    for(const s of S){
      b.path('copper',bez([0,.115,0],[s*.305,.325,0],[s*.52,.244,0],[s*.559,.099,0]),t=>.088-.054*t,1.4,8);
      b.loop('brass',[s*.559,.099,0],.046,.046,.012,1.13,'y',10,4);
    }
    const spiral=points(33,t=>{const a=TAU*1.645*t-.52,r=.224*(1-t)+.024;return [cos(a)*r,.36+sin(a)*r,0]});
    b.path('brass',spiral,t=>.067*(1-t)+.014,1.16,8);
    const jets=layer(r,'jets',m=>{
      for(const s of S)m.path('water',bez([s*.559,.097,0],[s*.681,-.109,0],[s*.71,-.612,0],[s*.698,-.896,0],13),t=>.027-.014*t,1.84,6);
    },'water');
    toggle(r,jets,o.wet!==false);
  },[0,1.246,0]);
  return f('弧槽扣在浅盘低瓣，槽底向街侧下降。背面端头塞入石唇。',{inlet:port([0,.185,0],[0,0,-1]),drip:port([0,.023,.51],[0,-1,0])},b=>{
    const fn=(u,v)=>[(u-.5)*.32,.185-.162*v*v+.092*(u*2-1)**2,.51*v];
    b.grid('oxide',9,7,fn,1.44);
    b.grid('rock',9,7,(u,v)=>add(fn(u,v),[0,-.035,0]),1.45);
    for(const s of [0,1]){
      b.path('brass',points(9,t=>fn(s,t)),.017,1.16,6);
      b.grid('ashlar',8,1,(u,v)=>add(fn(s,u),[0,-v*.035,0]),1.14);
    }
    b.path('copper',points(9,t=>fn(t,1)),.022,1.23,6);
  },[0,.172,1.107]);
}

export const wellGeometry={bore:.548,axle:1.694,ropeZ:.145,stroke:1.02,raised:.814,hook:.525};
function well(i,o){
  const f=fitting('STR-11',i,o),{bore,axle,ropeZ:z,stroke,raised,hook}=wellGeometry,lift=clamp(o.lift??1),bottom=raised-(1-lift)*stroke;
  if(i===1)return f('井壁通孔半径 0.548。井台两侧预留绞架实石座，落地面按现场开井。',{left:port([-.722,.7,0],Y),right:port([.722,.7,0],Y),bore:port(O,Y)},b=>{
    for(let j=0;j<4;j++){
      const n=j===3?12:10;
      for(let k=0;k<n;k++){
        const a=TAU*(k+j*.5)/n;
        wedge(b,j===3?'ashlar':j?'rock':'foot',0,0,.175*j,.175,bore,j===0?.926:j===3?.907:.848,a+.003,a+TAU/n-.003,1.13+(k%4)*.102,3);
      }
    }
    ring(b,'iron',O,.862,.431,.475,.024,1.4,20);
  });
  if(i===2)return f('木柱脚在井圈实体段，与木辘同一横轴。顶棚双坡，横梁高于手柄。',{left:port([-.722,0,0],[0,-1,0]),right:port([.722,0,0],[0,-1,0]),hub:port([0,axle-.7,0],X)},b=>{
    for(const s of S){
      const x=s*.722;
      b.beam('oak',[x,0,0],[x,1.778,0],.138,.164,1.09);
      for(const y of [.063,.183,.994,1.495])b.box('plate',[x,y,0],[.157,.09,.18],1.22);
      for(const d of S)b.beam('oak',[x,1.217,0],[x,1.475,d*.396],.091,.09,1.33);
      b.beam('oak',[x,1.474,-.478],[x,1.474,.478],.095,.1);
      b.rod('brass',[x-.093,.994,0],[x+.093,.994,0],.118,1,10);
    }
    for(const s of S){
      for(let j=0;j<3;j++){
        const z=(j+.5)*.179;
        b.local([0,1.822-z*.673,s*z],[s*.592,0,0],()=>{
          for(let k=0;k<6;k++)b.box('slate',[(k-2.5)*.314,0,0],[.311,.057,.221],1.1+((j*7+k)%4)*.126);
        });
      }
      b.beam('oak',[-.978,1.449,s*.542],[.978,1.449,s*.542],.078,.078,1.05);
      for(const d of S)b.beam('oak',[d*.958,1.844,0],[d*.958,1.446,s*.565],.086,.086,1.21);
    }
    b.beam('copper',[-.994,1.849,0],[.994,1.849,0],.086,.098,1.23);
  },[0,.7,0]);
  if(i===3)return f('轴向 X，手柄中心半径 0.223。lift 为 0～1，卷绳切点在轴南侧 0.145。',{axis:port(O,X),hook:port([0,bottom+hook-axle,z],[0,-1,0])},(b,r)=>{
    const drum=layer(r,'drum',m=>{
      m.rod('oak',[-.939,0,0],[.956,0,0],.084,1.36,12);
      m.rod('oak',[-.462,0,0],[.462,0,0],.126,1.13,12);
      for(const s of S){
        m.rod('iron',[s*.39,0,0],[s*.464,0,0],.155,1.3,12);
        m.rod('brass',[s*.37,0,0],[s*.396,0,0],.158,1.06,12);
      }
      for(let j=-5;j<=5;j++)m.loop('twine',[j*.038,0,0],.138,.138,.019,1+(j%2)*.11,'x',14,5);
      m.beam('iron',[.913,0,0],[.913,-.223,0],.073,.058,1.26);
      m.rod('oak',[.91,-.223,0],[1.126,-.223,0],.041,1.52);
    });
    const spin=joint(r,drum,'x',0,-stroke/z,lift);
    const rope=layer(r,'rope',m=>m.rod('twine',[0,-1,z],[0,0,z],.016,1.34,7));
    r.wind=v=>{
      const y=raised-(1-clamp(v))*stroke+hook-axle;
      r.userData.ports.hook.p[1]=y;rope.scale.y=-y;spin(v);return r;
    };
    r.wind(lift);
  },[0,axle,0]);
  return f('木桶外半径 0.185，提梁钩在桶底上方 0.525，与木辘绳端同位。',{hook:port([0,hook,0],Y),base:port(O,[0,-1,0])},b=>{
    b.turn('oak',O,[[0,.133],[.318,.171],[.318,.15],[.027,.115],[.027,0]],12,j=>1.06+(j%3)*.17);
    for(const [y,r] of [[.048,.149],[.248,.173],[.304,.182]])ring(b,'iron',O,r,y,y+.027,.016,1.24,12);
    b.path('iron',atZ(sweep(0,.29,.182,0,PI,12,.217)),.013,1.38,6);
    b.loop('brass',[0,.503,0],.024,.028,.008,1.1,'x',10,4);
    for(const s of S)b.rod('brass',[s*.146,.292,0],[s*.19,.292,0],.025);
  },[0,bottom,z]);
}

export function waterfront(id,i,o={}){
  return ({'STR-09':awning,'STR-10':fountain,'STR-11':well})[id](i,o);
}
