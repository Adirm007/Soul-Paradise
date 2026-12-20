import { createHash } from 'node:crypto'
import { settlementData, type Prototype, type Culture } from './templates.ts'
import { randomFrom } from '../../furniture.ts'
import { isValidId, mergeContentPack, primaryRoomId, type WorldRegistry, type V2State,
  type Building, type Property, type ContentExtensionPack } from '../contracts.ts'
import { connectGrid, settlementGrid } from '../town-layout.ts'
import { foot, invariant, type Atlas, type Block, type Locality, type Ledger } from './types.ts'

export { settlementData } from './templates.ts'
export const digest=(seed:string)=>createHash('sha256').update(seed).digest('hex').slice(0,18)
export function shopAt(proto:Prototype,id:string,district:string,name:string):Building{
  return {id,district,name,kind:proto.kind,model:true,interior:'shell',shellKit:proto.shellKit,
    facilities:[...proto.facilities],rooms:[primaryRoomId(id)]}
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
  const layout=options.layout??(culture.preferred&&roll(2)?culture.preferred:pick(culture.streetLayouts))
  invariant(culture.streetLayouts.includes(layout),'此地域没有这样的街网。')
  const stem=pick(culture.stems??[parent.alias])
  const name=stem+pick(['东','下','小','新','北','上'])+scale.name
  const grid=settlementGrid(layout,count,roll)
  const pool=settlementData.prototypes.filter(p=>culture.buildingPrototypes.includes(p.id))
  const crisis=pick(settlementData.crises.filter(c=>pool.some(p=>p.facilities.includes(c.solution))))
  const districts:Block[]=grid.map(({x,z,level},i)=>({
    id:id+'.d.quarter_'+i,name:stem+(['门楼','行商街','工坊巷','旧栈台','教区','仓街','学舍','菜市','新居','钟坡','哨所','猎棚','北院','外埠'][i]??String(i)),
    level,role:i===0?'领路、问价和夜宿':pick(pool).name+'旁的长街',center:foot(x,level*5,z),width:88+4*roll(4),depth:40+4*roll(5),
    civic:true,adj:[],model:true
  }))
  const roads=connectGrid(districts,layout),buildings:Building[]=[],properties:Property[]=[]
  const first=districts[0]!,lots=()=>districts.filter(d=>buildings.filter(b=>b.district===d.id).length+properties.filter(p=>p.district===d.id).length<8)
  for(let i=0;i<Math.ceil(count/4);i++){
    const district=districts[i*4]!,pid=id+'.p.home_'+i
    properties.push({id:pid,city:id,name:district.name+(i?'联排屋':'小屋'),district:district.id,
      tier:i?2:1,tenure:['rent','buy'],price:i?[90000,125000]:[32000,60000],
      rent:i?{per:'week',li:[1000,1750]}:{per:'night',li:[40,62]},modSlots:i?8:4,
      maintenancePerSeason:i?650:180,taxPerSeason:i?420:130,rooms:[primaryRoomId(pid)],model:true})
  }
  const used=new Set<string>()
  const build=(p:Prototype)=>{
    const district=pick(lots())
    const bid='gen.b.'+digest(id+'/'+buildings.length)
    const label=used.has(p.id)?district.name+p.name:stem+p.name
    const b=shopAt(p,bid,district.id,label)
    if(buildings.some(old=>old.name===label))b.name=label+'第'+(buildings.length+1)+'号'
    used.add(p.id);buildings.push(b)
  }
  // 最小前哨由驿舍兼食堂、代办处兼邮务。危机需要的工种在本地一定能找到。
  for(const service of ['inn','meal','notary','school','casino','jobboard',crisis.solution]){
    if(buildings.some(b=>b.facilities.includes(service)))continue
    build(pick(pool.filter(p=>p.facilities.includes(service))))
  }
  if(count===1) {
    const agent=buildings.find(b=>b.facilities.includes('notary'))!
    agent.facilities=[...new Set([...agent.facilities,'post','station'])]
  } else {
    for(const service of ['post','workshop','shop_food','temple']){
      if(!buildings.some(b=>b.facilities.includes(service)))build(pick(pool.filter(p=>p.facilities.includes(service))))
    }
  }
  const signature=pool.filter(p=>culture.specialties?.includes(p.id)&&!used.has(p.id))
  const total=Math.min(8*count-properties.length,Math.max(7,4*count+roll(count+1)))
  while(buildings.length<total) {
    const fresh=pool.filter(p=>!used.has(p.id))
    build(signature.splice(roll(Math.max(1,signature.length)),1)[0]??pick(fresh.length?fresh:pool))
  }
  const [lo,hi]=culture.priceIndexRange
  const blueprint:Atlas={id,name,alias:name,generated:true,architectureStyle:parent.architectureStyle,
    entry:first.id,clockOffsetMin:parent.clockOffsetMin,sky:{dawn:parent.sky.dawn,dusk:parent.sky.dusk},
    lore:[{uid:6}],climate:parent.climate,levels:new Set(grid.map(p=>p.level)).size,
    districts,roads,buildings,properties,priceIndex:Math.round((lo+roll(101)/100*(hi-lo))*100)/100,
    ...(culture.nationId?{nationId:culture.nationId}:{}),
    ...((parent.regionId||options.regionId)?{regionId:options.regionId??parent.regionId!}:{}),
    ...(parent.localCurrency?{localCurrency:{...parent.localCurrency,validIn:[...parent.localCurrency.validIn,id]}}:{}),
    ...(parent.narrativeStyle?{narrativeStyle:parent.narrativeStyle}:{}),
    gates:[{id:id+'.gate.road',to:'wild',district:first.id,side:grid.some(p=>p.x===-132&&p.z===0)?'north':'west'}],
    population:{...parent.population,named:Math.max(12,8*count),races:culture.raceWeights,deities:culture.deityPool}}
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
    const town=result.cities.get(id)!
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
      city.districts.push(structuredClone(district))
      city.districts.find(d=>d.id===road.from)!.adj.push(district.id)
      city.roads.push(road)
    }
    for(const shop of change.shops)if(!city.buildings.some(b=>b.id===shop.id))city.buildings.push(shop)
    result.cities.set(id,city)
  }
  return result
}
