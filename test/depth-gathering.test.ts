import test from 'node:test'
import assert from 'node:assert/strict'
import { createEmptyRegistry, type V2State } from '../src/world/contracts.ts'
import { gatheringModule as g, gatherYield, fossilGrade, revive, facts } from '../src/world/gathering.ts'
import { retinueModule } from '../src/world/retinue.ts'
import { husbandryModule } from '../src/world/husbandry.ts'
import type { DepthSignal } from '../src/world/depth-types.ts'

const reg=retinueModule.register(husbandryModule.register(g.register(createEmptyRegistry())))
const c={rev:1,tick:0,city:'blackwell',seed:'field'}
test('H1 徒手、工具、拾遗和夜潮按乘数叠加，耗尽后原地不再发货',()=>{
  const spec={base:8,skill:0}
  assert.equal(gatherYield(spec).n,4)
  assert.equal(gatherYield({...spec,tool:true}).n,8)
  assert.equal(gatherYield({...spec,tide:true}).n,6)
  assert.equal(gatherYield({...spec,tool:true,forager:true,tide:true}).n,15)
  const v:V2State={version:1,rev:1,gathering:{nodes:[{kind:'ore',id:'seam',biome:'bio.mine',tide:true}]}}
  const o={op:'gather',node:'seam'}, before=structuredClone(v)
  assert.equal(g.preview(v,reg,o,c).ok,true)
  const y=g.resolve(v,reg,o,c)
  assert.deepEqual(v,before)
  assert.equal(y.hooks[0]?.meta?.ticks,3)
  assert.equal(facts(y.state).pack!.items[0]!.n,3)
  const again=g.resolve(y.state,reg,o,c)
  assert.equal(again.verdict.ok,false)
  assert.deepEqual(again.state,y.state)
})

test('H2 化石暗龄、1–99 唯一档、复育三产物、化石热和活体去向',()=>{
  const ids=['hare','goat','horse','bees','hound','stag','mastiff','sabertooth','dawnbird']
  assert.equal(fossilGrade(10,.9),99)
  assert.ok(fossilGrade(3,'deep')<fossilGrade(7,'deep'))
  for (let i=1;i<=99;i++) {
    const matches=[...reg.depth.reviveTable.values()].filter(x=>Number(x.min)<=i && Number(x.max)>=i)
    assert.equal(matches.length,1)
    const live=revive(reg,i,'companion') ?? revive(reg,i,'livestock')
    const key='revived_'+ids[[19,34,49,59,69,79,89,98,99].findIndex(end=>i<=end)]
    assert.equal(live?.live.art,key); assert.equal(live?.live.species,key)
    assert.ok(reg.items.has(live!.specimen) && reg.items.has(live!.rubbing))
  }
  for (const as of ['companion','livestock']) {
    const v:V2State={version:1,rev:1,where:{city:'blackwell',building:'blackwell.b.anatomy_college'},
      pack:{zhan:140,items:[{id:'itm.fossil',n:1}]},gathering:{fossils:[{id:'f1',grade:10,darkAge:1}]},
      delve:{events:{blackwell:{start:0,end:32,effects:{reviveCost:.7}}}}}
    const op={op:'revive',fossil:'f1',as}
    const y=g.resolve(v,reg,op,c),p=facts(y.state).pack!
    assert.ok(y.verdict.ok,y.verdict.why)
    assert.equal(p.zhan,0); assert.equal(y.hooks[0]?.meta?.ticks,8)
    assert.deepEqual(p.items.map(x=>x.id),['itm.specimen.revived_hare','itm.rubbing.revived_hare'])
    const signals=y.hooks[0]!.meta!.emit as DepthSignal[]
    const state=(as==='companion'?retinueModule:husbandryModule).observe(y.state,reg,signals,c).state
    if (as==='companion') assert.equal(retinueModule.read(state).members['live.1']?.art,'revived_hare')
    else assert.equal(husbandryModule.read(state).waiting['live.1'],'revived_hare')
    assert.equal(g.resolve(state,reg,op,c).verdict.ok,false)
    const short=g.preview(v,reg,op,{...c,tick:32})
    assert.match(short.needs[0]!.what,/还差60/)
  }
})
