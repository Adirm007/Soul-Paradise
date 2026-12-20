import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compilePacks, east, snow } from '../src/content.ts';

test('内容包中的起点和道路由资料决定，无须食堂、邮路或固定人物',()=>{
  const pack={id:'inland',version:1,name:'内陆',requires:{},offset:0,sunHours:[6,18],start:'mine',sites:{
    mine:{name:'矿场',settled:true,covered:false,exits:['pass'],detail:'交班。'},
    pass:{name:'风口',settled:false,covered:false,exits:['mine'],detail:'有风。'},
  }};
  assert.equal(compilePacks([pack]).start,'mine');
  assert.throws(()=>compilePacks([{...pack,start:'missing'}]),/起点/);
});

test('内容包按依赖接上已有路口。拒绝孤路、重名编号、缺件与版本不合，缺图可用通用标记',()=>{
  const catalog=compilePacks([snow,east],()=>false);
  assert.deepEqual(catalog.sites.camp!.exits,['street','ridge']);
  assert.deepEqual(catalog.sites.ridge!.exits,['camp','cable']);
  assert.deepEqual(catalog.missing,['noel.png','finn.png']);
  assert.equal(catalog.lives['well-keeper']!.sprite,null);
  assert.equal(east.sites.camp.exits.length,1);
  const loaded=compilePacks([east,snow],()=>true);
  assert.equal(loaded.lives['well-keeper']!.sprite,'noel.png');
  assert.equal(loaded.lives['lift-hand']!.sprite,'finn.png');
  assert.throws(()=>compilePacks([snow]),/依赖/);
  assert.throws(()=>compilePacks([east,snow,snow]),/重复/);
  const bad=(edit:(s:typeof snow)=>void,reason:RegExp)=>{
    const broken=structuredClone(snow);
    edit(broken);
    assert.throws(()=>compilePacks([east,broken]),reason);
  };
  bad(s=>s.requires['east-bridge']=1,/依赖/);
  bad(s=>s.version=1.5,/版本/);
  bad(s=>Object.assign(s.sites,{street:s.sites.ridge}),/重复/);
  bad(s=>s.sites.ridge.exits.push('unknown'),/出口/);
  bad(s=>s.sites.well.exits.pop(),/出口/);
  bad(s=>s.objects.lens.home='gone',/地点/);
  bad(s=>s.events.mail.up='spare',/货物/);
  bad(s=>s.events.mail.keeper='unknown',/守信人/);
  bad(s=>s.jobs.wash.item='lens',/委托/);
  bad(s=>s.jobs.wash.route='gone',/委托/);
  bad(s=>s.jobs.wash.fee=-1,/委托/);
  bad(s=>s.jobs.wash.duration=0,/委托/);
  bad(s=>s.events.mail.path.splice(1,1),/邮路/);
  bad(s=>s.miracles.chime.patron='unknown',/神术/);
  bad(s=>s.lives['well-keeper'].sprite='../actors.png',/素材/);
  bad(s=>s.sunHours=[11,25],/时钟/);
});

test('灰港第二版 · 三处回程灯各有房间，费用、时长和可借反光的桌子由内容包给出',()=>{
  assert.equal(compilePacks([east,snow]).version,'east-bridge-2+snow-3');
  const lamp=east.returnLamp;
  assert.deepEqual(Object.keys(lamp.rooms).sort(),['cellar','hall','room']);
  assert.equal(lamp.reflect,'room');
  assert.deepEqual([lamp.cost,lamp.duration],[1,4]);
  for (const patch of [{cost:0},{duration:1.5},{reflect:'bridge'},{rooms:{...lamp.rooms,street:'chest'}}]) {
    assert.throws(()=>compilePacks([{...east,returnLamp:{...lamp,...patch}},snow]),/回程灯/);
  }
});

test('白崖第三版 · 班车引用同一条山路、现有委托、缆车工、车票与固定首领',()=>{
  const route=snow.tram;
  assert.equal(compilePacks([snow,east]).lives['lift-hand']!.name,'芬恩');
  assert.deepEqual(route.hours,[10,22]);
  for(const patch of [{operator:'well-keeper'},{ticket:'lens'},{from:'bridge'},{to:'ridge'},{hours:[22,10]},
    {job:'mail'},{boss:{...route.boss,speed:0}},{boss:{...route.boss,id:'lens'}},{boss:{...route.boss,souls:-1}}]) {
    assert.throws(()=>compilePacks([east,{...snow,tram:{...route,...patch}}]),/缆车|重复/);
  }
});
