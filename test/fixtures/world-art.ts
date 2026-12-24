// 开发目录的收件与发行清单。正式页面和随包服务只读 scene-catalog.js，不访问任务板。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join,posix,resolve} from 'node:path';
import {hd2dFiles} from '../../src/world/server.ts';
import {acceptedOrders,proofOrders,sceneEdition,sceneFiles,sceneKits,sceneUses,construction,finishResponse} from '../../web/world/scene-catalog.js';

const project=resolve(import.meta.dirname,'../..');
const board=join(project,'美术任务板'),web=join(project,'web/world');
type Part={name:string;node:string;fit:string;anchors:unknown;triangles?:number;stats?:unknown;measure?:unknown};
type Order={id:string;name?:string;version:number;parts:Part[]};
type Delivery={ticket:string;version:number;batch:string;file:string;tickets:Order[];parts:Part[];
  materials:string;sources:string;stats:unknown};
type Kit={root:string;entry:string;files:string[]};
const kits:Record<string,Kit>=sceneKits;
const orders:Record<string,string[]>=acceptedOrders,proof:Record<string,string[]>=proofOrders;
const digest=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
const where=new Map<string,string>();
for (const [place,ids] of Object.entries(sceneUses)) for (const id of ids as string[]) {
  assert.ok(!where.has(id),'重复装配分类 '+id);
  where.set(id,place);
}

// 挂点名来自 frame.make。规则只登记取件资格，是否在本版现场出现另由 world:sites 留证。
function mounting(id:string) {
  if(!where.has(id)) return null;
  const spec=(file:string,sites:string[],anchor:string,fallback:string)=>({
    source:file==='terrain'?'web/world/terrain.js':'web/world/scene-assets/'+file+'.js',sites,anchor,fallback});
  const fitting=(sites:string[],anchor:string,fallback:string)=>spec('fittings',sites,anchor,fallback);
  const house=(sites:string[],anchor:string,fallback:string)=>spec('streets',sites,anchor,fallback);
  const room=(sites:string[],anchor:string,fallback:string)=>spec('building',sites,anchor,fallback);
  if(/^OBJ-/.test(id)) return fitting(['furniture/'],'旋转后的组件底心、碗位和操作面','同一平面轮廓与正面');
  if(id==='CMP-05') return fitting(['stake/'],'桩底、提环、灯芯与站位','三脚、罩和环');
  if(/^LIT-0[45]$/.test(id)) return fitting(['light/'],'地面或容器表面','已登记光心');
  if(/^(?:LIT-0[123]|FOR-01|MRK-)/.test(id)) return fitting(['landmark/','device/'],'地标及设备底心','地标轮廓');
  if(/^WAY-(?:0[56]|1[34])$/.test(id)) return spec('travel',['passage/'],'逐级脚点、梯脚及洞口','按通过验算的踏面、梁与栏杆重建');
  if(/^WAY-0[78]$/.test(id)) return spec('travel',['passage/'],'两端之间的平廊','通廊板和护栏');
  if(id==='WAY-09') return house(['door/threshold/','street/'],'门槛与灯座','同高度石脚');
  if(/^WAY-/.test(id)) return room(['deck/','edge/'],'可走面或落差边缘','等宽地面、石坎与护栏');
  if(/^WAL-|^WIN-/.test(id)) return room(['wall/','window/'],'实墙、窗台及门楣','保留洞口和墙厚');
  if(/^DRS-0[45]/.test(id)) return room(['door/'],'开放廊口','保留廊口');
  if(/^DRS-/.test(id)) return house(['door/'],'真实门号及两侧铰链','同轴木扇和把手');
  if(/^ROF-/.test(id)) return house(['house/'],'两坡、山墙和脊顶','错缝覆瓦、波纹面和封脊');
  if(/^STR-0[56]$/.test(id)) return house(['house/sign'],'近门墙面','去掉挂架');
  if(/^STR-1[34]$/.test(id)) return house(['drain/','eaves/'],'檐口、立管、街沟','同一排水线上的折管');
  if(/^STR-1[26]$/.test(id)||id==='LIT-06') return house(['street/'],'避开通路的街角或桥头','石柱、条凳或有来源的灯罩');
  if(id==='LIT-07') return room(['room/beam'],'高厅与低梁的不同净空','钩座、玻璃和铜帽');
  if(/^HME-(?:08|22)|^CIV-4[012]|^LIT-08$/.test(id)) return room(['room/'],'入口地毯、窗台或桌面','保留原支承，去掉附属件');
  if(/^(?:CIV|HME|MIN)-|^STR-25$/.test(id)) return room(['street/display/'],'棚内净空及底心，柴和卷垫在承托架上','原位自制花架、花床、书桌、砧座、柴架或卷垫');
  if(/^WTR-/.test(id)) return spec('waterfront',['stream/'],'水线和河床','同高静水面及河床');
  if(/^BRG-/.test(id)) return spec('waterfront',['bridge/'],'两端支座和跨度','同长桥板、梁和护栏');
  if(/^FAR-/.test(id)) return spec('terrain',['horizon/'],'远层地基','同根位低面数楼群或林冠');
  if(/^RTE-/.test(id)) return spec('terrain',['wild/exit/'],'切场路端','齐平的路肩');
  if(/^GEO-\d+[AC]$/.test(id)) return spec('terrain',['wild/ground'],'世界格心及出口','等大地表');
  if(/^GEO-|^HER-|^TRE-/.test(id)) return spec('terrain',['rim/'],'湿岸、林缘和坡脚','树、碎石和草束');
  throw new Error('缺挂点登记 '+id);
}

// 快照按目录、状态、备注拆组。同一目录可能同时有单张标题和多行验收记录。
// 只合并已验收及已接入行，不从备注、其他目录或已撤回的旧单补票。
export function acceptedReceipts(markdown:string) {
  const found=new Map<string,Map<string,number>>();
  const lines=markdown.split(/\r?\n/);
  const seen=new Set<string>(),leases=new Set<number>();
  for(const [i,line] of lines.entries()) {
    const head=/^- \[x\] \[([^\]]+)\]\(工件\/([^()]+)\/\) · 已(?:验收|接入)(?: ·|$)/u.exec(line);
    if(!head) continue;
    const title=head[1]!,folder=head[2]!;
    const multi=/ · (\d+) 张$/.exec(title);
    const text=multi?lines[i+1]?.match(/^  - (.+)$/)?.[1]??'':title;
    const items=[...text.matchAll(/(?:^|、)([A-Z]+-\d+[A-Z]?)@(\d+)(?=[ 　])/gu)];
    assert.equal(items.length,multi?Number(multi[1]):1,folder+' 快照行缺票或计数不符');
    const ids=found.get(folder)??new Map<string,number>();
    for(const item of items) {
      const id=item[1]!,lease=Number(item[2]);
      assert.ok(!seen.has(id) && !leases.has(lease),folder+' 重复委托或票号 '+id+'@'+lease);
      ids.set(id,lease);
      seen.add(id);
      leases.add(lease);
    }
    found.set(folder,ids);
  }
  return found;
}
const receipts=()=>acceptedReceipts(readFileSync(join(board,'进度.md'),'utf8'));

type RunList={batch?:string;entry?:string;files:string[];entries?:{file:string;bytes:number;sha256:string}[]};
function runList(batch:string,dir:string,entry:string) {
  const path=join(dir,'运行清单.json');
  if(!existsSync(path)) return;
  const list=JSON.parse(readFileSync(path,'utf8')) as RunList;
  if(list.batch!==undefined) assert.equal(list.batch,batch);
  if(list.entry!==undefined) assert.equal(list.entry,entry);
  assert.ok(Array.isArray(list.files) && list.files.includes(entry),batch+' 运行清单缺入口');
  assert.equal(new Set(list.files).size,list.files.length,batch+' 重复文件');
  for(const file of list.files) assert.match(file,/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:mjs|png)$/);
  if(list.entries) assert.deepEqual(list.entries.map(e=>e.file).sort(),[...list.files].sort(),batch+' 源文件摘要漏项');
  return list;
}

// Q 收件时先打印待登记资料，不改快照、不改白名单。无文件清单的原稿须由收件人核对入口及传递依赖。
export function pendingArt() {
  const pending=[];
  for(const [folder,record] of receipts()) {
    const match=/^批次\/(B\d+)$/.exec(folder);
    if(!match || Object.hasOwn(kits,match[1]!)) continue;
    const batch=match[1]!,dir=join(board,'工件',folder);
    const delivery=JSON.parse(readFileSync(join(dir,'交付.json'),'utf8')) as Delivery;
    assert.equal(delivery.batch,batch);
    assert.deepEqual(delivery.tickets.map(t=>t.id).sort(),[...record.keys()].sort(),batch+' 需等待整批验收');
    const ids=delivery.tickets.map(t=>t.id);
    const files=runList(batch,dir,delivery.file)?.files;
    const root='scene-assets/kits/'+batch+'/';
    pending.push({batch,acceptedOrders:ids.filter(id=>!id.startsWith('TST-')),
      proofOrders:ids.filter(id=>id.startsWith('TST-')),
      versions:[...new Set(delivery.tickets.map(t=>t.version))],
      sceneKits:files?{root,entry:root+delivery.file,files:files.map(f=>root+f)}:null});
  }
  return pending;
}

function shipment(batch:string,passed:ReturnType<typeof receipts>) {
  const kit=kits[batch];
  assert.ok(kit && Object.hasOwn(kits,batch),'尚未登记运行模块 '+batch);
  assert.match(batch,/^(?:B\d+|(?:LIT|OBJ|WAY)-01)$/);
  const bulk=batch.startsWith('B');
  const folder=bulk?'批次/'+batch:batch+'/v1';
  const record=passed.get(folder);
  assert.ok(record,'没有本版验收记录 '+folder);
  assert.equal(kit.root,'scene-assets/'+(bulk?'kits/'+batch:folder)+'/');
  assert.ok(kit.files.includes(kit.entry),batch+' 缺入口');
  const dir=join(board,'工件',folder);
  const json=readFileSync(join(dir,'交付.json'));
  const delivery=JSON.parse(json.toString()) as Delivery;
  if(bulk) {
    assert.equal(delivery.batch,batch);
    assert.equal(kit.entry,kit.root+delivery.file);
  } else assert.equal(delivery.ticket,batch);
  const list:Order[]=bulk?delivery.tickets:[{id:delivery.ticket,version:delivery.version,parts:delivery.parts}];
  const expected=[...(orders[batch]??[]),...(proof[batch]??[])].sort();
  assert.deepEqual([...record.keys()].sort(),expected,batch+' 实际验收票号与清单不一致');
  // B337 交付单保留了两张已撤梯票。正式副本移除两张旧票全部代码。
  const included=list.filter(order=>!(batch==='B337' && ['WAY-05','WAY-06'].includes(order.id)));
  assert.deepEqual(included.map(o=>o.id).sort(),expected,batch+' 交付漏单、重号或混入其他版本');
  const rows=included.map(({id,name,version,parts})=>{
    const test=id.startsWith('TST-');
    assert.equal(test,proof[batch]?.includes(id)??false,id+' 组合验图归类');
    assert.equal(version,sceneEdition(batch,id),id+' 工件版本');
    assert.ok(parts.length>0 && parts.every(p=>p.name && p.node && p.fit),id+' 需要实物及装配说明');
    const use=where.get(id);
    return {id,name:name??parts[0]!.name,version,receipt:record.get(id)!,
      kind:test?'组合验图':use?'正式装配位':'备用',place:use??null,mount:mounting(id),
      parts:parts.map(p=>({name:p.name,node:p.node,fit:p.fit,anchors:p.anchors,
        cost:p.stats??p.triangles??p.measure??null}))};
  });
  return {batch,dir,kit,rows,source:{folder:'工件/'+folder,delivery:digest(json),sources:delivery.sources,
    materials:delivery.materials,offlineCost:delivery.stats}};
}

const code=(bytes:Buffer)=>bytes.toString('utf8').replaceAll('\r\n','\n').trimEnd();
// 仅列出正式副本允许的差异。关闭旧梯、试验台和拍图入口，不能通过放宽摘要检查来适配新件。
function hostCode(batch:string,file:string,src:string) {
  let text=src.replace(/(['"])three\1/g,'$1/three.module.js$1')
    .replace(/^(\s*\/\/[^\r\n]*)缺角/gm,'$1破角');
  if(batch==='B6633' && file==='source/relief.mjs') {
    const header='// 仅含本批所用明度样本。原始路径从美术任务板/工件起算。由 test/sample.mjs 生成。\n';
    assert.ok(text.startsWith(header),'B6633 明度样本首行与验收版不符');
    text=text.slice(header.length);
  }
  if(batch==='B9984' && file==='src/crypt.mjs') {
    // 原柱头的尺寸注记与封存回归词重名。只改这条说明，不变更挂点或试玩隔离检查。
    const note='原柱头方宽 1.10，断面占缺角';
    assert.ok(text.includes(note),'B9984 柱头挂点注记与验收版不符');
    text=text.replace(note,'原柱头方宽 1.10，断面位于破损的角部');
  }
  if(batch==='B337' && file==='assets.mjs') {
    text=['// B337 · 正式入口只收家具与地砖。梯组由 B1033 提供。',
      ...text.split('\n').filter(line=>line.startsWith('export ') && !/TST_|stairs\.mjs/.test(line))].join('\n');
  }
  if(batch==='B1033') {
    if(file==='assets.mjs') text=text.split('\n')
      .filter(line=>!/(?:market|routes|ruler|attic|walls|sight)\.mjs/.test(line))
      .join('\n').replace('source/stock.mjs','source/forge.mjs')+
      '\n// 墙体另从 source/walls.mjs 取件，单独过梯时不读街市和墙面模块。';
    if(/^source\/(?:joints|wall-core|cuts)\.mjs$/.test(file))
      text=text.replace(/import \{market(,seedA)?\} from '\.\/stock\.mjs';/,(_,seed)=>
        "import * as market from '../../B505/assets.mjs';"+(seed?'\nconst seedA=10331;':''));
  }
  return text;
}

const files=new Set<string>(sceneFiles);
const adapterImports=new Set([...files,'landscape.js',...hd2dFiles
  .filter(p=>p==='web/world/scene-assets/models.js'||(p.startsWith('web/world/hd2d/')&&p.endsWith('.js')))
  .map(p=>p.slice('web/world/'.length))]);
function checkImports(path:string,text:string,allowed=files) {
  // URL 以 web/world 为根。引擎由共用路由提供，位于 node_modules/three/build。
  for(const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"]([^'"\r\n]+)['"]/g)) {
    const name=m[1]!;
    if(name==='/three.module.js') continue;
    assert.match(name,/^\.\.?\//,path+' 需要本地相对路径 '+name);
    const target=posix.join(posix.dirname(path),name);
    assert.ok(allowed.has(target)||['materials.js','three.module.js'].includes(target),path+' 引用清单外模块 '+name);
  }
  assert.doesNotMatch(text,/['"]node:|美术任务板|(?:\.\.\/|\.\/)(?:test|previews?|proof)\//,path);
}

function sources(item:ReturnType<typeof shipment>) {
  const {batch,dir,kit}=item;
  const list=runList(batch,dir,kit.entry.slice(kit.root.length));
  if(list) assert.deepEqual(list.files.map(f=>kit.root+f).sort(),[...kit.files].sort(),batch+' 运行文件与核准清单不符');
  return kit.files.map(path=>{
    assert.ok(path.startsWith(kit.root) && files.has(path),path);
    const relative=path.slice(kit.root.length);
    assert.match(relative,/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:mjs|png)$/);
    assert.doesNotMatch(relative,/(?:^|\/)(?:test|proof|previews?|verify|viewer|render)(?:\.|\/)/);
    const original=readFileSync(join(dir,relative));
    if(list?.entries) {
      const entry=list.entries.find(e=>e.file===relative)!;
      assert.equal(entry.bytes,original.length,relative);
      assert.equal(entry.sha256.toLowerCase(),digest(original),relative);
    }
    const image=path.endsWith('.png');
    const bytes=image?original:Buffer.from(hostCode(batch,relative,code(original))+'\n');
    if (!image) checkImports(path,code(bytes));
    return {path,bytes,image,original:digest(original)};
  });
}

function fileRecord(path:string) {
  const bytes=readFileSync(join(web,path));
  return {path:'web/world/'+path,bytes:bytes.length,sha256:digest(bytes)};
}

// 收新批只写明确登记的路径。先检查整批，再补缺失的文件。与现有版本不一致时保留原文件并退出。
export function collectArt(batch:string) {
  const batchFiles=sources(shipment(batch,receipts()));
  for(const {path,bytes,image} of batchFiles) {
    const file=join(web,path);
    if(existsSync(file)) {
      const old=readFileSync(file);
      assert.ok(image?old.equals(bytes):code(old)===code(bytes),'已存在不同版本 '+path);
    }
  }
  for(const {path,bytes} of batchFiles) {
    const file=join(web,path);
    if(existsSync(file)) continue;
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,bytes,{flag:'wx'});
  }
  return {batch,files:batchFiles.map(({path})=>fileRecord(path))};
}

// 旧件原版、原票、材料清单及原运行副本都应保留。独立新增的组合件另列，不能挪用 TST 号。
type Register={batch:string;delivery:string;entry:string;
  tickets:{id:string;receipt:number;version:number;kind:string}[];
  files:{path:string;original:string;sha256:string}[]};
export function againstDraft12(batches:Register[]) {
  const bytes=readFileSync(join(project,'docs/world-draft12-art.json'));
  const old=JSON.parse(bytes.toString('utf8')) as {batches:Register[];totals:Record<string,number>};
  const promoted:string[]=[],retained:string[]=[],originals:string[]=[];
  for(const base of old.batches) {
    const current=batches.find(b=>b.batch===base.batch);
    assert.ok(current,base.batch+' 缺少旧批');
    assert.equal(current.delivery,base.delivery,base.batch+' 原交付变化');
    assert.equal(current.entry,base.entry,base.batch+' 正式入口变化');
    const source=new Map(current.files.map(file=>[file.path,file]));
    for(const f of base.files) {
      const found=source.get(f.path);
      assert.equal(found?.original,f.original,f.path+' 原稿变化');
      assert.equal(found?.sha256,f.sha256,f.path+' 原运行副本变化');
    }
    const book=new Map(current.tickets.map(t=>[t.id,t]));
    for(const t of base.tickets) {
      const row=book.get(t.id);
      assert.ok(row,t.id+' 原票丢失');
      assert.deepEqual([row.receipt,row.version],[t.receipt,t.version],t.id+' 票号或版次变化');
      if(t.kind==='备用' && row.kind==='正式装配位') promoted.push(t.id);
      else assert.equal(row.kind,t.kind,t.id+' 基线分类变化');
      if(t.kind==='正式装配位') retained.push(t.id);
      if(t.kind==='组合验图') originals.push(t.id);
    }
  }
  for(const id of ['WAY-05','WAY-06','WAY-13','WAY-14']) {
    const suppliers=batches.filter(b=>b.tickets.some(t=>t.id===id)).map(b=>b.batch);
    assert.deepEqual(suppliers,['B1033'],id+' 梯组来源错误');
  }
  return {source:'docs/world-draft12-art.json',sha256:digest(bytes),totals:old.totals,
    retained:retained.sort(),promoted:promoted.sort(),proof:originals.sort()};
}

export function artManifest() {
  for(const file of ['terrain-skin','city-kit-base']) assert.ok(files.has('scene-assets/'+file+'.js'),file);
  assert.equal(files.size,sceneFiles.length,'运行白名单有重复路径');
  assert.deepEqual(Object.keys(orders).sort(),Object.keys(kits).sort());
  const passed=receipts();
  const batches=Object.keys(kits).map(batch=>{
    const item=shipment(batch,passed);
    const assets=sources(item).map(({path,bytes,image,original})=>{
      const copy=readFileSync(join(web,path));
      assert.ok(image?copy.equals(bytes):code(copy)===code(bytes),'正式件与已验版本不同 '+path);
      return {...fileRecord(path),original};
    });
    return {batch,entry:item.kit.entry,...item.source,tickets:item.rows,files:assets,
      bytes:assets.reduce((total,f)=>total+f.bytes,0)};
  });
  const rows=batches.flatMap(b=>b.tickets);
  assert.equal(new Set(rows.map(o=>o.id)).size,rows.length,'同一委托存在多版');
  for(const id of where.keys()) assert.ok(rows.some(o=>o.id===id && o.kind==='正式装配位'),id+' 无可装配正式件');
  const adapters=sceneFiles.filter((path:string)=>path.endsWith('.js')).map((path:string)=>{
    checkImports(path,code(readFileSync(join(web,path))),adapterImports);
    return fileRecord(path);
  });
  const all=[...adapters,...batches.flatMap(b=>b.files)];
  assert.deepEqual(all.map(file=>file.path).sort(),sceneFiles.map((p:string)=>'web/world/'+p).sort());
  const count=(kind:string)=>rows.filter(row=>row.kind===kind).length;
  const generated=Object.entries(construction).map(([id,entry])=>{
    const path='scene-assets/'+entry.file+'.js';
    const source=adapters.find(a=>a.path==='web/world/'+path);
    assert.ok(source && entry.sites.length && entry.anchor && entry.fallback && entry.version>0,id+' 新增装配规格不完整');
    const assembly=id==='grove' || id==='skyline'?fileRecord('terrain.js'):source;
    return {id,...entry,source,assembly};
  });
  const baseline=againstDraft12(batches);
  return {baseline,generated,finishResponse,totals:{tickets:rows.length,placed:count('正式装配位'),reserve:count('备用'),proof:count('组合验图'),
    files:all.length,bytes:all.reduce((n,r)=>n+r.bytes,0)},adapters,batches};
}

// 只给收件工作站。以纯 JSON 读取离线索引，禁止执行文档脚本，也不把索引和预览复制到发行包。
export function pieceReview(assets:ReturnType<typeof artManifest>) {
  type Row=[number,string,number,number,string,string,string,string,string,string,string];
  const raw=readFileSync(join(project,'docs/M10.14/组件交件/逐件去向.js'),'utf8');
  const {sources,parts}=JSON.parse(raw.replace(/^globalThis\.componentReview = /,'')) as {
    sources:[string,string,string,string][];parts:Row[];
  };
  const tickets=new Map(assets.batches.flatMap(b=>b.tickets.map(t=>[t.id,{...t,batch:b.batch}] as const)));
  const seen=new Set<string>(),registered=new Set<string>(),definitions=new Map<string,string[]>();
  const previews=new Map(sources.map(([b,folder,pic,entry])=>{
    const source=assets.batches.find(s=>s.batch===b);
    assert.ok(source && entry===source.entry && folder==='美术任务板/'+source.folder,b);
    const path=folder+'/'+pic;
    assert.ok(pic && !pic.includes('..') && /\.(webp|png)$/i.test(pic));
    return [b,{path,sha256:digest(readFileSync(join(project,path)))}] as const;
  }));
  assert.equal(previews.size,assets.batches.length);
  const index=parts.map(([i,id,v,receipt,,key,name,,ref,slot,status])=>{
    const [batch]=sources[i]!,ticket=tickets.get(id);
    assert.ok(ticket && ticket.version===v && ticket.receipt===receipt && ticket.batch===batch,key+' 原票或版次不一致');
    assert.ok(!seen.has(key) && ticket.parts.some(p=>p.node.split('(')[0]===key && p.name===name),key+' 缺件或重号');
    seen.add(key);
    if(ticket.kind==='组合验图') assert.ok(!ref && !slot && status==='仅验图',key);
    else {
      const [file,n]=ref.split('#L'),path='scene-assets'+file;
      assert.ok(kits[batch]!.files.includes(path),key+' 工厂未入清单');
      if(!definitions.has(path)) definitions.set(path,code(readFileSync(join(web,path))).split('\n'));
      assert.ok(definitions.get(path)![Number(n)-1]?.includes(key),key+' 工厂引用位置已变');
      if(slot) {
        assert.equal(ticket.kind,'正式装配位',key);
        registered.add(id);
      } else assert.equal(status,ticket.kind==='备用'?'整单备用':'同单未选',key);
    }
    return {key,name,id,v,receipt,batch,ref,slot,status};
  });
  assert.equal(index.length,[...tickets.values()].reduce((n,t)=>n+t.parts.length,0));
  assert.deepEqual(registered,new Set(where.keys()));
  return {sha256:digest(Buffer.from(raw)),previews:Object.fromEntries(previews),index};
}

// 只在最终交付时要求完整收齐。逐单比对票号，补发版、组合验图和同目录分组沿用上面的收件规则。
export function completeDelivery(assets:ReturnType<typeof artManifest>) {
  const snapshot=readFileSync(join(board,'进度.md'),'utf8');
  const headline=/\*\*(\d+) 单（含 (\d+) 单组合验图）/.exec(snapshot);
  assert.ok(headline,'缺少委托总数');
  const accepted=[...acceptedReceipts(snapshot).values()].flatMap(m=>[...m].map(([id,n])=>id+'@'+n));
  const copied=assets.batches.flatMap(b=>b.tickets.map(t=>t.id+'@'+t.receipt));
  assert.equal(accepted.length,Number(headline[1]),'仍有委托未独立验收');
  assert.equal(assets.totals.proof,Number(headline[2]),'组合验图未收齐');
  assert.deepEqual(copied.sort(),accepted.sort(),'正式清单漏收或多收委托');
}

if(import.meta.main) {
  const [verb,file]=process.argv.slice(2);
  if(verb==='--pending' && !file) console.log(JSON.stringify(pendingArt(),null,2));
  else if(verb==='--collect' && file) console.log(collectArt(file).batch+' 已收取核准的运行文件');
  else {
    assert.ok(!verb || verb==='--manifest' && file,'参数应为 --pending、--collect 批次，或 --manifest 清单路径');
    const data=artManifest();
    const review=pieceReview(data);
    if(file) {
      const target=resolve(file);
      mkdirSync(dirname(target),{recursive:true});
      writeFileSync(target,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
    }
    console.log({...data.totals,parts:review.index.length,review:review.sha256});
  }
}
