import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { hd2dFiles, startWorld, staticFiles } from '../src/world/server.ts';
import { sceneFiles } from '../web/world/scene-catalog.js';
import { characterFiles } from '../web/world/characters/catalog.js';

test('生成世界的所有页面模块都能解析，含按需加载的立体地图和简图',()=>{
  // 一个进程按 ES 模块语法解析全部文件，不执行 DOM 或 Three 初始化。
  const scripts=staticFiles.filter(p=>p.startsWith('web/') && /\.m?js$/.test(p));
  assert.ok(scripts.some(p=>p.endsWith('.mjs')));
  execFileSync(process.execPath,['--experimental-vm-modules','--input-type=module','-e',[
    "import {SourceTextModule} from 'node:vm';",
    "import {readFileSync} from 'node:fs';",
    "for(const file of JSON.parse(readFileSync(0,'utf8'))) new SourceTextModule(readFileSync(file,'utf8'),{identifier:file});",
  ].join('\n')],{windowsHide:true,input:JSON.stringify(scripts),stdio:'pipe'});
});

test('世界入口只给出共用布景、通用精灵表与本版角色清单，不引用试玩地点、事件、人物表和不在包内的模块',async t=>{
  const server=await startWorld({port:0,seed:'起步',file:':memory:'});
  t.after(()=>server.close());
  const allowed=['pilgrims','crew','ray','herd','surfaces','artisan'];
  const roots=allowed.map(name=>'web/'+name+'.png');
  assert.equal(characterFiles.length,84);
  const assets=[...sceneFiles,...characterFiles];
  const maps=assets.filter((p:string)=>p.endsWith('.png')).map((p:string)=>'web/world/'+p);
  const images=staticFiles.filter(p=>p.endsWith('.png'));
  const textures=hd2dFiles.filter(p=>p.startsWith('web/world/scene-assets/textures/') && p.endsWith('.png'));
  assert.equal(textures.length,243);
  const models=hd2dFiles.filter(p=>p.endsWith('.glb'));
  assert.equal(models.length,380);
  assert.equal(models.filter(p=>p.includes('/models/interior/')).length,78);
  assert.equal(models.filter(p=>p.endsWith('.lod1.glb')).length,60);
  assert.ok(staticFiles.includes('web/world/depth-panels.js'));
  assert.deepEqual(images.filter(p=>/^web\/[^/]+$/.test(p)).sort(),roots.sort());
  assert.deepEqual(images.filter(p=>!roots.includes(p)).sort(),[...maps,...textures].sort());
  const routes=new Map(staticFiles.map(file=>[file==='web/world/index.html'?'/':
    file.replace(/^(?:web\/world|web|node_modules\/three\/build)\//,'/'),file]));
  assert.equal(routes.size,staticFiles.length);
  for (const file of assets) assert.equal(routes.get('/'+file),'web/world/'+file);
  for (const file of hd2dFiles) assert.equal(routes.get(file.slice('web/world'.length)),file);
  for (const [route,path] of routes) {
    const response=await fetch(server.url+route);
    assert.equal(response.status,200,path);
    const bytes=Buffer.from(await response.arrayBuffer());
    if (route!=='/') assert.ok(bytes.equals(readFileSync(path)),path+' 路由内容不符');
    if (path.endsWith('.png')) {
      assert.match(response.headers.get('content-type')??'',/^image\/png/,path);
      continue;
    }
    if (path.endsWith('.glb')) {
      assert.match(response.headers.get('content-type')??'',/^model\/gltf-binary(?:;|$)/,path);
      continue;
    }
    if (/\.m?js$/.test(path)) assert.match(response.headers.get('content-type')??'',/^text\/javascript/,path);
    if(!path.startsWith('web/')) continue;
    const src=bytes.toString('utf8');
    assert.doesNotMatch(src,/灰港|东桥|雪路|诺尔|伊沃|缺角|noel|finn|underpass/i,path);
    for(const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"]([^'"\r\n]+\.m?js)['"]/g)) {
      const name=m[1]!;
      assert.match(name,/^(?:\.\.?\/|\/(?!\/))/,path);
      const target=new URL(name,server.url+route);
      assert.ok(routes.has(target.pathname),path+' → '+name);
    }
  }
  for (const asset of ['noel.png','finn.png','underpass.png','snow.json','east-bridge.json','week.soul','guests.js',
    'assets.mjs','stonewood.png','scene-assets/kits/B337/src/stairs.mjs','scene-assets/kits/B9984/verify.mjs'])
    assert.equal((await fetch(server.url+'/'+asset)).status,404,asset);
});

import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { copyWorld } from './fixtures/world-files.ts';

test('只复制生成世界需要的文件，独立启动，开出新址、落脚、重开和迁档',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sp-clean-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  copyWorld(dir);
  assert.ok(!existsSync(join(dir,'src','rules.ts')));
  const module=(name:string)=>import(pathToFileURL(join(dir,'src/world',name+'.ts')).href);
  const {startWorld:run}=await module('server') as typeof import('../src/world/server.ts');
  const {save}=await module('save') as typeof import('../src/world/save.ts');
  const settings={file:join(dir,'world.sqlite'),port:0,seed:'清晨的广场'};
  const first=await run(settings);
  async function post(server:typeof first,input:object) {
    const response=await fetch(server.url+'/api',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({saveId:'solo',branchId:'main',...input})});
    assert.equal(response.status,200);
    return response.json() as Promise<any>;
  }
  let view;
  try {
    const state=await post(first,{op:'open'});
    const template=state.scene.templates.find((p:{kind:string})=>p.kind==='room').id;
    const idea={name:'钟楼',template,zones:[{id:'loft',name:'报时台',way:'up',style:'terrace',from:'entry'}]};
    const {action}=await post(first,{op:'plan',expectedVersion:0,idea});
    assert.deepEqual(action.idea,idea);
    const act=(action:unknown,n:number)=>post(first,{op:'act',action,expectedVersion:n,actionId:'step'+n});
    const added=await act(action,0);
    const to=added.scene.exits.find((p:{name:string})=>p.name===idea.name).id;
    await act({type:'lamp'},1);
    const inside=await act({type:'go',to},2);
    await act({type:'walk',to:inside.scene.space.connections[0].to},3);
    await post(first,{op:'tell',mode:'local',expectedVersion:4,requestId:'look'});
    view=await post(first,{op:'open'});
    assert.equal(view.scene.space.name,'报时台');
    assert.match(view.pages[0].text,/报时台.*地上 2 层/);
  } finally {await first.close();}
  const destination=join(dir,'迁出'),file=join(dir,'钟楼.soul');
  assert.deepEqual(save(['export',file,dir]),{branches:1,actions:4,pages:1});
  save(['import',file,destination]);
  const again=await run({file:join(destination,'world.sqlite'),port:0});
  try {assert.deepEqual(await post(again,{op:'open'}),view);}
  finally {await again.close();}
});
