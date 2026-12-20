// M10.14h 角色取景。换开局居民资料，沿用正式地图、排位、天气、视角和点选规则。
// 第一组同场看五种体型。截完原图再开名册。盲认与编号命中分列，不能由程序替人判断辨识度。
import {strict as assert} from 'node:assert';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,relative,resolve,sep} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {worldVersion} from '../../src/world/edition.ts';
import {validateLibrary} from '../../src/world/library.ts';
import {residents} from '../../web/world/characters/catalog.js';
import {weatherKit} from './world-weather.ts';
import {filmPage} from './world-film.ts';

const [destination,seed='月白谷-霜衣']=process.argv.slice(2);
assert.ok(destination,'需要新的取景目录');
const out=resolve(destination),rel=relative(resolve('docs/world-draft12'),out);
assert.ok(rel==='..'||rel.startsWith('..'+sep)||resolve(rel)===rel);
mkdirSync(out);
const pinned=['granny','fisher','florist','adventurer','smith','child'];
const keys=pinned.concat(residents.map(p=>p.key).filter(k=>!pinned.includes(k)));
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const viewport={width:1366,height:800},shots=[],groups=[],errors=[];
const seen=new Set(),selected=new Set();
let completed=false;
try {
  for(let offset=0;offset<keys.length;offset+=6) {
    const kit=weatherKit('rain',96);
    const cast=kit.campaign.residents;
    assert.equal(cast.length,6);
    for(const [i,row] of cast.entries()) {
      const art=keys[(offset+i)%keys.length],profile=residents.find(p=>p.key===art);
      Object.assign(row,{role:profile.role,art,work:'在街口等候交班'});
    }
    validateLibrary(kit);
    const host=await startWorld({file:':memory:',port:0,kit,seed});
    const page=await browser.newPage({locale:'zh-CN',viewport,reducedMotion:'no-preference'});
    const n=groups.length+1;
    page.on('pageerror',e=>errors.push(e.message));
    try {
      if(!offset) await filmPage(page,{name:'雨中同屏六人，四向停稳，按本人图形点开名册'},[6],
        'portraits','standalone-replacement',seed);
      const request=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON()?.op==='open');
      await page.goto(host.url);
      const first=await (await request).json();
      const {scene,state,content}=first;
      assert.equal(scene.weather.kind,'rain');
      assert.equal(state.version,0);
      const group={seed,n,content,version:state.version,ticks:state.ticks,weather:scene.weather,foot:scene.frame.foot,
        branch:first.branchId,section:scene.frame.section,layout:scene.frame.layout,
        register:scene.party.map(({id,role,art})=>({id,role,art})),picks:[]};
      groups.push(group);
      const canvas=page.locator('#world');
      await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]:not([data-moving])');
      if(!offset) await page.waitForTimeout(10080);
      for(let k=0;k<4;k++) {
        if(k) await page.click('#right');
        await page.mouse.move(1,1);
        await page.waitForTimeout(760);
        const file='group-'+n+'-'+k;
        const info=await canvas.evaluate(async board=>{
          const path='/view.js';
          const {actors,viewWidth,scale,moving}= (await import(path)).inspectView(board);
          const {width,height}=board.getBoundingClientRect();
          return {actors,viewWidth,scale,moving,width,height,angle:board.parentElement.dataset.angle,
            quality:document.querySelector('#stage').dataset.quality};
        });
        assert.ok(!info.moving && info.actors.every(a=>a.isSprite));
        const allies=info.actors.filter(a=>a.role==='ally');
        assert.equal(allies.length,cast.length);
        assert.deepEqual(allies.map(a=>a.art).sort(),cast.map(p=>p.art).sort());
        await page.locator('#stage').screenshot({path:join(out,file+'.map.png')});
        if(!k) await page.screenshot({path:join(out,file+'.png')});
        shots.push({n,k,file,...info});
        const bounds=await canvas.boundingBox();
        for(const a of allies) {
          const meta=scene.party.find(p=>p.id===a.id);
          assert.equal(meta.art,a.art);
          if(a.pixel.x<0||a.pixel.x>=info.width||a.pixel.y<0||a.pixel.y>=info.height) continue;
          seen.add(a.art);
          if(selected.has(a.art)) continue;
          // 只用实投影和真实悬停字找着墨处。点不到则留给下一视角，禁止直接调用检查人物的内部函数。
          for(const [x,y] of [[0,.32],[0,.22],[0,.45],[-.047,.32],[.047,.32]]) {
            const u=bounds.x+a.pixel.x+x*a.displayHeight,v=bounds.y+a.pixel.y-y*a.displayHeight;
            await page.mouse.move(u,v);
            const hint=await page.locator('#tooltip').evaluate(t=>t.hidden?'':t.innerText);
            if(!hint.includes(a.id.slice(-4))) continue;
            await page.mouse.click(u,v);
            await page.waitForSelector('#body:visible');
            assert.ok((await page.innerText('#body')).includes(meta.role));
            assert.ok((await page.innerText('dialog[open]')).includes(a.id.slice(-4)));
            group.picks.push({file,id:a.id,art:a.art,x:u,y:v,face:a.face});
            selected.add(a.art);
            if(!offset) await page.screenshot({path:join(out,file+'-read-'+group.picks.length+'.png')});
            await page.click('#close');
            break;
          }
        }
        assert.equal(await page.getAttribute('main','data-version'),'0');
      }
      console.log(n,'组四向，累计入镜',seen.size,'点中本人',selected.size);
    } finally {await page.close();await host.close();}
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual([...seen].sort(),[...keys].sort());
  assert.deepEqual([...selected].sort(),[...keys].sort());
  completed=true;
} finally {
  const index={worldVersion,browser:browser.version(),viewport,seed,completed,groups,shots,errors,
    keys,seen:[...seen],selected:[...selected]};
  writeFileSync(join(out,'cast.json'),JSON.stringify(index,null,2)+'\n',{flag:'wx'});
  await browser.close();
}
