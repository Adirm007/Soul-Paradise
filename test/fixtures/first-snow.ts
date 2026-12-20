// 从食堂走到首次重访索桥。打包与源码预览共用，只走玩家能确认的行动。
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Game } from '../../src/game.ts';
import { packSolo } from '../../src/saves.ts';
import { controls, deliver, letter, sign, start } from './installed.ts';

export async function walkToSnow(game:Game) {
  const {act,go,rest}=controls(game);
  const feed=()=>act({type:'power',deviceId:'lamp',from:'jug',amount:1});
  await go('bridge'); await go('street'); await go('camp');
  await act({type:'mail',move:'send',words:letter});
  await feed(); await go('ridge'); await go('cable'); await go('well');
  await rest(); await feed(); await go('cable'); await go('ridge'); await go('camp');
  await act({type:'mail',move:'take'});
  await go('ridge'); await feed();
  await act({type:'mail',move:'install'});
  await act({type:'lamp',on:false});
  await go('camp'); await act(start);
  await go('ridge'); await go('cable'); await go('well'); await act(deliver);
  await rest(); await go('cable'); await go('ridge'); await go('camp');
  await act(sign); await go('ridge');
  return go('cable');
}

export async function firstSnow() {
  const root=mkdtempSync(join(tmpdir(),'soul-cable-'));
  const file=join(root,'game.sqlite');
  try {
    const game=new Game(file,undefined,'copper-post');
    try {
      const {scene,state}=await walkToSnow(game);
      assert.equal(scene.clock,'19:30');
      assert.equal(scene.encounter?.form,'ray');
      assert.equal(scene.encounter?.phase,'available');
      assert.ok(scene.operator?.working && scene.nightHere);
      assert.equal(scene.keeper?.leg,'up');
      assert.equal(state.balances.jug,6);
      assert.equal(scene.tram?.status,'tied');
    } finally { game.close(); }
    return packSolo(file);
  } finally { rmSync(root,{recursive:true,force:true,maxRetries:3}); }
}

if (import.meta.main && !existsSync('first-snow.soul') && !existsSync('data-snow/game.sqlite')) {
  writeFileSync('first-snow.soul',JSON.stringify(await firstSnow())+'\n',{flag:'wx'});
  console.log('白崖索桥样例已备好。');
}
