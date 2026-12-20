import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {WorldGame} from '../src/world/game.ts';
import {check,restore,pack,checksum} from '../src/world/transfer.ts';
import type {WorldOp} from '../src/world/contracts.ts';

const seed='潮落，灯还未熄',begin={op:'begin',city:'alden',race:'race.human'};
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
