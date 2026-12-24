import { assembleCityRoom, commonCityFurniture, roomVisible } from '../../building.js'
import { kit, sides, half, roomUnlit } from './materials.js'
import { prop, geode, rock, seam, props } from './props.js'

// 依实册工作面次序（第三项通常在楼上）。带 @ 的是按清单外包尺寸装配的 GLB。
// 入口、分室与梯线都来自本次投影，shell 只用于没有场景数据的套件预览。
const plans={
  lift_one:'lift brassTickets railSwitch gauge ventilator cage cableReel signal',
  lift_two:'lift punchClock brassTickets counterweight shiftBoard bunkChest @reception chainBlock',
  lift_three:'lift oreTruck gauge cableReel cage chainBlock railSwitch ventilator',
  surface_blockhouse:'rail bunkChest shiftBoard routeChart signal oreTruck respirator',
  central_station:'rail punchClock routeChart signal oreTruck pipeValve gauge',
  miners_guildhall:'hall shiftBoard minersPick tariffLedger axisMark @archive',
  toll_house:'hall coinRolls sealPress',
  guard_armory:'iron watchRack repairVice shiftBoard tariffLedger @cabinet.t2 respirator blastBox',
  nightwatch_post:'iron brokenToken respirator routeChart @refectory @archive soundCone',
  axis_shrine:'hall axisMark @altar',
  toplight_niche:'shard chimeLantern axisMark',
  deep_school:'shard coreSamples drillRig routeChart @archive faultModel surveyTripod blastBox',
  ore_exchange:'hall assayScales coinRolls tariffLedger @refectory @archive coreSamples',
  cart_derby:'rail shiftBoard raceDial coinRolls signal oreTruck repairVice railSwitch @casinoTable.t2',
  steam_grotto:'water bunkChest pressureBath @daybed @refectory gauge @carvedScreen pipeValve @cedarBath bathSalts',
  stonewindow_inn:'wood keys tariffLedger @daybed @daybed chimeLantern @refectory @daybed',
  bell_press:'iron shiftBoard sealPress',
  shaft_post:'rail brassTickets @archive',
  long_table:'wood @refectory @hearth kegTap stewPot lunchPail shiftBoard @cabinet.t2 @daybed',
  doll_repair:'iron wireSpools repairVice @archive @wardBed @apothecary prosthesis drillRig',
  lamp_tavern:'wood shiftBoard lamps stewPot @refectory tankard kegTap @cabinet.t2 @daybed',
  notary_desk:'hall sealPress tariffLedger',
  fort_quartermaster:'iron respirator watchRack',
  surface_wayfarer_inn:'wood keys bunkChest @daybed @daybed @cedarBath stewPot hoodedBrazier @daybed',
  bell_tea_counter:'hall tankard @hearth',
  vein_survey_hall:'shard surveyTripod strata',
  quartz_lamp_shop:'shard lamps repairVice',
  dome_canteen:'shard @refectory stewPot',
  rail_armory_booth:'iron watchRack repairVice',
  patrol_infirmary:'shard @consultation prosthesis @archive @wardBed @apothecary @washstand @daybed bathSalts',
  ore_weigh_station:'shard assayScales faultModel',
  pickaxe_smithy:'iron drillRig minersPick',
  cable_grease_shop:'lift cableReel pipeValve',
  catwalk_noodle_bar:'iron stewPot @hearth',
  upper_drygoods:'wood bunkChest @cabinet.t2',
  station_ticket_inn:'rail punchClock bunkChest @daybed @daybed @cedarBath @refectory routeChart @daybed',
  steam_bento_stall:'rail lunchPail stewPot',
  bridge_signal_box:'water signal railSwitch',
  bridge_lamp_post:'water pitLamp repairVice',
  bridge_tea_hut:'water tankard stewPot',
  tunnel_scout_hall:'shard routeChart surveyTripod',
  blackroad_oil_store:'iron chimeLantern lamps',
  river_ferry_shed:'water ferry routeChart signal cableReel @cabinet.t2 bunkChest',
  bunk_niche:'iron lunchPail bunkChest @daybed minersPick stewPot @daybed @archive',
  window_flat:'wood bathSalts @hearth @daybed repairVice @refectory @daybed @carvedScreen @archive',
  gallery_house:'lift tankard drillRig @daybed surveyTripod @refectory cableReel @archive',
  dome_suite:'hall sealPress assayScales @daybed tariffLedger @refectory axisMark @carvedScreen @archive'
}
const palettes={
  lift:['laneMornhall','slate','weatheredStone','iron','copper',0x8d4633],
  rail:['slate','wood','brick','iron','brass',0x344454],
  iron:['slate','darkWood','granite','basalt','copper',0x783d45],
  water:['tile','cedarWood','weatheredStone','granite','copperPatina',0x28656b],
  shard:['granite','herringbone','stone','slate','brass',0x355579],
  hall:['checkerMarble','herringbone','granite','basalt','bronze',0x805032],
  wood:['herringbone','cedarWood','brick','darkWood','copper',0x8a4133]
}

// 加宽的石座在工作面范围内收边。所有器具都在底座局部坐标里面向 +Z。
const exhibits={
  brassTickets:[1],railSwitch:[.83],gauge:[1.2],signal:[.59,0],punchClock:[.94,.36],
  ventilator:[1,0],counterweight:[1,0],cableReel:[1,.14],chainBlock:[1,0],
  oreTruck:[.62,.12],bunkChest:[1,.1],respirator:[.94],minersPick:[.92],
  assayScales:[.96],coinRolls:[1],sealPress:[1],watchRack:[1,.04],repairVice:[1],
  blastBox:[.93],brokenToken:[1.42],soundCone:[.87],axisMark:[1,.2],chimeLantern:[1,.18],
  coreSamples:[.93],drillRig:[1,.04],faultModel:[.96],surveyTripod:[.91,.022],
  raceDial:[[1,1,.55]],pressureBath:[[.83,1,.44],0],bathSalts:[1.12],pipeValve:[1,.34],
  wireSpools:[1],prosthesis:[.89],kegTap:[.76,.17,-.12],stewPot:[.84],tankard:[1],
  lunchPail:[1],hoodedBrazier:[.87,0],pitLamp:[1],tariffLedger:[1],
  routeChart:[.71,.82,-.3],shiftBoard:[.85,.68,-.34]
}
function plinth(g,height,wide=2.18) {
  const {b}=g
  b('shale',0,height*.5,0,wide-.16,height,1)
  const cap=Math.min(height,.104)
  b('pitwood',0,height-cap/2,0,wide,cap,1.12)
  if(height<.32)return
  b('lip',0,height-.16,0,wide-.11,.038,1.045)
  for(const s of sides)b('web',s*(wide/2-.22),height*.46,0,.099,height*.92,1.05)
}
function exhibit(g,item){
  const {r,b,t}=g
  if(item==='cage') {
    plinth(g,.19)
    for(const s of sides){
      for(let i=0;i<4;i++) b('steel',s*(1-.17*i),1.19,.35,.066,2,.069)
      b('web',s,1.19,-.42,.14,2,.16)
      for(let j=0;j<4;j++) b('bell',s*.74,.47+j*.5,.39,.62,.039,.054)
    }
    b('grating',0,2.21,0,2.21,.14,1.07)
    prop(g,'chainLamp',0,2.11,-.11,.53)
  } else if(item==='ferry'){
    plinth(g,.54)
    b('sump',0,.552,0,2.04,.023,.92)
    for(const s of sides){
      b('pitwood',0,.77,s*.255,1.61,.35,.087,-s*.28)
      b('bunk',s*.828,.8,0,.082,.43,.57,0,0,-s*.29)
    }
    b('pitwood',0,.627,0,1.57,.112,.41)
    for(let i=-1;i<=1;i++)b('bunk',.46*i,.899,0,.164,.065,.5)
    r('web',[-.49,.89,0],[-.49,1.8,0],.035)
    prop(g,'pitLamp',-.49,1.67,0,.42)
  } else if(item==='lamps'||item==='keys'){
    plinth(g,.74)
    b('pitwood',0,1.43,-.27,2,1.4,.15)
    for(let i=-2;i<=2;i++){
      const x=.386*i,y=1.88-(i&1)*.26
      r('lip',[x,y,-.21],[x,y,.07],.029)
      if(item==='lamps')prop(g,'pitLamp',x,y-.57,0,.66)
      else {
        t('lip',x,y-.072,.02,.096,.026)
        b('bell',x,y-.307,.02,.06,.31,.048)
        b('lip',x+.05,y-.427,.02,.12,.065,.048)
      }
    }
  } else if(item==='strata') {
    plinth(g,.75)
    prop(g,'faultModel',0,.75,.13,.7)
    prop(g,'routeChart',0,.75,-.39,.68)
  } else {
    const [scale,h=.82,z=0]=exhibits[item]
    if(h)plinth(g,h)
    if(item==='chainBlock'){
      b('web',0,2.22,0,2.2,.14,.52)
      for(const s of sides)b('steel',s*.93,1.08,0,.14,2.16,.32)
      prop(g,item,0,2.1,0)
    }else{
      if(['gauge','axisMark','brokenToken'].includes(item))
        b('pitwood',0,h+.47,-.19,1.74,.95,.31)
      prop(g,item,0,h,z,scale)
      if(['tankard','lunchPail','pitLamp','bathSalts','brokenToken','respirator'].includes(item))
        for(const s of sides)prop(g,item==='pitLamp'?'pitLamp':'tankard',s*.772,h,.1,.63)
    }
  }
}

// 岩层和钟架都在剖切线外。夹层处仅从最高层出挑，避免穿入上层墙窗。
function cavern(g,s,style,key) {
  const {x0,x1,z0,z1,y,floor}=s,{r,b,c,path,t}=g
  const crown=floor>0||g.ctx.room.surfaces.length===1
  const industrial=['rail','lift','iron'].includes(style),water=style==='water'
  const span=x1-x0,n=Math.round(span/3.86),bay=span/n
  if(crown){
    for(let i=0;i<=n;i++){
      const x=x0+i*bay,h=3.33+.61*Math.cos(3*i+span)
      rock(g,'rock.l',x,y,z0-1.16,2.44,h,1.53)
      c('shale',x,y+1.55,z0-.52,.43,.65,3.1,7)
      if(i===n)continue
      const u=x+bay/2
      g.at(u,y,z0-.19,()=>{
        const spring=3.03+(industrial ? .32:.6)
        for(const a of sides){
          path(industrial?'web':'gneiss',.225,[a*bay/2,2.64,0],[a*bay*.31,spring+.22,0],[0,spring+.55,0])
          path('bell',.044,[a*bay/2,2.72,.208],[a*bay*.31,spring+.26,.208],[0,spring+.59,.208])
          if(!industrial)c('shale',a*bay*.33,3.21,-.36,.31,.04,.6+.21*a,6)
        }
        if(i===Math.floor(n/2)||style==='hall'){
          r('web',[0,spring+.56,0],[0,3.75,0],.064)
          prop(g,'soundCone',0,3.01,0,.66)
          g.o('bell',0,3.009,0,.078,.091,.078)
        }else if(industrial)prop(g,i%2?'gauge':'axisMark',0,3.02,0,i%2 ? .76:.42)
        else geode(g,0,2.994,-.21,.56,false)
      })
    }
    if(key==='river_ferry_shed') {
      b('sump',0,y-.16,z0-3.16,span,.16,2.63)
      for(let i=0;i<18;i++)b('vein',Math.cos(i*7)*span*.42,y-.07,z0-3.06+Math.sin(i),.68,.01,.023)
    }
  }
  // 侧廊外侧的管排、撑架、冷萤石沿真实楼板边线退让。
  const rows=Math.round((z1-z0)/3.86)
  for(const a of sides){
    const x=a<0?x0:x1
    for(let i=0;i<rows;i++){
      const z=z0+(i+.5)*(z1-z0)/rows
      g.at(x,y,z,()=>{
        b('shale',0,1.5,-.61,3.84,3,.76)
        for(const h of [.48,2.73])r(industrial?'oxide':'web',[-2,h,-1],[2,h,-1],.105)
        if(!crown&&z< -3) return
        if(industrial){
          b('web',0,3.09,-.34,3.87,.21,.44)
          prop(g,style==='lift'?'cableReel':'pipeValve',0,3.18,-.38,.66)
          for(const j of sides)b('bell',j*.72,3.185,-.287,.11,.086,.41)
        } else {
          rock(g,'rock.m',0,2.62,-.79,3.36,1+.28*Math.sin(z),1.12)
          if((i+a)%3!==0)geode(g,0,3,-.58,water ? .54:.78,false)
        }
      },-a*half)
    }
  }
  if(floor!==0)return
  // 低矮前切口保留 2.26 米入口。两组吊索在剖面外收尾。
  for(const a of sides) {
    const x=a*(x1+1.25)/2
    b(water?'sump':'bedrock',x,.05,z1+.65,x1-1.25,.16,.82)
    for(let i=2;i<x1;i+=2){
      b('web',a*i,.312,z1+.31,.18,.56,.3)
      if(industrial)b('warning',a*i,.432,z1+.31,.197,.084,.317)
      else if(i%4===2)geode(g,a*i,.14,z1+.62,.43,false)
    }
  }
}

// 每段梯跑独立扣除。轨枕和导流槽镶在引道的织物表面，不跨越隔墙与门槛。
function railBed(g,style){
  const {room}=g.ctx,{b}=g
  const rail=['lift','rail','iron'].includes(style)
  for(const lane of room.corridors){
    if(lane.theme!=='entry')continue
    const x=(lane.x0+lane.x1)/2
    for(let z=lane.z1-.5;z>lane.z0+.23;z-=.47){
      if(room.stairs.some(s=>s.runs.some(q=>x+1>q.x0&&x-1<q.x1&&z+.24>q.z0&&z-.24<q.z1)))continue
      if(room.solids.some(q=>q.y===lane.y&&Math.abs(x-q.x)<q.halfX+1&&Math.abs(z-q.z)<q.halfZ+.24))continue
      if(rail)b('pitwood',x,.034,z,1.61,.018,.128)
      for(const a of sides){
        b(rail?'steel':'bell',x+a*.59,.054,z,rail ? .082:.033,.024,.47)
        b(rail?'lip':'quartz',x+a*.738,.048,z,.059,.019,.059,0,Math.PI/4)
      }
    }
  }
}
function archCaps(g,style){
  const {room}=g.ctx
  for(const w of room.partitions)for(const o of w.openings){
    const across=w.axis==='x'
    // 只在墙顶的 0.3 米带内落件，夹层楼板底 y=2.752 处留空。
    const x=across?o.center:w.at,z=across?w.at:o.center
    if(!w.floor&&room.surfaces.some(s=>s.floor>0&&z-(across ? .24:o.width/2+.24)<s.z1))continue
    g.at(x,w.y+2.7,z,()=>{
      g.b('web',0,.064,0,o.width+.33,.128,.29)
      for(const a of sides){
        g.b('bell',a*(o.width/2+.07),.14,0,.15,.26,.318)
        g.b('oxide',a*.51,.143,0,.97,.043,.19)
      }
      if(style==='lift'||style==='rail')prop(g,'gauge',0,.123,0,.404)
      else g.c('quartz',0,.253,0,.023,.155,.287,6)
    },across?0:-half)
  }
}
// 地下窗龛只借用外围墙的窗座。交替布置背光矿脉、铜管检修口与调度图。
// 轮廓限制在窗座宽度及墙前 0.29m 内，灯具和挂毯仍由公共装配器排布。
function pitWindows(g,style) {
  const {k,b,r,c,t}=g
  let count=0
  return {...k,addModel(name,opt){
    if(name!=='interior.hallPendant'||opt.scale<.7)return k.addModel(name,opt)
    // 吊具占用公共吊灯已避开梯井的挂点，悬底不低于 2.11 米。
    const rail=style==='rail'||style==='lift'
    g.at(opt.x,opt.y,opt.z,()=>{
      for(const s of sides){
        r('web',[s*.57,1.16,0],[0,1.81,0],.044)
        t('bell',s*.43,1.337,0,.081,.023)
      }
      t('web',0,1.16,0,.62,.061,half)
      if(rail||style==='hall'){
        c('bell',0,.7,0,.253,.431,.793,14)
        c('bell',0,.254,0,.431,.56,.132,14)
        for(const h of [.207,.499,1.012])t('lip',0,h,0,h>.9 ? .294:h>.32 ? .405:.543,.031,half)
        g.o('flame',0,.142,0,.127,.136,.127)
        for(const s of sides)prop(g,'chainLamp',s*.617,1.15,0,.524)
      }else{
        for(let i=0;i<6;i++){
          const x=.459*Math.cos(i*Math.PI/3),z=.459*Math.sin(i*Math.PI/3)
          const d=.469+.224*Math.sin(i*2)
          r('lip',[x,1.19,z],[x,d,z],.024)
          c('quartz',x,d,z,.108,.021,.413,5)
        }
        prop(g,'chimeLantern',0,.111,0,.633)
      }
    },0,opt.scale)
  },add(name,opt){
    if(name!=='glassWindow'&&name!=='stainedWindow')return k.add(name,opt)
    const bay=count++
    g.at(opt.x,opt.y,opt.z,()=>{
      b('web',0,.81,0,1.67,1.64,.113)
      b('bedrock',0,.805,.066,1.51,1.483,.034)
      if(style==='rail'&&bay%3===0) prop(g,'routeChart',0,.34,.107,.471)
      else if(['lift','rail','iron'].includes(style)&&bay%3!==2){
        for(const s of sides)b('oxide',s*.545,.799,.099,.131,1.43,.122)
        t('bell',0,.817,.12,.447,.048)
        prop(g,bay%2?'axisMark':'gauge',0,.344,.117,bay%2 ? .461:.813)
        for(let i=0;i<3;i++)b(i===bay%3?'flame':'warning',i*.164-.161,.251,.122,.104,.105,.049)
      }else{
        for(let i=-2;i<=2;i++){
          const x=i*.243,h=.76+.34*Math.cos(bay+i*4)
          g.at(x,.108,.105,()=>{
            c(i%2?'vein':'oxide',0,h*.42,0,.083,.139,h*.84,5)
            c('quartz',0,h*.84+.107,0,.011,.083,.222,5)
          },0,[1,1,.4])
        }
        for(const s of sides)r('web',[s*.725,.683,.13],[s*.31,1.5,.13],.048)
      }
      for(const h of [.042,1.589])b('bell',0,h,.1,1.64,.081,.131)
    })
  }}
}

// 沿实墙走管，门洞两边分别封头。悬挂矿灯只在无夹层的墙段中部放置。
function conduit(g,style){
  const {room}=g.ctx
  for(const w of room.solids){
    if(w.kind!=='wall')continue
    const along=w.halfX>w.halfZ,len=2*Math.max(w.halfX,w.halfZ)-.78
    if(len<1.35)continue
    const clear=w.y>0||room.surfaces.length===1||w.z-w.halfZ> -2.7
    g.at(w.x,w.y,w.z,()=>{
      for(const s of sides){
        g.r('oxide',[-len/2,2.49,s*.163],[len/2,2.49,s*.163],.055)
        for(const a of sides)g.b('bell',a*(len/2-.12),2.49,s*.159,.105,.151,.154)
      }
      if(!clear)return
      for(const s of sides){
        const x=s*len*.39
        g.b('steel',x,2.837,0,.15,.28,.28)
        g.b('lip',x,2.989,0,.19,.032,.31)
      }
      g.b('web',0,2.827,0,len*.78,.11,.123)
      if(style==='lift'||style==='rail'){
        for(const a of sides)prop(g,'pitLamp',a*len*.27,2.874,0,.518)
        prop(g,'soundCone',0,2.852,0,.436)
      } else geode(g,0,2.828,0,.463,false)
    },along?0:-half)
  }
}

function render(g,key) {
  const {k,ctx}=g
  const [style,...items]=plans[key].split(' ')
  const [floor,upper,wall,trim,metal,runner]=palettes[style]
  const outside=key.startsWith('surface_')||key==='fort_quartermaster'
  const interior=outside?ctx:{...ctx,addLight:spec=>{
    if(spec.kind==='window')ctx.addLight?.({...spec,kind:'crystal',color:0x7bdbff,intensity:.43})
    else ctx.addLight?.(spec)
  }}
  assembleCityRoom(outside?k:pitWindows(g,style),interior,{
    style:style==='wood'?'timber':'stone',floor,upper,wall,trim,metal,runner,
    window:style==='hall'?'stainedWindow':'glassWindow',
    remap:{gold:'bronze',cedarWood:'darkWood',daylight:style==='wood'?'light':'crystal'},
    surface:s=>cavern(g,s,style,key),
    zone({w,d,index,fit}){
      const item=items[index]
      if(!item)return false
      // 柜台下嵌入铜包边的石质检修板，外包仍按实册控制。
      g.b('grating',0,.014,0,w-.02,.021,d-.014)
      for(const a of sides){
        g.b('lip',0,.028,a*(d/2-.034),w-.064,.007,.032)
        for(const side of sides)g.c('rivet',side*(w/2-.045),.032,a*(d/2-.056),.033,.039,.022,6)
      }
      if(item.startsWith('@')){
        let placed
        k.withTransform({y:.019},()=>{placed=fit('interior.'+item.slice(1))})
        return placed
      }
      g.at(0,.024,0,()=>exhibit(g,item),0,[w/2.36,1,d/1.24])
      return true
    },
    decorate(area){
      const {at,front}=ctx.room.zones.find(v=>v.roomId===area.id)
      const cold=style==='water'||style==='shard'||(style!=='wood'&&area.floor===1)
      g.light([at.x+.48*(front.x-at.x),at.y+1.92,at.z+.48*(front.z-at.z)],
        cold?0x81dbff:0xffb365,.73,6.7,{kind:cold?'crystal':'room',pool:2.3,drop:1.86})
    }
  })
  railBed(g,style)
  archCaps(g,style)
  conduit(g,style)
  commonCityFurniture(k,ctx)
}

export function build(k,ctx){
  const key=(ctx.hookId??ctx.id??ctx.room.model).split('.').at(-3)
  const g=kit(k,ctx)
  if(ctx.room?.planV4)return vaultedRoom(g,key)
  if(ctx.room)return render(g,key)
  // 资源清单离线检查没有 room，只预览本门牌的标志器物。
  const [,item]=plans[key].split(' ')
  if(item.startsWith('@'))k.add('table')
  else exhibit(g,item)
}
export function fitShell(k,key,ctx){
  if(ctx.room)return build(k,ctx)
  prop(kit(k,ctx),'pitLamp',0,1,0,.78)
}

// 离线挂点目录由 atlas + cityInterior 的实册导出。游戏装配始终读取 ctx.room。
const catalogue={
  'mdl.mornhall.lift_one.i.main':[["井牌",3,0,4,3,3],["换层杆",-12,0,0,-11,0],["曳引压力表",5,3,-14,5,-13],["落尘门厅",-3,0,6,-3,7],["铁笼候行间",5,0,10,6,10],["钢缆检修室",2,0,-14,2,-13],["信号室",-11,3,-9,-10,-9]],
  'mdl.mornhall.surface_blockhouse.i.main':[["行李台",-3,0,10,-3,9],["换哨板",10,0,-3,11,-3],["地表线路图",-6,3,-10,-6,-9],["调度室",-8,0,-10,-8,-9],["托运间",4,0,-10,4,-9],["阁间",8,3,-10,8,-9]],
  'mdl.mornhall.central_station.i.main':[["剪票口",-3,0,11,-3,10],["轨道图",-14,0,0,-13,0],["调度台",6,3,-11,6,-10],["托运间",11,0,-3,12,-3],["蒸汽机务间",0,0,-11,0,-10],["信号阁",-8,3,-11,-8,-10]],
  'mdl.mornhall.miners_guildhall.i.main':[["矿班表",3,0,4,3,3],["工具栏",1,0,-10,1,-9],["矿权簿",6,3,-10,6,-9],["门厅",3,0,6,3,7],["阁间",-9,3,-10,-9,-9]],
  'mdl.mornhall.nightwatch_post.i.main':[["铜片盒",3,0,13,3,12],["警戒员席",-12,0,0,-11,0],["古道图",5,3,-13,5,-12],["会客室",-6,0,-10,-5,-10],["档案室",6,0,-13,6,-12],["阁间",-11,3,-9,-10,-9]],
  'mdl.mornhall.deep_school.i.main':[["样本架",-3,0,4,-3,3],["掘进台",-7,0,-10,-7,-9],["爆破图",5,3,-10,5,-9],["书库",6,0,-10,6,-9],["门厅",-5,0,6,-5,7],["备课间",6,0,6,6,7],["阁间",-7,3,-10,-7,-9]],
  'mdl.mornhall.ore_exchange.i.main':[["矿石秤",-3,0,11,-3,10],["议价台",-9,0,-11,-9,-10],["库存账",-6,3,-11,-6,-10],["会客室",0,0,-11,0,-10],["档案室",9,0,-11,9,-10],["阁间",7,3,-11,7,-10]],
  'mdl.mornhall.cart_derby.i.main':[["车号板",-3,0,13,-3,12],["赛道沙盘",-15,0,-7,-14,-7],["赔率表",-7,3,-13,-7,-12],["看台",-15,0,7,-14,7],["选手室",12,0,-6,13,-6],["器材间",12,0,6,13,6],["备战室",0,0,-13,0,-12],["阁间",8,3,-13,8,-12]],
  'mdl.mornhall.steam_grotto.i.main':[["更衣柜",-9,0,3,-8,3],["蒸汽池",-14,0,-9,-13,-9],["洞壁卧榻",6,3,-13,6,-12],["茶憩间",-14,0,0,-13,0],["蒸室",-14,0,8,-13,8],["浴衣间",11,0,-6,12,-6],["司水间",14,0,0,13,0],["花汤间",11,0,6,12,6],["阁间",-8,3,-13,-8,-12]],
  'mdl.mornhall.stonewindow_inn.i.main':[["钥匙架",-3,0,4,-3,3],["前台",12,0,-3,13,-3],["石窗床",-7,3,-12,-7,-11],["客房",-13,0,6,-13,7],["门厅",3,0,6,3,7],["茶室",-3,0,-12,-3,-11],["客舍",8,3,-12,8,-11]],
  'mdl.mornhall.doll_repair.i.main':[["铜件柜",-3,0,-11,-3,-10],["修理台",11,0,-5,12,-5],["魂偶档案",-7,3,-11,-7,-10],["病房",11,0,5,12,5],["药局",-13,0,6,-13,7],["门厅",3,0,6,3,7],["阁间",8,3,-11,8,-10]],
  'mdl.mornhall.lamp_tavern.i.main':[["委托板",-3,0,4,-3,3],["矿灯架",-8,0,-13,-8,-12],["领队席",6,3,-13,6,-12],["雅座",7,0,-13,7,-12],["备餐间",-12,0,6,-12,7],["门厅",-3,0,9,-2,9],["储粮间",7,0,6,7,7],["阁间",-8,3,-13,-8,-12]],
  'mdl.mornhall.p.bunk_niche.i.main':[["会客厅",3,0,4,3,3],["起居间",-12,0,0,-11,0],["卧房",5,3,-11,5,-10],["门厅",-3,0,6,-3,7],["膳间",6,0,6,6,7],["客房",2,0,-11,2,-10],["藏书间",-7,3,-11,-7,-10]],
  'mdl.mornhall.p.window_flat.i.main':[["会客厅",-3,0,2,-3,3],["起居间",-10,0,-8,-9,-8],["卧房",4,3,-11,4,-10],["书斋",-8,0,-2,-8,-1],["膳间",-10,0,7,-9,7],["客房",-1,0,-9,-2,-9],["衣帽间",5,0,-11,5,-10],["藏书间",-9,3,-8,-8,-8]],
  'mdl.mornhall.p.gallery_house.i.main':[["会客厅",-3,0,-11,-3,-10],["起居间",12,0,-6,11,-6],["卧房",-5,3,-11,-5,-10],["书斋",8,0,5,9,5],["膳间",-11,0,6,-11,7],["门厅",3,0,6,3,7],["藏书间",7,3,-11,7,-10]],
  'mdl.mornhall.p.dome_suite.i.main':[["会客厅",-3,0,2,-3,3],["起居间",-6,0,-12,-6,-11],["卧房",-4,3,-12,-4,-11],["书斋",7,0,-12,7,-11],["膳间",-12,0,6,-12,7],["门厅",-3,0,9,-2,9],["衣帽间",6,0,6,6,7],["藏书间",7,3,-12,7,-11]]
}
export const zones=Object.fromEntries(Object.entries(catalogue).map(([id,rows])=>[
  id,rows.map(([label,x,y,z,u,v])=>({label,at:[x,y,z],front:[u,y,v]}))
]))
export const models=Object.fromEntries(Object.keys(catalogue).map(id=>[id.slice('mdl.mornhall.'.length),build]))

// 凿成扁拱的岩龛。拱石逐段顺着券线旋转，中间的青铜锁石装一枚六棱晶灯。
function rockArch(g,w,cold,lit){
  const {b,c,r}=g
  const radius=w*.5,shoulder=1.59,rise=.81
  const p=a=>[radius*Math.cos(a),shoulder+rise*Math.sin(a)]
  for(const s of sides){
    const x=s*radius
    for(let i=0;i<4;i++)b(i%2?'stratum':'gneiss',x,.207+i*.394,.137,.26,.403,.32,0,.03*s)
    b('footstone',x,.22,.166,.37,.38,.36)
    b('bell',x,shoulder,.17,.36,.15,.37)
    b('oxide',x-s*.116,1,.31,.056,1.24,.079)
  }
  for(let i=0;i<9;i++){
    const [x,y]=p(Math.PI*i/9),[u,v]=p(Math.PI*(i+1)/9)
    const key=i===4
    b(key?'bell':i%2?'oreSeam':'stratum',(x+u)/2,(y+v)/2,.154,
      Math.hypot(x-u,y-v)+.048,key?.41:.294,key?.39:.32,0,0,Math.atan2(v-y,u-x))
    r('lip',[x,y-.1,.326],[u,v-.1,.326],.024)
  }
  c('oxide',0,2.215,.34,.089,.206,.145,8)
  c(lit?(cold?'quartz':'flame'):'sootGlass',0,2.033,.34,.135,.076,.27,6)
  c('bell',0,1.875,.34,.126,.059,.073,6)
}

// 器具由实册工作面接管朝向与占地。地表配重架、石窗钥匙柜和卧铺票亭各有自己的轮廓。
function furnishing(key,c,clusters){
  if(c.feature)return
  const name=c.asset.split('.').at(-1),ground=c.at.y===0,first=c===clusters[0]
  const instrument=a=>/\.(organ|piano)(\.|$)/.test(a.asset)
  const tea=a=>a.asset.endsWith('.lowTable')||a.decor?.some(id=>id.endsWith('.teaSet'))
  // 只有礼拜厅保留第一架琴，茶肆各留一处茶席，其余席位改作本行的器具。
  if(instrument(c)){
    if((key==='axis_shrine'||key==='toplight_niche')&&clusters.find(instrument)===c)return
    if(key.includes('inn'))return 'luggage'
    return /shrine|niche/.test(key)?'chimeLantern':'shiftBoard'
  }
  if(tea(c)){
    if(/tea_counter|tea_hut/.test(key)&&clusters.find(tea)===c)return
    if(/station|ticket|signal|shaft_post/.test(key))return 'waiting'
    if(/school|survey|ore_|quartz/.test(key))return 'samples'
    if(/inn|quartermaster|drygoods|grotto/.test(key))return 'luggage'
    if(/shrine|toplight/.test(key))return 'chimeLantern'
    if(/armory|smithy|repair|grease/.test(key))return 'repairVice'
    if(/desk|house|press|guild/.test(key))return 'tariffLedger'
    return 'mess'
  }
  if(key==='lift_one'&&ground&&name==='jobBoard'&&!c.workface)
    return c.at.z<0?'gauge':'shiftBoard'
  if(key==='stonewindow_inn'){
    if(first&&ground)return 'keys'
    if(c.kind==='sleep')return ground?'minersCot':'alcove'
  }
  if(key==='surface_wayfarer_inn'&&first&&ground)return 'checkroom'
  if(key==='station_ticket_inn'){
    if(name==='ticketWindow'&&c.at.y>0)return 'ticket'
    if(c.kind==='sleep')return 'sleeper'
    if(ground&&name==='booth')return 'waiting'
  }
  if(key==='dome_canteen'&&name==='round4')return 'mess'
  if(key==='surface_wayfarer_inn'&&name==='crateStack')return 'luggage'
  if(!first||!ground)return
  return ({
    lift_one:'cage',lift_two:'counterweight',lift_three:'chainBlock',river_ferry_shed:'ferry',
    cart_derby:'oreTruck',ore_exchange:'assayScales',ore_weigh_station:'assayScales',
    deep_school:'samples',vein_survey_hall:'strata',quartz_lamp_shop:'lamps',steam_grotto:'spring',
    cable_grease_shop:'cableReel',shaft_post:'gauge',rail_armory_booth:'watchRack',
    bridge_signal_box:'signal',bridge_lamp_post:'lamps',doll_repair:'repairVice'
  })[key]
}
function mineFitting(g,item,lit,index){
  const {b,r,c,t}=g
  if(item==='waiting'){
    // 候车排椅，右端夹一只黄铜票盒，靠背直接铆在椅腿上。
    for(const s of sides){
      const x=s*.91
      b('web',x,.28,0,.1,.56,.85)
      b('bell',x,.86,-.34,.1,.92,.14)
      b('lip',x,.7,.07,.1,.08,.78)
      b('web',x,.6,.41,.08,.28,.08)
    }
    for(const z of [-.23,.04,.31])b('pitwood',0,.51,z,2.13,.12,.25)
    for(const h of [.86,1.13])b('bunk',0,h,-.24,2.09,.22,.12)
    prop(g,'brassTickets',.59,.57,.1,.49)
    prop(g,'routeChart',0,1.28,-.34,.47)
    b('web',0,1.28,-.34,1.94,.12,.13)
    return
  }
  if(item==='luggage'){
    for(const s of sides){
      b('web',s,1,0,.13,2,.83)
      b('lip',s,1.86,0,.15,.11,.9)
    }
    for(const h of [.11,1.04,1.95])b('pitwood',0,h,0,2.19,.13,1)
    prop(g,'bunkChest',0,.18,0,.9)
    prop(g,'lunchPail',-.54,1.11,0,.94)
    prop(g,index%2?'bunkChest':'brassTickets',.39,1.11,0,.61)
    return
  }
  if(item==='mess'){
    b('pitwood',0,.87,-.19,2.14,.12,.76)
    b('bell',0,.86,.2,2.15,.08,.055)
    for(const s of sides){
      b('web',s*.86,.42,-.19,.15,.84,.68)
      c('web',s*.61,.22,.38,.095,.17,.44,7)
      c('bunk',s*.61,.47,.38,.209,.19,.1,8)
    }
    prop(g,'stewPot',-.47,.94,-.19,.55)
    prop(g,'lunchPail',.55,.93,-.18,.81)
    return
  }
  if(item==='spring'){
    prop(g,'pressureBath',0,0,0,[.82,1,.43])
    for(const s of sides){
      const u=s*.78
      c('oreSeam',u,.66,-.38,.16,.31,1.39,6)
      r('bell',[u,1.26,-.38],[u,1.26,-.11],.084)
      c('oxide',u,1.18,-.11,.088,.086,.26,7)
      c('sump',u,.91,-.11,.04,.055,.34,6)
    }
    b('shale',0,1.01,-.49,1.55,1.08,.18)
    prop(g,'gauge',0,.89,-.36,.72)
    return
  }
  if(item==='minersCot'){
    // 楼下通铺用矮石座，保留枕端的凿槽和铜包角，楼上客房仍有整座石龛。
    b('footstone',0,.15,0,2.14,.3,1.06)
    b('pitwood',0,.32,0,2.16,.11,1.08)
    for(const s of sides){
      b('stratum',s*1.01,s<0?.46:.32,0,.18,s<0?.92:.64,1.13)
      b('bell',s*1.01,s<0?.92:.64,0,.21,.048,1.14)
    }
    b('chalk',0,.44,0,1.9,.14,1.03)
    b('salt',-.69,.57,0,.39,.16,.91,0,0,-.1)
    b(index%2?'felt':'warning',.26,.55,0,1.3,.12,1.04)
    for(const u of [.57,.71])b('bunk',u,.62,0,.052,.028,1.04)
    b('felt',.19,.39,.51,.65,.41,.046)
    return
  }
  if(item==='alcove'||item==='sleeper'){
    const sleeper=item==='sleeper'
    const quilt=['warning','felt','bunk'][index%3]
    for(const side of sides){
      b(sleeper?'cageSkin':'stratum',side*1.01,1.03,0,.16,2.06,1.12)
      b('bell',side*1.01,1.91,.57,.18,.15,.06)
      if(!sleeper)b('gneiss',side*.82,1.96,0,.55,.24,1.13,0,0,side*-.51)
    }
    b('footstone',0,2.13,0,2.2,.16,1.14)
    b(sleeper?'pitwood':'oreSeam',0,1.11,-.54,1.95,2.04,.08)
    for(const y of sleeper?[.19,1.1]:[.36]){
      b('pitwood',0,y,0,1.88,.21,1.09)
      b('chalk',0,y+.165,0,1.87,.125,1)
      b(quilt,.25,y+.25,.06,1.35,.1,1)
      b('salt',-.69,y+.31,0,.38,.17,.87,0,0,-.08)
      r('lip',[-.97,y+.8,.53],[.97,y+.8,.53],.037)
      for(let j=0;j<3+index%4;j++)b('felt',.86-.13*j,y+.53,.54,.14,.57,.06,0,j%2?.42:-.42)
    }
    if(sleeper)for(let i=0;i<4;i++)b('lip',-.76,i*.26+.14,.55,.39,.062,.049)
    else{
      b('oxide',0,1.53,-.44,1.87,.04,.15)
      for(const s of sides)c(lit?'vein':'oxide',s*.68,1.72,-.38,.04,.1,.35,6)
    }
    return
  }
  if(item==='checkroom'){
    // 工具寄存台与楼梯相邻。配重砝码放在低座一端，另一端留给矿镐和领用牌。
    plinth(g,.15)
    prop(g,'counterweight',-.69,.2,0,.55)
    for(const s of sides)b('cageSkin',.35+s*.56,.46,0,.105,.56,.72)
    b('pitwood',.35,.76,0,1.37,.109,.8)
    prop(g,'minersPick',.17,.21,.26,.46)
    prop(g,'brassTickets',.18,.814,0,.54)
    if(lit)prop(g,'pitLamp',.76,.815,0,.38)
    return
  }
  if(item==='ticket'){
    plinth(g,.86)
    for(const s of sides){
      b('cageSkin',s,1.41,-.19,.19,1.86,.5)
      b('brass',s*.79,1.59,-.15,.05,1.51,.12)
    }
    b('bell',0,2.19,-.13,2.17,.19,.68)
    b('warning',0,1.95,-.19,1.98,.38,.11)
    prop(g,'gauge',0,1.64,-.06,.78)
    prop(g,'punchClock',-.63,.87,0,.53)
    prop(g,'brassTickets',.36,.87,0,.47)
    return
  }
  if(item==='samples'){
    plinth(g,.81)
    b('stratum',0,1.48,-.42,2.12,1.34,.22)
    for(const h of [.89,1.49]){
      b('pitwood',0,h,-.06,2.18,.09,.9)
      prop(g,'coreSamples',0,h+.04,-.04,.84)
      b('lip',0,h+.06,.4,2.18,.075,.063)
    }
    return
  }
  exhibit(g,item)
  if(item==='keys'){
    b('stratum',0,.79,0,2.22,.136,1.12)
    prop(g,'tariffLedger',-.31,.875,.23,.58)
    prop(g,'chimeLantern',.7,.855,.18,.45)
    for(const s of sides)b('oreSeam',s*1.03,1.42,-.29,.17,1.62,.37)
    b('footstone',0,2.19,-.29,2.22,.21,.54)
  }else if(item==='cage'){
    for(const s of sides)b('bell',s*.85,1.98,-.01,.26,.13,.87)
    prop(g,'gauge',.72,1.32,.37,.44)
    b('warning',0,.28,.49,1.96,.07,.12)
  }
}

// 只给当层外露墙安装窄壁龛。角点和长度取自实际楼板，入口墙、踏步、隔断口不占用。
function vaultedRoom(g,key){
  const {k,ctx}=g,{room}=ctx,plan=room.planV4
  const [style,...items]=plans[key].split(' ')
  const [,upper,,trim,metal,runner]=palettes[style]
  const outside=/^surface_|^fort_/.test(key)
  const machine=style==='lift'||style==='iron'||style==='rail'
  const salt=style==='water',wood=style==='wood'
  const lit=!roomUnlit(ctx)
  const desk=plan.clusters.find(c=>!c.at.y&&c.workface)
  const counter=desk&&furnishing(key,desk,plan.clusters)
  const options={
    entryShade:machine?'hood':'cage',
    style:wood?'timber':style==='hall'?'gothic':'stone',floor:'mornhallFloorShale',
    upper:machine?'rivetSteel':upper,wall:outside?'weatheredStone':salt&&key!=='river_ferry_shed'?'mornhallOreVein':'mornhallCutRock',
    trim:machine?'mornhallRoofCage':trim,metal,runner,
    window:style==='hall'?'stainedWindow':'glassWindow',
    remap:{gold:'bronze',daylight:outside?'daylight':wood?'light':'crystal',iron:'mornhallRoofCage'},
    feature(k,c,w,d){
      if(key==='steam_grotto'&&!c.at.y&&c.asset.endsWith('.roundPool')){
        // 洞泉的乳浊水面。用细小的涟漪代替整面的镜面高光。
        const r=Math.min(w,d)*.483
        k.cylinder('glazedTile',0,.312,0,r,r*.89,.624,24)
        for(const y of [.186,.476,.608])k.ring('bronze',0,y,0,r*(.89+y*.18),.038,Math.PI/2)
        k.cylinder('glass',0,.627,0,r*.91,r*.91,.018,32,0x256476)
        k.ring('marble',0,.653,0,r*.965,.071,Math.PI/2)
        for(const [x,z,size] of [[.29,.14,.193],[-.12,-.32,.29],[-.12,-.32,.21]])
          k.ring('glass',x*r,.647,z*r,r*size,.011,Math.PI/2)
        return true
      }
      if(key==='lift_one'&&!c.at.y&&c.workface&&c.asset.endsWith('.crateStack')){
        // 井口交班位只留一列矮箱，靠内侧放饭盒和票夹。
        const g=kit(k,ctx)
        k.box('cedarWood',0,.08,0,w,.16,d)
        prop(g,'bunkChest',-w*.17,.16,0,Math.min(.79,w*.31,d*.84))
        prop(g,'lunchPail',w*.304,.16,0,Math.min(.74,d*.8))
        return true
      }
      const item=furnishing(key,c,plan.clusters)
      if(item==='waiting'&&key==='station_ticket_inn'){
        // 靠背下是单排座椅，前方给行李秤留位，两件家具分别让视。
        k.withTransform({z:-d*.19,scale:[w/2.28,1,d*.5/1.21]},()=>mineFitting(kit(k,ctx),item,lit,0))
        // 列车到达牌的照明沿候车椅靠背上方横置。
        for(const s of sides)k.rod('castIron',[s*w*.36,.43,-d*.29],[s*w*.36,2.22,-d*.29],.038)
        k.box('darkWood',0,1.97,-d*.29,w*.8,.42,.11)
        k.box('brass',0,2.22,-d*.29,w*.85,.09,.34)
        k.box(lit?'paper':'basalt',0,2.14,-d*.24,w*.71,.068,.15)
        for(let i=-3;i<=3;i++)k.box('brass',i*w*.098,1.93,-d*.29+.065,w*.065,.17,.024)
        return true
      }
      if(!item)return false
      const scale=[w/2.28,Math.min(1,.68+w*.16),d/1.21]
      if(item==='spring')scale[2]*=.7
      k.withTransform({scale,z:item==='spring'?-d*.111:0},()=>mineFitting(kit(k,ctx),item,lit,plan.clusters.indexOf(c)))
      return true
    }
  }
  if(key==='steam_grotto')options.wetFloor='slate'
  if(key==='steam_grotto')options.lowFixture=(k,c,w,d)=>{
    if(c.at.y||!c.asset.endsWith('.squarePool'))return
    // 前排的擦浴凳贴着台脚，铜管与压力浴槽剖开后仍可以看见座板。
    const z=d*.355
    for(const x of sides)k.box('darkWood',x*w*.28,.198,z,.128,.396,d*.196)
    for(const t of [-1,0,1])k.box('cedarWood',0,.431,z+t*d*.069,w*.738,.086,d*.061)
    for(let i=0;i<2;i++)k.box('linen',w*.19,.522+i*.084,z,.73,.091,d*.164,0,i*.11)
    k.cylinder('wood',-w*.19,.604,z,.23,.184,.26,12)
    k.ring('brass',-w*.19,.677,z,.231,.017,Math.PI/2)
  }
  if(key==='station_ticket_inn'){
    options.slabDetail=(raw,s)=>{
      // 卧铺过道的窄毡从屏风通口起铺，避开梯井、回廊边和转台。
      const screen=room.partitions.find(b=>b.floor===s.floor&&b.axis==='z')
      if(screen&&s.y>2.35){
        const start=screen.at+.18,z=screen.openings[0].center
        const end=Math.min(s.x1-.3,start+6.48),len=end-start
        const q=kit(raw,ctx),mid=(start+end)/2
        q.b('felt',mid,s.y+.015,z,len,.021,1.27)
        for(const side of sides){
          q.b('warning',mid,s.y+.028,z+side*.55,len,.01,.075)
          q.b('lip',mid,s.y+.028,z+side*.49,len,.01,.021)
          for(let i=0;i<3;i++)q.b('bunk',mid+side*(len*.5-.13-i*.104),s.y+.029,z,.055,.012,1.01)
        }
      }
      if(s.floor!==0||!desk||counter!=='waiting')return
      const q=kit(raw,ctx)
      q.at(desk.at.x,s.y,desk.at.z,()=>{
        q.b('web',0,.073,.72,2.34,.14,.94)
        q.b('grating',0,.172,.72,2.19,.084,.86)
        for(const side of sides)q.b('bell',side*1.11,.168,.72,.052,.057,.88)
        prop(q,'bunkChest',-.46,.214,.72,.64)
        prop(q,'lunchPail',.55,.214,.72,.57)
        prop(q,'brassTickets',.87,.214,.72,.32)
      },desk.yaw)
    }
    // 由车站伸入旅舍的挑钟，黄铜时标与到点指针双面可读。
    options.gateDetail=(raw,half,h)=>{
      const q=kit(raw,ctx),u=half+.08,v=1.18
      q.r('web',[u,h-.22,.1],[u,h-.22,v+.11],.053)
      q.r('bell',[u,h-.78,.11],[u,h-.22,v-.13],.034)
      q.r('web',[u,h-.22,v],[u,h-.55,v],.061)
      q.o('chalk',u,h-.96,v,.46,.46,.078)
      for(const s of sides){
        const z=v+s*.084
        q.t('bell',u,h-.96,z,.46,.05)
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6
          q.b('web',u+Math.sin(a)*.362,h-.96+Math.cos(a)*.362,z,.03,.104,.025,0,0,-a)
        }
        q.r('web',[u-.21*s,h-.91,z],[u,h-.96,z],.032)
        q.r('web',[u,h-.96,z],[u+.14*s,h-.69,z],.023)
      }
    }
  }
  if(key==='river_ferry_shed'){
    options.sillDetail=(raw,width,wall)=>{
      if(wall!=='E')return
      // 圆舷窗下挂双桨，窗台两端绕回收的缆绳。
      const w=Math.min(2.8,width-.25)
      for(const side of sides){
        const u=side*w*.31
        raw.box('brass',u,.68,.126,.072,.64,.154)
        raw.rod('cedarWood',[-w*.44,.68-side*.186,.226],[w*.44,.68+side*.186,.226],.043)
        raw.box('cedarWood',side*w*.36,.844,.235,w*.24,.146,.073,0,0,side*.13)
      }
      for(let i=0;i<3;i++)raw.ring('ropeHemp',w*.31,.52,.292+i*.046,.214+i*.015,.031)
    }
  }
  // 以各自的柜台、井笼和模型船为灯座。灯光跟随柜前操作方向，保留睡铺阴面。
  const glow={keys:0xffcc89,cage:0xffd798,checkroom:0xffd9a6,waiting:0xffc989,ferry:0xffcc89}[counter]
  if(glow&&lit){
    const slab=plan.slabs.find(s=>s.floor===0&&s.kind!=='landing')
    const {x,z}=desk.at,yaw=desk.yaw
    const reach=counter==='waiting'?-.55:.76
    const drop=counter==='ferry'?1.95:2.25
    g.light([x+Math.sin(yaw)*reach,drop,z+Math.cos(yaw)*reach],glow,.94,5.5,
      {kind:'room',drop,slab:slab.id,floor:slab.floor,shadow:false})
  }
  assembleCityRoom(k,ctx,options)
  commonCityFurniture(k,ctx)
  const [w,d]=plan.size
  const tool=items.filter(item=>Object.hasOwn(props,item))
  const active=room.surfaces.find(p=>p.floor===ctx.floor)??room.surfaces[0]
  const touched=new Set()
  for(const slab of plan.slabs){
    if(touched.has(slab.y)||slab.kind==='landing'||!roomVisible(ctx,slab.floor)||slab.y>active.y+2.25)continue
    const groups=plan.clusters.filter(a=>a.at.y===slab.y)
    if(!groups.length)continue
    const group=groups.find(a=>a.workface)??groups[0]
    const edges=slab.outline.flatMap((a,i)=>{
      const b=slab.outline[(i+1)%slab.outline.length]
      const width=Math.hypot(b.x-a.x,b.z-a.z)
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2
      const wall=Math.abs(z+d/2)<.08?'N':Math.abs(x-w/2)<.08?'E':Math.abs(x+w/2)<.08?'W':''
      if(!wall||width<3.1||(slab.y===0&&plan.door.wall===wall))return []
      const yaw={N:0,E:-half,W:half}[wall]
      const dist=Math.hypot(x-group.at.x,z-group.at.z)
      return [{x,z,width,yaw,dist,wall}]
    })
    const edge=edges.sort((a,b)=>a.dist-b.dist)[0]
    if(!edge)continue
    const {x,z,yaw,width,wall}=edge
    const y=slab.y,size=Math.min(width*.6,2.29)
    const cold=style==='shard'||salt||machine
    touched.add(y)
    const id=tool.length?tool[Math.abs(slab.floor)%tool.length]:'minersPick'
    const draw=kitRoot=>{
      const a=kit(kitRoot,ctx)
      a.at(x,y,z,()=>{
        a.b(wood?'pitwood':'cageSkin',0,1.35,.084,size,1.26,.16)
        a.b('footstone',0,.81,.21,size+.24,.147,.39)
        a.b('bell',0,.8,.417,size+.19,.042,.028)
        if((style==='shard'||salt)&&lit)seam(a,0,1,.22,size*.77,.73)
        else if(machine)for(const h of [1.12,1.38,1.64])a.r('oxide',[-size*.41,h,.21],[size*.41,h,.21],.042)
        const hanging=id==='chainBlock'
        prop(a,id,0,hanging?1.8:.9,.29,[.42,id==='signal'?.25:.42,.25])
        rockArch(a,size,cold,lit)
      },yaw)
    }
    const position=[x+.57*Math.sin(yaw),y+2.04,z+.57*Math.cos(yaw)]
    const spec={id:slab.id+'.mineral',slab:slab.id,floor:slab.floor,kind:cold?'crystal':'room',
      drop:2.04,distance:4.8,color:cold?0x9ad9ff:0xffbf77,intensity:.64,shadow:false}
    if(ctx.motion)ctx.motion({id:slab.id+'.alcove',pivot:[0,0,0],draw,update(group){
      group.userData.cutKind='roomWall'
      group.userData.wall=wall
      if(lit)group.userData.lights=[{...spec,point:group.position.clone().fromArray(position)}]
    }})
    else{
      draw(k)
      if(lit)g.light(position,spec.color,spec.intensity,spec.distance,spec)
    }
  }
}
