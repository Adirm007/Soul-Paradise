import { residentArt } from '../appearance.ts'
import { randomFrom } from '../../furniture.ts'
import type { WorldRegistry, StatData } from '../contracts.ts'
import type { Atlas, Ledger } from './types.ts'
import type { Housing } from '../estate.ts'
import { foot, minuteOf, owner, wrap } from './types.ts'
import { cityInterior, roomFoot } from '../interior.ts'

const names:Record<string,string[]> = {
  continental:['伊莱 安娜 雷米 塞西尔 罗莎 戴维 莫妮卡 雷蒙 贝拉 路易斯 艾丽 莉娜 皮埃尔 马修 艾达 里奥 黛西 艾伦 维拉 约瑟 诺拉 塞缪尔 芙洛 海伦 奥托 伊莎 米娅 凯恩 瑞秋 戈登',
    '霍尔 格林 哈斯 金 费舍尔 布朗 福克斯 林德 斯通 库克 贝克 波特 怀特 韦伯 里德 沃尔夫 诺曼 马丁 海斯 加西亚 艾文 洛克 维斯特 赫尔曼'],
  island:['千里 雪乃 凛 太一 莲 直人 明里 椿 诚 恵 美咲 纯 纱月 大辅 望 葵 悠人 真昼 纱织 夕子 夏树 律 清司 文代 晴香',
    '小川 三浦 高桥 森川 松井 宫泽 藤原 星野 佐藤 远藤 神崎 秋山 北原 石田 铃木 水野 日向 西村 岩崎 中岛 河野']
}
const trades:Record<string,string[]> = {
  meal:['面包师','酒馆侍者','糕点师'],inn:['理货员','女侍','保管员'],school:['学者','抄写员','学童'],
  jobboard:['猎人','冒险者','巡路人'],temple:['神官','修女','牧师'],notary:['账房','保管员','护卫'],
  hospital:['医生','药剂师'],sanatorium:['医生','草药师'],station:['测绘员','搬运工','守卫'],dock:['水手','渔夫','船夫'],
  theater:['乐师','琴师'],post:['邮差','送信人'],casino:['账房','侍者','商人'],shop_arms:['铁匠','猎手'],
  shop_lamps:['管灯人','店员'],shop_tailor:['织补工','裁缝'],shop_herbs:['药剂师','花商'],workshop:['锻工','维修工','工匠'],
  blackmarket:['商贩','向导'],darkroom:['法师','占星师'],lift:['矿工','维修工'],cable:['工匠','守卫'],
  library:['图书管理员','学者'],detective:['斥候','向导'],prosthetics:['修理匠','医生']
}
type Shift={start:number;task:string;district:string;building:string|null}
export type Citizen=StatData['present'][number]&{lineage:string|null;art:string;deity:string|null;schedule:Shift[]}
export function cityResidents(city:Atlas,reg:WorldRegistry):Citizen[]{
  const roll=randomFrom('citizens/'+city.id)
  const pick=<T>(pool:T[])=>pool[roll(pool.length)]!
  const {named,races,lineages,deities}=city.population
  const style=city.population.names??'continental'
  const [given,family]=(names[style]??names.continental!).map(s=>s.split(' '))
  const surnames=family!,first=given!
  const jobs=city.buildings.filter(b=>!b.retired&&b.facilities.length)
  const byService=(...k:string[])=>jobs.filter(j=>k.some(x=>j.facilities.includes(x)))
  const temples=byService('temple'),meals=byService('meal','canteen')
  const weights=Object.entries(races).filter(([,w])=>Number(w)>0),total=weights.reduce((n,[,w])=>n+w!,0)
  const offset=roll(first.length*surnames.length)
  return Array.from({length:named},(_,i)=>{
    const id='npc.r.'+city.id+'.'+String(i+1).padStart(4,'0')
    const serial=offset+i*17
    const parts=[first[serial%first.length]!,surnames[Math.floor(serial/first.length)%surnames.length]!]
    const name=style==='island'?parts.reverse().join(''):parts.join('·')
    let share=(i+.5)*total/named
    const race=weights.find(([,w])=>(share-=w!)<0)?.[0]??weights[0]?.[0]??'local'
    const def=reg.races.get(race)
    const lines=def?.lineages?.map(l=>l.id)??[]
    const local=lines.filter(x=>lineages?.some(y=>x===y||x.endsWith('.'+y)))
    const lineage=lines.length?pick(local.length?local:lines):null
    const job=jobs[i%jobs.length]
    const role=pick(trades[job?.facilities[0]??'']??['店员','搬运工','商人','卫队长','矿工','学童','老太太'])
    const districtCount=city.districts.length
    // 每个街区配两班常驻街面巡行/办事居民（白班与错峰夜班），让全城各街区随时都有可交谈的在场者。
    const streetBeat=districtCount>0 && i<districtCount*2
    const home=streetBeat?city.districts[i%districtCount]!:pick(city.districts)
    const duty=streetBeat?home.id:job?.district??home.id
    const workplace=streetBeat?null:job?.id??null
    const shift=streetBeat?(i>=districtCount?720:0):roll(5)*30+(Math.floor(i/Math.max(1,jobs.length))%3===2?720:0)
    const schedule:Shift[]=[]
    const add=(m:number,task:string,district:string,building:string|null=null)=>
      schedule.push({start:wrap(m+shift,1440),task,district,building})
    const eat=(hour:number)=>{const cafe=meals.length?pick(meals):undefined;add(hour*60,'吃饭',cafe?.district??home.id,cafe?.id)}
    const shrine=temples.length?pick(temples):undefined
    if(streetBeat){
      add(330,'吃饭',meals.length?pick(meals).district:home.id,meals.length?pick(meals).id:null)
      add(360,'礼拜',shrine?.district??home.id,shrine?.id??null)
      add(390,'工作',duty,null);add(690,'吃饭',meals.length?pick(meals).district:home.id,meals.length?pick(meals).id:null)
      add(720,'工作',duty,null);add(1050,'散步',home.id,null);add(1290,'睡觉',home.id,null)
    }else{
      eat(6);add(405,'礼拜',shrine?.district??home.id,shrine?.id)
      add(435,'上工途中',duty);add(480,'工作',duty,workplace)
      eat(12);add(765,'工作',duty,workplace);add(1035,'收工',duty);eat(18);add(1140,'散步',home.id);add(1290,'睡觉',home.id)
    }
    schedule.sort((a,b)=>a.start-b.start)
    return {id,name,race,lineage,role,art:residentArt(id,role),schedule,attitude:streetBeat?roll(6):roll(11)-5,
      expression:'neutral',talkable:true,secretTag:null,deity:deities?.length?pick(deities):null}
  })
}
export function presentAt(city:Atlas,reg:WorldRegistry,s:Ledger){
  const time=minuteOf(city,s.cities?.tick??0),visit=s.cities?.visit
  const alarm=(s.cities?.effects[city.id+'.alarm']??0)>(s.cities?.tick??0)
  const lost=new Set((s.transport?.lostResidents as string[]|undefined)??[])
  const homes=(s.housing as Housing|undefined)?.homes??{}
  const party=new Set(((s.party as StatData['party']|undefined)??[]).map(p=>p.id))
  const guests=new Set(Object.values(homes).flatMap(h=>h.guests))
  const people=cityResidents(city,reg).flatMap(c=>{
    if(lost.has(c.id)||party.has(c.id)||guests.has(c.id))return []
    const shift=alarm?c.schedule.find(a=>a.task==='睡觉')!:c.schedule.findLast(a=>a.start<=time)??c.schedule.at(-1)!
    if(shift.district!==visit?.district||shift.building!==(visit.owner??null)||shift.task==='睡觉')return []
    const {schedule,...profile}=c
    return [{...profile,task:shift.task}]
  })
  const home=homes[visit?.owner??'']
  const visitors:StatData['present']=[...home?.visitors??[]]
  if(home?.tenant){
    const {id,name,race}=home.tenant
    visitors.push({id,name,race,role:'租客',attitude:0,expression:'neutral',talkable:true,secretTag:null})
  }
  for(const visitor of visitors)if(!party.has(visitor.id)&&!lost.has(visitor.id)){
    people.push({...visitor,art:residentArt(visitor.id,visitor.role),lineage:null,deity:null,task:'居住'})
  }
  // 室内先留出门、梯口与办理位置。按门牌确定站位顺序，优先让不同深度的人错开。
  const d=city.districts.find(d=>d.id===visit?.district)
  const place=owner(city,visit?.owner)
  const spots:ReturnType<typeof foot>[]=[]
  if(place&&people.length){
    const room=cityInterior(place),floor=room.surfaces[0]!
    const reserved=[room.door,...room.zones.map(z=>z.front),...room.slots.map(p=>p.front),
      ...room.stairs.flatMap(l=>[l.path[0]!,l.path.at(-1)!])]
    const roll=randomFrom('gather/'+place.id)
    const points:{p:ReturnType<typeof foot>;order:number}[]=[]
    for(let x=floor.x0+1;x<floor.x1;x++)for(let z=floor.z0+1;z<=floor.z1;z++){
      const p=foot(x,0,z)
      if(!x||!roomFoot(room,p)||reserved.some(q=>!q.y&&q.x===x&&q.z===z))continue
      points.push({p,order:roll(1000)+(z===floor.z1||z<=floor.z0+3?1200:0)})
    }
    points.sort((a,b)=>a.order-b.order)
    for(const spacing of [2.4,1.48,.97]){
      for(const {p} of points){
        if(spots.length>=people.length)break
        if(spots.some(q=>Math.hypot(p.x-q.x,(p.z-q.z)*.67)<spacing))continue
        spots.push(p)
      }
    }
    // 小开间可能有排队的人，使用尚未分配的合法点，再按半格间隔加密。
    for(const {p} of points)if(!spots.includes(p))spots.push(p)
    if(spots.length<people.length)for(const {p} of points){
      const q=foot(p.x+.45,0,p.z-.45)
      if(roomFoot(room,q))spots.push(q)
    }
  }
  const at=(i:number)=>spots[i%spots.length]??foot((i%20)*1.5-14,0,d?.neck?1.4:Math.floor(i/20)*1.2+2)
  return people.map((person,i)=>({...person,at:at(i)}))
}
