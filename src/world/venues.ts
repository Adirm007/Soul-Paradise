import life from '../../content/life.json' with { type: 'json' }
import { TICKS_PER_DAY as DAY, type FacilityServiceDef, type ItemDef, type WorldOp } from './contracts.ts'
import { type Desk, type Menu, terms, at, check, must, live, pos, ask, str, pay, income, moveItem, mark, price, roll, note, contract, recover, sleep, high, person, applyEconomy } from './economy.ts'
import { cityInterior } from './interior.ts'
import { applyStudy } from './academy.ts'
import { applyGamble } from './gambling.ts'
import type { nourish as intake, applyWork as shift } from './life-sim.ts'

type Service=FacilityServiceDef & {city?:string;sites?:string[];dish?:string;flavor?:number;order?:string}
type Lot={id:string;relic:string;reserve:number;closes:number;bid:number;fake:boolean;deadly:boolean;known:boolean;venue:string}
export type Visits={
 visits:Record<string,number>;tuned:Record<string,number>;waterproof:number;gearWear:number;prostheses:string[]
 dark?:{at:string;until:number};altar?:string;clues:string[];books:string[];rumors:string[];letters:{to:string,address:string,due:number,status:string}[]
 cases:{id:string,clue:string,due:number,site:string}[];lots:Lot[];blocked:string[];imprints:Record<string,number>
 after:{due:number,amount:number,why:string}[];contacts:string[];subscribed:string[];routes:string[]
}
export const serviceItems:ItemDef[]=life.items as ItemDef[]
export const defaultFacilities:Service[]=life.facilities.map((row):Service=>{
 const [low,high]=row.price
 if(row.price.length!==2||low===undefined||high===undefined||!Number.isSafeInteger(low)||
    !Number.isSafeInteger(high)||low<0||high<low)throw new Error(row.id+' 的服务价格区间无效')
 return {...row,price:[low,high]}
})
const {trade,venueRules:rules}=life
const {market}=life.economy
const allowed:Record<string,string[]>=trade.allowed
const resale=(category:string)=>category==='material'?trade.materialRate:trade.resaleRate

function available(d:Desk,f:Service){
 return !f.retired&&d.site?.facilities.includes(f.kind)&&(!f.city||f.city===d.city)&&(!f.sites||f.sites.includes(d.site.id))
}
function merchandise(d:Desk,id:string){
 const {r}=d
 const item=live(r.items.get(id)??r.weapons.get(id)??r.armor.get(id)??r.ammo.get(id))
 const category='category' in item?item.category:'guard' in item?'armor':'arms'
 return {item,category,kinds:allowed[category]??trade.other}
}
import { effect } from './gathering.ts'
import { depthMods } from './depth-bus.ts'
export function applyTrade(d:Desk){
 const shop=terms(d,'shop')
 const {s,o,r,city}=d,id=ask(o.item??o.id),n=pos(o.n??1),selling=o.op==='sell'
 check(!o.from||d.site?.id===o.from,'交易场所不符')
 if(r.relics.has(id)&&selling){
   at(d,'appraisal','blackmarket')
   const rel=live(r.relics.get(id)),owned=must(s.pack.relics.find(x=>x.id===id&&x.appraised&&!x.fake),'须持有已鉴定真品')
   const value=Math.floor(price(d,rel.value)*trade.relicRate)
   s.pack.relics.splice(s.pack.relics.indexOf(owned),1);income(d,value,rel.name);note(d,rel.name+'售出'+value+'厘','trade');return
 }
 const {item,category,kinds}=merchandise(d,id)
 at(d,...kinds)
 if('city' in item&&item.city?.length&&!selling)check(item.city.includes(city),'该货物本地不售')
 const lamp='tags' in item&&(item.tags.includes('lamp')||item.tags.includes('oil'))||id.includes('oil')
 const event=lamp?effect(s,city,d.now,'oilPrice'):id.startsWith('itm.specimen')?effect(s,city,d.now,'specimenPrice'):1
 const discount=depthMods(s,r,'pc').supplyDiscount??0
 const unit=Math.round(price(d,item.price,lamp?'lamp':category)*event*(selling?1:shop*(1-discount)))
 const total=pos(n*unit),gun=r.weapons.get(id)
 if(selling){
   if(gun){
     const spare=s.pack.weapons.filter(w=>w.id===id&&!w.loaded)
     check(spare.length>=n,'须卸弹后出售')
     for(const w of spare.slice(0,n)){
       s.pack.weapons.splice(s.pack.weapons.indexOf(w),1)
       if(w.uid&&s.forge)delete (s.forge as {gear:Record<string,unknown>}).gear[w.uid]
     }
   }else moveItem(d,id,-n)
   income(d,Math.floor(total*resale(category)),item.name)
 }else{
   pay(d,total,item.name)
   if(gun)for(let i=0;i<n;i++)s.pack.weapons.push({id,loaded:0,ammo:{},damp:false})
   else moveItem(d,id,n)
 }
 s.economy.demand[city]=Math.max(-market.demandLimit,Math.min(market.demandLimit,
   (s.economy.demand[city]??0)+(selling?-1:1)*n*market.demandPerItem))
 note(d,(selling?'售出':'买入')+item.name+' ×'+n+'，封盏余'+s.pack.zhan+'厘。','trade',{item:id,n})
}
function source(d:Desk,local:boolean){
 const all=[...d.r.secrets.values()].flatMap(chain=>chain.clues)
 const known=new Set([...d.s.facilities.clues,...(d.s.faith?.clues as string[]|undefined)??[]])
 return all.filter(c=>(!local||c.cityId===d.city)&&!known.has(c.id))
}
function reveal(d:Desk,id:string){
 const f=d.s.facilities
 const clue=must(source(d,false).find(c=>c.id===id),'线索已查明或未归档')
 const faith:Record<string,unknown>=d.s.faith??={}
 const clues=(faith.clues??=[]) as string[],secrets=(faith.secrets??=[]) as string[]
 f.clues.push(id);clues.push(id)
 note(d,clue.summary,'clue',{id},true)
 for(const chain of d.r.secrets.values())if(!secrets.includes(chain.id)&&chain.clues.some(c=>c.id===id)&&chain.clues.every(c=>clues.includes(c.id))){
   secrets.push(chain.id)
   f.clues.push(chain.id);note(d,chain.revelation,'secret',{id:chain.id},true)
 }
}
function lot(d:Desk){
 const {s,r,o}=d,f=s.facilities,venue=must(d.site).id
 if(o.action==='list'||!o.action){
   const rel=live(r.relics.get(ask(o.relic)))
   check(!f.lots.some(x=>x.relic===rel.id)&&!s.pack.relics.some(x=>x.id===rel.id),'同件遗物已在场或在手')
   const id=mark(d,'lot'),reserve=Math.round(price(d,rel.value)*rules.auction.reserve)
   const l:Lot={id,venue,relic:rel.id,reserve,closes:d.now+DAY*rules.auction.days,bid:0,fake:roll(d,id+'fake')<rel.fakeChance,
     deadly:roll(d,id+'risk')<rules.auction.deadlyRisk,known:false}
   f.lots.push(l);note(d,rel.name+' 暗拍，底价 '+reserve+' 厘，封标段 '+l.closes,'auction',{id,reserve})
 }else{
   const l=must(f.lots.find(x=>x.id===o.lot&&x.venue===venue&&x.closes>d.now),'标的已封')
   if(o.action==='inspect'){
     if(!s.pc.skills.appraisal)pay(d,rules.auction.expertFee,'聘请鉴定师',true)
     l.known=true;note(d,l.fake?'内有暗簧，赝品。':l.deadly?'死人遗物，交割时会遭反噬。':must(r.relics.get(l.relic)).cost)
   }else{
     const n=pos(o.amount,Number.MAX_SAFE_INTEGER,Math.max(l.reserve,l.bid+1))
     pay(d,n-l.bid,'密封竞价',true);l.bid=n;note(d,'暗标已收 '+n+'厘。')
   }
 }
}
export function venueClock(d:Desk){
 const {s,now}=d,f=s.facilities
 for(const l of f.lots.filter(l=>l.closes<=now)){
   f.lots.splice(f.lots.indexOf(l),1)
   if(!l.bid)continue
   const rival=Math.round(l.reserve*(1+roll(d,l.id+'buyer')*rules.auction.rivalRange))
   if(l.bid<rival){income(d,l.bid,'落拍退款');note(d,'对手报价'+rival+'厘，已退全款。','auction');continue}
   const relics:Record<string,unknown>=s.relics??={}
   const provenance=(relics.provenance??={}) as Record<string,{fake:boolean,hidden:boolean}>
   provenance[l.relic]={fake:l.fake,hidden:l.deadly&&!l.known}
   s.pack.relics.push({id:l.relic,appraised:l.known,usedToday:false,fake:l.fake})
   if(!l.fake&&l.deadly){recover(d,-rules.auction.sanityLoss);s.pc.hp.cur=Math.max(1,s.pc.hp.cur-rules.auction.hpLoss)}
   note(d,l.id+'交割。'+(!l.fake&&l.deadly?'隐瞒的代价袭来。':'遗物交付。'),'auction',{id:l.relic},true)
 }
 for(const a of f.after.filter(a=>a.due<=now)){recover(d,-a.amount);note(d,a.why,'imprint',{},true)}
 f.after=f.after.filter(a=>a.due>now)
 for(const x of f.letters)if(x.status==='sent'&&now>=x.due){
   x.status=d.r.cities.get(x.to)?.retired||!d.r.cities.has(x.to)?'returned':'signed'
   note(d,x.address+(x.status==='signed'?'已签收':'已退件'),'post')
 }
}

function hearsay(d:Desk){
 const f=d.s.facilities
 const crisis=[...d.r.crises.values()].find(x=>x.city===d.city&&!x.retired&&!f.rumors.includes(x.id))
 if(crisis){
   f.rumors.push(crisis.id)
   note(d,crisis.title??crisis.stages[0]?.text??crisis.id,'rumor',{id:crisis.id})
 }else{
   const hint=source(d,true)[0]
   if(hint)note(d,'有人提到线索保存在 '+(hint.buildingId??'本地档案馆'),'rumor')
 }
}
function heal(d:Desk,amount:number,limit:number){
 const pc=d.s.pc
 pc.hp.cur=Math.min(pc.hp.max,pc.hp.cur+amount)
 const w=pc.wounds.find(x=>(!d.o.part||d.o.part===x.part)&&x.grade<=limit)
 if(!w)return
 w.bleeding=false;w.treated=true
 if(w.grade===1)pc.wounds.splice(pc.wounds.indexOf(w),1)
 else w.grade=(w.grade-1) as 1|2|3
}
function social(d:Desk){
 const who=d.o.who??d.s.present.find(x=>x.talkable)?.id??d.s.party[0]?.id
 if(who){
   const p=person(d,who)
   if('attitude' in p)p.attitude+=1
   else p.mood='放松'
   if(!d.s.facilities.contacts.includes(p.id))d.s.facilities.contacts.push(p.id)
   note(d,p.name+'愿意再赴约。','social',{id:p.id})
 }
 hearsay(d)
}
function imprint(d:Desk,kind:string,n:number){
 const f=d.s.facilities
 f.imprints[kind]=(f.imprints[kind]??0)+n
 if(f.imprints[kind]!>=rules.imprintThreshold&&!d.s.pc.faith.imprints.includes(kind))d.s.pc.faith.imprints.push(kind)
 return f.imprints[kind]!
}
export function applyVenue(d:Desk,nourish:typeof intake,applyWork:typeof shift){
 const {s,r,o,now}=d,{facilities:f,pc}=s
 if(o.action==='perform'){
   check(d.site?.facilities.some(x=>['theater','salon','tavern','inn'].includes(x)),'请前往剧院、沙龙、酒馆或旅馆演出 1 场') // gate:G2
   d.duration=o.mode==='dance'?2:3
   note(d,'演出 '+d.duration+' 段','perform',{venue:d.site!.id,performance:pc.skills.performance??0,
     instrument:pc.skills.instrument??0,mode:o.mode,ticks:3,hired:o.hired===true})
   return
 }
 const service:Service=live(r.facilities.get(ask(o.service??o.id)))
 check(available(d,service),'此处没有该服务')
 const site=must(d.site),kind=service.handlerId
 const count=kind==='clinic'||kind==='inn'?pos(o.nights??1):1
 const discount=kind==='soup'&&pc.wounds.length||kind==='appraisal'&&pc.skills.appraisal||
    kind==='auction'&&(o.action&&o.action!=='list'||f.contacts.length)
 const half=(kind==='clinic'||kind==='medicine')&&(s.hospitalVisit as {building?:string})?.building===site.id
 const cost=Math.ceil((discount?0:price(d,service.price,service.kind))*count*(half?.5:1))
 if(half)delete s.hospitalVisit
 if(kind==='gear')high(d,'以发条机构替换残肢 '+str(o.part)+'，手术费用'+cost+'厘，有衔尾之轴浸染风险。')
 if(cost)pay(d,cost,service.name,service.kind==='blackmarket')
 d.duration=pos(service.ticks*count)
 f.visits[service.id]=(f.visits[service.id]??0)+1
 switch(kind){
 case 'meal':nourish(d,rules.meal.soul,rules.meal.comfort,service.name);hearsay(d);break
 case 'taste':nourish(d,0,service.flavor??rules.taste.comfort,service.name);hearsay(d);break
 case 'soup':nourish(d,rules.soup.soul,rules.soup.comfort,service.name);break
 case 'table':
   nourish(d,rules.table.soul,rules.table.comfort,service.name)
   if(imprint(d,service.order??kind,1)>=rules.imprintThreshold){
     if(o.share===true){recover(d,-rules.table.sanityLoss);f.after.push({due:now+DAY,amount:rules.table.laterLoss,why:'空碗旁的修士来要求你整晚开门。'})}
     else {pc.stamina.cur=Math.max(0,pc.stamina.cur-rules.table.staminaLoss);note(d,'你拒绝留宿，修士围住了空碗。','imprint',{},true)}
   }
   break
 case 'inn':sleep(d,d.duration,rules.inn.comfort*count,rules.inn.cap*count);break
 case 'clinic':{
   const counseling=o.plan==='counsel'
   const plan=counseling?rules.counsel:rules.clinic
   sleep(d,d.duration,count*plan.comfort,count*plan.cap)
   if(counseling){f.after=f.after.filter(x=>x.due>now+d.duration);pc.expression='neutral'}
   break
 }
 case 'bath':case 'onsen':{
   const bath=rules[kind]
   heal(d,bath.hp,bath.limit)
   s.needs.fatigue=Math.max(0,s.needs.fatigue-bath.fatigue)
   s.needs.comfort=Math.min(life.needs.max,s.needs.comfort+bath.comfort)
   recover(d,bath.sanity,bath.cap)
   if(kind==='onsen')social(d)
   break
 }
 case 'play':recover(d,rules.play.sanity);hearsay(d);break
 case 'mask':
   check([...r.facilities.values()].some(x=>x.handlerId==='play'&&f.visits[x.id]),'请先观看一场戏')
   recover(d,rules.mask.sanity);social(d)
   f.after.push({due:now+DAY,amount:rules.mask.laterLoss+rules.mask.perImprint*imprint(d,'curtain',1),why:'红绒幕后的眼睛重新睁开，欢乐化为加倍的恐惧。'})
   break
 case 'medicine':heal(d,rules.medicine.hp+(pc.skills.nursing??0),rules.medicine.limit);break
 case 'gear':{
   const target=must(pc.wounds.find(x=>x.part===o.part&&x.grade>=rules.gear.minGrade&&x.part!=='head'&&x.part!=='torso'),'须选重残肢体')
   pc.wounds=pc.wounds.filter(x=>x.part!==target.part)
   if(!f.prostheses.includes(target.part))f.prostheses.push(target.part)
   if(imprint(d,'axis',1+Number(roll(d,'gear'+now)>rules.gear.extraAbove))>=rules.imprintThreshold)recover(d,-rules.gear.sanityLoss)
   f.gearWear=0;break
 }
 case 'repair':check(f.prostheses.length,'没有需要检修的义肢');f.gearWear=0;break
 case 'auction':return lot(d)
 case 'arms':{
   const w=live(r.weapons.get(ask(o.weapon)))
   check(w.firearm&&!w.mountedOnly,'仅限随身火器')
   pay(d,Math.ceil(price(d,w.price)*rules.arms.markup),'走私军火',true)
   s.pack.weapons.push({id:w.id,damp:true,loaded:0,ammo:{}})
   f.blocked.push(w.id);note(d,'购入未登记火器 '+w.name,'crime');break
 }
 case 'tune':{
   const gun=s.pack.weapons.find(w=>(!o.weapon||o.weapon===w.id)&&r.weapons.get(w.id)?.firearm)
   if(!gun){check(f.prostheses.length,'请携带火器或义肢');f.gearWear=0;break}
   gun.damp=false;f.tuned[gun.id]=now+DAY*(rules.tune.days+(pc.skills.gunsmith??0));break
 }
 case 'coat':f.waterproof=now+DAY*rules.coat.days;break
 case 'oil':s.pack.lamp.oilTicks+=rules.oil.ticks;break
 case 'basket':for(const [id,n] of Object.entries(rules.basket))moveItem(d,id,n);break
 case 'herb':moveItem(d,'itm.sleep_salts',pc.skills.toxin?rules.herb.trained:rules.herb.normal);break
 case 'appraisal':{
   const relic=live(r.relics.get(ask(o.relic))),owned=must(s.pack.relics.find(x=>x.id===relic.id),'未携带该遗物')
   const provenance=(s.relics?.provenance as Record<string,{fake:boolean,hidden:boolean}>|undefined)?.[owned.id]
   if(provenance){owned.fake=provenance.fake;provenance.hidden=false}
   owned.appraised=true;note(d,owned.fake?'发条伪造，估价为零。':relic.rule+' '+relic.cost+'，估价'+price(d,relic.value)+'厘。','appraisal')
   break
 }
 case 'book':case 'research':{
   const clue=source(d,true).find(x=>(!o.clue||x.id===o.clue)&&!f.books.includes(x.id))
   if(!clue){s.schools.review+=rules.research.review;hearsay(d);break}
   if(kind==='book')f.books.push(clue.id)
   else{
     d.duration=Math.max(1,d.duration-Number(!!pc.skills.literacy)-Number(!!pc.skills.ancient));reveal(d,clue.id)
   }
   break
 }
 case 'case':{
   const clue=must(source(d,false).find(x=>(!o.clue||o.clue===x.id)&&!f.cases.some(q=>x.id===q.clue)),'该线索已查明或已有委托')
   const due=now+DAY*(clue.cityId===d.city?rules.investigation.localDays:rules.investigation.remoteDays)
   f.cases.push({id:mark(d,'case'),clue:clue.id,due,site:site.id});note(d,'调查报告第'+due+'段可领取。');break
 }
 case 'dark':f.dark={at:site.id,until:now+rules.dark.ticks};break
 case 'temple':{
   const deity=live(r.deities.get(ask(o.deity)))
   contract(d,'offering',site.name+' · '+deity.name+'供灯',{due:now+DAY,beneficiary:deity.id})
   note(d,deity.aliases.filter(a=>a.city===d.city).map(a=>a.name).join('、')||deity.name,'faith')
   break
 }
 case 'salon':social(d);moveItem(d,'itm.fresh_blood',1);s.needs.fresh.push(now+rules.salon.freshTicks);break
 case 'mail':{
   const to=live(r.cities.get(ask(o.to)))
   check(to.id!==d.city,'请选择异地')
   const address=[str(o.street),str(o.door),str(o.room)].join(' · ')
   f.letters.push({to:to.id,address,due:now+DAY*(rules.mail.minDays+Math.floor(roll(d,'mail'+address)*rules.mail.range)),status:'sent'});break
 }
 case 'press':{
   const paper=must([...r.presses.values()].find(x=>!x.retired&&x.city===d.city),'当地报馆未登记')
   if(!f.subscribed.includes(paper.id))f.subscribed.push(paper.id)
   hearsay(d);break
 }
 case 'route':{
   const lines=[...r.lines.values()].filter(l=>!l.retired&&l.stops.some(x=>x.at===site.id||x.place===d.city&&l.kind===service.kind))
   for(const l of lines)if(!f.routes.includes(l.id))f.routes.push(l.id)
   if(!lines.length){hearsay(d);s.schools.review++}
   else note(d,lines.map(l=>l.name+' '+l.schedule.map(x=>x.departLocal).join('、')).join(' / '),'route')
   break
 }
 case 'currency':d.o={...o,op:'exchange'};return applyEconomy(d)
 case 'deed':d.o={...o,op:o.bill||o.to?'bill':'sign'};return applyEconomy(d)
 case 'work':return applyWork(d)
 case 'study':return applyStudy(d)
 case 'game':return applyGamble(d)
 default:throw new Error('未登记的服务流程 '+kind)
 }
 note(d,site.name+' · '+service.name+'，支出'+cost+'厘，耗时'+d.duration+'段。','service',{id:service.id,visits:f.visits[service.id]})
}
export function readFileOrReport(d:Desk){
 const f=d.s.facilities,id=ask(d.o.id)
 if(d.o.op==='read_book'){
   check(f.books.includes(id),'未收藏此书')
   d.duration=d.s.pc.skills.ancient?rules.research.trainedTicks:rules.research.normalTicks
   if(source(d,false).some(x=>x.id===id))reveal(d,id)
   else {d.s.schools.review++;note(d,'重读抄本，温习进度增加。')}
 }else{
   const q=must(f.cases.find(x=>x.id===id&&x.site===d.site?.id),'回委托处领取')
   check(q.due<=d.now,'尚在调查，取件段 '+q.due)
   if(source(d,false).some(x=>x.id===q.clue))reveal(d,q.clue)
   else {hearsay(d);note(d,'调查结果与已知资料吻合。')}
   f.cases.splice(f.cases.indexOf(q),1)
 }
}

export function venueMenu(d:Desk):Menu[]{
 const out:Menu[]=[],{s,r}=d,f=s.facilities
 for(const [i,id] of f.books.entries())out.push({label:'研读第 '+(i+1)+' 册藏书',op:{op:'read_book',id}})
 if(!d.site)return out
 for(const c of f.cases)if(c.site===d.site.id)out.push({label:'取调查报告 · 第 '+c.due+' 段可取',op:{op:'report',id:c.id}})
 // 原有业务入口仍然可用。分店同一业态的柜台只在本屋内寻址，露天摊位不创建室内。
 const room=d.site.interior!=='none'&&s.where.room===d.site.id+'.i.main'?cityInterior(d.site):undefined
 for(const svc of r.facilities.values() as Iterable<Service>){
   if(!available(d,svc))continue
   const cost=price(d,svc.price,svc.kind)
   const face=room?.zones.find(zone=>zone.service===svc.kind)??room?.zones[0]
   const where=face?' '+face.label+'（标高 '+face.front.y+' m）。':''
   const add=(label:string,data:Record<string,unknown>={},fields:NonNullable<Menu['fields']>={})=>
     out.push({label:svc.name+' '+label,detail:svc.description+where+' 基价'+cost+'厘，'+svc.ticks+'段。',op:{op:'venue',service:svc.id,...data},fields})
   switch(svc.handlerId){
     case 'currency':case 'deed':case 'work':case 'study':case 'game':continue // moneyMenu、工作、教务与赌桌菜单直达对应流程
     case 'clinic':case 'inn':
       add('一晚 '+cost+'厘',{nights:1},{nights:'夜数'})
       if(svc.handlerId==='clinic')add('医师会谈',{plan:'counsel',nights:1},{nights:'夜数'})
       break
     case 'table':add('共食即走');add('留宿共席',{share:true});break
     case 'medicine':case 'gear':
       for(const w of s.pc.wounds)if(svc.handlerId==='medicine'||w.grade>=rules.gear.minGrade&&w.part!=='torso'&&w.part!=='head')
         add(w.part,{op:svc.handlerId==='gear'?'surgery':'venue',part:w.part})
       if(!s.pc.wounds.length&&svc.handlerId==='medicine')add('一般诊疗')
       break
     case 'temple':for(const god of r.deities.values())if(!god.retired)add(god.name,{deity:god.id});break
     case 'auction':
       for(const rel of r.relics.values())if(!rel.retired&&!s.pack.relics.some(x=>x.id===rel.id)&&!f.lots.some(x=>x.relic===rel.id))add(rel.name,{relic:rel.id,action:'list'})
       for(const l of f.lots.filter(x=>x.venue===d.site?.id)){
         add('验拍 '+l.relic,{action:'inspect',lot:l.id})
         add('投标 '+l.relic+' · 底价 '+l.reserve+' 厘',{action:'bid',lot:l.id,amount:Math.max(l.bid+1,l.reserve)},{amount:'出价厘'})
       }
       break
     case 'arms':for(const w of r.weapons.values())if(w.firearm&&!w.mountedOnly&&!w.retired)add(w.name+' 加价'+Math.ceil(price(d,w.price)*rules.arms.markup),{weapon:w.id});break
     case 'appraisal':
       for(const rel of s.pack.relics){
         if(rel.appraised&&!rel.fake)add('寄售 '+rel.id,{op:'sell',item:rel.id})
         else add(rel.id,{relic:rel.id})
       }
       break
     case 'mail':add('异地挂号',{}, {to:[...r.cities.keys()].filter(x=>x!==d.city),street:'街道',door:'门牌',room:'房间'});break
     case 'case':case 'book':case 'research':{
       const clues=source(d,svc.handlerId!=='case')
       if(!clues.length&&svc.handlerId!=='case')add('研习')
       for(const c of clues)add(c.id,{clue:c.id})
       break
     }
     default:add(cost+'厘')
   }
 }
 for(const item of [...r.items.values(),...r.weapons.values(),...r.armor.values(),...r.ammo.values()]){
   if(item.retired)continue
   const {kinds,category}=merchandise(d,item.id)
   if(!d.site.facilities.some(k=>kinds.includes(k)))continue
   const cost=price(d,item.price,category)
   if(category!=='material'&&category!=='blood'&&(!('city' in item)||!item.city?.length||item.city.includes(d.city)))
     out.push({label:'购 '+item.name+' · '+cost+'厘',op:{op:'buy',item:item.id,n:1},fields:{n:'数量'}})
   if(s.pack.items.some(x=>x.id===item.id)||s.pack.weapons.some(w=>w.id===item.id))
     out.push({label:'售 '+item.name+' · '+Math.floor(cost*resale(category))+'厘',op:{op:'sell',item:item.id,n:1},fields:{n:'数量'}})
 }
 return out
}
