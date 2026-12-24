// M10.14h 用。先复用主采集的挂点，只为仍缺的票或新增组件走正式路径。
// 从公开现场挑路线，重复路径走本地预览和提交。绝不在渲染画面里点名调用模型工厂。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,copyFileSync,constants} from 'node:fs';
import {join,relative,resolve,sep} from 'node:path';
import {chromium,type Browser} from 'playwright-core';
import {library,startWorld} from './generated.ts';
import {worldVersion} from '../../src/world/edition.ts';
import {withTravelSupplies} from './world-revisit.ts';
import {create,observe,resolve as move,type State,type Action} from '../../src/world/simulation.ts';
import {sceneRef} from '../../src/world/scene.ts';
import {sceneOrders,sceneUses,landmarkOrders,furnitureOrders,floorOrders,soilOrders} from '../../web/world/scene-catalog.js';
import {environmentFor,grain,edgeLots,roofPlan} from '../../web/world/scene-assets/layout.js';
import {pieceReview,type artManifest} from './world-art.ts';

const kit=withTravelSupplies(library);

type World={position:number[];rotation:number[];scale:number[];lo:number[];hi:number[]};
type Mount={site:string;orders:string[];scope?:string[];world?:World|null;named?:string[];inputs?:string[]};
type Part={site:string;part:string;version:number;scope:string[];at:{x:number;y:number;z:number};material:string;world?:World|null};
type Shot={name:string;angle:string;foot:string;version:string;sites:Mount[];orders:string[];kits:string[];state:string;
  seed?:string;way?:string;width?:number;components?:Part[]};
type Index=ReturnType<typeof artManifest>;
type Sample={seed:string;actions:Action[];way:string;targets:string[];layout?:string;section?:string;deck?:string;confirmSite?:string;confirmPieces?:string[]};
type Evidence={id:string;version:number;receipt:number;batch:string;shot:string;site:string;sha256:string;scope:string[];world:World|null};
const args=process.argv.slice(2),flag=(key:string)=>args.includes(key)?args[args.indexOf(key)+1]:undefined;
const folder=resolve(args[0]&&!args[0].startsWith('--')?args[0]:'docs/world-draft13');
const file=resolve(args[1]&&!args[1].startsWith('--')&&!args[0]?.startsWith('--')?args[1]:join(folder,'scene-art.json'));
const draft=resolve(import.meta.dirname,'../../docs/world-draft12');
const oldPath=relative(draft,folder);
assert.ok(oldPath==='..' || oldPath.startsWith('..'+sep) || resolve(oldPath)===oldPath,'不得覆盖 draft.12 的取景');
const resume=args.includes('--resume'),report=join(folder,'scene-sites.json');
if (!resume) assert.ok(!existsSync(report),'此目录已有取景，请使用 --resume 或新的目录');
const accepted=JSON.parse(readFileSync(file,'utf8')) as Index;
assert.ok(accepted.baseline && accepted.generated.length,'请先写本批 world:art 清单');
const initial=JSON.parse(readFileSync(join(folder,'scene-cost.json'),'utf8')) as {
  completed:boolean;worldVersion:string;browser:string;observed:string[];costs:Shot[];
};
assert.ok(initial.completed,'请先完成主场景采集');
assert.equal(initial.worldVersion,worldVersion);
const installed=new Set<string>(Object.values(sceneUses).flat());
const tickets=new Map(accepted.batches.flatMap(b=>b.tickets.map(t=>[t.id,{...t,batch:b.batch}] as const)));
const generated=new Map<string,Index['generated'][number]>(accepted.generated.map(g=>[g.id,g]));
const built=new Map<string,{shot:string;mount:Part;sha256:string}>();
const evidence=new Map<string,Evidence>();
const review=pieceReview(accepted);
const perPiece=new Map<string,{shot:string;site:string;basis:'node'|'merged';sha256:string}>();
const known=new Map(review.index.map(row=>[row.key,row] as const));
const unexpected=new Set<string>();
const digest=(name:string)=>{
  assert.match(name,/^[a-zA-Z0-9_-]+$/);
  return createHash('sha256').update(readFileSync(join(folder,name+'.jpg'))).digest('hex');
};
const priority=new Map<string,number>();
function rank(shot:Shot,id:string) {
  if(shot.name==='stairs' && ['WAY-05','WAY-06'].includes(id) ||
    shot.name==='rung' && ['WAY-13','WAY-14'].includes(id)) return 3;
  if(/clear|form|corridor|morning|bag|preview|arrange|options|dawn/.test(shot.name)) return 0;
  return (shot.width??1366)<760?1:2;
}
function checkWorld(world:World) {
  assert.deepEqual([world.position.length,world.rotation.length,world.scale.length,world.lo.length,world.hi.length],[3,4,3,3,3]);
  for(const numbers of Object.values(world) as number[][]) assert.ok(numbers.every(Number.isFinite));
  assert.ok(world.lo.every((v,i)=>v<=world.hi[i]!));
}
function record(shot:Shot) {
  assert.equal(shot.state,'ready',shot.name);
  assert.deepEqual(new Set(shot.sites.flatMap(x=>x.orders)),new Set(shot.orders));
  const hash=digest(shot.name);
  // 先验整张照片。未通过的照片保留原件，不让前面读到的挂点掩盖后续补录需求。
  for(const {site,orders,world} of shot.sites) {
    if(world) checkWorld(world);
    for(const ref of orders) {
      const [id,v]=ref.split('@');
      assert.ok(id && installed.has(id),ref);
      const t=tickets.get(id)!;
      assert.equal(t.kind,'正式装配位',ref);
      assert.equal(t.version,Number(v),ref);
      assert.deepEqual(sceneOrders.get(id),{batch:t.batch,version:t.version});
      assert.ok(shot.kits.includes(t.batch) && site,ref);
      assert.ok(t.mount?.sites.some(prefix=>site.startsWith(prefix)),site+' 未登记 '+ref);
    }
  }
  for(const mount of shot.components??[]) {
    const spec=generated.get(mount.part);
    assert.ok(spec && spec.version===mount.version,mount.part+' 组合件版本');
    assert.ok(spec.sites.some(prefix=>mount.site.startsWith(prefix)),mount.site+' 未登记 '+mount.part);
    assert.ok(mount.scope.length && Object.values(mount.at).every(Number.isFinite));
    if(mount.world) checkWorld(mount.world);
  }
  for(const mount of shot.sites) {
    if(!mount.world || mount.site.startsWith('stake/') &&
        !shot.components?.some(p=>p.site==='stake/placed')) continue;
    const note=(key:string,basis:'node'|'merged')=>{
      const p=known.get(key);
      if(!p?.slot || !mount.orders.includes(p.id+'@'+p.v)) {
        unexpected.add([key,shot.name,mount.site].join(' / '));return;
      }
      if(!perPiece.has(key) || perPiece.get(key)?.basis==='merged' && basis==='node')
        perPiece.set(key,{shot:shot.name,site:mount.site,basis,sha256:hash});
    };
    for(const key of mount.named??[]) note(key,'node');
    for(const key of mount.inputs??[]) note(key,'merged');
  }
  for(const {site,orders,scope=[],world=null} of shot.sites) for(const ref of orders) {
    const id=ref.split('@')[0]!;
    const t=tickets.get(id)!;
    const score=rank(shot,id);
    if((priority.get(id)??-1)<score) {
      priority.set(id,score);
      evidence.set(id,{id,version:t.version,receipt:t.receipt,batch:t.batch,shot:shot.name,site,scope,world,sha256:hash});
    }
  }
  for(const mount of shot.components??[]) {
    if(mount.part==='stake' && mount.site!=='stake/placed') continue;
    if(!built.has(mount.part) || !built.get(mount.part)?.mount.world && mount.world)
      built.set(mount.part,{shot:shot.name,mount,sha256:hash});
  }
}
for(const shot of initial.costs) if(shot.orders.length || shot.components?.length) record(shot);
assert.deepEqual(initial.observed,[...evidence.values()].map(t=>t.id+'@'+t.version).sort());
const errors:string[]=[],costs:Shot[]=[],attempts:Sample[]=[];
const reuse=flag('--reuse');
if(reuse || resume && existsSync(report)) {
  const source=reuse?resolve(reuse):folder;
  const old=JSON.parse(readFileSync(join(source,'scene-sites.json'),'utf8'));
  assert.equal(old.worldVersion,worldVersion);
  assert.equal(old.browser,initial.browser);
  // 如首轮有一张在写入 costs 前出错，observed 本身可能含有那张的部分挂点。
  // 原报告和照片保持原样，仅复用有完整现场记录的照片，逐张重建索引。
  if(reuse) assert.deepEqual(JSON.parse(readFileSync(join(source,'scene-cost.json'),'utf8')),initial);
  for(const shot of old.costs) {
    assert.match(shot.name,/^site-[a-f0-9]+-\d+$/);
    if(reuse) copyFileSync(join(source,shot.name+'.jpg'),join(folder,shot.name+'.jpg'),constants.COPYFILE_EXCL);
    record(shot);costs.push(shot);
  }
  for(const item of old.observed) if(costs.some(c=>c.name===item.shot) || initial.costs.some(c=>c.name===item.shot))
    assert.equal(digest(item.shot),item.sha256);
  if(reuse) console.log('复核沿用',initial.costs.length,'张主采集，',costs.length,'张有完整记录的补录');
}
const missing=()=>[...installed].filter(id=>(priority.get(id)??-1)<2).sort();
const missingBuild=()=>[...generated.keys()].filter(id=>!built.has(id)).sort();
const needs=(id:string)=>generated.has(id)?!built.has(id):installed.has(id)&&(priority.get(id)??-1)<2;
const sections=new Set<string>();
const seedBase=flag('--seed')??'烟雨踏勘';
const limit=Number(flag('--limit')??24);
assert.ok(Number.isSafeInteger(limit) && limit>=1,'--limit 需为正整数');
const list=flag('--plans');
const plans=list?JSON.parse(readFileSync(resolve(list),'utf8')) as Sample[]:[];
for(const p of plans) {
  assert.ok(typeof p.seed==='string' && p.seed && Array.isArray(p.actions),'补录路线须含种子和完整的已确认动作');
  p.way=p.way??'replay';p.targets=p.targets??[];
  if(p.confirmPieces) assert.ok(p.confirmPieces.length && p.confirmPieces.every(k=>known.get(k)?.slot),
    '分件补录只能选择有装配位的具名件');
}
function targets(scene:ReturnType<typeof observe>) {
  const items=new Set<string>();
  function add(...keys:(string|undefined)[]) { for(const k of keys) if(k && needs(k)) items.add(k); }
  const {space,ground,frame,wilderness}=scene;
  const env=environmentFor(scene),style=space.deck?.style;
  if(!env.allowed) return [];
  const catalog=(book:Record<string,string>,id?:string)=>id?book[id]:undefined;
  add('grade',catalog(floorOrders,style));
  if(env.kind==='wild'||env.kind==='town') add('skyline');
  for(const lot of edgeLots(scene,env)) {
    add('stall');
    if(lot.use==='lamp') add('WAY-09','LIT-06');
    if(lot.use==='bench') add('STR-12');
    if(lot.use==='mile') add('STR-16');
    if(lot.node) add(lot.node.slice(0,-2).replace('_','-'));
  }
  if(env.gates.length) add('gate');
  if(env.ridges.length) add('ridge');
  if(env.tower) add('monument');
  if(env.windows.some((w:{tracery?:boolean})=>w.tracery)) add('vault');
  for(const p of space.parts) {
    add(catalog(furnitureOrders,p.id));
    if(p.id==='counter') add('OBJ-03','CIV-40','CIV-41','CIV-42');
  }
  for(const mark of space.marks) add(catalog(landmarkOrders,mark.art));
  if(wilderness?.anchor) add('CMP-05','stake');
  for(const b of env.spans) {
    const code=frame.kind==='town' || b.y>(env.stream?.crossing.y??b.y)?'BRG-05':'BRG-03';
    add('span',code+'A',code+'B',code+'C');
  }
  if(env.stream) {
    const code=ground==='slate' || frame.kind==='town'?'WTR-05':
      grain(env.origin,env.stream.x,env.stream.z)%2?'WTR-01':'WTR-06';
    add('channel',code+'A',code+'B');
  }
  for(const h of env.houses) {
    if(!h.near) continue;
    const {code,fitted}=roofPlan(h,ground);
    add('frontage');
    if(fitted) add('ROF-'+code+'A',code==='01'?'ROF-01B':undefined);
    if(h.door) add('STR-05','STR-06');
  }
  for(const d of env.doors) add('jamb','WAY-09','DRS-'+d.model+'A','DRS-'+d.model+'B');
  if(style==='wild') {
    const soil=catalog(soilOrders,ground);
    add(soil,soil?.replace(/A$/,'C'),'apron','grove','FAR-03');
    if(ground==='forest') add('TRE-01A','TRE-03A','TRE-08A','HER-01A','HER-02A');
    else add(soil?.replace(/A$/,'D'),'HER-13A');
  } else {
    add('WAY-11');
    if(style==='town') add('WAY-10','FAR-01');
    if(style==='terrace') add('WAY-12');
    if(env.eaves.length && frame.kind==='town') add('STR-13','STR-14','drainage');
    if(style==='timber'||style==='stone') {
      add('room','LIT-07');
      if(env.doors.length) add('HME-08');
      if(env.windows.length) add('HME-22','LIT-08','WIN-01A');
      for(const family of style==='timber'?['01','03','04']:ground==='forest'?['06','08','09']:ground==='clay'?['02','12','13']:['05','09','10'])
        add('WAL-'+family+'C');
    }
  }
  if(env.stream) add('TRE-04A','HER-11A');
  if(scene.exits.some(e=>e.kind==='boundary' && !env.gates.some((g:{side:string;origin:{x:number;y:number;z:number}})=>
    g.side===e.side && g.origin.x===e.gate.x && g.origin.y===e.gate.y && g.origin.z===e.gate.z)))
    add(ground==='forest'?'RTE-02A':'RTE-01A');
  for(const l of space.links) {
    if(l.access) add('trestle',l.access==='ladder'?'WAY-13':'WAY-05');
    else if(frame.kind!=='wild') add('WAY-07','DRS-04A','DRS-05A');
  }
  return [...items];
}

// 在临时规则副本中只保留每个可到达楼面的最短路径，避免为整批种子重复启动浏览器。
// 这些候选不是实拍证据，只有后面的正式入口看到了对应挂点才记入 observed。
function candidates(seed:string) {
  const queue:{state:State;actions:Action[]}[]=[{state:create(seed,kit),actions:[]}];
  const seen=new Set<string>(),choices:Sample[]=[];
  const plant=needs('stake') || needs('CMP-05');
  for(let i=0;i<queue.length && i<80;i++) {
    const {state,actions}=queue[i]!;
    const ref=sceneRef(state),here=state.map.sites[state.at]!.space;
    const key=[ref.section,here.foot.y,here.foot.x,here.foot.z,state.on].join('/');
    if(seen.has(key)) continue;
    seen.add(key);
    const step=(a:Action)=>{
      const next=structuredClone(state);
      const result=move(next,a,kit);
      if(result.turn && next.hp) queue.push({state:next,actions:[...actions,a]});
    };
    if(!state.on && !actions.some(a=>a.type==='lamp')) {
      const before=queue.length;
      step({type:'lamp',at:ref});
      if(queue.length>before) continue;
    }
    const view=observe(state,kit);
    const deck=view.space.deck?.id;
    if (!deck || !view.here.lit) continue;
    const way=view.frame.kind+'-'+deck;
    const tags=targets(view);
    const select=()=>({seed,way,actions,targets:tags,layout:ref.layout,section:ref.section,deck});
    if(tags.length) choices.push(select());
    if(plant && view.wilderness?.action) {
      const planted=structuredClone(state),action=view.wilderness.action;
      if(move(planted,action,kit).turn) {
        const actual=observe(planted,kit);
        if(actual.wilderness?.anchor) choices.push({...select(),way:'stake',actions:[...actions,action],targets:targets(actual)});
      }
    }
    for(const e of view.frame.edges) {
      if(e.locked || state.visited.includes(e.to)) continue;
      step(e.action);
    }
    for(const c of view.space.connections) {
      if(!c.toDeck || here.seen.includes(c.toDeck)) continue;
      step({type:'walk',at:ref,to:c.to});
    }
  }
  return choices;
}

type Reply={error?:string;reason?:string;state:{version:number;ticks:number};scene:ReturnType<typeof observe>;
  result:{ok:boolean;reason?:string};steps:{actionId:string}[]};
async function replay(url:string,route:Sample) {
  const ref={saveId:'solo',branchId:'main'};
  async function post(op:string,input:object={}) {
    const response=await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...ref,op,...input})});
    const r=await response.json() as Reply;
    assert.ok(response.ok,op+' '+r.error);
    return r;
  }
  let now=await post('open');
  for(const [i,action] of route.actions.entries()) {
    const ask={action,expectedVersion:now.state.version};
    const before=await post('preview',ask);
    assert.equal(before.reason,undefined,route.seed+' 第 '+(i+1)+' 步不可预览');
    now=await post('act',{...ask,actionId:'mount-'+(i+1)});
    assert.ok(now.result.ok,route.seed+' 第 '+(i+1)+' 步未提交 '+now.result.reason);
    assert.equal(now.state.version,ask.expectedVersion+1);
  }
  if(route.layout) assert.equal(now.scene.frame.layout,route.layout);
  if(route.section) assert.equal(now.scene.frame.section,route.section);
  if(route.deck) assert.equal(now.scene.space.deck?.id,route.deck);
  return now;
}
function remaining() {
  return [...missing(),...missingBuild()];
}

async function capture(browser:Browser,route:Sample) {
  const {seed,way}=route;
  const key=JSON.stringify([seed,route.actions]);
  if(sections.has(key) || costs.some(c=>c.seed===seed && c.way===way && (c as Sample & Shot).section===route.section)) return;
  sections.add(key);
  attempts.push(route);
  const host=await startWorld({file:':memory:',seed,port:0,kit});
  try {
    const now=await replay(host.url,route),{scene,state}=now;
    const page=await browser.newPage({viewport:{width:1366,height:800},locale:'zh-CN',reducedMotion:'reduce'});
    const trouble=(message:string)=>errors.push(seed+' '+message);
    page.setDefaultTimeout(25000);
    page.on('pageerror',e=>trouble(e.message));
    page.on('console',m=>{if(/无法释放场景|场景采用简化件|场景资源未能载入/.test(m.text())) trouble(m.text());});
    try {
      const start=performance.now();
      await page.goto(host.url);
      const marker='main[data-ready=yes][data-version="'+state.version+'"]:not([aria-busy=true])';
      await page.locator(marker).waitFor();
      const stage=page.locator('#stage');
      if(await stage.getAttribute('data-render')!=='three') await page.click('#mapMode');
      await page.locator('#stage[data-render=three] #world:is([data-art-state=ready],[data-art-state=fallback]):not([data-moving])').waitFor();
      await page.mouse.move(2,2);
      const title=await page.locator('#site').innerText();
      const shot=await page.locator('#world').evaluate(async canvas=>{
        const endpoint='/scene-assets/library.js';
        const actual=await import(endpoint);
        const ledger=actual.mountedScene(canvas);
        if(!ledger) throw Error('挂点提交已过期');
        const d=canvas.dataset;
        const stage=document.querySelector<HTMLElement>('#stage')!;
        const viewFile='/view.js';
        const {actors,faces,directions,scale,viewWidth,opening,active,origin}=(await import(viewFile)).inspectView(canvas);
        return {angle:stage.dataset.angle!,foot:d.foot!,version:document.querySelector('main')!.dataset.version!,
          state:d.artState!,issues:d.artErrors,detail:d.detail,sight:d.sight,light:d.light,
          pose:{actors,faces,directions,scale,viewWidth,opening,active,origin},
          cost:JSON.parse(d.artCost!) as {calls:number;triangles:number;geometries:number;textures:number},
          sites:ledger.sites as Mount[],components:ledger.components as Part[],resources:ledger.resources,
          orders:d.artOrders!.split(' ').filter(Boolean),kits:d.artKits!.split(' ').filter(Boolean)};
      });
      assert.equal(shot.state,'ready',seed+' '+shot.issues);
      assert.ok(shot.cost.calls>0 && shot.cost.triangles>0);
      assert.equal(shot.foot,await stage.getAttribute('data-foot'));
      assert.equal(shot.version,String(state.version));
      const added=[...shot.orders.map(r=>r.split('@')[0]!),...shot.components.map(c=>c.part)].filter(needs);
      const confirm=route.confirmSite;
      if(confirm) {
        const found=shot.components.filter(m=>m.site.startsWith(confirm) && m.world);
        assert.ok(found.length,seed+' 没有实物挂点 '+confirm);
        for(const frame of found) if(frame.site.startsWith('canopy/frame/')) {
          const cloth=frame.site.replace('canopy/frame/','canopy/cloth/');
          assert.ok(shot.components.some(m=>m.site===cloth && m.world),seed+' 缺少排架上的张挂织物 '+cloth);
        }
      }
      // 按原路点灯和选房，只有提交后真的留下了相应节点或合批输入才算取到。
      for(const key of route.confirmPieces??[]) {
        const ticket=known.get(key)!;
        assert.ok(shot.sites.some(m=>m.world && m.orders.includes(ticket.id+'@'+ticket.v) &&
          (m.named?.includes(key) || m.inputs?.includes(key))),seed+' 缺少实装分件 '+key);
      }
      if(!added.length && !confirm && !route.confirmPieces) return;
      for(const m of shot.sites) assert.ok(m.world && m.world.lo.every(Number.isFinite),m.site+' 无装配实物');
      const slug=createHash('sha256').update(key).digest('hex').slice(0,13);
      const name='site-'+slug+'-'+shot.angle;
      const row={name,seed,title,way,width:1366,mode:'three',...shot,waitMs:Math.round(performance.now()-start),
        branch:'main',ticks:state.ticks,source:scene.here.source,weather:scene.weather,area:scene.frame.area,
        scene:scene.frame.scene,layout:scene.frame.layout,section:scene.frame.section,deck:scene.space.deck?.id,
        route:route.actions,actionIds:now.steps.map(step=>step.actionId)};
      const target=join(folder,name+'.jpg');
      assert.ok(!existsSync(target),'取景同名，先核对证据或更换补录种子 '+name);
      await page.screenshot({path:target,quality:94});
      record(row);
      costs.push(row);
      console.log(name,title,[...new Set([...added,...route.confirmPieces??[]])].join(' '));
    } finally {await page.close();}
  } catch(e) {
    errors.push(seed+' '+way+' '+(e instanceof Error?e.message:String(e)));
  } finally {await host.close();}
}

function writeReport(completed:boolean) {
  const pending=missing(),unseen=missingBuild();
  const observed=[...evidence.values()].sort((a,b)=>a.id.localeCompare(b.id,'en'));
  writeFileSync(report,JSON.stringify({worldVersion,browser:initial.browser,
    pieceReview:{sha256:review.sha256,matched:perPiece.size,unexpected:[...unexpected],
      missing:review.index.filter(p=>p.slot && !perPiece.has(p.key)).map(p=>p.key)},
    completed:completed && !errors.length && !pending.length && !unseen.length,
    original:initial.observed.length,observed,pending,costs,generated:Object.fromEntries(built),unseen,
    reused:reuse?relative(folder,resolve(reuse)).split(sep).join('/'):undefined,attempts,errors},null,2)+'\n');
  if(completed) writeFileSync(join(folder,'scene-pieces.json'),JSON.stringify({worldVersion,
    ledger:review.sha256,previews:review.previews,unexpected:[...unexpected],
    parts:review.index.map(p=>({...p,instance:perPiece.get(p.key)??null}))},null,2)+'\n');
}
if((remaining().length || plans.some(p=>p.confirmSite || p.confirmPieces)) && !args.includes('--index-only')) {
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    assert.equal(browser.version(),initial.browser,'本次补录浏览器与主采集不同');
    for(const route of plans) {
      if(!remaining().length && !route.confirmSite && !route.confirmPieces) continue;
      await capture(browser,route);writeReport(false);
    }
    for(let n=0;n<limit && remaining().length;n++) {
      const seed=seedBase+'-'+n;
      const choices=candidates(seed);
      // 优先选择能补多个空位的路径。若同一候选已覆盖，不再为它加载一次场景。
      for(let pass=0;pass<3;pass++) {
        const score=(route:Sample)=>route.targets.filter(needs).length;
        choices.sort((a,b)=>score(b)-score(a) || a.actions.length-b.actions.length);
        const best=choices.shift();
        if(!best || !score(best)) break;
        await capture(browser,best);writeReport(false);
      }
    }
  } finally {await browser.close();}
}
writeReport(true);
console.log({observed:evidence.size,pending:missing(),generated:built.size,unseen:missingBuild(),
  parts:perPiece.size,checkDependencies:[...unexpected],errors});
assert.deepEqual(errors,[]);
assert.deepEqual(remaining(),[],'仍缺现场证据，按缺项从其他种子、地形及内容补录');
for(const route of plans) for(const key of route.confirmPieces??[])
  assert.ok(perPiece.has(key),'实景索引缺少 '+key);
