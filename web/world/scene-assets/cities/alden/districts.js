import {studio,sides,tau,slug,motion,goldenStone,streetPart,lamplit} from './materials.js'
import {onSurface,inRing} from '../../layout.js'
import {prop,shocks,washLine,bystander} from './props.js'
import {arch,arcadeRoof,yardWindow} from './facades.js'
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
  if(ctx.districtLayout)return hillside(k,ctx)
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

// 沿背街左端到右端给出地脚 (x,z,相对最低街面高度)，门朝行进方向的右手。
// 一段中各宅共用门前土路和田坎。支巷折向下一排，留出上山路、闸口和铁道的视线。
const lanes={
  mill_ring:[
    [-20,15,.28, -22,-13,2.1,'barn wheat cottage orchard'],
    [-21,-13,2.1, -6,-29,3.3,'store hall kiln'],
    [-6,-29,3.3, 23,-22,1.65,'orchard cottage loft hay'],
    [23,-22,1.65, 27,9,.16,'barn mill yard cottage'],
    [-34,15,1.8, -35,-22,4.1,'rye wheat orchard hay barn'],
    [-39,-26,4.2, 11,-43,6.7,'wheat barn cottage rye orchard hall'],
    [40,-32,5.3, 39,7,2.9,'yard kiln store barn rye'],
    [2,35,.62, -29,33,.22,'hay store cottage willow'],
    [38,42,2.1, 17,37,.4,'barn yard mill']
  ],
  flour_works:[
    [-30,-16,2.1, -2,-25,.83,'store yard kiln mill'],
    [9,-26,1.5, 32,-14,.26,'loft store barn yard'],
    [36,-14,.36, 38,12,-.82,'mill yard willow'],
    [34,18,-.22, 8,26,.63,'hay store barn cottage'],
    [-5,27,1.1, -31,23,3.7,'orchard loft mill yard'],
    [-38,18,3.6, -39,-18,2.1,'barn kiln store rye willow'],
    [40,37,3, -8,43,5,'wheat orchard cottage rye store hall']
  ],
  rail_yard:[
    [23,11,.46, 22,35,2,'yard store kiln'],
    [21,-38,2.65, 24,-10,.12,'loft yard barn mill'],
    [36,-25,4.45, 35,33,2.9,'orchard mill kiln barn yard hall store'],
    [3,-39,3.5, -9,-21,1.1,'loft store yard'],
    [3,41,3.7, -23,31,1.6,'barn yard cottage hall'],
    [-31,24,1.35, -30,-14,2.6,'loft hall orchard store cottage'],
    [-37,-22,4, -12,-38,5.4,'mill yard hall barn']
  ],
  east_old_station:[
    [28,-29,1, 29,-6,-.59,'barn willow yard'],
    [30,6,-.92, 26,31,1,'willow mill store'],
    [41,-34,4, 44,14,2.42,'rye cottage hay orchard wheat barn'],
    [8,23,.23, -16,22,2.1,'store yard kiln hall'],
    [-20,21,1.8, -34,-9,3.2,'orchard cottage loft yard store'],
    [-21,-20,2, 4,-29,3.27,'barn mill yard hall'],
    [3,40,4.2, -32,34,5.2,'rye orchard store wheat cottage']
  ],
  cathedral_square:[
    [-17,-31,5, 15,-32,5.6,'loft hall spire orchard cottage'],
    [17,-28,5.1, 35,-10,3.1,'hall loft cottage orchard'],
    [34,-6,3.1, 27,24,.37,'cottage hall yard loft'],
    [28,25,.34, 6,31,.1,'loft orchard hall'],
    [-7,31,.55, -34,21,1.9,'store cottage hall loft'],
    [-34,10,2.3, -32,-22,4,'orchard cottage spire hall orchard']
  ],
  inner_cobble:[
    [-37,-20,3, -3,-27,4,'yard mill cottage hall loft'],
    [-3,-27,4, 34,-23,5.1,'hall orchard spire loft cottage'],
    [31,10,1.4, 2,23,.7,'store loft hall yard cottage'],
    [2,23,.7, -32,17,1.9,'hall cottage orchard loft store']
  ],
  bread_street:[
    [-27,4,1.2, -21,-23,4.8,'hay barn store kiln'],
    [-22,-24,4.6, 18,-30,6.8,'mill yard loft kiln hall orchard'],
    [26,-21,5.4, 19,13,.9,'loft hall cottage yard store'],
    [18,14,.85, -21,27,.35,'orchard cottage barn wheat hall store']
  ],
  manor_hill:[
    [-23,19,.26, -28,-18,4.6,'yard hall orchard spire cottage'],
    [-24,-27,6, 21,-34,7.6,'orchard hall cottage orchard loft spire'],
    [27,-29,6.8, 30,11,2.2,'hall orchard wheat rye cottage'],
    [25,18,1.76, 2,33,.25,'store hall orchard cottage']
  ],
  notary_lane:[
    [-17,-15,2.1, 9,-27,4.3,'hall cottage spire loft'],
    [11,-25,4.4, 32,1,2.1,'loft yard store kiln hall'],
    [24,14,1.2, -8,21,.28,'yard cottage loft hall orchard'],
    [-8,21,.28, -30,7,1.7,'store hall cottage loft']
  ],
  cross_market:[
    [-34,-9,2, -8,-28,3.6,'cottage store hall spire yard'],
    [19,-23,3.3, 33,10,1.2,'loft mill barn yard kiln'],
    [27,19,.96, -8,32,.29,'hay barn store wheat orchard'],
    [-14,29,.42, -33,6,2.3,'hall loft cottage yard']
  ],
  academy_close:[
    [-25,17,3, -26,-21,4.5,'hall cottage loft orchard spire'],
    [-25,-29,3.9, 17,-35,2.2,'orchard cottage hall yard loft orchard'],
    [29,-23,2.7, 34,14,5,'loft spire hall cottage yard'],
    [26,20,4, -21,25,2,'hall orchard store loft hall cottage']
  ],
  canteen_row:[
    [-32,15,1, -30,-19,4.3,'wheat store barn hay'],
    [-23,-25,5.33, 11,-26,4.7,'loft hall orchard store cottage'],
    [21,-24,4.54, 31,8,2,'cottage hall loft yard kiln'],
    [25,16,1.9, -16,25,.41,'mill yard store cottage barn']
  ],
  brick_dorms:[
    [-27,14,.72, -26,-15,3.82,'hay rye cottage orchard'],
    [-26,-19,4.25, 20,-22,5.2,'hall loft cottage hall yard store'],
    [24,-19,4.67, 33,19,1.8,'kiln barn yard mill store'],
    [21,25,1, -18,32,.47,'orchard hall cottage wheat yard']
  ],
  wheat_belt:[
    [-33,17,.66, -35,-16,2.3,'willow rye barn orchard'],
    [-32,-19,2.5, -13,-32,3.6,'wheat cottage store'],
    [1,-29,2.7, 28,-15,1.1,'hall rye barn hay'],
    [29,-14,1.1, 36,17,.4,'loft store wheat orchard'],
    [31,25,.7, 18,33,1.4,'barn rye'],
    [1,27,.61, -31,21,.9,'willow hay cottage wheat']
  ],
  hunters_gate:[
    [-32,26,.65, -34,-25,3.1,'barn wheat rye cottage orchard hay'],
    [-26,-33,3.7, 13,-31,5,'wheat cottage yard store rye'],
    [23,-23,4.3, 26,18,1.86,'hall kiln cottage loft yard'],
    [19,24,1.5, -19,31,.51,'orchard barn cottage wheat hall']
  ]
}

function earthworks(k,ctx,block,soil,box){
  const {b,c,at,lod,model}=studio(k,ctx)
  const {cx,cz,rx,rz}=box,plan=ctx.districtLayout
  const tracks=block==='rail_yard'?10:block==='east_old_station'?13:null
  const drains=plan.backdrop.filter(d=>d.kind==='water')
  const roads=(ctx.roads??[]).map(road=>road.connection).filter(Boolean)
  const course=road=>road.steps?.anchors??road.centerline
  const neighbors=ctx.terrainPlan?.neighbors??[]
  const paths=roads.flatMap(road=>{
    const line=course(road)
    return line.slice(1).map((q,i)=>{
      const a=line[i],dx=q.x-a.x,dz=q.z-a.z
      return {a,q,dx,dz,len2:dx*dx+dz*dz,edge:road.width/2}
    })
  })
  // 道路附近的斜坡在路肩以下收口。远低于本区的跨区引道也不穿入坡体。
  function limit(x,z,radius){
    let h=Infinity
    for(const {a,q,dx,dz,len2,edge} of paths){
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(len2||1)))
      if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<radius+edge+.65)
        h=Math.min(h,a.y,q.y)
    }
    for(const n of neighbors){
      if(Math.hypot(x-n.at.x,z-n.at.z)<radius+6||inRing({x,z},n.outline))
        h=Math.min(h,n.at.y,n.origin.y)
    }
    return h
  }
  const rock=Math.min(...plan.bands.map(y=>y-2.4),...drains.map(d=>d.height-1.6))
  const bottom=Math.min(rock,...paths.map(p=>Math.min(p.a.y,p.q.y)-3.6))-2.1
  // 承重层为不透明的石床。地表表土和沿渠沉积层单独起坡，入水处不画草片。
  c('loam',cx,bottom-.91,cz,139,148,2.1,18)
  function terrace(x,z,y,w,d,yaw,material){
    const foot=bottom-.25
    if(y<=foot)return
    at(x,y,z,()=>{
      const depth=y-foot,cap=Math.min(depth*.5,.86)
      c('scarp',0,-(depth+cap)/2+.04,0,1.13,1.46,depth-cap+.1,8)
      c(material,0,-cap/2,0,1,1.14,cap+.02,8)
    },yaw,[w,1,d])
  }
  const phase=(plan.origin.x*13+plan.origin.z*7)*.139
  // 中央台基分带填土，局部下切给离城下坡。转折坡脚相互嵌合。
  const arable=['wheat_belt','mill_ring','hunters_gate'].includes(block)
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const x=cx+i*rx*.43,z=cz+j*rz*.43
    const rim=Math.max(Math.abs(i),Math.abs(j))===2
    const y=Math.min(soil-(rim?.18:0)+.085*sin(phase+3*i+j),limit(x,z,Math.max(rx,rz)*.49)-.52)
    terrace(x,z,y,rx*.39,rz*.42,.13*sin(i*4+j*3),rim?(arable?'fallow':'sod'):'loam')
  }
  const anchors=[]
  function seat(x,z,r){
    if(drains.some(d=>inRing({x,z},d.ring)))return false
    if(Number.isFinite(limit(x,z,r))||tracks!==null&&Math.abs(x-tracks)<r+4&&Math.abs(z)<54)return false
    if(anchors.some(a=>Math.hypot(x-a.x,z-a.z)<r+a.r))return false
    anchors.push({x,z,r})
    return true
  }
  // 屋基须避开本城真实占地、回头弯和下游水口。以面向街道的矩形作隔离，
  // 道路与地块边缘转换到宅基局部坐标后裁线，窄巷不再因为外接圆相交被整排删掉。
  const reserved=[...plan.surfaces.map(s=>s.outline),...plan.lots.map(l=>l.footprint),
    ...drains.map(d=>d.ring),...neighbors.map(n=>n.outline)].filter(r=>r?.length>=3)
  const bends=plan.connections.flatMap(link=>{
    const line=course(link)
    return line.slice(1).map((q,i)=>({a:line[i],q,edge:link.width/2}))
  })
  const placed=[]
  const low=Math.min(...plan.bands)
  function clearSite(x,z,yaw,w,halfDepth=4.15){
    const ca=cos(yaw),sa=sin(yaw)
    const local=p=>[(p.x-x)*ca-(p.z-z)*sa,(p.x-x)*sa+(p.z-z)*ca]
    const overlaps=(p,q,e=0)=>{
      let start=0,end=1
      const a=local(p),b=local(q)
      for(let axis=0;axis<2;axis++){
        const half=(axis?halfDepth:w/2+.08)+e
        const v=b[axis]-a[axis]
        if(Math.abs(v)<1e-6){
          if(Math.abs(a[axis])>half)return false
        }else{
          const l=(-half-a[axis])/v,h=(half-a[axis])/v
          start=Math.max(start,Math.min(l,h))
          end=Math.min(end,Math.max(l,h))
          if(start>end)return false
        }
      }
      return true
    }
    if(tracks!==null&&Math.abs(x-tracks)<5.9+Math.abs(ca)*w*.5+Math.abs(sa)*halfDepth&&Math.abs(z)<51)return false
    if(paths.some(p=>overlaps(p.a,p.q,p.edge+.84))||bends.some(p=>overlaps(p.a,p.q,p.edge+.48)))return false
    if(reserved.some(r=>inRing({x,z},r)||r.some((q,i)=>overlaps(q,r[(i+1)%r.length]))))return false
    return !anchors.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+Math.max(w*.51,halfDepth))
  }
  // 同一条路上混排山墙、横脊、挑檐、钟阁、锯齿采光顶和敞粮棚。
  function house(kit,type,width,t,far){
    const {b,c,at}=studio(kit,ctx)
    const shed=type==='barn',industrial=type==='mill'||type==='kiln'
    const w=width-.48,d=industrial?5.4:shed?5:4.38+.39*sin(t)
    const h=({hall:6.6,spire:7.1,loft:5.6,cottage:3.3,store:4.1,barn:3.1,kiln:4.6,mill:5.1})[type]+.51*cos(t)
    const wall=industrial?'russet':shed?'cask':type==='store'?'dado':type==='cottage'?'butter':'sunWall'
    const roof=industrial?'slate':shed?'harvest':type==='loft'?'patina':type==='store'?'oldRail':'sunRoof'
    const gable=(span,depth,rise)=>{
      const angle=Math.atan2(2*rise,depth)
      for(const u of sides)b(roof,0,h+rise*.5,u*depth*.25,span+.31,.21,Math.hypot(depth/2,rise)+.33,u*angle)
      b('ink',0,h+rise,0,span+.36,.21,.21)
      // 脊下封山，避免转镜穿透两片斜瓦。
      for(let j=0;j<4;j++)b(wall,0,h+rise*(j+.5)/4,0,span,rise*.26,depth*(1-(j+.33)/4))
    }
    b('bankRock',0,.14,0,w+.18,.74,d+.19)
    b(wall,0,h/2+.19,0,w,h-.38,d)
    if(type==='mill'){
      for(const u of sides){
        b(roof,0,h+.53,u*d*.25,w+.32,.19,Math.hypot(d/2,1.26),.44)
        b('ink',0,h+.48,u*d*.25-d*.23,w,1.24,.18)
      }
    }else if(type==='store'){
      b(roof,0,h+.34,0,w+.39,.21,d+.64,.19)
      b(wall,0,h+.19,-d*.42,w,1.01,.53)
    }else if(type==='loft'||shed)at(0,0,0,()=>gable(d,w,shed?1.71:2.03),PI/2)
    else gable(w,d,1.2+.36*sin(t))
    if(type==='spire'||type==='kiln'){
      const spire=type==='spire',x=-w*.23,top=h+(spire?4:5.4+.89*sin(t))
      c(spire?'sunWall':'russet',x,(h+top)/2,0,spire?1.05:.54,spire?1.17:.79,top-h,spire?8:10)
      c('copings',x,top,0,spire?1.29:.68,spire?1.25:.73,.28,8)
      if(spire)c('patina',x,top+1.35,0,.06,1.38,2.7,8)
    }
    const door=shed||type==='store'?w*.48:1.09
    b('ink',0,1.12,d/2,door,2.32,.19)
    if(far){
      if(h>4)for(const u of sides)b('ink',u*w*.27,h-1.21,d/2,.86,1.29,.14)
      return
    }
    if(shed)b('harvest',-.19,.78,d/2,door*.74,1.06,.76)
    if(type==='loft'||type==='cottage'){
      b('cask',0,h-.12,0,w+.29,.28,d+.33)
      b(type==='loft'?'wine':'twill',0,2.45,d*.5+.4,w*.82,.13,1.02,.27)
    }
    for(const u of sides){
      const x=u*w*.325
      if(shed||type==='store')b('oak',x,h*.5,d*.5,.17,h,.31)
      else{
        const y=h>4?h-1.3:1.62
        b('ink',x,y,d*.5,.97,1.27,.15)
        b('copings',x,y-.69,d*.5,1.14,.14,.38)
        if(lod)b(lamplit(ctx)?'stainedAmber':'oak',x,y,d*.5+.08,.58,.95,.07)
      }
    }
  }
  function patch(type,w,t,plot,yaw){
    if(type==='orchard'||type==='willow'){
      const kinds=type==='willow'?['willow.b','willow.a']:['oak.c','oak.a']
      for(const [i,u] of sides.entries()){
        // 动件从街区原点绘制。果树单独让视，保留树下的田坎。
        streetPart(k,ctx,'lot','grove/'+plot.row+'/'+plot.i+'/'+i,kit=>{
          const {x,y,z}=plot
          studio(kit,ctx).model('nature.tree.'+kinds[i],{
            x:x+u*(w*.24*cos(yaw)+1.16*sin(yaw)),y:y-.16,z:z+u*(1.16*cos(yaw)-w*.24*sin(yaw)),
            yaw:yaw+t+u,scale:.67+.21*sin(u+t),lod:1},()=>{})
        })
      }
      at(plot.x,plot.y,plot.z,()=>b('bankRock',0,.15,2.15,w*.94,.43,.38),yaw)
      return
    }
    if(type==='yard'){
      for(const [i,u] of sides.entries()){
        b('oak',u*1.24,.12,-.65,2.31,.24,2.82)
        for(let j=0;j<=i;j++){
          b(j?'oak':'cask',u*1.24,.84+1.2*j,-.65,1.82,1.21,2.1,0,.12*u)
          for(const s of sides)b('ironwork',u*1.24+s*.56,.84+1.2*j,-.65,.08,1.25,2.37)
        }
      }
      b('twill',1.24,2.74,-.65,2.26,.22,2.64,.1)
      return
    }
    if(type==='hay'){
      for(const u of sides){
        const h=1.43+.37*sin(t+u)
        c('harvest',u*w*.21,h/2,u*.64,1.02,1.27,h,9)
        c('corn',u*w*.21,h+.51,u*.64,.09,1.16,1.13,9)
        c('oak',u*w*.21,h+.64,u*.64,.069,.086,1.57,7)
      }
      return
    }
    const count=type==='rye'?5:7
    for(let j=0;j<count;j++){
      const h=.33+.13*sin(j+t)
      b(type==='rye'?'olive':j%3?'corn':'harvest',.09*cos(j),h*.5,(j+.5)*5.8/count-3.14,
        w*(.85+.09*sin(j+t)),h,4.8/count)
    }
    b('loam',0,.08,2.72,w,.24,.39)
    b('bankRock',w*.46,.19,-.29,.38,.48,5.81)
  }
  function landscape(){
    // 水渠尽头按原水面的端边放样。上游为叠石泉眼，下游以木闸入涵。
    // 两侧的岸脚藏住水片的直角，闸墙落到石床，避开上方跨渠引道。
    for(const drain of drains){
      if(block!=='mill_ring'&&block!=='flour_works')continue
      const {height:y,ring}=drain
      const east=block==='mill_ring'?4:3
      for(const [i,j] of [[0,ring.length-1],[east,east+1]]){
        const a=ring[i],q=ring[j],x=(a.x+q.x)/2,z=(a.z+q.z)/2
        const span=Math.hypot(q.x-a.x,q.z-a.z),yaw=Math.atan2(q.x-a.x,q.z-a.z)
        const upstream=i===0,h=y-bottom+.5
        if(limit(x,z,span*.52)<y+1.8)continue
        at(x,y,z,()=>{
          b('bankRock',0,.11-h/2,0,1.53,h+.31,span+1.17)
          if(upstream){
            for(let m=-2;m<=2;m++){
              const t=m*2.41+span,top=.62+.51*cos(t)+.18*Math.abs(m)
              at(.37*sin(t),top,m*span*.21,()=>{
                c(m%2?'scarp':'bankRock',0,-.96,0,.87,1.67,1.94,7)
              },t,[1.29,1,1.12])
            }
          }else{
            b('oak',0,.48,0,.48,1.15,span)
            for(const u of sides){
              b('sunFoot',0,.46,u*span*.48,2.48,1.7,1.26)
              b('copings',0,1.36,u*span*.48,2.61,.22,1.41)
            }
            for(const u of [-1,0,1])b('ironwork',0,.76,u*span*.26,.62,1.42,.2)
            b('cask',0,1.23,0,.54,.28,span)
          }
        },yaw)
        for(const u of sides){
          const p=u<0?a:q
          if(limit(p.x,p.z,4)>y+.89)terrace(p.x,p.z,y+.53,2.9,2.21,yaw+.34*u,'sod')
        }
      }
    }
    for(const [row,[x0,z0,y0,x1,z1,y1,sequence]] of lanes[block].entries()){
      const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz)
      const yaw=Math.atan2(-dz,dx),pitch=Math.atan2(y1-y0,len)
      const types=sequence.split(' ')
      const widths=types.map(type=>({wheat:10,rye:11,mill:9,store:8,hall:7,orchard:6,loft:5,cottage:5})[type]??7)
      const sum=widths.reduce((a,b)=>a+b,0)
      let offset=0
      for(const [i,type] of types.entries()){
        const span=len*widths[i]/sum,mid=(offset+span/2)/len
        offset+=span
        const t=phase+row*1.47+i*4.82
        // 转角及路口可收窄一端。只在已分配的临街宽度内退让，不向相邻门面平移。
        const trims=span>=6.5?[0,-.28,.28]:[0]
        let plot
        for(const trim of trims){
          const u=mid+trim*span/(2*len),w=span*(1-Math.abs(trim))
          const x=x0+dx*u,z=z0+dz*u,y=low+y0+(y1-y0)*u
          if(!clearSite(x,z,yaw,w)||placed.some(p=>p.row!==row&&Math.hypot(p.x-x,p.z-z)<(w+p.w)*.5+.4))continue
          plot={x,z,w,y}
          break
        }
        if(!plot)continue
        const {x,z,w,y}=plot
        placed.push({x,z,w,row})
        const field=['wheat','rye','hay','orchard','willow','yard'].includes(type)
        const surface=type==='yard'?'loam':type==='wheat'||type==='rye'?'fallow':'sod'
        const near=Math.hypot(x,z)<32
        const softEdge=clearSite(x+sin(yaw)*5.05,z+cos(yaw)*5.05,yaw,w,1.82)
        // 背巷的田垄接到坡底。靠近实体道路、屋基和渠岸的一面退到界内。
        // 让同一排的坡肩相交，用不同的进深和标高打散笔直的台背。
        for(const side of sides){
          const reach=side>0?3.3+1.12*sin(t):5.82+1.94*cos(t)
          const off=side*(3.54+reach*.37)
          const px=x+sin(yaw)*off,pz=z+cos(yaw)*off
          const width=w*.63+.52
          if(!clearSite(px,pz,yaw,width*2.94,reach*.81))continue
          const top=y-(side>0?1.61:.76)-.45*cos(t+side)
          terrace(px,pz,top,width,reach*.54,yaw,field?'sod':sin(t)>.1?'fallow':'loam')
          if(side<0&&cos(t)>.36)model('nature.shrub.grassTuft',
            {x:px,y:top-.05,z:pz,yaw:t,scale:1.17,lod:1},()=>{})
        }
        const h=y-bottom+.21
        // 路肩坡线贯穿相邻地块，台地面分级退让。石脚只在落差处露出。
        at(x,y,z,()=>{
          b('scarp',0,-h*.5-.26,0,w+.05,h,7.63)
          b(surface,0,-.23,-.56,w+.014,.46,6.56)
          b('bankRock',0,-.82,3.38,w+.02,1.13,1.02)
          b('towpath',0,-.31,3.33,w/Math.cos(pitch)+.002,.83,1.47,0,0,pitch)
          // 顺坡伸入坡底，临路临渠处只留立岸，避免草肩侵入桥头。
          if(softEdge){
            const run=2.1+.39*sin(t),drop=3.65+.36*cos(t)
            b(field?'sod':'loam',0,-drop/2-.23,3.84+run/2,w-.03,.61,
              Math.hypot(drop,run),Math.atan2(drop,run))
            b('bankRock',0,-drop*.85,3.84+run*.22,w-.06,drop*.91,run*.62)
            if(lod&&near&&cos(t)>.25)model('nature.shrub.grassTuft',
              {x:w*.21,y:-.32,z:4.31,yaw:t,lod:1,scale:.92},()=>{})
          }
        },yaw)
        if(field){
          if(type==='orchard'||type==='willow')patch(type,w,t,{...plot,row,i},yaw)
          else at(x,y,z,()=>patch(type,w,t),yaw)
          continue
        }
        const draw=kit=>kit.withTransform({x,y,z,yaw},()=>{
          kit.withTransform({z:-.47+.23*sin(t)},()=>house(kit,type,w,t,!near))
        })
        if(near)streetPart(k,ctx,'lot','lane/'+row+'/'+i,draw)
        else draw(k)
      }
    }
  }
  return {rock,bottom,seat,terrace,landscape,roads,course}
}

// 以水平里程放样。无论折线被细分为几段，桥跨都居中排布，折角继承上一段的余量。
function causeways(k,ctx,earth){
  for(const road of earth.roads){
    const line=earth.course(road)
    const lengths=line.slice(1).map((q,i)=>Math.hypot(q.x-line[i].x,q.z-line[i].z))
    const total=lengths.reduce((a,b)=>a+b,0)
    const pitch=5.5,count=Math.max(0,Math.floor(total/pitch))
    let next=(total-(count-1)*pitch)/2,start=0,index=0
    for(let i=1;i<line.length;i++){
      const a=line[i-1],q=line[i],len=lengths[i-1]
      if(len<1e-6)continue
      const dx=q.x-a.x,dz=q.z-a.z,yaw=Math.atan2(dx,dz)
      while(next<=start+len&&index<count){
        const t=(next-start)/len,x=a.x+t*dx,z=a.z+t*dz
        const deck=a.y+t*(q.y-a.y),v=deck-.18
        const foot=Math.min(earth.rock-.64+.31*sin(x*.37+z*.22),deck-2.75)
        // 外跨露出地床的部分补砌散水坡和放脚。普通引道的堤身由公共地形填实。
        earth.terrace(x,z,foot,road.width+1.2,4.3,yaw,road.kind==='bridge'?'bankRock':'loam')
        const base=foot-1.12
        const pier=kit=>{
          const {b}=studio(kit,ctx)
          const h=v-base,w=road.width
          b('sunFoot',0,-h/2,0,w*.74,h,1.15)
          b('shadowStone',0,-h+.57,0,w*.87,1.53,1.68)
          b('copings',0,-.31,0,w+.03,.57,1.51)
        }
        const mount=draw=>kit=>kit.withTransform({x,y:v,z,yaw},()=>draw(kit))
        const id=road.id+'/'+index
        if(next<28||road.kind==='bridge')streetPart(k,ctx,'lot','pier/'+id,mount(pier))
        else mount(pier)(k)
        if(index%2===1&&total-next>4)streetPart(k,ctx,'fixture','post/'+id,mount(kit=>{
          const {b,c,r,model}=studio(kit,ctx)
          const u=(index%4===1?-1:1)*(road.width/2+.42)
          b('sunFoot',u,-.15,0,1.17,.66,1.89)
          r('ironwork',[0,-1.92,0],[u,-.29,0],.105)
          if(index%4===1){
            model('street.streetLight.boundaryPost',{x:u,y:.18,z:-.34,scale:.83,lights:false},()=>c('oak',u,.66,0,.12,.17,1))
            prop(kit,ctx,'flourBag',u,.18,.38,.59)
          }else{
            c('bankRock',u,.55,0,.27,.41,.81,6)
            c('gilt',u,1.01,0,.21,.32,.14,6)
          }
        }))
        next+=pitch
        index++
      }
      start+=len
    }
  }
}

// 两端接入切坡。轨心和原站台保持同轴，原有的站内地下通道不加土柱。
function railCut(k,ctx,earth,x,y,center,last){
  const {b,c,at}=studio(k,ctx)
  for(const u of sides){
    const end=center+u*(last+3)
    at(x,y,end,()=>{
      const depth=y-earth.bottom+.4
      b('sunFoot',0,-depth/2-.09,-15.02,5.15,depth-.18,29.98)
      b('granite',0,-.09,-15,5.21,.18,30)
      for(const side of sides){
        const h=depth+5.28
        b('russet',side*3.6,5.28-h/2,-24.1,2.52,h,8.3)
        b('copings',side*3.61,5.39,-24,2.87,.35,8.7)
        for(let i=0;i<4;i++){
          const rise=1.1+i*1.02,off=side*(3.35+(3-i)*.76)
          b('sunFoot',off,(rise-depth)/2,-10.9-i*2.62,1.41,rise+depth,3.34,0,-side*.27)
          b('copings',off,rise,-10.9-i*2.62,1.5,.19,3.42,0,-side*.27)
        }
        b('shadowStone',side*2.4,1.95,-19.9,.75,4.21,.86)
        c('gilt',side*2.4,4,-19.9,.45,.52,.24,8)
      }
      b('ink',0,2.58,-29.4,5.14,5.25,.61)
      b('russet',0,5.46,-25,9.54,1.24,10.48)
      b('copings',0,6.13,-25,10.05,.27,10.86)
      for(let i=0;i<=12;i++){
        const a=(i+.5)*PI/13
        b(i===6?'chalk':'oatStone',2.33*cos(a),3.24+1.96*sin(a),-19.62,.67,.58,.85,0,0,a)
      }
      // 北洞作信号楼，南洞作转运棚。旧站上部仅保留值守室与锈蚀雨篷。
      const old=ctx.districtLayout.id.endsWith('east_old_station')
      if(u<0){
        const w=old?3.8:5.6,h=old?2.61:4.3
        b(old?'russet':'sunWall',-1.56,6.25+h/2,-25,w,h,5.92)
        k.add('pitchedRoof',{x:-1.56,y:6.25+h,z:-25,w:w+.44,d:6.35,h:old?1.26:1.91,mat:old?'slate':'aldenRoofOchre'})
        b('ink',-1.56,5.16+h,-22,w*.81,1.31,.19)
        for(const side of sides)b('cask',-1.56+side*w*.16,5.16+h,-21.91,.13,1.33,.13)
        c(old?'oldRail':'ironwork',2.5,8.65,-25,.097,.17,4.91,8)
        b(old?'oldRail':'wine',2.91,10.44,-25,1.61,.44,.18)
      }else{
        for(const side of sides)for(const z of [-27.99,-22.42])
          b('cask',side*3.82,7.71,z,.28,2.96,.27)
        b(old?'oldRail':'slate',0,9.18,-25,8.96,.27,6.8,.16)
        b('dado',0,7.52,-27.8,7.82,2.6,.42)
        for(const side of sides){
          b('oak',side*1.91,6.61,-25,2.82,.76,1.67)
          if(!old)b('cask',side*1.91,7.42,-25,2.12,.86,1.42)
        }
      }
    },u>0?PI:0)
    // 洞外路堤只在端头接高架。每六米的枕木和钢轨为一组，避免一次切掉整条铁道。
    for(let i=0;i<5;i++)streetPart(k,ctx,'bridge','rail/'+u+'/'+i,kit=>{
      const {b,model}=studio(kit,ctx),z=end+u*(3+i*6)
      model('street.transitProp.railSegment',{x,y,z,d:6,lod:1},()=>{
        for(const side of sides)b('ironwork',x+side*.82,y+.18,z,.13,.16,6)
        for(let j=-2;j<=2;j++)b('oak',x,y+.08,z+j*1.2,2.49,.16,.31)
      })
    })
  }
}

// 共用路灯负责梯顶。低端点灯照亮第一跑，庭院另在井沿和拱脚安铜灯。
const streetLamps={
  cathedral_square:[['procession',-2.65,6.33]],
  inner_cobble:[['bend',-11.69,.44],['bend',3,5.14]],
  bread_street:[['bath',-8.43,12.98],['flour',3.9,-3.52]],
  manor_hill:[['coach',.46,14.95],['lime',-3.06,2.74]],
  notary_lane:[['nib',-4.87,-2.61],['coin',9.7,4.12]],
  cross_market:[],
  academy_close:[['cloister',-1.88,6.44]],
  canteen_row:[['copper',-12.01,11.51],['kettle',11.8,7.14]],
  brick_dorms:[['linen',3.26,2.37],['entrance',2.37,15.46]],
  flour_works:[['race',6.24,-5.23],['race',-1.56,-6.87]],
  mill_ring:[['locks',2.41,17.91],['locks',-4.18,16.54],['cottage',2.97,10.68]],
  wheat_belt:[['lea',14.19,9.86],['furrow',8.8,1.57]],
  rail_yard:[['hall',-7.11,2.58],['subway',2.81,-2.48],['freight',15.17,2.85]],
  east_old_station:[['apron',-6.1,.27],['apron',-11.6,4.43]],
  hunters_gate:[['bailey',-5.36,-3.19]]
}
function lightStreets(k,ctx,block,byName){
  const {light}=studio(k,ctx)
  const plan=ctx.districtLayout
  const seen=plan.framing.filter(f=>f.asset.startsWith('street.streetLight')).map(f=>f.at)
  const near=(a,p,r)=>Math.abs(a.y-p.y)<2.5&&Math.hypot(a.x-p.x,a.z-p.z)<r
  function install(s,x,z,main){
    const y=s.elevation.y,p={x,y,z}
    if(!onSurface(s,p)||near(p,plan.spawn.at,1.68)||seen.some(a=>near(a,p,main?1.1:6.8)))return false
    if(plan.lots.some(l=>inRing(p,l.footprint)||l.door&&[l.door.threshold,l.door.outside].some(a=>near(a,p,1.38))))return false
    if(plan.connections.some(link=>[link.from.at,link.to.at].some(a=>near(a,p,link.width*.5+.16))))return false
    seen.push(p)
    const h=main?2.43:1.29
    const id=plan.id+'.wheatLamp.'+seen.length
    streetPart(k,ctx,'fixture',id,kit=>{
      const {b,c}=studio(kit,ctx)
      c('sunFoot',x,y+.21,z,.16,.27,.42,8)
      c('bronze',x,y+h/2,z,.066,.115,h,8)
      c('gilt',x,y+h-.25,z,.2,.13,.11,8)
      b('sun',x,y+h,z,.26,.4,.26)
      for(const u of sides)for(const v of sides)b('ironwork',x+u*.137,y+h,z+v*.137,.032,.49,.032)
      c('ironwork',x,y+h+.31,z,.043,.31,.23,6)
    },id)
    light(id,[x,y+h,z],main?0xffc284:0xffb875,main?1:.77,main?8.6:6,.014,1.7,
      {surface:s.id,main,kind:'lamp',drop:h,pool:main?3.95:2.63})
    return true
  }
  for(const [i,[name,x,z]] of streetLamps[block].entries())install(byName[name],x,z,i===0)
  for(const link of plan.connections){
    if(!link.steps&&link.kind!=='ramp')continue
    const line=link.steps?.anchors??link.centerline,first=line[0].y<line.at(-1).y
    const end=first?link.from:link.to,s=plan.surfaces.find(q=>q.id===end.surface)
    const p=end.at,q=first?line[1]:line.at(-2),dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz)
    if(len<.01||!s)continue
    for(const u of sides){
      const edge=u*(link.width/2+.38)
      if(install(s,p.x+(dz*edge-dx*.58)/len,p.z-(dx*edge+dz*.58)/len,false))break
    }
  }
}

// 广场以西，磨坊路绕过屋背，沿麦丘下到西引道。东侧园圃接拐角果园，
// 南侧收割后的矮田垄让出通往集市的扇阶。坐标是街区内米数，标高为垄顶。
function abbeyFarms(k,ctx,earth){
  const {b,c,at}=studio(k,ctx)
  function croft(x,z,y,w,d,yaw,grain,rows){
    earth.terrace(x,z,y,w*.65,d*.69,yaw,'sod')
    at(x,y,z,()=>{
      b('fallow',0,-.23,0,w,.54,d)
      for(let i=0;i<rows;i++){
        const t=x*.63+i*1.47,v=(i+.5)/rows-.5
        const h=grain==='olive'?.25+.1*cos(t):.42+.12*sin(t)
        const length=w*(.98-.35*v*v)-.33
        b(i%4===1&&grain==='corn'?'harvest':grain,.08*cos(t),.04+h*.5,v*d,length,h,d*.82/rows,
          0,.012*sin(t),.009*cos(t))
        if(grain!=='loam'&&ctx.lod>0)for(let j=-3;j<=3;j++)
          c(grain,length*j*.123,h+.02,v*d+.057*sin(j+t),.18,.36,.22+.08*sin(j+t),6)
      }
      // 顺坡外沿砌矮墙，留出收割车可通过的缺口。
      const edge=d/2+.16
      b('bankRock',-w*.08,-.48,edge,w*.81,1.42,.53)
      b('copings',-w*.08,.26,edge,w*.82,.13,.58)
      for(const u of sides)c('cask',w*(u*.39-.08),.4,edge,.09,.13,.84,6)
    },yaw)
  }
  for(const args of [
    [-34,-33.4,1.35,12.8,5.9,.19,'corn',7],[-31.62,-27.39,.48,10.43,4.9,.29,'harvest',5],
    [-27.94,-21.08,-.24,5.48,6.83,.21,'olive',6],[-27.15,-14.14,-1.03,5.29,4.42,.08,'corn',4],
    [-43.18,.67,-2.92,8.27,3.72,-.32,'harvest',4],[-42.27,6.59,-1.86,9.87,5.24,-.27,'olive',6],
    [-39.42,13.31,-1.08,10.91,5.42,-.46,'corn',6],
    [30.95,-28.61,1.06,12.21,6.12,-.6,'olive',6],[37.21,-21.71,.24,12.33,5.67,-.45,'harvest',6],
    [40.43,-14.7,-1.26,7.4,4.16,-.18,'corn',5],[34.16,-5.74,-2.31,5.41,4.83,.24,'olive',5],
    [36.85,10.56,-2.03,9.68,4.7,.36,'corn',5],[37.86,16.7,-1.13,11.61,5.09,.27,'loam',5],
    [24.55,30.53,-1.63,8.14,5.4,.68,'harvest',6],[-20.31,31.73,-2.7,8.33,4.43,-.44,'loam',4]
  ])croft(...args)

  // 土路本身带压实路芯和两侧车辙，下面用逐段变高的坎坡接到石床。
  function millRoad(width,points){
    for(let j=1;j<points.length;j++){
      const [x,y,z]=points[j-1],[X,Y,Z]=points[j]
      const span=Math.hypot(X-x,Z-z),pitch=Math.atan2(y-Y,span)
      const length=Math.hypot(span,Y-y),yaw=Math.atan2(X-x,Z-z)
      at((x+X)/2,(y+Y)/2,(z+Z)/2,()=>{
        b('loam',0,-.43,0,width+.46,.74,length+.41,pitch)
        b('towpath',0,-.14,0,width,.28,length+.24,pitch)
        for(const u of sides)b('fallow',u*width*.29,.017,0,.17,.042,length+.11,pitch)
        const n=Math.ceil(span/2)
        for(let i=0;i<n;i++){
          const t=(i+.5)/n,h=y+(Y-y)*t-earth.bottom
          b('scarp',0,(Y-y)*(t-.5)-h*.5-.29,span*(t-.5),width+.29,h,span/n+.14)
        }
        if(j>1)c('towpath',0,(y-Y)/2-.36,-span/2,width*.53,width*.66,.66,9)
      },yaw)
    }
  }
  millRoad(2.42,[[-42.9,.24,-27.39],[-38.35,-.64,-25.4],[-36.16,-1.28,-21.03],
    [-35.18,-2.32,-15.19],[-33.86,-3.04,-11.58]])
  millRoad(1.78,[[-38.48,-.66,-25.58],[-31.04,-.17,-23.43],[-25.25,.82,-25.32],
    [-21.04,2.91,-26.73]])
  millRoad(2.13,[[30.82,.31,-10.19],[34.61,-1.08,-10.61],[38.16,-2.65,-8.2],
    [37.88,-3.24,-3.17],[33.4,-2.59,-.64]])
  millRoad(1.92,[[26.68,-2.34,17.59],[28.46,-1.87,14.69],[27.32,-1.52,12.26]])
  for(const [x,y,z] of [[-32.47,.48,-27],[-41.6,-1.08,13.79],[39.14,-1.13,16.3]]){
    c('harvest',x,y+1.1,z,1.29,1.65,1.95,9)
    c('corn',x,y+2.69,z,.16,1.43,1.39,9)
    c('oak',x,y+3.21,z,.075,.12,1.08,7)
  }
}

// 面包街的两座作业院沿浴堂和折返巷的外墙收边。阶梯只接院内小高差，
// 四级主街的原踏面、门槛、路口全部留在院界以外。
function bakeryCourt(k,ctx,bottom){
  const {b,c,s,at}=studio(k,ctx)
  const piece=(id,draw)=>streetPart(k,ctx,'lot','bakery/'+id,draw)
  function sill(x,z,w,d,level,mat){
    const h=level-bottom
    b('sunFoot',x,level-h/2-.12,z,w,h,d)
    b(mat,x,level-.095,z,w+.03,.19,d+.03)
  }
  // 主阶两翼。左侧的铜洗缸接浴堂，右侧的柴窑嵌在甜饼铺下方。
  sill(-13.96,4.73,2.24,3.32,.36,'paving')
  sill(-7.21,4.73,4.04,3.32,.54,'fired')
  sill(-3.67,4.93,3.06,3,.66,'paving')
  sill(-4.58,8.21,4.8,3.6,.32,'towpath')
  sill(-.27,10.39,3.84,7.95,.33,'loam')
  sill(4.28,10.86,5.31,7.03,.78,'paving')
  for(const u of sides){
    b('copings',-13.95,.67,4.56+u*.89,1.99,.64,.19)
    b('copings',-13.95+u*.9,.67,4.56,.19,.64,1.63)
    c('brasswork',-13.95+u*.67,1.11,3.71,.08,.096,.42,7)
  }
  b('water',-13.95,.88,4.56,1.64,.06,1.64)
  prop(k,ctx,'wash',-13.91,.36,5.88,.56)
  piece('oven',kit=>{
    const {b,c}=studio(kit,ctx)
    b('russet',-7.26,1.21,4.42,3.62,1.38,2.37)
    b('copings',-7.26,1.27,5.62,3.84,.17,.46)
    b('ink',-7.34,1.71,5.62,1.41,.7,.11)
    b('sun',-7.34,1.43,5.69,1.12,.072,.041)
    for(let i=0;i<9;i++){
      const a=PI*(i+.5)/9
      b('fired',-7.34+.81*cos(a),1.62+.62*sin(a),5.61,.33,.26,.29,0,0,a-PI/2)
    }
    c('russet',-7.27,2.13,4.47,1.16,1.63,1.08,10)
    for(const u of sides){
      const x=-7.21+u*1.87
      b('oak',x,1.84,6.17,.15,2.64,.15)
      b('oak',x,3.47,4.69,.16,.23,3.17,.26)
      b('oak',x,1.98,3.31,.15,3.57,.15)
    }
    b('cask',-7.16,3.11,6.17,4.06,.24,.22)
    b('sunRoof',-7.08,3.66,4.79,4.26,.21,3.43,.26)
    b('brasswork',-7.08,3.18,6.42,4.29,.13,.15)
    b('russet',-6.72,4.08,4.12,.84,3.68,.89)
    for(const h of [5.48,5.99])b('copings',-6.72,h,4.12,1.07,.16,1.13)
    for(let j=0;j<3;j++)for(let i=0;i<5-j;i++)
      b('oak',-7.17+(i+j*.5-2)*.29,.67+j*.226,5.92,.25,.24,.71,0,.09*sin(i))
    prop(kit,ctx,'loaves',-8.56,1.36,5.66,.61)
  })
  for(let j=0;j<3;j++){
    const h=.15*(3-j)
    b('copings',-4.12,.32+h*.37,6.59+j*.32,1.23,h*.74,.36)
    b('copings',1.48-j*.32,.33+h/2,12.76,.36,h,1.68)
  }
  // 菜畦按作物留沟，蔬叶只在近处展开。两段石墙在晾架前给推车留口。
  for(const [x,z,w,d] of [[-6.66,8.13,.37,3.32],[-1.87,11.23,.4,3.12],[-.24,14,3.68,.4]]){
    b('sunFoot',x,.53,z,w,.75,d)
    b('copings',x,.94,z,w+.08,.13,d+.08)
  }
  for(const [i,[x,z,length]] of [[-5.92,8.17,2.92],[-5.18,8.57,2.15],[-3.02,8.36,2.74],
    [-1.38,8.91,3.88],[-.46,9.13,4.49],[.51,9.6,3.92]].entries()){
    b('loam',x,.47,z,.67,.33,length)
    for(let j=0;j<length/.53;j++){
      const p=z-length*.5+.21+j*.51
      s(i%3?'olive':'sod',x+.064*cos(j),.72,p,.27,.19+.084*cos(j+i),.25)
      if(ctx.lod>0)s(i%2?'sod':'olive',x-.12,.82,p,.13,.19,.14)
    }
  }
  piece('linen',kit=>{
    for(const [x,z] of [[-2.61,6.91],[1.14,11.39]])studio(kit,ctx).b('cask',x,1.9,z,.11,3.27,.11)
    washLine(kit,ctx,[-2.61,3.41,6.91],[1.14,3.41,11.39],6,['twill','linen','saffron','linen'])
  })
  // 东侧两幢连屋把背巷夹在挑檐和菜园之间。窄屋留木阁，宽屋沿墙晾面。
  for(const [i,z,w,h] of [[0,9.08,3.14,5.68],[1,12.52,3.66,3.72]]){
    piece('back/'+i,kit=>{
      const {at,b}=studio(kit,ctx)
      at(4.62,.78,z,()=>{
        b(i?'russet':'butter',0,h/2,0,w,h,4.28)
        for(const u of sides){
          b('oak',u*(w/2-.09),h/2,2.19,.16,h,.17)
          b('ink',u*w*.235,h-1.18,2.19,.86,1.26,.19)
          b(lamplit(ctx)?'stainedAmber':'brasswork',u*w*.235,h-1.18,2.29,.63,.94,.04)
          b('cask',u*w*.235,h-1.18,2.33,.07,1,.07)
          b('copings',u*w*.235,h-1.88,2.32,1.1,.13,.41)
        }
        kit.add('pitchedRoof',{y:h,w:w+.16,h:i?1.02:1.61,d:4.94,mat:i?'slate':'aldenRoofOchre'})
        b('oak',0,h-.12,2.16,w,.22,.35)
        if(!i){
          b('cask',0,2.86,2.19,w,.29,.4)
          b('dado',0,1.19,2.16,1.25,2.38,.22)
          b('wine',0,2.62,2.62,2.61,.13,1.17,.27)
        }else for(const u of sides)prop(kit,ctx,'flourBag',u*.53,0,2.61,.78)
      },-PI/2)
    })
  }
}

function hillside(k,ctx){
  const plan=ctx.districtLayout,block=plan.id.split('.').at(-1)
  const {b,c,r,at,light,lod,model}=studio(k,ctx)
  const byName=Object.fromEntries(plan.surfaces.map(s=>[s.id.split('.').at(-1),s]))
  const y=n=>byName[n].elevation.y
  const fit=(name,x,y,z,opt={})=>model(name,{x,y,z,remap:goldenStone,...opt},()=>{})
  const separate=(id,draw)=>streetPart(k,ctx,'lot',id,draw)
  const on=(n,name,x,z,yaw=0,scale=1,options={})=>{
    const tall=/^(nature\.tree|street\.(civicMonument|signage|transitProp|tradeSet))\./.test(name)
    if(!tall)return fit(name,x,y(n),z,{yaw,scale,...options})
    separate(n+'/'+name+'/'+x+'/'+z,kit=>studio(kit,ctx).model(name,
      {x,y:y(n),z,yaw,scale,remap:goldenStone,...options},()=>{}))
  }
  const tree=(n,x,z,kind='oak.a',size=.7)=>on(n,'nature.tree.'+kind,x,z,x*.19,size)
  const clothes=(id,...args)=>separate('linen/'+id,kit=>washLine(kit,ctx,...args))
  const trade=(n,name,x,z,yaw=0,q=.8)=>{
    if(name!=='lanternRack')return on(n,'street.tradeSet.'+name,x,z,yaw,q)
    streetPart(k,ctx,'fixture',n+'/'+name+'/'+x+'/'+z,kit=>{
      studio(kit,ctx).model('street.tradeSet.'+name,{x,y:y(n),z,yaw,scale:q,remap:goldenStone},()=>{})
    })
  }
  const goods=(n,name,x,z,q=1,yaw=0)=>prop(k,ctx,name,x,y(n),z,q,yaw)
  const hedge=(n,x,z,w,a=0)=>on(n,'nature.shrub.hedge',x,z,a,1,{w,h:.9,d:.74})
  // 矮连廊先砌直立门墩再起拱。按 w6 实测净宽留通道，拱腹高于人物与灯具。
  const archway=(n,x,z,w,h,d,yaw,kind='arcadeBay',bridgeSupport)=>{
    const rise=Math.max(0,(2.23-h*.478)/.522)
    streetPart(k,ctx,'lot','arch/'+n+'/'+x+'/'+z,kit=>{
      const {at,b,model}=studio(kit,ctx)
      at(x,y(n),z,()=>{
        if(rise>0)for(const u of sides)b('sunFoot',u*w*.448,rise/2,-d/2,w*.105,rise,d)
        model('arch.passageArch.'+kind+'.w6',{y:rise,w,h:h-rise,d,remap:goldenStone},()=>{})
      },yaw)
    },null,bridgeSupport)
  }
  const banner=(n,x,z,height,color='wine',kit=k)=>{
    const {b,c}=studio(kit,ctx)
    const v=y(n)
    c('bronze',x,v+height/2,z,.062,.124,height,8)
    c('gilt',x,v+height+.12,z,.02,.152,.32,6)
    b(color,x+.63,v+height-.76,z,1.24,1.15,.048,.09,.06)
    b('gilt',x+.64,v+height-.75,z+.08,.46,.46,.064,0,0,.77)
  }
  const parapet=(n,x,z,len,yaw,kind='stoneBalustrade')=>
    on(n,'street.fenceRail.'+kind+'.l4',x,z,yaw,1,{w:len,h:.94})
  const low=Math.min(...plan.bands)
  const channel=plan.backdrop.find(v=>v.kind==='water')
  const soil=channel?channel.height-.29:low-.38
  // 台基以屋基和街区边界为准。低岸另外留出渠道深度。
  const ring=plan.surfaces.flatMap(v=>v.outline).concat(plan.lots.flatMap(l=>l.footprint))
  const ext=key=>[Math.min(...ring.map(p=>p[key])),Math.max(...ring.map(p=>p[key]))]
  const [left,right]=ext('x'),[back,front]=ext('z')
  const cx=(right+left)/2,cz=(front+back)/2,rx=(right-left)/2,rz=(front-back)/2
  const earth=earthworks(k,ctx,block,soil,{cx,cz,rx,rz})
  // 摊铺和工作台底座填满预留孔，学院两块花圃、宿舍井和整列机车各自承托。
  for(const n of Object.keys(byName)){
    if(n==='express')continue
    const existing=n==='cloister'?2:n==='linen'?1:0
    for(const hole of byName[n]?.holes.slice(existing)??[]){
      const [a,,q]=hole
      const depth=y(n)-soil+1.06
      b(['awnings','draw','bend','bath','copper'].includes(n)?'cask':'sunFoot',(a.x+q.x)/2,y(n)-depth/2-.001,(a.z+q.z)/2,
        q.x-a.x+.018,depth,q.z-a.z+.018)
    }
  }
  // 近景悬挂件的支架落到对应路面；框景模型由 E2 以 layer 2 独立绘制。
  for(const f of plan.framing){
    if(!/foregroundFrame\.(archSpandrel|eaveCorner|lanternFront|canopyEdge)/.test(f.asset))continue
    const height=f.at.y-soil+1.2
    streetPart(k,ctx,'frame','support/'+f.at.x+'/'+f.at.z,kit=>{
      const {at,b}=studio(kit,ctx)
      at(f.at.x,f.at.y,f.at.z,()=>{
        const stone=f.asset.endsWith('archSpandrel')
        b(stone?'copings':'cask',0,-.12,0,4.25,.24,.23)
        for(const u of sides)b(stone?'sunFoot':'oak',u*1.98,-height/2,0,.21,height,.26)
      },f.yaw)
    })
  }
  // 三个互为方位锚的剪影：丘顶的双塔、风车丘的风翼和东路堤锅炉，不随街道朝向旋转。
  function distant(key,draw){
    const other=ctx.cityOverview?.labels?.['alden.d.'+key]
    if(!other||block===key)return
    const dx=other.x-plan.origin.x,dz=other.z-plan.origin.z
    for(const setback of [18,29,41]){
      const t=Math.min((rx+setback)/Math.max(.001,Math.abs(dx)),(rz+setback)/Math.max(.001,Math.abs(dz)))
      const x=cx+dx*t,z=cz+dz*t
      if(!earth.seat(x,z,6))continue
      const yaw=Math.atan2(-dx,-dz)
      if(block==='cathedral_square'&&key==='mill_ring'){
        // 远岸人家在路下，磨盘和风翼抬到屋脊之上。
        earth.terrace(-46,-30,.22,6.17,5.84,yaw,'fallow')
        at(-46,.22,-30,draw,yaw)
      }else{
        earth.terrace(x,z,low-1,10,9,yaw,'fallow')
        at(x,low-1,z,draw,yaw)
      }
      break
    }
  }
  distant('cathedral_square',()=>{
    b('sunWall',0,4,0,9,8,5.6)
    k.add('pitchedRoof',{y:8,w:9.6,d:6.1,h:2.6,mat:'aldenRoofOchre'})
    for(const u of sides){
      b('chalk',u*3.1,6,2.1,2.1,13,2.3)
      k.add('spire',{x:u*3.1,y:12.5,z:2.1,scale:[1.5,1.18,1.5]})
    }
  })
  distant('mill_ring',()=>{
    c('sunWall',0,4,0,1.16,2.7,9,9)
    k.add('spire',{y:8.5,scale:[1.67,.57,1.67]})
    for(let j=0;j<4;j++){
      const a=.43+j*PI/2
      b('oak',2.23*cos(a),7+2.23*sin(a),2.12,4.5,.16,.16,0,0,a)
      b('twill',2.77*cos(a),7+2.77*sin(a),2.1,3.26,.65,.11,0,0,a)
    }
  })
  distant('rail_yard',()=>{
    b('sunFoot',0,.36,0,7.4,1.18,5.6)
    b('sunWall',0,2.31,0,6.9,2.82,5.27)
    b('oak',0,3.74,0,7.28,.3,5.61)
    b('copings',0,3.99,0,6.86,.21,5.18)
    for(const x of [-2,0,2])b('brasswork',x,2.44,2.66,1.05,1.3,.11)
    fit('arch.chimneyStack.ironTriple.h12',0,-.3,0,{lod:1})
  })
  // 沿上坡一侧埋角石，桥洞和铁梯在下层活动区保持畅通。
  for(const link of plan.connections){
    if(['bridge','tunnel','ladder'].includes(link.kind))continue
    const points=link.steps?.anchors??link.centerline
    // 转弯内侧的扶手不可横切下一跑。逐段判断与相邻回头道的行人净距。
    const cutsTurn=(x,z,y)=>points.some((a,i)=>{
      if(!i)return false
      const b=points[i-1],dx=b.x-a.x,dz=b.z-a.z
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)))
      return Math.abs(a.y+t*(b.y-a.y)-y)<1.4&&Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<link.width*.39
    })
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz)
      if(len<.005)continue
      const x=(p.x+q.x)/2,z=(p.z+q.z)/2,yaw=Math.atan2(dx,dz)
      const top=(link.steps?q.y:Math.min(p.y,q.y))-.09
      const depth=top-soil+.95
      if(link.kind==='spiral'){
        const cap=Math.min(.65,depth*.33)
        b('bankRock',x,top-cap*.5,z,link.width-.12,cap,len+.11,0,yaw)
        b('scarp',x,top-(depth+cap)*.5,z,link.width-.19,depth-cap+.04,len+.16,0,yaw)
      }else b('sunFoot',x,top-depth/2,z,link.width-.12,depth,len+.11,0,yaw)
      // 扇阶额外的石翼从上口向下放宽，行走净宽完全留给共享梯面。
      if(link.kind==='fan'){
        const start=points[0].y,finish=points.at(-1).y
        const t=(q.y-start)/(finish-start)
        const flared=(link.id.endsWith('jubilee')?2.23:1.35)*(1-t)+.28
        for(const u of sides){
          const cx=u*(link.width/2+flared/2-.012)
          at(x,q.y,z,()=>{
            b('sunWall',cx,-depth/2-.017,0,flared+.04,depth,len+.048)
            b('copings',cx,-.056,0,flared+.05,.12,len+.017)
            b('brasswork',u*(link.width*.5+flared-.085),.011,0,.052,.026,len+.012)
            if(i%5===1){
              const edge=u*(link.width*.5+flared-.09)
              c('sunFoot',edge,.24,0,.129,.17,.52,8)
              c('gilt',edge,.527,0,.092,.147,.074,8)
            }
          },yaw)
        }
      }
      if(link.id.includes('.c.concourse')){
        // 相邻两段共用折角法线，扶手随连续的弯阶接向站台。
        const edge=(j,u,h)=>{
          const a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)]
          const dx=b.x-a.x,dz=b.z-a.z,f=u*link.width*.47/Math.hypot(dx,dz)
          return [points[j].x+f*dz,points[j].y+h,points[j].z-f*dx]
        }
        for(const u of sides){
          r('brasswork',edge(i-1,u,.87),edge(i,u,.87),.052)
          if(i===1)r('oak',edge(0,u,0),edge(0,u,.9),.08)
          if(i%4===0||i===points.length-1)r('oak',edge(i,u,-.2),edge(i,u,.9),.08)
        }
      }else if(link.width<2.6||link.kind==='ramp'||link.kind==='arc'){
        const dist=link.width*.48
        for(const u of sides){
          const ox=u*dist*dz/len,oz=-u*dist*dx/len
          if(link.kind==='ramp'&&(cutsTurn(p.x+ox,p.z+oz,p.y)||cutsTurn(q.x+ox,q.z+oz,q.y)||
            cutsTurn(x+ox,z+oz,(p.y+q.y)*.5)))continue
          r('brasswork',[p.x+ox,p.y+.85,p.z+oz],[q.x+ox,q.y+.85,q.z+oz],.047)
          if((!link.steps&&len>1.5)||i%4===1||i===points.length-1)
            c('sunFoot',p.x+ox,p.y+.35,p.z+oz,.062,.093,1.02,7)
        }
      }
    }
  }
  earth.landscape()
  causeways(k,ctx,earth)
  lightStreets(k,ctx,block,byName)
  streetScenes(k,ctx,block,y,separate)
  switch(block){
    case 'cathedral_square':
      abbeyFarms(k,ctx,earth)
      // 素石礼庭中只嵌一块日晷石。局部 2m 是 marble 的单个 UV 周期。
      at(0,y('gnomon'),-.125,()=>{
        b('copings',0,-.036,0,2.19,.084,2.19)
        b('brasswork',0,-.012,0,2.05,.048,2.05)
        b('aldenFloorSun',0,0,0,2,.036,2)
      },0,[2,1,2])
      for(const u of sides){
        archway('procession',u*10.7,4.3,4.8,4.72,2.25,-u*.43)
        separate('rose/banner/'+u,kit=>banner('rose',u*6.6,-9,4.9,'wine',kit))
        parapet('palms',u*5.55,17.2,3.18,0)
        on('gnomon','nature.shrub.flowerBed',u*4.94,.26,u*1.27,.91)
        // 贴着弧阶两侧的台缘放样，保留中央净宽。
        for(const link of plan.connections.filter(c=>c.id.endsWith('petal'+u))){
          link.steps.anchors.forEach((p,i)=>{
            if(i%4)return
            c('chalk',p.x+u*1.69,p.y+.23,p.z,.22,.32,.71,8)
            c('gilt',p.x+u*1.69,p.y+.62,p.z,.14,.23,.12,8)
          })
        }
      }
      break
    case 'inner_cobble':
      for(const [x,z,yaw] of [[-18,-7.65,-.41],[-9,-4.65,-.27],[1,-2.9,-.03],[8,-3.98,.24],[16,-6.97,.47]])
        archway('arcade',x,z,4.06,4.07,1.46,yaw)
      trade('cellars','bookStall',-11,9.81,2.8,.71)
      trade('bend','lanternRack',18,-1.67,.55,.76)
      tree('bend',-13,3.75,'oak.b',.59)
      on('cellars','street.drainage.gutterCover',4,11.6)
      break
    case 'bread_street':
      bakeryCourt(k,ctx,earth.bottom)
      for(const [n,x,z] of [['bath',-14,14],['kiln',-7,-1],['flour',2,-3.68],['bells',9,-11]]){
        goods(n,'flourBag',x,z,.79)
        goods(n,'loaves',x+.87,z,.85)
      }
      trade('bath','drying',-8,8,.36,.76)
      trade('kiln','cornerClutter',-12.7,1,-.62,.74)
      on('flour','street.drainage.heatGrate',7,-2.62)
      tree('bells',17,-11,'oak.a',.54)
      break
    case 'manor_hill':
      archway('coach',0,22.4,6.85,6.2,2.7,0,'single')
      on('spray','street.civicMonument.fountainTiered.m',0,-5,0,.75)
      for(const u of sides){
        hedge('lime',u*6,2,4)
        hedge('belvedere',u*9,-12.24,2.7,.25*u)
        parapet('spray',u*9.3,-3.19,5,0,'ironRail')
        tree('coach',u*6.49,14.87,'cedar.b',.64)
        on('lime','nature.shrub.flowerBed.m',u*9.9,4.28)
      }
      on('coach','street.transitProp.wagon',-7.7,17.4,.43,.83)
      break
    case 'notary_lane':
      on('balance','street.civicMonument.scaleStatue',4.35,-5.2,-.81,.78)
      on('nib','street.signage.posterColumn',-6.59,-2.57)
      trade('coin','grainScale',9.9,-1.6,-.4,.74)
      tree('coin',7,4,'oak.c',.54)
      parapet('balance',5,-1.69,4.6,-.17)
      break
    case 'cross_market':
      for(const [i,[x,z]] of [[-2.7,-4.17],[5,-4.23],[-5,4],[2,4]].entries()){
        on('awnings','street.tradeSet.stallCanopy'+(i%2?'.m':''),x,z,i<2?0:PI,.91,
          {remap:{canvas:['brocade','linen','canvas','velvet'][i]},tint:[0xffc681,0xe58474,0x94c9c0,0xe8aa72][i]})
        separate('sheaf/'+i,kit=>shocks(kit,ctx,x+1.33,.9,z,1))
      }
      on('sheaf','street.signage.posterColumn',-18.4,-1)
      trade('wick','lanternRack',11,3.66,-2.6)
      trade('draw','bookStall',.78,-15.1,.1,.7)
      trade('ale','cartRepair',-8.35,13,.42,.84)
      for(const x of [-20.1,-18.5])b('oak',x,-1.59,11.9,.49,.41,2.84,0,-.23)
      clothes('market',[-4,3.42,-4],[4.9,3.42,-4],9,['saffron','wine','twill'])
      break
    case 'academy_close':
      for(const u of sides){
        const x=u*4.3
        b('sunFoot',x,-2.09,0,5.43,4.14,6.01)
        b('sod',x,-.09,0,5.12,.29,5.82)
        for(const z of u===1?[-1.81,1.67]:[1.67])on('cloister','nature.shrub.flowerBed.m',x,z,0,1,{w:3.33})
        archway('cloister',u*8.4,6,4,4.32,2.42,PI/2)
        archway('cloister',u*8.4,-4.97,4,4.32,2.42,PI/2)
      }
      on('cloister','street.civicMonument.sundialDais.m',-4.46,0,0,.69)
      tree('cloister',4.37,.6,'oak.a',.7)
      trade('script','bookStall',16.9,6.26,PI,.65)
      archway('gate',0,-16.9,6.3,6.14,2.7,0,'single')
      break
    case 'canteen_row':
      trade('kettle','grainScale',12,5.7,-PI/2,.72)
      trade('slates','bookStall',-.57,-8.68,-.3,.74)

      goods('kettle','porridge',15.87,4,.76)
      clothes('sheets',[-8,3.51,11.8],[5,6.71,6.5],10)
      clothes('aprons',[-4,9.37,-10.46],[4,7.48,6.4],12,['twill','olive','twill'])
      // 折返阶的内侧是一块厨房香草园，东端贴住洗衣房，西侧留出排水沟。
      for(const [i,x] of [-5.74,-3.27,-.8].entries()){
        const h=.51+i*.41
        b('bankRock',x,h/2-1.52,2.38,2.48,h+2.84,7.1)
        b('loam',x,h-.02,2.38,2.47,.31,7.07)
        for(const u of sides)b('copings',x,h+.19,2.38+u*3.39,2.49,.26,.37)
        for(let j=0;j<3;j++)fit(j===i?'nature.shrub.flowerBed':'nature.shrub.hedge',
          x,h+.12,.42+j*1.96,{w:1.92,d:1.37,h:.46+.12*j,yaw:.08*sin(i+j)})
      }
      break
    case 'brick_dorms':
      b('sunFoot',0,-.94,-.5,4.08,1.87,3.08)
      on('linen','street.civicMonument.wellHouse',0,-.64,0,.74)
      for(const [i,[x,z,h]] of [[0,9.17,2.39],[-8.12,3.79,2.18],[4.86,-6.21,5.23]].entries()){
        streetPart(k,ctx,'fixture','linen.'+i,kit=>{
          const {b,r}=studio(kit,ctx)
          // 挑灯落在拱口侧柱、洗衣架和二楼廊边，上一层让视时仍有可见的支点。
          const dx=i===0?-2.65:i===1?.9:1.14
          b('cask',x+dx,(h+.39)/2,z,.15,h+.39,.15)
          r('oak',[x+dx,h+.31,z],[x,h+.31,z],.105)
          r('oak',[x+dx,h-.42,z],[x+dx*.4,h+.31,z],.093)
          r('ironwork',[x,h,z],[x,h+.38,z],.039)
          kit.add('lantern',{x,y:h,z,scale:.63,lights:false})
        },'linen.'+i)
        light('linen.'+i,[x,h,z],0xffc78d,.85,7.6,.016,2,{kind:'lamp',main:false,drop:i===2?h-3:h,pool:3.2})
      }
      // 三跨拱墩和上层过道一同让视，避免切走木廊后留下孤立石台。
      for(const x of [-6.57,0,6.57])archway('linen',x,13,6.65,2.89,4,0,'single',byName.lintel.id)
      // 侧灯挑出墙角，下支座随院外阶墙保留。
      b('oak',9.78,1.49,12.96,.24,2.98,.24)
      b('oak',9.31,2.86,12.96,1.18,.17,.18)
      clothes('blankets',[-10.9,5.3,-5.74],[6.4,5.33,-8.35],12)
      clothes('gowns',[-10.9,8.12,-3.72],[9.77,8.11,-8.65],14,['twill','linen','berry'])
      // 井东为药草架，北廊下靠墙摆洗衣盆，中间保留担架直行带。
      on('linen','nature.shrub.flowerBed',7.24,-4.89,.09,.85)
      goods('linen','wash',-4.8,-5.31,.9)
      goods('linen','roll',-5.68,-5.36,.83)
      trade('linen','drying',-5.3,6.75,1.95,.91)
      separate('linen/rinse',kit=>{
        const {b}=studio(kit,ctx)
        b('oak',-7.22,1.13,.65,.16,2.32,.16)
        washLine(kit,ctx,[-7.22,2.23,.65],[-7.22,2.23,3.79],4,['linen','twill','olive'])
        prop(kit,ctx,'wash',-6.99,0,3.33,.71)
        prop(kit,ctx,'roll',-6.96,0,4.54,.76)
      })
      separate('linen/herbalist',kit=>{
        const {b}=studio(kit,ctx)
        for(const z of [3.69,5.76])for(const x of [7.52,8.23])b('oak',x,.36,z,.12,.72,.12)
        b('cask',7.88,.73,4.7,1.08,.13,2.62)
        for(const [i,z] of [3.87,4.62,5.46].entries())
          prop(kit,ctx,i===1?'mortar':'herbs',7.86,.79,z,.42+i*.06,1.45)
        prop(kit,ctx,'herbs',6.94,0,5.82,.79)
      })
      on('linen','nature.shrub.flowerBed',8.3,6.91,-.08,1.1)
      goods('linen','wash',4.72,-3.94,.78)
      goods('linen','roll',5.79,-3.89,.88)
      on('entrance','street.transitProp.rickshaw',-3.62,18.56,.49,.75)
      break
    case 'flour_works':
      raceWheels(k,ctx,y('wharf'))
      // 酒馆背水一面沿原屋基放阶脚、压顶与防撞桩。护脚没入渠面以下。
      at(11,0,9,()=>{
        b('bankRock',0,-2.47,-2.95,7.51,1.28,6.12)
        b('copings',0,-1.83,-2.92,7.58,.21,6.19)
        for(const x of [-3.24,0,3.24]){
          b('sunFoot',x,-1.25,-5.42,.72,1.67,.69)
          b('copings',x,-.44,-5.43,.81,.21,.85)
          c('cask',x,-2.12,-6.11,.14,.22,1.89,8)
          c('ironwork',x,-1.31,-6.11,.17,.19,.13,8)
        }
      },-PI/12)
      trade('weigh','unloading',-11,13.2,-.45,.8)
      trade('south','grainScale',7.7,14.77,.68,.78)
      on('wharf','street.mooring.ring',-6.37,.88)
      on('race','street.transitProp.wagon',5.1,-10.5,1.46,.83)
      goods('hoist','switchLever',-21.51,-.53,.93)
      break
    case 'mill_ring':
      // 塔门东侧先卸袋再过筛，踏步至门槛的斜线留给挑夫。
      separate('summit/unload',kit=>{
        const {b,at}=studio(kit,ctx)
        at(2.94,y('summit'),2.01,()=>{
          for(const u of sides)b('oak',u*.72,.071,0,.18,.14,1.28)
          for(let i=-2;i<=2;i++)b('cask',0,.19,i*.24,2.03,.1,.22)
          prop(kit,ctx,'flourBag',-.62,.24,.19,.75,.41)
          prop(kit,ctx,'flourBag',.07,.24,-.14,.93,-.19)
          prop(kit,ctx,'sheaf',.65,.24,.19,.61)
        },.09)
      })
      // 磨塔两侧小晒台，避开南梯到门口及东盘道。
      for(const u of sides)separate('summit/sieve/'+u,kit=>{
        const {b}=studio(kit,ctx)
        const x=u<0?-4.08:4.42,z=u<0?-.92:-1.69
        for(const dx of [-.41,.41])for(const dz of [-.85,.85])
          b('oak',x+dx,7.46,z+dz,.104,.54,.104)
        b('cask',x,7.75,z,1.07,.14,2.12)
        for(const s of sides){
          b('oak',x+s*.49,7.89,z,.09,.18,2.05)
          b('oak',x,7.89,z+s*1.01,1.06,.18,.09)
        }
        b(u===1?'corn':'harvest',x,7.87,z,.94,.14,1.98)
        prop(kit,ctx,'flourBag',x*.93,7.2,z+1.54,.68,u*.61)
      })
      // 顺盘道内圈升高，在三跑的空隙里露出麦畦和草脊。台缘退到扶手以下。
      for(const [x,z,h,w,d,a,mat] of [
        [12.1,5.4,.12,2.58,3.61,.44,'sod'],[12.89,-1.35,.76,2.51,4.51,-.16,'fallow'],
        [10.24,-6.39,1.13,2.87,3.21,-.62,'sod'],[-8.43,-5.08,2.03,2.87,4.14,.33,'loam'],
        [-8.1,1.41,2.84,2.9,3.06,-.21,'sod'],[-5.41,4.4,3.53,2.94,2.08,-.52,'bankRock']
      ]){
        earth.terrace(x,z,h,w,d,a,mat)
        if(mat==='fallow')at(x,h,z,()=>{
          for(const u of sides)b(u===1?'corn':'harvest',u*.76,.18,0,1.17,.38,5.41)
        },a)
        if(mat==='sod')fit('nature.shrub.grassTuft',x,h-.02,z,{lod:1,scale:1.13,yaw:a})
      }
      for(const u of sides){
        const x=u*2.95
        b('cask',x,4.15,-12.42,.13,3.53,.13)
        c('gilt',x,6,-12.42,.09,.13,.31,6)
      }
      clothes('mill',[-3,5.85,-12.42],[3,5.85,-12.42],4,['twill','linen'])
      // 下游弯岸在回望时接住水面，纤道边的木桩、柳树和草垛避开上桥口。
      for(const [x,z,yaw,kind] of [[-20,29,.08,'willow'],[-10,29.1,-.18,'quay'],[-.4,30.8,-.13,'reed'],[20,31,-.23,'hay']]){
        earth.terrace(x,z,-.22,6.34,3.04,yaw,kind==='quay'?'fallow':'sod')
        at(x,-.22,z,()=>{
          if(kind==='willow'||kind==='reed'){
            b('bankRock',0,-.61,-2.28,10.1,1.42,1.07,.23)
            for(const u of sides)fit('nature.shrub.grassTuft',u*2.79,.08,-2.12,{lod:1,scale:1.5+.35*u})
            return
          }
          b('bankRock',0,-.67,-2.48,10.44,1.6,.69)
          b('copings',0,.14,-2.48,10.6,.18,.84)
          for(const u of sides){
            c('cask',u*4.44,-.34,-2.96,.14,.23,2.41,7)
            c('ironwork',u*4.44,.69,-2.96,.19,.19,.19,7)
          }
          r('ropeHemp',[-4.44,.65,-2.96],[0,.33,-2.96],.049)
          r('ropeHemp',[0,.33,-2.96],[4.44,.65,-2.96],.049)
          if(kind==='quay'){
            b('oak',.4,.11,-.87,4.72,.24,2.62)
            for(const u of sides)prop(k,ctx,'flourBag',.35+u*.73,.23,-.62,.81)
          }else{
            c('harvest',.38,.75,-.27,1.42,1.59,1.56,10)
            c('corn',.38,2.04,-.27,.19,1.62,1.1,10)
          }
        },yaw)
      }
      separate('locks/willow',kit=>studio(kit,ctx).at(-20,-.22,29,()=>{
        studio(kit,ctx).model('nature.tree.willow.a',{x:-1.34,y:-.15,z:.47,lod:1,scale:.86,remap:goldenStone},()=>{})
      },.08))
      separate('locks/sheaves',kit=>shocks(kit,ctx,1,0,19.6,4))
      goods('cottage','millstone',2.76,8,.92)
      on('locks','nature.waterFeature.spring.h15',-2.41,20.38,0,.83)
      break
    case 'wheat_belt':
      // 东田埂在桥头向东分叉，柳树和麦架分别退到两侧，不占中间的运粮道。
      for(const [n,x,z,kind,size,sx,sz,yaw] of [
        ['store',-18,1,'willow.a',.81,-16.31,1.86,-.18],
        ['barley',-9.45,6.67,'willow.b',.62,-7.18,7.91,-.37],
        ['furrow',8.34,-.76,'willow.a',.73,10.44,-.96,.23],
        ['lea',23.86,6.23,'willow.b',.68,14.78,7.43,-.26]
      ]) {
        tree(n,x,z,kind,size)
        separate('sheaves/'+n,kit=>shocks(kit,ctx,sx,y(n),sz,3,yaw))
      }
      for(const [x,z,w,d,a,mat] of [[-19,17,6.8,3.4,-.14,'corn'],[-22,-17,4.6,3.2,.42,'olive'],
        [20,-10,5.8,3.8,-.41,'harvest'],[24,18,5.3,3.2,.21,'loam']]){
        earth.terrace(x,z,-.42,w,d,a,mat==='olive'?'sod':'fallow')
        at(x,-.42,z,()=>{
          for(let j=-2;j<=2;j++){
            const width=w*(1.66-.12*Math.abs(j))
            b(mat,0,.16,j*d*.29,width,.37,d*.23,.05,0,j*.015)
            if(lod&&mat==='corn')for(let i=-5;i<=5;i++)c('harvest',width*i/12,.47,j*d*.29,.22,.38,.54+.2*sin(j+i),6)
          }
          if(mat==='corn'){
            b('oak',1,1.04,0,.13,2.4,.13)
            b('twill',1,1.97,0,1.55,.24,.25,0,0,.23)
            c('harvest',1,2.33,0,.22,.46,.27,7)
          }
          if(mat==='loam')shocks(k,ctx,-.53,.27,.51,3)
        },a)
      }
      on('landing','street.mooring.bollard',2.2,11.21)
      break
    case 'rail_yard':
      for(const z of [-6,0,6]){
        b('sunFoot',8.5,-2.5,z,9.16,1.98,6.12)
        archway('subway',4,z,6.08,5.96,9,-PI/2,z===0?'single':'embankment',byName.express.id)
      }
      for(const z of [-12,12])streetPart(k,ctx,'lot','abutment/'+z,kit=>{
        studio(kit,ctx).b('sunWall',8.5,.59,z,8.83,7.42,6.06)
      },null,byName.express.id)
      // 补板与轨道随高架退出。车身单列为轨道子件，人在站台上时也能独立让视。
      streetPart(k,ctx,'lot','express/stock',kit=>{
        const {b,model}=studio(kit,ctx)
        for(const [a,,q] of byName.express.holes??[])
          b('rivetSteel',(a.x+q.x)/2,y('express')-.151,(a.z+q.z)/2,q.x-a.x+.018,.3,q.z-a.z+.018)
        for(let j=-2;j<=2;j++)
          model('street.transitProp.railSegment',{x:10,y:y('express'),z:j*6,remap:goldenStone},()=>{})
      },null,byName.express.id)
      {
        const stock=plan.id+'/express/stock'
        const draw=kit=>studio(kit,ctx).model('street.transitProp.locomotive',
          {x:10,y:4.78,z:-.3,yaw:PI,scale:1.12,remap:goldenStone},()=>{})
        if(ctx.motion)ctx.motion({id:stock+'/engine',pivot:[0,0,0],draw,update(group){
          if(group.userData.cutKind)return
          group.userData.cutKind='lot'
          group.parent?.getObjectByName?.(stock)?.add(group)
        }})
        else draw(k)
      }
      railCut(k,ctx,earth,10,y('express'),0,12)
      trade('freight','unloading',21.4,2.81,1.34,.88)
      trade('hall','cornerClutter',-9.4,-9,.26,.69)
      // 站房整件退场时保留候车厅地坪，门前留出检票通道。
      b('sunFoot',-15.14,-1.54,-5.1,8.4,3,11.54)
      // 候车厅的暗木地板，铜边与门垫齐平。站房让视后仍看得出大厅和出入口。
      for(let i=0;i<24;i++){
        const z=-10.62+i*.48
        b(i%5===1?'fenceBlue':'ink',-15.14,-.05,z,8.36,.10,.466)
      }
      for(const z of [-9.12,-6.77,-3.23,-.9]){
        b('ironwork',-15.14,.008,z,8.34,.026,.13)
        b('brasswork',-15.14,.024,z,8.34,.012,.034)
      }
      b('fenceBlue',-11.92,.014,-5,1.89,.032,3.43)
      for(const u of sides)b('gilt',-11.92,.037,-5+u*1.52,1.78,.015,.079)
      trade('hall','unloading',-10.25,-1.62,PI/2,.64)

      break
    case 'east_old_station':
      for(let j=-1;j<=2;j++){
        const z=1-j*4.23
        b('sunFoot',13,-3.54,z,6.23,2.24,4.33)
        archway('drain',10,z,4.26,3.74,6,-PI/2,j===0?'embankment':'single')
        if(j)streetPart(k,ctx,'lot','culvert/'+j,kit=>studio(kit,ctx).b('ink',13.36,-.64,z,.47,3.48,4.19))
        fit('street.drainage.outlet',9.87,-1.9,z-1.53,{yaw:-PI/2})
      }
      // 三段轨枕完全铺在 signal 的 18 米桥板上。与板同步，信号机另按遮挡退场。
      streetPart(k,ctx,'bridge','signal/track',kit=>{
        for(let i=-1;i<2;i++)studio(kit,ctx).model('street.transitProp.railSegment',
          {x:13,y:y('signal'),z:i*6-2,remap:goldenStone},()=>{})
      },null,byName.signal.id)
      railCut(k,ctx,earth,13,y('signal'),-2,6)
      separate('signal/mast',kit=>prop(kit,ctx,'signal',11.37,y('signal'),4.73,1.61))
      separate('apron/mast',kit=>prop(kit,ctx,'signal',-2,y('apron'),-4.36,1.53))
      goods('apron','grate',-4.9,3.35,.94)
      // 旧站改作修车院，门前留一条从货仓绕到渠阶的弧形通道。
      trade('apron','cartRepair',-13.43,.46,.68,.86)
      trade('apron','unloading',-7.6,-4.81,.12,.78)
      // 旧枕木堆在信号臂南侧，接向车轮维修架的两道铁槽埋入铺石。
      separate('apron/sleepers',kit=>{
        const {at,b}=studio(kit,ctx)
        at(-3.63,y('apron'),-2.31,()=>{
          for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
            const z=(i-(3-j)*.5)*.39
            b(i%2?'cask':'oak',.09*sin(i+j),j*.26+.13,z,2.76,.25,.36)
            for(const s of sides)b('oldRail',s*.93,j*.26+.26,z,.16,.036,.31)
          }
          prop(kit,ctx,'switchLever',1.94,0,-.06,.62,-.65)
        },.29)
      })
      for(const u of sides){
        at(-8.54,y('apron'),.89,()=>{
          b('sootTile',0,.007,u*.71,7.48,.023,.31)
          b('oldRail',0,.024,u*.71,7.48,.017,.091)
          for(let j=0;j<6;j++)b('ironwork',j*1.36-3.4,.026,u*.71,.11,.026,.28)
        },-.24)
      }
      separate('apron/oil',kit=>{
        const {c}=studio(kit,ctx)
        for(const [x,z,h] of [[-10.25,5.13,.84],[-9.61,5.86,.99],[-10.49,6.04,.71]]){
          c('ironwork',x,h/2,z,.39,.39,h,10)
          for(const p of [.15,.79])c('oldRail',x,h*p,z,.42,.42,.063,10)
          c('brasswork',x+.16,h+.03,z,.08,.08,.072,7)
        }
      })
      separate('apron/clock',kit=>prop(kit,ctx,'stationClock',-13.87,y('apron'),-4.68,.81,.17))
      separate('apron/axles',kit=>{
        const {at,b}=studio(kit,ctx)
        at(-2.09,y('apron'),5.79,()=>{
          for(const u of sides)b('oak',u*.76,.14,0,.29,.28,1.64)
          for(let j=0;j<3;j++){
            const z=(j-1)*.46
            b('oldRail',0,.41,z,2.24,.23,.17)
          }
          prop(kit,ctx,'railWheel',-.34,.52,0,.74)
          prop(kit,ctx,'railWheel',.32,.52,.36,.62)
        },-.48)
      })
      on('drain','street.drainage.rainWell',6,-4)
      on('apron','nature.rockSet.rubble',-17.78,-5.64,1.3,.75)
      break
    case 'hunters_gate':
      archway('bailey',-12,0,7.79,5.95,7.1,PI/2,'single')
      b('sunFoot',-15.9,-2.13,0,7.8,4.21,7.88)
      for(const u of sides){
        streetPart(k,ctx,'lot','bailey/'+u,kit=>{
          const {b}=studio(kit,ctx)
          b('sunWall',-16.15,1.34,u*9.75,5.98,8.7,10.1)
          for(let j=0;j<5;j++)b('sunFoot',-18.54,6.48,u*(5+j*2.04),.94,.97,1.16)
          banner('patrol',-15.65,u*7.29,5.5,'wine',kit)
        })
      }
      // 墙脚马料棚夹在马厩道与东坡之间，不截断运粮坡道。
      b('bankRock',.65,-1.79,9.5,5.64,2.42,2.95)
      b('fallow',.65,-.54,9.5,5.71,.28,2.93)
      separate('stable/fodder',kit=>{
        const {b}=studio(kit,ctx)
        for(const u of sides)for(const v of sides)
          b('oak',.65+u*2.42,.64-v*.23,9.5+v*1.15,.16,2.13-v*.46,.16)
        b('corn',.65,1.76,9.5,5.53,.26,2.98,.2)
        b('cask',.65,.14,8.38,5.03,1.14,.23)
        shocks(kit,ctx,.16,-.4,9.21,6)
        for(const x of [2.14,2.78])prop(kit,ctx,'flourBag',x,-.4,10,.69)
      })
      trade('stable','cartRepair',-10.45,14,.34,.81)
      // 城门到马厩保留直行带，井边系马，军械库一侧交还猎具。
      separate('bailey/tack',kit=>{
        const {b,r}=studio(kit,ctx)
        for(const x of [.34,2.96])b('oak',x,.58,5.61,.19,1.19,.19)
        b('cask',1.65,1.02,5.61,3.13,.18,.19)
        for(const x of [.64,.81,1.76]){
          r('ropeHemp',[x,1.13,5.46],[x+.17,.4,5.3],.048)
          r('ropeHemp',[x,1.13,5.46],[x,1.07,5.78],.05)
        }
        prop(kit,ctx,'sheaf',2.54,0,6.32,.78)
        prop(kit,ctx,'sheaf',1.78,0,6.63,.67)
      })
      separate('bailey/hunters',kit=>{
        prop(kit,ctx,'hunterRack',-1.04,0,-6.97,.99,1.34)
        prop(kit,ctx,'trap',-.18,0,-5.49,.8)
        prop(kit,ctx,'bounty',1.54,0,-7.48,.81,.27)
      })
      on('bailey','street.transitProp.wagon',6.67,3.26,-1.28,.74)
      goods('trophy','bounty',4.23,-16.15,1.1)
      trade('bailey','lanternRack',8.46,2.67,-1.4,.77)
      break
  }
  return true
}

function raceWheels(k,ctx,quay){
  const {b,r,model}=studio(k,ctx)
  const y=quay+1.47
  for(const [i,x] of [-11.7,-8.23,-4.76].entries()){
    // 槽心压在轮轴下，近岸从 z=1.04 起，不占低纤道（最南端 z=1）。
    model('nature.waterFeature.millRace.h15',{x,y:quay-.72,z:2.96,w:2.72,h:1.51,d:3.84},()=>{})
    b('sunFoot',x,quay-1,4.18,1.23,2.27,1.81)
    for(const u of sides)r('cask',[x+u*.92,quay,4.24],[x,y,3.33],.17)
    // 每轮一榀独立桁架，旧满铺木顶挡住回望的水轮和对岸。
    streetPart(k,ctx,'lot','millTruss/'+i,kit=>{
      const {b,r}=studio(kit,ctx)
      for(const u of sides){
        const leg=x+u*1.44
        b('cask',leg,quay+1.47,5,.25,5.36,.25)
        b('oak',leg,quay+4.17,.4,.28,.37,10.58)
        r('cask',[leg,quay+2.82,5],[leg,quay+4.18,3.2],.11)
        b('ironwork',leg,quay+3.97,5,.32,.27,.31)
      }
      for(const z of [-4.48,2.96,5])b('oak',x,quay+4.4,z,3.43,.25,.26)
    })
    motion(k,ctx,'race.'+i,[x,y,2.95],(kit,t)=>{
      const {o,r,b,c}=studio(kit,ctx)
      for(const u of sides)o('oak',0,0,u*.43,1.57,.097)
      c('bronze',0,0,0,.23,.23,.48,9)
      for(let j=0;j<12;j++){
        const a=j*tau/12+t*.37
        r('cask',[0,0,0],[1.59*cos(a),1.59*sin(a),0],.067)
        b('oak',1.6*cos(a),1.6*sin(a),0,.44,.11,1.18,0,0,a)
      }
    },(g,t)=>{g.rotation.z=t*.37})
  }
}

// 以铺位、屋基和院墙为锚。整件让视，桌上物与承托件始终同进同出。
function streetScenes(k,ctx,block,y,separate){
  const piece=(name,x,h,z,yaw,draw)=>separate('street/'+name,kit=>{
    const local=studio(kit,ctx)
    local.at(x,h,z,()=>draw({...local,kit,
      item:(id,x,y,z,scale=1,yaw=0)=>prop(kit,ctx,id,x,y,z,scale,yaw)}),yaw)
  })
  // 低货盘和车轮紧贴铺位，棚顶和立柱单独退让。
  const tray=(x,z,yaw,draw)=>{
    const p=studio(k,ctx)
    p.at(x,0,z,()=>draw({...p,item:(id,x,y,z,scale)=>prop(k,ctx,id,x,y,z,scale)}),yaw)
  }
  const person=(n,x,z,color,style,flip=1,size=1)=>bystander(k,ctx,x,y(n),z,color,style,size,flip)
  const curb=(h,x,z,len,yaw,drain=true)=>{
    const {at,b}=studio(k,ctx)
    at(x,h,z,()=>{
      const count=Math.ceil(len/.78)
      if(drain)b('soot',0,.007,-.18,len,.022,.21)
      for(let i=0;i<count;i++){
        const t=len*((i+.5)/count-.5)
        b(i%4?'ashlar':'copings',t,.019,0,len/count-.018,.052,.18)
        if(drain&&i%5===1)for(let j=-2;j<=2;j++)b('ironwork',t+j*.092,.02,-.18,.04,.022,.22)
      }
    },yaw)
  }
  function awning({b,s,r},w,h,d,color){
    const n=Math.ceil(w/.34)|1,p=w/n
    for(let i=0;i<n;i++){
      const x=(i+.5)*p-w/2,m=i%2?'twill':color
      b(m,x,h+.22,0,p+.003,.066,Math.hypot(d,.44),Math.atan(.44/d))
      b(m,x,h-.085,d/2,p,.21,.058)
      s(m,x,h-.18,d/2,p*.49,.135,.033)
    }
    for(const u of sides){
      const x=u*(w/2-.14)
      b('ink',x,h/2+.22,-d/2,.126,h+.44,.126)
      r('brasswork',[x,h-.43,-d/2],[x,h,d/2],.046)
    }
    b('oak',0,h-.056,d/2-.09,w,.11,.12)
  }
  function flowers({c,s,r},x,y,z,size=1){
    c('fired',x,y+.22*size,z,.33*size,.22*size,.44*size,8)
    c('honey',x,y+.39*size,z,.36*size,.34*size,.07*size,8)
    for(let j=0;j<9;j++){
      const a=j*2.4,dx=x+.27*size*cos(a),dz=z+.26*size*sin(a),top=y+(.74+.13*cos(4*a))*size
      r('orchard',[x,y+.41*size,z],[dx,top,dz],.042*size)
      s('orchard',dx,top-.13*size,dz,.18*size,.12*size,.19*size)
      s(['peel','bloom','linen'][j%3],dx,top,dz,.097*size)
    }
  }
  function counter({b},w,h,d,mat='cask'){
    for(const u of sides)for(const v of sides)b('ink',u*(w/2-.1),h/2,v*(d/2-.1),.113,h,.113)
    b(mat,0,h-.061,0,w,.122,d)
    b(mat,0,h*.4,0,w-.16,h*.34,d-.13)
    b('oak',0,h*.56,0,w-.11,.07,d-.066)
  }
  // 两轮手推车的货斗与轮轴相连。把手朝装卸人一端，车面留给各铺装货。
  function handcart({b,r,o},paint){
    b('oak',0,.54,0,1.35,.15,1.77)
    r('ironwork',[-.88,.45,.12],[.88,.45,.12],.083)
    for(const u of sides){
      b(paint,u*.62,.79,0,.1,.39,1.78)
      b('cask',0,.73,u*.84,1.18,.29,.1)
      o('ironwork',u*.79,.46,.12,.42,.05,0,PI/2)
      for(let j=0;j<4;j++)b('cask',u*.79,.46,.12,.06,.84,.056,j*PI/4)
      b('oak',u*.41,.26,-.63,.1,.52,.1)
      r('oak',[u*.46,.57,.74],[u*.41,.85,1.55],.054)
    }
  }
  switch(block){
    case 'cross_market':
      // 果筐斜靠摊架，前缘低，能隔着前排看见后排青梨和秤盘。
      studio(k,ctx).light('fruit-bracket',[.17,2.14,-10.46],0xffce91,1.19,7.8,.017,1.8,
        {kind:'lamp',main:true,surface:ctx.districtLayout.id+'.s.draw',drop:2.14})
      piece('fruit',-1.37,0,-9.22,PI,p=>{
        const {b,s,item}=p
        awning(p,3.61,2.47,2.05,'jade')
        counter(p,3.25,.66,1.62,'fenceBlue')
        for(const i of [-1,0,1]){
          b('oak',i,.84,0,.97,.21,1.41,.25)
          for(const u of sides)b('ink',i+u*.45,.97,0,.06,.19,1.44,.25)
          for(let j=0;j<5;j++)for(const u of [-1,0,1]){
            s(['pulp','peel','orchard'][(i+1+Math.floor(j/3))%3],i+u*.25,1.22-j*.065,.26*j-.52,.14,.148,.136)
          }
          b('twill',i,.76,.76,.42,.25,.05,0,0,.06*i)
          b('ink',i,.76,.794,.24,.045,.022)
        }
        item('scale',-1.13,1.19,-.2,.47)
      })
      piece('barrow',6.72,0,-10.87,PI-.08,p=>{
        const {b,o,r,item}=p
        b('oak',0,.64,0,1.23,.22,1.89)
        for(const u of sides){
          b('cask',u*.57,.86,0,.09,.32,1.96)
          b('oak',0,.86,u*.89,1.19,.3,.1)
          o('ironwork',u*.72,.53,.23,.47,.06,0,PI/2)
          for(let i=0;i<5;i++)b('oak',u*.72,.53,.23,.063,.93,.05,i*PI/5)
          r('oak',[u*.47,.6,.84],[u*.44,.84,1.71],.06)
          b('oak',u*.46,.31,-.64,.1,.62,.1)
          item('flourBag',u*.26,.76,-.37,.58)
        }
        item('loaves',0,.92,.4,.62)
      })
      // 阶右旧铺在挑楼下开售票口，左铺挑檐向下街，遮住货架背板。
      piece('lottery',-3.12,0,-11.96,PI/2,p=>{
        const {b,item}=p
        b('russet',0,1.99,-.81,3.79,3.99,1.32)
        b('fenceBlue',0,1.46,0,3.53,2.82,.32)
        b('ink',0,1.78,.18,2.96,1.64,.1)
        b('gilt',0,.91,.38,3.21,.14,.68)
        for(let i=-3;i<=3;i++)b(i%2?'twill':'saffron',i*.38,2.23,.26,.29,.48,.063)
        item('drawDrum',.46,1,.49,.55)
        item('tickets',-.83,1,.44,.37)
        awning(p,4,2.78,1.67,'canopyRed')
      })
      piece('grocery',-2.7,.9,-2.76,PI,({b,item})=>{
        b('butter',0,2.46,-.6,3.69,4.92,1.79)
        for(const u of [-1,0,1]){
          b('ink',u*1.68,2.43,.34,.18,4.89,.17)
          if(!u)continue
          b('ink',u*.84,3.66,.36,1.19,1.76,.15)
          b('sky',u*.84,3.66,.46,.94,1.49,.07)
          for(const v of [-1,0,1])b('oak',u*.84+v*.3,3.66,.52,.066,1.52,.07)
          b('oak',u*.84,3.66,.56,1.12,.086,.08)
        }
        for(const h of [2.56,4.78])b('oak',0,h,.41,3.89,.22,.3)
        for(const v of sides)b('sunRoof',0,5.38,-.51+v*.72,4.27,.27,1.93,v*.62)
        item('sheaf',1.5,0,.61,.8)
      })
      piece('tasting',.16,0,-13.73,.04,({b})=>{
        for(const u of sides){
          b('oak',u*1.1,1.11,.41,.09,2.22,.09)
          b('gilt',u*1.1,2.2,.41,.14,.17,.14)
        }
        b('oak',0,2.04,.41,2.34,.08,.09)
        for(let i=-2;i<=2;i++){
          b(i%2?'wine':'saffron',i*.43,1.82,.41,.39,.41,.057)
          b('twill',i*.43,1.86,.37,.15,.15,.04,0,0,.77)
        }
      })
      tray(.16,-13.73,.04,p=>{
        counter(p,2.32,.81,1.01)
        const {b,item}=p
        b('wine',0,.83,0,.78,.05,1.05)
        item('loaves',-.16,.86,0,.71)
        item('sheaf',.79,.82,0,.49)
        flowers(p,-.89,.81,.03,.73)
      })
      curb(0,.4,-10.61,5.74,0)
      curb(0,5.54,-9.5,2.54,PI/2)
      person('draw',3.86,-14.73,0x95519a,4)
      person('draw',-.87,-10.99,0xe06840,1)
      person('draw',5.3,-10.48,0x418da2,2,-1)
      person('awnings',-.52,-3.95,0x956ab4,3)
      break
    case 'inner_cobble':
      // 店内传菜窗向弧街开，靠拱廊挡墙落座。外侧铁栏接南院的攀花架。
      piece('cafe',-13.76,0,-.25,-.26,p=>{
        const {b,item}=p
        counter(p,2.65,.83,.83)
        b('twill',0,.846,0,1.43,.04,.87)
        b('twill',0,.64,.43,1.42,.41,.05)
        item('grinder',-.9,.84,0,.46)
        item('coffee',-.28,.87,0,.47)
        item('gateau',.52,.86,0,.5)
        flowers(p,1.36,0,.15,.82)
      })
      piece('patio',-13.8,0,-1.73,-.31,p=>{
        const {b}=p
        b('russet',0,-1,-.92,5.27,4.37,1.77)
        b('copings',0,1.16,-.91,5.33,.16,1.88)
        awning(p,4.46,2.54,2.66,'canopyRed')
        for(const u of sides)b('ink',u*2.09,1.26,1.14,.094,2.53,.094)
      })
      piece('tea',-10.16,0,1.81,0,p=>{
        const {b,c,item}=p
        c('bronze',0,.42,0,.071,.25,.84,8)
        c('chalk',0,.86,0,.63,.63,.086,14)
        for(const u of sides){
          item('coffee',u*.27,.91,0,.42)
          b('oak',u*.98,.41,0,.56,.12,.64)
          b('ink',u*1.21,.62,0,.072,1.19,.64)
          for(const v of sides)b('ink',u*.79,.2,v*.25,.08,.42,.08)
        }
      })
      piece('rose-garden',-13.19,0,4.83,-.33,p=>{
        const {b,model}=p
        b('sunFoot',0,-1.53,-.21,5.39,3.03,1.86)
        b('sod',0,.016,-.21,5.27,.17,1.78)
        for(let i=-2;i<=2;i++)flowers(p,i,.09,.39,.89+.21*cos(i*3))
        model('nature.shrub.hedge',{x:0,y:.08,z:-.36,w:5.19,h:.87,d:.62},()=>{})
      })
      curb(0,-13.16,.89,6.68,-.31)
      person('bend',-14.36,.76,0x547798,5,-1)
      person('bend',-10.58,2.86,0x984658,0)
      break

    case 'bread_street':
      piece('cooling-rack',-13.39,0,8.19,.14,p=>{
        const {b,item}=p
        for(const u of sides)b('ink',u*1.06,1.11,0,.14,2.22,.84)
        for(let i=0;i<3;i++){
          const h=.36+.57*i
          b('oak',0,h,0,2.14,.1,1.02)
          item('loaves',0,h+.06,0,.87)
        }
        b('sunRoof',0,2.24,0,2.56,.16,1.39,.17)
        item('sheaf',-1.26,0,.37,.68)
      })
      piece('kneading',-7.57,0,12.02,-.19,p=>{
        counter(p,2.16,.92,1.01)
        p.item('roll',-.54,.92,.09,.65)
        p.item('loaves',.46,.92,0,.55)
        p.r('oak',[.08,.97,-.3],[.94,1,-.46],.051)
        p.item('flourBag',1.32,0,.21,.72)
      })
      // 浴堂外的取饼车靠左，出炉的长面包沿南墙摊凉。中间留出通往外桥的折角。
      tray(-15.4,12.61,.06,p=>{
        const {b,o,item}=p
        b('oak',0,.69,0,2.83,.21,1.15)
        for(const u of sides){
          o('ironwork',-.64,.53,u*.59,.51,.054)
          for(let i=0;i<6;i++)b('oak',-.64,.53,u*.59,.053,.98,.05,0,0,i*PI/6)
          b('cask',0,.89,u*.55,2.84,.29,.08)
          b('oak',1.06,.34,u*.46,.1,.69,.1)
          item('loaves',u*.64,.88,0,.76)
        }
      })
      piece('pie-cart',-15.4,0,12.61,.06,p=>{
        awning(p,3.05,2.29,1.59,'canopyRed')
      })
      piece('bake-trays',-6.83,0,14.81,PI,p=>{
        counter(p,3.52,.75,1.08)
        for(let i=-1;i<=1;i++){
          p.b('cask',i*1.13,.81,0,1.05,.1,.91)
          p.item(i===1?'flourBag':'loaves',i*1.13,.86,0,.74)
        }
        flowers(p,1.6,.78,.28,.72)
      })
      person('bath',-13.53,12.73,0x46759a,1)
      curb(0,-10.84,9.91,4.53,0)
      person('bath',-12.87,9.53,0x9f4939,5)
      person('bath',-7.58,10.93,0x408e7f,0,-1)
      break
    case 'canteen_row':
      // 铜锅店前保留砂岩人行道。补过的碎石和两道车辙止于坡脚。
      tray(-10.08,9,0,({b})=>{
        for(let i=0;i<9;i++){
          const x=-.42-i*.84,edge=i%3===1?.29:0
          b('paving',x,.006,.04-edge/2,.838,.024,3.41-edge)
          for(const side of sides){
            const z=side*.79+.012*i*i
            b('shadowStone',x,.022,z,.856,.013,.34,0,.024*i)
            b('sootTile',x,.031,z,.865,.012,.113,0,.024*i)
          }
          if(i%3!==0)b(i===4?'oatStone':'ashlar',x,.021,1.53,.81,.024,.36)
        }
      })
      curb(.032,-13.42,10.87,6.66,0)
      curb(.032,-11.84,7.21,3.47,PI)
      tray(-17.54,10.35,.25,p=>{
        handcart(p,'fenceBlue')
        p.b('twill',0,.94,0,1.31,.08,1.67)
        p.item('loaves',0,.99,-.38,.71)
        p.item('cauldron',.04,.99,.36,.42)
      })
      person('copper',-15.59,11.42,0x906139,4,-1)
      piece('soup-line',-11.56,0,6.62,-.034,p=>{
        const {b,item}=p
        counter(p,2.47,.79,.91,'fenceBlue')
        b('linen',0,.82,0,2.22,.079,.89)
        for(let i=-2;i<=2;i++)item('porridge',i*.425,.86,.07,.42)
        item('cauldron',.83,.92,.08,.39)
      })
      piece('kitchen',-7.35,0,5.86,.05,p=>{
        const {b,item}=p
        b('russet',0,-.55,0,2.43,3.14,1.68)
        b('copings',0,1.06,0,2.54,.19,1.92)
        item('stove',-.41,1.18,0,.91)
        item('cauldron',-.41,2.06,0,.65)
        item('herbs',.69,1.17,.38,.63)
        flowers(p,.63,1.17,-.41)
      })
      person('copper',-10.53,7.54,0x346d88,1,-1)
      person('copper',-12.81,7.61,0x8d5592,2)
      break

    case 'academy_close':
      // 西庭用日规授课，东庭树下抄书。南北廊下皆能从侧巷穿过。
      piece('observatory',-4.62,0,-1.79,.025,p=>{
        const {b,item,o}=p
        arcadeRoof(p,4.44,2.26,3.44,1)
        b('russet',0,1.74,-.93,4.25,3.42,.3)
        for(const u of sides){
          yardWindow(p,u*1.39,1.91,-.74,.74,1.83,'gilt',true)
          b('patina',u*1.38,3.51,-.33,.24,.39,.24)
        }
        item('slateBoard',0,.81,-.64,.77)
        o('brasswork',0,2.96,-.67,.49,.057)
        for(let j=0;j<8;j++)b('gilt',0,2.96,-.65,.054,.91,.034,0,0,j*PI/4)
        b('honey',0,.33,.13,4.12,.61,1.51)
        b('ivory',0,.68,.13,4.4,.15,1.71)
      })
      piece('reading',4.86,0,4.69,-.16,p=>{
        counter(p,3.12,.82,1.11)
        p.item('copybooks',-.99,.83,0,.68)
        p.item('codex',.05,.84,.14,.67)
        p.item('quill',1.02,.84,0,.75)
        p.item('folioCase',1.85,0,.22,.75)
      })
      piece('globes',-3.56,0,4.57,.12,p=>{
        const {b,item}=p
        counter(p,2.74,.86,1.21,'dado')
        b('wine',0,.87,0,1.21,.06,1.3)
        b('wine',0,.56,.62,1.21,.62,.06)
        item('orrery',0,.91,.11,.83)
        item('codex',-.97,.91,.2,.34)
        item('starGlobe',.96,.87,0,.36)
      })
      for(const u of sides){
        const x=u*4.41
        piece('garden/'+u,x,0,0,0,p=>{
          for(const v of sides){
            const edge=u===1&&v===1?2.19:2.82
            p.b('ashlar',v*2.33,.18,0,.26,.43,5.85)
            p.b('copings',v*2.33,.42,0,.34,.09,5.94)
            p.b('ashlar',0,.16,v*edge,4.56,.36,.23)
            for(let i=-1;i<=1;i++)flowers(p,i*1.61,.32,v*edge,.65)
          }
        })
        curb(0,u*1.69,1.72,10.54,PI/2)
      }
      piece('lectures',-6.35,0,7.6,.34,p=>{
        p.item('slateBoard',0,0,0,1.04)
        p.item('copybooks',1.53,0,.12,.86)
      })
      // 书庭出口还书处，北面留给抄写桌，西边留出正门回转。
      piece('returns',4.93,0,8.82,PI,p=>{
        counter(p,3.37,.92,1.02,'dado')
        p.b('fenceBlue',0,.66,-.44,3.39,.44,.13)
        for(let i=-1;i<=1;i++){
          p.b('gilt',i*1.07,.66,-.52,.8,.23,.04)
          p.item(i===0?'codex':'copybooks',i*1.07,.94,.1,.62)
        }
      })
      // 南墙拱券和扶壁朝院内，门洞对准学院轴线。矮花池落在扶壁外侧。
      piece('college-porch',-4,0,10.04,.018,p=>{
        arch(p.kit,ctx,0,2.37,0,1.68,'ashlar',.53)
        p.b('sunRoof',0,4.39,0,4.91,.2,1.26,.12)
        p.b('oak',0,4.21,0,4.72,.19,.84)
        p.b('gilt',0,4.16,.46,.45,.44,.11,0,0,PI/4)
        for(const side of sides){
          const x=side*1.99
          for(const [i,w] of [.91,.74,.56].entries()){
            p.b('honey',x,.54+i*1.07,-.14,w,1.07,w+.39)
            p.b('copings',x,1.05+i*1.07,-.14,w+.1,.14,w+.46)
          }
          p.b('honey',x,3.71,0,.49,1.04,.53)
          for(const v of sides){
            p.b('wine',x,2.18,-.14+v*.61,.4,1.22,.07)
            p.b('gilt',x,1.73,-.14+v*.65,.43,.11,.045)
          }
        }
      })
      // 拱脚下接外墙壁柱，柱间窗龛后退，窗沿在路面下方。
      tray(0,0,0,p=>{
        for(const x of [-7.9,-4,0,4.05]){
          p.at(x,0,10+(7-x)/17+.21,()=>{
            p.b('honey',0,-1.57,0,3.96,2.98,.56)
            p.b('copings',0,-.09,-.16,4.04,.16,1.06)
            for(const u of sides){
              p.b('ashlar',u*1.87,-1.63,.31,.46,3.06,.58)
              p.b('copings',u*1.87,-.39,.31,.64,.32,.72)
            }
            p.b('ink',0,-1.74,.29,2.56,2.14,.12)
            for(let i=-2;i<=2;i++)p.b('oak',i*.5,-1.74,.39,.086,2.16,.11)
            p.b('oak',0,-1.33,.39,2.55,.097,.11)
            p.b('wine',-1.42,-.94,.37,.52,1.34,.09)
            p.b('gilt',-1.42,-1.39,.43,.55,.07,.04)
          },.059)
        }
      })
      tray(-.36,9.49,0,p=>{
        p.b('ashlar',0,.24,0,2.02,.48,.86)
        p.b('copings',0,.5,0,2.11,.1,.95)
        for(let j=-1;j<=1;j++)flowers(p,j*.67,.55,0,.67)
        for(let j=0;j<18;j++){
          const a=j*2.39
          p.s(['olive','peel','harvest'][j%3],1.76*sin(a),.027,-.59-.81*cos(a)**2,.079,.018,.049)
        }
      })
      tray(6.94,9.64,0,p=>flowers(p,0,0,0,1.39))
      person('cloister',2.75,8.73,0x435582,4,-1,.94)
      person('cloister',3.86,7.83,0x72519e,2)
      person('cloister',-2.02,4.93,0x4e6099,0,-1)
      person('cloister',-3.74,5.96,0x964568,4)
      person('cloister',4.21,5.92,0x3d907a,5,-1)
      break
    case 'brick_dorms':
      // 将洗衣房的漂洗廊延到井前。医院一侧为分发晒干床单的矮架。
      piece('wash-shed',-4.81,0,1.55,.06,p=>{
        const {b,item,kit}=p
        arcadeRoof(p,3.69,2.67,2.93,1)
        b('russet',0,.81,-1,3.36,1.64,.25)
        b('copings',0,1.69,-1,3.43,.13,.3)
        for(const u of sides){
          item('wash',u*.77,.05,.21,.88)
          b('bronze',u*.77,1.12,-.59,.099,.09,.77)
          b('bronze',u*.77,1.02,-.25,.099,.26,.11)
        }
        washLine(kit,ctx,[-1.54,2.7,-1],[1.54,2.7,-1],4,['twill','jade','linen'])
      })
      piece('folding',4.84,0,4.68,-.08,p=>{
        const {b,item}=p
        counter(p,2.91,.94,1.46,'oak')
        for(const u of sides){
          b('ink',u*1.33,1.26,-.59,.11,2.53,.12)
          item('roll',u*.63,.95,.17,.69)
        }
        b('ironwork',0,2.48,-.59,2.74,.1,.12)
        for(let i=0;i<4;i++){
          const x=i*.59-.89
          b(i%2?'linen':'jade',x,1.99,-.59,.51,.98,.088,0,0,i*.025)
          b('gilt',x,1.68,-.53,.51,.067,.03)
        }
        item('roll',.62,1.27,.22,.51)
      })
      piece('linen-run',-.38,0,-3.96,-.09,p=>{
        const {b,item}=p
        for(const v of sides){
          b('ink',v*2.24,1.37,0,.16,2.74,.16)
          item('wash',v*1.16,0,0,.83)
        }
        b('oak',0,2.65,0,4.81,.12,.12)
        for(let i=-3;i<=3;i++)b(i%2?'linen':'fenceBlue',i*.57,1.98,0,.48,1.31,.08)
      })
      for(const u of sides)curb(0,u*2.43,5.51,6.69,PI/2)
      tray(-4.84,7.83,.02,p=>{
        counter(p,3.1,.53,1.12,'fenceBlue')
        for(let i=-1;i<=1;i++){
          p.b('twill',i,.61,0,.91,.12,.88)
          p.item('roll',i,.71,.04,.55)
        }
      })
      // 医院收取净布的矮柜在院门东侧，布筐按床号分隔。外送担架从两排柜台当中通过。
      tray(5.48,8.19,0,p=>{
        p.b('oak',0,.2,0,3.24,.41,1.02)
        p.b('wine',0,.41,0,3.26,.056,1.02)
        for(let j=-1;j<=1;j++){
          const x=j*1.04
          p.c('cask',x,.62,0,.46,.34,.43,10)
          p.c('oak',x,.8,0,.48,.47,.076,10)
          p.s(j?'linen':'jade',x,.83,0,.4,.18,.4)
          p.b('twill',x,.64,.41,.27,.19,.042,-.22)
        }
      })
      // 洗衣井前的横沟接到漂洗廊，过车处嵌平铁箅。
      tray(.12,2.13,0,({b})=>{
        b('soot',0,.018,0,5.07,.039,.36)
        for(const u of sides)b('bronze',0,.041,u*.17,5.07,.041,.053)
        for(let i=-14;i<=14;i++)b('ironwork',i*.174,.042,0,.083,.044,.31)
      })
      // 担架轮经过院门时的两道木轮板，中间留出砖路。
      for(const u of sides)curb(0,u*1.61,10.97,4.04,PI/2)
      // 晒单夹轨横过门槛，铜槽下的栅条把外街的积水截在院外。
      curb(0,0,8.73,4.57,0)
      person('linen',-3.69,3.36,0x4a7a9e,3)
      person('linen',4.06,6.04,0xaf4353,5,-1)
      person('linen',2.79,3.95,0x63727f,1)
      break

    case 'rail_yard':
      // 高架站台的候车排椅、行李平车和花箱。都低于胸口，留在站台静态批次里。
      for(const z of [-2.7,2.7])k.addModel('street.bench',{x:10.55,y:4.5,z,yaw:PI/2})
      for(const z of [-9.4,-5.8,5.8,9.4])k.addModel('street.flowerBox',{x:12.3,y:4.5,z,yaw:PI/2})
      k.box('sandstone',11.72,4.508,0,.19,.026,26)
      k.withTransform({x:10.1,y:4.5,z:6.1,yaw:.34},()=>{
        k.box('wood',0,.43,0,2.35,.1,1.12)
        for(const u of sides)for(const v of sides)k.ring('iron',u*.8,.22,v*.57,.19,.045)
        k.rod('iron',[1.17,.43,-.44],[1.62,1.04,-.44],.034)
        k.rod('iron',[1.17,.43,.44],[1.62,1.04,.44],.034)
        k.rod('iron',[1.62,1.04,-.44],[1.62,1.04,.44],.034)
        prop(k,ctx,'folioCase',-.62,.48,.16,1.02,.12)
        prop(k,ctx,'folioCase',.4,.48,-.14,.92,-.3)
      })
      prop(k,ctx,'folioCase',9.7,4.5,-5.1,1.06,1.3)
      prop(k,ctx,'folioCase',10.5,4.5,-5.8,.83,.5)
      k.addModel('street.crates.t2',{x:10.3,y:4.5,z:9.3,yaw:.4,scale:.66})
      k.addModel('street.crates.t2',{x:9.4,y:4.5,z:-10.6,yaw:-.7,scale:.6})
      // 票亭和行李交接柜嵌入下行阶与双跑阶之间的两条三角余地。
      piece('booking',-4.53,0,-3.23,-PI/2,p=>{
        const {b,item}=p
        b('sunFoot',0,-1.4,0,2.13,2.84,2.81)
        b('fenceBlue',0,1.54,0,2.09,3.08,2.72)
        b('ink',0,3.11,0,2.4,.21,2.98)
        for(const u of sides){
          b('jadeTile',u*.63,3.62,0,1.59,.16,3.22,0,0,-u*.66)
          if(u===1)yardWindow(p,0,1.82,1.37,1.34,1.38,'brasswork',true)
          b('brasswork',u*.96,1.53,1.38,.11,3.07,.12)
        }
        b('oak',0,1,1.59,2.2,.17,.69)
        item('tickets',0,1.09,1.66,.52)
        item('stationClock',0,2.85,1.38,.56)
      })
      piece('mail',-4.39,0,3.17,-PI/2,p=>{
        const {b,item}=p
        b('russet',0,-1.52,0,1.96,3.03,3.11)
        arcadeRoof(p,2,3.03,2.77,1,true)
        counter(p,1.71,.86,1.47,'wine')
        item('folioCase',0,.86,0,.87)
        item('roll',0,1.61,0,.64)
        item('folioCase',0,0,1.18,.81)
      })
      piece('platform',-12.04,0,5.87,-1.43,p=>{
        const {b,item}=p
        for(const u of sides){
          b('ironwork',u*.9,.35,0,.14,.7,.74)
          b('cask',0,.43,u*.2,2.43,.13,.34)
        }
        b('oak',0,.93,-.37,2.43,.51,.11)
        item('roll',.48,.55,0,.72)
        item('folioCase',-1.68,0,0,.83)
        item('hat',-1.68,.72,.02,.49)
        item('tickets',-.48,.51,.06,.46)
        for(const u of sides)b('brasswork',u*1.08,.76,0,.08,.089,.79)
      })
      person('hall',-11.72,7.62,0x376775,3,-1)
      // 行李柜到站厅的石板走道，接两侧弧梯。双弧嵌线围出候车凳。
      tray(-8.87,1.81,0,({b})=>{
        for(let i=-6;i<=7;i++){
          const x=i%2?.16:0
          b(i%4?'shadowStone':'oatStone',x,.006,i*.74,1.78,.018,.724)
        }
        for(let i=0;i<=9;i++){
          const a=i*PI/20
          for(const radius of [1.87,2.07])
            b('ironwork',-2.88+radius*sin(a),.025,3.97-radius*cos(a),.163*radius,.028,.087,0,-a)
        }
      })
      curb(0,-6.52,0,7.61,PI/2)
      person('hall',-7.44,-3.36,0x425d9c,1,-1)
      person('hall',-8.42,-2.43,0xbf7847,4)
      person('hall',-7.32,3.36,0x813349,0)
      break
    case 'hunters_gate':
      // 拱脚内侧接登记亭，外侧沿井边架起弓靶与围挡。
      piece('checkpost',-9.94,0,5.16,PI/2,p=>{
        const {b,item}=p
        b('russet',0,1.52,-.22,3.92,3.13,2.02)
        for(const u of sides){
          b('plum',0,3.49,-.22+u*.68,4.44,.2,1.79,u*.56)
          b('sunFoot',u*1.82,1.58,.85,.3,3.16,.41)
        }
        yardWindow(p,-.81,1.78,.85,1.43,1.4,'oak',true)
        b('wine',.99,1.91,.86,1.02,2.04,.16)
        item('trap',1,1.46,1.08,.47)
        b('ironwork',0,3.94,-.22,4.59,.21,.29)
      })
      piece('quartermaster',-3.61,0,-3.64,.19,p=>{
        const {b,item}=p
        counter(p,2.69,.88,1,'oak')
        item('bounty',-.52,.87,-.63,.83)
        item('deed',-.51,.92,.21,.53)
        item('quill',.47,.94,.08,.77)
        item('trap',1.35,0,.26,.72)
        b('wine',.94,1.23,0,.38,.67,.44)
      })
      piece('targets',1.44,0,-3.99,-.67,p=>{
        const {b,r,item}=p
        for(const u of sides)r('oak',[u*.73,0,.21],[0,2,0],.083)
        r('oak',[0,0,-.65],[0,2,0],.079)
        for(const [i,m] of ['harvest','wine','twill','pulp','saffron'].entries())
          r(m,[0,1.46,.13+i*.049],[0,1.46,.19+i*.049],.84-i*.17)
        item('hunterRack',1.9,0,0,.81)
        for(let i=0;i<3;i++)b('oak',-.38+i*.23,1.43,.46,.049,.053,.92,.04*i)
      })
      piece('pickets',-4.54,0,6.48,.04,p=>{
        for(let j=0;j<5;j++)p.b('oak',j*.51, .57,0,.18,1.16,.24)
        p.b('ink',1,.65,0,2.57,.21,.19)
        p.item('sheaf',.71,0,-.43,.74)
      })
      // 靶场交弓架。每把弓以两段弓臂、弓梢和弦组成，旁边有待换羽的箭束。
      tray(.21,5.62,-1.29,({b,r,c})=>{
        for(const u of sides){
          b('oak',u*.99,.78,0,.13,1.55,.7)
          b('cask',0,.73+u*.55,0,2.21,.14,.18)
        }
        for(let i=-1;i<=1;i++){
          const x=i*.59
          r('twill',[x-.17,.1,.2],[x-.17,1.91,.2],.018)
          for(const u of sides){
            r('cask',[x+.17,1,.2],[x+.05,1+u*.56,.2],.055)
            r('oak',[x+.05,1+u*.56,.2],[x-.17,1+u*.91,.2],.039)
          }
          b('wine',x+.17,1,.2,.115,.32,.11)
        }
        c('dado',1.36,.35,0,.29,.2,.7,8)
        for(let j=-2;j<=2;j++){
          r('harvest',[1.36,.26,0],[1.36+j*.14,1.33,.07],.026)
          b('wine',1.36+j*.14,1.27,.07,.079,.18,.064)
        }
      })
      // 城门经常过车。两行嵌木轮道接拱内石路，入口铺一段横向防滑枕。
      for(const u of sides){
        curb(0,-1.21,u*2.81,15.73,0)
        const {b}=studio(k,ctx)
        for(let i=0;i<12;i++){
          const x=-10.17+i*1.68,z=u*1.09
          b('soot',x,.004,z,1.68,.022,.77)
          for(const v of sides){
            b((i+u+v)%4?'oak':'dado',x,.019,z+v*.183,1.658,.023,.345)
            for(const end of sides)b('ironwork',x+end*.73,.033,z+v*.183,.057,.016,.088)
          }
        }
        for(let i=0;i<8;i++)b('ashlar',-9.99+i*.36,.025,u*1.07,.31,.045,2.06)
      }
      piece('toll-arch',1.53,0,0,PI/2,p=>{
        const {b,r,item}=p
        arcadeRoof(p,6.27,1.64,3.89,1)
        for(const u of sides){
          b('wine',u*2.39,3.17,.84,.69,1.31,.059)
          b('gilt',u*2.39,3.18,.89,.34,.34,.07,0,0,.79)
          r('brasswork',[u*1.77,3.77,0],[u*1.77,3.31,0],.041)
          item('lantern',u*1.77,2.61,0,.53)
        }
        b('fenceBlue',0,3.41,-.73,2.64,.72,.16)
        for(let i=-2;i<=2;i++)b('gilt',i*.44,3.41,-.85,.17,.29,.08,0,0,-.58)
      })
      piece('water-trough',-2.84,0,4.19,.13,p=>{
        const {b,item}=p
        for(const u of sides){
          b('cask',0,.41,u*.52,3.12,.78,.11)
          b('oak',u*1.51,.41,0,.12,.78,1.09)
          b('ironwork',u*1.19,.41,0,.11,.81,1.18)
          b('ink',u*1.56,1.31,.54,.15,2.62,.15)
        }
        b('water',0,.67,0,2.95,.066,.97)
        b('harvest',0,2.58,.14,3.76,.23,1.93,-.18)
        item('sheaf',-1.97,0,.26,.87)
        item('wash',1.83,0,-.19,.57)
      })
      piece('watch-bench',-7.46,0,-3.49,.33,p=>{
        counter(p,2.56,.54,.79)
        p.item('roll',.58,.56,0,.68)
        p.item('trap',-.68,.56,0,.56)
        p.item('hunterRack',.42,0,-.51,.68)
      })
      person('bailey',-4.61,-2.33,0x567b49,2,1,.98)
      person('bailey',-2.49,-2.66,0xc57945,0,-1,.95)
      person('bailey',-6.34,4.08,0x634a94,1,-1,.98)
      break

    case 'cathedral_square':
      // 供灯台独立在主阶外，中央保留朝圣者对日晷的直视线。
      for(const u of sides)piece('petal-finial/'+u,u*3.78,0,8.65,0,p=>{
        p.b('ashlar',0,.44,0,.85,.91,.7)
        p.b('copings',0,.91,0,.98,.19,.83)
        p.c('brasswork',0,1.11,0,.42,.25,.22,8)
        flowers(p,0,1.22,0,1.17)
        p.r('brasswork',[0,.78,0],[u*1.15,.78,0],.061)
        for(let i=1;i<=4;i++)p.b('ironwork',u*.28*i,.39,0,.072,.8,.07)
      })
      piece('votive',-4.1,0,7.05,.04,p=>{
        const {b,item}=p
        b('ashlar',0,.41,0,2.06,.85,1.26)
        b('ivory',0,.91,0,2.21,.18,1.37)
        b('wine',0,.99,0,1.37,.09,1.41)
        b('wine',0,.69,.66,1.37,.58,.07)
        item('reliquary',0,1.06,-.25,.46)
        for(let j=0;j<7;j++)item('candle',(j-3)*.26,1.04,.35,.38+.13*(j%3))
        flowers(p,-1.29,0,.21,1.26)
      })
      piece('choir',3.92,1.5,1.85,-.43,p=>{
        const {b,item}=p
        b('cask',0,.66,0,1.38,1.31,.69)
        b('oak',0,1.31,0,1.52,.16,.92)
        item('codex',0,1.4,0,.85)
        item('nightBell',.96,0,.08,.84)
      })
      for(const u of sides){
        piece('garland'+u,u*4.91,1.5,1.12,0,p=>{
          for(let j=0;j<3;j++)flowers(p,(j-1)*.72,.02,-.28,.98+.26*(j%2))
        })
        curb(0,u*2.14,7.38,2.55,PI/2,false)
      }
      person('gnomon',2.53,1.95,0xb7474a,3)
      person('procession',-2.64,7.61,0x9469aa,5,-1)
      break
    case 'manor_hill':
      // 车院的收成从侧边送进凉棚，中央留给马车调头。
      piece('harvest',3.7,-3,18.33,-1.38,p=>{
        handcart(p,'jade')
        for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
          const x=.36*i,z=.49*j
          p.s(j===1?'peel':'olive',x,.91,z,.21,.23,.23)
          p.s('orchard',x+.05,1.13,z,.12,.061,.09)
        }
      })
      person('coach',2.06,17.98,0x517536,2,-1)
      piece('arbor',2.83,-3,14.59,-.07,p=>{
        const {b,r,item}=p
        for(const u of sides){
          b('honey',u*2.02,1.63,0,.36,3.25,.46)
          b('copings',u*2.02,.31,0,.63,.64,.69)
          b('twill',u*1.76,2.26,.13,.39,1.72,.26)
          b('gilt',u*1.76,1.98,.14,.41,.18,.29)
          flowers(p,u*1.67,0,.53,1.24)
        }
        b('jadeTile',0,3.39,0,4.71,.29,1.37,.21)
        for(let j=0;j<11;j++){
          const x=(j-5)*.41
          r('orchard',[x,3.52,.59],[x,2.94+.26*cos(j*.85),.73],.096)
          p.s(j%3?'olive':'bloom',x,3.17+.24*cos(j*.85),.68,.31,.21,.18)
        }
        counter(p,2.53,.86,.94,'dado')
        item('ballots',-.42,.87,0,.68)
        item('cards',.56,.89,.05,.52)
        item('seal',1,.88,0,.39)
      })
      piece('luggage',-5.64,-3,17.61,-.38,p=>{
        p.item('folioCase',0,0,0,1.03)
        p.item('folioCase',.12,.88,0,.79)
        p.item('hat',-.12,1.58,.07,.53)
        p.item('roll',1.23,0,0,.63)
      })
      curb(-3,-1.88,18.42,7.91,-.11)
      person('coach',1.98,15.79,0x418270,4)
      person('coach',.28,16.39,0xbf6740,1,-1)
      break
    case 'notary_lane':
      piece('archive',-.91,0,-3.53,-PI/2,p=>{
        const {b,item}=p
        b('sunFoot',0,-1.64,-1.29,3.16,3.31,2.53)
        b('russet',0,1.65,-1.29,3.11,3.34,2.47)
        b('plum',0,3.44,-1.12,3.57,.24,3.14,.09)
        yardWindow(p,0,1.98,-.03,2.42,1.44,'fenceBlue',true)
        b('oak',0,1.07,.33,3.07,.17,.84)
        item('tickets',.86,1.16,.31,.64)
        item('deed',-.71,1.17,.49,.54)
        b('brasswork',0,3.25,0,3.4,.11,.26)
        item('scale',0,3.41,.09,.72)
      })
      piece('register',-8.86,0,-2.17,-.07,p=>{
        counter(p,2.47,.96,1.03)
        p.item('deed',0,.96,.06,.68)
        p.item('seal',.81,.97,.21,.46)
        p.item('quill',-.82,.97,0,.87)
        p.item('folioCase',-1.91,0,.43,.74)
      })
      curb(0,-4.46,-2.83,4.78,PI/2)
      person('nib',-2.68,-2.42,0x56897f,0)
      person('nib',-3.23,-3.61,0xb4524f,4,-1)
      break

    case 'flour_works':
      // 岸栏在装袋口收头，粗绳绕缆柱回到待入库的两袋面。
      tray(8.79,-4.92,.32,p=>{
        for(const u of sides){
          const x=u*1.22
          p.b('oak',x,.58,0,.28,1.19,.31)
          p.b('ironwork',x,1.14,0,.34,.13,.37)
          p.b('cask',0,.72+u*.34,0,2.47,.122,.13)
        }
        for(let j=0;j<3;j++)p.o('ropeHemp',-1.22,.49+j*.1,0,.23,.049,PI/2)
        p.r('ropeHemp',[-1.22,.59,0],[-.52,.05,-.87],.041)
        p.item('flourBag',-.28,0,-.79,.81)
        p.item('flourBag',.71,0,-.91,1.05)
      })
      piece('weigh-in',-.98,0,-5.32,1.86,p=>{
        const {b,r,item}=p
        b('sunFoot',0,.2,0,2.08,.41,1.72)
        b('oak',0,.47,0,2.27,.16,1.83)
        for(const u of sides){
          b('ink',u*.96,1.83,-.67,.18,2.67,.18)
          r('ironwork',[u*.96,2.62,-.67],[u*.96,3.23,.66],.065)
        }
        b('oak',0,3.19,-.69,2.35,.21,.23)
        b('jadeTile',0,3.31,0,2.66,.17,2.36,.12)
        item('scale',0,.56,-.29,.92)
        item('flourBag',-.57,.58,.47,.69)
        item('flourBag',.47,.58,.32,.58)
      })
      piece('windlass',6.36,0,-5.32,-.29,p=>{
        const {b,r,o,item}=p
        b('oak',0,1.55,0,.33,3.12,.29)
        b('cask',0,3.01,.61,.24,.29,2.68)
        r('oak',[0,1.84,0],[0,2.98,1.33],.133)
        o('ironwork',0,2.78,1.66,.22,.057,0,PI/2)
        r('ropeHemp',[0,2.77,1.86],[0,.67,1.86],.034)
        o('ironwork',0,.56,1.86,.12,.04)
        item('switchLever',.58,0,-.05,.73)
        item('flourBag',-.61,0,-.34,.94)
      })
      // 秤台到吊臂的防潮木栈。跨过桥口的一段收进石坪，铁箍压住板端。
      tray(2.64,-6.91,0,({b})=>{
        for(let i=0;i<21;i++){
          const d=i<5||i>16?1.93:1.39
          b(i%3?'ink':'fenceBlue',(i-10)*.36,.011,0,.345,.04,d)
        }
        for(const u of sides){
          b('ironwork',0,.035,u*.52,7.54,.018,.084)
          for(let i=-4;i<=4;i++)b('brasswork',i*.72,.05,u*.52,.058,.018,.06)
        }
      })
      person('race',.52,-5.91,0x598658,1)
      person('race',5.13,-6.31,0xb6763a,2,-1)
      break
    case 'mill_ring':
      piece('hopper',2.49,4.8,6.31,-.11,p=>{
        const {b,c,r,item}=p
        b('sunFoot',0,-3.26,0,2.58,6.52,1.31)
        for(const u of sides){
          b('oak',u*.93,1.21,0,.17,2.47,.21)
          r('brasswork',[u*.93,1.46,0],[0,2.38,0],.051)
        }
        c('cask',0,1.78,0,.84,.28,.79,10)
        c('harvest',0,2.17,0,.77,.8,.12,10)
        c('brasswork',0,1.23,0,.21,.19,.41,8)
        b('oak',0,2.46,0,2.51,.22,.35)
        item('flourBag',0,0,.31,.83)
        item('sheaf',-.91,0,.47,.73)
      })
      piece('millers-basket',-4.54,4.8,5.1,.31,p=>{
        p.b('bankRock',0,-2.94,0,2.7,5.92,2.04)
        p.b('sod',0,-.04,0,2.74,.32,2.06)
        p.item('sheaf',-.31,.12,.19,.94)
        flowers(p,.58,.13,.43)
      })
      person('cottage',1.62,8.18,0xc6763e,4,-1)
      person('summit',-1.67,1.89,0x48738c,1)
      break
    case 'wheat_belt':
      // 灌渠上的苇篷平底驳，龙骨吃水，系在石驳岸下方。
      piece('grain-barge',2.92,-2.3,1.15,-1.24,p=>{
        const {b,r,item}=p
        b('ink',0,.16,0,5.21,.58,1.73)
        for(const u of sides){
          b('oak',0,.59,u*.87,5.88,.53,.17)
          b('cask',u*2.63,.47,0,.88,.43,1.68,0,0,.61*u)
          for(const v of sides)b('ink',-.81+u,1.19,v*.75,.093,1.57,.093)
          b('harvest',-.81,2.18,u*.48,2.65,.19,1.32,u*.46)
          item('flourBag',1.55,.47,u*.34,.76)
        }
        b('oak',-.81,2.47,0,2.82,.16,.17)
        r('oak',[1.95,.69,.57],[3.39,-.39,1.26],.061)
      })
      piece('hay-dock',8.88,0,1.22,-.31,p=>{
        const {b,item}=p
        b('cask',0,-1.76,0,2.43,3.52,1.93)
        for(const u of sides)b('oak',u*.92,.94,.75,.15,1.89,.15)
        b('oak',0,1.73,.75,2.23,.14,.19)
        for(let i=-1;i<=1;i++)item('sheaf',i*.57,0,.23,.76+i*.12)
      })
      piece('hay-scale',14.87,.6,8.53,-.12,p=>{
        counter(p,1.66,.54,.86)
        p.item('scale',0,.54,0,.71)
      })
      person('lea',13.69,8.61,0xd47949,1,-1)
      person('furrow',10.74,1.45,0x357583,2)
      break
    case 'east_old_station':
      piece('service-bay',-3.31,0,-2.41,-PI/2,p=>{
        const {b,r}=p
        arcadeRoof(p,2.69,3.65,3.51,1,true)
        b('ironwork',0,3.02,0,.14,.17,3.74)
        r('ironwork',[0,3.06,.45],[0,2.12,.45],.044)
        p.o('brasswork',0,1.95,.45,.19,.038)
      })
      piece('workbench',-5.9,0,5.06,-1.74,p=>{
        counter(p,2.18,.81,1.01,'oldRail')
        p.item('railWheel',-.49,.84,0,.56)
        p.item('punch',.53,.83,0,.65)
        p.item('keys',.59,.86,.32,.33)
      })
      // 修车槽经过卸轮、抽轴和加油三个工位。嵌木枕和铁箅与站坪齐平。
      studio(k,ctx).at(-8.54,0,.89,()=>{
        const {b}=studio(k,ctx)
        b('soot',0,.006,0,8.31,.014,1.28)
        for(let i=-8;i<=8;i++){
          b(i%3?'oak':'ink',i*.48,.012,0,.36,.017,2.73)
          for(const u of sides)b('ironwork',i*.48,.027,u*.94,.14,.013,.13)
          if(Math.abs(i)<5){
            b('ink',i*.48,.027,0,.49,.016,1.16)
            for(let j=-1;j<=1;j++)b('oldRail',i*.48+j*.15,.041,0,.081,.015,1.17)
          }
        }
      },-.24)
      piece('axle-jig',-10.9,0,-1.94,-.18,p=>{
        const {b,r,item}=p
        for(const u of sides){
          b('ironwork',u*1.06,.43,0,.24,.87,.95)
          b('oldRail',u*1.06,.86,0,.58,.16,.98)
          item('railWheel',u*.74,.41,0,.79,PI/2)
        }
        r('ironwork',[-1.74,1,0],[1.74,1,0],.105)
        item('switchLever',-.34,.04,.21,.68)
      })
      piece('oil-yard',-12.4,0,3.82,-1.34,p=>{
        const {b,c,item}=p
        b('cask',0,.19,0,2.41,.4,1.37)
        for(const u of sides){
          c('oldRail',u*.56,1.01,0,.48,.48,1.21,12)
          for(const v of sides)c('ironwork',u*.56,1.01+v*.48,0,.505,.505,.063,12)
        }
        item('lantern',.57,1.62,0,.41)
      })
      curb(0,-8.71,3.74,4.27,-.16)
      person('apron',-5.63,-1.42,0x357582,1)
      person('apron',-6.74,4.27,0xa55f47,0,-1)
      break
  }
}
