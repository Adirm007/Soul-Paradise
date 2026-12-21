import { placeName, here } from './growth.ts'
import data from '../../content/depth/standing.json' with {type:'json'}
import type { V2State, WorldRegistry, Hook, WorldOp, StatData } from './contracts.ts'
import type { DepthCtx } from './depth-types.ts'
import { enterpriseTaxBase, galleryRank } from './enterprise.ts'
import { actor, bound, clock, domain, facts, need, plan, random, site, transact, type Facts, type Plan } from './gathering.ts'

const season=1440
type Tax = StatData['assets']['bills'][number] & { property:string; issued:number; due:number; late:number }
type Standing = {
  fame:number; credit:number; wanted:Record<string,number>; bonus:Record<string,number>; shifts:Record<string,number>
  tick?:number; salary:number; mailed:number
}
const empty=():Standing=>({fame:0,credit:0,wanted:{},bonus:{},shifts:{},salary:0,mailed:0})
const rules=data.depth.standingRules
const industry=rules[0]!, justice=rules[1]!, stipend=rules[2]!
const bills=(v:V2State)=>((v.assets as {bills?:Tax[]})?.bills ?? [])
const taxes=(v:V2State,city?:string)=>bills(v).filter(b=>b.id.startsWith('tax.') && (!city || b.payableAt===city))
function replace(v:V2State,rows:Tax[]) {
  v.assets={...(v.assets as object),bills:rows}
}
function credit(s:Standing,n:number) { s.credit=bound(s.credit+n,-100,100) }
function wanted(s:Standing,city:string,n:number) {
  s.wanted[city]=bound((s.wanted[city] ?? 0)+n,0,5)
}
// 身份产生的额外一级只在读取时叠加。离开夜嗣状态不会抹去本城案底。
function effective(v:V2State,city:string,s:Standing) {
  const heir=(v.nightmark as {heir?:boolean})?.heir
  return bound((s.wanted[city] ?? 0)+Number(!!heir && !!city),0,5)
}
const discount=(v:Facts)=>actor(v).feats?.includes('feat.advocate') ? industry.advocate! : 1
export function creditPriceMul(n:number) { return 1-Math.trunc(bound(n,-100,100)/10)*.01 }
export function taxBill(property:string,city:string,net:number,tick:number):Tax {
  return {id:'tax.'+property+'.'+tick,issuer:industry.issuer!,property,payableAt:city,zhan:Math.round(Math.max(0,net)*industry.rate!),
    issued:tick,due:tick+season,late:0}
}
export function serviceTerms(v:V2State,city:string,service:'shop'|'notary'|'finance') {
  const s=standingModule.read(v), n=effective(v,city,s)
  if (n>=5) return {ok:false,gate:'G7',why:'通缉 5 级，本城暂停服务。可在公证所缴罚金或到圣座劳役'} // gate:G7
  if (service==='finance' && s.credit<justice.financialRefusal!) return {ok:false,gate:'G7',why:'金融服务需信誉 −60，还差'+(-60-s.credit)+'，请履约或到圣座劳役'} // gate:G7
  return {ok:true,mul:service==='shop'?creditPriceMul(s.credit):service==='finance' && s.credit<justice.financialSurcharge!?1.5:1}
}
export function guardResponse(v:V2State,city:string,tick=clock(v)) {
  const level=effective(v,city,standingModule.read(v)), f=facts(v)
  const until=v.faith?.until as Record<string,number>|undefined
  const hidden=['hide','masque'].some(k=>(until?.[k] ?? 0)>tick || f.where?.tags?.includes(k))
  const hp=f.pc?.hp
  const hurt=!!hp && hp.cur<=hp.max*justice.threshold!
  if (hurt && !level) return {kind:'hospital' as const,level,costMul:.5,chance:1}
  if (hidden) return {kind:'pass' as const,level,chance:0}
  if (hurt) return {kind:'detain' as const,level,chance:1}
  if (level>=3) return {kind:'inspect' as const,level,chance:justice.detain!}
  return {kind:'pass' as const,level,chance:0}
}
function detained(v:V2State,on:boolean) {
  const where=facts(v).where
  const tags=(where?.tags ?? []).filter(x=>x!=='detained')
  if (on) tags.push('detained')
  v.where={...where,tags}
}
function shift(s:Standing,city:string) {
  const n=(s.shifts[city] ?? 0)+1
  s.shifts[city]=n%justice.shifts!
  if (!s.shifts[city]) {wanted(s,city,-1);credit(s,1)}
  return s.shifts[city]
}
function resolveStanding(t:Plan,s:Standing,v:Facts,r:WorldRegistry,o:WorldOp,c:DepthCtx) {
  const city=String(o.city ?? c.city ?? ''), building=site(v,r), tags=v.where?.tags ?? []
  const n=s.wanted[city] ?? 0, local=taxes(v,city), hold=tags.includes('detained')
  s.tick ??= c.tick
  if (!city || city!==c.city) return need(t,'G2','请前往'+placeName(r,city,'当地')+'公证所或白日圣座',placeName(r,c.city),placeName(r,city,'公证所')) // gate:G2
  if (o.op==='penance') {
    if (!(building?.owner==='org.white_see' || building?.kind==='religious' || building?.facilities.some(x=>['temple','church','chapel','shrine'].includes(x)) || tags.includes('temple'))) {
      return need(t,'G2','请前往白日圣座教堂或神殿',here(v,r),'教堂或神殿') // gate:G2
    }
    t.p.cost.ticks=r.jobs.get('job.penance')?.shiftTicks ?? 4
    const left=shift(s,city)
    t.p.gain.push(left?'已完成 1 班，再做 1 班可赎罪':'已满 2 班，通缉 '+n+'→'+s.wanted[city]+'，信誉 '+s.credit)
    t.meta.job='job.penance'; t.meta.applied=true
    return
  }
  if (o.op==='fine' && o.action==='flee') {
    if (n<3 && !hold) return need(t,'G8','当前没有 1 次守卫盘查可逃离') // gate:G8
    wanted(s,city,1);t.apply=v=>detained(v,false);t.p.gain.push('逃离盘查，通缉 '+n+'→'+s.wanted[city])
    return
  }
  if (o.op==='fine' && o.action==='jail') {
    if (!n) return need(t,'G8','当地没有 1 级待清通缉') // gate:G8
    t.p.cost={ticks:n*48,sanity:3}
    t.apply=state=>{
      detained(state,false)
      const pc=facts(state).pc
      if (pc?.sanity) state.pc={...pc,sanity:{...pc.sanity,cur:Math.max(0,pc.sanity.cur-3)}}
    }
    credit(s,-2); wanted(s,city,-n)
    t.p.gain.push('服刑'+n+'天，通缉清零，信誉 −2，理智 −3')
    return
  }
  if (!(hold || tags.includes('notary') || building?.facilities.includes('notary'))) {
    need(t,'G2','请前往'+placeName(r,city)+'公证所',here(v,r),'公证所') // gate:G2
  }
  const fine=o.op==='fine'
  const pay=fine?local:local.filter(x=>!o.bill || o.bill===x.id)
  if (!fine && !pay.length) return need(t,'G5','本城未找到 1 张待缴产业税账单') // gate:G5
  if (fine && !n) return need(t,'G8','本城没有 1 级待清通缉') // gate:G8
  t.p.cost.li=pay.reduce((sum,x)=>sum+x.zhan,0)+(fine?Math.round(justice.fine!*effective(v,city,s)*discount(v)):0)
  t.apply=state=>{
    replace(state,bills(v).filter(x=>!pay.includes(x)))
    if (fine && hold) detained(state,false)
  }
  if (fine) {
    wanted(s,city,-1);t.p.gain.push('含欠税，通缉 '+n+'→'+s.wanted[city])
  }
  const timely=pay.filter(x=>c.tick<x.due && !x.late).length
  if (timely) {
    credit(s,timely)
    s.bonus[city]=Math.floor(c.tick/season)+1
    t.meta.rep={org:'org.notary',delta:2*timely}
    t.p.gain.push('按时缴清'+timely+'笔，信誉 +'+timely+'，公证总会声望 +'+timely*2+'，下季本城委托报酬 +5%')
  } else if (pay.length) t.p.gain.push('结清'+pay.length+'笔逾期税款')
}
export const standingModule=domain('standing',['tax','fine','penance'],empty,data,resolveStanding,(s,v,r)=>{
  const city=v.where?.city ?? ''
  return [...taxes(v,city).map(x=>({label:'缴税 '+placeName(r,x.property,'地产'),op:{op:'tax',city,bill:x.id}})),
    ...(s.wanted[city]?[{label:'缴纳罚金',op:{op:'fine',city}},{label:'服刑',op:{op:'fine',action:'jail',city}}]:[]),
    ...((s.wanted[city] ?? 0)>=3?[{label:'逃离盘查',op:{op:'fine',action:'flee',city}}]:[]),
    {label:'赎罪劳役',op:{op:'penance',city}}]
})
function salary(v:Facts,r:WorldRegistry,s:Standing) {
  let total=0
  for (const org of r.orgs.values()) {
    const rep=(v.pc?.rep?.[org.id] ?? 0)+(r.races.get(v.pc?.race ?? '')?.social.orgAttitude[org.id] ?? 0)
    const rank=org.ranks.findLastIndex(x=>x.rep<=rep)
    if (rank>=1) total+=Math.floor(stipend.perRank!*rank+s.fame/stipend.fameDivisor!)
  }
  return total
}
standingModule.advance=(v,r,tick,_seed,events)=>{
  const s=structuredClone(standingModule.read(v)), prev=s.tick ?? Math.min(tick,clock(v))
  const state={...v,standing:s}
  if (tick<=prev) {s.tick=prev;return state}
  s.tick=tick
  const rows=structuredClone(bills(v))
  for (let at=(Math.floor(prev/720)+1)*720;at<=tick;at+=720) {
    const first=at%season===0
    const note=(id:string,text:string,meta={})=>events.push({id:'h.standing.'+at+'.'+id,kind:'standing',text,must:false,meta:{...meta,tick:at}})
    if (first) {
      const late=new Map<string,number>()
      for (const x of rows) if (x.id.startsWith('tax.') && at>=x.due+x.late*season) {
        const fee=Math.round(x.zhan*industry.late!*discount(facts(v)))
        x.late++; x.zhan+=fee
        late.set(x.payableAt,Math.max(x.late,late.get(x.payableAt) ?? 0))
        note(x.id,'欠税第'+x.late+'季，滞纳金 +'+fee+'厘，共欠'+x.zhan+'厘')
      }
      for (const [city,n] of late) {
        credit(s,-3)
        if (n>=industry.grace!) wanted(s,city,1)
        note(city,city+' 信誉 −3，通缉 '+(s.wanted[city] ?? 0)+' 级')
      }
      for (const b of enterpriseTaxBase(v,at/season-1)) {
        const x=taxBill(b.property,b.city,b.net,at)
        if (x.zhan && !rows.some(y=>y.id===x.id)) {
          rows.push(x)
          note(x.id,b.property+' 上季净收入'+b.net+'厘，产业税 '+x.zhan+'厘，第'+(x.due/48+1)+'天前缴清')
        }
      }
    }
    const u=first?galleryRank(v):0
    s.fame+=u
    s.salary=salary(facts(v),r,s)
    const grant=u*stipend.perSpecies!, t=plan()
    t.li=s.salary+grant
    if (t.li) {
      transact(state,t);s.mailed+=t.li
      note('mail','薪俸入账 '+s.salary+'厘，解剖学院津贴 +'+grant+'厘，名望 +'+u,{mail:{paid:true,li:t.li,grant}})
    }
  }
  if (rows.length) replace(state,rows)
  return state
}

standingModule.observe=(v,r,signals,c)=>{
  const s=structuredClone(standingModule.read(v)), hooks:Hook[]=[], state={...v,standing:s}
  const old=standingModule.read(v), city=c.city
  s.tick ??= c.tick
  const note=(text:string,meta={})=>hooks.push({id:'h.standing.'+c.rev+'.'+c.tick+'.'+hooks.length,kind:'standing',must:false,text,meta})
  for (const x of signals) {
    if (x.k==='delve_clear') s.fame+=5*x.darkAge
    if (x.k==='crime' && (x.kind!=='theft' || x.seen)) {
      const gain={theft:1,assault:2,kill:3,monitor:1}[x.kind]
      if (x.kind==='theft') credit(s,-3)
      wanted(s,x.city,gain)
      note(x.city+' 通缉 '+(s.wanted[x.city] ?? 0)+' 级')
    }
    if (x.k==='job' && x.meta) {
      const m=x.meta
      s.fame=Math.max(0,s.fame+Number(m.fame ?? 0))
      credit(s,Number(m.credit ?? 0))
      if (m.success && m.city && String(m.org).startsWith('org.')) credit(s,1)
      if (m.returnedLost) credit(s,3)
      if (m.breach) credit(s,-3)
      if (m.job==='job.penance' && !m.applied && city) {
        shift(s,city);note('劳役后通缉 '+(s.wanted[city] ?? 0)+' 级，已完成'+s.shifts[city]+'/2 班')
      }
    }
  }
  if (old.credit!==s.credit || old.fame!==s.fame) note('名望 '+old.fame+'→'+s.fame+'，信誉 '+old.credit+'→'+s.credit)
  const f=facts(v)
  if (city && f.where?.civic && signals.some(x=>x.k==='zone') && !f.where?.tags?.includes('detained')) {
    const response=guardResponse(state,city,c.tick)
    if (response.kind==='hospital') {
      const hospital=r.cities.get(city)?.buildings.find(x=>x.facilities.includes('hospital'))
      if (hospital && hospital.id!==f.where.building) note('守卫护送至'+hospital.name+'，诊金按 50% 记账',{hospital:hospital.id,costMul:.5})
    } else if (response.kind==='detain' || response.kind==='inspect') {
      const held=random(c.seed+city+c.tick+c.rev)()<response.chance
      if (held) detained(state,true)
      note('守卫盘查，扣押率 '+response.chance*100+'%'+(held?'，已扣押，可付罚金或服刑 '+response.level+' 天':'，可离开'),{held})
    }
  }
  return {state,hooks}
}
standingModule.project=(v,r)=>{
  const s=standingModule.read(v), f=facts(v),city=f.where?.city ?? ''
  const res=guardResponse(v,city)
  const seen={...s.wanted}
  if (city && res.level) seen[city]=res.level
  return {pc:{fame:s.fame,credit:s.credit,wanted:seen},depth:{title:Math.floor(s.fame/500),
    salary:salary(f,r,s),bonus:s.bonus,priceMul:creditPriceMul(s.credit),guard:res.kind,chance:res.chance,
    bills:taxes(v).map(x=>({id:x.id,li:x.zhan,due:x.due,untilWanted:Math.max(0,industry.grace!-x.late)}))}}
}
