// 异常只修饰个体。物种、招式模板和原始名录始终可供其他遭遇复用。
import { mergeContentPack, type Monster, type WorldRegistry, type StatData, type V2State } from './contracts.ts'
import type { DepthCtx, DepthModule, DepthPreview } from './depth-types.ts'
import data from '../../content/depth/anomalies.json' with { type: 'json' }

// 与世界账本一致的按键抽签。地貌、敌群、产出各有独立键，增减一项不会挤走其他结果。
export function draw(...parts:(string|number)[]) {
  let h=2166136261
  for(const c of parts.join('|')) h=Math.imul(h^c.charCodeAt(0),16777619)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)/4294967296
}
export const token=(...parts:(string|number)[])=>(draw(...parts)*4294967296).toString(36)
export function pick<T>(items:readonly T[],...key:(string|number)[]) {
  return items[Math.floor(draw(...key)*items.length)]!
}
export type Ledger=V2State & Partial<Pick<StatData,'where'|'pc'|'pack'|'time'|'present'|'party'>>
export function moveItem(v:Ledger,id:string,delta:number) {
  if(!v.pack||!delta) return
  const items=v.pack.items
  if(delta>0) {
    const row=items.find(x=>x.id===id)
    if(row) row.n+=delta
    else items.push({id,n:delta})
    return
  }
  for(const row of items) if(row.id===id) {
    const n=Math.min(row.n,-delta)
    row.n-=n
    delta+=n
  }
  v.pack.items=items.filter(x=>x.n>0)
}
type Context=Parameters<DepthModule['resolve']>[3]
export function context(v:Ledger,ctx?:Context):DepthCtx {
  return {tick:ctx?.tick??Number(v.tick??v.time?.tick??0),rev:ctx?.rev??v.rev,
    seed:ctx?.seed??String(v.seed??'soul'),city:v.where?.settlement??v.where?.city??v.time?.clockCity??null,
    confirmed:!!ctx?.confirmed}
}
export function detail(p:DepthPreview) {
  return [...p.needs.map(n=>n.what), ...p.gain, p.next].filter(Boolean).join('。')
}

type Trait={id:string,prefix:string,tag:string,mods:Record<string,number>,effect:string}
export function anomalyChance(m:Monster,age:number,deepened=false) {
  return Math.min(1,m.anomalyChance+0.03*age+(deepened?0.25:0))
}
export function makeAnomalous(reg:WorldRegistry,monster:Monster|string,seed:string,count:number|readonly string[]) {
  const m=typeof monster==='string'?reg.monsters.get(monster):monster
  const traits=[...reg.depth.anomalies.values()] as Trait[]
  const selected=typeof count==='number'
    ? traits.sort((a,b)=>draw(seed,a.id)-draw(seed,b.id)).slice(0,count)
    : [...new Set(count)].flatMap(id=>traits.filter(t=>t.id===id))
  const mods:Record<string,number>={}
  for(const trait of selected) for(const [key,value] of Object.entries(trait.mods)) mods[key]=(mods[key]??0)+value
  const name=selected.map(t=>t.prefix).join('')+(m?.name??String(monster))
  const tags=selected.map(t=>t.tag)
  const moves=(m?.moves??[]).map(move=>({...move,noiseBonus:mods.noise??0,oilOnHit:mods.oilOnHit??0,
    corrode:mods.corrode??0,effects:[...(move.effect?[move.effect]:[]),...tags]}))
  return {name,mods,moves,tags,anomalies:selected.map(t=>t.id),effects:selected.map(t=>t.effect)}
}

// S1 按实例读以上修饰，回合副作用返回给总线，不在此维护第二份战斗状态。
export function anomalyEffects(reg:WorldRegistry,ids:string[],event:'round'|'hit'|'hurt'|'move'|'kill',
  info:{round?:number,first?:boolean,damage?:number,hpRatio?:number,pursued?:boolean}={}) {
  const {mods:m}=makeAnomalous(reg,'', '',ids)
  return {
    noise:event==='move'?m.noise??0:0, oil:event==='hit'?m.oilOnHit??0:0,
    corrode:event==='hit'?m.corrode??0:0, sanity:event==='round'?m.partySanity??0:0,
    reflect:event==='hurt'&&info.first?Math.floor((info.damage??0)*(m.firstReflect??0)):0,
    flee:event==='hurt'&&(info.hpRatio??1)>0&&(info.hpRatio??1)<(m.fleeBelow??0),
    summon:event==='round'&&m.summonPeriod&&info.round&&info.round%m.summonPeriod===0?{tier:1,initial:false}:null,
    bonus:event==='kill'&&info.pursued?m.pursuitLoot??0:0,score:m.score??0
  }
}
export const anomalyModule:DepthModule<Record<string,never>>={
  key:'anomaly',ops:[],empty:()=>({}),read:()=>({}),
  register:r=>mergeContentPack(r,{depth:data.depth}),
  preview:()=>({ok:true,needs:[],cost:{},gain:[],tier:1}),
  resolve:(state,r,op)=>({state,verdict:{op:op.op,ok:true,rev:state.rev},hooks:[]}),
  observe:state=>({state,hooks:[]}),advance:state=>state,project:()=>({}),menu:()=>[]
}
