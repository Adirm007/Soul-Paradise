import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRoom, inspectLayout, planBedding, placements, arrange } from '../src/layout.ts';

test('安置四个睡袋要给门和每件家具留通路，家具预览与实放都不能压上床位',()=>{
  const layout=buildRoom('lodgers');
  const before=structuredClone(layout);
  const beds=planBedding(layout,4);
  assert.deepEqual(layout,before);
  assert.equal(beds?.length,4);
  assert.deepEqual(inspectLayout(layout.items,beds),[]);
  assert.ok(beds);
  assert.deepEqual(planBedding(layout,4),beds);
  assert.ok(inspectLayout(layout.items,[beds[0]!,beds[0]!]).includes('overlap'));
  assert.ok(inspectLayout(layout.items,[{x:4,y:6,facing:'north'}]).includes('door'));
  const moves=placements(layout,'chest',0);
  layout.bedding=beds;
  const viable=placements(layout,'chest',0);
  const forbidden=moves.find(move=>!viable.some(p=>p.x===move.x && p.y===move.y));
  assert.ok(forbidden);
  const {x,y}=forbidden;
  assert.equal(arrange(layout,{type:'arrange',id:'chest',angle:0,x,y}),'blocked_layout');
  assert.deepEqual(layout.items,before.items);
  assert.equal(planBedding(layout,4),undefined);
  assert.equal(planBedding(before,32),undefined);
});
