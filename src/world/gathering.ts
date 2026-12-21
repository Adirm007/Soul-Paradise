import { itemName, here, placeName } from './growth.ts'
import data from '../../content/depth/gathering.json' with { type: 'json' }
import { mergeContentPack, type ContentExtensionPack, type WorldRegistry, type V2State, type StatData, type Hook, type WorldOp } from './contracts.ts'
import type { DepthCtx, DepthModule, DepthPreview, DepthSignal, FloorPlan, GateId } from './depth-types.ts'

// 家与名共用同一个预览账本。先在本片副本记明收支，所有条件通过才提交。
type Actor = { skills?: Record<string, number>; attrs?: Record<string, number>; feats?: string[] }
export type Home = { id: string; mods: string[]; storage: Record<string, number>; tenure?: string; security?: number }
export type Stock = { id: string; n: number; q?: number; temper?: number; darkAge?: number }
export type Facts = V2State & {
  pc?: StatData['pc']
  pack?: Omit<StatData['pack'], 'items'> & { items: Stock[] }
  where?: StatData['where']
  party?: StatData['party']
  housing?: { homes?: Record<string, Home> }
  growth?: { actors?: Record<string, Actor> }
  delve?: { active?: { plan?: FloorPlan; tide?: boolean; room?: string }; deepestClear?: number
    events?: Record<string, { start: number; end: number; effects: Record<string, number> }> }
}
export const facts = (v: V2State) => v as Facts
export const clock = (v: V2State) => Number(v.needs?.tick ?? v.sanity?.tick ?? v.transport?.tick ?? v.tick ?? 0)
export const dayAt = (tick: number) => Math.floor(tick / 48)
export const bound = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export function effect(v: Facts, city: string, tick: number, key: string) {
  const e = v.delve?.events?.[city]
  return e && tick >= e.start && tick < e.end ? e.effects[key] ?? 1 : 1
}
export function random(seed: string) {
  let x = 2166136261
  for (const c of seed) x = Math.imul(x ^ c.charCodeAt(0), 16777619)
  return () => {
    x = x + 0x6d2b79f5 | 0
    let z = Math.imul(x ^ x >>> 15, 1 | x)
    z ^= z + Math.imul(z ^ z >>> 7, 61 | z)
    return ((z ^ z >>> 14) >>> 0) / 4294967296
  }
}
export function actor(v: Facts, id = 'pc'): Actor {
  return v.growth?.actors?.[id] ?? (id === 'pc' ? v.pc : undefined) ?? {}
}
export function site(v: Facts, r: WorldRegistry) {
  return r.cities.get(v.where?.city ?? '')?.buildings.find(b => b.id === v.where?.building)
}
export const have = (v: Facts, id: string) => v.pack?.items?.reduce((sum, x) => sum + (x.id === id ? x.n : 0), 0) ?? 0
export function plan() {
  const p: DepthPreview = { ok: true, cost: {}, needs: [], gain: [], tier: 1 }
  return { p, meta: {} as Record<string, unknown>, emit: [] as DepthSignal[], give: [] as Stock[], li: 0, jug: 0,
    apply: undefined as undefined | ((state: V2State) => void) }
}
export type Plan = ReturnType<typeof plan>
export function need(t: Plan, gate: GateId, what: string, have: number | string = 0, want: number | string = 1) {
  const amount = typeof have === 'number' && typeof want === 'number' ? '，现有' + have + '，还差' + (want - have) : ''
  t.p.ok = false
  t.p.needs.push({ what: what + amount, have, want, gate })
}
export function quantity(t: Plan, value: unknown) {
  if (value === undefined) return 1
  const n = Number(value)
  const legal = Number.isSafeInteger(n) && n > 0 ? n : Number.isFinite(n) ? bound(Math.round(n), 1, Number.MAX_SAFE_INTEGER) : 1
  if (legal !== n) t.p.gain.push('数量已按 ' + legal + ' 计')
  return legal
}
export function describe(p: DepthPreview, r: WorldRegistry) {
  const c = p.cost
  return [...p.needs.map(n => n.what), c.li && c.li + '厘', c.stamina && '体力−' + c.stamina, c.ticks && c.ticks + '段',
    ...Object.entries({ ...c.items, ...c.coins }).map(([id,n]) => itemName(r,id) + ' ×' + n), ...p.gain, p.next].filter(Boolean).join(' · ')
}
type Recipe<S> = (t: Plan, s: S, v: Facts, r: WorldRegistry, o: WorldOp, c: DepthCtx) => void
type Entries = { label: string; op: WorldOp; fields?: Record<string,string|string[]|number[]> }[]
export function domain<S extends object>(key: string, ops: string[], empty: () => S, pack: unknown,
  prepare: Recipe<S>, choices: (s: S, v: Facts, r: WorldRegistry) => Entries): DepthModule<S> {
  const read = (v: V2State) => Object.assign(empty(), v[key])
  function quote(v: Facts, r: WorldRegistry, o: WorldOp, c: DepthCtx) {
    const t = plan(), s = structuredClone(read(v))
    prepare(t, s, v, r, o, c)
    const cost = t.p.cost
    for (const [id,n] of Object.entries(cost.items ?? {})) {
      if (have(v,id) < n) need(t,'G1','需' + (itemName(r,id)) + ' ×' + n,have(v,id),n) // gate:G1
    }
    if (cost.li && (v.pack?.zhan ?? 0) < cost.li) need(t,'G1','需封盏' + cost.li + '厘',v.pack?.zhan ?? 0,cost.li) // gate:G1
    if (t.jug < 0 && (v.pack?.jug?.stored ?? 0) < -t.jug) need(t,'G1','需餐壶魂' + -t.jug + '厘',v.pack?.jug?.stored ?? 0,-t.jug) // gate:G1
    if (cost.stamina && (v.pc?.stamina?.cur ?? 0) < cost.stamina) need(t,'G1','需体力' + cost.stamina,v.pc?.stamina?.cur ?? 0,cost.stamina) // gate:G1
    return { t, s }
  }
  return {
    key, ops, empty, read, register: r => mergeContentPack(r,pack as ContentExtensionPack),
    preview: (v,r,o,c) => quote(v,r,o,c).t.p,
    resolve(v,r,o,ctx) {
      const c = { rev: v.rev, tick: clock(v), seed: '', city: facts(v).where?.city ?? null, ...ctx }
      const { t,s } = quote(v,r,o,c), { p,meta } = t
      const why = describe(p,r) + (p.ok && t.meta.actual ? ' · 实得' + t.meta.actual : ''), verdict = { op:o.op, ok:p.ok, rev:c.rev, why, tier:p.tier }
      if (!p.ok) return { state:v, verdict, hooks:[] } // gate:G1–G9 具体原因均来自 preview.needs
      if (p.tier === 2 && !c.confirmed) { // gate:G6
        const id = 'cf.' + key + '.' + c.rev + '.' + Math.floor(random(JSON.stringify(o))()*1e9)
        return { state:v, verdict:{ ...verdict,ok:false,why:'请确认 1 项解约' }, pending:{id,op:o,say:why,expires:3,createdRev:c.rev},hooks:[] } // gate:G6
      }
      const state = { ...v, [key]:s }
      transact(state, t)
      t.apply?.(state)
      const tick = c.tick + (p.cost.ticks ?? 0)
      const hook: Hook = { id:'h.' + key + '.' + c.rev + '.' + tick + '.' + Math.floor(random(why + JSON.stringify(o))()*1e9),kind:o.op,must:true,text:why,
        meta:{ ...meta,cost:p.cost,tick,ticks:p.cost.ticks ?? 0,city:c.city,emit:t.emit,...(t.jug ? {jugDelta:t.jug} : {}),
          ...(p.cost.stamina ? {staminaDelta:-p.cost.stamina} : {}) } }
      return { state, verdict, hooks:[hook] }
    },
    menu(v,r) {
      const c = { rev:v.rev, tick:clock(v), seed:'', city:facts(v).where?.city ?? null }
      return choices(read(v),facts(v),r).map(e => ({ ...e,detail:describe(quote(v,r,e.op,c).t.p,r) }))
    },
    observe: state => ({state,hooks:[]}), advance: v => v, project: () => ({})
  }
}

/** 一次提交，输入输出共享背包数量与批次品质。 */
export function transact(state: V2State, t: Plan) {
  const c = t.p.cost
  if (!c.li && !c.items && !t.give.length && !t.li && !c.coins) return
  const old = facts(state).pack
  const items = (old?.items ?? []).map(x => ({...x}))
  function moveItem(x: Stock) {
    if (x.n < 0) {
      let left = -x.n
      for (const row of items) if (row.id === x.id && left) {
        const taken = Math.min(row.n,left)
        row.n -= taken; left -= taken
      }
      return
    }
    const row = items.find(i => i.id === x.id && i.n > 0 && i.q === x.q && i.darkAge === x.darkAge && i.temper === x.temper)
    if (!row) { items.push({...x}); return }
    row.n += x.n
  }
  for (const [id,n] of Object.entries(c.items ?? {})) moveItem({id,n:-n})
  for (const row of t.give) moveItem(row)
  const coins = {...old?.coins}
  for (const [id,n] of Object.entries(c.coins ?? {})) coins[id] = (coins[id] ?? 0) - n
  state.pack = { ...old,items:items.filter(i => i.n > 0),coins,zhan:(old?.zhan ?? 0) + t.li - (c.li ?? 0) }
}

type Species = typeof data.depth.reviveTable[number]
type Node = { id:string; kind:string; biome?:string; darkAge?:number; tide?:boolean; room?:string; uses?:number }
type Fossil = { id:string; grade:number; darkAge:number }
type Gathering = { nodes:Node[]; used:Record<string,number>; fossils:Fossil[]; album:Record<string,number>; serial:number }
const empty = (): Gathering => ({ nodes:[],used:{},fossils:[],album:{},serial:0 })
export function fossilGrade(darkAge:number, seed:string | number) {
  const u = typeof seed === 'number' ? seed : random(seed)()
  return bound(Math.floor(darkAge * 10) + Math.floor(bound(u,0,.999999) * 10),1,99)
}
export function gatherYield(o:{base:number;skill:number;tool?:boolean;tide?:boolean;forager?:boolean;darkAge?:number;seed?:string}) {
  const n = Math.max(1, Math.round(o.base * (1 + .05 * o.skill) * (o.tool ? 1 : .5) * (o.tide ? 1.5 : 1) * (o.forager ? 1.25 : 1)))
  const age = o.darkAge ?? 0
  const q = bound(Math.floor(o.skill / 4 + age / 3) + Math.floor(random(o.seed ?? '')() * 3) - 1,0,5)
  return { n,q,uses:1 + Math.floor(o.skill / 10),fossilChance:.02 + .004 * age }
}
function speciesAt(reg: WorldRegistry, g:number) {
  return [...reg.depth.reviveTable.values()].find(x => Number(x.min) <= g && Number(x.max) >= g) as Species | undefined
}
export function revive(reg:WorldRegistry, fossil:number | { grade:number }, choice:'companion'|'livestock') {
  const grade = typeof fossil === 'number' ? fossil : fossil.grade
  const species = speciesAt(reg,grade)
  if (!species || !(choice === 'companion' ? species.ability : species.product)) return undefined // gate:G5
  const {id,art,name,tier,ability} = species
  return { live:{species:id,art,name,tier,ability,as:choice},specimen:'itm.specimen.' + id,rubbing:'itm.rubbing.' + id,li:grade * 20,ticks:8 }
}
function nodes(s: Gathering, v: Facts):Node[] {
  const a = v.delve?.active, floor = a?.plan
  if (!floor) return s.nodes
  return floor.nodes.filter(x => !a?.room || a.room === x.room).map(x => ({
    ...x,darkAge:floor.darkAge,biome:floor.biome,tide:!!a?.tide
  }))
}
function gather(t: Plan,s: Gathering,v: Facts,r: WorldRegistry,o: WorldOp,c: DepthCtx) {
  const node = nodes(s,v).find(x => x.id === o.node)
  const def = node && r.depth.gatherYields.get(node.kind) as typeof data.depth.gatherYields[number] | undefined
  if (!node || !def) return need(t,'G5','原地未见该节点，请在野地或秘境另选 1 处') // gate:G5
  const skills = actor(v).skills ?? {}
  const skill = def.skills.reduce((a,b) => (skills[b] ?? 0) > (skills[a] ?? 0) ? b : a)
  const tool = have(v,def.tool) > 0, age = node.darkAge ?? 1
  const used = s.used[node.id] ?? 0
  const seed = [c.seed,node.id,used,c.tick].join('|'), draw = random(seed + '|pick')
  const y = gatherYield({base:def.base,skill:skills[skill] ?? 0,tool,tide:!!node.tide,forager:actor(v).feats?.includes('feat.forager') ?? false,darkAge:age,seed})
  if (used >= y.uses) return need(t,'G5','采过' + used + '次，节点已枯竭，请寻找 1 处新节点') // gate:G5
  const pool = (def.biomes as Record<string,string[]>)[node.biome?.replace(/^bio\./,'') ?? ''] ?? def.items
  const id = pool[Math.floor(draw() * pool.length)]!
  const mid = Math.floor((skills[skill] ?? 0)/4 + age/3)
  t.p.gain.push('品质 ' + bound(mid-1,0,5) + '–' + bound(mid+1,0,5) + '（−1、0、+1 各占三分之一）')
  const weight = y.n * (id === 'itm.salvage' ? 2 + Math.floor(draw() * 5) : 1)
  s.used[node.id] = used + 1
  t.give.push({id,n:y.n,q:y.q})
  t.p.cost.ticks = def.ticks
  const odds = [...new Set(pool)].map(x => (itemName(r,x)) + ' ' + Math.round(pool.filter(a => a === x).length * 100 / pool.length) + '%')
  t.p.gain.push((tool ? '有工具' : '徒手 ×0.5') + (node.tide ? '，夜潮 ×1.5' : '') + '，共' + y.n + '份',odds.join('、'))
  if (node.kind === 'salvage' || node.kind === 'fish') t.p.gain.push('打捞物单重 2–6')
  const result = (itemName(r,id)) + ' ×' + y.n + '，品质' + y.q + '，重' + weight
  t.meta.actual = result
  const price = r.items.get(id)?.price ?? [0,0]
  const meta = { node:node.id,kind:node.kind,item:id,biome:node.biome,weight,n:y.n,q:y.q,value:Math.round((price[0]+price[1])/2)*y.n }
  t.emit.push({k:'gather',actor:'pc',skill,amount:y.n,meta})
  if (node.kind === 'dig') {
    t.p.gain.push('另有' + +(y.fossilChance * 100).toFixed(1) + '%获得化石')
    if (draw() < y.fossilChance) {
      const f = {id:'fossil.' + ++s.serial,grade:fossilGrade(age,draw()),darkAge:age}
      s.fossils.push(f)
      t.give.push({id:'itm.fossil',n:1})
      t.meta.actual += '，旧纪化石（' + f.grade + '级）'
    }
  }
  t.p.next = '此处还可采' + (y.uses - used - 1) + '次'
}
function restore(t:Plan,s:Gathering,v:Facts,r:WorldRegistry,o:WorldOp,c:DepthCtx) {
  const f = s.fossils.find(x => x.id === o.fossil || x.grade === o.fossil) ?? (o.fossil === 'itm.fossil' ? s.fossils[0] : undefined)
  if (!f) return need(t,'G5','请指定背包中 1 枚未用化石的编号') // gate:G5
  const b = site(v,r), research = r.depth.reviveSites?.get(v.where?.building ?? '')?.research
  const tagged = b?.facilities.some(x => ['research','anatomy'].includes(x)) || (b as {research?:string[]})?.research?.includes('anatomy')
  if (research !== 'anatomy' && !(tagged && b?.facilities.some(x => ['hospital','sanatorium'].includes(x)))) {
    need(t,'G2','请前往布莱克韦尔黑水解剖学院或有解剖研究的医馆或静养院',here(v,r),placeName(r,'blackwell.b.anatomy_college','黑水解剖学院')) // gate:G2
  }
  const out = (o.as === 'companion' || o.as === 'livestock') && revive(r,f,o.as)
  if (!out) return need(t,'G5','该档没有此去向，请选 1 项 ' + (speciesAt(r,f.grade)?.ability ? '同行' : '入栏')) // gate:G5
  const live = {...out.live,id:'live.' + ++s.serial,...(o.property ? {property:String(o.property)} : {})}
  s.fossils.splice(s.fossils.indexOf(f),1)
  s.album[live.species] = (s.album[live.species] ?? 0) + 1
  t.p.cost = {li:Math.round(out.li * effect(v,c.city ?? '',c.tick,'reviveCost')),ticks:out.ticks,items:{'itm.fossil':1}}
  t.p.gain.push(live.name + (o.as === 'companion' ? '加入同行名册' : '登记入畜栏名册'),'标本 +1，拓片 +1，图录累计' + s.album[live.species])
  t.give.push({id:out.specimen,n:1,darkAge:f.darkAge},{id:out.rubbing,n:1})
  t.emit.push({k:'job',actor:'pc',skill:'anatomy',meta:{revived:live}})
}
export const gatheringModule = domain('gathering',['gather','revive'],empty,data,
  (t,s,v,r,o,c) => (o.op === 'gather' ? gather : restore)(t,s,v,r,o,c),
  (s,v,r) => [
    ...nodes(s,v).map(n => ({label:String(r.depth.gatherYields.get(n.kind)?.name ?? '采集'),op:{op:'gather',node:n.id}})),
    ...s.fossils.flatMap(f => (['companion','livestock'] as const).flatMap(as => {
      const a = revive(r,f,as)
      return a ? [{label:'复育' + a.live.name + (as === 'companion' ? '同行' : '入栏'),op:{op:'revive',fossil:f.id,as}}] : []
    }))
  ])
gatheringModule.register = r => {
  mergeContentPack(r,data as unknown as ContentExtensionPack)
  for (const m of r.monsters.values()) {
    const id = 'itm.specimen_raw.' + m.id
    if (!r.items.has(id)) r.items.set(id,{id,name:m.name + '原样',category:'antique',price:[200*m.tier,350*m.tier],
      stackable:true,tags:['specimen',m.id],description:'解剖学院留样。',effects:[]})
  }
  return r
}
gatheringModule.project = v => {
  const s = gatheringModule.read(v)
  return {depth:{nodes:nodes(s,facts(v)).map(n => n.id),fossils:s.fossils.map(x => [x.id,x.grade]),species:Object.keys(s.album).length}}
}
