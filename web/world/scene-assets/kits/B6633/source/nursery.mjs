// FOD-25～27 · 径 0.171 的床孔接收半径 0.076 的土坨，孔口到承底 0.112。
import {sides,tau,half,PI,abs,min,max,sin,cos,row,range,pick,radial,port,X,Y,Z,O,work,hand,goods,hinge,slide,veil,
  planks,plankTable,rails,post,pin,strap,bolt,loopTube,vine,leaf,stoneSlab,pot,seeds,trough} from './kit.mjs';
import {liquid,bundle} from './pantry.mjs';
export const plugs={hole:.0855,r:.076,step:.25,depth:.112};
function plug(s,r=.076){
  s.cyl('soil',0,.053,0,r*.811,.106,12,r);
  s.cyl('loam',0,.113,0,r,.014,12);
  for(const k of sides){
    vine(s,'sack',[[k*r*.44,.119,.033],[k*r*.61,.096,.055],[k*r*.529,.037,.052],[k*r*.22,.012,.063]],.0026,4);
  }
  s.rod('spring',[0,.111,0],[.013,.281,0],.008,5,.006);
  leaf(s,'spring',[0,.191,0],[.101,.267,.014],[.016,-.014,.041],.41);
  leaf(s,'mint',[0,.226,0],[-.083,.317,-.021],[.016,.009,.049],.42);
  leaf(s,'sage',[.011,.26,0],[.031,.342,.04],[.024,.008,-.018],.32);
}
function hole(s,x,z,j){
  const h=.112,at=(i,o,y)=>{
    const a=tau*i/12+PI/4,r=o?.125/max(abs(cos(a)),abs(sin(a))):.0855;
    return [x+r*sin(a),y,z+r*cos(a)];
  };
  for(let k=0;k<12;k++){
    s.face(j%2?'soil':'loam',[at(k,false,h),at(k,true,h),at(k+1,true,h),at(k+1,false,h)],Y);
    const a=tau*(k+.5)/12+PI/4;
    s.face('soil',[at(k,false,0),at(k,false,h),at(k+1,false,h),at(k+1,false,0)],[-sin(a),0,-cos(a)]);
  }
}
function bed(s,rng){
  const w=1.646,d=1.146;
  for(const a of sides){
    s.box('bark',a*.611,.064,0,.143,.128,d,.011);
    s.box('bronze',a*.619,.091,.557,.15,.071,.074,.007);
  }
  planks(s,0,.194,0,w,d,.066,5);
  rails(s,0,.267,0,w,d,.167,.073,['walnut','teak']);
  const ports={};
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
    const x=(i-2.5)*.25,z=(j-1.5)*.25,index=6*j+i;
    s.pose([0,.194,0],O,t=>hole(t,x,z,i+j));
    ports['hole'+index]=port([x,.194,z],Y,{r:.0855});
  }
  for(let i=1;i<6;i++)s.box('oak',(i-3)*.25,.312,0,.014,.019,.996,.002);
  for(let j=1;j<4;j++)s.box('cut',0,.319,(j-2)*.25,1.499,.012,.015,.002);
  for(const [label,indices] of [['sprouts',[0,3,6,9,11,13,17,19]],['extra',[1,2,5,7,10,12,15,16,18,22,23]]]){
    veil(s,label,t=>indices.forEach(i=>t.pose(ports['hole'+i].p,[0,rng(0,tau),0],b=>plug(b))),label==='sprouts');
  }
  return work([-.125,.306,.125],'木横橇承底板。24 个孔通到板面，稀苗与补苗两组独控。14 号孔留给独立苗坨。',ports);
}
function coldFrame(s){
  trough(s,0,0,0,1.434,.946,.192,'walnut',.071);
  s.box('soil',0,.128,0,1.286,.106,.791,.014);
  for(const a of sides){
    s.box('teak',a*.68,.347,-.434,.071,.694,.079);
    s.box('teak',a*.68,.193,.434,.071,.386,.079);
    s.beam('walnut',[a*.68,.662,-.435],[a*.68,.361,.435],.068,.072,.006);
    s.box('teak',0,a>0?.346:.65,a*.434,1.362,.071,.077);
    s.box('seaGlass',0,a>0?.251:.408,a*.437,1.289,a>0?.114:.413,.02,.005);
    for(let i=0;i<3;i++){
      const z=-.286+i*.286,h=.426-i*.097;
      s.box('whiteGlass',a*.679,.185+h*.475,z,.021,h*.95,.288,.004);
      if(i<2)s.box('bronze',a*.679,.179+h*.45,z+.143,.031,h*.93,.018);
    }
    s.rod('old',[a*.423,.716,-.436],[a*.547,.716,-.436],.029,9);
  }
  hinge(s,'lid',[0,.717,-.436],'x',-1.326,t=>{
    t.pose([0,0,0],[Math.atan(.346),0,0],b=>{
      for(const k of sides)b.box('teak',k*.69,0,.469,.056,.063,.995,.005);
      for(const z of [.007,.929])b.box('walnut',0,0,z,1.329,.061,.064);
      row(4,1.339,(x,i,u)=>{
        b.box('whiteGlass',x,-.004,.472,u-.003,.019,.864,.004);
        if(i>0)b.box('iron',x-u*.5,0,.47,.021,.036,.873,.004);
      });
      loopTube(b,'brass',[0,.041,.931],[.119,0,0],[0,.042,.004],.014,14);
    });
  });
  return work([0,.184,.218],'木墩与铜铰链托厚玻璃冷床。自后铰开启，前方让出取苗区。',{bed:port([0,.181,0],Y),handle:port([0,-.266,.896],Z,{parent:'lid'})});
}
function pool(s,rng){
  stoneSlab(s,'slate',0,.075,0,1.352,.15,.863,.061);
  rails(s,0,.221,0,1.367,.878,.213,.101,['grit','stone']);
  veil(s,'water',t=>{
    t.box('rinse',0,.201,0,1.162,.102,.671,.013);
    seeds(t,rng,['cereal','oak','twig'],0,.252,0,.454,.271,38,.022);
  });
  for(const a of sides)s.box('old',a*.356,.277,.434,.161,.084,.023);
  return work([0,.253,.141],'石底浅池，浸种液和谷种可整体卸下。',{water:port([0,.252,0],Y)});
}
function planting(s){
  plankTable(s,1.913,.955,.818,5);
  trough(s,.488,.819,-.136,.702,.477,.159,'walnut',.044);
  s.box('loam',.488,.911,-.136,.598,.061,.387,.007);
  s.box('cut',-.329,.841,0,.879,.046,.71,.01);
  planks(s,0,.349,0,1.659,.724,.063,5);
  for(let k=0;k<5;k++)s.box('bark',-.681+k*.176,.865,-.306,.014,.007,.084,.001);
  return work([-.329,.864,.051],'右侧土槽，左台逐穴插苗，下架收空钵。',{plug:port([-.31,.864,.011],Y),pot:port([.341,.349,0],Y)});
}
function tools(s,i){
  if(i===1){
    s.tile('oak',[[0,-.211],[.094,-.13],[.079,.014],[-.077,.014],[-.097,-.134]],.018,.036);
    for(const k of sides)s.rod('teak',[k*.085,.031,-.134],[k*.066,.047,.012],.012,6);
    s.rod('walnut',[0,.038,-.008],[0,.072,.296],.026,8,.021);
    s.rod('bronze',[0,.039,.002],[0,.045,.059],.029,7);
    return hand([0,.063,.21],'木铲窄头，两边收成浅槽。');
  }
  if(i===2){
    s.lathe(0,0,0,[[0,0,'old'],[.125,0,'copper'],[.162,.041],[.162,.228,'bronze'],[.109,.286,'brass'],[.069,.286,'wrought'],[.069,.21],[0,.202]],16);
    s.tube('copper',[[.125,.047,0],[.214,.099,0],[.319,.203,0],[.391,.283,0]],[.042,.031,.02,.026],9,.009);
    s.rod('old',[.373,.268,0],[.421,.32,0],.028,12,.076);
    s.rod('brass',[.421,.32,0],[.427,.327,0],.077,12);
    for(let j=-2;j<=2;j++)s.rod('wrought',[.424,.328,j*.021],[.433,.336,j*.021],.005,5);
    vine(s,'bronze',[[-.096,.245,0],[-.263,.269,0],[-.264,.103,0],[-.11,.053,0]],.021,7,14);
    return hand([-.263,.192,0],'铜壶长嘴向 +X，伞形喷头有分水孔，弯把位于反侧。');
  }
  if(i===3){
    s.box('oak',0,.031,0,1.404,.062,.086,.006);
    for(let j=0;j<6;j++){
      s.box('dark',-.625+.25*j,.062,0,.018,.009,.089,.002);
      s.box('teak',-.625+.25*j,.029,-.092,.038,.056,.111,.004);
    }
    return hand([0,.052,0],'六齿间距 0.25，与床孔列距一致。');
  }
  s.rod('teak',[0,.061,-.23],[0,.061,-.079],.007,10,.076);
  s.rod('walnut',[0,.061,-.079],[0,.061,.178],.076,9,.032);
  s.rod('oak',[-.116,.061,.184],[.116,.061,.184],.033,8);
  s.rod('bronze',[0,.061,-.077],[0,.061,-.056],.077,10);
  return hand([0,.066,.184],'钝木锥最大半径 0.077，横把置于手心。');
}
function stock(s,i,rng){
  if(i===1){
    trough(s,0,0,0,.479,.342,.065,'oak',.021);
    seeds(s,rng,['grainGold','twig','cereal'],0,.021,0,.196,.129,57,.02);
    return goods([0,.063,.166],'种子散布在木盘内。');
  }
  if(i===2){plug(s);return goods([0,.108,0],'土坨下窄上宽。按 plugBase 对准苗床孔底。','在制',{plugBase:port(O,[0,-1,0])})}
  if(i===3){
    bundle(s,rng,11,.432,'spring');
    for(let j=0;j<6;j++)s.egg('loam',...radial(.032,j*tau/6,.038),.036,.052,.037,7,4,true);
    return goods([0,.153,0],'根部沾泥，草绳束在茎基。','成品');
  }
  pot(s,0,0,0,.148,.23,'clay','ember','redClay',{foot:.651,belly:.871,mouth:1,n:14});
  return goods([.13,.218,0],'粗陶钵口内收，有露胎足和内壁。');
}
export function nursery(s,code,i,rng){return code===25?[bed,coldFrame,pool,planting][i-1](s,rng):code===26?tools(s,i):stock(s,i,rng)}
