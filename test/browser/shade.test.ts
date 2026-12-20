import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen } from './fixture.ts';
import { snowRoad } from '../fixtures/snow-road.ts';
import { shadeRoad } from '../fixtures/shade-road.ts';

test('三维地图实点索桥平台上的诺尔，跟回营火领运费，重开还认签收单和原信',async t=>{
  const page=await kitchen(t,false);
  await snowRoad(page);
  await shadeRoad(page,undefined,async ()=>{
    const box=(await page.locator('#world').boundingBox())!;
    // 站台东沿，先试空白木板，再点诺尔双手之间的蓝玻璃。
    await page.mouse.click(box.x+box.width*.703,box.y+box.height*.543);
    assert.equal(await page.isVisible('#modal'),false);
    await page.mouse.click(box.x+box.width*.744,box.y+box.height*.504);
  });
  await page.reload();
  await page.waitForSelector('main[data-place=camp] #mail[data-shade=done]');
  assert.equal(await page.innerText('#jugValue'),'6 份');
  await page.click('#mail');
  assert.match(await page.innerText('#shadeSlip'),/下次领件/);
});

test('320 简图 · 文字只打开预览，退件后再领，提前赶到营火，等一段再签收',async t=>{
  const page=await kitchen(t,true);
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(get,this,[kind,...args]);
    };
  });
  await page.setViewportSize({width:320,height:640});
  await page.reload();
  const go=async (place:string)=>{
    await page.tap('[data-go='+place+']');
    await page.waitForSelector('main[data-render=flat] #map[data-scene='+place+']');
  };
  const tap=async (...keys:string[])=>{for(const key of keys) await page.tap('#'+key);};
  const preview=async (line:string)=>{
    await page.fill('#words',line);
    await page.press('#words','Enter');
    await page.waitForSelector('#shadeSlip');
    assert.ok(await page.evaluate(()=>['html','#modal','#content','#mountainBook','#shadeSlip'].every(sel=>{
      const el=document.querySelector(sel)!;
      return el.scrollWidth<=el.clientWidth+1;
    })));
  };
  await go('bridge'); await go('street'); await go('camp');
  await tap('mail','mail-send');
  await page.waitForSelector('#mail[data-status=up]');
  for(let i=0;i<7;i++) await page.tap('#rest:enabled');
  await page.waitForSelector('#mail[data-status=ready]');
  await tap('mail','mail-take','feed');
  await go('ridge');
  await tap('mail','mail-install','switchLight');
  await go('camp');
  await preview('换灯罩');
  await tap('shade-start');
  await preview('退回灯罩');
  assert.equal(await page.getAttribute('#mail','data-shade'),'carry');
  await tap('shade-cancel');
  await page.waitForSelector('#mail[data-shade=offer]');
  await tap('mail','shade-start');
  await go('ridge'); await go('cable'); await go('well');
  await preview('我把这只灯罩交给诺尔，请他帮忙擦亮铜圈。');
  assert.equal(await page.getAttribute('#mail','data-shade'),'carry');
  assert.equal(await page.locator('#eventLine').count(),0);
  await tap('close');
  await preview('交给诺尔');
  await tap('shade-deliver');
  await go('cable'); await go('ridge'); await go('camp');
  await preview('签收');
  assert.match(await page.innerText('#shadeSlip'),/还需 1 段/);
  assert.equal(await page.locator('#shade-sign').count(),0);
  await tap('close','rest');
  await page.waitForSelector('#mail[data-shade=ready]');
  const map=page.locator('#map[data-scene=camp]');
  // 点火堆右边蹲着的诺尔。旧邮箱外的空地不能再打开运单。
  await map.scrollIntoViewIfNeeded();
  const box=(await map.boundingBox())!;
  await map.tap({position:{x:box.width*290/1536,y:box.height*488/1024}});
  assert.equal(await page.locator('#modal[open]').count(),0);
  assert.match(await map.getAttribute('aria-label')??'',/诺尔.*烘手/);
  await map.tap({position:{x:box.width*1250/1536,y:box.height*527/1024}});
  await page.waitForSelector('#shade-sign');
  assert.match(await page.innerText('#shadeSlip'),/7 → 8/);
  await tap('shade-sign');
  await page.waitForSelector('#mail[data-shade=done]');
  assert.equal(await page.innerText('#jugValue'),'8 份');
});
