import { actorName, itemName, placeName } from './growth.ts'
import data from '../../content/depth/enterprise.json' with {type:'json'}
import type { WorldRegistry, WorldOp, V2State } from './contracts.ts'
import type { DepthCtx, DepthSignal, GearInstance } from './depth-types.ts'
import { actor, bound, dayAt, domain, effect, facts, need, plan, quantity, random, transact, type Facts, type Plan } from './gathering.ts'

type Offer = { item:string; n:number; value:number; category:string; pf:number; bought?:boolean; gear?:boolean; uid?:string; protected?:boolean }
type Keeper = { presence:number; trade:number; days:number; feats:string[]; host?:boolean; lastSale?:number }
type Shop = { keeper:string; sold:number; stock:Offer[]; specialty?:string; since?:number }
type Exhibit = { item:string; value:number; species?:string; tier?:number; darkAge?:number; uid?:string; relic?:boolean }
type Order = { id:string; recipe:string; input:string; n:number; quantity:number; li:number; jug:number; output:string; amount:number; ticks:number }
type Workshop = { queue:Order[]; at:number; progress:number; deadline:number; currency?:string }
type Business = { property:string; city:string; opened:number; shop?:Shop; workshop?:Workshop; exhibits:Record<string,Exhibit>
  sold:number; income:number; customers:number; net:Record<number,number>; fraction:number; debt:number }
type Enterprise = { businesses:Record<string,Business>; keepers:Record<string,Keeper>; serial:number; tick?:number }
const empty=():Enterprise=>({businesses:{},keepers:{},serial:0})
const level=(n:number)=>[10,30,70,150,300].filter(x=>x<=n).length
function perk(k:Keeper,name:'perTrade'|'price'|'customers',r?:WorldRegistry) {
  return k.feats.reduce((sum,id)=>{
    const row=r?.depth.keeperFeats.get(id) ?? data.depth.keeperFeats.find(x=>x.id===id)
    return sum+Number(row?.[name] ?? 0)
  },0)
}
const keeperOf=(v:Facts,id:string,k?:Keeper):Keeper=>{
  const a=actor(v,id)
  return {days:0,feats:[],...k,presence:a.attrs?.presence ?? k?.presence ?? 0,trade:a.skills?.trade ?? members(v)[id]?.skills?.trade ?? k?.trade ?? 0,host:a.feats?.includes('feat.host') ?? false}
}
export function saleTerms(shop:Shop,x:Offer,k:Keeper,day:number,r?:WorldRegistry) {
  const ramp=bound((day-(shop.since ?? day-10))/10,0,1)
  const specialty=!shop.specialty ? 1 : x.category===shop.specialty ? 1.2*ramp : .8
  const chance=Math.min(1,.35*specialty/(x.pf*x.pf)*(1+.01*k.trade))
  const price=x.value*x.pf*(1+.004*k.presence)*(1+perk(k,'price',r))
  const li=x.gear && x.bought ? Math.min(Math.round(price),Math.floor(x.value*.5*specialty)) : Math.round(price)
  return {chance,li,specialty}
}
export function shopDay(shop:Shop,keeper:Keeper,day:number,seed:string,env:{busy?:boolean;traffic?:number;present?:boolean;registry?:WorldRegistry}={}) {
  const next=structuredClone(shop), k=structuredClone(keeper), draw=random(seed)
  const rank=level(next.sold)
  const customers=env.present===false ? 0 : Math.floor((2+rank+Math.floor(k.presence/5)+(env.busy?2:0)+Number(!!k.host)+perk(k,'customers',env.registry))*(env.traffic ?? 1))
  const sales:{item:string;li:number;uid?:string}[]=[]
  const extra=env.present!==false ? k.trade*perk(k,'perTrade',env.registry) : 0
  for (let i=0;i<customers;i++) {
    let budget=300*(1+.5*rank)*(.5+draw())
    for (const x of next.stock) {
      if (!x.n) continue
      const {li,chance}=saleTerms(next,x,k,day,env.registry)
      if (budget<li || draw()>=chance) continue
      budget-=li; x.n--; next.sold++
      sales.push({item:x.item,li,...(x.uid?{uid:x.uid}:{})})
    }
  }
  next.stock=next.stock.filter(x=>x.n)
  const earned:number[]=[]
  if (sales.length && k.lastSale!==day) {
    k.days++; k.lastSale=day
    if ([30,120].includes(k.days)) earned.push(k.days)
  }
  return {shop:next,keeper:k,customers,sales,extra,earned,level:level(next.sold),income:extra+sales.reduce((a,x)=>a+x.li,0)}
}
export function galleryValue(entries:Exhibit[]) {
  const seen=new Map<string,number>()
  return entries.reduce((sum,x)=>{
    const n=seen.get(x.item) ?? 0
    seen.set(x.item,n+1)
    return sum+x.value*(.5**n)*.002
  },0)
}
export function uniqueRank(entries:Exhibit[],deepest:number) {
  const counted=new Set<string>()
  let u=0
  for (const x of entries) {
    if (!x.species || !/^itm\.specimen[._]/.test(x.item) || counted.has(x.species) || (x.darkAge ?? 0)>=2*Math.max(1,deepest)) continue
    counted.add(x.species); u+=x.tier ?? 1
  }
  return u
}
export function workshopCatchUp(workshop:Workshop,tick:number,artisans=0,speed=1) {
  const next=structuredClone(workshop)
  const elapsed=Math.max(0,Math.min(tick,next.deadline)-next.at)
  let work=next.progress+elapsed*(1.5**artisans)*speed
  const output:Record<string,number>={}
  let sealed=0
  while (next.queue.length) {
    const x=next.queue[0]!, count=Math.min(x.quantity,Math.floor(work/x.ticks))
    if (!count) break
    x.quantity-=count; work-=count*x.ticks
    if (x.output) output[x.output]=(output[x.output] ?? 0)+count*x.amount
    else sealed+=count*100
    if (!x.quantity) next.queue.shift()
  }
  next.progress=next.queue.length ? work : 0
  next.at=Math.max(next.at,tick)
  return {workshop:next,output,sealed,elapsed,cutoff:next.deadline}
}
const gearOf=(v:V2State,uid:string)=>(v.forge as {gear?:Record<string,GearInstance>})?.gear?.[uid]
function value(r:WorldRegistry,id:string) {
  const price=(r.items.get(id) ?? r.weapons.get(id) ?? r.armor.get(id) ?? r.ammo.get(id))?.price ?? r.relics.get(id)?.value
  return price ? Math.round((price[0]+price[1])/2) : 0
}
function category(r:WorldRegistry,id:string) {
  const item=r.items.get(id)
  const tags=[item?.category,...item?.tags ?? []]
  if (r.weapons.has(id) || r.armor.has(id) || r.ammo.has(id)) tags.push('arms')
  return String([...r.depth.specialties.values()].find(x=>(x.tags as string[]).some(y=>tags.includes(y)))?.id ?? 'general')
}
type Member = {skills?:Record<string,number>;post?:{property:string;kind:string};contract?:{until:number};expired?:boolean;temp?:object}
function members(v:Facts) {return (v.retinue as {members?:Record<string,Member>})?.members ?? {}}
function fee(t:Plan,input:unknown) {
  const pf=Number(input ?? 1)
  const n=Number.isFinite(pf)?bound(pf,.8,2):1
  if (pf!==n) t.p.gain.push('价系已按 '+n.toFixed(1)+' 计')
  return n
}
function trading(t:Plan,b:Business,s:Enterprise,v:Facts,r:WorldRegistry,o:WorldOp,c:DepthCtx) {
  const home=v.housing!.homes![b.property]!, stock=home.storage ?? {}
  const day=dayAt(c.tick), a=o.action
  const shop=b.shop ??= {keeper:'pc',stock:[],sold:0}
  if (a==='open' || a==='keeper') {
    const keeper=String(o.keeper ?? o.member ?? shop.keeper)
    const m=members(v)[keeper]
    if (keeper!=='pc' && (!m || m.temp || m.expired) && !v.party?.some(x=>x.id===keeper)) return need(t,'G5','请指派 1 名在约同伴或主角') // gate:G5
    if (shop.keeper!=='pc' && shop.keeper!==keeper) t.emit.push({k:'job',actor:shop.keeper,meta:{unpost:b.property}})
    shop.keeper=keeper
    s.keepers[keeper]=keeperOf(v,keeper,s.keepers[keeper])
    if (keeper!=='pc') t.emit.push({k:'job',actor:keeper,meta:{post:{kind:'shopkeeper',property:b.property}}})
    t.p.gain.push('店长 '+actorName(v,keeper)+'，'+(keeper==='pc'?'在店时营业':'驻店经营，不占随行名额'))
    return
  }
  const k=s.keepers[shop.keeper] = keeperOf(v,shop.keeper,s.keepers[shop.keeper])
  if (a==='specialize') {
    const id=String(o.specialty ?? o.category ?? '')
    const spec=r.depth.specialties.get(id)
    if (id && !spec) return need(t,'G5','请从铺面名录选择 1 个专营品类') // gate:G5
    if (shop.specialty!==id) shop.since=day
    shop.specialty=id
    t.p.gain.push(id?'专营'+spec?.name+'，匹配系数 10 天线性升至 1.2，其他品类 ×0.8':'不设专营，系数 1','照常营业')
    return
  }
  if (a==='feat') {
    const id=String(o.feat)
    const feat=r.depth.keeperFeats.get(id)
    if (!feat || k.feats.includes(id)) return need(t,'G5','请选择 1 项未领的掌柜心得') // gate:G5
    const milestone=[30,120][k.feats.length]
    if (!milestone) return need(t,'G5','掌柜已领完 2 项心得') // gate:G5
    if (k.days<milestone) return need(t,'G8','下次心得需成交'+milestone+'日',k.days,milestone) // gate:G8
    k.feats.push(id); t.p.gain.push('领悟'+feat.name)
    return
  }
  const uid=String(o.uid ?? ''),gear=gearOf(v,uid),item=gear?.base ?? String(o.item)
  const row=shop.stock.find(x=>uid ? x.uid===uid : x.item===item)
  if (a==='stock') {
    const n=quantity(t,o.n),def=r.items.get(item)
    if (!value(r,item) || def?.category==='furniture' || def?.tags.includes('furniture')) return need(t,'G5','请选择仓内 1 件可售货物，家具和车货不在货单上') // gate:G5
    const available=Object.hasOwn(stock,item)?stock[item]!:0
    if (n>available) return need(t,'G1','地产仓库需备货'+n+'件',available,n) // gate:G1
    const x:Offer={item,n,value:value(r,item),category:category(r,item),pf:fee(t,o.pf),
      bought:!!gear?.origin.bought || gear?.origin.kind==='shop',gear:!!gear,protected:home.mods.includes('mod.display_case'),...(gear?{uid}:{})}
    shop.stock.push(x)
    t.meta.storage={property:b.property,item,delta:-n,...(gear?{uid}:{})}
    const sale=saleTerms(shop,x,k,day,r)
    const standard=300*(1+.5*level(shop.sold))
    t.p.next='客人预算 '+Math.round(standard*.5)+'–'+Math.round(standard*1.5)+' 厘；'+(x.protected?'陈列柜保护':'普通货架')
    t.p.gain.push('上架'+itemName(r,item)+' ×'+n+'，预算足时成交率'+ +(sale.chance*100).toFixed(2)+'%，单价'+sale.li+'厘')
    return
  }
  if (!row) return need(t,'G5','请选择货单上 1 件商品') // gate:G5
  if (a==='unstock') {
    const n=quantity(t,o.n ?? row.n)
    if (n>row.n) return need(t,'G1','下架'+n+'件',row.n,n) // gate:G1
    row.n-=n; shop.stock=shop.stock.filter(x=>x.n)
    t.meta.storage={property:b.property,item,delta:n,...(row.uid?{uid:row.uid}:{})}
    t.p.gain.push('退回仓内'+itemName(r,item)+' ×'+n)
  } else if (a==='price') {
    row.pf=fee(t,o.pf)
    const sale=saleTerms(shop,row,k,day,r)
    t.p.gain.push('每件'+sale.li+'厘，预算足时成交率'+ +(sale.chance*100).toFixed(2)+'%')
  } else need(t,'G5','请选择 1 项铺面操作') // gate:G5
}

function workshop(t:Plan,b:Business,s:Enterprise,v:Facts,r:WorldRegistry,o:WorldOp,c:DepthCtx) {
  const w=b.workshop ??= {queue:[],at:c.tick,progress:0,deadline:c.tick+1440}
  w.deadline=c.tick+1440
  const currency=String(o.currency ?? r.cities.get(b.city)?.localCurrency?.id ?? 'coin.'+b.city)
  if (o.pay==='coins') {
    if (c.city!==b.city || !r.currencies.get(currency)?.validIn.includes(b.city)) return need(t,'G4','本地币限在'+placeName(r,b.city)+'支付',placeName(r,c.city),placeName(r,b.city)) // gate:G4
    w.currency=currency
  } else if (o.pay==='zhan') delete w.currency
  t.p.next='维护每日 30 厘，离开后补算截止第'+(dayAt(w.deadline)+1)+'日（第'+w.deadline+'段），回到作坊继续处理'
  if (o.action==='cancel') {
    const index=w.queue.findIndex(x=>o.id ? x.id===o.id : x.recipe===o.recipe)
    if (index<0) return need(t,'G5','请从队列中选择 1 个未完工批次') // gate:G5
    const x=w.queue.splice(index,1)[0]!
    if (!index) w.progress=0
    if (x.input) t.give.push({id:x.input,n:x.n*x.quantity})
    t.li=x.li*x.quantity; t.jug=x.jug*x.quantity
    t.p.gain.push('撤回'+x.quantity+'件原料，返还'+t.li+'厘及餐壶魂'+t.jug+'厘')
    return
  }
  const def=r.depth.workshopRecipes.get(String(o.recipe)) as typeof data.depth.workshopRecipes[number]|undefined
  if (!def || o.action!=='queue') return need(t,'G5','请在白炉作坊选择 1 份配方') // gate:G5
  const material=String(o.material ?? 'grey_iron').replace(/^(mat\.|itm\.ore\.)/,'')
  const input=def.input?.replace('*',material) ?? '', output=def.output?.replace('*',material) ?? ''
  if (input && !r.items.has(input)) return need(t,'G5','请选择 1 种已登记矿石') // gate:G5
  const n=quantity(t,o.n)
  w.queue.push({id:'batch.'+ ++s.serial,recipe:def.id,input,output,quantity:n,n:def.n,li:def.li,jug:def.jug,ticks:def.ticks,amount:def.amount})
  t.p.cost.li=def.li*n
  if (input) t.p.cost.items={[input]:n*def.n}
  t.jug=-def.jug*n
  t.p.gain.push(def.name+'，预计'+def.ticks*n+'段，产出'+(output?itemName(r,output):'封盏')+' ×'+n*def.amount+(t.jug?'，耗餐壶魂'+ -t.jug+'厘':''))
}
function exhibit(t:Plan,b:Business,s:Enterprise,v:Facts,r:WorldRegistry,o:WorldOp) {
  const slot=String(o.slot ?? 'slot.'+ ++s.serial),old=b.exhibits[slot]
  if (o.action==='remove') {
    if (!old) return need(t,'G5','请选择已陈列 1 件展品的格位') // gate:G5
    if (old.relic || old.uid) t.meta.display={item:old.item,uid:old.uid,remove:true}
    else t.give.push({id:old.item,n:1,...(old.darkAge!=null?{darkAge:old.darkAge}:{})})
    delete b.exhibits[slot]
    t.p.gain.push('取回'+itemName(r,old.item))
  } else if (o.action==='place') {
    if (Object.hasOwn(b.exhibits,slot) || Object.hasOwn(Object.prototype,slot)) return need(t,'G8','每格 1 件，请选任一新格或先取回') // gate:G8
    const uid=String(o.uid ?? o.item),gear=gearOf(v,uid),item=gear?.base ?? String(o.item)
    const specimen=/^itm\.specimen(?:_raw)?\./.test(item)
    const relic=v.pack?.relics?.find(x=>x.id===item && x.appraised)
    const entries=Object.values(s.businesses).flatMap(x=>Object.values(x.exhibits))
    const x:Exhibit={item,value:value(r,item)}
    if (gear && ['named','relicform'].includes(gear.quality) && !entries.some(x=>x.uid===uid)) x.uid=uid
    else if (relic && !entries.some(x=>x.item===item)) x.relic=true
    else if (specimen || item.startsWith('itm.rubbing.')) {
      t.p.cost.items={[item]:1}
      if (specimen) {
        const species=item.replace(/^itm\.specimen(?:_raw)?\./,'')
        x.species=species; x.tier=Number(r.depth.reviveTable.get(species)?.tier ?? r.monsters.get(species)?.tier ?? 1)
        x.darkAge=v.pack?.items?.find(x=>x.id===item)?.darkAge ?? 0
      }
    } else return need(t,'G5','请选 1 件未陈列的标本、拓片、已鉴定遗物或名作以上装备') // gate:G5
    if (x.relic || x.uid) t.meta.display={item,uid:x.uid,remove:false}
    b.exhibits[slot]=x
    t.p.gain.push('展位 '+slot.replace(/^slot\./,'')+' 放入 '+itemName(r,item)+' ×1')
  } else return need(t,'G5','请选择陈列馆的 1 项操作') // gate:G5
  const entries=Object.values(b.exhibits)
  t.p.next='日收入 '+galleryValue(entries).toFixed(2)+' 厘，独特等级 '+uniqueRank(entries,v.delve?.deepestClear ?? 1)
}
export const enterpriseModule=domain('enterprise',['shop','workshop','exhibit'],empty,data,(t,s,v,r,o,c)=>{
  const property=String(o.property ?? o.home ?? v.where?.building ?? '')
  const home=v.housing?.homes?.[property]
  const mod=o.op==='shop'?'mod.storefront':o.op==='workshop'?'mod.furnace_small':'mod.gallery'
  if (!home?.mods?.includes(mod) || home.tenure==='rent') return need(t,'G2','请在自有地产安装 1 处'+(r.homeMods.get(mod)?.name ?? '对应设施')) // gate:G2
  s.tick ??= c.tick
  const b=s.businesses[property] ??= {property,city:r.properties.get(property)?.city ?? c.city ?? '',opened:c.tick,
    exhibits:{},sold:0,income:0,customers:0,net:{},fraction:0,debt:0}
  if (o.op==='shop') trading(t,b,s,v,r,o,c)
  else if (o.op==='workshop') workshop(t,b,s,v,r,o,c)
  else exhibit(t,b,s,v,r,o)
},(s,v,r)=>{
  const list:{label:string;op:WorldOp;fields?:Record<string,string|string[]|number[]>}[]=[]
  for (const h of Object.values(v.housing?.homes ?? {})) {
    const b=s.businesses[h.id],property=h.id
    const add=(op:string,action:string,label:string,props={},fields?:Record<string,string|string[]|number[]>)=>
      list.push({label:placeName(r,h.id,'地产')+' '+label,op:{op,action,property,...props},...(fields?{fields}:{})})
    if (h.mods.includes('mod.storefront')) {
      add('shop',b?.shop?'keeper':'open',b?.shop?'指派店长':'开店',{keeper:'pc'},{keeper:[...new Set(['pc',...Object.keys(members(v)),...(v.party ?? []).map(x=>x.id)])]})
      for (const x of r.depth.specialties.values()) add('shop','specialize','专营'+x.name,{specialty:x.id})
      for (const [item,n] of Object.entries(h.storage ?? {})) if (n) add('shop','stock','上架 '+itemName(r,item),{item,n:1,pf:1},{n:'数量',pf:'价系 0.8–2.0'})
      for (const x of b?.shop?.stock ?? []) {
        add('shop','price','改价 '+itemName(r,x.item),{item:x.item,pf:x.pf},{pf:'价系 0.8–2.0'})
        add('shop','unstock','下架 '+itemName(r,x.item),{item:x.item})
      }
      if (b?.shop) for (const x of r.depth.keeperFeats.values()) add('shop','feat','领悟'+x.name,{feat:x.id})
    }
    if (h.mods.includes('mod.furnace_small')) {
      for (const x of r.depth.workshopRecipes.values()) add('workshop','queue',String(x.name),{recipe:x.id,n:1},
        {n:'数量',pay:['zhan','coins'],...(x.id==='ingot'?{material:[...r.items.keys()].filter(x=>x.startsWith('itm.ore.'))}:{})})
      for (const [i,x] of (b?.workshop?.queue ?? []).entries()) add('workshop','cancel','撤回第 '+(i+1)+' 批',{id:x.id})
    }
    if (h.mods.includes('mod.gallery')) {
      const items=[...(v.pack?.items ?? []).filter(x=>/^itm\.(specimen|rubbing)/.test(x.id)).map(x=>x.id),
        ...(v.pack?.relics ?? []).filter(x=>x.appraised).map(x=>x.id),
        ...Object.values((v.forge as {gear?:Record<string,GearInstance>})?.gear ?? {}).filter(x=>['named','relicform'].includes(x.quality)).map(x=>x.uid)]
      for (const item of items) add('exhibit','place','陈列 '+itemName(r,gearOf(v,item)?.base??item),{item},{slot:'新格位'})
      for (const [slot,x] of Object.entries(b?.exhibits ?? {})) add('exhibit','remove','取回 '+itemName(r,x.item),{slot})
    }
  }
  return list
})

function atPost(v:Facts,id:string,b:Business,kind:string,tick:number) {
  const m=members(v)[id]
  return m?.post?.kind===kind && m.post.property===b.property && !m.expired && (!m.contract || m.contract.until>tick)
}
function earn(b:Business,tick:number,li:number) {
  const season=Math.floor(tick/1440)
  b.net[season]=(b.net[season] ?? 0)+li
}
export function galleryRank(v:V2State) {
  const all=Object.values(enterpriseModule.read(v).businesses).flatMap(b=>Object.values(b.exhibits))
  return uniqueRank(all,facts(v).delve?.deepestClear ?? 1)
}
export function enterpriseTaxBase(v:V2State,season:number) {
  return Object.values(enterpriseModule.read(v).businesses).filter(b=>b.opened<=season*1440)
    .map(b=>({city:b.city,property:b.property,net:b.net[season] ?? 0}))
}
enterpriseModule.advance=(v,r,tick,seed,events)=>{
  const prev=enterpriseModule.read(v)
  if (prev.tick==null || prev.tick>=tick) return v
  const s=structuredClone(prev), state={...v,enterprise:s}
  for (const b of Object.values(s.businesses)) {
    const h=facts(state).housing?.homes?.[b.property]
    if (!h) continue
    const district=r.properties.get(b.property)?.district
    const busy=/market|busy/.test((district ?? '')+' '+r.cities.get(b.city)?.districts.find(x=>x.id===district)?.role)
    for (let start=prev.tick;start<tick;) {
      const f=facts(state)
      const day=dayAt(start),end=Math.min(tick,(day+1)*48)
      const t=plan(), emit:DepthSignal[]=[], lines:string[]=[]
      let net=0
      const w=b.workshop
      if (w && h.mods.includes('mod.furnace_small')) {
        if (f.where?.building===b.property) w.deadline=end+1440
        const artisans=Object.keys(members(f)).filter(id=>atPost(f,id,b,'artisan',start)).length
        const result=workshopCatchUp(w,end,artisans,effect(f,b.city,start,'workshopSpeed'))
        b.workshop=result.workshop
        for (const [id,n] of Object.entries(result.output)) {
          t.give.push({id,n}); net+=value(r,id)*n
          lines.push('完工 '+id+' ×'+n)
        }
        if (result.sealed) {t.li+=result.sealed; lines.push('装管 +'+result.sealed+'厘')}
        if (end%48===0) {
          net-=30
          b.debt+=30
          const currency=w.currency && r.currencies.get(w.currency)
          if (currency && f.where?.city===b.city && currency.validIn.includes(b.city)) {
            const n=Math.ceil(b.debt/currency.baseLiRate)
            if ((f.pack?.coins?.[currency.id] ?? 0)>=n) {
              t.p.cost.coins={[currency.id]:n}; b.debt=0; lines.push('维护 −'+n+currency.name)
            }
          }
        }
      }
      if (end%48===0) {
        b.sold=0; b.income=0; b.customers=0
        if (b.shop && h.mods.includes('mod.storefront')) {
          const id=b.shop.keeper, present=id==='pc'?f.where?.building===b.property:atPost(f,id,b,'shopkeeper',start)
          const result=shopDay(b.shop,keeperOf(f,id,s.keepers[id]),day+1,seed+'|'+b.property+'|'+day,
            {busy,present,registry:r,traffic:effect(f,b.city,start,'traffic')})
          b.shop=result.shop; s.keepers[id]=result.keeper; b.sold=result.sales.length; b.customers=result.customers
          b.income+=result.income
          lines.push('来客'+result.customers+'，成交'+b.sold+'件，掌柜'+result.keeper.days+'日'+(result.earned.length?'，可选心得':''))
          for (const sale of result.sales) emit.push({k:'trade',actor:id,skill:'trade',amount:1,meta:{...sale,property:b.property}})
        }
        if (h.mods.includes('mod.gallery')) {
          b.fraction+=galleryValue(Object.values(b.exhibits))
          const amount=Math.floor(b.fraction+1e-9)
          b.income+=amount; b.fraction=Math.max(0,b.fraction-amount)
        }
        t.li+=b.income; net+=b.income
        const paid=Math.min(b.debt,(facts(state).pack?.zhan ?? 0)+t.li)
        if (paid) { b.debt-=paid; t.li-=paid; lines.push('白炉维护 −'+paid+'厘') }
      }
      if (net) {
        earn(b,start,net)
        emit.push({k:'income',property:b.property,li:net,source:'enterprise'})
      }
      transact(state,t)
      if (lines.length || net) events.push({id:'h.income.'+b.property+'.'+end,kind:'enterprise',must:false,
        text:b.property+' '+lines.join('，')+'，净收入 '+net+'厘，余额变动 '+t.li+'厘',meta:{emit,property:b.property,tick:end}})
      start=end
    }
  }
  s.tick=tick
  return state
}
enterpriseModule.observe=(v,_r,signals,c)=>{
  const s=structuredClone(enterpriseModule.read(v))
  let changed=false
  for (const x of signals) {
    if (x.k==='income' && x.source!=='enterprise') {
      const b=s.businesses[x.property]
      if (b) {earn(b,c.tick,x.li);changed=true}
    } else if (x.k==='job') {
      const post=x.meta?.post as Member['post']
      const shop=post?.kind==='shopkeeper' && s.businesses[post.property]?.shop
      if (shop) {shop.keeper=x.actor;changed=true}
    }
  }
  return {state:changed?{...v,enterprise:s}:v,hooks:[]}
}
enterpriseModule.project=v=>{
  const s=enterpriseModule.read(v), list=Object.values(s.businesses), season=Math.floor((s.tick ?? 0)/1440)
  const bills=(v.assets as {bills?:{id:string;zhan:number}[]})?.bills ?? []
  const sum=(fn:(b:Business)=>number)=>list.reduce((a,b)=>a+fn(b),0)
  return {depth:{shops:list.filter(b=>b.shop).length,todaySales:sum(b=>b.sold),customers:sum(b=>b.customers),
    seasonNet:sum(b=>b.net[season] ?? 0),taxDue:bills.filter(x=>x.id.startsWith('tax.')).reduce((a,b)=>a+b.zhan,0),
    unique:galleryRank(v),gallery:sum(b=>galleryValue(Object.values(b.exhibits))),balance:facts(v).pack?.zhan ?? 0,
    staff:list.map(b=>[b.property,b.shop?.keeper,b.shop?.keeper && s.keepers[b.shop.keeper]?.days,b.shop?.sold,b.income,b.debt,b.workshop?.queue.length])}}
}
