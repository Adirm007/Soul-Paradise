import type { Hook, V2State, WorldOp, WorldRegistry } from './contracts.ts'
import type { DepthModule, DepthSignal } from './depth-types.ts'
import { actorData, skillName, commit, context, detail, hash, hook, ledger, moveItem, need, plan, plus,
  registerPack, resources, sites, str, type Numbers } from './growth.ts'
import data from '../../content/depth/recipes.json' with {type:'json'}

type Recipe={id:string,name:string,category:string,inputs:Numbers,op:'cook'|'brew',skills:string[],level:number,
  ticks:number,li?:number,variant?:Pick<Recipe,'id'|'name'|'category'|'inputs'>}
type Effect={category:string,q:number,sanity?:number,stamina?:number,ticks?:number,mods?:Numbers,heal?:number,
  pastry?:number,corrode?:number,throwable?:boolean,area?:'adjacent'|'square'|'cell',damage?:number,slow?:number,
  bleed?:number,light?:'dim',rounds?:number}
type Kitchen={pastry:Numbers,buffs:{actor:string,category:string,until:number,mods:Numbers}[],tick:number}
const empty=():Kitchen=>({pastry:{},buffs:[],tick:0})
const read=(v:V2State)=>Object.assign(empty(),structuredClone(v.cookery as Kitchen|undefined))
function recipes(r:WorldRegistry){
  return ([...r.depth.recipes.values()] as Recipe[]).flatMap(row=>row.variant?[row,{...row,...row.variant}]:[row])
}
const recipe=(r:WorldRegistry,id:string)=>recipes(r).find(x=>x.id===id)
const throwable=['fire','poison','light']
export function dishQuality(cooking:number,average:number,tools:number,roll:number|string,heart=false){
  const u=typeof roll==='string'?hash(roll):roll
  const random=cooking>=12?Number(u>=.5):u<1/3?-1:u<2/3?0:1
  return Math.min(5,Math.max(0,Math.floor((cooking+average*2+tools)/6)+random+Number(heart)))
}
export function vialEffect(r:WorldRegistry,vial:string,q=1):Effect{
  const category=recipe(r,vial)?.category??vial.replace(/^vial\./,'')
  const e:Effect={category,q}
  switch(category){
    case 'fire':return {...e,throwable:true,damage:6+q,area:'adjacent'}
    case 'poison':return {...e,throwable:true,slow:2,bleed:1,area:'square'}
    case 'light':return {...e,throwable:true,light:'dim',rounds:6,area:'cell'}
    case 'purge':return {...e,corrode:-6-q}
    case 'cold':return {...e,ticks:24,mods:{coldResist:2}}
    case 'heat':return {...e,ticks:24,mods:{heatResist:2}}
    default:return e
  }
}
// 战斗接线对作用格内每名敌人调用。命中先扣格挡，死者不会再被写入减速或流血。
export function vialHit<T extends {hp:number,guard?:number,slow?:number,bleed?:number}>(target:T,effect:Effect){
  const damage=Math.max(0,(effect.damage??0)-(target.guard??0))
  const next={...target,hp:Math.max(0,target.hp-damage)}
  if(next.hp>0){
    if(effect.slow)next.slow=Math.max(next.slow??0,effect.slow)
    if(effect.bleed)next.bleed=(next.bleed??0)+effect.bleed
  }
  return next
}
export function dishEffect(r:WorldRegistry,dish:string|{id?:string,item?:string,category?:string,q?:number},quality=1):Effect {
  const row=typeof dish==='string'?{id:dish}:dish
  const id=row.id??row.item??''
  const q=row.q??quality
  const category=row.category??recipe(r,id)?.category??id.replace(/^dish\./,'')
  const e:Effect={category,q}
  switch(category){
    case 'soup':return {...e,sanity:2+q}
    case 'roast':return {...e,stamina:q,ticks:12,mods:{stamina:Math.ceil(q/2)}}
    case 'pastry':return {...e,pastry:q}
    case 'cured':return {...e,ticks:24,mods:{darkRelief:.05*q}}
    case 'medicinal':return q>=3?{...e,heal:1}:{...e,mods:{bandage:q}}
    case 'liquor':return {...e,sanity:q,ticks:6,mods:{hit:-1}}
    default:return vialEffect(r,category,q)
  }
}
function describe(e:Effect){
  const text:Record<string,string>={soup:'理智 +'+e.sanity,roast:'体力 +'+e.stamina+'，上限 +'+e.mods?.stamina+'，持续 12 段',
    pastry:'下次睡醒学识、交际火候回复 +'+10*e.q+'%',cured:'24 段内永夜理智漂移 -'+5*e.q+'%，不会变质',
    medicinal:e.heal?'一处已处理伤口降一级':'绷带效果 +'+e.q,liquor:'理智 +'+e.q+'，6 段内命中 -1',
    fire:'命中格与相邻格伤害 '+e.damage+'，受格挡减免',poison:'3×3 内敌人减速 2 回合，流血 1',
    light:'照亮目标格 6 回合，破坏施法黑暗条件',purge:'夜蚀 '+e.corrode,cold:'御寒 +2，24 段',
    heat:'耐火 +2，24 段',salts:'蒸馏安神盐'}
  return text[e.category]??e.category
}
function tools(v:V2State,r:WorldRegistry){
  const s=ledger(v),w=s.where,at=sites(s,r)
  if(w?.building?.endsWith('.long_table')||at.includes('long_table'))return 3
  const homes=(s.housing?.homes as Record<string,{id:string,mods:string[]}>|undefined)
  if([...(s.assets?.homes??[]),...Object.values(homes??{})].some(x=>x.mods?.includes('mod.kitchen')&&
      (x.id===w?.building||r.properties.get(x.id)?.rooms.includes(w?.room??''))))return 2
  return at.includes('inn')?1:0
}
function decide(v:V2State,r:WorldRegistry,o:WorldOp,c=context(v)){
  const p=plan(),s=ledger(v),throwing=o.op==='throw_vial'
  let id=str(throwing?o.vial:o.recipe)
  // inputs 可指定食材批次，例如 {"prod.fish":{"q":4}}，品质取自实物。
  const inputs=o.inputs as Record<string,{q?:number}>|undefined
  let row=recipe(r,id)
  if(row?.variant&&Object.keys(row.variant.inputs).some(key=>inputs?.[key])){
    id=row.variant.id
    row=recipe(r,id)
  }
  const n=throwing?1:Math.max(1,Math.round(Number(o.n??1)))
  const a=actorData(v,r)
  const result={p,id,n,q:0,output:0,skill:'',row}
  if(!row||!(throwing?throwable.includes(row.category):row.op===o.op)){
    need(p,'G5','请选择 1 个有效配方或投掷瓶，如'+(throwing?'火油瓶':o.op==='brew'?'御寒剂':'栈桥鲜鱼汤'),0,1) // gate:G5
    return result
  }
  if(throwing){
    if(!v.combat?.active)need(p,'G8','需有 1 场进行中的战斗，请在战斗格选目标',0,1) // gate:G8
    const foes=v.combat?.foes as {id:string,cell:number,hp:number}[]|undefined
    const board=v.combat?.board as {id:number}[]|undefined
    if(o.target==null||((foes?.length||board?.length)&&!foes?.some(x=>x.id===o.target&&x.hp>0)&&!board?.some(x=>x.id===o.target)))
      need(p,'G5','请选择 1 名在场敌人或有效战斗格',0,1) // gate:G5
    result.q=typeof o.q==='number'?o.q:s.pack?.items?.find(x=>x.id===id)?.q??1
    p.batches={[id]:result.q}
    p.cost.items={[id]:1}
    p.gain.push(row.name+' 品质 '+result.q+'，'+describe(vialEffect(r,id,result.q)))
  }else{
    if(v.combat?.active)need(p,'G3','结束战斗后可在营火或旅舍开灶',1,0) // gate:G3
    if(!Number.isSafeInteger(n)){
      need(p,'G5','请填写可计数的份数，如 1 份','无效份数','整数') // gate:G5
      return result
    }
    if(o.n!==undefined&&Number(o.n)!==n)p.gain.push('份数已按 '+n+' 计')
    result.skill=row.skills.reduce((best,k)=>(a.skills[k]??0)>(a.skills[best]??0)?k:best)
    const level=a.skills[result.skill]??0
    const thrift=a.feats.includes('feat.thrift') ? .8:1
    result.output=n*(row.op==='brew'&&a.feats.includes('feat.alembic')?2:1)
    p.cost={li:n*(row.li??0),ticks:n*row.ticks,items:{}}
    let total=0,quantity=0
    for(const [key,amount] of Object.entries(row.inputs)){
      const required=Math.ceil(amount*n*thrift)
      p.cost.items![key]=required
      let remaining=required
      const q=inputs?.[key]?.q
      if(typeof q==='number')(p.batches??={})[key]=q
      for(const i of s.pack?.items??[])if(i.id===key&&remaining&&(q===undefined||(i.q??1)===q)){
        const use=Math.min(remaining,i.n)
        total+=use*(i.q??1)
        remaining-=use
      }
      total+=remaining*(q??1)
      quantity+=required
    }
    const avg=quantity?total/quantity:1,tier=tools(v,r),heart=row.op==='cook'&&a.feats.includes('feat.kitchen_heart')
    const quality=(roll:number|string)=>dishQuality(level,avg,tier,roll,heart)
    result.q=quality([c.seed,c.rev,c.tick,id].join('|'))
    p.gain.push(row.name+' ×'+result.output+'，食材均质 '+avg.toFixed(2)+'，器具 '+tier+' 档，品质 '+quality(0)+'–'+quality(.99)+
      (level>=12?'（平、佳各半）':'（低、平、佳各三分之一）')+'，'+skillName(r,result.skill)+' 基础熟练 +'+n*(8+2*row.level))
    p.next=describe(dishEffect(r,id,quality(0)))+' 至 '+describe(dishEffect(r,id,quality(.99)))
  }
  resources(p,v,r)
  return result
}
export const cookeryModule:DepthModule<Kitchen>={
  key:'cookery',ops:['cook','brew','throw_vial'],empty,read,register:r=>registerPack(r,data),
  preview:(v,r,o,c)=>decide(v,r,o,c).p,
  resolve(v,r,o,ctx){
    const c=context(v,ctx),{p,id,n,q,output,skill,row}=decide(v,r,o,c)
    return commit(v,r,o,c,p,(s,meta)=>{
      if(o.op==='throw_vial'){
        meta.target=o.target
        meta.vial=id
        meta.vialEffect=vialEffect(r,id,q)
        return p.gain.join('，')
      }
      moveItem(s,id,output,q)
      meta.emit=[{k:'craft',actor:'pc',amount:n,skill,meta:{item:id,q,n:output,category:row!.category,level:row!.level}} satisfies DepthSignal]
      return p.gain.join('，')+'，实际品质 '+q+'，'+describe(dishEffect(r,id,q))
    },o.op)
  },
  observe(v,r,signals,c){
    const k=read(v),hooks:Hook[]=[]
    let s=ledger(v)
    for(const x of signals){
      if(x.k==='slept')for(const id of x.actors)delete k.pastry[id]
      if(x.k!=='ate'||(!recipe(r,x.item)&&!x.category))continue
      const e=dishEffect(r,x),actor=x.actor
      const meta:Record<string,unknown>={actor,item:x.item,q:e.q}
      if(e.pastry!==undefined)k.pastry[actor]=e.pastry
      if(e.mods&&e.ticks){
        k.buffs=k.buffs.filter(b=>b.actor!==actor||b.category!==e.category)
        k.buffs.push({actor,category:e.category,until:c.tick+e.ticks,mods:e.mods})
      }
      if(e.category==='medicinal'){
        const index=s.pc?.wounds?.findIndex(w=>w.treated)??-1
        if(e.heal&&index>=0)meta.treatedWound={actor,index,delta:-1}
        else meta.bandage=e.q
      }
      const diffs:string[]=[]
      if(actor==='pc'&&(e.sanity||e.stamina)){
        if(s===v)s=ledger(structuredClone(v))
        const {sanity,stamina}=s.pc
        if(e.sanity){
          const cold=e.category==='soup'&&(v.nightmark as {marks?:string[]})?.marks?.includes('nm.cold_vein')
          const loss=cold?(actorData(v,r).feats.includes('feat.mark_tamer') ? .25:.5):0
          const old=sanity.cur
          sanity.cur=Math.min(sanity.cap,old+e.sanity*(1-loss))
          diffs.push('理智 '+old+'→'+sanity.cur)
        }
        if(e.stamina){
          const old=stamina.cur
          stamina.cur=Math.min(stamina.max+(e.mods?.stamina??0),old+e.stamina)
          diffs.push('体力 '+old+'→'+stamina.cur)
        }
      }else if(actor!=='pc')meta.meal=e
      hooks.push(hook(c,'meal_effect',[actor,describe(e),...diffs].join('，'),meta))
    }
    k.tick=c.tick
    return {state:{...s,cookery:k},hooks}
  },
  advance(v,r,tick){
    const k=read(v)
    k.tick=tick
    k.buffs=k.buffs.filter(b=>b.until>tick)
    return {...v,cookery:k}
  },
  mods(v,r,id){
    const k=read(v),out:Numbers={}
    for(const b of k.buffs)if(b.actor===id&&b.until>k.tick)plus(out,b.mods)
    return out
  },
  project(v){
    const k=read(v)
    return {pc:{meals:k.buffs.filter(x=>x.actor==='pc'),pastry:k.pastry.pc??0}}
  },
  menu(v,r){
    const entries:{label:string,op:WorldOp,fields:Record<string,string>}[]=[]
    for(const x of recipes(r)){
      if(v.combat?.active){
        if(throwable.includes(x.category))entries.push({label:'投掷 '+x.name,op:{op:'throw_vial',vial:x.id},fields:{target:'目标格或敌人'}})
      }else entries.push({label:x.name,op:{op:x.op,recipe:x.id,n:1},fields:{n:'份数'}})
    }
    return entries.map(x=>({...x,detail:detail(decide(v,r,x.op).p,r)}))
  }
}
