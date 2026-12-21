import test from 'node:test'
import assert from 'node:assert/strict'
import { createEmptyRegistry, type V2State } from '../src/world/contracts.ts'
import { retinueModule as t, partyCap, partyIds, chooseAct, joinTemp } from '../src/world/retinue.ts'
const r=t.register(createEmptyRegistry())
const v:V2State={version:1,rev:1,party:[{id:'keeper',name:'河灯'}],pc:{attrs:{presence:40},feats:['feat.leader']},where:{city:'alden',tags:['jobboard']},pack:{zhan:80000}}
const c={rev:1,tick:0,city:'alden',seed:'companions'}
test('R1 射手缺弹装填，体力不足转守，医护指向真实伤员',()=>{
  const pick=chooseAct({role:'marksman'},{ammo:0},'a')
  assert.equal(pick.act.act,'reload');assert.match(pick.because,/弹药为 0/)
  assert.equal(chooseAct({role:'marksman'},{ammo:2,stamina:1,foeDist:3},'b').act.act,'guard')
  assert.deepEqual(chooseAct({role:'medic'},{allies:[{id:'keeper',hp:30}]},'m').act,{act:'bandage',target:'keeper'})
})
test('R2 持灯手在崩溃档先举灯，后续回合喊名字',()=>{
  const y=t.resolve(v,r,{op:'retinue',action:'role',member:'keeper',role:'lampbearer'},c)
  const start={...y.state,pc:{sanity:{band:'breaking'}},pack:{lamp:{oilTicks:3}}}
  const x=t.observe(start,r,[{k:'round',actors:['keeper'],holders:{}}],c)
  assert.deepEqual(x.hooks[0]?.meta?.tactic,{act:'raise_lamp'})
  assert.match(x.hooks[0]!.text,/补油/)
  const next=t.observe(x.state,r,[{k:'round',actors:['keeper'],holders:{}}],c)
  assert.deepEqual(next.hooks[0]?.meta?.tactic,{act:'call_name',target:'pc'})
})
test('R3 驻守者、护送者均不占随行名额，离岗后可复归',()=>{
  const start=joinTemp(v,r,{id:'cm.2',name:'过客'})
  assert.equal(partyCap(start,r),13);assert.deepEqual(partyIds(start,r),['keeper'])
  const lost=t.observe({...start,combat:{allyHp:{'escort.cm.2':0}}},r,[{k:'round',actors:['keeper'],holders:{}}],c)
  assert.deepEqual(lost.emit?.[0],{k:'job',actor:'escort.cm.2',meta:{commission:'cm.2',died:'escort.cm.2'}})
  const op={op:'retinue',action:'post',kind:'guard',property:'house',member:'keeper'}
  const y=t.resolve(start,r,op,c)
  assert.ok(y.verdict.ok,y.verdict.why)
  assert.deepEqual(partyIds(y.state,r),[])
  const back=t.resolve(y.state,r,{...op,action:'unpost'},c)
  assert.deepEqual(partyIds(back.state,r),['keeper'])
  const z=t.resolve(back.state,r,{...op,action:'dismiss'},c)
  assert.ok(z.pending);assert.deepEqual(z.state,back.state)
})
test('R4 三十天合约日均七五折，忠诚均加五，到期离队可续约',()=>{
  const hire=(days:number)=>t.resolve(v,r,{op:'retinue',action:'hire',member:'hire.vanguard',days},c).state
  const short=t.read(hire(3)).members['hire.vanguard']!,long=t.read(hire(30)).members['hire.vanguard']!
  assert.equal(long.contract!.dailyFee,short.contract!.dailyFee*.75)
  assert.equal(long.loyalty,5); assert.equal(short.loyalty,5)
  const expired=t.advance(hire(3),r,144,'season',[])
  assert.deepEqual(partyIds(expired,r),['keeper'])
  const renew=t.resolve(expired,r,{op:'retinue',action:'renew',member:'hire.vanguard',days:7},{...c,tick:145})
  assert.equal(t.read(renew.state).members['hire.vanguard']?.contract?.until,481)
})
