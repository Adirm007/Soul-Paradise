// FOD-19～21 · 盐带只在桶口下方。卤液、封布单独显示，关闭任一层不会改变木料。
import {rest,sides,PI,tau,half,sin,cos,min,max,range,row,loop,radial,pick,port,O,Y,Z,work,hand,goods,hinge,slide,veil,post,planks,
  plankTable,strap,pin,bolt,stoneSlab,loopTube,vine,leaf,pot,seeds} from './kit.mjs';
import {tub,liquid,dipper,lids,shelf} from './pantry.mjs';
import {clampTool} from './ceramics.mjs';
function brineCask(s,rng,small=false){
  const r=small?.26:.458,h=small?.561:.911,m=r*.899;
  const R=tub(s,r,h,0,{n:16,bulge:.101,grips:!small,dose:small?.032:.047});
  // 内侧盐霜顺木缝爬升，一段风化外带藏在桶箍下方。
  for(let i=0;i<43;i++){
    const a=rng(-1.2,2.56),t=rng(.781,.896),u=R(t);
    s.pose(radial(u*.994,a,h*t),[0,a,0],b=>b.box(i%4?'saltRock':'chalk',0,0,0,rng(.012,.044),rng(.007,.026),.012,.002));
  }
  veil(s,'brine',b=>{
    liquid(b,m*.931,h*.817,'oil','stock');
    for(let i=0;i<12;i++){
      const a=i*tau/12,A=radial(m*.239,a,h*.816),B=radial(m*.769,a+.38,h*.826);
      leaf(b,i%2?'sage':'spring',A,B,[m*.18*cos(a),.014,-m*.18*sin(a)],.42);
    }
  });
  veil(s,'cloth',t=>lids(t,m*1.018,h+.012,small?'red':'linen'),small);
  return {rim:port([0,h,0],Y),juice:port([0,h*.817,0],Y)};
}
function oak(s,rng){
  const ports=brineCask(s,rng);
  return work([0,.911,.211],'底圈落地。盐带在上箍下，卤液和封布单独切换。压石插入前先撤布。',ports);
}
function slab(s){
  for(const a of sides){
    stoneSlab(s,'ashlar',a*.533,.074,0,.292,.148,.906,.059);
    stoneSlab(s,'granite',a*.531,.362,0,.201,.516,.738,.038);
  }
  stoneSlab(s,'stone',0,.682,0,1.558,.178,.983,.079);
  stoneSlab(s,'lime',0,.789,0,1.472,.036,.893,.053);
  for(const a of sides)s.box('slate',a*.614,.819,0,.046,.044,.786,.005);
  s.box('slate',0,.818,-.37,1.257,.044,.051,.006);
  for(const a of sides)s.box('bronze',a*.071,.765,.49,.023,.076,.179,.005);
  s.box('old',0,.747,.49,.131,.031,.182);
  return work([0,.807,.092],'台下两石墩承重，台沿导汁口朝前。中央留压菜面。',{stone:port([.312,.807,.038],Y),leaves:port([-.301,.807,-.013],Y)});
}
function dryer(s){
  for(const k of sides){
    s.box('bark',k*.494,.038,0,.132,.076,.858,.008);
    s.box('teak',k*.494,.181,-.329,.098,.262,.091,.005);
    s.box('walnut',k*.494,.091,.329,.098,.111,.087,.006);
  }
  s.pose([0,.211,0],[.256,0,0],b=>{
    row(12,1.124,(x,i,d)=>b.box(i%2?'teak':'oak',x,0,0,d-.019,.061,.87,.006));
    for(const k of sides){
      b.box('walnut',k*.564,.01,0,.067,.118,.894,.008);
      b.box('dark',0,-.027,k*.32,1.087,.074,.078);
      b.box('old',k*.57,.022,.329,.082,.12,.072,.006);
    }
    b.box('cut',0,.068,.39,1.107,.044,.033,.004);
  });
  return work([0,.241,0],'前低后高，四脚支承在台面或地面。板间沥水，前挡条限位。',{normal:port([0,.241,0],[0,cos(.256),sin(.256)])});
}
function stand(s){
  shelf(s,1.79,.927,[.186,1.091],'walnut',{cross:true});
  for(const a of sides){
    s.box('oak',a*.364,.217,0,.071,.061,.729,.007);
    s.rod('bronze',[a*.57,1.158,-.283],[a*.57,1.158,.31],.023,8);
  }
  s.box('dark',0,.63,-.401,1.613,.109,.069,.006);
  for(let j=0;j<4;j++)s.box('brass',-.582+j*.384,.663,-.338,.033,.116,.072,.007);
  return work([0,.187,.225],'下层留给封布小桶，上沿用来搁绳带。中央可从正面系紧。',{sealed:port([0,.186,0],Y),tie:port([.319,1.091,.067],Y)});
}
function tools(s,i){
  if(i===1){clampTool(s,.52,.061,true);return hand([0,.049,.19],'木夹宽口留空，末端磨浅。')}
  if(i===2){
    s.cyl('grit',0,.058,0,.245,.116,15,.249,.019);
    s.cyl('lime',0,.119,0,.204,.011,15);
    s.box('granite',0,.157,0,.233,.067,.061,.01);
    for(const a of sides)s.cyl('slate',a*.095,.131,0,.044,.066,8);
    return hand([0,.187,0],'平底圆石，短提梁避开桶口。');
  }
  if(i===3){dipper(s,.134,.539,'copper','teak');return hand([0,.106,.391],'铜勺有内壁、收口和木柄铜套。')}
  for(const r of [.176,.199,.222])s.ring('sack',0,.025,0,r,.011,18,6);
  s.box('old',0,.023,.193,.083,.046,.073,.007);
  s.box('brass',0,.05,.196,.023,.015,.081,.003);
  vine(s,'rope',[[.032,.028,.209],[.094,.028,.264],[.212,.024,.182],[.302,.019,.197]],.012);
  return hand([0,.047,.206],'叠盘盖带带有铜扣，自由尾端朝右。');
}
function stock(s,i,rng){
  if(i===1){
    pot(s,0,0,0,.221,.077,'tide','pool','bone',{mouth:1,belly:.89,thick:.063});
    for(let j=0;j<32;j++){
      const r=rng(.023,.149),h=.095-r*.226;
      s.pose(radial(r,rng(0,tau),h),[rng(-.34,.299),j,.153],b=>b.box(j%3?'fresh':'saltRock',0,0,0,rng(.048,.096),.016,rng(.034,.071),.004));
    }
    return goods([0,.071,.213],'釉盘盛不规则薄盐片。');
  }
  if(i===2){
    for(let j=0;j<12;j++){
      const a=j*tau/12,x=.132*cos(a);
      s.rod(j%2?'turnip':'heart',[x*.68,.072,.223],[x*.581,.079,-.038],.021,6,.014);
      leaf(s,pick(['spring','parsley','sage','mint'],j),[x*.489,.085,.054],[x,.111+sin(a)*.023,-rng(.139,.32)],[.073,.014,.027],.62);
    }
    for(const z of [.065,.093])loopTube(s,'rope',[0,.079,z],[.112,0,0],[0,.063,0],.009,12);
    return goods([0,.137,.078],'浅色菜茎成束扎紧，叶面有折脊。','在制');
  }
  if(i===3){
    const ports=brineCask(s,rng,true);
    return goods([0,.483,.257],'封布默认系上，仍可分别撤去封布和卤液。','成品',ports);
  }
  for(let j=0;j<43;j++){
    const x=rng(-.216,.235),q=rng(.009,.035),z=rng(-.137,.127);
    rest(s,b=>b.pose([x,0,z],[rng(-.24,.218),rng(0,tau),.224],t=>t.box(j%3?'saltRock':'fresh',0,0,0,q*1.178,q*.751,q,.002)));
  }
  return goods([0,.031,0],'少量晶屑无自发光，贴在支撑平面。','余料');
}
export function brine(s,code,i,rng){return code===19?[oak,slab,dryer,stand][i-1](s,rng):code===20?tools(s,i):stock(s,i,rng)}
