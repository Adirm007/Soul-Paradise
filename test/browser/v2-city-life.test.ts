import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import type {CityBlueprint,Course} from '../../src/world/contracts.ts';
import {reg} from '../fixtures/v2-world.ts';
import {travel,fit,type Route} from '../fixtures/v2-browser.ts';
import {deed,install,gateOut,returnCity} from '../fixtures/v2-civic.ts';
import {installTavern,peek} from '../fixtures/v2-tavern.mjs';

const syllabus:Record<string,string>={alden:'literacy',ashport:'navigation',velk:'valve',kalmor:'metal',
  sylvane:'herbal',blackwell:'psychiatry',mornhall:'geology',yoimi:'sword'};
const loadout='wpn.double';

type Foot={x:number;y:number;z:number};
type Projection={project:(at:Foot)=>{x:number;y:number};revision:number;foot:number;shadow:number};
type ObservedWindow=typeof window&{cityCamera:Projection;trace:string[]};

// 只在测试页记录主镜头。由实际画面将踏面中心投到 CSS 像素，再让浏览器发送鼠标事件。
async function observeCamera(r:Route) {
  const p=r.page;
  p.setDefaultTimeout(45000);
  await p.evaluate(async()=>{
    const T=await import('/three.module.js' as string);
    const {kitRevision}=await import('/scene-assets/models.js' as string);
    const proto=T.Scene.prototype,prior=proto.onAfterRender;
    proto.onAfterRender=function(this:unknown,renderer:any,scene:any,camera:any,...args:unknown[]){
      prior?.call(this,renderer,scene,camera,...args);
      const canvas=renderer.domElement;
      if(canvas.id!=='cityView'||!camera.isPerspectiveCamera||!camera.userData.hd2d) return;
      const hero=scene.getObjectByName('桑蒲');
      if(!hero?.isSprite) return;
      Object.assign(window,{cityCamera:{revision:kitRevision(),foot:hero.getWorldPosition(new T.Vector3()).y,
        shadow:scene.getObjectByName('hd2d.contact')?.position.y,project({x,y,z}:Foot){
        const v=new T.Vector3(x,y,z).project(camera);
        return {x:(1+v.x)*canvas.clientWidth/2,y:(1-v.y)*canvas.clientHeight/2};
      }}});
    };
  });
}

async function walk(r:Route,input:string|Foot,flat=false) {
  const {page:p,stat:before,city}=r;
  const canvas=p.locator(flat?'#flat':'#cityView');
  await canvas.focus();
  const position=typeof input==='string'?null:await canvas.evaluate((el,{at,room})=>{
    if(el.id==='cityView') return (window as ObservedWindow).cityCamera.project(at);
    const [x,,z]=el.dataset.foot!.split(',').map(Number);
    const scale=Math.min(el.clientWidth,el.clientHeight)/(room?20:29);
    return {x:el.clientWidth/2+(at.x-x!)*scale,y:el.clientHeight/2+(at.z-z!)*scale};
  },{at:input,room:!!city.room});
  if(position) {
    const size=await canvas.boundingBox();
    assert.ok(size&&position.x>0&&position.y>0&&position.x<size.width&&position.y<size.height,
      JSON.stringify({input,position,size,at:city.at}));
  }
  const [reply]=await Promise.all([
    p.waitForResponse(res=>res.url().endsWith('/api')&&res.request().postDataJSON()?.op==='act'),
    typeof input==='string'?p.keyboard.press(input):canvas.click({position:position!})
  ]);
  const op=reply.request().postDataJSON().action.op,body=await reply.json();
  assert.ok(reply.ok()&&body.result.ok,JSON.stringify([input,op,body.result]));
  assert.equal(op.action,'walk',JSON.stringify(op));
  r.snap=body;
  await p.locator('main[data-version="'+body.state.version+'"]:not([aria-busy=true])').waitFor();
  assert.equal(r.snap.steps.at(-1)?.text,'');
  assert.equal(r.stat._rev,before._rev+1);
  assert.deepEqual(r.stat.hooks,before.hooks);
  assert.deepEqual(r.stat._map,before._map);
  assert.equal(await p.locator('#feedback').textContent(),'');
  assert.doesNotMatch(await p.locator('#account').textContent()??'',/走到.*的落脚处/);
  assert.deepEqual(r.city.path[0],city.at);
  assert.deepEqual(r.city.path.at(-1),r.city.at);
  assert.notDeepEqual(r.city.at,city.at);
  if(typeof input!=='string') assert.equal(op.y,input.y,JSON.stringify([op,input]));
  if(!flat) {
    const [foot,shadow]=await p.evaluate(()=>{
      const {foot,shadow}=(window as ObservedWindow).cityCamera;
      return [foot,shadow] as const;
    });
    assert.ok(Math.abs(foot-r.city.at.y)<=.03 && Math.abs(shadow-r.city.at.y)<=.03,
      JSON.stringify({foot,shadow,at:r.city.at}));
  }
  return r.city.at;
}

async function climb(r:Route,key:string,to:number) {
  for(let n=0;r.city.at.y!==to;n++) {
    assert.ok(n<12,JSON.stringify([key,r.city.at,to]));
    const before=r.city.at;
    const at=await walk(r,key,true);
    assert.ok((at.z-before.z)*(key==='w'||key==='ArrowUp'?-1:1)>0);
    assert.ok(r.city.path.every((p,i,path)=>!i||Math.abs(p.y-path[i-1]!.y)<.28));
    assert.equal(await r.page.locator('#flat').getAttribute('data-foot'),[at.x,at.y,at.z].join(','));
  }
}

test('白帘静养院 · 点选踏面和夹层、按键往返，红绒剧院可从梯井下到地下室',async t=>{
  const r=await travel(t,{three:true,width:1440}),p=r.page;
  await observeCamera(r);
  await r.begin('blackwell');
  await r.address('blackwell.b.sanatorium');
  await p.locator('#cityView[data-block="'+r.city.room!.id+'"]').waitFor();
  const stairs=r.city.room!.stairs[0]!.path;
  assert.deepEqual(await walk(r,{x:6,y:1.5,z:.15}),stairs[10]);
  // 3D 拾取遵循剖层。先点末级到达上层，再点已显露的夹层楼板。
  assert.deepEqual(await walk(r,{x:6,y:3,z:-2.85}),stairs.at(-1));
  assert.deepEqual(r.city.path,stairs.slice(10));
  assert.deepEqual(await walk(r,{x:6,y:3,z:-4}),{x:6,y:3,z:-4});
  assert.deepEqual(r.city.path,[stairs.at(-1),{x:6,y:3,z:-4}]);
  assert.deepEqual(await walk(r,{x:6,y:2.4,z:-1.65}),stairs[16]);
  assert.deepEqual(await walk(r,{x:6,y:1.5,z:.15}),stairs[10]);
  await p.locator('#mapMode').click();
  await climb(r,'s',0);
  await climb(r,'w',3);
  await climb(r,'ArrowDown',0);
  // 用同一舞台时钟采集一次不减动态的长步。脚点应逐级上升，且每帧均在水平踏面或踏鼻上。
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.locator('#stage[data-motion=auto]').waitFor();
  await p.locator('#flat').evaluate(el=>{
    const trace=(window as ObservedWindow).trace=[] as string[];
    const observer=new MutationObserver(()=>{
      if(!trace.length&&!el.dataset.moving) return;
      trace.push(el.dataset.foot!);
      if(!el.dataset.moving) observer.disconnect();
    });
    observer.observe(el,{attributeFilter:['data-foot']});
  });
  await walk(r,{x:6,y:3,z:-4},true);
  await p.locator('#flat[data-foot="6,3,-4"]:not([data-moving])').waitFor();
  const trace=(await p.evaluate(()=>(window as ObservedWindow).trace)).map(v=>v.split(',').map(Number));
  assert.ok(trace.some(v=>v[1]!>0&&v[1]!<3));
  for(const [i,v] of trace.entries()) {
    const y=v[1]!,z=v[2]!;
    if(i) assert.ok(y>=trace[i-1]![1]!);
    if(z>=-3&&z<=3) assert.ok(stairs.some((b,j)=>{
      const a=stairs[j-1];
      return a && z>=b.z-.001 && z<=a.z+.001 &&
        (Math.abs(b.y-y)<=.03||Math.abs(a.z-z)<=.03 && y>=a.y-.001 && y<=b.y+.001);
    }),String(v));
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.locator('#stage[data-motion=reduced]').waitFor();
  await r.address('blackwell.b.red_velvet_theater');
  const down=r.city.room!.stairs.find(s=>s.to===-1)!.path;
  // 剧院的门厅加深，简图第一屏先穿过门厅，梯井再进入可点范围。
  assert.deepEqual(await walk(r,{x:0,y:0,z:6},true),{x:0,y:0,z:6});
  assert.deepEqual(await walk(r,{x:-6,y:-1.5,z:.15},true),down[10]);
  await climb(r,'ArrowUp',-3);
  await climb(r,'s',0);
  // 反向进入白帘桥。到街口前仍在同一段，只有最后一步发换区回执。
  const to='blackwell.d.span3_whitecurtain';
  await r.district(to);
  await r.action('city',{op:'city',action:'go',district:'blackwell.d.span4_blackstone'});
  const road=r.city.roads.find(s=>s.to===to)!;
  assert.deepEqual(r.city.at,road.start);
  for(let i=4;i<road.path.length-1;i=Math.min(i+10,road.path.length-2)) {
    const a=road.path[i-1]!,b=road.path[i]!;
    assert.deepEqual(await walk(r,{...b,z:(a.z+b.z)/2},true),b);
    if(i===road.path.length-2) break;
  }
  await p.locator('#flat').press('w');
  await p.locator('#stage[data-layout="'+to+'"]').waitFor();
  assert.match(await p.locator('#feedback').textContent()??'',/前往.*白帘桥/);
});

test('宵见港町 · 减少动态时资源到达补绘，点选鸟居石阶及平台，方向键越过两段石阶',async t=>{
  const r=await travel(t,{three:true,width:1440}),p=r.page;
  // 暂缓一份清单，保证首次静止帧先用回退件绘制。
  let release!:()=>void;
  const held=new Promise<void>(resolve=>{release=resolve;});
  await p.route('**/scene-assets/textures/manifest.json',async route=>{await held;await route.continue();});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.locator('main[data-ready=yes]').waitFor();
  await observeCamera(r);
  try {
    await r.begin('yoimi');
    await p.locator('#stage[data-motion=reduced] #cityView[data-block="yoimi.d.harbor_town"]').waitFor();
    const initial=await p.evaluate(async()=>{
      const {renderReport}=await import('/render-clock.js' as string);
      const {resourceUsage}=await import('/scene-assets/library.js' as string);
      return {revision:(window as ObservedWindow).cityCamera.revision,
        pending:resourceUsage().some((e:{batch:string;pending:boolean})=>e.batch==='hd2d'&&e.pending),
        fps:renderReport(document.querySelector('#stage')).fps};
    });
    assert.equal(initial.fps,0);
    assert.ok(initial.pending);
    release();
    await p.waitForFunction(rev=>(window as ObservedWindow).cityCamera.revision>rev,initial.revision);
  } finally {release();}
  const path=r.city.streetSteps.find(s=>s.path[0]!.x===0)!.path;
  const step=path[3]!;
  const mid={...step,z:(path[2]!.z+step.z)/2};
  assert.deepEqual(await walk(r,mid),step);
  assert.deepEqual(await walk(r,{x:0,y:1.45,z:-9.1}),{x:0,y:1.45,z:-9});
  assert.ok(r.city.path.some(p=>p.y===.65));
  assert.deepEqual(await walk(r,mid),step);
  await p.locator('#mapMode').click();
  await climb(r,'s',0);
  await climb(r,'ArrowUp',1.45);
  await climb(r,'w',0);
  assert.ok(r.city.at.z<=-12.5);
  await climb(r,'s',1.45);
  await climb(r,'ArrowDown',0);
  assert.ok(r.city.at.z>=-5.2);
});

test('酒馆地图 · 同街连走只更新修订，换街仍合并一条有正文的动作',async t=>{
  // 和成卡相同的桥接、专用端口和助手消息接口。此处地图及内存账本由测试服务提供。
  const {page:p}=await travel(t);
  const origin=new URL(p.url()).origin;
  await p.route('**/walk-host',route=>route.fulfill({contentType:'text/html;charset=utf-8',body:
    '<!doctype html><body><iframe hidden id="assistant" name="assistant"></iframe><div id="chat"></div><form id="send_form"></form>'}));
  await p.goto(origin+'/walk-host');
  await p.evaluate(installTavern,{greeting:'雨停了。',title:'石阶',book:'街景'});
  await p.addInitScript(()=>{
    if(window.frameElement?.id!=='soul-world') return;
    const request=async(data:{op:string})=>{
      const res=data.op==='cities'?await fetch('/api/cities'):await fetch('/api',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      const body=await res.json();
      if(!res.ok) throw Error(body.error);
      return body;
    };
    Object.assign(window,{__soulMap:{origin:location.origin,ticket:location.hash.slice(1),request,
      asset:(path:string)=>new URL(path,location.origin).href,
      load:(url:string)=>import(url),hooks:async(url:string)=>(await fetch(url)).json()}});
  });
  const bundle=await build({entryPoints:[fileURLToPath(new URL('../../st/bridge.js',import.meta.url))],
    bundle:true,write:false,platform:'browser',format:'iife',globalName:'bridge'});
  const helper=p.frame({name:'assistant'})!;
  await helper.addScriptTag({content:bundle.outputFiles[0]!.text});
  await helper.evaluate(()=>{
    (window as any).bridge.startBridge({autoOpen:true,
      request:async(data:unknown)=>(await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data)})).json(),
      mountMap:(frame:HTMLIFrameElement,ticket:string,origin:string)=>{frame.src=origin+'/#'+ticket;}});
  });
  const map=p.frameLocator('#soul-world');
  await map.locator('#origins [data-origin="yoimi"]').click();
  const form=map.locator('.arrival-form');
  await form.locator('[name=race]').selectOption('race.human');
  await form.locator('[name=name]').fill('桑蒲');
  await form.locator('[name=origin]').fill('带着药箱进城。');
  await form.locator('button[type=submit]').click();
  const ready=async(version:number)=>{
    await map.locator('main[data-version="'+version+'"]:not([aria-busy=true])').waitFor();
    const row=await p.evaluate(peek);
    assert.equal(row.stat._rev,version);
    assert.equal(row.mark.rev,version);
    return row;
  };
  const initial=await ready(1);
  assert.equal(initial.mark.source,'map');
  for(const [i,key] of ['w','w','s'].entries()) {
    await map.locator('#flat').press(key);
    const row=await ready(i+2);
    assert.equal(row.count,initial.count);
    assert.equal(row.tail,initial.tail);
    assert.equal(row.mark.actions,initial.mark.actions);
    assert.deepEqual(row.stat.hooks,initial.stat.hooks);
    assert.deepEqual(row.stat._map,initial.stat._map);
    assert.equal(await map.locator('#feedback').textContent(),'');
  }
  await map.locator('#links [data-pass=go]').first().click();
  const next=await ready(5);
  assert.equal(next.count,initial.count);
  assert.notEqual(next.tail,initial.tail);
  assert.equal(next.mark.actions,(initial.mark.actions??1)+1);
  assert.notEqual(next.stat.where.district,initial.stat.where.district);
  assert.ok(next.stat.hooks.some((h:{kind:string})=>h.kind==='street'));
});

async function school(r:Route,c:Course,gate:CityBlueprint['gates'][number]){
  const course=c.id,study=(action:string)=>r.action('school',{op:'study',action,course});
  await r.address(c.school);
  await study('enroll');
  for(let i=0;i<c.sessions;i++) {
    await study('attend');
    assert.equal(await r.page.locator('#detail progress').first().getAttribute('value'),String(i+1));
  }
  if(c.exam.kind==='practical') {await study('practice');await study('practice');}
  if(c.exam.kind==='field') {
    assert.ok(c.city);
    await gateOut(r,gate);
    await study('field');
    assert.ok(r.snap.s3View.schools.records[course]!.field);
    await returnCity(r,c.city);
    await r.address(c.school);
  }
  const choices=(c as Course&{choices:string[]}).choices;
  for(const answer of choices.slice(0,-1)) {
    const box=await r.chapter('school');
    assert.ok(await box.locator('.exam-question').count());
    await fit(r.page);
    await r.action('school',{op:'study',action:'exam',course,answer});
  }
  assert.ok(r.snap.s3View.schools.certificates.includes(course),JSON.stringify(r.stat.verdict));
  assert.ok(r.stat.assets.courses.some(x=>x.id===course&&x.exam?.includes('通过')));
  assert.match(await r.page.locator('#detail').innerText(),/合格/);
}

async function play(r:Route,city:string) {
  const tables=[...reg.casinoGames.values()].filter(g=>g.city===city);
  const g=tables.find(v=>!['voyage','lottery','roulette','dice'].includes(v.kind))!;
  await r.address(g.venue);
  const game=g.id,play=(action:string,extra:Record<string,unknown>={},values:Record<string,string|number>={})=>
    r.action('casino',{op:'gamble',action,game,...extra},values);
  await play('bet',{},{stake:g.minBet});
  for(let n=0;r.stat.assets.bets.some(b=>b.game===game);n++){
    assert.ok(n<60,g.name+' 迟迟未结算');
    const table=r.snap.s3View.casino.tables.find(x=>x.game===game)!;
    await fit(r.page);
    switch(g.kind) {
      case 'liar_dice': if(table.call) await play('challenge'); else await play('call',{},{count:1,face:1}); break;
      case 'cards21':await play('stand');break;
      case 'heat_ticket':await play('swap',{},{index:2});break;
      case 'arena':await play('move',{move:['heavy','guard','stab'][n%3]});break;
      case 'archery':assert.ok(table.point!=null);await play('shoot',{},{aim:-table.point});break;
      case 'race':await play('move',{move:table.heat>=4?'brake':'boost'});break;
      case 'hanafuda':await play(r.snap.acts.some(x=>x.op?.game===game&&x.op.action==='collect')?'collect':'play');break;
      default:assert.fail(g.kind);
    }
  }
  assert.ok(r.snap.s3View.casino.history.some(x=>x.game===game&&x.detail));
  const ship=tables.find(v=>v.kind==='voyage');
  if(ship) {
    if(r.city.building!==ship.venue)await r.address(ship.venue);
    const detail=await r.chapter('casino'),bet=detail.locator('article.voyage').first();
    const text=await bet.innerText();
    assert.match(text,/押归航 × .*[\s\S]*押沉没 × /);
    assert.match(text,/押中约得/);
    const order={op:'gamble',action:'bet',game:ship.id,side:'returned'};
    const voyage=r.find(order).op!.voyage;
    await fit(r.page);
    await r.action('casino',order,{stake:ship.minBet});
    if(r.stat.pending.length)await r.decide(true);
    assert.ok(r.stat.assets.bets.some(b=>b.game===ship.id&&b.target===voyage));
  }
  return g.kind;
}

async function wilderness(r:Route,city:CityBlueprint) {
  const gate=city.gates.find(g=>g.to==='wild')!;
  await gateOut(r,gate);
  assert.equal(r.stat.where.wild?.anchored,false);
  await r.action('frontier',{op:'plant'});
  assert.equal(r.stat.where.wild?.anchored,false);
  assert.ok((await r.decide(true))?.ok);
  assert.ok(r.stat.where.wild?.anchored&&r.stat.where.wild.stakeId);
  await r.action('combat',{op:'fight'});
  const combat=()=>{assert.ok(r.snap.s1View);return r.snap.s1View.combat;};
  const fight=combat();
  assert.ok(fight.active);
  assert.equal(fight.board.length,81);
  assert.ok(fight.foes.length>0);
  const box=await r.chapter('combat');
  assert.equal(await box.locator('.tactics button').count(),81);
  await fit(r.page);
  if(r.stat.pc.stamina.cur<2)await r.action('combat',{op:'guard'});
  const target=combat().foes.filter(e=>e.line?.clear&&e.line.distance<=e.line.aimReach)
    .sort((x,y)=>x.line!.distance-y.line!.distance)[0];
  assert.ok(target?.line,JSON.stringify(combat().foes));
  assert.equal(target.line.reach,reg.weapons.get(loadout)!.reach);
  if(target.line.distance>target.line.reach)await r.action('combat',{op:'aim',target:target.id});
  const position=combat().foes.find(e=>e.id===target.id)!.cell;
  await box.locator('.tactics [data-cell="'+position+'"]').click();
  assert.ok(await box.locator('.cell-orders [data-op=shoot]').count());
  assert.match(await box.locator('.cell-orders').innerText(),/攻击线畅通|已瞄准/);
  await r.action('combat',{op:'shoot',target:target.id});
  const shot=r.stat.hooks.find(h=>['shot','misfire'].includes(h.kind));
  assert.ok(shot,JSON.stringify([r.stat.verdict,r.stat.hooks,r.snap.steps.at(-1)?.text]));
  assert.equal(r.stat.pack.weapons.find(w=>w.id===loadout)!.loaded,0);
  if(combat().active)await r.action('combat',{op:'flee'});
  assert.ok(!combat().active);
  await returnCity(r,city.id);
  const press=[...reg.presses.values()].find(p=>p.city===city.id)!;
  const issue=r.snap.acts.find(a=>a.op?.op==='press'&&a.op.action==='buy'&&String(a.op.id).startsWith(press.id+'.'));
  assert.ok(issue?.op,'回城后需有当地报刊');
  await r.action('news',issue.op);
  assert.ok(r.snap.s2View.press?.volumes.some(v=>v.id===issue.op!.id));
  const pages=r.page.locator('#detail .newspaper');
  assert.ok(await pages.count()>0);
  await pages.last().locator('summary').click();
  assert.ok((await pages.last().innerText()).length>60);
  return [fight.foes.length,shot.kind];
}

const races=[...reg.races.keys()];
for(const [index,city] of [...reg.cities.values()].entries())test('主城生活与远征 · '+city.id,async t=>{
  // 置业验收用高资金的独立库。报价、课时、判卷、赌桌、武器、敌人及所有支出均按原表。
  const r=await travel(t,{wealth:8_000_000,width:[1366,390,320][index%3]!});
  const id=city.id,race=races[index%races.length]!;
  await r.begin(id,race);
  const shop=(kind:string)=>city.buildings.find(b=>b.facilities.includes(kind));
  const venue=shop('shop_arms')!;
  await r.address(venue.id);
  const ammo=index%2?'amm.damp':'amm.lead';
  for(const item of ['itm.stake',loadout,ammo])await r.action('services',{op:'buy',item},{n:item===ammo?2:1});
  await r.action('combat',{op:'equip',weapon:loadout});
  await r.action('combat',{op:'reload',weapon:loadout,ammo});
  assert.equal(r.stat.pack.weapons.find(w=>w.id===loadout)?.loaded,1);
  const home=city.properties.filter(p=>p.tenure.includes('buy')&&!p.restriction).at(-1)!.id;
  const paid=await deed(r,home,shop('notary')!.id,id==='alden'||id==='velk');
  const slots=r.city.room!.slots;
  const upper=slots.find(s=>s.at.y>0);
  assert.ok(upper);
  await install(r,home,'mod.study',upper.index);
  await r.action('city',{op:'city',action:'stairs',floor:1});
  assert.equal(r.city.at.y,upper.at.y);
  const course=[...reg.courses.values()].find(c=>c.city===id&&c.id.endsWith('.'+syllabus[id]))!;
  await school(r,course,city.gates.find(g=>g.to==='wild')!);
  const table=await play(r,id);
  const [foes,result]=await wilderness(r,city);
  await fit(r.page);
  console.log('CITY '+JSON.stringify({id,race,home,paid,exam:course.exam.kind,certificate:course.id,table,
    foes,ammo,result,news:r.snap.s2View.press?.volumes.at(-1)?.id,rev:r.snap.rev}));
});
