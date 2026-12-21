import { buildModel, half, sides } from './materials.js'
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
      hanging(g,s*1.02,2.74,-.61,s<0,.74)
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
    if(g.fine)steam(g,-.26,1.72,.11,.27)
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
export function build(k,ctx){return buildModel(models,k,ctx)}
