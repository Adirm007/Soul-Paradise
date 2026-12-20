// 从验收票、正式包和实拍三方核对后写出 file:// 可直接读取的目录。无需再开游戏。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join,relative,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fileInfo} from '../../src/verify-files.ts';

const args=process.argv.slice(2).filter(a=>a!=='--check');
const option=args.indexOf('--graphics');
if(option>=0) assert.ok(args[option+1],'需给出交付性能文件');
const graphics=option<0?undefined:resolve(args.splice(option,2)[1]);
const folder=resolve(args[0]??'docs/world-draft13');
const archive=resolve('docs/world-draft12');
const oldPath=relative(archive,folder);
assert.ok(oldPath==='..' || oldPath.startsWith('..'+sep) || resolve(oldPath)===oldPath,'不得改写 draft.12 图录');
const data=path=>JSON.parse(readFileSync(path,'utf8'));
const primary=data(join(folder,'scene-cost.json')),extra=data(join(folder,'scene-sites.json'));
assert.ok(primary.completed && extra.completed && !extra.pending.length);
assert.equal(extra.browser,primary.browser);
const version=extra.worldVersion;
if(graphics) {
  const sample=data(graphics);
  assert.equal(sample.worldVersion,version);
  assert.equal(sample.browser,primary.browser);
  assert.ok(sample.finished && sample.profiles.length===3 && sample.recovery.afterRestore);
  assert.deepEqual(sample.issues,[]);
}
assert.match(version,/^0\.4\.0-draft\.13$/);
assert.equal(primary.worldVersion,version);
const artFile=resolve(args[1]??join(folder,'scene-art.json'));
const art=data(artFile);
const prefix='release/SoulParadise-World-'+version+'-win-x64';
const published=data(prefix+'.assets.json'),release=data(prefix+'.manifest.json');
assert.equal(published.version,version);
assert.deepEqual(art.totals,published.scene.totals);
assert.deepEqual(art.totals,release.art);
assert.deepEqual(art.adapters,published.scene.adapters);
assert.deepEqual(art.generated,published.scene.generated);
assert.deepEqual(art.finishResponse,published.scene.finishResponse);
assert.deepEqual(Object.keys(extra.generated).sort(),art.generated.map(g=>g.id).sort());
for(const g of art.generated) {
  const {shot,mount,sha256}=extra.generated[g.id];
  assert.equal(mount.version,g.version);
  assert.equal(fileInfo(folder,shot+'.jpg').sha256,sha256);
  assert.ok(g.sites.some(p=>mount.site.startsWith(p)));
  assert.ok([...primary.costs,...extra.costs].find(s=>s.name===shot)?.components.some(m=>
    m.site===mount.site && m.part===g.id && m.version===g.version));
}
assert.equal(art.batches.length,published.scene.batches.length);
const payload=new Map(release.files.map(file=>[file.path,file]));
const sources=[...art.adapters,...art.batches.flatMap(b=>b.files)];
assert.equal(new Set(sources.map(f=>f.path)).size,art.totals.files);
assert.equal(sources.reduce((n,f)=>n+f.bytes,0),art.totals.bytes);
for(const {path,bytes,sha256} of sources) {
  assert.deepEqual(payload.get(path),{path,bytes,sha256});
  assert.deepEqual(fileInfo('.',path),{path,bytes,sha256});
}
const integrated=readFileSync('美术任务板/进度.md','utf8').split(/\r?\n/).filter(line=>line.includes(' · 已接入 · '));
const witness=new Map(extra.observed.map(row=>[row.id,row]));
assert.equal(witness.size,art.totals.placed);
const {retained,promoted,proof}=art.baseline;
assert.equal(integrated.length,retained.length);
assert.deepEqual([...witness.keys()].sort(),[...retained,...promoted].sort());
const titles={
  street:'干河货场',stairs:'东侧折返梯 · 第十六级','stairs-flat':'折返梯 · 同级简图',store:'值夜室 · 室内摆设',
  wild:'长根小径 · 遭遇','wild-flat':'长根小径 · 战斗简图',morning:'石灰大街 · 清晨',
  'annex-clear':'茶座 · 挪桌让出门位','annex-form':'松果工坊 · 规划附室','annex-stairs':'松果工坊 · 楼梯',
  'annex-known':'偏室 · 已知门牌','annex-loft-3d':'轮值阁 · 立体','annex-loft':'轮值阁 · 简图',
  'annex-corridor':'红砂工坊 · 探路','annex-workshop':'红砂工坊 · 室内','annex-midway':'通廊 · 近看',
  'annex-room':'拓印室 · 抵达','annex-sign':'拓印室 · 查看记号',
  'shaft-0':'染布坊 · 井口正向','shaft-1':'染布坊 · 转镜一','shaft-2':'染布坊 · 转镜二','shaft-3':'染布坊 · 转镜三',
  'errand-person':'晾布间 · 委托人','errand-route':'染布坊 · 访路','errand-proof':'染料库 · 核对线索',
  rung:'直爬梯 · 第六档','rung-flat':'直爬梯 · 同档简图','rung-dark':'直爬梯 · 熄灯','rung-dark-flat':'直爬梯 · 暗处简图',
  'rung-resume':'直爬梯 · 第六档重开',
  'shaft-closed':'染布坊 · 井盖合拢','shaft-closed-flat':'染布坊 · 关盖简图','errand-item':'香料铺 · 交付物件',
  'revisit-bag':'铜山货场 · 寄存簿','revisit-options':'修伞铺 · 旧址委托','revisit-preview':'修伞铺 · 预览',
  'revisit-encounter':'修伞铺 · 当面交谈','revisit-return':'修伞铺 · 重返','revisit-mobile':'修伞铺 · 窄屏预览',
  'light-floor':'值夜室 · 地面光源','light-arrange':'值夜室 · 安置光源','light-return':'值夜室 · 循光返回',
  'light-dawn':'值夜室 · 清晨预览','light-dark':'器物库 · 暗处','light-preview':'器物库 · 放灯预览','light-flat':'器物库 · 照明简图',
};
const frames=new Map([...primary.costs,...extra.costs].map(s=>[s.name,s]));
assert.equal(frames.size,Object.keys(titles).length+extra.costs.length);
const pieces=data(join(folder,'scene-pieces.json'));
assert.equal(pieces.worldVersion,version);
assert.equal(pieces.ledger,extra.pieceReview.sha256);
assert.equal(pieces.ledger,fileInfo('.','docs/M10.14/组件交件/逐件去向.js').sha256);
assert.deepEqual(pieces.unexpected,extra.pieceReview.unexpected);
const members=new Map(pieces.parts.map(p=>[p.key,p]));
assert.equal(members.size,pieces.parts.length);
assert.equal(members.size,art.batches.flatMap(b=>b.tickets).reduce((n,t)=>n+t.parts.length,0));
const images=new Map();
for(const b of art.batches) {
  const proof=pieces.previews[b.batch];
  assert.equal(fileInfo('.',proof.path).sha256,proof.sha256);
  for(const t of b.tickets) for(const p of t.parts) {
    const part=members.get(p.node.split('(')[0]);
    assert.ok(part && part.batch===b.batch && part.id===t.id && part.name===p.name &&
      part.v===t.version && part.receipt===t.receipt,p.node);
    if(!part.instance) continue;
    const {shot,site,basis,sha256}=part.instance;
    assert.ok(part.slot && frames.has(shot) && ['node','merged'].includes(basis));
    if(!images.has(shot)) images.set(shot,fileInfo(folder,shot+'.jpg').sha256);
    assert.equal(images.get(shot),sha256);
    assert.ok(frames.get(shot).sites.some(m=>m.site===site && m.world && m.orders.includes(t.id+'@'+t.version) &&
      (basis==='node'?m.named:m.inputs)?.includes(part.key)),part.key);
  }
}
const tickets=[],batches=new Set(),ids=new Set(),receipts=new Set();
for (const b of art.batches) {
  const matched=published.scene.batches.find(s=>s.batch===b.batch);
  assert.ok(matched && !batches.has(b.batch));
  batches.add(b.batch);
  assert.deepEqual(matched.files,b.files);
  // 发行物只带票面和件数。挂点约束另按在包源码、现场节点和逐件凭据查验。
  assert.deepEqual(matched.tickets,b.tickets.map(({id,version,receipt,kind,place,parts})=>
    ({id,version,receipt,kind,place,parts:parts.length})));
  for(const {id,receipt,name,version,kind,parts,place,mount} of b.tickets) {
    assert.ok(!ids.has(id) && !receipts.has(receipt));
    ids.add(id);receipts.add(receipt);
    const record=witness.get(id);
    assert.equal(Boolean(record),kind==='正式装配位');
    assert.equal(Boolean(mount),Boolean(record),id);
    const item={id,receipt,name,version,batch:b.batch,kind,parts:kind==='组合验图'?0:parts.length};
    if(record) {
      const {shot,site}=record;
      assert.ok(mount.anchor && mount.fallback && mount.sites.some(p=>site.startsWith(p)),id);
      assert.deepEqual(payload.get(mount.source),fileInfo('.',mount.source),id);
      assert.equal(record.receipt,receipt);assert.equal(record.batch,b.batch);assert.equal(record.version,version);
      assert.equal(record.sha256,fileInfo(folder,shot+'.jpg').sha256);
      assert.ok(frames.get(shot).sites.some(m=>m.site===site && m.orders.includes(id+'@'+version)));
      const line=integrated.find(s=>s.includes('['+id+'@'+receipt+'　'));
      if(retained.includes(id)) assert.ok(line?.includes(b.batch+' v'+version+' · '),id);
      else assert.ok(promoted.includes(id));
      assert.ok(record.world && record.scope.length,id+' 缺实物挂点或坐标');
      Object.assign(item,{shot,site,place});
    }
    tickets.push(item);
  }
}
assert.equal(tickets.length,art.totals.tickets);
const originals=data(art.baseline.source).batches.flatMap(b=>b.tickets);
assert.equal(art.baseline.sha256,fileInfo('.',art.baseline.source).sha256);
for (const [kind,count] of [['正式装配位',art.totals.placed],['备用',art.totals.reserve],['组合验图',proof.length]]) {
  const group=tickets.filter(t=>t.kind===kind);
  assert.equal(group.length,count);
  for (const t of group) {
    const old=originals.find(o=>o.id===t.id && o.receipt===t.receipt);
    assert.ok(old);
    assert.equal(t.parts,kind==='组合验图'?0:old.parts.length);
  }
}
const shots=[...Object.keys(titles),...extra.costs.map(c=>c.name)].map(name=>{
  const s=frames.get(name);
  const {width=1366,angle,mode='three',version,foot,cost}=s;
  const seed=s.seed??primary.sessions.find(t=>t.shots.includes(name)).seed;
  const title=s.title?(s.title+' · '+(titles[name]?.includes(' · ')?titles[name].split(' · ').at(-1):'视角 '+(Number(angle)+1))):titles[name];
  const uses=s.orders.map(ref=>{
    const [id,v]=ref.split('@');
    assert.equal(witness.get(id).version,Number(v));
    return {id,sites:s.sites.filter(m=>m.orders.includes(ref)).map(m=>m.site)};
  });
  assert.equal(s.state,mode==='three'?'ready':'flat');
  assert.match(name,/^[a-z0-9-]+$/);
  const sha256=fileInfo(folder,name+'.jpg').sha256;
  return {name,title,width,angle,mode,version,foot,cost,seed,uses,sha256,layout:s.layout,section:s.section,
    components:(s.components??[]).map(m=>({id:m.part,version:m.version,site:m.site}))};
});
const index={version,browser:primary.browser,totals:art.totals,shots,tickets,generated:extra.generated};
const html=readFileSync(join(archive,'index.html'),'utf8')
  .replace('../world-draft12-art.json',encodeURI(relative(folder,artFile).split(sep).join('/')))
  .replace('scene-graphics.json',graphics?encodeURI(relative(folder,graphics).split(sep).join('/')):'scene-graphics.json')
  .replace('<div class="links">','<div class="links"><a href="scene-pieces.json">逐件凭据</a>')
  .replaceAll('draft.12','draft.13');
const output=join(folder,'index-data.js');
const text='// 来自 world:index，票号和截图摘要均经核对。\nwindow.sceneIndex='+JSON.stringify(index)+';\n';
if(process.argv.includes('--check')) {
  assert.ok(readFileSync(output,'utf8')===text,'离线图录与来源不一致');
  assert.equal(readFileSync(join(folder,'index.html'),'utf8'),html);
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(!r.url().startsWith('file:')) errors.push(r.url());});
    page.on('requestfailed',r=>errors.push(r.url()));
    await page.goto(pathToFileURL(join(folder,'index.html')).href);
    await page.keyboard.press('ArrowRight');
    assert.match(page.url(),/#stairs$/);
    await page.selectOption('#group','site');
    assert.equal(await page.textContent('#total'),String(extra.costs.length));
    await page.setViewportSize({width:320,height:680});
    await page.click('#open');
    for(const [ref,kind] of [['ABY-15@10580','备用'],['TST-06@10949','组合验图'],['WAY-05@7165','有实拍']]) {
      await page.fill('#query',ref);
      assert.equal(await page.locator('.ticket').count(),1);
      assert.ok((await page.innerText('#results')).includes(kind));
    }
    await page.click('#results .ticket button');
    assert.match(page.url(),/#stairs$/);
    assert.match(await page.innerText('.asset[aria-current=true]'),/WAY-05@7165/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.evaluate(async()=>{
      for(const s of window.sceneIndex.shots) {
        const image=new Image();image.src=s.name+'.jpg';await image.decode();
      }
    });
    for(const link of await page.locator('footer a').all()) data(join(folder,decodeURI(await link.getAttribute('href'))));
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
} else {
  writeFileSync(output,text);
  writeFileSync(join(folder,'index.html'),html);
}
console.log(shots.length+' 张实拍，'+tickets.length+' 张委托，'+witness.size+' 张接入记录，'+sources.length+' 份环境文件。正式清单、文件与看板一致。');
