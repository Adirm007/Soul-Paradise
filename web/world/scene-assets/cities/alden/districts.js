import {studio,sides,tau,slug} from './materials.js'
import {prop} from './props.js'
import {arch} from './facades.js'
import {corona} from './landmarks.js'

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

// 城墙外的缓坡和果园。中央留出横穿城界的路基。
function outskirts(k,ctx,w,d) {
  const {b,model,lod}=studio(k,ctx)
  const ground=-8-Math.max(0,...(ctx.roads??[]).flatMap(road=>road.path.map(p=>-p.y)))
  b('harvest',0,ground-.6,0,2*w+320,1.2,2*d+320)
  b('ashlar',0,ground/2-1,0,2*w-1,-ground,2*d-1)
  for(const u of sides)b('mud',0,ground/2-1.5,u*(d+6.9),2*w,-ground-1.56,13.34)
  for(const side of sides)for(let i=-5;i<=5;i++) {
    if(!i)continue
    const x=i*13,z=side*(d+23+2*sin(i)),y=ground+3+cos(i)
    b('honey',x,(y+ground)/2,z,13.1,y-ground,16)
    if((i+side)%3===0) {
      b('butter',x,y+2.1,z,7.4,4.2,6)
      k.add('hipRoof',{x,y:y+4.1,z,w:8,h:2.45,d:6.6,mat:'terracotta'})
      k.add('chimney',{x:x+2,y:y+4,z,scale:[.55,.48,.55]})
    } else {
      b('harvest',x,y+.15,z,12.7,.3,15.8)
      if(lod) for(const t of sides) {
        const opt={x:x+t*4,y,z:z+t,scale:.81+.19*cos(x+t)}
        model('nature.tree.pine',opt,()=>k.add('cedar',{...opt,scale:.068}))
      }
    }
  }
}

// 南北路肩。广场北接 10 m 阅兵道，条田北接 6 m 木桥，风车环北侧止于观景台。
function approach(k,ctx,side,d,square) {
  const {b,s,model,lod}=studio(k,ctx)
  const road=ctx.roads?.find(r=>r.start?.z*side>0&&r.start.x===0)
  const half=road?road.width/2:square?5:0
  const tree=(species,x,y,z,h)=>{
    const opt={x,y,z,yaw:x+z,scale:h/8}
    model('nature.tree.'+species,opt,()=>k.add('cedar',{...opt,scale:h/100}))
  }
  if(square) {
    for(const u of sides) {
      // 入口与教堂侧扶壁之间留出空隙，绿篱从街界外的墙内生长。
      const x=u*(half+1.37)
      if(side<0) {
        const sx=u*4.53
        b('ashlar',sx,.27,-16.9,1.02,.54,8.7)
        b('mortar',sx,.55,-16.9,1.1,.12,8.8)
        for(const z of [-14,-19])tree('pine',sx,.58,z,4.3+.58*u*sin(z))
        if(lod)for(let i=0;i<8;i++)model('nature.bush.2',
          {x:sx,y:.58,z:-13.12-i*1.08,scale:.71+.14*cos(i),yaw:i},
          ()=>s('leaf',sx,.8,-13.12-i*1.08,.46,.43,.62))
      }
      b('ashlar',x,-3.75,side*(d+8.1),2.7,8.32,16.2)
      b('mortar',x,.43,side*(d+8.1),2.74,.16,16.24)
      b('honey',x,.57,side*(d+8.1),2.84,.17,16.28)
      for(const i of [0,1,2]) {
        const z=side*(d+1.12+i*6.42)
        b('ashlar',u*(half+.43),.71,z,.82,1.43,.86)
        b('honey',u*(half+.43),1.48,z,.93,.17,.98)
        tree(i===1?'pine':'oak',x,.62,z+side,5.98+.78*sin(z+x))
        if(lod)for(let j=0;j<4;j++)model('nature.bush.'+(1+(j+i)%3),
          {x:x+.22*cos(j),y:.61,z:z+side*(j*1.37-.43),scale:1.06+.22*cos(z+j),yaw:j+u},
          ()=>s('olive',x,.96,z+side*j,.78,.51,.83))
      }
    }
  } else {
    // 两侧田埂包住桥台。岩面从土坡中露出，观景台背后补柳岸。
    for(const u of sides) {
      const bankWidth=5.25-half,center=u*(half+bankWidth/2)
      b('mud',center,-4.09,side*(d+10.45),bankWidth,8,10.8)
      for(let i=0;i<5;i++) {
        // 观景台外栏到 d+8.10，前两组土坡与岩石避开整块铺装。
        const width=!road&&i<2?2.56:bankWidth,x=u*(5.25-width/2)
        const z=side*(d+6.38+i*2.22),rise=.45+.23*sin(i*2.14+u)
        s('moss',x,-.29,z,width*.5,rise+.31,i?2.11:1.32)
        const rx=x+u*width*.15
        model('nature.rock.'+(i%3?'m':'l'),
          {x:rx,y:rise-.54,z,yaw:u*i+.28,w:width*.69,h:rise+.75,d:1.86},
          ()=>s('ash',rx,rise-.21,z,width*.33,.56,.91))
        if(lod)model('nature.bush.'+(1+i%4),
          {x:x-u*width*.13,y:rise-.15,z:z+.23,scale:.94+.22*cos(z),yaw:z},
          ()=>s('leaf',x,rise,z,.81,.72,.71))
      }
      tree(u>0?'willow':'oak',center,.03,side*(d+10.26+u*1.35),u>0?5.61:4.2)
      tree('pine',center,.07,side*(d+14.44),5.6-u*.92)
    }
  }
  // 延续跨区桥的两侧轮廓到远处，中央保持通行净宽。
  for(const u of sides)for(let i=0;i<4;i++) {
    const x=u*(half+2.47+sin(i+u)),z=side*(d+19.8+6.83*i)
    s('moss',x,-4.54,z,3.16,3.49+.31*cos(x),5.14)
    tree(i%2?'pine':'oak',x,-1.52,z,7.2+1.26*cos(z))
  }
  if(road?.end) {
    const z=road.end.z+side*6
    b('ashlar',0,-4.06,z,25,8.1,12.1)
    // 路界外、远屋之前留一排参差的庭柱和冬青。
    if(square)for(const u of sides) {
      const x=u*(half+.62),end=road.end.z
      b('ashlar',x,.17,end+side*1.39,1.12,.38,2.68)
      k.add('column',{x,y:.36,z:end+side*.62,h:2.55+.26*u,r:.32,tier:3,remap:{stone:'limestone'}})
      for(let i=0;i<3;i++) {
        const bx=x+u*(i-1)*.36,bz=end+side*(1.34+i*.47)
        model('nature.bush.'+(i+1),{x:bx,y:.33,z:bz,scale:1.19+.31*sin(i*2+u),yaw:i+u},
          ()=>s('leaf',bx,.69,bz,.61,.52,.56))
      }
    }
    for(const x of [-8.5,6.3]) {
      const h=x>0?5.7:4.1
      b('butter',x,h/2-.04,z,7.3,h,6.4)
      k.add('hipRoof',{x,y:h-.08,z,w:7.8,h:2.8,d:7.1,mat:x>0?'terracotta':'slate'})
      for(const dx of [-2,0,2])k.add('glassWindow',{x:x+dx,y:h-2.4,z:z-side*3.26,
        w:1.23,h:1.73,yaw:side>0?PI:0,lights:false})
    }
    tree('oak',-.78,-.07,z+side,6.6)
  }
}

// 路面、路肩和两侧步道独立铺设，避免薄片叠铺。每排沿砖缝换石色。
function plazaPaving(k,ctx,w,d) {
  const {b}=studio(k,ctx)
  const shades=['honey','ochreStone','limestone','honey','ochreStone','oatStone','limestone']
  for(let j=0;j<4;j++) {
    const z=-3+j*2
    for(let x=-w,i=0;x<w;i++) {
      const width=Math.min(w-x,2+2*((i*5+j*2+i*j)%3))
      b(shades[(3*i+j*5+i*j)%shades.length],x+width/2,-.04,z,width,.08,2)
      x+=width
    }
  }
  for(const u of sides) {
    b('ashlar',0,-.04,u*4.29,2*w,.08,.58)
    b('bronze',0,-.023,u*4.1,2*w,.07,.066)
    b('ashlar',0,-.04,u*(d+4.58)/2,2*w,.08,d-4.58)
    for(let j=0;j<2;j++) {
      for(let x=-w,i=0;x<w;i++) {
        const width=Math.min(w-x,2+2*((i+j*2+(u+1))%3))
        const mat=['chalk','pearl','ivory','pearl','chalk'][(i*3+j+u+1)%5]
        b(mat,x+width/2,-.019,u*(5.58+2*j),width,.078,2)
        x+=width
      }
    }
    b('bronze',0,.002,u*4.7,2*w,.066,.082)
    b('ashlar',u*4.29,-.01,0,.41,.07,2*d)
    b('ochreStone',0,.002,u*(d+8.58)/2,8,.044,d-8.58)
    b('limestone',0,.014,u*6.58,8,.026,4)
  }
}

// 磨坊院石面按世界坐标采样。沿两轴交替砂岩与条石，让相距 4 m 的砖缝、
// 法线和磨损换底图。每段再拆成错缝短排，补石与排水槽都占用自己的板位。
function millPaving(k,ctx,w,d) {
  const {b}=studio(k,ctx)
  const sandstone=['honey','ochreStone','limestone','oatStone']
  const lengths=[1.7,2.3,2.9,3.1,3.7]
  let seed=173
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=list=>list[Math.floor(roll()*list.length)]
  // 细缝露出深色灰浆。石板顶面与旧庭院齐平，转向时对调尺寸。
  b('shadowStone',0,-.035,0,2*w,.03,2*d)
  function slab(mat,x0,x1,z0,z1,turn=false,top=0) {
    const gap=.018+.014*roll(),dx=x1-x0-gap,dz=z1-z0-gap
    b(mat,(x0+x1)/2,top-.028,(z0+z1)/2,turn?dz:dx,.056,turn?dx:dz,0,turn?PI/2:0)
  }
  // 两翼从渠沿和田边向街心收口。各列独立分排，残缺的板端用卵石或旧料补齐。
  for(const side of sides)for(const bank of sides) {
    for(let x=2.8,i=0;x<w;i++) {
      const span=i<2?3.7:pick([3.1,3.7,3.7])
      const end=w-x<=3.7?w:Math.min(x+span,w-1.3)
      const left=side<0?-end:x,right=side<0?-x:end
      const drain=bank<0 && i%3===1
      for(let edge=d,j=0;edge>3.4;j++) {
        const next=edge-3.4<=3.85?3.4:Math.max(4.6,edge-3.42-.41*roll())
        const warm=(i+j+(side>0?1:0))%2===0
        const low=bank<0?-edge:next,high=bank<0?-next:edge
        const gutter=drain && j===0
        const start=left+(gutter ? .34 : 0)
        if(gutter) {
          slab('paving',left,start-.12,low,high,true)
          slab('shadowStone',start-.12,start,low,high,true)
        }
        for(let z=low;z<high;) {
          let stop=Math.min(high,z+1.06+.85*roll())
          if(high-stop<.76)stop=high
          const mat=warm?pick(sandstone):'ashlar'
          const width=pick(lengths)
          if(right-start-width>.37) {
            const reverse=roll()<.5
            const joint=reverse?right-width:start+width
            slab(mat,reverse?joint:start,reverse?right:joint,z,stop)
            const patch=roll()<.46?'paving':warm?'ashlar':pick(sandstone)
            slab(patch,reverse?start:joint,reverse?joint:right,z,stop,true)
          } else slab(mat,start,right,z,stop)
          z=stop
        }
        edge=next
      }
      x=end
    }
  }
  // 砂土车道保留原标高。断续的双辙夹着少量填坑石，桥头中路仍宽 5.6 m。
  for(const s of sides) {
    const left=s<0?-w:2.8,right=s<0?-2.8:w
    for(const z of [-.86,.86]) {
      for(let x=left;x<right;) {
        const end=right-x<=3.7?right:Math.min(x+pick(lengths),right-.65)
        if(roll()<.12)slab('paving',x,end,z-.12,z+.12,false,.002)
        else k.box('mud',(x+end)/2,-.01,z,end-x,.024,.24,0,0,0,roll()<.6?0x493926:0x5b4636)
        x=end
      }
    }
    for(const [a,e] of [[-3.4,-.98],[-.74,.74],[.98,3.4]])
      b('mud',(left+right)/2,-.01,(a+e)/2,right-left,.024,e-a)
    for(let z=-d,i=0;z<d;i++) {
      let end=Math.min(d,z+pick(lengths))
      if(d-end<.75)end=d
      const mat=i%3===0?'paving':i%2?'ashlar':pick(sandstone)
      slab(mat,s<0?-2.8:0,s<0?0:2.8,z,end,true,.006)
      z=end
    }
  }
}

function field(k,ctx,x,z,w,d) {
  const {b,r,lod,model}=studio(k,ctx)
  b('honey',x,-4.2,z,w+.22,8.4,d+.2)
  b('harvest',x,.085,z,w,.17,d)
  const nx=lod===2?12:8,nz=lod===2?5:3
  const dx=w/nx,dz=d/nz
  for(let j=0;j<nx;j++) {
    for(let i=0;i<nz;i++) {
      // 以田块坐标固定错行与倒伏方向，风压低的区域连成片。
      const a=x+z*2.3+j*7.31+i*3.87+j*i*.83
      const u=x-w/2+(j+.5+.22*sin(a)+.11*cos(i*2))*dx
      const v=z-d/2+(i+.5+.24*cos(a*1.6))*dz
      const wind=sin(.89*u+.57*v)+.49*cos(.76*v-u*.27)
      const h=1.19+.23*wind+.14*cos(a)
      const opt={x:u,y:.15,z:v,w:dx*(1.43+.13*cos(a)),h,d:dz*1.41,yaw:a,
        remap:{leaf:'thatch',moss:'thatch'},tint:wind<-.45?0xe7bb75:wind>.62?0xffe7a9:0xffd98c}
      model('nature.grass.tuft.3',opt,()=>{
        for(const t of [-.32,.04,.39]) {
          r('harvest',[u+t,.19,v],[u+t+.16,h-.2,v+t],.046)
          r('saffron',[u+t+.16,h-.2,v+t],[u+t+.25,h+.09,v+t],.088)
        }
      })
    }
  }
}

function lamp(k,ctx,x,y,z,plaza=false) {
  const {b,light}=studio(k,ctx)
  b('ashlar',x,y+.095,z,.72,.19,.72)
  k.add('gasLamp',{x,y:y+.19,z,lights:false,remap:plaza?{light:'paper'}:{}})
  k.contact(x,y,z,1.05,1.05)
  light('gas.'+x+'.'+z,[x,y+2.65,z],0xffc577,plaza?.64:.96,plaza?6.6:8.4,.025,2.1,
    {kind:'lamp',pool:plaza?2.68:3.45,drop:plaza?2.19:2.65})
}

// 桥沿局部 X 展开，转向跨渠，桥面与路面齐平。水下岸脚压在水面下 16 cm。
function irrigationCanal(k,ctx,z,length) {
  const {b,lod,model}=studio(k,ctx)
  b('canalBed',0,-2.12,z,length,.54,4.7)
  const tide=-.74
  b('water',0,tide-.04,z,length,.08,4.32)
  const bridges=[-24,0,24]
  const road=ctx.roads?.find(r=>r.start?.z*z>0&&r.start.x===0)
  for(const side of sides) {
    const bank=z+side*2.49, n=Math.round(length/4)
    b('ashlar',0,-.995,z+side*2,length,.19,.53)
    for(let j=0;j<n;j++) {
      const x=(j+.5)*length/n-length/2
      model('arch.quayWall',{x,y:-2.1,z:bank,w:length/n,h:2.1,yaw:side>0?PI:0},
        ()=>b('ashlar',x,-1.05,bank,length/n,2.1,.82))
      if(bridges.some(bx=>Math.abs(x-bx)<3))continue
      b('honey',x,.085,bank,length/n-.025,.17,.8)
      if(lod&&j%4===1)model('nature.reeds',{x,y:-.97,z:z+side*1.72,scale:.76},
        ()=>b('olive',x,-.4,z+side*1.73,.12,1.07,.15,0,0,.21))
    }
    for(const x of [-36,-12,12,36]) {
      lamp(k,ctx,x,.17,bank)
      model('street.mooringPost',{x:x+1.32,y:.17,z:bank},()=>b('ironwork',x+1.32,.51,bank,.28,.69,.28))
    }
  }
  for(const end of sides)b('ashlar',end*(length/2-.09),-1.03,z,.18,2.09,4.62)
  for(const x of bridges) {
    const joinsRoad=x===0&&road
    k.add('archBridge',{x,z,y:joinsRoad?-.034:0,yaw:PI/2,
      scale:[.76,.77,joinsRoad?(road.width+.57)/2.6:x===0?1.76:1.29],remap:{stone:'sandstone'}})
    if(!x&&!road) {
      const end=z+Math.sign(z)*4.3
      b('honey',0,-1.32,end,4.6,2.64,2.8)
      k.add('railing',{z:end+Math.sign(z)*1.31,w:4.6})
    }
    if(!x)continue
    const side=Math.sign(z)
    model('arch.stepRun.stone',{x,z:z+side*4.48,w:2.7,h:.72,d:2.9,yaw:side<0?PI:0},
      ()=>{for(let i=0;i<6;i++)b('ashlar',x,.06*(i+1),z+side*(3.26+.48*i),2.7,.12*(i+1),.5)})
    b('honey',x,-.64,z+side*7.5,2.8,2.72,3.2)
  }
  // 船锚点就是水线。共享小舟的舱板在水线上方 5.8–6.8 cm。
  if(lod)model('street.rowboat',{x:-11,z:z+.72,y:tide,yaw:.12},
    ()=>b('oak',-11,-.65,z+.72,3.1,.32,1.04,0,.12))
}

// 架高的引水槽从巷口通到外渠，槽内留实际水深。街心路宽 5.6 m。
function millRace(k,ctx,d,side) {
  const {b,c,model}=studio(k,ctx)
  const x=3.86,z=side*(d+4.9)/2,length=d-4.9
  b('canalBed',x,.06,z,1.84,.12,length)
  b('water',x,.64,z,1.47,.052,length-.32)
  for(const t of sides) {
    const sx=x+t*.82
    b('ashlar',sx,.37,z,.23,.74,length)
    b('honey',sx,.77,z,.31,.09,length+.05)
    b('ashlar',x,.38,z+t*(length/2-.12),1.61,.76,.24)
    // 退开水面下的直通托沿，避免浅水白沫沿槽壁形成两条实线。
    b('canalBed',sx-t*.09,.23,z,.19,.14,length)
  }
  for(let i=0;i<length/3.2;i++) {
    const v=side*(5.32+i*3.2)
    for(const t of sides)b('bronze',x+t*.82,.43,v,.34,.87,.13)
    if(i%2)model('nature.lilypad',{x:x-.33,y:.665,z:v,scale:.42},
      ()=>c('leaf',x-.33,.669,v,.13,.14,.02,7))
  }
  k.add('pipes',{x,y:.19,z:side*5.01,yaw:side>0?PI:0,w:1.36,h:1.11,d:.51})
  b('ashlar',3.03,.41,side*5.32,.74,.82,.76)
  lamp(k,ctx,3.03,.827,side*5.32)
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
  const {b,c,r,lod,model}=studio(k,ctx)
  const palette=['wine','saffron','olive','berry','linen']
  for(let idx=0;idx<xs.length;idx++) {
    const x=xs[idx]
    for(const s of sides) {
      c('ink',x,y/2,s*halfSpan,.09,.14,y,6)
      b('gilt',x,y+.12,s*halfSpan,.24,.22,.24)
    }
    if(lod)model('street.stringLights',{x,y:y-.17,z:0,w:2*halfSpan,h:1.28,yaw:PI/2},
      ()=>{for(let i=-3;i<=3;i++)b('sun',x,y-.81+.05*i*i,i*halfSpan/4,.075,.12,.075)})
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
  const {b,o,at,model}=studio(k,ctx)
  at(x,0,z,()=>{
    model('street.cart',{},()=>{
      b('oak',0,.84,0,2.2,.42,1.32)
      for(const u of sides)for(const t of sides)o('ink',u*.73,.48,t*.74,.44,.07)
    })
    if(kind==='flower')model('street.flowerBox',{x:.28,y:1.04,z:.39,w:1.15},
      ()=>prop(k,ctx,'herbs',.28,1.04,.39,.69))
    else {
      prop(k,ctx,'flourBag',-.37,.72,0,.61)
      prop(k,ctx,'loaves',.41,1.09,.09,.56)
    }
  },yaw)
  k.contact(x,0,z,3.2,1.9)
}

function bench(k,ctx,x,z,yaw=0) {
  const {b,at,model}=studio(k,ctx)
  model('street.bench',{x,z,yaw},()=>at(x,0,z,()=>{
    b('oak',0,.48,0,2.2,.11,.58)
    b('oak',0,.86,-.24,2.2,.36,.09,-.16)
    for(const u of sides) b('ironwork',u*.88,.44,0,.12,.88,.54)
  },yaw))
  k.contact(x,0,z,2.5,.9)
}

function booth(k,ctx,x,z,sign,goods) {
  const {at}=studio(k,ctx)
  at(x,0,z,()=>{
    k.add('marketStall',{w:3.96,d:2.28,remap:{velvet:sign==='olive'?'leaf':sign==='plum'?'slate':'velvet'}})
    for(let j=0;j<goods.length;j++)prop(k,ctx,goods[j],(j-1)*1.05,1.03,-.26,.57)
  },z<0?0:PI)
  k.contact(x,0,z,4.2,2.1)
}

function shadeTree(k,ctx,x,z) {
  const {c,model}=studio(k,ctx)
  c('ashlar',x,.26,z,1.09,.95,.52,10)
  c('mud',x,.52,z,.94,.94,.07,10)
  model('nature.tree.oak',{x,y:.52,z,scale:z>0?.49:.73,yaw:x*.52},
    ()=>k.add('cedar',{x,y:.5,z,scale:.052}))
  for(const u of sides)model('nature.flowers.'+(u+2),{x:x+u*.55,y:.55,z:z+.36,scale:.68},
    ()=>prop(k,ctx,'herbs',x+u*.55,.55,z+.36,.41))
  k.contact(x,0,z,2.34,2.34)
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

// 灯座、树池和排水沟之间的路肩。留空门前和十字通道，低草沿石缝断续长出。
function verges(k,ctx,w,curb,rail,rural) {
  const {model,b,lod}=studio(k,ctx)
  if(!lod)return
  for(const s of sides)for(const t of sides) {
    for(let j=0;j<11;j++) {
      const x=t*(5.25+j*(w-7)/10)
      if(Math.abs(Math.abs(x)-14)<1.94||Math.abs(Math.abs(x)-34)<1.94)continue
      const z=s*(rail?curb+.98:curb-1.46)
      const seed=j*13+s*7+t*4+w
      const count=lod>1?7:5
      if(!rail) {
        b('mud',x,.026,z,2.35,.065,.51)
        for(const v of sides)b('ashlar',x,.049,z+v*.29,2.48,.098,.09)
      }
      for(let i=0;i<count;i++) {
        const a=seed+i*2.73,u=x+(i-(count-1)/2)*.323,v=z+.14*sin(a)
        const tall=(j+i)%5===0, bloomed=(j+i)%3===1
        const id=tall?'nature.bush.'+(1+seed%4):bloomed?'nature.flowers.'+(1+seed%3):
          'nature.grass.tuft.'+(1+(seed+i)%(rural?3:2))
        const scale=(tall?.44:.65)+.13*sin(a)
        model(id,{x:u,y:rail?.01:.048,z:v,scale,yaw:a},
          ()=>b(tall?'olive':bloomed?'saffron':'leaf',u,.14*scale+.045,v,.14,.33*scale,.1,0,a,.27))
      }
    }
    if(!rail) {
      const x=t*17.67,z=s*curb
      model('street.flowerBox',{x,z,yaw:s>0?PI:0},()=>prop(k,ctx,'herbs',x,0,z,.59))
      if(s>0)model('nature.frame.fence',{x,z:z+.38,w:2.25,h:.9},
        ()=>k.add('railing',{x,z:z+.38,w:2.25,h:.84}))
    }
  }
}

export function build(k,ctx) {
  const id=slug(ctx).slice(2)
  const [width,depth]=dimensions[id]
  const fullW=ctx.width??width,fullD=ctx.depth??depth
  const w=fullW/2,d=fullD/2
  const frontZ=fullD>=52?9:8
  const curb=frontZ-2.3
  const {b,c,o,r,light,lod}=studio(k,ctx)
  const item=(name,x,z,q=1,y=0)=>prop(k,ctx,name,x,y,z,q)

  // 基础地基与分区分异铺装（不再所有街区套用同一对平行路缘）。
  const ceremonial=['cathedral_square','manor_hill','academy_close'].includes(id)
  const market=['cross_market','bread_street','canteen_row','inner_cobble'].includes(id)
  const rural=['wheat_belt','mill_ring'].includes(id)
  const industrial=['rail_yard','east_old_station','flour_works'].includes(id)

  outskirts(k,ctx,w,d)
  b('ashlar',0,-1.25,0,2*w,2.42,2*d)
  if(id==='cathedral_square') {
    plazaPaving(k,ctx,w,d)
  } else if(ceremonial) {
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
    b('paving',0,-.028,0,2*w,.056,2*d)
    b('paving',0,-.009,0,2*w,.028,7.8)
    b('russet',0,.008,0,2*w,.022,.72)
    b('ashlar',0,-.007,0,6.4,.03,2*d)
    for(const u of sides) {
      b('honey',0,.015,u*4.2,2*w,.04,.38)
      b('wetCobble',0,.012,u*4.6,2*w,.03,.28)
    }
    if(lod) for(let x=-w+3;x<=w-3;x+=2.6) if(Math.abs(x)>3.8)
      b((Math.round(x)%3)?'stone':'ashlar',x,.004,(Math.abs(Math.round(x)%2)*2-1)*2.1,2.2,.02,1.6)
  } else if(id==='mill_ring') {
    millPaving(k,ctx,w,d)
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

  const lampZ=frontZ-1.8
  for(const u of sides) for(const x of [-39,-20,-6,6,20,39])lamp(k,ctx,x,0,u*lampZ,id==='cathedral_square')
  verges(k,ctx,w,curb,id==='rail_yard'||id==='east_old_station',rural)

  const designs={
    cathedral_square() {
      for(const side of sides)approach(k,ctx,side,d,true)
      // 标志性金色放射日轮拼花（r = 7.8m）+ 环绕花瓣石镶边
      c('chalk',0,.02,0,7.95,8.05,.04,24)
      // 四角花带端头的矮石灯。光心朝盘内错开，避开石帽和铜框。
      for(const u of sides)for(const v of sides) {
        const x=u*4.45,z=v*(curb-1.46)
        b('ashlar',x,.14,z,.68,.2,.64)
        c('limestone',x,.54,z,.22,.31,.6,8)
        c('bronze',x,.88,z,.32,.25,.08,8)
        c('paper',x,1.16,z,.21,.21,.48,8)
        for(const t of sides)for(const q of sides)
          b('bronze',x+t*.16,1.16,z+q*.16,.042,.48,.042)
        c('honey',x,1.48,z,.18,.36,.16,8)
        c('gilt',x,1.61,z,.035,.105,.1,8)
        light('dial.'+u+'.'+v,[x-u*.34,1.22,z-v*.41],0xffd59b,.92,9.6,0,1,
          {kind:'lamp',pool:2.35,drop:1.22})
        if(lod) {
          // 花带下缘的积灰与浇水留下的暖灰色错缝。
          b('pearl',u*5.28,.043,v*3.75,1.91,.024,.29)
          b(u===v?'ivory':'oatStone',u*5.91,.042,v*3.48,.65,.024,.21)
          b('pearl',u*17.67,.018,v*(curb-.58),1.84,.024,.35)
          b('ivory',u*18.94,.018,v*(curb-.54),.65,.024,.43)
        }
      }
      for(const rad of [2.4,2.85,5.15,5.48,7.8]) o('gilt',0,.048,0,rad,.052,PI/2)
      c('gilt',0,.056,0,.75,.82,.039,24)
      for(let j=0;j<12;j++) {
        const a=j*tau/12
        b(j%2?'patina':'gilt',1.57*cos(a),.053,1.57*sin(a),1.38,.037,.13,0,-a)
      }
      for(let j=0;j<24;j++) {
        const a=j*tau/24
        if(lod) {
          const mid=a+tau/48,rad=3.61+.45*sin(j*2.17)
          b(j%3?'ivory':'pearl',rad*cos(mid),.037,rad*sin(mid),.84+.23*cos(j),.02,.39,0,-mid)
          if(j%3!==1) b(j%2?'pearl':'ivory',6.5*cos(mid),.037,6.5*sin(mid),1.62,.02,.87,0,-mid)
        }
        b(j%2?'chalk':'bronze',4.02*cos(a),.036,4.02*sin(a),2.35,.048,j%2?.18:.42,0,-a)
        if(lod && j%2===0) b('gilt',6.62*cos(a),.038,6.62*sin(a),1.9,.044,.22,0,-a)
      }
      // 白石列柱转角石座 + 金穗雕饰
      for(const x of [-24,24]) {
        const z=curb+.2
        b('ashlar',x,.28,z,1.9,.56,1.9)
        k.add('column',{x,y:.56,z,h:3.6,r:.4,tier:3,remap:{stone:'marble'}})
        c('gilt',x,4.24,z,.78,.62,.32,12)
        item('sheaf',x,z,1.08,4.42)
      }
      // 观礼屏风留出中心通路。拱心彩窗的朝向与光柱一致。
      for(const u of sides) {
        const x=u*24,z=-curb
        k.add('stoneArchway',{x,z,city:'alden',w:6.1,h:6.4,d:1.08})
        for(const t of sides)r('gilt',[x+t*.83,4.38,z+.18],[x+t*1.84,3.16,z+.18],.062)
        corona(k,ctx,x,4.38,z+.19,1.04)
        light('rose.'+u,[x,4.38,z+.48],u<0?0xffb483:0xe6bbac,.44,7.6,0,1,
          {kind:'window',shaft:true,direction:[-.38*u,-1,.8],pool:2.3,drop:3.2})
      }
      // 市场鲜花车与观礼长椅
      marketCart(k,ctx,-44,curb-.2,PI*.08,'flower')
      marketCart(k,ctx,44,-curb+.2,PI*1.08,'flower')
      for(const x of [-30,30]) bench(k,ctx,x,-curb-.1,0)
      for(const u of sides)shadeTree(k,ctx,u*10,curb-.2)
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
          k.add('railing',{x:u*9.2,y:.04,z:v*(curb+.2),w:4.2,h:.94})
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
        shadeTree(k,ctx,u*44,-curb)
        c('chalk',u*8,.72,-curb,.62,.84,1.44,12)
        item('starGlobe',u*8,-curb,1.25,1.44)
        bench(k,ctx,u*8,curb,PI)
        // 白石回廊拱列（位于巷口与广场端头）
        for(const ax of [24,42]) {
          k.add('arch',{x:u*ax,z:curb,h:5.43,w:4.65,d:.68,mat:'marble',tier:3})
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
      for(const u of sides)k.add('pipes',{x:u*44,y:3.85,z:curb+.5,yaw:PI/2})
    },
    mill_ring() {
      approach(k,ctx,-1,d,false)
      // 外缘金色麦田带 + 北侧石砌引风灌溉渠与拱桥
      for(const x of [-34,-14,14,34]) {
        field(k,ctx,x,d+3.79,17,7.5)
        field(k,ctx,x,-d-9.3,17,7.5)
      }
      irrigationCanal(k,ctx,-d-2.49,fullW)
      millRace(k,ctx,d,-1)
      for(const u of sides) {
        item('millstone',u*24,curb,1.75)
        item('sheaf',u*26.5,curb,1.32)
        item('sheaf',u*44,-curb,1.4)
        marketCart(k,ctx,u*44,curb-.2,u>0?PI:0,'bread')
        shadeTree(k,ctx,u*24,-curb)
      }
    },
    wheat_belt() {
      // 广阔金色条田环抱南北外缘 + 灌溉水渠与低拱石桥
      for(const v of sides) {
        for(const x of [-34,-14,14,34]) field(k,ctx,x,v*(d+9.77),17.5,8.5)
      }
      for(const v of sides) {
        approach(k,ctx,v,d,false)
        irrigationCanal(k,ctx,v*(d+2.49),fullW)
        millRace(k,ctx,d,v)
      }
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
      for(const v of sides) for(const x of [-34,-14,14,34]) field(k,ctx,x,v*(d+3.81),17,7.5)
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
}
