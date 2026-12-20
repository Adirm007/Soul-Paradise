// 边栏立柱由直段和两种折角共同调用。柱心、沿线终点和出口边界分开登记。
import {sides,PI,half,sin,cos,abs,max,min,range,pick,loop,X,Y,Z,O,port,spanPorts,radial,leaf,loopTube,pin,bolt} from './kit.mjs';
import {borders,spans,scroll} from './borders.mjs';
function pier(s,id,role,rng){
  const [h,d,r]=borders[id],corner=role==='corner',stop=role==='stop',cap=role==='cap',R=r*(corner?1.08:1);
  if(id==='03'||id==='06'){
    const m=id==='03',b=R*1.59;
    s.box('ashlar',0,.059,0,R*2,.118,R*2,.015);
    s.box('grit',0,.138,0,R*1.81,.054,R*1.81,.008);
    if(m){
      s.box('stone',0,h*.55,0,b,h-.171,b,.013);
      for(const a of sides){
        s.pose([0,.34,a*b*.5],[0,a<0?PI:0,0],t=>scroll(t,0,0,0,.116,.394));
        s.box('grit',a*b*.4,h*.54,b*.493,.021,.741,.028,.005);
      }
    }else for(let i=0;i<4;i++)s.box(i%2?'granite':'stone',0,.258+.222*i,0,R*(1.91-.066*i),.217,d*(.973-.052*i),.014);
    s.box('slate',0,h-.058,0,R*1.81,.071,R*1.92,.008);
    s.box('lime',0,h+.013,0,R*2,.084,R*2,.013);
    if(cap||stop){
      s.box('grit',0,h+.08,0,R*1.69,.057,R*1.69,.009);
      s.cyl('stone',0,h+.154,0,R*.71,.094,8,R*.36);
      if(stop)s.egg('lime',0,h+.232,0,.047,.077,.047,7,4,true);
    }
  }else if(id==='04'||id==='09'){
    const mine=id==='09';
    const b=mine&&corner?R*1.42:R;
    s.box('wrought',0,.043,0,b*2,.086,b*2,.011);
    s.cyl('iron',0,.13,0,b*.956,.102,8,b*.583);
    s.cyl('wrought',0,h*.54,0,b*.536,h*.91,8,b*.48);
    for(const j of [.19,h-.134,h-.073,h]){
      s.cyl(j===h-.134?'bronze':'iron',0,j,0,b*.718,.043,8,b*.67);
      s.cyl('brass',0,j+.021,0,b*.69,.009,8);
    }
    if(mine)for(const y of [.48,.843]){
      s.pose([0,y,0],[half,0,0],t=>t.ring('steel',0,0,0,.067,.015,12,5));
      if(corner)s.pose([0,y,0],[0,0,half],t=>t.ring('iron',0,0,0,.067,.014,12,5));
    }
    if(cap||stop||!mine){
      const a=stop?.11:cap?.094:.064;
      s.egg('old',0,h+.047,0,.051,a,.051,7,5,true);
      s.egg('gold',0,h+.036+a,0,.022,.031,.022,6,4);
    }
    if(!mine&&cap)for(const k of sides){
      leaf(s,'brass',[0,h+.002,.008],[k*.075,h+.114,.012],[.023,k*-.019,.006]);
    }
    if(mine&&corner)for(const i of sides)for(const j of sides)bolt(s,i*.1,.09,j*.1,.02);
  }else if(id==='14'){
    s.box('ashlar',0,.073,0,R*2,.146,R*2,.014);
    for(let j=0;j<4;j++){
      s.cyl(j%2?'russet':'brick',0,.23+j*.194,0,R*.88,.181,8,R*.84);
      s.cyl('marl',0,.33+j*.194,0,R*.84,.02,8);
    }
    s.cyl('redClay',0,h+.046,0,R,.097,8,R*.884,.008);
    if(cap||stop){
      s.lathe(0,h+.09,0,[[0,0,'brick'],[R*.718,0],[R*.78,.102,'tangerine'],[R*.54,.144,'scorch'],[R*.433,.144],[R*.44,.04],[0,.04]],10);
    }
  }else if(id==='12'){
    for(let j=0;j<4;j++)s.box(['peat','ochreMud','silt','chalk'][j],0,.053+j*.1,0,R*(2-j*.11),.103,d*(1-j*.073),.017);
    if(cap||stop)for(const a of sides)s.cyl('saltRock',a*.069,.433,.008,.081,.086,5,.043);
  }else if(id==='07'){
    s.rod('pine',[0,0,0],[0,1.104,0],.075,6,.033);
    for(let j=0;j<4;j++)s.egg(pick(['parsley','pineLight','cedar','spring'],j),0,.207+.244*j,0,R*1.08,j===0?.202:.237,d*.451,8,5,true);
    loop(9,(a,i)=>{
      for(let j=0;j<4;j++){
        const p=.127+j*.214+rng(-.024,.016);
        const A=[sin(a)*R*.74,p,cos(a)*.228],B=[sin(a+.28)*R*1.21,p+.21,cos(a+.28)*.312];
        leaf(s,pick(['pineLight','cedar','spring','sage'],j),A,B,[cos(a)*.093,.06,-sin(a)*.093],.38);
      }
    });
    if(stop||cap)s.egg('cedar',0,1.155,0,.158,.188,.176,9,5,true);
  }else{
    const y=h+(cap?.101:stop?.157:.032);
    s.cyl('rough',0,y/2,0,R*.81,y,8,R*.727);
    s.cyl('cut',0,y,0,R*.723,.012,8);
    for(const k of [.12,.74,.903]){
      const q=h*k;
      s.cyl('dark',0,q,0,R*.866,.069,8);
      for(const a of sides)s.ring(id==='11'?'brass':'rope',0,q+.026*a,0,R*.832,.013,10,5);
    }
    if(id==='13')for(const a of sides)s.rod('twig',[a*R*.711,0,-.039],[a*R*.789,y*.82,-.032],.029,6);
    if(stop||cap){
      s.cyl('old',0,y+.031,0,R*.801,.053,8,R*.8);
      s.cyl('iron',0,y+.082,0,R*.829,.048,8,R*.412);
    }
  }
}
export function makeBorder(s,node,rng){
  const id=node.slice(4,6),type=node.at(6)+node.at(-1);
  const [height,width,r,detail]=borders[id],span=spans[id];
  const meta={kind:'border',detail,height,width,fixed:true,inside:'-Z',outside:'+Z',step:1};
  const part=(x,w)=>s.pose([x,0,0],O,t=>span(t,w,rng));
  if(type==='A1'||type==='A2'){
    const w=type==='A1'?2:1;
    span(s,w,rng);
    return {...meta,ports:spanPorts(w),run:w};
  }
  if(type==='A3'||type==='A4'){
    pier(s,id,type==='A3'?'join':'cap',rng);
    return {...meta,ports:{axis:port(O,Y),west:port(O,[-1,0,0]),...(type==='A3'?{east:port(O,X)}:{})},posts:1};
  }
  if(type==='B1'||type==='B2'){
    const turn=type==='B1'?1:-1,cut=r*.688,w=1-cut;
    part(-cut-w/2,w);
    s.pose([0,0,(cut+w/2)*turn],[0,-turn*half,0],t=>span(t,w,rng));
    s.layer('corner',O,t=>pier(t,id,'corner',rng));
    return {...meta,turn,posts:1,ports:{west:port([-1,0,0],[-1,0,0]),bend:port(O,Y),out:port([0,0,turn],[0,0,turn])}};
  }
  if(type==='B3'||type==='B4'){
    const top=type==='B4',w=1.68;
    if(top){part(-.42,.84);part(.42,.84)}else span(s,w,rng);
    const rise=top?.54:1.08;
    if(top&&['09','04','11'].includes(id))s.layer('break-post',O,t=>pier(t,id,'join',rng));
    return {...meta,rise,run:w,posts:top&&['09','04','11'].includes(id)?1:0,pitch:.18/.28,treads:top?3:6,level:top?.84:0,
      ports:{...spanPorts(w,rise),...(top?{level:port([0,rise,0],Y)}:{})},
      deform:(x,y,z)=>[x,y+max(0,min(rise,(x+.84)*.18/.28)),z]};
  }
  // 收柱的出口面取柱外缘，拼装时把该面整体放在门线外。
  const x=.5-max(r*1.38,.153),end=x-r*.6;
  part((end-.5)/2,end+.5);
  s.layer('terminal',[x,0,0],t=>pier(t,id,'stop',rng));
  return {...meta,posts:1,ports:{west:port([-.5,0,0],[-1,0,0]),end:port([x,0,0],Y),opening:port([.5,0,0],X)}};
}
