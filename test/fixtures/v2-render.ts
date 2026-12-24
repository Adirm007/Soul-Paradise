import assert from 'node:assert/strict';
import type {Page} from 'playwright-core';
import type {Route} from './v2-browser.ts';
import {readArt,renderGroups} from './v2-observer.mjs';


export async function quality(page:Page,level:string) {
  await page.locator('#display').click();
  await page.locator('#quality').selectOption(level);
  await page.locator('#preferences [popovertargetaction=hide]').click();
}
export async function frame(r:Route,lod:number,over?:string[]) {
  const p=r.page,block=r.city.room?.id??r.city.district;
  // 首次进街会先画简化几何。异步导入独立于 waitForFunction，轮询时只返回同步布尔值。
  const ready=await p.evaluateHandle(async ()=>{
    const load=(name:string)=>import('/scene-assets/'+name+'.js');
    const [models,library]=await Promise.all([load('models'),load('library')]);
    let revision=0;
    return ()=>{
      const current=models.kitRevision();
      if(!current||!library.resourceUsage().some((r:{batch:string;users:number;pending:boolean})=>
        r.batch==='hd2d'&&r.users>0&&!r.pending))return false;
      // 资源到账触发 invalidate，下一帧才完成旧树替换。
      if(current!==revision){revision=current;return false;}
      return true;
    };
  });
  try{
    await p.waitForFunction(({lod,block,ready})=>{
      const e=document.querySelector<HTMLCanvasElement>('#cityView');
      if(!e||e.hidden||e.dataset.moving||e.dataset.block!==block||Number(e.dataset.lod)!==lod||!e.dataset.artCost)return false;
      return ready()&&JSON.parse(e.dataset.artCost).blocks===1;
    },{lod,block,ready},{timeout:120000});
  }finally{await ready.dispose()}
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
  // HD-2D 精模按材质槽提交，按重构方案 §3.10 校验。直出回退仍用原档位预算。
  const budget=['high','mid','compact'].includes(data.hd2d??'')?900:(lod===2?120:75);
  if(cost.calls>budget){
    console.log('GROUPS '+JSON.stringify(await p.evaluate(renderGroups)));
    const message=block+' LOD '+lod+' 调用 '+cost.calls+' / '+budget+'，三角形 '+cost.triangles;
    if(over)over.push(message);else assert.fail(message);
  }
  assert.ok(r.city.generated||hooks.length>0,'专属场景挂点为空');
  return {art,cost,hooks,row};
}
export async function clear(r:Pick<Route,'page'|'city'>) {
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
