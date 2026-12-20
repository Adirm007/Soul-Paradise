import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { kitchen } from './fixture.ts';

test('桌面来客名单，试读可取消，同名新建、按编号更新、取回原稿、地图灵活补图',async t=>{
  const page=await kitchen(t,false);
  const click=async (...items:string[])=>{for (const item of items) await page.click(item);};
  await click('#guests','#guestExample');
  await page.waitForSelector('#guestName');
  assert.equal(await page.inputValue('#guestName'),'伊沃');
  assert.match(await page.innerText('#guestSheet'),/伊沃·维恩/);
  await click('#close','#records');
  assert.match(await page.innerText('#content'),/当前分支共 0 步/);
  await click('#close','#guests','#guestExample','#guestConfirm');
  await page.waitForSelector('#guestDetail');
  const first=await page.getAttribute('#guestDetail','data-id');
  assert.ok(first);
  await click('#close');
  await page.waitForSelector('#guestPins [data-guest] img');
  assert.equal(await page.locator('#guestPins img').evaluate((img:HTMLImageElement)=>img.complete && img.naturalWidth>0),true);
  await click('#guestPins [data-guest]','#guestOriginal');
  assert.match(await page.innerText('#guestSheet'),/伊沃·维恩.*两股白麻/s);
  await click('#close','#guests','#guestFilePick');
  await page.setInputFiles('#guestFile',fileURLToPath(new URL('../../examples/伊沃.v2.json',import.meta.url)));
  await page.fill('#guestName','伊沃');
  assert.equal(await page.inputValue('#guestTarget'),'');
  await click('#guestConfirm');
  await page.waitForSelector('#guestDetail');
  const second=await page.getAttribute('#guestDetail','data-id');
  assert.notEqual(second,first);
  await click('#guestEdit');
  assert.equal(await page.inputValue('#guestTarget'),second);
  await page.fill('#guestName','莱恩');
  await page.setInputFiles('#guestPortrait',{name:'试图.png',mimeType:'image/png',buffer:readFileSync(new URL('../../examples/伊沃-肖像.png',import.meta.url))});
  await page.waitForSelector('#guestSheet img[data-art=portrait]');
  await click('#guestConfirm');
  await page.waitForSelector('#guestDetail');
  assert.equal(await page.getAttribute('#guestDetail','data-id'),second);
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#guestExport')]);
  const pack=JSON.parse(readFileSync(await download.path(),'utf8'));
  assert.equal(pack.profile.name,'莱恩');
  assert.equal(pack.original.name,'伊沃·维恩');
  assert.ok(pack.images.portrait);
  assert.ok(!pack.id && !pack.branchId);
  await click('#guestRemove','#guestRemoveConfirm');
  await page.waitForSelector('#guestRoll');
  assert.match(await page.innerText('#guestSheet'),/已离开/);
  await click('#close');
  await page.reload();
  await page.waitForSelector('#guestPins [data-guest]');
  assert.equal(await page.locator('#guestPins [data-guest]').count(),1);
  assert.equal(await page.getAttribute('#guestPins [data-guest]','data-guest'),first);
  assert.equal(await page.innerText('#jugValue'),'8 份');
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(localStorage)),/iVBOR|两股白麻/);
});

test('320 宽触屏，手写原稿和普通肖像，图未加载也能从名单核对，切分支取回首次资料',async t=>{
  const page=await kitchen(t,true);
  await page.setViewportSize({width:320,height:640});
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(get,this,[kind,...args]);
    };
  });
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #take:enabled');
  const tap=async (...items:string[])=>{for (const item of items) await page.tap(item);};
  const fits=async ()=>{
    const box=await page.locator('#modal').evaluate(el=>({
      right:el.getBoundingClientRect().right,
      wide:Array.from(el.querySelectorAll('#guestSheet,.guestBody,.guestForm,.guestFooter,.guestOptions'))
        .filter(item=>item.scrollWidth>item.clientWidth+1).map(item=>item.className),
    }));
    assert.ok(box.right<=320);
    assert.deepEqual(box.wide,[]);
  };
  await tap('#guests');
  await fits();
  await tap('#guestDraftPick');
  await page.fill('#draftName','莉亚');
  await page.fill('#draftBio','在灰港修理打字机。\n<p>这一行按文字显示。</p>');
  await page.fill('#draftGreeting','你有色带吗？');
  await page.press('#draftGreeting','Enter');
  assert.equal(await page.isVisible('#guestConfirm'),false);
  await page.setInputFiles('#draftPortrait',fileURLToPath(new URL('../../examples/伊沃-肖像.png',import.meta.url)));
  await tap('#draftPreview');
  await page.waitForSelector('#guestName');
  await fits();
  assert.equal(await page.inputValue('#guestName'),'莉亚');
  assert.match(await page.innerText('#guestSheet'),/肖像棋子/);
  const box=await page.locator('#guestConfirm').boundingBox();
  assert.ok(box && box.y+box.height<=640);
  await page.selectOption('#guestBirth','night');
  await tap('#guestConfirm');
  await page.waitForSelector('#guestDetail');
  await fits();
  assert.match(await page.innerText('#guestDetail'),/夜生.*<p>这一行按文字显示。<\/p>/s);
  await tap('#guestEdit');
  assert.ok(await page.isDisabled('#guestBirth'));
  await page.fill('#guestName','莉亚 · 长长的名字也不会覆盖右边');
  await tap('[aria-label="移除肖像"]','#guestConfirm');
  await page.waitForSelector('#guestDetail');
  await fits();
  await tap('#close');
  assert.equal(await page.innerText('#guestPins b'),'莉');
  await tap('#records','.entry:has-text("添了一个名字") button:has-text("翻当时")');
  await page.waitForSelector('#guestDetail');
  assert.equal(await page.innerText('#guestDetail h3'),'莉亚');
  assert.equal(await page.isVisible('#guestEdit'),false);
  await tap('#close','#records','.entry:has-text("换了一页") button:has-text("从行动前分支")');
  await page.waitForSelector('#guestPins img');
  await tap('#guestPins [data-guest]');
  await page.waitForSelector('#guestDetail');
  assert.equal(await page.innerText('#guestDetail h3'),'莉亚');
});

test('服务已保存但回执中断，重新连接复用同一编号，草稿、卡图不写入浏览器',async t=>{
  const page=await kitchen(t,false);
  const calls:string[]=[];
  await page.route('**/guests',async route=>{
    const body=route.request().postDataJSON();
    if (body.op==='guestSave') {
      calls.push(body.actionId);
      if (calls.length===1) {
        const result=await route.fetch();
        assert.equal(result.status(),200);
        // 头已经送达，正文只收到开头。
        return route.fulfill({response:result,body:'{"state":'});
      }
    }
    await route.continue();
  });
  await page.click('#guests');
  await page.click('#guestExample');
  await page.click('#guestConfirm');
  await page.waitForSelector('#retry:visible');
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(localStorage)),/iVBOR|伊沃|两股白麻/);
  await page.click('#retry');
  await page.waitForSelector('#guestPins img');
  assert.equal(calls.length,2);
  assert.equal(calls[0],calls[1]);
  assert.equal(await page.locator('#guestPins [data-guest]').count(),1);
  await page.click('#records');
  assert.match(await page.innerText('#content'),/当前分支共 1 步/);
});
