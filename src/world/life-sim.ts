/**
 * S3 入口。调用方只传已验证的现场与当前绝对段；不得从模型复制 confirmed。
 * resolveS3 成功后 needs.tick 为结束段。其它系统推进时间后调用 advanceS3，
 * 先让交通结案，再用同一绝对段同步保险；同段重复同步不会重复收费。
 */
import life from '../../content/life.json' with { type: 'json' }
import { TICKS_PER_DAY as DAY, LI_PER_ZHAN as UNIT, mergeContentPack, type Job, type ContentExtensionPack,
  type WorldRegistry, type WorldOp, type V2State, type ResolveResult, type StatData, type Hook } from './contracts.ts'
import { type Desk, type Resident, type Menu, Confirm, ask, live, must, check, pos, pay, income,
  roll, price, priceIndex, rate, note, recover, moveItem, sleep, debtClock, moneyMenu, applyEconomy,
  defaultPriceIndices, priceScale } from './economy.ts'
import { defaultProperties, defaultHomeMods, propertyClock, estateMenu, applyEstate } from './estate.ts'
import { defaultCourses, studyMenu, withApprenticeships, applyStudy } from './academy.ts'
import { defaultCasinoGames, casinoClock, gambleMenu, applyGamble } from './gambling.ts'
import { serviceItems, defaultFacilities, venueClock, venueMenu, applyTrade, applyVenue, readFileOrReport } from './venues.ts'
export { withApprenticeships }

type Shift=Job & {starts?:number[];specialty?:string;workplace?:string;duty?:string}
export type Employment={history:Record<string,{xp:number,rank:number,earned:number,accidents:number}>}
export type Needs={
 tick:number;anchor:number;balance:number;fatigue:number;comfort:number;flavor:number;fresh:number[]
 credited:number;managedRestUntil:number
 tastes:Record<string,number>;events:Hook[];lastSleep:number;seed:string
}
const {employment:work,needs:nutrition}=life
const {sleep:rest}=nutrition
const {market,exchange,share}=life.economy
type Trade=Omit<Shift,'risk'|'ranks'|'wage'> & {risk?:number}
const trades:Trade[]=life.jobs
export const defaultJobs:Shift[]=trades.map(row=>{
 const {id,name,shiftTicks,specialty,per}=row
 if(row.outdoor)return {...row,risk:row.risk!,wage:priceScale[work.tripScale]!,ranks:[...work.outdoorRanks]}
 const workplace=row.workplace!
 const wage:[number,number]=per==='shift'?
   [work.shiftRates[0]!*shiftTicks,work.shiftRates[1]!*shiftTicks]:priceScale[work.dayScale]!
 return {id,name,workplace,shiftTicks,per,wage,
   risk:row.risk??(work.hazardSites.includes(workplace)?work.hazardRisk:work.baseRisk),
   ranks:[...work.indoorRanks],needs:row.needs??[],
   ...(specialty?{specialty,starts:[...(row.starts??work.starts)]}:{})}
})

defaultJobs.push({id:'job.penance',name:'圣座劳役',workplace:'temple',shiftTicks:4,per:'shift',wage:[0,0],risk:0,ranks:['劳役']})
export const defaultS3Pack:ContentExtensionPack={
 ...life.pack,properties:defaultProperties,homeMods:defaultHomeMods,
 courses:defaultCourses,casinoGames:defaultCasinoGames,facilities:defaultFacilities,jobs:defaultJobs,items:serviceItems
}
export function registerS3(reg:WorldRegistry){
 mergeContentPack(reg,defaultS3Pack)
 // 正常加载时 S4 已登记本地币。独立注册生活包时补齐缺项，保留已有的流通范围。
 for(const coin of life.currencies)if(!reg.currencies.has(coin.id))reg.currencies.set(coin.id,structuredClone(coin))
 for(const city of reg.cities.values()){
   city.priceIndex??=defaultPriceIndices[city.id]??market.base
   // 保留 S4 的建筑风格、模型挂点与独立房间元数据。
   city.properties=city.properties.map(p=>{
     const attached={...p,...reg.properties.get(p.id)}
     reg.properties.set(p.id,attached)
     return attached
   })
 }
 return reg
}
function onboard(d:Desk,j:Shift){
 if(j.retired||j.city?.length&&!j.city.includes(d.city)||!d.site)return false
 const kinds=d.site.facilities
 if(j.id==='job.penance')return d.site.kind==='religious'||d.site.owner==='org.white_see'||kinds.some(x=>['temple','church','chapel','shrine'].includes(x))
 return kinds.includes('jobboard')||!!j.workplace&&kinds.includes(j.workplace)||j.outdoor&&kinds.includes('notary')
}
function startWait(d:Desk,j:Shift){
 const local=d.now+Math.floor((d.town?.clockOffsetMin??0)/30)
 return j.starts?.length?Math.min(...j.starts.map(h=>((2*h-local)%DAY+DAY)%DAY)):0
}
export function applyWork(d:Desk){
 const {s,r,o}=d,j:Shift=live(r.jobs.get(ask(o.job??o.id))),pc=s.pc
 if(j.id==='job.penance'){
   check(onboard(d,j)||s.where.tags.includes('temple'),'请到白日圣座教堂或宗教设施 temple 执行 1 班劳役') // gate:G2
   d.duration=j.shiftTicks;note(d,'完成圣座劳役 1 班','job',{job:j.id,skill:j.id});return
 }
 check(onboard(d,j),'请到招工板或岗位所在地接班')
 const wait=startWait(d,j)
 if(wait&&o.wait!==true)throw new Error('距下一班还有'+wait+'段，可选等候或接零工')
 const qualified=(id:string)=>pc.licenses.includes(id)||s.schools.unlocks.includes(id)||!!s.schools.records[id]?.pass
 check(!j.needs||j.needs.every(qualified),'先取得 '+j.needs?.join('、'))
 const shared=(s.orgs?.contracts??[]) as typeof s.economy.contracts
 const pact=j.requiresNotaryContract?[...s.economy.contracts,...shared].reverse().find(x=>x.kind==='share'&&(!x.status||x.status==='live')):undefined
 if(j.requiresNotaryContract)check(pact,'按公证所的免责与分账契约出勤')
 const mods=r.races.get(pc.race)?.mods
 const record=s.jobs.history[j.id]??={xp:0,rank:Math.min(j.ranks.length-1,Number(mods?.jobStartRankBonus??0)),earned:0,accidents:0}
 const skill=pc.skills[j.specialty??j.id]??0
 const pace=o.pace==='rush'?work.pace.rush:o.pace==='safe'?work.pace.safe:work.pace.normal
 d.duration=wait+Math.ceil(j.shiftTicks*pace.duration)
 const spent=pact?.oil??0
 if(spent)pay(d,spent,'出勤灯油分摊',true)
 const chance=j.risk*pace.risk*Math.max(work.riskFloor,1+work.fatigueRisk*s.needs.fatigue-work.skillRisk*skill-work.rankRisk*record.rank)
 const accident=roll(d,j.id+d.now)<chance
 const premium=j.outdoor||j.risk>=work.hazardThreshold?Number(mods?.hazardPay??1):1
 const gross=Math.round(price(d,j.wage)*premium*(1+record.rank*work.rankPay+skill*work.skillPay)*pace.pay)
 const cut=Math.floor(gross*(pact?.share??0)/100)
 if(pact&&cut){
   const recipient=pact.beneficiary??share.beneficiary
   check(!Object.hasOwn(Object.prototype,recipient),'请核对分账受益人')
   const orgs:Record<string,unknown>=s.orgs??={}
   const transfers=(orgs.transfers??={}) as Record<string,number>
   transfers[recipient]=(transfers[recipient]??0)+cut
 }
 const net=gross-cut-(accident?pact?.medical??0:0)
 if(accident){
   record.accidents++;pc.hp.cur=Math.max(1,pc.hp.cur-(j.outdoor?work.injury.outdoorHp:work.injury.indoorHp))
   pc.wounds.push({part:'left_arm',kind:'cut',grade:j.outdoor?2:1,bleeding:!pact?.medical,treated:!!pact?.medical})
   recover(d,-work.injury.sanity)
 }else{
   switch(j.duty){
     case 'hunter':
       if(pc.skills.anatomy)moveItem(d,'itm.sample',1)
       else moveItem(d,'itm.residue',1)
       break
     case 'pathfinder':s.schools.review+=1+skill;break
     case 'courier':{
       const bag=s.facilities.letters.find(x=>x.status==='sent')
       if(bag)bag.due=Math.max(d.now+1,bag.due-DAY*work.courierDays)
       break
     }
     case 'salvager':moveItem(d,'itm.case',1);break
   }
 }
 if(j.outdoor){
   recover(d,-Math.max(1,work.outdoorSanity-skill))
   if(!s.faith?.capProtected)pc.sanity.cap=Math.max(1,pc.sanity.cap-work.outdoorCap)
   recover(d,0)
 }
 if(net>=0)income(d,net,j.name);else s.economy.arrears-=net
 record.xp+=accident?work.injury.xp:pace.xp;record.earned+=net
 const promotion=record.xp>=work.xpPerRank*(record.rank+1)&&record.rank<j.ranks.length-1
 if(promotion)record.rank++
 if(j.org)pc.rep[j.org]=(pc.rep[j.org]??0)+Math.round((accident?work.injury.reputation:work.reputation)*Number(mods?.repGainMul??1))
 s.needs.fatigue+=Math.round(j.shiftTicks*pace.fatigue)
 note(d,j.name+' · '+(promotion?'晋升':'')+j.ranks[record.rank]+'，'+(accident?'工伤，':'')+'工资'+gross+'厘，扣分账与自付项后净得'+(net-spent)+'厘。','job',
   {id:j.id,job:j.id,skill:j.specialty??j.id,rank:record.rank,injury:accident,net:net-spent})
}

function diet(d:Desk){return d.r.races.get(d.s.pc.race)?.diet??d.s.pc.hunger.diet??'meals'}
export function nourish(d:Desk,soul:number,comfort:number,dish:string){
 const {pc,needs:n}=d.s
 check(diet(d)!=='soul_charge','上弦体质依靠封盏供能')
 const key='taste.'+dish,repeat=n.tastes[key]??0
 n.tastes[key]=repeat+1;n.flavor=Math.min(nutrition.max,n.flavor+Math.max(1,comfort-repeat))
 n.comfort=Math.min(nutrition.max,n.comfort+comfort)
 const until=d.s.faith?.until as Record<string,number>|undefined
 const boost=(until?.feast??0)>d.now?nutrition.feast:1
 recover(d,Math.round(comfort*boost*(repeat?nutrition.repeat:1))+(n.flavor>=nutrition.flavorBonusAt?1:0))
 if(soul>0){
   const restored=Math.min(soul,pc.hunger.debt)
   pc.hunger.debt-=restored;n.balance+=soul-restored
   pc.hunger.mealsToday=Math.round(pc.hunger.mealsToday*UNIT+soul)/UNIT
   n.credited=pc.hunger.mealsToday
   pc.stamina.cur=Math.min(pc.stamina.max,pc.stamina.cur+Math.ceil(soul/nutrition.soulPerStamina))
 }
 note(d,dish+' · 摄入'+soul+'厘魂，尚欠'+pc.hunger.debt+'厘。','eat')
}
import { edible } from './depth-bus.ts'
function eat(d:Desk){
 const {o,s,r}=d,p=s.pack
 if(typeof o.item==='string'&&edible(o.item)){
   const row=p.items.find(x=>x.id===o.item&&x.n>0&&(o.q==null||x.q===o.q))
   check(row,'还差 1 份所选品质的料理或药剂，可在厨房制作') // gate:G1
   const actor=String(o.actor??'pc')
   check(actor==='pc'||s.party.some(x=>x.id===actor),'请从旅人和同行者中选择 1 位食用者') // gate:G5
   if(!--row.n)p.items.splice(p.items.indexOf(row),1)
   note(d,actor+' 食用 '+(r.items.get(row.id)?.name??row.id)+'，品质 '+(row.q??1),'eat',{actor,item:row.id,q:row.q??1})
   return
 }
 if(diet(d)==='soul_charge'){
   const cost=Number(r.races.get(s.pc.race)?.mods.chargeLi??UNIT)
   pay(d,cost,'上弦',true)
   const repay=Math.min(cost,s.pc.hunger.debt)
   s.pc.hunger.debt-=repay;s.needs.balance+=cost-repay
   s.pc.stamina.cur=s.pc.stamina.max;note(d,'发条上弦，备用动力'+s.needs.balance+'厘。');return
 }
 if(!o.item){
   if(o.source==='pack'||p.jug.stored<UNIT)pay(d,UNIT,'开封进食',true)
   else p.jug.stored-=UNIT
   nourish(d,UNIT,nutrition.jugComfort,'餐壶温水');return
 }
 const item=live(r.items.get(ask(o.item)))
 check(nutrition.edible.includes(item.category),'请选择食物或药草')
 moveItem(d,item.id,-1)
 const effect=(key:string)=>item.effects.find(e=>e.op===key)?.value??0
 let soul=effect('meal')
 if(effect('blood')){
   check(diet(d)==='blood_or_meals','无法从血液中榨取残魂')
   const fresh=s.needs.fresh.findIndex(t=>t>d.now)
   check(fresh>=0,'已经冷却，无法榨魂')
   s.needs.fresh.splice(fresh,1);soul=effect('blood');s.pc.hp.cur=Math.min(s.pc.hp.max,s.pc.hp.cur+nutrition.bloodHp)
 }
 nourish(d,soul,effect('comfort')+(item.tags.includes('hot')?nutrition.hotComfort:0),item.name)
}

type Context={tick:number;rev:number;seed?:string;confirmed?:boolean}
function draft(state:V2State,reg:WorldRegistry,o:WorldOp,ctx?:Context):Desk{
 const s=structuredClone(state) as Resident
 const tick=pos(ctx?.tick??s.needs?.tick??0,Number.MAX_SAFE_INTEGER,0)
 const gauge={cur:100,max:100}
 const pc:StatData['pc']={name:'旅人',race:'race.unknown',lineage:null,hp:{...gauge},stamina:{...gauge},
   sanity:{base:100,cap:100,cur:100,band:'steady'},hunger:{mealsToday:0,debt:0},wounds:[],
   faith:{primary:null,depth:{},marks:[],imprints:[],backlash:null},skills:{},licenses:[],rep:{},expression:'neutral'}
 s.pc=Object.assign(pc,s.pc)
 const pack:StatData['pack']={zhan:0,coins:{},jug:{stored:0,capacity:nutrition.jugCapacity},lamp:{kind:'lamp.none',oilTicks:0,lit:false},weapons:[],items:[],relics:[]}
 s.pack=Object.assign(pack,s.pack)
 const where:StatData['where']={zone:'world',city:null,settlement:null,district:null,building:null,room:null,wild:null,
   lit:'dim',observed:true,civic:false,tags:[]}
 s.where=Object.assign(where,s.where);s.party??=[];s.present??=[]
 s.economy=Object.assign({bills:[],contracts:[],debts:[],serial:0,ledger:[],prices:{},demand:{},arrears:0},s.economy)
 s.housing=Object.assign({homes:{},offers:{},escrow:{},breakIns:[]},s.housing)
 s.schools=Object.assign({records:{},unlocks:[],review:0,certificates:[]},s.schools)
 s.casino=Object.assign({bets:[],chips:0,wins:0,losses:0,strikes:0,history:[]},s.casino)
 s.facilities=Object.assign({visits:{},tuned:{},waterproof:0,gearWear:0,prostheses:[],clues:[],books:[],rumors:[],letters:[],
   cases:[],lots:[],blocked:[],imprints:{},after:[],contacts:[],subscribed:[],routes:[]},s.facilities)
 s.jobs=Object.assign({history:{}},s.jobs)
 s.needs=Object.assign({tick,anchor:tick,balance:0,credited:0,managedRestUntil:-1,fatigue:0,comfort:nutrition.initialComfort,flavor:0,fresh:[],tastes:{},
   events:[],lastSleep:tick,seed:ctx?.seed??'living'},s.needs)
 const r=withApprenticeships(reg)
 const city=where.settlement??where.city??'outside',town=r.cities.get(city)
 const site=where.wild||town?.retired?undefined:town?.buildings.find(b=>b.id===where.building&&!b.retired)
 const d:Desk={s,r,o,city,town,site,seed:s.needs.seed,now:s.needs.tick,duration:1,hooks:[],confirmed:ctx?.confirmed===true,sleeping:false,apprentice:false}
 pc.hunger.diet=diet(d)
 return d
}
function hungerClock(d:Desk){
 const {s,now}=d,n=s.needs,pc=s.pc
 const elapsed=now-n.anchor,wind=diet(d)==='soul_charge'
 const dayChanged=elapsed%DAY===0
 if(dayChanged){
   pc.hunger.mealsToday=0;n.credited=0
   n.flavor=Math.max(0,n.flavor-nutrition.flavorDecay);n.comfort=Math.max(0,n.comfort-nutrition.comfortDecay)
   for(const city of Object.keys(s.economy.demand))s.economy.demand[city]!*=market.dailyRetention
   if(s.facilities.prostheses.length){
     s.facilities.gearWear+=s.facilities.prostheses.length
     if(s.facilities.gearWear>nutrition.gearWearLimit)pc.stamina.cur=Math.max(0,pc.stamina.cur-nutrition.wearStamina)
   }
 }
 if(elapsed%(wind?DAY:DAY/nutrition.mealsPerDay)===0){
   const cost=wind?Number(d.r.races.get(pc.race)?.mods.chargeLi??UNIT):UNIT
   const until=s.faith?.until as Record<string,number>|undefined
   if(!d.apprentice&&(until?.hunger_pause??0)<=now){
     if(wind&&n.balance<cost&&s.pack.zhan>=cost){pay(d,cost,'每日上弦',true);n.balance+=cost}
     const used=Math.min(cost,n.balance)
     n.balance-=used;pc.hunger.debt+=cost-used
     if(pc.hunger.debt){
       const penalty=Math.min(nutrition.maxPenalty,Math.ceil(pc.hunger.debt/UNIT))
       pc.stamina.cur=Math.max(0,pc.stamina.cur-penalty*nutrition.staminaPerPenalty);recover(d,-penalty)
       note(d,(wind?'发条需要上弦':'饥饿')+'，维生欠额 '+pc.hunger.debt+' 厘。','hunger')
     }
   }
 }
 if(d.sleeping||d.apprentice){
   n.fatigue=Math.max(0,n.fatigue-rest.fatigueRecovery)
   if(!pc.hunger.debt)pc.stamina.cur=Math.min(pc.stamina.max,pc.stamina.cur+Math.ceil(pc.stamina.max/rest.staminaTicks))
   n.lastSleep=now
 }else{
   n.fatigue=Math.min(nutrition.max,n.fatigue+rest.fatiguePerTick)
   if(n.fatigue>rest.fatigueThreshold&&elapsed%rest.penaltyInterval===0){
     pc.stamina.cur=Math.max(0,pc.stamina.cur-rest.staminaLoss)
     recover(d,n.comfort>rest.comfortThreshold?-rest.comfortableLoss:-rest.standardLoss)
   }
 }
}
function syncHome(d:Desk){
 const {s}=d,id=s.where.building,f=s.facilities
 const h=id?s.housing.homes[id]:undefined
 s.present=s.present.filter(x=>!x.id.startsWith('npc.tenant.')||x.id===h?.tenant?.id)
 if(h?.tenant&&!s.present.some(x=>x.id===h.tenant?.id)){
   const {id,name,race}=h.tenant
   s.present.push({id,name,race,role:'租客',attitude:0,expression:'neutral',talkable:true,secretTag:null})
 }
 for(const visitor of h?.visitors??[])if(!s.present.some(p=>p.id===visitor.id)&&!s.party.some(p=>p.id===visitor.id))
   s.present.push({...visitor})
 if(h?.key&&h.deity&&!h.tenant)f.altar=h.deity
 else delete f.altar
 if(f.dark&&(id!==f.dark.at||d.now>=f.dark.until||(!d.site&&!h?.key))){
   if(s.where.tags.includes('private_darkroom')&&id===f.dark.at)s.where.lit='dim'
   s.where.tags=s.where.tags.filter(x=>x!=='private_darkroom');delete f.dark
 }
 if(f.dark&&id===f.dark.at){
   if(!s.where.tags.includes('private_darkroom'))s.where.tags.push('private_darkroom')
   s.where.lit=s.pack.lamp.lit||s.where.tags.includes('solar_miracle')?'bright':'dark'
   s.where.observed=s.present.length>0||s.party.length>0||!!h?.guests.length
 }else if(h?.lit)s.where.lit='bright'
 if(f.waterproof>d.now)for(const w of s.pack.weapons)w.damp=false
 for(const city of d.r.cities.keys())s.economy.prices[city]=priceIndex(d,city)
}
function advance(d:Desk,to:number){
 pos(to,Number.MAX_SAFE_INTEGER,0)
 const {s}=d
 // 战斗中吃饭、教区稀汤及直接吸血由相应域入账，只接收本次增量。
 const fed=Math.round((s.pc.hunger.mealsToday-s.needs.credited)*UNIT)
 if(fed>0){
   const repaid=Math.min(s.pc.hunger.debt,fed)
   s.pc.hunger.debt-=repaid;s.needs.balance+=fed-repaid
 }
 s.needs.credited=s.pc.hunger.mealsToday
 if(d.sleeping||d.apprentice){
   s.sanity={...s.sanity,restUntil:to}
   s.needs.managedRestUntil=to
 }
 while(d.now<to&&s.pc.hp.cur>0){
   s.needs.tick=++d.now
   debtClock(d)
   if(s.pc.hp.cur<=0)break
   hungerClock(d)
   propertyClock(d,d.now%DAY===0);venueClock(d)
 }
 if(s.pc.hp.cur<=0){
   const papers=[...s.economy.contracts,...((s.orgs?.contracts??[]) as typeof s.economy.contracts)]
   const will=papers.reverse().find(x=>x.kind==='will')
   if(will?.beneficiary&&!s.economy.heir){s.economy.heir=will.beneficiary;note(d,will.summary,'will',{},true)}
 }
 casinoClock(d);syncHome(d)
 s.needs.events=d.hooks.slice(-32)
}
export function advanceS3(state:V2State,reg:WorldRegistry,tick:number,seed?:string,events:Hook[]=[]):V2State{
 if(!state.pc||!state.pack||!state.where)return state
 const d=draft(state,reg,{op:'advance'},{tick:Number(state.needs?.tick??0),rev:state.rev,...(seed?{seed}:{})})
 advance(d,tick);events.push(...d.hooks.filter(h=>h.meta?.breach));return d.s
}

export const s3Ops=life.operations

// 两个入口共享同一组动作。金额到达这里时均为整数厘。
function normalize(d:Desk):WorldOp{
 const {o,r,s}=d
 switch(o.op){
   case 'exam':return {...o,op:'study',action:'exam'}
   case 'renovate':return {...o,op:'home',action:'install'}
   case 'rent':return {...o,op:'rent_home'}
   case 'buy_home':return {...o,mortgage:o.plan==='loan'||o.mortgage===true}
   case 'sign':return {...o,amount:o.amount??o.zhan,beneficiary:o.beneficiary??o.with}
   case 'eat':
     if(o.from)check(o.from===d.site?.id,'餐食不在现场')
     if(typeof o.kind==='string'&&r.items.has(o.kind))return {...o,item:o.kind}
     if(o.from&&!o.item&&diet(d)!=='soul_charge'){
       const f=[...r.facilities.values()].find(x=>!x.retired&&x.handlerId==='meal'&&d.site?.facilities.includes(x.kind))
       if(f)return {...o,op:'venue',service:f.id}
     }
     return o
   case 'service':case 'surgery':{
     if(o.at)check(o.at===d.site?.id,'医疗场所不符')
     const matching=[...r.facilities.values()].find(x=>!x.retired&&d.site?.facilities.includes(x.kind)&&
       (o.op==='surgery'?x.handlerId==='gear':x.id===o.facility||x.kind===o.facility||d.site?.id===o.facility))
     return {...o,op:'venue',service:o.service??matching?.id}
   }
   case 'bet_big':case 'gamble':{
     const g=r.casinoGames.get(String(o.game))
     const pick=o.pick??o.target
     if(typeof pick!=='string')return o
     if(g?.kind==='voyage')return {...o,voyage:o.voyage??pick,side:o.side??'returned'}
     if(g?.kind==='lottery'||g?.kind==='roulette'&&Number.isInteger(Number(pick)))
       return {...o,number:Number(pick),side:'number'}
     if(s.casino.bets.some(b=>b.game===g?.id&&!b.due))return {...o,action:o.action??pick}
     return {...o,side:o.side??pick}
   }
   default:return o
 }
}
function perform(d:Desk){
 const {o,s}=d
 switch(o.op){
   case 'work':return applyWork(d)
   case 'eat':return eat(d)
   case 'rest':
     if(s.where.building&&s.housing.homes[s.where.building])return applyEstate(d)
     if(o.service)return applyVenue(d,nourish,applyWork)
     if(d.site?.facilities.includes('inn')){
       const inn=must([...d.r.facilities.values()].find(x=>x.kind==='inn'&&!x.retired))
       d.o={...o,service:inn.id};return applyVenue(d,nourish,applyWork)
     }
     sleep(d,o.until?rest.nightTicks:o.minutes?Math.ceil(pos(o.minutes,rest.maxMinutes)/30):rest.napTicks,
       s.where.lit==='bright'?rest.brightComfort:rest.dimComfort,0)
     note(d,'原地歇息，未入住。');return
   case 'study':return applyStudy(d)
   case 'buy':case 'sell':return applyTrade(d)
   case 'gamble':case 'bet_big':case 'chips':return applyGamble(d)
   case 'home':case 'buy_home':case 'rent_home':case 'sell_home':return applyEstate(d)
   case 'venue':case 'surgery':return applyVenue(d,nourish,applyWork)
   case 'read_book':case 'report':return readFileOrReport(d)
   case 'bill':case 'sign':case 'exchange':case 'repay':case 'fill_jug':return applyEconomy(d)
   case 'advance':d.duration=0;return
   default:throw new Error('未识别的城市生活操作')
 }
}
export function resolveS3(state:V2State,reg:WorldRegistry,op:WorldOp,ctx?:Context):ResolveResult{
 const rev=ctx?.rev??state.rev
 try{
   check(state.pc&&state.pack&&state.where,'请先建立人物、行囊和现场记录。')
   const d=draft(state,reg,op,ctx)
   advance(d,ctx?.tick??d.now)
   if(d.s.pc.hp.cur<=0&&op.op!=='advance')
     return {state:d.s,verdict:{op:op.op,ok:false,rev,why:'角色已死亡'},hooks:d.hooks}
   d.o=normalize(d)
   const shifts=d.o.op==='work'?pos(d.o.shifts??1):1
   for(let i=0;i<shifts;i++){
     if(i)d.o={...d.o,wait:true}
     perform(d)
     if(d.sleeping&&d.duration>=12) {
       const quality=d.site?.facilities.includes('sanatorium')||d.s.needs.comfort>=80?1.25:
         d.s.where.civic?1:d.s.where.wild?.anchored?.5:.25
       note(d,'睡眠 '+d.duration+' 段，床位品质 '+quality,'slept',{quality,civic:d.s.where.civic,at:d.now+d.duration})
     }
     advance(d,d.now+d.duration)
     if(!d.s.pc.hp.cur)break
   }
   return {state:d.s,verdict:{op:op.op,ok:true,rev,tier:d.confirmed?2:1},hooks:d.hooks}
 }catch(error){
   const why=error instanceof Error?error.message:'交易未完成'
   if(error instanceof Confirm)return {state,verdict:{op:op.op,ok:false,why,rev,tier:2},hooks:[],
     pending:{id:'cf.'+(rev+1),say:why,op:structuredClone(op),createdRev:rev,expires:rev+3}}
   return {state,verdict:{op:op.op,ok:false,why,rev},hooks:[]}
 }
}
export function projectS3(state:V2State,reg:WorldRegistry):Partial<StatData>{
 if(!state.pc||!state.pack)return {}
 const d=draft(state,reg,{op:'project'}),{s}=d,{economy:e}=s
 const assets:StatData['assets']={
   homes:Object.values(s.housing.homes).map(h=>({id:h.id,mods:h.mods,tenure:h.tenure,...(h.until?{until:String(h.until)}:{})})),
   bills:[...e.bills,...((s.assets as StatData['assets']|undefined)?.bills??[]).filter(b=>b.id.startsWith('tax.'))],contracts:e.contracts.map(c=>({id:c.id,kind:c.kind,summary:c.summary,...(c.due?{due:String(c.due)}:{})})),
   debts:e.debts.map(b=>({id:b.id,zhan:b.zhan,creditor:b.creditor,due:String(b.due)})),
   bets:s.casino.bets.map(b=>({id:b.id,game:b.game,zhan:b.zhan,target:b.target})),
   courses:Object.entries(s.schools.records).map(([id,p])=>({id,attended:p.attended,of:p.of,exam:p.exam}))
 }
 const pack=structuredClone(s.pack)
 for(const rel of pack.relics)if(!rel.appraised)delete rel.fake
 const home=s.where.building?s.housing.homes[s.where.building]:undefined
 return {pc:s.pc,pack,assets,hooks:s.needs.events,...(home?{present:s.present}:{}),
   ...(home||s.facilities.dark?{where:s.where}:{})}
}
/** 地图及酒馆可共享的可见账目。不要把暗标底细、庄家底牌、牌堆或未鉴定真伪发给客户端。 */
export function s3View(state:V2State,reg:WorldRegistry){
 const d=draft(state,reg,{op:'view'}),{s}=d
 const {fatigue,comfort,flavor,balance,tick,tastes}=s.needs
 const {chips,wins,losses,strikes,distress,history}=s.casino
 return {
   tick,needs:{fatigue,comfort,flavor,balance,tastes,hunger:s.pc.hunger},
   index:priceIndex(d),prices:s.economy.prices,ledger:s.economy.ledger,arrears:s.economy.arrears,
   employment:s.jobs.history,schools:s.schools,housing:s.housing,
   casino:{chips,wins,losses,strikes,distress,history,
     tables:s.casino.bets.map(({id,game,kind,hand,table,score,opponent,point,heat,call,face,due,target,odds,zhan})=>({
       id,game,kind,hand,table,score,opponent,heat,call,face,due,target,odds,zhan,...(kind==='arena'?{}:{point})
     }))},
   facilities:{...s.facilities,lots:s.facilities.lots.map(({fake,deadly,...lot})=>lot.known?{...lot,fake,deadly}:lot)}
 }
}
export function s3Menu(state:V2State,reg:WorldRegistry):Menu[]{
 if(!state.pc||!state.pack||!state.where)return []
 const d=draft(state,reg,{op:'menu'}),{s}=d
 const out=[...estateMenu(d),...studyMenu(d),...gambleMenu(d),...moneyMenu(d),...venueMenu(d)]
 for(const j of d.r.jobs.values() as Iterable<Shift>){
   if(!onboard(d,j))continue
   const wait=startWait(d,j)
   out.push({label:j.name+' · '+j.shiftTicks+'段 '+price(d,j.wage)+'厘'+(wait?' 等'+wait+'段':''),
     detail:'风险 '+Math.round(j.risk*100)+'% '+(j.requiresNotaryContract?'须有分账契约。':'')+(j.needs?.join('、')??'可随时接班'),
     op:{op:'work',job:j.id,wait:wait>0,pace:'normal'},fields:{pace:['normal','safe','rush']}})
 }
 const wind=diet(d)==='soul_charge'
 out.push({label:wind?'上弦':'进食一盏魂',op:{op:'eat'}},{label:'开封入餐壶',op:{op:'fill_jug',amount:UNIT},fields:{amount:'厘'}})
 if(!wind)for(const x of s.pack.items){
   const item=d.r.items.get(x.id)
   if(item&&(edible(item.id)||nutrition.edible.includes(item.category)))out.push({label:'食用 '+item.name+' ×'+x.n,op:{op:'eat',item:x.id}})
 }
 if(!s.where.building||!s.housing.homes[s.where.building])out.push({label:d.site?.facilities.includes('inn')?'住店':'小憩',op:{op:'rest'}})
 const coins=[...reg.currencies.keys()].filter(id=>{try{rate(d,id);return true}catch{return false}})
 if(coins.length)for(const m of out)if(['buy','venue','study'].includes(m.op.op)&&m.op.service!=='currency'){
   m.fields={...m.fields,currency:[exchange.currency,...coins]}
 }
 return out
}
export function previewS3(state:V2State,reg:WorldRegistry,op:WorldOp,ctx?:Context){
 // 只报价，不通过撤销客户端试算预读考试答案、暗标、航次、生死或牌序。
 const result=resolveS3(state,reg,op,ctx)
 const d=draft(state,reg,op,ctx)
 const action=op.action??'bet'
 const gamble=op.op==='gamble'||op.op==='bet_big'
 const stake=gamble&&(action==='bet'||action==='start')?Number(op.amount??op.stake??op.zhan??op.bet):0
 const charges=(result.state.economy?.ledger as Resident['economy']['ledger']|undefined)??[]
 const before=d.s.economy.ledger
 const last=before.at(-1)
 const index=last?charges.findLastIndex(x=>x.tick===last.tick&&x.li===last.li&&x.why===last.why):-1
 const quote=charges.slice(index+1).filter(x=>x.tick===d.now&&x.li<=0)
 return {verdict:result.verdict,...(result.pending?{pending:result.pending}:{}),
   li:!result.verdict.ok?0:gamble?-stake:quote.reduce((sum,x)=>sum+x.li,0),
   ticks:result.verdict.ok&&gamble?1:Number(result.state.needs?.tick??d.now)-d.now}
}
export const resolveEstate=resolveS3,resolveEconomy=resolveS3,resolveAcademy=resolveS3,
  resolveGambling=resolveS3,resolveVenues=resolveS3,resolveLifeSim=resolveS3
export const projectEstate=projectS3,projectEconomy=projectS3,projectAcademy=projectS3,
  projectGambling=projectS3,projectVenues=projectS3,projectLifeSim=projectS3
