import {assembleCityRoom} from '../../building.js'
import {studio, emitLight, motion, sides} from './materials.js'
import {put, gear, heat, flume} from './props.js'

// 依实册分室号排列，从 room.0 开始。+ 为铆接台上的器物，@ 为室内套件。
const rooms={
  axis_cathedral:'spindle motherIcon @altar flywheel escapement piston',
  glassworks_great:'moldRack hotBench glassSand ampoules shutter coolingShelf +gaugePins',
  seal_mint:'foundryScale sealPress punchClock vise +blueprint sealSafe registerSafe',
  seven_hall:'councilChair agenda @refectory sealSafe registerSafe goodsScale',
  guild_academy:'+writ workbench punchClock councilChair +blueprint',
  prosthetic_atelier:'+caliper escapement @wardBed @apothecary punchClock kneeJoint hingeHand',
  gun_foundry:'gunRack vise registerSafe anvil @hearth optics +blueprint',
  lamp_works:'annealer workbench glassSand flywheel +hazardLamp optics +blueprint',
  proving_range:'agenda target gunRack +shotTray vise councilChair optics +blueprint',
  slagpit_arena:'bettingCage ringGate @refectory +gloves gunRack anvil councilChair wheelBets',
  smoke_tavern:'@refectory sootTrough +mugs brewer mugShelf @hearth',
  darkroom_lets:'curtain shutter @washstand blackLens punchClock observation @archive',
  ash_blackmarket:'kneeJoint +revolver',
  bigpot_canteen:'soupVat @hearth @refectory +mugs mugShelf @daybed',
  doll_underground:'changingChest +blueprint shutter registerSafe councilChair cargoSeal hingeHand',
  doll_lab:'copperCot workbench @washstand shutter @apothecary +surgeonKit registerSafe +resistors',
  lava_baths:'changingChest bathPump +mugs @cedarBath @carvedScreen @reception restBed +bathSalts',
  notary_ember:'+stampingSet sealSafe',
  furnace_press:'+writ sealPress',
  freight_post:'punchClock +writ goodsScale cargoSeal @refectory railMap registerSafe',
  rail_station:'@reception goodsScale railSignal freightCart railMap punchClock',
  ember_inn:'changingChest @reception @daybed bathPump +mugs restBed @daybed',
  ore_office:'samplingDrill sealSafe',
  whiteday_chapel:'@altar motherIcon',
  gear_drafting_hall:'+blueprint +caliper @reception @archive punchClock registerSafe escapement workbench',
  brass_canteen:'brewer @refectory',
  slag_assay_lab:'foundryScale annealer',
  quartz_sand_depot:'glassSand moldRack',
  bellows_tavern:'soupVat mugShelf',
  cinder_ironmonger:'anvil @hearth',
  rail_dispatch_box:'railMap punchClock',
  spring_repair_shop:'escapement +mainspring',
  quiet_tea_cellar:'+mugs @refectory',
  powder_chandler:'+shotTray cargoSeal',
  gunsmith_clinic:'+surgeonKit vise @wardBed @apothecary @washstand restBed optics gunRack',
  mineral_soap_shop:'+bathSalts @washstand',
  steam_rest_inn:'@reception changingChest restBed @cedarBath +mugs bathPump @daybed restBed',
  ash_survey_post:'samplingDrill +blueprint',
  basalt_lamp_stall:'+hazardLamp ampoules',
  lava_gate_customs:'+stampingSet goodsScale',
  ember_armory_booth:'+twinBarrel gunRack',
  gate_coal_canteen:'soupVat @hearth',
  slag_shack:'+mugs sootTrough +blueprint soupVat cargoSeal restBed registerSafe',
  worker_row:'@refectory @hearth punchClock mugShelf @daybed restBed @archive',
  artisan_loft:'workbench flywheel +blueprint @refectory @daybed registerSafe',
  basalt_mansion:'councilChair @refectory motherIcon @daybed @archive'
}

const nameOf=id=>id.split('.').at(-3)
// 无场景的离线挂点按实册提供静态操作面，运行时直接装配 ctx.room。
export const interiorLayout=Object.freeze({clearance:2.7})
const catalogue={
  axis_cathedral:[[1,"铁母像",-15,0,0,-14,0],[0,"主轴齿盘",-3,0,2,-3,3],[4,"校准台",6,3,-12,6,-11],[2,"齿轮祭室",12,0,-3,13,-3],[3,"校准堂",0,0,-12,0,-11],[5,"传动间",-9,3,-12,-9,-11]],
  glassworks_great:[[0,"模具架",-3,0,2,-3,3],[1,"吹制炉",11,0,-6,12,-6],[5,"冷却架",-7,3,-13,-7,-12],[2,"配料房",11,0,6,12,6],[3,"玻璃成品库",-13,0,6,-13,7],[4,"隔热门厅",3,0,6,3,7],[6,"试色间",8,3,-13,8,-12]],
  seal_mint:[[0,"铅锭秤",-3,0,2,-3,3],[1,"验印机",-12,0,0,-11,0],[5,"双封柜",5,3,-12,5,-11],[2,"门厅",-3,0,6,-3,7],[3,"检修间",6,0,6,6,7],[4,"制图室",2,0,-12,2,-11],[6,"阁间",-7,3,-12,-7,-11]],
  seven_hall:[[0,"七厂席",-3,0,2,-3,3],[1,"议程板",-9,0,-11,-9,-10],[4,"回收册",-5,3,-11,-5,-10],[2,"会客室",0,0,-11,0,-10],[3,"档案室",8,0,-11,8,-10],[5,"阁间",7,3,-11,7,-10]],
  guild_academy:[[0,"学徒册",-3,0,2,-3,3],[1,"装配台",1,0,-10,1,-9],[3,"考官席",6,3,-10,6,-9],[2,"门厅",3,0,6,3,7],[4,"阁间",-9,3,-10,-9,-9]],
  prosthetic_atelier:[[0,"量尺",-3,0,2,-3,3],[1,"发条台",8,0,-6,9,-6],[5,"义肢架",-5,3,-13,-5,-12],[2,"病房",8,0,6,9,6],[3,"药局",-11,0,6,-11,7],[4,"门厅",3,0,6,3,7],[6,"阁间",3,3,-11,4,-11]],
  gun_foundry:[[0,"枪匣",-3,0,2,-3,3],[1,"试装钳",-15,0,-7,-14,-7],[5,"瞄具柜",6,3,-12,6,-11],[2,"账房",-15,0,6,-14,6],[3,"门厅",-3,0,6,-3,7],[4,"试样间",7,0,6,7,7],[6,"阁间",-9,3,-12,-9,-11]],
  slagpit_arena:[[0,"押注牌",-3,0,2,-3,3],[1,"斗坑",-14,0,-7,-13,-7],[6,"看台",6,3,-12,6,-11],[2,"看台",-14,0,6,-13,6],[3,"选手室",11,0,-5,12,-5],[4,"器材间",11,0,5,12,5],[5,"备战室",0,0,-12,0,-11],[7,"阁间",-8,3,-12,-8,-11]],
  smoke_tavern:[[0,"工人座",-3,0,2,-3,3],[1,"脱灰槽",9,0,-3,10,-3],[4,"酒架",-6,3,-10,-6,-9],[2,"雅座",-7,0,-10,-7,-9],[3,"备餐间",4,0,-10,4,-9],[5,"阁间",7,3,-10,7,-9]],
  darkroom_lets:[[0,"遮光布",-3,0,2,-3,3],[1,"遮光闸",-8,0,-10,-8,-9],[5,"观测台",-6,3,-10,-6,-9],[2,"净室",7,0,-10,7,-9],[3,"隔离间",-12,0,6,-12,7],[4,"门厅",5,0,6,5,7],[6,"阁间",8,3,-10,8,-9]],
  doll_underground:[[0,"换装箱",-3,0,2,-3,3],[1,"货运图",-12,0,0,-11,0],[5,"夹舱",5,3,-10,5,-9],[2,"门厅",-3,0,6,-3,7],[3,"档案室",6,0,6,6,7],[4,"议事间",2,0,-10,2,-9],[6,"阁间",-7,3,-10,-7,-9]],
  doll_lab:[[0,"铜壳床",-3,0,2,-3,3],[1,"拆检台",12,0,-7,11,-7],[6,"记录柜",-5,3,-10,-5,-9],[2,"净室",10,0,-2,10,-1],[3,"隔离间",12,0,7,11,7],[4,"药剂室",-7,0,-10,-7,-9],[5,"准备室",3,0,-10,3,-9],[7,"阁间",7,3,-10,7,-9]],
  lava_baths:[[0,"浴衣箱",3,0,2,3,3],[1,"热泉阀",-14,0,-6,-13,-6],[6,"静卧台",-6,3,-10,-6,-9],[2,"茶憩间",-14,0,5,-13,5],[3,"蒸室",11,0,-4,12,-4],[4,"浴衣间",11,0,4,12,4],[5,"门厅",-3,0,6,-3,7],[7,"阁间",8,3,-10,8,-9]],
  rail_station:[[0,"车票柜",-3,0,2,-3,3],[1,"货运磅",-9,0,-13,-9,-12],[4,"矿轨沙盘",-5,3,-13,-5,-12],[2,"调度室",0,0,-13,0,-12],[3,"托运间",8,0,-13,8,-12],[5,"阁间",3,3,-11,4,-11]],
  ember_inn:[[0,"行装架",-3,0,2,-3,3],[1,"旅馆柜台",-13,0,-7,-12,-7],[5,"隔灰卧床",5,3,-13,5,-12],[2,"客房",-13,0,7,-12,7],[3,"门厅",-3,0,6,-3,7],[4,"茶室",6,0,6,6,7],[6,"客舍",-8,3,-13,-8,-12]],
  slag_shack:[[0,"会客厅",-3,0,2,-3,3],[1,"起居间",8,0,-5,9,-5],[5,"卧房",-5,3,-11,-5,-10],[2,"书斋",8,0,5,9,5],[3,"膳间",-11,0,6,-11,7],[4,"门厅",3,0,6,3,7],[6,"藏书间",7,3,-11,7,-10]],
  worker_row:[[0,"会客厅",3,0,2,3,3],[1,"起居间",-12,0,0,-11,0],[5,"卧房",5,3,-10,5,-9],[2,"门厅",-3,0,6,-3,7],[3,"膳间",6,0,6,6,7],[4,"客房",2,0,-10,2,-9],[6,"藏书间",-7,3,-10,-7,-9]],
  artisan_loft:[[0,"会客厅",-3,0,2,-3,3],[1,"起居间",6,0,-3,7,-3],[4,"卧房",-4,3,-10,-4,-9],[2,"书斋",-6,0,-10,-6,-9],[3,"膳间",1,0,-8,2,-8],[5,"藏书间",6,3,-10,6,-9]],
  basalt_mansion:[[0,"会客厅",-3,0,2,-3,3],[1,"起居间",1,0,-13,1,-12],[3,"卧房",9,3,-13,9,-12],[2,"门厅",3,0,6,3,7],[4,"藏书间",-8,3,-13,-8,-12]]
}
export function zonesFor(id) {
  const name=nameOf(id)
  return catalogue[name].map(([n,label,x,y,z,u,v])=>{
    const prop=rooms[name].split(' ')[n],front=[u,y,v]
    return {id:id+'.zone.'+n,label,prop,stand:front,position:front,front,at:[x,y,z],target:[x,y+1,z],level:y/3}
  })
}

const glass=/glassworks|quartz|lamp_works|mineral_soap|prosthetic|gunsmith_clinic/
const foundry=/foundry|works|mint|forge|slag|cinder|powder|armory|repair_shop|assay/
const geothermal=/baths|_inn|tea_cellar/
const lodging=/shack|worker_row|artisan_loft|mansion|tavern|canteen/
const sacred=/cathedral|chapel/
const transit=/rail_|freight_post|customs/
const dark=/darkroom|doll_|blackmarket/
function finishes(name) {
  const opal=glass.test(name),mill=foundry.test(name),hot=geothermal.test(name),
    home=lodging.test(name),church=sacred.test(name),dim=dark.test(name)
  return {
    style:church||dim?'gothic':home?'timber':'stone',
    floor:opal?'marble':hot?'tile':mill?'slagSeam':home?'herringbone':church?'checkerMarble':'slate',
    upper:mill||dim?'basalt':opal?'tile':'herringbone',
    wall:opal?'plaster':dim?'obsidian':hot?'terracotta':home?'brick':mill?'kilnTile':'basalt',
    trim:church?'bronze':home?'darkWood':'iron',metal:opal||hot?'copperPatina':church?'gold':'copper',
    window:church||opal?'stainedWindow':'glassWindow',
    runner:opal?0x4eb8b1:hot?0x307d85:dim?0x543952:mill?0xd5642b:church?0x99262a:0xad723d,
    remap:{cedarWood:home?'wood':'iron',darkWood:home?'darkWood':'bronze',light:opal?'daylight':'light'}
  }
}

// 接料台的宽度和深度限于工作面，立脚后收，操作格所在的前沿只保留铜包边。
function bench(k) {
  k.box('patina',0,.83,0,2.24,.12,1.135)
  k.box('axle',0,.73,0,2.12,.09,1.06)
  k.box('resin',0,.23,0,2,.1,.96)
  for(const s of sides){
    k.box('axle',0,.82,s*.565,2.26,.07,.031)
    for(const t of sides){
      k.box('cast',s*.93,.35,t*.42,.127,.7,.123)
      k.box('axle',s*.93,.056,t*.42,.204,.112,.198)
      k.rod('cast',[s*.94,.3,t*.42],[s*.59,.68,t*.42],.043)
      k.cylinder('cog',s*.93,.896,t*.42,.042,.052,.027,6)
    }
  }
  put(k,'ingots',-.36,.284,0,.49)
}

function spindle(k) {
  k.box('lavaRock',0,.17,0,2.22,.34,1.13)
  for(const s of sides){
    k.box('cast',s*.9,1.14,-.31,.143,1.72,.26)
    k.rod('axle',[s*.89,.32,.46],[s*.89,1.36,-.25],.088)
    k.box('cog',s*.9,1.99,-.31,.257,.083,.31)
  }
  k.box('cast',0,1.36,-.31,1.84,.32,.24)
  gear(k,0,1.36,.07,.88,21)
  k.ring('amber',0,1.36,.174,.56,.034)
  k.cylinder('patina',0,.376,.37,.121,.124,.093,10)
}

// 超出名义底心的把手、推车轮缘、信号臂按实测极值收边。
const corrections={
  railSignal:[1,.9,1,-.39,0],freightCart:[1,1,.93,0,.134],
  soupVat:[1,1,.82],brewer:[1,1,.89,0,0,-.15],wheelBets:[1,1,.91],
  curtain:[1,.98,1,0,0],caliper:[1,1,1,0,-.04],twinBarrel:[1,1,1,0,.019],
  cargoSeal:[1,1,.94],changingChest:[1,1,.94]
}
function display(k,item,{w,d,fit}) {
  if(item.startsWith('@')&&fit('interior.'+item.slice(1)))return true
  const fallback={reception:'punchClock',wardBed:'copperCot',daybed:'restBed',altar:'motherIcon',
    consultation:'+surgeonKit',archive:'registerSafe',refectory:'+mugs',hearth:'annealer',
    apothecary:'ampoules',cedarBath:'sootTrough',carvedScreen:'curtain',washstand:'sootTrough'}
  const key=item.startsWith('@')?fallback[item.slice(1)]:item
  k.at(0,0,0,()=>{
    if(key==='spindle')return spindle(k)
    if(key==='moldRack'){
      // 白炉模具架的铜质集热罩与分温表，共用模具架的投影。
      put(k,'moldRack',0,0,0)
      for(const s of sides){
        k.box('cast',s*1.034,1.095,-.282,.13,2.19,.183)
        k.rod('axle',[s*1.034,1.81,-.282],[s*.768,2.227,-.282],.057)
        k.ball('amber',s*1.034,2.21,-.282,.102,.116,.102)
      }
      k.box('axle',0,2.05,-.183,1.832,.332,.332)
      for(let i=-3;i<=3;i++)k.box(i%2?'opal':'amber',i*.232,2.05,.017,.114,.164,.094)
      k.box('cast',0,1.849,-.142,1.83,.072,.515)
      return
    }
    const top=key.startsWith('+'),name=top?key.slice(1):key
    if(top)bench(k)
    const [sx,sy,sz,x=0,y=.015,z=0]=corrections[name]??[1,1,1]
    put(k,name,x,(top ? .89 : 0)+y,z,[sx,sy,sz])
  },0,[w/2.36,1,d/1.24])
  return true
}

// 最高层后墙承托整排铸铁桁架和吊轨，不在穿行区或楼梯上立柱。
function headframe(k,ctx,b,name) {
  if(!k.lod||b.floor<0||ctx.room.surfaces.some(s=>s.floor>b.floor))return
  const church=sacred.test(name),mill=foundry.test(name),opal=glass.test(name)
  const rail=transit.test(name),hot=geothermal.test(name)
  const span=b.x1-b.x0,n=Math.round(span/3.86),step=span/n
  const rise=church?2.8:rail||mill?2.02:hot?1.22:1
  k.at((b.x0+b.x1)/2,b.y+3,b.z0,()=>{
    k.box('cast',0,rise/2,-.15,span,rise,.254)
    for(const y of [.089,rise-.09]){
      k.box('axle',0,y,.039,span,.18,.25)
      k.box('cast',0,y,.18,span,.08,.038)
    }
    for(let i=0;i<n;i++)k.at((i+.5-n/2)*step,0,0,()=>{
      for(let j=-3;j<=3;j++){
        const tint=opal?[0x8fffea,0x9cc6ea,0xcefffc][(i+j+3)%3]:church?0xffc75c:hot?0x69ccb7:0xe4884b
        k.box(dark.test(name)?'flue':opal?'daylight':'glass',j*step/8,rise/2,.021,
          step*.113,rise-.37,.064,0,0,0,tint)
      }
      for(const s of sides){
        k.rod('cast',[0,.14,.086],[s*step*.48,rise-.14,.086],.071)
        k.box('axle',s*step*.484,rise/2,.1,.126,rise,.19)
      }
      for(const y of [.17,rise-.17])k.ball('cog',0,y,.181,.079,.079,.047)
    })
    flume(k,[-span/2,.16,.292],[span/2,.16,.292],.101)
    if(rail){
      k.ring('cog',0,1.11,.227,.758,.077)
      k.ball('bone',0,1.11,.206,.717,.717,.068)
      for(let i=0;i<12;i++){
        const a=Math.PI*i/6
        k.box('cast',.612*Math.sin(a),1.11+.612*Math.cos(a),.284,.041,.136,.029,0,0,-a)
      }
      k.rod('cast',[0,1.11,.299],[.261,1.56,.299],.027)
      k.rod('cast',[0,1.11,.299],[-.33,1.16,.299],.037)
    }
  })
  // 分开注册转动件，支承轴和窗框只画一次。半径比与角速度成反比。
  if(church||mill) {
    const r=church?1.08:.72,y=b.y+3+rise*.55
    for(const i of [-1,0,1]){
      const x=i*r*1.52,rad=i?r*.5:r
      k.rod('cast',[x,y,b.z0],[x,y,b.z0+.84],.104)
      motion(k,ctx,'drive'+i,[x,y,b.z0+.569],
        (t,spin=0)=>gear(t,0,0,0,rad,i?12:24,(i?Math.PI/12:0)-spin,i?'patina':'cog'),
        seconds=>({spin:seconds*(i?-.224:.112)}))
    }
  }
}

// 管路沿扣除门洞的实体墙分段收口，膨胀弯留在壁灯上方。
function conduits(k,ctx,b,name) {
  if(!k.lod)return
  const steam=geothermal.test(name),forge=foundry.test(name),rail=transit.test(name)
  for(const wall of ctx.room.solids){
    if(wall.kind!=='wall'||wall.y!==b.y)continue
    const cross=wall.halfX>wall.halfZ,r=Math.max(wall.halfX,wall.halfZ)-.38
    if(r<.63)continue
    k.at(wall.x,b.y,wall.z,()=>{
      for(const y of [2.39,2.56]){
        const mat=y<2.5?'copper':steam?'patina':forge?'axle':'cast'
        k.rod(mat,[-r,y,.196],[r,y,.196],.055)
        for(const s of sides)k.rod('cog',[s*r,y,.196],[s*(r-.101),y,.196],.077)
      }
      for(const s of sides){
        const x=s*(r-.123)
        k.box('cast',x,2.47,.195,.087,.338,.166)
        if(r<1.31)continue
        k.box('axle',x,1.47,.147,.16,1.61,.045)
        for(const y of [.73,1.41,2.18])k.ball('cog',x,y,.187,.051,.051,.032)
        if(rail||forge){
          for(let i=0;i<4;i++)k.box(i%2?'cast':'bone',x,.91+i*.143,.179,.18,.073,.021,0,0,-.34)
        }else if(r>2.13){
          k.ring(steam?'patina':'cog',x-s*.31,1.77,.179,.191,.024)
          for(const t of sides)k.rod('axle',[x-s*.31+t*.13,1.64,.178],[x-s*.31-t*.13,1.9,.178],.018)
        }
      }
    },cross?0:Math.PI/2)
  }
}

// 夹层外沿的铸铁托架。梯段及其转台的两侧都留出扶手余量。
function serviceLine(k,ctx,b,name) {
  if(!k.lod||b.floor<=0)return
  const runs=ctx.room.stairs.filter(s=>s.to===b.floor).flatMap(s=>s.runs)
  const n=Math.ceil((b.x1-b.x0)/3.9),step=(b.x1-b.x0)/n
  const steam=geothermal.test(name),opal=glass.test(name)
  for(let i=0;i<n;i++){
    const x=b.x0+(i+.5)*step
    if(runs.some(r=>x+step/2>r.x0-.25&&x-step/2<r.x1+.25&&b.z1<r.z1+.4&&b.z1>r.z0-.4))continue
    k.at(x,b.y,b.z1+.124,()=>{
      for(const s of sides){
        const edge=s*(step/2-.129)
        k.box('cast',edge,.179,0,.161,.88,.167)
        k.rod('axle',[edge,.572,.039],[0,.009,.039],.055)
        k.ball('cog',edge,.52,.097,.054,.054,.04)
      }
      k.rod(steam?'patina':'copper',[-step/2,-.09,.138],[step/2,-.09,.138],.117)
      for(const s of sides){
        const end=s*(step/2-.025)
        k.rod('axle',[end,-.09,.138],[end-s*.136,-.09,.138],.15)
      }
      if(sacred.test(name)||i%2===0)gear(k,0,.308,.151,.318,12,0,opal?'patina':'cog')
      else{
        k.box('cast',0,.284,.113,.81,.292,.114)
        for(let j=-2;j<=2;j++)k.box(opal?'opal':steam?'patina':'amber',j*.136,.284,.175,.081,.181,.037,0,0,-.32)
      }
    })
  }
}

// 玻璃炉和重锻车间向高跨续接两列通风窗。沿外侧墙布置，保留夹层与首层的视线。
function vents(k,b,name){
  if(!k.lod||b.floor!==0||!foundry.test(name))return
  const opal=glass.test(name),n=Math.ceil((b.z1+2.5)/3.7),pitch=(b.z1+2.5)/n
  for(const s of sides)for(let i=0;i<n;i++){
    k.at(s<0?b.x0:b.x1,b.y+3,-2.5+(i+.5)*pitch,()=>{
      k.box('lavaRock',0,1,-.113,pitch,2,.226)
      for(let j=-2;j<=2;j++){
        k.box(opal?'opal':'hotMetal',j*pitch*.15,1,.012,pitch*.119,1.64,.052)
      }
      for(const side of sides){
        const x=side*(pitch/2-.127)
        k.box('cast',x,1,.066,.183,2,.182)
        k.rod('axle',[x,.139,.133],[0,1.779,.133],.058)
      }
      k.box('cast',0,1.913,.069,pitch,.174,.193)
      flume(k,[-pitch/2,.149,.178],[pitch/2,.149,.178],.092)
    },-s*Math.PI/2)
  }
}

export function build(raw,ctx) {
  const k=studio(raw,ctx),name=nameOf(ctx.id)
  const items=rooms[name].split(' ')
  if(!ctx.room){
    for(const {at:[x,y,z],front:[u,,v],prop:item} of zonesFor(ctx.id))
      k.at(x,y,z,()=>display(k,item,{w:2.36,d:1.24,fit:()=>false}),Math.atan2(u-x,v-z))
    return true
  }
  assembleCityRoom(raw,ctx,{
    ...finishes(name),
    surface(b){headframe(k,ctx,b,name);conduits(k,ctx,b,name);serviceLine(k,ctx,b,name);vents(k,b,name)},
    zone(face){
      const item=items[ctx.room.subRooms.indexOf(face.area)]
      if(!item)return false
      if(k.lod){
        const {x,y,z}=face.zone.at,id=face.area.id
        if(/hotBench|hearth|annealer|anvil|soupVat|bathPump/i.test(item))
          heat(ctx,id,x,y+1.38,z,3.31,1.32)
        else if(face.index===0||/coolingShelf|spindle|ampoules|motherIcon|optics/.test(item))
          emitLight(ctx,{id,kind:'room',position:[x,y+2.43,z],color:glass.test(name)||geothermal.test(name)?
            0x86ffe1:dark.test(name)?0xca6263:0xffc06c,intensity:1.05,distance:6.6,pool:2.9,drop:2.38})
      }
      return display(k,item,face)
    }
  })
  // 卡尔莫的地契家具由 library.js 在挂点装配结束后统一放置。
  return true
}

export function smallRoom(raw,ctx,shell,[item,onFloor,scale]) {
  if(ctx.room)return build(raw,ctx)
  // 旧套件离线浏览入口，只显示等比例的原始样品。
  const k=studio(raw,ctx)
  k.add(shell,{tier:2,seed:ctx.seed})
  if(!onFloor)bench(k)
  put(k,item,0,onFloor?0:.89,0,scale)
  return true
}
