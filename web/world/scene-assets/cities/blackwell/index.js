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
// v4 地表由 terrainSkin 统一装配。旧场景仍由雾桥自行提供街床。
export const ownsStreetBed=true

export const cityId='blackwell'
export const hooks=Object.create(null)
function register(module,names) {
  for (const key of names.split(' ')) {
    const id='mdl.'+cityId+'.'+key
    const room=module===interiors ? interiors.zones[key.split('.').at(-3)] : undefined
    hooks[id]={id,doorZ:room?7:0,zones:room,build(k,ctx={}){
      const result=module.build(k,{...ctx,cityId,id,hookId:id})
      if(ctx.room?.planV4||ctx.lot||ctx.districtLayout)return result??true
      return room
    }}
  }
}
register(districts, 'd.clock_spire d.span1_judges d.span2_nobles d.span3_whitecurtain d.span4_blackstone d.span5_bookstreet d.gorge_gate d.span6_anatomy d.cliff_arcades d.span7_lantern d.span8_market d.span9_oldspan d.arches_market d.red_velvet_under d.riverside_low d.tenth_arch')
register(landmarks, 'anatomy_college blackstone_tower clocktower tenth_arch_maw nine_bridges nine_bridges.span1 nine_bridges.span2 nine_bridges.span3 nine_bridges.span4 nine_bridges.span5 nine_bridges.span6 nine_bridges.span7 nine_bridges.span8 nine_bridges.span9')
register(facades, 'sanatorium throat_altar judges_court nobles_assembly book_street sealed_archive arch_market red_velvet_theater fogmoor_club detective_agency vampire_salon relic_appraisal lamplighters fogmoor_inn blackwater_press post_office cold_parish coroner tea_parlour river_steps rail_station gaslamp_mains spire_lamp_depot belfry_coffee_house barrister_chambers gavel_tea_room silk_milliner linen_apothecary seal_engraver gorge_coach_inn gate_oil_store surgical_cutler fog_tobacco_pub oldspan_chandler bridge_soup_stall pawn_vault_arch velvet_wine_bar mask_costume_shop ferryman_boathouse arch_watch_shack deep_oil_shelter p.arch_garret p.cliff_apartment p.bridge_rowhouse p.manor_lease')
register(interiors, 'sanatorium.i.main anatomy_college.i.main blackstone_tower.i.main throat_altar.i.main judges_court.i.main book_street.i.main sealed_archive.i.main arch_market.i.main red_velvet_theater.i.main fogmoor_club.i.main detective_agency.i.main vampire_salon.i.main fogmoor_inn.i.main rail_station.i.main p.arch_garret.i.main p.cliff_apartment.i.main p.bridge_rowhouse.i.main p.manor_lease.i.main')
const shells={
  nobles_assembly:'shellOffice',
  clocktower:'shellWorkshop',
  relic_appraisal:'shellBank',
  lamplighters:'shellWorkshop',
  blackwater_press:'shellPress',
  post_office:'shellPost',
  cold_parish:'shellShrine',
  coroner:'shellClinic',
  tea_parlour:'shellTavern',
  tenth_arch_maw:'shellShrine',
  gaslamp_mains:'shellWorkshop',
  spire_lamp_depot:'shellGuild',
  belfry_coffee_house:'shellTavern',
  barrister_chambers:'shellOffice',
  gavel_tea_room:'shellTavern',
  silk_milliner:'shellShop',
  linen_apothecary:'shellClinic',
  seal_engraver:'shellShop',
  gorge_coach_inn:'shellTavern',
  gate_oil_store:'shellShop',
  surgical_cutler:'shellWorkshop',
  fog_tobacco_pub:'shellTavern',
  oldspan_chandler:'shellShop',
  bridge_soup_stall:'shellTavern',
  pawn_vault_arch:'shellBank',
  velvet_wine_bar:'shellTavern',
  mask_costume_shop:'shellShop',
  ferryman_boathouse:'shellWarehouse',
  arch_watch_shack:'shellGuild',
  deep_oil_shelter:'shellShop'
}
const details={
  nobles_assembly:['scales',0,0,-2.24,1], clocktower:['tideClock',0,0,-1.63,.89],
  relic_appraisal:['reliquary',0,0,-2.41,.98], lamplighters:['gasLamp',0,0,-1.72,.78],
  blackwater_press:['rareBooks',0,.91,-1.76,.76], post_office:['letterBox',.06,0,-1.29,.94],
  cold_parish:['candelabra',0,1.43,-2.16,.93], coroner:['scalpelCase',0,.98,-.81,.92],
  tea_parlour:['tea',0,1.12,-1.77,1], tenth_arch_maw:['skeleton',0,1.43,-2.22,.99],
  gaslamp_mains:['valve',0,.96,-1.53,.71],
  spire_lamp_depot:['gasLamp',0,0,-1.52,.82], belfry_coffee_house:['tea',0,1.12,-1.77,1],
  barrister_chambers:['scales',0,0,-2.24,.94], gavel_tea_room:['tea',0,1.12,-1.77,.96],
  silk_milliner:['coatRack',0,0,-1.49,.86], linen_apothecary:['draught',0,.98,-.81,.94],
  seal_engraver:['sealPress',0,1.05,-1.1,.78], gorge_coach_inn:['handBell',0,1.12,-1.77,.92],
  gate_oil_store:['shadeLamp',0,1.05,-1.1,.72], surgical_cutler:['scalpelCase',0,.96,-1.58,.9],
  fog_tobacco_pub:['wine',0,1.12,-1.77,.95], oldspan_chandler:['shadeLamp',0,1.05,-1.1,.72],
  bridge_soup_stall:['tea',0,1.12,-1.77,.94], pawn_vault_arch:['safe',0,0,-2.4,.88],
  velvet_wine_bar:['wine',0,1.12,-1.77,.96], mask_costume_shop:['operaGlass',0,1.05,-1.1,.92],
  ferryman_boathouse:['bollard',0,0,-.9,1.05], arch_watch_shack:['gauge',0,0,-1.41,.95],
  deep_oil_shelter:['gasLamp',0,0,-1.52,.78]
}
for (const [key,shell] of Object.entries(shells)) {
  const id='mdl.'+cityId+'.'+key+'.i.main'
  hooks[id]={id,shell,doorZ:2,build(k,ctx={}){
    // 壳体与完整内景共用装配入口。仅无房间数据的旧图元陈列走下方样品。
    if(ctx.room)return interiors.build(k,{...ctx,cityId,id,hookId:id})
    const [w,h,d]=cityPartDimensions[shell]
    const [name,x,y,z,scale]=details[key]
    const p=paint(k,{...ctx,id})
    k.withTransform({scale:[6/w,1,4/d]},()=>{
      k.add(shell,{seed:ctx.seed,tier:2})
      // 后墙窗下已有两侧柜台。专属道具立于中间柜台或直接落地。
      if(y) k.add('table',{x,y:0,z,scale:[1.06,y/.9,1.08]})
      prop(p,name,x,y,z,scale)
    })
    // 房壳归一到 6×4 米后，窗心位于宽度的 26.6%。灯光用实际室内坐标。
    for(const side of [-1,1]){
      p.light('fanlight'+side,[side*1.596,h-.97,-1.74],p.phase.lit?0xa9bcdf:0xdbecff,.46,6,0,1,
        {kind:'window',direction:[.19,-1,.82],shaft:true,drop:2.43,pool:1.4})
    }
    p.model('interior.wallLamp',{x:-2.68,y:1.79,z:.39,yaw:Math.PI/2,lights:false},
      ()=>p.cyl('gas',0,.41,.19,.096,.137,.26,8))
    p.light('sconce',[-2.32,2.18,.39],0xffc283,.63,4.8,0,1,{kind:'room',pool:1.92})
    if(shell!=='shellWarehouse'&&shell!=='shellWorkshop'){
      p.model('interior.rug.1',{z:1.14,w:1.47,d:1.4,h:.021},()=>p.box('claret',0,.01,0,1.45,.02,1.41))
    }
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
