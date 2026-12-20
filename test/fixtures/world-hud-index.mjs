// 相同种子和机位的原幅对读。直接链接采集目录，不把选择框、数字或人脸标记画进证据。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {worldVersion} from '../../src/world/edition.ts';

const dir=resolve(process.argv[2]),check=process.argv.includes('--check');
const file=f=>join(dir,f),read=f=>JSON.parse(readFileSync(file(f),'utf8'));
const before=read('窄屏镜头改前/hud.json'),after=read('镜头定稿/hud.json');
const review={worldVersion,browser:after.browser,items:[],images:{}};
function photo(path) {
  const data=readFileSync(file(path));
  assert.ok(data.length>2048 && (path.endsWith('.png')?data.subarray(1,4).toString()==='PNG':data.readUInt16BE(0)===0xffd8),path);
  review.images[path]={bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
  return path;
}
for(const run of [before,after]) {
  assert.ok(run.completed && run.worldVersion===worldVersion && run.browser===after.browser);
  assert.equal(run.rows.length,36);
  assert.deepEqual(run.errors,[]);
}
assert.equal(after.picks.length,12);assert.equal(after.returns.length,12);
const issues=r=>r.problems.filter(p=>p.controls.length).length;
const narrow=before.rows.filter(r=>r.file.endsWith('near.png') && r.viewport.width<=760);
assert.equal(narrow.length,10);assert.ok(narrow.every(issues));
review.counts={states:after.rows.length,old:before.rows.filter(r=>r.problems.length).length,
  new:after.rows.filter(r=>r.problems.length).length,oldCamera:before.rows.filter(issues).length,
  nearNarrow:narrow.length,touch:after.picks.filter(p=>p.method==='touch').length,
  mouse:after.picks.filter(p=>p.method==='mouse').length,returned:after.returns.length};
for(const kind of ['near','street','back']) for(const r of after.rows.filter(o=>o.file.endsWith(kind+'.png'))) {
  const old=before.rows.find(o=>o.file===r.file && o.seed===r.seed);
  const {width,height}=r.viewport;
  assert.ok(old && old.layout===r.layout && Math.abs(old.viewWidth-r.viewWidth)<.00001);
  assert.deepEqual(old.stage,r.stage);
  assert.ok(!r.problems.length && r.hit.every(Boolean) && r.panel>0);
  const item={kind,seed:r.seed,viewport:width+' × '+height,width,height,
    stage:r.stage,viewWidth:r.viewWidth,old:old.problems.length,camera:issues(old),
    title:{near:'右转近看',street:'初入街面',back:'简图返回'}[kind],
    before:photo('窄屏镜头改前/'+r.file),after:photo('镜头定稿/'+r.file)};
  if(kind==='near') {
    const person=r.file.replace('near','person');
    const pick=after.picks.find(x=>x.file===person && x.seed===r.seed);
    const back=after.returns.find(x=>x.seed===r.seed && x.width===width && x.height===height);
    assert.ok(pick && back && back.version===0 && back.input.send==='send');
    assert.ok(r.people.some(p=>p.id===pick.id && p.art===pick.art));
    Object.assign(item,{who:pick.role+' · '+pick.id.slice(-4),input:pick.method==='touch'?'触控':'鼠标',
      person:photo('镜头定稿/'+person),flat:photo('镜头定稿/'+r.file.replace('near','flat'))});
  }
  review.items.push(item);
}
for(const [size,shot,note] of [
  ['1366/','forest','雾杉山口的层枝与林隙'],['1366/','forest-north','回望时的前景针叶'],
  ['','ruins-north','长根遗址的林坡、石肩和矮丛'],['','ruins','遗址两侧的林线'],
  ['390/','forest','精简档的山口林隙'],['320/','forest-north','短枝轮廓与前景让视']
]) {
  const old='交付对拍/'+size,now='终版对拍/'+size;
  const r=read(now+'sources.json'),next=r.photos.find(s=>s.name===shot);
  const prior=read(old+'sources.json').photos.find(s=>s.name===shot);
  for(const k of ['seed','angle','route','near'])assert.equal(prior[k],next[k]);
  assert.deepEqual(prior.camera.stage,next.camera.stage);
  const {width,height}=r.viewport;
  review.items.push({kind:'forest',title:note,width,height,viewport:width+' × '+height,seed:next.seed,
    before:photo(old+shot+'-ui.png'),after:photo(now+shot+'-ui.png')});
}
const old=read('梯井原貌二/shaft.json'),now=read('地库终走/shaft.json');
assert.ok(old.completed && now.completed && old.seed===now.seed);
assert.deepEqual(old.actions,now.actions);
for(const row of now.shots) {
  const key=row.file,prior=old.shots.find(r=>r.file===key);
  for(const k of ['layout','foot','section'])assert.equal(row[k],prior[k]);
  const [id,angle]=key.split('.')[0].split('-');
  const level={entry:'门厅',loft:'楼上',cellar:'地下'}[id];
  review.items.push({kind:'shaft',title:level+' · 转向 '+angle,seed:now.seed,width:1280,height:800,viewport:'1280 × 800',
    before:photo('梯井原貌二/'+key),after:photo('地库终走/'+key)});
}
for(let i=0;i<4;i++) review.items.push({kind:'shaft',title:'直梯接直跑 · 转向 '+i,seed:'小巷的蓝布',width:1280,height:800,viewport:'1280 × 800',
  before:photo('交付镜头/shaft-'+i+'.jpg'),after:photo('终版镜头/shaft-'+i+'.jpg')});
for(const [kind,from,to,label,title] of [
  ['ridge','岩脊改前','岩脊终版','ridge.3','桥头回望 · 岩床与断口'],
  ['ridge','岩脊改前','岩脊终版','peak.1','坡顶侧看 · 错台与脊线'],
  ['ridge','林缘分枝二','岩脊终版二','peak','临近山口 · 前景峰肩'],
  ['cellar','paint-wall-after1','地库终版','cellar','储藏间 · 罐架和地面'],
  ['cellar','paint-wall-after1','地库终版','cellar.1','储藏间 · 梯口侧墙'],
  ['cellar','paint-wall-after2','地库同刻','cellar.1','器物库 · 绞轮与铁箅'],
  ['cellar','paint-wall-after2','地库同刻','cellar.2','器物库 · 转角入井']
]) {
  const a=read(from+'/log.json'),b=read(to+'/log.json');
  for(const k of ['seed','pack','width','height','weather','hidden']) assert.deepEqual(a[k],b[k]);
  assert.deepEqual(b.hidden,[]);assert.deepEqual(b.errors,[]);
  const l=a.log.find(p=>p.label===label),r=b.log.find(p=>p.label===label);
  for(const k of ['file','version','scene','foot','weather','source','ground']) assert.deepEqual(l[k],r[k]);
  assert.deepEqual(a.actions.slice(0,l.version),b.actions.slice(0,r.version));
  const {width,height,seed}=b;
  review.items.push({kind,title,seed,width,height,viewport:width+' × '+height,foot:r.foot.key,
    before:photo(from+'/'+l.file),after:photo(to+'/'+r.file)});
}
const template=readFileSync(join(import.meta.dirname,'world-hud-index.html'),'utf8');
const html=template.replace('__REVIEW__',()=>JSON.stringify(review).replaceAll('<','\\u003c'));
for(const [name,data] of [['镜头对照.json',JSON.stringify(review,null,2)+'\n'],['镜头对照.html',html]]) {
  if(check) assert.ok(readFileSync(file(name),'utf8')===data,name+' 内容有变动');
  else writeFileSync(file(name),data,{flag:'wx'});
}
if(check) {
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try{
    for(const width of [1366,390,320]) {
      const page=await browser.newPage({viewport:{width,height:844}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(pathToFileURL(file('镜头对照.html')).href);
      for(const kind of new Set(review.items.map(s=>s.kind))) {
        await page.selectOption('#kind',kind);
        assert.equal(await page.locator('#shot option').count(),review.items.filter(i=>i.kind===kind).length);
        await page.click('#more');
        await page.locator('figure img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
      if(width===1366) await page.evaluate(async paths=>{
        for(const path of paths) {
          const img=new Image();img.src=path;await img.decode();
          if(!img.naturalWidth || !img.naturalHeight) throw new Error(path);
        }
      },Object.keys(review.images));
      assert.deepEqual(errors,[]);await page.close();
    }
  }finally{await browser.close();}
}
console.log(review.items.length,'组',Object.keys(review.images).length,'幅',review.counts,check?'离线核对通过':'已登记');
