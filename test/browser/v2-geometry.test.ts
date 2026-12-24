import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {routeTo} from '../../src/roads.ts';
import {componentFrame} from '../../src/world/components.ts';
import {axis,buildPassage} from '../../src/world/passage.ts';
import {spaceSurfaces} from '../../src/world/scene-space.ts';
import {streamFor} from '../../src/world/scene-surfaces.ts';
import {create,type Action} from '../../src/world/simulation.ts';
import {firstSpace,position,spatial,type Side} from '../../src/world/space.ts';
import {startWorld,WorldGame} from '../fixtures/generated.ts';
import {weatherKit} from '../fixtures/world-weather.ts';
import {inspectConsole,record} from '../fixtures/v2-browser.ts';
import {fieldRoute} from '../fixtures/wild-route.ts';
import {bridgeFrame,measureBridge,measureProfiles,trailFrame,sampleFoundations} from '../fixtures/v2-geometry.mjs';

const loaded='main[data-ready=yes]:not([aria-busy=true])',ready='#stage[data-render=three] #world[data-art-state=ready]';
type Snapshot=ReturnType<WorldGame['open']>;
const ref={saveId:'solo',branchId:'main'};

for(const [index,seed] of ['雨雾横桥甲','黄昏旧石桥'].entries())test('#547 · '+seed+' 桥板和下层岸道同址点选，四向桥体退隐与谷底分网',async t=>{
  const kit=weatherKit('rain',96),app=await startWorld({file:':memory:',port:0,seed,kit});
  t.after(()=>app.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1366,height:840},reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors:string[]=[];
  inspectConsole(page,errors);
  t.after(()=>assert.deepEqual(errors,[]));
  const post=async(data:object)=>{
    const response=await page.request.post(new URL('/api',app.url).href,{data:{...ref,...data}});
    assert.ok(response.ok(),JSON.stringify([data,response.status()]));
    const body=await response.json();
    assert.notEqual(body.result?.ok,false,JSON.stringify([data,body.result]));
    return body as Snapshot;
  };
  let cur=await post({op:'open'});
  const act=async(action:Action)=>{
    const expectedVersion=cur.state.version;
    cur=await post({op:'act',actionId:'approach-'+expectedVersion,expectedVersion,action});
  };
  const state=create(seed,kit),sites=state.map.sites;
  const b=Object.values(sites).find(s=>s.district==='bridge')!;
  const path=routeTo(sites,state.at,id=>id===b.id,id=>sites[id]!.kind==='town')!;
  for(const id of path)await act(cur.scene.exits.find(e=>e.id===id)!.action);
  const span=streamFor(b.space)!.crossing,dx=Math.sign(span.x),dz=Math.sign(span.z);
  assert.equal(index===0?dz:dx,index===0?1:-1);
  const end=Math.max(Math.abs(span.x),Math.abs(span.z))-(Math.max(span.width,span.depth)-1)/2;
  const point=(n:number,y:number)=>({x:dx*n-dz,z:dz*n+dx,y});
  for(const [floor,y] of [['upper',span.y],['lower',span.y-10]] as const) {
    const below=floor==='lower';
    if(below)await act({type:'walk',to:cur.scene.space.connections.find(c=>c.way==='down')!.to});
    const start=position(point(end,y)),key=position(point(end+1,y));
    if(cur.scene.space.foot.key!==start)await act({type:'walk',to:start});
    assert.equal(cur.scene.space.foot.key,start);
    assert.equal(cur.scene.weather.sense,below?'shelter':'open');
    await page.goto(app.url);
    await page.waitForSelector(loaded);
    await page.waitForSelector(ready);
    await page.evaluate(measureBridge);
    const frames=[];
    for(let i=1;i<=(dx===0?4:7);i++){
      await page.click('#right');
      await page.waitForSelector('#stage[data-angle="'+i%4+'"] #world[data-art-state=ready]');
      const view=await page.evaluate(bridgeFrame,key);
      frames.push(view);
      assert.ok(view.actors>0);
      const parts=view.profiles as {part:string;mode:number;volume:number;hits:number}[];
      assert.deepEqual(parts.map(p=>p.part).sort(),['deck','pier','rail','seat']);
      for(const p of parts){
        assert.ok(p.volume>0&&Number.isFinite(p.volume),JSON.stringify(p));
        if(p.part==='deck'&&below)assert.equal(p.mode,8);
        else assert.ok([0,1].includes(p.mode));
      }
      const slopes=view.slopes as {valley:boolean;y:number;w:number;d:number;h:number;count:number}[];
      assert.equal(slopes.filter(s=>s.valley).length,1);
      const basin=slopes.find(s=>s.valley)!;
      assert.ok(basin.w>=72&&basin.d>=72&&basin.h===0&&basin.count===4&&basin.y<0,JSON.stringify(slopes));
      assert.ok(slopes.some(s=>!s.valley&&s.count>4&&s.h>0));
    }
    const {tile,profiles,slopes}=frames.at(-1)!;
    console.log('BRIDGE '+JSON.stringify({seed,floor,key,tile,profiles,slopes}));
    if(below)assert.ok(profiles.find((p:{part:string})=>p.part==='deck').hits>0,'点选射线应当穿过上层桥板');
    record('shots/bridge-'+(dx?'x':'z')+'-'+floor+'.png',await page.screenshot());
    const [response]=await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/api')&&r.request().postDataJSON().op==='act'),
      page.locator('#world').click({position:{x:tile.x,y:tile.y}})
    ]);
    const {area,scene,layout,section}=cur.scene.frame;
    assert.deepEqual(response.request().postDataJSON().action,{type:'walk',to:key,at:{area,scene,layout,section}});
    assert.ok(response.ok());
    cur=await response.json();
    assert.equal(cur.scene.space.foot.key,key);
    assert.equal(cur.scene.weather.sense,below?'shelter':'open');
    await page.waitForSelector(loaded);
  }
});

function terrace(ground:string,side?:Side) {
  const s=firstSpace('bank','低岸','wild'),base=s.decks[0]!;
  s.decks.push({...base,id:'ridge',name:'高岸',y:10,halfWidth:side?4:2});
  if(side) {
    const [dx,dz]=axis[side];
    const path=buildPassage({x:dx*4,y:0,z:dz*3},side,'stairs').steps.map(step=>step.p);
    s.links=[{side,access:'stairs',way:'up',from:'entry',to:'ridge',path}];
  }
  const origin={x:0,y:0,z:0},space=spatial(s,true),components=componentFrame(s,space,true,[],'a');
  return {here:{lit:true,id:'a',source:'sun'},exits:[],ground,space,
    frame:{section:'a',origin,kind:'wild',components,edges:[],sections:[{id:'a',origin,surfaces:spaceSurfaces(s),covers:s.covers??[]}]}};
}

test('#547 · 两座野谷按语义主路到达曲桥，四向转镜后中心线和两侧断面均有承载',async t=>{
  const app=await startWorld({file:':memory:',port:0,seed:'岩林'});
  t.after(()=>app.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors:string[]=[];
  inspectConsole(page,errors);
  t.after(()=>assert.deepEqual(errors,[]));
  let snap:Snapshot;
  await page.route('**/api',route=>route.request().postDataJSON().op==='open'?route.fulfill({json:snap}):route.continue());
  const scenes=new Set();
  for(const [i,seed] of ['穿石谷','新雪背坡'].entries()){
    const kit=weatherKit(i?'snow':'clear',96);
    const game=new WorldGame(':memory:',{seed,kit});
    t.after(()=>game.close());
    snap=game.open(ref);
    function step(action:Action) {
      const expectedVersion=snap.state.version;
      const {result,...next}=game.act({...ref,actionId:'ridge-'+expectedVersion,expectedVersion,action});
      assert.ok(result.ok,JSON.stringify(result));
      snap=next;
    }
    if(!snap.state.on)step({type:'lamp'});
    step(snap.scene.exits.find(e=>e.kind==='boundary')!.action);
    const semantic=fieldRoute(seed,kit,snap.scene.frame.layout);
    const bridge=semantic.bridges.find(b=>semantic.main.includes(b.node))!;
    for(const deck of semantic.main.slice(1,semantic.main.indexOf(bridge.node))) {
      const target=snap.scene.space.connections.find(c=>c.toDeck===deck);
      assert.ok(target,deck);
      step({type:'walk',to:target.to});
    }
    const link=snap.scene.space.links.find(l=>l.to===bridge.node&&l.curve?.over===bridge.over)!;
    const mid=Math.floor(link.path.length/2);
    step({type:'walk',to:position(link.path[mid]!)});
    assert.ok(snap.scene.wilderness?.bridge&&snap.scene.space.transit);
    assert.equal(snap.scene.frame.foot.y,link.path[mid]!.y);
    scenes.add(snap.scene.frame.layout);
    const probes=[mid-1,mid,mid+1].flatMap(j=>{
      const {x,y,z}=link.path[j]!,{nx,nz,width}=link.curve!.sections[j]!;
      return [-.34,0,.34].map(k=>({x:x+k*width*nx,y,z:z+k*width*nz}));
    });
    await page.goto(app.url);
    await page.waitForSelector(loaded);
    await page.waitForSelector(ready);
    await page.evaluate(measureBridge);
    for(let turn=1;turn<=4;turn++) {
      await page.click('#right');
      await page.waitForSelector('#stage[data-angle="'+turn%4+'"] #world[data-art-state=ready]');
      await page.waitForFunction(()=>typeof (window as any).trailFrame==='function');
      const {meshes,foreground,misses}=await page.evaluate(trailFrame,probes);
      assert.ok(meshes>0);
      assert.deepEqual(misses,[],JSON.stringify({seed,turn,bridge,misses}));
      if(turn===2||turn===4) {
        record('shots/ridge-'+i+'-'+turn+'.png',await page.screenshot());
        console.log('RIDGE '+JSON.stringify({seed,turn,meshes,foreground,bridge}));
      }
    }
  }
  assert.equal(scenes.size,2);
});

test('#547 · 木斜撑、砂岩叠涩与铁桁架的真实承点和栏面，四个方位石梯封端',async t=>{
  const app=await startWorld({file:':memory:',port:0,seed:'山廊'});
  t.after(()=>app.close());
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage(),errors:string[]=[];
  inspectConsole(page,errors);
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(app.url);
  await page.waitForSelector(ready);
  assert.deepEqual(await page.evaluate(measureProfiles),{
    instances:36,draws:2,freed:['CylinderGeometry','TorusGeometry'],faults:[]
  });
  const sides:Side[]=['north','south','east','west'];
  const data:{ground:string;beams:Record<string,number>;rails:Record<string,number>;bays:number;
    anchors:{foot:{x:number;z:number};size:number}[];ends:{match:boolean;sign:number}[]}[]=await page.evaluate(
      sampleFoundations,[...['forest','clay','slate'].map(g=>terrace(g)),...sides.map(side=>terrace('clay',side))]);
  const variants=data.slice(0,3);
  console.log('TERRACE '+JSON.stringify(variants.map(({ground,beams,rails})=>({ground,beams,rails}))));
  for(const v of variants) {
    assert.equal(v.anchors.length,4);
    assert.equal(v.bays,4);
    assert.deepEqual(v.anchors,variants[0]!.anchors);
    for(const {foot,size} of v.anchors)assert.ok(Math.abs(foot.x)>4.5+size/2||Math.abs(foot.z)>3.5+size/2);
  }
  for(const key of ['beams','rails'] as const)assert.equal(new Set(variants.map(v=>JSON.stringify(v[key]))).size,3);
  for(const [i,{ends}] of data.slice(3).entries()){
    console.log('STAIR '+sides[i]+' '+JSON.stringify(ends));
    assert.ok(ends.length>=4);
    assert.ok(ends.every((p:{match:boolean})=>p.match));
    assert.deepEqual(new Set(ends.map((p:{sign:number})=>p.sign)),new Set([-1,1]));
  }
});
