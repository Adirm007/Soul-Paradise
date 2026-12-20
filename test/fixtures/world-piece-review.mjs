// 将原始检视格、最新版逐件去向、现场节点、合批输入及自制装配放在同一个可离线查阅的索引中。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname,join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {worldVersion} from '../../src/world/edition.ts';

const dest=process.argv[2],check=process.argv.includes('--check');
assert.ok(dest,'请指定本批实景目录');
const base=dirname(resolve(dest)),field=basename(dest);
const read=f=>readFileSync(join(base,f),'utf8');
const parse=f=>JSON.parse(read(f));
const hash=b=>createHash('sha256').update(b).digest('hex');
const digest=f=>hash(readFileSync(join(base,f)));
const pieces=parse(field+'/scene-pieces.json'),sites=parse(field+'/scene-sites.json');
const scene=parse(field+'/scene-cost.json'),art=parse(field+'/scene-art.json');
for(const row of [pieces,sites,scene]) assert.equal(row.worldVersion,worldVersion);
assert.ok(sites.completed && scene.completed);
assert.deepEqual(pieces.unexpected,[]);
assert.equal(sites.pieceReview.sha256,pieces.ledger);
const review=readFileSync('docs/M10.14/组件交件/逐件去向.js');
assert.equal(hash(review),pieces.ledger);
const {parts:ticket,sources}=JSON.parse(review.toString('utf8').replace(/^globalThis\.componentReview = /,''));
const atlas='单件核图/',audit=parse(atlas+'index.json');
const notes=Object.fromEntries(read(atlas+'逐页审阅.tsv').trim().split(/\r?\n/).slice(1).map(line=>{
  const i=line.indexOf('\t');
  assert.ok(i>0);
  return [line.slice(0,i)+'.png',line.slice(i+1)];
}));
const sheets={};
assert.equal(Object.keys(notes).length,audit.sheets.length);
for(const {id,sha256} of audit.sheets){
  const file=id+'.png',b=readFileSync(join(base,atlas+file));
  assert.equal(hash(b),sha256,file);
  assert.ok(notes[file] && b.subarray(1,4).toString()==='PNG');
  sheets[file]={sha256,w:b.readUInt32BE(16),h:b.readUInt32BE(20),note:notes[file]};
}
const seen=new Set(),views=new Map(),frames={};
for(const shot of [...scene.costs,...sites.costs]){
  const key=shot.name;
  assert.ok(!views.has(key));views.set(key,shot);
  frames[key]={file:field+'/'+key+'.jpg',sha256:digest(field+'/'+key+'.jpg'),title:shot.title,seed:shot.seed,
    width:shot.width,angle:shot.angle,mode:shot.mode,foot:shot.foot};
}
function checked(key,sha) {
  assert.equal(frames[key]?.sha256,sha,key);
  return views.get(key);
}
const native=art.generated.map(({id,name,version,anchor,fallback,assembly})=>{
  const {mount,shot,sha256}=sites.generated[id],actual=checked(shot,sha256);
  assert.ok(actual.components.some(c=>c.part===id && c.site===mount.site && c.version===version));
  assert.equal(hash(readFileSync(assembly.path)),assembly.sha256,id);
  return {id,name,version,anchor,fallback,assembly,shot,site:mount.site,at:mount.at};
});
assert.equal(native.length,17);
const byKey=new Map(pieces.parts.map(p=>[p.key,p]));
assert.equal(byKey.size,audit.rows.length);
assert.equal(ticket.length,audit.rows.length);
const totals={},positions=new Set(),changes=[],missing=[];
function limit(k) {
  if(k==='LIT_04_3') return '仅光晶落地时装托，不能用箱上光晶代替。';
  if(k==='LIT_05_3') return '仅把树脂系在容器上时挂网，地面树脂不挂。';
  if(k.startsWith('WAL_')) return '按真实层高、余墙宽度、墙料与门窗排段，整面墙出现不证明这一种墙段出现。';
  if(k.startsWith('TRE_')) return '树形受岸向、干湿、坡度、周围净距与取种限制，不能据林带推定。';
  if(k.startsWith('STR_06')) return '招牌按门面种子选择一种剪影，不以同架上的另一种剪影代证。';
  throw new Error('未说明的缺镜 '+k);
}
const rows=audit.rows.map((v,i)=>{
  const [source,id,version,receipt,group,key,name,spec,ref,slot,status]=ticket[i];
  const p=byKey.get(key),batch=sources[source][0];
  assert.deepEqual([v.index,v.batch,v.order,v.version,v.node,v.label],[i+1,batch,id,version,key,name]);
  assert.deepEqual([p.batch,p.id,p.v,p.receipt,p.key,p.name,p.ref,p.slot,p.status],[batch,id,version,receipt,key,name,ref,slot,status]);
  assert.ok(!seen.has(key));seen.add(key);
  const r={n:v.index,key,id,v:version,receipt,batch,group,name,status,spec,ref,slot};
  if(status!==v.state || slot!==v.site){
    changes.push(key);
    r.original={status:v.state,slot:v.site};
  }
  const count=k=>{totals[k]=(totals[k]??0)+1;};
  count(status);
  if(!v.sheet) {
    assert.equal(status,'仅验图');
    assert.equal(hash(readFileSync(v.proof)),v.sha256,v.proof);
    const file=atlas+'验图原件取景/'+key+'.png';
    return {...r,proof:{file,sha256:digest(file),source:v.proof,sourceSHA:v.sha256},kind:'验图原稿'};
  }
  const {sheet,cell,size,faces,materials,maps,projection,controls}=v;
  const [x,y,w,h]=cell,board=sheets[sheet],place=sheet+'/'+cell;
  assert.ok(!positions.has(place) && board && x>=0 && y>=0 && w>0 && h>0 && x+w<=board.w && y+h<=board.h,place);
  positions.add(place);
  assert.ok(v.raster.pixels>0 && !v.issues.length && size.every(num=>Number.isFinite(num)&&num>=0),key);
  Object.assign(r,{sheet,cell,size,faces,materials,maps,projection,controls});
  if(p.instance) {
    const {basis,shot,site,sha256}=p.instance,view=checked(shot,sha256);
    assert.ok(slot && ['node','merged'].includes(basis));
    const records=view.sites.filter(m=>m.site===site && m.orders.includes(id+'@'+version) && m.world &&
      m[basis==='node'?'named':'inputs']?.includes(key));
    assert.ok(records.length,'没有相符的实际挂点 '+key);
    r.kind=basis==='node'?'有具名节点':'有合批输入';
    r.instance={basis,shot,site,at:records[0].world.position};
  } else if(slot) {
    r.kind='未取到分件';r.limit=limit(key);missing.push(key);
  } else r.kind='未装配';
  count(r.kind);
  return r;
});
assert.equal(positions.size,4738);
assert.equal(rows.length,4744);
assert.equal(missing.length+sites.pieceReview.matched,totals['留用']+totals['本版转用']);
assert.deepEqual(missing.toSorted(),sites.pieceReview.missing.toSorted());
const data={worldVersion,ledger:pieces.ledger,field,sheets,frames,totals,changes,missing,native,rows};
const save=(name,text)=>{
  if(check) assert.ok(read(name)===text,'需重新生成 '+name);
  else writeFileSync(join(base,name),text,{flag:'wx'});
};
const src=JSON.stringify(data);
save('逐件核对.json',src+'\n');
const template=readFileSync(join(import.meta.dirname,'world-piece-review.html'),'utf8');
save('逐件核对.html',template.replace('__PIECES__',()=>src.replaceAll('<','\\u003c')));
console.log({worldVersion,totals,sheets:Object.keys(sheets).length,changes,missing,scenes:views.size,check});
if(check) {
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try {
    const errors=[];
    for(const width of [1366,390,320]) {
      const p=await browser.newPage({viewport:{width,height:844}});
      p.on('pageerror',e=>errors.push(e.message));
      p.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED') errors.push(r.url());});
      await p.goto(pathToFileURL(join(base,'逐件核对.html')).href);
      for(const kind of ['有具名节点','有合批输入','未取到分件','未装配','验图原稿','自制装配']) {
        if(kind==='未取到分件'&&!missing.length) continue;
        await p.selectOption('#state',kind);
        await p.locator('#rows button').first().click();
        await p.locator('#detail img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),kind+' '+width);
      }
      await p.selectOption('#state','');
      for(const key of ['BRG_05C_1','WAY_12_3','TST_06_1','WAL_05A_4','TY-no-match']) {
        await p.fill('#search',key);
        assert.equal(await p.locator('#rows button').count(),key.startsWith('TY')?0:1);
      }
      await p.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
