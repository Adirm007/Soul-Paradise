import { paint, repeat, sides, slug } from './materials.js'
import { prop } from './props.js'
const {PI,sin,cos}=Math
const plans={
  sanatorium:['问诊簿 白帘病床 防眩气灯','patientBooks wardBed shadeLamp','white'],
  anatomy_college:['标本柜 解剖台 听课席','specimenWall scalpelCase velvetSeat','study'],
  blackstone_tower:['双盘秤 公证卷宗 黑石裁决席','scales witness juror','law'],
  throat_altar:['喉契匣 白舌祭坛 见证册','doubleCase tongue nightJournal','crypt'],
  judges_court:['证人席 法槌 卷宗柜','juror gavel bookstall','law'],
  book_street:['散本箱 估价桌 禁书阁','rareChest pricing bookstall','study'],
  sealed_archive:['索引卡 双层玻璃匣 保管位','caseBoard doubleCase safe','study'],
  arch_market:['引荐簿 遗物摊 暗拍台','contract reliquary oddsBoard','crypt'],
  red_velvet_theater:['戏单 舞台侧幕 包厢','playbill stageWing seatBox','stage'],
  fogmoor_club:['筹码柜 轮盘台 私局席','chips wagerWheel cardBooth','stage'],
  detective_agency:['委托册 线索墙 证物柜','contract caseBoard doubleCase','study'],
  vampire_salon:['古族名录 血酒架 私谈席','nightJournal decanter velvetSeat','crypt'],
  fogmoor_inn:['钥匙柜 伞架 客床','nightStand parasols travelBed','lodge'],
  rail_station:['车票台 行李箱 雾灯候车席','ticketPunch luggage ticketSeat','rail'],
  arch_garret:['查阅日记 收取旧箱 整理藏书','nightJournal luggage rareBooks','crypt'],
  cliff_apartment:['家庭茶点 停钟校时 查看家书','tea tideClock loosePage','lodge'],
  bridge_rowhouse:['访客登记 整理会客厅 保管财物','contract coatRack safe','lodge'],
  manor_lease:['设宴 私宅见证 家藏陈列','wine scales doubleCase','stage']
}
const tabletop=new Set('patientBooks nightJournal scalpelCase rareBooks contract witness pricing gavel loosePage chips wine ticketPunch tea'.split(' '))
export const stations=[[-4,0,1],[0,0,-2],[3,3,-4]]
const workingFaces=[[-4,0,-.18],[0,0,-3.38],[3,3,-5.25]]
export const zones=Object.fromEntries(Object.entries(plans).map(([name,[actions,objects]])=>[
  name, actions.split(' ').map((label,i)=>{
    const [x,y,z]=stations[i]
    return {id:name+'.'+(i+1),label,at:[x,y,z-1],front:stations[i],target:workingFaces[i],prop:objects.split(' ')[i]}
  })
]))
function stairs(p,mat,rail,trim,cellar) {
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
  function slab(x,z,w,d) {
    box(rail,x,-.15,z,w,.24,d)
    box(mat,x,-.036,z,w,.072,d)
  }
  if(cellar) {
    slab(-7.55,0,.9,14)
    slab(1.55,0,12.9,14)
    for(const s of sides)slab(-6,s*5,2.2,4)
  } else slab(0,0,16,14)
  box(trim,0,.014,6.84,2.78,.027,.24)
}
function workbench(p,room,mat,rail) {
  for (const {prop:name,target:[x,y,z]} of zones[room]) {
    if(y<0)continue // 牌室有独立的牌桌和动线。
    const small=tabletop.has(name)
    const fixed=name==='chips'||name==='scalpelCase'
    p.place(x,y,z,()=>{
      p.k.contact(0,0,0,2.49,1.57)
      if(small&&!fixed){
        p.box(mat,0,.87,0,2.21,.14,1.03)
        for(const s of sides)for(const t of sides)p.box(rail,s*.92,.41,t*.37,.13,.82,.13)
      }
      const top=name==='chips' ? .899 : name==='scalpelCase' ? .927 : small ? .94 : name==='stageWing' ? .36 : 0
      prop(p,name,0,top,0,name==='specimenWall' ? .83 : 1)
    })
  }
}

zones.red_velvet_theater.push({id:'red_velvet_theater.4',label:'地下牌桌',front:[0,-3,0],at:[0,-3,-1],target:[0,-3,-1],prop:'playingFan'})

function hall(p,style,cellar) {
  const {box,rod,curve,ring}=p
  const white=style==='white',rich=style==='stage',dark=style==='crypt'
  const wood=white?'bone':dark?'pier':rich?'ink':'calf'
  const wall=white?'linen':style==='study'?'ink':style==='law'?'pier':rich?'plush':dark?'coal':'arch'
  const trim=rich?'gilt':white?'key':'penny'
  stairs(p,white?'bone':rich?'lintel':dark?'quay':'arch',wood,trim,cellar)
  for(const s of sides){
    box(wall,s*7.98,1.56,0,.21,3.12,14)
    box(wood,s*7.98,3.15,0,.29,.18,14)
    for (const z of [-6.76,-3.26,.24,3.53,6.79]){
      const h=z<0?6.46:3.25
      box(wood,s*7.76,h/2,z,.38,h,.45)
      for (const y of [.23,h-.24])box(trim,s*7.76,y,z,.51,.11,.53)
    }
    if(style==='law')p.cyl('key',s*7.37,2.96,-2.81,.34,.44,5.92,8)
  }
  box(wall,0,1.89,-6.98,16,3.78,.23)
  box(wood,0,6.31,-6.98,16,1.08,.31)
  repeat(5,i=>{
    const x=(i-2)*3.18
    box(dark?'coal':white?'surgical':rich?'poppy':'mist',x,4.78,-6.98,3.16,2.06,.18)
    for(const s of sides){
      box(wood,x+s*1.53,4.78,-6.91,.19,2.1,.29)
      if(p.lod)rod(trim,[x,3.78,-6.88],[x+s*1.29,5.71,-6.88],.031)
    }
    box(wood,x,4.81,-6.81,3.09,.083,.085)
    curve(trim,10,t=>[x+1.46*cos(t*PI),5.03+1.43*sin(t*PI),-6.77],.069)
    if(p.fine)ring(trim,x,6.08,-6.73,.24,.033)
  })
  if(rich||style==='law'){
    box(rich?'claret':'ink',0,.012,2.13,2.48,.024,9.21)
    for(const s of sides)box(trim,s*1.16,.032,2.13,.034,.016,9.21)
    for(const x of [-5.46,4.62]){
      rod('shaft',[x,6.51,-6.75],[x,6.51,-2.36],.072)
      p.k.add('chandelier',{x,y:6.51,z:-2.36,scale:.86})
    }
  }
  if(dark) {
    for(const z of [-6.4,-3.31])curve('pier',18,t=>[7.62*cos(PI*t),3.41+3.83*sin(PI*t),z],.31)
    prop(p,'candelabra',-6.56,3,-5.88)
  }
  p.light('service',[-3.4,3,1.7],white?0xf5f4d7:rich?0xff9661:0xffc47e,white?6:3,8)
  p.light('loft',[2.46,5,-5.51],white?0xf5f7ff:0xffbe7d,4,7)
}
function ward(p) {
  const {box,rod,motion,light}=p
  // 单间隔帘以轨道为锚，移动量限在窗龛内。遮光灯始终独立于街灯开关。
  box('linen',-5.41,.46,-5.28,3.61,.92,1.83)
  box('bone',-7.14,.86,-5.28,.21,1.74,2.09)
  p.ball('linen',-6.43,1.04,-5.28,.53,.21,.73)
  box('linen',-4.67,.98,-5.28,2.21,.21,1.88)
  for(const x of [-6.72,-4.62,-2.52,1.89,4.19]) {
    motion('linen'+x,[x,3.56,-6.41],q=>prop(q,'curtain'),t=>({yaw:.09*sin(t*.87+x),x:.043*cos(t*.61+x)}))
  }
  rod('penny',[-7.31,2.51,-4.06],[-2.81,2.51,-4.06],.042)
  prop(p,'curtain',-6.53,0,-4.08,.96)
  prop(p,'shadeLamp',-3.02,0,-5.74)
  prop(p,'trolley',-6.32,0,.22)
  prop(p,'shadeLamp',2.86,0,-2.13)
  prop(p,'shadeLamp',-2.33,3,-5.24)
  prop(p,'bellPull',-7.26,0,-5.96,1,PI/2)
  p.k.add('bed',{x:-5.21,y:3,z:-5.31,scale:.86,tier:3,yaw:PI/2})
  light('indirect',[-4.41,2,-5.56],0xfff6de,5.1,6)
}
function anatomy(p) {
  // 椭圆讲席前留通廊，三圈座位各自开中间阶道和左右出口，后廊设医书库。
  const {box,place,rod}=p
  const cx=0,cz=-3.38
  for(let tier=0;tier<3;tier++) {
    const r=1.76+.62*tier,h=.26+.27*tier
    repeat(32,(i,a)=>{
      const x=sin(a)*r,z=cos(a)*r*.81
      if(Math.abs(x)<1.09 || (Math.abs(z)<.58&&tier===2)||z< -2.32)return
      place(cx+x,0,cz+z,()=>{
        box('ink',0,h/2,0,r*.201,h,.64)
        box('calf',0,h+.17,.19,r*.197,.33,.22)
        box('penny',0,h+.34,.19,r*.199,.028,.23)
      },a)
    })
  }
  p.k.add('anatomy',{x:cx,z:cz,yaw:0,scale:.94})
  for(const x of [-6.09,-3.26])prop(p,'specimenWall',x,0,-6.32,.91)
  for(const x of [-6.08,-3.66,-1.24])prop(p,'bookstall',x,3,-6.37,.97)
  prop(p,'surgeonLight',-1.27,0,-3.62,.87)
  prop(p,'skeleton',3.87,0,-1.18)
  prop(p,'trolley',3.14,0,2)
  p.cyl('bone',0,2.53,-3.51,.29,.73,.38)
  p.light('lecture',[0,2.18,-3.45],0xc4faff,6,6)
  for(const x of [1.61,4.22])prop(p,'velvetSeat',x,3,-5.78,.93)
  prop(p,'rareBooks',-2.56,3,-5.55,.68)
}
function stage(p) {
  const {box,rod,ball,curve}=p
  // 后廊为包厢，台口退到中央服务面之后。地下梯一侧始终保持通畅。
  box('ink',-.18,.18,-5.12,8.46,.36,3.61)
  box('claret',-.18,1.44,-6.72,8.63,2.5,.18)
  for(const s of sides){
    repeat(7,i=>{
      const x=s*(3.37+i*.18)
      box(i%2?'claret':'plush',x,1.45,-3.77+.11*sin(i),.23,2.53,.25,0,0,s*.034)
      ball('gilt',x,.24,-3.72,.06,.113,.074)
    })
    prop(p,'stageLight',s*2.39,0,-2.52,.83,-s*.43)
    p.light('foot'+s,[s*2.31,1.11,-2.48],s>0?0xffb851:0xff4263,6.7,7,.07,1.16)
    rod('penny',[s*4.27,3,-3.16],[s*4.27,6.83,-3.16],.061)
    curve('claret',14,t=>[s*4.24*t,6.51-.96*sin(PI*t),-3.21],.27)
    curve('gilt',14,t=>[s*4.24*t,6.21-.96*sin(PI*t),-3.21],.04)
  }
  repeat(12,i=>ball('gas',i*.71-3.91,.26,-3.23,.084,.084,.071))
  repeat(4,i=>prop(p,'velvetSeat',i*1.21-5.06,3,-5.42,1,0))
  for(const z of [1.32,2.76,4.2]){
    for (const x of [2.18,3.32,-2.12,-3.26])prop(p,'velvetSeat',x,0,z,.93,PI)
  }
  p.k.add('piano',{x:1.81,y:.36,z:-5.1,scale:.82})
  p.light('stage',[0,2,-4.4],0xffbe67,4.1,5)
}
function cardroom(p) {
  const {box,rod}=p
  box('ink',0,-3.12,0,16,.24,14)
  box('plush',0,-1.58,-6.91,16,2.83,.2)
  for(const s of sides) {
    box('plush',s*7.96,-1.53,0,.19,2.93,14)
    for(const z of [-6.56,-2.41,1.74,5.89]){
      box('ink',s*7.71,-1.55,z,.41,2.9,.41)
      box('gilt',s*7.71,-.43,z,.52,.13,.52)
    }
  }
  // 梯脚 z=-3，留 z=-4..-6 向右折返。上层地板为梯井切孔。
  repeat(20,i=>{
    const y=-(i+1)*.15,z=3-(i+.5)*.3
    box('ink',-6,y-.075,z,2,.15,.301)
    box('claret',-6,y+.009,z,1.43,.018,.296)
  })
  for (const x of [-7,-5]){
    rod('shaft',[x,-.16,3],[x,-3.16,-3],.076)
    rod('penny',[x,.91,3],[x,-2.09,-3],.057)
    repeat(7,i=>box('penny',x,.4-i*.5,3-i,.094,1.11,.093))
    if((p.ctx.floor??(p.ctx.at?.y??0)/3)>=0)box('penny',x,1,0,.067,.083,6)
  }
  prop(p,'oddsBoard',-2.74,-3,-6.41)
  prop(p,'safe',5.74,-3,-5.94)
  for(const x of [0,4.42]){
    p.k.add('casinoTable',{x,y:-3,z:-1.48})
    prop(p,'chips',x-.71,-2.105,-1.68,.68)
    prop(p,'shoe',x+.83,-2.105,-1.41,.56)
    prop(p,'playingFan',x,-2.105,-1.06,.81)
    for(const z of [-2.81,.02])for(const s of sides)prop(p,'velvetSeat',x+s*.92,-3,z,.83,z>0?PI:0)
  }
  p.k.add('roulette',{x:3,y:-3,z:3.66})
  prop(p,'candelabra',-2.41,-3,-1.55)
  prop(p,'wine',-3.99,-2.16,4.5)
  p.k.add('table',{x:-3.99,y:-3,z:4.5})
  if((p.ctx.floor??(p.ctx.at?.y??0)/3)<0)p.light('hazard',[1,-.96,-1.17],0xffba65,7,9,.03)
}
function decor(p,room) {
  const a=(...args)=>prop(p,...args)
  const add=(kind,x,z,y=0,yaw=0,scale=1,tier=2)=>p.k.add(kind,{x,y,z,yaw,scale,tier})
  const row=(name,x,y,z,n,dx,dz=0,scale=1,yaw=0)=>repeat(n,i=>a(name,x+i*dx,y,z+i*dz,scale,yaw))
  function home(tier) {
    add('bed',-6.76,-5.62,3,0,.82,tier)
    a('mirror',-6.31,0,-6.6)
    a('shadeLamp',-7.05,0,2.86)
    add('fireplace',-6.91,-.41,0,PI/2,.88)
    a('velvetSeat',-5.09,0,2.27,1,-1.1)
    if(tier>1)a('curtain',-3.45,0,-6.58)
    if(tier>2)add('piano',2.84,-1.26)
  }
  const settings={
    sanatorium(){ward(p)},
    anatomy_college(){anatomy(p)},
    blackstone_tower(){
      row('safe',-5.86,3,-5.7,4,1.76)
      a('scales',-4.22,0,-5.16,1.13)
      a('keys',2.86,0,-2.82)
      for(const x of [-7,3.26])a('candelabra',x,0,1.18)
      a('brassPlaque',0,4.5,-6.69,1.78)
    },
    throat_altar(){
      row('tongue',-5.11,3,-5.82,3,2.12)
      for (const s of sides){
        a('candelabra',s*2.72,0,-2.46)
        p.rod('gilt',[s*1.64,4.26,-6.77],[0,5.73,-6.77],.08)
      }
      a('scales',0,3,-5.64,1.46)
      p.light('votive',[0,1.87,-2.89],0xc32634,3,6,.12)
    },
    judges_court(){
      for(const x of [-3.73,-2.24,2.26,3.59])row('velvetSeat',x,0,2.63,2,0,1.36,.84,PI)
      row('velvetSeat',-5.84,3,-5.8,5,1.24)
      a('scales',.21,3,-5.63,1.69)
      a('contract',.19,.97,-3.26,.67)
    },
    book_street(){
      row('bookstall',-6.19,3,-6.34,4,2.43)
      row('bookstall',-7.11,0,-4.97,5,0,2.51,1,PI/2)
      row('rareBooks',1.91,0,-1.47,2,1.34)
      a('lens',-3.2,.95,-.19,.78);a('luggage',-3.43,0,4.66)
    },
    sealed_archive(){
      row('doubleCase',-6.72,0,-4.75,4,0,2.66,1,PI/2)
      row('rareBooks',-5.34,3,-5.71,4,1.65)
      a('safe',2.83,0,-1.66);a('keys',-4.53,0,-6.62)
    },
    arch_market(){
      row('contraband',-6.63,0,-4.83,4,0,2.48,1,PI/2)
      row('rifleRack',-5.41,3,-5.91,3,2.41)
      a('oddsBoard',3.06,0,-2.06);a('rareBooks',-3.03,0,3.74)
      a('safe',-3.13,0,-5.74);a('reliquary',3,0,3)
    },
    red_velvet_theater(){stage(p)},
    fogmoor_club(){
      add('casinoTable',-4,-.36);add('casinoTable',2.42,2.29)
      a('shoe',3.1,.897,2.23,.71);a('chips',2.04,.897,2.33,.76)
      row('velvetSeat',-5.86,3,-5.63,4,1.56)
      a('playingFan',-4.88,.897,-.11);a('wine',.84,.897,2.41,.48)
      a('safe',-6.76,0,-5.34);a('goldLyre',-6.72,0,2.78)
    },
    detective_agency(){
      a('caseBoard',-5.48,0,-6.63,1.28);a('brassPlaque',0,4.22,-6.72,1.52)
      a('fogCamera',3.23,0,-2.11)
      a('coatRack',-6.52,0,4.97);a('safe',-6.03,3,-5.61)
      row('bookstall',-3.56,3,-6.36,2,2.52)
      a('lens',-3.16,.95,-.11,.76);a('velvetSeat',-5.51,0,.78,.91,1.4)
    },
    vampire_salon(){
      row('coffin',-5.44,3,-5.72,3,2.21)
      add('piano',-5.74,3.72)
      for(const s of sides)a('candelabra',s*2.41,0,-2.13)
      a('velvetSeat',2.8,0,1.34,1.22,-1.57)
      a('wine',2.67,.86,3.12);add('table',2.67,3.12)
    },
    fogmoor_inn(){
      row('luggage',-6.76,0,-1.98,3,0,1.54)
      add('bed',-5.42,-5.34,3,PI/2,1,2)
      a('curtain',-3.36,3,-6.29);a('shadeLamp',-2.91,3,-5.61)
      add('furniture',2.56,3.47,0,.74,.78)
    },
    rail_station(){
      row('luggage',-6.74,0,-2.77,4,0,1.64)
      row('tideClock',-5.62,3,-5.64,4,1.96)
      row('velvetSeat',2.91,0,1.12,4,0,1.06,.96,-1.57)
      a('letterBox',-6.36,0,4.56);a('timetable',-3.01,0,-6.61)
    },
    arch_garret(){home(1);a('tideClock',-5.64,0,-2.26);a('contraband',3.41,0,-1.31)},
    cliff_apartment(){home(2);a('bookstall',3,0,-2.74);a('fogCamera',-3.84,0,-5.72)},
    bridge_rowhouse(){home(3);a('keys',-2.17,0,-6.63);a('tea',-3.87,.86,-5);add('table',-3.87,-5)},
    manor_lease(){home(3);a('coffin',-2.54,0,-5.76);a('goldLyre',-6.84,0,1.62);a('reliquary',2.72,0,-5.12);a('curtain',5.49,3,-6.47)}
  }
  settings[room]()
}
export function build(k,ctx) {
  const p=paint(k,ctx),room=slug(ctx),cellar=room==='red_velvet_theater'
  if(cellar){
    cardroom(p)
    if((ctx.floor??ctx.at?.y/3)<0)return
  }
  hall(p,plans[room][2],cellar)
  workbench(p,room,'calf','ink')
  decor(p,room)
  if(ctx.furniture?.length)furnish(p)
}

// 地契由 S3 持有，S4 只投影已经安装的物件及其连续槽位。
// 双格物件跨越门洞时分作两段，绝不把实体摆在门轴上。
export function furnish(p) {
  const {box,rod,ring,cyl,k,ctx}=p
  const timber='ink',metal='penny'
  const relic=(name,s=.52,h=0)=>prop(p,name,0,h,0,s)
  const bench=()=>{
    box(timber,0,.71,0,.93,.11,.76)
    for(const s of sides)box(timber,s*.38,.34,0,.084,.68,.62)
  }
  const kit=(name,scale)=>k.add(name,{scale,tier:ctx.tier??2})
  const builds={
    darkroom(){
      box(timber,0,.92,0,.94,1.84,.68)
      repeat(8,i=>box('plush',(i-3.5)*.11,.96,.36,.12,1.74,.08,0,.32*sin(i)))
      relic('shadeLamp',.29,1.84)
    },
    altar(){bench();relic('reliquary',.43,.77);ring(metal,0,1.31,-.32,.39,.028)},
    workshop(){
      bench();box(timber,-.22,.88,.11,.27,.12,.13)
      rod('iron',[-.16,.91,.1],[.41,.97,.12],.045)
      prop(p,'valve',.19,.78,-.11,.31)
    },
    alchemy(){bench();prop(p,'lens',-.16,.78,0,.32)},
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
      box('linen',-.16,.77,.09,.31,.04,.52)
      box('iron',0,.13,0,.43,.06,.29,-.31)
    },
    storage(){kit('cabinet',[.44,.77,.75])},
    lock(){bench();relic('keys',.44,.78);ring(metal,0,.4,.37,.17,.034)},
    hearth(){kit('fireplace',[.39,.71,.82])},
    bath(){
      kit('bath',[.22,.88,.31])
      p.curve(metal,9,t=>[-.31,.76+.32*sin(t*PI),-.31+.21*t],.028)
    },
    study(){kit('bookcase',.42);box(timber,0,.53,.22,.91,.081,.32);prop(p,'nightJournal',0,.58,.26,.31)},
    kitchen(){
      box(timber,0,.38,0,.92,.76,.72)
      box('cinder',0,.37,.37,.54,.35,.055)
      cyl(metal,0,.94,0,.31,.28,.36)
      ring('iron',0,1.15,0,.14,.032)
    },
    guest(){kit('bed',[.51,.73,.37]);prop(p,'shadeLamp',-.32,.63,-.14,.24)},
    cellar(){relic('decanter',.52);box(timber,0,.077,0,.89,.15,.69)},
    greenhouse(){
      box(timber,0,.41,0,.94,.82,.81)
      repeat(3,i=>p.ball('leaf',.21*(i-1),.91,0,.14,.17,.19))
      k.vault('glass',0,.82,0,.44,.53)
      p.curve(metal,11,t=>[.45*cos(t*PI),.82+.55*sin(t*PI),0],.024)
    },
    lamp(){cyl(metal,0,.38,0,.06,.23,.76);relic('shadeLamp',.66,.76)},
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
    bed(){kit('bed',[.54,.84,.39]);p.ball('linen',0,.57,-.23,.28,.09,.18)},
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
