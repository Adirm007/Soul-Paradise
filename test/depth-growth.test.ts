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

import {gainXp,almanac,restRecover,migrateGrowth,trainPreview,useMolt,useRemnant} from '../src/world/growth.ts'
const r=growthModule.register(createEmptyRegistry())
const c={...ctx,seed:['a','b','c','d','e','f'].find(seed=>almanac(seed,'alden',1,r)!=='combat')!}
const a=(v:V2State)=>actorData(v,r)
function heated(n:number,L=0){
  const v=state({sword:L}),g=growthModule.read(v)
  g.actors.pc!.temper.sword=n
  return {...v,growth:g}
}
test('G1 同级练十次，火候决定进度与升级距离',()=>{
  const repeat=(heat:number)=>{
    let v:V2State=heated(heat)
    for(let i=0;i<10;i++)v=gainXp(v,r,'pc','sword',5,c)
    return a(v).prog.sword!
  }
  assert.deepEqual([repeat(100),repeat(40)],[50,20])
})
test('G2 每次升级衰减，保留火种',()=>{
  assert.equal(a(gainXp(heated(100),r,'pc','sword',100,c)).temper.sword,93)
  assert.equal(a(gainXp(heated(10),r,'pc','sword',1000,c)).temper.sword,10)
})
test('G3 日课仅加倍行动所得，残念先养火再给固定熟练',()=>{
  let tick=0
  while(almanac(c.seed,c.city,tick/48,r)!=='combat')tick+=48
  const today={...c,tick}
  assert.equal(a(gainXp(heated(100),r,'pc','sword',12,today)).prog.sword,24)
  assert.equal(a(gainXp(heated(100),r,'pc','sword',12,c)).prog.sword,12)
  const v=state({hammer:1}),item='itm.remnant.mon.bearer'
  ledger(v).pack.items.push({id:item,n:1,q:1})
  const next=useRemnant(v,r,'pc',item,today).state
  assert.equal(a(next).prog.hammer,50)
  assert.equal(a(next).temper.hammer,98)
  assert.equal(ledger(next).pc.sanity.cur,78)
})
test('G4 营火与理智压损相乘，空睡无收益',()=>{
  const v=gainXp(heated(40),r,'pc','sword',36,c)
  v.pc.sanity.cap=40
  const rested=restRecover(v,r,['pc'],.5)
  assert.equal(a(rested).temper.sword,42)
  assert.equal(a(restRecover(rested,r,['pc'],1)).temper.sword,42)
  assert.equal(a(v).temper.sword,40)
})
test('G5 训练师只收报价，币价跟随本城汇率，缺设施给目的地',()=>{
  r.currencies.set('coin.alden',{id:'coin.alden',name:'穗铜',baseLiRate:2,validIn:['alden']})
  const v=state({metallurgy:4}),op={op:'train',mode:'temper',skill:'metallurgy'}
  assert.equal(trainPreview(v,r,op,c).cost.li,250)
  const result=growthModule.resolve(v,r,{...op,pay:'coins'},c)
  assert.equal(a(result.state).temper.metallurgy,a(v).temper.metallurgy!+15)
  const paid=5000-ledger(result.state).pack.coins['coin.alden']!
  assert.ok(paid>=127&&paid<=132)
  assert.equal(ledger(result.state).pack.zhan,10000)
  assert.match(growthModule.resolve(v,r,{...op,skill:'sword'},c).verdict.why!,/斗坑/)
})
test('G6 吸魂按当日累计加价，第 4 次仍可用',()=>{
  let v=state()
  for(const fee of [100,150,200,250]){
    const result=growthModule.resolve(v,r,{op:'absorb',skill:'knife'},c)
    assert.ok(result.verdict.ok)
    assert.equal(result.hooks[0]!.meta?.jugDelta,-fee)
    v=result.state
  }
  assert.equal(a(v).temper.knife,120)
  assert.equal(trainPreview(v,r,{op:'absorb',attr:'vigor'},{...c,tick:96}).jug,100)
})
test('G7 达标与习得分属两次升级，无点则保留可领悟',()=>{
  const id='feat.kitchen_heart'
  for(const points of [0,1]){
    const v=state({cooking:7})
    ledger(v).pc.featPoints=points
    const queued=growthModule.resolve(v,r,{op:'feat',id,action:'queue'},c).state
    const g=growthModule.read(queued)
    g.actors.pc!.temper.cooking=100
    const base=almanac(c.seed,c.city,1,r)==='craft'?50:100
    const met=gainXp({...queued,growth:g},r,'pc','cooking',base,c)
    assert.ok(a(met).pendingFeats.includes(id)&&!a(met).feats.includes(id))
    const next=a(gainXp(met,r,'pc','sword',100,c))
    assert.equal(next.feats.includes(id),!!points)
    assert.equal(next.pendingFeats.includes(id),!points)
    assert.equal(next.featPoints,0)
  }
})
test('G8 同伴从残念学新技，主角只温养',()=>{
  const v=state(),item='itm.remnant.mon.paperwing'
  v.retinue={members:{m:{skills:{}}}}
  ledger(v).pack.items.push({id:item,n:1,q:4})
  const m=actorData(useRemnant(v,r,'m',item,c).state,r,'m')
  assert.equal(m.skills.archery,1)
  assert.equal(m.temper.archery,100)
  const pc=a(useRemnant(v,r,'pc',item,c).state)
  assert.equal(pc.skills.archery,undefined)
  assert.equal(pc.temper.archery,120)
})
test('G9 蜕壳确认后结算，低阶遗忘无点',()=>{
  for(const L of [3,8]){
    const v=state({sword:L})
    ledger(v).pack.items.push({id:'itm.molt',n:1})
    const prompt=useMolt(v,r,'sword',c)
    assert.equal(prompt.state,v)
    assert.equal(prompt.verdict.tier,2)
    if(L===3)assert.match(prompt.pending!.say,/将删除技能，不获得心得点/)
    const next=useMolt(v,r,'sword',{...c,confirmed:true}).state
    assert.equal(ledger(next).pc.skills.sword,L===3?undefined:4)
    assert.equal(a(next).featPoints,L===3?0:1)
    assert.equal(ledger(next).pack.items.length,0)
  }
})
test('G10 旧档不改原技能，训练进度与力量只折算一次',()=>{
  const v=state({sword:4,hammer:80,'training.agility':7,strength:2})
  const m=migrateGrowth(v,r)
  assert.equal(a(m).temper.sword,Math.round(100*.93**4))
  assert.equal(a(m).temper.hammer,10)
  assert.equal(a(m).attrProg.finesse,70)
  assert.equal(a(m).attrs.might,10)
  assert.deepEqual(migrateGrowth(m,r),m)
  assert.equal(v.growth,undefined)
})
