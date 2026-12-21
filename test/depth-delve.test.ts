import test from 'node:test'
import assert from 'node:assert/strict'
import {createEmptyRegistry,mergeContentPack,type Monster,type RegionDef,type V2State,type Hook} from '../src/world/contracts.ts'
import {anomalyModule,anomalyChance,makeAnomalous,anomalyEffects} from '../src/world/anomaly.ts'
import {delveModule as mod,spawnDelves,darkAgeOf,floorPlan,tideOf,bossLoot,type Delve} from '../src/world/delve.ts'
import type {DepthSignal,FloorPlan,LootSpec} from '../src/world/depth-types.ts'
import world from '../content/world.json' with {type:'json'}

const r=mod.register(anomalyModule.register(mergeContentPack(createEmptyRegistry(),{
  monsters:world.monsters as unknown as Monster[],regions:world.regions as unknown as RegionDef[]
})))
const ctx={rev:1,tick:0,seed:'lantern',city:'kalmor'}
const base:V2State={version:2,rev:0,where:{city:'kalmor'},pc:{skills:{},sanity:{cur:90},fame:0},
  pack:{items:[{id:'itm.dark_compass',n:1}],jug:{stored:100}}}
const site=spawnDelves(base,r,'region.kalmor',0,ctx.seed).find(d=>!d.landmark)!
const mine:Delve={...site,biome:'bio.mine',darkAge:5}
const state=(d=mine):V2State=>({...base,delve:{...mod.empty(),sites:{[d.id]:d}}})
function step(v:V2State,action:string,floor?:number) {
  const result=mod.resolve(v,r,{op:'delve',id:mine.id,action,floor},ctx)
  assert.equal(result.verdict.ok,true,result.verdict.why)
  return result.state
}
function active(v:V2State) {return mod.read(v).active!}
const score=(p:FloorPlan)=>(p.chests[0]!.loot[0] as Extract<LootSpec,{kind:'gear'}>).score
const remnants=(d:Delve,tide:boolean)=>(bossLoot(d,'mon.bearer',tide,'loot')[0] as Extract<LootSpec,{kind:'item'}>).n

test('D1 暗龄、层数分离，名望零可进暗龄十，定期补齐和异变可复现',()=>{
  assert.equal(site.floors,3)
  assert.equal(floorPlan(r,{...mine,darkAge:9},3,1).darkAge,10)
  assert.equal(active(step(state({...mine,darkAge:10}),'enter')).plan.darkAge,10)
  assert.ok(darkAgeOf(5,150,9,'peak')>=9)
  const events:Hook[]=[]
  const v=mod.advance(base,r,0,'seed',events)
  const old=Object.values(mod.read(v).sites)
  assert.equal(old.filter(d=>d.landmark).length,8)
  assert.equal(old.filter(d=>!d.landmark).length,24)
  assert.ok(events.every(e=>e.meta?.city&&e.kind==='rumor'))
  const late=mod.advance(v,r,30*48,'seed',events)
  assert.ok(old.every(d=>!!mod.read(late).sites[d.id]===d.landmark))
  assert.equal(r.depth.cityEvents.size,6)
  assert.ok(events.some(e=>e.text.includes('夜潮')))
  for(const t of Array.from({length:60},(_,i)=>tideOf('a','region.alden',i))) {
    assert.ok(t.day>=16&&t.day<=26&&[4,5].includes(t.days)&&t.day+t.days<=31)
  }
})

test('D2 同龄生态的敌群、原料与危险不同，图连通且异常不污染物种',()=>{
  assert.equal(r.depth.biomes.size,8)
  assert.equal(r.depth.traps.size,4)
  assert.equal(r.depth.anomalies.size,12)
  const a=floorPlan(r,mine,1,1),b=floorPlan(r,{...mine,biome:'bio.roots'},1,1)
  assert.notDeepEqual(new Set(a.foes.map(x=>x.monster)),new Set(b.foes.map(x=>x.monster)))
  assert.notDeepEqual(new Set(a.nodes.map(x=>x.kind)),new Set(b.nodes.map(x=>x.kind)))
  assert.notDeepEqual(a.rooms[0]?.tags,b.rooms[0]?.tags)
  for(const biome of r.depth.biomes.keys()) {
    const plan=floorPlan(r,{...mine,biome},1,2)
    const seen=new Set([plan.stairs.up])
    for(const id of seen) for(const neighbor of plan.rooms.find(x=>x.id===id)!.links) seen.add(neighbor)
    assert.equal(seen.size,plan.rooms.length)
    assert.ok(seen.has(plan.stairs.down))
    assert.equal(plan.foes.length,5)
    assert.ok(plan.foes.every(x=>x.initial))
  }
  const m=r.monsters.get('mon.paperwing')!,snapshot=structuredClone(m)
  const a1=makeAnomalous(r,m,'seed',12)
  assert.equal(new Set(a1.tags).size,12)
  assert.equal(a1.mods.guard,3)
  assert.deepEqual(anomalyEffects(r,a1.anomalies,'round',{round:4}).summon,{tier:1,initial:false})
  assert.deepEqual(m,snapshot)
})

test('D3 夜潮加一箱、节点向上取整、品阶分 +0.1，敌群完全不变',()=>{
  const a=floorPlan(r,mine,1,1),b=floorPlan(r,mine,1,{visit:1,tide:true})
  assert.deepEqual(a.foes,b.foes)
  assert.ok(Math.abs(score(b)-score(a)-.1)<1e-9)
  assert.equal(b.nodes.length,Math.ceil(a.nodes.length*1.5))
  assert.equal(b.chests.length,a.chests.length+1)
  assert.equal(remnants(mine,true),remnants(mine,false)+1)
})

test('D4 深化需 Tier 2，确认前无写入，确认后加法则、异常、残念',()=>{
  const v=state(),op={op:'deepen',id:mine.id,confirmed:true}
  const p=mod.preview(v,r,op,ctx)
  assert.equal(p.tier,2)
  const pending=mod.resolve(v,r,op,ctx)
  assert.ok(pending.pending)
  assert.deepEqual(pending.state,v)
  const result=mod.resolve(v,r,op,{...ctx,confirmed:true})
  assert.equal(result.hooks[0]?.meta?.jugDelta,-100)
  assert.equal(result.hooks[0]?.meta?.sanityDelta,-2)
  const d=mod.read(result.state).sites[mine.id]!
  const old=floorPlan(r,mine,3,1),plan=floorPlan(r,d,3,1)
  assert.ok(plan.law&&r.depth.laws.has(plan.law))
  assert.equal(plan.foes[0]!.anomalies.length,old.foes[0]!.anomalies.length+1)
  const m=r.monsters.get('mon.stonehorn')!
  assert.equal(anomalyChance(m,5,true),anomalyChance(m,5)+.25)
  assert.equal(remnants(d,false),remnants(mine,false)+1)
  const poor=mod.preview({...v,pack:{jug:{stored:70},items:[]}},r,op,ctx)
  assert.equal(poor.ok,false)
  assert.ok(poor.needs.some(n=>n.gate==='G1'&&n.what.includes('还差 30 厘')))
})

test('D5 夜潮与深化同层叠加，首领击杀只结算一次，插灯也可通关',()=>{
  const d={...mine,deepened:true}
  const both=floorPlan(r,d,3,{tide:true}),plain=floorPlan(r,mine,3,1)
  assert.equal(both.chests.length,plain.chests.length+2)
  assert.ok(Math.abs(score(both)-score(plain)-.25)<1e-9)
  assert.equal(remnants(d,true),remnants(mine,false)+2)
  const v=step(step(step(state(d),'enter'),'descend'),'descend')
  const boss=active(v).plan.foes[0]!
  const kill:DepthSignal={k:'kill',foe:boss.id,actor:'pc',tier:4,zone:mine.id+'.3',monster:boss.monster,initial:true,anomalies:boss.anomalies}
  const win=mod.observe(v,r,[kill,kill],ctx)
  assert.equal(win.emit?.length,1)
  assert.equal(mod.read(win.state).deepestClear,mine.darkAge)
  assert.ok(win.loot?.some(x=>x.kind==='item'&&x.id==='itm.remnant.'+boss.monster&&x.q===mine.darkAge))
  const lamp=mod.observe(v,r,[{k:'plant',actor:'pc',meta:{room:boss.room}}],ctx)
  assert.equal(lamp.emit?.[0]?.k,'delve_clear')
  assert.equal(mod.observe(lamp.state,r,[kill],ctx).emit?.length,0)
})

test('D6 重访仅重建无灯层，界灯固定二层并保留已拆陷阱',()=>{
  const one=step(state(),'enter')
  const other=step(step(one,'leave'),'enter')
  assert.notEqual(active(one).plan.seed,active(other).plan.seed)
  assert.notDeepEqual(active(one).plan.rooms,active(other).plan.rooms)
  const two=step(one,'descend')
  const fixed=mod.observe(two,r,[{k:'plant',actor:'pc'}],ctx).state
  const trap=active(fixed).plan.traps.find(t=>t.trap!=='trap.drop')
  assert.ok(trap)
  const op={op:'defuse',target:trap.id}
  const p=mod.preview(fixed,r,op,ctx)
  assert.ok(p.chance!>=.05&&p.chance!<=.95)
  const disarm=mod.resolve(fixed,r,op,ctx).state
  const again=step(step(disarm,'leave'),'enter',2)
  assert.deepEqual(active(again).plan,active(disarm).plan)
  assert.ok(!active(again).plan.traps.some(t=>t.id===trap.id))
  const deeper=mod.resolve(step(again,'leave'),r,{op:'deepen',id:mine.id},{...ctx,confirmed:true}).state
  const changed=active(step(deeper,'enter',2))
  assert.equal(changed.deepened,true)
  assert.equal(changed.plan.seed,active(again).plan.seed)
  assert.equal(changed.plan.chests.length,active(again).plan.chests.length+1)
  assert.ok(!changed.plan.traps.some(t=>t.id===trap.id))
  assert.deepEqual(active(step(step(fixed,'leave'),'enter',2)).plan,active(fixed).plan)
})

test('D7 跨日七印，遇死巷立即生效，无死巷顺延到末层首领厅旁',()=>{
  const signals:DepthSignal[]=['combat','craft','social','travel','knowledge'].map(skill=>({k:'xp',actor:'pc',skill,base:200,src:'practice'}))
  signals.push({k:'day',tick:48,day:1},{k:'delve_clear',delve:mine.id,darkAge:5})
  for(let i=1;i<=3;i++) signals.push({k:'slept',actors:['pc'],at:i*48,quality:1,civic:true})
  const ready=(d:Delve)=>mod.observe(state(d),r,signals,ctx).state
  const candidate=(f:number,want:boolean)=>Array.from({length:120},(_,i)=>({...mine,seed:String(i)}))
    .find(d=>floorPlan(r,d,f,1).rooms.some(x=>x.kind==='deadend')===want)!
  const now=step(ready(candidate(1,true)),'enter')
  const cache=active(now).plan.chests.find(x=>x.id.startsWith('chest.cache.'))!
  assert.equal(cache.loot.length,3)
  assert.ok(cache.loot.every(x=>x.kind==='gear'&&x.score>=.85&&['armor','weapon'].includes(x.slot!)))
  assert.equal(mod.read(now).book.sleeps,0)
  const later=step(ready(candidate(1,false)),'enter')
  assert.equal(mod.read(later).book.sleeps,3)
  const end=step(step(later,'descend'),'descend')
  assert.equal(mod.read(end).book.sleeps,0)
  const last=floorPlan(r,candidate(3,false),3,{cache:true})
  const boss=last.rooms.find(x=>x.kind==='boss')!
  assert.ok(last.rooms.some(x=>x.kind==='cache'&&x.links.includes(boss.id)))
})

test('D8 撤离保留随身物品，不计通关，开箱仅返回一次 LootSpec',()=>{
  const v=step(state(),'enter'),chest=active(v).plan.chests[0]!
  const open:DepthSignal={k:'job',actor:'pc',meta:{room:chest.room,chest:chest.id}}
  const got=mod.observe(v,r,[open,open],ctx)
  assert.deepEqual(got.loot,chest.loot)
  const end=step(got.state,'leave')
  assert.equal(mod.read(end).active,undefined)
  assert.deepEqual(v.pack,end.pack)
  assert.equal(mod.read(end).deepestClear,0)
  assert.deepEqual(mod.read(end),mod.read(JSON.parse(JSON.stringify(end))))
  const flare={op:'use_item',item:'itm.return_flare'}
  const used=mod.resolve({...v,pack:{items:[{id:flare.item,n:1}]}},r,flare,ctx)
  assert.equal(mod.read(used.state).active,undefined)
  assert.deepEqual(used.state.pack,{items:[]})
})
