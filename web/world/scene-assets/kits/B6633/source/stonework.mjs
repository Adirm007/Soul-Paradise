// KIL-25～27 · 粗凿面、修过的平面与磨光的植物浮雕分开做。
import {rest,sides,tau,half,PI,sin,cos,range,row,loop,radial,pick,O,X,Y,Z,port,hand,work,goods,hinge,veil,
  planks,post,strap,pin,lip,bolt,stoneSlab,panel,loopTube,arc,vine,leaf,seeds,oval} from './kit.mjs';
import {scroll} from './borders.mjs';
function turntable(s){
  stoneSlab(s,'slate',0,.058,0,.884,.116,.884,.129);
  s.lathe(0,0,0,[[0,.114,'granite'],[.389,.114],[.38,.196,'grit'],[.295,.241],[.223,.514,'ashlar'],[.303,.573],[.324,.638],[0,.638]],10,{flat:true});
  for(const y of [.187,.592])s.ring('iron',0,y,0,y>.4?.316:.377,.022,10,5);
  s.cyl('bronze',0,.651,0,.28,.068,16);
  hinge(s,'turn',[0,.714,0],'y',tau,b=>{
    b.cyl('wrought',0,0,0,.467,.077,16,.452,.009);
    b.cyl('lime',0,.081,0,.482,.104,16,.481,.011);
    loop(8,(a,i)=>{
      b.pose(radial(.45,a),[0,a,0],t=>{
        pin(t,0,0,.009,.018);if(i%2===0)t.box('slate',0,.128,-.016,.019,.011,.095,.002);
      });
    });
    for(const k of sides)b.box(k===1?'oak':'teak',k*.202,.157,0,.093,.048,.603,.006);
  });
  return work([0,.895,0],'八角石脚与铜轴承重。两根垫木托坯，转台带着石料绕竖轴旋转。',{stock:port([0,.181,0],Y,{parent:'turn'}),handle:port([0,0,.465],Z,{parent:'turn'})});
}
function horse(s){
  for(const k of sides){
    for(const a of sides){
      s.beam('walnut',[k*.593,.03,a*.36],[k*.531,.642,a*.116],.118,.117,.01);
      s.box('bark',k*.59,.042,a*.354,.186,.084,.192,.006);
      s.box('iron',k*.588,.082,a*.331,.154,.046,.168);
    }
    s.box('teak',k*.571,.231,0,.117,.091,.659,.008);
    s.box('walnut',k*.541,.62,0,.158,.143,.528,.012);
    strap(s,k*.541,.623,.268,.083,.145);
    s.box('teak',0,.703,k*.124,1.533,.139,.178,.011);
    s.box('cut',0,.793,k*.124,1.464,.041,.161,.006);
    if(k>0)s.box('dark',0,.27,0,1.338,.107,.111);
    for(const a of sides)s.beam('bark',[k*.18,.302,0],[k*.519,.583,a*.094],.071,.072);
  }
  return work([0,.8135,0],'四脚外张，垫料压在双梁上。正面两撑之间留空。',{left:port([-.468,.8135,0],Y),right:port([.468,.8135,0],Y)});
}
function sled(s){
  for(const a of sides){
    s.box('dark',0,.087,a*.32,2.006,.174,.163,.019);
    s.box('iron',0,.188,a*.32,1.957,.035,.08,.004);
    s.box('teak',a*.849,.068,0,.097,.109,.657);
    for(const b of sides)pin(s,a*.79,.103,b*.399,.021,b);
  }
  row(8,1.73,(x,i)=>{
    s.rod(i%2?'oak':'walnut',[x,.259,-.412],[x,.259,.412],.059,10);
    for(const a of sides)s.rod('bronze',[x,.259,.395*a],[x,.259,.433*a],.04,8);
  });
  slideBoard(s);
  return work([-.235,.397,0],'双橇落地，台板沿滚子横移 0.47。托盘中心随行。',{cargo:port([0,.079,0],Y,{parent:'carriage'})});
}
function slideBoard(s){
  s.layer('carriage',[-.235,.318,0],t=>{
    planks(t,0,.079,0,1.12,.787,.079,4);
    for(const k of sides)t.box('wrought',k*.506,.056,0,.051,.121,.795,.006);
    loopTube(t,'bronze',[.563,.051,0],[.078,0,0],[0,0,.113],.012,12,5);
  },O,{motion:{channel:'carriage',from:[-.235,.318,0],to:[.235,.318,0]}});
}
function settling(s){
  stoneSlab(s,'granite',0,.064,0,1.49,.128,.909,.071);
  for(const a of sides){
    s.box('ashlar',0,.293,a*.397,1.488,.34,.102,.012);
    s.box('grit',0,.463,a*.394,1.492,.054,.131,.01);
    s.box('stone',a*.68,.289,0,.122,.334,.699,.01);
  }
  s.box('grit',.228,.279,0,.084,.34,.714,.006);
  veil(s,'wash',t=>{
    t.box('slipWet',-.218,.248,0,.797,.242,.678,.006);
    t.box('lees',.441,.221,0,.332,.186,.672,.004);
    for(const a of sides)t.egg('chalk',.437,.312,a*.116,.123,.036,.156,8,4,true);
  });
  s.tube('copper',[[.622,.303,.12],[.802,.303,.12],[.834,.25,.12]],.046,10,.012);
  return work([-.194,.369,.125],'双池落地，深水与积粉以挡石分开，液面可撤。',{sediment:port([.43,.335,0],Y),drain:port([.834,.25,.12],[0,-1,0])});
}
export function mallet(s,metal=false){
  const p=metal?'iron':'teak';
  s.rod('walnut',[0,.067,-.166],[0,.045,.289],.032,8,.023);
  s.rod('sack',[0,.054,.125],[0,.045,.282],.029,7,.027);
  for(const k of sides){
    s.rod(p,[0,.079,-.128],[k*.125,.079,-.128],.077,metal?6:10,.07);
    s.rod(metal?'steel':'cut',[k*.121,.079,-.128],[k*.136,.079,-.128],.072,metal?6:10,.069);
    s.rod('wrought',[k*.083,.079,-.128],[k*.106,.079,-.128],.078,9);
    if(metal)for(let i=-2;i<=2;i++)s.box('edge',k*.14,.079,-.128+i*.021,.017,.085,.008,.002);
  }
  s.box('old',0,.157,-.127,.041,.009,.026,.002);
}
function tools(s,i){
  if(i===1){
    s.rod('iron',[0,.026,-.118],[0,.026,.146],.021,7,.025);
    s.rod('steel',[0,.026,.138],[0,.026,.166],.031,8,.028);
    s.tile('steel',[[-.041,-.184],[.041,-.184],[.02,-.094],[-.02,-.094]],.021,.025);
    s.box('edge',0,.019,-.185,.085,.014,.009,.002);
    for(const y of [.012,.023,.034])s.rod('wrought',[-.015,y,.022],[.014,y,.022],.006,5);
    return hand([0,.026,.051],'平口朝 −Z，柄尾有敲击磨面。');
  }
  if(i===2){mallet(s);return hand([0,.051,.222],'槌面短端向左右，铁带箍在木锤头两端。')}
  if(i===3){
    s.pose(O,[-half,0,0],t=>{for(let j=0;j<11;j++){
      const a=.19+j*.251,b=a+.251,f=(r,q)=>[r*cos(q),r*sin(q)];
      panel(t,j%2?'oak':'teak',[f(.249,a),f(.361,a),f(.361,b),f(.249,b)],.018,.036);
      t.rod('dark',[...f(.249,a),.037],[...f(j%3?.284:.316,a),.037],.004,4);
    }});
    s.box('walnut',0,.018,-.078,.637,.036,.046,.004);
    return hand([0,.033,-.077],'弧边可贴石坯，刻口只用短线。');
  }
  for(const a of sides){
    const y=a<0?.014:.039;
    vine(s,a===1?'bronze':'iron',[[a*.052,y,.19],[0,y,.119],[a*.121,y,.038],[a*.151,y,-.112],[a*.081,y,-.199]],[.018,.009],6,14);
    s.rod('edge',[a*.081,y,-.199],[a*.069,y,-.209],.01,6,.005);
  }
  bolt(s,0,.059,.119,.023);
  return hand([0,.04,.119],'两臂有高差，铆心可夹持，量口留空。');
}
function stock(s,i,rng){
  if(i===1){
    stoneSlab(s,'ashlar',0,.115,0,.529,.23,.438,.052);
    for(const a of sides)for(let j=0;j<6;j++){
      const x=(j-2.5)*.079;
      oval(s,j%2?'stone':'granite',[x,rng(.113,.154),a*.181],[.068,.134,rng(.049,.081)],[.091,.211,.21],6);
    }
    stoneSlab(s,'grit',0,.23,0,.476,.053,.412,.076);
    for(let j=0;j<7;j++)s.pose([-.171+j*.052,.257,-.042],[0,.45,0],a=>a.box('granite',0,0,0,.009,.006,.198,.002));
    return goods([0,.26,0],'粗凿坯，有崩口、未平外皮和一排凿槽。');
  }
  if(i===2){
    stoneSlab(s,'stone',0,.046,0,.584,.092,.455,.052);
    stoneSlab(s,'grit',0,.098,0,.533,.024,.399,.032);
    s.pose([0,.111,.177],[-half,0,0],t=>{
      scroll(t,0,0,0,.219,.311,'veinLime');
      leaf(t,'veinChalk',[0,.028,.01],[0,.321,.017],[.067,.004,.019],.197);
      vine(t,'veinLime',[[0,.018,.009],[-.012,.142,.041],[0,.258,.033]],[.014,.005],5);
    });
    return goods([0,.105,.205],'底坯粗凿、内场修平、卷叶磨光。磨亮叶脊高于底板，无人物、家徽或文字。','成品');
  }
  if(i===3){
    s.lathe(0,0,0,[[0,0,'ashlar'],[.161,0],[.229,.089,'grit'],[.241,.117],[.214,.124,'stone'],[.167,.029],[0,.024]],15);
    s.egg('chalk',0,.059,0,.193,.064,.184,13,5,true);
    seeds(s,rng,['saltRock','fresh','pumice'],0,.05,0,.17,.17,23,.014);
    return goods([.227,.119,0],'浅盆和沉粉，收在实底上。','余料');
  }
  for(let j=0;j<12;j++){
    const x=rng(-.24,.24),z=rng(-.154,.161),q=rng(.043,.127);
    rest(s,b=>oval(b,pick(['ashlar','granite','lime','stone'],j),[x,0,z],[q,q*.53,q*.73],[rng(-.2,.18),j,.231],5));
  }
  return goods([0,.073,0],'粗面边角散放，保留扁平断口。','废料');
}
export function stonework(s,code,i,rng){
  if(code===25)return [turntable,horse,sled,settling][i-1](s);
  return code===26?tools(s,i):stock(s,i,rng);
}
