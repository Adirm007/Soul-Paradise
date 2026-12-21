import test from 'node:test';
import assert from 'node:assert/strict';
import { create, resolve, exportStatData } from '../src/world/simulation.ts';
import { library } from '../src/world/library.ts';
import { worldRegistry } from '../src/world/components.ts';
import { depthModules, materialize } from '../src/world/depth-bus.ts';
import { legacyGear, forgeModule, gearStats } from '../src/world/forge.ts';
import { commissionsModule } from '../src/world/commissions.ts';
import { WorldGame } from '../src/world/game.ts';

const r=worldRegistry();
const bytes=(x:unknown)=>Buffer.byteLength(JSON.stringify(x));
test('C1 旧 V2 无任何新字段，懒读和投影不改档，武器保持旧数值',()=>{
  const old=create('before',library);
  const v=old.v2;
  delete v.depthVersion;
  for(const m of depthModules) delete v[m.key];
  v.pack.weapons.push({id:'wpn.sabre',loaded:0,damp:false,ammo:{}});
  const copy=structuredClone(v);
  assert.equal(new Set(depthModules.map(m=>m.key)).size,13);
  for(const m of depthModules) {
    assert.ok(m.read(v));
    assert.ok(m.project(v,r));
  }
  assert.deepEqual(forgeModule.read(v).gear,{});
  const blade=legacyGear(v.pack.weapons.at(-1)!);
  assert.deepEqual(gearStats(r,blade).dmg,r.weapons.get(blade.base)!.damage);
  assert.equal(gearStats(r,blade).hit,0);
  exportStatData(old,library);
  assert.deepEqual(v,copy);
  resolve(old,{type:'world_op',op:{op:'begin',city:'alden'}},library);
  old.v2.pack.weapons=[{id:'wpn.sabre',loaded:0,damp:false,ammo:{}}];
  old.v2.arms={...old.v2.arms,wear:{'wpn.sabre':5}};
  const first=resolve(old,{type:'world_op',op:{op:'equip',weapon:'wpn.sabre'}},library);
  assert.ok('turn' in first);
  const uid=old.v2.pack.weapons[0]!.uid!;
  const migrated=forgeModule.read(old.v2).gear[uid]!;
  assert.equal(migrated.origin.kind,'legacy');
  assert.equal(migrated.wear,5);
  assert.deepEqual(gearStats(r,migrated).dmg,r.weapons.get(migrated.base)!.damage);
});
test('C2 十三片读档、独立实例种子、品质暗龄与投影预算',()=>{
  const s=create('roundtrip',library);
  const result=resolve(s,{type:'world_op',op:{op:'begin',city:'alden',race:'race.human',
    avatar:'traveler_m2',affinity:['cooking','metallurgy','trade']}},library);
  assert.ok('turn' in result,JSON.stringify(result));
  const ctx={seed:s.seed,rev:s.v2.rev,tick:s.v2.tick,city:'alden'};
  const gear={kind:'gear',slot:'weapon',darkAge:3,score:50} as const;
  const v=materialize(s.v2,r,[gear,gear,{kind:'item',id:'itm.specimen_raw.mon.stonehorn',n:1,q:3,darkAge:5}],ctx);
  Object.assign(s.v2,v);
  const items=Object.values(forgeModule.read(v).gear).filter(g=>g.origin.kind==='loot');
  assert.equal(new Set(items.map(g=>g.uid)).size,2);
  assert.ok(s.v2.pack.items.some(x=>x.darkAge===5&&x.q===3));
  for(const m of depthModules) s.v2[m.key]=m.read(s.v2);
  const c=commissionsModule.read(s.v2);
  for(let i=0;i<100;i++) {
    const id='cm.'+i;
    c.orders[id]={id,city:'alden',org:'jobboard',title:'工会合同 '+i,d:10,family:'fam.cull',pay:1000,
      goal:5,progress:0,due:300,acceptedAt:0};
  }
  s.v2.commissions=c;
  const copy=JSON.parse(JSON.stringify(s));
  for(const m of depthModules) assert.deepEqual(m.read(copy.v2),m.read(s.v2),m.key);
  const stat=exportStatData(copy,library);
  assert.equal(stat.pc.avatar,'traveler_m2');
  assert.ok(bytes(stat.depth)<=4096);
  assert.ok(bytes(stat)<=24576);
});
test('C3 同批世界动作单条拒绝不影响其他结算',()=>{
  const s=create('partial',library);
  resolve(s,{type:'world_op',op:{op:'begin',city:'alden'}},library);
  const from=s.v2.tick;
  const result=resolve(s,{type:'world_reply',ops:[{op:'avatar',avatar:'traveler_f3'},
    {op:'forge',action:'temper',uid:'missing'},{op:'time',minutes:30}],
    prose:'星灯升起。',issues:[],found:true,opsHash:'xx',textHash:'xx'},library);
  assert.ok('turn' in result,JSON.stringify(result));
  assert.deepEqual(s.v2.receipt!.verdicts.map(x=>x.ok),[true,false,true]);
  assert.equal(s.v2.tick,from+1);
  assert.equal(s.v2.pc.avatar,'traveler_f3');
});
test('C4 真实开局、面板预览和换装零模型调用，预览不写账',async t=>{
  const game=new WorldGame(':memory:',{seed:'preview'});
  t.after(()=>game.close());
  const story=t.mock.method(game as unknown as {tell:()=>Promise<never>},'tell',async()=>assert.fail('unexpected story request'));
  const model=t.mock.method(globalThis,'fetch',async()=>assert.fail('unexpected model request'));
  const ref={saveId:'depth',branchId:'main'};
  game.open(ref);
  const snap=game.act({...ref,expectedVersion:0,actionId:'begin',
    action:{type:'world_op',op:{op:'begin',city:'alden',race:'race.human',avatar:'traveler_f1',affinity:['cooking']}}});
  assert.equal(snap.depthView.avatar,'traveler_f1');
  assert.deepEqual(snap.depthView.affinity,['cooking']);
  const entries=Object.values(snap.depthView.panels);
  assert.equal(entries.length,6);
  for(const button of entries.flat()) {
    assert.ok(button.detail.length);
    const response=await game.handle({...ref,op:'depthPreview',depthOp:button.op});
    assert.deepEqual(response,{preview:button.preview,detail:button.detail});
  }
  assert.equal(game.open(ref).state.version,1);
  const changed=game.act({...ref,expectedVersion:1,actionId:'switch',
    action:{type:'world_op',op:{op:'avatar',avatar:'traveler_m3'}}});
  assert.equal(changed.statData.pc.avatar,'traveler_m3');
  assert.equal(changed.statData.time.tick,snap.statData.time.tick);
  assert.equal(story.mock.callCount(),0);
  assert.equal(model.mock.callCount(),0);
});
