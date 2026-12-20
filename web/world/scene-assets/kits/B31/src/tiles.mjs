import {rand,range,lerp,TAU,clamp} from './pixel.mjs';
import {group,Pen,anchor,add,radial,tube,color,pick,clod,leaf,fern} from './builder.mjs';
import {directions,exits,road,soilPaint} from './soil.mjs';

export const edges=[[0,0,-.5],[.5,0,0],[0,0,.5],[-.5,0,0]];
export function tilePorts(g,{north=0,south=0,arms='',bank=.72,cap=false,biome='forest',detail=false,sideProfile}={}) {
  const ports=directions.map((name,i)=>{
    const [x,,z]=edges[i];
    // 两段坡道的曲率不同。侧边挂点取实际中央顶点，不能用高低端的均值。
    const y=i%2&&sideProfile?sideProfile[3]:lerp(north,south,z+.5);
    const line=i%2?(sideProfile?[...sideProfile]:[north,south]):[y,y];
    const normal=[x*2,0,z*2];
    const point=[x,y,z];
    const edge=anchor(g,'rim.'+name,point,normal);
    edge.userData.profile=line;
    return {edge:name,point,line,normal,kind:arms.includes(name)?'path':i%2&&north!==south?'slope':'earth'};
  });
  g.userData={...g.userData,kind:detail?'detail':cap?'overlay':arms?'path':'terrain',biome,bank,
    footprint:[1,1],step:1,ports,arms,north,south,blocks:false};
}
export const earthUV=pt=>[pt[0]+.5,pt[2]+.5];
export function topSurface(p,pts,ink,col='#ffffff'){
  const uv=pts.map(earthUV);
  if(pts.length<=4)p.face(ink,pts,col,uv);
  else throw Error('上沿不规则，需分三角面');
}
export function square(p,ink,north=0,south=0,bend=0){
  const grid=bend?5:1;
  const at=(i,j)=>{
    const x=i/grid,z=j/grid;
    return [x-.5,lerp(north,south,z)+bend*Math.sin(x*Math.PI)*Math.sin(z*TAU),z-.5];
  };
  for(let i=0;i<grid;i++)for(let j=0;j<grid;j++)
    topSurface(p,[at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)],ink);
}
export function wallPanel(p,a,b,depth,bog,u=0) {
  const key=bog?'bog.bank':'fir.bank',w=Math.hypot(b[0]-a[0],b[2]-a[2]);
  const c=[b[0],b[1]-depth,b[2]],d=[a[0],a[1]-depth,a[2]];
  const uv=[[u,.999],[u+w*.5,.999],[u+w*.5,1-depth],[u,1-depth]];
  p.quad(a,b,c,d,['#eee7df','#eee7df','#ada0a6','#ada0a6'],key,uv);
}
export function sides(p,bog,north=0,south=0,depth=.72,open=[]){
  const a=[-.5,north,-.5],b=[.5,north,-.5],c=[.5,south,.5],d=[-.5,south,.5];
  const pts=[a,b,c,d];
  for(let i=0;i<4;i++)if(!open.includes(i))wallPanel(p,pts[i],pts[(i+1)%4],depth,bog,i*.5);
  p.face(bog?'bog.bank':'fir.bank',pts.map(([x,y,z])=>[x,y-depth,z]),'#776d75');
}

export function tuft(p,o,scale,r,bog,n=7) {
  const list=bog?['#99aa55','#b5a24c','#be8246','#7c984e','#799764']:
    ['#a5a94f','#758844','#86a352','#b39749','#b57236'];
  for(let j=0;j<n;j++) {
    const a=j*2.37+r(0,.38),s=scale*r(.62,1.24);
    const mid=add(o,radial(a,s*.23,s*.49)),end=add(o,radial(a,s*r(.33,.73),s*r(.64,1.07)));
    const w=radial(a+1.57,.094*scale),c=pick(r,list);
    p.quad(add(o,w),add(o,radial(a-1.57,.094*scale)),add(mid,radial(a-1.57,.071*scale)),add(mid,w),
      [color(c,.28),color(c,.28),c,c]);
    p.tri(add(mid,w),add(mid,radial(a-1.57,.071*scale)),end,[c,c,color(c,1.21)]);
  }
}
// 叶堆与蕨簇只在两坐标均远离中线的角隅着生，空出的十字留给四向落脚。
export function litter(root,bog,id,variant,yAt,rich=false) {
  const g=group('scatter',root),p=new Pen(),r=rand((bog?444:117)+variant*671+id.charCodeAt(0)*39+id.length);
  const leaves=bog?['#9fa64d','#b7ab54','#887137','#d69a48']:['#ba6531','#d8933b','#8d963f','#c89a52','#a97738'];
  const slate=bog?['#514542','#6d5a54','#4a484a']:['#80706a','#735949','#635d66','#7a6a5b'];
  const n=rich?4:road(id)?2:id==='mud'?1:1+Math.floor(r(0,3));
  const xy=([x,z],d=.38)=>[x*d,yAt(x*d,z*d),z*d];
  const corners=[[1,-1],[-1,1],[1,1],[-1,-1]];
  for(let i=0;i<n;i++){
    const [sx,sz]=corners[(i+variant)%4],pos=xy([sx*r(.85,1.05),sz*r(.87,1.04)],r(.295,.385));
    const q=r(.057,.094)*(road(id)?.77:1);
    if(i<2||rich)tuft(p,pos,q,r,bog,rich?9:5);
    if(i===0&&rich&&!bog)fern(p,pos,.103,Math.atan2(-sx,sz*.15),r,'#99ad52',4);
    if((bog||id==='moss'||id==='roots')&&i<2){
      for(let k=0;k<(rich?5:3);k++) {
        const x=pos[0]+r(-.049,.049),z=pos[2]+r(-.043,.043),u=r(.017,.042);
        clod(p,[x,yAt(x,z)+u*.14,z],[u,.51*u,.93*u],
          pick(r,bog?['#889f47','#b5af50','#728346']:['#7e9041','#50653c','#969c44']),r,
          {n:5,profile:[[-.4,.74],[.49,1],[1,.46]]});
      }
    }
    for(let k=0;k<(rich?6:3);k++){
      const x=sx*r(.298,.432),z=sz*r(.283,.435),a=r(0,TAU),u=r(.018,.053);
      const end=add([x,0,z],radial(a,u)),oy=yAt(x,z),ey=yAt(end[0],end[2]);
      if(k===0&&id!=='leaves'){
        clod(p,[x,oy+u*.13,z],[u,u*.41,u*.68],pick(r,slate),r,{n:5,profile:[[-.46,.75],[.33,1],[1,.38]]});
      }else{
        leaf(p,[x,oy+.003,z],[end[0],ey+r(.004,.015),end[2]],u*.28,pick(r,leaves),[0,1,0],.31);
      }
    }
  }
  if(id==='leaves'||id==='verge'){
    for(const sign of [-1,1])for(let j=0;j<14;j++){
      const x=sign*r(.297,.411),z=r(-.387,.383),a=r(0,TAU),s=r(.042,.093);
      const t=add([x,0,z],radial(a,s));
      leaf(p,[x,yAt(x,z)+.003,z],[t[0],yAt(t[0],t[2])+r(.007,.021),t[2]],s*.271,
        pick(r,leaves),[0,1,0],.47);
    }
  }
  if(id==='ascent'||id==='landing'){
    // 坡脚被冲刷，沿两边露出细根或泥炭。坡顶铺一线被磨平的碎石。
    for(const sign of [-1,1]){
      const foot=id==='ascent',baseZ=foot?.236:-.237;
      const on=(x,z,lift=0)=>[sign*x,yAt(sign*x,z)+lift,z];
      if(foot&&!bog){
        const bark={n:5,mat:'oak.bark',u:.129,v:1.3,tip:'oak.end'};
        tube(p,[[...on(.448,.078),.022],[...on(.379,.156,.027),.024],
          [...on(.337,.294,.021),.019],[...on(.26,.366),.011]],'#f3cb96',bark);
        tube(p,[[...on(.359,.235,.016),.012],[...on(.284,.21),.007]],'#d29458',{n:4,base:false});
      }
      for(let j=0;j<6;j++){
        const z=baseZ+r(-.136,.111),s=r(.027,.059);
        clod(p,on(r(.294,.416),z,.005),[s*.73,s*(foot?.34:.46),s*.79],
          pick(r,foot?(bog?['#594137','#655140','#495035']:['#65432f','#85543d']):slate),r,
          {n:5,profile:[[-.4,.81],[.19,1],[1,.587]]});
      }
      if(foot&&bog)tuft(p,on(.394,.192),.119,r,true,10);
      if(!foot)tuft(p,on(.366,-.299),.104,r,bog,6);
    }
  }
  p.attach(g,bog?'sphagnum':'litter');
  g.userData={layer:'scatter',blocks:false};
  return g;
}
export function fieldTile(node,id,bog,{variant=0,scatter=true,arms,depth=.72,rich=false,shell,fadeRuts=''}={}) {
  const root=group(node),p=new Pen(),ways=exits(id,arms);
  const ramp=id==='ascent'||id==='landing';
  const [north,south]=id==='slope'?[0,-.36]:ramp?[0,-.18]:[0,0];
  const bend=id==='slope'?.016:0;
  const yAt=(x,z)=>{
    const t=z+.5;
    return id==='ascent'?-.18*(2*t-t*t):id==='landing'?-.18*t*t:
      lerp(north,south,t)+bend*Math.sin((x+.5)*Math.PI)*Math.sin(t*TAU);
  };
  const ink=soilPaint(bog,id==='slope'?'mat':id,variant,ways,fadeRuts);
  if(ramp) {
    const pos=(x,i)=>[x,yAt(x,i/6-.5),i/6-.5];
    for(let i=0;i<6;i++){
      const edge=[pos(-.5,i),pos(-.5,i+1),pos(.5,i+1),pos(.5,i)];
      topSurface(p,edge,ink);
      p.face(bog?'bog.bank':'fir.bank',edge.map(([x,y,z])=>[x,y-depth,z]),'#68595a');
      wallPanel(p,edge[0],edge[1],depth,bog,i/12);wallPanel(p,edge[3],edge[2],depth,bog,i/12);
    }
    if(shell)shell(p,bog,yAt,depth,true);
    else {
      wallPanel(p,pos(-.5,0),pos(.5,0),depth,bog);
      wallPanel(p,pos(.5,6),pos(-.5,6),depth,bog);
    }
  }else{
    square(p,ink,north,south,bend);
    if(shell)shell(p,bog,yAt,depth);
    else sides(p,bog,north,south,depth);
  }
  p.attach(root,'soil');
  if(id==='roots'||id==='crossing'){
    // 只沿路角做小段浮根，中心保留为平面，主根由色图向内延续。
    const q=new Pen(),s=variant%2?1:-1;
    const wood={mat:'oak.bark',n:5,u:.126,v:1.37,off:.26};
    for(const k of [-1,1]){
      const t=s*k;
      tube(q,[[.428*t,.002,-.32*k,.019],[.37*t,.019,-.26*k,.024],[.31*t,.009,-.22*k,.018],
        [.26*t,.001,-.241*k,.007]],'#efddba',wood);
      tube(q,[[.368*t,.012,-.26*k,.012],[.375*t,.011,-.211*k,.01],[.336*t,.001,-.161*k,.005]],
        '#f0d7b0',wood);
    }
    q.attach(root,'surface-roots');
  }
  litter(root,bog,id,variant,yAt,rich).visible=scatter;
  root.userData={paint:ink,variant,id,...(fadeRuts?{fadeRuts}:{})};
  const sideProfile=ramp?range(7,i=>yAt(0,i/6-.5)):undefined;
  tilePorts(root,{north,south,arms:ways,bank:depth,biome:bog?'peat':'forest',sideProfile});
  return root;
}

export const forestFloor=(n,o={})=>fieldTile('FOR_02_'+n,['duff','roots','mud','moss'][n-1],false,{...o,depth:.12});
export const forestRoad=(n,o={})=>fieldTile('FOR_04_'+n,['needleway','leaves','ruts','crossing'][n-1],false,{...o,depth:.12});
