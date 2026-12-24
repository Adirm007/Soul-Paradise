import {assembleCityRoom,commonCityFurniture,roomVisible,taskLamp} from '../../building.js'
import {studio, emitLight, motion, sides} from './materials.js'
import {put, gear, heat, flume, steam} from './props.js'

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
  steam_rest_inn:'@reception changingChest restBed @cedarBath +bathSalts bathPump @daybed restBed',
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
    floor:opal?'marble':hot?'tile':mill?'kalmorFloorPlate':home?'herringbone':church?'checkerMarble':'slate',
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
  if(ctx.room?.planV4)return furnishedRoom(raw,k,ctx,name)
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
  commonCityFurniture(raw,ctx)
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

// 各行当在工作面一角立起实物样架。装配点取自当前可见楼板上的实体占地，避开门和走道。
const samples={
  axis_cathedral:'spindle',glassworks_great:'ampoules',seal_mint:'sealPress',seven_hall:'agenda',
  guild_academy:'escapement',prosthetic_atelier:'hingeHand',gun_foundry:'twinBarrel',lamp_works:'hazardLamp',
  proving_range:'target',slagpit_arena:'gloves',smoke_tavern:'brewer',darkroom_lets:'blackLens',
  ash_blackmarket:'mainspring',bigpot_canteen:'soupVat',doll_underground:'kneeJoint',doll_lab:'resistors',
  lava_baths:'bathPump',notary_ember:'stampingSet',furnace_press:'writ',freight_post:'cargoSeal',
  rail_station:'railSignal',ember_inn:'punchClock',ore_office:'samplingDrill',whiteday_chapel:'motherIcon',
  gear_drafting_hall:'blueprint',brass_canteen:'brewer',slag_assay_lab:'foundryScale',quartz_sand_depot:'glassSand',
  bellows_tavern:'anvil',cinder_ironmonger:'tongs',rail_dispatch_box:'railMap',spring_repair_shop:'caliper',
  quiet_tea_cellar:'mugs',powder_chandler:'shotTray',gunsmith_clinic:'surgeonKit',mineral_soap_shop:'bathSalts',
  steam_rest_inn:'bathSalts',ash_survey_post:'samplingDrill',basalt_lamp_stall:'beacon',lava_gate_customs:'cargoSeal',
  ember_armory_booth:'revolver',gate_coal_canteen:'soupVat',slag_shack:'ashBroom',worker_row:'forgeMask',
  artisan_loft:'mainspring',basalt_mansion:'flywheel'
}
// 厚铁面板压住台脚，铆钉头朝操作侧，顶边留一条磨亮的铜唇。
function rivetPanel(k,w,d){
  const z=d*.49
  k.box('cast',0,.19,z,w,.35,.047)
  k.box('axle',0,.36,z,w+.02,.042,.082)
  const n=Math.max(2,Math.ceil(w/.43))
  for(let i=0;i<=n;i++){
    const x=w*(i/n-.5)*.93
    k.ball('cog',x,.255,z+.028,.043,.043,.024)
    if(i===0||i===n)k.ball('axle',x,.094,z+.028,.047,.047,.024)
  }
}

// 售票窗口连着折边站钟，两侧是到发线指示牌。低站台只留灯号，不跨过净空。
function stationClock(k,w,d){
  const z=d*.36
  for(const s of sides){
    const x=s*w*.426
    k.cylinder('cast',x,1.14,z,.06,.09,2.28,8)
    for(const h of [.26,1.05,2.03])k.cylinder('axle',x,h,z,.1,.1,.067,8)
    k.box('patina',x*.7,2.36,z,w*.32,.31,.19)
    for(let i=0;i<3;i++)k.box(i===1?'bone':'cog',x*.7+(i-1)*.14,2.36,z+.11,.07,.16,.023)
  }
  k.box('roof',0,2.18,z,w,.13,.4)
  k.rod('cast',[0,2.44,z-.14],[0,2.44,z+.14],.45)
  k.rod('bone',[0,2.44,z+.14],[0,2.44,z+.18],.365)
  k.ring('cog',0,2.44,z+.18,.386,.039)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    k.box('cast',Math.sin(a)*.302,2.44+Math.cos(a)*.302,z+.19,.026,.064,.018,0,0,-a)
  }
  for(const [x,y] of [[-.16,.076],[.13,.22]])k.rod('cast',[0,2.44,z+.21],[x,2.44+y,z+.21],.023)
  k.ball('axle',0,2.44,z+.23,.057,.057,.03)
}

function boilerFront(k,w,d,inn){
  const z=d*.48,x=w*.26
  k.box('flue',x,.58,z,w*.35,.45,.09)
  k.box('magma',x,.57,z+.055,w*.29,.24,.024)
  for(let i=-2;i<=2;i++)k.box('cast',x+w*.057*i,.57,z+.086,.036,.29,.053)
  for(const s of sides){
    const u=s*w*.428
    k.cylinder(inn?'pipe':'cast',u,1.02,z-.14,.076,.076,2.04,8)
    for(const y of [.35,1.33,1.95])k.cylinder('axle',u,y,z-.14,.12,.12,.072,8)
  }
  k.rod('pipe',[-w*.428,2,z-.14],[w*.428,2,z-.14],.082)
  if(inn){
    k.rod('cast',[0,2,z-.16],[0,2,z+.02],.252)
    k.rod('bone',[0,2,z+.02],[0,2,z+.06],.196)
    k.rod('oxide',[0,2,z+.08],[.103,2.118,z+.08],.019)
    for(const s of sides)k.box('patina',s*w*.23,1.84,z-.14,w*.21,.33,.043)
  }
}

// 轮班餐桌配两侧长凳；修配台只在操作侧放一张转凳。窄小槽位按两轴收在原占地内。
function shiftTable(k,w,d,meal){
  const long=w>3,scale=Math.min(1,w/2.65,d/2.3)
  k.box(meal?'resin':'plate',0,.82,0,w*.91,.12,d*.45)
  for(const s of sides){
    const x=w*.36*s
    k.box('cast',x,.38,0,.11,.76,d*.32)
    k.box('axle',x,.06,0,.17,.12,d*.41)
    k.rod('cast',[x,.24,0],[x*.56,.77,0],.046)
    if(!meal)continue
    k.box(long?'resin':'wine',0,.43,s*d*.37,w*.84,.12,d*.19)
    for(const t of sides)k.box('cast',t*w*.33,.2,s*d*.37,.13,.4,d*.14)
    for(const t of long?[-.32,-.13,.14,.32]:[-.27,.27]){
      const u=w*t,z=s*d*.144
      k.cylinder('axle',u,.94,z,.133*scale,.083*scale,.12,8)
      k.cylinder('bone',u,1.006,z,.105*scale,.113*scale,.023,8)
      k.rod('cast',[u+.11*scale,.9,z-.089*scale],[u+.18*scale,.9,z+.07*scale],.014)
    }
  }
  if(meal)put(k,long?'soupVat':'brewer',0,.88,0,.36*scale)
  else{
    const r=Math.min(.33,d*.12)
    k.cylinder('cast',0,.21,d*.36,r*.46,r,.42,8)
    k.cylinder('wine',0,.47,d*.36,r,r,.11,10)
    put(k,'blueprint',-w*.19,.88,0,.57*scale)
    put(k,'flywheel',w*.23,.88,0,.7*scale)
    put(k,'caliper',w*.18,.88,d*.167,.41*scale)
  }
}

// 跨层统一计数，按原始家具编号装配。保留主设备、交互格和玩家放下的家具。
function localFittings(name,clusters){
  const replacements=new Map()
  let music=false,tea=false,bench=false,meal=false
  for(const c of clusters){
    if(c.feature)continue
    if(/\.organ$|\.piano(?:\.|$)/.test(c.asset)){
      if(!music&&sacred.test(name)){music=true;continue}
      replacements.set(c.id,geothermal.test(name)?'changingChest':foundry.test(name)?'moldRack':'escapement')
    }else if(/\.lowTable$/.test(c.asset)||c.decor?.some(id=>id.endsWith('.teaSet'))){
      if(!tea&&name==='quiet_tea_cellar'){tea=true;continue}
      replacements.set(c.id,transit.test(name)?'railMap':glass.test(name)?'gaugePins':
        name==='artisan_loft'?'repair':name==='ember_inn'||/canteen|tavern/.test(name)?'meal':
        geothermal.test(name)?'changingChest':foundry.test(name)?'ingots':'writ')
    }else if(!bench&&name==='artisan_loft'&&/repairBench/.test(c.asset)){
      replacements.set(c.id,'repair')
      bench=true
    }else if(!meal&&name==='ember_inn'&&/long8/.test(c.asset)){
      replacements.set(c.id,'meal')
      meal=true
    }
  }
  return replacements
}

function furnishSlot(k,w,d,item){
  if(item==='meal'||item==='repair'){
    shiftTable(k,w,d,item==='meal')
    return
  }
  const cabinet=['changingChest','escapement','moldRack'].includes(item)
  if(!cabinet)k.at(0,0,0,bench,0,[w*.399,1,d*.73])
  put(k,item,0,cabinet?0:.9,0,Math.min(1.16,w*.39,d*.68))
}

// 站厅里，货运磅、沙盘和寄存台沿原操作面展开。矮台上的黄铜边和行李签
// 给逆光一侧留出可辨轮廓，近门处不再垒两层货箱。
function stationCargo(k,w,d,scale,map){
  const height=scale?.24:map?.78:.36
  k.box('cast',0,height/2,0,w*.94,height,d*.87)
  k.box('bone',0,height,0,w,.077,d)
  for(const s of sides)k.box('cog',0,height-.083,s*d*.437,w*.96,.046,.04)
  if(!scale)for(const s of sides){
    // 两面有独立的票据屉，黄铜把手压在瓷面上，保留铸铁侧脚。
    const count=Math.max(2,Math.round(w/.82))
    for(let i=0;i<count;i++){
      const x=w*.9*((i+.5)/count-.5)
      k.box('bone',x,height*.456,s*d*.446,w*.86/count,height*.62,.047)
      k.box('axle',x,height*.565,s*(d*.446+.034),.184,.052,.042)
    }
  }
  if(map){
    for(let i=0;i<15;i++)k.box('resin',w*(i-7)/16,height+.054,0,.073,.035,d*.63)
    for(const s of sides)k.box('axle',0,height+.087,s*d*.211,w*.95,.048,.037)
    for(let i=0;i<3;i++){
      const x=w*(i-1)*.273
      k.box('oxide',x,height+.207,0,w*.206,.19,d*.48)
      k.box(i?'clinker':'cast',x,height+.379,0,w*.171,.162,d*.42)
      for(const s of sides)k.rod('cog',[x+s*w*.061,height+.153,-d*.27],[x+s*w*.061,height+.153,d*.27],.068)
    }
    k.cylinder('cast',-w*.315,height+.508,0,.063,.042,.147,9)
  }else if(scale){
    k.box('plate',0,height+.052,d*.161,w*.57,.09,d*.55)
    k.box('patina',0,.815,-d*.276,.118,1.15,.107)
    const face=-d*.276+.079
    k.rod('cog',[0,1.36,face-.158],[0,1.36,face],.326)
    k.rod('bone',[0,1.36,face],[0,1.36,face+.019],.27)
    k.rod('oxide',[0,1.36,face+.034],[.11,1.51,face+.034],.021)
  }else{
    for(const i of [-1,0,1]){
      const x=i*w*.312,h=i===0?.63:i>0?.43:.34
      k.box(i<0?'patina':i?'kiln':'clinker',x,height+.039+h/2,0,w*.281,h,d*.8)
      for(const s of sides)k.box('axle',x+s*w*.082,height+.038+h/2,0,.049,h+.028,d*.84)
      k.box('bone',x+.02,height+h*.71,d*.417,.176,.101,.028,0,0,-.14)
      k.box('cog',x,height+h+.071,0,.146,.079,.06)
    }
  }
}

// 四面墙外的检修盖与碎裂石沿。仅在实体街沿铺设，避开入口、临水栈道。
function inspectionHatches(k,ctx,active){
  const {room}=ctx,plan=room.planV4,[w,d]=plan.size
  if(/quay|river|canal|dock|boat|harbor|water|ferry/.test(plan.owner+'/'+plan.archetype))return
  const bottom=Math.min(...room.surfaces.filter(s=>roomVisible(ctx,s.floor)).map(s=>s.y))
  const seed=Array.from(plan.owner).reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,0)
  for(const [i,[side,len,x,z,yaw]] of [['N',w,0,-d/2,0],['S',w,0,d/2,Math.PI],
    ['E',d,w/2,0,-Math.PI/2],['W',d,-w/2,0,Math.PI/2]].entries()){
    const door=plan.door.wall===side&&active.y>-2.35?(i%2?-1:1)*(i<2?room.door.x:room.door.z):Infinity
    k.at(x,bottom-.56,z,()=>{
      const count=Math.floor(len/3.4)
      for(let j=0;j<count;j++){
        const u=len*((j+.5)/count-.5),code=(seed+7*i+5*j)%11
        if(Math.abs(u-door)<2.1)continue
        if(code<5){
          k.box('plate',u,.088,-.64,1.58,.026,.91)
          for(const s of sides)k.box('cast',u+s*.65,.107,-.64,.071,.013,.84)
          for(let t=-2;t<=2;t++)k.box('flue',u+t*.18,.104,-.64,.076,.009,.49)
        }else if(code<9){
          k.rod('flue',[u-.39,.079,-.22],[u,.079,-.58],.017)
          k.rod('flue',[u,.079,-.58],[u-.13,.079,-1.12],.019)
          k.rod('flue',[u,.079,-.58],[u+.27,.079,-.71],.012)
        }
      }
    },yaw)
  }
}

function furnishedRoom(raw,k,ctx,name){
  const {planV4:plan,surfaces}=ctx.room,finish=finishes(name)
  const works=foundry.test(name)||transit.test(name),ember=/ember_inn|bellows_tavern|bigpot|coal_canteen/.test(name)
  if(works||sacred.test(name)){
    finish.trim=works?'kalmorRoofIron':'bronze'
    finish.wall=sacred.test(name)?'kalmorBasaltCol':'kilnTile'
    finish.remap.iron='castIron'
    finish.floor='kalmorFloorPlate'
    finish.upper='castIron'
  }
  if(geothermal.test(name))finish.remap.tile='glazedTile'
  // 车间门楣用带铁网的长罩灯，炉口上方的耐火罩反光照亮工位。
  if(works&&!dark.test(name))finish.entryShade='hood'
  if(name==='axis_cathedral'||name==='steam_rest_inn')finish.entryShade='cage'
  if(name==='ember_inn'||name==='artisan_loft')finish.entryShade='hood'
  const station=name==='rail_station'
  const unheated=new Set()
  const hotCluster=c=>!unheated.has(c)&&/anvilForge|cauldronLine|bakeOven|hearthHood|glassBench/.test(c.asset)
  const ticket=c=>station&&c.workface&&/ticketWindow/.test(c.asset)
  // 候车人转向检票口时钟架可整件隐去，票夹、打孔器和台沿仍留在原位。
  if(station)finish.lowFixture=(kit,c,w,d)=>{
    if(!ticket(c))return
    kit.box('darkWood',0,.294,0,w*.939,.588,d*.743)
    for(const side of sides){
      kit.box('bronze',0,.162,side*d*.374,w*.933,.044,.034)
      for(let i=-3;i<=3;i++)kit.box('brass',i*w*.136,.418,side*d*.377,.042,.353,.04)
    }
    kit.box('cedarWood',0,.632,0,w,.092,d*.897)
    kit.box('felt',-.141*w,.695,0,.53*w,.034,d*.568,0,0,0,0x275453)
    for(let i=-2;i<=2;i++){
      kit.box('paper',-.124*w+i*.209,.729,i*.044,.176,.033,.313,0,i*.067)
      kit.box('lacquerRed',-.124*w+i*.209,.752,i*.044+.067,.119,.013,.045,0,i*.067)
    }
    kit.box('castIron',.256*w,.717,0,.531,.078,.372)
    kit.rod('brass',[.321*w,.762,0],[.205*w,.877,0],.044)
  }
  const signal=station&&plan.clusters.find(c=>c.at.y<0&&/jobBoard|crateStack/.test(c.asset))
  const fittings=localFittings(name,plan.clusters)
  // 细件随家具一起装入所属楼板的剖切组，沿用装配器的接触阴影。
  if(name==='ember_inn'||name==='steam_rest_inn'){
    finish.clearWall=name==='ember_inn'?'W':'N'
    if(name==='steam_rest_inn')finish.bays={N:'.n.',W:'.o.',S:'t..',E:'..o'}
    finish.frostColor=0xc08767
  }
  // 阁楼的两排高柜原先会同时挡住车床，转向又会整片消失。
  // 中间改作摊图、分件的矮案，车床床身和排屑盘留在原工位。
  const drawing=c=>name==='artisan_loft'&&!c.at.y&&c.workface&&c.asset.endsWith('.shelfRow')
  const turning=c=>name==='artisan_loft'&&!c.at.y&&!c.workface&&c.asset.endsWith('.lathe')
  if(name==='artisan_loft')finish.lowFixture=(kit,c,w,d)=>{
    if(drawing(c))kit.withTransform({z:-d*.095,scale:[1,.695,.79]},()=>{
      for(const sign of sides){
        kit.box('castIron',sign*w*.404,.351,0,.124,.702,d*.86)
        kit.box('bronze',sign*w*.404,.118,0,.183,.118,d*.93)
      }
      kit.box('wood',0,.745,0,w,.108,d)
      kit.box('linen',-.13*w,.812,0,w*.56,.018,d*.91,0,0,0,0x5f9fc1)
      for(const r of [.115,.281])kit.ring('linen',-.185*w,.83,0,r,.012,Math.PI/2)
      kit.box('brass',0,.851,.04,w*.44,.024,.043,0,.43)
      for(const x of [.207,.353])kit.ring('bronze',x*w,.841,.063,.137,.04,Math.PI/2)
    })
    if(turning(c)){
      kit.box('rivetSteel',0,.021,0,w,.042,d)
      for(const sign of sides){
        kit.box('castIron',sign*w*.331,.314,0,.28,.58,d*.55)
        kit.box('bronze',0,.646,sign*d*.215,w*.91,.115,.087)
      }
      kit.box('darkWood',0,.567,0,w*.932,.1,d*.618)
      for(let i=-4;i<=4;i++)kit.box('castIron',i*w*.092,.057,d*.397,w*.061,.019,d*.155)
    }
    if(!c.at.y&&c.asset.endsWith('.repairBench')){
      for(const x of sides){
        kit.box('castIron',x*w*.358,.38,0,.068,.76,d*.91)
        kit.box('bronze',x*w*.358,.76,0,.08,.066,d*.94)
      }
      for(const x of sides){
        kit.box('ropeHemp',x*w*.25,.368,0,.05,.699,d*.828)
        kit.box('linen',x*w*.25,.731,.025,.198,.027,.292)
      }
      for(let i=0;i<5;i++){
        const length=w*(.78+.04*(i%4))
        for(const j of [-1,0,1])kit.box((i+j)%2?'wood':'cedarWood',.02*j,.094+i*.134,j*d*.275,length,.126,d*.25)
      }
    }
  }
  finish.feature=(kit,c,w,d)=>{
    if(drawing(c)){
      taskLamp(kit,ctx,c,-w*.432,-d*.31,1.37,0xffdc98,1.72)
      return true
    }
    if(turning(c)){
      for(const sign of sides){
        kit.box('castIron',sign*w*.341,.902,0,.33,.431,d*.49)
        kit.rod('brass',[sign*w*.23,1.04,0],[sign*w*.341,1.04,0],.152)
      }
      kit.rod('wood',[-w*.23,1.04,0],[w*.23,1.04,0],.11)
      for(let i=-2;i<=2;i++)kit.ring('bronze',i*.127,1.04,0,.115,.024,0,Math.PI/2)
      gear(studio(kit,ctx),w*.337,.95,d*.28,.273,12)
      return true
    }
    if(name==='artisan_loft'&&!c.at.y&&c.asset.endsWith('.repairBench')){
      // 锯板靠在料架背面，连同夹具及工作灯一起让视。
      taskLamp(kit,ctx,c,w*.443,-d*.341,1.57,0xffd29c,1.12)
      for(let j=-1;j<=1;j++){
        const h=1.16+j*.21
        kit.box(j?'wood':'cedarWood',j*w*.222,h/2,-d*.447,w*.204,h,.064)
        kit.box('bronze',j*w*.222,.91,-d*.394,w*.208,.054,.042)
      }
      return true
    }
    const local=studio(kit,ctx)
    if(name==='glassworks_great'&&!c.at.y&&!c.workface&&c.asset.endsWith('.shelfRow')){
      // 退火车间沿现有架位分存彩色片材和吹制灯罩，两面敞开，可透过架子看到炉口。
      const panes=Math.sin(c.yaw)<-.5
      const height=panes?1.52:1.85
      for(const s of sides)for(const t of sides)
        local.box('cast',s*w*.45,height*.5,t*d*.39,.067,height,.078)
      for(const y of [.15,height])local.box('pipe',0,y,0,w,.098,d)
      if(panes){
        for(let j=-3;j<=3;j++){
          const h=.8+.36*Math.cos(j*.59)
          local.box(['opal','mist','patina'][(j+3)%3],j*w*.105,.197+h*.5,0,.088,h,d*.87,0,0,-.18)
          local.box('axle',j*w*.105-.094,.23,0,.04,.157,d*.94)
        }
      }else{
        local.box('cast',0,1,0,w,.061,d)
        const r=Math.min(.212,d*.38,w*.094)
        for(let j=-1;j<=1;j++)for(const y of [.203,1.036]){
          const x=j*w*.269
          local.cylinder('cog',x,y+.03,0,r*.8,r,.06,8)
          local.ball(j===0?'opal':'mist',x,y+.056+r*1.26,0,r,r*1.26,r)
          local.cylinder('pipe',x,y+.056+r*2.57,0,r*.46,r*.43,.124,7)
        }
      }
      return true
    }
    if(name==='ember_inn'&&!c.at.y){
      if(c.asset.endsWith('.anvilForge')||c.workface&&c.asset.endsWith('.cauldronLine')){
        unheated.add(c)
        stationCargo(local,w,d,false,false)
        return true
      }
      if(c.asset.endsWith('.cauldronLine')&&w<2){
        unheated.add(c)
        shiftTable(local,w,d,true)
        return true
      }
    }
    if(station&&!c.at.y&&(c.asset.endsWith('.crateStack')||c.workface&&c.asset.endsWith('.pewRow'))){
      stationCargo(local,w,d,c.asset.endsWith('.pewRow'),!!c.workface)
      return true
    }
    if(name==='axis_cathedral'&&!c.at.y){
      if(c.asset.includes('.ringColumn.')){
        // 主轴立在中道尽端，沿原环形台脚落地，齿面朝向门厅。
        local.at(0,0,0,spindle,0,[w*.432,Math.min(1.48,w*.41),d*.79])
        return true
      }
      if(c.workface&&/\.(altar|lectern)$/.test(c.asset)){
        const icon=c.asset.endsWith('.altar')
        local.box('cast',0,.32,0,w*.95,.64,d*.79)
        local.box('cog',0,.66,0,w,.08,d*.94)
        put(local,icon?'motherIcon':'flywheel',0,.7,0,Math.min(.75,w*.37,d*.76))
        return true
      }
    }
    if(fittings.has(c.id)){
      furnishSlot(local,w,d,fittings.get(c.id))
      return true
    }
    if(!k.lod)return ticket(c)
    if(c.workface&&(works||ember)&&!/pewRow|bedSide|diningCluster/.test(c.asset))rivetPanel(local,w*.89,d)
    if(ticket(c)){
      stationClock(local,w*.93,d)
      return true
    }
    if(c===signal)put(local,'railSignal',-w*.35,.03,d*.34,.83)
    if(hotCluster(c)&&w>1.35&&d>.52&&(c.workface||c===plan.clusters.find(hotCluster)))boilerFront(local,w,d,ember)
  }
  const active=surfaces.find(s=>s.floor===ctx.floor)??surfaces.find(s=>s.y===ctx.at?.y)??surfaces[0]
  // 高层的隐显和剖切由主装配器控制，细件在玩家上楼时才显出。
  const visible=plan.slabs.filter(s=>roomVisible(ctx,s.floor)&&(s.y<2.35||s.y<=active.y))
  const spaces=plan.clusters.filter(c=>visible.some(s=>s.y===c.at.y))
  const service=spaces.filter(c=>c.workface)
  const primary=service.find(c=>c.at.y===active.y)??service[0]??spaces[0]
  // 高架和样品与对应工作台同组，沿用家具的局部朝向、缩放和楼层判定。
  finish.clusterDetail=(kit,cluster,w,d)=>{
    const {asset,at}=cluster
    if(!at.y&&name==='axis_cathedral'&&cluster.workface&&/\.(altar|lectern)$/.test(asset))
      taskLamp(kit,ctx,cluster,-w*.387,-.124,1.67,0xffce80,1.81)
    if(!at.y&&name==='ember_inn'&&cluster.workface&&asset.endsWith('.cauldronLine'))
      taskLamp(kit,ctx,cluster,w*.421,d*.156,1.83,0xffb65f,2.08)
    if(!at.y&&name==='steam_rest_inn'&&asset.endsWith('.reception'))
      taskLamp(kit,ctx,cluster,w*.38,-d*.19,1.88,0xffdd98,2.17)
    if(!at.y&&name==='glassworks_great'&&asset.endsWith('.shelfRow')&&at.x===6)
      taskLamp(kit,ctx,cluster,w*.39,-d*.11,2.33,0xffb873,1.56)
    if(!at.y&&name==='ember_inn'&&asset.endsWith('.long8')&&w>3)
      taskLamp(kit,ctx,cluster,-w*.39,-d*.22,1.78,0xffd18d,1.6)
    if(name==='steam_rest_inn'&&at.y<0&&asset.endsWith('.sinkPump')&&cluster.workface)
      taskLamp(kit,ctx,cluster,-w*.386,-d*.32,1.58,0xffbe7b,1.28)
    if(name==='steam_rest_inn'&&at.y<0&&asset.endsWith('.tubBath'))
      taskLamp(kit,ctx,cluster,w*.38,-d*.29,1.67,0xffdfab,1.48)
    if(name==='axis_cathedral'&&!at.y&&asset.includes('.ringColumn.')){
      for(const s of sides)taskLamp(kit,ctx,cluster,s*w*.391,0,1.74,0xffbc63,1.15)
    }
    if(!k.lod||!service.includes(cluster))return
    const local=studio(kit,ctx)
    if(ticket(cluster)||cluster===signal||hotCluster(cluster)||fittings.has(cluster.id))return
    const span=Math.min(1.18,w*.79)
    local.box('plate',0,.012,d*.46,span,.021,.096)
    for(const s of sides)local.box('cog',s*span*.46,.024,d*.46,.067,.017,.087)
    if(cluster!==primary||station||cluster.kind==='sleep')return
    // 样架收在原家具轮廓内，保留工作面朝向与交互净宽。
    const u=-w*.24,v=d*.34,size=Math.min(.34,w*.178,d*.287)
    for(const s of sides)local.rod('pipe',[u+s*size,.03,v],[u+s*size,1.4,v],.035)
    local.box('axle',u,1.4,v,size*2.35,.07,size*1.3)
    if(samples[name]==='spindle')local.at(u,1.435,v,spindle,0,size)
    else put(local,samples[name],u,1.435,v,size)
    if(works||sacred.test(name))gear(local,u,1.22,v+.055,size*.51,9)
  }
  if(name==='artisan_loft')finish.slabDetail=(kit,s)=>{
    if(s.y)return
    // 铜线放样区，贴地刻度在图案和车床之间延续。
    kit.box('felt',2,.013,-.45,4.82,.026,3.41,0,0,0,0x27565f)
    for(const side of sides){
      kit.box('brass',2+side*2.274,.034,-.45,.044,.015,3.16)
      kit.box('brass',2,.034,-.45+side*1.56,4.54,.015,.044)
    }
    for(let i=-9;i<=9;i++)kit.box('linen',2+i*.22,.033,.961,.023,.012,i%3?.086:.204)
    for(const r of [.37,.862])kit.ring('brass',3.06,.044,-.98,r,.015,Math.PI/2)
  }
  if(name==='axis_cathedral')finish.slabDetail=(kit,s)=>{
    if(s.y)return
    for(const sign of sides){
      for(const x of [.565,.72])kit.box(x<.6?'linen':'copperPipe',sign*x,.022,8.2,.087,.026,8.38,0,0,0,0xe5ad69)
      for(const z of [4.66,7.14,9.62,12.1])
        kit.box('gold',sign*.64,.041,z,.243,.015,.243,0,.785)
    }
  }
  assembleCityRoom(raw,ctx,finish)
  commonCityFurniture(raw,ctx)
  if(k.lod)inspectionHatches(k,ctx,active)
  if(!primary)return true
  const warm=spaces.find(hotCluster)
  // 火炉由家具自带的灯位供光，避免柜台、蒸汽和炉口重复打光。
  if(warm&&/cauldronLine/.test(warm.asset))steam(k,ctx,'kettle',warm.at.x,warm.at.y+1.12,warm.at.z,.46)
  const water=spaces.find(c=>c.kind==='bath')
  if(water&&geothermal.test(name))steam(k,ctx,'bath',water.at.x,water.at.y+.35,water.at.z,.87)
  const shade=glass.test(name)||geothermal.test(name)?0x92e6d9:dark.test(name)?0xe59176:sacred.test(name)?0xffde98:0xffb967
  const lightAt=(id,at,color,drop)=>{
    const slab=visible.find(s=>s.y===at.y&&s.kind!=='landing')
    if(!slab||['dark','pitch'].includes(ctx.lit??ctx.room.lit))return
    emitLight(ctx,{id,kind:'fill',position:[at.x,at.y+drop,at.z],color,distance:5.2,
      drop,slab:slab.id,floor:slab.floor})
  }
  if(!hotCluster(primary)&&primary!==signal)lightAt('counter',primary.at,shade,2.35)
  if(works&&finish.entryShade&&warm&&warm.at.y===active.y&&ctx.lightsOn!==false&&
    ![ctx.lit,ctx.light].some(v=>v==='dark'||v==='pitch')){
    const {x,y,z}=warm.at,drop=2.45
    emitLight(ctx,{id:'forge-reflector',kind:'room',position:[x+.86*Math.sin(warm.yaw),y+drop,z+.86*Math.cos(warm.yaw)],
      color:0xffa45e,intensity:.92,distance:5.6,shadow:false,slab:active.slabId,floor:active.floor,drop})
  }
  if(signal)lightAt('platform',signal.at,0xa3daec,2.12)
  if(station&&visible.some(s=>s.y===0)){
    // 入口横向装卸带接货台和磅秤，两道铜条界定推车可行的范围。
    const {x,z}=plan.door.inside
    const length=Math.min(z+.94,plan.size[1]/2-.07)-(z-.58)
    const mid=z-.58+length/2
    for(let i=0;i<16;i++){
      const u=x+i-7.5
      k.box(i%3?'kiln':'bone',u,.007,mid,.984,.014,length)
      for(const s of sides)k.box('cog',u,.018,mid+s*(length/2-.103),.984,.014,.062)
    }
  }
  return true
}
