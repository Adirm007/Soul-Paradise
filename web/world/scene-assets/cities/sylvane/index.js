import { cityPartDimensions } from '../../city-kit-base.js'
import { paint } from './materials.js'
import { prop } from './props.js'
import * as districts from './districts.js'
import * as landmarks from './landmarks.js'
import * as facades from './facades.js'
import * as interiors from './interiors.js'
export { materials, lightingPreset } from './materials.js'
export { props } from './props.js'
export { buildInfill } from './facades.js'
export const rendersFurniture=true

export const cityId='sylvane'
export const hooks=Object.create(null)
function register(module,names) {
  for (const key of names.split(' ')) {
    const id='mdl.'+cityId+'.'+key
    const room=module===interiors ? interiors.zones[key.split('.').at(-3)] : undefined
    hooks[id]={id,doorZ:room?7:0,zones:room,build(k,ctx={}){
      module.build(k,{...ctx,cityId,id,hookId:id})
      return room
    }}
  }
}
register(districts, 'd.mire_edge d.root_quarter d.whisper_hollows d.sawmill_clearing d.winch_station d.logging_platforms d.trade_tier d.rope_tavern_tier d.hunters_spur d.zipline_hub d.distill_tier d.oath_glade d.crown_lofts d.elder_terrace d.greenhouse_crown')
register(landmarks, 'great_greenhouse winch_lift steam_sawmill hollow_oak whisper_hollow zipline_station')
register(facades, 'elder_hall merchant_lodge ropeladder_tavern distillery apothecary herbal_academy bowyer moth_lodge root_darkrooms flower_teahouse rain_baths root_blackmarket branchrest_inn canopy_letters light_shrine notary_branch archery_wager caravan_post mire_watch mire_lamp_shack boot_dry_tavern spore_herbalist root_shrine timber_tally_office winch_ticket_booth grease_rope_shop lumber_guild_shed saw_sharpening_shop resin_mess_hall hammock_loft knot_braider fletcher_booth hook_rental_desk canopy_tea_kiosk amber_glass_shop knot_archive_pavilion herb_sanctuary canopy_observatory seed_vault_shop glass_tea_terrace p.root_hut p.trade_room p.canopy_cabin p.elder_loft')
register(interiors, 'great_greenhouse.i.main elder_hall.i.main merchant_lodge.i.main ropeladder_tavern.i.main herbal_academy.i.main steam_sawmill.i.main whisper_hollow.i.main moth_lodge.i.main flower_teahouse.i.main rain_baths.i.main branchrest_inn.i.main archery_wager.i.main p.root_hut.i.main p.trade_room.i.main p.canopy_cabin.i.main p.elder_loft.i.main')
const shells={
  winch_lift:'shellWorkshop',
  distillery:'shellWorkshop',
  apothecary:'shellShop',
  bowyer:'shellShop',
  hollow_oak:'shellShrine',
  root_darkrooms:'shellShrine',
  zipline_station:'shellGuild',
  root_blackmarket:'shellShop',
  canopy_letters:'shellPress',
  light_shrine:'shellShrine',
  notary_branch:'shellBank',
  caravan_post:'shellGuild',
  mire_watch:'shellOffice',
  mire_lamp_shack:'shellShop',
  boot_dry_tavern:'shellTavern',
  spore_herbalist:'shellShop',
  root_shrine:'shellShrine',
  timber_tally_office:'shellOffice',
  winch_ticket_booth:'shellOffice',
  grease_rope_shop:'shellShop',
  lumber_guild_shed:'shellGuild',
  saw_sharpening_shop:'shellWorkshop',
  resin_mess_hall:'shellTavern',
  hammock_loft:'shellTavern',
  knot_braider:'shellWorkshop',
  fletcher_booth:'shellShop',
  hook_rental_desk:'shellOffice',
  canopy_tea_kiosk:'shellTavern',
  amber_glass_shop:'shellShop',
  knot_archive_pavilion:'shellOffice',
  herb_sanctuary:'shellClinic',
  canopy_observatory:'shellGuild',
  seed_vault_shop:'shellShop',
  glass_tea_terrace:'shellTavern'
}
const details={
  winch_lift:['pulley',2,.96,-1.1,.84], distillery:['still',1.57,.96,-1.26,.63],
  apothecary:['oilFlight',0,1.04,-1.1,.91], bowyer:['bow',.1,1.04,-1.1,.89],
  root_blackmarket:['mask',0,1.04,-1.1,.89], hollow_oak:['oathScales',0,1.43,-2.2,.88],
  root_darkrooms:['eyepiece',1.44,0,.01,.79], light_shrine:['sunHarp',0,1.43,-2.2,1.08],
  zipline_station:['transportHook',1.96,0,-1,.87], caravan_post:['cargoNet',1.94,0,-1.32,.89],
  canopy_letters:['ledger',-1.46,1.6,-1.19,.91], notary_branch:['knotArchive',0,0,-2.61,.96],
  mire_watch:['canopyChart',0,.52,-2.63,1],
  mire_lamp_shack:['resinLamp',0,1.04,-1.1,.92], boot_dry_tavern:['teaService',0,1.13,-1.8,.85],
  spore_herbalist:['sporeLog',0,1.04,-1.1,.84], root_shrine:['rootSeal',0,1.43,-2.2,.88],
  timber_tally_office:['canopyChart',0,.52,-2.63,.95], winch_ticket_booth:['gauge',2.1,0,-.8,.92],
  grease_rope_shop:['lampOil',0,1.04,-1.1,.9], lumber_guild_shed:['logSled',1.9,0,-1.2,.68],
  saw_sharpening_shop:['saw',2,.96,-1.15,.82], resin_mess_hall:['tastingWheel',0,1.13,-1.8,.78],
  hammock_loft:['keyBoard',0,1.13,-1.8,.76], knot_braider:['ropeCoil',2,.96,-1.15,.86],
  fletcher_booth:['quiver',.1,1.04,-1.1,.86], hook_rental_desk:['transportHook',2,0,-.9,.86],
  canopy_tea_kiosk:['tastingWheel',0,1.13,-1.8,.76], amber_glass_shop:['oilFlight',0,1.04,-1.1,.92],
  knot_archive_pavilion:['knotArchive',2,0,-.9,.84], herb_sanctuary:['teaService',0,.98,-.81,.82],
  canopy_observatory:['eyepiece',1.95,0,-1,.9], seed_vault_shop:['flowers',0,1.04,-1.1,.82],
  glass_tea_terrace:['teaService',0,1.13,-1.8,.85]
}
for (const [key,shell] of Object.entries(shells)) {
  const id='mdl.'+cityId+'.'+key+'.i.main'
  hooks[id]={id,shell,doorZ:2,build(k,ctx={}){
    const [w,,d]=cityPartDimensions[shell]
    const [name,x,y,z,scale]=details[key]
    k.withTransform({scale:[6/w,1,4/d]},()=>{
      k.add(shell,{seed:ctx.seed})
      prop(paint(k,{...ctx,id}),name,x,y,z,scale)
    })
  }}
}
export const zones=Object.freeze(Object.fromEntries(
  Object.values(hooks).filter(h=>h.zones).map(h=>[h.id,h.zones])
))
Object.freeze(hooks)
export function buildHook(k,hookId,ctx={}) {
  const hook=hooks[hookId]
  if (!hook) return false
  return hook.build(k,ctx)??true
}
