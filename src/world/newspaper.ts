
import societyData from '../../content/society.json' with { type: 'json' }
import { mergeContentPack, TICKS_PER_DAY as DAY, type WorldRegistry, type V2State, type Hook, type WorldOp,
  type ContentExtensionPack, type Press, type StatData, type DomainResolver, type ResolveResult } from './contracts.ts'
import { active, announce, chance, defaultOrgs, factionAction, field, guildHere, guildRank, monitor, projectFactions,
  requireFact, settleContracts, spend, tickFactions, transaction, whole, type Guild, type Ledger, type Turn } from './factions.ts'
import { cityClock, defaultLines, minuteOfDay, postalPath, tickTransport, timetable, transportLines, travelAction, voyageBook, type Route } from './travel.ts'
import { defaultDeities, defaultSecrets, deityView, devotionAction, recordDeed, tickFaith } from './devotion.ts'
import { crisisAction, defaultCrises, tickChronicle, type Storyline } from './chronicle.ts'
import { cityAccounts, companyAction, crisisLedger, projectCompany, settleHunters, type CrisisLedger } from './company.ts'
import { frontierTarget, projectSettlements, settlementAction, tickFrontier } from './settlements.ts'

type Gazette=Press & {building?:string,voice?:string}
export const defaultPresses:Gazette[]=societyData.presses
const {newspaper,frontier}=societyData
const {copy,applicants}=newspaper
const adTypes=new Map(newspaper.ads.map(ad=>[ad.kind,ad]))

// 仅替换资料中的字段，不再解析玩家刊文里的花括号或替换符。
function typeset(pattern:string,values:Record<string,string|number>) {
  return pattern.replace(/\{(\w+)\}/g,(slot,key:string)=>String(values[key]??slot))
}

type Dispatch={kind:string,text:string,city:string,tick:number}
type Issue={id:string,city:string,press:string,day:number,tick:number,stories:{title:string,body:string}[],
  outlook:StatData['world']['cities'][string],arrivals:Record<string,number>}
type Ad={id:string,city:string,kind:string,words:string,amount:number,property:string,at:number,printed:boolean,settled:boolean}
type Applicant={id:string,name:string,ad:string,kind:string,city:string,accepted:boolean,fee:number,skill:string}
function newPress() {
  return {tick:-1,inbox:[] as Dispatch[],issues:[] as Issue[],owned:[] as string[],ads:[] as Ad[],
    applicants:[] as Applicant[],serial:0,last:{} as Record<string,number>,delivery:{} as Record<string,number>}
}
type Newsroom=ReturnType<typeof newPress>
function newsroom(s:V2State) {
  if(!s.press?.issues) s.press={...newPress(),...s.press}
  return s.press as Newsroom
}
function report(t:Turn,events:Hook[]) {
  const b=newsroom(t.s)
  for(const e of events) {
    const city=field(e.meta?.city)||t.city
    // 私信、隐秘调查、祈愿不能当作公开报道。
    if(e.kind!=='rumor'&&!newspaper.reportKinds.includes(e.kind) || e.meta?.private===true) continue
    b.inbox.push({city,kind:e.kind,text:e.text,tick:t.tick})
  }
}
export function relayRumors(s:Ledger,r:WorldRegistry,hooks:Hook[],tick:number) {
  const news=hooks.filter(h=>h.kind==='rumor')
  if(news.length) report({s,r,op:{op:'news'},tick,seed:'',hooks:[],city:s.where.city??''},news)
}
function respond(t:Turn,ad:Ad,b:Newsroom) {
  const skill=adTypes.get(ad.kind)?.skill
  if(!skill) return // 招租的实际入住、腾退和租金由 estate.ts 统一入账
  const name=applicants[Math.floor(chance(t.seed,ad.id)*applicants.length)]!
  const id='npc.ad.'+(++b.serial)
  b.applicants.push({id,name,ad:ad.id,kind:ad.kind,city:ad.city,accepted:false,fee:ad.amount,skill})
  announce(t,'applicant',typeset(copy.reply,{name,words:ad.words}),ad.city,{ad:ad.id,id},true)
}
function dispatchIssue(t:Turn,p:Gazette,day:number,b:Newsroom,network:Route[]) {
  const a=cityAccounts(t,p.city)
  const notices=b.ads.filter(x=>x.city===p.city && !x.printed && x.at<=t.tick).slice(0,newspaper.maxAds)
  const reports=b.inbox.filter(e=>e.city===p.city && e.tick<=t.tick)
  const featured=reports.filter(x=>newspaper.featured.includes(x.kind))
  const restReports=reports.filter(x=>!featured.includes(x))
  const lines=network.filter(l=>l.stops.some(v=>v.place===p.city))
  const next=lines.find(l=>!a.closed.includes(l.kind)&&!a.closed.includes(l.id))
  const prices={kind:'market',text:typeset(copy.market,{price:Math.round(100*a.priceIndex),reserve:a.reserve})}
  const ads=notices.map(x=>{
    const rule=adTypes.get(x.kind)!
    return {kind:rule.section,text:typeset(rule.pattern,{words:x.words,amount:x.amount})}
  })
  const local=active(t.r.crises).filter(c=>c.city===p.city)
  const c=local[day%Math.max(local.length,1)],progress=c && crisisLedger(t.s).lines[c.id]
  const latest=c?.branches.find(x=>x.id===progress?.ended)?.outcome??c?.stages[progress?.stage??0]?.text
  // 招聘栏只刊登本地真实招工岗位（不混入送讣闻等非招聘委托）。
  const localJobs=active(t.r.jobs).filter(j=>j.city?.includes(p.city))
  const jobPool=localJobs.length?localJobs:active(t.r.jobs).filter(j=>!j.city?.length)
  const hireJob=jobPool.length?jobPool[day%jobPool.length]:undefined
  const hireWage=hireJob?Math.round((hireJob.wage[0]+hireJob.wage[1])/2):0
  const stack=[
    prices,
    ...ads,
    ...featured.slice().reverse(),
    ...restReports.slice().reverse(),
    ...(a.population>0?[{kind:'trade',text:typeset(copy.trade,{income:a.income,population:a.population})}]:[]),
    {kind:'traffic',text:next?typeset(copy.traffic,{line:next.name,depart:String(next.schedule[0]?.departLocal)}):copy.noTraffic},
    ...(a.missing.length>0?[{kind:'casualty',text:typeset(copy.casualty,{missing:a.missing.length})}]:[]),
    ...(latest?[{kind:'crisis',text:latest}]:[]),
    ...(hireJob?[{kind:'job',text:typeset(copy.job,{job:hireJob.name,wage:hireWage})}]:[])
  ]
  const seen=new Set<string>(),seenTpl=new Set<string>(),stories:Issue['stories']=[]
  for(const row of stack) {
    if(!row.text || seen.has(row.text)) continue
    const tpl=Array.isArray(p.templates)?p.templates.find(x=>x.triggers.includes(row.kind)):undefined
    const tplKey=tpl?.id??row.kind
    // 同一期报纸不重复同一栏目/模板，避免同版面连印两条相同栏头。
    if(seenTpl.has(tplKey)) continue
    seen.add(row.text)
    seenTpl.add(tplKey)
    const body=tpl?.pattern.replaceAll('{event}',()=>row.text)??row.text
    stories.push({title:body,body:stories.length===0?(p.voice??p.name)+body:body})
    if(stories.length>=newspaper.maxStories) break
  }
  for(const ad of notices) {ad.printed=true;respond(t,ad,b)}
  b.inbox=b.inbox.filter(x=>x.city!==p.city || !seen.has(x.text))
  const outlook={priceIndex:a.priceIndex,crises:local.map(crisis=>{
    const line=crisisLedger(t.s).lines[crisis.id]
    return {id:crisis.id,stage:line?.stage??0,lean:line?.ended??line?.lean??societyData.council.undecided}
  })}
  const issue:Issue={id:p.id+'.'+day,press:p.id,city:p.city,day,tick:t.tick,stories,outlook,arrivals:{[p.city]:t.tick}}
  for(const [city,blueprint] of t.r.cities) if(!blueprint.retired && p.city!==city) {
    const path=postalPath(t.s,t.r,p.city,city,t.tick,false,network)
    if(path) issue.arrivals[city]=path.tick
  }
  b.issues.push(issue)
}
function tickPress(t:Turn,network:Route[]) {
  const b=newsroom(t.s)
  for(const p of active(t.r.presses)) {
    const clock=cityClock(t.r,p.city,t.tick),dawn=minuteOfDay(t.r.cities.get(p.city)?.sky.dawn??frontier.dawn)
    if(clock.minute<dawn || (b.last[p.id]??-Infinity)>=clock.day) continue
    b.last[p.id]=clock.day
    dispatchIssue(t,p,clock.day,b,network)
  }
  b.tick=t.tick
  if(t.tick%DAY===0) {
    b.issues=b.issues.filter(x=>t.tick-x.tick<newspaper.archiveDays*DAY || b.owned.includes(x.id))
    b.inbox=b.inbox.filter(x=>t.tick-x.tick<newspaper.archiveDays*DAY)
  }
}
type Home={tenure:string,tenant?:unknown,ad?:{day:number,rent:number},guests:string[]}
export function pressAction(t:Turn) {
  const b=newsroom(t.s),{op,city,tick,s}=t
  const action=op.op==='advertise'?'ad':op.action
  if(action==='buy') {
    const issue=b.issues.findLast(i=>(!op.id||i.id===op.id||i.press===op.id) && (i.arrivals[city]??Infinity)<=tick)
    requireFact(issue,'本期尚未送抵。')
    if(!b.owned.includes(issue.id)) {spend(t,newspaper.price);b.owned.push(issue.id)}
    // 头条进「必须呈现」，其余各栏进「可选信息」，避免整份报纸挤占正文。
    const headline=issue.stories[0]?.body??copy.acquired
    announce(t,'read',headline,city,{issue:issue.id},true)
    const rest=issue.stories.slice(1).map(x=>x.body).join(' ')
    if(rest) announce(t,'read_more',rest,city,{issue:issue.id},false)
    return
  }
  if(action==='accept') {
    const person=b.applicants.find(x=>x.id===op.id && x.city===city && !x.accepted)
    requireFact(person,'报社没有这份未处理的回信。')
    const ad=b.ads.find(x=>x.id===person.ad && !x.settled)
    requireFact(ad,'该广告已经销案。')
    if(person.kind==='bounty') {
      const a=cityAccounts(t,city)
      const id=a.missing.find(x=>x===ad.property)
      if(id) {
        a.missing=a.missing.filter(x=>x!==id);a.casualties--;a.population++
        if(s.transport && Array.isArray(s.transport.lostResidents))
          s.transport.lostResidents=s.transport.lostResidents.filter(x=>x!==id)
      }
      else {s.pc.skills.investigation=(s.pc.skills.investigation??0)+1;shockOnLead(t)}
    }
    if(person.kind==='notice') s.pc.skills.literacy=(s.pc.skills.literacy??0)+1
    spend(t,person.fee);person.accepted=true;ad.settled=true
    announce(t,'response',person.name+' 签收 '+person.fee+' 厘。'+(person.kind==='hire'?'可参加前哨值守和常住交接。':'回信和证词已存档。'))
    return
  }
  requireFact(action==='ad' && active(t.r.presses).some(x=>x.city===city),'须在本地报社登报。')
  const kind=field(op.kind),words=field(op.words??op.text),property=field(op.property??op.target)
  const rule=adTypes.get(kind)
  requireFact(rule && words,'请写明招人、悬赏、启事或招租内容。')
  let amount=whole(op.amount??rule.amount,rule.minimum)
  if(kind==='rent') {
    const h=(s.housing?.homes as Record<string,Home>|undefined)?.[property],p=t.r.properties.get(property)
    requireFact(p && p.city===city && h?.tenure==='buy' && !h.ad && !h.tenant && !h.guests.length,'只能登本地空置自有房。')
    const ceiling=p.rent?Math.ceil(p.rent.li[1]*(p.rent.per==='night'?7:p.rent.per==='season'?7/30:1)):Math.ceil((p.price?.[0]??30000)/30)
    amount=Math.min(amount,ceiling)
    h.ad={day:Math.floor(tick/DAY),rent:amount}
  }
  spend(t,newspaper.adFee)
  const id='ad.'+(++b.serial)
  b.ads.push({id,city,kind,words,amount,property,at:tick,printed:false,settled:false})
  announce(t,'receipt',typeset(copy.receipt,{no:b.serial}))
}
function shockOnLead(t:Turn) {
  const pending=[...t.r.secrets.values()].flatMap(x=>x.clues).find(c=>c.cityId===t.city && !(t.s.faith?.clues as string[]|undefined)?.includes(c.id))
  if(pending) announce(t,'lead',typeset(copy.lead,{site:String(pending.buildingId)}),t.city,{clue:pending.id})
}
export const resolveNewspaper=transaction(pressAction)
export function projectNewspaper(s:V2State,r:WorldRegistry):Partial<StatData> {
  const b=s.press as Newsroom|undefined,where=(s as Ledger).where
  const city=where?.settlement??where?.city??(s as Ledger).time?.clockCity
  const world=projectCompany(s,r).world!
  for(const [id,v] of Object.entries(world.cities)) if(id!==city) {
    v.crises=[]
    v.priceIndex=r.cities.get(id)?.priceIndex??societyData.accounts.basePrice
  }
  if(!city || !b) return {world}
  const visible=b.issues.filter(x=>(x.arrivals[city]??Infinity)<=b.tick)
    .sort((x,y)=>y.tick-x.tick)
  const seen=new Set<string>()
  for(const x of visible) {
    if(seen.has(x.press)) continue
    seen.add(x.press)
    if(x.city!==city && x.outlook) world.cities[x.city]=structuredClone(x.outlook)
    if(world.cities[x.city] && x.stories.length) world.cities[x.city]!.headline=x.stories[0]!.title
    for(const story of x.stories) world.news.push({city:x.city,press:x.press,day:String(x.day+1),
      arrives:cityClock(r,city,x.arrivals[city]!).stamp,title:story.title,...(b.owned.includes(x.id)?{body:story.body}:{})})
  }
  return {world}
}


// 扩展条目随所属实体一起 merge，解析时只访问本存档的注册表。
export const defaultS2Pack={
  format:societyData.format,id:societyData.id,name:societyData.name,version:societyData.version,
  deities:defaultDeities,secrets:defaultSecrets,orgs:defaultOrgs,lines:defaultLines,presses:defaultPresses,crises:defaultCrises
} satisfies ContentExtensionPack
export function registerS2(registry:WorldRegistry) {return mergeContentPack(registry,defaultS2Pack)}
export const s2Ops=['pray','divine','convert','second_faith','investigate','respond','ticket','post','voyage','insure',
  'guild','sign','surgery','press','advertise','crisis','rescue','camp','outpost','handover','frontier','advance_s2']
function localHooks(t:Turn) {
  return t.hooks.filter(h=>h.must||h.meta?.city===t.city)
}
function runClock(t:Turn,end:number,incoming:Hook[]=[]) {
  const b=newsroom(t.s),network=transportLines(t.s,t.r)
  requireFact(Number.isSafeInteger(end)&&end>=0,'世界时间须使用绝对段。')
  // 逐段经过仪式、合约、停航、轮班与日出，长途旅行与连续等候采用同一顺序。
  for(let tick=b.tick+1;tick<=end;tick++) {
    t.tick=tick
    const cursor=t.hooks.length
    tickChronicle(t);tickFrontier(t);tickTransport(t,network);tickFaith(t);tickFactions(t)
    for(const city of active(t.r.cities)) {
      const clock=cityClock(t.r,city.id,tick),dawn=minuteOfDay(city.sky.dawn)
      if(clock.minute>=dawn && clock.minute<dawn+30) settleHunters(t,city.id,clock.day)
    }
    if(tick===end) report(t,incoming)
    report(t,t.hooks.slice(cursor))
    tickPress(t,network)
  }
  t.tick=Math.max(end,b.tick)
}
function external(t:Turn,events:Hook[]) {
  for(const event of events) {
    if(event.id.startsWith('h.s2.')) continue
    if(event.meta?.private) continue
    if(event.kind==='darkroom' && t.s.where.civic && t.s.where.observed) monitor(t,'cast')
    if(event.kind==='oil_waste') monitor(t,event.kind)
    if(['rescue','deed','victory'].includes(event.kind)) recordDeed(t,field(event.meta?.who)||'witness.'+t.city)
    if(event.kind==='plant' && t.s.where.wild?.stakeId && Array.isArray(t.s.orgs?.liveMap)) {
      t.s.orgs.liveMap.push(t.s.where.wild.stakeId)
    }
  }
}
export function advanceS2(state:V2State,r:WorldRegistry,tick:number,seed='solan',events:Hook[]=[]):V2State {
  const before=Number(state.press?.tick??-1)
  const result=transaction(t=>{
    runClock(t,tick,events)
    if(before>=tick) report(t,events.filter(h=>!h.id.startsWith('h.s2.')))
    external(t,events);settleContracts(t)
    t.s.press!.events=localHooks(t).slice(-32)
  })(state,r,{op:'advance_s2'},{rev:state.rev,tick,seed})
  events.push(...result.hooks.filter(h=>h.kind==='inquiry'&&h.meta?.crossed))
  return result.state
}
type RequestContext=NonNullable<Parameters<DomainResolver>[3]> & {confirmed?:boolean}
function dangerous(op:WorldOp) {
  return ['convert','second_faith','sign','surgery','voyage'].includes(op.op)
}
function perform(t:Turn) {
  const {op,s}=t
  if(['guild','sign','surgery','press','advertise','post','crisis','voyage','insure'].includes(op.op))
    requireFact(s.where.city||s.where.settlement,'这项业务须在聚落内办理。')
  switch(op.op) {
    case 'pray':case 'divine':case 'investigate':case 'respond':case 'convert':case 'second_faith':devotionAction(t);break
    case 'ticket':case 'voyage':case 'post':case 'insure':travelAction(t);break
    case 'guild':case 'sign':case 'surgery':factionAction(t);break
    case 'crisis':crisisAction(t);break
    case 'rescue':companyAction(t);break
    case 'press':case 'advertise':pressAction(t);break
    case 'frontier':case 'camp':case 'outpost':case 'handover':settlementAction(t);break
    case 'advance_s2':return
    default:requireFact(false,'未识别的城邦操作。')
  }
  settleContracts(t)
  if(t.hooks.some(h=>['deed','rescue'].includes(h.kind) && h.meta?.city===t.city)) recordDeed(t,'witness.'+t.city)
  if(s.pc.sanity.cur<=0) announce(t,'nightmare','理智已耗尽，只有本人能看到的梦魇开始逼近。')
}
export function resolveS2(state:V2State,r:WorldRegistry,op:WorldOp,ctx?:RequestContext):ResolveResult {
  const rev=ctx?.rev??state.rev
  if(dangerous(op) && !ctx?.confirmed) {
    const why=op.op==='sign' && op.kind==='throat'?'自愿立喉契，逾期将窒息致死。':
      op.op==='sign' && op.kind==='will'?'新遗嘱替换旧遗嘱，决定死后残魂归属。':
      op.op==='sign'?'签署免责与分账契约，确认医疗、灯油和遗产份额。':
      op.op==='voyage'?'参与远洋，船队覆没将一同丧生。':op.op==='surgery'?'手术改变身体，拆换浸染将留存。':'改变信仰可能触发诸神反噬，精神碎裂或丧命。'
    return {state,verdict:{op:op.op,rev,tier:2,ok:false,why},hooks:[],
      pending:{id:'cf.'+(rev+1),op:structuredClone(op),say:why,expires:rev+3,createdRev:rev}}
  }
  return transaction(t=>{
    runClock(t,t.tick)
    if(op.op!=='advance_s2') requireFact(t.s.pc.hp.cur>0,'旅人已经死亡。')
    if(op.op==='guild' && op.action==='finish' && op.onDuty===true) {
      const work=(t.s.orgs?.work as {id:string,due:number}[]|undefined)?.find(w=>w.id===op.id)
      if(work && work.due>t.tick) {
        runClock(t,work.due)
        if(!t.s.pc.hp.cur) {
          const visible=localHooks(t)
          t.hooks.splice(0,t.hooks.length,...visible)
          t.s.press!.events=visible.slice(-32)
          return
        }
      }
    }
    const cursor=t.hooks.length
    perform(t);report(t,t.hooks.slice(cursor))
    if(op.op==='surgery') runClock(t,t.tick+4)
    if(op.op==='guild') {
      const elapsed=serviceTicks.get(field(op.action))
      if(elapsed) runClock(t,t.tick+elapsed)
    }
    if(op.op==='ticket' && op.action!=='refund' || op.op==='voyage') {
      const list=t.s.transport![op.op==='ticket'?'tickets':'voyages'] as {id:string,due:number,status:string}[]
      const trip=list.findLast(x=>op.op==='ticket'?x.status==='aboard':x.id===t.s.transport!.passenger)
      if(trip) {
        runClock(t,trip.due)
        if(trip.status==='aboard' && trip.due>t.tick) runClock(t,trip.due)
      }
    }
    const hooks=localHooks(t)
    t.hooks.splice(0,t.hooks.length,...hooks)
    t.s.press!.events=hooks.slice(-32)
  },dangerous(op)?2:1)(state,r,op,ctx)
}
export function projectS2(state:V2State,r:WorldRegistry):Partial<StatData> {
  const s=state as Ledger,part=projectNewspaper(state,r),projection=projectFactions(state,r)
  const secrets=Array.isArray(s.faith?.secrets)?s.faith.secrets as string[]:[]
  part.world!.secrets=secrets.map(id=>r.secrets.get(id)?.revelation??id)
  const papers=(s.orgs?.contracts??[]) as {id:string,kind:string,summary:string,due:number,status:string}[]
  const contracts=papers.map(({id,kind,summary,due,status})=>({id,kind,summary:(summary??'墨迹已被啃空')+' · '+status,...(due?{due:String(due)}:{})}))
  const pack=structuredClone(s.pack)
  for(const item of pack.relics) if(!item.appraised) delete item.fake
  const hooks=structuredClone((state.press?.events??[]) as Hook[])
  const city=s.where.settlement??s.where.city
  if(city && s.present?.length) {
    const labels=deityView(s,r,city).map(x=>x.name)
    const teaching=s.faith?.teaching as Record<string,string[]>|undefined
    const privy=s.present.filter(person=>teaching?.[person.id]?.length).map(person=>person.id)
    if(labels.length) hooks.push({id:'h.s2.names.'+city,kind:'local_worship',must:false,
      text:'当地人分别称呼 '+labels.join('、')+'。居民各认各的神，未见卷宗者不知道彼此关联。',
      meta:{city,privy}})
  }
  return {...part,...projection,...projectSettlements(s,r),pack,
    assets:{homes:[],debts:[],contracts,bills:[],bets:[],courses:[]},
    hooks}
}


type Menu={label:string,op:WorldOp,detail?:string,fields?:Record<string,string|string[]|number[]>}
const services:Record<string,string>=societyData.serviceLabels
const serviceTicks=new Map(Object.entries(societyData.serviceTicks))
export function s2Menu(state:V2State,r:WorldRegistry):Menu[] {
  const s=state as Ledger
  if(!s.pc||!s.where||!s.pack) return []
  const city=s.where.settlement??s.where.city??s.time?.clockCity??'wild'
  const tick=Number(s.transport?.tick??0),press=s.press as Newsroom|undefined
  const options:Menu[]=[]
  const add=(label:string,op:WorldOp,detail?:string,fields?:Menu['fields'])=>{
    // 野地仍沿用附近的钟与地方称呼，不能在城门外代办公会、报馆或车站业务。
    if(!s.where.city&&!s.where.settlement&&['guild','sign','surgery','press','advertise','post','crisis','voyage','insure','ticket'].includes(op.op))return
    options.push({label,op,...(detail?{detail}:{}),...(fields?{fields}:{})})
  }
  // 账本里的地点写作「城/门牌」或建筑编号，菜单上写名称。外地的带上城名。
  const placeName=(at:string)=>{
    const [town,house]=at.includes('/')?at.split('/'):[at.split('.')[0],at.split('.').at(-1)]
    const place=r.cities.get(town!),door=place?.buildings.find(b=>b.id.endsWith('.'+house))?.name
    return [town===city?'':place?.name.split('（')[0],door].filter(Boolean).join('的')||at
  }
  const talk=deityView(s,r,city,'pc')
  for(const name of talk) {
    const g=active(r.deities).find(d=>d.id===name.id||d.aliases.some(a=>a.id===name.id))
    if(!g) continue
    const depth=s.pc.faith.depth[g.id]??0,deity=name.id
    add('祷告 · '+name.name,{op:'pray',deity},'理智 −'+g.costs.pray,{words:'请求'})
    if((s.faith?.answered as Record<string,string>|undefined)?.[g.id]==='交换')
      add('应允交换 · '+name.name,{op:'pray',deity,action:'exchange'},'支付一盏魂')
    if(depth<Math.max(3,...g.imprint.map(x=>x.depth))) add((depth?'加深':'入教')+' · '+name.name,
      {op:s.pc.faith.primary && !depth?'second_faith':'convert',deity,depth:depth+1},g.imprint[depth]?.text)
    if(depth) add('离誓 · '+name.name,{op:'convert',deity,depth:0},'持久浸染不会抹去')
    for(const a of g.arts) if(depth>=a.minDepth && !a.passive)
      add(name.name+' · '+a.name,{op:'divine',art:a.id,deity},a.effect+'，耗理智 '+(g.costs.art+a.sanity),{target:'目标编号',words:'传讯内容'})
  }
  add('向记得的尊名祈告',{op:'pray'},'可直接写尊名或地方称呼。',{deity:'尊名',words:'请求'})
  const mortals=s.faith?.witnesses as Record<string,{deeds:number,souls:number}>|undefined
  for(const [id,person] of Object.entries(mortals??{})) if(person.deeds>=societyData.faith.witness.deeds && person.souls>=societyData.faith.witness.souls)
    add('向旅人祈告 · '+(s.party?.find(x=>x.id===id)?.name??id),{op:'pray',to:id},'对方只能听清片段。',{words:'请求'})
  for(const call of (s.faith?.petitions??[]) as {id:string,voice:string,answer?:string}[]) if(!call.answer) {
    for(const [action,title] of Object.entries(societyData.faith.responses))
      add('受祷 · '+title,{op:'respond',id:call.id,action},call.voice)
  }
  const clues=(s.faith?.clues??[]) as string[]
  let folio=0
  for(const c of r.secrets.values()) {
    if((s.faith?.secrets as string[]|undefined)?.includes(c.id) && s.present?.some(x=>x.talkable))
      add('出示卷宗 · '+c.title,{op:'investigate',action:'confide',id:c.id},'对方会记住所见',{target:s.present.filter(x=>x.talkable).map(x=>x.id)})
    const x=c.clues.find(v=>!clues.includes(v.id))
    if(x && x.cityId===city && (!x.buildingId||x.buildingId===s.where.building)) add('核对残卷 · 第 '+(++folio)+' 份',{op:'investigate',id:x.id})
  }
  for(const row of timetable(s,r,tick)) if(!s.where.building || row.from.at===s.where.building) {
    const dest=r.cities.get(row.to.place)?.buildings.find(x=>x.id===row.to.at)
    add(row.name+' → '+(dest?.name??row.to.at),{op:'ticket',line:row.line,from:row.from.at,to:row.to.at},
      row.disruption??(row.leave+' → '+row.arrive+'，'+row.fare+' 厘'))
  }
  for(const v of voyageBook(s)) if(v.from===city && v.status==='open') {
    add('随船 · '+v.name,{op:'voyage',voyage:v.id},v.mission+'，风险 '+Math.round(v.risk*100)+'%')
    add('投保 · '+v.name,{op:'insure',voyage:v.id},'沉没赔付',{amount:'保费（厘）'})
  }
  const cities=active(r.cities).map(x=>x.id).filter(x=>x!==city)
  if(cities.length) add('挂号专递',{op:'post',receipt:true},'原件签收后寄回底单',{to:cities,recipient:'收件人',address:'街道、门牌和房间',words:'信文'})
  const works=(s.orgs?.work??[]) as {id:string,due:number,org:string,order:string}[]
  for(const g of active(r.orgs) as Guild[]) if(guildHere(g,s,r,city)) {
    const {rank,rep,discount}=guildRank(s,r,g)
    const badge=g.name+' · '+(g.ranks[rank]?.name??'敌对')+'（'+rep+'）'
    for(const order of g.orders??[]) {
      const w=works.find(x=>x.order===order.id)
      const story=g.stories?.find(x=>x.steps[Number((s.orgs?.chains as Record<string,number>|undefined)?.[x.id]??0)]===order.id)
      const tag=story?' · '+story.title:''
      if(w) {
        add('交差 · '+order.title,{op:'guild',action:'finish',org:g.id,id:w.id},'第 '+w.due+' 段 · '+placeName(order.place)+tag)
        if(tick<w.due&&!(s.commissions as {orders?:Record<string,unknown>})?.orders?.[w.id]) add('随队办差至交单 · '+order.title,{op:'guild',action:'finish',org:g.id,id:w.id,onDuty:true},
          '跟班 '+(w.due-tick)/2+' 小时，路费与医疗按公证书分摊。')
      }
      else add(badge+' · '+order.title,{op:'guild',action:'accept',org:g.id,order:order.id},
        order.pay+' 厘 · '+placeName(order.place)+tag)
    }
    for(const [action,fee] of Object.entries(g.services??{})) {
      const label=badge+' · '+(services[action]??action)
      const detail=[fee?Math.round(fee*(1-discount))+' 厘':'免费',g.cityStyles?.[city]??g.subfactions?.find(x=>x.id==='branch.'+action)?.summary].filter(Boolean).join('。')
      if(['will','share','throat'].includes(action)) {
        const fields:NonNullable<Menu['fields']>={beneficiary:'受益人'}
        if(action==='share') Object.assign(fields,{share:'分成百分比',medical:'医疗分摊',oil:'油费分摊',remains:'阵亡残魂归属'})
        if(action==='throat') Object.assign(fields,{amount:'偿付厘数',due:'到期段（现 '+tick+'）'})
        add(label,{op:'sign',kind:action,org:g.id},detail,fields)
      } else if(action==='chart') {
        for(const l of active(r.lines) as Route[]) for(const x of l.fleet??[])
          add(label+' · '+x.name,{op:'guild',action,org:g.id,target:x.id},detail)
      } else {
        const op=['limb','remove','spine'].includes(action)?'surgery':'guild'
        const choices:Record<string,string|string[]>={...societyData.serviceTargets,limb:[...societyData.serviceTargets.limb],
          repair_route:active(r.lines).filter(l=>l.stops.some(x=>x.place===city)).map(l=>l.id),
          buyback:Object.keys(g.purchases??{})}
        const target=choices[action]
        add(label,{op,org:g.id,action},detail,target?{target}:undefined)
      }
    }
  }
  const cases=s.crises as CrisisLedger|undefined
  for(const c of active(r.crises) as Storyline[]) if(c.city===city) {
    const progress=cases?.lines[c.id],stage=progress?.stage??0
    if(progress?.ended || progress?.seen.includes(c.stages[stage]?.id??'')) continue
    const near=!c.sites?.[stage] || c.sites[stage]===s.where.building
    for(const x of c.branches) add(c.title+' · '+x.when,{op:'crisis',id:c.id,branch:x.id},
      c.stages[stage]?.text+(near?'可在此作证。':'可捐三盏，或去'+placeName(c.sites![stage]!)+'作证。'))
  }
  for(const id of cases?.cities[city]?.missing??[]) add('搜救 · '+id,{op:'rescue',id})
  const visible=press?.issues.filter(i=>(i.arrivals[city]??Infinity)<=tick)??[]
  const seen=new Set<string>()
  for(const issue of visible.reverse()) if(!seen.has(issue.press)) {
    seen.add(issue.press)
    add('读报 · '+r.presses.get(issue.press)?.name,{op:'press',action:'buy',id:issue.id},'第 '+(issue.day+1)+' 日 · '+newspaper.priceLabel)
  }
  if(active(r.presses).some(p=>p.city===city)) {
    for(const {kind,label} of newspaper.ads)
      add('登报 · '+label,{op:'advertise',kind},newspaper.feeLabel,{words:'刊文',amount:'酬金或周租（厘）',target:'房产或失联编号'})
    for(const x of press?.applicants??[]) if(!x.accepted && x.city===city)
      add('查验回信 · '+x.name,{op:'press',action:'accept',id:x.id},x.fee+' 厘')
  }
  const id=frontierTarget(s)
  if(id) {
    const site=(s.frontier?.sites as Record<string,{stage:number}>|undefined)?.[id]
    const {camp,supply,outpost,handover,evacuate}=frontier
    if(!site && (s.where.wild || s.where.tags.includes('ruined'))) add(camp.label,{op:'camp'},camp.detail)
    else if(site) {
      add(supply.label,{op:'frontier',action:'supply'},supply.detail)
      if(site.stage===1) add(outpost.label,{op:'outpost'},outpost.detail)
      if(site.stage===2) add(handover.label,{op:'handover'},handover.detail)
      if(site.stage===3) add(evacuate.label,{op:'frontier',action:'evacuate'},evacuate.detail)
    }
  }
  return options
}


// 面板只下发当地公开事实、旅人自己的案卷及已经收到的消息。未读海图、未遇异象和结局表留在注册表。
export function s2View(state:V2State,r:WorldRegistry) {
  const s=state as Ledger
  if(!s.pc||!s.where||!s.pack) return {press:undefined}
  const city=s.where.settlement??s.where.city??s.time?.clockCity??'wild',tick=Number(s.transport?.tick??0)
  const book=s.crises as CrisisLedger|undefined
  const press=s.press as Newsroom|undefined
  const groups=(active(r.orgs) as Guild[]).filter(g=>guildHere(g,s,r,city)).map(g=>{
    const {rank,rep,discount}=guildRank(s,r,g)
    return {id:g.id,name:g.name,rep,rank:g.ranks[rank]?.name??'敌对',discount,
      style:g.cityStyles?.[city],seats:g.seats[city]??[],next:g.ranks[rank+1],rivals:g.rivals,branches:g.subfactions}
  })
  const crises=(active(r.crises) as Storyline[]).filter(c=>c.city===city).map(c=>{
    const line=book?.lines[c.id],i=line?.stage??0
    const end=c.branches.find(b=>b.id===line?.ended)
    return {id:c.id,title:c.title,stage:i,text:end?.outcome??c.stages[i]?.text,at:c.sites?.[i],
      next:end?null:line?.next,lean:line?.lean,ended:!!end}
  })
  const mail=((s.transport?.mail??[]) as {id:string,recipient:string,to:string,status:string,receipt:boolean,sent:number}[])
    .map(m=>({id:m.id,to:m.to,recipient:m.recipient,sent:m.sent,receipt:m.receipt,
      status:m.status==='returned'||m.status==='received'&&m.receipt?m.status:'sent',
      ...(m.recipient==='pc'&&m.id.startsWith('h.standing.')?{words:(m as {words?:string}).words}:{})}))
  const names=deityView(s,r,city,'pc')
  const view=projectS2(state,r)
  const clues=(s.faith?.clues??[]) as string[]
  const known=[...r.secrets.values()].flatMap(chain=>chain.clues.filter(x=>clues.includes(x.id)))
  const volumes=press?.issues.filter(x=>press.owned.includes(x.id)).map(x=>({id:x.id,day:x.day,stories:x.stories}))??[]
  return structuredClone({
    tick,city,clock:cityClock(r,city,tick).stamp,
    faith:{...s.pc.faith,names,known,passive:s.faith?.passive,until:s.faith?.until,costs:s.faith?.costs,
      petitions:s.faith?.petitions,signals:s.faith?.signals},
    transport:{timetable:timetable(s,r,tick),tickets:s.transport?.tickets,mail,archive:s.transport?.archive,
      voyages:voyageBook(s).filter(v=>v.from===city||v.premium>0)},
    orgs:{groups,career:s.orgs?.career,work:s.orgs?.work,implants:s.orgs?.implants,stain:s.orgs?.stain,
      apprentice:s.orgs?.apprentice,contracts:view.assets?.contracts,transfers:s.orgs?.transfers,warrants:s.orgs?.warrants},
    press:{news:view.world?.news,volumes,ads:press?.ads,applicants:press?.applicants},
    crises,account:book?.cities[city],sites:s.frontier?.sites,quests:view.quests
  })
}


// 统一验收时读取已合并的注册表，扩充包也包含在结果里。
export function projectS2Inventory(r:WorldRegistry) {
  const gods=active(r.deities),orgs=active(r.orgs) as Guild[],lines=active(r.lines) as Route[]
  const press=active(r.presses),cases=active(r.crises) as Storyline[],chains=[...r.secrets.values()]
  const buildings=new Set(active(r.cities).flatMap(c=>c.buildings.filter(x=>!x.retired).map(x=>x.id)))
  const used=[
    ...cases.flatMap(c=>c.sites??[]),...chains.flatMap(c=>c.clues.map(x=>x.buildingId)),
    ...orgs.flatMap(g=>Object.values(g.seats).flat()),...lines.flatMap(l=>l.stops.map(x=>x.at)),
    ...press.map(p=>(p as Gazette).building)
  ]
  return {
    deities:gods.map(g=>({id:g.id,levels:g.imprint.length,arts:g.arts.length,aliases:g.aliases.length,jealous:g.jealous})),
    arts:gods.flatMap(g=>g.arts).length,aliases:gods.flatMap(g=>g.aliases).length,
    chains:chains.map(c=>({id:c.id,kind:c.kind,sites:c.clues.length})),cities:[...new Set(chains.flatMap(c=>c.clues.map(x=>x.cityId)))],
    orgs:orgs.map(g=>({id:g.id,ranks:g.ranks.length,jobs:g.jobs.length,stories:g.chains.length,rivals:Object.keys(g.rivals).length,
      unresolved:g.stories?.flatMap(q=>q.steps.filter(x=>!g.jobs.includes(x)))??[]})),
    routes:lines.map(l=>({id:l.id,kind:l.kind,fare:l.fare,stops:l.stops.length,departures:l.schedule.length,logs:l.fleet?.length??0})),
    press:press.map(p=>({id:p.id,templates:Array.isArray(p.templates)?p.templates.length:p.templates})),
    crises:cases.map(c=>({id:c.id,stages:c.stages.length,endings:c.branches.filter(b=>b.effects.length).length})),
    unresolvedBuildings:[...new Set(used.filter(id=>id && !buildings.has(id)))]
  }
}
