import { matchesOrigin, publicRole, residentArt, specialities, type ResidentArt } from '../appearance.ts'
import { randomFrom } from '../../furniture.ts'
import type { WorldRegistry, StatData } from '../contracts.ts'
import type { Atlas, Block, Ledger, Owner } from './types.ts'
import type { Housing } from '../estate.ts'
import { foot, minuteOf, owner, wrap } from './types.ts'
import { cityInterior, roomSlab, roomStandingMargin } from '../interior.ts'
import { distance } from '../space3d/connection.ts'
import { bounds2, contains, boundaryDistance } from '../space3d/polygon.ts'
import { cityFronts } from '../doors.ts'
import { streetSteps, type TownAtlas } from '../town-layout.ts'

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
// 两班巡街原本按编号排在最前面，种族权重又按连续编号分段，几乎只看得到人类。
// 在原班表上调班。保留每个人的编号、姓名、种族、血统和信仰，街区和室内岗位总数不变。
const streetTrades:Record<string,ResidentArt[]>={
  alden:['courier','priest','miller','baker','knight','captain','shepherd','merchant'],
  ashport:['sailor','porter','fisher','ferryman','merchant','surveyor','tinker','server'],
  velk:['hunter','ranger','shepherd','falconer','apothecary','porter','baker','miner'],
  kalmor:['smith','tinker','lamplighter','clerk','miner','surveyor','captain','custodian'],
  sylvane:['florist','ranger','scholar','apothecary','witch','falconer','hunter','tailor'],
  blackwell:['scholar','bard','tailor','knight','clerk','custodian','witch','server'],
  mornhall:['miner','porter','smith','tinker','lamplighter','captain','surveyor','merchant'],
  yoimi:['tailor','priest','courier','ferryman','florist','fisher','bard','server']
}
const neighbors:ResidentArt[]=['granny','child','adventurer','merchant','courier','lamplighter']
function cultureOf(city:TownAtlas,reg:WorldRegistry){
  if(!city.generated)return city.id
  return city.cultureCityId??[...reg.cities.values()].find(c=>!(c as Atlas).generated&&
    (c as Atlas).architectureStyle===city.architectureStyle)?.id??city.id
}
function dressCity(city:Atlas,reg:WorldRegistry,people:Citizen[]){
  const culture=cultureOf(city,reg)
  const local=specialities.filter(job=>job.culture===culture)
  const roll=randomFrom('outfits/'+city.id)
  const count=city.districts.length
  const posts=people.map(c=>c.schedule.find(shift=>shift.task==='工作')!)
  const services=new Map(city.buildings.filter(b=>!b.retired).map(b=>[b.id,b.facilities]))
  const districtServices=new Map(city.districts.map(d=>[d.id,new Set(city.buildings
    .filter(b=>b.district===d.id&&!b.retired).flatMap(b=>b.facilities))]))
  const roster=people.slice()
  const assigned=new Map<number,ResidentArt>()
  // 两班分别选本地专业人员。优先安排去本行的街区；小聚落没有专门门面时仍可巡街。
  for(let shift=0;shift<2;shift++){
    for(const job of local){
      const slots=posts.flatMap((post,i)=>i>=count*shift&&i<count*(shift+1)&&!assigned.has(i)?[i]:[])
      const available=roster.flatMap((p,i)=>!assigned.has(i)&&matchesOrigin(job,p)?[i]:[])
      if(!slots.length||!available.length)continue
      const near=slots.filter(i=>job.services.some(service=>districtServices.get(posts[i]!.district)?.has(service)))
      const options=near.length?near:slots
      const post=options[roll(options.length)]!,worker=available[roll(available.length)]!
      const prior=roster[post]!
      roster[post]=roster[worker]!
      roster[worker]=prior
      assigned.set(post,job.art)
    }
  }
  const uniforms=[...new Set([...(streetTrades[culture]??[]),...neighbors])]
  const onStreet=new Set<ResidentArt>()
  const duties=people.map(({schedule,role})=>({schedule,role}))
  const worn=new Map<string,Set<string>>()
  roster.forEach((person,index)=>{
    const {building,district}=posts[index]!
    const key=building??district
    const used=worn.get(key)??new Set<string>()
    const origin={culture,race:person.race,lineage:person.lineage}
    let art=assigned.get(index)
    if(!art&&building){
      const servicesHere=services.get(building)??[]
      const specialist=local.find(job=>matchesOrigin(job,person)&&!used.has(job.art)&&
        job.services.some(service=>servicesHere.includes(service)))
      art=specialist?.art
    }
    if(!art&&!building){
      // 先让本地常见职业轮流露面，同街区的两班也尽量错开。
      const options=uniforms.filter(a=>!used.has(a))
      const fresh=options.filter(a=>!onStreet.has(a))
      const pool=fresh.length?fresh:options
      if(pool.length){
        art=pool[roll(pool.length)]!
        onStreet.add(art)
      }
    }
    const duty=duties[index]!
    person.schedule=duty.schedule
    person.role=art?publicRole(art):duty.role
    person.art=art??residentArt(person.id,person.role,undefined,used,origin)
    used.add(person.art)
    worn.set(key,used)
  })
}

// 姓名只由城名与册上序号决定。报纸、失联册和菜单凭编号也能查到同一个人。
function register(city:Pick<Atlas,'id'|'population'>){
  const roll=randomFrom('citizens/'+city.id),style=city.population.names??'continental'
  const [given,family]=(names[style]??names.continental!).map(s=>s.split(' '))
  const surnames=family!,first=given!,offset=roll(first.length*surnames.length)
  return {roll,name(i:number){
    const serial=offset+i*17
    const parts=[first[serial%first.length]!,surnames[Math.floor(serial/first.length)%surnames.length]!]
    return style==='island'?parts.reverse().join(''):parts.join('·')
  }}
}
export function residentName(city:Pick<Atlas,'id'|'population'>,id:string){
  const row=/^npc\.r\.(.+)\.(\d+)$/.exec(id)
  return row?.[1]===city.id?register(city).name(Number(row[2])-1):undefined
}

export function cityResidents(city:Atlas,reg:WorldRegistry):Citizen[]{
  const {roll,name:nameOf}=register(city)
  const pick=<T>(pool:T[])=>pool[roll(pool.length)]!
  const {named,races,lineages,deities}=city.population
  const jobs=city.buildings.filter(b=>!b.retired&&b.facilities.length)
  const byService=(...k:string[])=>jobs.filter(j=>k.some(x=>j.facilities.includes(x)))
  const temples=byService('temple'),meals=byService('meal','canteen')
  const weights=Object.entries(races).filter(([,w])=>Number(w)>0),total=weights.reduce((n,[,w])=>n+w!,0)
  const people:Citizen[]=Array.from({length:named},(_,i)=>{
    const id='npc.r.'+city.id+'.'+String(i+1).padStart(4,'0')
    const name=nameOf(i)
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
    return {id,name,race,lineage,role,art:'',schedule,attitude:streetBeat?roll(6):roll(11)-5,
      expression:'neutral',talkable:true,secretTag:null,deity:deities?.length?pick(deities):null}
  })
  dressCity(city,reg,people)
  return people
}
type Spot=ReturnType<typeof foot>

// 只缓存静态候选位。排班、租客和主角避让仍由当前账本决定。
const standing=new WeakMap<ReturnType<typeof cityInterior>,Spot[]>()
function roomCandidates(place:Owner,room:ReturnType<typeof cityInterior>){
  const cached=standing.get(room)
  if(cached)return cached
  const fronts=[...room.zones,...room.slots].map(p=>p.front)
  const stairs=room.stairs.flatMap(l=>[l.path[0]!,l.path.at(-1)!])
  const roll=randomFrom('gather/'+place.id),margin=roomStandingMargin(place)
  const {slabs}=room.planV4
  const choices:{p:Spot;order:number}[]=[]
  for(const slab of slabs){
    if(slab.kind==='landing')continue
    const {y,outline,holes}=slab,{x0,x1,z0,z1}=bounds2(outline)
    const overhead=slabs.filter(s=>s.y>y&&s.y-y<room.clearance)
    for(let x=Math.ceil((x0+margin)*2)/2;x<=x1-margin;x+=.5)
      for(let z=Math.ceil((z0+margin)*2)/2;z<=z1-margin;z+=.5){
        const p=foot(x,y,z)
        // 不把外接框当楼面，也不让低台、悬挑楼板和梯口下方同时站人。
        if(!contains(p,outline,holes)||boundaryDistance(p,outline)<margin||
          holes.some(h=>boundaryDistance(p,h)<margin)||overhead.some(s=>contains(p,s.outline,s.holes)))continue
        if(stairs.some(q=>q.y===y&&Math.abs(x-q.x)<=1&&Math.abs(z-q.z)<=1))continue
        if(fronts.some(q=>q.y===y&&Math.hypot(x-q.x,z-q.z)<.7))continue
        // 门厅沿实际门向布置。保留两边门柱、内侧转身位和通向整格路网的落脚点。
        if(room.corridors.some(c=>c.y===y&&x>=c.x0-margin&&x<=c.x1+margin&&z>=c.z0-margin&&z<=c.z1+margin))continue
        if(!roomSlab(room,p,margin))continue
        // 靠板边的半格可能向外舍入，朝内侧的整格仍可通行。
        if(![Math.floor(x),Math.ceil(x)].some(u=>[Math.floor(z),Math.ceil(z)].some(v=>
          roomSlab(room,foot(u,y,v)))))continue
        const tier=y===room.door.y?0:Math.abs(y-room.door.y)<2.35?1:2
        const half=Number(!Number.isInteger(x)||!Number.isInteger(z))
        choices.push({p,order:roll(1000)+tier*2000+half*1000})
      }
  }
  const ordered=choices.sort((a,b)=>a.order-b.order).map(c=>c.p)
  standing.set(room,ordered)
  return ordered
}

function roomSpots(place:Owner,count:number){
  const room=cityInterior(place),choices=roomCandidates(place,room)
  const spots:Spot[]=[]
  // 先分散在门厅与可见错层，拥挤时才用半格和远层；楼上楼下的同投影互不挤占。
  for(const gap of [2.1,1.35,.97,.7,.5])for(const p of choices){
    if(spots.some(q=>Math.abs(p.y-q.y)<room.clearance&&Math.hypot(p.x-q.x,p.z-q.z)<gap))continue
    spots.push(p)
    if(spots.length===count)return spots
  }
  return spots
}

function streetSpots(city:Atlas,d:Block,count:number,at:Spot){
  const space=city.compiledV4?.districts[d.id]
  if(space){
    const {lots,gates,connections,surfaces}=space.layout
    const here=space.nav.nodes.reduce((a,b)=>distance(a.at,at)<=distance(b.at,at)?a:b)
    const stairs=connections.flatMap(c=>[c.from.at,c.to.at])
    const roads=city.compiledV4!.roads.flatMap(c=>[c.from,c.to]).filter(e=>surfaces.some(s=>s.id===e.surface))
      .map(({at:p})=>foot(p.x-d.center.x,p.y-d.center.y,p.z-d.center.z))
    const portals=[...stairs,...roads,...gates.map(g=>g.at)]
    const doors=lots.flatMap(l=>[...(l.door?[l.door.outside]:[]),...(l.extraDoors??[]).map(e=>e.outside)])
    const work=lots.flatMap(l=>(l.workface??[]).map(w=>w.front))
    const roll=randomFrom('street/'+d.id+'/'+here.layer)
    const choices=space.nav.nodes.filter(n=>n.layer===here.layer&&surfaces.some(s=>s.id===n.surface)&&
      !space.occupied(n.at,.4,n.layer)&&!portals.some(p=>distance(p,n.at)<1.5)&&
      !doors.some(p=>distance(p,n.at)<1.2)&&!work.some(p=>distance(p,n.at)<.9))
      .map(n=>({p:n.at,order:roll(1000)+(here.surface===n.surface?0:200)})).sort((a,b)=>a.order-b.order)
    const spots:Spot[]=[]
    for(const gap of [2.8,1.5,.75])for(const {p} of choices){
      if(spots.length>=count)return spots
      if(spots.every(q=>distance(p,q)>=gap))spots.push(p)
    }
    return spots
  }
  const {doors,infill}=cityFronts(city,d)
  const fronts=doors.map(b=>b.door?.outside??b.at)
  const solids=[...doors,...infill].map(b=>b.solid)
  const flights=streetSteps(d).map(({path,width})=>{
    const a=path[0]!,b=path.at(-1)!
    return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,halfX:Math.abs(a.x-b.x)/2||width/2,halfZ:Math.abs(a.z-b.z)/2||width/2}
  })
  const roll=randomFrom('street/'+d.id)
  const banks:Spot[][]=[[],[]]
  const end=Math.min(24,Math.floor(d.width/2)-1)
  // 沿两侧路肩分散，保留十字街心、门前通道和台阶。窄桥只在足够宽的桥面或桥头候选。
  for(let x=-end;x<=end;x++){
    if(Math.abs(x)<5)continue
    for(const z of [-4,-3,3,4]){
      if(Math.abs(z)>d.depth/2-1||d.neck&&Math.abs(x)<=d.neck.halfLength&&Math.abs(z)>d.neck.halfWidth-.5)continue
      if(fronts.some(p=>Math.abs(x-p.x)<1.5&&Math.abs(z-p.z)<=3))continue
      if(solids.some(b=>b&&Math.abs(x-b.x)<b.width/2+.5&&Math.abs(z-b.z)<b.depth/2+.5))continue
      if(flights.some(f=>Math.abs(x-f.x)<=f.halfX+.5&&Math.abs(z-f.z)<=f.halfZ+.5))continue
      banks[Number(z>0)]!.push(foot(x,0,z))
    }
  }
  // 先在街心可见范围内选点，再向两头延伸。门牌不变时，行人不会随镜头重新洗牌。
  const rows=banks.map(bank=>bank.map(p=>({p,order:roll(1000)+Math.max(0,Math.abs(p.x)-12)*100}))
    .sort((a,b)=>a.order-b.order))
  const spots:Spot[]=[]
  let side=roll(2)
  for(const gap of [3.2,2,1]){
    for(let misses=0;misses<2&&spots.length<count;side=1-side){
      const next=rows[side]!.find(({p})=>spots.every(q=>
        (gap<=2||Math.abs(p.x-q.x)>=2)&&Math.hypot(p.x-q.x,p.z-q.z)>=gap))
      if(next){spots.push(next.p);misses=0}
      else misses++
    }
  }
  return spots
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
    people.push({...visitor,art:residentArt(visitor.id,visitor.role,undefined,[],{
      culture:cultureOf(city,reg),race:visitor.race,lineage:null}),lineage:null,deity:null,task:'居住'})
  }
  if(!visit||!people.length)return []
  const d=city.districts.find(d=>d.id===visit.district)!
  const place=owner(city,visit.owner)
  const count=people.length
  const spots=place?roomSpots(place,count+3):streetSpots(city,d,count+3,visit.at)
  if(!spots.length)return []
  // 只把紧贴主角或挡住其身前的人移到备用位，其余人保持原位。
  const clear=(p:Spot)=>Math.abs(p.y-visit.at.y)>.45||Math.abs(p.x-visit.at.x)>=1.5||
    p.z<visit.at.z-1||p.z>visit.at.z+(place?1.5:3)
  const reserve=spots.slice(count),spare=reserve.filter(clear)
  // 人多时优先为与主角重合的人让位，再处理仅在镜头前方的遮挡。
  if(place){
    const nearby=reserve.filter(p=>!clear(p)&&distance(p,visit.at)>=.5)
    for(let i=0;i<Math.min(count,spots.length);i++){
      if(distance(spots[i]!,visit.at)<.5)spots[i]=spare.shift()??nearby.shift()??spots[i]!
    }
  }
  return (city.compiledV4||place?people.slice(0,spots.length):people).map((person,i)=>{
    const p=spots[i%spots.length]!
    return {...person,at:clear(p)?p:spare.shift()??p}
  })
}
