import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, type Page } from 'playwright-core';
type Book={entries:Record<string,{uid:number;comment:string;key:readonly string[];content:string;disable:boolean;order:number;selective:boolean}>};

async function checkBook(page: Page, name: string, expected:Book) {
  const actual = await page.evaluate(async name=>{
    const book = await (window as any).TavernHelper.getWorldbook(name);
    return book.map((item:any)=>({
      id:item.uid, name:item.name, enabled:item.enabled, keys:item.strategy.keys,
      type:item.strategy.type, position:item.position.type, order:item.position.order, content:item.content,
    })).sort((a:any,b:any)=>a.id-b.id);
  },name);
  assert.deepEqual(actual,Object.values(expected.entries).map(entry=>({
    id:entry.uid, name:entry.comment, enabled:!entry.disable, keys:entry.key,
    type:'selective', position:'before_character_definition', order:entry.order, content:entry.content,
  })),name);
}

export async function isolated(host:string,run:(page:Page)=>Promise<void>,mode:'helper'|'bare'='helper') {
  const stock = (path:string)=>readFileSync(join(host,path),'utf8');
  const version = JSON.parse(stock('package.json')).version;
  const helper = mode==='helper'?JSON.parse(stock('public/scripts/extensions/third-party/JS-Slash-Runner/manifest.json')).version:undefined;
  assert.equal(version,'1.19.1');
  if (mode==='helper') assert.equal(helper,'4.13.0');
  const listener = createServer().listen(0,'127.0.0.1');
  await once(listener,'listening');
  const address = listener.address();
  assert.ok(address && typeof address !== 'string');
  listener.close();
  const root = mkdtempSync(join(tmpdir(),'soul-tavern-'));
  assert.equal(dirname(resolve(root)),resolve(tmpdir()));
  const config = join(root,'config.yaml');
  const data = join(root,'data');
  const local = 'http://127.0.0.1:' + address.port;
  const defaults=stock('default/config.yaml')
    .replace(/(autoUpdate|autoDownload|enableDownloadableTokenizers|whitelistDockerHosts): true/g,'$1: false');
  writeFileSync(config,mode==='bare'?defaults.replace(/(^extensions:\s*(?:#[^\n]*\s*)?enabled:) true/m,'$1 false'):defaults);
  const proc = spawn(process.execPath,['server.js','--configPath',config,'--dataRoot',data,'--port',String(address.port),
    '--listen','false','--browserLaunchEnabled','false'],{cwd:host,windowsHide:true,
    env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,ComSpec:process.env.ComSpec,
      TEMP:tmpdir(),TMP:tmpdir(),USERPROFILE:root,APPDATA:root,LOCALAPPDATA:root}});
  const closed = once(proc,'close');
  proc.stdout.resume();
  proc.stderr.resume();
  try {
    let ready = false;
    for (let i=0;i<180 && proc.exitCode===null;i++) {
      try { if ((await fetch(local,{signal:AbortSignal.timeout(1200)})).ok) { ready=true;break; } }
      catch { /* 等待本次宿主监听 */ }
      await delay(250);
    }
    assert.ok(ready,'隔离宿主未能启动');
    const browser = await chromium.launch({channel:process.env.SOUL_BROWSER || 'chrome',args:['--enable-unsafe-swiftshader']});
    try {
      console.log('SillyTavern',version,helper?'助手 '+helper:'关闭界面扩展','Chrome',browser.version());
      const page = await browser.newPage({viewport:{width:1380,height:900},locale:'zh-CN',reducedMotion:'reduce'});
      page.setDefaultTimeout(12000);
      await page.route('**/*',route=>{
        const url = new URL(route.request().url());
        return ['127.0.0.1','localhost'].includes(url.hostname) || !url.protocol.startsWith('http') ?
          route.continue() : route.abort();
      });
      await page.goto(local,{waitUntil:'domcontentloaded'});
      await run(page);
    } finally { await browser.close(); }
  } finally {
    if (proc.exitCode===null) proc.kill();
    await closed;
    rmSync(root,{force:true,recursive:true,maxRetries:4});
  }
}

async function importSeparate(page:Page,folder:string,separate:string,entries:Book) {
  await page.click('#WIDrawerIcon');
  const [picker] = await Promise.all([page.waitForEvent('filechooser'),page.click('#world_import_button')]);
  const [importedWorld] = await Promise.all([
    page.waitForResponse(r=>r.url().endsWith('/api/worldinfo/import')),
    picker.setFiles(join(folder,separate + '.json')),
  ]);
  assert.ok(importedWorld.ok());
  assert.equal((await importedWorld.json()).name,separate);
  await page.locator('#world_editor_select option').filter({hasText:separate}).waitFor({state:'attached'});
  await checkBook(page,separate,entries);
  await page.click('#WIDrawerIcon');
}

export async function selectCard(page:Page,displayName:string) {
  const card = page.locator('.character_select').filter({hasText:displayName}).first();
  await card.waitFor({state:'attached'});
  if (!await page.locator('#right-nav-panel').isVisible()) await page.click('#rightNavDrawerIcon');
  if (!await card.isVisible()) await page.click('#rm_button_characters');
  await page.locator('.character_select:visible').filter({hasText:displayName}).first().click();
}

export async function reopenCard(page:Page,displayName:string,greeting:RegExp) {
  await page.reload({waitUntil:'domcontentloaded'});
  const first=page.locator('#chat .mes').first();
  await first.waitFor({timeout:30000});
  if (!await first.getByText(greeting).count()) await selectCard(page,displayName);
  await first.getByText(greeting).first().waitFor();
}

// 首次选卡会先读取尚未导入的内嵌书。只扣住那一次真实的空响应，等写盘成功再送达。
async function delayEmptyBook(page:Page,name:string) {
  let held=false;
  const {promise,resolve:release}=Promise.withResolvers<void>();
  await page.route('**/api/worldinfo/get',async route=>{
    if (held || route.request().postDataJSON().name!==name) return route.fallback();
    const res=await route.fetch();
    if (!Object.keys((await res.json()).entries??{}).length) {
      held=true;
      await promise;
    }
    await route.fulfill({response:res});
  });
  return async()=>{
    release();
    assert.ok(held,'这次没有经过首次选卡的空读');
    await page.waitForFunction(async name=>{
      const st=(window as any).SillyTavern.getContext();
      return !Object.keys((await st.loadWorldInfo(name)).entries).length;
    },name);
  };
}

export async function importCard(page:Page,folder:string,expected:Book,displayName:string,selector:string,greeting:RegExp,filename='天亮只到城门.json',mode:'helper'|'bare'='helper',lateBook=false) {
  const separate=readdirSync(folder).find(name=>name.endsWith('.json') && name!=='天亮只到城门.json')!.slice(0,-5);
  const embedded:string=JSON.parse(readFileSync(join(folder,'天亮只到城门.json'),'utf8')).data.character_book.name;
  const entries:Book = JSON.parse(readFileSync(join(folder,separate+'.json'),'utf8'));
  assert.deepEqual(entries,expected);
  const ok = page.locator('dialog[open] .popup-button-ok').last();
  await ok.waitFor();
  // 首次启动的命名框会先隐藏加载层，世界书等模块此时还没有安装事件监听。
  await Promise.all([
    page.evaluate(()=>new Promise<void>((resolve,reject)=>{
      const st = (window as any).SillyTavern.getContext();
      const timer = setTimeout(()=>reject(new Error('等待酒馆完成初始化超时')),25000);
      st.eventSource.once(st.eventTypes.APP_READY,()=>{clearTimeout(timer);resolve();});
    })),
    ok.click(),
  ]);
  const errors:string[] = [];
  page.on('pageerror',error=>{
    const at=(error.stack??error.message).split('\n').slice(0,5).map(line=>line.slice(0,180)).join('\n');
    console.error(at);
    errors.push(at);
  });
  if (mode==='helper') await importSeparate(page,folder,separate,entries);
  const imported = page.waitForResponse(r=>r.url().endsWith('/api/characters/import'));
  await page.setInputFiles('#character_import_file',join(folder,filename));
  assert.ok((await imported).ok());
  await page.locator('dialog[open]').getByText('全部导入',{exact:true}).click();
  const sendLate=lateBook?await delayEmptyBook(page,embedded):undefined;
  await selectCard(page,displayName);
  const saved = page.waitForResponse(r=>r.url().endsWith('/api/worldinfo/edit'));
  await page.locator('dialog[open]').filter({hasText:'embedded World/Lorebook'}).locator('.popup-button-ok').click();
  const book = await saved;
  assert.ok(book.ok());
  await sendLate?.();
  const body = book.request().postDataJSON();
  assert.equal(body.name,embedded);
  assert.equal(Object.keys(body.data.entries).length,Object.keys(entries.entries).length);
  for (const entry of Object.values(entries.entries)) {
    const row = body.data.entries[entry.uid];
    assert.equal(row.matchWholeWords,false);
    assert.equal(row.selective,entry.selective);
  }
  const button = page.locator(selector);
  if (mode==='helper') {
    await page.locator('h4').filter({hasText:displayName+'.png'}).waitFor();
    // 入口先出现，助手启用记录稍后才写入宿主。立刻刷新会丢失刚勾选的开关。
    const [settings]=await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api/settings/save') &&
        r.request().postDataJSON().extension_settings?.tavern_helper?.script?.enabled?.characters?.includes(displayName+'.png')),
      page.getByText('确认',{exact:true}).filter({visible:true}).last().click(),
    ]);
    assert.ok(settings.ok());
    await button.waitFor();
    assert.equal(await button.count(),1);
  }
  await page.locator('#world_editor_select option').filter({hasText:embedded}).waitFor({state:'attached'});
  const count=()=>page.evaluate(async name=>{
    const loaded=await (window as any).SillyTavern.getContext().loadWorldInfo(name);
    return Object.keys(loaded.entries).length;
  },embedded);
  const seen=await count();
  if (lateBook) assert.equal(seen,0,'应先复现空读');
  if (!seen) {
    if (mode==='helper') await page.getByRole('status').filter({hasText:/见闻.*刷新酒馆/}).waitFor();
    await reopenCard(page,displayName,greeting);
    assert.equal(await count(),Object.keys(entries.entries).length,'刷新后仍未恢复内嵌书');
    if (mode==='helper') {
      await button.waitFor();
    }
    console.log('先读到迟来的空书，整页刷新后恢复全部 '+Object.keys(entries.entries).length+' 条见闻。');
  }
  if (mode==='helper') {
    await checkBook(page,embedded,entries);
    assert.equal(await page.getByRole('status').filter({hasText:/见闻.*刷新酒馆/}).count(),0);
    console.log('世界书两种导入各 '+Object.keys(entries.entries).length+' 条，逐条一致，仅关联内嵌版。主卡入口唯一。');
  } else {
    assert.equal(await page.evaluate(()=>typeof (window as any).TavernHelper),'undefined');
    assert.equal(await button.count(),0);
  }
  await page.waitForFunction(name=>(document.querySelector('#character_world') as HTMLSelectElement)?.value===name,embedded);
  assert.equal(await page.locator('#world_info option:checked').filter({hasText:separate}).count(),0);
  assert.match(await page.innerText('#chat .mes .mes_text'),greeting);
  return {button,errors,ok};
}
