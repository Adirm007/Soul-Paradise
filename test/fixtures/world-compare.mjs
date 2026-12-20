// 同一种子和取景动作。楼面、路网和天气一律采用各版实测，不把局部构图变化当作视宽。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,relative,sep,join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {worldVersion} from '../../src/world/edition.ts';

const [dir,mode]=process.argv.slice(2);
assert.ok(dir && (!mode || mode==='--check'));
const base=resolve(dir);
const rel=path=>relative(base,path).split(sep).join('/');
const old=rel('docs/art-review-01/maps')+'/';
const bytes=path=>readFileSync(resolve(base,path));
const digest=b=>createHash('sha256').update(b).digest('hex');
const load=path=>JSON.parse(bytes(path).toString('utf8'));
const save=(file,raw)=>{
  if(mode) assert.equal(digest(bytes(file)),digest(raw),'索引与原件不符 '+file);
  else writeFileSync(join(base,file),raw,{flag:'wx'});
};
function picture(path,size,element=false) {
  const b=bytes(path);
  assert.equal(b.subarray(1,4).toString(),'PNG');
  const width=b.readUInt32BE(16),height=b.readUInt32BE(20);
  // clientWidth/clientHeight 取整，Playwright 截取元素时向外取整。原图和界面都不裁切。
  if(element) assert.ok([width,height].every((v,i)=>v===size[i] || v===size[i]+1),path);
  else assert.deepEqual([width,height],size,path);
  return {path,width,height,css:element?size:undefined,sha256:digest(b)};
}
const before=load(old+'sources.json'),scale=load('../scale-actual.json');
assert.equal(before.worldVersion,'0.4.0-draft.12');
assert.equal(before.photos.length,6);
assert.equal(scale.worldVersion,worldVersion);
assert.equal(scale.rows.length,100);
const seen=new Map(),groups=[],compare=[],sources=[];
const measure=(key,viewWidth)=>{
  const values=scale.rows.map(row=>row[key].net/viewWidth);
  const goal=scale.rows[0][key].goal;
  assert.equal(goal,key==='town'?5:4);
  assert.ok(values.every(Number.isFinite));
  const short=scale.rows.filter((row,i)=>values[i]<goal);
  return {goal,min:Math.min(...values),max:Math.max(...values),
    mean:values.reduce((a,b)=>a+b)/values.length,below:short.length,
    seeds:short.map(row=>row.seed)};
};
for(const width of [1920,1366,390,320]) {
  const prefix=width===1920?'':width+'/',file=prefix+'sources.json',s=load(file);
  const {viewport,photos,chrome}=s;
  assert.ok(s.completed && !s.errors.length && s.worldVersion===worldVersion);
  assert.equal(viewport.width,width);
  assert.equal(photos.length,width===1920?22:9);
  sources.push({file,sha256:digest(bytes(file)),chrome,viewport});
  const samples=[];
  for(const p of photos) {
    const {name,angle,near,seed,section,version,layout,foot,camera:c}=p;
    const actor=c.actors.find(a=>a.role==='player');
    assert.ok(actor && !c.moving && c.actors.every(a=>a.isSprite));
    const signature={name,seed,angle,near,section,layout,foot,version,face:actor.face};
    if(width===1920) seen.set(name,signature);
    else assert.deepEqual(signature,seen.get(name),'现场或朝向不一致 '+name);
    const map=picture(prefix+name+'.png',c.stage,true);
    const full=picture(prefix+name+'-ui.png',[width,viewport.height]);
    samples.push({...signature,map,full,site:c.title,quality:c.quality,weather:p.weather.kind,
      source:p.source,units:c.actors.length,viewWidth:c.viewWidth,deck:p.deck});
  }
  for(const section of new Set(samples.map(p=>p.section))) {
    const rows=samples.filter(p=>p.section===section&&!p.near);
    assert.deepEqual(rows.map(r=>r.angle),[0,1,2,3]);
    assert.equal(new Set(rows.map(r=>r.face)).size,4);
    for(const row of rows) assert.deepEqual(row.foot,rows[0].foot);
  }
  const normal=samples.filter(p=>!p.near && /^(street|forest)/.test(p.name));
  const viewWidth=normal[0].viewWidth;
  assert.ok(normal.length===8 && normal.every(p=>Math.abs(p.viewWidth-viewWidth)<1e-6));
  groups.push({width,viewWidth,samples,town:measure('town',viewWidth),wild:measure('wild',viewWidth)});
}
for(const row of before.photos) {
  const sample=groups[0].samples.find(p=>p.name+'.png'===row.file);
  for(const k of ['seed','near','angle']) assert.equal(row[k],sample[k]);
  compare.push({name:sample.name,site:row.site,map:picture(old+row.file,[1454,969]),
    full:row.all?picture(old+'street-ui.png',[1920,1080]):undefined});
}
const data={worldVersion,sources,compare,groups,scaleSHA:digest(bytes('../scale-actual.json'))};
save('比对.json',JSON.stringify(data,null,2)+'\n');
const page=readFileSync(join(import.meta.dirname,'world-compare.html'),'utf8')
  .replace('../交付镜头/index.html',basename(base)==='终版对拍'?'../终版镜头/index.html':'../交付镜头/index.html')
  .replace('__DATA__',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
save('index.html',page);
if(mode) {
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try {
    const errors=[];
    for(const vw of [1366,390,320]) {
      const p=await browser.newPage({viewport:{width:vw,height:844}});
      p.on('pageerror',e=>errors.push(e.message));
      p.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED') errors.push(r.url());});
      p.on('request',r=>{if(!r.url().startsWith('file:')) errors.push(r.url());});
      await p.goto(pathToFileURL(join(base,'index.html')).href);
      const check=async()=>{
        await p.evaluate(()=>Promise.all([...document.images].filter(i=>i.offsetWidth).map(i=>i.decode())));
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      };
      await check();
      for(const w of [320,390,1366,1920]) {
        await p.selectOption('#width',String(w));
        await p.click('[data-name="forest-north"]');
        await check();
        await p.click('#full');
        await check();
        await p.click('#map');
      }
      for(const q of compare) {
        await p.click('[data-name="'+q.name+'"]');
        await check();
        assert.equal(await p.locator('#old:visible img').count(),1);
      }
      await p.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
for(const g of groups) console.log(g.width,g.samples.length,'组 · 外景视宽',g.viewWidth,'低于建议 城',g.town.below,'野',g.wild.below);
