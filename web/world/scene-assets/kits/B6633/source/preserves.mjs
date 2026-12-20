// FOD-22～24 · 果肉、糖胶与厚玻璃各自成层。留白签只用在罐身。
import {sides,PI,tau,half,sin,cos,row,range,pick,loop,radial,port,O,X,Y,Z,work,hand,goods,hinge,slide,veil,planks,post,
  plankTable,rails,strap,pin,bolt,lip,loopTube,vine,leaf,pot,seeds,oval,trough,flatTray} from './kit.mjs';
import {shelf,roundStand,liquid,funnel,dipper} from './pantry.mjs';
function fruit(s,x,y,z,r,p='beet',stem=true){
  s.egg(p,x,y,z,r,r*.925,r*.944,10,6);
  if(stem){
    s.rod('bark',[x,y+r*.81,z],[x+.018,y+r*1.35,z],r*.064,5);
    leaf(s,'cedar',[x,y+r,z],[x+r*.887,y+r*1.29,z-.017],[.012,.01,r*.273]);
  }
}
function brewPot(s,rng){
  roundStand(s,.49,.338,3);
  s.lathe(0,.319,0,[[0,0,'bronze'],[.276,0,'copper'],[.427,.13],[.509,.39],[.549,.521,'brass'],[.554,.563],[.514,.563,'old'],[.49,.401],[.401,.15],[.27,.038],[0,.038]],24);
  for(const a of sides)s.pose([a*.503,.764,0],[0,a*half,0],t=>{
    t.box('bronze',0,0,0,.161,.113,.046,.008);
    loopTube(t,'brass',[0,.042,.071],[.131,0,0],[0,.062,.079],.025,12);
    for(const k of sides)pin(t,.051*k,0,.026,.02);
  });
  veil(s,'jam',t=>{
    liquid(t,.453,.702,'tea','stock');
    t.cyl('cherryJam',0,.724,0,.464,.038,24);
    for(let j=0;j<21;j++)fruit(t,...radial(rng(.076,.407),rng(0,tau),.736),rng(.022,.059),j%2?'beetLight':'peel',false);
  });
  return work([0,.877,.29],'三脚支座承铜锅，双耳提起，锅内果肉可单独撤清。',{stir:port([0,.744,0],Y)});
}
function crush(s){
  plankTable(s,1.685,.929,.771,5);
  s.box('cut',-.396,.792,0,.649,.042,.703,.006);
  pot(s,.313,.771,0,.364,.279,'granite','ashlar','grit',{mouth:1,belly:.941,foot:.696,thick:.157,n:14});
  for(const a of sides){
    s.box('old',a*.678,.825,-.372,.068,.108,.102);
    s.rod('bronze',[a*.677,.856,-.343],[a*.677,1.088,-.343],.021,8);
  }
  s.rod('brass',[-.697,1.088,-.344],[.697,1.088,-.344],.023,8);
  return work([-.391,.813,0],'左侧备果，右侧石臼，木架后沿可搁柄。',{mortar:port([.313,.821,0],Y),fruit:port([-.396,.813,0],Y)});
}
function sugarFilter(s){
  plankTable(s,1.115,.883,.603,4);
  for(const a of sides){
    s.box('walnut',a*.419,1.061,0,.094,.937,.093,.008);
    s.beam('teak',[a*.419,.621,a*.31],[a*.419,.943,0],.074,.073);
    s.box('bronze',a*.42,1.413,0,.103,.098,.109,.005);
    pin(s,a*.419,1.419,.062,.014);
    s.rod('old',[a*.419,1.396,0],[a*.303,1.396,0],.027,7);
  }
  s.ring('bronze',0,1.396,0,.309,.026,20,6);
  veil(s,'filter',b=>{
    funnel(b,0,.939,0,.287,.476,'linen','sack');
    for(const j of [0,1])b.ring('rope',0,1.36+.014*j,0,.296,.01,20,4);
    b.egg('cherryJam',0,.928,0,.021,.037,.021,9,6);
  });
  return work([0,.603,.186],'两侧托臂承滤袋，滴口下方留出小罐高度。',{jar:port([0,.603,0],Y),strainer:port([0,1.414,0],Y)});
}
function bottleShelf(s){
  shelf(s,1.56,.572,[.24,.691,1.149],'teak',{cross:true});
  for(const y of [.24,.691,1.149]){
    for(const a of sides)s.box('old',0,y+.036,a*.209,1.314,.052,.023,.003);
    row(5,1.277,(x,i)=>s.ring('bark',x,y+.007,0,.109,.009,14,4));
  }
  return work([0,.691,0],'浅架上下三层，圆圈限位，瓶签面向 +Z。',{jar:port([-.2554,.691,0],Y),jar2:port([.2554,.691,0],Y)});
}
function tools(s,i){
  if(i===1){
    for(const a of sides){
      const y=.051+a*.016;
      loopTube(s,'bronze',[a*.053,y,.107],[.034,0,0],[0,0,.063],.009,12,5);
      s.rod('iron',[a*.043,y,.067],[-a*.039,y,-.087],.011,6);
      s.rod('old',[-a*.039,y,-.083],[-a*.033,y,-.126],.012,7);
    }
    s.ring('brass',.034,.035,-.127,.035,.009,12,4);
    s.cyl('steel',-.033,.04,-.128,.009,.064,6);
    bolt(s,0,.083,-.013,.015);
    return hand([0,.056,.1],'两只指环与顶针、托核圈分开，按平放姿态取用。');
  }
  if(i===2){
    s.lathe(0,0,0,[[0,0,'teak'],[.083,0,'oak'],[.096,.025],[.072,.101,'walnut'],[.037,.171],[.03,.381,'oak'],[.047,.414],[.044,.464],[0,.475]],12,{flat:true});
    for(const y of [.102,.38])s.ring('bronze',0,y,0,y>.2?.036:.072,.009,12,4);
    return hand([0,.339,0],'宽圆底压面，竖柄在石臼上方。');
  }
  if(i===3){dipper(s,.081,.719,'teak','oak');return hand([0,.069,.487],'木匙长柄，勺腹深色。')}
  funnel(s,0,0,0,.124,.181,'bone','tide',18);
  s.ring('tide',0,.077,0,.042,.009,12,4);
  return hand([.118,.165,0],'厚釉短漏口，压在瓶口外沿。');
}
function jar(s){
  veil(s,'glass',t=>{
    t.lathe(0,0,0,[[0,0,'whiteGlass'],[.085,0],[.103,.021],[.103,.173],[.09,.193],[.082,.197],
      [.082,.214],[.09,.223],[.09,.239],[.071,.239],[.069,.196],[.094,.171],[.094,.029],[.082,.014],[0,.014]],20);
  });
  veil(s,'pulp',t=>{
    t.cyl('berry',0,.089,0,.091,.143,20);
    loop(14,(a,j)=>fruit(t,...radial(.07,a,.052+(j%4)*.028),.021,j%2?'beetLight':'peel',false));
    t.cyl('cherryJam',0,.16,0,.088,.021,20);
  });
  veil(s,'cork',t=>{
    t.cyl('sack',0,.234,0,.068,.04,14);
    t.cyl('wax',0,.254,0,.091,.024,16,.088,.004);
    t.ring('rope',0,.207,0,.083,.006,16,5);
  });
  veil(s,'label',t=>{
    for(let k=0;k<8;k++){
      const a=-.704+.176*k,b=a+.176;
      t.face('linen',[radial(.105,a,.061),radial(.105,b,.061),radial(.105,b,.139),radial(.105,a,.139)],Z);
    }
  });
}
function stock(s,i,rng){
  if(i===1){
    pot(s,0,0,0,.289,.071,'bone','trench','tide',{foot:.668,belly:.894,mouth:1});
    loop(6,(a,j)=>{
      const [x,y,z]=radial(.154,a,.103);
      fruit(s,x,y,z,.069,j%2?'peel':'paste',false);
      s.egg('turnip',x+.007,.151,z,.046,.027,.038,9,4);
    });
    fruit(s,0,.142,0,.085,'carrotLight',false);
    return goods([.279,.061,0],'削去部分果皮，切面成块摆在浅釉盘上。');
  }
  if(i===2){
    trough(s,0,0,0,.416,.318,.139,'teak',.022);
    for(let j=0;j<24;j++)s.pose([.082*(j%4-1.5),.057+.066*Math.floor(j/12),.082*(Math.floor(j/4)%3-1)],[.017,j*.014,.03],
      t=>t.box(j%4?'fresh':'saltRock',0,0,0,.071,.067,.071,.006));
    return goods([0,.126,.151],'两层方糖与深色木匣分色。');
  }
  if(i===3){jar(s);return goods([0,.22,0],'玻璃内外壁、果肉层、封口和留白标签可分别移除。','成品',{lip:port([0,.239,0],Y)})}
  for(let j=0;j<3;j++){
    const q=j+1;
    const fn=(k,h)=>[.15*(j-1)+(.067-.0011*k)*sin(k*.44+q),.023+k*.0024+h,.057*cos(k*.44+q)+j*.049];
    for(let k=0;k<24;k++)for(const a of sides)s.face(a===1?j%2?'carrot':'peel':'turnip',[fn(k,0),fn(k+1,0),fn(k+1,.035),fn(k,.035)],[a*sin(k*.44+q),0,a*cos(k*.44+q)]);
  }
  return goods([0,.063,.043],'三条外皮卷屑，内外材质不同。','余料');
}
export function preserves(s,code,i,rng){return code===22?[brewPot,crush,sugarFilter,bottleShelf][i-1](s,rng):code===23?tools(s,i):stock(s,i,rng)}
