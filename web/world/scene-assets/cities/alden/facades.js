import {studio,sides,slug,lamplit,materials,lotSize,goldenStone} from './materials.js'
import {corona} from './landmarks.js'
import {prop} from './props.js'

const {PI}=Math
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

// 立面拱窗、三叶窗、麦穗窗和弓窗共享实心窗台。玻璃内衬按时辰换色。
function glazing(k,ctx,x,y,z,w,h,lit,yaw=0) {
  k.add('glassWindow',{x,y,z,w,h,yaw,lights:false,remap:{light:lit?'paper':'slate'}})
}
function sunRoseBay(k,ctx,lit) {
  const {b}=studio(k,ctx)
  glazing(k,ctx,0,-.98,.11,1.47,1.45,lit)
  b('honey',0,.42,.09,1.62,.12,.39)
  corona(k,ctx,0,.67,.23,.56)
}
function trefoilBay(k,ctx) {
  k.add('stainedWindow',{y:-1,z:.12,h:2.39,w:1.58,mat:'marble',tier:3,lights:false})
}
function wheatMullionBay(k,ctx,lit) {
  const {b,model,lod}=studio(k,ctx)
  glazing(k,ctx,0,-.97,.13,1.39,1.91,lit)
  for(const u of sides) {
    b('oak',u*.84,-.04,.21,.31,1.69,.12,0,u*.47)
    if(lod)for(const y of [-.68,.01,.62])b('ink',u*.84,y,.275,.31,.081,.065,0,u*.47)
  }
  if(lod)model('arch.windowBox',{y:-1.21,z:.39,w:1.51},
    ()=>b('patina',0,-1.06,.39,1.46,.28,.43))
}
function granaryOculusBay(k,ctx,lit) {
  const {b,o}=studio(k,ctx)
  o('honey',0,0,.16,.77,.136)
  o('ink',0,0,.17,.61,.06)
  b(lit?'paper':'ink',0,0,.082,1.13,1.13,.1,0,0,PI/4)
  for(const u of sides) {
    b('ironwork',u*.16,0,.22,.064,1.09,.08)
    b('ironwork',0,u*.16,.22,1.09,.064,.08)
  }
}
function shopBowBay(k,ctx,lit) {
  const {b}=studio(k,ctx)
  b('ink',0,-.02,.16,1.37,1.79,.33)
  glazing(k,ctx,0,-.87,.44,1.32,1.72,lit)
  for(const u of sides)glazing(k,ctx,u*.73,-.87,.26,.52,1.72,lit,u*.98)
  b('honey',0,-.97,.34,1.95,.2,.86)
  b('oak',0,.9,.34,1.92,.16,.87)
}

function eaves(k,ctx,w,h,d,levels,wall) {
  const {b,lod,model}=studio(k,ctx)
  b('sootTile',0,.16,-d/2,w+.14,.32,d+.14)
  b('ashlar',0,.405,-d/2,w+.21,.17,d+.2)
  for(const u of sides) {
    const x=u*(w/2-.11)
    b('honey',x,h/2,-d,.28,h,.28)
    if(wall==='butter'||wall==='oak') {
      b('ink',x,h/2,.059,.21,h,.21)
      for(let j=1;j<=levels;j++)b('oak',x-u*.61,h*j/levels-.75,.12,.17,1.8,.14,0,0,-u*.71)
    } else {
      for(let j=0;j<levels;j++)model('arch.quoin',{x,y:j*h/levels,z:0,h:h/levels,
        remap:{stone:'sandstone',weatheredStone:'marble'}},
        ()=>b('honey',x,(j+.5)*h/levels,.056,.41,h/levels,.37))
    }
  }
  const n=Math.max(2,Math.round(w/2.45))
  for(let j=1;j<=levels;j++) {
    const y=h*j/levels
    b('ashlar',0,y-.08,-d/2,w+.24,.23,d+.26)
    if(!lod&&j<levels)continue
    for(let i=0;i<n;i++) {
      const x=(i+.5)*w/n-w/2
      model(j===levels?'arch.eave.alden':'arch.cornice',{x,y:y-.34,z:.12,w:w/n,h:.38},
        ()=>b('honey',x,y-.19,.12,w/n,.18,.41))
    }
  }
}

function awning(k,ctx,w,cloth) {
  const {b,model}=studio(k,ctx)
  const n=Math.max(1,Math.round(w/3.5)),sw=(w-.3)/n
  for(let i=0;i<n;i++) {
    const x=(i+.5-n/2)*sw
    model('street.awning.stripe',{x,y:2.97,z:.02,w:sw,d:1.74,h:.91,
      remap:{velvet:cloth==='olive'?'leaf':cloth==='saffron'?'thatch':'velvet'}},()=>{
      for(let j=-2;j<=2;j++)b(j%2?'linen':cloth,x+j*sw/5,2.98,.81,sw/5,.12,1.72,.29)
    })
  }
}

const covering=roof=>({russet:'terracotta',harvest:'thatch',ironwork:'slate',plum:'slate',patina:'copperPatina',oldRail:'rust'})[roof]??'tile'
function dormers(k,ctx,w,rise) {
  const {b,model}=studio(k,ctx)
  for(const u of sides) {
    const x=u*w*.243
    model('arch.dormer',{x,y:.17,z:-.57,w:1.47,h:Math.min(1.65,rise*.76),d:2.28,remap:{light:lamplit(ctx)?'paper':'slate'}},()=>{
      b('butter',x,.67,-.6,1.32,1.18,1.81)
      glazing(k,ctx,x,.27,.35,.93,.84,lamplit(ctx))
    })
  }
}

function sunSteps(k,ctx,w,d,rise,wall,roof) {
  const {b,o}=studio(k,ctx), h=Math.max(1.82,rise),count=w>12?6:4
  k.add('pitchedRoof',{z:-d/2,yaw:PI/2,w:d+.25,h,d:w+.54,mat:covering(roof)})
  for(let i=0;i<count;i++) {
    const width=w*(1-i/count),bottom=i?i*h/count+.32:0,top=(i+1)*h/count+.32
    for(const z of [.17,-d-.17]) {
      b(wall,0,(bottom+top)/2,z,width,top-bottom,.39)
      b('honey',0,top,z,width+.21,.136,.52)
    }
  }
  b('bronze',0,h+.6,.17,.09,.71,.095)
  o('gilt',0,h+1.03,.17,.48,.074)
  for(let j=0;j<8;j++)b('gilt',0,h+1.03,.17,j%2?1.13:1.37,.053,.063,0,0,j*PI/8)
}
function lanternHip(k,ctx,w,d,rise,wall,roof) {
  const {c}=studio(k,ctx),h=Math.max(1.81,rise)
  k.add('hipRoof',{z:-d/2,w:w+.56,h,d:d+.74,mat:covering(roof)})
  c('honey',0,h-.13,-d/2,.94,1.15,.73,8)
  k.add('spire',{y:h+.18,z:-d/2,tier:3,scale:[1.12,.59,1.12]})
  dormers(k,ctx,w,h)
}
function cottageHip(k,ctx,w,d,rise,wall,roof) {
  const h=Math.max(2,rise)
  k.add('pitchedRoof',{z:-d/2,w:w+.59,h,d:d+.68,mat:roof==='harvest'?'thatch':'terracotta'})
  dormers(k,ctx,w,h)
  k.add('chimney',{x:-w*.29,y:h*.32,z:-d*.63,scale:[.53,(h*.68+1.22)/7,.54]})
}

export function arch(k,ctx,x,y,z,radius,mat='honey',depth=.45) {
  k.add('arch',{x,y:0,z,h:y+radius+.18,w:radius*2.34,d:depth,tier:3,mat:materials[mat]?.[0]??mat})
}

export function build(k,ctx) {
  if(ctx.lot)return streetFront(k,ctx)
  const id=slug(ctx), [bays,levels,d,wall,roof,rise,sign,cloth,streetBay,upperBay,roofForm]=profiles[id]
  const {b,c,r,at,light,lod,model}=studio(k,ctx)
  const h=levels*3.48,w=bays*2.25,trim=wall==='chalk'?'honey':'ashlar'
  const item=(name,x,y,z,size=1,yaw=0)=>prop(k,ctx,name,x,y,z,size,yaw)
  const dead=roof==='oldRail'||sign==='folioCase'
  k.contact(0,0,-d/2,w+1.68,d+1.8)
  b(wall,0,h/2,-d/2,w,h,d)
  eaves(k,ctx,w,h,d,levels,wall)
  const warm=lamplit(ctx)&&!dead
  if(lod)for(const u of sides)for(let i=0;i<Math.floor(d/2.67);i++)for(let j=0;j<levels;j++) {
    const x=u*(w/2+.09),z=-1.61-i*2.67
    glazing(k,ctx,x,.98+j*3.48,z,1.12,1.65,warm&&(i+j)%3!==0,u*PI/2)
  }
  at(0,h,0,()=>roofForm(k,ctx,w,d,rise,wall,roof))
  for(let i=0;i<bays;i++) {
    const x=(i-(bays-1)/2)*2.25
    for(let j=0;j<levels;j++){
      const bay=j?upperBay:streetBay
      if(x===0&&!j)k.add('doorFrame',{z:.14,w:2,h:2.84,tier:3,mat:materials[trim][0]})
      else at(x,j*3.48+1.8,0,()=>bay(k,ctx,warm&&(!j||(i+j)%3!==0)))
      if(lod)glazing(k,ctx,x,1+j*3.48,-d-.09,1.14,1.45,warm&&i%2,PI)
    }
  }
  if(cloth)awning(k,ctx,w,cloth)
  const balcony=(x,y,width)=>{
    k.add('balcony',{x,y:y-.13,z:.78,w:width,d:1.56,mat:'marble'})
    if(lod)for(const u of sides) {
      const bx=x+u*width*.31
      model('street.flowerBox',{x:bx,y:y+.58,z:1.61,w:1.16,h:.55,d:.39},
        ()=>b('oak',bx,y+.77,1.53,1.18,.31,.32))
    }
  }
  const portico=(count,y)=>{
    for(let i=0;i<count;i++) {
      const x=(w-1)*(i/(count-1)-.5)
      k.add('column',{x,z:1.63,h:y,r:.34,tier:3,remap:{stone:'marble'}})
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
      k.add('spire',{x:u*w*.43,y:height,z:-.71,scale:[1.85,.96,1.85],tier:cap==='patina'?3:1})
      for(let j=0;j<Math.floor(height/3.5);j++)glazing(k,ctx,u*w*.43,.89+3.5*j,1.09,.94,1.72,warm)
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
    gate_armory(){item('hunterRack',-2.11,0,1);k.add('chimney',{x:2.38,z:-5,scale:[.77,1,.77]})},
    lamp_chandler(){lanterns(8,4.19);item('lantern',-2.1,0,.98,1.56)},
    harvest_lottery(){item('drawDrum',0,3.71,.68,1.35);for(const u of sides)item('ballots',u*2.25,0,.66)},
    manor_card_room(){balcony(0,3.61,10.7);for(const u of sides)b('wine',u*4.01,5.67,.64,1.4,1.41,.22,0,0,PI/4)},
    harvest_stage(){for(const u of sides)for(let j=0;j<4;j++)c('wine',u*(4.01+j*.37),1.44,1.37,.29,.18,2.89);item('gramophone',2.5,0,1.23)},
    public_bath(){for(const u of sides){k.add('dome',{x:u*2.7,y:h+1.21,z:-4,scale:[.36,.46,.36]})}},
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
    // 铁艺吊牌和各家独有的陈列品共用挂架。
    model('street.shopSign.alden',{x:-1.62,y:2.39,z:.09},
      ()=>b('ink',-1.62,2.67,.69,.094,.092,1.47))
    b('oak',-1.62,1.62,1.14,.81,.11,.83)
    item(sign,-1.62,1.69,1.14,.32,PI/7)
    if(!dead) {
      model('street.lampPost.wall',{x:1.18,y:1.99,z:.09},
        ()=>item('lantern',1.18,1.93,.64,.51))
      light('entry',[1.18,2.25,.77],0xffbf78,.55,4.3,0,1,{kind:'paper',pool:2.18,drop:2.25})
    }
  }
}

// 连续非可进沿街联排屋：按地块宽度拆成双联欧式白石/暖灰/红砖店宅，补齐商业级街面密度。
export function buildInfill(k,lot,ctx={}) {
  const {b,at,lod,model}=studio(k,ctx)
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
  const evening=lamplit(ctx)
  for(let idx=0;idx<units.length;idx++) {
    const {x:cx,uw,ud,seed}=units[idx]
    const floors=lot.lowFront?1:2+((seed+(idx?1:0)+(lot.stories??2))%2)
    const fh=3.25,th=floors*fh,rise=lot.lowFront?1.15:1.95+((seed>>>2)%4)*.28
    const wall=wallPool[(seed+idx)%wallPool.length]
    const roof=roofPool[((seed>>>3)+idx)%roofPool.length]
    const cloth=clothPool[((seed>>>6)+idx)%clothPool.length]
    const roofForm=[sunSteps,lanternHip,cottageHip][(seed+idx)%3]
    const upperBay=(posh?[trefoilBay,sunRoseBay,wheatMullionBay]:[wheatMullionBay,sunRoseBay,granaryOculusBay])[(seed>>>4)%3]
    // 主体、石基、层间腰线与转角隅石
    b(wall,cx,th/2,-ud/2,uw,th,ud)
    at(cx,0,0,()=>eaves(k,ctx,uw,th,ud,floors,wall))
    // 保持低前景的檐高。双联各在自己的半幅内收檐。
    const scaleX=uw/(uw+.75)
    at(cx,th,0,()=>roofForm(k,ctx,uw,ud,rise,wall,roof),0,[scaleX,lot.lowFront ? .36:.81,1])
    // 开间门窗、百叶窗、花槽与底层商铺
    const bays=Math.max(2,Math.min(4,Math.round(uw/2.4)))
    for(let i=0;i<bays;i++) {
      const wx=cx+(i-(bays-1)/2)*(uw/(bays+.2))
      // 底层：中左做木门，其余做暖光橱窗
      if(i===0)k.add('doorFrame',{x:wx,z:.12,w:1.61,h:2.64})
      else at(wx,1.56,0,()=>shopBowBay(k,ctx,evening),0,.89)
      for(let f=1;f<floors;f++) {
        const lit=evening&&(seed+i+f)%3!==0
        at(wx,f*fh+1.68,0,()=>upperBay(k,ctx,lit),0,.86)
      }
    }
    at(cx,0,0,()=>awning(k,ctx,uw,cloth))
    if(lod) {
      const sx=cx+(idx?-uw*.34:uw*.34)
      model('street.shopSign.alden',{x:sx,y:2.33,z:.12},
        ()=>b('gilt',sx,2.14,1,.09,.56,.78))
      const lx=cx-(idx?-uw*.34:uw*.34)
      model('street.lampPost.wall',{x:lx,y:1.98,z:.11,lights:evening},
        ()=>b('sun',lx,2.28,.58,.24,.34,.24))
      if(lot.lowFront)model('nature.frame.roofEdge',{x:cx,y:th-.08,z:.12,w:uw,h:.49,d:.91},
        ()=>b('oak',cx,th,.12,uw,.17,.65))
    }
  }
}

// 内环商店、坡上公署和站房的招牌贴门轴右侧。外墙由同一地块的开间序列定义。
function streetFront(k,ctx){
  const lot=ctx.lot,{w,h,d}=lotSize(lot),name=slug(ctx)
  const {b,c,r,o,model,light,lod}=studio(k,ctx)
  const [,,,wall,,rise,sign,cloth]=profiles[name]
  const install=(id,opt)=>model(id,{remap:goldenStone,...opt},()=>{})
  const item=(n,x,y,z,q=1)=>prop(k,ctx,n,x,y,z,q)
  const iron=['rail_station','old_station','freight_office','post_office','drain_watchhouse','old_oil_kiosk'].includes(name)
  const trim=iron?'oldRail':'sunFoot',x=Math.min(2.05,w*.32)
  if(lod){
    install('street.signage.aldenBracket',{x,y:2.58,z:.46,scale:.77})
    b(iron?'oldRail':'oak',x,2.13,.68,.8,.1,.68)
    item(sign,x,2.19,.67,.36)
    if(cloth&&name!=='harvest_stage'){
      b(cloth,0,3.02,.72,w*.87,.11,1.62,.29)
      const n=Math.floor(w*.9)
      for(let j=0;j<n;j++)b(j%2?cloth:'twill',w*.87*((j+.5)/n-.5),2.66,1.49,w*.87/n,.27,.08)
      for(const u of sides)r('ironwork',[u*w*.39,2.28,.14],[u*w*.39,2.79,1.51],.046)
    }
    if(name==='sheaf_tavern')item('bounty',-w*.337,0,.58,.86)
    if(name==='goldleaf_cafe'||name==='scholar_teahouse')item('herbs',w*.34,.06,.94,.95)
    if(name==='grain_weighhouse'){
      b('oak',-w*.28,h+.28,.75,.26,.31,3)
      r('oldRail',[-w*.28,h,.15],[-w*.28,h+.22,2.23],.082)
      r('ironwork',[-w*.28,h,2.19],[-w*.28,h-2.25,2.19],.049)
      o('brasswork',-w*.28,h-2.36,2.19,.13,.041)
    }
    if(name==='public_bath'||name==='plow_smithy'||name==='copper_bakery')
      install(name==='public_bath'?'arch.chimneyStack.pipeBundle.h12':'arch.chimneyStack.brickTall.h12',
        {x:-w*.28,y:h-.54,z:-d*.7,w:1.42,d:1.36,h:name==='public_bath'?6.7:4.4})
    if(name==='notary_house'||name==='counting_house'){
      b('sunFoot',0,3.36,.51,3.12,.17,1.32)
      item(name==='notary_house'?'scale':'crown',0,3.45,.76,1.12)
    }
    if(name==='drain_watchhouse') {
      b('sunFoot',0,h+.84,-d*.48,2.04,1.74,2.04)
      k.add('clockFace',{z:-d*.48+1.04,y:h+1,scale:.75})
      k.add('spire',{z:-d*.48,y:h+1.7,scale:[1.18,.51,1.18]})
    }
  }
  // 按地籍宽深、开间序列与金穗地域材质完成全量街屋装配。
  const theatre=name==='harvest_stage',old=name==='old_station'
  const body=wall==='russet'?'russet':iron?'shadowStone':wall==='ashlar'?'sunFoot':'sunWall'
  const roof=lot.roof
  if(!theatre){
    b(body,0,h/2,-d/2,w,h,d)
    b(trim,0,.2,-d/2,w+.17,.4,d+.17)
    k.add('doorFrame',{z:.08,w:2.14,h:2.77,d:.31,tier:3,mat:'aldenPlinth'})
    b(old?'ink':'oak',0,1.21,.046,1.62,2.42,.094)
    for(const u of sides) {
      b('gilt',.14*u,1.08,.12,.05,.28,.08)
      b(trim,u*(w/2-.12),h*.5,0,.28,h,.35)
      for(let i=0;i<lot.stories;i++)for(let j=0;j<Math.floor(d/2.4);j++)
        glazing(k,ctx,u*(w/2+.06),i*3.35+.97,-1.3-j*2.39,1.06,1.59,!old&&lamplit(ctx)&&j%2===0,u*PI/2)
    }
    for(let f=0;f<lot.stories;f++){
      const y=f*3.35
      b(trim,0,y+3.24,-d/2,w+.19,.23,d+.29)
      const parts=lot.facade.bays
      const front=f?parts:[parts[0],parts.at(-1)]
      const wide=f?w/parts.length:(w-2.3)/2
      for(const [i,id] of front.entries()){
        const x=f?wide*(i+.5)-w/2:(i?1:-1)*(1.15+wide/2)
        model(id,{x,y,z:.36,w:wide-.04,h:3.16,d:.58,remap:{...goldenStone,plaster:materials[body][0]}},
          ()=>glazing(k,ctx,x,y+.88,.11,wide*.62,1.68,!old&&lamplit(ctx)))
      }
      for(let j=0;j<parts.length;j++)glazing(k,ctx,w*((j+.5)/parts.length-.5),y+.89,-d-.09,1.15,1.5,false,PI)
    }
  }else{
    b('oak',0,1.6,-d+.15,w,3.2,.3)
    for(const u of sides){
      b('cask',u*w*.42,h/2,0,.27,h,.36)
      for(let j=0;j<4;j++)c('wine',u*(w*.43-j*.23),h/2,.04,.21,.18,h,9)
    }
    item('gramophone',w*.3,0,-1.34,.84)
  }
  model(roof,{y:h,z:-d/2,w:w+.68,d:d+.88,h:Math.max(1.25,rise*.79),remap:goldenStone},
    ()=>k.add('pitchedRoof',{z:-d/2,y:h,w:w+.52,d:d+.78,h:2.25,mat:'aldenRoofOchre'}))
  // 二次轮廓从檐口、开间、退深放样，不占门口，也不会穿入隔壁房。
  switch(name){
    case 'solar_academy':
      corona(k,ctx,0,h+.6,.32,1.28)
      for(const u of sides) {
        b('sunWall',u*w*.391,h*.57,-d*.26,2.08,h*1.14,2.4)
        k.add('spire',{x:u*w*.391,y:h*1.14,z:-d*.26,scale:[1.36,.82,1.36]})
        item('starGlobe',u*w*.32,6.68,.52,.77)
      }
      break
    case 'manor_council':
    case 'p.manor_house':
      for(const u of sides) {
        c('sunWall',u*w*.412,h*.54,-1.48,1.3,1.52,h*1.08,10)
        k.add('spire',{x:u*w*.412,y:h*1.08,z:-1.48,scale:[1.52,.58,1.52]})
      }
      k.add('balcony',{w:w*.56,y:3.29,z:.74,d:1.42,mat:'marble'})
      item('crown',0,h,.42,1.6)
      break
    case 'wheatlamp_inn':
      k.add('balcony',{y:6.59,z:.72,w:w*.78,d:1.44})
      for(let j=-2;j<=2;j++)item('lantern',j*w*.164,5.88,1.39,.57)
      light('gallery',[0,6.08,1.55],0xffbc70,.58,5.6,.04,1.9,{kind:'paper',pool:2.9})
      break
    case 'church_canteen':
      install('arch.chimneyStack.brickTall.h12',{x:w*.27,y:h-.51,z:-d*.58,h:6.65,w:1.45,d:1.45})
      item('cauldron',-w*.37,0,.93,1.27)
      break
    case 'mercy_hospital':
      b('chalk',0,h+.38,-.13,2.15,2.05,.5)
      for(const [a,e] of [[.4,1.53],[1.53,.4]])b('berry',0,h+.38,.22,a,e,.17)
      light('mercy',[0,h+.43,.45],0xff6c50,.41,4.2)
      break
    case 'hunters_guild':
      item('hunterRack',w*.34,0,.66,1.11)
      item('bounty',-w*.32,0,.57,1.02)
      break
    case 'wheat_granary':
      item('flourBag',w*.31,0,.89,1.03)
      b('cask',0,h,.6,.32,.34,3.28)
      r('ropeHemp',[0,h,2],[0,4.22,2],.05)
      o('ironwork',0,4.22,2,.2,.062)
      break
    case 'rail_station':
      b('russet',0,h+1.33,-1.73,3,3.6,3)
      k.add('clockFace',{y:h+1.4,z:-.14,scale:1.19})
      k.add('hipRoof',{w:3.6,d:3.8,h:2.36,y:h+3.08,z:-1.73,mat:'copperPatina'})
      for(const u of sides)item('signal',u*w*.39,3.31,.74,1.28)
      break
    case 'old_station':
      for(const u of sides){
        for(const j of [-1,1])b('oak',u*w*.292,1.42+j*.21,.5,2.42,.24,.14,0,0,j*.64)
        b('oldRail',u*w*.32,2.97,.74,.16,.15,1.97,.12)
      }
      item('switchLever',3.43,0,.73,1.16)
      item('railWheel',-3.24,0,.66,1.02)
      break
  }
  k.contact(0,0,-d/2,w+.26,d+.36)
  return true
}

// 侧院、邮局小窗和工棚的短进深立面。背面同样包边，供沿街转角观看。
export function yardWindow({b,at},x,y,z,w,h,trim,lit,yaw=0){
  at(x,y,z,()=>{
    b('ink',0,0,0,w+.16,h+.16,.19)
    b(lit?'stainedAmber':'sky',0,0,.104,w,h,.07)
    for(const i of [-1,0,1]){
      b(trim,i*w*.48,0,.16,.07,h+.17,.09)
      b(trim,0,i*h*.48,.161,w+.14,.08,.095)
    }
    b('copings',0,-h/2-.09,.14,w+.41,.15,.45)
    b('oak',0,h/2+.13,.12,w+.25,.17,.32)
  },yaw)
}

// 连廊由街段自己定跨度。实柱避开走道，钢骨檐与木梁檐各用自己的撑脚。
export function arcadeRoof({b,r},w,d,h,bays,metal=false){
  const post=metal?'ironwork':'oak',frieze=metal?'jadeTile':'cask'
  for(const u of sides){
    const z=u*(d/2-.22)
    b(frieze,0,h,z,w,.28,.28)
    b('brasswork',0,h-.14,z+u*.1,w+.04,.05,.09)
    for(let i=0;i<=bays;i++){
      const x=(w-.56)*(i/bays-.5)
      b(post,x,h/2,z,.17,h,.17)
      b('sunFoot',x,.25,z,.4,.5,.4)
      b('copings',x,.56,z,.48,.16,.48)
      b(frieze,x,h-.19,z,.37,.29,.37)
      if(i<bays)r(post,[x,h-.78,z],[x+.68,h-.11,z],.066)
      if(i>0)r(post,[x,h-.78,z],[x-.68,h-.11,z],.066)
    }
    b(metal?'plum':'sunRoof',0,h+.37,u*d*.25,w+.51,.17,Math.hypot(d*.5+.41,.63),u*Math.atan(1.26/d))
  }
  for(let i=0;i<=bays*2;i++){
    const x=w*(i/(bays*2)-.5)
    for(const u of sides)r(frieze,[x,h+.82,0],[x,h+.15,u*(d/2+.19)],.068)
  }
  b(post,0,h+.772,0,w+.68,.2,.21)
}
