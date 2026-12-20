import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen } from './fixture.ts';
import type { Page } from 'playwright-core';

async function read(page:Page,branchId='main') {
  return (await page.request.post(new URL('/api',page.url()).href, {
    data:{op:'open',saveId:'solo',branchId},
  })).json();
}

test('桌面从行装查看强化预期，换上萤石、光球并在旧街无灯移位，刷新仍能借光', async t=>{
  const page=await kitchen(t,false);
  const press=async (...steps:string[])=>{for(const selector of steps) await page.click(selector);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  await wait('#world[data-scene=kitchen]');
  await press('#outfit');
  assert.match(await page.innerText('#kitStats'),/生命.*8.*体力.*5/s);
  assert.match(await page.innerText('#growth'),/生命.*9/);
  await press('[data-kit=tide]');
  assert.match(await page.innerText('#kitDetail'),/沿途祷告.*拱洞/);
  assert.equal(await page.isVisible('#equip'),false);
  await page.keyboard.press('Escape');
  assert.equal((await read(page)).state.version,0);
  await press('#outfit','#grow');
  await wait('#jugValue:text("7 份")');
  await press('#outfit','[data-kit=wisp]','#equip');
  await wait('#unequip');
  assert.match(await page.innerText('#kitStats'),/9.*9/);
  await press('#close','[data-go=bridge]','[data-go=street]','#outfit');
  const preview=await page.innerText('#kitDetail');
  assert.match(preview,/光球/);
  assert.match(preview,/壶.*6 份/);
  assert.equal((await read(page)).state.balances.jug,7);
  await press('#invoke');
  await wait('#challenge');
  await press('#lighting');
  assert.match(await page.innerText('#lightKey'),/光球.*2 段/);
  assert.equal(await page.innerText('#bottle'),'壶 6 份');
  await press('#challenge','#engage');
  await wait('[data-move=invoke]');
  await press('[data-move=invoke]');
  assert.match(await page.innerText('#outcome'),/生命 9.*壶.*5 份/s);
  assert.equal((await read(page)).state.balances.jug,6);
  await press('[data-cell="4"]','#execute');
  await wait('#field[data-position="4"]');
  await page.reload();
  await wait('#world[data-scene=street]');
  const {scene,forecast}=await read(page);
  assert.deepEqual(scene.wisp.origin,scene.ground.tiles[3]);
  assert.notDeepEqual(scene.ground.actor,scene.wisp.origin);
  assert.equal(forecast.gear.equipped,'wisp');
  await press('[data-move=invoke]','#execute');
  await wait('#outfit:enabled');
  const updated=await read(page);
  assert.deepEqual(updated.scene.wisp.origin,updated.scene.ground.actor);
  assert.equal(updated.state.balances.jug,5);
  assert.equal(updated.pages.length,0);
});

async function say(page:Page,line:string) {
  await page.fill('#words',line);
  await page.press('#words','Enter');
}

test('触屏收起日志仍能阵风喊话，拱洞治愈潮汐预览与施术一致，旅途记录标明独立代价',async t=>{
  const page=await kitchen(t,true);
  const tap=async (...steps:string[])=>{for(const selector of steps) await page.tap(selector);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  await page.setViewportSize({width:320,height:640});
  await tap('#drawer','#outfit','[data-kit=wind]','#equip');
  await wait('#unequip');
  await tap('#close','[data-go=bridge]','[data-go=street]','#feed','#outfit');
  assert.match(await page.innerText('#kitDetail'),/铜铃.*体力余 3/s);
  await tap('#invoke');
  await wait('#trace:text("喊话")');
  await tap('#challenge','#engage');
  await wait('main[data-fight=active]');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tap('#outfit','[data-kit=wisp]');
  assert.match(await page.innerText('#kitDetail'),/正在对峙/);
  assert.equal(await page.isVisible('#equip'),false);
  await tap('#close','[data-move=call]','#execute');
  await wait('[data-fight=peace]');
  await tap('#drawer','#listen','#commit');
  await wait('[data-place=arch]');
  await say(page,'装备回声绳结');
  await tap('#equip');
  await wait('#unequip');
  await tap('#close','#challenge','#engage','[data-move=pulse]','#execute');
  await wait('#tactics[data-health="7"]');
  const before=await read(page);
  await say(page,'治愈潮汐');
  assert.match(await page.innerText('#outcome'),/生命 7.*理智 36/);
  assert.deepEqual((await read(page)).state,before.state);
  await say(page,'确认');
  await wait('#mind:text("36 / 76")');
  assert.match(await page.innerText('#day'),/07:00/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tap('#records');
  assert.match(await page.locator('.entry').first().innerText(),/治愈潮汐[\s\S]*神术 −2/);
  assert.doesNotMatch(await page.locator('.entry').first().innerText(),/祷告|受赠/);
  await tap('#close');
  await page.reload();
  await wait('[data-move=invoke]');
  assert.match(await page.innerText('#vitals'),/生命 7/);
  assert.equal((await read(page)).state.version,before.state.version+1);
});

test('简图拨钟延缓预告，换装不返还，刷新后对峙用过的钟无法再省灯油',async t=>{
  const page=await kitchen(t,true);
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2' ? null : Reflect.apply(get,this,[kind,...args]);
    } as typeof get;
  });
  await page.reload();
  const tap=async (...steps:string[])=>{for(const selector of steps) await page.tap(selector);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  await wait('main[data-render=flat]');
  await wait('#outfit:enabled');
  await tap('[data-go=bridge]','[data-go=street]','#outfit','[data-kit=wisp]','#equip','#invoke','#lighting');
  await wait('#lightKey:text("光球")');
  await tap('#outfit','[data-kit=bell]','#equip');
  await wait('#unequip');
  assert.match(await page.innerText('#kitDetail'),/先点亮提灯/);
  await tap('#close','#challenge','#engage','[data-move=invoke]');
  assert.match(await page.innerText('#outcome'),/迟来的钟.*踏影.*推迟一拍/);
  assert.match(await page.getAttribute('[data-cell="3"]','aria-label') ?? '',/光球/);
  await tap('#execute');
  await wait('[data-move=invoke].unready');
  await page.reload();
  await wait('[data-move=invoke].unready');
  assert.match(await page.innerText('#intent'),/踏影/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tap('[data-move=invoke]');
  assert.match(await page.innerText('#outcome'),/已经响过/);
  assert.ok(!await page.isVisible('#execute'));
  await tap('[data-move=leave]','#execute');
  await wait('[data-fight=withdrawn]');
  await tap('#feed','#outfit');
  assert.match(await page.innerText('#kitDetail'),/已经沉默/);
  assert.ok(!await page.isVisible('#invoke'));
});

test('阵风致命时，从遇险前分支只回到这一拍，原支保存残魂、交互结果和灯油',async t=>{
  const page=await kitchen(t,false);
  const click=async (...steps:string[])=>{for(const selector of steps) await page.click(selector);};
  const wait=(selector:string)=>page.waitForSelector(selector);
  await click('#outfit','[data-kit=wind]','#equip');
  await wait('#unequip');
  await click('#close','[data-go=bridge]','[data-go=street]','#feed','[data-go=arch]','#challenge','#engage');
  await click('[data-move=pulse]','#execute');
  await wait('#tactics[data-health="7"]');
  await click('[data-move=guard]','#execute');
  await wait('#intent:text("合拱")');
  const held=await read(page);
  await click('[data-move=invoke]');
  assert.match(await page.innerText('#outcome'),/致命.*生命 0.*第九拱 5/);
  await click('#execute');
  await wait('[data-mood=fallen]');
  const lost=await read(page);
  assert.equal(lost.state.lives.player.remains,2);
  assert.match(lost.steps.at(-1).label,/铁环.*阵风.*倒在/);
  assert.equal(lost.scene.remaining,2);
  assert.equal(await page.isDisabled('#outfit'),true);
  await page.reload();
  await click('#retryLife');
  await wait('[data-fight=active]');
  const original=await read(page);
  assert.deepEqual(original.state,lost.state);
  assert.equal(original.branches.length,2);
  const retry=await read(page,original.branches[1].branchId);
  assert.deepEqual(retry.state,held.state);
  assert.deepEqual(retry.scene,held.scene);
  assert.equal(retry.forecast.gear.equipped,'wind');
  await click('[data-move=leave]','#execute');
  await wait('[data-fight=withdrawn]');
  assert.equal((await read(page,retry.branchId)).scene.encounter.health,7);
  await click('#records');
  await page.selectOption('dialog select','main');
  await wait('[data-mood=fallen]');
  assert.deepEqual((await read(page)).state,lost.state);
});
