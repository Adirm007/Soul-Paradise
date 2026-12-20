import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright-core';
import { kitchen } from './fixture.ts';
import { surveyEast } from '../fixtures/survey.ts';

function actions(page:Page,touch=false) {
  const use=async(...selectors:string[])=>{
    for (const selector of selectors) {
      if (touch) await page.tap(selector);
      else await page.click(selector);
    }
  };
  const say=async(text:string)=>{
    await page.fill('#words',text);
    await page.press('#words','Enter');
  };
  const read=async()=> (await page.request.post(new URL('/api',page.url()).href,{
    data:{op:'open',saveId:'solo',branchId:'main'},
  })).json();
  const fits=async()=>assert.ok(await page.evaluate(()=>['html','header','#modal','#content','#councilSheet','#rosterSheet','#lodgingSheet'].every(selector=>{
    const item=document.querySelector(selector);
    return !item || item.scrollWidth<=item.clientWidth+1;
  })));
  return {use,say,read,fits};
}

test('320 宽交班表中亲自移交，重连可收回。查看轮休与货路不改存档',async t=>{
  const page=await kitchen(t,true,'east-vigil');
  await page.setViewportSize({width:320,height:640});
  const {use,say,read,fits}=actions(page,true);
  await use('#drawer','#council','#roster');
  assert.match(await page.innerText('#rosterSheet'),/麻绳班.*松脂班/s);
  assert.match(await page.innerText('#rosterSheet'),/08:00.*近桥/s);
  await fits();
  assert.equal((await read()).state.version,0);
  await use('#delegate');
  await page.waitForSelector('#notice:has-text("交给了后勤组")');
  await page.reload();
  await use('#drawer','#council');
  assert.match(await page.innerText('#councilSheet'),/后勤组代管/);
  assert.ok(await page.isDisabled('#signOrder'));
  await use('#close','#drawer');
  await say('班表');
  await page.waitForSelector('#delegate');
  assert.match(await page.innerText('#delegate'),/收回/);
  await fits();
  await use('#delegate','[data-go=bridge]','#inspect');
  assert.match(await page.innerText('#content'),/麻绳班/);
  assert.equal((await read()).state.version,3);
  assert.equal((await read()).forecast.council.delegated,false);
});

test('从一句提议到现场看房。三维房间显示四套睡袋，长桌归位，近桥仍能开猎',async t=>{
  const page=await kitchen(t,false,'east-vigil');
  const {use,say,read,fits}=actions(page);
  const idea='把登记厅的空房改成宿舍。桥先不动，我去看看城里究竟空了多少房子。';
  await say(idea);
  await page.waitForSelector('#visitHall');
  assert.equal((await read()).state.version,0);
  await use('#visitHall','#lodgingSheet[data-at=bridge] #visitHall');
  await page.waitForSelector('#lodgingSheet[data-at=hall] #houseAction:enabled');
  assert.equal(await page.locator('#lodgingSheet [data-bed]').count(),4);
  await fits();
  await page.keyboard.press('Escape');
  const empty=await read();
  assert.equal(empty.state.version,2);
  assert.equal(empty.scene.layout.bedding,undefined);
  await say('让五个桥工住进登记厅');
  await page.waitForSelector('#houseAction:disabled');
  assert.match(await page.innerText('#lodgingSheet'),/四|4/);
  await use('#close');
  await say('登记厅腾出来给四个桥工打地铺');
  await use('#houseAction');
  await page.waitForSelector('main[data-render=three][data-beds="4"] #world[data-scene=hall]');
  assert.match(await page.innerText('h1'),/宿舍/);
  const signed=await read();
  assert.equal(signed.scene.layout.bedding.length,4);
  assert.equal(signed.state.version,3);
  await page.reload();
  await page.waitForSelector('#world[data-scene=hall]');
  assert.deepEqual((await read()).scene.layout,signed.scene.layout);
  await use('#turnRight','#arrange','#finishDecor','[data-go=bridge]','#council');
  assert.match(await page.innerText('#councilSheet'),/登记厅/);
  await use('#close','[data-go=street]');
  await page.waitForSelector('#world[data-scene=street]');
  assert.match(await page.innerText('#environment'),/聚落外/);
  assert.equal((await read()).scene.here.canSpawn,true);
  await use('[data-go=bridge]','[data-go=kitchen]','#retell');
  await page.waitForSelector('#prose:has-text("长桌")');
  assert.equal((await read()).pages[0].requests,0);
});

test('在新档完成两次绕行、轮班、停梯、日结与日出。看方案不扣魂，重开可拿走旧摊的碗',async t=>{
  const page=await kitchen(t,false,'east-vigil');
  const {use,say,read,fits}=actions(page);
  await use('#council','#order-expand');
  assert.match(await page.innerText('#orderDetail'),/−60/);
  assert.ok(await page.isDisabled('#signOrder'));
  await use('#order-outpost');
  assert.match(await page.innerText('#orderDetail'),/第九拱/);
  await fits();
  await page.keyboard.press('Escape');
  assert.equal((await read()).state.version,0);
  await use('[data-go=bridge]','[data-go=street]','#feed','#feed','#challenge','#skirt',
    '[data-go=arch]','#challenge','#skirt','[data-go=street]','[data-go=camp]','[data-go=street]',
    '[data-go=room]','[data-go=street]','[data-go=bridge]');
  await page.waitForSelector('#world[data-scene=bridge]');
  await say('东桥计划');
  await use('#order-outpost','#signOrder');
  await page.waitForSelector('main[data-east=outpost]');
  await use('#council','#order-save');
  assert.match(await page.innerText('#orderDetail'),/货梯/);
  const before=await read();
  assert.equal(before.scene.east,'outpost');
  await use('#signOrder');
  await page.waitForSelector('main[data-east=waiting]');
  await use('[data-go=street]','#boundary','#lighting');
  assert.equal(await page.innerText('#areaKey'),'聚落内');
  assert.equal(await page.innerText('#lightKey'),'脚下无光');
  await use('[data-go=bridge]','[data-go=kitchen]');
  await say('查看日程');
  await page.getByRole('button',{name:'结算一日',exact:true}).click();
  await page.waitForSelector('main[data-east=district]');
  assert.match(await page.innerText('#prose'),/第一次.*日出/);
  await use('#council');
  assert.match(await page.innerText('#councilSheet'),/仓库.*份/);
  await use('#close','[data-go=bridge]','#switchLight','[data-go=street]');
  await page.waitForSelector('#world[data-scene=street]');
  assert.equal(await page.innerText('#lightKey'),'日照');
  assert.equal(await page.innerText('#areaKey'),'聚落内');
  await page.reload();
  await page.waitForSelector('#world[data-scene=street]');
  assert.match(await page.innerText('#prose'),/早餐摊/);
  await page.locator('#world').click({position:{x:451,y:174}});
  await page.waitForSelector('#modal[open] #heading:has-text("麻绳班")');
  assert.match(await page.innerText('#content'),/坡道/);
  await use('#close');
  // 1280×720 的全景，白陶碗在红白条纹棚下。直接点立体物件，再通过日志放回。
  await page.locator('#world').click({position:{x:618,y:178}});
  await page.waitForSelector('main[data-bowl=pack]');
  await use('#moveBowl');
  await page.waitForSelector('main[data-bowl=table]');
  await use('#moveBowl');
  await page.waitForSelector('main[data-bowl=pack]');
  const dawn=await read();
  assert.equal(dawn.scene.here.source,'sun');
  assert.equal(dawn.state.balances.jug,2);
  assert.equal(dawn.steps.filter((s:any)=>s.action.type==='settlement').length,2);
  assert.equal(dawn.pages.length,0);
  await page.locator('#world').click({position:{x:661,y:253}});
  await page.waitForSelector('#modal[open] #heading:has-text("首班车")');
  await page.getByRole('dialog').getByRole('button',{name:/野地营火/}).click();
  await page.waitForSelector('#world[data-scene=camp]');
  assert.match(await page.innerText('#prose'),/首班车停在营火/);
  assert.equal(await page.innerText('#areaKey'),'聚落外');
});

test('320 宽无 WebGL，触屏能签贸易协议并直接点迁至东头的白陶碗。改从交接前分支不搬摊',async t=>{
  const page=await kitchen(t,true,'east-vigil');
  const {use,read,fits}=actions(page,true);
  await page.setViewportSize({width:320,height:640});
  let version=0;
  const act=async(action:object)=>{
    const response=await page.request.post(new URL('/api',page.url()).href,{data:{
      op:'act',saveId:'solo',branchId:'main',actionId:'road-'+version,action,expectedVersion:version,
    }});
    const result=await response.json();
    assert.ok(result.result.ok,result.result.reason);
    version=result.state.version;
  };
  await surveyEast(act);
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]) {
      return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.reload();
  await use('#drawer','#council','#order-outpost');
  await fits();
  await use('#signOrder','main[data-east=outpost] #council','#order-trade');
  await fits();
  assert.match(await page.innerText('#orderDetail'),/通行权/);
  await use('#signOrder','main[data-east=waiting] #council');
  await page.getByRole('button',{name:'查看日程',exact:true}).tap();
  await page.getByRole('button',{name:'结算一日',exact:true}).tap();
  await use('main[data-east=district] [data-go=bridge]','#switchLight','[data-go=street]','#boundary','#lighting');
  const flat=page.locator('#map[data-scene=street]');
  await flat.waitFor();
  assert.equal(await page.innerText('#lightKey'),'日照');
  assert.equal(await page.innerText('#areaKey'),'聚落内');
  const bounds=(await flat.boundingBox())!;
  const tapMap=(x:number,y:number)=>page.touchscreen.tap(bounds.x+bounds.width*x/1536,bounds.y+bounds.height*y/1024);
  await tapMap(420,550);
  assert.ok(!await page.isVisible('#modal'));
  assert.equal((await read()).scene.bowl,'table');
  await tapMap(595,650);
  await page.waitForSelector('#modal[open] #heading:has-text("首班车")');
  await use('#close');
  await tapMap(890,320);
  await page.waitForSelector('#modal[open] #heading:has-text("麻绳班")');
  assert.match(await page.innerText('#content'),/商队/);
  await use('#close');
  await tapMap(1299,328);
  await page.waitForSelector('main[data-bowl=pack]');
  await use('#records');
  await page.locator('.entry').filter({hasText:'邻城换得'}).getByRole('button',{name:'从行动前分支'}).tap();
  await page.waitForSelector('main[data-east=outpost]');
  await use('[data-go=bridge]');
  await page.waitForSelector('#map[data-scene=bridge]');
  assert.equal(await page.getAttribute('main','data-bowl'),'table');
  assert.equal((await read()).scene.bowl,'pack');
  await fits();
});
