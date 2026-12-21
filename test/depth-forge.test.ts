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

import {forgeModule as forge,forgePreview,rollGear,legacyGear,gearStats,versus} from '../src/world/forge.ts'
import {nightmarkModule as night} from '../src/world/nightmark.ts'
import {hash} from '../src/world/growth.ts'
import type {GearInstance,DepthSignal} from '../src/world/depth-types.ts'

const r=forge.register(growthModule.register(createEmptyRegistry()))
const base='wpn.sabre',uid='g.1'
r.weapons.set(base,{id:base,name:'骑兵刀',cls:'sword',damage:[7,10],noise:1,reach:1,wound:['cut'],hands:1,price:[1600,2800],traits:['sweep']})
const gear=()=>legacyGear({id:base,uid})
function setup(g:GearInstance=gear(),skills:Record<string,number>={}):V2State & {forge:{gear:Record<string,GearInstance>}}{
  return {...state(skills),forge:{gear:{[uid]:g}}}
}
const get=(v:V2State)=>forge.read(v).gear[uid]!
test('F1 三种材质实际改材，保留回火、铭文与品质',()=>{
  for(const [id,dmg,hit] of [['furnace_steel',8,0],['paper_bone',6,2],['fog_silver',7,1]] as const){
    const g=gear()
    g.affixes.push({id:'aff.silent',power:1,known:true})
    const v=setup(g)
    ledger(v).pack.items=[{id:'itm.ingot.'+id,n:2}]
    const result=forge.resolve(v,r,{op:'forge',action:'rematerial',uid,material:'mat.'+id},ctx)
    assert.ok(result.verdict.ok)
    const st=gearStats(r,get(result.state))
    assert.deepEqual([st.dmg,st.hit,st.noise],[[dmg,dmg+3],hit,0])
    assert.equal(ledger(result.state).pack.items.length,0)
    assert.equal(g.material,'mat.grey_iron')
  }
})
test('F2 未知断节仍生效，仅攻击三阶及以上时增伤',()=>{
  const g=gear()
  g.affixes=[{id:'aff.joint',power:3,known:false}]
  const st=gearStats(r,g)
  assert.equal(versus(st.vs,3,[]),3)
  assert.equal(versus(st.vs,2,[]),0)
})
test('F3 回火概率 76%，失败只扣锭和费用',()=>{
  const g=gear()
  g.temper=6
  const v=setup(g),op={op:'forge',action:'temper',uid}
  ledger(v).pack.items=[{id:'itm.ingot.grey_iron',n:4}]
  assert.equal(forgePreview(v,r,op,ctx).chance,.76)
  let seed='failure'
  while(hash([seed,48,1,uid,'temper'].join('|'))<.76)seed+='0'
  const result=forge.resolve(v,r,op,{...ctx,seed})
  assert.match(result.hooks[0]!.text,/未成/)
  assert.deepEqual(get(result.state),g)
  assert.equal(ledger(result.state).pack.items.length,0)
  assert.equal(ledger(result.state).pack.zhan,8880)
})
test('F4 低技能可刻铭，铭位满后覆盖须确认',()=>{
  for(const gunsmith of [0,4]){
    const v=setup(gear(),{gunsmith}),fragment='frag.joint.5',op={op:'forge',action:'inscribe',uid,fragment}
    ledger(v).pack.items=[{id:fragment,n:2}]
    assert.match(forgePreview(v,r,op,ctx).gain.join(''),/将以 1 级刻入/)
    const next=forge.resolve(v,r,op,ctx).state
    assert.equal(get(next).affixes[0]?.power,1)
    assert.equal(forgePreview(next,r,op,ctx).needs[0]?.gate,'G9')
    assert.ok(forge.resolve(next,r,{...op,replace:0},ctx).pending)
  }
})
test('F5 合铸待确认，消耗供体且铭文降一级',()=>{
  const v=setup(),donor='g.2',op={op:'forge',action:'fuse',uid,donor,affix:'aff.joint'}
  v.forge.gear[donor]={...gear(),uid:donor,affixes:[{id:'aff.joint',power:4,known:true}]}
  const pending=forge.resolve(v,r,op,ctx)
  assert.equal(pending.verdict.tier,2)
  assert.equal(pending.state,v)
  const next=forge.resolve(v,r,op,{...ctx,confirmed:true}).state
  assert.equal(forge.read(next).gear[donor],undefined)
  assert.equal(get(next).affixes[0]?.power,3)
})
test('F6 鉴定八级看清材质品质，十回合识度全满',()=>{
  const g=rollGear(r,'torch',{kind:'gear',slot:'weapon',score:1,darkAge:4},{appraisal:8})
  assert.ok(g.known.quality&&g.known.material)
  assert.ok(g.affixes.some(x=>r.depth.relicAffixes.has(x.id)))
  assert.ok(g.affixes.every(x=>!x.known))
  g.uid=uid
  const signal:DepthSignal={k:'round',actors:['pc'],holders:{pc:[uid]}}
  const v=forge.observe(setup(g),r,Array(9).fill(signal),ctx).state
  assert.equal(get(v).insight,90)
  const full=get(forge.observe(v,r,[signal],ctx).state)
  assert.equal(full.insight,100)
  assert.ok(full.affixes.every(x=>x.known))
})
test('F7 夜染上身逐日侵蚀，战斗中仍能卸下',()=>{
  const g=gear()
  g.seal='tainted'
  const v=forge.resolve(setup(g),r,{op:'equip',uid},ctx).state
  const next=night.observe(v,r,[{k:'day',day:1,tick:48}],ctx).state
  assert.equal(night.read(next).value,.5)
  next.combat={active:true}
  const off=forge.resolve(next,r,{op:'equip',uid,holder:null},ctx).state
  assert.equal(get(off).holder,null)
  assert.equal(night.read(night.observe(off,r,[{k:'day',day:2,tick:96}],ctx).state).value,.5)
})
test('F8 同一实例按持有者计算命中和伤害',()=>{
  const v:V2State=setup(gear(),{sword:2})
  v.retinue={members:{m:{skills:{sword:8}}}}
  const preview=(holder:string)=>forgePreview(v,r,{op:'equip',uid,holder},ctx).gain.join('')
  assert.match(preview('pc'),/命中 2，伤害 10–13/)
  assert.match(preview('m'),/命中 5，伤害 16–19/)
})
test('F9 旧武器原目录数值不变，第一次操作才绑定实例',()=>{
  const v=state(),g=legacyGear({id:base})
  ledger(v).pack.weapons.push({id:base,loaded:0,ammo:{},damp:false})
  v.arms={wear:{[base]:7}}
  const st=gearStats(r,g)
  assert.deepEqual(st.dmg,r.weapons.get(base)?.damage)
  assert.deepEqual([st.hit,st.noise,st.traits],[0,1,['sweep']])
  const next=forge.resolve(v,r,{op:'equip',uid:base},ctx).state
  assert.equal(ledger(v).pack.weapons[0]?.uid,undefined)
  assert.equal(ledger(next).pack.weapons[0]?.uid,base)
  assert.equal(forge.read(next).gear[base]?.wear,7)
  ledger(next).pack.weapons.push({id:base,loaded:0,ammo:{},damp:false})
  const other=base+'.legacy.1'
  const pair=forge.resolve(next,r,{op:'equip',uid:other},ctx).state
  assert.equal(ledger(pair).pack.weapons[1]?.uid,other)
  assert.equal(forge.read(pair).gear[base]?.holder,null)
  assert.equal(forge.read(pair).gear[other]?.holder,'pc')
  const worn=forge.observe(pair,r,[{k:'strike',actor:'pc',uid:other,target:'foe',damage:5}],ctx).state
  assert.equal(forge.read(worn).gear[other]?.wear,8)
  assert.equal(forge.read(worn).gear[base]?.wear,7)
  const fixed=forge.resolve(worn,r,{op:'forge',uid:other,action:'calibrate'},ctx).state
  assert.equal(forge.read(fixed).gear[other]?.wear,0)
  assert.equal(ledger(fixed).pack.zhan,9790)
})
