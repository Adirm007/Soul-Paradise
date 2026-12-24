import {studio,sides,tau,around,motion,detail,emitLight} from './materials.js'
import {attendant,repairBay,coalBunker,waitingHall,put,mains,flue,pipe,icicles,lodgeRoof,reliefCap,snowLine} from './props.js'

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
  if(ctx.districtLayout)return dressV4(k,ctx)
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

// V4 的地表、踏鼻、挡墙和门灯由 terrainSkin 统一提供。这里的全部小景只锚到
// 具体台地或桥轴，不从区中心或旧宽深推算街道。
// 每次向场景申请一个独立批次。draw 在街区坐标中定位，不继承调用处的局部矩阵。
function separate(k,ctx,cutKind,name,draw,{light=false,staticScenery=false,bridgeSupport}={}) {
  if(typeof ctx.motion!=='function')return draw(k)
  const id=ctx.id+'.'+name
  ctx.motion({id,pivot:[0,0,0],draw:raw=>draw(studio(raw,ctx)),update(group) {
    if(group.userData.cutKind===cutKind)return
    group.userData.cutKind=cutKind
    if(bridgeSupport)group.userData.bridgeSupport=bridgeSupport
    if(staticScenery)group.userData.staticScenery=true
    if(light)group.userData.lightId=id
  }})
}

function iceFoot(k,layout,ctx) {
  const low=Math.min(...layout.bands),bottom=low-5.6
  // 俯瞰和多层街区按材质合批，显隐索引与投影仍跟随各自的墙段和屋基。
  const batching={staticScenery:k.lod===1||/middle_ring|ring_market|well_rim/.test(layout.id)}
  const deck=/boardwalk|catwalk|bridge_deck|roof_walk/
  for(const s of layout.surfaces) {
    const y=s.elevation.y
    const timber=deck.test(s.kind)
    for(const [i,a] of s.outline.entries()) {
      const edge=s.edge[i]
      if(edge.kind==='open')continue
      const b=s.outline[(i+1)%s.outline.length],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)
      const n=Math.max(1,Math.ceil(L/4.3)),w=L/n
      const draw=kit=>kit.at((a.x+b.x)/2,y,(a.z+b.z)/2,k=>{
        if(timber) {
          k.box('hoist',0,-.34,0,L+.04,.36,.28)
          for(let j=0;j<n;j++) {
            const x=(j+.5)*w-L/2
            for(const side of sides)k.rod('hoist',[x,-1.28,0],[x+side*w*.5,-.34,0],.088)
            k.box('oxblood',x,-.74,0,.16,1.21,.2)
          }
          pipe(k,[-L/2,-1.27,0],[L/2,-1.27,0],.115)
        } else {
          for(let j=0;j<n;j++) {
            const x=(j+.5)*w-L/2,h=y-bottom
            const r=.18+.17*Math.cos((i+j)*19.2)
            // 破冰棱沿石墙脚向深处收，顶缘与步面错开，台口不再有一条笔直裸板底。
            k.cylinder((i+j)%3?'deepIce':'underIce',x,-h*.55-.4,-.87,w*.42,w*.69,h*.86,6+(i+j)%3)
            if(k.lod&&w>1.6) {
              k.addModel((i+j)%2?'nature.snowIce.crackEdge':'nature.snowIce.cornice.m',
                {x,y:-.71-r,z:-.09,w:w*.91,h:.64+r,d:.57,lights:false,remap:crust})
              if((i+j)%3===1)icicles(k,x,-.17,.22,w*.82,Math.ceil(w*1.4))
            }
          }
          if(edge.kind==='rail')k.box('bank',0,.95,0,L,.095,.11)
        }
      },Math.atan2(dz,-dx))
      // 低于最低步面的连续裙边参与全城合批，能遮住下层行人的挡墙逐边退场。
      if(y+(edge.kind==='rail'?1:0)>low+.6)separate(k,ctx,'lot',s.id+'.wall.'+i,draw,batching)
      else draw(k)
    }
  }
  // 店龛后半部伸出平台时以岩柱或木挑架收底；桥屋独立吊挂在钢梁上。
  for(const l of layout.lots) {
    if(l.service)continue
    const [,b,c,f]=l.footprint, y=l.base.y
    const w=Math.hypot(c.x-f.x,c.z-f.z),d=Math.hypot(b.x-c.x,b.z-c.z)
    const exposed=/timber|iron_galleries|rope_platform/.test(layout.id)||l.door?.surface.endsWith('.red')
    const foundation=kit=>kit.at((c.x+f.x)/2,y,(c.z+f.z)/2,k=>{
      if(exposed) {
        for(const sign of sides) {
          const x=sign*w*.36
          k.box('hoist',x,-.69,-d*.5,.28,.31,d)
          k.rod('barkSeal',[x,-.7,-d*.94],[x,-3.12,-d*.24],.22)
          k.box('hoist',x,-1.91,-d*.24,.36,3.24,.34)
          k.box('feed',x,-3.09,-d*.24,.48,.21,.46)
        }
        k.box('hoist',0,-3.23,-d*.24,w*.84,.28,.33)
      } else {
        const h=y-bottom
        k.box('underIce',0,-h*.5-.2,-d*.46,w*.89,h,d*.82)
        k.cylinder('deepIce',0,-h*.56-.35,-d*.61,Math.min(w,d)*.48,Math.min(w,d)*.68,h*.9,7)
      }
    },l.yaw,l.owner.endsWith('.trestle_watch')?[1,.62,1]:1)
    if(y>low+.6)separate(k,ctx,'lot',l.owner+'.foot',foundation,batching)
    else foundation(k)
  }
}

// 岩面上的检修廊以铆接托臂支承。暖窗低于雪檐，卷扬房和裸露的运煤廊交替。
function driftHouse(k,hot,w,variant) {
  k.box('hoist',0,-2.81,.12,w+.22,.32,3.6)
  for(const side of sides) {
    const x=side*w*.36
    k.rod('hoist',[x,-2.94,1.77],[x,-5.36,-1.17],.14)
    k.box('oxblood',x,-1.38,1.28,.21,2.62,.22)
  }
  const open=variant===0
  k.box(open?'underIce':variant===1?'oxblood':'barkSeal',0,-1.4,open?-.66:0,w-.1,2.5,open?.62:2.48)
  if(open) {
    k.rod('feed',[-w/2,-1.97,1.7],[w/2,-1.97,1.7],.1)
    k.box(hot?'amber':'blueGlass',0,-1.2,-.32,w*.6,.77,.1)
    k.rod('hoist',[-w*.35,-2.65,1.24],[w*.35,-.16,1.24],.1)
  } else {
    for(const side of sides) {
      const x=side*w*.19
      k.box('hoist',x,-1.41,1.24,w*.28,1.48,.2)
      k.box(hot?'amber':'blueGlass',x,-1.41,1.37,w*.23,1.16,.07)
      if(k.lod)k.box('barkSeal',x,-1.42,1.42,.09,1.23,.08)
    }
    if(variant===2){
      k.cylinder('hoist',w*.31,.44,-.74,.29,.38,1.42,7)
      k.cylinder('feed',w*.31,1.07,-.74,.41,.41,.16,7)
    }
  }
  for(const side of sides) {
    k.box('barkSeal',0,-.16,side*.94,w+.24,.21,2.04,.25*side)
    k.box('blueRoof',0,.01,side*.94,w+.31,.19,2.08,.25*side)
  }
}

// 从井心向 +X 起算，沿 +Z 量角。检修廊只凿在矿带、索站后壁或供热支线一侧。
// 每处给出中心角、半角、廊型。朝向由实际崖线决定，另一面完整留给冰斗。
const workings={
  well_floor:[[118,14,1]],
  mainshaft:[[-76,30,2],[34,18,0]],
  lower_timber:[[169,24,0]],
  boiler_ward:[[-123,27,2],[17,10,1]],
  mine_gate:[[4,25,0],[115,21,2]],
  middle_ring:[[-161,17,1]],
  ring_market:[[95,19,0],[-19,14,1]],
  workshop_ledges:[[58,18,2]],
  iron_galleries:[[-97,28,0],[153,17,1],[39,18,2]],
  upper_terraces:[[-58,12,1]],
  parish_ice:[],
  committee_ledge:[[-15,14,1]],
  cable_station:[[-113,20,0],[24,13,2]],
  rope_platform:[],
  well_rim:[]
}
const shale={moss:'snowSlush',lichenRock:'granite',ochreCliff:'blackwellShale',strataRock:'strataRock'}
const blueIce={moss:'snowSlush',lichenRock:'glacier',ochreCliff:'granite',strataRock:'glacier'}
const crust={driftSnow:'snowSlush'}

// 局部 Z 正向入井。岩模以顶后沿为原点，雪檐和冰碛以底心为原点，因而冰层可以盖过岩面。
function shoulderFace(k,w,h,style,code,gallery,hot) {
  const drift=style==='snowSlush',rock=style==='blackwellShale'
  const lean=Math.sin(code*2.37),wave=Math.cos(code*1.29)
  const depth=3.5+wave*.84,turn=lean*.14
  const type=gallery!==undefined?'cave':rock?(wave<0?'ledge':'convex'):
    drift?'concave':(wave<0?'overhang':'straight')
  const face='nature.cliffFace.'+type+(h<9?'.h6':h<17?'.h12':'.h24')
  // 连续岩芯埋在坡肩下，邻段端部互压。模件随层理错向，外圈不再有逐段平顶。
  k.box('underIce',0,-h*.5-.83,-1.85,w+1.42,h-1.3,3.86)
  k.addModel(face,{x:-lean*.34,y:-.61+wave*.17,z:-1.17,yaw:turn,w:w+1.05,
    h:h+.14,d:depth+.84,remap:rock||gallery!==undefined?shale:blueIce,lod:1,lights:false})
  if(gallery!==undefined) {
    // 卷扬房托座向后埋进矿脉，挑梁伸到窗外。窄跨为露天运管栈。
    const level=-1.12+.31*lean
    const width=Math.min(w*.88,8.9)
    k.at(0,level,3.86,()=>{
      driftHouse(k,hot,width,gallery)
      for(const s of sides){
        k.box('hoist',s*width*.36,-2.97,-1.44,.31,.29,5.72)
        k.rod('hoist',[s*width*.36,-5.36,-1.17],[s*width*.36,-5.36,-4.2],.17)
      }
      // 从上方看也能看到检修廊和山体相连的承台，外沿仍留出钢挑梁。
      k.box('underIce',0,-3.64,-2.71,width*.95,1.04,4.81,.06)
      k.box('blackwellShale',width*lean*.12,-4.85,-3.19,width*.69,1.76,4.2,.21,turn)
      k.rod('feed',[-width*.5,-3.12,1.23],[width*.5,-3.12,1.23],.14)
    },turn*.47)
    k.ball('snowSlush',-.12*w,-.65,-.84,w*.51,.54,2.05)
  } else if(rock) {
    // 逆风裸岩分两阶，只在背风凹处留积雪，页岩台唇外露。
    const rise=Math.min(3.6,h*.42)+.4*wave
    k.box('blackwellShale',w*.06,-rise-.59,2.5,w*.81,1.26,2.85,.07,-turn,lean*.066)
    k.box('underIce',w*.04,-rise-1.56,1.52,w*.66,2.11,3.83,.31,turn)
    k.addModel('nature.rockSet.moraine.l',{x:w*.14,y:-rise-.39,z:3.18,
      w:w*.63,h:1.18+.26*lean,d:2.68,yaw:.24-wave*.44,lights:false})
    k.ball('snowSlush',-w*.21,-.65,-.57,w*.33,.45,1.84)
  } else if(drift) {
    // 风吹雪越过崖肩，积雪渐落到下一道缓坡；檐下留一线蓝冰。
    k.ball('snowSlush',.06*w,-.65,-.6,w*.61,.96,3.38)
    k.addModel(lean>0?'nature.snowIce.cornice':'nature.snowIce.cornice.m',
      {x:-.08*w,y:-1.35,z:1.64,w:w*.93,h:1.43,d:3.4,yaw:turn,remap:crust,lights:false})
    if(k.lod&&wave<0)icicles(k,-w*.1,-1.18,2.95,w*.62,7)
  } else {
    // 断冰随倾角错开，碎片收在崖脚，避开直立等高的冰笋轮廓。
    k.addModel(wave<0?'nature.snowIce.crackEdge':'nature.snowIce.drift.m',
      {y:-1.24,z:-.18,w:w+1,h:1.5,d:4.9,yaw:-turn,remap:crust,lights:false})
    for(const sign of sides) {
      const drop=h*(sign<0?.48:.69)
      k.box('deepIce',w*.19*sign,-drop*.5-1.36,depth*.62,1.4+wave*.31,drop,1.45,
        -.14,turn,.19*lean+.1*sign)
    }
  }
  // 起伏的裸岩从雪层里露出来。断层处保留暗色切面，背风面连成低缓雪坡。
  // 下切的过桥鞍部只用原有岩肩，避开从井壁穿出的长桥和索道。
  if(h>8&&gallery===undefined){
    if(rock){
      const height=1.9+.86*lean
      k.box('blackwellShale',w*.07,-.53,-.53,w*.86,height,3.73,.24,turn,.15*wave)
      k.box('underIce',-w*.29,-.97,1.12,w*.38,2.43,2.48,.34,-turn,-.23)
      k.ball('snowSlush',w*.23,height*.42-.53,-.97,w*.34,.34,1.49)
    }else if(drift){
      k.ball('snowSlush',-.03*w,-.35,-.23,w*.67,1.03+.4*lean,3.51+.56*wave)
    }else if(wave>.08){
      k.box('deepIce',w*.16,-.68,1.02,w*.54,1.89,2.15,.38,turn,.32*lean)
      k.box('underIce',-w*.18,-.85,.71,w*.27,1.9,2.87,-.14,turn,-.31)
    }
  }
  if(gallery===undefined&&wave<.45) {
    const level=-h*(.52+.1*lean)
    k.at(w*.1*wave,level,2.66,()=>{
      k.cylinder('underIce',0,(level+h)*-.5,0,1.55,2.62,level+h,7)
      k.addModel(rock?'nature.snowIce.drift':'nature.rockSet.moraine.m',
        {y:-.43,z:.89,w:4.15,h:1.21,d:3.54,remap:crust,lights:false})
    },-turn,[Math.min(1.6,w/5),1,1])
  }
}

function rimWall(k,ctx,d) {
  const id=d.id.split('.').at(-1)
  const deep=Math.min(...d.bands,...d.backdrop.map(b=>b.height),
    ...(ctx.roads??[]).flatMap(r=>r.connection?.centerline.map(p=>p.y)??[]))
  const low=Math.min(...d.bands),floor=Math.min(deep-4.6,low-10)
  const phase=wards[id][0]+Math.round(d.origin.y)
  const hot=ctx.heatOn!==false
  // 谷底两条错开的冰碛脊从桥缝下穿过，矿槽一侧露出碎岩。
  for(const [x,z,w,angle] of [[-9,-8,22,.31],[7,11,18,-.5]]) {
    k.at(x,floor,z,()=>{
      k.ball('deepIce',0,.24,0,w*.61,1.54,5.21)
      k.ball('snowSlush',-w*.1,1.31,.35,w*.46,.62,4.17)
      k.addModel('nature.rockSet.moraine.l',{x:w*.31,y:.46,z:-1.36,w:6.8,h:2,d:4.55,lights:false})
    },angle+phase*.17)
  }
  if(id==='iron_galleries'||id==='ring_market')mineTerraces(k,ctx,id,floor)
  // 井沿外圈由 terrain-skin 的 rimShelf 直接按雪坡高度放样。
  if(id==='well_rim')return
  let run=0,last='',first=''
  for(const [i,back] of d.backdrop.entries()) {
    const [a,b]=back.ring,dx=b.x-a.x,dz=b.z-a.z,w=Math.hypot(dx,dz)
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=back.height-.42,h=y-floor
    const angle=Math.atan2(z,x)*360/tau
    const seam=workings[id].find(([bearing,span])=>Math.abs((angle-bearing+540)%360-180)<=span)
    const notch=y<low-.6||h<6
    let style=!notch&&seam?'gallery':back.style
    // 旧档的背景线可能整圈都是 glacier。长冰壁用雪槽和断层隔开，含首尾接缝。
    if(i===0)first=style
    if((style===last&&run===2)||(style===first&&i===d.backdrop.length-1)) {
      const choices=Math.cos(i*1.39+phase)>0?['blackwellShale','snowSlush','glacier']:['snowSlush','glacier','blackwellShale']
      style=choices.find(s=>s!==last&&(i!==d.backdrop.length-1||s!==first))
    }
    run=style===last?run+1:1
    last=style
    const gallery=style==='gallery'?(run===2?(seam[2]+1)%3:seam[2]):undefined
    k.at(x,y,z,()=>shoulderFace(k,w,h,style,i+phase,gallery,hot),Math.atan2(-dz,dx))
  }
}

// 弦桥横梁、铜管与悬缆都沿真实桥轴运算，最低一根管位于桥面之下。
function spanFrame(k,c,rope,ctx) {
  const a=c.from.at,b=c.to.at,dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)
  const n=Math.ceil(L/2.9),r=c.width/2+.11
  k.at(a.x,a.y,a.z,()=>{
    for(const sign of sides) {
      const pt=(u,h)=>[u*L,h+(b.y-a.y)*u,sign*r]
      for(let i=0;i<n;i++) {
        const u=i/n,v=(i+1)/n
        if(rope) {
          const line=t=>pt(t,3.7-3.8*t*(1-t))
          k.rod('barkSeal',line(u),line(v),.103)
          k.rod('ropeHemp',pt(u,-.16),line(u),.052)
          if(k.lod)k.box(i%2?'oxblood':'felt',...pt(u,2.62-3.8*u*(1-u)),.52,1.02,.047,0,.19*sign)
        }else{
          k.rod('hoist',pt(u,-1.36),pt(v,-1.36),.145)
          k.rod('feed',pt(u,-.74),pt(v,-.74),.16)
          k.rod('hoist',pt(u,-1.42),pt(v,-.18),.099)
          if(c.width<2.1)continue
          k.rod('hoist',pt(u,-.2),pt(u,3.7),.136)
          if(i===n-1)k.rod('hoist',pt(1,-.2),pt(1,3.7),.136)
          k.rod('hoist',pt(u,3.62),pt(v,3.62),.18)
          k.rod('oxblood',pt(u,i%2?3.6:.31),pt(v,i%2?.31:3.6),.114)
          if(sign===1&&i%2===0) {
            k.box('hoist',L*u,3.74+u*(b.y-a.y),0,.23,.21,2*r+.4)
            k.box('bank',L*u,3.87+u*(b.y-a.y),0,.28,.07,2*r+.42)
          }
        }
      }
    }
  },Math.atan2(-dz,dx))
  if(!rope&&k.lod&&c.width>=2.1)for(let i=0;i<n;i+=2) {
    const u=i/n
    const draw=kit=>{
      put(kit,'lamp',a.x+dx*u,a.y+3.03+u*(b.y-a.y),a.z+dz*u,.56,Math.atan2(-dz,dx))
    }
    if(c.from.surface)separate(k,ctx,'fixture',c.id+'.cross.'+i,draw,{light:true})
    else draw(k)
  }
}

function machine(k,c,ctx) {
  const low=c.from.at.y<c.to.at.y?c.from.at:c.to.at
  const high=low===c.from.at?c.to.at:c.from.at
  if(c.kind==='cable') {
    const dx=high.x-low.x,dz=high.z-low.z,L=Math.hypot(dx,dz)
    const at=(t,side=0)=>[low.x+t*dx+dz/L*side,low.y+6.4+t*(high.y-low.y)-3*t*(1-t),low.z+t*dz-dx/L*side]
    for(const s of sides){
      separate(k,ctx,'bridge',c.id+'.haul.'+s,kit=>{
        for(let j=0;j<10;j++)kit.rod('hoist',at(j/10,s*.74),at((j+1)/10,s*.74),.062)
      })
      const [x,y,z]=at(s>0?1:0)
      // 双缆固定在独立的窄门架上。轮房让视时跨谷绳端仍有明确的承重点。
      separate(k,ctx,'lot',c.id+'.gantry.'+s,kit=>kit.at(x,y,z,k=>{
        k.box('hoist',0,.19,0,3.89,.22,.21)
        for(const side of sides){
          k.rod('hoist',[side*1.74,-6.65,0],[side*1.74,.2,0],.099)
          k.rod('feed',[side*.74,-.12,0],[side*.74,.24,0],.12)
          k.rod('hoist',[side*1.74,-.86,0],[side*.92,.19,0],.067)
        }
      },Math.atan2(dx,dz)))
      // 两岸各自让视，保留对岸索架、跨谷双缆及运行中的吊篮。
      separate(k,ctx,'lot',c.id+'.wheel.'+s,kit=>{
        kit.addModel('arch.liftShaft.cableWheel.h12',{x,y:y-6.7,z,w:4,h:7.7,d:3,yaw:Math.atan2(dx,dz)})
      })
    }
    // 调度和雪暴时收车。吊篮悬杆与双索使用同一条垂度曲线，篮厢始终保持竖直。
    const running=ctx.cableRunning??(!['blizzard','storm'].includes(ctx.weather?.kind??ctx.weather)
      &&ctx.localHour>=10&&ctx.localHour<22)
    const cabin=kit=>{
      if(kit.hasModel('street.transitProp.cableCar'))kit.addModel('street.transitProp.cableCar',{y:-2.47,lights:false})
      else kit.add('cableCar',{y:-2.47,mat:'velkRedLacquer',lights:false})
      kit.box('hoist',0,.02,0,1.82,.12,.2)
      for(const s of sides)kit.rod('feed',[s*.74,.08,0],[0,-.68,0],.055)
    }
    motion(k,ctx,'express',[0,0,0],cabin,seconds=>{
      const [x,y,z]=at(running?.5+.367*Math.sin(.34*seconds):.88)
      return {x,y,z,yaw:Math.atan2(dx,dz)}
    })
    return
  }
  const h=high.y-low.y
  // 长井采用透空导轨，横梁和滑轮都在上站桥面以上。两岸镜头可从导轨之间看进井心。
  if(c.from.surface.split('.s.')[0]!==c.to.surface.split('.s.')[0]) {
    const r=c.width*.56
    // 竖井导杆、轮轴和上横梁是同一组，斜看井底时整架退出近景。
    separate(k,ctx,'lot',c.id+'.guide',kit=>kit.at(low.x,low.y,low.z,k=>{
      put(k,'pressure',r+.14,1,.34,.73)
      for(const s of sides) {
        const x=s*r
        k.box('hoist',x,h/2+1.04,0,.16,h+3.08,.27)
        k.rod('feed',[x*.83,.13,0],[x*.83,h+2.66,0],.042)
        k.rod('oxblood',[x,h+1.25,0],[x*.42,h+2.6,0],.099)
        for(const y of [.11,h+.08,h+2.53])k.box('feed',x,y,0,.32,.21,.42)
        k.ring('hoist',x*.62,h+2.25,0,r*.21,.08)
        k.rod('brass',[x*.62,h+2.25,-.19],[x*.62,h+2.25,.19],.105)
        k.box('oxblood',x,.37,0,.37,.74,.48)
      }
      k.box('hoist',0,h+2.67,0,r*2+.56,.31,.68)
      k.box('blueRoof',0,h+2.9,0,r*2+.72,.17,.85)
    }))
  }else{
    separate(k,ctx,'lot',c.id+'.cage',k=>{
      k.addModel('arch.liftShaft.cageTower.h12',{...low,y:low.y-.5,h:h+3.15,w:c.width+1.17,d:c.width+1.17})
      for(const s of sides)pipe(k,[low.x+s*c.width*.59,low.y,low.z],[low.x+s*c.width*.59,high.y+2.3,low.z],.093)
      put(k,'pressure',low.x+c.width*.62,low.y+1,low.z+.34,.73)
    })
  }
}

function vent(k,ctx,s,parish) {
  const {x,z}=s.holes[0].reduce((m,p,_,r)=>({x:m.x+p.x/r.length,z:m.z+p.z/r.length}),{x:0,z:0})
  const y=s.elevation.y,hot=ctx.heatOn!==false||parish
  k.at(x,y,z,()=>{
    k.cylinder('underIce',0,-1.2,0,1.91,2.08,2.32,12)
    k.cylinder(hot?'cinder':'grate',0,-.08,0,1.87,1.81,.08,12)
    for(let i=-5;i<=5;i++)k.box('grate',.29*i,.015,0,.11,.067,2*Math.sqrt(3-i*i*.0841))
    k.ring(parish?'brass':'feed',0,.08,0,1.82,.135,tau/4)
  })
  if(parish) {
    separate(k,ctx,'lot','sunPillar',kit=>kit.at(x,y,z,k=>{
      around(9,(px,pz,a,i)=>put(k,'votive',px*1.28,.07,pz*1.28,.63+(i%3)*.13,a))
      k.cylinder('floe',0,.87,0,.35,.64,1.6,8)
      put(k,'sunSeal',0,1.68,0,1.25)
    }))
  } else {
    for(const sign of sides)separate(k,ctx,'lot','flue.'+sign,kit=>
      flue(kit,ctx,x+sign*.82,y+.04,z,.82),{staticScenery:true})
    if(ctx.beam!==false)emitLight(ctx,{id:'well',kind:'window',shaft:true,direction:[0,-1,.07],
      position:[x,y+6.2,z],color:0xffedc1,distance:8.6,intensity:1.75,pool:2.76,drop:4.2})
  }
  if(hot)emitLight(ctx,{id:'vent',kind:'fire',position:[x,y+1.05,z],distance:5.3,intensity:1.35,
    color:parish?0xffecc2:0xff962a,pool:2.6})
}

// 每项是承载面、局部 xz、朝向和尺寸。用地坪的实际标高立物，不复用街边槽位。
const streetLife={
  well_floor:[['hearth',-13,-5,52,'heatMeter'],['bath',-5.6,3.5,95,'pineBench',.86],
    ['bath',5.7,4,-92,'pineBench'],['sun',6,13,-124,'street.tradeSet.lanternRack',.81]],
  mainshaft:[['charge',.17,8,-130,'street.tradeSet.slagPile',.78],['apron',-11.8,-3,57,'trainingValve'],
    ['valve',6,-10,18,'street.tradeSet.cartRepair',.76],['apron',1.7,2.4,-107,'heatMeter']],
  lower_timber:[['jetty',-14,4.3,82,'logBin'],['timber',-1,-5,-7,'street.tradeSet.drying',.79],
    ['cellar',12.6,9.8,196,'sled',.78],['timber',9,-2,-28,'heatMeter']],
  boiler_ward:[['rally',11,-7,-85,'unionBoard',1.1],['valves',-13.95,-4.18,84,'heatMeter',1.2],
    ['baths',-12,11.1,166,'pineBench'],['valves',1,3,154,'noticeBoard',.85]],
  mine_gate:[['rails',5,-2,6,'street.tradeSet.oreCart',.85],['office',-5,-12,75,'mineChart'],
    ['vault',3,14,-121,'pickStand'],['mouth',18,3,177,'street.streetLight.boundaryPost']],
  middle_ring:[['queue',-1,2.65,178,'street.tradeSet.grainScale',.75],['inn',-10,-7.2,75,'heatMeter'],
    ['clinic',1,10,117,'sled',.88],['flat',6.7,-12,11,'radiator']],
  ring_market:[['arcade',-12,3,141,'street.tradeSet.stallCanopy',.77],['arcade',8.5,-2,-27,'street.tradeSet.drying',.91],
    ['arcade',-4,-3.7,5,'cloak',.96],['smoke',-4,-8.7,57,'jerky'],['hide',-2.9,9.6,175,'rationScale']],
  workshop_ledges:[['crane',-6,6.8,40,'street.tradeSet.unloading',.86],['lens',5,-2.2,-47,'coreTray'],
    ['school',-15,-.15,26,'trainingValve',1.2],['crane',10,9.8,-105,'closedLoop']],
  iron_galleries:[['west',-30,.12,81,'cableReel'],['sentry',-17,-8,85,'pickStand',.7],
    ['east',30,2,-70,'street.tradeSet.lanternRack',.86],['lamps',18,-5,-90,'heatMeter']],
  upper_terraces:[['skins',-4,13.5,175,'pelts'],['red',-1,-8,36,'street.tradeSet.drying',.7],
    ['corner',-11,4,173,'sled'],['corner',5,1.9,167,'logBin',.83]],
  parish_ice:[['apse',-8,-9,37,'votive'],['walk',-8,8,82,'street.tradeSet.bookStall',.87],
    ['candles',6,1,-82,'votive',1.2],['candles',-5,1,91,'votive',1.2]],
  committee_ledge:[['bow',-4,8,-90,'tripod',1.28],
    ['suite',4,10,73,'heatMeter'],['seal',-13,-5,113,'street.streetLight.post']],
  cable_station:[['tower',4,-8,47,'travelClock',1.6],
    ['cargo',15.6,6,-57,'street.tradeSet.unloading',.83],['tower',15.3,-8.7,-15,'brake']],
  rope_platform:[['dock',-17,4.6,161,'street.tradeSet.ropeCoil',.93],['soup',18,.1,-86,'winchFrame'],
    ['soup',11.61,5.3,120,'postBag'],['dock',-9.7,2.94,-21,'cableReel',.7]],
  well_rim:[['rescue',-18,-7.9,55,'sled'],['last',15,5.7,-117,'street.tradeSet.lanternRack',.72],
    ['last',-4,5.3,180,'ridgeSign'],['patrol',5.5,-5.86,97,'tripod',1.15]]
}
// 井边悬挑架。框景冰挂的挂点与门楣共用世界高程，挑梁从最近一道房角伸出。
function frostBrackets(k,d,ctx) {
  const corners=d.lots.filter(l=>!l.service).flatMap(l=>l.footprint.map(p=>({...p,y:l.base.y+l.stories*3.32})))
  for(const {kind,at,yaw,asset} of d.framing) {
    if(kind!=='ice'||asset.endsWith('rockLip')||!corners.length)continue
    const {x,y,z}=at
    const cost=q=>Math.hypot(q.x-x,q.z-z)+Math.abs(q.y-y)*.17
    const tie=corners.reduce((a,b)=>cost(a)<cost(b)?a:b)
    const top=Math.min(tie.y-.09,y+.48)
    separate(k,ctx,'frame','bracket.'+x+'.'+z,k=>{
      k.at(x,y,z,()=>{
        k.box('barkSeal',0,.02,0,4.31,.28,.36)
        k.box('blueRoof',0,.19,0,4.4,.14,.51)
      },yaw)
      for(const s of sides) {
        const end=[x+1.72*s*Math.cos(yaw),y,z-1.72*s*Math.sin(yaw)]
        k.rod('hoist',[tie.x,top,tie.z],end,.113)
        k.rod('feed',[tie.x,top-.39,tie.z],end,.044)
        k.rod('barkSeal',[tie.x,top-1.65,tie.z],end,.119)
      }
    })
  }
}

// 只夹持坡道边缘。支腿在坡下与岩体咬合，沿热管每八米设换向箍与侧灯。
function roadWorks(k,c,bottom,ctx) {
  const line=c.steps?.anchors??c.centerline
  let since=4,tick=0
  for(let i=1;i<line.length;i++) {
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)
    if(L<.01)continue
    const scale=c.width*.5/L
    const side=(p,lift,s=1)=>[p.x+s*dz*scale,p.y+lift,p.z-s*dx*scale]
    if(!c.steps&&c.kind!=='lift')k.rod('hoist',side(a,-.28),side(b,-.28),.11)
    since+=L
    if(since<7.7)continue
    since=0
    const foot=Math.min(bottom,b.y-3.65)
    const distance=b.y-foot
    const yaw=Math.atan2(dx,dz)
    separate(k,ctx,'lot',c.id+'.pier.'+i,kit=>kit.at(b.x,b.y,b.z,k=>{
      k.box('hoist',0,-.43,0,c.width+.57,.37,.45)
      for(const s of sides){
        k.box('underIce',s*c.width*.34,-distance/2-.44,0,.47,distance,.46)
        k.rod('hoist',[s*c.width*.34,-.47,0],[-s*c.width*.34,-2.44,0],.102)
      }
      if(c.kind==='ramp') {
        k.cylinder('deepIce',0,-distance*.62,0,c.width*.41,c.width*.8,distance*.9,7)
        k.box('hoist',-c.width/2,.2,0,.13,1.22,.14)
      }
    },yaw))
    let offset=(tick++%2?1:-1)*(c.width*.5+.13)
    // 换乘梯在回头坡内侧落脚，侧灯翻到另一侧，不挤占梯口。
    const nearLanding=side=>ctx.districtLayout.connections.some(link=>[link.from.at,link.to.at].some(p=>
      Math.abs(p.y-b.y)<1.8&&Math.hypot(p.x-b.x-side*Math.cos(yaw),p.z-b.z+side*Math.sin(yaw))<.69))
    if(nearLanding(offset))offset=-offset
    if(nearLanding(offset))continue
    separate(k,ctx,'fixture',c.id+'.railLamp.'+i,kit=>kit.at(b.x,b.y,b.z,k=>{
      k.box('hoist',offset,.83,0,.13,2.45,.14)
      if(k.lod)put(k,'lamp',offset,1.99,0,.72)
    },yaw))
  }
}
// 转折处把管箍连同立柱分段，让近端退出时仍看得到远处走向。竖井上站的横向接驳
// 有公共护栏，不再叠一根从井架直穿画面的长管。区内坡道下加逐段落地的冰石护坡。
function slopeRail(k,ctx,c,local) {
  if(c.kind==='lift'||c.kind==='cable')return
  const path=c.steps?.anchors??c.centerline
  let run=[],length=0,start=0
  function flush(){
    if(!run.length)return
    const span=run
    separate(k,ctx,'lot',c.id+'.handrail.'+start++,kit=>{
      for(const [i,{a,b,len,nx,nz}] of span.entries()){
        const p=(u,h)=>[u.x+nx,u.y+h,u.z+nz]
        kit.rod('feed',p(a,.78),p(b,.78),c.steps?.052:.069)
        if(i===0||i%4===0)kit.rod('hoist',p(a,-.21),p(a,.8),.067)
        if(i===span.length-1)kit.rod('hoist',p(b,-.21),p(b,.8),.067)
        if(!local||c.kind!=='ramp')continue
        const dy=b.y-a.y
        kit.at((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,k=>{
          const slope=Math.atan2(dy,len),w=Math.hypot(len,dy)
          k.box('underIce',0,-1.19,-c.width/2+.18,len+.07,1.86,.47)
          k.box('floe',0,-.29,-c.width/2+.05,w+.08,.42,.56,0,0,slope)
          k.box('snowSlush',0,-.09,-c.width/2-.16,w+.08,.13,.24,0,0,slope)
        },Math.atan2(a.z-b.z,b.x-a.x))
      }
    },{staticScenery:true})
    run=[]
    length=0
  }
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
    if(len<.01)continue
    const f=(c.width*.5+.045)/len
    run.push({a,b,len,nx:dz*f,nz:-dx*f})
    length+=len
    if(length>=4.6)flush()
  }
  flush()
}
// 承接桥面下的空档。近层斜穿画面，检修窗和主街错开，留出市集通往井底的吊笼净空。
function mineTerraces(k,ctx,id,floor) {
  // 铁廊的绞盘、空轨和装车跨与市集背后的柴场、检修房分开排布。
  const rows=id==='iron_galleries'
    ? [[-34,9,-14,10,-4.6,[2,'cableReel',0]],[-14,10,11,15,-6.2,['mineCart',1,'oreBasket','winchFrame']],
      [-37,-12,-24,-16,-4.1,['oreBasket',0]],[-5,-15,14,-17,-5.7,[1,'mineCart',2]]]
    : [[-19,15,-6,17,-5.5,[0,'logBin']],[-6,17,7,19,-6.8,['sled',1]],[7,19,22,20,-4.9,[2,'cableReel','logBin']]]
  for(const [x,z,u,v,y,bays] of rows) {
    const length=Math.hypot(u-x,v-z),w=length/bays.length
    k.at(x,y,z,()=>{
      k.box('hoist',length/2,-.25,0,length+.41,.49,5.8)
      for(const [i,bay] of bays.entries()){
        const t=w*(i+.5)
        if(typeof bay==='number'){
          k.cylinder(bay===2?'underIce':'deepIce',t,(floor-y)/2,0,w*.55,w*.76,y-floor,6+bay)
          k.at(t,2.78,0,()=>driftHouse(k,ctx.heatOn!==false,w-.36,bay),z>0?Math.PI:0)
        } else {
          for(const side of sides)k.box('hoist',t,(floor-y)/2,side*1.8,.42,y-floor,.48)
          k.box('grate',t,-.02,0,w+.02,.13,4.38)
          put(k,bay,t,.04,0,1.19,bay==='cableReel'||bay==='sled'?tau/4:0)
          k.ball('snowSlush',t-w*.31,.06,1.86,w*.23,.31,.72)
        }
        for(const side of sides){
          k.box('oxblood',t,.4,side*2.8,.16,1.3,.17)
          k.rod('hoist',[t,-.24,side*2.7],[t,-2.66,side*1.7],.16)
        }
      }
      for(const side of sides)pipe(k,[0,.88,side*2.8],[length,.88,side*2.8],.085)
    },Math.atan2(z-v,u-x))
  }
}

// 矿灯模型在地形层关闭自带灯，这里从灯芯高度注册，梯脚与拱梁沿真实通道取位。
const warmStops={
  well_floor:[6.1,-3.75,-53,.66],
  mainshaft:[-13.6,.1,13,.57],
  middle_ring:[1,-2.5,16,.62],
  ring_market:[-2.1,10.2,175,.56],
  workshop_ledges:[6.1,11.3,174,.71],
  upper_terraces:[-1.75,-1.25,3,.72],
  parish_ice:[-6.6,14.85,146,.54],
  committee_ledge:[.1,-2.7,156,.58],
  cable_station:[-.48,-1.47,3,.58],
  rope_platform:[-14.6,5.36,178,.59],
  well_rim:[5.3,-5.3,82,.64]
}
function lightStreet(k,ctx,d) {
  const lit=[]
  function lamp(id,p,drop,kind,color,surface) {
    emitLight(ctx,{id,kind,color,drop,surface,main:id==='stop',position:[p.x,p.y+drop,p.z],distance:6.4,pool:2.5})
    lit.push(p)
  }
  const stop=warmStops[d.id.split('.').at(-1)]
  if(stop) {
    const [x,z,degrees,scale]=stop,y=d.spawn.at.y
    const hot=ctx.heatOn!==false
    const stove=/mainshaft|upper_terraces|workshop_ledges|ring_market/.test(d.id)
    separate(k,ctx,'fixture','stop',kit=>kit.at(x,y,z,k=>{
      if(!hot)put(k,'lamp',0,0,0,1.2)
      else if(stove)put(k,'whiteStove',0,0,0,1.34)
      else brazierStation(k,0,0)
    },degrees*tau/360,scale),{light:true})
    lamp('stop',{x,y,z},scale*(hot?1.48:.62),hot?'fire':'cold',hot?0xffb976:0xffdbac,d.spawn.surface)
  }
  for(const [i,f] of d.framing.entries()) {
    if(f.asset.endsWith('minerLamp'))lamp('mine.'+i,f.at,2.24,'cold',0xffdbac)
    if(f.asset.endsWith('boundaryPost'))lamp('gate.'+i,f.at,1.36,'wall',0xffcb91)
  }
  for(const c of d.connections) {
    const a=c.from.at,b=c.to.at
    if(c.kind==='bridge'&&c.width>=2.1&&!d.id.endsWith('rope_platform')){
      const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/2.9)
      for(let i=0;i<count;i+=2){
        const t=i/count
        lamp(c.id+'.cross.'+i,{x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)},3.18,'lamp',0xffcc88)
      }
    }
    if(!c.steps&&c.kind!=='ramp')continue
    const path=c.steps?.anchors??c.centerline
    const i=a.y<b.y?0:path.length-1,p=path[i],q=path[i?i-1:1]
    const dx=q.x-p.x,dz=q.z-p.z,r=(c.width/2+.1)/(Math.hypot(dx,dz)||1)
    const side=i?-1:1
    const foot={x:p.x+side*r*dz,y:p.y,z:p.z-side*r*dx}
    if(lit.some(l=>Math.hypot(foot.x-l.x,foot.y-l.y,foot.z-l.z)<2.8))continue
    separate(k,ctx,'fixture',c.id+'.toe',kit=>kit.at(foot.x,foot.y,foot.z,k=>{
      k.cylinder('hoist',0,.53,0,.085,.15,1.62,6)
      k.cylinder('feed',0,1.34,0,.25,.16,.14,6)
      put(k,'lamp',0,1.41,0,.68)
    }),{light:true})
    lamp(c.id+'.toe',foot,1.73,'wall',0xffc487,i?c.to.surface:c.from.surface)
  }
}

// 冬市的店面以朝向街心的外墙为原点。门牌留给可入内的主屋，附屋只开售货窗、库板门。
// 一间屋的石脚、货架、垂冰、烟囱和雪顶共用一个让视包围盒。
function winterShop(k,ctx,w,d,h,trade,variant) {
  const post=variant%2?'oxblood':'barkSeal'
  const cloth=['oxblood','felt','returnPipe'][variant%3]
  const front=trade!==null,loft=h>4.4
  const lit=ctx.heatOn!==false?'amber':'blueGlass'
  const half=w/2
  k.box('underIce',0,-3.4,-d/2,w+.14,7,d+.14)
  k.box('hoist',0,.13,-d/2,w+.33,.3,d+.27)
  k.box(variant%3===1?'panel':loft?'floe':'barkSeal',0,h/2,-d/2,w,h,d)
  for(const sign of sides){
    const x=sign*(half-.1)
    k.box(post,x,h/2,0,.23,h,.23)
    k.box(post,x,h/2,-d,.23,h,.23)
    k.box('barkSeal',sign*half,1.52,-d*.55,.15,1.52,d*.57)
    k.box(variant%2?'blueGlass':lit,sign*(half+.08),1.52,-d*.55,.07,1.2,d*.49)
    for(let i=-1;i<2;i++)k.box(post,sign*(half+.14),1.52,-d*(.55+.14*i),.09,1.31,.078)
    k.box('blueRoof',sign*(half+.15),2.35,-d*.55,.44,.13,d*.66,0,0,-sign*.24)
    k.box(post,sign*half,.38,-d/2,.19,.28,d+.18)
  }
  // 上层沿街挑出的连窗，暖色格扇与坡下半开的木百叶交替。
  function lights(y,n,z,glow){
    const pitch=(w-.52)/n
    k.box('barkSeal',0,y,z,w-.34,1.58,.24)
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*pitch
      k.box(i%3===2?'blueGlass':glow,x,y,z+.15,pitch-.16,1.31,.1)
      k.box(post,x,y,z+.23,.061,1.37,.08)
    }
    k.box(post,0,y+.22,z+.24,w-.31,.081,.069)
    k.box('snowSlush',0,y-.79,z+.14,w-.28,.1,.48)
  }
  if(loft){
    lights(h-1.22,Math.ceil(w/1.42),.1,lit)
    k.box(post,0,h-2.17,-d/2,w+.24,.27,d+.37)
    for(const s of sides)k.rod('hoist',[s*w*.37,h-2.9,0],[s*w*.37,h-2.16,.62],.085)
  }
  if(front){
    lights(1.51,Math.ceil(w/1.9),0,lit)
    k.box(post,0,.5,.51,w-.48,.91,.89)
    k.box('panel',0,.95,.53,w-.26,.13,1.03)
    k.box(cloth,0,.59,1,w*.7,.62,.06)
    put(k,trade,-w*.14,1.03,.67,trade==='jerky'?.68:.76)
    put(k,variant%2?'kettle':'tankards',w*.26,1.03,.68,.63)
    for(const s of sides){
      k.rod('feed',[s*(half-.33),1.77,.05],[s*(half-.33),2.48,1.38],.059)
      put(k,'lamp',s*(half-.39),1.73,1.11,.66)
    }
    k.box(cloth,0,2.69,.7,w+.15,.16,1.73,.32)
    k.box('blueRoof',0,2.82,.59,w+.22,.13,1.52,.32)
    for(let i=0;i<7;i++)k.box(i%2?cloth:post,(i-3)*w/7,2.31,1.49,w/7-.018,i%2?.34:.26,.08)
    if(k.lod===2)icicles(k,w*.3,2.28,1.56,w*.34,6)
  } else {
    lights(1.58,Math.ceil(w/1.58),0,variant%2?lit:'blueGlass')
    k.at(0,0,.42,()=>mains(k,w-.27,.086,variant%2===1))
  }
  // 雪脊和单向坡屋面分开塑形。山墙逐层收窄，封住斜看屋顶的空三角。
  const lean=variant%3===2,run=d/2+.37,slope=lean?.21:loft?.48:.36
  const rise=run*Math.tan(slope)
  for(let i=0;i<8;i++){
    const t=1-(i+.5)/8
    k.box(post,0,h+(1-t)*rise*(lean?2:1),lean?-d*(1-t/2):-d/2,w,rise*(lean?2:1)/8+.012,d*t)
  }
  for(const s of lean?[1]:sides){
    const z=-d/2+(lean?0:s*run/2),len=run*(lean?2:1)/Math.cos(slope)
    k.box(post,0,h+rise*(lean?1:.5),z,w+.65,.26,len,s*slope)
    k.box('blueRoof',0,h+.21+rise*(lean?1:.5),z,w+.77,.19,len+.09,s*slope)
  }
  if(!lean)k.rod('bank',[-half-.41,h+rise+.24,-d/2],[half+.41,h+rise+.24,-d/2],.17)
  if(variant!==2){
    const x=(variant%2?1:-1)*w*.28
    k.cylinder('oxblood',x,h+rise,-d*.62,.32,.43,2.48,8)
    for(const u of [.88,1.18])k.cylinder('hoist',x,h+rise+u,-d*.62,.41,.41,.1,8)
    k.cylinder('bank',x,h+rise+1.28,-d*.62,.32,.39,.12,8)
  }
  if(k.lod===2)icicles(k,-w*.23,h,.39,w*.5,8)
}

// 雪墙沿折线各段内收，供热管有抱箍和撑脚。为侧巷断开，不跨过街梯、路口和服务台。
// 雪帽收在墙顶以内。墙脚临空时 foot 为 false，外侧不堆雪。
function snowWall(k,w,rise,heating,foot=true) {
  k.box('underIce',0,rise/2-1.6,0,w,rise+3.2,.79)
  k.box('barkSeal',0,rise,0,w+.04,.16,.93)
  k.box('bank',0,rise+.12,0,w-.03,.1,.84)
  const n=Math.ceil(w/1.7)
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n-w/2
    k.box('floe',x,rise*.45,.41,w/n-.049,rise*.91,.14)
    const edge=w/2+.03-Math.abs(x)
    k.ball('bank',x,rise+.07,.03,Math.min(w/n*.77,edge),.21+.11*Math.cos(i*3),.46)
    if(foot&&i%2===0)k.ball('snowSlush',x,.02,.48,Math.min(w/n*.76,edge),.24,.56)
  }
  if(heating)k.at(0,.02,.59,()=>mains(k,w,.079,w>4))
}

// 窄槽两侧压铁边，每几块格栅留一节化雪口，鞋印沿着行走弧线内外错落。
function gutter(k,w) {
  // 一体井盖包住窄箅，井口嵌在结霜的石沿内，不让横档悬在雪上。
  k.box('underIce',0,.006,0,w,.027,.54)
  k.box('hoist',0,.021,0,w-.09,.02,.33)
  for(const s of sides)k.box('feed',0,.033,s*.173,w-.04,.018,.026)
  const n=Math.ceil(w/.83)
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n-w/2
    if(i%5===0){
      k.box('grate',x,.036,0,w/n-.027,.025,.44)
      k.ring('returnPipe',x,.05,0,.136,.024,tau/4)
    }else for(let j=-2;j<=2;j++)k.box('grate',x,.035,j*.064,w/n-.05,.014,.039)
    if(i%3!==0)k.ball('snowSlush',x,.022,.21,w/n*.51,.056,.12)
  }
}
// 踩实的雪由深浅相间的薄斑叠成，边上是推到墙根的雪脊。不要改变可走面的高度。
function packed(k,length,bend,width,steel) {
  const n=Math.ceil(length/.62)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,z=4*bend*t*(1-t),wave=Math.sin(32*t+i*3.48)
    k.at(length*(t-.5),0,z,()=>{
      // 用与墙脚同一软边遮蔽图表现湿雪。底层真实地砖在轮迹内仍连续可见。
      k.contact(0,.003,.08*wave,1.74,width*(1.23+.11*wave))
      for(const s of sides){
        if(steel||i%4)k.contact(.08*s,.006,s*width*.21,1.76,.18+.032*wave)
        if(i%3===1)k.contact(s*.07,.003,s*width*.52,.74,.28)
      }
    },Math.atan(-4*bend*(1-2*t)/length))
  }
}
function bootTrail(k,length,bend) {
  if(!k.lod)return
  const n=Math.ceil(length/.51)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,side=i%2?1:-1
    // 仅压暗雪面，后跟和前掌共用原地砖的漫反射，侧光下没有凸起的亮边。
    k.at(length*(t-.5),.004,4*bend*t*(1-t)+side*(.13+.028*Math.sin(i)),()=>{
      k.contact(-.091,0,0,.191,.164)
      k.contact(.065,0,.008*side,.303,.204)
    },Math.atan(-4*bend*(1-2*t)/length)-side*.13)
  }
}
function sideCounter(k,wares) {
  for(const s of sides)k.box('barkSeal',s*.89,.31,0,.15,.61,.89)
  k.box('oxblood',0,.49,0,2.13,.32,.86)
  k.box('panel',0,.69,0,2.25,.12,.96)
  k.box('felt',-.36,.766,0,1.03,.039,.95)
  put(k,wares,-.38,.79,0,.53)
  put(k,'tankards',.56,.76,0,.52)
}

// 附铺不占用通行面。a→b 是临街面，局部 +Z 朝向顾客。背街错开熏房和高架线。
function winterLanes(k,ctx,id,shelves) {
  let serial=0
  const level=key=>typeof key==='number'?key:shelves.get(key).elevation.y
  // 高架雪痕和台上设备跟随承重面退出，地面雪痕仍然合批。
  const support=key=>{
    const s=shelves.get(key)
    return s&&['bridge_deck','catwalk','roof_walk'].includes(s.kind)?s.id:undefined
  }
  const place=(key,x,z,yaw,draw,name)=>separate(k,ctx,'lot',name+'.'+serial++,kit=>
    kit.at(x,level(key),z,draw,yaw),{staticScenery:true,bridgeSupport:support(key)})
  function line(key,x,z,u,v,draw,name){
    const yaw=Math.atan2(z-v,u-x),w=Math.hypot(u-x,v-z)
    if(name)place(key,(x+u)/2,(z+v)/2,yaw,k=>draw(k,w),name)
    else k.at((x+u)/2,level(key),(z+v)/2,k=>draw(k,w),yaw)
  }
  const shop=(key,x,z,u,v,d,h,trade,variant)=>line(key,x,z,u,v,
    (k,w)=>winterShop(k,ctx,w,d,h,trade,variant),'shop')
  const wall=(key,x,z,u,v,h,tubes=false,foot=true)=>line(key,x,z,u,v,(k,w)=>snowWall(k,w,h,tubes,foot),'snowbank')
  const stall=(key,x,z,degrees,goods)=>place(key,x,z,degrees*tau/360,k=>furStall(k,0,0,0,goods),'awning')
  const stand=(key,x,z,degrees,wares)=>place(key,x,z,degrees*tau/360,k=>sideCounter(k,wares),'counter')
  const supply=(key,x,z,degrees,item,scale=1)=>place(key,x,z,degrees*tau/360,k=>put(k,item,0,0,0,scale),item)
  const walk=(key,x,z,u,v,bend)=>line(key,x,z,u,v,(k,w)=>bootTrail(k,w,bend),support(key)?'footprints':undefined)
  const trail=(key,x,z,u,v,bend,width,steel=false)=>line(key,x,z,u,v,
    (k,w)=>packed(k,w,bend,width,steel),support(key)?'worn':undefined)
  const crew=(key,x,z,coat,size)=>attendant(k,ctx,x,level(key),z,coat,size)
  // 已贴地的工具、橇和冰窟不随高墙整批隐去。
  const ground=(key,x,z,yaw,draw)=>k.at(x,level(key),z,draw,yaw)
  // 雪橇板间距和 sled 一致，双辙随转弯逐渐露出压实的蓝冰。
  const runners=(key,x,z,u,v,bend)=>line(key,x,z,u,v,(k,w)=>{
    const n=Math.ceil(w/.5)
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,offset=4*bend*t*(1-t)
      k.at(w*(t-.5),0,offset,()=>{
        for(const s of sides){
          k.contact(0,.005,.4*s,1.22,.22)
          k.box(i%5===2?'rime':'deepIce',0,.009,s*.4,w/n+.016,.014,.073)
          if(i%3===1)k.ball('bank',0,.02,s*.53,.29,.061,.085)
        }
      },Math.atan(-4*bend*(1-2*t)/w))
    }
  })
  const bank=(key,x,z,u,v,h)=>line(key,x,z,u,v,(k,w)=>{
    const n=Math.ceil(w/.71)
    for(let i=0;i<n;i++){
      const x=(i+.5)*w/n-w*.5,a=.71+.24*Math.sin(i*1.94)
      k.ball('snowSlush',x,.01,.23*a,.83,h*a,.83*a)
      k.ball('bank',x,.11*h,.07,.71,h*a,.52*a)
      if(i%3===1)k.ball('rime',x-.32,0,.57,.32,h*.23,.18)
    }
  },support(key)?'drift':undefined)
  switch(id) {
    case 'ring_market':
      // 上弦北市，西侧裁缝铺通往烟熏作坊，东翼逐级落回晾货街。
      shop('smoke',-9.3,-10.9,-1.5,-12.5,4.15,4.83,'pelts',1)
      shop(.45,-12.6,-6.9,-9.8,-10.6,3.9,3.18,'tankards',2)
      shop('smoke',7.65,-10.85,11.78,-7.65,4.45,5.58,'jerky',0)
      shop('arcade',11.75,-7.34,13.1,-3.92,3.6,3.25,null,2)
      shop('arcade',18.96,-1.83,22.05,1.06,4.1,4.52,'kettle',4)
      // 两座背街挑楼向高处退，巷底留一条堆雪的库道。
      shop(2.65,-12.7,-16.4,-5.5,-18.55,4.3,4.43,null,5)
      shop(2.02,-5.26,-18.68,1.15,-19.08,5,6.15,null,3)
      shop(1.85,4.35,-18.18,11.52,-15.81,4.12,3.14,null,1)
      wall(1.28,-10.2,-13.4,-1.28,-15.95,.61,true)
      wall(1.65,1.15,-19.06,4.27,-18.19,1.37,true)
      // 下弦牛皮场与柴行。升降井入口和东侧回头梯两端有装货缺口。
      shop('hide',-10.3,9.96,-14.75,7.26,3.7,3.15,'rationScale',2)
      shop('hide',-3.04,12.12,-7.38,11.24,3.82,3.74,null,1)
      shop('hide',7.45,11.18,2.83,12.14,3.5,3.06,'stew',3)
      shop(-.5,15.18,7.24,10.49,9.67,3.13,3.27,null,5)
      wall('arcade',-20,5.97,-14.27,5.95,.57,true)
      wall('arcade',-6.35,-5.14,.55,-5.14,.76,true)
      wall('arcade',3.64,-5.08,8.9,-4.19,.85,true)
      wall('hide',.03,4.53,2.56,4.53,.64,true)
      wall('arcade',10.75,4.58,15.6,6.27,.52)
      stall('arcade',-8.14,-4.36,12,'stew')
      stall('arcade',5.89,-3.3,-12,'pelts')
      stall('arcade',-16.31,4.74,177,'rationScale')
      stand('arcade',-4.35,-2.74,6,'hotPad')
      place('hide',-1.34,6.34,.1,k=>{
        sideCounter(k,'stew')
        for(const s of sides){
          k.box('barkSeal',1.19*s,1.2,0,.098,2.47,.15)
          k.rod('feed',[s*1.17,1.73,0],[s*1.16,2.49,.66],.064)
        }
        k.box('oxblood',0,2.63,0,3.2,.16,1.93,.17)
        for(let i=-3;i<4;i++)k.box(i%2?'felt':'oxblood',i*.45,2.36,.91,.438,.34,.09)
        icicles(k,1,2.16,.95,.78,4)
        put(k,'kettle',1.09,.76,.15,.56)
      },'broth')
      crew('hide',-1.88,7.49,1)
      crew('arcade',5.54,-2.11,3,.89)
      bank('hide',1.91,10.37,3.24,10.12,.39)
      supply('hide',1.65,5.75,-9,'logBin',.87)
      supply('hide',4.43,10.15,98,'sled',.84)
      supply('arcade',10.23,-1.67,-30,'logBin')
      supply('smoke',-7.45,-8.96,32,'logBin')
      line('arcade',-6.7,1.88,5.82,1.87,gutter)
      walk('arcade',-14,1.6,2,-1.5,-.74)
      walk('arcade',2,-1.52,16,3.62,-1.05)
      walk('hide',-4.1,4.75,-.3,9.8,.61)
      walk('hide',.34,9.76,4.22,4.67,-.42)
      break
    case 'well_floor':
      // 石坪边低摊朝暖池，背后是接货巷。中缝为货井至弧阶的直行线。
      shop('hearth',-7.72,-15.82,-2.84,-15.7,4.21,3.4,'tankards',2)
      shop('hearth',3.31,-15.24,9.3,-13.67,3.89,4.96,'kettle',1)
      shop('sun',-12.1,15.61,-14.38,10.69,3.49,3.21,null,4)
      wall('hearth',-4.4,-13.6,-2.03,-14.04,.54)
      wall('hearth',2.16,-14.02,7.34,-12.58,.53,true)
      wall('hearth',-4.72,-3.99,-2.1,-4,.43,true)
      wall('hearth',8.28,.89,8.28,5.94,.47)
      wall('sun',9.92,15.21,4.15,18.13,.83,true)
      stand('hearth',-2.99,-11.92,23,'stew')
      stand('hearth',4.55,-11.23,-29,'kettle')
      supply('hearth',-3.44,-5.17,183,'logBin',.87)
      supply('hearth',5.94,-10.42,-28,'pelts',.84)
      supply('hearth',10.67,.74,-72,'sled',.83)
      supply('sun',-9.3,11.34,146,'logBin')
      // 暖池边的茶座以浸泡平台为背，铜壶从炉上过到弧桌。
      place('bath',3.95,1.14,-2.89,k=>{
        for(let i=-1;i<=1;i++)k.at(i*.94,0,.21*i*i,()=>{
          k.box('barkSeal',0,.32,0,.82,.64,.61)
          k.box('panel',0,.69,0,1,.12,.76)
          put(k,i===0?'kettle':i>0?'tankards':'stew',0,.76,0,.67)
        },-.37*i)
        put(k,'whiteStove',1.93,0,.43,.78)
      },'teahouse')
      crew('bath',3.06,.19,2)
      crew('hearth',-3.31,-10.99,3,.94)
      bank('hearth',2.77,-4.2,4.42,-4.2,.42)
      trail('hearth',-3.88,-8.08,5.31,-6.09,.57,1.35)
      line('hearth',-4.14,-8.65,4.97,-8.7,gutter)
      line('hearth',4.97,-8.7,7.95,-5.51,gutter)
      walk('hearth',-.32,-13.72,.16,-4.3,-.84)
      walk('hearth',-6.69,-6.84,6.49,-7.32,-.83)
      walk('hearth',11.02,-5.78,14.68,-2.39,.44)
      break
    case 'mainshaft':
      // 两条引桥之间收一间蒸汽房，避免转身后桥根只剩下远坡。
      shop('apron',-13.72,8.42,-16.34,5.97,3.47,4.63,null,1)
      // 西引桥背风侧的冷凝器塔与泵房同高接管，管线在栏外起立，桥路净高 4 m。
      place('apron',-16.42,-1.56,.31,k=>{
        k.cylinder('underIce',0,-3.19,0,1.56,2.16,6.54,8)
        k.cylinder('floe',0,.67,0,1.27,1.47,1.22,10)
        k.cylinder('returnPipe',0,2.83,0,.96,1.11,3.14,12)
        for(const y of [1.33,2.09,3.53,4.4])k.cylinder('hoist',0,y,0,1.15,1.15,.14,12)
        for(const s of sides){
          pipe(k,[s*.74,.61,.85],[s*.74,3.74,.85],.142)
          put(k,'pressure',s*.74,1.67,1.04,.78)
        }
        k.cylinder('barkSeal',0,4.62,0,.57,1.31,.44,10)
        k.cylinder('blueRoof',0,4.85,0,.59,1.37,.42,10)
        k.cylinder('hoist',0,5.36,0,.36,.49,.92,9)
        reliefCap(k,0,5.84,0,1.49,ctx.heatOn!==false)
      },'condenser')
      place('apron',-16.11,2.96,0,k=>{
        pipe(k,[0,4.46,-4.21],[0,4.46,3.82],.23)
        snowLine(k,[0,4.46,-4.21],[0,4.46,3.82],.23)
        pipe(k,[0,4.46,3.82],[0,2.12,3.82],.21)
        for(const s of sides){
          k.rod('hoist',[0,3.63,3.52*s],[0,4.22,2.11*s],.084)
          k.rod('hoist',[0,4.46,3.52*s],[0,3.63,3.52*s],.084)
        }
      },'header')
      place('apron',-14.54,6.67,2.36,k=>{
        k.box('underIce',0,-1.74,0,3.21,3.66,1.17)
        for(const s of sides){
          const x=.89*s
          pipe(k,[x,.14,.13],[x,2.86,.13],.31,s>0?'feed':'returnPipe')
          reliefCap(k,x,2.88,.13,1.11,ctx.heatOn!==false)
          put(k,'handwheel',x,.84,.56,.75)
        }
        pipe(k,[-.89,.51,.14],[.89,.51,.14],.16)
      },'regulator')
      place('apron',-8.76,6.04,-1.41,k=>{
        k.box('underIce',0,-2.43,-.49,3.11,4.87,1.65)
        k.box('barkSeal',0,.61,-.42,2.95,1.33,1.08)
        k.box('blueRoof',0,1.32,-.42,3.11,.14,1.23)
        put(k,'heatMeter',.77,1.39,-.42,.83)
        put(k,'pressure',-.52,1.39,-.19,.94)
        k.box('oxblood',0,.67,.16,2.32,.72,.08)
        put(k,'sunSeal',0,.72,.21,.47)
      },'gauge')
      wall('apron',-14.26,-7.11,-9.39,-10.25,1.05,true)
      wall('charge',1.88,9.7,.23,11.71,.61)
      shop('valve',3.21,-13.82,6.59,-14.42,3.55,3.15,null,3)
      supply('apron',-5.65,3.18,172,'oreBasket')
      supply('apron',-4.38,3.3,-133,'mineCart',.69)
      supply('charge',-7.97,7.2,89,'logBin',.93)
      // 主井是穿过上部管廊的热风闸，揭开的滤心立在检尺架上。
      place('apron',-8.18,-.08,-1.5,k=>{
        for(const s of sides){
          k.box('hoist',s*2.11,2.5,0,.27,5.18,.35)
          k.box('underIce',s*2.11,.31,0,.67,.63,.75)
          k.rod('oxblood',[s*2.1,3.14,0],[s*1.09,4.26,0],.18)
          pipe(k,[s*2.12,.26,.38],[s*2.12,4.67,.38],.23)
          put(k,'pressure',s*2.12,1.51,.61,.79)
        }
        k.box('hoist',0,4.32,0,4.92,.35,.84)
        pipe(k,[-2.13,4.76,.38],[2.13,4.76,.38],.24)
        k.box('blueRoof',0,5.09,0,5.38,.17,1.21,.13)
        put(k,'handwheel',0,3.26,.6,.88)
        icicles(k,-1.34,4.84,.66,1.31,5)
      },'steamGate')
      place('apron',-11.1,-2.34,-.31,k=>{
        sideCounter(k,'coreTray')
        put(k,'calorimeter',1.53,0,.11)
        put(k,'serviceTools',-.37,0,.97,.68)
      },'inspection')
      crew('apron',-10.05,-1.08,1)
      bank('apron',-14.31,.81,-14.41,3.45,.5)
      trail('apron',-13.88,2.65,-3.12,-2.09,.17,1.78,true)
      line('apron',-8.06,1.71,-8.29,-1.43,gutter)
      walk('apron',-12.18,2.58,-3.2,-3.73,.63)
      break
    case 'lower_timber':
      shop('timber',-.91,-7.6,2.09,-5.78,3.42,3.56,'towels',2)
      shop('jetty',4.08,10.58,-1.65,10.76,3.8,5.39,null,1)
      wall('cellar',14.92,11.26,11.02,11.03,.66,true)
      supply('timber',-12.21,-5.77,22,'logBin')
      supply('jetty',1.95,9.45,183,'sled',.85)
      stand('jetty',-9.8,8.49,162,'stew')
      // 熏食堂伸向长栈的一侧挂晾肉和汤勺，保留临崖整条木道。
      place('timber',4.68,-2.58,-.28,k=>{
        for(const s of sides)k.box('barkSeal',1.8*s,1.16,0,.14,2.34,.22)
        k.box('barkSeal',0,2.33,0,4.21,.24,.54)
        k.box('oxblood',0,2.59,.33,4.48,.19,1.52,.28)
        k.box('blueRoof',0,2.72,.31,4.53,.11,1.55,.28)
        for(let i=-3;i<4;i++){
          const x=i*.46
          k.ring('hoist',x,2.16,.16,.105,.02)
          k.cylinder(i%2?'oxblood':'panel',x,1.79,.16,.074,.14,.48+i*.041,7)
        }
        sideCounter(k,'stew')
        put(k,'logBin',-1.54,0,.05,.61)
      },'curing')
      crew('timber',5.34,-1.29,3)
      bank('timber',9.74,-2.42,11.02,-1.91,.32)
      walk('timber',-3.41,-3.54,7.54,-.77,.38)
      break
    case 'boiler_ward':
      shop('valves',-11.03,-6.98,-5.71,-8.17,4.51,4.54,null,0)
      // 东端靠铺检修，西端留计量柜。暖管、煤屑和融雪沿同一作业线收口。
      let boiler
      const manifolds=ctx.motion?{...ctx,motion:spec=>ctx.motion({...spec,update(group,t){
        boiler=group
        spec.update(group,t)
      }})}:ctx
      separate(k,manifolds,'lot','manifold',kit=>kit.at(-8.09,0,-6.27,
        k=>repairBay(k,ctx.heatOn!==false),.17))
      place('valves',-5.77,1.34,3.07,coalBunker,'bunker')
      bank('valves',-15.74,-4.91,-14.73,-4.62,.62)
      bank('valves',-7.25,1.78,-4.21,2.53,.41)
      crew('valves',-8.95,-4.83,0)
      crew('valves',-5.04,.38,3,.96)
      // 检修坪的煤车沿嵌在格栅里的两根扁铁滑入。用真实接缝和夹扣代替相交的湿雪暗带。
      line('valves',-13.78,-3.14,-3.61,-.42,(k,w)=>{
        for(const s of sides){
          k.box('hoist',0,.009,s*.44,w,.028,.087)
          k.box('returnPipe',0,.027,s*.44,w,.012,.039)
        }
        for(let i=0;i<9;i++){
          const x=(i-4)*(w-.49)/8
          k.box('underIce',x,.004,0,.16,.026,1.24)
          for(const s of sides){
            k.box('hoist',x,.022,s*.53,.13,.041,.1)
            k.cylinder('feed',x,.047,s*.53,.031,.033,.014,6)
          }
          if(i<3||i>6)k.ball('bank',x,.008,.75,.46,.052,.18)
        }
      })
      walk('valves',-9.53,.94,-8.62,-4.72,.52)
      // 各段蒸汽逐渐偏离风口，停暖时一同消失。
      if(ctx.heatOn!==false)for(let i=0;i<5;i++){
        const vent=ctx.motion?{...ctx,motion:spec=>ctx.motion({...spec,update(group,t){
          spec.update(group,t)
          // 相机让视由父组在首帧就能传递。静帧和减少动态模式也不会只剩一团汽。
          if(boiler&&group.parent!==boiler)boiler.add(group)
        }})}:ctx
        motion(k,vent,'exhaust'+i,[-6.57,3.22,-6.53],kit=>{
          kit.ball('glass',0,0,0,.21,.34,.18,0xeaf7ff)
          kit.ball('glass',.17,.21,0,.18,.21,.16,0xd4edff)
        },seconds=>{
          const t=(seconds*.42+i*.2)%1
          return {x:t*t+.09*Math.sin(t*14),y:2.27*t,z:t*.24,scale:.06+1.48*Math.sin(Math.PI*t)}
        })
      }
      wall('baths',-6.33,12.31,-11.3,12.32,.83,true)
      wall('rally',14.39,-9.58,14.44,-6.13,.65)
      stall('baths',-7.96,10.89,168,'towels')
      supply('rally',12.48,-8.52,-67,'logBin')
      line('valves',-6.83,-4.47,-5.48,.71,gutter)
      walk('valves',-11.03,-4.57,-4,-.08,-.72)
      break
    case 'mine_gate':
      shop('office',-9.56,-14.15,-3.09,-17.44,4.23,3.33,null,5)
      // 矿口上桥前的交接窗。背面朝矿仓，侧桁梁压在岩脚。
      shop('rails',-9.34,2.98,-14.36,.91,3.66,3.21,'icePick',3)
      place('rails',-14.74,.14,2.65,k=>{
        k.box('underIce',0,-2.61,-.6,2.14,5.34,1.67)
        put(k,'winchFrame',0,0,-.44,1.12)
        put(k,'oreBasket',-.22,.04,.12,.97)
      },'sling')
      wall('rails',.91,-3.27,4.04,-3.24,.83,true)
      wall('rails',7.29,4.33,2.35,4.29,.63)
      wall('vault',4.91,16.11,-3.09,16.31,.88,true)
      // 道岔向坑口方向并线，料斗和绞盘占用北侧岩脚，矿务所台阶不设门架。
      place('rails',-4.94,-2.64,.02,k=>{
        for(const s of sides){
          k.box('hoist',s*1.43,1.84,0,.23,3.75,.33)
          k.rod('barkSeal',[s*1.43,2,0],[s*.66,3.39,0],.13)
          k.box('underIce',s*1.43,.31,0,.54,.66,.76)
        }
        k.box('barkSeal',0,3.46,0,3.86,.34,1.87)
        k.box('blueRoof',0,3.76,0,3.94,.28,2.18,.19)
        k.cylinder('hoist',0,2.34,0,1.16,.43,1.47,8)
        for(const h of [1.58,2.84])k.ring('feed',0,h,0,h>2?1.08:.45,.072,tau/4)
        put(k,'brake',.83,0,.34,.88)
        put(k,'oreBasket',-.29,0,.47,1.18)
      },'hopper')
      place('rails',-1.16,2.41,Math.PI,k=>{
        put(k,'mineCart',0,.21,0)
        put(k,'mineCart',1.81,.21,0,.94)
        k.rod('feed',[.54,.38,0],[1.33,.38,0],.09)
        put(k,'icePick',-.86,.03,.34,.91)
      },'train')
      crew('rails',-4.41,-1.42,0)
      crew('rails',-.42,1.45,1,.95)
      // 道岔前的检灯站，送检灯立在台面，验好的逐盏挂回横杆。
      ground('rails',-11.72,-1.51,-1.22,k=>{
        for(const s of sides){
          k.box('barkSeal',s*.93,1.14,-.26,.14,2.31,.17)
          k.box('hoist',s*.93,.21,0,.21,.42,.67)
        }
        k.box('feed',0,2.18,-.26,2.25,.11,.13)
        k.box('oxblood',0,.72,0,2.11,.29,.81)
        k.box('barkSeal',0,.9,0,2.23,.1,.92)
        for(const x of [-.59,-.05]){
          k.ring('hoist',x,2.05,-.26,.13,.034,0,tau/4)
          put(k,'lamp',x,1.32,-.26,.64)
        }
        put(k,'spanner',-.41,.96,.19,.71)
        put(k,'lamp',.55,.96,.07,.78)
      })
      crew('rails',-10.86,.23,2,.94)
      bank('rails',-10.63,1.29,-9.88,1.48,.44)
      trail('rails',-11.11,-1.35,-.2,-1.26,.46,1.48)
      stall('vault',-.59,14.87,182,'serviceTools')
      supply('office',6.05,-11.77,-77,'coreTray')
      walk('rails',-11.04,-1.4,2.62,1.51,-.38)
      break
    case 'middle_ring':
      // 中环保留扛架通道。票栏外是低矮的药箱和担架，热管沿内折线止于楼梯。
      wall('queue',-5.66,-2.2,-3.14,-2.16,.58,true)
      wall('queue',-3.14,-2.16,2.41,-3.74,.69,true)
      wall('clinic',2.96,13.87,-2.86,12.16,.88)
      // 配给处架在供暖干管上，窗口前排短队。担架自南阶出，往东留通道。
      place('queue',-1.49,-2.87,.27,k=>{
        k.box('underIce',0,-2.2,-.92,4.49,4.72,2.18)
        k.box('oxblood',0,1.32,-1.16,4.46,2.64,.71)
        k.box('amber',0,1.73,-.78,4.18,1.4,.11)
        for(let i=-2;i<=2;i++){
          k.box('barkSeal',i,1.82,-.64,.093,1.51,.14)
          k.box(i%2?'felt':'oxblood',i,2.46,.59,.96,.41,.06)
        }
        k.box('panel',0,.89,-.05,4.59,.18,1.51)
        k.box('barkSeal',0,2.91,-.56,5.17,.21,2.73,.27)
        k.box('blueRoof',0,3.06,-.56,5.27,.12,2.83,.27)
        for(const s of sides)k.box('barkSeal',s*2.09,1.43,.34,.17,2.87,.17)
        put(k,'rationScale',-.91,.99,.22,.89)
        put(k,'ticketRoll',.29,.99,.18,.57)
        put(k,'stew',1.26,.99,.14,.73)
      },'ration')
      place('queue',4.13,2.39,2.96,k=>{
        k.box('barkSeal',0,.48,0,2.61,.96,.92)
        k.box('panel',0,1,0,2.83,.12,1.03)
        put(k,'hotPad',.69,1.06,0,.74)
        put(k,'tankards',-.62,1.07,.04,.72)
        put(k,'logBin',-2,0,.09,.74)
      },'serving')
      crew('queue',-1.67,-1.16,1,.95)
      crew('queue',-.86,-.71,3,.93)
      crew('queue',.29,-.66,2)
      bank('queue',1.84,2.83,3.04,2.93,.39)
      trail('queue',-6.9,.55,9.61,-1.6,.4,1.79)
      stand('clinic',.16,11.81,175,'salves')
      supply('clinic',-2.54,10.43,120,'splints')
      supply('inn',-1.26,-6.27,-166,'locker',.88)
      line('queue',2.08,1.49,5.69,1.1,gutter)
      walk('queue',-7.07,.17,9.14,-1.73,.92)
      break
    case 'workshop_ledges':
      shop('lens',5.27,-6.38,8.88,-4.02,4.16,3.82,'silverLens',1)
      wall('lens',-6.04,-5.19,-3.05,-5.51,.79)
      wall('crane',12.91,12.2,3.66,12.2,.91,true)
      // 镜面磨制架面向磨坊，旁边是滑轮起吊的铜圈。
      place('crane',7.33,5.91,.08,k=>{
        for(const s of sides){
          k.box('hoist',s*1.2,1.05,0,.2,2.12,.26)
          k.rod('barkSeal',[s*1.21,.09,.75],[s*1.2,1.48,0],.091)
        }
        k.rod('feed',[-1.44,1.31,0],[1.44,1.31,0],.13)
        k.rod('mirror',[0,1.32,-.23],[0,1.32,.21],.86)
        k.ring('feed',0,1.32,.24,.9,.083)
        put(k,'handwheel',1.38,.86,0,.81,tau/4)
        put(k,'coreTray',-.11,0,.56,.95)
      },'grinder')
      crew('crane',7.97,7.13,1)
      trail('crane',5.19,8.17,14.36,8.36,-.21,1.57,true)
      supply('crane',6.19,10.94,157,'cableReel')
      supply('crane',7.91,11.03,-164,'oreBasket')
      // 在工坊外角拆卸磨轮。托架下的工具和刨雪堆沿路边收口。
      ground('crane',12.21,10.84,-.21,k=>{
        for(const s of sides){
          for(const v of sides)
            k.rod('barkSeal',[s*.97,0,v*.56],[s*.97,1.19,-v*.16],.084)
          k.box('hoist',s*.97,.42,0,.15,.13,.94)
        }
        k.box('barkSeal',0,.83,0,2.56,.12,.91)
        k.rod('feed',[-1.32,1.28,0],[1.35,1.28,0],.1)
        for(const x of [-.67,-.31]){
          k.ring('hoist',x,1.28,0,.45,.087,0,tau/4)
          for(const a of [0,.79,1.57,2.36])k.box('feed',x,1.28,0,.08,.91,.062,a)
        }
        put(k,'serviceTools',.42,.89,.18,.68)
        put(k,'coreTray',.12,0,.55,.86)
      })
      bank('crane',12.8,11.89,10.83,11.86,.44)
      crew('crane',11.03,9.84,0,.96)
      stand('school',-16.93,.29,64,'serviceTools')
      line('crane',3.62,8.01,12.48,7.05,gutter)
      walk('lens',-5.44,-2.24,3.46,-1.56,.41)
      break
    case 'iron_galleries':
      shop('lamps',14.46,-9.55,18.3,-8.63,3.27,4.47,null,3)
      wall('east',25.39,7.17,22.83,6.78,.67,true)
      supply('west',-24.04,1.73,161,'oreBasket',.89)
      // 铁廊桥西的桁架检修点。悬起轮毂，不遮上哨台和下检修道的爬梯。
      place('west',-19.28,-3.54,.04,k=>{
        put(k,'winchFrame',0,0,0,.88)
        put(k,'brake',1.37,0,.01,.83)
        put(k,'serviceTools',-1.51,0,.17,.82)
        k.rod('ropeHemp',[0,2.39,.26],[-1.13,.25,.41],.043)
      },'chain')
      place('sentry',-17.91,-5.27,0,k=>{
        put(k,'cableReel',-.62,0,0,.94)
        put(k,'brake',.47,0,.03,.86)
        k.box('barkSeal',0,.06,.03,2.74,.12,1.12)
      },'spool')
      crew('west',-20.67,-2.65,0,.95)
      crew('sentry',-18.67,-5.97,1,.92)
      // 桁架上层的回转吊臂从哨台探下，吊篮贴西廊边缘，避开两架爬梯。
      separate(k,ctx,'lot','swing-crane',kit=>kit.at(-14.05,level('sentry'),-4.71,k=>{
        k.box('hoist',0,.18,0,.97,.36,1.13)
        k.cylinder('feed',0,.4,0,.39,.46,.19,8)
        k.box('barkSeal',0,1.34,0,.26,2.06,.27)
        k.rod('hoist',[0,.69,0],[0,2.16,1.11],.102)
        k.box('oxblood',0,2.23,.41,.32,.25,2.13)
        k.ring('feed',0,2.07,1.26,.26,.061,0,tau/4)
        for(const s of sides){
          k.rod('ropeHemp',[s*.07,2.04,1.25],[s*.07,-.98,1.25],.039)
          k.rod('hoist',[s*.07,-.98,1.25],[s*.36,-1.54,1.25],.043)
        }
        put(k,'oreBasket',0,-2.05,1.25,.86)
        put(k,'handwheel',-.26,1.07,0,.76,tau/4)
      }),{staticScenery:true,bridgeSupport:support('sentry')})
      crew('sentry',-14.98,-5.13,2,.91)
      bank('west',-21.48,-4.06,-20.58,-3.98,.48)
      trail('west',-22.12,-1.15,-14.78,-1.87,.21,1.48,true)
        // 哨台西端收绞索，梯顶至值所前的横向雪道保持畅通。
        place('sentry',-20.43,-9.59,.31,k=>{
          k.box('barkSeal',0,.13,0,2.57,.25,1.45)
          for(const x of [-.93,0,.93])k.box('hoist',x,.28,0,.13,.09,1.5)
          put(k,'cableReel',-.43,.32,0,1.16)
          put(k,'flareCase',.77,.32,.13,.75)
        },'tensioner')
        supply('sentry',-20.98,-6.72,74,'oreBasket',1.09)
        walk('sentry',-20.14,-8.16,-14.98,-6.26,.7)
      supply('lamps',15.27,-6.59,-12,'lamp',1.21)
      stall('east',27.33,-1.94,2,'kettle')
      walk('west',-29.11,.81,-15.61,-2.27,-.39)
      walk('east',15.01,1.8,29.59,3.55,.46)
      break
    case 'upper_terraces':
      shop('red',-4.39,-11.31,.37,-12.55,4.42,4.02,'pelts',1)
      wall('corner',-6.17,-5.36,-3.37,-5.31,.93)
      wall('corner',12.76,3.17,6.51,3.27,.87,true)
      wall('skins',-11.77,9.69,-6.73,9.37,.52)
      supply('corner',8.48,1.93,193,'pelts',.87)
      supply('skins',-9.27,10.61,14,'pelts',.83)
      // 毛皮分色后在栈下热压，半弧手摇轴的前侧是包好的披风。
      place('corner',-.13,-1.31,.03,k=>{
        sideCounter(k,'hotPad')
        for(const s of sides)k.box('barkSeal',.95*s,1.03,-.25,.13,2.12,.21)
        k.rod('panel',[-1.16,1.64,-.21],[1.16,1.64,-.21],.22)
        k.box('felt',-.37,1.37,.02,.67,.82,.06,.08)
        put(k,'handwheel',1.18,1.23,-.21,.73,tau/4)
        put(k,'pelts',.31,.76,-.03,.45)
      },'roller')
      crew('corner',-.01,-.06,2,.91)
      trail('corner',-7.63,2.91,6.39,.46,-.41,1.84)
      bank('corner',-.46,4.18,2.14,3.64,.48)
        // 两层之间晾皮，皮货雪橇靠外沿停放。
        place('corner',-4.08,-2.84,-.21,k=>{
          for(const s of sides)k.box('barkSeal',1.22*s,.96,0,.12,1.96,.17)
          k.box('barkSeal',0,1.81,0,2.83,.14,.15)
          for(const [i,m] of ['felt','panel','oxblood'].entries()){
            k.box(m,(i-1)*.74,1.29,0,.61,1.21-i*.13,.12,.11-i*.12)
            k.box('rime',(i-1)*.74,1.88,0,.64,.07,.23)
          }
          put(k,'pelts',.39,0,.63,.9)
        },'hides')
      // 就在热压台前装车，不占猎场阶的上口。
      ground('corner',-2.38,4.09,1.74,k=>{
        put(k,'sled',0,0,0)
        put(k,'pelts',0,.39,-.61,.73)
        k.rod('ropeHemp',[-.4,.4,1.24],[0,.08,1.79],.04)
        k.rod('ropeHemp',[.4,.4,1.24],[0,.08,1.79],.04)
      })
      runners('corner',-9.12,2.17,-3.34,4.24,-.51)
      bank('corner',-8.92,5.86,-7.14,5.61,.31)
      walk('corner',-3.64,3.41,-4.01,.79,.37)
      walk('corner',-11.47,.48,4.72,.46,.81)
      // 晾皮台的热水回路沿外弧落向下层。夹架固定在翻边上，猎场阶顶留足一整跑。
      line('corner',-10.18,5.72,-6.61,5.28,(k,w)=>k.at(0,0,0,()=>{
        k.box('underIce',0,-.33,0,w,.98,1.11)
        for(const s of sides){
          const x=s*(w/2-.21)
          k.box('barkSeal',x,.61,0,.23,1.73,.26)
          k.box('oxblood',x,1.34,0,.28,.21,.32)
          k.rod('feed',[x,-.64,.19],[x,1.09,-.46],.075)
          k.rod('panel',[x,.32,-.47],[x,1.24,.13],.092)
        }
        k.rod('barkSeal',[-w/2,1.27,.15],[w/2,1.27,.15],.127)
        for(const [j,m] of ['oxblood','felt'].entries()){
          const x=j?-.69:.66
          k.box(m,x,.95,-.06,1.17,.97,.09,-.57)
          k.box(m,x,1.31,.27,1.17,.16,.47,-.06)
          for(const s of sides)k.box('feed',x+s*.44,1.38,.18,.093,.21,.47)
          k.box('panel',x,.52,-.35,1.2,.09,.14)
        }
        k.rod('returnPipe',[-w/2,.42,-.44],[w/2,.42,-.44],.107)
        k.rod('returnPipe',[w/2,.42,-.44],[w/2,-2.13,.69],.103)
      },0,[1,.78,1]))
      line('corner',-10.38,1.34,-4.83,1.26,gutter)
      line('corner',-.74,-.64,-4.83,1.26,gutter)
      // 上货前将门口积雪铲到墙脚，木排铺到融雪沟。
      ground('corner',-7.18,.44,.03,k=>{
        for(let i=-3;i<=3;i++){
          const x=.36*i
          k.box('barkSeal',x,.026,0,.343,.083,1.39)
          k.box('rime',x,.071,-.39,.337,.04,.36+.23*Math.sin(i*4))
          k.cylinder('hoist',x,.08,.56,.046,.046,.026,7)
        }
      })
      line('corner',2.53,3.77,5.91,3.01,(k,w)=>snowWall(k,w,.41,true),'return')
      break
    case 'parish_ice':
      shop('walk',-13.9,11.72,-17.16,5.75,4.29,4.85,'votive',4)
      wall('walk',-6.89,16.34,-4.28,16.29,.51)
      wall('walk',2.18,16.14,6.84,13.47,.61)
      wall('candles',-6.93,3.05,-7.23,-1,.57)
      supply('walk',4.72,13.57,-149,'pineBench')
      supply('walk',-10.98,10.41,123,'votive',1.34)
      // 白火礼拜队列两侧的烛龛，留出扇阶和铁廊入口的宽度。
      place('walk',-4.63,9.77,.36,k=>{
        k.box('floe',0,.31,0,3.48,.64,1.17)
        k.box('enamel',0,.69,0,3.61,.15,1.23)
        for(const s of sides){
          k.box('underIce',1.42*s,1.66,-.29,.29,3.32,.39)
          k.cylinder('feed',s*1.42,3.71,-.29,.01,.32,.91,6)
          k.rod('feed',[1.42*s,3.09,-.29],[0,3.92,-.29],.098)
        }
        put(k,'sunSeal',0,2.91,-.29,.89)
        for(let i=-2;i<=2;i++)put(k,'votive',i*.55,.78,.13,.52+(2-Math.abs(i))*.15)
      },'shrine')
      crew('walk',-4.94,11.23,1)
      crew('walk',-3.69,11.37,3,.83)
      bank('walk',-3.24,15.69,-.42,15.66,.48)
      bank('walk',3.45,9.51,6.71,7.31,.54)
      trail('walk',-9.7,11.86,4.72,11.52,1.41,1.93)
      trail('walk',-1.37,14.94,.33,9.64,.31,1.68)
      stand('apse',5.26,-9.25,12,'votive')
      walk('walk',-9.76,9.15,1.12,12.97,1.05)
      break
    case 'committee_ledge':
      // 岩舌边的供暖申诉所。内侧长凳朝柜台，南侧给下行梯让出口。
      place('seal',1.4,.98,2.74,k=>{
        k.box('underIce',0,-3.48,-.18,6.41,7.14,4.63)
        k.box('floe',0,.12,.71,6.48,.15,2.97)
        for(const s of sides){
          k.box('underIce',s*3.03,.42,1.19,.36,.79,1.67)
          k.box('bank',s*3.03,.86,1.19,.42,.13,1.73)
        }
        k.box('floe',0,1.82,-1.93,6.24,3.65,1.07)
        k.box('barkSeal',0,1.74,-1.27,5.91,2.91,.3)
        for(const s of sides){
          k.box('amber',s*1.58,2,-1.07,2.58,2.05,.17)
          for(let j=-1;j<2;j++)k.box('oxblood',s*1.58+j*.63,2,-.94,.074,2.11,.1)
          k.box('barkSeal',1.58*s,2.41,-.86,2.64,.1,.12)
          k.box('floe',s*2.92,1.81,-.17,.41,3.62,.54)
          for(const h of [.38,3.22])k.box('underIce',s*2.92,h,-.17,.6,.39,.74)
          k.rod('feed',[s*2.92,2.43,-.05],[s*2.21,3.3,-.05],.064)
          k.box('oxblood',s*2.57,2.51,.05,.57,1.5,.084)
          put(k,'sunSeal',s*2.57,2.57,.104,.36)
        }
        k.box('barkSeal',0,3.51,-.62,6.79,.41,3.97,.16)
        k.box('blueRoof',0,3.75,-.62,6.96,.23,4.09,.16)
        icicles(k,.86,3.26,1.37,3.11,10)
        k.box('panel',0,.54,.61,5.35,.84,1.44)
        k.box('enamel',0,1.02,.66,5.49,.14,1.52)
        put(k,'petition',.28,1.09,.79,.88)
        put(k,'ticketPress',-1.32,1.09,.73,.78)
        put(k,'lamp',2,1.09,.86,.97)
      },'hearing')
      place('seal',-.92,-8.11,2.91,k=>{
        put(k,'noticeBoard',0,0,0,1.32)
        k.box('blueRoof',0,2.57,0,3.28,.21,.86,.21)
        put(k,'pineBench',-.34,0,.76,.95)
        put(k,'ticketBox',1.17,0,.71,.77)
        k.box('oxblood',0,1.63,-.14,2.55,.94,.09)
        put(k,'sunSeal',0,1.64,-.23,.68,Math.PI)
      },'petitions')
      crew('seal',1.46,-1.98,1)
      crew('seal',4.56,-1.11,2,.94)
      // 公证所退场后留在门内的候签坐凳与木踏板。两席中间让出门轴。
      k.at(4,level('seal'),-6.8,k=>{
        for(let j=0;j<9;j++)k.box(j%3?'barkSeal':'panel',0,.027,-.19-j*.32,5.95,.079,.309)
        for(const s of sides){
          k.box('hoist',s*1.06,.069,-1.44,.083,.036,2.83)
          for(const x of [1.42,2.66])k.box('barkSeal',s*x,.24,-.62,.14,.48,.62)
          k.box('panel',s*2.04,.5,-.62,1.58,.1,.72)
          k.box('felt',s*1.86,.57,-.62,.97,.05,.66)
        }
        put(k,'petition',1.82,.61,-.62,.63)
        put(k,'ticketBox',-2.29,.58,-.62,.55)
      },-27*tau/360)
      bank('seal',6.86,-5.57,8.69,-5.46,.52)
      bank('seal',.92,-7.67,1.52,-7.37,.34)
      walk('seal',3.53,-5.94,3.12,-3.36,-.13)
      bank('seal',5.22,-.22,5.73,-.23,.42)
      trail('seal',-6.79,-4.53,7.58,-2.56,.08,1.92)
      trail('seal',3.11,-5.55,2.23,-1.29,.61,1.17)
      shop('suite',10.51,14.31,6.12,14.52,3.18,3.5,null,2)
      wall('seal',-7.71,-12.94,-5.02,-12.65,.86)
      // 东端盖章档房顺崖折入，留出公证所门前和直梯之间的折返道。
      shop('seal',10.79,-5.26,10.32,-.92,3.06,3.73,'ticketBox',4)
      bank('seal',8.94,-7.13,10.26,-5.31,.46)
      trail('seal',6.92,-1.17,8.27,-4.78,.36,1.34)
      wall('bow',-2.97,11.31,-1.01,5.76,.92)
      place('bow',-13.34,2.88,1.06,k=>{
        put(k,'sled',0,0,0,.83)
        put(k,'locker',-1,0,0,.73)
        put(k,'logBin',1.23,0,-.38,.75)
      },'records')
      stand('seal',-.83,-11.41,9,'ledger')
      supply('suite',6.61,12.89,-164,'logBin')
      line('seal',-5.56,-3.69,-1.46,-2.74,gutter)
      walk('seal',-10.36,-5.62,4.64,-4.39,.69)
      break
    case 'cable_station':
      shop('post',-4.45,-3.08,-.59,-2.73,3.84,3.23,'ticketRoll',2)
      place('post',3.43,-2.7,-.58,waitingHall,'concourse')
      // 行李栈侧面收邮包，坐凳下是回水管，主路顺着检票窗去折返梯。
      place('post',-3.22,4.55,Math.PI,k=>{
        k.box('barkSeal',0,.41,0,4.48,.82,.91)
        k.box('panel',0,.86,0,4.6,.12,1.03)
        for(const s of sides){
          k.box('oxblood',2.12*s,1.34,0,.14,2.7,.19)
          k.rod('feed',[s*2.12,1.76,0],[s*2.12,2.53,.91],.051)
        }
        k.box('felt',0,2.73,.41,4.85,.15,1.56,.27)
        k.box('blueRoof',0,2.83,.41,4.97,.103,1.68,.27)
        put(k,'postScale',-1.47,.92,0,.8)
        for(const [j,x] of [-.4,.33,1.17].entries())put(k,'postBag',x,.92,0,.84+j*.06,j*.27)
        put(k,'ticketRoll',1.85,.92,.12,.51)
      },'sorting')
      place('post',-8.43,6.28,-2.66,k=>{
        k.box('underIce',0,-1.26,-.58,4.24,2.64,1.61)
        k.box('barkSeal',0,.83,-.56,4.22,1.57,.26)
        for(const s of sides){
          k.box('oxblood',1.81*s,1.19,-.39,.21,2.33,.21)
          k.box('floe',1.81*s,.41,-.39,.39,.82,.43)
        }
        for(let i=-2;i<=2;i++){
          const x=i*.69
          k.box('hoist',x,1.67,-.28,.11,1.14,.18)
          k.box(i%2?'barkSeal':'panel',x,.51,0,.63,.76,.65)
          k.box('notice',x,.54,.34,.29,.18,.03)
        }
        k.box('blueRoof',0,2.36,-.46,4.54,.19,1.68,.21)
        icicles(k,.76,2.13,.39,2.06,6)
      },'lockerBank')
      bank('post',-10.19,5.19,-8.92,5.67,.38)
      // 靠行李房的低矮滚道把分拣台接到雪橇，避开邮驿门口和正中的拖运线。
      place('post',-6.15,4.63,3.08,k=>{
        for(const side of sides){
          k.box('hoist',0,.34,side*.49,3.46,.13,.11)
          for(const x of [-1.55,-.17,1.53])k.box('barkSeal',x,.18,.47*side,.14,.35,.18)
        }
        for(let j=-7;j<=7;j++)k.rod('returnPipe',[j*.22,.34,-.43],[j*.22,.34,.43],.091)
        for(const [x,h,d] of [[-.91,.59,.71],[.07,.84,.78],[1.13,.47,.62]]){
          k.box('panel',x,.44+h/2,0,.83,h,d)
          k.box('felt',x,.44+h/2,0,.13,h+.028,d+.04)
          k.box('notice',x+.21,h+.45,.11,.23,.032,.19)
        }
        k.contact(0,0,0,4.18,1.72)
      },'rollers')
      // 过磅台与行李房共用一段枕木地坪。让视收起上部时仍可看清装货线和崖侧边沿。
      k.at(-3.08,level('post'),5.95,k=>{
        for(let i=-6;i<=6;i++){
          const x=i*.38
          k.box(i%3?'barkSeal':'panel',x,.012,0,.365,.078,3.35)
          for(const z of [-1.46,1.46])k.cylinder('hoist',x,.053,z,.043,.043,.021,6)
        }
        for(const z of [-1.24,-.57,1.63])k.box('hoist',0,.071,z,4.97,.071,.092)
        for(const x of [-2.44,2.44])k.box('hoist',x,.054,0,.084,.069,3.43)
      },-.052)
      line('post',-8.43,3.66,-5.38,3.48,gutter)
      bank('post',-4.42,-1.81,-2.16,-1.49,.28)
      crew('post',-2.71,-.78,2)
      crew('post',.87,-.49,1,.95)
      crew('post',-3.46,3.29,0)
      trail('post',-11.87,1.49,3.03,2.15,-.16,2.12)
      trail('post',-5.94,3.71,-1.86,-.54,-.32,1.43)
      shop('tower',-.61,-8.07,2.32,-12.33,3.24,4.64,null,0)
      wall('post',-6.25,8.92,-10.85,6.94,.64)
      wall('cargo',8.52,11.94,6.46,8.99,.56)
      place('post',-8.95,4.35,2.02,k=>{
        put(k,'sled',0,0,0,.9)
        for(const s of sides)k.box('panel',0,.57,.54*s,.78,.46,.41)
        k.box('oxblood',0,.81,-.54,.82,.064,.46)
      },'parcels')
      supply('cargo',10.27,3.91,12,'cableReel',.81)
        // 检票台东南角存放邮袋，保留北侧进城口和下方升降台两条线。
        place('tower',15.08,-4.28,.38,k=>{
          for(const x of [-1.15,1.15])k.box('hoist',x,.59,0,.13,1.2,1.1)
          for(const y of [.12,1.08])k.box('barkSeal',0,y,0,2.53,.14,1.12)
          k.box('rime',.15,1.19,-.35,2.31,.105,.53)
          for(const [i,x] of [-.74,-.06,.65].entries())
            put(k,'postBag',x,.19,.21-i*.16,.76+i*.06,.48-i*.3)
          put(k,'ticketRoll',-.61,1.16,.24,.68)
          put(k,'lamp',.92,1.16,.16,.82)
        },'mailShelf')
        supply('tower',17.31,-5.02,164,'flareCase',1.1)
        walk('tower',11.43,-6.24,16.69,-7.28,-.45)
      // 邮驿另一面贴外墙设转运吊棚，升降井到西桥的两条通道均由棚前绕出。
      place('post',-14.73,-1.1,1.12,k=>{
        k.box('underIce',0,-1.73,-.77,4.48,3.63,2.15)
        k.box('panel',0,.19,-.73,4.59,.15,2.29)
        for(const s of sides){
          k.box('barkSeal',s*1.91,1.73,-.32,.19,3.1,.27)
          k.box('hoist',s*1.91,.54,-.32,.34,.65,.35)
          k.rod('feed',[s*1.89,2.04,-.32],[s*1.29,2.97,-.33],.089)
          k.box('oxblood',s*1.6,1.62,-1.42,1.12,2.87,.22)
          k.box('blueGlass',s*1.6,1.84,-1.21,.91,1.5,.09)
          k.box('barkSeal',s*1.6,2.07,-1.14,1,.08,.08)
          k.box('barkSeal',s*1.6,1.84,-1.14,.08,1.54,.08)
        }
        k.box('barkSeal',0,3.11,-.81,4.83,.29,2.54,.18)
        k.box('blueRoof',0,3.29,-.81,4.91,.18,2.69,.18)
        k.box('hoist',0,2.81,.06,.24,.25,2.87)
        k.rod('ropeHemp',[0,2.72,1.18],[0,1.61,1.18],.04)
        k.ring('feed',0,1.48,1.18,.15,.034)
        put(k,'cableReel',-1.11,.27,-.45,1.03)
        put(k,'locker',1.03,.27,-.52,1.13)
        put(k,'lamp',1.92,1.82,-.09,.79)
        icicles(k,-1.47,2.98,.57,1.47,6)
      },'mailHoist')
      place('post',-12.87,-1.33,.51,k=>{
        put(k,'sled',0,0,0,1.09)
        put(k,'postBag',0,.43,-.59,.93)
        put(k,'postBag',0,.43,.59,.82)
      },'mailRun')
      trail('post',-13.82,-1.52,-11.7,3.69,.38,1.64,true)
      // 邮驿西墙的分格信箱包住旧暖管。斜挑遮雪板由两根拉杆吊住，向外收成投递槽。
      place('post',-10.61,.24,-.227,k=>{
        k.box('underIce',0,.29,.01,2.29,.58,.84)
        put(k,'mailSlot',0,.58,0,1.23)
        for(const s of sides){
          k.box('barkSeal',s*.96,1.51,0,.16,2.58,.34)
          k.rod('feed',[s*.96,2.37,.03],[s*.96,2.74,.74],.044)
        }
        k.box('barkSeal',0,2.93,.21,2.47,.18,1.27,.21)
        k.box('blueRoof',0,3.07,.21,2.56,.13,1.34,.21)
        k.box('panel',0,.63,.54,2.27,.11,.46)
        k.box('felt',-.22,.72,.48,.73,.07,.32)
        icicles(k,-.46,2.77,.86,1.28,6)
      },'mailSlots')
      bank('post',-12.66,.08,-11.98,.22,.36)
      // 邮驿分拣窗内是两排带票签的待发邮包。原屋基负责碰撞，低托盘留在雪线之上。
      k.at(-8,level('post'),.4,k=>{
        k.box('barkSeal',0,.018,-1.47,6.32,.079,2.87)
        for(const s of sides){
          const x=s*2.13
          for(let j=0;j<5;j++)k.box('panel',x,.12,-.33-j*.33,1.88,.14,.31)
          for(let j=0;j<3;j++){
            const a=x+(j-1)*.57,h=[.68,.54,.87][s>0?j:2-j]
            k.box(j===1?'felt':'panel',a,.19+h/2,-.87,.53,h,1.02)
            k.box('oxblood',a,.19+h/2,-.87,.081,h+.025,1.046)
            k.box('notice',a+.13,.21+h,-.71,.14,.027,.24)
          }
        }
      },-13*tau/360)
      bank('post',-10.47,.58,-9.42,.6,.33)
      bank('post',-7.86,6.61,-5.76,7.59,.57)
      walk('post',-8.21,.78,-7.12,2.43,.22)
      line('post',-14.46,.23,-10.68,2.21,gutter)
      bank('post',-14.11,3.18,-13.64,3.65,.56)
      place('post',1.93,6.54,2.94,k=>{
        sideCounter(k,'ledger')
        put(k,'cableReel',-1.51,0,.03,1.05)
        put(k,'postBag',1.48,0,.18,1.12)
        put(k,'postBag',1.82,0,-.33,.91)
      },'ledger')
      line('post',-5.43,3.83,-.89,3.87,gutter)
      walk('post',-13.46,.88,-2.44,2.86,.86)
      break
    case 'rope_platform':
      shop('dock',-20.54,-2.06,-16.79,-4.68,3.83,3.65,null,2)
      wall('soup',20.28,-3.79,20.31,.04,.84,true)
      wall('dock',-12.31,6.19,-18.57,6.18,.61)
      supply('soup',18.63,-2.49,-71,'logBin')
      // 暗场不发光。桥口以浅瓷包角、红白导索柱和缆轮接住手持灯反光。
      place('dock',-8.91,1,0,k=>{
        for(const s of sides){
          const z=s*1.68
          k.box('barkSeal',0,1.61,z,.31,3.23,.33)
          k.box('floe',0,.31,z,.56,.65,.56)
          for(let i=0;i<5;i++)k.box(i%2?'oxblood':'enamel',0,.74+i*.24,z,.36,.17,.39)
          k.rod('ropeHemp',[0,2.86,z],[-1.57,.07,z],.082)
          k.rod('hoist',[0,2.21,z],[0,3.28,s*.68],.11)
          k.box('bank',0,3.46,z,.61,.13,.58)
        }
        k.box('oxblood',0,3.19,0,.46,.36,4.02)
        k.box('blueRoof',0,3.41,0,.68,.16,4.36)
        k.ring('enamel',-.27,3.12,0,.3,.065,0,tau/4)
      },'guide')
      stand('dock',-14.54,5.05,179,'kettle')
      supply('soup',18.79,4.89,-113,'sled',.91)
      walk('dock',-17.92,2.13,-9.34,1.45,.71)
      break
    case 'well_rim':
      shop('last',13.83,9.64,8.29,7.58,3.82,3.86,'lamp',5)
      wall('rescue',-3.74,-13.34,-1.94,-13.22,.59)
      wall('last',.84,6.54,-5.66,7.06,.71,true)
      wall('patrol',5.02,-3.13,8.35,-3.13,.49,false,false)
      supply('last',-1.13,5.19,177,'logBin')
      supply('rescue',-8.84,-11.89,27,'splints')
      // 井沿巡防队的滑雪救援架。绷带、雪鞋和担架朝阶口陈列。
      place('patrol',7.02,-4.13,Math.PI,k=>{
        for(const s of sides){
          k.box('barkSeal',s*1.43,1.28,0,.15,2.55,.15)
          k.rod('feed',[s*1.43,.91,0],[s*1.43,.07,.68],.073)
          k.box('oxblood',s*1.43,2.21,0,.21,.34,.22)
        }
        k.box('barkSeal',0,2.48,0,3.29,.2,.29)
        k.box('bank',0,2.64,0,3.46,.14,.42)
        put(k,'snowshoes',.65,.57,.21,1.06)
        put(k,'splints',-.83,0,.03,1.13)
        put(k,'icePick',.09,0,.21,.99)
      },'rescue')
      crew('patrol',7.43,-5.52,0,.96)
      // 井沿凿冰，脚边一桶融水。冰窟、碎屑和候修橇都贴北侧巡道。
      ground('patrol',9.4,-9.09,.19,k=>{
        k.cylinder('underIce',0,.013,0,.83,.78,.038,9)
        k.cylinder('hoist',0,.041,0,.67,.65,.028,9)
        // 雪天朝上的表面会积雪，沿凿开的冰沿压一圈湿痕。
        k.contact(0,.063,0,2.21,2.21)
        k.contact(.07,.066,0,1.78,1.72)
        for(let i=0;i<3;i++)k.box('deepIce',.19*i-.23,.074,i*.18-.2,.54,.015,.046,0,-.18)
        for(let i=0;i<11;i++){
          const a=i*tau/11,r=.81+.12*Math.sin(i*2)
          k.box(i%3?'rime':'floe',r*Math.cos(a),.084,r*Math.sin(a),.22,.12+i%4*.055,.31,.17,a,.18)
        }
        k.cylinder('barkSeal',.42,.34,1.18,.37,.29,.68,10)
        k.cylinder('deepIce',.42,.69,1.18,.34,.34,.027,10)
        k.ring('hoist',.42,.64,1.18,.37,.033,tau/4)
        k.ring('feed',.42,.65,1.18,.35,.03)
        put(k,'icePick',.94,0,.41,1.05)
      })
      crew('patrol',10.59,-7.66,1,.91)
      ground('patrol',12.44,-5.22,2.96,k=>{
        put(k,'sled',0,0,0,1.09)
        put(k,'splints',0,.42,-.62,.59)
        put(k,'spanner',-.61,.04,.24,.81)
      })
      runners('patrol',9.02,-7.86,12.28,-6.31,-.25)
      bank('patrol',13.49,-10.28,15.63,-9.96,.49)
      bank('patrol',5.95,-9.68,9.23,-10.18,.43)
      trail('patrol',6.43,-8.98,10.18,-4.25,-.58,1.61)
      trail('last',-7.96,3.21,11.23,2.82,-.45,2.16)
      place('last',6.88,4.86,-2.89,k=>{
        put(k,'heatedCot',0,0,0)
        put(k,'flareCase',1.56,0,0,.98)
      },'litter')
      stand('patrol',19.88,-6.48,-81,'flareCase')
      walk('last',-6.47,2.27,10.42,2.44,-.61)
      // 巡防队沿冰沿切块。旧切缝一直伸到凿孔，外缘留出尚未拖走的蓝冰台坎。
      line('patrol',11.18,-10.38,16.8,-8.87,(k,w)=>{
        k.box('underIce',0,-.31,0,w,.79,.95)
        for(let i=0;i<6;i++){
          const x=(i-2.5)*w/6,h=[.24,.36,.79,1.06,.81,.54][i]
          k.box('deepIce',x,h*.5,-.04,w/6-.044,h,.92)
          k.box('floe',x,h+.04,-.04,w/6-.021,.093,.93)
          if(i>1)k.ball('bank',x,h+.12,-.23,.61,.17,.42)
        }
        k.box('barkSeal',.64,.055,.82,1.69,.11,.76)
        for(let j=0;j<2;j++)k.box('blueGlass',.64,.28+j*.34,.82,1.49,.34,.71,0,.04)
        for(const s of sides)k.box('felt',.64+s*.49,.46,.82,.113,.91,.78)
      })
      line('patrol',10.49,-8.83,16.72,-7.45,(k,w)=>{
        for(const s of sides){
          k.box('underIce',0,.012,s*.44,w,.028,.069)
          k.box('rime',0,.029,s*.48,w,.022,.03)
        }
        for(let i=0;i<=5;i++){
          const x=(i/5-.5)*w
          k.box('underIce',x,.021,0,.053,.026,.91)
          if(i<5)k.contact(x+w*.1,.029,0,1.51,.98)
        }
      })
      // 下层阶脚的救援橇从热栅旁折向末站，顺坡留出双辙。
      runners('last',-4.84,-4.65,-1.7,2.06,-.47)
      line('last',-4.91,-5.07,.47,-4.28,gutter)
      bank('last',-.29,-4.66,.53,-4.52,.39)
      break
  }
}

function dressV4(k,ctx) {
  const d=ctx.districtLayout,id=d.id.split('.').at(-1)
  const shelves=new Map(d.surfaces.map(s=>[s.id.split('.').at(-1),s]))
  if(!streetLife[id])return
  iceFoot(k,d,ctx)
  frostBrackets(k,d,ctx)
  rimWall(k,ctx,d)
  for(const s of d.surfaces){
    const bases=s.holes.filter(r=>r.length===4)
    if(!bases.length)continue
    const fill=kit=>{
      for(const [a,,q] of bases){
        kit.box('hoist',(a.x+q.x)/2,s.elevation.y-.096,(a.z+q.z)/2,
          q.x-a.x+.02,.21,q.z-a.z+.02)
      }
    }
    if(['catwalk','bridge_deck','boardwalk'].includes(s.kind))
      separate(k,ctx,'lot','plinth.'+s.id,fill,{staticScenery:true,bridgeSupport:s.id})
    else fill(k)
  }
  winterLanes(k,ctx,id,shelves)
  lightStreet(k,ctx,d)
  for(const [key,x,z,degrees,asset,scale=1] of streetLife[id]){
    const y=shelves.get(key).elevation.y,yaw=degrees*tau/360
    const place=k=>{
      if(asset.includes('.'))k.addModel(asset,{x,y,z,yaw,scale,lights:false})
      else put(k,asset,x,y,z,scale,yaw)
    }
    if(asset==='heatMeter'||asset==='radiator'||asset==='trainingValve') {
      const hot=ctx.heatOn!==false
      const h=asset==='heatMeter'?1.77:1.14,light='heat.'+key+'.'+asset
      separate(k,ctx,'fixture',light,k=>{
        place(k)
        k.cylinder('hoist',x,y+(h-.12)*scale,z,.17*scale,.105*scale,.24*scale,6)
        put(k,'lamp',x,y+h*scale,z,.51*scale)
      },{light:true})
      emitLight(ctx,{id:light,kind:hot?'fire':'cold',color:hot?0xffb770:0xa4d8ff,
        position:[x,y+(h+.24)*scale,z],drop:(h+.24)*scale,surface:shelves.get(key).id})
    } else if(/streetLight|lanternRack|votive/.test(asset))separate(k,ctx,'fixture',key+'.'+asset+'.'+x,place)
    else separate(k,ctx,'lot',key+'.'+asset+'.'+x,place,{staticScenery:true})
  }
  for(const c of [...d.connections,...(ctx.roads??[]).map(r=>r.connection).filter(Boolean)]) {
    if(c.machine)machine(k,c,ctx)
    if(c.kind==='ramp'||(!d.connections.includes(c)&&c.kind!=='cable'))roadWorks(k,c,Math.min(...d.bands)-6,ctx)
    if(c.kind==='bridge' && d.connections.includes(c))
      separate(k,ctx,'bridge',c.id,k=>spanFrame(k,c,id==='rope_platform',ctx))
    if(c.steps?c.width<=3.8:c.kind==='ramp'||!d.connections.includes(c))
      slopeRail(k,ctx,c,d.connections.includes(c))
  }
  for(const lot of d.lots) {
    const door=lot.door
    if(!door)continue
    const [a,b]=lot.footprint.slice(2,4)
    const w=Math.hypot(a.x-b.x,a.z-b.z)
    // 每个支管在自己的地基中收口，中间留出净门宽。
    const {x,y,z}=door.threshold
    if(w>5)k.at(x,y,z,()=>{
      for(const s of sides)k.at(s*(w*.25+.64),0,.22,()=>mains(k,w*.5-1.42,.078,s<0&&w>8))
    },lot.yaw)
  }
  switch(id) {
    case 'well_floor':
      vent(k,ctx,shelves.get('bath'),false)
      // 井后检修跨退到雪林以内。两端分别接泵房和敞棚，弦杆与吊灯一起让视。
      separate(k,ctx,'bridge','chord',k=>{
        spanFrame(k,{id:'chord',from:{at:{x:-14,y:3.2,z:24}},to:{at:{x:14,y:3.2,z:22}},width:3.4},false,ctx)
        k.box('grate',0,3.04,23,28.14,.32,3.48,0,Math.atan2(2,28))
      })
      for(const [x,z] of [[-15.8,24.13],[15.8,21.87]])separate(k,ctx,'lot','abutment.'+x,k=>{
        k.cylinder('deepIce',x,-4.2,z,2.62,4.2,14.4,7)
        k.addModel('arch.bridgeAbutment.ironTruss.h6',{x,y:3.2,z,w:4.8,h:6.7,d:5})
        k.box('underIce',x,2.97,z,4.62,.45,5.42)
        k.at(x,5.99,z,()=>driftHouse(k,ctx.heatOn!==false,4.78,x<0?2:0),x<0?tau/4:-tau/4)
      })
      break
    case 'parish_ice':
      vent(k,ctx,shelves.get('candles'),true)
      break
    case 'mainshaft':{
      const y=shelves.get('charge').elevation.y
      // 阀门台的检修带。铜管沿西缘低铺，拆下的管段、工具箱和配件桶排在吊笼到阀坊的木道旁。
      const top=shelves.get('valve').elevation.y
      for(let i=0;i<13;i++)k.box(i%4?'cedarWood':'iron',5.1+i*.45,top+.03,-6.05-.05*i,.35,.055,1.5)
      for(const x of [4.75,5.25]){
        k.rod('copperPipe',[x,top+.42,-12.2],[x,top+.42,-7.7],.17)
        for(const z of [-11.6,-9.9,-8.3])k.box('iron',x,top+.16,z,.44,.32,.2)
        k.ring('velkRedLacquer',x,top+.86,-9.1,.27,.045,Math.PI/2)
        k.rod('iron',[x,top+.42,-9.1],[x,top+.86,-9.1],.04)
      }
      k.addModel('street.crates.t2',{x:7.1,y:top,z:-3.5,yaw:.25,scale:.68})
      k.addModel('street.barrelStack.t2',{x:9.4,y:top,z:-3.1,yaw:Math.PI,scale:.62})
      k.addModel('street.bench',{x:8.1,y:top,z:-9.4,yaw:.1})
      for(let i=0;i<3;i++)k.rod('copperPipe',[6.6+i*.3,top+.15+(i===1?.24:0),-12.1],[6.9+i*.3,top+.15+(i===1?.24:0),-10.4],.13)
      for(const [x,z,s] of [[10.9,-12.1,1],[11.7,-11.4,.7],[5,-2.9,.8]])k.ball('snow',x,top+.1,z,1.3*s,.42*s,.95*s)
      for(const x of [-8.6,-.42])separate(k,ctx,'lot','feed.'+x,k=>{
        pipe(k,[x,y,6],[x,2.9,6],.24)
        pipe(k,[x,2.9,6],[x,2.9,2.95],.24)
        pipe(k,[x,2.9,2.95],[x,0,2.95],.19)
        reliefCap(k,x,3,6,1,ctx.heatOn!==false)
      })
      separate(k,ctx,'lot','tower',k=>k.addModel('arch.chimneyStack.coolingTower.h12',{x:15,y,z:-13,w:4.5,h:17,d:4.5}))
      separate(k,ctx,'lot','stack',k=>{
        k.cylinder('underIce',-18,y-4,-17,3.1,4.8,8.1,8)
        k.addModel('arch.chimneyStack.pipeBundle.h24',{x:-18,y,z:-17,w:3.8,h:19,d:3.8})
      })
      break
    }
    case 'mine_gate':{
      const y=shelves.get('rails').elevation.y
      // 枕木沉进钢板，顶面露出双股钢轨和扣板。两列轨止于坑门下的缓冲座。
      const run=(x,u,z,v)=>{
        const w=Math.hypot(x-u,z-v)
        k.at((x+u)/2,y,(z+v)/2,()=>{
          k.box('grate',0,.004,0,w,.028,1.41)
          for(const s of sides){
            k.box('hoist',0,.04,s*.47,w,.065,.124)
            k.box('enamel',0,.073,s*.47,w,.018,.054)
          }
          const n=Math.ceil(w/.69)
          for(let i=0;i<n;i++){
            const p=(i+.5)*w/n-w/2
            k.box('barkSeal',p,.021,0,.18,.028,1.32)
            for(const s of sides)k.box('feed',p,.048,s*.57,.12,.039,.12)
          }
        },Math.atan2(z-v,u-x))
      }
      run(-9,18,0,0)
      run(-4.78,.11,2.41,2.41)
      run(.11,7.46,2.41,0)
      for(const x of [12.2,16.5,20.3])separate(k,ctx,'lot','portal.'+x,k=>{
        for(const s of sides)k.box('barkSeal',x,y+2.6,4.13*s,.63,5.4,.57)
        k.box('barkSeal',x,y+5.33,0,.81,.53,9.46)
        k.box('blueRoof',x,y+5.72,0,.86,.26,9.59)
        k.at(x,y+5.1,0,()=>icicles(k,0,0,0,7,13),tau/4)
      })
      separate(k,ctx,'lot','headframe',k=>{
        k.cylinder('deepIce',-16,y-6.03,-17,3.73,5.36,12,8)
        k.box('bank',-16,y-.07,-17,5.5,.23,5.35)
        k.addModel('arch.liftShaft.mineHeadframe.h12',{x:-16,y,z:-17,h:12,w:5,d:5})
      })
      break
    }
    case 'boiler_ward':{
      const y=shelves.get('rally').elevation.y
      for(const [x,z] of [[3,-6],[11.5,-6.8]])separate(k,ctx,'lot','union.'+x,k=>{
        k.box('hoist',x,y+2,z,.13,4.2,.13)
        k.box('oxblood',x+.6,y+3.3,z,1.2,1.54,.055,0,.15,.08)
        put(k,'sunSeal',x+.57,y+3.24,z+.13,.46)
      })
      break
    }
    case 'workshop_ledges':
      separate(k,ctx,'lot','winch',k=>k.addModel('arch.liftShaft.winchTimber.h12',{x:-13,y:shelves.get('crane').elevation.y,z:9,w:4,h:9,d:4,yaw:1.1}))
      break
    case 'well_rim':{
      const s=shelves.get('patrol'),y=s.elevation.y
      // 巡检道背风面：西端碎冰，中央岩齿，东端为风吹出的低雪檐。
      for(const [x,z,w,h,yaw,asset] of [
        [6.1,-9.75,3.98,1.12,.06,'nature.snowIce.crackEdge'],
        [10.6,-11.36,5.42,1.65,-.11,'nature.rockSet.moraine.l'],
        [15.3,-9.61,4.62,.96,-.23,'nature.snowIce.drift.m'],
        [19.4,-8.87,4.14,1.27,-.08,'nature.snowIce.cornice']
      ])separate(k,ctx,'lot','lip.'+x,k=>{
        k.addModel(asset,{x,y:y-.24,z,w,h,d:1.77,yaw,lights:false,remap:crust})
        k.box('underIce',x,y-.73,z,w*.94,1.42,1.27,0,yaw)
      })
      const a=d.gates[0].at
      for(const sign of sides)separate(k,ctx,'fixture','border.'+sign,k=>
        k.addModel('street.streetLight.boundaryPost',{...a,x:a.x+sign*1.78,lights:false}))
      break
    }
  }
}
