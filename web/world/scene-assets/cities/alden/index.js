import {cityPartDimensions} from '../../city-kit-base.js'
import * as streets from './districts.js'
import * as monuments from './landmarks.js'
import * as buildings from './facades.js'
import * as rooms from './interiors.js'
import {prop} from './props.js'
import {studio,lamplit} from './materials.js'
export {materials,lightingPreset} from './materials.js'
export {props} from './props.js'
export {buildInfill} from './facades.js'

export const cityId='alden'
export const rendersFurniture=true
export const ownsStreetBed=true
// 套件和室内识别物使用同一局部变换。门口与 S4 简装内景 z=2 重合。
const shells={
  literacy_hall:["shellGuild","slateBoard",-2.03,0,1.25,0.65],
  long_table:["shellTavern","porridge",0,1.13,-1.8,0.82],
  counting_house:["shellBank","scale",0,1.17,-1.6,0.68],
  manor_council:["shellOffice","ballots",2.6,0,0.68,0.81],
  oldrecipe_patisserie:["shellShop","gateau",0,1.05,-1,0.76],
  wheat_morning_press:["shellPress","quill",1.96,0.82,-0.79,0.73],
  post_office:["shellPost","tickets",0,1.14,-1.11,0.73],
  gate_armory:["shellShop","hunterRack",-0.29,1.05,-1.26,0.73],
  lamp_chandler:["shellShop","lantern",0.12,1.05,-1.12,0.85],
  great_windmill:["shellWorkshop","millstone",-0.68,0,-1.21,1.12],
  steam_flourmill:["shellWorkshop","flourBag",1.76,0.98,-1.11,0.84],
  harvest_stage:["shellTavern","gramophone",0,1.13,-1.8,1],
  public_bath:["shellTavern","wash",0,0,-0.37,0.87],
  silk_tailor:["shellShop","hat",0,1.05,-1.11,0.74],
  brass_scrivener:["shellOffice","deed",0,0.91,-1.1,0.78],
  sun_scriptorium:["shellGuild","codex",0,0.92,0,0.85],
  scholar_teahouse:["shellTavern","coffee",0,1.13,-1.8,0.85],
  copper_bakery:["shellShop","loaves",0,1.05,-1.05,0.82],
  grain_weighhouse:["shellWarehouse","scale",0,0,-1.1,1.15],
  millers_taproom:["shellTavern","tankards",0,1.13,-1.8,0.88],
  canvas_sailmaker:["shellWorkshop","spindle",1.85,0.98,-1.1,0.82],
  wheat_granary:["shellWarehouse","flourBag",-0.4,0,-1.2,1.1],
  field_teahouse:["shellTavern","porridge",0,1.13,-1.8,0.84],
  plow_smithy:["shellWorkshop","stove",1.7,0,-1.1,0.82],
  freight_office:["shellOffice","tickets",0,0.91,-1.1,0.78],
  drain_watchhouse:["shellGuild","lantern",0,0.92,0,0.85],
  old_oil_kiosk:["shellShop","lantern",0.1,1.05,-1.1,0.85],
  west_gate_stables:["shellWarehouse","sheaf",-0.3,0,-1.1,1.05]
}

// 简装店仍保留各自工序与陈设。两侧汤池靠墙，上沿以下由石砌池身连续支承。
function wetRoom(k,ctx,metal,stone) {
  const {b,r}=studio(k,ctx)
  for(const u of [-1,1]) {
    const x=u*3.34
    b('canalBed',x,.116,.86,1.43,.232,3.26)
    b('water',x,.74,.86,1.23,.04,3.04)
    for(const v of [-1,1]){
      b(stone,x+v*.67,.36,.86,.11,.72,3.28)
      b(stone,x,.36,.86+v*1.56,1.39,.72,.13)
      b(metal,x+v*.67,.76,.86,.1,.14,3.28)
      b(metal,x,.76,.86+v*1.56,1.39,.14,.12)
    }
    r(metal,[x,.71,-.68],[x,1.46,-.68],.063)
    r(metal,[x,1.46,-.68],[x,1.46,-.24],.063)
    r('glass',[x,1.46,-.24],[x,.78,-.24],.057)
  }
}
const supplements={
  public_bath(k,ctx) {
    wetRoom(k,ctx,'gilt','chalk')
    const {b}=studio(k,ctx)
    b('oak',1.63,.55,-1.32,1.43,1.1,.69)
    prop(k,ctx,'roll',1.63,1.11,-1.32,.71)
  },
  steam_flourmill(k,ctx){
    for(let j=0;j<3;j++)prop(k,ctx,'flourBag',-2.86+j*.87,0,1.21,.76)
  },
  great_windmill(k,ctx){
    prop(k,ctx,'sheaf',-2.96,0,.77,1.04)
    prop(k,ctx,'flourBag',-2.04,0,1.48,.88)
    const {o,b}=studio(k,ctx)
    o('oak',0,2.19,-2.68,1.13,.14)
    for(let j=0;j<8;j++)b('bronze',0,2.19,-2.68,2.29,.098,.086,0,0,j*Math.PI/8)
  },
  harvest_stage(k,ctx){
    k.add('piano',{x:-1.44,y:1.14,z:-1.86,scale:.56})
    for(const x of [-2.28,2.28])prop(k,ctx,'sheaf',x,1.13,-1.91,.67)
  }
}

// 房壳按原生尺寸布置，光源回调使用缩放后的室内坐标。
function shellRoom(k,ctx,name,shell,dress) {
  const [w,h,d]=cityPartDimensions[shell]
  const {b,light,model}=studio(k,ctx),night=lamplit(ctx)
  const workshop=shell==='shellWorkshop'||shell==='shellWarehouse'
  const fitted=k.hasModel('interior.'+shell+'.t2')
  k.withTransform({scale:[6/w,1,4/d]},()=>{
    k.add(shell,{seed:ctx.seed,tier:2,lights:false,remap:night?{daylight:'slate'}:{}})
    const [goods,,y,,size]=dress
    // 精装房壳自带两侧的柜台，主陈列落在正面的矮柜。
    if(fitted&&y>0) {
      const cx=(shell==='shellPress'||shell==='shellWorkshop')?.74:0
      const cz=workshop?-.53:-.81
      k.add('table',{x:cx,z:cz,scale:[workshop?1.06:1.42,y/.9,.96],tier:2})
      prop(k,ctx,goods,cx,y,cz,size)
      if(name==='harvest_stage') {
        k.add('piano',{x:-2.56,z:.1,scale:.71})
        for(const u of [-1,1])prop(k,ctx,'sheaf',u*1.87,0,-.91,.74)
      } else supplements[name]?.(k,ctx)
    } else {
      prop(k,ctx,...dress)
      supplements[name]?.(k,ctx)
    }
    if(!workshop&&name!=='public_bath') {
      model('interior.rug.2',{y:.008,z:d*.22,w:2.54,d:1.47},
        ()=>b('wine',0,.016,d*.22,2.52,.03,1.45))
    }
    if(fitted&&['shellOffice','shellBank','shellGuild','shellShop'].includes(shell)) {
      model('interior.shelfClutter',{x:w*.266,y:1.654,z:-d/2+.79,scale:.86},
        ()=>prop(k,ctx,'copybooks',w*.266,1.654,-d/2+.79,.54))
    }
    for(const u of [-1,1]) {
      const lx=u*w*.428,ly=h-.99,lz=-d/2+.43
      model('interior.wallLamp',{x:lx,y:ly,z:lz},
        ()=>prop(k,ctx,'lantern',lx,ly,lz,.59))
      light('sconce.'+u,[lx*6/w,ly+.49,(lz+.268)*4/d],0xffbc78,.41,3.97,.027,2,
        {kind:'paper',pool:1.68})
    }
    b('ink',0,h-.21,.75,w-.24,.21,.19)
    b('dado',w/2-.17,(h-.26)/2,.75,.24,h-.26,.23)
    k.add('chandelier',{y:h-.29,z:.75,scale:.57,lights:false})
  })
  light('pendant',[0,h-.93,3/d],0xffcc89,.56,4.76,.021,1.7,{kind:'room',pool:2.01})
  if(!['pitch','dark'].includes(ctx.lit)) {
    for(const u of [-1,1])light('casement.'+u,[u*1.596,h-.97,-1.82],night?0x9fb2e6:0xffefd3,.49,6.8,0,1,
      {kind:'window',direction:[-.48*u,-1,1.08],shaft:true,pool:1.96})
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
  if(rooms.rooms[name])continue
  register(name+'.i.main',(k,ctx)=>shellRoom(k,ctx,name,shell,dress),{shell,doorZ:2})
}
export const hooks=Object.freeze(entries)
export const zones=Object.freeze(Object.fromEntries(Object.values(hooks).filter(x=>x.zones).map(x=>[x.id,x.zones])))
export function buildHook(k,hookId,ctx={}) {
  const hook=hooks[hookId]
  if(!hook)return false
  return hook.build(k,ctx)??true
}
