import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';
import { avatarKeys,characterFiles } from '../../web/world/characters/catalog.js';
import { staticFiles } from '../../src/world/server.ts';
import { cityHooks, cityManifest, atlas } from '../../src/world/cities/registry.ts';
import { worldRegistry } from '../../src/world/components.ts';
import { sceneKits } from '../../web/world/scene-catalog.js';
import { checkedHd2dAssets } from '../../test/fixtures/hd2d-assets.ts';
import { installCard, origin, base, manifest } from './host.mjs';

// 直接从已安装的卡内地图取资源。只用源码清单作对照，不把测试目录挂给网页。
async function inspectResources(frame) {
  const images=await Promise.all(staticFiles.filter(file=>file.endsWith('.png')).map(async file=>{
    const image=await readFile(new URL('../../'+file,import.meta.url));
    return {path:file.replace(/^web\/(?:world\/)?/,'/'),bytes:image.length,
      width:image.readUInt32BE(16),height:image.readUInt32BE(20),sha:createHash('sha256').update(image).digest('hex')};
  }));
  const models=staticFiles.filter(file=>file.endsWith('.glb')).map(file=>file.slice('web/world'.length));
  assert.equal(characterFiles.length,84);
  const {models:registered,hashes}=checkedHd2dAssets();
  assert.deepEqual([...models].sort(),registered.map(file=>file.slice('web/world'.length)).sort());
  assert.ok(Object.keys(manifest.files).filter(key=>key.startsWith('pack-')).length>1);
  const expectedAssets=Object.fromEntries([...hashes].map(([key,sha])=>[key.slice('web/world'.length),sha]));
  const kits=Object.values(sceneKits).map(kit=>'/'+kit.entry);
  const result=await frame.evaluate(async({images,kits,models,expectedAssets})=>{
    const map=globalThis.__soulMap;
    const {cities}=await map.request({op:'cities'});
    const hooks={};
    const listed=[];
    for(const kit of ['arch','interior','nature','street']) {
      const root='/scene-assets/models/'+kit+'/';
      for(const asset of Object.values(map.resource(root+'manifest.json').assets))
        for(const item of [asset,asset.lod1].filter(Boolean)) {
          if(expectedAssets[root+item.file]!==item.sha256) throw Error('包内模型清单不符 '+item.file);
          listed.push(root+item.file);
        }
    }
    if(JSON.stringify(listed.sort())!==JSON.stringify([...models].sort())) throw Error('包内模型集合不符');
    const textureRoot='/scene-assets/textures/',atlas=map.resource(textureRoot+'manifest.json');
    const textures=Object.values(atlas.shared);
    for(const group of [atlas.materials,atlas.extras]) for(const material of Object.values(group))
      for(const channel of ['albedo','normal','orm','emissive']) if(material[channel])
        textures.push({file:material[channel],sha256:material.sha256[channel]});
    for(const {file,sha256} of textures)
      if(expectedAssets[textureRoot+file]!==sha256) throw Error('包内纹理清单不符 '+file);
    if(JSON.stringify(textures.map(t=>textureRoot+t.file).sort())!==JSON.stringify(Object.keys(expectedAssets).filter(k=>k.startsWith(textureRoot)).sort()))
      throw Error('包内纹理集合不符');
    for(const path of models) {
      const data=new DataView(map.resource(path,expectedAssets[path]));
      if(data.getUint32(0)!==0x676c5446 || data.getUint32(8,true)!==data.byteLength) throw Error('模型错误 '+path);
    }
    for(const city of cities) {
      const art=await map.load(city.module),rows=map.hooks(city.hooksUrl);
      if(art.cityId!==city.id || typeof art.buildHook!=='function') throw Error('城市模块缺失 '+city.id);
      hooks[city.id]=rows.map(r=>r.id).sort();
      const registered=Object.entries(art.hooks).filter(([,h])=>typeof h.build==='function').map(([id])=>id).sort();
      if(JSON.stringify(hooks[city.id])!==JSON.stringify(registered)) throw Error('城市挂点不一致 '+city.id);
    }
    for(const entry of kits) {
      const kit=await map.load(entry);
      if(!Object.keys(kit).length) throw Error('空的组件入口 '+entry);
    }
    // 分批解码，不把所有纹理的展开像素一直留在显存中。
    for(let i=0;i<images.length;i+=8) await Promise.all(images.slice(i,i+8).map(async row=>{
      const image=new Image();
      image.src=map.asset(row.path);
      if(!image.src.startsWith('blob:')) throw Error('贴图未从内容包加载 '+row.path);
      const [content]=await Promise.all([fetch(image.src).then(r=>r.arrayBuffer()),image.decode()]);
      if(content.byteLength!==row.bytes || image.naturalWidth!==row.width || image.naturalHeight!==row.height)
        throw Error('图片尺寸或长度不符 '+row.path);
      if(crypto.subtle) {
        const digest=await crypto.subtle.digest('SHA-256',content);
        const sha=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
        if(sha!==row.sha) throw Error('贴图摘要不符 '+row.path);
      }
    }));
    return {hooks,signed:!!crypto.subtle};
  },{images,kits,models,expectedAssets});
  const expected=Object.fromEntries(cityManifest.cities.map(({id})=>[id,cityHooks(atlas(worldRegistry(),id)).sort()]));
  assert.deepEqual(result.hooks,expected);
  console.log('包内资源', {cities:Object.keys(expected).length,hooks:Object.values(expected).flat().length,
    kitModules:kits.length,decodedPng:images.length,sha256:result.signed});
}

async function start(page,id,wild) {
  await installCard(page,{title:'主卡内置地图验收 · '+(wild?'野地':id)});
  await page.click('#soul-world-open');
  const map=page.frameLocator('#soul-world');
  await map.locator('main[data-ready=yes] .arrival-form').waitFor();
  const frame=await (await page.locator('#soul-world').elementHandle()).contentFrame();
  assert.equal(frame.url(),'about:srcdoc');
  const form=frame.locator('.arrival-form');
  assert.equal(await frame.locator('#origins [data-origin]').count(),cityManifest.cities.length);
  await frame.locator('#origins [data-origin="'+id+'"]').click();
  assert.equal(await form.locator('[name=city]').inputValue(),id);
  if(id===cityManifest.cities[0].id&&!wild) {
    const portraits=form.locator('.avatar-picker img');
    assert.equal(await portraits.count(),6);
    await portraits.evaluateAll(icons=>Promise.all(icons.map(img=>img.decode())));
    for(const key of avatarKeys) {
      await form.locator('button[data-avatar="'+key+'"]').click();
      const img=frame.locator('#origins .arrival-likeness[data-avatar="'+key+'"] img');
      assert.match(await img.getAttribute('src'),/^blob:/);
      await img.evaluate(el=>el.decode());
      assert.equal(await form.locator('.traveler-turns canvas[data-art="'+key+'"]').count(),4);
    }
  }
  if(wild) await form.locator('[name=start]').selectOption('wild');
  await form.locator('button[type=submit]').click();
  await frame.locator('main[data-version="1"][data-ready=yes]:not([aria-busy=true])').waitFor();
  await page.waitForFunction(()=>window.fixture.scope.stat_data?._rev===1);
  const {stat,mark}=await page.evaluate(()=>{
    const {scope,rows}=window.fixture,last=rows.at(-1);
    return {stat:scope.stat_data,mark:last.swipes_data[last.swipe_id]?.soulWorld};
  });
  assert.equal(mark?.source,'map');
  assert.equal(mark.rev,stat._rev);
  assert.equal(stat._mode,'linked');
  if(wild) {
    assert.equal(stat.where.zone,'wild');
    const canvas=frame.locator('#stage[data-render=three] #world[data-art-state=ready]');
    await canvas.waitFor();
    const art=await canvas.evaluate(n=>({errors:n.dataset.artErrors,kits:n.dataset.artKits,cost:JSON.parse(n.dataset.artCost)}));
    assert.equal(art.errors,'');
    assert.ok(art.cost.triangles>0);
    console.log('野地',art.kits,art.cost.triangles);
  } else {
    assert.equal(stat.where.city,id);
    const canvas=frame.locator('#stage[data-render=three][data-scene="'+id+'"] #cityView[data-hooks][data-art-cost]');
    await canvas.waitFor();
    const art=await canvas.evaluate(n=>({block:n.dataset.block,hooks:n.dataset.hooks.split(' '),cost:JSON.parse(n.dataset.artCost)}));
    const expected=cityHooks(atlas(worldRegistry(),id));
    assert.equal(art.block,stat.where.district);
    assert.ok(art.hooks.length>0 && art.hooks.every(hook=>expected.includes(hook)));
    assert.ok(art.cost.triangles>0);
    console.log(id,art.block,art.hooks.length,'个入画挂点',art.cost.triangles,'个三角形');
  }
  return frame;
}

test('实物主卡 · 八城与野地逐次启程，包内组件、挂点、图集与酒馆同步',async t=>{
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1366,height:850},reducedMotion:'reduce'});
  // installCard 的页面路由只投递宿主和固定文件。其余网络请求一律阻止并报告。
  await context.route(/^https?:/,route=>route.abort());
  const ids=cityManifest.cities.map(c=>c.id);
  assert.equal(ids.length,8);
  for(let index=0;index<=ids.length;index++) {
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(120000);
    page.on('pageerror',e=>errors.push(e.stack??e.message));
    page.on('console',m=>{
      if(m.type()==='error'||m.type()==='warning'&&/立体地图|未能装入城市|场景资源未能载入|场景采用简化件|道具图集|城市立体视图|HD-2D 套件采用回退|WebGL: INVALID/.test(m.text()))
        errors.push(m.text().slice(0,320));
    });
    page.on('request',r=>{
      if(/^https?:/.test(r.url()) && r.url()!==origin && !r.url().startsWith(base)) errors.push('地图意外联网 '+r.url());
    });
    try {
      const frame=await start(page,ids[index]??ids[0],index===ids.length);
      if(!index) {
        await inspectResources(frame);
        // 同一个事件轮次里提交并立即返回。聊天回执必须先于地图销毁落定。
        await frame.waitForSelector('main:not([aria-busy=true])');
        await frame.evaluate(()=>{
          document.querySelector('#ledgerFold .wait-time').requestSubmit();
          if(document.querySelector('main').getAttribute('aria-busy')!=='true') throw Error('没有提交等待操作');
          parent.document.querySelector('#soul-world-open').click();
        });
      } else await page.click('#soul-world-open');
      await page.locator('#soul-world').waitFor({state:'detached'});
      if(!index) assert.deepEqual(await page.evaluate(()=>{
        const {scope,rows}=window.fixture;
        return [scope.stat_data._rev,rows.at(-1).swipes_data[0].soulWorld.rev];
      }),[2,2]);
      assert.deepEqual(errors,[]);
    } catch(error) {
      console.error('地图验收失败',ids[index]??'wild',errors,await page.evaluate(()=>({
        ui:document.querySelector('#soul-paradise-world')?.innerText.slice(0,320),
        site:document.querySelector('#soul-world')?.contentDocument?.getElementById('site')?.textContent,
        notice:document.querySelector('#soul-world')?.contentDocument?.getElementById('message')?.textContent,
      })).catch(()=>null));
      throw error;
    } finally {await page.close();}
  }
});
