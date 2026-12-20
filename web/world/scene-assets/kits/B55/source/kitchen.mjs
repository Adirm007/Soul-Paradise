import {factory,sides,tau,radial,curve,arc,stop} from './bench.mjs';
import {post,planks,tableFrame,pin,strap,rails,apronGem,lip,handleRing,hoop,screen,moving,flatTray} from './joinery.mjs';
import {drawBowl} from './ware.mjs';

// FOD-07 · 灶膛为空，炉火、吊钩和锅都不绑在灶体上。
function arch(s,center,inner,outer,depth,n) {
  s.pose(center,[Math.PI/2,0,0],b=>{
    for(let i=0;i<n;i++){
      const a=(i+.023)*Math.PI/n, q=(i+.977)*Math.PI/n;
      const point=(r,t)=>[Math.cos(t)*r,-Math.sin(t)*r];
      const key=i===(n-1)/2,R=key?outer+.044:outer;
      b.tile(key?'lime':['stone','granite','ashlar','stone'][i%4],
        [point(key?inner-.064:inner,a),point(R,a),point(R,q),point(key?inner-.064:inner,q)],0,depth+(key?.046:0));
    }
  });
}
export const FOD_07_1=factory('FOD_07_1',s=>{
  s.box('coalstone',0,.07,0,1.907,.14,1.337,.036);
  for(let j=0;j<5;j++)s.box(['stone','granite','ashlar'][j%3],(j-2)*.388,.182,0,.382,.131,1.361,.02);
  s.box('soot',0,1.034,-.438,1.871,1.72,.336,.029);
  for(let j=0;j<7;j++){
    const num=j%2===0?4:5,w=1.85/num;
    for(let i=0;i<num;i++){
      s.box(j<3?'soot':['slate','coalstone','ashlar'][(i+j*2)%3],(i-(num-1)/2)*w,.346+j*.201,-.368,w-.007,.198,.208,.014);
    }
  }
  for(const k of sides){
    for(let i=0;i<6;i++){
      s.box(['granite','stone','ashlar'][i%3],.797*k,.361+.226*i,-.019,.298+(i%2)*.024,.228,.986-(i%2)*.057,.019);
    }
    for(const y of [.272,1.54])s.box('lime',.794*k,y,-.028,.354,.102,1.036,.017);
    s.box('iron',.793*k,1.679,.151,.194,.243,.2,.018);
    s.box('brass',.793*k,1.788,.151,.21,.061,.23);
    s.box('iron',.79*k,.954,.47,.097,.994,.045);
    for(const y of [.511,.742,.963,1.195,1.397])pin(s,.79*k,y,.503,.023);
    apronGem(s,.79*k,1.086,.49,.095,'wine');
  }
  arch(s,[0,1.073,-.183],.591,.822,.41,11);
  s.box('coalstone',0,1.932,-.383,1.68,.126,.574,.021);
  s.box('granite',0,2.042,-.388,1.459,.121,.479,.023);
  s.box('slate',0,2.138,-.394,1.121,.092,.428,.018);
  s.box('wrought',0,2.209,-.395,1.231,.081,.483,.01);
  s.box('old',0,2.24,-.394,1.257,.029,.498,.004);
  s.rod('wrought',[-.947,1.76,.151],[.947,1.76,.151],.04,12);
  for(const i of [-.925,-.56,.56,.925])s.rod('brass',[i-.029,1.76,.151],[i+.029,1.76,.151],.055,10);
  s.box('soot',0,.254,.123,1.21,.035,.806,.008);
  for(const k of sides) s.box('iron',0,.288,.123+k*.317,1.183,.056,.046,.006);
  for(let i=-5;i<=5;i++)s.box('wrought',i*.104,.323,.114,.059,.037,.801,.007);
  // 前沿只留灰槽，未置火、木柴或伪光。
  s.box('iron',0,.263,.541,1.226,.05,.081);
  for(const x of [-.536,-.47,.47,.536]) pin(s,x,.259,.583,.015);
});

function runner(s,x,y,z,w,d,drop,col='red'){
  s.box(col,x,y-.005,z,w,.01,d,.002);
  s.box(col,x,y-drop/2,z+d/2-.005,w,drop,.01,.002);
  for(const k of sides) {
    s.box('linen',x+k*(w*.5-.041),y,z,.019,.004,d,.001);
    s.box('linen',x+k*(w*.5-.041),y-drop/2,z+d/2+.001,.019,drop,.005,.001);
  }
  for(let i=0;i<15;i++)s.box(i%4===0?'linen':col,x+(i-7)*w/15,y-drop-.014,z+d/2-.004,w*.051,.035,.008,.001);
}
export const FOD_07_2=factory('FOD_07_2',s=>{
  for(const k of sides)for(const j of sides){
    s.box('dark',k*.8,.08,j*.33,.147,.16,.151,.012);
    s.box('old',k*.8,.042,j*.33,.152,.044,.16);
  }
  s.box('walnut',0,.168,0,1.847,.09,.839,.011);
  s.box('teak',0,.223,0,1.815,.043,.797);
  s.box('pitch',0,.484,-.367,1.787,.546,.065);
  for(const k of sides){
    s.box('bark',k*.849,.47,0,.093,.56,.791);
    s.box('teak',k*.863,.472,.01,.106,.546,.776);
    s.box('walnut',k*.843,.475,.359,.13,.54,.099,.01);
    strap(s,k*.843,.284,.42,.083,.133);
    strap(s,k*.843,.633,.42,.083,.133);
  }
  s.box('dark',0,.528,.001,1.642,.048,.781,.006);
  s.box('oak',0,.537,.379,1.65,.041,.031);
  for(const x of [-.345,.349])s.box('teak',x,.369,0,.055,.303,.72,.006);
  for(const k of sides){
    moving(s,'drawer'+(k<0?'L':'R'),[k*.389,.631,.001],{channel:k<0?'left':'right',axis:'z',start:.001,end:.392},a=>{
      a.box('bark',0,-.055,-.012,.737,.032,.621);
      rails(a,0,.004,0,.736,.619,.136,.035,['walnut','oak']);
      a.box('walnut',0,.003,.344, .758,.138,.093,.008);
      a.box('teak',0,.001,.388,.681,.109,.018);
      a.box('old',0,.003,.409,.116,.097,.027,.006);
      a.rod('brass',[0,.014,.4],[0,.014,.445],.026,9);
      handleRing(a,0,-.029,.445,.052);
      for(const i of sides)pin(a,i*.3,.001,.398,.012);
    });
  }
  planks(s,0,.81,0,1.95,.951,.104,4,['teak','walnut','teak','oak']);
  runner(s,.14,.82,.019,.482,.938,.083);
});

export const FOD_07_3=factory('FOD_07_3',s=>{
  tableFrame(s,1.965,.962,.835,{paint:'walnut'});
  planks(s,0,.835,0,1.98,.972,.109,5,['teak','oak','light','oak']);
  planks(s,0,.309,0,1.597,.649,.061,3,['bark','teak','walnut']);
  s.box('walnut',0,.889,-.456,1.965,.13,.058,.009);
  s.box('old',0,.963,-.457,1.976,.025,.069,.007);
  for(const k of sides){
    s.box('iron',k*.856,.775,0,.059,.123,.988);
    pin(s,k*.856,.797,.489,.017);
    s.rod('old',[k*.806,.889,-.449],[k*.806,.889,-.371],.029,10);
    s.rod('brass',[k*.806,.889,-.375],[k*.806,.935,-.375],.018);
  }
  s.layer('block',[-.273,.835,.024],b=>{
    b.box('walnut',0,.035,0,1.058,.07,.679,.015);
    for(let i=0;i<8;i++){
      b.box(['cut','oak','light'][i%3],(i-3.5)*.13,.061,0,.13,.034,.653,.004,2);
    }
    for(const k of sides)b.box('wrought',k*.503,.041,0,.031,.06,.694);
    for(let i=0;i<9;i++){
      const z=.122*Math.cos(i*1.47),x=Math.sin(18.26*i)*.245;
      b.pose([x,.078,z],[0,.23+Math.sin(i*2.43)*.47,0],q=>q.box('teak',0,0,0,.126+(i%3)*.053,.00048,.005,0));
    }
  });
  s.rod('brass',[.341,.697,.546],[.8,.697,.546],.018);
  for(const x of [.344,.801])s.rod('iron',[x,.697,.383],[x,.697,.553],.024);
  s.layer('cloth',[.57,.71,.545],a=>{
    for(let i=0;i<7;i++){
      const h=.314+Math.sin(i*1.683)*.018,X=(i-3)*.041,z=.025*Math.cos(1.4*i);
      a.box(i===1||i===5?'indigo':'linen',X,-h/2,z,.046,h,.034,.006,1);
      a.box('sack',X,.031-h,z+.017,.042,.016,.006,.001);
    }
  });
});

export const FOD_07_4=factory('FOD_07_4',s=>{
  for(const k of sides){
    for(const i of sides)post(s,k*.796,i*.339,.552,.147,'dark');
    s.box('bark',k*.793,.203,0,.135,.12,.778);
    s.box('walnut',0,.518,k*.364,1.777,.136,.112);
    s.box('iron',k*.797,.516,.412,.115,.17,.025);
    pin(s,k*.797,.53,.431);
  }
  s.box('teak',0,.204,0,1.681,.101,.115);
  s.box('granite',0,.603,0,1.908,.089,.923,.022);
  s.box('pool',-.315,.64,0,1.152,.064,.871,.013);
  for(const k of sides){
    s.box('stone',0,.736,k*.422,1.891,.22,.087,.015);
    s.box('lime',0,.85,k*.424,1.92,.067,.116,.011);
  }
  for(const x of [-.894,.274,.883]){
    s.box('stone',x,.74,0,.098,.216,.768,.01);
    s.box('lime',x,.851,0,.111,.064,.757,.008);
  }
  for(let i=0;i<6;i++)s.box(i%2?'teak':'oak',.574,.852,(i-2.5)*.123,.518,.065,.094,.009);
  s.cyl('iron',-.511,.677,.091,.092,.012,12);
  for(let i=-2;i<=2;i++) s.box('steel',-.511+i*.023,.686,.091,.008,.012,.125,.002);
  s.layer('water',[-.31,.786,0],b=>{
    b.box('rinse',0,-.004,0,1.076,.013,.768,.003);
    b.ring('water',-.286,.002,-.113,.089,.003,18,4);
    b.ring('water',-.286,.002,-.113,.056,.003,18,4);
  });
  s.lathe(-.596,0,-.419,[[0,.869,'old'],[.087,.869],[.087,.929,'brass'],[.06,.951,'copper'],
    [.052,1.219,'bronze'],[.074,1.221,'brass'],[.074,1.27,'old'],[.053,1.304],[0,1.304]],14);
  s.tube('brass',curve([[-.596,1.093,-.405],[-.596,1.124,-.238],[-.596,1.091,-.13],[-.596,1.033,-.114]],9),.033,10,.009);
  moving(s,'pump',[-.596,1.262,-.419],{channel:'pump',field:'rotation',axis:'z',start:.39,end:-.46},a=>{
    a.rod('iron',[-.067,0,0],[.283,0,0],.021,9);
    a.rod('walnut',[.228,0,0],[.362,0,0],.031,10);
    a.rod('gold',[0,0,-.082],[0,0,.082],.025,9);
  });
});

// FOD-08 · 吊钩的上下弧在 YZ 面，跨过炉杆和锅提梁。
export const FOD_08_1=factory('FOD_08_1',s=>{
  const pts=[[0,.109,.078],[0,.06,.073],[0,.028,.042],[0,.018,0],[0,.041,-.058],
    [0,.091,-.069],[0,.179,-.028],[0,.26,0],[0,.346,0],[0,.432,.049],
    [0,.51,.061],[0,.559,.043],[0,.576,0],[0,.56,-.042],[0,.533,-.061],[0,.477,-.064]];
  s.tube('iron',curve(pts,40),.018,10);
  s.cyl('brass',0,.302,0,.031,.093,9,.028);
  for(const y of [.262,.341])s.cyl('gold',0,y,0,.033,.012,9);
  s.egg('steel',0,.109,.078,.022,.025,.022);
  s.egg('old',0,.474,-.064,.021,.027,.021);
});
function grip(s,x1,x2,y,z,paint,thin=false) {
  const r=thin?.022:.031;
  s.rod(paint,[x1,y,z],[x2,y,z],r,10,r*.84);
  for(const x of [x1+.015,x1+.041,x2-.024])s.rod('brass',[x-.006,y,z],[x+.006,y,z],r*1.04,10);
  s.ring('old',x1-.028,y,z,r*1.15,r*.223,13,4);
}
export const FOD_08_2=factory('FOD_08_2',s=>{
  s.lathe(.265,0,0,[[0,.003,'bronze'],[.057,0,'copper'],[.114,.03,'copper'],[.151,.079,'rose'],
    [.165,.132,'brass'],[.16,.143,'gold'],[.145,.139,'tin'],[.131,.088,'pewter'],[.102,.049,'tin'],[.047,.017,'steel'],[0,.021]],24,{
    warp:(r,h,a,i)=>{
      const lip=i>=4&&i<=6?Math.max(0,Math.cos(a))**13:0;
      return radial(r+.074*lip,a,h+.022*lip);
    }
  });
  s.tube('iron',curve([[.126,.093,0],[.055,.096,0],[-.087,.051,0],[-.218,.033,0]],8),.019,8);
  s.rod('brass',[.122,.096,0],[.092,.097,0],.033,9);
  grip(s,-.529,-.188,.033,0,'walnut');
});
export const FOD_08_3=factory('FOD_08_3',s=>{
  s.pose([.161,.118,0],null,a=>{
    a.ring('edge',0,0,0,.245,.014,24,5);
    a.ring('iron',0,-.013,0,.239,.013,24,5);
    a.ring('steel',0,-.084,0,.129,.008,19,4);
    screen(a,.239,-.009,12,'tin',.0035,.106);
    a.tube('brass',arc([.232,-.004,-.062],[.432,-.003,0],[.232,-.004,.062],8),.011,7);
  });
  for(const k of sides)s.rod('iron',[-.078,.117,k*.061],[-.269,.034,k*.009],.013);
  s.rod('brass',[-.273,.034,0],[-.23,.034,0],.034);
  grip(s,-.571,-.251,.034,0,'dark');
});
export const FOD_08_4=factory('FOD_08_4',s=>{
  for(const k of sides){
    s.box('walnut',0,.048,k*.172,.893,.074,.074,.006);
    for(const i of sides){
      s.box('bark',i*.371,.029,k*.172,.082,.058,.097,.007);
      s.box('teak',i*.372,.05,0,.077,.063,.461);
      s.box('brass',i*.371,.058,k*.206,.073,.054,.016);
      pin(s,i*.371,.054,k*.217,.01,k);
    }
    for(let i=0;i<6;i++){
      const x=-.338+i*.131;
      s.rod('oak',[x,.071,k*.173],[x+.046,.38,k*.207],.021,8,.015);
      s.rod('old',[x+.044,.363,k*.205],[x+.048,.391,k*.208],.018,8,.016);
    }
    s.box('celadon',0,.059,k*.062,.707,.026,.093,.006);
  }
  for(const i of sides){
    s.tube('brass',curve([[i*.414,.068,-.165],[i*.414,.203,-.141],[i*.414,.227,0],[i*.414,.203,.141],[i*.414,.068,.165]],12),.015);
  }
});

// FOD-09 · 深锅和盛汤杯的液层共用接口，沿各自内壁取半径。
function broth(s,profile,small=false) {
  const [y,r]=profile.at(-1);
  s.layer('broth',[0,y,0],a=>{
    a.cyl('soup',0,-.007,0,r,.014,32);
    a.ring('stock',0,.0002,0,r*.979,.004,32,4);
    for(let i=0;i<(small?6:12);i++){
      const k=.25+(i%5)*.12,z=r*k*Math.cos(i*2.4),x=r*k*Math.sin(i*2.4);
      const S=small?.58:1;
      a.pose([x,.003,z],[.09*Math.cos(i),i*1.7,.145],b=>{
        if(i%3===0)b.cyl('carrot',0,0,0,.039,.019,8);
        if(i%3===0)b.cyl('carrotLight',0,.01,0,.023,.005,8);
        if(i%3===1)b.box('turnip',0,-.002,0,.059,.033,.046,.006);
        if(i%3===2)b.egg('leaf',0,.001,0,.045,.009,.017,7,4);
      },[S,S,S]);
    }
    for(let i=0;i<9;i++){
      const v=i*2.41;
      a.egg('oil',r*.803*Math.cos(v),.001,r*.803*Math.sin(v),.009,.002,.005+(i%3)*.004,7,4);
    }
  },undefined,{fill:profile});
}
export function serve(root,t=1) {
  if(!Number.isFinite(t))throw TypeError('无效液面高度');
  const q=root.getObjectByName('broth'),rows=q?.userData.fill;
  if(!rows)throw Error('没有汤面 '+root.name);
  const h=rows[0][0]+(rows.at(-1)[0]-rows[0][0])*stop(t);
  const i=rows.findIndex(([y],i)=>i&&y>=h-1e-8);
  const [a,b]=rows[i-1],[c,d]=rows[i];
  const k=(b+(d-b)*(h-a)/(c-a))/rows.at(-1)[1];
  q.visible=t>0;q.position.y=h;q.scale.set(k,1,k);root.updateMatrixWorld(true);
  return root;
}
export const FOD_09_1=factory('FOD_09_1',s=>{
  s.lathe(0,0,0,[[0,0,'coal'],[.219,0,'wrought'],[.262,.036,'bronze'],[.313,.102,'copper'],
    [.349,.209,'copper'],[.356,.31,'bronze'],[.337,.397,'wrought'],[.333,.434,'iron'],
    [.351,.454,'brass'],[.353,.47,'gold'],[.34,.477,'tin'],[.316,.477,'iron'],
    [.31,.454,'pewter'],[.314,.401,'steel'],[.333,.309,'iron'],[.325,.211,'steel'],
    [.292,.118,'iron'],[.245,.066,'wrought'],[.211,.037],[0,.037]],28,{blend:true});
  lip(s,.35,.225,'brass',28,.007);
  lip(s,.318,.124,'old',28,.009);
  for(const k of sides){
    s.box('wrought',k*.364,.378,0,.054,.148,.144,.016);
    s.rod('brass',[k*.335,.433,0],[k*.43,.433,0],.045,10);
    s.rod('old',[k*.392,.433,0],[k*.453,.433,0],.031,10);
    for(const j of sides)s.rod('gold',[k*.382,.33,j*.043],[k*.399,.33,j*.043],.012,8);
  }
  moving(s,'bail',[0,.433,0],{field:'rotation',axis:'x',channel:'carry',start:0,end:Math.PI*.493},a=>{
    const pts=Array.from({length:25},(_,i)=>[.405*Math.cos(i*Math.PI/24),.432*Math.sin(i*Math.PI/24),0]);
    a.tube('wrought',pts,.022,8);
    for(const k of sides)a.rod('brass',[k*.077,.424,0],[k*.099,.421,0],.027,8);
  });
  broth(s,[[.094,.272],[.118,.294],[.211,.327],[.309,.335],[.397,.317]]);
});
export const FOD_09_2=factory('FOD_09_2',s=>{
  s.pose([0,0,0],null,drawBowl,[.78,1.313,.78]);
  for(const j of sides){
    s.tube('honey',curve([[j*.15,.106,0],[j*.216,.107,0],[j*.26,.153,0],[j*.229,.192,0],[j*.176,.187,0]],12),.017,8);
    s.egg('bone',j*.182,.177,0,.017,.029,.029);
  }
  broth(s,[[.085,.111],[.109,.132],[.13,.145],[.153,.153],[.17,.158]],true);
});
function rootCut(s,p,inside,r,h,bevel){
  s.lathe(0,0,0,[[0,0,p],[r*.91,0],[r,h*.26,p],[r-bevel,h*.88,inside],[r*.87-bevel,h,inside],[0,h]],8,{flat:true});
  s.cyl(p,0,h+.001,0,r*.44,.002,8,r*.38);
}
export const FOD_09_3=factory('FOD_09_3',s=>{
  for(const [x,z,r,h,i] of [[-.205,-.04,.099,.081,0],[-.129,.104,.069,.066,1],[-.056,-.064,.069,.086,0],
    [.094,-.093,.092,.072,2],[.222,.034,.071,.099,1],[.041,.08,.099,.071,0],[-.194,-.05,.071,.064,0]]){
    const p=['carrot','peel','beet'][i],core=['carrotLight','turnip','beetLight'][i];
    s.pose([x,h===.064?.083:0,z],[0,x*19,0],a=>rootCut(a,p,core,r,h,.003));
  }
  s.pose([.247,0,-.094],[0,-.7,0],b=>b.box('turnip',0,.042,0,.081,.084,.071,.009));
  for(const [x,z,k] of [[.154,.136,.47],[-.065,.166,-.21],[.017,-.21,.29]]){
    s.pose([x,.014,z],[0,k,0],a=>{
      a.egg('leaf',0,.002,-.015,.072,.016,.031,7,4,true);
      a.rod('stem',[-.072,.015,-.015],[.079,.015,-.015],.006,6,.002);
    });
  }
});
export const FOD_09_4=factory('FOD_09_4',s=>{
  // 独立盖珠、铜托盖和散落的凝水。铜托平底搁在深锅的 .477 高沿上。
  s.layer('lid',[0,0,0],a=>{
    a.lathe(0,0,0,[[0,.099,'iron'],[.123,.077],[.274,.012],[.31,0,'old'],[.351,0,'brass'],
      [.358,.014,'gold'],[.349,.029,'copper'],[.301,.043,'copper'],[.187,.088,'rose'],[.112,.111,'old'],[0,.12]],28);
    lip(a,.276,.056,'brass',28,.008);
    a.cyl('old',0,.12,0,.092,.03,16,.071);
    a.cyl('brass',0,.138,0,.078,.011,16);
    for(let i=0;i<5;i++){
      const angle=.64+i*.26;
      a.pose(radial(.177,angle,.092),[0,angle,0],b=>b.pose([0,0,0],[.35,0,0],c=>{
        c.cyl('old',0,0,0,.018,.006,8);c.cyl('coal',0,.004,0,.013,.004,8);
      }));
    }
  });
  s.layer('bead',[0,.143,0],a=>{
    a.lathe(0,0,0,[[0,0,'trench'],[.055,0,'tide'],[.05,.044,'celadon'],[.077,.072,'tide'],
      [.079,.106,'celadon'],[.047,.143,'salt'],[.026,.151,'bone'],[0,.15]],16,{blend:true});
    lip(a,.048,.038,'brass',16,.008);
    a.cyl('gold',0,.149,0,.024,.012,9);
  });
  s.layer('dew',[0,0,0],a=>{
    for(const [x,z,r] of [[-.175,.143,.021],[-.125,.181,.009],[-.179,.092,.012],[.237,-.124,.015],[.246,-.16,.011],[-.089,-.147,.018],[.058,.118,.014]]){
      const h=.16-.39*Math.hypot(x,z);
      a.egg('whiteGlass',x,h,z,r,r*.94,r,9,5);
    }
  });
});
