import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { startWorld } from '../../src/world/server.ts';
import { mockModel } from '../fixtures/world-model.ts';
import { reader } from '../fixtures/world-talk.ts';
import { prose } from '../fixtures/world-journey.ts';

test('独立端每次叙述仅请求一次。重述从原现场另算，挑回旧页追问不串账、不合并两次消费',async t=>{
  const first='敲了三下，里面的人从门缝递出一小瓶灯油。';
  const other='这回只听见锁舌咔哒一声。灯匠裹上围裙，慢吞吞让开了门。';
  const model=await mockModel(n=>[
    prose('马车停在金穗。旅人走进灯匠的店铺。',{op:'begin',city:'alden',race:'race.human'}),
    prose('门背后的铜铃还在摇摆。',{op:'move',to:'alden.b.lamp_chandler'}),
    prose(first,{op:'buy',item:'itm.oil',n:1}),prose(other,{op:'light',on:true}),
    prose('灯油的味道有些像苦杏仁。',{op:'note',text:'把灯油收好。'}),
  ][n-1]!);
  t.after(()=>model.close());
  const server=await startWorld({file:':memory:',port:0,seed:'两种回答',model:model.options});
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1366,height:800},reducedMotion:'reduce'});
  const issues:string[]=[];
  page.on('pageerror',e=>issues.push(e.message));
  page.on('console',m=>{if(m.type()==='error') issues.push(m.text());});
  page.setDefaultTimeout(8000);
  const v=reader(page);
  const read=async()=>{
    const branchId=await v.el('main').getAttribute('data-branch');
    const response=await page.request.post(server.url+'/api',{data:{op:'open',saveId:'solo',branchId}});
    assert.equal(response.status(),200);
    return (await response.json()).statData;
  };
  await page.goto(server.url);await v.version(0);
  await v.choose('model');await v.ask('从奥尔登出发。');await v.version(1);
  await v.ask('走到灯匠店。');await v.version(2);
  const before=await read();
  assert.equal(before.where.building,'alden.b.lamp_chandler');
  await v.ask('敲敲门。');await v.version(3);
  const old=await read();
  assert.ok(old.pack.zhan<before.pack.zhan);
  assert.equal(old.pack.lamp.lit,false);
  await v.click('#retell');
  const fresh=await read();
  assert.equal(fresh._base,before._rev);
  assert.notEqual(fresh._rev,old._rev);
  assert.equal(fresh.pack.zhan,before.pack.zhan);
  assert.equal(fresh.pack.lamp.lit,true);
  assert.ok((await v.story()).includes(other));
  await v.click('#previous');
  assert.ok((await v.story()).includes(first));
  await v.ask('有什么味道？');
  const after=await read();
  assert.equal(after._base,old._rev);
  assert.equal(after.pack.zhan,old.pack.zhan);
  assert.equal(after.pack.lamp.lit,false);
  assert.equal(model.prompts.length,5);
  assert.doesNotMatch(model.prompts[3]!,/一小瓶灯油/);
  assert.ok(model.prompts[4]!.includes(first)&&!model.prompts[4]!.includes(other));
  await page.reload();await v.version(4);
  assert.deepEqual(await read(),after);
  assert.deepEqual(issues,[]);
});
