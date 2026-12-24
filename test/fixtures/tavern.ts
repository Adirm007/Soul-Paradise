import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import type { Page } from 'playwright-core';
import { isolated, importCard } from './isolated.ts';
import { withBundle, withLauncher } from './check-bundle.ts';
import { onTheRoad } from './road.ts';
import { snowRoad } from './snow-road.ts';
import { tramRoad } from './tram-road.ts';
import { lampRoad } from './lamp-road.ts';
import { faceDeer, inspectGuide } from './escort-road.ts';
import { homeFromCamp, lightAtDusk } from './night-road.ts';
import { worldBook } from '../../src/card.ts';

const gameURL = 'http://127.0.0.1:47831';

// 仅放在本次临时酒馆里。分别统计模型列表、实际补全和主动中断。
async function verifyCompletion(page:Page,kind:'road'|'bond'|'lamp'='road') {
  const prompts:string[] = [];
  const answer = '我这辈子，还是头一回看见自己的影子朝西。';
  const lampAnswer='瓷釉上那道细光转了半圈，箱边传来一声轻响。';
  const variants=['他把围巾往上拉了拉，露出两只笑弯的眼睛。','他朝镜灯偏了偏头。“咱们回去的时候，它也会亮吧？”'];
  const events=['旧灯罩上压着一小块蓝玻璃。','木架底下还藏着一卷麻线。','她把玻璃移到火光前。','诺尔抬手按住铜圈，替你留出一块干净的地方。','收条上还沾着炉灰。',
    '鳐的尾尖在雪里画了一个圈。','吊篮在营火边轻轻磕了一下。'];
  const mock = createServer(async (req,res)=>{
    res.setHeader('Content-Type','application/json');
    if (req.url==='/v1/models') return res.end(JSON.stringify({object:'list',data:[{id:'east-fixture',object:'model'}]}));
    if (req.url!=='/v1/chat/completions' || req.method!=='POST') {
      res.writeHead(404);
      return res.end('{}');
    }
    req.setEncoding('utf8');
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const {messages} = JSON.parse(raw);
    prompts.push(JSON.stringify(messages));
    if (kind==='road' && prompts.length===2) return; // 等页面停止生成
    const content=kind==='lamp'?lampAnswer:kind==='road'?answer:prompts.length<=2?
      JSON.stringify({text:variants[prompts.length-1],id:'night',change:40*prompts.length}):events[prompts.length-3];
    res.end(JSON.stringify({id:'east',object:'chat.completion',model:'east-fixture',choices:[
      {index:0,message:{role:'assistant',content},finish_reason:'stop'},
    ]}));
  });
  mock.listen(0,'127.0.0.1');
  await once(mock,'listening');
  try {
    const address = mock.address();
    assert.ok(address && typeof address !== 'string');
    await page.click('#API-status-top');
    await page.selectOption('#main_api','openai');
    await page.selectOption('#chat_completion_source','custom');
    await page.fill('#custom_api_url_text','http://127.0.0.1:'+address.port+'/v1');
    await page.fill('#custom_model_id','east-fixture');
    await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api/backends/chat-completions/status') && r.ok()),
      page.click('#api_button_openai'),
    ]);
    await page.waitForSelector('#send_form:not(.no-connection)');
    await page.click('#API-status-top');
    await page.click('#soul-paradise button');
    const game = page.frameLocator('#soul-kitchen');
    if (kind==='lamp') {
      const words='我用指尖沿着碗底的反光画了一圈。';
      await game.locator('#world[data-scene=kitchen]').waitFor();
      await game.locator('#mode').selectOption('tavern');
      await lampRoad(game,async point=>{
        if (point==='reflection') {
          await game.locator('#dialWords').fill(words);
          assert.equal(prompts.length,0);
        }
        if (point==='ring') {
          assert.equal(prompts.length,1);
          assert.ok(prompts[0]!.includes(words));
          assert.match(prompts[0]!,/白陶碗.*拨正灯盘/);
          assert.equal(await page.locator('#chat .mes').count(),2);
          assert.ok((await page.locator('#chat .mes').last().innerText()).includes(lampAnswer));
        }
      });
      await page.click('#soul-paradise button');
      await page.click('#soul-paradise button');
      await game.locator('main[data-bowl=table] #chest[data-left="3"]').click();
      assert.equal(await game.locator('#chestStock').innerText(),'1 份');
      assert.equal(await page.locator('#chat .mes').count(),2);
      assert.equal(prompts.length,1);
      console.log('新聊天带碗过桥，确认拨盘仅补全一次。拉环、休整与重开均无新楼，灯余三段、箱余一份。');
      return;
    }
    if (kind==='bond') {
      await game.locator('#mode').selectOption('tavern');
      await game.locator('#bonds').click();
      await game.locator('[data-bond="night"]').click();
      await game.locator('#bondStart').click();
      await game.locator('#bondRecord').click();
      await game.locator('#bondWords').fill('我把围巾分给夜生同行者一半。');
      await game.locator('#bondAsk').click();
      await game.locator('#bondPending:has-text("+40")').waitFor();
      assert.equal(prompts.length,1);
      assert.match(prompts[0]!,/我把围巾分给夜生同行者一半/);
      assert.match(prompts[0]!,/night/);
      assert.equal((await game.locator('#prose').innerText()).trim(),variants[0]);
      await game.locator('#retell').click();
      await game.locator('#bondPending:has-text("+80")').waitFor();
      assert.equal(prompts.length,2);
      assert.equal((await game.locator('#prose').innerText()).trim(),variants[1]);
      assert.equal(await page.locator('#chat .mes').count(),2);
      assert.doesNotMatch(await page.locator('#chat .mes').last().innerText(),/night|change/);
      await game.locator('#bondPending').click();
      assert.equal(await game.locator('#bondChange').inputValue(),'80');
      await game.locator('#bondCommit').click();
      await game.locator('#bondProfile[data-score="80"] #bondRest').waitFor();
      await page.click('#soul-paradise button');
      await page.click('#soul-paradise button');
      await game.locator('#bonds').click();
      await game.locator('[data-bond="night"]').click();
      await game.locator('#bondProfile[data-score="80"] #bondRest').waitFor();
      assert.match(await game.locator('#bondProfile').innerText(),/夜生同行者.*2 项技能.*认得来路.*安心一会儿/s);
      assert.equal(await page.locator('#chat .mes').count(),2);
      assert.equal(prompts.length,2);
      console.log('酒馆里同一段互动两版正文，同楼切换，只确认 +80。重开保留同行者的两项技能。');
      await game.locator('#close').click();
      await game.locator('#mode').selectOption('tavern');
      const use=async (...selectors:string[])=>{for (const s of selectors) await game.locator(s).click();};
      const readEvent=async (index:number,rows:number)=>{
        await game.locator('#prose').filter({hasText:events[index]!}).waitFor();
        await game.locator('#words:enabled').waitFor();
        assert.equal(prompts.length,index+3);
        assert.equal(await page.locator('#chat .mes').count(),rows);
        assert.match(await page.locator('#chat .mes').last().innerText(),new RegExp(events[index]!));
      };
      await use('[data-go=camp]','#mail','#shade-start');
      await readEvent(0,3);
      assert.match(prompts[2]!,/灯罩.*预留/s);
      await use('#retell');
      await readEvent(1,3);
      assert.ok(!prompts[3]!.includes(events[0]!),'重述中混入了被替换的上一版');
      await use('#prev');
      const input=game.locator('#words');
      assert.equal(await game.locator('#prose').innerText(),events[0]);
      // 助手可能合并成一次延迟同步。模拟玩家停下来读完这一页再写追问。
      await page.waitForTimeout(220);
      await input.fill('我把那一小块举到眼前，问它有什么用。');
      assert.equal(await game.locator('#prose').innerText(),events[0],'酒馆重复通知覆盖了玩家选中的版本');
      const selected=await page.evaluate(()=>(window as any).TavernHelper.getChatMessages(2,{include_swipes:true})[0].swipes_data[0].soulParadise.pageId);
      const reply=page.waitForRequest(r=>r.url()===gameURL+'/api' && r.postDataJSON()?.op==='tell');
      await input.press('Enter');
      assert.equal((await reply).postDataJSON().replyTo,selected,'追问没有引用玩家选中的页码');
      await readEvent(2,4);
      assert.ok(prompts[4]!.includes(events[0]!),'酒馆请求中缺少选中的回答');
      assert.ok(!prompts[4]!.includes(events[1]!),'接话混入另一版');
      assert.ok((await page.locator('#chat .mes').nth(2).innerText()).includes(events[0]!));
      await use('[data-go=ridge]','[data-go=cable]','[data-go=well]');
      await input.fill('我把灯罩交给诺尔，问能不能拓下铜圈上的图案。');
      await input.press('Enter');
      await game.locator('#shade-deliver').waitFor();
      assert.equal(prompts.length,5);
      await use('#shade-deliver');
      await readEvent(3,5);
      assert.match(prompts[5]!,/拓下铜圈/);
      assert.ok(!prompts[5]!.includes(events[0]!));
      const jug=Number.parseFloat(await game.locator('#jugValue').innerText());
      await use('#rest','[data-go=cable]','[data-go=ridge]','[data-go=camp]','#mail','#shade-sign');
      await readEvent(4,6);
      assert.equal(Number.parseFloat(await game.locator('#jugValue').innerText()),jug+1);
      await page.click('#soul-paradise button');
      await page.click('#soul-paradise button');
      await game.locator('#mail[data-shade=done]').waitFor();
      await readEvent(4,6);
      assert.equal(Number.parseFloat(await game.locator('#jugValue').innerText()),jug+1);
      console.log('换灯罩领件与重述同楼，选回首版后追问另起一楼。井边交件与营火签收各一次，重开无重发。');
      await game.locator('#mode').selectOption('tavern');
      await tramRoad(game,async name=>{
        if(name==='deck' || name==='sweep') assert.equal(prompts.length,7);
        if(name==='quiet') await readEvent(5,7);
        if(name==='ticket' || name==='freight') assert.equal(prompts.length,8);
      });
      await readEvent(6,8);
      assert.match(prompts[7]!,/听铃鳐.*双面车票/);
      assert.match(prompts[8]!,/已乘车.*营火/);
      await page.click('#soul-paradise button');
      await page.click('#soul-paradise button');
      await game.locator('main[data-place=camp] #tram[data-status=used]:enabled').waitFor();
      await readEvent(6,8);
      console.log('索桥敲铃到平息生成一次，乘车另起一楼。翻票、重开都未重发。');
      await game.locator('#mode').selectOption('tavern');
      await homeFromCamp(game);
      await lightAtDusk(game);
      await page.click('#soul-paradise button');
      await page.click('#soul-paradise button');
      await game.locator('#mind:has-text("46 / 100")').waitFor();
      assert.equal(await game.locator('#jugValue').innerText(),'2 份');
      assert.equal(prompts.length,9);
      assert.equal(await page.locator('#chat .mes').count(),8);
      console.log('食堂日程预览、点灯和普通日结没有新楼或补全。重开保留次晨理智 46、壶 2。');
      await page.click('#soul-paradise button');
      await page.evaluate(()=>(window as any).TavernHelper.setChatMessages([{message_id:2,swipe_id:1}]));
      await page.click('#soul-paradise button');
      await game.getByText(/与聊天有出入$/).waitFor();
      await game.locator('#content button:has-text("另开分支")').click();
      await game.locator('#mail[data-shade=carry]').waitFor();
      await game.locator('#prose').filter({hasText:events[1]!}).waitFor();
      assert.equal(Number.parseFloat(await game.locator('#jugValue').innerText()),jug);
      assert.equal(prompts.length,9);
      assert.ok(!await game.locator('#tram').isVisible());
      console.log('追问后只换前楼时提示分歧，另开分支停在所选的第二版，未重新结算或生成。');
      return;
    }
    await game.locator('#page:has-text("1 / 2")').waitFor();
    await game.locator('#mode').selectOption('tavern');
    const words = game.locator('#words');
    await words.fill('我问桥工，东桥今早有什么新鲜事？');
    await words.press('Enter');
    await game.locator('#words:enabled').waitFor();
    assert.equal(prompts.length,1,await game.locator('#notice').innerText());
    assert.match(prompts[0]!,/东桥旧街/);
    assert.match(prompts[0]!,/东桥今早有什么新鲜事/);
    assert.equal((await game.locator('#prose').innerText()).trim(),answer);
    assert.equal(await game.locator('#page').innerText(),'1 / 1');
    assert.equal(await page.locator('#chat .mes').count(),8);
    await game.locator('#retell').click();
    for (let i=0;i<120 && prompts.length<2;i++) await delay(100);
    assert.equal(prompts.length,2);
    await game.locator('#stop').click();
    await game.locator('#words:enabled').waitFor();
    assert.match(await game.locator('#notice').innerText(),/已停止/);
    assert.equal(await game.locator('#page').innerText(),'1 / 1');
    assert.equal(await page.locator('#chat .mes').count(),8);
    await page.click('#soul-paradise button');
    console.log('接话一次写回新楼，再次请求后停止，没有多余的页。');
  } finally {
    mock.close();
    mock.closeAllConnections();
  }
}

// 只在明确提供的隔离宿主上跑。每次都新建用户目录和默认配置，禁用自动下载与启动浏览器。
async function play(page:Page,root:string) {
  const {button,errors,ok}=await importCard(page,join(root,'tavern'),worldBook,'Soul Paradise','#soul-paradise button',/铜锅里咕嘟一声/);
  const opening = page.waitForRequest(r=>r.url()===gameURL+'/api' && r.postDataJSON()?.op==='open');
  await button.click();
  const saveId = (await opening).postDataJSON().saveId;
  assert.match(saveId,/^st_[a-f0-9]{64}$/);
  const frame = page.frame({url:gameURL+'/#tavern'});
  assert.ok(frame);
  await frame.waitForSelector('#world[data-scene=kitchen]');
  assert.equal(await frame.innerText('#jugValue'),'8 份');
  const {original} = await onTheRoad(frame,{text:false,saveId});
  assert.equal(original.pages.length,6);
  assert.equal(await page.locator('#chat .mes').count(),7);
  await frame.click('#retell');
  await frame.waitForSelector('#page:has-text("2 / 2")');
  await frame.waitForSelector('#words:enabled');
  assert.equal(await page.locator('#chat .mes').count(),7);
  console.log('原支和登记厅均刷新通过，重述仍在末楼。');
  await button.click();
  await page.locator('#soul-kitchen').waitFor({state:'detached'});
  const marks = await page.evaluate(()=>{
    const t = (window as any).TavernHelper;
    return t.getChatMessages('1-6',{include_swipes:true}).map((r:any)=>r.swipes_data.map((s:any)=>s.soulParadise.version));
  });
  assert.deepEqual(marks,[[5],[13],[19],[24],[28],[31,31]]);
  await page.locator('#chat .mes').last().locator('.swipe_left').click();
  await page.waitForFunction(()=>(window as any).TavernHelper.getChatMessages(6)[0].swipe_id===0);
  await button.click();
  const reopened = page.frameLocator('#soul-kitchen');
  await reopened.locator('#page:has-text("1 / 2")').waitFor();
  await reopened.locator('main[data-place=street] #world[data-scene=street]').waitFor();
  console.log('原生翻页匹配 1/2，锚点',marks);
  await button.click();
  await verifyCompletion(page);
  const read = async (branchId='main')=>{
    const res = await page.request.post(gameURL+'/api',{data:{op:'open',saveId,branchId}});
    assert.ok(res.ok());
    return res.json();
  };
  const after = await read();
  assert.equal(after.pages.length,8);
  assert.deepEqual(after.state,original.state);
  assert.deepEqual(after.pages.slice(-3).map((p:any)=>p.mode),['local','local','tavern']);
  // 模拟玩家从末尾逐楼删去追问和最后一次行动。助手 4.13.0 批量局部刷新会读到已删除的楼层。
  for(const id of [7,6]){
    await page.evaluate(id=>(window as any).TavernHelper.deleteChatMessages([id]),id);
    assert.equal(await page.locator('#chat .mes').count(),id);
  }
  await button.click();
  await reopened.getByText(/与聊天有出入$/).waitFor();
  assert.match(await reopened.locator('#content').innerText(),/最后能确认的是第 28 步.*本地第 31 步/);
  assert.deepEqual((await read()).branches,after.branches);
  await reopened.getByRole('button',{name:'从第 28 步另开分支'}).click();
  await reopened.locator('#world[data-scene=kitchen]').waitFor();
  await reopened.locator('[data-go=bridge]').click();
  await reopened.locator('main[data-place=bridge] #world[data-scene=bridge]').waitFor();
  await reopened.locator('#retell').click();
  await reopened.locator('#retell:enabled:has-text("重述")').waitFor();
  await button.click();
  const fork = (await read()).branches[2];
  assert.equal(fork.version,29);
  await page.evaluate(()=>(window as any).TavernHelper.setChatMessages([{message_id:6,message:'改写过的桥头见闻。'}]));
  await button.click();
  await reopened.getByText(/与聊天有出入$/).waitFor();
  await reopened.getByRole('button',{name:'保留本地进度'}).click();
  await reopened.locator('main[data-place=bridge] #words:enabled').waitFor();
  assert.equal((await read(fork.branchId)).state.version,29);
  assert.deepEqual((await read()).state,original.state);
  console.log('删末楼回到第 28 步另开分支，改写后保住第 29 步，原支仍在第 31 步。');
  await button.click();
  await page.click('#options_button');
  await page.click('#option_start_new_chat');
  await ok.click();
  await page.waitForFunction(()=>document.querySelectorAll('#chat .mes').length===1);
  const [fresh] = await Promise.all([
    page.waitForRequest(r=>r.url()===gameURL+'/api' && r.postDataJSON()?.op==='open'),button.click(),
  ]);
  assert.notEqual(fresh.postDataJSON().saveId,saveId);
  await reopened.locator('#world[data-scene=kitchen]').waitFor();
  assert.equal(await reopened.locator('#jugValue').innerText(),'8 份');
  assert.equal(await reopened.locator('#potValue').innerText(),'0 份');
  assert.equal(await page.locator('#soul-kitchen').count(),1);
  assert.deepEqual((await read()).state,original.state);
  console.log('新聊天只有一份食堂，壶 8 锅 0。');
  await snowRoad(reopened);
  await button.click();
  await button.click();
  await reopened.locator('main[data-place=ridge] #mail[data-status=installed]').waitFor();
  assert.equal(await page.locator('#soul-kitchen').count(),1);
  assert.deepEqual((await read()).state,original.state);
  console.log('酒馆重开镜灯仍亮，旧聊天保留第 31 步。');
  await reopened.locator('#guests').click();
  await reopened.locator('#guestFilePick').click();
  await reopened.locator('#guestFile').setInputFiles(join(root,'examples','伊沃.v2.png'));
  assert.equal(await reopened.locator('#guestName').inputValue(),'伊沃·维恩');
  await reopened.locator('#guestName').fill('伊沃');
  await reopened.locator('#guestConfirm').click();
  await reopened.locator('#guestDetail img[data-art=portrait]').waitFor();
  const id=await reopened.locator('#guestDetail').getAttribute('data-id');
  assert.match(id!,/^guest-/);
  await button.click();
  await button.click();
  await reopened.locator('main[data-place=ridge] #guests').click();
  await reopened.locator('.guestRow').click();
  assert.equal(await reopened.locator('#guestDetail').getAttribute('data-id'),id);
  assert.match(await reopened.locator('#guestDetail').innerText(),/伊沃·维恩/);
  assert.equal(await page.locator('#chat .mes').count(),1);
  assert.equal(await page.locator('#soul-kitchen').count(),1);
  assert.deepEqual((await read()).state,original.state);
  console.log('酒馆内导入 V2 PNG、改名、重开后编号和原稿不变。聊天未加楼，原存档不变。');
  await reopened.locator('#close').click();
  await reopened.locator('#party').click();
  await reopened.locator('[data-member="night"] .partyWait').click();
  await reopened.locator('[data-member="night"] .partyJoin').click();
  await reopened.locator('[data-member="night"][data-following="true"]').waitFor();
  assert.equal(await page.locator('#chat .mes').count(),1);
  await button.click();
  await verifyCompletion(page,'bond');
  await button.click();
  await page.click('#options_button');
  await page.click('#option_start_new_chat');
  await ok.click();
  await page.waitForFunction(()=>document.querySelectorAll('#chat .mes').length===1);
  await verifyCompletion(page,'lamp');
  await button.click();
  await page.click('#options_button');
  await page.click('#option_start_new_chat');
  await ok.click();
  await page.waitForFunction(()=>document.querySelectorAll('#chat .mes').length===1);
  await button.click();
  await reopened.locator('#world[data-scene=kitchen]').waitFor();
  await reopened.locator('#mode').selectOption('local');
  const escort=await faceDeer(reopened);
  await inspectGuide(reopened,escort);
  await button.click();
  await button.click();
  await inspectGuide(reopened,escort);
  assert.equal(await page.locator('#chat .mes').count(),1);
  assert.equal(await page.locator('#soul-kitchen').count(),1);
  console.log('旧街援护中途重开，实点伊沃核对同一编号，查资料保留七号格预览，本地模式未加楼。');
  assert.deepEqual((await read()).state,original.state);
  assert.deepEqual(errors,[]);
}

if (import.meta.main) {
  const target = process.argv[2];
  if (!target) throw new Error('请指定隔离的 SillyTavern 1.19.1 测试安装目录。');
  await withBundle(root=>withLauncher(root,'Play.cmd',()=>isolated(resolve(target),page=>play(page,root))),process.argv.includes('--rebuilt'));
}
