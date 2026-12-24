import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {reader,studio} from './world-talk.ts';
import {mockModel} from './world-model.ts';

const out=resolve(process.argv[2]??'docs/world-draft9');
mkdirSync(out,{recursive:true});
const place={...studio,zones:studio.zones.map(z=>({...z,access:z.way==='up'?'ladder':'straight'}))};
const model=await mockModel(()=>JSON.stringify({place}));
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
try {
  for(const width of [320,390,1280]) {
    const host=await startWorld({port:0,seed:'小巷的蓝布',file:':memory:',model:model.options});
    const p=await browser.newPage({viewport:{width,height:width<760?844:800},locale:'zh-CN',isMobile:width<760,hasTouch:width<760,reducedMotion:'reduce'});
    const errors:string[]=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(13000);
    const {el,turnTo,press,click,choose,ask,version}=reader(p);
    async function shot(label:string) {
      await el('main:not([aria-busy=true])').waitFor();
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await p.mouse.move(1,1);
      await p.screenshot({path:join(out,label+'-'+width+'.jpg'),quality:92});
    }
    try {
      await p.goto(host.url);await version(0);
      await click('[data-tab=world]');
      for(const id of ['field','people','town','faith','travel','story']) {
        await click('[data-chapter='+id+']');
        if(width===1280 || id==='people') await shot(id);
      }
      await click('[data-tab=here]');
      await choose('model');await ask('去染布坊。直爬梯上晾布间，直跑楼梯下染料库。');
      await click('#offer');await click('#confirm');await version(1);
      await click('#lamp');await version(2);
      await turnTo('route');await press(el('[data-go]').filter({hasText:studio.name}));await click('#confirm');await version(3);
      await click('[data-tab=route]');
      await click('[data-hatch]');await click('#confirm');await version(4);
      assert.equal(await el('[data-way=up]').count(),0);
      await click('[data-tab=route]');await click('[data-hatch]');await click('#confirm');await version(5);
      await click('[data-way=up]');await version(6);
      assert.equal(await el('#site').innerText(),'晾布间');
      await shot('ladder-exit');
      await click('[data-way=down]');await version(7);
      await click('[data-way=down]');await version(8);
      assert.equal(await el('#site').innerText(),'染料库');
      await click('[data-way=up]');await version(9);
      assert.equal(await el('#site').innerText(),studio.name);
      const foot=await el('#stage').getAttribute('data-foot');
      for(let i=0;i<4;i++){
        await shot('passage-'+i);await click('#right');
        assert.equal(await el('#stage').getAttribute('data-foot'),foot);
      }
      await p.reload();await version(9);
      assert.equal(await el('#stage').getAttribute('data-foot'),foot);
      assert.deepEqual(errors,[]);
      console.log(width,'手册、地门、两种通路往返、四向转镜和重开通过');
    } finally {await p.close();await host.close();}
  }
} finally {await browser.close();await model.close();}
