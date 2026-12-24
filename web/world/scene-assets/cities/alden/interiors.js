import {assembleCityRoom,commonCityFurniture,roomVisible,taskLamp,furnishingBays,furnishingExclusions} from '../../building.js'
import {studio,sides,tau,slug,lamplit} from './materials.js'
import {props,tradeBadge,prop} from './props.js'
import {modelSpec} from '../../models.js'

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
  'cathedral': address('sun',14,null,[
    ['献烛台','vigil',1,-15,0,0,'E'], ['中殿圣坛','reliquary',0,-3,0,13,'N'],
    ['圣歌席','codex',4,6,3,-13,'S'], ['东翼抄经廊','archive',2,12,0,-3,'E'],
    ['晨祷礼拜室','altar',3,0,0,-13,'S'], ['钟绳间','chimes',5,-9,3,-13,'S']
  ]),
  'forbidden_vault': address('crypt',13,null,[
    ['借阅册','codex',0,-3,0,2,'S'], ['检印桌','seal',1,-8,0,-12,'S'],
    ['钥匙柜','keys',5,6,3,-12,'S'], ['孤本架','archive',7,-3,-3,-4,'S'],
    ['远征卷宗','deed',9,0,-6,-12,'S'], ['铅封铁箱','strongbox',11,-3,-9,-4,'S'],
    ['卷轴修补室','quill',2,7,0,-12,'S'], ['黄铜门厅','reception',3,-6,0,6,'S'],
    ['值宿室','daybed',4,7,0,6,'S'], ['封蜡室','seal',6,-8,3,-12,'S'],
    ['羊皮卷室','archive',8,0,-3,-12,'S'], ['行军图室','starGlobe',10,-3,-6,6,'S'],
    ['秘典密室','reliquary',12,0,-9,-12,'S']
  ]),
  'inquisition_office': address('law',14,null,[
    ['告示板','bounty',0,-3,0,4,'N'], ['证词台','deed',1,-2,0,-13,'S'],
    ['授印柜','seal',3,-6,3,-13,'S'], ['门厅','reception',2,-3,0,6,'S'],
    ['阁间','archive',4,7,3,-13,'S']
  ]),
  'solar_academy': address('sky',14,null,[
    ['入学册','quill',0,-8,0,3,'E'], ['日轨演示桌','orrery',1,-13,0,-9,'E'],
    ['阅卷席','codex',7,-6,3,-13,'S'], ['书库','archive',2,-13,0,0,'E'],
    ['研修室','anatomy.t2',3,-13,0,8,'E'], ['备课间','slateBoard',4,10,0,-6,'E'],
    ['教员室','starGlobe',5,13,0,0,'W'], ['档案室','archive',6,10,0,6,'E'],
    ['阁间','copybooks',8,7,3,-13,'S']
  ]),
  'literacy_hall': address('ink',10,'shellGuild',[
    ['讲堂','slateBoard',0,-3,0,2,'S'], ['演习室','codex',1,-6,0,-9,'S'],
    ['楼上正厅','copybooks',6,4,3,-9,'S'], ['书库','archive',2,6,0,-9,'S'],
    ['研修室','quill',3,-8,0,9,'N'], ['门厅','reception',4,-3,0,7,'E'],
    ['教员室','refectory',5,8,0,9,'N'], ['阁间','shadeLamp',7,-7,3,-9,'S']
  ]),
  'church_canteen': address('wheat',14,null,[
    ['兑粥口','cauldron',0,-3,0,13,'N'], ['分盏长桌','loaves',1,-10,0,-13,'S'],
    ['寝铺','daybed',4,-7,3,-13,'S'], ['雅座','refectory',2,0,0,-13,'S'],
    ['备餐间','hearth',3,10,0,-13,'S'], ['阁间','roll',5,8,3,-13,'S']
  ]),
  'long_table': address('wheat',12,'shellTavern',[
    ['食厅','porridge',0,-3,0,2,'S'], ['后厨','hearth',1,7,0,-5,'E'],
    ['楼上正厅','refectory',6,-4,3,-11,'S'], ['雅座','loaves',2,7,0,5,'E'],
    ['备餐间','cauldron',3,-6,0,-11,'S'], ['酒窖','tap',4,1,0,-9,'E'],
    ['门厅','reception',5,-3,0,6,'S'], ['阁间','flourBag',7,3,3,-10,'E']
  ]),
  'mercy_hospital': address('mint',11,null,[
    ['接诊处','consultation',0,-3,0,2,'S'], ['换药床','wardBed',1,-12,0,-7,'E'],
    ['病床','daybed',6,5,3,-10,'S'], ['病房','wardBed',2,-10,0,-2,'S'],
    ['药局','apothecary',3,-12,0,7,'E'], ['消毒间','washstand',4,-4,0,-10,'S'],
    ['静养室','daybed',5,6,0,-10,'S'], ['阁间','syrup',7,-7,3,-10,'S']
  ]),
  'notary_house': address('law',11,null,[
    ['案卷柜','archive',0,-3,0,2,'S'], ['黄铜天平','scale',1,-2,0,-10,'S'],
    ['见证席','seal',3,-7,3,-10,'S'], ['门厅','reception',2,-3,0,6,'S'],
    ['阁间','deed',4,8,3,-10,'S']
  ]),
  'counting_house': address('law',11,'shellBank',[
    ['接待厅','scale',0,-3,0,4,'N'], ['办事间','strongbox',1,-6,0,-10,'S'],
    ['楼上正厅','deed',5,-5,3,-10,'S'], ['会客室','refectory',2,6,0,-10,'S'],
    ['档案室','archive',3,-8,0,10,'N'], ['门厅','reception',4,4,0,6,'S'],
    ['阁间','keys',6,6,3,-10,'S']
  ]),
  'manor_council': address('sun',12,'shellOffice',[
    ['接待厅','ballots',0,-3,0,4,'N'], ['办事间','deed',1,-2,0,-11,'S'],
    ['楼上正厅','refectory',3,-5,3,-11,'S'], ['门厅','reception',2,-3,0,6,'S'],
    ['阁间','archive',4,7,3,-11,'S']
  ]),
  'goldleaf_cafe': address('cafe',14,null,[
    ['点单台','grinder',0,-3,0,4,'N'], ['热饮桌','coffee',1,-8,0,-13,'S'],
    ['靠窗雅座','gateau',6,-7,3,-13,'S'], ['雅座','refectory',2,8,0,-13,'S'],
    ['备餐间','hearth',3,-13,0,6,'S'], ['门厅','reception',4,-3,0,9,'E'],
    ['储粮间','flourBag',5,7,0,6,'S'], ['阁间','gramophone',7,8,3,-13,'S']
  ]),
  'oldrecipe_patisserie': address('cafe',6,'shellShop',[
    ['前店','gateau',0,5,0,0,'W'], ['后坊','hearth',1,-5,0,0,'E']
  ]),
  'sheaf_tavern': address('malt',14,null,[
    ['委托板','bounty',0,-3,0,2,'S'], ['酒桶','tap',1,-14,0,-7,'E'],
    ['领薪席','chips',6,6,3,-13,'S'], ['雅座','tankards',2,-14,0,7,'E'],
    ['备餐间','hearth',3,11,0,-6,'E'], ['酒窖','flourBag',4,11,0,6,'E'],
    ['门厅','reception',5,-3,0,6,'S'], ['阁间','cards',7,-8,3,-13,'S']
  ]),
  'wheatlamp_inn': address('wheat',12,null,[
    ['领匙台','keys',0,-3,0,2,'S'], ['寄存柜','folioCase',1,-14,0,-6,'E'],
    ['客床','daybed',6,-6,3,-11,'S'], ['客房','daybed',2,-14,0,6,'E'],
    ['汤间','cedarBath',3,11,0,-5,'E'], ['茶室','coffee',4,11,0,5,'E'],
    ['门厅','reception',5,-3,0,6,'S'], ['客舍','cot',7,8,3,-11,'S']
  ]),
  'wheat_morning_press': address('ink',5,'shellPress',[
    ['发行厅','quill',0,2,0,0,'S'], ['排印间','copybooks',1,0,0,-4,'S']
  ]),
  'post_office': address('rail',10,'shellPost',[
    ['候行厅','tickets',0,-3,0,2,'S'], ['检票间','punch',1,6,0,-3,'E'],
    ['楼上正厅','archive',4,-4,3,-9,'S'], ['调度室','stationClock',2,-6,0,-9,'S'],
    ['托运间','scale',3,2,0,-9,'S'], ['阁间','folioCase',5,6,3,-9,'S']
  ]),
  'rail_station': address('rail',13,null,[
    ['售票窗','tickets',0,-3,0,12,'N'], ['行李秤','scale',1,-10,0,-12,'S'],
    ['候车钟','stationClock',4,-6,3,-12,'S'], ['调度室','switchLever',2,0,0,-12,'S'],
    ['托运间','folioCase',3,9,0,-12,'S'], ['阁间','railWheel',5,8,3,-12,'S']
  ]),
  'old_station': address('crypt',12,null,[
    ['检票钳','punch',0,-3,0,2,'S'], ['排水井口','grate',1,8,0,-3,'E'],
    ['旧站钟','stationClock',4,-5,3,-11,'S'], ['会客室','refectory',2,-7,0,-11,'S'],
    ['档案室','archive',3,3,0,-11,'S'], ['阁间','railWheel',5,7,3,-11,'S']
  ]),
  'hunters_guild': address('hunt',11,null,[
    ['悬赏栏','bounty',0,3,0,2,'S'], ['猎具架','hunterRack',1,-12,0,-7,'E'],
    ['领队席','lantern',7,-5,3,-10,'S'], ['会客室','trap',2,-12,0,0,'E'],
    ['档案室','archive',3,-12,0,7,'E'], ['议事间','refectory',4,12,0,-7,'W'],
    ['值班室','daybed',5,12,0,0,'W'], ['文印间','seal',6,12,0,7,'W'],
    ['阁间','strongbox',8,7,3,-10,'S']
  ]),
  'gate_armory': address('hunt',6,'shellShop',[
    ['前店','hunterRack',0,-7,0,0,'E'], ['后坊','trap',1,3,0,0,'E']
  ]),
  'lamp_chandler': address('wheat',7,'shellShop',[
    ['前店','lantern',0,-7,0,0,'E'], ['后坊','candelabra',1,3,0,0,'E']
  ]),
  'great_windmill': address('mill',12,'shellWorkshop',[
    ['工场','millstone',0,3,0,4,'N'], ['装配间','spindle',1,-11,0,0,'E'],
    ['楼上正厅','sheaf',5,4,3,-11,'S'], ['门厅','reception',2,-3,0,6,'S'],
    ['检修间','railWheel',3,8,0,11,'N'], ['制图室','deed',4,2,0,-11,'S'],
    ['阁间','flourBag',6,-7,3,-11,'S']
  ]),
  'steam_flourmill': address('rail',10,'shellWorkshop',[
    ['工场','flourBag',0,-3,0,2,'S'], ['装配间','millstone',1,-12,0,-5,'E'],
    ['楼上正厅','scale',5,5,3,-9,'S'], ['原料库','sheaf',2,-12,0,5,'E'],
    ['门厅','reception',3,-3,0,6,'S'], ['制图室','deed',4,6,0,6,'S'],
    ['阁间','stove',6,-7,3,-9,'S']
  ]),
  'harvest_lottery': address('cafe',11,null,[
    ['选号牌','tickets',0,-3,0,2,'S'], ['摇奖箱','drawDrum',1,-8,0,-10,'S'],
    ['兑奖台','ballots',6,-6,3,-10,'S'], ['私局','casinoTable.t2',2,7,0,-10,'S'],
    ['兑付间','chips',3,-12,0,6,'S'], ['门厅','reception',4,-3,0,8,'E'],
    ['观局席','refectory',5,7,0,6,'S'], ['阁间','crown',7,8,3,-10,'S']
  ]),
  'manor_card_room': address('law',11,null,[
    ['领筹码柜','chips',0,-3,0,4,'N'], ['牌桌','cards',1,-8,0,-10,'S'],
    ['观局席','crown',6,-6,3,-10,'S'], ['私局','casinoTable.t2',2,7,0,-10,'S'],
    ['兑付间','ballots',3,-12,0,6,'S'], ['门厅','reception',4,-3,0,8,'E'],
    ['观局席','refectory',5,7,0,6,'S'], ['阁间','roulette.t2',7,8,3,-10,'S']
  ]),
  'harvest_stage': address('malt',10,'shellTavern',[
    ['演艺厅','gramophone',0,-3,0,9,'N'], ['后台','carvedScreen',1,-12,0,-5,'E'],
    ['楼上正厅','gramophone',6,5,3,-9,'S'], ['包厢','tankards',2,-12,0,5,'E'],
    ['道具间','hat',3,9,0,-4,'E'], ['排演厅','slateBoard',4,9,0,4,'E'],
    ['化妆间','washstand',5,0,0,-9,'S'], ['阁间','crown',7,-7,3,-9,'S']
  ]),
  'public_bath': address('mint',11,'shellTavern',[
    ['汤堂','cedarBath',0,-7,0,3,'E'], ['更衣间','carvedScreen',1,-12,0,-7,'E'],
    ['楼上正厅','washstand',7,-5,3,-10,'S'], ['茶憩间','coffee',2,-12,0,0,'E'],
    ['蒸室','hearth',3,-12,0,7,'E'], ['浴衣间','roll',4,12,0,-7,'W'],
    ['司水间','wash',5,12,0,0,'W'], ['花汤间','cedarBath',6,12,0,7,'W'],
    ['阁间','herbs',8,7,3,-10,'S']
  ]),
  'silk_tailor': address('cafe',7,'shellShop',[
    ['前店','hat',0,-1,0,-5,'E'], ['后坊','spindle',1,-5,0,0,'E']
  ]),
  'brass_scrivener': address('law',7,'shellOffice',[
    ['接待厅','deed',0,-5,0,0,'E'], ['办事间','quill',1,3,0,0,'E']
  ]),
  'sun_scriptorium': address('sun',11,'shellGuild',[
    ['阅览厅','codex',0,-3,0,2,'S'], ['校勘室','quill',1,-6,0,-10,'S'],
    ['楼上正厅','starGlobe',5,4,3,-10,'S'], ['借阅处','archive',2,6,0,-10,'S'],
    ['门厅','reception',3,-4,0,6,'S'], ['装订室','copybooks',4,8,0,10,'N'],
    ['阁间','candle',6,-7,3,-10,'S']
  ]),
  'scholar_teahouse': address('ink',5,'shellTavern',[
    ['食厅','coffee',0,2,0,0,'S'], ['后厨','hearth',1,0,0,-4,'S']
  ]),
  'copper_bakery': address('wheat',5,'shellShop',[
    ['前店','loaves',0,-2,0,0,'S'], ['后坊','stove',1,0,0,-4,'S']
  ]),
  'grain_weighhouse': address('mill',11,'shellWarehouse',[
    ['工场','scale',0,-3,0,10,'N'], ['装配间','millstone',1,6,0,-3,'E'],
    ['楼上正厅','deed',4,-4,3,-10,'S'], ['原料库','flourBag',2,-6,0,-10,'S'],
    ['检修间','railWheel',3,1,0,-8,'E'], ['阁间','sheaf',5,6,3,-10,'S']
  ]),
  'millers_taproom': address('malt',7,'shellTavern',[
    ['食厅','tankards',0,-1,0,-3,'E'], ['后厨','tap',1,-5,0,0,'E']
  ]),
  'canvas_sailmaker': address('mill',7,'shellWorkshop',[
    ['工场','spindle',0,-2,0,0,'S'], ['装配间','roll',1,0,0,-6,'S']
  ]),
  'wheat_granary': address('mill',12,'shellWarehouse',[
    ['工场','flourBag',0,-3,0,2,'S'], ['装配间','scale',1,-8,0,-11,'S'],
    ['楼上正厅','archive',4,4,3,-11,'S'], ['原料库','sheaf',2,0,0,-11,'S'],
    ['检修间','millstone',3,7,0,-11,'S'], ['阁间','lantern',5,-9,3,-8,'E']
  ]),
  'field_teahouse': address('wheat',6,'shellTavern',[
    ['食厅','porridge',0,6,0,0,'W'], ['后厨','cauldron',1,-6,0,0,'E']
  ]),
  'plow_smithy': address('rail',7,'shellWorkshop',[
    ['工场','hearth',0,-7,0,0,'E'], ['装配间','hunterRack',1,3,0,-2,'E']
  ]),
  'freight_office': address('rail',6,'shellOffice',[
    ['接待厅','tickets',0,-2,0,0,'S'], ['办事间','scale',1,0,0,-5,'S']
  ]),
  'drain_watchhouse': address('hunt',7,'shellGuild',[
    ['接待厅','lantern',0,-7,0,0,'E'], ['办事间','switchLever',1,3,0,2,'E']
  ]),
  'old_oil_kiosk': address('malt',7,'shellShop',[
    ['前店','lantern',0,-5,0,0,'E'], ['后坊','syrup',1,3,0,0,'E']
  ]),
  'west_gate_stables': address('hunt',10,'shellWarehouse',[
    ['马栏','sheaf',0,0,0,-9,'S'], ['寄存间','folioCase',1,-12,0,-5,'E'],
    ['草料阁','sheaf',6,-5,3,-9,'S'], ['马具架','hunterRack',2,-12,0,5,'E'],
    ['饮水槽','washstand',3,9,0,-4,'E'], ['饲料间','flourBag',4,9,0,4,'E'],
    ['门厅','bounty',5,-3,0,6,'S'], ['毡毯架','roll',7,7,3,-9,'S']
  ]),
  'p.dorm_bunk': address('ink',11,null,[
    ['会客厅','roll',0,-3,0,2,'S'], ['起居间','wash',1,-6,0,-10,'S'],
    ['卧房','cot',6,4,3,-10,'S'], ['书斋','copybooks',2,6,0,-10,'S'],
    ['膳间','porridge',3,-8,0,10,'N'], ['门厅','keys',4,-3,0,8,'E'],
    ['衣帽间','carvedScreen',5,8,0,10,'N'], ['藏书间','archive',7,-7,3,-10,'S']
  ]),
  'p.brick_flat': address('malt',11,null,[
    ['会客厅','coffee',0,-3,0,2,'S'], ['起居间','stove',1,-2,0,-10,'S'],
    ['卧房','daybed',3,-5,3,-10,'S'], ['门厅','reception',2,-3,0,6,'S'],
    ['藏书间','archive',4,7,3,-10,'S']
  ]),
  'p.mill_cottage': address('mill',10,null,[
    ['会客厅','millstone',0,3,0,2,'S'], ['起居间','tankards',1,-12,0,0,'E'],
    ['卧房','daybed',5,5,3,-9,'S'], ['门厅','sheaf',2,-3,0,6,'S'],
    ['膳间','loaves',3,6,0,6,'S'], ['客房','cot',4,2,0,-9,'S'],
    ['藏书间','archive',6,-7,3,-9,'S']
  ]),
  'p.bread_rowhouse': address('wheat',11,null,[
    ['会客厅','loaves',0,3,0,2,'S'], ['起居间','spindle',1,-11,0,-3,'E'],
    ['卧房','daybed',6,-5,3,-10,'S'], ['书斋','archive',2,-11,0,5,'E'],
    ['膳间','gateau',3,8,0,-4,'E'], ['客房','cot',4,8,0,4,'E'],
    ['门厅','reception',5,-3,0,6,'S'], ['藏书间','copybooks',7,6,3,-10,'S']
  ]),
  'p.manor_house': address('sun',14,null,[
    ['会客厅','gramophone',0,-3,0,2,'S'], ['起居间','refectory',1,9,0,-12,'E'],
    ['卧房','daybed',6,-1,3,-13,'S'], ['书斋','deed',2,9,0,6,'E'],
    ['膳间','coffee',3,-7,0,-13,'S'], ['客房','daybed',4,1,0,-10,'E'],
    ['门厅','reception',5,-3,0,6,'S'], ['藏书间','archive',7,3,3,-5,'E']
  ])
}
export const plan=id=>rooms[id]

// 白日教区按建筑用途选石料、木作和织物。GLB 的 remap 只接受套件材质名。
const finishes={
  sun:['stone','marble','marble','sandstone','gold',0xb2403d],
  crypt:['gothic','slate','granite','basalt','bronze',0x624262],
  sky:['stone','marble','plaster','sandstone','gold',0x40719c],
  law:['stone','herringbone','marble','darkWood','brass',0x8d3148],
  mint:['stone','marble','plaster','marble','copperPatina',0x568e85],
  wheat:['timber','wood','plaster','cedarWood','brass',0xd38537],
  cafe:['timber','herringbone','wallpaper','wood','gold',0x648360],
  ink:['stone','wood','stone','darkWood','brass',0x426b77],
  malt:['timber','herringbone','brick','darkWood','copper',0x90363e],
  rail:['stone','slate','brick','iron','brass',0x397271],
  mill:['timber','wood','stone','darkWood','bronze',0xc59659],
  hunt:['timber','slate','stone','darkWood','iron',0x834961]
}

// 原道具以底心为轴。深度较大的磨盘、星仪和留声机分别收进台面，
// 细件保留原有比例，成组摆放。柜体和落地件都在工作面投影内。
const displays={
  punch:[.84,.88],grate:[.04,.58],cot:[0,1],orrery:[.87,.57],sheaf:[0,.94],
  loaves:[.8,1],scale:[.86,.88],codex:[.84,.79],seal:[.92,1],candle:[.92,.96],
  reliquary:[.88,1],folioCase:[.15,.93],quill:[.87,.9],starGlobe:[.36,.9],
  slateBoard:[0,.97],copybooks:[.84,.9],cauldron:[.33,.58],porridge:[.83,1],
  roll:[.36,1],syrup:[.87,1],herbs:[.3,.98],millstone:[.5,.68],grinder:[.77,.95],
  coffee:[.8,1],gateau:[.87,.78],tap:[.62,.71,-.1],tankards:[.84,1],
  bounty:[0,.96],keys:[.61,1],stationClock:[0,.8],tickets:[.77,.91,-.1],
  switchLever:[.14,1],railWheel:[.48,1],lantern:[.69,1],trap:[.64,.73],
  hunterRack:[0,1],drawDrum:[.46,.69],ballots:[.54,1],cards:[.81,1],
  chips:[.87,1],crown:[.92,.72],wash:[.48,.74],stove:[0,.92],flourBag:[0,.88],
  spindle:[0,.91],gramophone:[.8,.71,.19],deed:[.89,.87,-.04],hat:[.93,.7]
}
function station(k,ctx,p,{w,d,fit},item) {
  const art=studio(k,ctx),{b,c,o,at}=art
  const put=(id,x,y,z,size)=>at(x,y,z,()=>props[id](art),0,size)
  const base=(h,top='oak')=>{
    if(!h)return
    if(h<.16){b(top,0,h/2,0,2.25,h,1.16);return}
    b(p.trim,0,h*.48,0,2.08,h*.96,1)
    b(top,0,h-.046,0,2.25,.092,1.16)
    b(p.metal,0,h-.125,.508,2.09,.042,.038)
    if(h>.48)for(const side of sides) {
      b('dado',side*.514,h*.43,.508,.884,h*.62,.042)
      c('gilt',side*.514,h*.57,.559,.041,.053,.069,8)
    }
  }
  if(!displays[item]&&!['vigil','chimes','strongbox'].includes(item))
    return fit('interior.'+item)
  k.withTransform({scale:[Math.min(1,w/2.32),1,Math.min(1,d/1.2)]},()=>{
    if(item==='vigil') {
      base(.72,'chalk')
      for(let i=-3;i<=3;i++)put('candle',i*.289,.72,.095*Math.cos(i),.74-.1*Math.abs(i))
    } else if(item==='chimes') {
      for(const side of sides)b('ink',side*1.03,1.11,0,.14,2.22,.43)
      b('oak',0,2.22,0,2.21,.15,.46)
      for(let i=-2;i<=2;i++){
        const y=1.56-i*.153
        c('harvest',i*.38,(y+2.17)/2,0,.029,.029,2.17-y)
        c('gilt',i*.38,y,0,.081,.178,.32)
        o('bronze',i*.38,y-.16,0,.173,.021,Math.PI/2)
      }
    } else if(item==='strongbox'){
      base(.37,'iron')
      put('folioCase',0,.37,0,.95)
      put('seal',0,1.19,.03,.58)
    } else {
      const [top,size,z=0]=displays[item]
      base(top,p.palette==='mint'||p.palette==='sun'?'ivory':'oak')
      if(item==='coffee'||item==='lantern'||item==='flourBag'){
        for(const u of sides)put(item,u*.559,top+(item==='flourBag'?.091:0),z,size*(u===1?.83:1))
      } else if(item==='quill'||item==='seal'){
        put('deed',-.32,top,0,.64)
        put(item,.65,top,0,size*.8)
      } else if(item==='cauldron'||item==='trap'||item==='railWheel'||item==='hat'){
        const offset={cauldron:-.11,trap:-.065,railWheel:.051,hat:-.043}[item]
        put(item,0,top+offset*size,z,size)
      } else put(item,0,top+({spindle:.032,roll:.03,codex:.013,tickets:.005,switchLever:.006,ballots:.01,gramophone:.004,deed:.006,gateau:-.015}[item]??0),z,size)
    }
  })
  return true
}

// 大教堂中殿两侧，沿翼墙上缘起券，在夹层前沿收头。彩窗下缘高于门楣。
// 侧面透入斜光，前景不横跨视线。太阳学院改用刻度环和行星轨道。
function clerestory(k,ctx,p,area) {
  const {b,s,o,r,at,light}=studio(k,ctx)
  const start=Math.max(area.z0,ctx.room.surfaces.find(f=>f.floor===1)?.z1??area.z0)+.18
  const span=area.z1-start-.18,n=Math.floor(span/4)
  if(n<1)return
  const step=span/n,academy=p.palette==='sky'
  for(const side of sides) {
    const x=side===1?area.x1:area.x0
    if(!ctx.room.partitions.some(w=>!w.floor&&w.axis==='z'&&w.at===x&&w.start<=start&&w.end>=area.z1))continue
    for(let i=0;i<n;i++) {
      const z=start+(i+.5)*step
      at(x,2.7,z,()=>{
        b('chalk',0,.087,0,step,.174,.36)
        b('gilt',0,.19,0,step,.035,.39)
        const radius=step/2-.14
        for(const u of sides){
          const edge=u*radius
          b('ivory',edge,.68,0,.18,1.36,.23)
          b('gilt',edge,.63,.123,.04,1.26,.035)
          b('honey',edge,1.32,0,.27,.18,.32)
        }
        const point=a=>[radius*Math.cos(a),1.37+1.41*Math.sin(a),0]
        for(let j=0;j<12;j++)r('chalk',point(j*Math.PI/12),point((j+1)*Math.PI/12),.094)
        o('bronze',0,1.35,0,1.035,.084)
        if(academy){
          for(let j=0;j<3;j++){
            const a=i*1.7+j*2.3,t=.39+.245*j
            o('gilt',0,1.35,.04,t,.026)
            s(j===0?'gilt':j===1?'patina':'berry',Math.cos(a)*t,1.35+Math.sin(a)*t,.087,.107)
          }
        } else {
          s('sky',0,1.35,0,1.01,1.01,.04)
          for(let j=0;j<12;j++){
            const a=j*tau/12
            b(j%3===0?'wine':j%3===1?'patina':'saffron',.633*Math.sin(a),1.35+.633*Math.cos(a),.068,.213,.551,.043,0,0,-a)
            s('sun',.914*Math.sin(a),1.35+.914*Math.cos(a),.103,.058)
          }
          o('gilt',0,1.35,.081,.326,.05)
        }
        s('sun',0,1.35,.087,.235,.235,.126)
      },-side*Math.PI/2)
      if(i>0)ribs(k,ctx,p,x,z-step/2,side)
      if(i===Math.floor(n/2))light('rose.'+side,[x-side*.21,4.05,z],lamplit(ctx)?0xacc7ff:0xffdf97,
        .9,10,0,1,{kind:'window',direction:[-side*1.32,-1,.32],shaft:true,pool:3.1})
    }
  }
}

// 门额徽章朝向通道，配色区分医务、学术和教会。地库的铅封一道比一道多。
function plaques(k,ctx,p,floor) {
  if(!ctx.lod)return
  const {at,b,o,s}=studio(k,ctx)
  for(const wall of ctx.room.partitions)if(wall.floor===floor){
    const along=wall.axis==='x'
    for(const {center} of wall.openings) {
      const x=along?center:wall.at,z=along?wall.at:center
      at(x,wall.y+wall.height-.174,z,()=>{
        for(const u of sides){
          const face=u*.208
          b('ink',0,0,face,1.05,.337,.062)
          for(const v of sides)b('gilt',0,v*.15,face*1.16,1.08,.021,.023)
          if(p.palette==='mint'){
            for(const a of [0,Math.PI/2])b('patina',0,0,u*.26,.257,.079,.037,0,0,a)
          } else if(floor<0) {
            for(let i=0;i< -floor;i++)s('berry',(i+(floor+1)/2)*.28,0,u*.246,.109,.109,.046)
          } else {
            o(p.metal,0,0,u*.262,.126,.024)
            s('sun',0,0,u*.266,.067,.067,.031)
            for(const side of sides)b('gilt',side*.319,0,u*.264,.132,.132,.03,0,0,Math.PI/4)
          }
        }
      },along?0:Math.PI/2)
    }
  }
}

// 编目、封印、禁藏依次深入。立件仅取实墙边未占用的半米窄跨，
// 转梯之间的空地使用齐平嵌饰，保留面向楼梯和档案柜的完整视线。
function vaultBays(k,ctx,area) {
  const art=studio(k,ctx),{b,s,o,r,at}=art
  const level=-area.floor,main=area.theme==='cellar'
  const bays=furnishingBays(ctx.room,area,2.64)
  const display=(name,x,y,size)=>at(x,y,0,()=>props[name](art),0,size)
  const candle=(x,y)=>k.hasModel('interior.candelabra')
    ?k.addModel('interior.candelabra',{x,y,scale:.81,lights:false})
    :display('candle',x,y,.63)
  function catalogue(){
    for(const u of sides){
      b('oak',u*.99,.42,0,.22,.84,.38)
      b('gilt',u*.99,.14,0,.28,.1,.42)
    }
    b('ink',0,.85,0,2.56,.12,.47)
    b('gilt',0,.86,.224,2.54,.026,.026)
    display('codex',-.18,.915,.38)
    display('quill',.3,.915,.48)
    display('deed',.87,.915,.29)
    candle(-.93,.91)
    // 号签和木格抽斗
    for(let j=-2;j<=2;j++){
      b('oak',j*.33,.65,0,.304,.24,.41)
      b('gilt',j*.33,.65,.21,.113,.064,.028)
    }
  }
  function stacks(){
    for(const u of sides){
      b('shadowStone',u*1.14,1.19,0,.236,2.38,.396)
      for(const y of [.17,2.26])b('chalk',u*1.14,y,0,.335,.194,.456)
    }
    b('ashlar',0,2.45,0,2.61,.16,.461)
    if(k.hasModel('interior.archive'))
      k.addModel('interior.archive',{w:1.93,h:2.34,d:.423,lights:false})
    else k.add('bookcase',{w:1.92,h:2.32,d:.432})
  }
  function sealed(grille){
    b('ink',0,1.11,-.172,2.38,2.21,.114)
    for(const x of [-1.18,0,1.18])b('ironwork',x,1.14,0,.11,2.28,.43)
    for(let j=0;j<5;j++){
      const y=.144+j*.524
      b('oak',0,y,0,2.47,.086,.366)
      if(j===4)break
      for(const u of sides)for(let i=0;i<3;i++){
        const x=u*(.25+i*.33)
        r((i+j)%2?'linen':'parchment',[x,y+.205,-.11],[x,y+.205,.132],.131)
        s('wine',x,y+.205,.134,.069,.069,.025)
      }
    }
    for(const y of [.11,1.13,2.24])b('ironwork',0,y,.18,2.55,.096,.066)
    if(grille)for(let j=-5;j<=5;j++)b('iron',j*.206,1.15,.197,.038,2.2,.037)
    b('gilt',0,1.13,.205,.31,.31,.024,0,0,Math.PI/4)
    s('berry',0,1.13,.219,.148,.148,.019)
  }
  function ironCoffers(){
    for(const u of sides){
      const x=u*.635
      b('iron',x,.413,0,1.177,.786,.364)
      b('ironwork',x,.822,0,1.214,.144,.425)
      for(const v of sides)b('bronze',x+v*.412,.46,0,.074,.92,.439)
      for(let i=-5;i<=5;i++){
        const y=.424+i*i*.016
        o(i%2?'oldRail':'gilt',x+i*.104,y,.202,.061,.017,0,i%2?.28:0)
      }
      b('gilt',x,.622,.204,.172,.312,.047)
      s('berry',x,.599,.216,.103,.093,.023)
    }
  }
  function shrine(){
    b('ashlar',0,.42,0,2.23,.84,.368)
    b('ink',0,.876,0,2.57,.15,.467)
    b('wine',0,.616,.193,.714,.683,.038)
    o('gilt',0,.554,.212,.196,.022)
    display('reliquary',0,.956,.447)
    for(const u of sides)candle(.94*u,.955)
  }
  if(main&&level!==2){
    // 南侧半高护栏前只排低案或箱笼，面向返梯的镜头也能看到编目区和内库。
    const rail=furnishingBays(ctx.room,area,2.64,true).filter(v=>v.outer&&v.edge==='z1')
    for(const bay of rail)k.withTransform(bay,level===1?catalogue:ironCoffers)
  }
  const count=new Map()
  for(const bay of bays){
    const n=count.get(bay.edge)??0
    if(n>=(main?4:2))continue
    count.set(bay.edge,n+1)
    k.withTransform(bay,()=>{
      if(level===1)(n%2===0?catalogue:stacks)()
      else if(level===2)sealed(n%2===0)
      else if(n===1||!bay.outer)shrine()
      else ironCoffers()
    })
  }
}

// 两侧馆藏索引做成嵌地的铜框夹层，玻璃盖板与门槛厚度相近。
// 取位服从实际梯型和操作面；避开正中通道及其纹章，不添加脚点阻挡。
function vaultCases(k,ctx,area) {
  const {at,b,o}=studio(k,ctx),holes=furnishingExclusions(ctx.room,area)
  const level=-area.floor,mid=(area.z0+area.z1)/2
  for(const side of sides){
    for(let i=-1;i<=1;i++){
      if(level===1&&i===0)continue
      const z=mid+i*4.16
      const offset=Math.abs(z)>6?8.35:5.78
      const x=side<0?area.x0+offset:area.x1-offset
      if(holes.some(a=>x+1.37>a.x0&&x-1.37<a.x1&&z+1.94>a.z0&&z-1.94<a.z1))continue
      at(x,area.y+.007,z,()=>{
        b('ink',0,0,0,2.66,.009,3.72)
        for(const u of sides){
          b('bronze',u*1.29,.007,0,.062,.009,3.72)
          b('bronze',0,.007,u*1.81,2.61,.009,.072)
          for(const v of sides)b('gilt',u*1.19,.013,v*1.72,.126,.007,.126,0,Math.PI/4)
        }
        if(level===1){
          // 编目摹本与红签，分栏陈列在铜框下。
          for(const u of sides)for(let j=-1;j<=1;j++){
            b('parchment',u*.56,.009,j*1.07,.96,.006,.941)
            for(let n=-2;n<=2;n++)b('ink',u*.56,.014,j*1.07+n*.115,.67,.003,.031)
            b('wine',u*.56+.26,.017,j*1.07+.32,.14,.003,.21)
          }
          k.box('glass',0,.023,0,2.47,.004,3.5,0,0,0,0x966744)
        }else if(level===2){
          // 铁箅下面的巡检铜管，中央以红蜡锁住。
          for(const u of sides)b('patina',u*.58,.008,0,.45,.006,3.52)
          for(let j=-6;j<=6;j++)b('ironwork',0,.017,j*.27,2.5,.022,.085)
          b('bronze',0,.02,0,.092,.019,3.52)
          b('gilt',0,.03,0,.46,.009,.46,0,Math.PI/4)
          b('berry',0,.037,0,.318,.006,.318,0,Math.PI/4)
        }else{
          b('ashlar',0,.007,0,2.47,.006,3.48)
          b('wine',0,.012,0,.84,.005,3.48)
          for(const u of sides)at(0,0,0,()=>{
            for(let j=-8;j<=8;j++)o(j%2?'iron':'bronze',0,.025,j*.225,.138,.023,Math.PI/2)
          },u*.608)
          b('gilt',0,.037,0,.66,.021,.66,0,Math.PI/4)
          b('ink',0,.05,0,.49,.007,.49,0,Math.PI/4)
        }
      })
    }
  }
}

function vaultSeal(k,ctx,area,center,radius){
  if(area.floor>=0)return false
  const {b,o,at}=studio(k,ctx),depth=-area.floor
  at(center.x,center.y,center.z,()=>{
    const r=radius*.88
    if(depth===1){
      b('parquet',0,.003,0,r*1.56,.009,r*1.43)
      for(const u of sides){
        b('gilt',0,.009,u*r*.664,r*1.48,.004,.048)
        b('gilt',u*r*.726,.009,0,.048,.004,r*1.34)
      }
      for(let i=-2;i<=2;i++)b('ink',i*r*.244,.008,0,.063,.006,r*1.18)
    }else{
      for(const t of [.48,.94,1])o(depth===2?'patina':'gilt',0,.016,0,r*t,.023,Math.PI/2)
      for(let i=0;i<8;i++)at(0,0,0,()=>{
        b(depth===2?'ironwork':'wine',0,.011,r*.67,.16,.01,r*.8,0,Math.PI/7)
        b('gilt',0,.021,r*.8,.197,.007,.197,0,Math.PI/4)
      },tau*i/8)
      b(depth===2?'patina':'wine',0,.014,0,r*.61,.009,r*.61,0,Math.PI/4)
      for(let i=0;i<depth;i++)b('gilt',(i-(depth-1)/2)*.21,.026,0,.071,.006,r*.44)
    }
  })
  return true
}

function decorate(k,ctx,p,area,item) {
  if(!ctx.lod)return
  pavement(k,ctx,p,area)
  if(p.name==='forbidden_vault'&&area.floor<0){
    vaultBays(k,ctx,area)
    if(area.theme==='cellar')vaultCases(k,ctx,area)
    return
  }
  if(area.id==='room.0'&&['cathedral','solar_academy'].includes(p.name))
    clerestory(k,ctx,p,area)
  // 顺着长墙选无灯的端跨。石墙上贴纹章，疗养室挂白帘，工坊挂样板。
  const {at,b,s,o}=studio(k,ctx)
  for(const wall of ctx.room.solids) {
    if(wall.kind!=='wall'||wall.y!==area.y||wall.halfX<1.62||wall.z!==area.z0)continue
    const half=wall.halfX
    const left=Math.max(area.x0,wall.x-half),right=Math.min(area.x1,wall.x+half)
    const spot=[left+1.14,right-1.14].find(x=>{
      if(x-1<left||x+1>right)return false
      const lamp=wall.x+(half>4?half*.44:0)
      return (half<=1.75||Math.abs(x-lamp)>1.22)&&
        !ctx.room.solids.some(a=>a.y===area.y&&a!==wall&&Math.abs(x-a.x)<a.halfX+1.06&&Math.abs(wall.z-a.z)<a.halfZ+.39)
    })
    if(spot==null)continue
    at(spot,area.y+.57,wall.z+.17,()=>{
      if(p.palette==='mint'&&k.hasModel('interior.curtain.1_2')){
        k.addModel('interior.curtain.1_2',{z:.056,h:1.83,w:1.51,d:.106,lights:false})
      } else if(['archive','deed','codex','copybooks','quill','anatomy.t2'].includes(item)&&k.hasModel('interior.displayShelf')){
        k.addModel('interior.displayShelf',{y:.25,z:.064,w:1.61,d:.151,lights:false})
      } else {
        b('bronze',0,1.836,0,1.73,.063,.081)
        for(const u of sides)s('gilt',u*.86,1.836,0,.06)
        k.box('velvet',0,1,0,1.32,1.69,.042,0,0,0,p.runner)
        for(const u of sides)b('gilt',u*.578,1,.028,.023,1.68,.021)
        o('gilt',0,1.093,.044,.289,.031)
        for(let i=0;i<6;i++)b('gilt',0,1.093,.051,.034,.96,.023,0,0,i*Math.PI/6)
        s('saffron',0,1.093,.073,.165,.165,.045)
      }
    })
    break
  }
}

// 沿开间两边镶带，花饰向厅内展开。给每条梯段单独留出踏步和转台的投影。
function pavement(k,ctx,p,a) {
  const {at,b,c,o}=studio(k,ctx)
  const w=a.x1-a.x0,d=a.z1-a.z0
  if(Math.min(w,d)<4.7)return
  const chapel=p.palette==='sun',hall=a.id==='room.0'
  const wing=chapel||p.palette==='sky'
  const along=hall||d>=w
  const span=(along?w:d)/2,length=(along?d:w)
  const inset=hall&&span>6?1.52:.8
  const modules=Math.max(1,Math.round((length-1.2)/3.42))
  const step=(length-1.2)/modules
  const front=chapel?'wine':p.palette==='mint'?'patina':wing?'plum':p.trim
  const paths=ctx.room.stairs.filter(s=>s.from===a.floor||s.to===a.floor).flatMap(s=>s.runs)
  for(const side of sides)for(let j=0;j<modules;j++) {
    const u=side*(span-inset),v=step*(j+.5-modules/2)
    const x=(a.x1+a.x0)/2+(along?u:v),z=(a.z1+a.z0)/2+(along?v:u)
    const pad=hall&&wing?1.2:.41
    const dx=along?pad:step/2,dz=along?step/2:pad
    if(paths.some(r=>x+dx>=r.x0&&x-dx<=r.x1&&z+dz>=r.z0&&z-dz<=r.z1))continue
    at(x,a.y+.007,z,()=>{
      b(front,0,0,0,hall?.243:.112,.005,step)
      b(p.metal,0,.004,0,.045,.004,step)
      b(p.metal,0,.008,0,.387,.005,.387,0,Math.PI/4)
      b(front,0,.012,0,.24,.004,.24,0,Math.PI/4)
      if(!hall||!wing)return
      for(const sign of sides)b(p.metal,sign*.71,0,0,.044,.006,step)
      c('ink',0,.013,0,.604,.604,.005,16)
      o('gilt',0,.017,0,.559,.017,Math.PI/2)
      for(let i=0;i<6;i++)b('gilt',0,.018,0,.057,.005,.94,0,i*Math.PI/6)
      c(front,0,.023,0,.235,.235,.006,12)
    },along?0:Math.PI/2)
  }
}

// 从两边券柱向内挑出的肋拱悬灯，留空中轴与南侧入口。
function ribs(k,ctx,p,x,z,side) {
  const {at,b,r,o,s}=studio(k,ctx)
  const span=p.palette==='sun'?3.16:2.18
  at(x,0,z,()=>{
    b('ivory',0,3.55,0,.302,1.72,.42)
    for(const y of [2.81,4.4])b('gilt',0,y,0,.434,.136,.52)
    for(const u of sides){
      const point=t=>[span*t,3.09+1.63*Math.sin(t*Math.PI/2),u*.113]
      for(let i=0;i<8;i++)r(u===1?'gilt':'chalk',point(i/8),point((i+1)/8),.116)
      r('bronze',[0,4.42,u*.116],[span,4.78,u*.116],.052)
    }
    r('gilt',[span,4.77,0],[span,3.78,0],.034)
    for(const y of [3.2,3.77])o('bronze',span,y,0,.319,.049,Math.PI/2)
    s('sun',span,3.48,0,.277,.41,.277)
    for(const u of sides)r('gilt',[span+u*.31,3.21,0],[span+u*.31,3.77,0],.031)
  },side===1?Math.PI:0)
}

// 缺少实册时仅供挂点图鉴静态检查，避免凭资产分类猜测隔墙和梯线。
export function build(k,ctx,identity) {
  const name=slug(ctx),profile=rooms[name]
  if(ctx.room?.planV4)return cityRoom(k,ctx,name,profile,identity)
  if(!profile)return false
  const {palette,zones}=profile
  const [style,floor,wall,trim,metal,runner]=finishes[palette]
  const p={name,palette,style,floor,wall,trim,metal,runner,
    upper:palette==='crypt'?'slate':'herringbone',
    window:['sun','sky','law'].includes(palette)?'stainedWindow':'glassWindow',
    remap:lamplit(ctx)?{daylight:'glass'}:{}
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
    medallion:(area,center,radius)=>name==='forbidden_vault'&&vaultSeal(k,ctx,area,center,radius),
    surface(b){plaques(k,ctx,p,b.floor)},
    decorate(area){decorate(k,ctx,p,area,items.get(area.id))}
  })
  commonCityFurniture(k,ctx)
  return true
}

// 牌匾陈设依职业、房层与实际柜面派生，陈列架不侵占楼梯、门扇或可装修槽。
const symbols={
  cathedral:['reliquary','candle','codex','nightBell'],
  forbidden_vault:['folioCase','quill','codex','seal'],
  inquisition_office:['seal','deed','folioCase'],
  solar_academy:['starGlobe','codex','orrery'],
  church_canteen:['porridge','loaves'],mercy_hospital:['herbs','mortar'],
  notary_house:['deed','scale'],goldleaf_cafe:['coffee','gateau','grinder'],
  sheaf_tavern:['tankards','tap','bounty'],wheatlamp_inn:['keys','nightBell','lantern'],
  rail_station:['tickets','signal','punch'],old_station:['railWheel','grate'],
  public_bath:['wash','roll'],plow_smithy:['stove','hunterRack'],west_gate_stables:['sheaf','roll'],
  harvest_stage:['gramophone','hat'],gate_armory:['hunterRack','trap'],copper_bakery:['loaves','flourBag'],
  hunters_guild:['trap','bounty','hunterRack'],harvest_lottery:['ballots','drawDrum'],
  manor_card_room:['cards','chips','crown'],
  'p.dorm_bunk':['roll','wash'],'p.brick_flat':['stove','keys'],
  'p.mill_cottage':['flourBag','millstone'],'p.bread_rowhouse':['loaves','roll','sheaf'],
  'p.manor_house':['crown','gramophone','cards']
}
const trades={
  sun:'sun_scriptorium',sky:'literacy_hall scholar_teahouse',law:'brass_scrivener manor_council',
  mint:'counting_house public_bath',cafe:'oldrecipe_patisserie silk_tailor',ink:'wheat_morning_press lamp_chandler',
  wheat:'copper_bakery field_teahouse wheat_granary long_table',malt:'harvest_stage millers_taproom',
  rail:'post_office freight_office drain_watchhouse old_oil_kiosk',hunt:'gate_armory plow_smithy west_gate_stables',
  mill:'grain_weighhouse canvas_sailmaker steam_flourmill great_windmill'
}
// 同一枚麦穗浮雕按工种镶进柜门、经台和马栏。刻纹始终向操作侧，不铺上楼板。
function relief(art,x,y,z,size,stone=false){
  const {at,r,b}=art
  at(x,y,z,()=>{
    b(stone?'oatStone':'dado',0,0,0,.56,.63,.046)
    const metal=stone?'bronze':'brasswork'
    r(metal,[0,-.26,.032],[0,.24,.032],.019)
    for(let i=0;i<3;i++)for(const u of sides)
      r(metal,[0,i*.126-.18,.033],[u*(.16-i*.026),i*.126-.042,.033],.039)
  },0,size)
}

// 石铺和排水沟嵌在厩舍地板上。围栏、鞍毯、草捆与料槽仍同组退让。
function stallFloor(k,c,w,d){
  if(c.feature!=='stable')return
  k.box('weatheredStone',0,.009,0,w,.018,d)
  k.box('castIron',0,.022,d*.38,w*.96,.017,d*.12)
  for(let i=-12;i<=12;i++)k.box('iron',w*i*.038,.037,d*.38,.046,.02,d*.13)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*w*.232
    k.box('thatch',x,.027,-d*.08,w*(i===2?.158:.195),.025,d*(i===1?.53:.63),0,.028*(i-1))
    for(let j=0;j<7;j++){
      const u=x+w*.088*Math.cos(3*j+i)
      k.box('ropeHemp',u,.042,d*(.18+.088*Math.sin(i+4*j)),.021,.016,.26,0,1.7*j+i)
    }
  }
}

function stalls(k,ctx,w,d){
  const art=studio(k,ctx),{b,c,r,o,at}=art
  // 四格马栏共用侧柱，后墙挂缰绳和鞍毯，前栏一侧为饮水槽。
  at(0,0,0,()=>{
    b('sunFoot',0,.092,0,5.29,.184,2.55)
    b('oak',0,1.05,-1.14,5.23,1.85,.135)
    b('ink',0,2.05,-1.14,5.31,.19,.26)
    for(let j=-2;j<=2;j++){
      const x=j*1.26
      for(const u of sides){
        const h=u>0?1.35:2.05
        b('cask',x,h/2,u*.94,.17,h,.19)
        c('brasswork',x,h,u*.94,.07,.13,.13,8)
      }
      for(const h of [.56,.98,1.27])b('oak',x,h,0,.128,.143,1.95)
    }
    for(let j=0;j<4;j++){
      const x=(j-1.5)*1.26
      b('corn',x,.216,-.17,1.11,.146,1.47)
      b('ink',x,.465,.77,1.13,.31,.67)
      for(const u of sides)b('oak',x,.635,.78+u*.302,1.12,.29,.093)
      for(const u of sides)b('cask',x+u*.526,.636,.78,.083,.31,.62)
      r('ironwork',[x,1.78,-1.06],[x,1.78,-.81],.05)
      if(j%2){
        o('ropeHemp',x,1.49,-.89,.297,.042)
        o('brasswork',x,1.16,-.87,.097,.029)
      }else{
        b(j?'wine':'saffron',x,1.46,-.99,.85,.69,.11)
        b('twill',x,1.18,-.922,.85,.097,.05)
      }
      if(j===3){
        b('canalBed',x,.669,.78,.94,.089,.45)
        b('water',x,.723,.78,.95,.024,.47)
      }else{
        for(let i=-2;i<=2;i++)
          b('harvest',x+.16*i,.765,.78,.176,.27+.14*Math.cos(i+j),.45,0,0,i*-.14)
        prop(k,ctx,'sheaf',x,.267,-.26,j===1?.83:.66,j*.78)
      }
    }
    relief(art,-.63,.558,1.136,.69)
  },0,[w/5.4,1,d/2.64])
}

function reception(k,ctx,w,d){
  const art=studio(k,ctx),{at,b,r}=art
  at(0,0,0,()=>{
    b('sunFoot',0,.145,0,3.02,.29,1.19)
    b('cask',0,.62,0,2.9,.78,1.1)
    for(let i=-1;i<=1;i++)relief(art,i*.91,.6,.565,.86)
    b('brasswork',0,.984,0,3.02,.084,1.22)
    b('oak',0,1.08,0,3.08,.123,1.28)
    prop(k,ctx,'keys',-.5,1.14,-.48,.68)
    b('oak',-.5,2.128,-.48,1.6,.121,.24)
    for(const u of sides){
      b('ink',-.5+u*.68,1.626,-.48,.102,1.02,.21)
      r('brasswork',[-.5+u*.68,1.87,-.43],[-.5+u*.48,2.08,-.43],.047)
    }
    prop(k,ctx,'nightBell',.93,1.14,.214,.63)
    prop(k,ctx,'codex',-.19,1.14,.14,.57,-.13)
    prop(k,ctx,'lantern',1.06,1.14,-.39,.4)
  },0,[w/3.1,1,d/1.35])
}

function stoneDesk(k,ctx,w,d,altar){
  const art=studio(k,ctx),{b,at}=art
  at(0,0,0,()=>{
    b('sunFoot',0,.11,0,2.31,.22,1.21)
    b('limestone',0,.55,0,2.08,.81,.99)
    b('gilt',0,.94,0,2.27,.071,1.16)
    b('ivory',0,1.057,0,2.36,.168,1.24)
    for(const u of sides){
      relief(art,u*.69,.56,.501,.9,true)
      prop(k,ctx,'candle',u*.91,1.141,-.24,altar?.66:.4)
    }
    b('wine',0,.735,.526,.612,.78,.044)
    b('gilt',0,.399,.551,.62,.061,.024)
    prop(k,ctx,altar?'reliquary':'codex',0,1.141,.084,.76)
  },0,[w/2.4,1,d/1.3])
}

// 同类簇可能出现在同一楼层多次。按服务位分配礼器或钥匙柜，副台用作候客、抄谱或储藏。
// 不改存档里的工作面和碰撞占地。旧房间随机补位留下的矮桌按本层用途换成陈列或坐席。
const servicePieces={
  wheatlamp_inn:['luggage','roll','wash'],west_gate_stables:['sheaf','luggage','roll'],
  solar_academy:['orrery','slateBoard','copybooks'],literacy_hall:['slateBoard','quill'],
  scholar_teahouse:['copybooks','codex'],field_teahouse:['porridge','loaves'],
  church_canteen:['porridge','cauldron'],long_table:['loaves','porridge'],
  goldleaf_cafe:['grinder','gateau'],sheaf_tavern:['tap','tankards','cards'],
  public_bath:['roll','wash'],mercy_hospital:['herbs','roll','wash'],
  harvest_lottery:['drawDrum','ballots','tickets'],harvest_stage:['gramophone','hat'],
  rail_station:['luggage','punch','tickets'],old_station:['railWheel','switchLever'],
  manor_card_room:['cards','chips'],manor_council:['ballots','deed'],
  'p.manor_house':['deed','cards','folioCase'],'p.dorm_bunk':['wash','roll'],
  'p.mill_cottage':['millstone','flourBag'],'p.bread_rowhouse':['loaves','roll'],
  'p.brick_flat':['wash','roll']
}
function equipment(plan,name,identity){
  const uses=new Map(),counts=new Map()
  const high=Math.max(...plan.slabs.filter(s=>s.y<2.35).map(s=>s.y))
  const extras=servicePieces[name]??[identity,...(symbols[name]??[])].filter(id=>displays[id])
  const music=c=>/\.(organ|piano)(\.t[12])?$/.test(c.asset)
  const tea=c=>c.asset.endsWith('.lowTable')||c.decor?.some(id=>id.endsWith('.teaSet'))
  const parlor=name==='p.manor_house'?plan.clusters.filter(c=>c.at.y===.6&&!c.feature):[]
  const salon=parlor.find(music)??parlor.find(tea)??parlor.find(c=>c.kind==='dining'&&!c.workface)
  let index=0,teaKept=false
  for(const c of plan.clusters){
    const type=c.asset.split('.').at(-1)
    const n=counts.get(type)??0
    counts.set(type,n+1)
    if(c.feature){
      if(c.feature==='stable')uses.set(c,'stalls')
      continue
    }
    if(c===salon){
      // 新布局已有成套钢琴。只在旧占位或模型缺失时补手作立式琴。
      uses.set(c,c.asset==='interior.piano.t2'?'piano':'upright')
      continue
    }
    if((music(c)&&name!=='cathedral')||tea(c)){
      if(name==='scholar_teahouse'&&tea(c)&&!teaKept){
        teaKept=true
        continue
      }
      const choices=extras.length?extras:['folioCase','quill']
      uses.set(c,choices[index++%choices.length])
      continue
    }
    if(name==='solar_academy'&&type==='draftTable'&&n%3!==0)
      uses.set(c,c.at.y===.45?'slateBoard':n===1?'orrery':n%3===1?'quill':'copybooks')
    if(name==='sheaf_tavern'&&type==='jobBoard'&&n>0)
      uses.set(c,c.at.y>2?'gramophone':c.at.y?'tap':'tankards')
    if(name==='wheatlamp_inn'&&type==='reception'&&c.at.y===0)
      uses.set(c,n===0?'reception':n%2?'luggage':'roll')
    if(name!=='cathedral')continue
    if(type==='altar')uses.set(c,c.workface&&c.at.y===high?'altar':c.workface?'stoneDesk':n===1?'vigil':'strongbox')
    if(type==='lectern'||music(c)){
      const choir=['copybooks','chimes','quill','folioCase','candle','codex']
      uses.set(c,c.workface?'stoneDesk':choir[n%choir.length])
    }
  }
  return uses
}

// 庄园半层客厅的一架立式琴。漆箱、谱架、铜踏板与琴凳都缩在同一家具占地里。
function upright(k,ctx,w,d){
  const {b,at}=studio(k,ctx)
  at(0,0,0,()=>{
    b('ink',0,.73,-.37,2.15,1.46,.53)
    b('brasswork',0,1.41,-.36,2.18,.035,.6)
    b('cask',0,1.5,-.36,2.23,.1,.68)
    b('dado',0,.81,.02,2.18,.16,.49)
    b('ivory',0,.91,.078,1.94,.048,.35)
    for(let i=-13;i<=13;i++)if(![2,6].includes((i+14)%7))
      b('ink',i*.067,.95,.012,.039,.047,.21)
    for(const u of sides){
      b('cask',u*.98,.38,.13,.12,.76,.16)
      b('gilt',u*.11,.083,.08,.1,.064,.41)
      b('linen',u*.193,1.18,-.022,.36,.43,.035,-.24,u*.13)
      b('oak',u*.39,.22,.57,.11,.44,.39)
    }
    b('wine',0,.48,.57,1.04,.14,.42)
  },0,[Math.min(1,w/2.25),1,Math.min(1,d/1.6)])
}

function luggage(k,ctx,w,d){
  const art=studio(k,ctx),{b,at}=art
  at(0,0,0,()=>{
    for(const u of sides){
      b('cask',u*1.18,.57,0,.14,1.14,.91)
      b('brasswork',u*1.18,1.13,0,.19,.08,.93)
    }
    for(const h of [.12,.64])b('oak',0,h,0,2.44,.116,.97)
    prop(k,ctx,'roll',-.45,.178,0,.79)
    prop(k,ctx,'folioCase',-.34,.698,0,.78)
    prop(k,ctx,'hat',.71,.698,0,.51)
  },0,[w/2.62,1,d/1.12])
}

function cityRoom(k,ctx,name,profile,identity) {
  const plan=ctx.room.planV4
  const palette=profile?.palette??Object.keys(trades).find(key=>trades[key].split(' ').includes(name))??'wheat'
  const [style,floor,wall,trim,metal,runner]=finishes[palette]
  const stone=style==='stone',sacred=palette==='sun'||palette==='sky'
  const uses=equipment(plan,name,identity)
  const opts={style,floor,clusterBase:stallFloor,feature(kit,c,w,d,p){
      if(name==='p.manor_house'&&!c.at.y&&c.asset.endsWith('.glassCase')&&c.at.x<0&&c.at.z>6){
        // 文件柜上的阅契灯照向入口，避开织锦与纸叠。
        taskLamp(kit,ctx,c,.79,-.21,1.51,0xffce88,1.72)
        // 矮柜斜向门内，旋转后的角仍收在旧架范围内。
        kit.withTransform({yaw:-.27},()=>{
          kit.box('darkWood',0,.34,0,1.94,.68,.91)
          kit.box('wood',0,.734,0,2.03,.119,.988)
          for(const x of [-.607,0,.607]){
            kit.box('cedarWood',x,.39,.461,.555,.444,.053)
            kit.ball('brass',x,.459,.502,.055,.055,.05)
          }
          kit.box('brocade',-.293,.815,0,.796,.04,.916,0,0,0,0x86483a)
          for(let i=0;i<4;i++)kit.box('parchment',.52,.818+i*.043,0,.44,.042,.38,0,.12*i)
        })
        return true
      }
      if(name==='west_gate_stables'&&!c.at.y&&c.asset.endsWith('.barrelRack')){
        if(c.at.x<plan.door.inside.x){
          taskLamp(kit,ctx,c,w*.417,-d*.27,1.54,0xffde9c,1.18)
          for(const s of sides){
            kit.box('darkWood',s*w*.366,.286,0,.118,.57,d*.77)
            kit.rod('wood',[s*w*.366,.19,0],[0,.59,0],.055)
          }
          kit.box('wood',0,.618,0,w,.094,d*.94)
          kit.ball('darkWood',.11*w,.818,0,.569,.283,.358)
          for(const s of sides){
            kit.box('velvet',.11*w,.728,s*d*.377,.849,.444,.065,0,0,0,0x874435)
            kit.ring('brass',.093*w,.53,s*d*.437,.134,.023)
          }
          for(let i=0;i<2;i++){
            kit.box('ropeHemp',-.326*w,.714,(i-.5)*.26,.374,.099,.164)
            kit.box('cedarWood',-.326*w,.793,(i-.5)*.26,.413,.064,.159)
          }
          return true
        }
        // 另一侧保留矮料槽。
        kit.box('cedarWood',0,.167,0,w,.334,d*.91)
        for(const s of sides)kit.box('brass',s*w*.36,.19,0,.053,.372,d*.94)
        for(const j of [-1,0,1]){
          kit.ball('linen',j*w*.276,.375,0,w*.142,.116,d*.35)
          if(j)kit.box('ropeHemp',j*w*.276,.449,0,.051,.094,d*.72)
        }
        return true
      }
      if(name==='cathedral'&&!c.at.y&&c.workface&&c.asset.endsWith('.candleRack')){
        // 双面献烛台只到腰际，回望时还能看清献烛者。蜡盘贴着原操作面。
        kit.box('aldenPlinth',0,.124,0,w,.248,d)
        kit.box('aldenPlinth',0,.44,0,w*.9,.42,d*.74)
        kit.box('brass',0,.666,0,w*.97,.064,d*.96)
        for(let j=0;j<7;j++){
          const x=w*(j-3)/7.6,h=.117+(j%3)*.042,z=(j%2-.5)*d*.36
          kit.cylinder('brass',x,.72,z,.112,.094,.05,10)
          kit.cylinder('linen',x,.745+h/2,z,.056,.066,h,10)
          kit.ball('light',x,.787+h,z,.029,.058,.029)
        }
        return true
      }
      const use=uses.get(c)
      if(!use)return false
      if(use==='stalls')stalls(kit,ctx,w,d)
      else if(use==='piano'&&kit.hasModel(c.asset))return false
      else if(use==='upright'||use==='piano')upright(kit,ctx,w,d)
      else if(use==='luggage')luggage(kit,ctx,w,d)
      else if(use==='reception')reception(kit,ctx,w,d)
      else if(use==='altar'||use==='stoneDesk')stoneDesk(kit,ctx,w,d,use==='altar')
      else return station(kit,ctx,{...p,palette},{w,d,fit:()=>false},use)
      return true
    },
    wall:wall==='sandstone'||stone&&wall==='plaster'?'aldenLoessWall':wall,
    trim:trim==='sandstone'?'aldenPlinth':trim,metal,runner,
    upper:palette==='crypt'?'slate':'parquet',window:sacred?'stainedWindow':'glassWindow',
    remap:{sandstone:'aldenLoessWall',stone:'aldenPlinth',...(lamplit(ctx)?{daylight:'stainedAmber'}:{})}}
  // 行业标记和台面共用同一家具组。柜台、楼板切退时不再把铜托和陈列品留在空中。
  const badges=new Map()
  const signature=symbols[name]??[identity,...(profile?.zones.map(z=>z.item)??[])].filter(item=>props[item])
  const active=ctx.room.surfaces.find(s=>s.floor===ctx.floor)??ctx.room.surfaces.find(s=>s.y===ctx.at?.y)??ctx.room.surfaces[0]
  const levels=[...new Set(plan.slabs.map(s=>s.y))]
  for(const [index,y] of levels.entries()){
    const slab=plan.slabs.find(s=>s.y===y&&s.kind!=='landing')
    if(!slab||!roomVisible(ctx,slab.floor)||y>=2.35&&y>active.y)continue
    if(plan.clusters.some(c=>c.at.y===y&&uses.has(c)))continue
    const clusters=plan.clusters.filter(c=>c.at.y===y&&!c.feature)
    const priority=c=>(modelSpec(c.asset)?.tabletop?5:0)+(c.workface?3:0)+
      (/desk|altar|lectern|bar|table|counter|hearth|grille/i.test(c.asset)?2:0)
    const c=clusters.sort((a,b)=>priority(b)-priority(a))[0]
    if(!c)continue
    if(!signature.length)continue
    badges.set(c,signature[index%signature.length])
  }
  if(name==='west_gate_stables')opts.slabDetail=(kit,s)=>{
    if(s.y)return
    // 马具架前的防滑麻编条，缝里夹着刷下的碎草。
    for(let j=0;j<11;j++){
      const z=.71+j*.235
      kit.box('rattan',-3,.016,z,4.54,.031,.224,0,0,0,0xad875a)
      for(const x of [-4.93,-1.07])kit.box('darkWood',x,.034,z,.087,.012,.224)
      for(let i=0;i<3;i++)kit.box('ropeHemp',-5+(j*7+i*19)%39*.1,.043,z-i*.022,.147,.014,.023,0,i+j)
    }
  }
  if(name==='forbidden_vault'){
    opts.bays={N:'A..n.',E:'n..',S:'A.A.',W:'n..'}
    opts.slabDetail=(kit,s)=>{
      if(s.y)return
      kit.box('felt',0,.014,-5.18,4.05,.025,3.26,0,0,0,0x425562)
      for(const side of sides){
        kit.box('linen',side*1.87,.032,-5.18,.054,.011,3.11,0,0,0,0xc1955c)
        kit.box('linen',0,.032,-5.18+side*1.51,3.74,.011,.059,0,0,0,0xc1955c)
        for(let i=0;i<3;i++)kit.box('brocade',side*(1.51-i*.294),.044,-3.95,.196,.013,.196,0,.785)
      }
    }
  }
  if(name==='p.manor_house')opts.entryShade='cage'
  opts.clusterDetail=(kit,c,w,d)=>{
    if(name==='p.manor_house'&&!c.at.y&&c.asset.endsWith('.hearthHood'))
      taskLamp(kit,ctx,c,w*.4,d*.19,1.79,0xffb66c,1.72)
    const item=badges.get(c)
    if(!item)return
    const spec=modelSpec(c.asset),table=spec?.tabletop
    const art=studio(kit,ctx)
    let cx,cz,height
    const scale=Math.min(1,w*.57,d*.89)
    if(table){
      const [sw,sh,sd]=spec.dimensions,[mx,mz]=spec.centerXZ??[0,0]
      cx=(table[0]-mx)*w/sw+Math.min(.46,w*.27)
      cz=(table[2]-mz)*d/sd
      height=table[1]*Math.min(1,2.18/sh)
    }else{
      cx=w*.28;cz=d*.27
      height=Math.min(1.44,Math.max(.84,(spec?.dimensions?.[1]??.98)+.07))
      art.b(trim,cx,height/2,cz,.106,height,.106)
      art.r(metal,[cx,height-.26,cz],[cx-.14*scale,height,cz],.028)
    }
    kit.withTransform({x:cx,y:height,z:cz},()=>{
      tradeBadge(kit,ctx,item,scale)
      relief(art,0,-.076,.249*scale,.39*scale,stone)
    })
  }
  assembleCityRoom(k,ctx,opts)
  commonCityFurniture(k,ctx)
  return true
}
