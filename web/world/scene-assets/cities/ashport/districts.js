import {studio,sides,tau,slug} from './materials.js'
import {prop} from './props.js'
import {swell} from './landmarks.js'
import {vapour} from './facades.js'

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

// 停泊在码头边与港池里的渔船、货驳与小舢板（静态合批，零额外 draw call）。
function harborBoat(k,ctx,x,y,z,yaw,kind='trawler') {
  const {b,c,o,r,s,at,lod}=studio(k,ctx)
  at(x,y,z,()=>{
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
    const barge=kind==='barge'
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
  },yaw)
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
    b('pitch',0,3.2,-.95,1.8,1.5,1.6)
    r('deck',[0,2.4,.4],[0,8.2,6.4],.2)
    r('hemp',[0,5.8,0],[0,8.2,6.4],.05)
    r('hemp',[0,8.2,6.4],[0,4.6,6.4],.045)
    o('brasswork',0,8.2,6.4,.32,.07,0,PI/2)
    if(lod) {
      b('deck',0,4.15,6.4,1.25,.95,1.25)
      o('rivet',0,4.65,6.4,.22,.05)
    }
  },yaw)
  k.contact(x,0,z,3.2,3.2)
}

// 石砌海堤下水踏步：从岸面 y=0 逐级探入港池水面 y=-2.0。
function seawallStairs(k,ctx,x,z,yaw,waterY=-2) {
  const {b,c,r,at}=studio(k,ctx)
  const steps=7,drop=-waterY
  at(x,0,z,()=>{
    for(let i=0;i<steps;i++) {
      const top=-(i+.5)*drop/steps,h=drop+top+.6
      b(i%2?'salt':'cliff',0,top-h/2,.35+i*.58,3.6,h,.62)
    }
    for(const u of sides) {
      b('cliff',u*1.95,-drop/2-.2,2.1,.45,drop+.7,4.2)
      c('rivet',u*1.95,.48,.4,.07,.09,.96,6)
      c('rivet',u*1.95,waterY+.58,4,.07,.09,.96,6)
      r('hemp',[u*1.95,.9,.4],[u*1.95,waterY+1,4],.045)
    }
    b('kelp',0,waterY+.18,4.1,4.3,.28,.45)
  },yaw)
}

// 港池水面、木桩、石阶、系缆柱、突堤与停泊渔船/货驳（直接紧邻南/东/西码头边缘）。
function harborWaterEdge(k,ctx,{
  w,d,south=true,east=false,west=false,waterY=-2,
  roadGapSouth=false,roadGapEast=false,roadGapWest=false,
  stairsSouth=[],jettiesSouth=[],cranes=[],boats=[],slipChannel=false
}) {
  const {b,c,r,s,lod}=studio(k,ctx)
  const seaDepth=24
  const minX=west?-w-seaDepth:-w-8
  const maxX=east?w+seaDepth:w+8

  if(south) {
    // 紧贴南岸的宽阔深水港池与白沫浪带
    b('bluewater',(minX+maxX)/2,waterY-.18,d+seaDepth/2+.08,maxX-minX,.36,seaDepth)
    b('kelp',0,waterY+.26,d+.14,2*w,.42,.24)
    if(lod) {
      for(let x=-w+4;x<=w-4;x+=7) {
        if(roadGapSouth && Math.abs(x)<5.5) continue
        b('surf',x,waterY+.03,d+1.45+.35*sin(x),5.2,.04,.48)
        b('fog',x+2.2,waterY+.03,d+4.8+.6*cos(x),3.8,.03,.32)
        if(lod>1) b('surf',x-1.4,waterY+.03,d+11.5+.9*sin(x*.4),6.4,.03,.36)
      }
    }
    // 南岸焦油木护舷梁、入水木桩列与铁系缆柱
    for(let x=-w+2;x<=w-2;x+=4.5) {
      if(roadGapSouth && Math.abs(x)<5.5) continue
      c('pitch',x,(waterY-.8)/2+.35,d+.68,.28,.34,-waterY+2.4,8)
      if(lod) b('rivet',x,.78,d+.68,.64,.14,.64)
      b('pitch',x,.08,d-.28,4.45,.28,.56)
      if(lod) b('rivet',x,.22,d-.28,.4,.08,.62)
    }
    // 岸沿系缆柱与垂挂麻绳
    let prevBollard=null
    for(let x=-w+4;x<=w-4;x+=6.5) {
      if(roadGapSouth && Math.abs(x)<5.8) {prevBollard=null;continue}
      prop(k,ctx,'bollard',x,0,d-1.35,.95)
      if(prevBollard!==null && x-prevBollard<7.5) {
        const mx=(prevBollard+x)/2
        r('hemp',[prevBollard,.86,d-1.35],[mx,.46,d-1.35],.055)
        r('hemp',[mx,.46,d-1.35],[x,.86,d-1.35],.055)
      }
      prevBollard=x
    }
    // 岸面活鱼潮水池（内凹石池槽，增强高俯角与街面近岸海港水色辨识）
    if(slipChannel) {
      for(const u of sides) {
        const cx=u*27,cw=18
        b('cliff',cx,.16,d-2.9,cw+.9,.36,2.7)
        b('bluewater',cx,.24,d-2.9,cw,.14,1.95)
        b('surf',cx,.32,d-2.5,cw-.8,.03,.24)
        for(const px of [cx-5,cx+5]) b('deck',px,.36,d-2.9,1.8,.12,2.6)
        prop(k,ctx,'buoy',cx,.3,d-2.9,.45)
      }
    }
    // 下水石阶
    for(const sx of stairsSouth) seawallStairs(k,ctx,sx,d,0,waterY)
    // 探海木突堤
    for(const jx of jettiesSouth) {
      const jlen=8.5
      b('deck',jx,-.12,d+jlen/2,3.4,.34,jlen)
      for(const u of sides) for(let j=1;j<=3;j++) {
        const jz=d+j*2.6
        c('pitch',jx+u*1.5,(waterY-.8)/2+.25,jz,.22,.28,-waterY+2.2,8)
        if(lod && j===3) prop(k,ctx,'lamp',jx+u*1.4,.95,jz,.58)
      }
      prop(k,ctx,'bollard',jx,0,d+jlen-1,.82)
    }
  }

  for(const [enabled,sign,gap] of [[east,1,roadGapEast],[west,-1,roadGapWest]]) {
    if(!enabled) continue
    const edgeX=sign*w
    b('bluewater',edgeX+sign*seaDepth/2,waterY-.18,0,seaDepth,.36,2*d+2)
    b('kelp',edgeX+sign*.14,waterY+.26,0,.24,.42,2*d)
    for(let z=-d+3;z<=d-3;z+=4.8) {
      if(gap && Math.abs(z)<5.5) continue
      c('pitch',edgeX+sign*.68,(waterY-.8)/2+.35,z,.28,.34,-waterY+2.4,8)
      b('pitch',edgeX-sign*.28,.08,z,.56,.28,4.7)
      if(lod) {
        b('surf',edgeX+sign*(1.6+.35*sin(z)),waterY+.03,z,.48,.04,4.4)
        b('fog',edgeX+sign*(5.2+.6*cos(z)),waterY+.03,z+1.5,.34,.03,3.6)
      }
    }
    let prevZ=null
    for(let z=-d+5;z<=d-5;z+=7) {
      if(gap && Math.abs(z)<5.8) {prevZ=null;continue}
      prop(k,ctx,'bollard',edgeX-sign*1.35,0,z,.92)
      if(prevZ!==null && z-prevZ<8) {
        const mz=(prevZ+z)/2
        r('hemp',[edgeX-sign*1.35,.86,prevZ],[edgeX-sign*1.35,.46,mz],.055)
        r('hemp',[edgeX-sign*1.35,.46,mz],[edgeX-sign*1.35,.86,z],.055)
      }
      prevZ=z
    }
    seawallStairs(k,ctx,edgeX,d-11,sign>0?PI/2:-PI/2,waterY)
  }

  // 码头吊货机与停泊船只
  for(const [cx,cz,cyaw] of cranes) harborCrane(k,ctx,cx,cz,cyaw)
  for(const [bx,bz,byaw,bkind] of boats) {
    harborBoat(k,ctx,bx,waterY+.28,bz,byaw,bkind)
    // 系船缆绳牵回最近码头边
    if(lod && south && bz>d) {
      const tx=Math.max(-w+3,Math.min(w-3,bx))
      if(!roadGapSouth || Math.abs(tx)>5.5) r('hemp',[tx,.82,d-1.35],[bx,waterY+1.9,bz-1.6],.042)
    }
  }
}

function estuary(k,ctx,w,d) {
  const {b,c,r,s,light,lod}=studio(k,ctx)
  const airing=ctx.localHour!=null?ctx.localHour>=6&&ctx.localHour<18:!['cityNight','night'].includes(ctx.timeOfDay)
  // 桥体单独登记，街区托起东西两座实心石岸（|x| = 16..w），保证 ±26 与 ±42 建筑全部稳坐岸台。
  swell(k,ctx,'estuary',0,-7.64,0,32,2*d+28)
  for(const u of sides) {
    const bankW=w-16,cx=u*(w+16)/2,m=u>0?'night':'salt'
    b(m,cx,-4.81,0,bankW,9.54,2*d)
    b(u>0?'tar':'stone',cx,-.041,0,bankW,.082,2*d)
    b(u>0?'night':'cliff',cx,-.063,0,bankW,.14,6.4)
    // 河口南侧延伸水面与木桩（西侧明海，东侧永夜黑水）
    b('bluewater',cx,-7.64,d+11,bankW,.36,22)
    if(lod) for(let x=19;x<w-2;x+=6) {
      c('pitch',u*x,-3.4,d+.7,.28,.36,8.8,8)
      if(u<0) b('surf',u*x,-7.42,d+2.2,4.4,.04,.46)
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
          c('deck',lx,2.6,v*5.8,.11,.13,5.2,8)
          prop(k,ctx,'lamp',lx,4.2,v*5.8,.78)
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
  harborBoat(k,ctx,-32,-7.35,d+6,.15,'skiff')
  if(lod) for(let i=0;i<9;i++) s('fog',8+sin(i)*4,-5+i*.16,-16+i*4,6,.73,.82)
}

function wetMarket(k,ctx,x,z,good,tent) {
  const {b,r,s,lod}=studio(k,ctx)
  b('pitch',x,.44,z,4.2,.87,1.48)
  for(const u of sides) {
    b('deck',x+u*2.05,1.62,z,.12,3.24,.14)
    r('hemp',[x+u*2.05,3.2,z],[x+u*2.6,.16,z-.65],.045)
  }
  for(let j=0;j<7;j++) {
    const m=j%3?tent:'sail',dx=x-1.8+j*.6
    b(m,dx,3.12,z,.61,.085,2.35,.22)
    s(m,dx,2.74,z+1.1,.28,.22,.06)
  }
  for(let j=0;j<3;j++) prop(k,ctx,good[j],x+(j-1)*1.32,.9,z,.68)
  if(lod) for(const u of sides) prop(k,ctx,'lamp',x+u*2.04,1.92,z+.12,.56)
  k.contact(x,0,z,5.1,2.2)
}

// 陡峭海蚀崖面与湿石海景栏杆（崖顶灯塔、崖阶、海商坡、教区坡）。
function headland(k,ctx,x0,z,depthDir,h,count=9,step=4.2) {
  const {c,b,lod}=studio(k,ctx)
  for(let i=0;i<count;i++) {
    const px=x0+i*step,ch=h*(.88+.18*sin(i*2.37))
    c(i%3?'cliff':'night',px,-ch/2-.22,z,2.4,3.6,ch,6)
    if(lod) b('kelp',px,-.64,z+depthDir*1.8,3.2,.32,.8,0,.28*sin(i))
  }
}

function cliffRim(k,ctx,{w,d,north=false,south=false,east=false,west=false,gapSouth=false,gapEast=false,gapWest=false,drop=22}) {
  const {b,c,r}=studio(k,ctx)
  // 俯瞰深邃黑海面
  b('bluewater',0,-11.2,south?d+18:-d-18,2*w+48,.4,34)
  if(north) {
    headland(k,ctx,-w+2,-d-4.5,1,drop,Math.ceil(w/2.2),4.4)
    for(let x=-w+4;x<=w-4;x+=5) {
      b('salt',x,.32,-d+.4,4.9,.64,.55)
      c('rivet',x,.86,-d+.4,.06,.08,.75,6)
    }
    r('rivet',[-w+2,1.18,-d+.4],[w-2,1.18,-d+.4],.05)
  }
  if(south) {
    for(const u of sides) headland(k,ctx,u<0?-w+2:7,d+4.5,-1,drop,Math.ceil((w-8)/4.4),4.4)
    for(let x=-w+4;x<=w-4;x+=5) {
      if(gapSouth && Math.abs(x)<5.5) continue
      b('salt',x,.32,d-.4,4.9,.64,.55)
      c('rivet',x,.86,d-.4,.06,.08,.75,6)
    }
    for(const u of sides) {
      const a=gapSouth?u*6:0,e=u*(w-2)
      r('rivet',[a,1.18,d-.4],[e,1.18,d-.4],.05)
    }
  }
  for(const [enabled,sign,gap] of [[east,1,gapEast],[west,-1,gapWest]]) {
    if(!enabled) continue
    for(let z=-d+4;z<=d-4;z+=5) {
      if(gap && Math.abs(z)<5.5) continue
      c('cliff',sign*(w+4.2),-drop/2-.2,z,2.5,3.7,drop,6)
      b('salt',sign*(w-.4),.32,z,.55,.64,4.9)
      c('rivet',sign*(w-.4),.86,z,.06,.08,.75,6)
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
  const {b,c,r,s,light,lod}=studio(k,ctx)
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
    b('cliff',x,-2.68,z,sx,5.15,sz)
    b(wharf?'deck':'wetCobble',x,-.077,z,sx,.154,sz)
  }
  if(!excavate) pave(0,0,w*2,d*2)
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
  b('salt',0,-.062,0,6.6,.138,2*d)
  for(const u of sides) {
    b('cliff',0,.01,u*3.65,2*w,.036,.52)
    // 码头铁灯柱立于巷肩（±6, ±20, ±39），避开门牌 ±14 / ±34 与 ±24 / ±44 摊位
    const lampZ=frontZ-1.8
    for(const x of [-39,-20,-6,6,20,39]) {
      const z=u*lampZ
      c('rivet',x,1.56,z,.078,.17,3.12,8)
      r('jade',[x,3.1,z],[x+.56,3.38,z],.066)
      item('lamp',x+.56,z,.74,2.38)
      if(lod) k.contact(x,0,z,1.25,1.25)
    }
  }
  if(lod) for(let x=-w+.8;x<w;x+=1.8) {
    b(wharf?'pitch':'salt',x,.008,0,wharf?.09:.24,.026,6.8)
    if(wharf && lod>1) for(const u of sides) b('rivet',x,.028,u*3.25,.16,.034,.2)
  }

  const scenes={
    bridge_west() {
      // 桥西头入口区：南侧与东侧直接临海港池、木栈桩、下水石阶、吊货机、渔船与货驳！
      harborWaterEdge(k,ctx,{
        w,d,south:true,east:true,waterY:-2,
        roadGapSouth:true,roadGapEast:true,slipChannel:true,
        stairsSouth:[-12,12],
        jettiesSouth:[-37,37],
        cranes:[[-31,d-2.5,0],[30,d-2.5,0],[w-2.6,-15,PI/2]],
        boats:[
          [-24,d+6.2,.08,'trawler'],
          [24,d+6.8,-.06,'barge'],
          [w+6.2,15,PI/2-.06,'trawler'],
          [w+5.4,-16,PI/2+.1,'skiff']
        ]
      })
      poles([-28,-10,10,28],frontZ-.55,5.9)
      for(const u of sides) {
        wetMarket(k,ctx,u*24,curb,['chowder','kettle','fish'],'sail')
        wetMarket(k,ctx,u*44,-curb,['crab','fish','salt'],'indigo')
        item('quilt',u*24,-curb,1.28)
        item('coil',u*8.5,curb,1.15)
        item('cask',u*44,curb,1.05)
      }
      vapour(k,ctx,[24,1.88,curb])
    },
    lighthouse_cliff() {
      cliffRim(k,ctx,{w,d,north:true,south:true,west:true,gapSouth:true,drop:28})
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
      cliffRim(k,ctx,{w,d,north:true,south:true,gapSouth:true,drop:18})
      // 湿石盘旋崖阶下行至港口中层
      for(const u of sides) {
        for(let j=0;j<10;j++) {
          const x=u*(15+j*2)
          b('salt',x,-.35-j*.38,d+2.2,2.05,.72,3.6)
          if(j%2===0) c('rivet',x,.34-j*.38,d+.6,.05,.06,.92,6)
        }
        r('hemp',[u*15,.82,d+.6],[u*33,-2.9,d+.6],.075)
        item('coil',u*24,curb,1.15)
        item('kettle',u*24,-curb,1.05)
        item('buoyRack',u*44,curb,1.05)
      }
    },
    customs_row() {
      harborWaterEdge(k,ctx,{
        w,d,south:true,waterY:-2.2,roadGapSouth:true,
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
      cliffRim(k,ctx,{w,d,south:true,west:true,gapSouth:true,drop:16})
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
        w,d,south:true,waterY:-2,roadGapSouth:true,
        stairsSouth:[-34,34],
        cranes:[[-36,d-2.6,0],[36,d-2.6,0]],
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
        w,d,south:true,west:true,waterY:-2,roadGapSouth:true,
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
        k.add('boiler',{x:u*44,z:-curb,scale:1.12})
      }
      vapour(k,ctx,[44,3.1,-curb])
    },
    fish_market() {
      harborWaterEdge(k,ctx,{
        w,d,south:true,waterY:-2,roadGapSouth:true,
        stairsSouth:[-12,12],jettiesSouth:[-34,34],
        cranes:[[-24,d-1.4,0],[45,d-1.8,0]],
        boats:[[-22,d+6,.1,'trawler'],[22,d+6.4,-.09,'trawler'],[41,d+6.2,.04,'skiff']]
      })
      for(const u of sides) {
        wetMarket(k,ctx,u*24,-curb,['crab','fish','salt'],'signal')
        wetMarket(k,ctx,u*44,-curb,['pearl','conch','fish'],'indigo')
        wetMarket(k,ctx,u*24,curb,['kettle','chowder','rum'],'jade')
        item('buoyRack',u*44,curb,1.25)
        item('net',u*8.5,curb,1.45)
      }
    },
    sailors_row() {
      harborWaterEdge(k,ctx,{
        w,d,south:true,east:true,waterY:-2,roadGapSouth:true,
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
        w,d,south:true,east:true,waterY:-2,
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
        w,d,south:true,east:true,west:true,waterY:-2,
        roadGapEast:true,roadGapWest:true,
        stairsSouth:[0,-28],
        boats:[[-18,d+6.5,.12,'skiff'],[24,d+7.2,-.08,'trawler']]
      })
      swell(k,ctx,'seaSouth',0,-2,d+14,w*2+20,16)
      for(const u of sides) {
        for(let j=0;j<7;j++) {
          const z=-d+4+j*7.6
          if(Math.abs(z)<5) continue
          c('cliff',u*(w+1.4),-1.6,z,1.7,2.5,4.4,6)
          item(j%2?'buoy':'bollard',u*(w-1.4),z,1.25)
          if(lod) s('surf',u*(w+2.8),-1.86,z,1.8,.3,2.3)
        }
        item('anchor',u*24,curb,1.2)
        item('buoy',u*44,-curb,1.25)
      }
    },
    bilge_slums() {
      harborWaterEdge(k,ctx,{
        w,d,south:true,waterY:-2,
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
      cliffRim(k,ctx,{w,d,north:true,east:true,south:true,gapSouth:true,drop:18})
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
        w,d,south:true,west:true,waterY:-1.4,
        stairsSouth:[20],
        cranes:[[30,d-2.4,0]],
        boats:[[-24,d+5.8,.24,'barge'],[-w-5.8,12,-PI/2+.2,'skiff']]
      })
      swell(k,ctx,'shoreSouth',0,-1.35,d+13,w*2+18,14)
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
  if(ctx.localHour<6||ctx.localHour>=18) light('port',[-6.4,2.7,-5.4],0xffaa66,1.13,5.4)
}
