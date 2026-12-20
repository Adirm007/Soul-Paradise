// M10.14h 的单一性能采样入口。仅记录本次前台调用与实走回执，浏览器回调不等于显示器呈现。
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {existsSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {promisify} from 'node:util';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {worldVersion} from '../../src/world/edition.ts';
import {weatherKit} from './world-weather.ts';
import {validateLibrary} from '../../src/world/library.ts';

const target=resolve(process.argv[2]??'scene-graphics-M10.14.json');
assert.ok(!existsSync(target) && !existsSync(target+'.jsonl'),'请选择新的记录文件，保留上次采样的逐段原件');
const seed=process.argv[3]??'过雨以后／前台取样';
const coldOnly=process.argv[4];
assert.ok(!coldOnly || coldOnly==='--cold-only=1920','可选 --cold-only=1920 补记中断前已采满两段的标准档冷启');
const duration=60000;
const profiles=[
  {width:1920,height:1080,quality:'standard',targetHz:60,p95:20},
  {width:1366,height:800,quality:'compact',targetHz:30,p95:40},
  {width:390,height:844,quality:'compact',targetHz:30,p95:40,emulated:true},
];
const kit=weatherKit('rain',96);
kit.opening.lampLife=96; // 20 次进门与出门的可见资源集保持一致。替换表与正式资料分列。
validateLibrary(kit);
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const result={worldVersion,seed,browser:browser.version(),platform:process.platform,
  started:new Date().toISOString(),kit:kit.version,campaign:kit.campaign.version,
  climate:kit.climates,opening:{lampLife:kit.opening.lampLife},
  timing:'实际绘制的前台 requestAnimationFrame 回调。显示器呈现间隔未测。立即重画单列，不计作回调。',
  columns:['callbackStartMs','cpuSubmitMs','moving','degradation','calls','triangles','textures','geometries','targets',
    'immediate','callbackIntervalMs','walkingIntervalMs','particles','holds','objects','sheets'],
  mode:coldOnly??'full',profiles:[],memory:[],issues:[]};
// 每段完成就保存原始回调和恢复计数。断电时保留已取到的段，末尾文件单独报告全程是否走完。
function milestone(stage,summary) {
  const time=new Date().toISOString();
  const record={stage,time,summary};
  writeFileSync(target+'.jsonl',JSON.stringify(record)+'\n',{flag:'a'});
  console.log(time,stage,summary?.summary?.callbackIntervals??'');
}
const three='#stage[data-render=three] #world[data-art-state=ready]';
const ready=page=>page.waitForSelector(three);
const clock=(page,fn='renderReport')=>page.evaluate(async fn=>{
  const module=await import('/render-clock.js');
  return module[fn](document.querySelector('#stage'));
},fn);
const state=page=>page.evaluate(()=>({
  version:document.querySelector('main').dataset.version,
  foot:document.querySelector('#stage').dataset.foot,worldFoot:document.querySelector('#stage').dataset.worldFoot,
  layout:document.querySelector('#stage').dataset.layout,section:document.querySelector('#stage').dataset.section,
  here:document.querySelector('#site').textContent,angle:document.querySelector('#stage').dataset.angle,
}));
const percentile=(sorted,p)=>sorted[Math.max(0,Math.ceil(sorted.length*p)-1)];
const round=n=>Math.round(n*100)/100;
function describe(values) {
  if(!values.length) return null;
  const rows=values.toSorted((a,b)=>a-b);
  return {median:round(percentile(rows,.50)),p95:round(percentile(rows,.95)),max:round(rows.at(-1))};
}
function summarize(run,profile,moving) {
  const rows=run.samples,all=rows.map(r=>r[10]).filter(d=>d>0);
  const dt=moving?rows.map(r=>r[11]).filter(d=>d>0):all;
  const elapsed=dt.reduce((n,v)=>n+v,0);
  const p=describe(dt),hz=elapsed?1000*dt.length/elapsed:0;
  const draws=rows.filter(r=>!r[9] && !!r[2]===moving);
  const distribution=i=>describe(draws.map(row=>row[i]));
  return {actualPresentation:null,elapsedMs:round(elapsed),callbacks:dt.length,callbackHz:round(hz),
    sampleDurationMs:round(run.end-run.start),allCallbackIntervals:describe(all),callbackIntervals:p,
    immediate:rows.filter(r=>r[9]).length,immediateSubmitMs:describe(rows.filter(r=>r[9]).map(r=>r[1])),
    longFrames:dt.filter(n=>n>profile.p95).length,allOver50:all.filter(n=>n>50).length,
    over50:dt.filter(n=>n>50).length,cpuSubmitMs:distribution(1),degradation:distribution(3),
    calls:distribution(4),triangles:distribution(5),textures:distribution(6),geometries:distribution(7),targets:distribution(8),
    particles:distribution(12),holds:distribution(13),objects:distribution(14),sheets:distribution(15),
    coverage:elapsed>=duration && !run.suspensions && draws.length>0 &&
      rows.every(r=>r[12]>0) && run.final.quality===profile.quality && run.final.loops===1,
    budget:!!p && p.p95<=profile.p95 && hz>=profile.targetHz-.5};
}

async function capture(page,op,perform,timing) {
  const waiter=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='POST' &&
    r.request().postDataJSON()?.op===op);
  // 从发起确认点击计时。响应头到达、界面就绪和材质到齐分列，含自动化等待，不作服务器耗时。
  const started=performance.now();
  const elapsed=()=>Math.round((performance.now()-started)*10)/10;
  const observed=waiter.then(response=>{
    if(timing) timing.responseMs=elapsed();
    return response;
  });
  const [response]=await Promise.all([observed,perform()]);
  assert.ok(response.ok(),op+' '+response.status());
  const data=await response.json();
  if(op==='act') assert.ok(data.result.ok,JSON.stringify(data.result));
  await page.waitForSelector('main[data-ready=yes][data-version="'+data.state.version+'"]:not([aria-busy=true])');
  if(timing) timing.interfaceMs=elapsed();
  return data;
}
async function select(page,id,value) {
  await page.locator('#'+id).evaluate((node,key)=>{
    node.value=key;node.dispatchEvent(new Event('change',{bubbles:true}));
  },value);
}
async function facts(page) {
  const stats=await clock(page);
  const detail=await page.evaluate(async()=>{
    const screen=document.querySelector('#world');
    const lib=await import('/scene-assets/library.js');
    return {cost:JSON.parse(screen.dataset.artCost??'null'),holds:lib.resourceUsage(),
      mounted:lib.mountedScene(screen)?.sites.length??0};
  });
  return {...await state(page),loops:stats.loops,...detail};
}
function keyFor(snapshot,last) {
  const {foot,deck,adjacent}=snapshot.scene.space;
  const options=adjacent.filter(p=>p.y===foot.y &&
    Math.abs(p.x-deck.x)<=deck.halfWidth && Math.abs(p.z-deck.z)<=deck.halfDepth &&
    Math.abs(p.x-foot.x)+Math.abs(p.z-foot.z)===1);
  assert.ok(options.length,'没有同层的连续平地');
  const key=p=>p.x>foot.x?'d':p.x<foot.x?'a':p.z>foot.z?'s':'w';
  const next=options.find(p=>key(p)===last)??options.find(p=>key(p)===({a:'d',d:'a',w:'s',s:'w'})[last])??options[0];
  return key(next);
}
async function sample(page,profile,snapshot,moving,out) {
  await page.bringToFront();
  await page.focus('#world');
  const begin=await clock(page,'beginTiming');
  const path=[];
  let last,now=begin;
  const start=Date.now();
  let notice=15000;
  while((moving?now.walkingMs:now.intervalMs)<duration || !now.intervalMs) {
    if(Date.now()-start>8*duration) throw Error('未采满前台 60 秒，检查休眠、图形上下文和长帧');
    if(moving) {
      last=keyFor(snapshot,last);
      snapshot=await capture(page,'act',()=>page.keyboard.press(last));
      const {frame,weather}=snapshot.scene;
      assert.equal(weather.kind,'rain');
      assert.ok(frame.kind==='town' && snapshot.scene.space.deck);
      path.push([snapshot.state.version,snapshot.state.ticks,last,snapshot.scene.space.foot.key,frame.section]);
    } else await page.waitForTimeout(Math.max(100,Math.min(5000,duration-(now.intervalMs??0))));
    now=await clock(page);
    assert.equal(now.quality,profile.quality);
    if((moving?now.walkingMs:now.intervalMs)>=notice) {
      console.log(profile.width,moving?'步行':'静止',Math.floor(now.intervalMs),Math.floor(now.walkingMs),now.frames);
      notice+=15000;
    }
  }
  const run=await clock(page,'endTiming');
  const summary=summarize(run,profile,moving);
  out[moving?'walking':'idle']={summary,path,run};
  milestone(profile.width+(moving?'/walking':'/idle'),{summary,path,run});
  assert.ok(summary.coverage,'采样期间发生挂起、降水中断或未满 60 秒');
  if(!summary.budget) result.issues.push({width:profile.width,moving,reason:'前台回调预算待复核',summary});
  return snapshot;
}

function watch(page,out) {
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>out.errors.push(e.message));
  page.on('console',m=>{
    if(/无法释放场景|场景采用简化件|道具图集未能载入|Shader Error|VALIDATE_STATUS|立体地图已暂停|WebGL.*INVALID/i.test(m.text()))
      out.errors.push(m.text());
  });
}
async function go(page,snapshot,number,timing) {
  const exit=snapshot.scene.exits.find(e=>e.exit===number);
  assert.ok(exit,'缺少原门号 '+number);
  await page.click('[data-tab=route]');
  const gates=page.locator('[data-go="'+exit.id+'"]');
  const exact=page.locator('[data-go="'+exit.id+'"][data-exit="'+number+'"]');
  await ((await exact.count())===1?exact:gates).click();
  const started=performance.now();
  const next=await capture(page,'act',()=>page.click('#confirm'),timing);
  assert.equal(next.scene.here.id,exit.id);
  assert.equal(next.steps.at(-1)?.crossing?.exit,number);
  await ready(page);
  timing.readyMs=Math.round((performance.now()-started)*10)/10;
  return next;
}

async function recover(page,out,memory) {
  await page.route('**/scene-assets/WAY-01/v1/maps/setts.png',route=>route.abort('failed'),{times:1});
  let snapshot=await capture(page,'open',()=>page.goto(out.url));
  await page.waitForSelector('#world[data-art-state=fallback]');
  out.failed=await page.locator('#world').getAttribute('data-art-errors');
  assert.match(out.failed,/WAY-01/);
  const origin=await state(page);
  await page.click('#mapMode');await page.waitForSelector('#stage[data-render=flat]');
  assert.deepEqual(await state(page),origin);
  await page.click('#mapMode');await ready(page);
  assert.deepEqual(await state(page),origin);
  assert.match(await page.locator('#world').getAttribute('data-art-orders'),/WAY-01@/);
  await memory('street');
  await select(page,'motion','reduced');
  if(!snapshot.state.on) snapshot=await capture(page,'act',()=>page.click('#lamp'));
  const door=snapshot.scene.exits.find(e=>e.kind==='door' && !e.locked);
  assert.ok(door,'街口缺少可进入的独立房门');
  out.exit=door.exit;
  out.cycles=[];
  for(let i=0;i<20;i++) {
    const arrival={inside:{},street:{}};
    const interior=await go(page,snapshot,door.exit,arrival.inside);
    assert.notEqual(interior.scene.frame.layout,origin.layout);
    const inside=await facts(page);
    snapshot=await go(page,interior,door.exit,arrival.street);
    assert.equal(snapshot.scene.frame.layout,origin.layout);
    const street=await facts(page);
    out.cycles.push({cycle:i+1,ticks:snapshot.state.ticks,inside,street,arrival});
    milestone('cycle/'+(i+1),out.cycles.at(-1));
    if([5,10,15].includes(i+1)) await memory('after-'+(i+1));
    for(const v of [inside,street]) assert.ok(v.loops===0 && v.holds.every(h=>h.users>0 && !h.pending));
  }
  for(const phase of ['inside','street']) {
    const list=out.cycles.map(c=>c[phase]);
    const warm=list.slice(3,8),tail=list.slice(-5);
    for(const key of ['holds','objects','sheets','targets','textures','geometries']) {
      const top=Math.max(...warm.map(v=>v.cost[key]));
      const continued=tail.every((v,i)=>v.cost[key]>top && (!i || v.cost[key]>tail[i-1].cost[key]));
      if(continued) result.issues.push({phase,key,reason:'同一房间反复进出时资源持续增长',
        values:list.map(v=>v.cost[key])});
    }
    const held=v=>v.holds.map(x=>[x.batch,x.users]).sort();
    for(const v of tail) assert.deepEqual(held(v),held(list[3]),phase+' 持有者没有回到预热后的数量');
  }
  await select(page,'motion','auto');
  out.beforeLoss=await facts(page);
  const before=await state(page);
  await memory('after-20');
  const canLose=await page.evaluate(()=>{
    const gl=document.querySelector('#world').getContext('webgl2');
    window.lossTool=gl.getExtension('WEBGL_lose_context');
    window.lossTool?.loseContext();return !!window.lossTool;
  });
  assert.ok(canLose,'当前图形驱动不提供 WEBGL_lose_context，未测恢复');
  await page.waitForSelector('#stage[data-render=flat]');
  assert.ok(await page.isDisabled('#mapMode'));
  assert.deepEqual(await state(page),before);
  out.flat=await facts(page);
  assert.equal(out.flat.holds.length,0);
  assert.equal(out.flat.loops,1);
  await memory('flat');
  await page.evaluate(()=>window.lossTool.restoreContext());
  await ready(page);assert.ok(await page.isEnabled('#mapMode'));
  out.afterRestore=await facts(page);
  assert.deepEqual(await state(page),before);
  assert.equal(out.afterRestore.loops,1);
  const held=v=>v.holds.map(e=>[e.batch,e.users,e.pending]).sort();
  assert.deepEqual(held(out.afterRestore),held(out.beforeLoss));
  for(const key of ['holds','objects','sheets','targets','actors'])
    assert.equal(out.afterRestore.cost[key],out.beforeLoss.cost[key],key+' 恢复后与丢失前不一致');
  await memory('restored');
  // 看清驱动的延迟回收。屏幕保持同一帧状态，继续正常下雨与呼吸，不强制 GC。
  out.settling=[];
  const sinceRestore=performance.now();
  for(const seconds of [10,20,30]) {
    await page.waitForTimeout(Math.max(0,seconds*1000-(performance.now()-sinceRestore)));
    const at='restored+'+seconds+'s',elapsedMs=Math.round(performance.now()-sinceRestore);
    const current=await facts(page);
    assert.deepEqual(await state(page),before);
    assert.equal(current.loops,1);
    assert.deepEqual(held(current),held(out.beforeLoss));
    for(const key of ['holds','objects','sheets','targets','actors'])
      assert.equal(current.cost[key],out.beforeLoss.cost[key],key+' 静置后计数发生变化');
    await memory(at);
    out.settling.push({at,elapsedMs,current});
    milestone(at,out.settling.at(-1));
  }
}

try {
  milestone('environment',result);
  const cdp=await browser.newBrowserCDPSession();
  // 只取本次 Chrome 子进程的计数器。没有可用的专用内存计数时保留空数组。
  async function memory(at) {
    if(process.platform!=='win32') return;
    const {processInfo}=await cdp.send('SystemInfo.getProcessInfo');
    const gpu=processInfo.find(p=>p.type.toLowerCase()==='gpu')?.id;
    if(!Number.isSafeInteger(gpu) || gpu<=0) return;
    const command='$ErrorActionPreference="Stop"; Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory '+
      '-Filter "Name LIKE \'pid_'+gpu+'[_]%\'" | Select-Object DedicatedUsage,SharedUsage,TotalCommitted | ConvertTo-Json -Compress';
    try {
      const {stdout}=await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,timeout:12000});
      if(!stdout.trim()) return;
      const counts=[JSON.parse(stdout)].flat();
      const sum=key=>counts.reduce((n,row)=>n+Number(row[key]),0);
      result.memory.push({at,dedicated:sum('DedicatedUsage'),shared:sum('SharedUsage'),committed:sum('TotalCommitted')});
    } catch {console.log('未能读取本次浏览器 GPU 进程内存。');}
  }

  for(const profile of profiles) {
    const {width,height,quality}=profile;
    const host=await startWorld({file:':memory:',port:0,seed,kit});
    const page=await browser.newPage({viewport:{width,height},isMobile:!!profile.emulated,
      hasTouch:!!profile.emulated,deviceScaleFactor:profile.emulated?2:1,reducedMotion:'no-preference'});
    const out={...profile,errors:[]};
    result.profiles.push(out);
    watch(page,out);
    try {
      await page.addInitScript(key=>localStorage.setItem('soul-paradise/world-map/quality',key),quality);
      const start=await capture(page,'open',()=>page.goto(host.url));
      await ready(page);
      out.cold=await page.evaluate(()=>{
        const screen=document.querySelector('#world'),gl=screen.getContext('webgl2');
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        return {ms:performance.now(),renderer:gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
          dpr:devicePixelRatio,stage:[screen.clientWidth,screen.clientHeight],buffer:[screen.width,screen.height]};
      });
      assert.equal(start.scene.weather.kind,'rain');
      out.content=start.content;
      out.start={...await state(page),area:start.scene.area,ticks:start.state.ticks,weather:start.scene.weather};
      await select(page,'quality',quality);
      await page.waitForSelector('#stage[data-quality='+quality+']');
      milestone(width+'/cold',out);
      if(coldOnly===`--cold-only=${width}`) {
        out.coldOnly=true;
        assert.deepEqual(out.errors,[]);
        continue;
      }
      await sample(page,profile,start,false,out);
      const end=await sample(page,profile,start,true,out);
      assert.equal(end.state.ticks,start.state.ticks,'同层步行不应推动地区段钟');
      assert.equal(end.scene.frame.layout,start.scene.frame.layout);
      assert.deepEqual(out.errors,[]);
    } catch(e) { result.issues.push({width,reason:e.message,at:e.stack});milestone('failed/'+width,result.issues.at(-1)); }
    finally {await page.close();await host.close();}
  }
  const host=await startWorld({file:':memory:',port:0,seed,kit});
  const page=await browser.newPage({viewport:{width:1366,height:800},reducedMotion:'no-preference'});
  const out=result.recovery={url:host.url,errors:[]};
  watch(page,out);
  try {
    await recover(page,out,memory);
    assert.deepEqual(out.errors,[]);
    milestone('restored',{beforeLoss:out.beforeLoss,flat:out.flat,afterRestore:out.afterRestore,memory:result.memory});
  }
  catch(e) {result.issues.push({recovery:true,reason:e.message,at:e.stack});milestone('failed/recovery',result.issues.at(-1));}
  finally {delete out.url;await page.close();await host.close();}
} finally {
  await browser.close();
  result.finished=new Date().toISOString();
  writeFileSync(target,JSON.stringify(result)+'\n',{flag:'wx'});
  console.log('前台绘制回调与回收记录',target);
  for(const row of result.profiles) console.log(row.width,row.quality,'连续降水静止',row.idle?.summary,'连续步行',row.walking?.summary);
  if(result.issues.length) {console.error(result.issues);process.exitCode=1;}
}
