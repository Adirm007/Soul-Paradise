import life from '../../content/life.json' with { type: 'json' }
import { primaryRoomId, TICKS_PER_DAY as DAY, type Property, type HomeMod, type StatData } from './contracts.ts'
import { cityInterior,roomSpan } from './interior.ts'
import { type Desk, type Menu, check, must, live, pos, str, ask, pay, income, moveItem, mark, price, priceScale, roll, note, contract, borrow, settleDebt, recover, sleep, at, person, high, SEASON } from './economy.ts'

type Address = Property & { exemptRace?: string; permit?: string; fitted?:string[] }
type Listing = Pick<Address,'id'|'name'|'district'|'tier'|'exemptRace'|'permit'|'restriction'|'fitted'> & {quality:number;riskTags:string[]}
type Tier = {sale:string;rent:string;minRent?:number;maxRent?:number;per:NonNullable<Property['rent']>['per'];modSlots:number}
const listings=life.properties as Listing[]
const tiers=life.propertyTiers as Record<Property['tier'],Tier>
const housing=life.housing
const {tenants,repairs,burglary,offer:negotiation,sale,rest,use:usage}=housing
const {loan}=life.economy.credit
const {nightTicks}=life.needs.sleep
const heatPrice=repairs.heat as [number,number]
const fallbackRent=tenants.fallbackRent as [number,number]

// 地段分位同时作用于挂牌价、租金及季度保养。季租的两档各有内侧分界。
export const defaultProperties:Address[]=listings.map((row):Address=>{
  const {id,name,district,quality,riskTags,tier,...extra}=row
  const city=id.split('.p.')[0]!
  const t=tiers[tier], [low,high]=priceScale[t.rent]!
  const band=(l:number,h:number):[number,number]=>[
    l+Math.round((h-l)*quality/housing.qualityScale),
    l+Math.round((h-l)*(quality+housing.qualitySpan)/housing.qualityScale)
  ]
  const price=band(...priceScale[t.sale]!),bunk=riskTags.includes('bunk')
  return {id,name,city,district,tier,riskTags,rooms:[primaryRoomId(id)],model:true,
    modSlots:t.modSlots,tenure:bunk?['rent']:['rent','buy'],
    rent:{per:t.per,li:band(t.minRent??low,t.maxRent??high)},...(!bunk?{price}:{}),
    maintenancePerSeason:Math.round(price[0]*housing.maintenanceRate),
    taxPerSeason:Math.round(price[0]*housing.taxRate),...extra}
})
export const defaultHomeMods:HomeMod[]=life.homeMods

type Tenant={id:string,name:string,until:number,rent:number,race:string}
type Home={
 id:string;tenure:'rent'|'buy';key:boolean;mods:string[];guests:string[];until?:number;nextTax:number
 storage:Record<string,number>;slots:Record<string,number>;paid:number;paper:string;condition:number
 ad?:{day:number,rent:number};tenant?:Tenant;proceeds:number;capacity:number
 deity?:string;wine?:number;plant?:number;heated?:boolean;lit?:boolean;visitors:StatData['present']
}
export type Housing={
 homes:Record<string,Home>;offers:Record<string,{tenure:Home['tenure'],quote:number,accepted:boolean}>
 escrow:Record<string,number>;breakIns:{tick:number,id:string,item:string,count:number}[]
}
const term=(p:Property)=>p.rent?.per==='night'?DAY:p.rent?.per==='week'?7*DAY:SEASON
function effects(d:Desk,h:Home){
 const all=h.mods.map(id=>d.r.homeMods.get(id)).filter(x=>x&&!x.retired).map(x=>x!.effect)
 const sum=(k:string)=>all.reduce((v,e)=>v+Number(e[k]??0),0)
 return {sum,has:(k:string)=>all.some(e=>!!e[k]),all}
}
function emptyUnit(d:Desk,h:Home){
 const a=d.s.housing
 for(const [id,n] of Object.entries(h.storage))a.escrow[id]=(a.escrow[id]??0)+n
 income(d,h.proceeds,'代管租金');delete a.homes[h.id]
 d.s.economy.contracts=d.s.economy.contracts.filter(c=>c.id!==h.paper)
}
function upkeep(d:Desk,cost:number,why:string){
 if(d.s.pack.zhan<cost)return false
 pay(d,cost,why,true);return true
}
export function propertyClock(d:Desk,dayChanged:boolean){
 const {housing:a,economy:e,where}=d.s
 for(const h of Object.values(a.homes)){
   const p=d.r.properties.get(h.id)
   if(!p)continue
   const lien=e.debts.find(x=>x.security===h.id&&x.due<=d.now)
   if(lien||h.until!==undefined&&h.until<=d.now){
     if(lien)settleDebt(d,lien.id)
     emptyUnit(d,h)
     note(d,p.name+(lien?' 抵押逾期，公证所已收房':' 租约到期')+'。余物可到公证所领取。','rent',{city:p.city},true);continue
   }
   if(h.tenant&&d.now>=h.tenant.until){
     h.proceeds+=h.tenant.rent
     note(d,h.tenant.name+' 已退房，'+p.name+' 有租金可领','rent',{city:p.city})
     delete h.tenant;h.condition=Math.max(0,h.condition-tenants.wear)
   }
   if(!dayChanged&&(h.tenure!=='buy'||h.nextTax>d.now))continue
   const fx=effects(d,h),tags=p.riskTags??[]
   if(dayChanged&&h.ad&&h.ad.day<Math.floor(d.now/DAY)&&!h.tenant){
     const paper=[...d.r.presses.values()].find(x=>x.city===p.city&&!x.retired)
     const key=h.id+'.'+d.now
     const name=tenants.names[Math.floor(roll(d,key)*tenants.names.length)]!
     const id=mark(d,'npc.tenant')
     const races=Object.entries<number|undefined>(d.r.cities.get(p.city??d.city)?.population.races??{})
     const total=races.reduce((sum,[,n])=>sum+(n??0),0)
     let draw=roll(d,'resident'+key)*total
     const race=races.find(([,n])=>(draw-=n??0)<0)?.[0]??d.s.pc.race
     h.tenant={name,id,race,until:d.now+tenants.days*DAY,rent:h.ad.rent}
     delete h.ad
     note(d,(paper?.name??'当地招租栏')+'的读者'+name+'接下了'+p.name+'一周的租约。','rent',{city:p.city,tenant:id,property:p.id})
   }
   if(h.tenure==='buy'&&d.now>=h.nextTax){
     h.nextTax+=SEASON
     const tax=p.taxPerSeason??0,fee=p.maintenancePerSeason??0
     if(!upkeep(d,tax+fee,'季度税费 '+p.name)){
       e.arrears+=tax+fee;h.condition=Math.max(0,h.condition-repairs.arrearsWear)
       note(d,p.name+'欠缴房税与保养费共'+(tax+fee)+'厘，后续收入抵扣。','rent',{city:p.city},true)
     }else {h.condition=housing.fullCondition;note(d,p.name+'缴税'+tax+'厘，维护'+fee+'厘','rent',{city:p.city})}
   }
   if(!dayChanged)continue
   h.heated=fx.has('heat')&&upkeep(d,price(d,heatPrice,'heat',p.city),'白炉供暖')
   h.lit=fx.has('keepLit')&&upkeep(d,repairs.light,'住宅留灯')
   if(where.building===p.id||h.tenant||h.guests.length)continue
   const guards=(d.s.retinue as {members?:Record<string,{post?:{kind:string;property:string};expired?:boolean}>})?.members??{}
   const guarded=Object.values(guards).some(m=>!m.expired&&m.post?.kind==='guard'&&m.post.property===p.id)
   const security=(guarded?20:0)+fx.sum('security')-(fx.has('keepLit')&&!h.lit?repairs.unlitSecurity:0)
   const chance=(tags.includes('street')?burglary.street:burglary.standard)*(1-security/100)*(2-h.condition/housing.fullCondition)
   if(roll(d,'break'+p.id+d.now)>=chance)continue
   const item=Object.keys(h.storage).find(k=>h.storage[k]!>0)
   const count=!item||fx.has('vault')?0:Math.ceil(h.storage[item]!/burglary.lossDivisor)
   if(item&&count)h.storage[item]!-=count
   a.breakIns.push({tick:d.now,id:h.id,item:item??'door',count})
   h.condition=Math.max(0,h.condition-burglary.damage)
   note(d,p.name+' 被闯空门，'+(count?'损失 '+item+' ×'+count:'无物品丢失。'),'burglary',{city:p.city},true)
 }
}
function terms(d:Desk,p:Property,mode:Home['tenure']){
 check(p.tenure.includes(mode),'该房产不支持这种契约')
 return price(d,must(mode==='buy'?p.price:p.rent?.li,'未挂牌'))
}
function rentRate(d:Desk,p:Property,h:Home){
 const rent=price(d,p.rent?.li??fallbackRent)*tenants.days*DAY/term(p)
 return Math.round(rent*(tenants.baseRate+h.condition/tenants.conditionScale)+effects(d,h).sum('income'))
}
export function applyEstate(d:Desk){
 const {o,s,r,now}=d,a=s.housing
 const action=o.op==='home'?str(o.action):o.op
 if(action==='reclaim'){
   at(d,'notary')
   for(const [id,n] of Object.entries(a.escrow))if(n)moveItem(d,id,n)
   a.escrow={};note(d,'公证处的寄存物已交还。');return
 }
 const id=ask(o.home??o.property??o.id??s.where.building)
 const p:Address=live(r.properties.get(id)),h=a.homes[id],offer=a.offers[id],here=s.where.building===id
 const notary=r.cities.get(d.city)?.buildings.find(b=>!b.retired&&b.facilities.includes('notary'))
 check(p.city===d.city&&!s.where.wild,'需在房产所在聚落办理')
 if(action==='view'||action==='inspect'){
   check(!h,p.name+'已在你名下，无需再看房')
   check(here,'请先 move 到'+p.name+'（'+p.id+'）现场，再用 home 的 view（买房带 tenure:"buy"，租房带 tenure:"rent"）看房')
   const tenure=o.tenure==='buy'||o.tenure==='rent'?o.tenure:(p.tenure.length===1?p.tenure[0]!:'rent'),quote=terms(d,p,tenure)
   a.offers[id]={tenure,quote,accepted:false}
   note(d,p.name+' · '+(tenure==='buy'?'买断':'租住')+'挂牌'+quote+'厘，'+p.modSlots+'处装修位。'+(p.restriction??'可用 home offer 出价议定。'),'rent',{id,quote});return
 }
 if(action==='offer'){
   check(!h,p.name+'已在你名下')
   check(offer,'先到现场看房：请先 move 到'+p.name+'（'+p.id+'）现场，用 home 的 view（买房带 tenure:"buy"，租房带 tenure:"rent"）看房后再用 offer 出价')
   const bid=pos(o.amount??(typeof o.zhan==='number'?Math.round(o.zhan*100):undefined)??offer.quote)
   const floor=Math.round(terms(d,p,offer.tenure)*(negotiation.baseRate-Math.min(negotiation.lawCap,(s.pc.skills.law??0)*negotiation.lawPerLevel)-roll(d,'ask'+id)*negotiation.discount))
   offer.accepted=bid>=floor;offer.quote=offer.accepted?Math.min(bid,Math.max(floor,offer.quote)):floor
   note(d,offer.accepted?p.name+'议定'+offer.quote+'厘，请'+(notary?'先 move 到公证所（'+notary.id+'）':'到公证所')+'提出 '+(offer.tenure==='buy'?'buy_home':'rent_home')+'。':p.name+'屋主还价'+floor+'厘，可按此用 home offer 再次出价。','rent');return
 }
 if(action==='buy_home'||action==='rent_home'||action==='notarize'){
   const want=action==='rent_home'?'rent':'buy'
   check(!h,p.name+'已在你名下')
   check(offer,'需先议定价格：请先 move 到'+p.name+'（'+p.id+'）现场用 home 的 view（tenure:"'+want+'"）看房，再用 home offer 出价后到公证所办理')
   const {tenure,quote}=offer
   check(action==='notarize'||action===tenure+'_home',p.name+'当前看房登记为'+(tenure==='buy'?'买房':'租房')+'，请按议定方式签约，或回'+p.name+'（'+p.id+'）现场重新用 home view（tenure:"'+want+'"）看房并出价')
   check(offer.accepted,'需先议定价格：请先对'+p.name+'（'+p.id+'）用 home 的 offer 出价（挂牌 '+offer.quote+' 厘）后再到公证所办理')
   check(d.site&&d.site.facilities.includes('notary'),notary?'请先 move 到公证所设施（'+notary.id+'）再办理'+p.name+'签约过户':'请前往公证所设施办理'+p.name+'签约过户')
   check(!p.permit||s.pc.race===p.exemptRace||s.pc.licenses.includes(p.permit),p.restriction??'需要许可')
   const mortgage=tenure==='buy'&&o.mortgage===true?Math.floor(quote*sale.loanRate):0
   if(tenure==='buy')high(d,'过户 '+p.name+'，支付'+(quote-mortgage)+'厘。'+(mortgage?loan.days+'日内还清'+Math.ceil(mortgage*loan.multiplier)+'厘，否则收房。':''))
   const periods=tenure==='rent'?Math.ceil(pos(o.nights??1)*DAY/term(p)):1
   pay(d,quote*periods-mortgage,'公证 '+p.name,true)
   if(mortgage)borrow(d,mortgage,loan.days,'mortgage',false,id)
   const until=tenure==='rent'?{until:now+periods*term(p)}:{}
   const paper=contract(d,tenure,p.name+' · '+quote+'厘',until.until?{due:until.until}:{})
   const mods=[...(p.fitted??[])]
   // 初次交付按整件宽度找墙段，读旧档时绝不重排 slots。
   const room=cityInterior(p),slots:Home['slots']={},taken=new Set<number>()
   for(const key of mods){
     const n=r.homeMods.get(key)?.slots??1
     const seat=room.slots.find(({index})=>roomSpan(room,index,n)&&
       room.slots.slice(index-1,index-1+n).every(a=>!taken.has(a.index)))
     check(seat,'随屋家具没有连续装修位')
     slots[key]=seat.index
     for(let i=0;i<n;i++)taken.add(seat.index+i)
   }
   a.homes[id]={id,tenure,key:false,mods,guests:[],visitors:[],slots,
     storage:{},capacity:p.tier*housing.capacityPerTier,paid:quote,paper:paper.id,condition:housing.fullCondition,proceeds:0,nextTax:now+SEASON,...until}
   delete a.offers[id]
   note(d,p.name+'已公证，请领取钥匙。','rent',{id,contract:paper.id});return
 }
 check(h,'请先签约')
 if(action==='keys'){
   if(!here)at(d,'notary')
   check(!h.key,'已经交钥匙');h.key=true;note(d,'拿到'+p.name+'钥匙。');return
 }
 check(h.key,'尚未领取钥匙')
 if(action==='renew'&&h.until){
   if(!here)at(d,'notary')
   const periods=pos(o.n??1)
   pay(d,h.paid*periods,'续租');h.until+=periods*term(p)
   const paper=s.economy.contracts.find(x=>x.id===h.paper)
   if(paper)paper.due=h.until
   note(d,'续租至第'+h.until+'段');return
 }
 if(action==='sell_home'||action==='mortgage'){
   at(d,'notary')
   check(h.tenure==='buy'&&!h.tenant&&!h.ad,'须有完整产权并腾退')
   const debt=s.economy.debts.find(b=>b.security===id)
   const valuation=Math.floor(Math.min(h.paid*sale.valuationCap,terms(d,p,'buy'))*(sale.valuationBase+sale.conditionRate*h.condition))
   if(action==='mortgage'){
     check(!debt,'已在抵押中')
     const n=Math.floor(valuation*sale.mortgageRate)
     high(d,'抵押'+p.name+'借入'+n+'厘，'+loan.days+'天内还清'+Math.ceil(n*loan.multiplier)+'厘，否则收房。')
     borrow(d,n,loan.days,'mortgage',false,id);income(d,n,'抵押借款')
   }else{
     const net=valuation-(debt?.zhan??0)
     high(d,'转卖'+p.name+'，清贷后净收入'+net+'厘。装修随屋交付。')
     if(debt)settleDebt(d,debt.id)
     if(net>=0)income(d,net,'转卖');else pay(d,-net,'补足差额',true)
     emptyUnit(d,h);note(d,'房契已转出，净收入'+net+'厘。','rent')
   }
   return
 }
 if(action==='advertise'){
   at(d,'press','jobboard')
   check(!h.ad&&!h.tenant&&!h.guests.length&&(!h.until||h.until>=now+(tenants.noticeDays+tenants.days)*DAY),'请先腾退并保证至少八日使用权')
   pay(d,tenants.adFee,'登报招租')
   h.ad={day:Math.floor(now/DAY),rent:rentRate(d,p,h)}
   note(d,p.name+'招租，周租'+h.ad.rent+'厘。','rent',{id,rent:h.ad.rent});return
 }
 if(action==='collect'){
   if(!here)at(d,'notary')
   const n=pos(h.proceeds);income(d,n,'收租');h.proceeds=0;note(d,'取得租金'+n+'厘。');return
 }
 check(here&&!h.tenant&&!h.ad,'须回到未出租的住处')
 const fx=effects(d,h)
 if(['install','move','remove'].includes(action)){
   const mod=live(r.homeMods.get(ask(o.mod))),existing=h.mods.includes(mod.id)
   check(action==='install'?!existing:existing,'请核对已装家具')
   if(action==='remove'){
     h.mods=h.mods.filter(k=>k!==mod.id);delete h.slots[mod.id]
     const after=effects(d,h)
     check(h.guests.length<=after.sum('guests')&&Object.values(h.storage).reduce((a,b)=>a+b,0)<=h.capacity+after.sum('storage'),'请先搬空')
     if(mod.effect.altar)delete h.deity
     if(mod.effect.keepLit)h.lit=false
     if(mod.effect.heat)h.heated=false
     note(d,'拆除'+mod.name);return
   }
   const used=new Set<number>()
   for(const k of h.mods.filter(k=>k!==mod.id))for(let i=0;i<(r.homeMods.get(k)?.slots??1);i++)used.add((h.slots[k]??1)+i)
   const room=cityInterior(p)
   const fits=(n:number)=>roomSpan(room,n,mod.slots)&&Array.from({length:mod.slots},(_,i)=>n+i).every(i=>!used.has(i))
   const slot=pos(o.slot??room.slots.find(a=>fits(a.index))?.index,p.modSlots)
   check(fits(slot),'需要同一层、同一面墙上连续的空位')
   if(!existing){
     pay(d,mod.cost,'安装'+mod.name);h.mods.push(mod.id);d.duration=mod.ticks
     if(mod.effect.altar)h.deity=live(r.deities.get(ask(o.deity))).id
     if(mod.effect.keepLit)h.lit=upkeep(d,repairs.light,'留灯')
     if(mod.effect.heat)h.heated=upkeep(d,price(d,heatPrice,'heat'),'供暖')
   }
   h.slots[mod.id]=slot
   const seat=room.slots[slot-1]!
   note(d,mod.name+'安放在第'+slot+'位。','rent',{id,slot,room:seat.roomId,front:seat.front})
   return
 }
 if(action==='deposit'||action==='withdraw'){
   const item=ask(o.item),n=pos(o.n??1)*(action==='deposit'?1:-1)
   check(Object.values(h.storage).reduce((x,y)=>x+y,0)+n<=h.capacity+fx.sum('storage'),'储藏空间不足')
   h.storage[item]=pos((h.storage[item]??0)+n,Number.MAX_SAFE_INTEGER,0)
   moveItem(d,item,-n);note(d,'宅内 '+item+' 余 '+h.storage[item]);return
 }
 if(action==='invite'){
   const guest=person(d,o.who)
   check(!h.guests.includes(guest.id)&&h.guests.length<fx.sum('guests'),'客房已满或已经入住')
   for(const home of Object.values(a.homes)){
     home.guests=home.guests.filter(x=>x!==guest.id)
     home.visitors=(home.visitors??[]).filter(x=>x.id!==guest.id)
   }
   h.visitors.push('role' in guest?{...guest}:{id:guest.id,name:guest.name,race:guest.race,
     role:'同住伙伴',attitude:1,expression:guest.expression,talkable:true,secretTag:null})
   h.guests.push(guest.id);note(d,guest.name+'入住客房。');return
 }
 if(action==='dismiss'){
   check(h.guests.includes(str(o.who)),'无人入住');h.guests=h.guests.filter(x=>x!==o.who)
   h.visitors=h.visitors.filter(x=>x.id!==o.who)
   s.present=s.present.filter(x=>x.id!==o.who)
   note(d,'客房已腾出。');return
 }
 if(action==='rest'){
   check(!h.until||h.until>=now+nightTicks,'请先续租至明早')
   const tags=p.riskTags??[],cold=tags.includes('cold')&&!h.heated
   const ward=tags.includes('taboo')&&!fx.has('warding')&&roll(d,'rain'+now)<rest.wardRisk
   const dim=tags.includes('bunk')&&!h.lit
   const bonus=fx.sum('restSanity')-(fx.has('heat')&&!h.heated?repairs.unheatedRest:0)
   sleep(d,nightTicks,Math.max(1,rest.sanity+bonus+h.guests.length*rest.perGuest-(cold?rest.cold:0)-(dim?rest.dim:0)),
     Math.max(1,p.tier+rest.capRepair+fx.sum('capRepair')-(cold?rest.coldCap:0)))
   if(ward)recover(d,-rest.wardLoss)
   if(tags.includes('damp')&&!fx.has('dampProof'))for(const w of s.pack.weapons)if(r.weapons.get(w.id)?.firearm)w.damp=true
   note(d,p.name+(cold?' 未供暖。':' 一夜安睡。')+(ward?'檐下没有风铃，梦中听到身后借伞声。':''));return
 }
 const use=str(o.use??action)
 check(fx.has(use)||fx.all.some(e=>e.workshop===use),'请先安装相应家具')
 switch(use){
   case 'darkroom':s.facilities.dark={at:id,until:now+usage.darkTicks};break
   case 'study':s.schools.review+=usage.studyReview;d.duration=usage.studyTicks;break
   case 'bath':pay(d,usage.bathFee,'热水');recover(d,usage.bathSanity);s.needs.fatigue=Math.max(0,s.needs.fatigue-usage.bathFatigue);break
   case 'music':recover(d,usage.music+usage.musicPerGuest*h.guests.length);break
   case 'garden':
     if(!h.plant){pay(d,usage.seed,'种苗');h.plant=now+DAY*(p.riskTags?.includes('garden')?usage.gardenDays:usage.plantDays);note(d,'药草将在第'+h.plant+'段成熟。');return}
     check(now>=h.plant,'药草未成熟');moveItem(d,'itm.herb',usage.herbs);delete h.plant;break
   case 'cellar':
     if(!h.wine){moveItem(d,'itm.ale',-1);h.wine=now+SEASON;note(d,'入窖至第'+h.wine+'段。');return}
     check(now>=h.wine,'尚未熟成');moveItem(d,'itm.wine',1);delete h.wine;break
   case 'arms':{
     const gun=must(s.pack.weapons.find(w=>r.weapons.get(w.id)?.firearm),'未携带枪械')
     gun.damp=false;s.facilities.tuned[gun.id]=now+DAY*(usage.tuneDays+(s.pc.skills.gunsmith??0));break
   }
   case 'cloth':pay(d,usage.clothFee,'防水衬布');s.facilities.waterproof=now+usage.waterproofDays*DAY;moveItem(d,'itm.bandage',usage.bandages);break
   case 'gear':pay(d,usage.gearFee,'配件');h.condition=housing.fullCondition;s.facilities.gearWear=0;break
   case 'medicine':moveItem(d,'itm.herb',-1);moveItem(d,'itm.sleep_salts',1+(s.pc.skills.perfume??0));break
   case 'kitchen':moveItem(d,'itm.bread',-1);pay(d,usage.kitchenFee,'奶油和炉火');moveItem(d,'itm.cake',1);break
   default:throw new Error('该家具在使用住宅时自动生效')
 }
 note(d,p.name+' · '+(fx.all.find(e=>e[use]||e.workshop===use)?'家具已使用':'完成')+'，耗时'+d.duration+'段。')
}

export function estateMenu(d:Desk):Menu[]{
 const out:Menu[]=[],fac=d.site?.facilities??[],desk=fac.includes('notary'),a=d.s.housing
 if(desk&&Object.keys(a.escrow).length)out.push({label:'提取寄存物',op:{op:'home',action:'reclaim'}})
 for(const p of d.r.properties.values()){
   if(p.city!==d.city||p.retired)continue
   const home=p.id,h=a.homes[home],bid=a.offers[home],here=d.s.where.building===home
   const add=(label:string,action:string,more:Record<string,unknown>={},fields:NonNullable<Menu['fields']>={})=>
     out.push({label:p.name+' · '+label,op:{op:'home',home,action,...more},fields})
   if(!h){
     if(here){
       for(const tenure of p.tenure)add(tenure==='rent'?'看房求租':'看房求购','view',{tenure})
     }
     if(bid)add('议价 '+bid.quote+'厘','offer',{amount:bid.quote},{amount:'出价（厘）'})
     if(desk&&bid?.accepted){
       add('签约 '+bid.quote+'厘','notarize',{op:bid.tenure+'_home'})
       if(bid.tenure==='buy')add('按揭首付三成','notarize',{op:'buy_home',mortgage:true})
     }
     continue
   }
   if(!h.key){if(desk||here)add('领钥匙','keys');continue}
   if(h.until&&(here||desk))add('续租','renew',{n:1},{n:'期数'})
   if(!h.until&&desk){add('转卖','sell_home',{op:'sell_home'});add('抵押借款','mortgage')}
   if(h.proceeds&&(desk||here))add('收租 '+h.proceeds,'collect')
   if(h.tenant||h.ad)continue
   if(fac.includes('press')||fac.includes('jobboard'))add('刊登招租广告 周租'+rentRate(d,p,h)+'厘','advertise')
   if(!here)continue
   add('安睡一晚','rest')
   for(const mod of d.r.homeMods.values()){
     if(mod.retired)continue
     if(h.mods.includes(mod.id)){
       add('移位 '+mod.name,'move',{mod:mod.id},{slot:'起始装修位'})
       add('拆除 '+mod.name,'remove',{mod:mod.id})
       for(const [k,v] of Object.entries(housing.commands))if(mod.effect[k])add(v,'use',{use:k})
       if(mod.effect.workshop)add('使用 '+mod.name,'use',{use:mod.effect.workshop})
     }else add('安装 '+mod.name+' '+mod.cost+'厘 · '+mod.slots+'位','install',{mod:mod.id},
       {slot:'可选起始装修位',...(mod.effect.altar?{deity:[...d.r.deities.keys()]}:{})})
   }
   for(const item of d.s.pack.items)add('存入 '+item.id,'deposit',{item:item.id,n:1},{n:'数量'})
   for(const [item,n] of Object.entries(h.storage))if(n)add('取出 '+item+' ×'+n,'withdraw',{item,n:1},{n:'数量'})
   for(const who of h.guests)add('送别 '+who,'dismiss',{who})
   if(effects(d,h).has('guests'))for(const who of [...d.s.present,...d.s.party])add('邀请 '+who.name,'invite',{who:who.id})
 }
 return out
}
