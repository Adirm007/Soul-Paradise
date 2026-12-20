import assert from 'node:assert/strict';
import type {Page} from 'playwright-core';
import type {Route} from './v2-browser.ts';
import {readArt,renderGroups} from './v2-observer.mjs';


export async function quality(page:Page,level:string) {
  await page.locator('#display').click();
  await page.locator('#quality').selectOption(level);
  await page.locator('#preferences button').click();
}
export async function frame(r:Route,lod:number,over?:string[]) {
  const p=r.page,block=r.city.room?.id??r.city.district;
  await p.waitForFunction(({lod,block})=>{
    const e=document.querySelector<HTMLCanvasElement>('#cityView');
    if(!e||e.hidden||e.dataset.moving||e.dataset.block!==block||Number(e.dataset.lod)!==lod||!e.dataset.artCost)return false;
    return JSON.parse(e.dataset.artCost).blocks===1;
  },{lod,block},{timeout:30000});
  const canvas=p.locator('#cityView');
  const data=await canvas.evaluate(e=>({...e.dataset}));
  const art=await p.evaluate(readArt);
  const cost=JSON.parse(data.artCost!);
  const hooks=data.hooks?.split(' ').filter(Boolean)??[];
  const row={block,lod,light:data.lighting,hooks,...cost,live:art.live,materials:art.materials,created:art.created,closed:art.closed,
    sprites:art.actors.length,motions:art.moves.map((m:{name:string})=>m.name)};
  console.log('ART '+JSON.stringify(row));
  assert.equal(art.blocks,1);
  assert.deepEqual(art.orphan,[]);
  assert.deepEqual(art.early,[]);
  assert.deepEqual(art.duplicates,[]);
  assert.deepEqual(art.bad,[]);
  assert.ok(art.actors.length>=1,'玩家与居民应具有精灵纹理');
  assert.ok(art.materials>0&&art.geometries>0);
  assert.ok(data.lighting);
  assert.equal(cost.lod,lod);
  assert.ok(cost.calls>0&&cost.triangles>0);
  if(cost.calls>(lod===2?120:75)){
    console.log('GROUPS '+JSON.stringify(await p.evaluate(renderGroups)));
    const message=block+' LOD '+lod+' 调用 '+cost.calls;
    if(over)over.push(message);else assert.fail(message);
  }
  assert.ok(r.city.generated||hooks.length>0,'专属场景挂点为空');
  return {art,cost,hooks,row};
}
export async function clear(r:Route) {
  const p=r.page;
  await p.locator('#mapMode').click();
  await p.locator('#flat:visible').waitFor();
  const art=await p.evaluate(readArt);
  assert.equal(art.blocks,0);
  assert.equal(art.live,0);
  assert.equal(art.created,art.closed);
  assert.deepEqual(art.duplicates,[]);
  console.log('RELEASE '+JSON.stringify({city:r.city.cityId,mounted:art.mounted,maxBlocks:art.maxBlocks,disposed:art.closed,live:art.live}));
}
