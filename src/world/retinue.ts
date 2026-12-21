import { actorName, here, placeName, itemName } from './growth.ts'
import data from '../../content/depth/retinue.json' with {type:'json'}
import type { WorldRegistry, V2State, WorldOp, Hook } from './contracts.ts'
import type { DepthCtx, DepthSignal, TacticRule, TacticCond, TacticAct, GearInstance } from './depth-types.ts'
import { actor, bound, clock, dayAt, domain, facts, have, need, random, site, type Plan, type Facts } from './gathering.ts'

type Rule=TacticRule & {priority?:number}
type Post={kind:string;property:string}
type Member={
  id:string; name:string; role:string; level:number; tactics:Rule[]; loyalty:number
  skills:Record<string,number>;gear:Record<string,string>;post?:Post;contract?:{until:number;dailyFee:number}
  expired?:boolean;bonded?:boolean;temp?:{commission:string;hp:number};species?:string;art?:string;ability?:string;lastAct?:string
}
type Retinue={members:Record<string,Member>;released:string[];rescued:boolean;tick?:number}
type Situation={
  hp?:number;stamina?:number;allies?:{id:string;hp:number;name?:string}[];pcBand?:string
  foes?:{dist:number;tags?:string[]}[];foeDist?:number;foeCount?:number;ammo?:number;canReload?:boolean
  lampOil?:number;bandages?:number;vials?:number;hot?:number;lastAct?:string
}
const empty=():Retinue=>({members:{},released:[],rescued:false})
const names:Record<TacticAct['act'],string>={attack:'近战',shoot:'射击',reload:'装填',raise_lamp:'举灯',retreat:'后撤',hold:'待命',
  guard:'守护',protect:'掩护',bandage:'包扎',call_name:'喊名字',feed_hot:'喂热食',throw_vial:'投瓶'}
function condition(c:TacticCond,s:Situation) {
  const foes=s.foes ?? (s.foeDist!=null?[{dist:s.foeDist}]:[])
  if ('self' in c) return (s[c.self] ?? 100)<c.lt ? (c.self==='hp'?'自身生命低于'+c.lt+'%':'体力低于'+c.lt) : ''
  if ('ally' in c) {
    const target=s.allies?.find(x=>(c.ally==='any' || c.ally===x.id) && x.hp<c.hpLt)
    return target?(target.name??'同伴')+' 生命低于'+c.hpLt+'%':''
  }
  if ('pcBand' in c) return c.pcBand.includes(s.pcBand ?? '')?'旅人理智处于'+(({steady:'安定',shaken:'动摇',danger:'危险',breaking:'崩溃',nightmare:'梦魇'} as Record<string,string>)[s.pcBand!] ?? s.pcBand):''
  if ('foeDist' in c) return foes.some(x=>c.foeDist==='ge'?x.dist>=c.n:x.dist<=c.n)?'敌距'+(c.foeDist==='ge'?'≥':'≤')+c.n:''
  if ('ammo' in c) return s.ammo===0?'弹药为 0':''
  if ('lampOilLt' in c) return (s.lampOil ?? Infinity)<c.lampOilLt?'灯油不足'+c.lampOilLt+'段':''
  if ('foeTag' in c) return foes.some(x=>x.tags?.includes(c.foeTag))?'敌带'+c.foeTag:''
  if ('foeCount' in c) return (s.foeCount ?? foes.length)>=c.foeCount?'敌人至少'+c.foeCount+'名':''
  return 'always' in c && c.always?'常规战术':''
}
function blocked(a:TacticAct,s:Situation) {
  if (a.act==='shoot' && s.ammo===0) return '弹药为 0'
  if (a.act==='reload' && s.canReload===false) return '弹药为 0 且没有备用弹药'
  if (a.act==='bandage' && s.bandages===0) return '没有绷带'
  if (a.act==='throw_vial' && s.vials===0) return '没有可投掷的瓶子'
  if (a.act==='feed_hot' && s.hot===0) return '没有热食'
  if (a.act==='raise_lamp' && s.lampOil===0) return '灯油耗尽'
  if ('target' in a && s.allies && !['self','pc','any'].includes(a.target) && !s.allies.some(x=>x.id===a.target)) return '同伴不在场'
  if ((a.act==='attack' || a.act==='shoot') && s.foes?.length===0) return '射程内没有敌人'
  return ''
}
function preset(role:string,r?:WorldRegistry) {
  const rules=r?.depth.tacticPresets.get(role)?.rules ?? data.depth.tacticPresets.find(x=>x.id===role)?.rules ?? []
  return structuredClone(rules) as Rule[]
}
export function chooseAct(m:{role:string;tactics?:Rule[];lastAct?:string},s:Situation,seed:string):{act:TacticAct;because:string} {
  const rules=m.tactics ?? preset(m.role)
  const byOrder=new Map<number,Rule[]>()
  for (const [i,r] of rules.entries()) {
    const n=r.priority ?? i
    byOrder.set(n,[...byOrder.get(n) ?? [],r])
  }
  const skipped:string[]=[]
  for (const n of [...byOrder.keys()].sort((a,b)=>a-b)) {
    const choices=byOrder.get(n)!.flatMap(rule=>{
      const reasons=rule.when.map(c=>condition(c,s))
      if (reasons.some(x=>!x)) return []
      const act={...rule.do}
      if (act.act==='raise_lamp' && (s.lastAct ?? m.lastAct)==='raise_lamp' && m.role==='lampbearer') return []
      const fail=blocked(act,s)
      if (fail) {skipped.push(fail);return []}
      if ('target' in act && act.target==='any') {
        const c=rule.when.find(x=>'ally' in x)
        if (c && 'ally' in c) act.target=s.allies?.find(x=>x.hp<c.hpLt)?.id ?? 'pc'
      }
      return [{act,reasons,weight:Math.max(0,rule.weight ?? 1)}]
    })
    let roll=random(seed+'|'+n)()*choices.reduce((a,b)=>a+b.weight,0)
    const pick=choices.find(x=>(roll-=x.weight)<0) ?? choices[0]
    if (pick) return {act:pick.act,because:'因为'+[...skipped,...pick.reasons].join('、')+'，'+(skipped.length?'改为':'')+names[pick.act.act]}
  }
  return {act:{act:'guard',target:'pc'},because:'因为'+(skipped.join('、') || '无匹配战术')+'，改为守护'}
}
function make(id:string,name:string,role:string,r:WorldRegistry):Member {
  return {id,name,role,skills:{},gear:{},level:1,loyalty:0,tactics:preset(role,r)}
}
type Temp={id:string;member?:string;name?:string}
function escort(s:Retinue,r:WorldRegistry,c:Temp) {
  const id=c.member ?? 'escort.'+c.id
  s.members[id] ??= {...make(id,c.name ?? '受护旅客','scout',r),temp:{commission:c.id,hp:20}}
}
export function joinTemp(v:V2State,r:WorldRegistry,c:Temp) {
  const s=structuredClone(retinueModule.read(v))
  escort(s,r,c)
  return {...v,retinue:s}
}
function sync(s:Retinue,v:Facts,r:WorldRegistry) {
  for (const p of v.party ?? []) {
    if (s.released.includes(p.id) || s.members[p.id]) continue
    const score=(v.company as {bonds?:Record<string,{score:number}>})?.bonds?.[p.id]?.score ?? 0
    s.members[p.id]={...make(p.id,p.name,'vanguard',r),bonded:true,loyalty:bound(score,0,100)}
  }
}
export function partyCap(v:V2State,_r:WorldRegistry) {
  const a=actor(facts(v))
  return 2+Math.floor((a.attrs?.presence ?? 8)/4)+Number(!!a.feats?.includes('feat.leader'))
}
function roster(v:V2State,r:WorldRegistry) {
  const before=retinueModule.read(v)
  const s={...before,members:{...before.members}}
  sync(s,facts(v),r)
  return s
}
export function partyIds(v:V2State,r:WorldRegistry) {
  const s=roster(v,r)
  return Object.values(s.members).filter(m=>!m.temp && !m.post && !m.expired && !(m.contract && m.contract.until<=clock(v)))
    .slice(0,partyCap(v,r)).map(x=>x.id)
}
export function situationOf(v:V2State,id:string):Situation {
  const f=facts(v),combat=v.combat as {allyHp?:Record<string,number>;friends?:Record<string,number>;board?:{id:number;links:number[]}[];
    foes?:{cell:number;hp:number;kind:string;tags?:string[]}[]}|undefined
  const hp=f.pc?.hp, friends=combat?.allyHp ?? {}
  const allies=[{id:'pc',name:'旅人',hp:hp?100*hp.cur/hp.max:100},...Object.entries(friends).map(([id,n])=>({id,name:actorName(v,id),hp:n*5}))]
  const here=combat?.friends?.[id], distance=new Map<number,number>()
  if (here!=null) distance.set(here,0)
  const board=new Map(combat?.board?.map(x=>[x.id,x.links]))
  for (const [pos,n] of distance) for (const next of board.get(pos) ?? []) if (!distance.has(next)) distance.set(next,n+1)
  const foes=(combat?.foes ?? []).filter(x=>x.hp>0).map(x=>({dist:distance.get(x.cell) ?? Infinity,tags:[x.kind,...x.tags ?? []]}))
  const gear=(v.forge as {gear?:Record<string,GearInstance>})?.gear
  const gun=f.pack?.weapons?.find(x=>x.uid && gear?.[x.uid]?.holder===id)
  return {hp:(friends[id] ?? 20)*5,stamina:Number((v.combat?.allyStamina as Record<string,number>)?.[id] ?? 10),allies,foes,
    pcBand:f.pc?.sanity?.band ?? 'steady',ammo:gun?.loaded ?? 0,canReload:!!gun && Object.values(gun.ammo ?? {}).some(n=>n>0),
    lampOil:f.pack?.lamp?.oilTicks ?? 0,bandages:have(f,'itm.bandage'),vials:f.pack?.items?.filter(x=>x.id.startsWith('vial.')).length ?? 0,hot:have(f,'itm.hot_meal')}
}
function post(t:Plan,r:WorldRegistry,m:Member,p?:Post) {
  if (m.post?.kind==='breeder' || p?.kind==='breeder') {
    t.emit.push({k:'job',actor:m.id,meta:{breeder:{id:m.id,property:p?.property,species:m.species,remove:p?.kind!=='breeder'}}})
  }
  if (p) {
    m.post=p
    t.emit.push({k:'job',actor:m.id,meta:{post:p}})
    t.p.gain.push(m.name+' 驻守 '+placeName(r,p.property,'地产')+'，退出随行队伍')
  } else {
    delete m.post
    t.p.gain.push(m.name+' 离岗，可重新随行')
  }
}
function validRule(x:unknown):x is Rule {
  const r=x as Rule
  return !!r && Array.isArray(r.when) && r.when.every(c=>c && typeof c==='object' && (!('pcBand' in c) || Array.isArray(c.pcBand))) &&
    !!r.do && Object.hasOwn(names,r.do.act)
}

function prepare(t:Plan,s:Retinue,v:Facts,r:WorldRegistry,o:WorldOp,c:DepthCtx) {
  sync(s,v,r);s.tick ??= c.tick
  const id=String(o.member ?? ''),a=o.action
  if (!id || Object.hasOwn(Object.prototype,id)) return need(t,'G5','请指定 1 名同伴的编号') // gate:G5
  let m=s.members[id]
  if (a==='hire' || a==='renew') {
    const b=site(v,r),candidate=r.depth.hirelings?.get(id)
    if (a==='hire' && !m && !candidate) return need(t,'G5','请在酒馆或招工板选 1 名雇工') // gate:G5
    if (a==='renew' && !m?.contract) return need(t,'G5','未找到 1 份对应合约，请先在酒馆签约') // gate:G5
    if (a==='hire' && !(b?.facilities.some(x=>['tavern','jobboard'].includes(x)) || b?.name.includes('酒馆') || v.where?.tags?.includes('jobboard'))) {
      need(t,'G2','签约请到酒馆或招工板',here(v,r),'酒馆或招工板') // gate:G2
    }
    const days=Number(o.days ?? 3)
    const term=[...r.depth.contracts?.values() ?? []].find(x=>x.days===days)
    if (!term) return need(t,'G5','请在招工板选择 3、7 或 30 天合约') // gate:G5
    if (!m) {
      m=make(id,String(candidate?.name),String(candidate?.role),r)
      m.level=Number(candidate?.level ?? 1)
      m.skills={trade:m.level,farming:m.level}
      s.members[id]=m
      s.released=s.released.filter(x=>x!==id)
    }
    const dailyFee=Math.round(bound(800+(m.level-1)*100,800,1500)*Number(term.mul))
    m.contract={until:Math.max(c.tick,m.contract?.until ?? 0)+days*48,dailyFee}
    m.loyalty=bound(m.loyalty+5,0,100);delete m.expired
    t.p.cost.li=days*dailyFee
    t.p.gain.push(m.name+' 每日'+dailyFee+'厘，忠诚 +5 至'+m.loyalty+'，合约至第'+(dayAt(m.contract.until)+1)+'日')
    return
  }
  if (!m) return need(t,'G5','请从在册成员中选 1 位') // gate:G5
  if (a==='dismiss') {
    if (m.bonded) t.p.tier=2
    if (m.post) post(t,r,m)
    delete s.members[id];s.released.push(id)
    t.p.gain.push('解雇 '+m.name)
  } else if (a==='bond') {
    if (!m.contract || m.contract.until>c.tick) return need(t,'G8','合约到期后方可转为羁绊同伴，还余'+Math.ceil(((m.contract?.until ?? c.tick)-c.tick)/48)+'天') // gate:G8
    if (m.loyalty<60) return need(t,'G8','合约转羁绊需要忠诚 60，续约可加 5',m.loyalty,60) // gate:G8
    delete m.contract;delete m.expired;m.bonded=true
    t.p.gain.push(m.name+' 成为羁绊同伴')
  } else if (a==='post' || a==='unpost') {
    const kind=String(o.kind ?? o.post),property=String(o.property ?? '')
    if (a==='post' && (!property || !r.depth.posts?.has(kind))) return need(t,'G5','请指定 1 个岗位及所在地产') // gate:G5
    if (a==='post' && m.expired) return need(t,'G8','合约已到期，请续签 1 份或转为羁绊') // gate:G8
    if (a==='post' && kind==='breeder' && !v.housing?.homes?.[property]?.mods.includes('mod.pen')) return need(t,'G2','请在目标地产安装 1 级畜栏再委派种畜') // gate:G2
    if (a==='post' && kind==='breeder' && !r.depth.livestock.has(m.species ?? '')) return need(t,'G5','请选择 1 头可畜养的旧纪动物') // gate:G5
    post(t,r,m,a==='post'?{kind,property}:undefined)
  } else if (a==='role') {
    const role=String(o.role)
    if (!r.depth.tacticPresets.has(role)) return need(t,'G5','请选择 1 套名册中的战术预设') // gate:G5
    m.role=role;m.tactics=preset(role,r)
    t.p.gain.push('改用'+r.depth.tacticPresets.get(role)?.name)
  } else if (a==='tactic') {
    const list=o.rules ?? o.tactics
    if (Array.isArray(list) && list.every(validRule)) m.tactics=structuredClone(list)
    else if (validRule(o.rule)) m.tactics.splice(Number(o.index ?? m.tactics.length),o.replace?1:0,structuredClone(o.rule))
    else if (typeof o.remove==='number' && m.tactics[o.remove]) m.tactics.splice(o.remove,1)
    else return need(t,'G5','请提交 1 条有效战术或有序规则数组') // gate:G5
    t.p.gain.push('已编排 '+m.tactics.length+' 条战术')
  } else if (a==='gear') {
    const uid=String(o.uid),g=(v.forge as {gear?:Record<string,GearInstance>})?.gear?.[uid]
    if (!g) return need(t,'G5','请从随身装备选择 1 个实例') // gate:G5
    for (const p of Object.values(s.members)) for (const [k,u] of Object.entries(p.gear)) if (u===uid) delete p.gear[k]
    m.gear[g.slot]=uid;t.meta.gear={uid,holder:id}
    t.p.gain.push(m.name+' 装备 '+itemName(r,g.base))
  } else return need(t,'G5','请选择 1 项同伴操作') // gate:G5
}
export const retinueModule=domain('retinue',['retinue'],empty,data,prepare,(s,v,r)=>{
  const list:{label:string;op:WorldOp;fields?:Record<string,string|string[]|number[]>}[]=[]
  const add=(member:string,action:string,label:string,props={},fields?:Record<string,string|string[]|number[]>)=>
    list.push({label,op:{op:'retinue',action,member,...props},...(fields?{fields}:{})})
  for (const x of r.depth.hirelings?.values() ?? []) if (!s.members[String(x.id)]) add(String(x.id),'hire','雇用 '+x.name,{days:3},{days:[3,7,30]})
  for (const m of Object.values(roster(v,r).members)) {
    if (m.temp) continue
    if (m.contract) add(m.id,'renew','续约 '+m.name,{days:3},{days:[3,7,30]})
    if (m.expired) add(m.id,'bond','转为羁绊 '+m.name)
    if (m.post) add(m.id,'unpost','离岗 '+m.name)
    for (const property of Object.keys(v.housing?.homes ?? {})) add(m.id,'post','委派 '+m.name+' 至 '+placeName(r,property,'地产'),{property,kind:'guard'},{kind:[...r.depth.posts?.keys() ?? []]})
    add(m.id,'role','战术 '+m.name,{role:m.role},{role:[...r.depth.tacticPresets.keys()]})
    add(m.id,'dismiss','解雇 '+m.name)
  }
  return list
})
retinueModule.observe=(v,r,signals,c)=>{
  const s=structuredClone(roster(v,r)), state={...v,retinue:s}, hooks:Hook[]=[], emit:DepthSignal[]=[]
  s.tick ??=c.tick
  const note=(text:string,meta={})=>hooks.push({id:'h.retinue.'+c.rev+'.'+c.tick+'.'+hooks.length,kind:'retinue',text,meta,must:false})
  for (const x of signals) {
    if (x.k==='job' && x.meta) {
      const q=x.meta,m=s.members[x.actor]
      if (q.escortJoin) escort(s,r,q.escortJoin as Temp)
      if (q.escortLeave) for (const a of Object.values(s.members)) if (a.temp && (a.id===q.escortLeave || a.temp.commission===q.escortLeave)) delete s.members[a.id]
      if (m && q.unpost===m.post?.property && q.unpost) delete m.post
      if (m && q.post) {
        m.post=q.post as Post
        if (m.post.kind==='shopkeeper') for (const other of Object.values(s.members)) {
          if (other!==m && other.post?.kind==='shopkeeper' && other.post.property===m.post.property) delete other.post
        }
      }
      const live=q.revived as {as:string;id:string;name:string;species:string;ability:string;art:string}|undefined
      if (live?.as==='companion') {
        const role=live.ability==='sabre'?'vanguard':'scout'
        s.members[live.id]={...make(live.id,live.name,role,r),species:live.species,ability:live.ability,art:live.art,
          level:live.ability==='sabre'?3:1,skills:live.ability==='sabre'?{melee:12}:{}}
        note(live.name+' 已加入，编号 '+live.id)
      }
    }
    if (x.k==='slept' && x.actors.includes('pc')) s.rescued=false
    if (x.k!=='zone' && x.k!=='round') continue
    const team=partyIds(state,r).map(id=>s.members[id]!)
    if (x.k==='zone' && team.some(m=>m.ability==='track')) {
      const track=facts(v).delve?.active?.plan?.foes.filter(y=>y.initial).map(y=>y.room) ?? (v.combat?.foes as {cell:number}[] ?? []).map(y=>y.cell)
      note('猎犬追踪初始敌人 '+track.join('、'),{track})
    }
    if (x.k==='round') {
      // 护送客只在护送战斗中行动，始终不进入常驻随行名单。
      const escorts=Object.values(s.members).filter(m=>m.temp)
      for (const m of escorts) {
        const temp=m.temp!, hp=(v.combat?.allyHp as Record<string,number>)?.[m.id]
        if (hp!=null && temp.hp>0) {
          temp.hp=hp
          if (hp<=0) emit.push({k:'job',actor:m.id,meta:{commission:temp.commission,died:m.id}})
        }
      }
      for (const m of [...team,...escorts.filter(m=>m.temp!.hp>0)]) {
        const cond=situationOf(v,m.id),pick=chooseAct(m,cond,tacticSeed(v,m.id))
        m.lastAct=pick.act.act
        note(m.name+' '+pick.because+(m.role==='lampbearer' && (cond.lampOil ?? 0)<4?'，灯油不足 4 段，请补油':''),{member:m.id,tactic:pick.act})
      }
      const hp=facts(v).pc?.hp
      if (hp && hp.cur>0 && hp.cur<=hp.max*.25 && !s.rescued && team.some(m=>m.ability==='rescue'||m.ability==='sabre')) {
        s.rescued=true
        note('护主，生命 +'+(hp.max-hp.cur)+'，睡醒后恢复护主',{hpDelta:hp.max-hp.cur})
      }
    }
  }
  return {state,hooks,emit}
}
retinueModule.advance=(v,r,tick,_seed,events)=>{
  const s=structuredClone(roster(v,r)),f=facts(v)
  const last=s.tick ?? clock(v)
  s.tick=tick
  for (const m of Object.values(s.members)) if (m.contract && !m.expired && m.contract.until<=tick) {
    m.expired=true;delete m.post
    events.push({id:'h.contract.'+m.id+'.'+tick,kind:'retinue',must:false,text:m.name+' 合约到期，可续约'+(m.loyalty>=60?'或转为羁绊':'')})
  }
  const city=r.cities.get(f.where?.city ?? ''), dawn=city?.sky.dawn ?? '06:00'
  const hour=Number(dawn.split(':')[0])
  const offset=Math.round((city?.clockOffsetMin ?? 0)/30)-(Number.isFinite(hour)?hour*2+Math.ceil(Number(dawn.split(':')[1] ?? 0)/30):12)
  const count=dayAt(tick+offset)-dayAt(last+offset)
  if (count>0 && f.where?.civic && partyIds(v,r).some(id=>s.members[id]?.ability==='dawn')) {
    events.push({id:'h.bird.'+tick,kind:'retinue',must:false,text:'黎明啼鸣，全队理智 +'+3*count,meta:{sanityParty:3*count}})
  }
  return {...v,retinue:s}
}
retinueModule.mods=(v,r,id)=>{
  const s=retinueModule.read(v)
  if (id!=='pc' || !Object.values(s.members).some(m=>m.ability)) return {}
  const active=partyIds(v,r).map(id=>s.members[id]?.ability)
  const mods:Record<string,number>={}
  if (id==='pc') {
    if (active.includes('scout')) mods.trapSense=2
    if (active.includes('pack')) mods.carry=40
    if (active.includes('winter') && (facts(v).where?.tags?.includes('cold') || facts(v).where?.city==='velk')) mods.travelMul=.85
  }
  return mods
}
export function tacticSeed(v:V2State,id:string) { return [v.combat?.site,v.combat?.round,id].join('|') }
retinueModule.project=(v,r)=>{
  const s=roster(v,r), team=partyIds(v,r)
  const rows=Object.values(s.members).map(m=>({id:m.id,post:m.post ?? null,role:m.role,
    next:m.temp?'委托护送':m.expired?'合约到期，可续约':m.post?'驻守 '+placeName(r,m.post.property,'地产'):!team.includes(m.id)?'名册待命':
      chooseAct(m,situationOf(v,m.id),tacticSeed(v,m.id)).because}))
  return {depth:{members:rows,cap:partyCap(v,r),party:team}}
}
