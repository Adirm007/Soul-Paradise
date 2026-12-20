// 汇总独立实走和同一轮 UI 测试的影片。保留原帧、时间与收支，不把网络回执当作画面时刻。
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,existsSync,statSync} from 'node:fs';
import {dirname,relative,resolve,sep,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {worldVersion} from '../../src/world/edition.ts';

const src=process.argv[2],checking=process.argv.includes('--check');
const encoder=!checking && process.argv.includes('--encode-missing')?(await import('./world-film.ts')).encodeFilm:null;
assert.ok(src,'需要取证目录中的批次文件');
const root=dirname(resolve(src));
const config=JSON.parse(readFileSync(src,'utf8'));
assert.equal(config.worldVersion,worldVersion);
const titles=['城街与同名门','野地与遭遇','插灯三支','远地交接','晴雨雾雪','二维人物','提案与撤回','双端恢复'];
const clips=[],refs=[],paths=new Set();
function local(path) {
  const file=resolve(root,path);
  const rel=relative(root,file);
  assert.ok(rel && !rel.startsWith('..'+sep) && rel!=='..' && resolve(rel)!==rel,'越出取证目录 '+path);
  return file;
}
const get=path=>JSON.parse(readFileSync(local(path),'utf8'));
function hash(path) {
  const bytes=readFileSync(local(path));
  return {bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
}
const rounded=n=>Math.round(n*1000)/1000;
function recording(row,dir) {
  if(row.omit?.includes(dir)) return;
  assert.ok(!paths.has(dir),dir);
  paths.add(dir);
  const file=dir+'/timeline.json',r=get(file),frames=r.frames;
  assert.ok(r.worldVersion===worldVersion && (r.complete??r.closed) && !r.errors.length,'未通过的录制 '+dir);
  assert.ok(frames.length>=2,dir);
  const names=new Set(readdirSync(local(dir+'/frames')).filter(f=>f.endsWith('.jpg')));
  // 以前的一条录像在时间表关闭后收到一个尾帧。只允许配置明写的差额，不猜时间。
  const tail=row.unloggedEnd??0;
  assert.equal(names.size,frames.length+tail,dir+' 帧清点');
  // 旧隔离宿主目录中也有失败的录制。只为本批明确选中的成功时间线补编码。
  if(encoder && !existsSync(local(dir+'/route.mp4'))) {
    assert.equal(tail,0);
    encoder(local(dir),frames);
  }
  const plan=dir+'/frames.txt';
  const list=readFileSync(local(plan),'utf8').trimEnd().split(/\r?\n/);
  assert.equal(list.length,names.size*2+1,plan);
  const starts=[];
  let playTime=0,inversions=0;
  for(let i=0;i<names.size;i++){
    const jpg=String(i).padStart(6,'0')+'.jpg';
    assert.ok(names.has(jpg) && list[2*i]==="file 'frames/"+jpg+"'",plan);
    const d=Number(list[2*i+1].match(/^duration ([0-9.e+-]+)$/)?.[1]);
    assert.ok(Number.isFinite(d)&&d>0,plan);
    if(i+1<frames.length){
      const dt=frames[i+1].time-frames[i].time;
      if(dt<0) inversions++;
      assert.ok(Math.abs(d-Math.max(.001,dt))<1e-6,plan+' '+i);
    }
    starts.push(playTime);
    playTime+=d;
  }
  assert.equal(list.at(-1),list.at(-3));
  for(const [i,f] of frames.entries()) {
    const name=String(i).padStart(6,'0')+'.jpg';
    assert.equal(f.file,'frames/'+name);
    assert.ok(names.has(name) && Number.isFinite(f.time),f.file);
  }
  const seconds=i=>rounded(starts[i]);
  const points=[];
  const jump=(label,index,info={})=>{
    if(!Number.isInteger(index) || index<0 || index>frames.length) return;
    const nearest=Math.min(index,frames.length-1);
    points.push({label,index:nearest,t:seconds(nearest),end:index!==nearest||undefined,...info});
  };
  const actors=new Set();
  for(const e of r.events??[]) {
    for(const a of e.camera.actors) {
      assert.equal(a.isSprite,true);
      if(a.art) actors.add(a.art);
    }
    const image=dir+'/'+e.name+'.png',map=dir+'/'+e.name+'.map.png';
    assert.ok(existsSync(local(image)) && existsSync(local(map)),e.name);
    jump(e.name,e.frameIndex,{scope:'photo',image,map,version:e.state.version,
      layout:e.layout,mode:e.camera.quality,angle:e.camera.angle,near:e.camera.near,
      deck:e.deck,foot:e.foot,sky:e.weather?.kind,source:e.source,branch:e.branch,
      landmark:e.landmarkText});
  }
  const calls=r.calls??r.actions.map(a=>({...a,op:'act',after:a.frameIndex,receipt:{...a,version:a.step?.version}}));
  // 替换内容的跨区履约另存了完整行动和稳定后拍下的九张图。以同一动作号配对，
  // 回执时位只指向录像中的近邻帧，实际稳定画面保留独立链接。
  const witness=config.witness?.[dir];
  let aligned;
  if(witness) {
    const raw=get(witness),acted=calls.filter(c=>c.op==='act');
    assert.ok(raw.completed && !raw.errors.length && raw.worldVersion===worldVersion && raw.seed===r.seed);
    assert.equal(raw.steps.length,acted.length);
    for(const [i,c] of acted.entries()) {
      const {step,layout,action}=raw.steps[i],b=c.receipt;
      assert.ok(b.ok && b.version===i+1 && c.expected===i && c.type===action.type &&
        b.layout===layout && c.actionId===step.actionId && c.after>=0 && c.after<=frames.length);
      for(const k of ['actionId','version','ticks','souls','sanity','scenePath','path','crossing'])
        assert.deepEqual(b.step[k],step[k],dir+' '+(i+1)+' '+k);
    }
    const names={first:'初到',remains:'残魂',storage:'寄存',handover:'交班',reply:'回应',
      revisit:'重访',reunion:'会合',collected:'取回',paid:'结清'};
    const photos=[];
    for(const e of raw.events) {
      const c=acted[e.version-1],b=c.receipt,{x,y,z}=b.foot;
      assert.equal(b.section,e.site);
      assert.equal([x,y,z].join(','),e.foot);
      for(const k of ['layout','deck','version','jug','ticks','source']) assert.equal(b[k],e[k],k);
      assert.equal(b.weather.kind,e.weather);
      const image=dirname(witness).replaceAll('\\','/')+'/'+e.name+'.png';
      photos.push({image,version:e.version,...hash(image)});
      jump(names[e.name]??e.name,c.after,{scope:'receipt-photo',image,version:e.version,
        layout:e.layout,foot:b.foot,deck:b.deck,sky:e.weather,source:e.source,action:c.actionId});
    }
    aligned={witness,steps:acted.length,photos,...hash(witness)};
  }
  let lost=0,accepted=0;
  for(const a of calls) {
    const b=a.receipt;
    if(a.lost) lost++;
    if(!b || !['open','act','fork'].includes(a.op) || b.ok===false) continue;
    if(a.op==='act' && b.step?.version!==undefined && b.step.version===b.version) accepted++;
    const step=b.step??{};
    const label=a.op==='open'?'读取':a.op==='fork'?'另开分支':a.move??a.type??a.op;
    jump(label,a.after,{scope:'reply',version:b.version,layout:b.layout,deck:b.deck,foot:b.foot,
      sky:b.weather?.kind,source:b.source,branch:b.branch,action:step.actionId,
      ticks:step.ticks,souls:step.souls,steps:step.scenePath?.length});
  }
  points.sort((a,b)=>a.index-b.index);
  const {width,height}=r.viewport??r;
  const lines=config.labels?.[basenameOfRun(dir)]??row.lines??r.lines;
  assert.ok(lines?.length && lines.every(n=>titles[n-1]));
  const poster=points.find(p=>p.image)?.image??dir+'/'+frames[Math.floor(frames.length*.5)].file;
  const movie=dir+'/route.mp4',video=hash(movie);
  assert.ok(video.bytes>128);
  const compact={dir,lines,recordedLines:r.lines,host:row.host??r.host??'standalone',role:row.role,
    title:row.title??r.title,seed:r.seed,browser:r.browser,width,height,poster,movie,file,video,
    timeline:hash(file),plan,planHash:hash(plan),inversions,tail,frames:names.size,seconds:rounded(playTime),actors:[...actors],points,
    requests:calls.length,lost,accepted,aligned};
  if(r.idleTrace) {
    const h=r.idleTrace,player=h.samples.filter(s=>s.role==='player');
    assert.equal(new Set(player.map(a=>a.foot)).size,1);
    assert.ok(player.at(-1).ms-player[0].ms>=9600 && h.cells.length>=8);
    for(const c of h.cells) assert.deepEqual(c.boot,h.cells[0].boot);
    compact.idle={duration:h.duration,foot:player[0].foot,samples:player.length,
      poses:h.cells.length,heights:h.cells.map(c=>rounded(c.projectedHeight)),fractions:h.cells.map(c=>rounded(c.mapFraction))};
  }
  clips.push(compact);
}
function basenameOfRun(dir) {
  return dir.split('/').at(-1).replace(/-[a-zA-Z0-9_-]{6}$/,'');
}
for(const row of config.runs) {
  if(row.clip) recording(row,row.clip);
  else {
    const dirs=readdirSync(local(row.folder),{withFileTypes:true})
      .filter(f=>f.isDirectory() && existsSync(local(row.folder+'/'+f.name+'/timeline.json')));
    assert.ok(dirs.length,row.folder);
    for(const f of dirs) recording(row,row.folder+'/'+f.name);
  }
}
for(const dir of Object.keys(config.witness??{})) assert.ok(paths.has(dir),'未匹配履约片 '+dir);
for(const r of config.links??[]) {
  assert.ok(statSync(local(r.path)).isFile());
  refs.push(r);
}
const coverage=titles.map((title,i)=>({title,n:i+1,count:clips.filter(c=>c.lines.includes(i+1)).length}));
assert.ok(coverage.every(o=>o.count>0),'缺一条或多条路线');
const overview={worldVersion,coverage,refs,clips:clips.map(c=>c.dir),
  frames:clips.reduce((sum,c)=>sum+c.frames,0),videoBytes:clips.reduce((sum,c)=>sum+c.video.bytes,0)};
const data=JSON.stringify({...overview,clips});
const html=readFileSync(join(import.meta.dirname,'world-evidence.html'),'utf8')
  .replace('__RUN_DATA__',()=>data.replaceAll('<','\\u003c'));
const save=(path,text)=>{
  if(checking) assert.ok(readFileSync(local(path),'utf8')===text,'取证目录已变化 '+path);
  else writeFileSync(local(path),text,{flag:'wx'});
};
save('route-index.json',JSON.stringify({...overview,clips},null,2)+'\n');
save('index.html',html);
if(checking) {
  const {chromium}=await import('playwright-core');
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try {
    const failures=[],durationUpdates=[];
    for(const width of [1920,1366,390,320]) {
      const p=await browser.newPage({viewport:{width,height:844}});
      await p.context().setOffline(true);
      p.on('request',r=>{if(/^https?:/i.test(r.url())) failures.push(r.url());});
      p.on('pageerror',e=>failures.push(e.message));
      p.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED') failures.push(r.url());});
      await p.goto(pathToFileURL(local('index.html')).href);
      await p.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
      for(const {n,count} of coverage) {
        await p.click('[data-line="'+n+'"]');
        assert.equal(await p.locator('[data-clip]').count(),count);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
      await p.locator('[data-line="1"]').click();
      if(await p.locator('[data-mark]').count()) {
        await p.locator('[data-mark]').first().click();
        await p.waitForFunction(()=>document.querySelector('#still')?.naturalWidth>0);
      }
      if(width===1366) {
        // 在离线浏览器查每段开头、片中与末尾，核对实际可解码的媒体时长。
        for(const [i,c] of clips.entries()) {
          await p.click('[data-line="'+c.lines[0]+'"]');
          await p.click('[data-clip="'+(i+1)+'"]');
          const asset=await p.locator('video').evaluate(async el=>{
            const wait=(name,trigger)=>new Promise((ok,fail)=>{
              const timer=setTimeout(()=>fail(new Error('影片未收到 '+name+' '+el.src)),15000);
              el.addEventListener(name,()=>{clearTimeout(timer);ok();},{once:true});
              el.addEventListener('error',()=>{clearTimeout(timer);fail(new Error(el.src+' '+el.error?.message));},{once:true});
              trigger();
            });
            el.preload='auto';
            await wait('loadeddata',()=>el.load());
            const initial=el.duration;
            for(const at of [.5,.97]){
              // 浏览器读到文件末端后可能修订时长。对照当次发出的目标，不用新时长倒算。
              const target=el.duration*at;
              await wait('seeked',()=>{el.currentTime=target;});
              if(el.readyState<2 || el.seeking || Math.abs(el.currentTime-target)>.1)
                throw new Error('影片定位失败 '+JSON.stringify({url:el.src,target,actual:el.currentTime,
                  state:el.readyState,initial,duration:el.duration}));
            }
            return {file:el.getAttribute('src'),initial,seconds:el.duration,width:el.videoWidth,height:el.videoHeight};
          });
          assert.equal(asset.file,c.movie);
          if(asset.initial!==asset.seconds) durationUpdates.push([c.dir,asset.initial,asset.seconds]);
          assert.ok(asset.width>0 && asset.height>0 && Math.abs(c.seconds-asset.seconds)<.4,c.dir+' 影片和编码时长不符 '+JSON.stringify(asset)+' '+c.seconds);
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        }
      }
      await p.close();
    }
    assert.deepEqual(failures,[]);
    console.log('定位期间浏览器更新的时长',JSON.stringify(durationUpdates));
  } finally {await browser.close();}
}
console.log({count:clips.length,frames:overview.frames,videoBytes:overview.videoBytes,coverage,checking,
  offline:checking?{widths:[1920,1366,390,320],decodeAt:[0,.5,.97],clips:clips.length}:undefined});
