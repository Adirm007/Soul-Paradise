import {studio,sides,tau,slug} from './materials.js'
import {prop} from './props.js'
import {arch} from './facades.js'
import {corona} from './landmarks.js'
const {PI,sin,cos}=Math

export const rooms={
  'cathedral':{wall:'chalk',floor:'chalk',trim:'gilt',tier:3,stations:[
    ['献烛台','candle',1.26,0.98], ['中殿圣坛','reliquary',1.29,0.92], ['圣歌席','codex',0.93,0.88]
  ]},
  'forbidden_vault':{wall:'ashlar',floor:'basalt',trim:'ironwork',tier:2,stations:[
    ['借阅册','codex',0.91,0.87], ['检印桌','seal',1.1,0.88], ['钥匙柜','keys',0.89,0.63]
  ]},
  'inquisition_office':{wall:'ashlar',floor:'granite',trim:'wine',tier:2,stations:[
    ['告示板','bounty',0.95,0], ['证词台','folioCase',0.9,0.81], ['授印柜','seal',1.1,1]
  ]},
  'solar_academy':{wall:'chalk',floor:'honey',trim:'patina',tier:3,stations:[
    ['入学册','quill',1,0.84], ['日轨演示桌','orrery',0.86,0.84], ['阅卷席','codex',1,0.84]
  ]},
  'church_canteen':{wall:'butter',floor:'ashlar',trim:'olive',tier:1,stations:[
    ['兑粥口','cauldron',0.92,0.2], ['分盏长桌','loaves',1,0.83], ['寝铺','roll',1.16,0.32]
  ]},
  'mercy_hospital':{wall:'butter',floor:'chalk',trim:'patina',tier:2,stations:[
    ['接诊处','syrup',1,0.78], ['换药床','cot',1,0], ['病床','cot',0.94,0]
  ]},
  'notary_house':{wall:'chalk',floor:'honey',trim:'gilt',tier:3,stations:[
    ['案卷柜','deed',1,0.91], ['黄铜天平','scale',1.13,0.89], ['见证席','seal',1.36,0.88]
  ]},
  'goldleaf_cafe':{wall:'butter',floor:'oak',trim:'olive',tier:2,stations:[
    ['点单台','grinder',0.82,0.87], ['热饮桌','coffee',1.36,0.8], ['靠窗雅座','gateau',0.9,0.81]
  ]},
  'sheaf_tavern':{wall:'russet',floor:'oak',trim:'wine',tier:2,stations:[
    ['委托板','bounty',0.91,0], ['酒桶','tap',1,0.44], ['领薪席','chips',1,0.83]
  ]},
  'wheatlamp_inn':{wall:'honey',floor:'oak',trim:'saffron',tier:2,stations:[
    ['领匙台','keys',0.9,0.51], ['寄存柜','folioCase',1,0.56], ['客床','cot',0.96,0]
  ]},
  'rail_station':{wall:'russet',floor:'ashlar',trim:'patina',tier:2,stations:[
    ['售票窗','tickets',1,0.64], ['行李秤','scale',1.37,0.74], ['候车钟','stationClock',0.84,0]
  ]},
  'old_station':{wall:'granite',floor:'sootTile',trim:'oldRail',tier:1,stations:[
    ['检票钳','punch',1,0.78], ['排水井口','grate',1,0], ['旧站钟','stationClock',0.84,0]
  ]},
  'hunters_guild':{wall:'ashlar',floor:'oak',trim:'plum',tier:2,stations:[
    ['悬赏栏','bounty',0.86,0], ['猎具架','hunterRack',0.94,0], ['领队席','lantern',0.94,0.76]
  ]},
  'harvest_lottery':{wall:'butter',floor:'honey',trim:'saffron',tier:2,stations:[
    ['选号牌','tickets',0.91,0.72], ['摇奖箱','drawDrum',1.16,0.32], ['兑奖台','ballots',1,0.44]
  ]},
  'manor_card_room':{wall:'chalk',floor:'oak',trim:'wine',tier:3,stations:[
    ['领筹码柜','chips',1,0.81], ['牌桌','cards',1.21,0.83], ['观局席','crown',0.94,0.79]
  ]},
  'p.dorm_bunk':{wall:'russet',floor:'oak',trim:'ink',tier:1,stations:[
    ['铺位','roll',1.04,0.39], ['公用水盆','wash',0.8,0.61], ['行李箱','folioCase',0.93,0]
  ]},
  'p.brick_flat':{wall:'russet',floor:'oak',trim:'patina',tier:2,stations:[
    ['厨房','stove',0.9,0], ['会客桌','coffee',1.18,0.76], ['书柜','copybooks',1,0.81]
  ]},
  'p.mill_cottage':{wall:'butter',floor:'oak',trim:'olive',tier:2,stations:[
    ['小磨盘','millstone',1,0.37], ['麦酒案','tankards',1,0.82], ['面粉仓','flourBag',1,0]
  ]},
  'p.bread_rowhouse':{wall:'honey',floor:'oak',trim:'berry',tier:2,stations:[
    ['面包台','loaves',1.1,0.8], ['茶桌','gateau',0.94,0.79], ['织物间','spindle',1,0]
  ]},
  'p.manor_house':{wall:'chalk',floor:'chalk',trim:'wine',tier:3,stations:[
    ['留声机','gramophone',0.92,0.81], ['会客厅','scale',1,0.84], ['家族档案','deed',0.96,0.83]
  ]}
}

// 与 S4 的 cityInterior 共用地面坐标。渲染剖切不删除导航层或改变可用动作。
const workpoints=[[-4,0,0],[0,0,-3],[3,3,-5]]
export function plan(id) {
  const room=rooms[id]
  const zones=room.stations.map(([label],i)=>{
    const [x,y,z]=workpoints[i]
    return {label,at:[x,y,z],front:[x,y,z+1]}
  })
  const stairs=[],surfaces=[{floor:0,y:0,x0:-8,x1:8,z0:-7,z1:7}]
  function flight(x,from,to) {
    const dir=to-from
    stairs.push({from,to,path:Array.from({length:21},(_,i)=>[x,from*3+i*dir*.15,3-.3*i])})
    surfaces.push({floor:to,y:3*to,x0:-8,x1:8,z0:-7,z1:to>0?-3:7})
  }
  flight(6,0,1)
  if(room.cellars) for(const [j,[label]] of room.cellars.entries()){
    const y=-3*(j+1)
    flight(j%2?6:-6,-j,-j-1)
    zones.push({label,at:[0,y,-1],front:[0,y,0]})
  }
  return {zones,stairs,surfaces,door:[0,0,7]}
}

rooms.forbidden_vault.cellars=[['孤本架','copybooks'],['远征卷宗','deed'],['铅封铁箱','folioCase']]

function stair(k,ctx,path,finish,trim) {
  const {b,r}=studio(k,ctx)
  const [x,y]=path[0],dy=path[1][1]-y
  for(let i=1;i<=20;i++){
    const [,h,z]=path[i]
    b(finish,x,h-.084,z+.15,2.03,.168,.309)
    b(trim,x,h-.018,z+.289,2.06,.041,.041)
    if(i%2===0) for(const u of sides)b(trim,x+u*.96,h+.41,z+.15,.082,.88,.091)
  }
  for(const u of sides) {
    r(trim,[x+.96*u,y+.9,3],[x+.96*u,y+.9+20*dy,-3],.066)
    b('ink',x+.87*u,y+10*dy-.184,0,.14,.19,6.72,Math.atan(dy/.3))
  }
}

// 楼板在向下的梯口分成四块。低层按当前脚点剖切，端台留足折返空间。
function deck(k,ctx,room,floor,hole) {
  const {b}=studio(k,ctx), y=floor*3
  const mat=floor<0?'basalt':room.floor
  if(!hole)b(mat,0,y-.119,0,16,.238,14)
  else {
    const left=hole-1.12,right=hole+1.12
    b(mat,(left-8)/2,y-.119,0,left+8,.238,14)
    b(mat,(right+8)/2,y-.119,0,8-right,.238,14)
    for(const v of sides)b(mat,hole,y-.119,v*5,2.24,.238,4)
  }
}

function platform(k,ctx,x,y,z,h,width,room) {
  if(!h)return
  const {b,lod}=studio(k,ctx)
  b(room.tier===3?'chalk':'oak',x,y+h-.072,z,width,.144,1.04)
  for(const u of sides) {
    b('ink',x+u*(width/2-.21),y+h/2,z,.23,h,.91)
    if(lod)b(room.trim,x+u*(width/2-.21),y+.13,z,.29,.14,.98)
  }
  b(room.trim,x,y+h-.16,z+.46,width,.068,.089)
}

function cellar(k,ctx,room,layout,level){
  const {b,o,r,c,light,lod}=studio(k,ctx)
  const y=3*level, entry=layout.stairs.find(f=>f.to===level)
  const down=layout.stairs.find(f=>f.from===level)
  deck(k,ctx,room,level,down?.path[0][0])
  if(down)stair(k,ctx,down.path,'granite','ironwork')
  stair(k,ctx,entry.path,'granite','ironwork')
  b('ashlar',0,y+1.38,-7,16,2.76,.28)
  for(const u of sides){
    b('ashlar',7.93*u,y+.63,0,.2,1.26,14)
    for(let i=1;i<=2;i++)k.add('bookcase',{x:u*(2+i*2.22),y,z:-6.4,tier:1})
    for(let i=0;i<3;i++) {
      const x=u*(2.76+i*1.71)
      prop(k,ctx,level===-3?'folioCase':'copybooks',x,y,6.2,.87)
    }
    b('ironwork',u*1.27,y+1.31,-6.64,2.49,2.62,.37)
    for(let j=0;j<4;j++) {
      b('oldRail',u*1.27,y+.28+j*.68,-6.39,2.38,.17,.11)
      if(lod)for(let i=0;i<5;i++)c('bronze',u*(.29+i*.47),y+.28+j*.68,-6.32,.067,.067,.14)
    }
    prop(k,ctx,'lantern',u*2.99,y+.68,-5.81,.82)
  }
  o('bronze',0,y+1.32,-6.11,.62,.099)
  for(let i=0;i<4;i++)b('ironwork',0,y+1.32,-6.13,1.36,.09,.13,0,0,i*PI/4)
  for(let i=0;i<-level;i++)b('gilt',i*.31-.23,y+2.27,-6.33,.16,.24,.06)
  platform(k,ctx,0,y,-1,.74,2.31,room)
  prop(k,ctx,room.cellars[-level-1][1],0,y+.74,-1)
  light('reading',[0,y+1.92,-1],0xffbf67,.88,4)
}

function nave(k,ctx) {
  const {b,c,o,r,s,light,lod}=studio(k,ctx)
  for(const u of sides) {
    for(const z of [-5.75,-1.13,3.56]){
      const x=u*3.26
      c('chalk',x,4.67,z,.27,.43,9.34)
      for(const y of [.29,6.42,9.16])c('gilt',x,y,z,.61,.54,.21)
      r('honey',[x,8.56,z],[0,10.78,z],.18)
      b('wine',x-u*.41,6.35,z,.1,3.4,1.56)
    }
    for(const z of [2.51,4.31]){
      b('oak',u*3.47,.46,z,3.32,.19,.54)
      b('ink',u*3.47,.83,z+.26,3.32,.76,.14)
      for(const j of sides)b('ink',u*3.47+j*1.38,.21,z,.21,.42,.41)
    }
  }
  corona(k,ctx,0,8.36,-6.71,2.39)
  o('gilt',0,10,0,3.15,.17,PI/2)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    r('gilt',[3.15*cos(a),10,3.15*sin(a)],[0,11.74,0],.063)
    s('sky',2.63*cos(a),10.26,2.63*sin(a),.51,.087,.51)
  }
  const hour=ctx.localHour??(typeof ctx.timeOfDay==='number'?ctx.timeOfDay:({day:12,noon:12})[ctx.timeOfDay])
  const beam=ctx.beam??(hour>=11.75 && hour<12.25)
  if(!beam||ctx.eternalNight||ctx.sunlit===false)return
  for(let j=0;j<10;j++) {
    const z=6-j*.86
    b('sun',0,.022,z,2.82,.031,.78)
    for(const u of sides)b('gilt',u*1.46,.031,z,.09,.034,.79)
  }
  if(lod)for(let j=0;j<7;j++) {
    const z=-2+j*1.18
    r('glass',[.63*cos(j*2),10,.41*z],[1.19*cos(j*2),.03,z],.15)
    for(let n=0;n<9;n++)s('sun',.98*sin(n+j),1+(n+.5*sin(j))*1.02,z*.62+.26*cos(n),.024)
  }
  for(const v of sides)light('sun'+v,[0,2,1.82+v*2.14],0xffedc4,4.8,5.6)
}

// 房契槽位是一基编号。跨过门洞的两格拆开绘制，绝不把两端取中点堵住入口。
export function furnish(k,ctx) {
  const {b,r,o,s,c,at}=studio(k,ctx)
  for(const {mod,slots} of ctx.furniture??[]) {
    if(!slots?.length)continue
    const zones=[]
    for(const {at:p,front} of slots) {
      const last=zones.at(-1)
      if(last && last.y===p.y && last.z===p.z && last.x+last.width===p.x) last.width++
      else zones.push({...p,width:1,front})
    }
    for(const {x,y,z,width,front} of zones) {
      const yaw=Math.atan2(front.x-x,front.z-z)
      at(x+(width-1)/2,y,z,()=>{
        const put=(name,h=0,size=.49)=>prop(k,ctx,name,0,h,0,size)
        const kit=(name,scale,h=0)=>k.add(name,{scale,y:h,tier:ctx.tier??2})
        const bench=(name)=>{
          b('ink',0,.33,0,.79,.66,.61)
          b('gilt',0,.69,0,.91,.081,.71)
          put(name,.73,.48)
        }
        const builds={
          darkroom(){
            b('ink',0,1,0,.94,2,.69)
            for(let j=-3;j<=3;j++)b('wine',.13*j,1,.36,.16,1.86,.13,0,.42*sin(j))
          },
          altar(){bench('reliquary');o('gilt',0,1.54,-.19,.31,.039)},
          workshop(){bench('hunterRack')},
          alchemy(){bench('cauldron')},
          clockwork(){bench('stationClock')},
          tailor(){bench('spindle')},
          storage(){kit('cabinet',.43)},
          lock(){bench('keys')},
          hearth(){kit('fireplace',[.39,.74,.79])},
          bath(){kit('bath',[.23,.68,.29])},
          study(){kit('bookcase',.44);b('oak',0,.56,.3,.9,.063,.38);prop(k,ctx,'codex',0,.61,.27,.36)},
          kitchen(){put('stove',0,.66);prop(k,ctx,'loaves',.09,.854,.07,.31)},
          guest(){kit('bed',[.5,.85,.39])},
          cellar(){put('tap',0,.7);o('gilt',0,.93,0,.34,.052,PI/2)},
          greenhouse(){put('herbs');k.vault('glass',0,.81,0,.47,.59);for(const u of sides)b('bronze',u*.42,.39,0,.06,.82,.08)},
          lamp(){c('bronze',0,.49,0,.073,.2,.98);put('lantern',.98,.78)},
          chime(){b('ink',0,.95,-.19,.084,1.9,.12);b('oak',0,1.84,0,.83,.09,.36);for(let j=-2;j<=2;j++)c('gilt',.16*j,1.49,.09,.037,.047,.66+.08*j)},
          seal(){b('patina',0,.76,0,.95,1.52,.23);for(let j=0;j<5;j++)b('bronze',0,.17+j*.29,.13,.95,.06,.087)},
          vault(){b('ironwork',0,.46,0,.9,.92,.82);o('bronze',0,.47,.42,.25,.042);s('gilt',0,.47,.46,.073)},
          bed(){put('cot',0,.42);prop(k,ctx,'roll',0,.36,0,.31)},
          phonograph(){bench('gramophone')}
        }
        const draw=builds[mod.replace(/^mod\./,'')]
        if(typeof draw==='function')draw()
        else kit('cabinet',.44)
      },yaw,[width,1,1])
      k.contact(x+(width-1)/2,y,z,width,.89)
    }
  }
}

export function build(k,ctx) {
  const id=slug(ctx),room=rooms[id],layout=plan(id)
  const level=ctx.floor??Math.ceil((ctx.at?.y??0)/3)
  if(room.cellars && level<0){
    cellar(k,ctx,room,layout,Math.max(-3,Math.floor(level)))
    return layout
  }
  const {b,c,o,r,light,lod}=studio(k,ctx)
  const {wall,trim,tier}=room
  const item=(m,x,y,z,size=1,yaw=0)=>prop(k,ctx,m,x,y,z,size,yaw)
  const add=(kind,x,y,z,scale=1,yaw=0)=>k.add(kind,{x,y,z,scale,yaw,tier})
  const store=(kind,n,x=-6.65,y=3)=>{for(let j=0;j<n;j++)add(kind,x+j*2.06,y,-6.58,.93)}
  const rug=(x,y,z,w,d,m)=>{
    b(trim,x,y+.008,z,w,.016,d)
    b(m,x,y+.02,z,w-.18,.012,d-.18)
    if(lod)for(const u of sides)b('linen',x+u*(w/2-.22),y+.03,z,.041,.012,d-.53)
  }
  deck(k,ctx,room,0,room.cellars?-6:0)
  for(const f of layout.stairs)if(f.from===0)stair(k,ctx,f.path,f.to>0?'oak':'granite',trim)
  b(wall,0,3.39,-7,16,6.78,.25)
  b(room.floor,0,2.89,-5,16,.22,4)
  b('ink',-1.61,2.87,-2.84,12.78,.25,.49)
  for(const y of [3.12,3.93])b(trim,-1.61,y,-2.65,12.73,.095,.11)
  for(let j=0;j<=30;j++) c(j%5?'oak':trim,-7.86+j*.42,3.51,-2.65,.058,.082,.8,7)
  for(const u of sides) {
    b(wall,7.98*u,1.36,-1.91,.24,2.72,10.18)
    b('ink',u*7.98,.38,5,.23,.76,4)
    b('oak',u*7.98,2.76,-1.91,.31,.15,10.18)
    for(let j=0;j<3;j++) {
      const x=u*(1.27+2.63*j)
      b(trim,x,4.91,-6.78,.21,3.78,.26)
      b('ink',x,1.4,-6.74,.27,2.77,.32)
    }
  }
  for(let i=-2;i<=2;i++) {
    const x=i*2.61
    b(room.cellars?'ironwork':'sky',x,5.04,-6.84,1.68,2.53,.13)
    for(const y of [3.83,5.54,6.33]) b(trim,x,y,-6.72,1.82,.087,.14)
    if(lod)b(trim,x,5.12,-6.71,.074,2.51,.11)
  }
  for(const x of [-6.75,2.44])b('ink',x,1.34,-3.23,.31,2.7,.38)
  if(!room.cellars)rug(0,0,5.98,2.32,1.34,tier===3?'wine':'olive')
  room.stations.forEach(([,m,size,h],i)=>{
    const [x,y,z]=workpoints[i]
    platform(k,ctx,x,y,z,h,i===1?3.51:2.07,room)
    item(m,x,y+h,z,size)
    k.contact(x,y,z,i===1?3.91:2.36,1.49)
  })
  const salon=()=>{
    rug(-4,0,2.66,5.7,2.78,'wine')
    add('chair',-6.33,0,2.8,1,PI/2)
    add('chair',-2.22,0,2.8,1,-PI/2)
    add('chandelier',-4,5.3,2.76,.9)
  }
  const bedroom=()=>{
    add('bed',-6.68,0,1.81,.96)
    add('fireplace',-4.54,0,-6.34,.96)
    add('cabinet',6.68,3,-6.48,.94)
  }
  const detail={
    cathedral(){b('chalk',0,8.98,-7,15.99,4.5,.25);nave(k,ctx)},
    forbidden_vault(){store('bookcase',4);store('cabinet',4,-5.77,0);item('lantern',2.51,0,3.17)},
    inquisition_office(){store('cabinet',4);item('quill',.97,.82,-3,.66);for(const u of sides){b('wine',u*5.82,4.94,-6.44,1.31,3.38,.14);item('scale',u*5.73,3,-5.17)}},
    solar_academy(){
      store('bookcase',4)
      item('slateBoard',0,0,-5.37,1.21)
      for(let j=0;j<3;j++) {
        const z=2.39+j*1.28
        for(const u of sides){
          b('oak',2.77*u,.114+j*.097,z,3.04,.228+j*.194,1.23)
          b('ink',2.77*u,.61+j*.194,z+.13,2.78,.18,.47)
          b('oak',2.77*u,.93+j*.194,z-.39,2.97,.12,.4)
          item('codex',2.77*u,.99+j*.194,z-.39,.38)
        }
      }
      add('bookcase',-6.72,0,-.67,1,PI/2)
    },
    church_canteen(){for(let j=0;j<3;j++){add('table',-4.52,0,2.52+j*1.34,.91);item('porridge',-4.52,.76,2.52+j*1.34,.78)}for(let j=0;j<4;j++)item('roll',-6.6+2*j,3,-5.53);item('stove',-6.83,0,-.12)},
    mercy_hospital(){
      store('cabinet',3)
      for(let j=0;j<3;j++){
        add('bed',-6.48,0,-1.56+2.67*j,.88)
        b('linen',-6.33,1.24,-.41+2.67*j,2.52,2.1,.055)
      }
      platform(k,ctx,-4,0,-1.49,.85,2.13,room)
      item('mortar',-4.46,.86,-1.51,.71)
      item('syrup',-3.54,.86,-1.51,.58)
    },
    notary_house(){store('cabinet',3);arch(k,ctx,0,4.47,-6.55,1.71);item('quill',-1.07,.9,-3,.81);salon()},
    goldleaf_cafe(){for(let j=0;j<2;j++){add('furniture',-4.69,0,2.43+2.68*j,.81);item('coffee',-4.69,.68,2.43+2.68*j,.66)}add('piano',-5.87,3,-5.47,.86);item('gateau',1.17,.8,-3,.63);item('herbs',-6.87,0,-.21)},
    sheaf_tavern(){for(let j=0;j<5;j++)item('tap',-6.67+j*1.34,3,-6.13);add('fireplace',-6.91,0,3.32,.91,PI/2);add('furniture',-3.14,0,3.92,1.11);item('sheaf',2.84,0,-2.11)},
    wheatlamp_inn(){bedroom();item('nightBell',1.21,.58,-3,.91);for(let j=0;j<3;j++){add('bed',-6.67+j*2.31,3,-5.44,.86);item('lantern',-5.62+j*2.31,3,-6.21,.67)}},
    rail_station(){for(let i=0;i<3;i++){const x=-6.53+i*2.51;b('oak',x,.57,3.68,1.98,.24,.79);for(const u of sides)b('ironwork',x+u*.78,.26,3.68,.18,.52,.63)}for(const u of sides)item('signal',u*6,3,-5.14,.83);item('tickets',-4,3,-6.22)},
    old_station(){for(const u of sides){b('ink',u*3.73,1.27,-6.72,3.39,2.43,.08);arch(k,ctx,u*3.73,.85,-6.44,1.66,'oldRail');b('water',u*3.73,.013,-4.84,2.73,.026,3.51);item('railWheel',u*3.7,3,-5.83)}for(let j=0;j<7;j++)b('ink',-5.93,.023,-1.8+j*1.18,2.52,.049,.28);for(const u of sides)b('oldRail',-5.93+u*.73,.09,1.79,.14,.16,8.19)},
    hunters_guild(){for(let j=0;j<3;j++){item('hunterRack',-6.41+j*2.46,3,-6.19);item('trap',-6.12+j*1.61,0,4.23)}item('bounty',-6.78,0,-.86,.96,PI/2)},
    harvest_lottery(){for(let j=0;j<5;j++)item('ballots',-6.41+j*1.66,3,-5.82);for(let j=0;j<9;j++)o('gilt',-6+j*1.51,5.46,-6.53,.46,.054);item('crown',-5.91,0,.18,1.26)},
    manor_card_room(){salon();add('casinoTable',-4.33,3,-5.43,1.16);add('roulette',-6.3,0,4.97);item('gramophone',-6.71,0,-.42)},
    'p.dorm_bunk'(){for(let j=0;j<2;j++){add('bed',-6.61,0,.08+2.56*j,.82);add('bed',-6.61,1.44,.08+2.56*j,.82)}for(const z of [-1,1.23,3.56])for(const x of [-7.34,-5.91])b('ink',x,1.47,z,.11,2.94,.12);item('wash',-3.4,0,-4.22)},
    'p.brick_flat'(){bedroom();item('herbs',-3,0,-3.64);item('copybooks',1.12,.76,-3,.71);add('chair',-2.36,0,-2.41,.96)},
    'p.mill_cottage'(){bedroom();item('sheaf',-2.76,0,-3.53);item('stove',-5.94,0,-2.15);for(let j=0;j<3;j++)item('flourBag',-4.7+j*1.22,0,-4.8)},
    'p.bread_rowhouse'(){bedroom();item('stove',-6.56,0,-1.04);item('flourBag',-2.57,0,-3.63);add('chair',2.29,0,-3,.93)},
    'p.manor_house'(){bedroom();salon();add('piano',-5.82,0,-3.85,1.03);item('hat',1.32,.84,-3,.47);item('crown',-2.95,0,-4.35)}
  }
  detail[id]()
  if(id.startsWith('p.'))furnish(k,{...ctx,tier})
  light('gallery',[1,5.32,-4.89],0xffcf8a,.92,5.8)
  return layout
}
