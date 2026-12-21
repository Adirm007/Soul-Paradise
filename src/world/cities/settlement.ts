import { createHash } from 'node:crypto'
import { settlementData, type Prototype, type Culture } from './templates.ts'
import { randomFrom } from '../../furniture.ts'
import { isValidId, mergeContentPack, primaryRoomId, type WorldRegistry, type V2State,
  type Building, type Property, type ContentExtensionPack } from '../contracts.ts'
import { compass, connectGrid, settlementGrid, townForms, type TownAtlas } from '../town-layout.ts'
import { axis } from '../passage.ts'
import { cityFronts } from '../doors.ts'
import { foot, invariant, type Atlas, type Block, type Locality, type Ledger } from './types.ts'

export { settlementData } from './templates.ts'
export const digest=(seed:string)=>createHash('sha256').update(seed).digest('hex').slice(0,18)
export function shopAt(proto:Prototype,id:string,district:string,name:string):Building{
  return {id,district,name,kind:proto.kind,model:true,interior:'shell',shellKit:proto.shellKit,
    facilities:[...proto.facilities],rooms:[primaryRoomId(id)]}
}

type Townscape={landmarks:string[];square:string;land:string;favored:string[]}
const {townscapes}=settlementData as typeof settlementData & {townscapes:Record<string,Townscape>}
const style=(id:string)=>townscapes[id]??townscapes.alden!
const formNames:Record<string,string>={
  mill_rows:'磨坊长街',ore_spine:'矿车道',arc_lane:'弧街',cross_market:'十字集',radial_plaza:'放射广场',
  rebuilt_keep:'旧垒新街',sun_court:'日晷环庭',pit_ring:'环坑阶街',stepped_fields:'梯田街',
  lantern_slope:'折灯坂',canal_mesh:'闸桥街',crescent_bay:'月牙湾',twin_islands:'双河洲',
  cedar_hold:'杉冠寨',cliff_walk:'悬崖栈道'
}

function chooseForm(request:string,count:number,culture:Culture,id:string,ruined:boolean){
  const region=style(culture.cultureCityId!)
  const family=Object.keys(townForms).find(k=>townForms[k]!.includes(request))??request
  invariant(culture.streetLayouts.includes(family),'此地域没有这样的街网。')
  if(count<4&&family==='ring')return {layout:'straight',form:count===3?'arc_lane':'mill_rows'}
  const options=townForms[family]??['mill_rows']
  if(options.includes(request))return {layout:family,form:request}
  const roll=randomFrom(id+'/form')
  // 旧垒的豁口不是十字路。仅在废墟或明确选取这一方案时使用。
  const streets=options.filter(s=>s!=='rebuilt_keep')
  const favored=streets.filter(s=>region.favored.includes(s))
  const pool=favored.length&&roll(4)!==0?favored:streets
  return {layout:family,form:ruined&&family==='cross'?'rebuilt_keep':pool[roll(pool.length)]!}
}

// 在新蓝图和旧档的注册表副本上补齐，不改原存档。每个区的街网字段由投影直接读取。
function townIdentity(town:TownAtlas,scale:string,form:string,parent:Atlas){
  const source=town.cultureCityId??parent.id
  const region=style(source),roll=randomFrom(town.id+'/skyline')
  town.cultureCityId=source
  town.townScale??=scale
  town.streetLayout??=form
  town.terrainProfile??=parent.terrainProfile??region.land
  town.pavingStyle??=parent.pavingStyle??source+'_lane'
  town.coreLandmark??=region.landmarks[roll(4)===0?1:0]!
  town.squareModel??=region.square
  for(const d of town.districts)districtIdentity(town,d)
}

function districtIdentity(town:TownAtlas,d:Block){
  const high=d.level>0,shore=townForms.canal!.includes(town.streetLayout!)
  d.streetLayout??=town.streetLayout!
  d.pavingStyle??=town.pavingStyle!
  d.terrainProfile??=({
    harbor:high?'harbor_cliff':'harbor',sinkhole:high?'sinkhole_rim':'sinkhole',
    canopy:shore?'forest_mire':'canopy',gorge:shore?'gorge_water':'gorge',
    hillside_terrace:!high||shore?'harbor_slope':'hillside_terrace'
  } as Record<string,string>)[town.terrainProfile!]??town.terrainProfile!
}

// 分批更新时旧版门牌器仍可能返回固定铺位。按它实际预留的包围盒扩地，
// 同时保持街口净跨、整数落点和原有门牌顺序。新版地块没有越界时无需调整。
function fitFrontages(town:TownAtlas,pitch:{x:number;z:number}){
  let widen=0,deepen=0
  for(const d of town.districts){
    const front=cityFronts(town,d)
    if('townScale' in front)return
    for(const {solid:b} of [...front.doors,...front.infill]){
      if(!b)continue
      widen=Math.max(widen,2*Math.abs(b.x)+b.width+2-d.width)
      deepen=Math.max(deepen,2*Math.abs(b.z)+b.depth+2-d.depth)
    }
  }
  delete town.lotVersion
  for(const d of town.districts){
    d.width+=widen;d.depth+=deepen
    d.center.x=d.center.x/pitch.x*(pitch.x+widen)
    d.center.z=d.center.z/pitch.z*(pitch.z+deepen)
  }
}

function restoreIdentity(town:TownAtlas,record:Locality,reg:WorldRegistry){
  if(town.streetLayout&&town.cultureCityId&&town.squareModel&&town.coreLandmark&&
    town.districts.every(d=>d.streetLayout&&d.terrainProfile&&d.pavingStyle))return
  const nearest=reg.regions.get(town.regionId??'')?.nearestCityId
  const candidates=[...reg.cities.values()].filter(c=>!(c as Atlas).generated) as Atlas[]
  const parent=candidates.find(c=>c.id===town.cultureCityId)??candidates.find(c=>c.architectureStyle===town.architectureStyle)??
    candidates.find(c=>c.id===nearest)??candidates.find(c=>c.nationId&&c.nationId===town.nationId)??
    candidates.find(c=>c.climate===town.climate)??candidates[0]
  if(!parent)return
  const old:Record<string,string>={straight:'mill_rows',cross:'cross_market',ring:town.roads.length<town.districts.length?'arc_lane':'sun_court',
    canal:'canal_mesh',slope:'lantern_slope',viaduct:'cliff_walk'}
  townIdentity(town,record.scale,old[record.layout]??record.layout,parent)
}

export type Survey={seed:string;origin:string;city?:string;regionId?:string;scale?:string;layout?:string;ruined?:boolean;tick?:number}
export function generateSettlement(reg:WorldRegistry,options:Survey):Locality{
  const {seed,origin}=options,id='gen.s.'+digest(JSON.stringify([seed,origin])),roll=randomFrom(id)
  const pick=<T>(pool:T[]):T=>{invariant(pool.length,'地缘模板缺少必要内容。');return pool[roll(pool.length)]!}
  const near=reg.regions.get(options.regionId??'')?.nearestCityId??options.city
  const cultures=[...reg.settlementTemplates.values()] as Culture[]
  const culture=cultures.find(c=>c.cultureCityId===near)??pick(cultures)
  const parent=reg.cities.get(culture.cultureCityId??'') as Atlas|undefined
  invariant(parent,'未找到文化所属的城邦。')
  const scale=options.scale?settlementData.scales.find(s=>s.id===options.scale):pick(settlementData.scales)
  invariant(scale,'本地资料没有这个规模。')
  const count=scale.min+roll(1+scale.max-scale.min)
  const requested=options.layout??(options.ruined&&culture.streetLayouts.includes('cross')?'rebuilt_keep':
    culture.preferred&&roll(2)?culture.preferred:pick(culture.streetLayouts))
  const {layout,form}=chooseForm(requested,count,culture,id,!!options.ruined)
  const stem=pick(culture.stems??[parent.alias])
  const prefixes=scale.name.startsWith('小')?['东','下','新','北','上','南']:['东','下','小','新','北','上']
  const name=stem+pick(prefixes)+scale.name
  const compact=scale.id==='outpost',camp=scale.id==='camp',smallCity=scale.id==='small_city'
  const baseWidth=compact?56:camp?64:smallCity?84:76,baseDepth=compact?36:camp?38:smallCity?46:42
  const pitch={x:baseWidth+24,z:baseDepth+28}
  const grid=settlementGrid(form,count,roll,pitch)
  const pool=settlementData.prototypes.filter(p=>culture.buildingPrototypes.includes(p.id))
  const crisis=pick(settlementData.crises.filter(c=>pool.some(p=>p.facilities.includes(c.solution))))
  const districts:Block[]=grid.map(({x,z,level},i)=>({
    id:id+'.d.quarter_'+i,name:stem+(['门楼','行商街','工坊巷','旧栈台','教区','仓街','学舍','菜市','新居','钟坡','哨所','猎棚','北院','外埠'][i]??String(i)),
    level,role:i===0?formNames[form]+' · 领路、问价和夜宿':pick(pool).name+'旁的长街',
    center:foot(x,level*5,z),width:baseWidth+4*roll(3),depth:baseDepth+2*roll(4),
    civic:true,adj:[],model:true
  }))
  const roads=connectGrid(districts,form,pitch),buildings:Building[]=[],properties:Property[]=[]
  const first=districts[0]!,capacity=compact?(count===3?5:6):camp?6:8
  const occupied=(d:Block)=>buildings.filter(b=>b.district===d.id).length+properties.filter(p=>p.district===d.id).length
  const lots=()=>districts.filter(d=>occupied(d)<capacity)
  for(let i=0;i<Math.ceil(count/4);i++){
    const district=districts[i*4]!,pid=id+'.p.home_'+i
    properties.push({id:pid,city:id,name:district.name+(i?'联排屋':'小屋'),district:district.id,
      tier:i?2:1,tenure:['rent','buy'],price:i?[90000,125000]:[32000,60000],
      rent:i?{per:'week',li:[1000,1750]}:{per:'night',li:[40,62]},modSlots:i?8:4,
      maintenancePerSeason:i?650:180,taxPerSeason:i?420:130,rooms:[primaryRoomId(pid)],model:true})
  }
  const used=new Set<string>()
  const build=(p:Prototype)=>{
    // 第一间旅舍在到达区。职能先铺到空街，之后才按余量选址，给前哨留下空的岸角。
    const available=lots(),vacant=available.filter(d=>occupied(d)===0)
    const district=!buildings.length?first:pick(vacant.length?vacant:available)
    const bid='gen.b.'+digest(id+'/'+buildings.length)
    const label=used.has(p.id)?district.name+p.name:stem+p.name
    const b=shopAt(p,bid,district.id,label)
    if(count===1){
      if(b.facilities.includes('inn'))b.facilities.push('meal','canteen')
      if(b.facilities.includes('notary'))b.facilities.push('jobboard','post','station')
    }
    if(p.facilities.some(f=>['inn','school','arena','theater','bath','onsen','temple','station'].includes(f))||
      (smallCity&&culture.specialties?.includes(p.id)))b.interior='full'
    if(buildings.some(old=>old.name===label))b.name=label+'第'+(buildings.length+1)+'号'
    used.add(p.id);buildings.push(b)
  }
  // 最小前哨由驿舍兼食堂、代办处兼邮务。危机需要的工种在本地一定能找到。
  for(const service of ['inn','meal','notary','school','casino','jobboard',crisis.solution]){
    if(buildings.some(b=>b.facilities.includes(service)))continue
    build(pick(pool.filter(p=>p.facilities.includes(service))))
  }
  if(count>1) {
    for(const service of ['post','workshop','shop_food','temple']){
      if(!buildings.some(b=>b.facilities.includes(service)))build(pick(pool.filter(p=>p.facilities.includes(service))))
    }
  }
  const signature=pool.filter(p=>culture.specialties?.includes(p.id)&&!used.has(p.id))
  const total=Math.min(capacity*count-properties.length,Math.max(7,(compact?3:4)*count+roll(count+1)))
  while(buildings.length<total) {
    const fresh=pool.filter(p=>!used.has(p.id))
    build(signature.splice(roll(Math.max(1,signature.length)),1)[0]??pick(fresh.length?fresh:pool))
  }
  const [lo,hi]=culture.priceIndexRange
  // 十字市集四向均有人行通路时，把城门放在最近的支臂尽头。
  const gate=districts.find(d=>d.adj.length<4)!
  const side=compass.find(s=>{
    const [dx,dz]=axis[s]
    return !grid.some(p=>p.x===gate.center.x+pitch.x*dx&&p.z===gate.center.z+pitch.z*dz)
  })!
  const blueprint:TownAtlas={id,name,alias:name,generated:true,lotVersion:1,architectureStyle:parent.architectureStyle,
    entry:first.id,clockOffsetMin:parent.clockOffsetMin,sky:{dawn:parent.sky.dawn,dusk:parent.sky.dusk},
    lore:[{uid:6}],climate:parent.climate,levels:new Set(grid.map(p=>p.level)).size,
    districts,roads,buildings,properties,priceIndex:Math.round((lo+roll(101)/100*(hi-lo))*100)/100,
    ...(culture.nationId?{nationId:culture.nationId}:{}),
    ...((parent.regionId||options.regionId)?{regionId:options.regionId??parent.regionId!}:{}),
    ...(parent.localCurrency?{localCurrency:{...parent.localCurrency,validIn:[...parent.localCurrency.validIn,id]}}:{}),
    ...(parent.narrativeStyle?{narrativeStyle:parent.narrativeStyle}:{}),
    gates:[{id:id+'.gate.road',to:'wild',district:gate.id,side}],
    population:{...parent.population,named:Math.max(12,8*count),races:culture.raceWeights,deities:culture.deityPool}}
  townIdentity(blueprint,scale.id,form,parent)
  fitFrontages(blueprint,pitch)
  return {blueprint,scale:scale.id,layout,origin,crisis,solved:false,ruined:options.ruined??false,born:options.tick??0}
}

// 只派生本档变化过的城市。不同世界、swipe 或读档不会污染全局资料表。
export function withSettlements(source:V2State,reg:WorldRegistry):WorldRegistry{
  const state=source as Ledger
  const result={...reg,cities:new Map(reg.cities),properties:new Map(reg.properties),narrativeStyles:new Map(reg.narrativeStyles),currencies:new Map(reg.currencies)}
  for(const [id,record] of Object.entries(state.settlements?.byId??{})){
    if(!isValidId(id)||record.blueprint.id!==id)continue
    const pack:Partial<ContentExtensionPack>={cities:[record.blueprint]}
    const currency=record.blueprint.localCurrency,prior=currency&&result.currencies.get(currency.id)
    mergeContentPack(result,pack)
    if(currency&&prior)result.currencies.set(currency.id,{...prior,validIn:[...new Set([...prior.validIn,id])]})
    const town=result.cities.get(id)! as TownAtlas
    restoreIdentity(town,record,reg)
    if(record.ruined){
      town.population.named=0
      for(const d of town.districts)d.civic=false
      for(const b of town.buildings)b.facilities=[]
      for(const p of town.properties)result.properties.delete(p.id)
    }else if(!record.solved&&record.born+48*record.crisis.days<=(state.cities?.tick??0)){
      town.priceIndex=(town.priceIndex??1)*1.15
    }
  }
  for(const [id,change] of Object.entries(state.cities?.changes??{})){
    const base=result.cities.get(id)
    if(!base)continue
    const city=structuredClone(base) as Atlas
    city.roads??=[]
    for(const {district,road} of change.streets){
      if(city.districts.some(d=>d.id===district.id))continue
      const next=structuredClone(district)
      if(city.generated)districtIdentity(city,next)
      city.districts.push(next)
      city.districts.find(d=>d.id===road.from)!.adj.push(district.id)
      city.roads.push(road)
    }
    for(const shop of change.shops)if(!city.buildings.some(b=>b.id===shop.id))city.buildings.push(shop)
    result.cities.set(id,city)
  }
  return result
}
