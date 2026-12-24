import { MeshBasicMaterial } from '../../../three.module.js'
import { kit, buildModel, half, sides } from './materials.js'
import { foundry, girder, seam as oreFault, prop, rock, geode, bench, board, bollard, streetLight } from './props.js'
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
export function build(k,ctx) {
  if(!ctx.districtLayout)return buildModel(models,k,ctx)
  const g=kit(k,ctx),d=ctx.districtLayout
  const level=Object.fromEntries(d.surfaces.map(s=>[s.id.split('.').at(-1),s.elevation.y]))
  const depth=Math.min(...d.bands)-3.5
  const rim=d.backdrop?.find(b=>b.kind==='cavern')
  if(rim)enclose(g,d,rim,depth)
  supports(g,d,depth)
  apron(g,d,depth,ctx.roads??[])
  const name=d.id.split('.').at(-1)
  const pieces=caverns[name]
  if(!pieces)return
  for(const [x,z,width,height] of pieces.pillars)
    separate(g,'pillar/'+x+'/'+z,'lot',part=>buttress(part,x,depth,z,width,height))
  for(const [id,x,z,w,h,yaw,top=0] of pieces.faces){
    separate(g,'outcrop/'+x+'/'+z,'lot',part=>{
      foundry(part,id,x,top+h,z,w,h+Math.abs(depth),4,yaw)
      if(id===mouth)part.light([x+Math.sin(yaw),top+2,z+Math.cos(yaw)],0x81cce1,.74,6.4,{kind:'crystal',drop:2})
      else part.at(x,top,z,()=>fracture(part,w*.7,h*.61,x+z),yaw)
    })
  }
  for(const [id,x,z,base,h=0,scale=1,yaw=0] of pieces.tools){
    if(id==='chainBlock'){
      separate(g,'hoist/'+base,'lot',part=>part.at(x,level[base]+h,z,()=>{
        part.b('web',0,.12,0,.86,.24,.86)
        part.b('cageSkin',0,1.66,0,.23,3.26,.25)
        part.b('bell',0,3.2,0,.42,.28,2.57)
        part.r('steel',[0,2.05,0],[0,3.17,-1.13],.094)
        prop(part,id,0,3.02,-1.05,.81)
      },yaw))
    }else prop(g,id,x,level[base]+h,z,scale,yaw)
  }
  pieces.detail(g,level)
  for(const job of crews[name]??[])worker(g,...job)
  lightRoutes(g,d,name,level)
}

// 近侧单件用各自的局部包围盒。实体、附件和灯芯一起退场，闭合洞壳另按壁段处理。
function separate(g,name,kind,draw,position,bridgeSupport,family){
  const {ctx}=g
  if(!ctx.motion)return draw(g)
  ctx.motion({id:ctx.districtLayout.id+'/'+name,pivot:[0,0,0],draw:k=>draw(kit(k,ctx)),update(group){
    if(group.userData.cutKind)return
    group.userData.cutKind=kind
    if(kind==='lot'&&!family?.children&&/\.(surface_fort|stone_tiers)$/.test(ctx.districtLayout.id))
      group.userData.staticScenery=true
    if(family?.facade)group.userData.lot=true
    if(family?.children?.length)group.add(...family.children)
    family?.siblings?.push(group)
    if(bridgeSupport)group.userData.bridgeSupport=bridgeSupport
    if(kind==='fixture')group.traverse(node=>{
      node.userData.noPick=true
      node.castShadow=false
    })
    if(position)group.userData.lightId=typeof position==='string'?position:(ctx.hookId??ctx.id)+'/'+position.join('/')
  }})
}

// 近岩可见面：倾斜采台上压一层碎片岩，两道斜节理在采台边缘交汇。
function fracture(g,w,h,seed){
  const dip=Math.sin(seed)*.14,split=Math.cos(seed)*w*.2
  g.b('fault',0,h*.42,-.47,w,h,.97,0,0,dip)
  for(const s of sides){
    const end=s*w*.49,dx=end-split
    const u=(end+split)*.5,span=Math.abs(dx)
    g.b(s>0?'spall':'bedding',u,h*.53+u*dip,.13,span*.96,h*.73,1.18,.12*s,.075*s,dip)
    g.b('fault',u,h*.29+u*dip,.43,span,.43,1.23,.15,.09*s,dip)
    g.b('bedding',u,h*.34+u*dip,.57,span*.92,.29,1.39,.12,.08*s,dip)
    g.c('seep',u,-.57,.21,span*.23,span*.46,2.76,6)
  }
  // 沿断口收进一线深色碎屑，插入两侧岩片，侧看时也没有离面黑线。
  g.b('fault',split,h*.58,.19,.65,h*.69,.97,.04,0,-.04)
  g.path('bedrock',.075,[split-.12,h*.87,.64],[split,h*.6,.69],
    [split-.16,h*.5,.68],[split+.18,h*.3,.66])
}

// 远壁独立合批，不参与通行、点选和日照投影。封口只在相机位于拱外时让视。
function caveBatch(g,part,draw,children){
  const {ctx}=g
  if(!ctx.motion)return draw(g)
  ctx.motion({
    id:ctx.districtLayout.id+'.'+part,pivot:[0,0,0],draw:k=>draw(kit(k,ctx)),
    update(group){
      if(group.userData.layer==='backdrop')return
      group.userData.cutKind=part==='ceiling'?'ceiling':'lot'
      if(children?.length)group.add(...children)
      group.traverse(node=>{
        node.layers.set(3)
        node.userData.layer='backdrop'
        node.userData.noPick=true
        node.castShadow=false
      })
    }
  })
}

// 岩壁上的透风孔、斜撑和灯龛。口内台面由黑至亮三次退进，微光仅来自孔内矿灯。
function drift(g,x,y,z,w,cold){
  const {b,r}=g
  g.at(x,y,z,()=>{
    // 门套深入暗岩，台沿伸至栈道，凿面退进处仍然封住矿道侧面。
    b('fault',0,1.62,-1.57,w+.78,3.84,3.2)
    b('bedrock',0,1.53,0,w,3.12,.42)
    b('stratum',0,3.35,.08,w+1.2,.7,.96)
    b('footstone',0,-.24,.18,w+1.6,.47,2.1)
    b('pitwood',0,.04,1.23,w+1.65,.18,.26)
    for(const s of sides){
      const u=s*(w*.5-.15)
      b('cageSkin',u,1.48,.42,.4,3.05,.44)
      r('pitwood',[u,1.87,.52],[u*.49,3,.52],.19)
      r('web',[u,-1.97,-.69],[u,-.28,1.18],.14)
      b('bell',u,.7,.67,.42,.13,.14)
      if(s===(cold?-1:1))b(cold?'vein':'ember',u*.79,2.09,.41,.19,.47,.2)
    }
    b('steel',0,.84,1.21,w+.36,.08,.09)
    for(const u of [-.46,0,.46])b('web',u*w,.47,1.18,.08,.89,.09)
  })
}

// 连续的暗色岩芯露在竖缝里。各采面按不同标高换向，断层深入岩芯，
// 不在外表铺薄板。竖井的凿面另限进深，给贴壁栈道和矿口留净空。
function quarry(g,width,low,high,seed,shaft=false){
  const height=high-low,reach=shaft?1.68:2.38
  g.b('fault',0,low+height*.5,-2.65,width+2.6,height+.64,5.6)
  const bays=Math.max(2,Math.round(width/9.7))
  const edge=i=>width*(i/bays-.5)+(i&&i<bays?width/bays*.21*Math.sin(seed+i*4.3):0)
  for(let i=0;i<bays;i++){
    const left=edge(i),right=edge(i+1),x=(left+right)*.5,w=right-left
    const phase=seed+i*2.24
    let y=low
    for(let j=0;y<high;j++){
      const swing=Math.sin(phase+j*2.47),dip=Math.cos(phase*.66+j*1.92)
      const end=high-y<20?high:y+13+5.4*swing
      const h=end-y,face=reach*(.73+.16*swing)
      // 收进去的半面与凸出的断口共用节理。留窄缝见后方暗岩。
      const tint=dip>.4?0x96a1b2:dip<-.36?0x8491a4:0x909cad
      g.k.box('blackwellShale',x+.14*dip,y+h*.5,face-2.2,w-.24,h+.55,4.4,
        .022*dip,.072*swing,.056*dip,tint)
      // 在同一断面凿出竖向沟缝，两边楔形岩脊向不同方向缩进。
      const seam=right-w*.24
      g.at(seam,y+h*.5,face-.62,()=>{
        const r=w*.25
        g.c('fault',0,0,0,r*(.8+swing*.28),r*(.9-dip*.32),h+.17,5)
      },-.048*dip,[1,1,(shaft?.82:1.46)/(w*.25)])
      const lip=w*(.22+.065*dip)
      g.at(left+lip*.86,y+h*.47,face-.94,()=>{
        g.c('fault',0,0,0,lip*(.64+.21*dip),lip*1.11,h+.34,6)
      },.08*swing,[1,1,(shaft?.99:1.48)/lip])
      y=end
    }
  }
  // 只在洞壳留整块掏空下缘的岩檐。宽根埋进面内，尖部接在下一层岩肩。
  if(!shaft){
    const count=height>60?2:1
    for(let i=0;i<count;i++){
      const a=seed*.67+i*3.5,w=width*(.34+.085*Math.cos(a))
      const y=low+height*((i+.52+.19*Math.sin(a))/count)
      g.at(width*.15*Math.cos(a),y,-.63,()=>{
        g.c('bedding',0,-2,0,w,w*.43,5.4,8)
        g.c('fault',0,1,0,w*.81,w*1.04,1.35,8)
        g.c('spall',0,2.5,0,w*.42,w*.92,2.28,8)
      },.055*Math.sin(a),[1,1,4.45/w])
    }
  }
}

// 岩肋的轮廓沿高度收放。短侧脊咬进主脊，在节理处错开断口。
function crag(g,x,z,low,high,r,phase,cap='bedding'){
  const h=high-low
  let y=low,last=1.57*r
  const n=Math.max(3,Math.ceil(h/10))
  for(let i=1;i<=n;i++){
    const a=phase+2.43*i,t=i/n
    const end=i===n?high:low+h*(i+.21*Math.sin(a))/n
    const flare=1.45*Math.pow(Math.abs(2*t-1),4)
    const radius=r*(.79+.18*Math.sin(a)+.43*flare)
    const mid=(end+y)*.5,span=end-y
    g.at(x,mid,z,()=>{
      g.c('fault',0,0,0,radius,last,span+.42,7)
      const u=r*.47,v=r*.22
      g.c('fault',u,-span*.11,v,r*.24,last*.74,span*.93,5)
      const heel=r*(.55+.19*Math.sin(a))
      g.c('fault',-u,-span*.18,v*.88,heel*.53,heel,span*.92,5)
      if(Math.sin(a)>.18)g.c(cap,-u,span*.22,-v,radius*.81,r*.16,span*.66,6)
    },phase+.34*Math.cos(a),[1,1,.86])
    y=end
    last=radius*(1+.15*Math.cos(a))
  }
}

// 石窗层的外围只用页岩、坑木、灯芯三个材质。凿面、夹矿和暗口都以顶点色
// 区分，和所属岩段一起合批、一起让视，不为每户再建一份悬空的窗模型。
function stoneTierFace(g,width,low,high,seed,index){
  const stone=(color,...args)=>g.k.box('blackwellShale',...args,color)
  const {b,r}=g
  const span=width/2
  // 岩芯退到洞底后，开口两侧的整块岩肩从岩芯一直延伸到外露面。
  stone(0x51596a,0,(low+high)/2,-4,width+2.8,high-low+1,5,0,0,0)
  function recess(x,y,w,style){
    const tunnel=style===0,niche=style===1
    const halfW=w*.5
    g.at(x,y,0,()=>{
      stone(0x303442,0,1.86,-1.36,w,4.3,.46,0,0,0)
      stone(0x80889a,0,-.22,.96,w+1.4,.48,5.64,0,0,0)
      stone(0xa0acb7,0,3.72,.53,w+1.68,.61,4.9,.052,0,0)
      for(const s of sides){
        const u=s*(halfW-.23)
        stone(0x7d899b,u,1.72,.64,.58,3.64,4.26,0,0,-s*.038)
        stone(0x939eb0,u*.86,3.17,.8,1.21,.72,4,.03,0,s*.74)
        b('pitwood',u,1.7,2.83,.21,3.45,.24)
        r('pitwood',[u,2.09,2.85],[u-s*.95,3.42,2.85],.125)
        r('pitwood',[u,-2.49,.46],[u,-.19,3.69],.165)
      }
      b('pitwood',0,3.42,2.86,w+.52,.27,.34)
      b('pitwood',0,-.22,3.76,w+1.46,.3,.27)
      if(tunnel){
        // 轨头伸入洞内，第二道拱架后方保留暗部。
        for(const s of sides){
          b('pitwood',s*.7,.084,1.21,.12,.13,4.92)
          b('pitwood',s*(halfW-.68),1.34,.46,.23,2.82,.34)
        }
        b('pitwood',0,2.79,.46,w-.88,.19,.34)
        b('ember',halfW-.65,2.33,2.62,.19,.41,.21)
        return
      }
      const n=niche?1:3
      b('pitwood',0,1.56,1.29,w-.5,3.24,.37)
      for(let j=0;j<n;j++){
        const u=(j-(n-1)/2)*(w-1.1)/n,sw=niche?1.24:(w-1.54)/n
        stone(0x4b5364,u,1.75,1.57,sw,1.78,.25,0,0,0)
        if(j!==1||index%3)b('ember',u,1.74,1.71,sw-.25,1.29,.08)
        b('pitwood',u,1.73,1.78,.092,1.51,.13)
        b('pitwood',u,1.98,1.78,sw,.086,.13)
      }
      b('pitwood',0,.81,1.85,w-.8,.21,.79)
      b('pitwood',0,1.04,3.65,w+.87,.11,.13)
      for(let j=-2;j<=2;j++)b('pitwood',j*w*.244,.51,3.65,.094,1.09,.11)
      if(!niche){
        b('pitwood',0,3.18,3.41,w+.71,.17,1.48,.29)
        for(const s of sides)b('pitwood',s*halfW*.66,.41,2.67,.79,.8,.81)
      }
    })
  }
  let y=low
  for(let row=0;y<high;row++){
    const a=seed*.23+row*2.04
    const h=high-y<12?high-y:6.87+1.55*Math.sin(a)
    const dip=.112*Math.sin(seed+row*.61)
    const opening=width>=12&&y>1&&h>4.9&&(row+index)%3===1
    const style=(row+2*index+Math.floor(row/3))%3
    const w=style===0?5.68:style===1?3.54:6.9
    const x=(width-w-5)*.32*Math.cos(a)
    const strips=opening?[[-span,x-w/2],[x+w/2,span]]:[[-span,span]]
    if(opening){
      recess(x,y+.53,w,style)
      stone(0x8895a7,x,y+2.13+h*.5,.06,w+.53,h-3.92,4.7,.065,0,0)
    }
    for(const [start,end] of strips){
      // 层面沿同一倾角逐段错动，每片至少压进背岩 0.8 米。
      const n=Math.max(1,Math.round((end-start)/7.6))
      let left=start
      for(let j=1;j<=n;j++){
        const p=a+j*3.74
        const right=j===n?end:start+(j+.18*Math.sin(p))*(end-start)/n
        const u=(left+right)*.5,length=right-left
        const z=1.58+.61*Math.cos(p)+.37*Math.sin(a)
        const cy=y+h*.5+(opening?0:u*dip*.53)
        const tint=Math.sin(p)>.5?0x919dad:Math.sin(p)<-.45?0x737e92:0x8492a7
        stone(tint,u,cy,z-3.4,length+.32,h+1.23,6.8,.09*Math.cos(p),.08*Math.sin(p),dip)
        // 采窗两肩留出岩芯。单块斜切面收进层内，避免沿整排窗缝出檐。
        const ledge=cy-h*.16+Math.cos(p*3)*.68
        const rake=dip+.34*Math.sin(p*2.3),nose=u+.09*length*Math.sin(p)
        stone(0x637187,nose,ledge,z-1.6,length*.68,1.93,4.84,-.26,.16,rake)
        stone(0x9aa4af,u-.16*length,ledge+.58,z-1.47,length*.41,1.04,4.8,.21,-.17,rake-.23)
        if((row+j+index)%3===0){
          for(let k=-2;k<=2;k++){
            const t=k*.29
            stone(0x424a5b,nose+t,ledge-.31+t*rake,z+.44,.113,.59,.98,-.24,0,-.3+rake)
          }
        }
        left=right
      }
    }
    y+=h
  }
  stone(0x69768a,0,low+3.2,.8,width+1.2,7.3,6.8,.36,0,.04)
  stone(0x7d8c9c,0,high-2,1.42,width+2.2,7.6,7.81,-.31,0,0)
}

// 主井外壳每段只用页岩、坑木和灯芯。
// 岩段被让视时，切口两端也会露出。沿切口做一条带顶撑的检修台，
// 让礁状矿带、挑木和灯龛在转角处仍有可见的厚度。
// 矿道口按负载分工。溜槽下探，绞车向井心伸臂，回风机沉进岩肋，只有值班台围栏。
function shaftBench(g,x,y,z,yaw,side,w,job){
  const iron=0x547881,brass=0xd49a5e,soot=0x282432
  const {k,b,r}=g
  g.at(x,y,z,()=>{
    const span=w*.37
    const plate=(color,x,y,z,w,h,d,tilt=0)=>k.box('darkWood',x,y,z,w,h,d,tilt,0,0,color)
    const shaft=(color,a,b,r)=>k.rod('darkWood',a,b,r,color)
    if(job==='intake'){
      b('fault',0,.85,.19,w*.92,4.67,4.32)
      plate(soot,0,1,2.44,w*.71,3.47,.41)
      for(let j=0;j<4;j++)plate(iron,0,-.28+j*.81,2.73,w*.74,.34,1.04,.46)
      for(const s of sides)shaft(brass,[s*w*.31,2.68,2.36],[s*w*.31,6.59,.31],.32)
      return
    }
    if(job==='vent'){
      b('fault',0,1.91,.04,w,5.49,3.71)
      shaft(iron,[0,2,.45],[0,2,2.35],2.17)
      shaft(soot,[0,2,2.3],[0,2,2.43],1.76)
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4
        shaft(brass,[0,2,2.49],[1.7*Math.cos(a),2+1.7*Math.sin(a),2.49],.16)
      }
      shaft(iron,[0,2,2.29],[0,2,2.79],.51)
      plate(iron,0,-.32,1.74,w*.94,.43,3.38)
      return
    }
    if(job==='hopper'){
      b('fault',0,.32,.32,w*.91,4.1,3.73)
      for(const s of sides)r('pitwood',[s*2.43,-5.61,.3],[s*2.43,.47,3.57],.34)
      plate(brass,0,.39,3.29,w,.68,1.46)
      k.cylinder('darkWood',0,-.62,4.44,2.89,.84,3.81,8,0x745448)
      k.cylinder('darkWood',0,-2.68,4.44,.91,.91,.65,8,iron)
      k.cylinder('darkWood',0,1.29,4.44,3,3,.35,8,iron)
      for(const s of sides)b('fault',s*.94,1.4,4.23,2.61,1.22,2.38,.19,.34,s*.31)
      return
    }
    if(job==='chute'){
      b('fault',0,1.88,-.21,w,5.86,3.61)
      plate(soot,0,1.03,1.61,w*.71,3.74,.19)
      for(const s of sides){
        plate(brass,s*w*.28,-.14,3.41,.29,1.76,5.24,.69)
        shaft(iron,[s*w*.28,-4.67,-.19],[s*w*.28,-1.51,5.19],.34)
      }
      plate(iron,0,-.78,3.28,w*.61,.36,5.6,.69)
      for(let j=-1;j<=1;j++)b('fault',j*w*.14,.69,2.14,w*.17,1.28,1.58,.34,j,.21)
      return
    }
    if(job==='derrick'){
      b('fault',0,.31,-.61,w*.86,3.57,3.91)
      plate(iron,0,-.37,1.77,w*.96,.7,4.24)
      const tip=side*1.46
      b('pitwood',0,2.61,1.52,.64,5.43,.61)
      shaft(brass,[0,4.94,-.62],[tip,5.17,6.28],.28)
      shaft(brass,[0,.43,1.52],[tip*.78,5.08,4.84],.22)
      shaft(soot,[tip,5.22,6.07],[tip,.24,6.07],.093)
      shaft(iron,[tip,-1.67,6.07],[tip,.29,6.07],1.08)
      shaft(brass,[tip,.13,6.07],[tip,.42,6.07],1.19)
      for(const s of sides)r('pitwood',[s*span,-3.89,-.53],[s*span,-.51,3.62],.28)
      return
    }
    k.box('blackwellShale',0,1.85,-.34,w*.87,4.34,2.35,0,0,0,0x282030)
    for(let j=0;j<6;j++)k.box('darkWood',0,-.11,1.26+j*.52,w,.24,.49,0,0,0,j%2?0x965940:0x875442)
    for(const s of sides){
      const u=span*s
      b('pitwood',u,1.87,1.08,.47,3.87,.44)
      b('pitwood',u,-.47,1.34,.43,.55,6.31)
      r('pitwood',[u,-4.58,-1.67],[u,-.57,3.99],.25)
      r('pitwood',[u,1.93,1.37],[u*.49,3.94,1.37],.21)
      b('pitwood',u,.56,3.85,.21,1.51,.22)
      b('pitwood',u,1.14,2.55,.17,.17,2.62)
    }
    b('pitwood',0,1.14,3.86,w*.81,.16,.17)
    k.box('darkWood',0,3.98,.58,w*.98,.56,2.72,0,0,0,0x9a7156)
    if(job==='watch'){
      k.box('darkWood',0,4.44,1.2,w*1.07,.22,4.36,.14,0,0,0x3a7778)
      for(const s of sides)b('pitwood',span*s,2.02,3.02,.28,4.04,.27)
    }else{
      for(const u of [-1,-.16,.68])
        k.box('darkWood',u,.54,2.43,.78,1.04,1.24,0,.04*u,0,0x9c6545)
    }
    b('ember',side*span*.74,2.84,1.54,.44,.87,.44)
    for(let j=-2;j<=2;j++){
      const u=j*w*.21,v=5.24+side*j*.74
      k.box('blackwellShale',u,v,-.56,w*.36,1.58,4.5,.14,j*.09,side*.41,0x675752)
      k.box('blackwellShale',u,v+.24,1.51,w*.26,.42,.72,.12,j*.08,side*.41,0xf6b665)
    }
  },yaw)
}

// 破碎带用宽窄交错的斜岩片包住实芯。斜切面和挑檐共用一张页岩材质。
function shaftScarp(g,x,z,low,high,seed,w){
  const {k}=g
  let y=low
  for(let j=0;y<high;j++){
    const a=seed+2.32*j,dip=.15+.28*Math.sin(a),swing=Math.cos(a*.73)
    const end=high-y<12?high:y+7.9+2.67*Math.sin(a),h=end-y
    const span=w*(1.06+.29*swing)
    const u=x+.16*w*Math.sin(a*.68),v=z+1.11*swing
    const tint=[0x8a7774,0x998989,0x706877,0x757988][j%4]
    g.at(u,y+h*.5,v,()=>{
      k.cylinder('blackwellShale',0,0,0,span*.48,span*.69,h+1.67,7,tint)
      k.cylinder('blackwellShale',w*.23,-h*.13,w*.23,span*.21,span*.54,h*.84,5,tint)
      if(swing>-.48){
        k.box('blackwellShale',0,-h*.16,.23,span*1.18,.82,w*.84,-dip*.52,.2,dip,0x968274)
        k.box('blackwellShale',0,-h*.16-.52,.22,span*1.13,.37,w*.82,-dip*.52,.2,dip,0x554c51)
      }
    },a,[1,1,.89])
    y=end
  }
}

function shaftRim(g,width,low,high,seed,index){
  const {k,at,b,r}=g
  const bays=Math.ceil(width/6.1),step=width/bays
  b('fault',0,(high+low)*.5,-1.61,width+3.42,high-low+1,4.62)
  for(let j=0;j<=bays;j++){
    const x=j*step-width/2
    shaftScarp(g,x,-1.78,low,high,seed+j*3.9,step*1.07)
  }
  for(const s of sides){
    const y=17+(seed+index*9+s*7)%25
    const job=['hopper','watch','intake','derrick','stores'][(index+(s>0?2:0))%5]
    if(index%2===0||s>0)
      shaftBench(g,s*(width*.5+2.75),y,-1.62,s*half,index%2?s:-s,job==='watch'?6.1:7.4,job)
    if(index%3===1&&s<0)shaftBench(g,s*(width*.5+2.53),y+32+4*s,-1.81,s*half,-s,6.1,'intake')
  }
  // 两侧排风管沿着岩缝折向回风室，接头与托台随同一壁段让视。
  const side=index%2?1:-1
  const pipe=(a,end,radius,color)=>k.rod('darkWood',a,end,radius,color)
  const ox=width*.24*side
  for(const s of sides){
    const x=ox+s*.54,h=21+seed%15
    const run=[[x,low,4],[x,h,4],[x-4*side,h+4,4],[x-4*side,high,4]]
    for(let j=1;j<run.length;j++)pipe(run[j-1],run[j],s>0?.42:.31,s>0?0xc78559:0x548d89)
    for(let y=2+index%5;y<high;y+=8){
      const u=x-side*Math.min(4,Math.max(0,y-h))
      pipe([u,y-.17,4],[u,y+.17,4],.54,0xf3cf93)
      b('pitwood',u,y,2.03,.29,.28,4)
    }
  }
  const landings=index%3===0?[32+seed%12]:[12+seed%8,61+index%4*4]
  for(const y of landings){
    const u=(y<30?-2:1)*side,w=Math.min(9+seed%4,width*.59)
    at(u,y,0,()=>{
      k.box('blackwellShale',0,1.77,2.13,w*.64,4.1,2.76,0,0,0,0x212235)
      k.box('darkWood',0,4.16,3.63,w*.73,.48,1.12,0,0,0,0x98745f)
      k.box('darkWood',0,-.29,3.69,w,.57,5.42,0,0,0,0x88665a)
      for(const s of sides){
        b('pitwood',s*w*.31,1.97,3.64,.41,3.96,.48)
        r('pitwood',[s*w*.31,-3.99,1],[s*w*.31,-.42,6.09],.24)
        r('pitwood',[s*w*.31,2.36,3.88],[s*w*.15,4.13,3.88],.19)
      }
      if(y>50){
        // 高层为管线阀室，百叶向下压住风口。
        for(let j=0;j<4;j++)k.box('darkWood',0,.41+j*.76,4.06,w*.61,.66,.24,.34,0,0,0x527371)
        k.box('darkWood',0,3.91,5.01,w*.87,.38,3.27,.19,0,0,0x81583e)
      }else if(index%3===0){
        for(let j=-2;j<=2;j++)b('pitwood',w*j*.24,.54,6.12,.14,1.24,.15)
        b('pitwood',0,1.12,6.12,w,.16,.16)
      }else{
        // 下层卸料槽落在双撑上，前缘只设两侧的止轮块。
        k.box('darkWood',0,-.61,6.71,w*.44,.31,3.12,.46,0,0,0x587274)
        for(const sign of sides)b('pitwood',sign*w*.32,.51,5.33,w*.17,1.08,1.87)
      }
      b('ember',side*w*.21,2.01,3.97,.42,.87,.39)
      // 黄铜矿在壁段端头断开，仅在一侧露头。
      for(let j=0;j<4;j++){
        const u=side*(j*1.46-w*.42)
        k.box('blackwellShale',u,6.3+j*.69,1.17,2.52,.58,4.51,0,.08*j,.38*side,0xd9a469)
      }
    })
  }
}

// 每区一条凿岩线。相邻段共用折点，连续背岩从河床下穿到拱肩。
function enclose(g,d,{ring,height},depth){
  const tiers=d.id.endsWith('.stone_tiers')
  const shaft=d.id.endsWith('.lift_plaza')
  const bottom=Math.min(depth-6,...d.backdrop.filter(b=>b.kind==='water').map(b=>b.height-4))
  const faces=ring.map((a,i)=>{
    const b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.z-a.z
    return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,width:Math.hypot(dx,dz),yaw:Math.atan2(-dz,dx),
      seed:Math.abs(a.x*89+a.z*53+b.z*29),corner:a}
  })
  for(const [index,{x,z,width,yaw,seed,corner}] of faces.entries()){
    caveBatch(g,'quarry.'+index,rock=>{
      const {at,b}=rock
      if(shaft)return at(x,0,z,()=>shaftRim(rock,width,bottom,height,seed,index),yaw)
      at(x,0,z,()=>{
        if(tiers)return stoneTierFace(rock,width,bottom,height,seed,index)
        quarry(rock,width,bottom,height,seed)
        // 岩脚与拱顶出挑不同，削薄中部以承托沿层矿廊。
        b('seep',0,bottom+2.8,1,width+1.1,6.3,5.1,.28,0,.03)
        b('fault',0,height-2.4,1.86,width+1.6,6.9,6.8,-.31)
        if(seed%3!==0){
          const y=2+seed%9
          drift(rock,Math.sin(seed)*width*.17,y,2.62,Math.min(width*.52,6.5),seed%4===1)
          if(height>43)drift(rock,0,height-26-seed%13,2.69,Math.min(width*.64,7.4),true)
        }
      },yaw)
      const {x:cx,z:cz}=corner
      const radius=2.7+seed%5*.29
      crag(rock,cx,cz,bottom,height,radius,seed,tiers?'fault':'bedding')
    })
  }
  const lift=d.connections.find(c=>c.machine?.kind==='cage')
  if(lift&&lift.machine.stops.length>2)shaftWall(g,d,lift)
  caveBatch(g,'ceiling',roof=>{
    // 连续岩帽封住最上层；外圈斜板咬进挑出的拱肩，向中心收进两层岩腹。
    const reach=Math.max(...ring.map(p=>Math.hypot(p.x,p.z)))
    roof.c('fault',0,height+7,0,reach+5,reach+5,4,24)
    for(const {x,z,width,yaw,seed} of faces){
      roof.at(x,height,z,()=>{
        roof.b('bedding',0,1.7,6,width+4,7.6,20,-.38,0,.04*Math.sin(seed))
        roof.b('fault',0,4.7,15,width+1.7,3+seed%4,12,-.26,.075)
        roof.c('gneiss',width*.27,-1.3,5,2.67,.28,5+seed%6,6)
      },yaw)
    }
  })
}

// 斜杆、承重索和岩楔共享同一个锚心。沿层的索只接相邻岩楔，不跨矿井。
function mineWalk(g,x,y,z,w,index){
  const {b,r,c}=g
  const bays=Math.ceil(w/4.2),step=w/bays
  const lamps=[]
  g.at(x,y,z,()=>{
    b('footstone',0,-.17,0,w,.32,2.15)
    for(const s of sides){
      b('cageSkin',0,-.42,s*.93,w,.41,.26)
      b('bell',0,-.13,s*1.08,w,.092,.08)
    }
    b('steel',0,-1.49,.94,w,.16,.18)
    for(const h of [.49,1.01])b(h>.5?'lip':'web',0,h,.98,w,.076,.081)
    let anchor
    for(let j=0;j<=bays;j++){
      const u=j*step-w*.5
      b('cageSkin',u,-.26,.96,.15,2.72,.17)
      if(j<bays)r('pitwood',[u,j%2?-1.45:-.44,.99],[u+step,j%2?-.44:-1.45,.99],.122)
      if((j+index)%2===0){
        const head=[u,3.96,-2.2]
        const heel=[u,-.39,.99]
        r('web',heel,head,.065)
        b('bell',...head,.63,.41,.48)
        b('cageSkin',u,3.96,-3.52,.36,.29,2.77)
        b('web',u,-.39,-1.63,.18,.23,5.43)
        r('cageSkin',[u,-2.26,-3.7],heel,.138)
        b('warning',u,-.58,1.11,.55,.84,.05)
        b('rivet',u,-.39,1.15,.49,.09,.07)
        if(anchor)g.path('web',.045,anchor,[u-step,3.26,-2.1],head)
        anchor=head
      }else if(j===1+index%2||(bays>=8&&j===bays-1-(index+bays)%2)){
        // 两端装卸口各留一盏，短挑台只照进洞的一端。
        const cold=(j+index)%3===0
        b('steel',u,1.46,.97,.11,1.07,.11)
        b('bell',u,1.96,.96,.72,.11,.55)
        c(cold?'vein':'flame',u,1.63,.96,.15,.22,.53,6)
        c('oxide',u,1.33,.96,.25,.24,.12,6)
        lamps.push({u,cold})
      }
    }
  })
  return lamps
}

// 井笼两侧的顶梁承托导轮。钢索从导轨上的夹座绕过轮缘，止于井壁的双撑锚梁。
// 下拉索在停靠层下穿出，避免穿过装卸净空。
function shaftRig(g,x,z,top,line,side,s){
  const {b,r,t}=g
  const rail=side===1?z:z-2.98
  const y=top+3.66
  const u=x+s*1.48,v=x+s*7.4
  const az=rail+side*.39
  const hub=[u,y+.36,az]
  const upper=[v,top+9.4,line-side*1.97]
  const lower=[v,top-6.48,line-side*4.79]
  const clamp=[u,top-9,rail]
  b('web',u,y,az,.94,.36,1.48)
  for(const sign of sides){
    const px=u+sign*.24
    b('cageSkin',px,y+.25,az,.12,.63,.68)
    r('bell',[px,y+.3,az],[px,y-.2,rail],.08)
  }
  r('lip',[u-.42,hub[1],az],[u+.42,hub[1],az],.109)
  t('web',...hub,.33,.105,0,half)
  for(const sign of sides)t('bell',u+sign*.109,hub[1],az,.36,.046,0,half)
  b('bell',u,y-.81,rail,.47,.42,.48)
  g.path('steel',.085,[u,y-.81,rail],[u,hub[1],az-side*.33],[u,hub[1]+.33,az],upper)
  b('lip',u,top-9,rail,.47,.45,.56)
  r('web',clamp,lower,.085)
  for(const p of [upper,lower]){
    b('bell',...p,.83,.65,.69)
    b('web',v,p[1],(p[2]+line+side*1.65)*.5,.5,.33,Math.abs(p[2]-line)+1.82)
    for(const sign of sides){
      r('cageSkin',p,[v+sign*1.1,p[1]-1.72,line+side*.67],.147)
      b('rivet',v+sign*.24,p[1],p[2]-side*.37,.099,.13,.1)
    }
  }
}

// 井顶检修廊有自己的小绞盘，吊斗挂在栏外。下层水管从顶梁转进检修洞。
function serviceDrift(g,x,y,z,hoist){
  const {b,r,t}=g
  g.at(x,y,z,()=>{
    for(const s of sides){
      b('pitwood',s*1.92,1.84,-.87,.28,3.78,.31)
      b('bell',s*1.92,.56,-.87,.34,.19,.39)
      r('web',[s*1.92,-2.58,-2.93],[s*1.92,-.28,1.28],.18)
      b('web',s*1.92,-.28,-.94,.32,.37,4.72)
      r('pitwood',[s*1.92,2.29,-.87],[s*1.21,3.62,.17],.15)
    }
    b('pitwood',0,3.49,.12,4.24,.28,.36)
    b('oxide',0,3.83,-.75,4.64,.21,2.52,.19)
    b('warning',-1.41,3.01,.08,.69,.73,.12)
    b('lip',-1.41,3.01,.16,.39,.39,.06,0,0,.79)
    prop(g,'chainLamp',1.52,3.47,.26,.92)
    if(!hoist){
      for(const s of sides){
        const u=-1.18+s*.32
        g.path('oxide',.24,[u,6.4,-4.2],[u,6.4,-2.23],[u,5.72,-1.57],[u,1.41,-1.57],[u,.82,-2.21],[u,.82,-3.91])
        for(const h of [1.44,3.18,4.72])g.c('bell',u,h,-1.57,.3,.3,.16,8)
      }
      t('warning',-.89,1.49,-1.14,.51,.089)
      for(let i=0;i<3;i++)b('bell',-.89,1.49,-1.14,1,.07,.09,0,0,i*1.05)
      r('steel',[-.89,1.49,-1.72],[-.89,1.49,-1],.12)
      return
    }
    b('cageSkin',0,3.53,.44,.41,.39,5.23)
    r('steel',[0,3.62,-1.86],[0,4.99,-1.86],.16)
    r('web',[0,4.99,-1.86],[0,3.66,2.74],.094)
    t('bell',0,3.37,2.78,.41,.1)
    r('web',[.35,3.35,2.78],[.35,.24,2.78],.065)
    for(const s of sides)r('steel',[.35,.24,2.78],[.35+s*.97,-.81,2.78],.064)
    g.c('pitwood',.35,-1.48,2.78,1.02,.72,1.42,8)
    for(const h of [-.87,-1.81])g.c('bell',.35,h,2.78,h> -1?1.08:.88,h> -1?1.08:.88,.15,8)
    for(const u of [-.33,.13,.6])g.c('fault',u+.35,-.79,2.78,.16,.43,.58+u*.36,5)
  },0)
}

function shaftWall(root,d,lift){
  const {x,z}=lift.from.at,{stops}=lift.machine,top=stops.at(-1)
  const plaza=d.id.endsWith('lift_plaza'),iron=d.id.endsWith('iron_galleries')
  // 主井贯通，朝向井心的两侧开出上下错层运矿廊。住户井背靠有石窗的崖壁，
  // 铁廊井在攀梯的对侧运料，北边留空给离井转台与通往穹下的高阶。
  const flanks=plaza?[[1,11.5,40,24],[-1,-22.5,43,19]]:iron?[[1,10,28,11]]:[[-1,-13.6,37,3]]
  for(const [side,line,width,start] of flanks){
    const cx=iron?8:plaza?1:-2
    // 井壁两根落地岩肋各自让视。井心与栏外斜索仍跟各自的锚梁同组。
    for(const s of sides)caveBatch(root,'pier.'+side+'/'+s,g=>{
      g.at(cx,0,line,()=>{
        const post=s*width*.51
        if(plaza){
          g.b('fault',post,top*.5+8,-1,3.52,top+30,3.41)
          shaftScarp(g,post,-1,-6,top+23,post+side*5,5.72)
          const works=s>0?[[28,8.2,'chute'],[47,6.1,'vent'],[82,7.8,'derrick']]:
            [[16,6.4,'watch'],[61,7.6,'derrick'],[76,5.1,'chute']]
          for(const [h,w,job] of works)shaftBench(g,post,h,-3.61,Math.PI,s,w,job)
          shaftBench(g,post-s*2.26,s>0?55:43,-.79,-s*half,s,5.62,s>0?'stores':'vent')
        }else crag(g,post,-1,-6,top+23,3.34,post+side*5,iron?'bedding':'fault')
        g.b('cageSkin',post,top*.5+4,2.3,.46,top+11,.39)
      },side===1?Math.PI:0)
    })
    const crew=[]
    caveBatch(root,'gallery.'+side,g=>{
      g.at(cx,0,line,()=>{
        quarry(g,width,start,top+20,side*width,true)
        if(plaza){
          // 每层检修门另一侧留出断崖。近廊底面以下伸出片岩，
          // 上部断口收到栏后，给巡检人留出整条踏面。
          for(let i=0;top-6*i>start;i++){
            const y=top-6*i
            const center=(side>0?-6.8:1.2)+3.8*Math.sin(i*2.63)
            const slope=side*(i%2?.32:-.41)
            for(let j=-2;j<=2;j++){
              const x=center+j*2.71,h=y+2.68+slope*j*2.63
              const depth=1.89+.32*Math.sin(i+j*1.7)
              g.k.box('blackwellShale',x,h,.64,4.37,2.65,depth+.91,.15,j*.11,slope,0x746267)
              g.k.box('blackwellShale',x,h-.81,1.36,3.78,.76,depth,.07,j*.07,slope,0xb7a18b)
              g.k.box('blackwellShale',x,h-.66,2.21,3.21,.21,.42,.16,j*.08,slope,0xf4b66d)
            }
          }
          // 从下廊折上半层检修台。支点钉进矿带，锚端与下方悬臂相接。
          const u=side>0?-5.93:1.06
          g.at(u,top-6,0,()=>{
            for(let i=0;i<9;i++){
              const x=i*.41-2.87,h=(i+1)*.29
              g.b('pitwood',x,h-.11,3.39,.44,.22,1.37)
              if(i%4===0)g.b('web',x,h+.46,4.04,.11,1.21,.11)
            }
            for(const z of [2.94,4.02])g.r('pitwood',[-3.21,-.12,z],[.64,2.48,z],.14)
            g.r('bell',[-2.87,1.28,4.04],[.41,3.6,4.04],.089)
            g.b('pitwood',1.72,2.48,3.42,2.29,.26,1.62)
            g.b('web',1.72,3.59,4.04,2.74,.1,.1)
            g.b('web',2.78,3.04,4.04,.13,1.2,.13)
            g.r('pitwood',[2.65,.3,.73],[2.65,2.39,4.02],.16)
            prop(g,'pitLamp',2.19,2.62,3.21,.9)
          })
        }
        // 从下层往井后收，岩腹接两端肋柱。
        g.b('fault',0,start-1,-3.84,width,5.1,6.1,-.42)
        for(const sign of sides){
          const u=width*.31*sign
          g.b('bedding',u,start-1.4,-4.31,width*.36,6.68,6.15,-.49,0,.16*sign)
          if(plaza||iron)oreFault(g,u,top-15+sign*4,1.26,width*.14,5.8)
          else for(let i=0;i<6;i++){
            // 住户井的岩缝压在锚杆后方，矿带与凿面同倾角且埋入整层岩体。
            const y=9+i*10.6+sign*1.7,dip=.13*Math.sin(i+sign),w=width*.24
            g.k.box('blackwellShale',u,y,.22,w,2.32,3.46,-.14,.21,dip+.24,0x737f91)
            g.k.box('blackwellShale',u-sign*1.6,y+.52,.57,w*.52,.93,3.08,.12,-.19,dip-.3,0x929dad)
          }
        }
        for(const [i,y] of stops.entries()){
          if(y<start+2||(!plaza&&i%2&&y<top-6))continue
          const tier=(top-y)/6
          const offset=plaza&&tier<3?(side>0?[-.32,-15,11.63]:[8.61,-7.83,11.63])[tier]:
            (i%2?1:-1)*width*(plaza?.21+.087*Math.cos(4.22*i):.23)
          drift(g,offset,y,2.02,5+i%3,i%4===0)
          if(plaza&&tier>2){
            // 提矿线在两个中继层交接，检修口一高一低。其余层沿斜向脉带收窄。
            if(tier===4||tier===7){
              serviceDrift(g,offset,y,3.86,tier===4)
              worker(root,cx-side*(offset+1.14),line-side*4.29,'lamp',0xd48c4e,side,y,crew)
            }else{
              const base=-offset*.94
              for(let j=0;j<4;j++){
                g.b('bedding',base+j*1.63,y+1.3+j*.75,.46,3.29,1.55,3.3,.18,.09*j,.44)
                g.b('bell',base+j*1.63,y+1.42+j*.75,2.09,2.32,.14,.4,.16,.08*j,.38)
              }
            }
          }
          // 主井仅留一条贯通廊，其他挑台从检修口伸向井笼，各有自己的端点。
          const through=plaza?tier===1||tier===7:y>=top-12||i%3===0
          const span=through?width:plaza?width*(.42+.055*(i%4)):width*.54
          const center=through?0:Math.sign(offset)*Math.min(Math.abs(offset),.5*(width-span))
          const lamps=mineWalk(g,center,y,3.86,span,i)
          if(plaza&&tier<3){
            const hand=Math.sign(offset)
            if(tier<2)serviceDrift(g,offset,y,3.86,tier===0)
            for(const {u:local,cold} of lamps){
              const u=cx-side*(local+center)
              g.light([u,y+1.63,line-side*4.82],cold?0x93ddff:0xffac62,.68,6.4,
                {kind:cold?'crystal':'wall',drop:1.63,shadow:false})
            }
            worker(root,cx-side*(offset-.65*hand),line-side*3.87,tier===1?'lamp':'sample',
              [0xcd5841,0x3b99ab,0xd79a4c][tier],hand*side,y,crew)
            if(tier===0)worker(root,cx-side*(offset+2.85),line-side*4.09,'book',0x499c8c,-side,y,crew)
            if(side===1&&tier===1){
              // 检修口下方的铁锈矿夹层连续楔进页岩，露头跟随厚岩倾角。
              for(let j=0;j<4;j++){
                const x=-.4+j*2.14,h=y+1.98+j*.72
                g.b('fault',x,h,1.42,3.84,1.61,1.77,.04,.05*j,.31)
                g.k.box('blackwellShale',x,h,2.19,2.84,.38,.39,.04,.05*j,.31,0xc99360)
              }
              for(const sign of sides){
                const u=3.42+sign*2.14
                g.b('pitwood',u,y+2.17,2.77,.27,4.45,.27)
                g.r('pitwood',[u,y+2.68,2.78],[u+sign*1.84,y+4.62,4.76],.17)
                g.b('bell',u,y+1.05,2.77,.34,.21,.34)
              }
              // 检修廊上端沿断层凿出斜槽。竖梯在平台背面入岩，避开井笼。
              for(let j=0;j<5;j++){
                g.b('bedding',-11+j*1.48,y+2.06+j*.64,1.09,3.23,.87,2.42,.12,.09*j,.34)
                g.b('bell',-11+j*1.48,y+2.16+j*.64,2.15,2.16,.13,.42,.12,.07*j,.34)
              }
              for(const s of sides)g.b('pitwood',-10.8+s*.55,y+3.67,2.54,.16,7.53,.16)
              for(let j=1;j<18;j++)g.b('steel',-10.8,y+j*.39,2.59,1.27,.088,.12)
              drift(g,-10.8,y+6,2.02,3.61,true)
              worker(root,cx+12.39,line-3.76,'book',0xc15940,1,y,crew)
            }
          }
          if(plaza&&tier===2){
            const u=offset+2.63
            for(const s of sides)g.b('bell',u+s*.92,y+.41,3.91,.59,.76,.97)
            g.b('pitwood',u,y+.68,3.91,2.5,1.07,1.46)
            g.b('oxide',u,y+1.19,3.91,2.68,.15,1.56)
          }
        }
      },side===1?Math.PI:0)
    },crew)
    // 一侧斜索伸入井口时，只让开该侧绞轮和锚梁。整面岩壁和远廊不随井笼退场。
    if(plaza)for(const s of sides)caveBatch(root,'rig.'+side+'/'+s,
      g=>shaftRig(g,x,z,top,line,side,s))
  }
}

// 地面、孔洞与台沿统一由 terrain-skin 生成。这里仅按局部岩层支撑挑出的梯肚、井笼与廊架。
function cageSupports(g,d,c,lamps){
  const first=c.from.at,last=c.to.at
  const {x,z}=first,sign=d.id.endsWith('iron_galleries')?1:-1
  const h=last.y-first.y,mid=z+sign*1.58
  // 高井保留四根通长导轨，逐层设空腹桁架。背侧亦能看见吊篮与停靠层。
  if(h<=14)foundry(g,'arch.liftShaft.winchTimber.h12',x,first.y-1,mid,3.25,h+5,3.14,sign>0?Math.PI:0)
  else{
    for(const s of sides){
      for(const v of [z,mid+sign*1.4]){
        g.b('cageSkin',x+s*1.48,h/2+1,v,.23,h+6,.26)
        g.b('bell',x+s*1.61,h/2+1,v,.056,h+6,.18)
      }
      // 卷筒靠两侧立柱布置，留出井笼中间的观察窗。上下索头均入轴座。
      const u=x+s*1.28
      g.r('steel',[u,-1,mid],[u,h+3.81,mid],.067)
      g.b('bell',u,-1,mid,.49,.5,.47)
      g.b('web',x+s*1.41,h+3.66,mid,.59,.34,3.56)
      g.t('bell',u,h+3.81,mid,.54,.087,0,half)
      g.r('steel',[u-.28,h+3.81,mid],[u+.28,h+3.81,mid],.128)
    }
    g.b('web',x,-1,mid,3.28,.31,.37)
    g.b('web',x,h+3.81,z,3.34,.18,.23)
  }
  for(const [i,y] of c.machine.stops.entries()){
    for(const s of sides){
      g.b('lip',x+s*1.45,y+.78,z,.13,.16,.13)
      girder(g,[x+s*1.49,y-1.3,mid],[x+s*1.49,y-.22,z-sign*1.18],.09)
    }
    g.b('steel',x,y-.13,z,2.97,.24,.65)
    g.b('warning',x+1.12,y+1.51,z,.5,.77,.08)
    for(let j=0;j<4;j++)g.b((i+1)&(1<<j)?'flame':'bell',x+1.12,y+1.3+j*.14,z-sign*.056,.34,.055,.04)
    if(h>14){
      const rear=mid+sign*1.4
      g.b('footstone',x,y-.17,mid,3.21,.28,3.15)
      g.b('bell',x,y-.19,rear,3.67,.39,.37)
      g.b('lip',x,y+.027,rear,3.44,.052,.41)
      for(const s of sides){
        g.b('web',x+s*1.49,y-.16,mid,.26,.46,3.4)
        if(i){
          g.r('cageSkin',[x+s*1.49,y-5.84,z],[x+s*1.49,y-.3,rear],.087)
          g.r('steel',[x+s*1.49,y-5.84,rear],[x+s*1.49,y-.3,z],.06)
        }
        g.b('oxide',x+s*1.47,y+.47,rear,.36,.62,.4)
        g.b('rivet',x+s*1.47,y+.49,rear+sign*.21,.19,.35,.071)
      }
    }
    const side=i%2===0?1:-1
    const u=x+side*1.49,v=z-sign*.48
    // 每层只挂一盏，蓝晶标记终点，交替换侧便于从上方辨认站台。
    const end=y===last.y,point=[u,y+2.02,v]
    separate(g,'stop/'+i,'fixture',lamp=>{
      lamp.b('bell',u,y+2.42,z-sign*.23,.21,.18,.89)
      if(end){
        lamp.c('vein',u,y+2.02,v,.11,.22,.65,6)
        lamp.c('lip',u,y+1.68,v,.23,.145,.11,7)
      }else if(d.id.endsWith('.lift_plaza')){
        // 十三盏中继灯共用灯帽和灯笼材质，仍按各层灯号独立让视。
        lamp.c('flame',u,y+2.02,v,.14,.17,.42,6)
        for(const h of [1.78,2.26])lamp.c('bell',u,y+h,v,.2,.2,.1,6)
      }else prop(lamp,'pitLamp',u,y+1.68,v,.82)
    },point,null,lamps)
    g.light(point,end?0x99deff:0xffbf76,end?.98:.8,6.5,
      {kind:end?'crystal':'wall',main:end,drop:2.02,shadow:false})
    if(y>6){
      g.b('footstone',x,y+.019,z-sign*1.18,2.39,.038,1.59)
      for(const s of sides)g.b('lip',x+s*1.15,y+.048,z-sign*1.18,.086,.034,1.61)
    }
  }
}

function supports(g,d,depth) {
  for(const c of d.connections){
    const first=c.from.at,last=c.to.at
    if(c.machine?.kind==='cage'&&first.x===last.x&&first.z===last.z){
      // 石窗住户井在上廊正侧方，导轨、站板、挂灯随井塔一起让视。
      // 行走面由地形负责，站在廊上仍保留完整踏面。
      if(d.id.endsWith('.stone_tiers')&&g.ctx.motion){
        const children=[]
        separate(g,'residents','lot',part=>cageSupports(part,d,c,{siblings:children}),null,null,{children})
      }else cageSupports(g,d,c)
      continue
    }
    if(!c.steps&&c.kind!=='ramp')continue
    const points=c.steps?.anchors??c.centerline
    const count=points.length-1
    for(let i=0;i<count;i++){
      const a=points[i],b=points[i+1]
      const len=Math.hypot(a.x-b.x,a.z-b.z)
      if(len<.01)continue
      const dx=(b.z-a.z)/len,dz=(a.x-b.x)/len
      for(const side of sides){
        const x=dx*side*(c.width/2-.09),z=dz*side*(c.width/2-.09)
        const p=(v,offset)=>[x+v.x,v.y+offset,z+v.z]
        g.r('cageSkin',p(a,-.32),p(b,-.32),.117)
        if(c.kind==='fan'||c.width>3.12)continue
        g.r('lip',p(a,.84),p(b,.84),.039)
        if(i%4===0||len>1)g.r('web',p(a,-.34),p(a,.84),.059)
        if(i+1===count)g.r('web',p(b,-.34),p(b,.84),.059)
      }
    }
  }
  for(const s of d.surfaces){
    if(s.kind!=='catwalk'&&s.kind!=='boardwalk')continue
    const y=s.elevation.y
    // 石窗层上廊与边梁同属一层，桥让视后不留悬在角色前方的铁桁。
    const draw=part=>{
      // 住户井的悬臂从背壁挑到各自站台。上廊的线轴和站台腹梁随脚下廊层显隐。
      if(d.id.endsWith('.stone_tiers')){
        if(s.id.endsWith('.flat'))prop(part,'cableReel',-12,y,1)
        if(y>18)for(const x of [-11,-7]){
          girder(part,[x,y-3,-6],[x,y-.36,0],.135)
          part.b('steel',x,y-.47,-3,.19,.45,9)
        }
      }
      const p=s.outline
      for(let i=0;i<p.length;i++){
        const a=p[i],b=p[(i+1)%p.length],length=Math.hypot(b.x-a.x,b.z-a.z)
        if(length<1)continue
        girder(part,[a.x,y-.35,a.z],[b.x,y-.35,b.z],.1)
        if(y>18||s.edge[i].kind==='open')continue
        const offset=Math.max(depth,y-5.8)
        part.r('web',[a.x,offset,a.z],[a.x,y-.28,a.z],.106)
        if(length>3.3)part.r('steel',[a.x,y-1.87,a.z],[a.x+(b.x-a.x)*.36,y-.33,a.z+(b.z-a.z)*.36],.09)
      }
    }
    if(d.id.endsWith('.stone_tiers'))separate(g,'edge/'+s.id,'bridge',draw,null,s.id)
    else draw(g)
  }
}

function buttress(g,x,low,z,w,h){
  const {c}=g
  crag(g,x,z,low,low+h*.92,w*.33,x*.72+z)
  // 柱冠崩去一侧。断顶用高低不一的斜脊收口，留出街面灯架。
  g.at(x,low+h*.9,z,()=>{
    c('fault',0,0,0,w*.55,w*.38,h*.12,7)
    c('fault',w*.14,h*.048,0,w*.17,w*.45,h*.12,6)
    c('bedding',-w*.21,h*.033,w*.08,w*.12,w*.29,h*.087,5)
  },x-z)
  foundry(g,'nature.rockSet.basaltColumns.l',x,low,z,w*1.14,h*.4,w,Math.sin(x))
  const exposed=w>5
  if(exposed)geode(g,x+w*.29,low+2.8,z+w*.3,.65)
  if(!exposed||x<0)return
  const dist=Math.hypot(x,z),dx=-x/dist,dz=-z/dist
  // 岩钉伸到朝向街面的一侧，灯芯在石皮外而不埋在石柱内。
  const u=x+dx*w*.57,v=z+dz*w*.57,y=low+7.54
  g.r('web',[x,y+.61,z],[u,y+.61,v],.092)
  g.r('bell',[x+dx*w*.3,y-.34,z+dz*w*.3],[u,y+.58,v],.055)
  prop(g,'pitLamp',u,y-.27,v,.84)
  g.light([u+dx*.23,y+.07,v+dz*.23],0xffbf77,.74,5.6,{kind:'wall',drop:2.43})
}

function windows(g,x,y,z,w,row='arch.cliffDwelling.stoneWindowRow.w12',yaw=0){
  // 成排的岩居沿崖延伸，和沿街房屋一样按近端计入让视，避免只以屋心判定。
  separate(g,'niche/'+x+'/'+y+'/'+z,'lot',part=>foundry(part,row,x,y,z,w,4.8,2.3,yaw),
    null,null,{facade:true})
}
// 铁廊侧拉桅：外端锁紧于台下梁，索绕桅顶滑轮后回收到近壁卷筒。
function guy(g,x,y,z,back,h){
  separate(g,'guy/'+x+'/'+z,'lot',part=>part.at(x,y,z,()=>{
    const {b,r,t}=part
    const hub=[0,h,back]
    b('web',0,-.23,back*.5,.31,.31,-back+.56)
    b('bell',0,-.15,0,.54,.45,.49)
    b('cageSkin',0,h*.5,back,.21,h+.55,.3)
    b('lip',0,.08,back,.58,.22,.73)
    r('steel',[0,-.22,back+1.57],[0,2.1,back],.106)
    r('lip',[-.34,h,back],[.34,h,back],.077)
    t('bell',...hub,.26,.066,0,half)
    r('web',[-.4,.68,back-.27],[.4,.68,back-.27],.2)
    for(const s of sides){
      t('bell',s*.29,.68,back-.27,.27,.052,0,half)
      b('steel',s*.33,.41,back-.27,.1,.78,.21)
    }
    part.path('steel',.066,[0,-.13,0],[0,h+.19,back+.16],[0,h+.26,back],
      [0,h,back-.26],[0,.68,back-.27])
  }))
}
const mouth='nature.cliffFace.cave.h12',ledgeFace='nature.cliffFace.ledge.h12'
const notch='nature.cliffFace.concave.h12',cliff='nature.cliffFace.overhang.h12'
const arcade='arch.cliffDwelling.arcadeTier.w12'
// 收货台下层是备料场。轨道和木枕在卸车位下方，南侧靠挡木堆放支坑木。
function pitStores(g){
  // 东壁的层理从柱脚转向料场，在矿车道边削成斜坡。岩芯向东一直嵌进洞壳。
  separate(g,'cutBank','lot',p=>{
    p.b('fault',36,-3.9,18,29,8.2,31,.08,-.09,.20)
    p.b('fault',32,-2.7,7,22,9.1,15,.21,.16,.26)
    for(const [x,z,len,h,dip,yaw] of [
      [21,5,10,2.3,.17,.28],[22.4,12,8.4,.2,.23,.04],
      [21.7,18.2,7.7,-.37,-.11,-.14],[23,24,9,.76,-.23,-.24],
      [23.8,30,8.2,1.58,.09,.37]
    ]){
      p.at(x,h,z,()=>{
        p.k.box('blackwellShale',6,-6.2,0,12,8.7,len,dip,0,.27,0x716961)
        // 碎石带跨越层面断口，坡脚嵌入矿车道外的积灰。
        foundry(p,'nature.rockSet.rubble.l',1.83,-3.51,0,7.16,3.46,len*1.09,yaw-dip)
        for(let i=0;i<4;i++){
          const v=Math.sin(i*2.37+z),u=Math.cos(i*1.86+z)
          p.k.box('blackwellShale',4.5+v*.71,-2.92+i*.64,u*.8,
            8.6-i*.64,1.17,len*(.86-.085*i),dip+.13*u,.22*v,.29+.065*u,i===1?0x94847c:0x796e68)
        }
        foundry(p,'nature.rockSet.boulder.l',4.6,-1.46,.72,8.23,2.7+dip*2,len*1.09,-yaw*2)
        foundry(p,'nature.rockSet.boulder.l',1.63,-2.84,-len*.43,4.77,2.45-dip,len*.87,.51+dip)
      },yaw)
    }
  })
  separate(g,'siding','lot',p=>{
    // 道床两侧有落石，靠井一侧压低到枕木下方，不穿入车轮。
    p.k.box('blackwellShale',16.9,-3.11,17.2,3.7,3.54,15.6,0,0,0,0x79706b)
    for(const side of sides)for(let i=0;i<26;i++){
      const phase=i*1.32+side,r=.38+.19*Math.cos(phase)
      p.k.box('blackwellShale',16.9+side*(1.78+.15*Math.sin(i)),-2.7,9.77+.59*i,
        r*2.41,2.21,r*2.6,.17*Math.sin(i),phase,-side*.36,0x80716b)
    }
    for(let i=0;i<16;i++)p.b('pitwood',16.9,-1.27,9.91+.97*i,2.22,.18,.28)
    for(const s of sides)p.b('steel',16.9+s*.63,-1.11,17.2,.12,.17,15.6)
    for(const z of [12.6,15.6,21.7])prop(p,'oreTruck',16.9,-1.02,z,.95,half)
    for(const z of [16.8,21.1]){
      for(const s of sides)p.b('pitwood',16.9+s*1.51,.6,z,.32,4.2,.33)
      p.b('pitwood',16.9,2.59,z,4.08,.36,.43)
      p.r('steel',[15.39,1.43,z],[16.31,2.58,z],.086)
      p.r('steel',[18.41,1.43,z],[17.49,2.58,z],.086)
    }
    p.b('steel',16.9,2.26,18.94,.31,.34,5.67)
    p.r('steel',[16.9,2.23,18.32],[16.9,.24,18.32],.056)
    p.t('steel',16.9,.13,18.32,.18,.05,0,half)
  })
  separate(g,'pitTimber','lot',p=>p.at(8.4,-2.42,26.73,()=>{
    p.b('fault',0,-1.43,0,8.03,2.51,4.62)
    for(const u of [-1.49,1.28]){
      p.b('pitwood',u,-.2,0,.38,.61,2.36)
      for(const s of sides)p.b('steel',u,.37,.96*s,.12,1.07,.14)
    }
    for(let j=0;j<3;j++)for(let i=0;i<6-j;i++){
      const z=(i-(5-j)*.5)*.31,y=.24+j*.27
      p.k.rod('darkWood',[-2.35+.22*Math.sin(i+j),y,z],[2.4+.21*Math.cos(i*5+j),y,z],.152,0xc59161)
    }
    p.b('fault',.6,-3.17,5.6,7.1,2.62,4.42,-.16,-.3,.09)
    foundry(p,'nature.rockSet.boulder.l',-2.76,-2.47,5.82,9.4,3.11,7.74,.51)
    foundry(p,'nature.rockSet.boulder.l',1,-2.66,5.16,12.3,3.85,6.74,-.18)
    foundry(p,'nature.rockSet.rubble.l',-.32,-2.43,3.9,14.1,2.54,5.57,.09)
  },-.32))
}

// 井底的切石棚背靠内圈，西侧接空车线。料台、排水和石堆并入街床，棚架单独让视。
function cuttingYard(g,y){
  const {b,r}=g
  // 落水管接场边石槽，折向车线外侧。过道设齐平的篦条。
  b('fault',-8.21,y-1.77,17.54,7.16,3.06,1.1)
  b('web',-8.21,y-.18,17.49,7.14,.12,.8)
  g.k.box('iron',-8.21,y-.111,17.49,7.06,.016,.59,0,0,0,0x508b9d)
  for(const z of [17.12,17.88])b('footstone',-8.21,y-.15,z,7.16,.38,.15)
  for(let j=0;j<19;j++)b('steel',-11.55+j*.37,y-.032,17.5,.084,.085,.74)
  b('fault',-4.58,y-1.81,14.53,.87,3.1,6.16)
  b('web',-4.58,y-.205,14.53,.68,.092,6.16)
  g.k.box('iron',-4.58,y-.15,14.53,.55,.018,6.12,0,0,0,0x508b9d)
  for(const x of [-4.94,-4.23])b('footstone',x,y-.16,14.53,.14,.32,6.16)
  for(let i=0;i<6;i++)b('steel',-4.58,y-.095,12.17+i*.24,.76,.08,.064)
  // 双股短轨按矿车轴距铺设。远端收进料堆，近端靠防撞木止车。
  b('fault',-13.03,y-1.86,13.28,3.17,3.18,13.32)
  for(let j=0;j<18;j++)b('pitwood',-13.04,y-.22,6.97+j*.74,2.32,.17,.24)
  for(const s of sides){
    const x=-13.04+s*.63
    b('steel',x,y-.079,13.28,.108,.154,13.32)
    r('web',[x,y,18.52],[x,y+.62,19.65],.087)
    b('web',x,y+.27,19.65,.18,.76,.18)
  }
  b('pitwood',-13.04,y+.66,19.65,2.4,.3,.29)
  for(const z of [9.4,12.13,16.27])prop(g,'oreTruck',-13.04,y,z,.95,-half)
  // 毛坯按长短分垛，楔木卡住外圈。面向工位的垛留出一条吊运口。
  for(const [x,z,count,yaw] of [[-16.22,11.5,3,.13],[-16.65,15.97,2,-.21],[-8.37,19.53,2,1.5]]){
    g.at(x,y,z,()=>{
      b('fault',0,-1.59,0,3.78,3.09,4.18)
      for(const s of sides)b('pitwood',0,.04,s*1.15,3.5,.21,.31)
      for(let j=0;j<count;j++)for(let i=0;i<3-j;i++){
        const u=i-1+j*.5
        g.k.box('blackwellShale',u,.49+j*.71,0,.94,.7,3.22+.37*Math.sin(i+j),
          0,.039*Math.sin(j+x),0,j===1?0xb8ae9d:0x959ead)
        b('web',u,.49+j*.71,.89,.98,.72,.067)
      }
    },yaw)
  }
  b('fault',-8.34,y-1.7,10.15,6.72,3.38,3.78)
  separate(g,'cuttersShed','lot',p=>p.at(-8.34,y,10.15,()=>{
    const {b,r}=p
    for(const s of sides){
      for(const v of sides){
        const x=s*2.93,z=v*1.52,h=3.06-v*.35
        b('pitwood',x,h*.5,z,.25,h,.26)
        b('steel',x,.32,z,.31,.62,.32)
        r('pitwood',[x,h-.88,z],[x-s*.83,h-.07,z],.11)
      }
      b('pitwood',0,3.06-s*.35,1.52*s,6.57,.26,.31)
      b('pitwood',s*1.44,3.21,0,.17,.22,4.61,.226)
    }
    b('pitwood',0,1.51,-1.55,5.91,3.07,.17)
    for(let i=0;i<8;i++)b('web',(i-3.5)*.86,3.39,0,.85,.13,4.73,.226)
    b('steel',0,2.86,2.29,7.06,.16,.23)
    b('steel',3.19,2.85,2,.17,.14,.74)
    r('web',[3.4,2.85,2.29],[3.4,-.06,2.29],.113)
    r('web',[3.4,-.06,2.29],[3.76,-.06,2.29],.113)
    b('pitwood',0,.94,.24,4.38,.23,1.29)
    for(const s of sides)b('pitwood',s*1.78,.45,.24,.27,.93,1.18)
    b('fault',-.63,1.31,.24,1.7,.53,.89)
    r('steel',[.53,1.11,.37],[1.41,1.11,.62],.059)
    b('web',1.4,1.21,.62,.35,.27,.61,0,-.27)
    b('ember',-2.45,2.23,1.53,.27,.53,.26)
    for(const h of [1.93,2.55])b('web',-2.45,h,1.53,.39,.1,.43)
  }))
}

// 货运线、雨箅和边沟都嵌进原石面。铺轨宽度按矿斗轮距，止于端挡。
function channel(g,x,y,z,len,yaw=0,rail=false){
  const {b}=g
  g.at(x,y,z,()=>{
    const n=Math.ceil(len/(rail?.68:.25))
    b(rail?'ballast':'bedrock',0,.008,0,rail?1.98:.51,.015,len)
    for(let i=0;i<n;i++){
      const v=(i+.5)*len/n-len*.5
      b(rail?'pitwood':'grating',0,.021,v,rail?1.83:.45,.025,rail?.19:.078)
    }
    for(const sign of sides){
      const u=sign*(rail?.66:.27)
      b(rail?'web':'cut',u,.036,0,rail?.14:.11,.046,len)
      if(rail)b('steel',u,.061,0,.083,.018,len)
    }
  },yaw)
}

// 柱脚、铸铁抱箍和榫头。每一跨随自身而非整条街让视。
function stanchion(g,x,z,h,wood='pitwood'){
  g.b('footstone',x,.24,z,.62,.51,.62)
  g.b(wood,x,h*.5,z,.32,h,.32)
  for(const y of [.55,.87,h-.29])g.b('bell',x,y,z,.39,.13,.39)
  g.b('web',x,h-.04,z,.48,.23,.56)
}
function worktop(g,x,z,w,mat='pitwood'){
  g.b(mat,x,.92,z,w,.16,1.06)
  for(const s of sides)g.b('web',x+s*(w*.5-.19),.44,z,.19,.89,.93)
  g.b('bunk',x,.26,z,w-.23,.09,.83)
  g.b('bell',x,.86,z+.54,w,.08,.046)
}
function workLight(g,x,y,z,surface,cold=false){
  g.light([x,y,z],cold?0x8fd9ff:0xffb366,1.42,8.4,
    {kind:cold?'crystal':'wall',main:true,drop:y,surface:g.ctx.districtLayout.id+'.s.'+surface})
}
// 原创二维工位人物，仅作布景。旅客和可交谈居民仍由城市时刻表调度。
const crews={
  surface_fort:[[-4.21,-8.72,'watch',0xb44538,1]],
  dark_river:[[-11.87,.83,'lamp',0xbd673f],[-7.38,1.08,'sample',0x428e94,-1]],
  upper_tier:[[-4.13,-.65,'sample',0xb86640,-1]],
  lift_plaza:[[-6.98,7.39,'lamp',0xad5441],[-7.03,9.01,'book',0x428d96,-1],[-3.75,11.16,'sample',0xe1a243],
    [1.73,10.85,'book',0x467989,-1],[6.24,8.91,'lamp',0x9c603f,-1]],
  stone_tiers:[[4.05,17.36,'lamp',0xcc673b]],
  miners_quarter:[[-4.22,2.68,'lamp',0x428a98]],
  guard_barracks:[[9.81,-.36,'watch',0xb4483c]],
  ore_market:[[-8.94,-.34,'sample',0x459681],[-5.65,3.44,'book',0xb45745,-1]],
  central_station:[[1.12,-.79,'book',0x506fab],[-2.46,.46,'lamp',0x985141,-1]]
}
const helmets={
  watch:['     .oo.','    .oyyo.','   .baaaaa.','  .baaabbaab','  .oyyyyyyyo.'],
  book:['    ......','   .cccccc.','  .cChhCCCc.','  .yyyyoooo.',' .CCCCCCCCCC.'],
  mine:['    .....','   .oyyyo.','  .oyyoooya.',' .oooyyowyo.','.oyyyyyooyyy.']
}
const toolsInHand={
  watch:['  .aCCyCCa.  y',' .cccayacc. .o.',' .CCccycCC. .o.',' .aacoyooaa. o',' .aaa.yy.aasss','  .ssbaaaaa. o','  .bbooyobb. o','  .cCaaaCCc. o',' .ccCCaCCCcc.o'],
  book: ['  .CCyywwC.',' .cccwwccCC.',' .cccc.oooooo.',' .CCC.bwwwwww.',' .Cssoowwaaww.','  .ssbbwwwwss.','  .bbobboooos.','  .cCcCccCc.','  .cCcCccCc.'],
  sample:['  .CcwwwCC.  h',' .ccCbwwwc. hh',' .cCCbwwww. hh',' .ccCbwwwc. yh',' .Cb.bwwwsssss',' .ssboooooo.','  ..bwbwbww.','   .bwwbww.','   .bwwbww.'],
  lamp:['  .CCyyyCC.',' .ccCboCccc. o',' .cCCbCccCsso.o',' .CcCbCbCss.ooo',' .Cb.bCbCC.oyyy',' .ssboooob.owww','  ..bCCCCb.owww','   .bCcccC.ooo','  .CCCcccCc.']
}
function worker(g,x,z,pose,cloth,side=1,y=0,crew){
  if(!g.ctx.motion||!g.lod)return
  const ink={'.':0x1c1427,y:0xffc158,o:0xb46c38,w:0xffecc9,h:0x92eeee,
    a:0x7e8fa4,s:0xd88e65,f:0xffc991,b:0x533042,c:cloth,C:(cloth&0xfefefe)>>>1}
  const cap=helmets[pose]??helmets.mine
  const pixels=[...cap,' .bbbaafssf.',' .bbbsfffff.',' .bbfsf.f.f.','  .bsssfssf.','  .bbsffff.','   .obsss.','    .oyyo.',
    ...toolsInHand[pose],'  .aaC..Caa.','   .bb..bb.','   .oo..oo.','   .bb..bbb.','  .bbb..bbbb.','  ....  .....']
  // 把护盔计入身高，避免前景值守人高过主角。
  const unit=(pose==='watch'?.98:.94)/pixels.length
  g.ctx.motion({id:g.ctx.districtLayout.id+'/crew/'+x,pivot:[x,y,z],draw(k){
    k.contact(0,0,0,.73,.43)
    pixels.forEach((line,i)=>{
      for(const segment of line.matchAll(/(\S)\1*/g)){
        const count=segment[0].length
        k.box('plaster',side*(segment.index+count*.5-7)*unit,(pixels.length-i-.5)*unit,0,
          unit*count,unit,.006,0,0,0,ink[segment[1]])
      }
    })
  },update(group){
    if(group.userData.cutKind)return
    group.userData.cutKind='fixture'
    crew?.push(group)
    group.traverse(mesh=>{
      if(!mesh.isMesh||mesh.userData.contact)return
      mesh.castShadow=mesh.receiveShadow=false
      mesh.userData.noPick=true
      const pigment=new MeshBasicMaterial({color:g.night?0x736979:0x8e8793,vertexColors:!mesh.isInstancedMesh})
      mesh.material=pigment
      mesh.geometry.addEventListener('dispose',()=>pigment.dispose())
      mesh.onBeforeRender=(_r,_s,camera)=>{
        const m=camera.matrixWorld.elements
        group.rotation.y=Math.atan2(m[8],m[10])
        group.updateMatrixWorld(true)
      }
    })
  }})
}

function freightCourt(g){
  channel(g,-4.9,0,6.26,11.84,0,true)
  channel(g,.21,0,4.41,19.41)
  channel(g,5.19,0,9.53,9.33,half)
  // 远处的低矮设备随站台批次绘制，保留车、样管、座椅与挡车器轮廓。
  // 近景仍按实际包围盒单件让视，灯、吊架和二层楼板始终各自分组。
  const equipment=(name,kind,draw)=>g.fine?separate(g,name,kind,draw):draw(g)
  // 低位车挡与轨道共批，吊架让视时仍能看见轨端。西边梯口保持敞开。
  g.at(-4.9,0,5.53,()=>{
    for(const s of sides){
      const x=s*.63
      g.b('web',x,.17,0,.29,.19,1.08)
      g.r('steel',[x,.21,-.51],[x,.89,.14],.14)
      g.r('web',[x,.16,.34],[x,.87,.14],.13)
      g.r('bell',[x,.89,.21],[x,.89,.64],.15)
      g.r('steel',[x,.89,.58],[x,.89,.7],.24)
    }
    g.b('pitwood',0,.85,.18,1.86,.42,.26)
    for(let j=-2;j<=2;j++)g.b(j%2?'warning':'chalk',j*.31,.87,.34,.29,.28,.07,0,0,-.31)
    g.b('warning',0,.88,.033,1.81,.31,.08)
    for(const x of [-.6,0,.6])g.b('chalk',x,.88,-.02,.24,.32,.05,0,0,.41)
  })
  equipment('waitingBay','lot',p=>p.at(1.64,0,12.59,()=>{
    for(const s of sides){
      p.b('web',s*1.37,.56,-.31,.14,1.18,.15)
      p.b('bell',s*1.37,1.21,-.31,.19,.18,.18)
      p.b('web',s*1.37,.24,.27,.17,.48,.16)
      p.b('web',s*1.37,.48,0,.19,.13,.87)
    }
    for(const z of [-.19,.05,.29])p.b('pitwood',0,.58,z,3.24,.14,.21)
    for(const y of [.81,1.06])p.b('pitwood',0,y,-.29,3.16,.21,.11)
    prop(p,'lunchPail',.76,.66,.11,.92)
    p.b('warning',-.62,.71,.09,.61,.12,.68)
    p.b('warning',-.62,.53,.41,.61,.47,.08)
  },-half))
  // 交班时在装车线尾验签。短凳靠调度楼，推车退到挡车器前。
  equipment('endStop','lot',p=>p.at(-4.9,0,10.42,()=>{
    prop(p,'oreTruck',0,.08,0,.92,-half)
    for(const s of sides){
      p.b('steel',s*.61,.25,1.48,.22,.51,.43)
      p.r('steel',[s*.61,.11,1],[s*.61,.57,1.54],.089)
    }
    p.b('pitwood',0,.62,1.51,1.92,.24,.24)
    for(let j=-2;j<=2;j++)p.b('warning',j*.38,.62,1.64,.21,.23,.05,0,0,.38)
  }))
  equipment('shiftBench','lot',p=>p.at(-7.52,0,10.68,()=>{
    bench(p,0,0,0)
    prop(p,'lunchPail',.47,.53,0,.9)
    prop(p,'pitLamp',-.61,.54,.08,.74)
    prop(p,'bunkChest',-1.84,0,-.05,.76)
  },-.79))
  separate(g,'weighHoist','lot',p=>p.at(-4.9,0,7.17,()=>{
    const {b,r,t}=p
    for(const s of sides){
      const x=s*1.54
      stanchion(p,x,0,5.46,'cageSkin')
      b('oxide',x,2.45,0,.14,3.73,.42)
      r('web',[x,4.2,0],[s*.33,5.35,0],.112)
      for(const f of sides){
        r('steel',[x,.51,f*.95],[x,2.4,0],.091)
        b('web',x,.15,f*.72,.37,.34,.88)
      }
      b('steel',0,5.39,s*.21,3.88,.37,.17)
      t('bell',s*.71,5.61,.32,.55,.078)
      r('steel',[s*1.24,5.61,.33],[s*1.24,1.42,.33],.044)
      r('web',[s*.19,5.59,.33],[s*.19,4.75,.33],.045)
      for(let i=0;i<4;i++)b('pitwood',s*.71,5.61,.32,.96,.063,.09,0,0,i*.7854)
    }
    b('warning',0,4.99,0,2.96,.39,.28)
    prop(p,'chainBlock',0,4.76,.33,.85)
    prop(p,'oreTruck',0,.08,.3,1,-half)
    prop(p,'gauge',-1.54,1.48,.26,.75)
    prop(p,'pitLamp',1.54,2.32,.34,.74)
  }))
  separate(g,'waitingRoom','lot',p=>p.at(-9.22,0,5.31,()=>{
    const {b,r}=p
    for(const s of sides){
      stanchion(p,s*1.76,-.84,3.58)
      r('pitwood',[s*1.76,2.1,-.84],[s*1.76,3.08,1.14],.11)
      b('bell',0,3.09-s*.22,s*1.28,4.74,.17,.18)
    }
    b('web',0,3.18,0,4.61,.21,2.87,.19)
    for(let i=-4;i<=4;i++)b('oxide',i*.51,3.31,0,.46,.1,2.85,.19)
    b('pitwood',0,1.72,-.86,3.52,3.17,.19)
    prop(p,'shiftBoard',0,1.15,-.7,.87)
    bench(p,0,0,-.12)
    prop(p,'lunchPail',.61,.54,-.18,.75)
    prop(p,'chainLamp',-1.77,2.99,.9,.71)
  },.43))
  equipment('assay','lot',p=>p.at(3,0,5.89,()=>{
    worktop(p,0,0,3.19)
    prop(p,'assayScales',-.57,1,0)
    prop(p,'coreSamples',.84,1,.03,.67)
    prop(p,'sealPress',.64,.31,0,.62)
    prop(p,'oreCrate',1.99,0,.14)
    prop(p,'pitLamp',-1.38,1,.09,.78)
  },-.59))
  equipment('sampleSiding','fixture',p=>p.at(3.89,0,9.53,()=>{
    // 支线末端送来的岩芯车。样管横放在两块带槽的木托上，签条朝着登记员。
    for(const s of sides){
      for(const t of sides){
        p.t('steel',s*.82,.31,t*.33,.259,.071)
        p.b('web',s*.82,.32,t*.33,.16,.37,.14)
      }
      p.b('pitwood',s*.81,.85,0,.23,.34,1.44)
      p.b('warning',s*1.32,.54,0,.16,.26,1.46)
    }
    p.b('web',0,.6,0,2.62,.22,1.48)
    for(let n=0;n<5;n++){
      const z=(n%3-1)*.41+(n>2?.2:0),y=1.2+.34*(n>2)
      p.r(n%2?'steel':'cageSkin',[-1.26,y,z],[1.25,y,z],.19)
      for(const s of sides)p.r('bell',[s*.71,y,z],[s*.84,y,z],.207)
    }
    prop(p,'oreCrate',.61,0,1.39,.86)
    prop(p,'coreSamples',-.36,.02,1.43,.79)
  }))
  // 主井东侧的验矿行在二层出挑，不占用旧街道的任何一步。
  separate(g,'assayLoft','lot',p=>p.at(7,0,3,()=>{
    p.b('pitwood',0,3.51,1.35,4.77,.34,3.18)
    p.b('web',0,3.38,2.89,4.96,.24,.22)
    for(const s of sides){
      p.r('web',[s*1.83,.34,.18],[s*1.83,3.52,2.86],.145)
      p.b('cageSkin',s*2.17,4.85,2.74,.21,2.98,.21)
    }
    for(let i=-5;i<=5;i++)p.b('steel',i*.4,4.17,2.82,.085,1.08,.08)
    p.b('bell',0,4.72,2.83,4.51,.14,.14)
    p.b('oxide',0,6.21,1.33,5.24,.26,3.37,.19)
    prop(p,'chainLamp',1.47,3.28,2.71,.79)
    prop(p,'bunkChest',-1.04,3.68,1.66)
    prop(p,'oreCrate',.42,3.68,1.74,.88)
  },-half))
  workLight(g,1.65,1.45,5.31,'queue')
  separate(g,'departureTruss','lot',p=>p.at(.1,0,14.97,()=>{
    for(const s of sides){
      stanchion(p,s*2.47,0,4.81)
      p.r('web',[s*2.48,3.03,0],[s*.99,4.47,0],.165)
      p.b('warning',s*2.48,2.77,-.24,.51,1.44,.088)
    }
    p.b('pitwood',0,4.68,0,5.76,.46,.62)
    p.b('bell',0,4.99,0,5.92,.19,.71)
    prop(p,'chainLamp',-1.56,4.41,-.16,.87)
    prop(p,'signal',2.94,0,-.5,.93,Math.PI)
  }))
  g.b('web',-4.9,.19,11.97,2,.36,.27)
}

function greaseBay(g){
  // 退进的油槽凿在吊机对岸，斜撑让开跨谷铁桥和下行货梯。
  separate(g,'cableNiche','lot',p=>p.at(-6.9,0,5.96,()=>{
    const {b,r}=p
    b('fault',0,.46,-2.29,7.68,11.29,3.87)
    b('bedrock',0,1.65,-.32,4.76,4.47,.41)
    b('spall',0,-2.37,.03,7.73,4.64,3.25,-.14,.08,.13)
    b('bedding',0,4.76,-.12,7.9,2.03,3.31,.14,0,-.14)
    for(const s of sides){
      b('spall',s*2.97,1.92,-.1,1.72,5.33,3.11,.07,-s*.11,s*.13)
      b('fault',s*2.74,3.28,.43,1.42,1.8,2.21,0,.03,-s*.65)
      for(let i=0;i<6;i++)b('coal',s*(2.47+i*.14),1.68+i*.1,1.58,.05,.65,.19,0,0,-.33)
      stanchion(p,s*2.18,1.59,3.65)
      r('pitwood',[s*2.18,2.16,1.59],[s*.81,3.59,1.59],.136)
      r('web',[s*1.74,-2.51,.86],[s*1.74,0,2.41],.162)
      b('steel',s*1.91,1.73,.06,.21,3.56,.26)
    }
    b('pitwood',0,3.61,1.54,5.69,.36,.48)
    b('pitwood',0,-.08,.99,5.52,.25,3.24)
    prop(p,'ventilator',-.23,.66,.02,1.25)
    prop(p,'pipeValve',1.27,.05,1.31)
    prop(p,'cableReel',-.93,.05,1.61,.89)
    prop(p,'chainLamp',1.07,3.49,1.61,.81)
    for(let j=0;j<3;j++)b('oxide',0,.53+j*.23,.29,4.06,.13,.17)
  },-half))
  channel(g,-13.25,0,1.31,9,half)
  workLight(g,-8.64,2.54,7.03,'grease')
}


// 换班工人从西梯抵达，沿左手领灯，右手交牌。长柜里烘干的面具和线轴分层存放。
function changeRoom(g){
  // 西梯的更衣棚向下层挑出。两榀支架只落在梯外，沿落差压低檐口。
  separate(g,'shiftPorch','lot',p=>p.at(-7.08,0,6,()=>{
    for(const s of sides){
      const z=s*1.89
      p.b('stratum',-1.03,-2.62,z,1.23,5.36,.88)
      p.b('pitwood',-.99,1.57,z,.27,3.47,.32)
      p.b('bell',-.99,.34,z,.36,.21,.45)
      p.b('web',-.35,3.59,z,3.37,.23,.31,0,0,.19)
      p.r('pitwood',[-.99,1.84,z],[.56,3.69,z],.12)
      p.r('steel',[-1.03,-2.64,z],[1.06,-.41,z],.15)
      p.b('warning',-.24,2.49,z,.82,1.64,.07)
      p.b('lip',-.25,2.33,z+.05,.51,.51,.053,0,0,.78)
    }
    p.b('cageSkin',-.24,3.78,0,3.48,.17,4.67,0,0,.19)
    p.b('bell',1.41,4.04,0,.17,.28,4.79)
    p.b('pitwood',.58,3.71,0,.26,.24,4.28)
    prop(p,'chainLamp',.66,3.61,-1.27,.75)
  }))
  channel(g,-2.72,0,1.85,12.42)
  separate(g,'clockBank','lot',p=>p.at(1.57,0,-.76,()=>{
    const {b,r}=p
    for(const s of sides){
      stanchion(p,s*2.09,-.41,3.86)
      r('pitwood',[s*2.08,2.77,-.41],[s*1.31,3.69,-.41],.125)
    }
    b('pitwood',0,3.72,-.35,4.93,.4,.47)
    b('cageSkin',0,4.01,-.16,5.03,.16,2.71,.13)
    b('bell',0,3.81,1.18,5.15,.17,.15)
    b('felt',0,1.78,-.53,4.07,3.42,.14)
    for(let i=0;i<=5;i++){
      const x=-1.91+i*.76
      b('bunk',x,1.66,-.14,.09,3.17,.72)
      if(i===5)continue
      for(const y of [.27,1.03,1.91,2.87])b('pitwood',x+.38,y,-.16,.72,.09,.82)
      if(i!==2)prop(p,'lunchPail',x+.38,.32,-.02,.83)
      if(i!==1)prop(p,'respirator',x+.38,1.08,-.14,.8)
      if(i%2)prop(p,'pitLamp',x+.38,1.96,-.07,.85)
      b('lip',x+.38,3.06,-.42,.29,.11,.07)
    }
    prop(p,'punchClock',-2.12,.41,.23,.9)
    prop(p,'chainLamp',-1.72,3.83,.96,.75)
  },-.27))
  workLight(g,-.41,2.93,-.31,'muster')
  separate(g,'repair','lot',p=>p.at(-5.16,0,2.45,()=>{
    worktop(p,0,0,2.74)
    prop(p,'repairVice',-.56,1,.08,.73)
    prop(p,'wireSpools',.61,1,0,.83)
    prop(p,'pitLamp',-1.06,1,.02,.77)
    prop(p,'minersPick',.55,0,-.62)
    prop(p,'drillBit',1.86,0,.1,.71)
  },half))
  separate(g,'canteenEnd','lot',p=>p.at(1.23,0,6.39,()=>{
    p.b('pitwood',0,1.54,0,3.49,3.1,.32)
    for(const s of sides){
      p.b('web',s*1.6,1.66,0,.18,3.3,.4)
      p.b('bell',s*1.6,2.88,.08,.26,.22,.42)
    }
    p.b('web',0,3.28,.18,3.83,.22,1.12)
    prop(p,'routeChart',0,1,.21,1.03)
    prop(p,'kegTap',-1.57,0,.89)
    bench(p,.37,0,.75)
  },-half))
}

// 样矿柜绕岩柱转折。后排原矿仍在岩里，前排按色上浅木托。
function crystalArcade(g){
  separate(g,'specimenFan','lot',p=>p.at(-5.97,0,-1.95,()=>{
    const {b,r}=p
    for(let j=-1;j<=1;j++)p.at(0,0,-1.59,()=>{
      b('stratum',0,.43,2.46,1.81,.87,1.33)
      b('bunk',0,.91,2.46,2.11,.15,1.38)
      b('felt',0,1.02,2.4,1.95,.11,1.21)
      b('bell',0,1.09,3.08,2.18,.12,.11)
      if(j===0)geode(p,-.24,1.09,2.41,.61,false)
      else for(let i=-1;i<=1;i++){
        const h=.63+.29*Math.cos(2.1*i+j)
        p.c(j===1?'oxide':'sootGlass',-.39+i*.32,1.07+h*.5,2.4,.12,.21,h,5)
        p.c('salt',-.39+i*.32,1.15+h,2.4,.019,.142,.18,5)
      }
      for(let i=0;i<=2;i++)p.c(i===1?'salt':'oxide',.39+i*.18,1.22,2.69,.04,.13,.28+i*.08,5)
      b('chalk',.26,1.26,3.02,.33,.24,.06,-.32)
      for(const side of sides)r('pitwood',[0,4.61,0],[side*1.2,3.1,3.39],.082)
      for(let i=0;i<4;i++)b(j?'felt':'warning',0,4.43-i*.36,.5+i*.81,.74+i*.57,.1,1,.42)
      for(const s of sides)r('bell',[0,4.71,0],[s*1.31,3.16,3.48],.057)
      b(j?'felt':'warning',0,2.99,3.39,2.56,.32,.14)
    },j*.79)
    stanchion(p,0,-1.59,4.69)
    prop(p,'chainLamp',-.44,3.16,1.69,.65)
  },-.92))
  separate(g,'charcoalScale','lot',p=>p.at(-6,0,4.47,()=>{
    p.b('web',0,.59,0,2.63,1.16,1.06)
    p.b('pitwood',0,1.22,0,2.75,.13,1.16)
    prop(p,'gauge',-.74,1.29,0,.82)
    prop(p,'coinRolls',.18,1.29,0,.87)
    prop(p,'tariffLedger',.8,1.29,.18,.54)
    prop(p,'oreCrate',1.94,0,-.12,.83)
  },-2.28))
  separate(g,'sampleWall','lot',p=>p.at(-13.14,0,-5.76,()=>{
    p.b('pitwood',0,1.65,0,3.26,3.37,.36)
    p.b('oxide',0,3.22,.51,3.64,.24,1.73,.22)
    for(const y of [.64,1.53,2.43]){
      p.b('bunk',0,y,.43,3.22,.14,.68)
      for(let i=-2;i<=2;i++)p.c(i===0?'salt':i<0?'oxide':'quartz',i*.55,y+.3,.46,.07,.22,.34+.13*Math.abs(i),6)
    }
    prop(p,'pitLamp',1.42,.71,.48,.74)
  },.94))
  channel(g,-11.17,0,1.34,10.33,half)
  channel(g,-1.64,0,2.46,8.94,1.33)
  workLight(g,-7.52,2.38,-1.29,'arcade',true)
}

// 检查站在折道内侧，闸杆松开，来客可以不绕过登记案就直达西门。
function lastWatch(g){
  separate(g,'oathFrame','lot',p=>p.at(-4.31,0,-.65,()=>{
    for(const sign of sides){
      const x=sign*2.43
      stanchion(p,x,0,5.32,'stratum')
      p.b('footstone',x,1.07,0,.87,2.21,.88)
      p.b('bell',x,2.27,0,.98,.21,.93)
      p.r('pitwood',[x,3.02,0],[sign*1.19,4.88,0],.192)
      p.b('warning',x,3.77,.24,.59,2.04,.09)
      p.b('lip',x,2.92,.32,.56,.13,.09)
    }
    p.b('cageSkin',0,5.17,0,6.42,.58,1.44)
    p.b('oxide',0,5.54,0,6.68,.27,1.61)
    for(let i=-4;i<=4;i++)p.b('steel',i*.48,4.65,.44,.15,.67+.13*Math.cos(i),.16)
    prop(p,'chimeLantern',0,4.62,.86,.82)
    prop(p,'chainLamp',-1.58,4.81,.53,.8)
  },half))
  separate(g,'oathDesk','lot',p=>p.at(-2.16,0,-3.21,()=>{
    worktop(p,0,0,3.4)
    prop(p,'sealPress',-.96,1,0,.92)
    prop(p,'tariffLedger',.04,1,0,.71)
    prop(p,'pitLamp',1.19,1,0,.88)
    prop(p,'tollBarrier',-1.91,0,.31,.92)
    p.b('stratum',0,-1.1,-1.43,4.57,9.14,1.67)
    p.b('web',0,3.58,-.99,4.98,.27,2.37,.18)
    prop(p,'routeChart',0,1.31,-.53,.9)
    for(const sign of sides)p.b('pitwood',sign*1.66,1.72,-.51,.21,3.46,.29)
  }))
  channel(g,-6.21,0,.64,17.71,half)
  channel(g,-5.93,0,-1.57,17.19,half)
  workLight(g,-.97,1.47,-3.08,'lintel')
}

// 东营门上层是发械廊。枪架与火盆在一侧，另一侧留给列队出营。
function musterGate(g){
  separate(g,'armoryGallery','lot',p=>p.at(12.14,0,-1.24,()=>{
    const {b,r}=p
    b('footstone',0,-1.45,-1.68,7.86,7.42,3.11)
    b('pitwood',0,2.38,-1.28,8.23,.29,3.58)
    b('shale',0,3.86,-2.48,7.75,3.11,.71)
    for(const u of [-3.68,-.58,3.61]){
      stanchion(p,u,.06,5.34,'web')
      r('pitwood',[u,4.09,.06],[u,5.33,-1.28],.13)
      b('warning',u,3.8,.28,.64,2.11,.07)
      b('lip',u,2.99,.32,.6,.096,.07)
    }
    b('cageSkin',0,5.41,-.93,8.51,.32,3.96,.17)
    b('bell',0,5.12,1.05,8.63,.19,.18)
    for(let j=-5;j<=5;j++){
      b('web',j*.62,3.07,.29,.085,1.26,.11)
      b(j%3?'sootGlass':'ember',j*.62,3.97,-2.08,.46,1.51,.15)
    }
    b('pitwood',0,3.61,.28,7.63,.15,.14)
    prop(p,'watchRack',-2.14,0,.36)
    prop(p,'watchRack',1.56,0,.34,.92)
    prop(p,'chainLamp',-.71,2.34,.46,.66)
  }))
  separate(g,'armorer','lot',p=>p.at(6.23,0,1.82,()=>{
    worktop(p,0,0,2.57)
    prop(p,'repairVice',.39,1,.18)
    prop(p,'minersPick',-.73,1,-.1,.68)
    prop(p,'hoodedBrazier',-1.97,0,.23)
  },-.16))
  workLight(g,4.26,1.44,1.78,'parade')
  for(const x of [-3.7,5.57])separate(g,'standard/'+x,'lot',p=>{
    p.b('pitwood',x,2.22,-3.51,.17,4.48,.21)
    p.b('bell',x,4.29,-3.51,1.97,.13,.16)
    p.b('warning',x,3.15,-3.42,1.32,2.13,.08)
    p.b('lip',x,3.19,-3.36,.63,.63,.068,0,0,.785)
    prop(p,'watchRack',x,.01,-3.01)
  })
  // 门楼两翼接原有岗哨，闸下通往主井的巷道保留原宽。
  separate(g,'guardCrossing','lot',p=>p.at(18.94,0,2,()=>{
    for(const s of sides){
      p.b('stratum',s*3.79,-.64,0,1.12,8.65,1.89)
      p.b('bell',s*3.75,3.46,0,1.37,.24,2.02)
      p.r('pitwood',[s*3.68,2.51,0],[s*2.18,4.65,0],.23)
      p.b('warning',s*3.42,2.67,.98,.63,2.37,.07)
      p.b('lip',s*3.42,1.89,1.04,.64,.14,.06)
      p.b('web',s*3.72,4.19,0,.36,1.49,.41)
    }
    p.b('pitwood',0,4.79,0,9.44,.48,.83)
    p.b('cageSkin',0,5.19,0,10.1,.32,2.41)
    for(let i=-3;i<=3;i++)p.b('footstone',i*1.42,5.72,.84,.78,.74,.46)
    prop(p,'chainLamp',2.14,4.51,.19,.84)
  },-half))
  channel(g,11.98,0,2.96,7.84,half)
}

// 站厅。时刻钟嵌在售票大厅的山墙上，行李席沿月台口排布。
function departureBoard(g){
  // 西梯口朝向收件人。行李槽悬挂在厅外的铆铁梁上，挂签的包裹沿滚轴下行。
  separate(g,'mailChute','fixture',p=>p.at(.42,0,2.34,()=>{
    for(const s of sides){
      p.b('web',s*.76,-1.46,-.83,.22,3.04,2.52)
      p.b('bell',s*.76,-.34,.42,.36,.24,.27)
      p.r('web',[s*.76,-2.66,-.57],[s*.76,-.39,2.28],.14)
      p.b('pitwood',s*.76,.52,.51,.15,.42,2.89,.24)
    }
    p.b('web',0,.17,.51,1.66,.19,2.83,.24)
    for(let j=0;j<10;j++){
      const z=-.71+j*.26
      p.r('steel',[-.72,.43-.245*z,z],[.72,.43-.245*z,z],.089)
    }
    for(const [z,w,h] of [[-.26,1.05,.58],[.89,.82,.41]]){
      const y=.53-.245*z+h*.5
      p.b(z<0?'felt':'bunk',0,y,z,w,h,.75,.24)
      for(const s of sides)p.b('bell',s*w*.31,y,z,.058,h+.04,.8,.24)
      p.b('chalk',0,y+h*.54,z+.09,.34,.045,.23,.24,-.13)
    }
    p.b('web',-.72,1.32,-.82,.12,2.84,.12)
    p.b('warning',-.72,2.24,-.82,.16,.66,.78)
    p.b('bell',-.81,2.24,-.82,.06,.39,.39,.79)
  }))
  // 站台边用错缝的浅石券带和深铁护脚，露出积灰的排水孔。
  g.at(4.11,0,2.03,()=>{
    for(let i=0;i<4;i++){
      for(let j=0;j<6;j++){
        const x=(j-2.5)*1.82+(i%2)*.59
        g.b((j+i)%3?'salt':'ashlar',x,-.47-i*.69,-.46,1.78,.66,1.52)
        if(i===1&&j%2)g.b('grating',x,-1.17,.31,1.21,.31,.11)
      }
    }
    for(let j=-2;j<=2;j++){
      g.b('web',j*2.32,-1.46,.32,.23,2.94,.19)
      for(const h of [-.49,-2.43])g.b('bell',j*2.32,h,.45,.33,.19,.14)
    }
  })
  separate(g,'timetable','lot',p=>p.at(3.12,0,-7.83,()=>{
    const {b,r,t}=p
    b('pitwood',0,2.5,-.56,5.38,5.24,1.22)
    b('web',0,5.26,.36,5.79,.27,2.49,.19)
    b('bell',0,5.04,1.57,5.91,.16,.16)
    for(const s of sides){
      stanchion(p,2.52*s,.21,5.34,'cageSkin')
      r('steel',[s*2.52,3.72,.25],[s*2.52,5.1,1.46],.1)
      prop(p,'chainLamp',2.24*s,4.93,1.18,.91)
      b('felt',s*1.13,1.52,.09,2.16,1.89,.13)
      for(let j=0;j<5;j++){
        b('bunk',s*1.13,.72+j*.35,.18,2.16,.05,.11)
        b('chalk',s*1.13-.65,.88+j*.35,.17,.39,.09,.09)
        b(j===3?'rivet':'salt',s*1.13+.3,.88+j*.35,.17,.71+(j%3)*.18,.09,.09)
      }
    }
    p.o('chalk',0,3.79,.21,1.04,1.04,.13)
    t('bell',0,3.79,.26,1.05,.13)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      b('web',.84*Math.sin(a),3.79+.84*Math.cos(a),.33,.071,.19,.06,0,0,-a)
    }
    r('web',[0,3.79,.37],[.27,4.38,.37],.057)
    r('warning',[0,3.79,.39],[-.68,3.44,.39],.048)
    bench(p,0,0,.78)
  },-half))
  separate(g,'porters','lot',p=>p.at(2.21,0,.32,()=>{
    for(const s of sides){
      stanchion(p,s*2.59,0,4.45)
      p.r('steel',[s*2.59,3.01,0],[s*1.51,4.33,0],.13)
      p.b('warning',s*2.6,2.09,.24,.49,1.84,.07)
    }
    p.b('pitwood',0,4.46,0,5.88,.32,.43)
    p.b('oxide',0,4.68,.17,6.14,.22,2.78,.17)
    for(let j=0;j<3;j++)prop(p,'bunkChest',-1.37+.19*j,j*.79,.14,.95)
    prop(p,'bunkChest',.32,0,.13,.96)
    prop(p,'bunkChest',.86,.81,.14,.91)
    prop(p,'chainLamp',1.71,4.27,0,.94)
  },Math.PI))
  workLight(g,.46,3.13,.32,'hall')
  channel(g,-.61,0,-3.26,10.38,half)
  channel(g,-2.94,0,-8.64,10.59)
  separate(g,'hallBench','lot',p=>p.at(-3.48,0,-6.19,()=>{
    for(const s of sides){
      p.b('web',s*1.53,.74,-.31,.11,1.62,.18)
      p.b('bell',s*1.53,1.59,-.31,.17,.16,.25)
    }
    p.b('pitwood',0,.53,0,3.21,.13,.82)
    p.b('bunk',0,1.15,-.31,3.08,.56,.12)
    prop(p,'lunchPail',.76,.59,0,.86)
    prop(p,'brassTickets',-.49,.6,.14,.59)
  },half))
}

const caverns={
  surface_fort:{
    pillars:[],faces:[],
    tools:[['blastBox',-10,-7,'breach'],['bunkChest',19,0,'parapet'],['cableReel',2,11,'windlass']],
    detail(g,y){
      // 进堡先换雪橇。弯起的双刃与系绳留在车辙外，棚下可烘手。
      separate(g,'sled','fixture',p=>p.at(-4.92,0,-6.96,()=>{
        for(const s of sides){
          const x=s*.68
          p.path('steel',.073,[x,.29,2.01],[x,.08,1.72],[x,.08,-1.54],[x,.32,-1.98],[x,.71,-2.17])
          for(const z of [-1.47,1.38])p.b('pitwood',x,.34,z,.16,.54,.22)
          p.r('pitwood',[x,.49,1.34],[x,1.52,1.91],.088)
        }
        p.b('pitwood',0,1.51,1.91,1.62,.16,.17)
        for(let j=-4;j<=4;j++)p.b('bunk',0,.58,j*.38,1.71,.13,.34)
        for(let j=-2;j<=2;j++)p.r('pitwood',[j*.28,.79,-1.43],[j*.28,.79,1.24],.14)
        for(const z of [-.82,.91])p.b('web',0,.94,z,1.44,.11,.13)
        p.b('snow',0,.98,-.49,1.13,.13,.75)
        // 检修时翻开防雪毡，露出扳手、铁箍和半捆替换木。
        p.b('warning',0,1.01,.56,1.51,.16,.86)
        p.b('warning',.76,.78,.56,.08,.56,.86)
        for(const x of [-.42,.42])p.b('web',x,1.11,.56,.077,.08,.86)
        p.r('steel',[.15,1.18,.29],[.34,1.18,.84],.059)
        p.t('bell',.13,1.19,.25,.13,.038,half)
        for(const s of sides){
          p.b('pitwood',s*.78,.89,.11,.11,.67,2.42)
          p.b('bell',s*.78,1.23,.11,.14,.086,2.44)
        }
        prop(p,'pitLamp',-.66,.64,1.49,.74)
      },-.24,.81))
      separate(g,'warming','lot',p=>p.at(2.83,0,-6.71,()=>{
        p.c('footstone',0,.18,0,1.24,1.42,.37,9)
        prop(p,'hoodedBrazier',0,.37,0,1.18)
        for(const s of sides){
          p.b('pitwood',s*1.2,1.66,-.62,.24,3.33,.25)
          p.r('pitwood',[s*1.2,2.1,-.62],[s*1.2,3.09,.57],.093)
        }
        p.b('cageSkin',0,3.22,0,3.61,.23,2.73,.16)
        p.b('snow',0,3.39,.01,3.67,.16,2.79,.16)
        prop(p,'kegTap',1.59,0,.56,.83)
      },-.68))
      workLight(g,2.83,1.89,-6.71,'breach')
      // 轨旁刮雪入沟，风背积雪伏在拴桩与料堆下。窄踏板接解套架和炭棚。
      for(const [x,z,a,len,width] of [[-7.61,-8.92,.07,5.18,1.34],[-7.19,-4.16,-.19,3.11,1.13],
        [1.99,-3.32,-.42,3.62,1.42],[1.27,-13.21,1.42,3.28,.76]]){
        g.at(x,y.breach,z,()=>{
          const high=z> -5
          for(let j=0;j<4;j++){
            const v=(j-1.5)*.24,h=(high?.34:.16)+.12*Math.cos(x+2.4*j)
            g.b('footstone',v*len,h*.5-.12,0,len*.234,h+.25,width*.76)
            g.b('snow',v*len,h+.051,0,len*.24,.092,width*.81,0,0,.019)
            g.o('snow',v*len,.06,width*.34,len*.21,h*.73+.081,width*(.26+.14*Math.cos(j+z)))
          }
          if(high){
            for(const s of sides){
              g.b('pitwood',s*len*.33,.38,-.16,.17,.84,.22)
              g.b('snow',s*len*.33,.84,-.16,.23,.08,.26)
            }
            g.b('bunk',0,.64,-.16,len*.86,.18,.19)
          }
        },a)
      }
      g.at(.94,y.breach,-6.59,()=>{
        for(let j=0;j<14;j++){
          const z=(j-6)*.38
          g.b('pitwood',0,.036,z,1.39,.109,.353)
          g.b('snow',-.51,.1,z,.29+.17*Math.sin(j),.03,.34)
        }
        g.b('web',-.8,.021,.13,.24,.049,5.54)
        for(let i=0;i<21;i++)g.b('steel',-.8,.059,i*.26-2.46,.31,.043,.064)
      },-.16)
      g.at(-6.58,y.breach,-6.08,()=>{
        for(let j=0;j<9;j++){
          const x=j*.35-1.4
          g.b('bunk',x,.027,0,.329,.12,1.47)
          g.b('snow',x,.093,-.53,.327,.048,.42+.14*Math.cos(2*j))
        }
      },.24)
      // 门内短段滑道从城门连到换乘木排。横枕两头露出铆钉，枕心覆薄雪。
      g.at(-1.92,0,-8.21,()=>{
        for(let i=0;i<12;i++){
          const z=i*.84-4.7
          g.b('pitwood',0,.035,z,2.77,.12,.27)
          g.b('snow',.12*Math.sin(i*4),.098,z,1.2+.27*Math.cos(i),.028,.26)
          for(const s of sides)g.c('bell',s*1.2,.104,z,.07,.08,.049,6)
        }
      },-.126)
      for(const side of sides){
        g.at(-1.92,0,-8.21,()=>{
          g.b('bunk',side*.89,.108,0,.32,.092,10.07)
          g.b('steel',side*.89,.155,0,.19,.037,10.08)
        },-.126)
      }
      // 背风处解开雪橇套具，缰绳挂到拴马桩。前景挡雪板与装卸底托分开退场。
      separate(g,'unhitch','lot',p=>p.at(-6.57,0,-4.71,()=>{
        for(const sign of sides){
          p.b('pitwood',sign*1.46,.86,0,.31,1.83,.31)
          p.b('bell',sign*1.46,1.54,0,.34,.2,.34)
          p.b('snow',sign*1.46,1.83,0,.34,.11,.37)
          p.r('web',[sign*1.46,1.12,0],[sign*1.46,.04,.81],.087)
        }
        p.b('pitwood',0,1.22,0,3.41,.23,.31)
        p.b('snow',0,1.37,0,3.42,.11,.3)
        for(let j=0;j<4;j++)p.t('bunk',-.69+j*.11,.89,0,.44,.046,0,half)
        p.b('warning',.54,.84,.17,.83,.97,.096,.12)
        prop(p,'pitLamp',.64,1.42,0,.71)
        prop(p,'bunkChest',.31,0,.76,.94)
      },.18))
      g.at(-2.58,0,-4.78,()=>{
        for(let i=-3;i<=3;i++){
          g.b('pitwood',0,.081,i*.37,6.16-.21*Math.cos(i*2),.164,.34)
          g.b('snow',-2.11+.42*Math.sin(i*4),.17,i*.37,1.62,.022,.3)
          for(const s of sides)g.c('steel',1.79*s,.167,i*.37,.043,.051,.024,6)
        }
      },-.11)
      separate(g,'snowFence','lot',p=>p.at(-8.22,0,-3.67,()=>{
        for(const s of sides){
          p.b('pitwood',s*1.64,1.03,0,.26,2.17,.27)
          p.b('snow',s*1.64,2.14,0,.32,.13,.33)
          p.r('web',[s*1.64,.96,0],[s*1.64,0,1.03],.09)
        }
        for(let i=0;i<4;i++)p.b('bunk',0,.37+i*.45,0,3.77,.34,.13,.17)
        p.b('snow',0,1.93,0,3.81,.15,.26,.11)
        p.b('warning',.77,1.21,.14,.97,1.42,.074)
        p.b('lip',.77,1.21,.19,.57,.57,.06,0,0,.79)
        prop(p,'bunkChest',-.76,0,.68,1.02)
      },-.24))
      // 城门对准原来的出城点。垛顶、积雪、墙灯和斜收的墙脚随各自墙翼退场。
      const gateZ=-15.24
      // 城界在门槛。外侧雪道顺着缺口向上收窄，护桩和雪脊一直延到视锥外。
      g.b('footstone',-1,-2.09,-25,9.1,4.97,18.46,.058)
      g.b('snow',-1,.427,-25,8.84,.16,18.12,.058)
      for(const s of sides){
        g.b('wornFlag',-1+s*.83,.513,-25,.17,.019,18.06,.058)
        for(let i=0;i<6;i++){
          const z=-17.16-i*3,x=-1+s*(3.67-.11*i),y=.058*(-16-z)
          g.b('pitwood',x,y+.56,z,.21,1.44,.24)
          g.b('snow',x,y+1.31,z,.27,.09,.31)
          if(i<5)g.r('steel',[x,y+.92,z],[x-s*.11,y+1.094,z-3],.06)
          const h=1.45+.68*Math.sin(i*1.73+s)
          g.b('footstone',x+s*3.9,y-1.76,z,7.21,3.72+h,5.32,.08*i,.11*s,.19*s)
          g.b('snow',x+s*3.9,y+.17+h*.5,z,7.47,.42,5.67,.08*i,.11*s,.19*s)
        }
      }
      // 墙角的补给台低于灯杆。两根止滚木托住支坑木，靠路一面放箱笼。
      g.b('footstone',-9.58,-2.19,-11.88,9.2,4.23,5.81)
      g.b('snow',-9.58,-.044,-11.88,9.22,.08,5.81)
      separate(g,'winterSupplies','lot',p=>p.at(-8.48,0,-11.96,()=>{
        for(const s of sides){
          p.b('pitwood',s*1.35,.09,0,.27,.22,2.42)
          p.b('web',s*1.35,.64,1,.13,1.36,.13)
        }
        for(let j=0;j<3;j++)for(let i=0;i<5-j;i++){
          const z=(i-2+j*.5)*.39,y=.38+j*.335
          p.r('pitwood',[-2.11,y,z],[1.94+.11*Math.sin(i+j),y,z],.194)
          if(j===2)p.r('snow',[-2.08,y+.12,z],[1.89,y+.12,z],.115)
        }
        prop(p,'blastBox',-1.28,0,1.76,.84)
        prop(p,'bunkChest',.45,0,1.66,.86)
        prop(p,'pitLamp',1.68,0,1.73,.81)
      }))
      separate(g,'snowgate','lot',p=>{
        p.k.add('stoneArchway',{x:-1,y:y.breach,z:gateZ,w:7,h:5.15,d:1.72,remap:{stone:'mornhallCutRock'}})
        for(const s of sides){
          p.b('bell',-1+s*2.86,2.68,gateZ+.96,.31,.19,.75)
          prop(p,'pitLamp',-1+s*2.86,2.77,gateZ+1.18,.86)
        }
      })
      for(const s of sides){
        separate(g,'battlement/'+s,'lot',p=>p.at(-1+s*8,y.breach,gateZ,()=>{
          const {b}=p
          b('stratum',0,1.51,0,9.94,4.4,1.97)
          b('footstone',0,-1.86,0,10,4.64,2.26)
          b('oreSeam',0,3.58,0,10,.32,2.21)
          b('snow',0,3.77,0,10,.12,2.23)
          for(let j=-2;j<=2;j++){
            b('footstone',j*1.96,4.11,0,1.13,.83,2)
            b('snow',j*1.96,4.57,0,1.2,.12,2.12,0,.02*j)
          }
          for(const u of [-3.85,0,3.85]){
            b('footstone',u,.33,1,.81,5.97,.75,-.086)
            b('stratum',u,3.24,1,.94,.3,.87)
            b('snow',u,3.42,1.15,.93,.09,.64)
          }
          if(s<0)prop(p,'signal',3.57,0,1.76)
          else{
            b('warning',.71,2.17,1.03,.91,2.54,.07)
            b('bell',.71,1.38,1.08,.92,.1,.07)
          }
        }))
        separate(g,'snowbank/'+s,'lot',p=>rock(p,'rock.l',s*17,-3,-19,11,8,11))
        // 车辙从出城线延至院内的弯折处，不随门拱剖切。
        g.b('wornFlag',-1.45+s*.82,y.breach+.009,-11.66,.14,.016,8.37,0,-.11)
      }
      separate(g,'windlassHead','lot',p=>foundry(p,'arch.liftShaft.mineHeadframe.h12',-2,y.windlass,18,6,11,5))
      g.b('snow',17,y.parapet+.04,1.58,5.4,.12,.62)
    }
  },
  lift_plaza:{
    pillars:[[-20,-10,6,27],[19,-19,8,32]],faces:[[mouth,0,-19,15,17,0]],
    tools:[['railSwitch',-6.47,7.1,'queue'],['chainBlock',-12,-8,'turntable'],['tollBarrier',11,-8,'tickets'],['punchClock',16,-13,'tickets']],
    detail(g,y){
      for(const s of sides){
        g.b('cageSkin',-11+s*2,y.turntable-2,-10.5,.18,4,.18)
      }
      for(const [x,h,z] of [[-17,14,4],[18,15,5]]){
        separate(g,'derrick/'+x,'lot',part=>{
          for(const s of sides){
            girder(part,[5,18,-5+s],[x,h,z+s],.19)
            girder(part,[x,h,z+s],[x,-2,z+s],.25)
            girder(part,[x,h-3,z+s],[x,h,z-s],.12)
            part.b('bell',x,h,z+s,.61,.52,.61)
            part.b('fault',x,-2,z+s,1.14,1.91,1.28)
          }
        })
      }
      freightCourt(g)
      board(g,-11,0,1,half)
    }
  },
  bell_square:{
    pillars:[[-14,6,4.6,23],[7,-15,4,24],[-11,-19,4,22],[16,7,5,21]],
    faces:[[notch,-23,-8.5,8,12,half],[ledgeFace,-10,22,7,4.6,Math.PI]],
    tools:[['chimeLantern',-10.4,3.7,'procession'],['tankard',9,16,'tea'],['shiftBoard',-10,-12,'broadside']],
    detail(g,y){
      // 池口半圈隔音石随梯断开，侧面立起共鸣筒，让检修台朝向钟摆。
      for(const s of sides)separate(g,'resonator/'+s,'lot',p=>{
        for(let j=0;j<5;j++){
          const a=s*(.44+j*.235)
          p.at(0,0,0,()=>{
            p.b('stratum',0,.37,5.81,1.37,.79,.61)
            p.b('bell',0,.82,5.81,1.42,.11,.65)
            if(j%2===0){
              const h=1.18+j*.38
              p.c('oxide',0,.87+h*.5,5.81,.2,.26,h,10)
              p.c('bell',0,.87+h,5.81,.46,.19,.39,10)
              p.c('coal',0,1.07+h,5.81,.35,.23,.02,10)
            }
          },a)
        }
      })
      separate(g,'tuning','lot',p=>p.at(3.82,0,9.54,()=>{
        worktop(p,0,0,2.23)
        prop(p,'soundCone',-.51,1,-.06,.72)
        prop(p,'brokenToken',.32,1,0,.81)
        prop(p,'pitLamp',.83,1,.12,.79)
      },-half))
      workLight(g,3.7,1.46,10.37,'procession')
      // 环街的坑壁下收进钟落池，悬钟投影留作空心双铜圈。
      // 落池祭座与九米以上的吊钟各自让视，避免绞链的宽包围盒吞掉池心。
      const lot=g.ctx.districtLayout.lots.find(l=>l.owner.endsWith('.cracked_bell'))
      const id=lot.hookId+'/0/2.6/'+(-lot.workface[0].front.z)
      separate(g,'token','fixture',p=>{
        p.c('stratum',0,y.impact+.36,0,.69,.88,.72,10)
        p.c('bell',0,y.impact+.8,0,.76,.79,.16,12)
        prop(p,'brokenToken',0,y.impact+.91,0,1.6)
        p.o('quartz',0,y.impact+.9,0,.31,.1,.31)
      },id)
      g.light([0,y.impact+2.6,0],0x88dbff,.86,6.4,{kind:'crystal',drop:2.6,id})
      for(const r of [3.34,3.65])g.t('bell',0,y.impact+.027,0,r,.031,half)
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8
        g.at(0,0,0,()=>g.b('lip',0,y.impact+.03,3.46,.11,.04,.32),a)
      }
      for(const x of [-9.5,9.5])bench(g,x,y.procession,1,x<0?half:-half)
      windows(g,-14,4.5,-19,15,arcade,.54)
    }
  },
  dome_floor:{
    pillars:[[-9,8,4,19],[5,8,5,22],[1,-6.7,2.1,18]],
    faces:[[mouth,13,-11,11,16,-.7],[cliff,-8,-20,18,15,.2]],
    tools:[['surveyTripod',-6,-4,'fault'],['coreSamples',1,-12,'prism'],['stewPot',-14,14,'hollow']],
    detail(g,y){
      separate(g,'bore','lot',p=>p.at(3.82,0,-1.77,()=>{
        worktop(p,0,0,2.39)
        prop(p,'coreSamples',-.34,1,0,.84)
        prop(p,'surveyTripod',.71,1,0,.66,half)
        prop(p,'minersPick',-1.46,0,.06)
        p.b('stratum',0,.11,-1.36,3.6,5.39,1.53,0,.04,.11)
        prop(p,'routeChart',-.1,1.27,-.49,.76)
      }))
      for(const s of sides)separate(g,'domeRib/'+s,'lot',p=>{
        p.path('oxide',.096,[2,0,1.71*s],[1.7,3.62,1.71*s],[1.7,4.83,.76*s],[1.7,5.14,0])
        p.b('bell',1.7,3.63,1.71*s,.38,.27,.34)
      })
      for(const [x,z,h] of [[-10,2,2.9],[1,-3,1.2],[3,6,4.5],[-7,-4,2.6],[10,-3,2.1],[7,12,5.5]]){
        foundry(g,'nature.rockSet.stalagmite.l',x,-.6,z,2,h,2.1)
        geode(g,x+.5,0,z+.35,.48,h>3)
      }
      g.light([-4,y.fault+5,-2],0x8fd6ff,1.2,6.4,{kind:'crystal',main:true,drop:5,shadow:false})
    }
  },
  guard_barracks:{
    pillars:[[16,-12,4.2,13],[-10,-10,5,16]],
    faces:[[ledgeFace,-25,5,11,9,half],[mouth,24,-12,8,8,-half]],
    tools:[['watchRack',8,-11,'magazine'],['blastBox',-3,-12,'magazine'],['repairVice',-16,6,'triage']],
    detail(g,y){
      windows(g,4,y.magazine+5,-19,17,arcade)
      musterGate(g)
      for(let j=0;j<5;j++)g.b('salt',0,.014,-2+j*1.44,4,.02,.061)
      board(g,8,0,3,Math.PI)
      // 东营门沿实际通往主井的通道留宽，瞭望台退到门洞两翼。
      for(const s of sides){
        const z=2+s*4.5
        separate(g,'sentry/'+s,'lot',part=>{
          part.b('stratum',19,-2.35,z,2.1,9.7,1.78)
          part.b('spall',19,-5.24,z,3.18,5.79,3.27,.11,.14,-.24*s)
          part.b('cageSkin',19,2.58,z,2.46,.24,2)
          part.b('warning',17.91,1.75,z,.13,1.12,.82)
          part.b('lip',17.9,.9,z,.32,.17,1.13)
        })
      }
    }
  },
  ore_market:{
    pillars:[[-5,-4,3.4,22],[7,-6,3,23],[11,7,4,18],[-14,6,5,17]],
    faces:[[notch,-8,-20,14,13,.3],[mouth,20,0,12,13,-half]],
    tools:[['oreCrate',-10,-10,'arcade'],['assayScales',-3,-8,'assay'],['oreTruck',-6,13,'hopper']],
    detail(g,y){
      crystalArcade(g)
      for(const [x,z] of [[-3,-3],[9,5],[-11,4]])geode(g,x,0,z,.76)
      windows(g,6,6,-18,14,'arch.cliffDwelling.balconyNiche.w12')
      // 吊灯与横梁共用让视体，回望样品店时不让钢索压过头脸。
      separate(g,'auctionBeam','lot',p=>{
        girder(p,[-5,7.65,-4],[7,7.65,-6],.16)
        for(const i of [0,4])prop(p,'chainLamp',-3+i*2,7.55,-4.3-i*.33,.76)
      })
      board(g,-3,y.assay,-10)
    }
  },
  miners_quarter:{
    pillars:[[-9,-6,5,20],[9,8,4,18]],
    faces:[[cliff,3,-16,18,16,0],[notch,-21,9,13,12,half]],
    tools:[['shiftBoard',3,-5,'muster'],['drillRig',14,2,'drill'],['lunchPail',-14,8,'refectory']],
    detail(g,y){
      windows(g,22,9,-5,16,arcade,-half)
      windows(g,22,-2,-2,12,'arch.cliffDwelling.cliffDoor.w12',-half)
      for(let i=0;i<5;i++)prop(g,'minersPick',-18+i*.95,y.refectory,11,.83)
      changeRoom(g)
    }
  },
  axis_chapter:{
    pillars:[[9,-9,6,21],[-11,10,4,13]],
    faces:[[mouth,-23,-13,8,9,half],[notch,24,4,15,14,-half]],
    tools:[['axisMark',-8,-12,'altar',.35],['prosthesis',10,10,'vaults'],['gauge',7,10,'vaults']],
    detail(g,y){
      separate(g,'votive','lot',p=>p.at(-14.18,0,-5.74,()=>{
        p.b('stratum',0,-.24,-.76,4.53,8.24,1.64)
        p.b('bedding',0,3.61,-.18,5.07,1.43,1.96,.16,-.1,.13)
        p.b('pitwood',0,1.7,.09,3.6,2.91,.31)
        p.b('footstone',0,.43,.42,3.87,.92,.82)
        prop(p,'axisMark',0,1.01,.48,1.31)
        for(const s of sides){
          prop(p,'chimeLantern',s*1.47,.93,.51,.84)
          for(let j=0;j<4;j++)p.b('chalk',s*(.54+j*.19),2.44-j*.12,.29,.143,.73,.073,0,0,s*.13)
        }
      }))
      workLight(g,-12.71,2.11,-5.21,'narthex')
      for(const x of [-12,-7])separate(g,'choir/'+x,'lot',part=>
        part.k.add('stoneArchway',{x,y:y.choir,z:-3,yaw:half,w:5.8,h:6.5,d:1.4,remap:{stone:'mornhallCutRock'}}))
      for(const x of [-7,-2])prop(g,'hoodedBrazier',x,y.altar,-13,.82)
      windows(g,3,4,-18,11,arcade)
      geode(g,4,y.choir,-3,1.2)
    }
  },
  stone_tiers:{
    pillars:[[-21,0,5,38],[21,-2,7,36]],
    faces:[[ledgeFace,-14,-10,15,22,0],[cliff,12,-9,19,24,0]],
    tools:[['brassTickets',1,1,'inn'],['bunkChest',-12,0,'niche'],
      ['cableReel',5.9,14.24,'inn'],['bunkChest',11.32,19.56,'inn'],['bunkChest',-1.33,12.2,'inn']],
    detail(g,y){
      pitStores(g)
      // 料台外缘加一副悬挑托架，避开分拣位。按出货次序捆好薄石板。
      g.at(14.46,0,17.68,()=>{
        for(const u of [-1.19,1.19]){
          g.b('pitwood',u,-.22,.24,.25,.36,2.22)
          g.r('steel',[u,-2.67,-.83],[u,-.29,1.27],.11)
        }
        for(let j=-2;j<=2;j++)g.b('pitwood',0,.026,.31+j*.32,3.46,.16,.3)
        for(const s of sides){
          const x=s*.79
          for(let j=0;j<(s===1?3:5);j++)
            g.b(j%2?'bedding':'spall',x,.18+j*.15,.41,1.34,.13,1.19,0,.037*Math.sin(j))
          const h=s===1?.46:.76
          for(const u of [-.41,.41])g.b('bell',x+u,.11+h*.5,.41,.073,h+.04,1.24)
        }
        prop(g,'pitLamp',-.77,.87,.36,.83)
      },half)
      // 夹在料场和宿舍之间的凿石工坊。地基向下接洞壁，窗下留出横向交货通道。
      separate(g,'stoneShop','lot',p=>p.at(2.23,0,19.56,()=>{
        p.b('fault',0,-4.36,-1.09,7.2,8.85,3.93)
        p.b('stratum',0,2.07,-1.22,7.04,4.33,2.8)
        p.b('pitwood',0,4.14,.32,7.41,.29,2.64)
        p.b('oxide',0,4.53,.18,7.63,.21,3.71,.23)
        for(const x of [-3.24,-.65,2.96]){
          p.b('pitwood',x,1.62,1.32,.29,5.42,.31)
          p.r('pitwood',[x,2.82,1.32],[x,4.13,.26],.16)
          p.r('steel',[x,-2.84,-.35],[x,.12,1.31],.17)
          for(const h of [.23,3.71])p.b('steel',x,h,1.32,.39,.21,.42)
        }
        for(let j=0;j<6;j++){
          const x=-2.83+j*.98
          p.b('steel',x,2.39,.21,.96,1.84,.17)
          p.b(j===1||j===4?'flame':'ember',x,2.39,.32,.76,1.56,.07)
          p.b('web',x,2.31,.38,.073,1.61,.12)
        }
        p.b('pitwood',0,2.26,.44,6.64,.13,.14)
        p.at(-3.58,0,-1.28,()=>{
          p.b('pitwood',0,2.06,0,2.61,2.37,.19)
          for(let i=-1;i<=1;i++){
            p.b(i?'ember':'flame',i*.74,2.15,.15,.61,1.79,.12)
            p.b('web',i*.74,2.15,.27,.07,1.82,.1)
          }
          for(const h of [.98,2,3.14])p.b('web',0,h,.21,2.78,.11,.23)
          p.r('pitwood',[-1.42,-2.61,-.22],[-1.39,.23,.49],.22)
          p.r('pitwood',[1.16,-2.61,-.22],[1.16,.23,.49],.22)
        },-half)
        worktop(p,.86,.87,3.26,'oxide')
        prop(p,'coreSamples',.82,1,.87,.98)
        prop(p,'pitLamp',2.08,1,.92,1)
        prop(p,'cableReel',-1.79,0,.66,.89)
        for(const h of [0,.43,.86])p.b('bedding',-2.43,h+.18,1.2,1.16-h*.36,.4,.74,0,h*.25)
      },Math.PI))
      workLight(g,.15,1.56,18.64,'inn')
      separate(g,'cuttersBay','lot',p=>p.at(7.81,0,11.82,()=>{
        p.b('fault',0,-3.07,-1.34,6.2,6.42,4.22)
        p.b('bedding',0,1.69,-1.1,5.86,3.61,2.94)
        p.b('pitwood',0,3.69,.43,6.04,.26,2.92)
        for(const s of sides){
          p.b('steel',s*2.71,1.45,1.38,.28,4.75,.25)
          p.r('pitwood',[s*2.71,2.34,1.36],[s*1.54,3.61,1.36],.15)
          p.t('bell',s*.74,2.86,1.36,.58,.094)
          p.r('steel',[s*.74,2.77,1.41],[s*.74,1.48,1.41],.057)
        }
        p.b('steel',0,1.46,1.41,2.27,.14,.23)
        p.b('spall',0,.91,1.13,2.58,1.02,1.26)
        prop(p,'chainLamp',2.19,3.51,1.49,1.12)
        p.at(2.97,0,-.87,()=>{
          p.b('pitwood',0,1.92,.08,3.18,2.45,.18)
          for(const s of sides){
            p.b(s>0?'sootGlass':'bunk',s*.65,1.92,.21,1.14,2.09,.08)
            if(s<0)p.b('ember',s*.65,1.94,.26,.89,.89,.05)
            p.b('web',s*.65,1.92,.26,.12,2.1,.11)
            p.r('steel',[s*1.73,-1.66,.03],[s*1.73,3.64,.43],.18)
            // 窗外立柱落在伸入岩基的托梁上，斜撑埋回墙面。
            p.b('bell',s*1.73,-1.65,-.47,.52,.29,1.53)
            p.r('steel',[s*1.73,-1.73,.11],[s*1.73,-3.11,-1.23],.15)
            p.b('web',s*1.73,-1.49,.03,.44,.13,.46)
            p.r('steel',[s*1.73,1.96,.39],[s*1.19,3.53,1.19],.13)
          }
          p.b('web',0,1.92,.29,3.42,.13,.14)
          for(const y of [1.03,1.41,2.56,2.93])p.b('pitwood',0,y,.31,3.12,.11,.13,.19)
          p.b('bedding',0,.52,-.05,3.88,.38,1.08)
          p.b('cageSkin',0,3.57,.74,4.11,.22,1.68,.14)
          prop(p,'chainLamp',-.88,3.47,1.27,.84)
        },half)
      },-.16))
      g.light([11.97,2.47,12.51],0xffae65,.48,5.6,
        {kind:'wall',drop:2.47,surface:g.ctx.districtLayout.id+'.s.inn'})
      // 分拣面朝卸矿车，留出两车之间的横穿口。
      separate(g,'sortingScales','lot',p=>p.at(8.68,0,14.73,()=>{
        worktop(p,0,0,3.18,'oxide')
        prop(p,'coreSamples',-.21,1,0,.79)
        prop(p,'brassTickets',.9,1,.13,.65)
        prop(p,'pitLamp',-1.24,1,0,.77)
        for(const sign of sides){
          p.b('steel',sign*1.46,1.57,-.52,.13,3.09,.15)
          p.r('bell',[sign*1.46,1.99,-.47],[sign*1.46,2.85,.61],.071)
        }
        p.b('pitwood',0,3.07,-.13,3.65,.17,1.96,.24)
        p.b('cageSkin',0,3.18,-.12,3.73,.09,2.01,.24)
        prop(p,'gauge',.33,1.8,-.34,.83)
        p.b('pitwood',.33,2.24,-.5,.26,1.68,.2)
      },-.09))
      workLight(g,7.46,1.4,14.67,'inn')
      channel(g,7.13,0,18.44,10.38,half)
      if(Number.isFinite(y.cutting_yard))cuttingYard(g,y.cutting_yard)
      for(const [i,h] of g.ctx.districtLayout.connections.find(c=>c.machine?.kind==='cage').machine.stops.entries()){
        const row=i%3===1?arcade:'arch.cliffDwelling.stoneWindowRow.w12'
        // 窗带沿西崖退台，整跨按井心一侧让视。上层锚梁随相应站台收起。
        windows(g,i<4?-2.5:-10,h,-9,i<4?32:17,row)
        if(i>=4)continue
        for(const x of [-13,10]){
          const draw=part=>{
            girder(part,[x,h-3,-6],[x,h-.36,3],.135)
            part.b('steel',x,h-.47,-3,.19,.45,14)
          }
          if(i>0)separate(g,'anchor/'+i+'/'+x,'lot',draw)
          else draw(g)
        }
      }
      for(const x of [-14,13])separate(g,'upright/'+x,'lot',part=>part.b('cageSkin',x,10,3,.31,24,.37))
    }
  },
  iron_galleries:{
    pillars:[[-23,-4.8,4,24],[21,-6,4.6,29]],
    faces:[[cliff,12,-13,21,18,0],[mouth,-8,-13,17,22,0]],
    tools:[['cableReel',-8,0,'grease'],['chainBlock',-12,5,'grease'],['stewPot',6,-6,'soup'],['pipeValve',-15,-5,'derrick']],
    detail(g,y){
      // 北采面接回原矿口，矿车道沿断层折向井背。下端落在岩床上，
      // 东缘止于离井转台以西，井笼北口和通往穹下的楼梯仍然贯通。
      caveBatch(g,'north-adit',t=>t.at(1.4,0,-20.6,()=>{
        quarry(t,12.6,-4,47,36,true)
        crag(t,5.4,-.41,-4,51,1.87,4.9)
        for(const [i,h] of [17,28.5,36,43].entries()){
          const u=i===1?1.71:-1.3
          drift(t,u,h,1.68,i===1?3.24:2.54,i===2)
          mineWalk(t,i===1?1.67:i===2?0:-.9,h,3.69,i===1?13.4:i===2?12.6:10.2,i)
        }
        for(const s of sides){
          t.b('web',-4.37+s*.54,27.5,2.54,.18,30,.21)
          for(const h of [17,28.5,36,42])t.b('bell',-4.37+s*.54,h,1.86,.32,.39,1.68)
        }
        t.b('pitwood',-4.37,24,2.61,1.47,1.98,1.38)
        for(const h of [23.24,24.84])t.b('cageSkin',-4.37,h,2.61,1.58,.21,1.51)
        t.r('steel',[-4.37,24.92,2.61],[-4.37,42,2.61],.052)
        t.b('oxide',-4.37,42,2.51,1.73,.38,.52)
      },half))
      // 横向运料桁架从北采面 36 米口跨到南壁，在两端岩肩上设压梁。
      caveBatch(g,'ore-trestle',t=>{
        const start=-14.3,end=9.1
        for(const s of sides){
          const x=5.1+s*.89
          for(const h of [34.47,35.8,36.9])t.b('web',x,h,-2.6,.15,.16,end-start)
          for(let i=0;i<=9;i++){
            const z=start+2.6*i
            t.b('cageSkin',x,35.7,z,.14,2.6,.14)
            if(i<9)t.r('pitwood',[x,i%2?34.47:35.8,z],[x,i%2?35.8:34.47,z+2.6],.12)
          }
          for(const z of [start,end]){
            const into=z===start?-1:1
            t.r('steel',[x,34.5,z+into*3.8],[x,35.72,z-into*3],.23)
            t.b('bell',x,35.59,z+into*1.8,.5,.52,5.1)
          }
        }
        t.b('footstone',5.1,35.94,-2.6,1.78,.13,end-start)
        // 高架单轨从上层矿口送出空斗，支柱与下层重车栈道共用支点。
        t.b('cageSkin',5.1,42.37,-2.6,.42,.5,end-start)
        // 回空轨上方的三角弦架把吊斗荷载传给四座门架，腹杆不伸进斗道。
        t.b('web',5.1,44.73,-2.6,.33,.27,end-start)
        for(let i=0;i<6;i++){
          const z=start+i*3.9
          t.r('bell',[5.1,42.58,z],[5.1,44.73,z+1.95],.15)
          t.r('pitwood',[5.1,44.73,z+1.95],[5.1,42.58,z+3.9],.22)
        }
        for(let j=0;j<=3;j++){
          const z=start+7.8*j
          t.b('cageSkin',5.1,43.73,z,.41,2.31,.29)
          t.b('bell',5.1,44.91,z,.47,.22,.52)
          if(j===1||j===2)t.b('ember',5.1,44.24,z,.46,.43,.53)
          for(const s of sides){
            const x=5.1+s*.89
            t.b('web',x,39.27,z,.19,6.96,.19)
            t.r('pitwood',[x,40.7,z],[5.1,42.22,z],.13)
            if(j<3)t.r('steel',[x,42.14,z],[x,36.86,z+7.8],.065)
          }
          t.b('bell',5.1,42.68,z,2.27,.28,.38)
        }
        for(const z of [-11.13,-4.72,2.87]){
          t.b('steel',5.1,42.09,z,.79,.49,1.2)
          for(const s of sides)t.r('web',[5.1,41.88,z],[5.1+s*.68,40.24,z],.078)
          t.b('oxide',5.1,39.75,z,1.42,1.21,1.73)
          for(const h of [39.24,40.31])t.b('bell',5.1,h,z,1.49,.14,1.81)
        }
        for(const z of [-10.4,-8.34,4.52]){
          t.b('oxide',5.1,36.54,z,1.34,.84,1.76)
          t.b('fault',5.1,36.97,z,1.09,.14,1.55)
          for(const s of sides)t.b('bell',5.1,36.18,z+s*.56,1.42,.33,.26)
        }
      })
      greaseBay(g)
      // 西南折向的废弃绞车房，承台让开西桥和南货梯。高处槽钢接入锚岩。
      separate(g,'returnDrum','lot',p=>p.at(-25.41,0,10.71,()=>{
        quarry(p,10.52,-6.61,13.7,18,true)
        drift(p,-1.23,-.41,2.56,3.45,false)
        mineWalk(p,0,-.41,3.85,8.94,1)
        for(const s of sides){
          p.b('cageSkin',s*3.33,2.76,3.15,.29,11.61,.28)
          p.r('steel',[s*3.33,2.77,3.15],[s*2.18,5.49,3.15],.16)
        }
        p.b('pitwood',0,5.53,3.15,8.12,.33,.36)
        prop(p,'chainBlock',1.82,5.39,3.15,1.32)
        prop(p,'cableReel',1.86,-.38,3.73,1.34)
        prop(p,'chainLamp',-2.74,5.42,3.11,1.17)
      },2.04))
      guy(g,-7.1,y.grease,1.94,-4.63,6.2)
      guy(g,10.8,y.trestle,2.34,-5.11,7.6)
      guy(g,7.8,y.soup,-3.15,-4.36,5.42)
      guy(g,-12,y.derrick,-4.74,-5.96,4.74)
      windows(g,-12,11,-14,12,arcade)
    }
  },
  upper_tier:{
    pillars:[[-10,5,5,20],[14,-5,5,16]],
    faces:[[mouth,-11,-10,18,12,.24],[ledgeFace,19,2,14,10,-half]],
    tools:[['bunkChest',-3,-1,'rim'],['brokenToken',3,-10,'toplight'],['soundCone',6,9,'overlook']],
    detail(g,y){
      // 在行巷的外挑唇上晒染线，线轴与负重铜坠分置两端。高低两段木架顺墙折向。
      separate(g,'dyersRack','fixture',p=>p.at(-3.85,0,3.94,()=>{
        for(const s of sides){
          p.b('pitwood',s*1.62,-.21,0,.26,3.67,.28)
          p.b('bell',s*1.62,1.34,0,.31,.23,.33)
          p.b('pitwood',s*1.62,-.21,-1.14,.25,.23,3.33)
          p.r('web',[s*1.62,-2.65,-1.64],[s*1.62,-.22,.31],.14)
        }
        p.b('pitwood',0,1.26,0,3.72,.13,.16)
        p.b('pitwood',0,-.09,0,3.77,.19,.91)
        for(let j=-3;j<=3;j++){
          const h=.86+.27*Math.sin(4.37*j)
          const cloth=['oxide','felt','felt','chalk','warning','warning','bunk'][j+3]
          p.b(cloth,j*.36,1.35-h*.5,0,.33,h,.29,.07)
          p.b('bell',j*.36,1.31-h,.06,.24,.095,.29)
        }
        prop(p,'wireSpools',-1.04,.03,-.47,.78)
      },-.464))
      g.at(-4.45,0,3.4,()=>{
        for(let j=-3;j<=3;j++){
          g.b('bedding',j*.91,-1.95,-.53,.88,3.64,1.53,0,0,.02*Math.sin(j))
          g.b('spall',j*.91,-.32,-.52,.91,.46,1.67)
          g.b('oxide',j*.91,-.64,.29,.87,.13,.13)
          if(j%2===0){
            g.r('pitwood',[j*.91,-2.45,.17],[j*.91,-.22,.74],.13)
            g.b('pitwood',j*.91,-.19,.34,.21,.23,1.21)
            g.b('bell',j*.91,-2.42,.27,.36,.26,.26)
          }
        }
      },-.464)
      // 店外悬秤与风干架在街道两侧，穹顶光沿铜杆照到布匹。
      separate(g,'loom','lot',p=>p.at(-2.05,0,-1.97,()=>{
        for(const s of sides)stanchion(p,s*1.23,-.33,3.38)
        p.b('pitwood',0,3.27,-.33,3.29,.21,.29)
        for(let j=-2;j<=2;j++){
          const h=1.62+.34*Math.sin(j*2.38)
          p.b(['felt','bunk','warning','chalk','oxide'][j+2],j*.43,3.16-h/2,-.24,.39,h,.094,.06)
          p.b('bell',j*.43,3.27-h,-.19,.39,.076,.1)
        }
        worktop(p,0,.23,2.81)
        prop(p,'assayScales',-.69,1,.54,.72)
        prop(p,'wireSpools',.64,1,.32,.79)
      },-.61))
      windows(g,-5,6,-9,12,'arch.cliffDwelling.balconyNiche.w12')
      geode(g,2,y.toplight,-9,1)
      g.light([5,8,-10],0x8fd6ff,1.2,6.4,{kind:'crystal',main:true,drop:5})
    }
  },
  central_station:{
    pillars:[[-19,5,6,17],[20,-5,5,22]],
    faces:[[mouth,24,13,10,14,-half],[ledgeFace,11,-17,18,13,0]],
    tools:[['railSwitch',-18,9,'express'],['signal',9,13,'express'],['brassTickets',15,0,'hall'],['bunkChest',-10,-14,'berth']],
    detail(g,y){
      for(const x of [-18,-9,0,9,18]){
        g.k.addModel('street.transitProp.railSegment',{x,y:y.express-.54,z:16,w:2.8,d:9,yaw:half})
        g.b('oreSeam',x,y.express-.88,16,9,.53,3.1)
      }
      for(const x of [-17,0,17])g.k.add('stoneArchway',{x,y:y.express,z:11,yaw:half,w:9,h:10,d:1.47,remap:{stone:'mornhallCutRock'}})
      windows(g,7,7,-12,16,arcade)
      board(g,-9,0,-3)
      departureBoard(g)
    }
  },
  rail_bridge:{
    pillars:[[-21,7,4.5,20],[21,-8,6,18]],faces:[[mouth,-24,0,13,14,half]],
    tools:[['signal',17,1,'east'],['ballastStop',-20,-2,'west'],['railSwitch',-6,1,'track']],
    detail(g,y){
      separate(g,'points','lot',p=>p.at(17.77,0,-2.23,()=>{
        p.b('footstone',0,.36,0,2.8,.77,1.04)
        p.b('oxide',0,.87,0,2.93,.23,1.11)
        for(let j=-1;j<=1;j++)prop(p,'railSwitch',j*.77,.98,0,.68,j===1?Math.PI:0)
        p.b('web',0,1.37,-.67,2.89,2.91,.19)
        prop(p,'routeChart',0,1.16,-.56,.8)
        p.b('cageSkin',0,2.89,-.16,3.37,.21,1.87,.18)
        prop(p,'pitLamp',1.15,.98,.28,.62)
      }))
      workLight(g,18.91,1.29,-1.95,'east')
      // 桥屋以临街门槛为原点，背水的两根挑梁压在砌墩上。外缘反撑接回墩腰。
      for(const lot of g.ctx.districtLayout.lots){
        if(!/\.(bridge_tea_hut|bridge_lamp_post|bridge_signal_box)$/.test(lot.owner))continue
        const [a,b,c]=lot.footprint
        const w=Math.hypot(a.x-b.x,a.z-b.z),d=Math.hypot(b.x-c.x,b.z-c.z)
        const {x,y,z}=lot.door.threshold
        const h=y+9.5
        g.at(x,y-lot.base.plinth,z,()=>{
          g.b('footstone',0,-.18,-d/2,w+.46,.39,d+.45)
          g.b('cageSkin',0,-.47,-d+.12,w+.64,.37,.43)
          g.b('bell',0,-.19,-d-.23,w+.5,.12,.08)
          for(const s of sides){
            const u=s*(w/2-.46)
            g.b('stratum',u,-h/2,-.4,1.39,h,2.47)
            g.b('footstone',u,-.84,-.4,1.64,.62,2.89)
            g.b('oreSeam',u,-4.14,-.4,1.56,.43,2.75)
            g.b('web',u,-.5,-d/2+.41,.44,.37,d+1.29)
            girder(g,[u,-4,-1.54],[u,-.53,-d],.25)
            girder(g,[u,-2.09,-1.48],[u,-.5,-d+.77],.126)
            g.b('bell',u,-.5,-d-.26,.49,.41,.13)
          }
          g.b('footstone',0,-1.43,-.37,w-.29,.54,2.1)
        },lot.yaw)
      }
      for(const s of sides){
        foundry(g,'nature.cliffFace.concave.h12',s*20,0,0,24,11,7,-s*half)
        for(const x of [-10,10])girder(g,[x,-8,s*1.5],[x,y.track-.3,s*1.5],.34)
      }
      g.light([4,.7,-3],0x72cbff,.87,6.4,{kind:'crystal',drop:2.2})
    }
  },
  black_road_gate:{
    pillars:[[-17,-9,5,20],[-19,6,5,14]],
    faces:[[notch,-18,13,15,13,half],[cliff,-23,-11,14,16,half]],
    tools:[['tollBooth',-6.28,1.95,'lintel',0,.98,Math.PI],['brokenToken',-21,1,'exile'],['watchRack',-8,-12,'watch'],['oreCrate',4,10,'lampoil']],
    detail(g,y){
      lastWatch(g)
      prop(g,'hoodedBrazier',-10,y.lintel,2)
      board(g,11,y.lintel,-7)
      windows(g,-3,6,-18,13,arcade)
    }
  },
  dark_river:{
    pillars:[[-20.5,-13.5,4,17],[18,-3,6,19]],
    faces:[[mouth,-24,9,12,15,half],[cliff,10,-18,20,13,-.4]],
    tools:[['raceDial',-3,-13,'course'],['chainBlock',-1,10,'float'],['bathSalts',17,8,'spring']],
    detail(g,y){
      // 靠岸侧的缆索修补台。楼梯口到卷筒之间留出拖缆的横道。
      g.at(-9.27,0,-3.92,()=>{
        worktop(g,0,0,2.61)
        prop(g,'repairVice',-.61,1,.09,.71)
        prop(g,'pitLamp',.88,1,.15,.74)
        for(const s of sides){
          g.b('pitwood',s*1.17,1.06,-.42,.15,2.21,.16)
          g.r('steel',[s*1.17,1.49,-.42],[s*1.17,2.08,.32],.05)
        }
        g.b('pitwood',0,2.16,-.03,2.72,.13,1.02)
        for(let j=0;j<4;j++)g.t('bunk',.43+j*.09,1.78,-.13,.32,.053,0,half)
        prop(g,'cableReel',-.73,0,.98,.73,.39)
      },-.87)
      worker(g,-9.63,-2.77,'book',0x568990,-1)
      // 绞机下方的水尺与湿阶从岸线外侧逐级下沉，最低两级没入水面。
      g.at(-11.5,0,3,()=>{
        for(let i=0;i<10;i++){
          const h=-.135-i*.28,z=.17+i*.39
          for(let j=-1;j<=1;j++){
            const x=j*1.28+.05*Math.sin(j+i)
            g.b(i<3?'spall':i<6?'seep':'ballast',x,h-.23,z,1.25,.46,.57,0,.04*Math.sin(i+j))
            g.b(i<5?'ashlar':'seep',x,h-.035,z+.21,1.24,.07,.13)
          }
          g.b('seep',0,h-1.92,z,3.75,3.42,.53)
        }
        for(const s of sides){
          for(let j=0;j<3;j++){
            const z=j*1.42,h=.87-z*.71
            g.b('pitwood',s*1.82,h-1.62,z,.27,3.24,.27)
            g.b('bell',s*1.82,h-.11,z,.32,.18,.32)
            if(j<2)g.path('bunk',.068,[s*1.82,h-.21,z],[s*1.82,h-.91,z+.71],[s*1.82,h-1.22,z+1.42])
          }
        }
        g.b('web',2.21,-1.52,2.8,.24,4.71,.32)
        for(let j=0;j<12;j++)g.b(j%2?'warning':'chalk',2.21,.52-j*.24,2.98,.23,.21,.06)
      },-.675)
      separate(g,'towLine','fixture',p=>{
        prop(p,'cableReel',-12.43,0,-.12,.93,-.47)
        p.path('bunk',.064,[-12.51,.46,.11],[-12.41,.08,.67],[-12.13,.08,1.74],[-12.18,.59,2.41])
        bollard(p,-12.18,0,2.41)
      })
      // 入水转角用青苔石交错收口，木护舷压在浪溅线以下。
      g.at(-12.98,0,-1.04,()=>{
        for(let i=0;i<5;i++){
          for(let j=-1;j<=1;j++){
            const u=j*1.28+(i%2)*.27
            g.b(i<2?'bedding':'seep',u,-.4-i*.52,.36,1.24,.49,1.57,.02,.035*Math.sin(i+j))
          }
        }
        for(const s of sides){
          g.b('pitwood',s*1.43,-1.84,1.21,.26,3.41,.32)
          g.b('bell',s*1.43,-.37,1.21,.32,.14,.38)
        }
        g.b('pitwood',0,-1.81,1.37,3.42,.3,.32)
      },-2.035)
      separate(g,'winch','lot',p=>p.at(-8.37,0,1.86,()=>{
        for(const s of sides){
          stanchion(p,s*1.46,0,4.33)
          p.r('pitwood',[s*1.46,1.67,.04],[s*1.46,4.07,2.17],.135)
          p.b('web',s*1.46,4.19,1.23,.2,.24,3.56)
        }
        p.b('pitwood',0,4.17,2.68,3.37,.32,.39)
        p.b('pitwood',0,4.29,0,3.37,.37,.43)
        p.b('oxide',0,4.58,.03,3.68,.18,2.14,.21)
        p.r('steel',[-1.46,.96,0],[1.46,.96,0],.129)
        prop(p,'cableReel',-.36,.14,0,1.58,half)
        prop(p,'chainBlock',.64,4.02,2.68,1.09)
        prop(p,'chainLamp',-.97,4.03,.61,.91)
        p.path('web',.057,[.64,1.02,0],[.64,4.59,0],[.64,4.41,2.68],[.64,3.91,2.68])
      },.04))
      workLight(g,-9.31,2.94,2.5,'inlet')
      separate(g,'boatLamps','lot',p=>p.at(8.51,0,1.53,()=>{
        worktop(p,0,0,2.84)
        prop(p,'repairVice',-.52,1,.12,.87)
        prop(p,'pitLamp',.47,1,0,.79)
        prop(p,'chimeLantern',1.07,1,0,.71)
      },-.7))
      for(const [x,z,a] of [[-14,6,.45],[6,6,-.24],[11,10,half]]){
        g.k.addModel('nature.shoreline.pebble.l6',{x,y:-2.3,z,yaw:a,w:6.1})
      }
      g.k.addModel('nature.waterFeature.onsenFall.h3',{x:20,y:-2.3,z:6,yaw:-half})
      g.k.addModel('street.mooring.ferry',{x:2,y:-2.3,z:12,yaw:-.26})
      for(const x of [-4.7,-.4])g.b('pitwood',x,-1.7,14,.23,4.8,.26)
      g.b('pitwood',-6.7,-2.26,13,.27,1.74,.27)
      for(const [x,z,h] of [[-4.7,14,y.float+.29],[-6.7,13,-1.78]])g.t('bell',x,h,z,.21,.044,half)
      g.r('oxide',[-4.7,y.float+.29,14],[-6.7,-1.78,13],.041)
      g.light([14,1.3,9],0xa8ddff,.79,6.3,{kind:'crystal',drop:2.8})
    }
  }
}

// 公共层已在门和梯首装灯。本表仅补下阶落脚处、装卸工位、岔口和长街的暗段。
const lampSites={
  surface_fort:{breach:[[-4.6,-8,1],[3.4,-4]],windlass:[[-6,14]]},
  lift_plaza:{
    queue:[[-10,.62,1],[9,9,1]],turntable:[[-5,-13.42]],tickets:[[14.75,-11.9,1]]
  },
  bell_square:{
    impact:[[-3.29,-1.6,1]],procession:[[-11.15,-.45,1],[8,3.61,1]]
  },
  dome_floor:{
    fault:[[-8.87,-1.9,1],[-6.7,4.3],[8.68,2.56,1],[-3.54,9.3]],
    prism:[[.2,-9.11,1]],hollow:[[-15,8.34,1]]
  },
  guard_barracks:{
    parade:[[-2,-3.37]],magazine:[[10.3,-9.7,1]],triage:[[-12.1,1.51]]
  },
  ore_market:{
    arcade:[[3.38,4.41],[13.2,3.28]],hopper:[[-8.7,14.24,1],[9.3,15.84,1]]
  },
  miners_quarter:{refectory:[[-15.43,2.54,1]]},
  axis_chapter:{choir:[[-5.87,.7],[1.37,-7.65,1]],vaults:[[8.43,9.41]]},
  stone_tiers:{
    inn:[[6.3,-1.34,1]],lounge:[[-4.74,-1.35,1]],niche:[[3.38,-1.43,1]],flat:[[7.62,.4]]
  },
  iron_galleries:{trestle:[[17.58,2.35]],soup:[[-4.8,-7.35]],derrick:[[-15.6,-10.15,1]]},
  upper_tier:{rim:[[-3.32,-2.3],[7.46,3.47,1]],overlook:[[5.94,9.78,1]]},
  central_station:{
    hall:[[-14.7,-3.28,1],[5.93,-4.32],[15.81,.46,1]],
    express:[[-17,12.7],[9.1,8.58,1]]
  },
  rail_bridge:{track:[[-6.59,1.56,1],[8,1.57,1]],boiler:[[6.42,6.74]]},
  black_road_gate:{lintel:[[-13,2.37,1],[2,2.4,1]],watch:[[.46,-12.3]],lampoil:[[-6.5,8.67,1]]},
  dark_river:{
    inlet:[[-8.3,-4.43],[-3.97,.42,1],[5.18,2.92,1]],
    course:[[-9.16,-12.65,1],[4.15,-14.97,1]],spring:[[18.68,6.16]],float:[[-4.51,8.65]]
  }
}

// 横穿开阔面的矿道标钉按通行方向嵌入石缝，不在路中增设灯柱。
const inlaidRoutes={
  stone_tiers:[['inn',1,.91,18.6,.91,12.2,2.79,9.3,2.79,4.72]],
  dome_floor:[
    ['fault',1,13.28,2.29,5.34,1.81,2.81,.7,.88,-2.38,-1.9,-4.54],
    ['fault',0,2.65,2.59,-.39,6.65,-.39,14.16]
  ],
  guard_barracks:[
    ['parade',0,15.4,-.39,7.96,-.39,4.27,-2.65,4.27,-3.7],
    ['parade',1,2.97,13.57,2.97,7.44,5.21,5.1]
  ],
  dark_river:[
    ['inlet',0,-12.58,.91,-9.38,3.77,-6.01,.29,-3.53,.29],
    ['inlet',1,-.44,.29,1.32,.29,4.59,2.61,9.66,5.27,12.84,3.18]
  ]
}

function lightRoutes(g,d,name,level){
  const {b}=g
  for(const [base,cold,...path] of inlaidRoutes[name]??[]){
    const y=level[base]
    for(let i=2;i<path.length;i+=2){
      const x=path[i-2],z=path[i-1],dx=path[i]-x,dz=path[i+1]-z
      const length=Math.hypot(dx,dz),steps=Math.ceil(length/1.64)
      g.at(x,y,z,()=>{
        b('bell',0,.014,length*.5,.092,.027,length)
        for(let j=0;j<steps;j++){
          const u=(j+.5)*length/steps
          b('oxide',0,.021,u,.23,.042,.36)
          b(cold?'vein':'ember',0,.047,u,.087,.017,.22)
          for(const s of sides)b('rivet',s*.082,.046,u,.026,.022,.073)
        }
      },Math.atan2(dx,dz))
    }
  }
  const reserved=[
    ...d.lots.flatMap(l=>l.door?[l.door.threshold]:[]),
    ...d.framing.filter(f=>/lamp|lantern/i.test(f.asset)).map(f=>f.at),
    ...d.framing.filter(f=>/tradeSet/.test(f.asset)&&!/lamp|lantern/i.test(f.asset))
      .map(f=>({...f.at,prop:true})),
    ...d.connections.flatMap(c=>c.machine?[c.from.at,c.to.at]:c.steps||c.kind==='bridge'?
      [c.from.at.y>c.to.at.y?c.from.at:c.to.at]:[]),
    ...(g.ctx.roads??[]).map(r=>r.connection?.from.at??r.start).filter(Boolean)
  ]
  function occupied(x,y,z,radius){
    return reserved.some(p=>Math.abs(y-p.y)<2.4&&Math.hypot(p.x-x,p.z-z)<(p.prop?1.6:radius))
  }
  for(const [base,sites] of Object.entries(lampSites[name])){
    const surface=d.id+'.s.'+base,y=level[base]
    for(const [x,z,cold] of sites){
      if(occupied(x,y,z,4.65))continue
      reserved.push({x,y,z})
      const drop=cold?1.93:1.53,point=[x,y+drop,z]
      separate(g,'lamp/'+base+'/'+x+'/'+z,'fixture',lamp=>{
        const {c,r}=lamp
        c('stratum',x,y+.28,z,.2,.34,.59,7)
        c('bell',x,y+.58,z,.23,.26,.11,8)
        c('web',x,y+drop*.5,z,.088,.145,drop-.36,7)
        c('oxide',x,y+drop-.34,z,.24,.12,.24,7)
        if(cold){
          c('vein',x,y+drop,z,.14,.2,.53,6)
          c('quartz',x,y+drop+.34,z,.015,.142,.18,6)
          for(const s of sides)r('bell',[x,y+drop-.46,z],[x+s*.24,y+drop+.14,z],.042)
        }else prop(lamp,'pitLamp',x,y+drop-.34,z,.83)
      },point)
      g.light(point,cold?0x93d9ff:0xffbb70,.91,cold?7.8:7.1,
        {kind:cold?'crystal':'wall',surface,drop,shadow:false})
    }
  }

  // 短梯靠铜踏鼻引导。长梯按低端起算；先避开门、梯首与岔路，再在弯折处加灯。
  for(const link of d.connections){
    if(!link.steps&&!['ramp','bridge','tunnel'].includes(link.kind))continue
    const line=link.steps?.anchors??link.centerline
    const path=line[0].y>line.at(-1).y?[...line].reverse():line
    let distance=0,lit=-6.5
    for(let i=1;i<path.length;i++){
      const a=path[i-1],p=path[i],len=Math.hypot(p.x-a.x,p.z-a.z)
      if(len<.01)continue
      const yaw=Math.atan2(p.x-a.x,p.z-a.z),wide=link.width*.5
      const steps=Math.ceil(len/1.64)
      for(let j=1;j<=steps;j++){
        distance+=len/steps
        const t=j/steps,x=a.x+t*(p.x-a.x),z=a.z+t*(p.z-a.z),y=a.y+t*(p.y-a.y)
        if(i%3===1||len>1||i===path.length-1){
          for(const side of sides){
            const u=(wide-.196)*side
            g.at(x,y,z,()=>{
              b('bell',u,.024,0,.32,.048,.11)
              b(i%2?'ember':'vein',u,.051,0,.22,.016,.052)
            },yaw)
          }
        }
        if(distance-lit<8.3)continue
        const offset=(wide+.09)*(i%2?1:-1),u=x+Math.cos(yaw)*offset,v=z-Math.sin(yaw)*offset
        if(occupied(u,y,v,5.4))continue
        lit=distance
        reserved.push({x:u,y,z:v})
        const point=[u,y+1.51,v]
        separate(g,'stair/'+link.id+'/'+i+'/'+j,'fixture',lamp=>{
          lamp.c('web',u,y+.56,v,.067,.13,1.64,7)
          lamp.b('bell',u,y+.28,v,.23,.16,.23)
          lamp.r('steel',[u,y-.12,v],[x,y-.31,z],.073)
          prop(lamp,'pitLamp',u,y+1.23,v,.68)
        },point)
        g.light(point,0xffbd73,.81,6.3,{kind:'wall',drop:1.51,shadow:false})
      }
    }
  }
}

// 矿脊沿开采轮廓收进挡墙下方。吊桥、铁栈与水边保留挑空；街口支架沿实际路芯架设。
// 跨区矿笼的门架从站板下承重。上部井架退场时仍能看见下行导轨、
// 上站托梁和通向井口的两道扶手。局部井笼另由 supports 装配。
function transferLanding(g,c,a,b,previous,next){
  const width=c.width,halfSpan=width*.5,top=Math.max(a.y,b.y),low=Math.min(a.y,b.y)
  for(const side of sides){
    const u=a.x+side*width*.45
    for(const y of [top,low]){
      g.b('web',u,y-.33,a.z,.34,.38,width+.12)
      g.b('warning',u,y-.19,a.z+side*halfSpan,.32,.18,.12)
    }
    g.r('cageSkin',[u,top-2.1,a.z],[u,top-.4,a.z+side*halfSpan],.084)
    g.b('lip',u,top-.61,a.z,.33,.17,.32)
  }
  g.b('cageSkin',a.x,top-.48,a.z,width+.3,.22,.48)
  // 短落差货梯的换层门框留在站板上。井塔让开近景时，仍能看清导轨和下层去向。
  if(top-low<=8){
    for(const side of sides){
      const x=a.x+side*(halfSpan+.17)
      g.b('web',x,(low+top)/2+.85,a.z,.21,top-low+3.86,.31)
      g.r('steel',[x,top+2.58,a.z+.16],[x,low-.44,a.z+.16],.044)
      g.b('warning',x,top+1.02,a.z,.24,.38,.34)
      g.b('lip',x,top+.79,a.z,.25,.09,.36)
      g.r('web',[x,top+.12,a.z],[x,top-.86,a.z-side*halfSpan],.085)
      g.r('steel',[x,top+1.91,a.z],[a.x+side*.52,top+2.62,a.z],.083)
    }
    g.b('cageSkin',a.x,top+2.65,a.z,width+.94,.32,.43)
    g.b('bell',a.x,top+2.43,a.z,1.41,.22,.39)
    g.b('warning',a.x,top+2.41,a.z,1.01,.14,.41)
  }
  for(const [p,q] of [[a,previous],[b,next]]){
    if(!q||Math.abs(q.y-p.y)>.01)continue
    const len=Math.hypot(q.x-p.x,q.z-p.z),end=len-.35
    if(end<=halfSpan+.32)continue
    const spans=Math.ceil((end-halfSpan)/2.85)
    g.at(p.x,p.y,p.z,()=>{
      for(const side of sides){
        const x=side*(halfSpan-.045)
        g.b('pitwood',x,-.22,(halfSpan+end)*.5,.16,.32,end-halfSpan)
        for(const h of [.44,.93])
          g.r(h>.5?'bell':'steel',[x,h,halfSpan],[x,h,end],.043)
        for(let i=0;i<=spans;i++){
          const z=halfSpan+(end-halfSpan)*i/spans
          g.b('web',x,.39,z,.113,1.18,.12)
          if(!i||i===spans)g.b('lip',x,.86,z,.18,.19,.19)
        }
      }
    },Math.atan2(q.x-p.x,q.z-p.z))
  }
}
function apron(g,d,depth,roads){
  const snow=d.id.endsWith('surface_fort'),river=d.id.endsWith('dark_river')||d.id.endsWith('rail_bridge')
  for(const s of d.surfaces){
    if(!s.edge.some(e=>e.kind==='retain'||e.kind==='skirt'))continue
    const xs=s.outline.map(p=>p.x),zs=s.outline.map(p=>p.z)
    const u=Math.min(...xs),v=Math.min(...zs),w=Math.max(...xs)-u,h=Math.max(...zs)-v
    const x=u+w/2,z=v+h/2
    if(d.id.endsWith('.guard_barracks')||d.id.endsWith('.stone_tiers')){
      // 营门和卸货台由折角挡墙承重。贴着墙脚收分，免得整块浅色矿料穿出凹口。
      if(s.elevation.y<=0)for(const [i,a] of s.outline.entries()){
        const b=s.outline[(i+1)%s.outline.length],dx=b.x-a.x,dz=b.z-a.z
        const length=Math.hypot(dx,dz)
        if(length<2.1)continue
        g.at((a.x+b.x)*.5,depth,(a.z+b.z)*.5,()=>{
          const h=1.4+.49*Math.cos(.73*a.x+a.z)
          g.b('fault',0,(h-1)*.5,0,length+.31,h+1,1.21)
          g.b('bedding',0,h-.17,0,length+.15,.34,1.44)
          if(length>4)g.b('seep',length*.26,h*.42,0,1.68,h+.63,1.84,.08,.23,.12)
        },Math.atan2(-dz,dx))
      }
    }else if(!river){
      // 岩脚低于最低街台，接缝与台阶留出净空。
      const r=Math.sin(x*3+z)
      const rockId=snow?'nature.rockSet.moraine.l':r>0?'nature.rockSet.boulder.l':'nature.rockSet.basaltColumns.l'
      foundry(g,rockId,x,depth-6,z,w+7,7.98+r*.36,h+8,r*.18)
      if(w+h>20){
        foundry(g,'nature.rockSet.rubble.l',x+w*.27,depth-3,z-h*.23,w*.83+6,5.35,h+3,-.22)
      }
    }
    for(const [i,p] of s.outline.entries()){
      const q=s.outline[(i+1)%s.outline.length]
      const edge=s.edge[i]
      if(edge.kind!=='retain'||Math.hypot(q.x-p.x,q.z-p.z)<5.5)continue
      const angle=Math.atan2(q.z-p.z,p.x-q.x),dx=Math.sin(angle),dz=Math.cos(angle)
      const y=s.elevation.y-edge.drop
      g.at((p.x+q.x)/2+dx*.25,y,(p.z+q.z)/2+dz*.25,()=>{
        g.c('oreSeam',0,.66,0,.54,.93,1.61,6)
        g.b('stratum',0,1.45,-.2,1.52,.25,1.24)
        if(g.lod)g.b('oxide',0,1.51,.43,1.54,.069,.16)
      },angle)
    }
  }
  for(const {connection:c} of roads){
    if(!c)continue
    const path=c.steps?.anchors??c.centerline
    // 隧口首拱退到缓冲段之外，桥头留给公共路灯和人物。分组仅含单架，不含桥面。
    const tunnel=c.kind==='tunnel'
    let run=0,next=tunnel?12:6.8,span=0
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],distance=Math.hypot(a.x-b.x,a.z-b.z)
      if(distance<.005){
        if(c.kind==='lift'&&Math.abs(a.y-b.y)>4){
          transferLanding(g,c,a,b,path[i-2],path[i+1])
          const height=Math.min(30,Math.abs(a.y-b.y))
          const low=b.y>a.y?a.y:a.y-height
          separate(g,'tower/'+c.id+'/'+i,'lot',part=>
            foundry(part,'arch.liftShaft.cageTower.h36',a.x,low,a.z,4.2,height+3,4.2))
        }
        continue
      }
      const yaw=Math.atan2(b.x-a.x,b.z-a.z)
      while(next<=run+distance){
        const t=(next-run)/distance,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t
        const reach=c.width*.5+.53,lit=span%2===(tunnel?0:1)
        separate(g,'crossing/'+c.id+'/'+span,'lot',part=>part.at(x,y,z,()=>{
          if(tunnel){
            part.k.add('stoneArchway',{w:c.width+2.4,h:4.7,d:1.17,remap:{stone:'mornhallCutRock'}})
            for(const s of sides)part.b('fault',reach*s,-1.9,0,1.54,3.96,1.51)
          }else{
            for(const s of sides) {
              part.b('cageSkin',reach*s,-2.4,0,.25,lit?8.9:6.85,.37)
              part.b('warning',reach*s,.68,0,.28,.32,.39)
              girder(part,[reach*s,-3,0],[0,-.33,0],.12)
            }
            girder(part,[-reach,-.29,0],[reach,-.29,0],.2)
          }
          if(lit){
            part.b('bell',reach,1.44,.39,.39,.11,1.09)
            prop(part,c.kind==='rail'?'signal':'pitLamp',reach,1.49,.78,.77)
          }
        },yaw))
        if(lit&&next<20)g.light([x+reach*Math.cos(yaw)+.78*Math.sin(yaw),y+1.81,z-reach*Math.sin(yaw)+.78*Math.cos(yaw)],
          0xffb475,.67,6.5,{kind:'lamp',drop:1.81})
        next+=tunnel?12.7:9.5
        span++
      }
      run+=distance
    }
  }
}
