// 用真实的增建、确认、进门和上下楼检查独立内景梯井。补全只在本机返回结构化提案。
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {reader,studio,askStudio} from './world-talk.ts';
import {mockModel} from './world-model.ts';
import {filmPage} from './world-film.ts';
import {worldVersion} from '../../src/world/edition.ts';

const [dest,seed,down='stairs']=process.argv.slice(2);
assert.ok(seed && dest && ['stairs','straight'].includes(down));
mkdirSync(dest);
const place={...studio,zones:studio.zones.map(z=>({...z,access:z.way==='up'?'ladder':down}))};
const model=await mockModel(()=>JSON.stringify({place}));
const host=await startWorld({port:0,seed,file:':memory:',model:model.options});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const report={seed,down,worldVersion,browser:browser.version(),actions:[],shots:[],errors:[]};
try {
  const page=await browser.newPage({viewport:{width:1280,height:800},locale:'zh-CN',reducedMotion:'reduce'});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{
    if(r.url().endsWith('/api') && r.postDataJSON()?.op==='act') {
      const {expectedVersion,action}=r.postDataJSON();
      report.actions.push({expectedVersion,type:action.type});
    }
  });
  const v=reader(page);
  await filmPage(page,{name:'异种梯井四向、晾布间和地下室折返 · '+seed},[1,6],'shaft','standalone-mock-model',seed);
  await page.goto(host.url);
  await v.version(0);await v.choose('model');await v.ask(askStudio);
  await v.click('#offer');await v.click('#confirm');await v.version(1);
  await v.click('#lamp');await v.version(2);
  await v.el('[data-go]').filter({hasText:studio.name}).click();await v.click('#confirm');await v.version(3);
  async function series(title) {
    for(let i=0;i<4;i++){
      const canvas=page.locator('#stage[data-render=three][data-angle="'+i+'"] #world[data-art-state=ready]:not([data-moving])');
      await canvas.waitFor();
      const state=await canvas.evaluate(c=>{
        const {layout,foot,section}=c.parentElement.dataset;
        return {layout,foot,section,cutaway:c.dataset.cutaway,cost:JSON.parse(c.dataset.artCost)};
      });
      const file=title+'-'+i+'.png';
      await page.screenshot({path:join(dest,file)});
      report.shots.push({file,...state});
      await v.click('#right');
    }
  }
  await series('entry');
  await v.click('[data-way=up]');await v.version(4);await series('loft');
  await v.click('[data-way=down]');await v.version(5);
  await v.click('[data-way=down]');await v.version(6);await series('cellar');
  await v.click('[data-way=up]');await v.version(7);
  await page.waitForSelector('#world[data-art-state=ready]:not([data-moving])');
  assert.deepEqual(report.errors,[]);
  assert.equal(report.shots.length,12);
  assert.equal(report.actions.length,7);
  report.completed=true;
  await page.close();
  console.log(seed,down,report.shots.length,'幅',report.actions.length,'步');
} finally {
  await browser.close();await host.close();await model.close();
  writeFileSync(join(dest,'shaft.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
