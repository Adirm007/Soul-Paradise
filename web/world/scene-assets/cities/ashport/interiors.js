import {bystander} from '../alden/props.js'
import {assembleCityRoom,commonCityFurniture,roomVisible,taskLamp} from '../../building.js'
import {studio,sides,tau,slug} from './materials.js'
import {prop,props} from './props.js'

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
// 每组器物依次对应临街、上层和内室。在实际的群落背沿立架，避免压到工作面和装修槽。
const tackle={
  great_lighthouse:['oiler','lens','gauge','scope'],lighthouse_furnace:['valve','counterweight'],
  customs_tower:['customsPress','ledger','tideClock','flag'],chart_vault:['chart','tubes'],
  bridge_canteen:['chowder','kettle'],merchant_council:['helm','chart'],
  drydock_one:['modelBoat','capstan','gauge'],gear_shipworks:['valve','harpoon','counterweight'],
  fish_hall:['silverCatch','rockCrab','salt'],anchor_tavern:['rum','anchor','deadKnot','cask'],
  voyage_exchange:['odds','dice','modelBoat'],notary_quay:['ledger','scale','customsPress'],
  quay_appraiser:['loupes','relic','pearl'],blind_tide_hold:['deadKnot','chain','tarPane'],
  salvage_divers:['divingBell','buoy','harpoon'],navigation_school:['sextant','chart','scope'],
  tidewatch_inn:['keys','bell','quilt'],shanty_hall:['concertina','drum','rum','cask'],
  parish_church:['shrine','bell'],brine_bath:['salt','kettle','tarJar'],
  rope_mender:['net','deadKnot','coil'],lens_workshop:['lens','gauge','loupes'],
  tide_press:['ledger','tubes'],jetty_watch:['scope','lamp','flag'],stair_tea_stall:['chowder','silverCatch'],
  seaman_hospice:['hourglass','quilt'],driftwood_yard:['relic','seachest','buoyRack'],
  tar_apothecary:['tarJar','scale'],harbor_arms:['harpoon','gauge'],keel_canteen:['rockCrab','chowder'],
  tide_shrine:['shrine','deadKnot','bell'],watch_house:['flag','ledger','scope'],
  smugglers_cove:['seachest','deadKnot','harpoon'],bilge_dice:['dice','rum'],post_office:['tubes','ledger'],
  east_bridge_toll:['customsPress','scale','bell'],east_bridge_oil:['oiler','cask','lamp'],
  east_bridge_shelter:['kettle','chowder','lamp'],beach_lamp_hut:['lamp','coil','buoy'],
  rivet_smithy:['valve','gauge','chain'],quayside_chandler:['buoyRack'],bell_bookshop:['tubes'],
  'p.net_loft':['net','floatLine'],'p.houseboat':['helm','buoy'],'p.cliff_cottage':['scope','quilt'],
  'p.quay_rowhouse':['seachest','coil','modelBoat'],'p.merchant_villa':['pearl','sextant','helm']
}
function shellFinish(name) {
  if(/watch|council|office|press|toll/.test(name))return 'customs'
  if(/gear|smith|drydock|lens/.test(name))return 'forge'
  if(/shrine|church/.test(name))return 'chapel'
  if(/market|hall|chandler|bookshop/.test(name))return 'market'
  if(/dice|smugglers|rope/.test(name))return 'hold'
  if(/canteen|tea|hut|shelter/.test(name))return 'galley'
  if(/bath|hospice|apothecary/.test(name))return 'foam'
  return 'dock'
}
function lampLevel(ctx,y,drop) {
  const slab=ctx.room.planV4.slabs.find(s=>s.kind!=='landing'&&s.y===y)
  return {slab:slab?.id,floor:slab?.floor,drop}
}

// 透镜的青玻璃、同心棱带、铜框与旋转轴分开。底厅陈列检修镜，塔顶灯室才转动。
function lanternOptics(k,ctx,group,w,d) {
  const {c,b,r,o,light}=studio(k,ctx),{x,y,z}=group.at
  const size=Math.min(w,d)/2.45,lit=ctx.beaconOn!==false&&y>0
  k.withTransform({scale:size},()=>{
    c('granitePier',0,.19,0,.88,1.12,.38,12)
    c('pulley',0,.42,0,.98,.99,.15,16)
    c('jade',0,.60,0,.66,.72,.32,16)
    for(let j=0;j<16;j++){
      const a=j*tau/16
      b('brasswork',Math.sin(a)*.91,.52,Math.cos(a)*.91,.118,.12,.15,0,a)
    }
    o('brasswork',0,.79,0,.93,.083,Math.PI/2)
    for(const side of sides)r('pulley',[side*1.06,.34,0],[side*.91,.76,0],.072)
  })
  function glass(q) {
    const {b,c,o,s}=studio(q,ctx)
    q.withTransform({scale:size},()=>{
      const cy=1.77
      c('pulley',0,.84,0,.93,.87,.12,16)
      c('jade',0,2.71,0,.59,.86,.18,16)
      c('brasswork',0,2.87,0,.12,.27,.18,10)
      for(const side of sides){
        b('brasswork',side*.89,cy,0,.112,1.94,.19)
        for(const y of [1,1.76,2.56])o('brasswork',side*.91,y,0,.105,.04,Math.PI/2)
      }
      for(let j=-4;j<=4;j++){
        const radius=.77-.013*j*j
        o(j%2?'pane':'jade',0,cy+j*.182,0,radius,.088,Math.PI/2)
      }
      for(const side of sides){
        s('pane',0,cy,side*.64,.79,.8,.21)
        for(let i=1;i<=5;i++)o(i===5?'brasswork':i%2?'beacon':'pane',0,cy,side*(.89-.015*i),i*.159,.049)
        s(lit?'beacon':'amber',0,cy,side*.92,.204,.204,.117)
      }
    })
  }
  if(lit&&ctx.motion&&!ctx.reducedMotion) {
    ctx.motion({id:group.id+'/optic',pivot:[x,y,z],draw:glass,update(g,t){
      g.userData.cutKind='partition'
      g.userData.levelY=y
      g.userData.slab=ctx.room.planV4.slabs.find(s=>s.y===y&&s.kind!=='landing')?.id
      g.rotation.y=group.yaw+t*.38
    }})
  } else glass(k)
  light(group.id+'/optic',[x,y+1.82*size,z],0xa3eaff,.74,5,0,1,{kind:'crystal',...lampLevel(ctx,y,1.82*size)})
}

// 油布铺展平待缝的帆角。包边、补片和铜眼都贴在布上，留出门前搬货道。
function sailcloth(k,ctx){
  const {b,o,at}=studio(k,ctx)
  at(1.12,0,.96,()=>{
    b('sail',0,.008,0,2.64,.016,2.36)
    for(const x of [-.68,0,.68])b('hemp',x,.019,0,.024,.009,2.3)
    for(const s of sides){
      b('indigo',s*1.25,.021,0,.124,.012,2.34)
      b('signal',s*1.14,.021,0,.04,.012,2.34)
      b('hemp',0,.024,s*1.15,2.62,.014,.04)
      for(const u of sides){
        b('pitch',s*1.17,.033,u*1.03,.29,.014,.29)
        o('brasswork',s*1.17,.052,u*1.03,.076,.018,Math.PI/2)
      }
    }
    b('sail',-.38,.03,.44,.44,.015,.34,0,.14)
    b('indigo',-.35,.043,.46,.46,.013,.12,0,.14)
  },-.095)
}

// 放样线和嵌地的量尺属于坞底。胎架整体让视后，仍能读出造船工位占地。
function loftingFloor(k,group,w,d) {
  if(group.feature!=='keel')return
  k.box('darkWood',0,.005,0,w*.956,.01,d*.88)
  // 枕木、龙骨和肋脚都在膝下，留在坞底。上半截船肋让视后仍是一条正在造的船。
  k.withTransform({scale:[w/7.6,1,d/2.86]},()=>{
    for(const s of sides)k.box('wood',0,.09,s*.78,7.1,.17,.3)
    k.box('cedarWood',0,.5,0,6.56,.35,.26)
    for(let j=0;j<11;j++){
      const u=j/10,x=-3.14+6.28*u,beam=.22+Math.sin(Math.PI*u)*.98
      k.box('wood',x,.26,0,.26,.17,2.62)
      for(const s of sides){
        k.rod('cedarWood',[x,.55,0],[x,.75,s*beam*.66],.075)
        k.rod('cedarWood',[x,.75,s*beam*.66],[x,.94,s*beam*.8],.07)
      }
    }
  })
  k.box('ashportFloorDeck',0,.011,0,w*.93,.008,d*.80)
  k.box('brass',0,.017,0,w*.92,.006,.027)
  for(const s of sides){
    k.box('rivetSteel',0,.014,s*d*.408,w*.95,.012,.07)
    let last
    for(let i=0;i<=20;i++){
      const t=i/20,x=w*.88*(t-.5),z=s*d*(.05+.295*Math.sin(Math.PI*t))
      const point=[x,.021,z]
      if(last)k.rod('copperPatina',last,point,.016)
      last=point
      const tick=i%5===0?.106:i%2===0?.069:.036
      k.box('brass',x,.022,s*d*(.408-tick/2),.029,.007,d*tick)
    }
  }
}

// 胎架长向是工作面横轴。未封板的近舷露出龙骨和成对弯肋，艉部保留两列旧蒙皮。
function keelFrame(k,ctx,group,w,d) {
  const {b,r,c,light}=studio(k,ctx),{x,y,z}=group.at
  k.withTransform({scale:[w/7.6,1,d/2.86]},()=>{
    for(const side of sides)b('pitch',0,.095,side*.78,7.18,.19,.33)
    b('caulk',0,.51,0,6.62,.38,.29)
    for(const side of sides){
      r('caulk',[side*3.12,.46,0],[side*3.62,2.09,0],.156)
      r('brasswork',[side*3.42,1.22,0],[side*3.67,2.13,0],.069)
    }
    let last
    for(let j=0;j<11;j++){
      const u=j/10,t=Math.sin(Math.PI*u),x=-3.14+6.28*u,beam=.22+t*.98,lip=2.06-.39*t
      b('pitch',x,.27,0,.29,.19,2.69)
      for(const side of sides) {
        const knee=[x,.77,side*beam*.67],turn=[x,1.15,side*beam*.92],cap=[x,lip,side*beam]
        r('deck',[x,.56,0],knee,.084)
        r('caulk',knee,turn,.079)
        r('deck',turn,cap,.083)
        c('pulley',x,lip,side*beam,.097,.097,.133,8)
        if(j%2===1)r('rusted',[x,.32,side*1.27],turn,.064)
        if(last){
          r('caulk',[last.x,last.lip,side*last.beam],cap,.069)
          if(side===-1||j<4)for(const h of [.88,1.05]){
            r('jade',[last.x,h,side*last.beam*.86],[x,h,side*beam*.86],.086)
          }
        }
      }
      last={x,beam,lip}
    }
    for(const side of sides) {
      prop(k,ctx,'chain',side*2.52,.34,-1.18,.76)
      b('pulley',side*2.52,1.94,-1.04,.16,.16,.61)
      r('pulley',[side*2.52,.36,-1.21],[side*2.52,1.97,-1.21],.065)
      prop(k,ctx,'lamp',side*2.52,2.01,-1.08,.28)
    }
  })
  for(const side of sides){
    const dx=side*w*.332,dz=-d*.32,a=group.yaw
    light(group.id+'/bench/'+side,[x+dx*Math.cos(a)+dz*Math.sin(a),y+2.15,z-dx*Math.sin(a)+dz*Math.cos(a)],
      0xffcb8c,.75,4.6,.011,1.6,{kind:'room',...lampLevel(ctx,y,2.15)})
  }
}

function lighthouseRail(k,ctx) {
  for(const [index,stair] of ctx.room.stairs.entries()){
    const {path,width}=stair
    if(!roomVisible(ctx,stair.from)||!roomVisible(ctx,stair.to)||!path.some((a,i)=>i&&path[i-1].x!==a.x&&path[i-1].z!==a.z))continue
    function draw(q){
      const {r,c,light}=studio(q,ctx)
      const {x0,x1,z0,z1}=stair.runs[0],cx=(x0+x1)/2,cz=(z0+z1)/2
      const edge=(p,h)=>{
        const dx=p.x-cx,dz=p.z-cz,f=1+(width/2-.03)/Math.hypot(dx,dz)
        return [cx+dx*f,p.y+h,cz+dz*f]
      }
      for(let i=1;i<path.length;i++){
        const a=path[i-1],v=path[i]
        const exit=path.at(-1)
        if(Math.abs(a.y-exit.y)<=.65&&Math.hypot(a.x-exit.x,a.z-exit.z)<=.76)continue
        r('brasswork',edge(a,.97),edge(v,.97),.034)
        r('jade',edge(a,.32),edge(v,.32),.037)
        r('pulley',edge(a,-.11),edge(v,-.11),.091)
        if(i%4)continue
        const [x,y,z]=edge(a,.98)
        c('brasswork',x,y,z,.074,.083,.15,8)
        if(i%12)continue
        prop(q,ctx,'lamp',x,y+.06,z,.44)
        light('stair/'+stair.from+'/'+i,[x,y+.31,z],0xffc479,.58,3.7,.012,1.7,
          {kind:'room',...lampLevel(ctx,path[0].y,1.29)})
      }
    }
    if(ctx.motion)ctx.motion({id:ctx.hookId+'/rail/'+index,pivot:[0,0,0],draw,update(g){
      g.userData.cutKind='partition'
    }})
    else draw(k)
  }
}

// 每层选一块已有的工作面做本行业的主件。用房间装配器算好的可用宽深，
// 随所在楼板一起让视，不给柜台、床铺或已购家具再叠第二件柜子。
function selectStations(plan,articles) {
  const stations=new Map()
  const levels=plan.slabs.filter(s=>s.kind!=='landing').sort((a,b)=>Math.abs(a.y)-Math.abs(b.y))
  for(const [i,slab] of levels.entries()){
    const article=articles[i]
    if(!article||!props[article])continue
    const groups=plan.clusters.filter(g=>g.at.y===slab.y&&!g.feature&&
      /storageCluster\.|serviceCluster\.reception$|workCluster\.(draftTable|paperBench|repairBench)$|barCounter\.straight/.test(g.asset))
    const score=g=>{
      const [a,,v]=g.solid
      const w=Math.abs(v.x-a.x),d=Math.abs(v.z-a.z)
      const counter=/reception|straight/.test(g.asset)
      const tall=/floatLine|net|buoyRack|harpoon|flag|odds|chain|tideClock|anchor|helm|divingBell|shrine|scope/.test(article)
      if(Math.max(w,d)<1.26||Math.min(w,d)<.65||(counter&&tall))return -1
      const preferred=tall?g.kind==='storage':article==='keys'?counter:g.kind==='work'
      return (preferred?7:0)+(g.workface?3:0)+Math.min(3,w*d)
    }
    const best=groups.sort((a,b)=>score(b)-score(a))[0]
    if(best&&score(best)>0)stations.set(best.id,article)
  }
  return stations
}

function dockStation(k,ctx,group,w,d,article) {
  if(!article||w<1.15||d<.61)return false
  const {b,c,r,at}=studio(k,ctx)
  const put=(item,x,y,z,size=1,yaw=0)=>prop(k,ctx,item,x,y,z,size,yaw)
  const counter=/reception|barCounter/.test(group.asset)
  // 小间的帆具架、滑轮和货包仍压在原来的一块储物区内。
  if(!counter&&/^(net|coil|floatLine|buoyRack|deadKnot|buoy)$/.test(article)){
    at(0,0,0,()=>{
      put(article==='buoyRack'||article==='floatLine'?article:'net',0,.13,-.28,.86)
      b('pitch',0,.065,-.1,2.76,.13,.71)
      for(const side of sides){
        b('caulk',side*1.28,.86,-.28,.105,1.68,.16)
        r('pulley',[side*1.28,.12,.24],[side*1.28,.94,-.28],.047)
      }
      b('caulk',0,1.67,-.28,2.75,.13,.19)
      put(article==='deadKnot'?'deadKnot':'coil',-.74,.14,.09,.49)
      put(article==='buoy'?'buoy':'cask',.83,.14,.09,.52)
    },0,[Math.min(w/2.86,1.12),1,Math.min(d/1.1,1)])
    return true
  }
  if(!counter&&/^(seachest|cask|tarJar|quilt)$/.test(article)) {
    at(0,0,0,()=>{
      put('seachest',-.43,0,0,.83)
      put(article==='cask'?'rum':article==='seachest'?'coil':article,-.41,.83,0,.53)
      put(article==='quilt'?'seachest':'cask',.83,0,.02,article==='quilt'?.47:.79)
    },0,[Math.min(w/2.7,1.24),1,Math.min(d/1.35,1)])
    return true
  }
  if(!counter&&/^(scope|lens|helm|valve|divingBell|tideClock|chain|harpoon|anchor|shrine|odds|flag|tarPane|capstan)$/.test(article)){
    if(article==='tideClock'){
      const size=Math.min(.73,w*.37,d*.78)
      put('tideClock',0,size*1.38,0,size)
      for(const side of sides)c('brasswork',side*size*.8,size*.24,0,.066,.096,size*.48,7)
      return true
    }
    if(article==='flag') {
      put('flag',-w*.31,0,0,Math.min(w*.45,.78))
      return true
    }
    return station(k,ctx,{metal:'pulley'},{w,d,fit:()=>false},article)
  }
  // 前台面向操作侧，门匙按格编号。热食摊用铜托和瓷盘，测绘桌下有卷筒槽。
  const galley=/^(chowder|kettle|silverCatch|rockCrab|salt|rum)$/.test(article)
  const desk=/^(chart|ledger|tubes|sextant|modelBoat|loupes|pearl|relic|hourglass)$/.test(article)
  const height=counter?.99:desk?.79:galley?.9:.86
  at(0,0,0,()=>{
    b(galley?'salt':desk?'deck':'pitch',0,height-.061,0,2.75,.122,1.23)
    for(const u of sides){
      if(counter)b('caulk',0,height*.47,u*.39,2.56,height*.86,.14)
      b(desk?'caulk':'pitch',u*1.14,(height-.12)*.5,0,.19,height-.12,1.04)
      b(galley?'jade':'brasswork',u*1.14,.1,0,.22,.16,1.06)
    }
    if(article==='keys') {
      put('keys',-.41,height,-.42,.82)
      put('bell',.87,height,.23,.41)
      put('ledger',-.42,height,.22,.51)
      for(let j=0;j<4;j++)b('deck',.82,height+.14+j*.26,-.32,.79,.052,.41)
      for(const u of sides)b('caulk',.82+u*.36,height+.52,-.32,.066,1.04,.42)
      for(let j=0;j<2;j++)b('sail',.83,height+.2+j*.26,-.31,.4,.071,.37)
    } else if(galley){
      b('jade',0,height+.021,0,2.57,.044,1.14)
      put(article,-.48,height+.043,0,.77)
      put(article==='salt'?'rockCrab':article==='rum'?'dice':'salt',.81,height+.043,-.21,.42)
      for(let j=0;j<4;j++)c('salt',.79,height+.086+j*.056,.35,.2,.16,.054,10)
    } else if(desk) {
      b('caulk',0,.24,0,2.28,.11,.86)
      for(let j=-1;j<=1;j++)r(j?'sail':'line',[-.96,.41,j*.26],[.92,.41,j*.26],.115)
      put(article,-.29,height,0,article==='modelBoat'?.52:.76)
      put(article==='tubes'?'ledger':'tubes',.91,height,-.03,.43)
    } else {
      b('pitch',0,.18,0,2.27,.16,1.03)
      b('pulley',0,.32,-.39,2.4,.1,.09)
      put(article,0,height,0,.61)
    }
  },0,[Math.min(w/2.8,1.31),1,Math.min(d/1.32,1.17)])
  return true
}

export function harborRoom(k,ctx,name,palette=shellFinish(name),identity='chart') {
  const [style,,wall,trim,metal,runner]=finishes[palette]
  const {room}=ctx,plan=room.planV4
  const articles=tackle[name]??[identity]
  const landmark=name==='great_lighthouse'||name==='drydock_one'
  const stations=landmark?new Map():selectStations(plan,articles)
  const islands=name==='quayside_chandler'?plan.clusters.filter(g=>g.asset.endsWith('.displayIsland')&&!stations.has(g.id)):[]
  // 按层选一次工具柜。附饰在原家具局部坐标中装配，遮挡时一起退场。
  const cabinets=new Map()
  const levels=plan.slabs.filter(s=>s.kind!=='landing')
  for(const [i,slab] of levels.entries()) {
    if(!landmark||!roomVisible(ctx,slab.floor))continue
    const groups=plan.clusters.filter(g=>g.at.y===slab.y&&!g.feature)
    const shops=groups.filter(g=>g.workface)
    const chosen=shops.length?shops:groups
    const group=chosen[(name.length+i)%chosen.length]
    if(!group)continue
    cabinets.set(group.id,articles[i%articles.length])
  }
  function cabinet(q,group,width,depth,article){
    const w=Math.min(width*.88,1.84),z=-depth*.42
    const tall=/shelf|drawer|rack|organ|jobBoard|hearth|barrel|altar|oddsBoard/i.test(group.asset)
    const y=tall?1.92:1.33
    const scale=Math.min(.41,w*.35,depth*.29,article==='floatLine'?.32:.48)
    q.box('ashportFloorDeck',0,y-.053,z+.135,w,.106,.43)
    // 盐渍木柜包钢，铜舷窗嵌在柜门正面，两侧短链吊住搁板。
    q.box('ashportFloorDeck',0,y-.34,z+.16,w*.87,.52,.31)
    q.box('rivetSteel',0,y-.58,z+.18,w*.91,.065,.33)
    const radius=Math.min(.164,w*.21)
    q.ball('copperPatina',0,y-.338,z+.323,radius,radius,.031)
    q.ring('brass',0,y-.338,z+.347,radius,.032)
    q.box('rivetSteel',0,y-.338,z+.367,2*radius,.022,.02)
    if(w>1.04)for(const u of sides){
      for(let j=0;j<5;j++)q.ring('rivetSteel',u*w*.365,y-.51+.082*j,z+.347,.059,.016,0,j%2*.98)
    }
    for(const u of sides) {
      q.box(trim,u*w*.44,y/2,z,.069,y,.071)
      q.rod(metal,[u*w*.44,y-.38,z],[u*w*.44,y-.098,z+.3],.034)
    }
    prop(q,ctx,article,0,y+(article==='tideClock'?scale:0),z+.15,scale)
    if(ctx.lod&&w>1.25) {
      q.box('brass',0,y-.05,z+.36,w,.044,.039)
      if(article!=='lamp')prop(q,ctx,'lamp',-w*.34,y,z+.13,.19)
    }
  }
  if(name==='great_lighthouse'&&roomVisible(ctx,ctx.room.surfaces.find(s=>!s.y).floor)){
    const service={...ctx,districtLayout:{id:ctx.room.id,views:[{angle:0}]}}
    bystander(k,service,-3.02,0,2.42,0x9c6539,0,1.22,-1)
  }
  assembleCityRoom(k,ctx,{style,floor:'ashportFloorDeck',wall,trim,metal,runner,
    clusterBase:loftingFloor,
    lowFixture(q,group,w,d){
      // 裁布台面和纸样与矮托同层，长臂灯可以独立让开视线。
      if(name==='quayside_chandler'&&group.asset.endsWith('.displayIsland')&&group.workface){
        for(const s of sides){
          q.box('darkWood',s*w*.395,.346,0,.122,.692,d*.83)
          q.rod('cedarWood',[s*w*.39,.19,0],[0,.68,0],.059)
        }
        q.box('wood',0,.728,0,w,.096,d)
        q.box('linen',-.072*w,.788,0,.69*w,.022,d*.966)
        for(const side of sides)q.box('velvet',-.07*w,.808,side*d*.401,w*.66,.018,.062,0,0,0,0x36557a)
        q.rod('canvas',[.31*w,.877,-d*.48],[.31*w,.877,d*.48],.099)
        q.box('bronze',-.14*w,.825,0,w*.56,.029,.058,0,.427)
        return true
      }
      if(name==='quayside_chandler'&&group.asset.endsWith('.displayIsland')&&group.at.x===0&&group.at.z===4){
        // 码放未裁的防水帆布，缝边色与里间长案相呼应。
        for(const s of sides)q.box('darkWood',s*w*.31,.174,0,.14,.348,d*.924)
        for(const [i,m] of ['canvas','felt','linen'].entries()){
          const z=d*(i-1)*.306
          q.rod(m,[-w*.473,.348+d*.144,z],[w*.473,.348+d*.144,z],d*.144)
          for(const s of sides)q.ring('ropeHemp',s*w*.283,.348+d*.144,z,d*.147,.023,0,Math.PI/2)
        }
        return true
      }
      if(name==='great_lighthouse'&&!group.at.y&&group.asset.endsWith('.draftTable')){
        for(const s of sides)q.box('darkWood',s*w*.38,.331,0,.14,.662,d*.72)
        q.box('cedarWood',0,.72,0,w,.13,d*.81)
        q.box('linen',-.127*w,.792,0,w*.59,.014,d*.53)
        for(let i=0;i<3;i++)q.ring('brass',-.35+i*.347,.825,0,.225,.031,Math.PI/2)
        return true
      }
      if(name==='great_lighthouse'&&!group.at.y&&!group.feature&&group.asset.endsWith('.repairBench')){
        for(const s of sides)q.box('darkWood',s*w*.39,.37,0,.14,.74,d*.78)
        q.box('cedarWood',0,.784,0,w,.105,d*.94)
      }
    },
    slabDetail(q,s){
      if(name==='great_lighthouse'&&!s.y){
        // 油库入口的滴油格栅沿桶架收边，校准用的铜方位圈环绕透镜。
        for(let i=0;i<14;i++)q.box('darkWood',-3.49,.013,1.73+i*.193,2.71,.026,.173)
        for(const x of [-4.33,-2.31])q.box('copperPatina',x,.032,2.98,.08,.019,2.7)
        const lens=plan.clusters.find(c=>c.feature==='lens'&&!c.at.y)
        if(lens)q.withTransform(lens.at,()=>{
          q.cylinder('slate',0,.012,0,1.79,1.79,.024,32)
          for(const radius of [1.21,1.71])q.ring('brass',0,.031,0,radius,.021,Math.PI/2)
          for(let i=0;i<32;i++){
            const a=i*tau/32
            q.box(i%4?'bronze':'linen',1.49*Math.sin(a),.037,1.49*Math.cos(a),.051,.021,i%4?.153:.352,0,a)
          }
        })
      }
      if(name==='quayside_chandler'&&s.y===0){
        sailcloth(q,ctx)
        // 帆布从卷轴铺到裁案外，地尺与缝线同向，标出实际展开长度。
        q.withTransform({x:-2.28,z:2.03,yaw:-.087},()=>{
          for(let i=0;i<4;i++){
            const span=2.57-i*.382
            q.box('canvas',(span-2.57)*.5,.014,.78-i*.518,span,.028,.53,0,0,0,0x587e89)
            q.box('linen',(span-2.57)*.5,.034,.53-i*.518,span,.012,.035)
            q.ring('brass',span-1.43,.049,.78-i*.518,.072,.022,Math.PI/2)
          }
          q.box('linen',-1.18,.034,0,.076,.016,2.06)
        })
        q.box('brass',-3.65,.014,2.02,.192,.027,2.72)
        for(let i=0;i<19;i++)q.box('darkWood',-3.668,.031,.799+i*.132,i%3?.078:.148,.011,.023)
        for(const [x,z,yaw] of [[-.42,1.9,.17],[-.66,1.58,-.36],[-.57,1.32,1.17],[-.39,1.46,-.11]])
          q.box('canvas',x,.012,z,.27,.019,.117,0,yaw,0,yaw>0?0xc09166:0x507084)
      }
    },
    clusterDetail:landmark?(q,group,w,d)=>{
      if(cabinets.has(group.id))cabinet(q,group,w,d,cabinets.get(group.id))
    }:undefined,
    feature(q,group,w,d) {
      if(name==='great_lighthouse'&&!group.at.y&&group.workface&&group.asset.endsWith('.barrelRack')){
        // 下层油库一端为横桶，另一端是有铜箍、泵柄和放油嘴的立罐。
        for(const x of [-.344,-.059]){
          q.box('darkWood',x*w,.109,0,.65,.218,d*.895)
          for(const y of [.52,1.146]){
            q.rod('wood',[x*w,y,-.37],[x*w,y,.37],.308)
            for(const z of [-.245,.245])q.ring('castIron',x*w,y,z,.317,.031)
            q.ring('bronze',x*w,y,.365,.273,.027)
            q.cylinder('brass',x*w,y-.111,.395,.049,.044,.094,8)
          }
        }
        const x=.278*w
        q.cylinder('copperPatina',x,.624,0,.385,.385,1.248,12)
        for(const h of [.112,.979,1.239])q.ring('brass',x,h,0,.385,.04,Math.PI/2)
        q.rod('bronze',[x,1.239,0],[x,1.627,0],.071)
        q.rod('castIron',[x-.204,1.545,0],[x+.287,1.738,0],.048)
        q.rod('brass',[x,.558,.26],[x,.558,.414],.048)
        return true
      }
      if(name==='great_lighthouse'&&!group.at.y&&group.asset.endsWith('.draftTable')){
        taskLamp(q,ctx,group,w*.36,-d*.297,1.61,0xffbf76,1.5)
        return true
      }
      if(name==='great_lighthouse'&&!group.at.y&&!group.feature&&group.asset.endsWith('.repairBench')){
        taskLamp(q,ctx,group,-w*.37,-.18*d,1.84,0xffd692,1.62)
        for(const x of [-.08,.26]){
          q.cylinder('brass',w*x,.886,0,.238,.248,.089,12)
          q.cylinder('copperPatina',w*x,1.087,0,.141,.167,.316,12)
          q.ring('brass',w*x,1.247,0,.144,.024,Math.PI/2)
        }
        return true
      }
      if(name==='quayside_chandler'&&group.asset.endsWith('.displayIsland')&&group.at.x===0&&group.at.z===4){
        // 高尺与板架同时让开，三卷帆布仍压在凳上。
        q.box('wood',w*.393,.778,-d*.314,.058,1.556,.098)
        for(let i=0;i<6;i++)q.box('brass',w*.393,.796+i*.124,-d*.31,.071,.025,.109)
        return true
      }
      if(name==='quayside_chandler'&&group.asset.endsWith('.displayIsland')&&group.workface){
        taskLamp(q,ctx,group,-.437*w,-.36*d,1.54,0xffdfab,1.37)
        return true
      }
      if(name==='p.houseboat'&&!group.at.y&&group.asset.endsWith('.hearthHood')){
        taskLamp(q,ctx,group,-w*.424,-d*.387,1.48,0xffcd86,1.1)
        // 船尾炉台带隔热盖，熄炉时在盖上接缆。仍在旧炉台的底座内。
        q.box('castIron',0,.318,0,w*.924,.636,d*.903)
        q.box('bronze',0,.349,d*.454,w*.642,.354,.053)
        q.box('darkWood',0,.716,0,w,.148,d)
        for(let i=0;i<4;i++)q.ring('ropeHemp',0,.831+i*.073,0,w*.309,.046,Math.PI/2)
        q.rod('brass',[-.268,1.102,.133],[.278,1.102,-.129],.036)
        return true
      }
      if(name==='p.houseboat'&&!group.at.y&&group.asset.endsWith('.crateStack')){
        q.box('darkWood',0,.311,0,w*.78,.622,d*.81)
        q.box('cedarWood',0,.683,0,w,.128,d)
        for(let i=0;i<5;i++)q.ring('ropeHemp',0,.783+i*.062,0,w*.317,.038,Math.PI/2)
        for(const s of sides)q.cylinder('bronze',s*w*.389,.894,d*.344,.043,.057,.334,8)
        return true
      }
      if(group.feature==='lens')lanternOptics(q,ctx,group,w,d)
      else if(group.feature==='keel')keelFrame(q,ctx,group,w,d)
      else if(name==='navigation_school'&&!group.at.y&&!group.workface&&group.asset.endsWith('.scrollRack')){
        // 靠门一列只收平放的图筒，远侧留立卷架。
        if(group.at.z<plan.door.inside.z-1)return false
        return dockStation(q,ctx,group,w,d,'tubes')
      }
      else if(name==='navigation_school'&&!group.workface&&group.asset.endsWith('.draftTable')){
        return dockStation(q,ctx,group,w,d,group.at.y?'lens':group.at.x<0?'modelBoat':'sextant')
      }
      else if(islands.includes(group)){
        // 进门先看到绳结和浮子，工具、航海图和防潮油布分岛摆放。
        const stock=['coil','tarJar','sextant','floatLine','chart','seachest']
        return dockStation(q,ctx,group,w,d,stock[islands.indexOf(group)%stock.length])
      }
      else if(name==='anchor_tavern'&&group.asset.endsWith('.barrelRack')&&!group.at.y){
        // 门边酒桶只放一层，不盖住吧台一侧的客人。
        for(const u of [-1,0,1])prop(q,ctx,'cask',u*w*.32,0,0,Math.min(.61,w*.24,d*.78))
      }
      else if(name==='anchor_tavern'&&group.asset.includes('.barCounter.L.')){
        // 开敞的出酒台。背后是上层甲板的通路，两面都能看到招募板。
        const {b,c}=studio(q,ctx)
        const h=.93
        b('pitch',0,h*.5,d*.23,w*.96,h,d*.436)
        b('deck',0,h,d*.23,w,.117,d*.501)
        b('caulk',-w*.37,h*.5,-d*.242,w*.22,h,d*.48)
        b('deck',-w*.37,h,-d*.242,w*.26,.117,d*.478)
        for(const s of sides)b('brasswork',0,h-.092,d*(.23+s*.221),w*.959,.047,.04)
        prop(q,ctx,'rum',-w*.26,h+.059,d*.23,Math.min(.52,w*.19,d*.29))
        for(const x of [.03,.15,.27])c('salt',w*x,h+.137,d*.265,.086,.063,.155,9)
      }
      else return dockStation(q,ctx,group,w,d,stations.get(group.id))
      return true
    },
    upper:'ashportFloorDeck',window:palette==='chapel'?'stainedWindow':'glassWindow',
    remap:{granite:'ashportTarGranite',wood:'ashportFloorDeck',zincRoof:'ashportRoofZinc',gold:'brass'}})
  commonCityFurniture(k,ctx)
  if(!landmark)return true
  // 保留灯塔检修柜与干坞工具柜，跟随原有夹层和灯位。
  if(name==='great_lighthouse')lighthouseRail(k,ctx)
  return true
}

export function build(k,ctx) {
  const name=slug(ctx),profile=rooms[name]
  if(!profile)return false
  const {palette,zones}=profile
  if(ctx.room?.planV4)return harborRoom(k,ctx,name,palette,zones[0]?.item)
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
