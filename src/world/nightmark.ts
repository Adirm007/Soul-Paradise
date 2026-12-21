import { mergeContentPack, type V2State, type WorldRegistry, type Hook, type WorldOp } from './contracts.ts'
import type { DepthModule, DepthSignal } from './depth-types.ts'
import { actorData, here, commit, context, detail, hash, hook, ledger, need, plan, plus, resources, sites, str, type Numbers } from './growth.ts'
import data from '../../content/depth/nightmarks.json' with {type:'json'}

type Mark={id:string,name:string,good:string,bad:string,bonus:Numbers,penalty:Numbers}
type Offer={threshold:number,choices:string[]}
type Night={value:number,remainder:number,marks:string[],heir:boolean,thresholds:Numbers,offers:Offer[],crossed:number[],lastDay:number}
const empty=():Night=>({value:0,remainder:0,marks:[],heir:false,thresholds:{},offers:[],crossed:[],lastDay:-1})
const read=(v:V2State)=>Object.assign(empty(),structuredClone(v.nightmark as Night|undefined))
const mark=(r:WorldRegistry,id:string)=>r.depth.nightmarks.get(id) as Mark|undefined
export function markOffer(seed:string,E:number,have:readonly string[],r?:WorldRegistry){
  const ids=r?[...r.depth.nightmarks.keys()]:data.depth.nightmarks.map(x=>x.id)
  const order=(id:string)=>hash(seed+'|'+E+'|'+id)
  return ids.filter(id=>!have.includes(id)).sort((a,b)=>order(a)-order(b)).slice(0,2)
}
function describe(r:WorldRegistry,id:string){
  const row=mark(r,id)
  return row?row.name+'（'+row.good+'，'+row.bad+'）':'未知夜痕'
}
function shift(n:Night,r:WorldRegistry,amount:number,seed:string){
  const before=n.value,was=n.heir
  // 小数余量独立保存，逐段推进与长途一次推进一致。
  const raw=Math.max(0,Math.min(100,before+n.remainder+amount))
  n.value=Math.round((raw+1e-10)*10)/10
  n.remainder=Number((raw-n.value).toFixed(10))
  const changes=['夜蚀 '+before+'→'+n.value]
  for(const t of [20,40,60,80]){
    if(before>=t||n.value<t||n.crossed.includes(t))continue
    const choices=markOffer(seed,t,[...n.marks,...n.offers.flatMap(x=>x.choices)],r)
    n.offers.push({threshold:t,choices})
    n.crossed.push(t)
    changes.push('夜痕二选一 '+choices.map(id=>describe(r,id)).join(' / '))
  }
  n.heir=n.value>=100||(was&&n.value>=90)
  if(n.heir!==was)changes.push(n.heir?'成为夜嗣，诅咒理智损耗减半，城市态度 -2，每日监察压力 +1':'夜嗣身份解除，保留全部夜痕')
  return changes.join('，')
}
type Exposure = Extract<DepthSignal,{k:'exposure'}>
function delta(x:Exposure){
  return x.ticks*.02*(1+x.darkAge/5)*({lit:1,dark:3,anchored:.5})[x.lamp]*(x.deepened?2:1)
}
export function exposure(v:V2State,r:WorldRegistry,signal:Exposure,seed=context(v).seed):V2State{
  const n=read(v)
  shift(n,r,delta(signal),seed)
  return {...v,nightmark:n}
}
function decide(v:V2State,r:WorldRegistry,o:WorldOp,c=context(v)){
  const n=read(v),s=ledger(v),p=plan(),id=str(o.mark)
  if(o.op==='purge'){
    const city=c.city??''
    const event=(v.delve as {events?:Record<string,{start:number,end:number,effects:{purifyCost?:number}}>})?.events?.[city]
    const rate=event&&event.start<=c.tick&&c.tick<event.end?event.effects.purifyCost??1:1
    p.cost={li:Math.round(800*rate),ticks:8}
    if(!(city==='velk'&&s.where?.building==='velk.b.central_furnace'||city==='kalmor'&&sites(s,r).includes('workshop')))
      need(p,'G2','净化请到维尔克中央白炉或卡尔莫白炉工坊',here(v,r),'中央白炉或白炉工坊') // gate:G2
    p.gain.push(shift(n,r,-20,c.seed))
  }else if(o.op==='choose_mark'){
    const offer=n.offers.find(x=>x.choices.includes(id))
    if(!offer||!mark(r,id)){
      need(p,'G5','请从当前夜痕中选择 1 条 '+n.offers.flatMap(x=>x.choices).map(k=>mark(r,k)?.name).join('、'),0,1) // gate:G5
    }else{
      p.gain.push('候选 '+offer.choices.map(k=>describe(r,k)).join(' / '),'选择 '+describe(r,id))
      n.offers.splice(n.offers.indexOf(offer),1)
      n.marks.push(id)
      n.thresholds[id]=offer.threshold
      p.next='夜蚀低于 '+(offer.threshold-10)+' 后可在聚落免费剥离'
    }
  }else{
    const threshold=(n.thresholds[id]??20)-10
    if(!n.marks.includes(id))need(p,'G5','请选择身上已有的 1 条夜痕',0,1) // gate:G5
    if(!s.where?.civic)need(p,'G2','请前往任一文明聚落的休息处免费剥离，如旅舍',here(v,r),'文明聚落') // gate:G2
    if(n.value>=threshold)need(p,'G8','夜蚀须低于 '+threshold+'，还需降低 '+(n.value-threshold+.1).toFixed(1)+'，可在白炉净化',n.value,threshold-.1) // gate:G8
    n.marks=n.marks.filter(k=>k!==id)
    delete n.thresholds[id]
    p.gain.push('免费剥离 '+describe(r,id)+'，利弊一并消失')
  }
  if(v.combat?.active&&o.op!=='choose_mark')need(p,'G3','战斗结束后在文明聚落休息或前往白炉工坊',1,0) // gate:G3
  return {n,p:resources(p,v,r)}
}
function mods(v:V2State,r:WorldRegistry,id:string){
  if(id!=='pc')return {}
  const n=read(v),s=ledger(v)
  const out:Numbers=n.heir?{curseMul:.5,cityAttitude:-2,monitor:1}:{}
  const scale=actorData(v,r).feats.includes('feat.mark_tamer') ? .5:1
  for(const key of n.marks){
    const row=mark(r,key)
    if(row){plus(out,row.bonus);plus(out,row.penalty,scale)}
  }
  const hour=Number(s.time?.clock?.split(':')[0])
  if(hour===12&&s.where?.civic&&['clear','sunny'].includes(s.time?.weather?.kind??''))out.hit=out.noonHit??0
  if(['night','dark','pitch'].includes(s.time?.light??''))out.stamina=out.nightStamina??0
  return out
}
export const nightmarkModule:DepthModule<Night>={
  key:'nightmark',ops:['purge','choose_mark','shed_mark'],empty,read,mods,register:r=>mergeContentPack(r,data),
  preview:(v,r,o,c)=>decide(v,r,o,c).p,
  resolve(v,r,o,ctx){
    const c=context(v,ctx),{p,n}=decide(v,r,o,c)
    return commit(v,r,o,c,p,s=>{s.nightmark=n;return p.gain.join('，')},'nightmark')
  },
  observe(v,r,signals,c){
    const n=read(v),hooks:Hook[]=[]
    let s=ledger(v)
    for(const x of signals){
      let change=0
      if(x.k==='exposure')change=delta(x)
      if(x.k==='corrode')change=x.amount
      if(x.k==='slept'&&x.civic&&x.actors.includes('pc'))change=-1
      if(x.k==='ate'&&x.actor==='pc'&&(x.item==='vial.purge'||x.category==='purge'))change=-6-(x.q??0)
      if(x.k==='day'&&x.day>n.lastDay){
        n.lastDay=x.day
        const gear=(v.forge as {gear?:Record<string,{holder:string|null,seal:string}>})?.gear
        change=.5*Object.values(gear??{}).filter(g=>g.holder==='pc'&&g.seal==='tainted').length
        const cost=mods({...v,nightmark:n},r,'pc').quietCost??0
        if(cost&&s.where?.tags?.includes('quiet')&&s.pc?.sanity){
          s=ledger(structuredClone(s))
          s.pc.sanity.cur=Math.max(0,s.pc.sanity.cur-cost)
          hooks.push(hook(c,'nightmark','夜语 · 静室理智 -'+cost))
        }
        if(n.heir)hooks.push(hook(c,'heir','夜嗣第 '+x.day+' 日，监察局压力 +1',{monitorDelta:1,city:c.city}))
      }
      if(change){
        const was=n.value,text=shift(n,r,change,c.seed)
        if(n.value!==was)hooks.push(hook(c,'nightmark',text,{before:was,value:n.value,heir:n.heir}))
      }
    }
    return {state:{...s,nightmark:n},hooks}
  },
  advance:v=>v,
  project(v,r){
    const {value,marks,heir,offers,thresholds}=read(v)
    return {pc:{nightmark:{value,marks,heir,offers:offers.map(x=>({...x,detail:x.choices.map(id=>describe(r,id))})),
      removable:marks.filter(id=>value<(thresholds[id]??20)-10)}}}
  },
  menu(v,r){
    const n=read(v)
    return [{label:'白炉净化',op:{op:'purge'}},...n.offers.flatMap(x=>x.choices.map(id=>({label:'选择 '+mark(r,id)?.name,op:{op:'choose_mark',mark:id}}))),
      ...n.marks.map(id=>({label:'剥离 '+mark(r,id)?.name,op:{op:'shed_mark',mark:id}}))]
      .map(x=>({...x,detail:detail(decide(v,r,x.op).p,r)}))
  }
}
