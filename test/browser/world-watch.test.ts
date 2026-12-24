import { filmPage } from '../fixtures/world-film.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {join} from 'node:path';
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {chromium,type Page} from 'playwright-core';
import {library} from '../fixtures/generated.ts';
import {WorldGame} from '../fixtures/generated.ts';
import {startWorld} from '../fixtures/generated.ts';
import {reader} from '../fixtures/world-talk.ts';
import {solo} from '../fixtures/world-journey.ts';
import {openWatch,swappedWatch,take} from '../fixtures/world-watch.ts';

async function capture(page:Page,label:string) {
  const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('#detail,.watch-sheet,.watch-request,.initiative,.watch-hours,.watch-crew')]
    .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>[el.id || el.className,el.clientWidth,el.scrollWidth]));
  assert.deepEqual(over,[],label);
  const folder=process.env.SOUL_WATCH_SHOTS;
  if(folder) {
    mkdirSync(folder,{recursive:true});
    await page.screenshot({path:join(folder,label+'.png'),animations:'disabled'});
  }
}

// 铺头、铺尾由地图算出。照当前镜头投到画布，最后由真实点选结果和落脚位置验收。
async function pickBunk(page:Page,flat:boolean,point:{x:number;z:number},index:number,turn=0) {
  const canvas=page.locator(flat?'#flat':'#world');
  const box=await canvas.boundingBox();assert.ok(box);
  const {scale,at}=await canvas.evaluate(async (canvas,{point,flat})=>{
    const file=flat?'/flat.js':'/view.js',mod=await import(file);
    const check=flat?mod.inspectSketch:mod.inspectView;
    const {scale,projection}=check(canvas,[{y:0,...point,lift:.43}]);
    return {scale:scale as number,at:projection[0] as {x:number;y:number}};
  },{point,flat});
  if(flat) return canvas.tap({position:at});
  const label='第 '+(index+1)+' 张铺';
  for(const dy of [0,-.5,-.85,.15]) for(const dx of [0,-.21,.21]) {
    const position={x:at.x+scale*dx,y:at.y+scale*dy};
    await canvas.hover({position});
    const tooltip=page.locator('#tooltip');
    if (await tooltip.isVisible() && (await tooltip.innerText()).includes(label)) return canvas.click({position});
  }
  throw Error('投影位置找不到'+label+JSON.stringify({at,box,point,turn}));
}

test('三种营具四面转镜，每张铺两端都可点。棚顶挡人时仍能单独选铺，取消保留原步',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'soul-bunks-'));
  t.after(()=>rmSync(folder,{force:true,recursive:true}));
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const styles=new Set<number>();
  let faded=0;
  for(const [mode,tag] of ['云阶','潮水','绿洲'].entries()){
    const kit=swappedWatch(tag);
    kit.opening.lampLife=24;
    // 新野地的北缘可能没有合法帐篷落点。三条路线必须实际铺出三种不同的营具。
    const {s,steps,route,station}=openWatch(mode===0?'云阶4':tag,kit,mode,true);
    assert.equal(station.style,mode,route.seed);
    styles.add(station.style);
    const {go}=take(s,kit,steps);go(route.home);go(route.at);
    const file=join(folder,mode+'.sqlite'),game=new WorldGame(file,{kit,seed:route.seed});
    try {
      game.open(solo);
      for(const [i,action] of steps.entries())
        assert.ok(game.act({...solo,actionId:'step-'+i,expectedVersion:i,action}).result.ok);
    } finally { game.close(); }
    const server=await startWorld({file,kit,port:0});
    const page=await browser.newPage({viewport:{width:1280,height:840},reducedMotion:'reduce'});
    await filmPage(page,t,[4,6],'watch','standalone',route.seed);
    const {click,el,version}=reader(page);
    page.setDefaultTimeout(9000);
    try {
      await page.goto(server.url);await version(steps.length);
      assert.equal(await el('#stage').getAttribute('data-render'),'three');
      for(let turn=0;turn<4;turn++) {
        if(turn) await click('#right');
        if((await el('#world').getAttribute('data-cutaway'))?.includes('张铺')) faded++;
        for(const [i,bed] of station.beds.entries()) for(const point of [bed,bed.end]) {
          await pickBunk(page,false,point,i,turn);
          await el('#sheet[open] #confirm').waitFor();
          assert.ok((await el('#body').innerText()).includes('第 '+(i+1)+' 张铺'));
          await click('#close');await version(steps.length);
        }
      }
    } finally { await page.close();await server.close(); }
  }
  assert.equal(styles.size,3);
  assert.ok(faded>0);
});

for(const [width,mode] of [[1280,0],[320,1],[390,2]] as const) {
  const flat=width<600;
  test((flat?'简图触屏':'三维街面')+' '+width+' 宽 · 当班、排班、回应、重开、实点铺尾、走到邻路核对信灯和预告',async t=>{
    const kit=structuredClone(library);
    kit.density.foes=100;
    kit.opening.lampLife=24;
    const {route,steps,station}=openWatch('灯下'+width,kit,mode,true);
    const server=await startWorld({file:':memory:',port:0,seed:route.seed,kit});
    t.after(()=>server.close());
    const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',
      args:flat?['--disable-webgl']:['--enable-unsafe-swiftshader']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport:{width,height:flat?844:840},isMobile:flat,hasTouch:flat,reducedMotion:'reduce'});
    await filmPage(page,t,[4,6],'watch','standalone',route.seed);
    const errors:string[]=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    page.setDefaultTimeout(9000);
    const {click,press,el,detail,toMap,version}=reader(page);
    const shot=async (name:string)=>{
      await el('#scroll').evaluate(d=>{d.scrollTop=0;});
      if (flat) assert.deepEqual(await page.evaluate(()=>[
        window.scrollY,Math.max(0,document.documentElement.scrollHeight-window.innerHeight),
      ]),[0,0],'常用竖屏下只滚动正文，状态栏、地图和输入区保持在屏内');
      await capture(page,name+'-'+width);
    };
    let n=0;
    await page.goto(server.url);await version(n);
    assert.equal(await el('#stage').getAttribute('data-render'),flat?'flat':'three');
    const tab=(name:string)=>click('[data-tab='+name+']');
    const chapter=async(name:string)=>{await tab('world');await click('[data-chapter='+name+']');};
    const sign=async()=>{await click('#confirm');await version(++n);};
    const act=async(selector:string)=>{await click(selector);await sign();};
    const go=async(to:string)=>{await tab('route');await act('[data-go="'+to+'"]');};
    const sub=(label:string)=>press(el('summary').filter({hasText:label}));
    const check=()=>click('#body button:has-text("查看结果")');
    const lamp=async()=>{await click('#lamp');await version(++n);};
    try {
      for(const a of steps) {
        if(a.type==='lamp') await lamp();
        if(a.type==='go') await go(a.to);
        if(a.type==='use') {await tab('bag');await act('[data-use="'+a.id+'"]');}
        if(a.type==='choose') {
          await chapter('town');await click('[data-decision="'+a.id+'"]');
          if(a.id.startsWith('town/camp/')) await check();
          await sign();
        }
      }
      assert.equal(n,steps.length);
      await chapter('town');
      const sheet=el('.watch-sheet');
      assert.equal(await sheet.locator('.watch-crew li').count(),kit.campaign.town.hands);
      assert.equal(await sheet.locator('[role=meter]').getAttribute('aria-valuenow'),'0');
      await sub('安排下一班');
      await act('[data-decision="town/duty/relay/'+route.road+'"]');
      assert.match(await sheet.innerText(),/照看铺位.*下一班.*给邻路送光/s);
      await shot('watch');
      await go(route.home);
      await tab('here');await click('[data-calls]');
      assert.equal(await el('.watch-request').count(),1);
      await act('[data-decision^="faith/ask/"]');
      assert.equal(await el('[data-decision^="faith/ask/"]').count(),0);
      await shot('prayer');
      const words='天亮前我来替你';
      const give='[data-decision^="faith/give/"]';
      const gift=async()=>{await click(give);await el('#decisionWords').fill(words);await check();};
      const balance=Number(await el('#jug').innerText());
      await gift();await click('#close');await version(n);
      assert.equal(Number(await el('#jug').innerText()),balance);
      await gift();await sign();
      assert.equal(Number(await el('#jug').innerText()),balance-3);
      await page.reload();await version(n);
      await chapter('faith');await sub('祈告记录');
      assert.ok((await detail()).includes(words));
      assert.equal(await el(give).count(),0);
      await chapter('town');await sub('街面出工');
      assert.equal(await el('.worker').count(),kit.campaign.residents.length);
      // 未插灯的野地回程会重新排铺。沿用值守、铺数和营具，坐标取本次实地回执。
      const returnTrip=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON()?.op==='act');
      await go(route.at);
      const revisited=await (await returnTrip).json() as ReturnType<WorldGame['open']>;
      const beds=revisited.scene.shelter!.beds;
      assert.equal(beds.length,station.beds.length);
      assert.equal(revisited.state.version,n);
      await chapter('town');
      assert.match(await sheet.innerText(),/值守赠魂.*3 份/);
      await toMap();
      await pickBunk(page,flat,beds[1]!.end,1);
      await el('#sheet[open] #confirm').waitFor();
      assert.match(await el('#body').innerText(),/第 2 张铺/);
      await sign();
      const {front}=beds[1]!;
      assert.equal(await el('#stage').getAttribute('data-foot'),[front.x,front.y,front.z].join(','));
      for(let i=0;i<4;i++) {
        await chapter('town');await act('[data-decision="town/sleep"]');
      }
      await chapter('town');await sub('交班记录');
      assert.match(await sheet.innerText(),/赠魂 −1/);
      await lamp();
      await go(route.road);
      assert.match(await el('#light').innerText(),/值守路灯/);
      await tab('here');await shot('beacon');
      await act('[data-move=enter]');await act('[data-move=guard]');
      assert.equal(await el('.arena button').count(),9);
      const order=await el('.initiative [data-who]').evaluateAll(rows=>rows.map(el=>el.getAttribute('data-who')));
      assert.deepEqual(order,['player','foe','player']);
      await shot('order');
      await act('[data-move=leave]');await version(n);
      assert.deepEqual(errors,[]);
    } catch(error) {
      if(process.env.SOUL_WATCH_SHOTS) {
        mkdirSync(process.env.SOUL_WATCH_SHOTS,{recursive:true});
        await page.screenshot({path:join(process.env.SOUL_WATCH_SHOTS,'error-'+width+'.png')});
      }
      throw new Error(JSON.stringify({width,n,errors,cause:String(error),site:await el('#site').textContent(),detail:(await el('#detail').innerText()).slice(0,370)}),{cause:error});
    }
  });
}
