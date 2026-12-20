import {range,rand,TAU,clamp} from './pixel.mjs';
import {Pen,anchor,group,add,radial,tube,color,at,leaf,clod,pick,fern,fan} from './builder.mjs';
import {square,topSurface,sides,litter,tilePorts,tuft,earthUV} from './tiles.mjs';
import {soilPaint} from './soil.mjs';

const clay=['#795247','#694334','#9b623c','#60403c'];
const stone=['#897875','#514f5b','#73656a','#544452'];
const moss=['#86953e','#abac4d','#596832','#71873a'];
function mound(p,plants,r,variant){
  // 隆起的木质脊贯穿两块土团，中间悬空，在背光侧也能看到孔隙。
  for(const side of [-1,1]){
    const x=.247*side;
    clod(p,[x,.089,-.044],[.179,.174,.202],pick(r,clay),r,{n:8,rough:.102});
    clod(p,[x-.074*side,.148,-.117],[.158,.206,.19],'#e5c8b3',r,{mat:'fir.bank',n:8});
    for(let j=0;j<7;j++){
      const pt=[x+r(-.116,.069),r(.138,.22),r(-.096,.067)],s=r(.045,.089);
      clod(p,pt,[s,s*.61,s*1.07],pick(r,clay),r,{n:5});
    }
    for(let j=0;j<6;j++){
      const pt=[x+r(-.126,.039),r(.272,.35),-.126+r(-.11,.04)],s=r(.038,.082);
      clod(p,pt,[s,s*.62,s*.73],pick(r,moss),r,{n:5});
    }
    for(let j=0;j<3;j++){
      fern(plants,[x,.199,.078],.144,j*.93-1.02,r,pick(r,moss),5);
    }
  }
  for(let j=0;j<3;j++){
    const dz=j*.09;
    const path=[[-.381,-.021,.27-dz,.044],[-.304,.136,.176-dz,.06],[-.327,.282,.026-dz,.064],
      [-.195,.381,-.031-dz,.074],[-.061,.427,-.06-dz,.066],[.123,.38,-.026-dz,.074],
      [.229,.328,.063-dz,.079],[.269,.186,.179-dz,.06],[.388,.019,.261-dz,.026]].map(
      ([x,y,z,w])=>[x,y-.047*j+.028*Math.sin(j*1.34+x*7),z,w]);
    tube(p,path,j===2?'#ffebcf':'#f9dab3',{n:8,mat:'oak.bark',u:.286,off:j*.24,tip:'oak.end'});
  }
  for(let j=0;j<5;j++){
    const a=TAU*j/5;
    const path=range(8,i=>{
      const t=i/7;
      return [t*.685-.328,.099+Math.sin(t*Math.PI)*.277+Math.sin(a+t*7)*.089,.005+.14*Math.cos(a+t*7),.029-.014*t];
    });
    tube(p,path,'#edd0a4',{n:5,mat:'oak.bark',u:.116,off:j*.29});
  }
  for(const [x,y,z,s] of [[-.236,.317,.058,.097],[-.17,.27,.084,.054],[.319,.158,.218,.089]]){
    fan(p,[x,y,z],x*.82,s,r);
  }
  for(let i=0;i<5;i++){
    tuft(plants,[-.242+i*.106,.327+Math.sin(i*.76)*.086,-.088],r(.071,.155),r,false);
  }
}

function bowl(p,plants,r,ink){
  // 共同边框为正方形。向下依次为被冲掉的表土、断根、碎屑裙和湿底。
  const n=24;
  const loops=range(n,i=>{
    const a=i*TAU/n+Math.PI/4,s=r(.887,1.07);
    const limit=.5/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));
    const at=(q,y,k=1)=>[Math.sin(a)*q*s+.041*k,y,Math.cos(a)*q*s*.824-.033*k];
    return [radial(a,limit),at(.396,0),at(.352,-r(.039,.071)),at(.295,-r(.07,.091)),
      at(.281,-r(.146,.173)),at(.21,-r(.172,.198)),at(.168,-.219)];
  });
  const paint=soilPaint(false,'mud',1);
  for(let i=0;i<n;i++){
    const lo=loops[i],hi=loops[(i+1)%n];
    for(let j=1;j<lo.length;j++){
      const pts=[lo[j-1],hi[j-1],hi[j],lo[j]];
      if(j===1)topSurface(p,pts,ink);
      else {
        const shade=['#ffffff','#ffffff','#bea68b','#c5a991','#968185','#948580','#6b6168'][j];
        if(j%2===0)p.face('fir.bank',pts,shade,[[i/20,.9],[(i+1)/20,.9],[(i+1)/20,.75],[i/20,.75]]);
        else topSurface(p,pts,ink,shade);
      }
    }
    const core=[.041,-.219,-.033],pts=[core,lo.at(-1),hi.at(-1)];
    p.face(paint,pts,'#b4adb8',pts.map(([x,y,z])=>[x*2.1+.414,z*2.1+.572]));
    if(i%3===0){
      const v=lo[3];
      clod(p,v,[.036,.03,.041],pick(r,stone),r,{n:5});
      tube(p,[[...lo[1],.018],[...add(lo[2],[.027,.016,.008]),.016],
        [...add(hi[3],[.015,.012,.004]),.008],[...hi[4],.004]],'#b78a60',{mat:'oak.bark',u:.082,n:5});
    }
    if(i%4===1)tuft(plants,lo[1],.073,r,false);
  }
  sides(p,false);
}

function ravine(p,plants,r,ink) {
  // 南北两个开口取相同剖面。沟体和浅滩底为真实折面，不能拿平面色块伪装沟深。
  const count=12,xs=[-.5,-.231,-.175,-.129,-.079,.079,.129,.175,.231,.5];
  const ys=[0,0,-.042,-.075,-.201,-.201,-.075,-.042,0,0];
  const slices=range(count+1,i=>{
    const t=i/count,q=.121*Math.sin(t*TAU)+.031*Math.sin(t*TAU*2),edge=i===0||i===count;
    return xs.map((x,j)=>{
      if(j===0||j===xs.length-1)return [x,0,t-.5];
      return [x+q+(edge?0:r(-.014,.014)),ys[j]+(edge||j===1||j===8?0:r(-.011,.011)),t-.5];
    });
  });
  const bottom=soilPaint(false,'mud',2);
  for(let i=0;i<count;i++){
    const a=slices[i],b=slices[i+1];
    for(let j=0;j<xs.length-1;j++){
      const pts=[a[j],b[j],b[j+1],a[j+1]],l=Math.min(j,8-j);
      if(l===0)topSurface(p,pts,ink);
      if(l===4)topSurface(p,pts,bottom,'#9a8e96');
      if(l===1||l===2)topSurface(p,pts,ink,l===1?'#f1d2af':'#dfb998');
      if(l===3)p.face('fir.bank',pts,'#ceaf9e',[[i/24,.899],[(i+1)/24,.899],[(i+1)/24,.722],[i/24,.722]]);
    }
    if(i%2===1){
      const side=i%4===1?2:7;
      const pt=a[side];
      clod(p,pt,[.034,.034,.045],pick(r,stone),r,{n:5});
      if(i%4===3)tuft(plants,pt,.082,r,false);
    }
  }
  for(const slice of [slices[0],slices.at(-1)]){
    for(let i=0;i<slice.length-1;i++){
      const a=slice[i],b=slice[i+1];
      p.quad(a,b,[b[0],-.72,b[2]],[a[0],-.72,a[2]],'#e3cbb8','fir.bank',
        [[a[0]/2,.995+a[1]],[b[0]/2,.995+b[1]],[b[0]/2,.275],[a[0]/2,.275]]);
    }
  }
  for(const i of [4,8]){
    const a=slices[i][1],b=slices[i+1][8];
    const pos=t=>add(at(a,b,t),[0,.038*Math.sin(Math.PI*t)-.016,.026*Math.sin(t*TAU)]);
    tube(p,range(7,j=>[...pos(j/6),.023-j*.001]),'#ffddb3',{mat:'oak.bark',n:6,u:.115});
    tube(p,[[...pos(.53),.012],[...add(pos(.32),[.053,-.021,.063]),.008],
       [...add(pos(.26),[.042,-.088,.136]),.004]],'#9b6744',{n:4,cap:false});
  }
  sides(p,false,0,0,.72,[0,2]);
  return xs.map((x,i)=>[x,ys[i]]);
}

function scree(p,plants,r){
  // 散落的土块围绕半埋断根，脱离底板单独安装。
  for(let i=0;i<23;i++){
    const a=i*2.398,q=i/23,t=q*.403,s=r(.077,.153)*(1-.59*q);
    const pos=radial(a,t,s*.688+.113*(1-q)**3);
    const ink=i%4===0?pick(r,stone):pick(r,clay);
    clod(p,pos,[s,s*.688,s*.84],ink,r,{n:6});
    if(i%4===1)clod(p,add(pos,[0,s*.57,0]),[s*.79,s*.24,s*.62],pick(r,moss),r,{n:6});
  }
  for(let i=0;i<6;i++){
    const pt=radial(i*2.4,.142,.114);
    clod(p,pt,[.132,.114,.112],pick(r,clay),r,{n:6,rough:.117});
  }
  tube(p,[[-.326,.081,-.194,.067],[-.101,.234,-.089,.09],[.083,.233,.066,.083],
    [.238,.176,.129,.077],[.315,.213,.166,.061]],'#fbe1c5',{mat:'oak.bark',n:9,u:.277,tip:'oak.end',base:'oak.end'});
  tube(p,[[.084,.196,.068,.042],[.101,.149,.193,.029],[.181,.029,.281,.012]],
    '#ecc8a5',{mat:'oak.bark',n:6,u:.106});
  for(const [a,s] of [[-2.3,.118],[-.35,.132],[1.27,.116],[2.49,.152]]){
    fern(plants,radial(a,.26,.046),s,a,r,pick(r,moss),5);
  }
}
export function relief(n,{variant=0,scatter=true}={}) {
  const g=group('GEO_03D_'+n),p=new Pen(),q=new Pen(),r=rand(n*1282+variant*157);
  const ink=soilPaint(false,'mat',variant);
  tilePorts(g,{detail:n===4,bank:n===4?0:.72});
  if(n===1){square(p,ink);sides(p,false);mound(p,q,r,variant);}
  if(n===2)bowl(p,q,r,ink);
  if(n===3){
    const profile=ravine(p,q,r,ink);
    for(const i of [0,2]){
      Object.assign(g.userData.ports[i],{kind:'gully',profile,line:profile.map(a=>a[1])});
      const rim=g.getObjectByName('rim.'+(i===0?'N':'S'));
      rim.position.y=-.201;
      rim.userData.profile=g.userData.ports[i].line;
      g.userData.ports[i].point[1]=-.201;
    }
  }
  if(n===4){
    scree(p,q,r);
    g.userData.ports=[];
    for(const o of [...g.children])g.remove(o);
  }
  p.attach(g,'relief');
  q.attach(group('scatter',g),'relief-plants').visible=scatter;
  if(n!==4)g.userData.paint=ink;
  Object.assign(g.userData,{kind:n===4?'mound':'relief',variant,blocks:true});
  anchor(g,'support',[0,0,0]);
  return g;
}
