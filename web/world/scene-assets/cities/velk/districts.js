import {studio,sides,tau,detail,emitLight} from './materials.js'
import {put,pipe,icicles,lodgeRoof,reliefCap,snowLine} from './props.js'

// 岩肩高、主景、路旁道具。中心十字留给 S4 道路和升降落脚点。
const wards={
  well_floor:[24,'bowl','kettle','lamp'],
  mainshaft:[27,'shaft','soulRack','handwheel'],
  lower_timber:[22,'terraces','logBin','sled'],
  boiler_ward:[22,'shaft','noticeBoard','spanner'],
  mine_gate:[24,'mine','mineCart','icePick'],
  middle_ring:[20,'terraces','radiator','travelClock'],
  ring_market:[20,'bazaar','jerky','cloak'],
  workshop_ledges:[19,'mine','coreTray','silverLens'],
  iron_galleries:[16,'trestle','pressure','lamp'],
  upper_terraces:[18,'terraces','pelts','snowshoes'],
  parish_ice:[20,'shrine','sunSeal','votive'],
  committee_ledge:[19,'shrine','noticeBoard','calorimeter'],
  cable_station:[22,'steel','cableReel','bell'],
  rope_platform:[24,'rope','postBag','brake'],
  well_rim:[26,'rim','ridgeSign','tripod']
}

function shoulder(k,x,z,h,i,icy){
  const w=5.2+Math.cos(i*41.87)*.85
  const cliff='nature.cliff.3'
  if(k.hasModel(cliff)) {
    const yaw=Math.abs(x)>50?(x<0?1:-1)*tau/4:Math.atan2(-x,105)
    k.at(x,0,z,()=>{
      // 深色基岩连续，台肩前后错缝，覆雪面在崖顶与冰瀑下分别收口。
      k.box('underIce',0,h*.4-6,-1.12,8,h*.8+12,5)
      for(let tier=0;tier<3;tier++) {
        const base=[-2,h*.29,h*.61][tier]
        k.addModel(cliff,{x:.48*Math.sin(i+tier),y:base,z:1.31-.84*tier,
          w:9.6+1.2*Math.cos(i+tier),h:(tier===2?h-base:h*.43+1),d:6.8-tier*.9,
          yaw:.12*Math.sin(i*4+tier)})
      }
      if(icy || i%2===0) shard(k,.1,h*.85,0,w*.83,h*.31)
      if(k.lod) {
        shard(k,-1,h*.32,3.47,w*.66,5+i%5)
        icicles(k,0,h*.65,3.78,4.7,7)
      }
    },yaw)
    return
  }
  k.cylinder('underIce',x,h*.5-6,z,w*.74,w*1.04,h+12,6)
  k.cylinder('rime',x,h-.15,z,w*.72,w*.88,1.05,6)
  k.cylinder('bank',x,h+.45,z,w*.56,w*.74,.55,6)
  if(icy || i%2===0){
    k.cylinder('floe',x,h*1.12,z,.25,w*.72,h*.34,5)
    k.cylinder('bank',x,h*1.24,z,.18,w*.38,h*.16,5)
  }
  if(k.lod) {
    k.cylinder('underIce',x+1.1,h*.34-6,z+2.25,2.1,2.55,h*.68+12,5)
    k.cylinder('floe',x-1.2,h*.56,z+2.5,.35,1.25,h*.28,5)
    icicles(k,x,h-.45,z+2.85,5.2,k.lod===2?6:4)
  }
}

function embedded(k,x,y,z,w,yaw=0) {
  k.at(x,y,z,()=>{
    k.box('underIce',0,-.36,0,w+.9,.72,3.4)
    k.box('oxblood',0,1.58,0,w,3.16,3)
    k.at(0,3.15,0,()=>lodgeRoof(k,w+.69,3.84,1.86))
    for(const s of sides) {
      k.add('glassWindow',{x:s*w*.26,y:1.08,z:1.61,w:1.27,h:1.47,lights:false,remap:{light:'paper'}})
      k.rod('hoist',[s*w*.36,-2.9,-1],[s*w*.36,0,1.45],.13)
    }
    k.add('doorFrame',{y:.03,z:1.6,scale:.84,trim:'lacquer'})
    k.add('railing',{y:0,z:1.82,w:w+.41,h:.94})
    pipe(k,[-w/2,.48,1.78],[w/2,.48,1.78],.13)
  },yaw)
}

// 路缘烘手炉
function brazierStation(k,x,z,yaw=0) {
  k.at(x,0,z,()=>{
    k.cylinder('underIce',0,.42,0,.52,.66,.84,8)
    k.cylinder('hoist',0,.92,0,.62,.48,.28,8)
    k.cylinder('cinder',0,1.12,0,.46,.38,.26,8)
    if(k.lod)for(const dx of [-.23,0,.23]) k.cylinder('lampwick',dx,1.27,0,.016,.086,dx?.29:.44,5)
    k.ring('feed',0,.88,0,.58,.055,tau/4)
    for(const s of sides) {
      k.rod('hoist',[s*.48,.92,0],[s*.58,2.24,0],.045)
      k.box('barkSeal',s*.98,.32,0,.68,.12,.42)
      k.box('hoist',s*.98,.15,0,.1,.32,.36)
    }
    k.cylinder('feed',0,2.34,0,.16,.84,.42,8)
    k.cylinder('bank',0,2.52,0,.12,.68,.12,8)
    if(k.lod===2) pipe(k,[-1.2,.2,.24],[1.2,.2,.24],.055)
  },yaw)
}

// 维尔克毛皮与热食早市木棚（复用城内既有材质，零新增绘制批次）
function furStall(k,x,z,yaw,good) {
  k.at(x,0,z,()=>{
    const sw=3.1,sd=1.65
    k.box('barkSeal',0,.48,0,sw,.96,sd*.68)
    k.box('oxblood',0,.48,sd*.35,sw-.18,.78,.08)
    for(const sx of sides) for(const sz of sides) k.box('barkSeal',sx*(sw*.5-.12),1.32,sz*(sd*.5-.12),.13,2.64,.13)
    if(z>0 && k.lod===2) detail(k,'nature.frame.roofEdge',{y:2.37,w:sw+.48,h:.78,d:sd+.6,remap:{tile:'snowRoof'}},
      ()=>k.box('blueRoof',0,2.75,-.06,sw+.4,.24,sd+.44,.22))
    else k.box('blueRoof',0,2.75,-.06,sw+.4,.24,sd+.44,.22)
    k.box('felt',0,2.47,0,sw+.36,.16,sd+.52,.22)
    icicles(k,0,2.42,sd*.5+.2,sw,5)
    put(k,good,0,.97,0,.78)
    if(k.lod) put(k,'lamp',sw*.45,1.86,sd*.48,.62)
  },yaw)
}

// 跨街高架保温铜暖管拱门（净高 7.2 米，立柱退至巷口 z=±5.8，绝不遮挡门位）
function steamArch(k,x,spanZ,heavy) {
  for(const s of sides) {
    k.box('hoist',x,3.7,s*spanZ,.42,7.4,.42)
    k.box('underIce',x,.55,s*spanZ,.78,1.1,.78)
    pipe(k,[x,.2,s*(spanZ+.32)],[x,7.25,s*(spanZ+.32)],heavy?.32:.24)
    if(k.lod) {
      k.rod('hoist',[x,5.4,s*spanZ],[x,7.1,s*(spanZ-1.8)],.09)
      put(k,'lamp',x,5.85,s*(spanZ-.95),.78)
    }
  }
  k.box('hoist',x,7.22,0,.38,.36,spanZ*2+.6)
  pipe(k,[x,7.55,-spanZ-.3],[x,7.55,spanZ+.3],heavy?.36:.26,'feed')
  snowLine(k,[x,7.55,-spanZ-.3],[x,7.55,spanZ+.3],heavy?.36:.26)
  pipe(k,[x+.45,6.88,-spanZ-.3],[x+.45,6.88,spanZ+.3],heavy?.22:.16,'returnPipe')
  if(k.lod) {
    k.at(x,6.68,0,t=>icicles(t,0,0,0,spanZ*1.5,6),tau/4)
    put(k,'pressure',x,7.55,0,1.05)
  }
}

// 井沿/索桥/铁廊桥层南缘绝壁栏杆、下坠悬索与深井发光暖管环
function chasmOverlook(k,w,d,hasCables) {
  const edgeZ=d-.95
  for(const s of sides) {
    const start=6,end=w-2,len=end-start,mid=s*(start+len/2)
    // 临渊石座、积雪栏帽与铆铁栏杆
    k.box('underIce',mid,.24,edgeZ,len,.48,.68)
    k.box('bank',mid,.51,edgeZ,len,.1,.52)
    for(let n=0;n<8;n++)k.add('railing',{x:s*(start+(n+.5)*len/8),y:.54,z:edgeZ,w:len/8,h:.93})
    k.box('feed',mid,.82,edgeZ,len,.08,.08)
    for(let x=start;x<=end;x+=4.5) {
      const px=s*x
      k.box('underIce',px,.62,edgeZ,.46,1.24,.56)
      k.box('bank',px,1.29,edgeZ,.52,.12,.58)
      if(k.lod && x%9<4.5) put(k,'lamp',px,1.35,edgeZ,.72)
    }
    icicles(k,mid,-.15,edgeZ+.42,len*.85,k.lod===2?14:8)
    // 悬臂钢绞索臂与斜坠进深井谷底的双道钢缆
    if(hasCables) for(const cx of [12,30]) {
      const px=s*cx
      k.box('hoist',px,1.8,edgeZ+.25,.34,3.6,.34)
      k.rod('hoist',[px,3.2,edgeZ+.25],[px,4.4,edgeZ+2.6],.16)
      k.rod('hoist',[px,1.1,edgeZ+.25],[px,4.2,edgeZ+2.4],.1)
      k.rod('hoist',[px,4.3,edgeZ+2.5],[px,-22,edgeZ+22],.13)
      k.rod('rime',[px,4.42,edgeZ+2.5],[px,-21.8,edgeZ+22],.065)
      if(k.lod) put(k,'cableReel',px,.48,edgeZ-.45,.88,tau/4)
    }
  }
  // 俯瞰可见的深井下层铜管环、崖壁红屋剪影与井底白炉辉光
  const wellZ=d+20
  for(const [r,y,mat] of [[15,-12,'feed'],[22,-17,'returnPipe'],[30,-22,'feed']]) {
    k.ring(mat,0,y,wellZ,r,.62,tau/4)
  }
  k.cylinder('lampwick',0,-25.5,wellZ,8.5,10,1.2,12)
  k.cylinder('enamel',0,-24,wellZ,4.6,5.2,3.4,12)
  if(k.lod) for(const s of sides) {
    embedded(k,s*20,-13,d+10,6.2,tau/2)
    embedded(k,s*34,-18,d+14,6.4,tau/2)
  }
}

function shard(k,x,y,z,w,h) {
  detail(k,'nature.iceShard',{x,y,z,w,h,d:w*.78,yaw:Math.sin(x+z)},()=>{
    k.cylinder('floe',x,y+h*.5,z,.036,w*.41,h,5)
    k.cylinder('rime',x+w*.26,y+h*.24,z,.02,w*.18,h*.48,5)
  })
}

function pine(k,x,z,h,frame=false) {
  const size=h/8.16
  detail(k,'nature.tree.snowPine',{x,y:-.12,z,scale:size,yaw:Math.sin(x*.35+z)*2},()=>{
    k.cylinder('barkSeal',x,h*.24,z,.11*size,.23*size,h*.53,7)
    for(let n=0;n<4;n++) {
      const r=(.25-.042*n)*h,y=(.29+.17*n)*h
      k.cylinder('leaf',x,y,z,.01,r,h*.39,7)
      k.cylinder('bank',x,y+h*.053,z,.01,r*.92,h*.34,7)
    }
  })
  if(frame && k.lod===2) detail(k,'nature.frame.branch',{x,y:h*.29,z,yaw:x>0?tau/2:0,scale:size*.69,
    remap:{leaf:'snow'}},()=>k.rod('barkSeal',[x,h*.31,z],[x*.91,h*.39,z],.071))
}

function drift(k,x,z,size,variant) {
  const id=['nature.rock.s','nature.rock.m','nature.rock.l'][variant]
  const remap=[{mortar:'frost'},{ash:'snow'},{mud:'ash',leaf:'snow'}][variant]
  detail(k,id,{x,y:-.073,z,w:size,h:size*[.26,.43,.62][variant],d:size*.76,yaw:Math.sin(x*z)*1.47,remap},
    ()=>k.cylinder(variant===2?'underIce':'bank',x,.08*size,z,size*.23,size*.53,size*.32,6))
}

// 栓的侧口与阀管同轴。管组以地面为原点，阀心在局部 y=.566、z=-.114。
function streetValve(k,side) {
  const x=-side*.91,scale=.51,y=.553
  const model=k.hasModel('street.pipes.t2')
  const inlet=x-scale,riser=x+(model?.845:.96)*scale
  detail(k,'street.hydrant',{},()=>{
    k.cylinder('hoist',0,.1,0,.21,.25,.2,8)
    k.cylinder('oxblood',0,.52,0,.17,.19,.83,8)
    put(k,'handwheel',0,.245,.18,.56)
  })
  k.add('pipes',{x,y:y-(model?.566:.54)*scale,z:model?.114*scale:0,scale,lights:false})
  k.rod('feed',[-side*.11,y,0],[-side*.61,y,0],.079)
  k.rod('brass',[-side*.36,y,0],[-side*.44,y,0],.108)
  for(const px of [inlet,riser]) {
    k.cylinder('hoist',px,.06,0,.122,.155,.16,8)
    k.cylinder('feed',px,.325,0,.073,.073,.51,8)
    k.cylinder('brass',px,.18,0,.095,.095,.063,8)
  }
  k.cylinder('hoist',riser,1.18,0,.081,.093,.079,8)
  k.contact(x*.65,.023,0,2.12,.75)
}

function festoon(k,x,z,span,h) {
  for(const s of sides) {
    const a=x+s*span/2
    k.cylinder('barkSeal',a,h/2,z,.065,.103,h,8)
    k.cylinder('feed',a,h,z,.109,.115,.17,8)
    k.cylinder('bank',a,h+.13,z,.031,.125,.15,6)
  }
  detail(k,'street.stringLights',{x,y:h,z,w:span},()=>{
    for(const s of sides) k.rod('hoist',[x+s*span/2,h,z],[x,h-.52,z],.022)
    for(let i=-3;i<=3;i++) k.cylinder('paper',x+i*span/8,h-.59+.13*Math.abs(i),z,.051,.069,.14,6)
  })
}

// 门前的视线与中央十字留空，道具落在栈板外缘和排水沟之间。
function dressStreet(k,ctx,w,d,shape,left,right,mine) {
  const seed=Object.keys(wards).indexOf(ctx.id.split('.').at(-1))
  const middle=ctx.id.endsWith('.middle_ring')
  const zDoor=d>=26?9:8
  for(const s of sides) {
    const yaw=s>0?tau/2:0
    for(const sign of sides) {
      const x=sign*(w-2.5),z=s*(d-3.3)
      pine(k,x,z,7.3+Math.sin(seed+sign)*1.1)
      drift(k,x-sign*1.56,z,2.61,2)
      shard(k,x-sign*.4,-.16,z-s*1.36,1.58,2.8)
      if(k.lod) {
        pine(k,sign*3.92,s*(d-5.53),4.85+.65*Math.cos(seed+s))
        drift(k,sign*3.84,s*(d-4.36),1.38,1)
      }
      for(const center of [14,34]) {
        const face=sign*center,variant=(seed+center/2+(s>0?1:0)+(sign>0?2:0))%4
        const z=s*(zDoor-2.31),edge=s*(mine?4.06:3.91)
        if(variant===0 || shape==='bazaar'||shape==='shrine') {
          festoon(k,face,z,5.92,3.89)
          emitLight(ctx,{id:'festoon'+s+'_'+face,position:[face,3.34,z],color:0xffc984,kind:'room',
            intensity:middle?.36:.51,distance:5.12,pool:middle?1.9:2.47,drop:middle?2.29:undefined})
        }
        for(const t of sides) {
          const a=face+6.55*t,b=face+4.56*t
          const type=(variant+(t>0?2:0))%4
          if(type===0) {
            pine(k,a,z,3.84+.28*sign,s>0)
            if(k.lod && s>0)shard(k,a+.43,-.08,z-.57,.62,.95)
          } else if(type===1) {
            k.add('crates',{x:a,z,yaw,scale:.56})
            k.box('bank',a+s*.056,.848,z+s*.052,.45,.057,.42)
          } else if(type===2) {
            k.at(a,0,z,()=>streetValve(k,-s*t),yaw)
          } else {
            k.add('barrelStack',{x:a,z,scale:.64,yaw})
          }
          drift(k,a+.49*t,edge,1.03+.1*variant,1)
          drift(k,a-.31*t,edge-s*.16,.53,0)
          if(!k.lod)continue
          if(type%2) {
            detail(k,'street.bench',{x:b,y:.02,z,yaw,scale:.88},()=>put(k,'pineBench',b,0,z,.83,yaw))
          } else {
            const good=t<0?left:right
            if(good==='travelClock') {
              const clockX=b-t*.23
              k.contact(clockX,.023,z,1.57,.91)
              k.box('underIce',clockX,.115,z,.98,.23,.54)
              put(k,good,clockX,.23,z,.72,yaw)
            } else put(k,good,b,.032,z,.72,yaw)
          }
          detail(k,'street.bollard',{x:b+t*.14,z:edge,scale:.62},()=>k.cylinder('hoist',b,.3,edge,.089,.118,.6,8))
          drift(k,b-t*.51,edge,.59,0)
          if(k.lod===2) {
            drift(k,b+.51*t,edge+s*.18,.43,0)
            drift(k,a+t*.53,z-s*.61,.61,1)
          }
        }
        if(variant!==0 && shape!=='bazaar' && shape!=='shrine') {
          const a=face-2.84*sign
          k.add('gasLamp',{x:a,z,y:.023,scale:.87,lights:false})
          emitLight(ctx,{id:'street'+s+'_'+face,position:[a,2.16,z],color:0xffb962,intensity:.86,distance:6.4,pool:2.83,drop:2.14})
        }
      }
    }
  }
}

// 融雪在热沟旁留下断续的薄雪舌，避开中央路口和检修盖。
function snowVerge(k,w,side) {
  for(const sign of sides) for(let i=0;i<9;i++) {
    const phase=1.73*i+side+.8*sign
    const x=sign*(5+i*(w-8)/8+.91*Math.sin(phase))
    const z=side*(1.89+.22*Math.cos(phase))
    k.ball('bank',x,-.078,z,1.31+.56*Math.sin(phase*2),.15,.45)
    if(k.lod===2 && i%3!==1) k.ball('rime',x-.84,-.061,z+side*.16,.79,.113,.38)
  }
}

export function build(raw,ctx) {
  const k=studio(raw,ctx)
  const [height,shape,left,right]=wards[ctx.id.split('.').at(-1)]
  const w=(ctx.district?.width??ctx.width??96)/2,d=(ctx.district?.depth??ctx.depth??48)/2
  const rim=shape==='rim',street=shape==='trestle',span=shape==='rope',steel=shape==='steel'
  const overlook=rim||span||street||steel

  // 1. 拉近的弧形天坑冰岩井壁（北弧 z=-d-4.5..-d-9 + 东西两侧向内包抄的崖翼 x=±(w+5.5)）
  // 街景与俯瞰一眼可见“置身雪峰巨型石碗天坑内部”与半空崖壁红屋群。
  if(!span && !street) {
    const northArc=x=>-d-4.5-(1-(x/w)**2)*4.5
    const step=6.5,count=Math.ceil((w-4)/step)
    for(const s of sides) {
      let prevPt=null
      for(let i=0;i<count;i++) {
        const x=s*(7+i*step),z=northArc(x)
        const h=height*(.92+.16*Math.sin(17*i+s*2.5))+(x/w)**2*7+6
        shoulder(k,x,z,h,i,rim||steel)
        // 两层半空嵌入崖壁的红漆木屋，高出主街屋顶，街景抬头立即可见
        if(k.lod && i%2===0) embedded(k,x,12.2+(i%3)*1.4,z+3.6,6.4)
        if(k.lod && (shape==='bowl'||shape==='terraces'||shape==='bazaar') && i%2===1) {
          embedded(k,x,18.8+(i%2)*1.6,z+3.1,6)
        }
        // 攀附冰壁的粗大垂直双铜暖管与巨型手轮阀
        if(i%2===0 && !rim) {
          pipe(k,[x,-3,z+4.4],[x,h*.82,z+4.4],.42,'feed')
          pipe(k,[x+1.05,-3,z+4.4],[x+1.05,h*.82,z+4.4],.26,'returnPipe')
          if(k.lod) put(k,'handwheel',x,11.4,z+4.92,1.55)
        }
        // 沿弧形井壁环绕的双道高空供暖铜环管
        const cur=[x,11.2,z+4.2]
        if(prevPt && !rim) {
          pipe(k,prevPt,cur,.46,'feed')
          pipe(k,[prevPt[0],16.8,prevPt[2]-.3],[cur[0],16.8,cur[2]-.3],.34,'returnPipe')
        }
        prevPt=cur
      }
      // 东西两翼弧形井壁包抄（避开 |z|<6.5 东西跨区干道口），强化封闭天坑环视感
      for(const fz of [-d-2,-13.5,13.5,d-2]) {
        const fx=s*(w+5.4+(fz/d)**2*1.8)
        const fh=height*(.88+.12*Math.cos(fz))+4
        shoulder(k,fx,fz,fh,Math.round(Math.abs(fz)),rim||steel)
        if(k.lod && fz<0) embedded(k,fx-s*3.4,12.6,fz,6.2,-s*tau/4)
        if(!rim && Math.abs(fz)>10) pipe(k,[fx-s*4,-3,fz],[fx-s*4,fh*.78,fz],.38,'feed')
      }
    }
  } else {
    // 铁廊桥层 / 索桥平台保留东西崖肩锚座，突出悬跨天坑高空的震撼落差
    for(const s of sides) {
      for(const fz of [-d-5,-15]) {
        const fx=s*(w+6)
        shoulder(k,fx,fz,height+8,Math.round(Math.abs(fz)),true)
        if(k.lod) embedded(k,fx-s*3.5,11.8,fz,6,-s*tau/4)
      }
    }
  }

  // 2. 紧贴街区边缘的岩石收口与地下供暖总管（清除旧版多余的 s*(d+5.7) 大片空外沿）
  for(const s of sides) {
    k.box('underIce',0,-1.25,s*(d+.55),w*2,2.5,2.2)
    k.box('rime',0,.03,s*(d+.45),w*2,.08,1.1)
    for(let i=-3;i<=3;i++) if(i!==0) {
      const rx=i*(w-5)/3
      k.rod('hoist',[rx,-8.5,s*(d-4)],[rx,-1,s*(d+.8)],.42)
    }
    const edge=w-1.8
    pipe(k,[s*edge,-2.8,-d],[s*edge,-2.8,d],.44,'feed')
    pipe(k,[s*edge,-3.9,-d],[s*edge,-3.9,d],.26,'returnPipe')
    if(!rim && !span) {
      pipe(k,[s*6,-1.1,-d-1.1],[s*w,-1.1,-d-1.1],.54,'feed')
      pipe(k,[s*6,-2.4,-d-1.1],[s*w,-2.4,-d-1.1],.36,'returnPipe')
    }
  }

  // 铁格下沉入雪，井字黄铜检修盖与两侧人行栈板齐平。
  const mine=shape==='mine'
  // 井底用实体积雪保留暖管与日轮外的雪地，雨天也能看到积雪下露出的铁格。
  if(shape==='bowl') k.box('bank',0,-.06,0,w*2,.1,d*2)
  k.box('underIce',0,-.049,0,w*2-2,.088,3.2)
  for(const s of sides) {
    k.box('hoist',0,.003,s*1.64,w*2-2,.033,.19)
    k.box('barkSeal',0,.004,s*5.44,w*2-4,.034,1.58)
    if(k.lod && ctx.id.endsWith('.middle_ring')) snowVerge(k,w,s)
    const count=Math.ceil((2*w-2)/1.36),len=(2*w-2)/count
    for(let j=0;j<count;j++) {
      const x=-w+1+(j+.5)*len,z=s*.84
      k.box('hoist',x,.005,z,.074,.034,1.49)
      if((j+(s>0?1:0))%4===0) {
        k.box('returnPipe',x,.021,z,.49,.018,.68)
        k.ring('feed',x,.033,z,.176,.022,tau/4)
      }
      if(k.lod) {
        // 检修槽的横向百叶，留出口沿上的两枚黄铜压钉。
        if(Math.abs(x)>3.75 && !mine) {
          const sideZ=s*(2.52+.16*Math.sin(x*.3))
          k.box('underIce',x,.002,sideZ,.73,.037,.29)
          for(let i=-2;i<=2;i++) k.box('hoist',x+i*.137,.026,sideZ,.056,.022,.26)
          for(const p of sides)k.cylinder('brass',x+p*.331,.032,sideZ,.024,.024,.024,6)
        }
        k.box('barkSeal',x,.012,s*4.69,.076,.03,.24)
        k.cylinder('brass',x,.036,s*4.69,.047,.047,.023,6)
      }
    }
    for(const offset of [.49,1.23])k.box(offset<1?'feed':'returnPipe',0,.004,s*offset,w*2-2,.016,.085)
  }
  dressStreet(k,ctx,w,d,shape,left,right,mine)
  // 斜向分支热管格栅槽（从中央暖沟斜引至巷口与街屋铜管立管）
  for(const bx of [-42,-24,-6,6,24,42]) for(const s of sides) {
    k.box('hoist',bx,.02,s*3.35,.72,.028,3.2,0,s*(bx>0?-.28:.28))
    k.box('feed',bx,.026,s*3.35,.22,.022,3.1,0,s*(bx>0?-.28:.28))
  }

  // 跨街铜暖管的支座与烘手站错开。
  for(const s of sides) {
    for(const x of [-43.5,s*5.2,-s*24,43.5]) {
      if(shape==='bazaar' && x===-s*24) continue
      const z=s*4.8
      k.add('gasLamp',{x,z,lights:false})
      emitLight(ctx,{id:'gas'+s+'_'+x,position:[x,2.46,z],color:0xffbc68,intensity:1,distance:8,pool:3.35,drop:2.46})
    }
    for(const x of [s*24,-s*5.2]) {
      brazierStation(k,x,s*4.94,s>0?tau/2:0)
      emitLight(ctx,{id:'coals'+s+'_'+x,kind:'fire',position:[x,1.35,s*4.58],color:0xff8e3e,intensity:.84,distance:4.6,pool:2.12})
    }
    if(k.lod)put(k,s<0?left:right,s*(w-1.8),0,s*8.8,1.22)
  }
  steamArch(k,-24,6.25,shape==='shaft'||shape==='bazaar')
  steamArch(k,24,6.25,shape==='shaft'||shape==='bazaar')
  if(shape==='shaft'||shape==='bazaar'||shape==='bowl') {
    steamArch(k,-43.5,6.25,false)
    steamArch(k,43.5,6.25,false)
  }

  // 4. 分区特色主景（贴近视线焦点且避开全部门斗）
  if(overlook) chasmOverlook(k,w,d,span||steel||street)

  for(const s of sides) {
    const x=s*(w-3.4),z=-d-3.8
    if(shape==='bowl') {
      // 井底广场中央嵌铜日轮地环与两端毛皮/热茶摊
      if(s>0) {
        k.cylinder('underIce',0,.021,0,3.22,3.39,.081,32)
        k.cylinder('floe',0,.069,0,3.15,3.15,.029,32)
        k.ring('feed',0,.008,0,4.8,.087,tau/4)
        k.ring('brass',0,.059,0,3.2,.059,tau/4)
        k.ring('brass',0,.079,0,1.22,.048,tau/4)
        for(let j=0;j<16;j++) k.at(0,0,0,()=>{
          const len=j%2?.89:1.51
          k.box('feed',0,.083,1.32+len/2,.053,.023,len)
          k.box('brass',0,.088,1.32+len,.14,.034,.14,0,tau/8)
        },j*tau/16)
      }
      if(k.lod) furStall(k,s*46.2,s*5.8,s>0?tau/2:0,s<0?'kettle':'pelts')
    }
    if(shape==='shaft') {
      // 主井与锅炉区：巨型三联高压主干铜管簇与气压表排，耸立在街尾与北崖之前
      for(const r of [1.2,2.8,4.4]) {
        const a=x-s*r*1.65
        pipe(k,[a,0,z],[a,height*.88,z],.72,'feed')
        pipe(k,[a,height*.88,z],[a,height*.88,z-4.5],.72,'feed')
        put(k,'pressure',a,3.8,z+.78,1.45)
      }
      reliefCap(k,x,6.2,z,1.18,ctx.heatOn!==false)
      k.add('pipes',{x:x-s*3,y:.31,z:z+1.05,scale:1.68})
      pipe(k,[x,0,z],[x,6.2,z],.3,'returnPipe')
    }
    if(shape==='mine') {
      // 矿井口与工坊岩台：嵌入式窄轨矿车线与矿筐道具
      for(const m of sides) k.box('hoist',0,.028,s*2.8+m*.52,w*1.9,.056,.095)
      for(let rx=-w+2;rx<w-2;rx+=1.35) k.box('barkSeal',rx,.016,s*2.8,.22,.032,1.5)
      if(k.lod) put(k,'oreBasket',s*46.2,0,s*5.5,1.35)
    }
    if(shape==='bazaar' || shape==='terraces') {
      // 中环集市与各环台地：成排毛皮肉干早市棚
      furStall(k,s*46.2,5.8,tau/2,s<0?'jerky':'pelts')
      furStall(k,s*46.2,-5.8,0,s<0?'cloak':'snowshoes')
      if(shape==='bazaar' && k.lod) {
        furStall(k,-s*24,s*4.67,s>0?tau/2:0,s<0?'jerky':'kettle')
      }
    }
    if(shape==='shrine') {
      // 白火教区与委员会岩台：白瓷冰雕柱廊与日轮圣徽
      for(let i=0;i<5;i++) {
        const px=s*(8+i*8.2)
        k.box('enamel',px,4.2,z,1.05,8.4,1.05)
        k.box('bank',px,8.52,z,1.22,.24,1.22)
        put(k,'sunSeal',px,7.1,z+.64,1.25)
      }
      shard(k,s*45.89,-.11,s*6.28,1.83,3.46)
      if(k.lod) put(k,'votive',s*45.2,0,s*5.4,1.2)
      emitLight(ctx,{id:'votive'+s,kind:'crystal',position:[s*45.71,1.69,s*5.71],color:0x94d9ff,
        intensity:.58,distance:4.29,pool:1.8})
    }
    if(street||span) {
      // 跨井铁廊桁架底腹与保温主铜管
      for(let i=0;i<16;i++) {
        const a=-w+w*i/8,b=a+w/8
        k.rod('hoist',[a,-7.2,s*3.9],[b,-.3,s*3.9],.28)
        k.rod('hoist',[a,-.3,s*3.9],[b,-7.2,s*3.9],.28)
      }
      k.box('hoist',0,-7.2,s*3.9,w*2,.64,.68)
      pipe(k,[-w,-2,s*4.5],[w,-2,s*4.5],.45,'feed')
    }
    if(steel||span) {
      // 北侧高架缆索钢塔与挂霜抛物线主索（拉近至 -d-4.5，街景与俯瞰锐利清晰）
      const head=-d-4.5,end=head-24
      for(const dx of sides) {
        const px=x+dx*1.55
        k.box('hoist',px,5.5,head,.4,15,.46)
        k.rod('hoist',[px,-1,head+5.5],[px,8.5,head],.21)
        for(let j=0;j<10;j++) {
          const point=i=>[px,12.5+2*i/10-2.6*(1-(i/5-1)**2),head-24*i/10]
          k.rod('hoist',point(j),point(j+1),.15)
          const snow=i=>{const [xx,y,zz]=point(i);return [xx,y+.115,zz]}
          k.rod('rime',snow(j),snow(j+1),.078)
        }
      }
      k.box('feed',x,12.5,head,4,.54,.76)
      shoulder(k,x,end,18,1,true)
      if(span) {
        k.box('underIce',x,-.54,head,6,1,5)
        k.box('barkSeal',x,.04,head,5.7,.13,4.51)
        k.add('winch',{x,y:.11,z:head,scale:1.28})
      }
    }
    if(rim) {
      // 井沿城界：被暴雪截断的最后一级石阶与雪脊路标
      detail(k,'arch.stepRun.stone',{x:s*4.03,z:-d+1.56,w:2.56,h:.86,d:2.88,yaw:tau/2,
        remap:{weatheredStone:'frost'}},()=>{
        for(let n=0;n<10;n++) k.box('underIce',s*4.03,.043*(n+1),-d+2.856-.288*n,2.56,.086*(n+1),.289)
      })
      k.box('underIce',s*4.03,.34,-d-.78,2.57,.88,1.83)
      k.box('bank',s*4.03,.82,-d-.78,2.58,.09,1.83)
      for(let i=0;i<4;i++) {
        put(k,'ridgeSign',s*(6.5+i*.7),0,-d-2*i,1.25)
        k.box('underIce',s*(6.5+i*.7),-.41,-d-2*i,3,.82,2.12)
        k.box('bank',s*(6.5+i*.7),-.05,-d-2*i,3.12,.13,2.12)
      }
    }
  }
}
