// node st/test/real.mjs <隔离安装的 SillyTavern-1.19.1 目录>
// 宿主和助手真实运行，数据与 Chrome 资料均在临时目录。固定版资源来自待发布文件，模型只接本机回包。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isolated,selectCard,reopenCard} from '../../test/fixtures/isolated.ts';
import {mockModel} from '../../test/fixtures/world-model.ts';
import {readPicture} from '../../src/guest-png.ts';

const host=process.argv[2];
const online=process.argv.includes('--online');
if(!host) throw Error('请指定安装了酒馆助手的隔离测试宿主目录。');
const cardPath=fileURLToPath(new URL('../../release/st/Soul-Paradise.png',import.meta.url));
const png=readPicture(await readFile(cardPath),true);
assert.ok(png.card,'PNG 缺少 chara 数据');
const {data:card}=JSON.parse(Buffer.from(png.card,'base64').toString('utf8'));
const book=card.character_book;
assert.equal(book.entries.length,89);
const tag='v'+card.character_version.replace(/^v/,'');
const repo='Adirm007/Soul-Paradise';
const api='https://api.github.com/repos/'+repo+'/releases/latest';
const prefixes=['https://raw.githubusercontent.com/'+repo+'/'+tag+'/fixed/',
  ...['cdn','fastly'].map(name=>'https://'+name+'.jsdelivr.net/gh/'+repo+'@'+tag+'/fixed/')];
const files=new URL('../../fixed/',import.meta.url);
const open='#soul-world-open';
const updates='#soul-world-updates';
const answers=[
  ['晨钟敲过，报童把一张新报摊在窗台上。',{op:'begin',city:'alden',race:'race.human',name:'梅拉'}],
  ['面包街的长巷里已经有了炭火的香气。',{op:'move',to:'alden.d.bread_street'}],
  ['炉门一开，伙计把新出炉的面包搁在木架上。',{op:'time',minutes:10}],
];
const modelReply=n=>{
  const [text,...ops]=answers[n-1]??['多余的请求。'];
  return text+'\n\n<world_ops>\n'+JSON.stringify(ops)+'\n</world_ops>';
};

async function importPng(page) {
  const ok=page.locator('dialog[open] .popup-button-ok').last();
  await ok.waitFor();
  await Promise.all([
    page.evaluate(()=>new Promise((resolve,reject)=>{
      const st=window.SillyTavern.getContext();
      const timer=setTimeout(()=>reject(Error('酒馆初始化超时')),30000);
      st.eventSource.once(st.eventTypes.APP_READY,()=>{clearTimeout(timer);resolve();});
    })),
    ok.click(),
  ]);
  const [imported]=await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/characters/import')),
    page.setInputFiles('#character_import_file',cardPath),
  ]);
  assert.ok(imported.ok());
  await page.locator('dialog[open]').getByText('全部导入',{exact:true}).click();
  await selectCard(page,card.name);
  // 正则授权在内嵌书提示上方。只在本临时用户中确认这张卡的正则和脚本。
  await page.locator('dialog[open]').filter({hasText:/此角色含有内置正则|embedded regex/i}).locator('.popup-button-ok').click();
  const [saved]=await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/worldinfo/edit')),
    page.locator('dialog[open]').filter({hasText:'embedded World/Lorebook'}).locator('.popup-button-ok').click(),
  ]);
  assert.ok(saved.ok());
  const {name,data}=saved.request().postDataJSON();
  assert.equal(name,book.name);
  assert.equal(Object.keys(data.entries).length,book.entries.length);
  for(const row of book.entries) assert.equal(data.entries[row.id].content,row.content);
  console.log('已导入 PNG、随卡正则、世界书。');
  const avatar=await page.evaluate(()=>{
    const st=window.SillyTavern.getContext();
    return st.characters[st.characterId].avatar;
  });
  await page.locator('h4').filter({hasText:avatar}).waitFor();
  const [settings]=await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/settings/save') &&
      r.request().postDataJSON().extension_settings?.tavern_helper?.script?.enabled?.characters?.includes(avatar)),
    page.getByText('确认',{exact:true}).filter({visible:true}).last().click(),
  ]);
  assert.ok(settings.ok());
  console.log('已同意随卡脚本并保存助手开关。');
  await page.locator(open).waitFor({timeout:online?180000:30000});
  await page.waitForFunction(name=>document.querySelector('#character_world')?.value===name,book.name);
  const total=await page.evaluate(async name=>{
    const loaded=await window.SillyTavern.getContext().loadWorldInfo(name);
    return Object.keys(loaded.entries).length;
  },book.name);
  assert.equal(total,book.entries.length,'首次导入后世界书应当立即可读');
  assert.equal(await page.locator(open).count(),1);
  assert.equal(await page.locator(updates).count(),1);
  assert.ok((await page.locator(updates).innerText()).includes(tag));
  if(await page.locator('#world_editor_select').isVisible()) await page.click('#WIDrawerIcon');
  console.log('单 PNG 导入成功。内嵌世界书 '+total+' 条原文一致，助手与 '+tag+' 入口均已启用。');
}

async function play(page) {
  page.setDefaultTimeout(30000);
  const errors=[],fixed=[],ports=[];
  let reloaded=false;
  page.on('pageerror',err=>errors.push((err.stack??err.message).slice(0,480)));
  page.on('console',msg=>{
    if(/未能装入城市挂点|城市立体视图不可用/.test(msg.text())) errors.push(msg.text().slice(0,180));
  });
  await page.route(url=>url.port==='47835',route=>{
    ports.push(route.request().method());
    return route.abort();
  });
  if(online) await page.route(api,route=>route.request().method()==='GET'?route.continue():route.abort());
  for(const prefix of prefixes) await page.route(prefix+'**',async route=>{
    const request=route.request();
    const file=request.url().slice(prefix.length).split('?')[0];
    fixed.push(file);
    if(reloaded || request.method()!=='GET' || !/^[a-z0-9][\w.-]*$/i.test(file)) return route.abort();
    if(online) return route.continue();
    const body=await readFile(new URL(file,files));
    await route.fulfill({status:200,body,headers:{'access-control-allow-origin':'*'},
      contentType:file.endsWith('.json')?'application/json':'application/octet-stream'});
  });
  const model=await mockModel(modelReply);
  const map=selector=>page.frameLocator('#soul-world').locator(selector);
  const enter=async rev=>{
    await page.click(open);
    await map('main[data-ready=yes]').waitFor();
    // 启程页会隐藏账本栏。核对实际修订文本，同时要求开局选择表单在屏幕上可见。
    await map('#connection').filter({hasText:new RegExp('酒馆同步.* '+rev+'$')}).waitFor({state:'attached'});
    if(rev===0) await map('.arrival-form').waitFor();
    assert.equal(await page.locator('#soul-world').count(),1);
    assert.ok(await page.locator('#soul-world').evaluate(el=>el.hasAttribute('srcdoc')&&!el.hasAttribute('src')));
  };
  const leave=async()=>{
    await page.click(open);
    await page.locator('#soul-world').waitFor({state:'detached'});
  };
  async function synced(rev) {
    await page.waitForFunction(rev=>{
      const stat=window.TavernHelper?.getVariables({type:'chat'})?.stat_data;
      return stat?._rev===rev && stat._mode==='linked';
    },rev);
    return page.evaluate(()=>window.TavernHelper.getVariables({type:'chat'}).stat_data);
  }
  async function say(words,turn) {
    await page.fill('#send_textarea',words);
    await page.click('#send_but');
    await model.wait(turn);
    await page.locator('body:not([data-generating]) #chat .mes.last_mes .swipe_right').waitFor();
    const stat=await synced(turn);
    assert.equal(model.prompts.length,turn);
    const prompt=model.prompts[turn-1];
    assert.ok(prompt.includes(words),'原生输入应进提示');
    assert.equal(prompt.split('<现场>').length-1,1,'现场提示须恰好出现一次');
    assert.equal(prompt.split('<输出协议>').length-1,1,'输出协议须恰好出现一次');
    assert.ok(!prompt.includes('<%_'),'不能把模板代码送给模型');
    assert.ok((await page.locator('#chat .mes .mes_text').last().innerText()).includes(answers[turn-1][0]));
    return stat;
  }
  try {
    await importPng(page);
    await synced(0);
    assert.ok(fixed.length,'首次导入应下载固定版本');
    const manifest=JSON.parse(await readFile(new URL('manifest.json',files)));
    assert.deepEqual([...new Set(fixed)].sort(),Object.keys(manifest.files).sort());
    if(online) {
      await page.click(updates);
      const dialog=page.locator('#soul-update-dialog');
      await dialog.waitFor({timeout:110000});
      assert.ok((await dialog.innerText()).includes('当前已是最新完整版本 '+tag),await dialog.innerText());
      await dialog.getByRole('button',{name:'知道了'}).click();
      console.log('已从公开网址加载 '+Object.keys(manifest.files).length+' 项固定资源。检查内容更新已确认 '+tag+'。');
    }
    await enter(0);
    await leave();
    assert.equal(model.prompts.length,0);
    await model.connect(page);
    const first=await say('我叫梅拉，人类，从奥尔登出发。',1);
    assert.equal(first.where.city,'alden');
    assert.equal(first.pc.name,'梅拉');
    assert.ok(model.prompts[0].includes('开局 begin'));
    const moved=await say('沿着长巷去面包街。',2);
    assert.equal(moved.where.district,'alden.d.bread_street');
    assert.ok(model.prompts[1].includes('所在：') && !model.prompts[1].includes('旅程尚未开始'));
    console.log('原生聊天两次提交各生成一次。现场与协议各注入一份，开局后抵达面包街。');
    await enter(2);
    assert.match(await map('#site').innerText(),/面包街/);
    await map('#stage[data-render=three]').waitFor();
    const form=map('#ledgerFold .wait-time');
    if(!await form.isVisible()) await map('#ledgerFold summary').click();
    await form.locator('input').fill('30');
    await form.locator('button').click();
    const waited=await synced(3);
    assert.notEqual(waited.time.clock,moved.time.clock);
    assert.equal(model.prompts.length,2);
    assert.match(await page.locator('#chat .mes .mes_text').last().innerText(),/^〔地图〕/);
    await map('#mode').selectOption('tavern');
    await map('#words').fill('我在这里等第一炉面包。');
    const [saved]=await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api/chats/save')&&
        r.request().postData()?.includes('"pageId"')&&r.request().postData()?.includes(answers[2][0])),
      map('#send').click(),
    ]);
    assert.ok(saved.ok());
    const end=await synced(4);
    assert.equal(end.where.district,moved.where.district);
    assert.equal(model.prompts.length,3);
    for(const segment of ['<现场>','<现场参考>','<输出协议>','我在这里等第一炉面包。'])
      assert.equal(model.prompts[2].split(segment).length-1,1,'地图叙述应恰好包含一次 '+segment);
    await leave();
    console.log('三维城市场景已显示。地图等待 30 分钟回写聊天，地图叙述只生成一次。');
    const downloads=fixed.length;
    reloaded=true;
    await reopenCard(page,card.name,/是多久，还是多远/);
    await page.locator(open).waitFor();
    await enter(4);
    const again=await synced(4);
    assert.deepEqual(again,end);
    assert.match(await map('#site').innerText(),/面包街/);
    await leave();
    assert.equal(model.prompts.length,3);
    assert.equal(fixed.length,downloads,'重新打开无需重复下载');
    assert.deepEqual(ports,[],'不能请求旧服务');
    assert.deepEqual(errors,[]);
    console.log('刷新后从浏览器恢复第 4 版存档，未重下资源，未访问旧服务。首次资源请求 '+downloads+' 次，模型为本机固定回包。');
  } catch(error) {
    const status=await page.locator('#soul-download,#soul-paradise-world [role=status]:visible,dialog[open],#toast-container')
      .allTextContents().catch(()=>[]);
    console.error('验收中断',JSON.stringify({status:status.map(line=>line.slice(0,180)),errors,
      fixed,ports,requests:model.prompts.length,segments:model.prompts.map(text=>['<现场>','<输出协议>','<现场参考>'].map(s=>text.split(s).length-1))}));
    throw error;
  } finally {model.close();}
}

await isolated(resolve(host),play);
