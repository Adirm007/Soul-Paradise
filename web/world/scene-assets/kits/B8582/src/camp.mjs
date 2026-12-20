import {S,X,Y,Z,O,NY,NZ,NX,TAU,steps,add,mul,rect,rot,circle} from './kit.mjs';
import {PI,even,cloth,lace,tube,cords,studs,rock,halfArc,tripod,planks,vessel,polarAt} from './common.mjs';
import {Prop,cushion,hoopX,wheel,crock,sack,basket,pinWheel,bench} from './props.mjs';
import {seed,blade,green,lime,cream,dry,ring,stem} from './botany.mjs';
const flax=[1.13,.99,.87],hem=[.81,.37,.29],wool=[1.04,1.09,1.17];
const top=2.116,front=.986,half=1.32;
function wedge(k,n){
  if(n===1){
    for(const t of S){
      const z=t*.927;
      for(const s of S){
        k.rod('oak',[s*1.266,0,z],[0,top,z],.038,1.19,8,.031);
        k.rod('oak',[s*1.12,.192,z],[s*1.052,.091,z],.029,.97,6);
      }
      cords(k,0,top-.123,z,.083,.119,4);
    }
    k.rod('oak',[0,top,-1.11],[0,top,1.115],.045,1.28,9);
    // 从脊到下摆，纵向轻垂。布内侧留暗衬，前面的三角入口没有中柱。
    for(const s of S){
      const at=(u,v)=>[s*(u*half+.019+.023*Math.sin(PI*u)*Math.sin(6*PI*v)),
        top+.02-u*(top-.012)-.044*Math.sin(PI*v)*Math.sin(PI*u),front*(v*2-1)];
      k.layerAt(s===1?'fly.east':'fly.west',O,u=>{
        cloth(u,'canvas',at,k.far?4:9,k.far?4:12,[-s*.017,-.009,0],flax,-s);
        for(const j of [0,.5,1]){
          const line=steps(9,i=>add(at(i/8,j),[s*.007,.004,0]));
          tube(u,'canvas',line,j===.5?.012:.024,hem,5);
        }
        for(const j of [.873,.925,.977]){
          const path=steps(15,i=>add(at(j,i/14),[s*.01,.004,0]));
          tube(u,j===.925?'felt':'canvas',path,j===.925?.029:.012,j===.925?wool:hem,5,X);
        }
      });
    }
    k.layerAt('rear',O,u=>u.cut('canvas',[[-1.32,.011],[1.32,.011],[0,top+.017]],-1.004,-.983,[.83,.71,.67]));
    k.layerAt('fascia',O,u=>{
      // 入口上方留出立领，门下净空以实际坡面为准。
      u.cut('canvas',[[-.462,1.402],[.462,1.402],[0,top+.017]],.982,1.012,flax);
      for(const s of S)u.cut('canvas',[[.416*s,.009],[1.32*s,.009],[.416*s,1.462]],.982,1.009,[.97,.85,.69]);
      u.block('felt',0,1.423,1.018,.897,.078,.038,.005,wool);
      for(const s of S)u.rod('oak',[s*.43,0,.972],[s*.43,1.412,.972],.024,1.09,8);
    });
    k.port('entry',[0,0,front],Z,'帐口净宽 0.81，高 1.38，低头进入');k.port('curtain',[0,1.392,1.035],Z,'卷帘轴');
    k.port('mat',O,Y,'垫布中心');k.port('bed',[0,.023,-.161],Y,'寝具长边沿 X，正面 +Z');
    for(const s of S)for(const t of S)k.port('guy.'+s+'.'+t,[1.07*s,.465,t*front],mul(X,s),'边绳耳');
    k.stand(1.384);k.info.opening=[.81,1.38];
  }else if(n===2){
    for(const s of S)for(const t of S){
      const a=[1.07*s,.465,t*front],b=[1.548*s,.063,t*1.162];
      lace(k,a,b,.019,.013);k.loop('iron',a,.042,.042,.009,1.44,9);
      k.rod('iron',[s*1.522,-.13,1.162*t],[s*1.586,.139,1.162*t],.021,1.48,6);
      k.rod('iron',[s*1.609,.133,t*1.162],[s*1.537,.133,t*1.162],.024,1.34,7);
      k.port('guy.'+s+'.'+t,a,mul(X,-s),'接帐边');k.port('stake.'+s+'.'+t,b,Y,'桩顶绳眼');
    }
  }else if(n===3){
    k.layerAt('drop',O,u=>{
      cloth(u,'felt',(a,b)=>[(a-.5)*.862,-b*1.363,.018*Math.sin(a*PI*8)*(.2+b*.8)],12,4,[0,0,-.013],wool,-1);
      for(const x of [-.387,.387])u.block('canvas',x,-.687,.018,.032,1.333,.018,.002,flax,1);
      u.block('canvas',0,-1.34,.024,.85,.038,.026,.002,hem);
    });
    k.layerAt('roll',O,u=>{
      u.rod('felt',[-.455,0,0],[.455,0,0],.083,wool,12);
      for(const x of [-.307,.307])hoopX(u,'canvas',x,0,0,.094,.052,.018,flax,10);
    });
    k.motion('drop','open','scale','y',1,.021,1);k.motion('roll','open','position','y',-1.288,.004,1);
    k.port('curtain',O,NZ,'轴心，卷起露出入口');k.port('pull',[.319,-1.242,.066],Z,'闭态拉带');
  }else{
    cushion(k,0,0,0,2.198,.023,1.756,'felt',.91,k.far);
    for(const z of [-.783,.783])k.block('canvas',0,.021,z,2.023,.011,.036,.002,flax,0);
    k.port('bed',[0,.023,-.161],Y,'铺具承面');k.port('front',[0,.023,.843],Z,'入口方向');
  }
  return '帐口朝 +Z。绳桩置于侧沿，入口和门外站位不得占地。顶布与帐口可分组让视。';
}
function bedding(k,n){
  if(n===4){
    cushion(k,0,0,0,.439,.21,.317,'canvas',[.88,.63,.52],k.far);
    for(const x of [-.121,.121])k.block('felt',x,.114,0,.053,.21,.324,.011,.91,2);
    halfArc(k,'rope',[0,.2,0],.079,.064,.013,1.11);
    k.block('copper',0,.101,.161,.053,.055,.021,.003,.94);
    k.port('grip',[0,.264,0],Y,'提环');k.port('front',[0,.103,.176],Z,'扣面');
    return '独立收纳包，可放在睡袋一端。';
  }
  const H=[0,.148,.124,.078][n];
  cushion(k,0,0,0,1.844,H,.814,n===1?'felt':n===2?'straw':'canvas',n===1?1.07:n===2?.99:[.85,.687,.575],k.far);
  if(n===1){
    cushion(k,.169,.085,0,1.409,.122,.803,'canvas',hem,k.far);
    cushion(k,-.682,.117,0,.369,.128,.648,'canvas',flax,k.far);
    k.rod('canvas',[-.469,.207,-.387],[-.469,.207,.387],.072,[1.29,1.047,.968],10);
    for(const z of [-.374,.374])k.rod('canvas',[-.45,.151,z],[.791,.151,z],.021,flax,6);
    if(!k.far)for(const x of even(14,1.173,.205))k.bar('canvas',[x,.213,-.046],[x+.023,.213,.044],.007,.008,0,flax,Y);
  }else if(n===2){
    for(let i=0;i<(k.far?12:36);i++){
      const z=k.random(-.36,.36),x=k.random(-.081,.081);
      k.rod('straw',[x-.89,.081,z],[x+.912,k.random(.055,.123),z+.034],k.random(.008,.019),k.random(.81,1.48),4);
    }
    for(const x of [-.76,-.316,.316,.76])k.loop('rope',[x,H*.5,0],.423,.078,.012,1.18,14,X);
  }else{
    for(const x of even(7,1.701))cushion(k,x,H*.67,0,.241,.073,.749,'felt',k.random(.74,1.08),true);
    for(const z of [-.376,.376])k.block('canvas',0,.081,z,1.763,.059,.04,.006,flax,0);
  }
  k.port('head',[-.5,H,0],Y,'铺头格');k.port('tail',[.5,H,0],Y,'铺尾格');
  for(const s of S)k.port('stand'+s,[s*.5,0,1],NZ,'长边交互格');
  k.port('front',[0,H,.405],Z,'床边');k.info.cells=[[0,0],[1,0]];
  return '床头 −X，床尾 +X，两格铺位。长边 +Z 预留交互，单独装配，无占用人信息。';
}
function hearth(k,n){
  if(n===1){
    ring(11,(a,i)=>{
      const p=polarAt(O,.474,a,-.017);
      k.turn(-a,p,()=>rock(k,i%3?'stone':'shale',O,.228,k.random(.154,.267),.334,k.random(.67,1.03),6,k.far));
    });
    k.port('fuel',O,Y,'柴架脚');k.port('tripod',O,Y,'三脚架中心轴');k.port('safe',[0,0,.957],NZ,'火圈外');
  }
  if(n===2){
    for(const s of S)for(const a of [-.87,.87]){
      const p=[.262*s,.048,a*.243],q=[-.067*s,.331,-a*.06];
      k.rod('bark',p,q,.053,k.random(.72,1.17),7,.046);
    }
    k.layerAt('flame',O,u=>{
      ring(7,(a,i)=>{
        const base=polarAt(O,.119,a,.091),h=i%3===0?.312:.214;
        tube(u,'wick',[base,polarAt(O,.081,a+.44,h),polarAt(O,.037,a-.19,h+.086)],[.05,.042,.004],i%2?1.44:.86,5);
      });
    },false);
    k.port('core',[0,.224,0],Y,'可切换火焰，无场景光源');
  }
  if(n===3){
    for(const t of S)k.rod('char',[-.294,.052,t*.147],[.281,.059,t*.117],.064,1.2,8);
    k.rod('char',[.058,.144,-.271],[-.049,.144,.306],.056,1.26,8);
    if(!k.far)for(const x of even(9,.465))k.block('char',x,.114,.145,.021,.018,.045,.003,1.85);
    k.port('char',[0,.139,0],Y,'炭层');
  }
  if(n===4){
    rock(k,'char',O,.853,.036,.791,1.9,12);
    for(let i=0;i<(k.far?9:26);i++)rock(k,'char',polarAt(O,k.random(.027,.294),k.random(0,TAU),.02),.069,.038,.071,k.random(.73,2.6),5,true);
    k.port('fuel',[0,.037,0],Y,'灰上柴架');
  }
  if(n===5){
    for(let i=0;i<14;i++)rock(k,'mud',polarAt(O,k.random(.11,.334),k.random(0,TAU),.001),k.random(.09,.24),.009,.122,[.52,.61,.77],6,true);
    k.port('damp',O,Y,'贴在灰床或湿泥上，不与亮焰重叠');
  }
  return '火心为同一地面中心，亮焰独立、默认熄灭。灰烬、焦炭和湿痕可替换，现场负责落光。';
}
function cooking(k,n){
  if(n===1){
    const feet=tripod(k,1.566,.842,.056,'oak',.071,-PI/2);
    for(let i=0;i<3;i++)k.port('stake'+i,feet[i],NY,'三脚接地点');
    for(let i=0;i<6;i++)k.loop('iron',[0,1.451-i*.059,0],.028,.043,.008,1.43,9,i%2?X:Z);
    tube(k,'iron',[[0,1.184,0],[0,1.108,0],[.017,1.079,0],[.05,1.092,0],[.054,1.126,0]],.013,1.43,6);
    k.port('hook',[.018,1.091,0],NY,'锅提梁挂点');k.stand(1.047);
  }else if(n===2){
    crock(k,'iron',0,0,0,.276,.358,.96,'jar',k.far);
    k.band('copper',.325,.028,.196,.029,.92,14);
    for(const s of S)k.loop('iron',[s*.253,.228,0],.043,.048,.014,1.44,10,X);
    halfArc(k,'iron',[0,.226,0],.267,.397,.017,1.45,14);
    k.port('hook',[0,.622,0],Y,'提梁中心');k.port('mouth',[0,.358,0],Y,'锅口');
  }else if(n===3){
    cushion(k,0,0,0,.418,.124,.536,'canvas',[.64,.378,.28],k.far);
    for(const x of [-.108,.107])k.block('felt',x,.069,0,.056,.121,.54,.006,.76,2);
    k.rod('copper',[0,.073,.217],[0,.103,.326],.044,.95,9);
    k.rod('oak',[0,.102,.313],[0,.11,.355],.033,1.2,7);
    k.port('mouth',[0,.11,.355],Z,'塞头');
  }else{
    sack(k,0,0,0,.217,.418,flax,'canvas',k.far);
    k.port('grip',[0,.365,0],Y,'收口绳');
  }
  return '三脚架对准火心，圆锅按提梁中心接吊钩。水袋和粮袋另放火圈外。';
}
function patrol(k,n){
  if(n===1){
    vessel(k,'iron',0,0,0,[[0,0],[.17,0],[.175,.034],[.147,.077],[0,.083]],1.21,12);
    vessel(k,'glass',0,0,0,[[.129,.076],[.133,.18],[.12,.343],[.105,.336],[.112,.085],[.129,.076]],.99,12);
    k.layerAt('flame',O,u=>seed(u,[0,.177,0],.041,.094,.043,[1.27,.97,.63],'wick',8),false);
    k.rod('copper',[0,.066,0],[0,.127,0],.034,.93,8);
    for(const a of even(4,TAU))k.rod('iron',polarAt(O,.147,a,.065),polarAt(O,.137,a,.36),.014,1.32,6);
    vessel(k,'iron',0,0,0,[[0,.336],[.174,.336],[.175,.367],[.086,.422],[.08,.471],[0,.474]],1.28,12);
    k.band('copper',.359,.024,.164,.019,1.27,12);
    halfArc(k,'iron',[0,.424,0],.135,.174,.012,1.69);
    k.layerAt('shade',O,u=>{
      for(let i=0;i<9;i++){
        const a=-PI*.76+i*PI*.17;
        u.turn(a,O,()=>u.block('iron',0,.21,.158,.089,.259,.016,.004,1.14));
      }
    });
    k.motion('shade','open','rotation','y',0,PI,1);
    k.port('grip',[0,.597,0],Y,'提环');k.port('lens',[0,.206,.154],Z,'开启后朝向');k.port('core',[0,.177,0],Y,'独立灯芯');
  }
  if(n===2){
    k.slab('oak',0,0,0,.503,.057,.385,.008,1.1);
    for(const s of S)k.block('iron',0,.191,.097*s,.314,.279,.041,.007,1.16);
    k.rod('copper',[0,.229,-.083],[0,.229,.083],.131,1.15,12);
    k.layerAt('crank',[0,.227,.177],u=>pinWheel(u,O,.126));
    k.motion('crank','phase','rotation','z',0,TAU);
    k.map(([x,y,z])=>[x,.272+z,-.103-y],()=>vessel(k,'copper',0,0,0,[[.026,0],[.043,.163],[.128,.297],[.126,.311],[.112,.311],[.026,.172],[.017,.022]],1,12));
    k.port('grip',[.126,.227,.295],Z,'摇柄绕 Z 转一周');k.port('horn',[0,.272,-.414],NZ,'喇叭口');k.stand(.68);
  }
  if(n===3){
    tripod(k,1.063,.412,.037,'oak',.041,-PI/2);
    k.rod('iron',[0,.993,0],[0,1.129,0],.052,1.34,9);
    k.layerAt('scope',[0,1.14,0],u=>{
      u.rod('copper',[0,0,-.485],[0,0,-.094],.113,1.12,14,.086);
      u.rod('iron',[0,0,-.097],[0,0,.284],.081,1.57,12,.049);
      for(const z of [-.497,-.235,-.111,.247])u.rod('copper',[0,0,z],[0,0,z+.035],z===.247?.064:.116,1.27,12);
      u.rod('tessera',[0,0,-.509],[0,0,-.497],.095,[.49,.66,.96],14);
      u.rod('iron',[0,0,.264],[0,0,.323],.058,.69,10);
    });
    k.motion('scope','tilt','rotation','x',-.15,.52,.56);
    k.port('pivot',[0,1.14,0],X,'俯仰轴 −0.15 至 0.52 弧度');k.stand(.689);
  }
  if(n===4){
    crock(k,'copper',0,0,0,.166,.363,.83);
    for(const x of S)k.rod('oak',[x*.234,0,0],[x*.363,.765,0],.026,1.15,7);
    vessel(k,'canvas',0,0,0,[[.039,.346],[.422,.743],[.431,.784],[.411,.784],[.025,.354],[.039,.346]],flax,12);
    k.band('copper',.748,.047,.433,.019,1.06,12);
    k.port('outlet',[0,.346,0],NY,'收束口对准容器');k.stand(.746);
  }
  return '可放置设施，手柄和遮光罩有独立活动层。灯效只受外部状态控制，不自带照明、音效或视野。';
}
export const personal={1:wedge,2:bedding,3:hearth,4:cooking,5:patrol};
