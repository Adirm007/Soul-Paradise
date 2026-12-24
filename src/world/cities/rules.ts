import type { CityRuleDef, LightLevel, WorldOp, WorldRegistry } from '../contracts.ts'
import { block, clock, inWindow, invariant, minute, minuteOf, type Atlas, type Journal, type Ledger, type Visit } from './types.ts'

import { pointInRing } from '../space3d/polygon.ts'
import { translated } from '../space3d/connection.ts'

const scheduled=(rule:CityRuleDef,m:number)=>{
  const w=rule.params.window as number[]|undefined
  return !w||inWindow(m,w[0]!,w[1]!)
}
const slug=(id:string)=>id.split('.').at(-1)!
const list=(v:unknown)=>Array.isArray(v)?v as string[]:[]
const ruleAt=(r:CityRuleDef,v:Visit)=>(!r.params.district||r.params.district===v.district)
const until=(e:Record<string,number>,key:string,tick:number)=>(e[key]??0)>tick

export function conditions(city:Atlas,s:Ledger,visit:Visit,tick:number){
  const d=block(city,visit.district),m=minuteOf(city,tick),j=s.cities!
  const daylight=inWindow(m,minute(city.sky.dawn),minute(city.sky.dusk))
  const effects=j.effects,tags:string[]=[]
  const rules=city.cityRules??[]
  const pressure=(s.crises?.cities as Record<string,Record<string,unknown>>|undefined)?.[city.id]??{}
  const flags=list(pressure.flags),closed=list(pressure.closed)
  tags.push(...flags)
  const weather=s.time?.weather,local=slug(d.id),key=city.id+'.'
  const frontier=(s.frontier?.sites as Record<string,{daylight:boolean;civic:boolean}>|undefined)?.[city.id]
  let civic=frontier?.civic??d.civic
  const border=city.compiledV4?.layout.civilization
  if(visit.outside)civic=false
  else if(border?.length){
    const district=city.compiledV4!.districts[d.id]!.layout
    const at=visit.owner?district.lots.find(l=>l.owner===visit.owner)?.door?.outside??district.spawn.at:visit.at
    if(!pointInRing(translated(at,d.center),border)&&
      !(d.frontier&&flags.includes('east_homes')))civic=false
  }else{
    if(d.frontier&&visit.at.x>0&&!flags.includes('east_homes'))civic=false
    for(const r of rules)if(r.kind==='boundary_contrast'&&ruleAt(r,visit)){
      if((r.params.axis==='z'?visit.at.z:visit.at.x)>Number(r.params.limit))civic=false
    }
  }
  const hasCycle=civic&&(!frontier||frontier.daylight)
  if(!hasCycle)tags.push('eternal')
  if(frontier?.civic)tags.push('no_spawn','no_hunting')
  const active=hasCycle&&daylight
  let preset=active?city.lightingPreset??'noon':hasCycle?'cityNight':'eternalNight'
  let lit:LightLevel=!hasCycle?'pitch':visit.owner?'bright':active?'bright':'dim'
  if(d.ambientLight==='dark'&&!visit.owner&&civic)lit='dark'
  if(s.pack?.lamp.lit&&s.pack.lamp.oilTicks>0)lit='bright'
  let heatOn=true,cableRunning=true,tramRunning=true,visibility=60,beam=false,lighthouse=false
  const alarm=until(effects,key+'alarm',tick)
  if(alarm)tags.push('alarm')
  for(const r of rules){
    const p=r.params,at=ruleAt(r,visit),open=scheduled(r,m)
    switch(r.kind){
      case 'noon_beam':
        if(active&&open&&at&&(!visit.owner||visit.owner===p.building)){
          beam=true;preset=String(p.preset);lit='bright';tags.push('beam')
        }
        break
      case 'heating_ration':
        heatOn=!at||daylight||flags.includes('warm')||until(effects,key+'heat',tick)||
          until((s.faith?.heating??{}) as Record<string,number>,city.id,tick)
        if(!heatOn)tags.push('cold','heat_cut')
        break
      case 'cable_schedule':
        cableRunning=open&&!closed.includes('cable')&&!list(p.stop).some(e=>weather?.kind===e||s.where?.tags.includes(e))
        if(!cableRunning)tags.push('cable_closed')
        break
      case 'ash_visibility':
        visibility=Math.max(4,Math.round(Number(d.ambientLight==='dark'?p.smoke:p.clear)*(1-.5*Math.min(1,weather?.intensity??0))))
        if(!visit.owner&&lit==='bright')lit='dim'
        tags.push('ash')
        break
      case 'bounty':
        if(s.pc?.race===p.race&&!list(p.safe).includes(local)&&!flags.includes('asylum'))tags.push('wanted')
        break
      case 'dark_corner':
        if((visit.owner?list(p.rooms).includes(slug(visit.owner)):list(p.districts).includes(local))&&!s.pack?.lamp.lit){
          lit=visit.owner?'pitch':'dark';tags.push('shadow','dark_corner','corner_hidden')
        }
        break
      case 'lighthouse':
        lighthouse=!closed.includes('ship')
        tags.push('harbor',lighthouse?'beacon':'blackout')
        break
      case 'lighting_schedule':
        visibility=open?24:14
        if(civic&&open){preset=String(p.preset);tags.push('gaslight');if(!visit.owner&&d.level>=0)lit='bright'}
        break
      case 'bridge_tiers':
        if(d.span)tags.push('span_'+d.span)
        else if(d.level<0)tags.push('underbridge')
        break
      case 'canopy_transit':
        if(at)tags.push('winch_'+Number(p.distance))
        if(visit.via==='zipline')tags.push('zipline')
        break
      case 'sourceless':
        if(open&&civic){preset=String(p.preset);tags.push('sourceless')}
        break
      case 'tram': tramRunning=open&&!closed.includes('tram');break
      case 'narrative_style': if(civic&&!daylight)preset=String(p.nightPreset);break
      case 'taboo':
        if(until(effects,key+'curse',tick)){lit='dark';tags.push('curse')}
        if(!daylight&&local===p.borrow)tags.push('three_knocks')
        if(!daylight&&local===p.turn)tags.push('called_by_name')
        if(local===p.last&&!tramRunning)tags.push('ghost_tram')
        if(local===p.mirror&&m>=960&&m<1140)tags.push('smiling_mirror')
        break
    }
  }
  const site=city.buildings.find(b=>b.id===visit.owner)
  if(site?.facilities.includes('darkroom')&&!s.pack?.lamp.lit)lit='pitch'
  const privateRoom=s.facilities?.dark as {at:string;until:number}|undefined
  if(privateRoom&&privateRoom.at===visit.owner&&privateRoom.until>tick){
    lit=s.pack?.lamp.lit?'bright':'dark'
    tags.push('private_darkroom')
  }
  const blessings=(s.faith?.until??{}) as Record<string,number>
  if(until(blessings,'steady_light',tick)&&visit.owner||until(blessings,'drive_dark',tick)){
    lit='bright';tags.push('solar_miracle')
  }
  const ambush=tags.includes('wanted')&&!visit.owner
  if(until(effects,key+'bearing',tick)&&lighthouse)tags.push('charted')
  if(until(effects,key+'sun',tick))tags.push('sun_warmed')
  if(effects[key+'calibrated']!=null)tags.push('synchronized')
  const observed=ambush||lit==='bright'
  return {lit,civic,observed,tags,lightingPreset:preset,localMinuteOfDay:m,localClock:clock(m),
    heatOn,temperature:j.temperature,cableRunning,tramRunning,visibility,beam,lighthouse,alarm,
    patrol:ambush,bountyMultiplier:flags.includes('bounty')?2:1,
    light:!hasCycle?'eternal':active?(city.sky.dayLight??'day'):'night'}
}

export function advanceWeather(s:Ledger,reg:WorldRegistry,city:Atlas,v:Visit,j:Journal,tick:number){
  const rule=city.cityRules?.find(r=>r.kind==='heating_ration')
  if(rule){
    const resist=reg.races.get(s.pc?.race??'')?.mods.coldResist??0
    for(let t=j.tick;t<tick;t++){
      const warm=conditions(city,s,v,t).heatOn
      j.temperature=Math.max(0,Math.min(100,j.temperature+(warm?3:-Number(rule.params.loss)*(1-Math.min(1,resist)))))
      if(s.pc&&j.temperature<25)s.pc.stamina.cur=Math.max(0,s.pc.stamina.cur-1)
    }
  }else j.temperature=Math.min(100,j.temperature+Math.max(0,tick-j.tick))
}

export function ruleChoices(city:Atlas,v:Visit){
  return (city.cityRules??[]).filter(r=>ruleAt(r,v)&&(!r.params.building||r.params.building===v.owner||
    city.buildings.some(b=>b.id===r.params.building&&b.interior==='none')&&!v.owner))
    .flatMap(r=>{
      const p=r.params
      let choices:string[]=[]
      switch(r.kind){
        case 'referendum':choices=['支持迁居','保留猎场'];break
        case 'timber_dispute':choices=['扩大锯场','限伐'];break
        case 'taboo':
          choices=slug(v.district)===p.turn?['不回头','回头','应声']:slug(v.district)===p.borrow?['不借伞','借伞']:[]
          break
        case 'range':case 'sundial':case 'alarm':case 'heating_ration':case 'lighthouse':
        case 'noon_beam':case 'throat_chamber':case 'voyage_exchange':case 'toll':
          choices=[r.name];break
      }
      return choices.map(choice=>({label:choice,op:{op:'city',action:'rule',rule:r.id,choice}}))
    })
}

export function actRule(city:Atlas,s:Ledger,op:WorldOp){
  const j=s.cities!,v=j.visit!,tick=j.tick
  const r=city.cityRules?.find(x=>x.id===op.rule)
  const item=ruleChoices(city,v).find(a=>a.op.rule===op.rule&&(!op.choice||a.op.choice===op.choice))
  invariant(r&&item,'请在对应地点办理。')
  const c=conditions(city,s,v,tick),p=r.params,key=city.id+'.'
  const meta:Record<string,unknown>={rule:r.id,city:city.id}
  if(p.crisis)meta.crisis=key+'crisis.'+p.crisis
  let text=r.effect
  switch(r.kind){
    case 'noon_beam':
      invariant(c.beam,'直射光尚未到达这里。')
      j.temperature=Math.min(100,j.temperature+8);j.effects[key+'sun']=tick+2
      break
    case 'sundial':
      invariant(c.light!=='night','入夜后铜盘上没有日影。')
      j.effects[key+'calibrated']=tick;text='日影对准 '+c.localClock+'，记下当地与标准时的差值 '+city.clockOffsetMin+' 分钟。'
      break
    case 'referendum':case 'timber_dispute':
      invariant(j.decisions[r.id]!==item.label,'这份意见已登记。')
      meta.lean=['扩大锯场','支持迁居'].includes(item.label)?1:-1
      j.decisions[r.id]=item.label;text=item.label+'的意见已递交。'+text;break
    case 'heating_ration':
      invariant(s.pack&&s.pack.zhan>=100,'向公用锅炉补给需要一盏封盏。')
      s.pack.zhan-=100;j.effects[key+'heat']=Math.max(tick,j.effects[key+'heat']??0)+12
      text='补给一盏，底层支管续暖六小时。';break
    case 'alarm': j.effects[key+'alarm']=tick+Number(p.duration);break
    case 'taboo':
      if((c.tags.includes('three_knocks')||c.tags.includes('called_by_name'))&&!item.label.startsWith('不')){
        j.effects[key+'curse']=tick+Number(p.duration)
        if(s.pc)s.pc.sanity.cur=Math.max(0,s.pc.sanity.cur-4)
        text=item.label+'后灯光转暗，理智损失四点。'
      }else text='石灯还亮着，来声渐远。'
      break
    case 'range':{
      const gun=s.pack?.weapons.find(w=>w.loaded>0)
      invariant(gun&&s.pc,'需有装好弹的枪。')
      gun.loaded--;const skill=String(p.skill)
      const n=j.effects[key+'shots']=(j.effects[key+'shots']??0)+1
      if(Number.isInteger(Math.sqrt(n)))s.pc.skills[skill]=(s.pc.skills[skill]??0)+1
      text='打出第 '+n+' 发，靶纸散布半径约 '+Math.ceil(30/Math.sqrt(n))+' 厘米。';break
    }
    case 'throat_chamber':
      invariant(typeof op.words==='string'&&op.words.trim(),'请说出要见证的应诺。')
      j.decisions[r.id]=op.words;meta.deity=p.deity;text='证词已封入暗室，尚未举行祷告。';break
    case 'toll':
      invariant(s.pack&&s.pack.zhan>=Number(p.fee),'过井货税不足。')
      s.pack.zhan-=Number(p.fee);j.effects[key+'freight']=(j.effects[key+'freight']??0)+1;text='税关发给一张货车过井凭据。';break
    case 'lighthouse':
      invariant(c.lighthouse,'灯塔正处在断光中。')
      j.effects[key+'bearing']=tick+12;text='校准白炉透镜，六小时内可循海上方位光辨向。';break
    case 'voyage_exchange':{
      const rows=(s.transport?.voyages??[]) as {name:string;status:string;id:string}[]
      const open=rows.filter(a=>a.status==='open')
      j.decisions[r.id]=open.map(a=>a.id).join(',')||'closed'
      text=open.length?'可押航次为'+open.map(a=>a.name).join('、')+'。':'交易所目前没有开放航次。';break
    }
  }
  return {text,meta}
}
