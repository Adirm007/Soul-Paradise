import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen, snowPlatform } from './fixture.ts';
import { snowRoad } from '../fixtures/snow-road.ts';
import { shadeRoad } from '../fixtures/shade-road.ts';
import { tramRoad } from '../fixtures/tram-road.ts';
import type { Page } from 'playwright-core';

async function onDeck(page:Page) {
  await snowRoad(page);
  await shadeRoad(page);
  await page.click('[data-go=ridge]');
  await page.click('[data-go=cable]');
  await page.waitForSelector(':is(#world,#map)[data-scene=cable]:visible');
}

test('站铃试听 · 关票、翻面马上停声，声音不可用仍有字幕。不开车、不走时、不请求接口',async t=>{
  const page=await snowPlatform(t);
  await page.click('#challenge');
  await page.click('#skirt');
  await page.waitForSelector('#tram[data-status=ready]:enabled');
  const before=await page.innerText('#day');
  let calls=0;
  page.on('request',req=>{if(req.url().endsWith('/api')) calls++;});
  await page.evaluate(()=>{
    const contexts:AudioContext[]=[];
    Object.assign(window,{contexts,AudioContext:class extends AudioContext {
      constructor() { super(); contexts.push(this); }
    }});
  });
  const states=()=>page.evaluate(()=>(window as any).contexts.map((a:AudioContext)=>a.state));
  await page.click('#tram');
  assert.match(await page.innerText('.signal'),/两声短铃.*下山/);
  assert.deepEqual(await states(),[]);
  await page.click('#testBell');
  assert.ok(!await page.isEnabled('#testBell'));
  await page.click('#tramBack');
  assert.deepEqual(await states(),['closed']);
  await page.click('#testBell');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#modal',{state:'hidden'});
  await page.waitForFunction(()=>(window as any).contexts[1]?.state==='closed',null,{timeout:500});
  await page.evaluate(()=>Object.defineProperty(window,'AudioContext',{value:undefined}));
  await page.click('#tram');
  await page.click('#testBell');
  assert.match(await page.innerText('.signal'),/两声短铃.*下山.*仅显示铃声字幕/s);
  assert.ok(await page.isEnabled('#stamp'));
  await page.click('#close');
  assert.equal(await page.innerText('#day'),before);
  assert.equal(calls,0);
});

test('站铃波形 · 平台两短、营火一长。实测合成后的两次起音与尾音，和方向字幕一致',async t=>{
  const page=await snowPlatform(t,true);
  await page.click('#challenge');
  await page.click('#skirt');
  await page.waitForSelector('#tram[data-status=ready]:enabled');
  // 用浏览器自己的离线音频设备录制完整波形，不依赖声卡音量或振荡器数量。
  await page.evaluate(()=>{
    const samples:number[][]=[];
    const hz=24000;
    Object.assign(window,{samples,AudioContext:class extends OfflineAudioContext {
      constructor() { super(1,hz*1.5,hz); }
      override async resume() {}
      async close() {
        const pcm=(await this.startRendering()).getChannelData(0);
        const rms=(a:number,b:number)=>{
          const slice=pcm.subarray(a*hz,b*hz);
          return Math.sqrt(slice.reduce((sum,v)=>sum+v*v,0)/slice.length);
        };
        samples.push([rms(0,.1),rms(.26,.36),rms(.5,.54),rms(.54,.64),rms(1.05,1.2),rms(1.4,1.5)]);
      }
    }});
  });
  const listen=async (n:number)=>{
    await page.tap('#tram');
    assert.match(await page.innerText('.signal'),n===1?/两声短铃.*下山/:/一声长铃.*上山/);
    await page.tap('#testBell');
    await page.waitForFunction(n=>(window as any).samples.length===n,n);
    assert.ok(await page.isEnabled('#testBell'));
    return await page.evaluate(()=>(window as any).samples.at(-1)) as [number,number,number,number,number,number];
  };
  const down=await listen(1);
  assert.ok(down[0]>.01 && down[2]<.00001 && down[3]>.01 && down[4]===0,JSON.stringify(down));
  await page.tap('#stamp');
  await page.waitForSelector('main[data-place=camp] #tram[data-status=used]:enabled');
  const up=await listen(2);
  assert.ok(up[0]>.01 && up[1]>.004 && up[2]>up[3] && up[3]>up[4] && up[4]>.00005 && up[5]===0,JSON.stringify(up));
  assert.ok(!await page.isEnabled('#stamp'));
});

test('索桥缺图 · 鳐的图集损坏后能点简图标记。原地翻图层不反复下载，修好后重访即恢复',async t=>{
  const page=await snowPlatform(t,true);
  const day=await page.innerText('#day');
  let loads=0;
  await page.route('**/ray.png',async route=>{
    if (++loads>1) return route.continue();
    // 仍然是合法 PNG，但宽度不够切出全部六格。
    const other=await page.request.get(new URL('/pilgrims.png',page.url()).href);
    await route.fulfill({response:other});
  });
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #map[data-scene=cable]');
  assert.match(await page.innerText('#assetNote'),/缺图.*简图/);
  assert.ok(!await page.isVisible('#zoom'));
  assert.match(await page.getAttribute('#map','aria-label')??'',/听铃鳐/);
  await page.tap('#lighting');
  await page.tap('#boundary');
  const map=page.locator('#map');
  const {width,height}=(await map.boundingBox())!;
  await map.tap({position:{x:924*width/1536,y:481*height/1024}});
  await page.waitForSelector('#engage');
  await page.tap('#close');
  assert.equal(await page.innerText('#day'),day);
  assert.equal(loads,1);
  await page.tap('[data-go=well]');
  await page.waitForSelector('main[data-render=three] #world[data-scene=well]');
  assert.ok(!await page.isVisible('#assetNote'));
  await page.tap('[data-go=cable]');
  await page.waitForSelector('main[data-place=cable] :is(#world,#map)[data-scene=cable]:visible');
  assert.equal(loads,2,'重访应重试失败的图集');
  assert.equal(await page.getAttribute('main','data-render'),'three');
  assert.ok(!await page.isVisible('#assetNote'));
  await page.tap('#zoom');
  await page.tap('#lookAt');
  await page.waitForSelector('#world[data-portrait="听铃鳐"]');
  assert.equal(await page.getAttribute('main','data-fight'),'available');
});

test('换场 · 井边近看后索桥的画稿迟到，先走去山脊。旧人物、朝向和遮挡均不跟过来',async t=>{
  const page=await snowPlatform(t);
  await page.click('[data-go=well]');
  await page.waitForSelector('#world[data-scene=well]');
  await page.reload();
  await page.waitForSelector('#world[data-scene=well]');
  await page.click('#zoom');
  await page.click('#turnRight');
  await page.waitForSelector('#world[data-portrait="诺尔"][data-camera="1"]');
  const release=Promise.withResolvers<void>();
  await page.route('**/ray.png', async route=>{
    await release.promise;
    await route.continue();
  });
  const response=page.waitForResponse('**/ray.png');
  try {
    await Promise.all([page.waitForRequest('**/ray.png'),page.click('[data-go=cable]')]);
    await page.waitForSelector('main[data-place=cable] [data-go=ridge]:enabled');
    assert.ok(!await page.isVisible('#world[data-portrait]'),'新地名下仍显示旧人的近景');
    assert.ok(!await page.isVisible('#turnRight'));
    assert.ok(!await page.isVisible('#bearing'));
    await page.click('[data-go=ridge]');
    await page.waitForSelector('#world[data-scene=ridge]');
  } finally {
    release.resolve();
    await (await response).finished();
  }
  await page.evaluate(async ()=>{
    const img=new Image();
    img.src='/ray.png';
    await img.decode();
    await new Promise(requestAnimationFrame);
  });
  assert.ok(!await page.isVisible('#modal'));
  assert.ok(!await page.isVisible('#assetNote'));
  assert.equal(await page.getAttribute('#world','data-scene'),'ridge');
  assert.equal(await page.getAttribute('#world','data-camera'),'0');
  assert.equal(await page.getAttribute('#world','data-portrait'),null);
  assert.doesNotMatch(await page.getAttribute('#world','aria-label')??'',/芬恩|听铃鳐|诺尔/);
  assert.match(await page.innerText('#day'),/21:00/);
});

test('窄屏索桥 · 切换简图后邮单让开诺尔的帽檐和吊篮。恢复时回全景，人物和时钟不变',async t=>{
  const page=await snowPlatform(t,true);
  const day=await page.innerText('#day');
  await page.tap('#zoom');
  await page.tap('#lookAt');
  await page.waitForSelector('#world[data-portrait="芬恩"]');
  const extension=await page.locator('#world').evaluateHandle(el=>
    (el as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!);
  await extension.evaluate(gl=>gl.loseContext());
  await page.waitForSelector('main[data-render=flat] #map[data-scene=cable]');
  assert.ok(!await page.isVisible('#portraitNote'));
  assert.ok(!await page.isVisible('#lookAt'));
  const map=page.locator('#map');
  for(const width of [320,360,390]) {
    await page.setViewportSize({width,height:width*2});
    const blocked=await map.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return [[1181,425],[1240,490],[1240,550],[987,350],[924,481],[360,590]].filter(([x,y])=>
        document.elementFromPoint(r.x+x!*r.width/1536,r.y+y!*r.height/1024)!==el);
    });
    assert.deepEqual(blocked,[],width+' 宽地图被按钮遮挡');
  }
  await extension.evaluate(gl=>gl.restoreContext());
  await page.waitForSelector('main[data-render=three] #world[data-scene=cable]');
  assert.equal(await page.getAttribute('#world','data-portrait'),null);
  assert.equal(await page.getAttribute('#zoom','aria-pressed'),'false');
  await page.tap('#zoom');
  await page.waitForSelector('#world[data-portrait="诺尔"]');
  assert.equal(await page.innerText('#day'),day);
  assert.equal(await page.getAttribute('#tram','data-status'),'tied');
});

test('营火上山 · 不能从山下托运。按原路走回营火，选正面带同行者回平台，半小时的落点、钟和理智都与预览相同',async t=>{
  const page=await snowPlatform(t,true);
  await page.setViewportSize({width:320,height:640});
  await page.tap('#challenge');
  await page.tap('#skirt');
  await page.waitForSelector('#tram[data-status=ready]:enabled');
  await page.tap('[data-go=ridge]');
  await page.tap('[data-go=camp]');
  await page.waitForSelector('main[data-place=camp] #tram[data-status=ready]:enabled');
  const read=async ()=>(await page.request.post(new URL('/api',page.url()).href,{
    data:{op:'open',saveId:'solo',branchId:'main'},
  })).json();
  const before=await read();
  await page.fill('#words','我想托运一份魂。');
  await page.press('#words','Enter');
  await page.waitForSelector('#tramSheet[data-side=send]');
  const denied=await page.innerText('#ridePreview');
  assert.match(denied,/托运只能从索桥平台出发/);
  assert.doesNotMatch(denied,/你仍在索桥平台|仓库收下/);
  assert.ok(!await page.isEnabled('#stamp'));
  await page.tap('#tramFront');
  assert.deepEqual(await read(),before);
  assert.match(await page.innerText('#ridePreview'),/半小时到索桥平台/);
  const preview=before.forecast.tram.ride.after;
  assert.equal(preview.ticks,1);
  assert.ok((await page.innerText('#ridePreview')).includes(preview.clock));
  await page.tap('#stamp');
  await page.waitForSelector('main[data-place=cable] #tram[data-status=used]:enabled');
  const arrived=await read();
  assert.equal(arrived.state.version,before.state.version+1);
  assert.equal(arrived.scene.clock,preview.clock);
  assert.equal(arrived.scene.here.name,preview.place);
  assert.equal(arrived.scene.tram.used.from,'camp');
  assert.equal(arrived.scene.nightHere,true);
  assert.equal(arrived.state.lives.player.sanity.current,preview.current);
  assert.equal(arrived.state.lives.player.sanity.recoverableMax,preview.recoverableMax);
  assert.deepEqual(arrived.state.balances,before.state.balances);
});

test('桌面 · 从第一封邮件走到敲铃平息，翻面不扣壶，乘车、重开保留票孔',async t=>{
  const page=await kitchen(t,false);
  await snowRoad(page);
  await shadeRoad(page);
  const moves:string[]=[];
  page.on('request',request=>{
    if (request.url().endsWith('/api')) {
      const data=request.postDataJSON();
      if (data?.action?.type==='tram') moves.push(data.action.move);
    }
  });
  await tramRoad(page);
  await page.reload();
  await page.waitForSelector('main[data-place=camp] #tram[data-status=used]');
  await page.click('#tram');
  assert.match(await page.innerText('#tramSheet'),/已乘车/);
  assert.deepEqual(moves,['ride']);
});

test('精灵 · 芬恩的执勤和坐姿各有正背。鳐的上下拍与平展共六格，减弱动效保持平展',async t=>{
  const page=await kitchen(t,false);
  const problems=await page.evaluate(async ()=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module'),{figure}=await load('figures'),{prepareArt}=await load('atlas');
    await prepareArt(['finn','ray']);
    const root=new T.Group(),errors=new Set<string>(),poses=new Set<number>();
    for(const duty of ['winch','break']) {
      const actor=figure(root,duty,'芬恩');
      const {sprite,orient}=actor.userData;
      if(!sprite.isSprite) throw Error('缺少二维值班稿');
      for(const az of [.4,3.54]) {
        orient(az);
        const {cel}=sprite.userData;
        if (cel.sheet!=='finn' || (cel.slot<2)!==(duty==='winch')) errors.add('执勤姿势');
        if ((duty==='winch')!==(sprite.scale.y>1.6)) errors.add('坐姿尺寸');
        poses.add(cel.slot);
      }
    }
    if (poses.size!==4) errors.add('芬恩正背');
    const ray=figure(root,'ray','听铃鳐',{lift:1.46});
    const {body,sprite,orient,motion}=ray.userData;
    if(!sprite.isSprite) throw Error('缺少二维振翼稿');
    poses.clear();
    for(const az of [.4,3.54]) {
      orient(az);
      motion.freeze();
      const rest=sprite.material;
      for(let i=0;i<=48;i++) {
        motion(80+i/12);
        const {cel}=sprite.userData;
        const bottom=body.position.y-sprite.center.y*sprite.scale.y;
        if (!(bottom>.22 && bottom+sprite.scale.y<2.89 && sprite.scale.x>1.9)) errors.add('振翼范围');
        if (cel.sheet!=='ray' || (cel.slot<3)!==(az<1)) errors.add('朝向');
        poses.add(cel.slot);
      }
      motion.freeze();
      if(sprite.material!==rest || body.position.y!==1.46) errors.add('减弱动效');
    }
    if(poses.size!==6) errors.add('六格振翼');
    return [...errors];
  });
  assert.deepEqual(problems,[]);
});

test('HD-2D · 同站换看诺尔、芬恩与鳐，点选各自的身体。旋转后进入对峙自动回到全场，雪晶向上',async t=>{
  const page=await kitchen(t,false);
  await onDeck(page);
  const box=(await page.locator('#world').boundingBox())!;
  const tap=()=>page.mouse.click(box.x+box.width/2,box.y+box.height*.5);
  await page.click('#zoom');
  await page.waitForSelector('#world[data-portrait="诺尔"]');
  await tap();
  await page.waitForSelector('#shadeSlip');
  await page.click('#close');
  await page.click('#lookAt');
  await page.waitForSelector('#world[data-portrait="芬恩"]');
  await tap();
  await page.waitForSelector('#tramSheet');
  await page.click('#close');
  await page.click('#lookAt');
  await page.waitForSelector('#world[data-portrait="听铃鳐"]');
  await page.click('#turnRight');
  await page.click('#turnLeft');
  await tap();
  await page.waitForSelector('#engage');
  await page.click('#engage');
  await page.waitForSelector('#field[data-position="3"]');
  assert.equal(await page.getAttribute('#zoom','aria-pressed'),'false');
  assert.ok(!await page.isVisible('#lookAt'));
  assert.equal(await page.locator('#world[data-portrait]').count(),0);
  const {rising,stopped}=await page.evaluate(async ()=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module'),{updraft}=await load('ray');
    const snow=updraft(new T.Group()),attr=snow.geometry.attributes.position;
    const y=()=>Array.from({length:attr.count},(_,i)=>Number(attr.getY(i)));
    const first=y();
    snow.userData.motion(.1);
    const rising=y().filter((h,i)=>h>first[i]!).length;
    snow.userData.motion.freeze();
    return {rising,stopped:y().every((h,i)=>h===first[i])};
  });
  assert.ok(rising>87);
  assert.ok(stopped);
});

test('320 简图 · 站台可分开点缆车工、邮差和听铃鳐。绕行后不再点到鳐，收班后能在井边认出芬恩',async t=>{
  const page=await kitchen(t,true);
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(get,this,[kind,...args]);
    };
  });
  await page.setViewportSize({width:320,height:640});
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #take:enabled');
  await onDeck(page);
  const map=page.locator('#map');
  async function tap(x:number,y:number) {
    const r=(await map.boundingBox())!;
    await map.tap({position:{x:x*r.width/1536,y:y*r.height/1024}});
  }
  const day=await page.innerText('#day');
  await tap(360,590);
  await page.waitForSelector('#tramSheet #meetRay');
  await page.tap('#close');
  await tap(1181,487);
  await page.waitForSelector('#shadeSlip');
  await page.tap('#close');
  await tap(924,481);
  await page.waitForSelector('#engage');
  assert.equal(await page.innerText('#day'),day);
  await page.tap('#skirt');
  await page.waitForSelector('main[data-fight=passed] #tram[data-status=ready]:enabled');
  await tap(924,481);
  assert.ok(!await page.isVisible('#modal'));
  await page.tap('[data-go=well]');
  await page.waitForSelector('#map[data-scene=well]');
  for(let i=0;i<3;i++) await page.tap('#rest:enabled');
  await page.waitForSelector('#tram[data-status=off]:enabled');
  assert.match(await map.getAttribute('aria-label')??'',/芬恩.*揉手指/);
  await tap(371,525);
  await page.waitForSelector('#tramSheet');
  assert.match(await page.innerText('#tramSheet'),/揉|搓/);
  await page.tap('#close');
  await page.tap('[data-go=cable]');
  await page.waitForSelector('main[data-fight=passed] #tram[data-status=closed]:enabled');
  await tap(360,590);
  assert.ok(!await page.isVisible('#modal'));
  await tap(987,350);
  await page.waitForSelector('#stamp:disabled');
  assert.equal(await page.innerText('#stamp'),'已收班');
});
