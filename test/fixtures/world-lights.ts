import assert from 'node:assert/strict';
import {library as generated} from './generated.ts';
import {withTravelSupplies} from './world-revisit.ts';
import {options} from '../../src/world/objects.ts';
import {plan} from '../../src/world/planning.ts';
import {sceneOf,sceneRef} from '../../src/world/scene.ts';
import {create,observe,resolve,type Action,type Interval} from '../../src/world/simulation.ts';
import {containers,position,validDeck} from '../../src/world/space.ts';

const library=withTravelSupplies(generated);
const count=Number(process.argv[2]??360),prefix=process.argv[3]??'半盏灯';
assert.ok(Number.isSafeInteger(count) && count>0,'请输入正整数场景数量。');
const ways=['up','down','north','east','south','west'];
const holders=Array.from(containers);
const templates=library.places.filter(p=>p.kind==='room');
const supplies=library.items.filter(i=>i.effects.some(e=>e.op==='shine'));
const life=(i:typeof supplies[number])=>Math.max(...i.effects.filter(e=>e.op==='shine').map(e=>e.value));
const parts=new Set(),directions=new Set(),items=new Set(),angles=new Set();
let steps=0,actions=0,moved=0,shut=0,cold=0,stillLit=0,observations=0;
const branchCounts={dark:0,lamp:0,plant:0},failures:string[]=[];
for(let i=0;i<count;i++) {
  const seed=prefix+i,state=create(seed,library),home=state.at;
  // 从同一份入野快照分三支，每一支先重读脚点，再走完全相同的边界。
  try {
    const field=structuredClone(state);
    const gate=observe(field,library).exits.find(e=>e.kind==='boundary')!;
    assert.ok(resolve(field,gate.action,library).turn);
    const ref=sceneRef(field),proposed=observe(field,library).wilderness!.action;
    assert.ok(proposed,seed);
    for (const mode of ['dark','lamp','plant'] as const) {
      const s=structuredClone(field);
      if (mode!=='dark') assert.ok(resolve(s,mode==='plant'?proposed:{type:'lamp',at:ref},library).turn);
      const cost=library.opening.plant!.item!;
      assert.equal(s.charges[cost.id],field.charges[cost.id]!-(mode==='plant'?cost.count:0));
      const resumed=JSON.parse(JSON.stringify(s)) as typeof s;
      const middle=observe(resumed,library);
      assert.deepEqual(middle,observe(s,library));
      assert.equal(middle.here.sky,'eternal');
      assert.equal(middle.here.lit,mode!=='dark');
      assert.equal(middle.frame.layout,ref.layout);
      assert.equal(middle.frame.retained,mode==='plant');
      const leave=middle.exits.find(e=>e.exit===gate.exit)!;
      assert.ok(resolve(resumed,leave.action,library).turn);
      assert.equal(!!sceneOf(resumed.map,ref.section).layout,mode==='plant');
      assert.ok(resolve(resumed,gate.action,library).turn);
      const final=observe(resumed,library);
      assert.equal(final.frame.layout===ref.layout,mode==='plant');
      assert.equal(final.frame.visit,mode==='plant'?1:2);
      assert.equal(final.here.sky,'eternal');
      assert.equal(final.here.settled,false);
      branchCounts[mode]++;
    }
  } catch (error) {failures.push(seed);console.error(seed,error);}
  const view=()=>observe(state,library);
  const commit=(a:Action,forecast?:Interval[])=>{
    const result=resolve(state,a,library,forecast);
    assert.ok(result.turn,JSON.stringify({seed,a,reason:result.reason}));
    actions++;steps+=result.turn.path?.length??0;
  };
  const cross=()=>commit({type:'walk',to:view().space.connections[0]!.to});
  const way=ways[i%ways.length]!,group=Math.floor(i/ways.length);
  const id=holders[group%holders.length]!,pair=Math.floor(group/holders.length);
  const stored=supplies[pair%supplies.length]!,hand=supplies[(pair+1)%supplies.length]!;
  const style=(i+pair)%2?'stone':'timber',name='街角小店'+i;
  const layout={furniture:[id,'counter','stool'],rules:[]};
  const sign=library.signs[(i+pair)%library.signs.length]!;
  const idea={name,template:templates[(group+i)%templates.length]!.id,layout,
    zones:[{id:'back',name:'库房'+i,style,from:'entry',way,layout,clues:[{on:id,leads:'entry',sign:sign.id}]}]};
  const proposal=plan(state,library,idea,true);
  assert.ok(proposal.action && !proposal.fallback,seed);
  commit(proposal.action);
  const to=view().exits.find(e=>e.name===name)!.id,place=state.map.sites[to]!;
  commit({type:'go',to});
  assert.equal(view().here.lit,false,seed);
  commit({type:'use',id:hand.id});
  const atDoor=view().here.roomLight!;
  assert.equal(atDoor.remaining,life(hand));
  assert.equal(position(atDoor.at),view().space.foot.key);
  directions.add(view().space.connections[0]!.way);
  cross();
  assert.equal(view().here.source,null);
  commit({type:'lamp'});
  if (id==='chest') commit({type:'lid',open:true});
  commit({type:'store',item:stored.id,id});
  commit({type:'study',id});
  const part=()=>view().space.parts.find(p=>p.id===id)!;
  assert.ok(part().clue?.includes(sign.text) && part().near);
  cross();
  assert.deepEqual(view().here.roomLight,atDoor);
  const option=view().errands.find(p=>p.action.event.on===id && p.action.event.zone==='back');
  assert.ok(option?.ready,seed);
  commit(option.action);
  const job=view().job!;
  commit({type:'accept',id:job.id});
  cross();
  const stock={...state.charges};
  commit({type:'kindle',from:to,zone:'back',item:stored.id,id});
  assert.deepEqual(state.charges,stock);
  assert.equal(state.charges[hand.id],hand.charges-1);
  assert.equal(state.charges[stored.id],stored.charges-1);
  assert.equal(view().deposits.length,0);
  assert.ok(part().near && part().clue?.includes(sign.text));
  const before=view().here.roomLight!;
  assert.equal(before.remaining,life(stored));assert.equal(before.on,id);
  if (id==='chest') {commit({type:'lid',open:false});shut++;}
  const angle=[37,121,251,312][(Math.floor(pair/supplies.length)+i)%4]!;
  const tile=options(place.space,id,angle)[0];
  assert.ok(tile,seed+' 没有可移动的落点');
  commit({type:'arrange',id,x:tile.x,y:tile.y,angle});
  assert.ok(place.space.decks.every(d=>validDeck(place.space,d)));
  commit({type:'lamp'});
  const local=view().here.roomLight!;
  assert.notDeepEqual(local.at,before.at);
  assert.deepEqual({...local,at:before.at},before);
  assert.ok(part().angle===angle);
  parts.add(id);angles.add(angle);items.add(stored.id);moved++;
  cross();
  assert.equal(view().here.roomLight?.item,hand.id);
  commit({type:'report',id:job.id});
  const paid=state.jug;
  commit({type:'go',to:home});
  assert.equal(view().here.roomLight,null);
  commit({type:'go',to});
  assert.equal(view().here.lit,life(hand)>2);
  assert.ok(view().jobs.some(j=>j.id===job.id && j.paid));
  cross();
  let left=Math.max(0,life(stored)-2);
  if (left) stillLit++;else cold++;
  while (left) {
    assert.deepEqual(view().here.roomLight,{...local,remaining:left});
    const forecast:Interval[]=[];
    commit({type:'rest'},forecast);
    assert.equal(forecast[0]!.roomLeft,left--);
    assert.equal(forecast[0]!.source,'room');
    observations++;
  }
  assert.equal(view().here.source,null);
  assert.deepEqual(view().space.parts,[]);
  assert.equal(state.jug,paid);
  assert.equal(state.fuel,library.opening.lampLife);
  commit({type:'lamp'});
  if (id==='chest') commit({type:'lid',open:true});
  assert.ok(part().clue?.includes(sign.text));
  assert.deepEqual(part().contents,{});
  assert.equal(part().angle,angle);
}
if (count>=ways.length*holders.length*supplies.length) {
  assert.equal(directions.size,ways.length);assert.equal(parts.size,holders.length);
  assert.equal(items.size,supplies.length);
}
console.log({prefix,count,branchCounts,failures,actions,steps,directions:directions.size,containers:parts.size,items:items.size,
  angles:[...angles],moved,shut,cold,stillLit,observations});
assert.deepEqual(failures,[],'三支重访失败种子');
