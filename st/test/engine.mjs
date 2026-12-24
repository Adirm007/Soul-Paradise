// 从正式发行文件启动两个隔离标签页，拦截全部请求。无需 Node 服务、模型或个人酒馆。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { worldRegistry } from '../../src/world/components.ts';
import { edition } from '../../src/world/game.ts';
import { library } from '../../src/world/library.ts';
import { renderSegments } from '../../src/world/narrative-sync.ts';

const origin='http://soul-engine.invalid/';
const chatKey='st_'+'ab'.repeat(32);
const get={op:'link.stat',chatKey};
const ref={saveId:chatKey,branchId:'main'};
const request=(page,input)=>page.evaluate(data=>window.game.request(data).catch(error=>{
  if (error.cause) throw Error(error.message+' '+(error.cause.stack??error.cause));
  throw error;
}),input);

async function boot(page) {
  await page.goto(origin);
  return page.evaluate(async()=>{
    const [script,wasm]=await Promise.all(['engine.js','engine.wasm'].map(async file=>(await fetch(file)).arrayBuffer()));
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    try {
      window.api=(await import(url)).default;
      window.game=await api.openEngine(new Uint8Array(wasm));
      return {contentId:api.contentId,libraryId:game.libraryId,
        lore:Object.keys(api.loadLoreBook().entries).length};
    } catch (error) {
      throw Error(error.stack+' '+(error.cause?.stack??''));
    } finally {URL.revokeObjectURL(url);}
  });
}

test('固定版浏览器引擎 · SQLite 持久化、聊天地图共账、分支、并发、写失败保护',async t=>{
  const [script,wasm]=await Promise.all(['engine.js','engine.wasm'].map(file=>readFile(new URL('../../fixed/'+file,import.meta.url))));
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  t.after(()=>browser.close());
  const context=await browser.newContext({serviceWorkers:'block'});
  const surprises=[];
  await context.route('**/*',route=>{
    const url=route.request().url();
    if (url===origin) return route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'});
    if (url===origin+'engine.js') return route.fulfill({body:script});
    if (url===origin+'engine.wasm') return route.fulfill({body:wasm});
    surprises.push(url);
    return route.abort();
  });
  const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
  for (const page of [a,b]) page.on('pageerror',error=>surprises.push(error.message));
  const [one,two]=await Promise.all([boot(a),boot(b)]);
  assert.deepEqual(one,two);
  assert.match(one.libraryId,/^[a-f0-9]{32}$/);
  assert.equal(one.contentId,edition(library));
  assert.equal(one.lore,89);
  const {cities}=await request(a,{op:'cities'});
  assert.equal(cities.length,8);
  assert.equal((await request(a,get)).rev,0);
  const begin={...get,op:'ingest',baseRev:0,messageId:1,swipeId:0,
    ops:[{op:'begin',city:'alden',race:'race.human'}],prose:'街角的夜灯熄灭了。'};
  const arrival=await request(a,begin);
  assert.equal(arrival.rev,1);
  assert.equal(arrival.statData.where.city,'alden');
  const segments=await a.evaluate(stat=>api.renderSegments(stat,{mode:'linked'}),arrival.statData);
  assert.ok(segments.length);
  assert.deepEqual(segments,renderSegments(arrival.statData,{mode:'linked'}));
  assert.equal((await request(b,begin)).rev,1);
  const map=await request(b,{op:'open',...ref});
  assert.equal(map.rev,1);
  assert.equal(map.cityScene.districtLayout.id,map.cityScene.district);
  assert.ok(map.cityScene.districtLayout.bands.length>=3);
  assert.ok(map.cityScene.districtLayout.lots.some(lot=>lot.door));
  assert.ok(map.cityScene.cityOverview.outline[map.cityScene.district].length>=3);
  assert.equal(map.cityScene.name,cities.find(city=>city.id===arrival.statData.where.city).name);
  assert.deepEqual(map.statData,arrival.statData);
  // 13 份深度定义由 esbuild 沿 JSON import 打入引擎，逐桶核对内容，不能只核对桶名。
  const source=Object.fromEntries(Object.entries(worldRegistry().depth).map(([id,rows])=>[id,[...rows.values()]]));
  assert.deepEqual(map.depthView.catalog,JSON.parse(JSON.stringify(source)));
  assert.deepEqual(Object.keys(map.depthView.panels).sort(),['character','commissions','delve','enterprise','forge','retinue']);
  const {op:depthOp,detail}=map.depthView.panels.character.find(e=>e.op.op==='train');
  const quote=await request(b,{op:'depthPreview',...ref,expectedVersion:map.state.version,depthOp});
  assert.equal(quote.detail,detail);
  assert.equal((await request(b,get)).rev,1);
  const act={op:'act',...ref,expectedVersion:map.state.version,
    action:{type:'world_op',op:{op:'give',who:arrival.statData.present[0].id,amount:100}}};
  const [first,second]=await Promise.all([a,b].map(async (page,i)=>{
    try {return (await request(page,{...act,actionId:'gift_'+i})).result;}
    catch (error) {assert.match(error.message,/stale_version/);return {ok:false,reason:'stale_version'};}
  }));
  assert.equal([first,second].filter(item=>item.ok).length,1);
  assert.equal((first.ok?second:first).reason,'stale_version');
  const paid=await request(a,get);
  assert.equal(paid.rev,2);
  assert.equal(paid.statData.pack.zhan,arrival.statData.pack.zhan-100);

  // 只在这个标签页模拟一次配额错误。事务失败时本页和另一页都应停在前一笔。
  const failure=await b.evaluate(async input=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value,key) {
      if (key==='head') throw new DOMException('额度已满','QuotaExceededError');
      return put.call(this,value,key);
    };
    try {await game.request(input);}
    catch (error) {return error.message;}
    finally {IDBObjectStore.prototype.put=put;}
  },{...act,expectedVersion:paid.version,actionId:'failed'});
  assert.equal(failure,'storage_full');
  for (const page of [a,b]) assert.deepEqual(await request(page,get),paid);
  const rolled=await request(b,{op:'checkout',chatKey,rev:1});
  assert.deepEqual(rolled.statData,arrival.statData);
  const other=await request(a,{...begin,baseRev:1,messageId:3,ops:[{op:'light',on:true}]});
  assert.equal(other.rev,3);
  assert.notEqual(other.branchId,paid.branchId);
  assert.equal(other.statData.pack.zhan,arrival.statData.pack.zhan);
  assert.equal(other.statData.pack.lamp.lit,true);
  assert.deepEqual(await boot(a),one);
  assert.deepEqual(await request(a,get),other);
  assert.deepEqual((await request(a,{op:'checkout',chatKey,rev:paid.rev})).statData,paid.statData);
  assert.equal((await request(a,{...get,chatKey:'st_'+'bc'.repeat(32)})).rev,0);
  assert.deepEqual((await request(b,get)).statData,paid.statData);
  const guest=await b.evaluate(async input=>{
    const canvas=document.createElement('canvas');
    const portrait=canvas.toDataURL('image/png').split(',')[1];
    return (await game.request({...input,draft:{name:'黎安'},images:{portrait}})).source.images.portrait;
  },{...ref,op:'guestPreview',expectedVersion:paid.version});
  assert.match(guest,/^iVBORw0KGgo/);
  const tell={op:'tell',...ref,expectedVersion:paid.version,mode:'tavern',requestId:'tavern_1',prompt:'等一小会儿。'};
  const pending=await request(a,tell);
  assert.ok(pending.prompt.includes('world_ops'));
  const finish={...tell,op:'finish',text:'一盏夜灯慢慢熄灭。\n<world_ops>[{"op":"time","minutes":30}]</world_ops>'};
  const story=await request(a,finish);
  assert.equal(story.page.requests,1);
  assert.equal(story.page.mode,'tavern');
  assert.ok(story.page.verdicts[0].ok);
  assert.equal((await request(b,finish)).rev,story.rev);
  assert.deepEqual((await request(b,get)).statData,story.statData);
  await a.evaluate(()=>game.close());
  await assert.rejects(request(a,get),/engine_closed/);
  await b.evaluate(()=>game.close());
  // 内容换版后首次打开得到一份空账本，同一段聊天可以立刻开新档。
  const replaceEdition=(page,contentId)=>page.evaluate(id=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('soul-paradise-world');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction('sqlite','readwrite');
      const store=tx.objectStore('sqlite'),head=store.get('head');
      head.onsuccess=()=>store.put({...head.result,contentId:id},'head');
      tx.onabort=()=>reject(tx.error);
      tx.oncomplete=()=>{db.close();resolve();};
    };
  }),contentId);
  await replaceEdition(a,'old_content');
  const fresh=await boot(a);
  assert.equal(fresh.contentId,one.contentId);
  assert.notEqual(fresh.libraryId,one.libraryId);
  const opened=await request(a,{op:'open',...ref});
  assert.equal(opened.state.version,0);
  const begun=await request(a,{op:'act',...ref,expectedVersion:0,actionId:'fresh_begin',
    action:{type:'world_op',op:{op:'begin',city:'alden',race:'race.human'}}});
  assert.ok(begun.result.ok);
  // 随后打开的窗口接着读这一份，不会再清一次。
  assert.deepEqual(await boot(b),fresh);
  assert.equal((await request(b,{op:'open',...ref})).state.version,1);
  await b.evaluate(()=>game.close());
  await a.evaluate(()=>game.close());
  assert.deepEqual(surprises,[]);
});
