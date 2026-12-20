// FOD-40～42 · 只有器具与蜂产品。蜂箱开盖后垂直抽框，壳、盖和框可分别选取。
import {rest,sides,tau,PI,half,sin,cos,sqrt,row,range,pick,loop,radial,port,X,Y,Z,O,work,hand,goods,hinge,slide,veil,
  post,planks,rails,strap,pin,bolt,spoked,hoop,lip,loopTube,vine,screen,pot,bottle,stoneSlab,panel,seeds} from './kit.mjs';
import {roundStand,funnel,tap} from './pantry.mjs';
function comb(s,columns=9,rows=4,r=.043){
  // 每个六角室由压低的底面与六片折壁构成。巢脾背面保留蜡片。
  const step=sqrt(3)*r;
  s.box('waxDark',0,0,-.013,step*(columns+.28),1.5*r*(rows+.19),.024,.005);
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const x=(i-(columns-1)/2+((j%2)-.5)*.5)*step,y=(j-(rows-1)/2)*r*1.5;
    const at=(k,q,z)=>[x+q*r*sin(k*PI/3),y+q*r*cos(k*PI/3),z];
    const high=(i*7+j*13)%8<3;
    const z=high?.015:.002;
    s.face(high?'wax':(i+j)%2?'waxDark':'comb',range(6,k=>at(k,.827,z)),Z);
    for(let k=0;k<6;k++){
      s.face('comb',[at(k,.827,z),at(k+1,.827,z),at(k+1,.851,.026),at(k,.851,.026)],[-sin((k+.5)*PI/3),-cos((k+.5)*PI/3),.4]);
      s.face(high?'melt':'wax',[at(k,.851,.026),at(k+1,.851,.026),at(k+1,.985,.026),at(k,.985,.026)],Z);
    }
  }
}
function frame(s,full=true){
  for(const k of sides)s.box('teak',k*.392,.223,0,.043,.446,.06,.004);
  s.box('oak',0,.018,0,.77,.036,.061,.003);
  s.box('cut',0,.463,0,.981,.047,.082,.005);
  for(const k of sides)bolt(s,k*.391,.488,0,.008);
  for(let j=0;j<4;j++)s.rod('tin',[-.384,.11+.082*j,0],[.384,.11+.082*j,0],.003,4);
  if(full)s.pose([0,.237,0],O,b=>comb(b,9,5,.043));
}
function hive(s){
  for(const k of sides){
    s.box('dark',k*.373,.071,0,.158,.142,.816,.011);
    s.box('walnut',k*.373,.222,0,.141,.204,.685,.009);
    s.box('iron',k*.374,.277,0,.148,.052,.701,.005);
  }
  planks(s,0,.357,0,1.115,.896,.073,5);
  for(const a of sides){
    s.box('walnut',a*.514,.661,0,.094,.599,.807,.007);
    s.box('teak',a*.471,.866,0,.069,.076,.662,.006);
    for(let j=0;j<5;j++)s.box(j%2?'teak':'oak',0,.45+.111*j,a*.368,.971,.104,.076,.006);
    for(const k of sides)strap(s,a*.456,.719,k*.409,.063,.303,.027);
    s.rod('old',[a*.42,.994,-.427],[a*.282,.994,-.427],.029,9);
  }
  s.box('trench',0,.347,.516,.623,.049,.254,.005);
  for(const a of sides)s.box('teak',a*.329,.378,.367,.314,.056,.075,.004);
  for(const j of [-2,-1,1,2])s.pose([0,.464,j*.116],O,t=>frame(t,false));
  slide(s,'frame',[0,.464,0],[0,.572,0],t=>frame(t),{requires:'lid'});
  hinge(s,'lid',[0,.994,-.427],'x',-PI*.581,t=>{
    planks(t,0,.064,.427,1.226,.917,.061,5);
    for(const a of sides){
      t.box('wrought',a*.559,.079,.427,.053,.056,.936,.006);
      t.box('tide',0,.035,.427+a*.459,1.247,.089,.043,.005);
      for(const j of sides)bolt(t,a*.556,.108,.427+j*.361,.014);
    }
    loopTube(t,'brass',[0,.092,.886],[.096,0,0],[0,.051,.014],.014,12);
  });
  return work([0,.956,.192],'双足底座。先开盖再抽中框，合盖时先收框。无生物模型。',{inside:port([0,.464,0],Y),bar:port([0,.487,0],Y,{parent:'frame'}),pull:port([0,.092,.883],Z,{parent:'lid'})});
}
function stand(s){
  for(const a of sides){
    s.box('dark',a*.471,.047,0,.132,.094,.769,.007);
    post(s,a*.471,0,1.106,.096);
    s.beam('teak',[a*.467,.107,-.326],[a*.467,.572,0],.068,.078);
    s.box('oak',a*.472,1.057,0,.101,.067,.523,.003);
    s.box('old',a*.473,1.094,.027,.099,.012,.08,.002);
  }
  s.box('walnut',0,.263,0,1.029,.104,.086);
  s.box('tide',0,.474,0,1.089,.052,.605,.008);
  rails(s,0,.527,0,1.112,.639,.089,.043,['old','bronze']);
  return work([0,.5,.24],'两侧上沿承接巢框伸出的横条，下面接滴盘。',{frame:port([0,.6665,.027],Y),drip:port([0,.501,.021],Y)});
}
function extractor(s){
  roundStand(s,.464,.303,3);
  s.lathe(0,.302,0,[[0,0,'bronze'],[.451,0,'copper'],[.474,.036],[.467,.764,'brass'],[.475,.783],[.449,.798,'bronze'],[.437,.769],[.432,.047],[0,.047]],22);
  for(const y of [.395,.963])hoop(s,.472,y,.054,22,'iron',7);
  tap(s,.419,.471);
  s.box('iron',0,1.131,0,1.044,.064,.094,.005);
  hinge(s,'spin',[0,.37,0],'y',tau,t=>{
    t.cyl('steel',0,.425,0,.028,.9,10);
    for(const a of sides){
      t.box('old',0,.406,a*.221,.537,.516,.036,.008);
      for(let j=-3;j<=3;j++)t.box('brass',j*.065,.413,a*.249,.014,.543,.026,.003);
    }
    for(const y of [.173,.666])t.box('iron',0,y,0,.069,.037,.534,.003);
    t.box('bronze',.137,.868,0,.358,.041,.039,.006);
    t.cyl('oak',.283,.946,0,.031,.163,8);
  });
  return work([0,1.104,.206],'三脚托铜筒，摇柄与转笼同轴。下阀向南。',{handle:port([.283,.985,0],Y,{parent:'spin'}),valve:port([0,.353,.593],[0,-1,0])});
}
function filter(s){
  for(const a of sides){
    s.box('dark',a*.441,.047,0,.158,.094,.701,.008);
    post(s,a*.439,0,1.124,.102);
    s.beam('teak',[a*.443,.133,.27],[a*.443,.564,0],.066,.081);
    s.box('teak',a*.37,1.011,0,.207,.074,.137,.005);
  }
  planks(s,0,.357,0,.906,.592,.078,4);
  funnel(s,0,.705,0,.327,.369,'copper','brass');
  screen(s,.292,1.039,15,'tin',.004,.018);
  s.ring('wrought',0,1.024,0,.331,.021,20,4);
  return work([0,.357,.083],'高位铜斗和内筛，滤蜜瓶放在下层木面，前面空出取放位。',{bottle:port([0,.357,0],Y),filter:port([0,1.065,0],Y)});
}
function tools(s,i){
  if(i===1){frame(s,false);return hand([0,.472,0],'空框四条穿丝，中部可嵌同系列蜜脾。',{comb:port([0,.237,0]),bottom:port([0,0,0],Y)})}
  if(i===2){
    s.tile('steel',[[-.139,-.156],[.139,-.156],[.076,.019],[-.076,.019]],.021,.017);
    row(12,.273,(x,j,w)=>s.box('edge',x,.021,-.162,w-.004,.013,.029,.002));
    s.rod('old',[0,.026,-.008],[0,.032,.094],.023,8);
    s.rod('teak',[0,.034,.067],[0,.036,.237],.029,9,.034);
    return hand([0,.034,.176],'扇形割蜡板，短柄有铜套。');
  }
  if(i===3){
    s.lathe(0,0,0,[[0,0,'wrought'],[.096,0,'iron'],[.114,.028],[.114,.251,'bronze'],[.126,.28],[.079,.326],[.053,.351],[0,.355]],12);
    for(const h of [.036,.231])s.ring('old',0,h,0,.119,.009,14,4);
    s.tube('tin',[[0,.33,0],[.043,.392,0],[.174,.446,0]],[.052,.047,.028],9,.009);
    for(let j=0;j<5;j++)s.box(j%2?'red':'bark',-.125-j*.018,.153,0,.026,.159+.017*j,.127,.008);
    s.box('walnut',-.217,.157,0,.031,.272,.151,.008);
    return hand([-.216,.159,0],'烟壶与侧风囊连成一件，无烟焰或照度。');
  }
  s.rod('walnut',[0,.036,-.277],[0,.036,.313],.022,8,.017);
  s.box('teak',0,.027,-.147,.071,.053,.301,.005);
  row(16,.291,(z,i)=>s.rod(i%3?'sack':'linen',[.026,.026,z],[.154,.021,z-.012],.01,5,.007),-.147);
  return hand([0,.033,.211],'长柄侧刷，软毛朝 +X，静置收纳。');
}
function stock(s,i,rng){
  if(i===1){comb(s,9,5,.043);return goods([0,.119,.014],'蜡脾正面六角深室，背面平蜡托片。装框时按中心对齐。','在制',{center:port(O,Z)})}
  if(i===2){
    for(let j=0;j<3;j++)s.pose([.012*j,.044+j*.086,0],[0,j*.159,0],t=>{
      t.box(j%2?'wax':'comb',0,0,0,.331,.088,.171,.014);
      for(const k of sides)t.box('melt',k*.131,.043,0,.009,.004,.128,.002);
    });
    return goods([0,.252,0],'三块凝蜡错层，保留模边。','成品');
  }
  if(i===3){
    bottle(s,0,0,0,.122,.331,'whiteGlass','honeyJam','wax');
    s.cyl('wax',0,.307,0,.072,.042,10);
    for(const k of sides)s.egg('comb',k*.038,.285,.049,.011,.039,.013,6,4);
    return goods([0,.298,0],'玻璃蜜瓶，蜂蜡封口有两道凝滴。','成品');
  }
  for(let j=0;j<4;j++)rest(s,t=>t.pose([rng(-.14,.144),0,rng(-.096,.092)],[-half+.16*j,0,j*.476],b=>comb(b,2+j%2,2,.026)));
  seeds(s,rng,['wax','comb','melt'],0,0,0,.23,.18,29,.026);
  return goods([0,.076,0],'断脾截面混少量碎蜡，均为静物。','余料');
}
export function apiary(s,code,i,rng){return code===40?[hive,stand,extractor,filter][i-1](s):code===41?tools(s,i):stock(s,i,rng)}
