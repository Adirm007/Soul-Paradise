import { createHash } from 'node:crypto'
import { settlementData, type Prototype, type Culture } from './templates.ts'
import { randomFrom } from '../../furniture.ts'
import { isValidId, mergeContentPack, primaryRoomId, type WorldRegistry, type V2State,
  type Building, type Property, type ContentExtensionPack } from '../contracts.ts'
import { townForms,type TownAtlas } from '../town-layout.ts'
import { generateSettlementV4, type Template } from '../procgen/settlement-v4.ts'
import type { Signature } from '../procgen/dedupe.ts'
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

export type Survey={seed:string;origin:string;city?:string;regionId?:string;scale?:string;layout?:string;ruined?:boolean;tick?:number;landform?:string;serial?:number}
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
  const ground=reg.regions.get(options.regionId??parent.regionId??'')?.ground??parent.terrainProfile??'forest'
  const existing=[...reg.cities.values()].filter(c=>(c as Atlas).generated&&c.id!==id&&
    (c as TownAtlas).cultureCityId===parent.id&&(reg.regions.get(c.regionId??'')?.ground??parent.terrainProfile??'forest')===ground)
  const previous=(existing.at(-1) as Atlas & {layoutSerial?:number}|undefined)?.layoutSerial
  const history=existing.flatMap(c=>(c as Atlas&{signature?:Signature}).signature??[]).slice(-64)
  const pool=settlementData.prototypes.filter(p=>culture.buildingPrototypes.includes(p.id))
  const crisis=pick(settlementData.crises.filter(c=>pool.some(p=>p.facilities.includes(c.solution))))
  const districts:Block[]=Array.from({length:count},(_,i)=>({
    id:id+'.d.quarter_'+i,name:stem+(['门楼','行商街','工坊巷','旧栈台','教区','仓街','学舍','菜市','新居','钟坡','哨所','猎棚','北院','外埠'][i]??String(i)),
    level:0,role:i===0?formNames[form]+' · 领路、问价和夜宿':pick(pool).name+'旁的长街',
    center:foot(0,0,0),width:0,depth:0,
    civic:true,adj:[],model:true
  }))
  const buildings:Building[]=[],properties:Property[]=[]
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
  const blueprint:TownAtlas={id,name,alias:name,generated:true,lotVersion:2,architectureStyle:parent.architectureStyle,
    entry:first.id,clockOffsetMin:parent.clockOffsetMin,sky:{dawn:parent.sky.dawn,dusk:parent.sky.dusk},
    lore:[{uid:6}],climate:parent.climate,levels:1,
    districts,roads:[],buildings,properties,priceIndex:Math.round((lo+roll(101)/100*(hi-lo))*100)/100,
    ...(culture.nationId?{nationId:culture.nationId}:{}),
    ...((parent.regionId||options.regionId)?{regionId:options.regionId??parent.regionId!}:{}),
    ...(parent.localCurrency?{localCurrency:{...parent.localCurrency,validIn:[...parent.localCurrency.validIn,id]}}:{}),
    ...(parent.narrativeStyle?{narrativeStyle:parent.narrativeStyle}:{}),
    gates:[{id:id+'.gate.road',to:'wild',district:first.id,side:'south'}],
    population:{...parent.population,named:Math.max(12,8*count),races:culture.raceWeights,deities:culture.deityPool}}
  townIdentity(blueprint,scale.id,form,parent)
  const template:Template={blueprint,culture:parent.id,ground,form:layout,recent:history,
    ...(options.landform?{landform:options.landform}:{}),...(options.serial!==undefined?{serial:options.serial}:
      previous===undefined?{}:{serial:previous+1})}
  const built=generateSettlementV4(seed,origin,template)
  return {blueprint:built.blueprint,lotVersion:2,layoutV4:built.layout,fingerprint:JSON.stringify(built.fingerprint),scale:scale.id,layout,origin,crisis,solved:false,ruined:options.ruined??false,born:options.tick??0}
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
    if(record.lotVersion===2&&record.layoutV4){
      town.lotVersion=2;town.layoutVersion=4
      town.layoutV4??=structuredClone(record.layoutV4)
    }else if(record.lotVersion!==2){
      delete town.layoutVersion;delete town.layoutV4
    }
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
