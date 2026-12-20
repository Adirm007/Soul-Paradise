import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Game } from '../src/game.ts';
import { prepare } from '../src/main.ts';
import { packSolo } from '../src/saves.ts';
import { firstLight, hall, read, seed } from './fixtures/first-light.ts';
import { firstSnow } from './fixtures/first-snow.ts';
import { card } from '../src/card.ts';
import { controls } from './fixtures/installed.ts';

test('白崖样例 · 随包指南中的四个入口与程序一致。缺原件时报错，已有样例进度优先，忽略外部模型和存档设置',async t=>{
  const root=mkdtempSync(join(tmpdir(),'soul-snow-launch-'));
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:3}));
  const env={SOUL_PORT:'0',SOUL_DATA:'custom',SOUL_MODEL_URL:'http://127.0.0.1',SOUL_MODEL:'fixture'};
  const sample=join(root,'first-snow.soul');
  await assert.rejects(prepare(['--snow'],root,env),/样例/);
  assert.ok(!existsSync(join(root,'data-snow','game.sqlite')));
  writeFileSync(sample,JSON.stringify(await firstSnow()));
  const settings=await prepare(['--snow'],root,env);
  assert.deepEqual(settings,{port:47833,file:join(root,'data-snow','game.sqlite')});
  const game=new Game(settings.file);
  try {
    const {open,act}=controls(game);
    const deck=await open();
    assert.equal(deck.scene.clock,'19:30');
    assert.equal(deck.scene.encounter?.phase,'available');
    await act({type:'encounter',move:'skirt'});
    await act({type:'tram',move:'send',from:'cable'});
  } finally { game.close(); }
  writeFileSync(sample,'损坏的副本');
  const resumed=new Game((await prepare(['--snow'],root,env)).file);
  try {
    const saved=await read(resumed);
    assert.equal(saved.scene.tram?.used?.move,'send');
    assert.equal(saved.state.balances.jug,5);
  } finally { resumed.close(); }
  for(const dir of ['custom','data','data-sample']) assert.ok(!existsSync(join(root,dir)));
  const guide=readFileSync(new URL('../release-assets/开始游玩.txt',import.meta.url),'utf8');
  assert.ok(guide.split('\n')[0]!.includes(card.data.character_version),'随包指南版本不符');
  for(const [launcher,port] of [['Play.cmd',47831],['Sample.cmd',47832],['Snow.cmd',settings.port],['Week.cmd',47834]] as const)
    assert.ok(guide.split('\n').some(s=>s.includes(launcher) && s.includes('127.0.0.1:'+port)),launcher);
  for(const item of ['first-snow.soul','data-snow','first-light.soul','data-sample','first-week.soul','data-week','双面车票','站铃'])
    assert.ok(guide.includes(item),item);
  assert.ok(guide.includes(card.data.character_book.entries.length+' 条「旅行见闻」'));
});

test('离线启动不继承模型与其他目录。样例首次导入、继续读档都不碰正式档', async t => {
  const root = mkdtempSync(join(tmpdir(),'soul-launch-'));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const env = { SOUL_PORT:'0', SOUL_DATA:'custom', SOUL_MODEL_URL:'http://127.0.0.1', SOUL_MODEL:'fixture' };
  const normal = await prepare([],root,env);
  assert.equal(normal.file,join(root,'custom','game.sqlite'));
  assert.equal(normal.port,0);
  assert.equal(normal.model?.model,'fixture');
  const fresh = await prepare(['--offline'],root,env);
  assert.equal(fresh.file,join(root,'data','game.sqlite'));
  assert.equal(fresh.port,47831);
  assert.equal(fresh.model,undefined);
  assert.ok(!existsSync(fresh.file));
  const original = new Game(fresh.file,undefined,seed);
  const {street,lodging} = await firstLight(original).finally(() => original.close());
  const backup = readFileSync(fresh.file);
  const sample = join(root,'first-light.soul');
  await assert.rejects(prepare(['--sample'],root,env),/样例/);
  writeFileSync(sample,JSON.stringify(packSolo(fresh.file)));
  const copy = await prepare(['--sample'],root,env);
  assert.equal(copy.port,47832);
  assert.equal(copy.model,undefined);
  assert.equal(copy.file,join(root,'data-sample','game.sqlite'));
  const game = new Game(copy.file);
  try {
    assert.deepEqual(await read(game),street);
    assert.deepEqual(await read(game,hall),lodging);
    const step = await game.handle({...hall,op:'act',expectedVersion:26,actionId:'continue',
      action:{type:'travel',to:'bridge'}});
    assert.ok('result' in step && step.result.ok);
  } finally { game.close(); }
  writeFileSync(sample,'损坏的副本');
  const again = await prepare(['--sample'],root,env);
  const resumed = new Game(again.file);
  try {
    assert.equal((await read(resumed,hall)).state.version,27);
    const current = await read(resumed);
    assert.deepEqual(current.state,street.state);
    assert.deepEqual(current.pages,street.pages);
    assert.equal(current.branches.find(b => b.branchId === 'hall')?.version,27);
  } finally { resumed.close(); }
  assert.deepEqual(readFileSync(fresh.file),backup);
});
