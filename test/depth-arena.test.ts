import test from 'node:test'
import assert from 'node:assert/strict'
import {mergeContentPack,createEmptyRegistry,type Monster,type CityBlueprint,type V2State} from '../src/world/contracts.ts'
import {arenaModule as mod,finishBout,winCredit,milestones} from '../src/world/arena.ts'
import world from '../content/world.json' with {type:'json'}
import kalmor from '../src/world/cities/kalmor.json' with {type:'json'}

const r=mod.register(mergeContentPack(createEmptyRegistry(),{cities:[kalmor as unknown as CityBlueprint],monsters:world.monsters as unknown as Monster[]}))
const ctx={tick:1,city:'kalmor',rev:1,seed:'arena'}
const v:V2State={version:2,rev:0,where:{city:'kalmor',building:'kalmor.b.slagpit_arena'},pc:{fame:0,hp:{cur:20,max:20}},
  party:[{id:'ally.a',name:'甲'},{id:'ally.b',name:'乙'}],arena:{solo:9.5,ward:49.5}}
const op={op:'arena',action:'enter',line:'solo'}
test('A1 战力公式、半强与弱敌保底折算，赛前仅预告阶位与数值',()=>{
  assert.equal(winCredit({hp:10,damage:2,guard:2},40),.5)
  assert.equal(winCredit(1,100),.25)
  assert.equal(winCredit(200,100),1)
  const p=mod.preview(v,r,op,ctx)
  assert.ok(p.ok)
  const bout=mod.resolve(v,r,op,ctx)
  const b=mod.read(bout.state).active!
  const name=r.monsters.get(b.monster)!.name
  assert.ok(!p.gain.join('').includes(name))
  assert.ok(bout.hooks[0]?.text.includes(name))
  assert.equal(bout.hooks[0]?.meta?.arenaStart!=null,true)
})
test('A2 个人败北、驯伴弃权不扣胜场或名望，可立即再赛',()=>{
  const x=mod.resolve(v,r,op,ctx)
  const b=mod.read(x.state).active!
  const loss=mod.observe(x.state,r,[{k:'job',actor:'pc',meta:{arena:b.id,result:'loss'}}],ctx)
  assert.equal(mod.read(loss.state).solo,9.5)
  assert.deepEqual(loss.emit,[])
  const ward={...op,line:'ward',member:'ally.a'}
  const started=mod.resolve(loss.state,r,ward,ctx)
  const end=mod.resolve(started.state,r,{...ward,action:'forfeit'},ctx)
  assert.equal(end.verdict.ok,true)
  assert.equal(mod.read(end.state).ward,49.5)
  assert.equal(mod.preview(end.state,r,ward,ctx).ok,true)
})
test('A3 9.5 → 10.25 只发一次十胜档，重放与再跨不复发，之后每百胜重复五十档',()=>{
  const x=mod.resolve(v,r,op,ctx),s=mod.read(x.state)
  s.active!.strength=30
  s.active!.us=40
  const k={k:'kill' as const,foe:s.active!.foe,actor:'pc',initial:true,monster:s.active!.monster,tier:2,anomalies:[],zone:'arena'}
  const expected=milestones('solo',9.5,10.25)
  assert.equal(expected.length,1)
  const won=mod.observe({...x.state,arena:s},r,[k,k],ctx)
  assert.equal(mod.read(won.state).solo,10.25)
  assert.deepEqual(won.loot,expected[0]?.loot)
  assert.deepEqual(mod.observe(won.state,r,[k],ctx).loot,[])
  assert.equal(finishBout({...s,claimed:['solo.10']},r,'win').arena.pending.length,0)
  assert.deepEqual(milestones('solo',99,300).map(x=>x.wins),[100,200,300])
  assert.deepEqual(milestones('ward',199,200)[0]!.loot,milestones('ward',49,50)[0]!.loot)
})
test('A4 驯伴胜名望 +2，回城领取普通物品，无选手绑定，可交另一同伴',()=>{
  const x=mod.resolve(v,r,{...op,line:'ward',member:'ally.a'},ctx)
  const s=mod.read(x.state),b=s.active!
  b.strength=b.us
  const away=mod.observe({...x.state,arena:s,where:{city:null}},r,[{k:'job',actor:'ally.a',meta:{arena:b.id,result:'win'}}],ctx)
  assert.deepEqual(away.loot,[])
  assert.deepEqual(away.emit,[{k:'job',actor:'pc',meta:{arena:b.id,fame:2}}])
  assert.equal(mod.read(away.state).solo,9.5)
  const returned=mod.observe({...away.state,where:{city:'kalmor'}},r,[{k:'zone',from:'arena',to:'kalmor'}],ctx)
  assert.deepEqual(returned.loot,[{kind:'item',id:'itm.bell_of_pact',n:1}])
  assert.equal(r.items.get('itm.bell_of_pact')?.effects[0]?.params?.featPoints,1)
  assert.equal(r.depth.arenaMilestones.size,10)
  assert.deepEqual(mod.read(returned.state),mod.read(JSON.parse(JSON.stringify(returned.state))))
})
