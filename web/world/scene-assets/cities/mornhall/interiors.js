import { buildModel, kit, sides, half } from './materials.js'
import { prop } from './props.js'
import { steam } from './landmarks.js'

// 16 × 14，门在 +Z。下层操作面都朝南，楼上留出整条沿栏走道。
const stops=[[-4,0,1],[0,0,-2],[3,3,-4]]
const rooms={
  lift_one:['steel','web','井牌 brassTickets','换层杆 railSwitch','曳引压力表 gauge',g=>{
    for(const x of [-7,4.82]) {
      g.b('web',x,3,-5,.31,6,.38)
      prop(g,'chainBlock',x,5.91,-5)
    }
    prop(g,'pipeValve',-5,0,4)
    prop(g,'counterweight',-6,3,-5)
    prop(g,'cableReel',2,0,4)
  }],
  surface_blockhouse:['shale','steel','行李台 bunkChest','换哨板 shiftBoard','地表线路图 routeChart',g=>{
    for(let i=0;i<4;i++)prop(g,'respirator',-6+i,3,-6)
    prop(g,'ballastStop',-4,0,5)
    prop(g,'signal',-7,0,3,.86)
    prop(g,'minersPick',3,0,4)
  }],
  central_station:['gneiss','web','剪票口 punchClock','轨道图 routeChart','调度台 signal',g=>{
    for(const x of [-6,-4,-2,2])g.b('pitwood',x,.37,4,1.86,.71,.66)
    prop(g,'oreTruck',-4,3,-5)
    prop(g,'brassTickets',-3,0,-4)
    prop(g,'cableReel',3,0,1)
  }],
  miners_guildhall:['pitwood','steel','矿班表 shiftBoard','工具栏 minersPick','矿权簿 tariffLedger',g=>{
    prop(g,'axisMark',-6,3,-6,1.36)
    for(const z of [3.5,5]){
      g.b('bunk',-4,.4,z,5,.76,.88)
      for(const x of [-5,-3])prop(g,'lunchPail',x,.79,z)
    }
    prop(g,'gauge',2.7,0,-3)
  }],
  nightwatch_post:['shale','pitwood','铜片盒 brokenToken','警戒员席 respirator','古道图 routeChart',g=>{
    prop(g,'soundCone',-6,3,-5)
    prop(g,'pitLamp',3,0,1.24,1.4)
    for(const x of [-6,-4])g.k.add('bed',{x,y:0,z:4.6,tier:1})
    prop(g,'shiftBoard',-5,0,-5)
  }],
  deep_school:['gneiss','pitwood','样本架 coreSamples','掘进台 drillRig','爆破图 routeChart',g=>{
    for(const x of [-3,2.41]) for(const z of [2.8,4.7]){
      g.b('pitwood',x,.4,z,1.94,.8,.9)
      prop(g,'tariffLedger',x,.81,z,.74)
      g.k.add('chair',{x,z:z+.83,yaw:Math.PI})
    }
    prop(g,'surveyTripod',-5,3,-5)
    prop(g,'faultModel',-2.46,0,-5.36)
    prop(g,'blastBox',-2.4,3,-5)
    prop(g,'drillBit',-6,0,-4)
    prop(g,'routeChart',-3.6,.5,-6.73)
  }],
  ore_exchange:['salt','bell','矿石秤 assayScales','议价台 sealPress','库存账 tariffLedger',g=>{
    for(let i=0;i<3;i++) {
      prop(g,'oreCrate',-5+i*1.36,0,4)
      prop(g,'coreSamples',-5+i*1.36,3,-5.7,.77)
    }
    prop(g,'oreTruck',2.7,0,4.3)
    prop(g,'coinRolls',-3,0,-4)
  }],
  cart_derby:['web','pitwood','车号板 shiftBoard','赛道沙盘 raceDial','赔率表 shiftBoard',g=>{
    for(const z of [3.4,5.45]){
      for(const s of sides)g.b('steel',-4,.07,z+s*.52,6,.15,.12)
      prop(g,'oreTruck',z===3.4?-5.7:-3,.15,z,.79)
    }
    prop(g,'railSwitch',-5,3,-6)
    prop(g,'signal',-2,3,-5,.73)
    g.k.add('casinoTable',{x:2.68,z:3.8,yaw:half})
    prop(g,'coinRolls',2.68,.97,3.8)
  }],
  steam_grotto:['gneiss','oxide','更衣柜 bunkChest','蒸汽池 pressureBath','洞壁卧榻 alcoveCot',g=>{
    for(const x of [-5,2.75]){
      prop(g,'pressureBath',x,0,4.4,1.18)
      steam(g,x,.9,4.4)
    }
    prop(g,'bunkChest',-5,3,-5)
    prop(g,'gauge',2,0,-4)
    prop(g,'pipeValve',-2,0,-4)
    prop(g,'bathSalts',-4,3,-5)
    steam(g,-.31,.59,-3.46)
    for(let j=0;j<5;j++)g.c('quartz',-7,1,j-3,.12,.37,1.5+j*.22,5)
  }],
  stonewindow_inn:['bunk','pitwood','钥匙架 keys','前台 tariffLedger','石窗床 alcoveCot',g=>{
    g.k.add('bed',{x:-5,z:-5.25,y:3,tier:2})
    g.k.add('bed',{x:-5,z:4.67,tier:1})
    prop(g,'kegTap',3,0,5)
    prop(g,'chainLamp',-4,5.9,-5)
  }],
  doll_repair:['gneiss','web','铜件柜 wireSpools','修理台 repairVice','魂偶档案 tariffLedger',g=>{
    prop(g,'drillRig',-4,0,4.8,1.33)
    prop(g,'prosthesis',-2.53,3,-5)
    prop(g,'ventilator',-4,3.42,-6.8)
    prop(g,'pipeValve',-3,0,-4.5)
    g.k.add('anatomy',{x:2.81,z:3.91})
    prop(g,'respirator',2.76,1.4,3.91)
  }],
  lamp_tavern:['pitwood','bunk','委托板 shiftBoard','矿灯架 lampRack','领队席 stewPot',g=>{
    for(const x of [-4,2.6]){
      g.c('bunk',x,.47,4.36,1.18,.6,.94)
      for(const s of sides){
        prop(g,'tankard',x+s*.48,.95,4.36)
        g.k.add('chair',{x,z:4.36+s*1.65,yaw:s===1?Math.PI:0})
      }
    }
    for(const x of [-6,-4,-2])prop(g,'kegTap',x,3,-6)
    prop(g,'chainLamp',-5,5.84,-4)
  }],
  'p.bunk_niche':['shale','pitwood','存放矿具 bunkChest','领取便当 lunchPail','换灯芯 pitLamp',g=>{
    for(const y of [0,1.47])g.k.add('bed',{x:-6.42,y,z:-3.65,tier:1})
    for(const x of [-7.3,-5.5])for(const z of [-4.8,-2.5])g.b('pitwood',x,1.1,z,.15,2.2,.15)
    prop(g,'minersPick',-6,3,-5)
    prop(g,'cableReel',3,0,1.25)
  }],
  'p.window_flat':['bunk','steel','取浴盐 bathSalts','备餐 stewPot','修灯 repairVice',g=>{
    g.k.add('bed',{x:-6.3,y:0,z:-4.42,tier:2})
    g.k.add('bookcase',{x:-3,z:-6})
    prop(g,'pressureBath',-6.2,0,2.14,.81)
    prop(g,'chainLamp',-4,5.97,-5.21)
    g.k.add('table',{x:2.87,z:1.17})
  }],
  'p.gallery_house':['pitwood','bell','修理钻头 drillRig','招待来客 tankard','测绘栈道 surveyTripod',g=>{
    for(const x of [-6.5,-2.4])g.k.add('bed',{x,y:0,z:-4.63,tier:2})
    g.k.add('fireplace',{x:-4,z:-6})
    prop(g,'kegTap',-6,0,2)
    prop(g,'bunkChest',-3,0,2)
    g.k.add('piano',{x:2.74,z:1})
  }],
  'p.dome_suite':['salt','bell','管理矿契 sealPress','鉴定宝石 assayScales','查矿主账册 tariffLedger',g=>{
    g.k.add('bed',{x:-6.4,y:0,z:-4.69,tier:3})
    g.k.add('chandelier',{x:-4,y:5.94,z:-5})
    g.k.add('piano',{x:-6.41,z:2.64})
    for(const x of [-5,-2,3])g.k.add('cabinet',{x,z:-6})
    prop(g,'pressureBath',3,0,1)
    for(const x of [-3,3])prop(g,'axisMark',x,.12,-4.59)
  }]
}
function room(g,[floor,trim,...design]){
  const {b,c,t,r,k,lod}=g
  b(floor,0,-.18,0,16,.36,14)
  b('shale',0,2.97,-7,16,6,.32)
  b(trim,0,2.84,-5,16,.32,4)
  for(const s of sides){
    b('gneiss',s*7.97,.49,0,.27,.98,14)
    b('gneiss',s*4.62,.38,6.9,6.74,.76,.26)
    b(trim,s*1.37,1.12,6.93,.24,2.24,.32)
    b('web',s*7.83,2.8,-5,.29,5.6,4)
    for(const z of [-4,0,4]) {
      c('web',s*7.72,1.56,z,.16,.24,3.12,8)
      prop(g,'pitLamp',s*7.72,3.12,z)
    }
    for(const y of [0,3]) {
      b('quartz',s*5,y+1.54,-6.79,2.28,1.62,.13)
      for(let j=-1;j<=1;j++) b('web',s*5+j*.62,y+1.54,-6.66,.09,1.7,.14)
      b('salt',s*5,y+.73,-6.6,2.68,.18,.4)
    }
  }
  for(const x of [-7,-2,3,7])b('steel',x,1.38,-3.19,.26,2.76,.31)
  b('bell',-1.58,3.96,-3.07,12.66,.09,.11)
  for(let i=0;i<=12;i++)b('steel',i*1.04-7.74,3.5,-3.07,.086,1,.1)
  for(let i=0;i<20;i++){
    const h=(i+1)*3/20,z=3-(i+.5)*.3
    b(floor,6,h-.087,z,2,.174,.302)
    if(lod)b('lip',6,h+.005,z+.129,2,.026,.043)
  }
  for(const x of [5,7]){
    r('web',[x,-.1,3],[x,2.92,-3],.115)
    r('bell',[x,1,3],[x,4,-3],.056)
    for(let i=0;i<=4;i++) b('web',x,.48+.75*i,3-1.5*i,.09,1.04,.1)
  }
  b('felt',0,.02,2.5,2,.04,7.42)
  for(const x of sides)b('rivet',x*.9,.049,2.5,.05,.014,7.28)
  const places=[[-4,0,-.26,0],[0,0,-3.28,0],[3,3,-5.34,0]]
  places.forEach(([x,y,z,yaw],i)=>{
    const name=design[i].split(' ')[1]
    const low=['pressureBath','bunkChest','railSwitch','signal','drillRig','surveyTripod','kegTap','shiftBoard','routeChart','axisMark'].includes(name)
    if(name==='alcoveCot'){
      k.add('bed',{x,y,z:-5.73,yaw:half,tier:2})
      return
    }
    if(name==='keys'||name==='lampRack'){
      b('pitwood',x,1.09,z-.2,2.39,2.18,.27)
      b('bell',x,1.84,z,2.45,.14,.24)
      for(const dx of [-.79,0,.79]){
        if(name==='keys'){
          t('lip',x+dx,1.54,z,.19,.048)
          b('lip',x+dx,1.19,z,.086,.47,.081)
          b('lip',x+dx+.083,1.01,z,.19,.08,.094)
        }else prop(g,'chainLamp',x+dx,1.86,z+.09,.82)
      }
      return
    }
    k.contact(x,y,z,2.58,1.71)
    g.at(x,y,z,()=>{
      if(!low){
        b(trim,0,.39,0,2.11,.78,1.19)
        b('bunk',0,.84,0,2.3,.12,1.31)
      }
      prop(g,name,0,low ? 0 : .91,0,name==='signal' ? .72 : name==='pressureBath' ? .78 : 1)
    },yaw)
  })
  design[3](g)
  g.light([-4,2,1])
  g.light([3,5,-5],0xafdfff,1.16,6)
}
export const zones={}, models={}
for(const [name,plan] of Object.entries(rooms)){
  const key=name+'.i.main'
  zones['mdl.mornhall.'+key]=stops.map((position,i)=>({position,front:position,at:[position[0],position[1],position[2]-1],label:plan[2+i].split(' ')[0]}))
  models[key]=(g,ctx)=>{
    room(g,plan)
    if(name.startsWith('p.'))decorate(g,ctx)
  }
}
// S4 投影中，跨门或跨层的槽要分开落件。连在一起的槽共用一件、朝向实际操作面。
const [wood,metal,trim,cloth,pillow,wall,enamel,fire,water,glass]=["pitwood","web","lip","felt","chalk","quartz","oxide","flame","sump","sootGlass"]
function onDesk(g,item,scale){
  g.b(wood,0,.38,0,.83,.76,.69)
  g.b(trim,0,.786,0,.93,.082,.81)
  prop(g,item,0,.83,0,scale)
}
const furnishings={
  altar:g=>onDesk(g,'axisMark',.42),
  workshop:g=>onDesk(g,'repairVice',.71),
  alchemy:g=>onDesk(g,'stewPot',.72),
  clockwork:g=>onDesk(g,'wireSpools',.76),
  tailor:g=>{onDesk(g,'wireSpools',.49);g.t('steel',0,1.17,-.21,.31,.04)},
  storage:g=>{for(const y of [0,.49,.98])prop(g,'bunkChest',0,y,0,.59)},
  hearth:g=>{prop(g,'hoodedBrazier',0,0,0,.78);prop(g,'gauge',0,.19,.41,.41)},
  kitchen:g=>{onDesk(g,'stewPot',.68);prop(g,'pipeValve',0,1.48,-.31,.46)},
  cellar:g=>prop(g,'kegTap',0,0,0,.78),
  lamp:g=>onDesk(g,'pitLamp',.97),
  chime:g=>{g.b('web',0,1,-.33,.11,2,.1);g.b('bell',0,2,0,.19,.12,.78);prop(g,'soundCone',0,1.07,.14,.62)},
  vault:g=>{g.b('web',0,.59,0,.96,1.18,.77);prop(g,'pipeValve',0,.26,.39,.5)},
  darkroom(g){
    g.b(metal,0,1.18,0,.94,2.36,.83)
    for(const s of sides)g.b(cloth,s*.24,1.11,.43,.44,2.22,.073,0,s*.21)
    g.b(trim,0,2.24,.44,.98,.077,.1)
  },
  lock(g){
    g.b(wood,0,.68,0,.89,1.36,.46)
    g.t(trim,0,.87,.32,.24,.06)
    g.b(metal,0,.56,.32,.68,.43,.21)
    g.o(trim,0,.59,.44,.061,.071,.021)
  },
  bath(g){
    g.c(trim,0,.36,0,.46,.39,.72)
    g.c(water,0,.73,0,.42,.42,.034)
    g.t(enamel,0,.74,0,.46,.049,half)
    g.r(metal,[-.26,.47,-.34],[-.26,1.06,-.34],.034)
    g.r(trim,[-.26,1.06,-.34],[-.26,1.06,0],.034)
  },
  study(g){
    g.b(wood,0,.42,0,.9,.84,.8)
    for(const y of [.91,1.43,1.95])g.b(wood,0,y,-.21,.95,.081,.37)
    for(let i=-3;i<=3;i++)g.b(i%2?cloth:pillow,i*.117,1.15,-.22,.09,.47,.25)
    g.b(pillow,0,.88,.19,.58,.07,.31)
  },
  guest(g){
    furnishings.bed(g)
    for(const s of sides)g.b(wood,s*.42,1,-.38,.084,2,.084)
    g.b(cloth,0,1.94,-.34,.94,.33,.12)
  },
  greenhouse(g){
    g.b(wood,0,.28,0,.92,.56,.86)
    for(const s of sides){
      g.b(metal,s*.44,.96,0,.047,1,.82)
      g.b(glass,s*.23,1.61,0,.58,.086,.84,0,0,-s*.72)
      g.b(glass,0,.98,.42*s,.9,.89,.036)
      g.o('leaf',s*.17,.91,0,.18,.33,.2)
    }
  },
  seal(g){
    g.b(wall,0,1.14,0,.91,2.28,.31)
    for(const x of [-.39,0,.39])g.b(wood,x,1.14,.18,.066,2.31,.12)
    g.b(trim,0,.67,.24,.96,.1,.069)
  },
  bed(g){
    g.b(wood,0,.26,0,.96,.52,.9)
    g.b(pillow,0,.56,0,.94,.17,.89)
    g.b(cloth,.092,.69,0,.77,.14,.93)
    g.o(pillow,-.33,.73,0,.126,.14,.32)
  },
  phonograph(g){
    g.b(wood,0,.53,0,.86,1.06,.79)
    g.c(metal,0,1.09,0,.33,.33,.056)
    g.r(trim,[-.29,1.06,-.31],[-.19,1.54,0],.055)
    g.c(trim,0,1.66,0,.42,.09,.52,12)
    g.c(metal,0,1.93,0,.32,.32,.019)
    g.o(fire,0,1.95,0,.066,.027,.066)
  }
}
function decorate(g,ctx){
  for(const {mod,slots} of ctx.furniture??[]){
    const name=mod.replace(/^mod\./,'')
    const shape=Object.hasOwn(furnishings,name)?furnishings[name]:furnishings.storage
    const spans=[]
    for(const {at,front} of slots??[]){
      const prior=spans.at(-1)
      if(prior&&prior.y===at.y&&prior.z===at.z&&prior.x+prior.width===at.x)prior.width++
      else spans.push({...at,width:1,front})
    }
    for(const {x,y,z,width,front} of spans){
      const yaw=Math.atan2(front.x-x,front.z-z),center=x+(width-1)/2
      g.at(center,y,z,()=>shape(g),yaw,[width,1,1])
      if(name==='lamp'||name==='hearth')g.light([center,y+1.58,z],0xffbc6c,.89,3.5)
    }
  }
}

const accents={
  lift_two:['gauge',-2.71,1.45,-1.86,1.35], lift_three:['cableReel',.24,0,-2.74,1.24],
  toll_house:['brassTickets',0,.91,-1.17,.92], guard_armory:['respirator',0,.91,-1.16],
  axis_shrine:['axisMark',0,1.44,-2.28], toplight_niche:['brokenToken',0,1.44,-2.25,1.58],
  bell_press:['shiftBoard',-1.42,1.62,-1.64,.86], shaft_post:['routeChart',.39,1.12,-1.32,.81],
  long_table:['stewPot',0,1.12,-1.78,.9], notary_desk:['sealPress',1.69,1.16,-1.16,.88],
  fort_quartermaster:['watchRack',0,1.04,-1.1,.68], surface_wayfarer_inn:['hoodedBrazier',0,0,-.3,.82],
  bell_tea_counter:['stewPot',.6,1.12,-1.8,.86], vein_survey_hall:['faultModel',0,.91,-1.15,.78],
  quartz_lamp_shop:['pitLamp',.15,1.04,-1.1,1.05], dome_canteen:['lunchPail',-.6,1.12,-1.8,.95],
  rail_armory_booth:['repairVice',1.95,.96,-1.2,.88], patrol_infirmary:['respirator',1.9,.95,-1.15,.92],
  ore_weigh_station:['assayScales',1.45,1.16,-1.18,.72], pickaxe_smithy:['minersPick',1.9,.96,-1.2,.82],
  cable_grease_shop:['wireSpools',.2,1.04,-1.1,.92], catwalk_noodle_bar:['tankard',.4,1.12,-1.8,1.1],
  upper_drygoods:['oreCrate',.2,1.04,-1.1,.72], station_ticket_inn:['punchClock',2.2,0,-1.6,.82],
  steam_bento_stall:['lunchPail',0,1.04,-1.1,.98], bridge_signal_box:['railSwitch',-2.2,0,-1.3,.85],
  bridge_lamp_post:['pitLamp',-.2,1.04,-1.1,1.08], bridge_tea_hut:['kegTap',2.2,0,-1.6,.84],
  tunnel_scout_hall:['routeChart',0,1.35,-3.02,.72], blackroad_oil_store:['blastBox',.1,1.04,-1.1,.76],
  river_ferry_shed:['cableReel',.2,0,-2.5,1.15]
}
export function fitShell(k,key,ctx){
  const g=kit(k,ctx)
  prop(g,...(accents[key]??['pitLamp',0,1.04,-1.1,.95]))
  for(const s of sides)prop(g,'chainLamp',s*2.32,3.24,0,.71)
}
export function build(k,ctx){return buildModel(models,k,ctx)}
