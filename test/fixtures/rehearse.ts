import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { startGame } from '../../src/server.ts';
import { seed } from './first-light.ts';
import { onTheRoad } from './road.ts';

type Options = { text: boolean; output?: string; launch?: typeof startGame };

// 独立端请求基准。只在回环地址收模拟补全，不读真实模型配置和玩家目录。
export async function rehearse({ text, output, launch = startGame }: Options) {
  const folder = mkdtempSync(join(tmpdir(), 'soul-rehearse-'));
  const file = join(folder,'game.sqlite');
  const prompts: string[] = [];
  const mock = createServer(async (req, res) => {
    let raw = '';
    req.setEncoding('utf8');
    for await (const chunk of req) raw += chunk;
    const data = JSON.parse(raw);
    prompts.push(data.messages[0].content);
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({ choices:[{message:{content:'“自己的影子。”他笑起来，鞋尖往西挪了半寸。'}}],
      usage:{ total_tokens:123 } }));
  });
  const browser = await chromium.launch({ channel:process.env.SOUL_BROWSER || 'chrome', args:['--enable-precise-memory-info'] });
  let server: Awaited<ReturnType<typeof startGame>> | undefined;
  try {
    mock.listen(0,'127.0.0.1');
    await once(mock,'listening');
    const address = mock.address();
    assert.ok(address && typeof address === 'object');
    const model = {url:'http://127.0.0.1:' + address.port + '/chat/completions',model:'local-fixture'};
    server = await launch({file,port:0,seed,...(text ? {model} : {})});
    const page = await browser.newPage({
      viewport: text ? {width:390,height:844} : {width:1280,height:720},
      isMobile:text, hasTouch:text, reducedMotion:'reduce',
    });
    const errors: string[] = [];
    const calls: Record<string, number> = {};
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type()==='error') errors.push(message.text()); });
    page.on('request', request => {
      if (request.method() !== 'POST') return;
      const {op,mode} = request.postDataJSON();
      const key = op === 'tell' ? 'tell_' + mode : op;
      calls[key] = (calls[key] ?? 0) + 1;
    });
    await page.addInitScript(() => {
      // 从首次载入到三维食堂标记首帧，从进空屋那笔 fetch 起算到场景绘完。
      const seen = new Set<string>();
      new MutationObserver(() => {
        const scene = document.querySelector<HTMLElement>('#world[data-scene]:not([hidden])')?.dataset.scene;
        if (!scene || !['kitchen','room'].includes(scene) || seen.has(scene)) return;
        seen.add(scene);
        const last = performance.getEntriesByName(location.origin + '/api').at(-1);
        const from = scene === 'kitchen' ? 0 : last!.startTime;
        performance.measure(scene, {start:from, end:performance.now()});
      }).observe(document.documentElement ?? document, { subtree:true, attributes:true, attributeFilter:['data-scene'] });
    });
    const label = text ? 'touch' : 'desktop';
    const samples: Record<string, { jsHeapBytes:number; nodeRssBytes:number; saveBytes:number }> = {};
    const times: Record<string,number> = {};
    const frame = async (name:string) => {
      const result = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
        const memory = (performance as Performance & {memory:{usedJSHeapSize:number}}).memory;
        const wide = ['html','header','#modal[open]','#routeBook','#content','#moves'].filter(s => {
          const el = document.querySelector(s);
          return el && el.scrollWidth > el.clientWidth + 1;
        });
        return { wide, heap:memory.usedJSHeapSize,
          times:performance.getEntriesByType('measure').map(({name,duration}) => ({name,duration})) };
      });
      assert.deepEqual(result.wide, [], name + ' 横向溢出');
      for (const mark of result.times) times[mark.name] = Math.round(mark.duration * 10) / 10;
      samples[name] = { jsHeapBytes:result.heap, nodeRssBytes:process.memoryUsage().rss, saveBytes:statSync(file).size };
      if (!output) return;
      if (text && ['pursuit','sunrise','echo','room'].includes(name)) await page.evaluate(() => scrollTo(0,0));
      // 模拟触屏的原生点按高亮仍会停留数帧。计时和断言都已完成，再留出淡出时间。
      if (text) await page.waitForTimeout(350);
      await page.mouse.move(1,1);
      await page.screenshot({path:join(output,label + '-' + name + '.jpg'), type:'jpeg', quality:93});
    };
    await page.goto(server.url);
    await page.waitForSelector('#world[data-scene=kitchen]');
    await frame('start');
    const { original, branch } = await onTheRoad(page, { text, model:text, frame });
    assert.equal(prompts.length, text ? 1 : 0);
    if (text) {
      assert.match(prompts[0]!, /东桥旧街.*第一眼看见了什么/s);
      assert.equal(original.pages.at(-1).tokens, 123);
    }
    assert.deepEqual(errors, []);
    assert.equal(calls.act, 33);
    assert.equal(calls.fork, 1);
    assert.equal(calls.tell_local, text ? 5 : 6);
    await frame('reopened');
    return { label, browser:browser.version(), node:process.version, seed, completions:prompts.length,
      kitchenMs:times.kitchen!, roomMs:times.room!, steps:[original.state.version,branch.state.version], calls, samples };
  } finally {
    await browser.close();
    if (server) await server.close();
    mock.close();
    mock.closeAllConnections();
    rmSync(folder,{recursive:true,force:true});
  }
}

if (import.meta.main) {
  const output = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(),'soul-trip-'));
  mkdirSync(output,{recursive:true});
  console.log(output);
  const runs = [];
  for (const text of [false,true]) {
    const run = await rehearse({text,output});
    console.log(run);
    runs.push(run);
  }
  writeFileSync(join(output,'measurements.json'), JSON.stringify(runs,null,2)+'\n');
}
