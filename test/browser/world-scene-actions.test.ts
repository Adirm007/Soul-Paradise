import { filmPage } from '../fixtures/world-film.ts';
import assert from 'node:assert/strict';
import {test,type TestContext} from 'node:test';
import {chromium} from 'playwright-core';
import {startWorld} from '../fixtures/generated.ts';
import {create} from '../../src/world/simulation.ts';
import {library} from '../fixtures/generated.ts';
import {routesFrom} from '../../src/world/scene.ts';
import {routeTo} from '../../src/roads.ts';
import {mockModel} from '../fixtures/world-model.ts';
import {proposeOnFork,reader,stepOutside,twoAtOnePoint} from '../fixtures/world-talk.ts';

async function standalone(t:TestContext,api=false,seed='灯桩与岔路',short?:{width:number,height:number}) {
  const model=api?await mockModel((_n,prompt)=>{
    const n=prompt.match(/^act\.(\d+) 在此插灯 ·/m)?.[1];
    return JSON.stringify(n?{choice:Number(n)}:{beats:[1]});
  }):null;
  if(model) t.after(()=>model.close());
  const server=await startWorld({port:0,file:':memory:',seed,...(model?{model:model.options}:{})});
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:short??(api?{width:1366,height:850}:{width:320,height:844}),
    isMobile:!!short,hasTouch:true,reducedMotion:'reduce'});
  await filmPage(page,t,[3,7],'actions',api?'standalone-mock-model':'standalone',seed);
  const errors:string[]=[],calls:any[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url()===server.url+'/api')calls.push(r.postDataJSON());});
  t.after(()=>assert.deepEqual(errors,[]));
  const v=reader(page);
  const enter=async()=>{await page.goto(server.url);await v.version(0);};
  return {page,v,enter,calls};
}

for(const [width,height,seed] of [[320,568,'雨堂复步/0'],[390,628,'潮湿石阶的黄昏']] as const) {
  test(`短屏 ${width}×${height} 查行动时输入与触控提交不挪位，收起后能转镜`,async t=>{
    const {v,enter,page,calls}=await standalone(t,false,seed,{width,height});
    await enter();await v.turnTo();
    await v.press('#localIntent');
    await page.keyboard.insertText('点灯');
    const button=v.el('#send');
    const box=await button.boundingBox();
    // 触控滚动落在整像素，dvh 计算的按钮边线可以落在半个像素内。
    assert.ok(box && box.y>0 && Math.round(box.y+box.height)<=height,JSON.stringify({box,height}));
    assert.equal(await button.innerText(),'查找');
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    const search=v.el('#actionQuery');
    await search.waitFor({timeout:3000});
    assert.equal(await search.inputValue(),'点灯');
    await v.press('#close');
    await v.press('#right');
    await v.el('#stage[data-angle="1"]').waitFor();
    assert.equal(await v.el('#localIntent').inputValue(),'');
    assert.ok(calls.every(r=>r.op!=='act' && r.op!=='tell'));
    await v.version(0);
  });
}

test('窄屏本地见闻可用触控和键盘查行动，提灯与留地分开确认，离线取消不推进',async t=>{
  const {v,enter,calls,page}=await standalone(t);
  await enter();
  assert.equal(await v.el('#flat').getAttribute('aria-describedby'),'sceneStatus');
  assert.equal(await v.el('#sceneStatus').getAttribute('role'),'status');
  assert.match(await v.el('#localClock').textContent()??'',/当地.*\d+:\d+.*段/);
  assert.match(await v.el('#area').innerText(),/[春夏秋冬]季第 \d+ 天/);
  assert.ok(await v.el('#weather').innerText());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await v.press('#display');
  await v.el('#quality').selectOption('compact');await v.el('#motion').selectOption('reduced');
  await v.press('#preferences [popovertargetaction=hide]');
  await v.press('#findAction');await v.el('#actionQuery').fill('旅人资料');
  await v.press(v.el('.action-results button').first());
  assert.equal(await v.el('#sheetTitle').innerText(),'旅人资料');
  await v.click('#close');
  await v.turnTo('here');await v.el('#localIntent').fill('点灯');await v.press('#send');
  await v.el('#actionQuery').press('ArrowDown');await page.keyboard.press('Enter');
  await v.el('#confirm').waitFor();
  assert.match(await v.el('#body').innerText(),/提灯只管照明/);
  await page.keyboard.press('Escape');
  await v.version(0);await stepOutside(v);
  await v.click('#send');
  assert.ok((await v.story()).includes(await v.el('#weather').innerText()));
  assert.match(await v.story(),/永夜.*插灯/s);
  await v.el('#localIntent').fill('我想在这里插一盏灯');await v.el('#localIntent').press('Enter');
  await v.press(v.el('.action-results button').filter({hasText:'在此插灯'}));
  await v.el('#confirm').waitFor();
  const first=await v.el('#body').innerText();
  assert.match(first,/重访保留.*照不到.*耗时/s);
  assert.ok(await v.el('#body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await v.press('#close');await v.version(2);
  await v.click('[data-tab=world]');await v.click('[data-chapter=field]');await v.click('[data-op=plant]');
  assert.equal(await v.el('#body').innerText(),first);
  await v.press('#confirm');await v.version(3);
  assert.match(await v.el('#area').innerText(),/永夜/);
  assert.match(await v.el('#retention').innerText(),/已插灯/);
  const requests=calls.filter(c=>c.action?.type==='plant');
  assert.deepEqual(requests.map(c=>c.op),['preview','preview','act']);
  assert.ok(requests[2].confirmation && requests[2].action.at.layout);
  assert.ok(calls.every(c=>c.op!=='finish' && (c.op!=='tell'||c.mode==='local')));
});

test('独立端同版本分叉可回看父页，子支重新提议并确认插灯，父支不变',async t=>{
  const {v,enter,calls}=await standalone(t,true);
  await enter();
  const pageId=await proposeOnFork(v,'model');
  const commits=calls.filter(r=>r.op==='act' && r.action.type==='plant');
  assert.equal(commits.length,1);
  assert.equal(commits[0].pageId,pageId);
  assert.notEqual(commits[0].branchId,'main');
  assert.ok(commits[0].confirmation);
});

test('窄屏跨日试算同时显示日期与换季，关闭后仍读本页钟点和天气（模拟季节边界）',async t=>{
  const {page,v,enter,calls}=await standalone(t);
  // 仅替换相邻两日的历书标签，实际耗时、日期、光照和天气仍由本地服务给出。
  await page.route('**/api',async route=>{
    const {op}=route.request().postDataJSON();
    if(op!=='open' && op!=='preview') return route.continue();
    const response=await route.fetch(),data=await response.json();
    if(op==='open') Object.assign(data.scene.calendar,{season:'winter',seasonDay:7});
    else Object.assign(data.calendar,{season:'spring',seasonDay:1});
    return route.fulfill({response,json:data});
  });
  await enter();
  const before=await v.el('#sceneStatus').textContent();
  await v.press(v.el('[data-op=rest]').filter({hasText:'休息到清晨'}));
  await v.el('#confirm').waitFor();
  const changes=await v.el('#body .changes').innerText();
  assert.match(changes,/第 \d+ 日 .*→ 第 \d+ 日/);
  assert.match(changes,/冬季第 7 天 .*→ 春季第 1 天/);
  await v.click('#close');await v.version(0);
  assert.equal(await v.el('#sceneStatus').textContent(),before);
  assert.equal(calls.filter(r=>r.op==='act').length,0);
});

test('独立端简图的同点两份残魂，关闭迟到预览后先取第二份',async t=>{
  const {page,v,enter}=await standalone(t);
  await twoAtOnePoint(page,v,enter);
});

test('两扇门共用起步。搜索选第二扇，试算与旧址面板同路，重开逐段走到指定门',async t=>{
  const seed='两扇店门的去向';
  const {map,at:home}=create(seed,library);
  const house=Object.values(map.sites).find(p=>p.kind==='room' && p.exits.length===2)!;
  const {page,v,enter,calls}=await standalone(t,false,seed);
  await enter();await v.click('#lamp');
  let here=home,version=1;
  for(const dest of [...routesFrom(map,house.id).map(e=>e.to.site),home]) {
    const street=routeTo(map.sites,here,k=>k===dest,k=>map.sites[k]!.kind==='town');
    assert.ok(street);
    for(const to of street) {
      await v.click('[data-tab=route]');await v.click('[data-go="'+to+'"]');
      await v.click('#confirm');await v.version(++version);here=to;
    }
  }
  await v.click('[data-tab=route]');await v.click('[data-addresses=all]');
  const doors=v.el('#body [data-address]').filter({hasText:house.name});
  assert.equal(await doors.count(),2);
  const address=await doors.nth(1).getAttribute('data-address');
  assert.ok(address);
  const [site,exit]=JSON.parse(address);
  assert.equal(site,house.id);
  await doors.first().click();await v.el('#confirm').waitFor();
  const first=calls.at(-1);
  await v.click('#close');await v.turnTo('here');await v.el('#localIntent').fill('去'+house.name);await v.click('#send');
  const found=v.el('.action-results button').filter({hasText:house.name});
  assert.equal(await found.count(),2);
  await found.nth(1).click();await v.el('#confirm').waitFor();
  const second=calls.at(-1);
  assert.equal(second.address,address);
  assert.notEqual(first.address,address);
  assert.deepEqual(first.action,second.action);
  await v.click('#confirm');await v.version(++version);
  await page.reload();await v.version(version);
  for(let i=0;i<Object.keys(map.sites).length && await v.el('[data-next-route]').count();i++) {
    assert.equal(await v.el('[data-next-route]').getAttribute('data-next-route'),address);
    await v.click('[data-next-route]');await v.click('#confirm');await v.version(++version);
  }
  const last=calls.findLast(r=>r.op==='act');
  assert.equal(last.action.to,house.id);
  assert.equal(last.action.exit,exit);
  assert.equal(last.address,address);
});
