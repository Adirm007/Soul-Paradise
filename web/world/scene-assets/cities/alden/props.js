import {MeshBasicMaterial} from '../../../three.module.js'
import {studio,sides,tau,lamplit} from './materials.js'
const {sin,cos,PI}=Math
const flat=PI/2

// 陈设按底面中心锚定，可摆在柜台、楼板、街边或壁龛上。
export function prop(k,ctx,name,x=0,y=0,z=0,scale=1,yaw=0) {
  const p=studio(k,ctx)
  p.at(x,y,z,()=>{
    const draw=()=>props[name](p)
    if(name==='bounty')p.model('street.noticeBoard',{w:2.24,h:2.14},draw)
    else if(name==='cot')k.add('bed',{yaw:PI/2,w:1.04,d:2.21,h:.91})
    else if(name==='lantern')k.add('lantern',{y:1.09,scale:[1.08,1.32,1.08],lights:false})
    else if(name==='stationClock'){
      p.c('ink',0,.67,0,.16,.31,1.34)
      k.add('clockFace',{y:2,scale:.87})
    } else if(name==='sheaf') {
      p.model('nature.grass.tuft.3',{y:.02,w:1.16,h:1.66,d:.76,remap:{leaf:'thatch',moss:'thatch'}},()=>{
        for(const u of sides)p.r('harvest',[u*.15,0,0],[u*.41,1.63,.1],.093)
      })
      draw()
    } else draw()
  },yaw,scale)
}

export const props={
  punch({b,o,r,s}) {
    b('ink',0,.076,0,1.04,.153,.69);
    for(const u of sides){r('ironwork',[-.46,.17,0],[.52,.34+u*.159,0],.063);s('oak',.56,.34+u*.159,0,.23,.084,.091)};
    o('gilt',-.38,.23,.071,.134,.051);
    b('linen',-.36,.196,.28,.45,.034,.43,0,-.28)
  },
  grate({b,o,c}) {
    c('ink',0,.036,0,.82,.82,.07,24);
    o('oldRail',0,.091,0,.83,.083,flat);
    for(let j=-3;j<=3;j++)b('ironwork',j*.22,.117,0,.081,.111,2*Math.sqrt(.69-(j*.22)**2));
    o('bronze',0,.17,.42,.11,.034)
  },
  cot({b,s}) {
    b('oak',0,.32,0,2.21,.31,.94);
    b('linen',0,.6,0,2.03,.27,.93);
    for(const u of sides)b('ink',u*.94,.32,0,.14,.64,.88);
    b('patina',-.41,.717,0,1.15,.106,.99);
    s('linen',.74,.81,0,.251,.106,.39)
  },
  orrery({o,s,c}) {
    c('bronze',0,.18,0,.43,.63,.36);
    c('gilt',0,.77,0,.047,.071,.97);
    s('sun',0,1.34,0,.22);
    for(let i=0;i<3;i++){o('gilt',0,1.07,0,.49+i*.26,.024,flat+i*.18);s(i===1?'patina':'berry',(.49+i*.26)*cos(i*2),1.07,(.49+i*.26)*sin(i*2),.11)}
  },
  sheaf({o,r,lod}) {
    const n=lod>1?15:8
    for(let i=0;i<n;i++) {
      const a=i*tau/n,u=sin(a),v=cos(a),h=1.47+.17*cos(3*a)
      r('harvest',[u*.32,0,v*.28],[u*.47,h,v*.36],.043)
      r('saffron',[u*.47,h,v*.36],[u*.57,h+.32,v*.44],.065)
    }
    for(const y of [.64,.76])o('wine',0,y,0,.391,.046,flat)
  },
  loaves({b,s}) {
    b('oak',0,.08,0,1.7,.16,.89);
    for(let i=-1;i<=1;i++){s('harvest',i*.49,.25,0,.235,.218,.45);for(const z of [-.15,.12])b('linen',i*.49,.456,z,.22,.022,.057,0,.44)}
  },
  scale({b,r,c}) {
    c('gilt',0,.68,0,.044,.066,1.36);
    c('bronze',0,.061,0,.26,.43,.12);
    b('gilt',0,1.26,0,2,.086,.086,0,0,.083);
    for(const u of sides){for(const v of sides)r('bronze',[u*.86,1.26+u*.07,0],[u*.86+v*.31,.59+u*.07,0],.019);c('gilt',u*.86,.52+u*.07,0,.39,.14,.15)}
  },
  codex({b}) {
    for(const u of sides){b('wine',u*.36,.08,0,.78,.076,1.09,0,0,u*.15);b('linen',u*.36,.17,0,.71,.14,1,0,0,u*.15);for(let i=0;i<5;i++)b('ink',u*.36,.25,i*.13-.26,.39,.017,.032,0,0,u*.15)};
    b('berry',.055,.21,.27,.081,.03,.86)
  },
  seal({s,c}) {
    c('berry',0,.061,0,.28,.33,.12,9);
    c('gilt',0,.21,0,.19,.21,.22);
    c('ink',0,.51,0,.14,.061,.43);
    s('oak',0,.77,0,.19,.15,.19)
  },
  candle({s,c}) {
    c('gilt',0,.09,0,.13,.32,.18);
    c('linen',0,.46,0,.117,.13,.64);
    s('sun',0,.91,0,.074,.16,.075);
    s('linen',.116,.61,0,.042,.18,.04)
  },
  reliquary({b,o,s}) {
    b('gilt',0,.09,0,1.58,.18,.9);
    b('wine',0,.42,0,1.33,.52,.76);
    for(const u of sides)b('gilt',u*.33,.86,0,.85,.13,1,0,0,-u*.54);
    o('gilt',0,.48,.41,.19,.047);
    s('patina',0,.48,.42,.113)
  },
  folioCase({b,s}) {
    b('ink',0,.43,0,1.68,.86,.9);
    for(const u of sides)b('ironwork',u*.59,.47,0,.16,.94,1);
    b('ironwork',0,.68,.48,1.67,.12,.05);
    s('berry',0,.67,.539,.19,.16,.06)
  },
  quill({b,r,c}) {
    c('sky',0,.15,0,.18,.28,.3,8);
    r('ink',[0,.24,0],[.55,1.21,0],.025);
    for(let i=0;i<6;i++)b('linen',.25+i*.046,.67+.08*i,0,.39-i*.026,.093,.061,0,0,.53)
  },
  starGlobe({o,s,c}) {
    c('oak',0,.32,0,.081,.46,.64);
    s('ink',0,1.3,0,.58);
    o('gilt',0,1.3,0,.75,.055);
    for(const a of [-.67,0,.67])o('gilt',0,1.3,0,.59,.021,flat,a,0);
    for(let i=0;i<7;i++)s('sun',.51*sin(i),.98+i*.083,.46*cos(i),.046)
  },
  slateBoard({b}) {
    b('oak',0,1,0,2.24,1.76,.16);
    b('soot',0,1,.091,2,1.52,.03);
    for(let i=0;i<4;i++)b('chalk',-.17+.08*i,1.48-i*.26,.12,1.32-i*.18,.04,.02);
    for(const u of sides)b('oak',.91*u,.43,-.14,.134,.86,.28)
  },
  copybooks({b}) {
    for(let i=0;i<5;i++){b(i%2?'patina':'wine',0,.16*i+.09,0,1.13,.161,.76,0,i*.135);b('linen',0,.16*i+.1,0,1.15,.087,.7,0,i*.135)}
  },
  cauldron({o,r,c}) {
    c('ironwork',0,.63,0,.86,.67,1.04);
    o('bronze',0,1.1,0,.86,.096,flat);
    c('harvest',0,1.16,0,.74,.74,.06);
    r('oak',[.33,1.1,0],[.83,1.95,0],.077);
    for(const u of sides)o('ironwork',u*.92,.94,0,.17,.048)
  },
  porridge({r,c}) {
    for(const u of sides){c('chalk',.36*u,.16,0,.33,.16,.29);c('harvest',.36*u,.31,0,.28,.28,.023);r('oak',[.36*u,.32,0],[.6*u,.52,.3],.044)}
  },
  roll({b,s}) {
    for(const u of sides){s('linen',.45*u,.21,0,.32,.24,.44);b('wine',.45*u,.22,0,.24,.49,.89)};
    b('harvest',0,.06,0,1.68,.12,1)
  },
  syrup({b,c}) {
    for(let i=-1;i<=1;i++){c(i?'patina':'sky',i*.46,.31,0,.19,.21,.62);c('oak',i*.46,.72,0,.106,.11,.2);b('linen',i*.46,.29,.2,.21,.24,.054)}
  },
  mortar({r,c}) {
    c('ashlar',0,.32,0,.46,.33,.64);
    c('ink',0,.644,0,.38,.38,.026);
    r('chalk',[0,.64,0],[.38,1.21,0],.13)
  },
  herbs({r,s,c}) {
    c('russet',0,.34,0,.42,.26,.68);
    for(let i=-3;i<4;i++){r('olive',[0,.61,0],[i*.24,1.41+.22*cos(i),0],.056);s('leaf',i*.21,1.18+.23*cos(i),0,.18,.28,.134);s('berry',i*.24,1.48+.22*cos(i),0,.121)}
  },
  millstone({b,c}) {
    c('ashlar',0,.31,0,.81,.81,.62,24);
    c('ink',0,.62,0,.21,.21,.04);
    for(let i=0;i<12;i++)b('granite',.53*cos(i*tau/12),.63,.53*sin(i*tau/12),.47,.027,.047,0,-i*tau/12+.22)
  },
  grinder({b,r,s,c}) {
    b('oak',0,.43,0,.9,.86,.89);
    c('bronze',0,1.04,0,.52,.19,.38);
    r('gilt',[0,1.29,0],[.58,1.36,0],.044);
    s('ink',.58,1.46,0,.12);
    b('ink',0,.34,.47,.52,.31,.06)
  },
  coffee({o,s,c}) {
    c('chalk',0,.053,0,.45,.39,.106);
    c('chalk',0,.26,0,.27,.19,.35);
    c('ink',0,.44,0,.238,.238,.026);
    o('gilt',.3,.28,0,.11,.029);
    for(const u of sides)s('harvest',u*.21,.14,.28,.13,.061,.12)
  },
  gateau({s,c}) {
    for(let i=0;i<3;i++){c('linen',0,.18+i*.32,0,.69-i*.14,.71-i*.14,.32,24);c('berry',0,.28+i*.32,0,.7-i*.14,.7-i*.14,.065,24)};
    for(let i=0;i<6;i++)s('berry',.31*cos(i*tau/6),1,.31*sin(i*tau/6),.103)
  },
  tap({b,o,r,c}) {
    c('oak',0,.66,0,.54,.56,1.32);
    for(const y of [.17,.69,1.2])o('ironwork',0,y,0,.57,.054,flat);
    r('gilt',[0,.51,.39],[0,.51,.91],.072);
    b('bronze',0,.58,.87,.092,.43,.09)
  },
  tankards({o,s,c}) {
    for(const u of sides){c('oak',u*.31,.35,0,.24,.29,.7);s('linen',u*.31,.71,0,.25,.09,.24);o('bronze',u*.59,.39,0,.17,.047)}
  },
  bounty({b,s}) {
    b('oak',0,1,0,2.28,2,.21);
    for(let i=-1;i<=1;i++){b('parchment',.67*i,1+.14*cos(i),.128,.56,1.11,.07,0,0,i*.17);s('berry',.62*i,1.53,.19,.091);b('ink',.67*i,.88,.17,.41,.13,.04)}
  },
  keys({b,o}) {
    b('ink',0,.72,0,1.92,1.44,.18);
    for(let i=-2;i<=2;i++){o('gilt',.35*i,1,.124,.108,.03);b('gilt',.35*i,.7,.125,.071,.45,.06);b('gilt',.35*i+.061,.51,.12,.17,.096,.06)}
  },
  nightBell({s,c}) {
    c('ink',0,.13,0,.48,.51,.26);
    s('gilt',0,.27,0,.46,.32,.46);
    c('bronze',0,.63,0,.12,.054,.17)
  },
  stationClock({b,o,r,s,c}) {
    c('ink',0,.67,0,.16,.31,1.34);
    s('chalk',0,2,0,.88,.88,.14);
    o('bronze',0,2,.04,.92,.099);
    for(let i=0;i<12;i++)b('ink',.74*sin(i*tau/12),2+.74*cos(i*tau/12),.12,.06,.146,.06,0,0,-i*tau/12);
    r('ink',[0,2,.19],[.36,2.47,.19],.047);
    r('ink',[0,2,.19],[-.33,2,.19],.056)
  },
  signal({b,s,c}) {
    c('ironwork',0,1.62,0,.074,.164,3.24);
    b('berry',.63,3.22,0,1.62,.28,.12,0,0,.29);
    b('linen',1.16,3.37,.01,.24,.3,.14,0,0,.29);
    s('sun',0,2.62,.1,.24)
  },
  tickets({b,s}) {
    b('oak',0,.41,0,1.74,.83,.89);
    for(let i=-2;i<=2;i++){b('ink',i*.326,.59,.46,.29,.36,.05);b('linen',i*.326,.72,.56,.18,.22,.06,-.56);s('berry',i*.326,.72,.62,.055)}
  },
  switchLever({b,o,r,s}) {
    b('oldRail',0,.13,0,1.43,.261,.67);
    r('ironwork',[-.31,.19,0],[.61,1.62,0],.109);
    s('berry',.63,1.64,0,.19);
    o('oldRail',-.15,.36,0,.29,.076)
  },
  railWheel({b,o,s}) {
    o('oldRail',0,.76,0,.69,.121);
    for(let i=0;i<6;i++)b('ironwork',0,.76,0,1.31,.071,.087,0,0,i*PI/6);
    s('bronze',0,.76,.11,.16)
  },
  lantern({b,o,c}) {
    c('ironwork',0,.12,0,.33,.39,.24);
    c('sun',0,.55,0,.29,.26,.72,6);
    c('bronze',0,1,0,.13,.39,.22);
    o('ink',0,1.26,0,.22,.047);
    for(const u of sides)b('bronze',.26*u,.57,.14,.043,.75,.06)
  },
  trap({b,o,c}) {
    o('ironwork',0,.17,0,.65,.084,flat);
    for(let i=0;i<10;i++)c('oldRail',.63*cos(i*tau/10),.35,.63*sin(i*tau/10),0,.14,.35,4);
    b('bronze',0,.145,0,1.23,.16,.18)
  },
  hunterRack({b,r}) {
    for(const u of sides){b('oak',u*.84,.8,0,.14,1.6,.58);r('ironwork',[-.9,1.11,u*.2],[.9,1.11,u*.2],.069)};
    for(let i=-2;i<=2;i++){b('ink',i*.31,.41,.17,.17,.78,.21,-.21);r('ironwork',[i*.31,.64,.12],[i*.31,2.01,-.18],.064)}
  },
  drawDrum({b,o,r,s}) {
    for(const u of sides)b('ink',u*.84,.61,0,.16,1.22,.47);
    r('gilt',[-1,1.1,0],[1,1.1,0],.073);
    for(let i=-2;i<=2;i++){o('gilt',i*.23,1.1,0,.76,.042,0,flat);s('linen',i*.21,.64,.14,.14)};
    for(let i=0;i<9;i++)b('bronze',0,1.1+.75*cos(i*tau/9),.75*sin(i*tau/9),1,.071,.071)
  },
  ballots({b}) {
    b('patina',0,.51,0,1.31,1.04,1);
    b('gilt',0,1.04,0,1.48,.13,1.11);
    b('ink',0,1.112,0,.71,.039,.098);
    b('linen',0,1.31,0,.56,.49,.06,-.2)
  },
  cards({b}) {
    for(let i=-2;i<=2;i++){b('linen',i*.24,.066+i*.013,Math.abs(i)*.039,.41,.041,.69,0,-i*.24);b(i%2?'berry':'ink',i*.27,.095+i*.013,Math.abs(i)*.039-.11,.12,.019,.12,0,.76)}
  },
  chips({c}) {
    for(let i=-1;i<=1;i++)for(let j=0;j<5+i*2;j++)c(j%2?'linen':i?'wine':'patina',i*.5,.049+j*.09,0,.21,.21,.084,14)
  },
  crown({s,c}) {
    c('gilt',0,.15,0,.61,.62,.29,16);
    for(let i=0;i<8;i++){c('gilt',.55*cos(i*PI/4),.51,.55*sin(i*PI/4),.026,.21,.51,5);s('berry',.55*cos(i*PI/4),.78,.55*sin(i*PI/4),.076)}
  },
  wash({b,o,c}) {
    for(const y of [.1,.62])o('ironwork',0,y,0,.69,.061,flat);
    c('oak',0,.36,0,.71,.66,.7);
    c('water',0,.72,0,.58,.58,.033);
    b('linen',.49,.79,0,.44,.1,.69)
  },
  stove({b,c}) {
    b('ironwork',0,.64,0,1.3,1.28,1);
    b('ink',0,.63,.51,.94,.81,.07);
    for(let i=0;i<4;i++)b('sun',i*.19-.29,.59,.56,.096,.34,.041);
    c('oldRail',-.37,1.93,-.21,.14,.16,1.31)
  },
  flourBag({b,o,s,c}) {
    s('linen',0,.63,0,.56,.73,.49);
    c('linen',0,1.28,0,.29,.146,.33);
    o('oak',0,1.19,0,.21,.052,flat);
    b('wine',0,.63,.51,.39,.36,.031,0,0,.77)
  },
  spindle({b,o,r}) {
    o('oak',0,1,0,.79,.099);
    for(let i=0;i<6;i++)b('oak',0,1,0,1.53,.044,.052,0,0,i*PI/6);
    for(const u of sides)b('ink',.31*u,.53,.1,.14,1.22,.13,0,0,u*.53);
    r('linen',[0,1,.23],[1.2,1.43,.22],.035)
  },
  gramophone({b,o,r,c}) {
    b('oak',0,.3,0,1.29,.61,1);
    c('ink',0,.64,0,.45,.45,.06,24);
    r('bronze',[-.48,.56,-.29],[-.48,1.3,-.29],.091);
    c('gilt',-.48,1.61,-.29,.65,.11,.74);
    o('bronze',-.48,1.98,-.29,.66,.074,flat)
  },
  deed({b,r,s}) {
    b('parchment',0,.07,0,1.58,.11,.98);
    for(const u of sides)r('linen',[u*.76,.14,-.57],[u*.76,.14,.57],.146);
    b('wine',.46,.14,.41,.16,.07,.51);
    s('berry',.46,.24,.32,.14,.05,.14)
  },
  hat({s,c}) {
    c('ink',0,.1,0,.79,.79,.113,24);
    c('ink',0,.61,0,.54,.48,1,24);
    c('wine',0,.31,0,.52,.52,.18,24);
    s('gilt',0,.32,.55,.12)
  }
}

// 麦穗、石磨和收成秤共用的麦束系带，按种植行的方向聚拢。
export function shocks(k,ctx,x,y,z,n,yaw=0) {
  const {r,c,at}=studio(k,ctx)
  at(x,y,z,()=>{
    for(let j=0;j<n;j++) {
      const dx=(j-(n-1)/2)*.55,dz=.18*sin(j*7)
      const h=1.03+.18*cos(j*3)
      c('corn',dx,h*.47,dz,.24,.31,h*.94,7)
      for(let i=0;i<7;i++) {
        const a=i*tau/7
        const p=[dx+.3*sin(a),h+.12*sin(j+i),dz+.29*cos(a)]
        r('harvest',[dx,h*.59,dz],p,.053)
        r('saffron',p,[p[0]+.07*sin(a),p[1]+.17,p[2]+.07*cos(a)],.063)
      }
      c('ropeHemp',dx,h*.59,dz,.274,.274,.084,9)
    }
  },yaw)
}

export function washLine(k,ctx,a,b,count,shades=['twill','wine','linen','olive']) {
  const {r,b:box}=studio(k,ctx)
  const span=Math.hypot(a[0]-b[0],a[2]-b[2]),yaw=Math.atan2(a[2]-b[2],b[0]-a[0])
  const pt=t=>a.map((v,i)=>v+(b[i]-v)*t-(i===1?.42*sin(t*PI):0))
  for(let i=0;i<count;i++) {
    const p=pt((i+.5)/count),w=span/count*.74,h=.76+.27*cos(i*2)
    r('ropeHemp',pt(i/count),pt((i+1)/count),.021)
    box(shades[i%shades.length],p[0],p[1]-h*.45,p[2],w,h,.035,.09*sin(i),yaw,.05*cos(i))
    box('oak',...p,.077,.12,.062,0,yaw)
  }
}

// 桌台上的城徽陈列；底座与物件在同一局部坐标内。固定在家具一角，中央仍留给 E3 的桌饰。
export function tradeBadge(k,ctx,name,scale) {
  const {b}=studio(k,ctx)
  b('oak',0,.022,0,.58*scale,.044,.52*scale)
  b('brasswork',0,.049,0,.55*scale,.016,.48*scale)
  prop(k,ctx,name,0,.058,0,.31*scale)
}

// 仅作街景的二维剪影，使用本城像素稿与图元批次，不注册可交互居民或新贴图。
// 每一色段为一条薄片。整个人物面向相机，日夜色由本城时辰表决定。
const caps=[
  ['    ######','   #hhhhhh#','  #hhhhhHHh#','  #hHhhhhhh#',' ##gggggggg##',' #hhhhhhhhhH#'],
  ['     ####','   ##CCCC##','  #CCcccccC#','  #cccccccc#','  #gggggggg#',' #cccccCCCC##'],
  ['   #######','  #hhhhHHh##',' #hhHHhhhhh#',' #hhhhhHHhhh#',' #hhhhhhhhh#',' #hhHhhhhhH#']
]
const faces=[' #hHhHffhhf#',' #hhhf#fff##',' #hfffsfffss#',' #hhfssfffs#','  #hhssss##']
const coats=[
 ['  ##CCggg##',' #CcCCHHcC#',' #CccCgcccC#',' #cccCbcccC#',' #cc#Cbcc#ss#',' #ss#bbbb###','  ##ccgccC#','   #ccgccC#','  #cccgcCC#','  #CCCCCCC#'],
 ['  ##gwggg##',' #CccwwwwC#',' #cCwwwwwCc#',' #Ccwwwwww##',' #Cc#wwwggss#','  #ssbbbb###','  #ccwwwcc#','  #ccwwwccc#',' #Ccwwwwwcc#',' #CCwwwwwCC#']
]
const shoes=['  ##bb##bb#','   #bb##bb#','   #gg##gg#','  #bbb##bbb#','  ####  ####']
export function bystander(k,ctx,x,y,z,coat,style=0,scale=1,flip=1){
  if(ctx.lod===0)return
  const colors={'#':0x251b29,h:[0x733e34,0x392732,0xad7749][style%3],H:0xde9962,
    f:0xffd4a1,s:0xde946a,b:0x503341,g:0xfac357,c:coat,C:((coat&0xfefefe)>>1),w:0xffe4bc}
  const rows=[...caps[style%3],...faces,...coats[style%2],...shoes]
  // 看守胸前的绶带、账房手中的夹册和送货工系着皮带的行囊。
  if(style===0)rows.splice(12,5,' #CggCHHcC#',' #CccggcccC#',' #cccCbggcC#',' #cc#Cbccggs#',' #ss#bbbb#g#')
  if(style===4)rows.splice(13,4,' #CccC#######',' #cccC#wwwwb#',' #cc#Csswwwb#',' #ss#b######')
  if(style===2)rows.splice(11,6,'####CCggg##','#bb#CcHHcC#','#gb#cCgcccC#','#bb#cCbcccC#','#gg#Cbcc#ss#','###s#bbbb###')
  // 站员、检灯人也按整幅像素身高限幅，帽檐与行囊不随室内道具一起放大。
  const unit=Math.min(.049*scale,(.91+.08*Math.min(1,scale))/rows.length)
  const draw=kit=>rows.forEach((line,i)=>{
    for(const {index,[0]:run} of line.matchAll(/([^ ])\1*/g)){
      kit.box('marble',(index+run.length/2-7)*unit*flip,(rows.length-i-.5)*unit,0,
        run.length*unit,unit,.008,0,0,0,colors[run[0]])
    }
  })
  k.contact(x,y,z,.88*unit/.049,.59*unit/.049)
  if(!ctx.motion)return k.withTransform({x,y,z,yaw:ctx.districtLayout.views[0].angle},()=>draw(k))
  ctx.motion({id:ctx.districtLayout.id+'/extra/'+x+'/'+z,pivot:[x,y,z],draw,update(group){
    if(group.userData.cutKind)return
    group.userData.cutKind='fixture'
    group.traverse(mesh=>{
      if(!mesh.isMesh)return
      mesh.castShadow=false
      mesh.receiveShadow=false
      mesh.userData.noPick=true
      // 街头小人和游戏中的角色一样使用平涂，避免逆光时五官全黑、亮面反光。
      const ink=new MeshBasicMaterial({vertexColors:!mesh.isInstancedMesh,
        color:lamplit(ctx)?0x746c80:0x91858a})
      mesh.material=ink
      mesh.geometry.addEventListener('dispose',()=>ink.dispose())
      mesh.onBeforeRender=(_renderer,_scene,camera)=>{
        const e=camera.matrixWorld.elements
        group.rotation.y=Math.atan2(e[8],e[10])
        group.updateMatrixWorld(true)
      }
    })
  }})
}
