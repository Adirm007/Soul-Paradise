import {S,O,X,NX,Y,NY,Z,NZ,TAU,socket,rect,add,mul,steps} from './kit.mjs';
import {even,tube,halfArc,lace,planks,upright,rock,cords,vessel,studs,PI} from './common.mjs';
import {bench,basket,crock,sack,pinWheel,hoopX,trough} from './props.mjs';
export const shaftHalf=.52,cageHeight=1.278;
function work(k,p,front,side=0,role='工具落点或握持面'){
  k.port('work',p,Y,role);k.stand(front,side);
}
function ore(k,x,y,z,r,n,grade=0){
  for(let i=0;i<n;i++){
    const a=i*2.39996,l=r*Math.sqrt(i/n),w=(1-l/(r*1.8))*[.18,.098,.052][grade];
    const pos=[x+l*Math.cos(a),y,z+l*Math.sin(a)];
    rock(k,i%4?'crystal':'shale',pos,w,w*k.random(.68,.98),w*1.08,k.random(.72,1.34),5,true);
    if(grade===0&&i%3===1)rock(k,'copper',add(pos,[.02,w*.589,0]),.039,.032,.036,.77,5,true);
  }
}
function shaft(k,n){
  if(n===1){
    k.cut('shale',rect(-.861,-.799,1.722,1.598,.091),-.448,-.07,.82,1,[rect(-shaftHalf,-shaftHalf,1.04,1.04)]);
    for(const t of S){
      k.block('oak',0,-.029,.68*t,1.575,.086,.312,.008,1.02,0);
      k.block('iron',0,.016,.547*t,2.229,.026,.038,.003,1.19,0);
      k.block('oak',.663*t,-.122,0,.279,.087,1.043,.006,.95,2);
      k.layerAt('gate'+t,[.267*t,0,0],u=>{
        // 中央分缝为吊缆预留 0.04。两侧导槽置于轮廓之外。
        planks(u,0,0,0,.493,1.036,.071,6,1.18,0,k.far);
        for(const x of [-.171,.171]){
          u.block('iron',x,.004,0,.054,.014,1.047,.002,1.27);
          for(const z of [-.432,.432])u.bolt(x,.012,z,.016,Y,'copper');
        }
        u.loop('iron',[.134*t,.025,0],.045,.059,.009,1.61,10,Z);
      });
      k.motion('gate'+t,'open','position','x',t*.267,t*.828);
      for(const x of [-.72,.72]){
        k.block('iron',x,.014,.683*t,.083,.019,.286,.002,1.31);
        for(const z of [.584,.782])k.bolt(x,.023,z*t,.022,Y);
      }
      if(!k.far)for(const x of even(5,1.29)){
        const z=t*k.random(.721,.804);
        if(t<0)rock(k,'crystal',[x,.013,z],.067,.051,.07,1.03,5,true);
      }
    }
    work(k,[.13,.026,0],1.209,.199,'滑盖拉手');k.port('hoist',O,Y,'井上架中心');k.port('bore',O,NY,'井口 1.04 方，沿 −Y 下放');
    k.info.aperture=[1.04,1.04];k.info.sweep='双盖沿 X 分别移开 0.561，轴心预留吊索缝';
  }else if(n===2){
    for(const s of S){
      const x=s*1.181;
      k.slab('stone',x,0,0,.259,.13,1.415,.009,.96);
      for(const t of S){
        k.bar('oak',[x,.1,.577*t],[x,2.318,.049*t],.132,.124,.011,1.13,X);
        k.block('iron',x,.19,.553*t,.169,.102,.162,.008,1.21);
      }
      for(const y of [.66,1.42,2.203])k.block('oak',x,y,0,.164,.093,1.39-.471*y,.007,1.15,2);
      k.block('iron',x,2.192,0,.197,.234,.251,.011,.97);
    }
    k.block('oak',0,2.398,0,2.651,.176,.189,.012,1.29,0);
    k.rod('iron',[-1.353,2.174,0],[1.422,2.174,0],.061,1.44,12);
    k.layerAt('drum',[0,2.174,0],u=>{
      u.rod('oak',[-.434,0,0],[.434,0,0],.158,1.19,14);
      for(const s of S)hoopX(u,'iron',s*.391,0,0,.224,.066,.103,1.24,14);
      for(const x of even(k.far?10:22,.69))hoopX(u,'rope',x,0,0,.174,k.far?.063:.032,.023,1.15,14);
      hoopX(u,'copper',1.358,0,0,.224,.036,.031,1,16);
      for(const v of S)u.rod('iron',[1.357,-.142,.161*v],[1.357,.142,-.161*v],.019,1.4,7);
    });
    k.motion('drum','phase','rotation','x',0,-TAU);
    // 腰高副轮经一对平行皮带边牵引上方卷筒。手柄在右前，不越过井口。
    k.block('oak',1.201,1.083,.323,.167,.243,.359,.007,.94);
    k.rod('iron',[1.128,1.104,.38],[1.418,1.104,.38],.051,1.27,9);
    for(const sign of S){
      const d=.217*sign;
      k.bar('canvas',[1.358,2.174+d*.335,d*.942],[1.358,1.104+d*.335,.38+d*.942],.028,.024,.004,[.46,.341,.26],X);
    }
    k.layerAt('winch',[1.358,1.104,.38],u=>{
      hoopX(u,'iron',0,0,0,.224,.044,.028,1.39,16);
      for(const v of S)u.rod('iron',[0,-.142,.161*v],[0,.142,-.161*v],.018,1.44,7);
      u.rod('oak',[0,.143,.163],[.187,.143,.163],.032,1.16,7);
    });
    k.motion('winch','phase','rotation','x',0,-TAU);
    k.port('axis',[0,2.174,0],X,'卷筒轴');k.port('out',[0,2,0],NY,'吊索向下，吊笼中心线');
    k.port('hoist',O,NY,'接井口中心');work(k,[1.498,1.247,.543],1.021,1.543,'摇柄外端');
    k.info.sweep='绞盘轴沿 X，手柄半径 0.217';
  }else if(n===3){
    k.slab('stone',-.386,0,0,.36,.146,.374,.015,.97);
    upright(k,-.386,.131,0,1.702,.194);
    k.block('oak',0,1.844,0,1.154,.169,.214,.012,1.29);
    k.bar('oak',[-.372,1.024,0],[.412,1.792,0],.136,.137,.008,.94);
    for(const y of [.217,.89,1.677])k.block('iron',-.386,y,0,.22,.082,.216,.007,1.35);
    for(const z of S)k.bolt(.362,1.817,.108*z,.028,mul(Z,z),'iron');
    k.port('cap',[0,1.928,0],Y,'上梁支撑');work(k,[.351,1.762,0],.581,.204,'角架下挂点');
  }else{
    for(const s of S)for(const x of [-.431,.431])upright(k,x,0,s*.355,1.237,.081);
    k.loft('iron',[
      [[-.173,.431,.142],[.173,.431,.142],[.173,.431,-.142],[-.173,.431,-.142]],
      [[-.526,1.19,.411],[.526,1.19,.411],[.526,1.19,-.411],[-.526,1.19,-.411]],
      [[-.491,1.21,.376],[.491,1.21,.376],[.491,1.21,-.376],[-.491,1.21,-.376]],
      [[-.151,.432,.124],[.151,.432,.124],[.151,.432,-.124],[-.151,.432,-.124]]
    ],1.21,{cap:false,tones:[.62,1.19,1.5,.55]});
    for(const s of S)k.block('oak',0,1.182,s*.407,1.091,.091,.078,.007,.96,0);
    k.layerAt('slide',O,u=>{
      u.block('iron',0,.41,0,.46,.047,.343,.004,1.4);
      u.rod('copper',[0,.411,.11],[0,.411,.478],.024,1.11,6);
    });
    k.motion('slide','open','position','z',0,.35);
    k.port('in',[0,1.21,0],Y,'毛矿入口');k.port('out',[0,.403,0],NY,'卸料口');
    work(k,[0,.411,.478],1.147,0,'滑阀柄');k.info.sweep='阀板向 +Z 退出 0.35';
  }
  return '井口盖板和卸斗滑阀独立操作，卷扬架垂直升降。井周空地避免放碎料，工作面见 work，单独校核 operator。';
}
function extraction(k,n){
  if(n===1){
    planks(k,0,.084,0,.717,.704,.084,5,.82,0,k.far);
    for(const s of S){
      for(const d of S)upright(k,.333*s,0,.324*d,.862,.056,'iron',1.21);
      for(const y of [.173,.421,.79]){
        k.block('iron',.331*s,y,0,.058,.063,.693,.004,1.35,2);
        k.block('iron',0,y,s*.327,.694,.063,.051,.004,1.35,0);
      }
      for(const x of even(5,.589))upright(k,x,.081,s*.324,.72,.025,'iron',1.13);
      for(const z of even(5,.54))upright(k,s*.326,.081,z,.72,.024,'iron',1.04);
      for(const d of S)k.rod('iron',[s*.331,.847,d*.324],[0,1.174,0],.019,1.44,6);
    }
    k.loop('copper',[0,1.192,0],.072,.087,.014,.95,12);
    k.port('lift',[0,cageHeight,0],Y,'吊眼，沿 Y 升降');k.port('goods',[0,.084,0],Y,'笼底');k.info.sweep='对准井轴，外廓须小于 1.04';
  }
  if(n===2){
    k.cut('oak',[[-.193,0],[.176,0],[.163,.054],[.056,.089],[-.089,.229],[-.173,.218]],-.112,.112,1.19);
    k.block('iron',-.124,.116,0,.041,.238,.241,.004,1.28,2);
    k.loop('rope',[-.167,.176,0],.121,.069,.012,1.19,12);
    k.port('grip',[-.251,.162,0],NX,'轮挡提绳');k.port('rail',O,NY,'放在单轨顶面');
  }
  if(n===3){
    for(const s of S){
      k.bar('iron',[-.368,.044,.094*s],[.089,.043,-.027*s],.054,.028,.003,1.32);
      k.layerAt('jaw'+s,[.057,.051,0],u=>{
        u.bar('iron',[0,0,0],[.143,0,.077*s],.057,.036,.003,1.57);
        u.block('iron',.201,.004,.071*s,.12,.089,.037,.006,1.51);
      });
      k.motion('jaw'+s,'open','rotation','y',s*.213,-s*.371);
      k.rod('oak',[-.417,.049,.108*s],[-.258,.042,.067*s],.037,1.19,8);
    }
    k.rod('copper',[.06,0,0],[.06,.097,0],.029,1.1,8);
    k.port('grip',[-.347,.042,0],NX,'双柄');k.port('work',[.263,.053,0],X,'夹口');
  }
  if(n===4){
    k.block('iron',0,.193,-.169,.13,.386,.046,.006,1.14);
    k.block('iron',0,.041,0,.083,.051,.356,.006,1.29);
    k.bar('iron',[0,.238,-.173],[0,.06,.071],.039,.043,.004,1.51,X);
    for(const y of [.293,.348])k.bolt(0,y,-.143,.018,Z,'copper');
    k.rod('iron',[0,.051,.139],[0,.078,.139],.193,1.36,12);
    k.band('copper',.071,.051,.201,.022,1.18,12,[0,0,.139]);
    k.port('wall',[0,.192,-.192],NZ,'井壁固定板');k.port('lamp',[0,.078,.139],Y,'托盘可用半径 0.179');
  }
  return '握持点与承托点按独立器具给出。吊笼只在通畅井道升降，矿灯托架不自带灯。';
}
function supply(k,n){
  if(n===1){
    basket(k,0,0,0,.269,.327,k.far,true);
    k.layerAt('stock',O,u=>{rock(u,'crystal',[0,.069,0],.421,.228,.423,1.08,7,true);ore(u,0,.239,0,.177,9);});
    k.port('grip',[0,.517,0],Y,'提梁');
  }
  if(n===2){
    for(let j=0;j<4;j++)k.turn(.12*j,[.014*j,.024*j,0],()=>{
      k.slab('crystal',0,0,0,.353,.029,.196,.006,.91+j*.12,.023);
      k.cut('copper',[[-.081,-.123],[.083,.071],[.083,.095],[-.081,-.111]],.022,.031,.93,1);
    });
    k.port('lift',[.024,.104,0],Y,'石片堆顶');
  }
  if(n===3){sack(k,0,0,0,.216,.401,[.71,.679,.693],'canvas',k.far);k.port('grip',[0,.344,0],Y,'袋口');}
  if(n===4){
    for(let i=0;i<6;i++)k.loop('rope',[0,i*.036+.019,0],.272+i%2*.009,.259,.021,1.09,18,Y);
    for(const s of S)k.loop('canvas',[s*.271,.107,0],.041,.124,.017,.81,11,Z);
    tube(k,'rope',[[.243,.198,0],[.339,.185,.092],[.372,.026,.192],[.39,.02,.269]],.021,1.06,6);
    k.port('lift',[.265,.218,0],Y,'扎带');k.port('end',[.39,.02,.269],Z,'缆端');
  }
  return '备料可独立取放，不占井口。筐内毛矿可隐藏，石片、粉袋、卷缆分别留提取面。';
}
function dressing(k,n){
  if(n===3){
    bench(k,1.722,.822,.791,6,k.far);
    for(const z of S)k.block('oak',0,.863,z*.369,1.723,.087,.049,.006,1.084);
    for(const x of [-.28,.281])k.block('oak',x,.849,0,.036,.065,.722,.004,1.25,2);
    for(const [i,x] of [-.558,0,.558].entries())k.port('fraction'+i,[x,.822,0],Y,'分级区，净宽 0.5');
    work(k,[0,.822,0],.891);return '分拣台沿 X 分成三段，物料独立配放。工作区三段均留取放余量。';
  }
  const [base,drop,w,l]=n===1?[.91,.373,.695,1.713]:n===2?[.62,.29,.568,2.2]:[.18,.44,.418,1.5];
  const slope=trough(k,w,l,.149,drop,base,n===1?'iron':'oak',1.14);
  for(const x of [-l*.362,l*.362])for(const z of S)upright(k,x,0,z*(w/2+.016),slope(x)-.056,.081);
  if(n===1){
    k.layerAt('screen',O,u=>{
      u.map(([x,y,z])=>[x,slope(x)+y,z],()=>{
        for(const z of even(7,w))u.block('iron',0,.044,z,l,.031,.029,.003,1.59,0);
        for(const x of even(k.far?12:21,l))u.block('iron',x,.027,0,.024,.022,w,.002,1.21,2);
      });
    });
    k.layerAt('stock',O,u=>u.map(([x,y,z])=>[x,slope(x)+y,z],()=>{
      ore(u,-.501,.061,0,.202,10,0);ore(u,.072,.061,0,.18,16,1);ore(u,.49,.061,0,.163,21,2);
    }));
  }
  if(n===2){
    k.layerAt('water',O,u=>u.map(([x,y,z])=>[x,slope(x)+y,z],()=>{
      u.block('tessera',0,.027,0,l,.052,w-.027,.002,[.42,.731,.91]);
      for(const x of even(9,l-.105)){
        const z=u.random(-.185,.185);
        u.block('tessera',x,.054,z,u.random(.064,.193),.007,.022,.002,1.21);
      }
    }));
    for(const x of even(6,l*.83))k.block('oak',x,slope(x)+.042,0,.038,.072,w,.006,.91,2);
  }
  if(n===4)k.layerAt('stock',O,u=>u.map(([x,y,z])=>[x,slope(x)+y,z],()=>ore(u,.173,0,0,.14,12,1)));
  k.port('in',[-l/2,base+drop,0],NX,'上游槽底');k.port('out',[l/2,base,0],X,'下游槽底');
  work(k,[0,slope(0)+.061,0],w/2+.501);k.info.flow=[l,-drop,0];
  return '沿 +X 逐级下降，接合时对齐上下游槽底。可拆在制物和筛面不改变产量。';
}
function tools(k,n){
  if(n===1){
    crock(k,'iron',0,0,0,.262,.097,1.52,'pan',k.far);
    for(const s of S)k.loop('copper',[.267*s,.081,0],.054,.073,.012,1.23,10,Y);
    k.port('grip',[.31,.083,0],X,'双耳');k.port('basin',[0,.021,0],Y,'盘底');
  }
  if(n===2){
    k.rod('oak',[-.454,.064,0],[.291,.062,0],.024,1.12,8);
    k.block('iron',.276,.064,0,.066,.041,.351,.005,1.23,2);
    for(const z of even(7,.343))k.bar('iron',[.292,.069,z],[.377,.005,z],.019,.024,.002,1.61);
    k.port('grip',[-.316,.064,0],NX,'耙柄');k.port('teeth',[.377,.005,0],X,'耙齿');
  }
  if(n===3){
    k.block('oak',0,.043,0,.862,.086,.579,.006,1,0);
    for(const x of [-.363,.363])k.block('iron',x,.199,0,.084,.359,.243,.009,1.29);
    k.layerAt('drum',[0,.326,0],u=>{
      u.rod('iron',[-.308,0,0],[.308,0,0],.225,1.44,14);
      u.rod('iron',[-.433,0,0],[.433,0,0],.055,1.11,10);
      for(const x of [-.289,.289])hoopX(u,'copper',x,0,0,.237,.038,.023,1.12);
      for(const a of even(9,TAU))u.turn(0,O,()=>u.block('iron',0,.213*Math.cos(a),.213*Math.sin(a),.552,.041,.034,.004,1.64));
    });
    k.motion('drum','phase','rotation','x',0,TAU);
    k.port('axis',[0,.326,0],X,'筒轴');k.port('work',[0,.567,0],Y,'进砂面');
  }
  if(n===4){
    k.block('oak',0,.024,0,.356,.048,.302,.004,.98);
    for(const s of S){
      k.block('oak',0,.151,s*.148,.362,.259,.026,.003,1.16);
      k.block('oak',s*.169,.151,0,.024,.259,.287,.003,.93);
      k.block('copper',0,.248,.151*s,.372,.033,.026,.002,.84);
    }
    k.rod('oak',[-.194,.267,0],[.193,.267,0],.021,1.06,6);
    k.port('grip',[0,.267,0],Y,'横握杆');k.port('bin',[0,.049,0],Y,'斗底');
  }
  return '筛床、洗槽、分拣台外置工具。独立握持或落地，转筒动作只随外部姿态。';
}
function fractions(k,n){
  if(n===1||n===2){
    rock(k,n===1?'crystal':'earth',O,.394,.108,.307,n===1?1.32:.714,8);
    ore(k,0,.058,0,.134,k.far?9:23,2);
    if(n===1)for(const x of even(7,.253))rock(k,'copper',[x,.109,k.random(-.053,.063)],.021,.019,.018,1.15,4,true);
    else for(const x of even(5,.286))rock(k,'mud',[x,.072,.091],.059,.036,.059,.89,5,true);
  }else if(n===3){
    rock(k,'crystal',O,.304,.21,.248,1.14,7);
    for(const i of [-1,0,1])rock(k,'copper',[.069*i,.142,.015*i],.091,.097,.064,.91,5);
  }else{
    ore(k,0,0,0,.143,10,1);
    for(const t of S)k.rod('bark',[-.113,.029,.089*t],[.162,.037,-.046*t],.012,1,5);
  }
  k.port('lift',[0,n===3?.244:.136,0],Y,'整组提取参考点');
  return '粒度与杂质按物料种类区分，逐组置于分拣台的独立承托面，不与台面烘合。';
}
export const mining={1:shaft,2:extraction,3:supply,4:dressing,5:tools,6:fractions};
