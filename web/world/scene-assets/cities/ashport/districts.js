import {studio,sides,slug,materials} from './materials.js'
import {prop} from './props.js'
import {swell} from './landmarks.js'

const {PI,sin,cos}=Math

export const dimensions={
  east_bridge:[108,48],
  bridge_west:[100,56],
  lighthouse_cliff:[96,48],
  cliff_stairs:[96,44],
  customs_row:[104,52],
  merchant_terrace:[96,44],
  dry_docks:[100,56],
  shipyard:[96,48],
  fish_market:[96,44],
  sailors_row:[104,52],
  warehouses:[96,44],
  breakwater:[100,56],
  bilge_slums:[96,48],
  parish_slope:[96,44],
  salvage_beach:[104,52]
}

// 停泊在码头边与港池里的渔船、货驳与小舢板。
function harborBoat(k,ctx,x,y,z,yaw,kind='trawler') {
  const {b,c,o,r,at,lod,model}=studio(k,ctx)
  const skiff=kind==='skiff',barge=kind==='barge'
  model(skiff?'street.rowboat':'street.fishingBoat',{
    x,y,z,yaw,scale:skiff?1.31:barge?[1.76,1.12,1.43]:1.34,
    remap:barge?{cedarWood:'darkWood',lacquer:'rust'}:{}
  },()=>at(x,y,z,()=>{
    if(kind==='skiff') {
      b('pitch',0,.36,0,5.6,.78,2.1)
      b('deck',0,.78,0,5.2,.14,1.9)
      b('pitch',3.1,.52,0,1.2,.68,1.2,0,PI/4)
      b('pitch',-3.1,.52,0,1.2,.68,1.2,0,PI/4)
      for(const u of sides) b('deck',u*1.1,.86,0,.36,.1,1.76)
      c('rivet',2.6,1.35,0,.05,.06,1.1,6)
      b('amber',2.6,1.95,0,.22,.28,.22)
      return
    }
    const len=barge?12.6:10.8,beam=barge?4.4:3.6
    // 焦油船壳、尖艏与铜铆干舷
    b('pitch',0,.72,0,len,1.65,beam)
    b('deck',0,1.62,0,len-.6,.22,beam-.25)
    b('pitch',len/2+.75,.95,0,2.2,1.5,beam*.62,0,PI/4)
    b(barge?'rusted':'signal',0,1.42,beam/2+.05,len,.24,.1)
    b(barge?'rusted':'signal',0,1.42,-beam/2-.05,len,.24,.1)
    for(const u of sides) b('deck',0,1.98,u*(beam/2-.1),len-.8,.52,.18)
    // 船楼与暖琥珀舷窗
    const cx=barge?-3.6:-2.4,cw=barge?3.4:3.8,ch=barge?1.9:2.2
    b(barge?'salt':'deck',cx,1.7+ch/2,0,cw,ch,beam*.72)
    b('shingle',cx,1.7+ch+.15,0,cw+.3,.24,beam*.78)
    for(const u of sides) {
      b('amber',cx,2.55,u*(beam*.36+.05),1.5,.75,.08)
      if(lod) o('brasswork',cx+1.1,2.55,u*(beam*.36+.08),.22,.04)
    }
    c('tar',cx-.6,1.7+ch+1.2,0,.26,.32,2.2,8)
    // 桅杆、帆桁与甲板渔获/货箱
    const mx=barge?2.4:1.6,mh=barge?7.2:8.6
    c('pitch',mx,1.7+mh/2,0,.12,.22,mh,8)
    b('deck',mx,1.7+mh*.72,0,.16,.16,beam*1.45)
    if(!barge) {
      b('sail',mx+.12,1.7+mh*.56,0,.14,mh*.44,beam*1.32,0,0,.08)
      b('signal',mx,1.7+mh-.35,.6,.08,.55,1.2)
    } else {
      for(let i=-1;i<=1;i++) b(i?'deck':'indigo',.2+i*1.35,2.28,0,1.1,1.05,2.2)
    }
    if(lod) {
      r('hemp',[mx,1.7+mh-.3,0],[len/2+1.2,1.8,0],.035)
      r('hemp',[mx,1.7+mh-.3,0],[cx,1.7+ch,0],.035)
      b('amber',len/2+1.1,2.25,0,.24,.32,.24)
    }
  },yaw))
}

// 岸边木构吊货机：立于码头前缘，吊臂探出海面正对停泊船只。
function harborCrane(k,ctx,x,z,yaw) {
  const {b,c,o,r,at,lod}=studio(k,ctx)
  at(x,0,z,()=>{
    b('cliff',0,.45,0,2.4,.9,2.4)
    c('rivet',0,1.12,0,1.1,1.15,.44,12)
    for(const u of sides) {
      r('pitch',[u*.85,1.2,-.7],[u*.45,5.8,0],.18)
      r('pitch',[u*.85,1.2,.7],[u*.45,5.8,0],.18)
    }
    k.add('winch',{y:1.34,z:-.44,scale:.65})
    r('deck',[0,2.4,.4],[0,8.2,6.4],.2)
    r('hemp',[0,5.8,0],[0,8.2,6.4],.05)
    r('hemp',[0,8.2,6.4],[0,4.6,6.4],.045)
    o('brasswork',0,8.2,6.4,.32,.07,0,PI/2)
    if(lod) {
      k.add('crates',{y:3.66,z:6.4,scale:.68})
      o('rivet',0,4.65,6.4,.22,.05)
    }
  },yaw)
  k.contact(x,0,z,3.2,3.2)
}

// 码头防波墙以 +Z 为临水面，转向后同样适用于两侧泊位。
function seawallStairs(k,ctx,x,z,yaw,waterY) {
  const {b,r,at}=studio(k,ctx)
  // 直接取可走图的每个 [a,b]，踏板高为 b.y。离线挂点预检没有投影数据，使用相同七级标尺。
  const flight=ctx.streetSteps?.find(f=>f.path[0].x===x && f.path[0].z===z)
  const points=flight?flight.path.map(p=>[Math.hypot(p.x-x,p.z-z),p.y]):
    [[0,0],...Array.from({length:7},(_,i)=>[.35+i*.58,waterY*(2*i+1)/14])]
  const width=flight?.width??3.6, foot=waterY-.62
  at(x,0,z,()=>{
    for(let i=1;i<points.length;i++){
      const [a]=points[i-1],[end,y]=points[i],sz=end-a
      b('night',0,(y+foot-.08)/2,a+sz/2,width,y-foot-.08,sz)
      for(let n=-1;n<=1;n++)
        b((i+n)%3?'cliff':'salt',n*width/3,y-.053,a+sz/2,width/3-.008,.106,sz-.004)
      b('salt',0,y-.03,a+.022,width,.06,.046)
      for(const u of sides) {
        const xx=u*(width/2+.2)
        b('night',xx,(y+foot)/2+.13,a+sz/2,.4,y-foot+.26,sz)
        b('cliff',xx,y+.26,a+sz/2,.42,.11,sz)
        if(i===1||i===points.length-1)b('rivet',xx,y+.58,a+sz/2,.09,.86,.09)
      }
    }
    const [end,y]=points.at(-1)
    for(const u of sides) {
      const xx=u*(width/2+.2)
      r('hemp',[xx,points[1][1]+.95,points[1][0]/2],[xx,y+.95,(points.at(-2)[0]+end)/2],.052)
    }
  },yaw)
}

function streetGap(ctx,x,z) {
  const road=ctx.roads?.find(r=>r.start.x===x&&r.start.z===z)
  return road?road.width/2+.85:0
}

function pierPost(k,ctx,x,z,waterY,top=.74) {
  const {c,model}=studio(k,ctx)
  const y=waterY-.6,h=top-y
  model('street.pierPost',{x,y,z,h},()=>{
    c('pitch',x,y+h/2,z,.24,.3,h,8)
    c('rusted',x,top-.13,z,.26,.26,.14,8)
  })
}

function reef(k,ctx,x,y,z,i) {
  const {c,model}=studio(k,ctx)
  const id=['nature.rock.l','nature.rock.m','nature.rock.s'][i%3]
  const h=[1.26,.55,.29][i%3]*(1+.28*sin(i*2.17))
  const base=y-.17-.28*h
  model(id,{x,y:base,z,h,yaw:i*2.37,remap:{stone:'basalt',granite:'basalt'}},
    ()=>c('night',x,base+h/2,z,.34*h,.95*h,h,6))
}

function quay(k,ctx,span,waterY,gap,openings) {
  const {b,r,lod,model}=studio(k,ctx)
  const count=Math.ceil(span/2), step=span*2/count
  let prev=null
  for(let j=0;j<count;j++) {
    const x=-span+(j+.5)*step
    const clear=Math.abs(x)<gap||openings.some(p=>Math.abs(p-x)<3.35)
    const h=.52-waterY
    model('arch.quayWall',{x,y:-h,z:clear?-.5:-.23,w:step,h},()=>{
      b('night',x,-h/2,-.27,step,h,.52)
      b('cliff',x,-.09,-.35,step,.18,.68)
    })
    // 不规则的水下岩台只略低于水线，随水深产生破碎白沫。
    const reach=.43+.28*sin(j*2.13)
    b('night',x,waterY-.42+.07*cos(j),.19,step,.48,reach*2)
    if(clear) {prev=null;continue}
    pierPost(k,ctx,x,.37,waterY,.67+.12*sin(j))
    if(lod && j%3===0)reef(k,ctx,x+.86,waterY,.86,j>>1)
    prop(k,ctx,'bollard',x,0,-.57,.94)
    if(prev!==null) {
      const mid=(prev+x)/2
      r('hemp',[prev,.71,-.57],[mid,.43,-.57],.045)
      r('hemp',[mid,.43,-.57],[x,.71,-.57],.045)
    }
    if(lod && j%3===1) prop(k,ctx,'coil',x+1,0,-.62,.67)
    if(lod && j%4===2) {
      prop(k,ctx,'lamp',x,.67+.12*sin(j),.37,.64)
    }
    prev=x
  }
}

function harborWaterEdge(k,ctx,{
  w,d,east=false,west=false,waterY=-2,
  roadGapSouth=false,roadGapEast=false,roadGapWest=false,
  stairsSouth=[],jettiesSouth=[],cranes=[],boats=[],slipChannel=false
}) {
  const {b,r,at,light,lod,model}=studio(k,ctx)
  // 港池绕过主体承台，避开干船坞单独的水面。不叠放透明几何。
  for(const u of sides) {
    swell(k,ctx,0,waterY,u*(d+31),2*w+124,62)
    swell(k,ctx,u*(w+31),waterY,0,62,2*d)
  }
  const southGap=Math.max(roadGapSouth?6:0,streetGap(ctx,0,d))
  at(0,0,d,()=>quay(k,ctx,w,waterY,southGap,[...stairsSouth,...jettiesSouth]))
  // 独立岸灯紧邻水线，近岸倒影不依赖街心灯的距离。
  for(const u of sides){
    const x=7.85*u
    if(stairsSouth.some(s=>Math.abs(s-x)<2.4))continue
    k.add('gasLamp',{x,z:d-1.05,lights:false})
    light('berth'+u,[x,2.46,d-1.05],0xffab63,1.19,8,.02,1.79,{pool:2.8,drop:2.46})
  }
  for(const x of stairsSouth) seawallStairs(k,ctx,x,d,0,waterY)
  for(const x of jettiesSouth) {
    b('pitch',x,-.26,d+4.25,3.26,.32,8.5)
    for(let j=0;j<20;j++) b(j%7?'deck':'pitch',x,-.066,d+.2125+j*.425,3.3,.132,.414)
    for(const u of sides) for(let j=0;j<=3;j++) {
      const z=d+.36+j*2.56
      pierPost(k,ctx,x+u*1.53,z,waterY)
      if(j<3)r('hemp',[x+u*1.53,.48,z],[x+u*1.53,.48,z+2.56],.037)
    }
    k.add('gasLamp',{x:x+1.53,y:.74,z:d+8.04,scale:.76,lights:false})
    light('jetty'+x,[x+1.53,2.61,d+8.04],0xffac5f,1.27,8,.03,1.4,{pool:2.62,drop:2.6})
    prop(k,ctx,'coil',x-.72,0,d+7.44,.82)
    k.add('crates',{x:x-.84,z:d+3,scale:.66,yaw:.12})
  }
  if(slipChannel)for(const u of sides) {
    const x=u*23,z=d-2.97
    b('night',x,.06,z,10,.24,2.4)
    b('bluewater',x,.55,z,9.61,.08,1.98)
    for(const v of sides) {
      b('cliff',x,.36,z+v*1.1,10,.72,.22)
      b('cliff',x+v*4.9,.36,z,.2,.72,2)
      b('deck',x+v*3,.78,z,1.28,.12,2.42)
    }
    prop(k,ctx,'buoy',x,.59,z,.42)
  }
  for(const [enabled,u,gap] of [[east,1,roadGapEast],[west,-1,roadGapWest]]) {
    if(!enabled) continue
    const opening=Math.max(gap?6:0,streetGap(ctx,u*w,0))
    at(u*w,0,0,()=>quay(k,ctx,d,waterY,opening,[-u*(d-11)]),u*PI/2)
    seawallStairs(k,ctx,u*w,d-11,u*PI/2,waterY)
  }
  for(const [x,z,yaw] of cranes)harborCrane(k,ctx,x,z,yaw)
  for(const [x,z,yaw,kind] of boats) {
    harborBoat(k,ctx,x,waterY,z,yaw,kind)
    if(!lod || z<d) continue
    const from=x-2.6*cos(yaw)
    if(stairsSouth.some(s=>Math.abs(from-s)<2.65))continue
    pierPost(k,ctx,from,d+1.02,waterY,.57)
    r('hemp',[from,.4,d+1.02],[x-1.45*cos(yaw),waterY+(kind==='skiff'?.35:1),z+1.45*sin(yaw)],.037)
  }
  // 护岸航标在水际形成独立暖光池，木柱从海床升起。
  for(const u of sides) {
    const x=u*(w-7.75),z=d+13.8
    pierPost(k,ctx,x,z,waterY,waterY+2.3)
    prop(k,ctx,'lamp',x,waterY+2.3,z,.91)
    light('buoy'+u,[x,waterY+2.8,z],0xffb96a,.83,6,.06,1.2,{pool:1.7,drop:2.8})
    for(let i=0;i<6;i++)reef(k,ctx,x+u*(1.7*i-3),waterY,z+2+sin(i*4),i)
    model('nature.reeds',{x:x+1.2,y:waterY-.3,z:z+1.8,scale:.69},()=>{
      for(let i=0;i<5;i++)r('kelp',[x+1,waterY-.33,z+1.7],[x+.84+.14*i,waterY+.5+.2*sin(i),z+1.9],.03)
    })
  }
}

function estuary(k,ctx,w,d) {
  const {b,c,r,light,lod}=studio(k,ctx)
  const airing=ctx.localHour!=null?ctx.localHour>=6&&ctx.localHour<18:!['cityNight','night'].includes(ctx.timeOfDay)
  // 桥体单独登记，街区托起东西两座实心石岸（|x| = 16..w），保证 ±26 与 ±42 建筑全部稳坐岸台。
  swell(k,ctx,0,-7.64,0,32,2*d)
  for(const v of sides) {
    swell(k,ctx,0,-7.64,v*(d+31),2*w+124,62)
    swell(k,ctx,v*(w+31),-7.64,0,62,2*d)
  }
  for(const u of sides) {
    const bankW=w-16,cx=u*(w+16)/2,m=u>0?'night':'salt'
    b(m,cx,-4.81,0,bankW,9.54,2*d)
    b(u>0?'tar':'stone',cx,-.041,0,bankW,.082,2*d)
    b(u>0?'night':'cliff',cx,-.063,0,bankW,.14,6.4)
    // 河口南侧延伸水面与木桩（西侧明海，东侧永夜黑水）
    if(lod) for(let x=19;x<w-2;x+=6) {
      c('pitch',u*x,-3.4,d+.7,.28,.36,8.8,8)
      if(u<0)reef(k,ctx,u*x,-7.64,d+1.4,Math.floor(x/6))
    }
    for(const v of sides) {
      // 桥台护壁与石栏
      b(m,u*16,-3.6,v*13.55,.64,7.21,20.96)
      for(let j=0;j<7;j++) {
        const z=v*(4.33+j*3.04)
        b(m,u*16,-3.92,z,1.33,9.09,1.05)
        b(u>0?'tar':'reef',u*16,.76,z,1.47,.29,1.31)
        if(j<6) r('rivet',[u*16,.63,z],[u*16,.63,z+v*3.04],.085)
      }
      if(u<0) {
        // 西岸明昼：晒被栏、鱼粥炉、晾晒帆布与暖灯（置于 -19..-21 与 -34 巷口，绝不遮挡 -26 门牌）
        if(airing) prop(k,ctx,'quilt',-19.5,0,v*5.6,1.38)
        prop(k,ctx,'kettle',-21.5,0,v*5.8,1.12)
        for(const lx of [-18,-34]) {
          k.add('gasLamp',{x:lx,z:v*5.8,scale:1.42,lights:false})
          light('west'+lx+'/'+v,[lx,3.49,v*5.8],0xffbb7a,1.04,7,.02,1,{drop:3.49,pool:2.6})
        }
        if(lod && airing) {
          r('hemp',[-18,5,v*5.8],[-34,5,v*5.8],.055)
          for(let j=0;j<5;j++) b(j%2?'sail':'indigo',-20.5-j*2.6,3.85-.24*sin(j*.7),v*5.8,1.9,2.1,.12,0,.1*cos(j))
        }
        prop(k,ctx,'bollard',-34,0,v*(d-1.4),.95)
      } else {
        // 东岸永夜：黑石引灯石墩与孤灯（置于 +19 与 +34，避开 +26 门牌）
        for(const ex of [19,34]) {
          b('tar',ex,1.26,v*5.5,1.35,2.52,1.25)
          prop(k,ctx,'lamp',ex,2.54,v*5.5,.9)
        }
        light('path'+v,[19,3.05,v*5.5],0xffbd8a,.65,4.2)
      }
    }
  }
  // 西岸河口下方停泊一艘明昼小艇
  harborBoat(k,ctx,-32,-7.64,d+6,.15,'skiff')
}

function wetMarket(k,ctx,x,z,goods,tent) {
  const {at,b,r,light,lod}=studio(k,ctx)
  const facing=z<0?1:-1
  const market=slug(ctx)==='d.fish_market'
  at(x,0,z,()=>{
    const remap={carpet:'parchment',velvet:{jade:'copperPatina',indigo:'slate',signal:'lacquer',sail:'parchment'}[tent]}
    k.add('marketStall',{scale:[1.12,1.06,1],remap,lights:false})
    if(market) {
      // 实模台面 z=-.6075…+.9035，前筐始于 .133，价签杆始于 .104。
      const top=(k.hasModel('street.marketStall.t2')?1.025:.96)*1.06
      const sizes={crab:.52,fish:[.48,.54,.425],salt:.4,chowder:.53,pearl:.38,conch:.47}
      for(const [i,name] of goods.entries()) {
        const slot=(i-1)*.99
        b('sail',slot,top+.022,-.26,.96,.044,.64)
        prop(k,ctx,name,slot,top+.044,-.26,sizes[name])
      }
      // 端盘横搭在台板两头，避开前筐两端 |x|≤1.484 和两盏檐灯。
      for(const u of sides) {
        const outer=u*facing===Math.sign(x)
        const fish=tent==='signal'?!outer:outer
        prop(k,ctx,fish?'silverCatch':'rockCrab',u*1.83,top,.035,1,u*PI/2)
        // 斜撑接回柜身，靠柜后的半边避开盐桶与酒桶。
        if(lod)r('pitch',[u*1.65,top-.36,-.385],[u*2.05,top-.06,-.385],.035)
      }
    } else {
      for(let j=0;j<3;j++)prop(k,ctx,goods[j],(j-1)*1.03,1.087,-.25,.48)
    }
    for(const u of sides) {
      prop(k,ctx,u===1?'salt':'cask',u*2.19,0,.43,.71)
      if(lod)prop(k,ctx,'lamp',u*1.46,1.48,.92,.54)
    }
    prop(k,ctx,'net',-1.21,.14,-.97,.84)
  },facing===1?0:PI)
  if(market) {
    // 外端檐灯照向端盘，内侧以低落差的暖反光提亮台面，按货台而非地面标定灯高。
    light('stall'+x+'/'+z,[x+1.46*Math.sign(x),1.82,z+.92*facing],0xffcd92,.83,4,.02,1.7,{kind:'paper',drop:1.1,pool:1.54})
    light('counter'+x+'/'+z,[x,2.23,z-.13*facing],0xffe4bf,1,3,0,1,{kind:'paper',drop:1.1,pool:1.35})
  } else {
    light('stall'+x+'/'+z,[x+1.46*facing,1.78,z+.92*facing],0xffbf7d,.73,5,.03,1.7,{kind:'paper',pool:1.54})
  }
  k.contact(x,0,z,4.54,2.29)
}

// 轴线和门前的通路保持净空。货组沿路肩排列，装卸车停在巷口。
function curbGoods(k,ctx,id,curb) {
  const {model,b,r,lod}=studio(k,ctx)
  const busy=['fish_market','shipyard','dry_docks','warehouses','bridge_west','customs_row','sailors_row'].includes(id)
  for(const u of sides) for(const side of sides) {
    const z=side*(curb-.56), yaw=side===1?PI:0
    const xs=busy?[10.5,17.45,28.98,37.1,41.23]:[10.5,28.98,37.1]
    for(const [j,n] of xs.entries()) {
      const x=u*n
      if(ctx.doors?.some(d=>Math.abs(d.at.x-x)<2.15 && Math.abs(d.at.z-z)<5))continue
      if(j===0 && busy && u===side) {
        model('street.cart',{x,z,scale:.78,yaw:yaw+.09*u},()=>k.add('crates',{x,z}))
        continue
      }
      if(!busy && j===1) {
        model('street.bench',{x,z,yaw},()=>b('deck',x,.23,z,2,.46,.61))
        continue
      }
      if((id==='sailors_row'&&side<0||id==='shipyard'&&side>0)&&n>40)continue
      const barrels=(j+u*side+(ctx.seed??0))%3===0
      k.add(barrels?'barrelStack':'crates',{x,z,yaw:yaw+.12*sin(n*u),scale:barrels?.72:.65})
      if(!lod)continue
      prop(k,ctx,'coil',x-.95*u,0,z,.54)
      prop(k,ctx,j%2?'buoy':'tarJar',x+.83*u,0,z+.29*side,.43)
      if(busy) {
        prop(k,ctx,'conch',x+.74*u,0,z-.28*side,.42)
        prop(k,ctx,'oiler',x-.56*u,0,z-.59*side,.33)
      }
    }
    if(id==='fish_market'||id==='bridge_west') {
      // 灯串横跨两根码头桅杆，导向左右两个交易区。
      const x=6.53*u
      r('pitch',[x,0,side*(curb+.5)],[x,4.12,side*(curb+.5)],.071)
      model('street.stringLights',{x,y:3.72,z:side*(curb+.5)/2,yaw:PI/2,w:curb+.5},
        ()=>r('hemp',[x,3.72,0],[x,3.72,side*(curb+.5)],.026))
    }
  }
  if(id==='fish_market'||id==='bridge_west')for(const u of sides) {
    const x=6.53*u
    r('hemp',[x,3.72,0],[x,4.05,0],.028)
    r('hemp',[x,4.05,0],[x,4.05,curb+.5],.029)
    r('hemp',[x,4.05,0],[x,4.05,-curb-.5],.029)
  }
}

// 陡峭海蚀崖面与湿石海景栏杆（崖顶灯塔、崖阶、海商坡、教区坡）。
function headland(k,ctx,x0,z,depthDir,count=9,step=4.2) {
  const {c,model,lod}=studio(k,ctx)
  for(let i=0;i<count;i++) {
    const x=x0+i*step
    for(let j=0;j<3;j++) {
      const height=4.7+.44*sin(i*2.37+j),y=-height-.12-j*3.89
      model((i+j)%3?'nature.cliff.1':'nature.cliff.2',{
        x:x+sin(j+i)*.48,y,z:z+depthDir*(.86-j*.4),h:height,d:5.6,w:step*1.69,
        yaw:(depthDir===1?0:PI)+.18*sin(i-j),
        remap:{sandstone:'basalt',weatheredStone:'granite'}
      },()=>c('night',x,y+height/2,z,2.4,3.6,height,6))
    }
    if(lod)reef(k,ctx,x,-11,z-depthDir*3.35,i)
  }
}

function cliffRim(k,ctx,{w,d,north=false,south=false,east=false,west=false,gapSouth=false,gapEast=false,gapWest=false}) {
  const {b,c,r,model,at}=studio(k,ctx)
  swell(k,ctx,0,-11,0,2*w+128,2*d+128)
  b('night',0,-9.68,0,2*w,9.5,2*d)
  for(const u of sides){
    const x=u*31.53
    model('nature.frame.fence',{x,y:0,z:6.58,scale:.75},()=>k.add('railing',{x,z:6.58,w:2.9,h:.84}))
  }
  if(north) {
    headland(k,ctx,-w+2,-d-4.5,1,Math.ceil(w/2.2),4.4)
    const opening=streetGap(ctx,0,-d)
    for(let x=-w+4;x<=w-4;x+=5) {
      if(opening&&Math.abs(x)<opening+2.5)continue
      b('salt',x,.32,-d+.4,4.9,.64,.55)
      c('rivet',x,.86,-d+.4,.06,.08,.75,6)
    }
    for(const u of sides)r('rivet',[u*opening,1.18,-d+.4],[u*(w-2),1.18,-d+.4],.05)
  }
  if(south) {
    const opening=Math.max(gapSouth?6:0,streetGap(ctx,0,d))
    for(const u of sides) headland(k,ctx,u<0?-w+2:7,d+4.5,-1,Math.ceil((w-8)/4.4),4.4)
    for(let x=-w+4;x<=w-4;x+=5) {
      if(opening&&Math.abs(x)<opening+2.45) continue
      b('salt',x,.32,d-.4,4.9,.64,.55)
      c('rivet',x,.86,d-.4,.06,.08,.75,6)
    }
    for(const u of sides) {
      const a=opening*u,e=u*(w-2)
      r('rivet',[a,1.18,d-.4],[e,1.18,d-.4],.05)
    }
  }
  for(const [enabled,sign,gap] of [[east,1,gapEast],[west,-1,gapWest]]) {
    if(!enabled) continue
    for(let z=-d+4;z<=d-4;z+=5) {
      if(Math.abs(z)<Math.max(gap?5.5:0,streetGap(ctx,sign*w,0)+2.5)) continue
      at(sign*(w+2.7),0,z,()=>headland(k,ctx,0,0,-1,1,5),sign*PI/2)
      b('salt',sign*(w-.4),.32,z,.55,.64,4.9)
      c('rivet',sign*(w-.4),.86,z,.06,.08,.75,6)
    }
  }
}

// 硬面用世界坐标采样。每排交替三种底图，让 4 m 外对应的是另一批石料。
function fishMarketPaving(k,ctx,w,d) {
  const {b,lod}=studio(k,ctx)
  const lengths=[1.7,2.3,2.9,3.1,3.7]
  const gaps=[3.1,5.3,4.7,3.7,5.1,4.3,3.3]
  let seed=317
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // 盐蚀石和玄武岩靠近湿石的灰蓝底色，亮边只留给路缘。灰缝下沉，板面齐平。
  const dye={salt:0x9baeba,night:0x889bae,cliff:0x8ea2b0,deck:0x93a2ac}
  function slab(m,x,end,z,far,turn=false,top=0) {
    const gap=.014+.012*roll(),dx=end-x-gap,dz=far-z-gap
    const [base,tint]=materials[m]
    k.box(base,(x+end)/2,top-.035,(z+far)/2,turn?dz:dx,.07,turn?dx:dz,0,turn?PI/2:0,0,dye[m]??tint)
  }
  b('night',0,-2.68,0,2*w,5.15,2*d)
  b('tar',0,-.09,0,2*w,.11,2*d)
  // 各排独立错缝。避免连续两个短料合计不足 4 m，零头收在街区外沿。
  function course(draw) {
    let prev=0
    for(let x=-w,i=0;x<w;i++) {
      let len=lengths[Math.floor(roll()*lengths.length)]
      if(prev===1.7 && len===1.7)len=2.9
      const end=w-x<=3.7?w:Math.min(w-.75,x+len)
      draw(x,end,i)
      prev=len
      x=end
    }
  }
  for(const u of sides) {
    const band=(m,x,end,z,far,turn,top)=>slab(m,x,end,u<0?-far:z,u<0?-z:far,turn,top)
    const stone=u<0?['cliff','night','quay']:['quay','salt','cliff']
    course((x,end,i)=>{
      const joint=.64+.47*roll()
      band(stone[i%3],x,end,0,joint)
      const patch=roll()<.18 && end-x>2.6
      const cut=patch?end-.48-.45*roll():end
      band(stone[(i+1)%3],x,cut,joint,1.72)
      // 车辙中的横向补板和短石嵌在原板位内。
      if(patch) {
        const mid=(cut+end)/2
        band('pitch',cut,mid,joint,1.72,true)
        band(i%2?'deck':'salt',mid,end,joint,1.72,true)
      }
    })
    // 沟宽随旧岸石参差，铁栅各自跨沟。保留路肩外沿和原有台高。
    course((x,end,i)=>{
      const joint=2.12+.62*roll(),drain=3.24+.14*roll(),half=.065+.05*roll()
      band(stone[(i+2)%3],x,end,1.72,joint)
      band(['quay','night','cliff'][i%3],x,end,joint,drain-half,true)
      band('tar',x,end,drain-half,drain+half,false,-.012)
      const cut=x+(end-x)*(.36+.29*roll())
      band(['cliff','salt','night'][i%3],x,cut,drain+half,3.91,true,.028)
      band(['salt','night','cliff'][i%3],cut,end,drain+half,3.91,false,.028)
    })
    if(lod)for(let x=-w+(u<0?1.8:3.2),i=u<0?0:3;x<w-.24;x+=gaps[i++%gaps.length]) {
      b('rivet',x,.01,u*3.31,.42,.044,.39)
      for(let j=-2;j<=2;j++)b('tar',x+j*.078,.034,u*3.31,.038,.008,.29)
    }
    // 两侧卸货木沿间杂墩石，远处接回原有栈面和南北通道。
    const planks=['pitch','deck','night']
    for(const [z,far] of [[3.91,5.92],[5.92,8]])course((x,end,i)=>{
      const joint=z+.72+.6*roll()
      band(planks[i%3],x,end,z,joint)
      band(planks[(i+1)%3],x,end,joint,far,true)
    })
    if(d>8) {
      band('pitch',-w,-3.3,8,d)
      band('pitch',3.3,w,8,d)
      band('quay',-3.3,3.3,8,d)
    }
  }
}

export function build(k,ctx) {
  const id=slug(ctx).slice(2)
  const [width,depth]=dimensions[id]
  const fullW=ctx.width??width,fullD=ctx.depth??depth
  const w=fullW/2,d=fullD/2
  if(id==='east_bridge') return estuary(k,ctx,w,d)

  const frontZ=fullD>=52?9:8
  const curb=frontZ-2.3
  const {b,c,r,light,lod,model}=studio(k,ctx)
  const item=(name,x,z,q=1,y=0)=>prop(k,ctx,name,x,y,z,q)
  const cliff=['lighthouse_cliff','cliff_stairs','merchant_terrace','parish_slope'].includes(id)
  const wharf=!cliff

  const poles=(xs,halfSpan,y=5.8)=>{
    for(const x of xs) {
      for(const u of sides) c('deck',x,y/2,u*halfSpan,.11,.17,y,8)
      const segs=lod>1?8:5
      for(let i=0;i<segs;i++) {
        const t0=i/segs,t1=(i+1)/segs
        const z0=-halfSpan+t0*2*halfSpan,z1=-halfSpan+t1*2*halfSpan
        const y0=y-.72*sin(PI*t0),y1=y-.72*sin(PI*t1)
        r('hemp',[x,y0,z0],[x,y1,z1],.042)
        b(i%2?'signal':'indigo',x,(y0+y1)/2-.42,(z0+z1)/2,.08,.74,Math.abs(z1-z0)*.62,0,.15*sin(i))
      }
    }
  }

  // 干船坞按 ctx.doors 实际坐标精确挖开一号坞与铁壳船栈桥水池，绝不在其他建筑底下留空。
  const excavate=id==='dry_docks'
  const wells=ctx.doors?.filter(a=>a.solid && ['mdl.ashport.drydock_one','mdl.ashport.pier_ironship'].includes(a.landmarkModel))
    .map(a=>[a.at.x,Math.sign(a.at.z),Math.abs(a.at.z)])??[[-14,-1,frontZ],[14,1,frontZ]]
  const pave=(x,z,sx,sz)=>{
    if(sx<=0||sz<=0) return
    b('night',x,-2.68,z,sx,5.15,sz)
    b(wharf?'pitch':'quay',x,-.077,z,sx,.154,sz)
  }
  if(excavate) {
    b('night',0,-6.64,0,2*w,1.12,2*d)
    for(const [x,u,start] of wells){
      const end=start+18
      if(d>end)pave(x,u*(end+d)/2,20,d-end)
    }
  }
  const market=id==='fish_market'
  if(market) fishMarketPaving(k,ctx,w,d)
  else if(!excavate) pave(0,0,w*2,d*2)
  else {
    pave(0,0,w*2,frontZ*2)
    for(const sign of sides) {
      const bandD=d-frontZ,bandZ=sign*(frontZ+bandD/2)
      let cursor=-w
      for(const [wx] of wells.filter(([,u])=>u===sign).sort(([a],[b])=>a-b)) {
        const left=Math.max(cursor,wx-10)
        pave((cursor+left)/2,bandZ,left-cursor,bandD)
        cursor=Math.max(cursor,wx+10)
      }
      pave((cursor+w)/2,bandZ,w-cursor,bandD)
    }
  }

  // 主街与南北通道铺装（移除旧版 u*(d+5) 海侧假盒子）。
  if(!market) {
    b('quay',0,-.062,0,6.6,.138,2*d)
    b(wharf?'quay':'cliff',0,-.05,0,w*2,.128,6.88)
  }
  curbGoods(k,ctx,id,curb)
  for(const u of sides) {
    if(!market)b('cliff',0,.01,u*3.65,2*w,.036,.52)
    // 灯柱和货架分置于路肩，给两侧门牌留出进深。
    const lampZ=frontZ-1.8
    for(const x of [-39,-20,-6,6,20,39]) {
      const z=u*lampZ
      k.add('gasLamp',{x,z,lights:false})
      light('quay'+x+'/'+u,[x,2.46,z],0xffb96b,1.13,7.8,.026,1.6,{drop:2.46,pool:2.94})
      if(lod) k.contact(x,0,z,1.25,1.25)
    }
  }
  if(lod && !market)for(const u of sides) {
    b('tar',0,.02,u*3.32,2*w,.022,.19)
    for(let x=-w+2;x<w;x+=4) {
      b('rivet',x,.031,u*3.31,.3,.036,.18)
      if(wharf)for(let j=-2;j<=2;j++)b('tar',x+j*.061,.052,u*3.31,.027,.013,.14)
    }
  }

  const scenes={
    bridge_west() {
      const westJetty=-37
      // 桥西头入口区：南侧与东侧直接临海港池、木栈桩、下水石阶、吊货机、渔船与货驳！
      harborWaterEdge(k,ctx,{
        w,d,east:true,waterY:-2,
        roadGapSouth:true,roadGapEast:true,slipChannel:true,
        stairsSouth:[-12,12],
        jettiesSouth:[westJetty,37],
        cranes:[[-31,d-2.5,0],[30,d-2.5,0],[w-2.6,-15,PI/2]],
        boats:[
          [-24,d+6.2,.08,'trawler'],
          [24,d+6.8,-.06,'barge'],
          [w+6.2,15,PI/2-.06,'trawler'],
          [w+5.4,-16,PI/2+.1,'skiff']
        ]
      })
      // 西栈桥首根外侧系缆桩托防风灯，光心略偏岸侧，避开灯罩与桩帽。
      const postX=westJetty-1.53, postZ=d+.36
      prop(k,ctx,'lamp',postX,.74,postZ,.78)
      light('westMooring',[postX-.26,1.16,postZ-.12],0xffba78,1.22,5.8,.018,1.4,{drop:1.16,pool:2.25})
      poles([-28,-10,10,28],frontZ-.55,5.9)
      for(const u of sides) {
        wetMarket(k,ctx,u*24,curb,['chowder','kettle','fish'],'sail')
        wetMarket(k,ctx,u*44,-curb,['crab','fish','salt'],'indigo')
        item('quilt',u*24,-curb,1.28)
        item('coil',u*8.5,curb,1.15)
        item('cask',u*44,curb,1.05)
      }

    },
    lighthouse_cliff() {
      cliffRim(k,ctx,{w,d,north:true,south:true,west:true,gapSouth:true})
      // 崖顶黄铜罗盘星象坪
      for(let i=-4;i<=4;i++) b('brasswork',i*3.4,.025,0,.09,.04,.55,0,i*.12)
      for(const u of sides) {
        item('scope',u*24,curb,1.25)
        item('flag',u*44,curb,1.6)
        item('oiler',u*24,-curb,1.25)
        item('cask',u*44,-curb,1.05)
      }
    },
    cliff_stairs() {
      cliffRim(k,ctx,{w,d,north:true,south:true,gapSouth:true})
      // 湿石盘旋崖阶下行至港口中层
      for(const u of sides) {
        model('arch.stepRun.stone',{x:u*24,y:-3.8,z:d+2.2,w:3.6,h:3.8,d:20,yaw:-u*PI/2},()=>{
          for(let j=0;j<10;j++)b('salt',u*(15+j*2),-.36-j*.38,d+2.2,2,.72,3.6)
        })
        for(let j=0;j<10;j+=2)c('rivet',u*(15+j*2),.34-j*.38,d+.6,.05,.06,.92,6)
        r('hemp',[u*15,.82,d+.6],[u*33,-2.9,d+.6],.075)
        item('coil',u*24,curb,1.15)
        item('kettle',u*24,-curb,1.05)
        item('buoyRack',u*44,curb,1.05)
      }
    },
    customs_row() {
      harborWaterEdge(k,ctx,{
        w,d,waterY:-2.2,roadGapSouth:true,
        stairsSouth:[-12,12],jettiesSouth:[38],
        cranes:[[-32,d-2.4,0]],
        boats:[[-24,d+6.8,.05,'barge'],[28,d+6.5,-.08,'trawler']]
      })
      poles([-28,-10,10,28],frontZ-.55,5.9)
      for(const u of sides) {
        item('scale',u*24,curb,1.32)
        item('odds',u*24,-curb,1.3)
        item('seachest',u*44,curb,1.08)
        item('customsPress',u*8.5,-curb,1.05)
      }
    },
    merchant_terrace() {
      cliffRim(k,ctx,{w,d,south:true,west:true,gapSouth:true})
      poles([-28,28],frontZ-.55,5.8)
      for(const u of sides) {
        for(const px of [24,44]) {
          c('reef',u*px,.85,-curb,.5,.76,1.7,8)
          item(px===24?'compass':'conch',u*px,-curb,1.12,1.72)
        }
        item('scope',u*24,curb,1.2)
        item('seachest',u*44,curb,1.05)
      }
    },
    dry_docks() {
      harborWaterEdge(k,ctx,{
        w,d,waterY:-2,roadGapSouth:true,
        stairsSouth:[-34,34],
        cranes:[[-39,d-2.6,0],[39,d-2.6,0]],
        boats:[[-28,d+7.4,.04,'barge'],[30,d+7,-.05,'trawler']]
      })
      for(const u of sides) {
        item('capstan',u*24,curb,1.22)
        item('coil',u*26.5,curb,1.35)
        item('anchor',u*44,curb,1.15)
        item('chain',u*44,-curb,1.2)
        b('rivet',u*26,.042,u*4.6,34,.08,.18)
      }
    },
    shipyard() {
      harborWaterEdge(k,ctx,{
        w,d,west:true,waterY:-2,roadGapSouth:true,
        stairsSouth:[-12,12],
        cranes:[[-24,d-1.6,0],[24,d-1.6,0]],
        boats:[[-24,d+7.2,.08,'barge'],[26,d+6.8,-.06,'trawler'],[-w-6.2,-8,-PI/2,'barge']]
      })
      // 倾斜滑道龙骨轨伸入南侧船坞水下
      for(const sx of [-18,18]) for(const u of sides)
        r('rusted',[sx+u*1.4,.12,d-2],[sx+u*1.4,-2.1,d+8.5],.16)
      for(const u of sides) {
        const x=u*44
        for(const v of sides) r('rivet',[x+v*2.6,.1,curb],[x+v*1.5,5.8,curb],.2)
        b('rusted',x,5.8,curb,6.4,.58,.48)
        item('capstan',u*24,curb,1.12)
        k.add('boiler',{x:u*44,z:-curb,scale:1.12,lights:false})
        light('kiln'+u,[u*44,.95,-curb+1.18],0xff8242,.8,5,.07,2.3,{kind:'fire',pool:1.8})
      }

    },
    fish_market() {
      harborWaterEdge(k,ctx,{
        w,d,waterY:-2,roadGapSouth:true,
        stairsSouth:[-12,12],jettiesSouth:[-34,34],
        cranes:[[-24,d-1.4,0],[45,d-1.8,0]],
        boats:[[-22,d+6,.1,'trawler'],[22,d+6.4,-.09,'trawler'],[41,d+6.2,.04,'skiff']]
      })
      for(const u of sides) {
        wetMarket(k,ctx,u*24,-curb,['crab','fish','salt'],'signal')
        wetMarket(k,ctx,u*44,-curb,['pearl','conch','fish'],'indigo')
        wetMarket(k,ctx,u*24,curb,['chowder','pearl','conch'],'jade')
        item('buoyRack',u*44,curb,1.25)
        item('net',u*8.5,curb,1.45)
      }
    },
    sailors_row() {
      harborWaterEdge(k,ctx,{
        w,d,east:true,waterY:-2,roadGapSouth:true,
        stairsSouth:[-12,12],jettiesSouth:[38],
        cranes:[[32,d-2.4,0]],
        boats:[[-26,d+6.4,.07,'trawler'],[26,d+6.6,-.05,'barge'],[w+6,10,PI/2,'skiff']]
      })
      poles([-28,-10,10,28],frontZ-.55,5.9)
      for(const u of sides) {
        item('anchor',u*24,-curb,1.32)
        for(let i=0;i<3;i++) item('cask',u*(41+i*1.3),-curb,1)
        item('drum',u*24,curb,1.32)
        item('concertina',u*8.5,curb,1.08)
        item('cask',u*44,curb,1.05)
      }
    },
    warehouses() {
      harborWaterEdge(k,ctx,{
        w,d,east:true,waterY:-2,
        stairsSouth:[-4,4],jettiesSouth:[-34,34],
        cranes:[[-24,d-1.4,0],[24,d-1.4,0],[w-2.4,0,PI/2]],
        boats:[[-18,d+6.8,.03,'barge'],[20,d+7,-.04,'barge'],[w+6.4,-8,PI/2,'trawler']]
      })
      for(const u of sides) {
        for(const x of [24,44]) {
          k.add('crates',{x:u*x,z:-curb,scale:1.05,seed:57+x})
          item(x===24?'seachest':'coil',u*x,curb,1.08)
        }
        item('cask',u*8.5,-curb,1)
      }
    },
    breakwater() {
      // 黑堤直插永夜黑海：南侧与东西两翼黑礁白浪 + 守潮浮标与走私小艇
      harborWaterEdge(k,ctx,{
        w,d,east:true,west:true,waterY:-2,
        roadGapEast:true,roadGapWest:true,
        stairsSouth:[0,-28],
        boats:[[-18,d+6.5,.12,'skiff'],[24,d+7.2,-.08,'trawler']]
      })
      for(const u of sides) {
        for(let j=0;j<7;j++) {
          const z=-d+4+j*7.6
          if(Math.abs(z)<5) continue
          c('cliff',u*(w+1.4),-1.6,z,1.7,2.5,4.4,6)
          item(j%2?'buoy':'bollard',u*(w-1.4),z,1.25)
          if(lod)reef(k,ctx,u*(w+2.8),-2,z,j)
        }
        item('anchor',u*24,curb,1.2)
        item('buoy',u*44,-curb,1.25)
      }
    },
    bilge_slums() {
      harborWaterEdge(k,ctx,{
        w,d,waterY:-2,
        stairsSouth:[-18,18],
        boats:[[-22,d+5.6,.18,'skiff'],[20,d+6,-.12,'skiff']]
      })
      for(const u of sides) {
        for(const px of [24,44]) {
          b('pitch',u*px,1.8,curb,.28,3.6,.28)
          b('tar',u*px,3.6,curb,3.8,.26,2.8,.14,0,.06*u)
          item(px===24?'deadKnot':'net',u*px,curb-.35,1.25)
        }
        item('tarJar',u*24,-curb,1.18)
        item('cask',u*44,-curb,1.2)
        item('tarJar',u*8.5,curb,1.05)
      }
    },
    parish_slope() {
      cliffRim(k,ctx,{w,d,north:true,east:true,south:true,gapSouth:true})
      for(const u of sides) {
        item('shrine',u*24,curb,1.45)
        for(const bx of [24,44]) {
          c('salt',u*bx,2,-curb,.24,.38,4,8)
          item('bell',u*bx,-curb,.68,4.02)
        }
        item('shrine',u*44,curb,1.28)
      }
    },
    salvage_beach() {
      // 退潮搁浅残片海滩：浅水白浪、搁浅破船肋骨、漂流残木与打捞吊机
      harborWaterEdge(k,ctx,{
        w,d,west:true,waterY:-1.4,
        stairsSouth:[20],
        cranes:[[30,d-2.4,0]],
        boats:[[-24,d+5.8,.24,'barge'],[-w-5.8,12,-PI/2+.2,'skiff']]
      })
      for(const u of sides) {
        item('relic',u*24,curb,1.12)
        item('divingBell',u*24,-curb,1.18)
        item('seachest',u*44,curb,1.08)
        item('buoyRack',u*44,-curb,1.12)
        // 滩头漂流船肋与碎木
        for(let j=0;j<4;j++) {
          const rx=-w+6+j*4.2,rz=u*(d-2.8)
          b('pitch',rx,.28,rz,2.4,.28,.36,0,sin(j*1.7))
          item(['coil','conch','buoy','seachest'][j],rx+1.1,rz,.66,.32)
        }
      }
    }
  }

  scenes[id]()
}
