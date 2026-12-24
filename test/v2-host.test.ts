import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startWorld } from '../src/world/server.ts';
import { worldRegistry } from '../src/world/components.ts';

function padded(value:object,size:number) {
  const json=JSON.stringify({...value,memo:'灯影渡口'});
  const body=json.padEnd(json.length+size-Buffer.byteLength(json),' ');
  assert.equal(Buffer.byteLength(body),size);
  return body;
}
test('只放行本机酒馆的同步操作。校验预检、IPv6、Host/CSP、Content-Type 和 UTF-8 精确体积边界', async t=>{
  const {url,close}=await startWorld({file:':memory:',port:0,seed:'桥内桥外'});
  t.after(close);
  const page=await fetch(url+'/');
  assert.equal(page.status,200);
  const csp=page.headers.get('Content-Security-Policy')!;
  for (const text of ["default-src 'self'","object-src 'none'","frame-ancestors 'self'",'http://localhost:*','http://127.0.0.1:*']) assert.ok(csp.includes(text));
  assert.equal(csp.split('frame-ancestors ')[1],"'self' http://localhost:* http://127.0.0.1:*");
  const origin='http://localhost:8000',key={chatKey:'test-世界图册'};
  const opts=(where:string,route='/api')=>fetch(url+route,{method:'OPTIONS',headers:{Origin:where,
    'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type, x-soul-library'}});
  const post=(body:string,route='/api',from=origin,type='text/plain;charset=UTF-8')=>
    fetch(url+route,{method:'POST',headers:{Origin:from,'Content-Type':type},body});
  const call={...key,op:'link.stat'};
  for(const local of [origin,'http://[::1]:49152','http://127.0.0.1:9020']) {
    for(const route of ['/api','/api/ingest','/api/adopt','/api/confirm','/api/statdata','/api/checkout','/api/cities']){
      const pre=await opts(local,route);
      assert.equal(pre.status,204);
      assert.equal(pre.headers.get('Access-Control-Allow-Origin'),local);
      assert.match(pre.headers.get('Access-Control-Allow-Methods')!,/POST/);
      assert.match(pre.headers.get('Access-Control-Allow-Headers')!,/X-Soul-Library/);
      assert.equal(pre.headers.get('vary'),'Origin');
    }
    const result=await post(JSON.stringify(call),'/api',local);
    assert.equal(result.status,200);
    assert.equal(result.headers.get('Access-Control-Allow-Origin'),local);
    assert.equal((await result.json()).rev,0);
  }
  for(const bad of ['null','http://127.0.0.1.example','https://remote.invalid','http://localhost:8000@remote.invalid','file://','http://[::2]:8000']){
    assert.equal((await opts(bad)).status,403);
    const denied=await post(JSON.stringify(call),'/api',bad);
    assert.equal(denied.status,403);
    assert.equal(denied.headers.get('Access-Control-Allow-Origin'),null);
    assert.equal((await fetch(url+'/api/cities',{headers:{Origin:bad}})).status,403);
  }
  assert.equal((await opts(origin,'/app.js')).status,403);
  assert.equal((await fetch(url+'/app.js',{headers:{Origin:origin}})).status,403);
  const ordinary={op:'open',saveId:'trial',branchId:'main'};
  for (const body of [ordinary,{op:'confirm',saveId:'trial',branchId:'main',id:'cf.1',accept:true}])
    assert.equal((await post(JSON.stringify(body),'/api',origin,'application/json')).status,403);
  assert.equal((await post(JSON.stringify({...key,op:'checkout'}),'/api/ingest')).status,400);
  assert.equal((await post(JSON.stringify(ordinary),'/api',url)).status,415);
  assert.equal((await post(JSON.stringify(call),'/api',origin,'application/octet-stream')).status,415);
  assert.equal((await post(padded(ordinary,65536),'/api',url,'application/json')).status,200);
  assert.equal((await post(padded(ordinary,65537),'/api',url,'application/json')).status,413);
  assert.equal((await post(padded(call,262144))).status,200);
  assert.equal((await post(padded(call,262145))).status,413);
  assert.equal((await post(padded(key,262144),'/api/statdata')).status,200);
  assert.equal((await post(padded(key,262145),'/api/statdata')).status,413);
  const wrong=await fetch(url+'/api/statdata?chatKey=one',{headers:{'X-Soul-Library':'old'}});
  assert.equal(wrong.status,409);
  const p=await fetch(url+'/api/statdata?chatKey=one&op=adopt&__proto__=evil',{headers:{Origin:origin}});
  assert.equal(p.status,200);
  assert.equal((await p.json()).statData._rev,0);
});

test('城市清单与静态白名单按注册表载入，各城资源及布莱克韦尔对岸模块的 MIME 正确，越界或未登记路径无响应数据',async t=>{
  const {url,close}=await startWorld({file:':memory:',port:0});
  t.after(close);
  const response=await fetch(url+'/api/cities');
  const catalog=await response.json();
  const registry=worldRegistry();
  assert.equal(catalog.cities.length,registry.cities.size);
  assert.equal(catalog.games.length,registry.casinoGames.size);
  assert.equal(catalog.races.length,7);
  for(const city of catalog.cities){
    assert.ok(registry.cities.has(city.id));
    assert.ok(city.addresses?.length);
    const prefix='/scene-assets/cities/'+city.id+'/';
    assert.equal(city.module,prefix+'index.js');
    assert.equal(city.hooksUrl,prefix+'hooks.json');
    const assets=['index.js','materials.js','districts.js','facades.js','interiors.js','landmarks.js','props.js','hooks.json'];
    if(city.id==='blackwell')assets.push('banks.js');
    for(const asset of assets) {
      const file=await fetch(url+prefix+asset);
      assert.equal(file.status,200,prefix+asset);
      assert.equal(file.headers.get('X-Content-Type-Options'),'nosniff');
      assert.match(file.headers.get('Content-Type')!,asset.endsWith('.json')?/^application\/json/:/^text\/javascript/);
      assert.ok((await file.text()).length>0);
    }
  }
  for(const path of ['gen.s.1/index.js','alden/banks.js','alden/C1.md','alden/index.js.bak','alden/%2e%2e%2fmanifest.json',
    'alden/../../../../content/world.json','alden/props.json','alden..x/hooks.json','unknown/index.js','alden/parts/index.js']) {
    const file=await fetch(url+'/scene-assets/cities/'+path);
    assert.equal(file.status,404,path);
    assert.deepEqual(await file.json(),{error:'not_found'});
  }
});
