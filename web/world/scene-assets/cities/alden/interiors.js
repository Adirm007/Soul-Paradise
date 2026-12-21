import {assembleCityRoom,commonCityFurniture,furnishingBays,furnishingExclusions} from '../../building.js'
import {studio,sides,tau,slug,lamplit} from './materials.js'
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
  'cathedral': address('sun',14,null,[
    ['献烛台','vigil',1,-15,0,0,'E'], ['中殿圣坛','reliquary',0,-3,0,13,'N'],
    ['圣歌席','piano.t2',4,6,3,-13,'S'], ['东翼抄经廊','archive',2,12,0,-3,'E'],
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
    ['楼上正厅','piano.t2',6,5,3,-9,'S'], ['包厢','tankards',2,-12,0,5,'E'],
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
    ['迎客厅','sheaf',0,0,0,-9,'S'], ['寄存间','folioCase',1,-12,0,-5,'E'],
    ['上房','daybed',6,-5,3,-9,'S'], ['客房','cot',2,-12,0,5,'E'],
    ['汤间','washstand',3,9,0,-4,'E'], ['茶室','porridge',4,9,0,4,'E'],
    ['门厅','bounty',5,-3,0,6,'S'], ['客舍','roll',7,7,3,-9,'S']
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
export function build(k,ctx) {
  const name=slug(ctx),profile=rooms[name]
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
