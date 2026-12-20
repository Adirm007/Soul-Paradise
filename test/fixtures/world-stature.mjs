// 手记用正式录制的浏览器时钟、实际姿势和足点。原格只以 CSS 取景，不另存修改图。
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {relative,resolve,sep,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {faces,idleSlots,rectAt} from '../../web/world/characters/motion.js';
import {worldVersion} from '../../src/world/edition.ts';

const [dir,...names]=process.argv.slice(2),verify=names.includes('--check');
assert.ok(dir && names.length);
const root=resolve(dir),atlas=resolve('web/world/characters/traveler.png');
const rel=file=>relative(root,file).split(sep).join('/');
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const raw=f=>JSON.parse(readFileSync(f,'utf8'));
const round=v=>Math.round(v*1000)/1000;
const sheets=[];
for(const name of names.filter(n=>n!=='--check')) {
  assert.match(name,/^[\p{L}\p{N}_-]+$/u);
  const file=join(root,name,'timeline.json');
  const t=raw(file),h=t.idleTrace,full=!!h.samples[0].pixel;
  assert.ok(t.complete && !t.errors.length && t.worldVersion===worldVersion);
  assert.deepEqual(h.idleSlots,idleSlots);
  const p=h.samples.filter(v=>v.role==='player');
  assert.ok(p.at(-1).ms-p[0].ms>=9600);
  assert.equal(new Set(p.map(v=>v.foot)).size,1);
  const boots=h.cells[0].boot;
  assert.ok(boots.length===48*4 && boots.some(n=>n>0));
  for(const c of h.cells) {
    assert.equal(c.bottom,44);
    assert.deepEqual(c.boot,boots);
    assert.ok(Math.abs(c.projectedHeight-h.scale*c.rows)<1e-5);
  }
  const cycles=[];
  if(full) {
    assert.equal(new Set(p.map(v=>v.pixel.join('/'))).size,1);
    const first=Math.ceil(p[0].displayMs/100);
    const frames=t.frames.map(f=>f.time*1000-h.start);
    for(let i=0;i<96;i++) {
      const group=p.filter(a=>Math.floor(a.displayMs/100)===first+i);
      const slot=(p[0].slot+first-Math.floor(p[0].displayMs/100)+i)%48;
      const pose=idleSlots[slot];
      for(const a of group) {
        assert.equal(a.slot,slot);
        assert.equal(a.pose,pose);
        assert.equal(a.action,'idle');
      }
      const cell={cycle:1+Math.floor(i/48),slot,pose,readings:group.length};
      if(group.length) {
        const nearest=group.reduce((a,b)=>Math.abs(a.displayMs%100-50)<Math.abs(b.displayMs%100-50)?a:b);
        const index=frames.reduce((prev,stamp,j)=>Math.abs(stamp-nearest.ms)<Math.abs(frames[prev]-nearest.ms)?j:prev,0);
        const delta=round(frames[index]-nearest.ms);
        Object.assign(cell,{ms:round(nearest.ms),displayMs:round(nearest.displayMs),delta});
        // 合成帧时间和显示时钟是两种测量。只给 50 ms 内的时间近邻，不声称照片逐像素相等。
        if(Math.abs(delta)<=50) cell.frame=t.frames[index].file;
      }
      cycles.push(cell);
    }
  }
  const shots=t.events.filter(e=>['idle','idle-near','idle-again'].includes(e.name)).map(e=>{
    const camera=e.camera,actor=camera.actors.find(a=>a.role==='player');
    const c=h.cells.find(x=>x.key===actor.face+'/'+actor.pose);
    const image=name+'/'+e.name+'.map.png';
    assert.ok(actor.isSprite && existsSync(join(root,image)));
    assert.equal(actor.foot,p[0].foot);
    const px=c?actor.displayHeight*c.rows/actor.box[1]:null;
    return {name:e.name,image,viewport:camera.viewport,viewWidth:round(camera.viewWidth),angle:camera.angle,
      pose:actor.pose,face:actor.face,foot:actor.foot,point:actor.pixel,px:px==null?null:round(px),
      ratio:px==null?null:round(px/camera.viewport[1]*100),platform:camera.platform,
      doors:camera.aperture?.map(d=>({side:d.side,height:d.clearHeight,pixels:round(d.projectedHeight),top:d.top,foot:d.foot}))};
  });
  if(shots.length===3) {
    assert.ok(shots[1].viewWidth<shots[0].viewWidth && shots[0].viewWidth===shots[2].viewWidth);
    assert.equal(shots[2].angle,shots[0].angle);
  }
  const min=Math.min(...h.cells.map(c=>c.mapFraction)),max=Math.max(...h.cells.map(c=>c.mapFraction));
  const toTicks=which=>cycles.filter(c=>!c[which]).map(c=>[c.cycle,c.slot]);
  sheets.push({name,seed:t.seed,source:rel(file),sha256:hash(file),mapHeight:h.mapHeight,width:t.width,full,
    elapsed:round(h.duration),samples:p.length,poses:h.cells.map(c=>c.key),rows:h.cells.map(c=>c.rows),
    sole:hashBuffer(boots),foot:p[0].foot,screen:p[0].pixel,min:round(min*100),max:round(max*100),shots,
    missing:toTicks('readings'),noCapture:toTicks('frame'),cycles});
}
function hashBuffer(bytes){return createHash('sha256').update(Uint8Array.from(bytes)).digest('hex');}
const ready=sheets.filter(s=>s.full),street=sheets.find(s=>s.shots.length===3);
assert.ok(ready.length && street && street.shots[0].doors?.length,'需包含同层门洞、原景、近看和回位');
assert.ok(ready.some(s=>s.missing.length===0),'至少一套实测须有同相位的连续两轮');
const data={worldVersion,sheets,traveler:rel(atlas),sha256:hash(atlas),market:rel(resolve('docs/art-review-01/maps/market.png')),
  poses:faces.map(f=>Array.from({length:10},(_,i)=>rectAt(f,i)))};
const packed=JSON.stringify(data).replaceAll('<','\\u003c');
const html=readFileSync(new URL('./world-stature.html',import.meta.url),'utf8').replace('__STATURE__',()=>packed);
const save=(f,text)=>{
  if(verify) assert.ok(readFileSync(join(root,f),'utf8')===text,f+' 与原始资料不一致');
  else writeFileSync(join(root,f),text,{flag:'wx'});
};
save('靴底与比例.json',JSON.stringify(data,null,2)+'\n');
save('靴底与比例.html',html);

if(verify) {
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try {
    for(const width of [1366,390,320]) {
      const page=await browser.newPage({viewport:{width,height:844}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('requestfailed',r=>errors.push(r.url()));
      await page.goto(pathToFileURL(join(root,'靴底与比例.html')).href);
      await page.waitForSelector('[data-slot]');
      for(const s of ready) {
        await page.selectOption('select',s.name);
        assert.equal(await page.locator('[data-slot]').count(),96);
        await page.locator('[data-slot]:enabled').last().click();
        await page.waitForFunction(()=>document.querySelector('#movie')?.naturalWidth>0);
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
        Array.from(document.images).every(i=>i.naturalWidth>0)));
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally {await browser.close();}
}
for(const s of sheets) console.log(s.name,s.poses.length,'姿势',s.elapsed,'ms',
  [s.min,s.max],s.full?['未读时位',s.missing,'合成图空档',s.noCapture]:['早期记录无播放时钟']);
