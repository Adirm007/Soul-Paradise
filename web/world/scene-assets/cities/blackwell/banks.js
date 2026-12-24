import { Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from '../../../three.module.js'
import { sides } from './materials.js'

// 每区平面沿桥轴放样。四个近岸转角从西北起，依次西南、东北、东南。
// 正数为到谷轴的退距，负高程从桥头向下量。末列是上下游的崖顶用途。
const fronts={
  clock_spire:       [[13,-4,'belfry'],[11,-5,'garden'],[19,-4,'ridge'],[12,-4,'cafe'],['gate','terrace','row','orchard']],
  span1_judges:      [[10,-4,'court'],[14,-2,'terrace'],[6.35,-2.35,'gate'],[9,-5,'clerk'],['garden','row','belfry','ridge']],
  span2_nobles:      [[8,-4,'balcony'],[10,-4,'garden'],[12,-3,'villa'],[9,-5,'cafe'],['orchard','terrace','court','gate']],
  span3_whitecurtain:[[16,-4,'glass'],[9,-6,'orchard'],[11,-5,'garden'],[13,-3,'linen'],['ward','ridge','terrace','row']],
  span4_blackstone:  [[8,-4,'fort'],[9,-5,'clerk'],[14,-3,'gate'],[12,-4,'chapel'],['ridge','belfry','court','terrace']],
  span5_bookstreet:  [[13,-5,'bindery'],[16,-5,'press'],[10,-5,'row'],[14,-6,'terrace'],['clerk','orchard','gate','mill']],
  gorge_gate:        [[20,-3,'fort'],[16,-5,'stable'],[14,-3,'mill'],[9,-4,'warehouse'],['ridge','orchard','gate','row']],
  span6_anatomy:     [[10,-5,'ward'],[8,-5,'glass'],[14,-4,'clerk'],[9,-4,'chapel'],['garden','fort','terrace','orchard']],
  cliff_arcades:     [[10,-4,'mill'],[11,-6,'balcony'],[22,-4,'ridge'],[21,-3,'villa'],['terrace','orchard','gate','garden']],
  span7_lantern:     [[10,-5,'row'],[8,-4,'cafe'],[7,-4,'belfry'],[12,-5,'mill'],['orchard','ridge','press','terrace']],
  span8_market:      [[12,-5,'warehouse'],[7,-4,null],[10,-4,'stable'],[14,-5,'cafe'],['terrace','mill','clerk','gate']],
  span9_oldspan:     [[7,-5,'ridge'],[9,-5,'chapel'],[10,-3,'orchard'],[13,-4,'ruin'],['churchyard','ward','garden','belfry']],
  arches_market:     [[16,-4,'warehouse'],[9,-3,'canvas'],[14,-4,'gate'],[13,-4,'balcony'],['mill','terrace','ruin','row']],
  red_velvet_under:  [[17,-3,'balcony'],[10,-5,'cafe'],[14,-4,'villa'],[12,-4,'court'],['terrace','ridge','belfry','garden']],
  riverside_low:     [[17,-1,'mill'],[12,-1,'ruin'],[15,-1,'warehouse'],[13,-1,'stable'],['fort','row','ridge','canvas']],
  tenth_arch:        [[14,-1,'ruin'],[17,-1,'gate'],[17,-1,'ridge'],[15,-1,'chapel'],['orchard','mill','fort','churchyard']]
}

export function shorePlan(id,side,j){
  const plan=fronts[id],index=(side>0?2:0)+(j>0?1:0)
  if(Math.abs(j)===1)return plan[index]
  if(Math.abs(j)===2)return [null,null,plan[4][index]]
  if(Math.abs(j)===4)return [null,null,plan[4][(index+1)%4]]
  return [null,null,null]
}

const {sin,cos,PI}=Math
// 峡岸截面从河床沿迎水面向上，再向山里延伸。u 沿岸，d 从谷轴向外。
// 两个相邻断面逐点共边，裂隙和苔色随冲沟走，桥头和院落由同一张岸线承托。
function fillRock(g,slices){
  const xyz=[],uv=[],dye=[],bands=[],vertices=[]
  for(const line of slices)for(const v of line)v.normal=new Vector3()
  const bottom=slices[0][0].y
  function tri(a,b,c){
    const dx=b.u-a.u,dy=b.y-a.y,dz=a.d-b.d,ex=c.u-a.u,ey=c.y-a.y,ez=a.d-c.d
    const nx=Math.abs(dy*ez-dz*ey),ny=Math.abs(dz*ex-dx*ez),nz=Math.abs(dx*ey-dy*ex)
    const floor=ny>Math.max(nx,nz)
    const face=new Vector3(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex).normalize()
    // 苔草只在朝上的缓坡和崖肩生长，竖壁按真实高度分层，避开沿冲沟拖长的绿带。
    const turf=ease((face.y-.66)/.29)
    for(const v of [a,b,c]){
      vertices.push(v)
      v.normal.add(face)
      const {u,d,y,tone}=v,moss=(v.moss??0)*turf
      xyz.push(u,y,-d)
      // 在主投影面按米展开，纵深突变的岩隙也能看清颗粒。
      uv.push((nx>nz&&!floor?d:u)/3.72,floor?d/3.72:y/2.47)
      const strata=sin(2.21*y+.19*u-.11*d)+.47*sin(5.27*y+.36*u)
      const wet=v.wet??0,fern=v.fern??0
      const light=tone*(floor ? .54:.76+.053*strata)*(1-.39*wet)
      dye.push(light*(.81-.23*moss-.23*wet-.45*fern),light*(.82+.21*moss+.09*wet+.39*fern),
        light*(1.03-.43*moss-.12*wet-.71*fern))
      bands.push(bottom,Math.max(a.y,b.y,c.y))
    }
  }
  for(let j=1;j<slices.length;j++){
    const a=slices[j-1],b=slices[j]
    for(let k=0;k<a.length;k++){
      const r=(k+1)%a.length
      tri(a[k],b[k],a[r])
      tri(a[r],b[k],b[r])
    }
  }
  // 崩石和藤叶在断口实测坐标上生长，和岩壁同批，井壁让视时一起退场。
  function bud(v,x,y,z,r,h,depth,tone,fern){
    const pt=(a,b,c,t)=>({u:v.u+x+a*r,y:v.y+y+b*h,d:v.d-z-c*depth,tone:t*tone,fern,normal:new Vector3()})
    const cap=pt(.18,1,-.07,1.2),foot=pt(-.2,-1,0,.61)
    const belt=[pt(-1,.18,0,.85),pt(.18,-.03,1,1),pt(1,.3,.17,.92),pt(.12,.09,-1,.81)]
    for(let j=0;j<4;j++){
      const a=belt[j],b=belt[(j+1)%4]
      tri(a,b,cap)
      tri(b,a,foot)
    }
  }
  for(const line of slices)for(const [k,v] of line.entries()){
    if(!v.shelf)continue
    const r=v.shelf
    bud(v,0,.04,0,r,.68*r,.86*r,.76,0)
    bud(v,-.74*r,.08,.17*r,.54*r,.39*r,.47*r,.87,0)
    if(v.wet<.15||k<2)continue
    const a=line[k-1],n=Math.min(12,Math.ceil((v.y-a.y)*2.9))
    for(let i=0;i<n;i++){
      const t=i/n,w=(.23+.33*r)*(1-.69*t)
      bud(v,.14*sin(i*4.4)+t*(a.u-v.u),t*(a.y-v.y)+.14,.24+t*(v.d-a.d),w,.39,w*.75,.51+.22*cos(i*2.65),1)
    }
  }
  // 井口南北两端露在斜视镜头里。沿侧壁加入穿插山体的斜岩楔，散布短藤。
  for(const end of [slices[0],slices.at(-1)]){
    if(!end[0].well)continue
    for(const [j,v] of end.entries()){
      if(v.y<-.3||!v.well)continue
      const s=Math.sign(v.u)
      for(const t of [.23,.61,.88]){
        const spread=stoneField(j*.4,t*4,s+3)
        const u=s*(20.3-6.51*t+1.32*spread)
        const d=mix(v.d,end.at(-1).d,t)
        const h=v.y+2*spread-.94
        const size=2.82+1.25*spread
        const base={u,d,y:h}
        bud(base,-s*.72,0,0,size,4.4,3.8,.65+.17*spread,0)
        if(spread>.12){
          bud(base,.67*s,1.1,.83,size*.53,2.27,2.52,.76,0)
          for(let k=0;k<6;k++)bud(base,s*(size-1.13-.21*k),.48-.41*k,1.23+.13*cos(k),
            .55,.46,.43,.48+.16*sin(k),1)
        }
      }
    }
  }
  // 凹截面先在当地 YZ 平面剖分。
  for(const end of [slices[0],slices.at(-1)]){
    const ring=end.map(({y,d})=>new Vector2(y,-d))
    for(const [i,j,k] of ShapeUtils.triangulateShape(ring,[]))
      if(end===slices[0])tri(end[i],end[k],end[j])
      else tri(end[i],end[j],end[k])
  }
  g.setIndex(null)
  for(const [name,values,n] of [['position',xyz,3],['uv',uv,2],['color',dye,3],['hdBands',bands,2]])
    g.setAttribute(name,new Float32BufferAttribute(values,n))
  g.deleteAttribute('normal')
  g.computeVertexNormals()
  // 泥岩坡的法线跨断面连续，崖口与断层保留硬边。
  const n=new Vector3(),attr=g.attributes.normal
  for(const line of slices)for(const v of line)v.normal.normalize()
  vertices.forEach(({normal},i)=>{
    n.fromBufferAttribute(attr,i)
    if(n.dot(normal)>.35)n.lerp(normal,n.y>.15 ? .83:.47).normalize()
    attr.setXYZ(i,n.x,n.y,n.z)
  })
  g.computeBoundingBox()
  g.computeBoundingSphere()
}

// 城市套件负责材质、天气、阴影与释放。每面山崖只有一个岩心，在首次建组、
// 计算遮挡盒和投影之前就地细分其几何。此后让视只切整组，不重建山体。
function rockFace(p,name,yaw,length,section,cut=false){
  const count=Math.ceil(length/1.47)
  let slices=Array.from({length:count+1},(_,j)=>{
    const u=length*((j+(j&&j<count ? .24*sin(7.67*j+length):0))/count-.5)
    return section(u,j)
  })
  const base=slices[0][0].y
  if(!p.ctx.motion){
    // 静态图册没有独立的让视节点，按各断面的实际退距和标高搭出岩心。
    for(let i=1;i<slices.length;i++){
      const a=slices[i-1],b=slices[i]
      const front=Math.max(a[0].d,b[0].d),rear=a.at(-1).d,h=Math.max(...a.map(t=>t.y))-base
      p.place(0,0,0,()=>p.box('strataRock',(a[0].u+b[0].u)/2,base+h/2,-(front+rear)/2,
        b[0].u-a[0].u,h,rear-front,0,0,0,0xd7e2fc),yaw)
    }
    return
  }
  const near=Math.min(...slices.map(a=>a[0].d)),far=slices[0].at(-1).d
  const height=Math.max(...slices.map(a=>Math.max(...a.map(v=>v.y))))-base
  p.ctx.motion({id:p.ctx.id+'.'+name,pivot:[0,0,0],
    draw:k=>k.box('strataRock',0,base+height/2,-(far+near)/2,length,height,far-near),
    update(group){
      if(!slices)return
      group.rotation.y=yaw
      if(cut){group.userData.cutKind='lot';group.userData.layer='backdrop'}
      fillRock(group.children[0].geometry,slices)
      slices=null
    }})
}

const mix=(a,b,t)=>a+(b-a)*t
function ease(x){
  const t=Math.min(1,Math.max(0,x))
  return t*t*(3-2*t)
}
// 纵裂跨过数层灰岩。节理两侧分别退入山腹，岩檐只在层面断开的位置探出。
function stoneField(u,y,seed){
  const i=Math.floor(u),j=Math.floor(y)
  const hash=(x,z)=>{
    const f=sin(x*127.1+z*311.7+seed*21.43)*43758.545
    return 2*(f-Math.floor(f))-1
  }
  const t=ease(u-i)
  return mix(mix(hash(i,j),hash(i+1,j),t),mix(hash(i,j+1),hash(i+1,j+1),t),ease(y-j))
}
function sectionWall(u,front,base,top,phase,relief,n){
  const wall=[],height=top-base,scale=Math.min(1,height/6)
  const tilt=stoneField(u*.086,0,phase)
  for(let k=0;k<=n;k++){
    const t=k/n
    const seam=stoneField(u*.16,k*.28,phase)
    const y=base+height*(t+(k&&k<n?(.32*seam+.16*tilt)/n:0))
    const bend=stoneField(u*.09,y*.082,phase+8)
    const fault=stoneField(u*.135+.54*bend,y*.17,phase)
    const joint=stoneField(u*.32+.62*bend,k*.23,phase+4)
    const cleft=ease((fault-.18)*2.7)
    const wet=ease(1-Math.abs(joint-.09)*3.85)*ease(.68+bend)
    const flake=stoneField(u*.51,k,phase+2)
    const buttress=(1-t)**2*(1.1-.77*tilt)
    const d=front+relief*scale*(.81*bend+1.32*cleft+.43*joint+.28*flake-buttress+.23*wet)
    const tone=.55+.21*t-.24*cleft+.12*flake+.06*tilt
    const prev=wall.at(-1)
    const shelf=k>1&&k<n&&height>7&&d>prev.d+.48&&flake>.01?Math.min(1.55,.53+(d-prev.d)*.46):0
    wall.push({u,d,y,tone,moss:.48*wet+.31*cleft,wet,shelf})
  }
  return wall
}

// 独立高壁用于五层笼井的山背和四个外缘。东壁以站高为接缝，
// 镜头切到任意一层时，头顶的岩屋可退让，脚下仍有连续的山肩。
export function scarp(p,name,yaw,length,front,base,peak,depth,seed,tower=false){
  rockFace(p,name,yaw,length,u=>{
    const a=u*.23+seed,fold=1.23*stoneField(u*.067,0,seed)+.62*stoneField(u*.22,1,seed)
    const shoulder=tower?ease((Math.abs(u)-11)/9):0
    const top=peak+(tower ? 1.62:3.47)*fold-shoulder*(12+3*fold)
    const lip=front+(tower ? .66:1.52)*fold
    const wall=sectionWall(u,lip,base,top,seed,tower?1.69:2.38,Math.max(8,Math.ceil((peak-base)/3.26)))
    if(tower)for(const v of wall){
      const crown=ease((v.y-46)/10)
      v.well=true
      const ledge=stoneField(u*.17,v.y*.21,seed)
      v.d=Math.max(12.22,v.d-1.68*crown+shoulder*(3.21+2.14*ledge))
    }
    const edge=wall.at(-1)
    for(const t of [.15,.42,.68,1]){
      const gully=Math.max(0,cos(a+t*2.4))
      wall.push({u,d:mix(edge.d,front+depth,t),y:top+sin(t*PI)*(1.72+fold-1.85*gully)+.45*t,
        tone:.87+.18*sin(u*1.21+t*3),moss:.78*gully})
    }
    wall.push({u,d:front+depth,y:base,tone:.5})
    if(tower)for(const v of wall){
      const along=(v.d-front)/depth
      v.u+=Math.sign(u)*ease(Math.abs(u)/19)*(1.53*cos(v.y*.31+u*.21)+1.78*sin(v.y*.15)-along*6.51)
    }
    return wall
  },true)
}

// 桥腹朝向和河口朝向各用一次放样。河谷两端向高处收，侧岸套合实际码头。
// 从靠水石脚往上依次为页岩、带碎石的沟床、坡肩与分水岭。
export function riverBank(p,name,angle,side,shore,bed,routes,seed,end=0){
  const yaw=angle+(end?(side>0?PI:0):-side*PI/2)
  const clear=routes.map(({x,z,w,y})=>({u:side*(end?-x:z),d:side*(end?z:x),w,y}))
  const rear=end?end+27:84
  const bank=shore?.map(q=>({...q,u:side*q.z,d:side*q.x})).sort((a,b)=>a.u-b.u)
  // 屋院与崖脚并非同一退距。把各个台基投进坡面约束，避免相邻高坡盖过矮院的后檐。
  for(const q of bank??[])if(q.build)clear.push({u:q.u,d:q.d+4.37,w:5.45,y:q.top+1.12})
  const length=end?142:Math.max(116,2*Math.max(...routes.map(t=>Math.abs(t.z)+15)))
  const rise=2.36+1.25*sin(seed*.36)
  const debris=[]
  rockFace(p,name,yaw,length,(u,j)=>{
    const b=seed*.76+u*.42
    const rib=1.21*stoneField(u*.083,0,seed)+.48*stoneField(u*.24,3,seed)
    let front=end+1.52*rib,top=3.75+2.18*rib,built=false
    if(bank){
      const i=Math.max(0,Math.min(7,Math.floor(u/11)+4))
      const l=bank[i],r=bank[i+1]
      const k=ease((u-l.u)/11)
      front=mix(l.d,r.d,k)+.72*rib
      top=mix(l.top,r.top,k)-.27+.56*sin(b)
      built=(u<l.u+5.5?l:r).build
    }
    // 每条断面的保护带包含两侧相邻采样点。临近引道时向下开沟，超过路边缓升。
    const limits=clear.filter(t=>Math.abs(t.u-u)<=t.w+12&&t.d+t.w>=front-12)
    const ceiling=(lo,hi)=>{
      let h=Infinity
      for(const t of limits){
        const gap=Math.max(0,lo-t.d-t.w,t.d-hi-t.w,Math.abs(t.u-u)-t.w-2.24)
        h=Math.min(h,t.y-1.31+gap*.93)
      }
      return Math.max(bed+.16,h)
    }
    const cuts=bank?20:10
    const radius=bank?1.18:1.87
    const lip=Math.min(ceiling(front-6,front+8),Math.max(bed+2.32,top))
    const wall=sectionWall(u,front,bed,lip,seed,radius,Math.max(7,Math.ceil((7-bed)/3.35)))
    const edge=wall.at(-1)
    let first=edge.d
    for(let k=1;k<=cuts;k++){
      const t=k/cuts
      const d=mix(edge.d,rear,t+.36*stoneField(j*.67,k*.89,seed)/cuts*sin(t*PI))
      const h=d-edge.d
      const r=1.54*stoneField(u*.112,d*.12,seed)+.51*stoneField(.31*u,.32*d,seed)
      const wash=ease(1-Math.abs(stoneField(u*.13+.31*r,d*.082,seed+3))*2.9)
      const talus=ease((h-(built?6:1))/14)
      const ridge=ease((d-26+4.6*stoneField(u*.07,d*.1,seed+7))/24)
      const rough=rise+2.2*r+1.6*stoneField(u*.08,d*.063,seed+1)-2.71*wash
      const divide=ease((d-(end?end+12:57))/16)
      // 背坡不沿用同一条岸线的高程扰动；往山里走，山脊和冲沟各自转向。
      const crest=stoneField(u*.079,d*.074,seed+6)
      const y=mix(lip,4.63+crest*1.52,ridge)+talus*rough+.34*r+divide*(7.8+3.93*crest)
      const bound=ceiling(first-3.75,d+5.13)
      const height=Math.min(bound,Math.max(bed+2.29+.11*r,built&&h<9?Math.min(lip-.08,y):y))
      const moss=ease(wash*.74+.49-.19*r+.17*sin(d*2.87+u)-.31*ridge)
      const talusRock=h>9&&bound>height+2.3&&r>.34&&wash<.46&&stoneField(u*.52,d*.59,seed)>.16
      wall.push({u,d,y:height,tone:.79+.082*r+.073*sin(j*2.31+k)-.16*wash,moss,
        shelf:talusRock?.94+.54*r:0})
      // 背坡较缓处才有成簇的灌木和崩石，树根埋进坡里，绕开桥台和屋后。
      if(bank&&d>29&&d<50&&h>12&&bound>height+9&&height>bed+3.4&&
        sin(1.57*seed+37.31*j+17.31*k+.73*k*j)>.71&&Math.abs(wall.at(-2).y-height)<1.41)
        debris.push({u,d,y:height,moss,r})
      first=d
    }
    wall.push({u,d:rear,y:bed,tone:.5})
    return wall
  })
  if(p.lod&&debris.length)p.place(0,0,0,()=>{
    for(const {u,d,y,moss,r} of debris){
      const size=1.6+.56*r
      if(moss>.62){
        tree(p,u,-d,3.14+1.21*size,r>0?0:3,y-.65)
        if(moss>.91)tree(p,u+.87,-d+.67,2.87,3,y-1.02)
      }else p.k.addModel('nature.rockSet.'+(r>0?'boulder':'rubble')+'.m',
        {x:u,y:y-.73,z:-d,w:2.17*size,h:1.24*size,d:1.68*size,yaw:u,lod:1})
    }
  },yaw)
}
const stone=['shale','arch','key','pier']
const houseSkin=['sootBrick','shale','woad','arch']
const leaf=['pine.a','cedar.c','oak.b','pine.c','willow.a','deadTree.b']
function tree(p,x,z,h,variant,y=-.23){
  const w=h*([.49,.53,.84,.38,.77,.63][variant])
  p.k.addModel('nature.tree.'+leaf[variant],{x,y,z,w,h,d:w*.9,lod:1,yaw:.73*x,lights:false})
}

// 庭院连着背坡。上沿只在窗券上方露出一圈台口，下面的岩趾插进河床。
export function shelf(p,h,i,natural=false){
  const cap=Math.min(h,natural?.31:.71),foot=Math.min(h,6.6)
  p.box(natural?'lichenRock':'shale',0,-cap/2,-4.36,10.93,cap,8.8)
  const rock=(x,z,y,deep,w,d,yaw,tint)=>{
    p.place(x,-y,z,()=>p.cyl('strataRock',0,-deep*.5,0,.74,1,deep,7,tint),yaw,[w,1,d])
  }
  // 拱后是厚砌体，两翼的斜扶壁从岩肩收分到檐下。
  if(!natural){
    p.box('damp',0,-foot*.51,-4.66,10.61,foot,8.17)
    for(const s of sides){
      const x=s*5.01
      p.box('arch',x,-foot/2,-2.8,.79,foot,5.89)
      p.box('key',x,-foot*.51,.43,.68,foot*1.02,.85,-.14)
      p.box('pier',x,-foot+.23,.29,1.26,.52,2.47)
    }
  }
  const depth=Math.max(.25,h-.19)
  rock(0,-5.51,.18,depth,9.74,8.14,.06*sin(i),0x9294a9)
  for(const s of sides){
    const a=sin(i*3.72+s*8.11),y=Math.min(h*.49,natural?.18:foot*(.73+.15*a))
    rock(s*(3.94+.79*a),-2.49,y,h-y+.31,4.52+a,5.36+.73*a,.27*a,0x878ba3)
    if(h>5){
      rock(s*4.11,-.89,y+.39,h-y+.21,2.21,4.16+.77*a,.42*a,0x777c92)
      p.place(s*4.42,-y-.53,.81,()=>p.cyl('lichenRock',0,0,0,.49,1,1.57,6),a,[2.36,1,1.37])
    }
  }
}

// 挡墙外有窄道、托梁和排水檐。河面近的两区只露一级石脚。
export function revetment(p,role,i,drop){
  if(['ridge','orchard','ruin'].includes(role))return
  const h=Math.min(6.9,drop-.05)
  if(h<.21)return
  const stonework=role==='fort'||role==='court'||role==='gate'
  p.box(stonework?'shale':'arch',0,-h/2,.15,10.87,h,1.14)
  p.box('key',0,-.12,.33,11.07,.31,1.39)
  if(h>3.96&&p.fine){
    const bay=['arcadeTier','balconyNiche','cliffDoor','stoneWindowRow'][i%4]
    p.k.addModel('arch.cliffDwelling.'+bay+'.w8',{y:-h+.12,z:.24,w:9.69,h:h-.46,d:1.62,lod:1,lights:false})
    p.box('pier',0,-h+.18,1.13,10.21,.34,2.23)
    for(const s of sides){
      p.box('shale',s*4.97,-h*.49,.91,.62,h,.89)
      p.box('key',s*4.97,-.3,1.12,.85,.48,.94)
    }
  }else if(h>2.86){
    p.box('pier',0,-h+.29,.86,10.66,.38,1.65)
    const n=2+i%2
    for(let j=0;j<n;j++){
      const u=9.61*((j+.5)/n-.5)
      p.box('shale',u,-h*.48,.77,6.9/n,h*.66,.21)
      p.box(p.phase.lit&&j===0?'gas':'pier',u,-h*.5,.87,5.08/n,h*.51,.21)
      p.box('key',u,-h*.18,.85,7.7/n,.26,.38)
    }
  }
}

// 门窗与坡顶沿同一个前檐定位。河侧拱廊、斜屋脊、天窗和凸窗分开选型。
function lodge(p,x,z,w,h,depth,wall,roof,i){
  const y=h/2,mid=z-depth/2,lit=p.phase.lit
  p.box(wall,x,y-.04,mid,w,h+.08,depth)
  p.box('key',x,.21,mid,w+.23,.43,depth+.23)
  const floors=h>5?2:1,step=h/floors,n=w>5?3:2
  for(let r=0;r<floors;r++){
    const base=r*step
    if(r)p.box('pier',x,base,mid,w+.28,.19,depth+.23)
    for(let j=0;j<n;j++){
      const u=x+(j+.5-n/2)*w/n,door=j===(i%n)&&!r
      const lintel=base+step*.8,lower=door?.02:base+step*.26
      const glass=lit&&(i+r+j)%3!==1?'gas':'pane'
      p.box('pier',u,(lower+lintel)/2,z+.03,1.24,lintel-lower,.14)
      p.box(door?'ink':glass,u,(lower+lintel)/2,z+.119,1,lintel-lower-.18,.064)
      p.box('key',u,lintel,z+.07,1.42,.159,.39)
      if(!door){
        p.box('shaft',u,(lower+lintel)/2,z+.16,.089,lintel-lower,.06)
        p.box('shaft',u,lintel-.48,z+.17,1.14,.084,.06)
        p.box('key',u,lower,z+.12,1.39,.13,.4)
      }else p.box('penny',u,lintel-.38,z+.16,.88,.21,.06)
    }
    for(const s of sides){
      p.box('key',x+s*(w/2-.12),base+step/2,z,.31,step,.36)
      p.box('pier',x+s*w/2,base+step*.51,mid,.14,step*.62,1.2)
      p.box(lit?'gas':'pane',x+s*(w/2+.084),base+step*.51,mid,.07,step*.51,.84)
    }
  }
  p.box('pier',x,h-.04,mid,w+.27,.3,depth+.35)
  const warm=roof==='gable'&&i%2
  if(!p.fine){
    // 俯瞰时沿用石墙、窗套和两种主瓦的合批，屋脊、老虎窗及烟道保留尺度。
    const tile=warm?'sootBrick':'tileRoof',rise=roof==='mansard'?2.33:1.74
    if(roof==='flatTerrace')p.box('key',x,h+.16,mid,w+.5,.3,depth+.4)
    else if(roof==='shed')p.box(tile,x,h+.49,mid,w+.4,.22,depth+.8,.18)
    else if(roof==='gable'){
      for(const s of sides)p.box(tile,x,h+rise*.5,mid+s*depth*.25,w+.42,.27,Math.hypot(depth/2,rise)+.42,
        s*Math.atan2(rise,depth/2))
      for(let j=0;j<5;j++)p.box(wall,x,h+.16+j*.32,mid,w-.1,.35,depth*(1-j*.2))
    }else p.place(x,h+rise/2,mid,()=>{
      p.place(0,0,0,()=>p.cyl(tile,0,0,0,roof==='hip'?.41:.72,1,rise,4),PI/4)
    },0,[(w+.55)*.707,1,(depth+.5)*.707])
  }else p.k.addModel('arch.roofModule.'+roof+'.w6',{x,y:h+.04,z:mid,w:w+.56,d:depth+.59,
    h:roof==='flatTerrace'?.87:roof==='shed'?1.14:1.85+w*.088,lod:1,lights:false,
    remap:warm?{}:{clayRoofTile:'blackwellRoofSlate',terracotta:'blackwellRoofSlate',slateRoof:'blackwellRoofSlate'}})
  if(i%3&&roof!=='dome'){
    const u=x+w*.31
    p.box('sootBrick',u,h+1.2,mid,.68,3,.8)
    p.box('key',u,h+2.61,mid,.9,.21,1.02)
  }
}
function lowRail(p,x,z,w,iron=false){
  p.box(iron?'shaft':'key',x,.86,z,w,.135,.21)
  for(const s of sides){
    p.box('arch',x+s*w/2,.47,z,.42,.94,.4)
    p.box('key',x+s*w/2,.96,z,.49,.16,.57)
  }
  const n=Math.ceil(w/.69)
  for(let j=1;j<n;j++)p.box(iron?'shaft':'shale',x+w*(j/n-.5),.4,z,iron?.075:.2,.8,.14)
}
function copse(p,i,rock){
  const offset=sin(i)*.6
  p.k.addModel('nature.rockSet.boulder.m',{x:-1.92,y:-.54,z:-3.22,w:6.75,h:3.21,d:5.47,yaw:offset,lod:1})
  p.k.addModel('nature.rockSet.rubble.m',{x:2.31,y:-.16,z:-1.69,w:4.27,h:.81,d:3.2,yaw:-offset,lod:1})
  tree(p,-3+offset,-5.97,7.5,rock?5:2)
  tree(p,1+offset,-4.3,5.2,rock?3:4)
  if(!rock)tree(p,3.62,-1.92,6.7,1)
}
function chapel(p,ruin){
  if(!ruin)lodge(p,-1.4,-3.53,6,4.37,4.73,'arch','gable',3)
  for(const [x,z,h] of [[-3.16,-.94,1.28],[-1.11,-1.7,.79],[.42,-.78,1.02],[1.85,-2.61,1.55]]){
    p.box('shale',x,.11,z,1.13,.25,1.48)
    p.box('key',x,.5*h,z-.47,.58,h,.25,0,0,ruin?.18:0)
    p.box('arch',x,.82*h,z-.47,.97,.24,.3)
  }
  lowRail(p,-1.34,.38,5.5,true)
  tree(p,3.6,-3.76,7.35,ruin?5:3)
  if(ruin){
    p.k.addModel('nature.rockSet.rubble.m',{x:-2.3,y:-.09,z:-4.3,w:4,h:1.3,d:2.68,yaw:1.13,lod:1})
    tree(p,.31,-6.01,4.84,1)
  }
}
function loggia(p,i,role){
  const pub=role==='cafe',h=pub?3.64:4.28
  if(p.fine)p.k.addModel('arch.cliffDwelling.'+(pub?'balconyNiche':'arcadeTier')+'.w8',
    {x:-.82,y:-.13,z:-4.37,w:8.14,h:h+.13,d:3.66,lod:1,lights:false})
  else for(const x of [-4.51,-2.05,.41,2.87]){
    p.box('arch',x,h*.5,-1.23,.46,h,.74)
    p.box('key',x,h-.43,-1.23,.93,.74,1.06)
  }
  p.box('shale',-.82,h*.5-.1,-5.96,8.12,h+.12,3.95)
  p.box('key',-.82,h,-4.39,8.47,.27,7.41)
  p.place(0,h+.12,0,()=>{
    lowRail(p,-2,-.8,5.41,pub)
    lodge(p,-1.91,-3.35,5.5,3.41,4.27,houseSkin[i%4],pub?'hip':'mansard',i)
  })
  tree(p,4.01,-4.39,6.41,pub?2:0)
}

function bastion(p,role,i){
  const fort=role==='fort',watch=role==='belfry'
  const tall=watch?6.41:fort?4.8:3.41
  lodge(p,2.84,-1.68,3.95,tall,5.07,fort?'shale':'arch',watch?'hip':'flatTerrace',i)
  if(watch){
    p.ring('penny',2.84,4.6,-1.28,1.07,.13)
    p.rod('lintel',[2.84,4.6,-1.59],[2.84,4.6,-1.3],1.03)
    for(const [x,h] of [[2.86,5.46],[3.48,4.84]])p.rod('shaft',[2.84,4.6,-1.18],[x,h,-1.18],.075)
  }
  if(p.fine)p.k.addModel('arch.shrineGate.'+(fort?'bastionGate':watch?'tunnelPortal':'triumphArch')+'.w4',
    {x:-1.98,y:-.04,z:-2.18,w:5.72,h:fort?6.24:4.32,d:4.91,lod:1,lights:false})
  else{
    const span=fort?5.63:3.92
    for(const x of [-4.22,.26])p.box('shale',x,span/2,-4.51,1.25,span,4.94)
    p.box('key',-1.98,span-.43,-4.51,5.92,1.13,5.22)
    for(const x of [-4.54,-2.76,-1.17,.55])p.box('arch',x,span+.29,-2.28,.72,.55,.87)
  }
  lowRail(p,2.59,.12,4)
}
function terrace(p,i,garden){
  const rise=garden?1.44:2.16
  p.box(garden?'lichenRock':'shale',0,rise/2-.1,-5.67,10.19,rise+.2,5.61)
  p.box('key',0,rise-.06,-3.03,10.33,.19,.42)
  const steps=garden?8:12
  for(let j=0;j<steps;j++){
    const y=rise*(j+1)/steps
    p.box('arch',-3.52+j*.32,y/2,-1.47,.33,y,2.28)
    p.box('key',-3.69+j*.32,y-.06,-1.47,.12,.13,2.32)
  }
  const x=-3.36+steps*.32
  p.box('arch',x+.91,rise/2,-1.58,1.94,rise,2.73)
  lowRail(p,x+.96,-.18,1.97)
  p.rod('shaft',[-3.56,.93,-.31],[x,rise+.92,-.31],.057)
  for(const j of [0,steps/2])p.box('shaft',-3.52+j*.32,rise*j/steps+.47,-.31,.087,.98,.087)
  if(garden){
    tree(p,-3.64,-5.04,5.93,2,rise-.22)
    p.k.addModel('nature.shrub.hedge',{x:-1.91,y:rise-.11,z:-3.81,w:5.88,h:1.16,d:1.58,lod:1})
    p.k.addModel('nature.shrub.flowerBed',{x:3.1,y:-.11,z:-1.27,w:3.23,h:.9,d:1.55,lod:1})
    tree(p,2.44,-6.24,6.37,1,rise-.19)
  }else p.place(0,rise,0,()=>lodge(p,-.71,-4.34,6.4,3.77,3.97,'sootBrick','shed',i))
}
function works(p,i,role){
  const mill=role==='mill'||role==='press',market=role==='canvas'||role==='stable'
  lodge(p,-.86,-3.87,7.83,mill?4.47:3.48,4.64,mill?'sootBrick':'arch',mill?'sawtooth':market?'shed':'gable',i)
  const asset={mill:'cartRepair',press:'bookStall',canvas:'stallCanopy',stable:'cornerClutter',warehouse:'unloading',linen:'drying'}[role]
  if(p.fine)p.k.addModel('street.tradeSet.'+asset,{x:-1.98,y:0,z:-1.79,w:4.07,d:2.14,lod:1,lights:false})
  else{
    for(const [x,z,h] of [[-3.5,-1.95,.91],[-2.31,-1.96,1.57],[-1.18,-1.84,1.08]]){
      p.box('ink',x,h*.5,z,1.09,h,1.24)
      p.box('key',x,h-.18,z,1.14,.09,1.29)
    }
    p.box(market?'claret':'tileRoof',-2.18,2.68,-2.38,4.89,.17,3.33,.22)
    for(const x of [-4.42,.04])p.box('shaft',x,1.21,-.94,.11,2.42,.11)
  }
  if(mill){
    p.cyl('sootBrick',3.91,4.21,-4.51,.57,.99,8.45,8)
    for(const y of [3.6,7.12,8.4])p.cyl('pier',3.91,y,-4.51,.83,.83,.26,8)
  }else if(market){
    for(const x of [.3,4.48])p.box('ink',x,1.47,-1.1,.17,2.98,.17)
    p.box(role==='canvas'?'claret':'tileRoof',2.38,3.08,-2.18,4.81,.21,3.82,.24)
  }else lowRail(p,2.83,-.29,3.72,true)
}
function wings(p,role,i){
  const clinic=role==='ward'||role==='glass',bindery=role==='bindery'||role==='row'
  const w=bindery?4.62:clinic?6.26:5.44
  const roof={villa:'mansard',ward:'hip',bindery:'gable',row:'mansard',glass:'shed',clerk:'hip'}[role]
  lodge(p,w*.5-4.84,-2.2,w,role==='villa'?6.23:5.54,5.19,clinic?'arch':'sootBrick',roof,i)
  const span=9.63-w
  lodge(p,4.79-span*.5,-3.34,span,bindery?6.91:3.76,4.82,clinic?'woad':'shale',bindery?'hip':'gable',i+1)
  if(clinic){
    p.box('pane',-.92,3.15,-1.04,6.36,.12,2.48,.19)
    for(const x of [-4.02,-.82,2.18])p.box('shaft',x,1.5,-.13,.12,3.05,.11)
    p.box('shaft',-.92,2.96,.03,6.39,.14,.13)
  }else if(bindery&&p.fine){
    p.k.addModel('street.tradeSet.bookStall',{x:2.26,z:-1.42,w:3.07,d:1.8,lod:1,lights:false})
  }else tree(p,3.12,-1.27,4.13,3)
  lowRail(p,-2.57,.45,4.27,!clinic)
}

// 岩架的立面在 y=0 以下，独立屋组只含同一院落上部，不把河床装进遮挡盒。
export function skyline(p,role,i){
  switch(role){
    case 'wash':
      tree(p,-1.88,-4.04,8.34,4)
      tree(p,2.97,-5.76,6.17,3)
      for(const z of [-1,-2.61])p.box('key',1.93,.37,z,4.74,.83,.31)
      for(const x of [-.38,4.24])p.box('arch',x,.37,-1.81,.32,.83,1.61)
      p.box('tide',1.93,.64,-1.81,4.37,.11,1.28)
      lowRail(p,-3.18,-.15,3.91,true)
      return
    case 'orchard':case 'ridge':return copse(p,i,role==='ridge')
    case 'churchyard':case 'ruin':return chapel(p,role==='ruin')
    case 'chapel':
      lodge(p,-.69,-2.73,6.26,5.35,5.62,'shale','gable',i)
      p.k.addModel('arch.roseWindow.t2',{x:-.69,y:3.52,z:-2.51,w:1.71,h:1.71,d:.34,lod:1,lights:false})
      tree(p,3.82,-2.39,6.91,0)
      return
    case 'gate':case 'fort':case 'belfry':
      bastion(p,role,i)
      if(role==='gate'&&p.ctx.districtLayout.id.endsWith('.span1_judges')){
        // 一桥北门的值房后面立两株柏，朝桥一侧露出券口。
        // 屋上悬庭审钟，方木贴女儿墙，钟唇朝采光井。
        p.box('arch',2.63,3.78,-4.88,3.37,.51,3.1)
        for(const x of [1.43,3.83])for(const z of [-5.95,-3.81])
          p.box('ink',x,5.17,z,.27,2.62,.27)
        p.box('penny',2.63,6.31,-4.88,3.52,.19,3.27)
        p.place(2.63,7.14,-4.88,()=>p.cyl('tileRoof',0,0,0,.09,2.54,1.57,4),PI/4)
        p.rod('shaft',[2.63,6.34,-4.88],[2.63,5.71,-4.88],.102)
        p.cyl('penny',2.63,5.38,-4.88,.37,.64,.92,9)
        p.cyl('penny',2.63,4.89,-4.88,.62,.84,.28,9)
        p.ball('shaft',2.63,4.74,-4.88,.175,.24,.175)
        tree(p,-3.21,-7.53,8.47,3)
        tree(p,.27,-7.69,6.83,0)
        for(const x of [-4.81,.62]){
          p.box('pier',x,1.31,-1.69,.45,2.71,.46)
          p.box('penny',x,2.77,-1.69,.58,.23,.54)
          p.ball(p.phase.lit?'gas':'pane',x,3.19,-1.69,.27,.39,.27)
          p.cyl('shaft',x,3.64,-1.69,.056,.37,.23,7)
        }
      }
      return
    case 'court':case 'cafe':case 'balcony':return loggia(p,i,role)
    case 'garden':case 'terrace':return terrace(p,i,role==='garden')
    case 'mill':case 'press':case 'canvas':case 'linen':case 'stable':case 'warehouse':return works(p,i,role)
    default:return wings(p,role,i)
  }
}

// 来路沿线先看见对岸标识，转入街区后再看到对应的主楼。门槛对齐公共接岸，门洞朝向梯道。
const thresholds={
  clock_spire:['triumphArch',5.67,'dial'],span1_judges:['bastionGate',6.4,'crest'],
  span2_nobles:['triumphArch',4.59,'rose'],span3_whitecurtain:['tunnelPortal',4.83,'glass'],
  span4_blackstone:['bastionGate',6.32,'seal'],span5_bookstreet:['tunnelPortal',4.41,'awning'],
  gorge_gate:['bastionGate',5.92,'dial'],span6_anatomy:['triumphArch',5.56,'glass'],
  cliff_arcades:['tunnelPortal',5.88,'crest'],span7_lantern:['drawbridgeGate',4.76,'dial'],
  span8_market:['triumphArch',4.6,'awning'],span9_oldspan:['tunnelPortal',5.14,'rose'],
  arches_market:['drawbridgeGate',4.3,'awning'],red_velvet_under:['triumphArch',5.21,'seal'],
  riverside_low:['drawbridgeGate',4.98,'glass'],tenth_arch:['bastionGate',6.14,'crest']
}
export function destination(p,neighbor,i,bed,group){
  const {at,approach,width,id}=neighbor
  const yaw=Math.atan2(approach.x-at.x,approach.z-at.z)
  const place=(q,draw)=>q.place(at.x,at.y,at.z,draw,yaw)
  const [portal,rise,mark]=thresholds[id.split('.').at(-1)]??['tunnelPortal',4.84,'crest']
  const w=width+3.2,h=Math.max(.65,at.y-bed)
  // 高站背墙可能从迎面擦过下一层的玩家，不能并入常显的河床。
  const support=q=>place(q,()=>{
    q.box(stone[i%4],0,-h/2-.12,-6.21,w+.23,h,5.81)
    q.box('key',0,-.17,-6.21,w+.49,.25,5.89)
    if(h>3){
      q.place(0,-h*.54,-7.3,()=>q.cyl('strataRock',0,0,0,.54,1,h,7,0x83859c),.19,[w,1,6.75])
      for(const s of sides){
        const x=s*(w*.5-.53),drop=Math.min(8,h)
        q.box('damp',x,-drop*.52,-3.31,1.06,drop,1.53,-.14)
        q.box('key',x,-drop*.83,-2.85,1.42,.44,1.93)
      }
    }
  })
  group(p,'arrivalBase.'+neighbor.link,support,'lot',undefined,{bank:id})
  group(p,'arrival.'+neighbor.link,q=>place(q,()=>{
    if(q.fine)q.k.addModel('arch.shrineGate.'+portal+'.w4',{z:-4.17,w,h:rise,d:3.23,lod:1,lights:false})
    else{
      for(const s of sides)q.box('shale',s*(w/2-.58),rise/2,-5.68,1.16,rise,3.15)
      q.box('key',0,rise-.37,-5.68,w+.12,.88,3.39)
      q.box(portal==='bastionGate'?'shale':'tileRoof',0,rise+.22,-5.68,w+.34,.39,3.62)
    }
    for(const s of sides){
      const x=s*(width/2+.36)
      q.box('shale',x,.49,-2.46,.44,1.04,3.54)
      q.box('key',x,1.03,-2.46,.54,.18,3.55)
      q.box('shaft',x,1.56,-1.3,.12,1.18,.12)
      q.box(q.phase.lit?'gas':'pane',x,2.24,-1.3,.37,.51,.39)
      q.box('pier',x,2.59,-1.3,.46,.16,.48)
    }
    const lintel=rise*.82
    if(mark==='awning'||mark==='glass'){
      q.box(mark==='glass'?'pane':'claret',0,lintel,-3.68,w*.79,.13,1.62,.21)
      for(const s of sides)q.rod('shaft',[s*w*.35,lintel-.94,-4.26],[s*w*.35,lintel-.19,-2.92],.079)
    }else if(mark==='rose'||mark==='dial'){
      q.rod('shale',[0,lintel,-4.77],[0,lintel,-3.91],.83)
      q.ring('penny',0,lintel,-3.89,.69,.074)
      if(mark==='rose')for(let a=0;a<PI;a+=PI/4)q.box('key',0,lintel,-3.87,1.37,.113,.12,0,0,a)
      else{
        q.box('key',0,lintel+.29,-3.87,.089,.63,.14)
        q.box('penny',.21,lintel,-3.85,.49,.12,.11)
      }
    }else for(const s of sides){
      const x=s*(w/2-.68)
      q.box(mark==='seal'?'claret':'shale',x,lintel-1.21,-4.01,.79,2.56,.17)
      q.box('penny',x,lintel-.82,-3.89,.42,.41,.11,0,0,PI/4)
    }
  }),'lot',undefined,{bank:id})
}
