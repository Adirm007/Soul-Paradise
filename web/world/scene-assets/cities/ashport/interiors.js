import {assembleCityRoom,commonCityFurniture} from '../../building.js'
import {studio,sides,tau,slug} from './materials.js'
import {props} from './props.js'

// 从 atlas → owner → cityInterior 实册抄录的挂点预览。无场景的图鉴只展示各工作面。
// 每行依次为标签、陈设、分室编号、预览底心和朝向。游戏内仅按分室取陈设，
// 实际坐标、操作面、承重面、净空与地契槽全部由 ctx.room 提供。
const directions={E:[1,0],W:[-1,0],S:[0,1],N:[0,-1]}
function address(palette,doorZ,shell,entries) {
  const zones=entries.map(([label,item,n,x,y,z,side])=>{
    const [dx,dz]=directions[side]
    return {roomId:'room.'+n,label,item,at:[x,y,z],front:[x+dx,y,z+dz]}
  })
  return {palette,doorZ,door:[0,0,doorZ],zones,...(shell?{shell}:{})}
}
export const rooms={
  'great_lighthouse': address('beacon',14,null,[
    ['值守日志','ledger',0,3,0,4,'N'], ['透镜转台','lens',1,-12,0,0,'E'],
    ['远望台','scope',5,5,3,-13,'S'], ['铁骨门厅','bell',2,-3,0,6,'S'],
    ['绞盘间','capstan',3,6,0,6,'S'], ['储油间','oiler',4,2,0,-13,'S'],
    ['信旗阁','buoyRack',6,-11,3,-9,'E']
  ]),
  'lighthouse_furnace': address('forge',11,null,[
    ['封盏计量表','gauge',0,-3,0,2,'S'], ['白炉闸轮','valve',1,-14,0,-6,'E'],
    ['失踪者的油账','ledger',5,6,3,-10,'S'], ['原料库','cask',2,-14,0,5,'E'],
    ['门厅','furnace',3,-3,0,6,'S'], ['制图室','chart',4,7,0,6,'S'],
    ['阁间','oiler',6,-8,3,-10,'S']
  ]),
  'bridge_canteen': address('galley',14,null,[
    ['盛粥台','chowder',0,-3,0,2,'S'], ['早饭桌','kettle',1,-12,0,0,'E'],
    ['晒被石栏','quilt',4,5,3,-13,'S'], ['雅座','refectory',2,-6,0,-10,'E'],
    ['备餐间','hearth',3,6,0,-13,'S'], ['阁间','lamp',5,-11,3,-9,'E']
  ]),
  'customs_tower': address('customs',13,null,[
    ['登记簿','ledger',0,-3,0,2,'S'], ['货税盘','scale',1,10,0,-3,'E'],
    ['海商席','customsPress',5,-6,3,-12,'S'], ['系缆间','bollard',2,-12,0,6,'S'],
    ['门厅','reception',3,3,0,6,'S'], ['理货间','cargo',4,-3,0,-12,'S'],
    ['阁间','chart',6,7,3,-12,'S']
  ]),
  'chart_vault': address('chart',13,null,[
    ['航线针盘','compass',0,-3,0,2,'S'], ['海图匣','seachest',1,-7,0,-12,'S'],
    ['铁库总账','ledger',5,5,3,-12,'S'], ['借阅处','archive',2,6,0,-12,'S'],
    ['门厅','bell',3,-5,0,6,'S'], ['装订室','tubes',4,6,0,6,'S'],
    ['阁间','relic',6,-7,3,-12,'S']
  ]),
  'merchant_council': address('customs',10,'shellOffice',[
    ['接待厅','helm',0,-3,0,2,'S'], ['办事间','ledger',1,-2,0,-9,'S'],
    ['楼上正厅','refectory',3,-5,3,-9,'S'], ['门厅','reception',2,-3,0,6,'S'],
    ['阁间','chart',4,7,3,-9,'S']
  ]),
  'drydock_one': address('dock',10,'shellWarehouse',[
    ['水运厅','modelBoat',0,-3,0,9,'N'], ['调度间','chart',1,6,0,-3,'E'],
    ['楼上正厅','ledger',4,-4,3,-9,'S'], ['系缆间','capstan',2,-6,0,-9,'S'],
    ['船具库','anchor',3,2,0,-9,'S'], ['阁间','coil',5,6,3,-9,'S']
  ]),
  'gear_shipworks': address('forge',10,'shellWorkshop',[
    ['工场','gauge',0,-3,0,2,'S'], ['装配间','valve',1,-11,0,-5,'E'],
    ['楼上正厅','helm',5,4,3,-9,'S'], ['原料库','cargo',2,-11,0,5,'E'],
    ['门厅','reception',3,-3,0,6,'S'], ['制图室','chart',4,8,0,9,'N'],
    ['阁间','furnace',6,-7,3,-9,'S']
  ]),
  'fish_hall': address('market',12,'shellShop',[
    ['前店','silverCatch',0,-3,0,2,'S'], ['后坊','rockCrab',1,7,0,-3,'E'],
    ['楼上正厅','scale',4,-5,3,-11,'S'], ['账房','ledger',2,-6,0,-11,'S'],
    ['料库','salt',3,1,0,-9,'E'], ['阁间','cask',5,6,3,-11,'S']
  ]),
  'anchor_tavern': address('rum',11,null,[
    ['招募板','odds',0,-3,0,2,'S'], ['海员酒桌','rum',1,-13,0,0,'E'],
    ['吊床','hammock',4,5,3,-10,'S'], ['雅座','refectory',2,-4,0,-10,'S'],
    ['备餐间','hearth',3,7,0,-10,'S'], ['阁间','concertina',5,-8,3,-10,'S']
  ]),
  'voyage_exchange': address('customs',12,null,[
    ['航次板','odds',0,-3,0,2,'S'], ['押注柜','modelBoat',1,-10,0,-11,'S'],
    ['结算处','hourglass',4,-7,3,-11,'S'], ['私局','casinoTable.t2',2,0,0,-11,'S'],
    ['兑付间','dice',3,10,0,-11,'S'], ['阁间','ledger',5,8,3,-11,'S']
  ]),
  'bilge_dice': address('rum',7,'shellTavern',[
    ['牌厅','dice',0,-1,0,-2,'E'], ['筹码间','roulette.t2',1,-7,0,0,'E']
  ]),
  'notary_quay': address('customs',11,null,[
    ['签章台','customsPress',0,-3,0,2,'S'], ['双盘秤','counterweight',1,-8,0,-10,'S'],
    ['留档柜','ledger',6,-7,3,-10,'S'], ['会客室','refectory',2,8,0,-10,'S'],
    ['档案室','archive',3,-13,0,6,'S'], ['门厅','reception',4,-3,0,8,'E'],
    ['值班室','keys',5,7,0,6,'S'], ['阁间','tubes',7,8,3,-10,'S']
  ]),
  'quay_appraiser': address('chart',14,null,[
    ['残片柜','pearl',0,-3,0,2,'S'], ['放大镜','loupes',1,-8,0,-13,'S'],
    ['估价册','ledger',6,6,3,-13,'S'], ['会客室','refectory',2,8,0,-13,'S'],
    ['档案室','archive',3,-13,0,6,'S'], ['门厅','reception',4,-3,0,9,'E'],
    ['值班室','gauge',5,7,0,6,'S'], ['阁间','relic',7,-9,3,-13,'S']
  ]),
  'smugglers_cove': address('hold',12,'shellWarehouse',[
    ['工场','seachest',0,3,0,2,'S'], ['装配间','divingBell',1,-11,0,-6,'E'],
    ['楼上正厅','dice',6,-5,3,-11,'S'], ['原料库','cask',2,-11,0,6,'E'],
    ['检修间','tarJar',3,8,0,-5,'E'], ['制图室','chart',4,8,0,5,'E'],
    ['门厅','coil',5,-3,0,6,'S'], ['阁间','cargo',7,6,3,-11,'S']
  ]),
  'blind_tide_hold': address('hold',12,null,[
    ['死结绳','deadKnot',0,-3,0,2,'S'], ['壁龛','shrine',1,-8,0,-11,'S'],
    ['焦油窗','tarPane',5,6,3,-11,'S'], ['抄经间','archive',2,8,0,-11,'S'],
    ['门厅','bell',3,-6,0,6,'S'], ['告解室','carvedScreen',4,7,0,6,'S'],
    ['阁间','chain',6,-9,3,-11,'S']
  ]),
  'salvage_divers': address('dock',12,'shellGuild',[
    ['接待厅','divingBell',0,3,0,11,'N'], ['办事间','relic',1,-12,0,0,'E'],
    ['楼上正厅','ledger',4,5,3,-11,'S'], ['会客室','refectory',2,-4,0,-11,'S'],
    ['档案室','archive',3,6,0,-11,'S'], ['阁间','conch',5,-7,3,-11,'S']
  ]),
  'navigation_school': address('chart',13,null,[
    ['航海仪','compass',0,-3,0,2,'S'], ['海图桌','chart',1,-15,0,0,'E'],
    ['观星台','scope',4,6,3,-12,'S'], ['书库','archive',2,12,0,-3,'E'],
    ['研修室','sextant',3,0,0,-12,'S'], ['阁间','tubes',5,-9,3,-12,'S']
  ]),
  'tidewatch_inn': address('cabin',12,null,[
    ['寄包栏','seachest',0,-3,0,2,'S'], ['房匙架','keys',1,11,0,-3,'E'],
    ['临海床','bunk',4,-7,3,-11,'S'], ['船员餐厅','refectory',2,-8,0,-11,'S'],
    ['咸风茶座','kettle',3,5,0,-11,'S'], ['吊床客舱','hammock',5,8,3,-11,'S']
  ]),
  'tide_press': address('chart',7,'shellPress',[
    ['发行厅','ledger',0,5,0,1,'S'], ['排印间','customsPress',1,0,0,-6,'S']
  ]),
  'post_office': address('customs',5,'shellPost',[
    ['接待厅','tubes',0,-5,0,0,'E'], ['办事间','ledger',1,3,0,0,'E']
  ]),
  'parish_church': address('chapel',11,'shellShrine',[
    ['礼拜堂','altar',0,-3,0,2,'S'], ['祭器室','bell',1,-6,0,-10,'S'],
    ['楼上正厅','piano.t2',6,-4,3,-10,'S'], ['抄经间','archive',2,5,0,-10,'S'],
    ['静祷室','shrine',3,-8,0,10,'N'], ['门厅','reception',4,-3,0,8,'E'],
    ['圣器库','seachest',5,7,0,10,'N'], ['阁间','conch',7,6,3,-10,'S']
  ]),
  'watch_house': address('dock',5,'shellOffice',[
    ['接待厅','odds',0,3,0,-4,'S'], ['办事间','harpoon',1,-7,0,0,'E']
  ]),
  'harbor_arms': address('forge',6,'shellShop',[
    ['前店','harpoon',0,-7,0,0,'E'], ['后坊','gauge',1,3,0,0,'E']
  ]),
  'brine_bath': address('foam',12,'shellTavern',[
    ['汤堂','cedarBath',0,-3,0,2,'S'], ['更衣间','carvedScreen',1,-11,0,-6,'E'],
    ['楼上正厅','salt',6,4,3,-11,'S'], ['茶憩间','kettle',2,-11,0,6,'E'],
    ['蒸室','hearth',3,8,0,-5,'E'], ['浴衣间','quilt',4,8,0,5,'E'],
    ['门厅','washstand',5,-3,0,6,'S'], ['阁间','conch',7,-7,3,-11,'S']
  ]),
  'shanty_hall': address('rum',13,null,[
    ['点唱簿','ledger',0,-3,0,2,'S'], ['船歌舞台','drum',1,-15,0,-7,'E'],
    ['舷灯包厢','lamp',6,6,3,-12,'S'], ['包厢','rum',2,-15,0,6,'E'],
    ['道具间','concertina',3,12,0,-5,'E'], ['排演厅','piano.t2',4,12,0,5,'E'],
    ['化妆间','washstand',5,0,0,-12,'S'], ['阁间','conch',7,-9,3,-12,'S']
  ]),
  'east_bridge_toll': address('customs',6,'shellOffice',[
    ['接待厅','customsPress',0,-3,0,5,'N'], ['办事间','ledger',1,0,0,-5,'S']
  ]),
  'east_bridge_oil': address('forge',6,'shellShop',[
    ['前店','oiler',0,5,0,1,'S'], ['后坊','lamp',1,0,0,-5,'S']
  ]),
  'east_bridge_shelter': address('cabin',7,'shellTavern',[
    ['食厅','kettle',0,-7,0,0,'E'], ['后厨','hearth',1,3,0,0,'E']
  ]),
  'quayside_chandler': address('dock',7,'shellShop',[
    ['前店','coil',0,-3,0,6,'N'], ['后坊','buoyRack',1,0,0,-6,'S']
  ]),
  'lens_workshop': address('beacon',6,'shellWorkshop',[
    ['工场','lens',0,-1,0,-1,'E'], ['装配间','loupes',1,-6,0,0,'E']
  ]),
  'stair_tea_stall': address('market',7,'shellTavern',[
    ['食厅','chowder',0,-6,0,0,'E'], ['后厨','silverCatch',1,3,0,0,'E']
  ]),
  'rope_mender': address('dock',6,'shellWorkshop',[
    ['工场','coil',0,-6,0,0,'E'], ['装配间','net',1,3,0,-3,'E']
  ]),
  'rivet_smithy': address('forge',6,'shellWorkshop',[
    ['工场','valve',0,-7,0,0,'E'], ['装配间','hearth',1,7,0,0,'W']
  ]),
  'keel_canteen': address('galley',6,'shellTavern',[
    ['食厅','chowder',0,-5,0,0,'E'], ['后厨','hearth',1,5,0,0,'W']
  ]),
  'jetty_watch': address('beacon',5,'shellGuild',[
    ['接待厅','scope',0,-1,0,-1,'E'], ['办事间','bell',1,-6,0,0,'E']
  ]),
  'tide_shrine': address('hold',6,'shellShrine',[
    ['礼拜堂','shrine',0,6,0,0,'W'], ['祭器室','anchor',1,-6,0,0,'E']
  ]),
  'tar_apothecary': address('foam',6,'shellClinic',[
    ['接诊厅','tarJar',0,-6,0,0,'E'], ['诊疗间','apothecary',1,3,0,1,'E']
  ]),
  'seaman_hospice': address('foam',12,'shellClinic',[
    ['接诊厅','consultation',0,-3,0,2,'S'], ['诊疗间','hourglass',1,-12,0,-8,'E'],
    ['楼上正厅','wardBed',6,5,3,-11,'S'], ['病房','wardBed',2,-10,0,-2,'S'],
    ['药局','apothecary',3,-12,0,7,'E'], ['消毒间','washstand',4,-4,0,-11,'S'],
    ['静养室','daybed',5,6,0,-11,'S'], ['阁间','medicineCabinet',7,-7,3,-11,'S']
  ]),
  'bell_bookshop': address('chart',6,'shellShop',[
    ['阅览厅','chart',0,-3,0,5,'N'], ['校勘室','archive',1,0,0,-5,'S']
  ]),
  'driftwood_yard': address('dock',11,'shellWarehouse',[
    ['工场','cargo',0,-3,0,2,'S'], ['装配间','tarJar',1,-12,0,0,'E'],
    ['楼上正厅','ledger',4,5,3,-10,'S'], ['原料库','coil',2,-4,0,-10,'S'],
    ['检修间','gauge',3,6,0,-10,'S'], ['阁间','seachest',5,-7,3,-10,'S']
  ]),
  'beach_lamp_hut': address('cabin',7,'shellTavern',[
    ['食厅','lamp',0,-6,0,1,'S'], ['后厨','kettle',1,0,0,-6,'S']
  ]),
  'p.net_loft': address('market',11,null,[
    ['会客厅','net',0,-3,0,2,'S'], ['起居间','silverCatch',1,-11,0,0,'E'],
    ['卧房','hammock',4,4,3,-10,'S'], ['书斋','chart',2,-3,0,-10,'S'],
    ['膳间','chowder',3,6,0,-10,'S'], ['藏书间','buoyRack',5,-7,3,-10,'S']
  ]),
  'p.houseboat': address('cabin',11,null,[
    ['会客厅','helm',0,-3,0,2,'S'], ['起居间','refectory',1,-6,0,-10,'S'],
    ['卧房','bunk',6,4,3,-10,'S'], ['书斋','chart',2,6,0,-10,'S'],
    ['膳间','kettle',3,-8,0,10,'N'], ['门厅','seachest',4,-3,0,8,'E'],
    ['衣帽间','quilt',5,8,0,10,'N'], ['藏书间','archive',7,-7,3,-10,'S']
  ]),
  'p.cliff_cottage': address('beacon',10,null,[
    ['会客厅','scope',0,-3,0,2,'S'], ['起居间','conch',1,-11,0,-5,'E'],
    ['卧房','daybed',6,4,3,-9,'S'], ['书斋','ledger',2,-11,0,5,'E'],
    ['膳间','hearth',3,8,0,-4,'E'], ['客房','bunk',4,8,0,4,'E'],
    ['门厅','lamp',5,-3,0,6,'S'], ['藏书间','archive',7,-7,3,-9,'S']
  ]),
  'p.quay_rowhouse': address('dock',10,null,[
    ['会客厅','modelBoat',0,-3,0,2,'S'], ['起居间','rum',1,-5,0,-9,'S'],
    ['卧房','daybed',5,5,3,-9,'S'], ['书斋','chart',2,6,0,-9,'S'],
    ['门厅','keys',3,-5,0,6,'S'], ['客房','bunk',4,6,0,6,'S'],
    ['藏书间','archive',6,-7,3,-9,'S']
  ]),
  'p.merchant_villa': address('customs',14,null,[
    ['会客厅','pearl',0,-3,0,2,'S'], ['起居间','refectory',1,-7,0,-13,'S'],
    ['卧房','daybed',4,9,3,-13,'S'], ['书斋','ledger',2,2,0,-13,'S'],
    ['膳间','modelBoat',3,9,0,-13,'S'], ['藏书间','archive',5,-8,3,-13,'S']
  ])
}
export const plan=id=>rooms[id]

// 石库、船坞、船舱和教区使用不同木骨、地坪和铜包边。
const finishes={
  beacon:['timber','slate','weatheredStone','iron','brass',0x357890],
  chart:['timber','herringbone','plaster','darkWood','brass',0x295c89],
  customs:['stone','slate','weatheredStone','granite','copperPatina',0x34726d],
  dock:['timber','wood','weatheredStone','darkWood','iron',0x446377],
  forge:['timber','basalt','brick','iron','copper',0xa14534],
  market:['timber','wood','plaster','cedarWood','copperPatina',0x469387],
  galley:['timber','wood','brick','darkWood','copper',0xce723c],
  cabin:['timber','cedarWood','wood','darkWood','brass',0x496e8e],
  rum:['timber','wood','darkWood','cedarWood','brass',0xb14332],
  hold:['gothic','basalt','slate','darkWood','iron',0x385d55],
  chapel:['stone','stone','marble','granite','brass',0x524475],
  foam:['timber','tile','plaster','cedarWood','copperPatina',0x398884]
}

// 分别限制台高、器物缩放和偏心。鱼盘托脚、镜框、抄网等均在柜体边缘以内。
const displays={
  silverCatch:[.86,1],rockCrab:[.86,1],counterweight:[.84,1],hammock:[0,.94],
  loupes:[.78,.89],keys:[.58,1],bunk:[0,1],tarPane:[.19,1],anchor:[.25,.83],
  chain:[.12,.96],bollard:[.21,1],net:[.26,.76],buoy:[0,.93],coil:[.72,.8],
  deadKnot:[.75,1],bell:[.78,.89],lamp:[.72,1],lens:[.18,.88],oiler:[.74,.94],
  valve:[.21,1],gauge:[.67,.94],furnace:[0,[.89,.88,.51]],kettle:[.81,.91],
  chowder:[.81,1],quilt:[0,.94],salt:[.48,.71],ledger:[.91,.85,-.088],
  customsPress:[.76,.96],scale:[.84,.75],chart:[.85,[1,1,.85]],tubes:[.62,1],
  compass:[.89,.72],sextant:[.83,1],scope:[.07,.94],helm:[0,.9],
  modelBoat:[.71,[1,.89,.55]],odds:[0,.95],hourglass:[.9,1],
  dice:[.88,1],rum:[.77,1],cask:[0,.94],divingBell:[.49,[1,1,.62]],
  pearl:[.86,.69],relic:[.67,.63],tarJar:[.49,1],shrine:[.14,1],
  concertina:[.82,1],drum:[.5,.81],harpoon:[.28,1],capstan:[.07,[.86,1,.43]],
  buoyRack:[0,.96],seachest:[.23,.9,-.064],conch:[.83,1]
}
function station(k,ctx,p,{w,d,fit},item) {
  const art=studio(k,ctx),{b,at}=art
  const put=(id,x,y,z,size)=>at(x,y,z,()=>props[id](art),0,size)
  function base(h){
    if(!h)return
    if(h<.1){b('deck',0,h/2,0,2.26,h,1.16);return}
    b('pitch',0,h*.46,0,2.11,h*.92,1)
    b('deck',0,h-.047,0,2.26,.094,1.16)
    if(h<.26)return
    for(const u of sides){
      b(p.metal,u*.83,h*.47,0,.088,h*.94,1.052)
      for(const y of [.16,.71])b('brasswork',u*.83,h*y,.541,.046,.048,.03)
      b('deck',0,h*(u<0?.15:.73),.51,2.15,.043,.047)
    }
  }
  if(!displays[item]&&item!=='cargo')return fit('interior.'+item)
  k.withTransform({scale:[Math.min(1,w/2.32),1,Math.min(1,d/1.2)]},()=>{
    if(item==='cargo'){
      // 封关箱与小桶成组捆扎，封签朝向验货人。
      for(let i=0;i<2;i++) {
        const y=.37+i*.74
        b('deck',-.48,y,0,1.24,.73,1)
        for(const u of sides){
          b('pitch',-.48,y+u*.3,.511,1.24,.106,.043)
          b('hemp',-.48+u*.39,y,0,.044,.752,1.086)
        }
        b('sail',-.48,y,.524,.43,.27,.043,0,0,.08)
        b('signal',-.34,y-.06,.56,.109,.108,.031,0,0,.28)
      }
      put('cask',.64,0,0,.83)
      return
    }
    const [h,size,z=0]=displays[item]
    base(h)
    if(['silverCatch','rockCrab'].includes(item)){
      put(item,-.42,h+.06,0,1)
      put('salt',.64,h,0,.54)
    } else if(['lamp','cask','bollard'].includes(item)) {
      for(const u of sides)put(item,u*.55,h,0,size)
    } else if(item==='chain'){
      for(const side of sides){
        b('pitch',side*1.038,1.194,0,.106,2.388,.296)
        put(item,side*.52,h+.075,0,size)
      }
      b('deck',0,2.39,0,2.18,.11,.32)
    } else {
      const lift={tarPane:.115,anchor:-.109,net:-.056,kettle:.037,sextant:.048,scope:.026,
        shrine:.005,scale:.004,seachest:.005,harpoon:.061,drum:.012,bell:-.024,pearl:-.02}
      put(item,0,h+(lift[item]??0),z,size)
      if(['net','harpoon'].includes(item)) {
        for(const u of sides)b('pitch',u*.998,1.07,-.19,.1,2.14,.142)
        b('deck',0,2.08,-.19,2.15,.115,.187)
      }
    }
  })
  return true
}

// 在没有夹层压顶的纵墙上架起木桁。货厅悬滑车，灯塔挂菲涅耳透镜，
// 酒馆和住宅换成信旗。绳索最低点在墙顶以上，桁架不跨过梯井。
function rigging(k,ctx,p,slab) {
  if(!ctx.lod||slab.floor!==0)return
  const {at,b,o,r,s,light}=studio(k,ctx)
  const loft=ctx.room.surfaces.find(q=>q.floor===1)
  const gear=['dock','forge','customs','beacon'].includes(p.palette)
  const tower=p.name==='great_lighthouse'
  let lit=false
  for(const wall of ctx.room.partitions){
    if(wall.floor||wall.axis!=='z')continue
    const start=Math.max(wall.start,loft?.z1??slab.z0)+.21
    const span=wall.end-.21-start
    if(span<3.5)continue
    const n=Math.max(1,Math.round(span/5)),step=span/n
    for(let i=0;i<n;i++) {
      const x=wall.at,z=start+(i+.5)*step,w=step/2-.13
      const high=tower?2.56:gear?1.65:1.08
      at(x,wall.height,z,()=>{
        b('pitch',0,.065,0,step,.13,.21)
        for(const u of sides) {
          b('deck',w*u,high/2,0,.152,high,.18)
          b('rivet',w*u,.193,0,.196,.174,.216)
          r('pitch',[w*u,high*.51,0],[(w-.62)*u,high,0],.081)
          for(const v of sides)s('brasswork',w*u,.193,v*.119,.043)
        }
        b('deck',0,high,0,step,.16,.242)
        b('rivet',0,high+.083,0,step,.028,.262)
        const cable=t=>[t*w,high-.13-high*.26*(1-t*t),.152]
        for(let j=0;j<8;j++)r('hemp',cable(j/4-1),cable((j+1)/4-1),.028)
        if(tower) {
          const y=1.22
          for(let j=0;j<6;j++)o(j%2?'jade':'brasswork',0,y,.069*j-.16,.241+j*.146,.051)
          s('beacon',0,y,0,.32,.32,.27)
          for(const u of sides)b('rivet',u*1.013,y,0,.079,2.36,.109)
        } else if(gear) {
          o('rivet',0,.61,.16,.347,.081)
          o('brasswork',0,.61,.16,.152,.04)
          for(const u of sides)r('hemp',[u*.312,.62,.16],[u*.312,high-.05,.16],.038)
        } else {
          for(let j=-2;j<=2;j++) {
            const [a,y,d]=cable(j*.32)
            b((i+j)%2?'indigo':'signal',a,y-.222,d,.36,.456,.036)
            b('sail',a,y-.173,d,.358,.112,.045)
          }
        }
      },wall.at>0?-Math.PI/2:Math.PI/2)
      if(!lit&&gear) {
        const u=x>0?-1:1
        const night=['night','cityNight','eternal','eternalNight'].includes(ctx.timeOfDay)
        light('saltMist',[x+u*.34,wall.height+high*.56,z],tower?0xb0eaff:0xbcd9f4,
          night?.39:.68,8,0,1,{kind:tower?'room':'window',shaft:true,direction:[u*.92,-1,.46],pool:2.45})
        lit=true
      }
    }
  }
}

function chart(art,seed) {
  const {b,o,r,s}=art
  b('pitch',0,0,0,1.952,1.364,.058)
  b('parchment',0,0,.037,1.809,1.244,.026)
  for(const u of sides){
    b('brasswork',0,u*.61,.066,1.85,.036,.038)
    for(const v of sides)s('rivet',v*.881,u*.587,.087,.044)
  }
  for(let i=-2;i<=2;i++)b('jade',i*.259,0,.052,.011,1.166,.008)
  for(let i=-1;i<=1;i++)b('jade',0,i*.312,.053,1.739,.012,.009)
  o('indigo',.546,.312,.07,.201,.016)
  for(let i=0;i<4;i++)b('indigo',.546,.312,.072,.023,.446,.025,0,0,i*Math.PI/4)
  const point=i=>[-.68+i*.202,.315*Math.sin(seed+i),.1]
  for(let i=0;i<7;i++){
    const [x,y]=point(i)
    s('jade',x,-y,.071,.086,.132,.021)
    s('signal',x,y,.107,.038)
    r('signal',point(i),point(i+1),.014)
  }
}

// 一室一处壁挂，优先取朝向镜头的横墙。避开两侧门框、墙灯、家具和墙缝。
function decorate(k,ctx,p,area,item) {
  if(!ctx.lod)return
  decking(k,ctx,p,area)
  const art=studio(k,ctx),{at,b,r,o,s}=art
  const navigation=['chart','customs','beacon'].includes(p.palette)||['ledger','chart','scope','helm'].includes(item)
  for(const wall of ctx.room.solids) {
    if(wall.kind!=='wall'||wall.y!==area.y)continue
    const along=wall.halfX>wall.halfZ
    if(along?wall.z!==area.z0:wall.x!==area.x0&&wall.x!==area.x1)continue
    const half=along?wall.halfX:wall.halfZ,mid=along?wall.x:wall.z
    const dir=along||wall.x===area.x0?1:-1
    const left=Math.max(mid-half,along?area.x0:area.z0),right=Math.min(mid+half,along?area.x1:area.z1)
    if(right-left<3.14)continue
    for(const t of [left+1.45,right-1.45,mid]){
      if(t-left<1.36||right-t<1.36)continue
      if(half>1.75&&Math.abs(t-mid-(half>4?dir*half*.44:0))<1.3)continue
      const x=along?t:wall.x,z=along?wall.z:t
      if(ctx.room.solids.some(a=>a!==wall&&a.y===area.y&&
        Math.abs(a.x-x)<a.halfX+(along?1.06:.392)&&Math.abs(a.z-z)<a.halfZ+(along?.392:1.06)))continue
      at(x,area.y+1.55,z,()=>at(0,0,.16,()=>{
        if(navigation)chart(art,area.x1+area.z0)
        else if(['rum','cabin','chapel'].includes(p.palette)){
          s('pane',0,0,0,.621,.621,.035)
          o('brasswork',0,0,.025,.636,.075)
          o('pitch',0,0,.013,.748,.058)
          for(const a of [0,Math.PI/2])b('rivet',0,0,.067,1.24,.049,.039,0,0,a)
          for(let i=0;i<8;i++)s('brasswork',.745*Math.sin(i*tau/8),.745*Math.cos(i*tau/8),.064,.046)
        } else {
          b('deck',0,.48,.041,1.86,.123,.082)
          for(const u of sides) {
            b('rivet',u*.409,.47,.114,.091,.168,.162)
            for(let i=0;i<3;i++)o('hemp',u*.409,.182,.053+i*.046,.34+i*.015,.032)
            r('hemp',[u*.109,.104,.097],[u*.391,-.612,.089],.035)
            s(u===1?'signal':'sail',u*.391,-.56,.09,.11,.197,.112)
          }
        }
      }),along?0:dir*Math.PI/2)
      return
    }
  }
}

// 沿甲板拼缝压黄铜钉。货厅用铁箍舱口，船员住宅用细木嵌边。
// 全部图案齐平，逐段剔除梯线，主通道保持原有引路毯。
function decking(k,ctx,p,a) {
  const {b,at,c,o}=studio(k,ctx)
  const cargo=['dock','forge','customs','beacon','market'].includes(p.palette)
  const paths=ctx.room.stairs.filter(s=>s.from===a.floor||s.to===a.floor).flatMap(s=>s.runs)
  const clear=(x,z,hw,hd)=>!paths.some(q=>x+hw>=q.x0&&x-hw<=q.x1&&z+hd>=q.z0&&z-hd<=q.z1)
  const w=a.x1-a.x0,d=a.z1-a.z0
  if(Math.min(w,d)<4.4)return
  const primary=a.id==='room.0'
  const n=Math.max(1,Math.round((d-1.4)/3.6)),step=(d-1.4)/n
  const line=cargo?'rivet':'pitch'
  for(const u of sides) {
    const x=(u<0?a.x0:a.x1)-u*(primary?1.47:.82)
    for(let i=0;i<n;i++) {
      const z=a.z0+.7+step*(i+.5)
      if(!clear(x,z,.73,step/2))continue
      at(x,a.y+.007,z,()=>{
        b(line,0,0,0,.188,.005,step)
        b('deck',0,.004,0,.072,.004,step)
        if(primary&&cargo&&step>2){
          b('pitch',0,.007,0,1.34,.005,1.72)
          for(let j=-2;j<=2;j++)b('deck',j*.222,.011,0,.189,.005,1.52)
          for(const v of sides){
            b('rivet',0,.016,v*.546,1.29,.004,.129)
            for(const end of sides)c('brasswork',end*.5,.021,v*.546,.04,.04,.006,6)
          }
          o('brasswork',0,.018,0,.17,.018,Math.PI/2)
        } else {
          b('brasswork',0,.008,0,.34,.004,.227)
          for(const v of sides)b(line,v*.11,.012,0,.045,.004,.053)
        }
      })
    }
  }
  if(!primary||cargo||w<10||d<8)return
  // 舷侧的罗盘星与八方刻度，置于引道旁的空甲板。
  for(const u of sides) {
    const x=(a.x0+a.x1)/2+u*(w/2-3.51),z=a.z1-2.59
    if(!clear(x,z,1.32,1.32)||ctx.room.corridors.some(q=>q.floor===a.floor&&x+1.32>=q.x0&&x-1.32<=q.x1&&z+1.32>=q.z0&&z-1.32<=q.z1)||
      ctx.room.solids.some(q=>q.y===a.y&&Math.abs(x-q.x)<q.halfX+1.32&&Math.abs(z-q.z)<q.halfZ+1.32))continue
    at(x,a.y+.007,z,()=>{
      c('pitch',0,0,0,1.24,1.24,.006,32)
      for(const radius of [.74,1.17])o('brasswork',0,.014,0,radius,.016,Math.PI/2)
      for(let i=0;i<8;i++)at(0,.012,0,()=>{
        b(i===0?'signal':'sail',0,0,-.53,.068,.006,i%2?.61:.89)
        b('brasswork',0,.004,-.782,.152,.005,.152,0,Math.PI/4)
      },i*tau/8)
      c('jade',0,.022,0,.252,.252,.006,8)
    })
  }
}

// 缺少实册时仅供挂点图鉴静态检查，避免凭资产分类猜测隔墙和梯线。
export function build(k,ctx) {
  const name=slug(ctx),profile=rooms[name]
  if(!profile)return false
  const {palette,zones}=profile
  const [style,floor,wall,trim,metal,runner]=finishes[palette]
  const p={name,palette,style,floor,wall,trim,metal,runner,
    upper:palette==='beacon'?'slate':'wood',
    window:palette==='chapel'?'stainedWindow':'glassWindow',
    remap:{gold:'brass',marble:'weatheredStone'}
  }
  if(!ctx.room) {
    for(const {item,at:[x,y,z],front} of zones){
      k.withTransform({x,y,z,yaw:Math.atan2(front[0]-x,front[2]-z)},()=>{
        if(!station(k,ctx,p,{w:2.36,d:1.24,fit:()=>false},item))
          k.box(trim,0,.455,0,2.21,.91,1.09)
      })
    }
    return true
  }
  const items=new Map(zones.map(z=>[z.roomId,z.item]))
  assembleCityRoom(k,ctx,{...p,
    zone(work) {
      const item=items.get(work.area.id)
      return item&&station(k,ctx,p,work,item)
    },
    surface(b){rigging(k,ctx,p,b)},
    decorate(area){decorate(k,ctx,p,area,items.get(area.id))}
  })
  commonCityFurniture(k,ctx)
  return true
}
