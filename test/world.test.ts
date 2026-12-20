import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectLayout } from '../src/furniture.ts';
import { generateMap } from '../src/world/map.ts';
import { library } from './fixtures/generated.ts';

test('整张地图按种子生成。换掉地点词库仍有出城、返程、可进的屋和不同的岔路',()=>{
  const graphs=new Set<string>();
  let rooms=0, fallback=0;
  for(let i=0;i<100;i++) {
    const seed='换地图-'+i;
    const kit=structuredClone(library);
    kit.places.forEach((part,j)=>{part.id='p-'+j;part.name='测试场地'+j;});
    const map=generateMap(seed,kit);
    assert.deepEqual(generateMap(seed,kit),map);
    const {start,sites}=map;
    assert.ok(sites[start]?.settled && sites[start].kind!=='room');
    const seen=new Set([start]), cells=new Set<string>(), names=new Set<string>();
    for(const key of seen) {
      const site=sites[key]!;
      assert.equal(key,site.id);
      assert.ok(site.name.includes('测试场地'));
      cells.add(site.x+','+site.y);
      names.add(site.name);
      assert.equal(site.exits.length,new Set(site.exits).size);
      for(const id of site.exits) {
        const target=sites[id]!;
        assert.ok(target.exits.includes(site.id));
        assert.equal(Math.abs(site.x-target.x)+Math.abs(site.y-target.y),1);
        seen.add(id);
      }
      if(site.kind==='room') {
        const layout=site.space.decks[0]!.layout;
        rooms++;
        fallback+=Number(layout.fallback);
        assert.deepEqual(inspectLayout(layout.items),[]);
      }
    }
    const all=Object.values(sites);
    assert.ok(all.some(s=>s.kind==='room') && all.some(s=>!s.settled));
    assert.equal(seen.size,all.length);
    assert.equal(names.size,seen.size);
    assert.equal(cells.size,seen.size);
    graphs.add(all.map(s=>s.exits.length).sort().join(''));
  }
  assert.ok(graphs.size>10);
  console.log('100 个种子，按节点度数区分至少',graphs.size,'种路网，房间',rooms,'保底',fallback);
});

import { WorldGame } from './fixtures/generated.ts';
const solo={saveId:'solo',branchId:'main'};
test('从任意起点进出城，暗处只知道来路。供灯试算不入账，确认一次，回程和另走一支互不影响',async t=>{
  const game=new WorldGame(':memory:',{seed:'半夜的路'});
  t.after(()=>game.close());
  const read=(branchId='main')=>game.open({...solo,branchId});
  const first=read();
  assert.ok(first.scene.here.lit);
  const away=first.scene.exits.find(x=>!x.settled)!;
  const travel={...solo,expectedVersion:0,actionId:'go',action:{type:'go',to:away.id}} as const;
  assert.ok(game.act(travel).result.ok);
  const dark=read();
  assert.equal(dark.scene.here.id,away.id);
  assert.equal(dark.scene.here.sky,'eternal');
  assert.equal(dark.scene.here.lit,false);
  assert.equal(dark.scene.here.detail,null);
  assert.equal(dark.state.ticks,1);
  assert.equal(dark.state.sanity.current,first.state.sanity.current-12);
  const lamp={...solo,expectedVersion:1,actionId:'light',action:{type:'lamp'}} as const;
  const preview=game.preview(lamp);
  assert.ok('after' in preview);
  assert.equal(preview.after.jug,first.state.jug-1);
  assert.deepEqual(read(),dark);
  const ok=game.act(lamp);
  assert.ok(ok.result.ok);
  assert.deepEqual(game.act(lamp),ok);
  assert.ok(ok.scene.here.lit && !ok.scene.here.settled && ok.scene.here.detail);
  assert.equal(ok.scene.here.sky,'eternal');
  assert.equal(ok.state.jug,preview.after.jug);
  assert.equal(ok.state.ticks,1);
  const split=game.branch(solo,1,'fork');
  assert.deepEqual(split.scene,dark.scene);
  assert.deepEqual(split.state,dark.state);
  const back=game.act({...solo,expectedVersion:2,actionId:'back',action:{type:'go',to:first.scene.here.id}});
  assert.ok(back.result.ok);
  assert.equal(back.scene.here.id,first.scene.here.id);
  assert.deepEqual(read('fork').state,dark.state);
});

import type { Action } from '../src/world/simulation.ts';
type View=ReturnType<WorldGame['open']>;
function run(game:WorldGame,branchId='main') {
  const ref={...solo,branchId}, read=()=>game.open(ref);
  let next=0;
  const send=(action:Action)=>{
    const before=read();
    const request={...ref,action,expectedVersion:before.state.version,actionId:'test-'+next++};
    const preview=game.preview(request);
    assert.deepEqual(read(),before);
    const after=game.act(request);
    if ('after' in preview) {
      assert.ok(after.result.ok,JSON.stringify([action,after.result]));
      const {version,...actual}=after.state;
      assert.deepEqual(actual,preview.after);
      assert.ok(version===before.state.version+1);
    } else {
      assert.ok(!after.result.ok && after.result.reason===preview.reason);
      assert.deepEqual(after.state,before.state);
    }
    return after;
  };
  const play=(action:Action)=>{
    const after=send(action);
    assert.ok(after.result.ok,JSON.stringify([action,after.result]));
    return after;
  };
  return {read,send,play};
}
function swapped() {
  const kit=structuredClone(library);
  kit.density={foes:100,devices:100};
  for (const pool of [kit.places,kit.regions,kit.items,kit.creatures,kit.fixtures,kit.motives]) {
    pool.forEach((part,i)=>{part.id='other-'+i+'-'+part.id.length; part.name='替换'+i+part.name.slice(-1);});
  }
  kit.signs.forEach((sign,i)=>{sign.id='trace-'+i;sign.text='换过的笔画'+i+'。';});
  kit.people=kit.people.map((_,i)=>'新来者'+i);
  kit.rooms.forEach((room,i)=>{room.name='替换房间'+i;});
  return kit;
}

test('换掉整组内容编号，物品凭用途修好现场设施，也能安抚敌人。任务承认先做后接，交付只付一次',t=>{
  const kit=swapped();
  const game=new WorldGame(':memory:',{kit,seed:'不同的任务'});
  t.after(()=>game.close());
  const {read,send,play}=run(game);
  const start=read(),job=start.scene.job!;
  assert.ok(job && !job.accepted);
  assert.equal(start.scene.trouble,null);
  assert.ok(start.items.every(item=>item.id.startsWith('other-')));
  play({type:'lamp'});
  let now:View=read();
  for(const to of job.route) now=play({type:'go',to});
  assert.equal(now.scene.here.id,job.destination);
  const trouble=now.scene.trouble!;
  assert.ok(trouble && !trouble.active && trouble.foe!.phase==='watch');
  const use=(tag:string)=>{
    const item=read().items.find(i=>i.tags.includes(tag))!;
    assert.ok(item);
    const after=play({type:'use',id:item.id});
    assert.equal(after.items.find(i=>i.id===item.id)!.charges,item.charges-1);
    return after.scene.trouble!;
  };
  const peaceful=use(trouble.foe!.calm);
  assert.equal(peaceful.foe!.phase,'peace');
  if (!peaceful.active) assert.ok(use(peaceful.need!).active);
  assert.equal(send({type:'claim'}).result.ok,false);
  for (const to of [start.scene.here.id,...job.route.slice(0,-1)].reverse()) play({type:'go',to});
  const offer=play({type:'accept',id:job.id});
  assert.ok(offer.scene.job?.ready);
  const settled=play({type:'report',id:job.id});
  assert.equal(settled.state.jug,offer.state.jug+job.reward);
  assert.equal(settled.scene.job?.paid,true);
  assert.equal(send({type:'report',id:job.id}).result.ok,false);
  assert.equal(read().state.jug,settled.state.jug);
});

test('同一现场分支。速度条和预告停在决策点，退出保留伤势，原地收取残魂一次，安抚支不掉落',t=>{
  const kit=swapped();
  kit.motives.forEach(m=>{m.goals=[['safe']];});
  const game=new WorldGame(':memory:',{seed:'换队列',kit});
  t.after(()=>game.close());
  const {read,send,play}=run(game);
  const first=read(), job=first.scene.job!;
  play({type:'accept',id:job.id});
  play({type:'lamp'});
  for(const to of job.route) play({type:'go',to});
  const at=read(), foe=at.scene.trouble!.foe!;
  assert.equal(foe.phase,'watch');
  const other=game.branch(solo,at.state.version,'peace');
  const tool=other.items.find(i=>i.tags.includes(foe.calm))!;
  const calm=run(game,'peace').play({type:'use',id:tool.id});
  assert.equal(calm.scene.trouble?.foe?.phase,'peace');
  assert.ok(calm.scene.jobs[0]?.ready);
  const engaged=play({type:'fight',move:'enter'});
  const board=engaged.scene.trouble!.foe!;
  assert.equal(board.phase,'active');
  assert.ok(board.intent.length && board.tell);
  assert.equal(engaged.state.ticks,at.state.ticks);
  assert.equal(send({type:'go',to:job.origin}).result.ok,false);
  assert.equal(send({type:'fight',move:'step',cell:1}).result.ok,false);
  const stepped=play({type:'fight',move:'step',cell:6});
  assert.equal(stepped.scene.trouble!.foe!.position,6);
  assert.equal(stepped.state.hp,board.intent.includes(6) && board.acts ? at.state.hp-board.power:at.state.hp);
  const hit=play({type:'fight',move:'pulse'});
  assert.equal(hit.state.ticks,at.state.ticks);
  assert.ok(hit.scene.trouble!.foe!.hp<foe.hp);
  const left=play({type:'fight',move:'leave'});
  assert.equal(left.state.ticks,at.state.ticks+1);
  const again=play({type:'fight',move:'enter'});
  assert.equal(again.scene.trouble!.foe!.hp,hit.scene.trouble!.foe!.hp);
  let view:View=again;
  for(let n=0;n<6 && view.scene.trouble?.foe?.phase==='active';n++) {
    view=play({type:'fight',move:view.state.stamina<2?'guard':'pulse'});
  }
  // 撤离和收尾各过一段。油恰好烧完时，重照才看得见残魂。
  if (!view.scene.here.lit) {
    assert.equal(view.scene.trouble,null);
    assert.equal(send({type:'claim'}).result.ok,false);
    view=play({type:'lamp'});
  }
  assert.equal(view.scene.trouble?.foe?.phase,'won');
  assert.ok(view.scene.jobs[0]?.ready);
  assert.equal(view.state.ticks,at.state.ticks+2);
  const paid=play({type:'claim'});
  assert.equal(paid.state.jug,view.state.jug+view.scene.trouble!.foe!.remains);
  assert.equal(send({type:'claim'}).result.ok,false);
  assert.deepEqual(game.open({...solo,branchId:'peace'}).scene,calm.scene);
});

test('空地、只有生物、只有设施都可独立生成。只留一个现场条件时，委托不引用已经拿掉的目标',t=>{
  for (const [foes,devices] of [[0,0],[100,0],[0,100]] as const) {
    const kit=swapped();
    kit.density={foes,devices};
    // 未插灯的来路重建后不再认识远端出口，本组单独检验委托目标组合，留足往返照明。
    kit.opening.lampLife=24;
    if(!foes) kit.creatures=[];
    if(!devices) kit.fixtures=[];
    const game=new WorldGame(':memory:',{kit,seed:'拆开组合'});
    t.after(()=>game.close());
    const {read,play}=run(game);
    const job=read().scene.job!;
    assert.ok(job);
    assert.ok(job.goals.flat().every(g=>g.name!=='通路恢复平静'||foes));
    assert.ok(job.goals.flat().every(g=>g.name!=='设备运转'||devices));
    play({type:'lamp'});
    for(const to of job.route) play({type:'go',to});
    const issue=read().scene.trouble!;
    assert.ok(issue);
    assert.equal(!!issue.foe,!!foes);
    assert.equal(!!issue.need,!!devices);
    if (!foes && !devices) {
      play({type:'trace'});
      for(const to of [job.origin,...job.route.slice(0,-1)].reverse()) play({type:'go',to});
      assert.ok(play({type:'accept',id:job.id}).scene.job!.ready);
    }
  }
});

test('自制资料必须给出可解条件、有效数值和支持的行为。只添一行新物品和用途就能解新需求',t=>{
  for (const [edit,reason] of [
    [(k:typeof library)=>{k.creatures[1]!.id=k.creatures[0]!.id;},/编号/],
    [(k:typeof library)=>{k.creatures[0]!.speed=0;},/速度/],
    [(k:typeof library)=>{k.fixtures[1]!.need='不存在';},/用途/],
    [(k:typeof library)=>{k.items[0]!.effects[0]!.op='write';},/效果/],
    [(k:typeof library)=>{k.motives[0]!.goals=[[]];},/条件/],
    [(k:typeof library)=>{k.motives[0]!.reward=-1;},/报酬/],
    [(k:typeof library)=>{k.opening.dayCost=Infinity;},/日程/],
  ] as const) {
    const kit=structuredClone(library);
    edit(kit);
    assert.throws(()=>new WorldGame(':memory:',{kit}),reason);
  }
  const kit=swapped();
  kit.items.push({...kit.items[0]!,id:'rain',name:'水瓶',tags:['水分'],charges:1,effects:[]});
  kit.fixtures=kit.fixtures.map(p=>({...p,need:'水分'}));
  const game=new WorldGame(':memory:',{kit,seed:'新用途'});
  t.after(()=>game.close());
  const {read,play}=run(game);
  const to=read().scene.exits.find(s=>!s.settled)!.id;
  play({type:'lamp'});
  play({type:'go',to});
  const view=play({type:'use',id:'rain'});
  assert.ok(view.scene.trouble?.active);
  assert.equal(view.items.at(-1)?.charges,0);
});

test('按当前街面提出新地点。落实前不变，灯下搬动与开合跟地址走，另支保留原路，重复查找指回旧址',t=>{
  const game=new WorldGame(':memory:',{seed:'一条新路'});
  t.after(()=>game.close());
  const {read,play,send}=run(game);
  const before=read();
  const request={name:'风车维修间',template:library.places.find(p=>p.kind==='room')!.id,
    layout:{furniture:['counter','chest','basket'],rules:[],facing:{chest:'west'}}};
  const plan=game.plan(solo,0,request);
  assert.ok(plan.action && !plan.fallback);
  assert.deepEqual(read(),before);
  const grown=play(plan.action);
  const door=grown.scene.exits.find(x=>x.name===request.name)!;
  assert.ok(door && grown.state.ticks===0);
  assert.equal(send(plan.action).result.ok,false);
  const found=game.plan(solo,grown.state.version,request);
  assert.equal(found.existing?.id,door.id);
  assert.ok(!found.action);
  const inside=play({type:'go',to:door.id});
  assert.equal(inside.scene.here.layout,null);
  const room=play({type:'lamp'}).scene.here.layout!;
  assert.equal(room.items.find(i=>i.id==='chest')?.facing,'west');
  assert.equal(room.items.length,3);
  const open=play({type:'lid',open:true});
  const choices=game.placements(solo,open.state.version,'chest',37);
  const tile=choices[0]!;
  assert.ok(tile);
  const moved=play({type:'arrange',id:'chest',x:tile.x,y:tile.y,angle:37});
  play({type:'go',to:before.scene.here.id});
  const back=play({type:'go',to:door.id});
  assert.equal(back.scene.here.id,door.id);
  assert.deepEqual(back.scene.here.layout,moved.scene.here.layout);
  assert.ok(back.scene.here.layout!.items.find(i=>i.id==='chest')?.open);
  const old=game.branch(solo,0,'old');
  assert.deepEqual(old.scene,before.scene);
});
