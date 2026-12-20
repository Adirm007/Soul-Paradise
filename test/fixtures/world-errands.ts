import assert from 'node:assert/strict';
import { library } from '../../src/world/library.ts';
import { plan } from '../../src/world/planning.ts';
import { create, observe, resolve, type Action } from '../../src/world/simulation.ts';
import { validDeck } from '../../src/world/space.ts';

const count=Number(process.argv[2]??360),prefix=process.argv[3]??'换班之前';
assert.ok(Number.isSafeInteger(count) && count>0,'请输入正整数委托数量。');
const ways=['up','down','east','west','north','south'];
const parts=new Set<string>(),names=new Set<string>(),motives=new Set<string>(),directions=new Set<string>();
const templates=library.places.filter(p=>p.kind==='room');
let away=0,steps=0;
for (let i=0;i<count;i++) {
  const seed=prefix+i,way=ways[i%ways.length]!;
  const state=create(seed,library),start=state.at;
  const at=()=>observe(state,library);
  function apply(a:Action) {
    const result=resolve(state,a,library);
    assert.ok(result.turn,JSON.stringify({seed,way,a,reason:result.reason}));
    steps+=result.turn.path?.length??0;
  }
  const idea={template:templates[Math.floor(i/ways.length)%templates.length]!.id,name:'门店'+i,event:'auto',
    zones:[{id:'next',name:'里间'+i,from:'entry',way,style:way==='down'?'stone':'timber'}]};
  const {action,fallback}=plan(state,library,idea,true,true);
  assert.ok(action?.idea.event && !fallback,seed);
  const event=action.idea.event;
  // 对同一建筑再提一次反向委托，换人所在楼面，题目落在已选定的入口家具上。
  if (Math.floor(i/ways.length)%2) {
    const spec=library.places.find(t=>t.id===action.idea.template)!;
    const on=spec.furniture![i%spec.furniture!.length]!;
    action.idea.clues=[{on,leads:event.zone,sign:library.signs[i%library.signs.length]!.id}];
    action.idea.event={...event,on,speaker:event.zone,zone:'entry'};
    away++;
  }
  const actual=action.idea.event;
  const change=(guided=false)=>{
    const {space,errandStep}=at(),to=space.connections[0]!.to;
    if (guided) assert.equal(errandStep?.to,to,seed);
    else assert.equal(errandStep,null,seed);
    apply({type:'walk',to});
  };
  apply(action);
  apply({type:'lamp'});
  apply({type:'go',to:at().exits.find(e=>e.name===idea.name)!.id});
  const space=state.map.sites[state.at]!.space;
  assert.ok(space.decks.every(d=>validDeck(space,d)),seed);
  assert.equal(space.links[0]!.way,way,seed);
  directions.add(space.links[0]!.way);
  if (actual.speaker!=='entry') change();
  const job=at().job!;
  assert.ok(job?.inside,seed);
  assert.equal(job.inside.on,actual.on,seed);
  assert.equal(job.inside.zone,actual.zone,seed);
  assert.equal(job.inside.speaker,actual.speaker,seed);
  names.add(job.person);motives.add(job.motive);parts.add(job.inside.on);
  const front=at().space.marks.find(m=>m.role==='person')!.front.key;
  apply({type:'accept',id:job.id});
  assert.equal(at().space.foot.key,front,seed);
  const before=state.jug,other=structuredClone(state);
  const item=library.items.find(t=>t.tags.includes(job.inside!.need))!;
  const report={type:'report',id:job.id} as const;
  assert.ok(resolve(other,{...report,item:item.id},library).turn,seed);
  assert.equal(other.charges[item.id],state.charges[item.id]!-1,seed);
  change(true);
  assert.equal(at().job,null,seed);
  assert.ok(resolve(structuredClone(state),{...report,item:item.id},library).reason,seed);
  if (actual.on==='chest') apply({type:'lid',open:true});
  apply({type:'study',id:actual.on});
  const part=at().space.parts.find(p=>p.id===actual.on)!;
  assert.ok(part.near && part.clue && at().jobs.some(j=>j.id===job.id && j.ready),seed);
  change(true);apply(report);
  assert.equal(at().errandStep,null,seed);
  assert.equal(at().space.foot.key,front,seed);
  assert.equal(state.jug,before+job.reward,seed);
  assert.equal(other.jug,state.jug,seed);
  assert.ok(resolve(structuredClone(state),report,library).reason,seed);
  if (actual.speaker!=='entry') change();
  apply({type:'go',to:start});
  assert.equal(state.at,start,seed);
}
console.log({prefix,count,away,steps,parts:parts.size,names:names.size,motives:motives.size,directions:directions.size});
