import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test, type TestContext } from 'node:test';
import { Game } from '../src/game.ts';
import { firstLight, hall, read, seed, solo } from './fixtures/first-light.ts';
import { packSolo, restoreSolo } from '../src/saves.ts';
import { checksum } from '../src/archive.ts';

function sandbox(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'soul-move-'));
  t.after(() => rmSync(dir, {recursive:true,force:true}));
  return { dir, source:join(dir, '原补给站.sqlite'), dest:join(dir, '新的 后勤组') };
}

test('旧数据库不能直接续玩或重新包装成新档，检查前后原件一致',t=>{
  const {source}=sandbox(t);
  const db=new DatabaseSync(source);
  db.exec("CREATE TABLE snapshots (save_id TEXT); INSERT INTO snapshots VALUES('solo');");
  db.close();
  const before=readFileSync(source);
  assert.throws(()=>new Game(source).close(),/版本.*新目录/);
  assert.throws(()=>packSolo(source),/版本.*新目录/);
  assert.deepEqual(readFileSync(source),before);
});

test('命令行能用含空格的路径导出、检查、复原同版档。截断文件给出中文提示，已有文件不覆盖', async t => {
  const {source,dir,dest} = sandbox(t);
  const run = (...args:string[]) => spawnSync(process.execPath,
    [fileURLToPath(new URL('../src/save.ts',import.meta.url)),...args],{encoding:'utf8'});
  const file = join(dir,'东桥 前哨.soul');
  const original = new Game(source);
  await read(original).finally(() => original.close());
  const output = run('export',file,source);
  assert.equal(output.status,0,output.stderr);
  const bytes = readFileSync(file);
  assert.equal(run('export',file,source).status,1);
  assert.deepEqual(readFileSync(file),bytes);
  assert.match(run('check',file).stdout,/1 条分支/);
  assert.equal(run('import',file,dest).status,0);
  assert.deepEqual(packSolo(join(dest,'game.sqlite')),packSolo(source));
  const broken = join(dir,'截断.soul');
  writeFileSync(broken,bytes.subarray(0,30));
  const fail = run('import',broken,join(dir,'空'));
  assert.equal(fail.status,1);
  assert.match(fail.stderr,/损坏|完整/);
  assert.ok(!existsSync(join(dir,'空','game.sqlite')));
});

test('酒馆页穿插、祖支后补文案和两次分叉不挪动原页。未完成的生成留在原机器，旧失败仍是失败', async t => {
  const {source,dest} = sandbox(t);
  const game = new Game(source,undefined,seed);
  const chat = {saveId:'chat-elsewhere',branchId:'main'};
  const child = {...solo,branchId:'child'};
  const grandchild = {...solo,branchId:'grandchild'};
  const lost = {...solo,op:'act',actionId:'reject',expectedVersion:0,
    action:{type:'transfer',from:'jug',to:'pot',amount:9}};
  const job = {...child,op:'tell',mode:'tavern',expectedVersion:1,requestId:'pending'};
  try {
    await read(game);
    await read(game,chat);
    const say = (ref: typeof solo, requestId: string, expectedVersion = 1) =>
      game.handle({...ref,op:'tell',mode:'local',requestId,expectedVersion});
    await game.handle(lost);
    await game.handle({...lost,actionId:'ok',action:{...lost.action,amount:3}});
    await say(chat,'a-private-page',0);
    await say(solo,'before');
    await say(chat,'another-private-page',0);
    await game.handle({...solo,op:'fork',atVersion:1,newBranch:'child'});
    await say(solo,'after');
    await say(child,'on-child');
    await game.handle({...child,op:'fork',atVersion:1,newBranch:'grandchild'});
    await say(child,'late-child');
    await say(grandchild,'on-grandchild');
    await game.handle(job);
    const archive = packSolo(source);
    assert.doesNotMatch(JSON.stringify(archive),/private-page|chat-elsewhere/);
    await restoreSolo(JSON.parse(JSON.stringify(archive)),dest);
    const moved = new Game(join(dest,'game.sqlite'));
    try {
      const branch = await read(moved,grandchild);
      assert.deepEqual(branch.pages.map(p=>p.pageId),['before','on-child','on-grandchild']);
      assert.deepEqual(branch,await read(game,grandchild));
      const retry = await moved.handle(lost);
      assert.ok('result' in retry);
      assert.deepEqual(retry.result,{ok:false,reason:'insufficient',version:0});
      const finish = {...job,op:'finish',text:'原机器上的延迟回信'};
      await assert.rejects(moved.handle(finish),/request_interrupted/);
      await assert.rejects(moved.handle(job),/stopped|request_interrupted/);
      const original = await game.handle(finish);
      assert.ok('page' in original);
      assert.deepEqual((await read(moved,child)).pages.map(p=>p.pageId),['before','on-child','late-child']);
    } finally { moved.close(); }
  } finally { game.close(); }
});

test('校验不符、缺页锚点、断裂历史、错误版本与已用目录均拒绝恢复，目标不留半份存档', async t => {
  const {source,dest} = sandbox(t);
  const game = new Game(source,undefined,seed);
  await firstLight(game).finally(() => game.close());
  const sample = packSolo(source);
  const target = join(dest,'game.sqlite');
  await assert.rejects(restoreSolo({...sample,version:99},dest), /版本/);
  await assert.rejects(restoreSolo({...sample,content:'elsewhere'},dest), /内容包/);
  await assert.rejects(restoreSolo({...sample,content:'east-bridge-1+snow-2'},dest), /内容包/);
  await assert.rejects(restoreSolo({...sample,content:'east-bridge-2+snow-2'},dest), /内容包/);
  await assert.rejects(restoreSolo({...sample,sha256:'wrong'},dest), /校验/);
  for (const breakHistory of [
    (d:typeof sample.data) => d.events.splice(2,1),
    (d:typeof sample.data) => { d.pages[0]!.actionId='unknown'; },
    (d:typeof sample.data) => { d.events[0]!.saveId='other'; },
    (d:typeof sample.data) => { d.snapshots.find(row=>row.parent)!.pageCut=99; },
    (d:typeof sample.data) => { d.snapshots[4]!.state.balances.jug=-1; },
    (d:typeof sample.data) => { d.snapshots[0]!.state.lives.player!.sanity!.current=200; },
    (d:typeof sample.data) => { d.snapshots[10]!.state.region!.at='missing' as 'room'; },
  ]) {
    const data = structuredClone(sample.data);
    breakHistory(data);
    await assert.rejects(restoreSolo({...sample,data,sha256:checksum(data)},dest), /历史|快照|状态|日志|分支/);
    assert.ok(!existsSync(target));
  }
  await restoreSolo(sample,dest);
  await assert.rejects(restoreSolo(sample,dest), /已有存档/);
  assert.deepEqual(packSolo(target),sample);
});

test('单独迁出独立档的两条历史。旧动作重发不扣费，登记厅继续走，原目录和同库聊天不动', async t => {
  const { source, dest } = sandbox(t);
  const original = new Game(source, undefined, seed);
  try {
    const chat = {saveId:'chat-other',branchId:'main'};
    await read(original,chat);
    await original.handle({...chat,op:'tell',mode:'local',expectedVersion:0,requestId:'elsewhere'});
    const {street, lodging} = await firstLight(original);
    const data = packSolo(source);
    assert.doesNotMatch(JSON.stringify(data), /chat-other|elsewhere/);
    const moved = await restoreSolo(data,dest);
    assert.equal(moved.branches, 2);
    assert.equal(moved.pages, 7);
    const next = new Game(join(dest,'game.sqlite'));
    try {
      assert.deepEqual(await read(next), street);
      assert.deepEqual(await read(next,hall), lodging);
      const repeat = await next.handle({op:'act',...solo,expectedVersion:27,actionId:'main-28',
        action:{type:'settleDay',day:1}});
      assert.ok('result' in repeat);
      assert.deepEqual(repeat.result,{ok:true,version:28});
      assert.deepEqual(await read(next), street);
      const step = await next.handle({op:'act',...hall,expectedVersion:26,actionId:'walk',
        action:{type:'travel',to:'bridge'}});
      assert.ok('state' in step);
      assert.equal(step.state.version,27);
      assert.equal(step.forecast.council?.lodging,'hall');
      assert.deepEqual(await read(next), {...street, branches:[{branchId:'main',version:31},{branchId:'hall',version:27}]});
      assert.deepEqual(await read(original,hall),lodging);
      assert.equal((await read(next,chat)).pages.length,0);
      assert.equal((await read(original,chat)).pages.length,1);
    } finally { next.close(); }
  } finally { original.close(); }
});
