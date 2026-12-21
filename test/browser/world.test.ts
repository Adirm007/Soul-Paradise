import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { library } from '../fixtures/generated.ts';
import { create, observe } from '../../src/world/simulation.ts';
import { startWorld } from '../fixtures/generated.ts';
import { mockModel } from '../fixtures/world-model.ts';
import { filmPage } from '../fixtures/world-film.ts';
import { clickReturnFlight, pointAt, askStudio, reader, studio } from '../fixtures/world-talk.ts';

async function enter(t:TestContext,width=1366,flat=false,seed='冷杉之下',model?:{url:string;model:string},expected:RegExp[] = []) {
  const server=await startWorld({port:0,file:':memory:',seed,...(model?{model}:{})});
  let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
  t.after(async()=>{await browser?.close();await server.close();});
  browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',
    args:flat?['--disable-webgl']:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width,height:width>600?800:844},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'});
  if(/实地对峙/.test(t.name)) await filmPage(page,t,[2,6],'combat','standalone',seed);
  if(/直接点中梯级|挡住物件|正常动效/.test(t.name)) await filmPage(page,t,[1,6],'treads','standalone',seed);
  if(/楼上的委托人被高柜|点灯寄存/.test(t.name)) await filmPage(page,t,[4,6],'storage','standalone',seed);
  if(/拦住越权|丢失回包|服务掉线/.test(t.name)) await filmPage(page,t,[7,8],'offline',model?'standalone-mock-model':'standalone',seed);
  if(/新建来客、同行|调查手记/.test(t.name)) await filmPage(page,t,[4,6],'journey',flat?'standalone-no-webgl':'standalone',seed);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if (m.type()!=='error') return;
    const match=expected.findIndex(re=>re.test(m.text()));
    if (match>=0) expected.splice(match,1);
    else errors.push(m.text());
  });
  t.after(()=>{assert.deepEqual(errors,[]);assert.deepEqual(expected,[]);});
  const response=await page.goto(server.url);
  assert.ok(response?.ok());
  await page.waitForSelector('[data-ready="yes"]',{timeout:15000});
  page.setDefaultTimeout(8000);
  return page;
}
test('立体世界直接可玩。转镜头不改存档，上下楼、点灯、看实物、刷新、分支、原路返回',async t=>{
  const p=await enter(t);
  assert.equal(await p.locator('#stage').getAttribute('data-render'),'three');
  assert.ok(await p.locator('#world').isVisible());
  const room=()=>p.locator('#site').textContent();
  const index=await room();
  await p.locator('#right').click();
  assert.equal(await p.locator('main').getAttribute('data-version'),'0');
  await p.locator('[data-way="up"]').first().click();
  await p.waitForSelector('main[data-floor="1"]');
  const high=await room();
  assert.notEqual(high,index);
  await p.reload();
  await p.waitForSelector('main[data-floor="1"][data-ready="yes"]');
  assert.equal(await room(),high);
  await p.locator('[data-way="down"]').first().click();
  await p.waitForSelector('main[data-floor="0"]');
  assert.equal(await room(),index);
  await p.locator('#lamp').click();
  await p.waitForSelector('#lamp[aria-pressed=true]');
  await p.locator('[data-way="down"]').first().click();
  await p.waitForSelector('main[data-floor="-1"]');
  await p.locator('[data-tab=objects]').click();
  await p.locator('[data-part]').first().click();
  const lid=p.locator('[data-op=lid]');
  if (await lid.count()) await lid.click();
  await p.locator('[data-op=study]').click();
  await p.waitForSelector('[data-examined=yes]');
  await p.locator('#save').click();
  await p.locator('#fork').click();
  await p.waitForSelector('main[data-branch]:not([data-branch="main"])');
  await p.locator('[data-way=up]').first().click();
  await p.waitForSelector('main[data-floor="0"]');
  assert.equal(await room(),index);
});
for(const width of [390,320]) test('窄屏可走楼梯、发问、查路线，正文不挤出屏幕 '+width,async t=>{
  const p=await enter(t,width,width===320);
  assert.equal(await p.locator('#stage').getAttribute('data-render'),width===320?'flat':'three');
  await p.locator('[data-way=up]').first().tap();
  await p.waitForSelector('main[data-floor="1"]');
  await p.locator('#send').tap();
  await p.waitForSelector('#story [data-page]');
  assert.match(await p.locator('#story').innerText(),/地上 2 层/);
  await p.locator('[data-way=down]').first().tap();
  await p.waitForSelector('main[data-floor="0"]');
  await p.locator('[data-tab=route]').tap();
  await p.waitForSelector('[data-go]');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
});

test('直接点中梯级，按实高度转镜、重开、上下各走一级，回到原层还能穿过通廊',async t=>{
  const p=await enter(t);
  const start=await p.locator('#site').innerText();
  // 当前种子南侧折返梯的第二跑。另按服务端坐标校验命中位置。
  const target=await clickReturnFlight(p);
  assert.equal(target.key,'-1.58,8,9.45');
  await p.waitForSelector('main[data-floor=path][data-version="1"]');
  const foot=()=>p.locator('#world').getAttribute('data-foot');
  assert.equal(await foot(),target.key);
  await p.locator('#send').click();
  await p.waitForSelector('#story [data-page]');
  assert.match(await p.locator('#story').innerText(),/第 16 级 · 折返楼梯/);
  await p.locator('#right').click();
  assert.equal(await foot(),target.key);
  await p.reload();
  await p.waitForSelector('main[data-ready=yes][data-floor=path]');
  assert.equal(await foot(),target.key);
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector('main[data-version="2"]');
  assert.equal(await foot(),'-1.3,8.5,9.45');
  await p.keyboard.press('ArrowLeft');
  await p.waitForSelector('main[data-version="3"]');
  assert.equal(await foot(),target.key);
  await p.locator('[data-way=down]').click();
  await p.waitForSelector('main[data-version="4"][data-floor="0"]');
  assert.equal(await p.locator('#site').innerText(),start);
  await p.locator('[data-way=east]').click();
  await p.waitForSelector('main[data-version="5"][data-floor="0"]');
  assert.equal(await foot(),'14,0,0');
  await p.locator('[data-way=west]').click();
  await p.waitForSelector('main[data-version="6"]');
  assert.equal(await p.locator('#site').innerText(),start);
  assert.equal(await p.locator('#time').innerText(),'06:00');
});

for(const seed of ['路标9','薄荷糖']) test('窄屏简图转四面都能看全折返梯，实点外段第十六级再刷新 '+seed,async t=>{
  const p=await enter(t,320,true,seed);
  const {click,el,version}=reader(p);
  await click('#lamp');await version(1);
  const reply=p.waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON()?.op==='act');
  await click('[data-way=up]');await version(2);
  const snapshot=await (await reply).json();
  const path=snapshot.scene.space.links.find((l:{way:string})=>l.way==='up').path;
  const step=path.find((s:{y:number})=>s.y===8);
  const key=[step.x,step.y,step.z].join(',');
  let target:{x:number;y:number}|undefined;
  // 街面上方的楼层实际跟脚。逐面检查同一张在屏简图，避免用离屏副本的楼心投影点选。
  for(const turn of [1,2,3,0]) {
    await click('#right');
    const result=await el('#flat').evaluate(async (canvas,{path,step})=>{
      const file='/flat.js';
      const {inspectSketch}=await import(file);
      const {clientWidth:w,clientHeight:h}=canvas;
      const {scale,projection}=inspectSketch(canvas,[step,...path]);
      const half=scale/2;
      const missed=projection.slice(1).filter(({x,y}:{x:number;y:number})=>
        x<half || x+half>w || y<half*.75 || y+half*.75>h);
      return {missed,point:projection[0]};
    },{path,step});
    assert.deepEqual(result.missed,[],seed+' 第 '+turn+' 面有踏步在简图外');
    target=result.point;
  }
  assert.ok(target);
  await version(2);
  await el('#flat').tap({position:{x:target.x,y:target.y}});
  await version(3);
  assert.equal(await el('#flat').getAttribute('data-foot'),key);
  await p.reload();await version(3);
  assert.equal(await el('#flat').getAttribute('data-foot'),key);
  await click('[data-way=down]');await version(4);
  assert.equal(await el('main').getAttribute('data-floor'),'0');
});

test('正常动效在原地面起步，只在两端之间走梯段。半途转镜或减弱动效直接回到已存落点',async t=>{
  for(const [seed,way] of [['冷杉之下','up'],['玻璃塔','down'],['环谷','side']] as const) {
    const p=await enter(t,1366,false,seed);
    await p.clock.install({time:new Date('2026-01-01T08:00:00Z')});
    await p.clock.pauseAt(new Date('2026-01-01T08:01:00Z'));
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.waitForSelector('#stage[data-motion=auto]');
    const canvas=p.locator('#world'),stage=p.locator('#stage');
    const link=way==='side'?p.locator('#links button:not([data-way=down],[data-way=up])').first():p.locator('[data-way='+way+']');
    const start=await p.locator('#site').innerText();
    await link.evaluate(b=>(b as HTMLButtonElement).click());
    await p.waitForSelector('#crossing:visible');
    await p.clock.fastForward(16);
    await p.waitForSelector('#world[data-moving=true]');
    const saved=await stage.getAttribute('data-foot');
    await p.clock.fastForward(84);
    assert.equal(await canvas.getAttribute('data-surface'),'entry');
    assert.equal((await canvas.getAttribute('data-foot'))!.split(',')[1],'0');
    await p.clock.fastForward(590);
    assert.equal(await canvas.getAttribute('data-surface'),'passage');
    assert.equal(await p.locator('#site').innerText(),start);
    assert.ok((await p.locator('#crossing').innerText()).includes(start));
    if (way==='up') {
      await p.clock.fastForward(960);
    } else if (way==='down') {
      await p.locator('#right').evaluate(b=>(b as HTMLButtonElement).click());
    } else {
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.clock.fastForward(35);
    }
    await p.waitForSelector('main[data-version="1"]');
    assert.notEqual(await p.locator('#site').innerText(),start);
    assert.ok(await p.locator('#crossing').isHidden());
    assert.notEqual(await canvas.getAttribute('data-surface'),'passage');
    assert.equal(await canvas.getAttribute('data-foot'),saved);
    assert.equal(await p.locator('main').getAttribute('data-version'),'1');
    assert.equal(await p.locator('#time').innerText(),'06:00');
    await p.close();
  }
});

test('挡住物件的高段楼梯退隐。点到画面里的木箱，转向和近看仍能在正面开盖',async t=>{
  const p=await enter(t,1366,false,'翻身7');
  await p.locator('#lamp').click();
  await p.waitForSelector('#lamp[aria-pressed=true]');
  await p.locator('[data-way=down]').click();
  await p.waitForSelector('main[data-floor="-1"]');
  const map=p.locator('#world');
  assert.match(await map.getAttribute('data-cutaway')??'',/通路/);
  const chest=await pointAt(p,'part/chest');
  await p.waitForSelector('[data-part=chest][aria-pressed=true]');
  await p.locator('#near').click();
  await p.locator('#right').click();
  assert.equal(await p.locator('main').getAttribute('data-version'),'2');
  await p.locator('[data-op=lid]').click();
  await p.waitForSelector('main[data-version="3"]');
  assert.equal(chest.front,'-1,-10,0');
  assert.equal(await map.getAttribute('data-foot'),chest.front);
  await p.locator('[data-op=study]').click();
  await p.waitForSelector('[data-examined=yes]');
});

for(const [width,seed] of [[1280,'翻身7'],[320,'翻身10']] as const)
test('点灯寄存、37° 斜摆预览不扣物品，重开和换层后取回 '+width,async t=>{
  const p=await enter(t,width,width===320,seed);
  const version=async(n:number)=>p.waitForSelector('main[data-version="'+n+'"]');
  const click=async(s:string)=>p.locator(s).first().click();
  await click('#lamp');await version(1);
  await click('[data-way=down]');await version(2);
  await click('[data-tab=objects]');await click('[data-part=chest]');
  await click('[data-op=lid]');await version(3);
  await click('[data-store]');await version(4);
  assert.match(await p.locator('[data-take]').first().innerText(),/暖石.*1/);
  await click('[data-op=arrange]');
  await p.locator('#angle').fill('37');
  await click('#places');
  await p.waitForSelector('#floorPlan[data-angle="37"]');
  await click('#nextPosition');
  assert.ok(await p.locator('#floorPlan').isVisible());
  assert.equal(await p.locator('main').getAttribute('data-version'),'4');
  await click('#place');await version(5);
  assert.match(await p.locator('#detail').innerText(),/37°/);
  await click('[data-way=up]');await version(6);
  await p.reload();await p.waitForSelector('[data-ready=yes]');
  await click('[data-way=down]');await version(7);
  await click('[data-tab=objects]');await click('[data-part=chest]');
  assert.match(await p.locator('#detail').innerText(),/37°/);
  await click('[data-take]');await version(8);
  assert.equal(await p.locator('[data-take]').count(),0);
  await click('[data-tab=bag]');
  assert.match(await p.locator('#detail').innerText(),/暖石 × 4/);
  assert.equal(await p.locator('#jug').innerText(),'9');
  assert.equal(await p.locator('#time').innerText(),'06:00');
});

test('窄屏出工与清晨预览。查看四十八段不消耗，跨日重开能接下一班',async t=>{
  const p=await enter(t,320,true,'低地的回声');
  const dawn=()=>p.getByRole('button',{name:'休息到清晨'}).tap();
  await dawn();
  await p.locator('.periods summary').tap();
  assert.equal(await p.locator('.period').count(),48);
  assert.match(await p.locator('.period').first().innerText(),/06:00 → 06:30.*日光/);
  assert.match(await p.locator('.period').last().innerText(),/05:30 → 06:00.*无光.*扣 3 份魂/);
  assert.match(await p.locator('.period').first().innerText(),/理智 \+10/);
  assert.match(await p.locator('.period').nth(3).innerText(),/超出上限 .*未计。\s*理智不变/);
  for(const height of [844,540]) {
    await p.setViewportSize({width:320,height});
    assert.ok(await p.locator('#confirm').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.bottom<=innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
    }));
  }
  await p.setViewportSize({width:320,height:844});
  await p.locator('#close').tap();
  assert.equal(await p.locator('main').getAttribute('data-version'),'0');
  const shift=p.locator('[data-op=shift]');
  const offer=observe(create('低地的回声',library),library).supply!.shift!;
  const pay=Math.floor(library.supply.wage*offer.ticks/16);
  assert.ok(pay>0);
  assert.ok((await shift.innerText()).includes(offer.name));
  assert.ok((await shift.innerText()).includes('预付 '+pay+' 份魂'));
  await shift.tap();
  await p.locator('#confirm').tap();
  await p.waitForSelector('main[data-version="1"]');
  const paid=library.opening.souls+pay;
  assert.equal(await p.locator('#jug').innerText(),String(paid));
  // K 版按工时连续接单。旧货单随结算失效，下一班预览不能再预付上一班的工钱。
  assert.ok(await shift.isEnabled());
  await shift.tap();
  await p.locator('#close').tap();
  assert.equal(await p.locator('main').getAttribute('data-version'),'1');
  assert.equal(await p.locator('#jug').innerText(),String(paid));
  await dawn();
  await p.locator('#confirm').tap();
  await p.waitForSelector('main[data-version="2"]');
  await p.reload();
  await p.waitForSelector('main[data-ready=yes]');
  assert.equal(await p.locator('#jug').innerText(),String(paid-library.opening.dayCost));
  assert.equal(await p.locator('#day').innerText(),'第 2 日');
  assert.equal(await p.locator('#time').innerText(),'06:00');
  assert.ok(await shift.isEnabled());
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
});

test('离线委托先试算，路上可绕行。一次闪光同时安抚和修灯，收据只入账一回',async t=>{
  const p=await enter(t,390,false,'勘查170');
  const act=async(selector:string,v:number)=>{
    await p.locator(selector).first().tap();
    await p.waitForSelector('#confirm',{timeout:2500});
    assert.equal(await p.locator('main').getAttribute('data-version'),String(v-1));
    await p.locator('#confirm').tap();
    await p.waitForSelector('main[data-version="'+v+'"]');
  };
  await act('[data-op=accept]',1);
  await p.locator('#lamp').tap();
  await p.waitForSelector('main[data-version="2"]');
  await p.locator('[data-tab=route]').tap();
  const task=observe(create('勘查170',library),library).job!;
  assert.equal(task.motive,'fix');
  const to=p.locator('[data-go][data-boundary=wild]').filter({hasText:task.place});
  await to.tap();await p.waitForSelector('#confirm');
  assert.match(await p.locator('#body').innerText(),/06:30/);
  assert.equal(await p.locator('#time').innerText(),'06:00');
  await p.locator('#close').tap();
  assert.equal(await p.locator('main').getAttribute('data-version'),'2');
  await act('[data-go][data-boundary=wild]',3);
  assert.match(await p.locator('#detail').innerText(),/纸翼兽/);
  assert.match(await p.locator('#light').innerText(),/聚落外/);
  await p.locator('[data-tab=bag]').tap();
  await act('[data-use=prism]',4);
  assert.match(await p.locator('#detail').innerText(),/碎光晶 × 2/);
  await p.locator('[data-tab=here]').tap();
  assert.match(await p.locator('#detail').innerText(),/平静/);
  assert.equal(await p.locator('[data-op=claim]').count(),0);
  await p.locator('#lamp').tap();
  await p.waitForSelector('main[data-version="5"]');
  assert.match(await p.locator('#light').innerText(),/引路灯.*聚落外/);
  await p.locator('[data-tab=route]').tap();
  await act('[data-go][data-boundary=town]',6);
  await act('[data-op=report]',7);
  assert.equal(await p.locator('#jug').innerText(),'12');
  await p.reload();await p.waitForSelector('main[data-ready=yes]');
  assert.equal(await p.locator('[data-op=report]').count(),0);
  assert.match(await p.locator('#detail').innerText(),/结清/);
  assert.equal(await p.locator('#jug').innerText(),'12');
});

for (const [width,seed,pulses] of [[1280,'勘查6',3],[320,'勘查19',2]] as const)
test('实地对峙、预览和退回，重开后从第七格继续，战后原地收魂 '+width,async t=>{
  const p=await enter(t,width,width===320,seed);
  let step=1;
  const confirm=async(selector:string)=>{
    await p.locator(selector).first().click();
    await p.locator('#confirm').click();
    await p.waitForSelector('main[data-version="'+(++step)+'"]');
  };
  await p.locator('#lamp').click();
  await p.waitForSelector('main[data-version="1"]');
  await p.locator('[data-tab=route]').click();
  await confirm('[data-boundary=wild]');
  await confirm('[data-move=enter]');
  const clock=await p.locator('#time').innerText();
  assert.equal(clock,'06:30');
  assert.equal(await p.locator('[data-cell]').count(),9);
  const cell=p.locator('[data-cell="6"]');
  await cell.click();await p.waitForSelector('#confirm');
  assert.equal(await p.locator('#stage').getAttribute('data-foot'),'0,0,1');
  await p.locator('#close').click();
  await confirm('[data-cell="6"]');
  await p.reload();await p.waitForSelector('main[data-ready=yes]');
  assert.equal(await p.locator('#stage').getAttribute('data-foot'),'-1,0,1');
  assert.equal(await cell.getAttribute('aria-current'),'true');
  await confirm('[data-move=guard]');
  for(let i=0;i<pulses;i++) {
    assert.equal(await p.locator('#time').innerText(),clock);
    await confirm('[data-move=pulse]');
  }
  assert.equal(await p.locator('#time').innerText(),'07:00');
  assert.equal(await p.locator('[data-cell]').count(),0);
  await confirm('[data-op=claim]');
  assert.equal(await p.locator('#jug').innerText(),'11');
  assert.equal(await p.locator('[data-op=claim]').count(),0);
  assert.equal(await p.locator('#time').innerText(),'07:00');
});

async function withModel(t:TestContext,answer:(prompt:string,n:number)=>object|string|undefined,seed='访客',expected:RegExp[]=[]) {
  const prompts:string[]=[];
  const model=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const text=JSON.parse(Buffer.concat(chunks).toString()).messages[0].content;
    const result=answer(text,prompts.push(text));
    if(result) res.end(JSON.stringify({choices:[{message:{content:typeof result==='string'?result:JSON.stringify(result)}}],usage:{total_tokens:83}}));
  });
  model.listen(0,'127.0.0.1');
  await once(model,'listening');
  t.after(()=>{model.closeAllConnections();model.close();});
  const addr=model.address();
  assert.ok(addr && typeof addr==='object');
  const page=await enter(t,1280,false,seed,{url:'http://127.0.0.1:'+addr.port,model:'local-scene'},expected);
  await page.selectOption('#mode','model');
  const send=async(text:string)=>{
    await page.locator('#words').fill(text);
    await page.locator('#send').click();
    await page.waitForSelector('main[aria-busy=false]');
  };
  return {page,prompts,send};
}

test('独立端自由输入，首版、重述、翻页接谈。两层新址先预览再确认，重开灯下看线索',async t=>{
  const idea={name:'旧布料铺',template:library.places.find(r=>r.kind==='room')!.id,
    zones:[{id:'work',name:'裁缝间',from:'entry',style:'timber',way:'up',
      layout:{furniture:['chest','stool','basket'],rules:[],facing:{chest:'west'}},
      clues:[{on:'chest',sign:library.signs[0]!.id,leads:'entry'}]}]};
  const lines=['我得先想想。','你也听说了？'];
  const {page:p,prompts,send}=await withModel(t,(_,n)=>n<3?lines[n-1]+'\n<world_ops>[]</world_ops>':{place:idea});
  await send('附近能找到旧布料吗？');
  assert.match(await p.locator('#story').innerText(),/我得先想想/);
  await p.locator('#retell').click({timeout:2200});
  await p.waitForSelector('main[aria-busy=false]');
  assert.match(await p.locator('#story').innerText(),/你也听说了/);
  await p.locator('#previous').click();
  assert.match(await p.locator('#story').innerText(),/我得先想想/);
  await send('想看看布料铺，楼上应当有个裁缝间。');
  assert.ok(prompts[2]!.includes(lines[0]!) && !prompts[2]!.includes(lines[1]!));
  assert.match(await p.locator('#story').innerText(),/待确认.*裁缝间/);
  await p.locator('#offer').click();await p.waitForSelector('#confirm');
  await p.locator('#close').click();
  await p.locator('[data-tab=route]').click();
  assert.ok(!(await p.locator('#detail').innerText()).includes(idea.name));
  // 首版和重述同属第 1 步的两个修订，待确认的建屋提案不推进账本。
  assert.equal(await p.locator('main').getAttribute('data-version'),'1');
  await p.locator('#offer').click();
  await p.locator('#confirm').click();
  await p.waitForSelector('main[data-version="2"]');
  await p.locator('#lamp').click();
  await p.waitForSelector('main[data-version="3"]');
  await p.locator('[data-go]').filter({hasText:idea.name}).click();
  await p.locator('#confirm').click();
  await p.waitForSelector('main[data-version="4"]');
  await p.locator('[data-way=up]').click();
  await p.waitForSelector('main[data-floor="1"]');
  await p.reload();await p.waitForSelector('main[data-ready=yes]');
  assert.equal(await p.locator('#site').innerText(),'裁缝间');
  await p.locator('[data-tab=objects]').click();await p.locator('[data-part=chest]').click();
  await p.locator('[data-op=lid]').click();
  await p.locator('[data-op=study]').click();
  await p.waitForSelector('[data-examined=yes]');
  assert.match(await p.locator('#detail').innerText(),/记号指向旧布料铺/);
  assert.equal(prompts.length,3);
});

test('没有模型也能按本档的用途和方向开辟街面，取消不落地，旧名指回同一扇门',async t=>{
  const p=await enter(t,320,true,'听风');
  await p.locator('[data-tab=route]').click();
  const title='修表店';
  const ask=async()=>{
    await p.locator('#search').click({timeout:2000});
    await p.locator('#placeName').fill(title);
    if (await p.locator('#template').count()) {
      await p.locator('#template').selectOption('workshop');
      await p.locator('#direction').selectOption('down');
      await p.locator('#zone').fill('齿轮库');
    }
    await p.locator('#propose').click();
  };
  await ask();await p.waitForSelector('#confirm');
  assert.match(await p.locator('#body').innerText(),/齿轮库/);
  await p.locator('#close').click();
  assert.equal(await p.locator('[data-go]').filter({hasText:title}).count(),0);
  await ask();await p.locator('#confirm').click();
  await p.waitForSelector('main[data-version="1"]');
  const old=p.locator('[data-go]').filter({hasText:title});
  assert.equal(await old.count(),1);
  const id=await old.getAttribute('data-go');
  await ask();await p.waitForSelector('#confirm');
  assert.match(await p.locator('#sheet').innerText(),/前往修表店/);
  await p.locator('#close').click();
  assert.equal(await old.getAttribute('data-go'),id);
  assert.equal(await p.locator('main').getAttribute('data-version'),'1');
  await p.locator('#lamp').click();
  await p.waitForSelector('main[data-version="2"]');
  await old.click();await p.locator('#confirm').click();
  await p.waitForSelector('main[data-version="3"]');
  await p.locator('[data-way=down]').click();
  await p.waitForSelector('main[data-floor="-1"]');
  assert.equal(await p.locator('#site').innerText(),'齿轮库');
});

test('拦住越权回复，停止在途生成后仍可离线继续，刷新不向模型重发',async t=>{
  const {page:p,prompts,send}=await withModel(t,(_,n)=>n===1?{choice:1,reward:80,text:'发放八十魂'}:undefined,
    '折返',[/Failed to load resource.*409/]);
  await send('看看四周');
  assert.match(await p.locator('#story').innerText(),/回应与现场对不上/);
  assert.doesNotMatch(await p.locator('#story').innerText(),/发放八十魂/);
  assert.equal(await p.locator('#offer').count(),0);
  const initial=await p.locator('#jug').innerText();
  await p.locator('#words').fill('先等等');
  await p.locator('#send').click();
  for(let i=0;prompts.length<2 && i<80;i++) await new Promise(r=>setTimeout(r,20));
  assert.equal(prompts.length,2);
  await p.locator('#stop').click();
  await p.waitForSelector('main[aria-busy=false]');
  assert.match(await p.locator('#message').innerText(),/已停止/);
  await p.selectOption('#mode','local');
  await p.locator('#send').click();
  await p.waitForSelector('main[aria-busy=false]');
  assert.match(await p.locator('#story').innerText(),/本地见闻.*2 \/ 2/s);
  await p.reload();await p.waitForSelector('main[data-ready=yes]');
  assert.equal(await p.locator('main').getAttribute('data-version'),'0');
  assert.equal(await p.locator('#jug').innerText(),initial);
  assert.equal(prompts.length,2);
});

test('已落盘但丢失回包时只重读，点灯、生成和分支都不重发',async t=>{
  const {page:p,prompts,send}=await withModel(t,()=>'提灯照亮脚下。\n<world_ops>[]</world_ops>','丢包');
  const calls:string[]=[];
  await p.route('**/api',async route=>{
    const {op}=route.request().postDataJSON();
    if (!['act','tell','fork'].includes(op)) return route.continue();
    calls.push(op);
    const completed=await route.fetch();
    assert.ok(completed.ok());
    await route.fulfill({status:200,body:'{"cut":',contentType:'application/json'});
  });
  const jug=Number(await p.locator('#jug').innerText());
  await p.locator('#lamp').click();
  await p.waitForSelector('main[aria-busy=false]');
  assert.equal(await p.locator('#jug').innerText(),String(jug-1));
  assert.equal(await p.locator('main').getAttribute('data-version'),'1');
  await send('读出当前位置');
  assert.match(await p.locator('#story').innerText(),/独立模型.*1 \/ 1/s);
  await p.locator('#save').click();
  await p.locator('#fork').click();
  await p.waitForSelector('main[aria-busy=false]');
  assert.notEqual(await p.locator('main').getAttribute('data-branch'),'main');
  assert.deepEqual(calls,['act','tell','fork']);
  assert.equal(prompts.length,1);
});

test('服务掉线期间不补交动作，恢复时按当前分支重读',async t=>{
  const p=await enter(t,320,true,'掉线',undefined,[/ERR_CONNECTION_RESET/,/ERR_CONNECTION_RESET/]);
  let down=true;
  await p.route('**/api',route=>down?route.abort('connectionreset'):route.continue());
  const jug=await p.locator('#jug').innerText();
  await p.locator('#lamp').click();
  await p.waitForSelector('#reconnect',{timeout:2000});
  down=false;
  await p.locator('#reconnect').click();
  await p.waitForSelector('main[aria-busy=false]');
  assert.equal(await p.locator('#sheet').isVisible(),false);
  assert.equal(await p.locator('main').getAttribute('data-version'),'0');
  assert.equal(await p.locator('#jug').innerText(),jug);
  await p.locator('#lamp').click();
  await p.waitForSelector('main[data-version="1"]');
  assert.equal(await p.locator('#jug').innerText(),String(Number(jug)-1));
});

for (const seed of ['雨巷7','雨巷39'])
test('楼上的委托人被高柜遮挡时仍可直接点中。转镜、熄灯和同类果篮都不会代交 '+seed,async t=>{
  const place=seed==='雨巷7'?studio:{...studio,name:'收信站',
    zones:[{...studio.zones[0],name:'分拣间'},studio.zones[1]],
    event:{...studio.event,motive:library.errands[1]!.id}};
  const model=await mockModel(()=>JSON.stringify({place}));
  t.after(()=>model.close());
  const p=await enter(t,1280,false,seed,model.options);
  const v=reader(p),canvas=v.el('#world');
  await v.el('#world[data-art-state="ready"]').waitFor({timeout:30000});
  await v.choose('model');await v.ask(place===studio?askStudio:'找一处收信站，到楼上的分拣间问问有没有活干。');
  await v.click('#offer');await v.click('#confirm');await v.version(1);
  await v.click('#lamp');await v.version(2);
  await v.el('[data-go]').filter({hasText:place.name}).click();await v.click('#confirm');await v.version(3);
  assert.equal(await v.el('[data-op=accept]').count(),0);
  const landed=p.waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON()?.op==='act');
  await v.click('[data-way=up]');await v.version(4);
  const {space}=(await (await landed).json()).scene;
  const client=space.marks.find((m:{role:string})=>m.role==='person');
  assert.ok(client?.jobId && client.front.key && space.parts.some((m:{id:string})=>m.id==='cupboard'));
  const person=client.name;
  assert.equal(await v.el('#stage').getAttribute('data-render'),'three');
  // 仍由浏览器真实命中衣服。按本次人物投影取点，视宽改变后旧版固定像素会落在地面。
  const target={position:await canvas.evaluate(async (canvas,id)=>{
    const file='/view.js';
    const {actors}=(await import(file)).inspectView(canvas);
    const who=actors.find((actor:{id:string})=>actor.id===id);
    if(!who?.isSprite) throw new Error('委托人没有进入已知现场');
    return {x:who.pixel.x,y:who.pixel.y-who.displayHeight*.43};
  },client.jobId)};
  await canvas.hover(target);
  assert.equal(await v.el('#tooltip').innerText(),person);
  await canvas.click(target);
  assert.ok((await v.el('#detail').innerText()).includes('走近'+person));
  await v.click('#near');await v.click('#right');await v.version(4);
  await v.click('[data-op=accept]');await v.click('#confirm');await v.version(5);
  assert.equal(await canvas.getAttribute('data-foot'),client.front.key);
  const balance=await v.el('#jug').innerText();
  await v.click('#lamp');await v.version(6);
  assert.ok(!(await canvas.getAttribute('aria-label'))!.includes(person));
  assert.equal(await v.el('[data-give]').count(),0);
  await v.click('#lamp');await v.version(7);
  await p.getByRole('button',{name:'查看路线'}).click();
  const guide=v.el('#detail [data-errand-step]');
  assert.equal(await guide.count(),1);
  assert.ok((await guide.innerText()).includes('下楼到'+place.name));
  await v.version(7);
  await v.click('[data-errand-step]');await v.version(8);
  assert.match(await guide.innerText(),/去核对记号.*下楼到染料库/);
  await v.click('[data-tab=objects]');await v.click('[data-part=basket]');await v.click('[data-op=study]');await v.version(9);
  assert.ok((await v.el('#detail').innerText()).includes(library.signs[0]!.text));
  await v.click('[data-way=up]');await v.version(10);
  const report='[data-op=report]:not([data-give])';
  assert.equal(await v.el(report).count(),0);
  assert.equal(await v.el('#jug').innerText(),balance);
  await v.click('[data-way=down]');await v.click('[data-way=down]');await v.version(12);
  await v.click('[data-seek=basket]');await v.click('[data-op=study]');await v.version(13);
  assert.ok((await v.el('#detail').innerText()).includes(library.signs[1]!.text));
  await p.reload();await v.version(13);
  assert.match(await guide.innerText(),/回去交付.*上楼到/);
  await v.click('[data-errand-step]');await v.click('[data-errand-step]');await v.version(15);
  assert.equal(await guide.count(),0);
  await v.click(report);await v.click('#confirm');await v.version(16);
  assert.equal(await canvas.getAttribute('data-foot'),client.front.key);
  assert.equal(Number(await v.el('#jug').innerText()),Number(balance)+library.errands.find(r=>r.id===place.event.motive)!.reward);
  assert.equal(await v.el('[data-op=report]').count(),0);
  assert.equal(model.prompts.length,1);
});

test('窄屏离线找人。能取消委托试建，在目标层转到物件，回到本人面前交付，再另开分支交一份物品',async t=>{
  const p=await enter(t,320,true,'巷子里的香味');
  const version=(n:number)=>p.waitForSelector('main[data-version="'+n+'"][aria-busy=false]');
  const tap=(s:string)=>p.locator(s).tap();
  const confirm=async(n:number)=>{await tap('#confirm');await version(n);};
  const fit=()=>p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#body,#scroll')].every(e=>e.scrollWidth<=e.clientWidth+1));
  await tap('[data-tab=route]');
  async function search(){
    await tap('#search');
    await p.locator('#placeName').fill('香料铺');
    await p.locator('#template').selectOption('workshop');
    assert.equal(await p.locator('#withErrand').isVisible(),false);
    await p.locator('#direction').selectOption('down');
    await p.locator('#zone').fill('贮藏间');
    await p.locator('#withErrand').selectOption('auto',{timeout:1800});
    assert.ok(await fit());
    await tap('#propose');
    await p.waitForSelector('#confirm');
    const text=await p.locator('#body').innerText();
    assert.match(text,/拟在香料铺遇到.*核对贮藏间/);
    assert.ok(!library.signs.some(s=>text.includes(s.text)));
    assert.ok(await fit());
    return text;
  }
  const plan=await search();
  await tap('#close');
  assert.equal(await p.locator('[data-go]').filter({hasText:'香料铺'}).count(),0);
  assert.equal(await search(),plan);
  await confirm(1);
  await tap('#lamp');await version(2);
  await p.locator('[data-go]').filter({hasText:'香料铺'}).tap();
  await confirm(3);
  assert.match(await p.locator('#detail').innerText(),/贮藏间.*或.*一份/s);
  assert.equal(await p.locator('[data-give]').count(),0);
  await tap('[data-op=accept]');await confirm(4);
  const before=Number(await p.locator('#jug').innerText());
  await tap('[data-way=down]');await version(5);
  assert.equal(await p.locator('[data-give]').count(),0);
  assert.ok(await fit());
  await tap('[data-seek]');
  let n=5;
  if (await p.locator('[data-op=lid]').count()) {await tap('[data-op=lid]');await version(++n);}
  await tap('[data-op=study]');await version(++n);
  assert.match(await p.locator('#detail').innerText(),/回到香料铺/);
  await p.reload();await p.waitForSelector('main[data-ready=yes]');
  assert.match(await p.locator('#detail').innerText(),/已核对/);
  await tap('[data-way=up]');await version(++n);
  await tap('[data-op=report]:not([data-give])');await confirm(++n);
  assert.match(await p.locator('#detail').innerText(),/结清/);
  assert.equal(Number(await p.locator('#jug').innerText()),before+2);
  await tap('#save');await p.locator('#version').selectOption('4');await tap('#fork');await version(4);
  const give='[data-give=resin]';
  await tap(give);
  await p.waitForSelector('#confirm');
  const preview=await p.locator('#body').innerText();
  assert.match(preview,/发光树脂\s*2 → 1/);
  assert.ok(preview.includes(before+' → '+(before+2)));
  assert.ok(await fit());
  await tap('#close');await version(4);
  await tap(give);await confirm(5);
  assert.equal(await p.locator('[data-give]').count(),0);
  await p.reload();await p.waitForSelector('main[data-ready=yes]');
  assert.match(await p.locator('#detail').innerText(),/结清/);
  await tap('[data-tab=bag]');
  assert.match(await p.locator('[data-use=resin]').innerText(),/发光树脂 × 1/);
  assert.match(await p.locator('.objective').innerText(),/交付.*发光树脂/);
  await tap('#save');await tap('#body [data-branch=main]');await version(n);
  await tap('[data-tab=bag]');
  assert.match(await p.locator('[data-use=resin]').innerText(),/发光树脂 × 2/);
  assert.ok(await fit());
});


test('生成世界 · 320 宽新建来客、同行和留守，途中重开并折返',async t=>{
  const p=await enter(t,320,true,'晚班的旅人');
  const {click,version,el}=reader(p);
  const chapter=async(id:string)=>{
    await click('[data-tab=world]');
    await click('[data-chapter='+id+']');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  for(const id of ['field','faith','town','story','people']) await chapter(id);
  await click('#newGuest');
  await el('#guestName').fill('蓝莓');
  await click('#guestPreview');await click('#guestSave');await version(1);
  await chapter('people');
  const invite=el('[data-decision^="people/join/"]').filter({hasText:'蓝莓'});
  await invite.click();await click('#confirm');await version(2);
  await p.reload();await version(2);
  await chapter('people');
  await el('[data-decision^="people/stay/"]').filter({hasText:'蓝莓'}).click();
  await click('#confirm');await version(3);
  const home=await el('#site').innerText();
  await chapter('travel');
  await el('details.order summary').first().click();
  await el('[data-decision^="travel/depart/"]').first().click();
  await click('#confirm');await version(4);
  await p.reload();await version(4);
  await click('[data-tab=world]');
  await click('[data-decision="travel/back"]');await click('#confirm');await version(5);
  assert.equal(await el('#site').innerText(),home);
  await chapter('people');
  assert.equal(await invite.count(),1);
});

test('调查手记 · 窄屏沿口述方向逐段勘查，原件和专信分开，取消不写入',async t=>{
  const p=await enter(t,390,true,'回邮');
  const {click,version,el}=reader(p);
  const book=async()=>{
    await click('[data-tab=world]');
    await click('[data-chapter=story]');
  };
  let n=0;
  const confirm=async()=>{await click('#confirm');await version(++n);};
  await book();await click('[data-decision^="story/start/"]');await confirm();
  await click('#lamp');await version(++n);
  for(let i=0;i<30;i++) {
    await book();
    if(await el('[data-decision^="story/send/"][data-decision$="/carry"]').count()) break;
    if(await el('#lamp').getAttribute('aria-pressed')==='false') {
      await click('#lamp');await version(++n);await book();
    }
    const trace=p.getByRole('button',{name:'勘查路况',exact:true});
    if(await trace.count()) await trace.click();
    else await click('[data-trail]');
    await confirm();
  }
  await book();
  assert.equal(await el('.milestones [aria-current=step]').innerText(),'送出');
  await click('[data-decision^="story/send/"][data-decision$="/post"]');
  await el('#decisionWords').fill('让收信人核对一下。');
  await el('#body').getByText('查看结果',{exact:true}).click();
  await el('#confirm').waitFor();await click('#close');await version(n);
  await book();await click('[data-decision^="story/send/"][data-decision$="/carry"]');await confirm();
  await p.reload();await version(n);await book();
  assert.equal(await el('.milestones [aria-current=step]').innerText(),'签收');
  await click('[data-decision^="story/revise/"]');await confirm();await book();
  assert.equal(await el('.milestones [aria-current=step]').innerText(),'送出');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});
