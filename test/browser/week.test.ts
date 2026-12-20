import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, snowPlatform } from './fixture.ts';
import { weekSeed } from '../fixtures/week.ts';
import { firstRide, homeFromCamp, lightAtDusk, openNight } from '../fixtures/night-road.ts';

test('雪路样例也能从平台回食堂，行程预估可直达日程。点亮余灯再睡，次晨余两份', async t=>{
  const page = await snowPlatform(t,true);
  for (const control of ['#challenge','#engage','#field button[data-cell="0"]','#execute',
    '#moves [data-move=chime]','#execute','#moves [data-move=call]:not(.unready)','#execute',
    '#tram[data-status=ready]','#stamp:has-text("乘车")']) await page.tap(control);
  await page.waitForSelector('main[data-place=camp] #tram[data-status=used]');
  await homeFromCamp(page);
  await page.tap('#plan');
  await page.getByRole('button',{name:'查看日程',exact:true}).tap();
  const sheet = page.locator('#nightSheet');
  assert.match(await sheet.innerText(),/12 \/ 100.*清晨理智 46/s);
  await sheet.getByRole('button',{name:'点亮余灯'}).tap();
  await page.waitForSelector('#changeLamp:has-text("熄灭提灯")');
  await page.tap('#settleDay');
  await page.waitForSelector('main[data-mood=steady] #day:has-text("第 2 日")');
  assert.equal(await page.innerText('#jugValue'),'2 份');
  assert.equal(await page.innerText('#mind'),'46 / 100');
});

test('320 宽食堂日程可逐段查日落，不走时，不取魂。缺一份时不能结算，锅里的魂可以舀回', async t => {
  const page = await kitchen(t,true,weekSeed);
  await page.setViewportSize({width:320,height:640});
  const schedule = async () => {
    await page.tap('#records');
    await page.getByRole('button',{name:'查看日程'}).tap();
    await page.locator('#nightSheet').waitFor({timeout:2000});
  };
  const calls:string[] = [];
  page.on('request', request=>{
    if (request.url().endsWith('/api')) calls.push(request.postDataJSON().op);
  });
  await schedule();
  const sheet = page.locator('#nightSheet');
  assert.ok(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth));
  assert.match(await sheet.innerText(),/理智.*52.*80.*76.*100/s);
  assert.match(await sheet.innerText(),/18:00 起无光/);
  const slider = page.getByRole('slider',{name:'按半小时查看理智'});
  await slider.press('Home');
  assert.match(await slider.getAttribute('aria-valuetext')??'',/06:00.*52/);
  await slider.press('ArrowRight');
  assert.match(await slider.getAttribute('aria-valuetext')??'',/06:30.*62/);
  await slider.press('End');
  assert.match(await slider.getAttribute('aria-valuetext')??'',/06:00.*76/);
  await page.tap('#close');
  assert.deepEqual(calls,[]);
  assert.equal(await page.innerText('#jugValue'),'8 份');
  await page.fill('#words','倒入五份');
  await page.tap('#send');
  await page.waitForSelector('#jugValue:has-text("3 份")');
  await schedule();
  assert.match(await sheet.innerText(),/还差 1.*舀回/s);
  assert.equal(await slider.count(),0);
  assert.equal(await page.getByRole('button',{name:'结算一日'}).isEnabled(),false);
  await page.tap('#close');
  await page.tap('.inventory [data-item=pot]');
  await page.tap('#extra');
  await page.waitForSelector('#jugValue:has-text("4 份")');
  await schedule();
  assert.equal(await page.getByRole('button',{name:'结算一日'}).isEnabled(),true);
  assert.equal(await page.locator('#changeLamp:enabled').count(),0);
  assert.equal(calls.length,2);
  await page.tap('#settleDay');
  await page.waitForSelector('#day:has-text("第 2 日")');
  assert.equal(await page.innerText('#jugValue'),'0 份');
  assert.equal(await page.innerText('#mind'),'76 / 100');
  assert.deepEqual(calls,['act','act','act']);
});

test('入夜没有余油时可以添一份。扣费只在添油时发生，熄灯留下新油，再次点亮不再扣魂',async t=>{
  const page = await kitchen(t,true,weekSeed);
  for (let n=0;n<24;n++) await page.tap('#rest:enabled');
  await page.waitForSelector('#day:has-text("18:00")');
  const sheet = await openNight(page);
  assert.match(await sheet.innerText(),/余油 0 段.*清晨理智 80.*添油 1 份.*壶 8 → 4 份/s);
  await page.tap('#changeLamp');
  await page.waitForSelector('#changeLamp:has-text("熄灭提灯")');
  assert.match(await sheet.innerText(),/80 \/ 100.*20:00 起无光.*壶 7 → 3 份/s);
  await page.tap('#changeLamp');
  await page.waitForSelector('#changeLamp:has-text("点亮余灯")');
  assert.match(await sheet.innerText(),/76 \/ 100.*提灯还可用 8 段/s);
  await page.tap('#changeLamp');
  await page.waitForSelector('#changeLamp:has-text("熄灭提灯")');
  assert.equal(await page.innerText('#jugValue'),'7 份');
  assert.match(await page.innerText('#day'),/18:00/);
  await page.tap('#settleDay');
  await page.waitForSelector('#day:has-text("第 2 日")');
  assert.equal(await page.innerText('#jugValue'),'3 份');
  assert.equal(await page.innerText('#mind'),'80 / 100');
});

test('食堂实走雪路，点灯与日结各一次。重开从点灯前分支熄灯过夜，醒来只剩一段救援时间', async t=>{
  const page = await kitchen(t,false,weekSeed);
  const id = await firstRide(page);
  await homeFromCamp(page);
  const actions:string[] = [];
  page.on('request',r=>{
    if (!r.url().endsWith('/api')) return;
    const body = r.postDataJSON();
    actions.push(body.action?.type ?? body.op);
  });
  await lightAtDusk(page);
  assert.deepEqual(actions,['lamp','settleDay']);
  await page.reload();
  await page.waitForSelector('#mindInfo[data-mood=steady] #mind:has-text("46 / 100")');
  await page.click('#records');
  await page.click('#dayIndex summary');
  await page.getByRole('button',{name:/第 2 日.*199 份.*44 步/}).click();
  assert.equal(await page.locator('.entry:focus').getAttribute('data-morning'),'2');
  assert.equal(await page.locator('#dayIndex[open]').count(),0);
  await page.locator('.entry').nth(1).getByRole('button',{name:'从行动前分支'}).click();
  await page.waitForSelector('#day:has-text("17:00")');
  await page.click('#records');
  assert.equal(await page.locator('#dayIndex').count(),0);
  await page.click('#close');
  await openNight(page);
  await page.click('#settleDay');
  await page.waitForSelector('#mindInfo[data-mood=hunted] #mind:has-text("12 / 100")');
  assert.match(await page.innerText('#symptom'),/还剩 1 段/);
  await page.click('#records');
  assert.match(await page.locator('.entry').first().innerText(),/26 段合计.*理智 −18/);
  await page.selectOption('[aria-label=切换分支]','main');
  await page.waitForSelector('#mindInfo[data-mood=steady] #mind:has-text("46 / 100")');
  await page.click('#party');
  await page.waitForSelector('[data-member="'+id+'"][data-following=true]');
});

test('触屏从营火摸黑回来，19 点会倒下。连点日结不会误选致命结果，仍可确认并回到休整前救人', async t=>{
  const page = await kitchen(t,true,weekSeed);
  await page.setViewportSize({width:320,height:640});
  await firstRide(page);
  await homeFromCamp(page);
  for (const place of ['bridge','street','camp','street','bridge','kitchen'])
    await page.tap('[data-go='+place+']');
  const sheet = await openNight(page);
  assert.match(await sheet.innerText(),/中途倒下.*19:00.*独见追杀.*点灯后，清晨理智 18/s);
  assert.equal(await page.locator('.nightPay').count(),0);
  const calls:string[] = [];
  page.on('request',r=>{
    if (r.url().endsWith('/api')) {
      const body=r.postDataJSON();
      calls.push(body.action?.type??body.op);
    }
  });
  await page.tap('#settleDay');
  assert.equal(await page.locator('#settleDay').innerText(),'先不休整');
  await page.tap('#settleDay');
  assert.deepEqual(calls,[]);
  await page.tap('#settleDay');
  await page.getByRole('button',{name:'仍要休整到倒下'}).tap();
  await page.waitForSelector('main[data-mood=fallen] #retryLife');
  assert.match(await page.innerText('#day'),/第 1 日.*19:00/);
  assert.equal(await page.innerText('#jugValue'),'6 份');
  assert.equal(await page.innerText('#retryLife'),'回到休整前');
  await page.tap('#retryLife');
  await page.waitForSelector('main[data-mood=hunted] #day:has-text("18:00")');
  await openNight(page);
  await page.tap('#changeLamp');
  await page.waitForSelector('#changeLamp:has-text("熄灭提灯")');
  await page.tap('#settleDay');
  await page.waitForSelector('main[data-mood=panic] #day:has-text("第 2 日")');
  assert.equal(await page.innerText('#mind'),'18 / 100');
  assert.equal(await page.innerText('#jugValue'),'2 份');
  // 新支从黑暗回到灯下，伊沃的棋子按新支单独读取。
  assert.ok(calls.filter(op=>op==='guestArt').length<=1);
  assert.deepEqual(calls.filter(op=>op!=='guestArt'),['settleDay','fork','lamp','settleDay']);
});
