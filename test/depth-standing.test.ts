import test from 'node:test'
import assert from 'node:assert/strict'
import { createEmptyRegistry, type V2State } from '../src/world/contracts.ts'
import { standingModule as s, taxBill, creditPriceMul, guardResponse, serviceTerms } from '../src/world/standing.ts'
const r=s.register(createEmptyRegistry())
const c={rev:1,tick:1440,city:'alden',seed:'law'}
const v:V2State={version:1,rev:1,standing:{tick:0},where:{city:'alden',tags:['notary','temple']},pc:{hp:{cur:25,max:100},rep:{}},
  pack:{zhan:1000},enterprise:{businesses:{a:{city:'alden',property:'house',opened:0,net:{0:1000},exhibits:{}},b:{city:'alden',property:'young',opened:1,net:{0:2000},exhibits:{}}}}}
test('S1 首个完整季度计税，一次结清、信誉、声望和次季委托加成',()=>{
  const start=s.advance(v,r,1440,'a',[])
  assert.deepEqual(start.assets,{bills:[taxBill('house','alden',1000,1440)]})
  const y=s.resolve(start,r,{op:'tax'},c)
  assert.ok(y.verdict.ok,y.verdict.why)
  assert.equal(s.read(y.state).credit,1)
  assert.equal(s.read(y.state).bonus.alden,2)
  assert.deepEqual(y.hooks[0]?.meta?.rep,{org:'org.notary',delta:2})
  assert.deepEqual(y.state.assets,{bills:[]})
  assert.equal(s.resolve(y.state,r,{op:'tax'},c).verdict.ok,false)
  assert.equal(creditPriceMul(19),.99);assert.equal(creditPriceMul(-20),1.02)
})
test('S2 连欠三季本城通缉，重放同一段不重复收取滞纳金',()=>{
  const y=s.advance(v,r,4*1440,'a',[])
  assert.deepEqual(s.read(y).wanted,{alden:1})
  assert.equal(s.read(y).credit,-9)
  assert.deepEqual(s.advance(y,r,4*1440,'a',[]),y)
  assert.equal(s.read(s.advance(y,r,5*1440,'a',[])).wanted.alden,2)
  const crime=s.observe(y,r,[{k:'crime',city:'velk',seen:true,kind:'theft'},{k:'delve_clear',delve:'one',darkAge:6}],c)
  assert.equal(s.read(crime.state).fame,30);assert.equal(s.read(crime.state).wanted.velk,1)
  assert.equal(serviceTerms({...v,standing:{credit:-61}},'alden','finance').ok,false)
})
test('S3 重伤时按城别和伪装决定扣押、放行或半价送医',()=>{
  const x={...v,standing:{wanted:{alden:2}}}
  assert.equal(guardResponse(x,'alden').kind,'detain')
  assert.equal(guardResponse(x,'velk').kind,'hospital')
  const heir={...x,nightmark:{heir:true}}
  assert.equal(guardResponse(heir,'alden').level,3)
  assert.equal(guardResponse(s.advance(heir,r,100,'a',[]),'alden').level,3)
  assert.equal(s.read(heir).wanted.alden,2)
  for (const key of ['hide','masque']) assert.equal(guardResponse({...x,faith:{until:{[key]:200}}},'alden').kind,'pass')
  const state=s.observe({...x,where:{civic:true,tags:[]}},r,[{k:'zone',from:'a',to:'b'}],c).state
  assert.deepEqual(state.where,{civic:true,tags:['detained']})
})
test('S4 罚金、两班劳役与坐牢三种恢复途径费用各异',()=>{
  const x={...v,standing:{wanted:{alden:3}}}
  const y=s.resolve(x,r,{op:'fine'},c)
  assert.equal(s.read(y.state).wanted.alden,2)
  assert.equal((y.state.pack as {zhan:number}).zhan,400)
  const once=s.resolve(y.state,r,{op:'penance'},c)
  assert.equal(s.read(once.state).wanted.alden,2)
  const twice=s.resolve(once.state,r,{op:'penance'},c)
  assert.equal(s.read(twice.state).wanted.alden,1);assert.equal(s.read(twice.state).credit,1)
  const jail=s.resolve(x,r,{op:'fine',action:'jail'},c)
  assert.equal(s.read(jail.state).wanted.alden,0);assert.equal(jail.hooks[0]?.meta?.ticks,144)
})
