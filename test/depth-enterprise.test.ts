import test from 'node:test'
import assert from 'node:assert/strict'
import { createEmptyRegistry, type V2State } from '../src/world/contracts.ts'
import { enterpriseModule as e, galleryValue, uniqueRank, saleTerms, shopDay, workshopCatchUp } from '../src/world/enterprise.ts'
import { gatheringModule, facts } from '../src/world/gathering.ts'
import { partyIds, retinueModule } from '../src/world/retinue.ts'
import { standingModule } from '../src/world/standing.ts'
import type { DepthSignal } from '../src/world/depth-types.ts'
const r=e.register(gatheringModule.register(createEmptyRegistry()))
const item={item:'dish.pastry',category:'food',value:100,pf:1,n:10}
const k={presence:10,trade:0,days:29,feats:[]}
const shop={keeper:'pc',sold:9,stock:[item],specialty:'food',since:0}
const v:V2State={version:1,rev:0,where:{city:'alden',building:'home'},housing:{homes:{home:{id:'home',storage:{'prod.shade':10},mods:['mod.storefront','mod.furnace_small','mod.gallery']}}},pack:{zhan:50000,items:[{id:'itm.salvage_sand',n:2000}]}}
const c={rev:0,tick:0,city:'alden',seed:'store'}
test('B1 更换专营线性爬坡，零等待改价、上架和营业',()=>{
  assert.equal(saleTerms(shop,item,k,0).chance,0)
  assert.equal(saleTerms(shop,item,k,5).chance,.35*.6)
  assert.equal(saleTerms(shop,item,k,10).chance,.35*1.2)
  assert.equal(saleTerms(shop,{...item,category:'lamp'},k,1).specialty,.8)
  const first=e.resolve(v,r,{op:'shop',action:'specialize',specialty:'food'},c)
  const next=e.resolve(first.state,r,{op:'shop',action:'specialize',specialty:'lamp'},c)
  const y=e.resolve(next.state,r,{op:'shop',action:'stock',item:'prod.shade',pf:4},c)
  assert.ok(y.verdict.ok);assert.match(y.verdict.why!,/已按 2.0 计/)
  assert.ok(e.read(e.advance(y.state,r,48,'d',[])).businesses.home!.customers>0)
})
test('B2 只对市场转卖装备设价限',()=>{
  const x={...item,gear:true,bought:true,pf:2}
  assert.equal(saleTerms(shop,x,k,10).li,60)
  assert.equal(saleTerms(shop,{...x,bought:false},k,10).li,208)
  assert.equal(saleTerms(shop,{...x,gear:false},k,10).li,208)
})
test('B3 只计成交日，30 日可选心得，掌柜离岗无账房收入',()=>{
  const y=shopDay(shop,{...k,trade:300},10,'sale')
  assert.equal(y.keeper.days,30);assert.deepEqual(y.earned,[30]);assert.equal(y.level,1)
  assert.equal(shopDay({...shop,stock:[]},k,10,'sale').keeper.days,29)
  assert.equal(shopDay(shop,{...k,trade:12,feats:['accounts']},10,'sale',{present:false}).income,0)
  const start=e.resolve(v,r,{op:'shop',action:'open'},c).state
  const s=e.read(start)
  s.keepers.pc=y.keeper
  const after=e.resolve({...start,enterprise:s},r,{op:'shop',action:'feat',feat:'accounts'},c)
  assert.deepEqual(e.read(after.state).keepers.pc?.feats,['accounts'])
  const staffed=e.resolve({...v,party:[{id:'clerk',name:'铜铃'}],growth:{actors:{clerk:{skills:{trade:300}}}}},r,
    {op:'shop',action:'keeper',keeper:'clerk'},c)
  const posted=retinueModule.observe(staffed.state,r,staffed.hooks[0]?.meta?.emit as DepthSignal[],c).state
  assert.deepEqual(partyIds(posted,r),[])
  const listed=e.resolve(posted,r,{op:'shop',action:'stock',item:'prod.shade',n:10},c)
  assert.deepEqual(listed.hooks[0]?.meta?.storage,{property:'home',item:'prod.shade',delta:-10})
  const away=e.advance({...listed.state,where:{city:'velk'}},r,1440,'sales',[])
  const net=e.read(away).businesses.home!.net[0]!
  assert.ok(net>0)
  const billed=standingModule.advance(away,r,1440,'tax',[])
  assert.equal(e.project(billed,r).depth?.taxDue,Math.round(net*.08))
})
test('B4 标本重复依次折半，拓片及高暗龄来源不计独特等级',()=>{
  const x={item:'itm.specimen.revived_hare',species:'revived_hare',value:1000,tier:1,darkAge:1}
  assert.equal(galleryValue([x,x]),3);assert.equal(galleryValue([x,x,x]),3.5)
  assert.equal(uniqueRank([x,x,{...x,species:'other',darkAge:8},{...x,item:'itm.rubbing.bird',species:'bird'}],4),1)
  const stock={...v,pack:{items:[{id:x.item,n:2}]}}
  const op={op:'exhibit',action:'place',item:x.item}
  const a=e.resolve(stock,r,op,c)
  const b=e.resolve(a.state,r,op,c)
  assert.equal(Object.keys(e.read(b.state).businesses.home!.exhibits).length,2)
  assert.equal(facts(b.state).pack?.items.length,0)
})
test('B5 离开 40 天只补 30 天，分段推进也不越过截止日',()=>{
  const op={op:'workshop',action:'queue',recipe:'bottle',n:2000}
  assert.match(e.preview(v,r,op,c).next!,/截止第31日/)
  const y=e.resolve(v,r,op,c)
  assert.ok(y.verdict.ok,y.verdict.why)
  const w=e.read(y.state).businesses.home!.workshop!
  assert.equal(workshopCatchUp(w,1920).elapsed,1440)
  const middle=e.advance({...y.state,where:{city:'velk'}},r,1000,'q',[])
  const end=e.advance(middle,r,1920,'q',[])
  assert.equal(facts(end).pack?.items.find(x=>x.id==='prod.bottle')?.n,2880)
  assert.equal(e.read(end).businesses.home!.workshop?.queue[0]?.quantity,560)
})
