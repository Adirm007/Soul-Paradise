import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {WorldGame} from '../src/world/game.ts';
import {check,restore,pack,checksum} from '../src/world/transfer.ts';
import {WorldGame as Field} from './fixtures/generated.ts';
import type {WorldOp} from '../src/world/contracts.ts';

const seed='潮落，灯还未熄',begin={op:'begin',city:'alden',race:'race.human'};
async function pointer(g:WorldGame,key:{op:string;chatKey:string}) {
  const {branchId,rev}=await g.handle(key) as {branchId:string;rev:number};
  return [branchId,rev];
}
test('独立 SQLite 聊天分支。同楼润色去重、切页并列、改指令、前楼删改、按修订回滚、跨聊天隔离', async t=>{
  const g=new WorldGame(':memory:',{seed});
  t.after(()=>g.close());
  const chatKey='模拟酒馆-书架-一';
  const tell=(baseRev:number,messageId:number,op:WorldOp,swipeId=0,prose='风吹动报纸。')=>{
    const result=g.syncNarrativeOps({chatKey,messageId,swipeId,baseRev,ops:[op],prose});
    assert.ok(result.verdicts[0]?.ok,JSON.stringify(result.verdicts));
    assert.deepEqual(result.statData._anchor,{messageId,swipeId});
    assert.equal(result.statData._base,baseRev);
    return result;
  };
  const arrival=tell(0,1,begin);
  const who=arrival.statData.present[0]!.id;
  const gift={op:'give',who,amount:100};
  const first=tell(arrival.rev,3,gift);
  const money=arrival.statData.pack.zhan;
  assert.equal(first.statData.pack.zhan,money-100);
  assert.equal(tell(arrival.rev,3,gift,0,'她用银币压住报纸。').rev,first.rev);
  const other=tell(arrival.rev,3,{op:'light',on:true},1);
  assert.equal(other.version,first.version);
  assert.notEqual(other.branchId,first.branchId);
  assert.ok(other.statData.pack.lamp.lit);
  assert.equal(other.statData.pack.zhan,money);
  const edited=tell(arrival.rev,3,{...gift,amount:200},1);
  assert.equal(edited.statData.pack.zhan,money-200);
  assert.notEqual(edited.rev,other.rev);
  const follow=tell(first.rev,5,{op:'pray',deity:'alias.white_day.0'});
  assert.equal(follow.statData.pack.zhan,money-100);
  assert.equal(follow.statData.pack.lamp.lit,first.statData.pack.lamp.lit);
  assert.equal(tell(arrival.rev,3,gift).rev,first.rev);
  for (const snap of [edited,first,follow,other,arrival]) {
    const point=g.rollbackToAnchor(chatKey,snap.rev);
    assert.deepEqual(point.statData,snap.statData);
    assert.deepEqual(g.open(point).statData,snap.statData);
    const restored=await g.handle({op:'link.stat',chatKey}) as typeof point;
    assert.equal(restored.rev,snap.rev);
    assert.deepEqual(restored.statData,point.statData);
  }
  const second=g.syncNarrativeOps({chatKey:'模拟酒馆-书架-二',baseRev:0,messageId:1,swipeId:0,ops:[{...begin,city:'ashport'}]});
  assert.equal(second.rev,arrival.rev);
  assert.notEqual(second.saveId,arrival.saveId);
  assert.equal(second.statData.where.city,'ashport');
  assert.throws(()=>g.rollbackToAnchor('模拟酒馆-书架-二',other.rev),/unknown_revision/);
  assert.equal(g.rollbackToAnchor(chatKey,arrival.rev).statData.where.city,'alden');
  assert.equal(g.rollbackToAnchor(chatKey,0).statData.where.zone,'opening');
});

test('手记里另开、改选分支后聊天跟着走，下一条回复接在选中的一支上',async t=>{
  const g=new WorldGame(':memory:',{seed});
  t.after(()=>g.close());
  const chatKey='模拟酒馆-书架-三',key={op:'link.stat',chatKey};
  const ingest=(baseRev:number,messageId:number,op:WorldOp)=>g.syncNarrativeOps({chatKey,messageId,swipeId:0,baseRev,ops:[op],prose:'钟声停了。'});
  const head=()=>pointer(g,key);
  const arrival=ingest(0,1,begin),later=ingest(arrival.rev,3,{op:'light',on:true});
  const main={saveId:arrival.saveId,branchId:'main'};
  await g.handle({op:'fork',...main,at:1,next:'r-1'});
  assert.deepEqual(await head(),['main',later.rev]);
  await g.handle({op:'fork',...main,at:1,next:'b-1',follow:true});
  assert.deepEqual(await head(),['b-1',arrival.rev]);
  const next=ingest(arrival.rev,5,{op:'time',minutes:30} as WorldOp);
  assert.equal(next.branchId,'b-1');
  assert.equal(next.statData.pack.lamp.lit,arrival.statData.pack.lamp.lit);
  await g.handle({op:'open',...main});
  assert.deepEqual(await head(),['b-1',next.rev]);
  await g.handle({op:'open',...main,follow:true});
  assert.deepEqual(await head(),['main',later.rev]);
});
test('重述先开的分支等正文写进聊天才跟过去，只有方案的一页也算',async t=>{
  const g=new Field(':memory:',{seed});
  t.after(()=>g.close());
  const key={op:'link.stat',chatKey:'模拟酒馆-书架-四'};
  const {saveId}=await g.handle(key) as {saveId:string},main={saveId,branchId:'main'};
  assert.ok(g.act({...main,actionId:'lamp',expectedVersion:0,action:{type:'lamp'}}).result.ok);
  await g.handle({op:'fork',...main,at:0,next:'r-1'});
  const ask={saveId,branchId:'r-1',expectedVersion:0,mode:'tavern',requestId:'page_1',prompt:'再讲一遍。'};
  const {prompt}=await g.handle({op:'tell',...ask}) as {prompt:string};
  assert.deepEqual(await pointer(g,key),['main',1]);
  const choice=Number(prompt.match(/^act\.(\d+) /m)?.[1]);
  const {page}=await g.handle({op:'finish',...ask,text:JSON.stringify({choice})}) as {page:{offer?:unknown;ops?:unknown}};
  assert.ok(page.offer && !page.ops);
  assert.deepEqual(await pointer(g,key),['r-1',0]);
});

test('野外与城里共用一只钟。归途写城里的街名，回程数得清段数，旧地图的信仰与邮路不再列出',async t=>{
  const g=new WorldGame(':memory:',{seed}),ref={saveId:'solo',branchId:'main'};
  t.after(()=>g.close());
  g.open(ref);
  let n=0;
  const act=(action:Parameters<typeof g.act>[0]['action'])=>{
    const now=g.act({...ref,actionId:'wild-'+n,expectedVersion:n++,action});
    assert.ok(now.result.ok,JSON.stringify(now.result));
    return now;
  };
  const same=(now:ReturnType<typeof act>)=>{
    const {time,pack}=now.statData;
    assert.deepEqual([now.state.localDay,now.state.clock],[time.day,time.clock]);
    assert.deepEqual([now.scene.calendar.season,now.scene.calendar.seasonDay],[time.season,time.day]);
    assert.equal(now.state.jug,pack.zhan);
    return now;
  };
  act({type:'world_op',op:{...begin,wild:true}});
  const start=same(act({type:'world_op',op:{op:'light',on:true}}));
  const street=start.scene.exits.find(e=>e.settled)!,wild=start.scene.exits.find(e=>!e.settled)!;
  const back=start.acts.find(a=>a.op?.op==='city' && a.label.startsWith('返回'))!;
  assert.equal(back.label,'返回'+street.name);
  assert.deepEqual(start.scene.panels.map(p=>p.id),['field']);
  const plan=g.preview({...ref,expectedVersion:n,action:wild.action});
  assert.ok(plan.turn);
  assert.deepEqual(plan.forecast,[]);
  assert.equal(plan.after.clock,'07:30');
  assert.deepEqual([plan.returning?.segments,plan.returning?.dark,plan.returning?.meal],[3,0,0]);
  assert.equal(plan.returning?.eta,'第 1 日 08:30');
  assert.equal(plan.returning?.stops.at(-1),street.name);
  const there=same(act(wild.action));
  assert.equal(there.state.clock,plan.after.clock);
  // 等上十分钟，两边仍指同一刻。
  const later=same(act({type:'world_op',op:{op:'time',minutes:10}}));
  assert.equal(later.state.clock,'07:40');
  const {prompt:text}=await g.handle({...ref,op:'tell',mode:'tavern',expectedVersion:n,requestId:'look-1',prompt:'看看四周'}) as {prompt:string};
  assert.match(text,/第1日 07:40/);
  assert.doesNotMatch(text,/献上一份魂|远行与邮递/);
});

test('存档格式 2 按全局修订重算交错的两条支线与主线。导入后再行动不覆盖旧修订，拒绝调包与异版',t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-ledger-')),file=join(root,'main.sqlite');
  t.after(()=>{if(dirname(root)===resolve(tmpdir()))rmSync(root,{recursive:true,force:true});});
  const g=new WorldGame(file,{seed});
  const main={saveId:'solo',branchId:'main'};
  const act=(game:WorldGame,branchId:string,op:WorldOp,rev:number)=>{
    const ref={...main,branchId},before=game.open(ref);
    const x=game.act({...ref,actionId:'operation_'+rev,expectedVersion:before.state.version,action:{type:'world_op',op}});
    assert.ok(x.result.ok,JSON.stringify(x.result));
    assert.equal(x.rev,rev);
    assert.equal(x.baseRev,before.rev);
    return x.statData;
  };
  const end=new Map<string,ReturnType<typeof act>>();
  try {
    const arrival=act(g,'main',begin,1);
    const gift={op:'give',who:arrival.present[0]!.id,amount:100};
    g.branch(main,1,'side');
    act(g,'side',gift,2);
    act(g,'main',{op:'light',on:true},3);
    g.branch({...main,branchId:'side'},2,'fork');
    act(g,'fork',{op:'pray',deity:'alias.white_day.0'},4);
    end.set('main',act(g,'main',{op:'rest',ticks:2},5));
    end.set('side',act(g,'side',{...gift,amount:200},6));
    end.set('fork',act(g,'fork',{...gift,amount:300},7));
    assert.equal(end.get('side')!.pack.zhan,arrival.pack.zhan-300);
    assert.equal(end.get('fork')!.pack.zhan,arrival.pack.zhan-400);
    g.syncNarrativeOps({chatKey:'排除在单机导出之外',messageId:1,baseRev:0,ops:[begin]});
  } finally {g.close();}
  const archive=pack(file),folder=join(root,'restored');
  assert.equal(archive.version,2);
  assert.deepEqual(check(archive),{branches:3,actions:7,pages:0});
  assert.deepEqual(restore(JSON.parse(JSON.stringify(archive)),folder),{branches:3,actions:7,pages:0});
  const copy=join(folder,'world.sqlite');
  assert.deepEqual(pack(copy),archive);
  const other=new WorldGame(copy);
  try {
    for (const [branchId,stat] of end) assert.deepEqual(other.open({...main,branchId}).statData,stat);
    act(other,'side',{op:'light',on:true},8);
    assert.deepEqual(other.open(main).statData,end.get('main'));
  } finally {other.close();}
  assert.equal(check(pack(copy)).actions,8);
  assert.throws(()=>restore(archive,folder),/已有存档/);
  assert.throws(()=>check({...archive,version:1}),/版本/);
  const tampered=structuredClone(archive);
  tampered.data.branches[0]!.events[0]!.rev=3;
  tampered.sha256=checksum(tampered.data);
  assert.throws(()=>check(tampered),/历史重算不一致/);
});
