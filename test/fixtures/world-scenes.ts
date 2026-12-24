import assert from 'node:assert/strict';
import { existsSync,mkdirSync,writeFileSync } from 'node:fs';
import { join, relative,resolve,sep } from 'node:path';
import { worldVersion } from '../../src/world/edition.ts';
import { chromium, type Page } from 'playwright-core';
import { library, startWorld, type WorldGame } from './generated.ts';
import { withTravelSupplies } from './world-revisit.ts';
import { mockModel } from './world-model.ts';
import { filmPage } from './world-film.ts';
import { clickReturnFlight, reader, studio, askStudio, waitForSceneRelease } from './world-talk.ts';
import { lightPlay } from './world-light-play.ts';
import {clearDoor,findLoft,findPassage,roomReply} from './world-annex-play.ts';
import { sceneOrders,sceneKits,sceneUses } from '../../web/world/scene-catalog.js';

const kit=withTravelSupplies(library);
const out=resolve(process.argv[2]??'docs/world-draft13');
const oldPath=relative(resolve('docs/world-draft12'),out);
assert.ok(oldPath.startsWith('..'+sep) || oldPath==='..' || resolve(oldPath)===oldPath,'不得覆盖 draft.12 取景');
assert.ok(!existsSync(join(out,'scene-cost.json')),'主采集必须写入新目录');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
const errors:string[]=[];
const costs:unknown[]=[];
const sessions:unknown[]=[];
const editions=new Map(sceneOrders) as Map<string,{batch:string;version:number}>;
const installed=new Set(Object.values(sceneUses).flat());
const seen=new Set<string>();
let completed=false;
type Shot=(name:string)=>Promise<void>;

async function switchTo(p:Page,mode:'three'|'flat') {
  if (await p.locator('#stage').getAttribute('data-render')!==mode) await p.click('#mapMode');
  await p.waitForSelector('#stage[data-render='+mode+']');
  if (mode==='flat') {
    await waitForSceneRelease(p);
    const old=p.locator('#world');
    assert.equal(await old.getAttribute('data-art-state'),'idle');
    assert.ok(!(await old.getAttribute('data-art-orders')) && !(await old.getAttribute('data-art-cost')));
  }
}

// 保持本人、版本和镜头不动，核对两种投影。文字只作本次比较，不写入成本清单。
async function pair(p:Page,shot:Shot,name:string,flat=name+'-flat') {
  const read=()=>p.locator('#stage').evaluate(stage=>{
    const canvas=stage.querySelector<HTMLCanvasElement>(stage.dataset.render==='three'?'#world':'#flat')!;
    return {version:document.querySelector('main')!.dataset.version,angle:stage.dataset.angle,
      foot:canvas.dataset.foot,light:canvas.dataset.light??null,sight:canvas.dataset.sight,
      remains:canvas.dataset.remains,facts:canvas.getAttribute('aria-label')};
  });
  await switchTo(p,'three');
  await shot(name);
  const before=await read();
  await switchTo(p,'flat');
  assert.deepEqual(await read(),before,name+' 切简图后现场变化');
  await shot(flat);
}

// 已抵达上层。用这一场的简图投影点击第六档，熄灯后循记忆回到入口层。
async function climb(p:Page,shot:Shot,snapshot:ReturnType<WorldGame['open']>) {
  const {el,click,version}=reader(p);
  const {space}=snapshot.scene;
  const link=space.links.find(l=>l.access==='ladder')!;
  const rung=link.structure!.steps.find(s=>s.label==='第 6 档')!.p;
  const front=['south','east','north','west'].indexOf(link.side);
  await switchTo(p,'flat');
  for(let i=0;i<front;i++) await click('#right');
  const target=await el('#flat').evaluate(async(screen,rung)=>{
    const file='/flat.js',mod=await import(file);
    const [{x,y}]=mod.inspectSketch(screen,[rung]).projection;
    if(x<0 || y<0 || x>=screen.clientWidth || y>=screen.clientHeight) throw Error('第六档超出实际简图');
    return {x,y};
  },rung);
  await el('#flat').click({position:target});
  const n=snapshot.state.version;
  await version(n+1);
  const key=[rung.x,rung.y,rung.z].join(',');
  assert.equal(await el('#stage').getAttribute('data-foot'),key);
  await pair(p,shot,'rung');
  // 灯亮时停在直梯中段，重新打开后仍在原横档，不能回到上层门口。
  await p.reload();await version(n+1);
  assert.equal(await el('#stage').getAttribute('data-foot'),key);
  await switchTo(p,'three');await shot('rung-resume');
  await click('#lamp');await version(n+2);
  await pair(p,shot,'rung-dark');
  assert.equal(await el('#flat').getAttribute('data-sight'),'dark');
  await click('[data-way=down]');await version(n+3);
  assert.equal(await el('#site').innerText(),studio.name);
  await click('#lamp');await version(n+4);

  // 只拦本轮浏览器自己的本地贴图请求，先退场再交还原响应，核对迟到回调与资源计数。
  const tile='**/scene-assets/kits/B1033/maps/stonewood.png';
  const hold=Promise.withResolvers<void>();
  await p.route(tile,async r=>{await hold.promise;await r.continue();},{times:1});
  const loading=p.waitForRequest(tile);
  try {
    await switchTo(p,'three');await loading;
    await click('#mapMode');await el('#stage[data-render=flat]').waitFor();
  } finally {hold.resolve();}
  await switchTo(p,'flat');
  await version(n+4);
  await click('[data-tab=route]');await click('[data-hatch]');await click('#confirm');await version(n+5);
  assert.equal(await el('[data-way=up]').count(),0);
  await pair(p,shot,'shaft-closed');
}
// 使用实拍本身的绘制信息，不为采集成本另开场景或重放路线。
type Snapshot=ReturnType<WorldGame['open']>;
async function readyForShot(p:Page,name:string,width:number,seed:string,snapshot:Snapshot) {
  await p.waitForFunction(()=>{
    const stage=document.querySelector<HTMLElement>('#stage');
    const mode=stage?.dataset.render;
    if (mode==='flat') return document.querySelector('#flat[data-art-state=flat]')!==null;
    return mode==='three' && document.querySelector('#world:is([data-art-state=ready],[data-art-state=fallback]):not([data-moving])')!==null;
  });
  const info=await p.locator('#stage').evaluate(async stage=>{
    const mode=stage.dataset.render;
    const canvas=stage.querySelector<HTMLCanvasElement>(mode==='three'?'#world':'#flat')!;
    const d=canvas.dataset;
    const endpoint='/scene-assets/library.js';
    const ledger=mode==='three'?(await import(endpoint)).mountedScene(canvas):null;
    if(mode==='three' && !ledger) throw new Error('实拍挂点已撤回');
    const viewFile=mode==='three'?'/view.js':'/flat.js';
    const api=await import(viewFile);
    const pose=mode==='three'?api.inspectView(canvas):api.inspectSketch(canvas);
    const {actors,faces,directions,scale,viewWidth,opening,active,origin}=pose;
    const pixel=JSON.parse(d.footPixel!) as [number,number];
    return {mode,angle:stage.dataset.angle,foot:stage.dataset.foot,renderedFoot:d.foot,detail:d.detail,
      pixel,w:stage.clientWidth,h:stage.clientHeight,
      pose:{actors,faces,directions,scale,viewWidth,opening,active,origin},
      sight:d.sight,light:d.light,cutaway:d.cutaway,version:document.querySelector('main')!.dataset.version,
      sites:(ledger?.sites??[]) as {site:string;orders:string[];world:{lo:number[];hi:number[]}|null}[],
      components:ledger?.components??[],resources:ledger?.resources??[],
      title:document.querySelector('#site')?.textContent,
      state:d.artState,issues:d.artErrors,orders:d.artOrders?.split(' ').filter(Boolean)??[],
      kits:d.artKits?.split(' ').filter(Boolean)??[],cost:d.artCost?JSON.parse(d.artCost):null};
  });
  const {frame,weather,calendar,here,space}=snapshot.scene;
  assert.equal(info.version,String(snapshot.state.version));
  costs.push({name,width,seed,...info,branch:snapshot.branchId,area:frame.area,scene:frame.scene,layout:frame.layout,
    section:frame.section,deck:space.deck?.id,worldFoot:frame.foot,ticks:snapshot.state.ticks,
    source:here.source,calendar,weather,actions:snapshot.steps,amount:snapshot.state.jug});
  assert.equal(info.foot,info.renderedFoot,name+' 落脚点');
  if(info.detail!=='close') {
    const [x,y]=info.pixel;
    assert.ok(x>=0 && x<=info.w && y>=0 && y<=info.h,name+' 旅人落脚点在画布外');
  }
  if(info.mode==='three') {
    assert.equal(info.state,'ready',name+' 采用了简化件 '+info.issues);
    assert.ok(info.cost?.calls>0 && info.cost.triangles>0 && info.cost.geometries>0,name+' 缺实绘记录');
    for(const batch of info.kits) assert.ok(Object.hasOwn(sceneKits,batch),name+' 未登记工厂 '+batch);
    for(const ref of info.orders) {
      const [order,number]=ref.split('@'),record=editions.get(order!);
      assert.ok(record && record.version===Number(number) && info.kits.includes(record.batch),name+' 未验工件 '+ref);
      assert.ok(installed.has(order!),name+' 备用件误入现场 '+ref);
      seen.add(ref);
    }
    assert.deepEqual(new Set(info.sites.flatMap(v=>v.orders)),new Set(info.orders));
    if(info.sight==='dark') {
      assert.deepEqual(info.kits,[],name+' 暗处加载了远处布景');
      assert.equal(info.orders.length,0);
      assert.equal(info.light,undefined);
    } else assert.ok(info.orders.length,name+' 未装配场景实物');
    if(name==='stairs') assert.ok(info.orders.includes('WAY-05@2') && info.orders.includes('WAY-06@2'));
    if(name==='rung') assert.ok(info.orders.includes('WAY-13@1') && info.orders.includes('WAY-14@1'));
    if(name.startsWith('shaft-')) {
      for(const id of ['WAY-05@2','WAY-06@2','WAY-13@1','WAY-14@1']) assert.ok(info.orders.includes(id),id);
    }
    if(name==='wild') {
      assert.equal(info.detail,'battle');
      const {wilderness}=snapshot.scene;
      if(wilderness && 'terrainV4' in wilderness && wilderness.terrainV4) {
        assert.ok(frame.metre,'V4 野地未使用米制坐标');
        // V4 地表和 field/* 静态模型不记旧地块工单。核对「勘查6」实装的远景、地标和灯具。
        for(const [prefix,order] of [['horizon/','FAR-03@2'],['landmark/cairn','MRK-04@1'],['device/light','LIT-01@1']] as const) {
          assert.ok(info.sites.some(({site,orders,world})=>site.startsWith(prefix) && orders.includes(order) &&
            world && world.lo.length===3 && world.hi.length===3 && world.lo.every(Number.isFinite) &&
            world.hi.every(Number.isFinite)),'野地缺实物挂点 '+prefix+' '+order);
        }
      } else assert.ok(info.orders.some(id=>id.startsWith('GEO-')));
    }
    if(name==='store') assert.ok(info.orders.includes('OBJ-04@1'));
  }
}
async function scene(seed:string,width:number,run:(p:Page,shoot:(name:string)=>Promise<void>)=>Promise<void>,model?:{url:string;model:string}) {
  const host=await startWorld({port:0,seed,file:':memory:',kit,...(model?{model}:{})});
  const small=width<760;
  const p=await browser.newPage({viewport:{width,height:small?844:800},locale:'zh-CN',isMobile:small,hasTouch:small,reducedMotion:'reduce'});
  const cdp=await p.context().newCDPSession(p);
  const heap=async()=>(await cdp.send('Runtime.getHeapUsage')).usedSize;
  const requests={art:0,api:0,other:0};
  p.on('request',r=>{
    const path=new URL(r.url()).pathname;
    requests[path.startsWith('/scene-assets/')?'art':path==='/api'?'api':'other']++;
  });
  // 只量从本页开始请求到首次可操作、资源到齐，以及每次切换后的真实等待。
  const loads:number[]=[];
  await p.exposeFunction('recordSceneLoad',(ms:number)=>loads.push(ms));
  await p.addInitScript(()=>{
    performance.setResourceTimingBufferSize(2000);
    let start:number|undefined;
    const observe=new MutationObserver(()=>{
      const stage=document.querySelector<HTMLElement>('#stage');
      const state=stage?.dataset.render==='three'?document.querySelector<HTMLElement>('#world')?.dataset.artState:undefined;
      if(state==='loading') start??=performance.now();
      else {
        if(start!==undefined && state==='ready') {
          const record=(window as Window & {recordSceneLoad?:(ms:number)=>void}).recordSceneLoad;
          record?.(Math.round(performance.now()-start));
        }
        start=undefined;
      }
    });
    observe.observe(document,{attributes:true,subtree:true,attributeFilter:['data-render','data-art-state']});
  });
  p.on('pageerror',e=>errors.push(e.message));
  let last:Promise<Snapshot>|undefined;
  p.on('response',r=>{
    if (new URL(r.url()).pathname.startsWith('/scene-assets/') && !r.ok()) errors.push(r.status()+' '+r.url());
    if(r.ok() && new URL(r.url()).pathname==='/api' && r.request().method()==='POST' &&
       ['open','act','fork','guestSave'].includes(r.request().postDataJSON()?.op)) {
      last=r.json() as Promise<Snapshot>;
      void last.catch(error=>errors.push(String(error)));
    }
  });
  p.on('console',m=>{if (m.type()==='error' && /无法释放场景/.test(m.text())) errors.push(m.text());});
  p.setDefaultTimeout(12000);
  try {
    await p.goto(host.url);
    await p.waitForSelector('main[data-ready=yes]');
    const readyMs=await p.evaluate(()=>Math.round(performance.now()));
    assert.equal(await p.locator('#stage').getAttribute('data-render'),'three','实拍要求 WebGL，简图另验');
    await p.waitForSelector('#world[data-art-state=ready],#world[data-art-state=fallback]');
    const first=await p.evaluate(()=>{
      const gl=document.querySelector<HTMLCanvasElement>('#world')!.getContext('webgl2')!;
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      const resources=performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      return {firstMs:Math.round(performance.now()),gl:gl.getParameter(gl.VERSION),renderer:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
        resources:resources.length,encodedBytes:resources.reduce((n,r)=>n+r.encodedBodySize,0)};
    });
    const startHeap=await heap();
    const shots:string[]=[];
    await run(p, async name=>{
      assert.ok(!existsSync(join(out,name+'.jpg')),'取景同名 '+name);
      await p.waitForSelector('main:not([aria-busy=true])');
      assert.ok(last,'本次取景缺少现场回执');
      await readyForShot(p,name,width,seed,await last);
      await p.mouse.move(1,1);
      // Chrome 触屏模式会把上一处触点的高亮短暂画在新弹窗上。只在实拍时等它淡出。
      if (small) await p.waitForTimeout(300);
      await p.screenshot({path:join(out,name+'.jpg'),quality:94});
      shots.push(name);
      console.log(name,width,await p.locator('#site').textContent(),await p.locator('#loc').textContent());
    });
    sessions.push({seed,width,readyMs,...first,requests,loads,startHeap,endHeap:await heap(),shots});
  } finally {await p.close();await host.close();}
}
try {
  console.log('Chrome',browser.version());
  await scene('阶上第22',320,clearDoor);
  await scene('斜坡与木窗',320,async(p,shot)=>{
    await switchTo(p,'flat');
    await findLoft(p,async name=>{
      // 找路途中会刷新。抵达后把同一落点的立体和简图都留下。
      if (name==='annex-loft') return pair(p,shot,'annex-loft-3d',name);
      assert.equal(await p.locator('#stage').getAttribute('data-render'),'flat');
      await shot(name);
    });
  });
  const annexModel=await mockModel(roomReply);
  try {await scene('薄荷糖',1280,findPassage,annexModel.options);}
  finally {await annexModel.close();}
  await scene('冷杉之下',1366,async(p,shot)=>{
    await shot('street');
    await clickReturnFlight(p);
    await p.waitForSelector('main[data-floor=path]');
    await p.reload();
    await p.waitForSelector('main[data-ready=yes][data-floor=path]');
    await p.locator('#send').click();
    await p.waitForSelector('#story [data-page]');
    assert.match(await p.locator('#story').innerText(),/第 16 级/);
    await pair(p,shot,'stairs');
  });
  await scene('翻身7',1366,async(p,shot)=>{
    await p.click('#lamp');
    await p.waitForSelector('main[data-version="1"]');
    await p.click('[data-way=down]');
    await p.waitForSelector('[data-floor="-1"]');
    await p.click('[data-tab=objects]');
    await p.click('[data-part=chest]');
    await p.click('[data-op=lid]');
    await p.click('[data-op=study]');
    await p.waitForSelector('[data-examined=yes]');
    await shot('store');
  });
  await scene('勘查6',1280,async(p,shot)=>{
    await p.click('#lamp');
    await p.waitForSelector('main[data-version="1"]');
    await p.click('[data-tab=route]');
    await p.locator('[data-go][data-boundary=wild]').first().click();
    await p.click('#confirm');await p.waitForSelector('main[data-version="2"]');
    await p.click('[data-move=enter]');
    await p.click('#confirm');await p.waitForSelector('[data-cell="6"]');
    await pair(p,shot,'wild');
  });
  await scene('低地的回声',390,async(p,shot)=>{
    await p.locator('[data-op=shift]').tap();
    await p.locator('#confirm').tap();
    await p.waitForSelector('main[data-version="1"]');
    await p.getByRole('button',{name:'休息到清晨'}).tap();
    await p.locator('.periods summary').tap();
    await shot('morning');
  });
  const place={...studio,zones:studio.zones.map(z=>({...z,access:z.way==='up'?'ladder':'straight'}))};
  const model=await mockModel(()=>JSON.stringify({place}));
  try {
    await scene('小巷的蓝布',1280,async(p,shot)=>{
      const v=reader(p);
      await filmPage(p,{name:'提灯爬直梯，行至第六档重新打开，熄灯后按原路下行'},[1,6,8],
        'ladder','standalone-mock-model','小巷的蓝布');
      await v.choose('model');await v.ask(askStudio);
      await v.click('#offer');await v.click('#confirm');await v.version(1);
      await v.click('#lamp');await v.version(2);
      await v.el('[data-go]').filter({hasText:studio.name}).click();await v.click('#confirm');await v.version(3);
      for(let i=0;i<4;i++) {
        await shot('shaft-'+i);
        await v.click('#right');
      }
      await p.emulateMedia({reducedMotion:'no-preference'});
      await v.click('[data-way=up]');await v.version(4);
      await shot('errand-person');
      await p.emulateMedia({reducedMotion:'reduce'});
      await v.click('[data-op=accept]');await v.click('#confirm');await v.version(5);
      await p.getByRole('button',{name:'查看路线'}).click();
      await v.click('[data-errand-step]');await v.version(6);
      await shot('errand-route');
      await v.click('[data-errand-step]');await v.version(7);
      await v.click('[data-seek=basket]');await v.click('[data-op=study]');await v.version(8);
      assert.match(await v.el('#detail').innerText(),/回到晾布间/);
      await shot('errand-proof');
      await v.click('[data-errand-step]');await v.click('[data-errand-step]');await v.version(10);
      await v.click('[data-op=report]:not([data-give])');
      const reply=p.waitForResponse(r=>r.url().endsWith('/api') && r.request().postDataJSON()?.op==='act');
      await v.click('#confirm');await v.version(11);
      assert.equal(model.prompts.length,1);
      await climb(p,shot,await (await reply).json());
    },model.options);
  } finally {model.close();}
  await scene('巷子里的香味',320,async(p,shot)=>{
    const v=reader(p);
    await v.click('[data-tab=route]');await v.click('#search');
    await v.el('#placeName').fill('香料铺');
    await v.el('#template').selectOption('workshop');await v.el('#direction').selectOption('down');
    await v.el('#zone').fill('贮藏间');await v.el('#withErrand').selectOption('auto');
    await v.click('#propose');await v.click('#confirm');
    await v.click('#lamp');await v.version(2);
    await v.el('[data-go]').filter({hasText:'香料铺'}).tap();await v.click('#confirm');
    await v.click('[data-op=accept]');await v.click('#confirm');await v.version(4);
    await v.click('[data-give=resin]');await v.el('#confirm').waitFor();
    await shot('errand-item');
  });
  for (const width of [1280,320]) await scene(width===1280?'针线篓':'针线篓1',width,async(p,shot)=>{
    const {el,click,version}=reader(p);
    await click('[data-tab=route]');await click('#search');
    await el('#placeName').fill('修伞铺');await el('#template').selectOption('workshop');
    await el('#direction').selectOption('west');await el('#zone').fill('零件库');
    await el('#withErrand').selectOption('clue');await click('#propose');await click('#confirm');
    await el('[data-go]').filter({hasText:'修伞铺'}).click();await click('#confirm');
    await click('#lamp');await click('[data-way=west]');await version(4);
    await click('[data-tab=objects]');await click('[data-part=chest]');await click('[data-op=lid]');
    await click('[data-store=amber]');await click('[data-op=study]');await click('[data-op=lid]');
    await click('[data-way=east]');await click('[data-tab=route]');await click('[data-go]');await click('#confirm');
    await version(10);await click('[data-tab=bag]');
    assert.match(await el('#detail').innerText(),/修伞铺 · 零件库 · 木箱.*暖石 × 1/s);
    await el('[data-stored]').scrollIntoViewIfNeeded();
    if (width===1280) await shot('revisit-bag');
    await click('[data-stored]');await click('#confirm');await version(11);
    await p.reload();await version(11);
    assert.match(await el('[data-next-route]').innerText(),/向西到零件库/);
    if (width===320) await shot('revisit-return');
    await click('[data-next-route]');await click('#confirm');await version(12);
    await click('[data-find-stored]');
    assert.equal(await el('[data-take]').count(),0);
    await click('[data-op=lid]');await click('[data-take=amber]');await version(14);
    await click('[data-tab=bag]');assert.equal(await el('[data-stored]').count(),0);
    await click('[data-way=east]');await version(15);
    if (width===1280) await shot('revisit-options');
    await click('[data-motive=seal]');
    if (width===1280) await shot('revisit-preview');else await shot('revisit-mobile');
    await click('#confirm');await version(16);
    if (width===1280) await shot('revisit-encounter');
    await click('[data-op=accept]');await click('#confirm');await version(17);
    // 寄存的木箱和委托人要核对的物件可能不同。读实际的委托路线，不把开箱当作已查过其他物件。
    let n=17;
    if(!await el('[data-op=report]:not([data-give])').count()) {
      await p.getByRole('button',{name:'查看路线'}).click();
      await click('[data-errand-step]');await version(++n);
      assert.equal(await el('#site').innerText(),'零件库');
      const on=await el('[data-seek]').getAttribute('data-seek');
      assert.ok(on && on!=='chest','反复查看同一已核对的木箱不应再次消耗步骤');
      await click('[data-seek]');await click('[data-op=study]');await version(++n);
      assert.match(await el('[data-examined=yes]').innerText(),/记号指向修伞铺/);
      await click('[data-errand-step]');await version(++n);
      console.log(width,'按本次委托另查',on);
    } else console.log(width,'沿用先前查过的木箱记号');
    await click('[data-op=report]:not([data-give])');
    await click('#confirm');await version(++n);assert.match(await el('#detail').innerText(),/结清/);
  });
  for(const mobile of [false,true]) await scene(mobile?'红围裙':'翻身7',mobile?320:1280,
    (p,shoot)=>lightPlay(p,mobile,shoot));
  assert.deepEqual(errors,[]);
  completed=true;
} finally {
  const observed=[...seen].sort();
  const pending=[...installed].filter(id=>!seen.has(id+'@'+editions.get(id)?.version)).sort();
  const data={completed,worldVersion,browser:browser.version(),observed,pending,sessions,costs};
  await browser.close();
  writeFileSync(join(out,'scene-cost.json'),JSON.stringify(data,null,2)+'\n');
}
