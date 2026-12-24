import { sides, half, buildModel, kit } from './materials.js'
import { prop, gardenTree, rock, shrub, hanging, placed, streetUnit } from './props.js'
import { lotFrame } from '../../terrain-skin.js'
const {sin,cos,PI,hypot}=Math

// 屋面整体起翘，补厚檐底，寺院用铜绿翼角与鸱尾，町屋以灰瓦脊收边。
export function irimoya(g,w,d,y,rise,temple=false){
  g.b('ink',0,y-.081,0,w-.49,.29,d-.45)
  g.k.add(temple?'pagodaRoof':'hipRoof',{w,d,y:y-.08,h:rise+.33,tier:2,lights:false})
  for(const s of sides){
    const z=s*(d/2-.24)
    g.b(temple?'vermilion':'cedar',0,y-.181,z,w-.4,.16,.19)
    g.b(temple?'goldLeaf':'ridge',0,y-.088,z,w-.43,.046,.21)
    if(temple) {
      g.r('goldLeaf',[s*w*.22,y+rise-.03,-.77],[s*w*.22,y+rise+.4,.79],.092)
      g.r('vermilion',[s*w*.22,y+rise-.03,.77],[s*w*.22,y+rise+.4,-.79],.105)
    }
  }
}
function shrine(g){
  const {at,b,c,r,t,k,fine}=g
  at(0,0,-9.28,()=>{
    k.contact(0,0,0,19,16)
    b('rain',0,.59,0,15.8,1.18,12.6)
    b('cedar',0,1.24,0,16,.22,12.8)
    b('wine',0,4.21,-1,12.7,5.7,8.9)
    // 神社门轴 x=-14，右侧街阶西缘 x=-11.56。两扶手连同柱脚收在门轴两侧 2.4 m 内。
    const runWidth=4.34,railX=2.28
    g.model('arch.stepRun.stone',{y:0,z:7.85,w:runWidth,h:1.35,d:2.9,yaw:PI},()=>{
      for(let i=0;i<10;i++) {
        const h=(i+1)*.135
        b('ashlar',0,h/2,9.155-i*.29,runWidth,h,.29)
      }
    })
    for(const s of sides){
      for(let i=-3;i<=3;i++){
        const x=i*2
        k.add('paperWindow',{x,y:2.23,z:s*4.51-1,w:1.75,h:3.6,yaw:s>0?0:PI,lights:false,
          remap:i%2?{paper:'shoji'}:{}})
      }
      for(let i=-3;i<=3;i++){
        if(s>0 && i===0)continue
        const x=i*2.42,z=5.73*s
        c('rain',x,1.58,z,.51,.52,.42,8)
        c('vermilion',x,4.2,z,.29,.37,5.3,12)
        for(const y of [1.88,5.89,6.52]) c('goldLeaf',x,y,z,.392,.4,.13)
        for(let j=0;j<3;j++){
          b(j%2?'goldLeaf':'vermilion',x,6.1+j*.32,z,1.04+j*.51,.21,.66)
          b('wine',x,6.25+j*.32,z,.75,.18,1+j*.52)
        }
        if(i%2===0)prop(g,'crestLantern',x,5.71,z+.51*s,1.34)
      }
      for(let j=0;j<4;j++)b('vermilion',s*7.25,4.26,-3.6+j*2.4,.6,5.82,.54)
      for(const y of [1.6,2.27,6.51]){
        b('vermilion',s*7.76,y,0,.15,.19,12.6)
        b('vermilion',s*5.45,y,6.36,4.89,.18,.14)
      }
      for(let j=0;j<10;j++){
        const height=.135*(j+1)
        b('rain',s*railX,height/2,9.155-j*.29,.22,height,.29)
      }
      r('vermilion',[s*railX,1,9.14],[s*railX,2.28,6.39],.11)
      for(let j=0;j<=3;j++)c('wine',s*railX,.55+j*.425,9.14-j*.92,.079,.1,1)
      prop(g,'stoneLight',s*5,0,7.85,1.39)
      b('ink',s*.88,3.66,3.79,1.73,4.62,.17)
      t('goldLeaf',s*.49,3.18,3.93,.22,.047)
    }
    irimoya(g,18,14,7.28,3,true)
    at(0,0,5.7,()=>irimoya(g,8,5.1,6.07,1.69,true))
    // 拜殿正中以横梁跨过供箱，铃绪落在供箱侧面。
    b('wine',0,5.86,5.73,5.45,.32,.47)
    prop(g,'sacredRope',0,5.89,6.32,1.88)
    prop(g,'offeringBox',0,1.36,5.27,1.39)
    c('reed',1.56,4.22,5.87,.081,.1,3.03)
    c('goldLeaf',1.56,2.64,5.87,.13,.32,.44)
    if(fine)prop(g,'gohei',-3.9,1.38,4.88)
  })
  for(const s of sides)gardenTree(g,s*8.25,0,-3.29,s>0?'pine':'sakura',.69,s)
}

export function torii(g,big=false){
  g.k.add('torii',{tier:2,scale:[1.55,1.25,1],lights:false})
  if(big)for(const s of sides)hanging(g,s*2.54,4.26,.2,true,.71)
}
function toriiPath(g){
  const {at,b,r,k,lod}=g
  let last
  for(let i=0;i<36;i++) {
    const x=2.41*sin(i*.16),y=.165*(i+1),z=-.25-i*.49
    const yaw=-Math.atan(.787*cos(i*.16))
    b('ashlar',x,y/2,z,5.12,y,.62)
    if(i%7===0){
      const s=i%2?1:-1
      gardenTree(g,x+4.08*s,y-.23,z,'pine',.94,i)
      rock(g,x+3.38*s,y-.94,z,'l',1.04,i)
      shrub(g,x+2.76*s,y,z,i)
    }
    b('ridge',x,y,z+.217,5.09,.034,.095)
    if(i%3===1)at(x,y,z,()=>torii(g,i%12===1),yaw,i===1?1.12:.91)
    if(i%6===4&&lod)prop(g,'stoneLight',x+2.01*(i%12===4?1:-1),y,z,.69)
    if(last)for(const s of sides) r('lichen',[last.x+2.48*s,last.y,last.z],[x+2.48*s,y,z],.15)
    last={x,y,z}
  }
  k.contact(0,0,-9,10,16)
}

function station(g,ctx) {
  const {b,c,r,lod}=g
  b('port',0,.32,-2.04,19,.64,4.2)
  b('rain',0,.68,-2.04,19.3,.1,4.29)
  for(const x of [-8,-4,4,8]){
    c('ink',x,2.5,-1.91,.106,.19,4.81,8)
    for(const s of sides)r('tramGreen',[x,3,-1.91],[x,4.73,-1.91+s*1.73],.105)
    prop(g,'crestLantern',x,4.65,-.51,.9)
  }
  // 正堂在站台背侧，电车与架线的包络留在 z=-6.49。
  for(const s of sides){
    g.k.add('redBrick',{x:s*4.1,z:-12.37,scale:[1.36,1.36,1.46],tier:2,lights:false})
    g.k.add('glassWindow',{x:s*2.19,z:-9.64,y:3.96,h:2.1,remap:{light:'daylight'},lights:false})
    g.model('street.bench',{x:s*5,y:.73,z:-2.53},()=>b('cedar',s*5,1,-2.41,3.2,.51,.62))
  }
  g.k.add('pagodaRoof',{y:4.74,z:-2.03,w:18.9,h:1.36,d:4.32,tier:2})
  g.b('port',0,8.6,-12.23,4.37,3.71,4.9)
  g.k.add('clockFace',{y:9.01,z:-9.68,tier:2})
  g.k.add('pagodaRoof',{y:10.39,z:-12.23,w:5.42,h:2.12,d:5.57,tier:2})
  g.model('street.noticeBoard',{x:7.21,y:.74,z:-3.32,scale:.84},()=>prop(g,'prayerBoard',7.21,.74,-3.32,.8))
  b('goldLeaf',0,4.67,-.01,19.49,.13,.19)
  prop(g,'stationSign',-6,.74,-3.16)
  prop(g,'clock',0,3.04,-.37,1.07)
  if(lod && (ctx.ghostTram || ctx.tags?.includes('ghost_tram')))prop(g,'lostStop',8.82,.74,-3.45)
}

const grade=.0625, pitch=Math.atan(grade), wire=5.14
export function track(g,length,slant=grade) {
  const {b,r,c,lod}=g
  const angle=Math.atan(slant),len=length*hypot(1,slant)
  b('rain',0,-.37,0,len,.7,4.42,0,0,angle)
  for(const s of sides){
    b('mirrored',0,.085,s*.83,len,.15,.135,0,0,angle)
    for(const x of [-length*.44,length*.44]){
      c('ink',x,2.92+x*slant,s*2.14,.084,.14,5.87,8)
      r('ink',[x,wire+x*slant,s*2.16],[x,wire+x*slant,0],.074)
      r('ink',[x,4.2+x*slant,s*2.14],[x,wire+x*slant,s*.62],.061)
      c('rice',x,wire+x*slant,s*.41,.11,.11,.31)
    }
  }
  r('mirrored',[-length/2,wire-slant*length/2,0],[length/2,wire+slant*length/2,0],.038)
  if(lod)for(let x=-length/2+.45;x<length/2;x+=.88)b('ink',x,x*slant,0,.16,.084,2.49,0,0,angle)
}
export function car(g,ghost) {
  const {b,r,t,o,lod,fine}=g
  const body=ghost?'ink':'tramGreen', trim=ghost?'sumi':'wine'
  b('ink',0,.86,0,7.56,.29,2.41)
  b(body,0,1.51,0,7.77,1.18,2.52)
  for(const s of sides){
    for(const x of [-2.57,-1.74,1.74,2.57]){
      t('ink',x,.56,s*.83,.312,.087)
      o('mirrored',x,.56,s*.89,.22,.22,.074)
    }
    b(trim,0,1.76,s*1.28,7.71,.54,.077)
    for(const y of [1.45,2.04,3.39])b('goldLeaf',0,y,s*1.33,7.8,.06,.07)
    for(let j=-4;j<=4;j++){
      b(ghost?'candle':'screen',j*.844,2.7,s*1.21,.81,1.29,.073)
      b(body,j*.844+.39,2.7,s*1.29,.091,1.45,.112)
      if(fine)b('ink',j*.844,3.06,s*1.293,.81,.051,.09)
    }
    for(const x of [-2.91,2.91]) {
      b(trim,x,2.17,s*1.334,.93,2.49,.061)
      b('candle',x,2.73,s*1.389,.71,1.08,.063)
      b('mirrored',x,.91,s*1.44,.99,.09,.23)
    }
    b(body,s*3.82,2.27,0,.23,2.27,2.59)
    for(const z of [-.8,0,.8]) b('screen',s*3.96,2.73,z,.081,1.11,.68)
    o('candle',s*4,1.62,0,.18,.24,.24)
    t('goldLeaf',s*4,1.62,0,.27,.052,0,half)
    b('ink',s*4,.97,0,.26,.24,2.74)
    if(lod) {
      t('goldLeaf',0,1.79,s*1.365,.21,.024)
      b('rice',0,1.79,s*1.383,.22,.19,.025,0,0,PI/4)
    }
    r('ink',[0,3.97,0],[s*1.16,4.48,0],.051)
    r('ink',[s*1.16,4.48,0],[0,wire,0],.045)
  }
  b(trim,0,3.51,0,8.1,.31,2.88)
  b('sumi',0,3.78,0,6.93,.31,2.26)
  b('mirrored',0,wire,0,.23,.081,1.08)
}
function tramCar(g,ctx){
  const ghost=Boolean(ctx.ghostTram || ctx.tags?.includes('ghost_tram'))
  const position=seconds=>{
    const x=4.95*sin(seconds*.23)
    return [x,.68+x*grade,-6.49]
  }
  if(g.lod && typeof ctx.motion==='function' && (ghost || ctx.tramRunning!==false)){
    ctx.motion({id:'tram',pivot:position(0),draw:k=>car(kit(k,ctx),ghost),update(group,seconds){
      group.position.set(...position(seconds))
      group.rotation.z=pitch
    }})
  } else g.at(...position(ctx.seconds??0),()=>{
    // 静态或减少动态时同样按坡轨俯仰。P1 局部变换只提供 yaw。
    const p=([x,y,z])=>[x*cos(pitch)-y*sin(pitch),x*sin(pitch)+y*cos(pitch),z]
    car({...g,
      b:(m,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>g.b(m,...p([x,y,z]),w,h,d,rx,ry,rz+pitch),
      r:(m,a,b,d)=>g.r(m,p(a),p(b),d),
      o:(m,x,y,z,...args)=>g.o(m,...p([x,y,z]),...args),
      t:(m,x,y,z,...args)=>g.t(m,...p([x,y,z]),...args)
    },ghost)
  })
}

function boundary(g){
  // 东界过山脊。界碑是苔石浮雕，路中不放角色或敌人模型。
  g.at(0,0,-3.55,()=>{
    g.c('rain',0,.34,0,1.17,1.34,.68,8)
    g.b('rain',0,1.98,0,1.86,2.86,1.32)
    g.o('rain',0,3.27,0,.93,.83,.66)
    g.t('lichen',0,2.52,.68,.68,.057)
    g.o('rain',0,2.51,.72,.37,.43,.11)
    g.o('rain',0,1.61,.73,.72,.63,.14)
    g.b('wine',0,2.06,.87,1,.16,.063)
    for(const s of sides)g.b('ink',s*.16,2.51,.838,.12,.034,.021,0,0,.15*s)
    prop(g,'sacredRope',0,1.19,.96,.68)
    prop(g,'stoneLight',-1.64,0,1.39,.73)
  },-half)
  for(const s of sides)for(let j=0;j<6;j++){
    const x=j*2.86+1.1,z=s*(4.86+1.95*sin(j*4))
    g.b('ink',x,-.23,z+s*3.2,3.16,.45,8.1)
    if(j%2)gardenTree(g,x,0,z,'pine',.83+.14*cos(j*7),j*.47)
    else prop(g,'withered',x,0,z,1.12+.18*cos(j*7),j*.47)
    rock(g,x,0,z+s*.67,'m',1.23,j)
  }
}
function kitchen(g){
  g.at(0,0,-2.5,()=>{
    g.b('rain',0,.41,0,4,.82,3.47)
    g.b('wine',0,1.91,-.51,2.56,2.18,1.51)
    for(const x of sides){
      g.c('vermilion',x*1.63,1.8,.85,.151,.17,2.54)
      prop(g,'sake',x,.84,1.16)
    }
    irimoya(g,5.02,4.07,3.2,1)
    prop(g,'sacredRope',0,2.82,1.37)
    prop(g,'soba',0,.83,1.07)
    prop(g,'prohibition',0,2.15,.36)
  })
}
function rickshaws(g){
  for(const x of [-5,0,5]){
    prop(g,'rickshaw',x,0,-3.71,1.3,x*.055)
    for(const z of [-6,-1])g.c('cedar',x+2.27,1.95,z,.13,.15,3.9)
  }
  for(const z of [-6,-1])g.c('cedar',-7.24,1.95,z,.13,.15,3.9)
  g.at(0,0,-3.5,()=>irimoya(g,15.58,6,3.99,1.21))
  for(const x of [-6.7,-2.5,2.5,6.7])hanging(g,x,3.74,-1.1,true,.77)
  prop(g,'stationSign',-8.51,0,-.6)
}
export const models={
  grand_shrine:shrine, torii_path:toriiPath, tram_line:station,
  'tram_line.track':g=>g.at(0,.68,-6.49,()=>track(g,20)),
  'tram_line.car':tramCar, stone_buddha:boundary, kitchen_shrine:kitchen, rickshaw_stand:rickshaws
}
// 上行线从候车庭的北侧分出，轨距沿闭合曲线的法线量取；车身与接触线同源。
const loopKnots=[[8.4,.4],[7.7,3.95],[4.7,6.79],[0,7.37],[-4.35,6.58],[-6.8,3.98],
  [-8.37,.94],[-7.8,-2.6],[-4.94,-4.55],[.76,-4.82],[5.87,-4.43],[7.95,-2.4]]
function spline(t){
  const n=loopKnots.length,i=Math.floor(t),u=t-i
  const [a,b,c,d]=[-1,0,1,2].map(j=>loopKnots[(i+j+n)%n])
  return a.map((v,j)=>b[j]+.5*u*(c[j]-v+u*(2*v-5*b[j]+4*c[j]-d[j]+u*(3*b[j]-v-3*c[j]+d[j]))))
}
function trolleyPose(t){
  const [x,z]=spline(t),a=spline(t-.001),b=spline(t+.001)
  return {x,z,yaw:Math.atan2(b[0]-a[0],b[1]-a[1])}
}
// 站内缓坡从西向东升高，最高轨顶仍低于一道踏级。车身、枕木与接触线共用坡度。
const loopGrade=.0045
const railY=x=>(x+9.5)*loopGrade
function railLoop(g){
  let last
  for(let j=0;j<=loopKnots.length*9;j++){
    const {x,z,yaw}=trolleyPose(j/9)
    const links=sides.map(s=>{
      const u=x+cos(yaw)*s*.7
      return [u,railY(u)+.074,z-sin(yaw)*s*.7]
    })
    links.push([x,railY(x)+3.85,z])
    if(last)for(let i=0;i<3;i++)g.r(i===2?'ink':'mirrored',last[i],links[i],i===2?.021:.063)
    if(j%2===0)g.b('cedar',x,.021+railY(x)*.5,z,2.03,.041+railY(x),.155,0,yaw)
    if(j%18===9){
      const px=x+cos(yaw)*1.58,pz=z-sin(yaw)*1.58
      g.c('castIron',px,1.97+railY(x)*.5,pz,.06,.14,4.05+railY(x),8)
      g.r('ink',[px,3.88+railY(x),pz],links[2],.051)
      g.r('tramGreen',[px,3.05,pz],links[2],.045)
    }
    last=links
  }
}
function trolley(g,ctx){
  const ghost=ctx.ghostTram||ctx.tags?.includes('ghost_tram')
  const draw=k=>{
    const q=kit(k,ctx)
    q.model('street.transitProp.tram',{w:2.22,h:2.83,d:4.32,tint:ghost?0x9fbbe3:0xffffff},
      ()=>q.at(0,0,0,()=>car(q,ghost),half,.56))
    for(const s of sides){
      q.r('iron',[0,2.82,0],[0,3.25,s*.59],.045)
      q.r('iron',[0,3.25,s*.59],[0,3.73,0],.039)
    }
  }
  const start=trolleyPose(0)
  if(ctx.motion&&(ghost||ctx.tramRunning!==false)){
    const {x,z}=ctx.anchor??start
    ctx.motion({id:'tram',articulated:true,pivot:[0,.115+railY(x),0],draw,update(group,seconds,body){
      const p=trolleyPose((seconds*.37)%loopKnots.length)
      group.position.set(p.x-x,.115+railY(p.x),0)
      group.rotation.z=Math.atan(loopGrade)
      body.position.z=p.z-z
      body.rotation.y=p.yaw
    }})
  }else g.at(0,.115+railY(start.x),0,()=>draw(g.k),start.yaw)
}
function sanctuary(g){
  const {w,d}=lotFrame(g.ctx.lot)
  const {b,c}=g
  b('wine',0,3.1,-d/2,w-.8,6.2,d)
  b('yoimiIshigaki',0,.22,-d/2,w,.44,d)
  for(const side of sides){
    for(let i=-3;i<=3;i++){
      if(!i&&side===1)continue
      const x=i*w/7.1,z=side>0?.02:-d-.02
      g.k.add('paperWindow',{x,y:1.1,z,yaw:side>0?0:PI,w:1.86,h:3.4,lights:false,remap:{paper:'washiPanel'}})
    }
    for(let i=0;i<4;i++){
      const x=side*(i+.5)*w/7.4
      c('ashlar',x,.29,.46,.41,.54,.58,8)
      c('vermilion',x,3.2,.46,.19,.31,5.94,12)
      for(const h of [.7,5,5.87])c('goldLeaf',x,h,.46,.33,.33,.1,10)
      for(let j=0;j<3;j++){
        b('vermilion',x,5.38+j*.34,.57,.92+j*.41,.21,.75)
        b('wine',x,5.61+j*.34,.62,.53,.17,1.12+j*.48)
      }
      if(i%2)streetUnit(g,'fixture','sanctuary/'+x,t=>{
        t.b('ink',x,5.22,.86,.092,.119,.78)
        hanging(t,x,5.16,1,true,.92)
      })
    }
    b('ink',side*.91,2.33,.05,1.75,4.56,.18)
    g.t('goldLeaf',side*.45,1.63,.17,.2,.039)
    b('vermilion',0,6.11,side>0?.82:-d,w+.71,.45,.55)
    streetUnit(g,'fixture','stone/'+side,t=>prop(t,'stoneLight',side*w*.37,0,1.02,1.12))
  }
  g.at(0,0,-d*.5,()=>irimoya(g,w+1.37,d+2.69,6.61,3.42,true))
  g.at(0,0,.21,()=>irimoya(g,7.45,4,5.41,1.66,true))
  prop(g,'sacredRope',0,5.12,1.74,1.64)
  c('reed',1.54,3.55,1.42,.07,.085,2.47)
  c('goldLeaf',1.54,2.24,1.42,.16,.35,.45)
  prop(g,'offeringBox',-2.27,.03,.8,.98)
  g.light([0,4.65,1.8],0xffc978,2.4,10,{kind:'paper',pool:4.1})
}

function marker(g){
  const {b,o,c,t}=g
  c('ashlar',0,.33,0,1.24,1.46,.66,8)
  b('yoimiIshigaki',0,1.99,-.23,2,2.83,1.49)
  o('ashlar',0,3.34,-.23,.98,.89,.71)
  t('lichen',0,2.58,.56,.75,.075)
  o('curb',0,2.49,.63,.39,.48,.22)
  o('curb',0,1.59,.68,.74,.66,.22)
  b('wine',0,2,.92,1,.18,.06)
  for(const s of sides)b('ink',s*.16,2.46,.837,.12,.036,.022,0,0,.16*s)
  prop(g,'sacredRope',0,1.21,1.04,.68)
  prop(g,'incense',0,.67,1,.59)
  for(const s of sides)rock(g,s*1.11,0,-.18,'m',1.12,s)
}
export function build(k,ctx){
  if(!ctx.districtLayout&&!ctx.lot)return buildModel(models,k,ctx)
  const g=kit(k,ctx)
  const key=ctx.key??(ctx.hookId??ctx.id).slice(10)
  if(key==='tram_line.track'){
    const {x,z}=ctx.anchor??trolleyPose(3)
    return g.at(-x,0,-z,()=>railLoop(g))
  }
  if(key==='tram_line.car')return trolley(g,ctx)
  if(key==='grand_shrine')return sanctuary(g)
  if(key==='tram_line'){
    const {x,w,d}=lotFrame(ctx.lot)
    g.b('yoimiRedBrick',x,1.7,-d/2,w,3.4,d)
    for(const s of sides){
      placed(g,'arch.facadeBayRegional.yoimiBrickWestern.w45',x+s*w*.299,0,.42,0,1,{w:w*.39})
      g.c('castIron',x+s*w*.43,1.48,.93,.073,.12,2.98,8)
    }
    g.b('tramGreen',x,3.02,.49,w+.56,.23,1.95,.13)
    g.k.add('doorFrame',{z:.1})
    placed(g,'arch.roofModule.flatTerrace.w9',x,3.4,-d/2,0,1,{w:w+.21,d:d+.18})
    prop(g,'stationSign',x+w*.34,.04,.8,.73)
    if(ctx.tags?.includes('ghost_tram'))prop(g,'lostStop',x-w*.34,.02,.76,.71)
    return
  }
  // 非房间结构点的外部锚在交互面脚下，向里退回前缘，保留一整格操作净宽。
  const work=ctx.lot.workface[0],gap=hypot(work.at.x-work.front.x,work.at.z-work.front.z)
  if(key==='torii_path')streetUnit(g,'fixture','prayer/lamp',t=>prop(t,'stoneLight',1.05,0,-gap-.4,.77))
  if(key==='rickshaw_stand')for(const s of sides){
    streetUnit(g,'fixture','stand/'+s,t=>{
      t.b('ink',s*2.19,2.99,-gap-.13,.82,.092,.11)
      hanging(t,s*1.86,2.97,-gap-.13,true,.59)
    })
  }
  g.at(0,0,-gap,()=>{
    if(key==='stone_buddha')g.at(0,0,-1.51,()=>marker(g))
    if(key==='kitchen_shrine')g.at(0,0,.4,()=>kitchen(g),0,.78)
    if(key==='torii_path'){
      prop(g,'prayerBoard',0,0,-1.46,.98)
      prop(g,'gohei',-1.03,0,-.51,.72)
    }
    if(key==='rickshaw_stand'){
      for(const s of sides){
        placed(g,'street.transitProp.rickshaw',s*1.21,0,-2.04,s*.08,.83)
        for(const z of [-4,-.16])g.c('cedar',s*2.52,1.52,z,.085,.12,3.05,8)
      }
      placed(g,'arch.roofModule.shed.w6',0,3.03,-2,0,1,{w:5.9,d:4.8})
    }
  })
}
