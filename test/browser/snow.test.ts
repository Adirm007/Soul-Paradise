import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen } from './fixture.ts';

test('雪路实走，寄出信件，正午翻回信，领镜装灯，熄灯重开仍有光',async t=>{
  const page=await kitchen(t,false);
  const click=async (...selectors:string[])=>{for (const selector of selectors) await page.click(selector);};
  const pick=async (u:number,v:number)=>{
    const box=(await page.locator('#world').boundingBox())!;
    await page.mouse.click(box.x+u*box.width,box.y+v*box.height);
    await page.waitForSelector('#mountainBook');
  };
  const go=async (place:string)=>{
    await click('[data-go='+place+']');
    await page.waitForSelector('main[data-render=three][data-place='+place+'] #world[data-scene='+place+']');
  };
  await go('bridge');
  await go('street');
  await go('camp');
  await pick(.412,.645); // 营火边的红漆邮箱
  assert.match(await page.innerText('#mountainBook'),/日井镇.*灯芯/s);
  const line='你们那里，能看见自己的影子吗？';
  await page.fill('#letter',line);
  await page.press('#letter','Enter');
  assert.equal(await page.innerText('#jugValue'),'8 份');
  await click('#mail-send');
  await page.waitForSelector('#mail[data-status=up]');
  await click('#feed','#guide');
  await click('[data-stop=ridge]');
  assert.match(await page.innerText('.roadNote'),/无光|提灯/);
  assert.equal(await page.getAttribute('main','data-place'),'camp');
  await click('#walkHere');
  await page.waitForSelector('#world[data-scene=ridge]');
  assert.equal(await page.isVisible('#notice'),false,'寄信提示不该遮挡下一个场景');
  await click('#mail');
  assert.doesNotMatch(await page.innerText('#mountainBook'),/能看见自己的影子/);
  await click('#close');
  await go('cable');
  await go('well');
  assert.match(await page.innerText('#day'),/12:00/);
  await pick(.614,.476); // 诺尔
  assert.match(await page.innerText('#mountainBook'),/能看见自己的影子/);
  await click('#close','#rest');
  await page.waitForSelector('#mail[data-status=down]');
  await click('#mail');
  assert.match(await page.innerText('#mountainBook'),/太阳正照着井沿/);
  await click('#close','#feed');
  await go('cable');
  await go('ridge');
  await go('camp');
  await click('#mail','#mail-take');
  await page.waitForSelector('#mail[data-status=carried]');
  await go('ridge');
  await page.waitForSelector('main[data-lit=false]');
  await click('#mail');
  assert.match(await page.innerText('#mountainBook'),/点灯|照亮/);
  await click('#close','#feed','#mail','#mail-install');
  await page.waitForSelector('#mail[data-status=installed]');
  await click('#switchLight');
  await page.waitForSelector('#switchLight:has-text("点灯")');
  await page.reload();
  await page.waitForSelector('main[data-render=three][data-lit=true] #world[data-scene=ridge]');
  assert.match(await page.innerText('#environment'),/聚落外.*镜灯/);
  assert.match(await page.innerText('#day'),/永夜/);
  await click('#lighting');
  assert.match(await page.innerText('#lightKey'),/镜灯/);
});

test('320 宽简图，点击营火邮箱、改信、旁观七段，触摸取镜与装灯',async t=>{
  const page=await kitchen(t,true);
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(get,this,[kind,...args]);
    };
  });
  await page.setViewportSize({width:320,height:640});
  await page.reload();
  const tap=async (...selectors:string[])=>{for(const selector of selectors) await page.tap(selector);};
  const go=async (id:string)=>{
    await tap('[data-go='+id+']');
    await page.waitForSelector('main[data-render=flat] #map[data-scene='+id+']');
  };
  await go('bridge'); await go('street'); await go('camp');
  const box=(await page.locator('#map').boundingBox())!;
  await page.touchscreen.tap(box.x+box.width*488/1536,box.y+box.height*480/1024);
  await page.waitForSelector('#letter');
  await page.fill('#letter','雪'.repeat(121));
  await tap('#mail-send');
  assert.equal(await page.getAttribute('#mail','data-status'),'idle');
  await tap('#close');
  const write=async (text:string)=>{await page.fill('#words',text); await page.press('#words','Enter');};
  await write('先不要寄出信件。');
  assert.equal(await page.getAttribute('#mail','data-status'),'idle');
  if (await page.isVisible('#modal')) await tap('#close');
  const words='小心，桥那头起了雾。';
  await write('寄信：'+words);
  assert.equal(await page.inputValue('#letter'),words);
  const fits=()=>page.evaluate(()=>['html','#modal','#mountainBook','#routeBook'].every(sel=>{
    const el=document.querySelector(sel);
    return !el || el.scrollWidth<=el.clientWidth+1;
  }));
  assert.ok(await fits());
  await tap('#mail-send');
  await page.waitForSelector('#mail[data-status=up]');
  await tap('#rest');
  await page.waitForSelector('#mail[data-status=away]');
  await tap('#mail');
  assert.doesNotMatch(await page.innerText('#mountainBook'),/日井镇回信|正照着井沿/);
  await tap('#close');
  for(let i=1;i<7;i++) await tap('#rest:enabled');
  await page.waitForSelector('#mail[data-status=ready]');
  await tap('#mail');
  assert.match(await page.innerText('#mountainBook'),/桥那头起了雾.*正照着井沿/s);
  assert.ok(await fits());
  await tap('#mail-take');
  await page.waitForSelector('#mail[data-status=carried]');
  await tap('#feed','#guide');
  assert.ok(await fits());
  await tap('#close');
  await go('ridge');
  await tap('#mail','#mail-install');
  await page.waitForSelector('#mail[data-status=installed]');
  await tap('#switchLight','#lighting');
  await page.waitForSelector('#lightKey:has-text("镜灯")');
  await go('cable'); await go('well');
  assert.match(await page.innerText('#environment'),/聚落内.*营火/);
  assert.ok(await fits());
});
