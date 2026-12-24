import { buildModel, half, sides, kit, yoimiFinish } from './materials.js'
import { connectionsOf, stepsOf, surfaceY } from '../../layout.js'
import { lanterns, placed, grove, streetUnit, neighbor } from './props.js'
import { prop, steam, hanging, gardenTree, rock, shrub } from './props.js'
import { torii } from './landmarks.js'

// 门槛到主道的整条进深都留空。北面为负 z，门前一格的 outside 与实际门址一并保护。
// 实体按原投影的 solid 裁切，不依赖哪一家店恰好排在该街的第几个槽。
function setbacks(ctx) {
  const reserved=[]
  for(const lot of [...(ctx.doors??[]),...(ctx.infill??[])]) {
    const {at,door,solid}=lot
    if(solid)reserved.push([solid.x-solid.width/2-.18,solid.x+solid.width/2+.18,
      solid.z-solid.depth/2-.38,solid.z+solid.depth/2+.38])
    if(!at || (!door && !solid && !at.z)) continue
    const p=door?.outside??at
    reserved.push([Math.min(p.x,at.x)-2.25,Math.max(p.x,at.x)+2.25,
      Math.min(0,p.z,at.z)-.5,Math.max(0,p.z,at.z)+.5])
  }
  return (left,right,z0,z1)=>{
    let runs=[[left,right]]
    for(const [a,b,lo,hi] of reserved) {
      if(Math.max(z0,z1)<=lo || Math.min(z0,z1)>=hi)continue
      runs=runs.flatMap(([l,r])=>a>=r||b<=l?[[l,r]]:[[l,Math.min(a,r)],[Math.max(l,b),r]])
    }
    return runs.filter(([l,r])=>r-l>.05)
  }
}

function clear(runs,x,z,width,depth) {
  return runs(x-width/2,x+width/2,z-depth/2,z+depth/2).some(([a,b])=>b-a>=width-.001)
}

function slab(g,mat,l,r,z0,z1,y,bottom=-5.8) {
  if(r-l<.001 || Math.abs(z1-z0)<.001)return
  g.b(mat,(l+r)/2,(y+bottom)/2,(z0+z1)/2,r-l,y-bottom,Math.abs(z1-z0))
}

// 南缘按实际可用区间留槽，槽外门基、交叉口和石桥保持在主路标高。
function islandBed(g,ctx,w,d,slots,sea) {
  const hw=w/2,hd=d/2
  const stone=ctx.weather?.kind==='snow'?'rice':'rain'
  let from=-hd
  for(const {z0,z1,cutouts} of slots) {
    slab(g,stone,-hw,hw,from,z0,-.012)
    let edge=-hw
    for(const [a,b] of cutouts){
      slab(g,stone,edge,a,z0,z1,-.012)
      edge=b
    }
    slab(g,stone,edge,hw,z0,z1,-.012)
    from=z1
  }
  slab(g,stone,-hw,hw,from,hd,-.012)
  g.b('rain',0,-9.9,0,w-.05,8.3,d-.05)
  if(!sea)g.b('lichen',0,-14,0,w+320,1.2,d+320)
}

function rail(g,l,r,z,y,mat='vermilion') {
  const {b}=g
  if(r-l<.78)return
  const n=Math.ceil((r-l)/2.7)
  for(const dy of [.42,.83])b(mat,(l+r)/2,y+dy,z,r-l,.095,.116)
  for(let i=0;i<=n;i++) {
    const x=l+.08+(r-l-.16)*i/n
    b(mat,x,y+.46,z,.123,.94,.124)
    b('ink',x,y+.957,z,.18,.094,.18)
  }
}

// G1 的每段 [a,b] 由 b.y 承载。十级组只露出最上面的 n 级，余级埋入下平台。
// 下降时最高踏面已经比起点低一级。模型本地 +Z 永远指向高端。
function flight(g,l,r,z0,z1,y0,y1,n,gate=false) {
  const center=(l+r)/2
  const lane=g.ctx.streetSteps?.find(({path})=>Math.abs(path[0].x-center)<.001 && path.some(p=>Math.abs(p.z-z0)<.001))
  const first=lane?.path.findIndex(p=>Math.abs(p.z-z0)<.001)
  const last=lane?.path.findIndex(p=>Math.abs(p.z-z1)<.001)
  const nodes=first>=0&&last>first?lane.path.slice(first,last+1):null
  if(nodes){
    n=nodes.length-1
    y0=nodes[0].y
    y1=nodes[n].y
    l=center-lane.width/2
    r=center+lane.width/2
  }
  const dz=(z1-z0)/n,dy=(y1-y0)/n,down=dy<0
  const top=down?y0+dy:y1, highZ=down?z0:z1
  const depth=Math.abs(dz)*10, height=Math.abs(dy)*10
  const uphill=Math.sign(dz*dy)
  const id=gate?'arch.toriiSteps.yoimi':'arch.stepRun.stone'
  const exact=()=>{
    for(let i=0;i<n;i++){
      const a=nodes?.[i].z??z0+dz*i,y=nodes?.[i+1].y??y0+dy*(i+1)
      slab(g,'ashlar',l,r,a,a+dz,y,y-.16)
    }
  }
  // 转台不足一个余级深时，埋入的台阶会穿出相邻跑。只在这几处按逐级坐标收口。
  if(n>10 || n===3&&((y0>0&&!gate)||(down&&g.ctx.key==='d.harbor_town')))exact()
  else g.model(id,{x:(l+r)/2,y:top-height-.003,z:highZ-uphill*depth/2,w:r-l,h:height,
    d:depth,yaw:uphill>0?0:Math.PI},exact)
  // 垫层补满临海侧断面，倒角前沿嵌一条浅色御影石。
  for(let i=0;i<n;i++){
    const a=nodes?.[i].z??z0+dz*i,y=nodes?.[i+1].y??y0+dy*(i+1)
    slab(g,'seabed',l+.016,r-.016,a,a+dz,y-.071)
    g.b('curb',(l+r)/2,y+.003,a+(down?.88:.12)*dz,r-l-.04,.011,.063)
  }
}

function coping(g,l,r,z0,z1,y) {
  slab(g,'ashlar',l,r,z0,z1,y-.102)
  slab(g,'curb',l,r,z0,z1,y,y-.11)
  const z=z0+Math.sign(z1-z0)*.105
  if(Math.abs(z1-z0)>.22)g.b('ashlar',(l+r)/2,y+.004,z,r-l,.012,.042)
  if(g.lod) {
    const n=Math.ceil((r-l)/1.45)
    for(let j=1;j<n;j++)g.b('ashlar',l+(r-l)*j/n,y+.003,(z0+z1)/2,.024,.011,Math.abs(z1-z0))
  }
}

function terraceLamp(g,x,y,z,scale) {
  prop(g,'stoneLight',x,y,z,scale)
}

function stonePair(g,x,y,z,scale=.74) {
  for(const s of sides)prop(g,'stoneLight',x*s,y,z,scale)
}

// 灯索线下净空避开电车接触网。熏铜小灯沿弧线垂挂，每隔两盏提灯给路面一处光池。
function strand(g,runs,x,clearance=4) {
  const end=5.3
  if(!sides.every(s=>clear(runs,x,s*end,.54,.54)))return
  const quay=g.ctx.key==='d.harbor_town'
  const inner=Math.abs(x)<7
  const h=clearance+1.9+(quay&&!inner ? .14 : 0)
  for(const s of sides) {
    const z=s*end
    g.b('cedar',x,h/2,z,.176,h,.176)
    for(const y of [1.12,h-.17,h])g.b('ink',x,y,z,.26,.13,.26)
    g.c('mirrored',x,h+.12,z,.05,.17,.19,8)
  }
  if(quay){
    // 从阶下看，索线几乎沿视线延伸。两索错半个灯距，只在五个结点下挂灯。
    const knots=inner?[-4.51,-2.54,-.61,1.15,3.55]:[-3.86,-1.81,.13,2.36,4.37]
    const sag=z=>h-.62*(1-(z/end)**2)
    g.path('ink',.032,...[-end,...knots,end].map(z=>[x,sag(z),z]))
    for(const [i,z] of knots.entries()){
      const y=sag(z),drop=.14+.09*((i+(inner?0:1))%3)
      g.r('mirrored',[x,y,z],[x,y-drop,z],.022)
      hanging(g,x,y-drop,z,i%2===0,inner?.71:.65,i===1||i===3)
    }
    return
  }
  g.model('street.stringLights',{x,y:h,z:0,w:2*end,h:.9,yaw:half,remap:{light:'paper'}},()=>{
    g.path('ink',.036,[x,h,-end],[x,h-.72,0],[x,h,end])
  })
  for(let i=-3;i<=3;i++) {
    const z=i*end/4, top=h-.68+.041*i*i
    g.r('ink',[x,top+.11,z],[x,top-.14,z],.024)
    hanging(g,x,top-.12,z,i%2!==0,.83,Math.abs(i)===2)
  }
}

// 城外接缝来自 cityRoad，坡顶沿同一斜线铺设。横向接缝也使用同一局部坐标系。
function roadPaving(g,ctx) {
  for(const {path,width,steps,shaft,folded} of ctx.roads??[]) {
    if(shaft||folded||path.length<2)continue
    const a=path[0],b=path.at(-1),dx=b.x-a.x,dz=b.z-a.z
    const length=Math.hypot(dx,dz)
    if(!length)continue
    g.at(a.x,a.y,a.z,()=>{
      const slope=(b.y-a.y)/length,angle=-Math.atan(slope)
      if(steps){
        for(let i=1;i<path.length;i++){
          const v=path[i],u=path[i-1],d=Math.hypot(v.x-u.x,v.z-u.z)
          const z=Math.hypot(v.x-a.x,v.z-a.z)-d/2
          g.b('ashlar',0,v.y-a.y+.005,z,width,.018,d)
        }
      }else{
        // 旧木桥位于坡面下作为承重芯，路中央为湿石，两道花岗岩压边。
        const paving=(mat,x,w,y)=>g.b(mat,x,slope*length/2+y,length/2,w,.03,Math.hypot(length,b.y-a.y),angle)
        paving('rain',0,width-.62,.005)
        for(const s of sides){
          paving('curb',s*(width/2-.155),.31,.009)
          paving('seabed',s*(width/2-.39),.089,.008)
          for(let j=1;j<length/2;j++){
            const z=j*2
            g.b('ashlar',s*width*.25,z*slope+.022,z,width*.5-.61,.008,.059,angle)
          }
        }
      }
      for(const s of sides){
        const x=s*(width/2+.025)
        for(let j=0,t=0;j<length;j+=2.8,t++){
          const end=Math.min(j+2.8,length)
          g.b('ashlar',x,slope*j+.43,j,.23,.86,.23)
          g.b('mirrored',x,slope*j+.88,j,.28,.092,.28)
          g.r('wine',[x,slope*j+.82,j],[x,slope*end+.82,end],.071)
          if(!steps && t%3===0){
            g.c('ink',x,slope*j+1.67,j,.055,.087,1.8,8)
            g.r('cedar',[x,slope*j+2.54,j],[x-s*.64,slope*j+2.54,j],.052)
            hanging(g,x-s*.58,slope*j+2.54,j,true,.67)
          }
        }
      }
    },Math.atan2(dx,dz))
  }
}

function northBank(g,runs,harbor,festive) {
  const {b,at}=g
  const start=(harbor||festive)?5.2:4.6,turn=harbor?6.91:6.18
  // 港町正对上坡巷，前三步到 0.65，后三步到 1.45。背面回阶接回原路面。
  if(harbor && clear(runs,0,-8.85,6.4,7.3)) {
    flight(g,-3.2,3.2,-5.2,-6.78,0,.65,3,true)
    coping(g,-3.2,3.2,-6.78,-7.02,.65)
    flight(g,-3.2,3.2,-7.02,-8.6,.65,1.45,3,true)
    coping(g,-3.2,3.2,-8.6,-9.62,1.45)
    flight(g,-3.2,3.2,-9.62,-12.5,1.45,0,6,true)
    at(0,1.45,-9.1,()=>torii(g),0,[1.68,.97,1])
    if(sides.every(s=>clear(runs,s*3.96,-8.98,1.21,1.21)))stonePair(g,3.96,1.45,-8.98,.86)
    for(const s of sides)hanging(g,s*2.06,4.78,-8.96,true,.89)
  }
  for(const s of sides) {
    // 第二层在正街两侧切到门楼基脚为止，内翼延长至巷尾。
    const limit=g.ctx.key==='d.onsen_valley'?16.28:18
    const left=s<0?-limit:3.6,right=s<0?-3.6:limit
    const y=(harbor||festive) ? .65 : .55,top=harbor?1.45:1.35
    const stairs=s*10.5
    for(const [l,r] of runs(left,right,-start,-turn)) {
      if(r-l<.43)continue
      if(festive&&!harbor&&Math.min(Math.abs(l),Math.abs(r))>12)coping(g,l,r,-4.6,-start,.55)
      const hasSteps=stairs-1.09>=l && stairs+1.09<=r
      const spans=hasSteps?[[l,stairs-1.06],[stairs+1.06,r]]:[[l,r]]
      for(const [a,bx] of spans) {
        if(bx-a<.15)continue
        coping(g,a,bx,-start,-turn,y)
        // 石垣正面错缝，角石处露苔。
        const count=Math.ceil((bx-a)/1.39)
        for(let i=0;i<count;i++) {
          const x=a+(i+.5)*(bx-a)/count
          b('rain',x,y*.36,-start+.027,(bx-a)/count-.043,y*.65,.12)
          if(g.fine && !(i%3))b('lichen',x-.17,.082,-start+.107,.47,.11,.18,0,0,.09)
        }
        if(bx-a>1.6)rail(g,a,bx,-start-.31,y,'cedar')
      }
      if(hasSteps)flight(g,stairs-1.06,stairs+1.06,-start,-turn,0,y,3)
    }
    // 护墙分段贴门基，沿街白线在第二级顶面连续。门址外侧另留上坡踏步。
    for(const [l,r] of runs(left,right,-turn,-7.57)) {
      if(r-l<.5)continue
      const steps=stairs-1.08>=l&&stairs+1.08<=r
      const spans=steps?[[l,stairs-1.06],[stairs+1.06,r]]:[[l,r]]
      for(const [a,bx] of spans) {
        if(bx-a<.1)continue
        coping(g,a,bx,-turn,-7.57,top)
        rail(g,a,bx,-turn-.21,top)
        if(g.lod&&bx-a>2.5)terraceLamp(g,s>0?bx-.61:a+.61,top,-turn-.37,.68)
      }
      if(steps)flight(g,stairs-1.06,stairs+1.06,-turn,-7.57,y,top,3)
    }
    for(const [l,r] of runs(left,right,-7.57,-11.5)) {
      if(r-l<.58)continue
      const atLane=Math.min(Math.abs(l),Math.abs(r))<4
      if(atLane&&!harbor){
        flight(g,l,r,-7.57,-9.49,top,1.98,3)
        coping(g,l,r,-9.49,-11.5,1.98)
        terraceLamp(g,(l+r)/2,1.98,-10.4,.7)
      }else {
        coping(g,l,r,-7.57,-9.61,top)
        flight(g,l,r,-9.61,-11.5,top,0,5)
      }
    }
    if(harbor&&clear(runs,s*3.4,-7.45,.4,4.5)) {
      // 梯颊逐级跟随踏面，路侧的木指路牌与石灯位于梯外。
      for(const [z,v,d] of [[-6.05,.65,1.7],[-8.26,1.45,2.72]]) {
        b('rain',s*3.4,v/2,z,.4,v,d)
        b('curb',s*3.4,v+.06,z,.41,.12,d)
      }
      if(s<0 && clear(runs,-3.98,-4.67,1.39,.46)) {
        b('cedar',-3.98,1.39,-4.67,.17,2.78,.18)
        for(const j of [0,1]) {
          b('cedar',-3.98,2.56-j*.51,-4.67,1.34,.43,.14)
          b('curb',-3.98,2.56-j*.51,-4.58,1.17,.31,.072)
          b('vermilion',-4.39+j*.82,2.56-j*.51,-4.527,.18,.18,.061,0,0,Math.PI/4)
          for(let k=-1;k<=1;k++)b('ink',-3.98+.17*k,2.56-j*.51,-4.52,.086,.15,.045)
        }
      }
    }
    if(festive && clear(runs,s*10.5,-7.33,2.28,.51))
      at(s*10.5,top,-7.57,()=>torii(g),0,[.538,.76,.56])
  }
}

function southBank(g,cutouts,start,end,harbor) {
  for(const [l,r] of cutouts) {
    const turn=harbor?Math.min(start+1.44,end-.64):end
    const stairL=(l+r)/2-1.41,stairR=(l+r)/2+1.41
    for(const [a,bx] of [[l,stairL],[stairR,r]]) {
      coping(g,a,bx,start,turn,-.45)
      g.b('rain',(a+bx)/2,-.17,start,bx-a,.4,.29)
      g.b('curb',(a+bx)/2,.061,start,bx-a,.134,.35)
      if(harbor) {
        const x=(a+bx)/2
        g.c('rain',x,.35,start,.24,.36,.73,8)
        g.c('rice',x,.72,start,.34,.34,.13,8)
        if(g.fine)for(let j=0;j<3;j++)g.t('reed',x,.19+j*.094,start,.332,.047,half)
      }else rail(g,a,bx,start,.06)
    }
    flight(g,stairL,stairR,start,turn-.35,0,-.45,3)
    coping(g,stairL,stairR,turn-.35,turn,-.45)
    if(harbor) {
      flight(g,stairL,stairR,turn,turn+.68,-.45,-.95,3)
      coping(g,stairL,stairR,turn+.68,end,-.95)
      for(const [a,bx] of [[l,stairL],[stairR,r]]) {
        coping(g,a,bx,turn,end,-.95)
        const x=(a+bx)/2
        g.k.add('crates',{x,y:-.95,z:turn+.47,scale:.6,tier:2})
        if(g.lod)prop(g,'harborRope',x,-.45,start+.79,.79)
      }
    }
  }
}

function odenCart(g,x,z) {
  g.at(x,.026,z,()=>{
    const {b}=g
    b('ink',0,.74,0,2.35,.26,1.12)
    b('cedar',0,1,0,2.13,.57,1.06)
    b('ink',0,1.31,0,2.41,.13,1.32)
    for(const s of sides) {
      b('cedar',s*1.047,1.66,.41,.112,2.22,.11)
      b('wine',0,2.89,s*.38,2.64,.16,.85,s*.26)
      b('reed',0,2.79,s*.77,2.71,.11,.095)
      for(const a of sides) {
        g.t('ink',s*.79,.44,a*.56,.39,.064)
        for(let i=0;i<4;i++)b('cedar',s*.79,.44,a*.56,.75,.044,.052,0,0,i*Math.PI/4)
      }
      hanging(g,s*1.02,2.74,-.61,s<0,.74,!g.ctx.districtLayout)
    }
    for(let j=-2;j<=2;j++){
      b('silk',j*.31,2.5,-.73,.292,.56,.071,0,0,j*.036)
      b('curb',j*.31,2.49,-.78,.134,.134,.043,0,0,Math.PI/4)
    }
    b('mirrored',-.34,1.47,0,1.04,.23,.77)
    b('candle',-.34,1.59,0,.94,.04,.71)
    for(let j=-1;j<=1;j++) {
      b('reed',-.34+j*.28,1.69,0,.048,.076,.93,.16)
      b('rice',-.34+j*.28,1.68,0,.19,.17,.36)
    }
    if(g.fine&&!g.ctx.districtLayout)steam(g,-.26,1.72,.11,.27)
    prop(g,'cedarPail',.71,1.37,0,.59)
  })
  g.light([x-.34,1.87,z],0xff8539,.42,2.8,{kind:'fire',pool:1.62})
}

// 路肩从排水沟起排。桥板、飞石采用薄贴面，不给道路增加实体围挡。
function shopShoulders(g,runs,harbor,festive) {
  const {b,lod}=g
  if(harbor) {
    for(let i=-4;i<=4;i++) {
      b('ashlar',0,.013,i*.679,4.53,.014,.48)
      for(const s of sides)b('curb',s*2.46,.013,i*.679,.28,.014,.48)
    }
    for(const s of sides)strand(g,runs,s*5.5,4.35)
  }
  if(festive)for(const s of sides)strand(g,runs,s*9.2,g.ctx.key==='d.tram_terminus'?5.4:4)
  for(const s of sides) {
    const z=s*3.52
    for(const [l,r] of runs(-18,18,z-.39,z+.39)) {
      b('ink',(l+r)/2,.002,z,r-l,.026,.65)
      b('seabed',(l+r)/2,.014,z,r-l,.012,.42)
      for(const a of sides)b('rain',(l+r)/2,.009,z+a*.31,r-l,.027,.166)
    }
    for(const x of [-16.96,-9.68,-4.04,4.04,9.68,16.96]) {
      if(!clear(runs,x,z,1.45,1.05))continue
      for(let i=-3;i<=3;i++)b('cedar',x+i*.201,.019,z,.18,.019,1.046)
    }
    // 槽盖与车轮接触处加横板，避免轮子落入明沟。
    if(harbor)b('cedar',0,.019,z,4.92,.02,1.13)
    if(!lod)continue
    const x=s*11.02
    if(clear(runs,x,4.29,1.31,.81)){
      if(festive)prop(g,'bonbori',x,.05,4.29,.78)
      else terraceLamp(g,x,.05,4.29,.68)
    }
    const bx=s*(g.ctx.key==='d.onsen_valley'?15.26:16.97)
    if(clear(runs,bx,-4.25,1.24,1.16)){
      g.model('street.flowerBox',{x:bx,z:-4.31,w:1.22},()=>prop(g,'cedarPail',bx,0,-4.31))
      shrub(g,bx-.46,0,-4.91,3,.65)
    }
  }
  if(!festive)return
  const zCart=harbor?4.42:4.25
  if(clear(runs,-18.94,zCart,2.88,1.82)) {
    b('cedar',-18.94,.019,3.71,2.88,.021,1.26)
    odenCart(g,-18.94,zCart)
  }
  if(clear(runs,7.54,-4.2,3.16,1.67)) {
    b('cedar',7.54,.019,-3.71,3.18,.021,1.27)
    prop(g,'rickshaw',6.8,.023,-4.2,.85,half)
  }
  if(g.fine&&clear(runs,-6.71,-4.27,2.36,.88)){
    g.model('street.flowerBox',{x:-6.71,z:-4.27,y:.015,h:.69},()=>shrub(g,-6.71,0,-4.27,1,.73))
    rock(g,-7.84,0,-4.31,'s',.73)
  }
  if(clear(runs,5.57,4.29,1.1,.58)) {
    b('cedar',5.57,1.12,4.29,.77,2.24,.2)
    b('curb',5.57,1.26,4.17,.56,1.72,.066)
    for(let i=0;i<3;i++)b('ink',5.57,.81+i*.44,4.11,.24,.23,.062,0,0,Math.PI/4)
    b('sumi',5.57,2.31,4.29,1.02,.17,.46)
  }
}

// 两级山墙沿坡错位。黑瓦长屋面向巷口，后侧补障子与挑檐，寺社在第二层抬高。
function hillsideHouse(g,x,base,z,w,upper,temple,profile=0) {
  const h=profile?[0,3.65,5.65,4.25][profile]:upper?4.7:4.1
  g.at(x,base,z,()=>{
    g.b('ashlar',0,.2,0,w+.14,.44,5.88)
    // 港后坡的白壁仓和矮瓦铺各留一扇采光窗，打断长屋一律成对的纸窗。
    if(profile===1 || profile===2){
      const tall=profile===2,wall=h-1.08
      g.b(tall?'rice':'cedar',0,wall/2+.34,0,w,wall,5.42)
      g.b('ink',0,.82,2.73,w,.89,.16)
      g.b('ink',-w*.21,1.31,2.83,1.72,2.03,.16)
      g.k.add('paperWindow',{x:w*.21,y:tall?2.82:1.07,z:2.74,w:w*.28,h:1.16,lights:false})
      for(const s of sides)g.b('ink',s*(w/2-.14),wall/2+.34,2.76,.21,wall,.22)
      g.k.add(tall?'hipRoof':'pitchedRoof',{w:w+.88,d:6.31,y:wall+.24,h:tall?2.24:1.36,lights:false})
      if(tall)g.k.add('pitchedRoof',{x:-w*.21,y:2.36,z:2.77,w:2.87,d:1.58,h:.68,lights:false})
      return
    }
    g.k.add('nagaya',{y:.35,scale:[w/6,h/3.2,1.91],lights:false,tier:2})
    g.model('arch.ridgeCap',{y:h+.15,z:0,w:w*.96,h:.27,d:.36},()=>g.b('ridge',0,h+.24,0,w,.23,.31))
    g.model('street.shopSign.yoimi',{x:-w*.25,y:h*.65,z:2.53,scale:.68},()=>prop(g,'furin',-w*.26,h*.66,2.73))
    if(g.fine)g.model('arch.windowBox',{x:w*.26,y:1.05,z:2.79},()=>shrub(g,w*.26,.41,2.91,3,.58))
    for(const s of sides) {
      g.k.add('paperWindow',{x:s*w*.25,y:1.44,z:-2.5,w:w*.3,h:1.42,yaw:Math.PI,lights:false})
      g.b('cedar',s*w*.4,h*.69,2.88,.094,.11,.94)
      hanging(g,s*w*.4,h*.69,3.19,s>0,.8,s<0)
    }
    if(temple){
      g.b('wine',0,h+.52,0,w*.61,2.5,3.33)
      for(const s of sides)g.k.add('paperWindow',{x:s*w*.14,y:h+.44,z:1.66,w:1.85,h:1.04,lights:false})
      g.k.add('pagodaRoof',{w:w*.88,d:5.42,h:2.28,y:h+1.58,tier:2})
    }
  },upper?0:Math.PI)
}

function outerTerraces(g,w,hd,s,temple) {
  const upper=s<0,hw=w/2
  // 中间六米留给接缝；两翼台地第一跑 7 级、第二跑 8 级，中心 x=±5。
  for(let tier=0;tier<2;tier++) {
    const y=upper?[1.5,3.3][tier]:[-1.6,-3.4][tier]
    const prev=tier?(upper?1.5:-1.6):0
    const edge=hd+tier*10.7,z0=s*edge,z1=s*(edge+4.45),z2=s*(edge+10.7)
    for(const side of sides) {
      const bounds=(a,b)=>side<0?[-b,-a]:[a,b]
      const [l,r]=bounds(6.7,hw),[a,bx]=bounds(3.3,6.7)
      coping(g,l,r,z0,z1,y)
      slab(g,'ashlar',l,r,z1,z2,y)
      flight(g,a,bx,z0,z1,prev,y,tier?8:7,true)
      coping(g,a,bx,z1,z2,y)
      // 梯侧以压顶石收边，中央缓坡与落差石垣之间保留护栏。
      {
        const u=side*3.19
        g.b('ashlar',u,(y-5.74)/2,(z1+z2)*.5,.22,y+5.74,Math.abs(z2-z1))
        g.b('curb',u,y-.056,(z1+z2)*.5,.22,.112,Math.abs(z2-z1))
        for(let i=0;i<(tier?8:7);i++){
          const n=tier?8:7,v=prev+(y-prev)*(i+1)/n
          g.b('ashlar',u,(v-5.74)/2,z0+(z1-z0)*(i+.5)/n,.22,v+5.74,4.45/n)
        }
      }
      rail(g,l,r,z0+s*.42,y,tier?'wine':'cedar')
      if(tier===1)rail(g,a,bx,z2-s*.13,y)
      for(const v of [3.32,6.68]) {
        const x=side*v
        g.r('vermilion',[x,prev+.81,z0],[x,y+.81,z1],.074)
        for(let j=0;j<5;j++){
          const z=z0+(z1-z0)*j/4,ground=prev+(y-prev)*j/4
          g.b('wine',x,ground+.34,z,.117,1.1,.13)
          g.c('mirrored',x,ground+.92,z,.074,.115,.093,8)
        }
      }
      g.at(side*5,y,z1+s*1.45,()=>{
        torii(g)
        for(const a of sides)hanging(g,a*2.57,4.31,.14,true,.61,a===side)
      },0,[.76,.8,.78])
      for(const u of [3.57,6.43])terraceLamp(g,side*u,y,z1+s*.46,.64)
      if(g.lod){
        shrub(g,side*7.43,y,z1+s*.28,tier+1,.92)
        rock(g,side*7.18,y,z1-s*.86,'m',.78,tier)
        gardenTree(g,side*8.15,y,z1-s*1.37,upper?(side<0?'sakura':'pine'):'maple',.66+tier*.15,side)
        g.model('nature.ivy.wall',{x:side*8.38,y:y-1.29,z:z0-s*.03,h:1.4,yaw:upper?0:Math.PI},
          ()=>g.b('lichen',side*8.38,y-.29,z0-s*.03,1.15,.58,.13))
      }
      for(let j=0;j<3;j++){
        const x=side*(13.66+j*12.16+(tier?1.17:0))
        const z=z1+s*3.24,width=8.62+(tier+j)%2*.82
        if(upper&&tier===0&&j===1) {
          prop(g,'bamboo',x,y,z,1.09)
          gardenTree(g,x-side*2,y,z-1,'maple',1.05,side)
          terraceLamp(g,x+2,y,z1,.92)
        }else {
          const port=upper&&g.ctx.key==='d.harbor_town'
          const profile=port?(side<0?[[1,0,3],[3,2,1]]:[[3,0,2],[1,3,2]])[tier][j]:0
          hillsideHouse(g,x,y,z,width,upper,temple&&upper&&j===0,profile)
        }
        if(g.lod){
          gardenTree(g,x+5.38*side,y,z1-s*1.65,j%2?'pine':'sakura',.75+.14*tier,x)
          shrub(g,x+4.64*side,y,z1-s*1.58,j+tier)
        }
      }
    }
  }
}

// 路缘的货摊与花箱成组排列，在门轴、上下坡和轨道之间保留通路。
function streetDressing(g,ctx,runs,w) {
  const market=/market|soba|hanamachi|rain_alleys/.test(ctx.key)
  const shrine=/shrine|torii|buddha|exorcist/.test(ctx.key)
  const port=/harbor|pier|concession/.test(ctx.key)
  for(const s of sides){
    for(let j=0;j<12;j++){
      const x=(j-5.5)*(w-9)/12,z=s*(4.58+.17*Math.cos(j*3)),i=j+(s>0?1:0)
      if(!clear(runs,x,z,3.32,1.41)||Math.abs(x)<5||Math.abs(x)<12&&s>0)continue
      if(Math.abs(Math.abs(x)-24)<2.3 || Math.abs(x)<17.9&&s<0)continue
      if(s>0 && x<0 && x>-21 && /harbor_town|soba|lantern_slope|rain_alleys|hanamachi|tram|concession/.test(ctx.key))continue
      if(Math.abs(x)<21&&ctx.key==='d.onsen_valley')continue
      const yaw=s>0?Math.PI:0
      g.at(x,.009,z,()=>{
        if(i%3===0) {
          g.model('street.bench',{},()=>g.b('cedar',0,.23,0,1.85,.46,.55))
          prop(g,'bonbori',1.23,0,-.16,.8)
        }else if(port){
          g.k.add(i%2?'barrelStack':'crates',{scale:.77,yaw:.12})
          prop(g,'strawBundle',-1.08,0,.04,.75)
        }else if(market){
          g.k.add('marketStall',{scale:.75,yaw:.04})
          hanging(g,.98,1.86,.57,true,.56)
        }else{
          if(shrine)prop(g,'prayerBoard',0,0,-.26,.82)
          else g.model('street.flowerBox',{},()=>prop(g,'cedarPail',0,0,0))
          terraceLamp(g,1.16,0,0,.74)
        }
        if(!g.lod)return
        for(let n=0;n<4;n++){
          const xx=-1.51+n*.95
          shrub(g,xx,0,-.87,n,.62)
          rock(g,xx-.21,0,-.48,'s',.59,j+n)
        }
        g.model('nature.flowers.'+(i%3+1),{x:1.56,z:-.43,scale:.7},()=>shrub(g,1.56,0,-.43,i,.52))
      },yaw)
    }
    for(const x of [-29.7,-18,18,29.7]){
      const z=s*6.49
      if(!clear(runs,x,z,1.61,1.9)||ctx.key==='d.onsen_valley'&&s<0)continue
      gardenTree(g,x,0,z,shrine?'pine':x*s>0?'sakura':'maple',.53+.045*s,x)
      if(s>0)g.model('nature.frame.leaves',{x:x+.54,y:2.01,z:z+.32,scale:.58},()=>shrub(g,x,0,z,2))
    }
  }
  for(const s of sides){
    const x=3.43*s
    if(clear(runs,x,5.65,.61,1.3)){
      g.model('nature.frame.fence',{x,y:0,z:5.65,yaw:half,w:1.29,h:.76},()=>rail(g,x-.41,x+.41,5.65,0,'cedar'))
      shrub(g,x,.01,4.78,2,.52)
    }
    for(const a of sides) {
      const z=a*3.13
      for(let j=0;j<18;j++){
        const u=s*(4.4+j*2.31)
        if(!clear(runs,u,z,.5,.39))continue
        // 雨水口与零星落花，条石顺着排水沟嵌入道路，不增高可走面。
        g.b('seabed',u,.012,z,.48,.023,.23)
        for(let n=-2;n<=2;n++)g.b('iron',u+n*.085,.025,z,.032,.018,.235)
        if(g.fine)for(let n=1;n<=4;n++){
          const t=u*1.4+n*5
          g.b(n%3?'blossom':'lichen',u+.56*Math.cos(t),.028,z-a*(.24+.39*Math.sin(t)),.058,.01,.097,0,t)
        }
      }
    }
  }
}

function slopeTerraces(g,ctx,w,d,{northTemple=false,southDrop=true}={}) {
  const runs=setbacks(ctx)
  const harbor=ctx.key==='d.harbor_town',pier=ctx.key==='d.pier_ocean'
  const festive=harbor||/soba_alley|lantern_slope|rain_alleys|hanamachi|tram_terminus|concession/.test(ctx.key)
  const start=harbor?5.2:4.6,end=harbor?8.4:6.8
  // 港町下层沿实体基脚逐段收窄。中部 7.2 米宽的街口不挖槽。
  const cutouts=sides.flatMap(s=>runs(s<0?-11.45:3.6,s<0?-3.6:11.45,start,Math.min(7.56,end))
    .filter(([a,b])=>b-a>2.7))
  const slots=pier?[]:[{z0:start,z1:Math.min(7.56,end),cutouts}]
  if(harbor) {
    const tails=cutouts.flatMap(([a,b])=>runs(a,b,7.56,end)).filter(([a,b])=>b-a>.61)
    slots.push({z0:7.56,z1:end,cutouts:tails})
    for(const [l,r] of tails) {
      coping(g,l,r,7.56,end,-.95)
      g.b('rain',(l+r)/2,-.46,end-.07,r-l,.99,.14)
    }
  }
  if(!southDrop) {
    const hd=d/2
    slots.push({z0:hd-1,z1:hd,cutouts:[[-26.1,-21.9],[21.9,26.1]]})
    for(const x of [-24,24])slab(g,'ashlar',x-2.1,x+2.1,hd-1,hd-.3,-.04)
  }
  islandBed(g,ctx,w,d,slots,!southDrop)
  roadPaving(g,ctx)
  streetDressing(g,ctx,runs,w)
  if(!pier) {
    northBank(g,runs,harbor,festive)
    southBank(g,cutouts,start,Math.min(7.56,end),harbor)
    shopShoulders(g,runs,harbor,festive)
  }
  outerTerraces(g,w,d/2,-1,northTemple)
  if(southDrop)outerTerraces(g,w,d/2,1,false)
}


// 纸灯坂的局部 +X 旋转后指北。架线止于北坡，升降台与南侧街口只铺地轨。
function streetTrack(g,length,vertical=false) {
  const {b}=g
  g.at(0,0,0,()=>{
    if(vertical) {
      const start=length*.27,end=length*.46,h=5.72
      for(const x of [start,end]){
        g.c('tramGreen',x,h/2+.09,-3.42,.053,.083,h+.18,8)
        g.c('ashlar',x,.24,-3.42,.145,.18,.48,8)
        g.r('tramGreen',[x,h,-3.42],[x,h,0],.042)
        g.r('tramGreen',[x,h-.84,-3.42],[x,h,-2.17],.03)
        g.c('rice',x,h-.09,0,.075,.075,.18,8)
      }
      g.r('mirrored',[start,h-.18,0],[end,h-.18,0],.016)
    } else {
      const offset=3.49
      for(const s of sides){
        for(const x of [-length*.46,length*.46]){
          b('ink',x,2.76,s*offset,.144,5.52,.145)
          b('ink',x,5.21,s*offset*.5,.123,.138,offset)
          g.r('ink',[x,4.1,s*offset],[x,5.21,s*(offset-1.6)],.064)
        }
      }
      b('mirrored',0,5.14,0,length,.066,.071)
    }
    const n=Math.ceil(length/6)
    for(let i=0;i<n;i++)g.k.add('tram',{x:((i+.5)/n-.5)*length,y:.029,scale:[length/(6*n),.21,1.26],tier:2})
  },vertical?half:0)
}

// 差异化日式铺装：可切换为石阶飞石(stepping)、花街朱廊(hanamachi)、红砖洋馆道(brick)或传统御影石参道(sando)。
function streetSurface(g,ctx,w,d,style='stepping') {
  const {b,at,lod}=g

  if(style==='sando') {
    // 山顶大社南北十字御影石参道与朱铜神纹坛。
    b('curb',0,.015,0,7.2,.03,d-2)
    // 中心坛在路缘处收角，南侧不跨入下阶槽。
    b('rain',0,.02,0,8.88,.03,8.88)
    b('curb',0,.028,0,8.62,.03,8.62)
    g.t('vermilion',0,.048,0,4.2,.14,half)
    g.t('goldLeaf',0,.052,0,3.2,.08,half)
    for(const s of sides) {
      b('rain',s*24,.014,0,32,.024,5.4)
      for(let i=0;i<6;i++) b('curb',s*(12+i*5.2),.028,0,2.2,.03,4.2)
    }
    return
  }

  if(style==='brick') {
    // 港町与红砖街的湿石路、窄砖带和花岗岩压边。
    b('rain',0,.001,0,w-2,.022,6.4)
    for(const s of sides)b('port',0,.012,s*2.68,w-2,.012,.44)
    for(const s of sides) {
      b('curb',0,.009,s*3.4,w-2,.025,.46)
      if(lod) for(let x=-40;x<=40;x+=8) {
        if(Math.abs(x)<19)continue
        b('rain',x,.02,s*4.9,5.4,.024,1.9)
      }
      for(const x of [-40,40]) {
        at(x,0,s*5.55,()=>prop(g,'gasLight',0,0,0,.92),s===1?Math.PI:0)
      }
    }
    return
  }

  if(style==='hanamachi') {
    // 花街在石路上嵌朱漆边，雪洞灯照亮木桥。
    b('rain',0,.001,0,w-4,.022,4.8)
    for(const s of sides)b('wine',0,.011,s*2.16,w-4,.012,.15)
    for(const s of sides) {
      b('ashlar',0,.008,s*3.8,w-4,.016,1.15)
      b('rain',0,.022,s*4.48,w-4,.034,.28)
      for(const bx of [-34,-14,0,14,34]) {
        b('cedar',bx,.048,s*3.8,3.8,.07,1.55)
        b('vermilion',bx,.1,s*4.52,3.8,.08,.12)
      }
      for(const x of [-40,-24,24,40]) prop(g,'bonbori',x,0,s*5.45,.95)
    }
    return
  }

  // 默认和风石叠飞石道（stepping）：错落花岗岩青石板块 + 两侧木排水篦 + 挂纹灯笼
  for(let x=-w/2+4;x<=w/2-4;x+=3.8) {
    const shift=(Math.abs(Math.round(x))%2)?0.42:-0.42
    b(Math.round(x)%3?'rain':'ashlar',x,.003,shift,3.2,.024,2.5)
  }
  for(const s of sides) {
    for(const x of [-40,-24,24,40]) {
      at(x,0,s*5.45,()=>{
        b('cedar',0,1.61,0,.14,3.22,.14)
        b('ink',-.42,3.05,0,1.18,.12,.12)
        b('rain',0,.26,0,.44,.52,.44)
        hanging(g,-.82,3.05,0,true,.92)
      },s===1?Math.PI:0)
    }
  }
}

const tide=-1.56
function vessel(g,x,z,yaw,big) {
  // 两种船都用共享模型的水线锚点和内舱底板。
  g.at(x,tide,z,()=>{
    const w=big?6.88:3.96,d=big?2.64:1.46
    g.model(big?'street.fishingBoat':'street.rowboat',{},()=>{
      for(let i=-4;i<=4;i++){
        const beam=d*(1-.026*i*i)
        g.b('ink',i*w/9,.087,0,w/9+.013,.46,beam)
        g.b('cedar',i*w/9,.337,0,w/9,.046,beam*.95)
      }
      if(big)g.c('cedar',.7,1.9,0,.06,.105,3.8,8)
    })
    const top=big?1.88:2.16
    g.c('cedar',-w*.31,top/2+.08,0,.035,.061,top-.08,8)
    g.r('ink',[-w*.31,top,0],[-w*.31,top,d*.49],.042)
    hanging(g,-w*.31,top,d*.44,true,big?.57:.72)
    if(big)g.model('street.rope',{x:w*.24,y:.54,z:.16,scale:.74},
      ()=>g.t('reed',w*.24,.56,.16,.33,.074,half))
  },yaw)
}

function pier(g,x,hd,long){
  const length=long?19:8.5,w=long?4.4:2.82
  g.at(x,0,hd,()=>{
    for(const s of sides)g.b('ink',s*(w*.5-.37),-.29,length/2,.26,.4,length)
    const n=Math.ceil(length/.36)
    for(let j=0;j<n;j++)g.b(j%4?'cedar':'wood',0,-.075,(j+.5)*length/n,
      w+Math.sin(j)*.064,.15,length/n-.018)
    const spans=long?5:3
    for(const s of sides)for(let j=0;j<=spans;j++){
      const px=s*w/2,z=.33+(length-.6)*j/spans
      g.model('street.pierPost',{x:px,y:-2.21,z,h:2.92},()=>g.c('cedar',px,-.75,z,.17,.24,2.92,9))
      if(j>0){
        const from=z-(length-.6)/spans
        g.path('reed',.037,[px,.49,from],[px,.24,(z+from)*.5],[px,.49,z])
      }
      if(j===spans || (!j&&s<0)) {
        g.c('ink',px,1.62,z,.072,.103,2.42,8)
        g.r('cedar',[px,2.79,z],[px+s*.87,2.79,z],.063)
        hanging(g,px+s*.72,2.76,z,s<0,.88)
      }
    }
    g.model('street.rope',{x:0,y:.017,z:length-1.08},()=>g.t('reed',0,.09,length-1.08,.43,.06,half))
    prop(g,'cedarPail',-.61,.02,1.14,.82)
    if(long)g.k.add('crates',{x:1,z:3.4,scale:.78})
  })
}

// 灯臂斜挑出海堤，朝南看时灯芯与立杆错开。最外一道系泊桩在船后，给开阔水面留出灯影。
function landingLights(g,x,hd,side) {
  for(const s of sides) {
    const u=x+s*3.5,v=x+s*2.49,z=hd-.23
    g.c('ashlar',u,.22,z,.16,.21,.44,8)
    g.c('tramGreen',u,1.51,z,.054,.083,2.34,8)
    g.c('mirrored',u,2.57,z,.09,.09,.13,8)
    g.r('cedar',[u,2.59,z],[v,2.59,hd+1.31],.052)
    g.r('tramGreen',[u,2.08,z],[(u+v)/2,2.59,hd+.54],.034)
    hanging(g,v,2.59,hd+1.31,s===side,.89)
  }
  const px=x-side*3.9,z=hd+9.6
  g.model('street.pierPost',{x:px,y:tide-1.5,z,h:2.92},()=>g.c('cedar',px,tide,z,.14,.23,2.92,9))
  g.c('cedar',px,.51,z,.058,.079,1.55,8)
  g.r('mirrored',[px,1.22,z],[px+side*.83,1.22,z],.049)
  hanging(g,px+side*.71,1.22,z,true,.83)
}

// 北道两翼的远山。底岩连续穿过街口，远坡退到邻街地面以下，近脊和松林避开路幅。
function northRidge(g,hw,back,end){
  const far=end.z-24
  slab(g,'seabed',-hw,hw,far,back,-1.82)
  // 收住街口正下方与两侧岩壁之间的深沟。顶面不高于 0，跨区缓坡仍从沟上经过。
  g.o('seabed',0,-6.2,end.z-9,hw+14,6.2,51)
  for(const s of sides){
    // 海岬外轮廓错开，崖脚没入海水，俯瞰时不露出地基的长直侧边。
    const flank=s*(hw-6)
    g.o('hillside',flank,-4.6,back-25+s*3,18,9.4,27)
    g.o('seabed',flank,-6,end.z-8-s*2,19,9.6,32)
    g.o('hillside',s*24,-5.4,end.z-3,15,9.2,24)
    // 前排贴住旧崖背面，远排向山口降低。
    for(const [x,z,w,h,d,yaw] of [
      [19,back-22+s,19,11.8+s,20,.31],
      [33,back-19-s*3,22,13.2-s,21,-.22],
      [hw-1,back-23+s*2,19,10.7,22,.38],
      [24,end.z-5,19,8.4,18,-.19],
      [hw-8,end.z-2-s*3,23,9.1,19,.27]
    ]){
      g.model('nature.cliff.1',{x:x*s,y:-3.1,z,w,h,d,yaw:yaw*s,tint:0x394f49,lod:1},
        ()=>g.o('hillside',x*s,-3.1,z,w*.53,h,d*.54))
    }
    // 只在靠前的两道山肩成丛植松，留出深沟和后方站舍的轮廓。
    const shoulder=back-18+s*1.4
    for(const x of [19,39])g.o('hillside',s*x,-2,shoulder,8,10,8)
    for(const [x,z,h] of [[17,-1,8.1],[20,1.6,10.6],[22,-.8,6.4],[38,1,9.3],[41,-1.4,6.7]]){
      const u=s*x,v=shoulder+z
      g.model('nature.tree.pine',{x:u,y:5.7,z:v,h,yaw:u*.61,tint:0x244638,lod:1},
        ()=>g.c('pine',u,5.7+h/2,v,.05,1.7,h,7))
    }
  }
}

// 西桥入湾，北坡接山口。临时同屏的邻街有自己的地基，桥后延伸的路面退到它下面。
function harborOutskirts(g,hw,hd){
  const back=-hd-21.4
  function bluff(x,z,w,h,d,yaw=0) {
    g.model('nature.cliff.1',{x,y:tide-1.54,z,w,h,d,yaw},
      ()=>rock(g,x,tide-1.54,z,'l',h/2.1,yaw))
  }
  // 两侧水域只接到原海面的北沿，避开重叠水面。东侧岩岬从林坡逐渐收成潮礁。
  for(const s of sides){
    const x=s*(hw+64)
    g.b('sea',x,tide-.045,hd-64.5,128,.09,128)
    g.b('seabed',x,tide-5,hd-64.5,128,1.2,128)
    for(let i=0;i<5;i++) {
      const z=back+5.8+i*13.8-(s<0&&i===2?2.1:0)
      if(s<0 && Math.abs(z)<10)continue
      const u=s*(hw+5.2+.68*Math.cos(i*4+s)),h=8.2-i*.91+.85*Math.sin(i+s)
      bluff(u,z,12.6,h,18.6,s*.23*Math.sin(i*2))
      rock(g,u+s*6.1,tide-.81,z+3.2,'l',1.25+.38*Math.cos(i),i)
    }
    for(let i=0;i<3;i++){
      const x=s*(15+i*16),z=back-8.6-1.1*Math.cos(i+s)
      bluff(x,z,21,10.4+2.2*Math.sin(i*2+s),16.8,.09*s)
      // 松树扎在两幢屋之间的台地，不穿过长屋后檐。
      gardenTree(g,s*[8.39,21.18,33.24][i],3.25,back+1.04,'pine',.79+.12*i,s)
    }
  }
  for(const road of g.ctx.roads??[]){
    const end=road.path.at(-1)
    if(!end || !(end.x<-hw || end.z<back))continue
    const west=end.x<-hw,halfWidth=road.width/2
    g.at(end.x,end.y,end.z,()=>{
      // 局部 +Z 朝向远端。站在接缝上仍可看见两侧石垣间的通路。
      slab(g,'rain',-12,12,0,13,-.06)
      for(const side of sides) {
        const u=side*(halfWidth+4.6)
        g.b('ashlar',u,-1.61,.24,8.65,3.1,3.7)
        g.b('curb',u,-.03,.24,8.77,.15,3.76)
        hillsideHouse(g,u,-.06,6.4,7.63,false,false,side<0?1:2)
        terraceLamp(g,side*(halfWidth+.89),.05,.36,.83)
        gardenTree(g,side*10.36,.04,.26,'pine',.87,side)
      }
    },west?-half:Math.PI)
    if(west){
      for(const side of sides)bluff(end.x+2.8,side*11.6,15.7,5.1,9.3,side*.26)
      for(let j=0;j<3;j++){
        const x=end.x+(-hw-end.x)*(.22+j*.27)
        g.b('ashlar',x,-1.74,0,.98,3.33,road.width-.68)
        g.b('curb',x,-.42,0,1.43,.44,road.width+.24)
      }
    }else{
      northRidge(g,hw,back,end)
      for(const s of sides)bluff(s*9,end.z+14,10.7,10,26,s*.04)
    }
  }
}

function harborEdge(g,w,hd,withPiers=false){
  const {b}=g
  const town=g.ctx.key==='d.harbor_town'
  // 海湾只保留一层顶面，倒坡的石滩向外沉入深水。
  const span=w+256
  b('sea',0,tide-.045,hd+103.75,span,.09,208.5)
  b('seabed',0,tide-5,hd+103.75,span,1.2,208.5)
  if(town)harborOutskirts(g,w/2,hd)
  // 深水从墙脚开始。局部碎石滩才进入水材质 0.45 m 的白沫区，船边仍按真实深度起沫。
  b('seabed',0,tide-1.91,hd+2.24,w+.6,.73,3.92,.49)
  // 南堤留两条净宽 4.2 米的梯口。石砌护墙分跨建造，挂铁环的一侧朝海。
  for(const [l,r] of [[-w/2,-26.1],[-21.9,21.9],[26.1,w/2]]){
    const n=Math.ceil((r-l)/4)
    for(let i=0;i<n;i++){
      const x=l+(i+.5)*(r-l)/n,width=(r-l)/n
      g.model('arch.quayWall',{x,y:-2.2,z:hd-.14,w:width,h:2.21},()=>{
        b('ashlar',x,-1.12,hd-.14,width,2.21,.88)
        b('curb',x,-.08,hd-.14,width,.19,.91)
        g.t('mirrored',x,-.91,hd+.34,.21,.048)
      })
      const nearSteps=town&&Math.abs(Math.abs(x)-24)<4.5
      if(!nearSteps && i%2===0 && Math.abs(Math.abs(x)-9.32)>2.36) {
        prop(g,'harborRope',x,.025,hd-.26,.77)
        g.model('street.rope',{x:x+.69,z:hd-.63,y:.02,scale:.56},()=>g.t('reed',x+.69,.07,hd-.63,.24,.034,half))
      }
      const off=Math.sin(i*4.7+l)
      if(!nearSteps && Math.abs(Math.abs(x)-9.32)>2.36 && off>-.36){
        b('seabed',x,tide-.49,hd+.68,width*(.52+.28*off),.62,.93+.53*off,.12,off*.15)
        rock(g,x+.48,tide-.46,hd+.85+off*.46,'m',.82+off*.29,i)
        if(g.lod)rock(g,x-.27,tide-.12,hd+1.17+off*.36,'s',.84,i)
      }
    }
  }
  for(const side of sides){
    const x=24*side
    flight(g,x-2.1,x+2.1,hd-.3,hd+2.9,-.04,-1.44,5)
    // 石阶两侧的铁柱、盘绳与渔具退到通行线外。
    if(town)landingLights(g,x,hd,side)
    else {
      for(const a of sides){
        const u=x+a*2.57
        g.c('ink',u,1.44,hd-.46,.096,.147,2.88,9)
        g.r('cedar',[u,2.76,hd-.46],[u,2.76,hd+.86],.079)
        hanging(g,u,2.76,hd+.68,a<0,.98)
      }
      g.k.add('barrelStack',{x:x+side*3.67,z:hd-.91,scale:.69})
      g.model('street.anchor',{x:x-side*3.73,z:hd-.67,scale:.79,yaw:.4},()=>{
        g.t('iron',x-side*3.73,1.07,hd-.67,.16,.046)
        b('iron',x-side*3.73,.47,hd-.67,.12,.94,.12)
      })
    }
    g.k.add('winch',{x:side*40,z:hd-.83,scale:.73})
    g.k.add('crates',{x:side*37.83,z:hd-.7,scale:.71})
    pier(g,side*31.7,hd,withPiers)
    vessel(g,side*25.4,hd+(town?7.2:5.09),-side*.24,false)
    vessel(g,side*35.89,hd+7.24,side*1.42,true)
    vessel(g,side*14.55,hd+5.9,side*.31,true)
    pier(g,side*9.32,hd,false)
    vessel(g,side*5.79,hd+4.82,side*1.49,false)
    for(const u of [2.98,15.8,42.96]){
      const px=u*side
      prop(g,'stoneLight',px,.02,hd-(town?.19:.45),town?.94:.84)
      g.model('nature.reeds',{x:px,y:tide-.31,z:hd+.82,scale:.68},
        ()=>shrub(g,px,tide-.13,hd+.82,1,.64))
    }
    for(let i=0;i<4;i++){
      const sx=side*(12+i*18),z=hd+39+9*Math.sin(i+side)
      g.model('nature.cliff.1',{x:sx,y:tide-1.2,z,w:13+i*2,h:4+i*1.3,d:7.4},
        ()=>rock(g,sx,tide-1.6,z,'l',3.5))
      gardenTree(g,sx,tide+2+i*1.24,z,'pine',.7+i*.12,side)
    }
  }
}

function garden(g,x,z){
  gardenTree(g,x,0,z,x<0?'maple':'sakura',.76,x)
  prop(g,'stoneLight',x-1.19,0,z+.74,.87)
  for(let j=0;j<4;j++){
    const u=x+.63*j
    shrub(g,u,0,z-.63,j,.74+.12*Math.sin(j))
    rock(g,u,0,z+.64*Math.sin(j),'s',.86,j)
  }
}

function valley(g,hd){
  // 不让温泉溪床与不透明街基相交。溪涧沿北台第一层两翼展开，露天汤池另设在临街矮台。
  for(const s of sides){
    const x=s*24,z=-hd-2.24
    g.at(x,1.5,z,()=>{
      g.b('seabed',0,.07,0,27.6,.14,3.28)
      g.b('bath',0,.62,0,27.12,.055,3.15)
      for(const side of sides){
        for(let i=-9;i<=9;i++){
          const xx=i*1.45
          rock(g,xx,-.03,side*1.64,'m',1.13+.16*Math.sin(i*3.42),.17*side)
          if(i%4===0)g.model('nature.reeds',{x:xx+.32,y:.36,z:side*1.43,scale:.61},
            ()=>shrub(g,xx,.24,side*1.57,i,.82))
        }
        for(let j=-1;j<=1;j++)rock(g,side*13.47,.04,j*1.19,'m',1.23,j)
        terraceLamp(g,side*9,.78,1.74,.74)
        steam(g,side*8,.66,-.16,1.44)
      }
      steam(g,0,.66,.13,1.3)
    })
    const u=19.58*s
    // 临街池沿与北台留缝，石灯贴近内弯，避免在路面投射高处的冷色光斑。
    prop(g,'hotSpring',u,.025,-5.56,[1.05,1,.97])
    for(const [dx,dz,scale] of [[-2.57,-.68,.77],[-2.45,.36,.63],[-1.72,1.16,.72]]){
      rock(g,u+s*dx,-.035,-5.56+dz,'m',scale,dx*s)
    }
    g.light([u+s*.48,.76,-5.62],0x345955,.46,1.28,{kind:'room',drop:.24,pool:.83})
    prop(g,'cedarPail',u+s*3.02,0,-4.72,.84)
    terraceLamp(g,u-s*2.92,0,-6.52,.64)
    g.model('street.bench',{x:u,y:.01,z:5.56},()=>prop(g,'bathStool',u,0,5.56))
  }
}

function terrace(g,ctx,stops,frame,deck) {
  const levels=ctx.stops??stops
  const foot=ctx.at?.y??ctx.activeY??(ctx.floor??0)*3
  const level=levels.includes(foot)?foot:0
  // 纸灯坂逐层剖开。上层平台隐去时，承柱也只到可见楼板，吊架与钢索留给全层视图。
  const cut=ctx.key==='d.lantern_slope'&&!ctx.showAllFloors
  const support=cut?level:levels[levels.length-1]
  const top=cut?level:support+3.8
  for(const s of sides) {
    if(cut)prop(g,'bonbori',s*3.88,level,level?-2.74:-3.32,.78)
    if(!top)continue
    for(const a of sides){
      const x=s*3.88,z=a*3.32
      g.c(frame,x,top*.5,z,.112,.154,top,8)
      if(!cut)g.r('mirrored',[x*.92,level,z*.94],[x*.92,top,z*.94],.043)
      g.b(frame,s*11.38,support/2,z,.23,support,.26)
    }
    if(cut)continue
    g.b(frame,0,top,s*3.32,8.12,.19,.31)
    g.t('mirrored',s*3.89,top,3.31,.36,.065)
  }
  for(const y of levels) {
    if(!y||(!ctx.showAllFloors && y>level))continue
    for(const s of sides){
      g.b(deck,s*8.04,y-.18,0,12.04,.36,6.32)
      for(const a of sides) {
        g.b(frame,s*8,y+.94,a*3.14,12.09,.13,.15)
        g.r(frame,[s*11.38,y-2.58,a*3.21],[s*9,y-.19,a*3.21],.13)
        for(let j=0;j<=8;j++) g.b(frame,s*(2.1+1.48*j),y+.46,a*3.14,.089,.97,.081)
        prop(g,'crestLantern',s*12.59,y-.32,a*3.11)
      }
      g.b(frame,s*14,y+.93,0,.15,.15,6.37)
      prop(g,'bonbori',s*13.83,y,2.76,.84)
    }
  }
  g.b(deck,0,level-.157,0,4.05,.316,6.3)
  for(const s of sides) g.b('goldLeaf',0,level+.018,s*3.02,4.1,.037,.12)
}

export const models={
  'd.harbor_town'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??48
    streetSurface(g,ctx,w,d,'brick')
    slopeTerraces(g,ctx,w,d,{southDrop:false})
    harborEdge(g,w,d/2,false)
    // 桥头到东街的灯位交替压在两侧路肩，坡脚的两盏沿北道错开。
    for(const [x,z] of [[-36,-3.94],[-25.4,3.96],[25.4,-3.96],[36,3.94],[-3.86,-15.4],[3.86,-21.5]]){
      g.k.add('gasLamp',{x,z,tier:2,lights:false})
      g.light([x,2.46,z],0xffbc77,1.16,8.2,{kind:'lamp',pool:4.36})
    }
    for(const s of sides) {
      prop(g,'strawBundle',s*24,0,6.2)
      prop(g,'rickshaw',s*24,0,-6.1,1.05,s*half)
    }
  },
  'd.pier_ocean'(g,ctx){
    const w=ctx.width??104,d=ctx.depth??44
    streetSurface(g,ctx,w,d,'brick')
    slopeTerraces(g,ctx,w,d,{southDrop:false})
    harborEdge(g,w,d/2,true)
    for(const x of [-24,24])strand(g,setbacks(ctx),x)
  },
  'd.concession'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??52
    terrace(g,ctx,[0,7],'tramGreen','port')
    streetSurface(g,ctx,w,d,'brick')
    slopeTerraces(g,ctx,w,d,{southDrop:false})
    harborEdge(g,w,d/2,false)
    for(const x of [-24,24]) {
      g.b('port',x,.9,-6.2,5.6,1.8,.52)
      g.b('curb',x,1.84,-6.2,6,.18,.68)
      prop(g,'gasLight',x,1.94,-6.2,.85)
    }
  },
  'd.tram_terminus'(g,ctx){
    const w=ctx.width??100,d=ctx.depth??44
    streetSurface(g,ctx,w,d,'brick')
    slopeTerraces(g,ctx,w,d)
    streetTrack(g,w)
    for(const x of [-24,24]) prop(g,'stationSign',x,0,-4.2)
  },
  'd.soba_alley'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??56
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d)
    for(const x of [-24,24]) {
      prop(g,'noodleRack',x,0,6.2)
      prop(g,'strawBundle',x+2,0,6.2)
    }
  },
  'd.lantern_slope'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??48
    terrace(g,ctx,[0,8,16],'ink','cedar')
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d)
    streetTrack(g,d,true)
    // 轨旁雪洞灯在湿石上的冷色回光，落在脚边与外轨之间。
    if(g.night || g.phase==='dusk'){
      g.light([-1.76,1.84,.93],0x82a7ce,.54,4.8,{kind:'crystal',drop:1.62,pool:2.34})
    }
    for(const x of [-21,21])strand(g,setbacks(ctx),x,6.12)
    for(const s of sides) {
      prop(g,'rickshaw',s*24,0,-6.2*s,1,s*half)
      prop(g,'stationSign',s*19.46,0,s*5.84)
    }
  },
  'd.rain_alleys'(g,ctx){
    const w=ctx.width??104,d=ctx.depth??44
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d)
    for(const s of sides) {
      strand(g,setbacks(ctx),s*21)
      prop(g,s>0?'sealedWell':'kasa',s*24,0,6.2)
      prop(g,'stoneLight',s*24,0,-6.2)
    }
    if(ctx.tags?.includes('three_knocks')) prop(g,'borrowedUmbrella',-22,0,-5.8,.95)
  },
  'd.hanamachi'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??52
    streetSurface(g,ctx,w,d,'hanamachi')
    slopeTerraces(g,ctx,w,d)
    for(const x of [-21,21])strand(g,setbacks(ctx),x)
  },
  'd.curio_market'(g,ctx){
    const w=ctx.width??100,d=ctx.depth??44
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d)
    for(const [i,item] of ['incense','judgeScales','oldMirror','mothScreen'].entries()){
      const x=[-26,-22,22,26][i]
      g.b('ink',x,.44,6.1,3.2,.88,1.28)
      prop(g,item,x,.89,6.1,.85)
    }
    for(const x of [-24,24]) prop(g,'kasa',x,0,-6.1,1.12)
  },
  'd.exorcist_ward'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??56
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d,{northTemple:true})
    for(const s of sides){
      garden(g,s*24,6.2)
      prop(g,'prayerBoard',s*24,0,-6.2)
      prop(g,'gohei',s*21,0,-6.2)
    }
  },
  'd.onsen_valley'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??48
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d)
    valley(g,d/2)
    for(const x of [-24,24]) garden(g,x,6.2)
  },
  'd.longhouse_hill'(g,ctx){
    const w=ctx.width??104,d=ctx.depth??44
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d)
    for(const x of [-24,24]) {
      strand(g,setbacks(ctx),x*.86)
      prop(g,'cedarPail',x,0,6.2,1.1)
    }
  },
  'd.torii_steps'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??52
    terrace(g,ctx,[0,12],'wine','cedar')
    streetSurface(g,ctx,w,d,'sando')
    slopeTerraces(g,ctx,w,d,{northTemple:true})
    for(let i=-4;i<=4;i++){
      if(Math.abs(i)<=1)continue
      g.at(0,0,i*5.5,()=>torii(g,i%3===0),0,[1.85,1.32,1.26])
    }
    for(const x of [-24,24]) garden(g,x,-6.2)
  },
  'd.grand_shrine_peak'(g,ctx){
    const w=ctx.width??100,d=ctx.depth??44
    streetSurface(g,ctx,w,d,'sando')
    slopeTerraces(g,ctx,w,d,{northTemple:true})
    // 山顶大社南北双朱红鸟居 + 净手亭 + 绘马廊 + 石灯笼阵列
    g.at(0,0,17.2,()=>torii(g,true),0,[1.85,1.42,1.38])
    g.at(0,0,-16.8,()=>torii(g,true),0,[1.85,1.38,1.38])
    for(const s of sides){
      garden(g,s*25,-6.2)
      prop(g,'handBasin',s*22,0,6.1,1.22)
      prop(g,'prayerBoard',s*26,0,6.1,.95)
      for(const x of [20,24,40]) prop(g,'stoneLight',s*x,0,s>0?5.6:-5.6,.96)
    }
  },
  'd.stone_buddha'(g,ctx){
    const w=ctx.width??96,d=ctx.depth??56
    streetSurface(g,ctx,w,d,'stepping')
    slopeTerraces(g,ctx,w,d,{northTemple:true})
    const runs=setbacks(ctx)
    for(const s of sides){
      for(const [i,x] of [21,26,29,38,42].entries()){
        const z=s*(5.72+Math.sin(i*2)*.45)
        if(clear(runs,x,z,3.1,2.56))prop(g,i<3?'bamboo':'withered',x,0,z,1.1,i*.67)
      }
      prop(g,'stoneLight',24,0,s*5.5)
    }
  }
}
// V4 路面、踏鼻、梯下实心路堤和外围地形由 terrainSkin 拼接。这里按山势补
// 街内的石垣基座和外坡。坐标为岩台中心 x,z、顶高、两向顶半径、走向和面材。
// 顶面低于各自相邻街面，坡脚放大咬进相邻岩台，栈桥、汤溪与吊笼井留空。
const footholds={
  harbor_town:[[-10,-8,-1.62,13,6,.14],[9,-7,-1.31,12,6,-.21],[18,-13,.38,6,5,.5]],
  pier_ocean:[[12,-11,-1.68,14,6,-.08],[22,-15,-1.16,7,6,.42]],
  concession:[[-6,2,-2.18,11,12,.21],[6,-2,-1.6,10,14,-.23],[0,-11,-.72,13,6,.08],
    [-17,-7,-1.03,7,6,-.41],[11,12,-2.48,9,7,.52]],
  tram_terminus:[[1,-7,-2.27,13,8,.05],[-11,4,-2.31,9,10,-.22],[10,6,-2.37,10,8,.37],
    [9,11,-1.16,8,5,-.14,'riverPebble']],
  soba_alley:[[-4,-1,-1.35,11,11,.52],[7,1,-1.08,8,10,-.28],[5,-11,.37,10,6,-.1]],
  lantern_slope:[
    // 茶街北墙、车夫台南墙与晒台西墙共用这一整块岩床，压入三折梯底。
    [-4,8,-1.21,12,8.2,-.08],[1,-2,-.65,13,10,.08],[-10,-4,1.12,7,8,.35,'yoimiIshigaki'],
    [-7,4,-.38,7,4.4,.26,'yoimiIshigaki'],[.9,-6,2.48,9,6,-.17,'yoimiIshigaki'],
    // 晒台南侧的沟沿绕过檐角，一直接到东南远崖。轨道一侧向港町放低。
    [11,13,-1.33,14,9,.19],[18,8,.32,7,7,-.19,'yoimiIshigaki'],
    [16,19,-1.02,9,7,-.57],[6,19,-1.61,9,6,.15],[14,-9,1.73,10,10,-.36],
    [-7,-15,1.63,14,7,-.16],[-15,8,-1.55,6,7,-.08],[-4.3,9,-1.05,6.8,2.32,.14,'riverPebble']
  ],
  rain_alleys:[[-6,-4,-2.78,11,9,.1,'riverPebble'],[4,4,-2.64,10,8,.49],[-12,6,-2.96,7,6,-.17]],
  hanamachi:[[-4,-3,-1.61,12,8,.32],[9,-2,-1.46,9,8,-.61],[1,8,-2.4,13,7,-.09]],
  curio_market:[[-6,-4,-1.21,10,9,-.15],[6,-4,-2.47,9,10,.26],[6,7,-2.94,9,8,-.16,'riverPebble']],
  exorcist_ward:[[-11,0,-3.34,9,11,-.41],[2,-1,-1.35,11,9,-.08],[13,0,-1.04,7,10,.2]],
  onsen_valley:[[-13,-6,-4.28,8,11,.09],[12,-4,-4.46,9,12,-.19],
    [-13,7,-5.63,9,5.2,.03,'riverPebble'],[15,7,-5.38,9,7,.46,'riverPebble']],
  longhouse_hill:[[-8,3,-1.56,12,7,-.19],[8,3,-1.13,11,8,.07],[3,-6,.85,16,5,.09,'yoimiIshigaki']],
  torii_steps:[
    [-4,23,-1.45,12,11,-.26],[8,21,-1.19,9,11,.29],[-6,14,.11,8,5,.24],
    [7,9,1.6,9,7,-.62,'yoimiIshigaki'],[-4,5,2.31,10,9,-.18],
    [4,-5,3.87,10,10,.25],[-7,-9,5.69,9,9,.27,'yoimiIshigaki'],[2,-15,6.77,11,7,-.28],
    [2,32,-1.36,13,7,.16],[10,34,-.64,7,5,-.47,'yoimiIshigaki'],[-9,33,-.93,7,5,.29]
  ],
  grand_shrine_peak:[[-6,4,-1.12,12,10,-.21],[9,3,-.89,12,9,.36],[-1,-9,.7,17,7,.06,'yoimiIshigaki']],
  stone_buddha:[[-16,2,-1.51,9,7,.17],[-10,6,-3.55,12,10,-.2],[3,7,-3.38,12,10,.34],
    [8,-3,-1.06,12,7,-.12,'yoimiIshigaki'],[15,5,-3.74,8,9,.17],[0,-8,-.95,11,6,.29]]
}
function outcrop(g,bottom,x,z,y,rx,rz,yaw,material){
  const h=y-bottom,r=Math.sqrt(rx*rz)
  // 岩床的上下口、埋深与 F3 一致。按实际半径铺纹，避免将一米纹理拉到十几米宽。
  const skin=material??(y< -2?'blackwellDampFoot':y>1?'strataRock':x<0?'lichenRock':'sylvaneMossFoot')
  g.at(x,bottom,z,()=>g.c(skin,0,h/2,0,r,r*1.26,h,10),yaw,[rx/r,1,rz/r])
}

// 参道下半坡树梢低于鸟居横梁，石佛背面留出通向大社的隘口。
// 小杉的根盘、蕨叶和石隙共用岩台顶高，不借灯笼杆或墙面作支撑。
const lowerGroves={
  torii_steps:[[-8.2,30.6,4.78],[10.2,30.9,4.48],[12.6,32.4,5.64],
    [-9.5,20.1,4.19],[6.4,17.1,3.79],[-4.9,11.5,4.56],[8.4,3.6,4.79],[-8.2,-2.3,5.46]],
  stone_buddha:[[-20.8,-.92,5.25],[-20.9,6.94,4.83],[-12.9,11.2,5.25],[1.92,4.8,4.6],[15.2,6.97,5.71]],
  grand_shrine_peak:[[-12.5,8.1,5.02],[18,4.5,4.87]],
  lantern_slope:[[-8.6,8.47,3.13],[11.7,17.21,3.46],[18.9,12.44,4.44]],
  concession:[[-6.17,-3.56,4.34],[8.2,7.64,3.93]],
  curio_market:[[-8.72,-5.89,4.23],[1.04,-7.47,3.4]],
  onsen_valley:[[-10.9,-2.3,5.43],[14.72,-.18,5.82]]
}

// 雨水沿阶下凹处冲出砾沟，层石、苔痕和低灌丛把护墙接回山脚。
function foothills(g,d){
  const district=d.id.split('.').at(-1),bottom=Math.min(...d.bands)-4.3
  const banks=footholds[district]??[]
  for(const bank of banks)outcrop(g,bottom,...bank)
  const crowns=['pine.b','oak.a','bambooClump.a','cedar.a','pine.c','oak.b']
  for(const [index,[x,z,h]] of (lowerGroves[district]??[]).entries()){
    let y=-Infinity
    for(const [cx,cz,top,rx,rz,a] of banks){
      const co=Math.cos(a),si=Math.sin(a),dx=x-cx,dz=z-cz
      if(Math.hypot((dx*co-dz*si)/rx,(dx*si+dz*co)/rz)<=Math.cos(Math.PI/10))y=Math.max(y,top)
    }
    if(!Number.isFinite(y))continue
    const yaw=x*.76-z*.33
    const tree=crowns[(index+district.length)%crowns.length]
    streetUnit(g,'lot','foot/tree/'+index,t=>t.model('nature.tree.'+tree,{
      x,y:y-.17,z,w:h*.61,h,d:h*.57,yaw,lod:1
    },()=>t.c('pine',x,y+h*.45,z,.13,h*.25,h,8)))
    placed(g,'nature.rootSystem.rootMat.s6',x,y-.24,z,yaw,1,{w:3.42,h:.82,d:2.69,lod:1})
    placed(g,'nature.fernBed',x+.64,y-.14,z+.47,-yaw,.86,{lod:1})
  }
  if(district==='lantern_slope'){
    // 上层略向车亭收进，在茶屋北侧留出排水凹槽和两重笠石。
    for(const [x,z,y,w,depth,yaw] of [[-8.6,6.4,.36,8.4,2,.1],[-9.7,4.9,1.24,7.2,2.15,.1],
      [2.91,7.7,-.31,5.4,2.24,1.44],[11.3,14.5,-.05,8.2,1.9,-.11]]){
      g.at(x,y,z,()=>{
        g.b('yoimiIshigaki',0,-1.82,0,w,3.64,depth)
        g.b('copingStone',0,.029,0,w+.08,.115,depth+.09)
        for(const u of [-.32,.09,.28])g.b('mossJoint',u*w,-.16,depth*.5,w*.17,.34,.092)
      },yaw)
    }
    for(const [i,[x,z,y,size,scale]] of [[-10.2,7.7,-1.3,'m',1.1],[-8,7.5,-1.04,'s',1.7],
      [-5,6.9,-1.23,'l',.61],[-1,9.2,-1.19,'m',1.1],[1.3,7.1,-.94,'s',1.5],
      [8.9,16,-1.33,'l',.56],[13,15.9,-1.31,'m',1.35],[15.5,16.7,-1.36,'s',1.62]].entries()){
      rock(g,x,y,z,size,scale,i*1.6)
      if(i%3!==1)shrub(g,x-.34,y+.33,z+.19,i,1.1)
    }
  }
}
// 非通行的后巷与院坎。点为 [东、南、标高]，分段纵坡贯通到相邻台脚；
// 排水槽的槽底、槽唇与跨沟的压板都沿同一坡度，深基始终压进封缝岩床。
function runnel(g,points,width,side=1){
  for(let i=1;i<points.length;i++){
    const [x,z,y]=points[i-1],[u,v,h]=points[i]
    const dx=u-x,dz=v-z,dy=h-y,len=Math.hypot(dx,dz),pitch=Math.atan2(dy,len)
    const full=Math.hypot(len,dy),edge=width*.5*side
    g.at((x+u)/2,(y+h)/2,(z+v)/2,()=>{
      // 以倾斜面的法线偏移，不让长段上的沟沿陷进巷面。
      const strip=(mat,offset,w,thick,lift,span=full+.18,along=0)=>{
        const px=along*Math.cos(pitch)-lift*Math.sin(pitch)
        const py=along*Math.sin(pitch)+lift*Math.cos(pitch)
        g.b(mat,px,py,offset,span,thick,w,0,0,pitch)
      }
      strip('blackwellDampFoot',0,width+.74,2.18,-1.18,full+.57)
      strip('mud',0,width,.19,-.086)
      strip('wetLine',edge,.38,.15,-.026)
      for(const lip of sides)strip('weatheredStone',edge+lip*.24,.117,.19,.027)
      const n=Math.ceil(full/.87)
      for(let j=0;j<n;j++){
        const a=((j+.5)/n-.5)*full,wobble=Math.sin(j*2.63+x)
        if((j+i)%5!==0)strip(j%3?'pilgrimSlab':'riverPebble',-.12*side+wobble*.09,
          width*(.54+.11*wobble),.057,.029,full/n*(.86+.1*wobble),a)
        if(j===n-2)for(const end of sides)
          strip('slate',edge,.72,.081,.15,.29,a+.167*end)
      }
    },Math.atan2(-dz,dx))
  }
}

// 嵌进坡体的石垣承台，台外侧为 +Z。石脚埋在立面下部，
// 台上随街区设置蕨丛、芦苇、晒物围篱或叠置的矮墙。
function pocket(g,base,[x,z,y,w,d,yaw,kind]){
  const h=y-base
  g.at(x,y,z,()=>{
    const face=d*.5,salt=kind==='shore',garden=kind==='hedge',timber=kind==='fence'
    g.b(salt?'blackwellDampFoot':timber?'retainAshlar':'yoimiIshigaki',0,-h/2,0,w,h,d)
    g.b(garden?'sylvaneMossFoot':salt?'riverPebble':'lichenRock',0,.036,0,w+.03,.093,d+.02)
    g.b('weatheredStone',0,.076,face,w+.18,.18,.36)
    // 篱下露出条石，茶垣用苔脚，水口才留整块卵石。
    if(timber||garden){
      const step=w/(garden?3:2)
      for(let i=0;i<(garden?3:2);i++){
        const u=step*(i+.5)-w/2
        g.b(garden?'lichenRock':'strataRock',u,-.54-.11*Math.sin(x+i),face-.07,
          step*.97,.83,.58+.16*Math.cos(z+i),-.11,.09*Math.sin(x+i),.045)
      }
    }else g.model(salt?'nature.rockSet.reef.m':'nature.rockSet.boulder.m',{
      x:w*(salt?-.28:.17),y:-Math.min(2,h),z:face-.1,w:w*.57,h:Math.min(2,h)+.23,d:1.63,yaw:x*.51,lod:1,
      remap:{granite:'strataRock',basalt:'blackwellShale'}
    })
    if(timber){
      for(const s of sides)g.b('cedar',0,.69+s*.32,face-.33,w*.83,.087,.095)
      for(let j=0;j<5;j++)g.c('ink',(j-2)*w*.2,.63,face-.33,.063,.089,1.21,7)
    }
    if(garden)g.model('nature.shrub.hedge.m',{x:w*.19,z:-.21,w:w*.49,h:.71,d:d*.46,lod:1})
    const n=garden?3:salt?1:2
    for(let j=0;j<n;j++){
      const u=w*(j===0?-.32:j===1?-.08:.26)
      shrub(g,u,-.047,timber?-.58:.12*Math.cos(x+j),Math.floor(z)+j,
        timber?.58: .79+.27*Math.sin(j+x))
      if(!j||garden)g.model(salt?'nature.shrub.reed.m':'nature.shrub.fern.m',
        {x:u+.52,y:-.09,z:timber?-.35:face-.48,w:timber?.72:1.32,h:salt?1.48:.68,d:timber?.57:1.04,yaw:x+j,lod:1})
    }
  },yaw)
}

const pockets={
  // 电车两侧为染坊晒场和茶屋后园，院墙从轨旁向南递降。
  lantern_slope:[[-12.3,23.52,-.59,8.66,2.4,-.08,'hedge'],[-18.9,22.45,.48,5.8,2.16,-.48,'fence'],
    [-7.87,28.65,-1.29,4.3,2.2,1.09,'rock'],[4.18,23.56,-.63,6.52,2.11,.07,'fence'],
    [8.62,21.12,-.44,3.47,2.05,1.03,'hedge'],[16.17,16.11,.38,5.51,1.93,-.17,'rock'],
    [-12.7,10.97,-.54,4.26,1.86,.37,'hedge'],[-6.47,5.94,1.32,3.93,1.68,.1,'hedge'],
    // 高廊北面。松树脚下的边坡接到上街，廊下沟从晒纸间石脚向西跌落。
    [.9,-17.51,8.37,4.67,4.54,.04,'rock'],[-2.46,-17.48,5.31,3.6,3.44,.22,'hedge'],
    [-6.61,-17.82,2.97,4.6,2.33,.29,'fence'],[-18.97,-17.54,3.13,4.72,2.63,.48,'rock']],
  torii_steps:[[-6.33,19.38,.23,5.58,1.95,.1,'hedge'],[10.7,20.67,.62,5.3,2.39,1.17,'rock'],
    [5.59,14.5,1.78,5.19,1.79,.21,'fence'],[-7.57,9.89,2.92,5.18,2.63,.32,'rock'],
    [8.51,3.16,4.36,7.84,2.31,-1.04,'hedge'],[11.32,-6.23,6.18,7.13,2.9,-1.34,'rock'],
    [-8.1,29.62,-.68,5.8,1.73,-.19,'fence']],
  stone_buddha:[[-9.65,-7.52,-.36,7.69,2.12,.23,'rock'],[-1.94,-9.1,.38,6.36,2.21,.09,'hedge'],
    [7.35,-12.74,.82,6.22,2.65,-.42,'rock'],[-13.1,10.96,-1.53,5.7,1.88,.34,'fence'],
    [16.59,9.99,-1.62,5.44,2.21,-1.24,'hedge']],
  onsen_valley:[[-21.91,-11,-1.24,7.6,2.46,1.74,'shore'],[22.1,6,-3.66,8.5,2.68,-1.89,'rock'],
    [-22.7,4,-3.94,5.68,2.91,1.34,'hedge'],[12.54,15.05,-4.65,6.5,2.34,.39,'shore']],
  tram_terminus:[[-5.81,-17.9,.49,8.46,2.3,.17,'hedge'],[-19,-9.78,-.38,6.34,2.9,.82,'fence'],
    [13.97,12.39,-.54,8.89,2.91,.42,'rock'],[6.94,13.74,-1.02,4.41,1.76,-.08,'hedge']],
  concession:[[-24.6,2.41,-1.1,8.53,2.72,1.34,'hedge'],[12.7,15.5,-1.43,8.66,3.02,.91,'rock']],
  harbor_town:[[-15,-19,1.04,6.81,2.83,.18,'fence'],[22.92,7.2,-1.3,7.22,2.43,-1.08,'shore']],
  pier_ocean:[[23.5,-8,-.45,7.47,2.01,-1.44,'shore'],[-6.84,-10.73,-.67,7.7,2.51,1.08,'rock']],
  soba_alley:[[-14.15,-3.58,-.87,6.46,2.49,.71,'fence'],[13.41,12.93,1.08,7.29,2.41,.39,'hedge']],
  rain_alleys:[[10.78,12.59,-1.11,6.87,2.39,.64,'rock'],[-15.56,-10.46,-.26,6,2.3,.22,'hedge']],
  hanamachi:[[12.42,-7.29,1.16,6.14,1.91,-1.03,'hedge'],[-14.75,12.03,-1.53,6.7,2.41,-.38,'fence']],
  curio_market:[[-14.15,-5.73,.25,7.3,2.5,.76,'rock'],[4,14.8,-2.07,6.91,2.78,-.27,'fence']],
  exorcist_ward:[[-14.11,12.41,-.48,6.26,2.86,-.49,'hedge'],[18.02,-9.02,1.49,5.63,2.21,-1.32,'rock']],
  longhouse_hill:[[-10.65,17.86,-.55,8.94,2.51,-.17,'fence'],[21,-5.3,1.06,7.93,2.69,-1.64,'hedge']],
  grand_shrine_peak:[[-14.16,6.44,.41,6.61,2.09,.73,'hedge'],[3.24,-21.21,2.74,9.91,3.19,-.09,'rock']]
}

// 西参道是连续的抬升岩肩，石佛谷后是分开的竹坞与松根。
// 以山脚定标高，砾岩下埋进底坡。岩隙间裸露的地面留作雨沟。
const hillsideGardens={
  lantern_slope:[
    // 从廊外西坡的竹坞折向北侧町屋背街。东西两条接岸道不跨植。
    [-34,-16,4.33,11,6,-.52,'bambooClump.c',6.2],
    [-27,-20,9.12,10,7.5,-.37,'bambooClump.a',2.9],
    [-19.6,-24,9.84,12.3,5,.25,'bambooClump.c',3.62],
    [-9.3,-25,9.44,9.7,6.1,.52,'bambooClump.a',4.72],
    [23.5,-21,3.21,12,6.7,.81,'cedar.a',6.3],
    [31.1,-15,1.83,10,6.2,1.11,'bambooClump.c',6.9],
    [34.7,11.8,2.3,8.2,6.3,.88,'pine.c',4.5],
    [29.8,15,2.81,11.8,6,.73,'bambooClump.a',5.6],
    [26,21.3,3.84,10,6.9,1.34,'cedar.a',5.42],
    [33.5,23.8,1.08,10.6,5.8,-.46,'bambooClump.a',4.13],
    [41,26.2,1.32,11.2,6.7,-.21,'pine.b',5.18],
    [44.7,17.3,1.08,9.3,5.6,1.24,'bambooClump.b',4.3],
    [-31.2,14.5,7.16,15,7.1,.84,'pine.b',6.1]
  ],
  onsen_valley:[
    // 北壁的竹叶遮住源潭后的石脚。西侧岩脊止于除厄师町坡道之前。
    [-16.3,-21.1,-2.42,9.6,4.1,.32,'bambooClump.c',5.16],
    [-7.7,-23.6,-3.28,8.17,4.72,-.23,'pine.b',5.74],
    [5.4,-23.6,-1.7,10.94,4.28,.17,'bambooClump.a',6.71],
    [-26.1,-12.1,-.86,7.2,4.03,.54,'cedar.a',6.4],
    [-31,-7.74,-1.5,7.9,3.83,.76,'bambooClump.a',6.3],
    [-35.52,-3.21,-2.21,8.83,3.58,.98,'pine.c',4.8],
    [-24.84,1.54,-2.38,6.1,3.73,.71,'bambooClump.c',5.71],
    [-27.71,8.29,-1.81,9.37,4.3,1.29,'cedar.a',6.63],
    // 离屋南侧向长屋坡接出两列高低错开的竹坡，楼群前留出砖巷。
    [-19.86,22.56,-4.77,9.28,4.3,-.65,'bambooClump.b',6.28],
    [-17.49,30.13,-4.03,8.7,3.49,-1.38,'willow.a',4.92],
    [-20.52,36.81,-3.26,10.26,5.8,1.07,'bambooClump.c',6.85],
    [-2.42,29.07,-5.09,7.25,4.7,-.37,'bambooClump.a',4.42],
    [3.94,31.71,-3.32,9.96,5.03,-.13,'pine.a',7.22],
    [9.6,26.45,-3.88,8.91,4.5,.73,'bambooClump.b',6.58],
    [-.16,38.1,-3.19,8.42,4.8,1.14,'cedar.a',6.35]
  ],
  torii_steps:[
    [-20.3,22.4,2.05,7.6,3.24,1.23,'cedar.a',5.74],
    [-22.11,13.31,4.61,8.81,4.26,1.64,'bambooClump.a',4.67],
    [-20.57,8.26,6.73,6.51,2.84,.82,'pine.a',3.25],
    [-20.81,-.32,9.1,9.53,4.7,1.29,'oak.b',5.31],
    [-22.44,-5.38,9.35,4.03,2.78,-.74,'bambooClump.b',3.97],
    [-20.77,-15.18,11.34,7.66,3.61,1.81,'pine.c',6.94],
    [18.31,-3.44,9.43,6.18,3.28,-.92,'cedar.a',5.28],
    [18.05,9.45,5.39,9.06,3.72,-1.18,'bambooClump.c',5.13]
  ],
  stone_buddha:[
    [-17.22,-11.78,3.01,8.62,4.42,.48,'bambooClump.c',5.94],
    [-11.78,-13.28,2.54,5.35,2.94,-.16,'willow.a',4.75],
    [-2.61,-16.14,3.36,8.47,3.56,.38,'pine.b',5.12],
    [5.13,-17.35,4.67,11.96,4.14,-.14,'bambooClump.a',6.02],
    [15.45,-15.81,6.94,6.03,3.71,-.88,'cedar.a',5.34],
    [24.84,-6.57,5.91,9.16,5.2,1.16,'oak.a',6.4],
    [25.33,4.73,6.48,7.72,3.1,1.92,'bambooClump.b',4.14],
    [17.47,18.61,3.36,6.82,3.06,.75,'pine.c',4.64]
  ]
}
// 岩肩的坐标系只含平移和绕 Y 轴旋转。另批绘树时把根位、朝向还原到街区坐标。
function bankTree(g,species,opts){
  const key='nature.tree.'+species
  if(!g.ctx.motion)return g.model(key,opts)
  const [x,y,z]=g.point([opts.x,opts.y,opts.z])
  const [u,,v]=g.point([opts.x,opts.y,opts.z+1])
  streetUnit(g,'lot','slope/tree/'+x+'/'+z,t=>{
    t.model(key,{...opts,x,y,z,yaw:opts.yaw+Math.atan2(u-x,v-z)},
      ()=>t.c('pine',x,y+opts.h*.45,z,.1,opts.w*.45,opts.h,8))
  })
}
function hillsideGarden(g,base,[x,z,y,w,depth,yaw,species,rise],distant=false){
  const bend=Math.sin(x*.71+z*.26),h=y-base
  g.at(x,y,z,()=>{
    const bamboo=species.startsWith('bamboo')
    const span=w*.56,length=depth*.63
    g.o(bamboo?'lichenRock':'blackwellShale',0,-h*.54,0,span,h*.54,length)
    g.o('sylvaneMossFoot',0,-1.28,0,span,1.57,length)
    // 同一土层的局部高度控制杉根、竹丛和坡脚蕨带。
    const floor=(u,v)=>1.57*Math.sqrt(Math.max(0,1-(u/span)**2-(v/length)**2))-1.28
    const u=.17*w*bend,v=-depth*.15
    const spread=rise*(bamboo?.55:species==='cedar.a'?.58:.81)
    if(distant){
      // 坂外低林与远坡同批，街边可进入的树仍由 bankTree 单株让视。
      const tree=(a,b,size)=>{
        const n=bamboo?4:1
        for(let j=0;j<n;j++){
          const h=size*(1-.117*j),ox=a+j*.37,oz=b+.46*Math.sin(j*3.7),cy=floor(ox,oz)-.18
          g.c(bamboo?'jade':'cedar',ox,cy+h*.42,oz,bamboo?.042:.138,bamboo?.089:.29,h*.88,7)
          // 西坡迎风松探到高廊近旁，沿主干错层分杈，末梢分成两扇。
          if(!bamboo&&x<0){
            for(let k=0;k<9;k++){
              const angle=bend+2.4*k,len=h*(.35-.026*k)*(.94+.16*Math.sin(k*5+x))
              g.at(ox,cy+h*(.455+.05*k),oz,()=>{
                g.r('cedar',[0,0,0],[len,.21*len,0],.042)
                for(let i=0;i<3;i++){
                  const s=i%2?1:-1,t=.31+i*.34,r=len*(.56-.09*i)
                  g.at(len*t,len*t*.21,s*r*.34,()=>{
                    // 下部宽枝承接浓荫，顶梢只留一层薄叶。
                    g.o((i+k)%3?'pine':'mossJoint',0,0,0,r,r*(r>1?.31:.13),r*.41)
                    if(i)g.at(.46*r,.12*r,-s*r*.22,()=>{
                      g.o('pine',.25*r,0,0,.72*r,.12*r,.2*r)
                    },s*.66)
                  },-s*(.8-.13*i))
                }
              },angle)
            }
            continue
          }
          for(let i=0;i<4;i++){
            const r=h*(bamboo?.134:.37)*(1-.17*i),off=(i%2?1:-1)*r*.23
            const y=cy+h*(.51+i*.139)
            if(bamboo)g.o(i%2?'pine':'mossJoint',ox+off,y,oz,r,.15*h,r*.71)
            else for(const s of sides)g.o(i%2?'pine':'mossJoint',ox+off+s*r*.37,y+s*.25,oz+s*r*.26,r*.69,h*.14,r*.84)
          }
        }
      }
      tree(u,v,rise)
      if(bamboo)tree(-w*.29,.32,rise*.67)
      // 沟岸蕨丛压住石缝。根部嵌在同一个土丘，随远坡合批。
      const fringe=depth*(.11+.14*bend)
      g.model('nature.shrub.fern.m',{x:-u,y:floor(-u,fringe)-.37,z:fringe,
        w:w*.56,h:1.67,d:depth*.59,yaw:bend,lod:1})
      // 留出近坡针叶簇的实例预算，远处蕨带以较宽的六丛铺满原跨度。
      for(let j=0;j<6;j++){
        const a=(j-2.5)*w*.142,b=depth*(.07+.25*Math.sin(j*.756+yaw))
        const size=.69+.42*Math.cos(x+j*1.7),foot=floor(a,b)
        g.o('pine',a,foot+.22,b,size*1.79,size*.81,size)
        g.o(j%3?'mossJoint':'pine',a+.4,foot+size*.59,b+.19,size,.53*size,size*.84)
      }
      for(let i=-2;i<=2;i++){
        const x=i*w*.17,z=depth*(.24+.1*Math.sin(i+bend))
        g.o(i%2?'lichenRock':'sylvaneMossFoot',x,floor(x,z)-.22,z,w*.17,.71+.32*Math.cos(i),depth*.19)
      }
      return
    }
    bankTree(g,species,{x:u,y:floor(u,v)-.27,z:v,w:spread,h:rise,d:spread*.79,yaw:bend*2.61,lod:1})
    if(bamboo){
      bankTree(g,'bambooClump.b',{x:-w*.29,y:floor(-w*.29,.32)-.23,z:.32,
        w:rise*.42,h:rise*.66,d:rise*.37,yaw:1.94,lod:1})
    }else{
      g.model('nature.rootSystem.rootMat.s6',{x:u,y:floor(u,v)-.42,z:v,w:w*.64,h:1.03,d:depth*.76,yaw:bend,lod:1})
    }
    const toe=depth*.3
    g.model('nature.shrub.fern.m',{x:-.14*w,y:floor(-.14*w,toe)-.21,z:toe,w:w*.52,h:1.34,d:depth*.48,yaw:.41*bend,lod:1})
    shrub(g,w*.29,floor(w*.29,toe)-.24,toe,Math.floor(x+z),1.62+.43*bend)
    if(bend<.24)rock(g,-.39*w,-.97,-.16,'m',1.42-.49*bend,x)
    else g.b('strataRock',.14*w,-1.06,-.23*depth,w*.6,1.24,depth*.53,.11,-.32,bend*.46)
  },yaw)
}
// 西坡茶园沿等高线转弯，东侧杉林植入石脊。畦间留采茶小径和引水缺口。
// 整条田坎共用连续土坡，树丛稀密随坡向变，不盖住东西两座接岸台。
function teaHills(g){
  const fields=[
    [[-42,-24,8.4],[-36,-36,10.3],[-24,-43,11.1],[-12,-49,10.3],[-6,-47,8.7]],
    [[-33,-18,6.3],[-26,-30,8.2],[-17,-34,7.6],[-11,-41,8.3]],
    [[35,-13,4.5],[42,-8,6.8],[47,1,7.4],[45,9,6.7],[41,14,5.3]],
    [[52,-21,8.4],[59,-9,9.3],[57,6,9.8],[54,19,7.4],[46,27,4.2]],
    [[-59,-13,7.7],[-54,-5,7.2],[-48,2,6.6],[-46,12,5.2]],
    [[48,33,4.8],[37,37,3.8],[27,36,2.3],[20,33,1.9]]
  ]
  for(const [row,path] of fields.entries()){
    for(let i=1;i<path.length;i++){
      const [x,z,y]=path[i-1],[u,v,h]=path[i],w=Math.hypot(u-x,v-z),rise=h-y
      const a=Math.atan2(z-v,u-x),n=Math.ceil(w/2.77),grove=row===2||row===5
      g.at((x+u)/2,(y+h)/2,(z+v)/2,()=>{
        g.o('lichenRock',0,-6.1,0,w*.99,6.11,6.8)
        g.o('sylvaneMossFoot',0,-2.11,0,w*.84,2.38,5.32)
        // 外畦下缘的斜石带与高畦共脚，围合坡向不同的采摘面。
        for(let j=0;j<n;j++){
          const t=(j+.5)/n-.5,dx=t*w,bend=.63*Math.cos(5*t)+.21*Math.sin(i+j)
          const dy=rise*t
          const phase=i*7+j+row
          if(!grove&&row!==1)g.b('yoimiIshigaki',dx,dy-3.4,2.41+bend,w/n+.24,6.55,3.37,.19,0,Math.atan(rise/w))
          g.o('hillside',dx,dy-.81,bend+.46,w/n*1.42,1.16,3.44)
          if(grove||row===1&&j%2){
            const h=3.9+1.71*Math.sin(phase*2),z=bend+1.46*Math.cos(phase)
            const tilt=.68*Math.sin(phase),tip=dx+tilt
            g.r('cedar',[dx,dy-.21,z],[tip,dy+h*.94,z],.134)
            // 探出坡面的偏冠从枝杈生长，树顶错开，向茶田一侧收短。
            for(let tier=0;tier<5;tier++){
              const theta=phase+2.44*tier,r=(1-.11*tier)*h*.33
              const px=dx+.19*tier*tilt,pz=z+.84*r*Math.cos(theta)
              const y=dy+h*(.48+tier*.114),u=px+r*Math.sin(theta)
              g.r('cedar',[px,y-.72,z],[u,y,pz],.086)
              g.o(tier%2?'pine':'hillside',u,y,pz,r*1.21,r*.65,r)
              if(tier===4)g.o(phase%3?'pine':'lichen',tip,y+.31,z,r,.56,r*.9)
            }
          }else if(j||i%2===0){
            for(const s of sides){
              const r=1.07+.25*Math.sin(phase),b=bend+s*1.51
              g.o('pine',dx,dy+.42,b,r*1.93,.93,r)
              g.o('lichen',dx+.13,dy+1,b,r*1.61,.58,r*.82)
            }
          }
        }
      },a)
    }
  }
}
function gardenBanks(g,d){
  const ward=d.id.split('.').at(-1)
  const base=Math.min(...d.bands)-4.56
  for(const ledge of pockets[ward]??[])pocket(g,base,ledge)
  for(const shelf of hillsideGardens[ward]??[])hillsideGarden(g,base,shelf,ward==='lantern_slope')
  switch(ward){
    case 'onsen_valley':
      // 两个山口的石巷与坡脚共基，石巷在接岸平台侧面入街。
      for(const terrace of [
        [-16.2,23.72,-6.12,7.62,4.65,-.47,'rock'],
        [-14.67,30.58,-4.95,8.47,3.12,1.45,'fence'],
        [-15.4,35.25,-3.91,6.6,3.3,.62,'hedge'],
        [-6,26.19,-5.72,7.7,3.28,-1.26,'hedge'],
        [-4.3,32.8,-4.51,8.5,4.55,-.97,'rock'],
        [-5.74,36.46,-3.38,5.86,3.46,-.29,'fence'],
        [-26.02,-.66,-2.45,8.16,3.25,.84,'rock'],
        [-30.69,6.31,-1.46,8.5,3.28,1.26,'hedge'],
        [-34.5,-2.87,-1.87,9.14,3.18,.93,'fence'],
        [-39.5,3.78,-1.21,6.9,3.4,1.02,'rock']
      ])pocket(g,base,terrace)
      runnel(g,[[-12.8,37.6,-2.86],[-13.8,33.7,-3.68],[-13.9,29,-4.65],
        [-15.2,25.4,-5.46],[-13.2,21.5,-6.02],[-12.9,19.52,-6.09]],1.43,-1)
      runnel(g,[[-7.7,37.57,-2.88],[-6.5,35,-3.56],[-5.1,31.6,-4.39],
        [-6.4,27.61,-5.23],[-5.48,23.63,-5.94],[-6.8,21.29,-6.12]],1.61)
      runnel(g,[[-35.7,10.5,-.23],[-32.37,8.7,-.86],[-30.85,4.3,-1.25],
        [-27.6,1.72,-1.81],[-24,-1.35,-2.24],[-21.34,-2.81,-2.92]],1.67,-1)
      break
    case 'lantern_slope':
      // 远坡独立合批。田埂不参与街面近灯逐盏投影，保留自身受光与雾化。
      if(!g.ctx.motion)teaHills(g)
      else g.ctx.motion({
        id:g.ctx.id+'.teaHills',pivot:[0,0,0],draw:k=>teaHills(kit(k,g.ctx)),
        update(root){
          if(root.userData.staticScenery)return
          root.traverse(o=>{o.castShadow=false;o.userData.noPick=true})
          root.userData.staticScenery=true
        }
      })
      // 站前弯轨外侧是染坊的排水沟。斜砌矮墙从坡脚收进町屋，
      // 墙后错植竹丛和木槿，保留电车供电架至站口的净空。
      for(const [i,[x,z,y,w,a]] of [[-5.83,30.69,-1.01,4.54,.73],
        [-3.49,33.26,-1.23,4.26,.31],[-.21,35.47,-1.57,5.21,.86]].entries()){
        g.at(x,y,z,()=>{
          g.b('yoimiIshigaki',0,-1.72,0,w,3.44,2.6)
          g.b('blackwellDampFoot',0,-.57,-1.31,w-.03,.73,.21)
          g.b('copingStone',0,-.07,-1.22,w+.12,.22,.45)
          g.o('lichenRock',0,-.2,.11,w*.53,.54,1.17)
          shrub(g,-w*.22,.08,-.36,3+i,1.34-i*.17)
          if(i!==1)bankTree(g,'bambooClump.a',{x:.66,y:.12,z:.3,
            w:2.65,h:i===0?4.65:3.44,d:2.11,yaw:1.21*i,lod:1})
          else g.model('nature.shrub.fern.m',{x:.39,y:.12,z:-.05,w:1.9,h:1.21,d:1.4,lod:1})
        },-a)
      }
      runnel(g,[[-19.35,24.42,-.38],[-14.15,25.55,-.77],[-9.2,25.96,-.92],
        [-6.31,24.25,-1.08],[-5.42,26.72,-1.46],[-4.12,30.92,-2.29]],1.34)
      runnel(g,[[11.68,15.95,.18],[7.35,16.5,-.16],[4,16.14,-.53],[1.44,15.99,-.77]],1.15,-1)
      runnel(g,[[-11.8,8.75,-.39],[-8.19,9.67,-.5],[-4.56,9.34,-.57],[-2.04,8.08,-.71]],1.02)
      runnel(g,[[-3.7,-15.35,2.76],[-7.28,-15.12,2.42],[-13,-14.78,2.12],[-18.81,-14.9,1.42]],1.36,-1)
      break
    case 'torii_steps':
      runnel(g,[[12.1,-1,4.31],[11.4,3.2,3.71],[13.49,9.46,2.39],[12.3,14.05,1.66],
        [9.2,14.71,1.45],[7.7,19.28,.37]],1.41,-1)
      break
    case 'stone_buddha':
      runnel(g,[[-15.34,-4.52,-.87],[-11.28,-5.57,-.69],[-7.51,-6.12,-.47],
        [-3.81,-6.98,-.24],[1.82,-7.49,.08]],1.03,-1)
      break
    case 'tram_terminus':
      runnel(g,[[19.8,7.66,-.31],[17.11,9.45,-.38],[12.56,11.2,-.53],[7.23,11.69,-.89]],1.17)
      break
  }
}

// 按山脊分水线拉长各段岩肩。临街侧为断岩和灌丛，背坡埋入地形，
// 根盘只压在岩隙的小片泥土上，不再用同心圆台包住每棵杉树。
function mountainSide(g,d){
  const bottom=Math.min(...d.bands)-6.4
  const shrine=/torii_steps|grand_shrine_peak/.test(d.id)
  const inlet=/harbor_town|pier_ocean/.test(d.id)
  const ravine=/stone_buddha|onsen_valley/.test(d.id)
  const copses=inlet?['pine.b','oak.a','pine.c']:
    shrine?['pine.c','pine.a','cedar.a','oak.b','bambooClump.a']:
    ravine?['bambooClump.b','cedar.a','willow.a','bambooClump.c','pine.a']:
    ['pine.c','oak.b','cedar.a','bambooClump.a']
  let crown=0
  for(const {ring,kind,height} of d.backdrop){
    if(kind!=='cliff')continue
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
      const sign=Math.sign(a.x*dz-a.z*dx)||1
      // 局部 +Z 朝街心，X 沿山脊。两端咬合，中段会因水口或林窗断开。
      const yaw=Math.atan2(-sign*dz,sign*dx)
      const count=Math.max(1,Math.round(length/(inlet?12:shrine?7.8:9.4)))
      for(let j=0;j<count;j++){
        const t=(j+.5)/count,u=a.x+t*dx,v=a.z+t*dz
        const bend=Math.sin(.37*u+.69*v+d.origin.z),rise=Math.cos(.72*u-.42*v+d.origin.x)
        const x=u+sign*dz/length*(3.8+bend),z=v-sign*dx/length*(3.8+bend)
        const y=height*(.72+.21*rise),w=length/count*(1.33+.16*bend)
        const deep=5.3+1.24*rise,steep=rise<-.38
        const face=steep?'convex':bend>.31?'ledge':'concave'
        g.at(x,y,z,()=>{
          const drop=y-bottom
          // 断面以顶边定位，卵石只出现在局部。让山脊的背面也有岩体承托。
          const rock=steep?'blackwellShale':'strataRock'
          g.o(rock,0,-drop*.56,-1.18,w*.62,drop*.56,deep*.68)
          g.model('nature.cliffFace.'+face+'.h12',{z:-.87,y:-.21,w,h:drop,d:deep*.81,
            yaw:rise*.17,lod:1,remap:{ochreCliff:rock,moss:'sylvaneMossFoot'}})
          if(inlet||steep||bend>.49){
            g.model(inlet?'nature.rockSet.reef.m':'nature.rockSet.boulder.m',{
              x:w*.18*bend,y:-1.81,z:-.55,w:w*(.57+.18*rise),d:deep*.78,h:steep?3.6:2.09,
              yaw:rise*1.73+j,lod:1,remap:{basalt:'blackwellShale',granite:'lichenRock'}})
          }else{
            g.b(rock,-w*.06,-1.28,.09,w*.83,1.62,deep*.52,.16,.26*bend,.16*rise)
            g.o('lichenRock',w*.16,-.91,.61,w*.29,.75,deep*.24)
          }
          if(steep)return
          // 腐殖土在鞍部填平石隙。树根按同一椭球取高，避免斜插悬根。
          const rx=w*.52,rz=deep*.55
          g.o('sylvaneMossFoot',0,-1.52,-1.27,rx,1.78,rz)
          const soil=(x,z)=>1.78*Math.sqrt(Math.max(0,1-(x/rx)**2-((z+1.27)/rz)**2))-1.52
          const cluster=inlet?1:shrine&&rise>.32?3:bend>.08?2:1
          for(let k=0;k<cluster;k++){
            const px=w*(k===0?-.19:k===1?.24:.07),pz=k===0?-1.64:k===1?-.53:-2.18
            const top=soil(px,pz)
            const tree=copses[crown++%copses.length],cedar=tree.startsWith('cedar')
            const h=(inlet?4.3:shrine?7.7:ravine?6.4:5.3)*(k===0?1+.25*bend:k===1?.78:.58)
            const spread=h*(cedar?.55:tree.startsWith('bamboo')?.46:.79)
            bankTree(g,tree,{x:px,y:top-.31,z:pz,w:spread,h,d:spread*.86,
              yaw:u*.43+k*2.1,lod:1})
            if(k===0)shrub(g,px+.73,soil(px+.73,pz+.85)-.21,pz+.85,crown,1.39)
          }
          g.model('nature.shrub.'+(ravine?'fern':inlet?'grassTuft':'mossClump')+'.m',
            {x:w*.16,y:soil(w*.16,.32)-.18,z:.32,w:w*.47,h:1.08,d:1.64,yaw:-.2*bend,lod:1})
        },yaw+rise*.13)
      }
    }
  }
}

// 转身看山下，能从石阶侧面读到参道町家的进深。墙身嵌进山坡，仅露
// 出一段灰泥腰墙和木格窗。台脚保留高差，远瓦不另设可交互的门。
const roofBanks={
  torii_steps:[[-5.7,35.4,1.35,6.7,.06],[-12.2,33.8,2.27,5.4,-.47],
    [3.3,38,1.84,7.6,-.21],[13,36.8,2.72,6.2,.49],[15,27.3,1.19,5.4,1.2],
    [10,17.4,2.45,4.3,.16],[-6.8,16.2,2.18,4.5,-.46]],
  stone_buddha:[[-24,-5,2.47,6.6,1.13],[-26,14,1.97,7.1,1.69],
    [-18,14.1,.58,6.1,.45],[2,18.2,-.13,5.6,.18]],
  grand_shrine_peak:[[-16,17,1.87,6.4,.39],[19,-13,4.82,5.78,-.36]],
  lantern_slope:[[15,20,1.27,7.4,-.25],[21.7,15.7,2.84,5.7,1.12],
    [21.7,-10.3,6.43,5.9,1.53],[-12.8,-19,6.1,7.1,.26],
    [-13.74,28.81,1.49,6.9,3.07],[-20.14,26.86,2.86,5.9,2.45],[5.65,26.94,.72,5.28,-2.98]],
  tram_terminus:[[-15,15.6,1.44,6.7,-.14],[14,-17.8,2.7,7.4,-.43]],
  harbor_town:[[22,-11,.94,6.3,-.94],[-22,-20,2.54,6.6,.32]],
  pier_ocean:[[12,-19.7,1.59,6.6,.36],[25.8,-12.4,2.06,6.1,1.12]],
  onsen_valley:[[-21,14,-1.52,6.7,1.14],[18,15,-2.21,5.4,-1.04]],
  longhouse_hill:[[19,14.86,2.62,5.86,-1.34],[-19.3,-12.8,5.34,6.59,.76]],
  rain_alleys:[[-9.74,13.4,.28,6.91,-.05],[16.7,-5.14,1.29,5.78,-1.1]],
  curio_market:[[-19,5.33,1.65,5.48,1.77],[15.4,-11.6,3.01,6.47,-.34]],
  soba_alley:[[-17.1,-9.35,2.67,6.21,.72],[9.2,15.11,1,5.78,-2.91]],
  concession:[[-4.3,23.15,.47,6.32,-2.92]],
  hanamachi:[[-17.48,-6.6,1.95,6.3,.38],[13.4,14.51,.79,7.18,-2.84]],
  exorcist_ward:[[-8.57,-20.7,3.31,7.27,.14]]
}
function lowerRoofs(g,d){
  const blocks=roofBanks[d.id.split('.').at(-1)]??[]
  const base=Math.min(...d.bands)-4.1
  const roofs=['irimoya','shed','gable','hip']
  for(const [i,[x,z,y,w,yaw]] of blocks.entries()){
    const variant=(i+d.id.length)%roofs.length,roof=roofs[variant]
    const sill=1.68+variant*.22,depth=3.7+.26*variant
    // 屋基随山坡常显。屋身、挑檐和格窗仅随本栋让视。
    g.at(x,y-sill,z,()=>{
      const h=y-base-sill
      g.b('yoimiIshigaki',0,-h/2,0,w-.32,h,depth+.14)
      g.b('weatheredStone',0,-.12,0,w+.26,.26,depth+.65)
      g.b('blackwellDampFoot',0,-.54,depth*.5+.18,w+.13,.81,.54)
      shrub(g,w*.32,-.43,depth*.5+.33,i+variant,.9)
    },yaw)
    const draw=t=>t.at(x,y,z,()=>{
      const g=t
      g.b(['rice','cedar','ink','port'][variant],0,-sill/2,0,w-.72,sill+.04,depth-.12)
      g.b('ink',0,-.16,0,w,.28,depth+.47)
      for(const side of sides){
        const edge=side*depth/2
        g.b('ink',0,-sill+.35,edge,w-.43,.13,.15)
        if(variant===1||variant===3){
          g.b(variant===1?'cedarShingle':'yoimiBlackTile',0,-.36,edge+side*.42,w-.21,.12,1.07,side*.28)
          for(const s of sides){
            g.b('ink',s*w*.388,-.33,edge+side*.42,.11,.128,.94)
            g.r('cedar',[s*w*.388,-sill+.21,edge],[s*w*.388,-.38,edge+side*.78],.067)
          }
        }
        g.b('darkWood',0,-.78,edge,w*.72,.86,.09)
        for(let j=-2;j<=2;j++){
          const lit=(j+i+2)%3===0
          g.b(lit?'washiPanel':'cedarWood',j*w*.137,-.84,edge+.06*side,w*.105,.62,.055)
          if(lit)g.b('ink',j*w*.137,-.84,edge+.1*side,.054,.64,.047)
        }
      }
      const hRoof=w*[.28,.16,.31,.23][variant]
      g.model('arch.roofModule.'+roof+'.w6',{w:w+.52,h:hRoof,d:depth+.94,lod:1,remap:yoimiFinish},
        ()=>g.k.add('hipRoof',{w:w+.52,h:hRoof,d:depth+.94,mat:'yoimiBlackTile'}))
    },yaw)
    if(Math.hypot(x,z)<24)streetUnit(g,'lot','bank/'+i,draw)
    else draw(g)
  }
}

// 两区共用道路按同一世界方向安排路灯和街边排水，不让换区后的树位镜像。
function wayside(g,link,d){
  const path=stepsOf(link)
  const start=g.ctx.cityOverview?.roads.find(r=>r.id===link.id)?.poly[0]
  const p=path[0],reverse=start&&Math.hypot(p.x+d.origin.x-start.x,p.z+d.origin.z-start.z)>.1
  const line=reverse?path.slice().reverse():path
  let distance=0,last=0
  const sea=/pier_ocean/.test(link.id),shrine=/torii|shrine|buddha/.test(link.id)
  for(let i=1;i<line.length-1;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
    distance+=len
    if(distance<5||distance-last<7.6||len<.01)continue
    last=distance
    const side=Math.round(distance/8)%2?1:-1,f=(link.width/2-.16)*side/len
    const x=b.x+dz*f,z=b.z-dx*f,yaw=Math.atan2(dx,dz)
    const id=sea?'street.mooring.bollard':shrine?'street.stoneLantern':
      /concession|tram/.test(link.id)?'street.streetLight.gasLamp':'street.streetLight.lanternPole'
    if(sea)placed(g,id,x,b.y,z,yaw,.83)
    else streetUnit(g,'fixture',link.id+'/lamp/'+i,t=>placed(t,id,x,b.y,z,yaw,.83))
    if(g.lod)placed(g,'street.drainage.gutterCover',b.x-dz*f,b.y+.014,b.z+dx*f,yaw,.46)
    if(sea)placed(g,'street.mooring.buoy',x+dz*2/len,-2,z-dx*2/len)
    else if(!link.machine){
      // 港町引道的樱树移到候车台南侧的弯道内湾，退出站台与车轨。
      // 两区同用总站接驳点定位，从港町折返也不穿帮。
      if(link.id==='yoimi.road.harbor_town~tram_terminus'&&side<0){
        const end=line.at(-1)
        grove(g,end.x+17.42,end.y-.87,end.z+3.18,'sakura',.74)
      }else grove(g,x+side*dz*2.5/len,b.y-.86,z-side*dx*2.5/len,
        shrine?'cedar':side>0?'maple':'sakura',.73)
    }
  }
}

function embankment(g,d) {
  const {b,r}=g,bed=Math.min(...d.bands)-2.05
  const valley=d.id.endsWith('onsen_valley'),hill=d.id.endsWith('lantern_slope')
  for(const link of connectionsOf(d,g.ctx.roads,g.ctx.cityOverview)){
    const path=stepsOf(link),w=link.width
    if(link.id.startsWith('yoimi.road.'))wayside(g,link,d)
    if(link.machine?.kind==='cage'){
      const {x,z,y}=link.from.at,top=link.to.at.y
      // 轿门两边导轨各自退让，灯托、箍环跟着本柱。停靠板始终在原标高。
      for(const a of sides)for(const side of sides){
        const u=x+a*.96,v=z+side*.94
        streetUnit(g,'lot',link.id+'/guide/'+a+'/'+side,t=>{
          t.b('castIron',u,(top+y)/2+1.55,v,.15,top-y+3.1,.15)
          for(const h of link.machine.stops){
            t.b('goldLeaf',u,h+2.45,v,.21,.13,.21)
            if(a>0&&side>0){
              t.b('cedar',x+.92,h+2.73,z+.72,.12,.1,.59)
              hanging(t,x+.92,h+2.69,z+.47,true,.48,false)
            }
          }
        })
      }
      for(const h of link.machine.stops)b('cedar',x,h-.14,z,2.1,.25,2.05)
      streetUnit(g,'lot',link.id+'/cap',t=>{
        t.t('brass',x,top+3.04,z,.45,.07)
        t.k.add('hipRoof',{x,y:top+3.14,z,w:2.8,d:2.8,h:1.05,mat:'yoimiBlackTile'})
      })
      continue
    }
    if(link.kind==='bridge'){
      if(valley)for(const side of sides)streetUnit(g,'bridge',link.id+'/lacquer/'+side,t=>{
        let prev
        for(const [i,p] of path.entries()){
          const u=path[Math.max(i-1,0)],v=path[Math.min(i+1,path.length-1)]
          const f=(w*.5+.015)*side/Math.hypot(v.x-u.x,v.z-u.z)
          const q=[p.x+f*(v.z-u.z),p.y+1.03,p.z-f*(v.x-u.x)]
          if(prev)t.r('vermilion',prev,q,.105)
          if(!i||i===path.length-1){
            t.c('vermilion',q[0],p.y+.55,q[2],.13,.16,1.55,8)
            t.c('goldLeaf',q[0],p.y+1.37,q[2],.04,.21,.22,8)
          }
          prev=q
        }
      },link.id)
      continue
    }
    if(!link.steps&&link.kind!=='rail'&&link.kind!=='ramp')continue
    // 踏步本体与路堤沿公共斜接截面一次成形，只在台阶侧面镶苔石。
    if(link.steps&&!link.machine&&g.lod)for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz)
      if(len<.001)continue
      if(i===1||i===path.length-1||i%5===0){
        const side=i%2?1:-1,t=side*(w*.5+.04)/len
        const x=q.x+dz*t,z=q.z-dx*t
        g.b('mossJoint',x,Math.max(p.y,q.y)-.46,z,.18,.39,.35,0,Math.atan2(dx,dz))
      }
    }
    if(link.kind==='rail'){
      for(const side of sides){
        let last
        for(const [i,p] of path.entries()){
          const q=path[Math.max(0,i-1)],v=path[Math.min(path.length-1,i+1)]
          const a=Math.atan2(v.x-q.x,v.z-q.z),x=Math.cos(a)*side,z=-Math.sin(a)*side
          const next=[p.x+x*.7,p.y+.06,p.z+z*.7]
          if(last)r('mirrored',last,next,.051)
          if(side===1&&i%2===0)b('ink',p.x,p.y+.025,p.z,2.4,.045,.17,0,a)
          if(i%14===0)streetUnit(g,'lot',link.id+'/wire/'+side+'/'+i,t=>{
            t.c('ink',p.x+x*w*.53,p.y+2.45,p.z+z*w*.53,.067,.105,4.9,8)
            t.r('ink',[p.x+x*w*.53,p.y+4.83,p.z+z*w*.53],[p.x,p.y+4.83,p.z],.04)
          })
          last=next
        }
      }
    }
    if(hill&&d.connections.includes(link)&&link.steps)for(const side of sides){
      // 转台的两根立杆各退一踏，收起其中一跨时另一跨仍有完整支点。
      const mid=Math.floor(path.length/2)
      for(const [span,ends] of [[0,[0,mid-1]],[1,[mid+1,path.length-1]]]){
        streetUnit(g,'fixture',link.id+'/paper/'+side+'/'+span,t=>{
          const poles=ends.map(i=>{
            const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
            const k=side*(w/2+.035)/Math.hypot(a.x-b.x,a.z-b.z)
            const x=p.x+(b.z-a.z)*k,z=p.z+(a.x-b.x)*k
            t.c('ashlar',x,p.y-.19,z,.15,.19,.69,8)
            t.c('cedar',x,p.y+1.8,z,.074,.11,3.77,8)
            return [x,p.y+3.59,z]
          })
          const length=Math.hypot(poles[0][0]-poles[1][0],poles[0][2]-poles[1][2])
          const knots=length<2.1?[.31,.68]:side<0?
            (span?[.12,.34,.77]:[.18,.52,.71,.87]):(span?[.22,.66,.83]:[.14,.33,.69])
          lanterns(t,poles[0],poles[1],knots,.6,span===0)
        })
      }
    }
  }
  for(const s of d.surfaces){
    if(!['boardwalk','catwalk','bridge_deck'].includes(s.kind))continue
    for(const [i,a] of s.outline.entries()){
      const v=s.outline[(i+1)%s.outline.length],n=Math.ceil(Math.hypot(v.x-a.x,v.z-a.z)/4.5)
      for(let j=0;j<n;j++){
        const x=a.x+(v.x-a.x)*j/n,z=a.z+(v.z-a.z)*j/n
        const y=surfaceY(s,{x,z})
        // 窄廊下从柱脚到斜撑独立让视，廊面、车道和台阶不随柱隐去。
        streetUnit(g,'lot',s.id+'/pier/'+i+'/'+j,t=>{
          t.c('ink',x,(bed+y)/2,z,.15,.22,y-bed,8)
          if(n>1)t.r('cedar',[x,y-1.54,z],[x+(v.x-a.x)/n*.41,y-.22,z+(v.z-a.z)/n*.41],.095)
        },s.id)
      }
    }
  }
}

function toriiAvenue(g,d) {
  // 下参道留一座朱门引入短排鸟居。歇脚台以上改为石门、幡杆与结绳，
  // 让过甘酒棚的门面，最后一跑只从两根界柱间仰望瓦顶山门。
  const stations={
    first:[[.04,'lacquer'],[.39,'banner'],[.72,'row']],
    second:[[.08,'stone'],[.42,'rope'],[.84,'lacquer']],
    third:[[.56,'marker']]
  }
  for(const l of d.connections){
    const stops=stations[l.id.split('.').at(-1)]
    if(!stops)continue
    const path=stepsOf(l),foot=l.width*.5+.28
    for(const [at,kind] of stops){
      const i=Math.max(1,Math.round((path.length-1)*at)),p=path[i],a=path[i-1]
      const yaw=Math.atan2(a.x-p.x,a.z-p.z)
      const stone=kind==='stone',h=stone?4.32:kind==='marker'?2.1:kind==='rope'?4.24:5.15
      streetUnit(g,'lot','torii/'+p.z,t=>t.at(p.x,p.y,p.z,()=>{
        for(const s of sides){
          const x=s*foot
          t.b('yoimiIshigaki',x,-.79,0,.79,1.65,kind==='row'?2.21:.93)
          if(kind==='row')continue
          t.c('curb',x,.13,0,.34,.42,.41,8)
          if(kind==='banner'){
            const top=s>0?3.87:3.36
            t.c('cedar',x,top*.5,0,.046,.091,top,8)
            t.b('ink',x+s*.35,top-.18,0,.98,.073,.093)
            t.b(s>0?'wine':'silk',x+s*.46,top-1.14,0,.61,1.91,.072)
            t.t('rice',x+s*.46,top-.67,.04,.19,.028)
          }else if(kind==='marker'){
            t.b('ashlar',x,1,0,.38,2,.39)
            t.b('sumi',x,h-.05,0,.59,.16,.62)
            t.b('lichen',x,1.54,.2,.18,.56,.04)
          }else{
            t.c(stone?'ashlar':kind==='rope'?'cedar':'vermilion',x,h*.5,0,.15,.24,h,10)
            t.c('ink',x,.54,0,.24,.26,.46,10)
            t.c('goldLeaf',x,h-.44,0,.188,.19,.09,10)
          }
        }
        if(kind==='row'){
          t.model('arch.shrineGate.toriiRow.w4',{z:.8,w:5.75,h:4.68,d:1.62,remap:yoimiFinish},
            ()=>torii(t))
        }else if(kind==='rope'){
          prop(t,'sacredRope',0,h-.17,0,1.13)
        }else if(stone||kind==='lacquer'){
          t.b(stone?'ashlar':'wine',0,h-.91,0,5.2,.24,.24)
          t.b(stone?'curb':'vermilion',0,h,0,5.8,.34,.47)
          t.b('ink',0,h+.21,0,6,.13,.62)
          t.b(stone?'lichen':'goldLeaf',0,h-.48,.13,.53,.86,.085)
          if(!stone)for(const s of sides){
            t.b('ink',s*3.24,h+.27,0,.57,.135,.62,0,0,s*.23)
            hanging(t,s*2.58,h-.14,.03,true,.68,false)
          }
        }
      },yaw))
    }
  }
  const z=d.id.endsWith('torii_steps')?-17.8:11.8
  const y=z<0?10.5:0
  streetUnit(g,'lot','torii/'+z,t=>{
    t.model('arch.shrineGate.sanmon.w8',{x:0,y,z,yaw:0,w:7.4,h:5.6,d:2.8,remap:yoimiFinish},
      ()=>t.at(0,y,z,()=>torii(t,true)))
    if(z>0)prop(t,'sacredRope',0,4.1,z+1.48,1.65)
  })
}

function springShore(g,d){
  const pool=d.backdrop.find(b=>b.kind==='water')
  if(!pool)return
  const {ring,height:y}=pool
  // 顺岸向内压一层砾石，不抬高离屋的院面。溪口低滩穿过水线，
  // 其余岩背长出蕨、芦苇、沙砾舌，错开公共河床在外侧生成的坡脚。
  for(const [i,a] of ring.entries()){
    const b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.z-a.z
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,w=Math.hypot(dx,dz)
    const bend=Math.sin(x*.48-z*.82),low=z>13
    const h=low?.31+.07*bend:.79+.43*bend
    g.at(x,y,z,()=>{
      g.o('blackwellDampFoot',0,-1.52,-.42,w*.83,1.52+h,1.96+.42*bend)
      g.o('riverPebble',w*.12,-.52,.43,w*.56,.61,1.13+.34*bend)
      if(low&&x<4&&z<22)return
      rock(g,-w*.19,h-.62,.17,'m',.88+.34*bend,x)
      if(i%3===1)g.model('nature.shrub.reed.m',{x:.22*w,y:h-.42,z:.26,
        w:1.42,h:1.16+.26*bend,d:1.13,yaw:z,lod:1})
      else if(!low)shrub(g,.21*w,h-.31,-.38,i,1.15+.34*bend)
    },Math.atan2(-dz,dx))
  }
}

// 主溪用三段不同河宽。上下口落差三米，承托池底的砾石层一直压进谷床。
function cascades(g,d){
  springShore(g,d)
  const bed=-9.6
  for(const [y,start,end,offset,width] of [[0,-17,-4,-.23,5.62],[-3,-4,6,.21,5.45],[-6,6,14,-.34,4.9]]){
    const z=(start+end)/2,depth=end-start,h=y-.44-bed
    g.b('blackwellDampFoot',offset,bed+h*.5,z,width-.07,h,depth)
    g.b('bath',offset,y-.42,z,width,.18,depth+.08)
    const n=Math.ceil(depth/1.57)
    for(const s of sides)for(let j=0;j<n;j++){
      const p=start+(j+.5)*depth/n
      const v=Math.sin(p*1.27+s*4.34),x=offset+s*(width*.5+.21+v*.39)
      const lip=y-.14+.19*v
      g.o('lichenRock',x+s*.64,bed+h*.5,p,1.82,h*.5+.26,1.68)
      g.o('riverPebble',x,lip-.67,p,1.02,.67,1.43)
      const large=v>.48&&Math.abs(p+8)>2&&Math.abs(p-8)>2
      rock(g,x-s*.29,lip-.47,p,large?'l':'m',large?.55:.79+.23*v,p)
      if(j===(s<0?1:n-2))steam(g,x-s*1.28,y-.29,p,1.09)
      if(large&&Math.abs(p)<6)shrub(g,x+s*.36,lip,p+.39,j,1.19)
    }
    if(y===0){
      // 泉眼在北岸石缝之间，外坡包住蓄水石槽的端面。
      for(const [x,v,r] of [[-2.35,-17.6,2.07],[.46,-18.45,2.82],[2.66,-17.38,1.92]]){
        outcrop(g,bed,x,v,.15+Math.sin(x)*.37,r,2.21,x,'lichenRock')
        rock(g,x,-.38,v,'l',.84,x)
        shrub(g,x+.16,.43,v-.67,3,1.61)
      }
      steam(g,.32,-.12,-16.52,1.1)
      continue
    }
    const lip=y+2.67,throat=y===-3?-.54:.53
    // 堰板、榫箍和磐石夹出偏心泄水孔，落水下接卵石浅潭。
    for(const s of sides){
      const post=throat+s*1.36,mouth=throat+s*.64
      const edge=s*3.3
      for(let j=0;j<6;j++)g.b(j===5?'cedar':'darkWood',(edge+post)/2,
        lip-2.52+j*.49,start,Math.abs(edge-post)+.1,.485,.54)
      g.c('cedarWood',post,lip-1.53,start+.26,.16,.24,4.01,8)
      for(const dy of [.19,-.62,-2.6])g.c('castIron',post,lip+dy,start+.26,.204,.214,.104,8)
      g.b('bath',mouth,lip-1.53,start+.13,1.29,3.07,.36)
      placed(g,'nature.waterFeature.onsenFall.h3',mouth,y-.44,start+.28,0,1,{w:1.46,h:3.18})
      rock(g,post+s*.34,y-.86,start+1.04,'m',1.18,post)
    }
  }
  placed(g,'interior.bathCluster.roundPool',4.92,-3,10.25,0,.84)
  steam(g,5,-2.55,10,1.3)
  streetUnit(g,'lot','rim/pavilion',t=>{
    t.k.add('hipRoof',{x:-16.6,y:5.4,z:-1.5,w:6,d:6,h:2,mat:'yoimiBlackTile'})
    for(const a of sides)for(const b of sides)t.c('cedar',-16.6+a*2.15,3.9,-1.5+b*2,.12,.16,3,8)
  })
}

function harborSteamship(g) {
  g.at(-17,-2,19,()=>{
    // 艏艉收分到龙骨。靠码头一端的防撞护木、舷灯和栏板随舷弧度折转。
    g.b('iron',0,.86,0,15.4,2.48,6.15)
    g.b('ink',0,2.2,0,15.4,.45,6.6)
    for(const s of sides){
      for(let i=0;i<9;i++){
        const x=s*(7.78+i*.49),beam=6.19-.063*i*i,h=2.15+.008*i*i
        g.b('iron',x,h*.5-.16,0,.59,h+.33,beam)
        g.b('wine',x,.64,0,.59,.34,beam+.11)
        g.b('cedar',x,h+.13,0,.59,.31,beam+.28)
        for(const side of sides){
          const z=side*beam*.5
          if(!(i%2))g.c('ink',x,h+.69,z,.044,.064,1.04,8)
          if(i){
            const last=[x-s*.49,h+.95-.008*(2*i-1),z+side*.0315*(2*i-1)]
            g.r('reed',last,[x,h+.95,z],.052)
          }
        }
      }
      // 在靠舷的装货跳板处断栏，留出船员交接的缺口。
      for(let i=-7;i<=7;i++){
        if(s<0&&i===-2)continue
        g.c('cedar',i,2.94,s*3.17,.04,.061,1.1,6)
        if(i%3===0)g.t('ink',i,1.68,s*3.15,.4,.108)
      }
      for(const y of [2.87,3.42]){
        if(s>0)g.b('mulberry',0,y,s*3.17,15.57,.055,.06)
        else for(const [l,r] of [[-7.785,-3],[-1,7.785]])g.b('mulberry',(l+r)*.5,y,-3.17,r-l,.055,.06)
      }
      g.b('wine',0,.64,s*3.08,15.6,.34,.08)
      g.b('ink',s*7.52,3.38,0,.11,1.64,5.28)
      for(let i=-2;i<=2;i++)g.b('screen',s*7.61,3.53,i,.095,.83,.69)
    }
    g.b('rice',1,3.2,0,13,2.1,5.2)
    g.b('tramGreen',1,4.41,0,14,.27,5.8)
    for(let i=-5;i<=7;i++)g.t('brass',i,3.4,-2.64,.31,.072)
    for(const x of [-3,3]){
      g.c('iron',x,6.52,0,.86,1.05,4.5,12)
      g.c('wine',x,7.68,0,.97,.97,1.19,12)
      g.c('mirrored',x,8.8,0,1,1,.14,12)
      steam(g,x,8.84,0,1.7)
    }
    for(const s of sides)g.r('ropeHemp',[s*10,2,0],[s*7,9,0],.052)
    for(const s of sides)g.c('cedar',s*7,5.38,0,.08,.13,7.7,8)
  },.27)
}

// 茶屋檐下的水从南边沟排入坡脚。踏板翻过水槽，门口和第一折之间只铺薄石板。
function teaApron(g){
  const drain=(x,z,len,yaw)=>{
    g.at(x,0,z,()=>{
      g.b('wetLine',0,.012,0,len,.019,.34)
      for(const s of sides)g.b('ashlar',0,.019,s*.205,len+.05,.04,.086)
      const n=Math.ceil(len/.83)
      for(let j=0;j<n;j++){
        const u=((j+.5)/n-.5)*len
        if(j%4===2){
          for(let i=-2;i<=2;i++)g.b('castIron',u+i*.109,.048,0,.056,.036,.48)
        }else g.b(j%3?'weatheredStone':'copingStone',u,.044,0,len/n-.041,.032,.51)
      }
    },yaw)
  }
  drain(-10.38,17.17,7.96,-half)
  drain(-8.17,21.38,4.93,0)
  drain(-7.24,13.27,5.6,0)
  for(const [x,z,w,d] of [[-9.21,17,1.74,2.58],[-7.46,16.91,1.48,1.97],
      [-6.08,16.09,1.16,1.46],[-4.83,15.62,1.13,1.75],[-3.76,15.14,.92,2.35]]){
    g.b('ink',x,.012,z,w+.04,.018,d+.04)
    for(const s of sides)g.b(s<0?'weatheredStone':'pilgrimSlab',x,.025,z+s*d*.25,w-.027,.024,d*.5-.026)
  }
  // 屋台朝北，和小茶案分批让视。摊边止于 x=-6.7，电车口净宽不变。
  streetUnit(g,'lot','tea/yatai',t=>t.at(-11.91,0,21.11,()=>odenCart(t,0,0),-.06,.82))
  streetUnit(g,'lot','tea/dango',t=>t.at(-8.13,0,20.27,()=>{
    for(const side of sides)t.b('ink',side*.94,.36,0,.11,.72,.72)
    t.b('cedar',0,.75,0,2.43,.13,.84)
    t.b('wine',.22,.82,0,1.79,.034,.89)
    prop(t,'sweets',.52,.84,0,.8)
    prop(t,'teaService',-.54,.84,0,.72)
    prop(t,'kasa',-.57,0,.65,1.17)
    prop(t,'cedarPail',1.04,.04,.73,.78)
  },.08))
  for(const [x,z] of [[-6.56,20.91],[-8.64,13.93]]){
    streetUnit(g,'fixture','tea/low/'+x,t=>{
      t.c('ink',x,.22,z,.12,.22,.44,8)
      t.b('screen',x,.64,z,.34,.47,.34)
      for(const s of sides){
        t.b('cedar',x,.64+s*.26,z,.49,.075,.49)
        for(const a of sides)t.b('ink',x+s*.17,.64,z+a*.17,.036,.5,.036)
      }
      t.c('ink',x,.998,z,.081,.41,.17,4)
      t.light([x,.64,z],0xffaa64,.41,2.83,{kind:'paper',pool:1.42})
    })
  }
}

// 北廊在转角向南落坡。西侧跨街口、东侧町屋平台与南端吊笼均保留开口。
function galleryRails(g,d){
  const deck=d.surfaces.find(s=>s.id.endsWith('.gallery'))
  const edges=[[-20.89,-13.89,2.96,-13.89],[-20.89,-13.89,-20.89,-5.39],
    [-20.89,-2.61,-20.89,16.87],[-16.11,.15,-16.11,16.87]]
  for(const [index,[x,z,u,v]] of edges.entries()){
    const count=Math.ceil(Math.hypot(u-x,v-z)/1.94)
    streetUnit(g,'bridge','gallery/rail/'+index,t=>{
      let prev
      for(let j=0;j<=count;j++){
        const a=x+(u-x)*j/count,b=z+(v-z)*j/count,h=surfaceY(deck,{x:a,z:b})
        if(index!==1||j){
          t.b('ink',a,h+.46,b,.125,1.08,.125)
          t.b('vermilion',a,h+1,b,.176,.105,.176)
        }
        if(prev)for(const y of [.43,.89])
          t.r(y>.5?'vermilion':'ink',[prev[0],prev[1]+y,prev[2]],[a,h+y,b],y>.5?.064:.044)
        prev=[a,h,b]
      }
    },deck.id)
  }
}

// 各组的局部标高由所在台面查得。树根、路缘和挂绳各自锚定，不占门前操作位。
function streetLife(g,d) {
  const y=(name,x=0,z=0)=>surfaceY(d.surfaces.find(s=>s.id.endsWith('.'+name)),{x,z})
  const add=(name,id,x,z,yaw=0,k=1)=>placed(g,id,x,y(name,x,z),z,yaw,k)
  const small=(name,id,x,z,k=1,yaw=0)=>{
    const draw=t=>prop(t,id,x,y(name,x,z),z,k,yaw)
    if(['bonbori','gasLight','stoneLight'].includes(id))streetUnit(g,'fixture',[name,id,x,z].join('/'),draw)
    else draw(g)
  }
  const trees=(name,...points)=>points.forEach(([x,z,type,k])=>grove(g,x,y(name,x,z),z,type,k))
  const festival=(name,a,b,n,red=true)=>streetUnit(g,'fixture',name+'/festival/'+a[0],t=>{
    const post=([x,z])=>{
      const h=y(name,x,z)
      t.c('ink',x,h+1.85,z,.068,.12,3.7,8)
      return [x,h+3.64,z]
    }
    lanterns(t,post(a),post(b),n,.7,red)
  })
  switch(d.id.split('.').at(-1)){
    case 'harbor_town':
      fishAuction(g)
      festival('fish_lane',[-19,1.1],[-8.3,1.9],9)
      small('fish_lane','bonbori',-3.61,3.48,.93)
      add('tide','street.tradeSet.fishLine',-4.6,11.4,.1,.86)
      add('mail','street.transitProp.rickshaw',-10,-8,.93,.8)
      placed(g,'street.mooring.skiff',9,-2,16,.8)
      for(const [x,z] of [[-13,11.5],[.4,13],[13,12]])add('tide','street.mooring.bollard',x,z)
      trees('ridge',[-19,-15,'pine',.92],[8,-16,'sakura',.8])
      break
    case 'pier_ocean':
      embark(g)
      harborSteamship(g)
      small('ticket','gasLight',2.94,3.79,.9)
      small('ticket','bonbori',-4.22,-1.39,.91)
      add('ticket','street.tradeSet.unloading',16,-1,.45,.85)
      add('bollards','street.tradeSet.ropeCoil',-20,7)
      small('tea_float','cedarPail',8,14.4)
      for(const x of [-24,-17,-8,-1])placed(g,'street.mooring.buoy',x,-2,15+.53*Math.sin(x))
      break
    case 'concession':
      trees('rose',[6,15,'maple',.89],[-20,17,'sakura',.73])
      trees('clock',[-20,-13,'cedar',.87])
      add('balcony','street.signage.posterColumn',19,7)
      for(const p of [d.connections[0].centerline[12],d.connections[0].centerline.at(-12)]){
        streetUnit(g,'fixture','gas/'+p.x,t=>{
          placed(t,'street.streetLight.gasLamp',p.x,p.y,p.z+2.17)
          if(t.night||t.phase==='dusk')t.light([p.x,p.y+2.95,p.z+2.17],0xffc585,.79,6.4,
            {kind:'lamp',drop:2.95,pool:2.72})
        })
      }
      edition(g)
      break
    case 'tram_terminus':
      platform(g)
      small('clock','stationSign',4,-12,.9)
      add('wait','street.drainage.rainWell',-3.6,-1,.2)
      add('loop','street.signage.posterColumn',16,.9)
      small('loop','gasLight',-8.5,6.41,.94)
      small('wait','bonbori',2.39,1.46,.8)
      trees('loop',[20,5,'sakura',.9],[-18,-7,'maple',.95])
      for(const x of [-2.8,2.8])g.model('street.bench',{x,y:y('wait'),z:-2.4,w:2})
      break
    case 'soba_alley':
      supper(g)
      small('noren','noodleRack',10.7,-3,.73)
      small('barrels','bonbori',-.87,8.09,.86)
      small('stove','stoneLight',3.4,-11,.8)
      trees('stove',[-8,-9,'sakura',.79],[13,-13,'pine',1.2])
      break
    case 'lantern_slope':
      paperLights(g)
      lanternGuild(g,y)
      teaApron(g)
      galleryRails(g,d)
      streetUnit(g,'fixture','drying/rack',t=>placed(t,'street.tradeSet.lanternRack',7.2,y('drying'),6,.1,.85))
      small('tea','bonbori',-9.9,13.5)
      small('tea','bonbori',-3.64,17.63,.91)
      small('rickshaw','stoneLight',-5.98,-6.36,.86)
      trees('rickshaw',[-14,3,'maple',.87])
      trees('upper',[19,-13,'sakura',1.08],[1,-17,'pine',1])
      festival('gallery',[-15,-13.49],[-4,-13.49],[.06,.145,.245,.5,.625,.81,.91],false)
      break
    case 'rain_alleys':
      sizing(g)
      small('well','sealedWell',2.3,-3.4,.72)
      small('paper','bonbori',-6.22,1.51,.88)
      small('runoff','stoneLight',-2.61,1.28,.72)
      for(let j=0;j<4;j++)small('paper','kasa',-16+j*1.18,-1.35,.66,j*.57)
      for(let j=0;j<6;j++)add('runoff','street.drainage.gutterCover',-3.7,-1.4+j*1.08,1.57,.72)
      small('mending','borrowedUmbrella',9.1,5.3)
      trees('tea',[10,-9,'maple',1.13])
      break
    case 'hanamachi':
      rehearsal(g)
      // 赤幕座阶侧的试梳席背靠石壁，绸卷沿台面摆开，弧梯下口留空。
      streetUnit(g,'lot','silk/sample',t=>t.at(1.62,y('silk'),.69,()=>{
        for(const s of sides)t.b('ink',s*.91,.29,0,.15,.58,.78)
        t.b('cedar',0,.62,0,2.51,.12,.88)
        t.b('wine',0,.69,.04,2.26,.04,.95)
        prop(t,'combStand',-.62,.71,0,.82)
        prop(t,'silkRolls',.56,.71,0,.86)
        prop(t,'kasa',-.72,0,-.5,.97)
      }))
      small('silk','silkRolls',4.24,5.12,.79,-.21)
      festival('silk',[-11,4.9],[-4,1.4],6)
      festival('silk',[2.8,1.2],[12.2,6.4],8)
      small('red','stageFan',-6,-7,.86)
      small('cards','bonbori',2.3,10.2)
      small('silk','bonbori',-2.58,.47,.9)
      trees('red',[-13,-10,'sakura',.86])
      trees('cards',[9,12,'maple',.87])
      break
    case 'curio_market':
      auction(g)
      // 下仓和香铺间的验货席沿木地抹角铺设，地钉标出通往三处梯口的搬货线。
      streetUnit(g,'lot','weigh/appraisal',t=>t.at(.51,y('weigh'),9.33,()=>{
        t.b('ink',0,.027,0,3.17,.052,1.68)
        t.b('reed',0,.063,0,3.04,.027,1.53)
        prop(t,'oldMirror',-.87,.08,0,.84,Math.PI)
        prop(t,'writingSet',.46,.08,-.26,.83,.08)
        prop(t,'incense',1.09,.08,.28,.62)
      },.22))
      streetUnit(g,'lot','weigh/prints',t=>t.at(-1.6,y('weigh'),.75,()=>{
        t.b('cedar',0,.35,0,.84,.7,1.96)
        for(let i=0;i<5;i++)t.r(i%2?'mulberry':'silk',[-.47,.81,i*.24-.62],[.47,.81,i*.24-.62],.11)
        prop(t,'writingSet',0,.7,.65,.56,half)
      }))
      for(const [x,z,angle,n] of [[-3.94,.4,0,5],[-2.97,9.1,0,4],[-1.92,6,half,5]]){
        g.at(x,y('weigh'),z,()=>{
          for(const s of sides){
            g.b('ink',s*.68,.012,(n-1)/2,.082,.022,n)
            for(let i=0;i<n;i++)g.c('goldLeaf',s*.68,.037,i,.062,.081,.04,8)
          }
        },angle)
      }
      add('market','street.tradeSet.bookStall',8,-2,-1.37,.72)
      small('weigh','judgeScales',-7.5,7.4,.88)
      small('weigh','bonbori',1.87,3.21)
      small('weigh','bonbori',-4.38,9.97,.86)
      small('loft','incense',2,-12)
      small('vault','oldMirror',8.8,10.4,.87)
      trees('market',[16,-7,'pine',.81])
      break
    case 'exorcist_ward':
      absolution(g)
      // 两跑之间留净手台，正阶下接祓除石与奉纳桌。
      streetUnit(g,'lot','paper/purification',t=>{
        const h=y('paper')
        prop(t,'handBasin',5.37,h,4.14,.96)
        prop(t,'prayerBoard',7.52,h,3.44,.88,-.16)
        prop(t,'gohei',3.61,h,4,.94)
      })
      purificationCourt(g)
      small('dojo','bladeRack',5,-6.2,1.16)
      small('paper','stoneLight',-3.12,3.84,.98)
      small('paper','bonbori',2.77,9.93,.92)
      add('smith','street.tradeSet.cartRepair',-15,6,-1.1,.72)
      for(let j=0;j<4;j++)grove(g,-12-j*.65,2.6,-12+j*3,'bamboo',.74+j*.08)
      trees('paper',[17,11,'maple',1.12])
      break
    case 'onsen_valley':
      cascades(g,d)
      springReception(g)
      small('source','stoneLight',-5.75,-6.72,.86)
      small('source','stoneLight',-13.35,-9.94,.92)
      small('steam','bonbori',4.27,5.76,.91)
      trees('cedar',[-18,10,'cedar',1.07])
      trees('annex',[2,16,'bamboo',.94],[12,20,'bamboo',.72],[-15,18,'pine',.91])
      trees('moon',[19,-6,'maple',.89],[3,-15,'sakura',1])
      break
    case 'longhouse_hill':
      laundryCourt(g)
      small('bath','cedarPail',-6.63,7.26)
      small('bath','bonbori',.58,6,.87)
      small('bath','bonbori',4.86,6.51,.87)
      small('lines','bathStool',-1,0)
      for(const [x,z] of [[-13,1.8],[11,.86],[2,-6.4]]) {
        const h=y(z<0?'tile':'lines')
        for(const s of sides)g.c('bamboo',x+s*2.2,h+1.56,z,.053,.071,3.12,8)
        placed(g,'interior.hangingDecor.laundry',x,h+3.07,z,0,1,{w:4.4})
      }
      trees('tile',[-16,-9,'maple',.85])
      steam(g,-11,7.4,9,1.2)
      break
    case 'torii_steps':
      walkingSticks(g)
      toriiAvenue(g,d)
      small('foot','stoneLight',-2.61,26.72,.92)
      for(const [j,name] of ['foot','amulet','tea','gate'].entries()){
        const s=1-2*(j%2),z=[23,9,-5,-15][j]
        small(name,'stoneLight',s*2.8,z,.78)
        if(!j)trees(name,[7.28,22.52,'cedar',.87],[5.39,19.71,'pine',.79])
        else trees(name,[s*6,z+1,'cedar',1.05],[s*5.6,z-3,j%2?'maple':'pine',.87])
      }
      break
    case 'grand_shrine_peak':
      harvest(g)
      toriiAvenue(g,d)
      small('purification','handBasin',-7,7,1.14)
      small('purification','stoneLight',-3.47,10.19,.98)
      small('purification','stoneLight',3.47,10.19,.98)
      small('prayer','prayerBoard',8,-4,1.14)
      for(const s of sides){
        small('prayer','stoneLight',s*4.7,1.4,1.25)
        trees('sun',[s*14,-10,s>0?'sakura':'pine',1.2])
      }
      break
    case 'stone_buddha':
      votives(g)
      // 佛龛背后沿岩缝错植，近碑处压低，北面的杉树把两片竹林断开。
      for(const [x,z,species,size] of [[10,3,'bamboo',.69],[13.8,3.6,'bambooClump.c',.82],
        [15.9,4.7,'maple',.62],[19.4,3.9,'bambooClump.a',.9],
        [10.7,-10.4,'bambooClump.a',.85],[12.9,-9.3,'cedar',.78],
        [17,-10.2,'bamboo',.72],[19.8,-9,'bambooClump.c',1.01]])
        grove(g,x,1.58,z,species,size)
      small('votive','stoneLight',5,-5)
      small('pass','stoneLight',-3.68,3.97,.9)
      small('pass','stoneLight',-11.16,.71,.79)
      small('moth','withered',-4,13,.86)
      streetUnit(g,'lot','moth/lantern',t=>{
        const h=y('moth')
        prop(t,'mothScreen',6.79,h,6.65,.93,-.28)
        prop(t,'offeringBox',6.47,h,7.56,.75,-.28)
        prop(t,'incense',6.47,h+.69,7.56,.64)
      })
      small('moth','bonbori',4.31,7.68,.85)
      small('moth','stoneLight',-2.08,9.92,.71)
      trees('pass',[-14,-5,'sakura',.77])
      break
  }
}
export function build(k,ctx){
  if(!ctx.districtLayout)return buildModel(models,k,ctx)
  const g=kit(k,ctx)
  foothills(g,ctx.districtLayout)
  gardenBanks(g,ctx.districtLayout)
  mountainSide(g,ctx.districtLayout)
  lowerRoofs(g,ctx.districtLayout)
  embankment(g,ctx.districtLayout)
  streetLife(g,ctx.districtLayout)
}

// 以下按当地檐口放样。台沿在 z=0，正面朝 +Z。灯、棚和柜同退，
// 柜前等候的人独立让视，转到背后时仍能看见街对面的活动。
function frontage(g,key,x,y,z,yaw,draw){
  streetUnit(g,'lot',key,t=>t.at(x,y,z,()=>draw(t),yaw))
}

function shopLight(g,x,y,z,red=true){
  hanging(g,x,y,z,red,.83,false)
  if(g.night||g.phase==='dusk')g.light([x,y-.44,z],red?0xffa660:0xffcf86,1.14,7.6,
    {kind:'lamp',main:true,priority:2,drop:y-.44})
}

function dado(g,w,h,mat='cedar'){
  g.b('ink',0,h/2,0,w,h,.18)
  const n=Math.ceil(w/.27)
  for(let i=0;i<n;i++)g.b(mat,(i+.5)*w/n-w/2,h/2,0,w/n-.018,h-.09,.21)
  for(const y of [.12,h-.12])g.b('ink',0,y,0,w+.08,.084,.24)
}

function canopy(g,w,d,h,mat){
  const tile=mat==='ridge'
  for(const side of sides){
    const x=side*(w/2-.24)
    g.b('ink',x,h*.5,-.28,.11,h,.12)
    g.b('cedar',x,h+.04,-d*.5,.105,.13,d,.16)
    g.r('cedar',[x,h-.58,-.28],[x,h+.14,.42-d],.061)
  }
  g.b('ink',0,h-.05,-.22,w,.16,.18)
  g.b(mat,0,h+.15,-d*.5,w+.26,.106,d+.3,.16)
  if(tile){
    const n=Math.ceil(w/.24)
    for(let i=0;i<=n;i++)g.b('sumi',w*(i/n-.5),h+.22,-d*.5,.055,.056,d+.31,.16)
  }else{
    for(const side of sides)g.b('mulberry',side*(w*.5-.2),h+.21,-d*.5,.09,.022,d+.28,.16)
  }
}

function hem(g,w,h,n,dye){
  g.r('reed',[-w/2-.1,h,.02],[w/2+.1,h,.02],.04)
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5),u=w/n-.034,a=.035*Math.sin(i*4.1)
    g.b(dye,x,h-.31+a,.035,u,.64,.045,.07)
    g.b('rice',x,h-.55+a,.085,u,.038,.02)
    if(i%2===0){
      g.t('rice',x,h-.28+a,.09,.124,.018)
      g.b('rice',x,h-.28+a,.1,.11,.11,.012,0,0,.785)
    }
  }
}

function counter(g,w,h,mat='cedar'){
  g.at(0,0,-.12,()=>dado(g,w,h,mat))
  g.b('ink',0,h*.5,-.42,w-.12,h,.53)
  g.b('reed',0,h,-.31,w+.13,.09,.84)
}

function supper(g){
  // 热汤屋台的返碗长凳。凳背顺着斜角，往灶祠的路从凳头经过。
  frontage(g,'barrels/return',-.81,0,9.43,-.23,t=>{
    for(const s of sides){
      t.b('ink',s*1.19,.237,0,.17,.474,.59)
      t.b('cedar',s*1.19,.49,.28,.098,.98,.11)
    }
    t.b('cedar',0,.48,0,2.98,.122,.71)
    t.b('cedar',0,.87,.28,2.91,.17,.11)
    t.b('wine',.47,.576,-.02,1.79,.061,.62)
    for(const x of [.02,.94])prop(t,'soba',x,.615,-.06,.42)
    t.c('reed',-1.13,.714,-.04,.131,.117,.35,10)
    for(let i=-1;i<=1;i++)t.r('cedar',[-1.13,.86,0],[-1.13+i*.143,1.24,.07*i],.018)
  })
  // 酒屋下的坐席在西，热汤屋台在南。北侧落脚斜穿两家之间，给双梯留喇叭口。
  frontage(g,'barrels/supper',-3.86,0,4.46,0,t=>{
    canopy(t,4.74,1.49,2.83,'ridge')
    hem(t,3.72,2.57,7,'silk')
    counter(t,4.09,.82,'wine')
    for(const x of [-1.34,-.36,.78]){
      prop(t,'bathStool',x,0,.53,.8)
      prop(t,'soba',x,.88,-.15,.51)
    }
    prop(t,'sake',1.48,.87,-.3,.61)
    hanging(t,-2.15,2.64,.11,true,.72,false)
  })
  neighbor(g,-4.22,0,4.97,0x448e94,2,'bowl')
  neighbor(g,-5.2,0,4.97,0xdb693e,0,'bowl',-1,.94)
  frontage(g,'barrels/yatai',2.44,0,7.68,Math.PI,t=>t.at(0,0,0,()=>{
    t.b('ink',0,.08,-.88,4.07,.16,1.95)
    t.at(0,.09,-1.69,()=>dado(t,3.96,1.79))
    canopy(t,4.2,1.92,2.68,'wine')
    hem(t,3.27,2.46,5,'wine')
    counter(t,3.56,.91)
    for(const side of sides){
      t.t('ink',side*1.86,.38,-.83,.36,.051,0,half)
      t.b('ink',side*1.88,.41,-.85,.08,.08,1.68)
    }
    prop(t,'noodleRack',.71,.18,-1.48,.89)
    prop(t,'soba',.98,.96,-.24,.59)
    prop(t,'soba',.27,.96,-.32,.57)
    t.c('castIron',-.99,1.13,-.42,.43,.34,.41)
    t.c('cedar',-.99,1.34,-.42,.39,.39,.017)
    t.r('reed',[-1,1.28,-.4],[-.6,1.91,-.54],.032)
    t.c('mulberry',-.96,1.36,-.42,.17,.2,.035)
    shopLight(t,-1.81,2.56,.22)
  },0,[.67,1,1]))
  neighbor(g,1.86,0,5.37,0xe8b769,2,'carry',-1)
  neighbor(g,.37,0,7.49,0xbf4843,1,'wait',-1,.95)
  neighbor(g,-1.47,0,4.89,0x45688a,0,'carry')
  // 两道弧梯间的外卖窗。下部实木板与石基接到坡底，两侧不越过梯帮。
  frontage(g,'stove/pickup',4.94,0,2.38,-.07,t=>{
    t.b('ashlar',0,-1.27,-1.7,3.74,2.58,3.54)
    t.b('ink',0,1.79,-2.07,3.7,3.6,2.77)
    t.b('screen',0,1.59,-.62,3.26,1.23,.08)
    for(let i=-7;i<=7;i++)t.b('cedar',i*.219,1.62,-.53,.067,1.34,.12)
    t.k.add('hipRoof',{y:3.48,z:-1.62,w:4.38,d:4.43,h:1.28,mat:'yoimiBlackTile'})
    canopy(t,3.66,1.29,2.79,'ridge')
    counter(t,3.25,.92)
    prop(t,'noren',0,2.71,.02,.79)
    prop(t,'noodleRack',1.39,.96,-.32,.54,half)
    prop(t,'soba',-.68,.97,-.24,.65)
    hanging(t,-1.48,2.61,.09,true,.78)
    prop(t,'prohibition',-.31,1.91,-.39,.87)
  })
  neighbor(g,2.71,0,2.82,0x96b6ab,1,'carry')
  frontage(g,'noren/east',5.74,0,7.12,Math.PI,t=>{
    t.b('ashlar',0,-1.25,-1.32,3.44,2.58,2.64)
    t.b('cedar',0,1.43,-1.53,3.32,2.86,2.21)
    t.b('screen',0,1.62,-.36,3.07,1.57,.13)
    for(let i=-8;i<=8;i++)t.b('ink',i*.19,1.62,-.26,.056,1.69,.1)
    upperGallery(t,3.49,2.53,2.83,2)
    canopy(t,3.38,1.08,2.76,'ridge')
    prop(t,'noodleRack',.33,0,.03,.91)
    hanging(t,-1.28,2.6,.11,false,.72,false)
  })
  frontage(g,'barrels/endcap',-1.92,0,2.13,half,t=>{
    t.b('cedar',0,1.46,.016,2.37,2.91,.18)
    t.b('screen',0,1.54,.12,1.89,1.38,.1)
    for(let j=-5;j<=5;j++)t.b('ink',j*.18,1.54,.21,.059,1.54,.11)
    t.b('ridge',0,2.65,.33,2.66,.14,1,.24)
    hanging(t,-.95,2.58,.56,true,.64,false)
  })
  frontage(g,'barrels/gutter',-3.9,0,5.39,0,t=>{
    t.b('ink',0,.012,0,4.72,.023,.18)
    for(let i=-12;i<=12;i++)t.b('rain',i*.18,.035,0,.104,.024,.19)
  })
}

function laundryLine(g,w,cloth){
  for(const s of sides)g.c('jade',s*w/2,1.29,0,.044,.064,2.58,8)
  g.r('reed',[-w/2-.16,2.35,0],[w/2+.16,2.35,0],.045)
  cloth.forEach((color,i)=>{
    const x=(i+.53)*w/cloth.length-w/2,h=1.21+.19*Math.cos(i*2.41)
    g.b(color,x,2.35-h*.5,.016,.53,h,.059,.066)
    g.b('silk',x,2.49-h,.074,.54,.071,.018,.066)
    g.b('cedar',x,2.34,.035,.065,.16,.098)
  })
}

function springReception(g){
  // 足汤出水沿墙角流入狭沟，更鞋席到上梯前以两段桧木漏水板隔开湿砖。
  g.at(-14.16,0,-11.11,()=>{
    for(const [z,w] of [[-.86,1.82],[.91,1.51]]){
      g.b('sumi',-.96,.021,z,2.43,.067,w)
      for(let j=-4;j<=4;j++)g.b('cedar',-.96+j*.264,.071,z,.222,.085,w-.056)
      for(const s of sides)g.b('ink',-.96,.102,z+s*w*.43,2.44,.066,.087)
    }
  })
  g.at(-13.44,0,-9.48,()=>{
    g.b('sumi',0,.015,0,.49,.044,5.89)
    // 窄水线低于分段沟沿，沟头和下泄口各嵌一片木箅。
    g.b('bath',0,.041,0,.19,.016,5.79)
    for(const s of sides)for(let j=-3;j<=3;j++)
      g.b('curb',.181*s,.047,j*.846,.174,.11,.828)
    for(const z of [-2.59,1.31,2.62]){
      for(let j=-2;j<=2;j++)g.b('ink',0,.079,z+j*.112,.42,.059,.074)
    }
    for(let j=0;j<9;j++)g.b('cedar',0,.083,.18*j-1.47,.53,.066,.123)
  })
  // 泉眼屋背的苔坎兜住晒巾台，石块落在源台内沿。
  frontage(g,'source/moss',-11.77,0,-15.54,.22,t=>{
    for(let j=-2;j<=2;j++){
      const x=j*.87,h=.62+.17*Math.sin(j*4)
      t.o('ashlar',x,.06,0,.71,h,.49)
      t.o('hillside',x,h*.79,-.09,.66,.29,.47)
      for(const s of sides)t.o('pine',x+s*.19,h+.28,-.1,.37,.43,.33)
    }
  })
  // 更鞋处沿晒巾架的外缘转向，空出南桥口。屐齿、鞋底和绊带分色。
  const geta=(t,x,y,band)=>{
    for(const s of sides){
      const u=x+s*.129
      for(const a of sides)t.b('ink',u,y+.067,a*.139,.186,.138,.066)
      t.b('reed',u,y+.161,0,.212,.082,.526)
      for(const a of sides)t.r(band,[u,y+.338,.143],[u+a*.096,y+.18,-.07],.031)
    }
  }
  frontage(g,'source/sandals',-11.52,0,-13.24,-half,t=>{
    for(const x of [-1.32,0,1.32])t.b('ink',x,.63,0,.095,1.26,.73)
    for(const h of [.12,.64,1.18])t.b('cedar',0,h,0,2.86,.099,.82)
    for(const [j,x] of [-.98,-.38,.38,.98].entries())geta(t,x,j===1?.69:.17,j%2?'wine':'silk')
    geta(t,.38,.69,'wine')
    prop(t,'cedarPail',.81,1.235,0,.71)
    for(const j of [0,1,2])t.b(j===1?'silk':'rice',-.61,1.286+j*.111,0,.87,.109,.51)
  })
  g.at(-12.69,0,-13.23,()=>{
    g.b('silk',0,.027,0,2.57,.047,1.27)
    g.b('reed',0,.059,0,2.42,.024,1.13)
    g.at(-.81,0,0,()=>geta(g,0,.074,'silk'),.18)
    g.at(.31,0,.09,()=>geta(g,0,.074,'wine'),-.23)
  },-half)
  frontage(g,'source/step',-14.12,0,-12.62,-half,t=>prop(t,'bathStool',0,0,0,1.05))
  frontage(g,'source/towels',-8.39,0,-11.19,0,t=>{
    laundryLine(t,3.13,['rice','petal','rice','mulberry'])
    t.b('cedar',0,.29,.4,3.02,.18,.65)
    for(const x of [-1.2,1.2])t.b('ink',x,.13,.4,.25,.27,.52)
    prop(t,'cedarPail',-.91,.38,.39,.84)
    prop(t,'teaService',.51,.38,.41,.8)
    shopLight(t,1.54,2.36,.33,false)
  })
  neighbor(g,-9.32,0,-10.12,0x6f98ba,1,'carry',-1,.96)
  neighbor(g,-7.73,0,-10.08,0xc77d53,0,'wait')
  frontage(g,'source/soak',-12.05,0,-6.98,.06,t=>{
    prop(t,'hinokiTub',0,0,0,.82)
    prop(t,'cedarPail',1.53,0,-.32,.9)
    prop(t,'bathStool',.15,0,-1.05,.85)
    t.r('jade',[-1.23,.16,0],[-1.23,1.03,0],.061)
    t.r('jade',[-1.23,1.02,0],[-.73,.93,0],.068)
    t.c('ripple',-.73,.72,0,.034,.03,.42,7)
  })
  frontage(g,'source/linen',-10.89,0,-13.32,-half,t=>{
    laundryLine(t,2.36,['mulberry','rice','petal'])
  })
  neighbor(g,-11.92,0,-8.06,0x447c92,2,'bowl',1,.92)
}

// 板壁连廊从石脚向上搭。楼下可换成摊面、空廊或仪式台，二层花格背后压暗半扇。
function upperGallery(g,w,depth,h,bays){
  g.b('rice',0,h+1.35,-depth/2,w,2.7,depth)
  g.b('ink',0,h,-depth/2,w+.24,.23,depth+.37)
  const pitch=w/bays
  for(let i=0;i<bays;i++){
    const x=(i+.5)*pitch-w/2
    g.b('ink',x,h+1.39,.055,pitch-.18,1.93,.16)
    g.b(i%3===1?'cedar':'screen',x,h+1.37,.15,pitch-.35,1.74,.061)
    for(let j=-3;j<=3;j++)g.b('ink',x+j*(pitch-.28)/7,h+1.38,.2,.058,1.82,.08)
    for(const y of [.68,1.78])g.b('cedar',x,h+y,.2,pitch-.22,.092,.09)
  }
  for(const side of sides){
    g.b('ink',side*(w/2-.13),h+1.31,.11,.21,2.73,.26)
    g.b('cedar',side*(w*.5+.02),h+.72,-depth/2,.095,1.33,depth)
    g.b('ink',side*(w*.5+.06),h+1.41,-depth/2,.15,.13,depth+.12)
  }
  g.k.add('hipRoof',{y:h+2.61,z:-depth*.5,w:w+.94,d:depth+1.28,h:1.54,mat:'yoimiBlackTile'})
}

function banner(g,x,z,shade,symbol='fan'){
  g.at(x,0,z,()=>{
    g.b('ashlar',-.42,.13,0,.46,.26,.44)
    g.c('ink',-.42,1.76,0,.043,.062,3.52,8)
    g.r('reed',[-.5,3.32,0],[.5,3.32,0],.034)
    g.b(shade,0,2,0,.74,2.59,.039)
    for(const side of sides){
      const s=side*.043
      g.b('mulberry',0,1.04,s,.71,.07,.021)
      g.b('mulberry',0,1.21,s,.71,.03,.021)
      if(symbol==='fan'){
        for(let j=-2;j<=2;j++)g.b('rice',j*.097,2.58-Math.abs(j)*.025,s,.079,.33,.017,0,0,-j*.31)
      }else{
        g.t('rice',0,2.61,s,.229,.029)
        g.b('rice',0,2.61,s,.16,.16,.024,0,0,.79)
      }
      for(const y of [1.6,1.93])g.b('mulberry',0,y,s,.16,.16,.017,0,0,.785)
    }
  })
}

function newsprint(g,x,y,z,size,tilt=0){
  g.at(x,y,z,()=>{
    g.b('mulberry',0,0,0,.57,.81,.042)
    g.b('ink',0,.27,.027,.46,.09,.019)
    g.b('wine',-.125,.05,.027,.19,.23,.018)
    for(let j=0;j<7;j++){
      const short=j<4
      g.b('ink',short?.13:0,.15-j*.074,.029,short?.19:.43,.021,.019)
    }
  },tilt,size)
}

function ropeGate(g,w,h){
  for(const s of sides){
    const x=s*w/2
    g.c('ink',x,.42,0,.211,.25,.84,10)
    g.c('vermilion',x,h/2,0,.13,.195,h,10)
    g.c('ink',x,h-.27,0,.22,.19,.29,10)
    g.b('sumi',s*(w*.51+.4),h+.25,0,1.21,.23,.62,0,0,.16*s)
  }
  g.b('vermilion',0,h-.83,0,w+1,.22,.21)
  g.b('ink',0,h+.18,0,w+.3,.24,.62)
  g.b('vermilion',0,h-.06,0,w+1.64,.23,.48)
  g.b('goldLeaf',0,h-.43,0,.59,.84,.35)
  g.b('wine',0,h-.43,0,.47,.69,.39)
  prop(g,'sacredRope',0,h-.94,0,[w/3.77,.94,1])
}

// 租界 · 铸铁升降笼旁的晚报亭，沿斜坡相对布置两幢不同高度的街角楼。
function edition(g){
  pressLanding(g)
  // 夕刊社门口铜框包住斜向排水箅。车道上的两道磨痕沿街转台收至坡口。
  g.at(-14.92,0,6.33,()=>{
    for(const s of sides)g.b('mirrored',s*.19,.021,0,.043,.034,8.66)
    g.b('ink',0,.014,0,.32,.026,8.66)
    for(let i=-25;i<=25;i++)g.b('castIron',0,.037,i*.17,.34,.033,.086)
  },-.04)
  for(const s of sides){
    let prev
    for(let i=0;i<=12;i++){
      const a=half*i/12,r=2.36+s*.53
      const p=[-12-r*Math.cos(a),.019,8.7-r*Math.sin(a)]
      if(prev)g.r('rain',prev,p,.042)
      prev=p
    }
  }
  frontage(g,'press/edition',-12.06,0,2.2,-half,t=>{
    t.b('tramGreen',0,1.47,-.98,2.66,2.94,1.16)
    t.b('ink',0,1.59,-.37,2.55,1.61,.06)
    for(const x of [-.83,-.24,.41])newsprint(t,x,1.77,-.29,.91)
    counter(t,2.57,.94,'tramGreen')
    for(let i=0;i<3;i++){
      const x=i*.72-.72
      t.b('mulberry',x,1.09,-.18,.66,.24,.52)
      t.b('wine',x,1.09,-.18,.05,.25,.54)
    }
    t.c('tramGreen',0,3.09,-.7,.26,2.12,.84,8)
    t.c('mirrored',0,3.73,-.7,.041,.14,.72,8)
    prop(t,'clock',0,2.22,-.04,.53)
    t.b('ink',0,2.24,.09,2.82,.105,.37)
    for(const x of sides)t.c('mirrored',x*1.24,1.22,-.08,.041,.053,2.44)
    shopLight(t,1.13,2.18,.21,false)
  })
  neighbor(g,-12.85,0,2.71,0x3c8281,2,'carry')
  neighbor(g,-13.44,0,3.34,0xab4d4e,1,'wait',-1)
  for(const [x,z,side,h,w,start] of [[-6.61,1.39,1,6.43,6.91,.46],[-7.72,8.52,-1,4.2,7.52,.3],[-.48,.1,1,4.97,5.06,1.08]]){
    frontage(g,'press/arcade/'+x,x,start,z,side>0?.3:Math.PI+.21,t=>{
      t.b('ashlar',0,-2.71,-2.55,w,5.5,5.1)
      t.b('port',0,h*.5,-2.62,w,h,4.91)
      for(const s of sides){
        for(let j=0;j<2;j++){
          const y=j===0?.48:3.44
          if(y+1.78>h)continue
          const u=s*w*.24
          t.b('ink',u,y+1.08,-.08,1.68,2.08,.24)
          t.b('screen',u,y+1,.065,1.42,1.73,.074)
          t.b('ink',u,y+1,.12,.1,1.85,.08)
          t.b('ink',u,y+1.34,.12,1.46,.09,.08)
          t.b('curb',u,y,.07,1.86,.18,.37)
        }
        t.b('ashlar',s*(w/2-.16),h/2,-.09,.33,h,.42)
      }
      t.at(w*.5,h>5?3.79:.85,-2.69,()=>{
        t.b('curb',0,.99,0,2.55,2.37,.17)
        t.b('tramGreen',0,1,.11,2.31,2.19,.12)
        for(const s of sides){
          t.b('screen',s*.54,1,.21,.93,1.91,.09)
          t.b('ink',s*.54,1.31,.29,.99,.081,.084)
        }
        t.b('curb',0,-.21,.12,2.79,.21,.47)
        t.b('tramGreen',0,2.32,.31,2.99,.18,1.35,.18)
      },half)
      for(const y of [2.91,h])t.b('curb',0,y,0,w+.22,.24,.52)
      t.k.add('hipRoof',{y:h,z:-2.5,w:w+.46,d:5.81,h:1.81,mat:'yoimiBlackTile'})
      const n=Math.ceil(w/.41)
      for(let i=0;i<n;i++)t.b(i%2?'tramGreen':'rice',w*((i+.5)/n-.5),2.69,.59,w/n+.006,.12,1.72,.28)
      t.b('ink',0,.36,.25,w,.72,.47)
      for(let j=-2;j<=2;j++)t.o('pine',j*w*.19,.92,.29,w*.124,.44,.43)
    })
  }
  frontage(g,'press/proofs',-15.62,0,6.62,half,t=>{
    counter(t,2.35,.8,'tramGreen')
    for(const side of sides){
      t.b('mulberry',side*.58,1.03,-.33,.87,.38,.64)
      t.b('wine',side*.58,1.03,-.33,.06,.4,.66)
    }
    t.b('ink',0,1.51,-.38,2.35,1.39,.12)
    for(let j=-1;j<=1;j++)newsprint(t,j*.72,1.73,-.29,1.03)
  })
  frontage(g,'press/vendor',-13.01,0,10.15,Math.PI+.08,t=>{
    prop(t,'rickshaw',0,0,0,.8)
  })
  neighbor(g,-12.29,0,9.05,0x487a9d,0,'wait')
}

// 夕刊社与洋行共用的卸货口。朝街的一面是门廊与花槽，铅字车由侧巷进。
function pressLanding(g){
  const flowers=(t,w)=>{
    t.b('ashlar',0,.28,0,w,.56,.66)
    t.b('curb',0,.55,0,w+.13,.12,.77)
    const n=Math.ceil(w/.39)
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5),h=.72+.09*Math.sin(i*4)
      t.o('pine',x,h,0,.34,.23,.34)
      for(let j=0;j<3;j++)t.o(j===0?'rice':i%2?'petal':'vermilion',x+.15*(j-1),h+.2+.06*(j%2),.21*Math.cos(i+j),.101,.088,.091)
    }
  }
  // 门廊分成两跨，阶口和报摊各退一跨仍有石脚与台顶。
  frontage(g,'press/loggia',-15.98,0,1.45,half,t=>t.at(0,0,0,()=>{
    t.b('port',0,1.96,0,3.19,3.93,.17)
    for(const x of [-.71,.71]){
      t.b('ink',x,1.71,.13,1.18,2.19,.17)
      t.b('screen',x,1.75,.24,.94,1.83,.07)
      t.b('tramGreen',x,2.12,.29,1.04,.084,.09)
      t.b('tramGreen',x,1.73,.29,.069,1.98,.09)
      // 窗背是报房，内外两面均有窗框。室内存一叠印好的晚报。
      t.b('ink',x,2.19,-.13,1.39,2.12,.17)
      t.b('screen',x,2.19,-.23,1.14,1.88,.07)
      for(const h of [1.74,2.51])t.b('tramGreen',x,h,-.31,1.23,.073,.11)
      t.b('tramGreen',x,2.21,-.31,.074,1.91,.09)
    }
    t.b('tramGreen',0,.53,-.42,3.08,1.06,.76)
    t.b('ink',0,1.075,-.41,3.24,.12,.93)
    for(let i=-1;i<=1;i++){
      t.b('mulberry',i*.97,1.28,-.46,.79,.31,.69)
      t.b('wine',i*.97,1.28,-.46,.064,.334,.71)
    }
    for(const s of sides){
      const x=s*1.42
      t.c('curb',x,1.77,.88,.144,.184,3.38,8)
      for(const h of [.21,3.24])t.b('ashlar',x,h,.88,.48,.42,.51)
      t.r('tramGreen',[x,2.58,.88],[x*.56,3.29,.88],.079)
    }
    t.b('curb',0,3.49,.51,3.59,.24,1.47)
    t.b('tramGreen',0,3.76,.63,3.82,.15,1.66,.21)
    t.at(0,0,.56,()=>flowers(t,2.19))
  },0,[.79,1,1]))
  // 洋行短山墙朝铁廊。门廊抬在斜街边的石台上，侧壁向花园收口。
  frontage(g,'press/imports',-11.66,0,11.34,-half+.06,t=>{
    t.b('ashlar',0,-1.41,-.64,4.57,3.16,1.91)
    t.b('curb',0,.19,-.48,4.73,.24,2.06)
    for(const s of sides){
      const x=s*1.98
      t.c('tramGreen',x,1.92,.33,.084,.138,3.46,10)
      t.b('ink',x,.62,.33,.35,.81,.37)
      for(const h of [1,3.42])t.c('mirrored',x,h,.33,.178,.171,.095,8)
      t.r('tramGreen',[x,2.58,.33],[x*.56,3.51,.33],.067)
    }
    t.b('tramGreen',0,3.73,-.44,4.56,.19,2.23,.19)
    t.b('curb',0,3.51,.51,4.62,.15,.21)
    t.at(.56,.31,.14,()=>flowers(t,2.17))
    t.b('ink',-1.21,.82,.01,1.12,1.02,.99)
    for(let i=-1;i<=1;i++)for(let j=0;j<3;j++)t.r(j%2?'mulberry':'silk',
      [-1.21+i*.32,1.47+.28*j,-.39],[-1.21+i*.32,1.47+.28*j,.54],.149)
  })
  // 门槛内的青石勒脚随房基折向装车边。墙体让视后仍看得见地栿和装卸踏板。
  g.b('ashlar',-18.8,.017,4,5.61,.033,7.62)
  for(let i=0;i<8;i++){
    const z=.68+i*.95
    g.b(i%3?'curb':'weatheredStone',-16.09,.039,z,.67,.042,.919)
    g.b('cedar',-18.98,.041,z,5.05,.045,.89)
  }
  for(const s of sides){
    g.b('ink',-18.78,.063,4+s*3.61,5.63,.043,.14)
    g.b('wetLine',-18.04,.016,9.27+s*.62,7.62,.031,.22)
    g.b('ashlar',-18.04,.03,9.27+s*.76,7.58,.058,.11)
    for(let i=0;i<10;i++)g.b('rain',-14.71-i*.74,.036,9.27+s*.624,.67,.026,.13)
  }
  // 排字架与半开的字盘在原房基内，贴着窗背，避开门内正中的转身位。
  g.at(-18.22,.07,2.26,()=>{
    for(const s of sides)g.b('ink',s*1.04,.36,0,.18,.72,1.06)
    g.b('cedar',0,.71,0,2.97,.14,1.27)
    for(const x of [-.91,.09]){
      g.b('ink',x,.82,0,.96,.11,1.08)
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        if(i+j===2)continue
        g.b(i%2?'castIron':'ashlar',x+i*.17,.91,j*.186,.14,.092,.16)
      }
    }
    for(const z of [-.32,.24]){
      g.b('mulberry',1.03,.88,z,.73,.22,.51)
      g.b('wine',1.03,.88,z,.047,.25,.53)
    }
    g.b('ink',0,.26,-1.31,2.57,.48,.67)
    for(let i=0;i<5;i++)g.r('mulberry',[-.95+i*.47,.65,-1.64],[-.95+i*.47,.65,-1.01],.173)
  },half)
  g.at(-18.36,.07,6.09,()=>{
    g.b('ink',0,.24,0,2.26,.48,1.54)
    g.b('cedar',0,.51,0,2.44,.12,1.72)
    // 纸张由一端的压辊穿出，另一端已裁好，等候装车。
    for(let j=-1;j<=1;j++){
      const x=.23*j
      g.b('mulberry',x,.58+.031*j,.06,1.19,.029,1.12,0,.083*j)
      if(j===1)for(let i=-2;i<=2;i++)g.b('ink',x+i*.17,.635,.04,.094,.016,.86,0,.083)
    }
    g.r('castIron',[-.48,.769,-.66],[-.48,.769,.66],.14)
    for(const z of [-.67,.67])g.b('mirrored',-.48,.7,z,.32,.31,.104)
    g.r('cedar',[-1.02,.7,-.45],[-1.02,.7,.61],.131)
  },half)
  frontage(g,'press/freight',-18.89,0,9.24,half,t=>{
    t.b('cedar',0,.67,0,1.16,.18,2.18)
    for(const side of sides){
      t.t('ink',side*.67,.5,0,.44,.06,0,half)
      for(let j=0;j<8;j++)t.r('reed',[side*.67,.5,0],[side*.67,.5+.43*Math.sin(j*.785),.43*Math.cos(j*.785)],.024)
      t.r('ink',[side*.47,.62,-1.02],[side*.47,.106,1.99],.058)
    }
    for(let i=0;i<3;i++){
      t.b('mulberry',0,.94,i*.65-.64,1.04,.35,.59)
      for(const s of sides)t.b('wine',s*.34,.94,i*.65-.64,.047,.37,.614)
    }
  })
  // 报摊旁卸下的彩绸与样册沿侧边摆开。坡口与通往花园的阶口之间不设柜台。
  frontage(g,'press/swatch',-14.06,0,10.47,Math.PI,t=>{
    t.b('ink',0,.43,0,1,.86,.71)
    t.b('tramGreen',0,.89,0,1.1,.092,.83)
    prop(t,'silkRolls',0,.94,0,.78)
    prop(t,'silkRolls',0,1.17,0,.61)
  })
  neighbor(g,-14.34,0,9.66,0x487a76,2,'carry',-1)
  neighbor(g,-15.13,0,6.35,0xc6895c,1,'carry')
  neighbor(g,-17.89,0,8.45,0x4a717a,0,'wait')
}

// 古物市 · 两跑间的书画棚和下仓前的露天竞价席。
function auction(g){
  frontage(g,'weigh/scrolls',-.59,0,2.86,-.25,t=>{
    canopy(t,3.28,2.1,2.98,'jade')
    t.at(0,0,-1.79,()=>dado(t,3.04,2.58))
    for(const [j,dye] of ['wine','silk','jade'].entries()){
      const x=(j-1)*.9
      t.b(dye,x,1.85,-1.6,.77,1.4,.06)
      t.b('mulberry',x,1.85,-1.54,.61,1.16,.03)
      for(let i=0;i<4;i++)t.b('ink',x+.099*Math.sin(i+j),1.64+i*.16,-1.5,.04,.24,.027,0,0,Math.cos(i+j))
      t.r('reed',[x-.44,1.14,-1.59],[x+.44,1.14,-1.59],.041)
    }
    shopLight(t,-1.41,2.82,.14)
    prop(t,'clockCase',.97,0,-.39,.77)
    prop(t,'incense',-.45,0,-.41,.68)
  })
  neighbor(g,-.39,0,3.53,0xc75336,1,'wait')
  frontage(g,'weigh/dealer',-5.08,0,8.44,Math.PI+.08,t=>{
    prop(t,'kasa',.51,0,-.48,1.4)
    banner(t,-1.31,-.55,'silk','coin')
  })
  // 摊主在伞下验货。伞面让视时，钟表匣和修表工具仍留在铺面上。
  g.at(-5.08,0,8.44,()=>{
    counter(g,2.14,.66)
    prop(g,'balanceWheel',.38,.72,-.26,.71)
    prop(g,'diceCup',-.64,.72,-.23,.6)
  },Math.PI+.08)
  // 西侧旧柜铺外摆。把展示台放在房基内，给鉴定所门口留出横向通道。
  g.at(-8.55,0,9.53,()=>{
    g.b('ink',0,.18,0,3.69,.36,1.07)
    for(let j=-2;j<=2;j++){
      const x=j*.71,h=.56+.15*(2-Math.abs(j))
      g.b(j%2?'wine':'cedar',x,h*.5,0,.68,h,.97)
      g.b('goldLeaf',x,h-.16,-.49,.19,.09,.027)
      g.b('silk',x,h+.027,0,.69,.055,.96)
      if(j===0)prop(g,'oldMirror',x,h+.06,.08,.68,Math.PI)
      else if(j<0)prop(g,'incense',x,h+.06,0,.53)
      else prop(g,'diceCup',x,h+.06,0,.69)
    }
  })
  neighbor(g,-9.58,0,8.19,0x765693,1,'wait')
  // 旧书柜转向与鉴定所山墙平行，背板和榻板都在屋基内。
  g.at(-8.77,0,3.47,()=>{
    g.b('cedar',0,.034,-1.17,5.12,.067,3.8)
    for(const u of sides)g.b('ink',u*2.48,.18,-1.17,.16,.36,3.8)
    g.b('ink',0,.35,-.62,3.29,.69,.12)
    // 低矮的藏书箱靠背墙打开，古卷平码在箱沿上。
    for(const u of sides){
      const x=.94*u
      g.b('cedar',x,.32,-2.36,1.71,.58,1.08)
      g.b('wine',x,.63,-2.36,1.74,.07,1.09)
      g.b('ink',x,.91,-2.91,1.74,.67,.09,-.23)
      for(let i=-2;i<=2;i++){
        g.r(i%2?'rice':'reed',[x+i*.3,.77,-2.79],[x+i*.3,.77,-1.93],.118)
        g.b('goldLeaf',x+i*.3,.88,-2.41,.14,.03,.13)
      }
    }
    g.b('ink',0,.22,0,3.29,.44,1.21)
    g.b('wine',0,.47,0,3.32,.07,1.25)
    for(let j=-2;j<=2;j++){
      g.r(j%2?'mulberry':'reed',[j*.59-.21,.6,-.38],[j*.59-.21,.6,.39],.113)
      g.b('rice',j*.59+.14,.535,0,.31,.04,.78)
      g.b('sumi',j*.59+.14,.56,0,.13,.02,.49)
    }
  },65*Math.PI/180)
  neighbor(g,-4.52,0,7.56,0x418d75,2,'carry')
  frontage(g,'weigh/canopy',.53,0,8.72,Math.PI+.22,t=>{
    for(const s of sides){
      t.b('ink',1.66*s,1.42,-.71,.089,2.84,.1)
      t.b('ink',1.66*s,2.77,-.71,.1,.1,2.11)
      t.b('wine',0,2.95,-.71+s*.56,3.89,.096,1.23,.33*s)
      hanging(t,1.65*s,2.66,.14,true,.58,false)
    }
    t.b('ink',0,3.19,-.71,4.15,.13,.15)
  })
  neighbor(g,.31,0,7.71,0xc79555,0,'wait',-1)
  // 矮漆盒与瓷碗贴席合批，最高 0.38 米。高棚让视时，席上的货仍随地面保留。
  g.at(-5.03,0,5.89,()=>{
    g.b('silk',0,.029,0,2.63,.057,1.27)
    g.b('reed',0,.067,0,2.48,.037,1.11)
    for(const side of sides){
      g.b('wine',side*.91,.19,-.1,.53,.21,.68)
      g.b('mirrored',side*.91,.2,-.1,.068,.23,.71)
    }
    for(let i=-1;i<=1;i++){
      const x=i*.45
      const y=i?.12:.2
      g.c('rice',x,.086+y*.5,.13,.142,.102,y,12)
      g.c(i?'jade':'rice',x,.126+y,.13,.213,.142,.08,12)
      g.c('goldLeaf',x,.172+y,.13,.216,.216,.012,12)
      g.c('ink',x,.178+y,.13,.17,.17,.004,12)
    }
  },1.12)
  frontage(g,'weigh/easel',-6.78,0,1.46,.79,t=>{
    banner(t,0,0,'wine','coin')
    prop(t,'clockCase',.67,0,.21,.85)
  })
}

// 驱邪坊 · 注连绳横跨正阶，符纸挂在西侧斋棚。净手台在东，参列不占正道。
function absolution(g){
  frontage(g,'paper/cord',0,0,3.44,0,t=>ropeGate(t,5.3,5.15))
  frontage(g,'paper/altar',-5.79,0,4.2,0,t=>{
    t.b('ashlar',0,-1.43,-1.51,4.08,2.9,3.14)
    t.b('wine',0,1.59,-2.59,4.07,3.18,.23)
    t.k.add('hipRoof',{y:3.12,z:-1.16,w:4.89,d:3.74,h:1.43,mat:'yoimiBlackTile'})
    for(const s of sides){
      t.b('vermilion',s*1.88,1.61,-.23,.24,3.22,.24)
      prop(t,'gohei',s*1.37,0,-.05,1.24)
      for(let j=-1;j<=1;j++)prop(t,'prohibition',s*.88+j*.39,2.63,-2.42,1.36)
    }
    prop(t,'sacredRope',0,3.05,-.21,.91)
    prop(t,'offeringBox',0,0,0,1.18)
    prop(t,'incense',0,1.11,0,.79)
    shopLight(t,-1.91,2.91,.26)
  })
  neighbor(g,-4.15,0,5.16,0xefded3,1,'carry',-1)
  neighbor(g,-5.27,0,6.29,0x57809c,0,'wait')
  neighbor(g,-6.27,0,7.32,0xba5841,2,'wait')
  frontage(g,'paper/vows',-7.58,0,9.04,1.86,t=>{
    prop(t,'prayerBoard',0,0,0,1.11)
    t.b('reed',0,1.99,-.133,2.74,.081,.084)
    for(const x of [-1.04,-.64,-.27,.35,.75,1.08])prop(t,'prohibition',x,1.96,-.16,1.16,Math.PI)
    banner(t,1.93,.16,'wine')
    t.b('ridge',0,2.24,0,3.12,.14,.74,.12)
    prop(t,'writingSet',.09,.67,.39,.82)
    t.b('cedar',0,.6,.37,2.58,.13,.77)
    for(const s of sides)t.b('ink',s,.28,.34,.21,.56,.44)
  })
  frontage(g,'paper/charms',5.88,0,9.41,Math.PI,t=>{
    prop(t,'sacredRope',0,2.84,0,1.28)
    for(const s of sides)banner(t,2.27*s,0,'silk','coin')
  })
}

function purificationCourt(g){
  // 街两侧各一座退堂。墙体让开时留下靠墙的存符格、拜垫与深色木地栿。
  for(const [x,z,w,d] of [[-5,11,5,3.5],[6,10,6,4]]){
    g.b('ink',x,.026,z+d/2,w,.071,d)
    for(let i=0;i<7;i++)g.b('cedar',x,.069,z+d*(i+.5)/7,w-.21,.056,d/7-.024)
    for(let i=-1;i<=1;i++){
      const u=x+i*w*.29
      g.b('silk',u,.118,z+.84,w*.25,.039,1.24)
      g.b('reed',u,.138,z+.83,w*.24,.028,1.08)
    }
  }
  // 靠墨铺的一面是钤印的小几，平铺未收的纸札。
  g.at(-5.64,.154,12.63,()=>{
    g.b('ink',0,.147,0,2.57,.294,.73)
    g.b('wine',0,.33,0,2.78,.101,.86)
    for(let j=-2;j<=2;j++){
      g.b('mulberry',j*.318,.401,0,.247,.034,.73,0,j*.035)
      g.b('vermilion',j*.318,.426,.19,.129,.022,.109)
      g.b('ink',j*.318,.427,-.102,.046,.022,.26)
    }
    g.b('mirrored',1.066,.49,0,.28,.217,.22)
    g.c('ink',1.066,.69,0,.122,.089,.199,8)
  })
  // 祓石由八瓣暗灰台沿围住。门外仍是原走面，不抬高阶口。
  g.c('ashlar',0,.014,7.94,2.01,2.02,.036,8)
  g.c('curb',0,.035,7.94,1.68,1.68,.036,8)
  g.c('rain',0,.057,7.94,1.39,1.39,.024,8)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    g.b('reed',1.52*Math.sin(a),.056,7.94+1.52*Math.cos(a),.18,.026,.17,0,a+.785)
    g.b('curb',.73*Math.sin(a),.07,7.94+.73*Math.cos(a),.37,.021,.91,0,a)
  }
  g.c('ashlar',0,.073,7.94,.46,.46,.035,8)
  for(const [z,w,off] of [[3.62,3.98,.26],[4.7,3.49,-.32],[5.75,2.93,.17],
    [10.13,2.26,-.28],[11.12,2.73,.16],[12.07,2.56,-.36],[13.03,2.79,.22],[14,2.98,-.18]]){
    for(const s of sides){
      const width=w*.5-s*off
      g.b(s>0?'weatheredStone':'ashlar',off+s*width*.5,.017,z,width-.045,.056,.91)
    }
  }
  // 净手台前借两根竹竿晒符，绳结、夹片和朱印落在同一条垂曲线上。
  frontage(g,'paper/drying',5.78,0,5.73,-.14,t=>{
    for(const s of sides){
      t.c('jade',s*1.71,1.18,0,.054,.087,2.36,9)
      t.c('ashlar',s*1.71,.123,0,.17,.23,.246,8)
    }
    let prev=[-1.71,2.26,0]
    for(const [i,x] of [-1.39,-.98,-.52,-.15,.52,.91,1.35].entries()){
      const h=2.04+.075*x*x,p=[x,h,0]
      t.r('reed',prev,p,.031)
      t.b('wine',x,h,0,.085,.13,.088)
      prop(t,'prohibition',x,h-.03,0,i%3===0?1.28:.98,.14*Math.cos(i*2))
      prev=p
    }
    t.r('reed',prev,[1.71,2.26,0],.031)
  })
  // 站在信众一侧可见压符砚与红绳，奉纳席只占西墙凹口。
  frontage(g,'paper/offerings',-5.91,0,8.87,-.19,t=>{
    for(const s of sides){
      t.b('ink',s*.92,.37,0,.169,.74,.78)
      t.b('mirrored',s*.92,.17,0,.194,.085,.81)
    }
    t.b('cedar',0,.755,0,2.43,.155,1.03)
    t.b('wine',0,.85,0,2.28,.049,1.07)
    prop(t,'incense',-.73,.88,-.09,.81)
    prop(t,'writingSet',.11,.88,0,.74)
    prop(t,'brushPot',.72,.88,.13,.74)
  })
  // 对面的祓除架与干符杆错开，拂尘和盐锥面向正阶，中央留出参列。
  frontage(g,'paper/salt',3.55,0,7.74,-.28,t=>{
    for(const s of sides){
      t.b('vermilion',s*.88,.36,0,.18,.72,.87)
      t.b('ink',s*.88,.06,0,.39,.12,1.04)
    }
    t.b('ink',0,.74,0,2.55,.14,1.02)
    t.b('reed',0,.84,0,2.47,.07,1.06)
    for(const s of sides){
      t.c('wine',s*.81,.936,0,.32,.21,.125,10)
      t.c('rice',s*.81,1.173,0,.019,.25,.36,10)
    }
    prop(t,'gohei',0,.891,-.12,.87)
    t.r('reed',[-.92,.974,.42],[.49,.974,.34],.045)
    for(let i=0;i<6;i++)t.b('rice',.41+.076*i,.969,.32-.014*i,.086,.064,.24,.12,.14)
  })
  neighbor(g,2.36,0,6.54,0xe6d5bf,1,'carry',-1)
  neighbor(g,1.85,0,10.37,0x834468,0,'wait')
  neighbor(g,-4.37,0,9.45,0xc88451,2,'carry')
}

function laundryCourt(g){
  // 汤屋前的热水渠直通洗衣台，横过街的部分覆窄木桥板。
  for(const [x,z,len,yaw] of [[-7.27,9.51,12.91,half],[-3.62,8.78,7.44,0],[.06,7.27,3.09,half]]){
    g.at(x,0,z,()=>{
      g.b('seabed',0,.018,0,len,.035,.47)
      for(const side of sides)g.b('ashlar',0,.044,side*.28,len,.085,.13)
      const n=Math.ceil(len/.27)
      for(let i=0;i<n;i++)g.b(i%4===1?'ink':'cedar',len*((i+.5)/n-.5),.058,0,len/n-.037,.063,.53)
    },yaw)
  }
  frontage(g,'bath/hampers',-6.52,0,5.18,half,t=>{
    t.b('cedar',0,.16,0,3.28,.32,1.35)
    for(let j=-1;j<=1;j++){
      t.c('reed',j,.62,0,.44,.31,.6,12)
      t.t('ink',j,.9,0,.439,.034,half)
      t.o(j?'rice':'petal',j,.91,0,.38,.19,.38)
    }
    t.b('ink',0,2.39,-.48,3.47,.12,.12)
    for(const s of sides)t.c('cedar',s*1.56,1.31,-.48,.063,.079,2.61)
    t.b('silk',0,2.48,.05,3.48,.09,1.68,.23)
  })
  frontage(g,'bath/loom',-.23,0,4.66,0,t=>{
    t.b('ink',0,1.51,-.15,7.69,3.02,.15)
    t.b('cedar',2.25,1.44,-.84,3.17,2.91,1.47)
    t.at(2.25,0,0,()=>upperGallery(t,3.11,1.53,2.85,2))
    canopy(t,7.97,1.44,2.8,'ridge')
    t.at(0,0,.1,()=>laundryLine(t,5.92,['rice','silk','petal','rice','mulberry','wine','rice']))
    t.b('cedar',0,.39,.51,6.83,.18,.86)
    for(let i=-2;i<=2;i++)t.b('ink',i*1.54,.18,.47,.19,.36,.63)
    for(let j=0;j<3;j++)prop(t,'silkRolls',1.17*j-.61,.48,.51,.77)
    shopLight(t,-3.37,2.55,.33,false)
  })
  frontage(g,'bath/rinse',-1.94,0,6.41,0,t=>{
    prop(t,'hinokiTub',0,0,0,.72)
    prop(t,'cedarPail',1.36,0,.08)
    t.r('reed',[-1.08,.69,-.19],[1.08,.69,.28],.063)
    t.b('petal',-.74,.48,.15,.59,.57,.041,.83,.2)
  })
  neighbor(g,-3.42,0,5.99,0xc55244,1,'carry')
  neighbor(g,-1.84,0,7.42,0x517896,0,'wait',-1)
  frontage(g,'bath/fuel',2.41,0,10.36,Math.PI,t=>{
    for(let i=0;i<4;i++)for(let j=i;j<5;j++)t.r('cedar',[(j-i*.5)*.39-.81,i*.34+.2,-.36],[(j-i*.5)*.39-.81,i*.34+.2,.45],.198)
    prop(t,'strawBundle',1.42,0,-.14)
    banner(t,-1.48,-.09,'jade','coin')
  })
  neighbor(g,2.61,0,9.46,0xbfa875,2,'carry',-1)
  frontage(g,'bath/soap',-4.29,0,10.43,Math.PI,t=>{
    canopy(t,4.54,1.33,2.82,'wine')
    hem(t,3.71,2.69,5,'silk')
  })
  // 南侧皂铺的桶台和成捆棉布留在木屋基内，与上檐分开绘制。
  g.at(-4.29,0,10.43,()=>{
    counter(g,3.53,.75)
    for(let i=-2;i<=2;i++)prop(g,'cedarPail',i*.67,.8,-.28,.78)
    for(let j=0;j<3;j++)g.b('cedar',0,.12,-1.14-j*.39,4.97,.24,.37)
    for(const u of sides){
      g.b('ink',u*1.56,.52,-1.57,1.43,.63,.81)
      prop(g,'silkRolls',u*1.56,.84,-1.56,.75)
    }
  },Math.PI)
  neighbor(g,-2.67,0,9.63,0x8f3b64,0,'carry')
  // 汤屋的脱屐长凳贴西墙，避开浴堂正门。
  g.at(-9.53,0,6.51,()=>{
    g.b('cedar',-1.54,.036,2.34,5.77,.072,8.13)
    for(let i=-3;i<12;i++)g.b('ink',-1.54,.074,i*.55,5.77,.008,.025)
    // 木地板内侧是浴堂换水处。低槽向门外的石沟出水，坐凳靠浴桶。
    g.b('seabed',-2.37,.28,4.71,3.28,.4,1.92)
    g.b('bath',-2.37,.61,4.71,3.26,.055,1.91)
    for(const u of sides){
      g.b('cedar',-2.37+u*1.7,.41,4.71,.18,.79,2.22)
      g.b('cedar',-2.37,.41,4.71+u*1.02,3.34,.79,.16)
      g.b('reed',-2.37+u*1.7,.82,4.71,.21,.08,2.26)
      g.b('reed',-2.37,.82,4.71+u*1.02,3.36,.08,.19)
      prop(g,'cedarPail',-2.37+u*.85,.1,3.12,.73)
    }
    prop(g,'hinokiTub',-3.38,.1,.29,.66)
    prop(g,'bathStool',-3.02,.1,1.63,.76)
    g.b('ashlar',-1.14,.28,.27,.31,.56,3.97)
    g.b('ink',-1.14,.59,.27,.37,.11,4.07)
    for(let j=-1;j<=1;j++)prop(g,'cedarPail',-1.14,.65,.27+j*.94,.64)
    for(const u of sides)g.b('ink',0,.26,u*1.23,1.04,.52,.19)
    for(const u of [-1,0,1])g.b('cedar',u*.37,.57,0,.35,.13,3.01)
    for(let i=-1;i<=1;i++){
      for(const u of sides)g.b('reed',u*.22,.69,i*.66,.39,.13,.23)
      g.b(i?'wine':'jade',0,.78,i*.66,.76,.09,.084)
    }
    prop(g,'cedarPail',0,.63,1.21,.72)
  })
}

// 朝市 · 顺海风吊起鱼干。靠栈桥一侧是剖鱼台，向邮局的一侧是成品架。
function fishAuction(g){
  // 台下的洗鱼水汇进笠石，穿过港町挡墙。槽口错开下行梯和潮阶。
  g.b('wetLine',-8.65,.017,6.41,8.85,.033,.31)
  for(const s of sides)g.b('curb',-8.65,.035,6.41+s*.216,8.92,.082,.132)
  for(let i=0;i<6;i++){
    const x=-12.64+i*1.54
    for(let j=-2;j<=2;j++)g.b('castIron',x+j*.143,.065,6.41,.072,.077,.48)
  }
  for(const x of [-10.76,-6.1]){
    g.b('ashlar',x,-.484,7.29,1.21,1.14,.66)
    g.b('ink',x,-.469,7.64,.81,.87,.081)
    for(let i=-2;i<=2;i++)g.b('castIron',x+.144*i,-.482,7.69,.065,.914,.066)
    for(const s of sides)g.b('curb',x+s*.49,-.461,7.62,.19,1.062,.183)
    g.b('curb',x,.064,7.17,1.36,.16,1.25)
    g.b('lichen',x,-.94,7.67,.78,.116,.25)
  }
  frontage(g,'fish_lane/auction',-2.57,0,-.99,-.15,t=>{
    canopy(t,3.3,1.67,2.68,'silk')
    counter(t,2.96,.82)
    t.r('ropeHemp',[-1.49,2.47,-1.1],[1.49,2.47,-1.1],.028)
    for(let i=-3;i<=3;i++){
      const x=i*.37
      t.o(i%2?'jade':'ridge',x,1.91,-1.1,.121,.35,.071)
      t.b('sumi',x,2.31,-1.1,.19,.21,.047,0,0,.785)
      t.o('ink',x,1.69,-1.04,.027,.031,.019)
      t.o('rice',x,.94,-.32,.119,.072,.32)
      t.b('ridge',x,.95,-.52,.19,.033,.17,0,.78)
    }
    shopLight(t,1.38,2.69,.02,false)
  })
  neighbor(g,-2.85,0,-.12,0x286b85,2,'carry')
  frontage(g,'fish_lane/scale',-9.21,0,1.19,.26,t=>{
    t.b('ink',0,.29,0,1.87,.58,.84)
    prop(t,'judgeScales',0,.61,0,.88)
    prop(t,'cedarPail',1.26,0,.23,.95)
    banner(t,-1.34,0,'silk','coin')
  })
  frontage(g,'fish_lane/prep',-6.13,0,5.62,Math.PI+.13,t=>{
    t.b('cedar',0,.75,0,3.66,.16,1.31)
    for(const s of sides)t.b('ink',s*1.35,.37,0,.25,.74,1.1)
    prop(t,'cedarPail',-1.34,.83,-.18,.92)
    for(let i=-1;i<=1;i++)t.o('mirrored',.19,.88,i*.39,.77,.124,.16)
    banner(t,2,0,'jade')
  })
  neighbor(g,-7.76,0,5.01,0xcf6f42,0,'wait')
  neighbor(g,-5.44,0,4.51,0x91b786,1,'carry',-1)
}

// 远洋栈桥 · 门式吊架、绞盘、捆扎行李与验票檐。
function embark(g){
  // 跳板接至汽船本地 (-2, 2.425, -3.17) 的栏口。抬高舷端，横木防滑，绑缆过桩。
  const bowX=-17-2*Math.cos(.27)-3.17*Math.sin(.27),bowZ=19+2*Math.sin(.27)-3.17*Math.cos(.27)
  const x=-20.29,z=12.14,length=Math.hypot(bowX-x,bowZ-z),grade=.425/length
  frontage(g,'bollards/gangplank',x,0,z,Math.atan2(bowX-x,bowZ-z),t=>{
    t.b('cedar',0,.2125,length*.5,1.51,.117,length+.45,-Math.atan(grade))
    for(let i=0;i<10;i++){
      const v=length*i/9
      t.b('reed',0,.096+grade*v,v,1.4,.071,.096)
    }
    for(const s of sides){
      for(const v of [0,length*.5,length])t.c('ink',s*.71,.48+grade*v,v,.057,.078,1.18,8)
      for(const h of [.56,1.03])t.r('ropeHemp',[s*.71,h,0],[s*.71,h+.425,length],.041)
    }
  })
  neighbor(g,-20.79,0,11.22,0x478b86,2,'carry')
  // 检票口旁捆扎两摞印花茶包，抬杠朝外，坡道口的两侧留空。
  frontage(g,'ticket/tea',5.86,0,2.64,-.21,t=>{
    for(const s of sides)t.b('ink',s*.68,.093,0,.17,.19,1.33)
    for(let i=-2;i<=2;i++)t.b('cedar',i*.44,.21,0,.407,.11,1.27)
    for(const [j,h] of [[0,2],[1,3]])for(let i=0;i<h;i++){
      const x=j*.95-.48,y=.494+i*.456
      t.b(i===1?'jade':'mulberry',x,y,0,.91,.436,1.08)
      for(const s of sides)t.b('reed',x+s*.31,y,0,.061,.46,1.11)
      t.b('wine',x,y,0,.21,.463,1.119)
      t.b('rice',x,y,.569,.142,.142,.024,0,0,.785)
      if(j)for(const s of sides)t.b('reed',x+.46,y,s*.29,.031,.451,.067)
    }
    t.r('cedar',[-1.51,1.16,.04],[1.28,1.72,.04],.054)
  })
  neighbor(g,4.86,0,1.52,0x3a7297,2,'carry',-1)
  neighbor(g,6.48,0,1.66,0xad6841,0,'carry')
  frontage(g,'ticket/runner',-2.39,0,-1.89,-.12,t=>{
    for(const s of sides){
      t.b('ink',s*.79,.21,0,.21,.42,1.07)
      t.r('cedar',[s*.76,.73,-.36],[s*.86,1.92,-.36],.049)
    }
    t.b('cedar',0,.451,0,2.12,.095,1.12)
    for(let i=-2;i<=2;i++){
      t.o('reed',.381*i,.679,0,.186,.19,.49)
      for(const s of sides)t.t('wine',.381*i,.678,s*.21,.176,.033)
    }
    t.r('cedar',[-.86,1.63,-.36],[.86,1.63,-.36],.043)
    for(const x of [-.43,.34])t.t('ropeHemp',x,1.31,-.34,.32,.068)
  })
  neighbor(g,-1.06,0,-1.27,0x479884,0,'wait',-1)
  frontage(g,'ticket/porters',-1.42,0,3.44,Math.PI,t=>{
    for(const side of sides){
      const x=side*1.54
      t.b('ink',x,2.38,0,.26,4.76,.29)
      t.r('cedar',[x,3.31,0],[x*.43,4.57,0],.12)
      t.b('iron',x,.55,0,.35,1.11,.36)
    }
    t.b('cedar',0,4.63,0,4.67,.27,.37)
    t.t('iron',.5,4.46,.23,.34,.067)
    for(const x of [.19,.81])t.c('ropeHemp',x,3.1,.24,.028,.028,2.68)
    t.b('ink',.5,1.73,.24,1.38,.12,.19)
    for(const s of sides)t.r('ropeHemp',[.5+s*.52,1.71,.24],[.5+s*.81,.5,.24],.036)
    for(let i=0;i<2;i++)for(let j=0;j<3-i;j++){
      const x=(j-.5+i*.5)*.55
      t.b(i?'wine':'cedar',x,.34+i*.55,.23,.52,.53,.84)
      t.b('reed',x,.34+i*.55,.23,.081,.56,.87)
    }
    shopLight(t,-1.48,3.37,.38,false)
  })
  neighbor(g,-.81,0,2.42,0xbd7348,2,'carry')
  neighbor(g,.16,0,2.8,0x537884,0,'wait',-1)
  frontage(g,'ticket/booth',5.79,0,-.45,-.31,t=>{
    t.b('tramGreen',0,1.58,-1.27,3.13,3.16,1.62)
    t.b('screen',0,1.54,-.43,2.24,1.13,.06)
    for(let i=-2;i<=2;i++)t.b('ink',i*.56,1.54,-.34,.059,1.14,.12)
    t.k.add('hipRoof',{y:3.03,z:-1.04,w:4.02,d:3.02,h:1.21,mat:'yoimiBlackTile'})
    counter(t,2.56,.91,'tramGreen')
    prop(t,'writingSet',0,.96,-.22,.75)
    prop(t,'stationSign',1.58,0,.04,.88)
  })
  neighbor(g,5.2,0,.23,0xb85744,1,'wait')
}

function platform(g){
  // 桥接的遮雨棚只落柱于内圈和外圈路肩，环线接触网下不穿梁。
  frontage(g,'loop/bread',-11.67,0,1.94,half,t=>{
    canopy(t,2.43,1.49,2.89,'wine')
    counter(t,1.91,.85)
    for(let i=-2;i<=2;i++)for(const s of sides)t.o('reed',i*.33,.99,-.33+s*.19,.139,.12,.19)
    shopLight(t,.94,2.72,0,false)
  })
  neighbor(g,-10.88,0,2.17,0x7e5477,1,'carry')
  frontage(g,'wait/glass',-.3,-1.5,-.47,.03,t=>{
    for(const side of sides){
      for(const a of sides)t.c('tramGreen',side*2.29,2.01,a*1.34,.085,.13,4.02,10)
      t.b('tramGreen',0,4.02,side*1.32,5.23,.21,.24)
      t.b('rain',0,4.33,side*.83,5.66,.083,1.83,.28*side)
      for(let j=-4;j<=4;j++)t.b('ink',j*.68,4.42,side*.83,.08,.1,1.86,.28*side)
    }
    t.b('ink',0,3.74,1.37,1.87,.54,.1)
    t.b('mulberry',0,3.74,1.43,1.71,.42,.031)
    for(let i=-3;i<=3;i++)t.b('ink',i*.2,3.74,1.46,.074,.23,.023)
    prop(t,'stationSign',-1.83,0,.98)
    t.b('ink',-.63,.51,-.43,2.44,.12,.73)
    for(const s of sides)t.b('castIron',-.63+s,.26,-.43,.11,.51,.68)
  })
  neighbor(g,-1.49,-1.5,-.15,0x508689,0,'bowl')
  neighbor(g,.61,-1.5,.42,0x99496a,1,'wait',-1)
  neighbor(g,-9.5,0,1.89,0x3c5a88,2,'wait')
  frontage(g,'loop/return',-8.51,0,7.92,Math.PI-.09,t=>{
    t.b('tramGreen',0,1.16,0,2.97,1.21,.16)
    for(const s of sides)t.c('ink',s*1.38,1.09,0,.06,.087,2.18,8)
    t.b('ink',0,1.88,0,3.14,.11,.55)
    for(let i=-1;i<=1;i++)newsprint(t,i*.78,1.18,.12,1.12)
    t.b('cedar',0,.42,.47,2.91,.13,.6)
    for(const s of sides)t.b('ink',s*1.12,.21,.45,.15,.42,.56)
  })
}

function paperLights(g){
  // 北角茶窗独立落柱。茶屋让视后仍保留小窗、短帘和撑住瓦檐的立架。
  frontage(g,'tea/porch',-10.89,0,14.54,half,t=>{
    t.b('ink',0,1.54,0,2.43,3.08,.22)
    t.b('screen',0,1.62,.13,2.11,1.32,.078)
    for(let i=-5;i<=5;i++)t.b('cedar',i*.19,1.63,.19,.066,1.42,.063)
    t.b('cedar',0,.89,.32,2.33,.14,.77)
    prop(t,'sweets',-.41,.97,.37,.64)
    t.b('screen',0,1.98,-.159,2.24,1.71,.07)
    for(let i=-3;i<=3;i++)t.b('cedar',i*.31,1.99,-.216,.056,1.81,.075)
    t.b('ink',0,2.23,-.249,2.31,.068,.09)
    t.b('cedar',0,.49,-.42,2.31,.98,.84)
    t.b('wine',0,1.03,-.42,2.44,.119,.91)
    prop(t,'teaService',-.54,1.11,-.52,.73)
    prop(t,'sweets',.58,1.11,-.54,.77)
    for(const s of sides){
      t.b('cedar',s*1.19,1.51,.21,.17,3.05,.18)
      t.r('ink',[s*1.19,2.11,.21],[s*1.19,2.77,1.27],.085)
    }
    t.b('ridge',0,2.99,.64,2.97,.13,1.73,.21)
    for(let i=-6;i<=6;i++)t.b('sumi',i*.234,3.079,.64,.069,.071,1.75,.21)
    t.b('ink',0,2.77,1.48,3.03,.16,.14)
    t.at(0,0,1.44,()=>hem(t,2.21,2.77,4,'wine'))
  })
  g.b('ink',-13.85,.012,17,5.72,.064,7.35)
  for(let j=0;j<10;j++)g.b('cedar',-13.85,.047,13.71+j*.73,5.67,.05,.71)
  g.at(-12.73,.08,16.23,()=>{
    g.b('ink',0,.24,0,1.23,.44,2.98)
    g.b('reed',0,.46,0,1.21,.05,2.86)
    prop(g,'teaService',0,.51,.61,.81)
    prop(g,'sweets',0,.51,-.43,.88)
    for(const s of sides)g.b('wine',-.97,.081,s*.76,.71,.162,.74)
  })
  frontage(g,'tea/stretch',-7.39,0,14.23,.12,t=>{
    for(const s of sides)t.c('cedar',s*1.77,1.64,0,.071,.096,3.28,8)
    lanterns(t,[-1.77,3.17,0],[1.77,3.17,0],4,.73)
    counter(t,3.32,.68)
    for(let i=0;i<3;i++)prop(t,'foldingFrame',i-1,.733,-.27,.7+i*.12)
    shopLight(t,1.68,3.23,.24,false)
  })
  neighbor(g,-7.22,0,15.01,0xb5593e,2,'carry')
  neighbor(g,-8.38,0,15.23,0x567698,1,'wait')
  neighbor(g,-8.74,0,19.37,0x8475a5,0,'wait',-1)
}

// 木廊与町屋共用一张斜面。台座下沉吃坡，灯车、桌脚、排水板各取自己的标高。
function lanternGuild(g,y){
  const upper=(x,z)=>y('upper',x,z),deck=(x,z)=>y('gallery',x,z)
  // 高处装灯，临崖一侧的摊台以两道石级转向坡顶，正对面留给梯车和送灯人。
  frontage(g,'upper/workshop',10.66,upper(10.66,-8.47),-8.47,Math.PI,t=>{
    t.b('ashlar',0,.12,-.46,4.54,.4,1.78)
    t.b('cedar',0,.34,-.46,4.64,.14,1.81)
    for(let j=0;j<2;j++){
      const z=.61+j*.362
      t.b('ashlar',0,.091-j*.054,z,4.51+j*.21,.318-j*.106,.38)
      for(let i=-2;i<=2;i++)t.b('curb',i*(.91+j*.039),.242-j*.105,z,.89+j*.039,.069,.374)
    }
    t.at(0,.41,.22,()=>{
      canopy(t,4.49,1.55,2.97,'silk')
      t.at(0,0,-1.42,()=>dado(t,4.21,1.56))
      for(const x of [-1.98,1.98])t.b('cedar',x,1.61,-1.36,.15,3.22,.15)
      t.at(0,0,.04,()=>counter(t,3.91,.72,'wine'))
      t.r('reed',[-2.1,2.71,-.3],[2.1,2.71,-.3],.052)
      for(const [x,k] of [[-1.65,.86],[-.96,.69],[.98,.74]])hanging(t,x,2.69,-.32,true,k,false)
      prop(t,'paintedLamp',-.96,.772,-.31,.77)
      prop(t,'foldingFrame',-.18,.772,-.31,.72)
      prop(t,'brushPot',.51,.772,-.21,.93)
      prop(t,'writingSet',1.37,.772,-.3,.64)
      shopLight(t,1.77,2.79,-.13,false)
    })
  })
  frontage(g,'upper/ladder',8.64,upper(8.64,-12.12),-12.12,.21,t=>prop(t,'ladderCart',0,0,0,.92))
  neighbor(g,9.25,upper(9.25,-9.98),-9.98,0xb45232,2,'carry',-1)
  neighbor(g,10.37,upper(10.37,-10.29),-10.29,0x557d89,1,'wait')
  neighbor(g,7.16,upper(7.16,-11.24),-11.24,0x4a8382,0,'carry')
  // 町屋与扇铺前的出货踏板延伸至转角，中央是通往折梯的三块磨石。
  for(const [x,z,n] of [[10.96,-12.77,10],[4.81,-14.26,4]]){
    for(let i=0;i<n;i++){
      const a=x+(i-(n-1)*.5)*.78
      g.b('ink',a,upper(a,z)+.018,z,.778,.09,.48,.033)
      for(const side of sides)g.b('cedar',a,upper(a,z)+.065-side*.004,z+side*.115,.76,.039,.212,.033)
    }
  }
  for(const [x,z,w,d,a] of [[4.11,-9.14,1.62,1.97,.16],[5.48,-9.83,1.28,1.68,.64],[6.13,-11.14,1.26,1.41,.31]]){
    for(const side of sides){
      const u=x+side*w*.25*Math.cos(a),v=z-side*w*.25*Math.sin(a)
      g.b(side===1?'weatheredStone':'curb',u,upper(u,v)+.006,v,w*.5-.034,.057,d,.033,a)
    }
  }
  // 让出视线的町屋下保留缘侧与裁纸席。只在实体屋基内铺板，玄关正面无家具。
  for(const [x,z,w,depth,rows] of [[11,-13,8.4,6.5,11],[4.8,-14.5,3.15,3,5]]){
    for(let i=0;i<rows;i++){
      const b=z-(i+.5)*depth/rows
      g.b('cedar',x,upper(x,b)+.032,b,w,.093,depth/rows-.02,.033)
    }
    for(const s of sides)g.b('ink',x+s*(w-.18)*.5,upper(x,z-depth*.5)+.078,z-depth*.5,.18,.21,depth,.033)
  }
  g.at(10.81,upper(10.81,-14.57),-14.57,()=>{
    g.b('silk',0,.13,0,6.93,.113,2.35,.033)
    for(const x of [-2.2,0,2.2])g.b('reed',x,.187,0,2.1,.053,2.11,.033)
    g.b('ink',-.86,.36,.17,3.77,.43,1.21)
    g.b('wine',-.86,.59,.17,3.93,.082,1.34)
    prop(g,'writingSet',-.68,.64,.18,1.17,.08)
    prop(g,'brushPot',.36,.64,-.03,1.08)
    for(let i=0;i<5;i++)g.r(i===3?'wine':'mulberry',[-2.47+i*.25,.76,-.31],[-2.47+i*.25,.76,.62],.111)
    prop(g,'foldingFrame',2.66,.23,.37,.68)
    prop(g,'paintedLamp',1.81,.23,.24,.71)
    for(const x of [-1.53,-.19,1.68])g.b('wine',x,.25,-.78,.72,.13,.62,.033)
  })
  frontage(g,'upper/packing',4.14,upper(4.14,-13.99),-13.99,0,t=>{
    t.b('ink',0,.25,0,1.86,.48,.86)
    t.b('reed',0,.517,0,1.95,.099,.87)
    for(const [x,k] of [[-.63,.93],[.019,.74]])prop(t,'paintedLamp',x,.57,.03,k)
    for(let j=0;j<3;j++)t.r(j===1?'wine':'mulberry',[.33,.66,j*.21-.19],[.91,.66,j*.21-.19],.095)
  })
  // 廊角题灯，案沿顺着内侧栏杆，来客走外侧。两段高差分开取脚点。
  frontage(g,'gallery/brush',-16.53,deck(-16.53,-8.68),-8.68,-half,t=>{
    for(const s of sides){
      t.b('ink',s*1.32,.34,0,.17,.83,.72)
      t.b('cedar',s*1.56,1.22,-.32,.09,2.6,.09)
    }
    t.b('wine',0,.76,0,3.41,.15,.92)
    t.b('reed',0,.85,0,3.34,.041,.84)
    prop(t,'paintedLamp',-1.12,.88,.03,.86)
    prop(t,'writingSet',-.08,.88,0,.83,-.09)
    prop(t,'brushPot',.68,.88,0)
    t.r('cedar',[-1.66,2.43,-.32],[1.73,2.43,-.32],.06)
    for(const x of [-.9,-.52,0,.34])prop(t,'prohibition',x,2.42,-.29,.84)
    hanging(t,1.31,2.42,-.32,true,.81,false)
  })
  neighbor(g,-17.42,deck(-17.42,-8.78),-8.78,0xa44546,1,'carry')
  neighbor(g,-18.33,deck(-18.33,-7.58),-7.58,0x4b7896,0,'wait',-1)
  neighbor(g,-12.67,deck(-12.67,-12.86),-12.86,0xb7783c,2,'carry',-1)
}

function sizing(g){
  frontage(g,'paper/drying',-6.22,0,-1.67,-.39,t=>{
    t.b('ink',0,.31,0,1.77,.62,.67)
    for(let j=0;j<5;j++)prop(t,'borrowedUmbrella',j*.32-.66,.62,0,.54+j*.06)
    banner(t,.97,-.22,'jade')
    shopLight(t,.6,2.97,-.21)
  })
  neighbor(g,-7.16,0,-1.03,0xa9575b,1,'carry')
  frontage(g,'well/ribs',.94,1.8,-3.91,-.96,t=>{
    t.b('cedar',0,.71,0,3.01,.14,.93)
    for(const s of sides)t.b('ink',s*1.18,.34,0,.14,.69,.78)
    for(let i=0;i<3;i++)prop(t,'kasa',i*.93-.98,.78,0,.57+i*.13)
  })
  neighbor(g,-.59,1.8,-3.16,0x52988a,0,'wait')
}

function rehearsal(g){
  // 朱台前沿铺成扇面。扇骨从候客座外侧散开，脚下仍是原来的湿卵石路。
  g.at(11.73,0,6.47,()=>{
    for(let i=0;i<10;i++){
      const a=-1.51+i*.128
      g.at(0,0,0,()=>{
        g.b('curb',0,.013,-2.81,.337,.051,.52)
        g.b('sumi',0,.009,-3.33,.398,.051,.51)
        g.b(i%3?'ashlar':'port',0,.014,-3.86,.476,.055,.52)
        g.b('curb',0,.019,-4.28,.528,.066,.29)
      },-a)
    }
  })
  // 绸铺对面顺崖设展布栏，在栏脚铺一条排雨压石。
  frontage(g,'silk/dye',3.14,0,5.36,-.19,t=>{
    for(const s of sides){
      t.b('ink',s*1.54,.56,0,.17,1.49,.18)
      t.b('goldLeaf',s*1.54,1.33,0,.23,.084,.23)
    }
    t.b('vermilion',0,1.13,0,3.37,.108,.124)
    t.b('cedar',0,.35,0,3.27,.093,.115)
    for(const [i,m] of ['wine','petal','silk'].entries()){
      const x=.71*i-.6
      t.b(m,x,.76,-.085,.65,.86,.057,.054)
      t.b(m,x,1.19,0,.65,.064,.22)
      for(let j=0;j<3;j++)t.b('mulberry',x+.17*(j-1),.56,-.138,.089,.091,.024,0,0,.79)
    }
    for(let i=-2;i<=2;i++)t.b('ashlar',i*.69,.027,-.37,.665,.086,.68)
  })
  // 候客座朝向赤幕座。缎垫、团扇与茶盘顺着斜墙展开。
  frontage(g,'silk/waiting',10.68,0,2.93,-.49,t=>{
    for(const s of sides){
      t.b('ink',s*1.43,.221,0,.205,.45,.88)
      t.b('vermilion',s*1.58,.64,-.47,.101,1.28,.09)
      t.b('goldLeaf',s*1.58,1.29,-.47,.125,.063,.118)
    }
    t.b('cedar',0,.471,0,3.57,.134,1.08)
    t.b('wine',0,.572,.08,3.46,.084,1.03)
    for(const h of [.84,1.19])t.b('ink',0,h,-.47,3.25,.094,.1)
    for(let i=-5;i<=5;i++)t.b('vermilion',.257*i,1.02,-.47,.052,.36,.081)
    for(const x of [-1.21,-.29])t.b('silk',x,.657,0,.79,.081,.79)
    prop(t,'teaService',.97,.62,.03,.76)
    prop(t,'stageFan',1.46,.61,-.34,.66)
  })
  neighbor(g,10.23,.395,3.44,0xc4546f,1,'bowl',-1,.93)
  g.at(10.68,0,2.93,()=>{
    for(let i=-2;i<=2;i++){
      g.b('ashlar',i*.831,.02,.37,.799,.061,2.11)
      g.b('curb',i*.831,.048,1.17,.786,.056,.31)
    }
    g.b('silk',0,.061,0,3.87,.032,1.32)
  },-.49)
  frontage(g,'silk/music',5.01,0,-.95,-.53,t=>{
    t.b('ink',0,.22,0,3.89,.44,1.86)
    t.b('wine',0,.46,0,3.77,.05,1.88)
    for(const s of sides){
      t.b('vermilion',s*1.77,1.87,-.73,.12,3.74,.14)
      t.b('ink',s*1.77,3.62,0,.11,.14,2.77)
      prop(t,'stageFan',s*1.04,1.34,-.8,.77)
    }
    t.b('silk',0,1.93,-.91,3.46,3.11,.1)
    for(const s of sides){
      t.b('wine',s*1.46,1.95,.69,.54,3.02,.06,0,0,-s*.1)
      t.b('goldLeaf',s*1.49,1.74,.73,.57,.16,.055,0,0,-s*.1)
    }
    t.b('wine',0,3.67,0,4.26,.12,2.69,.087)
    t.b('ink',0,3.51,1.26,4.28,.18,.12)
    t.b('goldLeaf',0,3.34,1.25,2.17,.19,.13)
    prop(t,'shamisen',-.31,.49,.57,.87)
    shopLight(t,1.76,3.47,.66)
  })
  neighbor(g,5.02,.49,-.94,0xe96261,1,'carry',-1)
  neighbor(g,4.07,0,1.77,0x578fb1,0,'wait')
  neighbor(g,3.34,0,2.36,0xce864e,1,'wait')
  frontage(g,'silk/costume',8.58,0,5.91,Math.PI+.32,t=>{
    t.b('wine',0,.43,0,2.77,.84,.89)
    prop(t,'oldMirror',-.51,.85,0,.73)
    prop(t,'combStand',.61,.85,0,.72)
    banner(t,1.74,.15,'wine')
  })
}

// 山道三处分别售杖、奉纳山果、供养石佛。长梯和山门中心保持净空。
function walkingSticks(g){
  frontage(g,'foot/staffs',4.91,0,24.67,-.75,t=>{
    t.b('ink',0,.18,0,2.5,.36,1.27)
    t.k.add('hipRoof',{y:2.87,z:0,w:3.42,d:2.46,h:1.29,mat:'yoimiBlackTile'})
    for(const s of sides)t.b('vermilion',s*1.12,1.44,0,.16,2.88,.18)
    t.b('cedar',0,1.25,0,2.37,.11,.36)
    for(let i=-4;i<=4;i++){
      const x=i*.21,h=2.35+.16*Math.sin(i)
      t.r('reed',[x,.36,.42],[x-.17,h,-.09],.039)
      t.t('mirrored',x-.17,h,0,.101,.021)
      if(!(i%2))t.b('wine',x-.11,h-.31,.13,.11,.39,.031,.13)
    }
    shopLight(t,-1.12,2.68,.19)
  })
  neighbor(g,3.62,0,25.14,0x957fc3,1,'wait')
  neighbor(g,3.04,0,25.63,0xd87945,2,'carry',-1)
  frontage(g,'foot/slips',-5.13,0,27.11,Math.PI,t=>{
    t.b('ink',0,.41,0,2.92,.82,.86)
    prop(t,'writingSet',-.74,.83,0,.85)
    prop(t,'gohei',.81,.83,0,.82)
  })
}
function harvest(g){
  // 参道从桥口向正阶放宽。接缝绕开中线，中央灰白的磨面向两侧过渡到粗石。
  for(let j=0;j<8;j++){
    const z=8.51+j*.994,w=2.26-.086*j
    const joint=(j%2?.19:-.23)+.13*Math.sin(j*1.2)
    for(const s of sides){
      g.b('ashlar',s*(w-.31),-.013,z,.58,.056,.961)
      const width=w-.64-s*joint
      g.b((j+s)%3?'curb':'weatheredStone',joint+s*.5*width,-.011,z,width-.044,.057,.952)
    }
    if(j%3===0)for(const s of sides)g.b('mirrored',s*(w-.31),.017,z,.17,.018,.17,0,.785)
  }
  neighbor(g,-4.87,0,12.27,0xb25842,1,'carry',-1)
  neighbor(g,-3.24,0,12.72,0x54868a,2,'wait',-1)
  neighbor(g,.46,0,9.31,0x865d93,1,'wait')
  neighbor(g,2.38,0,13.98,0xb47d44,0,'carry',-1)
  frontage(g,'purification/fruit',4.74,0,10.24,-.69,t=>{
    banner(t,1.91,0,'wine')
    t.b('ink',0,.69,0,2.93,.14,1.28)
    for(const s of sides){
      t.b('vermilion',s*1.19,.33,0,.19,.66,.97)
      prop(t,'strawBundle',s*1.17,0,-1.06,.91)
    }
    for(let j=-1;j<=1;j++){
      t.c('reed',j*.93,.92,0,.43,.26,.31,9)
      for(let i=0;i<6;i++)t.o(j?'maple':'reed',j*.93+.25*Math.cos(i),1.12,.25*Math.sin(i),.14,.13,.14)
      t.o('vermilion',j*.93,1.26,0,.18,.17,.17)
    }
    shopLight(t,1.51,3.23,.13)
  })
  neighbor(g,3.76,0,9.41,0xc9483e,1,'carry')
  neighbor(g,3.14,0,10.42,0xd8bd89,2,'wait')
  frontage(g,'purification/bamboo',-7,0,6.37,.28,t=>{
    for(const side of sides)t.c('jade',side*1.44,1.37,0,.064,.081,2.74)
    prop(t,'sacredRope',0,2.68,0,.79)
    t.b('jade',0,2.73,0,3.37,.12,.13)
  })
  neighbor(g,-5.81,0,7.87,0x65958d,0,'wait')
  frontage(g,'purification/oath',-6.79,0,11.39,.44,t=>{
    t.b('cedar',0,.44,0,3.21,.88,.94)
    prop(t,'writingSet',.73,.89,0,.93)
    prop(t,'gohei',-.98,.89,0,.82)
    for(const side of sides){
      t.c('vermilion',side*1.69,1.62,-.63,.082,.116,3.24)
      t.r('cedar',[side*1.69,3.13,-1.18],[side*1.69,2.89,.69],.072)
      t.b('wine',side*1.11,2.47,-.67,.94,1.12,.075)
      t.t('goldLeaf',side*1.11,2.45,-.6,.21,.024)
    }
    t.b('ridge',0,3.06,-.27,4.19,.16,2.24,.13)
    t.b('vermilion',0,2.9,.81,4.21,.16,.16)
  })
}
function votives(g){
  frontage(g,'pass/candle',-4.32,0,2.94,-2.09,t=>{
    t.b('ashlar',0,.39,0,2.78,.78,.86)
    for(const s of sides){
      t.b('cedar',s*1.16,1.42,0,.12,2.84,.17)
      t.b('ridge',0,2.97,s*.51,3.28,.16,1.14,.42*s)
      prop(t,'incense',s*.82,.79,0,.59)
    }
    for(let j=-2;j<=2;j++){
      t.c('rice',j*.22,1.05,0,.066,.071,.54,8)
      t.o('candle',j*.22,1.43,0,.056,.138,.053)
    }
    prop(t,'mothScreen',0,.82,-.22,.88)
    shopLight(t,-1.11,2.73,.23,false)
  })
  neighbor(g,-5.56,0,3.05,0x7564ae,1,'wait')
  frontage(g,'pass/wicks',-10.53,0,.37,.12,t=>{
    t.b('cedar',0,.38,0,1.63,.76,.83)
    for(let i=-1;i<=1;i++)prop(t,'foldingFrame',i*.49,.76,0,.58)
  })
  neighbor(g,-10.12,0,1.26,0x798856,0,'carry')
}
