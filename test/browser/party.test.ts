import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen } from './fixture.ts';
import { bringGuide, faceDeer, inspectGuide } from '../fixtures/escort-road.ts';
import { snowRoad } from '../fixtures/snow-road.ts';
import { shadeRoad } from '../fixtures/shade-road.ts';
import type { Page } from 'playwright-core';

async function checkPins(page:Page) {
  const blocked=await page.evaluate(async ()=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const pins=document.querySelector('#guestPins')!;
    const box=pins.getBoundingClientRect();
    if (!(box.width && box.height)) return ['名单不可见'];
    if (box.right>innerWidth+1 || pins.scrollWidth>pins.clientWidth+1) return ['名单超出画面'];
    const controls=document.querySelectorAll('.spot,.spot i,#mail,#tram,#arrange,#layers button,#routes button,#legend,#postalNote,#bearing,#lookAt,.place h1');
    return [...controls].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width && r.height && r.x<box.right && r.right>box.x && r.y<box.bottom && r.bottom>box.y;
    }).map(el=>el.id||el.closest('.spot')?.getAttribute('data-item')||el.textContent);
  });
  assert.deepEqual(blocked,[],page.viewportSize()!.width+' 宽的姓名牌挡住了控件');
}

test('地窖援护 · 同伴的画稿不参与家具遮挡检测，转镜头和布置后仍在场',async t=>{
  const page=await kitchen(t,false);
  await bringGuide(page);
  await page.click('[data-go=cellar]');
  await page.click('#feed');
  const cellar='main[data-render=three][data-lit=true] #world[data-scene=cellar][aria-label*="伊沃"]';
  await page.waitForSelector(cellar,{timeout:3000});
  const clock=await page.innerText('#day');
  for (let turn=0;turn<4;turn++) {
    await page.click('#turnRight');
    await page.waitForSelector(cellar);
  }
  await page.click('#arrange');
  await page.waitForSelector('#placement[data-saved=true]');
  await page.click('#finishDecor');
  await page.waitForSelector(cellar);
  assert.equal(await page.innerText('#day'),clock);
});

test('来客补图 · 透明棋子用银框肖像，删图后用首字，在原记录另开分支仍认同一人',async t=>{
  const page=await kitchen(t,false);
  const id=await bringGuide(page);
  const edit=async ()=>{
    await page.click('#guests');
    await page.click('.guestRow');
    await page.click('#guestEdit');
  };
  const save=async ()=>{
    await page.click('#guestConfirm');
    await page.waitForSelector('#guestDetail[data-id="'+id+'"]');
    await page.click('#close');
  };
  const map=(art:string)=>page.locator('#world[data-scene=bridge][data-escort="'+art+'"]');
  // 只比较银框内外的像素。分支切换提示和日志会改变画面其他部位。
  const badge=()=>page.screenshot({clip:{x:368,y:335,width:60,height:66}});
  const inspect=async ()=>{
    await page.mouse.click(396,365);
    await page.waitForSelector('#guestDetail[data-id="'+id+'"]');
    await page.click('#close');
  };
  await page.click('[data-go=bridge]');
  await map('token').waitFor({timeout:3000});
  await edit();
  const empty=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]!);
  await page.setInputFiles('#guestToken',{name:'空棋子.png',mimeType:'image/png',buffer:Buffer.from(empty,'base64')});
  await page.waitForFunction(()=>document.querySelector<HTMLImageElement>('#guestSheet img[data-art=token]')?.naturalWidth===300);
  await save();
  await map('portrait').waitFor({timeout:3000});
  const portrait=await badge();
  await inspect();
  // 同一份透明原图在队伍和在场名单里也应退到肖像，不能把首字藏在一片空白后面。
  await page.click('#party');
  await page.waitForSelector('[data-member="'+id+'"] .partyFace img[data-art=portrait]',{timeout:2500});
  await page.click('#close');
  await page.click('[data-go=kitchen]');
  await page.waitForSelector('#guestPins [data-guest="'+id+'"] .guestToken[data-art=portrait]',{timeout:2500});
  await page.click('[data-go=bridge]');
  await map('portrait').waitFor();
  await edit();
  await page.click('[aria-label="移除地图棋子"]');
  await page.click('[aria-label="移除肖像"]');
  await save();
  await map('name').waitFor({timeout:3000});
  assert.ok(!portrait.equals(await badge()),'删图后仍画着旧肖像');
  await inspect();
  await page.click('#records');
  await page.locator('.entry:has-text("换了一页") button:has-text("从行动前分支")').first().click();
  await map('portrait').waitFor({timeout:3000});
  assert.ok(portrait.equals(await badge()),'分支前后的同一张肖像没有还原');
  await inspect();
  await page.click('#party');
  await page.waitForSelector('[data-member="'+id+'"][data-following=true]');
});

test('损坏的棋子 · 暂用肖像，同地看图层不反复取图，换地点恢复本人棋子',async t=>{
  const page=await kitchen(t,false);
  const id=await bringGuide(page);
  await page.click('[data-go=bridge]');
  await page.waitForSelector('#world[data-scene=bridge][data-escort=token]');
  let tokens=0,portraits=0;
  await page.route('**/api',async route=>{
    const body=route.request().postDataJSON();
    if (body.op==='guestArt' && body.id===id) {
      if (body.portraitOnly) portraits++;
      else if (++tokens===1) return route.fulfill({json:{image:'iVBORw0KGgo='}});
    }
    await route.continue();
  });
  await page.reload();
  await page.waitForSelector('#world[data-scene=bridge][data-escort=portrait]');
  await page.mouse.click(396,365);
  await page.waitForSelector('#guestDetail[data-id="'+id+'"]');
  await page.click('#close');
  await page.click('#lighting');
  await page.click('#boundary');
  assert.deepEqual([tokens,portraits],[1,1]);
  await page.click('[data-go=hall]');
  await page.waitForSelector('#world[data-scene=hall][data-escort=token]',{timeout:3000});
  await page.click('[data-go=bridge]');
  await page.waitForSelector('#world[data-scene=bridge][data-escort=token]');
  await page.mouse.click(396,355);
  await page.waitForSelector('#guestDetail[data-id="'+id+'"]');
  assert.deepEqual([tokens,portraits],[2,1]);
  assert.match(await page.innerText('#day'),/06:00/);
});

test('迟到的棋子 · 缺图时能看资料，原分支的图片送达不会覆盖新分支',async t=>{
  const page=await kitchen(t,false);
  const id=await bringGuide(page);
  const click=async (...items:string[])=>{for(const item of items) await page.click(item);};
  await click('[data-go=bridge]');
  await page.waitForSelector('#world[data-scene=bridge][data-escort=token]');
  const held=Promise.withResolvers<void>();
  const sent=Promise.withResolvers<void>();
  let tries=0;
  await page.route('**/api',async route=>{
    const body=route.request().postDataJSON();
    if (body.op!=='guestArt' || body.id!==id) return route.continue();
    if (++tries<=2) return route.fulfill({json:{image:null}});
    if (tries===3) {
      const original=await route.fetch();
      await held.promise;
      await route.fulfill({response:original});
      sent.resolve();
    } else await route.continue();
  });
  try {
    await page.reload();
    await page.waitForSelector('#world[data-scene=bridge][data-escort=name]');
    await page.mouse.click(396,365);
    await page.waitForSelector('#guestDetail[data-id="'+id+'"]');
    assert.equal(tries,2);
    await click('#close','[data-go=hall]');
    await page.waitForSelector('#world[data-scene=hall][data-escort=name]');
    assert.equal(tries,3);
    await click('#records');
    await page.getByRole('button',{name:'从开局分支'}).click();
    await page.waitForSelector('#world[data-scene=kitchen]');
    await click('#guests','#guestExample','[aria-label="移除地图棋子"]','#guestConfirm');
    const next=await page.getAttribute('#guestDetail','data-id');
    assert.ok(next && next!==id);
    await click('#guestTravel','[data-member=night] .partyWait');
    await page.waitForSelector('[data-member=night][data-following=false]');
    await click('#close','[data-go=bridge]');
    await page.waitForSelector('#world[data-scene=bridge][data-escort=portrait]');
    held.resolve();
    await sent.promise;
    await click('#boundary','#boundary');
    await page.mouse.click(396,365);
    await page.waitForSelector('#guestDetail[data-id="'+next+'"]');
    assert.equal(await page.getAttribute('#world','data-escort'),'portrait');
  } finally { held.resolve(); }
});

test('夜生者留守后，向导一人出现在护送预览、速度条和本拍结果里',async t=>{
  const page=await kitchen(t,false);
  const click=async (...items:string[])=>{for (const item of items) await page.click(item);};
  await bringGuide(page);
  await click('[data-go=bridge]','[data-go=street]','#feed');
  await page.waitForSelector('#challenge');
  await page.fill('#words','护送回城');
  await page.press('#words','Enter');
  await page.waitForSelector('#commit');
  assert.match(await page.innerText('dialog'),/伊沃/);
  await click('#close','#challenge');
  assert.match(await page.innerText('dialog'),/伊沃/);
  await click('#engage');
  await page.waitForSelector('main[data-fight=active]');
  assert.match(await page.innerText('#initiative'),/你.*伊沃.*沿阴鹿.*你/);
  assert.match(await page.innerText('#gauges'),/伊沃/);
  await click('#party');
  assert.ok(await page.isDisabled('.partyWait'));
  await click('#close','[data-move=guard]');
  assert.match(await page.innerText('#outcome'),/伊沃/);
  await click('#execute');
  await page.waitForFunction(()=>document.getElementById('prose')?.textContent?.includes('伊沃'));
  assert.match(await page.innerText('#day'),/06:00/);
});

test('来客援护 · 点旧街九格左侧的伊沃只查他的资料，移位预览仍在',async t=>{
  const page=await kitchen(t,false);
  const id=await faceDeer(page);
  await inspectGuide(page,id);
});

test('同名换人 · 有棋子和无图的伊沃分别留守，原支和新支的援护画稿、编号和实点相符',async t=>{
  const page=await kitchen(t,false);
  const click=async (...items:string[])=>{for (const item of items) await page.click(item);};
  const first=await bringGuide(page);
  await click('#guests','#guestDraftPick');
  await page.fill('#draftName','伊沃');
  await click('#draftPreview','#guestConfirm');
  const second=await page.getAttribute('#guestDetail','data-id');
  assert.ok(second && second!==first);
  await click('#guestTravel');
  const leave=async (who:string)=>{
    const member='[data-member="'+who+'"]';
    await click(member+' .partyWait');
    await page.waitForSelector(member+'[data-following=false]');
    await click('#close','[data-go=bridge]','[data-go=street]');
    await page.waitForSelector('#world[data-scene=street]:not([data-escort])');
    assert.doesNotMatch(await page.getAttribute('#world','aria-label')??'',/在你身旁/);
    await click('#feed','#challenge','#engage');
  };
  const check=async (who:string,art:string)=>{
    const world=page.locator('main[data-fight=active] #world[data-scene=street][data-escort='+art+']');
    await world.waitFor();
    const mark='#'+who.slice(-6).toUpperCase();
    for (const canvas of ['#world','#map']) {
      assert.ok((await page.getAttribute(canvas,'aria-label'))!.includes(mark),'地图缺少援护者编号');
    }
    assert.equal(await page.innerText('#initiative small'),mark);
    const {width,height}=(await world.boundingBox())!;
    const scale=Math.min(width/7.4,height/5.8);
    await world.click({position:{x:width/2-2.49*scale,y:height*.49+.74*scale}});
    await page.waitForSelector('#guestDetail[data-id="'+who+'"]');
    assert.match(await page.innerText('#guestDetail'),/同行中/);
    await click('#close');
    assert.match(await page.innerText('#day'),/06:00/);
  };
  await leave(first);
  await check(second,'name');
  await click('#records');
  await page.locator('.entry:has-text("伊沃留在")').getByText('从行动前分支').click();
  await page.waitForSelector('main[data-place=kitchen]');
  await click('#party');
  await leave(second);
  await check(first,'token');
  await page.reload();
  await check(first,'token');
  await click('#records');
  await page.selectOption('[aria-label="切换分支"]','main');
  await check(second,'name');
});

test('拱洞援护 · 320 宽的围巾与一号格分开，近看仍能点人',async t=>{
  const page=await kitchen(t,true);
  await page.setViewportSize({width:320,height:640});
  const tap=async (...items:string[])=>{for(const item of items) await page.tap(item);};
  const id=await bringGuide(page,true);
  await tap('[data-go=bridge]','[data-go=street]','#feed','[data-go=arch]','#challenge','#engage');
  await page.waitForSelector('main[data-fight=active] #world[data-scene=arch][data-escort=token]');
  for(const zoom of [false,true]) {
    if (zoom) await tap('#zoom');
    const box=(await page.locator('#world').boundingBox())!;
    await page.touchscreen.tap(box.x+(zoom?33:49),box.y+box.height*.54);
    await page.waitForSelector('#guestDetail',{timeout:2000});
    assert.equal(await page.getAttribute('#guestDetail','data-id'),id);
    await tap('#close','#field [data-cell="0"]');
    assert.match(await page.innerText('#outcome'),/第 1 格/);
  }
});

test('简图援护 · 320 宽在亮起的旧街和放大的九格旁点到同一人，重开与恢复仍能选格',async t=>{
  const page=await kitchen(t,true);
  await page.setViewportSize({width:320,height:640});
  const tap=async (...items:string[])=>{for (const item of items) await page.tap(item);};
  const context=await page.evaluateHandle(()=>document.querySelector<HTMLCanvasElement>('#world')!
    .getContext('webgl2')!.getExtension('WEBGL_lose_context')!);
  await context.evaluate(ext=>ext.loseContext());
  await page.waitForSelector('main[data-render=flat]');
  const id=await bringGuide(page,true);
  await tap('[data-go=bridge]','[data-go=street]','#feed');
  await page.waitForSelector('#challenge');
  const pick=async (x:number,y:number)=>{
    const map=await page.waitForSelector('#map[data-scene=street][data-escort=token]');
    const box=(await map.boundingBox())!;
    await page.touchscreen.tap(box.x+x,box.y+y);
    await page.waitForSelector('#guestDetail',{timeout:2000});
    assert.equal(await page.getAttribute('#guestDetail','data-id'),id);
    await tap('#close');
  };
  await pick(186,93);
  await tap('#challenge','#engage');
  await page.waitForSelector('#field[data-position="3"]');
  await pick(58,118);
  await tap('#field [data-cell="0"]');
  await page.waitForSelector('#execute:has-text("移到 1 格")');
  await context.evaluate(ext=>ext.restoreContext());
  await page.waitForSelector('main[data-render=three] #world[data-scene=street]');
  assert.match(await page.innerText('#outcome'),/伊沃/);
  await page.reload();
  await page.waitForSelector('main[data-fight=active] #world[data-scene=street]');
  await tap('#field [data-cell="6"]');
  assert.match(await page.innerText('#outcome'),/移到第 7 格.*伊沃/);
  assert.match(await page.innerText('#day'),/06:00/);
});

test('同行面板让向导跟上，夜生者留下。按编号读各人见闻，刷新和重逢可继续',async t=>{
  const page=await kitchen(t,false);
  const click=async (...items:string[])=>{for (const item of items) await page.click(item);};
  await click('#guests','#guestExample','#guestConfirm');
  await page.waitForSelector('#guestDetail');
  const guest=await page.getAttribute('#guestDetail','data-id');
  assert.ok(guest);
  const guide='[data-member="'+guest+'"]';
  await click('#guestTravel');
  await page.waitForSelector(guide+'[data-following=true]');
  await click('[data-member=night] .partyWait');
  await page.waitForSelector('[data-member=night][data-following=false]');
  await click('#close','[data-go=bridge]');
  await page.waitForSelector('main[data-place=bridge]');
  await page.waitForSelector('#world[data-scene=bridge]');
  // 站在早餐摊前的向导本人也能打开这份资料。
  await page.mouse.click(396,355);
  await page.waitForSelector('#guestDetail',{timeout:2000});
  assert.equal(await page.getAttribute('#guestDetail','data-id'),guest);
  await click('#close');
  await click('#party');
  assert.match(await page.innerText('#partyList'),/伊沃/);
  assert.ok(await page.isDisabled('[data-member=night] .partyJoin'));
  await click('[data-member=night] .partyObserve');
  await page.waitForSelector('#personalSight');
  assert.match(await page.innerText('#personalSight'),/食堂/);
  assert.doesNotMatch(await page.innerText('#personalSight'),/内街/);
  await click('#backToParty',guide+' .partyObserve');
  await page.waitForSelector('#personalSight');
  assert.match(await page.innerText('#personalSight'),/伊沃.*内街/s);
  await page.reload();
  await page.waitForSelector('main[data-place=bridge]');
  await click('#party',guide+' .partyWait');
  await page.waitForSelector(guide+'[data-following=false]');
  await click('#close','[data-go=kitchen]');
  await page.waitForSelector('main[data-place=kitchen]');
  assert.equal(await page.locator('#guestPins [data-guest]').count(),0);
  await click('#party','[data-member=night] .partyJoin');
  await page.waitForSelector('[data-member=night][data-following=true]');
  assert.match(await page.innerText(guide),/内街/);
  assert.ok(await page.isDisabled(guide+' .partyJoin'));
  await click('#close','#guests','.guestRow');
  await page.waitForSelector('#guestDetail');
  assert.match(await page.innerText('#guestDetail'),/内街/);
  assert.doesNotMatch(await page.innerText('#guestDetail'),/灰港食堂/);
});

test('多人过桥 · 两位同名来客都可点，邮件、布置、图层与出口没有被姓名牌盖住',async t=>{
  const page=await kitchen(t,false);
  const click=async (...items:string[])=>{for(const item of items) await page.click(item);};
  const ids=[];
  for(let i=0;i<2;i++) {
    await click('#guests','#guestExample','#guestConfirm');
    const id=await page.getAttribute('#guestDetail','data-id');
    assert.ok(id);
    ids.push(id);
    await click('#guestTravel');
    await page.waitForSelector('[data-member="'+id+'"][data-following=true]');
    await click('#close');
  }
  async function clear() {
    for(const [width,height] of [[1280,720],[390,844],[320,640]] as const) {
      await page.setViewportSize({width,height});
      await checkPins(page);
    }
  }
  await clear();
  await click('[data-go=cellar]','#feed');
  await page.waitForSelector('#guestPins img');
  await clear();
  await click('#arrange');
  await page.waitForSelector('.editing');
  await page.reload();
  await page.waitForSelector('#world[data-scene=cellar]');
  await click('[data-go=kitchen]','[data-go=bridge]','[data-go=street]','[data-go=camp]');
  await page.waitForSelector('#world[data-scene=camp]');
  await clear();
  for(const id of ids) {
    const pin='#guestPins [data-guest="'+id+'"]';
    assert.ok((await page.innerText(pin)).includes('#'+id.slice(-6).toUpperCase()),'同名时没有显示来客编号');
    await click(pin);
    assert.equal(await page.getAttribute('#guestDetail','data-id'),id);
    await click('#close');
  }
  await click('#mail');
  await page.waitForSelector('#mail-send');
});

test('索桥援护 · 四名同名来客让出邮差字幕和车票，实点援护者与速度条的编号相同',async t=>{
  const page=await kitchen(t,true);
  await page.setViewportSize({width:320,height:640});
  const id=await bringGuide(page,true);
  const tap=async (...items:string[])=>{for (const item of items) await page.tap(item);};
  for (let i=0;i<3;i++) {
    await tap('#guests','#guestExample','#guestConfirm','#guestTravel');
    await page.waitForSelector('#partyList');
    await tap('#close');
  }
  await snowRoad(page);
  await shadeRoad(page,async name=>{
    if (!['well','cable','ridge','camp'].includes(name)) return;
    await page.waitForSelector('#guestPins .guestMore');
    await checkPins(page);
  });
  await tap('[data-go=ridge]','[data-go=cable]');
  await page.waitForSelector('#world[data-scene=cable][data-escort=token]');
  await tap('#lighting','#boundary');
  await checkPins(page);
  // 开着两层图例改用简图。原先缆车工和他手边的绞盘会被额外的姓名牌盖住。
  const context=await page.evaluateHandle(()=>document.querySelector<HTMLCanvasElement>('#world')!
    .getContext('webgl2')!.getExtension('WEBGL_lose_context')!);
  await context.evaluate(ext=>ext.loseContext());
  const flat=page.locator('main[data-render=flat] #map[data-scene=cable][data-escort=token]');
  await flat.waitFor();
  await checkPins(page);
  const time=await page.innerText('#day');
  for (const [x,y,target] of [[360,590,'#tramSheet #meetRay'],[1181,487,'#shadeSlip'],
      [592,602,'#guestDetail[data-id="'+id+'"]']] as const) {
    const r=(await flat.boundingBox())!;
    await flat.tap({position:{x:x*r.width/1536,y:y*r.height/1024}});
    await page.waitForSelector(target,{timeout:2000});
    await tap('#close');
  }
  assert.equal(await page.innerText('#day'),time);
  await context.evaluate(ext=>ext.restoreContext());
  await page.waitForSelector('main[data-render=three] #world[data-scene=cable][data-escort=token]');
  await tap('#lighting','#boundary','#guestPins .guestMore');
  assert.equal(await page.locator('.guestRow').count(),4);
  await tap('#close','#tram');
  await page.waitForSelector('dialog[open]');
  await tap('#close','#challenge','#engage');
  await page.waitForSelector('main[data-fight=active] #world[data-scene=cable][data-escort=token]');
  assert.equal(await page.isVisible('#guestPins'),false);
  const box=(await page.locator('#world').boundingBox())!;
  await page.touchscreen.tap(box.x+49,box.y+box.height*.54);
  await page.waitForSelector('#guestDetail[data-id="'+id+'"]');
  await tap('#close');
  const mark='#'+id.slice(-6).toUpperCase();
  assert.equal(await page.innerText('#initiative small'),mark);
  assert.ok((await page.getAttribute('#initiative span','aria-label'))!.includes(mark));
  assert.ok((await page.getAttribute('#gauges>div:nth-child(2)>span','title'))!.includes(mark));
  await tap('[data-move=guard]');
  assert.equal((await page.innerText('#outcome')).match(/伊沃/g)?.length,1);
  await tap('#execute');
  await page.waitForFunction(()=>document.querySelector('#prose')?.textContent?.includes('伊沃'));
  assert.equal((await page.innerText('#prose')).match(/伊沃/g)?.length,1);
});

test('窄屏队伍可按名字和编号选择，留守前能看到黑暗提示，控件没有横向溢出',async t=>{
  const page=await kitchen(t,true);
  await page.setViewportSize({width:320,height:640});
  const tap=async (...items:string[])=>{for(const item of items) await page.tap(item);};
  const fits=async ()=>{
    const wide=await page.evaluate(()=>Array.from(document.querySelectorAll('.story>.line:first-child,#guestSheet,.guestBody,.partyRow,.guestFooter'))
      .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className));
    assert.deepEqual(wide,[]);
  };
  await tap('#guests','#guestDraftPick');
  await page.fill('#draftName','莱恩'.repeat(22));
  await tap('#draftPreview','#guestConfirm','#guestTravel');
  await page.waitForSelector('[data-member^=guest-][data-following=true]');
  await fits();
  await tap('#close','[data-go=bridge]','[data-go=street]');
  await page.waitForSelector('main[data-place=street]');
  await page.fill('#words','同行');
  await page.press('#words','Enter');
  await page.waitForSelector('#partyList');
  await tap('[data-member^=guest-] .partyWait');
  await page.waitForSelector('#waitConfirm');
  await fits();
  assert.match(await page.innerText('#guestSheet'),/理智|永夜/);
  await tap('#waitCancel');
  await page.waitForSelector('[data-member^=guest-][data-following=true]');
  await tap('[data-member^=guest-] .partyWait','#waitConfirm');
  await page.waitForSelector('[data-member^=guest-][data-following=false]');
  await fits();
});
