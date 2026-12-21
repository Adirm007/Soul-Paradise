import { placeName } from './growth.ts'
import { TICKS_PER_DAY as DAY, mergeContentPack, type ItemDef, type Monster, type WorldRegistry, type Hook, type WorldOp, type V2State } from './contracts.ts'
import type { DepthModule, DepthPreview, DepthSignal, DepthCtx, FloorPlan, LootSpec } from './depth-types.ts'
import { anomalyChance, context, detail, draw, makeAnomalous, moveItem, pick, token, type Ledger } from './anomaly.ts'
import data from '../../content/depth/delve.json' with {type:'json'}

const SEASON=30*DAY
type Biome=typeof data.depth.biomes[number]
type Site=Pick<FloorPlan,'delve'|'floor'|'biome'|'darkAge'>
type Trap=Omit<FloorPlan['traps'][number],'origin'> & {origin:'native'|'pc'}
type Visit={
  id:string, floor:number, plan:FloorPlan, tide:boolean, deepened:boolean, round:number,
  placed:Trap[], cleared:boolean, room:string
}
export interface Delve {
  id:string, name:string, region:string, seed:string, biome:string, darkAge:number, floors:number,
  landmark:boolean, crisis?:string, born:number, deepened:boolean, entries:Record<number,number>, anchored:Record<number,Visit>
}
type CityEvent={id:string,start:number,end:number,effects:Record<string,number>}
const journal=()=>({base:{} as Record<string,number>,cleared:false,sleeps:0})
export interface DelveState {
  sites:Record<string,Delve>, active?:Visit, deepestClear:number, events:Record<string,CityEvent>,
  book:ReturnType<typeof journal>, tick:number, seed:string, checks:Record<string,number>, rewarded:string[]
}
function empty():DelveState {
  return {sites:{},deepestClear:0,book:journal(),events:{},tick:-1,seed:'soul',checks:{},rewarded:[]}
}
function read(v:V2State):DelveState {
  const s=Object.assign(empty(),v.delve as Partial<DelveState>)
  s.book={...journal(),...s.book}
  return s
}
function biomeOf(reg:WorldRegistry,id:string) {
  return (reg.depth.biomes.get(id) as Biome|undefined)??data.depth.biomes.find(b=>b.id===id)??data.depth.biomes[0]!
}
function pool(reg:WorldRegistry,b:Biome) {
  return [...reg.monsters.values()].filter(m=>!m.retired&&!m.personalOnly&&m.habitat.some(t=>b.habitat.includes(t)))
    .sort((a,b)=>b.tier-a.tier)
}
const clampAge=(v:number)=>Math.min(10,Math.max(1,v))

export function darkAgeOf(segments:number,skillSum:number,deepestClear:number,seed:string) {
  const r=clampAge(segments*2),p=clampAge(Math.ceil(skillSum/15))
  return clampAge(Math.round(.4*r+.4*p+.2*(deepestClear+1))+pick([-1,0,1],seed,'age'))
}
export function tideOf(seed:string,region:string,season:number) {
  const t=data.depth.tides[0]!
  const day=t.first+Math.floor(draw(seed,region,season,'tide')*(t.last-t.first+1))
  const days=pick(t.days,seed,region,season,'span')
  const start=SEASON*season+DAY*(day-1)
  return {day,days,start,end:start+days*DAY}
}
function flowing(seed:string,region:string,tick:number) {
  const {start,end}=tideOf(seed,region,Math.floor(tick/SEASON))
  return tick>=start&&tick<end
}
function local(v:Ledger,r:WorldRegistry) {
  const city=context(v).city
  return v.where?.wild?.regionId??r.cities.get(city??'')?.regionId??'region.'+city
}
function live(d:Delve,tick:number,active?:Visit) {
  return d.landmark||d.born+SEASON>tick||!!Object.keys(d.anchored).length||active?.id===d.id
}
/** 返回该区全部仍在的入口及本次补齐的入口，供菜单和跨天推进共用。 */
export function spawnDelves(v:Ledger,reg:WorldRegistry,region:string,tick:number,seed:string):Delve[] {
  const s=read(v),rd=reg.regions.get(region)
  const all=Object.values(s.sites).filter(d=>d.region===region&&live(d,tick,s.active))
  const born=Math.floor(tick/(5*DAY))*5*DAY
  const defaults=()=>({born,entries:{},anchored:{},deepened:false})
  for(const row of reg.depth.landmarks.values()) {
    const mark=row as typeof data.depth.landmarks[number]
    if(mark.region===region&&!all.some(d=>d.id===mark.id))
      all.push({...mark,...defaults(),landmark:true,seed:token(seed,mark.id)})
  }
  const skills=Object.values(v.pc?.skills??{}).reduce((a,b)=>a+b,0)
  // 新区域可给实测路段数，旧区域只有危险阶位，按该阶位估计距离。
  const explored=v.where?.wild?.regionId===region?Number(v.monsters?.distance??0):0
  const distance=(v.frontier?.segments as Record<string,number>|undefined)?.[region]
    ??(rd as {segments?:number}|undefined)?.segments??(explored||rd?.dangerTier||1)
  const names=[...reg.depth.biomes.keys()]
  if(!names.length) return all
  const localBiomes=all.filter(d=>d.landmark).map(d=>d.biome)
  const wandering=all.filter(d=>!d.landmark&&!Object.keys(d.anchored).length)
  for(let i=0;wandering.length<3;i++) {
    const key=token(seed,region,born,i),id='dlv.'+key
    if(all.some(d=>d.id===id)) continue
    const choices=names.filter(k=>!wandering.some(d=>d.biome===k))
    const biome=pick(!wandering.length&&localBiomes.length?localBiomes:choices.length?choices:names,key,'biome')
    const d={...defaults(),id,region,seed:key,biome,name:biomeOf(reg,biome).name+'·'+key.slice(0,3),
      darkAge:darkAgeOf(distance,skills,s.deepestClear,key),floors:3,landmark:false}
    all.push(d)
    wandering.push(d)
  }
  return all
}
// 保留游移入口的区分度，旧档中的三位种子后缀只用于生成中文序号。
export function siteName(name:string){
  return name.replace(/·([a-z0-9]{1,3})$/,(_,suffix:string)=>'·第 '+(parseInt(suffix,36)+1)+' 号')
}
export function zoneName(v:V2State,r:WorldRegistry,zone:string){
  if(!zone.startsWith('dlv.'))return placeName(r,zone,'野地')
  const match=/^(dlv\..+)\.(\d+)$/.exec(zone)
  const id=match?.[1]??zone
  const site=(v.delve as DelveState|undefined)?.sites?.[id]
  const name=site?.name??String(r.depth.landmarks.get(id)?.name??'游移秘境')
  return siteName(name)+(match?'·第 '+match[2]+' 层':'')
}
export function roomName(plan:FloorPlan,id:string){
  const index=plan.rooms.findIndex(x=>x.id===id),room=plan.rooms[index]
  return room?({hall:'大厅',room:'侧室',deadend:'尽头',boss:'首领室',cache:'遗藏室',stair:'阶梯'})[room.kind]+'（第 '+(index+1)+' 室）':'相邻房间'
}
const weights=[[70,30,0,0],[30,55,15,0],[0,45,50,5],[0,20,60,20],[0,0,50,50]]
function species(monsters:Monster[],age:number,seed:string) {
  const row=weights[Math.min(4,Math.floor((age-1)/2))]!
  const tiers=[...new Set(monsters.map(m=>m.tier))]
  let n=draw(seed,'tier')*tiers.reduce((t,k)=>t+row[k-1]!,0)
  const tier=tiers.find(k=>(n-=row[k-1]!)<0)??tiers[0]
  return pick(monsters.filter(m=>m.tier===tier),seed,'species')
}
function connect(a:FloorPlan['rooms'][number],b:FloorPlan['rooms'][number]) {
  a.links.push(b.id)
  b.links.push(a.id)
}
function gear(site:Site,seed:string,tide:boolean,deep:boolean,cache=false):LootSpec {
  const score=draw(seed,'gear')+.03*site.darkAge+Number(tide)*data.depth.tides[0]!.score+Number(deep)*.15
  return {kind:'gear',biome:site.biome,darkAge:site.darkAge,score:cache?Math.max(.85,score):score,
    slot:pick(['armor','weapon'] as const,seed,'slot')}
}
function addCache(plan:FloorPlan,last:boolean) {
  let room=plan.rooms.find(x=>x.kind==='deadend')
  const index=plan.rooms.filter(x=>x.kind==='cache').length
  if(!room&&last) {
    const boss=plan.rooms.find(x=>x.kind==='boss')!
    room={id:'room.cache.'+index,kind:'cache',tags:[],links:[]}
    connect(room,boss)
    plan.rooms.push(room)
  }
  if(!room) return false
  room.kind='cache'
  room.tags.push('journal')
  const id='chest.cache.'+plan.seed+'.'+index
  plan.chests.push({id,room:room.id,loot:[0,1,2].map(i=>gear(plan,id+'.'+i,false,false,true))})
  return true
}
export type Entry={visit?:number,tide?:boolean,cache?:boolean}
/** 每层从入口厅到下行口有一条连通主路，侧室可折返、环通或形成遗藏死巷。 */
export function floorPlan(reg:WorldRegistry,d:Delve,floor:number,entry:number|Entry=1):FloorPlan {
  const e=typeof entry==='number'?{visit:entry}:entry
  const fixed=d.anchored[floor]
  const last=floor===d.floors
  if(fixed) {
    const plan=structuredClone(fixed.plan)
    // 插灯固定位置与已搜刮记录，后来使用罗盘只更新仍在场的敌人、未开启宝箱及新增奖励。
    if(d.deepened&&!fixed.deepened) {
      const changed=floorPlan(reg,{...d,anchored:{}},floor,{visit:d.entries[floor]!,tide:fixed.tide})
      if(changed.law) plan.law=changed.law
      const remaining=new Set(plan.foes.map(x=>x.id))
      plan.foes=changed.foes.filter(x=>remaining.has(x.id))
      const native=new Set(plan.traps.map(x=>x.id))
      plan.traps=changed.traps.filter(x=>native.has(x.id))
      const extra=changed.chests.at(-1)!
      let fragment:LootSpec|undefined
      for(const chest of changed.chests) {
        const found=plan.chests.find(x=>x.id===chest.id)
        if(found) found.loot=chest.loot
        else if(chest===changed.chests[0]) fragment=chest.loot.find(x=>x.kind==='fragment')
      }
      if(fragment) extra.loot.push(fragment)
      plan.chests.push(extra)
    }
    if(e.cache) addCache(plan,last)
    return plan
  }
  const index=e.visit??(d.entries[floor]??0)+1
  const seed=token(d.seed,d.id,floor,index),b=biomeOf(reg,d.biome)
  const age=d.darkAge+Math.floor((floor-1)/2)
  const tide=!!e.tide&&!d.landmark,deep=d.deepened,t=data.depth.tides[0]!
  const rooms:FloorPlan['rooms']=[]
  const plan:FloorPlan={delve:d.id,floor,seed,biome:b.id,darkAge:age,anchored:false,rooms,stairs:{up:'room.0'},
    nodes:[],foes:[],traps:[],chests:[]}
  if(deep&&reg.depth.laws.size) plan.law=pick([...reg.depth.laws.keys()],d.seed,'law')
  const main=4+Math.floor(draw(seed,'length')*3)
  const room=(kind:FloorPlan['rooms'][number]['kind'],tags:string[]=[])=>{
    const row={id:'room.'+rooms.length,kind,links:[] as string[],tags:[...b.tags,...tags]}
    rooms.push(row)
    return row
  }
  room('hall',['up'])
  for(let i=1;i<main;i++) {
    const end=i===main-1
    const dest=room(end?(last?'boss':'stair'):i%2?'room':'hall',end?[last?'boss':'down']:[])
    connect(rooms[i-1]!,dest)
    if(end&&!last) plan.stairs.down=dest.id
  }
  const sides=2+Math.floor(draw(seed,'wings')*3)
  for(let i=0;i<sides;i++) {
    const start=i===0?index%2:Math.floor(draw(seed,'branch',i)*(main-2))
    const loop=draw(seed,'loop',i)<.48
    const side=room(loop?'room':'deadend')
    connect(rooms[start]!,side)
    if(loop) connect(side,rooms[start+1]!)
  }
  const location=(kind:string,i:number)=>pick(rooms.slice(1),seed,kind,i).id
  const monsters=pool(reg,b)
  for(let i=0;monsters.length&&i<3+Math.floor(age/2);i++) {
    const boss=last&&i===0,key=seed+'.'+i
    const m=boss?monsters[0]!:species(monsters,age,key)
    const count=boss?1+Math.floor(d.darkAge/3)+Number(deep):Number(draw(key,'odd')<anomalyChance(m,age,deep))
    const a=makeAnomalous(reg,m,key,count)
    const hpMul=(1+.08*Math.max(0,age+(a.mods.darkAge??0)-2*m.tier))*(1+(a.mods.hp??0))
    plan.foes.push({id:(boss?'boss.':'foe.')+key,monster:m.id,room:boss?rooms[main-1]!.id:location('foe',i),
      initial:true,anomalies:a.anomalies,hpMul})
  }
  for(let i=0;i<Math.ceil((2+Math.floor(age/3))*(tide?t.nodes:1));i++) {
    plan.nodes.push({id:'node.'+seed+'.'+i,kind:b.nodes[i]??pick(b.nodes,seed,'node',i),room:location('node',i),uses:1})
  }
  for(let i=0;i<1+Math.floor(age/2);i++) {
    const deepPit=draw(seed,'deep',i)<.1
    const trap=plan.law==='law.weightless'?(draw(seed,'drop',i)<.5?'trap.drop':pick(b.traps.filter(k=>k!=='trap.drop'),seed,i)):pick(b.traps,seed,i)
    const difficulty=Number(reg.depth.traps.get(trap)?.base??8)+age+(deepPit?10:0)
    plan.traps.push({id:'trap.'+(deepPit?'deep.':'')+seed+'.'+i,trap,room:location('trap',i),origin:'native',difficulty,deep:deepPit})
  }
  for(let i=0;i<1+Math.floor(age/3)+Number(deep)+(tide?t.chests:0);i++) {
    const key=seed+'.'+i,roll=draw(key,'contents'),loot:LootSpec[]=[]
    if(i===0||roll<.5) loot.push(gear(plan,key,tide,deep))
    else if(roll<.75) loot.push({kind:'fragment',power:Math.ceil(age/3)})
    else loot.push({kind:'ingot',material:pick(b.materials,key),n:1})
    if(i===0&&deep) loot.push({kind:'fragment',power:Math.ceil(age/3)})
    if(last&&i===0&&d.darkAge>=8&&draw(key,'compass')<.05) loot.push({kind:'item',id:'itm.dark_compass',n:1})
    plan.chests.push({id:'chest.'+key,room:last&&i===0?rooms[main-1]!.id:location('chest',i),loot})
  }
  if(e.cache) addCache(plan,last)
  return plan
}
export function bossLoot(d:Delve,monster:string,tide:boolean,seed:string):LootSpec[] {
  const n=Math.floor(d.darkAge/4)+(tide&&!d.landmark?data.depth.tides[0]!.remnants:0)+Number(d.deepened)
  const loot:LootSpec[]=[{kind:'item',id:'itm.remnant.'+monster,n:2+n,q:d.darkAge},
    {kind:'item',id:'itm.return_flare',n:1},{kind:'item',id:'itm.specimen_raw.'+monster,n:1}]
  if(draw(seed,'molt')<.5) loot.push({kind:'item',id:'itm.molt',n:1+n})
  return loot
}

function stamps(s:DelveState,r:WorldRegistry) {
  const keys=r.depth.almanacGroups.size?[...r.depth.almanacGroups.keys()]:['combat','craft','knowledge','social','travel']
  return keys.filter(g=>(s.book.base[g]??0)>=200).length+Number(s.book.cleared)+Number(s.book.sleeps>=3)
}
const zone=(a:Visit)=>a.id+'.'+a.floor
function persist(s:DelveState) {
  const a=s.active
  if(a?.plan.anchored) s.sites[a.id]!.anchored[a.floor]=structuredClone(a)
}
function visit(s:DelveState,reg:WorldRegistry,d:Delve,floor:number,ctx:DepthCtx) {
  persist(s)
  const tide=!d.landmark&&flowing(ctx.seed,d.region,ctx.tick)
  const cache=stamps(s,reg)>=7
  const old=d.anchored[floor]
  const caches=(p?:FloorPlan)=>p?.rooms.filter(x=>x.kind==='cache').length??0
  const plan=floorPlan(reg,d,floor,{tide,cache})
  if(cache&&caches(plan)>caches(old?.plan)) s.book=journal()
  if(!old) d.entries[floor]=(d.entries[floor]??0)+1
  s.active={id:d.id,floor,tide,round:0,placed:[],cleared:false,...old,deepened:d.deepened,room:plan.stairs.up!,plan}
  persist(s)
}
function here(v:Ledger,r:WorldRegistry,s:DelveState,ctx:DepthCtx) {
  const region=local(v,r)
  const list=Object.values(s.sites).filter(d=>d.region===region&&live(d,ctx.tick,s.active))
  return list.length?list:spawnDelves(v,r,region,ctx.tick,ctx.seed)
}
function target(v:Ledger,r:WorldRegistry,s:DelveState,op:WorldOp,ctx:DepthCtx) {
  const active=s.active
  const action=op.op==='delve'?op.action:op.op==='use_item'?(op.item==='itm.return_flare'?'leave':'map'):op.op
  const atGate=['inspect','enter','deepen'].includes(String(action))
  const id=String(atGate?op.id??active?.id:active?.id)
  const site=Object.hasOwn(s.sites,id)?s.sites[id]:here(v,r,s,ctx).find(d=>d.id===id)
  const floor=action==='enter'?Number(op.floor??1):(active?.floor??1)+(action==='descend'?1:action==='ascend'?-1:0)
  const trap=active&&[...active.plan.traps,...active.placed].find(t=>t.id===(op.target??op.trap)||t.trap===op.trap)
  return {action,site,floor,trap,active}
}
function preview(v:Ledger,r:WorldRegistry,op:WorldOp,ctx:DepthCtx):DepthPreview {
  const s=read(v),{action,site:d,floor,trap,active:a}=target(v,r,s,op,ctx)
  const p:DepthPreview={ok:true,tier:op.op==='deepen'?2:1,needs:[],gain:[],cost:{}}
  const need=(gate:'G1'|'G2'|'G5'|'G8',what:string,have:number|string,want:number|string)=>{
    p.ok=false
    p.needs.push({what,have,want,gate})
    return p
  }
  if(action==='map') {
    if(!v.pack?.items.some(i=>i.id==='itm.delve_map'&&i.n>0)) return need('G1','还差 1 张秘境图，可在斗坑个人线百胜领取',0,1) // gate:G1
    const mark=[...r.depth.landmarks.values()].find(x=>Number(x.darkAge)>=8)
    if(!mark) return need('G5','当前名录缺少 1 处暗龄八以上地标',0,1) // gate:G5
    p.gain.push('秘境图标出'+placeName(r,String(mark.region),'远方')+'的'+mark.name+'，暗龄 '+mark.darkAge+'，共 '+mark.floors+' 层')
    return p
  }
  if(!d||!live(d,ctx.tick,a)) return need('G5','找不到此入口，请在本区选择 1 处现存秘境',0,1) // gate:G5
  const b=biomeOf(r,d.biome)
  if(action==='inspect'||action==='deepen'||action==='enter') {
    const tide=!d.landmark&&flowing(ctx.seed,d.region,ctx.tick)
    p.gain.push(siteName(d.name)+'，'+b.name+'，暗龄 '+d.darkAge+'，共 '+d.floors+' 层，首领 '+(pool(r,b)[0]?.tier??'?')+' 阶',
      b.hazard+'，'+(tide?'夜潮中，采集点 ×1.5，宝箱与残念各 +1':'无夜潮')+'，'+(d.deepened?'已深化':'未深化'))
    if(action==='inspect') return p
    if(d.region!==local(v,r)||a) return need('G2','请前往'+placeName(r,d.region)+'的'+siteName(d.name)+'入口，身处秘境可先撤出',a?zoneName(v,r,zone(a)):placeName(r,local(v,r)),placeName(r,d.region)) // gate:G2
    if(action==='deepen') {
      if(d.deepened) return need('G8','该入口已深化 1 次，效果永久，其他入口可用罗盘',1,1) // gate:G8
      p.cost={li:100,sanity:2}
      const law=pick([...r.depth.laws.values()],d.seed,'law')
      p.gain.push('罗盘保留，餐壶魂 -100 厘，理智 -2。永久深化，异常率 +25%，敌群见即追击，夜蚀翻倍，每层宝箱和铭片各 +1，首领异常与残念各 +1',
        String(law?.name)+'，'+String(law?.detail))
      const jug=v.pack?.jug?.stored??0,sanity=v.pc?.sanity?.cur??0
      if(!v.pack?.items?.some(i=>i.id==='itm.dark_compass'&&i.n>0)) need('G1','还差 1 件深暗罗盘，可完成城市危机线领取',0,1) // gate:G1
      if(jug<100) need('G1','餐壶需 100 厘魂，还差 '+(100-jug)+' 厘，可在城内补充',jug,100) // gate:G1
      if(sanity<2) need('G1','需 2 理智，还差 '+(2-sanity)+'，可在旅店休息',sanity,2) // gate:G1
      return p
    }
    if(floor!==1&&!d.anchored[floor]) return need('G8','第 '+floor+' 层未插灯，请从第 1 层或已插灯层进入',0,1) // gate:G8
  }
  if(action==='enter'||action==='descend'||action==='ascend') {
    if(!Number.isInteger(floor)||floor<1||floor>d.floors) return need('G8','本处仅有 1–'+d.floors+' 层，请改走另一方向或撤离',floor,d.floors) // gate:G8
    p.gain.push('前往第 '+floor+' 层，有效暗龄 '+(d.darkAge+Math.floor((floor-1)/2))+'，'+(d.anchored[floor]?'界灯已固定':'离开后将重建'))
    return p
  }
  if(!a) return need('G2','请在本区入口进入 1 层秘境',0,1) // gate:G2
  if(action==='leave') {
    p.gain.push('撤离，已得物品全部保留，未插灯楼层将重建')
    if(op.item==='itm.return_flare') {
      p.cost.items={'itm.return_flare':1}
      if(!v.pack?.items.some(i=>i.id===op.item&&i.n>0)) return need('G1','还差 1 枚回城信标，也可直接撤离',0,1) // gate:G1
    }
  } else if(action==='set_trap') {
    const t=r.depth.traps.get(String(op.trap??'trap.snare'))
    if(!t) return need('G5','请选择 1 种在册陷阱，如夹兽器',0,1) // gate:G5
    p.gain.push('布设'+t.name+'，自设不计入拆除委托')
  } else if(action==='defuse') {
    if(!trap) return need('G5','本层找不到这处陷阱，请重新选择 1 处',0,1) // gate:G5
    const actor=(v.growth as {actors?:Record<string,{attrs?:Record<string,number>}>}|undefined)?.actors?.pc
    const tool=Math.max(0,...(v.pack?.items??[]).filter(i=>i.n>0).map(i=>Number(r.items.get(i.id)?.tags.find(t=>t.startsWith('defuse.'))?.split('.')[1]??0)))
    const checkValue=(actor?.attrs?.finesse??v.pc?.attrs?.finesse??0)+(v.pc?.skills.sleight??0)+2*tool
    const chance=op.how==='trigger'?0:Math.max(.05,Math.min(.95,.5+(checkValue-trap.difficulty)*.05))
    p.chance=chance
    p.gain.push((trap.deep?'深坑，伤害和委托点数 ×10，':'')+r.depth.traps.get(trap.trap)?.name+' 难度 '+trap.difficulty+
      '，检定 '+checkValue+'，'+(op.how==='trigger'?'直接触发':'拆除成功率 '+Math.round(chance*100)+'%，成功后 30% 获铭片，失败即触发'))
  } else return need('G5','请选择 1 个有效入口或楼层动作',0,1) // gate:G5
  return p
}

const resolve:DepthModule['resolve']=(v,r,op,c)=>{
  const ctx=context(v,c),p=preview(v,r,op,ctx),description=detail(p)
  const verdict={op:op.op,rev:ctx.rev,ok:p.ok,tier:p.tier}
  if(!p.ok) return {state:v,verdict:{...verdict,why:description},hooks:[]}
  if(op.op==='use_item'&&op.item==='itm.delve_map')
    return {state:v,verdict,hooks:[{id:'h.map.delve.'+ctx.rev,kind:'delve',text:description,must:true}]}
  if(p.tier===2&&!ctx.confirmed) {
    const id='cf.delve.'+ctx.rev
    return {state:v,verdict:{...verdict,ok:false,why:'永久深化需 1 次确认。'+description},hooks:[], // gate:G6
      pending:{id,op,say:description,expires:3,createdRev:ctx.rev}}
  }
  const s=structuredClone(read(v)),{site,action,active:a,floor,trap}=target(v,r,s,op,ctx)
  const d=site!,emit:DepthSignal[]=[],loot:LootSpec[]=[]
  const meta:Record<string,unknown>={delve:d.id,tick:ctx.tick,emit,loot}
  const state:Ledger={...v,delve:s}
  let text=description
  s.seed=ctx.seed
  if(!s.sites[d.id]) for(const item of here(v,r,s,ctx)) s.sites[item.id]=item
  s.sites[d.id]=d
  if(action==='deepen') {
    d.deepened=true
    Object.assign(meta,{jugDelta:-100,sanityDelta:-2})
  } else if(action==='leave') {
    persist(s)
    emit.push({k:'zone',from:zone(a!),to:local(v,r)})
    if(op.item==='itm.return_flare'&&state.pack) {
      state.pack=structuredClone(state.pack)
      moveItem(state,'itm.return_flare',-1)
      text+='。回城信标 -1'
      meta.flare=true
    }
    delete s.active
  } else if(action==='enter'||action==='ascend'||action==='descend') {
    visit(s,r,d,floor,ctx)
    emit.push({k:'zone',from:a?zone(a):local(v,r),to:zone(s.active!)})
    meta.delveFloor=zone(s.active!)
    if(s.active!.plan.rooms.some(x=>x.kind==='cache')) text+='。本层有遗藏室，内有三件精工以上武具'
  } else if(a&&action==='set_trap') {
    const kind=String(op.trap??'trap.snare')
    a.placed.push({id:'trap.pc.'+token(a.plan.seed,ctx.rev,a.placed.length),origin:'pc',trap:kind,room:a.room,
      deep:false,difficulty:Number(r.depth.traps.get(kind)?.base)+a.plan.darkAge})
    persist(s)
  } else if(a&&trap&&action==='defuse') {
    const success=draw(ctx.seed,trap.id,ctx.rev,'defuse')<p.chance!
    a.plan.traps=a.plan.traps.filter(t=>t.id!==trap.id)
    a.placed=a.placed.filter(t=>t.id!==trap.id)
    emit.push({k:'trap',actor:'pc',trap:trap.id,origin:trap.origin,how:success?'defuse':'trigger',difficulty:trap.difficulty,zone:zone(a)})
    if(success&&draw(ctx.seed,trap.id,'fragment')<.3) loot.push({kind:'fragment',power:1})
    const effect=r.depth.traps.get(trap.trap)?.effect as Record<string,number>
    text+=(success?'。拆除成功':'。触发陷阱')+'，铭片 +'+loot.length+'，委托点数 +'+(trap.origin==='pc'?0:trap.difficulty*(trap.deep?10:1))
    if(!success) {
      meta.trapEffect={...effect,damage:(effect.damage??0)*(trap.deep?10:1),unavoidable:trap.deep}
      if(effect.descend&&a.floor<d.floors) {
        visit(s,r,d,a.floor+1,ctx)
        emit.push({k:'zone',from:zone(a),to:zone(s.active!)})
        meta.delveFloor=zone(s.active!)
        text+='，落入第 '+s.active!.floor+' 层'
      }
    }
    persist(s)
  }
  return {state,verdict,hooks:[{id:'h.delve.'+ctx.rev+'.'+action,kind:'delve',text,must:true,meta}]}
}

const observe:DepthModule['observe']=(v,r,signals,ctx)=>{
  if(!signals.length) return {state:v,hooks:[]}
  const s=structuredClone(read(v)),hooks:Hook[]=[],emit:DepthSignal[]=[],loot:LootSpec[]=[]
  const a=s.active,d=a&&s.sites[a.id]
  const note=(text:string,meta:Record<string,unknown>={})=>hooks.push({id:'h.delve.event.'+ctx.rev+'.'+hooks.length,kind:'delve',text,must:true,meta})
  function clear() {
    if(!a||!d||a.cleared) return
    a.cleared=s.book.cleared=true
    s.deepestClear=Math.max(s.deepestClear,d.darkAge)
    emit.push({k:'delve_clear',delve:d.id,darkAge:d.darkAge})
    note(siteName(d.name)+'通关，最深暗龄 '+s.deepestClear+'，名望 +'+5*d.darkAge)
  }
  for(const f of signals) {
    // 逐笔按实际获得的 base 记账，日界不重置昨天已盖的印。
    if(f.k==='xp'&&f.actor==='pc') {
      const prefix=[...r.depth.skillGroups.keys()].filter(key=>f.skill.startsWith(key)).sort((x,y)=>y.length-x.length)[0]
      const key=String(r.depth.skillGroups.get(prefix??'')?.group??f.skill)
      const group=r.depth.almanacGroups.size&&!r.depth.almanacGroups.has(key)?'knowledge':key
      s.book.base[group]=(s.book.base[group]??0)+f.base
    }
    if(f.k==='slept'&&f.actors.includes('pc')) s.book.sleeps++
    if(f.k==='delve_clear') {
      s.book.cleared=true
      s.deepestClear=Math.max(s.deepestClear,f.darkAge)
    }
    if(!a||!d) continue
    const plan=a.plan
    if(f.k==='zone'||f.k==='job'||f.k==='plant') {
      const room=f.k==='zone'?f.to:f.meta?.room
      if(plan.rooms.some(x=>x.id===room)) a.room=String(room)
    }
    if(f.k==='plant'&&f.meta?.success!==false) {
      plan.anchored=true
      note('界灯固定了第 '+a.floor+' 层，可直接从这里重入')
      if(plan.rooms.some(x=>x.kind==='boss'&&x.id===a.room)) clear()
    }
    if(f.k==='unplant') {
      delete d.anchored[a.floor]
      plan.anchored=false
      note('界灯已撤，第 '+a.floor+' 层离开后重建')
    }
    if(f.k==='kill') {
      const foe=plan.foes.find(x=>x.id===f.foe)
      if(!foe) continue
      plan.foes=plan.foes.filter(x=>x!==foe)
      if(foe.id.startsWith('boss.')) {
        const items=bossLoot(d,foe.monster,a.tide,plan.seed)
        loot.push(...items)
        note('首领倒下，'+items.map(x=>x.kind==='item'?(r.items.get(x.id)?.name??x.id)+' +'+x.n:'').join('，'))
        clear()
      }
    }
    if(f.k==='job'&&f.meta?.chest) {
      const chest=plan.chests.find(x=>x.id===f.meta?.chest&&x.room===a.room)
      if(chest) {
        loot.push(...chest.loot)
        plan.chests=plan.chests.filter(x=>x!==chest)
        note('打开宝箱，获得 '+chest.loot.length+' 份藏品')
      }
    }
    if(f.k==='round') {
      a.round++
      if(plan.law==='law.fold'&&a.round%6===0&&plan.stairs.down) {
        const old=plan.rooms.find(x=>x.id===plan.stairs.down)!
        const dest=pick(plan.rooms.filter(x=>x.kind==='room'||x.kind==='hall'&&x.id!==plan.stairs.up),plan.seed,a.round)
        if(dest) {
          old.kind='room'
          old.tags=old.tags.filter(x=>x!=='down')
          dest.kind='stair'
          dest.tags.push('down')
          plan.stairs.down=dest.id
          note('回廊折叠，下行口移至 '+dest.id)
        }
      }
    }
  }
  persist(s)
  return {state:{...v,delve:s},hooks,emit,loot}
}

type Line={stage:number,ended?:string,seen?:string[]}
function seasonEvent(r:WorldRegistry,city:string,season:number,seed:string,lines:Record<string,Line>) {
  if(draw(seed,city,season,'event')>=.4) return
  const pool=[...r.depth.cityEvents.values()] as typeof data.depth.cityEvents
  const active=[...r.crises.values()].filter(c=>c.city===city&&lines[c.id]&&!lines[c.id]?.ended)
  const weighted=pool.flatMap(e=>active.some(c=>e.crisisBias?.some(k=>c.id.endsWith('.'+k)))?[e,e,e]:[e])
  if(!weighted.length) return
  const event=pick(weighted,seed,city,season,'what')
  const start=SEASON*season+DAY*Math.floor(draw(seed,city,season,'when')*(31-event.days))
  return {id:event.id,start,end:start+event.days*DAY,effects:event.effects}
}
const advance:DepthModule['advance']=(v,r,tick,seed,events)=>{
  const prev=read(v)
  const lines=(v.crises?.lines??{}) as Record<string,Line>
  const completed=Object.entries(lines).filter(([id,l])=>l.ended&&l.seen?.length&&!prev.rewarded.includes(id))
  if(tick<=prev.tick&&!completed.length) return v
  const s=structuredClone(prev),from=Math.max(0,prev.tick+1)
  s.seed=seed
  const report=(at:number,city:string,text:string,meta:Record<string,unknown>={})=>{
    events.push({id:'h.delve.'+token(city,at,text),kind:'rumor',text,must:false,meta:{tick:at,city,...meta}})
  }
  for(const [id] of completed) {
    const city=r.crises.get(id)?.city
    if(!city) continue
    s.rewarded.push(id)
    report(tick,city,'危机结案，领取深暗罗盘 1 件',{loot:[{kind:'item',id:'itm.dark_compass',n:1}]})
  }
  for(let season=Math.floor(from/SEASON);season<=Math.floor(tick/SEASON);season++) {
    for(const [city,c] of r.cities) {
      if(c.retired) continue
      const e=seasonEvent(r,city,season,seed,lines)
      if(e&&from<=e.start&&e.start<=tick) {
        const def=r.depth.cityEvents.get(e.id)!
        report(e.start,city,c.name+'，'+def.name+'持续 '+def.days+' 天，'+def.detail)
        s.events[city]=e
      }
      if((s.events[city]?.end??Infinity)<=tick) delete s.events[city]
    }
    for(const [region,rd] of r.regions) {
      const tide=tideOf(seed,region,season)
      if(rd.nearestCityId&&tide.start-DAY>=from&&tide.start-DAY<=tick)
        report(tide.start-DAY,rd.nearestCityId,rd.name+'明日起夜潮持续 '+tide.days+' 天，游荡秘境采集点与宝箱增加')
    }
  }
  for(const [region,rd] of r.regions) {
    if(rd.retired) continue
    for(let at=(s.checks[region]??(-5*DAY))+5*DAY;at<=tick;at+=5*DAY) {
      for(const d of Object.values(s.sites)) if(d.region===region&&!live(d,at,s.active)) delete s.sites[d.id]
      for(const d of spawnDelves({...v,delve:s},r,region,at,seed)) {
        if(!s.sites[d.id]&&rd.nearestCityId) report(at,rd.nearestCityId,rd.name+'发现'+siteName(d.name)+'，暗龄 '+d.darkAge+'，共 '+d.floors+' 层',{delve:d.id})
        s.sites[d.id]=d
      }
      s.checks[region]=at
    }
  }
  s.tick=tick
  return {...v,delve:s}
}
export const delveModule:DepthModule<DelveState>={
  key:'delve',ops:['delve','deepen','defuse','set_trap','use_item'],empty,read,preview,resolve,observe,advance,
  accepts:op=>op.op!=='use_item'||op.item==='itm.return_flare'||op.item==='itm.delve_map',
  register:r=>{
    const {items,depth}=data
    return mergeContentPack(r,{depth,items:items.map((i):ItemDef=>({...i,price:[i.price[0]!,i.price[1]!]}))})
  },
  mods(v,r) {
    const s=read(v),a=s.active,city=context(v).city
    const effects=city?s.events[city]?.effects:undefined
    const tags=a?.plan.rooms[0]?.tags??[]
    const law=a?.plan.law?r.depth.laws.get(a.plan.law)?.effects as Record<string,number>:undefined
    return {...effects,...law,ranged:(effects?.ranged??0)-Number(tags.includes('fog')),travelMul:tags.includes('distortion')?1.5:1,
      pursue:Number(a?.deepened??false),wet:Number(tags.includes('wet')),cold:Number(tags.includes('cold')),mud:Number(tags.includes('mud')),
      lost:Number(tags.includes('lost')&&!(v as Ledger).pack?.lamp?.lit&&!a?.plan.anchored)}
  },
  project(v,r) {
    const s=read(v),a=s.active,d=a&&s.sites[a.id],ctx=context(v)
    const tide=a?.tide??flowing(s.seed,local(v,r),ctx.tick)
    const common={stamps:stamps(s,r),deepestClear:s.deepestClear,event:s.events[ctx.city??'']?.id??null}
    return {time:{tide},depth:a&&d?{...common,id:d.id,biome:biomeOf(r,d.biome).name,floor:a.floor,of:d.floors,
      darkAge:a.plan.darkAge,tide,deepened:d.deepened,anchored:Object.keys(d.anchored).map(Number),law:a.plan.law??null}:common}
  },
  menu(v,r) {
    const s=read(v),a=s.active,ctx={...context(v),seed:s.seed}
    const actions:{label:string,op:WorldOp}[]=[]
    for(const item of (v as Ledger).pack?.items??[]) {
      if(item.id==='itm.delve_map'||a&&item.id==='itm.return_flare')
        actions.push({label:item.id==='itm.delve_map'?'查阅秘境图':'点燃回城信标',op:{op:'use_item',item:item.id}})
    }
    if(a) {
      for(const [action,label] of [['ascend','上行'],['descend','下行'],['leave','撤离']])
        actions.push({label:label!,op:{op:'delve',action,id:a.id}})
      for(const t of [...a.plan.traps,...a.placed]) for(const how of ['defuse','trigger'])
        actions.push({label:(how==='defuse'?'拆除':'触发')+String(r.depth.traps.get(t.trap)?.name),op:{op:'defuse',target:t.id,how}})
      for(const [id,t] of r.depth.traps) actions.push({label:'布设'+t.name,op:{op:'set_trap',trap:id}})
    } else for(const d of here(v,r,s,ctx)) {
      actions.push({label:'查看'+siteName(d.name),op:{op:'delve',action:'inspect',id:d.id}})
      for(const floor of new Set([1,...Object.keys(d.anchored).map(Number)]))
        actions.push({label:'进入'+siteName(d.name)+'第 '+floor+' 层',op:{op:'delve',action:'enter',id:d.id,floor}})
      if(!d.deepened) actions.push({label:'深化'+siteName(d.name),op:{op:'deepen',id:d.id}})
    }
    return actions.map(x=>({...x,detail:detail(preview(v,r,x.op,ctx))}))
  }
}
