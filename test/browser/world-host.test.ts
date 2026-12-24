import { filmPage } from '../fixtures/world-film.ts';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { chromium } from 'playwright-core';
import { openTavern } from '../fixtures/bridge.ts';
import { startWorld } from '../fixtures/generated.ts';
import { reader, firstLine, answers, reply, requestPlace, proposeOnFork, twoAtOnePoint, stepOutside } from '../fixtures/world-talk.ts';
import { prose } from '../fixtures/world-journey.ts';

// 成卡的桥接脚本挂在模拟的酒馆页面里。只代替酒馆函数和模型，握手、消息通道、地图页和账本都实际运行。
async function open(t:TestContext,seed='访客') {
  const game=await startWorld({file:':memory:',seed,port:0,model:{url:'http://127.0.0.1:1/',model:'disabled'}});
  t.after(()=>game.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  if(/插灯|停止、错误|撤去当前/.test(t.name)) await filmPage(page,t,[3,7,8],'host','mock',seed);
  page.setDefaultTimeout(7000);
  const errors:string[]=[],calls:any[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url()===game.url+'/api') calls.push(r.postDataJSON());});
  t.after(()=>assert.deepEqual(errors,[]));
  await openTavern(page,game.url);
  await page.waitForFunction(()=>!!(window as any).fixture.scope.stat_data);
  await page.evaluate(said=>{
    const {host}=window as any;
    host.reply=(_prompt:unknown,n:number)=>said[n-1]??'她放下杯子，等你说下去。\n<world_ops>[]</world_ops>';
  },[prose(answers[0]!),prose(answers[1]!),JSON.stringify(reply(3))]);
  const toggle=()=>page.locator('#soul-world-open').click();
  const view=reader(page.frameLocator('#soul-world'));
  const enter=async()=>{await toggle();await view.el('main[data-ready=yes]').waitFor();};
  const leave=async()=>{await toggle();await page.locator('#soul-world').waitFor({state:'detached'});};
  const rows=()=>page.evaluate(()=>structuredClone((window as any).fixture.rows) as any[]);
  const prompts=()=>page.evaluate(()=>structuredClone((window as any).host.prompts) as {note:string;words?:string}[]);
  const host=(set:Record<string,unknown>)=>page.evaluate(set=>{Object.assign((window as any).host,set);},set);
  return {page,game,view,calls,enter,leave,rows,prompts,host};
}

test('酒馆同一段钟另开分支，原页可读，旧的确认失效，重新插灯只写入新分支',async t=>{
  const {page,view,calls,enter,rows}=await open(t,'灯桩与岔路');
  await page.evaluate(()=>{
    (window as any).host.reply=({note}:{note:string})=>
      JSON.stringify({choice:Number(note.match(/^act\.(\d+) 在此插灯 ·/m)?.[1])});
  });
  await enter();
  const pageId=await proposeOnFork(view,'tavern');
  const commits=calls.filter(r=>r.op==='act' && r.action.type==='plant');
  assert.equal(commits.length,1);
  assert.equal(commits[0].pageId,pageId);
  assert.notEqual(commits[0].branchId,'main');
  assert.ok(commits[0].confirmation && commits[0].action.at.layout);
  const tail=(await rows()).slice(-2);
  assert.equal(tail[0].swipes_data[0].soulWorld.pageId,pageId);
  assert.equal(tail[1].swipes_data[0].soulWorld.source,'map');
  // 插灯写在新分支的第 3 步，随后翻回主支，聊天跟着回到第 2 步。
  assert.match(tail[1].swipes[0],/^〔地图〕.*插.*灯.*；旅程改从第 2 步接续/s);
  assert.equal(tail[1].swipes_data[0].stat_data._rev,2);
});

test('宿主翻回另一版时撤去当前插灯确认，原回复迟到不能继续写入或执行',async t=>{
  const {page,view:v,calls,enter,rows,host}=await open(t,'灯桩与岔路');
  await page.evaluate(()=>{
    // 第一次的选项不存在，不会产生可执行的提案。
    (window as any).host.reply=({note}:{note:string},n:number)=>n===1?'{"choice":0}':
      JSON.stringify({choice:Number(note.match(/^act\.(\d+) 在此插灯 ·/m)?.[1])});
  });
  await enter();await stepOutside(v);await v.choose('tavern');
  await v.ask('请在这儿插灯');await v.click('#retell');await v.click('#offer');
  const flip=(n:number)=>page.evaluate(n=>{
    const {rows,swipe}=(window as any).fixture;swipe(rows.length-1,n);
  },n);
  await flip(0);await v.el('#sheet').waitFor({state:'hidden'});
  assert.equal(await v.el('#offer').count(),0);
  await host({hold:true});
  await v.press('#retell');await page.waitForFunction(()=>!!(window as any).host.release);
  await flip(1);await page.evaluate(()=>(window as any).host.release());
  await v.el('main[aria-busy=false]').waitFor();
  assert.equal(calls.filter(c=>c.op==='finish').length,2);
  assert.equal(calls.filter(c=>c.op==='act' && c.action.type==='plant').length,0);
  assert.equal((await rows()).at(-1).swipes.length,2);
  await v.version(2);
});

test('模拟宿主简图同点两份残魂，取消迟到预览，先取第二份再按新现场拾取',async t=>{
  const {page,view,enter}=await open(t,'同一个脚印');
  await twoAtOnePoint(page,view,enter);
});
test('只在本卡关联书为空时提示刷新。旧读数和其他书不改提示，玩家草稿与自编书保留',async t=>{
  const {page,calls}=await open(t);
  const name='街景'; // openTavern 里本卡关联的世界书
  const message=page.getByRole('status').filter({hasText:/世界书暂时为空.*保留草稿.*刷新酒馆/});
  await page.evaluate(name=>{
    const w=window as any,{getContext}=w.SillyTavern;
    const draft=document.createElement('textarea');draft.value='我还没写完';document.body.append(draft);
    w.checks=[];w.custom={entries:{17:{content:'自己写的条目'}}};
    w.SillyTavern.getContext=()=>({...getContext(),getWorldInfoNames:()=>[name,'另一本'],
      loadWorldInfo:async(n:string)=>{
        w.checks.push(n);
        if (w.hold) return new Promise(resolve=>w.release=resolve);
        return w.readOwn?w.custom:{entries:{}};
      }});
    w.fixture.fire('WORLDINFO_UPDATED',name);
  },name);
  await message.waitFor();
  await page.evaluate(()=>(window as any).fixture.fire('WORLDINFO_UPDATED','另一本'));
  assert.ok(await message.isVisible(),'更新别的书时本卡的空书提示消失');
  await page.evaluate(name=>{
    const w=window as any;
    w.hold=true;
    w.fixture.fire('WORLDINFO_UPDATED',name);
  },name);
  await page.waitForFunction(()=>!!(window as any).release);
  await page.evaluate(()=>{
    const w=window as any;
    w.hold=false;w.readOwn=true;w.host.chat='新的聊天';w.fixture.fire('CHAT_CHANGED');
  });
  await page.waitForFunction(()=>(window as any).checks.length===3);
  await message.waitFor({state:'hidden'});
  await page.evaluate(()=>{const w=window as any;w.release({entries:{}});w.fixture.fire('WORLDINFO_UPDATED','另一本');});
  await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>done())));
  assert.equal(await message.count(),0);
  assert.equal(await page.locator('textarea').inputValue(),'我还没写完');
  assert.deepEqual(await page.evaluate(()=>(window as any).custom),{entries:{17:{content:'自己写的条目'}}});
  assert.deepEqual(await page.evaluate(()=>(window as any).checks),[name,name,name]);
  assert.ok(calls.length>=2 && calls.every(c=>c.op==='link.stat'));
});

test('宿主翻页只接选中的上文。先确认新路，再重开、看线索，改动旧页可从一致处另开，删楼直接退回上一处记录',async t=>{
  const {page,view:v,calls,enter,leave,rows,prompts}=await open(t);
  assert.ok(calls.every(c=>c.op==='link.stat'));
  await enter();await v.version(0);
  const saveId=calls.find(c=>c.op==='open').saveId;
  assert.match(saveId,/^st_[\da-f]{64}$/);
  assert.ok(await v.el('#mode option[value=model]').isDisabled());
  await v.choose('local');await v.click('#send');
  assert.equal((await rows()).length,1);
  await v.choose('tavern');
  await v.ask(firstLine);
  assert.ok((await v.story()).includes(answers[0]!));
  await v.click('#retell');
  assert.ok((await v.story()).includes(answers[1]!));
  assert.deepEqual((await rows()).map(r=>[r.role,r.swipes.length]),[['assistant',1],['user',1],['assistant',2]]);
  await leave();
  await page.evaluate(()=>(window as any).fixture.swipe(2,0));
  await page.waitForFunction(()=>(window as any).fixture.scope.stat_data?._rev===1);
  await enter();assert.ok((await v.story()).includes(answers[0]!));
  await v.choose('tavern');await v.proposal(1);
  const asked=await prompts();
  assert.equal(asked.length,3);
  const {note:selected,words}=asked[2]!;
  assert.equal(words,requestPlace);
  assert.ok(selected.includes(answers[0]!) && !selected.includes(answers[1]!));
  await leave();await enter();await v.study(1);
  await v.choose('tavern');await v.ask('翻翻见闻');
  await leave();
  await page.evaluate(()=>{(window as any).fixture.rows.at(-1).swipes[0]='另写的叙述';});
  await enter();await v.el('#recover').waitFor();
  assert.match(await v.el('#body').innerText(),/第 1 步.*第 8 步/);
  await page.keyboard.press('Escape');assert.ok(await v.el('#recover').isVisible());
  await v.click('#recover');await v.version(1);
  await v.click('#save');await v.click('[data-branch=main]');await v.version(8);
  assert.equal(await v.el('#site').innerText(),'修表间');
  await leave();await enter();await v.version(8);
  assert.equal(await v.el('#sheet').isVisible(),false);
  // 旅人在酒馆里说的话，和从末尾删掉的楼，由酒馆按修订退回。重开地图直接接上，不再追问。
  await page.evaluate(()=>(window as any).fixture.user('随口一句'));
  await leave();await enter();await leave();
  await page.evaluate(()=>{const {remove}=(window as any).fixture;for(let i=0;i<3;i++) remove();});
  await enter();await v.version(7);
  assert.equal(await v.el('#sheet').isVisible(),false);
  assert.ok(calls.every(call=>(call.saveId??call.chatKey)===saveId));
});

for (const [i,seed] of ['西风过谷','木器街'].entries()) {
  test(seed+' · 在手记里回到另一版重新追问，重开能继续，引用的旧页被改动时才提示恢复',async t=>{
    const {page,view:v,enter,leave,rows:history,prompts:asked}=await open(t,seed);
    await enter();await v.choose('tavern');
    await v.ask(firstLine);await v.click('#retell');
    await v.ask('刚才说的东西放在哪？');
    const before=await history();
    assert.deepEqual(before.map((r:any)=>r.role),['assistant','user','assistant','user','assistant']);
    await v.click('#previous');await v.click('#previous');
    assert.ok((await v.story()).includes(answers[0]!));
    const line=['是从哪里开始数的？','还听见了谁的脚步？'][i]!;
    await v.ask(line);
    const [prompts,rows]=[await asked(),await history()];
    assert.equal(prompts.length,4);
    const {note:selected,words}=prompts[3]!;
    assert.equal(words,line);
    assert.ok(selected.includes(answers[0]!) && !selected.includes(answers[1]!));
    assert.ok(!selected.includes('刚才说的东西放在哪'));
    assert.deepEqual(rows.slice(0,5),before);
    assert.equal(rows[6].swipes_data[0].soulWorld.replyTo,rows[2].swipes_data[0].soulWorld.pageId);
    assert.equal(await v.el('#sheet').isVisible(),false,seed+' 刚接话即报聊天冲突');
    await leave();await enter();await v.version(2);
    assert.equal(await v.el('#sheet').isVisible(),false,seed+' 重开时报聊天冲突');
    assert.ok((await v.story()).includes(line));
    await v.choose('tavern');await v.click('#retell');
    assert.equal(await v.el('#sheet').isVisible(),false);
    assert.equal((await history())[6].swipes.length,2);
    await v.ask('我想接着听。');
    const prompt=(await asked()).at(-1)!.note;
    assert.ok(prompt.includes(line) && prompt.includes(answers[0]!) && !prompt.includes(answers[1]!));
    assert.ok(!prompt.includes('刚才说的东西放在哪'));
    await leave();
    await page.evaluate(i=>{
      const row=(window as any).fixture.rows[2];
      if (i===0) row.swipes[0]='我改了第一页的正文。';
      else {
        row.swipes.shift();row.swipes_data.shift();row.swipes_info.shift();row.swipe_id=0;
      }
    },i);
    await enter();await v.el('#recover').waitFor();
    await v.click('#keep');await v.version(3);
    await leave();await enter();
    assert.equal(await v.el('#sheet').isVisible(),false);
  });
}

test('宿主停止、错误、写回失败、改楼和换聊天。旧回应不能跑进新档，离线操作仍可用',async t=>{
  const {page,view:v,calls,enter,leave,rows,host}=await open(t);
  await enter();await v.choose('tavern');
  await host({hold:true});
  await v.el('#words').fill('记录这盏灯');await v.press('#send');
  await page.waitForFunction(()=>(window as any).host.prompts.length===1);
  await v.click('#stop');
  assert.equal(await v.el('#story [data-page]').count(),0);
  await page.waitForFunction(()=>(window as any).host.stops.length===1);
  await host({hold:false,fail:true});
  await v.ask('离线试试');
  assert.match(await v.el('#message').innerText(),/模型暂时没有回应/);
  await v.click('#lamp');await v.version(1);
  await host({fail:false,failWrite:true});
  await v.ask('保留本地');assert.match(await v.el('#message').innerText(),/已.*保存在本地/);
  assert.ok(await v.el('#story [data-page]').isVisible());
  await host({failWrite:false});
  await v.ask('再看看');
  await leave();
  await page.evaluate(()=>{(window as any).fixture.rows.at(-1).swipes[0]='另写的叙述';});
  // 第三次回应是只读的空间提案，失败后不扣款。下一页是正式的正文修订。
  await enter();await v.click('#keep');await v.version(2);
  await v.choose('tavern');
  await host({hold:true});
  await v.el('#words').fill('问到一半');await v.press('#send');
  await page.waitForFunction(()=>(window as any).host.prompts.length===5);
  await page.evaluate(()=>{
    const {fixture,host}=window as any;
    host.chat='另一份聊天';fixture.rows.splice(1);fixture.fire('CHAT_CHANGED');
  });
  await enter();await v.version(0);
  assert.equal(await v.el('#words').inputValue(),'');
  assert.equal(await v.el('#mode').inputValue(),'tavern');
  assert.equal(await v.el('#story [data-page]').count(),0);
  assert.equal((await rows()).length,1);
  assert.equal(new Set(calls.map(m=>m.saveId??m.chatKey)).size,2);
  assert.ok(calls.every(m=>/^st_[a-f0-9]{64}$/.test(m.saveId??m.chatKey) && m.mode!=='model'));
  assert.equal(calls.filter(m=>m.op==='finish').length,2);
});

test('缺少酒馆握手时不创建独立存档，嵌在普通外框里一直等待',async t=>{
  const {page,game,calls}=await open(t);
  await page.evaluate(url=>new Promise<void>(resolve=>{
    const f=document.createElement('iframe');f.id='other';f.onload=()=>resolve();
    f.src=url;document.body.append(f);
  }),game.url);
  const view=page.frameLocator('#other');
  assert.equal(await view.locator('main').getAttribute('inert'),'');
  assert.ok(calls.every(m=>m.op==='link.stat'&&/^st_[a-f0-9]{64}$/.test(m.chatKey)));
});
