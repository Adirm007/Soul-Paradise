import assert from 'node:assert/strict';
import {worldRegistry,scopedRegistry} from '../../src/world/components.ts';
import {library} from '../../src/world/library.ts';
import {create,resolve,exportStatData,worldActs,type State} from '../../src/world/simulation.ts';
import {atlas} from '../../src/world/cities/index.ts';
import {cityVisit,type WorldState} from '../../src/world/scene.ts';
import {narrativeOf} from '../../src/world/narrative-sync.ts';
import type {WorldOp,WorldRegistry} from '../../src/world/contracts.ts';

export const reg=worldRegistry();
export const presets=[...reg.cities.values()].filter(c=>!c.retired);
export function start(city='alden',more:Record<string,unknown>={},seed='初抵城门/'+city){
  const state=create(seed,library);
  send(state,{op:'begin',name:'露莎',race:'race.human',city,...more});
  return state;
}
export const stat=(state:State)=>exportStatData(state,library);
export const menu=(state:State)=>worldActs(state.v2,library);
export const command=(state:State,op:WorldOp)=>resolve(state,{type:'world_op',op},library);
export function send(state:State,op:WorldOp){
  const before=state.v2.rev,result=command(state,op);
  assert.ok(result.turn,JSON.stringify({op,before,reason:result.reason,place:state.v2.where.building??state.v2.where.district}));
  assert.equal(state.v2.rev,before+1);
  return result.turn;
}
export function decide(state:State,accept:boolean,id=narrativeOf(state.v2).pending.at(-1)?.id){
  assert.ok(id,'没有待确认记录');
  const result=resolve(state,{type:'world_confirm',id,accept},library);
  assert.ok(result.turn,JSON.stringify({accept,id,reason:result.reason}));
  const verdict=state.v2.receipt!.verdicts.at(-1)!;
  if(accept) assert.ok(verdict.ok,JSON.stringify(verdict));
  return result.turn;
}
export function cityPlan(current:WorldState,r:WorldRegistry=scopedRegistry(current)) {
  return atlas(r,cityVisit(current)!.city);
}
export function roadTo(c:ReturnType<typeof atlas>,from:string,to:string,avoidCable=false):string[]{
  const q=new Map([[from,[] as string[]]]);
  for(const [at,path] of q){
    if(at===to)return path;
    for(const road of c.roads) {
      if(avoidCable&&road.kind==='cable')continue;
      const next=road.from===at?road.to:road.to===at?road.from:null;
      if(next&&!q.has(next))q.set(next,[...path,next]);
    }
  }
  if(avoidCable)return roadTo(c,from,to,false);
  return assert.fail('没有通路 '+from+' → '+to);
}
export function go(s:State,district:string) {
  const here=cityVisit(s.v2)!;
  const path=roadTo(cityPlan(s.v2),here.district,district,true);
  if(here.owner) {
    if(here.at.y)send(s,{op:'city',action:'stairs',floor:0});
    send(s,{op:'city',action:'exit'});
  }
  for(const next of path)send(s,{op:'city',action:'go',district:next});
  assert.equal(s.v2.where.district,district);
}
export function enter(s:State,id:string) {
  const plan=cityPlan(s.v2);
  const holder=[...plan.buildings,...plan.properties].find(p=>p.id===id);
  assert.ok(holder,'未找到 '+id);
  go(s,holder.district);
  send(s,{op:'city',action:'enter',building:id});
  assert.equal(cityVisit(s.v2)?.owner,id);
}
export function outside(s:State) {
  const gate=cityPlan(s.v2).gates.find(g=>g.to==='wild')!;
  assert.ok(gate.district,'城外通道必须能定位到街区');
  go(s,gate.district);
  send(s,{op:'city',action:'cross',gate:gate.id});
  assert.ok(cityVisit(s.v2)?.outside);
  assert.ok(s.v2.where.wild);
  return gate;
}
