import {assembleCityRoom} from '../../building.js'
import {studio, sides, emitLight} from './materials.js'
import {put, pipe} from './props.js'

// 顺序对应蓝图 subRooms（工作面列表会先列出服务点，顺序不同）。
// @ 为实尺室内模型，+ 为桌面陈设，其余为落地组合。
const fittings = {
  central_furnace:'whiteFire trainingValve radiator locker pump +pressure closedLoop',
  heat_committee:'noticeBoard +ticketPress @refectory @archive +petition radiator +ledger mailSlot',
  boiler_union:'+petition closedLoop @refectory @archive unionBoard cloak',
  whitefire_parish:'+votive sunAltar @archive +votive @carvedScreen @cabinet.t2 +lamp +ledger @daybed',
  bell_niche:'+crackedBell +votive',
  cable_station:'+postScale +bell signalDesk capstan +serviceTools +travelClock',
  mirror_works:'+silverLens +serviceTools',
  cloak_tailor:'cloak +pelts',
  smokehouse:'jerky @hearth',
  ration_hall:'+ticketBox +rationScale @refectory soup +ledger @cabinet.t2',
  long_table:'soup @hearth @refectory +kettle +tankards logBin',
  hunters_cache:'sled pickStand jerky +serviceTools cloak +pelts +compass',
  steam_sauna:'locker bathTap @cedarBath saunaStove snowshoes logBin pineBench cloak',
  furnace_school:'noticeBoard trainingValve @archive radiator +mineChart +examKit +coreTray',
  heat_ticket_den:'chipsDesk +cards @casinoTable.t2 +ticketBox @archive cloak +ledger @cabinet.t2',
  frostlamp_inn:'locker @reception @daybed @cedarBath +kettle @hearth heatedCot @daybed',
  heatpipe_press:'noticeBoard +ticketPress',
  post_relay:'+postScale mailSlot',
  ice_clinic:'+triage +washBasin @wardBed @apothecary +salves @daybed heatedCot +towels',
  snow_armory:'+flareCase pickStand',
  mine_office:'survey pickStand radiator +coreTray +compass',
  rim_lookout:'tripod +compass',
  notary_cell:'+ledger @archive',
  sunwell_tea_hall:'+tankards @hearth',
  well_oil_booth:'+soulRack +lamp',
  frost_notary_desk:'+rationScale +ticketBox',
  valve_foundry:'trainingValve pump +coreTray +serviceTools radiator +mineChart @hearth',
  stoker_mess:'soup @hearth',
  dried_meat_stall:'jerky +rationScale',
  copper_pipe_depot:'closedLoop trainingValve +calorimeter +serviceTools locker +ledger pump',
  trestle_watch:'pickStand +flareCase',
  gallery_lantern_shop:'+lamp +silverLens',
  steam_noodle_bar:'+kettle soup',
  fur_trapper_guild:'+pelts +antlers',
  ledge_bunkhouse:'@reception cloak heatedCot bathTap +tankards radiator @daybed heatedCot',
  votive_chandlery:'+votive sunAltar',
  warm_reading_room:'@archive +ledger',
  cable_freight_shed:'capstan +postScale locker +serviceTools survey signalDesk +postBag',
  rope_ticket_booth:'+ticketBox +ticketPress',
  pulley_smith:'capstan +serviceTools',
  windbreak_soup:'soup logBin',
  ridge_rescue_hut:'+triage @consultation heatedCot @apothecary +salves @wardBed sled +flareCase',
  rim_lamp_depot:'+flareCase +soulRack',
  'p.timber_bunk':'pineBench @hearth +ledger soup heatedCot cloak @daybed @archive',
  'p.ring_flat':'@refectory radiator +mineChart +kettle @daybed locker heatedCot @archive',
  'p.terrace_house':'+tankards @hearth @archive cloak heatedCot @daybed +ledger',
  'p.ledge_suite':'@refectory @hearth radiator +kettle @daybed heatedCot @archive'
}

// 静态挂点检查只取实册的三个服务点。渲染时以 ctx.room 的全套坐标为准。
const preview = {
  "central_furnace":[["封盏架",3,0,4,3,3],["主阀",-13,0,0,-12,0],["回路压表",5,3,-12,5,-11]],
  "heat_committee":[["轮供公告",-3,0,2,-3,3],["暖票压印机",-15,0,-7,-14,-7],["配给账",6,3,-13,6,-12]],
  "boiler_union":[["工人联署",-3,0,2,-3,3],["争议铜管",-14,0,0,-13,0],["示威名单",-6,3,-11,-6,-10]],
  "whitefire_parish":[["捐灯架",-3,0,2,-3,3],["白火祭坛",-15,0,-9,-14,-9],["祷文册",6,3,-13,6,-12]],
  "cable_station":[["寄件秤",-3,0,2,-3,3],["站铃",-14,0,0,-13,0],["检修台",6,3,-13,6,-12]],
  "ration_hall":[["票根箱",-3,0,2,-3,3],["配给秤",-9,0,-13,-9,-12],["余粮册",5,3,-13,5,-12]],
  "steam_sauna":[["更衣柜",-3,0,4,-3,3],["汤池阀",-8,0,-11,-8,-10],["松木长凳",-7,3,-11,-7,-10]],
  "furnace_school":[["课表",3,0,-10,3,-9],["演示阀",-15,0,-6,-14,-6],["考核桌",6,3,-10,6,-9]],
  "heat_ticket_den":[["暖票柜",3,0,2,3,3],["牌桌",-12,0,-6,-11,-6],["兑付账",-5,3,-10,-5,-9]],
  "frostlamp_inn":[["寄存柜",-3,0,2,-3,3],["前台",-15,0,-8,-14,-8],["暖床",6,3,-14,6,-13]],
  "ice_clinic":[["挂号台",-3,0,2,-3,3],["换药盆",9,0,-5,10,-5],["烘暖床",-6,3,-11,-6,-10]],
  "mine_office":[["矿难图",-3,0,4,-3,3],["领镐架",-2,0,-11,-2,-10],["冻层样本",-6,3,-11,-6,-10]],
  "p.timber_bunk":[["会客厅",3,0,11,3,10],["起居间",-12,0,-8,-11,-8],["卧房",5,3,-11,5,-10]],
  "p.ring_flat":[["会客厅",-3,0,2,-3,3],["起居间",9,0,-5,10,-5],["卧房",-5,3,-11,-5,-10]],
  "p.terrace_house":[["会客厅",-3,0,2,-3,3],["起居间",-3,0,-11,-3,-10],["卧房",4,3,-11,4,-10]],
  "p.ledge_suite":[["会客厅",3,0,4,3,3],["起居间",-13,0,0,-12,0],["卧房",7,3,-13,7,-12]],
}
export const interiorLayout = Object.freeze({clearance:2.7})
const slug = id=>id.slice('mdl.velk.'.length,-'.i.main'.length)
export function zonesFor(id) {
  return preview[slug(id)].map(([label,x,y,z,u,v],i)=>({
    id:id+'.zone.'+i,label,at:[x,y,z],front:[u,y,v],level:y/3
  }))
}

function trestle(k,h,w=2.2,d=1.11) {
  for(const s of sides) {
    k.box('hoist',s*w*.38,(h-.11)/2,0,.16,h-.11,d*.87)
    k.box('feed',s*w*.38,.064,0,.31,.128,d*.94)
    k.box('feed',0,h-.06,s*(d/2-.016),w,.042,.046)
  }
  k.box('panel',0,h-.056,0,w,.112,d)
  k.box('barkSeal',0,h*.42,0,w*.81,.12,.17)
}

// 白炉的供回水、封盏分列两翼。炉心和铜箍共用一个底座。
function furnace(k,hot) {
  k.box('underIce',0,.11,0,2.26,.22,1.15)
  k.cylinder('hoist',0,1.07,0,.48,.55,1.7,14)
  k.cylinder('feed',0,2.04,0,.24,.49,.25,14)
  k.cylinder('hoist',0,2.24,0,.22,.22,.17,12)
  for(const y of [.35,1.34,1.85]) k.cylinder('feed',0,y,0,.558,.558,.093,14)
  for(let i=-3;i<=3;i++) {
    const a=i*.35
    k.box(hot?'cinder':'underIce',.535*Math.sin(a),.88,.535*Math.cos(a),.121,.73,.062,0,a)
  }
  put(k,'pressure',0,1.38,.428,.46)
  // 主厅上方挑空。下层和上层都能看见环形烟罩的白热炉眼。
  k.cylinder('feed',0,2.53,0,.493,.219,.41,12)
  k.cylinder('hoist',0,3.02,0,.525,.528,.59,12)
  for(let i=0;i<12;i++) {
    const a=Math.PI*i/6
    k.box(hot?'lampwick':'underIce',.526*Math.sin(a),3.019,.526*Math.cos(a),.114,.401,.042,0,a)
  }
  for(const y of [2.735,3.303]) k.ring('feed',0,y,0,.543,.045,Math.PI/2)
  k.cylinder('feed',0,3.466,0,.27,.543,.269,12)
  k.cylinder('hoist',0,3.68,0,.28,.28,.18,12)
  for(const s of sides) {
    pipe(k,[s*.88,1.66,-.29],[s*.88,3,-.29],.117)
    pipe(k,[s*.88,3,-.29],[s*.34,3,-.29],.117)
  }
  for(const s of sides) {
    pipe(k,[s*.88,.22,-.29],[s*.88,1.66,-.29],.119,s<0?'feed':'returnPipe')
    pipe(k,[s*.88,1.66,-.29],[s*.34,1.66,-.29],.093)
    put(k,'soulRack',s*.82,.22,.177,[.32,1,.7])
    put(k,'handwheel',s*.88,1.29,-.109,.34)
  }
}

function station(k,item,hot,fit) {
  if(item.startsWith('@')) return fit('interior.'+item.slice(1))
  if(item.startsWith('+')) {
    trestle(k,.86)
    put(k,item.slice(1),0,.86,0,.94)
  } else switch(item) {
    case 'whiteFire': furnace(k,hot); break
    case 'sunAltar':
      trestle(k,.65)
      put(k,'sunSeal',0,.64,-.23,1.03)
      for(const s of sides) put(k,'votive',s*.76,.65,.21,.69)
      break
    case 'capstan':
      trestle(k,.32)
      put(k,'cableReel',-.35,.386,0,.92)
      put(k,'brake',.69,.32,.09,.85)
      break
    case 'signalDesk':
      trestle(k,.87)
      put(k,'travelClock',-.52,.87,0,.85)
      put(k,'brake',.57,.87,0,.88)
      break
    case 'pump':
      trestle(k,.43)
      for(const s of sides) put(k,'calorimeter',s*.49,.43,-.12,.86)
      put(k,'pressure',0,1.33,-.21,.87)
      pipe(k,[-.91,.63,.25],[.91,.63,.25],.13)
      break
    case 'survey':
      trestle(k,.8)
      k.box('felt',0,1.44,-.46,2.13,1.32,.1)
      for(const s of sides) k.box('feed',s*1.035,1.43,-.46,.077,1.44,.15)
      k.at(0,1.45,-.39,()=>{
        k.box('notice',0,0,0,1.88,1.04,.035)
        for(let i=0;i<7;i++) {
          const x=i*.23-.81,y=Math.sin(i*2)*.29
          k.rod('hoist',[x,y,.04],[x+.23,Math.sin((i+1)*2)*.29,.04],.022)
          k.ball('oxblood',x,y,.067,.05,.05,.05)
        }
      })
      put(k,'mineChart',0,.8,.084,.86)
      break
    case 'soup':
      trestle(k,.74,2.28,1.17)
      put(k,'stew',-.41,.74,0,.89)
      for(let i=0;i<3;i++) {
        const z=(i-1)*.35
        k.cylinder('enamel',.68,.845,z,.163,.092,.21,12)
        k.cylinder('feed',.68,.948,z,.14,.14,.012,12)
      }
      break
    case 'sled': put(k,item,-.14,0,0,.93,Math.PI/2); break
    case 'saunaStove': put(k,item,0,0,0,.86); break
    case 'snowshoes':
      k.box('panel',0,.81,-.13,1.74,1.62,.14)
      put(k,item,0,.21,.02,1.07)
      break
    default: put(k,item,0,0,0,.96)
  }
  return true
}

// 三面墙沿窗下布置分段暖管。只在柱间的墙裙走管，不伸入整格和楼梯。
function heating(k,ctx,floor,works) {
  const {x0,x1,z0,z1,y}=floor
  function run(x,z,span,yaw) {
    const count=Math.max(1,Math.round(span/3.86)),step=span/count
    for(let i=0;i<count;i++) {
      const u=(i+.5)*step-span/2
      k.at(x+u*Math.cos(yaw),y,z-u*Math.sin(yaw),()=>{
        const length=step/2-.186
        for(const s of sides) {
          const h=.47+s*.182
          pipe(k,[-length,h,.132],[length,h,.132],works ? .077:.052,s>0?'feed':'returnPipe')
          for(const side of sides) k.rod('hoist',[length*side,h,.132],[length*side,h,.021],.069)
        }
        if(k.lod&&i%2===0) {
          for(let j=-4;j<=4;j++) k.box(works?'hoist':'feed',j*.123,.47,.121,.087,.483,.143)
          k.box('brass',0,.47,.199,.37,.078,.023)
        }
      },yaw)
    }
  }
  run((x0+x1)/2,z0,x1-x0,0)
  for(const s of sides) run(s<0?x0:x1,(z0+z1)/2,z1-z0,-s*Math.PI/2)
  if(floor.floor!==0) return
  // 雪靴刮泥栅覆盖门槛内侧，铜钉压住毛毡边，保持街门两米净宽。
  const {x,z}=ctx.room.door
  k.box('hoist',x,y+.038,z-.66,2.08,.012,.79)
  for(let j=-7;j<=7;j++) k.box(j%4?'iron':'feed',x+j*.132,y+.05,z-.66,.055,.014,.72)
}

function pipesAboveDoors(k,room,works) {
  for(const wall of room.partitions) for(const {center,width} of wall.openings) {
    const across=wall.axis==='x'
    k.at(across?center:wall.at,wall.y,across?wall.at:center,()=>{
      for(const s of sides) {
        const z=s*.209
        if(works) {
          pipe(k,[-width*.49,2.545,z],[width*.49,2.545,z],.062)
          for(const dx of sides) k.box('hoist',dx*width*.405,2.55,z,.083,.26,.162)
        } else {
          k.box('felt',0,2.526,z,width*.96,.255,.069)
          for(const dy of sides) k.box('feed',0,2.526+dy*.092,z,width*.97,.021,.086)
        }
        k.box('oxblood',0,2.53,z+s*.067,.24,.24,.045,0,0,Math.PI/4)
        k.box('brass',0,2.53,z+s*.097,.122,.122,.035,0,0,Math.PI/4)
      }
    },across?0:-Math.PI/2)
  }
}

// 沿操作面向客人一侧铺暖席和铸铁通风栅。逐块避开梯井和走廊，地徽在栅面上方。
// 图案均与地板齐平，只有工作面本身立物。
function hearthFloor(k,room,zone,area,works,hot) {
  const {x,y,z}=zone.at,dx=zone.front.x-x,dz=zone.front.z-z
  const holes=[...room.corridors.filter(c=>c.y===y),...room.stairs.flatMap(s=>s.runs)]
  const industrial=works||area.theme==='workshop'
  if(!industrial&&area.theme!=='meal'&&area.theme!=='inn'&&area.theme!=='home') return
  const tiles=[]
  for(let i=-2;i<=2;i++) for(let j=1;j<=3;j++) {
    const u=x+dx*(j+.29)+i*dz*.96,v=z+dz*(j+.29)-i*dx*.96
    if(u<area.x0+.83||u>area.x1-.83||v<area.z0+.83||v>area.z1-.83) continue
    if(holes.some(b=>b.x0<u+.51&&b.x1>u-.51&&b.z0<v+.51&&b.z1>v-.51)) continue
    if(room.solids.some(b=>b.y===y&&Math.abs(b.x-u)<b.halfX+.51&&Math.abs(b.z-v)<b.halfZ+.51)) continue
    tiles.push({i,j,u,v})
  }
  for(const {i,j,u,v} of tiles) {
    if(!industrial&&tiles.filter(t=>t.i===i).length<3) continue
    k.at(u,y,v,()=>{
      if(industrial) {
        k.box('hoist',0,.003,0,.942,.005,.98)
        for(let n=-2;n<=2;n++) k.box(hot&&n===0?'cinder':'basalt',n*.15,.007,0,.072,.003,.74)
        for(const s of sides) k.box('feed',0,.008,s*.438,.914,.004,.038)
      } else {
        k.box('felt',0,.003,0,.955,.005,.997)
        for(const s of sides) k.box('brass',s*.414,.007,0,.024,.003,.993)
        if(j!==2) {
          k.box('oxblood',0,.008,0,.38,.004,.38,0,Math.PI/4)
          k.box('feed',0,.012,0,.153,.004,.153,0,Math.PI/4)
          k.box('feed',0,.008,(j-2)*.412,.829,.003,.037)
        }
      }
    },Math.atan2(dx,dz))
  }
}

// 白崖缆站的秤台上方有双绞盘，长桌上方悬挂一对铜灯和红漆横匾。
// 两个挑空厅的承重脚都留在柜台投影里，横梁下净高超过 2.2 米。
function canopy(k,key) {
  const cable=key==='cable_station',span=cable?5.64:4.31
  for(const s of sides) {
    k.box('hoist',s*1.015,1.48,-.438,.128,2.96,.157)
    k.rod('feed',[s*1.015,2.31,-.438],[s*1.79,2.936,-.438],.064)
    k.box('feed',s*1.015,2.258,-.438,.19,.11,.205)
    if(cable) {
      put(k,'cableReel',s*1.973,2.347,-.056,.822)
      k.rod('hoist',[s*1.973,2.875,-.542],[s*1.973,2.875,.401],.103)
      k.rod('hoist',[-2.013,2.875+s*.389,0],[2.013,2.875+s*.389,0],.044)
    } else {
      put(k,'lamp',s*1.653,2.203,-.131,.666)
      k.rod('feed',[s*1.653,2.875,-.49],[s*1.653,2.875,-.11],.071)
    }
  }
  k.box('barkSeal',0,2.948,-.446,span,.224,.217)
  if(!cable) {
    k.box('oxblood',0,2.654,-.317,2.187,.538,.084)
    for(let j=-3;j<=3;j++) k.box('notice',j*.293,2.66,-.265,.178,.178,.039,0,Math.PI/4)
  }
}

export function build(raw,ctx) {
  const k=studio(raw,ctx),{room}=ctx,key=slug(room?.model??ctx.id)
  const items=fittings[key].split(' '),hot=ctx.heatOn!==false
  // 资源浏览器没有场景楼板，只陈列本门牌的首件。
  if(!room) {
    if(!station(k,items[0],hot,()=>false)) put(k,'radiator',0,0,0)
    return
  }
  const works=/furnace|cable|mine|pipe|valve|pulley|boiler|trestle|armory/.test(key)
  const parish=/parish|bell|votive/.test(key)
  const lodge=/^p\.|inn|bunk|sauna|soup|mess|noodle|table|tea/.test(key)
  const trim=parish?'marble':works?'iron':lodge?'cedarWood':'darkWood'
  assembleCityRoom(raw,ctx,{
    style:parish?'gothic':lodge?'timber':'stone',
    floor:parish?'checkerMarble':works?'basalt':lodge?'wood':'slate',
    upper:works?'slate':'herringbone',wall:parish?'marble':lodge?'wainscot':'granite',
    trim,metal:parish?'brass':'copper',window:parish?'stainedWindow':'glassWindow',
    runner:parish?0x477fa7:lodge?0xac5137:works?0x536a77:0x853840,
    remap:hot?{}:{cinder:'soot'},
    surface:b=>heating(k,ctx,b,works),
    zone({area,fit,zone}) {
      const item=items[room.subRooms.indexOf(area)]
      if(area.id==='room.0'&&(key==='cable_station'||key==='long_table')) canopy(k,key)
      if(hot&&(item==='whiteFire'||item==='@hearth'||item==='saunaStove')) {
        const {x,y,z}=zone.at
        emitLight(ctx,{id:area.id,position:[x,y+1.1,z],color:0xff8a37,kind:'fire',
          intensity:item==='whiteFire'?1.65:.96,distance:6.4,pool:2.53})
      }
      return item&&station(k,item,hot,fit)
    }
  })
  pipesAboveDoors(k,room,works)
  const hall=room.subRooms[0]
  if(k.lod&&room.stairs.length) hearthFloor(k,room,room.zones.find(z=>z.roomId===hall.id),hall,works,hot)
}

// 原 shell 登记与地标走同一套实尺装配，家具由 library 追加。
export function smallRoom(k,ctx) { return build(k,ctx) }
