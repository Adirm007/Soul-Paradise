import { filmPage } from '../fixtures/world-film.ts';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { chromium } from 'playwright-core';
import type { Settings, WorldGame } from '../fixtures/generated.ts';
import { library } from '../fixtures/generated.ts';
import { startWorld } from '../fixtures/generated.ts';
import { mockModel } from '../fixtures/world-model.ts';
import { reader, studio, workshop } from '../fixtures/world-talk.ts';
import { lightPlay } from '../fixtures/world-light-play.ts';
import { clearDoor,findLoft,findPassage,roomReply } from '../fixtures/world-annex-play.ts';
import {findBridge,kilnReply,kilnTrip} from '../fixtures/world-shortcut-play.ts';

async function enter(t:TestContext,{mobile,...settings}:Settings & {mobile:boolean}) {
  const server=await startWorld({port:0,file:':memory:',...settings});
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',
    args:[mobile?'--disable-webgl':'--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:mobile?{width:320,height:844}:{width:1280,height:800},
    isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  if(/离线在同一处折返/.test(t.name))
    await filmPage(page,t,[2,3,8],'return-trip',mobile?'standalone-no-webgl':'standalone',settings.seed);
  else if(/地下室照明|从旧屋找房间|跨街回旧址/.test(t.name))
    await filmPage(page,t,[1,4,8],'crossings',mobile?'standalone-no-webgl':settings.model?'standalone-mock-model':'standalone',settings.seed);
  else if(/按名找近路|重复约人|从没有照明|先找线索|窄屏|坡顶|地面光源|两只果篮|占门位/.test(t.name))
    await filmPage(page,t,[2,4,5,7],'revisit',settings.model?'standalone-mock-model':'standalone',settings.seed);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(server.url);await reader(page).version(0);
  page.setDefaultTimeout(8000);
  return page;
}

for (const mobile of [true,false]) test((mobile?'320 宽简图':'桌面立体')+'离线在同一处折返三次，只有确认插灯的分支留地',async t=>{
  const page=await enter(t,{mobile,seed:mobile?'暗河的岔路':'雨中坡顶'});
  const {el,version}=reader(page);
  const press=async(target:ReturnType<typeof el>)=>{
    if (mobile) await target.tap();else await target.click();
    await el('main:not([aria-busy=true])').waitFor();
  };
  const click=(selector:string)=>press(el(selector));
  type Snapshot=ReturnType<WorldGame['open']>;
  // 只读本次界面请求的回执。所有行动、取消、分支和重连均走页面控件。
  async function snapshot(op:string,perform:()=>Promise<unknown>):Promise<Snapshot> {
    const reply=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='POST' &&
      r.request().postDataJSON()?.op===op);
    await perform();
    const out=await reply;
    assert.ok(out.ok());
    const data=await out.json() as Snapshot;
    await version(data.state.version);
    return data;
  }
  const act=(button:string)=>snapshot('act',()=>click(button));
  const confirm=()=>act('#confirm');
  const lit=await act('#lamp');
  const gate=lit.scene.exits.find(e=>e.kind==='boundary')!;
  const travel=async(id:string)=>{
    await click('[data-tab=route]');
    await click('[data-go="'+id+'"]');
    return confirm();
  };
  const first=await travel(gate.id);
  const {layout,visit}=first.scene.frame;
  assert.ok(first.scene.wilderness?.action);
  for (const branch of ['lamp','dark','plant']) {
    if (branch!=='lamp') {
      await click('#save');
      await el('#version').selectOption(String(first.state.version));
      const fork=await snapshot('fork',()=>click('#fork'));
      assert.equal(fork.scene.frame.layout,layout);
      assert.equal(fork.scene.frame.retained,false);
    }
    if (branch==='dark') await act('#lamp');
    if (branch==='plant') {
      await click('[data-tab=here]');
      const button=page.getByRole('button',{name:/在此插灯/}).first();
      await press(button);
      await el('#confirm').waitFor();
      const details=await el('#body').innerText();
      assert.ok(details.includes(gate.name));
      assert.match(details,/整片|整块/);
      assert.match(details,/格/);
      await click('#close');
      await version(first.state.version);
      await press(button);
      const planted=await confirm();
      assert.equal(planted.scene.frame.retained,true);
      assert.deepEqual(planted.scene.space.foot,first.scene.space.foot);
      assert.deepEqual(planted.steps.at(-1)?.plant,first.scene.wilderness.preview);
    }
    const mid=await snapshot('open',()=>page.reload());
    assert.deepEqual(mid.scene.space.foot,first.scene.space.foot);
    assert.equal(mid.scene.frame.layout,layout);
    assert.equal(mid.scene.wilderness?.retained,branch==='plant');
    assert.equal(mid.scene.here.lit,branch!=='dark');
    await travel(lit.scene.here.id);
    const returned=await travel(gate.id);
    assert.equal(returned.scene.here.sky,'eternal');
    assert.equal(returned.scene.frame.layout===layout,branch==='plant');
    assert.equal(returned.scene.frame.visit,visit+Number(branch!=='plant'));
    assert.equal(returned.scene.frame.retained,branch==='plant');
    assert.ok(await el('#scroll').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
});

test('320 宽离线找近路，先问原路，再看通廊、熄灯、确认、折返，另一支仍绕三段',async t=>{
  const p=await enter(t,{mobile:true,seed:'蓝石'});
  await findBridge(p);
  assert.equal(await p.locator('#stage').getAttribute('data-render'),'flat');
});

test('模型按名找近路。只在同意后接出折返梯，踏步中间转镜，重开后指路直到交付',async t=>{
  const model=await mockModel(kilnReply);t.after(()=>model.close());
  const p=await enter(t,{mobile:false,seed:'吹陶笛',model:model.options});
  assert.equal(await p.locator('#stage').getAttribute('data-render'),'three');
  await kilnTrip(reader(p),'model',async()=>{await p.reload();});
  assert.equal(model.prompts.length,4);
  assert.match(model.prompts[2]!,/从彩绘室找通往拉坯间的近路/);
  assert.doesNotMatch(model.prompts[3]!,/"shortcut"|本层可试方向/);
});

test('从路线挪开占门位的旧桌，取消和确认后分别核对东边的路',async t=>{
  await clearDoor(await enter(t,{mobile:true,seed:'阶上第22'}));
});

test('320 宽简图，从旧屋找房间，改提案、查门牌、跨层返回和交付',async t=>{
  const p=await enter(t,{mobile:true,seed:'斜坡与木窗'});
  assert.equal(await p.locator('#stage').getAttribute('data-render'),'flat');
  await findLoft(p);
});

test('房间名留空时，建议名避开空格和全角数字不同的旧门牌。手写同名仍按原路走',async t=>{
  const p=await enter(t,{mobile:true,seed:'画眉'});
  const {el,click,version}=reader(p);
  const confirm=async(n:number)=>{await click('#confirm');await version(n);};
  await click('[data-tab=route]');await click('#search');
  await el('#placeName').fill('值 夜室');await el('#template').selectOption('workshop');
  await click('#propose');await confirm(1);
  await el('[data-go]').filter({hasText:'值 夜室'}).tap();await confirm(2);
  await click('#lamp');await version(3);
  const suggest=async(n:number)=>{
    await click('[data-tab=route]');await click('#findRoom');
    await el('#roomKind').selectOption('值夜室');
    assert.equal(await el('#roomName').getAttribute('data-suggestion'),'值夜室 '+n);
    assert.equal(await el('#roomName').inputValue(),'');
  };
  await suggest(2);
  await el('#roomName').fill('值夜室２');await click('#tryRoom');await confirm(4);
  await suggest(3);
  await el('#roomName').fill('值夜室 2');await click('#tryRoom');
  assert.equal(await el('svg[data-passage]').count(),0);
  await confirm(5);
  assert.equal(await el('#site').innerText(),'值夜室２');
  await click('[data-way=down]');await version(6);
  await suggest(3);await click('#tryRoom');
  assert.match(await el('#body').innerText(),/值夜室 3/);
  await confirm(7);
  assert.match(await el('#links').innerText(),/值夜室 3/);
});

test('320 宽楼内记路，重开后还能找见过的门牌，没看到的器物库不提前出现，留空也能另找一间',async t=>{
  const p=await enter(t,{mobile:true,seed:'梯间转镜0'});
  const {el,click,version}=reader(p);
  const entry=await el('#site').innerText();
  assert.ok(entry && entry!=='值夜室');
  const known=async()=>{await click('[data-tab=route]');await click('#knownRooms');};
  const follow=async(name:string,n:number)=>{
    await el('[data-room]').filter({hasText:name}).tap();
    await click('#confirm');await version(n);
  };
  await click('#lamp');await click('[data-way=up]');await version(2);
  await p.reload();await version(2);
  assert.equal(await el('#site').innerText(),'晾晒阁');
  await known();
  assert.match(await el('#body').innerText(),/值夜室/);
  assert.doesNotMatch(await el('#body').innerText(),/器物库/);
  await click('#close');await click('#findRoom');
  await el('#roomWay').selectOption('east');await el('#roomKind').selectOption('器物库');
  assert.equal(await el('#roomName').inputValue(),'');
  const name=await el('#roomName').getAttribute('data-suggestion');
  assert.ok(name && name!=='器物库');
  await click('#tryRoom');assert.ok((await el('#body').innerText()).includes(name));
  await click('#confirm');await version(3);
  await known();await follow('值夜室',4);
  assert.equal(await el('#site').innerText(),entry);
  await known();await follow('值夜室',5);
  assert.equal(await el('#site').innerText(),'值夜室');
  await click('[data-way=up]');await click('[data-way=up]');await version(7);
  await p.reload();await version(7);
  await known();
  assert.equal(await el('[data-room]').filter({hasText:'器物库'}).count(),2);
  await follow(name,8);
  assert.equal(await el('#site').innerText(),name);
});

test('从没有照明的小客房返回街面，重开后只记来路，在房里点过灯才记住器物库',async t=>{
  const p=await enter(t,{mobile:true,seed:'天色'});
  const {el,click,version}=reader(p);
  const back=async(n:number)=>{
    await click('[data-way=down]');await version(n);
    await p.reload();await version(n);
    await click('[data-tab=route]');await click('#knownRooms');
    assert.match(await el('#body').innerText(),/小客房.*去过/s);
  };
  await click('[data-way=up]');await version(1);
  assert.equal(await el('#site').innerText(),'小客房');
  await back(2);
  assert.doesNotMatch(await el('#body').innerText(),/器物库/);
  await click('#close');
  await click('[data-way=up]');await version(3);
  await click('#lamp');await version(4);
  assert.match(await el('#links').innerText(),/器物库/);
  await click('#lamp');await version(5);
  await back(6);
  await el('[data-room]').filter({hasText:'器物库'}).tap();
  assert.match(await el('#sheet').innerText(),/上楼到小客房.*目的地是器物库/s);
  await click('#confirm');await version(7);
  assert.equal(await el('#site').innerText(),'小客房');
  assert.doesNotMatch(await el('#links').innerText(),/器物库/);
});

test('320 宽替换资料，同名用途只列一次，按方向选择木屋后走进去能看到对应的木箱和木桶',async t=>{
  const kit=structuredClone(library);
  for (const room of kit.rooms) room.name='接待处';
  const p=await enter(t,{mobile:true,seed:'换班',kit});
  const {el,click,version}=reader(p);
  const confirm=async(n:number)=>{await click('#confirm');await version(n);};
  await click('[data-tab=route]');await click('#search');
  await el('#placeName').fill('沿河商店');await el('#template').selectOption('workshop');
  await click('#propose');await confirm(1);
  await el('[data-go]').filter({hasText:'沿河商店'}).tap();await confirm(2);
  await click('#lamp');await version(3);
  await click('[data-tab=route]');await click('#findRoom');
  const styles=()=>el('#roomStyle option').evaluateAll(rows=>rows.map(o=>(o as HTMLOptionElement).value).sort());
  await el('#roomWay').selectOption('up');
  assert.deepEqual(await el('#roomKind option').allTextContents(),['接待处']);
  assert.deepEqual(await styles(),['stone','terrace','timber']);
  await el('#roomWay').selectOption('down');
  assert.deepEqual(await styles(),['stone','timber']);
  await el('#roomStyle').selectOption('timber');
  await click('#tryRoom');await confirm(4);
  await click('[data-way=down]');await version(5);
  await p.reload();await version(5);
  assert.equal(await el('#site').innerText(),'接待处');
  await click('[data-tab=objects]');
  assert.deepEqual(await el('[data-part]').evaluateAll(rows=>rows.map(o=>o.getAttribute('data-part')).sort()),
    ['barrel','chest','crate','stool']);
});

test('桌面模型从工坊找通廊，直接点进通廊，旋转、重开和关灯后按眼前的路继续',async t=>{
  const model=await mockModel(roomReply);
  t.after(()=>model.close());
  const p=await enter(t,{mobile:false,seed:'薄荷糖',model:model.options});
  assert.equal(await p.locator('#stage').getAttribute('data-render'),'three');
  await findPassage(p);
  assert.equal(model.prompts.length,3);
  assert.match(model.prompts[0]!,/可用方向 [^。]*east/);
  assert.doesNotMatch(model.prompts[1]!,/可用方向|leftOf|编藤果篮/);
  for(const prompt of model.prompts) assert.ok(!library.signs.some(s=>prompt.includes(s.text)));
});

test('重复约人只保留可行的房间和记号，翻回方案与再次预览都要说明约见落空',async t=>{
  const first=JSON.parse(roomReply(1)).annex;
  const model=await mockModel(n=>JSON.stringify({annex:n===1?first:{...first,name:'纸样间',way:'up'}}));
  t.after(()=>model.close());
  const p=await enter(t,{mobile:true,seed:'薄荷糖',model:model.options});
  const {el,click,ask,choose,story,version}=await workshop(p,'红砂工坊');
  await click('#lamp');await click('[data-tab=route]');
  await el('[data-go]').filter({hasText:'红砂工坊'}).click();await click('#confirm');await version(2);
  await choose('model');await ask('找拓印室和保管员。');
  await click('#offer');await click('#confirm');await version(3);
  await ask('再上楼找纸样间，也约人在那里见面。');
  assert.match(await story(),/委托无法安排.*纸样间/);
  await click('#offer');
  assert.match(await el('#body').innerText(),/委托无法安排.*记号/s);
  await click('#close');await p.reload();await version(3);
  await click('#offer');
  assert.match(await el('#body').innerText(),/委托无法安排.*记号/s);
  await click('#confirm');await version(4);
  await click('[data-way=up]');await version(5);
  assert.equal(await el('[data-op=accept]').count(),0);
  await click('[data-tab=objects]');await click('[data-part=basket]');await click('[data-op=study]');await version(6);
  assert.match(await el('#detail').innerText(),/记号指向红砂工坊/);
  await click('[data-way=down]');await click('[data-way=east]');await version(8);
  assert.equal(await el('#site').innerText(),'拓印室');
  assert.equal(await el('[data-op=accept]').count(),1);
  assert.equal(model.prompts.length,2);
});

for (const mobile of [false,true]) test('地下室照明，收起提灯后搬动木箱、重访和长休 '+(mobile?'320 简图':'1280 立体'),async t=>{
  const p=await enter(t,{mobile,seed:mobile?'红围裙':'翻身7'});
  assert.equal(await p.locator('#stage').getAttribute('data-render'),mobile?'flat':'three');
  await lightPlay(p,mobile);
});

for(const seed of ['红围裙','翻身7'])
test('地面光源留在地下室。行到外梯时消失，真正走回房间才恢复'+(seed==='翻身7'?' · 第二种':''),async t=>{
  const p=await enter(t,{mobile:false,seed});
  const {el,click,version}=reader(p);
  await click('[data-way=down]');await click('[data-illuminate=prism]');await click('#confirm');await version(2);
  const canvas=el('#world'),at=await canvas.getAttribute('data-light');assert.ok(at);
  await p.clock.install({time:new Date('2026-01-01T08:00:00Z')});
  await p.clock.pauseAt(new Date('2026-01-01T08:01:00Z'));
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.waitForSelector('#stage[data-motion=auto]');
  for (const [way,n] of [['up',3],['down',4]] as const) {
    await el('[data-way='+way+']').evaluate(b=>(b as HTMLButtonElement).click());
    // 收件会显示过渡提示，地图在下个 rAF 起步。暂停时先推进一帧，再读真实的移动标记。
    await p.waitForSelector('#crossing:visible');
    await p.clock.fastForward(16);
    await p.waitForSelector('#world[data-moving=true]');
    await p.clock.fastForward(614);
    assert.equal(await canvas.getAttribute('data-surface'),'passage');
    assert.equal(await canvas.getAttribute('data-light'),null);
    await p.clock.fastForward(950);await version(n);
    assert.equal(await canvas.getAttribute('data-light'),way==='up'?null:at);
  }
  assert.equal(at,'0,-10,7');
  assert.match(await el('#detail').innerText(),/光源位置.*南 7/);
  assert.equal(await el('#time').innerText(),'06:00');
});

test('320 宽离线先找线索，重访原址再约人。预览可以取消，见面后另行接下委托',async t=>{
  // 此卷的线索在可开合的木箱上，同时核对记录和寄存。
  const page=await enter(t,{mobile:true,seed:'针线篓1'});
  const {el,version}=reader(page);
  const tap=async(selector:string)=>{
    await el(selector).tap();
    await el('main:not([aria-busy=true])').waitFor();
  };
  const confirm=async(n:number)=>{await tap('#confirm');await version(n);};
  const fit=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll('#body,#scroll')]
    .every(e=>e.scrollWidth<=e.clientWidth+1));
  const noSpoiler=async(selector:string)=>{
    const text=await el(selector).innerText();
    assert.ok(!library.signs.some(s=>text.includes(s.text)));
  };
  await tap('[data-tab=route]');await tap('#search');
  await el('#placeName').fill('修伞铺');
  await el('#template').selectOption('workshop');
  await el('#direction').selectOption('west');
  await el('#zone').fill('零件库');
  assert.equal(await el('#withErrand option[value=clue]').count(),1);
  await el('#withErrand').selectOption('clue');
  await tap('#propose');
  assert.match(await el('#body').innerText(),/零件库.*记号/s);
  await noSpoiler('#body');assert.ok(await fit());
  await confirm(1);
  await el('[data-go]').filter({hasText:'修伞铺'}).tap();await confirm(2);
  await tap('#lamp');await version(3);
  assert.equal(await el('[data-op=accept],[data-op=errand]').count(),0,'尚未去过零件库');
  await tap('[data-way=west]');await version(4);
  assert.equal(await el('#site').innerText(),'零件库');
  assert.equal(await el('[data-op=errand]').count(),library.errands.length);
  await noSpoiler('#detail');

  await tap('[data-tab=objects]');await tap('[data-part=chest]');await tap('[data-op=lid]');await version(5);
  await tap('[data-store=amber]');await version(6);
  await tap('[data-op=study]');await version(7);
  const mark=await el('[data-examined]').innerText();
  assert.match(mark,/记号指向修伞铺/);
  await tap('[data-op=lid]');await version(8);
  await tap('[data-way=east]');await version(9);
  await tap('[data-tab=route]');await tap('[data-go]');await confirm(10);
  await tap('#lamp');await version(11);
  await tap('[data-tab=route]');await tap('#search');
  await el('#placeName').fill('修伞铺');await tap('#propose');
  assert.match(await el('#body').innerText(),/已经有这处地址/);
  await confirm(12);
  assert.equal(await el('[data-op=errand],[data-op=accept]').count(),0,'暗处看不到候选或来人');
  await tap('#lamp');await version(13);

  const plan='[data-op=errand][data-zone=next][data-on=chest][data-motive=seal]';
  const site=await el('#flat').getAttribute('aria-label');
  const balance=Number(await el('#jug').innerText());
  assert.match(await el('#detail').innerText(),/可选委托.*零件库.*木箱.*已查过/s);
  await page.setViewportSize({width:320,height:540});
  await tap(plan);
  assert.match(await el('#body').innerText(),/见面后.*是否接下.*零件库.*木箱.*先前的记录.*热量/s);
  assert.ok(await el('#body').evaluate(e=>{
    const proof=Array.from(e.querySelectorAll('p')).find(p=>p.textContent.includes('先前的记录'));
    return proof && proof.getBoundingClientRect().bottom<=e.querySelector('.decide')!.getBoundingClientRect().top;
  }),'窄屏第一次打开弹窗就能看清要核对的物件和交付方式');
  assert.ok(await el('#confirm').evaluate(e=>{
    const r=e.getBoundingClientRect();
    return r.bottom<=innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e;
  }));
  assert.ok(await fit());
  await page.getByRole('button',{name:'再想想'}).tap();await version(13);
  assert.equal(await el('#flat').getAttribute('aria-label'),site);
  assert.equal(await el('[data-op=accept]').count(),0);
  await page.reload();await version(13);
  await tap(plan);await confirm(14);
  assert.equal(await el('[data-op=errand],[data-op=report]').count(),0);
  assert.equal(await el('#scroll').evaluate(e=>e.scrollTop),0,'确认见面后，应从来人的自述读起');
  assert.match(await el('#detail').innerText(),/保管员.*✓ 细看零件库的木箱/s);
  assert.equal(Number(await el('#jug').innerText()),balance);
  await tap('[data-op=accept]');await confirm(15);
  await tap('[data-op=report]:not([data-give])');await confirm(16);
  assert.equal(Number(await el('#jug').innerText()),balance+library.errands.find(e=>e.id==='seal')!.reward);
  await tap('[data-way=west]');await version(17);
  assert.equal(await el('[data-op=errand]').count(),0);
  await tap('[data-tab=objects]');await tap('[data-part=chest]');
  assert.equal(await el('[data-op=lid]').innerText(),'打开木箱');
  await tap('[data-op=lid]');await version(18);
  assert.equal(await el('[data-examined]').innerText(),mark);
  assert.match(await el('[data-take=amber]').innerText(),/暖石 × 1/);
  assert.ok(await fit());
});

test('同一座楼的两只果篮可分别选。独立模型从行囊提出见面，过期后重新提案，接单再查',async t=>{
  const {event,...place}=studio;
  const model=await mockModel((n):string=>{
    if (n===1) return JSON.stringify({place});
    const match=model.prompts[n-1]!.match(/^act\.(\d+) 拟在晾布间.*保管员.*染料库的编藤果篮/m);
    return JSON.stringify({choice:Number(match?.[1])});
  });
  t.after(()=>model.close());
  const page=await enter(t,{mobile:false,seed:'铜纽扣',model:model.options});
  const {el,click,version,choose,ask,story}=reader(page);
  await choose('model');await ask('我想找一家染布坊，上楼晾布，地下存染料。');
  await click('#offer');await click('#confirm');await click('#lamp');
  await el('[data-go]').filter({hasText:place.name}).click();await click('#confirm');await version(3);
  await click('[data-way=down]');await click('[data-way=up]');await click('[data-way=up]');await version(6);
  for (const name of ['染布坊','染料库']) {
    const group=page.getByRole('group',{name:new RegExp(name+'.*编藤果篮')});
    assert.equal(await group.getByRole('button',{name:/保管员/}).count(),1,'分清'+name+'的委托');
  }
  await click('[data-tab=bag]');
  const question='我想在楼上见位保管员，问问染料库里那只果篮。';
  await ask(question);
  assert.match(await story(),/待确认.*晾布间.*保管员.*染料库/);
  assert.ok(!library.signs.some(s=>model.prompts[1]!.includes(s.text)));
  await click('#offer');await click('#close');await click('#lamp');await version(7);
  await click('#lamp');await version(8);
  assert.equal(await el('#offer,[data-op=accept]').count(),0);
  await ask(question);await click('#offer');await click('#confirm');await version(9);
  assert.equal(await el('[data-tab=here]').getAttribute('aria-pressed'),'true');
  assert.match(await el('#detail').innerText(),/保管员.*染料库的编藤果篮/s);
  await click('[data-op=accept]');await click('#confirm');await version(10);
  await page.getByRole('button',{name:'查看路线'}).click();
  await click('[data-errand-step]');await version(11);
  assert.equal(await el('[data-seek]').count(),0,'入口的同类果篮不是目标');
  await click('[data-errand-step]');await click('[data-seek=basket]');await click('[data-op=study]');await version(13);
  assert.ok((await el('[data-examined]').innerText()).includes(library.signs[1]!.text));
  await click('[data-errand-step]');await click('[data-errand-step]');await version(15);
  await click('[data-op=report]:not([data-give])');await click('#confirm');await version(16);
  assert.match(await el('#detail').innerText(),/结清/);
  assert.equal(model.prompts.length,3);
});

for (const mobile of [true,false]) test((mobile?'320 宽离线':'桌面模型')+'跨街回旧址。先出附室，取消、刷新、绕路和换支，再到原屋交付',async t=>{
  const [seed,room]=mobile?['纸箱','雨衣店'] as const:['冬日车站','印刷铺'] as const;
  const model=mobile?null:await mockModel(()=>JSON.stringify({place:{name:room}}));
  if (model) t.after(()=>model.close());
  const page=await enter(t,{mobile,seed,...(model?{model:model.options}:{})});
  const initial=await page.request.post(new URL('/api',page.url()).href,{data:{op:'open',saveId:'solo',branchId:'main'}});
  const street=(await initial.json() as ReturnType<WorldGame['open']>).scene.exits.find(e=>e.settled && e.kind==='street');
  assert.ok(street);
  const other=street.name;
  const {el,choose,version,ask,story}=await workshop(page,room,
    {way:mobile?'west':'up',name:mobile?'小库房':'排版室',clue:true});
  const press=async(selector:string,text?:string)=>{
    const target=text?el(selector).filter({hasText:text}):el(selector);
    if (mobile) await target.tap();else await target.click();
    await el('main:not([aria-busy=true])').waitFor();
  };
  const confirm=async(n:number)=>{await press('#confirm');await version(n);};
  const route=()=>press('[data-tab=route]');
  const go=async(name:string,n:number)=>{await route();await press('[data-go]',name);await confirm(n);};
  const home=await el('#site').innerText();
  await press('#lamp');await go(room,2);
  await press('[data-way]');await version(3);
  const annex=await el('#site').innerText();
  await press('[data-way]');await press('[data-motive=inventory]');await confirm(5);
  await press('[data-op=accept]');await confirm(6);
  await go(home,7);await go(other,8);
  await press('[data-way=down]');await version(9);
  const low=await el('#site').innerText();
  await press('[data-tab=bag]');await press('[data-return-job]');
  assert.ok((await el('#sheet').innerText()).includes(other));
  await press('#close');
  assert.equal(await el('[data-next-route]').count(),0);
  await version(9);
  if (model) {
    await choose('model');await ask('我想回'+room+'。');
    assert.ok((await story()).includes(other));
    // 保留新房用途表，不能泄露旧楼私有门牌。
    const kinds=library.rooms.map(r=>r.name+'('+r.levels.join('/')+'，'+r.styles.join('/')+')').join('、');
    const prompt=model.prompts[0]!,catalog='新房用途表（仅供提案）· '+kinds+'。';
    assert.ok(prompt.split('\n').includes(catalog) && !catalog.includes(annex));
    assert.ok(!prompt.replace(catalog,'').includes(annex),'本楼门牌、事实与动作都不能带上另一栋楼的附室');
    await press('#offer');
  } else {
    await route();await press('#search');
    await el('#placeName').fill(room);await press('#propose');
  }
  assert.equal(await el('#site').innerText(),low);
  assert.ok((await el('#body').innerText()).includes(room));
  await confirm(10);
  assert.equal(await el('#site').innerText(),other);
  await page.reload();await version(10);
  assert.ok((await el('[data-next-route]').innerText()).includes(home));
  await press('#save');await el('#version').selectOption('0');await press('#fork');await reader(page).version(0);
  await route();
  assert.equal(await el('[data-next-route],[data-return-job]').count(),0);
  // 初始分支仍能查到街面上已有的门，但不能查到主支后来提出的地址。
  await press('[data-addresses]');
  assert.equal(await el('#body [data-address]').count(),1);
  assert.ok((await el('#body [data-address]').innerText()).includes(home));
  assert.ok(!(await el('#body').innerText()).includes(room));
  await press('#close');
  await press('#save');await press('#body [data-branch=main]');await version(10);
  assert.ok((await el('[data-next-route]').innerText()).includes(home));
  await press('[data-way=down]');await version(11);
  assert.ok((await el('[data-next-route]').innerText()).includes(other));
  await press('[data-stop-route]');await route();
  assert.equal(await el('[data-next-route]').count(),0);
  await press('[data-addresses]');await press('#body [data-address]',room);await confirm(12);
  await press('[data-next-route]');await confirm(13);
  assert.equal(await el('#site').innerText(),home);
  assert.ok((await el('[data-next-route]').innerText()).includes(room));
  assert.ok(await el('#scroll').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await press('[data-next-route]');await confirm(14);
  assert.equal(await el('#site').innerText(),room);
  assert.equal(await el('[data-next-route],[data-errand-step],[data-give]').count(),0);
  await press('#lamp');await version(15);
  await route();
  assert.ok((await el('[data-errand-step]').innerText()).includes(annex));
  await press('[data-tab=here]');await press('[data-give=prism]');await confirm(16);
  assert.match(await el('#detail').innerText(),/结清/);
  if (model) assert.equal(model.prompts.length,1);
});
