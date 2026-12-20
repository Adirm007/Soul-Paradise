import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {test} from 'node:test';
import {chromium} from 'playwright-core';
import {library} from '../fixtures/generated.ts';
import {startWorld} from '../fixtures/generated.ts';
import {card} from '../../src/world/card.ts';
import {reader} from '../fixtures/world-talk.ts';

// 与 world-host 共用真实卡脚本与本地服务。本文件的补全端、酒馆事件、手机触控均为模拟。
for(const embedded of [false,true]) test((embedded?'酒馆窄屏':'独立键盘')+' · 离线查救援与模型预览指向同一个人，字幕按步回查',async t=>{
  const kit=structuredClone(library);
  kit.opening.sanity=15;
  const prompts:string[]=[],requests:{op:string;saveId:string;action?:{id?:string}}[]=[];
  const mock=createServer(async(req,res)=>{
    if(req.method==='GET') {
      res.setHeader('Content-Type','text/html;charset=utf-8');
      res.end('<!doctype html><meta name="viewport" content="width=device-width"><body></body>');return;
    }
    const parts=[];
    for await(const chunk of req) parts.push(chunk);
    const prompt:string=JSON.parse(Buffer.concat(parts).toString()).messages[0].content;
    prompts.push(prompt);
    const choice=Number(/^act\.(\d+) 向.+求助/m.exec(prompt)?.[1]);
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({choice})}}],usage:{total_tokens:80}}));
  });
  mock.listen(0,'127.0.0.1');await once(mock,'listening');
  t.after(()=>{mock.closeAllConnections();mock.close();});
  const address=mock.address();
  assert.ok(address && typeof address==='object');
  const url='http://127.0.0.1:'+address.port;
  const game=await startWorld({file:':memory:',port:0,kit,seed:'野外借灯'+embedded,model:{url,model:'fixture'}});
  t.after(()=>game.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:embedded?320:1180,height:820},isMobile:embedded,
    hasTouch:embedded,reducedMotion:'reduce'});
  const errors:string[]=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',r=>{if(r.url()===game.url+'/api') requests.push(r.postDataJSON());});
  if(embedded) {
    await page.goto(url);
    await page.evaluate(()=>{
      const w=window as any;
      w.chat='夜班';
      w.SillyTavern={getContext:()=>({characters:[{avatar:'fixture'}],characterId:0,getCurrentChatId:()=>w.chat})};
      w.rows=[{message_id:0,role:'assistant',swipes:['起点'],swipe_id:0,swipes_data:[{}],swipes_info:[{}]}];
      w.getChatMessages=()=>structuredClone(w.rows);
      w.events={};w.inputs=[];
      w.tavern_events=new Proxy({},{get:(_o,k)=>k});
      w.eventOn=(id:string,fn:Function)=>w.events[id]=fn;
      w.generate=({user_input,injects}:any)=>{
        const reference=injects[0].content;
        w.inputs.push(reference+'\n'+user_input);
        const choice=Number(/^act\.(\d+) 向.+求助/m.exec(reference)?.[1]);
        if(w.wait) return new Promise(resolve=>w.done=()=>resolve(JSON.stringify({choice})));
        return JSON.stringify({choice});
      };
      w.createChatMessages=([m]:any[])=>{
        w.rows.push({message_id:w.rows.length,role:m.role,swipes:[m.message],swipe_id:0,swipes_data:[m.data],swipes_info:[{}]});
        w.events.MESSAGE_RECEIVED();
      };
      w.setChatMessages=([m]:any[])=>{Object.assign(w.rows[m.message_id],m);w.events.MESSAGE_SWIPED();};
      w.stopGenerationById=()=>w.done?.();
    });
    const script=card.data.extensions.tavern_helper.scripts[0]!.content.replace('http://127.0.0.1:47835',game.url);
    await page.addScriptTag({content:script});
    await page.locator('#soul-paradise-world button').tap();
  } else await page.goto(game.url);

  const {version,el,click,choose,ask}=reader(embedded?page.frameLocator('#soul-world'):page);
  const fit=async()=>assert.deepEqual(await el('main').evaluate(root=>[root.ownerDocument.documentElement,
    ...root.ownerDocument.querySelectorAll('#scroll,#detail,#body,.travel-log,.transcript,.entry,.options')]
    .filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className)),[]);
  await version(0);
  await el('.private-sight').waitFor();
  assert.equal(await el('#stage .private-sight').count(),0);
  const help=el('[data-decision^="people/rescue/"]').first();
  const id=await help.getAttribute('data-decision');
  assert.ok(id);
  const suffix=id.slice(-4);
  if(embedded) await el('#findAction').tap();
  else await page.keyboard.press('/');
  await el('#actionQuery').fill('借灯 '+suffix);
  await fit();
  await el('.action-results button').filter({hasText:'求助'}).first().click();
  await el('#confirm').waitFor();
  await fit();
  assert.ok((await el('#body').innerText()).includes(suffix));
  await click('#close');
  await version(0);
  await choose('local');
  await click('#send');
  assert.ok((await el('#story').innerText()).includes('你的视角'));
  await choose(embedded?'tavern':'model');
  const words='想借灯求助，编号 '+suffix+'。'+'可不可以陪我一会儿？'.repeat(100);
  await ask(words);
  const first=embedded?await page.evaluate(()=>(window as any).inputs[0]):prompts[0];
  const reference=first?.match(/<现场参考>([\s\S]*?)<\/现场参考>/)?.[1];
  assert.ok(reference && reference.includes(suffix) && !reference.includes('你独自看见一团黑影'));
  if(!embedded) {
    assert.match(first!,/只有旅人看得见：你独自看见一团黑影.*旁人只能从旅人的举止判断/);
    assert.doesNotMatch(first!.split('<前文>')[1]!,/你独自看见一团黑影/);
  }
  await el('#offer').waitFor();
  await click('#retell');
  await version(0);
  assert.equal(requests.filter(r=>r.op==='act').length,0);
  if(embedded) {
    assert.deepEqual(await page.evaluate(()=>(window as any).rows.map((r:any)=>[r.role,r.swipes.length])),[['assistant',1],['user',1],['assistant',2]]);
    await page.evaluate(()=>(window as any).wait=true);
    await el('#retell').click();
    await page.waitForFunction(()=>!!(window as any).done);
    await page.evaluate(()=>{
      const w=window as any;
      w.rows[2].swipe_id=0;
      w.events.MESSAGE_SWIPED(2);w.done();
    });
    await el('main[aria-busy=false]').waitFor();
    assert.equal(requests.filter(r=>r.op==='finish').length,2);
    assert.equal(await page.evaluate(()=>(window as any).rows[2].swipes.length),2);
    assert.ok(requests.some(r=>r.op==='stop'));
  } else {
    await el('#scroll').focus();
    await page.keyboard.press('Alt+PageUp');
    assert.match(await el('#story').innerText(),/2 \/ 3/);
  }
  await click('#offer');
  assert.equal(requests.filter(r=>r.op==='preview').at(-1)?.action?.id,id);
  await click('#confirm');await version(1);
  assert.deepEqual(requests.filter(r=>r.op==='act').map(r=>r.action?.id),[id]);
  await click('#read');
  await el('#body button').filter({hasText:'大字'}).click();await fit();
  assert.ok((await el('.transcript').innerText()).includes(words));
  await el('#readFilter').selectOption('action');
  assert.match(await el('.transcript').innerText(),/行动字幕/);
  assert.equal(await el('.transcript .words').count(),0);
  await click('#close');await version(1);
  assert.ok(requests.every((r:any)=>embedded?/^st_[a-f0-9]{64}$/.test(r.saveId??r.chatKey):r.saveId==='solo'));
  assert.deepEqual(errors,[]);
});
