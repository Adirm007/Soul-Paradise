import assert from 'node:assert/strict';
import {test,type TestContext} from 'node:test';
import {chromium,type Page} from 'playwright-core';
import {atlas,journal,landing} from '../../src/world/cities/index.ts';
import {library} from '../../src/world/library.ts';
import {citySpace} from '../../src/world/scene-space.ts';
import {startWorld} from '../../src/world/server.ts';
import {observe,status} from '../../src/world/simulation.ts';
import {inspectConsole} from '../fixtures/v2-browser.ts';
import {observeCity,readArt,readPngProbe} from '../fixtures/v2-observer.mjs';
import {clear} from '../fixtures/v2-render.ts';
import {reg,start,view} from '../fixtures/v2-world.ts';
import {circuit,cities,reproduction,type SwitchSnapshot} from '../fixtures/v4-switch.ts';

async function isolatedPage(t:TestContext,extraArgs:string[]=[]) {
  const app=await startWorld({port:0,file:':memory:',seed:'星穗'});
  t.after(()=>app.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader',...extraArgs]});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1,reducedMotion:'reduce'});
  page.setDefaultTimeout(120000);
  // 保留正式 DOM、模块和资源请求，仅停掉 app.js 的自动开局，确保只有一个 startStage。
  await page.route('**/app.js',r=>r.fulfill({contentType:'text/javascript',body:''}),{times:1});
  return {page,url:app.url};
}

test('P0-12 A · 隔离页重复安装探针，关闭位图后准确指认上传和零尺寸分配',async t=>{
  const {page,url}=await isolatedPage(t),errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.goto(url);
  // 只在负例页替换最底层的驱动提交。用真实位图和 WebGL 原型，避免浏览器差异产生额外 GL 错误。
  const calls=await page.evaluateHandle(()=>{
    const calls:string[]=[],proto=WebGL2RenderingContext.prototype;
    proto.texSubImage2D=()=>{calls.push('upload');};
    proto.texStorage2D=()=>{calls.push('storage');};
    return calls;
  });
  await page.evaluate(observeCity);
  const source=await page.evaluateHandle(async()=>{
    const image=await createImageBitmap(new ImageData(2,2));
    (window as typeof window&{trackPng:(image:ImageBitmap,file:string)=>void}).trackPng(image,'probe/closed.png');
    return image;
  });
  await page.evaluate(observeCity);
  await source.evaluate(image=>{
    const canvas=document.createElement('canvas');
    canvas.id='negative';
    const gl=canvas.getContext('webgl2')!;
    const upload=()=>gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
    upload();
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,2,2);
    image.close();
    upload();
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,0,2);
  });
  const probe=await page.evaluate(readPngProbe);
  assert.deepEqual(await calls.jsonValue(),['upload','storage','upload','storage']);
  assert.deepEqual([probe.tracked,probe.closed,probe.detachedUploads.length,probe.invalidStorage.length],[1,1,1,1]);
  const [bad]=probe.detachedUploads,[storage]=probe.invalidStorage;
  assert.deepEqual([bad.file,bad.rev,bad.closedAt,bad.canvas,bad.width,bad.height],['probe/closed.png',0,0,'negative',0,0]);
  assert.match(bad.closeStack,/Error/);
  assert.deepEqual([storage.method,storage.width,storage.height],['texStorage2D',0,2]);
  assert.equal(errors.length,2);
  for(const error of errors) assert.match(error,/^detached bitmap/);
});

type Usage={batch:string;users:number;pending:boolean};
type Renderer={domElement:HTMLCanvasElement;getContext():WebGL2RenderingContext;
  info:{memory:{textures:number;geometries:number}}};

// 保留每个画布第一次提交的 renderer 身份。野地有自己的 world 画布，不能替换城市 renderer。
async function mount() {
  const T=await import('/three.module.js' as string);
  const {kitRevision,loadKits}=await import('/scene-assets/models.js' as string);
  const {resourceUsage}=await import('/scene-assets/library.js' as string);
  const {inspectView}=await import('/view.js' as string);
  const {startStage}=await import('/stage.js' as string);
  const el=(id:string)=>document.getElementById(id)!;
  const stage=el('stage'),renderers=new Map<string,Renderer>();
  let replaced=false,frame:{canvas:HTMLCanvasElement;rev:number;blend:number}|undefined;
  const previous=T.Scene.prototype.onAfterRender;
  T.Scene.prototype.onAfterRender=function(renderer:Renderer,scene:any,camera:any,...rest:unknown[]) {
    previous?.call(this,renderer,scene,camera,...rest);
    if(!camera.isPerspectiveCamera||!camera.userData.hd2d||scene.overrideMaterial) return;
    const canvas=renderer.domElement;
    if(!renderers.has(canvas.id)) renderers.set(canvas.id,renderer);
    if(renderers.get(canvas.id)!==renderer) replaced=true;
    frame={canvas,rev:kitRevision(),blend:camera.userData.hd2d.blend};
  };
  document.body.append(stage,el('mapMode'));
  Object.assign(stage.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',zIndex:'10'});
  Object.assign(el('mapMode').style,{position:'fixed',right:'8px',top:'8px',zIndex:'11'});
  localStorage.setItem('soul-paradise/world-map/quality','standard');
  // 复现画廊的预载顺序。这里不能用 holdBatch，额外的票会掩盖换城释放问题。
  await loadKits();
  const liveStage=await startStage(()=>{});
  const resources=()=>({kitRevision:kitRevision() as number,usage:resourceUsage() as Usage[]});
  return {
    show(snap:SwitchSnapshot,shot:string,turn:number,dof:boolean,survey:boolean) {
      Object.assign(window,{shot});
      const url=new URL(location.href);
      if(dof) url.searchParams.delete('dof'); else url.searchParams.set('dof','0');
      history.replaceState(null,'',url);
      frame=undefined;
      liveStage.show(snap);
      if(survey) el('survey').click();
      // show 同步 flush 简图，loadCity 的 Promise 即使命中缓存也要在此栈之后才能接手。
      const gap={flat:!el('flat').hidden,...resources()};
      const current=Number(stage.dataset.angle);
      for(let i=(turn-current+4)%4;i>0;i--) el('right').click();
      return gap;
    },
    ready(block:string|undefined,layout:string|undefined,survey:boolean) {
      const canvas=el(block?'cityView':'world'),data=canvas.dataset;
      if(!frame||frame.canvas!==canvas||canvas.hidden||data.moving||!data.artCost||
        frame.blend!==1||frame.rev!==kitRevision()||!frame.rev) return false;
      if(!resources().usage.some(x=>x.batch==='hd2d'&&x.users>0&&!x.pending)) return false;
      if(survey&&(el('survey').getAttribute('aria-pressed')!=='true'||data.lod!=='1')) return false;
      if(block) return data.block===block&&data.hd2d==='high'&&JSON.parse(data.artCost).blocks===1;
      const lens=inspectView(canvas);
      return data.artState==='ready'&&lens?.layout===layout&&lens.hd2d&&lens.quality==='high';
    },
    sample() {
      const memory=renderers.get(frame!.canvas.id)!.info.memory;
      const glErrors=[];
      // 仅在帧验收点读取驱动状态，连已切到后台的画布也一起查。
      for(const [id,renderer] of renderers) {
        const gl=renderer.getContext(),code=gl.getError();
        if(code!==gl.NO_ERROR||gl.isContextLost()) glErrors.push({id,code,lost:gl.isContextLost()});
      }
      return {textures:memory.textures,geometries:memory.geometries,...resources(),glErrors,replaced,
        preference:stage.dataset.preference,quality:stage.dataset.quality,angle:Number(stage.dataset.angle),
        dof:new URL(location.href).searchParams.get('dof')!=='0'};
    }
  };
}

async function checkResources(page:Page,blocks:number,shot:string) {
  const png=await page.evaluate(readPngProbe),art=await page.evaluate(readArt);
  assert.ok(png.tracked>0,shot);
  assert.deepEqual(png.detachedUploads,[],shot+' 上传已分离位图');
  assert.deepEqual(png.invalidStorage,[],shot+' 纹理存储尺寸非法');
  assert.deepEqual([art.bad,art.orphan,art.early,art.duplicates],[[],[],[],[]],shot);
  assert.equal(art.blocks,blocks,shot);
  assert.equal(art.created-art.closed,art.live,shot);
  if(blocks) assert.ok(art.live>0&&art.actors.length>0,shot);
  else assert.equal(art.live,0,shot);
  return {tracked:png.tracked,closed:png.closed};
}

async function session(t:TestContext,extraArgs:string[]=[]) {
  const {page,url}=await isolatedPage(t,extraArgs),errors:string[]=[];
  inspectConsole(page,errors);
  page.on('console',m=>{
    if(m.type()==='warning'&&/GL_INVALID|WebGL:|HD-2D|未能|不可用|回退/.test(m.text())) errors.push(m.text());
  });
  page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url());});
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(url);
  await page.evaluate(observeCity);
  const stage=await page.evaluateHandle(mount);
  let city:SwitchSnapshot['cityScene']=null,revision=0,switches=0;
  let previousPng:Awaited<ReturnType<typeof checkResources>>|undefined;
  async function show(snap:SwitchSnapshot,shot:string,turn=0,dof=true,survey=false) {
    const next=snap.cityScene,block=next?.room?.id??next?.district,layout=snap.scene.frame?.layout;
    const gap=await stage.evaluate((s,args)=>s.show(args.snap,args.shot,args.turn,args.dof,args.survey),{snap,shot,turn,dof,survey});
    if(city&&next) {
      if(city.cityId!==next.cityId) {
        switches++;
        assert.ok(gap.flat,shot+' 未经过临时简图');
        assert.ok(gap.usage.some(e=>e.batch==='hd2d'&&e.users>0&&!e.pending),shot+' 简图期间套件失去持有者');
      }
      assert.equal(gap.kitRevision,revision,shot+' 简图或同城切换导致换代');
    }
    await page.waitForFunction(({stage,block,layout,survey})=>stage.ready(block,layout,survey),{stage,block,layout,survey});
    const sample=await stage.evaluate(s=>s.sample());
    const png=await checkResources(page,block?1:0,shot);
    assert.deepEqual(errors,[],shot);
    assert.deepEqual(sample.glErrors,[],shot);
    assert.equal(sample.replaced,false,shot+' 渲染器发生替换');
    assert.deepEqual([sample.preference,sample.quality,sample.angle,sample.dof],['standard','standard',turn,dof],shot);
    assert.ok(sample.textures>0&&sample.geometries>0,shot);
    assert.ok(png.tracked>png.closed,shot+' 没有存活的 PNG 图源');
    if(city&&next) {
      assert.equal(sample.kitRevision,revision,shot+' 稳定帧套件跳代');
      assert.deepEqual(png,previousPng,shot+' 城市连续显示期间重读或关闭 PNG');
    }
    city=next;
    previousPng=png;
    revision=sample.kitRevision;
    return {shot,switches,...sample,png};
  }
  async function finish() {
    assert.ok(city);
    const r={page,city};
    await clear(r);
    const sample=await stage.evaluate(s=>s.sample());
    assert.deepEqual(sample.usage,[]);
    assert.deepEqual(sample.glErrors,[]);
    const png=await checkResources(page,0,'退场');
    assert.equal(png.tracked,png.closed,'退场后仍有 PNG 未关闭');
    assert.deepEqual(errors,[]);
    console.log('SWITCH-END '+JSON.stringify({switches,png,usage:sample.usage}));
  }
  return {show,finish};
}

test('P0-12 B · #514 树冠温室 detail1、关景深、C06-control 同页正反三轮',async t=>{
  const {crown,clock}=reproduction(),{show,finish}=await session(t);
  await show(crown,'C-sylvane-greenhouse_crown-detail1',2);
  for(let lap=1;lap<=3;lap++) {
    await show(crown,'C-sylvane-greenhouse_crown-detail1-clear',2,false);
    await show(clock,'C06-control');
    await show(clock,'C06-control-clear',0,false);
    await show(clock,'C06-control');
    await show(crown,'C-sylvane-greenhouse_crown-detail1-clear',2,false);
    const end=await show(crown,'C-sylvane-greenhouse_crown-detail1',2);
    assert.equal(end.switches,lap*2);
    console.log('SWITCH-514 '+JSON.stringify({lap,...end}));
  }
  await finish();
});

test('P0-12 C · 同页八城五圈 40 次跨城，逐圈进出室内及野地后回城',async t=>{
  const routes=circuit(),{show,finish}=await session(t);
  // 宵见起步，让第一圈进入奥尔登也是一次真实的跨城交接。
  await show(routes.at(-1)!.street,'yoimi-warmup');
  const textures:number[]=[];
  for(let lap=1;lap<=5;lap++) {
    for(const [index,{id,street,detour}] of routes.entries()) {
      const sample=await show(street,lap+'/'+id);
      assert.equal(sample.switches,(lap-1)*cities.length+index+1);
      if(index===lap-1) {
        for(const snap of detour) await show(snap,lap+'/'+(snap.cityScene?.room?.id??snap.cityScene?.district??snap.scene.frame?.layout));
      }
      if(id==='yoimi') {
        textures.push(sample.textures);
        console.log('SWITCH-LAP '+JSON.stringify({lap,...sample}));
      }
    }
  }
  await finish();
  assert.equal(textures.length,5);
  const tail=textures.slice(1);
  assert.ok(!tail.every((n,i)=>!i||n>tail[i-1]!), '第 2–5 圈纹理持续增长 '+textures);
  assert.ok(Math.max(...tail)<=Math.max(textures[0]!,textures[1]!),'圈末纹理超过前两圈同机位上界 '+textures);
});

test('P0-12 D · 雾桥同页连续俯瞰，从峭壁拱廊经七至九桥、拱腹到红绒',async t=>{
  // 与画廊使用相同的 WebGL 扩展和 GPU 启动参数。
  const {show,finish}=await session(t,['--enable-webgl','--enable-gpu','--enable-webgl-draft-extensions']);
  const s=start('blackwell',{name:'桑蒲'},'远城/blackwell'),city=atlas(reg,'blackwell');
  const book=journal(s.v2,0);
  book.tick=(1440+12*60-city.clockOffsetMin)/30;
  // 固定故障序列的原始落脚点。峭壁拱廊的画廊机位已移到南侧，不能随它改变预编译顺序。
  const route=[
    ['cliff_arcades','sluice',-.42,-3.82],
    ['span7_lantern','socket',17.089028156541396,-.9824035143133998],
    ['span8_market','letters',-18.103171439268397,-.5245796797980371],
    ['span9_oldspan','moss',-9.054906064533416,4.359894054042595],
    ['arches_market','auction',8.75,1.05],
    ['red_velvet_under','mask',15,1]
  ] as const;
  for(const [key,surface,x,z] of route) {
    const district='blackwell.d.'+key;
    const at={x,y:0,z};
    assert.equal(city.compiledV4?.districts[district]?.walk(at)?.surface,district+'.s.'+surface);
    book.visit=landing(city,district);
    book.visit.at=at;
    s.v2.where.district=district;
    const snap=structuredClone({scene:observe(s,library),state:status(s),statData:view(s),cityScene:citySpace(s,reg)});
    assert.equal(snap.cityScene?.district,district);
    assert.deepEqual(snap.cityScene.at,at);
    // 换区会先回街面。与连拍一样，在 show 的同一轮操作里立即切回俯瞰。
    const sample=await show(snap,'C-blackwell-'+key+'-wide',0,true,true);
    assert.equal(sample.switches,0);
  }
  await finish();
});
