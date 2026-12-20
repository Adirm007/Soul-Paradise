// FOD-01～03 · 立轴、环形磨盘、漏斗和接槽。磨齿由中心孔延到外沿。
import {mound,sides,PI,tau,half,abs,max,min,sin,cos,row,loop,range,pick,radial,port,O,X,Y,Z,work,hand,goods,hinge,veil,
  post,planks,rails,strap,pin,bolt,panel,stoneSlab,loopTube,screen,pot,lip,seeds,trough} from './kit.mjs';
import {sack} from './pantry.mjs';
import {mallet} from './stonework.mjs';
function drive(s){
  for(const k of sides){
    s.box('dark',k*.469,.069,0,.219,.138,.71,.012);
    post(s,k*.47,0,2.087,.157);
    s.beam('walnut',[k*.473,.673,0],[k*.473,.131,-.31],.092,.086);
    s.beam('teak',[k*.466,1.65,0],[k*.177,2.014,0],.093,.091);
    strap(s,k*.469,1.971,.091,.08,.173);
  }
  for(const y of [.188,2.047]){
    s.box('teak',0,y,0,1.188,.153,.227,.011);
    s.box('iron',0,y,0,.302,.178,.258,.012);pin(s,0,y,.129,.021);
  }
  hinge(s,'spindle',[0,.267,0],'y',tau,t=>{
    t.cyl('oak',0,.871,0,.089,1.742,10);
    for(const y of [.081,.227,1.149,1.61])t.cyl('bronze',0,y,0,.102,.078,10);
    t.box('walnut',0,1.202,0,.666,.081,.104,.009);
    t.box('walnut',0,1.202,0,.097,.081,.667,.007);
    t.ring('teak',0,1.202,0,.322,.043,20,6);
    loop(18,a=>t.pose(radial(.342,a,1.202),[0,a,0],b=>b.box('cut',0,0,0,.043,.11,.11,.006)));
    t.cyl('iron',0,.55,0,.215,.128,12);
    loop(10,a=>t.pose(radial(.211,a,.55),[0,a,0],b=>b.box('bronze',0,0,0,.059,.107,.073,.007)));
  });
  return work([0,.824,.272],'双侧木架托竖轴。下齿位在 0.817，上齿盘绕 Y 轴转动。',{power:port([0,1.469,0],Y),gear:port([0,.817,0],Y)});
}
function runner(s){
  stoneSlab(s,'slate',0,.081,0,1.333,.162,1.328,.193);
  s.cyl('ashlar',0,.245,0,.598,.193,16,.598,.017);
  s.cyl('stone',0,.432,0,.586,.192,24,.586,.016);
  s.ring('wrought',0,.481,0,.589,.018,24,5);
  hinge(s,'mill',[0,.531,0],'y',tau,t=>{
    t.lathe(0,0,0,[[.109,0,'slate'],[.523,0,'granite'],[.561,.033,'stone'],[.56,.181,'grit'],[.531,.216],[.124,.216,'ashlar'],[.103,.182],[.109,0]],24,{flat:true});
    loop(14,(a,j)=>{
      const pts=range(7,i=>radial(.115+.068*i,a+.044*i,.215));
      t.tube('slate',pts,.006,4);
      t.tube('lime',pts.map(([x,y,z],k)=>radial(.117+.068*k,a+.044*k+.022,.216)),.0035,4);
      if(j%2===0)t.pose(radial(.56,a,.09),[0,a,0],b=>b.box('wrought',0,0,0,.066,.096,.035,.006));
    });
    t.ring('bronze',0,.116,0,.569,.018,24,5);
  });
  s.box('teak',0,.435,.673,.287,.058,.292,.006);
  for(const a of sides)s.box('walnut',a*.132,.491,.678,.039,.095,.294);
  veil(s,'meal',t=>{
    t.egg('fresh',0,.474,.671,.112,.036,.137,10,4,true);
    t.egg('crumb',-.023,.496,.607,.079,.028,.074,8,4);
  });
  return work([0,.747,0],'下盘与基石受力，磨纹连至直径 0.206 的进料口。上盘单独旋转。',{inlet:port([0,.747,0],Y),spout:port([0,.466,.818]),outlet:port([0,0,1.121],Y),seat:port([0,0,0],Y)});
}
export function hopper(s,w,d,r,lo,hi,p='teak'){
  // 四片梯形木壁围成斜斗，底部没有封面。
  const ring=(x,z,y)=>[[-x,y,-z],[x,y,-z],[x,y,z],[-x,y,z]];
  const a=ring(r,r,lo),b=ring(w/2,d/2,hi),c=ring(w/2-.044,d/2-.044,hi),e=ring(r-.018,r-.018,lo);
  for(let i=0;i<4;i++){
    const j=(i+1)%4,N=[[0,0,-1],X,Z,[-1,0,0]][i];
    s.face(i%2?p:'walnut',[a[i],b[i],b[j],a[j]],N);
    s.face('oak',[e[i],c[i],c[j],e[j]],N.map(v=>-v));
    s.face('cut',[b[i],c[i],c[j],b[j]],Y);
    s.face('bark',[a[i],e[i],e[j],a[j]],[0,-1,0]);
    s.rod('bark',a[i],b[i],.022,6);
  }
  rails(s,0,hi-.032,0,w+.041,d+.041,.071,.052,['teak','oak']);
}
function grainFeed(s){
  for(const a of sides){
    s.box('bark',a*.744,.065,0,.136,.13,.709,.011);
    post(s,a*.744,0,1.362,.11);
    s.beam('walnut',[a*.746,.726,0],[a*.356,1.11,0],.079,.071);
    s.box('old',a*.742,1.153,0,.145,.189,.142,.006);
    pin(s,a*.742,1.165,.079,.026);
    s.box('walnut',a*.501,1.145,0,.467,.111,.114,.006);
  }
  hopper(s,.717,.648,.074,.798,1.316);
  s.lathe(0,0,0,[[.078,.761,'old'],[.112,.856,'brass'],[.081,.856,'bronze'],[.056,.761],[.078,.761]],9);
  return work([0,1.316,.219],'两脚避开磨座，底口对正盘心。支架按磨座中心安装。',{feed:port([0,1.316,0],Y),throat:port([0,.761,0],[0,-1,0])});
}
function flourBin(s,rng){
  for(const a of sides)s.box('bark',a*.39,.069,0,.136,.138,.594,.009);
  trough(s,0,.127,0,1.03,.613,.239,'oak',.05);
  for(const k of sides)strap(s,k*.418,.241,.311,.074,.225,.023);
  veil(s,'meal',t=>{
    t.egg('crumb',0,.202,0,.461,.079,.246,12,5,true);
    t.egg('fresh',0,.24,-.134,.254,.139,.121,12,5,true);
    seeds(t,rng,['chalk','fresh'],0,.177,0,.416,.223,34,.021);
  });
  return work([0,.371,-.123],'橡木接槽后侧较高的粉丘对准磨盘口。积粉可撤。',{heap:port([0,.364,-.124],Y)});
}
function tools(s,i){
  if(i===1){mallet(s,true);return hand([0,.051,.201],'锤头两端为有齿磨面，握柄缠布。')}
  if(i===2){
    s.lathe(0,0,0,[[.225,0,'teak'],[.241,.104,'oak'],[.248,.113],[.227,.113,'walnut'],[.211,.011],[.225,0]],18);
    s.ring('sack',0,.017,0,.229,.009,18,4);screen(s,.219,.018,17,'linen',.003);
    return hand([.239,.108,0],'木箍内侧压住两层筛丝，筛底透光。');
  }
  if(i===3){
    trough(s,0,0,0,.226,.247,.099,'cut',.019);
    s.rod('teak',[0,.049,.089],[0,.128,.385],.028,8,.021);
    s.box('old',0,.072,.134,.078,.068,.036,.004);
    return hand([0,.116,.311],'偏抬短柄，方斗内空。');
  }
  s.pose(O,[.154,0,0],t=>{
    t.box('teak',0,.017,0,.2,.034,.602);
    for(const a of sides)t.box('walnut',a*.092,.064,0,.031,.09,.602);
    t.box('bronze',0,.018,.288,.212,.041,.057);
  });
  return hand([-.084,.087,.011],'有坡度的开口导槽，金属尾端朝出粉侧。');
}
function stock(s,i,rng){
  if(i===1||i===4){
    const coarse=i===1,r=coarse?.235:.187;
    sack(s,r,coarse?.517:.398,coarse,coarse?'sack':'linen');
    if(coarse){
      s.egg('cereal',0,.48,0,.21,.074,.21,12,5,true);
      seeds(s,rng,['ash','grainGold','cereal','cut'],0,.468,0,.193,.187,74,.022);
    }
    return goods([0,coarse?.428:.31,0],coarse?'袋口敞开看见椭圆麦粒。':'浅色细面袋束紧，缝线朝前。',coarse?'备料':'成品');
  }
  const grain=i===2;
  mound(s,grain?'cereal':'crumb',0,0,0,.221,.105,.153);
  seeds(s,rng,grain?['cereal','pale','grainGold']:['fresh','crumb','saltRock'],0,0,0,.263,.186,grain?87:59,grain?.029:.019);
  return goods([0,.112,0],grain?'硬粒成小堆，散粒留空隙。':'粉层连成斜面，边缘有松粉。','在制');
}
export function mill(s,code,i,rng){return code===1?[drive,runner,grainFeed,flourBin][i-1](s,rng):code===2?tools(s,i):stock(s,i,rng)}
