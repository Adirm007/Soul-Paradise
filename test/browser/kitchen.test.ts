import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitchen } from './fixture.ts';
import { catalog, pose, type Furniture } from '../../src/layout.ts';

for (const mobile of [false, true]) {
  test((mobile ? '触屏' : '桌面') + '选物、中文指令、重述、长文、重开与分支', async t => {
    const page = await kitchen(t, mobile);
    const press = (selector: string) => mobile ? page.tap(selector) : page.click(selector);
    const balance = async (jug: number, pot: number) => {
      await page.waitForSelector('#take:enabled');
      assert.equal(await page.textContent('#jugValue'), jug + ' 份');
      assert.equal(await page.textContent('#potValue'), pot + ' 份');
    };
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await press('.spot.jug');
    await press('#take');
    await balance(5, 3);
    await press('#retell');
    await page.waitForSelector('#take:enabled');
    const text = await page.textContent('#prose');
    await press('#retell');
    await page.waitForSelector('#prev:enabled');
    assert.notEqual(await page.textContent('#prose'), text);
    await press('#prev');
    assert.equal(await page.textContent('#prose'), text);
    await press('#read');
    assert.equal(await page.textContent('dialog article'), text);
    await press('#close');
    await press('.spot.pot');
    await page.fill('#words', '喝一碗汤');
    await page.dispatchEvent('#words', 'compositionstart');
    await page.press('#words', 'Enter');
    await balance(5, 3);
    await page.dispatchEvent('#words', 'compositionend');
    await page.press('#words', 'Enter');
    await balance(5, 2);
    await page.reload();
    await balance(5, 2);
    await press('#records');
    await page.getByRole('button', { name: '从行动前分支' }).first().click();
    await page.waitForSelector('dialog', { state: 'hidden' });
    await balance(5, 3);
    await press('#records');
    await page.selectOption('dialog select', 'main');
    await balance(5, 2);
  });
}

test('桌面旧街可在原图试算、停表、重开与收魂，提灯随落脚格移动', async t => {
  const page = await kitchen(t,false);
  const click = (s:string) => page.click(s);
  const wait = (s:string) => page.waitForSelector(s);
  const read = async () => (await page.request.post(new URL('/api',page.url()).href, {
    data:{op:'open',saveId:'solo',branchId:'main'},
  })).json();
  for (const to of ['bridge','street']) await click('[data-go='+to+']');
  await wait('#world[data-scene=street]');
  assert.ok(!await page.isVisible('#encounter'));
  await click('#feed');
  await wait('#challenge');
  const before=await read();
  assert.match(await page.innerText('#encounter'),/沿阴鹿/);
  await page.focus('#challenge');
  await page.keyboard.press('Enter');
  assert.match(await page.innerText('dialog'),/永夜 −6.*光照 \+4.*紧张 −4/);
  await page.keyboard.press('Escape');
  assert.deepEqual((await read()).state,before.state);
  await click('#challenge');
  await click('#engage');
  await wait('main[data-fight=active]');
  assert.equal(await page.isVisible('#routes'),false);
  assert.match(await page.innerText('#initiative'),/你.*同行.*沿阴鹿.*你/);
  assert.match(await page.innerText('#tactics'),/踏影.*4、5/);
  const held=await read();
  await click('[data-cell="6"]');
  assert.match(await page.innerText('#outcome'),/生命 8.*体力 5/);
  assert.deepEqual((await read()).state,held.state);
  await click('#lighting');
  await click('#execute');
  await wait('#field[data-position="6"]');
  assert.equal(await page.getAttribute('main','data-render'),'three');
  assert.deepEqual((await read()).scene.ground.actor,held.scene.ground.tiles[6]);
  await page.reload();
  await wait('#field[data-position="6"]');
  assert.match(await page.innerText('#day'),/06:00/);
  await click('[data-cell="3"]');
  await click('#execute');
  await wait('#field[data-position="3"]');
  for(const health of [3,0]) {
    await click('[data-move=pulse]');
    await wait('#field[data-aim=pulse]');
    assert.match(await page.innerText('#outcome'),new RegExp('沿阴鹿 '+health));
    await click('#execute');
    await wait(health ? '#tactics[data-health="3"]' : '#claim');
  }
  assert.match(await page.innerText('#day'),/06:30/);
  assert.equal(await page.innerText('#mind'),'46 / 78');
  await click('#claim');
  await wait('main[data-fight=collected]');
  assert.equal(await page.innerText('#bottle'),'壶 8 份');
  assert.equal((await read()).pages.length,0);
  assert.ok(!await page.isVisible('#claim'));
});

test('触屏简图收起日志后可绕行、预览铁环和喊话，断绳处重开仍能平息第九拱', async t => {
  const page=await kitchen(t,true);
  await page.addInitScript(() => {
    const get=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{ value:function (mode:string,...options:unknown[]) {
      return mode==='webgl2' ? null : Reflect.apply(get,this,[mode,...options]);
    }});
  });
  await page.reload();
  const tap = async (...selectors:string[]) => { for(const s of selectors) await page.tap(s); };
  const wait = (selector:string)=>page.waitForSelector(selector);
  await wait('main[data-render=flat] #take:enabled');
  await tap('#drawer','[data-go=bridge]','[data-go=street]','#feed','#challenge','#skirt');
  await wait('main[data-fight=passed]');
  assert.equal(await page.innerText('#mind'),'50 / 78');
  await tap('[data-go=arch]','#challenge','#engage');
  await wait('main[data-render=flat] #field[data-position="3"]');
  assert.match(await page.innerText('#intent'),/倒流/);
  await tap('[data-move=call]');
  assert.ok(!await page.isVisible('#execute'));
  assert.match(await page.innerText('#outcome'),/铁环/);
  await tap('[data-cell="0"]','#execute');
  await wait('#field[data-position="0"]');
  await tap('[data-move=chime]','#execute');
  await wait('[data-move=call]:not(.unready)');
  await page.reload();
  await wait('#field[data-position="0"]');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tap('[data-move=call]','#execute');
  await wait('main[data-fight=peace]');
  assert.match(await page.innerText('#day'),/07:30/);
  assert.equal(await page.innerText('#mind'),'42 / 74');
  assert.equal(await page.innerText('#bottle'),'壶 7 份');
  assert.ok(!await page.isVisible('#claim'));
});

test('触屏文字战斗先预告致命一步，遇险前分支停在同一拍，撤回后重见原个体', async t => {
  const page=await kitchen(t,true);
  const tap = async (...selectors:string[])=>{for(const s of selectors) await page.tap(s);};
  const wait = (selector:string)=>page.waitForSelector(selector);
  const say = async (line:string)=>{
    await page.fill('#words',line);
    await page.press('#words','Enter');
  };
  await tap('[data-go=bridge]','[data-go=street]','#feed','[data-go=arch]');
  await wait('main[data-place=arch] #challenge');
  await say('遭遇预览');
  await tap('#engage');
  await wait('main[data-fight=active]');
  await say('震灯');
  await say('确认');
  await wait('#tactics[data-health="7"]');
  await say('移到5格');
  assert.match(await page.innerText('#outcome'),/致命.*生命 0/);
  assert.match(await page.innerText('#day'),/06:30/);
  await page.dispatchEvent('#words','compositionstart');
  await say('确认');
  assert.equal(await page.getAttribute('main','data-fight'),'active');
  await page.dispatchEvent('#words','compositionend');
  await page.press('#words','Enter');
  await wait('[data-mood=fallen]');
  assert.match(await page.innerText('#warning'),/残魂 2 份/);
  await page.reload();
  await tap('#retryLife');
  await wait('#tactics[data-health="7"]');
  assert.match(await page.innerText('#vitals'),/生命 4/);
  await tap('[data-move=leave]','#execute');
  await wait('main[data-fight=withdrawn]');
  assert.match(await page.innerText('#day'),/07:00/);
  await tap('[data-go=street]','[data-go=arch]');
  await wait('[data-place=arch][data-lit=false]');
  await tap('#feed','#challenge');
  assert.match(await page.innerText('dialog'),/第九拱 7 \/ 10/);
  await tap('#close','#records');
  await page.selectOption('dialog select','main');
  await wait('[data-mood=fallen]');
  assert.equal(await page.innerText('#bottle'),'壶 7 份');
});

test('遭遇中缩放和三维降级保留预览，窄屏与横屏均能从原图选格', async t => {
  const page=await kitchen(t,true);
  for (const s of ['[data-go=bridge]','[data-go=street]','#feed','#challenge','#engage']) await page.tap(s);
  await page.waitForSelector('#world[data-scene=street]');
  await page.tap('#zoom');
  await page.tap('#boundary');
  await page.tap('#lighting');
  const confirmTargets = async () => {
    const blocked=await page.locator('#field button').evaluateAll(buttons=>buttons.filter(el=>{
      const r=el.getBoundingClientRect();
      const x=r.x+r.width*.5,y=r.y+r.height*.5;
      return x<0 || x>=innerWidth || y<0 || y>=innerHeight || document.elementFromPoint(x,y)!==el;
    }).map(el=>el.getAttribute('aria-label')));
    assert.deepEqual(blocked,[]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  for(const [width,height] of [[320,640],[768,768],[1024,700],[1440,900]] as const) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await confirmTargets();
  }
  await page.setViewportSize({width:390,height:844});
  await page.tap('#field [data-cell="6"]');
  const before=await page.innerText('#outcome');
  const ext=await page.locator('#world').evaluateHandle(el=>
    (el as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!);
  await ext.evaluate(gl=>gl.loseContext());
  await page.waitForSelector('main[data-render=flat] #map');
  await confirmTargets();
  assert.equal(await page.innerText('#outcome'),before);
  await page.tap('#execute');
  await page.waitForSelector('#field[data-position="6"]');
  await ext.evaluate(gl=>gl.restoreContext());
  await page.waitForSelector('[data-render=three] #world[data-scene=street]');
  assert.equal(await page.getAttribute('#field','data-position'),'6');
  await page.tap('[data-move=leave]');
  await page.tap('#execute');
  await page.waitForSelector('[data-fight=withdrawn]');
  assert.match(await page.innerText('#day'),/06:30/);
});

test('服务器提交后浏览器丢失响应，刷新后仍只倒一次', async t => {
  const page = await kitchen(t, false);
  await page.route('**/api', async route => {
    await route.fetch();
    await route.abort();
  }, { times: 1 });
  await page.click('#take');
  await page.waitForSelector('#problem');
  await page.reload();
  await page.waitForSelector('#take:enabled');
  assert.equal(await page.textContent('#jugValue'), '5 份');
  await page.click('#records');
  assert.equal(await page.locator('.entry').count(), 2);
});

test('触屏往返东桥和空屋，图层互不影响，日志不推进时钟，带走的碗不复原', async t => {
  const page = await kitchen(t, true);
  const go = async (site: string) => {
    await page.tap('[data-go="' + site + '"]', { timeout: 2000 });
    await page.waitForSelector('main[data-place="' + site + '"]');
  };
  await go('bridge');
  await page.tap('#boundary');
  await page.tap('#lighting');
  assert.equal(await page.getAttribute('#boundary', 'aria-pressed'), 'true');
  assert.equal(await page.getAttribute('#lighting', 'aria-pressed'), 'true');
  await page.tap('#moveBowl');
  await page.waitForSelector('[data-bowl="pack"]');
  await go('street');
  await go('room');
  assert.match(await page.innerText('#environment'), /无光/);
  await page.tap('#feed');
  await page.waitForSelector('[data-lit="true"]');
  await page.tap('#moveBowl');
  await page.waitForSelector('[data-bowl="table"]');
  const before = await page.innerText('#day');
  await page.tap('#retell');
  await page.waitForSelector('#retell:enabled');
  assert.equal(await page.innerText('#day'), before);
  await page.reload();
  await page.waitForSelector('[data-bowl="table"]');
  await page.waitForSelector('#world[data-scene=room], main[data-render=flat] #map');
  await go('street');
  await go('bridge');
  assert.equal(await page.isVisible('#moveBowl'), false);
  await go('kitchen');
  assert.equal(await page.textContent('#jugValue'), '7 份');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('键盘进入地窖，读取同伴与守卫的见闻，亮灯后辨认室内物件，抽屉和返回都可操作', async t => {
  const page = await kitchen(t, false);
  const keyboard = async (selector: string) => {
    await page.focus(selector);
    await page.keyboard.press('Enter');
  };
  await keyboard('[data-go=cellar]');
  await page.waitForSelector('[data-place="cellar"]');
  assert.match(await page.innerText('#environment'), /聚落内 · 无光/);
  assert.doesNotMatch(await page.innerText('#prose'), /空餐壶/);
  await keyboard('#eyes');
  await page.waitForSelector('dialog[open]');
  assert.match(await page.innerText('dialog'), /夜生同行者/);
  assert.match(await page.innerText('dialog'), /空餐壶/);
  assert.match(await page.innerText('dialog'), /东桥内街/);
  await page.keyboard.press('Escape');
  await keyboard('#feed');
  await page.waitForSelector('[data-lit="true"]');
  await keyboard('#inspect');
  assert.match(await page.innerText('dialog'), /高柜/);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width:360, height:720 });
  await keyboard('#drawer');
  assert.equal(await page.isVisible('#prose'), false);
  await keyboard('#drawer');
  assert.equal(await page.isVisible('#prose'), true);
  await keyboard('[data-go=kitchen]');
  await page.waitForSelector('[data-place="kitchen"]');
  assert.equal(await page.textContent('#jugValue'), '7 份');
});

test('理智条、出城预算和搜寻预览可用键盘打开，取消不扣时间，确认后能查上段收支', async t => {
  const page = await kitchen(t, false);
  const key = async (s: string) => page.press(s, 'Enter');
  await key('#mindInfo');
  await page.waitForSelector('dialog[open]');
  assert.match(await page.innerText('dialog'), /暂时无法恢复 20/);
  await page.keyboard.press('Escape');
  await key('[data-go=bridge]');
  await page.waitForSelector('[data-place=bridge]');
  await key('#plan');
  await page.waitForSelector('dialog[open]');
  assert.match(await page.innerText('dialog'), /三餐.*3 份/);
  assert.match(await page.innerText('dialog'), /旧街搜寻.*36 \/ 78/);
  await page.keyboard.press('Escape');
  await key('[data-go=street]');
  await page.waitForSelector('[data-place=street]');
  await key('#search');
  await page.waitForSelector('#commit');
  assert.match(await page.innerText('dialog'), /永夜 −6.*无光 −6.*紧张 −4/);
  await page.keyboard.press('Escape');
  assert.equal(await page.innerText('#mind'), '52 / 80');
  assert.match(await page.innerText('#day'), /06:00/);
  await key('#search');
  await key('#commit');
  await page.waitForFunction(() => document.querySelector('#mind')?.textContent === '36 / 78');
  assert.match(await page.innerText('#day'), /06:30/);
  await key('#mindInfo');
  assert.match(await page.innerText('dialog'), /上段.*−16/);
  await page.keyboard.press('Escape');
  await key('#rest');
  await page.waitForFunction(() => document.querySelector('#mind')?.textContent === '29 / 76');
  await key('#records');
  assert.match(await page.innerText('dialog'), /放松 \+5/);
});

for (const mobile of [false, true]) {
  test((mobile ? '触屏' : '桌面') + '祈祷、独见、求助、重述和撤离，临界值只解除相应状态', async t => {
    const page = await kitchen(t, mobile);
    const press = (selector: string) => mobile ? page.tap(selector) : page.click(selector);
    const go = async (site: string) => {
      await press('[data-go=' + site + ']');
      await page.waitForSelector('[data-place=' + site + ']');
    };
    const check = async (value: string, status: string) => {
      await page.waitForFunction(value => document.querySelector('#mind')?.textContent === value, value);
      assert.equal(await page.getAttribute('main', 'data-mood'), status);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    await go('bridge');
    await go('street');
    await press('#search');
    await press('#commit');
    await check('36 / 78', 'uneasy');
    await press('#feed');
    await page.waitForSelector('[data-lit=true]');
    await press('#listen');
    assert.match(await page.innerText('dialog'), /祷告 −1.*受赠 −5/);
    await press('#commit');
    await page.waitForSelector('[data-place=arch]');
    await check('28 / 76', 'panic');
    await press('#switchLight');
    await page.waitForSelector('[data-lit=false]');
    await go('street');
    await check('14 / 74', 'hunted');
    assert.match(await page.innerText('#warning'), /2 段/);
    assert.ok(await page.isVisible('#phantom'));
    assert.match(await page.innerText('#prose'), /湿漉漉/);
    await press('#eyes');
    await page.waitForSelector('dialog[open]');
    assert.doesNotMatch(await page.innerText('dialog'), /湿漉漉|追杀/);
    assert.match(await page.innerText('dialog'), /惊恐/);
    await press('#close');
    const before = await page.innerText('#day');
    await press('#retell');
    await page.waitForSelector('#retell:enabled');
    await press('#retell');
    await page.waitForSelector('#prev:enabled');
    await page.reload();
    await check('14 / 74', 'hunted');
    assert.equal(await page.innerText('#day'), before);
    if (mobile) await press('#drawer');
    await press('#rescue');
    await press('#commit');
    await check('16 / 72', 'panic');
    assert.ok(!await page.isVisible('#phantom'));
    assert.match(await page.innerText('#warning'), /31/);
    assert.equal(await page.innerText('#bottle'), '壶 7 份');
    await press('#escort');
    await press('#commit');
    await page.waitForSelector('[data-place=bridge]');
    await check('16 / 72', 'panic');
    await press('#rest');
    await check('24 / 82', 'panic');
    await press('#rest');
    await check('32 / 92', 'uneasy');
    assert.ok(!await page.isVisible('#rescue'));
  });
}

test('救援耗尽先提示，遇难后重开仍倒在旧街，选遇险前重试保留原支', async t => {
  const page = await kitchen(t, true);
  const tap = async (selector: string) => {
    await page.tap(selector);
    await page.waitForSelector('#records:enabled');
  };
  await tap('[data-go=bridge]');
  await tap('[data-go=street]');
  for (let i = 0; i < 3; i++) { await tap('#search'); await tap('#commit'); }
  await page.waitForSelector('[data-mood=hunted]');
  await tap('#rest');
  await tap('#rest');
  assert.match(await page.innerText('#warning'), /时间已尽/);
  const clock = await page.innerText('#day');
  await tap('#listen');
  assert.match(await page.innerText('dialog'), /来不及.*祷告/);
  assert.doesNotMatch(await page.innerText('dialog'), /得到过回声|会收到/);
  await page.keyboard.press('Escape');
  await tap('#rescue');
  assert.match(await page.innerText('dialog'), /死亡/);
  await tap('#commit');
  await page.waitForSelector('[data-mood=fallen]');
  assert.equal(await page.innerText('#day'), clock);
  assert.equal(await page.innerText('#bottle'), '壶 8 份');
  assert.match(await page.innerText('#warning'), /残魂.*2 份/);
  assert.equal(await page.isVisible('#phantom'), false);
  assert.ok(await page.isDisabled('[data-go=bridge]'));
  await page.reload();
  await page.waitForSelector('#retryLife:enabled');
  await tap('#retryLife');
  await page.waitForSelector('[data-mood=panic]');
  assert.equal(await page.innerText('#mind'), '20 / 76');
  await tap('#records');
  assert.equal(await page.locator('dialog select option').count(), 2);
  await page.selectOption('dialog select','main');
  await page.waitForSelector('[data-mood=fallen]');
  assert.match(await page.innerText('#warning'), /残魂.*2 份/);
});

test('三维地窖的同一只箱子四墙朝内，转镜头不改朝向和时钟，重新读档仍开着', async t => {
  const page = await kitchen(t, false);
  await page.click('[data-go=cellar]');
  await page.waitForSelector('[data-place=cellar]');
  assert.equal(await page.isVisible('#arrange'), false);
  await page.click('#feed');
  await page.waitForSelector('main[data-render=three][data-lit=true]');
  await page.click('#arrange');
  await page.waitForSelector('#furniture');
  assert.equal(await page.inputValue('#furniture'), 'chest');
  await page.click('#lid');
  await page.waitForSelector('#lid[data-open=true]');
  const clock = await page.innerText('#day');
  for (const [wall,face] of [['north','south'],['west','east'],['east','west'],['south','north']] as const) {
    await page.click('[data-wall=' + wall + ']');
    await page.waitForSelector('#placement[data-facing=' + face + ']');
    if (await page.isEnabled('#placeItem')) await page.click('#placeItem');
    await page.waitForSelector('#placement[data-saved=true]');
    const before = await page.innerText('#placement');
    await page.click('#turnRight');
    assert.equal(await page.innerText('#placement'), before);
    assert.equal(await page.innerText('#day'), clock);
    assert.equal(await page.getAttribute('#lid','data-open'), 'true');
  }
  await page.reload();
  await page.waitForSelector('main[data-render=three][data-lit=true]');
  await page.click('#arrange');
  await page.waitForSelector('#placement[data-facing=north][data-saved=true]');
  assert.equal(await page.getAttribute('#lid','data-open'), 'true');
  await page.click('#finishDecor');
  await page.click('#records');
  assert.ok(await page.locator('.entry').count() <= 8);
});

test('实际模型与规则占地一致，四壁和斜摆木箱开合途中也不穿墙，桌上碗不偏离挂点',async t=>{
  const page=await kitchen(t,false);
  await page.waitForSelector('#world[data-scene=kitchen]');
  const poses=Object.keys(catalog).filter((id): id is Furniture=>id!=='bowl')
    .flatMap(id=>[0,90,180,270,37].map(angle=>{
      const item={id,x:0,y:0,angle,open:id==='chest'};
      return {...item,...pose(item)};
    }));
  // 在真实 Three.js 对象上逐顶点复核，连同合批后的每个实例。排除不占地的投影。
  const issues=await page.evaluate(async poses=>{
    const getModule=(name:string)=>import('/'+name+'.js');
    const T=await getModule('three.module'),{furniture}=await getModule('models');
    const root=new T.Group(),matrix=new T.Matrix4(),instance=new T.Matrix4(),point=new T.Vector3();
    const errors=new Set<string>(),eps=.0001;
    for(const item of poses) {
      const prop=furniture(root,item,true);
      const lid=prop.children.find((c:typeof prop)=>c.userData.hinge);
      const max=lid?.rotation.x??0;
      if(item.open && !(max < -1.4)) errors.add('箱盖未开启');
      const steps=lid?24:1;
      for(let i=0;i<=steps;i++) {
        if(lid) lid.rotation.x=max*i/steps;
        prop.updateWorldMatrix(true,true);
        const bounds=new T.Box3();
        prop.traverse((mesh:typeof prop)=>{
          if(!mesh.isMesh || !mesh.castShadow) return;
          const position=mesh.geometry.attributes.position;
          for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++) {
            matrix.copy(mesh.matrixWorld);
            if(mesh.isInstancedMesh) {
              mesh.getMatrixAt(j,instance);
              matrix.multiply(instance);
            }
            for(let k=0;k<position.count;k++) bounds.expandByPoint(point.fromBufferAttribute(position,k).applyMatrix4(matrix));
          }
        });
        if(bounds.min.x < -eps || bounds.min.z < -eps || bounds.max.x>item.width+eps || bounds.max.z>item.depth+eps)
          errors.add(item.id+' 超出占地');
        if(Math.abs(bounds.min.y)>.001) errors.add(item.id+' 未贴地');
      }
      if(item.id==='counter') {
        const slot=item.slots[0]!;
        const model=prop.children.find((o:typeof prop)=>o.userData.pick==='bowl');
        if(!model || model.getWorldPosition(point).distanceTo(new T.Vector3(slot.x,slot.height,slot.y))>eps)
          errors.add('桌碗挂点偏移');
      }
      root.remove(prop);
    }
    return [...errors];
  },poses);
  assert.deepEqual(issues,[]);
});

test('箱盖沿铰链逐帧打开，半途切到减弱动效立刻到达已保存的终点', async t => {
  const page = await kitchen(t,false);
  await page.click('[data-go=cellar]');
  await page.click('#feed');
  await page.waitForSelector('#world[data-scene=cellar]');
  await page.click('#arrange');
  await page.click('#zoom');
  const pose = async () => {
    const bounds = (await page.locator('#world').boundingBox())!;
    const data = await page.screenshot({clip:{ x:bounds.x+bounds.width/2-100, y:bounds.y+bounds.height/2-90, width:200, height:200 }});
    return data.toString('base64');
  };
  // 同一终点的 GPU 舍入曾有单通道 1/255 的差别。比较解码后的像素，不能把舍入当成中间帧。
  const changedPixels=(a:string,b:string)=>page.evaluate(async ([first,second])=>{
    async function read(png:string) {
      const image=new Image();
      image.src='data:image/png;base64,'+png;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.width;
      canvas.height=image.height;
      const ctx=canvas.getContext('2d')!;
      ctx.drawImage(image,0,0);
      return ctx.getImageData(0,0,image.width,image.height).data;
    }
    const left=await read(first!),right=await read(second!);
    if (left.length!==right.length) throw new Error('两帧尺寸不一致');
    let total=0;
    for(let i=0;i<left.length;i+=4) for(let c=i;c<i+4;c++) {
      if(Math.abs(left[c]!-right[c]!)>1) { total++; break; }
    }
    return total;
  },[a,b]);
  const toggle = async (open:boolean) => {
    await page.locator('#lid:enabled').dispatchEvent('click');
    await page.waitForSelector('#lid[data-open='+open+']:enabled');
  };
  await page.waitForSelector('#lid:enabled');
  const closed = await pose();
  await toggle(true);
  const opened = await pose();
  assert.ok(await changedPixels(opened,closed)>100);
  await toggle(false);
  assert.equal(await changedPixels(await pose(),closed),0);
  const time = new Date('2026-12-15T02:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(+time + 1000));
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await toggle(true);
  await page.clock.runFor(230);
  const mid = await pose();
  assert.ok(await changedPixels(mid,opened)>100);
  assert.ok(await changedPixels(mid,closed)>100);
  await page.emulateMedia({ reducedMotion:'reduce' });
  await page.clock.runFor(80);
  assert.equal(await changedPixels(await pose(),opened),0);
  await page.clock.resume();
  await page.click('#records');
  assert.equal(await page.locator('.entry').count(),6);
});

test('高柜挡住果篮时自动淡出，转至无遮挡侧复原。仅预览和绕看不会写入', async t => {
  const page=await kitchen(t,false);
  await page.click('[data-go=cellar]');
  await page.click('#feed');
  await page.waitForSelector('#world[data-scene=cellar]');
  // 固定房型的果篮在 (2,2)，柜放到 (2,3) 后完全挡在初始相机和果篮之间。
  const response=await page.request.post(new URL('/api',page.url()).href,{data:{
    op:'act',saveId:'solo',branchId:'main',expectedVersion:2,actionId:'cabinet',
    action:{type:'arrange',id:'cupboard',angle:0,x:2,y:3},
  }});
  assert.ok((await response.json()).result.ok);
  await page.reload();
  await page.waitForSelector('#world[data-scene=cellar]');
  await page.click('#arrange');
  await page.selectOption('#furniture','basket');
  await page.waitForSelector('#placement[data-saved=true]');
  await page.click('#zoom');
  assert.match(await page.innerText('.landscape'),/高柜已淡化/);
  await page.click('#turnRight');
  await page.click('#turnRight');
  assert.doesNotMatch(await page.innerText('.landscape'),/高柜已淡化/);
  await page.click('[data-wall=west]');
  await page.waitForSelector('#placement[data-saved=false]');
  await page.click('#finishDecor');
  await page.click('#records');
  assert.equal(await page.locator('.entry').count(),4);
});

test('窄屏在地窖把箱子斜放到 37°，近看和换方向不写入，重新读档保持角度', async t => {
  const page = await kitchen(t,true);
  await page.setViewportSize({width:360,height:740});
  await page.tap('[data-go=cellar]');
  await page.waitForSelector('[data-place=cellar]');
  await page.tap('#feed');
  await page.waitForSelector('main[data-render=three][data-lit=true]');
  await page.tap('#arrange');
  await page.waitForSelector('#lid:enabled');
  await page.fill('#degrees','37');
  await page.press('#degrees','Enter');
  await page.waitForSelector('#placement[data-facing=diagonal]');
  await page.tap('#placeItem');
  await page.waitForSelector('#placement[data-saved=true]');
  await page.tap('#zoom');
  await page.tap('#turnLeft');
  assert.equal(await page.inputValue('#degrees'),'37');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.reload();
  await page.waitForSelector('[data-render=three]');
  await page.tap('#arrange');
  await page.waitForSelector('#placement[data-facing=diagonal][data-saved=true]');
  assert.equal(await page.inputValue('#degrees'),'37');
  await page.tap('#finishDecor');
  await page.tap('#records');
  assert.equal(await page.locator('.entry').count(),4);
});

test('触屏从三维地面直接点中果篮，挪动并斜放后断开图形上下文，简图和恢复后保持同一位置',async t=>{
  const page=await kitchen(t,true);
  await page.tap('[data-go=cellar]');
  await page.tap('#feed');
  await page.waitForSelector('main[data-lit=true] #world[data-scene=cellar]');
  const rect=(await page.locator('#world').boundingBox())!;
  // 固定房型，390×844 下从画布点中篮身，再点地面上的另一个可用位置。
  await page.touchscreen.tap(rect.x+163,rect.y+128);
  await page.waitForSelector('#placement[data-saved=true]');
  assert.equal(await page.inputValue('#furniture'),'basket');
  const start=await page.innerText('#placement');
  await page.touchscreen.tap(rect.x+195,rect.y+181);
  assert.notEqual(await page.innerText('#placement'),start);
  await page.fill('#degrees','61');
  await page.press('#degrees','Enter');
  await page.waitForSelector('#placement[data-facing=diagonal]');
  await page.tap('#placeItem');
  await page.waitForSelector('#placement[data-saved=true]');
  const saved=await page.innerText('#placement');
  const extension=await page.locator('#world').evaluateHandle(el=>
    (el as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!);
  await extension.evaluate(gl=>gl.loseContext());
  await page.waitForSelector('[data-render=flat] #map');
  assert.equal(await page.innerText('#placement'),saved);
  await extension.evaluate(gl=>gl.restoreContext());
  await page.waitForSelector('[data-render=three] #world');
  assert.equal(await page.inputValue('#degrees'),'61');
  assert.equal(await page.innerText('#placement'),saved);
  await page.reload();
  await page.waitForSelector('#world[data-scene=cellar]');
  await page.tap('#arrange');
  await page.selectOption('#furniture','basket');
  await page.waitForSelector('#placement[data-saved=true]');
  assert.equal(await page.innerText('#placement'),saved);
});

test('文字选择果篮，键盘按世界方向微调位置并保存，取消木桶预览，开箱重访仍能合上',async t=>{
  const page=await kitchen(t,false);
  const send=async (words:string)=>{
    await page.fill('#words',words);
    await page.press('#words','Enter');
  };
  await send('地窖');
  await page.waitForSelector('[data-place=cellar]');
  await send('点灯');
  await page.waitForSelector('main[data-render=three][data-lit=true]');
  await send('布置果篮');
  await page.waitForSelector('#placement[data-saved=true]');
  assert.equal(await page.inputValue('#furniture'),'basket');
  await page.press('#turnLeft','Enter');
  await page.press('#placement','ArrowRight');
  assert.match(await page.innerText('#placement'),/4 列 3 行/);
  await page.press('#placeItem','Enter');
  await page.waitForSelector('#placement[data-saved=true]');
  await page.selectOption('#furniture','barrel');
  await page.waitForSelector('#placement[data-saved=true]');
  await page.press('[data-wall=north]','Enter');
  await page.press('#placement','Escape');
  await send('开箱');
  await page.waitForFunction(()=>document.querySelector('#prose')?.textContent?.includes('箱盖'));
  await page.reload();
  await page.waitForSelector('[data-place=cellar]');
  await send('布置编藤果篮');
  await page.waitForSelector('#placement[data-saved=true]');
  assert.match(await page.innerText('#placement'),/4 列 3 行/);
  await page.selectOption('#furniture','chest');
  await page.waitForSelector('#lid[data-open=true]:enabled');
  await send('合箱');
  await page.waitForSelector('#lid[data-open=false]:enabled');
  await page.click('#records');
  assert.equal(await page.locator('.entry').count(),6);
});

test('三维食堂的四个热点跟随模型，桌面与窄屏都能选中', async t => {
  const page=await kitchen(t,false);
  await page.waitForSelector('[data-render=three] #world[data-scene=kitchen]');
  for(const [width,height] of [[1280,720],[360,760]] as const) {
    await page.setViewportSize({width,height});
    for (const [key,name] of Object.entries({ lamp:'铜灯', pot:'汤锅', cake:'酥皮糕点', jug:'随身壶' })) {
      const spot=page.locator('.spot.'+key);
      await spot.click();
      assert.equal(await page.innerText('#item'),name);
      const rect=await spot.boundingBox();
      assert.ok(rect && rect.x>=0 && rect.x+rect.width<=width);
    }
  }
});

test('布置时从文字栏熄灯会收起预览，图层显示无光，重亮后仍是三维旧布局',async t=>{
  const page=await kitchen(t,true);
  await page.tap('[data-go=cellar]');
  await page.tap('#feed');
  await page.waitForSelector('#world[data-scene=cellar]');
  await page.tap('#arrange');
  await page.waitForSelector('#lid:enabled');
  const original=await page.innerText('#placement');
  await page.tap('[data-wall=west]');
  await page.tap('#boundary');
  await page.tap('#lighting');
  await page.fill('#words','熄灯');
  await page.press('#words','Enter');
  await page.waitForSelector('[data-lit=false] #switchLight:enabled');
  assert.equal(await page.isVisible('#workshop'),false);
  assert.equal(await page.getAttribute('main','data-render'),'three');
  assert.match(await page.innerText('.landscape'),/聚落内.*无光/s);
  await page.tap('#switchLight');
  await page.waitForSelector('[data-lit=true] #arrange');
  assert.match(await page.innerText('.landscape'),/聚落内.*提灯/s);
  await page.tap('#arrange');
  await page.waitForSelector('#lid:enabled');
  assert.equal(await page.innerText('#placement'),original);
});

test('东桥城界和照明能叠加，桥外、拱洞、营地、空屋离开重返都正常绘制', async t => {
  const page=await kitchen(t,false);
  await page.waitForSelector('#world[data-scene=kitchen]');
  for(const id of ['bridge','street','arch','street','camp','street','room','street','bridge','kitchen']) {
    await page.click('[data-go='+id+']');
    await page.waitForSelector('#world[data-scene='+id+']');
    assert.ok(Number(await page.getAttribute('#world','data-calls'))>20);
    if(id==='bridge' && await page.getAttribute('#boundary','aria-pressed')==='false') {
      await page.click('#boundary');
      await page.click('#lighting');
      await page.click('#zoom');
      assert.equal(await page.getAttribute('#zoom','aria-pressed'),'true');
      await page.click('#zoom');
    }
  }
});

test('没有 WebGL 2 也能在手机简图点位、开盖、斜摆和读档', async t => {
  const page=await kitchen(t,true);
  const outdoor:string[]=[];
  page.on('request',request=>{
    const path=new URL(request.url()).pathname;
    if (['/pieces.png','/bridge.png','/riverside.png'].includes(path)) outdoor.push(path);
  });
  await page.addInitScript(() => {
    const get=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{ value:function (mode:string,...options:unknown[]) {
      return mode==='webgl2' ? null : Reflect.apply(get,this,[mode,...options]);
    }});
  });
  await page.reload();
  await page.waitForSelector('#take:enabled');
  await page.tap('[data-go=cellar]');
  await page.waitForSelector('[data-place=cellar]');
  await page.tap('#feed');
  await page.waitForSelector('main[data-render=flat] #map');
  assert.ok(!await page.isVisible('#turnRight'));
  assert.ok(!await page.isVisible('#world'));
  await page.tap('#arrange');
  await page.tap('#lid');
  await page.waitForSelector('#lid[data-open=true]');
  await page.tap('[data-wall=south]');
  await page.waitForSelector('#placement[data-facing=north]');
  await page.fill('#angle','37');
  await page.waitForSelector('#placement[data-facing=diagonal]');
  await page.tap('#placeItem');
  await page.waitForSelector('#placement[data-saved=true]');
  await page.tap('[data-wall=north]');
  const before=await page.innerText('#placement');
  const rect=(await page.locator('#map').boundingBox())!;
  for(const x of [2.5,6.5,3.5,5.5,4.5]) {
    await page.touchscreen.tap(rect.x+(685+(x-3.5)*84)*rect.width/1536,rect.y+(203+(x+3.5)*40)*rect.height/1024);
    if(await page.innerText('#placement')!==before) break;
  }
  assert.notEqual(await page.innerText('#placement'),before);
  await page.reload();
  await page.waitForSelector('[data-render=flat] #arrange');
  await page.tap('#arrange');
  await page.waitForSelector('#placement[data-facing=diagonal][data-saved=true]');
  assert.equal(await page.inputValue('#degrees'),'37');
  assert.equal(await page.getAttribute('#lid','data-open'),'true');
  assert.deepEqual(outdoor,[],'布置地窖不应加载室外的摊车、火盆和路景');
});
