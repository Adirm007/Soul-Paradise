// 校验正式开局。只读浏览器内原有的投影与界面矩形，取景中不注入样式、不指定演员或墙体。
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {worldVersion} from '../../src/world/edition.ts';
import {filmPage} from './world-film.ts';
const [path,mode,baseline]=process.argv.slice(2);
assert.ok(path && (!mode || mode==='--before' || mode==='--compare' && baseline));
const before=mode==='--compare'?JSON.parse(readFileSync(join(baseline,'hud.json'),'utf8')):null;
if(before) assert.ok(before.completed && before.mode==='--before' && before.worldVersion===worldVersion);
const dest=resolve(path);
mkdirSync(dest);
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const report={worldVersion,browser:browser.version(),mode:mode??'check',rows:[],picks:[],returns:[],errors:[]};
async function visit(seed,index) {
  const host=await startWorld({file:':memory:',seed,port:0});
  try {
    const sizes=[[320,844],[390,844],[320,568],[440,760],[760,844],[1366,800]];
    for(const [width,height] of sizes) {
      const mobile=width<=760;
      const page=await browser.newPage({viewport:{width,height},locale:'zh-CN',isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
      const press=s=>mobile?page.tap(s):page.click(s);
      page.on('pageerror',e=>report.errors.push(e.message));
      try {
        if(!index && [320,390,1366].includes(width))
          await filmPage(page,{name:'转镜近看、点选、简图、显示设置和说明 '+width+'×'+height},[6,8],'hud','standalone',seed);
        const opening=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON()?.op==='open');
        await page.goto(host.url);
        const {scene,state}=await (await opening).json();
        assert.equal(state.version,0);
        await page.waitForSelector('main[data-ready=yes][data-version="0"]');
        const stage=page.locator('#stage');
        await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]:not([data-moving])');
        const foot=await stage.getAttribute('data-foot');
        async function shot(id) {
          await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]:not([data-moving])');
          await page.evaluate(()=>document.fonts.ready);
          const row=await page.evaluate(async()=>{
            const m=document.querySelector('#stage').getBoundingClientRect();
            const get=r=>[r.left-m.left,r.top-m.top,r.right-m.left,r.bottom-m.top];
            const rect=el=>get(el.getBoundingClientRect());
            const buttons=[...document.querySelectorAll('.camera button,#display,#help')];
            const tools=buttons.map(el=>({id:el.id,box:rect(el)}));
            const hit=buttons.map(el=>{
              const r=el.getBoundingClientRect();
              return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id===el.id;
            });
            const links=[...document.querySelectorAll('#links button')].map(rect);
            const text=[...document.querySelectorAll('#area,#site,#level,#light,#weather,#retention,#feedback')].map(el=>{
              const range=document.createRange();range.selectNodeContents(el);
              return {id:el.id,boxes:[...range.getClientRects()].map(get)};
            });
            const {inspectView}=await import('/view.js');
            const {faces,actors,viewWidth,layout}=inspectView(document.querySelector('#world'));
            // 保护区大于面部像素，先裁到真实可见范围，再按屏幕交集列出候选，供查原图。
            const overlaps=(b,f)=>Math.min(b[2],f.right,m.width)>Math.max(b[0],f.left,0) &&
              Math.min(b[3],f.bottom,m.height)>Math.max(b[1],f.top,0);
            const problems=faces.flatMap((f,i)=>{
              const controls=tools.filter(o=>overlaps(o.box,f)).map(o=>o.id);
              const status=text.filter(o=>o.boxes.some(b=>overlaps(b,f))).map(o=>o.id);
              const routes=links.filter(b=>overlaps(b,f)).length;
              return controls.length||status.length||routes?[{i,controls,status,routes}]:[];
            });
            const panel=document.querySelector('#scroll');
            return {stage:[m.width,m.height],viewWidth,layout,faceCount:faces.length,faces,
              people:actors.filter(a=>a.role==='ally').map(({id,art,pixel,displayHeight})=>({id,art,pixel,displayHeight})),
              height:document.documentElement.scrollHeight,panelTop:panel.getBoundingClientRect().top,
              actorCount:actors.length,areaLines:text[0].boxes.length,tools,hit,problems,
              width:document.documentElement.scrollWidth,panel:panel.clientHeight,quality:document.querySelector('#stage').dataset.quality};
          });
          const file=[index,width,height,id].join('-')+'.png';
          await page.screenshot({path:join(dest,file)});
          report.rows.push({file,seed,viewport:{width,height},...row});
          assert.equal(await stage.getAttribute('data-foot'),foot);
          assert.equal(await page.locator('main').getAttribute('data-version'),'0');
          assert.ok(row.hit.every(Boolean) && row.width<=width+1 && row.panel>0,file);
          if(before) {
            const old=before.rows.find(r=>r.file===file && r.seed===seed);
            assert.ok(old && row.layout===old.layout && Math.abs(row.viewWidth-old.viewWidth)<.00001,file);
            assert.deepEqual(row.stage,old.stage,file);
          }
          if(mode!=='--before') {
            assert.ok(row.tools.every(t=>t.box[1]>=row.stage[1]-.5),file);
            assert.deepEqual(row.problems,[],file);
            if(mobile) {
              assert.ok(row.tools.every(t=>t.box[2]-t.box[0]>=40 && t.box[3]-t.box[1]>=40),file);
            }
            assert.equal(row.areaLines,1,file);
          }
          return {file,...row};
        }
        await shot('street');
        await press('#right');await page.waitForSelector('#stage[data-angle="1"]');
        await press('#near');await page.waitForSelector('#near[aria-pressed=true]');
        const near=await shot('near');
        if(mode!=='--before'){
          // 在实际投影里从最靠上的人开始。悬停只找不透明着墨处，最终取用户点选弹窗里的本人号核实。
          const box=await stage.boundingBox();
          let picked;
          for(const a of near.people.sort((a,b)=>a.pixel.y-b.pixel.y)){
            const person=scene.party.find(p=>p.id===a.id);
            assert.equal(person.art,a.art);
            for(const ratio of [.7,.62,.53,.43,.33,.23,.12]){
              const x=Math.round(box.x+a.pixel.x),y=Math.round(box.y+a.pixel.y-ratio*a.displayHeight);
              if(x<box.x+2 || x>=box.x+box.width-2 || y<box.y+2 || y>=box.y+box.height-2) continue;
              await page.mouse.move(x,y);
              const label=await page.locator('#tooltip').evaluate(el=>el.hidden?'':el.textContent);
              if(!label.includes(a.id.slice(-4))) continue;
              if(mobile) await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
              const sheet=page.locator('dialog[open]');
              await sheet.waitFor({timeout:5000});
              assert.ok((await sheet.innerText()).includes(a.id.slice(-4)));
              assert.ok((await sheet.innerText()).includes(person.role));
              const file=near.file.replace('near','person');
              await page.screenshot({path:join(dest,file)});
              picked={file,seed,role:person.role,id:a.id,art:a.art,x:x-box.x,y:y-box.y,method:mobile?'touch':'mouse'};
              report.picks.push(picked);
              await press('#close');
              break;
            }
            if(picked)break;
          }
          assert.ok(picked,near.file+' 未能点选本人');
        }
        await press('#mapMode');await page.waitForSelector('#stage[data-render=flat]');
        if(mode!=='--before') {
          assert.equal(await stage.getAttribute('data-foot'),foot);
          await page.screenshot({path:join(dest,near.file.replace('near','flat'))});
        }
        await press('#left');await page.waitForSelector('#stage[data-angle="0"]');
        await press('#mapMode');await page.waitForSelector('#stage[data-render=three]');
        if(await page.locator('#near').getAttribute('aria-pressed')==='true') await press('#near');
        await press('#display');
        if(mode!=='--before') {
          const prior=await page.locator('#quality').inputValue();
          await page.selectOption('#quality','compact');
          await page.waitForSelector('#stage[data-quality=compact]');
          await page.selectOption('#quality',prior);
          await page.waitForSelector('#stage[data-quality="'+near.quality+'"]');
        }
        await press('#preferences button');
        await press('#help');await press('#close');
        await shot('back');
        if(mode!=='--before') {
          // 让浏览器原生滚动到短屏下方的输入区，查行动后再回地图。查找不提交游戏动作。
          await press('nav [data-tab=bag]');
          await press('nav [data-tab=here]');
          await press('#localIntent');
          await page.keyboard.insertText('提灯');
          const input=await page.evaluate(()=>{
            const r=document.querySelector('#send').getBoundingClientRect();
            return {focus:document.activeElement.id,
              send:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id,
              field:getComputedStyle(document.querySelector('.field')).visibility,scroll:window.scrollY};
          });
          assert.equal(input.focus,'localIntent');
          assert.equal(input.send,'send');
          await press('#send');
          await page.waitForSelector('dialog[open]');
          await press('#close');
          await press('[data-tab=route]');
          await press('[data-tab=here]');
          await press('#right');await page.waitForSelector('#stage[data-angle="1"]');
          await page.keyboard.press('q');await page.waitForSelector('#stage[data-angle="0"]');
          await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]:not([data-moving])');
          assert.equal(await stage.getAttribute('data-foot'),foot);
          assert.equal(await page.locator('main').getAttribute('data-version'),'0');
          const bounds=await stage.boundingBox();
          assert.ok(bounds && bounds.width===near.stage[0] && bounds.height===near.stage[1]);
          report.returns.push({seed,width,height,input,stage:[bounds.width,bounds.height],version:0});
        }
      } finally {await page.close();}
      console.log(index,width,height,'镜头按钮与面部保护区相交',report.rows.slice(-3).map(r=>r.problems.filter(p=>p.controls.length).length));
    }
  } finally {await host.close();}
}
try {
  for(const [i,seed] of ['麦芽与黄昏','雨堂复步/0'].entries()) await visit(seed,i);
  assert.equal(report.rows.length,36);
  if(mode!=='--before') {
    assert.equal(report.picks.length,12);
    assert.equal(report.returns.length,12);
  }
  assert.deepEqual(report.errors,[]);
  report.completed=true;
} finally {
  await browser.close();
  writeFileSync(join(dest,'hud.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
