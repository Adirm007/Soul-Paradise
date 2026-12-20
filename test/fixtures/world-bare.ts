import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { card, cardFile, pictureFile, worldBook } from '../../src/world/card.ts';
import { isolated, importCard } from './isolated.ts';
import { mockModel } from './world-model.ts';
import { filmPage } from './world-film.ts';

// 不启动地图，不启用界面扩展，只把一张带内嵌书的卡交给宿主。
export async function verifyBare(host:string,folder:string,shots?:string,filename=cardFile,lateBook=false) {
  await isolated(host,async page=>{
    const calls:string[]=[];
    page.on('console',m=>{
      const notice=m.text().match(/\[WI\] budget of \d+ reached, stopping after \d+ entries/);
      if(notice) console.log('宿主预算',notice[0]);
    });
    page.on('request',r=>{if (new URL(r.url()).port==='47835') calls.push(r.url());});
    const {errors}=await importCard(page,folder,worldBook,card.data.name,'#soul-paradise-world button',
      /是多久，还是多远/,filename,'bare',lateBook);
    const editor=page.locator('#world_editor_select');
    if (await editor.isVisible()) {
      await page.click('#WIDrawerIcon');
      await editor.waitFor({state:'hidden'});
    }
    await filmPage(page,{name:(filename===pictureFile?'PNG':'JSON')+' 裸卡，原生聊天与关键词见闻'+(lateBook?'，首读迟到':'')},
      [3,5,8],'bare','isolated-bare-mock-model');
    // 酒馆按当前话和上一条回复检索。PNG 让“日期”触发新条目，JSON 换用不带关键词的句子对照。
    const dated=filename===pictureFile;
    const turns=[
      ['我想从海边的修船厂讲起。我翻开抽屉里那本航海日志。',dated?'纸页被盐水泡皱了，最后一行日期还很清楚。':'纸页被盐水泡皱了，最后一行字还很清楚。','海图边的批注'],
      ['我问修船的那个人，有谁能听见我念的祷词？','她把铅笔搁在耳后。“你念给谁听的？”','谁听到了祈祷'],
      ['我冲她笑了笑，指指那行歪歪扭扭的字。','“我也想知道是谁写的。”她用指腹轻轻蹭了蹭纸边。',''],
      ['我想知道，城门外的那些人还能看见日出吗？','她往外挪了半步，好让我看清窗外那条线。','有人的地方才有黎明'],
      ['我翻到最前面，看看有没有丰饶纪以前的记录。','装订线边露出一截泛黄的纸条。','丰饶纪以前'],
      ['从这里去楼上的绘图室，有没有近路？','她往头顶指了指。“你在楼上见过那块松动的地板吗？”','一条路怎样留下来'],
      ['桌上的轮班单里有她的名字吗？','她的手指停在纸的第三行。“今晚轮到我。”','轮班单上的名字'],
      ['如果它再回来，能猜到它的下一招吗？','“先看看它的眼睛。”她合起了本子。','下一拍的动静'],
      [dated?'在渡口插灯以后，再来还能找到这块石头吗？':'这段河道会移到别处去吗？', '“先把这一页折起来，等你到了那里再决定。”','野地插灯与旧路重访'],
      ['窗外是不是有雨声？','她停下手里的活，侧过头听了听。','同一座钟下的四季'],
    ] as const;
    const model=await mockModel(n=>turns[n-1]?.[1]??'');
    try {
      await model.connect(page);
      await page.waitForFunction(name=>{
        const st=(window as any).SillyTavern.getContext();
        return st.characters[st.characterId]?.data?.extensions?.world===name;
      },card.data.character_book.name);
      for (const [i,[words,answer,name]] of turns.entries()) {
        await page.fill('#send_textarea',words);
        const [saved]=await Promise.all([
          page.waitForResponse(r=>r.url().endsWith('/api/chats/save') && !!r.request().postData()?.includes(answer)),
          page.click('#send_but'),
        ]).catch(async error=>{
          console.log('发送到第 '+(i+1)+' 轮，已收到 '+model.prompts.length+' 次补全请求，宿主有 '+await page.locator('#chat .mes').count()+' 条消息。');
          console.log(await page.locator('#chat .mes .mes_text').last().innerText(),await page.locator('#toast-container').allTextContents());
          throw error;
        });
        assert.ok(saved.ok());
        await page.locator('body:not([data-generating]) #chat .mes.last_mes .swipe_right').waitFor();
        assert.equal((await page.locator('#chat .mes .mes_text').last().innerText()).trim(),answer);
        await page.locator('#send_but').waitFor();
        assert.equal(model.prompts.length,i+1);
        const prompt=model.prompts[i]!;
        assert.ok(prompt.includes(words) && prompt.includes(card.data.description));
        assert.ok(!prompt.includes('可执行动作\n') && !prompt.includes('soul-world-port'));
        const used=card.data.character_book.entries.filter(e=>prompt.includes(e.content)).map(e=>e.comment);
        if(i===8) {
          const entry=card.data.character_book.entries.find(e=>e.keys.some(k=>k==='插灯'));
          assert.ok(entry,'当前主卡必须包含插灯条目');
          const paragraphs=entry.content.split('\n\n');
          const captured=paragraphs.map(p=>prompt.includes(p));
          console.log('插灯各段入模',captured);
          assert.deepEqual(captured,[true,true,true,true],'插灯和重访四段应完整进入本轮补全');
        }
        console.log('裸卡第 '+(i+1)+' 轮命中 '+(used.join('、')||'无'));
        const expected:string[]=name?[name]:[];
        if(dated && i===1) expected.push('同一座钟下的四季');
        assert.deepEqual(used,expected);
        if (i) assert.ok(prompt.includes(turns[i-1]![1]));
      }
      assert.equal(await page.locator('#chat .mes').count(),1+2*turns.length);
      assert.deepEqual(calls,[]);
      assert.deepEqual(errors,[]);
      if (shots) {
        mkdirSync(shots,{recursive:true});
        await page.locator('#toast-container .toast').last().waitFor({state:'hidden',timeout:18000});
        await page.mouse.move(3,3);
        await page.screenshot({path:join(shots,'bare.jpg'),quality:94});
      }
      console.log('裸卡原生聊天连续 '+turns.length+' 轮，内嵌见闻按关键词生效，无地图连接。本机模拟补全。');
    } finally {model.close();}
  },'bare');
}

if (import.meta.main) {
  if (!process.argv[2]) throw Error('请指定隔离的 SillyTavern 1.19.1 测试安装目录。');
  await verifyBare(resolve(process.argv[2]),resolve('tavern/world'),process.argv.slice(3).find(s=>!s.startsWith('--')),
    process.argv.includes('--png')?pictureFile:cardFile,process.argv.includes('--late-book'));
}
