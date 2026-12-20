import {checkStep} from './fixtures/world-space.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WorldGame } from './fixtures/generated.ts';
import { library } from './fixtures/generated.ts';
import type { Action } from '../src/world/simulation.ts';
import { addPerson, anchor, assemble, firstSpace, spatial, validDeck, walk } from '../src/world/space.ts';

const ref={saveId:'solo',branchId:'main'};
const idea={
  template:library.places.find(p=>p.kind==='room')!.id,name:'钟表维修铺',
  layout:{furniture:['counter','stool','cupboard'],rules:[]},
  zones:[
    {id:'roof',name:'晾晒台',from:'entry',way:'up',style:'terrace'},
    {id:'storage',name:'零件库',from:'entry',way:'down',style:'stone',
      layout:{furniture:['counter','chest','crate'],rules:[{item:'chest',relation:'leftOf',target:'crate'}]}},
    {id:'office',name:'收件室',from:'entry',way:'east',style:'timber'},
  ],
};
function start(game:WorldGame) {
  const current=()=>game.open(ref);
  const play=(action:Action)=>{
    const v=current().state.version;
    const result=game.act({...ref,expectedVersion:v,actionId:'a'+v,action});
    assert.ok(result.result.ok,JSON.stringify([action,result.result]));
    return result;
  };
  const proposal=game.plan(ref,current().state.version,idea);
  assert.ok(proposal.action && !proposal.fallback);
  const view=play(proposal.action);
  const id=view.scene.exits.find(e=>e.name===idea.name)!.id;
  play({type:'lamp'});
  play({type:'go',to:id});
  return {current,play};
}

test('楼上、楼下和东侧来自同一份语义提案。逐级走完全程可原路折返，水平和垂直位置同时存档',t=>{
  const game=new WorldGame(':memory:',{seed:'积木'});
  t.after(()=>game.close());
  const {current,play}=start(game);
  const beginning=current(),first=beginning.scene.space;
  assert.equal(first.name,idea.name);
  assert.deepEqual(first.connections.map(c=>c.way).sort(),['down','east','up']);
  for (const target of idea.zones) {
    const link=current().scene.space.connections.find(c=>c.way===target.way)!;
    const preview=game.preview({...ref,expectedVersion:current().state.version,action:{type:'walk',to:link.to}});
    assert.ok('after' in preview && preview.turn.path);
    const path=preview.turn.path;
    assert.ok(path.length>=6);
    const heights=new Set<number>();
    for (const p of path) {
      const before=current().scene.space.foot;
      heights.add(before.y);
      const next=play({type:'walk',to:p.key}).scene.space;
      checkStep(p,before,current().scene.space.links);
      assert.ok(Math.abs(p.y-before.y)<=1);
      assert.equal(next.foot.key,p.key);
      heights.add(next.foot.y);
    }
    const arrived=current().scene.space;
    assert.equal(arrived.name,target.name);
    const floor=target.way==='east'?0:target.way==='up'?1:-1;
    assert.equal(arrived.floor,floor);
    assert.equal(heights.size,floor?21:1);
    assert.ok(arrived.facts.includes(target.name));
    const back=arrived.connections.find(c=>c.name===idea.name)!;
    play({type:'walk',to:back.to});
    assert.equal(current().scene.space.name,idea.name);
  }
  assert.equal(current().state.ticks,beginning.state.ticks);
  assert.equal(current().state.fuel,beginning.state.fuel);
});

test('不接模型也有高处、地下和通廊。只能从出入口换地点，途中和楼上不能替街上的人做决定',t=>{
  const shapes=new Set<string>(),materials=new Set<string>();
  for (let i=0;i<16;i++) {
    const game=new WorldGame(':memory:',{seed:'首日'+i});
    t.after(()=>game.close());
    const {scene}=game.open(ref);
    const {space}=scene;
    assert.ok(space.connections.some(c=>c.way==='up') && space.connections.some(c=>c.way==='down'));
    assert.ok(space.connections.some(c=>['east','west','north','south'].includes(c.way)));
    shapes.add(space.connections.map(c=>c.way+' '+c.side).join('/'));
    const {to}=space.connections.find(c=>c.way==='up')!;
    const up=game.act({...ref,action:{type:'walk',to},expectedVersion:0,actionId:'climb'});
    assert.ok(up.result.ok);
    materials.add(up.scene.space.deck!.style);
    assert.equal(up.scene.space.floor,1);
    assert.deepEqual(up.scene.exits,[]);
    assert.equal(up.scene.job,null);
    assert.equal(up.scene.here.detail,null);
    for (const action of [{type:'go',to:scene.exits[0]!.id},{type:'accept',id:scene.job!.id},
      {type:'walk',to:space.foot.key}] as const) {
      const trial=game.preview({...ref,expectedVersion:1,action});
      assert.ok('reason' in trial);
      assert.deepEqual(game.open(ref).state,up.state);
    }
    const back=up.scene.space.connections.find(c=>c.way==='down')!;
    const returned=game.act({...ref,action:{type:'walk',to:back.to},expectedVersion:1,actionId:'descend'});
    assert.deepEqual(returned.scene.job,scene.job);
    assert.deepEqual(returned.scene.exits,scene.exits);
  }
  assert.ok(shapes.size>6 && materials.size>=2);
});

test('沉浸交互按实体正面寻路。箱内线索在本层打开后才可认出，转存物品不增加总数，重访仍在原位',t=>{
  const game=new WorldGame(':memory:',{seed:'取证'});
  t.after(()=>game.close());
  const read=()=>game.open(ref);
  const run=(action:Action)=>{
    const v=read().state.version;
    const result=game.act({...ref,expectedVersion:v,actionId:'op'+v,action});
    assert.ok(result.result.ok,JSON.stringify(result.result));
    return result;
  };
  const downstairs=idea.zones[1]!;
  const proposal=game.plan(ref,read().state.version,{...idea,zones:[{...downstairs,
    layout:{furniture:['chest','barrel','basket'],rules:[],facing:{chest:'east'}},
    clues:[{on:'chest',sign:library.signs[0]!.id,leads:'entry'}]}]});
  assert.ok(proposal.action && !proposal.fallback);
  const next=run(proposal.action).scene.exits.find(e=>e.name===idea.name)!;
  run({type:'lamp'});
  const cellar=run({type:'go',to:next.id}).scene.space.connections[0]!;
  const room=run({type:'walk',to:cellar.to});
  assert.ok(!room.scene.space.facts.includes(library.signs[0]!.text));
  assert.deepEqual(game.preview({...ref,expectedVersion:room.state.version,action:{type:'study',id:'chest'}}),{reason:'closed'});
  assert.deepEqual(read().scene,room.scene);
  const open=run({type:'lid',open:true});
  const box=open.scene.space.parts.find(p=>p.id==='chest')!;
  assert.ok(box.near && box.front.key===open.scene.space.foot.key);
  assert.equal(box.face,'东');
  const seen=run({type:'study',id:'chest'});
  assert.ok(seen.scene.space.facts.includes(library.signs[0]!.text));
  assert.ok(seen.steps.at(-1)!.text.includes(idea.name));
  const item=seen.items[0]!;
  const stored=run({type:'store',id:'chest',item:item.id});
  assert.equal(stored.items[0]!.charges,item.charges-1);
  run({type:'walk',to:room.scene.space.connections[0]!.to});
  assert.equal(read().scene.space.parts.some(p=>p.id==='chest'),false);
  const again=run({type:'walk',to:cellar.to});
  assert.equal(again.scene.space.parts.find(p=>p.id==='chest')!.contents[item.id],1);
  assert.equal(run({type:'take',id:'chest',item:item.id}).items[0]!.charges,item.charges);
  const before=read();
  assert.equal(game.preview({...ref,expectedVersion:before.state.version,action:{type:'take',id:'chest',item:item.id}}).reason,'empty');
  assert.deepEqual(read(),before);
});

test('旧楼来了委托人，原设备与家具留在原地，仍可逐一走近再原路返回',()=>{
  for (const [seed,way,on] of [['铁架','up','basket'],['藤筐','west','chest']] as const) {
    const space=firstSpace(seed,'礼品店','room',['counter','stool','barrel']);
    assert.ok(assemble(space,seed,[{id:'stock',name:'包装间',from:'entry',way,style:'timber',
      layout:{furniture:['cupboard','cot',on],rules:[]}}],{furniture:['counter','stool','barrel'],rules:[]}));
    assert.ok(anchor(space,seed,[{role:'device',name:'台秤',art:'light'}],undefined,'stock'));
    assert.ok(walk(space,spatial(space,true).connections[0]!.to,true));
    const before=structuredClone(space);
    assert.ok(addPerson(space,seed,'stock',{name:'米娅',art:'flax-pack'}));
    const arrival=space.decks[1]!.marks!.at(-1)!;
    assert.equal(arrival.role,'person');
    assert.equal(arrival.name,'米娅');
    const view=spatial(space,true);
    const occupied=structuredClone(before);
    assert.ok(walk(occupied,view.marks.find(m=>m.role==='person')!.key,true));
    const foot=structuredClone(occupied.foot);
    assert.ok(addPerson(occupied,seed,'stock',{name:'米娅',art:'flax-pack'}));
    assert.deepEqual(occupied.foot,foot);
    assert.ok(validDeck(occupied,occupied.decks[1]!));
    before.decks[1]!.marks!.push(structuredClone(arrival));
    assert.deepEqual(space,before);
    for (const deck of ['stock','entry','unknown']) {
      assert.equal(addPerson(space,seed,deck,{name:'诺亚',art:'pine-pack'}),false);
      assert.deepEqual(space,before);
    }
    assert.equal(view.marks.length,2);
    for (const m of view.marks) assert.ok(!view.tiles.some(t=>t.key===m.key));
    for (const m of [...view.marks,...view.parts])
      if (spatial(space,true).foot.key!==m.front.key) assert.ok(walk(space,m.front.key,true));
    assert.ok(walk(space,view.connections[0]!.to,true));
    assert.equal(spatial(space,true).deck?.id,'entry');
  }
});

test('旧楼的过道仅供通行，放不下委托人时整份现场保持原样',()=>{
  const space=firstSpace('窄巷','修理铺','room',['cot','counter','screen','cupboard','chest']);
  const deck=space.decks[0]!;
  deck.layout.items=[
    {id:'cot',x:0,y:2,angle:195},{id:'counter',x:2.5,y:2,angle:285},
    {id:'screen',x:5,y:2,angle:90},{id:'chest',x:5,y:4,angle:90},
    {id:'cupboard',x:7,y:2,angle:105},
  ];
  assert.ok(validDeck(space,deck));
  const before=structuredClone(space);
  assert.equal(addPerson(space,'窄巷','entry',{name:'诺亚',art:'pine-pack'}),false);
  assert.deepEqual(space,before);
});

test('人、设备、场景地标共享遮挡与落点。靠近可达，点击实体本身不会穿过，熄灯后不提前画出事件',t=>{
  const kit=structuredClone(library);
  kit.density={foes:100,devices:100};
  const game=new WorldGame(':memory:',{kit,seed:'街区'});
  t.after(()=>game.close());
  const start=game.open(ref);
  const street=start.scene.space.marks;
  assert.ok(street.some(m=>m.name===start.scene.job!.person) && street.some(m=>m.role==='landmark'));
  for (const m of street) {
    assert.ok(start.scene.space.facts.includes(m.name));
    assert.ok(!start.scene.space.tiles.some(p=>p.key===m.key));
    assert.ok(start.scene.space.tiles.some(p=>p.key===m.front.key));
  }
  const road=start.scene.exits.find(x=>!x.settled)!;
  const away=game.act({...ref,actionId:'go',expectedVersion:0,action:{type:'go',to:road.id}});
  assert.deepEqual(away.scene.space.marks,[]);
  const view=game.act({...ref,actionId:'light',expectedVersion:1,action:{type:'lamp'}});
  assert.ok(view.scene.space.marks.some(m=>m.name===view.scene.trouble!.name));
  const beast=view.scene.space.marks.find(m=>m.name===view.scene.trouble!.foe!.name)!;
  assert.ok(beast);
  assert.equal(game.preview({...ref,expectedVersion:2,action:{type:'walk',to:beast.key}}).reason,'unreachable');
});

test('对峙的九格都在现场。脚下、敌人、障碍和残魂按同一组落点重访',async t=>{
  for (const seed of ['青石','残枝','老车站','碎陶片']) {
    const kit=structuredClone(library);
    kit.density={foes:100,devices:100};
    const g=new WorldGame(':memory:',{seed,kit});
    t.after(()=>g.close());
    let view=g.open(ref);
    const doIt=(action:Action)=>{
      const expectedVersion=view.state.version;
      const result=g.act({...ref,action,actionId:'step'+expectedVersion,expectedVersion});
      assert.ok(result.result.ok,JSON.stringify(result.result));view=result;
      return view.scene;
    };
    const wild=view.scene.exits.find(e=>!e.settled)!;
    doIt({type:'lamp'});
    const mark=doIt({type:'go',to:wild.id}).space.marks.find(m=>m.role==='foe')!;
    const start=doIt({type:'fight',move:'enter'});
    const foe=start.trouble!.foe!;
    assert.equal(foe.board.length,9);
    assert.equal(foe.board[foe.cell]!.key,mark.key);
    assert.equal(foe.board[foe.position]!.key,start.space.foot.key);
    assert.deepEqual(foe.board.filter(p=>!start.space.tiles.some(c=>c.key===p.key)).map(t=>t.key),[mark.key]);
    const moved=doIt({type:'fight',move:'step',cell:6});
    assert.equal(moved.space.foot.key,foe.board[6]!.key);
    const page=await g.handle({...ref,op:'tell',mode:'local',requestId:'view',expectedVersion:view.state.version});
    assert.ok('page' in page && page.page.text.includes('你在第 7 格') && page.page.text.includes(moved.space.location));
    while (view.scene.trouble?.foe?.phase==='active') doIt({type:'fight',move:view.state.stamina<2?'guard':'pulse'});
    assert.equal(view.scene.trouble?.foe?.phase,'won');
    assert.ok(!view.scene.space.marks.some(m=>m.role==='foe'));
    assert.ok(!view.scene.space.facts.includes(mark.name));
    assert.ok(view.scene.space.tiles.some(t=>t.key===mark.key));
    doIt({type:'claim'});
    assert.equal(view.scene.space.foot.key,mark.key);
  }
});

test('接下委托先走到本人面前，处理设施也确实走到操作面，整条路线不穿过实体',t=>{
  for(const seed of ['石堆','高原','风口']) {
    const kit=structuredClone(library);kit.density={foes:0,devices:100};
    const g=new WorldGame(':memory:',{seed,kit});
    t.after(()=>g.close());
    let view=g.open(ref);
    function play(action:Action) {
      const prev=view.scene.space;
      const v=view.state.version;
      const request={...ref,action,expectedVersion:v,actionId:'a'+v};
      const trial=g.preview(request);
      assert.deepEqual(g.open(ref).scene,view.scene);
      const next=g.act(request);
      assert.ok(next.result.ok && 'after' in trial);
      assert.deepEqual(next.steps.at(-1)?.path,trial.turn.path);
      for (const p of trial.turn.path??[]) assert.ok(prev.tiles.some(tile=>p.key===tile.key));
      view=next;
    }
    const worker=view.scene.space.marks.find(m=>m.role==='person')!;
    play({type:'accept',id:view.scene.job!.id});
    assert.equal(view.scene.space.foot.key,worker.front.key);
    play({type:'lamp'});
    play({type:'go',to:view.scene.exits.find(e=>!e.settled)!.id});
    const mark=view.scene.space.marks.find(m=>m.role==='device')!;
    play({type:'use',id:view.items.find(i=>i.tags.includes(view.scene.trouble!.need!))!.id});
    assert.ok(view.scene.trouble!.active);
    assert.equal(view.scene.space.foot.key,mark.front.key);
    assert.equal(view.state.ticks,1);
  }
});

test('城门和野路的出口都在能站立的边沿。走出去先到路口，回来仍从对应方向进门',t=>{
  for(const seed of ['城墙','积木','窄街','低地','半夜的路','街区']) {
    const g=new WorldGame(':memory:',{seed});
    t.after(()=>g.close());
    let v=g.open(ref);
    const start=v.scene.here.id;
    const run=(action:Action)=>{
      const n=v.state.version;
      const next=g.act({...ref,action,actionId:'road'+n,expectedVersion:n});
      assert.ok(next.result.ok,JSON.stringify(next.result));
      v=next;
    };
    run({type:'lamp'});
    for (const exit of v.scene.exits) {
      const from=v.scene.space.foot;
      assert.ok(exit.gate && v.scene.space.tiles.some(p=>p.key===exit.gate.key));
      const deck=v.scene.space.deck!;
      if (exit.side==='east'||exit.side==='west') assert.equal(exit.gate.x-deck.x,exit.side==='east'?deck.halfWidth:-deck.halfWidth);
      else assert.equal(exit.gate.z-deck.z,exit.side==='south'?deck.halfDepth:-deck.halfDepth);
      assert.ok(v.scene.space.links.every(l=>l.path.every(p=>[p.x,p.y,p.z].join(',')!==exit.gate.key)),
        '去另一处的门不能和楼梯或通廊占同一个出口');
      const edge=v.scene.frame.edges.find(e=>e.id===exit.exit)!;
      run(exit.action);
      const receipt=v.steps.at(-1)!,path=receipt.path??[];
      if (exit.kind==='street') {
        // 宽街可以从旁边一列并入。过缝的最后两步必须是这条街在两边的真实落点。
        const key=({x,y,z}:{x:number,y:number,z:number})=>[x,y,z].join(',');
        assert.equal(receipt.scenePath?.[path.length-1]?.key,key(edge.seam));
        assert.equal(receipt.scenePath?.[path.length]?.key,key(edge.across!));
      }
      else assert.equal(path.at(-1)?.key??from.key,exit.gate.key);
      const back=v.scene.exits.find(e=>e.id===start && e.exit===exit.exit)!;
      assert.equal(v.scene.space.foot.key,back.gate.key);
      run(back.action);
      assert.equal(v.scene.space.foot.key,exit.gate.key);
      if (!v.state.on) run({type:'lamp'});
    }
  }
});
