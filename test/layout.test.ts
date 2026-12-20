import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoom, inspectLayout, footprint, directions, type Facing, type Layout } from '../src/layout.ts';
import { describe } from '../src/narration.ts';

test('日志里的斜摆方位与世界方向一致，偏角取最近的正方向',()=>{
  for(const [angle,expected] of [[0,'南'],[37,'南偏西 37°'],[90,'西'],[121,'西偏北 31°'],
    [170,'北偏西 10°'],[225,'东北'],[283,'东偏南 13°'],[359,'南偏东 1°']] as const) {
    assert.equal(describe({type:'arrange',id:'chest',angle,x:1,y:2}),'你把木箱摆好，正面朝'+expected+'。');
  }
});

test('一千个开局的门、交互面和出口连通，视线、占地及重访可复验，单列保底率', t => {
  let fallback = 0;
  const unique = new Set<string>();
  const facing = new Set<Facing>();
  for (let i = 0; i < 1000; i++) {
    const seed = 'ordinary-' + i;
    const plan = buildRoom(seed);
    if (plan.fallback) fallback++;
    assert.deepEqual(buildRoom(seed), plan);
    assert.deepEqual(inspectLayout(plan.items), [], seed);
    const occupied = new Set<string>();
    for (const item of plan.items) {
      const { x, y } = item;
      const asset = footprint(item);
      if (item.id === 'chest' && item.facing) facing.add(item.facing);
      for (let dx = 0; dx < asset.width; dx++) {
        for (let dy = 0; dy < asset.depth; dy++) {
          const point = (x + dx) + ',' + (y + dy);
          assert.ok(!occupied.has(point));
          occupied.add(point);
        }
      }
    }
    assert.ok(!occupied.has('4,6'));
    assert.ok(!occupied.has('4,0'));
    unique.add(JSON.stringify(plan.items));
  }
  t.diagnostic('普通房型保底 ' + fallback + '/1000，独立布局 ' + unique.size);
  assert.ok(unique.size > 950);
  assert.deepEqual(facing, new Set(directions));
});

test('重点布景只允许选候选和相对位置，越权、重复或矛盾恢复安全房型', () => {
  const proposal = {
    furniture: ['counter', 'cot', 'stool'],
    rules: [{ item: 'stool', relation: 'leftOf', target: 'counter' }], facing: { counter: 'west' },
  };
  const valid = buildRoom('key-site', proposal);
  assert.equal(valid.fallback, false);
  assert.equal(valid.items.length, 3);
  assert.equal(valid.items.find(item => item.id === 'counter')?.facing, 'west');
  assert.ok(valid.items.find(item => item.id === 'stool')!.x < valid.items.find(item => item.id === 'counter')!.x);
  const contradictory = { item: 'stool', relation: 'rightOf', target: 'counter' };
  for (const invalid of [
    { ...proposal, grant: 20 }, { ...proposal, furniture: ['counter', 'cot', 'sun'] },
    { ...proposal, facing: { counter:'diagonal' } }, { ...proposal, facing: { chest:'east' } },
    { ...proposal, furniture: ['counter', 'cot', 'cot'] }, { ...proposal, rules: [...proposal.rules, contradictory] },
    { ...proposal, rules: [{ ...contradictory, x: 3 }] }, null,
  ]) {
    const recovery = buildRoom('key-site', invalid);
    assert.ok(recovery.fallback);
    assert.deepEqual(inspectLayout(recovery.items), []);
  }
});

test('不合格的房间会报告遮光、占门、重叠和无法走到的交互面', () => {
  const problems = inspectLayout([
    { id: 'screen', x: 4, y: 0 }, { id: 'chest', x: 4, y: 1 },
    { id: 'counter', x: 4, y: 1 }, { id: 'cot', x: 8, y: 6 },
  ]);
  for (const code of ['sight', 'door', 'overlap', 'path', 'outside']) assert.ok(problems.includes(code));
});

test('同一只敞开的箱子贴四壁朝内摆放，锁扣前能站人，反摆时交互格出界', () => {
  for (const [x,y,facing,back,front] of [
    [2,0,'south','north',[2,1]], [2,6,'north','south',[2,5]],
    [0,3,'east','west',[1,3]], [8,3,'west','east',[7,3]],
  ] as const) {
    const chest = { id: 'chest', x, y, facing, open: true } as const;
    assert.deepEqual(inspectLayout([chest]), []);
    assert.deepEqual(footprint(chest).front, front);
    assert.ok(inspectLayout([{ ...chest, facing: back }]).includes('outside'));
    assert.ok(inspectLayout([chest, { id:'stool', x:front[0], y:front[1], facing }]).includes('path'));
  }
  const table = { id:'counter', x:1, y:2 } as const;
  assert.deepEqual(footprint(table), { width:2, depth:1, front:[1,3] });
  assert.deepEqual(footprint({ ...table, facing:'east' }), { width:1, depth:2, front:[2,3] });
  assert.deepEqual(footprint({ ...table, facing:'west' }), { width:1, depth:2, front:[0,2] });
  assert.deepEqual(footprint({ ...table, facing:'north' }), { width:2, depth:1, front:[2,1] });
});

test('斜放按实际矩形相交判断，外框重叠的平行桌面仍能分开，封墙与非法角度拒绝', async () => {
  const { arrange, placements } = await import('../src/layout.ts');
  const table = { id:'counter', x:1, y:1, angle:45 } as const;
  const stool = { id:'stool', x:0, y:2.7, angle:45 } as const;
  assert.ok(Math.abs(footprint(table).width - 3 / Math.SQRT2) < 1e-8);
  assert.ok(!inspectLayout([table, stool]).includes('overlap'));
  assert.ok(inspectLayout([table, { ...stool, x:1.32, y:1.4 }]).includes('overlap'));
  assert.ok(inspectLayout([{ ...table, x:7 }]).includes('outside'));
  const layout = buildRoom('rotate');
  for (const angle of [1,17,45,138,226,311,359]) {
    const [spot] = placements(layout, 'chest', angle);
    assert.ok(spot);
    assert.equal(arrange(layout, { type:'arrange', id:'chest', x:spot.x, y:spot.y, angle }), undefined);
    assert.equal(layout.items.find(item => item.id === 'chest')!.angle, angle);
    assert.deepEqual(inspectLayout(layout.items), []);
  }
  for (const angle of [NaN,-20,360,12.2]) {
    assert.equal(arrange(layout, { type:'arrange', id:'chest', x:1, y:1, angle }), 'invalid_action');
  }
});

test('初次生成给四面墙各留出至少一个朝屋内的箱位，旧版房间按原来的南向读取', async () => {
  const { arrange, placements, yaw } = await import('../src/layout.ts');
  for (const n of [124,243,608]) {
    const plan=buildRoom('ordinary-'+n);
    const spots=placements(plan,'chest');
    assert.ok(spots.some(p=>p.y===0 && p.angle===0));
    assert.ok(spots.some(p=>p.y===6 && p.angle===180));
    assert.ok(spots.some(p=>p.x===0 && p.angle===270));
    assert.ok(spots.some(p=>p.x===8 && p.angle===90));
  }
  const old: Layout={ version:1, fallback:false, items:[{ id:'counter',x:1,y:2 },{ id:'chest',x:8,y:0 }] };
  const original=structuredClone(old);
  assert.deepEqual(old.items.map(yaw),[0,0]);
  assert.equal(footprint(old.items[0]!).width,2);
  assert.deepEqual(inspectLayout(old.items),[]);
  assert.ok(placements(old,'chest',37).length);
  assert.deepEqual(old,original);
  assert.equal(arrange(old,{type:'lid',open:true}),undefined);
  assert.equal(old.version,2);
  assert.deepEqual(old.items[0],original.items[0]);
  assert.equal(yaw(old.items[1]!),0);
});
