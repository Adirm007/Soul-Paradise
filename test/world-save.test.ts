import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { WorldGame } from '../src/world/game.ts';
import { library } from '../src/world/library.ts';
import { check, checksum, pack, restore } from '../src/world/transfer.ts';
import { save } from '../src/world/save.ts';

const ref={saveId:'solo',branchId:'main'};
const fork={...ref,branchId:'half'};
async function build(t:TestContext) {
  const dir=mkdtempSync(join(tmpdir(),'sp-world-save-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'world.sqlite');
  const game=new WorldGame(file,{seed:'背阴的山坡'});
  try {
    const steps=game.open(ref).scene.space.connections.find(c=>c.way==='down')!;
    const walk=game.preview({...ref,action:{type:'walk',to:steps.to},expectedVersion:0});
    assert.ok('turn' in walk && walk.turn);
    const to=walk.turn.path!.find(p=>p.y===-5)!.key;
    game.act({...ref,action:{type:'lamp'},expectedVersion:0,actionId:'fuel'});
    game.act({...ref,action:{type:'walk',to},expectedVersion:1,actionId:'down'});
    const fail={...ref,expectedVersion:2,action:{type:'go',to:'gone'},actionId:'gone'} as const;
    const failed=game.act(fail).result;
    assert.ok(!failed.ok);
    const seen={...ref,op:'tell',mode:'local',expectedVersion:2,requestId:'before'};
    await game.handle(seen);
    game.open({...ref,saveId:'st_different'});
    await game.handle({...seen,saveId:'st_different',expectedVersion:0,requestId:'isolated'});
    game.branch(ref,2,fork.branchId);
    await game.handle({...seen,requestId:'late'});
    const reply={...seen,...fork,requestId:'choose',mode:'tavern',replyTo:'before',prompt:'再看看'};
    await game.handle(reply);
    await game.handle({...reply,op:'finish',text:'{"choice":1}'});
    const pending={...reply,requestId:'paused'};
    await game.handle(pending);
    const accepted=game.act({...ref,action:{type:'walk',to:steps.to},expectedVersion:2,actionId:'arrived'});
    assert.ok(accepted.result.ok);
    const main=game.open(ref),half=game.open(fork);
    assert.equal(half.scene.space.foot.y,-5);
    assert.equal(main.scene.space.floor,-1);
    assert.deepEqual(half.pages.map(p=>p.pageId),['before','choose']);
    assert.ok(half.pages[1]?.offer);
    const archive=pack(file);
    assert.doesNotMatch(JSON.stringify(archive),/st_different|isolated|libraryId|modelUrl|apiKey|sqlite/);
    return {dir,file,archive,main,half,pending,fail,failed};
  } finally {game.close();}
}

test('同版迁档按种子重走。保留楼梯中途、失败回执、分支切页和停发编号，不能覆盖已有数据',async t=>{
  const {dir,file,archive,main,half,pending,fail,failed}=await build(t);
  const destination=join(dir,'新路径');
  const target=join(destination,'world.sqlite');
  const input=JSON.parse(JSON.stringify(archive));
  assert.deepEqual(check(input),{branches:2,actions:4,pages:3});
  assert.deepEqual(restore(input,destination),check(input));
  assert.deepEqual(pack(target),archive);
  const saved=readFileSync(target);
  assert.throws(()=>restore(input,destination),/已有/);
  assert.deepEqual(saved,readFileSync(target));
  const game=new WorldGame(target);
  try {
    assert.deepEqual(game.open(ref),main);
    assert.deepEqual(game.open(fork),half);
    assert.deepEqual(game.act(fail).result,failed);
    await assert.rejects(game.handle({...pending,op:'finish',text:'{"choice":1}'}),/interrupted/);
    const resumed=game.act({...fork,action:{type:'walk',to:half.scene.space.connections.find(c=>c.way==='up')!.to},expectedVersion:2,actionId:'back'});
    assert.ok(resumed.result.ok);
    assert.equal(resumed.scene.space.floor,0);
    assert.equal(resumed.state.jug,half.state.jug);
    const after=game.open(ref);
    assert.deepEqual(after.branches,[{branchId:'main',version:3},{branchId:'half',version:3}]);
    assert.deepEqual(after,{...main,branches:after.branches});
  } finally {game.close();}
  assert.deepEqual(pack(file),archive);
});

test('跨版、伪造回执与脚下位置摘要、串页、无效行动和请求错位均拒收，失败不留下新库',async t=>{
  const {archive,dir}=await build(t);
  const destination=join(dir,'迁档');
  assert.throws(()=>restore({...archive,version:0},destination),/版本/);
  assert.throws(()=>check({...archive,sha256:'bad'}),/校验/);
  const kit=structuredClone(library);
  kit.opening.souls++;
  assert.throws(()=>check(archive,kit),/版本/);
  for (const fake of [
    (data:any)=>data.branches[0].events[0].turn.souls=500,
    (data:any)=>data.branches[0].events[1].state='bad',
    (data:any)=>data.branches[0].events[2].result.reason='ok',
    (data:any)=>data.branches[0].events[0].action.reward=500,
    (data:any)=>data.branches[1].parent.cut=0,
    (data:any)=>data.pages[2].replyTo='late',
    (data:any)=>data.pages[2].offer.action={type:'walk',to:'90,0,0'},
    (data:any)=>data.pages[2].text='待确认 · 早已付过车费。',
    (data:any)=>data.pages[2].actionId='arrived',
    (data:any)=>data.requests[0].stopped=1,
    (data:any)=>data.requests[0].cue='f'.repeat(64),
  ]) {
    const input=structuredClone(archive);
    fake(input.data);
    input.sha256=checksum(input.data);
    assert.throws(()=>restore(input,destination),/无效|不一致|非法|校验/);
    assert.equal(existsSync(join(destination,'world.sqlite')),false);
  }
  const collision=join(dir,'empty.sqlite');
  writeFileSync(collision,'');
  assert.throws(()=>pack(collision),/版本/);
});

test('命令行导出与导入保留确认后的新址、寄存物和同名地址，原件不覆盖',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sp-cli-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source=new WorldGame(join(dir,'world.sqlite'),{seed:'剪纸'});
  const idea={name:'手工铺',template:library.places.find(p=>p.kind==='room')!.id,layout:{furniture:['stool','basket','crate'],rules:[]}};
  const action=async()=>{
    source.open(ref);
    const input={...ref,op:'tell',expectedVersion:0,mode:'tavern',requestId:'paper'};
    await source.handle(input);
    await source.handle({...input,op:'finish',text:JSON.stringify({place:idea})});
    const proposal=source.open(ref).pages[0]!.offer!.action;
    const view=source.act({...ref,expectedVersion:0,actionId:'grow',action:proposal});
    const to=view.scene.exits.find(e=>e.name===idea.name)!.id;
    source.act({...ref,expectedVersion:1,actionId:'lamp',action:{type:'lamp'}});
    const entered=source.act({...ref,expectedVersion:2,actionId:'enter',action:{type:'go',to}});
    const container=entered.scene.space.parts.find(p=>p.container)!;
    const item=entered.items.find(i=>i.charges)!.id;
    const put=source.act({...ref,expectedVersion:3,actionId:'put',action:{type:'store',id:container.id,item}});
    assert.ok(put.result.ok);
    return {view:source.open(ref),to,container,item};
  };
  const {view,to,container,item}=await action().finally(()=>source.close());
  const path=join(dir,'折纸 铺.soul'),folder=join(dir,'带走');
  const result=save(['export',path,dir]);
  assert.throws(()=>save(['export',path,dir]),/EEXIST/);
  assert.deepEqual(save(['check',path]),result);
  const body=readFileSync(path,'utf8'),copy=join(dir,'加签名的副本.soul');
  writeFileSync(copy,'\uFEFF'+body);
  assert.deepEqual(save(['check',copy]),result);
  assert.throws(()=>check({...JSON.parse(body),chat:'不属于归档的字段'}),/校验/);
  const malformed=join(dir,'非法字节.soul');
  writeFileSync(malformed,Buffer.concat([Buffer.from(body),Buffer.from([0xff])]));
  assert.throws(()=>save(['import',malformed,folder]));
  assert.ok(!existsSync(join(folder,'world.sqlite')));
  assert.deepEqual(save(['import',path,folder]),result);
  const reopened=new WorldGame(join(folder,'world.sqlite'));
  try {
    assert.deepEqual(reopened.open(ref),view);
    assert.equal(reopened.plan(ref,4,idea).existing?.id,to);
    assert.equal(reopened.open(ref).scene.space.parts.find(p=>p.id===container.id)!.contents[item],1);
    assert.ok(reopened.act({...ref,expectedVersion:4,actionId:'back',action:{type:'take',id:container.id,item}}).result.ok);
  } finally {reopened.close();}
});

test('尚未返回的请求不能借用同一编号落成本地页',async t=>{
  const game=new WorldGame(':memory:',{seed:'同名'});
  t.after(()=>game.close());
  game.open(ref);
  const input={...ref,op:'tell',expectedVersion:0,mode:'tavern',requestId:'busy'};
  await game.handle(input);
  await assert.rejects(game.handle({...input,mode:'local'}),/request_id_conflict/);
  assert.deepEqual(game.open(ref).pages,[]);
});

test('在途分支与模型改向预览同版复原，未选的另一方向不会改写票根',async t=>{
  const root=mkdtempSync(join(tmpdir(),'sp-distance-transfer-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const kit=structuredClone(library);
  for(const line of kit.campaign.journeys) Object.assign(line,{ticks:2,lit:true});
  const file=join(root,'world.sqlite'),dest=join(root,'新目录');
  const game=new WorldGame(file,{kit,seed:'车船存根'});
  const branch={...ref,branchId:'returning'};
  const initial=game.open(ref);
  try {
    const depart=initial.scene.panels.flatMap(p=>p.options).find(o=>o.action.id.startsWith('travel/depart/'))!.action;
    const road=game.act({...ref,expectedVersion:0,actionId:'depart',action:depart});
    assert.ok(road.scene.road && !road.scene.tickets.length);
    const request={...ref,requestId:'next-leg',expectedVersion:1,mode:'tavern',prompt:'这一程我想原路折返'};
    const answered=await game.handle({...request,op:'tell'});
    assert.ok('prompt' in answered);
    const choice=Number(/^act\.(\d+) 往回一段/m.exec(answered.prompt)?.[1]);
    assert.ok(choice);
    const result=await game.handle({...request,op:'finish',text:JSON.stringify({choice})});
    assert.ok('page' in result && result.page.offer);
    const action=result.page.offer.action;
    assert.deepEqual(action,{type:'choose',id:'travel/back'});
    game.branch(ref,1,branch.branchId);
    const arrival=game.act({...ref,expectedVersion:1,actionId:'continue',action:{type:'choose',id:'travel/on'}});
    const returned=game.act({...branch,expectedVersion:1,actionId:'return',action});
    assert.equal(arrival.scene.tickets[0]!.turns,0);
    assert.equal(returned.scene.tickets[0]!.turns,1);
    assert.notDeepEqual(arrival.scene.tickets[0]!.steps,returned.scene.tickets[0]!.steps);
    const archive=pack(file,kit);
    restore(archive,dest,kit);
    const copy=new WorldGame(join(dest,'world.sqlite'),{kit});
    try {
      for(const book of [ref,branch]) assert.deepEqual(copy.open(book),game.open(book));
    } finally {copy.close();}
    const mismatch=structuredClone(archive);
    mismatch.data.pages[0]!.offer!.action={type:'choose',id:'travel/on'};
    mismatch.sha256=checksum(mismatch.data);
    assert.throws(()=>check(mismatch,kit),/不一致/);
  } finally {game.close();}
});
