import { here } from './growth.ts'
import {mergeContentPack,type ItemDef,type V2State,type WorldRegistry,type WorldOp,type Hook} from './contracts.ts'
import type {DepthModule,DepthSignal,DepthPreview,DepthCtx,LootSpec,GearInstance} from './depth-types.ts'
import {context,detail,draw,token,type Ledger} from './anomaly.ts'
import data from '../../content/depth/arena.json' with {type:'json'}

export type Line='solo'|'ward'
interface Milestone {id:string,line:Line,wins:number,name:string,loot:LootSpec[],repeatAfter?:number}
interface Combatant {hp:number,damage:number,guard:number}
interface Bout {id:string,foe:string,line:Line,member:string,monster:string,tier:number,us:number,strength:number}
export interface ArenaState {
  solo:number,ward:number,serial:number,active?:Bout,claimed:string[],pending:Milestone[],seed:string
}
type Member={id:string,name?:string,hp?:number|{cur:number,max:number},damage?:number,guard?:number,weapon?:string,armor?:string,gear?:Record<string,string>}
const empty=():ArenaState=>({solo:0,ward:0,serial:0,claimed:[],pending:[],seed:'soul'})
const read=(v:V2State):ArenaState=>Object.assign(empty(),v.arena as Partial<ArenaState>)
const label=(line:Line)=>line==='solo'?'个人':'驯伴'
const fixed=(n:number)=>Number(n.toFixed(3))
const strength=(x:Combatant|number)=>typeof x==='number'?x:x.hp+3*x.damage+2*x.guard
export function winCredit(op:Combatant|number,us:Combatant|number) {
  return Math.max(.25,Math.min(1,strength(op)/Math.max(1,strength(us))))
}
function members(v:Ledger):Record<string,Member> {
  return {...Object.fromEntries((v.party??[]).map(p=>[p.id,p])),...(v.retinue as {members?:Record<string,Member>}|undefined)?.members}
}
function fighter(v:Ledger,r:WorldRegistry,id:string) {
  const m=id==='pc'?undefined:members(v)[id]
  const hp=m?m.hp??(v.combat?.allyHp as Record<string,number>|undefined)?.[id]??20:v.pc?.hp
  const gear=(v.forge as {gear?:Record<string,GearInstance>}|undefined)?.gear??{}
  const worn=(slot:'weapon'|'armor')=>gear[m?.gear?.[slot]??'']??Object.values(gear).find(g=>g.slot===slot&&g.holder===id)
  const w=worn('weapon'),a=worn('armor')
  const weapon=w?.base??(id==='pc'?String(v.arms?.weapon&&v.arms.weapon!=='none'?v.arms.weapon:v.pack?.weapons?.[0]?.id):m?.weapon)
  const armor=a?.base??(id==='pc'?String(v.arms?.armor):m?.armor)
  const bonus=(g:GearInstance|undefined,key:string)=>g?
    Number(r.depth.materials.get(g.material)?.[key]??0)+Number(r.depth.qualities.get(g.quality)?.bonus??0)+
    (g.seal==='blessed'?1:0)+(key==='guard'?Math.floor(g.temper/2):g.temper):0
  const interval=r.weapons.get(weapon??'')?.damage
  return strength({hp:typeof hp==='number'?hp:hp?.max??hp?.cur??10,damage:m?.damage??((interval?(interval[0]+interval[1])/2:2)+bonus(w,'dmg')),
    guard:m?.guard??((r.armor.get(armor??'')?.guard??0)+bonus(a,'guard'))})
}
// 战前及本场均用同一份强度快照，受伤和弃权不会改变配对或既有积分。
export function opponentFor(v:Ledger,r:WorldRegistry,line:Line,member='pc',seed=read(v).seed):Bout|undefined {
  const serial=read(v).serial,actor=line==='ward'?member:'pc',us=fighter(v,r,actor)
  const fame=Number((v.standing as {fame?:number}|undefined)?.fame??v.pc?.fame??0)
  const id='bout.'+token(seed,line,serial,actor)
  const expected=us*(.7+.6*draw(id,'rating'))+fame/100
  const available=[...r.monsters.values()].filter(m=>!m.retired&&!m.personalOnly).map(m=>{
    const damage=m.moves.reduce((n,x)=>n+x.power,0)/Math.max(1,m.moves.length)
    const rating=strength({hp:m.hp,damage,guard:0})
    return {m,rating,delta:Math.abs(rating-expected)+draw(id,m.id)*us*.2}
  })
  const best=available.sort((a,b)=>a.delta-b.delta)[0]
  if(!best) return
  return {id,foe:'foe.'+id,line,member:actor,us,monster:best.m.id,tier:best.m.tier,strength:best.rating}
}
function table(line:Line,r?:WorldRegistry) {
  const rows=r?.depth.arenaMilestones.size?[...r.depth.arenaMilestones.values()]:data.depth.arenaMilestones
  return (rows as Milestone[]).filter(x=>x.line===line).sort((a,b)=>a.wins-b.wins)
}
export function milestones(line:Line,before:number,after:number,r?:WorldRegistry):Milestone[] {
  const rows=table(line,r),rewards=rows.filter(m=>m.wins>before&&m.wins<=after)
  for(const item of rows) if(item.repeatAfter) {
    const step=item.repeatAfter
    for(let n=Math.max(2,Math.floor(before/step)+1)*step;n<=after;n+=step)
      rewards.push({...item,id:line+'.'+n,wins:n})
  }
  return structuredClone(rewards.sort((a,b)=>a.wins-b.wins))
}
function next(line:Line,s:ArenaState,r:WorldRegistry) {
  const start=s[line]
  const row=milestones(line,start,start+100,r)[0]
  return row?label(line)+' '+row.wins+' 胜得'+row.name+'，还差 '+fixed(row.wins-start)+' 胜':''
}
function atArena(v:Ledger,r:WorldRegistry,city:string|null) {
  return !!(v.where?.tags?.includes('arena')||r.cities.get(city??'')?.buildings
    .some(b=>b.id===v.where?.building&&!b.retired&&b.facilities.includes('arena')))
}
function preview(v:Ledger,r:WorldRegistry,op:WorldOp,ctx:DepthCtx) {
  const s=read(v),p:DepthPreview={ok:true,needs:[],gain:[],cost:{},tier:1}
  const need=(gate:'G2'|'G3'|'G5',what:string,have:string|number,want:string|number)=>{
    p.ok=false
    p.needs.push({what,gate,have,want})
    return p
  }
  if(op.action==='forfeit') {
    if(!s.active) return need('G5','没有进行中的对局，请先在斗坑报名 1 场',0,1) // gate:G5
    p.gain.push('本场不计胜，保留 '+fixed(s[s.active.line])+' 胜，名望不变')
    p.next=next(s.active.line,s,r)
    return p
  }
  if(op.action!=='enter'||(op.line!=='ward'&&op.line!=='solo')) return need('G5','请在斗坑选 1 条赛线，个人或驯伴',0,1) // gate:G5
  if(!atArena(v,r,ctx.city)) return need('G2','请前往斗坑报名，如卡尔莫烬炉斗坑',here(v,r),'斗坑') // gate:G2
  if(s.active||v.combat?.active) return need('G3','还有 1 场战斗，请先结束本场或弃权',1,0) // gate:G3
  const actor=String(op.member??'')
  if(op.line==='ward'&&!Object.hasOwn(members(v),actor)) return need('G5','驯伴线还需指定 1 名在册同伴',0,1) // gate:G5
  const b=opponentFor(v,r,op.line,actor,ctx.seed)
  if(!b) return need('G5','斗坑缺少 1 名对手，请检查本城对手名录',0,1) // gate:G5
  p.gain.push(label(b.line)+'单挑，敌方 '+b.tier+' 阶，估计强度 '+fixed(b.strength)+'，我方 '+fixed(b.us),
    '胜利计 '+fixed(winCredit(b.strength,b.us))+' 胜'+(b.line==='ward'?'，名望 +2':'')+'。败北或弃权保留 '+fixed(s[b.line])+' 胜')
  p.next=next(b.line,s,r)
  return p
}

type Outcome='win'|'loss'|'forfeit'
export function finishBout(before:ArenaState,r:WorldRegistry,outcome:Outcome) {
  const s=structuredClone(before),b=s.active,emit:DepthSignal[]=[]
  if(!b) return {arena:s,emit,text:''}
  const wins=s[b.line]
  const credit=outcome==='win'?winCredit(b.strength,b.us):0
  s[b.line]+=credit
  if(credit&&b.line==='ward') emit.push({k:'job',actor:'pc',meta:{arena:b.id,fame:2}})
  for(const prize of milestones(b.line,wins,s[b.line],r)) {
    if(s.claimed.includes(prize.id)) continue
    s.claimed.push(prize.id)
    s.pending.push(prize)
  }
  delete s.active
  const text=label(b.line)+(credit?'胜出':outcome==='loss'?'败北':'弃权')+'，'+fixed(wins)+' → '+fixed(s[b.line])+
    ' 胜，名望 '+(credit&&b.line==='ward'?'+2':'不变')+'。'+next(b.line,s,r)
  return {arena:s,emit,text}
}
function redeem(s:ArenaState,r:WorldRegistry,city:string|null,hooks:Hook[]) {
  if(!city||!s.pending.length) return []
  const loot:LootSpec[]=[]
  for(const row of s.pending.splice(0)) {
    loot.push(...row.loot)
    const map=row.loot.some(x=>x.kind==='item'&&x.id==='itm.delve_map')
      ? [...r.depth.landmarks.values()].find(x=>Number(x.darkAge)>=8):undefined
    hooks.push({id:'h.arena.'+row.id,kind:'arena',must:true,
      text:label(row.line)+'累计 '+row.wins+' 胜，收到'+row.name+(map?'。图中标注 '+map.region+' 的'+map.name:''),
      meta:{city,milestone:row.id,...(map?{landmark:map.id}:{})}})
  }
  return loot
}
const resolve:DepthModule['resolve']=(v,r,op,c)=>{
  const ctx=context(v,c),p=preview(v,r,op,ctx),s=structuredClone(read(v))
  const verdict={op:op.op,ok:p.ok,why:detail(p),rev:ctx.rev,tier:p.tier}
  if(!p.ok) return {state:v,verdict,hooks:[]}
  if(op.action==='forfeit') {
    const end=finishBout(s,r,'forfeit')
    return {state:{...v,arena:end.arena},verdict,hooks:[{id:'h.'+s.active!.id+'.end',kind:'arena',text:end.text,must:true,meta:{arenaEnd:s.active!.id}}]}
  }
  const b=opponentFor(v,r,op.line as Line,String(op.member??'pc'),ctx.seed)!
  s.seed=ctx.seed
  s.active=b
  s.serial++
  return {state:{...v,arena:s},verdict,hooks:[{id:'h.'+b.id,kind:'arena',must:true,
    text:'入场，对手是'+r.monsters.get(b.monster)!.name+'。'+detail(p),meta:{arenaStart:b}}]}
}
const observe:DepthModule['observe']=(v,r,facts,ctx)=>{
  const s=structuredClone(read(v)),b=s.active,hooks:Hook[]=[]
  const emit:DepthSignal[]=[]
  let arena=s
  if(b) {
    let result:Outcome|undefined
    for(const f of facts) {
      if(f.k==='kill'&&f.foe===b.foe&&f.actor===b.member) result='win'
      if(f.k==='job'&&f.meta?.arena===b.id&&(f.meta.result==='win'||f.meta.result==='loss')) result=f.meta.result
    }
    const hp=b.line==='solo'?(v as Ledger).pc?.hp:(v.combat?.allyHp as Record<string,number>|undefined)?.[b.member]??members(v)[b.member]?.hp
    if((typeof hp==='number'?hp:hp?.cur)===0) result='loss'
    if(result) {
      const end=finishBout(s,r,result)
      arena=end.arena
      emit.push(...end.emit)
      hooks.push({id:'h.'+b.id+'.end',kind:'arena',text:end.text,must:true,meta:{arenaEnd:b.id}})
    }
  }
  const loot=redeem(arena,r,(v as Ledger).where?.city??(v as Ledger).where?.settlement??(v.where?null:ctx.city),hooks)
  return {state:{...v,arena},hooks,loot,emit}
}
export const arenaModule:DepthModule<ArenaState>={
  key:'arena',ops:['arena'],empty,read,preview,resolve,observe,
  register:r=>mergeContentPack(r,{depth:data.depth,
    items:data.items.map((x):ItemDef=>({...x,price:[x.price[0]!,x.price[1]!]}))}),
  advance(v,r,tick,seed,events) {
    const s=structuredClone(read(v))
    s.seed=seed
    const where=(v as Ledger).where
    const loot=redeem(s,r,where?.settlement??where?.city??null,events)
    if(loot.length) events.at(-1)!.meta={...events.at(-1)!.meta,loot,tick}
    return {...v,arena:s}
  },
  project(v,r) {
    const s=read(v)
    return {depth:{solo:fixed(s.solo),ward:fixed(s.ward),next:next('solo',s,r)+'。'+next('ward',s,r),active:s.active?.line??null}}
  },
  menu(v,r) {
    const s=read(v),ctx={...context(v),seed:s.seed}
    function row(label:string,op:WorldOp) {return {label,op,detail:detail(preview(v,r,op,ctx))}}
    if(s.active) return [row('本场弃权',{op:'arena',action:'forfeit',line:s.active.line})]
    if(!atArena(v,r,ctx.city)) return []
    return [row('斗坑个人赛',{op:'arena',action:'enter',line:'solo'}),
      ...Object.entries(members(v)).map(([id,m])=>row('斗坑驯伴赛 · '+(m.name??id),{op:'arena',action:'enter',line:'ward',member:id}))]
  }
}
