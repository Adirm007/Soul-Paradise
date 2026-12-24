// 独立种子抽检。只跑生成器和几何断言，不启动服务、浏览器、画廊或制卡。
import assert from 'node:assert/strict'
import {buildWorldRegistry} from '../components.ts'
import {generateSettlement} from '../cities/settlement.ts'
import {compileDistrict} from '../space3d/compile.ts'
import {checkedConnection} from '../space3d/connection.ts'
import {validSpace} from '../scene-space.ts'
import {walk,position,spatial} from '../space.ts'
import {generateWildV4} from './wild-v4.ts'
import {structure,similarity} from './dedupe.ts'

for(const [family,n] of [['wild',5760],['settlement',2304]]){
  const series=Array.from({length:n},(_,i)=>structure(family,'r',i))
  assert.equal(new Set(series.map(s=>s.digits.join('/'))).size,n)
  assert.deepEqual(series[0],structure(family,'r',n))
}
const bios=['forest','clay','slate','ice','reef','fen','ruin','ridge']
const limits=[[4,9,1.25,1.35],[10,20,1.2,1.3],[12,24,1.15,1.25],[14,30,1.18,1.28],
  [2,6,1.2,1.32],[1,3,1.25,1.4],[6,12,1.15,1.25],[15,35,1.18,1.3]]
const allWild=[],townSignatures=[]
for(const [k,biome] of bios.entries()){
  const [low,high,min,max]=limits[k]
  const recent=[],indices=new Set(),routes=new Set(),hashes=new Set()
  let span=Infinity,near=0
  for(let i=0;i<100;i++){
    const seed='scene-'+i
    const {space,semantic:m,fingerprint:f}=generateWildV4(seed,biome,'forest',{serial:i,recent})
    assert(validSpace(space),biome+'/'+i)
    assert(space.links.length>=space.decks.length)
    const ys=space.decks.map(d=>d.y),relief=Math.max(...ys)-Math.min(...ys)
    assert(relief>=low&&relief<=high)
    assert.equal(new Set(m.views).size,3)
    assert(m.bridges.length&&m.bridges.every(b=>space.links.some(l=>l.curve?.over===b.over&&l.to===b.node)))
    const chain=m.main.map(id=>space.decks.find(d=>d.id===id))
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
    const path=[chain[0],...chain.slice(1).flatMap((d,j)=>{
      const l=space.links.find(link=>link.from===chain[j].id&&link.to===d.id)
      return [...l.path,d]
    })]
    const ratio=path.slice(1).reduce((sum,p,j)=>sum+dist(path[j],p),0)/dist(chain[0],chain.at(-1))
    assert(Math.abs(m.tortuosity-ratio)<1e-6&&ratio>=min&&ratio<=max)
    const a=chain[0],b=chain.at(-2)
    const across=Math.max(Math.abs(a.x-b.x)-a.halfWidth-b.halfWidth,Math.abs(a.z-b.z)-a.halfDepth-b.halfDepth)
    assert(across>=4*27.2);span=Math.min(span,across)
    if(i===0){
      assert.deepEqual(generateWildV4(seed,biome,'forest',{serial:i,retry:m.retry}).space,space)
      assert.equal(spatial(space,false).links.length,0)
      const first=space.links[0]
      assert(walk(space,position(first.path.at(-1)),true))
      const dark=spatial(space,false)
      assert.equal(dark.transit,null)
      assert.equal(dark.landings.length,0)
      assert.equal(dark.links.length,0)
      assert(walk(space,position(first.path[0]),true))
    }
    near+=recent.filter(old=>similarity(old,f)>=.92).length
    indices.add(m.structure);routes.add(f.routeSentence);hashes.add(f.macroHash);recent.push(f)
  }
  assert.equal(indices.size,100);assert.equal(hashes.size,100);assert.equal(routes.size,100)
  allWild.push(...recent)
  console.log(biome,{span,structures:indices.size,macro:hashes.size,routes:routes.size,near,warnings:recent.filter(v=>v.warn).length})
}
const reg=buildWorldRegistry(),forms=new Set(),hashes=new Set(),routes=new Set(),inns=new Set()
let count=0
for(let i=0;i<100;i++){
  const city=[...reg.settlementTemplates.values()][Math.floor(i/4)%8].cultureCityId
  const opts={city,seed:'survey-'+i,origin:'field.'+i,scale:['outpost','camp','town','small_city'][i%4],serial:i,
    layout:['straight','cross','ring','canal','slope','viaduct'][i%6]}
  const record=generateSettlement(reg,opts)
  if(i===0)assert.deepEqual(record,generateSettlement(reg,opts))
  const {blueprint:town,layoutV4:layout}=record
  assert.equal(record.lotVersion,2)
  for(const service of ['inn','meal','notary','school','casino','jobboard',record.crisis.solution])
    assert(town.buildings.some(b=>b.facilities.includes(service)))
  townSignatures.push(town.signature)
  hashes.add(town.signature.macroHash);routes.add(town.signature.routeSentence)
  forms.add(town.landform);inns.add(town.innTopology)
  const districts=Object.values(layout.districts)
  const reachable=new Set([town.entry])
  for(const id of reachable)for(const near of town.districts.find(d=>d.id===id).adj)reachable.add(near)
  assert.equal(reachable.size,districts.length)
  if(districts.length>=3)assert(layout.roads.length>=districts.length)
  const surfaces=[],lots=[]
  for(const d of districts){
    // F4-03 按每片连续街墙计入不可进的临街屋，旧 5–9 栋口径已撤换。
    assert(d.bands.length>1&&d.lots.length>=14&&d.lots.length<=24,d.id+' · 栋数或标高不符')
    assert(d.connections.length>=d.surfaces.length)
    const offset=p=>({x:p.x+d.origin.x,z:p.z+d.origin.z})
    surfaces.push(...d.surfaces.map(s=>({...s,elevation:{kind:'flat',y:s.elevation.y+d.origin.y},outline:s.outline.map(offset)})))
    lots.push(...d.lots.map(l=>({...l,base:{...l.base,y:l.base.y+d.origin.y},footprint:l.footprint.map(offset)})))
    compileDistrict(d);count++
  }
  for(const c of layout.roads)checkedConnection(c,surfaces,lots)
}
assert.equal(forms.size,16);assert.equal(inns.size,12);assert.equal(hashes.size,100);assert.equal(routes.size,100)
console.log('settlement',{count,forms:forms.size,inns:inns.size,macro:hashes.size,routes:routes.size})
for(const [group,items] of [['wild',allWild],['town',townSignatures]]){
  let close=0
  const pairs=items.length*(items.length-1)/2
  for(const [i,x] of items.entries())for(let j=0;j<i;j++){
    const y=items[j]
    assert.notEqual(x.macroHash,y.macroHash)
    assert.notEqual(x.routeSentence,y.routeSentence)
    if(similarity(x,y)>=.92)close++
  }
  console.log(group,{pairs,close})
  assert(close<=pairs*.01)
}
