import { filmPage } from '../fixtures/world-film.ts';
import { reader, stepOutside, waitForSceneRelease } from '../fixtures/world-talk.ts';
import assert from 'node:assert/strict';
import {test,type TestContext} from 'node:test';
import {chromium,type Page} from 'playwright-core';
import {routeTo} from '../../src/roads.ts';
import {WorldGame} from '../fixtures/generated.ts';
import {covered} from '../../src/world/passage.ts';
import {located,openingsFor,streamFor} from '../../src/world/scene-surfaces.ts';
import {create,observe,resolve,type Action} from '../../src/world/simulation.ts';
import {navigation,position} from '../../src/world/space.ts';
import {startWorld} from '../fixtures/generated.ts';
import {weatherKit} from '../fixtures/world-weather.ts';

type Snapshot=ReturnType<WorldGame['open']>;
const ready='#stage[data-render=three] #world[data-art-state=ready]';
const flat='#stage[data-render=flat] #flat[data-art-state=flat]';
const loaded='main[data-ready=yes]:not([aria-busy=true])';
async function prepare(t:TestContext,seed:string,width=1366,noGL=false) {
  const kit=weatherKit('rain',96);
  const host=await startWorld({port:0,file:':memory:',seed,kit});
  t.after(()=>host.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',
    args:[noGL?'--disable-webgl':'--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:width<600?844:800},
    hasTouch:width<600,isMobile:width<600,reducedMotion:'reduce'});
  if(/脚点在相机内/.test(t.name)) await filmPage(page,t,[1],'render','standalone',seed);
  else if(/同一场雨/.test(t.name)) await filmPage(page,t,[5],'render','snapshot',seed);
  else if(/远坡缺件/.test(t.name)) await filmPage(page,t,[2,6,8],'render','test-weather',seed);
  else if(/同点只画/.test(t.name)) await filmPage(page,t,[4],'render','mock',seed);
  else if(/连续降水/.test(t.name)) await filmPage(page,t,[5,6],'render','standalone',seed);
  else if(/阻断地图原稿|模拟离页|四面近看/.test(t.name)) await filmPage(page,t,[6,8],'render','standalone',seed);
  page.setDefaultTimeout(45000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{
    if(/Shader Error|VALIDATE_STATUS|WebGL.*INVALID|无法释放场景|立体地图已暂停/.test(e.text())) errors.push(e.text());
  });
  t.after(()=>assert.deepEqual(errors,[]));
  const open=()=>capture(page,'open',()=>page.goto(host.url));
  return {page,open};
}
async function capture(page:Page,op:'act'|'open'|'fork',perform:()=>Promise<unknown>) {
  const response=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='POST' &&
    r.request().postDataJSON()?.op===op);
  await perform();
  const saved=await response;
  assert.ok(saved.ok());
  const snapshot=await saved.json() as Snapshot;
  await page.waitForSelector(loaded+'[data-version="'+snapshot.state.version+'"]');
  return snapshot;
}
async function setting(page:Page,id:string,value:string) {
  await page.click('#display');
  await page.selectOption('#preferences #'+id,value);
  await page.click('#preferences [popovertargetaction=hide]');
}
const clock=(page:Page)=>page.evaluate(async()=>{
  const path='/render-clock.js';
  const {renderReport}=await import(path);
  return renderReport(document.querySelector('#stage')) as {
    ms:number;loops:number;frames:number;quality:string;moving:boolean;reduced:boolean;particles:number;targets:number;
  };
});
const stamp=(page:Page)=>page.evaluate(()=>{
  const stage=document.querySelector<HTMLElement>('#stage')!;
  const map=document.querySelector<HTMLElement>(stage.dataset.render==='three'?'#world':'#flat')!;
  const {layout,section,worldFoot,angle,season,phase}=stage.dataset;
  const {face,pose,foot,forecast,weather,sense,action}=map.dataset;
  return {layout,section,worldFoot,angle,season,phase,foot,face,pose,weather,sense,action,
    version:document.querySelector<HTMLElement>('main')!.dataset.version,
    sky:document.querySelector<HTMLElement>('#sky')!.dataset.horizon,
    forecast:forecast??'',description:map.getAttribute('aria-label')};
});

async function hoverWithoutCoveringFaces(page:Page,sketch:boolean) {
  const canvas=page.locator(sketch?'#flat':'#world');
  const guide=await canvas.evaluate(async (node,simple)=>{
    const path=simple?'/flat.js':'/view.js';
    const api=await import(path);
    const view=simple?api.inspectSketch(node):api.inspectView(node);
    const who=view.actors.find((a:{role:string})=>a.role==='player');
    const bounds=node.getBoundingClientRect();
    return {x:bounds.left+who.pixel.x,y:bounds.top+who.pixel.y-who.displayHeight*.41,
      faces:view.faces as {left:number;top:number;right:number;bottom:number}[],
      w:bounds.width,h:bounds.height};
  },sketch);
  assert.ok(guide.faces.length);
  await page.mouse.move(guide.x,guide.y);
  const tooltip=page.locator('#tooltip');
  await tooltip.waitFor({state:'visible'});
  const box=await tooltip.evaluate(t=>{
    const n=t as HTMLElement;
    return {left:n.offsetLeft,top:n.offsetTop,right:n.offsetLeft+n.offsetWidth,bottom:n.offsetTop+n.offsetHeight};
  });
  assert.ok(box.left>=0 && box.top>=0 && box.right<=guide.w && box.bottom<=guide.h);
  for(const f of guide.faces) assert.ok(f.left>=box.right || f.right<=box.left || f.top>=box.bottom ||
    f.bottom<=box.top,JSON.stringify({f,box,sketch}));
  await page.mouse.move(1,1);
}

for(const [seed,width] of [['白鸟栈1218-连续降水',1366],['寒滩雨檐1218',390]] as const)
test('预取区换向与跨地表分块只调入地表细节，不重装同一街段 '+width,async t=>{
  const {page,open}=await prepare(t,seed,width);
  let snapshot=await open();
  await page.waitForSelector(ready);
  const cost=()=>page.locator('#world').evaluate(node=>JSON.parse(node.getAttribute('data-art-cost')!));
  const first=await cost(),plans=new Set<string>();
  const foot=snapshot.scene.space.foot.key;
  await page.focus('#world');
  for(const key of 'wwwwssss'.split('')) {
    const next=await capture(page,'act',()=>page.keyboard.press(key));
    assert.equal(next.state.version,snapshot.state.version+1);
    assert.equal(next.state.ticks,snapshot.state.ticks);
    assert.notEqual(next.scene.space.foot.key,snapshot.scene.space.foot.key);
    plans.add(JSON.stringify(next.scene.frame.chunks));
    const now=await cost();
    assert.equal(now.generation,first.generation);
    assert.equal(now.objects,first.objects);
    assert.ok(now.chunks>0 && now.chunks+now.preload<=next.scene.frame.chunks.length);
    snapshot=next;
  }
  assert.ok(plans.size>=3);
  assert.equal(snapshot.scene.space.foot.key,foot);
});

test('四面近看与画质切换始终共用一张原稿、一片远景和同一脚点。简图保留明暗与天气',async t=>{
  const {page,open}=await prepare(t,'四面有风／街檐');
  const snapshot=await open();
  await page.waitForSelector(ready);
  const initial=await stamp(page);
  assert.equal(initial.foot,snapshot.scene.space.foot.key);
  assert.equal(initial.weather,'rain');
  assert.ok(initial.description?.includes(snapshot.scene.weather.text));
  assert.ok(initial.sky && initial.sky!=='closed');
  assert.ok(initial.phase && initial.season);
  const faces=new Set();
  for(const quality of ['standard','compact']) {
    await setting(page,'quality',quality);
    await page.waitForSelector(ready);
    const stats=await clock(page);
    assert.equal(stats.quality,quality);
    assert.equal(stats.reduced,true);
    assert.equal(stats.targets,quality==='compact'?0:1);
    for(let i=0;i<4;i++) {
      await page.click('#right');await page.click('#near');
      await page.waitForSelector(ready);
      const view=await stamp(page);
      assert.equal(view.sky,initial.sky);
      assert.equal(view.layout,initial.layout);
      assert.equal(view.section,initial.section);
      assert.equal(view.worldFoot,initial.worldFoot);
      faces.add(view.face);
      const paper=await page.evaluate(async()=>{
        const path='/view.js';
        const {inspectView}=await import(path);
        const data=inspectView(document.querySelector('#world'));
        return {actors:data.actors,sun:data.sun,wet:data.wet,wind:data.wind};
      });
      assert.equal(paper.sun,snapshot.scene.here.source==='sun');
      assert.equal(paper.wet,snapshot.scene.weather.wet);
      for(const actor of paper.actors) assert.ok(actor.isSprite && actor.id);
      assert.equal(paper.actors[0].exposed,snapshot.scene.weather.exposed);
      assert.equal(paper.actors[0].foot,view.foot);
      await hoverWithoutCoveringFaces(page,false);
      if(i===1 || i===3) {
        await page.click('#mapMode');await page.waitForSelector(flat);
        const map=await stamp(page);
        assert.deepEqual(map,{...view,forecast:snapshot.scene.weather.text});
        await hoverWithoutCoveringFaces(page,true);
        const actors=await page.evaluate(async()=>{
          const path='/flat.js';
          return (await import(path)).inspectSketch(document.querySelector('#flat')).actors;
        });
        assert.equal(actors.length,paper.actors.length);
        for(const unit of paper.actors) {
          const flatUnit=actors.find((v:{id:string})=>v.id===unit.id);
          assert.ok(flatUnit);
          for(const key of ['role','art','face','pose','motion','foot']) assert.equal(flatUnit[key],unit[key],key);
        }
        await page.click('#mapMode');await page.waitForSelector(ready);
      }
    }
  }
  assert.equal(faces.size,4);
  const final=await capture(page,'open',()=>page.reload());
  assert.equal(final.state.version,snapshot.state.version);
  assert.equal(final.state.ticks,snapshot.state.ticks);
  assert.deepEqual(final.scene.weather,snapshot.scene.weather);
  assert.equal((await clock(page)).quality,'compact');
});

test('真实过街回执从一个区段接到另一个区段，脚点在相机内连续跟随，远景保持同一取种',async t=>{
  const {page,open}=await prepare(t,'顺着铺石出城门');
  const first=await open();
  await page.waitForSelector(ready);
  const street=first.scene.exits.find(e=>e.kind==='street' && e.open && !e.locked);
  assert.ok(street);
  await setting(page,'quality','compact');
  await page.waitForSelector(ready);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForSelector('#stage[data-motion=auto]');
  const prior=await stamp(page);
  await page.click('[data-tab=route]');
  await page.click('[data-go="'+street.id+'"][data-exit="'+street.exit+'"]');
  await page.waitForSelector('#confirm');
  // 只监听已提交的画布属性，不启动第二条刷新循环。
  const trace=await page.evaluateHandle(()=>{
    const canvas=document.querySelector<HTMLCanvasElement>('#world')!;
    const stage=document.querySelector<HTMLElement>('#stage')!;
    const sky=document.querySelector<HTMLElement>('#sky')!;
    const read=()=>{
      const [x,y]=JSON.parse(canvas.dataset.footPixel!) as [number,number];
      return {x,y,w:canvas.clientWidth,h:canvas.clientHeight,position:canvas.dataset.worldFoot,
        moving:canvas.dataset.moving,section:stage.dataset.section,sky:sky.dataset.horizon};
    };
    const points=[read()];
    const observer=new MutationObserver(()=>points.push(read()));
    observer.observe(canvas,{attributes:true,attributeFilter:['data-world-foot','data-moving']});
    return {stop(){observer.disconnect();return points;}};
  });
  const after=await capture(page,'act',()=>page.click('#confirm'));
  await page.waitForSelector(ready);
  const path=await trace.evaluate(t=>t.stop());
  await trace.dispose();
  assert.equal(after.steps.at(-1)?.crossing?.exit,street.exit);
  assert.notEqual(after.scene.frame.section,first.scene.frame.section);
  const moving=path.filter(p=>p.moving);
  assert.ok(moving.length,'未采到过街画面');
  assert.equal(path.at(-1)?.moving,undefined);
  assert.equal(path.at(-1)?.position,position(after.scene.frame.foot));
  assert.deepEqual([...new Set(path.map(p=>p.section))],[first.scene.frame.section,after.scene.frame.section]);
  for(const p of path) {
    assert.equal(p.sky,prior.sky);
    const ref=path.find(q=>q.w===p.w && q.h===p.h)!;
    assert.ok(Math.hypot(p.x-ref.x,p.y-ref.y)<.01,'过街时相同视口内的脚点跳动 '+JSON.stringify([ref,p]));
  }
  assert.equal((await clock(page)).moving,false);
});

// 预先按同一个内存存档的正式指令取得各层回执，仅模拟 open 传输，转镜与分档走实际页面。
test('同一场雨中桥上、桥下、檐下、敞门和雨窗内转镜，退隐和精简画质不改变雨落高度',async t=>{
  const seed='石岸的台阶',kit=weatherKit('rain',96);
  const {page,open}=await prepare(t,seed);
  const game=new WorldGame(':memory:',{seed,kit});
  t.after(()=>game.close());
  const ref={saveId:'solo',branchId:'main'};
  let current=game.open(ref);
  const send=(action:Action)=>{
    const expectedVersion=current.state.version;
    const {result,...next}=game.act({...ref,actionId:'view-'+expectedVersion,expectedVersion,action});
    assert.ok(result.ok,JSON.stringify(result));
    current=next;
  };
  const walk=(to:string)=>{
    if(current.scene.space.foot.key!==to) send({type:'walk',to});
  };
  const state=create(seed,kit),sites=state.map.sites;
  const bridge=Object.values(sites).find(p=>p.district==='bridge')!;
  const route=routeTo(sites,state.at,id=>id===bridge.id,id=>sites[id]!.kind==='town')!;
  for(const id of route) send(current.scene.exits.find(e=>e.id===id)!.action);
  const stream=streamFor(bridge.space)!,tiles=navigation(bridge.space)!;
  const high=[...tiles.values()].find(p=>p.deck==='entry' && p.y===stream.crossing.y &&
    covered({...p,y:p.y-10},stream.crossing) && tiles.get(position({...p,y:p.y-10}))?.deck==='bank');
  assert.ok(high);
  walk(position(high));
  const above=current;
  walk(current.scene.space.connections.find(c=>c.way==='down')!.to);
  walk(position({...high,y:high.y-10}));
  const below=current;
  walk(current.scene.space.connections.find(c=>c.way==='up')!.to);
  const door=current.scene.exits.find(e=>e.kind==='door')!;
  walk(door.gate.key);
  const eave=current;
  if(!current.state.on) send({type:'lamp'});
  send(door.action);
  const inside=current;
  const room=sites[door.id]!.space,entry=room.decks.find(d=>d.id==='entry')!,points=navigation(room)!;
  for(const w of openingsFor(room,entry)) {
    const p=points.get(position({...located(w,w.side,0,-.75),y:entry.y}));
    if(p?.deck!==entry.id || !current.scene.space.tiles.some(t=>t.key===p.key)) continue;
    walk(p.key);
    if(current.scene.weather.sense==='window') break;
  }
  assert.equal(current.scene.weather.sense,'window');
  const windowView=current;
  await page.route('**/api',r=>r.request().postDataJSON().op==='open'?r.fulfill({json:current}):r.continue());
  for(const [snapshot,cover,sense] of [[above,null,'open'],[below,'bridge','shelter'],
      [eave,'eave','shelter'],[inside,null,'door'],[windowView,null,'window']] as const) {
    current=snapshot;
    const {scene}=await open();
    assert.equal(scene.weather.sense,sense);
    assert.deepEqual(scene.weather.wind,above.scene.weather.wind);
    await page.waitForSelector(ready);
    for(const quality of ['standard','compact']) {
      await setting(page,'quality',quality);
      await page.waitForSelector(ready);
      for(let n=0;n<4;n++) {
        await page.click('#right');
        if(n%2===0) await page.click('#near');
        await page.waitForSelector(ready);
        const view=await page.evaluate(async()=>{
          const path='/view.js';
          const data=(await import(path)).inspectView(document.querySelector('#world'));
          return {cover:data.surface.cover?.kind??null,impact:data.impact,stream:data.stream,bare:data.surface.exposed,
            opening:data.opening,glimpse:data.glimpse,angle:Number(document.querySelector<HTMLElement>('#stage')!.dataset.angle),
            exposed:data.actors[0].exposed,wind:data.wind,cutaway:data.cutaway};
        });
        const log=JSON.stringify({seed,quality,cover,sense,n,view});
        assert.equal(view.exposed,scene.weather.exposed,log);
        const indoor=sense==='door'||sense==='window';
        assert.equal(view.opening,indoor,log);
        if(indoor) {
          assert.equal(view.impact,null,log);
          assert.equal((await clock(page)).particles,0,log);
          if(sense==='window') {
            const facing=['north','west','south','east'].indexOf(scene.weather.opening!.side);
            if(view.angle===facing) assert.equal(view.glimpse,true,log);
            if((view.angle+2)%4===facing) assert.equal(view.glimpse,false,log);
          }
          continue;
        }
        const wind:NonNullable<Snapshot['scene']['weather']['wind']>=scene.weather.wind!;
        assert.equal(view.bare,scene.weather.exposed,log);
        assert.deepEqual(view.wind,[wind.x*wind.force,wind.z*wind.force],log);
        assert.equal(view.cover,cover,log);
        assert.ok((await clock(page)).particles>0,log);
        assert.ok(Number.isFinite(view.impact),log);
        if(cover==='eave') assert.ok(view.impact>scene.space.foot.y,log);
        else assert.ok(view.stream && Math.abs(view.impact-high.y)<.001,log);
      }
    }
  }
});

// 这里只替换可见清单和预览回执。两端的确认、迟到回执及再次点选见 world-talk.ts。
test('立体与简图同点只画一枚残魂，允许先选第二份，不混入同柱异层或无坐标的记录',async t=>{
  const {page,open}=await prepare(t,'同一点／不同的失主');
  let initial:Snapshot;
  await page.route('**/api',async route=>{
    const {op,action}=route.request().postDataJSON();
    if(op==='open') {
      const response=await route.fetch(),s=await response.json();
      initial=s;
      const {x,y,z}=s.scene.space.foot,point={x:x+1,y,z:z+1};
      s.scene.remains=[{id:'hidden',label:'未定位',point:null},
        {id:'upper',label:'楼上',point:{...point,y:y+10}},
        {id:'a',label:'石工的残魂 · 3 份',point},{id:'b',label:'织工的残魂 · 7 份',point}];
      const field=s.scene.panels.find((p:{id:string})=>p.id==='field');
      for(const {id,label} of s.scene.remains) field.options.push({label,detail:'拾取',
        action:{type:'choose',id:'field/recover/'+id}});
      return route.fulfill({response,json:s});
    }
    if(op!=='preview') return route.continue();
    assert.equal(action.id,'field/recover/b');
    assert.equal(action.at.layout,initial.scene.frame.layout);
    return route.fulfill({json:{turn:{ticks:0,text:'取回织工的残魂 · 7 份'},forecast:[],
      after:{...initial.state,jug:initial.state.jug+7},calendar:initial.scene.calendar,confirmation:'b',
      stock:Object.fromEntries(initial.items.map(i=>[i.id,i.charges]))}});
  });
  const first=await open();
  await page.waitForSelector(ready);
  await page.click('#near');
  for(const mode of [ready,flat]) {
    if(mode===flat) await page.click('#mapMode');
    const map=page.locator(mode+'[data-detail=close][data-remains="2"]');
    const position=await map.evaluate(async node=>{
      if(node.id==='world') {
        const path='/view.js';
        const {remains}= (await import(path)).inspectView(node);
        const {x,y}=remains.find((v:{id:string})=>v.id==='a');
        return {x,y};
      }
      const [x,y]=JSON.parse((node as HTMLElement).dataset.footPixel!);
      const unit=Math.min(node.clientWidth/6.5,node.clientHeight/5.6);
      return {x:x+unit,y:y+unit*(.75-.22)};
    });
    await map.click({position});
    await page.waitForSelector('#body [data-drop=b]');
    assert.deepEqual(await page.locator('#body [data-drop]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-drop'))),['a','b']);
    await page.click('#body [data-drop=b]');
    await page.waitForSelector('#confirm');
    assert.match(await page.innerText('#body'),/织工.*7 份/);
    await page.click('#close');
    assert.equal((await stamp(page)).version,String(first.state.version));
  }
});

for(const seed of ['等待两次呼吸／灯影','白鸟栈1218-连续降水'])
test('连续降水和两轮待机不拦截点选。减少动态停播时仍保留静态降水和灯芯'+(seed.startsWith('白鸟')?' · 第二种':''),async t=>{
  const {page,open}=await prepare(t,seed);
  const snapshot=await open();
  await page.waitForSelector(ready);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForSelector('#stage[data-motion=auto]');
  const started=await clock(page);
  const elapsed=await page.evaluateHandle(async start=>{
    const path='/render-clock.js';
    const {renderReport}=await import(path);
    const since=performance.now(),stage=document.querySelector('#stage');
    return ()=>Math.min(performance.now()-since,renderReport(stage).ms-start);
  },started.ms);
  try {
    await page.waitForFunction(read=>read()>=9700,elapsed,{timeout:30000});
    assert.ok(await elapsed.evaluate(read=>read())>=9700);
  } finally {await elapsed.dispose();}
  const report=await clock(page);
  assert.ok(report.ms-started.ms>=9700);
  t.diagnostic(seed+' 绘制时钟 '+Math.round(report.ms-started.ms)+' ms，共 '+(report.frames-started.frames)+' 帧');
  assert.equal(report.loops,1);
  assert.ok(report.frames>started.frames && report.particles>0 && !report.moving);
  assert.equal(await page.getAttribute('#world','data-moving'),null);
  const samples=await page.evaluate(async()=>{
    const path='/view.js';
    const {inspectView}=await import(path);
    const screen=document.querySelector<HTMLCanvasElement>('#world')!;
    const {actors,scale}=inspectView(screen);
    const hero=actors[0];
    const [w,h,foot,base,height]=hero.box;
    const upper=hero.pixel.y-height*base*scale;
    const left=hero.pixel.x-height*w/h*foot*scale;
    const over=(x:number,y:number)=>{
      const rect=screen.getBoundingClientRect();
      screen.dispatchEvent(new PointerEvent('pointermove',{clientX:rect.x+x,clientY:rect.y+y,pointerType:'mouse'}));
      return !document.querySelector<HTMLElement>('#tooltip')!.hidden &&
        document.querySelector('#tooltip')!.textContent==='旅人';
    };
    const hits:{x:number;y:number}[]=[];
    for(let row=12;row<h-12;row+=2) {
      const span:{x:number;y:number}[]=[];
      for(let col=Math.floor(w*.42);col<w*.58;col+=2) {
        const x=left+(col+.5)*height/h*scale,y=upper+(row+.5)*height/h*scale;
        if(over(x,y)) span.push({x,y});
      }
      if(span.length) hits.push(span[Math.floor(span.length/2)]!);
    }
    const hit=hits[Math.floor(hits.length/2)];
    return {hit,corner:over(left+1,upper+1)};
  });
  assert.equal(samples.corner,false,'画稿透明角不得选中旅人');
  assert.ok(samples.hit);
  await page.locator('#world').click({position:samples.hit});
  await page.waitForSelector('[data-tab=bag][aria-pressed=true]');
  const illuminated=await capture(page,'act',()=>page.click('#lamp'));
  assert.equal(illuminated.state.version,snapshot.state.version+1);
  await setting(page,'motion','reduced');
  await page.waitForSelector(ready);
  const still=await clock(page);
  assert.ok(still.reduced && still.particles>0);
  assert.equal(still.loops,0);
  await page.waitForTimeout(250);
  assert.equal((await clock(page)).frames,still.frames);
  const lit=await page.evaluate(async()=>{
    const path='/view.js';
    return (await import(path)).inspectView(document.querySelector('#world')).active.some((a:{kind:string})=>a.kind==='hand');
  });
  assert.equal(lit,true);
});

test('阻断地图原稿后可在简图继续，重取后恢复原角色。无 WebGL 的窄屏仍可触控和转向',async t=>{
  for(const noGL of [false,true]) {
    const {page,open}=await prepare(t,'透过雨幕／回退'+Number(noGL),390,noGL);
    if(!noGL) await page.route('**/characters/traveler_m1.png',r=>r.abort('failed'),{times:1});
    const first=await open();
    await page.waitForSelector(flat);
    const target=await page.evaluate(async snapshot=>{
      const path='/flat.js';
      const {createSketch}=await import(path);
      const {space,exits}=snapshot.scene;
      const canvas=document.querySelector<HTMLCanvasElement>('#flat')!;
      const sketch=createSketch(document.createElement('canvas'));
      const w=canvas.clientWidth,h=canvas.clientHeight;
      sketch.draw(snapshot,{marks:[],cells:[],player:space.foot,direction:0},
        {w,h,target:space.foot,turn:0,near:false});
      const rect=canvas.getBoundingClientRect();
      for(const p of space.adjacent) {
        if(exits.some(e=>e.gate.key===p.key)) continue;
        const {x,y}=sketch.project(p);
        if(document.elementFromPoint(x+rect.x,y+rect.y)!==canvas) continue;
        canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:rect.x+x,clientY:rect.y+y,pointerType:'mouse'}));
        if(canvas.style.cursor==='pointer' && document.querySelector<HTMLElement>('#tooltip')!.hidden)
          return {x,y,key:p.key};
      }
    },first);
    assert.ok(target);
    const step=await capture(page,'act',()=>page.locator('#flat').tap({position:{x:target.x,y:target.y}}));
    assert.equal(step.scene.space.foot.key,target.key);
    assert.equal((await stamp(page)).foot,target.key);
    await page.tap('#right');
    const prior=await stamp(page);
    assert.equal(prior.angle,'1');
    if(noGL) {
      assert.ok(await page.isDisabled('#mapMode'));
      assert.equal((await clock(page)).quality,'flat');
    } else {
      await page.tap('#mapMode');await page.waitForSelector(ready);
      const restored=await stamp(page);
      assert.equal(restored.worldFoot,prior.worldFoot);
      assert.equal(restored.version,prior.version);
      assert.equal(restored.face,prior.face);
    }
    await page.close();
  }
});

test('街面材料迟到时另开分支，旧视图不接回调。模拟离页和返回只恢复最新快照',async t=>{
  const {page,open}=await prepare(t,'前后两页／石缝');
  const gate=Promise.withResolvers<void>();
  let intercepted=false;
  await page.route('**/scene-assets/WAY-01/v1/maps/setts.png',async route=>{
    intercepted=true;await gate.promise;await route.continue();
  },{times:1});
  try {
    await open();
    await page.waitForSelector('#world[data-art-state=loading]');
    await page.click('#mapMode');
    await page.waitForSelector(flat);
    await capture(page,'act',()=>page.click('#lamp'));
    await page.click('#save');
    await page.selectOption('#version','0');
    const child=await capture(page,'fork',()=>page.click('#fork'));
    assert.notEqual(child.branchId,'main');
    assert.equal(child.state.version,0);
    const prior=await stamp(page);
    const late=page.waitForEvent('requestfinished',req=>req.url().endsWith('/WAY-01/v1/maps/setts.png'));
    gate.resolve();
    await late;
    await waitForSceneRelease(page);
    assert.ok(intercepted);
    assert.deepEqual(await stamp(page),prior);
    assert.equal(await page.getAttribute('#world','data-art-state'),'idle');
    await page.click('#mapMode');await page.waitForSelector(ready);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.waitForSelector('#stage[data-motion=auto]');
    const old=await clock(page);
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
    const held=await clock(page);
    assert.equal(held.loops,0);
    await page.waitForTimeout(180);
    assert.equal((await clock(page)).ms,held.ms);
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await page.waitForSelector(ready);
    const resumed=await clock(page);
    assert.equal(resumed.loops,1);
    assert.ok(resumed.frames>old.frames && !resumed.moving);
    assert.equal((await stamp(page)).worldFoot,prior.worldFoot);
    assert.equal(await page.getAttribute('main','data-branch'),child.branchId);
  } finally {gate.resolve();}
});

test('远坡缺件时改用分枝杉林。精简、简图和重开保留背坡与脚点，恢复原件后撤回替代物',async t=>{
  const {page,open}=await prepare(t,'清晨开市',390);
  const block='**/kits/B6173/distance.mjs';
  let blocked=0;
  await page.route(block,r=>{blocked++;return r.abort('failed');});
  await open();
  await stepOutside(reader(page));
  const read=async (failed:boolean)=>{
    const c=page.locator('#stage[data-render=three] #world[data-art-state='+(failed?'fallback':'ready')+']:not([data-moving])');
    await c.waitFor();
    return c.evaluate(async node=>{
      const path='/scene-assets/library.js';
      const {mountedScene}=await import(path);
      const {components,sites}=mountedScene(node);
      return {error:node.getAttribute('data-art-errors'),trees:components.filter((v:{part:string})=>v.part==='skyline') as {
        site:string;version:number;world:{position:number[],lo:number[],hi:number[]};material:string;
      }[],far:sites.filter((v:{orders:string[]})=>v.orders.some(id=>id.startsWith('FAR-03@'))).length as number};
    });
  };
  const initial=await stamp(page);
  for(const quality of ['standard','compact']) {
    await setting(page,'quality',quality);
    await page.waitForSelector('#stage[data-quality='+quality+']');
    const rows=await read(true);
    assert.ok(blocked>0 && rows.error?.includes('B6173'));
    assert.equal(rows.far,0);
    assert.ok(rows.trees.some(t=>t.site==='horizon/below'));
    assert.ok(rows.trees.some(t=>t.site!=='horizon/below'));
    for(const t of rows.trees) {
      assert.ok(t.version>=3 && t.material==='leaf' && t.world.hi[1]!>t.world.lo[1]!);
      if(t.site!=='horizon/below') assert.ok(t.world.hi[1]!>t.world.position[1]!+.5);
      assert.ok([...t.world.lo,...t.world.hi].every(Number.isFinite));
    }
    await page.tap('#right');
    await page.tap('#mapMode');await page.waitForSelector(flat);
    await page.tap('#mapMode');await read(true);
    assert.equal((await stamp(page)).foot,initial.foot);
  }
  await page.unroute(block);
  await open();
  const restored=await read(false),after=await stamp(page);
  assert.ok(restored.far>0 && !restored.error);
  assert.deepEqual([after.foot,after.layout,after.version],[initial.foot,initial.layout,initial.version]);
});

test('公开画面投影对照，只有聚落内的已照面接受日照。听觉、触觉、未知状态和插灯局部光均不泄露外景',async t=>{
  const {page,open}=await prepare(t,'背光面／时段',390,true);
  const initial=await open();
  const kit=weatherKit('rain',96),s=create('背光面／时段',kit);
  const edge=observe(s,kit).exits.find(e=>e.kind==='boundary' && !e.locked);
  assert.ok(edge);
  assert.ok(resolve(s,{type:'lamp'},kit).turn);
  assert.ok(resolve(s,edge.action,kit).turn);
  const outside=observe(s,kit);
  assert.equal(outside.here.sky,'eternal');
  // 这里按相同几何输入检查显示层对时刻/季候的响应。实际跨日与换季由段钟和 h 的实走路线取证。
  const rows=await page.evaluate(async ({city,outside})=>{
    const path='/landscape.js',surface='/scene-assets/layout.js';
    const {skyFor}=await import(path),{environmentFor}=await import(surface);
    const phases=[['dawn',.01],['morning',.2],['noon',.5],['afternoon',.76],['dusk',.96],['night',null]] as const;
    const days=[];
    for(const season of ['spring','summer','autumn','winter']) for(const [phase,sunProgress] of phases) {
      const calendar={season,phase,sunProgress,seasonProgress:.43,seasonDay:1};
      const town=skyFor({...city,calendar,here:{...city.here,source:phase==='night'?'lamp':'sun',
        outdoor:true,sky:phase==='night'?'night':'day',settled:true,lit:true}});
      const wild=skyFor({...outside,calendar});
      days.push({season,phase,citySun:town.sun,wildSun:wild.sun,direction:town.dir,sky:town.low,temperature:town.key});
    }
    const hidden=['sound','touch','unknown'].map(sense=>{
      const sky=skyFor({...city,weather:{sense,text:'',exposed:false}});
      return {sense,wet:sky.wet,snow:sky.snow,rain:sky.rain,wind:[sky.windX,sky.windZ]};
    });
    const dark={...outside,here:{...outside.here,lit:false,source:null}};
    const local={...outside,here:{...outside.here,lit:true,source:'stake'}};
    const boundaries=[dark,local].map(scene=>{
      const sky=skyFor(scene),env=environmentFor(scene);
      return !!(sky.sun || sky.visible || sky.rain || env.stream || env.levels.length || env.houses.length);
    });
    // 新档第一段雨还没有结算积水。显示层单独对照已经有余湿的同一处铺面。
    const soaked={...city,weather:{...city.weather,wet:.58}};
    const rain=skyFor(soaked);
    const clear={...city,weather:{...city.weather,kind:'clear',wet:rain.wet}};
    const halfway=skyFor(clear,{from:soaked,weight:.5}),after=skyFor(clear);
    const dry=skyFor({...clear,weather:{...clear.weather,wet:0}},{from:clear,weight:.5});
    const lost=skyFor(local,{from:soaked,weight:.01});
    return {days,hidden,boundaries,transition:{rain:rain.rain,middle:halfway.rain,after:after.rain,
      wet:rain.wet,residual:after.wet,dry:dry.wet,lost:[lost.sun,lost.visible,lost.rain,lost.wet]}};
  },{city:initial.scene,outside});
  for(const r of rows.days) {
    assert.equal(r.wildSun,false);
    assert.equal(r.citySun,r.phase!=='night');
    if(r.phase==='morning') assert.ok(r.direction[0]>0);
    if(r.phase==='afternoon') assert.ok(r.direction[0]<0);
  }
  assert.equal(new Set(rows.days.map(r=>r.season)).size,4);
  assert.ok(new Set(rows.days.map(r=>r.temperature)).size>=6);
  assert.ok(new Set(rows.days.filter(r=>r.phase==='noon').map(r=>r.sky)).size>=3);
  for(const h of rows.hidden) assert.deepEqual([h.wet,h.snow,h.rain,...h.wind],[0,0,0,0,0]);
  assert.deepEqual(rows.boundaries,[false,false]);
  const change=rows.transition;
  assert.ok(change.rain>0 && change.wet>0);
  assert.equal(change.middle,change.rain/2);
  assert.equal(change.after,0);
  assert.equal(change.residual,change.wet);
  assert.equal(change.dry,change.wet/2);
  assert.deepEqual(change.lost,[false,false,0,0]);
});
