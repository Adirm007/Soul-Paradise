import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Page } from 'playwright-core';
import { kitchen } from './fixture.ts';
import { lampRoad, useFlatMap } from '../fixtures/lamp-road.ts';

async function current(page:Page) {
  const reply=await page.request.post(new URL('/api',page.url()).href,{
    data:{op:'open',saveId:'solo',branchId:'main'},
  });
  assert.ok(reply.ok());
  return reply.json();
}

test('地窖 · 看清再存取，重进后能取消慢查。拉环不扣壶，熄提灯后刷新还能看见回程灯',async t=>{
  const page=await kitchen(t,false,'trace');
  const click=async (...selectors:string[])=>{for(const s of selectors) await page.click(s);};
  await click('[data-go=cellar]');
  await page.waitForSelector('#world[data-scene=cellar]');
  assert.equal(await page.isVisible('#chest'),false);
  await click('#feed','#chest','#chestLid');
  await page.waitForSelector('#chestDeposit:enabled');
  assert.equal(await page.inputValue('#chestQty'),'2');
  assert.equal(await page.isDisabled('#chestWithdraw'),true);
  await page.fill('#chestQty','4');
  assert.match(await page.innerText('#chestCost'),/还差 1 份/);
  await page.fill('#chestQty','0.0001');
  assert.equal(await page.isDisabled('#chestDeposit'),true);
  await page.fill('#chestQty','2');
  await click('#chestDeposit');
  await page.waitForSelector('#chestSheet[data-phase=marked]');
  assert.match(await page.innerText('#chestStock'),/2 份/);
  assert.equal(await page.innerText('#bottle'),'壶 5 份');
  await page.fill('#chestQty','0.125');
  await click('#chestWithdraw');
  await page.waitForSelector('#chestStock:has-text("1.875 份")');
  await page.fill('#chestQty','0.125');
  await click('#chestDeposit');
  await page.waitForSelector('#chestStock:has-text("2 份")');
  await click('#close','[data-go=kitchen]','[data-go=cellar]');
  await page.waitForSelector('#chest[data-phase=returned]');
  const before=await current(page);
  await page.focus('#chest');
  await page.keyboard.press('Enter');
  await click('#chestSearch');
  assert.match(await page.innerText('#dialPreview'),/06:30/);
  await page.keyboard.press('Escape');
  assert.deepEqual(await current(page),before);
  await click('#chest','#chestSearch','#dialConfirm');
  await page.waitForSelector('#chest[data-phase=ready]');
  assert.match(await page.innerText('#day'),/06:30/);
  await click('#switchLight');
  await page.waitForSelector('main[data-lit=false] #chest');
  await click('#chest');
  assert.equal(await page.isVisible('#chestPlan'),false);
  assert.match(await page.innerText('#chestSheet'),/铜环.*1 份/s);
  await click('#chestLight');
  await page.waitForSelector('main[data-lit=true] #chest[data-left="4"]');
  assert.equal(await page.innerText('#bottle'),'壶 5 份');
  await page.reload();
  await page.waitForSelector('#world[data-scene=cellar]');
  await click('#lighting');
  assert.match(await page.innerText('#lightKey'),/回程灯 4 段/);
  await click('#chest');
  assert.match(await page.innerText('#chestStock'),/1 份/);
  assert.equal(await page.isDisabled('#chestLight'),true);
  await click('#close','#rest');
  await page.waitForSelector('#chest[data-left="3"]');
  assert.equal((await current(page)).state.consumed,2);
});

test('320 触屏简图 · 把碗带到旧街再借反光。熄提灯后看不到位置，摸黑拉环，灯亮后有倒计时',async t=>{
  const page=await kitchen(t,true);
  await useFlatMap(page);
  await page.setViewportSize({width:320,height:640});
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #take:enabled');
  await lampRoad(page,async name=>{
    if (name!=='lit') {
      const diagram=await page.locator('.lampChart svg').boundingBox();
      assert.ok(diagram && diagram.height>=80 && diagram.width>=100,'小图要能看清箱子和灯纹');
    }
    const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll(
      'html,#modal,#content,#chestSheet,#dialPreview,#chestCost,.lampChart,#legend,#routes'))
      .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.className));
    assert.deepEqual(clipped,[],name+' 溢出');
  },true);
  await page.reload();
  await page.waitForSelector('main[data-render=flat] #chest[data-left="3"]');
  const {scene}=await current(page);
  assert.equal(scene.chest.method,'reflect');
  assert.equal(scene.bowl,'table');
  assert.equal(scene.here.settled,false);
});

test('登记厅 · 预览挪箱不改变家具。放好再按压痕拨盘，照度圈在四面墙内，实灯贴合箱扣',async t=>{
  const page=await kitchen(t,false,'sunrise');
  const use=async (...selectors:string[])=>{for (const s of selectors) await page.click(s);};
  await use('[data-go=bridge]','[data-go=hall]','#chest','#chestLid','#chestDeposit');
  await page.waitForSelector('#chestSheet[data-phase=marked]');
  await use('#close','[data-go=bridge]','[data-go=hall]');
  await page.waitForSelector('#chest[data-phase=returned]');
  const before=await current(page);
  await use('#chest','#chestMove');
  await page.waitForSelector('#placement[data-saved=false][data-reveal=true]');
  assert.deepEqual(await current(page),before);
  await use('#finishDecor','#chest');
  assert.equal(await page.isVisible('#chestTrace'),false);
  await use('#chestMove','#placeItem:enabled');
  await page.waitForSelector('#placement[data-saved=true]');
  await use('#finishDecor');
  const canvas=(await page.locator('#world').boundingBox())!;
  // 固定种子 sunrise。旧位在地板画面的右下，直接点地纹。
  await page.mouse.click(canvas.x+canvas.width*.614,canvas.y+canvas.height*.711);
  await page.waitForSelector('#dialPreview');
  assert.match(await page.innerText('#dialPreview'),/不走时/);
  await use('#dialConfirm','#chest','#chestLight');
  await page.waitForSelector('#chest[data-left="4"]');
  const {scene}=await current(page);
  assert.equal(scene.chest.method,'trace');
  const issues=await page.evaluate(async data=>{
    const load=(name:string)=>import('/'+name+'.js');
    const T=await load('three.module'), {room,lampArc}=await load('rooms');
    const root=new T.Group(),plan=room(data,root,0.4);
    const errors:string[]=[];
    const at=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
    const mark=plan.props.get('mark');
    if (!mark || mark.getWorldPosition(at(0,0,0)).distanceTo(at(data.chest.mark.x,0,data.chest.mark.y))>.05)
      errors.push('旧位没有压痕');
    const box=plan.props.get('chest');
    const bulb=box.getObjectByName('回程灯');
    if (!bulb?.isPointLight || bulb.getWorldPosition(at(0,0,0)).distanceTo(new T.Vector3(...data.returnLamp.origin))>1e-6)
      errors.push('回程灯偏离挂点');
    for (const x of [.06,8.94]) for (const z of [.06,6.94]) {
      const overlay=new T.Group();
      lampArc(overlay,[x,.39,z]);
      const bounds=new T.Box3().setFromObject(overlay,true);
      if (bounds.isEmpty() || bounds.min.x<-.025 || bounds.min.z<-.025 || bounds.max.x>9.025 || bounds.max.z>7.025)
        errors.push('光圈越界 '+x+','+z);
    }
    return errors;
  },scene);
  assert.deepEqual(issues,[]);
});
