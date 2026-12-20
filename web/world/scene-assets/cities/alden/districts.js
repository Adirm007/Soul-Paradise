import {studio,sides,tau,slug} from './materials.js'
import {prop} from './props.js'
import {arch} from './facades.js'
import {steam} from './landmarks.js'

const {PI,sin,cos}=Math

export const dimensions={
  cathedral_square:[96,44],
  inner_cobble:[96,52],
  bread_street:[104,44],
  manor_hill:[96,56],
  notary_lane:[100,48],
  cross_market:[96,44],
  academy_close:[96,52],
  canteen_row:[104,44],
  brick_dorms:[96,56],
  flour_works:[100,48],
  mill_ring:[96,44],
  wheat_belt:[96,52],
  rail_yard:[104,44],
  east_old_station:[96,56],
  hunters_gate:[100,48]
}

// 金黄麦田地块：铺在条田带、风车环与西门外侧花圃，顺风摆穗不占街面。
function field(k,ctx,x,z,w,d) {
  const {b,s,r,lod}=studio(k,ctx)
  b('ashlar',x,-4.1,z,w+.45,8.2,d+.45)
  b('mud',x,.07,z,w,.14,d)
  b('ashlar',x,.12,z-d/2-.18,w+.36,.24,.36)
  b('ashlar',x,.12,z+d/2+.18,w+.36,.24,.36)
  const step=lod>1?1.8:2.6
  const nx=Math.max(2,Math.floor(w/step)),nz=lod>1?4:2
  for(let j=0;j<nx;j++) {
    const u=x-w/2+(j+.5)*w/nx
    b(j%3?'harvest':'saffron',u,.48,z,w/nx-.16,.74+.08*sin(j),d-.18)
    for(let i=0;i<nz;i++) {
      const v=z-d/2+(i+.5)*d/nz,a=j*5.7+i*2.4,h=1.22+.2*cos(a)
      b(j%2?'harvest':'saffron',u,.84+.08*cos(a),v,w/nx-.28,.38,d/nz-.08,0,0,.15*sin(a))
      if(lod>1 && (i+j)%2===0) {
        r('harvest',[u,.84,v],[u+.12,h,v+.1],.035)
        s('saffron',u+.12,h,v+.1,.09,.18,.09)
      }
    }
  }
}

// 石砌灌溉引水渠与低拱石桥：横贯条田带与风车环边缘。
function irrigationCanal(k,ctx,z,length,bridges=[-24,0,24]) {
  const {b,lod}=studio(k,ctx)
  b('ashlar',0,-4.1,z,length,8.2,3.6)
  b('ashlar',0,.05,z,length,.26,3.4)
  b('water',0,.14,z,length-.2,.12,2.4)
  for(const s of sides) {
    b('chalk',0,.24,z+s*1.52,length,.26,.44)
    if(lod) for(let x=-length/2+4;x<=length/2-4;x+=8)
      b('honey',x,.42,z+s*1.52,.65,.22,.52)
  }
  for(const bx of bridges) {
    b('chalk',bx,.46,z,4.8,.22,3.8)
    for(const s of sides) {
      b('honey',bx+s*2.6,.24,z,1.1,.28,3.6,0,0,-s*.24)
      b('chalk',bx,.86,z+s*1.75,4.8,.62,.24)
      for(const t of sides) b('gilt',bx+t*2.2,1.22,z+s*1.75,.32,.18,.32)
    }
  }
}

function trainLine(k,ctx,x,z,length,old) {
  const {b,lod}=studio(k,ctx)
  for(const t of sides) {
    b(old?'oldRail':'ironwork',x,.07,z+t*.88,length,.14,.1)
    b(old?'oldRail':'iron',x,.14,z+t*.88,length,.046,.19)
  }
  for(let i=0;i<length;i+=lod?1.2:2.4) {
    const u=x-length/2+.5+i
    b('ink',u,.036,z,.28,.076,2.52,0,old?.07*sin(i):0)
    if(old && lod>1 && i%2.4<1.2) b('olive',u,.18,z+.55*sin(i),.14,.48,.15,0,0,.38*cos(i))
  }
}

// 跨街彩旗与节庆吊幔：高悬于 5.8–6.6 米净空上方，不挡人行与镜头。
function bunting(k,ctx,xs,halfSpan,y=6.2) {
  const {b,c,r,lod}=studio(k,ctx)
  const palette=['wine','saffron','olive','berry','linen']
  for(let idx=0;idx<xs.length;idx++) {
    const x=xs[idx]
    for(const s of sides) {
      c('ink',x,y/2,s*halfSpan,.09,.14,y,6)
      b('gilt',x,y+.12,s*halfSpan,.24,.22,.24)
    }
    const segs=lod>1?10:6
    for(let i=0;i<segs;i++) {
      const t0=i/segs,t1=(i+1)/segs
      const z0=-halfSpan+t0*2*halfSpan,z1=-halfSpan+t1*2*halfSpan
      const y0=y-.72*sin(PI*t0),y1=y-.72*sin(PI*t1)
      r('ink',[x,y0,z0],[x,y1,z1],.028)
      const zm=(z0+z1)/2,ym=(y0+y1)/2-.34
      b(palette[(i+idx)%palette.length],x,ym,zm,.07,.58,Math.abs(z1-z0)*.72,0,0,.08*sin(i))
    }
  }
}

// 鲜花推车与面包摊车：装点大教堂广场、集市与面包街。
function marketCart(k,ctx,x,z,yaw,kind='flower') {
  const {b,c,o,s,at,lod}=studio(k,ctx)
  at(x,0,z,()=>{
    b('oak',0,.72,0,2.6,.56,1.34)
    for(const u of sides) {
      o('ink',u*.78,.48,.74,.44,.07)
      o('ink',u*.78,.48,-.74,.44,.07)
      c('oak',u*1.12,1.62,0,.06,.08,1.8,6)
    }
    b(kind==='flower'?'olive':'berry',0,2.52,0,2.9,.1,1.65,.15)
    b('linen',0,2.54,-.1,2.9,.11,.55,.15)
    if(kind==='flower') {
      for(let i=-2;i<=2;i++) {
        s('olive',i*.46,1.12,.14,.32,.26,.34)
        s(i%2?'berry':'saffron',i*.46,1.32,.14,.18,.16,.18)
      }
    } else {
      prop(k,ctx,'loaves',-.55,1.02,0,.64)
      prop(k,ctx,'gateau',.55,1.02,0,.62)
    }
    if(lod) b('oak',-1.6,.74,0,.85,.09,.09,0,0,.12)
  },yaw)
  k.contact(x,0,z,3.2,1.9)
}

function bench(k,ctx,x,z,yaw=0) {
  const {b,at}=studio(k,ctx)
  at(x,0,z,()=>{
    b('oak',0,.48,0,2.2,.11,.58)
    b('oak',0,.86,-.24,2.2,.36,.09,-.16)
    for(const u of sides) b('ironwork',u*.88,.44,0,.12,.88,.54)
  },yaw)
  k.contact(x,0,z,2.5,.9)
}

function booth(k,ctx,x,z,sign,goods) {
  const {b,c,r,s,at,lod}=studio(k,ctx)
  at(x,0,z,()=>{
    for(const u of sides) {
      c('oak',1.82*u,1.4,0,.085,.12,2.8,8)
      r('ink',[u*1.82,1.82,0],[u*1.82,2.58,.88],.065)
    }
    b('oak',0,.52,0,3.5,1.04,1.42)
    for(let i=0;i<7;i++) {
      const mat=i%2?'linen':sign
      b(mat,i*.54-1.62,2.8,0,.54,.1,2.2,.22)
      s(mat,i*.54-1.62,2.48,1.06,.24,.18,.07)
    }
    for(let j=0;j<goods.length;j++) prop(k,ctx,goods[j],(j-(goods.length-1)/2)*1.12,1.05,.1,.62)
    if(lod) for(let j=0;j<3;j++) b('ink',j*1.6-1.6,.5,.72,.12,.98,.12)
  },z<0?0:PI)
  k.contact(x,0,z,4.2,2.1)
}

function shadeTree(k,ctx,x,z) {
  const {c,s,lod}=studio(k,ctx)
  c('ashlar',x,.34,z,1.12,.92,.68,8)
  c('ink',x,1.72,z,.2,.32,3.44,8)
  const n=lod>1?5:3
  for(let j=0;j<n;j++)
    s(j%2?'olive':'leaf',x+.74*sin(j*1.57),3.88+.72*sin(j*2),z+.66*cos(j*1.57),1.42,1.46,1.42)
  k.contact(x,0,z,3,3)
}

function coalBin(k,ctx,x,z) {
  const {b,s}=studio(k,ctx)
  b('oak',x,.52,z,2.8,1.04,1.6)
  b('ironwork',x,.92,z,2.86,.1,1.66)
  for(let i=-1;i<=1;i++) s('soot',x+i*.68,1.06,z,.52,.38,.52)
  k.contact(x,0,z,3.1,1.9)
}

function signalGantry(k,ctx,x,halfSpan,rusty) {
  const {b,c,s,r}=studio(k,ctx)
  const mat=rusty?'oldRail':'ironwork'
  for(const u of sides) {
    c(mat,x,3.2,u*halfSpan,.16,.24,6.4,6)
    r(mat,[x,4.6,u*halfSpan],[x,6.2,u*(halfSpan-2.2)],.08)
  }
  b(mat,x,6.25,0,.38,.42,halfSpan*2+.4)
  for(const u of sides) {
    b('berry',x+.24,6.45,u*2.8,.12,.45,1.4,0,0,.18)
    s(rusty?'oldRail':'sun',x+.28,6.1,u*1.8,.22)
  }
}

export function build(k,ctx) {
  const id=slug(ctx).slice(2)
  const [width,depth]=dimensions[id]
  const fullW=ctx.width??width,fullD=ctx.depth??depth
  const w=fullW/2,d=fullD/2
  const frontZ=fullD>=52?9:8
  const curb=frontZ-2.3
  const {b,c,o,r,s,light,lod}=studio(k,ctx)
  const item=(name,x,z,q=1,y=0)=>prop(k,ctx,name,x,y,z,q)

  // 基础地基与分区分异铺装（不再所有街区套用同一对平行路缘）。
  const ceremonial=['cathedral_square','manor_hill','academy_close'].includes(id)
  const market=['cross_market','bread_street','canteen_row','inner_cobble'].includes(id)
  const rural=['wheat_belt','mill_ring'].includes(id)
  const industrial=['rail_yard','east_old_station','flour_works'].includes(id)

  b('ashlar',0,-1.25,0,2*w,2.42,2*d)
  if(ceremonial) {
    b('chalk',0,-.028,0,2*w,.056,2*d)
    b('honey',0,-.008,0,2*w,.028,8.6)
    b('honey',0,-.006,0,8,.03,2*d)
    for(const u of sides) {
      b('chalk',0,.016,u*4.6,2*w,.042,.42)
      b('gilt',0,.022,u*4.95,2*w,.026,.12)
      b('chalk',u*4.3,.016,0,.38,.042,2*d)
    }
    if(lod) for(let x=-w+4;x<=w-4;x+=6) if(Math.abs(x)>7)
      b('chalk',x,.008,0,1.4,.024,1.4,0,PI/4)
  } else if(market) {
    b('stone',0,-.028,0,2*w,.056,2*d)
    b('honey',0,-.009,0,2*w,.028,7.8)
    b('russet',0,.008,0,2*w,.022,.72)
    b('ashlar',0,-.007,0,6.4,.03,2*d)
    for(const u of sides) {
      b('honey',0,.015,u*4.2,2*w,.04,.38)
      b('wetCobble',0,.012,u*4.6,2*w,.03,.28)
    }
    if(lod) for(let x=-w+3;x<=w-3;x+=2.6) if(Math.abs(x)>3.8)
      b((Math.round(x)%3)?'stone':'ashlar',x,.004,((Math.round(x)%2)*2-1)*2.1,2.2,.02,1.6)
  } else if(rural) {
    b('honey',0,-.028,0,2*w,.056,2*d)
    b('mud',0,-.01,0,2*w,.024,6.8)
    b('stone',0,-.008,0,5.6,.028,2*d)
    for(const u of sides) {
      for(let x=-w+2;x<=w-2;x+=4.2) if(Math.abs(x)>3.5)
        b('ashlar',x,.03,u*3.75,3.6,.08,.44)
    }
  } else if(industrial) {
    b('granite',0,-.028,0,2*w,.056,2*d)
    b('sootTile',0,-.009,0,2*w,.028,8.2)
    b('ashlar',0,-.007,0,6.2,.03,2*d)
    for(const u of sides) b('ironwork',0,.015,u*4.3,2*w,.036,.24)
  } else {
    b('ashlar',0,-.028,0,2*w,.056,2*d)
    b('granite',0,-.009,0,2*w,.028,7.4)
    b('stone',0,-.007,0,6,.03,2*d)
    for(const u of sides) {
      b('honey',0,.014,u*4,2*w,.04,.34)
      b('wetCobble',0,.014,u*4.36,2*w,.034,.26)
    }
  }

  // 街灯沿人行道排布于巷肩（避开门牌槽 ±14 / ±34 及 ±24 / ±44 摊位树池），照亮 16 米主街。
  const lampZ=frontZ-1.8
  for(const u of sides) {
    for(const x of [-39,-20,-6,6,20,39]) {
      const z=u*lampZ
      b('ashlar',x,.24,z,.76,.48,.76)
      c('ironwork',x,1.52,z,.085,.18,2.14,8)
      item('lantern',x,z,.78,2.52)
      if(lod) {
        s('gilt',x,2.48,z,.19)
        k.contact(x,0,z,1.25,1.25)
      }
    }
  }

  const designs={
    cathedral_square() {
      // 标志性金色放射日轮拼花（r = 7.8m）+ 环绕花瓣石镶边
      c('chalk',0,.012,0,7.95,8.05,.04,24)
      for(const rad of [2.4,2.85,5.15,5.48,7.8]) o('gilt',0,.048,0,rad,.052,PI/2)
      s('gilt',0,.06,0,.78,.14,.78)
      for(let j=0;j<24;j++) {
        const a=j*tau/24
        b(j%2?'chalk':'bronze',4.02*cos(a),.036,4.02*sin(a),2.35,.048,j%2?.18:.42,0,-a)
        if(lod && j%2===0) b('gilt',6.62*cos(a),.038,6.62*sin(a),1.9,.044,.22,0,-a)
      }
      // 白石列柱转角石座 + 金穗雕饰
      for(const x of [-24,24]) for(const u of sides) {
        const z=u*(curb+.2)
        b('ashlar',x,.28,z,1.9,.56,1.9)
        c('chalk',x,2.32,z,.4,.58,3.6,12)
        c('gilt',x,4.24,z,.78,.62,.32,12)
        item('sheaf',x,z,1.08,4.42)
      }
      // 市场鲜花车与观礼长椅
      marketCart(k,ctx,-44,curb-.2,PI*.08,'flower')
      marketCart(k,ctx,44,-curb+.2,PI*1.08,'flower')
      for(const x of [-30,30]) bench(k,ctx,x,-curb-.1,0)
      shadeTree(k,ctx,-44,-curb-.1)
      shadeTree(k,ctx,44,curb+.1)
    },
    inner_cobble() {
      bunting(k,ctx,[-28,-10,10,28],frontZ-.55,6.1)
      for(const u of sides) {
        shadeTree(k,ctx,u*44,curb-.2)
        shadeTree(k,ctx,u*24,-curb+.2)
        booth(k,ctx,u*24,curb,'olive',['coffee','gateau','coffee'])
        // 露天咖啡雅座（避开店门与灯柱，置于东西端）
        for(let j=0;j<2;j++) {
          const x=u*(42+j*2.8)
          k.add('table',{x,z:-curb+.2,tier:3})
          item('coffee',x,-curb+.2,.58,.82)
          k.add('chair',{x,z:-curb+1.15,yaw:PI,tier:3})
        }
        item('bounty',u*8.5,curb+.2,.95)
      }
    },
    bread_street() {
      bunting(k,ctx,[-28,-10,10,28],frontZ-.55,6.2)
      for(const u of sides) {
        booth(k,ctx,u*24,-curb,'berry',['loaves','gateau','loaves'])
        booth(k,ctx,u*44,curb,'olive',['flourBag','grinder','loaves'])
        marketCart(k,ctx,u*24,curb-.2,u>0?PI:0,'bread')
        item('sheaf',u*8.5,-curb,1.05)
        bench(k,ctx,u*44,-curb,0)
      }
    },
    manor_hill() {
      for(const u of sides) {
        for(const v of sides) {
          shadeTree(k,ctx,u*24,v*curb)
          shadeTree(k,ctx,u*44,v*curb)
          // 庄园白石栏杆与花盆柱座
          b('chalk',u*9.2,.42,v*(curb+.2),4.2,.18,.44)
          b('chalk',u*9.2,.96,v*(curb+.2),4.2,.14,.38)
          for(let i=-2;i<=2;i++) c('ashlar',u*(9.2+i*.82),.68,v*(curb+.2),.08,.11,.56,6)
          c('chalk',u*6.8,.78,v*(curb+.2),.54,.78,1.56,8)
          item('herbs',u*6.8,v*(curb+.2),1.15,1.56)
        }
        bench(k,ctx,u*34,curb-.3,PI)
      }
    },
    notary_lane() {
      for(const u of sides) {
        for(const v of sides) {
          c('ashlar',u*7.4,.75,v*(curb+.1),.52,.72,1.5,8)
          item('scale',u*7.4,v*(curb+.1),1.05,1.5)
        }
        booth(k,ctx,u*24,-curb,'plum',['deed','seal','quill'])
        item('bounty',u*24,curb+.1,1.15)
        shadeTree(k,ctx,u*44,-curb)
        bench(k,ctx,u*44,curb,PI)
      }
    },
    cross_market() {
      bunting(k,ctx,[-28,-10,10,28],frontZ-.55,6.3)
      for(const u of sides) {
        booth(k,ctx,u*24,-curb,'berry',['loaves','syrup','tap'])
        booth(k,ctx,u*24,curb,'olive',['lantern','cards','hat'])
        marketCart(k,ctx,u*44,-curb+.2,u>0?PI:0,'flower')
        marketCart(k,ctx,u*44,curb-.2,u>0?0:PI,'bread')
        item('bounty',u*8.5,curb+.1,1.1)
        item('drawDrum',u*8.5,-curb-.1,1.12)
        bench(k,ctx,u*29.5,curb-.2,PI)
      }
    },
    academy_close() {
      for(const u of sides) {
        shadeTree(k,ctx,u*24,-curb)
        shadeTree(k,ctx,u*44,curb)
        c('chalk',u*8,.72,-curb,.62,.84,1.44,12)
        item('starGlobe',u*8,-curb,1.25,1.44)
        bench(k,ctx,u*8,curb,PI)
        // 白石回廊拱列（位于巷口与广场端头）
        for(const ax of [24,42]) {
          for(const t of sides) c('chalk',u*(ax+t*1.85),2,curb,.24,.34,4,8)
          arch(k,ctx,u*ax,3.92,curb,1.85,'honey',.38)
        }
      }
    },
    canteen_row() {
      bunting(k,ctx,[-28,-10,10,28],frontZ-.55,6.1)
      for(const u of sides) {
        // 施粥大铜锅与露天分食长桌
        for(const tx of [24,44]) {
          b('oak',u*tx,.82,curb,4.4,.18,1.28)
          for(const v of sides) b('ink',u*tx+v*1.8,.38,curb,.26,.76,1.14)
          for(let j=-1;j<=1;j++) item(j?'loaves':'porridge',u*tx+j*1.2,curb,.58,.92)
          item('cauldron',u*tx,-curb,1.34)
        }
        item('slateBoard',u*8.5,-curb+.1,.95)
        bench(k,ctx,u*8.5,curb,PI)
      }
    },
    brick_dorms() {
      for(const u of sides) {
        // 跨街高悬晾衣绳与彩色衣物（净高 5.4m 以上）
        for(const lx of [24,44]) {
          for(const v of sides) c('oak',u*lx,3.1,v*(curb+.5),.1,.16,6.2,6)
          r('ink',[u*lx,5.9,-curb-.5],[u*lx,5.9,curb+.5],.034)
          for(let j=-3;j<=3;j++)
            b((j+3)%3?'linen':j%2?'wine':'olive',u*lx,5.12+.12*cos(j),j*1.55,.12,1.38,1.18,0,.1*sin(j))
        }
        item('wash',u*24,curb,.96)
        item('roll',u*26.2,curb,.92)
        shadeTree(k,ctx,u*44,-curb)
        bench(k,ctx,u*8.5,curb,PI)
        bench(k,ctx,u*8.5,-curb,0)
      }
    },
    flour_works() {
      for(const u of sides) {
        // 跨街铜制蒸汽管桥（y = 5.8m，两侧立铁柱）
        for(const px of [24,44]) {
          for(const v of sides) {
            r('copper',[u*px,.1,v*(curb+.5)],[u*px,5.8,v*(curb+.5)],.24)
            c('ironwork',u*px,.4,v*(curb+.5),.44,.52,.8,8)
          }
          r('copper',[u*px,5.8,-curb-.5],[u*px,5.8,curb+.5],.24)
        }
        k.add('boiler',{x:u*44,z:curb,scale:1.25})
        for(let j=0;j<3;j++) item(j%2?'millstone':'flourBag',u*(22+j*1.6),-curb,.95)
        bench(k,ctx,u*8.5,curb,PI)
      }
      steam(k,ctx,'flourMain',[44,3.6,curb])
    },
    mill_ring() {
      // 外缘金色麦田带 + 北侧石砌引风灌溉渠与拱桥
      for(const x of [-34,-14,14,34]) {
        field(k,ctx,x,d+3.5,17,7.5)
        field(k,ctx,x,-d-5.5,17,7.5)
      }
      irrigationCanal(k,ctx,-d-.4,fullW,[-24,0,24])
      for(const u of sides) {
        item('millstone',u*24,curb,1.75)
        item('sheaf',u*26.5,curb,1.32)
        item('sheaf',u*44,-curb,1.4)
        marketCart(k,ctx,u*44,curb-.2,u>0?PI:0,'bread')
        shadeTree(k,ctx,u*24,-curb)
      }
    },
    wheat_belt() {
      // 广阔金色条田环抱南北外缘（|z| = 23..30）与东西外沿 + 灌溉水渠与低拱石桥
      for(const v of sides) {
        for(const x of [-34,-14,14,34]) field(k,ctx,x,v*(d+3.2),17.5,8.5)
      }
      irrigationCanal(k,ctx,d-1.2,fullW,[-24,0,24])
      irrigationCanal(k,ctx,-d+1.2,fullW,[-24,0,24])
      for(const u of sides) {
        item('sheaf',u*8.5,curb,1.38)
        b('ashlar',u*8.5,.9,-curb,1.2,1.8,1.2)
        item('scale',u*8.5,-curb,.72,1.8)
        item('sheaf',u*24,-curb,1.36)
        item('flourBag',u*24,curb,1.05)
        marketCart(k,ctx,u*44,-curb+.2,u>0?PI:0,'flower')
        shadeTree(k,ctx,u*44,curb)
      }
    },
    rail_yard() {
      for(const u of sides) trainLine(k,ctx,0,u*4.2,fullW,false)
      signalGantry(k,ctx,-24,curb+.6,false)
      signalGantry(k,ctx,24,curb+.6,false)
      for(const u of sides) {
        // 货运装卸月台与煤仓
        b('ashlar',u*45,.32,curb,7.2,.64,2.4)
        b('oak',u*45,.66,curb,7.4,.08,2.5)
        k.add('crates',{x:u*43.5,y:.7,z:curb,scale:.85,seed:19+u})
        coalBin(k,ctx,u*44,-curb)
        item('stationClock',u*8.5,curb,.92)
        item('signal',u*24,-curb,1.15)
        bench(k,ctx,u*8.5,-curb,0)
      }
    },
    east_old_station() {
      const dark=ctx.boundary!==null && !ctx.tags?.includes('east_homes')
      if(dark) b('sootTile',w/2,.032,0,w,.03,2*d)
      trainLine(k,ctx,0,-4.2,fullW,true)
      signalGantry(k,ctx,-24,curb+.6,true)
      signalGantry(k,ctx,24,curb+.6,true)
      for(const u of sides) {
        coalBin(k,ctx,-44,u*curb)
        item('railWheel',24,u*curb,.95)
        item('switchLever',8.5,u*curb,.95)
        item('signal',-24,u*curb,1.1)
        // 近郊石砌排水拱洞（置于东侧外缘，不侵入主建筑槽）
        const cz=u*(d-1.4)
        b('granite',34,1.55,cz,12.5,3.1,2.2)
        for(let i=-1;i<=1;i++) {
          const cx=34+i*3.8
          b('soot',cx,1.18,cz-u*1.12,2.9,2.35,.22)
          arch(k,ctx,cx,.94,cz-u*1.2,1.52,'ashlar',.36)
          for(let j=-2;j<=2;j++) b('oldRail',cx+j*.48,1.05,cz-u*1.32,.1,2.1,.12)
        }
      }
    },
    hunters_gate() {
      // 西门外缘金色麦田带 + 猎人兵器架与巡夜挂灯拱
      for(const v of sides) for(const x of [-34,-14,14,34]) field(k,ctx,x,v*(d+3.2),17,7.5)
      for(const u of sides) {
        item('hunterRack',-44,u*curb,1.08)
        item('bounty',-24,u*curb,1.1)
        item('hunterRack',24,u*curb,1)
        k.add('crates',{x:44,y:0,z:u*curb,scale:.9,seed:71+u})
        bench(k,ctx,8.5,u*curb,u>0?PI:0)
        // 跨街铁艺猎灯横梁
        r('ironwork',[-34,5.4,u*(curb+.5)],[-34,5.4,0],.07)
      }
      r('ironwork',[-34,5.4,-curb-.5],[-34,5.4,curb+.5],.07)
      item('lantern',-34,0,.88,4.4)
      trainLine(k,ctx,-38,0,20,true)
    }
  }
  designs[id]()
  if(ctx.localHour<6||ctx.localHour>=18) light('lane',[9,3,lampZ],0xffcb7c,.95,5.4)
}
