import { primaryRoomId, type StatData, type V2State, type WorldRegistry } from '../contracts.ts'
import { cityFronts } from '../doors.ts'
import { cityGateways, localRoads } from '../town.ts'
import { streetSteps } from '../town-layout.ts'
import { cityInterior, mapLegacyInterior, roomFloor, roomSpan } from '../interior.ts'
import { distance } from '../space3d/connection.ts'
import { migrateJournal } from '../space3d/legacy.ts'
import { applyLayout, atlas, legacyAtlas } from './registry.ts'
import { advanceWeather, conditions } from './rules.ts'
import { presentAt } from './residents.ts'
import { withSettlements } from './settlement.ts'
import { block, foot, owner, type Ledger, type Atlas, type Visit, type Journal } from './types.ts'

// 预装城和按档生成的聚落使用同一份门牌索引。未到该街区时也可从学校、公证、房产页找路。
export function cityAddresses(city:Atlas){
  return [...city.buildings,...city.properties].filter(p=>!p.retired).map(p=>({
    id:p.id,name:p.name,district:p.district,facilities:'facilities' in p?p.facilities:[],
    ...('tenure' in p?{tenure:p.tenure,modSlots:p.modSlots}:{})}))
}

export function journal(s:Ledger,tick:number):Journal{
  return s.cities??={tick,changes:{},effects:{},decisions:{},temperature:100}
}
// 落点迁移作用于规则副本。只读投影也能显示旧档的新位置，不改历史账本。
export function activeAtlas(s:Ledger,r:WorldRegistry,id:string){
  const j=s.cities
  if(j?.layoutRollback?.[id])return legacyAtlas(r,id)
  let city:Atlas
  try{city=atlas(r,id)}catch(error){
    // 旧街区增量若与新城界无法拼接，保留整套旧街网继续游戏。新蓝图错误必须直接报告。
    const old=j?.visit?.city===id?j.visit:j?.returnTo?.city===id?j.returnTo:undefined
    if(!old||old.layoutVersion===4||j?.layout?.[id]===4||!j?.changes[id])throw error
    j.layoutRollback={...j.layoutRollback,[id]:true}
    j.layout={...j.layout,[id]:3}
    return legacyAtlas(r,id)
  }
  // 旧聚落保留旧街面。独立内景已换板时，只迁移室内坐标。
  if(j&&!city.compiledV4&&j.visit?.city===id&&j.visit.owner&&j.visit.roomVersion!==4){
    const place=owner(city,j.visit.owner)
    if(place){
      const {previousPath,...prior}=j.visit
      j.legacyVisit=structuredClone(j.visit)
      j.visit={...prior,roomVersion:4,at:mapLegacyInterior(place,prior.at),path:[]}
    }
  }
  if(j&&city.compiledV4&&!migrateJournal(j,city,mapLegacyInterior))return legacyAtlas(r,id)
  return city
}
export function sceneLedger(state:V2State,r:WorldRegistry){
  const source=state as Ledger
  const s:Ledger=source.cities?{...source,cities:{...source.cities}}:source
  if(s.cities?.visit)activeAtlas(s,r,s.cities.visit.city)
  return s
}
export function visitLayer(city:Atlas,v:Visit){
  const room=owner(city,v.owner)
  if(room)return roomFloor(cityInterior(room),v.at.y)
  const space=city.compiledV4?.districts[v.district]
  if(!space)return v.at.y/3
  const support=space.walk(v.at)
  const layer=space.layout.surfaces.find(s=>s.id===support?.surface)?.layer
  if(layer!==undefined)return layer
  const nearest=space.nav.nodes.reduce((a,b)=>distance(a.at,v.at)<=distance(b.at,v.at)?a:b)
  return nearest.layer
}
export function landing(city:Atlas,district?:string|null,building?:string|null):Visit{
  if(!city.compiledV4&&city.layoutV4)city=applyLayout(city,city.layoutV4)
  const version=city.compiledV4?{layoutVersion:4}:{}
  const place=owner(city,building??undefined)
  const d=block(city,place?.district??district??city.entry)
  if(place){
    const front=cityFronts(city,d).doors.find(x=>x.id===place.id)
    if(front?.door)return {...version,city:city.id,district:d.id,roomVersion:4,owner:place.id,at:front.door.inside,path:[]}
    if(front)return {...version,city:city.id,district:d.id,at:front.at,path:[],via:place.id}
  }
  return {...version,city:city.id,district:d.id,at:d.layoutV4?.spawn.at??foot(),path:[]}
}

export function projectCityScene(state:V2State,reg:WorldRegistry){
  const r=withSettlements(state,reg),s=sceneLedger(state,r),v=s.cities?.visit
  if(!v||v.outside)return null
  const city=activeAtlas(s,r,v.city),d=block(city,v.district)
  const compiled=city.compiledV4,currentLayer=visitLayer(city,v)
  const place=owner(city,v.owner),fronts=cityFronts(city,d)
  const room=place?cityInterior(place):null
  // 分室只供现场定位和剖切。门牌、地契和叙事仍引用原来的 .i.main。
  const area=room&&[...room.corridors,...room.subRooms].find(b=>b.y===v.at.y&&
    v.at.x>=b.x0&&v.at.x<=b.x1&&v.at.z>=b.z0&&v.at.z<=b.z1)
  const home=(s.housing?.homes as Record<string,{slots:Record<string,number>}>|undefined)?.[v.owner??'']
  const furniture=Object.entries(home?.slots??{}).flatMap(([mod,index])=>{
    const def=r.homeMods.get(mod),count=def?.slots??1
    if(!room||!roomSpan(room,index,count))return []
    return [{mod,name:def?.name??mod,slots:room.slots.slice(index-1,index-1+count)}]
  })
  const c=conditions(city,s,v,s.cities!.tick)
  const local=s.settlements?.byId[city.id]
  const doors=fronts.doors.map(a=>({...a,
    orgs:[...r.orgs.values()].filter(org=>!org.retired&&org.seats[city.id]?.includes(a.id)).map(org=>org.id),
    lines:[...r.lines.values()].filter(l=>!l.retired&&l.stops.some(stop=>stop.at===a.id)).map(l=>l.id)}))
  return {...fronts,doors,...c,layoutVersion:compiled?.layoutVersion??3,currentLayer,
    districtLayout:compiled?.districts[d.id]?.layout,cityOverview:compiled?.layout.overview,
    cityTopology:compiled?.layout.topology,cityFingerprint:compiled?.fingerprint,
    civilization:compiled?.layout.civilization,name:city.name,alias:city.alias,generated:!!city.generated,
    terrainProfile:d.terrainProfile??city.terrainProfile??'plains',
    streetLayout:d.streetLayout??(d.span?'bridge_span':d.neck?'quay_bridge':'avenue'),
    pavingStyle:d.pavingStyle??city.pavingStyle??'cobble',
    districtName:d.name,role:d.role,level:d.level,center:d.center,width:d.width,depth:d.depth,
    neck:d.neck,stops:d.stops,span:d.span,localHour:c.localMinuteOfDay/60,beaconOn:c.lighthouse,
    galleries:d.stops?.slice(1).map(y=>({y,width:28,depth:6,clearance:5.6})),
    assets:city.assetManifestPath,at:v.at,path:v.path,previousPath:v.previousPath,via:v.via,room,area:area??null,
    furniture,floor:currentLayer,building:v.owner,
    gates:cityGateways(city,d),roads:localRoads(city,d),streetSteps:room?[]:streetSteps(d),residents:presentAt(city,r,s),
    map:city.districts.map(({id,name,level,center,adj,width,depth})=>({id,name,level,center,adj,width,depth})),
    addresses:cityAddresses(city),
    crisis:local&&!local.solved?local.crisis:null,ruined:local?.ruined??false,
    boundary:compiled?.layout.civilization?null:city.cityRules?.find(rule=>rule.kind==='boundary_contrast'&&rule.params.district===d.id)?.params??
      (d.frontier&&!c.tags.includes('east_homes')?{axis:'x',limit:0}:null)}
}

export function projectS4(state:V2State,reg:WorldRegistry):Partial<StatData>{
  const r=withSettlements(state,reg),s=sceneLedger(state,r),v=s.cities?.visit
  if(!v)return {}
  const city=activeAtlas(s,r,v.city),tick=s.cities!.tick
  const d=block(city,v.district),c=conditions(city,s,v,tick)
  const openAir=!v.owner&&cityFronts(city,d).doors.find(f=>!f.door&&f.facilities.length&&
    f.at.x===v.at.x&&f.at.y===v.at.y&&f.at.z===v.at.z)
  const building=v.owner||(openAir?openAir.id:null)
  const style=city.narrativeStyle??r.nations.get(city.nationId??'')?.narrativeStyle
  const where:StatData['where']=v.outside?
    (s.where?.wild?s.where:v.approach??{zone:v.via==='sea'?'sea':'wild',nation:null,city:null,settlement:null,district:null,building:null,room:null,
      wild:s.where?.wild??{regionId:city.regionId??city.id,anchored:false},
      lit:s.pack?.lamp.lit&&s.pack.lamp.oilTicks>0?'bright':'pitch',observed:false,civic:false,
      tags:['wild','eternal',...(v.via==='sea'?['sea']:[])],loreUids:[0,6]}):
    {zone:v.owner?'interior':city.generated?'settlement':'city',nation:city.nationId??null,
      city:city.generated?null:city.id,settlement:city.generated?city.id:null,district:d.id,
      building,room:v.owner?primaryRoomId(v.owner):null,wild:null,
      lit:c.lit,civic:c.civic,observed:c.observed,
      tags:[...new Set([...c.tags,...(city.buildings.find(b=>b.id===building)?.facilities??[]),
        ...(s.settlements?.byId[city.id]?.ruined?['ruined']:[])])],
      ...(style?{style:{id:style.id,tonePrompt:style.tonePrompt}}:{}),
      loreUids:[...new Set([...city.lore.map(l=>l.uid),...style?.extraLoreUids??[]])]}
  const present=v.outside?[]:presentAt(city,r,s)
  if(!v.outside&&where.tags.includes('private_darkroom')){
    where.observed=present.length>0||Array.isArray(s.party)&&s.party.length>0
  }
  const time=s.time?{...s.time,clockCity:city.id,clock:c.localClock,light:v.outside?'eternal':c.light,
    weather:{...s.time.weather,indoor:!!v.owner}}:undefined
  return {where,present,...(time?{time}:{})}
}
export function refresh(s:Ledger,reg:WorldRegistry){
  const j=s.cities
  if(j?.visit){
    const r=withSettlements(s,reg)
    if(j.returnTo)activeAtlas(s,r,j.returnTo.city)
    const city=activeAtlas(s,r,j.visit.city)
    if(city.compiledV4||j.visit.owner)j.visit.floor=visitLayer(city,j.visit)
  }
  const projection=projectS4(s,reg)
  Object.assign(s,projection)
  return s
}
export function advanceS4(state:V2State,reg:WorldRegistry,tick:number,_seed?:string):V2State{
  const s=structuredClone(state) as Ledger,j=journal(s,tick),w=s.where
  const id=w?.settlement??w?.city
  const r=withSettlements(s,reg)
  if(id&&r.cities.has(id)&&(!j.visit||id!==j.visit.city||j.visit.outside||
    (w?.district&&w.district!==j.visit.district)||(w?.building&&w.building!==j.visit.owner&&w.zone===w.building))){
    const city=atlas(r,id)
    j.visit=landing(city,w?.district,w?.building)
    delete j.returnTo
    j.tick=tick
  }
  if(!j.visit)return s
  if(j.visit.outside){
    j.tick=tick
    // 城外由野地账本保管插灯、敌对单位和遭遇，不用城市模板覆盖。
    return s
  }
  const city=activeAtlas(s,r,j.visit.city)
  advanceWeather(s,r,city,j.visit,j,tick)
  j.tick=tick
  return refresh(s,r)
}
