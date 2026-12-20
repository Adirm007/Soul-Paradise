// FOD-13～15 · 复用 OBJ-08 分片木桶的收分和湿带，液面可换。
import {sides,PI,tau,half,sin,cos,row,range,loop,pick,radial,port,O,X,Y,Z,work,hand,goods,hinge,veil,
  planks,post,rails,strap,pin,bolt,stoneSlab,panel,loopTube,vine,oval,seeds,basket,bottle,hoop} from './kit.mjs';
import {roundStand,tub,screwPress,liquid,funnel,dipper} from './pantry.mjs';
import {clampTool} from './ceramics.mjs';
function mash(s){
  roundStand(s,.632,.251);
  tub(s,.573,.707,.251,{tap:true,grips:true,bulge:.095});
  veil(s,'mash',t=>liquid(t,.498,.852,'stock','oil'));
  for(const a of sides){
    s.box('teak',a*.587,.291,0,.067,.404,.165,.008);pin(s,a*.587,.402,.088);
  }
  return work([0,.957,.316],'四脚圆座承糖化桶。液面可撤，放空时仍有内壁和湿带。',{mouth:port([0,.959,0],Y),tap:port([0,.427,.692],[0,-1,0])});
}
function press(s){
  screwPress(s,{w:1.29,d:1.011,base:.312,h:1.663,r:.311,travel:.265,body(t,r,y){
    t.cyl('old',0,y+.034,0,.464,.066,20);
    loop(18,(a,i)=>t.pose(radial(.377,a,y+.315),[0,a,0],b=>{
      b.box(i%2?'cask':'porter',0,0,0,.109,.52,.072,.007,1);
    }));
    for(const k of [.161,.486])hoop(t,.411,y+k,.056,18,'iron',6);
    t.box('bronze',0,y+.047,.449,.129,.039,.271);
    for(const k of sides)t.box('brass',k*.056,y+.073,.449,.023,.045,.279,.003);
  }});
  return work([0,.915,.318],'双立柱受压，压盘对准分缝桶。转柄与压盘分轴，压出液沿前槽流下。',{crush:port([0,.398,0],Y),outlet:port([0,.376,.581]),handle:port([.411,.987,0],X,{parent:'thread'})});
}
function vat(s){
  for(const a of sides)s.box('dark',a*.436,.088,0,.238,.176,1.331,.011);
  tub(s,.783,.926,.165,{n:20,tap:true,bulge:.082,grips:true});
  veil(s,'liquid',t=>{
    liquid(t,.688,.94,'tea','stock');
    loop(11,(a,i)=>t.egg(i%3?'stock':'cream',...radial(.572,a,.942),.042,.014,.05,8,4));
  });
  return work([0,1.091,.418],'两根防潮木枕支承发酵槽。底圈和内壁保留暗湿带，醪液可替换。',{mash:port([0,.941,0],Y),spigot:port([0,.415,.902],[0,-1,0])});
}
function rack(s){
  for(const a of sides){
    s.box('dark',a*.624,.062,0,.187,.124,1.204,.009);
    for(const b of sides){
      post(s,a*.623,b*.451,.716,.154);
      s.beam('teak',[a*.62,.531,b*.451],[a*.35,.166,b*.451],.089,.092);
    }
    s.box('walnut',a*.473,.188,0,.111,.14,1.066,.008);
    const pts=[[-.714,.25],[.714,.25],[.714,.606],...range(13,i=>{
      const q=i*PI/12;return [.416*cos(q),.646-.296*sin(q)];
    }),[-.714,.606]];
    panel(s,'oak',pts,a*.334,.149,'teak');
    for(const b of sides)pin(s,b*.529,.422,a*.415,.027,a);
  }
  return work([0,.352,0],'两道凹弧梁托横桶。接 OBJ-08 v1 时绕 X 旋转四分之一周，轴心放在 saddle。',{saddle:port([0,.735,0],Z),front:port([0,.735,.571])});
}
function tools(s,i){
  if(i===1){dipper(s,.111,.764);return hand([0,.09,.564],'小铜瓢敞口朝上，长木柄落于桶沿。')}
  if(i===2){
    s.cyl('walnut',0,.031,0,.311,.062,20,.312,.008);
    row(7,.581,(x,j,w)=>{
      const d=2*Math.sqrt(.301**2-(Math.abs(x)+.021)**2);
      s.box(j%2?'oak':'teak',x,.073,0,w-.004,.029,d,.005);
    });
    for(const a of sides)s.box('dark',0,.103,a*.092,.512,.038,.035);
    loopTube(s,'bronze',[0,.132,0],[.098,0,0],[0,.053,0],.018);
    return hand([0,.186,0],'平底压盘，上有横梗和提把。',{base:port([0,0,0],[0,-1,0])});
  }
  if(i===3){
    funnel(s,0,0,0,.195,.261);
    loopTube(s,'old',[.187,.213,0],[.048,.026,0],[0,0,.053],.011);
    return hand([.232,.215,0],'铜斗直接通到底口，侧环单手提。');
  }
  clampTool(s,.35,.032);
  for(const a of sides)s.rod('brass',[a*.036,.032,-.168],[a*.037,.032,-.196],.017,8);
  return hand([0,.041,.134],'软木塞夹短柄，末端圆钝，铆接处分层。');
}
function materials(s,i,rng){
  if(i===1){
    basket(s,.276,.232);
    s.egg('cereal',0,.179,0,.245,.087,.25,12,5,true);
    seeds(s,rng,['cut','grainGold','pale','cereal'],0,.151,0,.221,.215,74,.026);
    return goods([.253,.208,0],'箍藤筐盛浅发芽麦粒，边缘可抓。');
  }
  if(i===2){
    liquid(s,.578,.027,'stock','oil');
    for(let j=0;j<37;j++){
      const a=rng(0,tau),r=rng(.249,.501);
      s.egg(j%3?'cream':'crumb',...radial(r,a,.031),rng(.034,.079),rng(.008,.03),rng(.023,.056),8,4,true);
    }
    for(let j=0;j<12;j++)s.ring('cream',...radial(rng(.059,.392),rng(0,tau),.032),rng(.006,.028),.004,8,4);
    return goods([0,.025,0],'独立薄液盘，放在发酵槽液面或换掉原液后下调 0.027。','在制');
  }
  if(i===3){
    s.lathe(0,0,0,[[0,0,'foot'],[.122,0,'toast'],[.167,.087,'trench'],[.179,.228],[.152,.314,'tide'],[.062,.397,'bone'],[.06,.474,'honey'],[.074,.482],[.074,.501],[.043,.501,'pool'],[.041,.437],[0,.43]],20);
    vine(s,'tide',[[.059,.421,0],[.165,.412,0],[.223,.331,0],[.168,.196,0]],.026,7,12);
    s.cyl('sack',0,.498,0,.044,.063,9);
    s.cyl('wax',0,.519,0,.075,.051,11,.056);
    for(const a of sides)s.egg('comb',a*.041,.484,.053,.012,.041,.015,7,4);
    return goods([.201,.339,0],'厚釉单柄壶，蜂蜡封口有两道流挂。','成品');
  }
  loop(5,(a,i)=>{
    const p=radial(.122,a);
    bottle(s,...p,.068,.381+i*.012,i%2?'whiteGlass':'seaGlass','honeyJam','seal');
  });
  for(const j of [0,1,2])s.ring('rope',0,.141+j*.018,0,.193,.011,18,5);
  loopTube(s,'rope',[0,.166,.201],[.049,.009,0],[0,.037,0],.009,10);
  return goods([0,.173,.184],'五只细瓶围成一扎，绳箍落在瓶腹。','成品');
}
export function brew(s,code,i,rng){return code===13?[mash,press,vat,rack][i-1](s):code===14?tools(s,i):materials(s,i,rng)}
