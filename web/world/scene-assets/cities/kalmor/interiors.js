import {emitLight,studio,sides,tau,motion} from './materials.js'
import {put,gear,fire,fumes,flume} from './props.js'

const rooms={
  axis_cathedral:{
    floor:'lavaRock',wall:'flue',
    stations:[['motherIcon','铁母像',1,0],['flywheel','主轴齿盘',1.27,.33],['escapement','校准台',1.04,.48]],
    dress(k,ctx) {
      k.box('wine',0,.012,2.44,2.24,.024,8.68)
      for(const s of sides){
        for(const z of [2.09,5.27]){
          k.box('resin',s*3.28,.28,z,2.51,.56,.46)
          k.box('cog',s*3.28,.57,z,2.51,.061,.53)
        }
        put(k,'beacon',s*6.44,0,5.67,1.19)
      }
      for(const [x,r,speed] of [[-2.67,1.78,.103],[.02,.89,-.206],[-5.36,.89,-.206]]){
        k.rod('cast',[x,4.84,-6.71],[x,4.84,-5.76],.18)
        motion(k,ctx,'litany'+x,[x,4.84,-6],(t,p=0)=>gear(t,0,0,0,r,r>1?26:13,-p),sec=>({spin:speed*sec}))
      }
    }
  },
  glassworks_great:{
    floor:'clinker',
    stations:[['moldRack','模具架',1,0],['hotBench','吹制炉',1,0],['coolingShelf','冷却架',1,0]],
    dress(k,ctx) {
      for(const z of [-1,2.26,5.24]){
        put(k,'annealer',-6.9,0,z,1.33,tau/4)
        flume(k,[-7,1.53,z],[-7,4.57,z],.23)
      }
      put(k,'glassSand',-6.51,3,-4.07,1.19)
      fire(k,ctx,'pot',0,.45,-2.63,.26)
      fire(k,ctx,'anneal',-5.9,.48,2.26,.53)
      k.cylinder('kiln',3.11,1,.44,1.23,1.51,2,14)
      k.ring('cast',3.11,2,.44,1.22,.17,tau/4)
      fire(k,ctx,'melt',3.11,2,.44,.89)
      for(let j=0;j<4;j++)put(k,'ampoules',-6.34+2*j,3,-5.91,1.22)
    }
  },
  seal_mint:{
    stations:[['foundryScale','铅锭秤',1,0],['sealPress','验印机',1.17,.31],['sealSafe','双封柜',1,0]],
    dress(k){
      for(const z of [1.82,4.21])put(k,'piston',-6.28,0,z,1.67)
      k.box('cast',-6.27,3.01,3.01,1.22,.34,4.1)
      k.box('patina',3.12,.42,0,1.7,.84,4)
      for(let j=-1;j<=1;j++)put(k,'bellJar',3.1,.84,1.29*j)
      for(const x of [-6,-3.41,-.82])put(k,'cargoSeal',x,3,-5.74)
    }
  },
  seven_hall:{
    floor:'lavaRock',wall:'clinker',
    stations:[['councilChair','七厂席',1,0],['agenda','议程板',1,0],['writ','回收册']],
    dress(k){
      for(let i=0;i<7;i++){
        const a=i*.43-1.29,x=-3.02+3.58*Math.sin(a),z=-3.68-2.26*Math.cos(a)
        k.add('chair',{x,y:3,z,yaw:-a,tier:3})
        k.box('wine',x,5,-6.63,.86,2.9,.11)
        gear(k,x,5.52,-6.43,.38,9+i)
      }
      for(const s of sides){
        k.box('axle',s*3.76,.52,2,2.87,1.04,1)
        put(k,'stampingSet',s*3.76,1.04,2)
        for(let j=-1;j<=1;j++) k.add('chair',{x:s*3.76+j,y:0,z:3.09,tier:2})
      }
      k.add('chandelier',{y:6,z:1.35,scale:1.41})
    }
  },
  guild_academy:{
    stations:[['writ','学徒册'],['workbench','装配台',1,0],['councilChair','考官席',1,0]],
    dress(k){
      k.add('lecture',{x:-4.73,z:4.23,scale:.77})
      for(const x of [-5.68,-2.47,.41]){
        k.add('cabinet',{x,y:3,z:-6.2})
        gear(k,x,4.24,-5.79,.61,16)
      }
      put(k,'blueprint',-4.64,.86,4)
      put(k,'piston',3.24,0,1.29,1.34)
      put(k,'resistors',3.39,0,-1.21,1.46)
      k.box('patina',0,1.51,-5.57,3.51,1.86,.12)
      gear(k,0,1.63,-5.42,.67,12)
    }
  },
  prosthetic_atelier:{
    floor:'clinker',wall:'patina',
    stations:[['caliper','量尺'],['mainspring','发条台',1.12],['hingeHand','义肢架',1.14]],
    dress(k){
      k.add('anatomy',{x:-4.72,z:3.45,scale:1.35})
      k.rod('cast',[-6.62,0,3.45],[-6.62,3.53,3.45],.085)
      k.rod('cast',[-6.62,3.53,3.45],[-4.69,3.23,3.45],.085)
      k.cylinder('amber',-4.63,3.08,3.45,.13,.54,.34)
      for(const x of [-5.37,-2.53]) {
        k.add('cabinet',{x,y:3,z:-6.16})
        put(k,x<-3?'hingeHand':'kneeJoint',x,3.2,-5.59,1.26)
      }
      k.add('bed',{x:3.19,z:1.12,tier:2})
      put(k,'surgeonKit',-4.71,1.85,3.44,.72)
      put(k,'aetherValve',-6.83,0,.77,1.37)
    }
  },
  gun_foundry:{
    wall:'flue',
    stations:[['revolver','枪匣',1.4],['vise','试装钳'],['optics','瞄具柜',1,0]],
    dress(k){
      for(let i=0;i<3;i++)put(k,'gunRack',-5.83+i*2.57,3,-5.89,1.1)
      k.box('patina',-4.56,.46,4,4.26,.92,1.48)
      put(k,'caliper',-5.46,.92,3.98)
      put(k,'blueprint',-3.49,.92,3.98)
      put(k,'anvil',3.01,0,1.08,1.46)
      put(k,'target',3.52,0,-1.68)
    }
  },
  slagpit_arena:{
    floor:'lavaRock',wall:'flue',
    stations:[['bettingCage','押注牌',1,.29],['ringGate','斗坑',1,0],['councilChair','看台',1,0]],
    dress(k,ctx){
      const x=-4.46,z=4.14
      k.box('wine',x,.22,z,4.81,.44,3.91)
      for(const s of sides)for(const p of sides)k.cylinder('cast',x+s*2.36,1,z+p*1.89,.078,.091,1.54)
      for(const y of [.78,1.16,1.57]) for(const s of sides){
        k.rod('bone',[x-2.36,y,z+s*1.89],[x+2.36,y,z+s*1.89],.035)
        k.rod('wine',[x+s*2.36,y,z-1.89],[x+s*2.36,y,z+1.89],.041)
      }
      put(k,'gong',-6.67,0,1.23)
      k.add('casinoTable',{x:3.11,z:1,yaw:tau/4})
      for(let i=0;i<6;i++)k.add('chair',{x:-6.48+i*1.22,y:3,z:-5.12})
      put(k,'wheelBets',3.14,0,-1.74,1.16)
      motion(k,ctx,'oddWheel',[3.14,.91,-1.74],m=>{
        for(let i=0;i<8;i++){
          const a=i*tau/8
          m.box('cog',.31*Math.sin(a),.048,.31*Math.cos(a),.031,.055,.32,0,a)
        }
        m.ball('bone',.17,.08,-.29,.034,.034,.034)
      },t=>({yaw:t*1.49}))
    }
  },
  smoke_tavern:{
    wall:'flue',floor:'resin',
    stations:[['councilChair','工人座',1,0],['sootTrough','脱灰槽',1,0],['mugShelf','酒架',1,0]],
    dress(k){
      for(const z of [1.26,3.14,5.02])put(k,'brewer',-6.89,0,z,1.29,tau/4)
      for(const x of [-3.59,3.09]){
        k.add('table',{x,z:2.02})
        k.add('chair',{x,z:3.13})
        put(k,'mugs',x,.85,2.02)
      }
      k.add('piano',{x:-4.76,y:3,z:-5.52})
      k.add('fireplace',{x:-1.73,y:3,z:-6.26})
    }
  },
  darkroom_lets:{
    wall:'flue',floor:'slag',dark:true,
    stations:[['curtain','遮光布',1,0],['shutter','遮光闸',1,0],['observation','观测台']],
    dress(k){
      for(const x of [-6.47,-4.43,-2.39])put(k,'curtain',x,3,-6.25)
      for(const z of [2.19,4.25])put(k,'curtain',-5.84,0,z,1.04,tau/4)
      k.box('wine',3.1,.031,.37,2.96,.062,3.24)
      for(const r of [.48,.83,1.18]) k.ring('axle',3.1,.11,.37,r,.033,tau/4)
      put(k,'resistors',-4.39,.03,4.47)
    }
  },
  doll_underground:{
    wall:'flue',
    stations:[['changingChest','换装箱',1,0],['blueprint','货运图'],['falseFloor','夹舱',.81,0]],
    dress(k){
      for(const x of [-6.78,-5.23])k.box('cast',x,.055,2,.14,.11,9)
      put(k,'freightCart',-6,.23,3.36,1.45,tau/4)
      for(const x of [-5.36,-2.61])k.add('bed',{x,y:3,z:-5.41,tier:1})
      put(k,'curtain',-4.09,3,-3.65)
      put(k,'forgeMask',3.39,0,1)
    }
  },
  doll_lab:{
    wall:'patina',floor:'clinker',
    stations:[['copperCot','铜壳床',1,0],['surgeonKit','拆检台'],['registerSafe','记录柜',1,0]],
    dress(k){
      for(const x of [-5.42,-2.42,.41]) {
        k.add('cabinet',{x,y:3,z:-6.08})
        put(k,'bellJar',x,3.06,-5.21,1.44)
      }
      k.add('anatomy',{x:-4.48,z:3.82,scale:1.29})
      put(k,'hingeHand',-4.49,1.21,3.82)
      put(k,'piston',3.21,0,.61,1.56)
      flume(k,[3.23,2.64,.57],[3.23,2.64,-6.4],.14)
    }
  },
  lava_baths:{
    wall:'clinker',floor:'lavaRock',
    stations:[['changingChest','浴衣箱',1,0],['bathPump','热泉阀',1.19,0],['restBed','静卧台',1,0]],
    dress(k,ctx){
      k.add('bath',{x:-4.81,z:3.81,scale:1.26})
      k.add('bath',{x:3.11,z:1.09,scale:.74})
      fumes(k,ctx,'soak',-4.89,.89,3.81,.88,true)
      for(const x of [-6.39,-3.41,-.49]){
        k.box('resin',x,3.26,-5.69,2.62,.52,1.16)
        put(k,'bathSalts',x,3.52,-5.69)
      }
      flume(k,[-7.38,.71,-1],[-7.38,.71,6])
    }
  },
  rail_station:{
    stations:[['punchClock','车票柜',1,.42],['goodsScale','货运磅',1,0],['railMap','矿轨沙盘']],
    dress(k,ctx){
      for(const x of [-6.99,-5.7]) k.box('cast',x,.056,1.19,.18,.112,10.71)
      for(const z of [2.18,5.12])put(k,'freightCart',-6.34,.21,z,1.15,tau/4)
      for(const x of [-5,-1.81]) k.add('clockFace',{x,y:4.91,z:-6.35,scale:1.15})
      put(k,'piston',3.37,0,.65,1.29)
      fumes(k,ctx,'rail',3.4,2.16,.65,.58,true)
    }
  },
  ember_inn:{
    wall:'resin',
    stations:[['cargoSeal','行装架',1,0],['writ','旅馆柜台'],['restBed','隔灰卧床',1,0]],
    dress(k){
      k.add('fireplace',{x:-7.14,z:2.47,yaw:tau/4})
      k.add('table',{x:-4.11,z:3.81,tier:2})
      put(k,'soupVat',-4.11,.89,3.81,.81)
      for(const x of [-5.83,-3.21])k.add('bed',{x,y:3,z:-5.37,tier:2})
      put(k,'brewer',3.14,0,-.33)
    }
  },
  slag_shack:{
    wall:'flue',floor:'resin',
    stations:[['ashBroom','清扫积灰',1,0],['soupVat','分享炖菜',1,.21],['ingots','存放废金属']],
    dress(k){
      k.add('bed',{x:-6.81,z:2.91,tier:1,scale:.84})
      put(k,'cargoSeal',-4.22,3,-5.32)
      put(k,'forgeMask',3.39,0,1.27)
      k.box('clinker',-6.24,1.26,-6.44,1.68,1.76,.15)
    }
  },
  worker_row:{
    wall:'kiln',
    stations:[['punchClock','调整换班闹钟',1,.35],['mugs','招待工友'],['cargoSeal','收纳工装',.91,0]],
    dress(k){
      for(const x of [-6,-3.41])k.add('bed',{x,y:3,z:-5.28,tier:1})
      k.add('table',{x:3.19,z:1.52,tier:1})
      put(k,'soupVat',3.19,.86,1.52,.77)
      put(k,'brewer',-6.47,0,1.44)
      flume(k,[-7.5,.31,1.4],[-7.5,.31,6.16])
    }
  },
  artisan_loft:{
    wall:'patina',floor:'resin',
    stations:[['anvil','使用自宅锻台',1.16,0],['blueprint','展开客户图纸'],['hingeHand','陈列定制样件']],
    dress(k,ctx){
      put(k,'annealer',-6.78,0,1.81,1.2,tau/4)
      fire(k,ctx,'work',-6.17,.52,1.82,.29)
      k.add('bed',{x:-.46,y:3,z:-5.17,tier:3})
      k.add('table',{x:3.18,z:1.16,tier:3})
      put(k,'mainspring',3.18,.85,1.16)
      put(k,'tongs',-6.21,0,.38)
    }
  },
  basalt_mansion:{
    wall:'lavaRock',floor:'clinker',
    stations:[['stampingSet','签发私印'],['brewer','招待访客',1.04,0],['bellJar','保管收藏',1.27]],
    dress(k){
      k.add('bed',{x:-6.71,y:3,z:-5.26,tier:3,scale:.86})
      k.add('piano',{x:3.11,z:1.24,scale:1.01})
      k.add('fireplace',{x:-7.12,z:2.2,yaw:tau/4})
      k.add('chandelier',{x:-1.62,y:5.81,z:1.21,scale:1.3})
      k.box('wine',0,.016,1.12,2.31,.032,5.69)
      for(const s of sides)gear(k,s*3.42,5.52,-6.32,.79,18)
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
  const k=studio(raw,ctx),room=rooms[ctx.id.split('.').at(-3)]
  structure(k,room.wall??'kiln',room.floor??'resin','cast','axle')
  if(!room.dark) {
    for(const x of [-6.28,-3.7,-1.19,1.19,3.7,6.28]){
      k.box('cast',x,4.97,-6.79,1.66,2.37,.21)
      k.box('opal',x,4.97,-6.65,1.31,2.07,.13)
      for(const s of sides)k.box('axle',x+.29*s,4.97,-6.54,.08,2.15,.11)
    }
    for(const s of sides)put(k,'hazardLamp',s*1.61,.35,6.73,.97)
  }
  for(const s of sides){
    flume(k,[s*7.61,2.32,-6.51],[s*7.61,2.32,6.21],.141)
    k.rod('cast',[s*7.49,3,-6.53],[s*7.49,6.42,-3.15],.18)
  }
  if(!room.dark) {
    put(k,'hazardLamp',-1.94,2.89,-3.19,.91)
    emitLight(ctx,{id:'mantle',position:[-1.92,3.26,-2.93],color:0xff9c4d,
      intensity:3.7,distance:6.2,pulse:.061,frequency:2.8})
  }
  room.dress(k,ctx)
  return stations(k,ctx,room,'resin','cog')
}
