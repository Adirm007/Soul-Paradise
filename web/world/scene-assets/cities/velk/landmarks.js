import {emitLight,studio,around,sides,tau,localHour,lightingPreset,motion,detail} from './materials.js'
import {lotFrame} from '../../terrain-skin.js'
import {put,mains,pipe,icicles,lodgeRoof,reliefCap,snowLine} from './props.js'

function whiteFurnace(k,ctx) {
  const z=-9,hot=ctx.heatOn!==false
  k.contact(0,0,z,16,15)
  // 铸岩井座、白瓷保温鼓、上下两圈分水器和浮动排汽冠
  for(const [m,y,a,b,h] of [
    ['underIce',.8,6.2,7.6,1.6],['hoist',2,5.5,6.2,.8],['enamel',6.2,5.2,5.2,7.6],
    ['feed',10.6,4.1,5.3,1.2],['enamel',13,3.6,4,3.6],['hoist',15,3.85,3.65,.42],
    ['feed',16,1.95,3.8,1.6],['enamel',17.7,1.76,1.88,2.1],['hoist',18.8,2,2,.26]
  ]) k.cylinder(m,0,y,z,a,b,h,24)
  k.cylinder(hot?'daylight':'hoist',0,18.96,z,1.74,1.74,.12,24)
  for(const y of [3,5.5,8.7,9.7,12,14.4]) k.ring(y===5.5?'returnPipe':'feed',0,y,z,y<10?5.28:4-(y-11)*.1,y===5.5? .37:.18,tau/4)
  around(16,(x,d,a,i)=>{
    k.at(0,0,z,()=>{
      k.box('hoist',0,6,5.18,.32,8.1,.36)
      k.box(hot?'lampwick':'floe',.79,7.1,5.14,.78,2.18,.21)
      if(k.lod)for(const y of [3,5.5,8.7,9.7])k.ball('brass',0,y,5.59,.15,.15,.15)
      if(i%2===0) {
        k.rod('feed',[0,15,3.76],[0,17.7,1.92],.21)
        k.cylinder('feed',0,13.4,4.37,.23,.23,4.8,8)
        k.cylinder('hoist',0,15.81,4.37,.34,.36,.21,8)
        reliefCap(k,0,15.91,4.37,.84,hot)
      }
      if(i%2 && i!==1 && i!==15) {
        pipe(k,[0,1,6.72],[0,7,6.72],.41)
        pipe(k,[0,7,6.72],[0,9,5.31],.41)
        k.box('underIce',0,1,6.41,1.5,2,1.77)
      }
    },a)
  })
  for(const s of sides){
    pipe(k,[s*4,4.65,z],[s*8.24,4.65,z],.73)
    pipe(k,[s*8.24,-1,z],[s*8.24,13.5,z],.73)
    pipe(k,[s*8.24,13.5,z],[s*8.24,16,-17.1],.73)
    pipe(k,[s*6.2,.45,z],[s*6.2,.45,-1.2],.47,'returnPipe')
    k.box('hoist',s*1.4,1.72,-1.31,.51,3.44,1.4)
    k.add('pipes',{x:s*3.1,y:1.36,z:-2.76,scale:1.09,lights:false})
    k.add('boiler',{x:s*4.84,z:-3.41,scale:1.14,lights:false,remap:hot?{}:{cinder:'soot'}})
    snowLine(k,[s*4,4.65,z],[s*8.24,4.65,z],.73)
    if(hot) emitLight(ctx,{id:'boiler'+s,kind:'fire',position:[s*4.84,1.04,-2.12],color:0xff782a,intensity:1.15,distance:5.5,pool:2.28})
    put(k,'lamp',s*1.42,3.46,-1.26)
  }
  k.box('hoist',0,1.61,-1.55,2.8,3.22,.58)
  k.box('feed',0,3.23,-1.21,3.34,.27,1.2)
  k.add('doorFrame',{w:2.47,h:3.05,z:-1.05,mat:'iron',trim:'lacquer',remap:{wood:'lacquer'}})
  k.rod('feed',[0,5.32,-4],[0,5.32,-1.87],.67)
  put(k,'handwheel',0,3.79,-1.32,2.85)
  put(k,'sunSeal',0,11.45,-4.86,1.73)
  if(hot) {
    emitLight(ctx,{id:'whiteHearth',kind:'fire',position:[0,5.98,-2.48],color:0xffb365,intensity:1.37,distance:9,pool:3.9})
  } else {
    icicles(k,0,3.17,-.62,3.2,7)
  }
}

function cableStation(k,ctx) {
  k.box('underIce',0,-1,-8,19,2,16)
  k.box('barkSeal',0,-.1,-7,18.6,.2,14)
  for(const s of sides) {
    // 两座 X 形塔脚穿入倒挂的三角承架
    for(const z of [-2,-13.4]) {
      k.box('hoist',s*7.7,3,z,.55,18,.55)
      k.rod('hoist',[s*7.7,-6,z],[s*2.7,-1,z],.29)
      k.box('feed',s*7.7,.4,z,.97,.82,.97)
      for(let i=0;i<4;i++){
        k.rod('hoist',[s*7.7,3*i,z],[s*5.6,3*i+3,z],.14)
        k.rod('hoist',[s*5.6,3*i,z],[s*7.7,3*i+3,z],.14)
      }
      k.box('hoist',s*5.6,6,z,.43,12,.43)
      if(s<0) {
        k.box('hoist',0,11.66,z,16.8,.67,.7)
        k.box('bank',0,12.1,z,17,.27,.85)
      }
    }
    k.box('hoist',s*6.6,11.43,-7.7,2.7,.77,13.3)
    k.box('blueRoof',s*6.6,11.9,-7.7,3.19,.19,13.5)
    k.box('oxblood',s*6.56,1.87,-6.74,3.8,3.74,6.6)
    k.at(s*6.56,3.74,-6.74,()=>lodgeRoof(k,4.36,7.12,1.74))
    k.add('glassWindow',{x:s*6.56,y:1.34,z:-3.32,w:2.46,h:1.32,remap:{light:'paper'},lights:false})
    k.add('winch',{x:s*6.56,z:-1.26,scale:.69})
    emitLight(ctx,{id:'ticket'+s,position:[s*6.55,2,-2.84],kind:'lamp',color:0xffb15f,intensity:.61,distance:5.8,pool:2.44})
    put(k,'bell',s*4.8,9.29,-1.77,2)
    k.rod('feed',[s*4.8,10.84,-1.77],[s*4.8,11.54,-1.77],.095)
    put(k,'brake',s*3.89,0,-2)
  }
  icicles(k,0,11.42,-1.65,16,27)
  for(const s of sides) {
    const x=s*1.48
    for(const z of [-2,-13.4]){
      put(k,'cableReel',x,8.61,z,1.65,tau/4)
      k.box('hoist',x,10.56,z,.35,2.1,.4)
    }
    k.rod('hoist',[x,9.09,-.36],[x,9.09,-17.74],.146)
    k.rod('rime',[x,9.2,-.36],[x,9.2,-17.74],.087)
  }
  const h=localHour(ctx.timeOfDay,ctx)
  const running=ctx.cableRunning??(h>=10 && h<22 && !['storm','blizzard'].includes(ctx.weather?.kind??ctx.weather))
  // 车轮轴沿 X，滚动方向与两道 Z 向承索一致。两车反相停靠。
  for(const s of sides) {
    const drawBasket=t=>t.at(0,-3.49,0,()=>{
      t.add('cableCar',{mat:'lacquer',lights:false})
      t.box('bank',0,2.394,0,3.07,.1,1.78)
      t.box('paper',0,1.63,0,2.77,.79,.24)
      for(const p of sides) t.box('brass',1.41*p,.57,.92,.079,.63,.07)
    },tau/4)
    const pivot=[s*1.48,9.09,-7.7]
    if(running && k.lod>=2) motion(k,ctx,'basket'+s,pivot,drawBasket,t=>({z:s*4.12*Math.cos(.26*t)}))
    else k.at(pivot[0],pivot[1],pivot[2]+s*4.12,drawBasket)
  }
  k.contact(0,0,-8,18,15)
}

function gallery(k,ctx) {
  // X 桥面，中央梯口向 +Z 敞开。铆钉板穿接抛物线下弦与上拱。
  k.box('hoist',0,-.31,-4,19.9,.5,8)
  for(let i=0;i<40;i++)k.box('barkSeal',i*.5-9.75,-.06,-4,.477,.12,7.93)
  for(const z of [-.29,-7.71]) {
    for(const s of sides){
      k.box('underIce',s*9,-3.8,z,1.8,8.2,1.55)
      k.box('hoist',s*9,2.6,z,.44,6,.5)
      k.rod('hoist',[s*9,5.63,z],[s*9,5.63,-4],.21)
      const side=z<-1?1:-1
      detail(k,'street.lampPost.wall',{x:s*9,y:2.56,z:z+side*.25,yaw:side>0?0:tau/2},
        ()=>put(k,'lamp',s*9,2.37,z+side*.49,.83))
      emitLight(ctx,{id:'bridge'+s+'_'+side,position:[s*9,2.82,z+side*.91],kind:'lamp',
        color:0xffaf55,intensity:.92,distance:7.4,pool:3.15,drop:2.78})
    }
    const span=x=>1-x*x/81
    for(let i=-9;i<9;i++){
      k.rod('hoist',[i,-5+4.45*span(i),z],[i+1,-5+4.45*span(i+1),z],.22)
      k.rod('feed',[i,-.29,z],[i+1,-5+4.45*span(i+1),z],.094)
      k.rod('hoist',[i,5.36-2.5*span(i),z],[i+1,5.36-2.5*span(i+1),z],.12)
      if(z>-1 && i>=-2 && i<2) continue
      k.box('hoist',i,.54,z,.093,1.08,.1)
      k.box('rime',i+.5,1.09,z,1.01,.12,.16)
      if(i%2===0)k.rod('hoist',[i,.92,z],[i,5.36-2.5*span(i),z],.051)
      if(k.lod)k.ring('feed',i+.5,.61,z,.38,.034)
    }
    pipe(k,[-9.7,-.57,z],[9.7,-.57,z],.275,z<-1?'returnPipe':'feed')
    icicles(k,0,-.68,z,18,31)
  }
  for(const s of sides) snowLine(k,[s*9,5.63,-7.71],[s*9,5.63,-.29],.21)
}

// 石台、嵌盘和冰心依次露出雪面。环与辐在同一套十六分度上咬合。
const dialDeck=.105
function sunDial(k) {
  k.cylinder('underIce',0,dialDeck-.165,0,7.73,7.98,.33,32,0x50677e)
  k.cylinder('underIce',0,.08,0,4.73,4.81,.08,32,0x233955)
  k.cylinder('floe',0,.123,0,1.4,1.45,.042,32)
  for(const r of [1.43,4.65,7.28])k.ring('feed',0,.103,0,r,.095,tau/4)
  around(32,(x,z,a,i)=>k.at(0,0,0,()=>{
    k.box('underIce',0,.061,7.6,1.46,.16,.42,0,0,0,i%4?0x758595:0x425772)
    if(i%2) {
      if(k.lod) k.box('brass',0,.122,4.31,.074,.036,.29)
      return
    }
    // 方铜条转过 45 度，露出两条受光不同的棱面。
    const major=i%8===0
    const width=major?.16:.119
    k.box('brass',0,dialDeck,3.04,width,width,3.23,0,0,tau/8)
    k.box('brass',0,.155,major?3.87:4.22,.25,.054,.25,0,tau/8)
    if(major) k.box('brass',0,.118,7.03,.24,.052,.29,0,tau/8)
  },a))
}

function sunBrazier(k,hot) {
  k.cylinder('underIce',0,.12,0,.55,.62,.24,8)
  k.cylinder('hoist',0,.51,0,.31,.43,.66,8)
  k.cylinder('brass',0,.81,0,.43,.32,.13,8)
  k.cylinder('feed',0,1,0,.62,.36,.31,8)
  k.cylinder(hot?'cinder':'bank',0,1.16,0,.52,.48,.07,8)
  if(hot)for(const x of [-.24,0,.22]) k.cylinder('lampwick',x,1.27,x*.45,.014,.103,x?.24:.4,5)
}

function seats(k,ctx){
  const beam=lightingPreset(ctx.timeOfDay,ctx).shaft
  const hot=ctx.heatOn!==false
  k.at(0,0,-8,sunDial)
  for(const s of sides) {
    k.add('gasLamp',{x:s*6.87,y:dialDeck,z:-8,lights:false})
    emitLight(ctx,{id:'ring'+s,position:[s*6.87,dialDeck+2.46,-8],color:0xffba67,intensity:1.02,distance:8,pool:3.4})
  }
  around(16,(x,d,a,i)=>{
    if(i%4===0)return
    k.at(0,dialDeck,-8,()=>{
      if(i===6 || i===10) {
        k.at(0,0,5.93,()=>sunBrazier(k,hot))
        if(hot) emitLight(ctx,{id:'hearth'+i,kind:'fire',position:[x*5.93,dialDeck+1.38,-8+d*5.93],
          color:0xff913b,intensity:.56,distance:4.2,pool:1.68,drop:1.38})
        return
      }
      detail(k,'street.bench',{z:5.93,yaw:tau/2,w:1.9},()=>{
        for(const p of sides){
          k.box('hoist',p*.76,.29,5.93,.11,.58,.64)
          k.rod('hoist',[p*.76,.49,6.2],[p*.76,.89,6.39],.052)
        }
        for(let j=-1;j<=1;j++)k.box('barkSeal',0,.59,5.93+j*.26,1.91,.13,.24)
      })
      pipe(k,[-1.11,.89,6.39],[1.11,.89,6.39],.13)
      snowLine(k,[-1.11,.89,6.39],[1.11,.89,6.39],.13)
      if(beam && i%4===1) {
        k.cylinder('barkSeal',.62,.5,5.02,.29,.29,.12)
        for(const p of sides) k.box('hoist',.62+p*.17,.24,5.02,.1,.48,.31)
        if(k.lod)put(k,'kettle',.62,.56,5.02,.47)
      }
    },a)
  })
  if(beam) {
    // 5.5 米光束止于冰心。按较短的有效落差计光，避免高挂窗光的平方增益冲白冰面。
    emitLight(ctx,{id:'noon',kind:'window',shaft:true,direction:[0,-1,.12],position:[0,5.6,-8.655],
      color:0xffedc2,intensity:1.9,distance:8.6,drop:3.35,pool:2.75})
  }
}

export const landmarks={central_furnace:whiteFurnace,cable_station:cableStation,iron_gallery_bridge:gallery,sunbench_ring:seats}
export function build(k,ctx) {
  const id=ctx.id.split('.').at(-1)
  if(ctx.lot)return buildOnLot(studio(k,ctx),ctx,id)
  landmarks[id](studio(k,ctx),ctx)
}

// k 已位于门槛；无内景的两个服务点由 cityPlan 定位到 workface.front。
function buildOnLot(k,ctx,id) {
  const {w,d,z}=lotFrame(ctx.lot)
  if(id==='central_furnace') {
    // 复用白炉的瓷鼓、16 路配管和总阀。按炉基三轴校准，光源也用同一矩阵。
    const sx=w/18.2,sy=.82,sz=d/16.6,dz=1.05*sz
    const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
    const light=({position:[x,y,z],...opts})=>register?.({...opts,position:[x*sx,y*sy,z*sz+dz]})
    k.at(0,0,dz,()=>whiteFurnace(k,{...ctx,light}),0,[sx,sy,sz])
    k.add('doorFrame',{w:2.22,h:2.74,z:.09,mat:'castIron',trim:'velkRedLacquer'})
    for(const s of sides) {
      k.addModel('arch.chimneyStack.pipeBundle.h12',{x:s*w*.4,y:.04,z:-d*.83,w:1.4,d:1.51,h:s<0?10.8:14.6})
      pipe(k,[s*w*.4,6.35,-d*.83],[s*1.82,6.35,z],.21)
      k.at(s*2.35,0,-.53,()=>put(k,'heatMeter',0,0,0,.84))
    }
    k.ring('feed',0,15.5,z,.96,.08,tau/4)
    return
  }
  if(id==='cable_station') {
    const eave=ctx.lot.stories*3.25
    k.box('oxblood',0,eave*.5,z,w,eave,d)
    for(const s of sides) {
      const x=s*w*.375
      k.box('floe',x,1.57,z,w*.245,3.14,d+.18)
      for(const v of [-.19,-d+.22]) {
        k.box('hoist',x,eave*.58,v,.28,eave*1.19,.32)
        k.rod('hoist',[x,3,v],[s*1.38,eave,v],.15)
        k.rod('hoist',[s*1.38,3,v],[x,eave,v],.15)
      }
      k.addModel('arch.facadeBayRegional.velkCopperPipe.w45',{x:s*w*.286,y:0,z:.29,w:w*.31,h:3.2,d:.72,lights:false})
      k.add('glassWindow',{x:s*w*.24,y:3.65,z:.15,w:2.9,h:1.97,lights:false})
      put(k,'brake',s*w*.35,.08,.55,.8)
      put(k,'bell',s*w*.34,eave-.94,.54,.96)
    }
    k.add('doorFrame',{w:2.45,h:3.05,z:.12,mat:'darkWood',trim:'velkRedLacquer'})
    k.addModel(ctx.lot.roof,{y:eave,z,w:w+.53,d:d+.6,h:1.88,remap:{zincRoof:'velkRoofSnow'}})
    k.addModel('arch.liftShaft.cableWheel.h12',{x:w*.21,y:eave-2.65,z,w:3.35,d:3.9,h:9.35,yaw:tau/4})
    k.box('grate',0,3.14,.61,w+.17,.26,1.59)
    k.add('railing',{w:w-.28,z:1.31,y:3.26,mat:'castIron'})
    put(k,'travelClock',0,eave-.32,.43,1.68)
    icicles(k,0,3,1.33,w,18)
    emitLight(ctx,{id:'station',position:[0,4.8,.75],kind:'window',color:0xffb263,intensity:1.1,distance:6,pool:2.5})
    return
  }
  const service=ctx.lot.workface[0]
  const offset=Math.hypot(service.front.x-service.at.x,service.front.z-service.at.z)
  k.at(0,0,-offset,()=>{
    if(id==='sunbench_ring') {
      for(const s of [-1,0,1]) {
        const u=s*w*.318
        k.at(u,0,z+s*s*.17,()=>{
          put(k,'pineBench',0,0,0,.86)
          k.at(0,.23,-.46,()=>mains(k,w*.31,.09))
          if(s)put(k,s<0?'kettle':'tankards',.45,.55,0,.51)
        },-s*.17)
      }
    }else{
      put(k,'winchFrame',0,0,z,1.15)
      put(k,'handwheel',0,.51,z+.37,.74)
      put(k,'lamp',w*.39,.31,z,.79)
      k.addModel('street.signage.velkBracket',{x:0,y:2.55,z:.08,lights:false})
    }
  })
}
