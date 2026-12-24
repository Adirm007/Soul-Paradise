import { type WorldRegistry, type WorldOp, type V2State, type DomainResolver, type Hook } from '../contracts.ts'
import { cityFronts, cityThreshold } from '../doors.ts'
import { cityInterior, roomFloor } from '../interior.ts'
import { cagePath, cityPath, isolatedGallery, localRoads, moveDistrict, onGallery, walkCity } from '../town.ts'
import { planStreet } from '../planning.ts'
import { annexShop } from '../annex.ts'
import { resolveChronicle } from '../chronicle.ts'
import { atlas, starts, validateAtlas } from './registry.ts'
import { actRule, conditions, ruleChoices } from './rules.ts'
import { block, foot, invariant, owner, type Atlas, type Ledger, type Visit } from './types.ts'
import { generateSettlement, settlementData, withSettlements } from './settlement.ts'
import { activeAtlas, journal, landing, refresh, sceneLedger } from './projection.ts'
import { routeTo } from '../../roads.ts'

export * from './registry.ts'
export * from './residents.ts'
export * from './projection.ts'
export * from './settlement.ts'
export type * from './types.ts'
export { conditions } from './rules.ts'
export const s4Ops=['city','move'] as const

function surveyOrigin(s:Ledger,v:Visit) {
  const zone=s.where?.zone
  return s.where?.wild?.stakeId??s.where?.tags.find(t=>t.startsWith('field.'))??
    (zone&&!['wild','sea'].includes(zone)?zone:v.gate??v.district)
}

function upstairs(city:Atlas,v:Visit,floor:number) {
  const place=owner(city,v.owner)
  invariant(place,'请先进入建筑。')
  const room=cityInterior(place)
  const stair=room.stairs.find(a=>floor!==roomFloor(room,v.at.y)&&(a.from===floor||a.to===floor)&&a.path.some(p=>p.y===v.at.y))
  invariant(stair,'当前位置没有通往该层的梯段。')
  walkCity(city,v,stair.to===floor?stair.path.at(-1)!:stair.path[0]!)
}

function newSurvey(s:Ledger,r:WorldRegistry,city:Atlas,v:Visit,op:WorldOp,seed:string){
  const book=(s.settlements??={byId:{}}).byId
  const origin=surveyOrigin(s,v)
  const existing=Object.values(book).find(record=>record.origin===origin)
  if(existing)return existing
  const record=generateSettlement(r,{seed,origin,city:city.id,tick:s.cities!.tick,
    ...(city.regionId?{regionId:city.regionId}:{}),...(typeof op.layout==='string'?{layout:op.layout}:{}),
    ...(typeof op.scale==='string'?{scale:op.scale}:{}),ruined:op.ruined===true})
  validateAtlas(record.blueprint)
  book[record.blueprint.id]=record
  return record
}

export const resolveS4:DomainResolver=(state,reg,op,ctx)=>{
  const s=structuredClone(state) as Ledger
  const rev=ctx?.rev??state.rev,tick=ctx?.tick??s.cities?.tick??0,hooks:Hook[]=[]
  const j=journal(s,tick),r=withSettlements(s,reg)
  const action=op.action
  const done=(text:string,kind='city',meta:Record<string,unknown>={})=>{
    j.tick=tick
    refresh(s,r)
    if(text)hooks.push({id:'h.city.'+rev+'.'+hooks.length,kind,text,must:true,meta:{city:j.visit?.city,...meta}})
    return {state:s as V2State,hooks,verdict:{ok:true,op:op.op,rev,tier:1 as const}}
  }
  try{
    if(op.op==='move')return resolveCityMove(state,reg,op,ctx)
    if(op.op==='explore'&&op.place&&typeof op.place==='object'){
      const p=op.place as Record<string,unknown>
      return resolveS4(state,reg,{op:'city',action:j.visit?.outside?'discover':
        p.kind==='town'||p.kind==='street'?'expand':'shop',name:p.name,side:p.frontage??p.side,
        template:p.template,layout:p.layout,scale:p.scale,ruined:p.ruined},ctx)
    }
    invariant(op.op==='city','城市动作类型不匹配。')
    if(action==='start'){
      invariant(!j.visit&&typeof op.city==='string','开局选城只发生在新旅程，城际往来请按站点乘车。')
      const city=validateAtlas(atlas(r,op.city))
      invariant(!city.generated,'请选择预装聚落。')
      j.visit=landing(city)
      return done('抵达'+city.name+'的'+block(city,city.entry).name+'。')
    }
    if(j.returnTo)activeAtlas(s,r,j.returnTo.city)
    const currentCity=j.visit&&activeAtlas(s,r,j.visit.city)
    const v=j.visit
    invariant(v&&currentCity,'尚未选择新旅程的起点。')
    const city=currentCity,d=block(city,v.district)
    const current=s.settlements?.byId[city.id]
    const place=owner(city,v.owner),c=conditions(city,s,v,tick)
    v.path=[]
    delete v.previousPath
    if(!v.owner&&isolatedGallery(city,d,v.at))invariant(action==='walk'||action==='stop','先乘铁笼回到井口平台。')
    if(v.outside){
      if(action==='return'){
        v.outside=false
        delete v.gate;delete v.via;delete v.approach
        return done('沿来路返回'+d.name+'。','boundary')
      }
      if(action==='discover'){
        const found=newSurvey(s,r,city,v,op,ctx?.seed??'soul')
        return done('发现'+(found.ruined?'废弃的':'')+found.blueprint.name+'。'+found.crisis.problem+'。','survey',
          {settlement:found.blueprint.id})
      }
      invariant(action==='visit'&&typeof op.settlement==='string','可继续探索、到访发现的聚落或折返城门。')
      const target=s.settlements?.byId[op.settlement]
      invariant(target&&target.origin===surveyOrigin(s,v),'此地没有对应聚落。')
      if(s.where)v.approach=structuredClone(s.where)
      j.returnTo=v;j.visit=landing(validateAtlas(atlas(r,target.blueprint.id)))
      return done('沿旧道进入'+target.blueprint.name+'。'+target.crisis.problem+'。')
    }
    switch(action){
      case 'go':{
        invariant(typeof op.district==='string','请选择相邻街区。')
        const road=moveDistrict(city,v,op.district)
        if(road.kind==='cable')invariant(c.cableRunning||!d.civic,'缆道已停，等候开班或走井沿。')
        if(road.kind==='tram'&&!c.tramRunning)v.via='footpath'
        return done('从'+d.name+'前往'+block(city,v.district).name+'。','street',{via:v.via,rise:road.rise})
      }
      case 'walk':{
        const to=foot(Number(op.x),Number(op.y??v.at.y),Number(op.z))
        const road=walkCity(city,v,to)
        if(road)return done('从'+d.name+'前往'+block(city,v.district).name+'。','street',{via:v.via,rise:road.rise})
        const next=conditions(city,s,v,tick)
        if(next.civic!==c.civic)return done(next.civic?'回到聚落一侧。':'跨过明暗界，前方已是永夜。','walk',{at:v.at})
        return done('')
      }
      case 'stairs':upstairs(city,v,Number(op.floor));return done('')
      case 'enter':{
        const front=cityFronts(city,d).doors.find(a=>a.id===op.building)
        invariant(front?.door&&!place,'请在门牌所在街面进门。')
        v.previousPath=cityPath(city,v,front.door.outside)
        v.at=front.door.inside;v.owner=front.id;v.roomVersion=4;v.via=front.door.id
        return done('推开'+front.name+'的门，跨进门厅。','door',{door:v.via})
      }
      case 'exit':{
        const front=cityFronts(city,d).doors.find(a=>a.id===v.owner)
        invariant(front?.door&&place,'当前位置没有通往街面的门。')
        invariant(roomFloor(cityInterior(place),v.at.y)===0,'请沿楼梯回到门厅。')
        v.previousPath=cityPath(city,v,front.door.inside)
        delete v.owner;delete v.roomVersion;v.at=front.door.outside;v.via=front.door.id
        return done('从'+front.name+'原门回到'+d.name+'。','door',{door:v.via})
      }
      case 'cross':{
        const gate=city.gates.find(g=>g.id===op.gate&&g.district===d.id&&g.to!=='line')
        invariant(gate&&!place,'请从当前街区连接野地的城门出发。')
        const endpoint=cityThreshold(d,gate)
        v.previousPath=cityPath(city,v,endpoint)
        v.at=endpoint
        if(j.returnTo&&city.generated){
          j.visit=j.returnTo;delete j.returnTo
        }else {v.gate=gate.id;v.outside=true;v.via=gate.to}
        return done(gate.to==='sea'?'越过港外 '+gate.offshoreMeters+' 米的海界，进入永夜。':'城门外永夜，聚落灯火止于身后。','boundary',{gate:gate.id})
      }
      case 'depart':
        invariant(j.returnTo&&city.generated&&!v.owner,'请从已发现聚落的街面返回。')
        j.visit=j.returnTo;delete j.returnTo
        return done('循原路回到聚落外。','boundary')
      case 'stop':{
        const stops=d.stops
        invariant(!place&&stops&&typeof op.floor==='number'&&Number.isInteger(op.floor)&&stops[op.floor]!=null,'该层没有停靠平台。')
        const y=stops[op.floor]!
        v.path=cagePath(city,v,y);v.at=v.path.at(-1)!;v.via='lift'
        return done(d.name+'的吊笼停在第 '+(d.level+op.floor+1)+' 层廊台。')
      }
      case 'expand':
        invariant(!place&&c.civic,'请站在有人居住的街面选址。')
        return done('新街口已接入'+d.name+'。','street',{district:planStreet(j,city,op.name,op.side)})
      case 'shop':
        invariant(!place&&c.civic,'请站在有人居住的街面选址。')
        return done('门牌已落在'+d.name+'。','shop',{building:annexShop(j,city,op.name,op.template)})
      case 'relief':
        invariant(current&&!current.ruined&&!current.solved&&place&&'facilities' in place&&place.facilities.includes(current.crisis.solution),
          '请前往危机需要的岗位。')
        current.solved=true
        return done(current.crisis.relief+'，解除危机涨价。','deed',{crisis:current.crisis.id})
      case 'rule':{
        const result=actRule(city,s,op)
        if(result.meta.lean&&typeof result.meta.crisis==='string'){
          const crisis=r.crises.get(result.meta.crisis)
          if(crisis){
            const rule=city.cityRules!.find(x=>x.id===op.rule)!
            const primary=rule.kind==='timber_dispute'?result.meta.lean===-1:result.meta.lean===1
            const branch=crisis.branches[primary?0:1]
            const vote=resolveChronicle(s,r,{op:'crisis',id:crisis.id,branch:branch?.id},ctx)
            invariant(vote.verdict.ok,vote.verdict.why??'意见未获接纳。')
            s.crises=vote.state.crises!;s.pack=(vote.state as Ledger).pack!
            hooks.push(...vote.hooks)
          }
        }
        return done(result.text,'city_rule',result.meta)
      }
      default:throw new Error('没有找到这种城市动作。')
    }
  }catch(error){
    return {state,verdict:{ok:false,op:op.op,rev,why:error instanceof Error?error.message:'本次移动未能完成。'},hooks:[]}
  }
}

// 文本里的目标地址走与点击相同的验证链。任一门或路段失败则整条命令不提交。
export const resolveCityMove:DomainResolver=(state,reg,op,ctx)=>{
  const r=withSettlements(state,reg),s=sceneLedger(state,r),v=s.cities?.visit,rev=ctx?.rev??s.rev
  const reject=(why:string)=>({state,hooks:[],verdict:{ok:false,op:op.op,rev,why}})
  if(!v||v.outside||typeof op.to!=='string')return reject('需要城内的目标门牌。')
  const city=activeAtlas(s,r,v.city)
  const address=op.to.replace(/\.i\.main$/,'')
  const target=owner(city,address),gate=city.gates.find(g=>g.id===address&&g.to!=='line')
  const goal=target?.district??gate?.district??address
  if(!city.districts.some(d=>d.id===goal))return reject('本城没有这个地址，跨城请搭乘线路。')
  const graph=Object.fromEntries(city.districts.map(d=>[d.id,{exits:d.adj}]))
  const route=routeTo(graph,v.district,id=>id===goal)
  if(!route)return reject('当前没有相通的道路。')
  const plan:WorldOp[]=[]
  if(v.owner&&target?.id!==v.owner){
    // 停在半梯时高度不是整层。寻路到门厅一次走完所有梯段，避免按整数层反复折返。
    const room=cityInterior(owner(city,v.owner)!)
    if(v.at.y!==room.door.y)plan.push({op:'city',action:'walk',...room.door})
    plan.push({op:'city',action:'exit'})
  }else if(!v.owner&&isolatedGallery(city,block(city,v.district),v.at))plan.push({op:'city',action:'stop',floor:0})
  for(const district of route)plan.push({op:'city',action:'go',district})
  if(target&&v.owner!==target.id){
    const front=cityFronts(city,block(city,goal)).doors.find(d=>d.id===target.id)
    if(!front)return reject('门牌已停止使用。')
    plan.push(front.door?{op:'city',action:'enter',building:target.id}:{op:'city',action:'walk',...front.at})
  }
  if(gate)plan.push({op:'city',action:'cross',gate:gate.id})
  let next:V2State=s
  for(const action of plan){
    const result=resolveS4(next,r,action,ctx)
    if(!result.verdict.ok)return reject(result.verdict.why??'通路受阻。')
    next=result.state
  }
  const text=gate?'越过城界，进入永夜。':'抵达'+(target?.name??block(city,goal).name)+'。'
  return {state:next,verdict:{op:op.op,ok:true,rev,tier:1},
    hooks:[{id:'h.move.'+rev,kind:gate?'boundary':'move',text,must:true,meta:{city:city.id,route,to:op.to}}]}
}

export type CityAction={label:string;op:WorldOp;detail?:string;fields?:Record<string,string|string[]>}
export function s4Menu(state:V2State,reg:WorldRegistry):CityAction[]{
  const r=withSettlements(state,reg),s=sceneLedger(state,r),v=s.cities?.visit
  if(!v)return starts(reg).map(c=>({label:c.name+' · '+c.alias,op:{op:'city',action:'start',city:c.id}}))
  const city=activeAtlas(s,r,v.city),d=block(city,v.district)
  const m:CityAction[]=[]
  const add=(label:string,action:string,params:Record<string,unknown>={},fields?:CityAction['fields'])=>
    m.push({label,op:{op:'city',action,...params},...(fields?{fields}:{})})
  if(v.outside){
    add('返回'+d.name,'return')
    const origin=surveyOrigin(s,v)
    const found=Object.values(s.settlements?.byId??{}).find(record=>record.origin===origin)
    if(found)add('探访'+found.blueprint.name,'visit',{settlement:found.blueprint.id})
    else{
      add('沿支路寻找聚落','discover')
      add('调查废弃聚落','discover',{ruined:true})
    }
    return m
  }
  const current=s.settlements?.byId[city.id],place=owner(city,v.owner)
  if(d.stops&&!place&&(d.layoutV4||!v.at.y||onGallery(d,v.at))){
    for(const [floor,y] of d.stops.entries())if(v.at.y!==y)add('吊笼 · 第 '+(d.level+floor+1)+' 层','stop',{floor})
    if(isolatedGallery(city,d,v.at))return m
  }
  if(place){
    const room=cityInterior(place)
    if(roomFloor(room,v.at.y)===0)add('出门回到'+d.name,'exit')
    for(const link of room.stairs){
      if(!link.path.some(p=>p.y===v.at.y))continue
      for(const floor of [link.from,link.to])if(floor!==roomFloor(room,v.at.y))
        add(floor<0?'下到地下 '+(-floor)+' 层':floor?'上夹层':'回门厅','stairs',{floor})
    }
    for(const zone of room.zones)if(zone.front.y===v.at.y)add('走到'+zone.label+'前','walk',zone.front)
    if(current&&!current.solved&&!current.ruined&&'facilities' in place&&place.facilities.includes(current.crisis.solution))
      add('协助解决'+current.crisis.name,'relief')
  }else{
    for(const road of localRoads(city,d)){
      const next=block(city,road.to)
      add((road.rise>0?'上行 · ':road.rise<0?'下行 · ':'前往')+next.name,'go',{district:next.id})
    }
    for(const p of cityFronts(city,d).doors){
      if(p.door)add('进入'+p.name,'enter',{building:p.id})
      else add('走到'+p.name,'walk',p.at)
    }
    for(const g of city.gates)if(g.district===d.id&&g.to!=='line')
      add(g.to==='sea'?'驶向永夜海':'从'+d.name+'出城','cross',{gate:g.id})
    if(city.generated&&s.cities?.returnTo)add('返回野地','depart')
    if(d.civic&&!d.neck){
      add('增辟街口','expand',{}, {name:'街名',side:['north','east','south','west']})
      add('增设店铺','shop',{}, {name:'店名',template:settlementData.prototypes.map(p=>p.id)})
    }
  }
  for(const item of ruleChoices(city,v)){
    const rule=city.cityRules?.find(a=>a.id===item.op.rule)
    if(rule?.kind==='throat_chamber')m.push({...item,fields:{words:'见证的应诺'}})
    else m.push(item)
  }
  return m
}
