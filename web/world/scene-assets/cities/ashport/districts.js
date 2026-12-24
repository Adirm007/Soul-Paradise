import {studio,sides,slug,materials} from './materials.js'
import {prop,dockHand} from './props.js'
import {swell,hull,tideArch} from './landmarks.js'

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

// 顺着海湾勾画远岸。第三项为相对潮位的脊高，负数让出水道，末项为下一段岸上的设施。
const headlands={
  east_bridge:[[-51,-8,4],[-43,-29,8,'roof'],[-20,-24,3,'jetty'],[-7,-21,-2],[12,-31,1],[38,-27,8,'roof'],[51,1,12],[48,19,5,'jetty'],[25,22,1],[14,30,-3],[-4,39,-1],[-28,26,2,'roof'],[-47,21,7]],
  bridge_west:[[-52,-19,6,'roof'],[-28,-34,11],[-4,-38,4],[16,-27,5,'roof'],[38,-31,9],[48,-5,2],[40,19,1,'jetty'],[17,32,-1],[-8,44,-2],[-37,29,3,'roof'],[-44,12,6]],
  lighthouse_cliff:[[-38,-18,32],[-25,-35,35,'roof'],[2,-44,28],[28,-36,19],[39,-20,24,'roof'],[42,8,12],[32,25,4,'jetty'],[13,38,1],[-7,56,-4],[-38,43,6,'roof'],[-32,18,17],[-44,1,27]],
  cliff_stairs:[[-33,-21,23],[-19,-34,29,'roof'],[1,-41,32],[25,-32,29],[36,-13,21,'roof'],[31,7,10],[43,21,5,'jetty'],[19,26,2],[-2,42,-1],[-28,35,8,'roof'],[-39,8,12]],
  customs_row:[[-48,-4,4,'roof'],[-45,-27,12],[-17,-37,8,'roof'],[13,-36,6],[42,-22,10,'roof'],[49,0,3],[41,19,4,'jetty'],[21,25,1],[6,42,-2],[-24,33,2,'roof'],[-40,18,7]],
  merchant_terrace:[[-46,-17,12,'roof'],[-24,-39,20],[1,-36,19,'roof'],[32,-29,13],[47,-13,7,'roof'],[43,15,4],[24,20,1,'jetty'],[9,37,2],[-15,31,6,'roof'],[-35,28,13],[-45,9,16]],
  dry_docks:[[-44,-16,4],[-29,-43,6,'roof'],[6,-44,9],[29,-32,6,'roof'],[44,-10,4],[41,12,2,'jetty'],[37,29,1],[6,38,-3],[-25,42,-1],[-30,23,2,'roof'],[-45,9,5]],
  shipyard:[[-45,-5,2,'jetty'],[-39,-33,4],[-8,-46,9,'roof'],[23,-47,10],[38,-24,4,'roof'],[45,-4,3],[34,18,2],[21,30,-1],[-7,42,-3],[-29,34,1,'jetty'],[-39,18,2]],
  fish_market:[[-41,-2,2,'roof'],[-37,-26,7],[-20,-36,4,'roof'],[7,-32,7],[29,-38,6,'roof'],[43,-9,3],[35,10,1,'jetty'],[23,28,2],[1,40,-1],[-24,35,1,'jetty'],[-43,21,3]],
  sailors_row:[[-44,-5,3],[-29,-31,5,'roof'],[4,-26,7],[24,-33,9],[44,-18,5,'roof'],[39,5,3],[43,24,2,'jetty'],[19,30,1],[0,38,-3],[-29,26,3,'roof'],[-38,11,2]],
  warehouses:[[-47,-10,4,'roof'],[-25,-37,8],[4,-34,6,'roof'],[26,-38,4],[38,-20,5,'roof'],[43,12,2],[34,26,1,'jetty'],[10,35,-2],[-17,44,-4],[-36,27,2,'jetty'],[-41,10,1]],
  breakwater:[[-34,-9,3],[-43,-30,7,'roof'],[-15,-46,5],[8,-38,3,'roof'],[32,-26,4],[31,-6,1],[46,21,-2],[32,35,1,'jetty'],[16,47,1],[-6,54,-4],[-31,35,-2],[-39,16,2]],
  bilge_slums:[[-37,-14,3,'roof'],[-17,-29,5],[9,-37,3,'roof'],[29,-28,6],[40,-5,4,'roof'],[38,17,2],[15,26,1,'jetty'],[-3,38,2],[-21,30,-2],[-37,25,1,'jetty'],[-45,3,2]],
  parish_slope:[[-43,-8,13],[-31,-31,19,'roof'],[-9,-35,20],[19,-37,24],[37,-14,16,'roof'],[44,8,10],[24,30,7,'jetty'],[8,39,1],[-16,31,4,'roof'],[-38,26,12]],
  salvage_beach:[[-45,-1,4],[-30,-29,8],[-10,-38,13,'roof'],[9,-32,7],[38,-28,3,'roof'],[48,0,4],[35,15,1,'jetty'],[21,34,-2],[-12,46,-3],[-38,24,1]]
}

// 静态件借独立装配批次保留自身的包围盒，路基、长阶与连续远景仍归常显批。
function harborPart(k,ctx,key,kind,draw,lightId,deckId,supportId) {
  if(!ctx.motion)return draw(k)
  let mounted=false
  ctx.motion({id:ctx.districtLayout.id+'/'+key,pivot:[0,0,0],draw,update(g){
    if(mounted)return
    mounted=true
    // 地形先于街区装配。桥面和栏杆同属一个实体，桥墩仍有独立的让视范围。
    if(deckId)g.parent?.parent?.getObjectByName?.('bridge/'+deckId)?.add(g)
    if(supportId)g.userData.bridgeSupport=supportId
    if(kind)g.userData.cutKind=kind
    if(lightId)g.userData.lightId=lightId
  }})
}

// 从两个区看同一座桥，始终按蓝图正向等分桥跨。踏步沿真实锚点走，升降栈桥沿斜面走。
function roadFittings(k,ctx,sea) {
  for(const {connection:path} of ctx.roads??[]) {
    if(!path)continue
    const lift=path.kind==='lift'
    if(!lift&&path.kind!=='straight')continue
    const deckId=lift?path.id:undefined
    const draw=q=>fitRoad(q,ctx,sea,path,deckId)
    if(lift)harborPart(k,ctx,path.id+'/rails',null,draw,null,deckId)
    else draw(k)
  }
}

// 延迟装配桥面时，父街区可能已合批。随桥的远墩和栏杆只写当前分跨。
function fitRoad(k,ctx,sea,path,deckId) {
  const {b,c,r,at}=studio(k,ctx)
  const lift=path.kind==='lift'
  const forward=path.id.startsWith('ashport.road.'+path.from.surface.split('.')[2]+'~')
  const pts=path.steps?.anchors??path.centerline
  const line=forward?pts:pts.slice().reverse()
  const half=path.width*.5-.065
  const crest=path.id.includes('lighthouse_cliff')
  const wood=crest?'pitch':'caulk'
  const stone=lift?'pulley':'granitePier'
  const rows=[]
  let run=0
  for(let i=0;i<line.length;i++){
    const p=line[i],a=line[i-1]??p,v=line[i+1]??p
    const prev=Math.atan2(p.z-a.z,p.x-a.x),next=Math.atan2(v.z-p.z,v.x-p.x)
    const turn=(!i||i===line.length-1)?0:Math.atan2(sin(next-prev),cos(next-prev))
    const theta=i?prev+turn/2:next
    const width=half/Math.max(.76,cos(turn/2))
    run+=Math.hypot(p.x-a.x,p.z-a.z)
    rows.push({p,run,theta,dx:-sin(theta)*width,dz:cos(theta)*width})
  }
  function pier(p,theta,id,head) {
    // 两排木腿抱住石墩，浪区以下石脚加宽；顶托外挑承接斜面两侧主梁。
    const draw=q=>{
      const {b,r,at}=studio(q,ctx)
      at(p.x,p.y,p.z,()=>{
        const h=p.y-sea+.8,seat=Math.min(5.8,h*.54)
        const leg=half*.82
        b('granitePier',0,-(h+seat)*.5,0,head?2.52:1.65,h-seat+.36,path.width+.6)
        b('blackwellDampFoot',0,1.1-h,0,head?3:2.15,2.3,path.width+1.2)
        b('granitePier',0,-seat,0,head?2.86:1.97,.45,path.width+.91)
        b(stone,0,-.51,0,1.12,.39,path.width+.61)
        for(const u of sides) {
          const z=u*leg
          b(wood,0,-seat*.5-.15,z,.36,seat-.11,.35)
          r(stone,[0,-seat+.21,z],[0,-.61,-z],.075)
          for(const sign of sides) {
            if((id===0&&sign<0)||(id===rows.length-1&&head&&sign>0))continue
            r(wood,[0,-Math.min(seat-.2,2.25),z],[sign*.91,-.48,z],.115)
          }
          if(h>11) {
            b('granitePier',0,-(h+seat)*.5,z*1.17,2.06,h-seat,.44)
            b('blackwellDampFoot',0,-h*.63,z*1.17,2.21,.42,.57)
          }
        }
      },-theta)
    }
    // 远墩与桥面合批。近墩独立判断遮挡，桥面退场时连同顶托、斜撑一起退场。
    const near=ctx.districtLayout.surfaces.some(s=>s.outline.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<9))
    if(near)harborPart(k,ctx,path.id+'/pier/'+id,'lot',draw,null,null,deckId)
    else draw(k)
  }
  function joint(row,id) {
    const {p,theta}=row
    const head=id===0||id===rows.length-1
    if(lift) {
      pier(p,theta,id,head)
      // 转角压脚形成小平台，水平端头嵌入两岸；平台不在原铺面上再铺一层。
      c('granitePier',p.x,p.y-.58,p.z,half+.5,half+.37,.58,8)
      if(crest&&id===2) {
        // 炉顶跨先穿过卷扬门，再向外港转弯。两岸装配取同一横断面，门下留出炉门横街。
        const a=rows[id-1].p,angle=Math.atan2(p.z-a.z,p.x-a.x)
        const mid=key=>a[key]+(p[key]-a[key])*.48
        harborPart(k,ctx,path.id+'/watch','lot',q=>{
          const {at,b,r,c}=studio(q,ctx)
          at(mid('x'),mid('y'),mid('z'),()=>{
            for(const side of sides) {
              const z=side*(half+.35)
              for(const x of [-1.21,1.21]){
                b('granitePier',x,.44,z,.67,1.72,.67)
                b('salt',x,1.32,z,.74,.18,.76)
                b('pitch',x,2.47,z,.36,2.28,.38)
                r('caulk',[x,2.48,z],[x,3.54,z*.38],.13)
              }
              b('pitch',0,3.38,z,3.41,.34,.32)
              b('zinc',0,4.03,side*.98,3.62,.23,2.37,side*.52)
              b('brasswork',0,3.43,side*1.99,3.73,.14,.14)
              b('amber',-1.49,2.05,z,.24,.59,.29)
              b('pulley',-1.5,2.4,z,.37,.12,.42)
            }
            b('pitch',-1.2,3.57,0,.32,.38,3.5)
            b('jade',0,4.62,0,3.95,.2,.28)
            c('brasswork',-1.2,3.04,0,.15,.31,.6,10)
            c('pitch',-1.2,2.73,0,.34,.34,.08,10)
          },-angle)
        },null,deckId)
      } else if(!crest&&id===1) {
        // 避风亭的两脚落在转台外缘，檐下藏一只带拉索的铜铃。
        harborPart(k,ctx,path.id+'/watch','lot',q=>{
          const {at,b,r,c}=studio(q,ctx)
          at(p.x,p.y,p.z,()=>{
            for(const sign of sides) {
              b(wood,0,1.46,sign*(half+.14),.31,3.68,.25)
              r('pulley',[0,2.55,sign*(half+.14)],[0,3.35,sign*.42],.089)
              b('rusted',0,3.79,sign*.99,2.86,.19,2.35,sign*.46)
            }
            b('pitch',0,3.37,0,.46,.28,path.width+1.55)
            b('brasswork',0,4.32,0,3.02,.13,.17)
            c('brasswork',0,3,0,.11,.26,.42,8)
            r('line',[0,2.87,0],[0,2.5,-half],.027)
          },-theta)
        },null,deckId)
      }
    }
    for(const side of sides){
      const x=p.x+side*row.dx,z=p.z+side*row.dz
      b(stone,x,p.y+.34,z,.31,1.58,.31,0,-theta)
      b('brasswork',x,p.y+1.11,z,.37,.11,.37,0,-theta)
      if(head||side===(id%2?-1:1)) {
        const key=path.id+'/lantern/'+id+'/'+side
        harborPart(k,ctx,key,'fixture',q=>prop(q,ctx,'lamp',x,p.y+1.15,z,.54,-theta),key,deckId)
      }
    }
  }
  joint(rows[0],0)
  let lastPost=0
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],v=rows[i],length=v.run-a.run
    const end=i===rows.length-1
    if(length<.001)continue
    const spans=Math.ceil(length/(lift?6.6:5.7)),posts=Math.ceil(length/1.85)
    const heading=Math.atan2(v.p.z-a.p.z,v.p.x-a.p.x)
    const point=(t,u=0,dy=0)=>[a.p.x+(v.p.x-a.p.x)*t+u*(a.dx+(v.dx-a.dx)*t),
      a.p.y+(v.p.y-a.p.y)*t+dy,a.p.z+(v.p.z-a.p.z)*t+u*(a.dz+(v.dz-a.dz)*t)]
    const corner=lift||end||length>4
    for(const u of sides) {
      r(lift?wood:'salt',point(0,u,1),point(1,u,1),.076)
      r(crest?'line':'pulley',point(0,u,.48),point(1,u,.48),.042)
      r(lift?wood:stone,point(0,u,-.34),point(1,u,-.34),lift?.172:.12)
      for(let j=1;j<=posts;j++){
        if(j===posts&&corner)continue
        if(length<1.2&&v.run-lastPost<1.55)continue
        const [x,y,z]=point(j/posts,u)
        b(lift?wood:stone,x,y+.34,z,.135,1.38,.145,0,-heading)
        if(crest||length<1.2)continue
        const start=(j-1)/posts,finish=j/posts
        for(const sign of sides)r('pulley',point(start,u,.72+sign*.24),point(finish,u,.72-sign*.24),.029)
      }
    }
    if(corner||v.run-lastPost>=1.55)lastPost=v.run
    if(lift&&crest&&i===2){
      // 这一跨下方是炉门外的油库石路，两侧桁架把荷载送回两端，跨中不落柱。
      for(const u of sides){
        r(stone,point(0,u,-1.28),point(1,u,-1.28),.112)
        for(let j=0;j<8;j++)r(wood,point(j/8,u,j%2?-1.28:-.39),point((j+1)/8,u,j%2?-.39:-1.28),.09)
      }
    } else if(lift){
      for(let j=1;j<spans;j++){
        const [x,y,z]=point(j/spans)
        pier({x,y,z},heading,i+'-'+j,false)
      }
    } else if(length>4) {
      for(let j=1;j<spans;j++){
        const [x,y,z]=point(j/spans)
        at(x,y,z,()=>{
          b('granitePier',0,(sea-y)/2-.2,0,1.47,y-sea+.4,path.width+1.1)
          b('salt',0,-.36,0,1.73,.49,path.width+1.25)
          for(const u of sides)c('granitePier',0,.33,u*half,.156,.22,1.43,8)
        },-heading)
      }
    }
    if(corner)joint(v,i)
  }
}

// 风化面沿本地 +Z 伸向海里。崖件以安装线为顶，碎石则以底面为原点。
// 同一段山脊由海侧岩壁、背坡和错开的低层潮痕构成，码头屋沿等高线落座。
function coast(k,ctx,sea) {
  const {b,c,r,at}=studio(k,ctx)
  const model=(id,opt)=>k.addModel('nature.'+id,{lights:false,lod:1,...opt})
  const cliffStone={moss:'sylvaneMossFoot',ochreCliff:'blackwellShale'}
  const shingle={granite:'blackwellShale',basalt:'blackwellDampFoot',sandstone:'tidalWet'}
  const crags=['ledge','convex','overhang','concave','cave']
  function rock(kind,x,y,z,w,h,d,yaw) {
    model('rockSet.'+kind,{x,y,z,yaw,w,h,d,remap:shingle})
  }
  function spur(x,z,top,yaw,width,depth,code) {
    const height=top-sea
    if(height<2.6){
      rock(['rubble.l','boulder.m','reef.m','boulder.l'][code%4],x,sea-.43,z,
        width,height+.58,depth,yaw)
      return
    }
    const face=crags[code%crags.length],size=height<9?'h6':height<17?'h12':'h24'
    at(x,top,z,()=>{
      // 双面嵌合，背侧的崩积坡低于迎海的岩架。端面藏在相邻断岩里。
      model('cliffFace.'+face+'.'+size,{x:0,y:0,z:-.21,w:width,h:height+.42,d:depth*.68,remap:cliffStone})
      model('cliffFace.'+crags[(code+2)%crags.length]+'.'+size,
        {x:0,y:-.12,z:.22,w:width*.95,h:height+.26,d:depth*.52,yaw:PI,remap:cliffStone})
      const side=code%2?1:-1
      rock(['boulder.l','boulder.m','boulder'][code%3],side*.31*width,-height-.29,.01*depth,
        width*.79,height*(.66+.25*cos(code))+.41,depth*.97,.47*sin(code))
      rock(['rubble','reef.m','rubble.l','rubble.m'][code%4],-side*.37*width,-height-.31,.29*depth,
        width*.74,1.71+height*.071,depth*.91,.67*cos(code))
      if(code%3!==1) {
        const lip=height*.46
        rock(code%2?'boulder.m':'rubble',.2*width,-height-.21,.4*depth,width*.76,lip,depth*.72,-.12)
      }
      if(height>6&&code%2===0){
        model(code%4?'shrub.fern':'shrub.grassTuft',{x:-.16*width,y:-.21,z:.08*depth,scale:1.4,yaw:code})
      }
    },yaw)
  }
  // 屋面朝水巷开窗。缓坡锌皮库、木挑窗小屋和砖砌税站共用石脚，高低檐错落。
  function loft(x,z,quay,yaw,w,h,type) {
    const wall=['kiln','salt','pitch','granitePier'][type],roof=['pitch','zinc','rusted','jade'][type]
    const depth=type===1?5.4:4.24,front=depth*.5
    at(x,quay,z,()=>{
      const rise=quay-sea+.7
      b('granitePier',0,-rise/2-.08,0,w+.8,rise,depth+1.54)
      b('blackwellDampFoot',0,sea-quay+.27,0,w+1,1.13,depth+1.69)
      b('salt',0,-.14,0,w+1.04,.33,depth+1.92)
      b(wall,0,h*.5,0,w,h,depth)
      const slope=[.52,.28,.64,.41][type]
      const lift=Math.tan(slope)*front
      for(const side of sides){
        b(roof,0,h+lift*.43,side*front*.54,w+.52,.32,(front+.5)/cos(slope),side*slope)
        b(type===2?'caulk':'salt',side*(w*.5-.11),h/2,front,.22,h,.19)
        if(type===2) {
          b('pitch',side*w*.28,h-.23,front+1.07,.17,.2,2.39)
          r('line',[side*w*.28,h-.26,front+2.18],[side*w*.28,h-1.15,front+2.18],.034)
          c('brasswork',side*w*.28,h-1.26,front+2.18,.12,.24,.26,7)
        }
      }
      const bays=type===1?3:2
      for(let y=h-1.41;y>.83;y-=2.36){
        for(let i=0;i<bays;i++){
          const x=w*((i+.5)/bays-.5)
          const paneWidth=type===1?.68:type===3?.55:.89
          b('pitch',x,y,front+.015,paneWidth+.36,1.68,.16)
          b(i===1||type===1?'amber':'pane',x,y,front+.11,paneWidth,1.21,.081)
          b('pitch',x,y,front+.18,.08,1.31,.07)
          b('salt',x,y-.69,front+.18,paneWidth+.33,.14,.34)
          if(type===0)b('caulk',x,y+.88,front+.28,1.56,.15,.67,.27)
        }
      }
      for(let i=0;i<3;i++)b(wall,0,h+lift*(i+.3)/3,0,w-.08,lift*.37,depth*(.83-i*.3))
      b('pulley',0,h+lift,0,w+.62,.22,.28)
      if(type===0||type===3)b('kiln',-w*.33,h+lift*.58,-.8,.71,lift+2.38,.79)
      if(type===3){
        const x=w*.26
        c('granitePier',x,h+.41,front-.87,1.04,1.12,2.83,8)
        c('amber',x,h+1.59,front-.87,1.08,1.08,.39,8)
        c('jade',x,h+2.75,front-.87,.06,1.46,2.06,8)
      }
      if(type===1) {
        b('pane',-w*.19,h+.96,0,w*.44,.83,1.44)
        b('zinc',-w*.19,h+1.43,0,w*.47,.21,1.71,.14)
      }
      if(type===1||type===2) {
        b('caulk',0,h-2.44,front+.51,w+.47,.21,1.24)
        for(const side of sides)r('pitch',[side*w*.37,h-3.52,front],[side*w*.37,h-2.44,front+1.05],.12)
        b('pulley',0,h-1.63,front+1,w+.34,.09,.09)
        for(let j=-2;j<=2;j++)b('pulley',w*.22*j,h-2.03,front+1,.085,.84,.09)
      }
    },yaw)
  }
  // 折线防波堤，端部扩大为港灯台。立面在常潮位分出湿石脚与压顶。
  function mole(points,y,width) {
    const h=y-sea+.66
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i],a=Math.atan2(z-v,u-x)
      const length=Math.hypot(u-x,v-z)
      at((x+u)*.5,y,(z+v)*.5,()=>{
        b('granitePier',0,-h*.5,0,length+.58,h,width)
        b('blackwellDampFoot',0,sea-y+.1,0,length+.72,1.12,width+.41)
        b('salt',0,.095,0,length+.6,.21,width+.23)
        for(let j=0;j<length-1;j+=3.15) {
          b('pitch',j-length*.5+.7,.27,width*.33,.27,.61,.31)
          b('pulley',j-length*.5+.7,.61,width*.33,.41,.12,.41)
        }
      },a)
    }
    const [x,z]=points.at(-1)
    c('granitePier',x,y-h*.5,z,width*.64,width*.94,h+.51,9)
    c('signal',x,y+1.62,z,.45,.84,3,8)
    c('pulley',x,y+3.17,z,.87,.74,.39,9)
    c('amber',x,y+3.93,z,.42,.52,1.2,9)
    c('jade',x,y+4.92,z,.09,.81,.91,9)
  }
  return {rock,spur,loft,mole}
}

function harborHorizon(k,ctx,id,sea,shore) {
  const roads=(ctx.roads??[]).flatMap(({connection:q})=>q?.centerline.slice(1).map((p,i)=>[q.centerline[i],p,q.width])??[])
  // 跨街区的斜桥、摆渡和缆索都要留出视廊。
  function open(x,z,radius) {
    return roads.some(([a,v,w])=>{
      const dx=v.x-a.x,dz=v.z-a.z
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)))
      return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<radius+w*.5
    })
  }
  // 岬角节点只定义走势。岩舌在转角处咬合，低滩从滩头散入海中，海湾保留开口。
  const edge=headlands[id]
  for(const [i,[x,z,h,work]] of edge.entries()){
    const [u,v,top]=edge[(i+1)%edge.length],dx=u-x,dz=v-z
    if(Math.min(h,top)<0&&!work)continue
    if((id==='cliff_stairs'||id==='lighthouse_cliff')&&z>6&&v>6)continue
    const length=Math.hypot(dx,dz),n=Math.max(1,Math.round(length/(work==='roof'?8.4:12.8)))
    const yaw=Math.atan2(-dz,dx)
    for(let j=0;j<n;j++){
      const code=11*i+3*j+id.length,t=(j+.52+.085*sin(code))/n
      const bend=sin(x*.25+code*2.4),w=length/n
      const px=x+dx*t-dz*bend*1.56/length,pz=z+dz*t+dx*bend*1.56/length
      const rise=h+(top-h)*t+1.24*bend
      if(rise<.05||open(px,pz,w*.63+1.5))continue
      const angle=yaw+.14*cos(code),y=sea+rise
      if(work==='jetty'&&j===0&&rise<7&&!open(u,v,3.8)){
        const end=[px+dx*.39/n,pz+dz*.39/n]
        shore.mole([[px-dx*.47/n,pz-dz*.47/n],end],y,3.12)
        shore.rock('rubble.l',end[0],sea-.36,end[1],7,1.54,5,angle)
      } else {
        shore.spur(px,pz,y,angle,w*(1.19+.15*bend),7.8+1.4*cos(code),code)
        if(work==='roof')shore.loft(px,pz,y+.09,angle,w*.87,3.96+1.21*(code%4),code%4)
      }
    }
  }
}

// 区域的底板、阶面、屋基与道路全由 terrainSkin 绘制。这里仅做承重、海事设施、岸景。
function portWorks(k,ctx,id) {
  const d=ctx.districtLayout
  const {b,c,o,r,at,light,lod}=studio(k,ctx)
  const levels=Object.fromEntries(d.surfaces.map(s=>[s.id.split('.').at(-1),s.elevation.y]))
  const sea=-3-d.origin.y
  roadFittings(k,ctx,sea)
  const shore=coast(k,ctx,sea)
  harborHorizon(k,ctx,id,sea,shore)
  const place=(asset,x,y,z,yaw=0,opt={})=>{
    if(!k.hasModel(asset))return
    const draw=q=>q.addModel(asset,{x,y,z,yaw,lights:false,...opt})
    if(asset.startsWith('nature.tree.'))harborPart(k,ctx,'tree/'+x+'/'+z,'lot',draw)
    else draw(k)
  }
  const boat=(asset,x,z,yaw=0,size=1)=>harborPart(k,ctx,'mooring/'+x+'/'+z,'lot',q=>{
    if(q.hasModel(asset))q.addModel(asset,{x,y:sea-.14,z,yaw,scale:size,lights:false})
  })
  const item=(key,name,x,z,scale=1,yaw=0)=>prop(k,ctx,name,x,levels[key],z,scale,yaw)
  const crane=(key,x,z,yaw,size=1)=>harborPart(k,ctx,'crane/'+key+'/'+x,'lot',q=>{
    q.withTransform({x,y:levels[key],z,scale:size},()=>harborCrane(q,ctx,0,0,yaw))
  })
  const quay=(key,asset,x,z,yaw,w=5,h=2.4,depth=1.74)=>{
    place(asset,x,levels[key]-.045,z,yaw,{w,h,d:depth,remap:{granite:'weatheredStone',wood:'ashportFloorDeck',wetLine:'tidalWet'}})
  }
  const gauge=(x,z,yaw=0)=>prop(k,ctx,'tideGauge',x,sea,z,1,yaw)
  const hand=(role,x,z,key,flip)=>{
    const surface=d.surfaces.find(s=>s.id.endsWith('.'+key))
    const support=['catwalk','boardwalk','bridge_deck'].includes(surface.kind)?surface.id:null
    dockHand(k,ctx,role,x,levels[key],z,flip,support)
  }
  const bridges=new Map()
  function deckPart(key,draw) {
    const surface=d.surfaces.find(s=>s.id.endsWith('.'+key))
    if(!['catwalk','boardwalk','bridge_deck'].includes(surface?.kind))return draw(k)
    if(!bridges.has(surface.id))bridges.set(surface.id,[])
    bridges.get(surface.id).push(draw)
  }
  const chain=(key,x,z,u,v,n=4)=>deckPart(key,q=>{
    const {c,r}=studio(q,ctx)
    const y=levels[key]
    for(let j=0;j<=n;j++) {
      const tx=x+(u-x)*j/n,tz=z+(v-z)*j/n
      c('pitch',tx,y+.31,tz,.091,.135,1.25,8)
      c('pulley',tx,y+.91,tz,.111,.11,.11,8)
      if(!j)continue
      const mid=[tx-(u-x)/(n*2),y+.52,tz-(v-z)/(n*2)]
      r('hemp',[tx-(u-x)/n,y+.82,tz-(v-z)/n],mid,.037)
      r('hemp',mid,[tx,y+.82,tz],.037)
    }
  })
  const handrail=(key,points,material='pulley')=>deckPart(key,q=>{
    const {c,r}=studio(q,ctx)
    const y=levels[key]
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[x1,z1]=points[i],n=Math.ceil(Math.hypot(x1-x,z1-z)/1.71)
      for(const dy of [.46,1])r(material,[x,y+dy,z],[x1,y+dy,z1],dy===1?.066:.033)
      for(let j=i===1?0:1;j<=n;j++) {
        const u=x+(x1-x)*j/n,v=z+(z1-z)*j/n
        c(material,u,y+.44,v,.063,.088,1.16,8)
        if(j===0||j===n)c('brasswork',u,y+1.03,v,.103,.111,.141,8)
      }
    }
  })
  // 码头工序的基点是朝街的工作面。棚面、灯架和台架随本体完整让视。
  function berth(key,x,y,z,yaw,draw,support) {
    const surface=support&&d.surfaces.find(s=>s.id.endsWith('.'+support))
    harborPart(k,ctx,'work/'+key,'lot',q=>{
      const p=studio(q,ctx)
      p.at(x,y,z,()=>draw(p,(name,a,b,c,scale=1,angle=0)=>prop(q,ctx,name,a,b,c,scale,angle),q),yaw)
    },null,null,surface?.id)
  }
  function taskLight(key,x,y,z,dx,dz) {
    light(d.id+'/work/'+key,[x,y,z],0xffc078,1.34,7.6,.013,1.7,
      {kind:'street',main:true,direction:[dx,-1,dz]})
  }
  // 双耳缆桩绕麻绳。桩脚与岸石共用街区批，垂缆的中点低于两端。
  function cleats(points,sag,scale=1) {
    for(const [i,[x,z]] of points.entries()){
      at(x,0,z,()=>{
        c('granitePier',0,.08,0,.36,.42,.21,8)
        c('pulley',0,.51,0,.17,.23,.68,8)
        c('brasswork',0,.87,0,.265,.23,.13,8)
        r('rusted',[-.38,.7,0],[.38,.7,0],.078)
        for(const h of [.35,.45,.55])o('hemp',0,h,0,.22,.047,PI/2)
      },0,scale)
      if(!i)continue
      const [a,v]=points[i-1],y=.59*scale,mid=[(a+x)*.5,y-sag,(v+z)*.5]
      r('hemp',[a,y,v],mid,.044)
      r('hemp',mid,[x,y,z],.044)
    }
  }
  // 檐边以弧形木撑挑出。圆角垂边与帆布一幅一幅缝合。
  function awning({b,r},width,y,reach,cloth,n) {
    const step=width/n
    for(const u of sides) {
      const x=(width*.5-.1)*u
      r('pulley',[x,y-1,0],[x,y-.32,reach],.043)
      r('pitch',[x,y,0],[x,y-.32,reach],.061)
    }
    for(let i=0;i<n;i++){
      const x=step*(i+.5-n/2),m=i%2?'sail':cloth
      b(m,x,y-.13,reach/2,step,.065,Math.hypot(reach,.32),Math.atan2(.32,reach))
      b(m,x,y-.41,reach,step,.23,.064)
      b(m,x,y-.55,reach,step*.76,.1,.061)
    }
    r('brasswork',[-width/2,y-.27,reach],[width/2,y-.27,reach],.043)
  }
  // 运货线是嵌在路面上的轮槽，沿弯口逐段接续。箅子只装在靠水一侧。
  function haulLine(y,path,width=1.19) {
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],a=Math.atan2(u-x,v-z),len=Math.hypot(u-x,v-z)
      at((x+u)/2,y,(z+v)/2,()=>{
        for(const sign of sides) {
          const dx=sign*width/2
          b('night',dx,.012,0,.14,.029,len+.03)
          b('rusted',dx+.032,.027,0,.049,.014,len+.03)
        }
        for(let j=1;j<len;j+=1.37)b('granitePier',0,.018,j-len/2,width-.18,.034,.19)
      },a)
    }
  }
  function sash({b},x,y,z,w,h,mat='pane') {
    b('pitch',x,y,z,w+.22,h+.25,.19)
    b(mat,x,y,z+.106,w,h,.064)
    for(const u of [-1,1])b('caulk',x+w*u/6,y,z+.16,.063,h,.064)
    b('pitch',x,y+.13,z+.17,w,.066,.07)
    b('salt',x,y-h/2-.09,z+.11,w+.33,.13,.31)
  }
  function freightCart(p,reach=2.095) {
    const {b,r,o}=p
    for(const u of sides){
      const x=u*.73
      o('pulley',x,.48,0,.445,.06,0,PI/2)
      for(let j=0;j<4;j++)b('caulk',x,.48,0,.07,.86,.068,j*PI/4)
      b('pitch',u*.47,.59,(reach-.815)/2,.14,.16,reach+.815)
      b('caulk',u*.61,.94,0,.12,.32,1.57)
      b('pitch',u*.47,.32,.68,.1,.64,.13)
    }
    r('brasswork',[-.88,.48,0],[.88,.48,0],.094)
    b('caulk',0,.74,0,1.39,.19,1.69)
  }
  // 沿岸隔开卸货位与脚下路心。卸货坪的缝随车向，门槛内的木板跟随房屋转角。
  function apron(x,y,z,yaw,w,depth,mat='caulk') {
    at(x,y,z,()=>{
      const n=Math.ceil(depth/.32)
      b('pitch',0,.009,0,w+.07,.022,depth+.1)
      for(let j=0;j<n;j++)b(mat,0,.029,depth*((j+.5)/n-.5),w,.025,depth/n-.012)
      for(const u of sides){
        b('pulley',u*(w*.5-.1),.054,0,.08,.027,depth)
        for(let j=0;j<n;j+=3)c('brasswork',u*(w*.5-.1),.069,depth*((j+.5)/n-.5),.026,.026,.013,6)
      }
    },yaw)
  }
  function bench({b,r},width,depth=1,top=.92) {
    for(const u of sides){
      const x=u*(width*.5-.16)
      for(const v of sides)b('pitch',x,top*.5,v*depth*.38,.12,top,.13)
      r('rusted',[x,.13,-depth*.38],[x,top-.11,depth*.38],.056)
    }
    b('caulk',0,top-.078,0,width,.156,depth)
    b('pitch',0,.22,0,width-.07,.11,.14)
  }
  // 带沉子的菱形网，两侧粗绳落在吊杆上。
  function netCurtain({r,c,b},w,h,drop=0) {
    const side=w*.5
    for(const u of sides)c('pitch',side*u,h*.5,0,.07,.12,h+.22,8)
    r('caulk',[-side,h,0],[side,h,0],.064)
    const pt=(i,j)=>[w*(i/16-.5),h-.22-j*(h-.62-drop)/8-.23*sin(i*PI/16),.09*sin(j*.38)]
    for(let i=0;i<=16;i++) {
      for(let j=0;j<8;j++)if((i+j)%2===0){
        for(const u of sides)if(i+u>=0&&i+u<=16)r('hemp',pt(i,j),pt(i+u,j+1),.014)
      }
      if(i%2===0){
        const [x,y,z]=pt(i,8)
        b(i%4?'coral':'salt',x,y,z,.14,.2,.13)
        r('line',[x,h,0],pt(i,0),.027)
      }
    }
  }
  // 临街屋身退场后保留地块内部的低墙线，以免整块宅地与街心拼成一片石坪。
  function sill(name,floor,depthScale=1) {
    const lot=d.lots.find(l=>l.owner.endsWith('.'+name))
    const [a,v,w,e]=lot.footprint
    const span=Math.hypot(v.x-a.x,v.z-a.z),depth=Math.hypot(w.x-v.x,w.z-v.z)*depthScale
    at((w.x+e.x)/2,lot.base.y,(w.z+e.z)/2,()=>{
      b('night',0,.042,-depth/2,span,.092,depth)
      const n=Math.ceil(depth/.41)
      for(let j=0;j<n;j++)b(floor,0,.11,-depth*(j+.5)/n,span-.14,.07,depth/n-.016)
      for(const u of sides){
        const x=u*(span-.34)/2
        b('granitePier',x,.21,-depth/2,.32,.39,depth)
        b('salt',x,.44,-depth/2,.35,.12,depth)
        b('pitch',u*(span/4+.55),.28,-.18,span/2-1.1,.52,.33)
        b('caulk',u*(span/4+.55),.56,-.18,span/2-1.1,.08,.36)
        for(let j=0;j<3;j++)b('pitch',x,.39,-.16-j*(depth/2-.16),.44,.79,.44)
      }
    },lot.yaw)
  }
  // 驳货石阶通向下层防波堤。阶首系船柱之间挂一条垂链，标出通行边界。
  function slipway(x,z,y,yaw,width,landing) {
    at(x,y,z,()=>{
      const count=Math.ceil((y-landing)/.26)
      for(let j=0;j<count;j++){
        const high=(landing-y)*j/count,h=y+high-sea+.86
        b(j+4<count?'granitePier':'tidalWet',0,high-h*.5,j*.31,width,h,.324)
        for(const u of sides)b('salt',u*width*.5,high+.01,j*.31,.22,.32,.331)
      }
      for(const u of sides){
        const x=u*(width*.5+.04)
        c('pitch',x,-.21,.03,.183,.196,2.07,8)
        o('rusted',x,.59,.24,.21,.054)
        r('pulley',[x,.62,.25],[0,.37,.21],.039)
      }
    },yaw)
  }
  function cutter(x,z,yaw,scale,trim=0,mast=1) {
    // 近港的单桅货船，挂起一半的方帆在上下两道横桁间鼓起。
    harborPart(k,ctx,'cutter/'+x+'/'+z,'lot',q=>{
      const {at,c,r,b}=studio(q,ctx)
      at(x,sea-.06,z,()=>{
        q.addModel('street.mooring.barge',{scale:1.48,lights:false})
        at(0,0,.68,()=>{
          c('pitch',0,4.56,0,.093,.21,9.26,8)
          for(const y of [4.71,8.28])r('pitch',[-2.87,y,0],[2.87,y,0],.082)
          for(let j=0;j<6;j++){
            const t=(j+.5)/6
            b(j===0?'signal':'sail',0,8.28-3.57*t,.01+.52*sin(t*PI),
              5.21-.66*t,.67,.106,-.44*cos(t*PI))
          }
          b('signal',.67,8.94,0,1.43,.45,.06)
        },trim,[1,mast,1])
        for(const sign of sides)r('line',[0,8.7*mast,.66],[0,1.03,sign*3.94],.041)
      },yaw,scale)
    })
  }
  // 港外是斜断的海蚀山脊，低处的槽口露出后排岩峰。借真实距离进入城市雾。
  function ridge(points) {
    for(const [i,[x,z,top,w,d,yaw]] of points.entries()){
      const height=top-sea
      shore.rock(i%2?'boulder.l':'boulder.m',x,sea-.84,z,w,height+.84,d,yaw)
      shore.rock('rubble.l',x+w*.21,sea-.76,z-2,w*.96,height*.68,d*.83,yaw-.48)
    }
  }
  // 两端铸铁吊柱固定缆索，灯距随跨长变化。
  function festoon(a,v) {
    const [x,y,z]=a,[u,h,w]=v,n=Math.ceil(Math.hypot(x-u,z-w)/2.1)
    for(const [px,py,pz] of [a,v]){
      c('pulley',px,py+1.95,pz,.085,.14,4.18,8)
      c('brasswork',px,py+4.1,pz,.092,.23,.23,8)
    }
    let last=[x,y+3.89,z]
    for(let j=1;j<=n;j++){
      const t=j/n,px=x+(u-x)*t,py=y+(h-y)*t+3.89-.97*sin(t*PI),pz=z+(w-z)*t
      r('line',last,[px,py,pz],.051)
      last=[px,py,pz]
      if(j<n){
        c('pitch',px,py-.13,pz,.082,.24,.25,7)
        c('amber',px,py-.46,pz,.14,.12,.41,7)
        c('pulley',px,py-.72,pz,.17,.09,.11,7)
      }
    }
  }
  function shoal(x,z,dx,dz,count) {
    const azimuth=Math.atan2(-dz,dx)
    for(let j=0;j<count;j++){
      const t=j+.32*sin(j*3.9+z),bend=1.63*sin(j*1.28+x)
      const px=x+t*dx+bend*sin(azimuth),pz=z+t*dz+bend*cos(azimuth)
      const w=3.3+1.34*cos(j*1.73+x),yaw=azimuth+.41*sin(j*2.57)
      const type=['rubble.l','boulder.m','reef.m','rubble','boulder.l'][(j+count)%5]
      shore.rock(type,px,sea-.34,pz,w,.8+w*.21,w*.84,yaw)
      if(j%3===1)shore.rock('rubble',px+1.4,sea-.19,pz-.84,2.86,.75,2.04,yaw+.52)
    }
  }
  // 屋后越出岸线的部分单独下桩。学堂的两排柱子在车道东侧，船腹和柱廊不封实。
  for(const lot of d.lots) {
    const {y,plinth}=lot.base,foot=y-plinth
    if(foot<sea+.3||lot.service)continue
    const [a,v,,e]=lot.footprint
    const width=Math.hypot(a.x-v.x,a.z-v.z),depth=Math.hypot(a.x-e.x,a.z-e.z)
    const stone=['great_lighthouse','notary_quay','merchant_council','p.merchant_villa','brine_bath','quay_appraiser']
      .some(name=>lot.owner.endsWith('.'+name))
    at((a.x+v.x)/2,foot,(a.z+v.z)/2,()=>{
      const height=foot-sea+.5
      if(stone){
        b('granitePier',0,-height/2,depth*.23,width*.95,height+.14,depth*.57)
        for(const side of sides)c('granitePier',side*width*.42,-height/2,0,.41,.72,height+.32,7)
        return
      }
      const pileEnd=Math.min(height,9)
      for(const side of sides){
        const x=side*width*.4
        b('caulk',x,-.26,depth*.47,.34,.53,depth+.51)
        for(const z of [.27,depth*.81]){
          c('pitch',x,-height/2,z,.15,.22,height+.46,8)
          r('rusted',[x,-Math.min(2.53,pileEnd),z],[x*.4,-.19,z],.114)
          if(lod)c('spume',x,sea-foot+.21,z,.22,.28,.87,8)
        }
      }
    },lot.yaw)
  }
  // 桩顶随所在栈面，柱脚打入水线。悬廊两端留出笼门和爬梯空隙。
  for(const s of d.surfaces)if(s.kind==='boardwalk'||s.kind==='catwalk') {
    const y=s.elevation.y
    for(const [i,a] of s.outline.entries()) {
      const end=s.outline[(i+1)%s.outline.length],n=Math.ceil(Math.hypot(end.x-a.x,end.z-a.z)/4.2)
      for(let j=0;j<n;j++){
        const x=a.x+(end.x-a.x)*j/n,z=a.z+(end.z-a.z)*j/n
        if(d.connections.some(c=>[c.from,c.to].some(e=>Math.hypot(x-e.at.x,z-e.at.z)<c.width*.55)))continue
        if(s.kind==='catwalk'&&y>5)continue
        const foot=sea-.35
        if(s.kind==='catwalk'&&['sailors_row','bilge_slums','warehouses','dry_docks'].includes(id)){
          // 临街挑梁与桁架。穿过下层通道的支柱改放在地块边缘。
          const sign=z>0?1:-1
          if(id==='sailors_row')r('pulley',[x,y-.82,z-1.35],[x,y-.16,z],.083)
          else if(id==='warehouses')r('pulley',[x,y-.22,z],[x+.88,y-.83,z+sign*.03],.062)
          else if(id==='bilge_slums'&&i%2===0)
            deckPart(s.id.split('.').at(-1),q=>studio(q,ctx).c('pitch',x,(y+foot)/2,z,.105,.16,y-foot,7))
          continue
        }
        c('pitch',x,(y+foot)/2,z,.137,.2,y-foot,8)
        c('rusted',x,y-.42,z,.17,.17,.21,8)
        if(lod&&foot<sea)c('spume',x,sea+.12,z,.18,.24,.6,8)
      }
    }
  }
  // 防风灯的光心向走道内侧移出灯罩。沿阶用油灯散光，入口高灯照亮队伍落脚的整块平台。
  const lamps=[]
  function oil(key,x,y,z,dx,dz,drop=1.85,path) {
    if(lamps.some(p=>Math.hypot(p.x-x,p.z-z)<2.65&&Math.abs(p.y-y)<1.7))return
    lamps.push({x,y,z})
    const neck=y+drop-.36
    const lightId=d.id+'/oil/'+key
    // 油灯的编号也可能是上层地名（如吊笼脚的灯），核对标高后才认领桥面。
    const deck=path
      ? path.kind==='bridge'&&!path.steps ? path : null
      : d.surfaces.find(s=>s.id.endsWith('.'+key)&&levels[key]===y&&
        ['bridge_deck','catwalk','boardwalk'].includes(s.kind))
    harborPart(k,ctx,'oil/'+key,'fixture',q=>{
      const {c}=studio(q,ctx)
      c('granitePier',x,y+.065,z,.163,.19,.46,7)
      c('pulley',x,(y+neck)/2,z,.061,.109,neck-y,8)
      c('brasswork',x,neck,z,.24,.131,.14,8)
      prop(q,ctx,'lamp',x,neck,z,.67,Math.atan2(dx,dz))
    },lightId,null,deck?.id)
    light(lightId,[x+dx*.34,y+drop,z+dz*.34],0xffc588,1.07,6.6,.016,1.6,
      {kind:'wall',drop,pool:3.24})
  }
  const highRoad=id==='cliff_stairs'||id==='merchant_terrace'
  function pathLights(path) {
    const pts=path.steps?.anchors??path.centerline
    if(!pts?.length||path.machine||path.kind==='ladder')return
    const run=[0]
    for(let j=1;j<pts.length;j++){
      const a=pts[j-1],v=pts[j]
      run.push(run.at(-1)+Math.hypot(v.x-a.x,v.z-a.z))
    }
    const total=run.at(-1)
    if(total<2.5)return
    const n=Math.ceil(total/(highRoad?3.95:6.8))
    for(let j=0;j<n;j++) {
      const t=total*(j+.5)/n,i=run.findIndex(l=>l>=t)
      const a=pts[i-1],v=pts[i],span=run[i]-run[i-1],u=(t-run[i-1])/span
      const side=j%2?-1:1,dx=(v.z-a.z)*side/span,dz=(a.x-v.x)*side/span
      const x=a.x+(v.x-a.x)*u,z=a.z+(v.z-a.z)*u,y=path.steps?v.y:a.y+(v.y-a.y)*u
      const offset=path.width*.481
      oil(path.id+'/'+j,x+dx*offset,y,z+dz*offset,-dx,-dz,highRoad?2.17:1.75,path)
    }
  }
  // 石阶按逐级锚点镶湿痕。转台边沿扶手不跨梯口；离岸梯用斜撑连到踏步底面。
  for(const path of d.connections) {
    if(path.machine) {
      const {x,y,z}=path.from.at,h=path.to.at.y-y
      const shaft=path.kind==='winch'?'arch.liftShaft.winchTimber.h12':'arch.liftShaft.cageTower.h12'
      harborPart(k,ctx,path.id+'/shaft','lot',q=>q.addModel(shaft,{x,y,z,w:3.36,d:3.1,h:h+3,lights:false}))
      light(path.id,[x,y+h+2.41,z],0xf0ad51,1,6)
      continue
    }
    if(highRoad||path.kind==='quaystep'||path.kind==='bridge'||path.kind==='arc')pathLights(path)
    const pts=path.steps?.anchors
    if(!pts)continue
    const wet=path.kind==='quaystep'
    const exposed=wet||['switchback','dogleg','tunnel','arc'].includes(path.kind)
    for(const side of sides) {
      let prev
      for(let i=0;i<pts.length;i++) {
        const a=pts[i],u=pts[Math.max(0,i-1)],v=pts[Math.min(pts.length-1,i+1)]
        const gain=side*path.width*.476/(Math.hypot(v.x-u.x,v.z-u.z)||1)
        const x=a.x+(v.z-u.z)*gain,z=a.z-(v.x-u.x)*gain
        const top=[x,a.y+.92,z],foot=[x,a.y-.21,z]
        if(prev){
          r(wet&&Math.abs(a.y-sea)<.38?'spume':'granitePier',prev.foot,foot,.115)
          if(exposed)r(wet?'hemp':'pulley',prev.top,top,.052)
          if(highRoad){
            // 石阶两边嵌浅色防滑石，转台保留完整的水平边。
            r('salt',[prev.foot[0],a.y+.018,prev.foot[2]],[x,a.y+.018,z],.052)
            if(a.y!==u.y)r('brasswork',[x,a.y+.028,z],[x+(a.x-x)*.26,a.y+.028,z+(a.z-z)*.26],.029)
          }
        }
        if(exposed&&(i%4===0||i===pts.length-1)) {
          r('pulley',foot,top,.058)
          if(lod)c('brasswork',x,a.y+.92,z,.086,.086,.105,7)
        }
        if(i>0&&i<pts.length-1&&i%7===0&&id!=='east_bridge'&&id!=='sailors_row') {
          const low=id==='dry_docks'?-6.4:sea-.33
          if(a.y-low>.4)c(wet?'pitch':'granitePier',x,(a.y+low)/2-.11,z,.125,.21,a.y-low,7)
        }
        prev={top,foot}
      }
    }
  }
  function distantBeacon(x,z,size) {
    // 与海崖地标同样的外张铁腿和铜帽，远景仅保留轮廓及出光口。
    at(x,sea,z,()=>{
      c('night',0,6,0,5,9,13,9)
      for(const sign of sides)for(const v of sides) {
        r('tar',[sign*2.7,11,v*2.7],[sign,36,v],.23)
        for(let j=0;j<5;j++){
          const w=2.7-j*.34
          r('pulley',[sign*w,11+j*5,v*w],[-sign*(w-.34),16+j*5,v*(w-.34)],.117)
        }
      }
      c('pulley',0,36,0,2,2.4,1,10)
      c(ctx.beaconOn===false?'pane':'beacon',0,37.6,0,1.35,1.35,2.5,10)
      c('jade',0,39.7,0,.14,2,1.89,10)
    },0,size)
  }
  const scenes={
    east_bridge(){
      // 上桥的检票岗只占北岸外挑部分，西侧链梯留空。
      berth('punch',-14.31,0,-2.71,-.44,(p,show)=>{
        const {b,c,r}=p
        for(const u of sides){
          c('pitch',u*1.35,sea/2,-1.32,.22,.31,-sea+.33,8)
          b('pulley',u*1.35,1.68,0,.21,3.37,.22)
          b('indigo',u*1.32,2.33,.19,.41,1.44,.09)
          r('brasswork',[u*1.32,2.33,.24],[u*1.32,2.94,1.03],.041)
        }
        b('caulk',0,-.13,-.88,3.29,.26,2.77)
        b('pitch',0,1.72,-1.75,3.14,3.44,.42)
        sash(p,0,1.86,-1.49,2.29,1.22,'amber')
        b('zinc',0,3.54,-.64,3.61,.24,3.35,.23)
        b('caulk',0,.53,0,2.61,1.06,.67)
        show('ledger',.52,1.07,0,.63)
        show('keys',-.52,1.07,0,.71)
        show('lamp',1.03,1.07,0,.56)
        show('tideClock',0,3.31,1.02,.68)
      })
      // 西岸货物过磅，角铁和木磅台嵌在进桥的车道里，靠北的读数盘朝检票岗。
      at(-21.69,levels.inspection,-3.19,()=>{
        b('night',0,.013,0,4.37,.032,2.51)
        for(let i=-6;i<=6;i++)b('caulk',i*.31,.031,0,.294,.038,2.19)
        for(const u of sides){
          b('rusted',0,.056,u*.92,4.27,.064,.104)
          for(const t of sides)c('brasswork',t*1.96,.065,u*1.13,.085,.09,.08,8)
        }
        b('pulley',.36,.61,-1.47,.28,1.24,.29)
        b('pitch',.36,-.11,-1.47,.62,.46,.64)
        b('pitch',.36,1.27,-1.47,1.02,.97,.29)
        o('brasswork',.36,1.28,-1.29,.39,.065)
        b('sail',.36,1.28,-1.31,.68,.68,.04)
        r('night',[.36,1.28,-1.24],[.19,1.54,-1.24],.03)
        b('pulley',0,.078,-1.34,4.38,.16,.21)
      },-.21)
      haulLine(0,[[-19.59,-2.74],[-17.87,-1.14],[-16.24,.28],[-11.15,.28]],1.84)
      apron(-14.76,0,-1.96,-.44,3.08,1.39)
      hand('pilot',-15.24,-1.21,'inspection',true)
      hand('sailor',-16.48,-.62,'inspection')
      taskLight('punch',-13.41,1.58,-2.27,-.64,.53)
      deckPart('meridian',q=>tideArch(q,ctx))
      // 向南是候潮锚地，正东从桥肋间看两列错开的船杆和对岸卸货棚。
      ridge([[-33,43,4,29,16,.5],[-17,51,8,30,22,-.32],[1,47,3,27,14,.27],
        [25,-35,8,32,21,.64],[8,-41,4,27,17,-.33]])
      shore.mole([[-33,24],[-23,27],[-12,28],[-6,24]],sea+2.13,3.44)
      shore.loft(-25,26,-6.73,2.87,6.51,5.72,0)
      shore.loft(-18,27.4,-6.7,3.02,5.23,4.52,2)
      shore.spur(-5,36,-4.4,.3,15,9,2)
      shore.loft(-4,36,-4.28,3.44,6.94,6.21,3)
      harborPart(k,ctx,'derrick/-11.9','lot',q=>q.withTransform({x:-11.9,y:-6.71,z:27.6,scale:.83},()=>harborCrane(q,ctx,0,0,2.52)))
      festoon([-21,-6.65,25.55],[-12,-6.65,26.39])
      // 桥西两处系船泊位低于桥面，南面只接候潮廊的外沿，给西侧下行梯留空。
      shore.mole([[-21,-14],[-13,-15],[-8,-17]],-6.88,2.78)
      shore.loft(-14.55,-14.75,-6.76,.42,4.91,4.52,2)
      shore.rock('reef.m',-10.66,sea-.32,-15.84,6.65,1.64,5.4,.28)
      festoon([-12.1,-6.74,-13.95],[-4.38,-5.94,-6.62])
      cutter(-3.44,-15.19,.37,.98,1.2,1.31)
      at(-10.36,-6.08,10.91,()=>{
        b('pitch',0,-.22,0,2.74,.42,8.12)
        for(let i=0;i<19;i++)b(i%4?'caulk':'pitch',0,0,(i-9)*.42,2.82,.17,.41)
        for(const u of sides)for(const z of [-3.61,0,3.61]){
          c('pitch',u*1.26,-1.13,z,.14,.22,4.16,8)
          c('rusted',u*1.26,.74,z,.17,.17,.22,8)
        }
        k.add('crates',{y:.09,z:1.05,scale:.83})
        prop(k,ctx,'coil',.42,.1,2.69,.72)
        prop(k,ctx,'lamp',1.26,.95,3.61,.83)
      })
      festoon([-11.62,-5.35,14.52],[-11.62,-5.35,7.3])
      cutter(-5.67,13.25,-.51,1.01,.32,1.34)
      r('line',[-9.1,-5.41,10.91],[-5.18,-7.61,10.19],.059)
      // 低舷渡艇系在栈指内侧，对岸挑臂从候潮廊外的独立墩台起吊。
      boat('street.mooring.skiff',-14.16,10.91,-.19,1.44)
      r('line',[-11.62,-5.53,14.52],[-14.71,-8.11,13.43],.048)
      r('line',[-11.62,-5.53,7.3],[-13.67,-8.11,8.41],.048)
      c('granitePier',10.74,-7.69,9.46,1.96,2.47,3.72,9)
      c('salt',10.74,-5.82,9.46,2.08,2.08,.27,9)
      harborPart(k,ctx,'derrick/10.74','lot',q=>q.withTransform({x:10.74,y:-5.69,z:9.46,scale:.84},()=>harborCrane(q,ctx,0,0,-1.18)))
      festoon([10.66,-5.69,11.09],[17.65,-7.02,16.79])
      // 茶棚外的消浪礁和潮沟。候潮廊另一面有下桩的小浮排，系住两船间的缆绳。
      shore.rock('reef.m',3.46,sea-.47,-10.36,6.93,1.45,4.78,-.7)
      shore.rock('rubble.l',.55,sea-.39,-11.94,4.65,1.29,3.11,.47)
      shore.rock('boulder.m',4.25,sea-.33,-8.36,2.75,1.68,2.71,-.12)
      at(.27,sea+.42,9.36,()=>{
        for(const x of [-2,0,2])b('pitch',x,-.27,0,.42,.47,2.73)
        for(let j=-3;j<=3;j++)b('caulk',0,-.09,j*.36,4.91,.18,.345)
        for(const u of sides)for(const v of sides){
          c('pitch',u*2.24,.09,v*1.08,.12,.19,2.23,8)
          c('rusted',u*2.24,1.03,v*1.08,.16,.16,.16,8)
        }
        prop(k,ctx,'coil',-1.19,.02,.41,.84)
        prop(k,ctx,'cask',1.47,.02,-.57,.78)
        prop(k,ctx,'buoy',.87,.03,.59,.72)
        r('line',[-2.24,.97,-1.08],[-5.51,2.76,-2.59],.054)
        r('line',[2.24,.97,-1.08],[5.51,2.76,-2.59],.054)
      },0)
      cutter(11,-16,.72,1.12,-.36,1.16)
      shore.mole([[22,-23],[13,-24],[6,-20]],sea+2.41,3.09)
      shore.loft(14,-24,-6.46,-.26,6.18,5.2,1)
      shore.loft(21,-23,-6.43,.08,5.17,6.41,0)
      shore.spur(8,28,-5.33,.47,13,8.2,3)
      shore.loft(9,28,-5.16,-2.75,5.95,5.02,2)
      // 两翼斜入海峡。桥心向南留界灯窗口，低廊中央留出过桥茶棚的入口。
      shore.spur(31,-6,-.66,-1.04,12,8,3)
      shore.spur(34,2,-3.16,-1.44,10,6,5)
      shore.spur(31,9,-6.74,.47,10,4,6)
      shore.spur(21,-11,-4,.17,13,7,1)
      shore.spur(-26,-10,-1.45,.23,14,6,2)
      shore.spur(-17,-10,-5,-.23,9,8,4)
      handrail('inspection',[[-26.46,2.77],[-24.8,2.77]])
      cleats([[-24.28,2.64],[-21.52,2.64],[-19.67,2.64]],.28,1.13)
      apron(-22.04,0,2.37,0,5.17,1.06)
      for(let i=0;i<5;i++)o('hemp',-22.65,.13+i*.087,2.34,.47+.023*cos(i),.049,PI/2)
      r('hemp',[-22.21,.46,2.34],[-21.52,.47,2.64],.061)
      r('hemp',[-21.52,.47,2.64],[-21.57,.16,3.11],.061)
      r('hemp',[-21.57,.16,3.11],[-21.45,-3.85,3.41],.061)
      o('rusted',-21.45,-4.12,3.41,.29,.057)
      handrail('inspection',[[-15,2.78],[-13,2.78]])
      handrail('black_bank',[[13.38,2.83],[26.16,2.83]])
      handrail('meridian',[[-8.51,-2.89],[8.51,-2.89]])
      for(const u of sides){
        handrail('meridian',[[u*8.51,2.89],[u*4.15,2.89],[u*4.15,4.85],[u*1.63,4.85]])
        handrail('tidal_walk',[[u*1.19,-1.83],[u*4.87,-1.83],[u*6.88,3.11],[u*12.74,3.11]],'pitch')
        handrail('tidal_walk',[[u*5.93,6.77],[u*5.16,6.77],[u*3.12,.84],[0,.84]],'pitch')
        handrail('tea_pier',[[u*1.19,-3.16],[u*4.34,-3.16],[u*4.34,-6.86]],'pitch')
      }
      shore.mole([[31,19],[22,16],[12,19]],sea+1.83,2.6)
      shore.loft(20.5,17.75,sea+1.94,2.87,5.4,4.25,2)
      oil('toll',-17.4,0,2.55,-.2,-1,2.43)
      oil('bank',17.5,0,-2.46,0,1,2.31)
      chain('tidal_walk',-12,6.8,-5.4,6.8)
      chain('tidal_walk',6,6.8,12,6.8)
      item('tea_pier','kettle',3.31,-3.89,.76)
      boat('street.mooring.skiff',-8.4,-8.83,1.2,1.11)
      boat('street.mooring.barge',5,12,1.41)
      gauge(-8,7.21)
      shoal(19,-13,3.4,-1,4)
    },
    bridge_west(){
      quay('derrick','arch.quayEdge.quayWall.l6',4,13.82,.12,6.6,4.9)
      quay('fishing','arch.quayEdge.wetSteps.l6',-10.2,19.57,-.2,4.1,3.2)
      const watch=d.lots.find(l=>l.owner.endsWith('.watch_house'))
      const {x,z}=watch.door.threshold
      at(x,0,z,()=>{
        b('night',0,.063,-2.7,7.08,.12,5.38)
        for(const u of sides) {
          b('granitePier',u*3.38,.33,-2.7,.33,.66,5.38)
          b('salt',u*3.38,.7,-2.7,.39,.11,5.39)
          b('granitePier',u*2.24,.29,-.23,2.39,.58,.39)
          b('salt',u*2.24,.61,-.23,2.45,.09,.46)
          for(const v of [-.22,-2.6,-4.94])b('pitch',u*3.36,.63,v,.39,1.24,.4)
        }
        for(let j=-8;j<=8;j++)b('caulk',0,.145,-2.73+j*.29,6.45,.05,.28)
        // 门内是岗楼暂扣货物区，留空中央门道。上层退场后沿墙可见晾网与封存的行李。
        at(-2.84,.17,-2.41,()=>netCurtain(studio(k,ctx),3.35,1.67,.19),PI/2)
        for(const u of sides){
          prop(k,ctx,'seachest',u*1.93,.17,-1.05,.84)
          prop(k,ctx,'cask',u*2.34,.17,-2.33,.81)
          prop(k,ctx,'coil',u*1.58,.17,-2.2,.74)
          b('signal',u*1.92,1,-1.05,.38,.04,.89)
          b('sail',u*1.92,1.03,-1.05,.19,.03,.34)
        }
        for(let j=0;j<4;j++){
          b(j%2?'indigo':'tarpaulin',1.75,.32+j*.29,-3.48,2.31,.28,.84)
          for(const u of sides)b('line',1.75+u*.73,.32+j*.29,-3.48,.057,.29,.88)
        }
      },watch.yaw)
      // 举牌待检的围栏从西墙起，不越过中间门槛。
      berth('tally',9.12,0,-3.72,.56,(p,show)=>{
        bench(p,2.29,.8)
        show('ledger',.43,.94,.03,.71)
        show('lamp',-.86,.94,.04,.67)
        show('keys',-.37,.94,.1,.42)
        const {b,r}=p
        for(const u of sides)b('pitch',u*1.04,1.21,-.36,.15,2.42,.14)
        b('indigo',0,2.08,-.36,2.36,.59,.17)
        for(let i=-2;i<=2;i++)b('brasswork',i*.34,2.07,-.26,.15,.28,.03,0,0,.58)
        r('line',[-1,2.46,-.36],[1,2.46,-.36],.04)
      })
      hand('rigger',8.98,-2.55,'shoulder',true)
      const cx=11.25,cz=.12
      apron(cx,0,.05,0,2.04,1.82)
      // 仓背架在下水坡与弧阶之间的桩排上。临岸入口朝北，山墙朝东开验讫窗。
      berth('bond',3.73,0,3.77,PI/2,(p,show)=>{
        const {b,r,c,at}=p
        for(const x of [-2.19,0,2.19]){
          for(const z of [-2.91,.79])c('pitch',x,-3.92,z,.22,.33,8.1,8)
          b('pitch',x,-.38,-1.08,.33,.45,4.92)
        }
        b('caulk',0,-.13,-1,5.05,.26,5)
        b('kiln',0,2.96,-1.59,4.94,5.92,3.17)
        for(const x of [-2.37,0,2.37])b('pitch',x,3,.05,.2,6.06,.23)
        for(const y of [.28,3.01,5.84])b('salt',0,y,.06,5.06,.24,.23)
        for(const u of sides){
          sash(p,u*1.16,4.53,.1,1.24,1.64,u<0?'amber':'pane')
          b('zinc',u*1.34,6.49,-1.46,3.07,.19,4.1,0,0,-u*.44)
          b('caulk',u*1.15,1.53,.12,2.11,2.26,.28)
        }
        for(let j=0;j<9;j++)b('kiln',0,6+j*.135,-1.59,4.77-j*.54,.14,3.14)
        b('pitch',0,1.74,.31,3.53,1.52,.17)
        sash(p,-.95,1.78,.43,1.17,.93,'amber')
        b('caulk',0,.94,.69,4.16,.17,1.05)
        awning(p,4.92,3.02,1.43,'signal',11)
        show('customsPress',.91,1.03,.82,.68)
        show('ledger',-.84,1.03,.86,.66)
        show('lamp',1.91,1.46,.81,.65)
        at(2.42,0,-1.6,()=>{
          b('pitch',0,1.37,0,2.34,2.74,.23)
          b('caulk',0,1.27,.14,2.16,2.48,.13)
          sash(p,0,4.39,.12,1.78,1.59)
          for(const u of sides)r('pitch',[u,2.38,.23],[-u,.19,.23],.074)
        },PI/2)
      })
      // 独墩吊机向岸内回转，吊索末端对准上街接货车的轴心。
      c('granitePier',cx,sea/2-.75,5.37,1.63,1.86,6.04,9)
      c('salt',cx,-1.42,5.37,1.78,1.8,.29,9)
      harborPart(k,ctx,'derrick/wharf','lot',q=>{
        const {r,o}=studio(q,ctx)
        q.withTransform({x:cx,y:-1.28,z:5.37,yaw:PI,scale:.82},()=>harborCrane(q,ctx,0,0,0))
        for(const u of sides)r('line',[cx,.82*4.6-1.28,cz],[cx+u*.48,1.83,cz],.038)
        o('brasswork',cx,2.45,cz,.15,.047)
      })
      berth('truck',cx,0,cz,PI/2,(p,show)=>{
        freightCart(p,1.31)
        show('coil',0,.85,.22,.48)
      })
      haulLine(0,[[cx,cz],[14.1,.12],[16.7,-1.75],[21.9,-7.96]],1.46)
      chain('shoulder',13.28,.87,16.62,.87,2)
      cutter(17.8,11.7,-.29,.86,.36)
      item('shoulder','cask',16.68,.26,.74)
      item('shoulder','seachest',17.58,-.66,.66,.22)
      item('derrick','capstan',11.72,10.26,.64)
      item('derrick','coil',11.43,11.61,.59)
      oil('derrickEast',11.85,levels.derrick,8.61,-1,.28,2.1)
      // 东段用候检货亭收口，绕开阶首与岗哨的门扇。
      berth('toll',19.57,0,-2.35,-1.54,(p,show)=>{
        const {b,r}=p
        b('pitch',0,-.12,-.91,3.74,.27,3.47)
        for(const u of sides){
          for(const v of [-2.23,.26])b('caulk',u*1.62,1.51,v,.2,3.08,.21)
          b('pitch',u*1.62,1.26,-.96,.18,2.47,2.37)
          r('pitch',[u*1.64,1.99,.33],[u*.89,2.82,.33],.08)
        }
        b('kiln',0,1.48,-2.22,3.35,2.94,.28)
        b('zinc',0,3.12,-.96,3.9,.21,3.52,.15)
        b('caulk',0,.5,.22,3.42,.91,.74)
        awning(p,3.7,2.97,1.23,'indigo',9)
        sash(p,0,1.87,-2.01,2.01,.82,'amber')
        show('scale',.73,.97,.19,.71)
        show('seachest',-.72,.97,.19,.57)
      })
      hand('porter',cx-.61,-1.04,'shoulder',true)
      hand('pilot',18.35,-2.31,'shoulder')
      hand('sailor',10.37,10.81,'derrick')
      berth('landing-lamp',cx-1.5,0,.73,0,(p,show)=>{
        p.c('pitch',0,1.27,0,.068,.11,2.57,8)
        p.r('pulley',[-.12,2.42,.04],[.48,2.42,-.22],.047)
        p.r('line',[.39,2.42,-.19],[.39,2.21,-.19],.022)
        show('lamp',.39,1.82,-.19,.69)
      })
      taskLight('unload',cx-1.11,2.13,.54,.97,-.46)
      item('shoulder','capstan',-5,-2.84,.6)
      item('fishing','floatLine',-1,17.77,.9,.33)
      harborPart(k,ctx,'boat/-1','lot',q=>harborBoat(q,ctx,-1,sea,24,.13))
      boat('street.mooring.skiff',4,17.5,.31)
      gauge(-13.3,18.8)
      distantBeacon(-39,-40,1.18)
    },
    lighthouse_cliff(){
      // 塔下的角隅安装磨镜匠工作间，南向扇窗对着长阶。
      berth('grinding',4.31,0,-.15,0,(p,show)=>{
        const {b,c,r,o}=p
        for(const u of sides){
          b('granitePier',u*1.18,-2.72,-1.7,.61,5.92,2.86)
          b('salt',u*1.18,1.33,-.52,.26,3.19,.28)
          r('jade',[u*1.18,2.67,-.52],[0,4.01,-.52],.14)
        }
        b('granitePier',0,-.13,-1.17,3.39,.36,2.86)
        b('salt',0,1.39,-2.01,2.79,2.86,1.22)
        b('zinc',0,3.06,-1.58,3.38,.23,3.47,.18)
        sash(p,0,1.92,-1.33,1.74,1.11)
        o('brasswork',0,2.43,-.41,.53,.081)
        bench(p,2.41,.98)
        show('loupes',-.41,.94,0,.69)
        show('lamp',.79,.94,.09,.63)
      })
      apron(4.31,0,.78,0,3.21,1.46)
      hand('pilot',4.06,1.14,'rim')
      hand('rigger',7.46,2.42,'rim',true)
      taskLight('grinding',5.07,1.38,.09,-.51,.67)
      for(const [x,z] of [[2.18,-1.71],[2.64,-3.12],[5.67,-4.56]]) {
        shore.rock('boulder.m',x,sea-.7,z,3.5,-sea+1.94,4.46,x)
        place('nature.shrub.fern',x,.72,z,.54)
      }
      // 岬外的高岸沿西南向东折回。东边是两片斜向的断层，给崖阶桥留一道风口。
      ridge([[-49,12,1,32,23,1.47],[-38,37,4,34,20,.96],[-16,51,7,32,26,-.6],
        [6,61,-1,27,21,.3],[26,56,4,36,18,-.34],[47,39,1,38,27,.74],
        [53,13,-4,22,25,.36]])
      // 北面岩脊由层理相叠的断崖合围，肩部出露碎岩和少量风剪松。
      const fault=[[-47,7,3],[-52,-13,9],[-43,-29,5],[-28,-43,8],[-14,-47,12],
        [4,-54,5],[23,-49,8],[37,-42,2],[47,-29,6],[48,-11,1],[53,1,-5]]
      for(let j=1;j<fault.length;j++){
        const [x,z,y]=fault[j-1],[u,v,h]=fault[j],angle=Math.atan2(z-v,u-x)
        const w=Math.hypot(u-x,v-z),top=(y+h)*.5
        shore.spur((x+u)/2,(z+v)/2,top,angle,w*1.32,15+3*cos(j),j+6)
        shore.rock('rubble.l',x,y-6.4,z,w*.94,6.7+2*sin(j),11.3,angle+.17)
        if(j%3!==1)for(let n=0;n<3;n++){
          const t=.26+.17*n
          place('nature.tree.pine.a',x+(u-x)*t,top-.81,z+(v-z)*t,angle+n,
            {scale:.79+.24*cos(j*2+n),lod:1})
        }
      }
      // 高低两座货台夹住卷扬桥的转台。货船在低堤外侧，长桅和帆桁露出屋脊。
      shore.spur(3.56,23,-.91,-.37,7.9,8.22,4)
      shore.spur(-3.53,28.1,-5.38,.61,12,9,1)
      shore.spur(-12.69,31.87,-8.2,.51,14,10,2)
      shore.loft(-3.42,28.2,-5.19,2.83,5.23,5.27,0)
      shore.loft(-10.42,31.31,-8.11,2.63,6.35,7.24,3)
      shore.loft(-19,29.57,-9.48,2.2,5.91,6.21,1)
      shore.spur(-23.7,23.62,-7.43,-1.01,14,10,3)
      shore.loft(-24.26,22.33,-7.42,1.82,5.16,5.68,2)
      shore.spur(32.61,18.51,-9.12,1.12,15.4,9.3,0)
      shore.spur(27.8,25.64,-10.32,.62,14.1,8.6,3)
      shore.loft(30.2,21.38,-9.54,3.96,6.93,5.5,2)
      shore.loft(26.31,26,-10.17,3.6,5.17,6.09,0)
      shore.loft(35.91,17.68,-9.02,4.11,5.63,6.9,1)
      harborPart(k,ctx,'derrick/13.2','lot',q=>q.withTransform({x:13.2,y:-11.36,z:24.04,scale:1.37},()=>harborCrane(q,ctx,0,0,-.49)))
      festoon([15.77,-8.38,17.22],[26.8,-10.22,22.1])
      cutter(17.54,36.6,1.2,1.69,-.85,1.84)
      shore.spur(31.7,38.4,-13.17,.52,15,13,1)
      shore.loft(29.43,38.14,-13.07,3.67,6.57,7.29,1)
      shore.loft(36.39,35.71,-13.05,3.49,5.94,7.92,3)
      shore.loft(1,44,-12.59,2.64,6.4,8.11,2)
      shore.loft(-6.31,42.16,-11.9,3.3,5.18,5.17,0)
      // 透镜工场背后的采光井和岩壁。石脚伸进岩坡，挑窗向内海敞开。
      shore.spur(20.71,-17.5,-7.27,.21,16,9.76,2)
      shore.spur(13.2,-22.7,-5.94,-.57,12,9.6,3)
      shore.loft(19.37,-17.25,-7.11,-.67,5.7,6.03,1)
      shore.loft(25.82,-15.21,-8.22,-.94,5.02,7.77,3)
      shore.loft(12.94,-21.78,-5.91,-.12,6.01,5.28,0)
      shore.spur(27.74,10.62,-4.94,.46,13.35,9.64,2)
      shore.spur(22.6,12.37,-7.76,.16,11.4,8.14,0)
      shore.rock('boulder.l',24.15,-22.4,8.92,11.87,16.12,9.22,.56)
      harborPart(k,ctx,'derrick/23.64','lot',q=>q.withTransform({x:23.64,y:-7.71,z:13.66,scale:.91},()=>harborCrane(q,ctx,0,0,-1.65)))
      // 西肩从灯芯铺降到炉背。避开炉门外的 13–18 m 石路，桥下可见油库和港湾。
      shore.spur(-17,-8,-1.6,-1.34,14,9,2)
      shore.spur(-18.6,2.6,-3.7,-1.5,13,9,0)
      shore.spur(-15.8,11,-5.4,-1.26,10,7,3)
      shore.spur(-13.2,18.4,-8.2,-.67,12,9,1)
      shore.spur(-7.5,22.2,-12.8,-.28,9,8,4)
      shore.loft(-15.55,17.32,-8.2,2.31,5.12,4.8,0)
      shore.loft(-9.8,22,-12.45,2.76,5.8,5.91,1)
      shore.loft(-3.8,24.1,-14.62,2.89,4.6,7.13,2)
      // 从南侧高炉阶回看两段连续的鱼油库和潮标，东南角留出下穿栈桥的水巷。
      shore.spur(13.6,10,-3.61,1.13,12,7,5)
      shore.spur(16.4,17.3,-8.45,.92,14,8.6,3)
      shore.spur(12.1,23.3,-11.51,.39,11,8,2)
      shore.spur(18.6,26.4,-17.75,.52,13,9,1)
      shore.loft(14.3,20.65,-9.12,3.48,6.01,4.88,1)
      shore.loft(20.6,17.92,-10.75,3.91,5.5,6.9,3)
      shore.loft(9.79,25.89,-13.7,3.66,4.33,5.66,0)
      shore.mole([[25,23],[23,29],[14,32]],sea+3.31,3.6)
      // 风隙中间的岩肩承托两跨。修配所下方的斜撑与桥头值守屋错开。
      shore.spur(23.76,-3.7,-4.76,1.14,13.8,9,4)
      shore.spur(27,4.6,-5.84,.52,12,8.6,6)
      shore.spur(32.8,5,-.64,-1.07,13.2,10.4,0)
      shore.loft(26.21,-3.12,-5.07,-1.25,5.34,4.81,2)
      shore.loft(32.6,10.26,-3.62,4.19,5.7,6.25,0)
      // 东向栈桥第一跨的验船信号架与架下岩肩。两座石脚避开木面和侧栏。
      shore.spur(18.75,2,-2.28,-.2,7.7,8.3,3)
      harborPart(k,ctx,'signal/approach','lot',q=>{
        const {at,b,o,r}=studio(q,ctx)
        at(18.75,0,2,()=>{
          for(const u of sides){
            b('granitePier',0,-1.77,u*1.99,1.35,5.78,1.1)
            b('salt',0,1.15,u*1.92,1.48,.27,1.21)
            b('pitch',0,2.78,u*1.92,.43,3.14,.43)
            r('pitch',[0,2.33,u*1.92],[0,3.83,u*.54],.15)
            b('amber',-.32,2.12,u*1.92,.29,.57,.32)
            b('pitch',-.32,2.49,u*1.92,.41,.19,.46)
          }
          b('pitch',0,3.94,0,.57,.44,5.16)
          b('rusted',0,4.23,0,.79,.18,5.52)
          b('signal',0,3.32,0,.13,.84,1.73)
          o('brasswork',-.12,3.34,0,.31,.066,0,PI/2)
        },-Math.atan2(4,19))
      })
      shore.rock('rubble',-13.3,-.54,6.84,3.9,.87,1.82,-.37)
      shore.rock('boulder.m',11.1,-1.73,5.25,2.83,2.04,1.99,.88)
      handrail('rim',[[.45,5.87],[4.73,5.87]])
      handrail('rim',[[7.37,5.87],[9.81,5.87],[12.56,2.4]])
      handrail('oil_cellar',[[-4.52,17.87],[4.78,17.87]])
      handrail('oil_cellar',[[7.3,17.87],[10.82,17.87],[10.82,15.65]])
      handrail('prism',[[15.19,-4.79],[15.19,-3.16],[19.74,-3.16],[19.31,-6.37]],'pitch')
      oil('rim',6.9,levels.rim,5.57,-.8,-.6,2.25)
      oil('cellar',1.1,levels.oil_cellar,17.54,0,-1,1.86)
      oil('prism',15.53,levels.prism,-3.37,.7,-.7,1.92)
      chain('rim',-16.6,1.8,-14,7.59)
      chain('lantern',-4.74,-11.75,-4.05,-7.45,2)
      // 测光台的石鼓逐层内收。螺杆接镜盘两耳，手轮和读针朝磨镜匠。
      at(9.48,0,1.04,()=>{
        for(let i=0;i<3;i++)c(i===1?'granitePier':'salt',0,.085+i*.17,0,1.57-.24*i,1.61-.24*i,.17,12)
        for(const u of sides){
          b('jade',u*.87,1.16,0,.15,1.29,.27)
          r('brasswork',[u*.87,1.84,0],[u*1.01,1.84,0],.13)
          r('pulley',[u*.87,.54,.6],[u*.87,1.7,0],.07)
        }
        prop(k,ctx,'lens',0,.51,0,.89)
        r('brasswork',[-1.01,1.84,0],[-1.24,1.06,.86],.073)
        b('granitePier',-1.24,.11,.85,.45,.22,.48)
        prop(k,ctx,'valve',-1.24,.02,.85,.77)
        prop(k,ctx,'gauge',1.23,.17,.61,.47)
      },-.27)
      // 隧道口两边的短挡墙沿旧崖沿收头，风剪蕨丛长在墙脚与碎石间。
      for(const [x,z,yaw,w,h] of [[2.59,5.91,0,4.42,.48],[8.66,5.91,0,2.64,.67],[11.24,4.19,.9,4.44,.54]]){
        at(x,0,z,()=>{
          b('granitePier',0,h/2-.71,0,w,h+1.42,.54)
          b('salt',0,h,0,w+.05,.12,.61)
          for(const u of sides)b('granitePier',u*(w*.5-.24),-.28,.26,.39,1.3,.33)
        },yaw)
      }
      for(const [x,z,yaw,s] of [[1.32,5.46,.23,1.36],[2.12,5.45,1.6,.7],[9.21,5.29,1.48,1.02],[10.16,4.85,.83,1.25],[10.79,4.03,.02,.72]])
        place('nature.shrub.fern',x,-.04,z,yaw,{scale:s})
      // 炉门是堤墙的豁口。两翼回折咬住崖脚，梯面两侧各留出半幅净宽。
      harborPart(k,ctx,'cellar/arch','lot',q=>{
        const {at,b,c,r}=studio(q,ctx)
        const y=levels.oil_cellar
        // 模型锚点在 +Z 门脸，券洞向 -Z 延伸。缩短券腹避开向上爬升的踏步。
        q.addModel('arch.passageArch.embankment.w4',{x:6,y,z:15.55,w:4.42,h:4.63,d:1.92,lights:false})
        at(6,y,14.59,()=>{
          for(const sign of sides) {
            const reach=sign>0?3.31:1.24
            const x=sign*(2.09+reach*.5)
            b('granitePier',x,1.07,-.44,reach,4.15,2.38)
            b('salt',x,3.22,-.44,reach+.11,.23,2.53)
            b('granitePier',sign*2.28,1.75,-1.04,.63,4.07,.81)
            b('salt',sign*2.28,3.84,-1.04,.76,.24,.97)
            c('pulley',sign*2.28,4.11,-1.29,.086,.14,.46,8)
            b('amber',sign*2.28,4.46,-1.29,.24,.41,.24)
            b('pitch',sign*2.28,4.71,-1.29,.39,.14,.39)
            b('zinc',0,4.87,sign*.67,4.63,.19,1.53,sign*.43)
            r('brasswork',[-2.37,4.55,sign*1.36],[2.37,4.55,sign*1.36],.072)
          }
          b('jade',0,5.19,0,4.84,.19,.26)
          for(let j=0;j<4;j++)b('pitch',0,4.65+.13*j,0,4.44,.15,1.95-.45*j)
        })
      })
      for(const side of sides) {
        const x=6+side*2.82
        place('nature.cliffFace.ledge.h6',x,-1.32,10.91,-side*PI/2,
          {w:7.24,d:1.46,h:6.11,remap:{moss:'sylvaneMossFoot',ochreCliff:'blackwellShale'}})
        shore.rock('boulder.l',6+side*2.65,-6.78,8.02,3.6,5.68,5.83,.18*side)
      }
      // 崖顶只铺薄草皮。岩架沿三段折边压入崖体，湿石、碎屑在低处收口。
      for(const [x,z,yaw,w,shape] of [[-10.78,8.76,-.28,7.13,'convex'],[-3.74,7.86,.52,7.72,'ledge'],[1.95,5.9,0,4.1,'concave']]){
        place('nature.cliffFace.'+shape+'.h6',x,-.12,z,yaw,{h:4.69,w,d:2.36,
          remap:{moss:'sylvaneMossFoot',ochreCliff:'blackwellShale'}})
      }
      shore.rock('rubble.l',-2.82,-4.76,12.98,4.51,.87,1.62,.12)
      for(let i=0;i<4;i++)place('nature.shrub.grassTuft',-8+i*2.2,levels.rim,7.65-i*.57,i)
      for(const z of [-8,-4])r('pulley',[10,-7,z],[17,-.3,z],.26)
      shoal(-6,27,2.1,1.2,5)
      harborPart(k,ctx,'boat/22','lot',q=>harborBoat(q,ctx,22,sea,38,.83,'barge'))
    },
    cliff_stairs(){
      // 笼门东侧的候梯壁龛收发绞盘票，沿梯井两面挂候班牌和配重。
      berth('tenders',-8.86,0,14.44,0,(p,show)=>{
        const {b,c,r}=p
        b('granitePier',0,1.62,-1.1,3.22,3.51,2.18)
        b('zinc',0,3.49,-.44,3.64,.31,3.92,.24)
        for(const u of sides){
          b('pitch',u*1.46,1.64,.22,.23,3.29,.41)
          r('pitch',[u*1.44,1.91,.31],[u*1.44,3.04,1.33],.079)
        }
        b('caulk',0,.89,.51,3.06,.18,1.17)
        sash(p,0,1.77,.14,1.99,1.21,'amber')
        show('bell',.88,2.43,1.04,.57)
        show('ledger',-.39,.99,.65,.68)
        show('lamp',-1.06,.99,.59,.56)
        c('pulley',0,sea/2,-1.24,.81,1.47,-sea,8)
      })
      apron(-8.83,0,15.37,0,3.59,1.88)
      hand('rigger',-8.74,16,'drip')
      hand('porter',-11.49,17.71,'drip',true)
      taskLight('tenders',-9.95,1.66,15.08,.76,.78)
      berth('braids',-13.48,0,18.16,1.49,(p,show)=>{
        netCurtain(p,3.21,2.21,.33)
        show('coil',1,.06,.46,.7)
      })
      // 谷口外是分级盐栈与修船湾。中间水道沿关税街引道打开，北侧顺崖顶向下错落。
      ridge([[-47,26,7,22,18,.94],[-34,48,3,33,19,.55],[-13,55,6,24,20,.43],
        [6,59,-1,27,16,-.33],[32,50,5,24,18,-.54],[42,24,4,25,18,1.2]])
      shore.spur(-26,35,-6.1,-.42,15,11,2)
      shore.loft(-25.91,34.36,-6.04,2.25,6.11,6.4,0)
      shore.loft(-30.94,29.53,-6.8,2.5,5.46,8.12,3)
      shore.spur(-7.16,44.8,-6.38,.36,17,8,3)
      shore.loft(-8.64,44.95,-6.3,3.04,6.21,6.38,1)
      shore.loft(-2.22,44.4,-6.18,3.52,5.2,7.85,2)
      shore.mole([[-27,41],[-20,42],[-13,40]],-8.41,3.4)
      harborPart(k,ctx,'derrick/-18','lot',q=>q.withTransform({x:-18,y:-8.23,z:41.6,scale:1},()=>harborCrane(q,ctx,0,0,2.68)))
      festoon([-21,-6.42,30.5],[-9.5,-9.01,33.41])
      shore.spur(25,34,-5.81,1.11,14,10,1)
      shore.loft(25,34,-5.6,4.12,5.06,7.31,2)
      shore.loft(27.17,28.14,-7.89,4.68,6.15,5.39,1)
      cutter(18.19,35.76,-1.39,.94,.13,1.59)
      // 关税街的查验门横跨谷口石道，两翼立在路肩以外的岩座上。
      at(.75,-1.125,30.25,()=>{
        for(const sign of sides){
          const z=sign*2.27
          c('granitePier',0,-5.58,z,.73,1.37,15.39,8)
          c('salt',0,1.99,z,.91,.93,.32,8)
          c('granitePier',0,2.73,z,.65,.73,1.23,8)
          c('jade',0,4.31,z,.05,1.05,2.02,8)
          b('amber',-.69,2.74,z,.17,.77,.42)
          r('pitch',[0,2.06,z],[0,3.56,sign*.67],.13)
        }
        b('pitch',0,3.74,0,.61,.42,4.54)
        b('zinc',0,4.01,0,.85,.21,4.51)
        b('brasswork',-.35,3.66,0,.12,.11,3.4)
      },-Math.atan2(25,35))
      oil('landing',-6.2,levels.drip,20.28,-1,-.2,2.68)
      oil('cage',-10.37,levels.drip,15.84,.42,1,2.51)
      oil('steam',5.3,levels.steam,8.27,1,0,2.26)
      oil('braid',-6.43,levels.braid,-.28,-1,0,2.53)
      oil('croft',6.21,levels.croft,-11.01,1,0,2.32)
      oil('crest',-5.04,levels.crest,-18.12,-.72,-.6,2.21)
      for(const [key,x,z,yaw,shape] of [['drip',-14.8,17,-1.69,'ledge'],['steam',13.7,6,1.19,'convex'],
        ['braid',-14.42,-1,-1.66,'cave'],['croft',14,-13,1.25,'overhang'],['crest',-8,-23.82,PI,'concave']]) {
        const y=levels[key]
        harborPart(k,ctx,'outcrop/'+key,'lot',q=>{
          q.addModel('nature.cliffFace.'+shape+'.h12',{x,y:y-.23,z,yaw,w:8.61,h:y-sea+.4,d:4.15,
            remap:{moss:'sylvaneMossFoot',ochreCliff:'blackwellShale'},lights:false})
          q.addModel('nature.shrub.fern',{x:x+sin(yaw),y:y-.34,z:z+cos(yaw),yaw,scale:.84,lights:false})
        })
      }
      // 谷口两侧高低船铺接实通关税街的石路。路中轴 (-8,24) → (27,49) 全程留空。
      shore.spur(-18.4,24,-2.64,-1.08,13,7.4,3)
      shore.spur(-19.5,32.14,-7.6,-.42,14.6,8,1)
      shore.spur(-9.67,36,-9.6,.12,12,7.45,4)
      shore.spur(.78,38,-7.23,.64,13,7.37,5)
      shore.spur(4.35,23.15,-5.88,.09,11.7,6.5,2)
      shore.spur(14.13,26,-8.96,.43,12.3,7,3)
      shore.loft(-20.83,28.84,-6.53,2.58,5.8,4.89,2)
      shore.loft(-15.24,33.9,-7.61,2.86,5.59,5.92,1)
      shore.loft(-9.2,35.96,-9.1,3.04,6,6.48,0)
      shore.loft(-3.1,36.86,-8.15,3.29,5.48,4.89,3)
      shore.loft(4.23,23.25,-5.71,-1.12,5.36,4.31,0)
      shore.loft(10.31,23,-7.53,-.36,5.73,6.97,1)
      shore.loft(16.47,25.98,-9.11,-.63,5.92,5.36,2)
      // 折返阶背后的晒网工坊沿东崖升高，挑窗在斜桥以下，远檐露出阶与蒸汽摊之间。
      shore.spur(18.85,4.11,.12,1.23,10,7.1,1)
      shore.loft(18.64,3.04,.18,-1.39,6.82,6.25,2)
      shore.loft(18.5,16,-3.35,-1.68,5.33,7.07,0)
      shore.loft(12.87,17.84,-5.82,-2.24,4.48,6.4,3)
      shore.mole([[-20.2,26.5],[-14.8,28.31],[-11.7,28.13]],-5.1,2.56)
      shore.mole([[18.2,29.03],[16.33,33.48],[10.58,32.27]],sea+2.68,3)
      slipway(-12.44,22.42,-.26,-.33,2.1,-4.89)
      cutter(-6.93,30.47,1.17,.82,-1.02,1.72)
      harborPart(k,ctx,'boat/6.34','lot',q=>harborBoat(q,ctx,6.34,sea,28.99,-.54))
      boat('street.mooring.skiff',-2.13,20.3,.35,.96)
      handrail('drip',[[-14,21.78],[-13.65,21.92]])
      handrail('drip',[[-11.04,22.86],[-9.68,23.31]])
      handrail('drip',[[-6.53,21.82],[-5.98,21.06]])
      handrail('drip',[[-5.17,19.92],[-5.17,17.51]])
      handrail('cage',[[-14.79,13.67],[-14.79,10.16],[-12.12,10.16]],'rusted')
      handrail('crosspiece',[[-11.53,-6.23],[-11.82,-10.81],[-8.95,-10.81]],'rusted')
      item('steam','chowder',7,5.65,.8)
      item('braid','floatLine',-9,3.74,.73)
      item('croft','scope',10,-6.5,.8)
      chain('crest',-7,-17.15,-3,-17.15,2)
      distantBeacon(-13,-46,1.11)
    },
    customs_row(){
      // 关税街临水边是伸出堤外的验货廊，另一边在报社与账房间搭了分票窗。
      berth('weights',10.33,0,3.52,PI-.38,(p,show)=>{
        const {c,b,r,at}=p
        for(const u of sides){
          const x=u*2.32
          c('granitePier',x,-3.72,-1.54,.53,.84,7.64,8)
          r('caulk',[x,-2.7,-1.54],[x,-.24,-3.42],.17)
          for(const z of [-2.83,.12]){
            b('pitch',x,1.47,z,.24,3.19,.25)
            r('pitch',[x,1.96,z],[x*.66,3.06,z],.09)
          }
          b('zinc',0,3.41,-1.38+u*.94,5.43,.18,2.25,u*.43)
        }
        b('caulk',0,-.17,-1.42,5.06,.32,3.57)
        b('kiln',0,1.53,-2.76,4.76,3.23,.34)
        b('pitch',0,2.98,0,4.91,.23,.3)
        for(const u of sides)sash(p,u*1.13,1.68,-2.51,1.39,1.7,u===1?'amber':'pane')
        at(-.74,0,-.23,()=>bench(p,2.51))
        show('scale',-.93,.95,-.23,.84)
        show('seachest',1.43,.02,-.45,.76)
        show('ledger',.02,.93,-.08,.54)
        show('lamp',-1.9,.95,.06,.76)
        for(let i=-3;i<=3;i++)b(i===0?'signal':'indigo',i*.61,2.62,.16,.59,.65,.085)
      })
      berth('writs',14.89,0,-3.77,-.06,(p,show)=>{
        const {b,r}=p
        b('kiln',0,2.73,-1.41,4.22,5.46,2.79)
        for(const u of sides){
          b('pitch',u*2,2.71,.05,.17,5.44,.24)
          sash(p,u*.92,4.29,.04,1.22,1.45)
          b('pitch',u*1.76,1.44,.08,.53,2.45,.36)
          r('brasswork',[u*1.73,2.81,.17],[u*1.73,2.49,1.06],.037)
        }
        b('zinc',0,5.58,-1.44,4.64,.21,3.82,.23)
        b('pitch',0,1.54,.12,2.99,1.78,.21)
        b('caulk',0,.96,.52,3.58,.15,1.08)
        for(let j=-3;j<=3;j++){
          b('sail',j*.37,1.91,.26,.316,.63,.032,0,0,.045*sin(j*4))
          for(let i=0;i<3;i++)b('pitch',j*.37,2.04-i*.125,.281,.24,.029,.019)
        }
        awning(p,4.54,3.06,1.38,'jade',9)
        show('customsPress',-.71,1.05,.52,.65)
        show('tubes',.68,1.05,.49,.49)
        show('lamp',1.46,1.05,.76,.63)
        // 挑灯固定在分票窗的檐下，架与灯跟店面一起退让。
        r('pitch',[-1.27,3.49,0],[-1.27,3.49,2.27],.065)
        r('brasswork',[-1.27,4.08,0],[-1.27,3.5,1.9],.044)
        r('line',[-1.27,3.49,2.27],[-1.27,3.13,2.27],.037)
        show('lamp',-1.27,2.19,2.27,.78)
      })
      apron(10.21,0,2.67,-.38,4.76,1.89)
      haulLine(0,[[5,1.67],[7,1.04],[11,.24],[16,-.57],[20,-.52],[25,-.93]])
      hand('pilot',14.23,-2.01,'boulevard')
      hand('porter',10.35,1.96,'boulevard',true)
      hand('sailor',9.34,2.71,'boulevard')
      taskLight('weights',12.05,1.61,2.84,-.71,-.36)
      oil('inspection',7.12,levels.boulevard,-.81,.58,.81,2.28)
      place('arch.passageArch.single.w4',-16.6,levels.unload,13.25,1.03,{w:4.1,d:5.1,h:4.63})
      quay('unload','arch.quayEdge.fingerPier.l6',2.55,20.08,0,5,4.8)
      // 落磅、核封、记账沿车轨依次展开。固定木秤台封住实物孔，留出背后进报社的横道。
      b('granitePier',17.62,-3.94,1.175,3.64,7.9,1.42)
      apron(17.62,.02,1.175,0,3.63,1.42)
      at(17.62,.08,1.175,()=>{
        b('pulley',-.59,.1,0,2.21,.2,1.23)
        for(const u of sides){
          b('brasswork',-.59,.22,u*.52,2.16,.043,.067)
          prop(k,ctx,'cask',-.57+u*.47,.21,0,.82)
        }
        b('pitch',.63,1.02,.36,.23,2.07,.24)
        b('brasswork',.32,1.96,.36,1.74,.1,.16,0,0,-.08)
        for(let i=0;i<13;i++)b('pitch',-.34+i*.11,2.02-i*.009,.266,.032,i%3?.055:.113,.032)
        r('line',[1.09,1.92,.36],[1.09,1.18,.36],.029)
        c('rusted',1.09,1.16,.36,.16,.25,.29,8)
        prop(k,ctx,'seachest',1.17,0,-.19,.51,PI)
        prop(k,ctx,'ledger',1.21,.52,-.23,.61)
        prop(k,ctx,'lamp',.64,2.05,.36,.61)
      })
      hand('porter',15.27,1.1,'boulevard')
      hand('rigger',19.98,1.21,'boulevard',true)
      light(d.id+'/work/seal',[18.26,2.46,1.535],0xffc98a,1.32,7,.014,1.7,
        {kind:'lamp',drop:2.46,pool:3.33,surface:d.id+'.s.boulevard'})
      // 分票窗已有台灯。上方添一盏伸到街心的挑灯，照亮遮檐与过磅人的正面。
      light(d.id+'/work/writs',[13.49,2.61,-1.57],0xffcb90,1.55,8,.012,1.6,
        {kind:'wall',drop:2.61,pool:4,surface:d.id+'.s.boulevard'})
      item('unload','anchor',6.92,13.13,.82)
      item('exchange','flag',5,-8.67,1.36)
      item('vault','seachest',-25,13,.72)
      chain('boulevard',-15,4.84,-5,4.84)
      // 账房至分票窗之间的斜岸，留开灯座与两栋门前。
      cleats([[5.64,-.93],[6.69,-1.16]],.14,.84)
      cleats([[7.95,-1.54],[9.92,-2.12],[11.83,-2.72]],.24)
      cleats([[12.93,-3.04],[14.62,-3.57]],.17,.85)
      for(const [x,z,w] of [[8.93,-1.85,2.48],[10.94,-2.43,1.96],[13.8,-3.32,2.22]]){
        b('granitePier',x,-.19,z,w,.53,.44,0,.291)
        b('salt',x,.081,z,w,.085,.46,0,.291)
      }
      boat('street.mooring.barge',-5,20,1.66,1.48)
      boat('street.mooring.ferry',13,18,1.85)
      gauge(1,20.4)
    },
    merchant_terrace(){
      // 南沿两片货棚错层露出屋面，中间让开升降桥。
      shore.loft(-12.3,22.8,-6.93,2.95,6.3,4.7,1)
      shore.loft(3.8,20.2,-6.69,2.92,5.4,4.37,2)
      // 导航课的观星台和学堂立面相望，低处给吊笼桥留下整道通廊。
      berth('orrery',-7.87,0,14.08,2.88,(p,show)=>{
        const {b,r,c,o}=p
        c('night',0,.13,0,1.21,1.36,.26,10)
        c('salt',0,.37,0,.81,1.22,.24,10)
        c('jade',0,1,0,.46,.82,1.12,10)
        c('brasswork',0,1.53,0,.89,.68,.13,12)
        for(const [angle,yaw] of [[0,0],[.46,1.18],[1.42,.54]])o('brasswork',0,2.26,0,.99,.054,angle,yaw)
        r('pitch',[-.39,1,0],[.48,3.54,0],.059)
        p.s('jade',0,2.28,0,.42)
        b('indigo',0,1.19,.69,.46,.78,.09)
        show('compass',0,1.27,.79,.46)
      })
      berth('pilot-book',-4.31,0,10.83,-.12,(p,show)=>{
        const {b,r,c}=p
        bench(p,3.6,1.08)
        for(const u of sides){
          b('pitch',u*1.68,1.71,-.48,.13,3.44,.15)
          r('caulk',[u*1.61,2.46,-.47],[u*1.03,3.26,-.46],.079)
        }
        b('pitch',0,3.24,-.45,3.53,.27,.19)
        for(let i=-2;i<=2;i++) {
          b(i%2?'indigo':'coral',i*.62,2.66,-.44,.53,1.19,.044)
          b('sail',i*.62,2.79,-.4,.29,.29,.046,0,0,PI/4)
        }
        show('chart',-.41,.94,.06,.83)
        show('sextant',.83,.94,.07,.72)
        show('lamp',-1.43,.94,.11,.71)
      })
      // 避开向南下行的升降桥。沿街填实原挑楼底下的空洞，开两扇窄窗。
      berth('pilots',-9.71,0,16.42,2.88,(p,show)=>{
        const {b,r}=p
        b('pitch',0,1.37,-1.13,3.44,2.77,2.31)
        for(const u of sides)sash(p,u*.78,1.49,.07,.88,1.34,'amber')
        b('zinc',0,2.72,.36,3.71,.16,1.43,.32)
        show('flag',1.31,2.58,.75,.68)
      })
      berth('canal-inn',1.83,0,16.48,2.88,(p,show)=>{
        const {b,c}=p
        for(const u of sides)c('granitePier',u*1.46,sea/2,-1.67,.42,.66,-sea+.13,8)
        b('granitePier',0,-.17,-1.42,4.21,.41,3.11)
        b('kiln',0,2.23,-1.59,3.88,4.44,2.92)
        sash(p,0,3.39,0,2.36,.98)
        // 挑楼背面临升降桥，侧窗下的木托接住顺坡屋面。
        for(const u of sides){
          p.at(1.94*u,0,-1.64,()=>sash(p,0,2.08,0,1.21,1.49),u*PI/2)
          b('pitch',u*1.86,2.25,-2.98,.19,4.55,.21)
          p.at(u*.87,0,-3.08,()=>sash(p,0,2.72,0,1.01,1.52),PI)
          p.r('caulk',[u*1.72,3.61,-3.05],[u*1.72,4.83,-3.19],.082)
        }
        b('pitch',0,4.76,-3.04,3.91,.79,.18)
        b('caulk',0,1.23,-3.08,3.94,.16,.16)
        awning(p,3.97,2.89,1.21,'indigo',9)
        b('pitch',0,1.26,0,3.01,1.93,.24)
        b('caulk',0,.88,.52,3.35,.14,1.06)
        b('zinc',0,4.69,-1.38,4.14,.21,3.8,.24)
        show('modelBoat',.38,.96,.62,.62)
        show('lamp',-1.29,.96,.55,.76)
      })
      apron(-4.31,0,11.06,-.12,3.78,1.82)
      apron(-2.12,0,16.51,-.24,2.54,1.34)
      hand('pilot',-4.81,11.89,'palms',true)
      hand('sailor',-6.04,14.22,'palms')
      hand('porter',1.74,14.61,'palms')
      const base=levels.palms
      // 北缘验货台西端落三级，坡底可直过吊笼桥。低台、秤和车同街区材质合批。
      at(2.47,base,11.12,()=>{
        b('granitePier',0,-.1,0,3.31,.9,1.87)
        b('salt',0,.36,0,3.39,.14,1.93)
        for(let i=0;i<3;i++){
          const h=.14*(3-i)
          b('granitePier',-1.88-i*.38,h/2,0,.38,h,1.87)
          b('salt',-1.91-i*.38,h-.029,0,.38,.06,1.93)
          b('pitch',0,.14+i*.11,-.98,3.32,.105,.13)
        }
        for(const x of [-1.54,0,1.54])b('pulley',x,.26,-1.06,.11,.53,.12)
      })
      at(2.52,base+.43,10.89,()=>{
        const show=(name,...params)=>prop(k,ctx,name,...params)
        bench({b,r},3.14,1.01,.74)
        // 双盘秤，一侧是铜砝码，另一侧剖开扎口的香料袋。
        b('indigo',.64,.74,.06,1.76,.063,1.01)
        b('indigo',.64,.48,.56,1.76,.54,.061)
        for(let j=-2;j<=2;j++)b('brasswork',.64+.34*j,.3,.6,.14,.14,.035,0,0,PI/4)
        c('pulley',.53,1.29,.04,.055,.1,1.08,8)
        b('brasswork',.53,1.8,.04,1.66,.067,.092,0,0,-.09)
        o('brasswork',.53,1.9,.04,.128,.029)
        for(const u of sides){
          const x=.53+.72*u,y=1.14-.065*u
          for(const a of [0,2.09,4.19])r('hemp',[x,y+.66,.04],[x+.31*cos(a),y,.04+.31*sin(a)],.019)
          c('brasswork',x,y,.04,.345,.22,.11,12)
          if(u<0)for(let i=-1;i<=1;i++)c('pulley',x+i*.17,y+.14,.04,.061,.086,.18+.06*i,8)
          else {
            c('sail',x,y+.16,.04,.19,.237,.21,8)
            c('coral',x,y+.28,.04,.11,.18,.067,8)
          }
        }
        show('ledger',-.82,.75,.17,.45,.23)
        b('pitch',-1.45,1.46,.34,.084,1.45,.097)
        r('brasswork',[-1.48,2.17,.34],[-1.03,2.17,.34],.047)
        r('brasswork',[-1.46,1.83,.34],[-1.11,2.16,.34],.033)
        show('lamp',-1.04,1.31,.34,.65)
      },PI-.11)
      light(d.id+'/work/sextant',[3.41,base+2.11,10.68],0xffc078,1.74,7.6,.013,1.7,
        {kind:'lamp',main:true,drop:2.11,pool:3.06,surface:d.id+'.s.palms'})
      dockHand(k,ctx,'rigger',2.44,base+.43,11.74,true)
      haulLine(base,[[4.9,10.52],[5.32,11.72],[5.98,12.88],[7.28,14.03]],1.46)
      at(5.32,base,11.72,()=>{
        freightCart({b,r,o},1.7)
        prop(k,ctx,'seachest',0,.86,-.32,.61)
        for(let i=-1;i<=1;i++){
          c('sail',i*.36,1.09,.38,.136,.18,.47,8)
          c('coral',i*.36,1.33,.38,.141,.1,.12,8)
          c('hemp',i*.36,1.28,.38,.154,.154,.06,8)
        }
      },.46)
      at(-12.86,base,15.94,()=>{
        for(let j=-3;j<=3;j++)b('caulk',j*.39,.1,0,.375,.2,1.59)
        k.add('crates',{x:-.61,y:.2,scale:.64})
        prop(k,ctx,'cask',.62,.2,0,.72)
      },-.24)
      handrail('palms',[[-16.72,16.81],[-12.41,17.87]])
      handrail('palms',[[-5.18,17.91],[-3.44,17.51]])
      handrail('palms',[[4.07,15.65],[6.04,15.19]])
      handrail('astrolabe',[[-4.83,2.22],[-4.83,5.72],[-3.13,5.72]],'pitch')
      handrail('astrolabe',[[-1.84,2.19],[3.21,2.19]],'pitch')
      handrail('belvedere',[[-19.62,6.13],[-16.04,5.2],[-13.27,7.11],[-13.23,9.78]],'pitch')
      shore.spur(3.61,30.7,-5.31,.45,10.54,8.6,1)
      shore.loft(9.17,30.02,-5.22,3.58,5.41,4.8,3)
      shore.loft(15.31,28.71,-7.4,3.2,5.3,6.47,1)
      shore.mole([[-22,24],[-15,26],[-12,33]],sea+2.72,3.8)
      cutter(-6.1,27.28,-.34,1.13,.25,1.84)
      oil('palmWest',-10.2,levels.palms,10.88,.9,.45,2.61)
      oil('palmQuay',-.83,levels.palms,10.44,0,1,2.27)
      oil('garden',7.14,levels.garden,-6.14,-1,0,2.44)
      oil('astrolabe',2.89,levels.astrolabe,5.53,-.4,-.92,2.23)
      oil('loge',-6.5,levels.loge,-6.56,-1,-.12,2.39)
      oil('switch',-29.61,levels.switch,1.08,1,0,2.55)
      oil('belvedere',-17.32,levels.belvedere,6.27,0,1,2.22)
      for(const [x,z,key] of [[-18,15,'palms'],[5,13,'palms'],[18,-8,'garden'],[-5,-15,'loge']])
        harborPart(k,ctx,'palm/'+x,'lot',q=>{
          q.addModel('nature.tree.palm.a',{x,y:levels[key]-.08,z,yaw:x*.19,lights:false,scale:.78})
        })
      // 第一根墩移出下层斜坡。桥面退让时一起收起托臂，桥墩不扩张桥面的裁切框。
      const span=d.surfaces.find(s=>s.id.endsWith('.astrolabe'))
      for(const x of [-1.35,5.6,10.4])harborPart(k,ctx,'astrolabe/pier/'+x,'lot',q=>{
        const {c,r}=studio(q,ctx),y=levels.astrolabe,z=5.7
        c('granitePier',x,(sea+y)*.5,z,.26,.5,y-sea,8)
        for(const v of sides)r('pulley',[x,y-1.8,z],[Math.min(10.86,x+v*1.25),y-.15,z],.12)
      },null,null,span.id)
      chain('astrolabe',-2.9,5.92,4.6,5.92)
      item('loge','sextant',-14,-6.5,.79)
      place('nature.shrub.flowerBed',10,levels.garden,-2.23,0)
      place('nature.shrub.hedge',-15,levels.loge,-6.3,.1)
      distantBeacon(-32,-42,1.27)
    },
    dry_docks(){
      // 北岸分两段让开升降桥，岸墙压顶、系船桩和栈指不随仓身退场。
      const y=levels.keel,h=levels.beam
      for(const [left,right] of [[-22,5.7],[11.8,24.7]]){
        const x=(left+right)/2,w=right-left
        b('granitePier',x,-2.04,-24.9,w,3.65,8.6)
        b('spume',x,sea+.06,-20.58,w+.06,.42,.38)
        b('salt',x,-.19,-24.9,w+.16,.29,8.8)
        for(let a=left+.52;a<right;a+=3.18){
          if(Math.abs(a+7)<1.54||Math.abs(a-13.1)<1.54)continue
          b('pitch',a,-1.36,-20.37,.32,3.73,.41)
          c('rusted',a,.52,-20.37,.24,.24,.13,8)
        }
      }
      for(const [x,z,yaw,w,height,type] of [[-18,-25.95,.04,6.4,5.1,1],[-10,-25.3,-.08,6.6,3.4,0],[-1.49,-25.39,.03,7.28,4.7,2],[17.94,-25.57,-.19,8.03,5.2,3]]){
        harborPart(k,ctx,'store/'+x,'lot',q=>coast(q,ctx,sea).loft(x,z,-.04,yaw,w,height,type))
      }
      for(const x of [-7,13.1]){
        for(let i=0;i<12;i++)b(i%3?'caulk':'pitch',x,-.069,-17.15-i*.3,2.46,.19,.294)
        for(const u of sides){
          b('pitch',x+u,-.33,-18.8,.25,.32,4.08)
          c('pitch',x+u,-1.55,-18.94,.16,.24,4.12,8)
          c('brasswork',x+u,.52,-18.94,.19,.19,.12,8)
          r('rusted',[x+u,-1.87,-18.94],[x+u,-.42,-17.1],.082)
        }
      }
      // 北岸留出完整横街。两座悬挑工位只占坞槽，架在支墩与码头墙上。
      berth('pump',-.06,0,-9.92,PI,(p,show)=>{
        const {b,r,c,o}=p
        for(const u of sides){
          const x=u*1.74
          b('pulley',x,-.21,-1.45,.38,.44,3.48)
          r('rusted',[x,-3.32,0],[x,-.39,-2.78],.19)
          c('jade',u*1.58,1.91,-1.72,.49,.55,4.12,9)
          for(let j=0;j<5;j++)o('pulley',u*1.58,.45+j*.74,-1.72,.53,.05,PI/2)
        }
        b('caulk',0,-.09,-1.4,4.36,.2,3.02)
        b('kiln',0,1.75,-1.91,2.65,3.52,1.68)
        b('zinc',0,3.54,-1.47,4.44,.27,3.44,.16)
        sash(p,0,2.28,-.99,1.91,.76,'amber')
        b('pulley',0,.44,-.71,3.53,.85,1.43)
        show('valve',1.08,.88,-.46,.68)
        show('gauge',-.21,.88,-.44,.74)
        show('lamp',-1.43,.91,-.4,.81)
        for(const u of sides){
          r('jade',[u*1.6,.92,-1.72],[u*1.6,.92,-.12],.18)
          r('jade',[u*1.6,.92,-.12],[u*1.6,-4.61,-.12],.18)
        }
      })
      berth('rivets',-6.21,0,-9.96,PI,(p,show)=>{
        const {b,c,r,o}=p
        b('pitch',0,-.14,-.73,2.51,.29,1.79)
        for(const u of sides)r('pulley',[u,-1.76,0],[u,-.2,-1.37],.102)
        for(const u of sides) {
          b('pitch',u*.83,1.82,-.78,.23,3.64,.24)
          r('rusted',[u*.83,2.31,-.78],[0,3.51,-.78],.092)
        }
        b('caulk',0,3.62,-.78,2.27,.29,.32)
        b('pitch',0,3.64,-2.31,.34,.31,4.1)
        r('line',[0,3.87,-.76],[0,3.87,-4.32],.064)
        r('line',[0,3.87,-4.32],[0,-2.7,-4.32],.064)
        o('pulley',0,3.72,-4.21,.26,.096,0,PI/2)
        c('rusted',0,-3.12,-4.32,.49,.37,.87,10)
        show('capstan',.01,0,-.47,.72)
        show('lamp',-.81,1.7,-.49,.78)
      })
      hand('rigger',-5.61,-10.73,'gatewall')
      hand('sailor',-.07,-10.73,'gatewall',true)
      hand('porter',4.42,-3.45,'keel')
      taskLight('rivets',-5.39,2.08,-9.51,.39,-.91)
      haulLine(0,[[-18,-8],[-14,-11.89],[-11,-12.56],[-2,-12.56],[6,-13.15],[8,-17]])
      chain('gatewall',-4.93,-10.16,-2.31,-10.16,1)
      handrail('gatewall',[[2.24,-10.16],[6.99,-10.16]])
      berth('patterns',-1.24,0,-14.88,0,(p,show)=>{
        const {b,r}=p
        for(const u of sides)b('pitch',u*1.26,.42,.52,.24,.84,.81)
        b('caulk',0,.89,.52,3.12,.13,.84)
        for(let i=0;i<4;i++){
          r('rusted',[-1.27,1.04,i*.15+.27],[.24,1.04,i*.15+.27],.077)
          r('rusted',[.24,1.04,i*.15+.27],[.83,1.42,i*.15+.27],.077)
        }
        show('ledger',1.12,.96,.42,.45)
        show('lamp',-1.32,1.06,.44,.56)
      })
      apron(-6.21,0,-10.79,0,2.85,1.45)
      apron(-.12,0,-10.71,0,4.36,1.3)
      apron(-1.22,0,-14.8,0,3.52,2.41)
      berth('pipe-rack',-10.27,0,-15.84,-.18,(p,show)=>{
        const {b,r}=p
        for(const u of sides){
          b('caulk',u*.94,1.36,0,.16,2.72,.21)
          b('pitch',u*.94,.09,0,.35,.17,1.92)
          r('pitch',[u*.94,1.37,0],[u*.94,.13,-.85],.091)
        }
        for(let j=0;j<6;j++)r(j%3?'jade':'rusted',[-1.65,.38+j*.38,.18],[1.65,.38+j*.38,.18],.161)
        show('valve',.64,.14,.64,.55)
      })
      // 西阶外侧的抽水立管装在坞墙内面，阀轮朝向检修道。压板把岸上的卷扬机接到墩脚。
      berth('standpipe',-11.89,0,-6.51,PI/2,(p,show)=>{
        const {b,c,r,o}=p
        b('pulley',0,-.21,.64,3.62,.31,1.47)
        for(const u of sides){
          const x=u*1.09
          r('rusted',[x,-2.42,-.16],[x,-.37,1.22],.14)
          c('jade',x,-1.37,.73,.39,.39,8.98,12)
          for(const h of [-4.87,-.33,.37,2.62])c('rusted',x,h,.73,.47,.47,.2,12)
          c('brasswork',x,3.13,.73,.43,.43,.15,12)
        }
        for(const h of [.71,2.29]){
          r('jade',[-1.13,h,.73],[1.13,h,.73],.23)
          for(const u of sides)o('pulley',.41*u,h,.73,.24,.052,0,PI/2)
        }
        b('caulk',0,1.52,.67,.88,1.22,.46)
        show('valve',0,1,.33,.69,PI)
        show('gauge',-.78,1.24,.18,.54,PI)
      })
      apron(-10.21,0,-15.65,-.18,4.17,2.39)
      apron(-7.18,0,-15.14,0,2.28,2.67,'pitch')
      apron(-9.04,0,-10.87,0,2.62,1.7,'pitch')
      item('gatewall','coil',-5.3,-16.32,.78)
      item('gatewall','capstan',-8.96,-16.15,.7)
      // 闸槽夹住海面边界。木闸下沉至坞底以下，内面保留水位尺与钢带，龙骨沟见石底。
      b('night',0,y-.77,1,24.3,1.38,22.4)
      b('granitePier',0,y-.53,0,9,.48,16)
      for(const u of sides){
        b('granitePier',u*12.04,y+2.57,12.76,2.41,6.51,2.53)
        b('salt',u*12.04,-.19,12.76,2.57,.41,2.65)
        oil('gate'+u,u*8.95,y,11.46,-u,0,2.32)
      }
      // 闸扇和钢带同进退。石墩、坞底、岸灯、检修桥各有承载面。
      harborPart(k,ctx,'lock/caisson','lot',q=>{
        const {b,r}=studio(q,ctx)
        b('pitch',0,-1.17,12.82,22.2,2.33,1.38)
        b('pulley',0,.06,12.82,22.35,.24,1.56)
        for(const u of sides){
          b('rusted',u*10.94,-.89,12.82,.41,3.63,1.81)
          r('rusted',[.18*u,-2.21,12.08],[10.79*u,-.12,12.08],.13)
        }
        b('pitch',0,y+1.69,12.82,24.6,4.44,1.43)
        b('rusted',0,sea+1.01,12.82,24.7,.25,1.56)
        for(const u of sides){
          for(let j=0;j<=6;j++){
            const x=u*(.22+1.68*j)
            b('pulley',x,y+1.93,12.07,.24,4.22,.21)
            if(j<6)r('rusted',[x,y+.14,12.01],[x+u*1.68,y+3.68,12.01],.096)
          }
        }
        for(const dy of [.26,2.89,3.82])b('pulley',0,y+dy,11.97,22.7,.22,.18)
        for(let j=0;j<14;j++)b(j%2?'salt':'signal',-9.41,y+.22+j*.25,11.83,j%4?.34:.58,.15,.12)
      })
      quay('gatewall','arch.quayEdge.drydockRim.l6',-12.1,-2,PI/2,11,6.2)
      quay('gatewall','arch.quayEdge.drydockRim.l6',12.1,1,-PI/2,10,6.2)
      for(let j=0;j<10;j++){
        const z=-4.7+j*1.19,w=1.29+sin(PI*j/9)*1.24
        b('pitch',0,y+.12,z,w*2,.29,.44)
        for(const u of sides) {
          r('caulk',[0,y+.2,z],[u*w,y+2.27,z],.19)
          r('pulley',[w*u,y+2.27,z],[w*u*1.04,y+4.4,z],.128)
          r('rusted',[u*2.5,y+.16,z],[u*w,y+2.26,z],.093)
        }
      }
      b('tar',0,y+.38,.7,.66,.67,12.66)
      // 钢带尚未钉到船艏。主体留在原龙骨孔内，沿肋骨从底往上镶船壳。
      for(const u of sides)for(let j=0;j<7;j++){
        const a=1.29+sin(PI*j/9)*1.24,v=1.29+sin(PI*(j+1)/9)*1.24,z=-4.7+j*1.19
        for(let n=0;n<4+(u>0?3:0);n++){
          const t=.26+n*.105
          r(n===3?'jade':'caulk',[u*a*t,y+.23+t*2.07,z],[u*v*t,y+.23+t*2.07,z+1.19],.137)
        }
      }
      // 坞底的桐油踏板从铆钉吊篮一直铺到夹具下。运材反向走东槽，横向枕木接到滑车。
      apron(-5.59,y,.82,.015,2.28,9.89)
      apron(4.69,y,1.03,0,3.42,8.44,'pitch')
      apron(0,y,8.09,0,10.74,1.53,'pitch')
      haulLine(y+.052,[[4.07,-3.1],[4.07,4.33],[3.71,6.24],[2.12,8.1]],1.08)
      berth('rib-mould',5.89,y,2.56,PI/2,p=>{
        const {b,r}=p
        for(const u of sides){
          b('pitch',u*1.83,.61,0,.21,1.22,1.45)
          r('pulley',[u*1.83,.21,-.66],[u*1.83,1.38,.45],.082)
        }
        for(let j=0;j<5;j++){
          const z=j*.23-.46
          r('caulk',[-1.99,1.23,z],[-.81,.69,z],.096)
          b('caulk',0,.69,z,1.68,.19,.19)
          r('caulk',[.81,.69,z],[1.99,1.23,z],.096)
        }
      })
      hand('rigger',4.14,1.12,'keel',true)
      // 行车、上下横梁和吊钩独立让视，不带走脚下的检修栈道。
      harborPart(k,ctx,'beam/gantry','bridge',q=>{
        const {r,b,o}=studio(q,ctx)
        for(const u of sides) {
          const x=u*13.7
          for(const z of [8.7,12.3]) {
            r('pulley',[x,levels.gatewall,z],[x,h+7,z],.28)
            r('rusted',[x,h+2.71,z],[x*.69,h+6,z],.22)
          }
        }
        for(const z of [9,12]){
          for(const dy of [-.46,6,7])b('pulley',0,h+dy,z,29,.31,.46)
          for(let j=-7;j<7;j++)r('rusted',[j*2,h+6,z],[(j+1)*2,h+7,z],.11)
        }
        b('signal',-4,h+6.3,10.5,3.1,1.55,3.4)
        for(const x of [-4.7,-3.3])r('tar',[x,h+6,10.48],[x,h+3.17,10.48],.06)
        o('brasswork',-4,h+3,10.48,.72,.11)
      })
      harborPart(k,ctx,'outer/hull','lot',q=>q.withTransform({x:26,y:sea,z:27,yaw:.27,scale:.91},()=>hull(q,ctx)))
      item('gatewall','capstan',-19,-1,.75)
      chain('line',15,21.8,24,21.8)
      gauge(24,15)
    },
    shipyard(){
      sill('keel_canteen','caulk')
      sill('rivet_smithy','night')
      // 在宽滑道东沿搭放样棚，左跨悬挂半幅船帆，棚腿均退出滑道净宽。
      berth('lofting',4.21,0,-11.89,PI,(p,show)=>{
        const {b,c,r}=p
        b('caulk',0,-.13,-2,3.86,.26,4.68)
        for(const u of sides){
          for(const z of [-.31,-3.92]){
            c('pitch',u*1.73,sea/2,z,.16,.22,-sea+.3,8)
            b('caulk',u*1.73,2,z,.22,4.13,.23)
          }
          r('pitch',[u*1.73,2.98,-.32],[u*.67,4.11,-.32],.13)
        }
        b('zinc',0,4.21,-1.98,4.51,.21,5,.14)
        b('pitch',0,3.98,-.19,4.18,.26,.34)
        b('sail',0,2.23,-3.92,3.36,3.43,.1)
        for(let j=0;j<6;j++){
          const x=j*.52-1.3
          r('pitch',[x,.86,-3.79],[x*.58,2.54+.19*sin(j),-3.79],.048)
        }
        bench(p,2.73,1.1)
        show('modelBoat',-.27,.94,.04,.76)
        show('lamp',.97,.94,.21,.64)
      })
      hand('pilot',3.72,-13.13,'forge',true)
      apron(4.26,0,-12.91,.03,4.03,1.76)
      // 两条下水道之间的铆接船，舷板向艏柱收拢。跨桥下方止于 z=2。
      berth('build',-6.58,0,-4.51,-.04,(p,show)=>{
        const {b,r,c,o}=p
        for(const u of sides){
          for(const z of [-4,0,4]) {
            c('pitch',u*1.48,sea/2,z,.19,.26,-sea+.33,8)
            r('rusted',[u*1.48,-2.12,z],[u*.49,.08,z],.11)
          }
          b('caulk',u*1.47,-.06,0,.52,.22,9.42)
        }
        b('pitch',0,-.13,0,3.4,.24,9.27)
        b('tar',0,.24,0,.36,.56,9.22)
        const rib=(i,u,v)=>[u*(.19+(.16+1.08*sin(i*PI/10))*v),.18+(1.93+.73*cos(PI*i/5))*v,i*.87-4.34]
        for(let j=0;j<=10;j++)for(const u of sides){
          r('caulk',rib(j,u,0),rib(j,u,.6),.155)
          r('pitch',rib(j,u,.6),rib(j,u,1.16),.115)
          if(j===10)continue
          for(let n=1;n<=9;n++){
            if(u===1&&j<6&&n>4&&n<9)continue
            r(n===9?'brasswork':n>6?'indigo':'rusted',rib(j,u,n/9),rib(j+1,u,n/9),.168)
          }
        }
        for(const u of sides)b('caulk',u*1.42,2.68,-.78,.18,5.54,.21)
        b('pitch',0,5.38,-.78,3.78,.27,.38)
        o('brasswork',.2,4.86,-.82,.43,.091,0,PI/2)
        for(const u of sides)r('line',[.21+u*.42,4.89,-.79],[u*.37,2.34,-.82],.04)
        show('flag',-1.41,5.37,-.79,.78)
      })
      // 热铆工从铁炉取钉，转身便是打铁砧与半成品。
      berth('anvil',-8.55,0,-17.44,.05,(p,show)=>{
        const {b,c,r}=p
        b('kiln',0,1.48,-1.41,3.78,3.08,2.73)
        b('pitch',0,1.52,.03,2.17,2.76,.17)
        b('amber',0,1.09,.14,1.67,.94,.09)
        b('rusted',0,2.36,.08,2.31,.94,.51)
        b('zinc',0,3.22,-1.31,4.11,.18,4.53,.24)
        c('pulley',.41,4,-1.22,.32,.43,3.42,8)
        c('rusted',.41,5.76,-1.22,.47,.48,.25,8)
        for(let j=-3;j<=3;j++)r('pulley',[j*.23,.64,.31],[j*.23,1.52,.31],.051)
        b('night',0,.44,.32,2.18,.83,1.17)
        show('lamp',1.33,1.91,.28,.6)
      })
      apron(-7.45,0,-10.42,.02,2.63,1.99)
      // 过炉的热料沿横街走防火板，靠海边转上弯材架。
      apron(-8.62,0,-15.86,.04,3.16,1.97,'pitch')
      apron(-10.69,0,-12.43,.04,2.87,1.65)
      apron(-1.04,0,-13.02,-.07,4.91,1.9,'pitch')
      haulLine(0,[[-13,-13.46],[-10,-14.3],[-6.46,-14.88],[-2.22,-14.54],[.16,-11.99]])
      hand('rigger',-8.37,-16.04,'forge')
      hand('porter',-6.69,-11.73,'forge',true)
      hand('sailor',-10.88,-6.22,'trestle')
      taskLight('anvil',-7.24,2.27,-17.23,-.58,.63)
      // 造船坡口的弯材架与拼板床，沿三条下水道之间的实岸布置。
      harborPart(k,ctx,'forge/ribs','lot',q=>{
        const {b,r}=studio(q,ctx),y=levels.forge
        for(const x of [-8.43,-6.81]){
          b('pitch',x,y+.14,-10.13,.31,.29,1.83)
          for(const u of sides)r('pulley',[x,y+.14,-10.13+u*.67],[x,y+1.53,-10.13+u*.87],.082)
        }
        for(let i=0;i<6;i++){
          const z=-10.13+(i%2-.5)*.54,h=y+.37+Math.floor(i/2)*.28
          b(i%2?'pitch':'caulk',-7.61,h,z,2.57,.25,.38)
          r('caulk',[-6.36,h,z],[-6.14,h+.24,z],.115)
        }
      })
      item('forge','tarJar',-9.67,-11.43,.69)
      item('forge','coil',-4.92,-12.8,.8)
      item('forge','seachest',1.39,-13.1,.83,.16)
      item('forge','cask',.44,-13.46,.81)
      oil('bending',-8.87,levels.forge,-11.26,.7,-.71,2.33)
      oil('slip',2.64,levels.forge,-12.62,-.82,-.57,2.17)
      for(const walk of d.connections.filter(c=>c.kind==='ramp')){
        const a=walk.from.at,v=walk.to.at
        for(const u of sides) {
          const x=u*(walk.width*.5+.17)
          r('pulley',[a.x+x,a.y+.11,a.z],[v.x+x,v.y+.11,v.z],.085)
          for(let j=1;j<7;j++){
            const t=j/7,px=a.x+x+(v.x-a.x)*t,z=a.z+(v.z-a.z)*t,y=a.y+(v.y-a.y)*t
            c('pitch',px,(sea+y)*.5,z,.14,.24,y-sea,7)
            if(lod)r('rusted',[px,y-.23,z],[px+u*.51,y+.56,z],.093)
          }
        }
      }
      crane('barge',18,15,1.18)
      item('forge','valve',-9,-11,.68)
      quay('hull','arch.quayEdge.slipway.l6',-2,20.62,.17,5,1.49)
      harborPart(k,ctx,'yard/hull','lot',q=>q.withTransform({x:-8,y:sea,z:27,yaw:.11,scale:.83},()=>hull(q,ctx)))
      harborPart(k,ctx,'boat/28','lot',q=>harborBoat(q,ctx,28,sea,11,1.47))
      chain('trestle',-11.8,-8,-11.8,11,7)
    },
    fish_market(){
      sill('eels','pitch')
      berth('ice-saw',10.29,0,.51,-2.7,(p,show)=>{
        bench(p,2.82,1.1,.7)
        for(let j=0;j<4;j++)p.b('cod',j*.56-.86,.92,.09,.51,.37,.79,0,.13*sin(j))
        show('silverCatch',.13,1.14,.01,.75)
      })
      apron(10.29,0,.51,.44,3.12,1.61)
      // 竞价棚补上半张彩帆，临水一侧挂篮，灯下分开鲜鱼和活蟹。
      berth('catch',6.48,0,-1.71,PI,(p,show)=>{
        const {b,r}=p
        bench(p,3.28,1.38,.84)
        for(let i=0;i<5;i++){
          const t=i+.5
          b(i%2?'sail':'jade',0,3.89+sin(t*PI/8)*1.36,t*.5-1.94,3.52,.093,.76,-.81*cos(t*PI/8))
        }
        show('silverCatch',-.75,.85,.03,1.13)
        show('rockCrab',.74,.85,.03,1.08)
        show('lamp',1.47,.85,-.38,.68)
        r('line',[-1.18,4.36,1.78],[-1.18,2.31,1.78],.031)
        show('scale',-1.18,1.91,1.78,.48)
      })
      apron(6.48,0,-1.82,0,3.66,2.18)
      hand('sailor',6.41,-.54,'auction',true)
      hand('pilot',7.12,-3.13,'auction')
      taskLight('catch',5.01,1.45,-1.39,.66,-.21)
      crane('ice',9.45,11.4,-1.69,.79)
      quay('ice','arch.quayEdge.wetSteps.l6',-9,17.85,.04,6.3,1.81)
      boat('street.mooring.barge',2,10,1.7,1.17)
      harborPart(k,ctx,'boat/-5','lot',q=>harborBoat(q,ctx,-5,sea,22,.17))
      item('auction','buoyRack',-6.3,3.97,.84)
      item('ice','silverCatch',-11.4,11.25)
      gauge(-1,14.2)
      // 柱网顺着叫卖岛排成三道小跨。顶面留空供跟随镜头看清鱼案与湿阶。
      const y=levels.auction
      for(const x of [-8,-4.9,4.8,8.2]){
        for(const z of [-3.6,.37]) {
          c('pulley',x,y+1.95,z,.091,.131,3.9,9)
          for(const v of sides)r('rusted',[x,y+2.7,z],[x,y+3.83,z+v],.082)
        }
        for(let n=0;n<8;n++) {
          const end=t=>[x,y+3.83+sin(t*PI/8)*1.36,-3.6+t*.5]
          r('caulk',end(n),end(n+1),.11)
        }
      }
      for(const x of [-6.45,6.5])for(const z of [-3.47,.35]) {
        b('caulk',x,y+3.85,z,3.65,.18,.19)
        for(let j=-1;j<=1;j++)prop(k,ctx,'lamp',x+j*.91,y+3.09,z,.45)
      }
    },
    sailors_row(){
      // 酒馆临阶的乐手与酒水架，前方留出进店落脚点。
      berth('concert',-21.65,0,-2.82,.27,(p,show)=>{
        const {b,c,r}=p
        b('pitch',0,.28,0,3.04,.52,1.84)
        for(let i=-3;i<=3;i++)b('caulk',i*.43,.56,0,.42,.1,1.91)
        for(const u of sides){
          c('pitch',u*1.34,1.81,-.77,.091,.14,3.65,8)
          b('signal',u*1.06,2,-.73,.64,2.81,.08)
        }
        r('brasswork',[-1.56,3.44,-.77],[1.56,3.44,-.77],.082)
        show('drum',.79,.62,.24,.74)
        show('concertina',-.57,1.13,.48,.58)
        show('lamp',-1.18,.63,.46,.59)
      })
      dockHand(k,ctx,'sailor',-22.16,.59,-2.91)
      hand('pilot',-20.61,-.77,'jaws',true)
      taskLight('concert',-22.68,1.14,-2.12,.61,.27)
      boat('street.mooring.skiff',-8.6,6,0,1.23)
      boat('street.mooring.skiff',9.7,5.6,-.15,1.16)
      harborPart(k,ctx,'boat/4','lot',q=>harborBoat(q,ctx,4,sea,22,-.16))
      item('veranda','quilt',-11.9,-3.32,.67)
      item('stage','drum',15,-5,.64)
      item('launch','floatLine',-11,15.75,.95)
      chain('launch',-5,15.9,4,15.9)
      for(const [x,z] of [[-17,-3.3],[-10,-3.2],[-7,.69],[1,.8],[7,-4],[18,-4]]){
        c('pulley',x,levels.veranda*.5,z,.087,.16,levels.veranda,8)
        r('pitch',[x,2.03,z],[x+1,2.89,z],.12)
      }
      gauge(21,10.1)
    },
    warehouses(){
      sill('quay_appraiser','pitch')
      sill('customs','caulk')
      // 车和茶包压在两道木枕上，不跟验货屋的屋顶一起消失。
      at(-13.44,levels.apron+.04,-14.4,()=>{
        freightCart({b,r,o},1.51)
        for(let j=0;j<2;j++) {
          b('hemp',0,.99+.32*j,0,1.07,.3,1.02)
          for(const u of sides)b('indigo',u*.31,.99+.32*j,0,.09,.34,1.04)
        }
      },1.35)
      // 验货厅两翼的拆包辊架与样茶盘。中间正对门槛，保留纵向过道。
      at(-6,levels.apron+.145,-14.2,()=>{
        for(const u of sides){
          const x=u*2.44
          for(const t of sides){
            b('pitch',x+t*.64,.32,-1.7,.14,.64,2.42)
            b('pulley',x+t*.65,.66,-1.7,.15,.095,2.43)
          }
          for(let j=0;j<10;j++)r('caulk',[x-.68,.64,-.68-.23*j],[x+.68,.64,-.68-.23*j],.104)
          if(u<0){
            b('hemp',x,.99,-1.28,1.16,.56,.96)
            for(const t of sides)b('indigo',x+t*.31,.99,-1.28,.09,.59,1.01)
          }else{
            b('pitch',x,.79,-1.63,1.37,.11,2.04)
            for(let i=0;i<3;i++){
              c('brasswork',x,.92,-.96-i*.66,.32,.24,.16,10)
              c(i?'night':'hemp',x,1,-.96-i*.66,.28,.23,.11,9)
            }
          }
        }
      },PI/20)
      apron(-13.31,1.2,-14.38,-.22,3.01,2.23)
      // 茶栈和盐栈夹一条驳船缝。仓口的滑轮把茶包吊向高岸验秤。
      berth('hoist',-8.26,1.2,-9.91,PI,(p,show)=>{
        const {b,c,o,r}=p
        b('pitch',0,-.18,-1.56,4.73,.32,3.49)
        for(const u of sides){
          for(const z of [-2.89,-.24]){
            c('pitch',u*2.06,-2.76,z,.19,.24,5.96,8)
            b('pulley',u*2.06,2.21,z,.24,4.72,.24)
          }
          b('zinc',u*1.27,4.89,-1.45,2.87,.18,4.41,0,0,-.34*u)
          r('caulk',[u*2.06,3.07,-.21],[u*.86,4.49,-.21],.097)
        }
        b('caulk',0,4.36,-.22,4.57,.29,.38)
        o('brasswork',-.42,3.98,-.06,.37,.074,0,PI/2)
        // 吊索在托板下回兜，包件悬在栈板上方，尾索引向绞盘。
        b('pitch',-.42,1.08,-.36,1.58,.14,1.03)
        for(const u of sides){
          r('line',[-.42+u*.32,4,-.06],[-.42+u*.71,2.29,-.36],.044)
          for(const v of sides)r('line',[-.42+u*.71,2.29,-.36],[-.42+u*.71,1.05,-.36+v*.44],.041)
        }
        r('line',[-.42,4.27,-.06],[1.03,.69,-1.21],.037)
        for(const v of [0,.39,.78]) {
          b('hemp',-.42,1.33+v,-.36,1.28,.36,.88)
          for(const u of sides)b('indigo',-.42+u*.39,1.33+v,-.36,.11,.38,.91)
        }
        show('capstan',1.03,.02,-1.21,.79)
        show('lamp',1.93,1.87,-.03,.78)
      })
      apron(-8.03,1.2,-10.68,0,3.22,1.37)
      haulLine(1.2,[[-18,-11.56],[-11.34,-12.18],[-8.3,-12.17],[-7.9,-10.05]])
      hand('porter',-12.48,-6.46,'tea')
      hand('rigger',-6.42,-10.54,'apron',true)
      // 收茶板道口的短辊床靠渠，上岸阶在西侧。
      at(-12.48,0,-5.16,()=>{
        for(const u of sides)b('pitch',u*.39,.29,0,.11,.55,1.74)
        for(let j=-3;j<=3;j++)r('pulley',[-.44,.56,j*.23],[.44,.56,j*.23],.106)
        for(let j=0;j<2;j++){
          b('hemp',0,.81+.32*j,.19,.76,.3,.91)
          for(const u of sides)b('indigo',u*.21,.81+.32*j,.19,.09,.32,.93)
        }
        prop(k,ctx,'ledger',0,1.31,.19,.34,.17)
      })
      apron(-12.48,0,-6.74,0,.89,1.46)
      taskLight('hoist',-10.24,3.43,-9.9,1,-.74)
      for(const [x,z] of [[-17,15],[0,18],[17,13]]) {
        quay('tea','arch.quayEdge.fingerPier.l6',x,z+.05,0,5.7,3.9)
        for(const u of sides) {
          const y=levels.trolley
          r('pulley',[x+u*1.71,levels.tea,11],[x+u*1.71,y,11],.14)
          r('rusted',[x+u*1.71,y-1.48,11],[x,y-.3,11],.13)
        }
      }
      for(const u of sides) {
        boat(u<0?'street.mooring.barge':'street.mooring.skiff',u*8.5,0,0,1.38)
        b('pulley',0,levels.trolley-.45,12+u*.95,38,.24,.19)
      }
      crane('salt',-1,15,.4,.68)
      chain('gangplank',-8,22.58,6,22.23,6)
      item('cloth','seachest',20,10,.74)
      gauge(14,17.1)
    },
    breakwater(){
      // 救生架至岗亭的风浪冲刷带。错缝湿石在堤内侧收窄，横箅向海放水。
      for(let i=0;i<16;i++){
        const z=-27.38+i*1.43,x=-9+.37*(z+28)
        const w=2.1+.47*cos(i*1.71)
        at(x,levels.causeway,z,()=>{
          if(i===3||i===9||i===14){
            b('pitch',0,.011,0,5.58,.024,.38)
            for(let j=-14;j<=14;j++)b('pulley',j*.19,.028,0,.084,.028,.43)
          }else{
            // 湿痕从临海的石沿往内延伸，断在干燥的通行面之前。
            for(let j=-1;j<=1;j++){
              const reach=w+.19*Math.sin(i+2*j)
              b('tidalWet',-2.66+reach/2,.005,j*.47,reach,.019,.46)
            }
            if(i<12)b('granitePier',-2.79,.036,0,.28,.10,1.39)
          }
        },.35)
      }
      // 低海堤护住背风侧的补网凳，留出上阶口和桥头。
      at(-5.68,levels.causeway,-25.52,()=>{
        for(let i=-2;i<=2;i++){
          const h=.48+.075*(2-i)
          b('granitePier',0,h/2-.2,i*.82,.67,h+.4,.825)
          b('salt',0,h,i*.82,.69,.13,.817)
        }
        for(const u of sides)c('pulley',0,.55,u*1.77,.114,.136,1.31,8)
        for(const u of sides)r('hemp',[0,1.19,u*1.77],[0,.87,0],.05)
      },.35)
      // 潮警钟亭和救生架分列弯道两端。钟亭落在海堤外的独立沉箱。
      berth('storm',-9.26,0,-16.97,1.85,(p,show)=>{
        const {b,c,r,o}=p
        c('granitePier',0,sea*.5,-1.48,2.13,2.81,-sea+.16,8)
        c('salt',0,.15,-1.48,2.29,2.24,.27,8)
        for(const u of sides){
          b('caulk',u*1.19,2.46,-1.11,.31,4.49,.31)
          b('pitch',u*1.19,.37,-1.11,.46,.31,2.48)
          r('pitch',[u*1.19,.36,-2.18],[u*1.19,2.6,-1.11],.121)
          b('zinc',u*.88,4.83,-1.11,2,.24,2.93,0,0,-.52*u)
        }
        b('pitch',0,4.18,-1.11,2.91,.36,.37)
        show('bell',0,2.38,-1.11,1.39)
        r('line',[0,4.06,-1.11],[0,3.28,-1.11],.06)
        r('line',[0,2.77,-1.11],[.64,.87,.33],.045)
        o('signal',-1.18,1.63,-.81,.56,.119)
        show('lamp',1.21,1.54,-.89,.68)
      })
      hand('sailor',-8.89,-20.67,'causeway',true)
      hand('rigger',-4.88,-22.44,'causeway')
      // 迎风面用绞盘拉紧待接的三股缆，背风面把破网摊在木架和脚凳间。
      r('hemp',[-10.34,.5,-24.9],[-10.04,.29,-22.93],.079)
      r('hemp',[-10.04,.29,-22.93],[-9.94,.78,-21.93],.079)
      at(-9.93,0,-21.54,()=>{
        for(const u of sides){
          for(const v of sides)r('pitch',[v*.33,.02,u*.5],[0,.8,u*.5],.064)
          b('caulk',0,.71,u*.5,.81,.1,.17)
        }
        for(let j=-1;j<=1;j++)r('hemp',[0,.83,-.45],[j*.12,.82+j*.032,.61],.026)
        b('rusted',.21,.79,.14,.049,.051,.64,0,-.29)
        o('hemp',0,.83,-.41,.12,.052,PI/2)
      })
      at(-4.73,0,-21.36,()=>{
        b('caulk',0,.48,0,.62,.1,.63)
        for(const u of sides)b('pitch',u*.24,.23,0,.095,.46,.54)
        // 横索系回挂网架，空出的一个菱格留梭子穿过。
        for(let j=0;j<4;j++)for(let i=-2;i<=2;i++)for(const u of sides){
          if((i+j)%2||Math.abs(i+u)>2||j===2&&i===0)continue
          r('hemp',[.21*i,.55+.18*j,-.24-.12*j],[.21*(i+u),.73+.18*j,-.36-.12*j],.019)
        }
        r('hemp',[-.56,1.27,-.72],[.59,1.27,-.72],.035)
        r('caulk',[-.13,.91,-.61],[.16,1.08,-.56],.039)
      },-1.35)
      taskLight('storm',-10.44,2.04,-17.9,1,-.33)
      berth('floats',-3.83,0,-22.1,-1.35,(p,show)=>{
        netCurtain(p,2.55,2.31,.36)
        show('buoyRack',0,0,.41,.85)
      })
      cutter(-21.52,-9.58,.93,.98,.54)
      // 海堤外侧向阶后渐低的抛石，系缆处留出水面。
      for(const [x,z,w,h] of [[-13,-24,3.8,2.81],[-12,-21,3.3,2.36],[-11,-19,2.2,1.57],
        [-1,-22,4.6,2.38],[.28,-24.54,3.1,2.15],[2.15,-25.67,2.85,1.39]])
        shore.rock('rubble.l',x,sea-.38,z,w,h,w*.92,z*.39)
      item('causeway','capstan',-10.76,-24.9,.83)
      item('causeway','coil',-10.05,-23.96,.81)
      item('causeway','buoy',-8.82,-19.33,.78)
      item('causeway','cask',-8.4,-18.58,.71)
      oil('storm',-9.93,levels.causeway,-20.96,.93,.38,2.42)
      shoal(-16,-18,1.3,4,6)
      shoal(9,-7,1.7,3.6,9)
      shoal(-8,22,2.3,2.4,6)
      quay('causeway','arch.quayEdge.jettyHead.l6',10.4,26.13,.7,5.74,3.42)
      // 湾背的崖脚退到码头西缘外，露出潮线小屋、向东的门和上堤踏步。
      for(const [kind,x,z,w,top,d,yaw] of [
        ['rubble.l',-15.42,-3.31,4.12,.61,5.33,.26],
        ['boulder.l',-16.67,1.48,5.74,2.84,7.64,-.16],
        ['boulder.m',-16.13,6.74,5.25,1.89,6.77,.11],
        ['reef.m',-14.87,10.16,3.77,-.58,4.11,-.48],
      ])shore.rock(kind,x,sea-.48,z,w,top-sea+.48,d,yaw)
      place('arch.passageArch.single.w4',-5,levels.grotto,15,1.02,{w:4.4,h:4.7,d:4.81})
      chain('causeway',-.92,-13,-4.56,-25,5)
      item('sea_wall','scope',6.2,2.5,.7,-.4)
      boat('street.mooring.skiff',-4,8,.25)
      gauge(6,27.8)
      distantBeacon(-31,-53,.96)
    },
    bilge_slums(){
      // 高栈桥下是捞旧缆的小船作坊。摊位贴着西侧木桩，保留栈道自己的承载组。
      berth('splice',-7.44,0,1.19,PI/2,(p,show)=>{
        const {b,c,r}=p
        b('pitch',0,-.19,-1.12,3.16,.38,2.52)
        for(const u of sides){
          c('pitch',u*1.36,sea/2,-1.17,.17,.21,-sea+.62,8)
          b('caulk',u*1.33,1.42,-.06,.18,2.86,.18)
        }
        b('caulk',0,1.36,-1.92,2.87,2.82,.19)
        sash(p,0,1.63,-1.77,1.36,1.36,'amber')
        b('rusted',0,2.84,-.76,3.37,.16,3.02,.15)
        bench(p,2.45,.81,.79)
        show('coil',-.55,.82,0,.56)
        show('deadKnot',.38,.81,.14,.57)
        show('lamp',1.04,.84,.06,.54)
      },'hulk')
      hand('rigger',-6.35,1.05,'hulk')
      hand('sailor',-3.78,1.41,'hulk',true)
      taskLight('splice',-7.12,1.26,.12,.85,.46)
      deckPart('hulk',q=>{
        const p=studio(q,ctx)
        p.at(-3.09,0,1.53,()=>netCurtain(p,2.62,2.4,.58),PI/2)
      })
      deckPart('hulk',q=>{
        prop(q,ctx,'coil',-1.84,levels.hulk,3.73,.7)
        prop(q,ctx,'seachest',-.47,levels.hulk,3.61,.76,-.11)
        prop(q,ctx,'tarJar',.74,levels.hulk,3.75,.62)
      })
      // 小筏停在栈道西侧，竹排沉入水面，麻绳和浮子系在两根桩上。
      at(-9.74,sea,5.43,()=>{
        for(let i=-3;i<=3;i++)r('caulk',[i*.28,0,-1.74],[i*.28,.06,1.63+.17*sin(i)],.14)
        for(const u of sides){
          b('pitch',0,.18,u*1.11,2.02,.19,.23)
          c('pitch',1.24,.13,u*1.04,.093,.156,1.98,8)
          r('line',[.78,.21,u*1.06],[1.24,.76,u*1.04],.041)
        }
        prop(k,ctx,'buoy',-.34,.14,.56,.54)
      },-.23)
      item('tar','floatLine',-3.4,1.8,.77)
      item('knot','net',15.4,8,.91)
      // 晾布架两脚都在二层栈道上，随同栈板和排桩进退。
      deckPart('linen',q=>prop(q,ctx,'quilt',-.8,levels.linen,12.67,.66))
      boat('street.mooring.skiff',-10.5,1.7,-.27,1.33)
      boat('street.mooring.barge',6,10.3,-.27)
      const clothesline=(q,x,z,y)=>{
        const {c,r,b}=studio(q,ctx)
        c('pitch',x,y+1,z,.074,.15,7.2,8)
        r('hemp',[x,y+4.4,z],[x+4,y+3.72,z+1.6],.04)
        c('pitch',x+4,y+.58,z+1.6,.07,.13,6.46,8)
        for(let j=1;j<=4;j++)b(['sail','signal','indigo','sail'][j-1],x+j*.77,y+3.86-j*.137,z+j*.308,.65,.93,.041,0,-.38)
      }
      for(const [x,z] of [[-6,-4],[-12,-6],[11,-3]])clothesline(k,x,z,0)
      // 高索跟随栈道，但不让竖杆扩大桥面的遮挡范围。
      const linen=d.surfaces.find(s=>s.id.endsWith('.linen'))
      harborPart(k,ctx,'linen/clothesline','fixture',q=>clothesline(q,-10,11,levels.linen),null,null,linen.id)
      gauge(-18.5,-1)
    },
    parish_slope(){
      // 堂下的还愿廊挂铜牌，水手在拱间点灯。台基填合主阶西侧的高低差。
      berth('votive',-8.21,0,.46,.42,(p,show)=>{
        const {b,c,r}=p
        b('granitePier',0,-2.57,-1.03,4.14,5.15,2.38)
        b('salt',0,.13,-1.03,4.27,.26,2.49)
        for(const u of sides){
          c('salt',u*1.79,1.85,-.32,.19,.27,3.56,8)
          b('granitePier',u*1.79,3.51,-.32,.66,.26,.63)
          r('jade',[u*1.79,2.57,-.32],[0,4.22,-.32],.16)
          b('zinc',u*1.06,4.18,-.78,2.49,.17,2.67,0,0,-u*.46)
        }
        b('pitch',0,1.7,-1.57,3.62,3.32,.18)
        b('caulk',0,.66,-.39,3.34,.91,.86)
        for(let j=-4;j<=4;j++){
          const h=.24+.37*(1+sin(2.41*j))
          b('hemp',j*.32,1.12+.5*h,-.31,.107,h,.117)
          c('amber',j*.32,1.19+h,-.31,.012,.074,.18,7)
          b('brasswork',j*.32,2.77,-1.41,.21,.41+.16*sin(j),.079)
        }
        show('anchor',0,2.14,-.24,.63)
      })
      // 西端在转角外挑出种植槽，矮墙折向担架阶。与原石栏相接，阶口净宽不变。
      for(const [x,z,u,v] of [[-18.84,-1.72,-16.03,4.09],[-16.03,4.09,-11.91,5.85]]){
        const len=Math.hypot(u-x,v-z)
        at((x+u)*.5,0,(z+v)*.5,()=>{
          b('granitePier',0,-.87,.14,len,2.23,.57)
          b('salt',0,.26,.14,len+.12,.14,.65)
          const count=Math.ceil(len/1.32)
          for(let j=0;j<=count;j++){
            const t=len*(j/count-.5)
            b('salt',t,.54,.14,.24,.55,.26)
            b('granitePier',t,.83,.14,.32,.12,.34)
          }
          r('brasswork',[-len/2,.81,.14],[len/2,.81,.14],.052)
          r('jade',[-len/2,.54,.14],[len/2,.54,.14],.032)
        },Math.atan2(z-v,u-x))
      }
      at(-16.91,0,2.59,()=>{
        for(let j=0;j<3;j++){
          c(j===1?'granitePier':'salt',0,.085+.17*j,0,1.27-.24*j,1.33-.24*j,.17,8)
        }
        c('granitePier',0,.66,0,.74,.57,.33,8)
        c('salt',0,.84,0,.79,.75,.12,8)
        c('kelp',0,.91,0,.66,.66,.08,8)
      })
      place('nature.shrub.flowerBed',-16.91,.93,2.59,.42,{scale:.79})
      for(const [x,z,s] of [[-17.16,1.81,1.13],[-16.39,3.49,.78],[-14.59,4.45,.68]])
        place('nature.shrub.fern',x,.08,z,.31,{scale:s})
      hand('sailor',-8.34,1.29,'cloister')
      hand('pilot',-7.48,2.29,'cloister',true)
      taskLight('votive',-8.34,1.92,.43,.42,.81)
      for(const [x,z] of [[-10.8,-1.61],[-6.91,-1.84]])place('nature.shrub.flowerBed',x,.02,z,.27)
      const y=levels.apse
      for(const [x,z] of [[-9,-11],[-9.8,-9],[7,-4.8],[9,-5.7]]){
        b('salt',x,y+.72,z,.23,1.44,.27)
        b('salt',x,y+1,z,.86,.2,.25)
        b('granitePier',x,y+.14,z,.71,.29,.53)
      }
      place('nature.tree.cedar.a',-9,y,-12.7,.74,{scale:.94})
      place('nature.tree.pine.a',-18,levels.cloister,-3,.5,{scale:.7})
      item('cloister','chart',13,3,.74)
      item('hospice','buoyRack',-10,17.77,.8)
      chain('cloister',1,6.85,4.7,6.85,2)
      distantBeacon(-49,-22,1.32)
    },
    salvage_beach(){
      const sand=levels.pools
      // 吊钟置于退潮线。两根收分桅杆的横索拉往灯屋，分拣台沿干沙立在吊网后。
      berth('bell',14.54,sand,7.89,2.88,(p,show)=>{
        const {b,c,r,o}=p
        for(const u of sides){
          c('pitch',u*1.46,2.11,0,.13,.22,4.42,8)
          r('caulk',[u*1.56,0,-1.14],[u*1.46,3.17,0],.091)
          r('line',[u*1.46,4.06,0],[0,4.79,0],.039)
        }
        b('pitch',0,4.13,0,3.66,.26,.3)
        o('pulley',0,4.01,.11,.34,.07)
        r('line',[0,4.71,.08],[0,2.12,.11],.067)
        show('divingBell',0,.16,.13,1.1)
        show('lamp',1.47,2.49,.21,.77)
        show('buoy',-.91,0,.41,.72)
      })
      berth('lines',9.18,sand,7.02,-2.81,(p,show)=>{
        netCurtain(p,4.56,3.41,.91)
        bench(p,3.74,.92,.76)
        show('pearl',-.94,.79,.09,.64)
        show('relic',.3,.79,.09,.72)
        show('conch',1.39,.79,.07,.54)
      })
      berth('windbreak',14.32,0,-2.83,.37,(p,show)=>{
        const {b,r}=p
        for(let i=-6;i<=6;i++) {
          const h=2.47+.24*cos(i*1.7)
          b(i%3?'caulk':'pitch',i*.37,h/2,0,.35,h,.16,0,0,.04*sin(i))
        }
        for(const u of sides)r('pitch',[u*2.27,.16,.72],[u*2.27,2.18,0],.09)
        show('floatLine',-.64,.83,.31,.81)
        show('net',1.34,.43,.19,.74)
      })
      taskLight('bell',13.17,sand+2.87,7.37,.57,-.43)
      hand('diver',13.46,8.08,'pools')
      hand('rigger',9.41,6.14,'pools',true)
      hand('sailor',16.63,1.16,'shingle')
      cutter(23.31,24.17,.42,1.29,.26,1.08)
      shoal(26.5,21,2.79,-1.36,6)
      festoon([16.05,sand+.16,8.13],[20.95,sand,11.46])
      at(13.07,.012,2.89,()=>{
        for(let j=-4;j<=4;j++)b('caulk',j*.33,.019,-.18*sin(j),.28,.048,1.28+.28*sin(j*2.4))
      },-.42)
      // 岸模的原点是崖顶前沿，+Z 向海。沿实际折岸落下去，避免沙面仅露顶边。
      for(const [x,z,yaw] of [[-18,15.54,-.56],[-11,15.98,.16],[1,13.46,.24],[17,16.57,-.50]]) {
        place('nature.shoreline.pebble.l6',x,sand-.055,z,yaw)
        if(lod)place('nature.shrub.reed',x,levels.pools-.07,z,yaw,{scale:.81})
      }
      place('nature.shoreline.tidePool.l6',-6.6,sand-.04,15.26,.16,{w:5.4,d:3.5})
      place('nature.shoreline.tidePool.l6',11.8,sand-.04,13.92,-.50,{w:7.8,d:3.41})
      // 岩脊由沙岸伸入浅水，沟底碎石按潮退方向变细。
      for(const [x,z,w,h,depth,yaw,type] of [
        [17.2,18.3,4.7,1.86,3.9,-.7,'reef.m'],[14.7,16.4,3.7,1.68,2.5,.4,'rubble.l'],
        [12.5,15.1,2.5,1.92,2.1,-.2,'boulder.m'],[9,13.4,3.3,1.62,3.2,.8,'rubble.l'],
        [7.4,12.2,3,1.84,2.9,.1,'reef.m'],[4.6,13.8,4.8,2.07,3.4,.9,'boulder.l'],
        [3.1,15.7,3.7,1.21,2.8,-.6,'rubble.l'],[20.7,15.7,4.4,2.1,3.1,-.7,'reef.m'],
        [24.7,1.8,4.2,1.82,3.6,-.3,'rubble.l'],[23.2,.86,3.6,2.18,2.7,-.74,'boulder.m'],
        [21.4,-.54,2.8,1.56,2.3,.2,'reef.m'],[19.8,-1.52,3.6,1.32,3.3,-.3,'rubble.l']
      ])shore.rock(type,x,sea-.26,z,w,h,depth,yaw)
      for(let j=0;j<12;j++){
        const x=11.2+j*.21+.43*sin(j*.6),z=14.16-j*.42,w=.94-j*.057
        b('tidalWet',x,sand-.018,z,w,.058,.63,0,-.31-.47*cos(j*.6))
        if(j%3!==1)shore.rock('rubble',x+w*.62,sand-.084,z,w,.22,w*.63,j)
      }
      // 灯屋后角跨出台边，按原房基下沉石台和两道承梁。
      const hut=d.lots.find(l=>l.owner.endsWith('.beach_lamp_hut'))
      const p=hut.door.threshold
      at(p.x,p.y,p.z,()=>{
        b('granitePier',0,-.92,-2,5.46,1.62,4.23)
        b('pitch',0,-.096,-2,5.53,.17,4.26)
        for(const u of sides){
          b('caulk',2.36*u,-.21,-2.07,.33,.31,4.6)
          c('pitch',2.36*u,-1,-4.19,.18,.25,1.91,8)
          r('pitch',[2.36*u,-1.2,-4.19],[1.45*u,-.21,-4.19],.12)
        }
      },hut.yaw)
      // 退潮船骨只剩左舷三段护板，断梁和桅座朝着潮沟。
      harborPart(k,ctx,'wreck/keel','lot',q=>{
        const {at,b,r}=studio(q,ctx)
        at(10.86,sand,10.09,()=>{
          b('pitch',0,.09,0,5.69,.33,.25,0,0,-.026)
          r('caulk',[-2.78,.12,0],[-3.08,1.25,.03],.14)
          for(let i=0;i<7;i++){
            const x=-2.38+i*.77,w=.45+.74*sin(i*.5)
            for(const u of sides){
              const h=u===1?.94+.22*sin(i*1.4):i%3===1?.69:.42
              r('caulk',[x,.1,0],[x,.36,u*w*.72],.108)
              r('pitch',[x,.36,u*w*.72],[x+.07,h,u*w],.092)
              if(u===1&&i<5)r('caulk',[x,.58,w*.88],[x+.77,.58,(.45+.74*sin((i+1)*.5))*.88],.098)
            }
          }
          b('caulk',-.74,.4,.04,2.74,.126,.31,.3,-.34,.16)
          prop(q,ctx,'coil',.97,.17,.24,.68)
        },-.48)
      })
      harborPart(k,ctx,'salvage/net','lot',q=>{
        const {at,c,r}=studio(q,ctx)
        at(10.52,levels.shingle,.36,()=>{
          for(const u of sides){
            c('pitch',u*1.45,.93,0,.065,.108,1.98,8)
            r('caulk',[u*1.45,1.19,0],[u*1.45,.02,-.65],.065)
          }
          prop(q,ctx,'net')
          prop(q,ctx,'buoy',.98,0,.45,.58)
          prop(q,ctx,'coil',-1.21,0,.42,.54)
        },-.12)
      })
      for(const [x,z,y,yaw] of [[16.03,9.63,sand,-.49],[6.27,7.36,sand,.51],[19.56,3.19,levels.shingle,-.6]]){
        at(x,y,z,()=>{
          for(let j=0;j<5;j++){
            const dz=j<3?(j-1)*.29:(j-3.5)*.29,dy=j<3?.12:.34
            r(j===2?'pitch':'caulk',[-1.25+.21*cos(x+j),dy,dz],[.97+.35*sin(j),dy+.06,dz+.14*sin(x+j)],.13)
          }
          for(const u of sides)o('line',u*.47,.23,0,.41,.038,0,PI/2)
        },yaw)
      }
      shoal(5,19,3.1,.23,7)
      boat('street.mooring.skiff',-23,11.41,1.21,1.15)
      item('pools','divingBell',-18,11.38,.67)
      item('bales','capstan',.3,-10.6,.7)
      for(let j=0;j<6;j++) {
        const x=-4+j*1.55,z=5+sin(j)*.83
        r('caulk',[x,levels.pools+.11,z],[x+1.3,levels.pools+.13,z+.33*j],.106)
      }
      distantBeacon(41,-7,.61)
    }
  }
  scenes[id]?.()
  for(const [deckId,parts] of bridges)harborPart(k,ctx,deckId+'/edge',null,
    q=>{for(const draw of parts)draw(q)},null,deckId)
  return true
}

export function build(k,ctx) {
  const id=slug(ctx).slice(2)
  if(ctx.districtLayout)return portWorks(k,ctx,id)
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
