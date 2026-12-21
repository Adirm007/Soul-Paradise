import { itemName, placeName } from './growth.ts'
import { mergeContentPack, TICKS_PER_DAY as DAY, type Hook, type V2State, type WorldOp, type WorldRegistry } from './contracts.ts'
import type { DepthCtx, DepthModule, DepthPreview, DepthSignal, LootSpec } from './depth-types.ts'
import { context, detail, draw, makeAnomalous, moveItem, pick, token, type Ledger } from './anomaly.ts'
import { zoneName, type DelveState } from './delve.ts'
import data from '../../content/depth/commissions.json' with {type:'json'}

const SEASON=30*DAY
type Family=typeof data.depth.commissionFamilies[number]
export interface Commission {
  id:string,city:string,org:string,title:string,family:string,d:number,due:number,pay:number,goal:number,progress:number,
  zone?:string,initial?:string[],counted?:string[],survey?:number,percent?:number,
  monster?:string,anomalies?:string[],foe?:string,tier?:number,member?:string,template?:string,ambush?:number,
  to?:string,recipient?:string,item?:string,deposit?:number,holder?:string,category?:string,q?:number,
  unit?:number,bonus?:number,tips?:number,elapsed?:number,danced?:boolean,venue?:string,audience?:number,
  cargo?:Record<string,{n:number,weight:number,value:number}>,crop?:string,
  acceptedAt?:number,settledAt?:number,failed?:string,success?:boolean
}
export interface Contracts {
  orders:Record<string,Commission>, visited:string[], seed:string, tick:number, bounties:Record<string,number>,
  offers:Record<string,Commission>, discounts:Record<string,number>, reputation:Record<string,number>
}
function empty():Contracts {
  return {orders:{},visited:[],seed:'soul',tick:0,bounties:{},offers:{},discounts:{},reputation:{}}
}
const read=(v:V2State):Contracts=>Object.assign(empty(),v.commissions as Partial<Contracts>)
function families(r:WorldRegistry) {
  return [...r.depth.commissionFamilies.values()] as Family[]
}
function goals(c:Commission) {
  return !c.failed&&(c.progress>=c.goal||c.family==='fam.survey'&&(c.survey??0)>=(c.percent??100))
}
const boardSites=(r:WorldRegistry,city:string)=>['jobboard','tavern',...[...r.orgs.values()].filter(o=>!o.retired&&o.seats[city]?.length).map(o=>o.id)]
function towns(v:Ledger,s:Contracts,city:string,r:WorldRegistry) {
  const known=[...s.visited,...(Array.isArray(v.visitedCities)?v.visitedCities:[])]
  return [...new Set<string>(known)].filter(id=>id!==city&&r.cities.has(id)&&!r.cities.get(id)!.retired)
}
function market(r:WorldRegistry,id:string) {
  const range=r.items.get(id)?.price
  return range?Math.round((range[0]+range[1])/2):0
}
type BoardContext={v:Ledger,r:WorldRegistry,city:string,org:string,tick:number,seed:string}
const dishes:Record<string,string>={soup:'汤品',roast:'烤肉',pastry:'糕点',cured:'腌制品',medicinal:'药膳',liquor:'酒'}
function residentLabel(v:Ledger,id:string){
  const name=v.present?.find(n=>n.id===id)?.name
  if(name)return name
  const number=/^npc\.r\..+\.(\d+)$/.exec(id)?.[1]
  return number?'居民簿第 '+Number(number)+' 号':'指定居民'
}
// 已接单的旧档会把收件人编号存入标题。
export function commissionTitle(v:Ledger,c:Commission){
  const recipient=v.present?.find(n=>n.id===c.recipient)
  if(recipient?.name&&c.title.includes('，收件人 '))return c.title.split('，收件人 ')[0]+'，收件人 '+recipient.name
  return c.title.replace(/npc\.r\.[\w.]+\.\d+/g,id=>residentLabel(v,id))
}
function draft({v,r,city,org,tick,seed}:BoardContext,f:Family,id:string,d:number):Commission {
  const delve=v.delve as DelveState|undefined
  const region=r.cities.get(city)?.regionId??'region.'+city, sites=Object.values(delve?.sites??{}).filter(x=>x.region===region)
  const effects=delve?.events?.[city]?.effects??{}
  const c:Commission={id,city,org,title:f.title,family:f.id,d,due:tick+DAY*f.days,pay:0,goal:1,progress:0}
  let multiplier=f.multiplier
  const others=towns(v,read(v),city,r)
  const site=sites.length?pick(sites,id,'location'):undefined
  const venue=r.cities.get(city)?.buildings.filter(b=>!b.retired&&b.facilities.some(x=>['theater','salon','inn','tavern'].includes(x)))
  switch(f.id) {
    case 'fam.cull':
    case 'fam.defuse':
      c.zone=site?site.id+'.1':region
      if(f.id==='fam.defuse') c.goal=8+d*2
      break
    case 'fam.bounty': {
      const m=pick([...r.monsters.values()].filter(x=>!x.retired&&!x.personalOnly),seed,id)
      if(!m) break
      const a=makeAnomalous(r,m,id,1+Math.floor(d/4))
      c.monster=m.id
      c.foe='mark.'+id
      c.anomalies=a.anomalies
      c.tier=m.tier
      c.title='讨伐'+a.name+'（约 '+m.tier+' 阶）'
      c.zone=region
      break
    }
    case 'fam.escort': {
      const t=pick([...r.depth.escortTemplates!.values()],id,'escort') as typeof data.depth.escortTemplates[number]
      c.to=pick(others,id,'destination')
      c.member='guest.'+id
      c.template=t.name
      c.ambush=(.15+.03*d)*t.ambush
      c.due=tick+Math.round(DAY*f.days*t.days)
      multiplier*=t.pay
      c.title='送'+t.name+'去'+r.cities.get(c.to)?.name
      break
    }
    case 'fam.deliver': {
      c.to=pick(others,id,'destination')
      const dest=r.cities.get(c.to)!
      // 城市居民簿用从 1 开始的四位编号。优先选街面当班者，便于当面交件。
      const count=Math.min(dest.population.named,Math.max(1,dest.districts.length*2))
      const index=1+Math.floor(draw(id,'recipient')*count)
      c.recipient='npc.r.'+c.to+'.'+String(index).padStart(4,'0')
      c.item='itm.seal'
      c.deposit=market(r,c.item)
      c.due+=DAY*(effects.deliveryDays??0)
      c.title='送铅封管至'+r.cities.get(c.to)?.name+'，收件人 '+residentLabel(v,c.recipient)
      break
    }
    case 'fam.retrieve':
      c.holder=pick(v.present??[],id,'holder')?.id
      c.item='itm.case'
      c.title+=' · '+residentLabel(v,c.holder??'')
      break
    case 'fam.supply':
    case 'fam.cook': {
      c.q=Math.floor(d/2)
      c.goal=1+Math.floor(d/3)
      multiplier+=c.q*(f.qualityBonus??0)
      if(f.id==='fam.cook') c.category=pick(['soup','roast','pastry'],id)
      else {
        c.item=pick(['crop.wheat','crop.beet','itm.ore.grey_iron'],id,'goods')
        c.unit=market(r,c.item)
      }
      break
    }
    case 'fam.harvest':
      c.zone='field.'+id
      c.crop='crop.wheat'
      c.goal=2+d
      break
    case 'fam.perform':
      c.venue=pick(venue??[],id,'venue')?.id??v.where?.building??city
      c.zone=c.venue
      c.audience=.8+draw(id,'audience')*.7+(effects.audience??0)
      c.goal=10*d
      break
    case 'fam.survey':
      c.goal=1+Math.floor(d/4)
      c.percent=40+5*d
      multiplier*=effects.surveyPay??1
      break
    case 'fam.salvage':
      c.goal=2+d
      multiplier*=effects.salvagePay??1
      break
  }
  const bonus=(v.standing as {bonus?:Record<string,number>}|undefined)?.bonus?.[city]
  c.pay=Math.round(250*(1+.6*d)*multiplier*(bonus===Math.floor(tick/SEASON)?1.05:1))
  return c
}
// 公告栏每三天交替换半数槽位。接下的条目始终读自己的快照。
export function boardFor(v:Ledger,r:WorldRegistry,city:string,org='jobboard',tick=context(v).tick,seed=read(v).seed) {
  const s=read(v),dest=towns(v,s,city,r)
  const eligible=families(r).filter(f=>{
    if(['fam.escort','fam.deliver'].includes(f.id)&&!dest.length) return false
    if(f.id==='fam.retrieve'&&!v.present?.length) return false
    if(f.id==='fam.bounty'&&(!r.monsters.size||!r.depth.anomalies.size)) return false
    if(f.id==='fam.salvage'&&!Object.values((v.delve as DelveState|undefined)?.sites??{}).some(d=>['bio.wreck','bio.ruin'].includes(d.biome))) return false
    return true
  })
  const list=Object.values(s.offers).filter(o=>o.org===org&&o.city===city&&o.due>=tick&&!s.orders[o.id])
  if(!eligible.length) return list
  const local=eligible.filter(f=>f.issuers.includes(org))
  const fame=Number((v.standing as {fame?:number}|undefined)?.fame??v.pc?.fame??0)
  const extra=Number((v.delve as DelveState|undefined)?.events?.[city]?.effects.cullOffers??0)
  const length=3+Math.floor(draw(seed,city,org,'size')*4)
  for(let i=0;i<length+(org==='jobboard'?extra:0);i++) {
    const cycle=Math.floor((Math.floor(tick/(3*DAY))+i%2)/2)
    let replacement=0,id:string
    do { id='cm.'+token(seed,city,org,cycle,i,replacement++) } while(s.orders[id])
    const f=i>=length?eligible.find(x=>x.id==='fam.cull')!:pick(i%2&&local.length?local:eligible,id,'family')
    if(!f) continue
    const d=Math.min(10,Math.max(1,Math.round((i===0?0:fame)/100)+Math.floor(draw(id,'difficulty')*5)-2))
    list.push(draft({v,r,city,org,tick,seed},f,id,d))
  }
  return list
}

export function performance(skill:number,instrument:number,presence:number,audience:number,dance=false,hired=false,ticks=3) {
  const mul=hired ? .3 : 1,base=(skill+instrument*3+presence/2)*audience*mul
  return {score:base*(dance?1.3:1),ticks:ticks*(dance?2/3:1),tips:base*(dance ? .5 : 1),xpMul:mul,items:!dance}
}
function once(c:Commission,id:string) {
  const counted=c.counted??=[]
  if(counted.includes(id)) return false
  counted.push(id)
  return true
}
function initial(c:Commission,ids:string[]) {
  if(c.initial||!ids.length) return
  c.initial=[...new Set(ids)]
  c.goal=c.initial.length
}
type Fact=DepthSignal & {deep?:boolean,q?:number,n?:number,category?:string,biome?:string,initialIds?:string[]}
/** 先吃完本段所有事实，再由调用者统一决定离场或到期，避免信号排列决定输赢。 */
export function evaluate(commission:Commission,signals:Fact[]):Commission {
  if(commission.settledAt!==undefined) return commission
  const c=structuredClone(commission)
  for(const f of signals) {
    const m=('meta' in f&&f.meta)||{}
    if(m.commission&&m.commission!==c.id) continue
    const inZone=!c.zone||('zone' in f?f.zone===c.zone:!m.zone||m.zone===c.zone)
    switch(c.family) {
      case 'fam.cull': {
        if(f.k==='zone'&&f.to===c.zone&&f.initialIds) initial(c,f.initialIds)
        if(inZone&&Array.isArray(m.initialIds)) initial(c,m.initialIds)
        if(f.k==='kill'&&inZone&&f.initial&&c.initial?.includes(f.foe)&&once(c,f.foe)) c.progress++
        break
      }
      case 'fam.bounty':
        if(f.k==='kill'&&(!c.foe||c.foe===f.foe)&&f.monster===c.monster&&c.anomalies?.every(x=>f.anomalies.includes(x))) c.progress=1
        break
      case 'fam.escort':
        if(c.member&&m.died===c.member||m.died==='pc'||m.escortAlive===false||m.pcAlive===false) c.failed='同行者或护送人死亡'
        if(f.k==='zone'&&f.to===c.to||m.arrived===c.to&&c.to) c.progress=1
        break
      case 'fam.deliver':
        if(m.lost===c.item&&c.item) c.failed='递送原件遗失'
        if(f.k==='deliver'&&f.item===c.item&&f.to===c.recipient&&f.city===c.to) c.progress=1
        break
      case 'fam.retrieve':
        if((f.k==='trade'||f.k==='job')&&(m.from??m.holder)===c.holder&&m.item===c.item&&m.acquired!==false) c.progress=1
        break
      case 'fam.supply':
      case 'fam.cook': {
        if(f.k!=='deliver'&&!(f.k==='job'&&m.deliver)) break
        const to=f.k==='deliver'?f.to:m.to,item=f.k==='deliver'?f.item:m.item
        if(to!==(c.recipient??c.org)&&to!==c.id) break
        if(f.k==='deliver'&&f.city!==c.city) break
        if(c.item&&item!==c.item||c.category&&(m.category??f.category)!==c.category||Number(m.q??f.q??0)<(c.q??0)) break
        c.progress+=Number(m.n??f.n??1)
        if(c.family==='fam.supply') c.bonus=Math.round(Math.max(0,c.progress-c.goal)*(c.unit??0)*1.2)
        break
      }
      case 'fam.harvest':
        if(f.k==='gather'&&(m.commission===c.id||m.plot===c.zone&&c.zone)) c.progress+=Number(m.weight??0)
        break
      case 'fam.perform':
        if(f.k==='perform'&&(m.venue??m.zone)===c.venue) {
          const dance=m.dance===true||m.mode==='dance'
          const act=performance(Number(m.performance??f.amount??0),Number(m.instrument??0),Number(m.presence??0),
            c.audience??Number(m.audience??1),dance,!!(m.hired||m.abnormal),Number(m.ticks??3))
          c.progress+=act.score
          c.tips=(c.tips??0)+act.tips
          c.elapsed=(c.elapsed??0)+act.ticks
          if(dance) c.danced=true
        }
        break
      case 'fam.defuse':
        if(f.k==='trap'&&inZone&&f.origin==='native'&&once(c,f.zone+'/'+f.trap))
          c.progress+=f.difficulty*(f.deep||f.trap.startsWith('trap.deep.')?10:1)
        break
      case 'fam.survey': {
        const key=String(m.stakeId??m.zone??'')
        if(f.k==='plant'&&m.success!==false&&!m.anchored&&(!key||once(c,key))) c.progress++
        if(f.k==='unplant'&&(!key||c.counted?.includes(key))) {
          c.counted=c.counted?.filter(x=>x!==key)??[]
          c.progress=Math.max(0,c.progress-1)
        }
        if(m.explored!=null) c.survey=Math.max(c.survey??0,Number(m.explored))
        break
      }
      case 'fam.salvage': {
        const item=String(m.item??'')
        if(f.k!=='gather'||!item.startsWith('itm.salvage')||!['bio.ruin','bio.wreck'].includes(String(m.biome??f.biome))) break
        const entry=(c.cargo??={})[item]??={n:0,weight:0,value:0}
        entry.n+=Number(m.n??f.amount??1)
        entry.weight+=Number(m.weight??0)
        entry.value+=Number(m.value??0)
        break
      }
    }
  }
  if(c.family==='fam.salvage'&&signals.some(f=>f.k==='zone'&&f.from.startsWith('dlv.')&&!f.to.startsWith('dlv.'))) {
    c.progress=Object.values(c.cargo??{}).reduce((n,x)=>n+x.weight,0)
    c.bonus=Object.values(c.cargo??{}).reduce((n,x)=>n+x.value,0)
  }
  return c
}

const bountyKey=(c:Commission,tick:number)=>Math.floor(tick/SEASON)+'.'+c.monster
const fragments=(c:Commission,n:number)=>Math.ceil(c.d/2)*.5**n
export type SettlementReason='leave'|'due'|'report'|'abandon'|'failure'
/** 稀缺奖励按季累计小数，实际只发完整铭片，余数留给同种下一单。 */
export function settleOnce(c:Commission,tick:number,reason:SettlementReason='report',previous=0,carry=0) {
  if(c.settledAt!==undefined) return
  const success=goals(c)&&reason!=='abandon'&&reason!=='failure'
  const commission={...c,settledAt:tick,success}
  const loot:LootSpec[]=[]
  const li=success?Math.round(c.pay*.7):0
  let coins=success?c.pay-li:0,hard=li,other=0,soul=0,remainder=carry
  const add=(id:string,n=1)=>loot.push({kind:'item',id,n})
  if(success) {
    hard+=(c.deposit??0)+(c.bonus??0)
    switch(c.family) {
      case 'fam.cull':soul=Math.round(c.pay*.2); break
      case 'fam.bounty': {
        const count=fragments(c,previous)+carry
        remainder=count-Math.floor(count)
        for(let i=0;i<Math.floor(count);i++) loot.push({kind:'fragment',power:Math.ceil(c.d/2)})
        break
      }
      case 'fam.escort':other=Math.round(c.pay*.2); break
      case 'fam.defuse':
        loot.push({kind:'fragment',power:1})
        if(c.progress>1.25*c.goal) loot.push({kind:'fragment',power:1})
        add('itm.salvage_book')
        break
      case 'fam.retrieve':add('itm.salvage_book');break
      case 'fam.harvest':add('itm.seed.wheat'); coins+=c.d; break
      case 'fam.perform':hard+=Math.round(c.tips??0);break
    }
  }
  const fame=success?10*c.d:-c.d,credit=success?1:c.family==='fam.deliver'?-5:-1
  return {commission,success,loot,hard,coins,soul,other,fame,credit,remainder,rep:success?7+c.d:0}
}

type Outcome={hooks:Hook[],loot:LootSpec[],emit:DepthSignal[]}
const result=():Outcome=>({hooks:[],loot:[],emit:[]})
function job(out:Outcome,meta:Record<string,unknown>) {
  out.emit.push({k:'job',actor:'pc',meta})
}
function payLi(v:Ledger,delta:number) {
  if(v.pack&&delta) v.pack.zhan+=delta
}
function payCoins(v:Ledger,r:WorldRegistry,city:string,n:number) {
  if(!n||!v.pack) return
  const id=r.cities.get(city)?.localCurrency?.id??'coin.'+city
  const coins=v.pack.coins??={}
  coins[id]=(coins[id]??0)+n
}
function copy(v:Ledger,s:Contracts):Ledger {
  return {...v,commissions:s,...(v.pack?{pack:structuredClone(v.pack)}:{})}
}
function post(v:Ledger,r:WorldRegistry,s:Contracts,c:Commission,tick:number,reason:SettlementReason,out:Outcome) {
  const key=bountyKey(c,tick),prior=s.bounties[key]??0
  const payment=settleOnce(c,tick,reason,prior,s.bounties[key+'.carry']??0)
  if(!payment) return
  const {commission,success,loot,hard,coins,soul,other,fame,credit,rep}=payment
  s.orders[c.id]=commission
  const meta:Record<string,unknown>={commission:c.id,city:c.city,success,tick}
  const standing:Record<string,unknown>={commission:c.id,city:c.city,org:c.org,fame,credit,success}
  if(c.member) standing.escortLeave=c.member
  job(out,standing)
  if(success) {
    payLi(v,hard)
    payCoins(v,r,c.city,coins)
    if(other&&c.to) payCoins(v,r,c.to,other)
    if(soul) meta.jugDelta=soul
    if(c.org.startsWith('org.')) meta.rep={org:c.org,delta:rep}
    else s.reputation[c.org]=(s.reputation[c.org]??0)+rep
    if(c.family==='fam.bounty') {
      s.bounties[key]=prior+1
      s.bounties[key+'.carry']=payment.remainder
    }
    if(c.family==='fam.deliver'||c.family==='fam.cook') {
      const group=c.family==='fam.deliver'?'post':'canteen'
      s.reputation[group]=(s.reputation[group]??0)+rep
    }
    if(c.family==='fam.supply') s.discounts[c.org]=.05
    if(c.family==='fam.survey') meta.liveMap=c.counted?.length?c.counted:[c.id]
    if(c.family==='fam.salvage') for(const [id,x] of Object.entries(c.cargo??{})) moveItem(v,id,-x.n)
    out.loot.push(...loot)
  }
  const change=(n:number)=>n>0?'+'+n:String(n)
  const text=commissionTitle(v,c)+'，'+(success?'履约':'未履约（'+(c.failed??(reason==='abandon'?'放弃':'未达标'))+'）')+
    '，进度 '+progress(c)+'，名望 '+change(fame)+'，信誉 '+change(credit)+
    (success?'，封盏 +'+hard+' 厘，'+placeName(r,c.city)+' 本地币 +'+coins+'，声望 +'+rep+
    (other?'，'+placeName(r,c.to)+' 本地币 +'+other:'')+(soul?'，魂 +'+soul+' 厘':'')+
    (loot.length?'，'+loot.map(x=>x.kind==='item'?(itemName(r,x.id))+' +'+x.n:'铭片 +1').join('，'):''):'')
  out.hooks.push({kind:'commission',id:'h.'+c.id+'.settled',text,must:true,meta})
}
function dispatch(out:Outcome) {
  const first=out.hooks[0]
  if(first) first.meta={...first.meta,emit:out.emit,loot:out.loot}
  return out.hooks
}
function progress(c:Commission) {
  return Number(c.progress.toFixed(2))+'/'+c.goal+(c.family==='fam.survey'?' 或 '+(c.survey??0)+'/'+c.percent+'%':'')
}
function find(v:Ledger,r:WorldRegistry,op:WorldOp,ctx:DepthCtx,s:Contracts) {
  const id=String(op.id)
  if(Object.hasOwn(s.orders,id)) return s.orders[id]
  if(Object.hasOwn(s.offers,id)) return s.offers[id]
  const city=ctx.city??''
  const sources=op.org?[String(op.org)]:boardSites(r,city)
  for(const org of sources) {
    const c=boardFor(v,r,city,org,ctx.tick,ctx.seed).find(x=>x.id===id)
    if(c) return c
  }
}
function quote(v:Ledger,r:WorldRegistry,op:WorldOp,ctx:DepthCtx,known?:Commission):DepthPreview {
  const s=read(v),c=known??find(v,r,op,ctx,s)
  const p:DepthPreview={ok:true,needs:[],cost:{},gain:[],tier:1}
  function need(gate:'G1'|'G5'|'G8',what:string,have:number|string,want:number|string) {
    p.ok=false
    p.needs.push({gate,what,have,want})
    return p
  }
  if(!c) return need('G5','找不到这张委托，请从招工板选取 1 张在册委托',0,1) // gate:G5
  if(c.settledAt!==undefined) return need('G8','已于第 '+c.settledAt+' 段结算，招工板可接新单',1,0) // gate:G8
  const f=r.depth.commissionFamilies.get(c.family) as Family|undefined
  const pay=Math.round(.7*c.pay)
  p.gain.push(commissionTitle(v,c)+'，难度 '+c.d+'，建议战力 '+(12+6*c.d)+'，'+(c.d>=7?'高风险':'有风险')+'，剩 '+(c.due-ctx.tick)+' 段',
    (f?.rule??'委托目标')+'，'+progress(c)+(c.zone?'，地点 '+zoneName(v,r,c.zone):'')+(c.item?'，'+(itemName(r,c.item)):'')+
    (c.category?'，'+(dishes[c.category]??'指定料理'):'')+(c.q!=null?'，品质 ≥ '+c.q:''),
    '封盏 '+pay+' 厘，本地币 '+(c.pay-pay)+'，'+f?.reward+'，声望 +'+(7+c.d)+'，名望 +'+10*c.d+'，信誉 +'+(c.org.startsWith('org.')&&ctx.city===c.city?2:1),
    '失败名望 -'+c.d+'，信誉 -'+(c.family==='fam.deliver'?5:1))
  if(c.ambush) p.gain.push('每段旅程伏击率 '+Number((100*c.ambush).toFixed(2))+'%')
  if(c.family==='fam.perform') p.gain.push('观众系数 '+c.audience?.toFixed(2)+'，改舞耗时 2/3、得分 ×1.3、打赏减半，无物品报酬。雇托得分、熟练与打赏均 ×0.3')
  if(c.family==='fam.bounty') {
    const n=s.bounties[bountyKey(c,ctx.tick)]??0
    p.gain.push('本季第 '+(n+1)+' 次讨伐该物种，'+(n?'铭片报酬减半，封盏不变，':'')+'本次 '+fragments(c,n)+' 片，零头留至本季下单')
  }
  const accepted=c.acceptedAt!=null
  if(op.action==='inspect') return p
  if(op.action==='accept') {
    if(accepted) return need('G8','已接下 1 份此单，请在委托簿查看进度',1,0) // gate:G8
    if(c.due<ctx.tick) return need('G8','已过期 '+(ctx.tick-c.due)+' 段，请在招工板选新单',ctx.tick,c.due) // gate:G8
    if(c.deposit) {
      const have=v.pack?.zhan??0
      p.cost.li=c.deposit
      p.gain.push('先扣押金 '+c.deposit+' 厘，成功返还，失败不退')
      if(have<c.deposit) return need('G1','押金需 '+c.deposit+' 厘，还差 '+(c.deposit-have)+' 厘，可在招工板赚取',have,c.deposit) // gate:G1
    }
  } else if(!accepted||!['report','abandon'].includes(String(op.action))) return need('G5','请从招工板接下 1 份委托，再选交差或放弃',0,1) // gate:G5
  if(accepted) {
    const handover=op.action==='report'?reportItems(v,r,c,ctx):[]
    const amount=handover.reduce((n,row)=>n+row.n,0)
    if(amount) {
      p.cost.items={}
      for(const x of handover) p.cost.items[x.id]=(p.cost.items[x.id]??0)+x.n
      p.gain.push('本次交付 '+handover.map(x=>(itemName(r,x.id))+' ×'+x.n).join('、'))
    }
    p.next=op.action==='abandon'||!goals({...c,progress:c.progress+amount})?'现在结算将按失败处理':'现在交差即可领取报酬'
  }
  return p
}
// 已由领域信号交过的部分不再扣包。主动交差时只取足欠数，低品质批次和额外存货保留。
function reportItems(v:Ledger,r:WorldRegistry,c:Commission,ctx:DepthCtx) {
  const rows:{index:number,id:string,n:number}[]=[]
  if(!v.pack||c.failed||ctx.tick>c.due||goals(c)) return rows
  const delivery=c.family==='fam.deliver'
  if(delivery) {
    const here=v.present?.some(x=>x.id===c.recipient)
    if(ctx.city!==c.to||!here) return rows
  } else if(!['fam.supply','fam.cook'].includes(c.family)||ctx.city!==c.city) return rows
  let need=c.goal-c.progress
  for(const [index,x] of v.pack.items.entries()) {
    if(c.item&&x.id!==c.item||c.category&&r.depth.recipes.get(x.id)?.category!==c.category) continue
    if(((x as {q?:number}).q??0)<(c.q??0)) continue
    const n=Math.min(need,x.n)
    rows.push({index,id:x.id,n})
    need-=n
    if(!need) return rows
  }
  return []
}
const resolve:DepthModule['resolve']=(v,r,op,contextArg)=>{
  const ctx=context(v,contextArg),s=structuredClone(read(v)),c=find(v,r,op,ctx,s),p=quote(v,r,op,ctx,c)
  const verdict={op:op.op,ok:p.ok,rev:ctx.rev,why:detail(p),tier:p.tier}
  if(!p.ok||!c) return {state:v,hooks:[],verdict}
  const state=copy(v,s),out=result()
  s.seed=ctx.seed
  if(op.action==='accept') {
    c.acceptedAt=ctx.tick
    s.orders[c.id]=c
    delete s.offers[c.id]
    if(c.family==='fam.deliver'&&c.item) {
      payLi(state,-(c.deposit??0))
      moveItem(state,c.item,1)
    }
    if(c.family==='fam.harvest') job(out,{leasePlot:{id:c.id,city:c.city,due:c.due,crop:c.crop,weight:c.goal}})
    if(c.family==='fam.escort') job(out,{escortJoin:{id:c.id,member:c.member,name:c.template}})
  }
  if(op.action==='report'&&state.pack) {
    for(const row of reportItems(state,r,c,ctx)) {
      state.pack.items[row.index]!.n-=row.n
      c.progress+=row.n
    }
    state.pack.items=state.pack.items.filter(x=>x.n>0)
  }
  if(op.action==='report'||op.action==='abandon') post(state,r,s,c,Math.min(ctx.tick,c.due),op.action,out)
  else out.hooks.push({kind:'commission',id:'h.'+c.id+'.'+op.action,text:(op.action==='accept'?'接下':'查看')+detail(p),must:false,
    meta:{commission:c.id,tick:ctx.tick,city:c.city,...(c.foe?{bounty:{foe:c.foe,monster:c.monster,anomalies:c.anomalies,zone:c.zone}}:{})}})
  return {state,hooks:dispatch(out),verdict}
}

function prepare(v:Ledger,r:WorldRegistry,signals:DepthSignal[]):Fact[] {
  const a=(v.delve as DelveState|undefined)?.active
  return signals.map(f=>{
    if(f.k==='gather'&&String(f.meta?.item).startsWith('itm.salvage')) {
      const value=market(r,String(f.meta?.item))*Number(f.meta?.n??f.amount??1)
      return {...f,meta:{value,biome:a?.plan.biome,...f.meta}}
    }
    if(f.k==='perform') {
      const actor=(v.growth as {actors?:Record<string,{attrs?:Record<string,number>}>}|undefined)?.actors?.[f.actor]
      return {...f,meta:{venue:v.where?.building,performance:v.pc?.skills.performance,presence:actor?.attrs?.presence??v.pc?.attrs?.presence,...f.meta}}
    }
    if(f.k==='zone') {
      const ids=a&&f.to===a.id+'.'+a.floor?a.plan.foes.map(x=>x.id):
        (v.combat?.foes as {id:string,initial?:boolean}[]|undefined)?.filter(x=>x.initial===true).map(x=>x.id)??[]
      return {initialIds:ids,...f}
    }
    return f
  })
}
const observe:DepthModule['observe']=(v,r,signals,ctx)=>{
  const out=result()
  if(!signals.length) return {state:v,...out}
  const s=structuredClone(read(v)),state=copy(v,s)
  const facts=prepare(v,r,signals)
  for(const city of [ctx.city,...signals.flatMap(x=>x.k==='zone'?[x.from,x.to]:[])])
    if(city&&r.cities.has(city)&&!s.visited.includes(city)) s.visited.push(city)
  for(const prior of Object.values(s.orders)) {
    if(prior.settledAt!=null) continue
    const c=evaluate(prior,ctx.tick>prior.due?[]:facts)
    const leaving=facts.some(f=>f.k==='zone'&&f.from===c.zone&&f.from!==f.to)
    if(c.family==='fam.escort') {
      const members=(v.retinue as {members?:Record<string,{hp?:number|{cur:number},alive?:boolean}>}|undefined)?.members
      const m=members?.[c.member??'']
      const hp=(v.combat?.allyHp as Record<string,number>|undefined)?.[c.member??'']??(typeof m?.hp==='object'?m.hp.cur:m?.hp)
      if(m?.alive===false||hp===0||state.pc?.hp.cur===0) c.failed='同行者或护送人死亡'
      if(ctx.city===c.to&&ctx.tick<=c.due) c.progress=1
      for(const f of facts) if(f.k==='job'&&f.meta?.journeyLeg&&c.progress===0&&!c.failed) {
        const ambush=draw(ctx.seed,c.id,ctx.tick,String(f.meta.journeyLeg))<c.ambush!
        out.hooks.push({id:'h.escort.'+c.id+'.'+ctx.tick,kind:'escort',must:ambush,text:c.template+(ambush?'遭到伏击':'平安通过'),
          meta:{ambush,member:c.member,commission:c.id,tick:ctx.tick}})
      }
    }
    if(c.family==='fam.deliver'&&!c.progress&&state.pack&&!state.pack.items.some(x=>x.id===c.item&&x.n>0)) c.failed='递送原件遗失'
    if(c.family==='fam.salvage'&&c.progress&&state.pack) {
      for(const [id,x] of Object.entries(c.cargo??{})) {
        const have=state.pack.items.filter(i=>i.id===id).reduce((n,i)=>n+i.n,0)
        if(have<x.n) {
          const ratio=have/x.n
          x.n=have
          x.weight*=ratio
          x.value=Math.round(x.value*ratio)
        }
      }
      c.progress=Object.values(c.cargo??{}).reduce((n,x)=>n+x.weight,0)
      c.bonus=Object.values(c.cargo??{}).reduce((n,x)=>n+x.value,0)
    }
    s.orders[c.id]=c
    if(c.failed||leaving||ctx.tick>=c.due) post(state,r,s,c,Math.min(ctx.tick,c.due),c.failed?'failure':leaving?'leave':'due',out)
    else if(c.progress!==prior.progress||c.survey!==prior.survey||c.goal!==prior.goal)
      out.hooks.push({id:'h.'+c.id+'.'+ctx.rev,kind:'commission',text:commissionTitle(v,c)+'，'+progress(prior)+' → '+progress(c)+(goals(c)?'，已可交差':''),must:false})
  }
  return {state,...out}
}
const advance:DepthModule['advance']=(v,r,tick,seed,hooks)=>{
  const s=structuredClone(read(v)),state=copy(v,s),out=result()
  s.seed=seed
  s.tick=tick
  const city=state.where?.settlement??state.where?.city
  if(city&&!s.visited.includes(city)) s.visited.push(city)
  for(const c of Object.values(s.orders).sort((a,b)=>a.due-b.due))
    if(c.settledAt==null&&tick>=c.due) post(state,r,s,c,c.due,'due',out)
  hooks.push(...dispatch(out))
  return state
}
export const commissionsModule:DepthModule<Contracts>={
  key:'commissions',ops:['commission'],read,empty,resolve,preview:quote,observe,advance,
  register:r=>mergeContentPack(r,{depth:data.depth}),
  mods(v) {
    const org=(v as Ledger).where?.tags?.find(x=>x.startsWith('org.'))
    return {supplyDiscount:org?read(v).discounts[org]??0:0}
  },
  project(v,r) {
    const s=read(v)
    return {depth:{active:Object.values(s.orders).filter(c=>c.settledAt==null).map(c=>({
      id:c.id,family:r.depth.commissionFamilies.get(c.family)?.name??c.family,title:commissionTitle(v,c),progress:progress(c),due:c.due}))}}
  },
  menu(v,r) {
    const s=read(v),ctx={...context(v),seed:s.seed},city=ctx.city??''
    function entry(c:Commission,action:string,label:string) {
      const op={op:'commission',id:c.id,action,org:c.org}
      return {label:label+commissionTitle(v,c),op,detail:detail(quote(v,r,op,ctx,c))}
    }
    const rows=Object.values(s.orders).filter(c=>c.settledAt==null).flatMap(c=>[entry(c,'report','交差 · '),entry(c,'abandon','放弃 · ')])
    const where=(v as Ledger).where
    const building=r.cities.get(city)?.buildings.find(x=>x.id===where?.building)
    const available=[...(building?.facilities??[]),...(where?.tags??[])]
    for(const org of boardSites(r,city)) {
      if(!available.includes(org)&&!r.orgs.get(org)?.seats[city]?.includes(building?.id??'')) continue
      for(const c of boardFor(v,r,city,org,ctx.tick,ctx.seed)) rows.push(entry(c,'accept','接单 · '))
    }
    return rows
  }
}
