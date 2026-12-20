import { sides, half, buildModel, kit } from './materials.js'
import { prop } from './props.js'
const {sin,cos,PI,atan2,hypot}=Math

// 入母屋的屋面按檩分段，从脊下陡坡渐收为平缓挑檐。端角另做反翘和包金瓦当。
export function irimoya(g,w,d,y,rise,temple=false){
  const {b,r,o,fine,lod}=g
  const n=lod?6:3
  const height=u=>y+rise*(1-u)**1.55
  const trim=temple?'vermilion':'cedar'
  const rw=w*.67
  for(const s of sides){
    for(let i=0;i<n;i++){
      const u=i/n, v=(i+1)/n
      const dy=height(u)-height(v),dz=d/2/n, span=rw+(w-rw)*v
      const h=(height(u)+height(v))/2
      b(i%2?'sumi':'ridge',0,h,s*(i+.5)*dz,span,.24,hypot(dz,dy)+.11,s*atan2(dy,dz))
      if(lod)b('ridge',0,height(v)+.14,s*v*d/2,span+.13,.095,.14)
      // 山墙以横向叠板填实，从后巷亦能看见束柱与叉首。
      b(temple?'rice':trim,0,y+(height(v)-y)/2,s*(i+.5)*dz,span-.64,height(v)-y+.04,dz+.02)
    }
    b(trim,0,y-.14,s*d*.5,w+.21,.31,.24)
    b(temple?'goldLeaf':'ink',0,y-.24,s*(d*.5+.14),w+.26,.081,.09)
    if(lod) for(let i=-Math.floor(w);i<=Math.floor(w);i++){
      const x=i*.48
      r('ridge',[x,y+.11,s*d*.46],[x,y+.11,s*(d*.5+.28)],.107)
      if(fine&&i%2===0)o(temple?'goldLeaf':'rain',x,y+.11,s*(d*.5+.286),.077,.077,.038)
    }
    for(const a of sides){
      const x=a*w/2,z=s*d/2
      b('sumi',x-.42*a,y+.21,z-.17*s,1.77,.29,.82,0,0,a*.32)
      b(trim,x-.39*a,y-.04,z+.14*s,1.71,.16,.24,0,0,a*.33)
      o(temple?'goldLeaf':'ink',x+.39*a,y+.46,z,.16,.18,.17)
      if(lod)for(let i=1;i<=n;i++)r('ridge',
        [a*(rw+(w-rw)*(i-1)/n)/2,height((i-1)/n)+.12,s*(i-1)*d/(2*n)],
        [a*(rw+(w-rw)*i/n)/2,height(i/n)+.12,s*i*d/(2*n)],.16)
    }
    b('ridge',s*rw/2,y+rise+.39,0,.31,.79,.5,0,0,-s*.16)
  }
  b('sumi',0,y+rise+.13,0,rw+.51,.39,.48)
  if(temple){
    for(let i=-2;i<=2;i++) r('goldLeaf',[i*w*.114,y+rise+.5,-.89],[i*w*.114,y+rise+.5,.89],.16)
    for(const x of sides)for(const s of sides)
      r('vermilion',[x*rw*.44,y+rise-.41,-s*.86],[x*rw*.44,y+rise+1.54,s*1.01],.13)
  }
}
function shrine(g){
  const {at,b,c,r,t,k,fine}=g
  at(0,0,-9.28,()=>{
    k.contact(0,0,0,19,16)
    b('rain',0,.59,0,15.8,1.18,12.6)
    b('cedar',0,1.24,0,16,.22,12.8)
    b('wine',0,4.21,-1,12.7,5.7,8.9)
    for(let i=0;i<7;i++){
      const h=(i+1)*1.35/7
      b('rain',0,h/2,9.08-i*.42,5.6,h,.446)
      b('rice',0,h,9.25-i*.42,5.64,.037,.11)
    }
    for(const s of sides){
      for(let i=-3;i<=3;i++){
        const x=i*2
        b('screen',x,4.03,s*4.47-1,1.63,3.6,.15)
        for(let j=-2;j<=2;j++)b('ink',x+j*.31,4.03,s*4.61-1,.062,3.71,.11)
        for(let j=0;j<3;j++)b('cedar',x,3.04+j,s*4.65-1,1.97,.1,.14)
      }
      for(let i=-3;i<=3;i++){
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
      r('vermilion',[s*2.9,1,9.14],[s*2.9,2.28,6.39],.11)
      for(let j=0;j<=3;j++)c('wine',s*2.9,.54+j*.48,9.14-j*.92,.079,.1,1)
      prop(g,'stoneLight',s*5,0,7.85,1.39)
      b('ink',s*.88,3.66,3.79,1.73,4.62,.17)
      t('goldLeaf',s*.49,3.18,3.93,.22,.047)
    }
    irimoya(g,18,14,7.28,3,true)
    at(0,0,5.7,()=>irimoya(g,8,5.1,6.07,1.69,true))
    prop(g,'sacredRope',0,5.89,6.32,1.88)
    prop(g,'offeringBox',0,1.36,5.27,1.39)
    c('reed',0,4.03,5.87,.081,.1,2.87)
    c('goldLeaf',0,2.64,5.87,.13,.32,.44)
    if(fine)prop(g,'gohei',-3.9,1.38,4.88)
  })
  for(const s of sides)g.light([s*4.8,4.46,-2.84],0xffbf66,2,8)
}

export function torii(g,big=false){
  const {b,c,lod}=g
  for(const s of sides) {
    c('rain',s*2,.19,0,.39,.45,.38,8)
    c('ink',s*2,.57,0,.24,.31,.51)
    c('vermilion',s*2,2.57,0,.19,.24,3.95)
    for(const y of [1,4.13])c('ink',s*2,y,0,.28,.28,.13)
    b('wine',s*2.86,4.67,0,1.03,.32,.54,0,0,s*.21)
    b('ink',s*2.91,4.89,0,1.13,.15,.6,0,0,s*.21)
    if(lod)prop(g,'prohibition',s*2,2.66,.234,.87)
  }
  b('vermilion',0,3.46,0,5.58,.27,.25)
  b('wine',0,4.58,0,4.83,.33,.54)
  b('ink',0,4.79,0,4.9,.15,.61)
  b('goldLeaf',0,4.03,.18,.63,1.11,.12)
  b('ink',0,4.03,.27,.51,.98,.11)
  if(big)prop(g,'sacredRope',0,3.43,.09)
}
function toriiPath(g){
  const {at,b,r,k,lod}=g
  let last
  for(let i=0;i<36;i++) {
    const x=2.41*sin(i*.16),y=.165*(i+1),z=-.25-i*.49
    const yaw=-Math.atan(.787*cos(i*.16))
    b('rain',x,y/2,z,5.12,y,.62)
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
  b('tramGreen',0,4.89,-2.5,19.4,.22,5.44,-.084)
  b('goldLeaf',0,4.67,-.01,19.49,.13,.19)
  prop(g,'stationSign',-6,.74,-3.16)
  prop(g,'clock',0,3.04,-.37,1.07)
  for(const s of sides)g.b('cedar',s*5,1,-2.41,3.2,.51,.62)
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
function car(g,ghost) {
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
    prop(g,'withered',x,0,z,1.12+.18*cos(j*7),j*.47)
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
  g.b('silk',0,3.9,-3.5,15.58,.16,6,.081)
  prop(g,'stationSign',-8.51,0,-.6)
}
export const models={
  grand_shrine:shrine, torii_path:toriiPath, tram_line:station,
  'tram_line.track':g=>g.at(0,.68,-6.49,()=>track(g,20)),
  'tram_line.car':tramCar, stone_buddha:boundary, kitchen_shrine:kitchen, rickshaw_stand:rickshaws
}
export function build(k,ctx){return buildModel(models,k,ctx)}
