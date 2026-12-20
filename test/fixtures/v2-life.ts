import assert from 'node:assert/strict';
import {type V2State,type WorldOp,type WorldRegistry} from '../../src/world/contracts.ts';
import {type Resident} from '../../src/world/economy.ts';
import {advanceS3,resolveS3} from '../../src/world/life-sim.ts';
import {reg,traveler} from './v2-world.ts';

export const lives=(city='alden',seed='春潮')=>advanceS3(traveler(city),reg,14,seed) as Resident;
export const later=(s:Resident,tick:number,r=reg)=>advanceS3(s,r,tick) as Resident;
export function place(s:Resident,id:string|null) {
  const next=structuredClone(s);
  if(next.where.building!==id)next.present=[];
  next.where.building=id;
  next.where.room=null;
  return next;
}
export function counter(s:Resident,kind:string,r=reg) {
  const city=s.where.settlement??s.where.city!;
  const found=r.cities.get(city)!.buildings.find(b=>b.facilities.includes(kind)&&!b.retired);
  assert.ok(found,city+' 缺少 '+kind);
  return place(s,found.id);
}
export function operate(s:Resident,op:WorldOp,r:WorldRegistry=reg){
  const ctx={tick:s.needs.tick,rev:s.rev+1};
  let out=resolveS3(s,r,op,ctx);
  if(out.pending){
    assert.equal(out.state,s);
    assert.equal(out.verdict.tier,2);
    assert.deepEqual(out.pending.op,op);
    out=resolveS3(s,r,op,{...ctx,confirmed:true});
  }
  assert.ok(out.verdict.ok,JSON.stringify([s.where.building,op,out.verdict]));
  return out.state as Resident;
}
export function refused(s:Resident,op:WorldOp,r=reg){
  const result=resolveS3(s,r,op,{tick:s.needs.tick,rev:s.rev+1,confirmed:true});
  assert.equal(result.verdict.ok,false,JSON.stringify(op));
  assert.equal(result.state,s);
  return result.verdict.why!;
}
export function settled(state:V2State){
  return state as Resident;
}
export function getHouse(s:Resident,id:string,mortgage=false,tenure='buy',r=reg){
  const seen=operate(place(s,id),{op:'home',action:'view',home:id,tenure},r);
  const offer=operate(seen,{op:'home',action:'offer',home:id,amount:seen.housing.offers[id]!.quote},r);
  const signed=operate(counter(offer,'notary',r),{op:tenure+'_home',home:id,mortgage},r);
  assert.ok(!signed.housing.homes[id]?.key);
  const withKey=operate(signed,{op:'home',action:'keys',home:id},r);
  return place(withKey,id);
}
