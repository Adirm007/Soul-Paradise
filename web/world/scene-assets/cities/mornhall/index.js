import { cityPartDimensions } from '../../city-kit-base.js'
import * as streets from './districts.js'
import * as monuments from './landmarks.js'
import * as buildings from './facades.js'
import * as rooms from './interiors.js'
export { materials, lightingPreset } from './materials.js'
export { props } from './props.js'
export { buildInfill } from './facades.js'

export const ownsStreetBed = true
export const rendersFurniture = true
export const cityId = 'mornhall'
const shellKit = {
  "lift_two": "shellOffice",
  "lift_three": "shellWarehouse",
  "toll_house": "shellOffice",
  "guard_armory": "shellOffice",
  "axis_shrine": "shellShrine",
  "toplight_niche": "shellShrine",
  "bell_press": "shellPress",
  "shaft_post": "shellPost",
  "long_table": "shellTavern",
  "notary_desk": "shellBank",
  "fort_quartermaster": "shellShop",
  "surface_wayfarer_inn": "shellTavern",
  "bell_tea_counter": "shellTavern",
  "vein_survey_hall": "shellOffice",
  "quartz_lamp_shop": "shellShop",
  "dome_canteen": "shellTavern",
  "rail_armory_booth": "shellWorkshop",
  "patrol_infirmary": "shellClinic",
  "ore_weigh_station": "shellBank",
  "pickaxe_smithy": "shellWorkshop",
  "cable_grease_shop": "shellShop",
  "catwalk_noodle_bar": "shellTavern",
  "upper_drygoods": "shellShop",
  "station_ticket_inn": "shellTavern",
  "steam_bento_stall": "shellShop",
  "bridge_signal_box": "shellOffice",
  "bridge_lamp_post": "shellShop",
  "bridge_tea_hut": "shellTavern",
  "tunnel_scout_hall": "shellGuild",
  "blackroad_oil_store": "shellShop",
  "river_ferry_shed": "shellWarehouse"
}
const entries = Object.create(null)
for (const part of [streets, monuments, buildings, rooms]) {
  for (const key of Object.keys(part.models)) {
    const id = 'mdl.' + cityId + '.' + key
    const layout = rooms.zones[id] ? { doorZ:7, width:16, depth:14, zones:rooms.zones[id] } : {doorZ:0}
    entries[id] = { id, ...layout, build: (k, ctx = {}) => part.build(k, { ...ctx, id, hookId:id, key }) }
  }
}
for (const [key, shell] of Object.entries(shellKit)) {
  const id = 'mdl.' + cityId + '.' + key + '.i.main'
  entries[id] = { id, shell, doorZ:2, width:6, depth:4, build(k, ctx = {}) {
    if(ctx.room) return rooms.build(k,{...ctx,id,hookId:id,key})
    const [w,,d] = cityPartDimensions[shell]
    k.withTransform({scale:[6/w,1,4/d]},()=>{
      k.add(shell, {seed:ctx.seed,tier:2,lights:false,remap:{brick:'weatheredStone',plaster:'granite'}})
      rooms.fitShell(k, key, {...ctx, id, hookId:id, shellWidth:w, shellDepth:d})
    })
  } }
}
export const hooks = Object.freeze(entries)
export const zones = rooms.zones
export function buildHook(k, hookId, ctx = {}) {
  const entry = hooks[hookId]
  if (!entry) return false
  if(ctx.room?.planV4&&hookId.endsWith('.i.main')){
    rooms.build(k,{...ctx,id:hookId,hookId})
    return true
  }
  return entry.build(k,ctx)!==false
}
