import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright-core';
import { kitchen } from './fixture.ts';

function play(page:Page) {
  const choose=async (...selectors:string[])=>{
    for(const selector of selectors) {
      const button=page.locator(selector);
      if (await page.evaluate(()=>navigator.maxTouchPoints)) await button.tap();
      else await button.click();
    }
  };
  const read=async (branchId='main')=>(await page.request.post(new URL('/api',page.url()).href,{
    data:{op:'open',saveId:'solo',branchId},
  })).json();
  const say=async (line:string)=>{
    await page.fill('#words',line);
    await page.press('#words','Enter');
  };
  const wait=(selector:string)=>page.waitForSelector(selector);
  return {choose,wait,read,say};
}

test('桌面拱洞循迹，夜生者见闻与旅人分开。切换到叠影鹿，重开停表、撤离再追和分支仍指向同一只',async t=>{
  const page=await kitchen(t,false,'shadows-5');
  const {choose,wait,read,say}=play(page);
  await wait('#world[data-scene=kitchen]');
  await choose(...Array(5).fill('#rest'),'[data-go=bridge]','[data-go=street]','[data-go=arch]');
  await wait('#world[data-scene=arch]');
  assert.equal(await page.isVisible('#tracks'),false);
  await choose('#eyes');
  await wait('#heading:text("各人见闻")');
  assert.match(await page.innerText('#content'),/灰额叠影鹿/);
  assert.doesNotMatch(await page.innerText('#prose'),/灰额|叠影/);
  await choose('#close','#feed');
  await wait('#tracks');
  const original=await read();
  // 1280×720 的拱洞全景，旅人前方的青色蹄印，在第八格中央。
  const map=await page.locator('#world').boundingBox();
  assert.ok(map);
  await page.mouse.click(map.x+map.width*.49,map.y+map.height*.645);
  await wait('#trails');
  assert.match(await page.innerText('#content'),/第九拱[\s\S]*白蹄沿阴鹿[\s\S]*灰额叠影鹿/);
  assert.doesNotMatch(await page.innerText('#content'),/夜王|wild-|等级/);
  await page.keyboard.press('Escape');
  assert.deepEqual((await read()).state,original.state);
  await say('足迹');
  await page.locator('[data-track]').filter({hasText:'灰额'}).press('Enter');
  await wait('#foe:text("灰额叠影鹿")');
  assert.match(await page.innerText('#trace'),/影子/);
  assert.equal(await page.innerText('#day'),'第 1 日 · 09:00 · 永夜');
  const target=await read();
  assert.equal(target.scene.encounter.form,'deer');
  await choose('#retell');
  await wait('#page:text("1 / 1")');
  await choose('#challenge');
  assert.match(await page.innerText('#heading'),/灰额叠影鹿/);
  await choose('#engage','[data-move=pulse]','#execute');
  await wait('#intent:text("叠影·回身")');
  const held=await read();
  assert.equal(held.pages.length,1);
  assert.equal(held.pages[0].requests,0);
  assert.match(held.pages[0].text,/灰额叠影鹿/);
  assert.equal(await page.isVisible('#tracks'),false);
  await page.reload();
  await wait('#world[data-scene=arch]');
  await wait('#intent:text("叠影·回身")');
  await say('追踪第九拱');
  assert.match(await page.innerText('#notice'),/正在对峙/);
  assert.deepEqual((await read()).state,held.state);
  await choose('[data-move=leave]','#execute','#tracks','[data-track="ninth-arch"]');
  await wait('#foe:text("第九拱")');
  await say('追踪灰额叠影鹿');
  await wait('main[data-fight=withdrawn]');
  const back=await read();
  assert.equal(back.scene.encounter.id,target.scene.encounter.id);
  assert.equal(back.scene.encounter.health,held.scene.encounter.health);
  assert.deepEqual(back.scene.encounter.gauge,held.scene.encounter.gauge);
  assert.equal(back.scene.clock,'09:30');
  await choose('#records');
  const first=page.locator('dialog .entry').filter({hasText:'第 '+target.state.version+' 步'});
  await first.getByText('从行动前分支').click();
  await wait('#foe:text("第九拱")');
  const main=await read();
  assert.deepEqual(main.scene,back.scene);
  assert.deepEqual((await read(main.branches[1].branchId)).scene,original.scene);
});

test('320 宽触屏简图点浅滩蹄印，日志收起时切目标、收魂、回城查交班记录，无横向溢出',async t=>{
  const page=await kitchen(t,true,'midnight');
  const {choose,wait,read,say}=play(page);
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2' ? null : Reflect.apply(get,this,[kind,...args]);
    } as typeof get;
  });
  await page.setViewportSize({width:320,height:640});
  await page.reload();
  await wait('main[data-render=flat]');
  await choose('#drawer',...Array(5).fill('#rest'),'[data-go=bridge]','[data-go=street]','[data-go=arch]','#feed');
  await wait('#tracks');
  const bounds=await page.locator('#map').boundingBox();
  assert.ok(bounds);
  await page.touchscreen.tap(bounds.x+553*bounds.width/1536,bounds.y+767*bounds.height/1024);
  await wait('#trails');
  const checkWidth=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
    Array.from(document.querySelectorAll('#contact,#modal[open]')).every(el=>el.scrollWidth<=el.clientWidth+1));
  assert.ok(await checkWidth());
  await choose('[data-track]:has-text("灰额沿阴鹿")');
  await wait('#foe:text("灰额沿阴鹿")');
  assert.ok(await checkWidth());
  assert.equal((await read()).scene.encounter.form,'deer');
  await choose('#challenge','#engage','[data-move=pulse]','#execute','[data-move=pulse]','#execute');
  await wait('#claim');
  assert.ok(await checkWidth());
  await choose('#tracks','[data-track=ninth-arch]');
  await wait('#foe:text("第九拱")');
  await choose('#tracks','[data-track]:has-text("残魂")','#claim');
  await wait('main[data-fight=collected]');
  assert.equal((await read()).state.balances.jug,8);
  assert.ok(await checkWidth());
  await choose('#tracks','[data-track=ninth-arch]');
  await wait('#foe:text("第九拱")');
  await choose('#tracks');
  assert.doesNotMatch(await page.innerText('#trails'),/灰额沿阴鹿/);
  assert.match(await page.innerText('#trails'),/白蹄沿阴鹿/);
  await choose('#close','[data-go=street]','[data-go=bridge]','#drawer','#hunt');
  await wait('#heading:text("猎队交班记录")');
  assert.match(await page.innerText('#content'),/旧街.*1 份[\s\S]*拱洞.*0 份/);
  assert.ok(await checkWidth());
  await choose('#close','[data-go=kitchen]');
  await say('交班记录');
  assert.match(await page.innerText('#content'),/累计.*1 份/);
  assert.equal((await read()).pages.length,0);
});
