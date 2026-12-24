import * as streets from './districts.js'
import * as monuments from './landmarks.js'
import * as buildings from './facades.js'
import * as rooms from './interiors.js'
export {materials,lightingPreset} from './materials.js'
export {props} from './props.js'
export {buildInfill} from './facades.js'

export const cityId='alden'
export const rendersFurniture=true
export const ownsStreetBed=true
// 各行业的房型与柜面识别物，分室蓝图按识别物摆出主陈列。
const signs={
  literacy_hall:['shellGuild','slateBoard'],
  long_table:['shellTavern','porridge'],
  counting_house:['shellBank','scale'],
  manor_council:['shellOffice','ballots'],
  oldrecipe_patisserie:['shellShop','gateau'],
  wheat_morning_press:['shellPress','quill'],
  post_office:['shellPost','tickets'],
  gate_armory:['shellShop','hunterRack'],
  lamp_chandler:['shellShop','lantern'],
  great_windmill:['shellWorkshop','millstone'],
  steam_flourmill:['shellWorkshop','flourBag'],
  harvest_stage:['shellTavern','gramophone'],
  public_bath:['shellTavern','wash'],
  silk_tailor:['shellShop','hat'],
  brass_scrivener:['shellOffice','deed'],
  sun_scriptorium:['shellGuild','codex'],
  scholar_teahouse:['shellTavern','coffee'],
  copper_bakery:['shellShop','loaves'],
  grain_weighhouse:['shellWarehouse','scale'],
  millers_taproom:['shellTavern','tankards'],
  canvas_sailmaker:['shellWorkshop','spindle'],
  wheat_granary:['shellWarehouse','flourBag'],
  field_teahouse:['shellTavern','porridge'],
  plow_smithy:['shellWorkshop','stove'],
  freight_office:['shellOffice','tickets'],
  drain_watchhouse:['shellGuild','lantern'],
  old_oil_kiosk:['shellShop','lantern'],
  west_gate_stables:['shellWarehouse','sheaf']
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
for(const [name,[shell,sign]] of Object.entries(signs))
  if(!rooms.rooms[name])register(name+'.i.main',(k,ctx)=>rooms.build(k,ctx,sign),{shell,doorZ:2})
export const hooks=Object.freeze(entries)
export const zones=Object.freeze(Object.fromEntries(Object.values(hooks).filter(x=>x.zones).map(x=>[x.id,x.zones])))
export function buildHook(k,hookId,ctx={}) {
  const hook=hooks[hookId]
  if(!hook)return false
  return hook.build(k,ctx)??true
}
