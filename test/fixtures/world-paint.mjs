// 只在集中联验时用。按正式规则走到所需地点，从本机生成的快照直接查看静态构图。
// 这是渲染诊断，不计作由玩家界面操作的路线。正式录像由 world-record 和 world-film 取证。
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import {WorldGame} from '../../src/world/game.ts';
import {routeTo} from '../../src/roads.ts';
import {generateMap} from '../../src/world/map.ts';
import {navigation,position} from '../../src/world/space.ts';
import {located,openingsFor,streamFor} from '../../src/world/scene-surfaces.ts';
import {covered} from '../../src/world/passage.ts';
import {fieldRoute} from './wild-route.ts';
import {weatherKit} from './world-weather.ts';
import {library} from '../../src/world/library.ts';
import {extendContent} from '../../src/world/content-pack.ts';
import example from '../../examples/潮尺工坊/content-pack.json' with {type:'json'};

const [dir,seed,weather='local',size='1366',...pick]=process.argv.slice(2);
const width=Number(size),height=width<760?844:width>=1920?1080:800;
assert.ok(dir&&seed&&width>300);
const pack=process.env.SOUL_PAINT_TIDE?'潮尺工坊':'原生';
if(pack==='潮尺工坊') assert.equal(weather,'local');
const kit=pack==='潮尺工坊'?extendContent(example):weather==='local'?library:weatherKit(weather,96);
// 分层排查只存在于诊断页，单独标记在回执上。正式取景走原版脚本。
const hidden=(process.env.SOUL_PAINT_HIDE??'').split(',').filter(Boolean);
for(const key of hidden) assert.ok(['far','low','rock','valley'].includes(key));
const map=generateMap(seed,kit);
const ref={saveId:'solo',branchId:'main'};
const game=new WorldGame(':memory:',{seed,kit});
let state=game.open(ref),log=[],version=0;
const shots={idle:state},actions=[];
function advance(action) {
  state=game.act({...ref,expectedVersion:version,actionId:'inspection-'+version,action});
  assert.ok(state.result.ok,JSON.stringify([action,state.result.reason]));
  version++;
  actions.push(action);
}
const exited=(id)=>advance(state.scene.exits.find(e=>e.id===id).action);
const walk=(id)=>advance({type:'walk',to:state.scene.space.connections.find(c=>c.toDeck===id).to});
const light=()=>{if(!state.state.on) advance({type:'lamp'});};
const waits=Number(process.env.SOUL_PAINT_REST??0);
assert.ok(Number.isInteger(waits) && waits>=0 && waits<=48);
for(let i=0;i<waits;i++) advance({type:'rest'});
shots.idle=state;
const keys=pick.map(s=>s.split('.')[0]);
const wants=(...names)=>names.some(s=>keys.includes(s));
if(wants('wild','fork','creek','bank','ridge','peak','summit','slope','hut','battle','stake','dark')) {
  if(!wants('dark','stake')) light();
  advance(state.scene.exits.find(e=>e.kind==='boundary').action);
  if(state.state.on) shots.wild=state;
  else shots.dark=state;
  if(wants('battle')) {
    advance({type:'fight',move:'enter'});
    shots.battle=state;
  } else if(wants('stake')) {
    const action=state.scene.wilderness.action;
    assert.equal(action?.type,'plant');
    advance(action);shots.stake=state;
  } else if(keys.some(k=>!['wild','idle','dark'].includes(k))) {
    const {main,legacy,bridges}=fieldRoute(seed,kit,state.scene.frame.layout);
    for(const id of main.slice(1)) {
      walk(id);shots[id]=state;
      for(const [alias,node] of Object.entries(legacy)) if(node===id) shots[alias]=state;
      if(bridges.some(b=>b.node===id))shots.slope=state;
      if(wants('hut')&&state.scene.space.connections.some(c=>c.toDeck==='hut')) {
        walk('hut');shots.hut=state;break;
      }
      if(keys.every(k=>shots[k])) break;
    }
  }
} else if(wants('market')) {
  light();
  const path=routeTo(map.sites,map.start,id=>map.sites[id].district==='market',id=>map.sites[id].kind==='town');
  assert.ok(path);
  for(const id of path) exited(id);
  shots.market=state;
} else if(wants('room','loft','bridge','lower','below','docks','high','flight','window','cellar') || keys.some(k=>k.startsWith('street'))) {
  if(wants('bridge','lower','below','docks','window','cellar') || keys.some(k=>k.startsWith('street'))) {
    const path=routeTo(map.sites,map.start,id=>map.sites[id].district==='bridge',id=>map.sites[id].kind==='town');
    for(const [i,id] of path.entries()) {exited(id);shots['street'+i]=state;}
    shots.bridge=state;
    if(wants('lower','docks','below')) {
      light();walk(state.scene.space.connections.find(c=>c.way==='down').toDeck);shots.lower=state;
      if(wants('below')) {
        const room=map.sites[state.scene.here.id].space,span=streamFor(room).crossing;
        const both=state.scene.space.tiles.filter(t=>covered(t,span)&&t.y===span.y-10);
        const p=both.sort((a,b)=>Math.hypot(a.x-span.x,a.z-span.z)-Math.hypot(b.x-span.x,b.z-span.z))[0];
        assert.ok(p);
        if(p.key!==state.scene.space.foot.key) advance({type:'walk',to:p.key});
        assert.equal(state.scene.weather.sense,'shelter');
        shots.below=state;
      }
      walk('entry');shots.docks=state;
    }
  }
  if(wants('high','flight')) {
    light();
    const up=state.scene.space.connections.find(c=>c.way==='up');
    if(wants('flight')) {
      const start=state.scene.space.foot.y;
      const flight=state.scene.space.links.find(l=>l.structure && (l.from===up.toDeck || l.to===up.toDeck));
      const p=flight.structure.steps.find(s=>s.p.y===start+8).p;
      advance({type:'walk',to:position(p)});
      assert.equal(state.scene.space.foot.y,start+8);
      shots.flight=state;
    }
    if(wants('high')) {advance({type:'walk',to:up.to});shots.high=state;}
  }
  if(wants('room','loft','window','cellar')) {
    light();advance(state.scene.exits.find(e=>e.kind==='door').action);
    shots.room=state;
    if(wants('window')) {
      const room=map.sites[state.scene.here.id].space,d=room.decks.find(d=>d.id==='entry');
      const grid=navigation(room);
      for(const w of openingsFor(room,d)) {
        const p=grid.get(position({...located(w,w.side,0,-.75),y:d.y}));
        if(p?.deck!==d.id || !state.scene.space.tiles.some(t=>t.key===p.key)) continue;
        if(p.key!==state.scene.space.foot.key) advance({type:'walk',to:p.key});
        if(state.scene.weather.sense==='window') {shots.window=state;break;}
      }
      assert.ok(shots.window);
    }
    if(wants('cellar')) {
      walk(state.scene.space.connections.find(c=>c.way==='down').toDeck);shots.cellar=state;
      walk('entry');
    }
    if(wants('loft')) {walk(state.scene.space.connections.find(c=>c.way==='up').toDeck);shots.loft=state;}
  }
}
game.close();
const requested=pick.length?pick:['idle'];
for(const label of requested) {
  assert.match(label,/^[a-z]+\d*(?:\.[0-3](?:\.near)?)?$/,'机位写作 地点.方向.near，例如 idle.0.near');
  assert.ok(shots[label.split('.')[0]],'未到达 '+label);
}
mkdirSync(dir);
const host=await startWorld({file:':memory:',port:0,kit,seed});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
try {
  const page=await browser.newPage({locale:'zh-CN',viewport:{width,height},isMobile:width<760,hasTouch:width<760,reducedMotion:'reduce'});
  const errors=[];
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/地图|资源未能|采用简化件/.test(m.text())) {
    errors.push(m.text().slice(0,460));console.error(errors.at(-1));
  }});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await page.route('**/app.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+'\nwindow.inspectHere=show;'});
  });
  if(process.env.SOUL_PAINT_COST||hidden.length) await page.route('**/view.js',async route=>{
    const response=await route.fetch();
    let body=await response.text();
    if(hidden.length) {
      const marker='const targets=focus.render';
      assert.ok(body.includes(marker));
      body=body.replace(marker,`root.traverse(o=>{
        const drop=${JSON.stringify(hidden)};
        if(drop.includes('far')&&o.userData.silhouette ||
           drop.includes('low')&&o.userData.farGround&&!o.userData.silhouette ||
           drop.includes('rock')&&o.name.startsWith('ridge/') ||
           drop.includes('valley')&&o.material?.userData?.valley) o.visible=false;
      });`+marker);
    }
    const marks=['makeDeck(root,space','sections.push(...makeLinks','light=lightRig(','air=atmosphere(','stage.updateMatrixWorld();\n    obstacles','const geometry=siteKey','if(actorsKey?.data!==data','light.update(frame','cutaway(frame);','const weather=air.update','const targets=focus.render','const cost=recordCost'];
    for(const [i,m] of marks.entries()) body=body.replace(m,'window.trace?.push(['+i+',performance.now()]);'+m);
    body=body.replace('viewport=frame;','window.trace=[[-1,performance.now()]];viewport=frame;')
      .replace('flushMaterials();\n    if(!displayed',`(window.passes??=[]).push({
        start:window.trace[0][1],beforeRender:window.trace.at(-1)[1],
        end:performance.now(),orders:canvas.dataset.artState,programs:renderer.info.programs.length,
        calls:renderer.info.render.calls,geometries:renderer.info.memory.geometries
      });
      flushMaterials();
      window.programStock=renderer.info.programs.map(p=>[p.name,p.cacheKey.replace(/onBeforeCompile[^{]*\\{[^}]*\\}/g,'-').slice(-95)]);
      if(!displayed`);
    body=body.replace('const current=sequence;',`window.meshSummary={};
    window.waterLayers=[];window.archPlan=[];window.trestles=[];
    window.finishGroups={};window.houseGroups=[];
    root.traverseVisible(o=>{
      if(o.userData.ribs) window.archPlan.push({name:o.name,ribs:o.userData.ribs});
      if(o.userData.supports) window.trestles.push({anchors:o.userData.supports,bays:o.userData.bays});
      if(o.userData.facade) window.houseGroups.push([o.name,o.userData.facade,o.userData.glass.length]);
      if(!o.isMesh) return;
      for(const m of [o.material].flat()) {
        const spec=[m.type,o.isInstancedMesh?'instances':'single',m.side,m.vertexColors?'vertex':'',
          m.transparent?'alpha':'',m.alphaTest>0?'cut':'',m.flatShading?'flat':'',
          Object.keys(m).filter(k=>m[k]?.isTexture).join('+'),m.customProgramCacheKey().slice(-27)].join('/');
        const group=window.finishGroups[spec]??={n:0,examples:[]};
        group.n++;if(group.examples.length<2) group.examples.push([m.name,o.name]);
      }
      let parent=o;
      while(parent.parent && parent.parent!==root) parent=parent.parent;
      const label=parent.name||o.material?.name||'未命名';
      if(label.startsWith('水道/') && o.material.transparent) {
        const {name,depthWrite,opacity}=o.material;
        window.waterLayers.push({name,order:o.renderOrder,depthWrite,opacity,count:o.count??1,expected:o.material.userData.order});
      }
      const record=window.meshSummary[label]??={count:0,faces:0};
      record.count++;record.faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
    });
    const {layer,spans,stream,houses}=env;
    window.landPlan={origin:env.origin,spans,stream,gates:env.gates,doors:env.doors,edges:scene.frame?.edges,
      links:env.links.map(l=>[l.side,l.structure?.surfaces]),facades:window.houseGroups,
      waterLayers:window.waterLayers,arches:window.archPlan,trestles:window.trestles,houses:houses.map(h=>[h.at,h.side,h.width,h.depth,h.height,h.near]),
      decks:layer.filter(t=>t.kind==='floor'),routes:layer.filter(t=>t.kind==='street'||t.kind==='hall').map(t=>[t.x,t.y,t.z,t.style,t.deck])};
    const current=sequence;`);
    await route.fulfill({response,body});
  });
  const started=Date.now();
  await page.goto(host.url);
  const ready=()=>page.waitForSelector('main[data-ready=yes] #stage[data-render=three] #world[data-art-state=ready]',{timeout:45000});
  await ready();
  console.log('首次准备',Date.now()-started,'ms');
  const device=await page.locator('#world').evaluate(c=>{
    const gl=c.getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    return {renderer:gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),buffer:[c.width,c.height],
      stage:[c.clientWidth,c.clientHeight],dpr:devicePixelRatio};
  });
  console.log('诊断取景设备',device.renderer);
  let old=waits?'first':'idle',turn=0,zoom=false;
  for(const label of requested) {
    const [id,side='0',lens]=label.split('.'),snap=shots[id],at=Date.now();
    if(id!==old) {await page.evaluate(s=>window.inspectHere(s),snap);old=id;}
    while(turn!==Number(side)) {await page.evaluate(()=>document.querySelector('#right').click());turn=(turn+1)%4;}
    if(!!lens!==zoom) {await page.evaluate(()=>document.querySelector('#near').click());zoom=!zoom;}
    await ready();
    const info=await page.locator('#world').evaluate(async c=>{
      const v=(await import('/view.js')).inspectView(c);
      const counters=window.trace??[];
      const elapsed=counters.slice(1).map(([i,time],j)=>[i,Math.round((time-counters[j][1])*10)/10]);
      return {layout:v.layout,section:v.section,cutaway:v.cutaway,opening:v.opening,glimpse:v.glimpse,actors:v.actors.map(a=>[a.role,a.foot,a.pixel.x,a.pixel.y,a.displayHeight]),
        passes:window.passes?.splice(0),programs:window.programStock,finishes:window.finishGroups,
        elapsed,mesh:window.meshSummary,plan:window.landPlan,scale:v.scale,viewWidth:v.viewWidth,sun:v.sun,wet:v.wet,source:c.dataset.light,
        cost:JSON.parse(c.dataset.artCost),angle:document.querySelector('#stage').dataset.angle};
    });
    assert.equal(snap.scene.frame.layout,info.layout);
    for(const layer of info.plan?.waterLayers??[]) {
      assert.equal(layer.depthWrite,false,layer.name+' 写入了水面深度');
      assert.equal(layer.order,layer.expected,layer.name+' 波丝或泡线次序变化');
      assert.ok(layer.opacity>0 && layer.opacity<1 && layer.count>0);
    }
    const repeat=log.filter(v=>v.label===label).length;
    const file=label+(repeat?'-'+(repeat+1):'')+'.png';
    if(process.env.SOUL_PAINT_HINT) {
      const box=await page.locator('#world').boundingBox();
      const [, ,x,y,h]=info.actors.find(([role])=>role==='player');
      await page.mouse.move(box.x+x,box.y+y-h*.41);
      info.hover=await page.locator('#tooltip').evaluate(t=>({name:t.textContent,left:t.offsetLeft,top:t.offsetTop,
        width:t.offsetWidth,height:t.offsetHeight,hidden:t.hidden}));
      info.guards=await page.locator('#world').evaluate(async c=>{
        const v=(await import('/view.js')).inspectView(c);
        return {directions:v.directions,faces:v.faces,actors:v.actors};
      });
    }
    await page.screenshot({path:join(dir,file)});
    log.push({label,file,ms:Date.now()-at,here:snap.scene.here.name,version:snap.state.version,scene:snap.scene.frame.scene,foot:snap.scene.space.foot,
      source:snap.scene.here.source,weather:snap.scene.weather,ground:snap.scene.ground,quality:info.cost,info});
    console.log(label,Date.now()-at,'ms',info.cost.calls,info.cost.triangles,info.cutaway.slice(0,82));
  }
  writeFileSync(join(dir,'log.json'),JSON.stringify({seed,width,height,weather,pack,hidden,actions,log,errors,browser:browser.version(),device},null,1));
  assert.deepEqual(errors,[]);
} finally {await browser.close();await host.close();}
