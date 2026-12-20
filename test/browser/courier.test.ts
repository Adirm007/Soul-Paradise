import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen } from './fixture.ts';
import { snowRoad } from '../fixtures/snow-road.ts';
import { shadeRoad } from '../fixtures/shade-road.ts';
import type { Page } from 'playwright-core';

// 射线能穿过不参与点选的山石。再读实际画面，检查帽檐和红衣没有被前景整个挡掉。
async function visibleCostume(page:Page) {
  const box=(await page.locator('#world').boundingBox())!;
  const h=box.height;
  const png=await page.screenshot({clip:{x:box.x+box.width/2-h*.2,y:box.y+h*.17,width:h*.4,height:h*.55}});
  return page.evaluate(async src=>{
    const image=new Image();
    image.src='data:image/png;base64,'+src;
    await image.decode();
    const {width,height}=image;
    const canvas=document.createElement('canvas');
    canvas.width=width; canvas.height=height;
    const ctx=canvas.getContext('2d')!;
    ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,width,height).data;
    let cream=0,red=0,glass=0,center=0,cuff=0,hem=0;
    for(let i=0;i<pixels.length;i+=4) {
      const r=pixels[i]!,g=pixels[i+1]!,b=pixels[i+2]!;
      if(i<pixels.length*.48 && r>158 && g>127 && b>93 && r>b+12 && r<g*1.4) {
        cream++;
      }
      // 照度圈和雪地都可能是暖白色。跟踪灯罩的青色玻璃来测移动，不把地图图层算进去。
      if(i<pixels.length*.72 && g>153 && b>=g && g-r>17) {
        glass++;
        center+=i/4%width;
      }
      if(i>pixels.length*.33 && r>103 && r>g*1.9 && r>b*1.65) red++;
      // 烘手时，后方的白毛衣摆与回到正面时的右侧袖口都应露出。只测各自的局部。
      if(r>157 && g>143 && b>125 && r>b) {
        const u=(i/4%width/width-.5)*.4;
        const v=Math.floor(i/4/width)/height*.55-.33;
        if (u>.082 && u<.146 && v>-.093 && v<.006) cuff++;
        if (u>-.12 && u<0 && v>.045 && v<.143) hem++;
      }
    }
    return {hat:cream/(width*height),coat:red/(width*height),x:center/glass,cuff,hem};
  },png.toString('base64'));
}

test('二维图集 · 五姿正背与镜像，玻璃只在擦洗和送货时出现。四向射线能穿过空白',async t=>{
  const page=await kitchen(t,false);
  const issues=await page.evaluate(async ()=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module'), {figure}=await load('figures');
    const {atlas,prepareArt,drawing,inkAt}=await load('atlas');
    const errors=new Set<string>(), root=new T.Group();
    if (!await prepareArt(Object.keys(atlas))) throw Error('图集解码失败');
    // 不是只核对文件名。读取原画中蓝玻璃、鞋底和边缘的像素。
    for (const f of Object.values(atlas).flat() as any[]) {
      const tile=drawing(f);
      const rgba=tile.getContext('2d').getImageData(0,0,f.w,f.h).data;
      let blue=0,ink=0,bottom=0;
      for(let i=0;i<rgba.length;i+=4) {
        if (rgba[i+3]<32) continue;
        ink++;
        if (rgba[i+1]>150 && rgba[i+2]>=rgba[i+1] && rgba[i+1]-rgba[i]>25) blue++;
        bottom=Math.max(bottom,Math.floor(i/4/f.w));
      }
      const name=f.sheet+' '+f.slot;
      if (ink<f.w*f.h*.17) errors.add('空格 '+name);
      if (f.sheet!=='ray' && Math.abs(bottom-f.h*f.base)*f.height/f.h>.034) errors.add('鞋底 '+name);
      if (f.sheet.startsWith('noel')) {
        const carrying=f.sheet==='noel-road'?f.slot%4<2:[1,2,4,5].includes(f.slot);
        if (carrying!==(blue>120)) errors.add('玻璃 '+name+' '+blue);
      }
    }
    const camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
    const ray=new T.Raycaster();
    for(const leg of ['wait','wash','down','stop','up']) {
      const actor=figure(root,leg,'诺尔',{step:16});
      const sprite=actor.getObjectByName('诺尔');
      if(!sprite.isSprite || sprite.children.length) throw Error('需要独立平面精灵');
      actor.traverse((obj:any)=>{if(obj.isMesh || obj.isBone) errors.add('单位含立体部件');});
      for(let i=0;i<4;i++) {
        const az=.45+i*Math.PI/2;
        actor.userData.orient(az);
        root.updateMatrixWorld(true);
        camera.position.set(4*Math.sin(az),.035,4*Math.cos(az));
        camera.lookAt(0,.035,0);
        camera.updateMatrixWorld();
        const {cel,flip}=sprite.userData;
        const check=(u:number,v:number,expected:boolean)=>{
          const x=(u-sprite.center.x)*sprite.scale.x;
          const y=(1-v-sprite.center.y)*sprite.scale.y;
          ray.setFromCamera(new T.Vector2(x,y),camera);
          if (!!ray.intersectObject(actor,true).length!==expected) errors.add('命中 '+leg+i+' '+u+' '+v);
          if(inkAt(cel,u,v,flip)!==expected) errors.add('轮廓 '+leg+i);
        };
        check(.5,.55,true);
        check(.035,.045,false);
        check(.965,.045,false);
      }
    }
    return [...errors];
  });
  assert.deepEqual(issues,[]);
});

test('旅人手提灯 · 正背两格由同一张原画合成，四向手掌都握着提环，灯不偏离脚底也不污染熄灯稿',async t=>{
  const page=await kitchen(t,false);
  const errors=await page.evaluate(async ()=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module'),{figure}=await load('figures');
    const {frameAt,drawing,inkAt,prepareArt}=await load('atlas');
    await prepareArt(['pilgrims']);
    if (!frameAt('player-lit',0)) return ['缺少提灯状态'];
    const errors:string[]=[];
    const root=new T.Group();
    const bare=figure(root,'player','旅人'),lit=figure(root,'player-lit','提灯旅人');
    const maps=new Set();
    for(let i=0;i<4;i++) {
      const az=.5+i*Math.PI/2;
      bare.userData.orient(az);
      lit.userData.orient(az);
      const a=bare.userData.sprite,b=lit.userData.sprite;
      if (!b.isSprite || b.children.length) errors.push('灯应跟人物用同一张画稿');
      const {cel,flip}=b.userData,prior=a.userData.cel;
      const anchor=(s:any)=>(s.userData.flip?1-s.center.x:s.center.x)*s.scale.x;
      if (Math.abs(anchor(a)-anchor(b))>1e-6 || a.scale.y!==b.scale.y || a.center.y!==b.center.y) errors.push('脚底偏移 '+i);
      const tile=drawing(cel);
      if (tile!==b.material.map.image || tile===drawing(prior) || !tile) errors.push('灯稿混用 '+i);
      maps.add(b.material.map.source);
      const [x,y]=prior.slot===0?[463,383]:[1018,374];
      // 在手下沿提环、铜盖到灯芯连续取样，四个方向都按实际镜像测透明掩码。
      const has=(f:any,dx:number,dy:number)=>{
        const u=(x+dx-f.x+.5)/f.w;
        return inkAt(f,flip?1-u:u,(y+dy-f.y+.5)/f.h,flip);
      };
      for(let d=0;d<=111;d+=3) {
        if(!Array.from({length:45},(_,j)=>j-22).some(k=>has(cel,k,d))) errors.push('提环断开 '+i+' '+d);
      }
      const [r,g,bx,alpha]=tile.getContext('2d').getImageData(x-cel.x,y+89-cel.y,1,1).data;
      if (r<241 || g<182 || bx>205 || alpha!==255 || has(prior,0,89)) errors.push('灯芯或熄灯稿异常 '+i);
      if (has(cel,56,12)) errors.push('提环旁的空白挡住鼠标 '+i);
    }
    if (maps.size!==2) errors.push('镜像重复上传');
    return errors;
  });
  assert.deepEqual(errors,[]);
});

test('实走雪路 · 镜头绕诺尔一圈仍能点人，洗、送、烘手和空手返程各有文字，离站不留人',async t=>{
  const page=await kitchen(t,false);
  const go=async (id:string)=>{
    await page.click('[data-go='+id+']');
    await page.waitForSelector('#world[data-scene='+id+']');
  };
  const see=async (words:string)=>{
    await page.waitForSelector('#postalNote:visible:has-text("'+words+'")');
    assert.match(await page.getAttribute('#world','aria-label')??'',new RegExp('诺尔.*'+words));
  };
  const failures:string[]=[];
  const look=async ()=>{
    const before=await page.innerText('#day');
    const box=(await page.locator('#world').boundingBox())!;
    let requests=0;
    const count=()=>{requests++;};
    page.on('request',count);
    await page.click('#zoom');
    for(let i=0;i<4;i++) {
      const {hat,coat,hem,cuff}=await visibleCostume(page);
      if (await page.getAttribute('main','data-place')==='camp') {
        if (i===2 && hem<240) failures.push('木箱遮住衣摆 '+hem);
        if (i===3 && cuff<240) failures.push('帐布遮住烘手的袖口 '+cuff);
      }
      if (hat<.02 || coat<.016) failures.push([await page.innerText('h1'),await page.innerText('#postalNote'),i,hat,coat].join(' '));
      await page.mouse.click(box.x+box.width*.5,box.y+box.height*.49);
      await page.waitForSelector('#mountainBook');
      await page.click('#close');
      await page.click('#turnRight');
    }
    await page.click('#zoom');
    page.off('request',count);
    assert.equal(await page.innerText('#day'),before);
    assert.equal(requests,0);
  };
  await snowRoad(page);
  assert.ok(!await page.isVisible('#postalNote'));
  await shadeRoad(page,async name=>{
    if (name==='well') { await see('等信'); await look(); }
    if (name==='wash') { await see('擦洗灯罩'); await look(); }
    if (name==='cable') { await see('托着灯罩下山'); await look(); }
    if (name==='ridge') { await see('托着灯罩下山'); await look(); }
    if (name==='camp') { await see('蹲在火边烘手'); await look(); }
  });
  await go('ridge');
  await see('空手上山');
  await look();
  await go('cable');
  await see('空手上山');
  await look();
  await go('well');
  await see('等信');
  await go('cable');
  assert.ok(!await page.isVisible('#postalNote'));
  assert.doesNotMatch(await page.getAttribute('#world','aria-label')??'',/诺尔/);
  assert.deepEqual(failures,[]);
});

test('邮差 · 迟帧追上动作，切换减弱动效不倒走，换向复用原画，交接停止后不再换帧',async t=>{
  const page=await kitchen(t,false);
  const result=await page.evaluate(async ()=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module'),{figure}=await load('figures');
    const {prepareArt,pace,arrival,frameAt}=await load('atlas');
    await prepareArt(['noel','noel-back','noel-road']);
    const root=new T.Group(),errors:string[]=[];
    for(const leg of ['wash','down','up']) {
      const actor=figure(root,leg,'诺尔');
      const {motion,body,sprite,orient}=actor.userData;
      const check=(frame:number)=>{
        if (Math.abs(body.position.z-(leg==='wash'?0:arrival(frame)))>1e-6) errors.push('位置 '+leg+frame);
        if (sprite.userData.cel!==frameAt(leg,frame)) errors.push('换帧 '+leg+frame);
        const texture=sprite.material.map;
        orient(.4); orient(-.4);
        if (sprite.material.map.source!==texture.source) errors.push('重复解码 '+leg+frame);
      };
      for(let i=0;i<16;i++) {
        motion(870+i/(pace.fps*2));
        check(Math.floor(i/2));
      }
      motion.freeze();
      const fixed=leg==='wash'?0:pace.steps;
      check(fixed);
      motion(1039);
      check(fixed);
      if (motion(1040)!==(leg==='wash')) errors.push('抵达后仍在走');
      check(fixed+pace.fps);
    }
    return errors;
  });
  assert.deepEqual(result,[]);
});

test('触屏实拍 · 索桥上走一次，半路开减弱动效马上落脚，切图层、重载和恢复都不重新进场',async t=>{
  const page=await kitchen(t,true);
  await snowRoad(page);
  const time=new Date('2026-12-16T02:00:00Z');
  await shadeRoad(page,async name=>{
    if (name==='wash') {
      await page.clock.install({time});
      await page.clock.pauseAt(new Date(+time+1000));
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
    if (name!=='cable') return;
    const click=(id:string)=>page.locator('#'+id).dispatchEvent('click');
    const x=async ()=>(await visibleCostume(page)).x;
    await click('zoom');
    const before=await x();
    await page.clock.runFor(620);
    const mid=await x();
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.clock.runFor(120);
    const end=await x();
    const report=JSON.stringify({before,mid,end});
    assert.ok(before-mid>3 && mid-end>3,report);
    await click('lighting');
    await page.clock.runFor(640);
    assert.ok(Math.abs(await x()-end)<1,report);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.clock.runFor(240);
    assert.ok(Math.abs(await x()-end)<5,report);
    await page.clock.resume();
    await page.reload();
    await page.waitForSelector('#world[data-scene=cable]');
    await page.tap('#zoom');
    assert.ok(Math.abs(await x()-end)<6,report);
    await page.emulateMedia({reducedMotion:'reduce'});
  },async ()=>{
    const canvas=page.locator('#world');
    const {width,height}=(await canvas.boundingBox())!;
    await canvas.tap({position:{x:width*.5,y:height*.5}});
  });
});
