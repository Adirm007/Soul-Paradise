import {build as district} from './districts.js'
import {build as landmark,landmarks} from './landmarks.js'
import {build as facade,buildInfill} from './facades.js'
import {build as interior,smallRoom,zonesFor,interiorLayout} from './interiors.js'
export {materials,lightingPreset} from './materials.js'
export {props} from './props.js'
export {interiorLayout,buildInfill}

export const cityId='kalmor'
// 建筑挂点按同一楼板可见性装配场内器物与地契家具，library 无需再加一遍。
export const rendersFurniture=true
const districts={"basalt_upper":[100,52],
  "axis_precinct":[96,44],
  "seven_works":[96,56],
  "glass_quarter":[104,48],
  "blacksmoke":[96,44],
  "clockwork_row":[100,52],
  "forge_hammers":[96,44],
  "ash_market":[96,56],
  "ore_rails":[104,48],
  "slag_slums":[96,44],
  "doll_alleys":[100,52],
  "proving_grounds":[96,44],
  "geothermal_springs":[96,56],
  "crater_slope":[104,48],
  "lava_gate":[96,44]}
const facades=["seal_mint",
  "seven_hall",
  "guild_academy",
  "prosthetic_atelier",
  "gun_foundry",
  "lamp_works",
  "slagpit_arena",
  "smoke_tavern",
  "darkroom_lets",
  "ash_blackmarket",
  "bigpot_canteen",
  "doll_underground",
  "doll_lab",
  "lava_baths",
  "notary_ember",
  "furnace_press",
  "freight_post",
  "rail_station",
  "ember_inn",
  "ore_office",
  "whiteday_chapel",
  "gear_drafting_hall",
  "brass_canteen",
  "slag_assay_lab",
  "quartz_sand_depot",
  "bellows_tavern",
  "cinder_ironmonger",
  "rail_dispatch_box",
  "spring_repair_shop",
  "quiet_tea_cellar",
  "powder_chandler",
  "gunsmith_clinic",
  "mineral_soap_shop",
  "steam_rest_inn",
  "ash_survey_post",
  "basalt_lamp_stall",
  "lava_gate_customs",
  "ember_armory_booth",
  "gate_coal_canteen",
  "p.slag_shack",
  "p.worker_row",
  "p.artisan_loft",
  "p.basalt_mansion"]
const interiors=["axis_cathedral",
  "glassworks_great",
  "seal_mint",
  "seven_hall",
  "guild_academy",
  "prosthetic_atelier",
  "gun_foundry",
  "slagpit_arena",
  "smoke_tavern",
  "darkroom_lets",
  "doll_underground",
  "doll_lab",
  "lava_baths",
  "rail_station",
  "ember_inn",
  "p.slag_shack",
  "p.worker_row",
  "p.artisan_loft",
  "p.basalt_mansion"]
const shells={
  "lamp_works": "shellWorkshop",
  "proving_range": "shellGuild",
  "ash_blackmarket": "shellShop",
  "bigpot_canteen": "shellTavern",
  "notary_ember": "shellBank",
  "furnace_press": "shellPress",
  "freight_post": "shellPost",
  "ore_office": "shellOffice",
  "whiteday_chapel": "shellShrine",
  "gear_drafting_hall": "shellOffice",
  "brass_canteen": "shellTavern",
  "slag_assay_lab": "shellWorkshop",
  "quartz_sand_depot": "shellShop",
  "bellows_tavern": "shellTavern",
  "cinder_ironmonger": "shellShop",
  "rail_dispatch_box": "shellOffice",
  "spring_repair_shop": "shellWorkshop",
  "quiet_tea_cellar": "shellTavern",
  "powder_chandler": "shellShop",
  "gunsmith_clinic": "shellClinic",
  "mineral_soap_shop": "shellShop",
  "steam_rest_inn": "shellTavern",
  "ash_survey_post": "shellGuild",
  "basalt_lamp_stall": "shellShop",
  "lava_gate_customs": "shellOffice",
  "ember_armory_booth": "shellShop",
  "gate_coal_canteen": "shellTavern"
}

// JS 清单可离线同步装配，hooks.json 供蓝图和静态资源清单独立枚举。
const entries=Object.create(null)
function register(slug,builder,extra={}) {
  const id='mdl.'+cityId+'.'+slug
  entries[id]=Object.freeze({id,...extra,build(k,ctx={}) {
    const timeOfDay=ctx.timeOfDay??(typeof ctx.light==='string'?ctx.light:ctx.localHour??'day')
    const draw=ctx.room?.planV4&&slug.endsWith('.i.main')?interior:builder
    return draw(k,{...extra,...ctx,cityId,id,hookId:id,timeOfDay,lod:ctx.lod??k.lod??2})
  }})
}
for(const [slug,[width,depth]] of Object.entries(districts))register('d.'+slug,district,{width,depth})
for(const slug of Object.keys(landmarks))register(slug,landmark,{doorZ:0})
for(const slug of facades)register(slug,facade,{doorZ:0})
for(const slug of interiors){
  const key=slug+'.i.main'
  register(key,interior,{...interiorLayout,zones:zonesFor('mdl.'+cityId+'.'+key)})
}
const fixtures={
  lamp_works:['hazardLamp',false,1.44],
  proving_range:['target',true,1.08],
  ash_blackmarket:['kneeJoint',false,.89],
  bigpot_canteen:['soupVat',false,.89],
  notary_ember:['stampingSet',false,.78],
  furnace_press:['writ',false,.79],
  freight_post:['punchClock',false,.82],
  ore_office:['samplingDrill',true,1.07],
  whiteday_chapel:['hazardLamp',false,1],
  gear_drafting_hall:['blueprint',false,.92],
  brass_canteen:['brewer',false,.85],
  slag_assay_lab:['foundryScale',false,.72],
  quartz_sand_depot:['glassSand',false,.95],
  bellows_tavern:['soupVat',false,.86],
  cinder_ironmonger:['anvil',false,.82],
  rail_dispatch_box:['railMap',false,.72],
  spring_repair_shop:['escapement',false,.74],
  quiet_tea_cellar:['mugs',false,1.05],
  powder_chandler:['shotTray',false,.95],
  gunsmith_clinic:['surgeonKit',false,.88],
  mineral_soap_shop:['bathSalts',false,1.15],
  steam_rest_inn:['restBed',true,.82],
  ash_survey_post:['samplingDrill',true,.96],
  basalt_lamp_stall:['hazardLamp',false,1.05],
  lava_gate_customs:['stampingSet',false,.84],
  ember_armory_booth:['twinBarrel',false,.88],
  gate_coal_canteen:['soupVat',false,.88]
}
for(const [slug,shell] of Object.entries(shells)) {
  register(slug+'.i.main',(k,ctx)=>smallRoom(k,ctx,shell,fixtures[slug]),{shell,doorZ:2})
}
export const hooks=Object.freeze(entries)
export const zones=Object.freeze(Object.fromEntries(Object.values(hooks)
  .filter(hook=>hook.zones).map(hook=>[hook.id,hook.zones])))
export function buildHook(k,hookId,ctx={}) {
  const hook=hooks[hookId]
  if(!hook)return false
  return hook.build(k,ctx)??true
}
