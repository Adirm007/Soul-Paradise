import { cityPartDimensions } from '../../city-kit-base.js'
import * as streets from './districts.js'
import * as monuments from './landmarks.js'
import * as buildings from './facades.js'
import * as rooms from './interiors.js'
export { materials, lightingPreset } from './materials.js'
export { props } from './props.js'
export { buildInfill } from './facades.js'

export const rendersFurniture = true
export const ownsStreetBed = true
export const cityId = 'yoimi'
const shellKit = {
  "tram_line": "shellOffice",
  "town_council": "shellOffice",
  "public_sento": "shellTavern",
  "tea_house": "shellTavern",
  "bamboo_smith": "shellWorkshop",
  "umbrella_shop": "shellShop",
  "moth_hermitage": "shellShrine",
  "ocean_office": "shellGuild",
  "slope_evening_press": "shellPress",
  "post_office": "shellPost",
  "harbor_fishcake": "shellTavern",
  "pier_customs_shed": "shellOffice",
  "seaside_tea_booth": "shellTavern",
  "tram_ticket_house": "shellOffice",
  "brick_bakery_yoimi": "shellShop",
  "sake_barrel_shop": "shellShop",
  "oilpaper_umbrella": "shellWorkshop",
  "rain_matcha_house": "shellTavern",
  "kimono_draper": "shellShop",
  "antique_appraiser": "shellBank",
  "incense_booth": "shellShop",
  "talisman_stationer": "shellShop",
  "slope_bath_stall": "shellTavern",
  "torii_amulet_stall": "shellShrine",
  "step_sweet_tea": "shellTavern",
  "lantern_chandler_yoimi": "shellShop",
  "shrine_treasury": "shellShrine",
  "ridge_lantern_post": "shellShop",
  "bamboo_watch_hut": "shellGuild"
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
    const [w,,d] = cityPartDimensions[shell]
    k.withTransform({scale:[6/w,1,4/d]},()=>{
      k.add(shell, {seed:ctx.seed})
      rooms.fitShell(k, key, {...ctx, id, hookId:id})
    })
  } }
}
export const hooks = Object.freeze(entries)
export const zones = rooms.zones
export function buildHook(k, hookId, ctx = {}) {
  const entry = hooks[hookId]
  if (!entry) return false
  entry.build(k, ctx)
  return true
}
