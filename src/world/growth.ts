import { mergeContentPack, type Hook, type WorldRegistry, type V2State, type WorldOp, type StatData, type ItemDef } from './contracts.ts'
import type { DepthModule, DepthCtx, DepthPreview, GateId } from './depth-types.ts'
import pack from '../../content/depth/growth.json' with { type: 'json' }
import life from '../../content/life.json' with { type: 'json' }

export type Numbers = Record<string, number>
export function registerPack(r:WorldRegistry, data:{items:(Omit<ItemDef,'price'> & {price:number[]})[],depth:NonNullable<Parameters<typeof mergeContentPack>[1]['depth']>}){
  const items=data.items.map(x=>({...x,price:[x.price[0]!,x.price[1]!] as [number,number]}))
  return mergeContentPack(r,{items,depth:data.depth})
}
export type Ledger = V2State & Partial<Pick<StatData,'where'|'time'|'party'|'assets'>> & {
  pc: StatData['pc'] & { affinity?: string[] }
  pack: Omit<StatData['pack'],'items'> & { items: {id:string,n:number,q?:number}[] }
  retinue?: { members?: Record<string,{ skills?: Numbers, race?:string }> }
  tick?: number
}
export const ledger = (v:V2State) => v as Ledger
export const str = (x:unknown) => typeof x === 'string' ? x.trim() : ''
export function context(v:V2State, c?: Partial<DepthCtx>):DepthCtx {
  const s=ledger(v)
  return {rev:c?.rev??s.rev,tick:c?.tick??s.tick??Number(s.needs?.tick??s.sanity?.tick??s.time?.tick??0),
    seed:c?.seed??(str(s.seed)||(s.growth as Growth)?.seed||''),
    city:s.where?.city??c?.city??null,confirmed:!!c?.confirmed}
}
export function hash(key:string){
  let x=2166136261
  for(const c of key)x=Math.imul(x^c.charCodeAt(0),16777619)
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}
export function plus(dst:Numbers, mods:Numbers={}, scale=1){
  for(const [k,x] of Object.entries(mods)) dst[k]=(dst[k]??0)+x*scale
  return dst
}
export function sites(v:V2State,r:WorldRegistry) {
  const w=ledger(v).where
  const b=r.cities.get(w?.city??'')?.buildings.find(x=>x.id===w?.building)
  return [...(b?.facilities??[]),...(w?.tags??[])]
}
// 仅解析显示文本。技能、账本数量、设施判定与动作参数继续使用原始键。
const skillLabels:Record<string,string>={
  sword:'剑术',sabre:'军刀',axe:'斧术',hammer:'战锤',spear:'长枪',melee:'近战',brawl:'搏斗',knife:'短刀',dagger:'匕首',fencing:'击剑',
  rifle:'步枪',pistol:'手枪',revolver:'转轮手枪',nailer:'钉枪',artillery:'火炮',firearm:'火器',shotgun:'霰弹枪',
  bow:'长弓',archery:'箭术',shooting:'射击',guard:'守护',shield:'盾术',dodge:'闪避',endurance:'耐力',
  metallurgy:'冶金',gunsmith:'枪匠',tailoring:'裁缝',perfume:'调香',chemist:'调剂',toxicology:'毒理',cooking:'料理',
  mechanical_precision:'精密机械',engineering:'工程',smith:'锻造',craft:'手艺',repair:'修理',carpentry:'木匠',woodcraft:'木工',
  farming:'耕种',breeding:'繁育',ranch:'畜牧',sleight:'巧手',riding:'骑术',stealth:'潜行',tracking:'追踪',survey:'测绘',
  cartography:'制图',navigation:'航海',survival:'求生',mining:'采矿',salvage:'打捞',fishing:'垂钓',herbalism:'草药',gathering:'采集',
  sorcery:'魔法',law:'律法',literacy:'识字',occult:'秘学',ritual:'仪式',research:'研究',religion:'神学',anatomy:'解剖',
  appraisal:'鉴定',antiques:'古物',investigation:'调查',archaeology:'考古',medicine:'医术',nursing:'护理',trade:'交易',
  performance:'演出',negotiation:'谈判',singing:'歌唱',persuasion:'说服',leadership:'统率',management:'经营',commerce:'商学',
}
export const facilityLabels:Record<string,string>={
  arena:'斗坑',temple:'教堂或神殿',notary:'公证所',workshop:'白炉工坊',inn:'旅舍',school:'学院',
  hospital:'医馆',sanatorium:'静养院',shop_arms:'武器店',appraisal:'鉴定所',jobboard:'招工板',
  station:'车站',library:'图书馆',theater:'剧院',salon:'沙龙',casino:'赌场',tavern:'酒馆',post:'邮局',farm:'农场',
}
export function skillName(r:WorldRegistry,id:string){
  const row=r.depth.skillGroups.get(id)??r.depth.attrs.get('attr.'+id)
  if(id==='gather')return '采集'
  if(id==='nightmark')return '夜蚀'
  return str(row?.name)||skillLabels[id]||str(r.depth.almanacGroups.get(id)?.name)||'所选技能'
}
export function actorName(v:V2State,id:string){
  const s=ledger(v)
  const members=s.retinue?.members as Record<string,{name?:string}>|undefined
  return id==='pc'?'旅人':members?.[id]?.name??s.party?.find(x=>x.id===id)?.name??'同伴'
}
export function itemName(r:WorldRegistry,id:string){
  const named=r.items.get(id)??r.currencies.get(id)??r.weapons.get(id)??r.armor.get(id)??r.ammo.get(id)??r.relics.get(id)
  if(named)return named.name
  const fragment=/^frag\.(.+)\.(\d+)$/.exec(id)
  if(fragment)return (r.depth.affixes.get('aff.'+fragment[1])?.name??'')+'铭片（'+fragment[2]+' 级）'
  if(id.startsWith('itm.ingot.'))return (r.depth.materials.get('mat.'+id.slice(10))?.name??'金属')+'锭'
  if(id.startsWith('itm.specimen'))return '标本'
  if(id.startsWith('itm.rubbing'))return '拓片'
  return '所选物品'
}
export function placeName(r:WorldRegistry,id:string|null|undefined,fallback='城外'){
  if(!id)return fallback
  if(id.startsWith('field.'))return '城外荒野任务区'
  if(id.startsWith('lease.'))return '第 '+id.slice(6)+' 号租田'
  const plot=/^(.+)\.(mod\.[^.]+)\.(\d+)$/.exec(id)
  if(plot)return (r.properties.get(plot[1]!)?.name??'住宅')+'·'+(r.homeMods.get(plot[2]!)?.name??'菜圃')+' '+plot[3]+' 号'
  const city=r.cities.get(id.split('.b.')[0]!)
  return r.cities.get(id)?.name??r.regions.get(id)?.name??r.nations.get(id)?.name??r.properties.get(id)?.name??
    city?.buildings.find(b=>b.id===id)?.name??facilityLabels[id]??fallback
}
export function here(v:V2State,r:WorldRegistry){
  const w=ledger(v).where
  return placeName(r,w?.building,w?.building?'当前建筑':w?.civic?'街道':'野外')
}
export function count(v:V2State,id:string){
  return ledger(v).pack?.items?.reduce((n,i)=>n+(i.id===id?i.n:0),0)??0
}
export function moveItem(s:Ledger,id:string,n:number,q?:number){
  const rows=s.pack.items??=[]
  if(n>0){
    const row=rows.find(x=>x.id===id && x.q===q)
    if(row) row.n+=n
    else rows.push(q===undefined?{id,n}:{id,n,q})
  }else{
    for(const row of rows){
      if(row.id!==id || (q!==undefined && (row.q??1)!==q))continue
      const take=Math.min(-n,row.n)
      row.n-=take
      n+=take
      if(!n)break
    }
    s.pack.items=rows.filter(row=>row.n>0)
  }
}

// 四个模块共用报价、差额与确认流程。确认前不写账本。
export type Plan = DepthPreview & { jug?:number, batches?:Numbers }
export const plan = (ticks=0):Plan=>({ok:true,needs:[],gain:[],cost:{ticks},tier:1})
export function need(p:Plan,gate:GateId,what:string,have:string|number,want:string|number){
  p.needs.push({gate,what,have,want})
  p.ok=p.needs.length===0
}
export function resources(p:Plan,v:V2State,r:WorldRegistry){
  const bag=ledger(v).pack
  function price(what:string,have:number,want:number) {
    if(have<want)need(p,'G1',what+'需 '+want+'，现有 '+have+'，还差 '+(want-have),have,want) // gate:G1
  }
  price('封盏（厘）',bag?.zhan??0,p.cost.li??0)
  price('餐壶魂（厘）',bag?.jug?.stored??0,p.jug??0)
  for(const [id,n] of Object.entries(p.cost.coins??{}))price(itemName(r,id),bag?.coins?.[id]??0,n)
  for(const [id,n] of Object.entries(p.cost.items??{})){
    const q=p.batches?.[id]
    const stock=q===undefined?count(v,id):bag?.items?.reduce((sum,x)=>sum+(x.id===id&&(x.q??1)===q?x.n:0),0)??0
    price(itemName(r,id)+(q===undefined?'':'（品质 '+q+'）'),stock,n)
  }
  return p
}
export function detail(p:Plan,r:WorldRegistry){
  const {li,coins,items,ticks,sanity}=p.cost
  return [...p.needs.map(x=>x.what),li&&li+' 厘',p.jug&&'餐壶 '+p.jug+' 厘',
    ...Object.entries({...coins,...items}).map(([k,n])=>itemName(r,k)+' ×'+n),ticks&&ticks+' 段',sanity&&'理智 -'+sanity,
    p.chance!==undefined?'成功率 '+Math.round(p.chance*100)+'%':'',...p.gain,p.next].filter(Boolean).join('，')
}
export function hook(ctx:DepthCtx,kind:string,text:string,meta:Record<string,unknown>={}):Hook{
  return {id:'h.'+kind+'.'+ctx.rev+'.'+ctx.tick+'.'+Math.floor(hash(text)*1e9),kind,text,must:true,meta}
}
export function commit(v:V2State,r:WorldRegistry,op:WorldOp,ctx:DepthCtx,p:Plan,
    apply:(s:Ledger,meta:Record<string,unknown>)=>string,kind=op.op):ReturnType<DepthModule['resolve']> {
  const verdict={op:op.op,rev:ctx.rev,tier:p.tier,why:detail(p,r),ok:p.ok}
  if(!p.ok)return {state:v,verdict,hooks:[]} // gate:G1–G5/G8/G9 逐项原因在 preview.needs
  if(p.tier===2&&!ctx.confirmed){
    const id='cf.'+ctx.rev+'.'+Math.floor(hash(JSON.stringify(op)+ctx.tick)*1e9)
    const say=detail(p,r)+'，请确认本次操作'
    return {state:v,verdict:{...verdict,ok:false,why:say},hooks:[],pending:{id,op,say,expires:3,createdRev:ctx.rev}} // gate:G6
  }
  const s=ledger(structuredClone(v))
  const meta:Record<string,unknown>={tick:ctx.tick+(p.cost.ticks??0),ticks:p.cost.ticks,cost:p.cost,city:ctx.city}
  if(p.cost.li)s.pack.zhan-=p.cost.li
  if(p.jug)meta.jugDelta=-p.jug
  for(const [id,n] of Object.entries(p.cost.coins??{}))s.pack.coins[id]=s.pack.coins[id]!-n
  for(const [id,n] of Object.entries(p.cost.items??{}))moveItem(s,id,-n,p.batches?.[id])
  const actual=apply(s,meta)
  verdict.why=detail({...p,gain:[actual]},r)
  return {state:s,verdict,hooks:[hook(ctx,kind,verdict.why,meta)]}
}

type Actor = {skills:Numbers,prog:Numbers,temper:Numbers,practice:Numbers,attrs:Numbers,attrProg:Numbers,
  attrTemper:Numbers,featPoints:number,feats:string[],pendingFeats:string[],queue:string[],affinity:string[],race:string}
type Growth = {actors:Record<string,Actor>,day:number,absorbed:number,city:string,seed:string,tick:number}
type Feat = {id:string,name:string,requires:Numbers,mods:Numbers,effect:string,previous?:string,ranks?:Feat[]}
const empty=():Growth=>({actors:{},day:-1,absorbed:0,city:'',seed:'',tick:0})
const builtin=pack.depth
const initial=(level:number)=>Math.max(10,Math.round(100*.93**level))
const dayOf=(tick:number)=>Math.floor(tick/48)
const attrsAlias:Record<string,string>={strength:'might',agility:'finesse',vigor:'vigor'}
function start(s:Ledger,id:string,r?:WorldRegistry):Actor{
  const pc=id==='pc', m=s.retinue?.members?.[id]
  const race=(pc?s.pc?.race:m?.race??s.party?.find(x=>x.id===id)?.race)||'race.human'
  const raceDef=(r?.depth.raceAttrs.get(race)??builtin.raceAttrs.find(x=>x.id===race)) as
    {delta:Numbers,affinity:string[],choices?:number}|undefined
  const a:Actor={skills:{},prog:{},temper:{},practice:{},attrs:{},attrProg:{},attrTemper:{},
    featPoints:pc?s.pc?.featPoints??0:0,feats:pc?[...s.pc?.feats??[]]:[],pendingFeats:[],queue:[],race,
    affinity:raceDef?.choices&&pc?[...new Set(s.pc?.affinity??[])].slice(0,raceDef.choices):[...raceDef?.affinity??[]]}
  for(const row of r?.depth.attrs.size?r.depth.attrs.values():builtin.attrs){
    const k=str(row.id).replace(/^attr\./,'')
    a.attrs[k]=Number(row.base)+(raceDef?.delta[k]??0)
    a.attrProg[k]=0
    a.attrTemper[k]=100
  }
  for(const [skill,L] of Object.entries((pc?s.pc?.skills:m?.skills)??{})){
    if(skill.startsWith('training.')){
      const k=attrsAlias[skill.slice(9)]
      if(k)a.attrProg[k]=10*L
    }else if(skill==='strength')a.attrs.might=(a.attrs.might??8)+L
    else if(!Object.hasOwn(Object.prototype,skill)){
      a.skills[skill]=L
      a.temper[skill]=!L&&a.affinity.includes(skill)?150:initial(L)
      a.prog[skill]=0
    }
  }
  for(const key of a.affinity)if(!Object.hasOwn(Object.prototype,key))a.temper[key]??=150
  return a
}
function read(v:V2State,r?:WorldRegistry){
  const s=ledger(v)
  const g=Object.assign(empty(),structuredClone(v.growth as Growth|undefined))
  g.actors.pc??=start(s,'pc',r)
  for(const [id,a] of Object.entries(g.actors)){
    if(!a.attrTemper||!a.queue||!a.attrs||!a.practice)g.actors[id]={...start(s,id,r),...a}
  }
  for(const [k,L] of Object.entries(s.pc?.skills??{})){
    if(k.startsWith('training.')||k==='strength'||Object.hasOwn(Object.prototype,k))continue
    const a=g.actors.pc
    a.skills[k]=L
    a.temper[k]??=initial(L)
    a.prog[k]??=0
  }
  return g
}
export function migrateGrowth(v:V2State,r:WorldRegistry):V2State {
  return {...v,growth:read(v,r),depthVersion:1}
}
export function actorData(v:V2State,r:WorldRegistry,id='pc'){
  return read(v,r).actors[id]??start(ledger(v),id,r)
}
export function present(v:V2State,id:string){
  return !!id&&!Object.hasOwn(Object.prototype,id)&&(id==='pc'||!!ledger(v).retinue?.members?.[id]||
    !!ledger(v).party?.some(m=>m.id===id)||!!(v.growth as Growth|undefined)?.actors?.[id])
}
function edit(s:Ledger,r:WorldRegistry,id:string,c?:DepthCtx){
  const g=read(s,r)
  if(c){
    g.seed=c.seed||g.seed
    g.tick=c.tick
    g.city=c.city??g.city
    if(g.day!==dayOf(c.tick)){g.day=dayOf(c.tick);g.absorbed=0}
  }
  s.growth=g
  const a=g.actors[id]??=start(s,id,r)
  return {g,a}
}
export function almanac(seed:string,city:string,absDay:number,r:WorldRegistry){
  const groups=[...r.depth.almanacGroups.keys()]
  return groups[Math.floor(hash([seed,city,absDay].join('|'))*groups.length)]??'knowledge'
}
function related(r:WorldRegistry,skill:string){
  let row=r.depth.skillGroups.get(skill)
  if(!row){
    let best=0
    for(const [key,x] of r.depth.skillGroups)if(key.length>best&&skill.startsWith(key)){row=x;best=key.length}
  }
  return {group:str(row?.group)||'knowledge',attr:str(row?.attr)||'resolve',category:str(row?.category)}
}
function catalog(r:WorldRegistry){
  return [...r.depth.feats.values()].flatMap(x=>{const f=x as Feat;return [f,...f.ranks??[]]})
}
function featName(r:WorldRegistry,id:string){return catalog(r).find(x=>x.id===id)?.name??'前序心得'}
function missing(f:Feat,s:Ledger,r:WorldRegistry,a:Actor){
  const gaps:string[]=[]
  if(f.previous&&!a.feats.includes(f.previous))gaps.push('先领悟 '+featName(r,f.previous))
  for(const [key,n] of Object.entries(f.requires)){
    const score=Math.max(...key.split('|').map(k=>{
      if(k==='nightmark')return Number((s.nightmark as {value:number})?.value??0)
      if(Object.hasOwn(a.attrs,k))return a.attrs[k]!
      if(['melee','firearm','craft','gather'].includes(k)){
        return Math.max(0,...Object.entries(a.skills).map(([id,L])=>{
          const rel=related(r,id)
          return k===rel.group||k===rel.category?L:0
        }))
      }
      return a.skills[k]??0
    }))
    if(score<n)gaps.push(key.split('|').map(k=>skillName(r,k)).join('或')+' '+score+'/'+n+'，差 '+(n-score))
  }
  return gaps
}
function assess(s:Ledger,r:WorldRegistry,a:Actor){
  const prev=new Set(a.pendingFeats)
  a.pendingFeats=catalog(r).filter(f=>!a.feats.includes(f.id)&&(prev.has(f.id)||!missing(f,s,r,a).length)).map(f=>f.id)
}
function sync(s:Ledger,id:string,a:Actor){
  if(id==='pc'&&s.pc)s.pc.skills={...s.pc.skills,...a.skills}
}
function levelUp(s:Ledger,r:WorldRegistry,a:Actor,skill:string,learn=false){
  a.skills[skill]=(a.skills[skill]??0)+1
  if(sum(a.skills)%5===0)a.featPoints++
  a.temper[skill]=learn?100:Math.max(10,Math.round((a.temper[skill]??100)*.93))
  for(const id of [...a.queue]){
    if(!a.featPoints||!a.pendingFeats.includes(id))continue
    a.featPoints--
    a.feats.push(id)
    a.queue=a.queue.filter(x=>x!==id)
  }
  assess(s,r,a)
}
function attrXp(a:Actor,k:string,value:number){
  const total=(a.attrProg[k]??0)+value
  a.attrProg[k]=total%100
  for(let i=0;i<Math.floor(total/100);i++){
    a.attrs[k]=(a.attrs[k]??8)+1
    if(a.attrs[k]!%10===0)a.featPoints++
    a.attrTemper[k]=Math.max(10,Math.round((a.attrTemper[k]??100)*.95))
  }
}
const sum=(m:Numbers)=>Object.values(m).reduce((n,x)=>n+x,0)
function progress(s:Ledger,r:WorldRegistry,a:Actor,skill:string,gain:number){
  const total=(a.prog[skill]??0)+gain, attr=related(r,skill).attr
  a.prog[skill]=total%100
  // 本次刚达标的节点不能抢占本次升级。
  for(let i=0;i<Math.floor(total/100);i++)levelUp(s,r,a,skill)
  attrXp(a,attr,Math.floor(gain*.2*(a.attrTemper[attr]??100)/100))
  assess(s,r,a)
}
function award(s:Ledger,r:WorldRegistry,id:string,skill:string,base:number,c:DepthCtx,source=''){
  const {a,g}=edit(s,r,id,c)
  const rel=related(r,skill)
  const temper=a.temper[skill]??=a.affinity.includes(skill)?150:100
  const daily=almanac(g.seed,g.city,dayOf(c.tick),r)===rel.group?2:1
  const feat=source==='plant'&&a.feats.includes('feat.ground_reader')?1.5:1
  const gain=Math.round(base*temper/100*daily*(a.affinity.includes(skill)?1.25:1)*feat)
  a.practice[skill]=(a.practice[skill]??0)+base
  const old=a.feats.length
  progress(s,r,a,skill,gain)
  sync(s,id,a)
  const learned=a.feats.slice(old).map(x=>catalog(r).find(f=>f.id===x)?.name??x)
  return actorName(s,id)+' '+skillName(r,skill)+' 熟练 +'+gain+'，等级 '+(a.skills[skill]??0)+'，进度 '+a.prog[skill]+'/100，火候 '+temper+'%→'+a.temper[skill]+'%'+(learned.length?'，领悟 '+learned.map(k=>featName(r,k)).join('、'):'')
}
export function gainXp(v:V2State,r:WorldRegistry,actor:string,skill:string,base:number,c:DepthCtx,src=''){
  const s=ledger(structuredClone(v))
  if(skill&&!Object.hasOwn(Object.prototype,skill))award(s,r,actor,skill,base,c,src)
  return s
}
function sleep(s:Ledger,r:WorldRegistry,actors:string[],quality:number,cook?:string){
  const san=s.pc?.sanity, cap=san?.base?san.cap/san.base:1
  const breakfast=!!cook&&cook!=='pc'&&(actorData(s,r,cook).skills.cooking??0)>=1
  const changes:string[]=[]
  for(const id of new Set(actors)){
    const {a}=edit(s,r,id)
    const attrs:Numbers={}
    const pastry=(s.cookery as {pastry?:Numbers})?.pastry?.[id]??0
    const list=Object.entries(a.practice).filter(([,d])=>d>0).sort((a,b)=>b[1]-a[1])
    for(const [i,[k,d]] of list.entries()){
      const {group,attr}=related(r,k)
      attrs[attr]=(attrs[attr]??0)+d
      const factor=['knowledge','social'].includes(group)?1+.1*pastry:1
      const delta=Math.min(12,2+Math.floor(Math.sqrt(d)))*quality*cap*factor+(breakfast&&i<3?1:0)
      const old=a.temper[k]??100
      a.temper[k]=Math.min(200,old+delta)
      changes.push(actorName(s,id)+' '+skillName(r,k)+' '+old+'%→'+a.temper[k]+'%')
    }
    for(const [k,d] of Object.entries(attrs)){
      const delta=Math.min(6,(2+Math.floor(Math.sqrt(d*.2)))*quality*cap)
      a.attrTemper[k]=Math.min(200,(a.attrTemper[k]??100)+delta)
    }
    a.practice={}
  }
  return changes.join('，')||'空睡，火候 +0'
}
export function restRecover(v:V2State,r:WorldRegistry,actors:string[],quality:number,cook?:string){
  const s=ledger(structuredClone(v))
  sleep(s,r,actors,quality,cook)
  return s
}

function quoteTraining(p:Plan,s:Ledger,r:WorldRegistry,op:WorldOp,c:DepthCtx,fee:number){
  if(op.pay!=='coins'){p.cost.li=fee;return}
  const town=r.cities.get(c.city??'')
  const coin=r.currencies.get(str(op.currency)||'coin.'+c.city)
  if(!coin||s.where?.wild||!coin.validIn.some(id=>[c.city,town?.nationId,town?.regionId].includes(id))){
    need(p,'G4','本地币须在发行地使用，可改付封盏 '+fee+' 厘',placeName(r,c.city),coin?.validIn.map(x=>placeName(r,x,'发行城')).join('、')??'发行城') // gate:G4
    return
  }
  const e=life.economy.exchange
  const value=coin.baseLiRate*(1+e.drift*(hash(c.seed+'|'+coin.id+dayOf(c.tick))-.5))
  const rate=Math.max(e.minBid,value*e.bid)
  p.cost.coins={[coin.id]:Math.ceil(fee/rate)}
  p.gain.push(coin.name+'每枚 '+rate.toFixed(3)+' 厘，折付 '+fee+' 厘')
}
function decide(v:V2State,r:WorldRegistry,op:WorldOp,c:DepthCtx){
  const s=ledger({...v}),p=plan(),id=str(op.actor??op.member)||'pc'
  if(!present(s,id)){
    need(p,'G5','同行名册中找不到此人，请选择 1 名在册成员',0,1) // gate:G5
    return {p,g:read(v,r),a:actorData(v,r)}
  }
  const {a,g}=edit(s,r,id,c), item=op.op==='use_item'?str(op.item):'',skill=str(op.skill)
  const learned=a.feats.length
  const attr=str(op.attr).replace(/^attr\./,'')
  const k=attr?(attrsAlias[attr]??attr):skill
  const pool=attr?a.attrTemper:a.temper
  const L=a.skills[skill]??0
  const startHeat=pool[k]??(a.affinity.includes(k)?150:100)
  function heat(delta:number){
    pool[k]=Math.min(200,startHeat+delta)
    p.gain.push(actorName(s,id)+' '+skillName(r,k)+' 火候 '+startHeat+'%→'+pool[k]+'%')
  }
  if(s.combat?.active)need(p,'G3','战斗中，请在战斗结束后找 1 处安静地点',1,0) // gate:G3
  if(op.op==='use_item')p.cost.items={[item]:1}
  if(op.op==='feat'){
    const f=catalog(r).find(x=>x.id===op.id)
    if(!f||a.feats.includes(f.id))need(p,'G5','未找到待领悟心得，请选择 1 条未学心得',0,1) // gate:G5
    else{
      a.queue=a.queue.filter(x=>x!==f.id)
      if(op.action!=='unqueue')a.queue.push(f.id)
      const gaps=a.pendingFeats.includes(f.id)?[]:missing(f,s,r,a)
      p.gain.push((op.action==='unqueue'?'移出队列 ':'加入队列 ')+f.name+' · '+f.effect)
      if(op.action!=='unqueue')p.next=gaps.length?gaps.join('，'):'已达标，下一次升级时领悟【'+f.name+'】'+(a.featPoints?'':'，还差 1 心得点')
    }
  }else if(item.startsWith('itm.remnant.')){
    const row=r.depth.remnantSkills.get(item.slice(12))
    const q=typeof op.q==='number'?op.q:s.pack?.items?.find(x=>x.id===item)?.q??1
    p.batches={[item]:q}
    if(!row)need(p,'G5','未找到该残念的物种记录，请选 1 枚首领残念',0,1) // gate:G5
    else{
      p.cost.sanity=Math.max(0,2-Math.floor((a.attrs.resolve??8)/15))
      for(const key of row.skills as string[]){
        const old=a.temper[key]??100,level=a.skills[key]??0
        if(id!=='pc'&&!level){
          levelUp(s,r,a,key,true)
          a.prog[key]=0
          p.gain.push(actorName(s,id)+' 学会 '+skillName(r,key)+' 1 级，火候 100%')
        }else{
          a.temper[key]=Math.min(200,old+5*q)
          if(level)progress(s,r,a,key,50*q)
          p.gain.push(skillName(r,key)+' 火候 '+old+'%→'+a.temper[key]+'%'+(level?'，熟练 +'+50*q+'，等级 '+level+'→'+a.skills[key]+'，进度 '+a.prog[key]+'/100':'，未习得，仅温养'))
        }
      }
    }
  }else if(item==='itm.bell_of_pact'){
    a.featPoints++
    p.gain.push(actorName(s,id)+' 心得点 +1')
  }else if((attr&&!Object.hasOwn(a.attrs,k))||(!attr&&(!skill||Object.hasOwn(Object.prototype,skill)))||(attr&&op.op!=='absorb')){
    need(p,'G5','请选择 1 项有效技能或吸魂属性',0,1) // gate:G5
  }else if(item==='itm.molt'){
    p.tier=2
    if(!L)need(p,'G5','未习得 '+skillName(r,skill)+'，请选择 1 项已习得技能',0,1) // gate:G5
    if(L<5){
      delete a.skills[skill]
      delete a.temper[skill]
      delete a.prog[skill]
      delete a.practice[skill]
      p.gain.push(skillName(r,skill)+' 等级 '+L+'，将删除技能，不获得心得点')
    }else{
      a.skills[skill]=Math.floor(L/2)
      a.temper[skill]=Math.max(startHeat,initial(a.skills[skill]))
      a.featPoints++
      p.gain.push(skillName(r,skill)+' 等级 '+L+'→'+a.skills[skill]+'，心得点 +1，火候 '+startHeat+'%→'+a.temper[skill]+'%')
    }
  }else if(op.op==='absorb'){
    if((s.monsters?.forced as unknown[])?.length)need(p,'G4','当前有强制遭遇，脱离后找 1 处安静地点吸魂',1,0) // gate:G4
    p.jug=100+50*g.absorbed++
    p.cost.ticks=2
    const hunger=id==='pc'&&(s.nightmark as {marks?:string[]})?.marks?.includes('nm.soul_hunger')
    heat(5*((r.races.get(a.race)?.mods.soulAbsorb??1)+(hunger ? .3 : 0)))
    p.next='本日下次需餐壶 '+(p.jug+50)+' 厘'
  }else if(item==='itm.temper_slip')heat(15)
  else{
    const group=related(r,skill).group
    const trainers=[...r.depth.trainers].filter(([,x])=>x.group===group).map(([k])=>k)
    const destinations=trainers.map(x=>facilityLabels[x]??'训练处').join('或')||'训练处'
    if(!trainers.some(x=>sites(s,r).includes(x)))need(p,'G2','训练'+skillName(r,skill)+'请前往'+destinations,here(s,r),destinations) // gate:G2
    p.cost.ticks=4
    const learn=op.mode==='learn'&&!L
    quoteTraining(p,s,r,op,c,learn?400:150+25*L)
    if(learn){
      levelUp(s,r,a,skill,true)
      a.prog[skill]??=0
      p.gain.push(skillName(r,skill)+' 等级 0→1，火候 100%')
    }else heat(15)
  }
  assess(s,r,a)
  for(const key of a.feats.slice(learned))p.gain.push('领悟 '+featName(r,key)+'，心得点 -1')
  return {p:resources(p,s,r),g,a}
}
export function trainPreview(v:V2State,r:WorldRegistry,op:WorldOp,c=context(v)){
  return decide(v,r,op,c).p
}
const resolve:DepthModule['resolve']=(v,r,op,ctx)=>{
  const c=context(v,ctx),{p,g,a}=decide(v,r,op,c)
  return commit(v,r,op,c,p,(s,meta)=>{
    const id=str(op.actor??op.member)||'pc'
    s.growth=g
    sync(s,id,a)
    if(id==='pc'&&op.op==='use_item'&&op.item==='itm.molt'&&!a.skills[str(op.skill)])delete s.pc.skills[str(op.skill)]
    if(p.cost.sanity){
      if(id==='pc'&&s.pc?.sanity)s.pc.sanity.cur=Math.max(0,s.pc.sanity.cur-p.cost.sanity)
      else meta.actorSanityDelta=-p.cost.sanity
    }
    meta.actor=id
    return p.gain.join('，')
  },'growth')
}
export function useRemnant(v:V2State,r:WorldRegistry,actor:string,item:string,c=context(v)){
  return resolve(v,r,{op:'use_item',actor,item},c)
}
export function useMolt(v:V2State,r:WorldRegistry,skill:string,c=context(v)){
  return resolve(v,r,{op:'use_item',skill,item:'itm.molt'},c)
}
export function growthMods(v:V2State,r:WorldRegistry,id='pc'){
  const a=actorData(v,r,id),{might=8,vigor=8,finesse=8,acuity=8,resolve=8,presence=8}=a.attrs
  const out:Numbers={burst:Math.floor(might/6),carry:2*might,hp:Math.floor((vigor-8)/3),bandage:Math.floor(vigor/10),
    hit:Math.floor(finesse/8),reloadMul:1-finesse/200,aimDmg:Math.floor(acuity/8),crit:acuity*.004,
    sanityBase:Math.floor((resolve-8)/2),castRelief:Math.floor(resolve/15),haggle:presence*.004,repGainMul:1+presence/100}
  for(const f of catalog(r))if(a.feats.includes(f.id))plus(out,f.mods)
  return out
}
const use=(item:string)=>item.startsWith('itm.remnant.')||['itm.molt','itm.temper_slip','itm.bell_of_pact'].includes(item)
export const growthModule:DepthModule<Growth>={
  key:'growth',ops:['train','absorb','feat','use_item'],accepts:o=>o.op!=='use_item'||use(str(o.item)),
  empty,read,resolve,preview:trainPreview,mods:growthMods,
  register:r=>registerPack(r,pack),
  observe(v,r,signals,c){
    const hooks:Hook[]=[]
    let s=ledger(v)
    for(const x of signals){
      if(x.k!=='xp'&&x.k!=='slept'&&x.k!=='ate'&&x.k!=='zone')continue
      if(s===v)s=ledger(structuredClone(v))
      if(x.k==='xp'&&x.skill&&!Object.hasOwn(Object.prototype,x.skill))
        hooks.push(hook(c,'growth',award(s,r,x.actor,x.skill,x.base,c,x.src)))
      if(x.k==='slept')hooks.push(hook(c,'rest_temper',sleep(s,r,x.actors,x.quality,x.cook)))
      if(x.k==='zone')edit(s,r,'pc',c)
      if(x.k==='ate'){
        const category=x.category??str(r.depth.recipes.get(x.item)?.category)
        const attr=({soup:'resolve',roast:'vigor',pastry:'presence'} as Record<string,string>)[category]
        if(attr){
          const {a}=edit(s,r,x.actor,c)
          attrXp(a,attr,2)
          assess(s,r,a)
          hooks.push(hook(c,'growth',actorName(s,x.actor)+' '+skillName(r,attr)+' 熟练 +2，进度 '+a.attrProg[attr]+'/100'))
        }
      }
    }
    return {state:s,hooks}
  },
  advance(v,r,tick,seed){
    const s=ledger({...v})
    const {a}=edit(s,r,'pc',context(v,{tick,seed}))
    assess(s,r,a)
    return s
  },
  project(v,r){
    const g=read(v,r),a=g.actors.pc!,s=ledger(v),city=s.where?.city??g.city
    const day=dayOf(s.tick??s.time?.tick??g.tick)
    const group=(i:number)=>almanac(g.seed||str(v.seed),city,day+i,r)
    const today=group(0),tomorrow=group(1)
    const temper=Object.fromEntries(Object.entries(a.temper).filter(([k])=>(a.skills[k]??0)>0))
    return {pc:{attrs:a.attrs,temper,featPoints:a.featPoints,feats:a.feats,pendingFeats:a.pendingFeats,
      prog:a.prog,attrProg:a.attrProg,attrTemper:a.attrTemper,featQueue:a.queue},
      time:{almanac:{today,tomorrow,label:'今日宜'+str(r.depth.almanacGroups.get(today)?.name),
        ...(count(v,'itm.almanac')?{week:Array.from({length:7},(_,i)=>group(i+1))}:{})}}}
  },
  menu(v,r){
    const a=actorData(v,r),c=context(v),skill=Object.keys(a.skills)[0]??'survey'
    const entries:{label:string,op:WorldOp,fields?:Record<string,string|string[]>}[]=[
      {label:'向训练师学艺',op:{op:'train',skill,mode:'learn'},fields:{skill:'技能',mode:['learn','temper'],pay:['zhan','coins']}},
      {label:'吸魂温养',op:{op:'absorb',skill},fields:{skill:'技能'}}]
    for(const f of catalog(r))if(!a.feats.includes(f.id)){
      const queued=a.queue.includes(f.id)
      entries.push({label:(queued?'取消领悟 ':'领悟 ')+f.name,op:{op:'feat',id:f.id,action:queued?'unqueue':'queue'}})
    }
    for(const i of ledger(v).pack?.items??[])if(use(i.id))entries.push({label:itemName(r,i.id)+(i.q?' · '+i.q+' 阶':''),
      op:{op:'use_item',item:i.id,skill,...(i.q?{q:i.q}:{})},fields:{skill:'技能',actor:'同行者编号或 pc'}})
    return entries.map(x=>({...x,detail:detail(trainPreview(v,r,x.op,c),r)}))
  }
}
