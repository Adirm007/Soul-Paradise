import {emitLight,studio,sides,tau} from './materials.js'
import {put,pipe,plume} from './props.js'

const rooms={
  central_furnace:{
    stations:[['soulRack','封盏架'],['handwheel','主阀',1.28],['pressure','回路压表',1.19]],
    dress(k,ctx){
      for(const x of [-6.18,3.45]){
        k.cylinder('enamel',x,1.27,-1.02,1,1.11,2.54,14)
        for(const y of [.4,1.9,2.41])k.ring('feed',x,y,-1.02,1.04,.087,tau/4)
        pipe(k,[x,2.5,-1],[x,4.7,-1],.27)
        put(k,'calorimeter',x,.52,.06,1.12)
        if(ctx.heatOn!==false)plume(k,ctx,'relief'+x,x,4.74,-1,.62)
      }
      put(k,'spanner',-3.14,3,-4.72,1.56)
      pipe(k,[-6,3.4,-5.8],[1.3,3.4,-5.8],.25)
    }
  },
  heat_committee:{
    stations:[['noticeBoard','轮供公告',.95,0],['ticketPress','暖票压印机'],['ledger','配给账']],
    dress(k) {
      put(k,'sunSeal',0,3.4,-6.34,1.69)
      for(let i=0;i<5;i++) {
        k.box('oxblood',-6.19,.52,i*.91-1.33,1.02,1,.68)
        put(k,'calorimeter',-6.18,1.02,i*.91-1.33,.71,tau/4)
      }
      k.add('bookcase',{x:-4.2,y:3,z:-6.21})
      k.add('chandelier',{x:2,y:5,z:1})
    }
  },
  boiler_union:{
    stations:[['petition','工人联署'],['closedLoop','争议铜管'],['unionBoard','示威名单',1,0]],
    dress(k) {
      for(const x of [-6.6,-4.91,-3.22]) {
        put(k,'cloak',x,3,-5.98,.91)
        k.box('felt',x,3.22,-5.17,1.46,.44,.56)
      }
      put(k,'radiator',-7,.15,2,1.33,tau/4)
      put(k,'logBin',3.38,0,-1.42)
      k.add('table',{x:3,z:1})
      put(k,'tankards',3,.84,1)
    }
  },
  whitefire_parish:{
    wall:'enamel',floor:'underIce',
    stations:[['votive','捐灯架'],['sunSeal','白火祭坛',1.24,.39],['ledger','祷文册']],
    dress(k){
      for(const s of sides)for(const z of [-1.44,2.31,5.27]){
        k.box('barkSeal',s*3,.31,z,1.99,.54,.37)
        k.box('enamel',s*3,.61,z,2,.12,.39)
      }
      for(const x of [-5,-2.5,0])k.add('stainedWindow',{x,y:3.09,z:-6.52,w:2,h:2.98})
      put(k,'sunSeal',-2.47,3.52,-6.13,1.32)
    }
  },
  cable_station:{
    stations:[['postScale','寄件秤'],['bell','站铃',1.49],['serviceTools','检修台']],
    dress(k){
      for(const x of [-5.6,-2.96,-.32])put(k,'mailSlot',x,3,-6.21,1.28)
      for(const z of [-1.62,1.67,4.81])put(k,'cableReel',-6.53,0,z,1.6)
      put(k,'sled',3,0,1,1.36)
      k.rod('hoist',[3.11,4,-3.1],[3.11,4,1],.116)
      put(k,'bell',3.11,2.84,1,1.27)
    }
  },
  ration_hall:{
    stations:[['ticketBox','票根箱'],['rationScale','配给秤',1.12],['ledger','余粮册']],
    dress(k){
      for(let i=0;i<3;i++){
        k.add('barrelStack',{x:-6.55,z:-1.05+i*2.43})
        put(k,'stew',-6+i*2.42,3,-5.46,1.49)
      }
      k.add('table',{x:3,z:1.05})
      put(k,'kettle',3,.86,1.05)
    }
  },
  steam_sauna:{
    floor:'underIce',
    stations:[['locker','更衣柜',1,0],['bathTap','汤池阀'],['pineBench','松木长凳',1,0]],
    dress(k,ctx){
      put(k,'saunaStove',-6.55,0,-.64,1.13)
      k.add('bath',{x:-5.66,z:4.29,scale:.91})
      k.add('bath',{x:3.02,z:-.08,scale:.69})
      plume(k,ctx,'pool',-5.65,.72,4.29,1)
      for(const x of [-6,-3.51,-1]) {
        k.box('barkSeal',x,3.28,-5.74,2.38,.56,1.25)
        put(k,'towels',x,3.56,-5.74)
      }
      put(k,'kettle',-6,0,1.04,1.7)
    }
  },
  furnace_school:{
    stations:[['noticeBoard','课表',.94,0],['trainingValve','演示阀'],['examKit','考核桌']],
    dress(k) {
      k.add('lecture',{x:-6.42,z:2.67,yaw:tau/4,scale:.44})
      k.add('cabinet',{x:-5.14,y:3,z:-6.09})
      put(k,'tripod',-2.23,3,-5.52,1.52)
      put(k,'oreBasket',3.28,0,1.66)
      put(k,'radiator',3.39,0,-.7,1.21)
      k.box('felt',0,1.73,-5.68,3.65,1.46,.15)
      for(let i=-3;i<4;i++)k.box('rime',i*.4,1.65+.23*Math.cos(i),-5.55,.06,.58+.12*i,.04)
    }
  },
  heat_ticket_den:{
    floor:'barkSeal',
    stations:[['chipsDesk','暖票柜',1,0],['cards','牌桌',1.45],['ledger','兑付账']],
    dress(k) {
      k.add('casinoTable',{x:-5,z:3.74})
      k.add('roulette',{x:3.17,z:1.17})
      put(k,'cards',-5,.99,3.74)
      for(const x of [-6,-4])k.add('chair',{x,z:4.98})
      k.add('piano',{x:-5,y:3,z:-5.5})
      k.add('chandelier',{x:-4,y:4,z:3.33})
    }
  },
  frostlamp_inn:{
    stations:[['locker','寄存柜',1,0],['ledger','前台'],['heatedCot','暖床',1,0]],
    dress(k){
      k.add('fireplace',{x:-7.14,z:1.74,yaw:tau/4})
      put(k,'antlers',-7,1.85,1.74,1.24,tau/4)
      k.add('table',{x:-4.99,z:4.24})
      put(k,'stew',-4.99,.89,4.24)
      for(const x of [-5.86,-3.12])k.add('bed',{x,y:3,z:-5.32,tier:2})
      put(k,'cloak',3,0,.38)
      put(k,'tankards',-4.32,.89,4.24,.7)
    }
  },
  ice_clinic:{
    wall:'enamel',
    stations:[['triage','挂号台'],['washBasin','换药盆'],['heatedCot','烘暖床',1,0]],
    dress(k){
      for(const x of [-6.13,-3.48])k.add('bed',{x,z:4.34,tier:2})
      for(const x of [-5.76,-3,-.22])k.add('cabinet',{x,y:3,z:-6.29})
      k.add('bath',{x:3,z:1,scale:.68})
      put(k,'towels',-6.62,.13,.48,1.24)
    }
  },
  mine_office:{
    floor:'underIce',
    stations:[['mineChart','矿难图'],['pickStand','领镐架',1.07,0],['coreTray','冻层样本']],
    dress(k){
      for(const x of [-6.26,-5.03]) k.box('hoist',x,.05,1.15,.13,.1,9)
      for(const z of [-1.56,2.47])put(k,'mineCart',-5.65,.19,z)
      k.add('table',{x:-4.6,y:3,z:-5.61})
      put(k,'coreTray',-4.6,3.88,-5.61)
      put(k,'flareCase',3.07,0,1.26)
    }
  },
  timber_bunk:{
    stations:[['logBin','添柴取暖',1,0],['radiator','查看夜间供暖',1.1,0],['pelts','铺设兽皮床褥']],
    dress(k,ctx){
      for(const y of [0,1.28])k.add('bed',{x:-6.76,y,z:3.47,tier:1,scale:.85})
      for(const x of [-7.39,-6.14])k.box('barkSeal',x,1,3,.11,2,.12)
      put(k,'snowshoes',3,0,1.47)
      put(k,'sled',-4,3,-5,1.2,tau/4)
      if(ctx.heatOn!==false)put(k,'saunaStove',-6.3,0,-1.6)
    }
  },
  ring_flat:{
    wall:'underIce',
    stations:[['kettle','生火煮茶',1.33],['calorimeter','调节岩室供暖'],['postBag','收存私物']],
    dress(k){
      k.add('fireplace',{x:-6.99,z:2,yaw:tau/4})
      k.add('bed',{x:-4.37,y:3,z:-5.37,tier:2})
      k.add('cabinet',{x:-1.52,y:3,z:-6})
      k.add('table',{x:3.1,z:1})
      put(k,'towels',3.1,.87,1)
    }
  },
  terrace_house:{
    wall:'oxblood',
    stations:[['cloak','更换斗篷',1,0],['silverLens','校准采光镜'],['travelClock','安排起居']],
    dress(k){
      k.add('piano',{x:-6.51,z:3.11,scale:.78})
      k.add('bath',{x:3.1,z:1,scale:.71})
      k.add('bed',{x:-.51,y:3,z:-5.4,tier:3})
      k.add('bookcase',{x:-6.71,y:3,z:-6.12,scale:.72})
      put(k,'antlers',-6.88,1.52,1.04,1.01,tau/4)
    }
  },
  ledge_suite:{
    wall:'enamel',floor:'enamel',
    stations:[['ticketPress','查私人配额'],['sunSeal','调整采光天窗'],['tripod','眺望井底',1.22,0]],
    dress(k) {
      k.add('bath',{x:-5.45,z:2.49,scale:.63})
      k.add('piano',{x:3.12,z:.63})
      for(const x of [-6.62,1.29]) k.add('bed',{x,y:3,z:-5.16,tier:3,scale:.78})
      k.add('chandelier',{x:-2,y:5.7,z:1.63})
      k.box('felt',-5.21,3.01,-5.08,5.6,.02,3.31)
      put(k,'votive',-7.07,0,1.21)
    }
  }
}

// 站位按街区装配约定，交互物放在视线前方而非脚下。所有坐标在挂点局部空间。
export const interiorLayout=Object.freeze({
  size:[16,14],door:[0,0,7],
  clearance:2.7,
  surfaces:[{floor:0,y:0,x0:-8,x1:8,z0:-7,z1:7},{floor:1,y:3,x0:-8,x1:8,z0:-7,z1:-3}],
  stairs:[{from:0,to:1,path:Array.from({length:21},(_,i)=>[6,i*15/100,3-i*30/100])}],
  aisles:[[[0,0,7],[0,0,1],[-4,0,1]],[[0,0,1],[0,0,-2]],
    [[0,0,4],[6,0,4],[6,0,3],[6,3,-3],[6,3,-4],[3,3,-4]]]
})
const faces=[[-4,0,1],[0,0,-2],[3,3,-4]]
export function zonesFor(id) {
  return rooms[id.split('.').at(-3)].stations.map(([prop,label],i)=>{
    const [x,y,z]=faces[i]
    return {id:id+'.zone.'+prop,label,prop,stand:[x,y,z],position:[x,y,z],front:[x,y,z],at:[x,y,z-1],target:[x,y+1,z-1],level:+(y>0)}
  })
}

function structure(k,wall,floor,trim,inlay) {
  k.box(floor,0,-.13,0,16,.26,14)
  k.box(floor,0,2.865,-5,16,.27,4)
  k.box(wall,0,3.28,-6.97,16,6.56,.22)
  for(const s of sides) {
    k.box(wall,s*7.92,1.45,0,.16,2.9,14)
    k.box(wall,s*7.92,4.7,-5,.16,3.6,4)
    for(const y of [.17,2.74,6.38]){
      k.box(trim,s*7.8,y,y>3?-5:0,.19,.22,y>3?4:14)
    }
    k.box(inlay,s*1.14,.008,2,.064,.016,10)
    k.box(trim,s*4.08,.16,6.86,5.8,.32,.28)
    k.box(inlay,s*1.37,.024,6.57,.12,.046,.79)
  }
  for(const x of [-7.55,-5,-2.5,0,2.5,5,7.55]){
    k.box(trim,x,3.27,-6.78,.22,6.54,.21)
    k.box(inlay,x,5.8,-6.68,.43,.21,.42)
  }
  for(const x of [-7.4,-2,2,7.4]){
    k.box(trim,x,1.4,-3.25,.25,2.8,.28)
    k.box(inlay,x,2.48,-3.25,.45,.33,.49)
  }
  // 下行面避开上廊护栏，楼梯与平台的交线在 Z=-3。
  for(let i=0;i<20;i++){
    const y=(i+1)*.15,z=3-(i+.5)*.3
    k.box(trim,6,y-.077,z,2,.154,.3)
    k.box(inlay,6,y-.018,z+.133,2.01,.036,.034)
    if(i%3===0)for(const x of [5,7])k.box(trim,x,y+.42,z,.084,.93,.087)
  }
  for(const x of [5,7]){
    k.rod(trim,[x,-.14,3],[x,2.86,-3],.11)
    k.rod(inlay,[x,.96,3],[x,3.96,-3],.058)
    k.box(trim,x,3.46,-3,.12,.96,.12)
  }
  k.box(trim,-1.42,2.9,-3,12.87,.26,.18)
  k.box(inlay,-1.42,3.93,-3,12.88,.086,.11)
  for(let i=0;i<=21;i++)k.box(trim,-7.6+i*.6,3.45,-3,.071,.93,.082)
  k.box(inlay,7.4,3.93,-3,.83,.086,.11)
  for(let i=0;i<3;i++)k.box(trim,7+i*.38,3.45,-3,.08,.92,.08)
}

function stations(k,ctx,room,trim,inlay) {
  const zones=zonesFor(ctx.id)
  for(const [i,zone] of zones.entries()) {
    const [x,y,z]=zone.stand,t=zone.target[2]
    const [,label,scale=1,base=.77]=room.stations[i]
    if(base) {
      k.box(trim,x,y+base*.5,t,1.96,base,.88)
      k.box(inlay,x,y+base-.03,t,2.11,.061,.95)
      for(const s of sides)k.box(inlay,x+s*.84,y+base*.49,t+.45,.064,base*.81,.069)
    }
    put(k,zone.prop,x,y+base,t,scale)
    k.contact(x,y,t,2.41,1.56)
    k.ring(inlay,x,y+.014,z,.43,.018,tau/4)
    if(typeof ctx.interaction==='function')ctx.interaction({...zone,label})
  }
  return {zones,...interiorLayout}
}

export function build(raw,ctx) {
  const k=studio(raw,ctx), room=rooms[ctx.id.split('.').at(-3)]
  structure(k,room.wall??'barkSeal',room.floor??'wood','hoist','feed')
  for(const x of [-6.37,-3.77,1.27,6.28]){
    k.box('hoist',x,4.92,-6.75,1.72,2.54,.17)
    k.box('floe',x,4.94,-6.62,1.51,2.27,.13)
    for(const s of sides)k.rod('rime',[x+s*.71,3.85,-6.54],[x-s*.71,6,-6.54],.044)
  }
  for(const s of sides){
    pipe(k,[s*7.63,.47,-6.4],[s*7.63,.47,6.42],.12,s<0?'feed':'returnPipe')
    put(k,'lamp',s*1.61,.35,6.73,.85)
  }
  const cold=ctx.heatOn===false
  if(!cold)put(k,'lamp',-1.81,2.86,-3.22,.94)
  emitLight(ctx,{id:'hearth',position:cold?[1.61,1.29,6.47]:[-1.81,3.39,-2.83],
    color:cold?0xf5a967:0xffbb71,intensity:cold?2.1:4.3,distance:cold?4:7,pulse:.071,frequency:2.8})
  room.dress(k,ctx)
  return stations(k,ctx,room,'barkSeal','brass')
}
