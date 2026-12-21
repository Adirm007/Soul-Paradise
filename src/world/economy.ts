import life from '../../content/life.json' with { type: 'json' }
import { TICKS_PER_DAY as DAY, LI_PER_ZHAN, isValidId, type StatData, type WorldRegistry, type V2State, type WorldOp, type Hook, type Building, type CityBlueprint } from './contracts.ts'
import type { Housing } from './estate.ts'
import type { Schools } from './academy.ts'
import type { Casino } from './gambling.ts'
import type { Visits } from './venues.ts'
import type { Needs, Employment } from './life-sim.ts'

const {market,exchange,bill:billTerms,credit,share:sharing,seasonDays}=life.economy
const bands=life.sanityBands
export const SEASON=DAY*seasonDays
export const priceScale:Record<string,[number,number]>=Object.fromEntries(
  Object.entries(life.priceScale).map(([id,range])=>[id,range as [number,number]] as const)
)
export const defaultPriceIndices:Record<string,number>=life.defaultPriceIndices
type Debt={id:string,kind:string,creditor:string,zhan:number,due:number,throat:boolean,security?:string,overdue?:boolean}
type Paper={id:string,kind:string,summary:string,due?:number,beneficiary?:string,share?:number,medical?:number,oil?:number,remains?:string,status?:string}
type Accounts={
  bills:StatData['assets']['bills']; contracts:Paper[]; debts:Debt[]; serial:number
  ledger:{tick:number,li:number,city:string,why:string}[]
  prices:Record<string,number>; demand:Record<string,number>; arrears:number; heir?:string
}
export type Resident=V2State & Pick<StatData,'pc'|'pack'|'where'|'party'|'present'> & {
  economy:Accounts; housing:Housing; schools:Schools; casino:Casino; facilities:Visits; jobs:Employment; needs:Needs
}
export type Desk={
  s:Resident; r:WorldRegistry; o:WorldOp; city:string; town:CityBlueprint|undefined; site:Building|undefined
  seed:string; now:number; duration:number; hooks:Hook[]; confirmed:boolean; sleeping:boolean; apprentice:boolean
}
export type Menu={label:string;op:WorldOp;detail?:string;fields?:Record<string,string|string[]|number[]>}
export function check(ok:unknown,why:string):asserts ok { if(!ok) throw new Error(why) }
export function must<T>(v:T|null|undefined,why='未找到对应记录'):T {check(v!=null,why);return v}
export function live<T extends {retired?:boolean}>(v:T|undefined):T { check(v&&!v.retired,'该项目不在当前名录中');return v }
export function pos(v:unknown,max=Number.MAX_SAFE_INTEGER,min=1):number {
  check(typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max,'请填写范围内的整数');return v
}
export function str(v:unknown):string {check(typeof v==='string'&&v.trim(),'缺少必要字段');return v.trim()}
export function ask(v:unknown):string { const id=str(v);check(isValidId(id),'编号无效');return id }
export function mark(d:Desk,kind:string){return kind+'.'+(++d.s.economy.serial)}
export function roll(d:Desk,key:string){
  let x=2166136261
  for(const c of d.seed+'|'+key)x=Math.imul(x^c.charCodeAt(0),16777619)
  x=Math.imul(x^(x>>>16),0x7feb352d); x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}
export function note(d:Desk,text:string,kind='life',meta:Record<string,unknown>={},urgent=false){
  d.hooks.push({id:mark(d,'h.life'),text,kind,must:urgent,meta:{city:d.city,tick:d.now,...meta}})
}
export function person(d:Desk,id:unknown){
  return must([...d.s.present,...d.s.party].find(p=>p.id===id),'对象须在场或随队')
}
export function at(d:Desk,...kinds:string[]){
  check(d.site&&kinds.some(k=>d.site!.facilities.includes(k)),'请前往对应设施办理')
  return d.site
}
export class Confirm extends Error {}
export function high(d:Desk,text:string){if(!d.confirmed)throw new Confirm(text)}
export function recover(d:Desk,amount:number,cap=0){
  const {sanity}=d.s.pc
  if(cap>0&&d.s.where.civic&&!d.s.where.wild) sanity.cap=Math.min(sanity.base,sanity.cap+cap)
  sanity.cur=Math.max(0,Math.min(sanity.cap,sanity.cur+amount))
  sanity.band=sanity.cur<=bands.nightmare?'nightmare':sanity.cur<=bands.breaking?'breaking':sanity.cur<=bands.danger?'danger':sanity.cur<=bands.shaken?'shaken':'steady'
}
export function sleep(d:Desk,ticks:number,comfort:number,cap:number){
  d.sleeping=true;d.duration=ticks
  d.s.needs.comfort=Math.min(life.needs.max,d.s.needs.comfort+comfort)
  recover(d,comfort,cap)
}
export function moveItem(d:Desk,id:string,n:number){
  const items=d.s.pack.items, item=items.find(x=>x.id===id)
  const next=pos((item?.n??0)+n,Number.MAX_SAFE_INTEGER,0)
  if(!item)items.push({id,n:next})
  else if(next)item.n=next
  else items.splice(items.indexOf(item),1)
}
function record(d:Desk,li:number,why:string){
  const log=d.s.economy.ledger
  log.push({tick:d.now,li,city:d.city,why})
  if(log.length>200)log.splice(0,log.length-200)
}
export function income(d:Desk,li:number,why:string){
  pos(li,Number.MAX_SAFE_INTEGER,0)
  const acc=d.s.economy
  const offset=Math.min(acc.arrears,Math.floor(li/credit.arrearsDivisor))
  acc.arrears-=offset
  d.s.pack.zhan=pos(d.s.pack.zhan+li-offset,Number.MAX_SAFE_INTEGER,0)
  record(d,li-offset,why+(offset?'，扣欠费'+offset+'厘':''))
}
export function rate(d:Desk,id:string){
  const c=must(d.r.currencies.get(id),'未发行的货币')
  check(d.town&&!d.s.where.wild&&c.validIn.some(k=>k===d.city||k===d.town?.nationId||k===d.town?.regionId),'该币在此不流通')
  const value=c.baseLiRate*(1+exchange.drift*(roll(d,id+Math.floor(d.now/DAY))-.5))
  return {id,name:c.name,bid:Math.max(exchange.minBid,value*exchange.bid),ask:value*exchange.ask}
}
export function pay(d:Desk,li:number,why:string,hard=false){
  pos(li,Number.MAX_SAFE_INTEGER,0)
  const p=d.s.pack
  if(!hard&&d.o.currency&&d.o.currency!==exchange.currency){
    const c=rate(d,ask(d.o.currency)),n=Math.ceil(li/c.bid)
    check((p.coins[c.id]??0)>=n,c.name+'不足，需要'+n+'枚')
    p.coins[c.id]=p.coins[c.id]!-n;record(d,0,why+' · '+c.name+'支出'+n+'枚')
  }else{
    check(p.zhan>=li,'余额不足，需'+li+'厘封盏');p.zhan-=li;record(d,-li,why)
  }
}
export function priceIndex(d:Desk,city=d.city){
  const liveIndex=(d.s.crises?.cities as Record<string,{priceIndex?:number}>|undefined)?.[city]?.priceIndex
  const base=liveIndex??d.r.cities.get(city)?.priceIndex??market.base
  const drift=(roll(d,'market'+city+Math.floor(d.now/DAY))-.5)*market.drift
  return Math.round(1000*Math.max(market.min,Math.min(market.max,base+drift+(d.s.economy.demand[city]??0))))/1000
}
export function price(d:Desk,band:[number,number],category='general',city=d.city){
  let index=priceIndex(d,city)
  for(const rule of d.r.cities.get(city)?.cityRules??[]){
    if(rule.kind==='price'&&rule.params.category===category)index*=Number(rule.params.multiplier??1)
    if(rule.kind==='heating_ration'&&['heat','lamp'].includes(category)) index+=market.heatingRation
  }
  const [a,b]=band
  return pos(Math.round(a+(b-a)*Math.max(0,Math.min(1,(index-market.min)/market.range))),Number.MAX_SAFE_INTEGER,0)
}
export function contract(d:Desk,kind:string,summary:string,extra:Partial<Paper>={}){
  const c={id:mark(d,'ct'),kind,summary,...extra}
  d.s.economy.contracts.push(c);return c
}
import { serviceTerms } from './standing.ts'
export function terms(d:Desk,kind:'shop'|'finance'|'notary'){
  const term=serviceTerms(d.s,d.city,kind)
  check(term.ok,term.why??'请到当地公证所查询通缉与信誉') // gate:G7
  return term.mul??1
}
export function borrow(d:Desk,amount:number,days:number,kind:string,throat=false,security?:string){
  const a=d.s.economy
  check(!a.debts.some(x=>x.overdue||x.throat),'先清偿逾期或喉契欠款')
  const zhan=Math.ceil(pos(amount)*(1+((throat?credit.throat:credit.loan).multiplier-1)*terms(d,'finance'))), due=d.now+days*DAY
  const c=contract(d,kind,(throat?'喉契，违约窒息。':'')+'应还'+zhan+'厘'+(security?' · 抵押'+security:''),{due})
  a.debts.push({id:c.id,kind,creditor:at(d,'notary').id,zhan,due,throat,...(security?{security}:{})})
  note(d,c.summary+'，到期段 '+due,'loan',{id:c.id},true)
  return c
}
export function settleDebt(d:Desk,id:string){
  const a=d.s.economy
  a.debts=a.debts.filter(x=>x.id!==id);a.contracts=a.contracts.filter(x=>x.id!==id)
}
export function debtClock(d:Desk){
  const {economy:a,pc}=d.s
  for(const b of a.debts){
    if(b.due>d.now||b.overdue)continue
    b.overdue=true
    if(b.throat){
      pc.hp.cur=0
      note(d,'喉契 '+b.id+' 逾期，无形的喉锁令你当场窒息。','death',{id:b.id},true)
    }else if(!b.security){
      b.zhan+=Math.ceil(b.zhan*credit.lateRate)
      note(d,'债务 '+b.id+' 逾期，公证所加收'+(credit.lateRate===0.1?'一成':credit.lateRate*100+'%')+'违约金，结清前暂停授信。','loan',{breach:true},true)
    }
  }
}
export function applyEconomy(d:Desk){
  if(d.o.op==='sign'||d.o.op==='bill')terms(d,'notary')
  if(d.o.op==='exchange')terms(d,'finance')
  const {o,s}=d,{economy:a,pack:p}=s
  const action=o.op==='bill'?o.action:o.op
  if(action==='exchange'){
    at(d,'bank','notary')
    const c=rate(d,ask(o.currency??d.town?.localCurrency?.id)),n=pos(o.n??o.amount)
    const old=p.coins[c.id]??0
    if(o.side==='sell'){
      check(old>=n,'本币不足');p.coins[c.id]=old-n;income(d,Math.floor(n*c.bid),'售出'+c.name)
    }else{
      pay(d,Math.ceil(n*c.ask),'兑换'+c.name,true);p.coins[c.id]=pos(old+n)
    }
    note(d,c.name+'余额 '+p.coins[c.id]+' 枚，封盏 '+p.zhan+' 厘','trade');return
  }
  if(action==='fill_jug'){
    const li=pos(o.amount??LI_PER_ZHAN)
    check(p.jug.capacity-p.jug.stored>=li,'餐壶余量不足')
    pay(d,li,'开封入壶',true);p.jug.stored+=li;note(d,'餐壶现存'+p.jug.stored+'厘魂');return
  }
  const issuer=at(d,'notary').id
  if(action==='issue'){
    const dest=live(d.r.cities.get(ask(o.to))),li=pos(o.amount)
    check(dest.id!==d.city&&dest.buildings.some(b=>!b.retired&&b.facilities.includes('notary')),'指定另一处可兑付的公证所城市')
    pay(d,li+Math.ceil(li*billTerms.issueRate*terms(d,'finance')),'汇票本金与签发费',true)
    const bill={id:mark(d,'bill'),zhan:li,payableAt:dest.id,issuer}
    a.bills.push(bill);note(d,bill.id+' · '+dest.name+'公证所见票支付'+li+'厘','trade',bill)
  }else if(action==='cash'){
    const b=must(a.bills.find(b=>b.id===o.bill&&b.payableAt===d.city),'无本地可兑现的对应票据')
    a.bills.splice(a.bills.indexOf(b),1);income(d,b.zhan,'汇票兑现');note(d,b.id+' 已注销，入账'+b.zhan+'厘','trade')
  }else if(action==='repay'){
    const b=must(a.debts.find(x=>x.id===o.debt),'债务已结清或不存在')
    const sum=pos(o.amount??b.zhan,b.zhan)
    pay(d,sum,'还款 '+b.id,true);b.zhan-=sum
    if(!b.zhan)settleDebt(d,b.id)
    note(d,b.id+' 剩余欠款 '+b.zhan+' 厘','loan')
  }else if(action==='sign'){
    const kind=str(o.kind)
    if(kind==='loan'||kind==='throat'||kind==='credit'){
      const throat=kind==='throat',terms=throat?credit.throat:credit.loan,n=pos(o.amount,terms.limit)
      check(!a.debts.some(b=>!b.security),'请先还清无抵押贷款')
      const days=pos(o.days??terms.days)
      high(d,'借入'+n+'厘，'+days+'天内还'+Math.ceil(n*terms.multiplier)+'厘。'+(throat?'喉契到期违约立即窒息。':''))
      borrow(d,n,days,kind,throat);income(d,n,'公证借款')
      delete s.casino.distress
    }else if(kind==='will'){
      const beneficiary=str(o.beneficiary)
      high(d,'以 '+beneficiary+' 为残魂继承人，替换此前遗嘱')
      a.contracts=a.contracts.filter(c=>c.kind!=='will')
      note(d,contract(d,kind,'遗赠残魂予'+beneficiary,{beneficiary}).summary)
    }else if(kind==='share'){
      const share=pos(o.share??sharing.share,100,0),oil=pos(o.oil??sharing.oil,Number.MAX_SAFE_INTEGER,0),medical=pos(o.medical??sharing.medical,Number.MAX_SAFE_INTEGER,0)
      const remains=str(o.remains??sharing.remains),summary='出城风险自负，队友分得'+share+'%，灯油'+oil+'厘、伤药'+medical+'厘自付，阵亡残魂归'+remains
      const beneficiary=str(o.beneficiary??sharing.beneficiary)
      high(d,summary);note(d,contract(d,kind,summary,{share,oil,medical,remains,beneficiary}).summary)
    }else throw new Error('未登记的公证事项')
  }else throw new Error('请选择公证业务')
}
export function moneyMenu(d:Desk):Menu[]{
  const m:Menu[]=[],k=d.site?.facilities??[]
  if(k.includes('notary')||k.includes('bank'))for(const id of d.r.currencies.keys()){
    let c
    try{c=rate(d,id)}catch{continue}
    for(const side of ['buy','sell'])m.push({label:(side==='buy'?'兑入':'兑回')+c.name,detail:'每枚买入/卖出 '+c.ask.toFixed(3)+' / '+c.bid.toFixed(3)+' 厘，整单取整',
      op:{op:'exchange',currency:id,side,n:exchange.defaultCount},fields:{n:'枚数'}})
  }
  if(k.includes('notary')){
    const cities=[...d.r.cities.values()].filter(c=>!c.retired&&c.id!==d.city&&c.buildings.some(b=>b.facilities.includes('notary'))).map(c=>c.id)
    if(cities.length)m.push({label:'开异地汇票（手续费'+billTerms.issueRate*100+'%）',op:{op:'bill',action:'issue',to:cities[0],amount:billTerms.defaultAmount},fields:{to:cities,amount:'厘'}})
    for(const b of d.s.economy.bills)if(b.payableAt===d.city)m.push({label:'兑现 '+b.zhan+' 厘',op:{op:'bill',action:'cash',bill:b.id}})
    for(const b of d.s.economy.debts)m.push({label:'偿还 '+b.id+' · '+b.zhan+'厘',op:{op:'repay',debt:b.id,amount:b.zhan},fields:{amount:'本期厘数'}})
    for(const kind of ['loan','throat'])m.push({label:kind==='loan'?'公证贷款（利息'+Math.round((credit.loan.multiplier-1)*100)+'%）':'喉契信贷（利息'+Math.round((credit.throat.multiplier-1)*100)+'%，逾期即死）',op:{op:'sign',kind,amount:credit.defaultAmount,days:credit.menuDays},fields:{amount:'本金（厘）',days:'天数'}})
    m.push({label:'远征免责与分账',op:{op:'sign',kind:'share',share:sharing.share,oil:sharing.oil,medical:sharing.medical,beneficiary:sharing.beneficiary,remains:sharing.menuRemains},fields:{share:'队友百分比',oil:'灯油厘',medical:'伤药厘',beneficiary:'分账受益人',remains:'残魂归属'}},
      {label:'订立遗嘱',op:{op:'sign',kind:'will'},fields:{beneficiary:'继承人'}})
  }
  return m
}
