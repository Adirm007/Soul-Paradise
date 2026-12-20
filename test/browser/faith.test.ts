import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright-core';
import { kitchen } from './fixture.ts';

function actions(page:Page, touch=false) {
  const click=async(...selectors:string[])=>{
    for (const item of selectors) {
      if (touch) await page.tap(item);
      else await page.click(item);
    }
  };
  const ready=(selector:string)=>page.waitForSelector(selector);
  const read=async()=> (await page.request.post(new URL('/api',page.url()).href,{
    data:{op:'open',saveId:'solo',branchId:'main'},
  })).json();
  const say=async(words:string)=>{
    await page.fill('#words',words);
    await page.press('#words','Enter');
  };
  const fits=async()=>assert.equal(await page.evaluate(()=>['html','header','#modal','#faithSheet'].every(selector=>{
    const e=document.querySelector(selector);
    return !e || e.scrollWidth<=e.clientWidth+1;
  })),true);
  return {click,ready,read,say,fits};
}

test('旅人祈愿日志按足迹得线索，深浅影响预估。传讯术与船结对行动有各自的代价',async t=>{
  const page=await kitchen(t,false,'east-vigil');
  const {click,ready,read,say,fits}=actions(page);
  await click('#faith');
  await ready('#faithSheet');
  assert.match(await page.innerText('#faithSheet'),/垂听者/);
  assert.doesNotMatch(await page.innerText('#faithSheet'),/闭港|红钟|夜王/);
  await click('#wish-echo');
  assert.match(await page.innerText('#faithCheck'),/祷告 −1/);
  await page.keyboard.press('Escape');
  assert.equal((await read()).state.version,0);
  await say('信仰');
  await click('#wish-more-listener','#commitFaith');
  await ready('#faithSheet:has-text("浅信")');
  assert.match(await page.innerText('#faithSheet'),/私语/);
  await click('#wish-echo');
  assert.match(await page.innerText('#faithCheck'),/祷告 −2/);
  await click('#commitFaith');
  await ready('#prose:text("没有回应")');
  assert.equal((await read()).state.lives.player.sanity.current,50);
  await click('[data-go=bridge]','#faith','#wish-chime','#commitFaith');
  await ready('#faithSheet:has-text("红钟")');
  await click('#wish-signal');
  assert.ok(await page.isDisabled('#commitFaith'));
  const line='漆过的桥板还没有干。';
  await page.fill('#petitionWords',line);
  await page.press('#petitionWords','Enter');
  assert.equal((await read()).state.balances.jug,8);
  assert.match(await page.innerText('#faithCheck'),/壶.*7/);
  await click('#commitFaith');
  await ready('#prose:text("钟楼收去")');
  assert.equal((await read()).state.balances.jug,7);
  await click('#inspect');
  assert.ok((await page.innerText('#content')).includes(line));
  await click('#close','[data-go=street]','[data-go=camp]','#faith','#wish-knot','#commitFaith');
  await ready('#faithSheet:has-text("闭港圣母")');
  await fits();
  await click('#wish-veil');
  assert.match(await page.innerText('#faithCheck'),/祷告 −1.*受赠 −2/s);
  await click('#commitFaith');
  await ready('#prose:text("避目")');
  await click('#faith');
  assert.doesNotMatch(await page.innerText('#faithSheet'),/无岸者|夜王/);
  assert.match(await page.innerText('#faithSheet'),/避目/);
  await click('#close','[data-go=street]','#feed','#challenge','#engage');
  await ready('main[data-fight=active] #intent');
  assert.equal(await page.isVisible('#faith'),false);
  await say('祈愿');
  assert.match(await page.innerText('#notice'),/正在对峙/);
});

test('320 像素触屏收起日志后仍能收听。选字和重开不误答，追问后可以按原话回应',async t=>{
  const page=await kitchen(t,true,'east-vigil');
  const {click,ready,read,fits}=actions(page,true);
  await page.setViewportSize({width:320,height:640});
  await fits();
  await click('#drawer','#outfit','#grow','#outfit','#grow','[data-go=bridge]','#faith');
  await fits();
  await click('#wish-gate','#commitFaith');
  await ready('#faithSheet:has-text("掌心的动静")');
  await click('#close','[data-go=street]');
  await ready('#faith[data-mark=pending]');
  assert.equal(await page.getAttribute('#drawer','aria-expanded'),'false');
  const held=(await read()).state;
  await click('#faith');
  await ready('#faithBody:has-text("父亲")');
  await fits();
  await click('#wish-gift');
  assert.match(await page.innerText('#faithCheck'),/壶余 3/);
  await click('#wish-blight');
  assert.match(await page.innerText('#faithCheck'),/神术 −4/);
  await click('#wish-ask');
  const line='请再敲三下。';
  await page.fill('#petitionWords',line);
  await page.dispatchEvent('#petitionWords','compositionstart');
  await page.press('#petitionWords','Enter');
  assert.ok(await page.isDisabled('#commitFaith'));
  await page.dispatchEvent('#petitionWords','compositionend');
  await fits();
  assert.deepEqual((await read()).state,held);
  await click('#commitFaith');
  await ready('#faithBody:has-text("晚了半拍")');
  await page.reload();
  await ready('#faith[data-mark=pending]');
  await click('#faith');
  assert.ok((await page.innerText('#faithBody')).includes(line));
  assert.equal(await page.isVisible('#wish-ask'),false);
  await click('#wish-speak');
  await page.fill('#petitionWords','犹'.repeat(121));
  assert.ok(await page.isDisabled('#commitFaith'));
  const answer='别应声，把灯放在门边。';
  await page.fill('#petitionWords',answer);
  await click('#commitFaith');
  await ready('#prose:text("把灯放在门边")');
  await fits();
  await click('#faith');
  assert.equal(await page.isVisible('#wish-speak'),false);
  const final=await read();
  assert.equal(final.forecast.faith.pending,null);
  assert.equal(final.state.version,held.version+2);
  assert.equal(final.scene.clock,'06:00');
  assert.equal(final.state.balances.jug,held.balances.jug);
  assert.equal(final.steps.at(-1).action.words,answer);
  assert.equal(final.pages.length,0);
});

test('东桥实点 · 点守卫只读他的见闻，托闸和结缘各自预览。桥工、侧闸与简图触点互不遮挡',async t=>{
  const page=await kitchen(t,true,'east-vigil');
  await page.setViewportSize({width:1280,height:720});
  const {click,ready,read,fits}=actions(page,true);
  await click('[data-go=bridge]');
  await ready('#world[data-scene=bridge]');
  const before=await read();
  const hit=async (x:number,y:number,flat=false)=>{
    const area=await page.locator(flat?'#map':'#world').boundingBox();
    assert.ok(area);
    const u=area.x+x*area.width,v=area.y+y*area.height;
    if(flat) await page.touchscreen.tap(u,v);
    else await page.mouse.click(u,v);
  };
  const observe=async()=>{
    await ready('#heading:text("桥头守卫的见闻")');
    assert.match(await page.innerText('#content'),/东桥内街/);
    assert.doesNotMatch(await page.innerText('#content'),/夜生同行者/);
    await fits();
  };
  assert.match(await page.getAttribute('#world','aria-label')??'',/桥头守卫/);
  await hit(.62,.5);
  await observe();
  await click('#seeGate');
  await ready('#wish-gate');
  await click('#close');
  for (const [x,y] of [[.417,.37],[.475,.335]] as const) {
    await hit(x,y);
    await ready('#heading:has-text("麻绳班")');
    await click('#close');
  }
  await hit(.725,.436);
  await ready('#wish-gate');
  await click('#close');
  await page.setViewportSize({width:320,height:674});
  await page.evaluate(()=>document.querySelector<HTMLCanvasElement>('#world')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await ready('#map[data-scene=bridge]');
  assert.match(await page.getAttribute('#map','aria-label')??'',/桥头守卫/);
  await hit(813/1536,443/1024,true);
  await observe();
  await click('#meetGuard');
  await ready('#bondStart');
  assert.match(await page.innerText('#content'),/桥头守卫/);
  await click('#close','#inspect','#seeGuard');
  await observe();
  assert.deepEqual((await read()).state,before.state);
  await click('#close','[data-go=street]');
  await ready('#map[data-scene=street]');
  assert.doesNotMatch(await page.getAttribute('#map','aria-label')??'',/桥头守卫/);
});

test('三维侧闸可直接托住，答复后重访与简图点选一致，回到旧分支仍能选择不同结果',async t=>{
  const page=await kitchen(t,false,'east-vigil');
  const {click,ready,read}=actions(page);
  await click('#outfit','#grow','#outfit','#grow','[data-go=bridge]');
  const gate=async(flat=false)=>{
    const area=await page.locator(flat?'#map':'#world').boundingBox();
    assert.ok(area);
    await page.mouse.click(area.x+area.width*(flat?875/1536:.725),area.y+area.height*(flat?642/1024:.436));
  };
  await ready('#world[data-scene=bridge]');
  await gate();
  await ready('#wish-gate');
  await click('#wish-gate','#commitFaith');
  await ready('#faithSheet:has-text("掌心的动静")');
  await click('#close','[data-go=street]');
  await ready('#faith[data-mark=pending]');
  const before=await read();
  await click('#faith','#wish-press','#commitFaith','[data-go=bridge]');
  await ready('#world[data-scene=bridge]');
  await gate();
  await ready('#heading:text("东桥侧闸")');
  assert.match(await page.innerText('#content'),/指骨.*合拢/);
  const receipt=await read();
  assert.equal(receipt.state.lives.player.sanity.current,50);
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.reload();
  await ready('main[data-render=flat] #sight:has-text("合拢")');
  await ready('#map[data-scene=bridge]');
  await gate(true);
  await ready('#heading:text("东桥侧闸")');
  assert.match(await page.innerText('#content'),/侧闸落地/);
  assert.deepEqual((await read()).state,receipt.state);
  await click('#close','#records');
  const record=page.locator('.entry').filter({hasText:'侧闸落地'});
  await record.locator('button').filter({hasText:'分支'}).click();
  await ready('#faith[data-mark=pending]');
  await click('#faith','#wish-silent','#commitFaith','[data-go=bridge]');
  await ready('main[data-place=bridge]');
  assert.doesNotMatch(await page.innerText('#sight'),/指骨/);
  assert.equal(await page.innerText('#mind'),before.state.lives.player.sanity.current+' / 80');
  assert.deepEqual((await read()).state,receipt.state);
});
