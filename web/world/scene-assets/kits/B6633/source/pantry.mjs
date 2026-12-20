// 食制作业的通用接口。槽内供液、封布、外框、活动件分别取出。
import {PI,half,tau,sin,cos,abs,max,min,sqrt,O,X,Y,Z,port,radial,sides,pick,row,loop,range,veil,hinge,slide,
  post,planks,strap,bolt,pin,lip,loopTube,vine,leaf,plankTable,spoked,hoop,pot,cask,oval,seeds} from './kit.mjs';
export function shelf(s,w,d,levels,p='walnut',opts={}){
  const H=levels.at(-1)+.089;
  for(const a of sides){
    for(const b of sides)post(s,(w/2-.071)*a,(d/2-.064)*b,H,.098,p);
    s.beam('bark',[a*(w/2-.076),.172,-d/2+.066],[a*(w/2-.076),H-.13,d/2-.067],.053,.052);
  }
  if(opts.cross)for(const a of sides)s.beam('dark',[a*(w/2-.098),.2,-d/2+.04],[-a*(w/2-.098),H-.106,-d/2+.04],.054,.045);
  for(const y of levels){
    if(opts.slats)row(opts.slats,w-.146,(x,i,l)=>s.box(i%2?'teak':'oak',x,y-.024,0,l-.028,.048,d-.127,.003));
    else planks(s,0,y,0,w-.159,d-.115,.058,4,['walnut','teak','oak','teak']);
    for(const a of sides){
      s.box('bark',0,y-.079,a*(d/2-.109),w-.097,.082,.074,.006);
      if(a>0)for(const b of sides){
        s.box('old',b*(w/2-.134),y-.055,a*(d/2-.069),.074,.091,.019,.004);
        pin(s,b*(w/2-.134),y-.05,d/2-.059,.012);
      }
    }
  }
}
export function roundStand(s,r,y,n=4){
  loop(n,a=>{
    const [x,,z]=radial(r*.774,a);
    s.box('walnut',x,y*.49,z,.125,y*.977,.125,.009);
    s.box('iron',x,.042,z,.133,.084,.133,.006);
    s.beam('teak',[x,.125,z],[x*.57,y-.044,z*.57],.064,.062);
  },PI/n);
  s.cyl('bark',0,y-.046,0,r,.092,16,r,.009);
  s.cyl('teak',0,y-.008,0,r*.973,.016,16);
  s.ring('bronze',0,y-.036,0,r*.991,.009,16,4);
}
export function liquid(s,r,y,p='rinse',ringColor='water'){
  s.cyl(p,0,y-.015,0,r,.03,24);
  s.ring(ringColor,0,y-.001,0,r*.965,.005,24,4);
}
export function tap(s,y,z,p='bronze'){
  s.rod('wrought',[0,y,z-.055],[0,y,z+.029],.064,10);
  s.tube(p,[[0,y,z],[0,y,z+.089],[0,y-.016,z+.124],[0,y-.066,z+.125]],.031,9,.009);
  s.cyl('brass',0,y+.042,z+.071,.017,.061,8);
  s.rod('old',[-.066,y+.077,z+.071],[.066,y+.077,z+.071],.016,7);
}
export function tub(s,r,h,y,options={}){
  let R;
  s.pose([0,y,0],O,t=>{R=cask(t,r,h,options)});
  if(options.tap)tap(s,y+h*.341,R(.34));
  if(options.grips)for(const a of sides)s.pose([a*(R(.676)+.009),y+h*.682,0],[0,a*half,0],b=>{
    b.box('iron',0,0,0,.181,.079,.034);
    loopTube(b,'old',[0,-.047,.044],[.101,0,0],[0,.069,.014],.012,12);
    for(const k of sides)pin(b,k*.061,0,.021,.015);
  });
  return R;
}
export function funnel(s,x,y,z,r,h,p='copper',accent='brass',n=16){
  const k=r*.17;
  s.lathe(x,y,z,[[k,0,p],[k,h*.326],[r*.802,h*.75],[r,h*.874,accent],[r,h],[r*.933,h,p],
    [r*.901,h*.879],[k*.63,h*.36,'bronze'],[k*.63,0],[k,0]],n,{flat:true});
}
export function dipper(s,r,L,p='copper',q='walnut'){
  pot(s,0,0,-r*.5,r,r*.766,p,p==='teak'?'walnut':'old',p==='teak'?'oak':'brass',{foot:.327,mouth:1,belly:.894,thick:.088,n:16});
  s.rod(p,[0,r*.544,r*.232],[0,r*.69,L*.55],r*.135,7,r*.093);
  s.rod(q,[0,r*.69,L*.412],[0,r*.861,L*.86],r*.155,8,r*.193);
  s.rod('old',[0,r*.701,L*.444],[0,r*.716,L*.491],r*.178,8);
  s.ring('brass',0,r*.844,L*.876,r*.219,r*.051,10,4);
}
export function screwPress(s,{w=1.18,d=.846,base=.387,h=1.611,r=.325,travel=.237,table=false,body}={}){
  if(table)plankTable(s,w,d,base,5);
  else{
    for(const k of sides)s.box('bark',k*w*.379,.068,0,.159,.136,d+.16,.011);
    for(const k of sides)s.box('walnut',0,base*.49,d*.356*k,w,.425*base,.146,.013);
    planks(s,0,base,0,w,d,.128,5);
  }
  for(const a of sides){
    const x=(w/2-.094)*a;
    s.box('walnut',x,(h+base)/2,0,.151,h-base,.18,.012);
    for(const y of [base+.081,h-.146]){
      s.box('iron',x,y,0,.163,.118,.208,.008);
      pin(s,x,y,.105,.024);
    }
    s.beam('teak',[x,base+.302,0],[x,base+.018,a*d*.44],.073,.077);
  }
  s.box('teak',0,h-.092,0,w+.114,.184,.214,.013);
  s.box('wrought',0,h-.089,0,.221,.218,.267,.015);
  pin(s,0,h-.083,.14,.023);
  if(body)body(s,r,base);
  slide(s,'press',[0,h-.514,0],[0,-travel,0],t=>{
    t.cyl('teak',0,.05,0,r,.099,20,r,.009);
    t.ring('iron',0,.053,0,r,.016,20,4);
    t.cyl('bronze',0,.115,0,r*.4,.083,12);
    hinge(t,'thread',O,'y',tau*2,u=>{
      u.cyl('dark',0,.542,0,.056,.847,12);
      const thread=range(122,i=>radial(.058,i*tau/12,.163+i*.00618));
      u.tube('old',thread,.012,5);
      u.cyl('iron',0,.971,0,.081,.148,10);
      u.rod('oak',[-.409,.987,0],[.409,.987,0],.029,8);
      for(const k of sides)u.egg('brass',k*.42,.987,0,.046,.046,.045,9,5,true);
    });
  });
}
export function sack(s,r,h,open=true,p='sack'){
  const up=open?.901:.279;
  s.lathe(0,0,0,[[0,0,p],[r*.71,0],[r,.196*h],[r*.926,.556*h],[r*up,.79*h],[r*(up+.092),.965*h,'linen'],
    [r*up,h,p],[r*(up-.078),.911*h,'dark'],[r*.59,.52*h],[0,.414*h]],16,
    {warp:(q,t,a)=>radial(q*(1+.059*sin(a*6+t*.9)+.033*sin(3*a)),a,t*(1+.039*cos(a*4)))});
  if(!open){
    for(const j of [0,1,2])s.ring('rope',0,h*.789+j*.014,0,r*.314,.012,11,5);
    vine(s,'rope',[[0,.818*h,r*.34],[.058,.77*h,r*.551],[.036,.649*h,.91*r]],.01,5);
  }
  const q=(open?.96:.93)*r;
  for(let i=0;i<7;i++)s.rod('dark',[.046,.12*h+i*.047,q*.979],[.017,.12*h+.013+i*.047,q],.005,4);
}
export function bundle(s,rng,n=9,h=.538,shade='mint',down=false){
  for(let j=0;j<n;j++){
    const a=j*tau/n,R=rng(.062,.136);
    const root=radial(.041,a,.008),end=radial(R,a,rng(.71,1.02)*h);
    s.tube('sprout',[root,radial(.026,a,h*.324),end],.006,4);
    for(const b of sides){
      const p=radial(R*.512,a,end[1]*.52),q=radial(R*1.11,a+b*.386,end[1]);
      leaf(s,j%3?shade:'sage',p,q,[.042*cos(a),-.021,-.042*sin(a)],.35);
    }
  }
  for(const j of [-1,0,1])s.ring('rope',0,h*.338+.011*j,0,.04,.007,10,4);
}
export function lids(s,r,h,paint='linen'){
  s.lathe(0,0,0,[[0,h+.008,paint],[r*.73,h+.024],[r*.967,h+.009],[r*1.033,h-.087],[r*1.142,h-.158],[r*1.107,h-.156],[r*.98,h-.009],[0,h]],24,
    {warp:(q,t,a)=>radial(q*(1+.049*sin(9*a)*max(0,h-t)*6),a,t+min(1,max(0,h-t)*7)*.037*sin(8*a))});
  for(const i of [0,1])s.ring('rope',0,h-.073+.015*i,0,r*1.058,.011,20,5);
  loopTube(s,'rope',[.052,h-.05,r*1.06],[.058,.004,0],[0,.029,.021],.009);
  vine(s,'rope',[[0,h-.052,r*1.061],[-.047,h-.135,r*1.092],[-.022,h-.201,r*1.113]],.009,5);
}
