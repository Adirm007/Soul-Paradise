import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorldGame } from './fixtures/generated.ts';
import { library } from './fixtures/generated.ts';
import type { Action } from '../src/world/simulation.ts';
import { position, cell, firstSpace, validDeck } from '../src/world/space.ts';
import { options } from '../src/world/objects.ts';
import { occupied } from '../src/furniture.ts';

const ref={saveId:'solo',branchId:'main'};
function start(g:WorldGame) {
  const read=()=>g.open(ref);
  function act(action:Action) {
    const expectedVersion=read().state.version;
    const result=g.act({...ref,expectedVersion,actionId:'a'+expectedVersion,action});
    assert.ok(result.result.ok,JSON.stringify([result.result,action]));
    return result;
  }
  const prompt=async()=>{
    const expectedVersion=read().state.version;
    const value=await g.handle({...ref,expectedVersion,op:'tell',mode:'tavern',requestId:'p'+expectedVersion,prompt:'我眼前有什么？'});
    assert.ok('prompt' in value);
    return value.prompt;
  };
  return {act,read,prompt};
}

test('室内楼梯、通廊都不会平白透进日光。途中熄灯只认来路，点亮或原路退回均可',async t=>{
  for (const [name,way] of [['纸张仓库','up'],['修表铺','down'],['布料店','west']] as const) {
    const g=new WorldGame(':memory:',{seed:'暗路'+way});
    t.after(()=>g.close());
    const {read,act,prompt}=start(g);
    const hidden='隔间'+way,zone='hidden-'+way;
    const plan=g.plan(ref,read().state.version,{name,template:library.places.find(r=>r.kind==='room')!.id,
      zones:[{id:zone,name:hidden,from:'entry',way,style:'stone'}]});
    assert.ok(plan.action && !plan.fallback);
    const added=act(plan.action);
    const to=added.scene.exits.find(e=>e.name===name)!.id;
    act({type:'lamp'});
    const room=act({type:'go',to});
    const path=room.scene.space.links[0]!.path;
    act({type:'walk',to:position(path[4]!)});
    const dark=act({type:'lamp'});
    const {space,here}=dark.scene;
    assert.equal(here.source,null);
    assert.equal(here.canSpawn,false);
    assert.deepEqual(space.connections.map(c=>c.name),[name]);
    for (const text of [JSON.stringify(space),await prompt()]) {
      for (const term of [zone,hidden,'高柜','lampLife',library.creatures[0]!.name]) assert.ok(!text.includes(term),term);
    }
    const trial=g.preview({...ref,expectedVersion:dark.state.version,action:{type:'walk',to:position(path.at(-1)!)}});
    assert.equal(trial.reason,'unreachable');
    assert.deepEqual(g.open(ref).scene, dark.scene);
    const back=g.branch(ref,dark.state.version,'back');
    const returned=g.act({...ref,branchId:'back',expectedVersion:back.state.version,actionId:'step',
      action:{type:'walk',to:space.connections[0]!.to}});
    assert.ok(returned.result.ok);
    assert.equal(returned.scene.space.name,name);
    assert.equal(returned.scene.here.lit,false);
    const lit=act({type:'lamp'});
    assert.ok((await prompt()).includes(hidden));
    assert.equal(lit.scene.here.source,'lamp');
    assert.equal(act({type:'walk',to:position(path.at(-1)!)}).scene.space.name,hidden);
    const exit=act({type:'lamp'}).scene.space.connections[0]!;
    assert.equal(act({type:'walk',to:exit.to}).scene.space.connections[0]!.name,hidden);
  }
});

test('屋中有来客时，直放或斜放都不能把实体叠到人身上。可选落点和落地复核一致',()=>{
  for (const seed of ['木头','铃声','红漆']) {
    const space=firstSpace(seed,seed,'room',['stool','basket','barrel']);
    const deck=space.decks[0]!;
    const item=deck.layout.items.find(i=>i.id==='stool')!;
    const slots=options(space,item.id,0);
    const candidate=slots.find(x=>x.x!==4 && x.y!==6 && x.y!==0)!;
    const at=cell(deck,candidate.x,candidate.y);
    deck.marks=[{...at,front:cell(deck,...candidate.front),role:'person',name:'路人',art:'sentry'}];
    assert.ok(validDeck(space,deck));
    for (const angle of [0,37,180]) for (const p of options(space,item.id,angle)) {
      assert.ok(!occupied({id:item.id,x:p.x,y:p.y,angle}).some(([x,z])=>x===candidate.x && z===candidate.y),
        '家具压住了来客 '+seed+' '+angle);
    }
    Object.assign(item,{x:candidate.x,y:candidate.y,facing:'south'});
    assert.equal(validDeck(space,deck),false);
  }
});

test('暗处只给脚边和已经来过的退路。不能点远处空格试探人、敌人和家具的位置',async t=>{
  for(const seed of ['洞口','店面','煤灰']) {
    const g=new WorldGame(':memory:',{seed});
    t.after(()=>g.close());
    const {read,act}=start(g);
    const before=read(),home=before.scene.here;
    assert.ok(!Object.hasOwn(before.scene.job!,'subject'));
    const room=before.scene.exits.find(x=>x.settled && library.places.some(p=>p.kind==='room' && x.name.endsWith(p.name)))!;
    for (const exit of [room,before.scene.exits.find(x=>!x.settled)!]) {
      const dark=act({type:'go',to:exit.id});
      assert.equal(dark.scene.here.lit,false);
      const sp=dark.scene.space;
      assert.deepEqual(new Set(sp.tiles.map(t=>t.key)),new Set([sp.foot.key,...sp.adjacent.map(t=>t.key)]));
      const lit=act({type:'lamp'});
      const far=lit.scene.space.tiles.find(p=>!sp.tiles.some(q=>q.key===p.key))!;
      const dim=act({type:'lamp'});
      const move={type:'walk' as const,to:far.key};
      assert.equal(g.preview({...ref,expectedVersion:dim.state.version,action:move}).reason,'unreachable');
      assert.deepEqual(read().scene,dim.scene);
      act({type:'walk',to:sp.adjacent[0]!.key});
      assert.equal(act({type:'go',to:home.id}).scene.here.id,home.id);
    }
  }
});
