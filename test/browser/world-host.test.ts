import { filmPage } from '../fixtures/world-film.ts';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test, type TestContext } from 'node:test';
import { chromium } from 'playwright-core';
import { card } from '../../src/world/card.ts';
import { startWorld } from '../fixtures/generated.ts';
import { reader, firstLine, answers, reply, requestPlace, proposeOnFork, twoAtOnePoint, stepOutside } from '../fixtures/world-talk.ts';
import { prose } from '../fixtures/world-journey.ts';

// 在另一个本机端口加载实物卡内脚本。这里仅模拟酒馆提供的函数，握手、消息通道、宿主页和数据库都实际运行。
async function open(t:TestContext,seed='访客') {
  const game=await startWorld({file:':memory:',seed,port:0,model:{url:'http://127.0.0.1:1/',model:'disabled'}});
  t.after(()=>game.close());
  const shell=createServer((_req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end('<!doctype html><title>模拟宿主</title><body></body>');});
  shell.listen(0,'127.0.0.1');await once(shell,'listening');
  t.after(()=>{shell.closeAllConnections();shell.close();});
  const address=shell.address();assert.ok(address&&typeof address==='object');
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  if(/插灯|停止、错误|撤去当前/.test(t.name)) await filmPage(page,t,[3,7,8],'host','mock',seed);
  page.setDefaultTimeout(7000);
  const errors:string[]=[],calls:any[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url()===game.url+'/api') calls.push(r.postDataJSON());});
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto('http://127.0.0.1:'+address.port);
  await page.evaluate(data=>{
    const w=window as any;
    const first={message_id:0,role:'assistant',swipe_id:0,swipes:['开场'],swipes_data:[{}],swipes_info:[{}]};
    const events:Record<string,(id?:number)=>void>={};
    w.rows=[first];w.prompts=[];w.stops=[];w.chat='临时聊天';
    w.SillyTavern={getContext:()=>({characters:[{avatar:'fixture'}],characterId:0,getCurrentChatId:()=>w.chat})};
    w.tavern_events=new Proxy({},{get:(_o,k)=>k});
    w.eventOn=(id:string,f:()=>void)=>events[id]=f;
    w.getChatMessages=(id:unknown)=>structuredClone(typeof id==='number'?w.rows.slice(id,id+1):w.rows);
    w.vars={};w.getVariables=()=>structuredClone(w.vars);
    w.insertOrAssignVariables=(x:any)=>Object.assign(w.vars,x);
    w.replaceVariables=(x:any)=>{w.vars=structuredClone(x);};
    w.createChatMessages=([m]:any[])=>{
      if(w.failWrite) throw Error('not saved');
      w.rows.push({message_id:w.rows.length,role:m.role,swipe_id:0,swipes:[m.message],swipes_data:[m.data??{}],swipes_info:[{}]});
      events[m.role==='user'?'MESSAGE_SENT':'MESSAGE_RECEIVED']!(w.rows.length-1);
    };
    w.setChatMessages=([m]:any[],opts:any)=>{
      const row=w.rows[m.message_id],old=row.swipe_id;
      Object.assign(row,m);
      if(opts?.refresh!=='none'&&old!==row.swipe_id) events.MESSAGE_SWIPED!(m.message_id);
    };
    w.generate=(job:any)=>{
      w.prompts.push(job);
      if (w.hold) return new Promise(resolve=>w.finish=resolve);
      if (w.fail) throw Error('unavailable');
      return data[w.prompts.length-1]??'她放下杯子，等你说下去。\n<world_ops>[]</world_ops>';
    };
    w.stopGenerationById=(requestId:string)=>{w.stops.push(requestId);w.finish?.('{"beats":[2]}');};
    w.events=events;
  },[prose(answers[0]!),prose(answers[1]!),JSON.stringify(reply(3))]);
  await page.addScriptTag({content:card.data.extensions.tavern_helper.scripts[0]!.content.replace('http://127.0.0.1:47835',game.url)});
  const toggle=()=>page.locator('#soul-paradise-world button').click();
  const view=reader(page.frameLocator('#soul-world'));
  const enter=async()=>{await toggle();await view.el('main[data-ready=yes]').waitFor();};
  const leave=async()=>{await toggle();await page.locator('#soul-world').waitFor({state:'detached'});};
  return {page,game,view,calls,enter,leave};
}

test('酒馆同一段钟另开分支，原页可读，旧的确认失效，重新插灯只写入新分支',async t=>{
  const {page,view,calls,enter}=await open(t,'灯桩与岔路');
  await page.evaluate(()=>{
    (window as any).generate=({injects}:any)=>{
      const n=injects[0].content.match(/^act\.(\d+) 在此插灯 ·/m)?.[1];
      return JSON.stringify({choice:Number(n)});
    };
  });
  await enter();
  const pageId=await proposeOnFork(view,'tavern');
  const commits=calls.filter(r=>r.op==='act' && r.action.type==='plant');
  assert.equal(commits.length,1);
  assert.equal(commits[0].pageId,pageId);
  assert.notEqual(commits[0].branchId,'main');
  assert.ok(commits[0].confirmation && commits[0].action.at.layout);
  const tail=await page.evaluate(()=>(window as any).rows.slice(-2));
  assert.equal(tail[0].swipes_data[0].soulWorld.pageId,pageId);
  assert.equal(tail[1].swipes_data[0].soulWorld.source,'map');
  assert.equal(tail[1].swipes_data[0].stat_data._rev,3);
});

test('宿主翻回另一版时撤去当前插灯确认，原回复迟到不能继续写入或执行',async t=>{
  const {page,view:v,calls,enter}=await open(t,'灯桩与岔路');
  await page.evaluate(()=>{
    const w=window as any;
    w.generate=(job:any)=>{
      w.prompts.push(job);
      if(w.prompts.length===1) return '{"choice":0}'; // 无此选项，不会产生可执行的提案
      const choice=Number(job.injects[0].content.match(/^act\.(\d+) 在此插灯 ·/m)?.[1]);
      const answer=JSON.stringify({choice});
      if(w.hold) return new Promise(resolve=>w.release=()=>resolve(answer));
      return answer;
    };
  });
  await enter();await stepOutside(v);await v.choose('tavern');
  await v.ask('请在这儿插灯');await v.click('#retell');await v.click('#offer');
  const flip=(n:number)=>page.evaluate(n=>{
    const w=window as any;w.rows.at(-1).swipe_id=n;w.events.MESSAGE_SWIPED(w.rows.length-1);
  },n);
  await flip(0);await v.el('#sheet').waitFor({state:'hidden'});
  assert.equal(await v.el('#offer').count(),0);
  await page.evaluate(()=>(window as any).hold=true);
  await v.el('#retell').click();await page.waitForFunction(()=>!!(window as any).release);
  await flip(1);await page.evaluate(()=>(window as any).release());
  await v.el('main[aria-busy=false]').waitFor();
  assert.equal(calls.filter(c=>c.op==='finish').length,2);
  assert.equal(calls.filter(c=>c.op==='act' && c.action.type==='plant').length,0);
  assert.equal(await page.evaluate(()=>(window as any).rows.at(-1).swipes.length),2);
  await v.version(2);
});

test('模拟宿主简图同点两份残魂，取消迟到预览，先取第二份再按新现场拾取',async t=>{
  const {page,view,enter}=await open(t,'同一个脚印');
  await twoAtOnePoint(page,view,enter);
});
test('只在本卡关联书为空时提示刷新。旧读数和其他书不改提示，玩家草稿与自编书保留',async t=>{
  const {page,calls}=await open(t);
  const name=card.data.character_book.name;
  const message=page.getByRole('status').filter({hasText:/世界书暂时为空.*保留草稿.*刷新酒馆/});
  await page.evaluate(name=>{
    const w=window as any;
    const draft=document.createElement('textarea');draft.value='我还没写完';document.body.append(draft);
    w.checks=[];w.custom={entries:{17:{content:'自己写的条目'}}};
    const current=w.SillyTavern.getContext();
    current.characters[0].data={character_book:{name},extensions:{world:name}};
    current.getWorldInfoNames=()=>[name,'另一本'];
    current.loadWorldInfo=async (n:string)=>{
      w.checks.push(n);
      if (w.hold) return new Promise(resolve=>w.release=resolve);
      return w.readOwn?w.custom:{entries:{}};
    };
    w.SillyTavern.getContext=()=>current;
    w.events.WORLDINFO_UPDATED(name);
  },name);
  await message.waitFor();
  await page.evaluate(()=>(window as any).events.WORLDINFO_UPDATED('另一本'));
  assert.ok(await message.isVisible(),'更新别的书时本卡的空书提示消失');
  await page.evaluate(name=>{
    const w=window as any;
    w.hold=true;
    w.events.WORLDINFO_UPDATED(name);
  },name);
  await page.waitForFunction(()=>!!(window as any).release);
  await page.evaluate(()=>{
    const w=window as any;
    w.hold=false;w.readOwn=true;w.chat='新的聊天';w.events.CHAT_CHANGED();
  });
  await page.waitForFunction(()=>(window as any).checks.length===3);
  await message.waitFor({state:'hidden'});
  await page.evaluate(()=>{const w=window as any;w.release({entries:{}});w.events.WORLDINFO_UPDATED('另一本');});
  await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>done())));
  assert.equal(await message.count(),0);
  assert.equal(await page.inputValue('textarea'),'我还没写完');
  assert.deepEqual(await page.evaluate(()=>(window as any).custom),{entries:{17:{content:'自己写的条目'}}});
  assert.deepEqual(await page.evaluate(()=>(window as any).checks),[name,name,name]);
  assert.ok(calls.length>=2 && calls.every(c=>c.op==='link.stat'&&c.create===true));
});

test('宿主翻页只接选中的上文。先确认新路，再重开、看线索、删楼回到最后一致的分支',async t=>{
  const {page,view:v,calls,enter,leave}=await open(t);
  assert.ok(calls.every(c=>c.op==='link.stat'));
  await enter();await v.version(0);
  const saveId=calls.find(c=>c.op==='open').saveId;
  assert.match(saveId,/^st_[\da-f]{64}$/);
  assert.ok(await v.el('#mode option[value=model]').isDisabled());
  await v.choose('local');await v.click('#send');
  assert.equal(await page.evaluate(()=>(window as any).rows.length),1);
  await v.choose('tavern');
  await v.ask(firstLine);
  assert.ok((await v.story()).includes(answers[0]!));
  await v.click('#retell');
  assert.ok((await v.story()).includes(answers[1]!));
  assert.deepEqual(await page.evaluate(()=>(window as any).rows.map((r:any)=>[r.role,r.swipes.length])),[['assistant',1],['user',1],['assistant',2]]);
  await leave();
  await page.evaluate(()=>{const w=window as any;w.rows[2].swipe_id=0;w.events.MESSAGE_SWIPED(2);});
  await page.waitForFunction(()=>(window as any).vars.stat_data?._rev===1);
  await enter();assert.ok((await v.story()).includes(answers[0]!));
  await v.choose('tavern');await v.proposal(1);
  const prompts=await page.evaluate(()=>(window as any).prompts);
  assert.equal(prompts.length,3);
  const selected=prompts[2].injects[0].content;
  assert.equal(prompts[2].user_input,requestPlace);
  assert.ok(selected.includes(answers[0]!) && !selected.includes(answers[1]!));
  assert.ok(prompts.every((p:any)=>p.overrides?.chat_history===undefined));
  await leave();await enter();await v.study(1);
  await v.choose('tavern');await v.ask('翻翻见闻');
  await leave();
  await page.evaluate(()=>(window as any).rows.pop());
  await enter();await v.el('#recover').waitFor();
  assert.match(await v.el('#body').innerText(),/第 1 步.*第 8 步/);
  await page.keyboard.press('Escape');assert.ok(await v.el('#recover').isVisible());
  await v.click('#recover');await v.version(1);
  await v.click('#save');await v.click('[data-branch=main]');await v.version(8);
  assert.equal(await v.el('#site').innerText(),'修表间');
  await leave();await enter();await v.version(8);
  assert.equal(await v.el('#sheet').isVisible(),false);
  assert.ok(calls.every(call=>(call.saveId??call.chatKey)===saveId));
});

for (const [i,seed] of ['西风过谷','木器街'].entries()) {
  test(seed+' · 在手记里回到另一版重新追问，重开能继续，引用的旧页被改动时才提示恢复',async t=>{
    const {page,view:v,enter,leave}=await open(t,seed);
    await enter();await v.choose('tavern');
    await v.ask(firstLine);await v.click('#retell');
    await v.ask('刚才说的东西放在哪？');
    const before=await page.evaluate(()=>(window as any).rows);
    assert.deepEqual(before.map((r:any)=>r.role),['assistant','user','assistant','user','assistant']);
    await v.click('#previous');await v.click('#previous');
    assert.ok((await v.story()).includes(answers[0]!));
    const line=['是从哪里开始数的？','还听见了谁的脚步？'][i]!;
    await v.ask(line);
    const {prompts,rows}=await page.evaluate(()=>({prompts:(window as any).prompts,rows:(window as any).rows}));
    assert.equal(prompts.length,4);
    const selected=prompts[3].injects[0].content;
    assert.equal(prompts[3].user_input,line);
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
    assert.equal(await page.evaluate(()=>(window as any).rows[6].swipes.length),2);
    await v.ask('我想接着听。');
    const prompt=await page.evaluate(()=>(window as any).prompts.at(-1).injects[0].content);
    assert.ok(prompt.includes(line) && prompt.includes(answers[0]!) && !prompt.includes(answers[1]!));
    assert.ok(!prompt.includes('刚才说的东西放在哪'));
    await leave();
    await page.evaluate(i=>{
      const row=(window as any).rows[2];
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
  const {page,view:v,calls,enter,leave}=await open(t);
  await enter();await v.choose('tavern');
  await page.evaluate(()=>(window as any).hold=true);
  await v.el('#words').fill('记录这盏灯');await v.el('#send').click();
  await page.waitForFunction(()=>(window as any).prompts.length===1);
  await v.click('#stop');
  assert.equal(await v.el('#story [data-page]').count(),0);
  await page.waitForFunction(()=>(window as any).stops.length===1);
  await page.evaluate(()=>{const w=window as any;w.hold=false;w.fail=true;});
  await v.ask('离线试试');
  assert.match(await v.el('#message').innerText(),/模型暂时没有回应/);
  await v.click('#lamp');await v.version(1);
  await page.evaluate(()=>{const w=window as any;w.fail=false;w.failWrite=true;});
  await v.ask('保留本地');assert.match(await v.el('#message').innerText(),/已.*保存在本地/);
  assert.ok(await v.el('#story [data-page]').isVisible());
  await page.evaluate(()=>(window as any).failWrite=false);
  await v.ask('再看看');
  await leave();
  await page.evaluate(()=>(window as any).rows.at(-1).swipes[0]='另写的叙述');
  // 第三次回应是只读的空间提案，失败后不扣款。下一页是正式的正文修订。
  await enter();await v.click('#keep');await v.version(2);
  await v.choose('tavern');
  await page.evaluate(()=>(window as any).hold=true);
  await v.el('#words').fill('问到一半');await v.el('#send').click();
  await page.waitForFunction(()=>(window as any).prompts.length===5);
  await page.evaluate(()=>{const w=window as any;w.events.CHAT_CHANGED();w.chat='另一份聊天';w.rows.splice(1);});
  await enter();await v.version(0);
  assert.equal(await v.el('#words').inputValue(),'');
  assert.equal(await v.el('#mode').inputValue(),'tavern');
  assert.equal(await v.el('#story [data-page]').count(),0);
  assert.equal(await page.evaluate(()=>(window as any).rows.length),1);
  assert.equal(new Set(calls.map(m=>m.saveId??m.chatKey)).size,2);
  assert.ok(calls.every(m=>/^st_[a-f0-9]{64}$/.test(m.saveId??m.chatKey) && m.mode!=='model'));
  assert.equal(calls.filter(m=>m.op==='finish').length,2);
});

test('缺少酒馆握手时不创建独立存档；普通外框和直接打开的酒馆链接都保持等待',async t=>{
  const {page,game,calls}=await open(t);
  await page.evaluate(url=>new Promise<void>(resolve=>{
    const f=document.createElement('iframe');f.id='other';f.onload=()=>resolve();
    f.src=url;document.body.append(f);
  }),game.url);
  const view=page.frameLocator('#other');
  assert.equal(await view.locator('main').getAttribute('inert'),'');
  await page.goto(game.url+'/#tavern');
  assert.equal(await page.locator('main').getAttribute('inert'),'');
  assert.ok(calls.every(m=>m.op==='link.stat'&&m.create===true&&/^st_[a-f0-9]{64}$/.test(m.chatKey)));
});
