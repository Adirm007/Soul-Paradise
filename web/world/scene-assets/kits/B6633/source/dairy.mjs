// FOD-16～18 · 凝乳、压榨和陈化。外皮包住截面，气孔在切面内形成凹陷。
import {sides,PI,tau,half,sin,cos,abs,range,pick,radial,row,loop,port,O,X,Y,Z,work,hand,goods,hinge,veil,
  rails,planks,plankTable,post,pin,strap,bolt,stoneSlab,panel,loopTube,vine,screen,seeds,pot,lip} from './kit.mjs';
import {shelf,roundStand,liquid,screwPress} from './pantry.mjs';
function milkVat(s,rng){
  roundStand(s,.53,.326);
  pot(s,0,.326,0,.563,.602,'milk','pool','trench',{foot:.711,belly:1,mouth:.916,thick:.069,n:24});
  lip(s,.533,.596,'tide',24,.014);
  for(const a of sides)loopTube(s,'trench',[a*.55,.771,0],[.101,.068,0],[0,0,.13],.031,14,6);
  veil(s,'whey',t=>{
    liquid(t,.458,.836,'cream','oil');
    for(let j=0;j<15;j++){
      const pt=radial(rng(.041,.409),rng(0,tau),.837);
      t.pose(pt,[.09,rng(0,tau),.11],b=>b.box('curd',0,0,0,.05,.028,.067,.006));
    }
  });
  return work([0,.928,.211],'白釉容器内收，双耳提起，凝乳与乳清层可撤。',{surface:port([0,.837,0],Y)});
}
function drainBed(s){
  plankTable(s,1.712,.99,.66,6);
  s.box('pool',0,.701,0,1.537,.082,.857,.009);
  rails(s,0,.797,0,1.591,.913,.144,.054,['tide','trench']);
  row(14,1.446,(x,i,w)=>s.box(i%2?'cut':'oak',x,.839,0,w-.026,.058,.798,.005));
  for(const a of sides){
    s.box('bone',a*.375,.805,.472,.079,.093,.068);
    s.tube('tide',[[a*.375,.765,.412],[a*.375,.765,.537],[a*.375,.694,.582]],.033,9,.009);
  }
  return work([0,.868,.131],'横向沥床在釉盘上方，两处出水口朝南。',{cloth:port([-.38,.868,.043],Y),mold:port([.357,.868,-.056],Y)});
}
function cheesePress(s){
  screwPress(s,{w:1.14,d:.919,base:.423,h:1.572,r:.264,travel:.284,body(t,r,y){
    t.cyl('tide',0,y+.044,0,.406,.088,20);
    t.ring('bone',0,y+.093,0,.393,.021,22,5);
    t.lathe(0,y+.09,0,[[.347,0,'teak'],[.346,.237,'cut'],[.313,.245,'oak'],[.305,0],[.347,0]],16,{flat:true});
    for(const j of [.141,.281])t.ring('iron',0,y+j,0,.346,.015,16,4);
  }});
  return work([0,.753,.316],'木架下有收液盘。压板行程内给酪布与乳块留位置。',{mold:port([0,.513,0],Y),lever:port([.42,.987,0],X,{parent:'thread'})});
}
function aging(s){
  shelf(s,1.923,.923,[.19,.62,1.052,1.486,1.918],'bark',{cross:true});
  for(const a of sides)for(const y of [.19,.62,1.052,1.486,1.918]){
    s.box('cut',0,y-.025,a*.411,1.731,.027,.032,.004);
    for(const k of sides)pin(s,k*.762,y-.021,a*.437,.014,a);
  }
  return work([0,1.052,.268],'前沿无栏，背面十字斜撑。整轮沿 +Z 取出和翻面。',{wheel:port([-.451,1.052,0],Y),next:port([.408,1.052,0],Y),low:port([0,.62,0],Y)});
}
function tools(s,i){
  if(i===1){
    s.rod('teak',[0,.02,-.169],[0,.023,.637],.026,8,.021);
    for(const a of sides)s.box('oak',a*.052,.019,-.194,.067,.038,.305,.009);
    for(const z of [-.256,-.096])s.box('walnut',0,.039,z,.174,.021,.026,.003);
    s.rod('dark',[-.086,.023,.623],[.086,.023,.623],.026,8);
    return hand([0,.027,.584],'长柄留在缸外，桨板间留泄流口。');
  }
  if(i===2){
    rails(s,0,.018,0,.427,.477,.036,.028,['teak','oak']);
    for(let j=-3;j<=3;j++){
      s.rod('tin',[j*.05,.014,-.218],[j*.05,.014,.218],.004,5);
      s.rod('silver',[-.192,.021,j*.055],[.192,.021,j*.055],.003,5);
    }
    s.box('walnut',0,.018,.303,.073,.039,.159,.005);
    return hand([0,.022,.332],'矩形张线格架，木柄向正面。');
  }
  if(i===3){
    s.lathe(0,0,0,[[0,0,'linen'],[.092,0],[.166,.092],[.138,.203],[.048,.297],[.034,.327],[.076,.408],[.043,.404,'sack'],[0,.353]],16,
      {warp:(r,y,a)=>radial(r*(1+.106*cos(a*7+y*4)),a,y*(1+.021*sin(a*6)))});
    for(let j=0;j<3;j++)s.ring('rope',0,.295+.012*j,0,.053-j*.004,.009,12,4);
    loopTube(s,'sack',[0,.413,0],[.042,0,0],[0,.096,0],.009,13);
    return hand([0,.51,0],'闭底布袋与高位挂绳可整体提起。');
  }
  for(const y of [.021,.17])s.ring('teak',0,y,0,.219,.018,22,5);
  loop(28,(a,j)=>s.pose(radial(.213,a,.092),[0,a,0],b=>b.box(j%2?'cut':'oak',0,0,0,.038,.173,.023,.003)));
  screen(s,.205,.019,12,'sack',.004);
  return hand([.215,.172,0],'透水圆模，竖条有间隙，底部另织网。');
}
function wedge(s){
  // 侧切面用 ShapeUtils 三角化，孔口内壁与凹底分色，外皮只在圆弧和顶底。
  const h=.156,r=.275,w=.59,z=-.135;
  const rim=a=>[r*sin(a),r*cos(a)+z];
  s.tile('rind',[[0,z],...range(13,j=>rim(-w+2*w*j/12))],h-.011,.022);
  s.tile('rind',[[0,z],...range(13,j=>rim(-w+2*w*j/12))],.01,.02);
  for(let j=0;j<12;j++){
    const a=rim(-w+2*w*j/12),b=rim(-w+2*w*(j+1)/12);
    s.face('rind',[[a[0],0,a[1]],[b[0],0,b[1]],[b[0],h,b[1]],[a[0],h,a[1]]],[0,0,1],null,j%3?.97:1.07);
  }
  for(const k of sides)s.pose([0,0,z],[0,k*w-half,0],b=>{
    const holes=[[.067,.059,.016],[.136,.101,.023],[.216,.066,.029],[.249,.112,.009],[.107,.042,.008]];
    const xy=[[0,.02],[r,.02],[r,.134],[0,.134]];
    cavity(b,'curd',xy,0,holes.map(([x,y,r])=>[x,y,r,.85*r]),-k);
  });
}
import {cavity} from './kit.mjs';
function stock(s,i,rng){
  if(i===1){
    for(let j=0;j<18;j++){
      const x=(j%5-2)*.069,z=(Math.floor(j/5)-1.5)*.063;
      s.pose([x+rng(-.006,.006),.036,z],[rng(-.173,.174),rng(-.256,.213),.02],t=>t.box(j%2?'curd':'fresh',0,0,0,.062,rng(.051,.081),.056,.011));
    }
    return goods([0,.071,0],'分切小块不等高，未压制。','在制');
  }
  if(i===2){
    pot(s,0,0,0,.229,.11,'bone','pool','trench',{mouth:1,belly:.921});
    liquid(s,.191,.086,'oil','cream');
    return goods([.206,.104,0],'浅色乳清与厚釉盘壁分层。','在制');
  }
  if(i===3){
    s.cyl('rind',0,.093,0,.299,.186,24,.296,.016);
    for(const y of [.043,.145])s.ring('comb',0,y,0,.297,.004,24,4);
    s.cyl('grainGold',0,.185,0,.249,.004,24);
    for(let j=0;j<23;j++){
      const [x,y,z]=radial(rng(.034,.224),rng(0,tau),.187);
      s.cyl(j%3?'rind':'comb',x,y,z,rng(.003,.011),.0017,6);
    }
    return goods([0,.174,.225],'整轮橙黄外皮有两条压制浅痕。','成品');
  }
  wedge(s);return goods([0,.142,.062],'弧面外皮、浅黄切面和两侧十处凹孔分开成形。','成品');
}
export function dairy(s,code,i,rng){return code===16?[milkVat,drainBed,cheesePress,aging][i-1](s,rng):code===17?tools(s,i):stock(s,i,rng)}
