import {cityPartDimensions} from '../../city-kit-base.js'
import * as streets from './districts.js'
import * as monuments from './landmarks.js'
import * as buildings from './facades.js'
import * as rooms from './interiors.js'
import {prop} from './props.js'
import {studio} from './materials.js'
export {materials,lightingPreset} from './materials.js'
export {props} from './props.js'
export {buildInfill} from './facades.js'

export const cityId='ashport'
export const rendersFurniture=true
// 仅供旧场景使用。v4 的岸线、船坞和道路由 terrainSkin 统一装配。
export const ownsStreetBed=true
// 套件和室内识别物使用同一局部变换。门口与 S4 简装内景 z=2 重合。
const shells={
  merchant_council:["shellOffice","helm",2.51,0,-0.5,0.81],
  drydock_one:["shellWarehouse","modelBoat",0,0,-1.31,1.24],
  gear_shipworks:["shellWorkshop","gauge",1.99,0.98,-1.21,0.77],
  fish_hall:["shellShop","fish",0.11,1.05,-1.11,0.8],
  bilge_dice:["shellTavern","dice",0,1.13,-1.8,0.82],
  smugglers_cove:["shellWarehouse","seachest",0,0,-0.91,1],
  salvage_divers:["shellGuild","divingBell",2.14,0,-0.87,0.97],
  tide_press:["shellPress","ledger",2,0.83,-0.81,0.69],
  post_office:["shellPost","tubes",1.53,1.13,-1.1,0.82],
  parish_church:["shellShrine","bell",1.67,0,-1.26,1.17],
  watch_house:["shellOffice","flag",-2.3,0,-0.33,0.77],
  harbor_arms:["shellShop","harpoon",-0.2,1.05,-1.1,0.83],
  brine_bath:["shellTavern","salt",0,0,-0.37,0.86],
  east_bridge_toll:["shellOffice","customsPress",0,0.91,-1.1,0.78],
  east_bridge_oil:["shellShop","oiler",0.1,1.05,-1.1,0.82],
  east_bridge_shelter:["shellTavern","kettle",0,1.13,-1.8,0.85],
  quayside_chandler:["shellShop","coil",0.15,1.05,-1.1,0.76],
  lens_workshop:["shellWorkshop","lens",1.8,0.98,-1.1,0.72],
  stair_tea_stall:["shellTavern","chowder",0,1.13,-1.8,0.88],
  rope_mender:["shellWorkshop","coil",1.85,0.98,-1.15,0.78],
  rivet_smithy:["shellWorkshop","valve",1.85,0.98,-1.15,0.78],
  keel_canteen:["shellTavern","chowder",0,1.13,-1.8,0.85],
  jetty_watch:["shellGuild","scope",2,0,-0.8,0.92],
  tide_shrine:["shellShrine","shrine",0,0,-1.4,1.05],
  tar_apothecary:["shellClinic","tarJar",0,0.92,-0.8,0.8],
  seaman_hospice:["shellClinic","hourglass",0,0.98,-0.8,0.68],
  bell_bookshop:["shellShop","chart",0,1.05,-1.05,0.72],
  driftwood_yard:["shellWarehouse","relic",0,0,-1.1,1.15],
  beach_lamp_hut:["shellTavern","lamp",0,1.13,-1.8,0.88]
}

// 简装店仍保留各自工序与陈设。两侧汤池靠墙，上沿以下由石砌池身连续支承。
function wetRoom(k,ctx,metal,stone) {
  const {b,r}=studio(k,ctx)
  for(const u of [-1,1]) {
    const x=u*3.34
    b(stone,x,.14,.86,1.43,.28,3.26)
    b('water',x,.74,.86,1.23,.04,3.04)
    for(const v of [-1,1]){
      b(metal,x+v*.67,.54,.86,.1,.58,3.28)
      b(metal,x,.54,.86+v*1.56,1.39,.58,.12)
    }
    r(metal,[x,.71,-.68],[x,1.46,-.68],.063)
    r(metal,[x,1.46,-.68],[x,1.46,-.24],.063)
    r('bluewater',[x,1.46,-.24],[x,.78,-.24],.044)
  }
}
const supplements={
  brine_bath(k,ctx) {
    wetRoom(k,ctx,'jade','deck')
    if(!k.hasModel('interior.shellTavern.t2'))prop(k,ctx,'oiler',2.02,1.13,-1.89,.74)
  },
  bilge_dice(k,ctx) {
    const {b,o}=studio(k,ctx)
    for(const x of [-1.8,1.8]){
      if(k.hasModel('interior.shellTavern.t2'))k.add('casinoTable',{x,z:1.1,scale:[.59,.92,.68],lights:false})
      b('indigo',x,.894,1.1,1.56,.038,.89)
      o('brasswork',x,.921,1.1,.32,.026,Math.PI/2)
      prop(k,ctx,'dice',x,.949,1.1,.33)
    }
    prop(k,ctx,'odds',0,1.32,-2.87,1.03)
  },
  fish_hall(k,ctx) {
    prop(k,ctx,'crab',1.56,1.05,-1.1,.56)
    prop(k,ctx,'salt',-1.49,1.05,-1.1,.64)
    prop(k,ctx,'net',0,1.47,-2.47,.86)
  },
  drydock_one(k,ctx) {
    prop(k,ctx,'capstan',-2.21,0,-.19,.84)
    prop(k,ctx,'anchor',0,1.07,-3.23,.93)
  }
}

// 简装房壳的高窗在 ±0.266w，后排柜体随房型变动。工作面单独托住业务陈设。
function fitShell(k,ctx,name,shell,dress,w,h,d) {
  const {b,model,add}=studio(k,ctx)
  const store=shell==='shellWarehouse', tavern=shell==='shellTavern'
  const [goods,x,y,z,scale]=dress
  if(y>0) {
    const wide=shell==='shellShop'?4.37:tavern?4.84:1.97
    const dz=tavern?-.98:z
    add('table',{x:tavern||shell==='shellShop'?0:x,z:dz,w:wide,h:y,d:1.02})
    prop(k,ctx,goods,x,y,dz,scale)
    if(tavern&&name==='brine_bath')prop(k,ctx,'oiler',2.02,y,dz,.74)
  }else prop(k,ctx,...dress)
  if(store){
    add('barrelStack',{x:2.69,z:1.94,scale:.86})
    add('winch',{x:-2.89,z:2.07,scale:.71})
    prop(k,ctx,'coil',1.46,0,1.87,.86)
    prop(k,ctx,'net',-.68,.24,-d/2+.37,.78)
  } else if(name!=='brine_bath') {
    model('interior.rug.1',{y:.013,z:d*.24,w:1.46,d:d*.36},
      ()=>b('indigo',0,.027,d*.24,1.46,.029,d*.36))
  }
  if(tavern&&name!=='brine_bath'&&name!=='bilge_dice'){
    for(const u of [-1,1])add('furniture',{x:2.23*u,z:1.18,scale:.79})
  }
  if(shell==='shellClinic')add('bed',{x:-2.43,z:1.43,scale:.85})
  if(shell==='shellOffice'||shell==='shellGuild')add('bookcase',{x:-w/2+.54,z:1.21,yaw:Math.PI/2,scale:.79})
  if(shell==='shellWorkshop')prop(k,ctx,'coil',-2.32,0,1.89,.81)
  model('interior.wallLamp',{x:0,y:2.36,z:-d/2+.25},()=>prop(k,ctx,'lamp',0,2.36,-d/2+.39,.57))
  b('pitch',0,h-.19,.26,w-.23,.18,.19)
  add('chandelier',{y:h-.21,z:.26,scale:.68})
}

const entries=Object.create(null)
function register(name,draw,meta={}) {
  const id='mdl.'+cityId+'.'+name
  entries[id]=Object.freeze({id,...meta,build(k,ctx={}) {
    const localHour=ctx.localHour??(ctx.localMinuteOfDay!=null?ctx.localMinuteOfDay/60:undefined)
    const timeOfDay=ctx.timeOfDay??(typeof ctx.light==='string'?ctx.light:localHour??'day')
    return draw(k,{...ctx,id,hookId:id,cityId,localHour,timeOfDay,lod:ctx.lod??k.lod??2})
  }})
}
for(const [name,[width,depth]] of Object.entries(streets.dimensions))
  register('d.'+name,streets.build,{width,depth})
for(const name of monuments.landmarks)register(name,monuments.build,{doorZ:0})
for(const name of Object.keys(buildings.profiles))register(name,buildings.build,{doorZ:0})
for(const name of Object.keys(rooms.rooms))register(name+'.i.main',rooms.build,rooms.plan(name))
for(const [name,[shell,...dress]] of Object.entries(shells)) {
  if(rooms.rooms[name])continue
  register(name+'.i.main',(k,ctx)=>{
    if(ctx.room?.planV4)return rooms.harborRoom(k,ctx,name,undefined,dress[0])
    const [w,h,d]=cityPartDimensions[shell]
    const {light}=studio(k,ctx)
    const loaded=k.hasModel('interior.'+shell+'.t2')
    k.withTransform({scale:[6/w,1,4/d]},()=>{
      k.add(shell,{seed:ctx.seed,lights:false})
      if(loaded)fitShell(k,ctx,name,shell,dress,w,h,d)
      else prop(k,ctx,...dress)
      supplements[name]?.(k,ctx)
    })
    // 手工灯位由场景挂点变换，先换算到 6 × 4 米房间坐标。
    light('skylight',[-1.596,h-.98,-1.73],0xbdd8f5,.65,6,0,1,
      {kind:'window',shaft:true,direction:[.36,-1,.87],pool:1.34})
    light('beam',[0,h-.97,1.04/d],0xffbe79,.66,5,.02,2.4,{kind:'room',pool:1.68})
  },{shell,doorZ:2})
}
export const hooks=Object.freeze(entries)
export const zones=Object.freeze(Object.fromEntries(Object.values(hooks).filter(x=>x.zones).map(x=>[x.id,x.zones])))
export function buildHook(k,hookId,ctx={}) {
  const hook=hooks[hookId]
  if(!hook)return false
  return hook.build(k,ctx)??true
}
