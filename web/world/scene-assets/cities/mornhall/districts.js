import { buildModel, half, sides } from './materials.js'
import { prop, rock, geode, bench, board, bollard, streetLight } from './props.js'
import { truss, rails, arch } from './landmarks.js'

// 钟场的板缝露出下层深灰嵌料。贴图按世界坐标投射，宽板用无砖缝的
// 石粒和积灰表面，只有补砌处保留旧砖。换时相和细节档时石缝位置不变。
function bellPaving(g,w,d) {
  const {b}=g
  let seed=713
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const faces=['flag','dustFlag','wornFlag','paleFlag','flag','dustFlag','shale','patch','gneiss']
  function slab(left,right,lo,hi,large) {
    const x=(left+right)/2,z=(lo+hi)/2
    const gap=.029+.015*roll(), top=.005+.005*roll()
    const face=faces[Math.floor(roll()*faces.length)]
    b(face,x,top-.04,z,right-left-gap,.08,hi-lo-gap)
    // 局部保留磨亮的石棱，避开板间阴缝。
    if(!large && g.fine && face==='flag'){
      const span=(right-left)*.52
      b('paleFlag',left+.11+span/2,top,hi-.04,span,.009,.032)
    }
  }
  function course(lo,hi,large=false) {
    // 每段各自分行，长短石交替咬合，避免通长横缝。
    for(let left=-w/2;left<w/2;){
      let right=left+2.06+1.57*roll()
      if(w/2-right<1.25)right=w/2
      let split=roll()<.5
      for(let z=lo;z<hi;){
        let end=z+(large?1.42:.62)+(large?1.26:.56)*roll()
        if(hi-end<(large ? .96 : .53))end=hi
        if(split && !large && right-left>2.24){
          const joint=left+(right-left)*(.37+.26*roll())
          slab(left,joint,z,end,large)
          slab(joint,right,z,end,large)
        }else slab(left,right,z,end,large)
        z=end
        split=!split
      }
      left=right
    }
  }
  b('coal',0,-.144,0,w,.26,d)
  course(-1.73,1.73)
  for(const s of sides){
    for(const [lo,hi] of [[5.48,9.68],[9.68,13.36],[13.36,18.23],[18.23,d/2]]){
      course(s<0?-hi:lo,s<0?-lo:hi,lo>13)
    }
    b('ballast',0,-.05,s*2.91,w,.102,2.36)
    for(const dir of sides){
      // 轨内缘压石，检修夹片嵌在两石接缝。外侧碎矿落在轨枕外。
      for(let a=8.84;a<47.5;){
        let end=a+1.16+roll()*1.27
        if(47.5-end<.68)end=47.5
        b(roll()<.55?'wornFlag':'dustFlag',dir*(a+end)/2,-.012,s*2.72,end-a-.035,.05,.44)
        if(a>9 && roll()<.36){
          b('bell',dir*a,.018,s*2.72,.26,.016,.075)
          for(const t of sides)b('web',dir*a+t*.092,.03,s*2.72,.032,.012,.034)
        }
        a=end
      }
    }
  }
  if(g.fine)for(const [x,z] of [[-31,-3.99],[-16.7,-4],[-10.2,3.98],[13.3,-3.99],[21,4],[39,-4]]){
    for(let i=0;i<4;i++){
      const size=.034+roll()*.062
      b(i===1?'rivet':'shale',x+roll()*.68,.024,z+roll()*.073-.036,size,.05,size*.74,.21,roll()*3,.32)
    }
  }
}

// 城内地基由本城接管，跨区道路仍由街道模块按真实标高铺设。
// 铁桥的桥腹和河道留空，两岸由墙基承托，门前保留过水栈桥。
function bed(g,w,d,bridge=false) {
  const {b}=g
  b('bedrock',0,-18,0,w+240,1,d+240)
  if(bridge) {
    for(const s of sides) {
      const bank=d/2-6.75
      b('shale',0,-3.6,s*(6.75+bank/2),w,7.2,bank)
      // 开放式钢格步廊连接桥腹与两岸，门前用密铺木板。
      for(let i=0;i<w*2;i++){
        const x=-w/2+(i+.5)*.5
        if(Math.abs(x)<3 || [14,34,46].some(a=>Math.abs(Math.abs(x)-a)<1.7))continue
        b('grating',x,-.063,s*4.78,.112,.126,4.1)
      }
      for(const z of [3.44,4.72,6.16]) b('web',0,-.154,s*z,w,.13,.125)
      for(const x of [-46,-34,-14,0,14,34,46]) {
        const width=x===0?6:3.4
        b('web',x,-.16,s*4.78,width,.22,4.02)
        for(let i=0;i<13;i++) b('pitwood',x,-.036,s*(2.89+i*.31),width,.092,.287)
        for(const a of sides)b('bell',x+a*(width/2-.18),.013,s*4.78,.08,.018,4.02)
      }
    }
    return
  }
  // 暗河支渠沿北侧轨沟入城，透水铁箅保持整个街面可走。
  const square=g.ctx.key==='d.bell_square'
  if(g.ctx.key==='d.dark_river'){
    for(const [lo,hi] of [[-d/2,-4.08],[-2.26,d/2]]){
      b('bedrock',0,-4.51,(lo+hi)/2,w,8.9,hi-lo)
      b('shale',0,-.143,(lo+hi)/2,w,.27,hi-lo)
    }
    b('paver',0,-.05,.91,w,.102,6.34)
    b('sump',0,-.32,-3.17,w,.13,1.84)
    b('bedrock',0,-2.3,-3.17,w,.46,2)
    for(let i=0;i<w*2;i++){
      const x=-w/2+.25+i*.5
      b('grating',x,-.049,-3.17,.082,.118,1.86)
    }
    for(const z of [-4.05,-2.29])b('bell',0,.001,z,w,.042,.09)
    for(const x of [-34,-14,0,14,34])b('pitwood',x,.016,-3.17,3.61,.046,1.97)
  }else{
    b('bedrock',0,-4.51,0,w,8.9,d)
    if(square)bellPaving(g,w,d)
    else{
      b('shale',0,-.143,0,w,.27,d)
      b('paver',0,-.05,0,w,.102,8.16)
    }
  }
  if(!square)b('ashlar',0,-.026,0,w,.066,3.46)
  for(const s of sides) {
    b('coal',0,.008,s*1.81,w,.016,.17)
    b('bell',0,.016,s*1.8,w,.011,.034)
    if(!square)b('ashlar',0,.003,s*6.41,w,.024,1.86)
  }
}

// 以门号间的空隙为单位编排候车、备料和检修用具。X=±14、±34 留给门槛。
function curb(g,s,side,offset,slot) {
  const {b,k,ctx}=g, x=s*offset, z=side*5.27, yaw=side>0?Math.PI:0
  const code=(slot+(s<0?2:0)+(side>0?1:0)+(ctx.seed??0)%5)%5
  if(slot%3===0) streetLight(g,x,.02,z,slot===0)
  else if(code===1) bench(g,x,.02,z,yaw)
  else if(code===2) board(g,x,.02,z,yaw)
  else if(code===3) geode(g,x,.02,z,1.08)
  else k.add(code===4?'crates':'barrelStack',{x,y:.02,z,yaw,scale:.71})
  if(!g.lod)return
  const dx=slot%2?1.45:-1.34
  bollard(g,x+dx,.02,z-side*.56)
  const item=['lunchPail','cableReel','oreCrate','bunkChest','pipeValve'][code]
  if(ctx.key==='d.bell_square' && slot===0 && item==='cableReel'){
    // 卷筒放在灯柱外侧的木鞍上，避开内圈铜饰。
    const rx=x+s*1.12, rz=z+side*.65
    b('pitwood',rx,.08,rz,1,.12,.82)
    for(const a of sides)b('web',rx+a*.34,.21,rz,.12,.14,.76)
    prop(g,item,rx,.16,rz,.64,yaw)
  }else prop(g,item,x-dx,.02,z-side*.24,.64,yaw)
  if(g.fine){
    for(let i=0;i<3;i++){
      const u=x+Math.sin((i+1)*7+slot)*1.72
      rock(g,'rock.s',u,.022,z-side*(.88+i*.14),.23+i*.094,.086+i*.04,.23,i+slot)
    }
    if(code===3)g.detail('nature.mushroom',{x:x+.61,y:.03,z:z-side*.53,scale:.7},
      ()=>g.c('salt',0,.17,0,.13,.055,.34,6))
    // 嵌在步道的排水格栅与铆接检修盖，沿排水沟错位。
    b('coal',x,.023,z-side*1.47,1.18,.026,.43)
    for(let j=-3;j<=3;j++) b('steel',x+j*.148,.038,z-side*1.47,.065,.024,.41)
    g.c('grating',x-dx,.019,z-side*1.79,.32,.32,.032,10)
    g.t('bell',x-dx,.037,z-side*1.79,.28,.021,half)
  }
}

function shoulder(g,w,d,material,port,starboard) {
  const {b,k,ctx}=g
  bed(g,w,d)
  for(const s of sides) {
    b(material,0,.006,s*4.75,w,.024,1.32)
    b('rivet',0,.021,s*4.12,w,.023,.08)
    b('web',0,.022,s*5.42,w,.034,.12)
    for(const side of sides) {
      const x=side*(w/2-3),z=s*(d/2-4)
      prop(g,side<0?port:starboard,x,0,z,1.14,-side*half)
      const slots=[5.18,10.35,17.85,22.8,28.45,37.85,41.48]
      for(const [i,offset] of slots.entries()){
        // 为各街专属货摊、道岔和黄铜火盆让出空间。
        if((i===1 && ['d.guard_barracks','d.ore_market','d.lift_plaza'].includes(ctx.key)) ||
           (i===3 && ctx.key==='d.ore_market' && s>0) ||
           (i===5 && ctx.key==='d.central_station'))continue
        curb(g,side,s,offset,i)
      }
    }
  }
  // 北口采光券与石柱，南口只保留低栏，街心可直穿。
  if(ctx.key!=='d.surface_fort'){
    const z=-8.85, industrial=['d.lift_plaza','d.central_station','d.iron_galleries','d.dark_river'].includes(ctx.key)
    if(industrial) {
      k.add('vaultRib',{z:-11.26,w:8.86,h:8.2,d:5.37,mat:'basalt'})
      for(const y of [5.51,6.02])g.r(y<6?'bell':'oxide',[-4.23,y,z],[4.23,y,z],.19)
      for(const s of sides)k.add('pipes',{x:s*3.87,y:1.71,z:z+.98,scale:.57})
    }else k.add('arch',{z,w:9.32,h:8.3,d:1.32,mat:'granite'})
    for(const s of sides){
      k.add('column',{x:s*4.07,z:z+.69,h:5.18,r:.355})
      b('warning',s*3.86,4.61,z+.93,.62,2.18,.083)
      b('lip',s*3.86,3.62,z+.99,.65,.085,.06)
      prop(g,'axisMark',s*3.86,4.57,z+1.01,.29)
      geode(g,s*3.96,0,z+1.54,1.21)
      if(g.lod)g.detail('nature.frame.fence',{x:s*6.54,y:0,z:7.37,scale:.74,remap:{leaf:'slate'}},
        ()=>k.add('railing',{w:3,h:1}))
    }
    if(ctx.key==='d.bell_square'){
      b('bell',0,6.81,z+.61,2.74,.24,.36)
      for(const s of sides)prop(g,'soundCone',s*.9,5.29,z+.61,1.22)
      prop(g,'soundCone',0,4.62,z+.61,1.75)
      for(const s of sides){
        g.r('lip',[s*1.29,6.81,z+.61],[s*2.68,5.81,z+.61],.077)
        g.light([s*2.96,3.06,z+.81],0x9bd6ff,.85,6.6,{kind:'crystal'})
      }
    }else if(industrial) {
      k.add('clockFace',{y:5.78,z:z+.26,scale:.77,lights:false})
    }else if(ctx.key==='d.dome_floor'||ctx.key==='d.axis_chapter'){
      k.add('roseWindow',{y:7.37,z:z+.69,scale:.87,lights:false})
    }else prop(g,'axisMark',0,6.47,z+.75,.95)
    // 券背加通长梁柱，木支护沿隧道收小。
    for(const zz of [-13,-18]){
      for(const s of sides){
        b('pitwood',s*4,2.73,zz,.42,5.46,.43)
        g.r('pitwood',[s*4,3.5,zz],[s*2.21,5.5,zz],.21)
        for(const y of [.35,3.5,5.19])b('web',s*4,y,zz,.47,.23,.48)
      }
      b('pitwood',0,5.57,zz,8.77,.4,.46)
      prop(g,'chainLamp',0,5.4,zz)
      g.light([0,4.18,zz],0xffbc75,.7,8.5,{kind:'lamp',pool:3.56})
    }
  }
}

// 街道模块保留木路和护栏。以实际街口为原点，局部 -Z 指向邻区，
// 券后接连续暗石侧壁和顶板，外层断岩从洞门向远处逐级收低。
function minePassage(g,{start,end,width},recess) {
  const {b,at}=g, run=Math.hypot(end.x-start.x,end.z-start.z)
  const clear=width/2+.96, outer=clear+3.31
  const length=run-recess+1.6, mid=recess+length/2
  const yaw=Math.atan2(start.x-end.x,start.z-end.z)
  at(start.x,start.y,start.z,()=>{
    b('bedrock',0,-9.1,-run/2,outer*2+.16,17.8,run+.12)
    b('bedrock',0,10,-mid,outer*2+.26,3.8,length+.28)
    for(const s of sides){
      b('bedrock',s*(clear+outer)/2,4,-mid,outer-clear,9.6,length)
      b('coal',s*(clear-.46),7.52,-mid,2.56,1.28,length,0,0,s*half/2)
      b('shale',s*(clear-.18),.35,-mid,.46,1.52,length)
    }
    const bays=Math.ceil(length/7.6), step=length/bays
    for(let i=0;i<bays;i++){
      const z=-recess-(i+.5)*step, phase=i*2.37+yaw
      const rise=5.2+5.6*(1-i/bays)+Math.cos(phase)*1.4
      rock(g,'rock.m',Math.sin(phase),9.82,z,15.7,rise,step*1.75,.23*Math.sin(phase))
      for(const s of sides){
        // 长轴顺廊，防止柱簇斜插进护栏以内。
        rock(g,'basaltColumn',s*(outer+.62),-7,z,5.62,17+rise*.52,step*1.49,.15*Math.sin(phase+s))
        b('pitwood',s*(clear-.36),3.14,z,.4,6.28,.42)
        b('web',s*(clear-.36),1.24,z,.48,.28,.49)
        g.r('pitwood',[s*(clear-.36),4.35,z],[s*(clear-2.21),6.32,z],.18)
      }
      b('pitwood',0,6.35,z,clear*2,.42,.48)
    }
  },yaw)
}

function cavernShell(g,w,d,opts={}) {
  const {b,k,lod}=g, hw=w/2, hd=d/2, H=opts.wallH??24
  const bank=opts.tieredN?7:3.6, wing=3.8
  // 远壁按层错开石缝，用深色实芯封住各层交界。留出真正的通路洞口。
  function wall(length,depth,open,side) {
    const n=Math.ceil(length/8), pitch=length/n
    for(const s of sides) {
      const gap=open?6:0
      b('bedrock',s*(length+gap)/2,H*.46-4,-depth-3,length-gap,H+10,5)
      for(let i=0;i<n;i++){
        const x=s*(i+.5)*pitch
        if(open && i===0)continue
        const phase=i*4.72+s*1.6+(side?2:0), h=H+Math.sin(phase)*2
        const z=-depth+.41*Math.cos(phase)
        const rows=lod?3:1
        for(let j=0;j<rows;j++){
          const step=(h+5)/rows
          rock(g,(i+j)%3?'cliff.1':'cliff.2',x+.42*Math.sin(j+phase),-5+step*j,z,
            pitch*1.31,step+1.63,6.65-j*.46,.095*Math.cos(phase+j))
        }
        rock(g,'basaltColumn',x+1.62,-4,z+2.82,2.86,h*.83,2.92,.71*i)
        if(!side && lod && i%2) {
          k.add('arch',{x,y:5,z:z+3.25,w:4.6,h:6.9,d:1.1})
          k.add('glassWindow',{x,y:6,z:z+3.56,w:1.98,h:3.42,lights:false})
        }
        if(lod){
          rock(g,'rock.l',x-1.77,-.8,z+3.24,4,2.76,3.88,phase)
          if(!opts.dark || i%2) geode(g,x-1.93,.21,z+4.91,1.47,false)
          for(let j=0;j<3;j++){
            const ht=2.11+(j+1)*(1+.65*Math.sin(phase))
            g.c('shale',x+j-1,h-ht/2,z+3.37,.83,.028,ht,6)
          }
        }
      }
    }
    if(open){
      k.add('stoneArchway',{z:-depth+1,w:15,h:13,d:4})
      b('shale',0,H/2+6,-depth,15.3,H-11,5.2)
    }
  }
  wall(hw,hd+bank,opts.openN,false)
  if(g.ctx.key==='d.bell_square'){
    for(const road of g.ctx.roads??[]){
      if(road.kind==='tunnel')minePassage(g,road,road.start.x?wing:bank)
    }
  }
  for(const s of sides){
    g.at(0,0,0,()=>wall(hd,hw+wing,s<0?opts.openW:opts.openE,true),-s*half)
    if(opts.southRail!==false){
      const halfGap=opts.openS?5.5:0, n=Math.ceil((hw-halfGap)/5.5), step=(hw-halfGap)/n
      for(let i=0;i<n;i++){
        const x=s*(halfGap+(i+.5)*step)
        k.add('railing',{x,z:hd-.18,w:step})
        if(i%3===1)rock(g,'rock.l',x,-2,hd+1.23,6,3.1,3.5,i*.32)
      }
    }
  }
}

function cavernStall(g,x,z,awningMat='warning'){
  const yaw=z>0?Math.PI:0
  const remap=awningMat==='warning'?{}:{velvet:awningMat==='felt'?'slate':'copperPatina'}
  g.k.add('marketStall',{x,z,yaw,remap,lights:false})
  prop(g,awningMat==='warning'?'oreCrate':'kegTap',x+Math.sign(x)*2.26,0,z,.78,yaw)
  prop(g,'chainLamp',x-.94,2.38,z-Math.sign(z)*.79,.62)
  g.light([x-.94,1.64,z-Math.sign(z)],0xffb561,.59,5.4,{kind:'lamp'})
}

function seam(g,x,z,height){
  for(let j=0;j<5;j++){
    const h=height*(.43+.2*Math.sin(j*4.41+x))
    rock(g,'basaltColumn',x+j*1.7,-1,z,2.54,h,3.58,j*.41)
    if(j%2===0)geode(g,x+j*1.7,0,z+1.97,1.56)
  }
}

function tiers(g,levels,x,z) {
  const {b,k,lod}=g
  b('shale',x,levels*3-1,z-2,31,levels*6+2,5)
  for(let j=0;j<levels;j++) {
    const y=j*6
    b('web',x,y-.22,z+1.8,31,.44,3.68)
    for(let i=-3;i<=3;i++){
      const a=x+i*4.32
      k.add('railing',{x:a,y,z:z+3.44,w:4.32})
      k.add('arch',{x:a,y,z:z+.78,w:4.27,h:5.93,d:.84,mat:'granite'})
      const cold=(i+j*2)%4===0
      k.add('glassWindow',{x:a,y:y+.79,z:z+.71,w:1.84,h:2.64,lights:false,
        remap:cold?{light:'crystal'}:(i+j)%3?{light:'darkWood'}:{}})
      if(lod){
        g.r('steel',[a,y-2.9,z+.47],[a,y-.21,z+3.19],.13)
        if(i===0||i===-2)k.add('crates',{x:a,y,z:z+2.21,scale:.78})
      }
    }
    if(j+1<levels){
      const a=x+Math.sign(x)*16.83
      if(levels===2){
        for(const s of sides)k.add('straightStair',{x:a+s*.73,y:y+(s+1)*1.5,z:z+1.92,
          yaw:s<0?0:Math.PI,h:3,d:3.36,w:1.46})
        b('web',a,y+2.89,z+4.11,3,.22,1.06)
      }else k.add(j%2?'spiralStair':'switchbackStair',{x:a,y,z:z+1.92,h:6,d:3.36,w:3.1})
    }
  }
}

// 水层、暗床与浅滩分开。浅滩在水下 0.2 米，只有贴岸处进入泡沫深度。
function river(g,w,z) {
  const {b,k}=g, bridge=z===0, width=w+12, span=bridge?14:19, top=bridge?-1.24:-1.08
  b('bedrock',0,top-3.66,z,width,1,span+4)
  b('sump',0,top-.085,z,width,.17,span)
  const count=Math.ceil(width/5), pitch=width/count
  for(const s of sides){
    const edge=z+s*span/2
    b('bedrock',0,top-1.7,edge-s*.32,width,3,.96)
    for(let i=0;i<count;i++){
      const x=(i+.5)*pitch-width/2
      g.detail('arch.quayWall',{x,y:top-1.53,z:edge,w:pitch,h:2.49,yaw:s<0?0:Math.PI},
        ()=>b('shale',0,1.24,0,pitch,2.48,1))
      if(i%3===1){
        rock(g,'rock.m',x,top-.68,edge-s*.86,2.4,.98,1.41,i*.81)
        if(i%2 || !bridge)geode(g,x,top+.1,edge-s*.97,.89)
      }
    }
  }
  if(!bridge){
    // 岸边凿出引水沟；主街与末端码头间由横向栈道衔接。
    for(const x of [-38,0,38]){
      k.add('winch',{x:x-1.82,z:28,scale:.72})
      k.add('crates',{x:x+1.75,z:27.6,scale:.82})
      streetLight(g,x+2.59,0,31.22)
      for(const s of sides)bollard(g,x+s*2.68,0,32.7)
    }
  }
}

function gallery(g, ctx, count) {
  // S4 停靠点在沿轴检修廊中央。脚下开笼口，当前层由升降平台补齐。
  const active = ctx.at?.y ?? ctx.activeY ?? (ctx.floor ?? 0) * 3
  const stops = ctx.stops ?? Array.from({ length: count }, (_, i) => i * 6)
  const top = stops[stops.length - 1]
  for (const s of sides) for (const a of sides) g.b('steel', s * 1.92, top / 2, a * 3.23, .18, top + .5, .18)
  for (const y of stops) {
    if (!y || (!ctx.showAllFloors && y > active)) continue
    for (const s of sides) {
      g.b('web', s * 7.9, y - .16, 0, 12.2, .32, 6.24)
      for(let j=-3;j<=3;j++)g.k.add('railing',{x:j*4,y,z:s*3.1,w:4})
      g.k.add('railing',{x:s*14,y,yaw:half,w:6.18})
      g.r('steel', [s * 1.97, y - 3, -3.16], [s * 9, y - .18, -3.16], .14)
      streetLight(g,s*12,y,-2.43,true)
    }
  }
  g.b('steel', 0, active - .14, 0, 3.6, .28, 6.14)
  for (const s of sides) g.b('rivet', 0, active + .022, s * 2.9, 3.5, .043, .19)
}

export const models = {
  // 唯一露天区段：雪山采石碉堡要塞（无溶洞洞顶与钟乳，保留苍茫风雪堡墙与井口卷扬塔）
  'd.surface_fort'(g) {
    const { b } = g
    shoulder(g, 96, 44, 'gneiss', 'signal', 'ballastStop')
    // 北/东/西雪崖峭壁与锯齿堡墙，北侧中轴留出地表城门通道
    for (const s of sides) {
      b('shale', s * 27, 2.2, -22.8, 42, 4.4, 2.6)
      b('chalk', s * 27, 4.55, -22.8, 42.4, .42, 2.8)
      for (let j = 0; j < 7; j++) {
        const x = s * (10 + j * 5.8)
        b('gneiss', x, 5.1, -22.8, 2.4, 1.3, 2.2)
        b('chalk', x, 5.88, -22.8, 2.55, .28, 2.35)
        rock(g,'cliff.3',x,-2,-28-(j%2)*2.76,9.54,16+j%3*3.64,8.18,.16*j)
      }
      // 东西翼雪岩崖台与高耸井口防风铁架
      for (let j = -2; j <= 2; j++) if (j !== 0 || s < 0) {
        rock(g,'cliff.3',s*52.9,-2,j*9,11,13+Math.abs(j)*3,9,-s*half)
      }
      b('web', s * 44, 6.2, -16.5, .45, 12.4, .45)
      b('web', s * 40.5, 6.2, -16.5, .45, 12.4, .45)
      b('bell', s * 42.25, 12.2, -16.5, 4.4, .45, 1.2)
      b('warning', s * 42.25, 9.6, -16.5, 3.6, 1.2, .18)
      // 南侧低矮防风雪矮墙
      b('shale', s * 27, .9, 22.4, 42, 1.8, 1.4)
      b('chalk', s * 27, 1.9, 22.4, 42.2, .3, 1.55)
    }
  },
  'd.lift_plaza'(g, ctx) {
    shoulder(g, 100, 56, 'steel', 'pipeValve', 'counterweight')
    cavernShell(g, 100, 56, { openN: true, openS: true, openE: true, openW: true, wallH: 27 })
    gallery(g, ctx, 14)
    for (const x of [-36, -12, 12, 36]) {
      g.b('steel', x, .016, 0, .2, .04, 56)
      for (const s of sides) prop(g, 'railSwitch', x + s, 0, 5.3)
    }
    for (const s of sides) {
      cavernStall(g, s * 44.5, -5.2, 'oxide')
      cavernStall(g, s * 44.5, 5.2, 'warning')
    }
  },
  // mornhall-survey.png 主检验区段：城心钟场（96×48）
  'd.bell_square'(g) {
    const { b, t, at, fine } = g
    shoulder(g, 96, 48, 'gneiss', 'hoodedBrazier', 'soundCone')
    cavernShell(g, 96, 48, { openN: true, openS: true, openE: true, openW: true, wallH: 25, tieredN: true })
    // 裂钟共鸣广场同心青铜环、放射线与八角石铺台
    b('salt', 0, .012, 0, 14.4, .024, 9.2)
    b('gneiss', 0, .018, 0, 13.4, .024, 8.2)
    for (const rad of [1.85, 2.34, 3.88, 4.24, 5.8, 6.24]) t('bell', 0, .038, 0, rad, .046, half)
    for (let i = 0; i < 16; i++) {
      at(0, 0, 0, () => {
        b('oxide', 0, .036, 3.09, .47, .056, 1.24)
        b('lip', 0, .034, 5.02, .22, .04, 1.38)
      }, i * Math.PI / 8)
    }
    // 广场东西两侧嵌入式窄轨矿车道（避开中央钟纹圆场）
    for (const s of sides) {
      for (const a of sides) {
        const mid=a*3.46, end=s*(28-39/2)
        b('pitwood',end,.103,mid,.31,.14,1.19)
        for(const rail of sides){
          const z=mid+rail*.36
          b('steel',s*28,.032,z,39,.05,.14)
          b('web',end,.236,z,.19,.36,.19)
          g.r('steel',[end,.32,z],[end+s*.46,.065,z],.063)
          b('rivet',end+s*.106,.337,z,.045,.078,.078)
        }
        b('pitwood',end,.334,mid,.17,.16,1.17)
      }
      // 四角钟场火盆石座 + 声号铜柱（站在道缘，绝不阻挡门口与人行）
      for (const a of sides) {
        const bx = s * 7.8, bz = a * 5.25
        b('gneiss', bx, .34, bz, 1.24, .68, 1.24)
        b('bell', bx, .72, bz, 1.38, .12, 1.38)
        g.light([bx,1.86,bz],0xff9a51,.36,4.8,{kind:'fire',pool:1.8})
        if (fine) prop(g, 'chimeLantern', bx, .78, bz, .86)
        else {
          b('web', bx, 1.15, bz, .68, .74, .68)
          b('ember', bx, 1.7, bz, .23, .36, .23)
          b('oxide', bx, 1.94, bz, .69, .12, .69)
        }
      }
      // 北侧岩壁背依高耸三层石窗矿台回廊，强化莫恩霍尔“石窗矿台”垂直立体感
      tiers(g, 3, s * 26, -26.5)
      // 东西翼广场热茶/矿石摊点
      cavernStall(g, s * 44, -5.1, 'warning')
      cavernStall(g, s * 44, 5.1, 'felt')
    }
  },
  'd.dome_floor'(g) {
    const { b, t } = g
    shoulder(g, 96, 44, 'gneiss', 'surveyTripod', 'faultModel')
    cavernShell(g, 96, 44, { openN: true, openS: true, openE: true, openW: false, wallH: 26 })
    for (const x of [-38, -23, 14, 31]) seam(g, x, -24, 24)
    for (const rad of [3.2, 5.4, 7.6]) t('quartz', 0, .032, 0, rad, .048, half)
    b('salt', 0, .014, 0, 16, .024, 7.2)
    for (const s of sides) cavernStall(g, s * 43.5, 5.1, 'felt')
  },
  'd.guard_barracks'(g) {
    shoulder(g, 104, 52, 'shale', 'ballastStop', 'signal')
    cavernShell(g, 104, 52, { openN: false, openS: true, openE: true, openW: false, wallH: 24, tieredN: true })
    for (const s of sides) {
      tiers(g, 2, s * 26, -28.5)
      for (let i = 0; i < 3; i++) prop(g, 'bunkChest', s * (8 + i * 1.88), 0, 6.2)
      cavernStall(g, s * 46, -5.2, 'warning')
    }
  },
  'd.ore_market'(g) {
    shoulder(g, 96, 44, 'salt', 'oreTruck', 'assayScales')
    cavernShell(g, 96, 44, { openN: true, openS: true, openE: true, openW: true, wallH: 24 })
    for (const s of sides) {
      for (let i = 0; i < 3; i++) prop(g, 'oreCrate', s * (7.68 + i * 1.92), 0, -5.7, 1.18)
      cavernStall(g, s * 43.5, -5.2, 'warning')
      cavernStall(g, s * 43.5, 5.2, 'felt')
      cavernStall(g, s * 24, 5.3, 'oxide')
    }
  },
  'd.miners_quarter'(g) {
    shoulder(g, 100, 56, 'pitwood', 'minersPick', 'drillBit')
    cavernShell(g, 100, 56, { openN: true, openS: false, openE: false, openW: true, wallH: 25, tieredN: true })
    for (const x of [-30, 30]) tiers(g, 3, x, -30.5)
    for (const s of sides) cavernStall(g, s * 45, 5.4, 'warning')
  },
  'd.axis_chapter'(g) {
    shoulder(g, 96, 48, 'web', 'axisMark', 'drillRig')
    cavernShell(g, 96, 48, { openN: true, openS: true, openE: false, openW: true, wallH: 25, tieredN: true })
    for (const s of sides) {
      for(const side of sides){
        g.b('oxide',s*24,.016,side*5.91,38,.04,.21)
        g.k.add('pipes',{x:s*25.71,z:side*6.03,yaw:side>0?Math.PI:0,scale:.73})
      }
      tiers(g, 3, s * 25, -26.5)
    }
  },
  'd.stone_tiers'(g, ctx) {
    gallery(g, ctx, 10)
    shoulder(g, 96, 44, 'gneiss', 'pitLamp', 'lunchPail')
    cavernShell(g, 96, 44, { openN: true, openS: true, openE: true, openW: true, wallH: 26, tieredN: true })
    for (const x of [-26, 26]) tiers(g, 10, x, -25)
  },
  'd.iron_galleries'(g, ctx) {
    gallery(g, ctx, 8)
    shoulder(g, 104, 52, 'web', 'axisMark', 'cableReel')
    cavernShell(g, 104, 52, { openN: false, openS: true, openE: true, openW: true, wallH: 26, tieredN: true })
    for (const s of sides) {
      tiers(g, 8, s * 27, -29)
      g.at(s * 26, 0, 23, () => truss(g, 44))
    }
  },
  'd.upper_tier'(g, ctx) {
    gallery(g, ctx, 2)
    shoulder(g, 96, 44, 'salt', 'brokenToken', 'pitLamp')
    // 穹下上层，矿柱低收。
    cavernShell(g, 96, 44, { openN: false, openS: true, openE: false, openW: true, wallH: 21 })
    for (const x of [-38, -21, 12, 30]) seam(g, x, -25, 21)
  },
  'd.central_station'(g) {
    shoulder(g, 100, 56, 'steel', 'signal', 'railSwitch')
    cavernShell(g, 100, 56, { openN: true, openS: false, openE: true, openW: true, wallH: 25 })
    rails(g, 100, 0)
    for (const s of sides) {
      prop(g, 'routeChart', s * 38, 0, -5.2, 1.37)
      prop(g, 'punchClock', s * 38, 0, 5.2)
      cavernStall(g, s * 45, -5.3, 'oxide')
    }
  },
  'd.rail_bridge'(g) {
    bed(g,96,48,true)
    river(g, 96, 0)
    for(const s of sides)for(let i=-4;i<=4;i++){
      const x=10*i, z=s*2.54
      if(i%2)streetLight(g,x,0,z)
      else if(i)geode(g,x,0,z,.67)
    }
    truss(g, 96)
    cavernShell(g, 96, 48, { openN: true, openS: false, openE: true, openW: true, wallH: 24, southRail: false })
    for (const x of [-32, 32]) prop(g, 'signal', x, 0, 3)
  },
  'd.black_road_gate'(g) {
    shoulder(g, 96, 44, 'coal', 'brokenToken', 'hoodedBrazier')
    cavernShell(g, 96, 44, { openN: false, openS: false, openE: true, openW: true, wallH: 22, dark: true })
    g.at(-30, 0, 0, () => arch(g), half)
    for (const s of sides) g.at(-47, 0, s * 9, () => seam(g, 0, 0, 18), -s * half)
  },
  'd.dark_river'(g) {
    shoulder(g, 104, 52, 'pitwood', 'kegTap', 'cableReel')
    cavernShell(g, 104, 52, { openN: true, openS: false, openE: false, openW: true, wallH: 24, dark: true, southRail: false })
    river(g, 104, 35.5)
    for (const x of [-38, 0, 38]) {
      g.b('pitwood', x, -.24, 26, 7.2, .5, 15)
      for (const s of sides) g.c('web', x + s * 3.1, -2.5, 33, .37, .43, 7, 8)
    }
    for (const s of sides) cavernStall(g, s * 45.5, 5.2, 'oxide')
  }
}
export function build(k, ctx) { return buildModel(models, k, ctx) }
