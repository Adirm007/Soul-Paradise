import test from 'node:test'
import assert from 'node:assert/strict'
import {createEmptyRegistry, type V2State} from '../src/world/contracts.ts'
import {growthModule, ledger, actorData} from '../src/world/growth.ts'
const ctx={seed:'lamplight',rev:1,tick:48,city:'alden'}
function state(skills:Record<string,number>={}):V2State{
  return {version:2,rev:1,where:{city:'alden',tags:['workshop'],civic:true},
    pc:{skills,race:'race.human',hp:{cur:10,max:10},stamina:{cur:5,max:10},sanity:{cur:80,cap:80,base:80},wounds:[]},
    pack:{items:[],weapons:[],coins:{'coin.alden':5000},zhan:10000,jug:{stored:2000}}}
}

import {cookeryModule as kitchen,dishQuality,dishEffect,vialEffect,vialHit} from '../src/world/cookery.ts'
import {gainXp} from '../src/world/growth.ts'
import type {DepthSignal} from '../src/world/depth-types.ts'
const r=kitchen.register(growthModule.register(createEmptyRegistry()))
test('K1 零厨艺可做饭，十二级保底，厨心加档，材料批次影响品质',()=>{
  const v=state()
  ledger(v).pack.items=[{id:'prod.fish',n:2,q:5},{id:'itm.water',n:2}]
  const op={op:'cook',recipe:'dish.soup',n:2}
  const preview=kitchen.preview(v,r,op,ctx)
  assert.ok(preview.ok)
  assert.match(preview.gain.join(''),/食材均质 3.00/)
  const next=kitchen.resolve(v,r,op,ctx)
  const items=ledger(next.state).pack.items
  assert.equal(items[0]?.id,'dish.soup')
  assert.equal(items[0]?.n,2)
  assert.equal(items.length,1)
  assert.equal(ledger(v).pack.items.length,2)
  assert.equal(dishQuality(11,1,0,0),1)
  assert.equal(dishQuality(12,1,0,0),2)
  assert.equal(dishQuality(12,1,0,0,true),3)
  assert.equal(dishEffect(r,{id:'dish.soup',q:4}).sanity,6)
  assert.equal(r.depth.recipes.size,16)
  assert.equal(vialEffect(r,'vial.heat').mods?.heatResist,2)
  const batches=state()
  ledger(batches).pack.items=[{id:'prod.fish',n:1,q:1},{id:'prod.fish',n:1,q:4},{id:'itm.water',n:1}]
  const selected=kitchen.resolve(batches,r,{...op,n:1,inputs:{'prod.fish':{q:4}}},ctx)
  assert.ok(selected.verdict.ok)
  assert.deepEqual(ledger(selected.state).pack.items[0],{id:'prod.fish',n:1,q:1})
  const absent=kitchen.resolve(batches,r,{...op,n:1,inputs:{'prod.fish':{q:5}}},ctx)
  assert.equal(absent.state,batches)
  assert.match(absent.verdict.why!,/还差 1/)
  const brew=state()
  ledger(brew).pack.items=[{id:'crop.rush',n:1}]
  const heat=kitchen.resolve(brew,r,{op:'brew',recipe:'vial.cold',inputs:{'crop.rush':1}},ctx)
  assert.equal(ledger(heat.state).pack.items[0]?.id,'vial.heat')
})
test('K2 糕点只改变下次睡眠学识与交际的温养，不增加饱腹',()=>{
  const v=gainXp(state(),r,'pc','law',16,ctx)
  const ate:DepthSignal={k:'ate',actor:'pc',item:'dish.pastry',q:5}
  const slept:DepthSignal={k:'slept',actors:['pc'],at:48,quality:1,civic:true}
  const fed=kitchen.observe(v,r,[ate],ctx).state
  const after=growthModule.observe(fed,r,[slept],ctx).state
  assert.equal(actorData(after,r).temper.law,109)
  const cleared=kitchen.observe(after,r,[slept],ctx).state
  assert.equal(kitchen.read(cleared).pastry.pc,undefined)
  const more=gainXp(cleared,r,'pc','law',16,ctx)
  assert.equal(actorData(growthModule.observe(more,r,[slept],ctx).state,r).temper.law,115)
  assert.equal(ledger(cleared).pc.hunger,undefined)
})
test('K3 零技能投掷，先伤害后附带，致死后无减速或流血',()=>{
  const v=state()
  ledger(v).pack.items=[{id:'vial.fire',n:1,q:3}]
  v.combat={active:true,foes:[{id:'shadow',cell:2,hp:7}]}
  const result=kitchen.resolve(v,r,{op:'throw_vial',vial:'vial.fire',target:'shadow'},ctx)
  assert.ok(result.verdict.ok)
  assert.equal(ledger(result.state).pack.items.length,0)
  const fire=result.hooks[0]!.meta!.vialEffect as ReturnType<typeof vialEffect>
  assert.equal(fire.damage,9)
  const poison=vialEffect(r,'vial.poison',3)
  const mixed={...fire,slow:poison.slow!,bleed:poison.bleed!}
  assert.deepEqual(vialHit({hp:7,guard:2},mixed),{hp:0,guard:2})
  assert.deepEqual(vialHit({hp:8,guard:2},mixed),{hp:1,guard:2,slow:2,bleed:1})
  assert.equal(vialEffect(r,'vial.light').rounds,6)
})
