import type { V2State, WorldRegistry, WorldOp } from './contracts.ts'
import type { DepthModule, GearInstance, LootSpec, DepthCtx } from './depth-types.ts'
import { actorData, actorName, facilityLabels, here, commit, context, count, detail, hash, hook, ledger, moveItem, need, plan, plus,
  present, registerPack, resources, sites, str, type Numbers } from './growth.ts'
import data from '../../content/depth/gear.json' with { type:'json' }

type Gear = GearInstance & { calibrated?:boolean,sealKnown?:boolean }
type Forge = {gear:Record<string,Gear>,lastDawn:number}
type Material = {id:string,name:string,dmg:number,hit:number,guard:number,weight:number,price:number,
  mods:Numbers,taint?:number,common?:boolean}
type Quality = {id:string,name:string,bonus:number,slots:number,weight:number,below?:number,named?:boolean,relic?:boolean}
type Affix = {id:string,name:string,slots:string[],mods:Numbers,scale?:string,tainted?:boolean,rule?:string,cost?:string}
type Rune = Gear['affixes'][number]
const empty=():Forge=>({gear:{},lastDawn:-1})
const read=(v:V2State)=>Object.assign(empty(),structuredClone(v.forge as Forge|undefined))
const quality=(r:WorldRegistry,g:Gear)=>r.depth.qualities.get(g.quality) as Quality
const material=(r:WorldRegistry,g:Gear)=>r.depth.materials.get(g.material) as Material
const family=(r:WorldRegistry,id:string)=>(r.depth.affixes.get(id)??r.depth.relicAffixes.get(id)) as Affix|undefined
const ingot=(id:string)=>'itm.ingot.'+id.replace(/^mat\./,'')
const fragment=(a:Rune)=>'frag.'+a.id.replace(/^aff\./,'')+'.'+Math.max(1,a.power-1)
const base=(r:WorldRegistry,g:Gear)=>r[g.slot==='weapon'?'weapons':g.slot].get(g.base)
const price=(r:WorldRegistry,g:Gear)=>base(r,g)?.price[0]??0
const estimate=(r:WorldRegistry,g:Gear)=>Math.ceil(price(r,g)*(material(r,g)?.price??1)*(1+.1*(g.temper+(quality(r,g)?.bonus??0))))
function fits(r:WorldRegistry,g:Gear,a:Affix){
  const w=r.weapons.get(g.base)
  return a.slots.includes(g.slot)||!!w&&a.slots.includes(w.firearm?'firearm':w.cls==='bow'?'bow':'melee')
}
export function legacyGear(e:{id:string,uid?:string,wear?:number,slot?:Gear['slot']},wear=e.wear??0):Gear{
  return {uid:e.uid??e.id,base:e.id,slot:e.slot??'weapon',material:'mat.grey_iron',quality:'common',temper:0,
    seal:'plain',affixes:[],insight:100,wear,holder:null,known:{material:true,quality:true},origin:{kind:'legacy'}}
}
export function identify(g:Gear,skills:Numbers={},feats:readonly string[]=[]){
  const score=feats.includes('feat.connoisseur')?15:skills.appraisal??0
  if(score>=8||g.insight>=100)g.known={material:true,quality:true}
  if(score>=15||g.insight>=100)for(const a of g.affixes)a.known=true
  return g
}
type Drop = LootSpec & {base?:string,shop?:boolean,blessed?:boolean,tide?:boolean,deepened?:boolean}
export function rollGear(r:WorldRegistry,seed:string,spec:Drop,skills:Numbers={},feats:string[]=[]):Gear{
  const draw=(key:string)=>hash(seed+'|'+key)
  const pick=<T>(list:T[],key:string)=>list[Math.floor(draw(key)*list.length)]!
  const d=spec.kind==='gear'?spec:{slot:'weapon' as const,darkAge:0,score:0,taintChance:0}
  const slot=d.slot??pick((['weapon','armor','ammo'] as const).filter(k=>r[k==='weapon'?'weapons':k].size),'slot')
  const rows=[...r[slot==='weapon'?'weapons':slot].values()].filter(x=>!x.retired)
  const id=spec.base??pick(rows,'base').id
  const qs=[...r.depth.qualities.values()] as Quality[]
  let weight=draw('quality')*qs.reduce((n,x)=>n+x.weight,0)
  // 秘境传入的 score 已含暗龄、夜潮与深化；无分数时才由这里掷骰。
  const score=d.score??(draw('quality')+d.darkAge*.03+(spec.tide ? .1:0)+(spec.deepened ? .15:0))
  const q=qs.find(x=>spec.shop?(weight-=x.weight)<0:score<(x.below??Infinity))??qs.at(-1)!
  const m=pick([...r.depth.materials.values()] as Material[],'material')
  const taint=draw('seal')<(d.taintChance??0)||draw('carapace')<(m.taint??0)
  const gear:Gear={...legacyGear({id,slot}),uid:'g.'+Math.floor(draw('id')*Number.MAX_SAFE_INTEGER).toString(36),
    material:m.id,quality:q.id,insight:0,known:{material:false,quality:false},
    seal:spec.blessed?'blessed':taint?'tainted':'plain',origin:{kind:spec.shop?'shop':'loot',darkAge:d.darkAge}}
  if(q.named)gear.name=pick(['空钟','雨井','苍轨','白昼','断灯','无潮'],'title')+'·'+base(r,gear)?.name
  if(q.relic){
    const aff=pick([...r.depth.relicAffixes.values()] as Affix[],'old')
    gear.affixes.push({id:aff.id,power:1,known:false})
  }
  const bag=([...r.depth.affixes.values()] as Affix[]).filter(a=>fits(r,gear,a)&&(!a.tainted||gear.seal==='tainted'))
  const n=q.relic?q.slots:Math.floor(draw('count')*(q.slots+1))
  while(gear.affixes.length<n&&bag.length){
    const i=gear.affixes.length,a=pick(bag,'affix'+i)
    gear.affixes.push({id:a.id,power:1+Math.floor(draw('power'+i)*5),known:false})
    bag.splice(bag.indexOf(a),1)
  }
  return identify(gear,skills,feats)
}
export function gearStats(r:WorldRegistry,g:Gear,skills:Numbers={},attrs:Numbers={}){
  const m=material(r,g),q=quality(r,g),w=r.weapons.get(g.base),armor=r.armor.get(g.base)
  const mods=plus({},m?.mods)
  for(const entry of g.affixes){
    const a=family(r,entry.id)
    if(!a)continue
    const p=entry.power
    const scale=({half:Math.ceil(p/2),step:p>=3?2:1,threshold:p>=3?1:0,flat:1} as Numbers)[a.scale??'']??p
    plus(mods,a.mods,scale)
    if(a.scale==='frenzy')mods.battleCost=(mods.battleCost??0)-(p-1)
  }
  const L=w?skills[w.cls]??skills[g.base]??0:0
  const bonus=(q?.bonus??0)+(g.seal==='blessed'?1:0)
  const raw=w?.damage??[r.ammo.get(g.base)?.damageBonus??0,r.ammo.get(g.base)?.damageBonus??0]
  const ranged=w?.firearm||w?.cls==='bow'
  const boost=!w?0:ranged?Math.floor((attrs.acuity??0)/8):Math.floor((attrs.might??0)/6)
  const dmgBonus=armor?0:bonus+(m?.dmg??0)+g.temper+(mods.damage??0)+L+boost
  const dmg:[number,number]=[raw[0]+dmgBonus,raw[1]+dmgBonus]
  const hit=(w?(g.calibrated?Math.max(0,m?.hit??0):m?.hit??0):0)+(g.seal==='tainted'?-1:0)+(mods.hit??0)
    +Math.floor(L/2)+(w?Math.floor((attrs.finesse??0)/8):0)
  const guard=(armor?armor.guard+bonus+(m?.guard??0)+Math.floor(g.temper/2):0)+(mods.guard??0)
  const noise=Math.max(0,(w?.noise??0)+(mods.noise??0))
  const traits=[...base(r,g)?.traits??[],...Object.keys(mods).filter(k=>mods[k])]
  const vs:Numbers={tier3:mods.vsTier3??0,odd:mods.vsOdd??0,mask:(mods.vsOdd??0)+(mods.vsMimic??0),
    mimic:mods.vsMimic??0,flying:mods.vsFlying??0}
  return {dmg,hit,guard,noise,reloadMul:(1-(attrs.finesse??0)/200)*(1-(mods.reloadRelief??0)),traits,vs,
    mods,weight:m?.weight??100,value:estimate(r,g)}
}
export function versus(vs:Numbers,tier:number,tags:string[]){
  return (tier>=3?vs.tier3??0:0)+(tags.includes('flying')?vs.flying??0:0)+
    (tags.includes('mask')?vs.mask??0:(tags.includes('odd')?vs.odd??0:0)+(tags.includes('mimic')?vs.mimic??0:0))
}
function display(r:WorldRegistry,g:Gear){
  const mat=g.known.material?material(r,g)?.name:'？'
  const name=(g.known.quality&&g.name?g.name:mat+(base(r,g)?.name??g.base))+' +'+g.temper
  const affixes=g.affixes.map(a=>{
    const f=family(r,a.id)
    if(!a.known)return '？'
    return (f?.name??a.id)+' '+(g.insight===100?a.power:'？')+(f?.rule?'（'+f.rule+'，'+f.cost+'）':'')
  })
  return {uid:g.uid,name,quality:g.known.quality?g.quality:'？',seal:g.sealKnown||g.holder||g.insight===100?g.seal:'？',
    affixes,insight:g.insight,holder:g.holder,slot:g.slot,wear:g.wear,base:g.base}
}
// 同名旧武器只有在第一次操作时才写 uid。保留首件的目录 ID 兼容旧指令。
function weaponRefs(v:V2State){
  const entries=ledger(v).pack?.weapons??[]
  const used=new Set([...Object.keys((v.forge as Forge)?.gear??{}),...entries.flatMap(x=>x.uid?[x.uid]:[])])
  return entries.map(entry=>{
    let uid=entry.uid??entry.id
    if(!entry.uid){
      let i=1
      while(used.has(uid))uid=entry.id+'.legacy.'+i++
      used.add(uid)
    }
    return {entry,uid}
  })
}
function load(v:V2State,f:Forge,uid:string){
  if(Object.hasOwn(f.gear,uid))return f.gear[uid]
  const entry=weaponRefs(v).find(x=>x.uid===uid)?.entry
  if(entry){
    const old=legacyGear({...entry,uid},(v.arms?.wear as Numbers)?.[entry.id]??0)
    if(v.arms?.weapon===entry.id&&uid===entry.id&&!Object.values(f.gear).some(x=>x.slot==='weapon'&&x.holder==='pc'))old.holder='pc'
    f.gear[uid]=old
    return old
  }
}
function indexOf(g:Gear,key:unknown){
  return (typeof key==='number'&&Number.isInteger(key)||/^\d+$/.test(str(key)))?Number(key):g.affixes.findIndex(x=>x.id===key)
}
const tickets=['itm.remat_any','itm.remat_common','itm.calibrator','itm.engrave_pen']
const slotName=(key:string)=>key==='weapon'?'武器':key==='armor'?'护甲':key==='ammo'?'弹药':'装备'
function decide(v:V2State,r:WorldRegistry,o:WorldOp,c:DepthCtx){
  const f=read(v),p=plan(),uid=str(o.uid),g=load(v,f,uid)
  const issued=o.op==='use_item',item=issued?str(o.item):''
  const action=o.op==='forge'?str(o.action):!issued?o.op:item==='itm.calibrator'?'calibrate':item==='itm.engrave_pen'?'name':'rematerial'
  const remove:string[]=[],add:string[]=[]
  const result={p,f,remove,add,action}
  if((issued&&!tickets.includes(item))||(o.op==='forge'&&!['rematerial','inscribe','temper','calibrate','fuse'].includes(action))){
    need(p,'G5','请选择 1 种锻造五法或对应的现有工具',0,1) // gate:G5
    return result
  }
  if(!g||!base(r,g)){
    need(p,'G5','找不到该装备，请从背包选择 1 件未拆解的装备',0,1) // gate:G5
    return result
  }
  const s=ledger(v),a=actorData(v,r),lv=a.skills.metallurgy??0
  const smith=Math.max(lv,a.skills[g.slot==='armor'?'tailoring':'gunsmith']??0)
  const amount=(n:number)=>Math.ceil(n*(a.feats.includes('feat.thrift') ? .8:1))
  const site=[...r.depth.forgeSites].filter(([,x])=>(x.actions as string[]).includes(action)).map(([id])=>id)
  const destinations=site.map(key=>facilityLabels[key]??'工坊').join('或')
  if(site.length&&!(action==='appraise'&&s.where?.civic)&&!site.some(k=>sites(v,r).includes(k)))
    need(p,'G2','请前往'+destinations+(action==='appraise'?' 或任一文明聚落':''),here(v,r),destinations) // gate:G2
  if(v.combat?.active&&action!=='equip')need(p,'G3','战斗中不能加工装备，结束战斗后前往白炉工坊',1,0) // gate:G3
  const slots=quality(r,g).slots
  const before=display(r,g)
  const oldHolder=g.holder
  if(issued)p.cost.items={[item]:1}
  switch(action){
    case 'temper':{
      const n=g.temper
      if(n>=9){
        need(p,'G9','回火已到 +9，这是材质极限',n,9) // gate:G9
        return result
      }
      p.cost={ticks:2,li:Math.ceil(price(r,g)*(n+1)/10),items:{[ingot(g.material)]:amount(Math.ceil((n+1)/2))}}
      p.chance=Math.max(.35,Math.min(1,1-.08*Math.max(0,n-3)+.01*lv+(a.feats.includes('feat.keen_forge') ? .1:0)))
      g.temper++
      p.gain.push('成功回火 +'+n+'→+'+g.temper+'，失败装备不变'+(a.feats.includes('feat.temper_master')?'，失败仅耗一半锭':''))
      break
    }
    case 'rematerial':{
      const mat=r.depth.materials.get(str(o.material)) as Material|undefined
      if(!mat||(item==='itm.remat_common'&&!mat.common)){
        need(p,'G5','请选择 1 种券面对应的材质，如灰铁',0,1) // gate:G5
        break
      }
      p.cost.ticks=4
      if(!issued){
        p.cost.li=Math.round(200*(1-Math.min(.5,.05*lv)))
        p.cost.items={[ingot(mat.id)]:amount(g.slot==='armor'||r.weapons.get(g.base)?.hands===2?3:2)}
      }
      g.material=mat.id
      g.known.material=true
      delete g.calibrated
      p.gain.push('改用'+mat.name+'，保留铭文、品质、回火')
      break
    }
    case 'inscribe':
    case 'fuse':{
      let rune:Rune|undefined
      if(action==='fuse'){
        p.tier=2
        p.cost={li:500,ticks:8}
        const donor=load(v,f,str(o.donor))
        const index=donor?indexOf(donor,o.affix):-1
        const src=donor?.affixes[index]
        if(!donor||uid===donor.uid||!src){
          need(p,'G5','请从另 1 件供体装备中选择 1 条现存铭文',0,1) // gate:G5
          break
        }
        const power=Math.max(1,src.power-(quality(r,g).named?0:1))
        rune={...src,power}
        p.gain.push('消耗供体 '+display(r,donor).name+'，转入 '+display(r,donor).affixes[index]+(quality(r,g).named?'，等级保留':'，降 1 级（最低 1）'))
        remove.push(donor.uid)
      }else{
        const id=str(o.fragment),parts=/^frag\.(.+)\.([1-5])$/.exec(id)
        if(!parts){
          need(p,'G5','请选择 1 片现有铭片，例如断节铭片',0,1) // gate:G5
          break
        }
        p.cost={li:300,ticks:4,items:{[id]:1}}
        const power=Math.min(5,Number(parts[2]),1+Math.floor(smith/5))
        rune={id:'aff.'+parts[1],power,known:true}
        p.gain.push((family(r,rune.id)?.name??'铭文')+'将以 '+power+' 级刻入')
        if(o.replace!==undefined&&o.replace!=='')p.tier=2
      }
      const def=family(r,rune.id)
      if(!def||!fits(r,g,def))need(p,'G5','该铭族缺少对应部位，请选 1 件 '+(def?.slots.map(slotName).join('或')??'有效装备'),slotName(g.slot),'适配部位') // gate:G5
      if(o.replace!==undefined&&o.replace!==''){
        const i=indexOf(g,o.replace)
        if(!g.affixes[i])need(p,'G5','请选择 1 条已存在的铭文覆盖，序号从 0 开始',Number.isInteger(i)?i:'无效序号',g.affixes.length) // gate:G5
        else{
          p.gain.push('覆盖第 '+(i+1)+' 条 '+before.affixes[i])
          g.affixes[i]=rune
        }
      }else if(g.affixes.length>=slots)need(p,'G9','铭位 '+slots+'/'+slots+' 已满，请指定 1 条覆盖',slots,slots) // gate:G9
      else g.affixes.push(rune)
      break
    }
    case 'calibrate':
      p.cost.ticks=2
      p.cost.li=50+20*g.wear
      p.gain.push('磨损 '+g.wear+'→0'+(issued?'，抵消本材质命中惩罚':''))
      g.wear=0
      if(issued)g.calibrated=true
      break
    case 'name':
      if(g.quality==='master')g.quality='named'
      g.name=str(o.name)||g.name||'初火·'+base(r,g)?.name
      g.known.quality=true
      p.gain.push('刻名 '+g.name+'，铭位 '+slots+'→'+quality(r,g).slots)
      break
    case 'salvage_gear':{
      const best=[...g.affixes].sort((x,y)=>y.power-x.power)[0]
      add.push(ingot(g.material))
      if(best)add.push(fragment(best))
      remove.push(uid)
      p.gain.push('拆解 '+before.name+'，得 1 块材质锭'+(best?'及最高铭族铭片 1 枚（降 1 级）':''))
      break
    }
    case 'appraise':
      p.cost={li:Math.ceil(estimate(r,g)/100)+20,ticks:1}
      g.insight=100
      identify(g)
      p.gain.push('识度 '+before.insight+'→100，全显形')
      break
    case 'bless':
      p.cost={li:Math.ceil((600+price(r,g)*.05)*(s.pc?.faith?.primary==='deity.white_day' ? .5:1)),ticks:2}
      g.seal='blessed'
      g.sealKnown=true
      p.gain.push('施加圣铭，伤害或格挡 +1')
      break
    case 'cleanse':
      p.cost={li:300,ticks:2}
      if(g.seal==='tainted')g.seal='plain'
      g.sealKnown=true
      p.gain.push('洗去夜染，解除命中与夜蚀代价')
      break
    case 'equip':{
      const holder=o.holder===null||o.holder==='none'||o.action==='unequip'?null:str(o.holder)||'pc'
      if(holder&&!present(v,holder))need(p,'G5','请选择 1 位在册装备者或卸下',0,1) // gate:G5
      for(const other of Object.values(f.gear))if(holder&&other.holder===holder&&other.slot===g.slot)other.holder=null
      g.holder=holder
      if(holder)g.sealKnown=true
      p.gain.push((oldHolder?actorName(v,oldHolder):'背包')+'→'+(holder?actorName(v,holder):'背包')+(holder&&g.seal==='tainted'?'，夜染，命中 -1，每日夜蚀 +0.5':''))
      break
    }
    default:need(p,'G5','请选择 1 种有效操作，如回火',0,1) // gate:G5
  }
  if(!remove.includes(uid)){
    const who=actorData(v,r,g.holder??'pc'),st=gearStats(r,g,who.skills,who.attrs)
    p.gain.push(slotName(g.slot)+' '+(action==='appraise'?before.name:display(r,g).name)+'，命中 '+st.hit+
      '，伤害 '+st.dmg.join('–')+'，格挡 '+st.guard+'，铭文 '+((action==='appraise'?before:display(r,g)).affixes.join('、')||'无'))
  }
  resources(p,v,r)
  return result
}

export function forgePreview(v:V2State,r:WorldRegistry,o:WorldOp,c=context(v)){
  return decide(v,r,o,c).p
}
export const forgeModule:DepthModule<Forge>={
  key:'forge',ops:['forge','appraise','salvage_gear','bless','cleanse','equip','use_item'],
  accepts:o=>o.op==='use_item'?tickets.includes(str(o.item)):!['appraise','equip'].includes(o.op)||!!o.uid,
  empty,read,preview:forgePreview,register:r=>registerPack(r,data),
  resolve(v,r,o,ctx){
    const c=context(v,ctx),{p,f,action,add,remove}=decide(v,r,o,c),uid=str(o.uid)
    return commit(v,r,o,c,p,(s,meta)=>{
      meta.uid=uid
      meta.action=action
      if(p.chance!==undefined&&hash([c.seed,c.tick,c.rev,uid,'temper'].join('|'))>=p.chance){
        if(actorData(v,r).feats.includes('feat.temper_master')){
          for(const [id,n] of Object.entries(p.cost.items??{})){
            moveItem(s,id,Math.floor(n/2))
            p.cost.items![id]=Math.ceil(n/2)
          }
        }
        return slotName(f.gear[uid]!.slot)+' 回火未成，装备保持 +'+(f.gear[uid]!.temper-1)+'，无损伤'
      }
      const g=f.gear[uid]!
      if(action==='appraise')p.gain.push(display(r,g).name+' '+display(r,g).affixes.join('、'))
      const refs=weaponRefs(s)
      for(const id of remove){
        delete f.gear[id]
        const rows=s.pack?.weapons
        const index=refs.findIndex(x=>x.uid===id)
        if(index>=0)rows.splice(index,1)
      }
      for(const id of add)moveItem(s,id,1)
      const entry=refs.find(x=>x.uid===uid)?.entry
      if(entry&&f.gear[uid])entry.uid=uid
      s.forge=f
      meta.holder=g.holder
      meta.slot=g.slot
      meta.remove=remove
      if(o.op==='forge')meta.emit=[{k:'craft',actor:'pc',skill:'metallurgy',meta:{level:g.temper,uid}}]
      return p.gain.join('，')
    },'forge')
  },
  observe(v,r,signals,c){
    if(!v.forge||!signals.some(x=>['round','day','strike','shot'].includes(x.k)))return {state:v,hooks:[]}
    const f=read(v),hooks=[]
    const weather=ledger(v).time?.weather
    const unbreakable=((v.faith?.until as Numbers)?.unbreakable??0)>c.tick
    for(const x of signals){
      if((x.k==='strike'||x.k==='shot')&&!unbreakable){
        const g=x.uid?f.gear[x.uid]:Object.values(f.gear).find(a=>
          a.holder===x.actor&&a.slot==='weapon'&&(!x.weapon||x.weapon===a.base))
        if(g)g.wear+=1+(material(r,g)?.mods.wearExtra??0)
      }
      if(x.k==='day'&&x.day>f.lastDawn){
        for(const g of Object.values(f.gear))g.wear=Math.max(0,g.wear-(material(r,g)?.mods.dawnRepair??0))
        f.lastDawn=x.day
      }
      if(x.k==='round'){
        for(const actor of new Set(x.actors)){
          const equipped=x.holders[actor]??Object.keys(f.gear).filter(id=>f.gear[id]?.holder===actor)
          for(const uid of new Set(equipped)){
            const g=f.gear[uid]
            if(!g)continue
            if(!unbreakable&&v.combat?.round===1&&!weather?.indoor&&weather?.kind==='rain')
              g.wear+=material(r,g)?.mods.rainWear??0
            if(g.insight>=100)continue
            g.insight=Math.min(100,g.insight+10)
            if(g.insight===100){
              identify(g)
              const d=display(r,g)
              hooks.push(hook(c,'identify',uid+' 识度 100，'+d.name+' '+d.affixes.join('、')))
            }
          }
        }
      }
    }
    return {state:{...v,forge:f},hooks}
  },
  advance:v=>v,
  mods(v,r,id){
    const out:Numbers={}
    for(const g of Object.values((v.forge as Forge)?.gear??{}))if(g.holder===id)plus(out,gearStats(r,g).mods)
    return out
  },
  project(v,r){
    const f=read(v)
    return {pack:{gear:Object.values(f.gear).map(g=>display(r,g))}}
  },
  menu(v,r){
    const f=read(v),out:ReturnType<DepthModule['menu']>=[]
    const ids=new Set([...Object.keys(f.gear),...weaponRefs(v).map(x=>x.uid)])
    const uid=[...ids][0]
    if(!uid)return []
    const options=[...ids]
    function entry(label:string,o:WorldOp,fields:Record<string,string|string[]>={}){
      const op={uid,...o}
      out.push({label,op,fields:{uid:options,...fields},detail:detail(forgePreview(v,r,op),r)})
    }
    entry('装备或卸下',{op:'equip',holder:'pc'},{holder:['pc','none',...Object.keys(ledger(v).retinue?.members??{})]})
    for(const [op,label] of [['appraise','鉴定'],['salvage_gear','拆解'],['bless','圣铭'],['cleanse','净化']] as const)entry(label,{op})
    entry('改材',{op:'forge',action:'rematerial',material:'mat.grey_iron'},{material:[...r.depth.materials.keys()]})
    entry('刻铭',{op:'forge',action:'inscribe',fragment:'frag.joint.1'},{fragment:'铭片编号',replace:'覆盖序号（从 0 起，可留空）'})
    entry('回火',{op:'forge',action:'temper'})
    entry('校准',{op:'forge',action:'calibrate'})
    entry('合铸',{op:'forge',action:'fuse',donor:options[1]??'',affix:0},{donor:options,affix:'铭文序号',replace:'覆盖序号'})
    for(const item of tickets)if(count(v,item))entry(r.items.get(item)?.name??item,{op:'use_item',item},{material:[...r.depth.materials.keys()],name:'名号'})
    return out
  }
}
