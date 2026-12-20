// KIL-28～30 · 取 ROF-02A v1 的 2/7 列距、1.08 坡度及 0.25+0.088 水平瓦长。
import {sides,PI,half,sin,cos,hypot,row,range,pick,O,X,Y,Z,port,hand,work,goods,slide,veil,planks,plankTable,
  rails,post,strap,pin,bolt,panel,loopTube,vine,flatTray,trough} from './kit.mjs';
export const tileSpec={w:2/7-.005,d:.338*hypot(1,1.08),t:.038,hook:.035,pitch:.079};
const {w,d,t,pitch}=tileSpec;
function tile(s,x,y,z,p='redClay',edge=false){
  s.box(p,x,y+.054,z,w,t,d,.006);
  for(const k of sides){
    s.box(p==='unfired'?'marl':'russet',x+k*.071,y+.019,z-.188,.052,.038,.049,.003);
    s.cyl('ember',x+k*.079,y+.073,z-.148,.009,.002,6);
  }
  s.box(p==='unfired'?'marl':'tangerine',x,y+.049,z+d/2-.002,w-.012,.017,.009,.004);
  if(edge)s.box('brick',x+w/2-.012,y+.113,z,.031,.097,d,.005);
}
function pile(s,n,tied=false){
  for(let j=0;j<n;j++){
    tile(s,0,j*pitch,0,pick(['redClay','brick','russet','redClay'],j));
    // 钩子悬在瓦底，窄隔条只托住平面。
    for(const a of sides)s.box('teak',0,.0175+j*pitch,a*.122,w+.002,.035,.029,.003);
  }
  if(tied){
    const h=n*pitch;
    // 绑带走两根垫木之间，受力落在木垫上，绳结不垫高瓦垛。
    for(const a of sides)s.box('walnut',0,-.009,a*.148,w+.003,.021,.072,.003);
    for(const a of sides){
      const z=a*.098;
      const path=[[-.154,.022,z],[-.138,-.006,z],[.139,-.006,z],[.154,.014,z],[.154,h-.012,z],[.121,h+.004,z],[-.128,h+.004,z],[-.154,h-.014,z],[-.154,.022,z]];
      s.tube('rope',path,.011,6);
    }
    loopTube(s,'rope',[.049,h+.014,.099],[.045,.008,0],[0,.023,.023],.009);
    vine(s,'sack',[[.018,h+.01,.092],[-.091,h+.012,.087],[-.143,h,.065],[-.166,h*.64,.031]],.009,5);
  }
}
function slottedRack(s){
  for(const k of sides){
    s.box('dark',0,.056,k*.31,1.641,.112,.147,.009);
    for(const a of sides)post(s,a*.727,k*.298,1.179,.097);
    s.box('walnut',k*.704,1.146,0,.128,.073,.721,.007);
    s.beam('oak',[k*.698,.189,-.314],[k*.698,.902,.307],.063,.06);
  }
  for(const h of [.21,.661,1.084]){
    planks(s,0,h,0,1.418,.609,.065,4);
    s.box('dark',0,h-.055,.324,1.463,.066,.06,.005);
    for(const j of [-1.5,-.5,.5,1.5]){
      s.box('teak',j*.411,h+.043,-.023,.034,.086,.5,.004);
      bolt(s,j*.411,h+.084,.158,.011);
    }
    for(const a of sides)strap(s,a*.623,h-.056,.361,.062,.102,.018);
  }
  veil(s,'sample-tiles',b=>{for(const x of [-.411,0,.411])b.pose([x,.21,0],O,t=>pile(t,x>0?3:4))});
  return work([0,.661,0],'梯形侧撑和两根通橇承重。格口净宽 0.377，取放沿 +Z。样瓦可整组移走。',{stack:port([.411,.661,0],Y),top:port([-.411,1.084,0],Y)});
}
function tilePress(s){
  plankTable(s,1.312,.922,.774,5);
  for(const a of sides){
    s.box('walnut',a*.463,1.067,0,.122,.699,.151,.009);
    strap(s,a*.464,1.29,.094,.078,.167);
    s.box('dark',a*.463,.822,0,.188,.083,.2,.009);
  }
  s.box('teak',0,1.389,0,1.133,.133,.192,.009);
  s.box('iron',0,1.384,0,.188,.165,.219,.011);
  s.box('slate',0,.796,0,.593,.044,.713,.005);
  slide(s,'press',[0,1.111,0],[0,-.139,0],b=>{
    b.box('walnut',0,0,0,.421,.101,.572,.007);
    b.box('bronze',0,-.064,0,.412,.033,.56,.005);
    b.cyl('wrought',0,.342,0,.052,.598,10);
    b.cyl('brass',0,.626,0,.083,.098,10);
    b.rod('oak',[-.411,.632,0],[.411,.632,0],.028,8);
    for(const k of sides)b.egg('old',k*.411,.632,0,.043,.048,.045,8,4);
  });
  return work([0,.818,.027],'竖压头独立下移，石台底座承重。模框放中间，取坯前复位。',{mold:port([0,.818,0],Y),grip:port([.409,.632,0],X,{parent:'press'})});
}
function pallet(s){
  for(const a of sides){
    s.box('walnut',a*.303,.048,0,.138,.096,.852);
    s.box('bark',a*.31,.372,0,.094,.57,.748);
    for(const h of [.153,.327,.506,.683])s.box('teak',a*.311,h,0,.124,.059,.826,.007);
    s.box('iron',a*.311,.645,0,.109,.047,.82);
  }
  s.box('dark',0,.322,-.326,.544,.517,.081);
  for(const y of [.183,.357,.536])planks(s,0,y+.029,0,.541,.703,.028,4);
  slide(s,'tray',[0,.713,.019],[0,0,.311],b=>{
    planks(b,0,.034,0,.582,.717,.034,5);
    b.box('oak',0,.039,.327,.582,.058,.064);
    loopTube(b,'bronze',[0,.043,.375],[.082,0,0],[0,0,.058],.011);
  });
  return work([0,.747,.082],'四层托架。顶托板只向前拉，搁入泥坯要留手指宽。',{blank:port([0,.034,0],Y,{parent:'tray'})});
}
function dryShed(s){
  for(const k of sides)for(const j of sides)post(s,k*.901,j*.552,1.62,.113);
  for(const k of sides){
    s.box('dark',0,1.608,k*.557,2.053,.136,.133);
    for(const a of sides)s.beam('teak',[a*.901,1.137,k*.549],[a*.538,1.585,k*.549],.086,.085);
  }
  for(const h of [.23,.633,1.037]){
    row(9,1.109,(z,i,d)=>s.box(i%2?'teak':'oak',0,h-.035,z,1.825,.07,d-.025,.006));
    for(const a of sides)s.box('walnut',a*.828,h-.085,0,.106,.119,1.233,.007);
  }
  veil(s,'canopy',b=>{
    const angle=Math.atan(.92),l=.753*hypot(1,.92);
    for(const a of sides){
      b.pose([0,1.994,.372*a],[a*angle,0,0],t=>{
        row(9,2.152,(x,i,d)=>t.box(['teak','bark','walnut'][i%3],x,0,0,d-.004,.06,l,.004));
        for(const x of [-.912,0,.912])t.box('bark',x,-.066,0,.092,.104,l,.007);
        for(const z of [-.34,0,.34])t.box('walnut',0,.059,z,2.161,.067,.071,.005);
      });
    }
    b.rod('dark',[-1.118,2.347,0],[1.118,2.347,0],.081,7);
  });
  return work([0,.633,.239],'四脚着地，通风搁栅承坯。直板陡双坡顶可独立隐藏。',{low:port([-.428,.23,.238],Y),upper:port([.43,1.037,.227],Y)});
}
function tools(s,i){
  if(i===1){
    rails(s,0,.029,0,w+.073,d+.067,.058,.03,['teak','walnut']);
    for(const a of sides){
      s.box('bronze',a*.072,.034,-.19,.058,.066,.049,.005);
      for(const k of sides)bolt(s,a*.153,.061,k*.232,.01);
    }
    s.box('oak',0,.031,.318,.168,.046,.096,.008);
    return hand([0,.038,.314],'直边阴模，两个凸舌压出背钩位置。',{datum:port([0,0,0],Y)});
  }
  if(i===2){
    vine(s,'walnut',[[-.237,.021,-.112],[-.272,.021,.068],[-.121,.021,.164],[.123,.021,.164],[.271,.021,.068],[.237,.021,-.112]],.021,6,22);
    s.rod('silver',[-.241,.021,-.095],[.241,.021,-.095],.004,5);
    s.rod('sack',[-.092,.021,.172],[.092,.021,.172],.028,8);
    return hand([0,.021,.17],'木弓两端绷直切坯弦，绳缠在弓背。');
  }
  if(i===3){
    s.tile('steel',[[-.154,-.102],[.154,-.102],[.11,.033],[-.11,.033]],.022,.014);
    s.box('edge',0,.021,-.103,.313,.01,.006,.002);
    s.rod('teak',[-.135,.028,.043],[.135,.028,.043],.035,8);
    return hand([0,.04,.043],'短柄横握，直刮口朝 −Z。');
  }
  s.rod('walnut',[-.305,.059,0],[.305,.059,0],.023,9);
  s.rod('oak',[-.171,.059,0],[.171,.059,0],.056,12);
  for(let j=-4;j<=4;j++)s.pose([j*.035,.059,0],[0,0,half],b=>b.ring(j%3?'brass':'bronze',0,0,0,.054,.008,12,4));
  for(const a of sides)s.rod('dark',[a*.171,.059,0],[a*.219,.059,0],.029,7);
  return hand([.263,.059,0],'双柄短滚筒，环槽只压装配止滑线。');
}
function materials(s,i,rng){
  if(i===1||i===2){
    tile(s,0,0,0,i===1?'unfired':'redClay',i===2);
    return goods([0,.068,.052],i===1?'两处短钩位于背面。托架留钩槽。':'外侧加短直折边，按屋面山墙方向安装。',i===1?'在制':'成品',{hook:port([.071,.019,-.188],[0,-1,0])});
  }
  if(i===3){
    for(let j=0;j<9;j++)s.pose([rng(-.196,.174),j*.012,rng(-.12,.151)],[rng(-.261,.24),j*.637,.21],b=>
      b.tile(pick(['brick','redClay','russet','scorch'],j),[[-.103,-.036],[.081,-.091],[.143,.087],[.026,.119]],.018,.036));
    return goods([0,.132,0],'多向断面与厚直边并存。','废料');
  }
  pile(s,5,true);return goods([0,.406,.101],'五片平瓦，钩高 0.035，隔条支承，背钩与下片至少隔 0.006。两道绑绳。','成品');
}
export function roofware(s,code,i,rng){
  if(code===28)return [slottedRack,tilePress,pallet,dryShed][i-1](s);
  return code===29?tools(s,i):materials(s,i,rng);
}
