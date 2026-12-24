import {modelSpec} from '../../models.js'
import {bystander} from '../alden/props.js'
import {assembleCityRoom,commonCityFurniture,roomVisible} from '../../building.js'
import {studio, sides, emitLight, around} from './materials.js'
import {put, pipe, props} from './props.js'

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
  long_table:'soup @hearth @refectory +ladle +tankards logBin',
  hunters_cache:'sled pickStand jerky +serviceTools cloak +pelts +compass',
  steam_sauna:'locker bathTap @cedarBath saunaStove snowshoes logBin pineBench cloak',
  furnace_school:'noticeBoard trainingValve @archive radiator +mineChart +examKit +coreTray',
  heat_ticket_den:'chipsDesk +cards @casinoTable.t2 +ticketBox @archive cloak +ledger @cabinet.t2',
  frostlamp_inn:'locker @reception @daybed @cedarBath +bell @hearth heatedCot @daybed',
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
  steam_noodle_bar:'+ladle soup',
  fur_trapper_guild:'+pelts +antlers',
  ledge_bunkhouse:'@reception cloak heatedCot bathTap +towels radiator @daybed heatedCot',
  votive_chandlery:'+votive sunAltar',
  warm_reading_room:'@archive +ledger',
  cable_freight_shed:'capstan +postScale locker +serviceTools survey signalDesk +postBag',
  rope_ticket_booth:'+ticketBox +ticketPress',
  pulley_smith:'capstan +serviceTools',
  windbreak_soup:'soup logBin',
  ridge_rescue_hut:'+triage @consultation heatedCot @apothecary +salves @wardBed sled +flareCase',
  rim_lamp_depot:'+flareCase +soulRack',
  'p.timber_bunk':'pineBench @hearth +ledger soup heatedCot cloak @daybed @archive',
  'p.ring_flat':'@refectory radiator +mineChart +compass @daybed locker heatedCot @archive',
  'p.terrace_house':'+hotPad @hearth @archive cloak heatedCot @daybed +ledger',
  'p.ledge_suite':'@refectory @hearth radiator +travelClock @daybed heatedCot @archive'
}

// 静态挂点检查只取实册的三个服务点。渲染时以 ctx.room 的全套坐标为准。
const preview = {
  "central_furnace":[["封盏架",-1,0,0,1,0,0],["主阀",-7,0,5,-5,5,0],["回路压表",6,0,3,4,3,0]],
  "heat_committee":[["轮供公告",-3,0,6,-3,4,0],["暖票压印机",0,0,1,0,-1,0],["配给账",5,0,4,5,6,0]],
  "boiler_union":[["工人联署",2,0,2,2,0,0],["争议铜管",6,0,5,6,6,0],["示威名单",-7,0,1,-5,1,0]],
  "whitefire_parish":[["捐灯架",-4,0,8,-3,8,0],["白火祭坛",4,0,8,3,8,0],["祷文册",-4,0,4,-3,4,0]],
  "cable_station":[["寄件秤",1,0,0,3,0,0],["站铃",7,0,4,7,2,0],["检修台",3,0,6,3,4,0]],
  "ration_hall":[["票根箱",-2,0,0,-2,2,0],["配给秤",6,0,3,7,3,0],["余粮册",-6,0,5,-6,3,0]],
  "steam_sauna":[["更衣柜",0,0,2,-1,2,0],["汤池阀",7,0,5,6,5,0],["松木长凳",-6,0,5,-3,5,0]],
  "furnace_school":[["课表",0,0,1,0,3,0],["演示阀",-6,0,4,-5,4,0],["考核桌",2,0,5,4,5,0]],
  "heat_ticket_den":[["暖票柜",3,0,3,3,5,0],["牌桌",5,0,-4,3,-4,0],["兑付账",-4,0,3,-5,3,0]],
  "frostlamp_inn":[["寄存柜",-2,0,0,-2,2,0],["前台",5,0,-5,5,-3,0],["暖床",-6,0,-3,-4,-3,0]],
  "ice_clinic":[["挂号台",-1,0,-1,-1,1,0],["换药盆",-4,0,-5,-4,-4,0],["烘暖床",-4,0,4,-4,2,0]],
  "mine_office":[["矿难图",0,0,2,2,2,0],["领镐架",5,0,5,5,4,0],["冻层样本",-4,0,5,-4,3,0]],
  "p.timber_bunk":[["起居室 · 卧榻",0,0,2,-2,2,0],["起居室 · 炉台",-3,0,3,-2,3,0],["高台 · 卧榻",2,2.2,-4,2,-3,1]],
  "p.ring_flat":[["起居室 · 卧榻",0,0,1,0,2,0],["起居室 · 炉台",-4,0,4,-3,4,0],["高台 · 卧榻",1,1.2,-1,1,-3,1]],
  "p.terrace_house":[["起居室 · 炉台",1,0,-1,1,1,0],["起居室 · 炉台",3,0,5,3,3,0],["起居室 · 席位",-2,0,3,-1,3,0]],
  "p.ledge_suite":[["起居室 · 炉台",0,0,-1,0,1,0],["书房 1 · 席位",-4,0,5,-2,5,0],["起居室 · 储物架",1,0,-6,1,-5,0]],
}
export const interiorLayout = Object.freeze({clearance:2.7})
const slug = id=>id.slice('mdl.velk.'.length,-'.i.main'.length)
export function zonesFor(id) {
  return preview[slug(id)].map(([label,x,y,z,u,v,level],i)=>({
    id:id+'.zone.'+i,label,at:[x,y,z],front:[u,y,v],level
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

// 缆轮转轴沿操作面法线。轮缘两侧的曳引绳水平出槽，制动蹄和轴承座固定在红漆机架上。
function traction(k,ctx,c,w,d) {
  const r=Math.min(1.53,w*.335,d*.64),axis=r+.39,base=w*.46
  const running=ctx.cableRunning??(!['storm','blizzard'].includes(ctx.weather?.kind??ctx.weather)
    &&ctx.localHour>=10&&ctx.localHour<22)
  for(const side of sides){
    const z=d*.28*side
    for(const s of sides) {
      const x=s*base
      k.rod('hoist',[x,.29,z],[0,axis,z],.135)
    }
    k.box('oxblood',0,axis,z,.71,.62,.33)
    k.rod('brass',[0,axis,z-.19],[0,axis,z+.19],.245)
    k.rod('hoist',[0,axis,0],[0,axis,z*1.43],.153)
    k.rod('feed',[0,axis,z*1.43],[0,axis,z*1.51],.115)
    const h=axis+side*r
    k.rod('hoist',[0,h,0],[base,h,0],.061)
    k.rod('feed',[base,h-.14,-.28],[base,h-.14,.28],.103)
    k.box('oxblood',base,axis,-.35,.19,2*r+.32,.17)
    k.box('hoist',base,h-.14,-.27,.31,.36,.14)
    k.box('brass',base,h-.14,.28,.18,.2,.1)
    k.box('oxblood',-r-.07,axis+side*.36,0,.24,.55,.6,0,0,-side*.25)
  }
  function wheel(kit){
    for(const s of sides) {
      const z=s*.16
      kit.ring('oxblood',0,0,z,r,.116)
      kit.ring('feed',0,0,z*1.51,r-.08,.038)
      kit.ring('hoist',0,0,z,r*.75,.052)
    }
    kit.ring('hoist',0,0,0,r,.093)
    kit.rod('oxblood',[0,0,-.31],[0,0,.31],.35)
    around(12,(x,y,angle,i)=>{
      kit.rod(i%3?'feed':'oxblood',[x*.21,y*.21,0],[x*r,y*r,0],i%3?.075:.115)
      kit.rod('hoist',[x*r,y*r,-.2],[x*r,y*r,.2],.089)
      kit.ball('brass',x*r,y*r,.26,.063,.063,.042)
    })
    kit.box('enamel',0,r,.29,.28,.105,.055)
  }
  if(running&&k.lod&&ctx.motion&&!ctx.reducedMotion) {
    const {x,y,z}=c.at
    ctx.motion({id:ctx.id+'.traction',pivot:[x,y+axis,z],draw:raw=>wheel(studio(raw,ctx)),
      update(group,seconds){group.rotation.set(0,c.yaw,-seconds*.32,'YXZ')}})
  } else k.at(0,axis,0,wheel)
  put(k,'pressure',-w*.36,.44,d*.39,.64)
  put(k,'handwheel',w*.35,.41,d*.38,.62)
  for(const s of sides)put(k,'lamp',s*w*.43,.26,-d*.35,.73)
}

// 冰石基座、双柱横梁与铸铜裂钟。钟口向外翻边，断纹落在朝向门口的一面。
function foundryBell(k,w,d) {
  const r=Math.min(w*.32,d*.46,.56)
  k.box('floe',0,.13,0,w,.26,d)
  k.box('hoist',0,.29,0,w,.11,d*.88)
  for(const s of sides) {
    const x=s*w*.416
    k.box('oxblood',x,1.27,0,.15,1.94,.23)
    for(const y of [.43,1.85,2.19])k.box('feed',x,y,0,.2,.12,.26)
    k.rod('hoist',[x,.36,s*d*.36],[x,1.13,0],.049)
  }
  k.box('barkSeal',0,2.19,0,w,.21,.29)
  k.ring('hoist',0,1.98,0,.15,.049)
  k.cylinder('brass',0,1.36,0,r*.6,r*.87,.79,12)
  k.cylinder('feed',0,1.78,0,r*.32,r*.64,.16,12)
  k.cylinder('brass',0,.9,0,r*.85,r,.18,12)
  for(const y of [.83,1.62])k.ring('feed',0,y,0,y<1?r:r*.67,.035,Math.PI/2)
  k.ball('hoist',0,.75,0,.111,.15,.111)
  k.rod('hoist',[.05,.8,r],[-.09,1.13,r*.81],.027)
  k.rod('hoist',[-.09,1.13,r*.81],[.07,1.44,r*.71],.024)
  put(k,'lamp',0,.35,d*.33,.37)
}

// 沿用原楼板、碰撞区与工作面。旧布局带来的茶席和琴位按门牌改装，
// 只给日井茶堂保留一处茶席，白火教区保留一架琴。
function localFittings(plan,key,works,parish) {
  const bench={
    frostlamp_inn:['pineBench','mailSlot','logBin'],
    ledge_bunkhouse:['snowshoes','heatedCot','locker'],
    'p.timber_bunk':['logBin','pineBench'],
    'p.ring_flat':['survey','radiator'],
    'p.terrace_house':['snowshoes','locker'],
    'p.ledge_suite':['heatedCot','+ledger'],
    ice_clinic:['+washBasin','+triage','heatedCot'],
    ridge_rescue_hut:['+splints','+flareCase','locker'],
    steam_sauna:['pineBench','bathTap'],
    heat_committee:['+petition','survey'],
    heat_ticket_den:['chipsDesk','+cards'],
    cable_station:['signalDesk','capstan'],
    boiler_union:['unionBoard','+petition'],
    mine_office:['survey','+coreTray'],
    sunwell_tea_hall:['pineBench','+stew']
  }[key]??(works?['pump','+serviceTools','pickStand']:parish?['+votive','+ledger']:
    /soup|hall|table|bar|mess|stall|smoke/.test(key)?['soup','+rationScale']:['+ledger','+ticketBox','locker'])
  const stations=new Map()
  let tea=key==='sunwell_tea_hall',organ=key==='whitefire_parish'
  for(const c of plan.clusters) {
    if(c.feature)continue
    if(key==='central_furnace'&&c.asset.endsWith('.stoolRow')){
      stations.set(c.id,'servicePan')
      continue
    }
    if(key==='central_furnace'&&c.asset.includes('.ringColumn.')){
      // 环形服务面为炉门值班位。其余层只装压力表，不再重复整座炉芯。
      stations.set(c.id,c===plan.clusters[0]?'whiteFire':'trainingValve')
      continue
    }
    if(key==='ledge_bunkhouse'&&!c.at.y&&c.asset.endsWith('.shelfRow')){
      stations.set(c.id,'logBin')
      continue
    }
    if(key==='mine_office'&&c.asset.endsWith('.draftTable')){
      stations.set(c.id,c.workface?'survey':'+coreTray')
      continue
    }
    if(c.asset==='interior.ritualCluster.organ') {
      if(organ){organ=false;continue}
    } else if(c.asset==='interior.diningCluster.lowTable') {
      if(tea){tea=false;continue}
    } else continue
    stations.set(c.id,bench[stations.size%bench.length])
  }
  return stations
}

function equipment(raw,ctx,c,w,d,stations) {
  const k=studio(raw,ctx)
  const item=stations.get(c.id)
  if(item) {
    // 每个组合都按本格净宽和进深缩放。窄格保留一件实用家具。
    const scale=Math.min(1,w/2.34,d/1.28)
    if(item==='servicePan'){
      // 炉边工人蹲下检修，浅盘装着换下的管箍，不让高凳压住操作位脚点。
      k.box('hoist',0,.059,0,w,.116,d)
      for(const sign of sides)k.box('feed',0,.13,sign*d*.445,w,.066,.06)
      for(let i=-1;i<=1;i++){
        const x=w*i*.294
        k.ring(i===0?'returnPipe':'feed',x,.152,0,Math.min(w*.105,d*.28),.032,Math.PI/2)
        k.box('brass',x,.15,-d*.307,.104,.069,.079)
      }
      return true
    }
    if(item==='whiteFire'){
      const hot=ctx.heatOn!==false&&ctx.lit!=='pitch'&&ctx.lightsOn!==false
      // 白炉观察口朝门，另一面是原操作格。两侧仪表和阀盘都保留在旧工作面内。
      k.at(0,0,0,()=>furnace(k,hot),Math.PI,[Math.min(1.32,w/2.34),1,Math.min(1.25,d/1.36)])
      for(const sign of sides){
        const x=sign*w*.411
        k.box('hoist',x,.51,.17,.26,.98,.42)
        put(k,'pressure',x,1.16,.17,.68)
      }
      if(hot){
        const {x,y,z}=c.at,slab=ctx.room.planV4.slabs.find(s=>s.y===y)
        emitLight(ctx,{id:'white-fire',kind:'furnace',color:0xffc798,position:[x-1.05,y+2.93,z],
          drop:2.93,slab:slab.id,floor:slab.floor,intensity:1.02,distance:6.4,shadow:false})
      }
      return true
    }
    if(scale<.52) {
      const compact=item.startsWith('+')?'ticketBox':/survey|pump|signalDesk|capstan/.test(item)?'calorimeter':
        /locker|mailSlot|unionBoard/.test(item)?'mailSlot':'logBin'
      put(k,compact,0,0,0,Math.min(w/1.65,d/1.14,.83))
    } else k.at(0,0,0,()=>station(k,item,ctx.heatOn!==false),0,scale)
    return true
  }
  if(c.feature==='cable')traction(k,ctx,c,w,d)
  else if(c.feature==='bell')foundryBell(k,w,d)
  else return false
  const {x,y,z}=c.at,drop=c.feature==='bell'?1.55:2.56
  emitLight(ctx,{id:c.feature,kind:'room',color:0xffcf88,drop,
    position:[x+Math.sin(c.yaw)*d*.61,y+drop,z+Math.cos(c.yaw)*d*.61]})
  return true
}

// 暖炕退让时露出砌体、供回水分配器与拆下的炉盖。高度均低于炕面。
function heatedBase(raw,p,s,{x,z,w,d}){
  if(w<1.6||d<1.6)return
  const k=studio(raw,{})
  k.box('barkSeal',x,.103,z,w-.24,.012,d-.24)
  const n=Math.ceil((w-.72)/1.24),span=(w-.72)/n
  const cx=x+w*.155,cz=z-.09
  // 梯脚在板边。阀组集中在墙侧，中段用双槽相连。
  for(const sign of sides){
    const vx=x+sign*w*.31
    k.box('underIce',vx,.201,z,w*.27,.171,d*.59)
    for(let i=-1;i<=1;i++){
      const vz=z+i*d*.16
      k.box('hoist',vx,.326,vz,w*.23,.094,d*.13)
      k.box('grate',vx,.382,vz,w*.21,.025,d*.10)
    }
    k.rod(sign>0?'feed':'returnPipe',[vx,.308,z-d*.35],[vx,.308,z+d*.35],.091)
    for(const u of [-1,1]){
      const vz=z+u*d*.34
      k.rod('brass',[vx,.31,vz],[x,.31,vz],.064)
      k.box('hoist',vx,.252,vz,.29,.19,.29)
    }
  }
  k.cylinder('hoist',x,.267,cz,.571,.682,.248,12)
  k.cylinder('feed',x,.412,cz,.503,.522,.059,12)
  k.cylinder('underIce',x,.454,cz,.427,.427,.037,12)
  k.cylinder('brass',x,.547,cz,.084,.122,.212,8)
  k.ring('oxblood',x,.68,cz,.394,.053,Math.PI/2)
  for(const a of [0,Math.PI/3,-Math.PI/3]){
    const u=.39*Math.cos(a),v=.39*Math.sin(a)
    k.rod('oxblood',[x-u,.68,cz-v],[x+u,.68,cz+v],.024)
  }
  k.box('panel',cx,.216,z+d*.23,.73,.156,.64,0,.21)
  k.box('notice',cx,.306,z+d*.23,.46,.018,.34,0,-.16)
  k.rod('hoist',[cx-.22,.33,z+d*.23],[cx+.15,.33,z+d*.23+.09],.029)
  for(let i=0;i<n;i++){
    const u=x+(i+.5-n/2)*span
    k.box('hoist',u,.117,z,span-.022,.016,d-.94)
    k.box(i%2?'barkSeal':'rivetSteel',u,.13,z,span-.088,.016,d-1.04)
    for(const side of sides)k.box('brass',u,.142,z+side*(d/2-.62),.14,.014,.042)
  }
  for(const side of sides){
    const v=z+side*(d/2-.32)
    k.box('hoist',x,.121,v,w-.48,.025,.22)
    k.rod(side>0?'returnPipe':'feed',[x-w/2+.28,.169,v],[x+w/2-.28,.169,v],.054)
    for(const u of [-.32,0,.32])k.box('brass',x+w*u,.171,v,.055,.115,.154)
  }
}

// 值宿人留在柜顶的随身包、短卷毡和未扣上的工具袋，装修后由槽内成品替换。
function stoneLocker(raw,index){
  const k=studio(raw)
  if(index%3===1)return false
  k.box('panel',0,.122,0,.881,.244,.766)
  k.box('hoist',0,.26,0,.906,.052,.79)
  if(index%3===2){
    put(k,'postBag',-.13,.281,.008,.61)
    k.box('notice',.246,.292,.128,.205,.01,.284,0,.18)
  }else{
    for(const side of sides){
      const z=side*.156
      k.rod(side>0?'felt':'linen',[-.37,.424,z],[.37,.424,z],.143)
      for(const x of [-.217,.217])k.rod('leather',[x-.03,.424,z],[x+.03,.424,z],.149)
    }
  }
  return true
}

// 候车椅、秤台和检票柜沿原寄件处与站铃的服务面布置。
function tractionBed(raw,ctx,w,d){
  const k=studio(raw,ctx)
  k.box('underIce',0,.105,0,w,.21,d)
  for(const side of sides){
    const z=d*.28*side
    k.box('oxblood',0,.29,z,w*.94,.21,.28)
    for(const s of sides){
      const x=s*w*.46
      k.box('feed',x*.96,.37,z,.31,.28,.36)
      k.box('hoist',x*.96,.54,z,.13,.09,.14)
    }
    for(let i=-1;i<2;i++){
      const x=i*w*.249
      k.box('hoist',x,.292,side*d*.411,w*.23,.164,.357)
      for(const t of sides)k.rod('brass',[x+t*.235,.371,side*d*.411],[x+t*.235,.4,z],.037)
    }
    k.ring('feed',0,.411,z,.257,.031,Math.PI/2)
  }
}
function waitingFurniture(k,c,w,d){
  if(c.at.y)return false
  if(c.asset.endsWith('.shelfRow')||c.asset.endsWith('.pewRow')){
    for(const x of sides)k.box('castIron',x*w*.39,.23,0,.115,.46,d*.68)
    for(let i=-1;i<=1;i++)k.box('cedarWood',0,.455,i*d*.25,w,.084,d*.225)
    if(c.asset.endsWith('.pewRow')){
      k.rod('canvas',[-.11*w,.659,.037],[.36*w,.659,.037],.161)
      for(const x of [.019,.257])k.ring('ropeHemp',x*w,.659,.037,.164,.022,0,Math.PI/2)
      return true
    }
    for(const [x,h,z] of [[-.32,.42,.02],[-.11,.27,.07]]){
      k.box(x<-.2?'darkWood':'felt',x*w,.5+h/2,z,w*.196,h,d*.51)
      for(const s of sides)k.box('ropeHemp',(x+s*.057)*w,.51+h/2,z,.033,h+.022,d*.53)
      k.ring('brass',x*w,.5+h,z,.072,.014)
    }
    return true
  }
  if(c.asset.endsWith('.ticketWindow')){
    k.box('darkWood',0,.39,d*.19,w*.96,.77,d*.53)
    k.box('cedarWood',0,.815,d*.19,w,.09,d*.58)
    for(const x of sides)k.box('brass',x*w*.45,.4,d*.456,.075,.75,.033)
    k.box('velvet',w*.165,.869,.253,.72,.017,.427,0,0,0,0x9f3829)
    for(let i=0;i<4;i++)k.box('linen',i*.064,.882+i*.007,.33,.24,.012,.16,0,i*.12)
    return true
  }
  return false
}
function departure(k,ctx,c,w,d){
  if(c.at.y)return false
  if(c.asset.endsWith('.shelfRow')||c.asset.endsWith('.pewRow')){
    for(const x of sides)k.box('castIron',x*w*.39,.74,-d*.342,.076,.86,.08)
    for(const y of [.78,1.047])k.box('velkRedLacquer',0,y,-d*.32,w,.19,.07)
    return true
  }
  if(!c.asset.endsWith('.ticketWindow'))return false
  const q=studio(k,ctx)
  put(q,'postScale',-w*.285,.86,.22,.58)
  put(q,'ticketPress',w*.26,.86,.24,.52)
  put(q,'bell',-.09,.86,.136,.43)
  return true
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
  if(room.planV4) {
    const stations=localFittings(room.planV4,key,works,parish)
    // 公共家具组的 pivot 为原点。把转轮挂回同一组，仍由既有更新回调驱动旋转。
    const cable=room.planV4.clusters.find(c=>c.feature==='cable')
    let rotor
    const assembly=!cable||!ctx.motion?ctx:{...ctx,motion(part){
      if(part.id!==cable.id+'.cluster'&&part.id!==ctx.id+'.traction')return ctx.motion(part)
      ctx.motion({...part,update(group,...args){
        part.update(group,...args)
        if(part.id===ctx.id+'.traction')rotor=group
        else if(rotor&&rotor.parent!==group)group.add(rotor)
      }})
    }}
    if(key==='cable_station'&&roomVisible(ctx,room.surfaces.find(s=>!s.y).floor)){
      const hall={...ctx,districtLayout:{id:room.id,views:[{angle:0}]}}
      bystander(raw,hall,6.1,0,1.66,0x356481,4,1.19)
      bystander(raw,hall,5.6,0,3.02,0x996034,2,1.13,-1)
      bystander(raw,hall,6.82,.49,-1.92,0x3f7565,1,.93,-1)
    }
    assembleCityRoom(raw,assembly,{
      clusterBase(kit,c,w,d){
        if(c.feature==='cable')tractionBed(kit,ctx,w,d)
      },
      ...(key==='cable_station'?{bays:{N:'..A..n.',E:'.n..',W:'o..t',S:'..t..'},clearWall:'N',lowFixture:waitingFurniture}:{}),
      style:parish?'gothic':lodge?'timber':'stone',
      feature:(kit,c,w,d)=>key==='cable_station'&&departure(kit,ctx,c,w,d)||equipment(kit,assembly,c,w,d,stations),
      clusterDetail:warmFittings(ctx,key,items,hot,parish,works,stations),
      stageFoot:key==='p.ring_flat'?heatedBase:undefined,
      vacantSlot:key==='p.ring_flat'?stoneLocker:undefined,
      slabDetail(kit,s,kind){
        if(key==='cable_station'&&!s.y){
          // 黄铜检票线嵌进踏板，维持完整走道。
          for(const z of [1.13,3.36]){
            kit.box('bronze',6.62,.016,z,3.86,.029,.107)
            for(let i=0;i<9;i++)kit.box('linen',4.89+i*.42,.035,z,.269,.011,.072,0,0,0,0xc9945d)
          }
        }
        if(key!=='ledge_bunkhouse'||kind!=='stage')return
        // 烘靴柜让开时仍能看见嵌在板内的集水盘，不在通道另放物品。
        const tray=room.planV4.clusters.find(c=>c.at.y===s.y&&c.asset.endsWith('.shelfRow'))
        if(!tray)return
        const [a,,b]=tray.solid,w=b.x-a.x-.12,d=b.z-a.z-.12
        const q=studio(kit,ctx)
        q.at(tray.at.x,s.y,tray.at.z,()=>{
          q.box('hoist',0,.026,0,w,.05,d)
          for(let i=-4;i<=4;i++)q.box('barkSeal',w*i*.104,.073,0,w*.074,.043,d-.16)
          for(const sign of sides)q.rod('feed',[-w*.45,.096,sign*d*.383],[w*.45,.096,sign*d*.383],.033)
          for(const sign of sides){
            q.ball('leather',sign*.19,.172,d*.294,.144,.102,.267)
            q.cylinder('leather',sign*.19,.253,d*.247,.13,.106,.25,8)
            q.cylinder('felt',sign*.19,.378,d*.247,.149,.136,.076,8)
          }
        })
      },
      floor:lodge?'boardwalk':parish?'slate':'velkFloorGrate',wall:lodge?'wainscot':parish?'frostedGlass':'velkIceBrick',
      upper:works?'rivetSteel':'parquet',trim:parish?'marble':works?'castIron':'velkRedLacquer',
      runner:parish?0x6093b5:works?0x72838a:lodge?0xc14f2c:0x902836,
      metal:parish?'brass':'copperPipe',window:parish?'stainedWindow':'glassWindow',
      remap:{iron:'castIron',copper:'copperPipe',lacquer:'velkRedLacquer',
        wood:works?'cedarWood':'velkRedLacquer',timberFrame:'cedarWood',...(!hot&&{cinder:'soot'})}
    })
    doorSeal(k,ctx,key,parish,works)
    commonCityFurniture(raw,ctx)
    return
  }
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
  commonCityFurniture(raw,ctx)
  pipesAboveDoors(k,room,works)
  const hall=room.subRooms[0]
  if(k.lod&&room.stairs.length) hearthFloor(k,room,room.zones.find(z=>z.roomId===hall.id),hall,works,hot)
}


// 保留吊挂件和营生小物，但只装在可见层自身的工作台或既有热源上。
// 工作台局部原点和缩放与 building.clusterV4 的模型适配一致。
function warmFittings(ctx,key,items,hot,parish,works,stations) {
  const plan=ctx.room.planV4
  const badges=items.filter(item=>item.startsWith('+')).map(item=>item.slice(1))
    .filter(item=>props[item]&&!['kettle','tankards'].includes(item))
  const keepsakes={
    frostlamp_inn:['bell','ledger','travelClock'],ledge_bunkhouse:['towels','hotPad','postBag'],
    steam_sauna:['towels','ladle'],sunwell_tea_hall:['kettle','tankards'],windbreak_soup:['stew','ladle'],
    long_table:['stew','tankards'],stoker_mess:['ladle','rationScale'],steam_noodle_bar:['stew','ladle'],
    'p.ring_flat':['silverLens','compass'],'p.terrace_house':['hotPad','towels'],
    'p.ledge_suite':['travelClock','silverLens'],'p.timber_bunk':['postBag','hotPad']
  }[key]??(parish?['votive','lamp']:works?['pressure','serviceTools']:['ledger','ticketRoll'])
  const utensils=[...new Set([...badges,...keepsakes])].slice(0,4)
  const placed=new Set()
  let n=0
  return (raw,c,w,d)=>{
    if(c.feature||stations.has(c.id))return
    const {y}=c.at,k=studio(raw,ctx)
    const slab=plan.slabs.find(s=>s.y===y)
    if(!slab||!roomVisible(ctx,slab.floor)||y>=2.35&&y>(ctx.at?.y??0))return
    const stove=/hearthHood|cauldronLine|anvilForge|bakeOven/.test(c.asset)
    const heater=/reception|ticketWindow|rationWindow|grilleCounter|nurseStation|repairBench/.test(c.asset)
    const focus=stove?'stove':heater?'heat':parish&&/altar|candleRack/.test(c.asset)?'altar':null
    const spec=modelSpec(c.asset)
    if(focus&&!placed.has(focus+y)) {
      placed.add(focus+y)
      if(stove){
        const inn=/inn|bunk/.test(key)
        for(const s of sides){
          k.box('oxblood',s*w*.43,1.11,-d*.37,.15,2.22,.21)
          pipe(k,[s*w*.42,.08,-d*.22],[s*w*.42,2.24,-d*.22],.079)
          if(inn)k.box('brass',s*w*.43,1.94,-d*.37,.19,.14,.25)
        }
        k.box('hoist',0,2.19,-d*.39,w*.96,.14,.39)
        pipe(k,[-w*.42,2.24,-d*.22],[w*.42,2.24,-d*.22],.087)
        if(inn) {
          k.box('oxblood',0,2.33,-d*.35,w*.97,.24,.34)
          put(k,'antlers',0,2.01,-d*.11,Math.min(.73,w*.29))
          k.box('grate',0,.029,d*.39,w*.97,.052,d*.22)
        }
        put(k,'pressure',-w*.38,1.25,-d*.31,.48)
        if(hot&&w>1.9)put(k,works?'calorimeter':inn?'hotPad':'logBin',w*.3,0,d*.23,Math.min(.48,d*.41))
      } else if(heater) {
        const side=works?-1:1
        k.box('oxblood',0,.41,d*.5,w*.91,.75,.072)
        k.box('panel',0,.81,d*.49,w*.96,.12,.18)
        for(const s of sides)k.box('feed',s*w*.42,.43,d*.54,.078,.78,.064)
        put(k,hot?'radiator':'closedLoop',side*w*.24,.09,d*.51,Math.min(.54,w*.23))
        put(k,works?'handwheel':'sunSeal',-side*w*.26,.29,d*.51,.42)
      } else {
        for(const s of sides)put(k,'votive',s*w*.38,0,d*.4,.58)
      }
    }
    if(!k.lod||!spec?.tabletop||n>=utensils.length||c.decor.length)return
    const [sw,sh,sd]=spec.dimensions,[cx,cz]=spec.centerXZ??[0,0]
    const [tx,ty,tz]=spec.tabletop
    const item=utensils[n]
    put(k,item,(tx-cx)*w/sw,ty*Math.min(1,2.18/sh),(tz-cz)*d/sd,Math.min(.52,w/sw*.6,d/sd*.6))
    n++
  }
}

function doorSeal(k,ctx,key,parish,works) {
  const plan=ctx.room.planV4
  // 入口气闸从实际门墙偏距取位。用管箍作门楣，不在通道放任何新落地阻挡物。
  if(!roomVisible(ctx,plan.slabs.find(s=>s.y===0).floor))return
  const {wall,facing}=plan.door,[w,d]=plan.size
  const horizontal=wall==='N'||wall==='S'
  const x=horizontal?ctx.room.door.x:wall==='W'?-w/2:w/2
  const z=horizontal?(wall==='N'?-d/2:d/2):ctx.room.door.z
  const span=Math.min(1.25,(horizontal?w/2-Math.abs(x):d/2-Math.abs(z))-.06)
  if(span<=.55)return
  const draw=k=>k.at(x,0,z,()=>{
    pipe(k,[-span,2.51,.16],[span,2.51,.16],.085)
    if(works)put(k,'pressure',0,2.38,.26,.42)
    else put(k,parish?'sunSeal':/inn|bunk/.test(key)?'antlers':'bell',0,2.34,.24,.43)
  },facing)
  if(!ctx.motion)return draw(k)
  ctx.motion({id:ctx.id+'.doorSeal',pivot:[0,0,0],draw:raw=>draw(studio(raw,ctx)),
    update(group){group.userData.cutKind='partition'}})
}
