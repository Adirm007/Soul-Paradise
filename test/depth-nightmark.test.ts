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

import {nightmarkModule as night,exposure,markOffer} from '../src/world/nightmark.ts'
import {resolveCast} from '../src/world/magic.ts'
import {worldRegistry} from '../src/world/components.ts'
const r=night.register(growthModule.register(createEmptyRegistry()))
const shift=(v:V2State,amount:number)=>night.observe(v,r,[{k:'corrode',amount}],ctx).state
test('N1 灯灭三倍，插灯减半，分段暴露不损失小数余量',()=>{
  const get=(lamp:'lit'|'dark'|'anchored',ticks=100,v=state())=>exposure(v,r,{k:'exposure',ticks,darkAge:5,lamp,deepened:false})
  assert.deepEqual(['lit','dark','anchored'].map(x=>night.read(get(x as 'lit')).value),[4,12,2])
  let v=state()
  for(let i=0;i<100;i++)v=get('lit',1,v)
  assert.equal(night.read(v).value,4)
})
test('N2 两选一，严格低于阈值减十可免费剥离，降蚀本身不剥离',()=>{
  const v=shift(state(),20),choices=night.read(v).offers[0]!.choices
  assert.deepEqual(choices,markOffer(ctx.seed,20,[]))
  assert.equal(new Set(choices).size,2)
  const mark=choices[0]!,chosen=night.resolve(v,r,{op:'choose_mark',mark},ctx).state
  const op={op:'shed_mark',mark}
  assert.equal(night.preview(shift(chosen,-10),r,op,ctx).ok,false)
  const low=shift(chosen,-11)
  assert.deepEqual(night.read(low).marks,[mark])
  const free=night.resolve(low,r,op,ctx)
  assert.equal(ledger(free.state).pack.zhan,10000)
  assert.deepEqual(night.read(free.state).marks,[])
  assert.equal(night.read(shift(free.state,20)).offers.length,0)
})
test('N3 夜嗣不死亡，诅咒减半、城市态度降低，90 以下恢复',()=>{
  const v=shift(state(),100)
  assert.equal(ledger(v).pc.hp.cur,10)
  assert.equal(night.read(v).offers.length,4)
  assert.equal(night.read(v).heir,true)
  assert.deepEqual(night.mods!(v,r,'pc'),{curseMul:.5,cityAttitude:-2,monitor:1})
  const dawn=night.observe(v,r,[{k:'day',day:1,tick:48},{k:'day',day:1,tick:48}],ctx)
  assert.deepEqual(dawn.hooks.map(h=>h.meta?.monitorDelta),[1])
  assert.equal(night.read(shift(v,-10)).heir,true)
  assert.equal(night.read(shift(v,-10.1)).heir,false)
})
test('N4 逐条夜痕用实际施法器验证有人观测仍拒绝',()=>{
  const reg=worldRegistry()
  assert.equal(r.depth.nightmarks.size,12)
  for(const mark of r.depth.nightmarks.keys()){
    const v=state()
    v.where={lit:'pitch',observed:true,civic:false,tags:[]}
    v.nightmark={marks:[mark]}
    ledger(v).pack.lamp={kind:'lamp.brass',lit:false,oilTicks:10}
    ledger(v).pack.relics=[]
    ledger(v).pc.faith={primary:null,depth:{},marks:[],imprints:[],backlash:null}
    const mods=night.mods!(v,r,'pc')
    assert.equal(mods.no_observer,undefined)
    const result=resolveCast(v,reg,{op:'cast',spell:'spell.sear',tier:1},ctx)
    assert.equal(result.verdict.ok,false)
    assert.match(result.verdict.why!,/直视施法点/)
  }
})
