
import societyData from '../../content/society.json' with { type: 'json' }
import type { WorldRegistry, WorldOp, V2State, Hook, StatData, DomainResolver, Org, Tier } from './contracts.ts'
import { TICKS_PER_DAY as DAY } from './contracts.ts'

// 领域事务共用同一份副本。失败时退回入参，成功时由总线写版本和存档。
export type Ledger = V2State & Pick<StatData,'pc'|'pack'|'where'> & Partial<Pick<StatData,'party'|'time'|'present'>>
export interface Turn {
  s: Ledger
  r: WorldRegistry
  op: WorldOp
  tick: number
  seed: string
  city: string
  hooks: Hook[]
}
export type Action = (t: Turn) => void
class Refusal extends Error {}
export function requireFact(value:unknown, why:string): asserts value {
  if (!value) throw new Refusal(why)
}
export function field(value:unknown) { return typeof value==='string' ? value.trim() : '' }
export function whole(value:unknown, min=1) {
  requireFact(typeof value==='number' && Number.isSafeInteger(value) && value>=min,'请按整数量填写。')
  return value
}
export function chance(...parts:(number|string)[]) {
  let h=2166136261
  for (const c of parts.join('|')) h=Math.imul(h^c.charCodeAt(0),16777619)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)/4294967296
}
export function announce(t:Turn,kind:string,text:string,city=t.city,meta:Record<string,unknown>={},must=true) {
  t.hooks.push({id:'h.s2.'+t.s.rev+'.'+t.tick+'.'+t.hooks.length,kind,text,must,
    meta:{...meta,city,tick:t.tick}})
}
export function spend(t:Turn,li:number) {
  requireFact(Number.isSafeInteger(li) && li>=0 && t.s.pack.zhan>=li,'封盏不足，需 '+li+' 厘。')
  t.s.pack.zhan-=li
}
export function stock(s:Ledger,id:string,n:number) {
  let row=s.pack.items.find(i=>i.id===id)
  requireFact((row?.n??0)+n>=0,'随身缺少 '+id+'。')
  if(!row) s.pack.items.push(row={id,n:0})
  row.n+=n
  if(!row.n) s.pack.items=s.pack.items.filter(i=>i!==row)
}
export function shock(s:Ledger,cost:number) {
  const m=s.pc.sanity
  m.cur=Math.max(0,Math.min(m.cap,m.cur-cost))
  m.band=m.cur<=0?'nightmare':m.cur<=15?'breaking':m.cur<=35?'danger':m.cur<=60?'shaken':'steady'
}
export function transaction(run:Action,tier:Tier=1):DomainResolver {
  return (state,r,op,ctx)=>{
    const s=structuredClone(state) as Ledger
    const rev=ctx?.rev??s.rev,tick=ctx?.tick??Number(s.transport?.tick??0),hooks:Hook[]=[]
    const city=s.where?.settlement||s.where?.city||s.time?.clockCity||r.cities.keys().next().value||'wild'
    try {
      requireFact(s.pc && s.pack && s.where,'需要人物、行囊和现场账本。')
      run({s,r,op,tick,seed:ctx?.seed??'soul',city,hooks})
      return {state:s,verdict:{op:op.op,rev,tier,ok:true},hooks}
    } catch(e) {
      if(!(e instanceof Refusal)) throw e
      return {state,verdict:{op:op.op,rev,tier,ok:false,why:e.message},hooks:[]}
    }
  }
}
export function active<T extends {retired?:boolean}>(all:Map<string,T>) {
  return [...all.values()].filter(v=>!v.retired)
}
export function activeEffect(s:V2State,id:string,tick:number) {
  return Number((s.faith?.until as Record<string,number>|undefined)?.[id])>tick
}
export function learn(s:Ledger,skill:string,n=1) {
  s.pc.skills[skill]=(s.pc.skills[skill]??0)+n
}
export function license(s:Ledger,id:string) {
  if(!s.pc.licenses.includes(id)) s.pc.licenses.push(id)
}


type Order={id:string,title:string,kind:string,place:string,rank:number,pay:number,job:string}
type Campaign={id:string,title:string,steps:string[],grant:string,consequence:string}
type Diocese={charity?:number,oilOffense?:number,petition?:number,dockRival?:string}
export type Guild=Org & {orders?:Order[],stories?:Campaign[],services?:Record<string,number>,facilities?:string[],watch?:boolean,
  dioceses?:Record<string,Diocese>,purchases?:Record<string,number>}
const occupations:Record<string,string>=societyData.occupations
export const defaultOrgs:Guild[]=societyData.orgs

type Contract={id:string,kind:string,beneficiary:string,amount:number,due:number,share:number,oil:number,medical:number,
  remains:string,summary:string,status:'live'|'paid'|'broken'|'superseded'}
type Work={id:string,org:string,order:string,city:string,start:number,due:number,contract?:string}
function newSocieties() {
  return {tick:0,serial:0,contracts:[] as Contract[],transfers:{} as Record<string,number>,work:[] as Work[],
    career:{} as Record<string,number>,chains:{} as Record<string,number>,warrants:0,questioned:false,
    training:{} as Record<string,number>,apprentice:null as number|null,implants:[] as string[],stain:0,
    liveMap:[] as string[],contacts:[] as string[],counters:{} as Record<string,number>,meals:0}
}
type Societies=ReturnType<typeof newSocieties>
function guildBook(s:V2State) {
  if(!s.orgs?.contracts) s.orgs={...newSocieties(),...s.orgs}
  return s.orgs as Societies
}
export function guildRank(s:Ledger,r:WorldRegistry,g:Guild) {
  const race=r.races.get(s.pc.race)
  const rep=(s.pc.rep[g.id]??0)+(race?.social.orgAttitude[g.id]??0)
  const rank=g.ranks.findLastIndex(k=>k.rep<=rep)
  return {rep,rank,discount:g.ranks[rank]?.priceDiscount??0,danger:Math.max(0,-rep)/100}
}
function gain(t:Turn,g:Guild,amount:number) {
  const pc=t.s.pc,race=t.r.races.get(pc.race)
  const n=Math.round(amount*Number(race?.mods.repGainMul??1))
  pc.rep[g.id]=(pc.rep[g.id]??0)+n
  for(const [id,weight] of Object.entries(g.rivals)) if(weight) pc.rep[id]=(pc.rep[id]??0)+Math.round(weight*n)
}
export function guildHere(g:Guild,s:Ledger,r:WorldRegistry,city:string) {
  const b=r.cities.get(city)?.buildings.find(b=>b.id===s.where.building)
  return !!g.seats[city]?.length || !!b?.facilities.some(id=>g.facilities?.includes(id))
}
function transfer(b:Societies,id:string,amount:number) {
  requireFact(id && !Object.hasOwn(Object.prototype,id),'请指定受益人。')
  b.transfers[id]=(b.transfers[id]??0)+amount
}
export function settleContracts(t:Turn) {
  const b=guildBook(t.s)
  for(const c of b.contracts) if(c.status==='live' && c.kind==='throat' && t.tick>=c.due) {
    c.status='broken';t.s.pc.hp.cur=0
    announce(t,'death','喉契到期未清，咽喉被锁死。'+(c.summary??'契纸上只剩虫蚀的白斑。'))
  }
  if(t.s.pc.hp.cur<=0) for(const c of b.contracts.toSorted((x,y)=>Number(y.kind==='will')-Number(x.kind==='will'))) {
    if(c.status!=='live'||!['will','share'].includes(c.kind)) continue
    const key=c.kind==='will'?c.beneficiary:c.remains
    const sum=Math.min(t.s.pack.zhan,c.amount||t.s.pack.zhan)
    transfer(b,key,sum);t.s.pack.zhan-=sum;c.status='paid'
    announce(t,'inheritance',key+' 凭公证书继承 '+sum+' 厘残魂。')
  }
}
function signContract(t:Turn,b:Societies,kind:string) {
  const {op,tick}=t
  const beneficiary=field(op.beneficiary),remains=field(op.remains)||beneficiary
  requireFact(beneficiary && !Object.hasOwn(Object.prototype,beneficiary) && !Object.hasOwn(Object.prototype,remains),'需要实名受益人。')
  const amount=whole(op.amount??0,kind==='throat'?1:0)
  const due=kind==='throat'?whole(op.due,tick+1):0
  const share=whole(op.share??30,0),oil=whole(op.oil??0,0),medical=whole(op.medical??0,0)
  requireFact(share<=100,'分成不能超过全部报酬。')
  const summary=kind==='share'?'远征免责，分账 '+share+'%，油费 '+oil+' 厘，医疗 '+medical+' 厘，阵亡残魂归 '+remains:
    kind==='will'?'遗嘱，残魂归 '+beneficiary+'，上限 '+(amount||'全部'):'自愿立喉契，须在第 '+due+' 段前向 '+beneficiary+' 交付 '+amount+' 厘。违约即死。'
  const c:Contract={id:'ct.s2.'+(++b.serial),kind,beneficiary,amount,due,share,oil,medical,remains,summary,status:'live'}
  if(kind==='will') for(const older of b.contracts) if(older.kind===kind && older.status==='live') older.status='superseded'
  b.contracts.push(c);announce(t,'contract',summary,t.city,{id:c.id})
}
import { commissionsModule, type Commission } from './commissions.ts'
import { delveModule } from './delve.ts'
export function completeGuildOrder(s:Ledger,r:WorldRegistry,w:{order:string;org:string}) {
  const g=r.orgs.get(w.org) as Guild|undefined, b=guildBook(s)
  const order=g?.orders?.find(o=>o.id===w.order)
  if (!g||!order) return
  b.career[order.job]=(b.career[order.job]??0)+1
  for (const q of g.stories??[]) if(g.chains.includes(q.id)) {
    const n=b.chains[q.id]??0
    if(q.steps[n]!==order.id)continue
    b.chains[q.id]=n+1
    if(n+1===q.steps.length) {license(s,q.grant);if(g.watch)b.warrants=0}
  }
}
function guildCommission(t:Turn,c:Commission,action:string) {
  const result=commissionsModule.resolve(t.s,t.r,{op:'commission',action,id:c.id,org:c.org},
    {tick:t.tick,seed:t.seed,rev:t.s.rev})
  requireFact(result.verdict.ok,result.verdict.why??'请在委托簿核对 1 张有效底单。') // gate:G5
  Object.assign(t.s,result.state)
  t.hooks.push(...result.hooks)
}
function beginWork(t:Turn,g:Guild,b:Societies) {
  const order=g.orders?.find(v=>v.id===t.op.order && g.jobs.includes(v.id))
  requireFact(order,'没有这张委托单。请从分会选择 1 张在册委托。') // gate:G5
  const {s,r,city,tick}=t
  const family:Record<string,string>={hunt:'cull',post:'deliver',survey:'survey',food:'cook',medical:'supply',
    repair:'supply',archive:'retrieve',witness:'perform',salvage:'salvage'}
  const id='work.s2.'+(++b.serial),d=order.rank+1,due=tick+DAY*(3+d)
  const c:Commission={id,d,due,pay:order.pay,org:g.id,city,title:order.title,family:'fam.'+family[order.kind],goal:1,progress:0}
  const region=r.cities.get(city)?.regionId
  if(order.kind==='hunt') {
    const site=Object.values(delveModule.read(s).sites).find(x=>x.region===region)
    c.zone=site?site.id+'.1':region??'wild'
  }
  if(order.kind==='food')c.category='soup'
  if(order.kind==='medical')c.item='itm.bandage'
  if(order.kind==='repair')c.item='itm.ore.grey_iron'
  if(order.kind==='salvage')c.goal=d+1
  if(order.kind==='witness')c.venue=r.cities.get(city)?.buildings.find(x=>x.facilities.some(k=>['theater','salon','inn','tavern'].includes(k)))?.id??city
  if(order.kind==='survey')c.percent=50
  if(order.kind==='archive'){c.item='itm.case';c.holder=s.present?.[0]?.id??g.id}
  if(order.kind==='post'){
    const dest=active(r.cities).find(x=>x.id!==city&&x.buildings.some(b=>b.id===order.place.replace('/','.b.')))
    c.item='itm.seal';c.to=dest?.id??city;c.recipient=dest?'npc.r.'+dest.id+'.0001':s.present?.[0]?.id??'npc.r.'+city+'.0001'
  }
  const contracts=structuredClone(commissionsModule.read(s))
  contracts.offers[id]=c;s.commissions=contracts
  guildCommission(t,c,'accept')
  b.work.push({id,org:g.id,city,order:order.id,start:tick,due})
}
function finishWork(t:Turn,g:Guild,b:Societies) {
  const w=b.work.find(w=>w.id===t.op.id && w.org===g.id)
  requireFact(w,'找不到接单底联。')
  const claim=commissionsModule.read(t.s).orders[w.id]
  if(claim)return guildCommission(t,claim,'report')
  // 已签订的旧版分账契约沿用原结算。
  const order=g.orders?.find(o=>o.id===w.order)
  requireFact(order,'委托已撤销。')
  const {s,r,tick}=t,pc=s.pc,kind=order.kind
  const contract=b.contracts.find(c=>c.id===w.contract)
  if(w.contract) requireFact(contract?.status==='live','分账契约已失效。')
  const remote=order.place.replace('/','.b.')!==s.where.building
  const deliveries=s.transport?.mail as Array<{sent:number,status:string}>|undefined
  const passage=s.transport?.tickets as Array<{issued:number,status:string}>|undefined
  const evidence=kind==='post'?deliveries?.some(m=>m.sent>=w.start && ['signed','received'].includes(m.status)):
    kind==='survey'?s.where.wild?.anchored:kind==='hunt'?passage?.some(x=>x.issued>=w.start && x.status==='arrived'):false
  requireFact(evidence||tick>=w.due,'本单仍在进行，可凭实地记录提前交差。')
  const before=b.career[order.job]??0
  const hazard=!!occupations[kind]
  const base=hazard ? .21 : .04
  const skill=Number(pc.skills[order.job]??0)+before
  const trouble=chance(t.seed,w.id,'order')<Math.max(0,base+order.rank*.05-skill*.02-(evidence ? .2 : 0))
  if(kind==='food') spend(t,100)
  if(kind==='medical') {stock(s,'itm.bandage',-1);learn(s,'anatomy')}
  if(kind==='repair') {learn(s,'gunsmith');b.training[g.id]=(b.training[g.id]??0)+1}
  if(kind==='survey') {learn(s,'cartography');if(s.where.wild?.stakeId) b.liveMap.push(s.where.wild.stakeId)}
  if(kind==='archive') {shock(s,3);learn(s,'investigation')}
  if(kind==='witness') learn(s,'law')
  if(kind==='salvage' && !trouble) stock(s,'itm.salvage',1)
  if(kind==='hunt' && !trouble) stock(s,'itm.monster_soul',1)
  if(kind==='post') learn(s,'navigation')
  b.work=b.work.filter(x=>x!==w)
  if(trouble) {
    pc.hp.cur=Math.max(0,pc.hp.cur-(contract?.medical?3:9))
    shock(s,hazard?5:1);gain(t,g,-2)
    announce(t,'casualty',order.title+' 途中失手，医药和灯油照付。',w.city,{order:order.id});return
  }
  const rate=hazard?Number(r.races.get(pc.race)?.mods.hazardPay??1):1
  const gross=Math.round(order.pay*rate*(1+Math.min(.6,before*.04)+(remote?0:.2)))
  const cut=contract?Math.floor(gross*contract.share/100):0
  if(contract) transfer(b,contract.beneficiary,cut)
  s.pack.zhan+=gross-cut
  const policy=g.dioceses?.[t.city]
  const extra=kind==='food'?policy?.charity:kind==='post'?policy?.petition:0
  if(policy?.dockRival) pc.rep[policy.dockRival]=(pc.rep[policy.dockRival]??0)-2
  b.career[order.job]=before+1;learn(s,order.job);gain(t,g,7+order.rank+(extra??0))
  for(const q of g.stories??[]) if(g.chains.includes(q.id)) {
    const n=b.chains[q.id]??0
    if(q.steps[n]!==order.id) continue
    b.chains[q.id]=n+1
    if(n+1===q.steps.length) {
      license(s,q.grant);gain(t,g,18)
      if(g.watch) b.warrants=0
      announce(t,'deed',q.title+'。'+q.consequence,t.city,{grant:q.grant})
    }
  }
  announce(t,'deed',order.title+' 已交付。分账后实领 '+(gross-cut)+' 厘。',t.city,{order:order.id,job:order.job})
}
export function monitor(t:Turn,kind:string,delta=1) {
  const b=guildBook(t.s)
  const watcher=(active(t.r.orgs) as Guild[]).find(g=>g.watch)
  if(!watcher) return
  const prior=b.warrants
  if(kind==='oil_waste') for(const g of active(t.r.orgs) as Guild[]) {
    const fine=g.dioceses?.[t.city]?.oilOffense
    if(fine) {gain(t,g,-fine);b.warrants+=fine}
  }
  const rank=guildRank(t.s,t.r,watcher)
  b.warrants+=kind==='cast'?3:delta
  if(activeEffect(t.s,'hide',t.tick)||activeEffect(t.s,'masque',t.tick)) return
  const pressure=b.warrants+rank.danger*10-Math.max(0,rank.rank)
  const crossed=pressure>=7 && pressure-(b.warrants-prior)<7
  if(pressure>=3) {
    b.questioned=true;shock(t.s,2)
    if(pressure>=7) {
      t.s.where.tags=[...new Set([...t.s.where.tags,'detained'])]
      gain(t,watcher,-3)
    }
    announce(t,'inquiry',pressure>=7?'监察员扣留了你，可在听证时交代来路。':'银徽执事拦住你核问暗室的去向。',t.city,{pressure,crossed})
  }
}
export function tickFactions(t:Turn) {
  const b=guildBook(t.s)
  if(t.tick>b.tick && t.tick%DAY===0) {
    if(b.stain) {shock(t.s,b.stain);learn(t.s,'mechanical_precision',b.stain)}
    const race=t.r.races.get(t.s.pc.race),city=(t.s.crises?.cities as Record<string,{flags:string[]}>|undefined)?.[t.city]
    if(!city?.flags.includes('asylum')) for(const warrant of race?.social.bounties??[]) {
      if(warrant.cityId && warrant.cityId!==t.city) continue
      const policy=t.r.cities.get(t.city)?.cityRules?.find(x=>x.kind==='bounty')
      if(policy || warrant.cityId) {
        const amount=warrant.rewardLi*(city?.flags.includes('bounty')?2:1)
        if(chance(t.seed,t.tick,t.city,'warrant')<.3 && !activeEffect(t.s,'hide',t.tick)) {
          shock(t.s,4);announce(t,'bounty',warrant.reason+'。追捕赏格 '+amount+' 厘。')
        }
      }
    }
    for(const g of active(t.r.orgs)) {
      const rank=guildRank(t.s,t.r,g)
      if(guildHere(g,t.s,t.r,t.city) && chance(t.seed,g.id,t.tick)<rank.danger && !activeEffect(t.s,'masque',t.tick)) {
        shock(t.s,4);t.s.pc.stamina.cur=Math.max(0,t.s.pc.stamina.cur-6)
        announce(t,'rival',g.name+' 在路口拦查，耗去体力六点。')
      }
    }
  }
  b.tick=t.tick;settleContracts(t)
}


export function factionAction(t:Turn) {
  const {s,op,r,tick,city}=t,b=guildBook(s),pc=s.pc
  const action=op.op==='sign'?field(op.kind):field(op.action)
  const orgs=active(r.orgs) as Guild[]
  const g=orgs.find(x=>x.id===op.org)??orgs.find(x=>x.services && Object.hasOwn(x.services,action) && guildHere(x,s,r,city))
  requireFact(g && guildHere(g,s,r,city),'本地没有对应的分会或代办处。')
  if(action==='accept') return beginWork(t,g,b)
  if(action==='finish') return finishWork(t,g,b)
  requireFact(g.services && Object.hasOwn(g.services,action),'本会没有此项业务。')
  const {rank,discount,rep}=guildRank(s,r,g),grants=(g.stories??[]).map(q=>pc.licenses.includes(q.grant))
  requireFact(rank>=0 || ['soup','inquiry','settle'].includes(action),'声望过低，请先化解敌对或履约。当前声望 '+rep+'，化解敌对还差 '+(g.ranks[0]!.rep-rep)+' 声望。') // gate:G7
  const fee=Math.round(g.services[action]!*(1-discount)),target=field(op.target)
  let note=g.name+' 受理。',price=fee
  switch(action) {
    case 'soup':
      b.meals+=10
      if(b.meals>=100) {b.meals-=100;pc.hunger.mealsToday++}
      if(grants.some(Boolean)) price=0
      note='稀汤含十分之一盏魂。已累积 '+b.meals+' 厘。';break
    case 'literacy':learn(s,'literacy');break
    case 'rite':requireFact(target,'请指定婚礼、葬礼或命名对象。');b.contacts.push(target);if(grants[0]) price=0;break
    case 'inquiry':b.questioned=false;b.warrants=Math.max(0,b.warrants-3);s.where.tags=s.where.tags.filter(x=>x!=='detained');break
    case 'clearance':b.warrants=0;license(s,'lic.safe_passage');break
    case 'archive':requireFact(rank>=2||grants[0],'查卷需要执事引荐。');license(s,'lic.vault');break
    case 'treat':{
      const w=pc.wounds.find(x=>!x.treated||x.bleeding)
      requireFact(w,'没有尚待包扎的外伤。');w.bleeding=false;w.treated=true;if(grants[1]) price=0;break
    }
    case 'shelter':s.sanity={...s.sanity,restUntil:tick+societyData.serviceTicks.shelter};if(grants[0]) price=0;break
    case 'apprentice':b.apprentice??=tick;license(s,'lic.apprentice');note='已入学徒册。满五个夜历年可领执业牌。';break
    case 'qualify':
      requireFact(b.apprentice!==null && tick-b.apprentice>=5*120*DAY,'尚未做满五年学徒。')
      license(s,'lic.glass');license(s,'lic.furnace');break
    case 'limb':case 'spine':case 'remove':{
      requireFact(op.op==='surgery','义肢装拆走手术确认。')
      if(action==='remove') {
        requireFact(b.implants.includes(target),'没有这件义肢。')
        b.implants=b.implants.filter(x=>x!==target);learn(s,'prosthetic.'+target,-1)
        if(['left_arm','right_arm','left_leg','right_leg'].includes(target))
          pc.wounds.push({part:target as StatData['pc']['wounds'][number]['part'],grade:4,kind:'amputation',bleeding:false,treated:true})
      } else {
        const site=action==='spine'?'spine':target
        requireFact(!b.implants.includes(site),'这里已经装过。')
        if(action==='spine') requireFact(grants[1]||rank>=4,'需要进入拆换名单。')
        else {
          requireFact(pc.wounds.some(w=>w.part===site && /arm|leg/.test(site)),'此处没有待修复的残肢。')
          pc.wounds=pc.wounds.filter(w=>w.part!==site)
        }
        b.implants.push(site);learn(s,'prosthetic.'+site)
        b.stain+=action==='spine'?3:1
        shock(s,6)
      }
      note='机械植入 '+b.implants.join('、')+'。拆换执念 '+b.stain+'，卸除后依旧保留。';break
    }
    case 'trace':{
      const record=b.contracts.find(c=>c.id===target)
      const letter=(s.transport?.mail as {id:string,status:string,to:string}[]|undefined)?.find(x=>x.id===target)
      requireFact(record||letter,'须有遗产或失物记录的底单。')
      note=record?(record.summary??'残卷已无文字。'):letter!.to+' · '+letter!.status
      if(grants[0]) price=Math.ceil(price/2);break
    }
    case 'will':case 'throat':case 'share':
      requireFact(op.op==='sign','须当面签契。')
      signContract(t,b,action);break
    case 'settle':{
      const c=b.contracts.find(c=>c.id===target && c.kind==='throat' && c.status==='live')
      requireFact(c && tick<c.due,'契据已失效。')
      spend(t,c.amount);transfer(b,c.beneficiary,c.amount);c.status='paid';note='喉契两清，印泥脱落。';break
    }
    case 'map':
      b.liveMap=[...new Set([...b.liveMap,...(s.where.wild?.stakeId?[s.where.wild.stakeId]:[])])]
      note='界灯 '+(b.liveMap.join('、')||'尚未记下')+'。停运线路 '+(Object.keys(s.transport?.stops??{}).join('、')||'暂无')+'。'
      if(grants[0]) price=0;break
    case 'repair_route':{
      const l=r.lines.get(target)
      requireFact(l&&l.stops.some(v=>v.place===city),'没有该站。')
      const accounts=s.crises?.cities as Record<string,{closed:string[]}>|undefined
      for(const stop of l.stops) {
        const a=accounts?.[stop.place]
        if(a) a.closed=a.closed.filter(x=>x!==target && x!==l.kind)
      }
      if(s.transport?.stops) delete (s.transport.stops as Record<string,string>)[target]
      if(s.transport?.resume) delete (s.transport.resume as Record<string,number>)[target]
      note='更换灯芯，派出领路车。';break
    }
    case 'chart':{
      const logs=active(r.lines).flatMap(x=>(x as typeof x & {fleet?:{id:string,name:string,log:string,object:string,mark:string,finding:string}[]}).fleet??[])
      const log=logs.find(x=>x.id===target)
      requireFact(log,'请选择船队卷号。')
      const transit=s.transport??={}
      const archive=(transit.archive??=[]) as string[]
      if(!archive.includes(log.id)) archive.push(log.id)
      note=log.name+'。'+log.log+log.object+'，'+log.mark+(archive.length>=2?log.finding:'')
      if(grants[0]) price=0;break
    }
    case 'buyback':{
      const price=g.purchases?.[target]
      requireFact(typeof price==='number' && price>0,'请查看当期收购目录。')
      stock(s,target,-1);s.pack.zhan+=grants[1]?Math.round(price*1.35):price;break
    }
    case 'oil':stock(s,'itm.oil',1);break
    case 'market':requireFact(rank>=1||grants[0],'先取得熟人担保。');stock(s,'itm.underworld_pass',1);monitor(t,'trade');break
    case 'darkroom':s.where.lit='pitch';s.where.observed=false;monitor(t,'cast');break
    case 'revel':shock(s,-8);b.stain++;learn(s,'performance');break
    case 'smuggle':requireFact(target,'请指明护送对象。');b.contacts.push(target);b.warrants++;license(s,'lic.shelter.'+target);break
    default:license(s,'lic.'+g.id+'.'+action)
  }
  spend(t,price);b.counters[action]=(b.counters[action]??0)+1
  announce(t,'guild',note+' 实收 '+price+' 厘。',city,{org:g.id,action})
}
export const resolveFactions=transaction(factionAction)
export function projectFactions(state:V2State,r:WorldRegistry):Partial<StatData> {
  const b=state.orgs as Societies|undefined
  const quests:StatData['quests']=[]
  for(const g of active(r.orgs) as Guild[]) for(const c of g.stories??[]) {
    const n=b?.chains[c.id]??0
    const next=g.orders?.find(o=>o.id===c.steps[n])
    if(n && next) quests.push({id:c.id,title:c.title,stage:n+'/'+c.steps.length,next:next.title})
  }
  for(const w of b?.work??[]) {
    const job=(r.orgs.get(w.org) as Guild|undefined)?.orders?.find(o=>o.id===w.order)
    if(job) quests.push({id:w.id,title:job.title,stage:'已接单',next:job.place+' · 第 '+w.due+' 段交差'})
  }
  return {quests,pc:structuredClone((state as Ledger).pc)}
}
