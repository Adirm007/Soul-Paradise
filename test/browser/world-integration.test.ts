import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { packFilename,readContent } from '../../src/world/content-pack.ts';
import { startWorld } from '../../src/world/server.ts';
import { sceneFiles } from '../../web/world/scene-catalog.js';
import { reader } from '../fixtures/world-talk.ts';
import { boardFirst, fareReply, turnBack } from '../fixtures/world-integration-play.ts';
import { mockModel } from '../fixtures/world-model.ts';
import { project } from '../fixtures/world-files.ts';

test('可替换资料在独立端手记、模型、在途重开与票根一致。正式环境工厂按相对路径取件',async t=>{
  const kit=readContent(join(project,'examples','潮尺工坊',packFilename));
  // 资料包扩展的是按种子生成的柜台、车票和物品，保留正式原价与生成地图入口。
  kit.opening.start='generated';
  const mock=await mockModel((n):string=>fareReply(mock.prompts[n-1]!));
  t.after(()=>mock.close());
  const server=await startWorld({file:':memory:',port:0,kit,seed:'排水沟边',model:mock.options});
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--disable-webgl']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:365,height:810},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  const read=async()=>{
    const res=await page.request.post(server.url+'/api',{data:{op:'open',saveId:'solo',branchId:'main'}});
    assert.ok(res.ok());
    return res.json();
  };
  // 浏览器与独立包目录必须对准同一批工厂。此处只读清单和文件响应，不实例化验图台。
  const nested=sceneFiles.filter((f:string)=>f.startsWith('scene-assets/'));
  const texture=nested.find((f:string)=>f.endsWith('.png'));
  const ladder=nested.find((f:string)=>f.endsWith('/B1033/assets.mjs'));
  assert.ok(texture && ladder);
  for(const name of [texture,ladder,'scene-assets/library.js']) {
    const res=await fetch(server.url+'/'+name);
    assert.equal(res.status,200,name);
    assert.match(res.headers.get('content-type')!,name.endsWith('.png')?/^image\/png/:/^text\/javascript/);
    assert.ok((await res.arrayBuffer()).byteLength>0);
  }
  for(const path of ['content/world.json','data-world/content-pack.json','examples/旅程起点.soul','assets.json'])
    assert.equal((await fetch(server.url+'/'+path)).status,404,path);
  const view=reader(page);
  await page.goto(server.url);
  await view.version(0);
  await view.click('#save');
  assert.match(await view.el('#body').innerText(),/潮尺工坊 2/);
  await view.click('#close');
  await view.click('[data-tab=bag]');
  assert.match(await view.el('#detail').innerText(),/蓝蜡线/);
  const seat=await boardFirst(view,read,'model');
  assert.match(mock.prompts[0]!,/"id":"tide-shop","name":"量具店"/);
  await page.reload();
  const receipt=await turnBack(view,read,seat);
  await page.reload();
  await view.version(2);
  assert.deepEqual((await read()).scene.tickets,[receipt]);
  assert.equal(mock.prompts.length,1);
  assert.deepEqual(errors,[]);
});
