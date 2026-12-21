import assert from 'node:assert/strict'
import test from 'node:test'
import {createEmptyRegistry,mergeContentPack,type V2State,type CityBlueprint,type Monster,type Hook} from '../src/world/contracts.ts'
import type {DepthSignal} from '../src/world/depth-types.ts'
import {commissionsModule as mod,boardFor,evaluate,settleOnce,performance,type Commission} from '../src/world/commissions.ts'
import {anomalyModule} from '../src/world/anomaly.ts'
import world from '../content/world.json' with {type:'json'}
import alden from '../src/world/cities/alden.json' with {type:'json'}
import velk from '../src/world/cities/velk.json' with {type:'json'}
import yoimi from '../src/world/cities/yoimi.json' with {type:'json'}

const r=mod.register(anomalyModule.register(mergeContentPack(createEmptyRegistry(),{
  cities:[alden,velk,yoimi] as unknown as CityBlueprint[],monsters:world.monsters as unknown as Monster[]
})))
const ctx={tick:10,city:'alden',seed:'board',rev:1}
const make=(family:string,extra:Partial<Commission>={}):Commission=>({
  id:'cm.1',family:'fam.'+family,org:'jobboard',city:'alden',pay:1000,title:'夜路灯约',d:4,due:20,progress:0,goal:1,...extra
})
function state(...orders:Commission[]):V2State {
  return {version:2,rev:1,where:{city:'alden'},pc:{fame:0},pack:{zhan:5000,items:[],coins:{}},
    commissions:{...mod.empty(),orders:Object.fromEntries(orders.map(c=>[c.id,{...c,acceptedAt:1}]))}}
}
const kill=(foe:string,initial=true):DepthSignal=>({k:'kill',actor:'ally',monster:'mon.stonehorn',foe,initial,zone:'field',anomalies:['ano.swift'],tier:2})
const leave:DepthSignal={k:'zone',from:'field',to:'alden'}
const trap=(id:string,origin:'pc'|'native',actor:string):DepthSignal=>({k:'trap',actor,trap:id,origin,how:'defuse',difficulty:12,zone:'field'})

test('C1 清剿按名单，召唤、增援、重复击杀与区外目标不计，同伴击杀计入',()=>{
  const c=evaluate(make('cull',{zone:'field'}),[{k:'zone',from:'alden',to:'field',initialIds:['a','b']}])
  const none=evaluate(c,[...['s1','s2','s3'].map(x=>kill(x,false)),kill('other')])
  assert.equal(none.progress,0)
  const done=evaluate(none,[kill('a'),kill('a'),kill('b')])
  assert.equal(done.progress,2)
  assert.equal(done.goal,2)
  assert.equal(settleOnce(done,10)?.success,true)
  assert.equal(c.progress,0)
})
test('C2 自设陷阱排除，同伴代拆、触发和深坑十倍计分，超额另得铭片',()=>{
  const c=make('defuse',{zone:'field',goal:100})
  const a=evaluate(c,[trap('mine','pc','pc')])
  assert.equal(a.progress,0)
  const b=evaluate(a,[trap('first','native','ally')])
  assert.equal(b.progress,12)
  const end=evaluate(b,[{...trap('trap.deep.2','native','pc'),how:'trigger'} as DepthSignal])
  assert.equal(end.progress,132)
  assert.equal(settleOnce(end,10)?.loot.filter(x=>x.kind==='fragment').length,2)
})
test('C3 同一段离场、达标和到期只结算一次，含时间暂停和先达标后到期',()=>{
  const v=state(make('defuse',{zone:'field',goal:12}))
  const signals=[leave,trap('t','native','ally')]
  const win=mod.observe(v,r,signals,{...ctx,tick:20})
  assert.equal(mod.read(win.state).orders['cm.1']?.settledAt,20)
  assert.equal(win.hooks.length,1)
  assert.equal(win.emit?.length,1)
  assert.deepEqual(win.state.pack,{zhan:5700,coins:{'coin.alden':300},items:[]})
  const hooks:Hook[]=[]
  const again=mod.advance(win.state,r,20,'seed',hooks)
  assert.deepEqual(again.pack,win.state.pack)
  assert.equal(hooks.length,0)
  assert.equal(mod.observe(again,r,signals,ctx).hooks.length,0)
  const paused=mod.observe(v,r,signals,ctx)
  assert.equal(mod.read(paused.state).orders['cm.1']?.settledAt,10)
  const wait=mod.observe(v,r,[signals[1]!],ctx)
  assert.deepEqual(mod.advance(wait.state,r,22,'seed',hooks).pack,win.state.pack)
  assert.equal(hooks.length,1)
  assert.equal(settleOnce(mod.read(win.state).orders['cm.1']!,20),undefined)
})
test('C4 临时田只计实收重量，提前离场按重量判断；打捞只收废城船骸带出物',()=>{
  const v=state(make('harvest',{zone:'field',goal:10}))
  const harvest=(amount:number,weight:number):DepthSignal=>({k:'gather',actor:'pc',amount,meta:{commission:'cm.1',weight}})
  const done=(f:DepthSignal)=>mod.read(mod.observe(v,r,[f,leave],ctx).state).orders['cm.1']!
  assert.equal(done(harvest(1,10)).success,true)
  assert.equal(done(harvest(20,1)).success,false)
  const c=make('salvage',{goal:6})
  const gathered=evaluate(c,['bio.mine','bio.wreck','bio.ruin'].map(biome=>({k:'gather',actor:'pc',meta:{item:'itm.salvage',weight:3,biome}})))
  assert.equal(gathered.progress,0)
  assert.equal(evaluate(gathered,[{k:'zone',from:'dlv.m.1',to:'alden'}]).progress,6)
})
test('C5 舞用时三分之二、分数 1.3 倍、打赏减半；雇托折算分数和熟练',()=>{
  const c=make('perform',{venue:'stage',audience:1})
  const act=(dance:boolean,hired=false)=>evaluate(c,[{k:'perform',actor:'pc',meta:{venue:'stage',dance,hired,instrument:2,performance:10,presence:8}}])
  assert.equal(act(false).progress,20)
  assert.equal(act(true).progress,26)
  assert.equal(act(true).elapsed,act(false).elapsed!*2/3)
  assert.equal(act(true).tips,act(false).tips!*.5)
  assert.equal(act(true).danced,true)
  assert.equal(act(false,true).progress,6)
  assert.equal(performance(10,2,8,1,false,true).xpMul,.3)
})
test('C6 同种第二单铭片减半，封盏不变，预告可见，下季恢复；指定个体按编号和异常判定',()=>{
  const c=make('bounty',{monster:'mon.stonehorn',foe:'mark',anomalies:['ano.swift']})
  assert.equal(evaluate(c,[kill('stray')]).progress,0)
  const first=evaluate(c,[kill('mark')]),second={...first,id:'cm.2'}
  const v=state(first,second)
  const report={op:'commission',action:'report',id:c.id}
  const one=mod.resolve(v,r,report,ctx)
  const op={...report,id:second.id}
  assert.match(mod.preview(one.state,r,op,ctx).gain.join(''),/第 2 次.*减半/)
  assert.match(mod.preview(one.state,r,op,{...ctx,tick:1440}).gain.join(''),/第 1 次/)
  const two=mod.resolve(one.state,r,op,ctx)
  assert.equal((one.hooks[0]!.meta?.loot as unknown[]).length,2)
  assert.equal((two.hooks[0]!.meta?.loot as unknown[]).length,1)
  assert.equal((two.state.pack as {zhan:number}).zhan,6400)
})
test('C7 名望零同时接十张难度十委托，带风险预告，无等级卡点；供货分批超额、料理验品与取物',()=>{
  let v=state()
  const s=mod.read(v)
  for(let i=0;i<10;i++) s.offers['cm.'+i]=make('supply',{id:'cm.'+i,d:10})
  v={...v,commissions:s}
  for(const id of Object.keys(s.offers)) {
    const op={op:'commission',action:'accept',id}
    const p=mod.preview(v,r,op,ctx)
    assert.ok(p.ok)
    assert.match(p.gain.join(''),/风险/)
    v=mod.resolve(v,r,op,ctx).state
  }
  assert.equal(Object.keys(mod.read(v).orders).length,10)
  const c=make('supply',{item:'crop.beet',q:2,unit:100,goal:3})
  const give=(n:number,q:number):DepthSignal=>({k:'job',actor:'pc',meta:{deliver:true,item:c.item,to:c.id,n,q,category:'soup'}})
  const batch=evaluate(c,[give(10,1),give(1,2),give(3,3)])
  assert.equal(batch.progress,4)
  assert.equal(batch.bonus,120)
  const goods={...state(c),pack:{zhan:0,coins:{},items:[{id:'crop.beet',n:4,q:1},{id:'crop.beet',n:5,q:3}]}}
  const report={op:'commission',action:'report',id:c.id}
  assert.deepEqual(mod.preview(goods,r,report,ctx).cost.items,{'crop.beet':3})
  const paid=mod.resolve(goods,r,report,ctx)
  assert.equal(mod.read(paid.state).orders[c.id]?.success,true)
  assert.deepEqual((paid.state.pack as typeof goods.pack).items,[{id:'crop.beet',n:4,q:1},{id:'crop.beet',n:2,q:3}])
  assert.equal(goods.pack.items[1]!.n,5)
  assert.equal(evaluate(make('cook',{category:'roast'}),[give(1,4)]).progress,0)
  const request=make('retrieve',{holder:'npc',item:c.item!})
  for(const method of ['buy','trade','exchange','steal']) assert.equal(evaluate(request,[{k:'trade',actor:'pc',meta:{from:'npc',item:c.item,method}}]).progress,1)
})
test('C8 未访城市不出递送；押金随履约退还，护送要生还，撤灯扣测绘进度',()=>{
  assert.equal(r.depth.commissionFamilies.size,12)
  const v=state()
  const boards=(v:V2State)=>Array.from({length:80},(_,i)=>boardFor(v,r,'alden','jobboard',0,'seed'+i)).flat()
  assert.ok(!boards(v).some(x=>x.family==='fam.deliver'))
  const visited=mod.observe(v,r,[{k:'zone',from:'velk',to:'alden'}],ctx).state
  const list=boards(visited).filter(x=>x.family==='fam.deliver')
  assert.ok(list.length&&list.every(x=>x.to==='velk'))
  const c={...list[0]!,deposit:125}
  const offers={...mod.empty(),offers:{[c.id]:c}}
  const taken=mod.resolve({...v,commissions:offers},r,{op:'commission',action:'accept',id:c.id},ctx)
  assert.deepEqual(taken.state.pack,{zhan:4875,coins:{},items:[{id:c.item,n:1}]})
  const finished=mod.resolve({...taken.state,where:{city:c.to},present:[{id:c.recipient}]},r,{op:'commission',action:'report',id:c.id},ctx)
  assert.equal(mod.read(finished.state).orders[c.id]?.success,true)
  assert.equal((finished.state.pack as {zhan:number}).zhan,5000+Math.round(c.pay*.7))
  const delivered=evaluate(c,[{k:'deliver',city:'velk',to:c.recipient!,item:c.item!}])
  assert.equal(settleOnce(delivered,10)?.hard,Math.round(c.pay*.7)+125)
  assert.equal(settleOnce(c,10)?.credit,-5)
  const ride=make('escort',{to:'velk',member:'guest'})
  const dead=evaluate(ride,[{k:'zone',from:'alden',to:'velk'},{k:'job',actor:'pc',meta:{died:'guest'}}])
  assert.equal(settleOnce(dead,10)?.success,false)
  const survey=evaluate(make('survey'),[{k:'plant',actor:'pc',meta:{stakeId:'x'}},{k:'unplant',actor:'pc',meta:{stakeId:'x'}}])
  assert.equal(survey.progress,0)
})
