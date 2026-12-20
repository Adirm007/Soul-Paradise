import {cityPartDimensions} from '../../city-kit-base.js'
import {studio} from './materials.js'
import {put} from './props.js'
import {build as district} from './districts.js'
import {build as landmark,landmarks} from './landmarks.js'
import {build as facade,buildInfill} from './facades.js'
import {build as interior,zonesFor,interiorLayout} from './interiors.js'
export {materials,lightingPreset} from './materials.js'
export {props} from './props.js'
export {interiorLayout,buildInfill}

export const cityId='velk'
const districts={"well_floor":[96,48],
  "mainshaft":[104,44],
  "lower_timber":[96,52],
  "boiler_ward":[100,44],
  "mine_gate":[96,56],
  "middle_ring":[96,48],
  "ring_market":[104,44],
  "workshop_ledges":[96,52],
  "iron_galleries":[100,44],
  "upper_terraces":[96,56],
  "parish_ice":[96,48],
  "committee_ledge":[104,44],
  "cable_station":[96,52],
  "rope_platform":[100,44],
  "well_rim":[96,56]}
const facades=["heat_committee",
  "boiler_union",
  "whitefire_parish",
  "bell_niche",
  "mirror_works",
  "cloak_tailor",
  "smokehouse",
  "ration_hall",
  "long_table",
  "hunters_cache",
  "steam_sauna",
  "furnace_school",
  "heat_ticket_den",
  "frostlamp_inn",
  "heatpipe_press",
  "post_relay",
  "ice_clinic",
  "snow_armory",
  "mine_office",
  "rim_lookout",
  "notary_cell",
  "sunwell_tea_hall",
  "well_oil_booth",
  "frost_notary_desk",
  "valve_foundry",
  "stoker_mess",
  "dried_meat_stall",
  "copper_pipe_depot",
  "trestle_watch",
  "gallery_lantern_shop",
  "steam_noodle_bar",
  "fur_trapper_guild",
  "ledge_bunkhouse",
  "votive_chandlery",
  "warm_reading_room",
  "cable_freight_shed",
  "rope_ticket_booth",
  "pulley_smith",
  "windbreak_soup",
  "ridge_rescue_hut",
  "rim_lamp_depot",
  "p.timber_bunk",
  "p.ring_flat",
  "p.terrace_house",
  "p.ledge_suite"]
const interiors=["central_furnace",
  "heat_committee",
  "boiler_union",
  "whitefire_parish",
  "cable_station",
  "ration_hall",
  "steam_sauna",
  "furnace_school",
  "heat_ticket_den",
  "frostlamp_inn",
  "ice_clinic",
  "mine_office",
  "p.timber_bunk",
  "p.ring_flat",
  "p.terrace_house",
  "p.ledge_suite"]
const shells={
  "bell_niche": "shellShrine",
  "mirror_works": "shellWorkshop",
  "cloak_tailor": "shellShop",
  "smokehouse": "shellShop",
  "long_table": "shellTavern",
  "hunters_cache": "shellWarehouse",
  "heatpipe_press": "shellPress",
  "post_relay": "shellPost",
  "snow_armory": "shellShop",
  "rim_lookout": "shellOffice",
  "notary_cell": "shellBank",
  "sunwell_tea_hall": "shellTavern",
  "well_oil_booth": "shellShop",
  "frost_notary_desk": "shellOffice",
  "valve_foundry": "shellWorkshop",
  "stoker_mess": "shellTavern",
  "dried_meat_stall": "shellShop",
  "copper_pipe_depot": "shellWarehouse",
  "trestle_watch": "shellGuild",
  "gallery_lantern_shop": "shellShop",
  "steam_noodle_bar": "shellTavern",
  "fur_trapper_guild": "shellShop",
  "ledge_bunkhouse": "shellTavern",
  "votive_chandlery": "shellShop",
  "warm_reading_room": "shellOffice",
  "cable_freight_shed": "shellWarehouse",
  "rope_ticket_booth": "shellOffice",
  "pulley_smith": "shellWorkshop",
  "windbreak_soup": "shellTavern",
  "ridge_rescue_hut": "shellGuild",
  "rim_lamp_depot": "shellShop"
}

// JS 清单可离线同步装配，hooks.json 供蓝图和静态资源清单独立枚举。
const entries=Object.create(null)
function register(slug,builder,extra={}) {
  const id='mdl.'+cityId+'.'+slug
  entries[id]=Object.freeze({id,...extra,build(k,ctx={}) {
    const timeOfDay=ctx.timeOfDay??(typeof ctx.light==='string'?ctx.light:ctx.localHour??'day')
    return builder(k,{...extra,...ctx,cityId,id,hookId:id,timeOfDay,lod:ctx.lod??k.lod??2})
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
  bell_niche:['crackedBell',0,1.43,-2.2,1.13],
  mirror_works:['silverLens',2,.96,-1.19,1.06],
  cloak_tailor:['cloak',.23,1.04,-1.13,.83],
  smokehouse:['jerky',0,1.04,-1.11,1],
  long_table:['stew',0,1.12,-1.81,.92],
  hunters_cache:['sled',0,0,-2.34,.81],
  heatpipe_press:['ticketPress',-1.39,1.6,-1.2,.78],
  post_relay:['postScale',0,1.12,-1.09,1],
  snow_armory:['flareCase',.46,1.04,-1.12,1],
  rim_lookout:['tripod',2.61,0,-.68,1.38],
  notary_cell:['ledger',.34,1.16,-1.29,.86],
  sunwell_tea_hall:['tankards',0,1.12,-1.8,1.05],
  well_oil_booth:['soulRack',0,1.04,-1.12,.72],
  frost_notary_desk:['rationScale',0,.91,-1.08,.92],
  valve_foundry:['trainingValve',2,.96,-1.18,.92],
  stoker_mess:['stew',.35,1.12,-1.8,.94],
  dried_meat_stall:['jerky',0,1.04,-1.1,.78],
  copper_pipe_depot:['closedLoop',0,0,-2.25,1.15],
  trestle_watch:['pickStand',-1.25,0,-2.3,.95],
  gallery_lantern_shop:['lamp',.18,1.04,-1.1,.95],
  steam_noodle_bar:['kettle',-.3,1.12,-1.78,1.15],
  fur_trapper_guild:['pelts',0,1.04,-1.12,.78],
  ledge_bunkhouse:['heatedCot',1.85,0,-2.15,.85],
  votive_chandlery:['votive',.15,1.04,-1.1,.88],
  warm_reading_room:['ledger',0,.91,-1.08,.92],
  cable_freight_shed:['cableReel',0,0,-2.28,1.05],
  rope_ticket_booth:['ticketBox',0,.91,-1.08,.72],
  pulley_smith:['serviceTools',2,.96,-1.18,.95],
  windbreak_soup:['stew',-.25,1.12,-1.78,.92],
  ridge_rescue_hut:['triage',0,.91,0,.95],
  rim_lamp_depot:['flareCase',-.25,1.04,-1.1,.88]
}
for(const [slug,shell] of Object.entries(shells)) {
  register(slug+'.i.main',(k,ctx)=>{
    const [width,,depth]=cityPartDimensions[shell]
    k.withTransform({scale:[6/width,1,4/depth]},()=>{
      k.add(shell,{seed:ctx.seed})
      put(studio(k,ctx),...fixtures[slug])
    })
  },{shell,doorZ:2})
}
export const hooks=Object.freeze(entries)
export const zones=Object.freeze(Object.fromEntries(Object.values(hooks)
  .filter(hook=>hook.zones).map(hook=>[hook.id,hook.zones])))
export function buildHook(k,hookId,ctx={}) {
  const hook=hooks[hookId]
  if(!hook)return false
  return hook.build(k,ctx)??true
}
