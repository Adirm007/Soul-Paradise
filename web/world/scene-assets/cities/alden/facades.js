import {studio,sides,slug} from './materials.js'
import {corona,steam} from './landmarks.js'
import {prop} from './props.js'

const {PI,cos,sin,atan2,hypot}=Math
// 街屋剖面为开间、层数、进深、外墙、屋面、山墙高、招幌、挑檐织物、首层窗、楼上窗与屋顶。
export const profiles={
  forbidden_vault:[3,1,7,'ashlar','ironwork',.6,'folioCase',null,granaryOculusBay,granaryOculusBay,sunSteps],
  inquisition_office:[5,1,9,'ashlar','plum',1.1,'seal',null,sunRoseBay,sunRoseBay,sunSteps],
  solar_academy:[7,3,12,'chalk','patina',3,'starGlobe',null,trefoilBay,sunRoseBay,lanternHip],
  literacy_hall:[3,2,7,'butter','russet',1.8,'slateBoard',null,trefoilBay,trefoilBay,lanternHip],
  church_canteen:[5,2,10,'chalk','plum',2.3,'cauldron','olive',trefoilBay,sunRoseBay,lanternHip],
  long_table:[5,1,11,'russet','harvest',2.7,'sheaf','saffron',sunRoseBay,sunRoseBay,sunSteps],
  mercy_hospital:[7,2,10,'butter','patina',2.1,'herbs',null,trefoilBay,sunRoseBay,lanternHip],
  notary_house:[5,2,8,'chalk','plum',2.6,'scale',null,sunRoseBay,trefoilBay,sunSteps],
  counting_house:[3,3,9,'honey','patina',1.1,'deed',null,granaryOculusBay,sunRoseBay,sunSteps],
  manor_council:[7,3,11,'chalk','ironwork',1.3,'crown',null,trefoilBay,sunRoseBay,sunSteps],
  goldleaf_cafe:[3,2,8,'butter','plum',3.4,'coffee','olive',shopBowBay,wheatMullionBay,cottageHip],
  oldrecipe_patisserie:[3,2,7,'russet','plum',2.3,'gateau','berry',shopBowBay,sunRoseBay,cottageHip],
  sheaf_tavern:[5,2,9,'russet','harvest',3.3,'tankards','wine',shopBowBay,wheatMullionBay,cottageHip],
  wheatlamp_inn:[5,3,9,'honey','plum',3.6,'lantern',null,wheatMullionBay,wheatMullionBay,lanternHip],
  wheat_morning_press:[3,3,7,'russet','ironwork',1.6,'quill',null,trefoilBay,sunRoseBay,sunSteps],
  post_office:[5,1,8,'butter','patina',2,'tickets',null,sunRoseBay,sunRoseBay,sunSteps],
  rail_station:[7,2,11,'russet','patina',2.3,'stationClock',null,granaryOculusBay,sunRoseBay,sunSteps],
  old_station:[5,1,9,'ashlar','oldRail',1.8,'railWheel',null,granaryOculusBay,granaryOculusBay,sunSteps],
  hunters_guild:[5,2,10,'ashlar','plum',3.1,'trap',null,sunRoseBay,wheatMullionBay,sunSteps],
  gate_armory:[3,1,8,'russet','ironwork',2,'hunterRack',null,granaryOculusBay,granaryOculusBay,cottageHip],
  lamp_chandler:[3,2,7,'honey','patina',2.5,'lantern','saffron',shopBowBay,wheatMullionBay,sunSteps],
  harvest_lottery:[3,2,6,'butter','patina',2,'drawDrum','wine',shopBowBay,sunRoseBay,sunSteps],
  manor_card_room:[5,2,9,'chalk','plum',1.1,'cards','wine',sunRoseBay,sunRoseBay,lanternHip],
  harvest_stage:[5,1,8,'oak','harvest',3,'gramophone','berry',sunRoseBay,sunRoseBay,cottageHip],
  public_bath:[5,1,9,'chalk','patina',1.4,'wash',null,sunRoseBay,sunRoseBay,sunSteps],
  silk_tailor:[3,3,7,'honey','plum',3.3,'hat','wine',shopBowBay,wheatMullionBay,cottageHip],
  brass_scrivener:[5,2,8,'honey','plum',2.4,'quill','olive',trefoilBay,sunRoseBay,sunSteps],
  sun_scriptorium:[5,2,9,'chalk','patina',2.6,'codex',null,trefoilBay,sunRoseBay,lanternHip],
  scholar_teahouse:[5,2,8,'butter','plum',2.8,'coffee','olive',shopBowBay,wheatMullionBay,lanternHip],
  copper_bakery:[5,2,8,'russet','harvest',2.5,'loaves','saffron',shopBowBay,wheatMullionBay,cottageHip],
  grain_weighhouse:[5,2,10,'ashlar','ironwork',2.2,'scale',null,granaryOculusBay,wheatMullionBay,sunSteps],
  millers_taproom:[5,2,8,'russet','plum',2.7,'tankards','wine',shopBowBay,wheatMullionBay,cottageHip],
  canvas_sailmaker:[5,2,9,'butter','patina',2.9,'spindle','saffron',shopBowBay,wheatMullionBay,sunSteps],
  wheat_granary:[7,2,10,'honey','harvest',3,'sheaf',null,granaryOculusBay,wheatMullionBay,sunSteps],
  field_teahouse:[5,1,8,'oak','harvest',2.8,'porridge','olive',shopBowBay,shopBowBay,cottageHip],
  plow_smithy:[5,1,8,'russet','ironwork',2.4,'trap',null,granaryOculusBay,granaryOculusBay,cottageHip],
  freight_office:[5,2,9,'russet','patina',2.1,'tickets','wine',granaryOculusBay,sunRoseBay,sunSteps],
  drain_watchhouse:[5,2,8,'ashlar','ironwork',2.2,'lantern',null,granaryOculusBay,sunRoseBay,lanternHip],
  old_oil_kiosk:[3,2,7,'honey','patina',2.3,'syrup','saffron',shopBowBay,sunRoseBay,cottageHip],
  west_gate_stables:[7,2,10,'oak','harvest',2.9,'sheaf','wine',granaryOculusBay,wheatMullionBay,cottageHip],
  'p.dorm_bunk':[7,3,10,'russet','ironwork',1.46,'roll',null,wheatMullionBay,wheatMullionBay,cottageHip],
  'p.brick_flat':[5,3,8,'russet','plum',2.67,'keys',null,wheatMullionBay,sunRoseBay,cottageHip],
  'p.mill_cottage':[3,1,9,'butter','harvest',2.74,'millstone',null,wheatMullionBay,wheatMullionBay,cottageHip],
  'p.bread_rowhouse':[5,2,8,'honey','russet',3.2,'loaves','olive',wheatMullionBay,wheatMullionBay,cottageHip],
  'p.manor_house':[7,3,12,'chalk','patina',3.36,'crown',null,wheatMullionBay,wheatMullionBay,lanternHip]
}

// 局部原点在洞口中心，+Z 朝街。门扇、锁孔和门套沿用原坐标。
function entryDoor({b,o,s,lod},trim,dead) {
  b('ink',0,0,0,1.91,2.7,.18)
  b('oak',0,0,.11,1.69,2.53,.09)
  b(trim,0,-.97,.13,2.07,.16,.42)
  b('oak',0,-.96,.18,1.69,.21,.2)
  if(!lod)return
  b('ink',0,0,.19,.075,2.66,.093)
  for(const u of sides) {
    o('gilt',.21*u,0,.27,.088,.032)
    b(trim,u*.93,0,.15,.144,2.69,.23)
  }
  s(dead?'ironwork':'sun',0,1.38,.11,.79,.37,.12)
  for(let j=0;j<9;j++) b(trim,.95*cos(j*PI/8),1.32+.53*sin(j*PI/8),.15,.24,.35,.31,0,0,j*PI/8)
}

// 每块拱石的长边沿切线，券心单独压一枚凸出的锁石。
function sunRoseBay({b,s,lod},trim,pane) {
  b('ink',0,-.29,.05,1.39,1.35,.16)
  s(trim,0,.35,.08,.78,.78,.15)
  s(pane,0,.35,.18,.61,.61,.07)
  b(pane,0,-.27,.16,1.22,1.25,.11)
  b(trim,0,-.97,.16,1.63,.18,.43)
  b('ink',0,.35,.26,1.42,.09,.1)
  b(trim,0,1.04,.2,.23,.32,.29)
  if(!lod)return
  for(const u of sides)b(trim,u*.694,-.26,.17,.15,1.27,.22)
  b('ink',0,-.29,.24,.08,1.2,.08)
  if(lod>1)s('gilt',0,.35,.31,.16,.16,.08)
  const rays=lod>1?8:4
  for(let j=1;j<rays;j++){
    const a=j*PI/rays
    b('gilt',.32*cos(a),.35+.32*sin(a),.27,.64,.048,.066,0,0,a)
  }
  if(lod>1)for(let j=0;j<9;j++){
    if(j===4)continue
    const a=(j+.5)*PI/9
    b(trim,.7*cos(a),.35+.7*sin(a),.19,.18,.235,.2,0,0,a)
  }
}

function trefoilBay({b,s,o,lod},trim,pane) {
  b('ink',0,-.29,.065,1.38,1.46,.16)
  b(pane,0,-.26,.16,1.16,1.3,.09)
  // 旋转的方片下半藏在直窗后，露出尖顶。
  b(pane,0,.36,.12,.96,.96,.1,0,0,PI/4)
  b(trim,0,-1,.15,1.66,.16,.46)
  for(const u of sides) {
    b(trim,u*.67,-.27,.19,.17,1.39,.25)
    b(trim,u*.57,.56,.19,.17,.54,.26,0,0,u*.48)
    b(trim,u*.24,.97,.2,.18,.64,.28,0,0,u*.93)
    const rows=lod>1?1:0
    if(lod)for(let j=-rows;j<=rows;j++)
      b('ironwork',j*.29,-.25,.23,.036,j? .91:1.81,.053,0,0,u*.69)
  }
  for(const [x,y] of [[-.21,.39],[.21,.39],[0,.65]]) {
    s(pane==='sun'?'gilt':'sun',x,y,.235,.17,.17,.044)
    if(lod>1)o('gilt',x,y,.272,.17,.032)
  }
}

function wheatMullionBay({b,s,lod},trim,pane) {
  b(trim,0,-.18,.11,1.46,1.57,.29)
  b(trim,0,-.94,.23,1.71,.16,.59)
  for(const u of sides) {
    const x=u*.316
    s(trim,x,.59,.15,.413,.44,.15)
    s(pane,x,.59,.29,.244,.29,.048)
    b(pane,x,-.11,.28,.49,1.41,.07)
    b('oak',u*.864,-.12,.21,.29,1.58,.11,0,u*.52)
    if(lod>1) {
      b('ink',x,.23,.34,.51,.055,.064)
      b('ink',x,-.12,.34,.049,1.41,.052)
      b(trim,u*.53,-1.13,.19,.22,.31,.38,.4)
      for(const dy of [-.58,0,.58])b('ink',u*.864,dy-.12,.27,.3,.08,.062,0,u*.52)
      s('berry',u*.27,-.48,.56,.114)
    }
  }
  b(trim,0,-.12,.32,.14,1.66,.15)
  b('patina',0,-.78,.46,1.35,.22,.31)
  if(lod) {
    if(lod>1)b('copper',0,-.823,.621,1.31,.056,.054)
    b('ironwork',0,-.67,.63,1.43,.063,.073)
    s('olive',0,-.62,.5,.62,.19,.19)
  }
}

function granaryOculusBay({b,s,o,lod},trim,pane) {
  s(trim,0,0,.05,.91,.91,.18)
  s('ink',0,0,.15,.74,.74,.13)
  s(pane,0,0,.238,.556,.556,.064)
  if(lod>1)o(trim,0,0,.272,.711,.145)
  for(const u of sides) {
    b('ironwork',u*.196,0,.316,.065,1.1,.075)
    b('ironwork',0,u*.196,.326,1.1,.065,.078)
    if(lod>1)b('chalk',0,u*.749,.26,.26,.31,.37)
  }
}

// 条篷由街屋连续铺设。斜向两翼从墙根接到陈列面，柜台与挂幌留在窗外。
function shopBowBay({b,lod},trim) {
  b('ink',0,0,.06,1.72,1.8,.15)
  b('sun',0,0,.49,1.04,1.57,.07)
  for(const u of sides) {
    b('sun',u*.67,0,.296,.492,1.57,.063,0,u*.882)
    b('oak',u*.516,0,.5,.099,1.71,.113)
    b('oak',0,u*.839,.29,1.76,.127,.62)
    if(lod>1)b('gilt',u*.5,-.561,.634,.055,.39,.053)
  }
  b(trim,0,-.96,.29,1.87,.15,.72)
  b('oak',0,.41,.54,1.12,.081,.067)
  if(lod) {
    if(lod>1)b('gilt',0,-.39,.637,1.15,.069,.072)
    b('oak',0,0,.54,.055,1.57,.057)
    if(lod>1)for(const u of sides)b('oak',u*.67,.41,.34,.52,.081,.067,0,u*.882)
  }
}

// 以下屋顶以檐口中点为原点。四棱台先转 45° 再按房屋长宽拉伸，四片坡面共棱。
function hip({at,c},mat,y,w,d,rise,top) {
  at(0,y,-d/2,()=>at(0,0,0,()=>c(mat,0,rise/2,0,top,1,rise,4),PI/4),0,
    [(w+.64)/Math.SQRT2,1,(d+.64)/Math.SQRT2])
}

function sunSteps(p,w,d,rise,wall,roof) {
  const {b,o,s,lod}=p, h=Math.max(1.82,rise), count=w>12?6:4
  const step=h/count
  // 两面实坡夹在山墙间，阶顶压石略挑出，低角度能看清阶差。
  for(const u of sides)b(roof,u*w/4,h/2,-d/2,hypot(w/2,h)+.24,.22,d,0,0,-u*atan2(h,w/2))
  for(let i=0;i<count;i++) {
    const width=w*(1-i/count),bottom=i?i*step+.32:0,top=(i+1)*step+.32
    for(const z of [.17,-d-.17]) {
      b(wall,0,(bottom+top)/2,z,width,top-bottom,.39)
      b('honey',0,top,z,width+.21,.136,.52)
    }
  }
  b('bronze',0,h+.06,-d/2,.39,.22,d)
  b('ironwork',0,h+.64,.17,.16,.68,.16)
  o('gilt',0,h+1.06,.17,.54,.084)
  s('gilt',0,h+1.06,.17,.22,.22,.123)
  if(!lod)return
  const rays=lod>1?8:4
  for(let j=0;j<rays;j++)b('gilt',0,h+1.06,.17,j%2?1.26:1.54,.062,.082,0,0,j*PI/rays)
  for(const u of sides) {
    b('gilt',u*.72,h+.93,.17,.065,1.21,.083,0,0,-u*.29)
    if(lod>1)for(let j=0;j<6;j++)
      b('gilt',u*(.704+.037*j+(j%2?-.087:.087)),h+.83+j*.131,.17,.105,.26,.118,0,0,u*(j%2 ? .6:-.6))
  }
}

function lanternHip(p,w,d,rise,wall) {
  const {b,c,s,lod}=p, h=Math.max(1.64,rise*.83),z=-d/2
  hip(p,'plum',0,w,d,h,.37)
  b('patina',0,h,z,w*.39,.22,d*.41)
  c('patina',0,h+.23,z,1.13,1.22,.32,8)
  c('sky',0,h+.76,z,1,1,.87,8)
  s('patina',0,h+1.18,z,1.16,.83,1.16)
  s('gilt',0,h+2.03,z,.156)
  if(lod)for(let i=0;i<8;i++){
    const a=i*PI/4
    b('gilt',sin(a),h+.79,z+cos(a),.085,.97,.085,0,a)
  }
  for(const u of sides) {
    const x=u*w*.247
    b(wall,x,.63,-.69,1.49,1.29,1.69)
    b('sky',x,.74,.171,1.05,.91,.115)
    b('patina',x,.74,.249,.094,.99,.099)
    for(const t of sides)b('patina',x+t*.412,1.4,-.72,1.07,.154,2.11,0,0,-t*.47)
    if(lod>1)b('gilt',x,.82,.249,1.16,.069,.086)
  }
}

function cottageHip(p,w,d,rise,wall,roof) {
  const {b,at,lod}=p, h=Math.max(rise,w*.246),cut=h*.68
  // 两坡下段保留木山墙，短歇山收住上段，避免跨过邻宅分界。
  const run=w*.32, slope=atan2(cut,run)
  for(const u of sides){
    b('russet',u*w*.34,cut/2,-d/2,hypot(run,cut)+.46,.24,d+.73,0,0,-u*slope)
    b('oak',u*w*.34,cut/2,.39,hypot(run,cut)+.51,.21,.21,0,0,-u*slope)
    if(lod)for(let i=0;i<d;i+=1.33){
      b('oak',u*(w/2+.06),-.19,-i,.74,.19,.17)
      if(lod>1)b('ink',u*(w/2+.11),-.34,-i,.52,.134,.131,0,0,u*.7)
    }
  }
  b(wall,0,cut/2,-d/2,w*.36,cut,d)
  // 菱形上半部封住斜边，前后各退一点，露出居中的木构。
  for(const u of sides)at(u*w*.18,0,-d/2,()=>{
    b(wall,0,0,0,Math.SQRT2,Math.SQRT2,d-.05,0,0,PI/4)
  },0,[run,cut,1])
  b('oak',0,cut/2,.063,.19,cut,.19)
  hip(p,'russet',cut-.08,w*.36,d,h-cut+.09,.24)
  b(roof,0,h,-d/2,w*.11,.2,d*.26)
  for(const u of sides) {
    const x=u*w*.246,z=-d*(u<0 ? .62:.39),y=h+(u<0 ? .76:.49)
    b('ashlar',x,(y+cut*.52)/2,z,.68,y-cut*.52,.87)
    b('russet',x,y,z,.82,.23,.99)
    if(lod)for(const v of sides)b('ink',x,y+.265,z+v*.22,.32,.37,.31)
  }
}

export function arch(k,ctx,x,y,z,radius,mat='honey',depth=.45) {
  const {b}=studio(k,ctx)
  for(let j=0;j<15;j++){
    const a=(j+.5)*PI/15
    b(j===7?'chalk':mat,x+radius*cos(a),y+radius*sin(a),z,.39,radius*.22,depth,0,0,a)
  }
}

export function build(k,ctx) {
  const id=slug(ctx), [bays,levels,d,wall,roof,rise,sign,cloth,streetBay,upperBay,roofForm]=profiles[id]
  const p=studio(k,ctx),{b,c,r,s,at,light,lod}=p
  const h=levels*3.48,w=bays*2.25,trim=wall==='chalk'?'honey':'ashlar'
  const item=(name,x,y,z,size=1,yaw=0)=>prop(k,ctx,name,x,y,z,size,yaw)
  const dead=roof==='oldRail'||sign==='folioCase'
  k.contact(0,0,-d/2,w+1.68,d+1.8)
  b(wall,0,h/2,-d/2,w,h,d)
  for(let j=0;j<=levels;j++) b(trim,0,.1+j*3.48,-d/2,w+.28,.22,d+.29)
  for(const u of sides){
    b('ink',u*(w/2+.12),h-.18,-d/2,.21,.31,d+.62)
    for(const z of [.08,-d-.08])b(trim,u*(w/2-.1),h/2,z,.37,h,.41)
    if(lod)for(let i=0;i<Math.floor(d/2);i++)for(let j=0;j<levels;j++){
      const x=u*(w/2+.046),y=1.84+j*3.48,z=-1.1-i*2
      if(streetBay===granaryOculusBay) {
        s(trim,x,y,z,.12,.79,.79)
        s(dead?'ink':'sky',x+u*.087,y,z,.077,.56,.56)
      } else b(dead?'ink':'sky',x,y,z,.14,1.58,1.02)
    }
  }
  at(0,h,0,()=>roofForm(p,w,d,rise,wall,roof))
  for(let i=0;i<bays;i++) {
    const x=(i-(bays-1)/2)*2.25
    for(let j=0;j<levels;j++){
      const bay=j?upperBay:streetBay
      if(x===0&&!j)at(0,1.34,0,()=>entryDoor(p,trim,dead))
      else at(x,j*3.48+1.8,0,()=>bay(p,trim,dead?'ironwork':'sky'))
      if(lod)b('ink',x,1.75+j*3.48,-d-.05,1,1.42,.11)
    }
  }
  if(cloth) for(let i=0;i<bays*3;i++) {
    const x=-w/2+.375+.75*i,m=i%2?'linen':cloth
    b(m,x,3.17,.93,.756,.13,2.12,.33)
    s(m,x,2.77,1.92,.374,.19,.14)
  }
  const balcony=(x,y,width)=>{
    b('chalk',x,y,.69,width,.21,1.55)
    b('ink',x,y+.97,1.42,width,.12,.12)
    for(let i=0;i<=width/.34;i++)c('ashlar',x-width/2+i*.34,y+.52,1.42,.068,.112,.83,7)
  }
  const portico=(count,y)=>{
    for(let i=0;i<count;i++) {
      const x=(w-1)*(i/(count-1)-.5)
      c('chalk',x,y/2,1.46,.32,.46,y)
      for(const v of [.2,y-.21])b('honey',x,v,1.46,1,.37,.93)
    }
    b('chalk',0,y,1,w+.46,.43,2.53)
    b('gilt',0,y+.29,1,w+.49,.09,2.58)
  }
  const lanterns=(n,y)=>{for(let i=0;i<n;i++){
    const x=(w-.91)*(i/(n-1)-.5)
    r('ink',[x,y+.95,.19],[x,y+.95,.81],.047)
    item('lantern',x,y,.81,.63)
  }}
  const wings=(height,cap)=>{
    for(const u of sides) {
      c(wall,u*w*.43,height/2,-.71,1.66,1.86,height,8)
      c(cap,u*w*.43,height+1.69,-.71,.13,2,3.38,8)
      for(let j=0;j<height/3.5;j++)b('sky',u*w*.43,1.78+3.5*j,1.05,.73,1.53,.21)
    }
  }
  // 每栋房子的次轮廓与经营内容。高差、雨棚、前廊和招牌互相让位。
  const features={
    forbidden_vault(){arch(k,ctx,0,1.23,.37,1.86,'ironwork');for(let i=-4;i<=4;i++)b('ironwork',i*.24,1.26,.34,.091,2.52,.15)},
    inquisition_office(){portico(4,h+.15);for(const u of sides)b('wine',u*2.61,2.2,.34,1.29,2.8,.11)},
    solar_academy(){portico(6,6.6);corona(k,ctx,0,h+.56,.24,1.73);for(const u of sides)item('starGlobe',u*6.29,h+.16,.17,.91)},
    literacy_hall(){balcony(-1.14,3.56,4.21);item('slateBoard',2,0,.78,.87)},
    church_canteen(){portico(4,3.56);corona(k,ctx,0,h+.65,.14,1.11);item('loaves',2.33,1,.42)},
    long_table(){for(const u of sides)item('sheaf',u*4.24,0,1,1.22);b('oak',-2.93,.45,1,3.56,.92,.86)},
    mercy_hospital(){wings(h+.58,'patina');balcony(0,3.61,9);for(const u of sides)item('herbs',u*3.81,3.74,.79)},
    notary_house(){portico(4,3.73);item('scale',0,4.02,1.79,1.78)},
    counting_house(){for(const u of sides)for(let i=0;i<6;i++)b('bronze',u*2.25-.55+.22*i,1.79,.34,.061,1.98,.11);balcony(0,6.95,3.6)},
    manor_council(){portico(8,10);item('crown',0,10.29,1.6,2.38)},
    goldleaf_cafe(){balcony(0,3.62,6.43);for(const u of sides)item('herbs',u*2.16,3.74,.76);item('grinder',-2.42,0,1.04)},
    oldrecipe_patisserie(){for(const u of sides){b('chalk',u*2.31,.48,.48,2,.96,.96);item('gateau',u*2.31,.97,.48,.84)}},
    sheaf_tavern(){for(const u of sides){item('tap',u*4.42,0,1);item('sheaf',u*3.25,0,.75)}balcony(0,3.65,5.79)},
    wheatlamp_inn(){balcony(0,6.99,8.6);lanterns(6,4);for(const u of sides)arch(k,ctx,u*3.32,2,.31,1.93)},
    wheat_morning_press(){for(let j=0;j<4;j++)b('linen',-2.67+1.77*j,3.62,.35,1.25,.82,.14,0,0,.05*j);item('bounty',2.26,0,.8,.88)},
    post_office(){item('signal',-4.78,0,.44,1.5);for(let i=0;i<3;i++)item('tickets',2.74,.74*i,.81,.88)},
    rail_station(){portico(6,4.2);item('stationClock',0,4.47,1.4,1.61);for(const u of sides)item('signal',u*6,4.41,1.33)},
    old_station(){for(const u of sides){arch(k,ctx,u*3.61,1.11,.34,1.53,'oldRail');b('ink',u*3.61,.97,.22,2.65,1.89,.16);b('oak',u*2.21,1.73,.36,1.87,.32,.23,0,0,u*.68)}item('switchLever',3.51,0,1.17)},
    hunters_guild(){wings(4,'plum');item('bounty',-2.26,0,.69);item('hunterRack',2.51,0,.82)},
    gate_armory(){item('hunterRack',-2.11,0,1);c('russet',2.38,3.5,-5,.58,.76,7);steam(k,ctx,'forge',[2.38,7,-5])},
    lamp_chandler(){lanterns(8,4.19);item('lantern',-2.1,0,.98,1.56)},
    harvest_lottery(){item('drawDrum',0,3.71,.68,1.35);for(const u of sides)item('ballots',u*2.25,0,.66)},
    manor_card_room(){balcony(0,3.61,10.7);for(const u of sides)b('wine',u*4.01,5.67,.64,1.4,1.41,.22,0,0,PI/4)},
    harvest_stage(){for(const u of sides)for(let j=0;j<4;j++)c('wine',u*(4.01+j*.37),1.44,1.37,.29,.18,2.89);item('gramophone',2.5,0,1.23)},
    public_bath(){for(const u of sides){k.vault('glass',u*2.7,h+.46,-4,2.47,2.1);steam(k,ctx,'vent'+u,[u*2.7,h+2.64,-4])}},
    silk_tailor(){balcony(0,7,4.51);item('spindle',-2.43,0,1,.91);item('hat',2.18,3.62,.46,1.24)},
    brass_scrivener(){balcony(0,3.62,8.4);for(const u of sides){b('chalk',u*2.45,.46,.52,1.5,.92,.78);item(u<0?'deed':'seal',u*2.45,.93,.52,.82)}},
    sun_scriptorium(){portico(4,3.68);corona(k,ctx,0,h+.52,.18,1.34);for(const u of sides){b('honey',u*2.4,.44,.66,1.2,.88,.76);item(u<0?'codex':'copybooks',u*2.4,.89,.66,.86)}},
    scholar_teahouse(){balcony(0,3.62,7.6);for(const u of sides){item('herbs',u*2.55,3.74,.78,.82);b('oak',u*2.75,.42,.95,1.35,.84,.88);item(u<0?'coffee':'copybooks',u*2.75,.86,.95,.76)}},
    copper_bakery(){for(const u of sides){b('chalk',u*2.5,.48,.58,1.9,.96,.88);item(u<0?'loaves':'flourBag',u*2.5,.98,.58,.86)}c('russet',2.8,h+1.4,-5.5,.48,.68,3.2,8);c('copper',2.8,h+3.1,-5.5,.58,.52,.34,8)},
    grain_weighhouse(){b('oak',0,h+1.25,.85,.28,.3,2.3);r('ironwork',[0,h+1.15,1.8],[0,h-.7,1.8],.045);item('scale',2.55,0,.86,1.18);for(let i=0;i<2;i++)item('flourBag',-2.3-i*.95,0,.84,.86)},
    millers_taproom(){balcony(0,3.62,7.2);lanterns(4,3.72);for(const u of sides){item('tap',u*3.65,0,.92,.94);item('tankards',u*2.4,.92,.62,.85);b('oak',u*2.4,.46,.62,1.2,.92,.72)}},
    canvas_sailmaker(){balcony(0,3.64,8.2);for(const u of sides){c('oak',u*3.6,5.2,.9,.08,.11,3.1,8);b(u<0?'linen':'saffron',u*2.1,5.25,.96,2.8,2.15,.09,0,u*.08)}item('spindle',-2.6,0,.92,.92);item('roll',2.6,0,.92,.88)},
    wheat_granary(){for(const u of sides){arch(k,ctx,u*4.5,1.45,.32,1.52,'honey');item('sheaf',u*6.1,0,.92,1.15);item('flourBag',u*2.8,0,.88,.92)}b('oak',0,h+1.5,.9,.3,.32,2.4);r('ironwork',[0,h+1.4,1.9],[0,h-.4,1.9],.045)},
    field_teahouse(){for(const u of sides){c('oak',u*4.6,1.65,1.35,.12,.16,3.3,8);item('sheaf',u*4.1,0,.92,1.02)}b('oak',0,3.25,.75,10.2,.18,1.5);b('oak',-2.4,.44,1.05,2.4,.88,.84);item('porridge',-2.4,.89,1.05,.82);item('cauldron',2.55,0,1.05,1.12)},
    plow_smithy(){arch(k,ctx,0,1.38,.32,1.56,'ironwork');c('russet',-3.4,h+1.6,-5,.54,.72,3.4,8);item('stove',-2.75,0,.96,.88);item('hunterRack',2.75,0,.92,.96)},
    freight_office(){balcony(0,3.62,7.8);item('signal',-4.6,0,.62,1.38);item('bounty',2.65,0,.74,.92);item('tickets',-2.3,0,.84,.88)},
    drain_watchhouse(){c('ashlar',-4.6,4.2,-.6,1.48,1.64,8.4,8);c('patina',-4.6,9.7,-.6,.14,1.76,2.8,8);lanterns(4,3.72);item('bounty',2.65,0,.74,.9);item('grate',-2.4,0,1.1,.82)},
    old_oil_kiosk(){lanterns(4,3.62);b('chalk',2.15,.46,.56,1.4,.92,.76);item('syrup',2.15,.93,.56,.88);item('tap',-2.25,0,.86,.86);item('lantern',0,3.52,.78,.95)},
    west_gate_stables(){for(const u of sides){arch(k,ctx,u*4.5,1.36,.32,1.58,'honey');b('oak',u*4.5,.98,1.28,3.2,.12,.12);for(const t of sides)c('oak',u*4.5+t*1.45,.52,1.28,.08,.1,1.04,6)}lanterns(4,3.68);b('oak',0,h+1.45,.85,.28,.28,2.2);item('sheaf',-2.6,0,.9,1.12);item('wash',2.7,0,.96,.9)},
    'p.dorm_bunk'(){for(const y of [3.61,7.05])balcony(0,y,w);for(let j=0;j<6;j++)b(j%2?'linen':'olive',-6+2.33*j,7.26,1.54,1.31,1.43,.09)},
    'p.brick_flat'(){for(const u of sides){balcony(u*3.21,3.51,4.48);item('herbs',u*3.53,3.68,.84)}corona(k,ctx,0,h,.16,1)},
    'p.mill_cottage'(){item('millstone',2.38,0,1);item('sheaf',-2.16,0,.87);c('russet',2.01,3.44,-4,.44,.61,6.88)},
    'p.bread_rowhouse'(){for(const u of sides){balcony(u*3.41,3.66,4.61);item('loaves',u*2.36,1,.39);b('plum',u*3.44,h+1.3,-.21,2.78,.26,3.5,.43)}},
    'p.manor_house'(){portico(4,6.45);wings(11.7,'patina');balcony(0,6.94,9);corona(k,ctx,0,10.72,.28,1.98)}
  }
  features[id]()
  if(lod) {
    b('ink',-1.59,2.76,.69,.094,.092,1.47)
    b('oak',-1.59,1.81,1.31,.89,.12,.87)
    item(sign,-1.59,1.88,1.31,.37,PI/7)
    if(!dead)light('entry',[1.05,2.67,.64],0xffc278,.67,3.4)
  }
}

// 连续非可进沿街联排屋：按地块宽度拆成双联欧式白石/暖灰/红砖店宅，补齐商业级街面密度。
export function buildInfill(k,lot,ctx={}) {
  const p=studio(k,ctx),{b,c,r,at,lod}=p
  const w=Math.min(16.8,(lot.solid?.width??18)-.8)
  const d=Math.min(12,(lot.solid?.depth??13)-1)
  let hcode=lot.variant??0
  for(const ch of String(lot.id??'')) hcode=(Math.imul(hcode^ch.charCodeAt(0),16777619))>>>0
  const dist=String(ctx.district??'')
  const posh=dist.includes('cathedral')||dist.includes('manor')||dist.includes('academy')
  const bricky=dist.includes('brick_dorms')||dist.includes('rail')||dist.includes('flour')
  const wallPool=posh?['chalk','butter','honey','chalk']:bricky?['russet','honey','russet','butter']:['butter','honey','chalk','russet']
  const roofPool=posh?['patina','plum','patina','plum']:['plum','patina','harvest','russet']
  const clothPool=['olive','wine','berry','saffron']
  const split=w>=11.5?2:1
  const ratio=.47+((hcode%5)*.016)
  const units=split===2
    ? [{x:-w/2+w*ratio/2,uw:w*ratio-.12,ud:d,seed:hcode},{x:w/2-w*(1-ratio)/2,uw:w*(1-ratio)-.12,ud:d-.65,seed:(hcode>>>5)^17}]
    : [{x:0,uw:w,ud:d,seed:hcode}]
  k.contact(0,0,-d/2,w+1.1,d+1.1)
  const evening=ctx.localHour!=null?(ctx.localHour<7||ctx.localHour>=16):['dusk','night','cityNight'].includes(ctx.timeOfDay)
  for(let idx=0;idx<units.length;idx++) {
    const {x:cx,uw,ud,seed}=units[idx]
    const floors=lot.lowFront?1:2+((seed+(idx?1:0)+(lot.stories??2))%2)
    const fh=3.25,th=floors*fh,rise=lot.lowFront?1.15:1.95+((seed>>>2)%4)*.28
    const wall=wallPool[(seed+idx)%wallPool.length]
    const roof=roofPool[((seed>>>3)+idx)%roofPool.length]
    const cloth=clothPool[((seed>>>6)+idx)%clothPool.length]
    const trim=wall==='chalk'?'honey':'ashlar'
    const roofForm=[sunSteps,lanternHip,cottageHip][(seed+idx)%3]
    const upperBay=(posh?[trefoilBay,sunRoseBay,wheatMullionBay]:[wheatMullionBay,sunRoseBay,granaryOculusBay])[(seed>>>4)%3]
    // 主体、石基、层间腰线与转角隅石
    b(wall,cx,th/2,-ud/2,uw,th,ud)
    b('ashlar',cx,.34,-ud/2,uw+.18,.68,ud+.18)
    for(let f=1;f<=floors;f++) b(trim,cx,f*fh,-ud/2,uw+.24,.2,ud+.22)
    for(const u of sides) {
      b(trim,cx+u*(uw/2-.08),th/2,.04,.3,th,.32)
    }
    // 保持低前景的檐高。双联各在自己的半幅内收檐。
    const scaleX=uw/(uw+.75)
    at(cx,th,0,()=>roofForm(p,uw,ud,rise,wall,roof),0,[scaleX,lot.lowFront ? .36:.81,1])
    // 开间门窗、百叶窗、花槽与底层商铺
    const bays=Math.max(2,Math.min(4,Math.round(uw/2.4)))
    for(let i=0;i<bays;i++) {
      const wx=cx+(i-(bays-1)/2)*(uw/(bays+.2))
      // 底层：中左做木门，其余做暖光橱窗
      if(i===0) {
        b('ink',wx,1.32,.04,1.46,2.62,.16)
        b('oak',wx,1.28,.12,1.24,2.44,.08)
        b(trim,wx,2.68,.1,1.72,.2,.32)
      } else {
        at(wx,1.56,0,()=>shopBowBay(p,trim),0,.89)
      }
      for(let f=1;f<floors;f++) {
        const lit=evening||((seed+i+f)%3!==0)
        at(wx,f*fh+1.68,0,()=>upperBay(p,trim,lit?'sun':'sky'),0,.86)
      }
    }
    // 沿街条纹商铺雨棚
    const stripes=Math.max(4,Math.round(uw/.85))
    const sw=(uw-.4)/stripes
    for(let i=0;i<stripes;i++) {
      const sx=cx-(uw-.4)/2+(i+.5)*sw,m=i%2?'linen':cloth
      b(m,sx,3.02,.76,sw+.01,.11,1.66,.28)
      if(lod) b(m,sx,2.68,1.56,sw+.01,.26,.09)
    }
    // 铁艺招牌与暖光门灯
    if(lod) {
      const sgx=cx+(idx?-uw*.34:uw*.34)
      b('ink',sgx,2.64,.56,.08,.08,1.15)
      b('gilt',sgx,2.14,1,.09,.56,.78)
      const lx=cx-(idx?-uw*.34:uw*.34)
      r('ironwork',[lx,2.7,.08],[lx,2.7,.58],.035)
      b('sun',lx,2.44,.58,.24,.34,.24)
      c('ironwork',lx,2.66,.58,.06,.22,.16,6)
    }
  }
}
