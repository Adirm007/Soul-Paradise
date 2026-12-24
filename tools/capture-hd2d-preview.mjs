// v4 集成入口    node tools/capture-hd2d-preview.mjs v4 [archive-pre-f4|all|resume|ids|water|streets|settlements|interiors|wild|gallery|boards|package|offline|verify] [机位正则]
// 从仓库根目录依次运行 node tools/capture-hd2d-preview.mjs [pack|models|fx|first|street|wings|city|wild|walk|html|verify] [镜头正则]
// 可分组复拍。HTML 和表格只读取已记录的帧，不依赖服务器、远端字体或 fetch。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {unzipSync} from 'fflate';
import {createHash} from 'node:crypto';
import {startWorld} from '../src/world/server.ts';
import {worldVersion} from '../src/world/edition.ts';
import {landing} from '../src/world/cities/projection.ts';
import {cityPath} from '../src/world/town.ts';
import {library} from '../src/world/library.ts';
import {observe,status,resolve} from '../src/world/simulation.ts';
import {projectCityScene} from '../src/world/cities/index.ts';
import {reg,start,run,view} from '../test/fixtures/v2-world.ts';
import {observeCity,readArt} from '../test/fixtures/v2-observer.mjs';
import {Route,inspectConsole} from '../test/fixtures/v2-browser.ts';
import {installTavern,peek} from '../test/fixtures/v2-tavern.mjs';

// v4 单独使用当前注册表、渲染器与拍摄清单。旧专题保留 pass5 的冻结摘要。
if(process.argv[2]==='v4'){
  const {runReview}=await import('../docs/v3-visual-review/run-review.mjs');
  await runReview(process.argv.slice(3));
}else{
const root=fileURLToPath(new URL('../',import.meta.url)),out=join(root,'docs/HD2D-预览');
const asset=join(root,'web/world/scene-assets');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const pass='pass5',passDir='logs/'+pass+'/',priorDir=join(out,passDir,'previous');
// 与运行时白名单测试使用同一份历史专名清单。原始日志只做内存摘要。
const excluded=readFileSync(join(root,'test/world-runtime.test.ts'),'utf8').match(/assert\.doesNotMatch\(src,\/(.+)\/i,path\);/);
assert.ok(excluded);
const restricted=new RegExp(excluded[1],'i');
function checkText(body){
  assert.doesNotMatch(body,restricted);
  assert.doesNotMatch(body,/\b[a-z]:[\\/]/i);
}
const write=(file,obj)=>{
  const body=typeof obj==='string'?obj:JSON.stringify(obj,null,2)+'\n';
  assert.doesNotMatch(file,/^logs\/pass[1-4]\//);
  checkText(body);
  writeFileSync(join(out,file),body);
  if(/^logs\/[^/]+\.json$/.test(file))writeFileSync(join(out,passDir,file.slice(5)),body);
};
const kits=['arch','street','interior','nature'];
const catalog=Object.fromEntries(kits.map(k=>[k,read(join(asset,'models',k,'manifest.json')).assets]));
const manifest=read(join(asset,'textures/manifest.json'));
const materials={...manifest.materials,...manifest.extras};
const expected={models:kits.reduce((n,k)=>n+Object.keys(catalog[k]).length,0),textures:Object.keys(materials).length};
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifests=Object.fromEntries([...kits.map(k=>'models/'+k),'textures'].map(k=>[k,digest(readFileSync(join(asset,k,'manifest.json')))]));
const kitId=digest(JSON.stringify(manifests));
const [mode='all',pattern='.']=process.argv.slice(2);
const want=tag=>mode==='all'||mode===tag,select=id=>new RegExp(pattern).test(id);
const viewport={width:1920,height:1080};
for(const f of ['shots','data','models',passDir])mkdirSync(join(out,f),{recursive:true});
const switchIds=['02-hall','06-day','08-forge','11-well','12-river','13-bath'];
const steadyIds=['05-peak','01-clock','08-forge','11-well','20-a','22-1'];
const changedViews=[];
const sakura='nature.tree.sakura';
const treeSha='fe9a20980e72238fa431e6f6f827e36190a77b98a98941ee9efe644b0a330720';
const natureSha='e06f4953ab142293598a213891caf9fe6f0f6e1ff0f17718fe0e0d51780bfa7b';
assert.equal(manifests['models/nature'],natureSha);
assert.equal(catalog.nature[sakura].sha256,treeSha);
assert.equal(catalog.nature[sakura].triangles.lod0,4766);
const gantryTitle='莫恩霍尔 · 钟梁与裂口（机距 1.5 倍，仅供检查）';
const priorAssets=()=>read(join(out,'logs/pass4/assets.json'));
const fxExpected=[[3,2],[4,3],[5,4],[2,1],[1,0],[1,0]];
const errors=[];
const shots=[
 // 编号、标题、主城、街段或 @房间、焦点 x z、当地小时、方位（每格 90°）、近看
 ['01-clock','第三桥 · 桥心钟盘','blackwell','span3_whitecurtain',0,0,21],
 ['01-front','第三桥 · 白帘立面','blackwell','span3_whitecurtain',-11,-3,21],
 ['02-hall','白帘静养院 · 门厅','blackwell','@sanatorium',0,1,12],
 ['03-gates','港町 · 北坡双鸟居','yoimi','harbor_town',-5,-24,20],
 ['03-steps','港町 · 两跑石阶','yoimi','harbor_town',0,-5,20],
 ['03-shore','港町 · 南岸水线','yoimi','harbor_town',24,23,17,2],
 ['03-day','港町 · 南岸船只近看','yoimi','harbor_town',24,23,12,2,true],
 ['03-night','港町 · 栈桥夜灯','yoimi','harbor_town',24,23,21,2],
 ['04-tower','布莱克韦尔 · 钟塔街心','blackwell','clock_spire',-10,1,21],
 ['04-watch','布莱克韦尔 · 俯瞰钟面','blackwell','clock_spire',-10,1,21],
 ['05-slope','宵见 · 纸灯坂','yoimi','lantern_slope',0,0,20],
 ['05-peak','宵见 · 大社山巅','yoimi','grand_shrine_peak',-14,-6,7],
 ...[7,12,17,21].map((h,i)=>['06-'+['dawn','day','dusk','night'][i],'奥尔登 · 大教堂广场','alden','cathedral_square',-7,0,h]),
 ['06-cathedral','奥尔登 · 拱廊与日晷','alden','cathedral_square',-3,3,7],
 ['07-market','阿什港 · 鱼市双摊','ashport','fish_market',28,6,12,1],
 ['08-forge','卡尔莫 · 黑烟街','kalmor','blacksmoke',-14,-7,21],
 ['08-ash','卡尔莫 · 灰烬集市','kalmor','ash_market',0,0,17],
 ['09-bell','莫恩霍尔 · 裂钟广场','mornhall','bell_square',-16,-8,12],
 ['09-frame','莫恩霍尔 · 俯瞰吊钟架','mornhall','bell_square',-16,-8,12],
 ['09-gantry',gantryTitle,'mornhall','bell_square',-16,-6,12],
 ['10-trade','西尔瓦恩 · 林冠商道','sylvane','trade_tier',0,0,7],
 ['10-canopy','西尔瓦恩 · 正午树影','sylvane','trade_tier',-14,-5,12],
 ['11-well','维尔克 · 正午日井','velk','well_floor',-14,-7,12],
 ['11-frost','维尔克 · 中环配给所外','velk','middle_ring',-14,-6,21],
 ['11-inn','维尔克 · 霜灯旅馆外','velk','middle_ring',14,6,21,2],
 ['12-river','布莱克韦尔 · 下河岸','blackwell','riverside_low',-16,-8,17],
 ['13-bath','宵见 · 温泉谷','yoimi','onsen_valley',19,-3,20],
 ['14-bridge','阿什港 · 桥西夜海','ashport','bridge_west',-40,28,21,3],
 ['14-pier','阿什港 · 海堤下水阶','ashport','fish_market',-15,21,12,3],
 ['14-dock','阿什港 · 栈桥外沿','ashport','fish_market',37,21,17,3],
 ['14-skiff','阿什港 · 栈桥小艇','ashport','fish_market',40,22,12,3],
 ['15-mill','奥尔登 · 风磨北渠','alden','mill_ring',-8,-22,12,1],
 ['15-wheat','奥尔登 · 麦田引水槽','alden','wheat_belt',-9,-26,17,1],
 ['16-theatre','红绒剧院 · 地下入口','blackwell','@red_velvet_theater',-6,3,20],
 ['17-moon','宵见 · 月之宿','yoimi','@ryokan_moon',0,1,20],
 ['17-tea','宵见 · 茶屋','yoimi','@tea_house',-2,0,12],
 ['18-tavern','奥尔登 · 麦穗酒馆','alden','@sheaf_tavern',0,1,21],
 ['18-glass','奥尔登 · 教堂日轮石道','alden','@cathedral',0,3,12],
 ['18-window','奥尔登 · 夹层玫瑰窗与祭坛','alden','@cathedral',-2,-5,12,0,false,3],
 ['19-foundry','卡尔莫 · 铸枪厂','kalmor','@gun_foundry',0,1,12],
 ['19-smoke','卡尔莫 · 炉烟酒馆','kalmor','@smoke_tavern',0,1,21],
 ['25-survey','宵见 · 港町俯瞰','yoimi','harbor_town',0,0,17],
 ['25-noon','宵见 · 正午港町全景','yoimi','harbor_town',0,0,12]
];
const wings=['15-wings','奥尔登 · 风磨翼轮（标准机距抬高检查，仅供核验）','alden','mill_ring',-13,-6,12,0];
function stateOf(s,cityScene=null){
  return {scene:observe(s,library),state:status(s),statData:view(s),cityScene};
}
function fixture([id,title,city,location,x,z,hour,turn=0,near=false,y=0]){
  const s=start(city,{name:'桑蒲'}),c=reg.cities.get(city);
  const owner=location.startsWith('@')?city+'.b.'+location.slice(1):null;
  const district=owner?c.buildings.find(b=>b.id===owner).district:city+'.d.'+location;
  // 按本地太阳时设拍摄时钟，保留本城天气与明暗界。仅用于固定机位，不写入玩家存档。
  const at={x,y,z};
  const route=cityPath(c,landing(c,district,owner),at);
  assert.deepEqual(route.at(-1),at,id+' 落脚点不在可达路面');
  Object.assign(s.v2.cities.visit,{district,owner,at,path:[]});
  s.v2.cities.tick=(1440+hour*60-c.clockOffsetMin)/30;
  const scene=projectCityScene(s.v2,reg);
  assert.equal(scene.localMinuteOfDay,hour*60);
  if(id==='11-well')assert.ok(scene.beam);
  const inspection=id==='09-gantry'?{aim:[-14,4.7,-12],distanceScale:1.5}:undefined;
  return {id,title,city,location,hour,turn,near,route,inspection,wide:id.startsWith('25-')||id==='04-watch'||id==='09-frame',snap:stateOf(s,scene)};
}
function field(){
  const s=start('alden',{name:'桑蒲'},'临海码头');
  const gate=reg.cities.get('alden').gates.find(g=>g.to==='wild');
  for(const op of [{op:'move',to:'alden.b.lamp_chandler'},{op:'buy',item:'itm.stake'},
    {op:'move',to:gate.district},{op:'city',action:'cross',gate:gate.id}])run(s,op);
  const before=stateOf(s);
  assert.equal(before.scene.here.sky,'eternal');
  assert.equal(before.scene.here.lit,false);
  run(s,{op:'plant'});
  const stake=stateOf(s);
  assert.equal(stake.scene.here.source,'stake');
  assert.ok(stake.statData.where.wild.anchored);
  const lamp=resolve(s,{type:'lamp'},library);
  assert.ok(lamp.turn,JSON.stringify(lamp.reason));
  const hand=stateOf(s);
  assert.ok(hand.scene.space.tiles.length>stake.scene.space.tiles.length);
  const variants=[['23-dark','永夜 · 登岸',before],['24-stake','永夜 · 仅桩灯',stake],['24-hand','永夜 · 桩灯与提灯',hand]]
    .map(([id,title,snap])=>({id,title,snap,hidden:hand.scene.space.tiles.length-snap.scene.space.tiles.length}));
  // 实际走到第一座溪桥，补查完整自然精模及水面。沿途不修改版图或插灯规则。
  for(const deck of ['approach','fork','creek']){
    const link=observe(s,library).space.connections.find(c=>c.toDeck===deck);
    const step=resolve(s,{type:'walk',to:link.to},library);
    assert.ok(step.turn?.scenePath?.length);
  }
  const creek=stateOf(s);
  assert.ok(creek.scene.wilderness.stream);
  variants.push({id:'24-creek',title:'永夜 · 雨中溪桥',snap:creek,turn:3});
  variants.push({id:'24-cross',title:'永夜 · 双桥侧面',snap:creek,turn:0});
  return variants;
}
function listen(page){
  inspectConsole(page,errors);
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  page.on('console',m=>{if(m.type()==='warning'&&/HD-2D|未能|WebGL:|GL_INVALID|回退|不可用/.test(m.text()))errors.push(m.text())});
  page.setDefaultTimeout(60000);
}
// 记录主场景相机，忽略正交阴影贴图与全屏三角形。只在隔离的测试页安装。
async function probe(){
  const T=await import('/three.module.js');
  const models=await import('/scene-assets/models.js');
  const prior=T.Scene.prototype.onAfterRender;
  window.capture={count:0};
  // 主树观察器不会遍历独立的后期特效层。记录实际 Group 和每个光柱的生命周期。
  const add=T.Group.prototype.add,shafts=[];
  let fxLayer;
  T.Group.prototype.add=function(...objects){
    const value=add.apply(this,objects);
    if(this.name==='hd2d.fx'){
      fxLayer=this;
      for(const o of objects)if(o.isMesh){
        const life={uuid:o.uuid,removed:0,geometry:0,material:0};
        shafts.push(life);
        o.addEventListener('removed',()=>life.removed++);
        for(const key of ['geometry','material'])o[key].addEventListener('dispose',()=>life[key]++);
      }
    }
    return value;
  };
  window.fxReport=()=>{
    const children=fxLayer?.children??[],ids=children.filter(o=>o.isMesh).map(o=>o.uuid);
    const e=document.getElementById('cityView');
    const bad=shafts.filter(s=>['removed','geometry','material'].some(k=>s[k]!==Number(!ids.includes(s.uuid))));
    const city=window.capture.element==='cityView';
    return {fxCount:city?Number(e.dataset.fxCount):children.length,fxShafts:city?Number(e.dataset.fxShafts):ids.length,children:children.length,
      ids,bad,observed:shafts.length,disposed:shafts.filter(s=>s.geometry===1&&s.material===1).length,
      memory:{...window.captureRenderer.info.memory}};
  };
  T.Scene.prototype.onAfterRender=function(renderer,scene,camera,...rest){
    prior?.call(this,renderer,scene,camera,...rest);
    if(!camera.isPerspectiveCamera||!camera.userData.hd2d)return;
    window.captureRenderer=renderer;
    window.captureCamera=camera;
    const e=renderer.domElement,hero=scene.getObjectByName('桑蒲');
    const project=(x,y,z)=>{
      const p=new T.Vector3(x,y,z).project(camera);
      return {x:(1+p.x)*e.width/2,y:(1-p.y)*e.height/2};
    };
    const foot=hero?.getWorldPosition(new T.Vector3()).y;
    const shadow=scene.getObjectByName('hd2d.contact')?.position.y;
    window.capture={count:window.capture.count+1,revision:models.kitRevision(),project,foot,shadow,
      fov:camera.fov,element:e.id,view:camera.matrixWorldInverse.toArray(),projection:camera.projectionMatrix.toArray()};
  };
  window.models=models;
  window.library=await import('/scene-assets/library.js');
}
async function preload(p){
  const counts=await p.evaluate(()=>window.models.loadKits());
  assert.deepEqual(counts,expected,'精模或 PBR 缺件');
}
async function prepare(browser,url){
  const p=await browser.newPage({viewport,bypassCSP:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  listen(p);
  // 保留正式地图 DOM、Three、舞台和着色器，屏蔽菜单。镜头切换不依赖已有档位或聊天。
  await p.route(url,async r=>{
    const res=await r.fetch();
    await r.fulfill({response:res,body:(await res.text()).replace(/<script[^>]*src="\/app.js"><\/script>/,'')});
  });
  await p.goto(url);
  await p.evaluate(observeCity);
  await p.evaluate(probe);
  await preload(p);
  await p.addStyleTag({content:'body>*:not(#stage),#stage>*:not(canvas){display:none!important}#stage{display:block!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-height:none!important;transform:none!important;border:none!important;border-radius:0!important;padding:0!important}#stage:after,#stage:before{display:none!important}#stage canvas:not([hidden]){width:100%!important;height:100%!important;inset:0!important;position:absolute!important;filter:none!important}'});
  await p.evaluate(async()=>{
    document.body.append(document.querySelector('#stage'));
    localStorage.setItem('soul-paradise/world-map/quality','standard');
    const {startStage}=await import('/stage.js');
    window.liveStage=await startStage(point=>window.lastPoint=point);
  });
  return p;
}
async function settled(p,block){
  await p.waitForFunction(block=>{
    const e=document.getElementById(block?'cityView':'world'),c=window.capture;
    if(e.hidden||e.dataset.moving||!e.dataset.artCost||c.element!==e.id||!c.revision||c.revision!==window.models.kitRevision())return false;
    const loaded=window.library.resourceUsage().some(r=>r.batch==='hd2d'&&r.users&&!r.pending);
    return loaded&&(block?e.dataset.block===block&&e.dataset.hooks&&e.dataset.hd2d==='high':
      e.dataset.artState==='ready'&&JSON.parse(e.dataset.artCost).tier==='high');
  },block);
  await preload(p);
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
}
async function show(p,{snap,turn=0,near=false,wide=false,inspection},inspectSwitch=false){
  const block=snap.cityScene?.room?.id??snap.cityScene?.district??null;
  const cleared=await p.evaluate(({snap,inspectSwitch})=>{
    window.resetInspection?.();
    window.liveStage.show(snap);
    // 跨城装配时舞台会同步暂停旧视图。于新城异步挂载之前记录，无需主动退简图。
    if(inspectSwitch){
      const {live,created,closed,blocks,orphan,duplicates,early,bad}=window.readArt();
      return {...window.fxReport(),flat:!document.getElementById('flat').hidden,live,created,closed,blocks,
        orphan,duplicates,early,artBad:bad,glError:window.captureRenderer.getContext().getError()};
    }
  },{snap,inspectSwitch});
  await settled(p,block);
  await p.evaluate(({turn,near,wide})=>{
    const $=id=>document.getElementById(id);
    let count=(turn-Number($('stage').dataset.angle)+4)%4;
    while(count-->0)$('right').click();
    if(!!window.closeShot!==near){$('near').click();window.closeShot=near}
    if(($('survey').getAttribute('aria-pressed')==='true')!==wide)$('survey').click();
  },{turn,near,wide});
  await settled(p,block);
  // 梁架检查单独拉远，辅助磨翼图仅抬高。检查范围只限当前采集页的相机实例。
  // 原生街景、俯瞰、铺地与移动的验证图均直接使用游戏相机。
  if(inspection){
    await p.evaluate(({aim,distanceScale})=>{
      const camera=window.captureCamera,look=camera.lookAt;
      const target=camera.position.clone().fromArray(aim);
      camera.lookAt=function(point){
        this.position.sub(point).multiplyScalar(distanceScale).add(target);
        return look.call(this,target);
      };
      window.resetInspection=()=>{delete camera.lookAt;delete window.resetInspection};
      window.liveStage.focus(null);
    },inspection);
    await settled(p,block);
  }
  return cleared;
}

function checkFx(fx,id){
  assert.deepEqual(fx.bad,[],id+' 光柱资源释放不平衡');
  assert.equal(fx.children,fx.fxCount,id+' 特效层子项');
  assert.equal(fx.ids.length,fx.fxShafts,id+' 光柱');
  assert.equal(fx.observed-fx.disposed,fx.fxShafts);
  const i=switchIds.indexOf(id);
  if(i>=0)assert.deepEqual([fx.fxCount,fx.fxShafts],fxExpected[i],id);
}
async function switches(browser,url){
  const stations=switchIds.map(id=>fixture(shots.find(s=>s[0]===id)));
  const result={pass,kitId,viewport,chromium:browser.version(),single:[],rounds:[[],[]],exits:[],errors};
  async function visit(p,scene,previous){
    const cleared=await show(p,scene,!!previous);
    if(previous){
      checkFx(cleared,'clear-'+previous.id);
      assert.deepEqual([cleared.flat,cleared.live,cleared.blocks,cleared.fxCount,cleared.fxShafts,cleared.glError],[true,0,0,0,0,0]);
      assert.equal(cleared.created,cleared.closed);
      for(const key of ['orphan','duplicates','early','artBad'])assert.deepEqual(cleared[key],[]);
    }
    const state=await p.evaluate(()=>{
      const e=document.getElementById('cityView'),gl=e.getContext('webgl2');
      const {live,created,closed,blocks,orphan,duplicates,early,bad}=window.readArt();
      return {...window.fxReport(),block:e.dataset.block,quality:e.dataset.hd2d,at:e.dataset.foot,
        kit:window.models.kitRevision(),drawn:window.capture.revision,art:{live,created,closed,blocks,orphan,duplicates,early,bad},
        glError:gl.getError(),lost:gl.isContextLost(),screen:[e.width,e.height,devicePixelRatio]};
    });
    const row={id:scene.id,location:scene.location,hour:scene.hour,...state,cleared,from:previous?.id};
    row.retained=row.ids.filter(id=>previous?.ids.includes(id));
    assert.deepEqual(row.retained,[]);
    checkFx(row,row.id);
    assert.ok(row.kit>0&&row.drawn===row.kit);
    assert.deepEqual(row.screen,[1920,1080,1]);assert.equal(row.quality,'high');
    assert.equal(row.glError,0);assert.equal(row.lost,false);
    assert.equal(row.art.blocks,1);assert.equal(row.art.created-row.art.closed,row.art.live);
    for(const key of ['orphan','duplicates','early','bad'])assert.deepEqual(row.art[key],[]);
    assert.deepEqual(errors,[]);
    console.log('FX',row.id,row.fxCount,row.fxShafts,row.memory,row.art.live);
    return row;
  }
  try{
    for(const scene of stations){
      const p=await prepare(browser,url);
      try{
        result.single.push(await visit(p,scene));
        result.exits.push(await release(p,'fx-'+scene.id));
      }finally{await p.close()}
    }
    const p=await prepare(browser,url);
    try{
      let previous;
      for(const round of result.rounds)for(const [index,scene] of stations.entries()){
        const row=await visit(p,scene,previous);
        round.push(row);
        for(const k of ['block','at','fxCount','fxShafts','children'])assert.equal(row[k],result.single[index][k],row.id+' '+k);
        previous=row;
      }
      const end=await release(p,'fx-loop');
      result.exits.push(end);
      const diff=(a,b)=>Object.fromEntries(['geometries','textures'].map(k=>[k,a.memory[k]-b.memory[k]]));
      result.roundDelta=result.rounds[1].map((r,i)=>({id:r.id,...diff(r,result.rounds[0][i])}));
      result.exitVsSingle=diff(end,result.exits[stations.length-1]);
      result.passed=true;
    }finally{await p.close()}
  }finally{
    write('logs/fx-switch.json',result);
    write('logs/fx-clean.json',result);
  }
}


// 读回与 PNG 一致的合成像素。WebGL 默认不保留交换后的 drawingBuffer，不能隔帧再读它。
async function measure({png,at,id,area}){
  const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+png)).blob());
  const {width:w,height:h}=bitmap;
  const ctx=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0);bitmap.close();
  const a=ctx.getImageData(0,0,w,h).data,n=w*h;
  let sum=0,bright=0,dark=0,warm=0;
  const l=new Float32Array(n),green=new Uint8Array(n);
  for(let i=0;i<n;i++){
    const r=a[i*4]/255,g=a[i*4+1]/255,b=a[i*4+2]/255;
    const y=l[i]=.2126*r+.7152*g+.0722*b;
    sum+=y;bright+=y>.9;dark+=y<.04;warm+=r-b>.12&&y>.35;
    const delta=g-Math.min(r,b);
    if(g>r&&g>b&&delta/g<.35&&y>.13){
      const hue=120+60*(b-r)/delta;
      if(hue>=70&&hue<=160)green[i]=1;
    }
  }
  function lap(from,to){
    let s=0,s2=0,k=0;
    for(let y=Math.max(1,Math.round(h*from));y<Math.min(h-1,Math.round(h*to));y++)
      for(let i=y*w+1;i<(y+1)*w-1;i++){
        const v=l[i-1]+l[i+1]+l[i-w]+l[i+w]-4*l[i];
        s+=v;s2+=v*v;k++;
      }
    return s2/k-(s/k)**2;
  }
  const top=lap(0,.15),bottom=lap(.85,1),center=lap(.15,.85);
  // 候选团块取四连通域。只以颜色和圆度筛候选，透明度与材质仍需审图确认。
  const candidates=[],queue=new Int32Array(n);
  for(let i=0;i<n;i++)if(green[i]){
    let minX=w,maxX=0,minY=h,maxY=0,k=1;
    green[i]=0;queue[0]=i;
    for(let j=0;j<k;j++){
      const p=queue[j],x=p%w,y=(p/w)|0;
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      for(const q of [x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(green[q]){
        green[q]=0;queue[k++]=q;
      }
    }
    const u=maxX-minX+1,v=maxY-minY+1;
    if(Math.min(u,v)>=18&&Math.min(u,v)/Math.max(u,v)>.78&&k/u/v>.57&&k/u/v<.91)
      candidates.push([minX,minY,u,v,k]);
  }
  // 按当前透视矩阵将焦点附近的水平面投回屏幕，分别沿两个世界轴采样相隔 4 m 的局部亮度细节。
  const detail=(x,z)=>{
    const q=window.capture.project(at.x+x,at.y,at.z+z),u=Math.round(q.x),v=Math.round(q.y);
    if(u<6||u>=w-6||v<6||v>=h-6||(Math.abs(x)<.65&&Math.abs(z)<.7))return;
    const i=v*w+u;
    return l[i]-(l[i-5]+l[i+5]+l[i-5*w]+l[i+5*w])/4;
  };
  function correlation(dx,dz,band){
    let ab=0,aa=0,bb=0,s=0,t=0,k=0;
    for(let iz=-96;iz<=96;iz++)for(let ix=-144;ix<=144;ix++){
      const x=ix/24,z=iz/24;
      if(x+dx>6||z+dz>4||z+dz< -4)continue;
      if(band==='paving'&&(x< -4||x> -1||z<2||z>4))continue;
      if(band==='lane'&&z> -2)continue;
      if(band==='narrow'&&z> -3)continue;
      if(band==='axis'&&Math.abs(dx?z:x)>1)continue;
      if(band==='midpoint'&&Math.abs(z+dz/2)>1)continue;
      const p=detail(x,z),q=detail(x+dx,z+dz);
      if(p===undefined||q===undefined)continue;
      s+=p;t+=q;aa+=p*p;bb+=q*q;ab+=p*q;k++;
    }
    const den=Math.sqrt((aa-s*s/k)*(bb-t*t/k));
    return {samples:k,r:den?(ab-s*t/k)/den:null};
  }
  const ground=[correlation(4,0),correlation(0,4)],valid=ground.map(q=>q.r).filter(Number.isFinite);
  let market;
  if(id==='07-market'){
    const offsets=[3.75,4,4.25].map(m=>({m,x:correlation(m,0),z:correlation(0,m),
      lane:correlation(m,0,'lane'),narrow:correlation(m,0,'narrow')}));
    const {x,z,lane,narrow}=offsets[1];
    const peak=Math.max(...[x,z,lane,narrow].map(v=>Math.abs(v.r)));
    market={offsets,peak,withinLimit:peak<=.35};
  }
  let mill;
  if(id==='15-mill'){
    // 与第三轮审计相同，样带沿 +X 平移。新增的 Z 对照向负半轴取样，第二点仍在原 12×8 m 内。
    const offsets=[3.75,4,4.25].map(m=>({m,x:correlation(m,0),z:correlation(0,m),
      xStrip:correlation(m,0,'paving'),zStrip:correlation(0,-m,'paving'),
      xLocal:correlation(m,0,'axis'),zLocal:correlation(0,m,'axis'),zMid:correlation(0,m,'midpoint')}));
    const r=offsets[1],peak=Math.max(Math.abs(r.x.r),Math.abs(r.z.r));
    mill={offsets,peak,pass:peak<=.35};
  }
  let bell;
  if(id==='09-bell'){
    // 横向只取前后各 1 m，纵向左右各 1 m。另报纵向样本对中点在前后各 1 m 的结果。
    const offsets=[3.75,4,4.25].map(m=>({m,x:correlation(m,0,'axis'),z:correlation(0,m,'axis'),
      zMid:correlation(0,m,'midpoint')}));
    const local=offsets[1];
    const peak=Math.max(...[...ground,local.x,local.z,local.zMid].map(v=>Math.abs(v.r)));
    bell={offsets,local,peak,pass:peak<=.35};
  }
  function region(included){
    let pixels=0,ys=0,high=0,low=0,orange=0;
    for(let i=0;i<n;i++)if(included(i)){
      const y=l[i];
      pixels++;ys+=y;high+=y>.9;low+=y<.04;orange+=a[4*i]-a[4*i+2]>.12*255&&y>.35;
    }
    if(!pixels)throw Error('空测区 '+id);
    return {pixels,coverage:pixels/n,luma:ys/pixels,bright:high/pixels,dark:low/pixels,warm:orange/pixels};
  }
  let river;
  if(id==='12-river'){
    // 审计矩形为半开区间。按原始 8 位颜色直接计算，避免暗部阈值受 Float32 舍入影响。
    const sample=(x0,y0,x1,y1)=>{
      let total=0,darkPixels=0;
      const pixels=(x1-x0)*(y1-y0);
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const i=(y*w+x)*4;
        const value=(.2126*a[i]+.7152*a[i+1]+.0722*a[i+2])/255;
        total+=value;darkPixels+=value<.04;
      }
      return {rect:[x0,y0,x1,y1],pixels,luma:total/pixels,darkPixels,dark:darkPixels/pixels};
    };
    river={full:sample(0,0,w,h),center:sample(600,200,1400,850),boats:sample(1080,291,1150,348)};
  }
  let active;
  if(area){
    // 直接使用当前舞台的相机。取楼板或公开格投影的并集，同一像素计一次。
    ctx.clearRect(0,0,w,h);ctx.beginPath();
    for(const {x0,x1,z0,z1,y} of area.surfaces){
      for(const [i,x,z] of [[0,x0,z0],[1,x1,z0],[2,x1,z1],[3,x0,z1]]){
        const p=window.capture.project(x,y,z);
        if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
      }
      ctx.closePath();
    }
    ctx.fill();
    const mask=ctx.getImageData(0,0,w,h).data;
    active={kind:area.kind,planes:area.surfaces.length,...region(i=>mask[4*i+3]>=128)};
  }
  const rect={
    '03-night':[1055,556,1070,636],'08-forge':[850,720,1080,870],'14-bridge':[930,601,990,706],
    '21-north-c':[449,8,690,29],'25-noon':[430,100,1490,730],'25-survey':[430,100,1490,730]
  }[id];
  let roi;
  if(rect){
    const [x0,y0,x1,y1]=rect;
    roi={rect,...region(i=>i%w>=x0&&i%w<=x1&&(i/w|0)>=y0&&(i/w|0)<=y1)};
  }
  return {w,h,luma:sum/n,bright:bright/n,dark:dark/n,warm:warm/n,lap:{top,bottom,center},
    blur:center?(top+bottom)/2/center:null,green:candidates.length,candidates,ground,bell,mill,market,river,active,roi,
    period:valid.length?Math.max(...valid.map(Math.abs)):null};
}
async function timer(p){
  // 以 stage.focus 的同步重绘为边界。扩展缺失或 GPU 计时被驱动中断时，绝不用 CPU 墙钟冒充。
  return p.evaluate(async()=>{
    const gl=document.getElementById(window.capture.element).getContext('webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),query=ext&&gl.createQuery();
    if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
    const count=window.capture.count;
    document.getElementById('quality').dispatchEvent(new Event('change'));
    if(query)gl.endQuery(ext.TIME_ELAPSED_EXT);
    if(count===window.capture.count)throw Error('未产生稳帧重绘');
    if(!query)return {gpu,ms:null,reason:'EXT_disjoint_timer_query_webgl2 unavailable'};
    try{
      for(let i=0;i<120;i++){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(gl.getParameter(ext.GPU_DISJOINT_EXT))return {gpu,ms:null,reason:'GPU disjoint'};
        if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
          const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
          return ms>0?{gpu,ms}:{gpu,ms:null,reason:'zero timer resolution'};
        }
      }
      return {gpu,ms:null,reason:'query timeout'};
    }finally{gl.deleteQuery(query)}
  });
}
// 查询在同一网页内逐帧提交，批次结束后异步取回，期间不读像素、不轮询单次耗时。
// 分段测量使用另一批帧，避免嵌套 TIME_ELAPSED 或将分段开销计入整帧。
async function steadyTimer(){
  const renderer=window.captureRenderer,e=renderer.domElement,gl=renderer.getContext();
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
  if(!ext)throw Error('缺少 EXT_disjoint_timer_query_webgl2');
  const gpu=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const control=document.getElementById('quality');
  const state=()=>JSON.stringify([e.dataset.block,e.dataset.foot,e.dataset.hd2d,e.width,e.height,devicePixelRatio,
    window.capture.revision,window.capture.view,window.capture.projection]);
  const fixed=state();
  function draw(){
    const before=window.capture.count;
    control.dispatchEvent(new Event('change'));
    if(before===window.capture.count||state()!==fixed||window.captureRenderer!==renderer||e.dataset.moving)
      throw Error('机位或绘制状态发生变化');
  }
  const warmup=30,count=120,splitFrames=30;
  for(let i=0;i<warmup;i++){await next();draw()}
  if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU disjoint after warmup');
  const stats=samples=>{
    const s=samples.toSorted((a,b)=>a-b),i=s.length>>1;
    return {n:s.length,median:(s[i]+s[(s.length-1)>>1])/2,p95:s[Math.ceil(s.length*.95)-1],min:s[0],max:s.at(-1),samples};
  };
  async function run(frames,split){
    const original=renderer.render,queries=[],byStage={};
    let group;
    const segment=(key,i)=>{
      if(group===key)return;
      if(group)gl.endQuery(ext.TIME_ELAPSED_EXT);
      group=key;
      const q=gl.createQuery();
      queries.push({q,i,key});
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
    };
    try{
      for(let i=0;i<frames;i++){
        await next();
        segment(split?'sceneShadow':'total',i);
        if(split)renderer.render=function(scene,...rest){
          const target=this.getRenderTarget()?.texture.name;
          if(scene.name==='hd2d.water')segment('water',i);
          else if(scene.name==='hd2d.fx'||scene.name==='hd2d.pools')segment('fogFx',i);
          else if(target==='hd2d.linear'&&group!=='water')segment('depthAO',i);
          else if(target==='hd2d.comp'&&!scene.material?.uniforms?.tAO)segment('fogFx',i);
          else if(target==='hd2d.coc')segment('dof',i);
          else if(target==='hd2d.bloom0')segment('bloomGrade',i);
          return original.call(this,scene,...rest);
        };
        try{draw()}finally{
          gl.endQuery(ext.TIME_ELAPSED_EXT);group=null;renderer.render=original;
        }
      }
      gl.flush();
      for(let i=0;!gl.getQueryParameter(queries.at(-1).q,gl.QUERY_RESULT_AVAILABLE);i++){
        if(i===240)throw Error('GPU query timeout');
        await next();
      }
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)||gl.isContextLost())throw Error('GPU disjoint or lost');
      for(const {q,i,key} of queries){
        if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))throw Error('Incomplete GPU query');
        const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
        if(!Number.isFinite(ms)||ms<0||(!split&&!ms))throw Error('Invalid GPU query');
        (byStage[key]??=Array(frames).fill(0))[i]+=ms;
      }
      if(gl.getError()!==gl.NO_ERROR)throw Error('GL error while timing');
      return Object.fromEntries(Object.entries(byStage).map(([k,v])=>[k,stats(v)]));
    }finally{
      renderer.render=original;
      for(const {q} of queries)gl.deleteQuery(q);
    }
  }
  const {total}=await run(count,false);
  const stages=await run(splitFrames,true);
  return {gpu,method:'EXT_disjoint_timer_query_webgl2',unit:'ms',warmup,...total,splitFrames,stages,
    dimensions:[e.width,e.height],dpr:devicePixelRatio,quality:e.dataset.hd2d,block:e.dataset.block,foot:e.dataset.foot};
}
async function record(p,scene){
  const {snap,id,...meta}=scene,c=snap.cityScene;
  const samples=[];
  for(let i=0;i<3;i++)samples.push(await timer(p));
  const valid=samples.map(t=>t.ms).filter(Number.isFinite).sort((a,b)=>a-b);
  const timing={...samples[0],ms:valid[Math.floor(valid.length/2)]??null,samples:samples.map(t=>t.ms)};
  await settled(p,c?.room?.id??c?.district??null);
  if(steadyIds.includes(id)){
    const steady=await p.evaluate(steadyTimer);
    assert.deepEqual([steady.n,steady.dpr,steady.quality,...steady.dimensions],[120,1,'high',1920,1080]);
    assert.ok(steady.gpu===timing.gpu&&!/SwiftShader|llvmpipe/i.test(steady.gpu));
    timing.steady=steady;
    write(passDir+'gpu-'+id+'.json',{pass,id,hour:scene.hour,at:c.at,...steady});
    console.log('STEADY',id,steady.median,steady.p95,steady.min,steady.max);
  }
  const data=await p.evaluate(async()=>{
    const {project,...camera}=window.capture,e=document.getElementById(camera.element);
    const {actors,bad,duplicates,early,orphan,blocks,live,created,closed}=window.readArt();
    const art={actors,bad,duplicates,early,orphan,blocks,live,created,closed};
    let wild;
    if(e.id==='world'){
      const {hd2d,fov,nature,waterMeshes,wetness,snowCover,active,targets,origin,world,quality,resources}=
        (await import('/view.js')).inspectView(e);
      wild={hd2d,fov,nature,waterMeshes,wetness,snowCover,active,targets:targets.map(t=>t.key),origin,world,quality,resources};
    }
    const gl=e.getContext('webgl2');
    const fx=window.fxReport();
    return {art,wild,camera,fx,fxCount:fx.fxCount,fxShafts:fx.fxShafts,ready:{kit:window.models.kitRevision(),state:e.dataset.artState,glError:gl.getError(),lost:gl.isContextLost()},
      cost:JSON.parse(e.dataset.artCost),block:e.dataset.block,lighting:e.dataset.lighting,
      hooks:e.dataset.hooks,foot:e.dataset.foot,quality:e.dataset.hd2d??wild?.quality,dimensions:[e.width,e.height],dpr:devicePixelRatio};
  });
  assert.deepEqual(data.dimensions,[1920,1080]);
  checkFx(data.fx,id);
  assert.equal(data.ready.glError,0);assert.equal(data.ready.lost,false);
  assert.ok(data.ready.kit>0&&data.camera.revision===data.ready.kit);
  if(!c)assert.equal(data.ready.state,'ready');
  assert.equal(data.dpr,1);assert.equal(data.quality,'high');
  assert.ok(data.cost.triangles>0);
  assert.equal(data.art.blocks,Number(!!c));
  for(const key of ['bad','duplicates','early','orphan'])assert.deepEqual(data.art[key],[],key);
  if(c){
    assert.ok(data.art.actors.length&&data.hooks);
    data.delta={foot:Math.abs(data.camera.foot-c.at.y),shadow:Math.abs(data.camera.shadow-c.at.y)};
    if(/^(20|21)-/.test(id))assert.ok(Math.max(...Object.values(data.delta))<=.03,JSON.stringify(data.delta));
  }else{
    const wild=data.wild;
    assert.ok(wild.hd2d&&wild.fov===27);
    assert.deepEqual(wild.targets.toSorted(),snap.scene.space.tiles.map(t=>t.key).toSorted());
    if(id==='24-creek'||id==='24-cross')assert.ok(wild.waterMeshes>0&&Object.keys(wild.nature).length>0);
    if(id==='24-stake'){
      assert.ok(scene.hidden>0);
      assert.ok(wild.active.some(a=>a.kind==='stake'&&a.pool>=8&&a.radius===3));
      assert.ok(!wild.active.some(a=>a.kind==='hand'));
    }
  }
  const at=c?.at??{...data.wild.world,y:data.wild.world.y*.36};
  const aux=mode==='first'?passDir+'first-views/':mode==='wings'?passDir:mode==='street'?passDir+'angles/':'';
  const name=mode==='street'?id+'-street':id;
  if(aux)mkdirSync(join(out,aux),{recursive:true});
  const oldBase=aux?join(out,aux.replace(passDir,'logs/pass4/')):priorDir;
  const baseline=read(join(oldBase,aux?'':'data',name+'.json'));
  assert.equal(baseline.pass,'pass4');
  const pose=JSON.parse(JSON.stringify({id,...meta,at,camera:data.camera}));
  checkPose(pose,baseline);
  const png=await (p.page?.()??p).screenshot({type:'png'});
  let area;
  if(c?.room){
    const slabs=c.room.surfaces.filter(s=>c.at.y>=0?s.y>=0:s.y===Math.floor(c.at.y/3)*3);
    area={kind:'room',surfaces:slabs.map(({x0,x1,z0,z1,y})=>({x0:x0-.5,x1:x1+.5,z0:z0-.5,z1:z1+.5,y}))};
  }else if(!c){
    const [ox,oy,oz]=data.wild.origin;
    area={kind:'public',surfaces:snap.scene.space.tiles.map(t=>({
      x0:ox+t.x-.5,x1:ox+t.x+.5,z0:oz+t.z-.5,z1:oz+t.z+.5,y:oy+t.y*.36}))};
  }
  const metrics=await p.evaluate(measure,{png:png.toString('base64'),at,id,area});
  if(id==='12-river'||id==='07-market'){
    const priorFrame=async(file,old)=>{
      checkPose(pose,old);
      const bytes=readFileSync(join(out,file));
      assert.equal(digest(bytes),old.pngSha256);
      const before=await p.evaluate(measure,{png:bytes.toString('base64'),at,id});
      assert.deepEqual(before.ground,old.metrics.ground);
      return {pass:old.pass,file,pngSha256:old.pngSha256,...(before.river??before.market)};
    };
    const current={pass,file:(aux||'shots/')+name+'.png',pngSha256:digest(png)};
    const previous=await priorFrame(aux?current.file.replace(passDir,'logs/pass4/'):passDir+'previous/'+current.file,baseline);
    if(id==='12-river'){
      const third=await priorFrame('logs/pass4/previous/12-river.png',read(join(out,'logs/pass4/previous/data/12-river.json')));
      assert.deepEqual([third.pass,previous.pass],['pass3','pass4']);
      assert.deepEqual([third.center.dark,previous.center.dark].map(v=>v.toFixed(4)),['0.1044','0.9458']);
      const rows=[third,previous,{...current,...metrics.river}];
      write(passDir+'river.json',{pass,id,at,hour:scene.hour,turn:scene.turn,kitId,sameView:true,
        method:'PNG 左上为原点，矩形 [x0,y0,x1,y1) 含左上不含右下。Rec.709 Y=(0.2126R+0.7152G+0.0722B)/255，暗部 Y<0.04。',rows});
      console.log('RIVER',JSON.stringify(metrics.river));
    }else{
      for(const o of metrics.market.offsets)for(const s of [o.x,o.z,o.lane,o.narrow]){
        assert.ok(s.samples>1&&Number.isFinite(s.r));
      }
      if(!aux){
        assert.deepEqual(metrics.market.offsets.map(o=>o.lane.samples),[9751,9457,9163]);
        assert.ok(Math.abs(previous.offsets[1].lane.r-.748365)<1e-6);
      }
      if(mode==='street')assert.ok(Math.abs(previous.offsets[1].x.r-.531977)<1e-6);
      metrics.market.previous=previous;
      console.log('MARKET',name,scene.turn,JSON.stringify(metrics.market.offsets[1]));
    }
  }
  if(id==='15-mill'){
    const old=baseline;
    const prev=readFileSync(join(oldBase,aux?'':'shots',id+'.png'));
    assert.equal(digest(prev),old.pngSha256);
    for(const k of ['view','projection'])assert.deepEqual(data.camera[k].map(v=>v||0),old.camera[k]);
    const before=await p.evaluate(measure,{png:prev.toString('base64'),at,id});
    assert.deepEqual(before.ground,old.metrics.ground);
    assert.deepEqual(before.mill.offsets,old.metrics.mill.offsets);
    for(const o of metrics.mill.offsets)assert.equal(o.xStrip.samples,3577);
    metrics.mill.previous={pngSha256:old.pngSha256,...before.mill};
    console.log('MILL',scene.turn,...metrics.ground.map(v=>v.r),metrics.mill.offsets[1].xStrip.r);
  }
  if(id==='09-bell'){
    const old=read(join(priorDir,'data/09-bell.json'));
    // JSON 保存矩阵时将 -0 编码为 0。两侧按同一数值表示逐项精确比较。
    for(const key of ['view','projection'])assert.deepEqual(data.camera[key].map(n=>Object.is(n,-0)?0:n),old.camera[key]);
    const prev=readFileSync(join(priorDir,'shots/09-bell.png'));
    assert.equal(digest(prev),old.pngSha256);
    const before=await p.evaluate(measure,{png:prev.toString('base64'),at,id});
    assert.ok(Math.abs(before.bell.local.x.r-old.metrics.bell.local.x.r)<1e-6);
    write(passDir+'bell.json',{pass,before:{ground:before.ground,...before.bell},after:{ground:metrics.ground,...metrics.bell}});
    console.log('BELL',JSON.stringify(metrics.bell));
  }
  const profile=c?.room?'room':!c||c.light==='eternal'||scene.hour>=18||scene.hour<6?'night':'day';
  const h=scene.hour;
  const phase=!c||c.light==='eternal'?'eternal':h<6||h>=18?'night':h<8?'dawn':h>=16?'dusk':'noon';
  const row={id,pass,...meta,at,profile,phase,beam:c?.beam,weather:snap.statData.time.weather.kind,
    area,residents:c?.residents?.map(({name,id,at,role,task})=>({name,id,at,role,task})),
    ...data,metrics,timing,expected,kitId,pngSha256:digest(png),source:scene.inspection?'stage-inspection':'stage'};
  if(id==='17-moon'){
    assert.deepEqual([row.at,row.hour],[{x:0,y:0,z:1},20]);
    assert.deepEqual(row.residents.find(r=>r.name==='宫泽莲')?.at,{x:3,y:0,z:1});
  }
  if(['17-tea','04-tower'].includes(id)){
    const people=r=>r.residents.map(p=>[p.id,p.at]);
    assert.deepEqual(people(row),people(read(join(priorDir,'data',id+'.json'))));
  }
  writeFileSync(join(out,aux||'shots',name+'.png'),png);
  write((aux||'data/')+name+'.json',row);
  console.log(id,data.lighting??snap.scene.here.source,data.cost.calls,data.cost.triangles,metrics.luma.toFixed(3),timing.ms);
}
async function release(p,tag){
  await p.evaluate(()=>document.querySelector('#mapMode').click());
  await p.waitForFunction(()=>!document.querySelector('#flat').hidden&&!window.library.resourceUsage().length);
  const report={tag,kitId,pass,...await p.evaluate(readArt),...await p.evaluate(()=>{
    const gl=window.captureRenderer.getContext();
    return {...window.fxReport(),glError:gl.getError(),lost:gl.isContextLost(),holders:window.library.resourceUsage()};
  })};
  write((tag.startsWith('fx-')?passDir:'logs/')+'release-'+tag+'.json',report);
  checkFx(report,tag);
  assert.equal(report.fxCount,0);assert.equal(report.fxShafts,0);
  assert.equal(report.glError,0);assert.equal(report.lost,false);assert.deepEqual(report.holders,[]);
  for(const key of ['bad','duplicates','early','orphan'])assert.deepEqual(report[key],[],key);
  assert.equal(report.live,0);assert.equal(report.blocks,0);assert.equal(report.created,report.closed);
  console.log('RELEASE',tag,report.created,report.closed,report.live);
  return report;
}
async function series(browser,url,tag,list){
  if(!list.length)return;
  const page=await prepare(browser,url);
  try{
    for(const scene of list){
      console.log('FRAME',scene.id);
      await show(page,scene);
      await record(page,scene);
      assert.deepEqual(errors,[]);
    }
    await release(page,tag);
  }catch(error){
    console.error(errors.slice(0,4),await page.evaluate(()=>[window.capture?.count,window.library.resourceUsage(),
      ...['stage','cityView','world'].map(id=>({...document.getElementById(id).dataset}))]).catch(()=>null));
    throw error;
  }finally{await page.close()}
}


async function main(){
  if(mode==='verify')return verifyDelivery();
  if(mode==='models'&&pattern==='.')return verifyAssets();
  const app=await startWorld({port:0,file:':memory:',seed:'星穗'});
  let browser;
  try{
    browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',
      args:['--enable-unsafe-swiftshader','--enable-webgl','--enable-gpu','--enable-webgl-draft-extensions']});
    console.log('Chromium',browser.version(),expected);
    if(want('fx'))await switches(browser,app.url);
    if(mode==='first'){
      // 原格和此前保留的正面读数独立存档，避免更换正式角度后丢掉证据。
      const originals=['07-market','15-mill','18-window'].map(id=>{
        const pose=shots.find(s=>s[0]===id).slice();
        const r=read(join(out,'logs/pass4/first-views',id+'.json'));
        pose[4]=r.at.x;pose[5]=r.at.z;pose[7]=r.turn;pose[9]=r.at.y;
        return fixture(pose);
      });
      await series(browser,app.url,'first',originals);
    }
    if(mode==='street'){
      const pose=shots.find(s=>s[0]==='07-market').slice();
      pose.splice(4,4,26,2,12,1);
      await series(browser,app.url,'street',[fixture(pose)]);
    }
    if(mode==='wings'){
      // 原生视角保留。另作同一落脚点的翼轮高度检查，只平移相机和瞄点，不改变角度、焦距或相机至瞄点的距离。
      const native=fixture(wings);
      const {x,z}=native.snap.cityScene.at;
      assert.equal(native.near,false);
      await series(browser,app.url,'wings',[
        {...native,id:'15-wings-native',title:'奥尔登 · 风磨前庭（原生街景）'},
        {...native,inspection:{aim:[x,12.7,z],distanceScale:1}}
      ]);
    }
    if(['angles','side','curb','edge','loft'].includes(mode)){
      const p=await prepare(browser,app.url);
      try{
        const folder=join(out,passDir,'angles');
        mkdirSync(folder,{recursive:true});
        const candidates=[],loft=mode==='loft',more=mode==='side';
        for(const [id,poses] of Object.entries(mode==='edge'?{
          '07-market':[[27,6,1],[28,6,1],[29,6,1],[30,6,1],[31,6,1],[27,7,1],[28,7,1],[29,7,1],[22,-6,3],[21,-6,3],[20,-6,3],[19,-6,3],[18,-6,3]]
        }:mode==='curb'?{
          '07-market':[[26,3],[26,4],[26,5],[26,6],[24,4],[24,5],[25,4],[25,5],[27,4],[27,5],[28,4],[28,5],[30,5],[24,-4],[25,-5],[26,-4],[26,-5],[27,-4],[28,-5],[24,6],[23,5],[22,6]].map(([x,z])=>[x,z,1])
        }:loft?{
          '18-window':[[-3,-6],[-3,-5],[-3,-4],[-3,-3],[-2,-4],[-2,-5],[-1,-4],[0,-4],[1,-4],[2,-4],[3,-4]]
        }:more?{
          '07-market':[[26,1,1],[26,-1,1],[26,2,1],[26,-2,1],[25,1,1],[25,-1,1],[24,1,1],[24,-1,1]],
          '18-window':[[-6,-6],[-6,-7],[-5,-7],[-7,-7],[-7,-6],[-8,-6],[-7,-5],[-6,-5],[-8,-7]]
        }:{
          '07-market':[[16,0,3],[18,0,3],[20,0,3],[22,0,3],[24,0,3],[26,0,1],[28,0,1],[30,0,1],[32,0,1],[34,0,1],[24,0,1],[23,0,1],[25,0,3]],
          '18-window':[[-3,-5],[-3,-4],[-2,-4],[-2,-5],[-3,-7],[-2,-7],[-4,-7],[-4,-6],[-5,-6],[-4,-4],[-1,-7],[0,-7]],
          '15-wings':[[-13,-6,0],[-14,-7,0],[-14,-4,0],[-14,0,0],[-16,-7,0],[-12,-7,0]]
        })){
          if(!select(id))continue;
          for(const [i,[x,z,turn=0]] of poses.entries()){
            const pose=(id==='15-wings'?wings:shots.find(s=>s[0]===id)).slice();
            pose[4]=x;pose[5]=z;pose[7]=turn;pose[9]=loft?3:0;
            const scene=fixture(pose);
            delete scene.inspection;
            await show(p,scene);
            const file=id+(mode==='angles'?'-':'-'+mode+'-')+i+'.png';
            const pixels=await p.screenshot({path:join(folder,file)});
            const state=await p.evaluate(()=>{
              const {project,...camera}=window.capture;
              const gl=window.captureRenderer.getContext();
              return {camera,fx:window.fxReport(),glError:gl.getError(),lost:gl.isContextLost()};
            });
            checkFx(state.fx,id);
            assert.equal(state.glError,0);assert.equal(state.lost,false);
            assert.deepEqual(errors,[]);
            const {snap,...meta}=scene;
            if(mode==='curb'||mode==='edge'){
              const {ground,period}=await p.evaluate(measure,{png:pixels.toString('base64'),at:snap.cityScene.at,id});
              Object.assign(state,{ground,period});
            }
            candidates.push({file,pass,kitId,...meta,at:snap.cityScene.at,pngSha256:digest(pixels),...state});
            console.log(file,x,z,turn);
          }
        }
        write(passDir+'angles/'+(mode==='angles'?'poses':mode)+'.json',candidates);
        await release(p,mode);
      }finally{await p.close()}
    }
    if(want('city'))await series(browser,app.url,'city'+(pattern==='.'?'':'-'+pattern.replace(/[^a-z0-9]/gi,'')),shots.filter(s=>select(s[0])).map(fixture));
    if(want('wild'))await series(browser,app.url,'wild',field().filter(s=>select(s.id)));
    if(want('walk'))await walking(browser,app.url);
    if(mode==='models')await models(browser,app.url);
    if(want('html'))await publish(browser);
    if(mode==='pack')await checkPack(browser);
    if(mode==='audit')audit();
    assert.deepEqual(errors,[]);
  }finally{
    write('logs/'+mode+'-console.json',errors);
    await browser?.close();await app.close();
  }
}



async function fullscreen(p){
  await p.addStyleTag({content:'#stage{position:fixed!important;inset:0!important;z-index:9999!important;width:100vw!important;height:100vh!important;max-height:none!important;transform:none!important;border:0!important;border-radius:0!important;padding:0!important}#stage>*:not(canvas),#stage:after,#stage:before{display:none!important}#stage canvas:not([hidden]){width:100%!important;height:100%!important;position:absolute!important;inset:0!important;filter:none!important}body{overflow:hidden!important}'});
  await p.evaluate(()=>{
    const stage=document.querySelector('#stage');
    document.body.append(stage);
    const q=document.getElementById('quality');q.value='standard';q.dispatchEvent(new Event('change'));
  });
}
async function stairs(browser,city,north=false){
  const inside=city==='blackwell',tag=inside?'20':north?'21-north':'21';
  const app=await startWorld({port:0,file:':memory:',seed:'星穗'});
  const p=await browser.newPage({viewport,bypassCSP:true,reducedMotion:'reduce',deviceScaleFactor:1});
  listen(p);
  try{
    await p.goto(app.url);
    await p.waitForSelector('main[data-ready=yes]');
    await p.evaluate(observeCity);await p.evaluate(probe);await preload(p);
    const r=new Route(p,{state:{version:0},rev:0});
    await r.begin(city);
    if(inside)await r.address('blackwell.b.sanatorium');
    await fullscreen(p);
    const block=()=>r.city.room?.id??r.city.district;
    await settled(p,block());
    const log=[];
    const click=async pos=>{
      const before=r.stat;
      const response=p.waitForResponse(res=>res.url().endsWith('/api')&&res.request().postDataJSON().op==='act');
      if(typeof pos==='string')await p.locator('#cityView').press(pos);
      else{
        const hit=await p.evaluate(({x,y,z})=>window.capture.project(x,y,z),pos);
        assert.ok(hit.x>=0&&hit.x<viewport.width&&hit.y>=0&&hit.y<viewport.height,JSON.stringify({hit,pos}));
        await p.mouse.click(hit.x,hit.y);
      }
      const reply=await response,body=await reply.json(),op=reply.request().postDataJSON().action.op;
      assert.equal(op.action,'walk',JSON.stringify(op));
      assert.ok(reply.ok()&&body.result.ok,JSON.stringify([pos,body.result]));
      r.snap=body;
      await p.locator('main[data-version="'+body.state.version+'"]:not([aria-busy=true])').waitFor();
      await settled(p,block());
      assert.equal(r.stat._rev,before._rev+1);
      assert.deepEqual(r.stat.hooks,before.hooks);
      assert.deepEqual(r.stat._map,before._map);
      assert.equal(await p.locator('#feedback').textContent(),'');
      assert.doesNotMatch(await p.locator('#account').textContent(),/请在同层路面选落脚处|走到.*的落脚处/);
      if(inside)assert.equal(r.city.localMinuteOfDay,310);
      log.push({input:pos,op,at:r.city.at,path:r.city.path,rev:r.stat._rev});
    };
    const save=async(suffix,title)=>{
      await record(p,{id:tag+'-'+suffix,title:(inside?'静养院':'港町')+' · '+title,city,
        hour:r.city.localHour,location:block(),steps:[...log],snap:r.snap});
    };
    const path=inside?r.city.room.stairs[0].path:r.city.streetSteps.find(s=>s.path[0].x===(north?-5:0)).path;
    if(north){
      // 由新档入口经港町主街前往北坡。每次点击和键盘输入都由真实舞台提交给 /api。
      await click({x:-5,y:0,z:-16});
      await click({...path[0],z:path[0].z+.16});
      assert.deepEqual(r.city.at,path[0]);
      await save('a','北坡双阶起点');
      async function follow(nodes,key){
        const trace=[r.city.at];
        for(let i=0;i<nodes.length&&r.city.at.z!==nodes.at(-1).z;i++){
          await click(key);
          assert.deepEqual(r.city.path[0],trace.at(-1));
          assert.ok(r.city.path.length>1);
          trace.push(...r.city.path.slice(1));
          assert.deepEqual(trace,nodes.slice(0,trace.length));
          if(key==='w'&&r.city.at.z===-31.12857)await save('b','按 W 到达两梯间平台');
          if(key==='s'&&r.city.at.z===-36.925)await save('d','按 S 返回第二跑');
        }
        assert.deepEqual(trace,nodes);
      }
      await follow(path,'w');
      await save('c','按 W 走完上层平台');
      await follow(path.toReversed(),'s');
      await save('e','回到街面');
      const top=path.findIndex(q=>q.y===3.3&&q.z<-41);
      assert.ok(top>0);
      await click({...path[top],z:path[top].z+.15});
      assert.deepEqual(r.city.at,path[top]);
      assert.deepEqual(r.city.path,path.slice(0,top+1));
      await save('f','从街面点选上层');
      write('logs/north.json',{path,log});
      await release(p,tag);
      return;
    }
    // 楼梯底正中央有独立的换层快捷键（9 px）。在同一米格靠外侧点击普通落脚点。
    await click({...path[0],z:path[0].z+.32});
    assert.deepEqual(r.city.at,path[0]);
    await save('a','起步');
    const j=inside?10:4;
    await click({...path[j],x:path[j].x+(inside?0:.32),z:(path[j-1].z+path[j].z)/2});
    assert.deepEqual(r.city.at,path[j]);
    await save('b','点选踏面');
    const target=inside?3:1.45;
    for(let i=0;r.city.at.y<target;i++){
      assert.ok(i<7);
      const z=r.city.at.z;await click('w');
      assert.ok(r.city.at.z<z);
    }
    assert.equal(r.city.at.y,target);
    await save('c','按 W 登顶');
    await click('s');
    if(r.city.at.y===target)await click('s');
    assert.ok(r.city.at.y<target);
    await save('d','按 S 下行');
    await release(p,tag);
  }finally{await p.close();await app.close()}
}
// 同步走实际 st/bridge.js 及应用层。只有酒馆宿主和助手消息接口来自测试夹具。
async function silent(browser,url){
  const p=await browser.newPage({viewport,bypassCSP:true,reducedMotion:'reduce',deviceScaleFactor:1});
  listen(p);
  try{
    const origin=new URL(url).origin;
    await p.route('**/walk-host',r=>r.fulfill({contentType:'text/html;charset=utf-8',body:
      '<!doctype html><body><iframe hidden id="assistant" name="assistant"></iframe><div id="chat"></div><form id="send_form"></form>'}));
    await p.goto(origin+'/walk-host');
    await p.evaluate(installTavern,{greeting:'雨停了。',title:'石阶',book:'街景'});
    await p.addInitScript(()=>{
      if(window.frameElement?.id!=='soul-world')return;
      const request=async data=>{
        const res=data.op==='cities'?await fetch('/api/cities'):await fetch('/api',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
        const body=await res.json();
        if(!res.ok)throw Error(body.error);
        return body;
      };
      Object.assign(window,{__soulMap:{origin:location.origin,ticket:location.hash.slice(1),request,
        load:url=>import(url),asset:url=>url,
        resource:async(url,expected)=>{
          const response=await fetch(url);
          if(!response.ok)throw Error(url);
          if(url.endsWith('.json'))return response.json();
          const bytes=await response.arrayBuffer();
          if(expected&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')!==expected)
            throw Error('资源摘要不符 '+url);
          return bytes;
        },hooks:async url=>(await fetch(url)).json()}});
    });
    const bundle=await build({entryPoints:[join(root,'st/bridge.js')],bundle:true,write:false,platform:'browser',format:'iife',globalName:'bridge'});
    const helper=p.frame({name:'assistant'});
    await helper.addScriptTag({content:bundle.outputFiles[0].text});
    await helper.evaluate(version=>window.bridge.startBridge({autoOpen:true,version,
      request:async data=>(await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).json(),
      mountMap:(frame,ticket,origin)=>{frame.src=origin+'/#'+ticket}}),worldVersion);
    const version=await p.locator('#soul-world-updates small').innerText();
    assert.equal(version,'v'+worldVersion.replace(/^v/i,''));
    assert.equal(version,'v0.5.0-v2');
    await p.frameLocator('#soul-world').locator('#origins [data-origin="yoimi"]').waitFor();
    const m=await (await p.$('#soul-world')).contentFrame();
    await m.evaluate(observeCity);await m.evaluate(probe);await preload(m);
    const r=new Route(m,{state:{version:0},rev:0});
    r.commit=async button=>{
      const [response]=await Promise.all([p.waitForResponse(res=>res.url().endsWith('/api')&&res.request().postDataJSON()?.op==='act'),button.click()]);
      r.snap=await response.json();
      assert.ok(response.ok()&&r.snap.result.ok);
      await m.locator('main[data-version="1"]:not([aria-busy=true])').waitFor();
      return response.request().postDataJSON().action.op;
    };
    await r.begin('yoimi');
    await settled(m,r.city.district);
    const prior=read(join(priorDir,'data/22-interface.json'));
    assert.deepEqual([r.city.at,r.city.localHour,version],[prior.at,prior.hour,prior.version]);
    const uiFrame=await p.screenshot({path:join(out,'shots/22-interface.png')});
    const ui=await m.evaluate(()=>{
      const e=document.getElementById('cityView'),gl=e.getContext('webgl2');
      return {...window.fxReport(),kit:window.models.kitRevision(),drawn:window.capture.revision,
        quality:e.dataset.hd2d,glError:gl.getError(),lost:gl.isContextLost(),dpr:devicePixelRatio};
    });
    checkFx(ui,'22-interface');assert.ok(ui.kit>0&&ui.kit===ui.drawn&&!ui.lost&&ui.glError===0);
    const dimensions=[uiFrame.readUInt32BE(16),uiFrame.readUInt32BE(20)];
    assert.deepEqual(dimensions,[1920,1080]);
    write('data/22-interface.json',{id:'22-interface',pass,kitId,version,dimensions,...ui,
      pngSha256:digest(uiFrame),at:r.city.at,hour:r.city.localHour,source:'interface'});
    await p.addStyleTag({content:'#soul-world{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99999!important}'});
    await fullscreen(m);
    const snapshot=async()=>{
      const host=await p.evaluate(peek);
      assert.equal(host.stat._rev,r.stat._rev);
      assert.equal(host.mark.rev,r.stat._rev);
      const feedback=await m.locator('#feedback').textContent(),account=await m.locator('#account').textContent();
      const {hooks,_map,_rev,where}=host.stat;
      return {rev:_rev,at:r.city.at,hooks,map:_map,chat:host.count,tail:host.tail,actions:host.mark.actions,feedback,account,district:where.district};
    };
    const history=[await snapshot()];
    const commit=async button=>{
      const [res]=await Promise.all([p.waitForResponse(res=>res.url().endsWith('/api')&&res.request().postDataJSON()?.op==='act'),button()]);
      const body=await res.json();
      assert.ok(res.ok()&&body.result.ok,JSON.stringify(body.result));
      r.snap=body;
      await m.locator('main[data-version="'+body.state.version+'"]:not([aria-busy=true])').waitFor();
      await settled(m,r.city.district);
      return snapshot();
    };
    for(const [i,key] of ['w','w','s','a','d'].entries()){
      const before=history.at(-1),after=await commit(()=>m.locator('#cityView').press(key));
      assert.equal(after.rev,before.rev+1);
      for(const field of ['hooks','map','chat','actions','tail','district','account'])assert.deepEqual(after[field],before[field],field);
      assert.equal(after.feedback,'');
      assert.doesNotMatch(after.account,/走到.*的落脚处/);
      history.push({...after,key});
      await record(m,{id:'22-'+(i+1),title:'第 '+(i+1)+' 步 · '+key.toUpperCase(),city:'yoimi',
        location:r.city.district,hour:r.city.localHour,snap:r.snap,receipt:{before,after}});
    }
    const next=await commit(()=>m.locator('#links [data-pass=go]').first().evaluate(e=>e.click()));
    const last=history.at(-1);
    assert.notEqual(next.tail,last.tail);assert.notEqual(next.district,last.district);
    assert.equal(next.actions,(last.actions??1)+1);
    assert.equal(next.hooks.length,last.hooks.length+1);
    assert.equal(next.map.length,last.map.length+1);
    assert.ok(next.hooks.some(h=>h.kind==='street'));
    assert.deepEqual(history.map(h=>[h.rev,h.hooks.length,h.map.length,h.chat]),Array.from({length:6},(_,i)=>[i+1,2,1,2]));
    assert.deepEqual([next.rev,next.hooks.length,next.map.length,next.chat],[7,3,2,2]);
    write('logs/silent.json',{version,history,next});
    await release(m,'silent');
  }finally{await p.close()}
}
async function walking(browser,url){
  if(select('20'))await stairs(browser,'blackwell');
  if(select('21'))await stairs(browser,'yoimi');
  if(select('21-north'))await stairs(browser,'yoimi',true);
  if(select('22'))await silent(browser,url);
}



// 显式指定筛选式时可用运行时实例化器单独核对模型，检查照不替换已验证的三视图。
async function models(browser,url){
  const p=await browser.newPage({viewport,bypassCSP:true,deviceScaleFactor:1});
  listen(p);
  try{
    await p.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'}));
    await p.goto(url);
    const ids=kits.flatMap(kit=>Object.keys(catalog[kit])).filter(select);
    assert.ok(ids.length);
    const plates=[];
    await p.evaluate(async()=>{window.models=await import('/scene-assets/models.js')});
    await preload(p);
    await p.evaluate(async ids=>{
      const T=await import('/three.module.js'),size=352;
      const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(size*3,size);
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.13;
      renderer.setClearColor(0x253346,1);
      renderer.setScissorTest(true);
      const scene=new T.Scene(),key=new T.DirectionalLight(0xffe6bd,2.8),rim=new T.DirectionalLight(0xaed2ff,2);
      scene.add(new T.HemisphereLight(0xfff6ee,0xa7b6d9,1.44),key,rim);
      key.position.set(3,6,4);rim.position.set(-2,2,-3);
      const items=new Map(ids.map(id=>[id,window.models.instantiate(id,0)]));
      window.plate=id=>{
        const o=items.get(id);
        if(!o)throw Error('缺少 '+id);
        scene.add(o);o.updateMatrixWorld(true);
        const b=new T.Box3().setFromObject(o),center=b.getCenter(new T.Vector3());
        if(b.isEmpty())throw Error('空网格 '+id);
        const width=b.getSize(new T.Vector3()).length();
        const cams=[0,45,145].map(deg=>{
          const theta=deg*Math.PI/180;
          const c=new T.OrthographicCamera(-1,1,1,-1,.001,width*5+1);
          c.position.set(Math.sin(theta),deg===0?.12:.52,Math.cos(theta)).multiplyScalar(width*2).add(center);
          c.lookAt(center);c.updateMatrixWorld();
          return c;
        });
        let r=0;
        const v=new T.Vector3();
        o.traverse(mesh=>{
          if(!mesh.geometry)return;
          const pos=mesh.geometry.attributes.position;
          for(const camera of cams){
            const mat=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
            for(let i=0;i<pos.count;i++){
              v.fromBufferAttribute(pos,i).applyMatrix4(mat);
              r=Math.max(r,Math.abs(v.x),Math.abs(v.y));
            }
          }
        });
        for(const [i,c] of cams.entries()){
          c.zoom=.89/r;c.updateProjectionMatrix();
          renderer.setViewport(i*size,0,size,size);renderer.setScissor(i*size,0,size,size);
          renderer.render(scene,c);
        }
        scene.remove(o);
        return renderer.domElement.toDataURL('image/png').split(',')[1];
      };
      window.finish=()=>{
        for(const item of items.values())window.models.disposeModel(item);
        renderer.dispose();window.models.disposeKits();
      };
    },ids);
    let count=0;
    for(const id of ids){
      const png=Buffer.from(await p.evaluate(id=>window.plate(id),id),'base64');
      const kit=id.split('.')[0],spec=catalog[kit][id];
      const sha256=digest(readFileSync(join(asset,'models',kit,spec.file)));
      assert.equal(sha256,spec.sha256,id);
      plates.push({id,sha256,pngSha256:digest(png)});
      mkdirSync(join(out,passDir,'inspection'),{recursive:true});
      writeFileSync(join(out,passDir,'inspection',id+'.png'),png);
      if(++count%25===0)console.log('PLATES',count,'/',ids.length);
      assert.deepEqual(errors,[]);
    }
    const finish=await p.evaluate(()=>{
      const gl=document.querySelector('canvas').getContext('webgl2'),revision=window.models.kitRevision();
      window.finish();
      return {revision,glError:gl.getError(),lost:gl.isContextLost()};
    });
    assert.ok(finish.revision>0&&!finish.lost&&!finish.glError);
    write(passDir+'inspection/plates.json',{pass,kitId,manifests,plates,finish});
    verifyAssets();
    console.log('MODELS',ids.length,'ANGLES',ids.length*3);
  }finally{await p.close()}
}



const css=String.raw`
:root{color-scheme:dark;--paper:#101c2c;--deep:#0a1422;--ink:#edf1f6;--light:#a9bfd4;--brass:#f2cf8e;--pool:#89d5ce;--line:#adcdeb35;--title:"STZhongsong","Songti SC",SimSun,serif;--data:Consolas,"SFMono-Regular",monospace}
*{box-sizing:border-box}
body{margin:0;font:16px/1.75 "Microsoft YaHei UI","PingFang SC",sans-serif;color:var(--ink);background:var(--paper)}
a,button,input{color:inherit}a{text-decoration:none}a:hover,button:hover{color:var(--brass)}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--brass);outline-offset:3px}
button,input{font:inherit}button{cursor:pointer;background:none;border:0}
header{background:var(--deep);border-bottom:1px solid var(--line)}
nav,main,footer{max-width:1660px;margin:auto;padding-inline:clamp(18px,4vw,76px)}
nav{display:flex;gap:1.3em;align-items:center;font-size:14px;overflow:auto;white-space:nowrap}
nav a{padding:1.25em 0;color:var(--light)}
nav a:first-child{font:bold 18px Georgia,var(--title);color:var(--brass);letter-spacing:.08em;margin-right:auto}
nav [aria-current]{box-shadow:inset 0 -3px var(--brass);color:var(--brass)}
h1,h2,h3{font-family:var(--title);text-wrap:balance;line-height:1.28;margin:0}
h1{font-size:clamp(34px,4vw,65px);letter-spacing:.05em}
h2{font-size:clamp(24px,2.3vw,36px);margin:1.7em 0 .65em}
h3{font-size:23px;margin:1.4em 0 .65em}
p{color:var(--light);max-width:82ch;margin:.6em 0 1.2em}
strong,summary,.link{color:var(--brass)}
small,.meta{color:var(--light);font-size:13px}
code,.number,time{font:14px/1.6 var(--data);color:var(--pool);overflow-wrap:anywhere}
.eyebrow{display:block;letter-spacing:.2em;font-size:12px;color:var(--pool);margin:3em 0 .7em}
.cover{display:grid;grid-template-columns:1fr 2.3fr;gap:4%;align-items:center;padding:clamp(20px,4vw,65px) 0 1.2rem}
.cover h1{font-size:clamp(37px,4.1vw,72px)}
.cover .eyebrow{margin-top:0}
.cover p{max-width:24em}
.clock{display:flex;position:relative;justify-content:space-between;margin-top:1.5em;isolation:isolate}
.clock:before{content:"";position:absolute;left:11%;right:11%;top:11px;height:1px;background:var(--line);z-index:-1}
.clock button{flex:1;padding:0;font-size:13px;color:var(--light)}
.clock button:before{content:"";display:block;border:1px solid;border-radius:50%;width:8px;height:8px;background:var(--paper);margin:6px auto 10px}
.clock button[aria-pressed=true]{color:var(--brass)}
.clock button[aria-pressed=true]:before{background:var(--brass);box-shadow:0 0 0 4px var(--paper),0 0 0 5px var(--brass)}
.clock time{display:block;color:inherit;font-size:12px}
figure{margin:0;min-width:0}
figure img,.atlas img,.routes img{display:block;width:100%;height:auto}
figure a.photo,.plate{display:block;background:var(--deep);cursor:zoom-in;overflow:hidden;position:relative}
figure img{aspect-ratio:16/9;object-fit:contain}
figcaption{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:.2em .6em;padding:.55em 0}
figcaption span{font-size:16px}
.routes,.grid,.triptych,.atlas,.material-grid{display:grid;gap:clamp(16px,2.1vw,34px)}
.grid,.atlas,.material-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.routes{grid-template-columns:repeat(4,minmax(0,1fr));margin-top:2em}
.routes a{position:relative}
.routes img{aspect-ratio:16/9;object-fit:cover}
.routes b{display:block;font:600 21px var(--title);margin-top:12px}
.triptych{grid-template-columns:1fr 1.5fr 1fr;align-items:start;gap:1.2rem}
.triptych .refs{display:grid;gap:1em;grid-template-columns:1fr 1fr}
.triptych .refs figure:first-child{grid-column:1/-1}
.triptych .refs figure:last-child{grid-column:1/-1;width:70%;justify-self:end}
details{padding:1em 0;border-top:1px solid var(--line);margin-top:2em}
summary{cursor:pointer;padding:.25em}
.scroll{overflow:auto;max-height:75vh}
table{border-collapse:collapse;white-space:nowrap;font:13px/1.5 var(--data);width:100%;font-variant-numeric:tabular-nums}
th,td{padding:11px 9px;text-align:right;border-bottom:1px solid var(--line)}
th{font-weight:400;position:sticky;top:0;background:var(--deep);color:var(--light)}
td:first-child,th:first-child{text-align:left}
td a,.good{color:var(--pool)}
.fail{color:var(--brass);background:#f1c87c0e}
.material-grid section,.atlas section{min-width:0}
.tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.tiles a,.tiles span{display:block;text-align:center;font:12px/2.3 var(--data);color:var(--light)}
.tiles img{width:100%;aspect-ratio:1;display:block;image-rendering:pixelated}
.tiles .repeat{aspect-ratio:1;display:block;background-size:50%;image-rendering:pixelated}
.atlas img{aspect-ratio:3/1}
.atlas section h3,.material-grid h3{font:17px var(--data);display:flex;align-items:center;justify-content:space-between;overflow-wrap:anywhere;color:var(--ink)}
input{padding:.55em .8em;background:var(--deep);border:1px solid var(--line);width:min(100%,30em);margin-top:.5em}
.jump{display:flex;gap:1.5em;flex-wrap:wrap;margin:1.2em 0;color:var(--brass)}
[hidden]{display:none!important}
aside{margin:1.5em 0;padding:.5em 1.2em;border-left:3px solid var(--brass);background:var(--deep);color:var(--light)}
footer{margin:4em auto 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;padding-block:2em;font-size:13px;color:var(--light)}
dialog{background:var(--deep);border:0;color:var(--ink);width:100vw;max-width:none;max-height:none;height:100dvh;margin:0;padding:0}
dialog[open]{display:grid;grid-template-rows:1fr auto}
dialog img{object-fit:contain;width:100%;height:100%;min-height:0}
dialog section{padding:12px 4vw;display:flex;align-items:center;justify-content:center;gap:1rem;flex-wrap:wrap}
dialog a{color:var(--pool)}
dialog button{padding:5px 14px;border:1px solid var(--line)}
@media(max-width:950px){
.cover,.triptych,.material-grid,.atlas{grid-template-columns:1fr}
.cover{gap:1.35em}
.routes{grid-template-columns:repeat(2,minmax(0,1fr))}
.triptych .refs figure:first-child,.triptych .refs figure:last-child{grid-column:auto;width:100%}
nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 .25em;text-align:center;padding-bottom:.55em}
nav a{padding:.55em 0}
nav a:first-child{grid-column:1/-1;justify-self:center;margin:0;font-size:17px;padding:.7em .5em .45em}
}
@media(max-width:670px){
.grid{grid-template-columns:1fr}
nav{font-size:clamp(11px,3.3vw,14px)}
.time{font-size:11px}
.routes b{font-size:18px}
dialog section{gap:8px;font-size:13px}
dialog section span{width:100%;text-align:center}
}
`;
function interactions(){
  const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
  const dialog=$('dialog'),full=$('dialog img'),label=$('dialog span'),original=$('dialog a');
  let index=0;
  function open(i){
    const views=all('[data-photo]').filter(e=>!e.closest('[hidden]'));
    index=(i+views.length)%views.length;
    const a=views[index];
    original.href=full.src=a.href;
    full.alt=label.textContent=a.dataset.photo;
    if(!dialog.open)dialog.showModal();
  }
  document.addEventListener('click',e=>{
    const trigger=e.target.closest('[data-photo]');
    if(!trigger||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    open(all('[data-photo]').filter(a=>!a.closest('[hidden]')).indexOf(trigger));
  });
  $('#prev').onclick=()=>open(index-1);$('#next').onclick=()=>open(index+1);
  $('#close').onclick=()=>dialog.close();
  dialog.onkeydown=e=>{
    if(e.key==='ArrowLeft')open(index-1);
    if(e.key==='ArrowRight')open(index+1);
  };
  for(const item of all('.clock button'))item.onclick=()=>{
    for(const b of all('.clock button'))b.setAttribute('aria-pressed',String(b===item));
    const photo=$('.cover .photo'),picture=$('.cover img');
    picture.src=photo.href=item.dataset.src;
    picture.alt=photo.dataset.photo=$('.cover figcaption span').textContent=item.dataset.name;
    const record=$('.cover figcaption a');
    record.href=item.dataset.record;
    record.textContent=item.dataset.record.split('/').at(-1).replace(/\.json$/,' ↗');
  };
  const search=$('#find');
  if(search)search.oninput=()=>{
    const query=search.value.trim().toLowerCase();
    let count=0;
    for(const section of all('section[data-key]')){
      section.hidden=!section.dataset.key.toLowerCase().includes(query);
      count+=!section.hidden;
    }
    $('#hits').textContent=count+' 项';
  };
}



const pages=['index','对比-投诉原址','八城街景','水岸','室内光影','楼梯与静默移动','野地','贴图库','模型库'];
const titles=['光影图录','原址对照','八城街景','水岸','室内光影','楼梯与移动','野地','贴图库','模型库'];
const aliases={'cities-outdoor':'八城街景','interiors-lighting':'室内光影','gameplay-fixes':'楼梯与静默移动'};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const time=h=>h==null?'永夜':[Math.floor(h),Math.round(h*60)%60].map(v=>String(v).padStart(2,'0')).join(':');
const pc=n=>(100*n).toFixed(2)+'%';
const names={night:'夜街',room:'室内',day:'白昼'};
const phaseNames={dawn:'清晨',noon:'白天',dusk:'黄昏',night:'夜间',eternal:'永夜'};
const labels={sceneShadow:'主景和阴影',depthAO:'深度与 AO',water:'水面',fogFx:'雾与特效',dof:'景深',bloomGrade:'辉光与调色'};
const fmt=v=>v==null?'—':v.toFixed(3);
const pair=r=>r.fxCount+' / '+r.fxShafts;
const memory=r=>r.memory.geometries+' / '+r.memory.textures;
function distribution(values){
  const v=values.filter(Number.isFinite).sort((a,b)=>a-b),n=v.length;
  return {n,median:n?(v[n>>1]+v[(n-1)>>1])/2:null,p95:v[Math.ceil(.95*n)-1],min:v[0],max:v.at(-1)};
}
function grouped(stats){
  const fields=['luma','bright','dark','warm'],list=[];
  function average(rows,area){
    return Object.fromEntries(fields.map(k=>[k,rows.reduce((n,r)=>n+(area?r.active[k]:r[k]),0)/rows.length]));
  }
  for(const phase in phaseNames)for(const kind of ['street','room','public']){
    const rows=stats.filter(r=>r.phase===phase&&(r.active?.kind??'street')===kind);
    if(rows.length)list.push({phase,kind,n:rows.length,full:average(rows,false),area:kind==='street'?null:average(rows,true),
      gpu:distribution(rows.map(r=>r.ms))});
  }
  return list;
}
const kindNames={street:'室外',room:'室内楼板',public:'野地公开格'};
function stageReport(r){
  const {n,median,p95,min,max,warmup,gpu,stages}=r.timing.steady;
  const parts=Object.fromEntries(Object.entries(stages).map(([k,{samples,...v}])=>[k,v]));
  return {id:r.id,n,median,p95,min,max,warmup,gpu,stages:parts};
}
function comparisons(stats){
  const a=read(join(out,'logs/pass1/metrics.json')),b=read(join(out,'logs/pass3/previous/metrics.json'));
  const c=read(join(out,'logs/pass4/previous/metrics.json')),d=read(join(priorDir,'metrics.json'));
  return stats.map(r=>{
    const rounds=[a,b,c,d,stats].map(list=>list.find(s=>s.id===r.id));
    const values=field=>rounds.map(p=>p?.[field]??null);
    return {id:r.id,luma:values('luma'),bright:values('bright'),dark:values('dark'),warm:values('warm'),ms:values('ms')};
  });
}
const sequence=(row,field,format=fmt)=>row[field].map(n=>n==null?'—':format(n)).join(' → ');
const stageValues=r=>Object.keys(labels).map(k=>r.stages[k]?fmt(r.stages[k].median)+' / '+fmt(r.stages[k].p95):'—');
function evidenceTables(stat,fx,rows){
  const delta=stat.bell;
  const gpu=stat.steady;
  return `<h2>跨景清场</h2><p>两圈连续切换，11 次过渡间隙均为零特效、零光柱、主树残留为零。另开六个独立页面逐站核对。子项数包含粒子和光柱。后两列为 Three.js 的几何体与纹理计数。</p>
    ${table('镜头|单开 子项 / 束|第一圈|第二圈|第一圈 几何 / 纹理|第二圈 几何 / 纹理',fx.single.map((r,i)=>line([r.id,pair(r),...fx.rounds.map(round=>pair(round[i])),...fx.rounds.map(round=>memory(round[i]))])))}
    <p>切至平面图后，${fx.exits.length} 次退出均为零束、零特效子项，主场景无残留。<a class="link" href="logs/fx-switch.json">对象与释放记录 ↗</a></p>
    <h2>固定机位下的 GPU 帧时</h2><p>每站预热 30 帧，连续采集 120 帧。六站共 ${gpu.reduce((sum,r)=>sum+r.n,0)} 帧，最高 ${fmt(Math.max(...gpu.map(r=>r.max)))} 毫秒。表内单位为毫秒，P95 取第 114 个顺序统计值。三次重绘与连续计时分别列出。<a class="link" href="logs/gpu-steady.json">完整样本 ↗</a></p>
    ${table('镜头|三次重绘中位|稳态中位|P95|最小|最大',gpu.map(r=>line([r.id,fmt(rows.find(s=>s.id===r.id).timing.ms),...[r.median,r.p95,r.min,r.max].map(fmt)])))}
    <details><summary>分段 GPU 时间与设备</summary><p>${esc(gpu[0].gpu)}。另测 30 帧，每项为中位 / P95（毫秒）。各段按渲染目标切换分组，无该通道时留空。分段插桩会产生额外开销。</p>
    ${table(['镜头',...Object.values(labels)].join('|'),gpu.map(r=>line([r.id,...stageValues(r)])))}</details>
    <h2>裂钟广场的铺地</h2><p>09-bell 在相同脚点比较石板细节，横向取前后各 1 米，纵向取左右各 1 米。4 米间距的全区及局部最大绝对相关为 ${delta.peak.toFixed(4)}，目标 ≤ 0.35。<a class="link" href="logs/pass5/bell.json">两轮采样 ↗</a></p>
    ${table('间距|横向 r|样本对|纵向 r|样本对|纵向中点前后 1 m',delta.offsets.map(o=>line([o.m+' m',o.x.r.toFixed(4),o.x.samples,o.z.r.toFixed(4),o.z.samples,o.zMid.r.toFixed(4)])))}
    <details><summary>按时相与公开区域查看</summary><p>按当地时刻及明暗界分组，逐帧等权平均。室内用地板投影，野地用规则公开格投影，均包含覆盖该处的其他物件。室外仅统计全帧。</p>
    ${table('时相|场景|张数|全帧均亮|全帧暗部|区域均亮|区域暗部|区域暖光',stat.byPhase.map(g=>line([phaseNames[g.phase],kindNames[g.kind],g.n,fmt(g.full.luma),pc(g.full.dark),fmt(g.area?.luma),g.area?pc(g.area.dark):null,g.area?pc(g.area.warm):null])))}</details>
    <details><summary>五轮同编号对照</summary><p>从首轮至第五轮，缺项留空。第四轮与第五轮 70 景的脚点、时刻、远近、朝向及两组矩阵完全相同。更早轮次个别镜头曾调整。</p>
    ${table('镜头|均亮|高光|暗部|暖光|三次重绘 GPU ms',stat.comparisons.map(r=>line([r.id,sequence(r,'luma'),...['bright','dark','warm'].map(f=>sequence(r,f,pc)),sequence(r,'ms')])))}</details>`;
}
const limits={
  night:[[.16,.30],[.005,.04],[.03,.22],[.04,1],.55],
  room:[[.20,.38],[.005,.05],[.02,.15],[.08,1],.65],
  day:[[.35,.55],[.005,.06],[0,.08],null,.60]
};
function checks(r){
  const {luma,bright,dark,warm,blur,green,period}=r.metrics,l=limits[r.profile];
  const between=(v,a)=>!a||v>=a[0]&&v<=a[1];
  return {luma:between(luma,l[0]),bright:between(bright,l[1]),dark:r.profile==='day'?dark<.08:between(dark,l[2]),
    warm:between(warm,l[3]),blur:blur!=null&&blur<=l[4],green:green===0,period:period!=null&&period<=.35,
    ms:r.timing.ms!=null&&r.timing.ms<=10,calls:r.cost.calls<=900,triangles:r.cost.triangles<=1600000};
}
const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.split('|').map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const line=items=>'<tr>'+items.map(c=>'<td>'+esc(c??'—')+'</td>').join('')+'</tr>';
function scores(rows){
  return '<h2>画面读数</h2><p>金色数值超出目标或缺少有效读数。选择镜头编号可查看原始记录。</p>'+
    table('镜头|分组|均亮|高光|暗部|暖光|景深比|绿团候选|4 m 周期|GPU ms|调用|三角形',rows.map(r=>{
      const m=r.metrics,ok=checks(r);
      const values=[m.luma.toFixed(3),pc(m.bright),pc(m.dark),pc(m.warm),m.blur?.toFixed(3),m.green,
        m.period?.toFixed(3),r.timing.ms?.toFixed(2),r.cost.calls,r.cost.triangles.toLocaleString('en-US')];
      return `<tr><td><a href="data/${r.id}.json">${r.id}</a></td><td>${names[r.profile]}</td>${Object.values(ok).map((pass,i)=>
        `<td class="${pass?'':'fail'}">${values[i]??'未测得'}</td>`).join('')}</tr>`;
    }))+
    `<details><summary>目标区间与测量方法</summary>
    ${table('分组|均亮|高光|暗部|暖光|景深比',[
      line(['夜街','0.16–0.30','0.5–4%','3–22%','≥4%','≤0.55']),
      line(['室内','0.20–0.38','0.5–5%','2–15%','≥8%','≤0.65']),
      line(['白昼','0.35–0.55','0.5–6%','<8%','—','≤0.60'])])}
    <p>每张 PNG 原样解码至 Canvas，按 Rec.709 权重计算亮度 Y。高光为 Y &gt; 0.9，暗部为 Y &lt; 0.04，暖光为 R − B &gt; 0.12 且 Y &gt; 0.35。上下各 15% 的拉普拉斯方差取平均后除以中间 70% 的方差。晨昏暂按白昼、夜间内景按亮室、永夜按夜街列出，遮蔽区域也纳入全画面统计。</p>
    <p>绿团目标为零。用 H 70°–160°、S &lt; 0.35 及连通域圆度筛查直径至少 18 px 的亮斑，透明度仍须人工复核。按相机投影取脚点周围 12 × 8 m 水平面，沿两轴对相距 4 m 的亮度细节做相关，取绝对值较大者，目标 ≤0.35。遮挡、阶梯与水面可能影响估计。</p>
    <p>GPU 在 ${esc(rows[0].timing.gpu)} 上用 WebGL2 计时查询采集。取有效样本中位数，单样本按实值列出，包含舞台整帧重绘开销，受编译和系统负载影响。目标 ≤10 ms、≤900 次调用、≤160 万三角形。调用与三角形按引擎 artCost 记录。</p></details>`;
}
function frame(file,title,caption='',eager=false){
  return `<figure><a class="photo" href="${esc(file)}" data-photo="${esc(title)}"><img loading="${eager?'eager':'lazy'}" alt="${esc(title)}" src="${esc(file)}"></a><figcaption><span>${esc(title)}</span>${caption}</figcaption></figure>`;
}
const key=row=>`<a class="number" href="data/${row.id}.json">${row.id} ↗</a>`;
const coords=at=>[at.x,at.y,at.z].join(', ');
const photo=(r,eager=false)=>{
  const receipt=r.receipt?`<code>rev ${r.receipt.before.rev} → ${r.receipt.after.rev}　[${coords(r.at)}]</code>`:'';
  if(r.id==='09-gantry')return frame('shots/'+r.id+'.png',gantryTitle,'<time>'+time(r.hour)+'</time>'+key(r),eager);
  return frame('shots/'+r.id+'.png',r.title+'　'+time(r.hour),receipt+key(r),eager);
};
const gallery=rows=>'<div class="grid">'+rows.map(r=>photo(r)).join('')+'</div>';
function page(n,heading,lead,content){
  const nav=pages.map((name,i)=>`<a href="${name}.html" ${n===i?'aria-current="page"':''}>${i?titles[i]:'Soul Paradise'}</a>`).join('');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${titles[n]} · Soul Paradise</title><link rel="stylesheet" href="gallery.css"><script src="gallery.js" defer></script></head>
  <body><header><nav aria-label="图录">${nav}</nav></header><main>${n?`<span class="eyebrow">SOUL PARADISE　/　HD-2D　·　终验定版</span><h1>${heading}</h1><p>${lead}</p>`:''}
  ${content}</main><footer><a href="index.html">返回图录</a><span>总管终验定版 · 第五轮全绿基线</span><a href="${pages[(n+1)%pages.length]}.html">${titles[(n+1)%pages.length]} →</a></footer>
  <dialog aria-label="原图查看"><img alt=""><section><button id="prev">← 上一张</button><span></span><a target="_blank" rel="noopener" href="index.html">原尺寸 ↗</a><button id="next">下一张 →</button><button id="close">关闭</button></section></dialog></body></html>`;
}
function libraryPages(){
  const find=n=>`<input type="search" id="find" placeholder="按名称过滤" aria-label="按名称过滤">　<span class="number" id="hits">${n} 项</span>`;
  const mat=Object.entries(materials).map(([id,spec])=>{
    const path=field=>'../../web/world/scene-assets/textures/'+spec[field];
    const original=(field,title)=>`<a href="${path(field)}" data-photo="${id} · ${title}"><img loading="lazy" src="${path(field)}" alt="${id} ${title}">${title}</a>`;
    return `<section data-key="${id} ${spec.finish}"><h3>${id} <small>${spec.tileMeters} m · ${spec.finish}</small></h3>
      <div class="tiles">${original('albedo','底色')}<span><i class="repeat" style="background-image:url('${path('albedo')}')"></i>2 × 2</span>
      ${original('normal','法线')}${original('orm','ORM')}</div>
      ${spec.emissive?`<a class="link" data-photo="${id} · 发光" href="${path('emissive')}">发光贴图 ↗</a>`:''}</section>`;
  }).join('');
  const categories=['建筑与构件','街具与船只','室内与家具','植被与岩石'];
  const sets=kits.map((kit,i)=>`<h2 id="${kit}">${categories[i]}　<small>${Object.keys(catalog[kit]).length} 件</small></h2>
    <div class="atlas">${Object.entries(catalog[kit]).map(([id,s])=>{
      const src='models/'+id+'.png';
      return `<section data-key="${id} ${categories[i]}"><h3>${id}<small>${s.triangles?.lod0??s.triangles??''} 面</small></h3>
        <a class="plate" data-photo="${id} · 0° / 45° / 145°" href="${src}"><img loading="lazy" src="${src}" alt="${id} 三视角"></a></section>`;
    }).join('')}</div>`).join('');
  return [
    page(7,'纹理与平铺','46 套基础材质与 9 套扩展材质。第二列展示原始底色的四格接缝，游戏内另有宏观色差、污迹和湿润处理。',find(expected.textures)+'<div class="material-grid">'+mat+'</div>'),
    page(8,'模型三视角','由运行时加载器装配的 226 件 GLB，在同一组展台光线下拍摄正面、45° 和 145°。每件独立取景。',find(expected.models)+'<div class="jump">'+kits.map((k,i)=>`<a href="#${k}">${categories[i]}</a>`).join('')+'</div>'+sets)
  ];
}



function verifyAssets(){
  const prior=priorAssets();
  assert.equal(prior.pass,'pass4');
  assert.equal(prior.kitId,kitId);
  assert.deepEqual(prior.manifests,manifests);
  assert.equal(Object.keys(manifests).length,5);
  const glb={},textures={},thumbnails={};
  for(const kit of kits)for(const [id,spec] of Object.entries(catalog[kit])){
    glb[id]=digest(readFileSync(join(asset,'models',kit,spec.file)));
    assert.equal(glb[id],spec.sha256,id);
    thumbnails[id]=digest(readFileSync(join(out,'models',id+'.png')));
  }
  for(const m of Object.values(materials))for(const k of ['albedo','normal','orm','emissive']){
    if(!m[k])continue;
    textures[m[k]]=digest(readFileSync(join(asset,'textures',m[k])));
    assert.equal(textures[m[k]],m.sha256[k],m[k]);
  }
  for(const {file,sha256} of Object.values(manifest.shared)){
    textures[file]=digest(readFileSync(join(asset,'textures',file)));
    assert.equal(textures[file],sha256,file);
  }
  assert.equal(Object.keys(textures).length,176);
  assert.equal(Object.keys(glb).length,226);
  assert.deepEqual(glb,prior.glb);
  assert.deepEqual(thumbnails,prior.thumbnails);
  assert.equal(glb[sakura],treeSha);
  assert.deepEqual(textures,prior.textures);
  const reused=Object.keys(glb),baseline='logs/pass4/assets.json';
  const plates=reused.map(id=>({id,sha256:glb[id],pngSha256:thumbnails[id]}));
  write('logs/plates.json',{pass,kitId,baseline,manifests,plates,previousKitId:prior.kitId,reused:reused.length,refreshed:[]});
  write(passDir+'assets.json',{pass,kitId,baseline,manifests,priorKitId:prior.kitId,verifiedPlates:plates.length,reused,
    refreshed:[],glb,textures,thumbnails});
  console.log('HASH',Object.keys(glb).length,'GLB',Object.keys(textures).length,'PNG',reused.length,'reused plates');
}
function checkPose(row,baseline){
  for(const key of ['at','hour','turn','near','wide','inspection'])assert.deepEqual(row[key],baseline[key],row.id+' '+key);
  for(const key of ['projection','view'])assert.deepEqual(row.camera[key],baseline.camera[key],row.id+' '+key);
}
function readAux(id,street=false){
  const name=street?'angles/07-market-street':id.startsWith('15-wings')?id:'first-views/'+id;
  const row=read(join(out,passDir,name+'.json'));
  assert.equal(row.pngSha256,digest(readFileSync(join(out,passDir,name+'.png'))));
  assert.deepEqual([row.id,row.pass,row.kitId,row.dpr,row.quality,...row.dimensions],[id,pass,kitId,1,'high',1920,1080]);
  assert.equal(row.ready.glError,0);assert.equal(row.ready.lost,false);checkFx(row.fx,id);
  assert.deepEqual(row.route.at(-1),row.at);
  assert.equal(row.near,false);assert.equal(row.wide,false);
  const old=read(join(out,'logs/pass4',name+'.json'));
  checkPose(row,old);
  assert.deepEqual(row.route,old.route);
  return row;
}
function millReport(official){
  const views=[readAux('15-mill'),official].map((r,i)=>{
    assert.deepEqual([coords(r.at),r.hour,r.turn,r.near,r.wide,r.camera.fov,r.inspection],['-8, 0, -22',12,i,false,false,27,undefined]);
    const {offsets,peak,pass:withinLimit,previous}=r.metrics.mill;
    assert.deepEqual([offsets[1].x,offsets[1].z],r.metrics.ground);
    return {turn:i,file:i?'shots/15-mill.png':passDir+'first-views/15-mill.png',pngSha256:r.pngSha256,
      offsets,peak,pass:withinLimit,previous};
  });
  const peak=Math.max(...views.map(v=>v.peak));
  const report={pass,kitId,at:official.at,hour:12,near:false,views,peak,limit:.35,withinLimit:peak<=.35,
    method:'世界 X/Z，原点为落脚点，12×8 m 全区，24 点/m，投影取最近像素。亮度减去轴向 ±5 px 四邻均值，成对取 Pearson 相关。排除脚下和越界点。',
    strip:'首点 x∈[-4,-1]、z∈[2,4]。xStrip 沿 +X，zStrip 沿 −Z。样带与局部均为辅助定位，门槛只看双向全区 4 m 最大绝对值。'};
  write(passDir+'mill.json',report);
  return report;
}
const millColumns='轮次|朝向|间距 m|全区 X|全区 Z|样带 +X|样带 −Z';
const millRows=mill=>mill.views.flatMap(v=>[v.previous,v].flatMap((r,i)=>r.offsets.map(o=>[
  i?'第五轮':'第四轮',v.turn,o.m,...[o.x,o.z,o.xStrip,o.zStrip].map(s=>s.r.toFixed(6))])));
const millResult=m=>'双朝向全区 4 米绝对相关峰值为 '+m.peak.toFixed(4)+'，'+(m.withinLimit?'达到':'未达到')+' ≤0.35 的目标。';
function auxPhoto(id,title){
  const folder=id.startsWith('15-wings')?passDir:passDir+'first-views/';
  const src=folder+id;
  return frame(src+'.png',title,'<a class="number" href="'+src+'.json">'+id+' ↗</a>');
}
function marketReport(official,street,original){
  const view=(r,file)=>{
    const {at,hour,turn,pngSha256}=r;
    const {offsets,peak,withinLimit,previous}=r.metrics.market;
    assert.deepEqual([offsets[1].x,offsets[1].z],r.metrics.ground);
    assert.equal(hour,12);
    return {pass,at,hour,turn,pngSha256,file,offsets,peak,withinLimit,previous};
  };
  const views=[view(official,'shots/07-market.png'),view(street,passDir+'angles/07-market-street.png')];
  const reference=view(original,passDir+'first-views/07-market.png');
  assert.deepEqual([...views,reference].map(r=>[coords(r.at),r.turn]),[['28, 0, 6',1],['26, 0, 2',1],['26, 0, 0',0]]);
  const peak=Math.max(...views.map(r=>r.peak));
  const report={pass,kitId,views,reference,peak,limit:.35,withinLimit:peak<=.35,
    method:'世界坐标，以脚点为原点。12×8 m 平面按 24 点/m 采样，取投影最近像素 Rec.709 亮度减去上下左右 5 px 四邻均值。剔除离边不足 6 px 或同时满足 |x|<0.65、|z|<0.7 的点，两点都有效才计算 Pearson 相关。',
    regions:'全区 +X、+Z。车道 lane 取 z∈[-4,-2]，窄带 narrow 取 z∈[-4,-3]，两带均从 x∈[-6,6-m] 沿 +X 平移 m。以两处朝向 1 的 4 m 全区和两条样带绝对峰值判定，3.75、4.25 m 及原格仅作对照。'};
  write(passDir+'market.json',report);
  return report;
}
const marketColumns='机位|轮次|间距 m|全区 X|全区 Z|车道 +X|对数|窄带 +X|对数';
const marketRows=market=>market.views.flatMap((view,i)=>[view.previous,view].flatMap(r=>r.offsets.map(o=>[
  i?'沿街':'正式',r.pass,o.m.toFixed(2),o.x.r.toFixed(6),o.z.r.toFixed(6),o.lane.r.toFixed(6),o.lane.samples,o.narrow.r.toFixed(6),o.narrow.samples])));
const marketResult=m=>'两处机位在 4 米间距下的全区和车道样带最大绝对相关为 '+m.peak.toFixed(6)+'，'+(m.withinLimit?'符合':'超出')+' 0.35 的上限。';
const riverColumns='轮次|全帧均亮|暗部|河梯与船区均亮|暗部|船间均亮|暗部';
const riverRows=report=>report.rows.map(r=>[r.pass,...[r.full,r.center,r.boats].flatMap(o=>[o.luma.toFixed(5),pc(o.dark)])]);
async function publish(browser){
  const ui=read(join(out,'data/22-interface.json'));
  assert.equal(ui.pngSha256,digest(readFileSync(join(out,'shots/22-interface.png'))));
  assert.equal(ui.pass,pass);assert.equal(ui.kitId,kitId);
  assert.deepEqual([ui.quality,ui.dpr,ui.glError,ui.lost],['high',1,0,false]);
  const rows=readdirSync(join(out,'data')).filter(f=>f.endsWith('.json')&&f!=='22-interface.json').sort().map(f=>read(join(out,'data',f)));
  assert.equal(rows.length,70);
  const get=id=>{const row=rows.find(r=>r.id===id);assert.ok(row,id);return row};
  for(const [id,title,city,location,x,z,hour,turn=0,near=false,y=0] of shots){
    const r=get(id);
    assert.deepEqual([r.title,r.city,r.location,r.at.x,r.at.z,r.hour,r.turn,r.near,r.at.y],
      [title,city,location,x,z,hour,turn,near,y],'需要重拍 '+id);
  }
  for(const r of rows){
    assert.equal(r.pass,pass,r.id);
    assert.equal(r.ready.glError,0);assert.equal(r.ready.lost,false);
    checkFx(r.fx,r.id);
    if(!changedViews.includes(r.id)){
      const old=read(join(priorDir,'data',r.id+'.json'));
      checkPose(r,old);
    }
    assert.equal(r.kitId,kitId,r.id+' 使用了旧版套件');
    assert.equal(r.pngSha256,digest(readFileSync(join(out,'shots',r.id+'.png'))),r.id);
    assert.deepEqual([r.metrics.w,r.metrics.h],[1920,1080]);
  }
  for(const id of ['07-market','18-window']){
    assert.deepEqual(get(id).route,read(join(priorDir,'data',id+'.json')).route);
    assert.equal(get(id).near,false);
  }
  const wing=readAux('15-wings'),native=readAux('15-wings-native');
  for(const k of ['at','hour','turn','near','wide'])assert.deepEqual(native[k],wing[k]);
  assert.equal(native.inspection,undefined);
  assert.equal(wing.inspection.distanceScale,1);
  assert.equal(wing.camera.fov,27);
  assert.deepEqual(wing.camera.projection,native.camera.projection);
  const dy=wing.inspection.aim[1]-2.88;
  for(const [i,v] of native.camera.view.entries()){
    const expected=i<12?v:v-dy*native.camera.view[i-8];
    assert.ok(Math.abs(wing.camera.view[i]-expected)<1e-8,'磨翼图仅允许抬高');
  }
  readAux('18-window');
  const mill=millReport(get('15-mill'));
  const streetFile=passDir+'angles/07-market-street';
  const market=marketReport(get('07-market'),readAux('07-market',true),readAux('07-market'));
  const river=read(join(out,passDir,'river.json'));
  assert.equal(river.rows.at(-1).pngSha256,get('12-river').pngSha256);
  for(const r of river.rows)assert.equal(digest(readFileSync(join(out,r.file))),r.pngSha256);
  for(const k of ['20','21','21-north','22']){
    for(const i of k==='22'?'12345':k==='21-north'?'abcdef':'abcd')get(k+'-'+i);
  }
  for(const id of ['23-dark','24-stake','24-hand','24-creek','24-cross'])get(id);
  verifyAssets();
  for(let i=1;i<=25;i++)assert.ok(rows.some(r=>r.id.startsWith(String(i).padStart(2,'0')+'-')),'缺镜头 '+i);
  const pick=re=>rows.filter(r=>re.test(r.id));
  const receipts=read(join(out,'logs/silent.json'));
  const fx=read(join(out,'logs/fx-switch.json'));
  assert.ok(fx.passed&&fx.kitId===kitId&&fx.errors.length===0);
  const gaps=fx.rounds.flat().map(r=>r.cleared).filter(Boolean);
  assert.equal(gaps.length,11);
  for(const r of [...gaps,...fx.exits])assert.deepEqual([r.live,r.fxCount,r.fxShafts,r.glError],[0,0,0,0]);
  const gpuRows=steadyIds.map(get);
  const steady=gpuRows.map(stageReport);
  for(const r of gpuRows){
    const t=r.timing.steady;
    assert.equal(t.n,120);assert.equal(t.samples.length,t.n);assert.equal(t.warmup,30);
    assert.ok(t.samples.every(ms=>Number.isFinite(ms)&&ms>0));
    assert.equal(t.gpu,steady[0].gpu);assert.equal(t.block,r.block);assert.equal(t.foot,r.foot);
    for(const k of ['median','p95','min','max'])assert.equal(distribution(t.samples)[k],t[k]);
  }
  const steadySamples=gpuRows.flatMap(r=>r.timing.steady.samples);
  const under10=steadySamples.filter(ms=>ms<10).length;
  assert.equal(steadySamples.length,720);
  write('logs/gpu-steady.json',{pass,kitId,under10,gpu:steady[0].gpu,method:'EXT_disjoint_timer_query_webgl2',
    dpr:1,width:1920,height:1080,quality:'high',warmup:30,frames:120,units:'ms',labels,
    rows:gpuRows.map(r=>({id:r.id,at:r.at,hour:r.hour,sync:r.timing.samples,...r.timing.steady}))});
  const stats=rows.map(r=>({id:r.id,title:r.title,profile:r.profile,phase:r.phase,at:r.at,hour:r.hour,turn:r.turn??0,lighting:r.lighting,
    fxCount:r.fxCount,fxShafts:r.fxShafts,ms:r.timing.ms,samples:r.timing.samples,steady:steady.find(t=>t.id===r.id),
    calls:r.cost.calls,triangles:r.cost.triangles,...r.metrics,checks:checks(r)}));
  write('metrics.json',stats);
  const counts=Object.fromEntries(Object.keys(stats[0].checks).map(k=>[k,stats.filter(r=>!r.checks[k]).length]));
  const peak=field=>{const {id,[field]:value}=stats.reduce((a,b)=>a[field]>b[field]?a:b);return {id,value}};
  const maxima={calls:peak('calls'),triangles:peak('triangles')};
  const stat={kitId,pass,shots:rows.length,interfaces:1,auxiliary:['angles/07-market-street','15-wings','15-wings-native','first-views/07-market','first-views/15-mill','first-views/18-window'],
    changedViews,matchedPoses:rows.length-changedViews.length,under10,river:river.rows,
    market:{peak:market.peak,withinLimit:market.withinLimit,views:market.views.map(r=>r.offsets[1])},
    mill:{peak:mill.peak,withinLimit:mill.withinLimit,views:mill.views.map(r=>r.offsets[1])},models:expected.models,materials:expected.textures,exceededOrUnknown:counts,
    maxima,overTriangles:stats.filter(r=>!r.checks.triangles).map(r=>r.id),
    gpuMeasured:stats.filter(r=>r.ms!=null).length,webglErrors:rows.filter(r=>r.ready.glError||r.ready.lost).length,
    completeMatches:stats.filter(s=>Object.values(s.checks).every(Boolean)).length,
    byPhase:grouped(stats),bell:get('09-bell').metrics.bell,steady,sync:distribution(stats.map(s=>s.ms)),
    comparisons:comparisons(stats),fx:{exits:fx.exits.length,roundDelta:fx.roundDelta,exitVsSingle:fx.exitVsSingle}};
  write('summary.json',stat);
  const sheets=libraryPages(),clock=pick(/^06-(?!cathedral)/).sort((a,b)=>a.hour-b.hour);
  const auditRows=audit([]);
  const cuts=['03-gates','05-peak','15-mill','02-hall','21-c','24-hand','18-glass','08-forge'];
  const cover=`<section class="cover"><div><span class="eyebrow">SOUL PARADISE　/　HD-2D</span><h1>八城光影录</h1>
    <p>同一座广场，从清晨看到夜里。切换时刻，比较奥尔登广场上的阴影与灯火。</p>
    <div class="clock">${clock.map((r,i)=>`<button aria-pressed="${i===2}" data-src="shots/${r.id}.png" data-record="data/${r.id}.json" data-name="${r.title}　${time(r.hour)}">${['晨','昼','昏','夜'][i]}<time>${time(r.hour)}</time></button>`).join('')}</div></div>${photo(clock[2],true)}</section>
    <aside><strong>总管终验定版</strong>　${rows.length} 张 1920 × 1080 实景与 1 张模拟酒馆界面 · High · DPR 1 · P0/P1 清零，已签署定版放行。<a class="link" href="终验签字.md">终验签字 ↗</a>　<a class="link" href="audit-pass5.md">第五轮审计 ↗</a>　<a class="link" href="对比-投诉原址.html">查看三处原址对照 →</a></aside>
    <div class="routes">${cuts.map((id,i)=>`<a href="${pages[i+1]}.html"><img src="shots/${id}.png" alt="${get(id).title}"><b>${titles[i+1]} ↗</b></a>`).join('')}</div>
    <h2>第五轮复核</h2>
    <div class="jump"><a href="水岸.html#river">下河岸双船</a><a href="八城街景.html#market">鱼市双摊</a><a href="水岸.html#mill">北渠磨坊</a><a href="室内光影.html#window">教堂玫瑰窗</a><a href="楼梯与静默移动.html#north">港町北坡</a></div>
    <p>70 景均沿用第四轮机位。<a class="link" href="水岸.html#river">下河岸</a>河梯与船区暗部由 ${pc(river.rows[1].center.dark)} 变为 ${pc(river.rows[2].center.dark)}。<a class="link" href="八城街景.html#market">鱼市</a>${marketResult(market)}请结合原图检查船间水面、路面暗斑和篷下货台。</p>
    <p>从<a class="link" href="shots/05-peak.png">大社山巅</a>到<a class="link" href="shots/21-north-d.png">北坡回程</a>复看樱花，打开<a class="link" href="shots/17-moon.png">月之宿</a>检查人物脚下的干木板。留意<a class="link" href="野地.html">溪桥远岸</a>仍能辨认的折角。图录内点击照片后可用 ← / → 切换，按 Esc 返回。</p>
    <p>${counts.triangles} 帧超出三角形预算，${counts.luma} 帧均亮偏离目标区间，${counts.ms} 帧的三次重绘 GPU 中位数超标或未测得。磨坊北渠${millResult(mill)}<a class="link" href="水岸.html#mill">查看两向铺装和磨翼</a>。<a class="link" href="metrics.json">逐帧数据 ↗</a>　<a class="link" href="logs/pass5/status.txt">集成日志 ↗</a>　<a class="link" href="联验记录.md">联验记录 ↗</a></p>
    <h2>第五轮集成</h2><p>910 个挂点，问题数 0。规则包含 v3 回归 42 项，浏览器为同一批全量执行。<a class="link" href="logs/pack.json">本地卡包校验 ↗</a></p>${table('命令|退出码|用时|通过|总数',auditRows.map(r=>line([r.cmd,r.exit,r.duration,r.pass,r.tests])))}
    ${evidenceTables(stat,fx,rows)}
    <details><summary>全部机位与读数</summary>${scores(rows)}</details>`;
  const prior=readdirSync(join(root,'实机截图'));
  const compare=[['172701','第三桥 · 白帘桥','01-clock','A4','F1'],['172718','白帘静养院 · 门厅','02-hall','B2','F2'],
    ['173222','宵见 · 港町','03-gates','F3','A1']].map(([no,name,id,a,b])=>{
    const file=prior.find(f=>f.endsWith(no+'.png'));assert.ok(file);
    return `<h2>${name}</h2><div class="triptych">${frame('../../实机截图/'+file,'原图 · '+no)}${photo(get(id))}
      <div class="refs">${[a,b].map(ref=>frame('../M10.14/refs/'+ref+'.jpg','八方旅人 2 · '+ref)).join('')}</div></div>`;
  }).join('')+'<h2>补充机位</h2>'+gallery(['01-front','03-steps','03-shore'].map(get))+scores(pick(/^0[123]/));
  const outside=pick(/^(01|0[4-9]|1[01]|25)-/),water=pick(/^(03-shore|03-day|03-night|1[2-5]-)/);
  const interior=pick(/^(02|1[6789])-/),steps=pick(/^2[01]-/),silent=pick(/^22-/),wild=pick(/^2[34]-/);
  const north=read(join(out,'logs/north.json'));
  const walk=`<h2>白帘静养院 · 夹层</h2>${gallery(pick(/^20-/))}<h2>港町 · 鸟居石阶</h2>${gallery(pick(/^21-[abcd]$/))}
    <h2 id="north">港町北坡 · 原址往返</h2><p>从 [−5, 0, −24] 出发，按 W 经 1.5 米平台登上 3.3 米高台，再按 S 原路返回。往返各核对 ${north.path.length} 个路径节点。最后从街面直接点选上层。<a class="link" href="logs/north.json">逐步记录 ↗</a></p>${gallery(pick(/^21-north-/))}
    <h2>脚点与接触影</h2><p>按 3D 相机投影点击踏面，再逐次按 W 登顶、S 下行。偏差按各自的世界高度减落脚高程后取绝对值，限值为 0.03 m。点击编号可查看每次动作与完整路径。</p>
    ${table('镜头|落脚 x, y, z|脚点 y|接触影 y|脚点偏差|接触影偏差',steps.map(r=>'<tr><td>'+key(r)+'</td><td>'+r.foot+'</td>'+
      [r.camera.foot,r.camera.shadow,r.delta.foot,r.delta.shadow].map(v=>'<td>'+v.toFixed(3)+'</td>').join('')+'</tr>'))}
    <h2>同街区连走五步</h2>
    <p>实装 st/bridge.js 接入模拟酒馆。每次移动只更新修订号，消息尾部、钩子和地图回执逐项比较。换街时合并一条动作，原聊天行数保持不变。<a href="logs/silent.json" class="link">查看完整记录 ↗</a></p>
    ${table('动作|修订号|坐标 x, y, z|钩子数|_map 长度|聊天条数|反馈|账本新增落脚提示',[...receipts.history,receipts.next].map((s,i)=>line([
      !i?'进城':i===6?'换街':i+' · '+s.key.toUpperCase(),s.rev,coords(s.at),s.hooks.length,s.map.length,s.chat,s.feedback||'空',/走到.*的落脚处/.test(s.account)?'有':'无'])))}
    <h3>酒馆地图与移动实拍</h3><div class="grid">${frame('shots/22-interface.png','模拟酒馆 · 移动前的界面 '+receipts.version,key(ui))}${silent.map(r=>photo(r)).join('')}</div>${scores([...steps,...silent])}`;
  const order=['23-dark','24-stake','24-hand','24-creek','24-cross'];
  wild.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
  const views=gallery(wild)+table('场景|可选格|未公开格¹|视场角|植被岩石实例|水面|湿润|积雪|桩灯半径 / 光池',wild.map(r=>{
    const a=r.wild.active.find(a=>a.kind==='stake'),w=r.wild;
    return line([r.title,w.targets.length,r.hidden,w.fov+'°',Object.values(w.nature).reduce((a,b)=>a+b,0),w.waterMeshes,w.wetness,w.snowCover,a?a.radius+' / '+a.pool:'—']);
  }))+`<p>¹ 同一地点以开提灯时的公开格为基准。每帧对照规则返回的格子与实际可选目标，逐项一致。仅桩灯时未公开的格子仍隐藏。<a class="link" href="logs/release-wild.json">离场记录 ↗</a></p>`+scores(wild);
  const all=[
    page(0,'','',cover),
    page(1,'三处原址对照','按原图可辨认的地标和朝向复拍。新版透视、视场与旧正交镜头不同，无法像素级重合。右栏参考图仅在本地引用。',compare),
    page(2,'八城街景','从雾桥、纸灯坂到雪井。09-bell 和 09-frame 分别为游戏内地面和俯瞰视角。09-gantry 为'+gantryTitle+'。阿什港双摊沿街取景，红白与青白两顶篷分列街道两侧。',
      gallery(outside)+'<details id="market" open><summary>阿什港 · 鱼市原格复核</summary><p>同为正午。左图检查原格近檐和旅人周围的路面，右图沿主街望向双摊。上方正式图在 [28, 0, 6]，朝向 1。留意青白篷下的银鱼、红白篷下的蟹盘与街心铺石。</p><div class="grid">'+
      auxPhoto('07-market','原格 [26, 0] · 朝向 0')+frame(streetFile+'.png','沿街 [26, 2] · 朝向 1','<a class="number" href="'+streetFile+'.json">沿街读数 ↗</a>')+
      '</div><p>'+marketResult(market)+'正式图和沿街图均沿 +X 比较车道，首点 z 取 [−4, −2]，窄带为 [−4, −3]。邻档仅供对照。<a class="link" href="logs/pass5/market.json">样带与原片数据 ↗</a></p>'+
      table(marketColumns,marketRows(market).map(line))+'</details>'+scores(outside)),
    page(3,'水岸','沿河港、温泉、海堤与运河检查水线、泡沫、倒影和铺装衔接。',gallery(water)+
      '<details id="river" open><summary>布莱克韦尔 · 下河岸近檐</summary><p>17 时，脚点 [−16, 0, −8]，朝向 0。观察双船之间的水面、梯口、两侧灯光和旅人脚下的路面。三轮均采用相同的观察与投影矩阵。</p><div class="grid">'+
      frame(river.rows[1].file,'第四轮 · 近檐遮挡')+frame(river.rows[2].file,'第五轮 · 同位复拍',key(get('12-river')))+'</div>'+
      '<p>按 Rec.709 计算全帧和两个矩形内的均亮及暗部占比，暗部亮度低于 0.04。<a class="link" href="'+river.rows[0].file+'">第三轮原图 ↗</a>　<a class="link" href="logs/pass5/river.json">区域与像素数 ↗</a></p>'+
      table(riverColumns,riverRows(river).map(line))+'</details>'+
      '<details id="mill" open><summary>北渠磨坊 · 铺地、船舱与磨翼</summary><p>两张取自同一脚点 [−8, 0, −22]，正午、标准机距。朝向 1 为正式读数，朝向 0 在上轮对照机位复拍。'+millResult(mill)+'</p><div class="grid">'+
      auxPhoto('15-mill','风磨北渠 · 朝向 0')+photo(get('15-mill'))+'</div>'+
      '<p>全区为脚边 12 × 8 米。样带首点相对脚点 x ∈ [−4, −1]，z ∈ [2, 4]。表中为亮度细节的相关系数，样带用来定位重复纹理。<a class="link" href="logs/pass5/mill.json">原图摘要与样本数 ↗</a></p>'+
      table(millColumns,millRows(mill).map(line))+'<h3>磨翼辅助视角</h3><p>脚点 ['+coords(wing.at)+']。左图为原生视角，右图将瞄点和相机同步上移 '+dy.toFixed(2)+' 米，保持标准机距、27° 视场和原俯角。两图均不计入 70 景及铺地复算。</p><div class="grid">'+auxPhoto('15-wings-native',native.title)+auxPhoto('15-wings',wing.title)+'</div>'+'</details>'+scores(water)),
    page(4,'室内光影','从白帘门厅到铸枪厂。并列查看窗光、吊灯、夹层阴影与家具。',gallery(interior)+
      '<details id="window" open><summary>玫瑰窗 · 原格与夹层</summary><p>左图在原格 [−3, 0, −6] 核对左柱和人物头顶的上栏。右图沿楼梯到达夹层 [−2, 3, −5]，同一时刻和朝向，圆窗外圈、木栏、主角与楼下祭坛同时入画。</p><div class="grid">'+
      auxPhoto('18-window','原格 [−3, −6] · 正午')+photo(get('18-window'))+'</div></details><h2>广场的四个时刻</h2>'+gallery(clock)+scores([...interior,...clock])),
    page(5,'楼梯与静默移动','使用游戏内鼠标与按键操作。每张图对应一次真实落脚，动作记录来自临时测试存档。',walk),
    page(6,'永夜里的灯','同一处野地先后点亮桩灯与提灯，比较光池范围和规则允许观察的区域。',views),...sheets];
  write('gallery.css',css);write('gallery.js','('+interactions.toString()+')();');
  pages.forEach((f,i)=>write(f+'.html',all[i]));
  for(const [alias,destination] of Object.entries(aliases))write(alias+'.html',all[pages.indexOf(destination)]);
  await verify(browser);
  audit();
}
async function verify(browser){
  const context=await browser.newContext({viewport:{width:1440,height:960},offline:true});
  const reports=[],linked=new Set(),records=new Set();
  try{
    for(const name of [...pages,...Object.keys(aliases)]){
      const page=await context.newPage();listen(page);
      const url=pathToFileURL(join(out,name+'.html')).href;
      page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())});
      page.on('requestfailed',req=>errors.push([req.url(),req.failure()]));
      await page.goto(url);
      const links=await page.evaluate(async()=>{
        const images=[...document.images].filter(e=>e.hasAttribute('src'));
        for(const img of images){
          img.loading='eager';await img.decode();
          if(!img.naturalWidth||!img.naturalHeight)throw Error('断图 '+img.src);
          if(img.src.includes('/shots/')&&(img.naturalWidth!==1920||img.naturalHeight!==1080))throw Error('尺寸不符 '+img.src);
        }
        const hrefs=[...document.querySelectorAll('a[href],link[href],script[src]')].map(a=>a.href||a.src);
        for(const a of document.querySelectorAll('a[href^="#"]'))if(!document.getElementById(a.hash.slice(1)))throw Error(a.href);
        for(const btn of document.querySelectorAll('[data-record]')){
          hrefs.push(new URL(btn.dataset.record,location.href).href,new URL(btn.dataset.src,location.href).href);
        }
        return {hrefs,images:images.length};
      });
      for(const ref of links.hrefs){
        assert.ok(ref.startsWith('file:')&&existsSync(fileURLToPath(ref)),ref);
        const {hash}=new URL(ref);
        if(hash)assert.ok(readFileSync(fileURLToPath(ref),'utf8').includes('id="'+decodeURIComponent(hash.slice(1))+'"'),ref);
        if(ref.includes('/shots/'))linked.add(ref.split('/').at(-1));
        if(ref.includes('/data/'))records.add(ref.split('/').at(-1));
      }
      if(name==='index'){
        for(const moment of ['dawn','day','dusk','night']){
          await page.locator('.clock button[data-src$="'+moment+'.png"]').click();
          assert.equal(await page.locator('.cover img').getAttribute('src'),'shots/06-'+moment+'.png');
          assert.equal(await page.locator('.cover figcaption a').getAttribute('href'),'data/06-'+moment+'.json');
          assert.equal(await page.locator('.cover figcaption a').textContent(),'06-'+moment+' ↗');
          await page.locator('.cover img').evaluate(e=>e.decode());
        }
        await page.locator('.cover .photo').click();await page.locator('dialog[open]').waitFor();
        await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');
        assert.equal(await page.locator('dialog[open]').count(),0);
      }
      if(name==='八城街景'||name==='cities-outdoor'){
        const gantry=page.locator('[href="shots/09-gantry.png"]');
        assert.ok((await page.locator('main>p').first().innerText()).includes(gantryTitle));
        assert.ok((await gantry.locator('..').locator('figcaption span').innerText()).includes(gantryTitle));
        await gantry.click();await page.locator('dialog[open]').waitFor();
        assert.ok((await page.locator('dialog span').innerText()).includes(gantryTitle));
        await page.keyboard.press('Escape');
      }
      if(name==='水岸'){
        const wings=page.locator('[href="'+passDir+'15-wings.png"]');
        const caption='标准机距抬高检查，仅供核验';
        assert.ok((await wings.locator('img').getAttribute('alt')).includes(caption));
        await wings.click();await page.locator('dialog[open]').waitFor();
        assert.ok((await page.locator('dialog span').innerText()).includes(caption));
        await page.keyboard.press('Escape');
      }
      if(name==='模型库'||name==='贴图库'){
        await page.locator('#find').fill(name==='模型库'?'spire':'stone');
        assert.ok(await page.locator('section[data-key]:visible').count());
        await page.locator('#find').fill('');
      }
      const overflow={};
      await page.evaluate(()=>document.querySelectorAll('details').forEach(e=>e.open=true));
      for(const width of [1440,390]){
        await page.setViewportSize({width,height:920});
        const extra=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
          document.querySelector('nav').scrollWidth-document.querySelector('nav').clientWidth));
        assert.equal(extra,0,JSON.stringify({name,width,extra}));
        overflow[width]=extra;
      }
      reports.push({pass,consoleErrors:errors.length,name,images:links.images,links:links.hrefs.length,overflow,brokenImages:0,brokenLinks:0,protocol:'file:',offline:true});
      await page.close();
    }
    assert.deepEqual([...records].sort(),readdirSync(join(out,'data')).filter(f=>f.endsWith('.json')).sort());
    assert.deepEqual([...linked].sort(),readdirSync(join(out,'shots')).filter(f=>f.endsWith('.png')).sort());
    for(const [name,target] of Object.entries(aliases))assert.equal(digest(readFileSync(join(out,name+'.html'))),digest(readFileSync(join(out,target+'.html'))));
    assert.equal(reports.length,12);
    assert.deepEqual(errors,[]);
    write('logs/offline.json',reports);
    console.log('OFFLINE',reports.length,'pages',reports.reduce((s,r)=>s+r.images,0),'images',errors.length,'errors');
  }finally{await context.close()}
}



// 只读核验构建产物。模拟宿主仅在内存中响应本地 fixed，不连接真实酒馆或任何外站。
async function checkPack(browser){
  const {origin,base,installCard,card}=await import('../st/test/host.mjs');
  const fixed=join(root,'fixed'),index=read(join(fixed,'manifest.json'));
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  const cardBytes=readFileSync(join(root,'release/st/Soul-Paradise.png'));
  assert.equal(card.data.character_version,index.version);
  const data=readFileSync(join(fixed,'map.bin')),zip=unzipSync(data);
  const js=Buffer.from(zip['map/app.js']);
  const markers=['city-window-v8','canopyMode','silverCatch','rockCrab'];
  for(const marker of markers)assert.ok(js.includes(marker),marker);
  const prior=read(join(out,'logs/pass4/pack.json'));
  assert.notEqual(digest(data),prior.mapSha256);
  assert.notEqual(digest(cardBytes),prior.cardSha256);
  assert.equal(Object.keys(index.files).length,21);
  const rawEntries=Object.keys(zip).length;
  let total=0;
  for(const [name,entry] of Object.entries(index.files)){
    const bytes=readFileSync(join(fixed,name));
    total+=bytes.length;
    assert.equal(bytes.length,entry.bytes);assert.equal(digest(bytes),entry.sha256);
    if(entry.target)zip[entry.target]=bytes;
  }
  const natureFiles={'tree.sakura.glb':treeSha,'manifest.json':natureSha};
  for(const [file,hash] of Object.entries(natureFiles)){
    const entry=zip['map/scene-assets/models/nature/'+file];
    assert.equal(digest(entry),hash,file);
  }
  const bundled=Object.keys(zip);
  assert.deepEqual(bundled.filter(path=>/实机截图|M10\.14|HD2D-预览|\/refs\//i.test(path)),[]);
  const files=bundled.filter(name=>/^map\/scene-assets\/(models|textures)\//.test(name));
  let models=0,png=0,manifests=0;
  for(const file of files){
    const path=file.slice('map/scene-assets/'.length);
    const raw=readFileSync(join(asset,path));
    assert.equal(digest(zip[file]),digest(raw),file);
    if(path.endsWith('.glb'))models++;
    if(path.endsWith('.png'))png++;
    if(path.endsWith('/manifest.json'))manifests++;
  }
  assert.equal(models,expected.models);assert.equal(png,176);assert.equal(manifests,5);
  const context=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'});
  const http=[],unknown=[],warnings=[];
  try{
    await context.route(/^https?:/,r=>{unknown.push(r.request().url());return r.abort()});
    const p=await context.newPage();
    listen(p);
    p.on('console',m=>{if(m.type()==='warning')warnings.push(m.text().slice(0,160))});
    p.on('response',r=>{if(/^https?:/.test(r.url())){
      http.push(r.status());
      if(r.url()!==origin&&!r.url().startsWith(base))unknown.push(r.url());
    }});
    await installCard(p,{title:'画面联验'});
    await p.click('#soul-world-open');
    const m=p.frameLocator('#soul-world');
    await m.locator('[data-origin=yoimi]').waitFor();
    const frame=await (await p.$('#soul-world')).contentFrame();
    // 卡内 JS 已打成一个模块，没有可导入的 kitRevision。在开局前旁听位图解码与实际上传。
    await frame.evaluate(()=>{
      const decoded=new WeakSet(),uploaded=new WeakSet();
      const counts=window.kitCounts={decoded:0,uploaded:0};
      const bitmap=window.createImageBitmap;
      window.createImageBitmap=async function(...args){
        const image=await bitmap.apply(this,args);
        if(args[0] instanceof Blob&&args[0].type==='image/png'){decoded.add(image);counts.decoded++}
        return image;
      };
      const gl=WebGL2RenderingContext.prototype,submit=gl.texSubImage2D;
      gl.texSubImage2D=function(...args){
        const value=submit.apply(this,args),image=args.at(-1);
        if(decoded.has(image)&&!uploaded.has(image)){uploaded.add(image);counts.uploaded++}
        return value;
      };
    });
    await m.locator('[data-origin=yoimi]').click();
    await m.locator('.arrival-form button[type=submit]').click();
    const cv=m.locator('#cityView[data-block="yoimi.d.harbor_town"][data-hd2d="high"]');
    await cv.waitFor();
    // 等地图材质上传完毕，不能把刚进入时的回退几何当作精模。
    await frame.waitForFunction(n=>window.kitCounts.decoded>=n&&window.kitCounts.uploaded>0&&
      JSON.parse(document.querySelector('#cityView').dataset.artCost).textures>60,png);
    const scene=await cv.evaluate(el=>({block:el.dataset.block,quality:el.dataset.hd2d,cost:JSON.parse(el.dataset.artCost),
      bitmaps:window.kitCounts,glError:el.getContext('webgl2').getError()}));
    assert.equal(scene.glError,0);
    const screenshot=await p.screenshot({path:join(out,'logs/card.png')});
    writeFileSync(join(out,passDir,'card.png'),screenshot);
    await p.locator('#soul-world-open').click();
    await p.locator('#soul-world').waitFor({state:'detached'});
    const report={pass,kitId,rawEntries,appSha256:digest(js),markers,natureFiles,manifestSha256:digest(readFileSync(join(fixed,'manifest.json'))),version:index.version,cardBytes:cardBytes.length,cardSha256:digest(cardBytes),mapBytes:data.length,
      mapSha256:digest(data),fixedResources:Object.keys(index.files).length,total,entries:bundled.length,
      models,png,manifests,scene,http,unknown,warnings,errors};
    write('logs/pack.json',report);
    console.log('PACK',JSON.stringify(report));
    assert.equal(http.length,Object.keys(index.files).length+1);
    assert.ok(http.every(code=>code===200));
    assert.deepEqual(unknown,[]);assert.deepEqual(warnings,[]);assert.deepEqual(errors,[]);
  }finally{await context.close()}
}



function audit(offline=read(join(out,'logs/offline.json'))){
  const log=join(out,'logs');
  const get=f=>readFileSync(join(log,f),'utf8').replaceAll('\r','');
  const status=get(pass+'/status.txt').trim().split('\n').map(s=>s.split(' | '));
  const rows=status.flatMap(([key,cmd],i)=>{
    if(cmd.startsWith('exit=')||!/^(0[1-7]-|retry-)/.test(key))return [];
    const [end,exit,duration]=status[i+1]??[];
    assert.ok(key===end&&exit.startsWith('exit='),key+' 尚未完成');
    const file=pass+'/'+key+'.log',body=get(file);
    const count=k=>{
      const all=[...body.matchAll(new RegExp('^ℹ '+k+' (\\d+)','gm'))];
      return all.length?all.reduce((n,m)=>n+Number(m[1]),0):'—';
    };
    return {key,file,cmd,exit:parseInt(exit.slice(5)),duration,tests:count('tests'),pass:count('pass'),fail:count('fail')};
  });
  assert.deepEqual(rows.map(r=>r.key),['01-typecheck','02-hooks','03-test','05-ui','06-build','07-st']);
  for(const r of rows){
    assert.equal(r.exit,0,r.cmd);
    assert.doesNotMatch(get(r.file),/^ℹ (cancelled|skipped|todo) [1-9]/m);
  }
  const hooks=get(pass+'/02-hooks.log');
  assert.match(hooks,/"hooks":910\b/);assert.match(hooks,/问题数 0/);
  const rules=get(pass+'/03-test.log');
  const v3=rules.slice(rules.indexOf('✔ R9-3 纯酒馆'),rules.indexOf('\n',rules.indexOf('✔ R17 纯酒馆省略 to 奥尔登'))).match(/^✔ /gm)?.length;
  assert.equal(v3,42);
  for(const marker of ['月之宿晚八点女侍','宵见各浴室池槽','宵见汤宿、町汤和住宅'])assert.ok(rules.includes('✔ '+marker),marker);
  for(const [i,n] of [[2,576],[3,240],[5,5]])assert.deepEqual([rows[i].tests,rows[i].pass,rows[i].fail],[n,n,0]);
  for(const {file,Hash} of read(join(log,pass,'protected.json')))assert.equal(digest(readFileSync(join(out,file))),Hash.toLowerCase(),file);
  write('logs/status.txt',rows.map(r=>[pass+'/'+r.key,r.cmd,'exit='+r.exit,r.duration].join(' | ')).join('\n')+'\n');
  const browserRows=rows.filter(r=>r.cmd.includes('test:ui')||r.cmd.includes('v2-blocks')||r.cmd.includes('v2-render')||r.cmd.includes('v2-scene'));
  const runs=browserRows.map(r=>{
    const lines=get(r.file).split('\n');
    const entries=tag=>lines.filter(l=>l.startsWith(tag+' ')).map(l=>JSON.parse(l.slice(tag.length+1)));
    const frames=entries('ART'),releases=entries('RELEASE');
    const failures=[...new Set(lines.filter(l=>l.startsWith('✖ ')&&l.includes('ms)')))];
    const calls=frames.map(f=>f.calls),triangles=frames.map(f=>f.triangles);
    return {key:r.key,exit:r.exit,census:entries('CENSUS'),failures,frames,releases,live:releases.reduce((s,r)=>s+r.live,0),
      disposed:releases.reduce((s,r)=>s+r.disposed,0),maxCalls:Math.max(0,...calls),maxTriangles:Math.max(0,...triangles)};
  });
  write('logs/browser.json',runs);
  assert.equal(runs.length,1);
  assert.ok(runs[0].frames.length&&runs[0].releases.length);
  assert.equal(runs[0].live,0);assert.deepEqual(runs[0].failures,[]);
  for(const r of runs[0].releases)assert.equal(r.live,0);
  const releases=['city','wild','20','21','21-north','silent','first','wings','street'].map(tag=>read(join(log,pass,'release-'+tag+'.json')));
  for(const r of releases){
    assert.equal(r.kitId,kitId);assert.equal(r.pass,pass);checkFx(r,r.tag);
    assert.equal(r.fxCount,0);assert.equal(r.fxShafts,0);assert.equal(r.glError,0);
    assert.equal(r.live,0);assert.equal(r.created,r.closed);
    for(const k of ['bad','early','orphan','duplicates'])assert.deepEqual(r[k],[]);
  }
  const stat=read(join(out,'summary.json')),archive=existsSync(join(log,'pack.json'))?read(join(log,'pack.json')):null;
  const rcpt=read(join(log,'silent.json'));
  const stats=read(join(out,'metrics.json'));
  const samples=stats.map(s=>read(join(out,'data',s.id+'.json')));
  const stair=samples.filter(s=>/^2[01]-/.test(s.id));
  assert.ok(archive?.pass===pass&&archive.http.length&&archive.http.every(s=>s===200)&&archive.unknown.length===0&&!archive.errors.length);
  assert.equal(archive.cardSha256,digest(readFileSync(join(root,'release/st/Soul-Paradise.png'))));
  assert.equal(archive.mapSha256,digest(readFileSync(join(root,'fixed/map.bin'))));
  for(const name of ['fx','pack','city','wild','walk','street','first','wings'])assert.deepEqual(read(join(log,pass,name+'-console.json')),[]);
  assert.deepEqual(read(join(log,'fx-switch.json')),read(join(log,'fx-clean.json')));
  const fx=read(join(log,'fx-switch.json')),end=fx.exits.at(-1);
  const bell=read(join(log,pass,'bell.json'));
  const river=read(join(log,pass,'river.json'));
  const market=read(join(log,pass,'market.json'));
  const md=(values)=>'| '+values.join(' | ')+' |';
  const motion=read(join(log,'north.json'));
  const phases=stat.byPhase;
  const mill=read(join(log,pass,'mill.json'));
  const maxSteady=Math.max(...stat.steady.map(r=>r.max));
  const first=rcpt.history[0],last=rcpt.history.at(-1);
  const step=field=>Math.max(...stair.map(s=>s.delta[field])).toFixed(3);
  const result=`# Soul Paradise · 第五轮集中联验记录

本版已通过第五轮独立审计（[audit-pass5.md](audit-pass5.md)）并经总管 M 逐张亲验签署定版（[终验签字.md](终验签字.md)）。[打开离线图录](index.html) · [逐帧量化结果](metrics.json) · [命令原始退出码](logs/status.txt)

## 命令与退出码

浏览器在同一次完整运行中通过 ${browserRows[0].pass} / ${browserRows[0].tests}，未并入单项复测。规则套件包含 v3-regression 的 ${v3} 项。构建与实拍的顺序和用时见 [pass5 记录](logs/pass5/status.txt)。

| 顺序 | 命令 | 退出码 | 用时 | 总数 | 通过 | 失败 |
|---|---|---:|---:|---:|---:|---:|
${rows.map(r=>'| ['+r.key+'](logs/'+r.file+') | '+r.cmd+' | '+r.exit+' | '+r.duration+' | '+r.tests+' | '+r.pass+' | '+r.fail+' |').join('\n')}

挂点检查覆盖 69 个图元、46 种基础材质、八城 910 个挂点，问题数 0。见 [02-hooks](logs/pass5/02-hooks.log)。内存、角色、重复释放、孤立资源及控制台断言均原样保留。[首轮](logs/pass1/status.txt) 与 [第二轮](logs/pass2/status.txt) 单独存档。

| 浏览器批次 | ART 帧数 | 调用峰值 | 三角形峰值 | RELEASE 次数 | 释放数 | 残留合计 |
|---|---:|---:|---:|---:|---:|---:|
${runs.map(r=>'| '+[r.key,r.frames.length,r.maxCalls,r.maxTriangles,r.releases.length,r.disposed,r.live].join(' | ')+' |').join('\n')}

浏览器记录按执行批次统计，重复进入同一地点仍计为不同帧。详见 [browser.json](logs/browser.json)。

六条集成命令均一次通过。测试日志中旧版专名按要求替换为占位文本。[日志摘要](logs/pass5/log-digests.jsonl) 记录逐行统一换行后的原始摘要、替换数量和保存摘要。游戏与测试源码未由本轮采集改动。四份历史审计和前四轮日志已逐项核对，见[历史摘要](logs/pass5/protected.json)。[第四轮原图和读数](logs/pass5/previous/)在复拍前完整保存。

## 单开与跨景清场

每格为特效子项数 / 光柱网格数。按下列顺序在同一页走两圈，另用六个独立页面对照。除读取画布诊断，还比对实际 Group 子项与光柱标识，逐件监听移除、几何体和材质释放。内存列是 renderer.info.memory 中的几何体 / 纹理对象数。

| 地点 | 单开 | 第一圈 | 第二圈 | 单开内存 | 第一圈内存 | 第二圈内存 | 旧束残留 |
|---|---:|---:|---:|---:|---:|---:|---:|
${fx.single.map((r,i)=>md([r.id+' '+r.location+' '+time(r.hour),pair(r),...fx.rounds.map(a=>pair(a[i])),memory(r),...fx.rounds.map(a=>memory(a[i])),fx.rounds.reduce((s,a)=>s+a[i].retained.length,0)])).join('\n')}

| 退回平面图 | 子项 / 束 | 主树创建 / 关闭 | live | 已释放 / 曾建光柱 | 几何 / 纹理 | WebGL 错误 |
|---|---:|---:|---:|---:|---:|---:|
${fx.exits.map(r=>md([r.tag,pair(r),r.created+' / '+r.closed,r.live,r.disposed+' / '+r.observed,memory(r),r.glError])).join('\n')}

两圈连切期间还在旧城暂停、新城尚未挂载时同步取样 ${fx.rounds.flat().filter(s=>s.cleared).length} 次。每次主树 live、特效子项和光柱均为 0。间隙的几何体 / 纹理计数组合为 ${[...new Set(fx.rounds.flat().filter(s=>s.cleared).map(s=>memory(s.cleared)))].join('、')}。

连切退出较单开最后一站退出的几何体差为 ${fx.exitVsSingle.geometries}，纹理差为 ${fx.exitVsSingle.textures}。退到平面图仍保留渲染器与公用资源。该计数不测量驱动显存字节。控制台错误 ${fx.errors.length}，末次退出资源持有者 ${end.holders.length}。[逐站与退出](logs/fx-switch.json) · [清场副本](logs/fx-clean.json)

## GPU 稳态与分段

设备为 ${stat.steady[0].gpu}。画面为 1920×1080、DPR 1、High，固定时刻与相机，减少动态。使用 EXT_disjoint_timer_query_webgl2 计时，单位为毫秒。三次同步重绘口径保持不变，${stat.sync.n} 个镜头的中位数再取中位为 ${fmt(stat.sync.median)}，P95 为 ${fmt(stat.sync.p95)}。另预热 30 帧，在连续 120 个动画帧各提交一次重绘及一次 GPU 查询，批次结束后读取。P95 使用近秩法。不含浏览器合成和屏幕显示耗时。

| 镜头 | 三次重绘中位 | 样本数 | 稳态中位 | P95 | 最小 | 最大 |
|---|---:|---:|---:|---:|---:|---:|
${stat.steady.map(r=>md([r.id,fmt(stats.find(s=>s.id===r.id).ms),r.n,...[r.median,r.p95,r.min,r.max].map(fmt)])).join('\n')}

六站合计 ${stat.steady.reduce((s,r)=>s+r.n,0)} 个稳态查询，${stat.under10} 个低于 10 ms，最大 ${maxSteady.toFixed(6)} ms，${maxSteady<10?'全部低于 10 ms':'存在达到或超过 10 ms 的样本'}。该结果只覆盖这六个机位。

另开 30 帧按渲染目标切换分段计时，每格为中位 / P95。主景含阴影，水面包含后续线性深度更新，雾与特效含额外灯池。缺少该通道时留空。分段标记有额外开销，分位数不能直接相加。[逐帧原始 GPU 查询](logs/gpu-steady.json)

${md(['镜头',...Object.values(labels)])}
|---|---:|---:|---:|---:|---:|---:|
${stat.steady.map(r=>md([r.id,...stageValues(r)])).join('\n')}

## 下河岸与鱼市

### 12-river 近檐

脚点 [−16, 0, −8]，17 时，朝向 0。三轮观察与投影矩阵逐项相等。使用 PNG 原像素的 Rec.709 亮度，暗部为 Y < 0.04。全帧、河梯与船区 x[600,1400) y[200,850)、船间 x[1080,1150) y[291,348) 均以左上角为原点，不含右、下边界。

${md(riverColumns.split('|'))}
|---|---:|---:|---:|---:|---:|---:|
${riverRows(river).map(md).join('\n')}

[第三轮](logs/pass4/previous/12-river.png) · [第四轮](logs/pass5/previous/shots/12-river.png) · [第五轮](shots/12-river.png) · [像素计数和原图摘要](logs/pass5/river.json)。请核对双船、船间水面、梯口、灯池与旅人脚下路面。

### 07-market 双向样本和车道

正午，朝向 1。[正式图](shots/07-market.png)在 [28, 0, 6]，[沿街图](logs/pass5/angles/07-market-street.png)在 [26, 0, 2]。第四轮[正式图](logs/pass5/previous/shots/07-market.png)和[沿街图](logs/pass4/angles/07-market-street.png)均从原图复算。

${market.method}${market.regions}

${md(marketColumns.split('|'))}
|---|---|---:|---:|---:|---:|---:|---:|---:|
${marketRows(market).map(md).join('\n')}

${marketResult(market)}[样本数与原图摘要](logs/pass5/market.json)。另保留[原格](logs/pass5/first-views/07-market.png) [26, 0, 0] 朝向 0。检查近檐、路石暗斑、青白篷下银鱼和红白篷下蟹盘时，以[两处朝向 1 和原格](八城街景.html#market)并列复审。

## 裂钟广场与展示取景

09-bell 仍为正午 [-16, 0, -8]。按该帧的相机矩阵将 12×8 米水平面投到 PNG，计算两处亮度细节的 Pearson 相关，跳过人物脚下。横向取脚点前后 1 米，纵向取脚点左右 1 米，另列纵向样本对中点在前后 1 米内的结果。4 米间距的绝对相关最大值为 ${bell.after.peak.toFixed(4)}，目标 ≤0.35，${bell.after.pass?'达到':'未达到'}。邻近间距仅供比较。[原图复算与逐组样本数](logs/pass5/bell.json)

| 边界 | 间距 | 全区横向 | 全区纵向 | 局部横向 | 局部纵向 | 纵向中点 |
|---|---:|---:|---:|---:|---:|---:|
${['before','after'].flatMap((key,i)=>bell[key].offsets.map(o=>md([i?'第五轮':'第四轮',o.m,...(o.m===4?bell[key].ground.map(g=>g.r.toFixed(4)):['—','—']),...[o.x,o.z,o.zMid].map(g=>g.r.toFixed(4))]))).join('\n')}

### 风磨北渠双朝向

两张均为正午 [−8, 0, −22]，标准距离，沿用上轮两组矩阵。用同一套投影复算第四轮与第五轮各两张原片。取最近像素亮度减去上下左右相距 5 px 的平均值，每米 24 点，按世界 X 和 Z 轴成对比较。${millResult(mill)}

${md(millColumns.split('|'))}
|---|---:|---:|---:|---:|---:|---:|
${millRows(mill).map(md).join('\n')}

[第 0 向](logs/pass5/first-views/15-mill.png) · [第 1 向](shots/15-mill.png) · [原图复算](logs/pass5/mill.json) · [磨翼辅助图](logs/pass5/15-wings.png)。样带首点相对脚点 x ∈ [−4, −1]，z ∈ [2, 4]，平移 +X 方向 3577 对，另列 −Z 方向。样带仅作问题定位，不改变双轴全区判定。[风磨前庭原生街景](logs/pass5/15-wings-native.png)的翼端超出上沿。[水岸](水岸.html#mill)并列保留该图与同格辅助图。辅助图仅将相机和瞄点同时上移 ${(readAux('15-wings').inspection.aim[1]-2.88).toFixed(2)} 米，保持标准机距、27° 视场与原俯角。两图均不计入 70 景及铺地复算。

### 镜头与原格

所有主城固定脚点均用 cityPath 从本地入口核对。70 景和 6 张辅助图逐一核对第四轮的脚点、时刻、转向、远近、俯瞰状态、检查机位参数及观察和投影矩阵，没有换格、转向或改变机距。模拟宿主界面单独核对落点、时刻和版本。教堂保留[原格](logs/pass5/first-views/18-window.png)和[夹层](shots/18-window.png)。

09-gantry 为${gantryTitle}。瞄点为 [−14, 4.7, −12]，视场与角度不变。可操作的地面和俯瞰视角另见 09-bell 与 09-frame。

[大社](shots/05-peak.png)和[北坡回程](shots/21-north-d.png)复核五瓣花簇。[月之宿](shots/17-moon.png)原位 20 时，宫泽莲的落脚点为 [3, 0, 1]。茶屋与钟塔另核对居民编号及坐标。[教堂](室内光影.html#window)与[北坡平台](shots/21-north-b.png)复核上栏和柱边，[双桥](shots/24-cross.png)与[溪桥](shots/24-creek.png)复核远水和外坡。视觉结论待独立审图。

## 同镜头复拍

每格按首轮 → 第二轮 → 第三轮 → 第四轮 → 第五轮排列，缺项留空。首轮有取向或脚点不同的同编号照片，不能把差异全部归因于渲染。全帧包含室内房壳外缘、俯瞰底色和未知区域。[首轮读数](logs/pass1/metrics.json) · [第二轮读数](logs/pass3/previous/metrics.json) · [第三轮读数](logs/pass4/previous/metrics.json) · [第四轮读数](logs/pass5/previous/metrics.json) · [第四轮审图](audit-pass4.md) · [第三轮审图](audit-final.md) · [首轮审图](audit-pass1.md) · [第二轮审图](audit-report.md)

| 镜头 | 均亮 | 高光 | 暗部 | 暖光 |
|---|---:|---:|---:|---:|
${stat.comparisons.map(r=>md(['['+r.id+'](shots/'+r.id+'.png)',sequence(r,'luma'),...['bright','dark','warm'].map(f=>sequence(r,f,pc))])).join('\n')}

### 分时相及局部辅助统计

沿用 cityPlan 的当地时相，06–08 时为清晨，08–16 时为白天，16–18 时为黄昏。室内采用当前可见楼层的地板格投影并集，野地仅取规则公开格投影，按帧等权平均。投影会包含遮挡在这些位置的家具和人物。这些辅助数不改变全帧指标判定。

| 时相 | 场景 | 张数 | 全帧均亮 | 全帧暗部 | 区域均亮 | 区域暗部 | 区域高光 | 区域暖光 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
${phases.map(g=>md([phaseNames[g.phase],kindNames[g.kind],g.n,fmt(g.full.luma),pc(g.full.dark),fmt(g.area?.luma),...['dark','bright','warm'].map(f=>g.area?pc(g.area[f]):'—')])).join('\n')}

下表使用复审原坐标。左上角为原点，范围含端点。

| 镜头 | x₀,y₀,x₁,y₁ | 均亮 | 暗部 | 高光 |
|---|---|---:|---:|---:|
${stats.filter(r=>r.roi).map(r=>md([r.id,r.roi.rect.join(', '),r.roi.luma.toFixed(4),pc(r.roi.dark),pc(r.roi.bright)])).join('\n')}

## 实拍与交互

- ${stat.shots} 张主图均为 Chromium 1920×1080、DPR 1、High。主城固定机位采用规则投影，在临时状态上设置当地时间和落脚点，再由正式舞台绘制。减少动态用于稳帧。截图无二次调色。交互连拍保留每个动作的终态，不代表动画的每一帧。
- 预载 ${expected.models} 个模型和 ${expected.textures} 套表面，检查当前渲染修订、持有者状态与挂点。视图退出后资源观察器登记创建 ${releases.reduce((n,r)=>n+r.created,0)} 个，释放 ${releases.reduce((n,r)=>n+r.closed,0)} 个，残留 ${releases.reduce((n,r)=>n+r.live,0)} 个。该观察器跟踪主城挂载树。野地另查场景资源持有者清空。
- [楼梯及静默记录](楼梯与静默移动.html) 中，脚点和接触影最大偏差分别为 ${step('foot')} m 与 ${step('shadow')} m。鼠标点击踏面后按 W 登顶、S 下行。楼梯起点正中 9 px 为现有快捷换层热区，普通落脚取同一格外侧。
- [港町北坡双阶](logs/north.json) 从原址按 W ${motion.log.filter(r=>r.input==='w').length} 次经中平台登上高台，按 S ${motion.log.filter(r=>r.input==='s').length} 次原路返回，再从街面点击上层。每次核对路径、修订、反馈、钩子与地图记录。
- st/bridge.js 使用独立端版本 ${rcpt.version}、模拟酒馆及内存服务。五步后修订 ${first.rev} → ${last.rev}，聊天 ${first.chat} → ${last.chat}，hooks ${first.hooks.length} → ${last.hooks.length}，_map ${first.map.length} → ${last.map.length}。换街回执为“${rcpt.next.feedback}”。[逐步账本](logs/silent.json)
- [野地](野地.html) 对照同一存档的永夜、仅桩灯和普通照明，比较实际可选目标与规则公开格。溪桥镜头另行走到过溪区。
- ${offline.length?`离线验证涉及 ${offline.length} 个 HTML 文件、${offline.reduce((s,r)=>s+r.images,0)} 次图片引用、${offline.reduce((s,r)=>s+r.links,0)} 条链接。Chromium 断网使用 file:// 全检，0 断图、0 坏链、0 控制台错误，1440 和 390 CSS 像素下无横溢。[验证记录](logs/offline.json)`:'离线验证进行中。'} 在原项目目录直接打开，原图、参考与纹理依赖相对路径。
- [全部 GLB 与贴图摘要](logs/pass5/assets.json) 对照[第四轮](logs/pass4/assets.json)逐一复算。226 件 GLB、176 张 PNG、5 份清单、226 张三视图的 SHA-256 全部一致，原样复用 226 张三视图。
- 主图调用峰值 ${stat.maxima.calls.value} 次（${stat.maxima.calls.id}），三角形峰值 ${stat.maxima.triangles.value}（${stat.maxima.triangles.id}）。${stat.overTriangles.length?'超出 160 万的镜头有 '+stat.overTriangles.join('、'):'所有主图均在 160 万三角预算内'}。每张主图保存 PNG 摘要与套件标识。[模型和贴图清单摘要](logs/plates.json)
- 主图达成全部数值目标 ${stat.completeMatches} / ${stat.shots}。亮度不符 ${stat.exceededOrUnknown.luma} 帧，三次同步重绘 GPU 时间超限或缺值 ${stat.exceededOrUnknown.ms} 帧，三角形超标 ${stat.exceededOrUnknown.triangles} 帧。颜色和形状只能筛查候选，地表周期以透视投影取样估算。量化不能替代逐张审图。

## 本地卡包

${archive?`本地版本 ${archive.version}，卡图 ${archive.cardBytes} 字节，map.bin ${archive.mapBytes} 字节。清单含 ${archive.fixedResources} 项资源，共 ${archive.total} 字节。还原贴图后地图内共 ${archive.entries} 项，检查 ${archive.models} 个 GLB、${archive.png} 张新纹理和 ${archive.manifests} 份清单的原文件摘要。离线卡宿主响应 ${archive.http.length} 次，未知 HTTP 请求 ${archive.unknown.length} 次，错误 ${archive.errors.length} 项。详见 [包内签名及现场](logs/pack.json) 和 [地图界面](logs/card.png)。卡图 SHA-256 为 ${archive.cardSha256}，map.bin 为 ${archive.mapSha256}。地图程序已检出 ${archive.markers.join("、")}。本轮核验使用本地 fixed 目录，未向外网发布，未接入个人酒馆。`:'尚待完成打包校验。'}
`;
  write('联验记录.md',result);
  return rows;
}
// 等最后一条命令关闭并写完退出码后再调用。本检查仅读盘，不会重启浏览器或重新打包。
function verifyDelivery(){
  const load=file=>read(join(out,file));
  const hash=file=>digest(readFileSync(join(out,file)));
  const files=dir=>readdirSync(join(out,dir),{withFileTypes:true}).flatMap(entry=>{
    const file=dir+'/'+entry.name;
    return entry.isDirectory()?files(file):[file];
  });
  const protectedFiles=load(passDir+'protected.json');
  const locked=['audit-pass1.md','audit-report.md','audit-final.md','audit-pass4.md',
    ...[1,2,3,4].flatMap(i=>files('logs/pass'+i))];
  assert.deepEqual(locked.sort(),protectedFiles.map(f=>f.file).sort());
  for(const {file,Hash} of protectedFiles)assert.equal(hash(file),Hash.toLowerCase(),file);
  const all=files('logs/'+pass);
  const lines=name=>readFileSync(join(out,passDir,name),'utf8').trimEnd().split(/\r?\n/);
  const entries=lines('status.txt').map(l=>l.split(' | '));
  const digests=lines('log-digests.jsonl').map(l=>JSON.parse(l));
  assert.equal(entries.length,digests.length*2);
  assert.equal(new Set(digests.map(v=>v.key)).size,digests.length);
  for(const [i,{key,savedLF,originalLF,masked}] of digests.entries()){
    const body=readFileSync(join(out,passDir,key+'.log'),'utf8').replaceAll('\r\n','\n');
    assert.equal(digest(body),savedLF,key);
    if(masked===0)assert.equal(originalLF,savedLF);
    assert.equal(entries[2*i][0],key);
    assert.deepEqual(entries[2*i+1].slice(0,2),[key,'exit=0']);
  }
  const previous=load('logs/pass4/verification.json');
  const frames={},poses=[],auxiliary={},sheets={},exitCounts={},logs={};
  const snapshot=passDir+'previous/';
  for(const [id,v] of Object.entries(previous.frames)){
    const png='shots/'+id+'.png',data='data/'+id+'.json';
    assert.equal(hash(snapshot+png),v.png,id);
    assert.equal(hash(snapshot+data),v.data,id);
    const r=load(data),old=load(snapshot+data);
    frames[id]={png:hash(png),data:hash(data)};
    assert.equal(r.pngSha256,frames[id].png);
    assert.deepEqual([r.pass,r.kitId,r.dpr,r.quality,...r.dimensions],[pass,kitId,1,'high',1920,1080]);
    if(id==='22-interface'){
      for(const k of ['at','hour','version','source'])assert.deepEqual(r[k],old[k]);
      assert.deepEqual([r.glError,r.lost],[0,false]);
    }else{
      checkPose(r,old);
      assert.deepEqual([r.ready.glError,r.ready.lost],[0,false]);
      poses.push(id);
    }
  }
  assert.equal(poses.length,70);assert.equal(Object.keys(frames).length,71);
  for(const file of ['summary.json','metrics.json','联验记录.md']){
    assert.equal(hash(snapshot+file),previous.logs['docs/HD2D-预览/'+file]);
  }
  const summary=load('summary.json');
  for(const name of summary.auxiliary){
    const base=passDir+name,r=load(base+'.json');
    checkPose(r,load('logs/pass4/'+name+'.json'));
    auxiliary[name]={png:hash(base+'.png'),data:hash(base+'.json')};
    assert.equal(r.pngSha256,auxiliary[name].png);
  }
  assert.equal(Object.keys(auxiliary).length,6);
  const offline=load('logs/offline.json');
  for(const q of offline){
    assert.deepEqual([q.pass,q.offline,q.protocol,q.brokenImages,q.brokenLinks,q.consoleErrors,q.overflow[390],q.overflow[1440]],
      [pass,true,'file:',0,0,0,0,0]);
    sheets[q.name+'.html']=hash(q.name+'.html');
  }
  assert.equal(Object.keys(sheets).length,12);
  for(const file of all){
    if(file.startsWith(snapshot))continue;
    if(file.endsWith('-console.json'))assert.deepEqual(load(file),[]);
    if(file.startsWith(passDir+'release-')){
      const r=load(file);
      assert.deepEqual([r.pass,r.live,r.blocks,r.glError,r.lost,r.fxCount,r.fxShafts,r.closed,r.holders],
        [pass,0,0,0,false,0,0,r.created,[]]);
      checkFx(r,r.tag);
      exitCounts[r.tag]=r.closed;
    }
  }
  assert.equal(Object.keys(exitCounts).length,16);
  for(const name of ['fx-clean','fx-switch','gpu-steady','plates','pack','silent','north','browser','offline']){
    logs[name]=hash('logs/'+name+'.json');
    assert.equal(logs[name],hash(passDir+name+'.json'),name);
  }
  for(const name of ['river','market','assets','mill','bell','protected'])logs[name]=hash(passDir+name+'.json');
  const script='tools/capture-hd2d-preview.mjs';
  logs[script]=digest(readFileSync(join(root,script)));
  const reportFiles=['metrics.json','summary.json','联验记录.md','终验签字.md','audit-pass5.md','gallery.css','gallery.js'];
  for(const file of reportFiles)logs['docs/HD2D-预览/'+file]=hash(file);
  for(const file of [script,...[...all,...Object.keys(sheets),...reportFiles,...files('data')].map(f=>'docs/HD2D-预览/'+f)]){
    if(!file.endsWith('.png'))checkText(readFileSync(join(root,file),'utf8'));
  }
  const pack=load('logs/pack.json');
  assert.equal(pack.cardSha256,digest(readFileSync(join(root,'release/st/Soul-Paradise.png'))));
  assert.equal(pack.mapSha256,digest(readFileSync(join(root,'fixed/map.bin'))));
  assert.equal(pack.manifestSha256,digest(readFileSync(join(root,'fixed/manifest.json'))));
  const gpu=load('logs/gpu-steady.json');
  assert.equal(gpu.rows.flatMap(r=>r.samples).length,720);
  const result={pass,kitId,protected:locked.length,backup:files(snapshot.slice(0,-1)).length,
    commands:digests.length,frames,poses,changed:changedViews,auxiliary,sheets,exitCounts,
    gpu:gpu.rows.map(r=>[r.id,r.n,r.median,r.p95,r.max]),under10:gpu.under10,market:summary.market,
    logs,card:pack.cardSha256,map:pack.mapSha256,manifest:pack.manifestSha256};
  assert.equal(result.backup,145);
  write(passDir+'verification.json',result);
  console.log('VERIFIED',poses.length,'poses',locked.length,'protected',gpu.under10,'/ 720 below 10 ms');
}
await main();
}
