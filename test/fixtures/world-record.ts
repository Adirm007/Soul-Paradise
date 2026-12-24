// 联验专用。在独立的临时旅程中录制当前游戏标签页，不录系统桌面、麦克风或真实聊天。
import assert from 'node:assert/strict';
import { encodeFilm } from './world-film.ts';
import { mkdirSync,writeFileSync } from 'node:fs';
import { join,resolve,relative,sep } from 'node:path';
import { chromium } from 'playwright-core';
import { routeTo } from '../../src/roads.ts';
import { worldVersion } from '../../src/world/edition.ts';
import { edition,library,startWorld,validateLibrary,type WorldGame } from './generated.ts';
import { withTravelSupplies } from './world-revisit.ts';
import { extendContent } from '../../src/world/content-pack.ts';
import example from '../../examples/潮尺工坊/content-pack.json' with {type:'json'};
import { covered } from '../../src/world/passage.ts';
import { located,openingsFor,streamFor } from '../../src/world/scene-surfaces.ts';
import { navigation,position,type Point } from '../../src/world/space.ts';
import { fieldRoute } from './wild-route.ts';
import { generateMap } from '../../src/world/map.ts';
import { weatherKit,weatherCycle } from './world-weather.ts';

const [folder,seed='过街与回望',route='town',size='1366',weather='local']=process.argv.slice(2);
assert.ok(folder && ['town','field'].includes(route) && ['local','rain','snow','fog','cycle'].includes(weather));
const out=resolve(folder),width=Number(size),height=width<760?844:width>=1920?1080:800;
const rel=relative(resolve(import.meta.dirname,'../../docs/world-draft12'),out);
assert.ok(rel==='..'||rel.startsWith('..'+sep)||resolve(rel)===rel,'不得写入 draft.12');
assert.ok(Number.isInteger(width) && width>=320 && width<=3840);
const cycle=weather==='cycle';
const battle=process.argv.includes('--battle');
if(battle) assert.equal(route,'field');
const tide=process.argv.includes('--tide');
if(tide) assert.equal(weather,'local','换包复核沿用示例包本身的天气表');
const kit=withTravelSupplies(tide?extendContent(example):weather==='local'?library:
  weatherKit(cycle?'rain':weather as 'rain'|'snow'|'fog',96));
const map=generateMap(seed,kit);
const streets=routeTo(map.sites,map.start,id=>map.sites[id]!.district==='bridge',id=>map.sites[id]!.kind==='town')!;
if(cycle) {
  assert.equal(route,'town');
  // 只换抽取表。出门时下完雨，晴段足够收干，雾散后入夜看雪。
  const climate=weatherCycle(['rain','clear','fog','snow','cloudy']);
  const rainEnd=streets.length+2;
  const lengths=[rainEnd,10,3,Math.max(3,33-rainEnd-13),2];
  for(const [i,p] of climate.patterns.entries()) p.duration=[lengths[i]!,lengths[i]!];
  kit.climates=[climate];
  validateLibrary(kit);
}
mkdirSync(out); // 证据目录必须新建，不续写旧帧。
mkdirSync(join(out,'frames'));
const host=await startWorld({file:':memory:',port:0,kit,seed});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
const page=await browser.newPage({locale:'zh-CN',viewport:{width,height},isMobile:width<760,hasTouch:width<760,
  reducedMotion:'no-preference'});
const stream=await page.context().newCDPSession(page);
const events:unknown[]=[],frames:{file:string;time:number}[]=[],errors:string[]=[],actions:unknown[]=[];
let idleTrace:unknown;
let complete=false,acknowledged=0;
const pending=new Set<Promise<void>>();
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{
  if(m.type()==='error'||m.type()==='warning' && /立体地图|图形上下文/.test(m.text())) errors.push(m.text());
});
stream.on('Page.screencastFrame',frame=>{
  const file='frames/'+String(frames.length).padStart(6,'0')+'.jpg';
  const time=frame.metadata.timestamp??Date.now()/1000;
  frames.push({file,time});
  writeFileSync(join(out,file),Buffer.from(frame.data,'base64'),{flag:'wx'});
  const sent=stream.send('Page.screencastFrameAck',{sessionId:frame.sessionId})
    .then(()=>{acknowledged++;},e=>{errors.push(String(e));});
  pending.add(sent);
  void sent.finally(()=>pending.delete(sent));
});
type Snapshot=ReturnType<WorldGame['open']>;
const read=async(op:string,go:()=>Promise<unknown>)=>{
  const wait=page.waitForResponse(r=>r.url().endsWith('/api') && r.request().method()==='POST' &&
    r.request().postDataJSON()?.op===op);
  await go();
  const r=await wait;
  assert.ok(r.ok());
  const s=await r.json() as Snapshot & {result?:{ok:boolean;reason?:string}};
  if(op==='act') {
    assert.ok(s.result?.ok,s.result?.reason);
    const req=r.request().postDataJSON(),step=s.steps.at(-1)!;
    assert.equal(step.actionId,req.actionId);
    assert.equal(step.version,req.expectedVersion+1);
    const {frame,space,here,weather}=s.scene;
    actions.push({frameIndex:frames.length-1,branch:s.branchId,expected:req.expectedVersion,type:req.action.type,
      move:req.action.move,step,state:s.state,area:frame.area,scene:frame.scene,layout:frame.layout,section:frame.section,
      deck:space.deck?.id,foot:frame.foot,source:here.source,weather,actors:s.scene.actors.map(p=>p.person)});
  }
  await page.waitForSelector('main[data-version="'+s.state.version+'"][data-ready=yes]:not([aria-busy=true])');
  await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]:not([data-moving])');
  return s;
};
// 浏览器合成回调不等于视频到帧。另采真实游玩页的待机切帧与承脚点，不从录像帧数推算。
async function inspectIdle() {
  return page.locator('#world').evaluate(async canvas=>{
    const path='/view.js',art='/characters/motion.js',clock='/render-clock.js';
    const {inspectView}=await import(path),{rectAt,idleSlots,phaseFor}=await import(art);
    const {renderReport}=await import(clock),stage=document.querySelector('#stage');
    const img=new Image();
    img.src='/characters/traveler.png';await img.decode();
    const tile=document.createElement('canvas');
    const ctx=tile.getContext('2d',{willReadFrequently:true})!;
    const measures=new Map(),samples:{ms:number;displayMs:number;slot:number;pose:number;foot:string;pixel:number[];
      face:string;role:string;action:string}[]=[];
    const ink=(face:string,pose:number)=>{
      const key=face+'/'+pose;
      if(measures.has(key)) return;
      const {x,y,w,h}=rectAt(face,pose);
      if(tile.width!==w) tile.width=w;
      if(tile.height!==h) tile.height=h;
      ctx.clearRect(0,0,w,h);ctx.drawImage(img,x,y,w,h,0,0,w,h);
      const pixels=ctx.getImageData(0,0,w,h).data;
      let top=h,bottom=-1;
      for(let i=0;i<w*h;i++) if(pixels[4*i+3]!>=32) {
        const row=Math.floor(i/w);
        top=Math.min(top,row);bottom=Math.max(bottom,row);
      }
      const boot=Array.from(pixels.slice(bottom*w*4,(bottom+1)*w*4));
      measures.set(key,{key,top,bottom,rows:bottom-top+1,boot});
    };
    const begin=performance.now(),frames:number[]=[];
    let prior=-1;
    let displayHeight=0,tileHeight=0;
    do {
      await new Promise<void>(ok=>requestAnimationFrame(()=>ok()));
      const ms=performance.now()-begin;
      frames.push(ms);
      const displayMs=renderReport(stage).ms;
      if(displayMs===prior) continue;
      prior=displayMs;
      const view=inspectView(canvas);
      for(const actor of view.actors) {
        const {role,face,pose,motion,foot}=actor;
        if(role==='player') {
          ink(face,pose);
          displayHeight=actor.displayHeight;tileHeight=actor.box[1];
        }
        const slot=(Math.floor(displayMs/100)+phaseFor(actor.id))%idleSlots.length;
        samples.push({ms,displayMs,slot,role,pose,foot,face,pixel:[actor.pixel.x,actor.pixel.y],action:motion});
      }
    } while(performance.now()-begin<10700);
    const cells=[...measures.values()];
    const scale=displayHeight/tileHeight;
    return {start:performance.timeOrigin+begin,duration:performance.now()-begin,frames,samples,
      cells:cells.map(c=>({...c,projectedHeight:c.rows*scale,mapFraction:c.rows*scale/canvas.clientHeight})),
      idleSlots,scale,displayHeight,tileHeight,mapHeight:canvas.clientHeight};
  });
}
async function still(s:Snapshot,name:string) {
  await page.mouse.move(2,2);
  const {deck}=s.scene.space;
  const openings=s.scene.frame.components.doors.filter(d=>deck && d.deck===deck.id && d.origin.y===deck.y)
    .map(({id,clearHeight,origin,side})=>({id,clearHeight,origin,side}));
  const camera=await page.locator('#world').evaluate(async (canvas,{openings,deck})=>{
    const source='/view.js',library='/scene-assets/library.js';
    const probes=openings.flatMap(d=>[d.origin,{...d.origin,lift:d.clearHeight}]);
    const detail=(await import(source)).inspectView(canvas,probes);
    const ledger=(await import(library)).mountedScene(canvas);
    if(!ledger || !detail || detail.moving) throw new Error('采集时场景尚未收步或已撤回');
    return {angle:document.querySelector<HTMLElement>('#stage')!.dataset.angle,quality:document.querySelector<HTMLElement>('#stage')!.dataset.quality,
      near:document.querySelector('#near')!.getAttribute('aria-pressed'),...detail,
      viewport:[canvas.clientWidth,canvas.clientHeight],components:ledger.components,sites:ledger.sites,
      aperture:openings.map((d,j)=>{
        const foot=detail.projection[2*j],top=detail.projection[2*j+1];
        return {...d,foot,top,projectedHeight:Math.abs(foot.y-top.y)};
      }),platform:deck?{width:2*(deck.halfWidth??4)+1,depth:2*(deck.halfDepth??3)+1}:null};
  },{openings,deck});
  const {calendar,frame,here,weather,space}=s.scene;
  let landmarkText:string|undefined;
  if(s.scene.wilderness?.landmark && space.facts.includes('从这里能望见')) {
    const label=await page.locator('#world').getAttribute('aria-label');
    const suffix='从这里能望见'+s.scene.wilderness.landmark.name+'。';
    assert.ok(label?.startsWith(space.facts+'。') && label.includes(suffix) && !label.includes(suffix+'。'),label??'地图缺失读屏说明');
    landmarkText=suffix;
  }
  assert.ok(camera.actors.every((a:{isSprite:boolean})=>a.isSprite),'人物必须为二维画稿');
  const hero=camera.actors.find((a:{role:string})=>a.role==='player');
  const composition=hero?{player:hero.pixel,ink:hero.box,foot:hero.foot,
    projectedHeight:hero.displayHeight,frameFraction:hero.displayHeight/camera.viewport[1]}:null;
  events.push({name,frameIndex:frames.length-1,camera,composition,branch:s.branchId,state:s.state,step:s.steps.at(-1),
    area:frame.area,scene:frame.scene,section:frame.section,layout:frame.layout,foot:frame.foot,
    calendar,source:here.source,weather,deck:space.deck?.id,landmarkText,roomHeight:frame.components.roomHeight,
    windows:frame.components.windows,gate:frame.edges.find(e=>e.kind==='boundary')?.gate,
    bridge:s.scene.wilderness?.bridge??frame.components.stream?.crossing});
  await page.screenshot({path:join(out,name+'.png')});
  await page.locator('#stage').screenshot({path:join(out,name+'.map.png')});
  return camera;
}
async function exit(s:Snapshot,id:string,number?:string) {
  const e=s.scene.exits.find(e=>e.id===id && (!number || e.exit===number))!;
  await page.click('[data-tab=route]');
  await page.click('[data-go="'+id+'"][data-exit="'+e.exit+'"]');
  const next=await read('act',()=>page.click('#confirm'));
  assert.equal(next.steps.at(-1)?.crossing?.exit,e.exit);
  return next;
}
async function walk(s:Snapshot,deck:string) {
  const c=s.scene.space.connections.find(c=>c.toDeck===deck)!;
  const next=await read('act',()=>page.locator('[data-way="'+c.way+'"]').filter({hasText:c.name}).first().click());
  assert.equal(next.scene.space.deck?.id,deck);
  return next;
}
async function turn(s:Snapshot,name:string) {
  await page.click('#right');
  await page.waitForTimeout(750);
  await still(s,name);
}
async function encounter(s:Snapshot) {
  const initial=s;
  const tick=s.state.ticks,layout=s.scene.frame.layout;
  const confirm=async(selector:string)=>{
    await page.locator(selector).first().click();
    s=await read('act',()=>page.click('#confirm'));
    assert.equal(s.scene.frame.layout,layout);
  };
  assert.ok(s.scene.trouble?.foe,'本入口没有敌人，请选真实可开战的生成种子');
  await confirm('[data-move=enter]');
  assert.equal(await page.locator('[data-cell]').count(),9);
  await still(s,'battle');
  await page.click('[data-cell="6"]');await page.waitForSelector('#confirm');
  await page.screenshot({path:join(out,'battle-preview.png')});
  await page.click('#close');
  assert.equal(await page.getAttribute('main','data-version'),String(s.state.version));
  await confirm('[data-cell="6"]');
  await still(s,'battle-7');
  const again=await read('open',()=>page.reload());
  assert.deepEqual(again.scene,s.scene);
  assert.deepEqual(again.state,s.state);
  assert.equal(await page.getAttribute('[data-cell="6"]','aria-current'),'true');
  s=again;
  await still(s,'battle-resume');
  await page.click('#mapMode');
  await page.waitForSelector('#stage[data-render=flat] #flat[data-art-state=flat]');
  assert.equal(await page.getAttribute('#flat','data-foot'),s.scene.space.foot.key);
  assert.equal(await page.getAttribute('[data-cell="6"]','aria-current'),'true');
  await page.screenshot({path:join(out,'battle-flat.png')});
  await page.click('#mapMode');
  await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]');
  await confirm('[data-move=guard]');
  await still(s,'guard');
  for(let i=0;i<7 && s.scene.trouble?.foe?.phase==='active';i++) {
    assert.equal(s.state.ticks,tick);
    await confirm('[data-move=pulse]');
    await page.waitForTimeout(450);
    await still(s,'pulse-'+i);
  }
  assert.equal(s.scene.trouble?.foe?.phase,'won');
  assert.equal(s.state.ticks,tick+1);
  await confirm('[data-op=claim]');
  assert.ok(s.state.jug>initial.state.jug);
  assert.equal(s.state.ticks,tick+1);
  assert.equal(await page.locator('[data-op=claim]').count(),0);
  const resumed=await read('open',()=>page.reload());
  assert.deepEqual(resumed.scene,s.scene);
  assert.deepEqual(resumed.state,s.state);
  await still(resumed,'victory');
  return resumed;
}
// 生成时的空位可能已随交班有人值守。只用本次回复公开的同层脚点导航，实际相邻项决定第一步。
async function approach(s:Snapshot,target:Point) {
  const tick=s.state.ticks,to=position(target);
  const {area,scene,layout,section}=s.scene.frame;
  const {saveId,branchId}=s;
  if(to===s.scene.space.foot.key) return s;
  assert.equal(await page.getAttribute('#stage','data-angle'),'0');
  await page.locator('#world').focus();
  const via=new Set<string>();
  while(s.scene.space.foot.key!==to) {
    const {tiles,foot:from,adjacent}=s.scene.space;
    assert.equal(from.y,target.y);
    assert.ok(tiles.some(t=>t.key===to),'现场没有公开目标脚点 '+to);
    assert.ok(!via.has(from.key),'同一段钟内绕行成环');
    via.add(from.key);
    const sites:Record<string,{exits:string[]}>=Object.create(null);
    for(const t of tiles) if(t.y===target.y) sites[t.key]={exits:[]};
    for(const t of tiles) if(t.y===target.y) {
      const list=sites[t.key]!.exits;
      for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]] as const) {
        const k=position({x:t.x+x,y:t.y,z:t.z+z});
        if(sites[k] && (t.key!==from.key || adjacent.some(q=>q.key===k))) list.push(k);
      }
    }
    const next=routeTo(sites,from.key,k=>k===to)?.[0];
    const p=adjacent.find(t=>t.key===next);
    assert.ok(p,'当前公开路面没有通往 '+to+' 的相邻步');
    const key=p.x>from.x?'d':p.x<from.x?'a':p.z>from.z?'s':'w';
    s=await read('act',()=>page.keyboard.press(key));
    const at=s.scene.frame;
    assert.deepEqual([s.saveId,s.branchId,at.area,at.scene,at.layout,at.section],[saveId,branchId,area,scene,layout,section]);
    assert.equal(s.scene.space.foot.key,p.key);
    assert.equal(s.state.ticks,tick);
  }
  return s;
}
async function round(s:Snapshot,name:string) {
  // 拍同一时刻、同一位置的三种画面，保留当前画质供后续行走。
  const profile=await page.getAttribute('#stage','data-quality');
  const version=s.state.version;
  async function set(v:string) {
    await page.click('#display');
    await page.selectOption('#quality',v);
    await page.click('#preferences [popovertargetaction=hide]');
    await page.waitForSelector('#stage[data-quality="'+v+'"] #world[data-art-state=ready]');
  }
  await page.waitForTimeout(750);
  await still(s,name+'-'+profile);
  const alternate=profile==='standard'?'compact':'standard';
  await set(alternate);
  await still(s,name+'-'+alternate);
  await page.click('#mapMode');
  await page.waitForSelector('#stage[data-render=flat] #flat[data-art-state=flat]');
  assert.equal(await page.getAttribute('#flat','data-foot'),s.scene.space.foot.key);
  await page.screenshot({path:join(out,name+'-flat.png')});
  await page.click('#mapMode');
  await page.waitForSelector('#stage[data-render=three] #world[data-art-state=ready]');
  await set(profile!);
  assert.equal(await page.getAttribute('main','data-version'),String(version));
}
async function passTime(s:Snapshot,tick:number) {
  await page.click('[data-tab=here]');
  while(s.state.ticks<tick) {
    await page.locator('[data-op=rest]').first().click();
    const n=s.state.ticks;
    s=await read('act',()=>page.click('#confirm'));
    assert.equal(s.state.ticks,n+1);
  }
  return s;
}
async function cycleWalk(s:Snapshot) {
  let canopy=false;
  const rain=s.scene.weather;
  for(const [i,id] of streets.entries()) {
    s=await exit(s,id);
    const site=map.sites[id]!;
    if(site.district!=='market') continue;
    const shade=site.space.covers!.find(c=>c.kind==='canopy')!;
    const known=new Set(s.scene.space.tiles.map(t=>t.key));
    const tiles=[...navigation(site.space)!.values()].filter(p=>p.deck==='entry' && known.has(p.key));
    const under=tiles.find(p=>covered(p,shade))!;
    s=await approach(s,tiles.find(p=>!site.space.covers!.some(c=>covered(p,c)))!);
    assert.equal(s.scene.weather.sense,'open');
    await still(s,'market-'+i);
    s=await approach(s,under);
    assert.equal(s.scene.weather.sense,'shelter');
    assert.equal(s.scene.weather.exposed,false);
    await still(s,'awning-'+i);
    canopy=true;
  }
  assert.ok(canopy);
  const bridge=map.sites[s.scene.here.id]!.space;
  const grid=navigation(bridge)!,stream=streamFor(bridge)!;
  const high=[...grid.values()].find(t=>t.deck==='entry' && s.scene.space.tiles.some(p=>p.key===t.key) && t.y===stream.crossing.y &&
    covered({...t,y:t.y-10},stream.crossing) && grid.get(position({...t,y:t.y-10}))?.deck==='bank')!;
  s=await approach(s,high);
  assert.equal(s.scene.weather.sense,'open');
  await round(s,'rain');
  const ticks=s.state.ticks;
  if(!s.state.on) s=await read('act',()=>page.click('#lamp'));
  s=await walk(s,'bank');
  s=await approach(s,{x:high.x,y:high.y-10,z:high.z});
  assert.equal(s.scene.weather.sense,'shelter');
  assert.equal(s.scene.weather.exposed,false);
  assert.deepEqual(s.scene.weather.wind,rain.wind);
  await still(s,'below');
  for(let i=1;i<=4;i++) await turn(s,'below-'+i);
  s=await walk(s,'entry');
  const door=s.scene.exits.find(e=>e.kind==='door')!;
  s=await approach(s,door.gate);
  assert.equal(s.state.ticks,ticks);
  assert.equal(s.scene.weather.sense,'shelter');
  await still(s,'eave');
  const street=s.scene.here.id;
  s=await exit(s,door.id,door.exit);
  assert.equal(s.scene.weather.sense,'door');
  await still(s,'threshold');
  const room=map.sites[door.id]!.space,entry=room.decks.find(d=>d.id==='entry')!;
  const points=navigation(room)!;
  for(const w of openingsFor(room,entry)) {
    const p=points.get(position({...located(w,w.side,0,-.75),y:entry.y}));
    if(p?.deck!==entry.id || !s.scene.space.tiles.some(t=>t.key===p.key)) continue;
    s=await approach(s,p);
    if(s.scene.weather.sense==='window') break;
  }
  assert.equal(s.scene.weather.sense,'window');
  assert.deepEqual(s.scene.weather.wind,rain.wind);
  const facing=['north','west','south','east'].indexOf(s.scene.weather.opening!.side);
  assert.ok(facing>=0);
  for(let i=0;i<4;i++) {
    const camera=await still(s,'window-rain-'+i);
    assert.ok(camera.opening);
    if(i===facing) {
      assert.equal(camera.glimpse,true,'正对开口时应看得到窗外降水');
      await page.click('#near');
      await page.waitForTimeout(750);
      const near=await still(s,'window-rain');
      assert.equal(near.glimpse,true);
      await page.click('#near');
    } else if((i+2)%4===facing) assert.equal(camera.glimpse,false,'剖开近墙时不画背面天气');
    await page.click('#right');
    await page.waitForTimeout(750);
  }
  assert.equal(await page.getAttribute('main','data-version'),String(s.state.version));
  const down=s.scene.space.connections.find(c=>c.way==='down');
  assert.ok(down,'本门址没有封闭地下层，换另一有地下室的种子');
  s=await walk(s,down.toDeck);
  assert.equal(s.scene.weather.sense,'unknown');
  assert.ok(!s.scene.weather.kind && !s.scene.weather.wind);
  await still(s,'cellar');
  s=await walk(s,entry.id);
  s=await exit(s,street,door.exit);
  s=await approach(s,high);
  assert.equal(s.scene.weather.kind,'clear');
  assert.ok(s.scene.weather.wet!>0);
  await round(s,'residue');
  const end=s.state.ticks;
  s=await passTime(s,end+9);
  assert.equal(s.scene.weather.wet,0);
  await round(s,'dry');
  s=await passTime(s,end+10);
  assert.equal(s.scene.weather.kind,'fog');
  await round(s,'fog');
  s=await passTime(s,Math.max(end+15,32));
  if(!s.state.on) {
    if(!s.scene.here.lit) {
      assert.equal(s.scene.weather.sense,'touch');
      assert.ok(!s.scene.weather.kind && !s.scene.weather.wind);
      await still(s,'unlit');
    }
    s=await read('act',()=>page.click('#lamp'));
  }
  assert.equal(s.scene.weather.kind,'snow');
  assert.ok(s.scene.weather.snow!>0);
  assert.equal(s.scene.here.sky,'night');
  await round(s,'snow');
  await turn(s,'snow-profile');
  return s;
}
try {
  let s=await read('open',()=>page.goto(host.url));
  let field:ReturnType<typeof fieldRoute>|undefined;
  let returnTo:{id:string;exit:string};
  await stream.send('Page.startScreencast',{format:'jpeg',quality:96,everyNthFrame:1});
  const idle=await inspectIdle();
  idleTrace=idle;
  const samples=idle.samples.filter(a=>a.role==='player');
  assert.ok(samples.length && samples.at(-1)!.ms-samples[0]!.ms>=9600);
  assert.equal(new Set(samples.map(s=>s.foot)).size,1);
  assert.equal(new Set(samples.map(s=>s.pixel.join(','))).size,1,'静止时相机投影脚点移动');
  for(const s of samples) {
    assert.equal(s.action,'idle');
    assert.equal(s.pose,idle.idleSlots[s.slot],'时钟与实际待机取帧不符');
  }
  assert.ok(idle.cells.length>=8,'两轮呼吸的实际取帧不足');
  for(const p of idle.cells) {
    assert.ok(p.rows>0);
    assert.deepEqual(p.boot,idle.cells[0]!.boot,'实际姿势对应的靴底不应移动');
  }
  await still(s,'idle');
  if(cycle) {
    await page.click('#near');
    await page.waitForTimeout(760);
    await still(s,'idle-near');
    await page.click('#near');
    await page.waitForTimeout(760);
    await still(s,'idle-again');
    s=await cycleWalk(s);
    const resumed=await read('open',()=>page.reload());
    assert.deepEqual(resumed.scene,s.scene);
    assert.deepEqual(resumed.state,s.state);
    await still(resumed,'snow-resume');
    s=await passTime(resumed,resumed.state.ticks+1);
    assert.equal(s.scene.weather.kind,'cloudy');
    assert.deepEqual(s.scene.frame.foot,resumed.scene.frame.foot);
    await still(s,'cloudy');
  } else {
    if(route==='town') {
      await turn(s,'gate-profile');
      for(const [i,id] of streets.entries()) {
        s=await exit(s,id);
        await still(s,'street-'+i);
      }
      if(!s.state.on) s=await read('act',()=>page.click('#lamp'));
      const bank=s.scene.space.connections.find(c=>c.way==='down')!;
      s=await walk(s,bank.toDeck);
      await still(s,'bank');
      await turn(s,'under-bridge');
      s=await walk(s,'entry');
      await still(s,'bridge');
      await page.click('#near');
      await turn(s,'column');
      await page.click('#near');
      await page.waitForTimeout(750);
      const entry=s.scene.exits.find(e=>e.kind==='door')!;
      returnTo={id:s.scene.here.id,exit:entry.exit};
      s=await exit(s,entry.id,entry.exit);
      await still(s,'window');
      const up=s.scene.space.connections.find(c=>c.way==='up');
      assert.ok(up,'临街双门房缺少上楼通路');
      s=await walk(s,up.toDeck);
      await still(s,'hall');
      await turn(s,'vault');
    } else {
      if(!s.state.on) s=await read('act',()=>page.click('#lamp'));
      const gate=s.scene.exits.find(e=>e.kind==='boundary')!;
      returnTo={id:s.scene.here.id,exit:gate.exit};
      s=await exit(s,gate.id,gate.exit);
      await still(s,'wild');
      field=fieldRoute(seed,kit,s.scene.frame.layout);
      for(const deck of field.main.slice(1)) {
        s=await walk(s,deck);
        await still(s,deck);
        if(field.views.includes(deck)) await turn(s,'marker-'+deck);
      }
    }
    await page.click('#near');
    for(let i=0;i<4;i++) {
      await page.click('#right');
      await page.waitForTimeout(750);
      await still(s,'near-'+i);
    }
    await page.click('#near');
    await page.waitForTimeout(750);
    const resumed=await read('open',()=>page.reload());
    assert.deepEqual(resumed.scene,s.scene);
    assert.deepEqual(resumed.state,s.state);
    s=resumed;
    await still(s,'resume');
    if(route==='field') {
      assert.ok(field);
      const back=field.loop.slice(field.main.length);
      const span=field.bridges.find(b=>back.includes(b.node));
      assert.ok(span);
      for(const deck of back) {
        s=await walk(s,deck);
        if(deck===span.node) await still(s,'long-bridge');
      }
      if(battle) s=await encounter(s);
    } else s=await walk(s,'entry');
    s=await exit(s,returnTo.id,returnTo.exit);
    await still(s,'return');
  }
  assert.ok(frames.length>1);
  assert.deepEqual(errors,[]);
  complete=true;
} finally {
  if(!complete && !page.isClosed()) await page.screenshot({path:join(out,'interrupted.png'),timeout:5000}).catch(()=>{});
  await stream.send('Page.stopScreencast').catch(e=>errors.push(String(e)));
  // stop 只停止后续录制。等同一会话的队列走完，确认已收到的每张图之后才关闭浏览器。
  // 关闭时若仍有回执失败，保留原始错误和帧数，不对缺少确认的片段编码。
  await stream.send('Page.getLayoutMetrics').catch(e=>errors.push(String(e)));
  while(pending.size) await Promise.all(pending);
  await stream.detach().catch(e=>errors.push(String(e)));
  await browser.close();
  await host.close();
  if(acknowledged!==frames.length) errors.push('录制回执 '+acknowledged+'/'+frames.length);
  writeFileSync(join(out,'timeline.json'),JSON.stringify({complete,worldVersion,edition:edition(kit),seed,route,weather,
    width,height,battle,pack:kit.extension?.id,acknowledged,browser:browser.version(),idleTrace,events,frames,actions,climate:cycle?kit.climates:undefined,errors},null,2)+'\n',{flag:'wx'});
}
// 原始 JPEG 和浏览器时间戳单独保留。录像不用作性能采样，MP4 不替代 PNG 原景。
assert.deepEqual(errors,[]);
encodeFilm(out,frames);
console.log({out,frames:frames.length,stills:events.length});
