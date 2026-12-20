import assert from 'node:assert/strict';
import { buildWorldRegistry, scopedRegistry } from '../../src/world/components.ts';
import { type DomainResolver, type WorldOp, type V2State } from '../../src/world/contracts.ts';
import { library } from '../../src/world/library.ts';
import { newWorldState } from '../../src/world/scene.ts';
import { resolveS4 } from '../../src/world/cities/index.ts';
import { create, resolve, exportStatData, type State } from '../../src/world/simulation.ts';

export const reg=buildWorldRegistry();
export function turn(fn:DomainResolver,state:V2State,op:WorldOp,tick=14,seed='风里有回声',ok=true) {
  const result=fn(state,reg,op,{tick,rev:state.rev+1,seed});
  assert.equal(result.verdict.ok,ok,JSON.stringify([op,result.verdict]));
  if (!ok) assert.deepEqual(result.state,state,'拒绝时不可改账');
  return result;
}
export function traveler(city='alden') {
  const s=newWorldState(library);
  s.pc.race='race.human';
  s.pc.name='罗娜';
  s.pack.zhan=2_000_000;
  s.pack.jug.stored=500;
  s.pack.lamp={kind:'itm.lamp',lit:false,oilTicks:24};
  return turn(resolveS4,s,{op:'city',action:'start',city}).state as typeof s;
}
export function start(city='alden',extra:Record<string,unknown>={},seed='临海码头') {
  const s=create(seed,library);
  run(s,{op:'begin',city,race:'race.human',...extra});
  return s;
}
export function run(s:State,op:WorldOp,accept=true) {
  const r=resolve(s,{type:'world_op',op},library);
  assert.ok(r.turn,JSON.stringify([op,r.reason]));
  const pending=exportStatData(s,library).pending;
  if (pending.length && accept) {
    const c=resolve(s,{type:'world_confirm',id:pending.at(-1)!.id,accept:true},library);
    assert.ok(c.turn,JSON.stringify([op,c.reason]));
    assert.ok(s.v2.receipt?.verdicts.some(v=>v.ok),JSON.stringify([op,s.v2.receipt]));
  }
  return s.v2;
}
export function view(s:State) {
  return exportStatData(s,library,scopedRegistry(s.v2));
}
