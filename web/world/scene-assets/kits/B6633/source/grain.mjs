// FOD-31～33 · 料斗从后进，精粒往前下方收，侧风把壳引向 +X。
import {rest,mound,sides,PI,half,tau,abs,sqrt,sin,cos,min,row,loop,range,radial,pick,port,O,X,Y,Z,work,hand,goods,slide,hinge,
  post,planks,rails,strap,pin,bolt,loopTube,curve,screen,spoked,vine,leaf,oval,seeds,trough} from './kit.mjs';
import {hopper} from './mill.mjs';
import {sack} from './pantry.mjs';
function skid(s,w,h,d,entry=false){
  for(const a of sides){
    const x=(w-.136)/2*a;
    s.box('bark',x,.046,0,.159,.092,d+.174,.009);
    for(const j of sides){
      post(s,x,j*(d-.119)/2,h,.099);
      s.box('bronze',x,.16,j*(d-.114)/2,.116,.065,.124,.005);
    }
    s.box('walnut',x,h-.076,0,.126,.137,d,.007);
    if(!entry||a<0)s.box('dark',0,.208,a*(d-.132)/2,w-.128,.098,.119,.007);
    else s.box('dark',0,.065,a*(d-.132)/2,w-.128,.095,.119,.007);
    s.beam('teak',[x,.117,-(d-.121)/2],[x,h-.123,(d-.121)/2],.064,.056);
  }
}
function drum(s){
  skid(s,1.649,.859,.831);
  for(const a of sides){
    s.rod('wrought',[a*.652,.857,0],[a*.871,.857,0],.091,10);
    s.rod('bronze',[a*.804,.857,0],[a*.885,.857,0],.057,10);
  }
  hinge(s,'drum',[0,.857,0],'x',tau,t=>{
    t.rod('walnut',[-.662,0,0],[.662,0,0],.262,18);
    loop(12,(a,i)=>{
      const [y,,z]=radial(.268,a);
      t.pose([0,y,z],[half-a,0,0],b=>{
        b.box(i%2?'teak':'oak',0,0,0,1.259,.045,.111,.005);
        row(6,1.114,(u,j)=>b.box('cut',u+(i%2?.036:-.036),.057,0,.048,.086,.044,.004));
      });
    });
    for(const a of sides){
      t.pose([a*.577,0,0],[0,0,half],b=>b.ring('iron',0,0,0,.289,.019,18,4));
      t.rod('iron',[a*.632,0,0],[a*.67,0,0],.291,18);
      t.rod('bronze',[a*.668,0,0],[a*.692,0,0],.198,12);
    }
    t.pose([.918,0,0],[0,0,half],b=>spoked(b,.229,.026));
    t.rod('teak',[.92,.221,0],[1.091,.221,0],.023,8);
  });
  s.pose([0,.645,-.597],[.256,0,0],t=>planks(t,0,0,0,1.193,.531,.064,4));
  s.pose([0,.394,.388],[.293,0,0],t=>planks(t,0,0,0,1.311,.743,.056,4));
  for(const a of sides){
    s.beam('teak',[a*.565,.223,-.328],[a*.565,.625,-.71],.061,.064);
    s.beam('teak',[a*.546,.211,.312],[a*.546,.282,.66],.064,.06);
  }
  return work([-.248,.317,.719],'双橇承滚筒，后上方送穗，前下方落粒。右端留手轮净空。',{feed:port([0,.718,-.843],[0,0,-1]),out:port([0,.289,.731]),crank:port([1.064,.221,0],X,{parent:'drum'})});
}
function backboard(s){
  for(const a of sides){
    s.box('bark',a*.731,.06,0,.136,.12,.804,.008);
    post(s,a*.731,-.29,1.036,.101);
    s.beam('walnut',[a*.73,.093,.266],[a*.731,.736,-.269],.086,.078);
    strap(s,a*.73,.613,-.21,.071,.262);
  }
  row(6,.893,(y,i,h)=>s.box(i%2?'oak':'teak',0,y,-.344,1.594,h-.008,.071,.008),.56);
  planks(s,0,.149,0,1.405,.669,.071,4);
  for(const a of sides)s.box('walnut',a*.663,.19,0,.062,.094,.716);
  return work([0,.149,.172],'背板斜撑收在两侧，前方开口可扫出落谷。',{in:port([0,.941,-.331],[0,0,-1]),out:port([0,.149,.334])});
}
function fan(s){
  skid(s,1.626,.706,.863);
  s.box('dark',0,.806,-.326,1.417,.716,.089);
  s.box('walnut',0,.549,0,1.426,.133,.661,.009);
  s.box('teak',0,1.132,0,1.462,.104,.697,.009);
  s.box('bark',-.711,.849,0,.138,.631,.685,.019);
  for(const y of [.7,1.02])s.box('walnut',.75,y,0,.234,.076,.612,.007);
  s.box('teak',.218,.881,.292,.623,.457,.097,.006);
  for(let j=0;j<4;j++)s.box('bark',.229,.739+.085*j,.339,.434,.027,.023,.006);
  hinge(s,'fan',[-.366,.841,.126],'z',tau,t=>{
    loop(7,(a,i)=>t.pose([.159*cos(a),.159*sin(a),0],[0,0,a+.139],b=>b.box(i%2?'cut':'oak',0,0,0,.263,.052,.29,.004)));
    t.rod('bronze',[0,0,-.37],[0,0,.337],.061,10);
    t.rod('teak',[0,.171,.337],[0,.171,.504],.024,8);
    t.box('iron',0,.086,.331,.047,.221,.048);
  });
  s.pose([-.366,.842,.333],[half,0,0],t=>{
    t.ring('iron',0,0,0,.326,.036,22,6);
    screen(t,.306,.017,9,'old',.006);
  });
  s.pose([.244,0,-.041],O,b=>hopper(b,.757,.648,.12,1.175,1.549));
  s.pose([.294,.457,.276],[.387,0,0],t=>trough(t,0,0,0,.444,.676,.117));
  return work([.269,.387,.546],'送谷在顶部，风轮在左，成粒向前，松壳向右。',{feed:port([.244,1.549,-.041],Y),out:port([.294,.369,.589]),chaff:port([.863,.86,0],X)});
}
function bin(s){
  skid(s,1.264,1.061,1.09,true);
  hopper(s,1.253,1.062,.135,.699,1.473);
  planks(s,0,.149,0,1.148,.742,.057,6);
  for(const k of sides)s.box('teak',k*.192,.155,0,.021,.024,.506,.004);
  rails(s,0,.599,0,.3,.3,.202,.033,['walnut','teak']);
  for(const a of sides){
    s.box('bark',a*.166,.511,0,.046,.081,.457,.006);
    s.box('bronze',a*.169,.494,.211,.058,.063,.07);
  }
  slide(s,'gate',[0,.52,0],[0,0,.357],t=>{
    t.box('walnut',0,0,0,.279,.038,.336,.004);
    t.box('cut',0,.005,.198,.111,.063,.104,.006);
    loopTube(t,'brass',[0,.005,.251],[.067,0,0],[0,0,.05],.011);
  });
  return work([0,.538,.316],'四脚木斗上收粮，下口抽板向前拉。斗下留量桶位置。',{feed:port([0,1.473,0],Y),catch:port([0,.149,0],Y),grip:port([0,.005,.291],Z,{parent:'gate'})});
}
function tools(s,i){
  if(i===1){
    s.rod('teak',[0,.04,-.313],[0,.041,.827],.025,8,.019);
    for(const k of [-1,0,1])vine(s,'cut',[[0,.044,-.184],[k*.119,.061,-.317],[k*.144,.087,-.529],[k*.126,.126,-.66]],[.022,.009],6,9);
    s.rod('sack',[0,.04,-.167],[0,.04,-.069],.03,7);
    return hand([0,.049,.613],'三齿木谷叉，平放收纳，柄端朝前。');
  }
  if(i===2){
    s.rod('oak',[-.061,.032,-.501],[-.061,.032,.707],.023,8,.019);
    s.rod('walnut',[.062,.044,-.502],[.121,.043,.122],.037,8,.044);
    for(const k of sides)s.cyl('dark',k*.061,.043,-.487,.029,.072,7);
    loopTube(s,'rope',[0,.047,-.511],[.091,0,0],[0,0,.051],.012);
    for(const j of [0,1,2])s.rod('sack',[.117,.043,.043+j*.024],[.118,.043,.058+j*.024],.046,8);
    return hand([-.061,.032,.582],'长短木杆收拢平放，绳结连接。仅作脱谷器具陈列。');
  }
  if(i===3){
    s.lathe(0,0,0,[[.254,0,'walnut'],[.291,.116,'oak'],[.266,.116,'teak'],[.236,0],[.254,0]],18);
    for(const a of sides)loopTube(s,'sack',[a*.286,.072,0],[.05,.031,0],[0,0,.074],.011,10);
    screen(s,.249,.016,13,'sack',.005,.006);
    return hand([.33,.089,0],'双提耳粗筛，敞底实织。');
  }
  s.lathe(0,0,0,[[0,0,'bark'],[.151,0,'teak'],[.184,.267,'cut'],[.155,.267,'walnut'],[.129,.025],[0,.025]],14,{flat:true});
  for(const y of [.033,.243])s.ring('iron',0,y,0,.146+.13*y,.012,14,4);
  for(let j=0;j<5;j++)s.box('brass',0,.058+.037*j,.156+j*.005,.057-.019*(j%2),.007,.01,.001);
  return hand([.173,.242,0],'桶侧用长短刻痕标示量级。');
}
function stock(s,i,rng){
  if(i===1){
    for(let j=0;j<16;j++){
      const a=tau*j/16,b=rng(.463,.693),p=radial(.112,a,b);
      s.tube('sprout',[radial(.116,a,.006),radial(.059,a,.285),p],.007,4);
      for(let k=0;k<5;k++){
        const u=radial(.119+k*.007,a,b+k*.031);
        oval(s,k%2?'grainGold':'cereal',u,[.018,.033,.015],[.28,a,.41*(k%2?1:-1)],6);
      }
    }
    for(const y of [.262,.283,.304])s.ring('sack',0,y,0,.074,.012,14,4);
    return goods([0,.281,.068],'整束待脱谷穗，穗头向上。');
  }
  if(i===4){sack(s,.269,.638,false);return goods([0,.513,0],'袋身饱满，扎口收紧。','成品')}
  if(i===2){
    mound(s,'cereal',0,0,0,.291,.165,.238);
    seeds(s,rng,['grainGold','cereal','cut'],0,0,0,.315,.27,126,.028);
    return goods([0,.167,0],'成粒堆密实，边缘少量散落。','成品');
  }
  for(let j=0;j<74;j++){
    const a=rng(0,tau),r=rng(.025,.396),p=radial(r,a,0);
    rest(s,b=>leaf(b,pick(['cereal','sack','pale','cut'],j),p,[p[0]+rng(-.067,.081),p[1]+rng(.018,.061),p[2]+.062],[.024,.003,-.016],.413));
  }
  return goods([0,.035,.033],'壳片疏松多孔，比成粒堆铺得更宽。','余料');
}
export function grain(s,code,i,rng){return code===31?[drum,backboard,fan,bin][i-1](s):code===32?tools(s,i):stock(s,i,rng)}
