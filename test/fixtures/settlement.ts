// 灰港首个清晨。用同一份临时档记录勘察、停梯扩张与旧街日出，不改写快照。
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import type { Action } from '../../src/rules.ts';
import { startGame } from '../../src/server.ts';
import { surveyEast } from './survey.ts';

const output=process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'soul-settlement-'));
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome'});
const server=await startGame({file:':memory:',port:0,seed:'east-vigil'});
try {
  const errors:string[]=[];
  async function open(mobile=false) {
    const page=await browser.newPage({
      viewport:mobile ? {width:320,height:640} : {width:1280,height:720},
      hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',
    });
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
    await page.goto(server.url);
    return page;
  }
  async function shot(page:Page,name:string) {
    await page.mouse.move(1,1);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
    });
    assert.ok(await page.evaluate(()=>['html','#modal','#content','#councilSheet','#rosterSheet'].every(selector=>{
      const el=document.querySelector(selector);
      return !el || el.scrollWidth<=el.clientWidth+1;
    })),name+' 横向溢出');
    await page.screenshot({path:join(output,name+'.jpg'),type:'jpeg',quality:94});
    console.log(name,await page.innerText('#day'));
  }
  console.log(browser.version(),output);
  const page=await open();
  const main={saveId:'solo',branchId:'main'};
  async function api(data:object) {
    const response=await page.request.post(server.url+'/api',{data:{...main,...data}});
    assert.ok(response.ok(),JSON.stringify(data));
    return response.json();
  }
  async function say(text:string) {
    await page.fill('#words',text);
    await page.press('#words','Enter');
  }
  async function council() {
    await say('东桥计划');
    await page.waitForSelector('#councilSheet');
  }
  async function closeSheet() {
    if (await page.isVisible('#modal')) await page.keyboard.press('Escape');
    await page.locator('#modal').waitFor({state:'hidden'});
  }
  async function sign(order:'outpost'|'save') {
    await council();
    await page.click('#order-'+order);
    const sent=page.waitForResponse(response=>{
      const request=response.request();
      return response.url()===server.url+'/api' && request.method()==='POST' &&
        request.postDataJSON().action?.order===order;
    });
    await page.click('#signOrder');
    const view=await (await sent).json();
    assert.ok(view.result?.ok,JSON.stringify(view.result??view.error));
    assert.equal(view.steps.at(-1).action.order,order);
    await page.waitForSelector('#words:enabled');
    await closeSheet();
  }

  await page.waitForSelector('#world[data-scene=kitchen]');
  await council();
  await shot(page,'council');
  await closeSheet();
  let version=0;
  async function act(action:Action) {
    const view=await api({op:'act',actionId:'survey-'+version,expectedVersion:version,action});
    assert.ok(view.result?.ok,JSON.stringify({action,result:view.result}));
    assert.ok(view.state.lives.player.alive);
    version=view.state.version;
  }
  await surveyEast(act);
  await page.reload();
  await page.waitForSelector('#world[data-scene=kitchen]');
  await sign('outpost');
  const watchVersion=(await api({op:'open'})).state.version;
  await api({op:'fork',atVersion:watchVersion,newBranch:'lantern'});
  await page.reload();
  await page.click('#records');
  await page.selectOption('[aria-label=切换分支]','lantern');
  await page.click('[data-go=bridge]');
  await page.click('[data-go=street]');
  await page.click('#feed');
  await page.waitForSelector('main[data-lit=true] #world[data-scene=street]');
  await page.waitForSelector('#prose:has-text("蓝棚")');
  await shot(page,'outpost');
  await page.click('#records');
  await page.selectOption('[aria-label=切换分支]','main');
  await page.waitForSelector('#world[data-scene=kitchen]');
  assert.equal((await api({op:'open'})).state.version,watchVersion);
  await sign('save');
  await council();
  await shot(page,'waiting');
  await closeSheet();
  await say('查看日程');
  await page.getByRole('button',{name:'结算一日',exact:true}).click();
  await page.waitForSelector('#day:has-text("第 2 日")');
  await council();
  await shot(page,'ledger');
  await page.click('#roster');
  await page.waitForSelector('#rosterSheet:has-text("06:00 出城")');
  await shot(page,'roster');
  const clerk=await open(true);
  await clerk.waitForSelector('#world[data-scene=kitchen]');
  await clerk.fill('#words','班表');
  await clerk.press('#words','Enter');
  await clerk.waitForSelector('#delegate');
  assert.equal(await clerk.locator('#delegate').evaluate(el=>{
    const modal=el.closest('dialog')!;
    return el.getBoundingClientRect().bottom<=modal.getBoundingClientRect().bottom;
  }),true);
  await shot(clerk,'roster-mobile');
  await clerk.close();
  await closeSheet();

  // 新一天的日程会补亮提灯。熄灯后再出门，让光源和城界都可复核。
  if ((await api({op:'open'})).scene.lampOn) await say('熄灯');
  await page.click('[data-go=bridge]');
  await page.click('[data-go=street]');
  await page.waitForSelector('#world[data-scene=street]');
  const {scene}=await api({op:'open'});
  assert.equal(scene.here.settled,true);
  assert.equal(scene.here.source,'sun');
  assert.equal(scene.here.canSpawn,false);
  assert.equal(scene.lampOn,false);
  await shot(page,'sunrise');
  await page.click('#boundary');
  await page.waitForSelector('#areaKey:has-text("聚落内")');
  await shot(page,'boundary');

  const phone=await open(true);
  await phone.waitForSelector('#world[data-scene=street]');
  await phone.tap('#drawer[aria-expanded=true]');
  await phone.tap('#boundary');
  await phone.waitForSelector('#areaKey:has-text("聚落内")');
  await shot(phone,'sunrise-mobile');
  await phone.close();

  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #map[data-scene=street]');
  await page.click('#boundary');
  await page.waitForSelector('#map[data-scene=street]');
  await shot(page,'sunrise-flat');
  const trail=await open();
  await trail.waitForSelector('#world[data-scene=street]');
  await trail.click('[data-go=camp]');
  await trail.waitForSelector('#world[data-scene=camp]');
  await trail.click('#boundary');
  await trail.waitForSelector('#areaKey:has-text("聚落外")');
  await trail.waitForSelector('#prose:has-text("首班车停在营火")');
  await shot(trail,'caravan');
  await trail.close();
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
