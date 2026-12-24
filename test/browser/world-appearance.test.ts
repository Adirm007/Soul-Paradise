import { filmPage } from '../fixtures/world-film.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium, type Page } from 'playwright-core';
import { startWorld } from '../fixtures/generated.ts';
import { pixel } from '../fixtures/visitors.ts';
import { reader } from '../fixtures/world-talk.ts';

// 直接用正式世界白名单提供的模块。模块取样独立于时钟，不向项目塞入测试入口。
async function poses(page:Page) {
  const issues=await page.evaluate(async()=>{
    const load=(name:string)=>import('/'+name+'.js');
    const {prepareArt,sampleActor,drawing,inkAt,clips}=await load('atlas');
    const {tokenFrame}=await load('sprites');
    const {figure}=await load('figures'),T=await load('three.module');
    const {castKeys,revivedArt}=await load('characters/catalog');
    if(!await prepareArt(['pilgrims','crew','herd','ray'])) throw Error('运行图集缺失');
    const root=new T.Group(),issues=new Set<string>();
    const still=document.createElement('canvas');still.width=7;still.height=11;
    still.getContext('2d')!.fillRect(1,3,4,8);
    const visitor=tokenFrame(still,1.2);
    const guest=sampleActor('player',{still:visitor,ms:4700,motion:'cast',yaw:Math.PI});
    if(guest.cel!==visitor||guest.flip || drawing(guest.cel)!==still) issues.add('静画被换帧或翻转');
    if(drawing(sampleActor('不存在的画稿').cel)) issues.add('缺图时冒用旅人');
    const actor=figure(root,'player','旅人',{id:'player',lift:0});
    const sprite=actor.userData.sprite;
    if(!sprite.isSprite || sprite.children.length) issues.add('玩家不是平面精灵');
    actor.traverse((v:any)=>{if(v.isMesh||v.isBone) issues.add('出现立体人物');});
    const tape=new Set<string>();
    for(const key of castKeys) {
      const {cel}=sampleActor(key,{id:'同一签名',reduced:true});
      if(!cel.pixel||cel.art!==key||!drawing(cel)) issues.add('缺图 '+key);
      tape.add(cel.sheet);
    }
    if(tape.size!==56) issues.add('居民图集未分开');
    const camera=new T.OrthographicCamera(-2,2,2,-2,.01,10);
    camera.position.set(0,0,4);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const ray=new T.Raycaster();
    for(let i=0;i<4;i++) {
      const yaw=i*Math.PI/2;
      actor.rotation.y=yaw;actor.userData.orient(0);
      const frames=new Set<number>();
      let atRest='';
      for(let j=0;j<96;j++) {
        const opts={ms:j*100,id:'player'};
        actor.userData.sample(opts);
        const {cel,flip}=sampleActor('player',{...opts,yaw,azimuth:0});
        if(cel!==sprite.userData.cel||flip!==sprite.userData.flip||flip) issues.add('两个投影取帧不同');
        if(sprite.material.map.magFilter!==T.NearestFilter || sprite.material.map.generateMipmaps) issues.add('非像素采样');
        const tile=drawing(cel),p=tile.getContext('2d');
        if(tile!==drawing(cel)) issues.add('重复创建同一帧');
        const foot=Array.from(p.getImageData(0,cel.h*cel.base-1,cel.w,1).data).join(',');
        if(!atRest) atRest=foot;
        if(foot!==atRest || cel.foot!==.5 || cel.w*cel.foot!==44 || cel.h*cel.base!==68) issues.add('靴底抖动 '+i);
        frames.add(cel.pose);
        if(j) continue;
        root.updateMatrixWorld(true);
        const rgba=p.getImageData(0,0,cel.w,cel.h).data;
        let picked=false;
        for(let y=0;y<cel.h;y++) for(let x=0;x<cel.w;x++) {
          const ink=rgba[(y*cel.w+x)*4+3]>=32;
          const u=(x+.5)/cel.w,v=(y+.5)/cel.h;
          if(inkAt(cel,u,v,false)!==ink||inkAt(cel,1-u,v,true)!==ink) issues.add('透明命中与画稿不同');
          if(!picked&&ink || x===0&&y===0) {
            ray.setFromCamera(new T.Vector2((u-sprite.center.x)*sprite.scale.x/2,
              (1-v-sprite.center.y)*sprite.scale.y/2),camera);
            if(!!ray.intersectObject(actor,true).length!==ink) issues.add('射线没穿过留白或错过着墨点');
            picked=ink;
          }
        }
      }
      if(frames.size<8) issues.add('待机没有局部变化');
      for(const motion of Object.keys(clips)) for(const progress of [0,.5,1]) {
        const opts={id:'player',yaw,azimuth:0,motion,progress,distance:progress*2,lit:true,ms:432};
        const {cel}=sampleActor('player',opts);
        actor.userData.sample(opts);
        if(!drawing(cel)||sprite.userData.cel!==cel) issues.add('动作未显示 '+motion);
      }
      const climbing=sampleActor('climb-lit-left',{id:'player',yaw,ms:850}).cel;
      const held=sampleActor('player-lit',{id:'player',yaw,motion:'hold',progress:1}).cel;
      if(!climbing.gear.some((g:any)=>g.index>=3&&g.index<=5)) issues.add('攀梯没有挂灯');
      if(!held.gear.some((g:any)=>g.index<=2&&String(g.point)===String(held.grip))) issues.add('手灯没有跟随握点');
      if(sampleActor('lamplighter',{yaw,lit:true,reduced:true}).cel.gear.length) issues.add('自带罩灯又叠加了腰灯');
      for(const key of ['child','granny','knight','fisher']) {
        const routine=sampleActor(key,{id:key,yaw,lit:true,reduced:true}).cel;
        const lift=sampleActor(key,{id:key,yaw,motion:'hold',progress:1}).cel;
        if(!routine.gear.some((g:any)=>g.index>=3&&g.index<=5)) issues.add('灯与职业工具抢手');
        if(!lift.gear.some((g:any)=>g.index<=2&&String(g.point)===String(lift.grip))) issues.add('身高修正漏手');
      }
      for(const motion of ['melee','cast','fall']) for(const beast of ['wing','herd',...revivedArt]) {
        for(const reduced of [false,true]) {
          const {cel}=sampleActor(beast,{id:beast,yaw,motion,progress:1,reduced});
          if(cel.art!==beast||cel.pose<0||cel.pose>15||!drawing(cel)) issues.add('非人形播放缺失');
        }
      }
    }
    const start=sampleActor('player',{id:'player',motion:'plant',progress:.25}).cel;
    const end=sampleActor('player',{id:'player',motion:'plant',progress:1}).cel;
    const release=sampleActor('player',{id:'player',motion:'plant',progress:4/6}).cel;
    if(!start.gear.length||start.placed||end.gear.length||!release.placed||!end.placed) issues.add('插灯交接时位');
    return [...issues];
  });
  assert.deepEqual(issues,[]);
}

// 模拟服务延迟只用于查 DOM 丢弃逻辑。正式历史版本和存档权限另由 WorldGame 用例覆盖。
async function portraits(page:Page) {
  const values=await page.evaluate(async images=>{
    const load=(name:string)=>import('/'+name+'.js');
    const {speakerArt}=await load('reading');
    const {prepareArt}=await load('atlas');
    if(!await prepareArt(['baker'])) throw Error('缺少本人的地图稿');
    const node=(tag:string,text:string|null,css:string)=>{
      const element=document.createElement(tag);element.className=css;
      if(text) element.textContent=text;return element;
    };
    const line=(id:string,index:number)=>({pageId:'p'+index,version:index,
      speaker:{id,name:'梅尔',guest:true,art:'',expression:'天气变化'}});
    const old=line('west-1911',1),now=line('east-1911',2);
    const game={saveId:'first',branchId:'one',state:{version:2},scene:{},pages:[old,now]};
    const log:string[]=[];
    let open!:()=>void;
    const gate=new Promise<void>(resolve=>{open=resolve;});
    const current={node,get:()=>game,api:async(op:string,q:{id:string;saveId:string;branchId:string;expectedVersion:number;kind:string})=>{
      log.push([op,q.id,q.saveId,q.branchId,q.expectedVersion,q.kind].join('/'));
      if(q.id===old.speaker.id) {await gate;return {image:images.old};}
      return {image:q.kind==='portrait'?images.face:images.stand};
    }};
    const area=node('div',null,'test-pages');
    document.body.append(area);
    const first=speakerArt(current,area,old);
    await Promise.resolve();
    area.replaceChildren();
    await speakerArt(current,area,now);
    open();await first;
    const picture=(kind:string)=>area.querySelector<HTMLImageElement>('.speaker-'+kind)?.src.split(',')[1];
    const read={id:area.querySelector('figure')?.dataset.speaker,
      expression:area.querySelector('figure')?.dataset.expression,
      name:area.querySelector('figcaption')?.textContent,
      portrait:picture('portrait'),illustration:picture('illustration'),
      expanded:area.querySelector('details')?.open,figures:area.querySelectorAll('figure').length};
    area.replaceChildren();
    await speakerArt({...current,api:async(_:string,q:{kind:string})=>({image:q.kind==='portrait'?images.face:'AA=='})},area,now);
    const broken={portrait:picture('portrait'),panels:area.querySelectorAll('details').length};
    area.replaceChildren();
    await speakerArt(current,area,{...now,corrected:true});
    await speakerArt(current,area,{pageId:'narration'});
    const omitted=!area.childElementCount;
    await speakerArt(current,area,{...now,speaker:{...now.speaker,guest:false,art:'baker'}});
    const same=area.querySelector('canvas')?.dataset.art;
    area.replaceChildren();
    await speakerArt({...current,api:async()=>({image:null})},area,now);
    const textOnly=!!area.querySelector('figcaption')&&!area.querySelector('img,canvas,details');
    area.replaceChildren();
    const versioned=speakerArt(current,area,old,true);
    await Promise.resolve();
    game.state.version++;await versioned;
    const stale=!!area.querySelector('img');
    area.replaceChildren();
    const later=speakerArt(current,area,old);
    await Promise.resolve();
    game.branchId='two';await later;
    const leaked=!!area.querySelector('img');
    // 同一步分叉后重新打开父页，按当前可访问的谱系取原版本，迟到的旧视图仍应丢弃。
    area.replaceChildren();
    game.state.version=now.version;
    const inherited={...now,saveId:game.saveId,branchId:'one'};
    game.pages=[old,inherited];
    await speakerArt(current,area,inherited,true);
    const replay={portrait:picture('portrait'),illustration:picture('illustration'),
      expanded:area.querySelector('details')?.open,page:area.querySelector('figure')?.dataset.speakerPage};
    area.remove();
    return {read,log,broken,omitted,leaked,stale,textOnly,same,replay};
  },{old:pixel(44).toString('base64'),face:pixel(65).toString('base64'),stand:pixel(87).toString('base64')});
  assert.equal(values.read.id,'east-1911');assert.equal(values.read.figures,1);
  assert.equal(values.read.expression,'neutral');assert.match(values.read.name??'',/梅尔/);
  assert.equal(values.read.portrait,pixel(65).toString('base64'));
  assert.equal(values.read.illustration,pixel(87).toString('base64'));
  assert.equal(values.read.expanded,page.viewportSize()!.width>=861);
  assert.equal(values.broken.portrait,values.read.portrait);
  assert.equal(values.broken.panels,0);
  assert.match(values.read.name??'',/ast-1911$/);
  assert.equal(values.same,'baker');
  assert.deepEqual(values.replay,{portrait:values.read.portrait,illustration:values.read.illustration,
    expanded:false,page:'p2'});
  assert.ok(values.omitted && values.textOnly && !values.leaked && !values.stale);
  for(const kind of ['portrait','illustration']) {
    assert.ok(values.log.includes('guestArt/west-1911/first/one/1/'+kind));
    assert.ok(values.log.includes('guestArt/east-1911/first/one/2/'+kind));
    assert.ok(values.log.includes('guestArt/east-1911/first/two/2/'+kind));
  }
}

test('正式图集四向与双轮待机、手册三种画稿、同名切页与无立绘回退，桌面和 320 触控',async t=>{
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const errors:string[]=[];
  for(const width of [1280,320]) {
    // 两个视口都从同一种子的新档开始。第一个视口完成来客导入后已经提交了版本 1。
    const server=await startWorld({port:0,file:':memory:',seed:'蓝斗篷和纸页'});
    t.after(()=>server.close());
    const mobile=width===320;
    const p=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference'});
    await filmPage(p,t,[6],'cast','standalone','蓝斗篷和纸页');
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(server.url);
    const {el,click,version}=reader(p);
    await version(0);
    if(!mobile) await poses(p);
    await portraits(p);
    await click('[data-tab=world]');await click('[data-chapter=people]');
    const profile=p.getByRole('button',{name:'旅人资料',exact:true});
    if(mobile) await profile.tap();else {await profile.focus();await p.keyboard.press('Enter');}
    const art=el('#body .traveler-profile');
    await art.waitFor();
    await art.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(img=>(img as HTMLImageElement).decode())));
    assert.equal(await art.locator('img').count(),2);
    assert.deepEqual(await art.locator('canvas').evaluateAll(rows=>rows.map(row=>row.getAttribute('data-face'))),
      ['front','right','back','left']);
    assert.ok(await el('#body').evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    await click('#close');await version(0);
    if(mobile) {
      await click('#newGuest');
      await el('#guestName').fill('没有立绘的来客');
      await el('#guestPicture').setInputFiles({name:'本人.png',mimeType:'image/png',buffer:pixel(101)});
      await click('#guestPreview');
      assert.equal(await el('#guestUseIllustration').count(),0);
      await click('#guestSave');await version(1);
    } else {
      await p.route('**/characters/portraits/traveler_m1-portrait.png',route=>route.abort());
      await p.reload();await version(0);
      await click('[data-tab=world]');await click('[data-chapter=people]');
      await profile.click();
      await art.getByText('旅人头像暂时无法显示。').waitFor();
      assert.equal(await art.locator('canvas').count(),4);
      await click('#close');await version(0);
      await click('#newGuest');
      await el('#guestName').fill('带插画的来客');
      await el('#guestPicture').setInputFiles({name:'肖像.png',mimeType:'image/png',buffer:pixel(17)});
      await el('#guestIllustration').setInputFiles({name:'插画.png',mimeType:'image/png',buffer:pixel(53)});
      await click('#guestPreview');
      const option=el('#guestUseIllustration');
      assert.ok(await option.isChecked());
      await option.uncheck();assert.equal(await option.isChecked(),false);
      await option.check();
      await click('#guestSave');await version(1);
    }
    await p.close();
  }
  assert.deepEqual(errors,[]);
});
