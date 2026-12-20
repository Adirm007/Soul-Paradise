import assert from 'node:assert/strict';
import type { Frame, Page } from 'playwright-core';
import { answer, idea, question, solo } from './first-light.ts';

type Options = {
  text: boolean;
  model?: boolean;
  saveId?: string;
  frame?: (name: string) => Promise<void>;
};

// 两种输入都经过页面。接口只读复核，不能直接发行动、改状态或替浏览器走过任何一段。
export async function onTheRoad(page: Page | Frame, { text, model = false, frame = async () => {}, saveId = solo.saveId }: Options) {
  const browserPage = 'mainFrame' in page ? page : page.page();
  const use = async (...selectors: string[]) => {
    for (const s of selectors) {
      if (text) await page.tap(s);
      else await page.click(s);
    }
  };
  const ready = async (selector: string) => { await page.waitForSelector(selector); };
  const say = async (line: string) => {
    await page.fill('#words', line);
    await page.press('#words', 'Enter');
  };
  const read = async (branchId = 'main') => {
    const response = await browserPage.request.post(new URL('/api', page.url()).href, {
      data: { saveId, branchId, op: 'open' },
    });
    assert.ok(response.ok());
    return response.json();
  };
  const arrive = async (place: string) => {
    const kitchen = place === 'kitchen' ? ',main[data-render=flat][data-place=kitchen] #take:enabled' : '';
    await ready('main[data-place=' + place + '] :is(#world,#map)[data-scene=' + place + ']' + kitchen);
  };
  const go = async (place: string, name: string) => {
    if (text) {
      await say('我想去' + name + '看看。');
      await use('#walkHere');
    } else await use('[data-go=' + place + ']');
    await arrive(place);
  };
  const write = async (step: number) => {
    if (model && step === 31) {
      await page.selectOption('#mode', 'model');
      await say('我问桥工，今早第一眼看见了什么？');
      await ready('#prose:has-text("自己的影子")');
    } else {
      if (model) await page.selectOption('#mode', 'local');
      await use('#retell');
    }
    await ready('#retell:enabled:has-text("重述")');
    await ready('#words:enabled');
    if (model) await page.selectOption('#mode', 'model');
    const view = await read();
    assert.equal(view.state.version, step);
    assert.equal(view.pages.at(-1).version, step);
    await use('#read');
    assert.ok(await page.innerText('#modal article'));
    await use('#close');
    return view;
  };
  const road = async (name: string) => {
    await use('#guide');
    assert.ok(await page.locator('#routeBook').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await frame(name);
    await use('#close');
  };
  const street = () => go('street', '旧街');
  const first = await read();
  assert.equal(first.state.version, 0);
  assert.equal(first.state.balances.jug, 8);
  if (model) {
    await page.selectOption('#mode', 'model');
    // 手动叙述路径单独计量。自动事件的请求数在 roleplay.test.ts 复验。
    await page.uncheck('#events');
  }
  await road('map');
  for (let i = 0; i < 2; i++) {
    if (text) await say('强化');
    else await use('#outfit', '#grow');
    await ready('#jugValue:has-text("' + (7-i) + ' 份")');
  }
  await go('bridge', '内街');
  if (text) await say('我替人托住侧闸。');
  else {
    const area = (await page.locator('#world').boundingBox())!;
    await browserPage.mouse.click(area.x + area.width * .725, area.y + area.height * .436);
    await use('#wish-gate');
  }
  await use('#commitFaith');
  await ready('#faithSheet:has-text("掌心的动静")');
  await use('#close');
  await street();
  await ready('#faith[data-mark=pending]');
  await write(5);
  if (!text) await use('#faith');
  for (const [key, verb, line] of [['ask','追问',question],['speak','回答',answer]] as const) {
    if (text) await say('我' + verb + '：“' + line + '”');
    else {
      await use('#wish-' + key);
      await page.fill('#petitionWords', line);
    }
    assert.equal(await page.inputValue('#petitionWords'), line);
    await use('#commitFaith');
    if (key === 'ask') {
      await ready('#faithBody:has-text("晚了半拍")');
      if (text) await use('#close');
    }
  }
  await ready('#prose:has-text("别出声")');
  for (let i = 0; i < 2; i++) {
    if (text) await say('点灯一份');
    else await use('#feed');
    await ready('#bottle:has-text("' + (5-i) + ' 份")');
  }
  if (text) await say('绕行');
  else await use('#challenge');
  await use('#skirt');
  await ready('main[data-fight=passed]');
  if (text) await say('沿途祷告');
  else await use('#listen');
  await use('#commit');
  await arrive('arch');
  if (text) await say('遭遇预览');
  else await use('#challenge');
  await use('#engage');
  await ready('main[data-fight=active]');
  if (text) await say('喊话');
  else await use('[data-move=call]');
  await ready('#execute:has-text("确认喊话")');
  assert.equal((await read()).scene.clock, '07:00');
  await frame('echo');
  if (text) await say('确认');
  else await use('#execute');
  await ready('main[data-fight=peace]');
  await write(13);
  await street();
  await go('room', '空屋');
  await frame('room');
  await street();
  await go('camp', '营火');
  if (text) await say('熄灯');
  else await use('#switchLight');
  await ready('#switchLight:has-text("点灯")');
  await street();
  await ready('main[data-mood=hunted]');
  assert.match(await page.innerText('#mind'), /^12 /);
  await write(19);
  if (text) await use('#drawer');
  await frame('pursuit');
  if (text) await use('#drawer');
  for (const [name, selector] of [['求助','#rescue'],['护送回城','#escort']] as const) {
    if (text) await say(name);
    else await use(selector);
    await use('#commit');
    await ready('#mind:has-text("14 /")');
  }
  await arrive('bridge');
  assert.match(await page.innerText('#symptom'), /还剩 1 段/);
  for (const current of [22,30,38]) {
    if (text) await say('休整');
    else await use('#rest');
    await ready('#mind:has-text("' + current + ' /")');
  }
  await write(24);
  await road('checked');
  for (const [name, order, stage] of [['设立前哨','outpost','outpost'],['停用货梯','save','waiting']] as const) {
    if (text) await say(name);
    else await use('#council', '#order-' + order);
    await use('#signOrder');
    await ready('main[data-east=' + stage + ']');
  }
  const kitchenName=(await page.innerText('[data-go=kitchen]')).split('·').at(-1)!.trim().replace(/^回/,'');
  await go('kitchen', kitchenName);
  if (text) await say('查看日程');
  else {
    await use('#council');
    await page.locator('#councilSheet').getByRole('button', { name:'查看日程' }).click();
  }
  const settle = page.getByRole('button', { name:'结算一日', exact:true });
  if (text) await settle.tap();
  else await settle.click();
  await ready('main[data-east=district]');
  assert.match(await page.innerText('#prose'), /第一次.*日出/);
  await write(28);
  await go('bridge', '内街');
  if (text) await say('熄灯');
  else await use('#switchLight');
  await ready('#switchLight:has-text("点灯")');
  await street();
  await ready('#prose:has-text("第一次朝西")');
  await frame('sunrise');
  const morning = await write(31);
  assert.equal(morning.scene.here.source, 'sun');
  assert.equal(morning.state.balances.jug, 0);
  assert.equal(morning.scene.dispatch.route, 'outer');
  assert.deepEqual(morning.pages.map((p: {requests: number}) => p.requests), [0,0,0,0,0,model ? 1 : 0]);
  await road('dawn');
  await use('#records');
  const entry = page.locator('.entry').filter({hasText:'第 24 步'});
  await entry.getByRole('button', {name:/1 · 本地/}).click();
  await page.getByRole('button', {name:'从这里另开分支'}).click();
  await arrive('bridge');
  assert.equal(await page.getAttribute('main', 'data-east'), 'wild');
  await say(idea);
  await use('#visitHall');
  await ready('#lodgingSheet[data-at=hall] #houseAction:enabled');
  await use('#houseAction');
  await ready('main[data-beds="4"]');
  if ('mainFrame' in page) await page.reload();
  else await Promise.all([page.waitForNavigation(),page.evaluate(()=>location.reload())]);
  await arrive('hall');
  await ready('main[data-beds="4"]');
  const original = await read();
  const branch = await read(original.branches[1].branchId);
  assert.equal(branch.state.version, 26);
  assert.equal(branch.scene.layout.bedding.length, 4);
  assert.equal(branch.state.balances.jug, 4);
  assert.equal(branch.state.day, 0);
  assert.deepEqual(branch.pages.map((p: {version: number}) => p.version), [5,13,19,24]);
  assert.deepEqual(original.state, morning.state);
  await use('#records');
  await page.selectOption('[aria-label=切换分支]', 'main');
  await arrive('street');
  assert.equal(await page.getAttribute('main', 'data-east'), 'district');
  return { original, branch };
}
