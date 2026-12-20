import { paint, repeat, sides, slug } from './materials.js'
import { prop } from './props.js'
const {PI,sin,cos}=Math
// 工作面以 [陈设，活动] 成组布置。每间另有分区道具，不依赖通用家具完成交互。
const plans={
  great_greenhouse:['安神花 精油釜 再生苔','flowers still mossBed','sun'],
  elder_hall:['来客簿 誓秤 古契架','ledger oathScales knotArchive','sun'],
  merchant_lodge:['货网 贸易账 索道图','cargoNet ledger canopyChart','mill'],
  ropeladder_tavern:['茶盏 酒桶 绳床','teaService brewVat hammock','inn'],
  herbal_academy:['研钵 调香盘 药谱','mortar oilFlight mossAtlas','sun'],
  steam_sawmill:['进料架 制动杆 压力表','logSled brake gauge','mill'],
  whisper_hollow:['听筒 回声石 根部封印','earHorn echoStone rootSeal','root'],
  moth_lodge:['目镜 蛾面具 蜕茧','eyepiece mask cocoon','root'],
  flower_teahouse:['茶具 试饮盘 干花架','teaService tastingWheel herbAirer','sun'],
  rain_baths:['梳洗台 落水阀 香油盘','washStand rainSpout oilFlight','inn'],
  branchrest_inn:['房匙板 住客簿 更衣屏','keyBoard ledger dreamScreen','inn'],
  archery_wager:['箭袋 计分台 弓具架','quiver score bow','mill'],
  root_hut:['燃松脂灯 净化炉火 修补吊床','resinLamp smoker hammock','root'],
  trade_room:['开取货物 盘点账簿 整理藏品','cargoNet ledger keyBoard','mill'],
  canopy_cabin:['调配镇静剂 试闻调香 查阅药谱','alembicTree oilFlight mossAtlas','sun'],
  elder_loft:['奏响树琴 家庭茶席 挑选仪服','sunHarp teaService dreamScreen','sun']
}
const tabletop=new Set('ledger teaService mortar oilFlight mossAtlas mask resinLamp gauge brake rootSeal'.split(' '))
export const stations=[[-4,0,1],[0,0,-2],[3,3,-4]]
const workingFaces=[[-4,0,-.18],[0,0,-3.38],[3,3,-5.25]]
export const zones=Object.fromEntries(Object.entries(plans).map(([name,[actions,objects]])=>[
  name, actions.split(' ').map((label,i)=>{
    const [x,y,z]=stations[i]
    return {id:name+'.'+(i+1),label,at:[x,y,z-1],front:stations[i],target:workingFaces[i],prop:objects.split(' ')[i]}
  })
]))
function stairs(p,mat,rail,trim) {
  const {box,rod}=p
  // 净宽 2，二十级，踏步按 z=3 至 -3 切分，最后一级上表面恰为 y=3。
  repeat(20,i=>{
    const y=(i+1)*.15,z=3-(i+.5)*.3
    box(mat,6,y-.075,z,2,.15,.301)
    if(p.fine)box(trim,6,y-.021,z+.137,2.02,.038,.03)
  })
  for(const x of [5,7]){
    rod(rail,[x,-.16,3],[x,2.84,-3],.108)
    rod(trim,[x,1.08,3],[x,4.08,-3],.052)
    repeat(7,i=>box(rail,x,.49+i*.5,3-i,.086,1.22,.086))
  }
  // 留出 x=5..7 的楼梯口，夹层后廊通宽四米。
  box(mat,0,2.88,-5,16,.24,4)
  box(rail,0,2.7,-3.14,16,.22,.26)
  for(const x of [-7.54,-2.2,4.58,7.54])box(rail,x,1.37,-3.35,.24,2.74,.24)
  for(const [x,w] of [[-1.5,13],[7.5,1]]){
    box(trim,x,4.01,-3.06,w,.095,.12)
    repeat(Math.ceil(w*2),i=>box(rail,x-w/2+i*.5,3.5,-3.06,.067,1,.069))
  }
  box(rail,0,-.15,0,16,.24,14)
  box(mat,0,-.036,0,16,.072,14)
  box(trim,0,.014,6.84,2.78,.027,.24)
}
function workbench(p,room,mat,rail) {
  for (const {prop:name,target:[x,y,z]} of zones[room]) {
    const small=tabletop.has(name)
    p.place(x,y,z,()=>{
      p.k.contact(0,0,0,2.49,1.57)
      if(small){
        p.box(mat,0,.87,0,2.21,.14,1.03)
        for(const s of sides)for(const t of sides)p.box(rail,s*.92,.41,t*.37,.13,.82,.13)
      }
      prop(p,name,0,small?.94:0,0)
    })
  }
}

function gallery(p,style){
  const {box,rod,place,curve}=p,root=style==='root',sun=style==='sun'
  const timber=root?'tar':sun?'spur':'heart'
  stairs(p,timber,'peel',sun?'wire':'cane')
  // 后墙开五组高窗，面向入门方向的两面切低，前厅与后廊形成通高空间。
  box(timber,0,1.89,-7,16,3.78,.22)
  box('peel',0,6.32,-7,16,.66,.28)
  repeat(5,i=>{
    const x=(i-2)*3.2
    box(root?'tar':sun?'flask':'paper',x,4.88,-7,3.19,2.22,.13)
    if(sun)curve('cane',9,t=>[x+1.36*cos(PI*t),4+1.91*sin(PI*t),-6.87],.052)
    for(const s of sides){
      box('peel',x+s*1.53,4.88,-6.94,.14,2.26,.26)
      if(p.lod)rod('heart',[x,3.8,-6.86],[x+s*1.46,5.96,-6.86],.043)
    }
  })
  for (const s of sides){
    box(timber,s*8,1.57,0,.19,3.14,14)
    box('cane',s*8,3.18,0,.32,.14,14)
    for(const z of [-6.74,-3.14,.23,3.61,6.85]){
      rod('peel',[s*7.88,0,z],[s*7.88,z>0?3.5:6.61,z],.178)
      if(root)rod('peel',[s*7.93,2.71,z],[s*7.1,.08,z-.73],.34)
    }
    rod('heart',[s*7.89,6.36,-6.82],[s*7.89,6.36,.21],.15)
    for(const z of [-3.21,.16])rod('heart',[s*7.91,5.98,z],[s*5.4,6.45,z],.14)
    prop(p,root?'resinLamp':'petalLamp',s*6.53,3,-6.08,1.05)
    if(s<0 && !p.ctx.id?.includes('.p.'))prop(p,root?'sporeLog':'fern',s*6.71,0,5.7)
  }
  if(sun)repeat(3,i=>{
    place(-6+i*3,4.12,-3.11,()=>prop(p,'windChimes',0,0,0,.75))
    if(p.lod && p.phase.keyIntensity>.6)repeat(5,j=>p.ball('cane',-4+i*2.34+.39*j,.005,2.1+.29*i+.45*sin(j),.41,.007,.18,p.phase.spot))
  })
  if(style==='mill')for(const x of [-6,-3,3])prop(p,'pulley',x,5.22,-6.66,1.06)
  if(style==='inn')box('crown',0,.012,3.09,4,.024,5.6)
  p.light('hall',[-2,3,1],root?0x67cc91:sun?0xffdc91:0xffae57,root?3:6,9)
  p.light('gallery',[4,5,-5],root?0x4cbb91:0xffce8b,3.4,6)
}
function dress(p,room) {
  const a=(...args)=>prop(p,...args), line=(name,x,y,z,n,dx,dz,r=1,yaw=0)=>repeat(n,i=>a(name,x+i*dx,y,z+i*dz,r,yaw))
  const add=(name,x,z,y=0,yaw=0,scale=1,tier=2)=>p.k.add(name,{x,y,z,yaw,scale,tier})
  function bedroom(tier) {
    add('bed',-6.79,-5.42,3,0,.8,tier)
    a('washStand',-2.84,3,-6.1,.93)
    add('chair',-6.02,3.16,0,.84,1,tier)
    a('resinLamp',-7,0,2.29,1.16)
  }
  const rooms={
    great_greenhouse(){
      line('mossBed',-6.97,0,-5.28,5,0,2.23,.91,PI/2)
      line('flowers',-5.33,3,-5.87,5,1.42,0,1.25)
      a('alembicTree',3.45,0,-1.79,1.16)
      a('still',-4,0,-5,1.17)
      for(const z of [-2,1.66])p.curve('verdigris',20,t=>[7.8*cos(PI*t),2.81+4.17*sin(PI*t),z],.1)
    },
    elder_hall(){
      line('councilSeat',-6.21,3,-5.65,5,1.59,0)
      for(const s of sides){a('sunHarp',s*3,0,-5,1.22);a('knotArchive',s*6.44,0,-5.74)}
      p.ring('wire',0,.024,2.26,2.37,.032,PI/2)
    },
    merchant_lodge(){
      line('resinCask',-6.85,0,-4.17,4,0,2.37)
      line('cargoNet',-5.91,3,-5.75,3,2.21,0)
      a('ledger',3,.82,-1.12);add('table',3,-1.12)
      a('transportHook',-6.82,4.2,-6.23)
    },
    ropeladder_tavern(){
      p.box('peel',-6.61,.56,1.21,1.67,1.12,7.8)
      line('resinCask',-6.68,1.13,-1.44,3,0,1.51,.87)
      line('hammock',-5.65,3,-5.73,2,3.25,0)
      add('furniture',2.21,3.41)
      a('teaService',-6.58,1.13,3.33)
      a('sunHarp',2.93,0,-1.84)
    },
    herbal_academy(){
      line('herbAirer',-5.64,3,-6.12,3,2.31,0)
      line('mossBed',-6.84,0,-2.71,3,0,2.56,1,PI/2)
      a('still',-4,0,-5.27);a('canopyChart',2.74,0,-2.92)
      for(const x of [-3.34,2.72]){add('table',x,3.44);add('chair',x,4.57,0,PI);a('mossAtlas',x,.88,3.44,.76)}
    },
    steam_sawmill(){
      add('boiler',-5.96,-5.41);add('pipes',-2.89,-6.41)
      line('saw',-6.75,0,-1.61,3,0,2.3,1.16,PI/2)
      line('logSled',-5.38,3,-5.77,2,3.72,0)
      a('furnaceLamp',2.9,0,-2);a('brake',-6.7,0,4.53)
    },
    whisper_hollow(){
      line('echoStone',-6.51,0,-4.8,4,0,2.83)
      line('sporeLog',-5.91,3,-5.6,3,2.61,0)
      repeat(6,i=>p.ring('shade',0,1.41,-6.4+i*.41,1.28-i*.1,.12))
      a('earHorn',3.11,0,-1.42,1.21,-.89)
    },
    moth_lodge(){
      line('cocoon',-6.17,3,-5.68,5,1.44,0,1.24)
      a('dreamScreen',-6.76,0,.55,1.06,PI/2);a('mask',-6.36,1.1,.6,1.1,PI/2)
      a('rootSeal',0,3.96,-6.73,1.7)
      a('resinLamp',3,0,-2.1);a('echoStone',-3.21,0,-4)
    },
    flower_teahouse(){
      line('flowers',-5.91,3,-5.66,5,1.46,0,1.27)
      for(const x of [-3.58,2.97])add('furniture',x,3.71,0,.34,.78,3)
      a('brewVat',-6.64,0,-1.34);a('herbAirer',-6.72,0,2.54,1,PI/2)
    },
    rain_baths(){
      add('bath',-4.6,3.8);add('bath',-4.84,-5.23,3)
      line('fern',-1.91,3,-5.77,3,1.49,0)
      a('dreamScreen',2.75,0,-2.08);a('rainSpout',-6.68,0,2.09)
      a('oilFlight',-3.11,0,-5.26)
    },
    branchrest_inn(){bedroom(2);a('hammock',.04,3,-5.37);add('fireplace',-6.64,-.38,0,PI/2)},
    archery_wager(){
      line('bullseye',-5.45,3,-5.58,4,1.96,0)
      line('bow',-6.6,0,-2.74,4,0,1.15,1.18,PI/2)
      line('quiver',-6.4,0,3.77,3,.72,0)
      a('canopyChart',2.8,0,-2.37)
    },
    root_hut(){bedroom(1);a('resinTap',-6.79,0,-2);a('sporeLog',-.29,3,-6);a('rootSeal',-5.42,1,-6.58)},
    trade_room(){bedroom(2);a('ropeCoil',-6.52,0,-.17);a('resinCask',-6.45,0,-1.64);add('cabinet',.04,-6.29,3)},
    canopy_cabin(){bedroom(2);a('still',-6.91,0,-1.82);a('herbAirer',-6.8,0,.35,1,PI/2);a('flowers',0,3,-5.71)},
    elder_loft(){bedroom(3);add('piano',-5.81,-1.12);a('councilSeat',3.16,0,-1.11);a('oathScales',0,3,-5.8);add('bath',-4.8,-5.29)}
  }
  rooms[room]()
}
export function build(k,ctx) {
  const room=slug(ctx),p=paint(k,ctx)
  gallery(p,plans[room][2])
  workbench(p,room,'heart','cane')
  dress(p,room)
  if(ctx.furniture?.length)furnish(p)
}

// 地契由 S3 持有，S4 只投影已经安装的物件及其连续槽位。
// 双格物件跨越门洞时分作两段，绝不把实体摆在门轴上。
export function furnish(p) {
  const {box,rod,ring,cyl,k,ctx}=p
  const timber='heart',metal='wire'
  const relic=(name,s=.52,h=0)=>prop(p,name,0,h,0,s)
  const bench=()=>{
    box(timber,0,.71,0,.93,.11,.76)
    for(const s of sides)box(timber,s*.38,.34,0,.084,.68,.62)
  }
  const kit=(name,scale)=>k.add(name,{scale,tier:ctx.tier??2})
  const builds={
    darkroom(){
      box(timber,0,.92,0,.94,1.84,.68)
      repeat(8,i=>box('tar',(i-3.5)*.11,.96,.36,.12,1.74,.08,0,.32*sin(i)))
      relic('resinLamp',.29,1.84)
    },
    altar(){bench();relic('rootSeal',.43,.77);ring(metal,0,1.31,-.32,.39,.028)},
    workshop(){
      bench();box(timber,-.22,.88,.11,.27,.12,.13)
      rod('iron',[-.16,.91,.1],[.41,.97,.12],.045)
      prop(p,'brake',.19,.78,-.11,.31)
    },
    alchemy(){bench();prop(p,'still',-.16,.78,0,.32)},
    clockwork(){
      bench();ring(metal,0,1.16,0,.31,.035)
      repeat(8,(i,a)=>box('iron',.32*cos(a),1.16+.32*sin(a),0,.089,.061,.11,0,0,a))
      rod(metal,[0,.77,0],[0,1.16,0],.04)
      prop(p,'gauge',.24,.78,.22,.24)
    },
    tailor(){
      bench();ring(metal,.21,1.01,0,.18,.035,0,PI/2)
      box('iron',.01,1.1,0,.45,.139,.17)
      rod('iron',[-.17,1.09,0],[-.17,.78,0],.018)
      box('cream',-.16,.77,.09,.31,.04,.52)
      box('iron',0,.13,0,.43,.06,.29,-.31)
    },
    storage(){kit('cabinet',[.44,.77,.75])},
    lock(){bench();relic('keyBoard',.44,.78);ring(metal,0,.4,.37,.17,.034)},
    hearth(){kit('fireplace',[.39,.71,.82])},
    bath(){
      kit('bath',[.22,.88,.31])
      p.curve(metal,9,t=>[-.31,.76+.32*sin(t*PI),-.31+.21*t],.028)
    },
    study(){kit('bookcase',.42);box(timber,0,.53,.22,.91,.081,.32);prop(p,'mossAtlas',0,.58,.26,.31)},
    kitchen(){
      box(timber,0,.38,0,.92,.76,.72)
      box('cinder',0,.37,.37,.54,.35,.055)
      cyl(metal,0,.94,0,.31,.28,.36)
      ring('iron',0,1.15,0,.14,.032)
    },
    guest(){kit('bed',[.51,.73,.37]);prop(p,'resinLamp',-.32,.63,-.14,.24)},
    cellar(){relic('brewVat',.52);box(timber,0,.077,0,.89,.15,.69)},
    greenhouse(){
      box(timber,0,.41,0,.94,.82,.81)
      repeat(3,i=>p.ball('leaf',.21*(i-1),.91,0,.14,.17,.19))
      k.vault('glass',0,.82,0,.44,.53)
      p.curve(metal,11,t=>[.45*cos(t*PI),.82+.55*sin(t*PI),0],.024)
    },
    lamp(){cyl(metal,0,.38,0,.06,.23,.76);relic('resinLamp',.66,.76)},
    chime(){
      box(timber,0,1.84,0,.91,.087,.38)
      repeat(5,i=>{rod(metal,[.16*(i-2),1.83,0],[.16*(i-2),1.52,0],.014)
        cyl(metal,.16*(i-2),1.22-.041*i,0,.044,.044,.62+.082*i)})
    },
    seal(){
      box(timber,0,.91,0,.97,1.82,.34)
      repeat(6,i=>box(metal,0,.17+i*.29,.19,.95,.052,.041))
    },
    vault(){
      box('iron',0,.61,0,.92,1.22,.84)
      ring(metal,0,.61,.45,.22,.03)
      for(const s of sides)rod(metal,[s*.15,.46,.47],[-s*.15,.76,.47],.021)
    },
    bed(){kit('bed',[.54,.84,.39]);p.ball('cream',0,.57,-.23,.28,.09,.18)},
    phonograph(){
      bench();cyl('iron',0,.81,0,.28,.28,.05)
      rod(metal,[-.24,.76,0],[-.24,1.19,0],.044)
      repeat(5,i=>ring(metal,-.21+i*.071,1.22+.05*i,0,.066+i*i*.012,.054,0,PI/2))
    }
  }
  for(const {mod,slots} of ctx.furniture??[]){
    const groups=[]
    for(const {at,front} of slots??[]){
      const last=groups.at(-1)
      if(last&&last.y===at.y&&last.z===at.z&&last.x+last.n===at.x)last.n++
      else groups.push({...at,n:1,yaw:Math.atan2(front.x-at.x,front.z-at.z)})
    }
    const key=mod.replace(/^mod\./,'')
    for(const {x,y,z,n,yaw} of groups) {
      p.place(x+(n-1)*.5,y,z,Object.hasOwn(builds,key)?builds[key]:builds.storage,yaw,[n,1,1])
      k.contact(x+(n-1)*.5,y,z,n,.89)
    }
  }
}
