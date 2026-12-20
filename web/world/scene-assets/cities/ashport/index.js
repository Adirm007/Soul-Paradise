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
  const {b,r,s}=studio(k,ctx)
  for(const u of [-1,1]) {
    const x=u*3.34
    b(stone,x,.36,.86,1.43,.72,3.26)
    b('water',x,.74,.86,1.23,.04,3.04)
    for(const v of [-1,1]){
      b(metal,x+v*.67,.76,.86,.1,.14,3.28)
      b(metal,x,.76,.86+v*1.56,1.39,.14,.12)
    }
    r(metal,[x,.71,-.68],[x,1.46,-.68],.063)
    r(metal,[x,1.46,-.68],[x,1.46,-.24],.063)
    r('glass',[x,1.46,-.24],[x,.78,-.24],.057)
    for(let j=0;j<4;j++)s('glass',x+.14*Math.cos(j*2),.96+.06*j,.32+j*.54,.41,.17,.44)
  }
}
const supplements={
  brine_bath(k,ctx) {
    wetRoom(k,ctx,'jade','deck')
    prop(k,ctx,'oiler',2.02,1.13,-1.89,.74)
  },
  bilge_dice(k,ctx) {
    const {b,o}=studio(k,ctx)
    for(const x of [-1.8,1.8]){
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
  register(name+'.i.main',(k,ctx)=>{
    const [w,,d]=cityPartDimensions[shell]
    k.withTransform({scale:[6/w,1,4/d]},()=>{
      k.add(shell,{seed:ctx.seed})
      prop(k,ctx,...dress)
      supplements[name]?.(k,ctx)
    })
  },{shell,doorZ:2})
}
export const hooks=Object.freeze(entries)
export const zones=Object.freeze(Object.fromEntries(Object.values(hooks).filter(x=>x.zones).map(x=>[x.id,x.zones])))
export function buildHook(k,hookId,ctx={}) {
  const hook=hooks[hookId]
  if(!hook)return false
  return hook.build(k,ctx)??true
}
