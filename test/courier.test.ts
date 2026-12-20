import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { arrival, atlas, deerAction, facing, frameAt, pace, sceneSheets } from '../web/atlas.js';
import { staticFiles } from '../src/server.ts';

test('现行画稿 · 每张单位图和独见手影均有对应的原图、尺寸与 SHA-256 来源记录',()=>{
  for (const old of ['furniture','bags','phantom','actors'])
    assert.ok(!staticFiles.includes('web/'+old+'.png'),'历史稿进入了本地包 '+old);
  const sources=readFileSync(new URL('../docs/美术来源.md',import.meta.url),'utf8').split('\n');
  for (const name of [...Object.keys(atlas),'wraith']) {
    const file='web/'+name+'.png';
    assert.ok(staticFiles.includes(file),file);
    const data=readFileSync(new URL('../'+file,import.meta.url));
    const hash=createHash('sha256').update(data).digest('hex');
    const size=data.readUInt32BE(16)+' × '+data.readUInt32BE(20);
    assert.ok(sources.some(line=>line.includes('(../'+file+')') && line.includes(size) && line.includes(hash)),file);
  }
});

test('单位图集 · 全部原图随包提供，裁框、鞋底、世界高度均在范围内',()=>{
  for(const [sheet,cels] of Object.entries(atlas)) {
    assert.ok(staticFiles.includes('web/'+sheet+'.png'),sheet);
    const png=readFileSync(new URL('../web/'+sheet+'.png',import.meta.url));
    const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
    assert.equal(png[25],6,'需要 RGBA '+sheet);
    for(const [i,f] of cels.entries()) {
      assert.equal(f.sheet,sheet);
      assert.equal(f.slot,i);
      assert.ok(f.x>=0 && f.y>=0 && f.w>0 && f.h>0 && f.x+f.w<=width && f.y+f.h<=height,sheet);
      assert.ok(f.foot>.25 && f.foot<.75 && f.base>0 && f.base<=1);
      assert.ok(f.height>=1 && f.height<2.5);
      if(sheet!=='ray') assert.ok((1-f.base)*f.height<.04,sheet);
    }
  }
  for(const action of ['player','friend','wait','wash','down','stop','up','winch','break','ray']) {
    const views=new Set();
    for(let i=0;i<4;i++) {
      const {back,right}=facing(.42,i*Math.PI/2);
      const f=frameAt(action,pace.steps,back)!;
      views.add([f.sheet,f.slot,right!==f.right].join('/'));
    }
    assert.equal(views.size,4,action);
  }
});

test('东桥 · 两班桥工、车夫与守卫各用自己的画稿。只有守卫在场时也备妥图集',()=>{
  assert.deepEqual(sceneSheets({sentry:true}),['pilgrims','crew']);
  assert.deepEqual(sceneSheets({sentry:true,crew:{working:true},dispatch:{}}),['pilgrims','crew']);
  const cast=['flax-rope','flax-pack','cart','pine-rope','pine-pack','sentry'];
  assert.deepEqual(cast.map(action=>frameAt(action,0)),atlas.crew);
});

test('诺尔 · 两种抵达只走到落点，托灯与空手均有正背站定稿。擦洗循环不走路',()=>{
  assert.equal(pace.fps,12);
  assert.equal(pace.steps,16);
  assert.ok(arrival(0)<-.4);
  for(let i=0;i<pace.steps;i++) assert.ok(arrival(i)<arrival(i+1));
  for(let i=pace.steps;i<=48;i++) assert.equal(Math.abs(arrival(i)),0);
  for(const back of [true,false]) {
    for (const action of ['down','up']) {
      const idle=frameAt(action,pace.steps,back)!;
      assert.equal(idle.sheet,'noel-road');
      assert.equal(idle.slot,(back?4:0)+(action==='up'?2:0));
      const poses=Array.from({length:pace.steps},(_,i)=>frameAt(action,i,back));
      assert.equal(new Set(poses).size,4);
      assert.equal(frameAt(action,800,back),idle);
    }
    assert.notEqual(frameAt('wash',0,back),frameAt('wash',8,back));
    assert.equal(frameAt('wash',0,back),frameAt('wash',16,back));
    for(const action of ['wait','stop']) assert.equal(frameAt(action,0,back),frameAt(action,37,back));
  }
});

test('沿阴鹿 · 六种体征独立，异常名不抹掉标记。按场景选图，不在普通房间预载全城',()=>{
  const marks=['缺角','白蹄','灰额','斑背','银耳','褐尾'];
  assert.equal(deerAction({mark:null}),'deer');
  for(const [i,mark] of marks.entries()) {
    const encounter={form:'deer',mark:mark+'·成鹿',name:'叠影鹿',phase:'active'};
    assert.equal(frameAt(deerAction(encounter),0),atlas.herd![i]);
    assert.deepEqual(sceneSheets({encounter,crew:{working:true},dispatch:{}}),['pilgrims','herd']);
  }
  assert.deepEqual(sceneSheets({}),['pilgrims']);
  const scene={keeper:{leg:'up'},operator:{},encounter:{form:'ray',phase:'seen'}};
  assert.deepEqual(sceneSheets(scene),['pilgrims','finn','noel','noel-back','noel-road','ray']);
  scene.encounter.phase='active';
  assert.deepEqual(sceneSheets(scene),['pilgrims','ray']);
  scene.encounter.phase='passed';
  assert.ok(!sceneSheets(scene).includes('ray'));
});
