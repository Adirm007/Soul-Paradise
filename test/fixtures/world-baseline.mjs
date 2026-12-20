// 和 art-review-01 使用相同种子、屏幕与朝向。只走本版入口，按实际可达门与楼梯取景。
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {worldVersion} from '../../src/world/edition.ts';
import {generateMap} from '../../src/world/map.ts';
import {routeTo} from '../../src/roads.ts';
import {library} from '../../src/world/library.ts';

assert.ok(process.argv[2],'需指定本次原图的新目录');
const folder=resolve(process.argv[2]);
const width=Number(process.argv[3]??1920);
assert.ok([1920,1366,390,320].includes(width));
const mobile=width<760;
mkdirSync(folder);
const viewport={width,height:mobile?844:width===1366?800:1080};
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const photos=[],errors=[];
async function visit(seed,route,shots) {
  const host=await startWorld({file:':memory:',port:0,seed});
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,locale:'zh-CN',reducedMotion:'no-preference'});
  const press=selector=>mobile?page.tap(selector):page.click(selector);
  page.on('pageerror',e=>errors.push(e.message));
  try {
    let current;
    async function commit(op,act) {
      const wait=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='POST' &&
        r.request().postDataJSON()?.op===op);
      await act();
      const response=await wait;
      assert.ok(response.ok());
      const s=await response.json();
      if(current) {
        assert.ok(s.result?.ok,s.result?.reason);
        assert.equal(s.state.version,current.state.version+1);
        assert.equal(s.steps.at(-1).actionId,response.request().postDataJSON().actionId);
      }
      current=s;
      await page.waitForSelector('main[data-ready=yes][data-version="'+s.state.version+'"]:not([aria-busy=true])');
      await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]:not([data-moving])');
    }
    await commit('open',()=>page.goto(host.url));
    async function go(exit) {
      await press('[data-tab=route]');
      const choice=page.locator('[data-go="'+exit.id+'"][data-exit="'+exit.exit+'"]');
      if(mobile) await choice.tap();else await choice.click();
      await commit('act',()=>press('#confirm'));
      assert.equal(current.steps.at(-1)?.crossing?.exit,exit.exit);
    }
    if(route!=='street') {
      if(route==='wild') {
        if(!current.state.on) await commit('act',()=>press('#lamp'));
        await go(current.scene.exits.find(e=>e.kind==='boundary'));
      }
      else {
        if(route==='inn' || !(await page.locator('[data-way=down]').count())) {
          const {sites,start}=generateMap(seed,library);
          const rooms=Object.values(sites).filter(s=>s.kind==='room' && (route==='inn' ||
            s.space.decks.some(d=>d.y<0)));
          // 本版独立房门可能在下一条街。逐段走城市路线，再按双向门号点击。
          const names=rooms.filter(r=>r.name.includes('休息室'));
          const goals=new Set((names.length?names:rooms).map(r=>r.id));
          const path=routeTo(sites,start,id=>goals.has(id),id=>sites[id].kind==='town'||goals.has(id));
          assert.ok(path);
          for(const id of path) await go(current.scene.exits.find(e=>e.id===id));
          assert.ok(goals.has(current.scene.here.id));
        }
        if(!current.state.on) await commit('act',()=>press('#lamp'));
        if(route==='stairs') await commit('act',()=>press('[data-way=down]'));
      }
      assert.ok(current.scene.here.lit,seed+' 取景时已经没有照明');
    }
    let turn=0,close=false;
    for(const [name,angle,near=false] of shots) {
      while(turn!==angle) {
        await press('#right');turn=(turn+1)%4;
        await page.waitForSelector('#stage[data-angle="'+turn+'"]');
        await page.waitForTimeout(600);
      }
      if(close!==near) {await press('#near');close=near;await page.waitForTimeout(720);}
      if(!mobile) await page.mouse.move(2,2);
      await page.waitForSelector('#world[data-art-state=ready]:not([data-moving])');
      await page.evaluate(()=>document.fonts.ready);
      const camera=await page.locator('#world').evaluate(async canvas=>{
        const view=await import('/view.js'),api=await import('/scene-assets/library.js');
        const gl=canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
        const {components,sites}=api.mountedScene(canvas);
        return {renderer:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
          canvas:[canvas.width,canvas.height],stage:[canvas.clientWidth,canvas.clientHeight],
          title:document.querySelector('#site').innerText,quality:document.querySelector('#stage').dataset.quality,
          ...view.inspectView(canvas),orders:canvas.dataset.artOrders,cost:JSON.parse(canvas.dataset.artCost),components,sites};
      });
      assert.ok(!camera.moving && camera.actors.every(a=>a.isSprite));
      assert.equal(await page.getAttribute('main','data-version'),String(current.state.version));
      const {frame,space,weather,here,calendar}=current.scene;
      const player=camera.actors.find(a=>a.role==='player');
      assert.ok(player);
      await page.screenshot({path:join(folder,name+'-ui.png')});
      await page.locator('#stage').screenshot({path:join(folder,name+'.png')});
      photos.push({name,seed,route,angle,near,camera,playerHeight:player.displayHeight/camera.stage[1],
        branch:current.branchId,version:current.state.version,ticks:current.state.ticks,steps:current.steps,
        scene:frame.scene,layout:frame.layout,section:frame.section,foot:frame.foot,deck:space.deck?.id,
        weather,source:here.source,calendar});
      console.log(name,seed,camera.title,frame.section,camera.quality,here.source);
    }
  } finally {await page.close();await host.close();}
}
let completed=false;
try {
  await visit('麦芽与黄昏','street',[['street',0],['street-east',1],['market',1,true],['street-north',2],['street-west',3]]);
  if(width===1920) {
    await visit('麦芽与黄昏','inn',[['inn',0],['inn-east',1],['inn-north',2],['inn-west',3]]);
    await visit('麦芽与黄昏','wild',[['ruins',0],['ruins-east',1],['ruins-north',2],['ruins-west',3]]);
    await visit('门后的木梯','stairs',[['stairs',0],['stairs-east',1],['stairs-north',2],['stairs-west',3],['landing',3,true]]);
  }
  await visit('清晨开市','wild',[['forest',0],['forest-east',1],['forest-north',2],['forest-west',3]]);
  assert.deepEqual(errors,[]);
  completed=true;
} finally {
  writeFileSync(join(folder,'sources.json'),JSON.stringify({worldVersion,completed,chrome:browser.version(),viewport,errors,photos},null,2)+'\n',{flag:'wx'});
  await browser.close();
}
