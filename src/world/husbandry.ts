import { placeName } from './growth.ts'
import data from '../../content/depth/husbandry.json' with {type:'json'}
import type { V2State, WorldRegistry, WorldOp, Hook } from './contracts.ts'
import type { DepthCtx } from './depth-types.ts'
import { actor, bound, clock, dayAt, domain, facts, have, need, plan, quantity, random, transact, type Facts, type Plan } from './gathering.ts'

type Crop = typeof data.depth.crops[number]
type Breed = typeof data.depth.livestock[number]
type Plant = { crop:string; stage:number; left:number; rain:boolean; focus?:'quality'|'yield'; bonus:number; wilted?:boolean }
type Plot = { id:string; city:string; property?:string; greenhouse?:boolean; until?:number; commission?:string; weight?:number; plant?:Plant }
type Animal = { id:string; species:string; age:number; art?:string; health:number; fed:number; lastFed?:number; isolated?:boolean;
  clean?:{power:number;days:number}; breed:boolean; produce:boolean; member?:string }
type Product = { id:string; q:number; day:number; n:number; perishable:boolean }
type Pen = { cap:number; animals:Animal[]; products:Product[]; manure:number; serial:number }
type Husbandry = { plots:Record<string,Plot>; pens:Record<string,Pen>; compost:{property:string;n:number;due:number}[];
  waiting:Record<string,string>; day?:number; serial:number; wick:boolean }
const empty = (): Husbandry => ({plots:{},pens:{},waiting:{},compost:[],serial:0,wick:false})
const cropOf = (r:WorldRegistry,id:string) => r.depth.crops.get(id) as Crop | undefined
const breedOf = (r:WorldRegistry,id:string) => r.depth.livestock.get(id) as Breed | undefined
const stages = ['播种','生根','抽芽','结实','可收']
const chance = (p:Plant,level:number) => p.stage >= 3 ? 0 : Math.max(.01,.08-.004*level) * (p.rain && p.stage < 2 ? .5 : 1)
const advanceStage = (p:Plant,c:Crop) => { p.stage++; p.left=c.days[p.stage] ?? 0 }
const pct = (x:number) => +(x*100).toFixed(2) + '%'
function yieldOf(p:Plant,c:Crop,level:number) {
  const q = bound(Math.floor(level/4) + p.bonus,0,5)
  const n = Math.round(c.base * (1 + .03*level) * (p.focus === 'yield' ? 1.3 : 1))
  return {n,q,weight:n*c.weight,...(p.focus === 'quality' && q >= 4 && c.material ? {temper:3} : {})}
}
export function cropDay(plant:Plant,crop:Crop,farming:number,seed:string,frontier=false,security=0) {
  const next = {...plant}, wilt = chance(plant,farming), draw=random(seed)
  const beast = frontier ? .05 * Math.max(0,1-security/100) : 0
  if (!next.wilted && next.stage < 4) {
    if (draw() < beast) next.wilted=true
    else if (--next.left <= 0) {
      if (draw() < wilt) next.wilted=true
      else advanceStage(next,crop)
    }
  }
  return {plant:next,wilt,beast,...yieldOf(next,crop,farming)}
}
type Commission = { id:string; city?:string; due?:number; crop?:string; weight?:number }
function temporary(s:Husbandry,r:WorldRegistry,c:Commission,city:string) {
  const id = 'field.' + c.id
  if (s.plots[id]) return
  const crop = cropOf(r,c.crop ?? '') ?? cropOf(r,'crop.' + c.crop) ?? cropOf(r,'crop.wheat')
  if (crop) s.plots[id]={id,city:c.city ?? city,commission:c.id,weight:c.weight ?? 0,
    ...(c.due != null ? {until:c.due} : {}), plant:{crop:crop.id,stage:3,left:crop.days[3] ?? 1,rain:false,bonus:0}}
}
export function leasePlot(v:V2State,r:WorldRegistry,c:Commission) {
  const s=structuredClone(husbandryModule.read(v))
  s.day ??=dayAt(clock(v))
  temporary(s,r,c,facts(v).where?.city ?? 'alden')
  return {...v,husbandry:s}
}
function plots(s:Husbandry,v:Facts,r:WorldRegistry) {
  const out: Plot[] = Object.values(s.plots).filter(x=>!x.property)
  for (const h of Object.values(v.housing?.homes ?? {})) {
    for (const mod of h.mods) {
      const fx = r.homeMods.get(mod)?.effect
      for (let i=1;i<=Number(fx?.plots ?? 0);i++) {
        const id=h.id+'.'+mod+'.'+i
        out.push(s.plots[id] ?? { id,property:h.id,city:r.properties.get(h.id)?.city ?? v.where?.city ?? '',greenhouse:!!fx?.greenhouse })
      }
    }
  }
  return out
}
function crew(v:Facts,property:string,kind:string) {
  const members=(v.retinue as {members?:Record<string,{post?:{property:string;kind:string}}>})?.members ?? {}
  return Object.keys(members).filter(id=>members[id]?.post?.property===property && members[id]?.post?.kind===kind)
}
function hazards(f:Facts,r:WorldRegistry,x:Plot) {
  const h=f.housing?.homes?.[x.property ?? '']
  const security=(h?.security ?? 0)+(h?.mods.reduce((a,b)=>a+Number(r.homeMods.get(b)?.effect.security ?? 0),0) ?? 0)+20*crew(f,x.property ?? '','guard').length
  const fringe=!!r.properties.get(x.property ?? '')?.riskTags?.some(y=>['camp','outpost'].includes(y))
  return {security,fringe}
}
function skill(v:Facts,plot:Plot) {
  return Math.max(actor(v).skills?.farming ?? 0,...crew(v,plot.property ?? '','farmer').map(id=>actor(v,id).skills?.farming ?? 0))
}
function farm(t:Plan,s:Husbandry,v:Facts,r:WorldRegistry,o:WorldOp,c:DepthCtx) {
  const a=o.action, id=String(o.plot ?? '')
  if (a==='lease') {
    if (c.city!=='alden') return need(t,'G2','请前往奥尔登田畴租地',placeName(r,c.city),'奥尔登') // gate:G2
    const old=s.plots[id]
    const key=old?.until && !old.commission ? old.id : 'lease.' + ++s.serial
    const row=s.plots[key] ?? {id:key,city:'alden'}
    row.until=Math.max(row.until ?? 0,c.tick)+30*48
    s.plots[key]=row
    t.p.cost.li=300
    t.p.gain.push('奥尔登田畴 '+placeName(r,key,'租田')+' 租至第'+(dayAt(row.until)+1)+'天')
    return
  }
  if (a==='wick') {
    t.p.cost.items={'crop.rush':1}
    s.wick=true
    t.p.gain.push('编好并换上灯芯，灯油消耗 −5%')
    return
  }
  const plot=plots(s,v,r).find(x=>x.id===id)
  if (!plot) return need(t,'G5','请选择 1 块菜圃、暖房或租田') // gate:G5
  if (plot.city!==c.city) return need(t,'G2','请前往地块所在城 '+placeName(r,plot.city),placeName(r,c.city),placeName(r,plot.city)) // gate:G2
  if (plot.until!=null && plot.until<c.tick) return need(t,'G8','田期已过，请续租 1 季或领取新委托') // gate:G8
  s.plots[id]=plot
  const level=skill(v,plot)
  if (a==='sow') {
    if (plot.plant && !plot.plant.wilted) return need(t,'G8','田里尚有 1 株作物，收割后可再播种') // gate:G8
    const def=cropOf(r,String(o.crop)) ?? cropOf(r,'crop.'+o.crop)
    if (!def) return need(t,'G5','请在种子名录选 1 种作物') // gate:G5
    if (def.city && !plot.greenhouse && plot.city!==def.city) return need(t,'G2','雪菌需在暖房或维尔克播种',placeName(r,plot.city),placeName(r,def.city)) // gate:G2
    const rain = /rain|雨/.test(String((v.weather as {kind?:string})?.kind ?? (v.time as StatDataTime)?.weather?.kind ?? v.weather ?? '')) || !!v.where?.tags?.includes('rain')
    plot.plant={crop:def.id,stage:0,left:def.days[0]!,bonus:0,rain}
    t.p.cost.items={[def.seed]:1}
    t.p.gain.push('播下'+def.name+'，约'+def.days.reduce((a,b)=>a+b,0)+'天收获',rain?'雨播前两阶段枯萎率减半':'露土生根')
  } else {
    const p=plot.plant, crop=p && cropOf(r,p.crop)
    if (!p || !crop || p.wilted) return need(t,'G5','田里没有活株，请先播种 1 份') // gate:G5
    if (a==='harvest') {
      if (p.stage<4) return need(t,'G8',crop.name+'尚处'+stages[p.stage]+'，还需'+(p.left+crop.days.slice(p.stage+1).reduce((a,b)=>a+b,0))+'天',p.stage,4) // gate:G8
      const out=yieldOf(p,crop,level)
      const {n,weight}=out
      const meta={commission:plot.commission,plot:id,item:p.crop,n,weight,q:out.q}
      t.emit.push({k:'gather',actor:'pc',skill:'farming',amount:n,meta})
      if (!plot.commission) {
        t.give.push({id:p.crop,n,q:out.q,...(out.temper ? {temper:out.temper} : {})})
        if (p.crop==='crop.wheat') t.give.push({id:'prod.straw',n:1})
        if (crop.soul) t.jug=crop.soul
        delete plot.plant
      } else delete s.plots[id]
      if (plot.commission) t.p.next='实收 '+weight+' / 委托目标 '+plot.weight
      t.p.gain.push((plot.commission?'交割':'收获')+crop.name+' ×'+n+'，重'+weight+'，品质'+out.q+(out.temper?'，材料回火 +3':'')+(t.jug?'，魂 +'+t.jug+'厘':''))
      return
    }
    if (p.stage>=4) return need(t,'G8','已成熟，请收割 1 次后再照料下一株') // gate:G8
    if (a==='tend') {
      t.p.cost.stamina=6
      if (!p.focus) {
        p.focus=o.focus==='quality'?'quality':'yield'
        if (p.focus==='quality') p.bonus++
      }
      p.left=Math.ceil(p.left/2)
      t.p.gain.push('沿用'+(p.focus==='quality'?'品质':'产量')+'方向，本阶段余'+p.left+'天')
    } else if (a==='fertilize') {
      t.p.cost.items={'itm.compost':1}
      if (p.focus==='quality') p.bonus++
      advanceStage(p,crop)
      t.p.gain.push('立即进入'+stages[p.stage])
    } else return need(t,'G5','请选 1 项耕作方式') // gate:G5
  }
  const p=plot.plant!, out=yieldOf(p,cropOf(r,p.crop)!,level)
  const {fringe,security}=hazards(v,r,plot)
  if (fringe) t.p.gain.push('每日兽害 '+pct(.05*Math.max(0,1-security/100)))
  t.p.next='本阶段枯萎率'+pct(chance(p,level))+'，预计'+out.n+'份，品质'+out.q
}
type StatDataTime = {weather?:{kind?:string}}
function newborn(id:string,species:string,age=0):Animal {
  return {id,species,...(species.startsWith('revived_')?{art:species}:{}),age,health:1,fed:0,breed:true,produce:true}
}
function rates(p:Pen) {
  const crowd=Math.max(0,(p.animals.length-p.cap)/p.cap), mult=Math.max(0,1-crowd)
  return {crowd,birth:.1*mult,production:.5*mult,illness:Math.min(1,.02*p.manure/(p.animals.length+1))}
}
export const sanitation = (bulk:boolean) => bulk ? {power:.5,days:1} : {power:1,days:5}
export function penDay(pen:Pen,r:WorldRegistry,day:number,seed:string) {
  const p=structuredClone(pen),draw=random(seed)
  p.manure+=p.animals.length
  const risk=rates(p), ill=p.animals.some(a=>!a.isolated && a.health<1)
  const pairs=new Set<string>(), babies:Animal[]=[]
  for (const a of p.animals) {
    const def=breedOf(r,a.species)
    if (!def) continue
    a.age++
    const probability=1-(1-risk.illness)*(ill && !a.isolated ? .8 : 1)
    if (draw()<probability*(1-(a.clean?.power ?? 0))) a.health=.5
    if (a.clean && --a.clean.days===0) delete a.clean
    if (a.age<def.adultDays) continue
    if (a.breed && !a.isolated) {
      if (pairs.delete(a.species)) {
        if (draw()<risk.birth) babies.push(newborn('born.'+ ++p.serial,a.species))
      } else pairs.add(a.species)
    }
    if (a.produce && def.product && def.product!=='freight' && draw()<risk.production*a.health) {
      p.products.push({id:def.product,q:Math.min(5,a.fed),day,n:1,perishable:def.perishable})
    }
  }
  p.animals.push(...babies)
  for (const x of p.products) if (x.perishable && day-x.day>30) {
    x.id='prod.spoiled'; x.perishable=false; x.q=0
  }
  return {pen:p,...risk,babies:babies.length}
}

function penFor(s:Husbandry,v:Facts,r:WorldRegistry,id:string) {
  const mods = v.housing?.homes?.[id]?.mods ?? []
  const cap = mods.reduce((n,x)=>n+Number(r.homeMods.get(x)?.effect.pen ?? 0),0)
  if (!cap) return
  const p = s.pens[id] ??= {cap,animals:[],products:[],manure:0,serial:0}
  p.cap=cap
  return p
}
function ranch(t:Plan,s:Husbandry,v:Facts,r:WorldRegistry,o:WorldOp,c:DepthCtx) {
  const property=String(o.property ?? v.where?.building ?? ''), mods=v.housing?.homes?.[property]?.mods ?? []
  if (o.action==='compost') {
    if (!mods.includes('mod.compost')) return need(t,'G2','请在住宅安装 1 个堆肥桶') // gate:G2
    const item=String(o.item ?? 'prod.manure'),n=quantity(t,o.n)
    if (!['prod.manure','prod.straw','prod.spoiled'].includes(item)) return need(t,'G5','请选 1 种粪料、稻草或腐坏食物') // gate:G5
    t.p.cost.items={[item]:n}
    s.compost.push({property,n,due:c.tick+7*48})
    t.p.gain.push('7 天后熟堆肥 +'+n)
    return
  }
  const p=penFor(s,v,r,property)
  if (!p) return need(t,'G2','请在地产加装 1 级畜栏，每级 6 头') // gate:G2
  const id=String(o.animal ?? o.member ?? '')
  if (o.action==='buy' || o.action==='register') {
    const species=o.action==='register'?s.waiting[id]:String(o.species)
    const breed=species && breedOf(r,species)
    if (!breed || (o.action==='buy' && breed.price===null)) return need(t,'G5','请选择 1 头在售牲畜或待登记活体') // gate:G5
    if (o.action==='buy') t.p.cost.li=breed.price!
    else delete s.waiting[id]
    p.animals.push(newborn(o.action==='buy'?'animal.'+ ++s.serial:id,breed.id,breed.adultDays))
    t.p.gain.push(breed.name+' +1，栏内'+p.animals.length+'/'+p.cap+'头')
  } else if (o.action==='collect') {
    t.give.push(...p.products.map(({id,n,q})=>({id,n,q})))
    if (p.manure) t.give.push({id:'prod.manure',n:p.manure})
    t.p.gain.push('取走'+p.products.length+'份产物，粪料 +'+p.manure+'，其中变质 '+p.products.filter(x=>x.id==='prod.spoiled').length+' 份')
    p.products=[]; p.manure=0
  } else {
    const bulk=!!o.bulk || id==='all'
    if (bulk && !mods.includes('mod.ledger_desk')) return need(t,'G2','批量操作请安装 1 座账房台，也可逐头处理') // gate:G2
    const targets=p.animals.filter(a=>bulk || a.id===id)
    if (!targets.length) return need(t,'G5','栏内未找到目标，请选 1 头牲畜') // gate:G5
    if (o.action==='feed') {
      const med=o.item==='dish.medicinal'
      if (med) t.p.cost.items={'dish.medicinal':targets.length}
      for (const a of targets) {
        if (med) a.health=1
        if (a.lastFed!==s.day) { a.fed++; a.lastFed=s.day! }
      }
      t.p.gain.push((med?'药膳恢复健康':'喂养')+' ×'+targets.length+'，品质按喂养天数升至 5')
    } else if (o.action==='clean') {
      const fx=sanitation(bulk)
      for (const a of targets) a.clean={...fx}
      t.p.gain.push('消毒 '+targets.length+' 头，染病率 −'+pct(fx.power)+'，持续'+fx.days+'天')
    } else if (o.action==='toggle' || o.action==='isolate') {
      const key=o.action==='isolate'?'isolated':o.switch==='produce'?'produce':'breed'
      for (const a of targets) a[key]=typeof o.on==='boolean'?o.on:!a[key]
      t.p.gain.push(({isolated:'隔离',produce:'产出',breed:'繁殖'})[key]+'，开启'+targets.filter(x=>x[key]).length+'/'+targets.length)
    } else return need(t,'G5','请选择 1 项畜栏操作') // gate:G5
  }
  const x=rates({...p,manure:p.manure+p.animals.length})
  t.p.next='每对繁殖 '+pct(x.birth)+'，健康成畜产出 '+pct(x.production)+'，粪料染病 '+pct(x.illness)+'，同栏传染 20%'
}
export const husbandryModule=domain('husbandry',['farm','ranch'],empty,data,(t,s,v,r,o,c)=>{
  s.day ??= dayAt(c.tick)
  if (o.op==='farm') farm(t,s,v,r,o,c)
  else ranch(t,s,v,r,o,c)
},(s,v,r)=>{
  const entries:{label:string;op:WorldOp}[]=[]
  if (v.where?.city==='alden') entries.push({label:'租一季田',op:{op:'farm',action:'lease'}})
  for (const x of plots(s,v,r).filter(x=>x.city===v.where?.city)) {
    const add=(action:string,label:string,extra={})=>entries.push({label:placeName(r,x.id,'菜圃')+' '+label,op:{op:'farm',action,plot:x.id,...extra}})
    if (!x.plant || x.plant.wilted) for (const d of r.depth.crops.values()) add('sow','种'+d.name,{crop:d.id})
    else if (x.plant.stage===4) add('harvest','收割')
    else {
      if (x.plant.focus!=='quality') add('tend','增产',{focus:'yield'})
      if (x.plant.focus!=='yield') add('tend','提质',{focus:'quality'})
      add('fertilize','施肥')
    }
    if (x.until && !x.commission) add('lease','续租')
  }
  if (have(v,'crop.rush')) entries.push({label:'编换灯芯',op:{op:'farm',action:'wick'}})
  for (const {id,mods} of Object.values(v.housing?.homes ?? {})) {
    const add=(action:string,label:string,extra={})=>entries.push({label:placeName(r,id,'畜栏')+' '+label,op:{op:'ranch',property:id,action,...extra}})
    if (mods.includes('mod.compost')) for (const item of ['prod.manure','prod.straw','prod.spoiled']) add('compost','堆肥·'+r.items.get(item)?.name,{item})
    if (!mods.includes('mod.pen')) continue
    for (const d of r.depth.livestock.values()) if (d.price!=null) add('buy','买'+d.name,{species:d.id})
    for (const [i,animal] of Object.keys(s.waiting).entries()) add('register','入栏 · 待登记第 '+(i+1)+' 头',{animal})
    add('collect','取产物和粪料')
    const ids=s.pens[id]?.animals.map(a=>a.id) ?? []
    if (mods.includes('mod.ledger_desk') && ids.length) ids.push('all')
    for (const [i,animal] of ids.entries()) {
      const target=animal==='all'?'全栏':'第 '+(i+1)+' 头'
      add('feed',target+' 喂食',{animal}); add('clean',target+' 消毒',{animal})
      add('toggle',target+' 切换繁殖',{animal}); add('toggle',target+' 切换产出',{animal,switch:'produce'})
      if (animal!=='all') add('isolate',target+' 切换隔离',{animal})
      if (have(v,'dish.medicinal')) add('feed',target+' 喂药膳',{animal,item:'dish.medicinal'})
    }
  }
  return entries
})
husbandryModule.observe=(state,r,signals,c)=>{
  const jobs=signals.filter(x=>x.k==='job' && x.meta && (x.meta.revived || x.meta.leasePlot || x.meta.breeder || x.meta.commission))
  if (!jobs.length) return {state,hooks:[]}
  const s=structuredClone(husbandryModule.read(state)),v=facts(state),hooks:Hook[]=[]
  s.day ??=dayAt(c.tick)
  for (const sig of jobs) {
    if (sig.k!=='job' || !sig.meta) continue
    const m=sig.meta
    if (m.leasePlot) {
      const field=m.leasePlot as Commission
      temporary(s,r,field,c.city ?? 'alden')
      const p=s.plots['field.'+field.id]?.plant
      if (p) hooks.push({id:'h.farm.'+field.id,kind:'farm',must:false,text:'临时田已结实，距成熟 '+p.left+' 天，施肥可立即催熟，目标重量 '+field.weight})
    }
    else if (m.commission && (m.credit!=null || m.fame!=null)) delete s.plots['field.'+m.commission]
    const live=(m.revived ?? m.breeder) as {id:string;as:string;species:string;property?:string;remove?:boolean}|undefined
    if (!live || (!m.breeder && live.as!=='livestock')) continue
    const def=breedOf(r,live.species)
    if (!def) continue
    const home=live.property ?? Object.values(v.housing?.homes ?? {}).find(h=>h.mods.includes('mod.pen'))?.id
    const pen=home && penFor(s,v,r,home)
    if (m.breeder) for (const p of Object.values(s.pens)) p.animals=p.animals.filter(a=>a.member!==live.id)
    if (live.remove) continue
    if (pen) pen.animals.push({...newborn(live.id,live.species,def.adultDays),...(m.breeder?{member:live.id}:{})})
    else if (!m.breeder) s.waiting[live.id]=live.species
    hooks.push({id:'h.ranch.'+live.id,kind:'ranch',must:false,text:def.name+(pen?'入栏 '+home:'已入名册，建畜栏后登记')})
  }
  return {state:{...state,husbandry:s},hooks}
}
husbandryModule.advance=(v,r,tick,seed,events)=>{
  const before=husbandryModule.read(v)
  if (before.day==null || (before.day>=dayAt(tick) && !before.compost.some(x=>x.due<=tick))) return v
  const s=structuredClone(before), state={...v,husbandry:s}, f=facts(v), t=plan()
  const note=(id:string,text:string)=>events.push({id:'h.farm.'+id+'.'+s.day,kind:'farm',text,must:false})
  for (let day=before.day+1;day<=dayAt(tick);day++) {
    s.day=day
    for (const x of Object.values(s.plots)) {
      const p=x.plant, crop=p && cropOf(r,p.crop)
      if (!p || !crop || p.wilted || p.stage>=4 || (x.until && x.until<day*48)) continue
      const {security,fringe}=hazards(f,r,x)
      x.plant=cropDay(p,crop,skill(f,x),seed+x.id+day,fringe,security).plant
      if (x.plant.wilted || x.plant.stage!==p.stage) note(x.id,crop.name+' '+(x.plant.wilted?'枯萎，可重新播种':stages[x.plant.stage]))
    }
    for (const [id,p] of Object.entries(s.pens)) {
      if (!penFor(s,f,r,id)) continue
      if (crew(f,id,'rancher').length) for (const a of p.animals) if (a.lastFed!==day) { a.fed++;a.lastFed=day }
      const result=penDay(p,r,day,seed+'|'+id+'|'+day)
      s.pens[id]=result.pen
      const sick=result.pen.animals.filter(x=>x.health<1).length
      note(id,'畜栏 '+id+' 新生'+result.babies+'，新产物'+(result.pen.products.length-p.products.length)+'，染病'+sick+'，粪料'+result.pen.manure)
    }
  }
  const n=s.compost.filter(x=>x.due<=tick).reduce((a,x)=>a+x.n,0)
  if (n) {
    s.compost=s.compost.filter(x=>x.due>tick)
    t.give.push({id:'itm.compost',n}); transact(state,t);note('compost','熟堆肥 +'+n)
  }
  return state
}
husbandryModule.mods=(v,_r,id)=>{
  const s=husbandryModule.read(v)
  const horse=Object.values(s.pens).some(p=>p.animals.some(a=>a.species==='revived_horse' && a.produce))
  return id==='pc'?{...(s.wick?{oilMul:.95}:{}),...(horse?{freightMul:1.2}:{})}:{}
}
husbandryModule.project=(v,r)=>{
  const s=husbandryModule.read(v)
  return {depth:{plots:plots(s,facts(v),r).map(x=>[x.id,x.plant?.crop,x.plant?.wilted?'枯萎':stages[x.plant?.stage ?? -1],x.plant?.left]),
    pens:Object.values(s.pens).map(p=>[p.animals.length,p.cap,p.products.length,p.manure]),waiting:Object.keys(s.waiting)}}
}
