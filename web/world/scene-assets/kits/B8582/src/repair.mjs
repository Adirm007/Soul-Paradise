import {S,X,NX,Y,NY,Z,NZ,O,TAU,add,rect,circle,mul,steps} from './kit.mjs';
import {PI,even,rock,tube,cords,vessel,studs,planks,upright,halfArc} from './common.mjs';
import {bench,crock,wheel,hoopX,pinWheel} from './props.mjs';
import {gauge,wheelLine,railTop,barRail} from './rail.mjs';
const radius=.243;
function references(k,y,x=0){
  k.info.gauge=gauge;
  for(const s of S)k.port('line'+s,[x,y,s*gauge/2],Y,'轨心投影');
}
function bay(k,n){
  references(k,n===1?railTop:n===2?.334:n===3?.62:0);
  if(n===1){
    // 和 RTE-04A 对齐。中央窗口长 1.58、宽 0.482，盖板可完全撤下。
    k.cut('stone',rect(-1,-1,2,2),-.244,-.092,.89,1,[rect(-.241,-.79,.482,1.58)]);
    k.block('shale',0,-.89,0,1.631,.132,.569,.012,.81);
    for(const s of S){
      k.block('stone',0,-.534,s*.293,1.662,.638,.105,.009,.81);
      k.block('stone',s*.842,-.537,0,.104,.633,.493,.006,.89);
      k.block('oak',0,-.079,s*.381,2,.034,.248,.004,1.11,0);
      k.block('iron',0,-.065,s*.228,1.612,.054,.041,.005,1.17,0);
      for(const x of even(9))k.block('oak',x,-.048,s*.743,.213,.101,.461,.006,k.random(.823,1.231),2);
      for(const x of even(7))k.bolt(x,-.025,s*.431,.023,Y,'copper');
      barRail(k,[[-1,s*gauge/2],[1,s*gauge/2]],k.far);
      for(const z of S)k.port('track.'+(s===1?'E':'W')+(z<0?'−':'+'),[s,railTop,z*gauge*.5],mul(X,s),'接矿轨轨顶');
      k.port(s===1?'E':'W',[s,0,0],mul(X,s),'接矿轨路心');
    }
    for(const x of [-.897,.897])k.block('iron',x,-.043,0,.207,.088,.502,.005,1.124);
    k.layerAt('cover',O,u=>{
      // 相邻小盖板借整块薄衬承托，分缝下也有实面，卸盖时与八片面板一起取走。
      u.block('iron',0,-.047,0,1.578,.018,.449,.003,.73);
      for(const x of even(8,1.561)){
        u.block('iron',x,-.019,0,.188,.045,.462,.004,1.55,2);
        for(const t of S)u.block('iron',x+.058*t,.005,0,.02,.009,.389,.002,1.94);
      }
      for(const x of [-.694,.694])u.loop('copper',[x,.014,0],.063,.039,.009,1.12,10,Y);
    });
    k.port('work',[0,-.824,0],Y,'检修坑底');k.port('lid',[0,0,0],Y,'可卸盖板');k.stand(1.364);
    k.info.sweep='整组盖板竖直取下，坑口不作落脚点';k.info.aperture=[1.58,.482];
  }else if(n===2){
    for(const z of wheelLine){
      k.slab('iron',0,0,z,.408,.055,.302,.007,1.18);
      k.rod('iron',[0,.039,z],[0,.23,z],.091,1.19,10);
      k.band('copper',.179,.059,.111,.035,.97,12,[0,0,z]);
      k.layerAt('jack'+z,[0,0,z],u=>{
        u.rod('iron',[0,.034,0],[0,.289,0],.041,1.77,10);
        tube(u,'iron',steps(39,i=>[.047*Math.cos(i*.998),.087+i*.005,.047*Math.sin(i*.998)]),.009,1.87,4);
        u.block('iron',0,.307,0,.229,.057,.168,.006,1.24);
        for(const x of S)u.block('copper',x*.089,.349,0,.044,.069,.148,.005,.91);
      });
      k.motion('jack'+z,'lift','position','y',0,.159);
    }
    k.rod('iron',[0,.128,-.452],[0,.128,.528],.028,1.34,7);
    k.layerAt('drive',[0,.128,.537],u=>pinWheel(u,O,.103));
    k.motion('drive','lift','rotation','z',0,TAU*3);
    k.port('work',[0,.336,0],Y,'两承台同步举升');k.stand(.968);k.info.sweep='沿 +Y 上升 0.159，正面手轮旋转三周';
  }else if(n===3){
    bench(k,.582,.51,1.149,6,k.far,false);
    k.block('iron',0,.556,0,.251,.092,1.187,.007,1.42,2);
    for(const z of wheelLine)k.cut('copper',[[-.141,.58],[.141,.58],[.141,.739],[.067,.739],[0,.626],[-.067,.739],[-.141,.739]],z-.041,z+.041,.92);
    for(const z of even(15,.936))k.block('canvas',.091,.604,z,.041,.008,.009,.001,1);
    k.port('work',[0,.68,0],Y,'横轴 V 口');k.stand(.94);
  }else{
    for(const z of [-.631,.631]){
      for(const s of S)k.bar('oak',[s*.439,0,z],[s*.051,1.551,z],.101,.101,.009,1.17);
      k.block('iron',0,.294,z,.757,.091,.117,.007,1.42);
      k.block('iron',0,1.404,z,.242,.212,.141,.009,1.27);
    }
    k.block('iron',0,1.561,0,.163,.134,1.593,.009,1.34,2);
    for(const z of wheelLine){
      k.rod('copper',[0,1.401,z-.071],[0,1.401,z+.071],.119,1.12,12);
      for(const x of [-.063,.063])k.rod('rope',[x,1.387,z],[x,.788,z],.016,1.09,6);
      k.loop('iron',[0,.791,z],.065,.076,.014,1.49);
      tube(k,'iron',[[0,.732,z],[0,.617,z],[.052,.591,z],[.088,.64,z]],.021,1.55,6);
    }
    k.port('work',[.053,.613,0],NY,'双钩间中心，两钩同轨距');k.stand(1.098);
  }
  return '沿本地 X 对准 RTE-04A，轮轨中心分别在 z=±0.34。盖板撤下须封坑。工位和夹持面按各自挂点安装。';
}
function tools(k,n){
  if(n===1){
    k.block('iron',0,.084,0,.065,.043,gauge+.237,.004,1.63,2);
    for(const z of wheelLine){
      k.block('copper',0,.061,z,.134,.049,.108,.004,1.06,2);
      k.block('iron',0,.034,z+Math.sign(z)*.047,.117,.068,.028,.003,1.59);
    }
    for(let j=0;j<17;j++)k.block('canvas',.012,.107,(j-8)*.033,j%4?.019:.039,.006,.006,.001,1.45);
    references(k,.034);k.port('grip',[0,.094,0],Y,'跨轨量规');
  }else if(n===2){
    crock(k,'copper',0,0,0,.117,.242,.89);
    k.band('iron',.175,.028,.112,.022,1.35,12);
    tube(k,'copper',[[.076,.087,0],[.146,.123,0],[.226,.243,0],[.386,.341,0]],[.029,.024,.018,.006],1.06,7);
    k.loop('iron',[-.128,.146,0],.093,.094,.015,1.37);
    k.rod('iron',[0,.224,0],[0,.262,0],.077,1.17,10);
    k.port('grip',[-.219,.147,0],NX,'提把');k.port('spout',[.386,.341,0],X,'长嘴');
  }else if(n===3){
    k.cut('iron',[[-.193,0],[.193,0],[.193,.173],[.129,.173],[.115,.053],[-.113,.053],[-.133,.177],[-.193,.177]],-.059,.059,1.42);
    k.rod('iron',[-.246,.119,0],[.254,.119,0],.018,1.74,8);
    k.rod('copper',[.186,.117,0],[.236,.117,0],.036,1.01,8);
    k.rod('oak',[.226,.119,-.113],[.226,.119,.119],.015,1.01,6);
    k.port('grip',[.226,.119,0],X,'夹紧柄');k.port('work',[0,.071,0],Y,'夹持面');
  }else{
    k.loop('iron',[0,.573,0],.039,.048,.01,1.18);
    k.rod('rope',[0,.557,0],[0,.159,0],.006,1.24,5);
    vessel(k,'copper',0,0,0,[[0,0],[.073,.118],[.071,.159],[.027,.191],[0,.191]],1.12,9);
    k.port('grip',[0,.621,0],Y,'悬点');k.port('tip',O,NY,'重垂尖端');
  }
  return '校正工具可在检修工作区单独摆放。量规基线等于轨距，垂锤沿局部 −Y 悬挂。';
}
function salvage(k,n){
  if(n===1){
    k.rod('iron',[0,radius,-.516],[0,radius,.516],.049,1.32,10);
    for(const z of wheelLine){
      k.turn(-PI/2,[0,0,z],()=>{
        wheel(k,0,radius,0,radius,.085,k.far,true);
        hoopX(k,'iron',-Math.sign(z)*.061,radius,0,radius+.026,.024,.038,1.71,14);
      });
    }
    references(k,0);k.port('axle',[0,radius,0],Z,'轴心沿 Z，轮面零高贴轨顶');
    k.info.radius=radius;
  }else if(n===2){
    for(const x of [-.154,.154])k.map(([a,y,z])=>[x+a,y,z],()=>{
      const pts=[...steps(11,i=>[.129*Math.cos(i*PI/10),.126*Math.sin(i*PI/10)]),
        ...steps(11,i=>[.088*Math.cos(PI-i*PI/10),.083*Math.sin(PI-i*PI/10)])];
      k.cut('copper',pts,-.092,.092,1.08);
      for(const s of S)k.block('iron',s*.112,.016,0,.059,.032,.197,.003,1.27);
    });
    k.port('seat',[.154,.081,0],NY,'半圆内壁');
  }else if(n===3){
    tube(k,'iron',[[0,.047,-.507],[.016,.047,-.213],[.113,.056,.073],[.122,.052,.313],[.141,.047,.498]],.048,1.57,9,X);
    k.port('bend',[.113,.056,.073],Y,'偏轴拐点');
  }else{
    for(const [i,z] of [-.116,0,.119].entries()){
      const d=[.33,.246,.29][i];
      k.map(([x,y,v])=>[x,y+.063,v],()=>barRail(k,[[-d,z],[d-.069,z]],k.far));
    }
    k.port('end',[.261,.086,-.116],X,'轨头截面');
  }
  k.port('lift',[0,n===1?.483:.144,0],Y,'整组取放参考点');
  return '轮对按轨顶安放，轮缘落入内侧间隙。弯轴和废轨各自成组，只作工位物料。';
}
export const repairs={28:bay,29:tools,30:salvage};
