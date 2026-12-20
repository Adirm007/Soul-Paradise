import {studio,sides,tau,slug,motion} from './materials.js'
import {prop} from './props.js'
import {vapour} from './facades.js'
const {PI,sin,cos}=Math
export const rooms={
  'great_lighthouse':{wall:'rivet',floor:'deck',trim:'brasswork',tier:2,stations:[
    ['值守日志','ledger',1,0.81], ['透镜转台','lens',1.09,0.22], ['远望台','scope',1,0]
  ]},
  'lighthouse_furnace':{wall:'tar',floor:'rivet',trim:'rusted',tier:1,stations:[
    ['封盏计量表','gauge',1,0.72], ['白炉闸轮','valve',1.01,0.22], ['失踪者的油账','ledger',1,0.84]
  ]},
  'bridge_canteen':{wall:'reef',floor:'deck',trim:'indigo',tier:1,stations:[
    ['盛粥台','chowder',0.98,0.86], ['早饭桌','kettle',1,0.83], ['晒被石栏','quilt',0.88,0.1]
  ]},
  'customs_tower':{wall:'salt',floor:'cliff',trim:'brasswork',tier:3,stations:[
    ['登记簿','ledger',1,0.91], ['货税盘','scale',1.17,0.84], ['海商席','customsPress',1,0.81]
  ]},
  'chart_vault':{wall:'cliff',floor:'tar',trim:'jade',tier:2,stations:[
    ['航线针盘','compass',1,0.83], ['海图匣','seachest',1.22,0.47], ['铁库总账','ledger',1,0.83]
  ]},
  'anchor_tavern':{wall:'pitch',floor:'deck',trim:'signal',tier:1,stations:[
    ['招募板','odds',0.87,0], ['海员酒桌','rum',1.13,0.88], ['吊床','hammock',0.92,0]
  ]},
  'voyage_exchange':{wall:'reef',floor:'cliff',trim:'jade',tier:3,stations:[
    ['航次板','odds',0.88,0.31], ['押注柜','modelBoat',1.2,0.68], ['结算处','hourglass',1,0.87]
  ]},
  'notary_quay':{wall:'salt',floor:'deck',trim:'brasswork',tier:3,stations:[
    ['签章台','customsPress',0.89,0.83], ['双盘秤','counterweight',1.16,0.85], ['留档柜','ledger',1,0.91]
  ]},
  'quay_appraiser':{wall:'deck',floor:'shingle',trim:'jade',tier:2,stations:[
    ['残片柜','pearl',0.92,0.84], ['放大镜','loupes',1.08,0.77], ['估价册','ledger',0.91,0.83]
  ]},
  'blind_tide_hold':{wall:'tar',floor:'pitch',trim:'kelp',tier:1,stations:[
    ['死结绳','deadKnot',1,0.67], ['壁龛','shrine',1.18,0.18], ['焦油窗','tarPane',0.96,0]
  ]},
  'navigation_school':{wall:'reef',floor:'deck',trim:'indigo',tier:2,stations:[
    ['航海仪','compass',1,0.79], ['海图桌','chart',1.41,0.81], ['观星台','scope',0.94,0]
  ]},
  'tidewatch_inn':{wall:'deck',floor:'pitch',trim:'jade',tier:2,stations:[
    ['寄包栏','seachest',0.93,0.21], ['房匙架','keys',1,0.53], ['临海床','bunk',0.94,0]
  ]},
  'shanty_hall':{wall:'pitch',floor:'deck',trim:'signal',tier:2,stations:[
    ['点唱簿','ledger',0.94,0.85], ['船歌舞台','drum',1.39,0.25], ['舷灯包厢','lamp',1.22,0.71]
  ]},
  'p.net_loft':{wall:'pitch',floor:'deck',trim:'hemp',tier:1,stations:[
    ['晾网','net',0.93,0], ['分鱼桌','fish',1,0.74], ['渔具架','buoyRack',0.94,0]
  ]},
  'p.houseboat':{wall:'jade',floor:'deck',trim:'indigo',tier:2,stations:[
    ['舵轮','helm',0.87,0], ['航线餐桌','chart',1,0.79], ['船尾箱','seachest',1,0]
  ]},
  'p.cliff_cottage':{wall:'reef',floor:'deck',trim:'jade',tier:2,stations:[
    ['采珠台','pearl',0.91,0.79], ['茶桌','kettle',0.96,0.8], ['观潮台','scope',1,0]
  ]},
  'p.quay_rowhouse':{wall:'salt',floor:'deck',trim:'signal',tier:2,stations:[
    ['餐台','chowder',1,0.85], ['来客桌','conch',1,0.84], ['储物箱','seachest',0.99,0]
  ]},
  'p.merchant_villa':{wall:'reef',floor:'cliff',trim:'brasswork',tier:3,stations:[
    ['音乐室','concertina',0.91,0.88], ['接待厅','modelBoat',1,0.77], ['私藏柜','relic',0.92,0.7]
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

  return {zones,stairs,surfaces,door:[0,0,7]}
}

function companionway(k,ctx,room,path) {
  const {b,c,r,o,lod}=studio(k,ctx)
  // 两根深梁托起踏板，绳栏过末级与后甲板相接。
  for(let i=1;i<=20;i++) {
    const [x,y,z]=path[i]
    b(room.tier===3?'salt':'deck',x,y-.063,z+.15,2,.126,.304)
    b(room.trim,x,y-.048,z+.296,2.04,.081,.031)
    if(i%4===0||i===1)for(const u of sides) {
      c('rivet',6+u*.96,y+.45,z+.16,.051,.063,.95)
      if(lod)o('brasswork',6+u*.96,y+.92,z+.16,.086,.026,0,PI/2)
    }
  }
  for(const u of sides) {
    b('rivet',6+u*.87,1.32,0,.134,.235,6.79,Math.atan(.5))
    for(const y of [.59,1.01])r('hemp',[6+u*.96,y,3],[6+u*.96,y+3,-3],.041)
  }
}

function compartment(k,ctx,room,layout) {
  const {b,o,r,s,lod}=studio(k,ctx)
  const {wall,floor,trim}=room
  b(floor,0,-.12,0,16,.24,14)
  b(floor,0,2.89,-5,16,.22,4)
  b('pitch',-1.61,2.87,-2.84,12.78,.25,.49)
  b(wall,0,3.27,-7.02,16.24,6.54,.24)
  for(const u of sides) {
    b(wall,7.98*u,1.36,-1.61,.28,2.72,10.73)
    b('rivet',7.98*u,.38,5.36,.23,.76,3.29)
    for(const z of [-6.68,-3.12,.37,3.66]) {
      const h=z<-3?6.54:3.26
      b(trim,u*7.81,h/2,z,.31,h,.31)
      r('rivet',[u*7.8,h-1.26,z],[u*6.83,h,z],.102)
      b(trim,u*7.42,h,z,1.19,.18,.3)
    }
    b(trim,u*4.54,.006,6.93,6.88,.049,.11)
  }
  for(let j=0;j<5;j++){
    const x=-6.02+3.02*j
    b(trim,x,1.37,-6.84,.19,2.74,.27)
    o('rivet',x,4.98,-6.76,.92,.132)
    s(wall==='tar'?'tar':'surf',x,4.98,-6.73,.81,.81,.14)
    if(lod)for(let i=0;i<10;i++)s('brasswork',x+.929*cos(i*tau/10),4.98+.929*sin(i*tau/10),-6.62,.053)
  }
  for(let i=0;i<=10;i++) {
    const x=-7.92+1.26*i
    b('rivet',x,3.47,-2.65,.104,.97,.113)
    if(i%5===0)b('rivet',x,1.39,-3.17,.24,2.78,.24)
    if(i===10)break
    r('hemp',[x,3.84,-2.65],[x+.63,3.68,-2.65],.051)
    r('hemp',[x+.63,3.68,-2.65],[x+1.26,3.84,-2.65],.051)
  }
  if(lod)for(let i=0;i<21;i++)b('pitch',0,.002,-6.81+i*.66,15.79,.006,.029)
  companionway(k,ctx,room,layout.stairs[0].path)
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
          b('pitch',0,.33,0,.79,.66,.61)
          b('jade',0,.69,0,.91,.081,.71)
          put(name,.73,.48)
        }
        const builds={
          darkroom(){put('tarPane',0,.46);b('tar',0,.59,-.21,.93,1.18,.36)},
          altar(){put('shrine',0,.51);o('hemp',0,1.49,-.11,.28,.067)},
          workshop(){bench('harpoon')},
          alchemy(){bench('kettle')},
          clockwork(){bench('gauge')},
          tailor(){bench('net');r('brasswork',[-.43,.69,.26],[.41,.69,.26],.05)},
          storage(){kit('cabinet',.43)},
          lock(){bench('keys')},
          hearth(){put('furnace',0,.41);c('rivet',0,1.33,0,.16,.24,.46)},
          bath(){kit('bath',[.23,.68,.29]);o('brasswork',0,.61,0,.38,.044,PI/2)},
          study(){kit('bookcase',.44);b('deck',0,.59,.29,.91,.06,.41);prop(k,ctx,'ledger',0,.63,.29,.36)},
          kitchen(){bench('chowder');b('jade',0,1.37,-.36,.88,.081,.25)},
          guest(){put('hammock',0,.4)},
          cellar(){put('cask',0,.76);prop(k,ctx,'rum',0,1.04,0,.56)},
          greenhouse(){c('deck',0,.14,0,.38,.29,.29);for(const u of sides)s('kelp',u*.17,.53,0,.16,.34,.15);k.vault('glass',0,.61,0,.45,.5)},
          lamp(){c('jade',0,.51,0,.12,.23,1.02);put('lamp',1.02,.73)},
          chime(){b('pitch',0,.82,-.26,.096,1.64,.11);b('deck',0,1.63,0,.19,.12,.73);put('bell',.94,.53)},
          seal(){b('tar',0,.81,0,.92,1.62,.24);for(let j=0;j<3;j++)b('jade',0,.19+j*.59,.14,.92,.08,.091)},
          vault(){b('rivet',0,.59,0,.94,1.18,.69);o('rusted',0,.56,.36,.27,.057);s('brasswork',0,.56,.41,.076)},
          bed(){put('bunk',0,.41);prop(k,ctx,'quilt',0,.39,-.32,.39)},
          phonograph(){
            b('pitch',0,.41,0,.89,.82,.74)
            c('tar',0,.84,0,.32,.32,.057)
            r('brasswork',[-.32,.84,-.16],[-.13,1.23,-.16],.053)
            c('brasswork',-.13,1.41,-.16,.27,.054,.41)
          }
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
  const {b,o,r,s,c,light,lod}=studio(k,ctx)
  const {tier,trim}=room
  const item=(name,x,y,z,size=1,yaw=0)=>prop(k,ctx,name,x,y,z,size,yaw)
  const add=(kind,x,y,z,scale=1,yaw=0)=>k.add(kind,{x,y,z,scale,yaw,tier})
  const shelf=(name,n,y=3)=>{for(let j=0;j<n;j++)item(name,-6.47+2.21*j,y,-5.94,.95)}
  const rail=(x,z,n,name)=>{
    b('deck',x,.68,z,n*1.61,.181,1.32)
    for(const u of sides)b('pitch',x+u*(n*.805-.24),.31,z,.24,.63,1.19)
    for(let j=0;j<n;j++)item(name,x+(j-(n-1)/2)*1.61,.78,z,.81)
  }
  const mess=(x,z)=>{
    rail(x,z,2,'chowder')
    for(const u of sides)for(const v of sides)add('chair',x+u*.79,0,z+v*1.04,.86,v>0?PI:0)
  }
  const berth=()=>{
    add('bed',-6.74,0,1.91,.94)
    add('cabinet',6.69,3,-6.49,.88)
    b('indigo',-6.74,.021,1.91,2.01,.03,3.26)
    item('lamp',-6.72,0,-.16,.8)
  }
  compartment(k,ctx,room,layout)
  room.stations.forEach(([,name,size,h],i)=>{
    const [x,y,z]=workpoints[i],w=i===1?3.47:2.04
    if(h) {
      b(tier===3?'reef':'deck',x,y+h-.07,z,w,.14,1.09)
      for(const u of sides) {
        b('pitch',x+u*(w/2-.19),y+h/2,z,.22,h,.88)
        if(lod)b(trim,x+u*(w/2-.19),y+.08,z,.32,.14,.98)
      }
      b(trim,x,y+h-.114,z+.57,w,.14,.09)
    }
    item(name,x,y+h,z,size)
    k.contact(x,y,z,w+.34,1.49)
  })
  const details={
    great_lighthouse(){
      for(const u of sides){
        c('rivet',u*4.49,3.17,-4.39,.16,.27,6.34)
        item('gauge',u*3.14,0,-4.17)
        r('jade',[u*4.49,6.28,-4.39],[0,7.28,-5],.107)
      }
      if(ctx.beaconOn!==false){
        light('focus',[0,2,-2.32],0xcef7ff,3.2,6)
        motion(k,ctx,'prism',[0,4.86,-4.82],(q,t)=>{
          q.withTransform({yaw:t*.24},()=>{
            const {s,b,o}=studio(q,ctx)
            s('beacon',0,0,0,.78,1.14,.78)
            for(const u of sides){o('jade',u,0,0,1.31,.098,0,PI/2);b('fog',u*1.85,0,0,1.73,.74,1.39)}
          })
        },(g,t)=>{g.rotation.y=t*.24})
      }
      shelf('oiler',2)
    },
    lighthouse_furnace(){
      if(ctx.beaconOn!==false){
        item('furnace',-4.37,3,-5.19,1.94)
        light('burner',[-4.37,5.7,-3.36],0xd1f7ff,7.4,9,.15,1.54)
        vapour(k,ctx,[-4.37,8.21,-5.19])
      }else add('boiler',-4.37,3,-5.19,1.72)
      for(let j=0;j<3;j++){
        item('oiler',-6.59,0,1+j*1.34)
        r('rusted',[-7.47+j*.24,1,-6.42],[-7.47+j*.24,6.38,-6.42],.125)
        r('rusted',[-7.47+j*.24,6.38,-6.42],[-4.38,6.38,-5.19],.125)
      }
      for(const x of [-6,0,6])s('tar',x,4.98,-6.5,.86,.86,.17)
    },
    bridge_canteen(){mess(-4.37,3.56);rail(-5.34,-4.91,2,'fish');shelf('quilt',3);vapour(k,ctx,[.54,1.84,-3]);item('salt',-6.67,0,-.47)},
    customs_tower(){
      for(const u of sides){b('indigo',u*3.31,5,-6.51,2.31,3.14,.09);item('anchor',u*3.31,3.47,-6.29,.97)}
      rail(-4.38,3.33,3,'scale');shelf('seachest',3,0);item('flag',-6.77,3,-4.98)
    },
    chart_vault(){
      shelf('seachest',4);rail(-4.56,3.72,3,'tubes');item('chart',0,1.68,-3,.95)
      for(let i=-5;i<6;i++)b('rivet',.36*i,1.31,-6.42,.11,2.62,.16)
      item('valve',0,0,-6.04);item('compass',-6.73,0,-.46)
      for(const x of [-6,-3,0,3,6])s('tar',x,4.98,-6.54,.83,.83,.18)
    },
    anchor_tavern(){mess(-4.6,3.56);shelf('cask',4);rail(-5.44,-5.52,2,'rum');item('anchor',-6.97,0,-.2);add('piano',-2.69,0,-4.92,.84)},
    voyage_exchange(){
      shelf('odds',4)
      for(const u of sides){
        b('indigo',u*2.72,.038,2.93,2.94,.049,4.29)
        o('brasswork',u*2.72,.082,2.9,1.18,.045,PI/2)
        item('seachest',u*2.72,.1,2.91,.91)
      }
      item('helm',-6.72,0,-.65);rail(-4.74,-4.78,2,'dice')
    },
    notary_quay(){rail(-4.79,3.65,2,'ledger');shelf('seachest',4);add('cabinet',-6.76,0,-.79,.95,PI/2);item('flag',-2.84,0,-2.81)},
    quay_appraiser(){rail(-4.48,3.72,3,'conch');shelf('divingBell',2);for(const x of [-6.3,-4.1,-1.9])add('cabinet',x,0,-6.52);item('scope',-2.59,3,-4.91)},
    blind_tide_hold(){
      for(let i=0;i<5;i++){item('chain',-6+i*2.51,3.88,-6.38);item('deadKnot',-6+i*2.51,3.1,-6.41)}
      for(let i=0;i<3;i++)o('kelp',0,.024,2.79,1.22+i*.41,.036,PI/2)
      item('anchor',-6.42,0,-.54);item('tarJar',-4.21,0,4.21)
      light('votive',[0,1.98,-2],0x428986,.61,2.87)
    },
    navigation_school(){
      for(let j=0;j<3;j++)for(const u of sides) {
        const x=u*2.64,z=2.07+j*1.35
        b('deck',x,.82,z,2.43,.19,.71)
        for(const v of sides)b('rivet',x+v,.36,z,.12,.74,.42)
        item(j%2?'compass':'chart',x,.94,z,.42)
        add('chair',x,0,z+.56,.74,PI)
      }
      shelf('sextant',3);item('helm',-6.56,0,-1.31)
    },
    tidewatch_inn(){berth();for(const x of [-6.4,-3.72,-1.04]){add('bed',x,3,-5.29,.86);item('lamp',x+1,3,-5.39,.67)}item('bell',-3.38,0,3.27)},
    shanty_hall(){
      b('signal',0,.021,2.94,6.13,.033,5.48)
      for(let i=0;i<3;i++)o('brasswork',0,.048,2.84,1.01+i*.49,.034,PI/2)
      add('piano',-4.93,3,-5.28,1.33);item('concertina',-4,0,-1.41,.91)
      for(const x of [-6.83,-2.64])item('drum',x,3,-5.07)
      for(const u of sides)b('signal',u*5.92,5,-6.39,1.76,3.19,.18)
    },
    'p.net_loft'(){berth();item('coil',-3.22,0,2.73);item('net',-6.26,0,-5.39);rail(-3.39,-5.39,2,'salt')},
    'p.houseboat'(){berth();item('anchor',-6.43,0,-4.91);item('coil',-3.07,0,-4.76);item('compass',-3.22,0,2.92);add('chair',2.41,0,-2.76,.8)},
    'p.cliff_cottage'(){berth();item('flag',-2.87,0,-3.84);add('fireplace',-4.92,0,-6.31);item('conch',1.09,.8,-3,.51)},
    'p.quay_rowhouse'(){berth();mess(-4.6,-4.87);item('lamp',-2.94,0,-1.97);item('quilt',-6.34,0,-1.86)},
    'p.merchant_villa'(){berth();add('piano',-5.46,0,-4.88,1.06);item('compass',-2.63,0,-4.97);add('chandelier',0,5.74,1.69);for(const u of sides)add('chair',u*2.51,0,-2.5,.91,-u*PI/2)}
  }
  details[id]()
  if(id.startsWith('p.'))furnish(k,{...ctx,tier})
  if(room.wall!=='tar')light('aft',[3,5.63,-4.92],0xffc183,.97,5.97)
  return layout
}
