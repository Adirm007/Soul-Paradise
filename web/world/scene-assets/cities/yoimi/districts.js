import { buildModel, half, sides } from './materials.js'
import { prop, steam } from './props.js'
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
  g.b(sea?'sea':'lichen',0,-14,0,w+320,1.2,d+320)
  if(sea)g.b('sea',0,-2.07,hd+43,w+260,.72,86)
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

// 相邻踏面共边，每级另铺白色压顶与窄滴水唇，俯瞰能读到每一道踏鼻。
function flight(g,l,r,z0,z1,y0,y1,n) {
  const dz=(z1-z0)/n,dy=(y1-y0)/n
  for(let i=0;i<n;i++){
    const z=z0+dz*i,y=y0+dy*(i+1)
    slab(g,'rain',l,r,z,z+dz,y-.076)
    slab(g,'rice',l,r,z,z+dz*.8,y,y-.084)
    slab(g,'rain',l,r,z+.8*dz,z+dz,y-.006,y-.082)
    if(g.fine && r-l>3)for(const s of sides)g.b('rain',(l+r)/2+s*(r-l)*.31,y+.002,z+dz*.4,.025,.008,Math.abs(dz)*.8)
  }
}

function coping(g,l,r,z0,z1,y) {
  slab(g,'rain',l,r,z0,z1,y-.085)
  slab(g,'rice',l,r,z0,z1,y,y-.1)
  const z=z0+Math.sign(z1-z0)*.22
  g.b('rain',(l+r)/2,y+.004,z,r-l,.012,.042)
  if(g.lod) {
    const n=Math.ceil((r-l)/1.45)
    for(let j=1;j<n;j++)g.b('rain',l+(r-l)*j/n,y+.003,(z0+z1)/2,.027,.011,Math.abs(z1-z0))
  }
}

// 远景灯笼以薄木骨、朱纸与发光纸芯装配，沿用原有盒体批次。
function paperLamp(g,x,y,z,red,scale=1) {
  g.at(x,y,z,()=>{
    const {b}=g
    for(const a of [0,Math.PI/4])b(red?'lantern':'screen',0,-.49,0,.56,.77,.56,0,a)
    for(const s of sides) {
      b('ink',0,-.49+s*.412,0,.41,.095,.41)
      b('candle',0,-.49,s*.387,.125,.39,.038)
      b('candle',s*.387,-.49,0,.038,.39,.125)
    }
    if(g.fine)for(const h of [.21,.73])b('wine',0,-h,0,.579,.03,.579,0,Math.PI/4)
    b('goldLeaf',0,-.975,0,.096,.156,.096)
  },0,scale)
}

// 远处的石灯、木鸟居与栏杆同批。亮芯、石笠、笠木和岛木在俯瞰档也保留。
function terraceLamp(g,x,y,z,scale) {
  g.at(x,y,z,()=>{
    const {b}=g
    b('rain',0,.66,0,.31,1.32,.31)
    b('rice',0,.14,0,.92,.28,.92)
    b('rain',0,1.25,0,.85,.19,.85)
    b('candle',0,1.59,0,.57,.58,.57)
    for(const s of sides)b('rain',s*.29,1.58,0,.082,.61,.63)
    b('rain',0,1.93,0,1.34,.19,1.34)
    b('rice',0,2.07,0,.82,.13,.82)
    b('rain',0,2.25,0,.25,.31,.25)
  },0,scale)
}

function terraceGate(g) {
  const {b}=g
  for(const s of sides){
    b('rain',s*2,.24,0,.76,.48,.76)
    b('vermilion',s*2,2.46,0,.41,4.24,.41)
    b('ink',s*2,.69,0,.56,.47,.56)
    b('wine',s*2.97,4.71,0,1.24,.36,.63,0,0,s*.24)
    b('ink',s*3.01,4.93,0,1.31,.15,.74,0,0,s*.24)
  }
  b('vermilion',0,3.54,0,5.65,.28,.27)
  b('wine',0,4.58,0,4.88,.38,.64)
  b('ink',0,4.82,0,4.94,.16,.74)
  b('rice',0,4.03,0,.64,.88,.41)
  b('ink',0,4.03,0,.44,.64,.46)
}

function stonePair(g,x,y,z,scale=.74) {
  for(const s of sides)prop(g,'stoneLight',x*s,y,z,scale)
}

// 跨街索沿 z 轴，5.4 是流苏下端的净高。立柱在 ±5.3，有台地的一侧落到石冠内。
function strand(g,runs,x,clearance=5.4) {
  const end=5.3
  if(!sides.every(s=>clear(runs,x,s*end,.54,.54)))return
  const height=i=>clearance+1.07+(i-4)**2*.041
  for(const s of sides) {
    const z=s*end
    g.b('cedar',x,height(0)/2,z,.176,height(0),.176)
    for(const y of [1.12,height(0)-.17,height(0)])g.b('ink',x,y,z,.26,.13,.26)
    g.b('goldLeaf',x,height(0)+.12,z,.18,.15,.18)
  }
  for(let i=0;i<8;i++){
    const z=end*(i/4-1)
    g.r('ink',[x,height(i),z],[x,height(i+1),z+end/4],.031)
    if(i)paperLamp(g,x,height(i),z,i%2===1)
  }
  g.light([x,clearance+.16,0],0xffa354,2.15,9)
}

function northBank(g,runs,harbor,festive) {
  const {b,at}=g
  const start=(harbor||festive)?5.2:4.6,turn=harbor?6.91:6.18
  // 港町正对上坡巷，前三步到 0.65，后三步到 1.45。背面回阶接回原路面。
  if(harbor && clear(runs,0,-8.85,6.4,7.3)) {
    flight(g,-3.2,3.2,-5.2,-6.78,0,.65,3)
    coping(g,-3.2,3.2,-6.78,-7.02,.65)
    flight(g,-3.2,3.2,-7.02,-8.6,.65,1.45,3)
    coping(g,-3.2,3.2,-8.6,-9.62,1.45)
    flight(g,-3.2,3.2,-9.62,-12.5,1.45,0,6)
    at(0,1.45,-9.1,()=>torii(g),0,[1.35,.97,1])
    if(sides.every(s=>clear(runs,s*3.96,-8.98,1.21,1.21)))stonePair(g,3.96,1.45,-8.98,.86)
    g.light([0,3.3,-8.86],0xffb45f,2.7,8)
  }
  for(const s of sides) {
    // 第二层在正街两侧切到门楼基脚为止，内翼延长至巷尾。
    const left=s<0?-18:3.6,right=s<0?-3.6:18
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
        b('rice',s*3.4,v+.06,z,.41,.12,d)
      }
      if(s<0 && clear(runs,-3.98,-4.67,1.39,.46)) {
        b('cedar',-3.98,1.39,-4.67,.17,2.78,.18)
        for(const j of [0,1]) {
          b('cedar',-3.98,2.56-j*.51,-4.67,1.34,.43,.14)
          b('rice',-3.98,2.56-j*.51,-4.58,1.17,.31,.072)
          b('vermilion',-4.39+j*.82,2.56-j*.51,-4.527,.18,.18,.061,0,0,Math.PI/4)
          for(let k=-1;k<=1;k++)b('ink',-3.98+.17*k,2.56-j*.51,-4.52,.086,.15,.045)
        }
      }
    }
    if(festive && clear(runs,s*10.5,-7.33,2.28,.51))
      at(s*10.5,top,-7.34,()=>terraceGate(g),0,[.456,.69,.63])
  }
}

function southBank(g,cutouts,start,end,harbor) {
  for(const [l,r] of cutouts) {
    const turn=harbor?Math.min(start+1.44,end-.64):end
    const stairL=l+(r-l)*.32,stairR=l+(r-l)*.68
    for(const [a,bx] of [[l,stairL],[stairR,r]]) {
      coping(g,a,bx,start,turn,-.45)
      g.b('rain',(a+bx)/2,-.17,start,bx-a,.4,.29)
      g.b('rice',(a+bx)/2,.061,start,bx-a,.134,.35)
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
        g.b('cedar',x,-.32,turn+.53,.89,1.26,.83)
        for(const side of sides) {
          g.b('ink',x+side*.38,-.32,turn+.53,.083,1.31,.87)
          g.b('reed',x,-.32,turn+.53,.08,1.24,.87,0,0,side*.62)
        }
        if(g.lod)prop(g,'harborRope',x,-.45,start+.79,.79)
      }
    }
  }
}

function odenCart(g,x,z) {
  g.at(x,.14,z,()=>{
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
      paperLamp(g,s*1.02,2.74,-.61,s<0,.74)
    }
    for(let j=-2;j<=2;j++){
      b('silk',j*.31,2.5,-.73,.292,.56,.071,0,0,j*.036)
      b('rice',j*.31,2.49,-.78,.134,.134,.043,0,0,Math.PI/4)
    }
    b('mirrored',-.34,1.47,0,1.04,.23,.77)
    b('candle',-.34,1.59,0,.94,.04,.71)
    for(let j=-1;j<=1;j++) {
      b('reed',-.34+j*.28,1.69,0,.048,.076,.93,.16)
      b('rice',-.34+j*.28,1.68,0,.19,.17,.36)
    }
    if(g.fine)steam(g,-.26,1.72,.11)
    prop(g,'cedarPail',.71,1.37,0,.59)
  })
  g.light([x,2.08,z-.81],0xffa055,1.75,5.5)
}

// 路肩从排水沟起排。桥板、飞石采用薄贴面，不给道路增加实体围挡。
function shopShoulders(g,runs,harbor,festive) {
  const {b,lod}=g
  if(harbor) {
    for(let i=-4;i<=4;i++) {
      b('rice',0,.046,i*.679,4.53,.043,.48)
      for(const s of sides)b('rain',s*2.46,.046,i*.679,.28,.046,.48)
    }
    for(const s of sides)strand(g,runs,s*5.5)
  }
  if(festive)for(const s of sides)strand(g,runs,s*8)
  for(const s of sides) {
    const z=s*3.52
    for(const [l,r] of runs(-18,18,z-.39,z+.39)) {
      b('ink',(l+r)/2,.052,z,r-l,.042,.65)
      b('bath',(l+r)/2,.079,z,r-l,.018,.42)
      for(const a of sides)b('rain',(l+r)/2,.093,z+a*.31,r-l,.097,.166)
    }
    for(const x of [-16.96,-9.68,-4.04,4.04,9.68,16.96]) {
      if(!clear(runs,x,z,1.45,1.05))continue
      for(let i=-3;i<=3;i++)b('cedar',x+i*.201,.152,z,.18,.09,1.046)
    }
    // 槽盖与车轮接触处加横板，避免轮子落入明沟。
    if(harbor)b('cedar',0,.116,z,4.92,.081,1.13)
    if(!lod)continue
    const x=s*11.02
    if(clear(runs,x,4.29,1.31,.81)){
      if(festive)prop(g,'bonbori',x,.05,4.29,.78)
      else terraceLamp(g,x,.05,4.29,.68)
      g.light([x,1.34,4.31],0xffa661,1.04,4.2)
    }
    const bx=s*16.97
    if(clear(runs,bx,-4.25,1.24,1.16)){
      for(const a of [0,Math.PI/4])b('cedar',bx,.32,-4.25,.69,.61,.69,0,a)
      for(const y of [.21,.51])b('ink',bx,y,-4.25,.74,.08,.74,0,Math.PI/4)
      for(const a of sides){
        b('reed',bx+a*.11,1.41,-4.25,.076,1.87,.083,0,0,-a*.12)
        for(const i of [0,1,2])b('lichen',bx+a*(.24+.08*i),1.54+.24*i,-4.25,.48,.084,.17,0,0,a*(i%2?.39:-.24))
      }
      for(let j=-1;j<=1;j++)b('lichen',bx+j*.29,.74+.23*(1-Math.abs(j)),-4.25,.59,.44,.52,0,.26*j,j*.36)
    }
  }
  if(!festive)return
  const zCart=harbor?4.2:4.01
  if(clear(runs,-6.8,zCart,2.88,1.82)) {
    b('cedar',-6.8,.113,3.71,2.88,.09,1.26)
    odenCart(g,-6.8,zCart)
  }
  if(clear(runs,7.54,-4.2,3.16,1.67)) {
    b('cedar',7.54,.113,-3.71,3.18,.09,1.27)
    prop(g,'rickshaw',6.8,.1,-4.2,.85,half)
  }
  if(g.fine && clear(runs,-10.04,-4.46,3.4,1.45)) {
    b('cedar',-10.04,.113,-3.77,3.35,.09,1.22)
    prop(g,'rickshaw',-11,.097,-4.46,.76,half)
  }
  if(clear(runs,6.75,4.29,1.1,.58)) {
    b('cedar',6.75,1.12,4.29,.77,2.24,.2)
    b('rice',6.75,1.26,4.17,.56,1.72,.066)
    for(let i=0;i<3;i++)b('ink',6.75,.81+i*.44,4.11,.24,.23,.062,0,0,Math.PI/4)
    b('sumi',6.75,2.31,4.29,1.02,.17,.46)
  }
}

// 斜坡町屋独立小体量，朝向主街与朝向海岸的两面都有挑灯和暖窗。
// 以箱梁拼出入母屋下层四面斜檐与上层切妻，不在远景逐瓦复制近景大屋顶。
function hillsideHouse(g,x,base,z,w,upper,temple) {
  const {b,at}=g
  const h=upper?3.91:3.36
  const wood=temple?'vermilion':'cedar'
  at(x,base,z,()=>{
    b('rain',0,.28,0,w+.41,.63,5.93)
    b('rice',0,h/2+.28,0,w,h-.48,5.56)
    for(const s of sides) {
      b('cedar',0,.69,s*2.83,w+.29,.26,.21)
      b(wood,0,h-.29,s*2.83,w+.69,.34,.31)
      b('candle',0,2.02,s*2.814,w*.85,1.55,.141)
      b('cedar',0,2.08,s*2.93,w*.89,.114,.133)
      for(let i=-3;i<=3;i++){
        const xw=i*w*.14
        b(i%3?'cedar':wood,xw,2.02,s*2.944,i%3?.112:.231,i%3?1.69:h-.42,.18)
        if(i<3)b('screen',xw+w*.07,2.61,s*2.91,w*.121,.214,.082)
      }
      b(wood,s*w*.49,h/2,0,.22,h,5.83)
      b('cedar',s*w*.51,2.09,0,.13,1.91,3.36)
      b('candle',s*(w*.51+.08),2.1,0,.09,1.57,3.09)
      for(const a of sides) {
        b('cedar',s*(w*.51+.15),2.08,a*.56,.1,1.8,.12)
        b('cedar',a*w*.38,h-.38,s*3.17,.12,.12,1.02)
        paperLamp(g,a*w*.38,h-.42,s*3.49,a>0,.96)
      }
      // 浅色瓦口、反翘翼角和亮山墙分割两层黑瓦的投影。
      b('sumi',0,h+.19,s*2.37,w+1.26,.28,2.79,s*.29)
      b('rice',0,h-.16,s*3.68,w+1.25,.146,.18)
      b(wood,0,h-.31,s*3.68,w+1.32,.14,.17)
      b('rice',0,h+.54,s*.61,w*.81,1.13,1.32)
      b('sumi',0,h+1.08,s*.71,w*.93,.23,1.93,s*.58)
      b('ridge',0,h+.69,s*1.47,w*.96,.137,.21)
      b('sumi',s*w*.462,h+.16,0,1.63,.28,4.83,0,0,-s*.45)
      for(const a of sides) {
        b('ridge',a*w*.52,h+.12,s*3.59,1.53,.21,.64,0,0,a*.34)
        b(wood,a*w*.52,h-.06,s*3.64,1.44,.127,.36,0,0,a*.34)
      }
    }
    b('ridge',0,h+1.66,0,w*.95,.31,.42)
  })
  g.light([x,base+2.41,z+3.94],0xffab54,2.43,7.8)
}

function outerTerraces(g,w,hd,s,temple) {
  const upper=s<0,hw=w/2
  // x=±3.5 内只保留原过街地形，道路宽 6m。两段石阶向两侧分流。
  for(let tier=0;tier<2;tier++) {
    const y=upper?[1.5,3.3][tier]:[-1.6,-3.4][tier]
    const prev=tier?(upper?1.5:-1.6):0
    const edge=hd+tier*10.7,z0=s*edge,z1=s*(edge+4.45),z2=s*(edge+10.7)
    for(const side of sides) {
      const bounds=(a,b)=>side<0?[-b,-a]:[a,b]
      const [l,r]=bounds(7.02,hw)
      const [a,bx]=bounds(3.54,7.02)
      coping(g,l,r,z0,z1,y)
      slab(g,'rain',l,r,z1,z2,y)
      flight(g,a,bx,z0,z1,prev,y,tier?8:7)
      coping(g,a,bx,z1,z2,y)
      rail(g,l,r,z0+s*.42,y)
      if(tier===1)rail(g,a,bx,z2-s*.27,y)
      for(const v of [3.6,6.95]) {
        g.b('vermilion',side*v,(y+prev)/2+.81,(z0+z1)/2,.156,.161,Math.hypot(4.45,y-prev),-s*Math.atan2(y-prev,4.45))
        for(let j=0;j<5;j++)g.b('vermilion',side*v,prev+.42+(y-prev)*j/4,z0+(z1-z0)*j/4,.101,.92,.13)
      }
      // 成对石灯与小鸟居位于转台两侧，不把立柱压到真实连接道路上。
      g.at(side*5.28,y,z1+s*1.32,()=>terraceGate(g),0,[.72,.79,.77])
      for(const u of [4.04,6.61])terraceLamp(g,side*u,y,z1+s*.43,.61)
      for(let j=0;j<3;j++){
        const x=side*(13.66+j*12.16+(tier?1.17:0))
        if(upper&&tier===0&&j===1) {
          prop(g,'bamboo',x,y,z1+s*2.66,1.09)
          terraceLamp(g,x+2,y,z1,.92)
          continue
        }
        const floor=upper?(tier?3.8:1.5):(tier?-4.2:-2)
        const z=z1+s*2.91,width=8.65+(tier+j)%2*.88
        if(upper&&tier)g.b('rain',x,y+.25,z,width+.51,.5,6.01)
        hillsideHouse(g,x,floor,z,width,upper,temple&&upper&&j===0)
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
  islandBed(g,ctx,w,d,slots,!southDrop)
  if(!pier) {
    northBank(g,runs,harbor,festive)
    southBank(g,cutouts,start,Math.min(7.56,end),harbor)
    shopShoulders(g,runs,harbor,festive)
  }
  outerTerraces(g,w,d/2,-1,northTemple)
  if(southDrop)outerTerraces(g,w,d/2,1,false)
}


// 平路与纵向坡道的架空线均用外挑臂，电杆退出车道。车辆子挂点仍沿原坡轨运行。
function streetTrack(g,length,vertical=false) {
  const {b}=g
  const offset=vertical?4:3.49
  g.at(0,0,0,()=>{
    for(const s of sides){
      b('mirrored',0,.082,s*.83,length,.118,.132)
      for(const x of [-length*.46,length*.46]){
        b('ink',x,2.76,s*offset,.144,5.52,.145)
        b('ink',x,5.21,s*offset*.5,.123,.138,offset)
        g.r('ink',[x,4.1,s*offset],[x,5.21,s*(offset-1.6)],.064)
      }
    }
    b('mirrored',0,5.14,0,length,.066,.071)
    if(g.lod)for(let x=-length*.5+.44;x<length*.5;x+=.88)b('ink',x,.039,0,.16,.076,2.49)
  },vertical?half:0)
}

// 差异化日式铺装：可切换为石阶飞石(stepping)、花街朱廊(hanamachi)、红砖洋馆道(brick)或传统御影石参道(sando)。
function streetSurface(g,ctx,w,d,style='stepping') {
  const {b,at,lod,fine}=g
  const wet=ctx.weather?.kind==='rain'||ctx.weather==='rain'||ctx.weather?.wetness>0

  if(style==='sando') {
    // 山顶大社南北十字御影石参道与朱铜神纹坛。
    b('rice',0,.015,0,7.2,.03,d-2)
    // 中心坛在路缘处收角，南侧不跨入下阶槽。
    b('rain',0,.02,0,8.88,.03,8.88)
    b('rice',0,.028,0,8.62,.03,8.62)
    g.t('vermilion',0,.048,0,4.2,.14,half)
    g.t('goldLeaf',0,.052,0,3.2,.08,half)
    for(const s of sides) {
      b('rain',s*24,.014,0,32,.024,5.4)
      for(let i=0;i<6;i++) b('rice',s*(12+i*5.2),.028,0,2.2,.03,4.2)
    }
    return
  }

  if(style==='brick') {
    // 港町/红砖洋馆：红砖主道 + 白花岗岩方格人行缘 + 大正煤气路灯
    b('port',0,.012,0,w-2,.024,6.4)
    for(const s of sides) {
      b('rice',0,.028,s*3.4,w-2,.04,.46)
      if(lod) for(let x=-40;x<=40;x+=8) {
        if(Math.abs(x)<19)continue
        b('rain',x,.02,s*4.9,5.4,.024,1.9)
        if(wet) b('ripple',x+2,.034,s*2.2,.55,.02,1.1,0,.18*x)
      }
      for(const x of [-40,40]) {
        at(x,0,s*5.55,()=>prop(g,'gasLight',0,0,0,.92),s===1?Math.PI:0)
      }
    }
    for(const s of sides) g.light([18*s,2.6,5.2*s],0xffa85c,1.3,7)
    return
  }

  if(style==='hanamachi') {
    // 花街：暗朱漆板心道 + 两侧小石渠与朱桥踏板 + 暖光雪洞灯(bonbori)
    b('wine',0,.012,0,w-4,.024,4.8)
    for(const s of sides) {
      b('bath',0,.008,s*3.8,w-4,.016,1.15)
      b('rain',0,.022,s*4.48,w-4,.034,.28)
      for(const bx of [-34,-14,0,14,34]) {
        b('cedar',bx,.048,s*3.8,3.8,.07,1.55)
        b('vermilion',bx,.1,s*4.52,3.8,.08,.12)
      }
      for(const x of [-40,-24,24,40]) prop(g,'bonbori',x,0,s*5.45,.95)
    }
    for(const s of sides) g.light([16*s,2.3,5.1*s],0xff9558,1.35,7)
    return
  }

  // 默认和风石叠飞石道（stepping）：错落花岗岩青石板块 + 两侧木排水篦 + 挂纹灯笼
  for(let x=-w/2+4;x<=w/2-4;x+=3.8) {
    const shift=(Math.abs(Math.round(x))%2)?0.42:-0.42
    b(Math.round(x)%3?'rain':'rice',x,.016,shift,3.2,.028,2.5)
    if(fine && wet && Math.round(x)%2===0) b('ripple',x+1.1,.032,-shift*2.4,.5,.02,1.15,0,.22*x)
  }
  for(const s of sides) {
    for(const x of [-40,-24,24,40]) {
      at(x,0,s*5.45,()=>{
        b('cedar',0,1.61,0,.14,3.22,.14)
        b('ink',-.42,3.05,0,1.18,.12,.12)
        b('rain',0,.26,0,.44,.52,.44)
        paperLamp(g,-.82,3.05,0,true,.92)
      },s===1?Math.PI:0)
    }
  }
  for(const s of sides) g.light([18*s,2.5,5.2*s],0xffa258,1.22,6.5)
}

// 港湾海面、石砌防波堤、下水石阶与停泊大正蒸汽渡轮/木渔船（紧邻南缘，街景与俯瞰清晰可见）。
function harborEdge(g,w,hd,withPiers=false){
  const {b,c,t,at,lod}=g
  const z=hd-1.2
  b('sea',0,-1.85,z+16,w+40,.65,34)
  b('rain',0,-1.15,z,w+6,2.3,1.9)
  b('rice',0,-.08,z,w+6,.3,2.05)
  // 下水石阶（避开中央通路）
  for(const sx of [-24,24]) {
    for(let i=0;i<6;i++) b('rain',sx,-.2-i*.28,z+.9+i*.64,4.2,.32,.66)
  }
  for(let i=-5;i<=5;i++) {
    if(Math.abs(i)===0) continue
    prop(g,'harborRope',i*9,0,z-.35,.92)
    c('ink',i*9,-1.05,z+1.4,.28,.34,3.1,8)
    if(lod) t('ripple',i*9,-1.48,z+6+Math.sin(i*3)*1.8,1.05,.04,half)
  }
  // 停泊木壳渔船与蒸汽小轮
  for(const [bx,bz,byaw,steam] of [[-28,z+7.5,.1,true],[26,z+8.5,-.12,false]]) {
    at(bx,-1.55,bz,()=>{
      b('ink',0,.55,0,steam?11.5:8.4,1.3,steam?3.4:2.5)
      b('cedar',0,1.22,0,steam?10.6:7.8,.2,steam?3.1:2.2)
      b(steam?'port':'wine',steam?-2.2:-1.5,2.15,0,steam?3.8:2.4,1.65,steam?2.4:1.7)
      b('candle',steam?-2.2:-1.5,2.25,steam?1.24:.88,1.3,.7,.1)
      if(steam) {
        c('ink',-.4,3.8,0,.32,.38,2.2,8)
        b('vermilion',-.4,4.35,0,.72,.28,.72)
      }
      c('cedar',steam?2.6:1.8,3.6,0,.1,.14,4.8,6)
      prop(g,'crestLantern',steam?4.8:3.4,2.2,0,.78)
    },byaw)
  }
  if(withPiers) {
    for(const x of [-32,0,32]){
      b('ink',x,-.45,z+11,7,.64,22)
      for(let i=0;i<24;i++) b('cedar',x,-.09,z+.6+.9*i,7.2,.19,.86)
      for(const s of sides) for(let j=0;j<4;j++){
        c('ink',x+s*3.42,-.56,z+2+j*6,.29,.33,2.88)
        if(j) g.r('reed',[x+s*3.42,.66,z-4+j*6],[x+s*3.42,.66,z+2+j*6],.064)
      }
      prop(g,'buoy',x+5,-1.43,z+19)
    }
  }
}

function garden(g,x,z){
  prop(g,'bamboo',x,0,z)
  prop(g,'stoneLight',x-1.2,0,z+1,.92)
  for(let i=0;i<5;i++) g.o(i%2?'lichen':'rain',x+i*.68,.26,z+1.4*Math.sin(i),.68,.44,.65)
}

function valley(g,hd){
  // 三级跌水温泉溪谷与露天汤池
  const baseZ=-hd+1
  for(let j=0;j<3;j++){
    const x=30-j*30,y=-.51-j*.62
    g.b('rain',x,y-1,baseZ,30.16,1.72,12)
    g.b('bath',x,y,baseZ,30,.33,10.72)
    if(j<2) g.b('ripple',x-15,y-.32,baseZ,.22,1,9)
    for(let i=0;i<10;i++){
      const a=x-13+i*2.8
      for(const s of sides) g.o(i%4?'rain':'lichen',a,y+.37,baseZ+s*5.2,1.7,1+Math.sin(i)*.4,1.1)
    }
    if(g.lod) for(let i=-2;i<=2;i++) g.t('ripple',x+i*5,y+.17,baseZ+Math.cos(i),.84,.034,half)
  }
  for(const s of sides){
    const x=s*24
    g.b('cedar',x,-.24,baseZ+6.8,10.5,.48,8.5)
    prop(g,'hotSpring',x,0,baseZ+6.6,1.45)
    prop(g,'cedarPail',x+2.6,0,baseZ+9.2,1.2)
    prop(g,'stoneLight',x-3.2,0,baseZ+9.4)
  }
  for(let j=-4;j<=4;j++) g.c('rain',j*10,4.2,baseZ-11,5.2,7.2,11+4*Math.cos(j),7)
}

function terrace(g,ctx,stops,frame,deck) {
  const levels=ctx.stops??stops
  const level=ctx.at?.y ?? ctx.activeY ?? (ctx.floor??0)*3
  const top=levels[levels.length-1]+3.8
  for(const s of sides) {
    for(const a of sides){
      const x=s*3.88,z=a*3.32
      g.c(frame,x,top*.5,z,.112,.154,top,8)
      g.r('mirrored',[x*.92,level,z*.94],[x*.92,top,z*.94],.043)
      g.b(frame,s*11.38,(top-3.8)/2,z,.23,top-3.8,.26)
    }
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
      g.b('rice',x,1.84,-6.2,6,.18,.68)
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
      g.at(0,0,i*5.5,()=>torii(g,i%3===0),0,[2.28,1.32,1.26])
    }
    for(const x of [-24,24]) garden(g,x,-6.2)
  },
  'd.grand_shrine_peak'(g,ctx){
    const w=ctx.width??100,d=ctx.depth??44
    streetSurface(g,ctx,w,d,'sando')
    slopeTerraces(g,ctx,w,d,{northTemple:true})
    // 山顶大社南北双朱红鸟居 + 净手亭 + 绘马廊 + 石灯笼阵列
    g.at(0,0,17.2,()=>torii(g,true),0,[2.28,1.42,1.38])
    g.at(0,0,-16.8,()=>torii(g,true),0,[2.28,1.38,1.38])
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
