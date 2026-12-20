// verify:docs 查根目录、docs 顶层与设计书。这里补 M10.14 图册、分册、交件及取证目录。
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join,dirname,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {worldVersion} from '../../src/world/edition.ts';

const base=resolve('docs/M10.14'),q=join(base,'联验-draft13');
const txt=f=>readFileSync(f,'utf8'),json=f=>JSON.parse(txt(f));
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const report=join(base,'../M10.14-统一联验.md');
const {release,tavern}=json(join(q,'交付摘要.json'));
const manifest=json(join('release',release.manifest.path));
assert.equal(release.version,worldVersion);
assert.equal(sha(join('release',release.manifest.path)),release.manifest.sha256);
for(const file of ['README.md','docs/M12-发行与维护.md',report]){
  assert.ok(txt(file).includes(release.zip.sha256),'压缩包摘要过期 '+file);
}
const guideTable=txt('docs/M12-发行与维护.md').split('## 入口和存档')[0];
for(const f of [release.zip,release.manifest,release.assets,...tavern.filter(f=>!f.path.endsWith('.js'))]){
  const line=guideTable.split(/\r?\n/).find(l=>l.includes(f.sha256));
  assert.ok(line?.includes(f.bytes.toLocaleString('en-US')),'发行表缺少字节数或摘要 '+f.path);
}
const images=json(join(base,'sources.json')).images;
const pageHTML=txt(join(base,'index.html')),guide=txt(join(base,'README.md'));
const expected=Array.from('ABCDEFGH').flatMap(group=>[1,2,3,4].map(n=>group+n));
assert.deepEqual(images.map(i=>i.id),expected);
assert.equal(new Set(images.map(i=>i.sha256)).size,32);
for(const item of images) {
  assert.equal(item.file,'refs/'+item.id+'.jpg');
  assert.equal(sha(join(base,item.file)),item.sha256);
  assert.ok(item.source && item.url && item.via && item.code && pageHTML.includes(JSON.stringify(item)),item.id);
  assert.ok(guide.includes('['+item.id+']('+item.file+')'),item.id);
  assert.ok(!manifest.files.some(f=>f.sha256===item.sha256),'参考图混入发行物 '+item.id);
}
const {version,author,usage,origin,files:roster}=json(join(base,'角色交件/角色资源.json'));
const assets=json(join('release',release.assets.path));
assert.equal(sha(join('release',release.assets.path)),release.assets.sha256);
assert.deepEqual(assets.characters,{version,author,usage,origin,files:roster});
assert.equal(roster.length,39);
assert.equal(new Set(roster.map(r=>r.path)).size,39);
for(const r of roster){
  assert.equal(sha(r.path),r.sha256);
  assert.ok(manifest.files.some(f=>f.path===r.path && f.bytes===r.bytes && f.sha256===r.sha256),r.path);
}
const routes=json(join(q,'route-index.json')),entry=join(q,'index.html');
const dirs=[base,join(base,'角色交件'),join(base,'组件交件'),q,join(q,'单件核图')];
const docs=[report,...dirs.flatMap(d=>readdirSync(d).filter(n=>n.endsWith('.md')).map(n=>join(d,n)))];
let links=0,anchors=0;
const missing=[];
for(const f of docs){
  for(const [,url] of txt(f).matchAll(/\[[^\]]*\]\(([^)]+)\)/g)){
    if(/^(?:[a-z]+:|#)/i.test(url))continue;
    const [href,anchor]=decodeURIComponent(url).split('#');
    const path=resolve(dirname(f),href);
    if(!existsSync(path)){missing.push([relative(base,f),url]);continue;}
    links++;
    if(path===entry && anchor){
      const [line,clip]=anchor.split('-').map(Number);
      assert.ok(routes.clips[clip-1]?.lines.includes(line),'视频跳转失效 '+url);
      anchors++;
    }
  }
}
assert.deepEqual(missing,[]);
assert.ok(anchors>=8);
console.log({docs:docs.length,links,anchors,images:images.length,characterFiles:roster.length});
const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
try{
  const errors=[];
  for(const width of [1366,320]){
    const page=await browser.newPage({viewport:{width,height:844}});
    await page.context().setOffline(true);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push(r.url());});
    for(const file of ['index.html','角色交件/index.html','组件交件/逐件去向.html']){
      const path=join(base,file);
      await page.goto(pathToFileURL(path).href);
      if(file==='index.html'){
        assert.equal(await page.locator('details[id^="doc-"]').count(),5);
        assert.equal(await page.locator('#nav > *').count(),8);
        for(let i=0;i<8;i++){
          await page.locator('#nav > *').nth(i).click();
          for(let k=0;k<4;k++){
            await page.locator('#strip > *').nth(k).click();
            const image=await page.locator('#hero').evaluate(async el=>{
              await el.decode();
              return [el.alt,el.naturalWidth,el.naturalHeight];
            });
            assert.equal(image[0],images[4*i+k].caption);
            assert.ok(image[1]>0 && image[2]>0);
          }
        }
      }else if(file.startsWith('角色')){
        await page.waitForFunction(()=>document.querySelector('#residents').children.length>=32);
        assert.equal(await page.locator('#residents > *').count(),32);
      }else{
        assert.equal(await page.evaluate(()=>globalThis.componentReview.parts.length),4744);
      }
      for(const url of await page.locator('a[href]').evaluateAll(els=>els.map(e=>e.getAttribute('href')))){
        if(!url || /^(?:[a-z]+:|#)/i.test(url))continue;
        assert.ok(existsSync(resolve(dirname(path),decodeURIComponent(url.split('#')[0]))),file+' '+url);
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' 溢出 '+width);
    }
    await page.close();
    console.log('离线图册、角色与组件目录通过',width);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
