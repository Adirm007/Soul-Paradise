import assert from 'node:assert/strict';
import {test} from 'node:test';
import {atlas,cityManifest} from '../src/world/cities/index.ts';
import {reg} from './fixtures/v2-world.ts';
import {cityRoads} from './fixtures/city-clearance.mjs';
import {route,measure,crossing} from './fixtures/road-clearance.mjs';

test('净空按全宽连续判定，包含端头、斜坡、转台和井筒，净高临界值为 2.20 m 加桥腹 0.36 m',()=>{
  const path=(a:number[],b:number[],landing=false)=>{
    const [p,q]=[a,b].map(([x,y,z])=>({x,y,z}));
    return route({width:2,centerline:[p,q],landings:landing?[{at:p,size:{x:4,z:4}}]:[]},undefined);
  };
  const lower=path([-5,0,0],[5,0,0]);
  assert.equal(measure(lower,path([0,2.56,-5],[0,2.56,5])),'overpass');
  assert.equal(measure(lower,path([0,2.559,-5],[0,2.559,5])),'separate');
  assert.equal(measure(lower,path([0,3,-5],[0,2,5])),'separate');
  assert.equal(measure(lower,path([0,0,1.99],[5,0,1.99])),'separate');
  assert.equal(measure(lower,path([5,0,0],[5,0,5])),'shared');
  assert.equal(measure(lower,path([0,0,3],[0,0,6])),undefined);
  assert.equal(measure(lower,path([0,0,3],[0,0,6],true)),'separate');
  assert.equal(measure(lower,path([0,-5,1],[0,5,1])),'separate');
  assert.ok(crossing(lower,path([0,3,-5],[0,2,5])));
  assert.ok(!crossing(lower,path([5,0,0],[5,0,5])));
  assert.ok(!crossing(lower,path([5,0,0],[6,0,0])));
  assert.ok(crossing(lower,path([5,0,0],[4.8,0,0])));
});

test('八城区内及跨区道路的实际踏面不得互穿，圆端相近的岔路须接同一平台',()=>{
  let districts=0;
  for(const {id} of cityManifest.cities){
    const result=cityRoads(atlas(reg,id));
    districts+=result.districts;
    for(const hit of result.hits){
      const label=JSON.stringify(hit);
      assert.equal(hit.area,0,label);
      assert.equal(hit.crossing,false,label);
      assert.ok(hit.common.length>0,label);
    }
  }
  assert.equal(districts,121);
});
