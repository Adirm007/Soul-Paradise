import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {valid,limit,mapIndex} from '../fixed.mjs';
import {staticFiles} from '../../src/world/server.ts';
import {card,base,installCard,fromDisk,headers} from './host.mjs';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const bytes=await fromDisk('manifest.json'),m=JSON.parse(bytes);
const nextVersion=m.version.replace(/\d+$/,n=>String(Number(n)+1));
const repo='Adirm007/Soul-Paradise',api='https://api.github.com/repos/'+repo+'/releases/latest';
test('直导 PNG 与固定资源逐一对应',async()=>{
  assert.equal(card.data.character_version,m.version);
  assert.equal(card.data.character_book.entries.length,89);
  assert.equal(card.data.extensions.regex_scripts.length,2);
  assert.equal(card.data.extensions.tavern_helper.scripts.length,1);
  const script=card.data.extensions.tavern_helper.scripts[0].content;
  assert.ok(card.data.description.includes(card.data.character_book.name));
  for(const dep of ['@noble/hashes','fflate']) assert.ok(script.includes(dep+'\n'));
  assert.doesNotMatch(JSON.stringify(card),/Tavern\.cmd|127\.0\.0\.1:47835|<%_|精简引擎/);
  assert.ok(valid(m));
  const packs=Object.keys(m.files).filter(name=>name.startsWith('pack-'));
  assert.ok(packs.length>1);
  for(const changes of [{bytes:0},{bytes:limit+1},{sha256:'0'.repeat(64)},{target:'map/fake.png'}]) {
    const altered=structuredClone(m);
    Object.assign(altered.files[packs[0]],changes);
    assert.ok(!valid(altered));
  }
  const index=mapIndex(true);
  for(const [file,{bytes,sha256}] of Object.entries(m.files)) {
    const data=await fromDisk(file);
    assert.equal(data.length,bytes);assert.equal(sha(data),sha256);
    assert.ok(script.includes(sha256));
    index.add(file,m.files[file],data);
  }
  const expected=staticFiles.filter(k=>/\.(png|css|json|glb|woff2)$/.test(k)).map(k=>k.replace(/^web\/(?:world\/)?/,'map/'));
  assert.deepEqual(Object.keys(index.finish()).sort(),[...expected,'map.html','map/app.js','NOTICE.txt','engine.wasm','engine.js','runtime.js'].sort());
});
test('首启损坏重试、缓存断网、更新校验和手动选择',async t=>{
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  page.setDefaultTimeout(120000);
  const damaged=Object.keys(m.files).find(key=>key.startsWith('pack-'));
  const contacted=[];
  let bad=true,offline=false,latest=bytes,immutable=true,modified=false;
  await page.route('https://**/*',async route=>{
    const url=route.request().url();contacted.push(url);
    if(offline)return route.abort();
    const name=url.split('/').at(-1);
    if(url===api) return route.fulfill({headers,json:{tag_name:'v'+JSON.parse(latest).version,immutable,
      assets:[{name:'manifest.json',digest:'sha256:'+sha(latest),size:latest.length}]}});
    if(url.includes('/fixed/')){
      const body=name==='manifest.json'?latest:bad&&name===damaged?Buffer.from('bad'):
        name==='runtime.js'&&url.includes('v'+nextVersion+'/fixed/')?(modified?Buffer.from('bad'):newCode):await fromDisk(name);
      return route.fulfill({headers,body});
    }
    await route.abort();
  });
  const newCode=Buffer.concat([await fromDisk('runtime.js'),Buffer.from('\n// checked update\n')]);
  const boot=()=>installCard(page,{route:false});
  await installCard(page,{route:false,ready:false});
  await page.locator('#soul-download button').getByText('重试').or(page.getByRole('button',{name:'重试'})).first().waitFor();
  assert.equal(await page.locator('#soul-world-open').count(),0);
  bad=false;await page.getByRole('button',{name:'重试'}).click();
  await page.waitForFunction(()=>window.fixture.scope.stat_data);
  assert.equal(contacted.includes(api),false);
  assert.ok(contacted.includes(base+'engine.js'));
  assert.equal(contacted.filter(url=>url.endsWith('/'+damaged)).length,4);
  for(const key of Object.keys(m.files)) assert.ok(contacted.includes(base+key),key);
  const prompts=await page.evaluate(()=>Object.values(window.prompts).map(p=>p.value).join('\n'));
  assert.ok(prompts.includes('<输出协议>')&&prompts.includes('<现场>'));
  const inspect=async pattern=>{
    await page.click('#soul-world-updates');
    const dialog=page.locator('#soul-update-dialog');
    await dialog.waitFor();
    assert.match(await dialog.innerText(),pattern);
  };
  const ok=()=>page.getByRole('button',{name:'知道了'}).click();
  await inspect(/最新完整版本/);await ok();
  immutable=false;await inspect(/无法|失败/);await ok();immutable=true;
  latest=Buffer.from(JSON.stringify({...m,version:nextVersion,files:{...m.files,
    'runtime.js':{bytes:newCode.length,sha256:sha(newCode)}}}));
  await inspect(/发现完整内容更新/);
  await page.getByRole('button',{name:'暂不更新'}).click();
  assert.ok(!contacted.some(url=>url.includes('v'+nextVersion+'/fixed/runtime.js')));
  modified=true;
  const update=async pattern=>{
    await inspect(/发现完整内容更新/);
    await page.getByRole('button',{name:'下载更新'}).click();
    await page.locator('#soul-update-dialog').filter({hasText:pattern}).waitFor();
    await ok();
  };
  await update(/失败/);
  await boot();
  const checkVersion=async version=>assert.equal(await page.innerText('#soul-world-updates small'),'v'+version);
  await checkVersion(m.version);
  modified=false;await update(/已安装/);
  assert.ok(!contacted.some(url=>url.includes('v'+nextVersion+'/fixed/pack-')),'未改变的分卷应命中本机缓存');
  await checkVersion(m.version);
  offline=true;contacted.length=0;
  await boot();
  assert.deepEqual(contacted,[]);
  await checkVersion(nextVersion);
  await inspect(/失败/);await ok();
});

test('刷新前只保存了原生回复时，重新绑定补写修订且同一回执只入账一次',async t=>{
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await installCard(page);
  await page.evaluate(async()=>{
    window.localCompletion=async()=>'早晨。\n<world_ops>[{"op":"begin","city":"alden","race":"race.human"}]</world_ops>';
    await window.fixture.submit('在奥尔登醒来。');
  });
  await page.waitForFunction(()=>window.fixture.scope.stat_data._rev===1);
  const restore=()=>page.evaluate(()=>{
    const {rows,fire}=window.fixture;
    delete rows.at(-1).swipes_data[0].soulWorld;
    fire('CHAT_CHANGED');
  });
  const recovered=async()=>{
    await page.waitForFunction(()=>window.fixture.rows.at(-1).swipes_data[0].soulWorld?.rev===2 &&
      window.fixture.scope.stat_data._rev===2);
    return page.evaluate(()=>window.fixture.scope.stat_data);
  };
  await page.evaluate(()=>{
    const {rows,user}=window.fixture;
    user('再等一会儿。');
    rows.push({message_id:rows.length,role:'assistant',swipe_id:0,swipes_data:[{}],swipes_info:[{}],
      swipes:['钟声响了。\n<world_ops>[{"op":"time","minutes":30}]</world_ops>']});
  });
  await restore();
  const first=await recovered();
  await restore();
  assert.deepEqual(await recovered(),first);
});
