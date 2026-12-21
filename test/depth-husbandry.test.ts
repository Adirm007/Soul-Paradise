import test from 'node:test'
import assert from 'node:assert/strict'
import { createEmptyRegistry, type V2State } from '../src/world/contracts.ts'
import { husbandryModule as h, cropDay, penDay, sanitation, leasePlot } from '../src/world/husbandry.ts'
import { have, facts } from '../src/world/gathering.ts'
import data from '../content/depth/husbandry.json' with {type:'json'}
const r=h.register(createEmptyRegistry())
const c={rev:1,tick:0,seed:'garden',city:'alden'}
const init:V2State={version:1,rev:1,where:{city:'alden'},pc:{skills:{farming:8},stamina:{cur:12}},pack:{zhan:300,items:[
  {id:'itm.seed.bitterroot',n:1},{id:'itm.compost',n:4},{id:'prod.straw',n:2}]},housing:{homes:{home:{id:'home',mods:['mod.compost','mod.pen','mod.ledger_desk']}}}}
test('U1 雨播前两阶段风险折半，结实后不再枯萎',()=>{
  for (const [stage,risk] of [.04,.04,.08,0,0].entries()) {
    const p={stage,crop:'crop.wheat',rain:true,left:2,bonus:0}
    assert.equal(cropDay(p,data.depth.crops[0]!,0,'a').wilt,risk)
    assert.equal(cropDay({...p,rain:false},data.depth.crops[0]!,0,'a').wilt,stage<3?.08:0)
  }
})
test('U2 租地、首次品质定向、施肥跃段、材料回火与七日堆肥',()=>{
  let v=structuredClone(init)
  function act(action:string,extra={}) {
    const y=h.resolve(v,r,{op:'farm',action,plot:'lease.1',...extra},c)
    assert.ok(y.verdict.ok,y.verdict.why)
    v=y.state
    return y
  }
  act('lease'); act('sow',{crop:'crop.bitterroot'})
  assert.equal(act('tend',{focus:'quality'}).hooks[0]?.meta?.staminaDelta,-6)
  act('tend',{focus:'yield'});act('fertilize')
  const p=h.read(v).plots['lease.1']!.plant!
  assert.equal(p.focus,'quality');assert.equal(p.stage,1);assert.equal(p.bonus,2)
  for (let i=0;i<3;i++) act('fertilize')
  act('harvest')
  assert.equal(facts(v).pack?.items.find(x=>x.id==='crop.bitterroot')?.temper,3)
  act('compost',{op:'ranch',property:'home',item:'prod.straw',n:2})
  v=h.advance(v,r,335,'a',[])
  assert.equal(have(facts(v),'itm.compost'),0)
  v=h.advance(v,r,336,'a',[])
  assert.equal(have(facts(v),'itm.compost'),2)
  const job=leasePlot(init,r,{id:'cm.1',weight:99})
  const op={op:'farm',action:'harvest',plot:'field.cm.1'}
  assert.equal(h.read(job).plots[op.plot]!.plant!.stage,3)
  assert.equal(h.preview(job,r,op,c).needs[0]?.gate,'G8')
  const y=h.resolve(h.advance(job,r,48,'spring',[]),r,op,{...c,tick:48})
  assert.ok(y.verdict.ok);assert.ok(!h.read(y.state).plots['field.cm.1'])
  // 重量按产量计，不能用目标数冒充实收。
  assert.equal((y.hooks[0]?.meta?.emit as {meta:{weight:number}}[])[0]?.meta.weight,14)
})
const pen=(n:number)=>({serial:0,cap:6,manure:0,products:[],animals:Array.from({length:n},(_,i)=>({
  id:'cow.'+i,species:'cow',age:20,health:1,breed:true,produce:true,fed:2}))})
test('U3 拥挤度 0.5 使产出、繁殖减半，批量消毒减效且仅持续五分之一',()=>{
  const a=penDay(pen(6),r,0,'x'),b=penDay(pen(9),r,0,'x')
  assert.equal(b.crowd,.5);assert.equal(b.production,a.production/2);assert.equal(b.birth,a.birth/2)
  assert.equal(sanitation(true).power,sanitation(false).power/2)
  const v={...init,husbandry:{pens:{home:pen(9)}}}
  const y=h.resolve(v,r,{op:'ranch',action:'clean',property:'home',bulk:true},c)
  assert.ok(y.verdict.ok)
  assert.ok(h.read(y.state).pens.home!.animals.every(x=>x.clean?.days===1 && x.clean.power===.5))
})
test('U4 第三十天保鲜，第三十一天奶蛋变质，蜂蜜保留',()=>{
  const p={...pen(0),products:['milk','egg','honey'].map(k=>({id:'prod.'+k,n:1,q:3,day:0,perishable:k!=='honey'}))}
  assert.deepEqual(penDay(p,r,30,'a').pen.products,p.products)
  assert.deepEqual(penDay(p,r,31,'a').pen.products.map(x=>x.id),['prod.spoiled','prod.spoiled','prod.honey'])
})
