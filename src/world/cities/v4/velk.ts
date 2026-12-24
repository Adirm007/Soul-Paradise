// 日井。平面点按 x,z 书写，标高均为各自 datum 的相对值。没有随机槽位。
// 雪脊、井壁、门龛和桥台是一套测点，城市导览和区内可行走空间使用同一份折线。
import type { CityLayoutV4, Connection, DistrictLayout, EdgeTreatment, Ring, Surface, V3 } from '../../space3d/types.ts'
import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import { cityOverview } from '../../space3d/projection.ts'

type XY = [number, number]
type Shelf = { d: DistrictLayout; s: Surface; y: number }
type Mark = [Shelf, number, number]
const districts: CityLayoutV4['districts'] = {}
const roads: Connection[] = []
const ring = (points: XY[]): Ring => points.map(([x,z]) => ({x,z}))
const rad = (degrees: number) => degrees*Math.PI/180
const ice = 'velkIceBrick', grating = 'velkFloorGrate', planks = 'boardwalk', pavement = 'laneVelk'

function district(slug: string, x: number, z: number, y: number, bands: number[]): DistrictLayout {
  const id = 'velk.d.'+slug
  return districts[id] = {
    id, origin:{x,y,z}, bands, surfaces:[], connections:[], lots:[], backdrop:[], framing:[],
    spawn:{at:{x:0,y:0,z:0},surface:'',facing:0}, views:[], gates:[]
  }
}

// 沿裸露的凿岩边向下包到最底一层以下。沿街缺口、梯口与车站不加护栏。
function bed(d: DistrictLayout, name: string, y: number, kind: Surface['kind'], material: string,
             outline: XY[], open: number[] = [], rails: number[] = [], drops: Record<number,number> = {}): Shelf {
  const deck = ['bridge_deck','boardwalk','catwalk','roof_walk'].includes(kind)
  const edge = outline.map((_,i): EdgeTreatment => {
    if (open.includes(i)) return {kind:'open'}
    if (rails.includes(i) || deck) return {kind:'rail',style:'street.fenceRail.ironRail.l2'}
    const drop = drops[i] ?? y-Math.min(...d.bands)+2.1
    return {kind:'retain',drop,style:drop<=2.4?'arch.retainWallRegional.velk.h24':'arch.retainWallRegional.velk.h48'}
  })
  const s: Surface = {id:d.id+'.s.'+name,kind,material,outline:ring(outline),holes:[],edge,
    layer:[...d.bands].sort((a,b)=>a-b).indexOf(y),elevation:{kind:'flat',y}}
  d.surfaces.push(s)
  return {d,s,y}
}
function mark([b,x,z]: Mark, world=false) {
  const o=b.d.origin
  return {surface:b.s.id,at:world?{x:x+o.x,y:b.y+o.y,z:z+o.z}:{x,y:b.y,z}}
}
function vista(p: Mark, target: XY, note: string, frame: Mark, yaw: number) {
  const d=p[0].d, start=mark(p), {at}=start
  const angle=Math.atan2(at.x-target[0],at.z-target[1])
  d.spawn={...start,facing:Math.atan2(target[0]-at.x,target[1]-at.z)}
  d.views.push({id:d.id+'.view.arrival',at,angle,note})
  // 只从视轴同侧的实屋檐垂冰。留出半幅街景，短桥和独立台地没有合适屋檐时也不悬空架梁。
  const edge=mark(frame).at
  const across=(q:XY)=>(q[0]-at.x)*Math.cos(angle)-(q[1]-at.z)*Math.sin(angle)
  const sign=Math.sign(across([edge.x,edge.z]))
  const eaves=d.lots.filter(l=>!l.service).flatMap(l=>l.footprint.map(q=>({...q,y:l.base.y+l.stories*3.32})))
    .filter(q=>sign*across([q.x,q.z])>9 && Math.hypot(q.x-at.x,q.z-at.z)>10)
  const distance=(q:V3)=>Math.hypot(q.x-edge.x,q.z-edge.z)
  const tie=eaves.sort((a,b)=>distance(a)-distance(b))[0]
  if(tie)d.framing.push({kind:'ice',asset:'nature.foregroundFrame.icicles',yaw:rad(yaw),at:tie})
}
function fixture(d: DistrictLayout, at: V3, asset: string, deg: number, kind: string) {
  const tag=asset.endsWith('minerLamp')?'mine':asset.endsWith('boundaryPost')?'gate':''
  const lamp=tag?{lightId:'mdl.'+d.id+'.'+tag+'.'+d.framing.length}:{}
  d.framing.push({kind,asset,at,yaw:rad(deg),...lamp})
}
function frame(p: Mark, asset: string, deg: number, kind='landmark') {
  fixture(p[0].d,mark(p).at,asset,deg,kind)
}
// 顺时针测绘雪斗。第三项为自此点出发的崖肩标高。按矿道净宽降下穿越处的雪脊。
const rims=new Map<DistrictLayout,[number,number,number][]>()
function wall(d: DistrictLayout, points: [number,number,number][]) {
  rims.set(d,points)
}
function closeRim(d: DistrictLayout, points: [number,number,number][]) {
  const joints=roads.filter(r=>[r.from,r.to].some(end=>d.surfaces.some(s=>s.id===end.surface)))
  const path=joints.flatMap(c=>c.centerline.slice(1).map((b,i)=>({a:c.centerline[i]!,b,r:c.width/2})))
  for(const [i,[x,z,h]] of points.entries()){
    // 保留实测转角。按坡向在长岩架间插短断层，低鞍接下一处崖顶。
    const [u,v,next]=points[(i+1)%points.length]!,length=Math.hypot(x-u,z-v)
    const n=Math.max(1,Math.round(length/8.3))
    const phase=x*.31-z*.57+d.origin.y*.29
    const split=(j:number)=>j===0?0:j===n?1:(j+.18*Math.sin(phase+2.36*j))/n
    const at=(t:number)=>({x:x+(u-x)*t,z:z+(v-z)*t})
    for(let j=0;j<n;j++){
      const lo=split(j),hi=split(j+1),mid=(lo+hi)/2
      const shoulder=Math.sin(phase+mid*4.7)
      let height=Math.min(h,h+(next-h)*mid*.68)+shoulder*.68-.33
      // 变宽后的岩肩连两端一起验限高，出井桥、索道和回头坡下留净空。
      for(const p of [at(lo),at(mid),at(hi)]) {
        height=Math.min(height,d.spawn.at.y+.34*Math.hypot(p.x-d.spawn.at.x,p.z-d.spawn.at.z)-3.3)
        for(const {a,b,r} of path){
          const dx=b.x-a.x,dz=b.z-a.z,px=p.x+d.origin.x-a.x,pz=p.z+d.origin.z-a.z
          const t=Math.max(0,Math.min(1,(dx*px+dz*pz)/(dx*dx+dz*dz||1)))
          if(Math.hypot(px-dx*t,pz-dz*t)<r+6.8)height=Math.min(height,a.y+(b.y-a.y)*t-d.origin.y-1.6)
        }
      }
      const style=shoulder<-.42?'blackwellShale':shoulder>.58?'snowSlush':'glacier'
      d.backdrop.push({kind:'cliff',ring:[at(lo),at(hi)],height,style})
    }
  }
}
function gate(id: number, p: Mark, facing: number) {
  p[0].d.gates.push({...mark(p),gateId:'velk.gate.'+id,facing:rad(facing)})
}

// 正面为第 2 条边，局部原点为门槛，门窗与基座都由同一条边定位。
const bays = {r:'velkRedTimber',p:'velkCopperPipe',i:'velkIceWindow',w:'velkWindDoor'}
function house(name: string, [b,x,z]: Mark, degrees: number, width: number, depth: number,
               stories: number, cover: string, order: string, cut=0) {
  const home=name.startsWith('p.'), filler=name.startsWith('+')
  const owner=filler?b.d.id+'.infill.'+name.slice(1):'velk.'+(home?'':'b.')+name
  const service=name==='sunbench_ring'||name==='iron_gallery_bridge'
  const hookId=filler?'':home?hookIdForProperty(owner):hookIdForBuilding(owner)
  const yaw=rad(degrees), a=Math.sin(yaw), c=Math.cos(yaw), h=width/2, y=b.y
  const local=(u:number,v:number)=>({x:x+u*c+v*a,z:z-u*a+v*c})
  const footprint=[local(-h+cut,-depth),local(h,-depth),local(h,0),local(-h,0)]
  if(cut)footprint.push(local(-h,-depth+cut))
  const threshold={x,y,z}, outside={...local(0,1.2),y}
  const panels=[...order].map(ch=>'arch.facadeBayRegional.'+bays[ch as keyof typeof bays]+'.w45')
  b.d.lots.push({owner,footprint,base:{y,plinth:service ? .12 : .48+Math.max(0,y)*.34},yaw,stories,
    roof:'arch.roofModule.'+cover+'.w'+(width<7.5?6:width<10.5?9:12),facade:{edge:2,bays:panels},hookId,
    ...filler?{}:service?{service,workface:[{at:threshold,front:outside}]}:
      {door:{threshold,outside,facing:yaw,surface:b.s.id,room:primaryRoomId(owner)}}})
}

// 弧阶按弧长分级。每跑到第 16 级以前预留实长平台。较长的引桥平接两端台面。
function link(name: string, kind: Connection['kind'], a: Mark, b: Mark, width: number, bend=0, via: XY[] = []) {
  const d=a[0].d, other=b[0].d, road=d!==other
  const id=road?'velk.road.'+d.id+'~'+other.id:d.id+'.c.'+name
  const from=mark(a,road), to=mark(b,road), p=from.at, q=to.at
  const dx=q.x-p.x, dz=q.z-p.z, dy=q.y-p.y, chord=Math.hypot(dx,dz)
  const c: Connection={id,kind,from,to,width,clearance:2.25,centerline:[p,q]}
  if(via.length) {
    const path=[p,...ring(via),q], lengths=[0]
    let total=0
    for(let i=1;i<path.length;i++) {
      total+=Math.hypot(path[i]!.x-path[i-1]!.x,path[i]!.z-path[i-1]!.z)
      lengths.push(total)
    }
    c.centerline=[p,...ring(via).map((point,i)=>({...point,y:p.y+dy*lengths[i+1]!/total})),q]
  } else if(kind==='lift'||kind==='cable'||kind==='winch') {
    c.machine={kind:kind==='lift'?'cage':kind,stops:[p.y,q.y]}
    if(kind==='lift' && road) {
      // 先在下站出发垂直升井，再过水平接驳桥。
      c.centerline=[p,{...p,y:q.y},q]
    }
  } else if(kind!=='ladder') {
    const sweep=4*Math.atan(2*bend/chord)
    const length=bend?chord*sweep/(2*Math.sin(sweep/2)):chord
    function sample(distance: number, rise: number): V3 {
      const t=distance/length, phi=sweep*(t-.5)
      const u=bend ? .5+Math.sin(phi)/(2*Math.sin(sweep/2)):t
      const v=bend?(Math.cos(phi)-Math.cos(sweep/2))/(2*Math.sin(sweep/2)):0
      return {x:p.x+u*dx-v*dz,y:p.y+dy*rise,z:p.z+u*dz+v*dx}
    }
    if(kind==='ramp'||!dy||((kind==='bridge'||kind==='tunnel')&&Math.abs(dy)<=length/8)) {
      const n=Math.ceil(length/.45)
      c.centerline=[p,...Array.from({length:n-1},(_,i)=>sample(length*(i+1)/n,(i+1)/n)),q]
    } else {
      const count=Math.max(Math.ceil(Math.abs(dy)/.18),Math.round(Math.abs(dy)*6))
      const flights=Math.ceil(count/16), breaks=flights-1
      const tread=Math.min(.316,(length-breaks*1.22)/count)
      if(tread<.28) throw Error(id+' 梯段进深不足 '+length)
      const rest=length-count*tread, flat=breaks?Math.min(2.1,rest/breaks):0
      let at=(rest-flat*breaks)/2
      const anchors=[p], landings: NonNullable<Connection['landings']>=[]
      if(at>1e-6)anchors.push(sample(at,0))
      for(let i=1;i<=count;i++){
        at+=tread
        anchors.push(sample(at,i/count))
        if(i<count&&Math.floor(i*flights/count)>Math.floor((i-1)*flights/count)){
          const mid=sample(at+flat/2,i/count)
          landings.push({at:mid,size:{x:1.24,z:1.24}})
          anchors.push(mid,sample(at+=flat,i/count))
        }
      }
      if(length-at>1e-6)anchors.push(q)
      else anchors[anchors.length-1]=q
      c.centerline=anchors
      c.steps={anchors,riser:Math.abs(dy)/count,tread}
      if(landings.length)c.landings=landings
    }
  }
  if (road) roads.push(c)
  else d.connections.push(c)
}

// 01 井底。北半月为公交接驳，朝南的热池沿内弧凿通，池心挑空让蒸汽上升。
const floor=district('well_floor',0,0,0,[0,-1.2,1.2])
const crescent=bed(floor,'hearth',0,'plaza',pavement,[
  [-16,4],[-16,-3],[-12,-10],[-5,-14],[4,-14],[11,-11],[16,-5],[16,2],[12,7],[8,7],
  [8,0],[5,-4],[-5,-4],[-8,0],[-8,6],[-12,8]], [0,3,6,11])
const bowl=bed(floor,'bath',-1.2,'pit',grating,[[-5,-1.65],[5,-1.65],[7,1],[7,6],[4,9],[-3,9],[-7,6],[-7,1]],[0,4])
bowl.s.holes.push(ring([[-1.8,3],[-1,2],[1,2],[1.8,3],[1.8,4.4],[1,5.4],[-1,5.4],[-1.8,4.4]]))
const sun=bed(floor,'sun',1.2,'terrace',ice,[[-13,10.5],[-5,10.5],[-4,13.2],[5,13.2],[6,9.4],[13,9.4],[10,15],[4,18],[-5,18],[-12,15]],[0,2,5],[7])
link('warm_arc','arc',[bowl,0,-1.65],[crescent,0,-4],3.5,.26)
link('benches','straight',[bowl,1,9],[sun,1,13.2],2.8)
link('sunrise','straight',[crescent,10,7],[sun,10,9.4],2)
house('sunwell_tea_hall',[crescent,-8,-7.4],32,8.4,6.8,2,'hip','ri',1.5)
house('well_oil_booth',[crescent,8.6,-7.8],-38,5.6,5,1,'shed','p')
house('frost_notary_desk',[crescent,-11,2.8],106,5,4.4,1,'gable','w')
house('sunbench_ring',[sun,-2,15.1],180,6.1,1.4,1,'shed','r')
house('+brew',[crescent,11.4,4],-114,4,5.1,1,'gable','i')
vista([crescent,3.3,-6.4],[-.5,4],'北龛俯瞰暖池，背光红亭之间露出晒阳梯台与白炉烟柱',[crescent,6,-9],156)
frame([crescent,-5,-5],'street.streetLight.minerLamp',14)
wall(floor,[[-36,7,8],[-32,-19,9],[-14,-34,6],[12,-36,8],[31,-22,10],[37,11,7],[17,33,10],[-17,35,11],[-30,26,8]])

// 02 白炉。两把铁梯共用进料坑长边，阀廊的半圈螺旋梯从圆塔东缘升起。
const shaft=district('mainshaft',42,-6,0,[0,-4.5,4.5])
const apron=bed(shaft,'apron',0,'street',grating,[[-15,5],[-15,0],[-12,-7],[-4,-11],[4,-9],[4,4],[0,4],[-9,4],[-9,8],[-13,8]],[0,4,5,6,8],[],{7:4.5})
const coal=bed(shaft,'charge',-4.5,'pit','sootStreak',[[-9,4],[0,4],[2,9],[-1,13],[-8,13],[-9,10]],[0],[2])
const valve=bed(shaft,'valve',4.5,'terrace',grating,[[4,-13],[12,-13],[16,-9],[16,-4],[12,-2],[4,-2]],[0,4,5],[3])
link('ore','ladder',[coal,-7,4],[apron,-7,4],1.25)
link('return','ladder',[coal,-1.5,4],[apron,-1.5,4],1.1)
link('helix','spiral',[apron,4,4],[valve,4,-2],2.15,3)
link('hoist','lift',[apron,4,-6],[valve,4,-6],2.2)
house('central_furnace',[apron,-2.6,-4.4],2,10.2,9.8,3,'dome','ppi',2)
house('valve_foundry',[valve,12.3,-7],-85,6.8,5.1,2,'sawtooth','ip')
house('stoker_mess',[coal,-3.6,10],174,6.7,4.9,1,'hip','pr')
vista([apron,-11,2.8],[-1,-2],'铁梯上方斜望白炉火口，铜阀束把视线送到高处管廊',[apron,-13,-2],-55)
frame([apron,-9,-4.6],'street.streetLight.minerLamp',25)
wall(shaft,[[-31,-11,7],[-17,-31,10],[16,-34,9],[32,-21,7],[38,12,6],[15,27,4],[-13,32,7],[-29,17,6]])

// 03 弯曲的木栈道背贴西壁。牌室自排水沟侧进入，悬挑铺房单独接一条长坡。
const timber=district('lower_timber',-46,-10,6,[0,1.8,-1.8])
const walk=bed(timber,'timber',0,'lane',planks,[[-18,-2],[-15,-7],[-9,-9],[-2,-8],[3,-5],[9,-4],[14,-1],[14,2],[9,2],[4,0],[-3,-1],[-10,-2],[-14,2]], [1,6,8,10,12])
const plank=bed(timber,'jetty',1.8,'boardwalk','splitLog',[[-18,2],[-13,2],[-7,4],[0,5],[5,5],[4,10],[-8,10],[-16,7]],[0,2,3,7])
const den=bed(timber,'cellar',-1.8,'landing',ice,[[12,5],[17,5],[20,7],[19,11],[11,11],[9,8]],[0,5])
link('cantilever','straight',[walk,-10,-2],[plank,-11,2.667],2.5)
link('thaw','ramp',[walk,11.7,2],[plank,-7,4],1.6)
link('drain','straight',[den,14.35,5],[walk,13.15,2],1.7)
house('long_table',[walk,-6,-5.6],-9,9,5.5,2,'gable','rrp')
house('p.timber_bunk',[plank,-5,7.2],178,6.3,4.7,1,'shed','rw')
house('heat_ticket_den',[den,16.6,8],-108,6.5,5.2,1,'hip','wi',1)
house('+kiln',[walk,5,-3.1],-17,6,5.5,1,'gable','p')
house('+well',[walk,-15,-1],59,5,5,2,'shed','w')
vista([walk,8,0],[-6,-5.6],'沿长桌食堂的灯带回望挑栈和冰柱下的暗阶',[walk,10,-2],65)
frame([plank,2.8,7.6],'street.streetLight.minerLamp',-50)
wall(timber,[[-40,2,7],[-33,-16,8],[-12,-30,6],[9,-26,8],[35,-20,4],[39,8,2],[24,22,4],[-5,29,7],[-30,24,6]])

// 04 锯齿形炉街。两侧高低错开，南端二十余米的暖沟坡独立接入浴场。
const boiler=district('boiler_ward',46,40,7.5,[0,2.4,-2.4])
const saw=bed(boiler,'valves',0,'street',grating,[[-16,-6],[-8,-8],[-5,-4],[0,-4],[3,-1],[9,-1],[12,2],[20.5,2],[17,6],[3,6],[-6,2],[-11,2],[-16,-1]],[0,4,7,8,10])
const union=bed(boiler,'rally',2.4,'plaza',ice,[[0,-11],[8,-12],[14,-10],[14,-6],[10,-5.5],[2,-5.5],[0,-7]],[4])
const steam=bed(boiler,'baths',-2.4,'yard','wetCobble',[[-18,6.5],[-7,6.5],[-5,9],[-5,12],[-15,12],[-19,10]],[0,2])
link('picket','straight',[saw,6,-1],[union,6,-5.5],3.6)
link('scrub','arc',[steam,-9,6.5],[saw,-9,2],2,-.45)
link('hot_run','ramp',[steam,-5,10],[saw,16,6],2,4.95)
house('boiler_union',[union,7,-9.4],4,10,6.7,2,'sawtooth','rpr',1.8)
house('bell_niche',[saw,-2,-2.3],-30,4,3.6,1,'gable','i')
house('steam_sauna',[steam,-15,9],78,7.6,6,1,'hip','ip')
house('+smelter',[saw,12.2,3.2],-13,4.6,6,2,'shed','p')
vista([saw,-10,-2],[6,-8.6],'炉房锯齿之间先见工会旗，坡脚白汽流向东侧矿口',[saw,-13,-4],-65)
frame([union,2,-8],'street.signage.flag',-5)
frame([saw,4,5.8],'street.streetLight.minerLamp',178,'picket')
const steamRoad=boiler.connections.find(c=>c.id.endsWith('.hot_run'))!
const lampFoot=steamRoad.centerline[Math.floor(steamRoad.centerline.length/2)]!
fixture(boiler,{...lampFoot,z:lampFoot.z+.88},'street.streetLight.minerLamp',0,'heat')
wall(boiler,[[-37,19,6],[-39,-8,8],[-20,-22,7],[-5,-33,10],[24,-29,6],[32,-2,4],[26,23,5],[3,29,8]])

// 05 隧门把横向轨道夹在矿务所和低温院之间。冻库坡从西南侧绕到洞前。
const mine=district('mine_gate',88,64,9,[0,3,-3])
const track=bed(mine,'rails',0,'lane',grating,[[-13.8,-5.06],[-10,-6],[-7,-3],[4,-3],[8,-4],[12,-4],[12,4],[2,4],[-6,3],[-13,1],[-18.2,-1.94]],[2,5,6,7,10])
const mouth=bed(mine,'mouth',0,'landing','rivetSteel',[[16,-4],[20,-4],[20,4],[16,4]],[1,3],[0,2])
const permit=bed(mine,'office',3,'terrace',ice,[[-9,-14],[-2,-17],[6,-15],[8,-10],[3,-10],[-6,-10]],[4])
const cellar=bed(mine,'vault',-3,'pit','iceCrack',[[-14,10],[-5,10],[6,11],[5,16],[-13,16],[-16,13]],[0,1,2])
link('adit','tunnel',[track,12,0],[mouth,16,0],8)
link('stamp','straight',[track,-1,-3],[permit,-1,-10],2.65)
link('cache','dogleg',[cellar,-5,10],[track,-5,3.125],2,.6)
link('sledge','ramp',[cellar,5.6,13],[track,9,4],1.9,0,[[17,13],[19,12],[19.5,9],[18,7],[11,7],[9,6]])
gate(1,[mouth,19,0],90)
house('mine_office',[permit,1,-13.3],-12,8.4,5.8,2,'gable','wp')
house('hunters_cache',[cellar,-10,13.3],158,6.6,5,1,'shed','iw')
house('snow_armory',[track,-10.8,-4.3],18,6.4,6.2,1,'sawtooth','p')
vista([track,-8,0],[16,-.6],'越过狭长矿车道，洞顶亮雪衬出矿务所灯箱',[track,-12,-1],-90)
frame([track,-6,2.25],'street.streetLight.minerLamp',104,'switch')
frame([track,10,-3.5],'street.streetLight.minerLamp',-30)
wall(mine,[[-32,-9,6],[-22,-28,7],[4,-34,10],[28,-26,8],[36,-10,4],[34,13,8],[18,31,7],[-12,35,4],[-29,20,5]])

// 06 霜灯旅馆在配给台上方，入户岩室再高一级；西壁窄阶与东侧担架坡分流。
const middle=district('middle_ring',-54,-48,13.5,[0,1.8,3.6,-2.1])
const queue=bed(middle,'queue',0,'street',pavement,[[-21,-4],[-18,-7],[-14,-7],[-12,-2],[-3,-2],[4,-4],[11,-7],[20,-7],[20,-2],[13,-1],[6,3],[-5,4],[-12,5],[-18,2]],[1,3,7,10,12,13])
const inn=bed(middle,'inn',1.8,'terrace',ice,[[-12,-12],[-4,-14],[1,-11],[1,-5.5],[-12,-5.5]],[3,4])
const flats=bed(middle,'flat',3.6,'landing','splitLog',[[4.6,-13],[11,-15],[13,-11],[10,-9],[4.6,-8]],[4])
const clinic=bed(middle,'clinic',-2.1,'yard','snowSlush',[[-4,8],[7,7],[14,10],[14,14],[4,14],[-3,12]],[0,2,3])
link('porch','straight',[queue,-8,-2],[inn,-8,-5.5],2.7)
link('steps','dogleg',[inn,1,-10],[flats,4.6,-10],1.8,-.65)
link('aid','straight',[clinic,0,7.636],[queue,0,3.545],2.3)
link('litter','ramp',[clinic,14,12],[queue,17,-1.57],2,0,[[19,12],[21,9],[21,3],[17,1]])
house('frostlamp_inn',[inn,-4.6,-9.1],5,8.5,6,3,'mansard','rir',1.5)
house('ration_hall',[queue,-10,2.7],169,8.6,6.3,2,'gable','ip')
house('ice_clinic',[clinic,8,11.3],-179,7.9,5.5,1,'hip','ii')
house('heatpipe_press',[queue,10,-4.2],20,6,4.4,1,'shed','p')
house('p.ring_flat',[flats,9.3,-11.7],-66,5.2,5.5,2,'gable','rw')
house('+gate',[queue,-18,-2],85,4.3,5.2,2,'gable','w')
vista([queue,4,-1],[-6,-9],'拐过领票栏望见三层霜灯，窗下斜阶通向诊所退台',[queue,8,-1],40)
frame([queue,-14,-4],'street.streetLight.minerLamp',80)
frame([queue,7,1.8],'street.fenceRail.pipeRail.l4',28,'rail')
wall(middle,[[-43,-6,5],[-25,-27,9],[4,-35,10],[31,-24,8],[39,6,5],[24,24,5],[1,34,7],[-21,30,6],[-39,14,5]])

// 07 市廊是一段凹向坑心的环弧。内缘为肉铺下沉台，外弧断成两个商龛。
const market=district('ring_market',0,-62,15,[0,1.2,-1.2])
const arcade=bed(market,'arcade',0,'street',pavement,[[-21,0],[-17,-3],[-11,-5],[-5,-5],[4,-5],[9,-4],[15,-2],[20,2],[20,6],[15,6],[10,4],[6,2],[-6,2],[-14,6],[-20,6]],[0,3,7,8,11,13,14])
const canopy=bed(market,'smoke',1.2,'terrace','splitLog',[[-9,-12],[2,-13],[9,-10],[7,-7],[4,-7.35],[-6,-7.35],[-10,-9]],[0,4])
const hide=bed(market,'hide',-1.2,'landing',grating,[[-7,4.4],[6,4.4],[9,8],[6,11],[-5,11],[-9,8]],[0,3])
link('smoke','arc',[arcade,2,-5],[canopy,2,-7.35],2.15,.4)
link('hides','straight',[hide,-4,4.4],[arcade,-4,2],2)
link('salt','fan',[hide,4,4.4],[arcade,4,2],2.4,-.36)
house('smokehouse',[canopy,2.8,-10.2],-16,7.8,5.2,2,'gable','pr')
house('cloak_tailor',[arcade,-13,-1.3],32,6.9,6,2,'hip','ri')
house('dried_meat_stall',[hide,6,7.6],-80,4.5,4,1,'shed','p')
house('+cloth',[arcade,14,1.3],-24,6,5,2,'gable','rw')
house('+awning',[hide,-6,8],78,4,4.4,1,'shed','r')
vista([hide,0,9],[2,-9],'暖池上行至红篷下，穿过双梯望见熏肉坊高烟窗',[hide,-5,9],0)
frame([arcade,-8,-2.5],'street.streetLight.minerLamp',24)
frame([arcade,8,0],'street.streetLight.minerLamp',-20)
wall(market,[[-38,2,7],[-29,-21,9],[-10,-33,10],[14,-32,8],[33,-16,7],[37,9,5],[23,24,4],[6,29,4],[-10,30,6],[-30,23,5]])

// 08 岩台由南向西北连凿两跑；货笼从低台直接到学堂边门。
const school=district('workshop_ledges',-76,-74,21,[0,2.4,4.8])
const crane=bed(school,'crane',0,'yard',grating,[[-9,5],[2,5],[9,5],[15,2],[18,4],[18,9],[13,12],[-3,12],[-9,9]],[0,1,4,6,8])
const lens=bed(school,'lens',2.4,'terrace',ice,[[-6,-5],[3,-6],[8,-4],[8,.6],[-6,.6]],[3,4])
const classTop=bed(school,'school',4.8,'terrace','laneVelk',[[-20,-11],[-14,-15],[-7,-13],[-3,-10],[-10.5,-6],[-10.5,5],[-13,5],[-19,1]],[4,5])
link('grind','straight',[crane,4,5],[lens,4,.6],2.4)
link('training','straight',[lens,-6,-2],[classTop,-10.5,-2],2.7)
link('jib','lift',[crane,-9,5],[classTop,-10.5,5],1.6)
house('furnace_school',[classTop,-13,-7],49,9.3,7,2,'sawtooth','pir',2)
house('mirror_works',[lens,1,-3.6],-2,7.2,5.5,2,'hip','ii')
house('copper_pipe_depot',[crane,-1,10],177,7.8,5.8,1,'shed','pp')
house('+store',[crane,10.8,5.2],27,4.4,4.3,1,'gable','r')
vista([crane,9,9],[-9,4],'吊臂背后的三层凿岩台，镜片折光从中层橱窗投向学堂',[crane,13,10],64)
frame([crane,-7,8],'street.streetLight.minerLamp',58)
frame([classTop,-8,-12],'street.streetLight.minerLamp',37,'furnace')
wall(school,[[-37,4,9],[-34,-22,11],[-17,-32,8],[10,-29,8],[30,-16,6],[37,17,4],[16,32,5],[-14,26,7],[-26,20,8]])

// 09 斜弦桥。附廊低于主桥 1.5 m，只在侧面露出；上梁两座哨屋用一道窄桥互通。
const iron=district('iron_galleries',30,-40,22.5,[0,-1.5,3])
const west=bed(iron,'west',0,'terrace','rivetSteel',[[-32,-6],[-24,-6],[-21,-4],[-14,-4],[-14,0],[-20,0],[-26,4],[-32,1]],[2,3,5],[4,6])
const east=bed(iron,'east',0,'platform',grating,[[14,0],[20,0],[25,-3],[32,-3],[32,5],[25,7],[14,5]],[2,4,5,6],[0,1])
const low=bed(iron,'repair',-1.5,'catwalk','castIron',[[-20,0],[-14,0],[-12,1],[12,4.7],[14,5],[20,6.09],[20,8.7],[-17,3.3]],[0,4])
const sentry=bed(iron,'sentry',3,'catwalk',grating,[[-22,-11],[-10,-11],[-7,-8],[-7,-4],[-22,-4]],[2,3])
const lamp=bed(iron,'lamps',3,'bridge_deck',grating,[[7,-9],[17,-9],[20,-6],[20,0],[14,0],[7,-2]],[0,3,5])
link('chord','bridge',[west,-14,-2],[east,14,2],3.6)
link('repair','ladder',[low,-17,0],[west,-17,0],1.24)
link('finish','ladder',[low,17,5.545],[east,17,5.545],1.25)
link('watch','ladder',[west,-16,-4],[sentry,-16,-4],1.48)
link('lamp','ladder',[east,17,0],[lamp,17,0],1.48)
link('beam','bridge',[sentry,-7,-6],[lamp,7,-5],1.6)
house('trestle_watch',[sentry,-12,-8],4,6.7,4.1,1,'hip','w')
house('gallery_lantern_shop',[lamp,11,-5.6],12,6.4,5.3,1,'gable','ii')
house('steam_noodle_bar',[west,-26,-2.4],12,6.5,4.4,1,'shed','pr')
house('iron_gallery_bridge',[west,-23,.3],168,3.2,1.3,1,'shed','p')
vista([west,-18,-2],[12,2],'桁架斜杆分隔上下两道风灯，低悬检修廊尽头是白火教区',[west,-17,-3.5],-98)
frame([west,0,1.64],'street.streetLight.minerLamp',-82,'signal')
frame([west,-7,.61],'street.streetLight.minerLamp',-70,'wind')
frame([low,-3,4.85],'street.streetLight.minerLamp',88)
frame([low,7,6.47],'street.streetLight.minerLamp',-90)
frame([east,24,5],'street.streetLight.minerLamp',-88)
wall(iron,[[-49,6,7],[-46,-15,9],[-30,-27,6],[-8,-25,8],[9,-30,7],[34,-22,9],[47,-8,7],[50,12,5],[30,25,6],[4,26,8],[-17,21,5],[-36,23,6]])

// 10 红屋。正街在木廊和背坡交易所之间回折，门廊跨过支路。
const upper=district('upper_terraces',0,-92,27,[0,2.1,-2.1])
const red=bed(upper,'corner',0,'street',pavement,[[-18,0],[-13,-5],[-3,-5],[-3,-2],[6,-2],[12,-5],[20.6,-5],[18.4,1],[13,3],[6,3],[-3,5],[-10,6],[-18,4]],[1,3,6,8,10,12])
const veranda=bed(upper,'red',2.1,'boardwalk',planks,[[-4,-11],[8,-13],[13,-11],[13,-7.4],[5,-6],[0,-6],[-4,-7]],[4],[2])
const pelts=bed(upper,'skins',-2.1,'pit','snowSlush',[[-13,10],[-7,9.55],[1,9], [7,8],[10,12],[4,15],[-10,15]],[1,2,4])
link('gable','dogleg',[red,2.6,-2],[veranda,2.6,-6],2.5,.86)
link('hunting','arc',[pelts,-5,9.41],[red,-5,5.286],2.2,-.82)
house('p.terrace_house',[veranda,6.6,-9.4],13,8,6.3,2,'gable','rr')
house('ledge_bunkhouse',[red,-10,-1.7],27,8.8,6.7,3,'hip','iri',1.8)
house('fur_trapper_guild',[pelts,1,12.3],-171,8.7,5.9,2,'shed','pr')
house('+fur',[red,14,-1.4],-9,5.6,6,2,'gable','wr')
house('+sleigh',[pelts,-9.5,11.8],171,4.6,3.6,1,'gable','r')
vista([red,-2,2],[4,-9],'转角旅舍投影扫过木廊，猎皮架上方看见连排红漆山墙',[red,-6,4.5],-17)
frame([red,10,1],'street.streetLight.minerLamp',-70)
wall(upper,[[-38,-4,5],[-25,-24,7],[1,-34,8],[19,-30,6],[36,-10,4],[31,22,7],[12,35,6],[-19,30,4],[-31,17,5]])

// 11 白火教区。对角入堂，信众从烛池两侧绕往冰砌正殿。
const parish=district('parish_ice',56,-82,28.5,[0,3,1.5])
const nave=bed(parish,'walk',0,'plaza','snowSlush',[[-17,-6],[-13,-8],[-10,-5],[-10,5],[-4,9],[4,9],[11,4],[16,6],[16,11],[7,13],[2,16],[-7,16],[-14,11],[-17,4]],[4,7,10,13])
const votive=bed(parish,'candles',1.5,'plaza',ice,[[-7,-1],[-4,-4],[5,-4],[9,-1],[9,3],[4,6],[-4,6],[-7,3]],[1,5])
votive.s.holes=[ring([[-1.7,.6],[-.9,-.5],[1,-.5],[1.7,.6],[1.7,1.9],[.8,2.8],[-1,2.8],[-1.7,1.9]])]
const altar=bed(parish,'apse',3,'terrace','checkerMarble',[[-11,-11],[-9,-16],[4,-18],[10,-16],[14,-12],[14,-7],[4,-7],[-6,-7]],[3,4,5,6])
link('procession','fan',[nave,0,9],[votive,0,6],4.6)
link('altar','straight',[votive,0,-4],[altar,0,-7],4)
house('whitefire_parish',[altar,-1.4,-10.1],5,11,8.9,3,'gable','iii',1)
house('votive_chandlery',[nave,-12.5,3],82,5.4,5,1,'hip','w')
house('warm_reading_room',[altar,10.5,-11.7],-28,6.9,6.4,2,'mansard','ip')
house('+ossuary',[nave,11,9.8],-160,5.8,5,1,'gable','i')
vista([nave,-3.6,13],[1,-11],'离开铁廊，白烛环把扇阶中轴让给雪顶礼拜堂',[nave,-8,12],20)
frame([nave,-11,9],'street.streetLight.minerLamp',135)
wall(parish,[[-32,14,4],[-35,-11,6],[-20,-30,8],[3,-38,9],[25,-32,5],[34,-4,7],[30,22,3],[9,32,4],[-17,28,5]])

// 12 岩舌下的套房只朝深坑开窗，公证入口与高处调度厅在长阶两侧。
const committee=district('committee_ledge',92,-60,30,[0,1.8,-3])
const seal=bed(committee,'seal',0,'lane',pavement,[[-16,-10],[-9,-13],[2,-12],[8,-9],[11,-5],[10,0],[4,0],[-3,-3],[-11,-3],[-16,-6]],[1,5,7,9])
const dais=bed(committee,'bow',1.8,'terrace',ice,[[-15,4],[-12,.45],[-4,.45],[-1,5],[-3,11],[-9,14],[-16,12],[-19,8]],[1],[5,6])
const suite=bed(committee,'suite',-3,'pit',grating,[[2,9],[4,7],[11,7],[15,10],[14,13],[6,14]],[1])
link('dispatch','arc',[seal,-8,-3],[dais,-8,.45],2.8,-.42)
link('clerk','straight',[suite,7,7],[seal,7,0],1.95)
house('heat_committee',[dais,-10,6.7],-170,10.6,7.4,2,'hip','iii',2)
house('notary_cell',[seal,4,-6.8],-27,6.1,5.7,2,'gable','iw')
house('p.ledge_suite',[suite,10.8,10.6],-126,7,5.6,2,'mansard','ri')
house('+records',[seal,-10,-9.7],34,5,4,1,'hip','w')
vista([seal,3,-3],[-3,9],'公证处拐角透过迎风旗看到岩舌尖端的长窗与井下炉烟',[seal,7,-3],-133)
frame([dais,-16,9],'street.streetLight.minerLamp',-130)
wall(committee,[[-34,-4,4],[-24,-21,6],[2,-34,7],[27,-22,8],[33,-2,7],[30,24,4],[8,31,3],[-18,27,4],[-32,16,5]])

// 13 白崖站以折角双跑阶接上塔厅；货库独立出包，邮驿在低站西侧。
const station=district('cable_station',108,-102,36,[0,4.5,-1.5])
const post=bed(station,'post',0,'street','snowSlush',[[-18,-7],[-12,-7],[-8,-3],[0,-3],[2,1],[4,1],[4,6],[-1,8],[-6,8],[-14,4],[-18,0]],[0,4,5,7,10])
const head=bed(station,'tower',4.5,'platform',grating,[[2,-12],[12,-14],[19,-10],[19,-4],[14,-2],[8,-2],[2,-6]],[2,4,5])
const freight=bed(station,'cargo',-1.5,'yard','splitLog',[[6.8,3],[16,3],[18,6],[14,12],[9,12],[6.8,9]],[0,5])
link('transfer','dogleg',[post,4,2],[head,10.5,-2],2.6,2.35)
link('freight','straight',[freight,6.8,5.4],[post,4,5.4],2)
link('pallet','lift',[freight,14,3],[head,14,-2],1.9)
gate(2,[head,17,-7],86)
house('cable_station',[head,9,-9],-8,10.6,6.7,2,'sawtooth','prp')
house('post_relay',[post,-8,.4],-13,6.5,5.2,2,'gable','wr')
house('cable_freight_shed',[freight,12,8],-162,7.6,5.7,1,'shed','p')
house('+luggage',[post,-3,5.3],177,5,4.7,1,'hip','r')
// 邮驿前的街道留作抵达点。退到行李房门侧，回望时高出 4.5 米的塔台只压住画缘。
vista([post,-6.8,2.7],[12,-6],'塔阶旁双索切过白崖，进站吊篮依次掠过货库和邮驿',[post,-6,1],-76)
frame([post,-14,-4],'street.streetLight.minerLamp',-93)
frame([head,2.7,-6.8],'street.streetLight.minerLamp',36,'mail')
frame([freight,16.6,7.2],'street.streetLight.minerLamp',-65,'freight')
wall(station,[[-35,17,5],[-33,-18,8],[-15,-32,10],[14,-35,9],[32,-24,5],[39,6,4],[21,30,6],[-9,27,4]])

// 14 城外接驳。桥面从检票高台落到背风桩，再回升到维修木棚。
const rope=district('rope_platform',156,-110,36,[0,-2.4,1.2])
const dock=bed(rope,'dock',0,'platform',planks,[[-20,-2],[-15,-5],[-9,-4],[-8,2],[-11,6],[-20,6]],[2,5])
const dip=bed(rope,'sag',-2.4,'bridge_deck','splitLog',[[-2,-1],[3,-1],[3,3],[-2,3]],[1,3])
const shelter=bed(rope,'soup',1.2,'terrace','snowSlush',[[11,-5],[15,-7],[20,-4],[20,4],[17,9],[11,9],[11,4]],[6])
link('drop','bridge',[dock,-8.17,1],[dip,-2,1],2.7)
link('haul','bridge',[dip,3,1],[shelter,11,1],2.65)
house('rope_ticket_booth',[shelter,13,-2],18,5.1,4.5,1,'gable','w')
house('windbreak_soup',[shelter,15,6],-163,5.8,4.5,1,'shed','r')
house('pulley_smith',[dock,-13,0],-5,6.7,6,2,'sawtooth','pp')
vista([dock,-11,4.9],[15,1],'双索低垂入雾，桥尾迎风经幡后露出一盏汤棚小灯',[dock,-16,.5],-84)
frame([dip,1.8,2.9],'street.streetLight.minerLamp',-64)
wall(rope,[[-37,4,3],[-29,-16,5],[-7,-25,4],[22,-19,7],[36,-7,6],[34,16,4],[13,28,3],[-19,23,4]])

// 15 井沿。城界折线沿墙冠与外侧风口之间穿过；墙北的救援屋属于雪原侧。
const rim=district('well_rim',60,-118,37.5,[0,2.4,-1.2])
const steps=bed(rim,'last',0,'street','snowSlush',[[-22,3],[-18,1],[-10,1],[-9,-5],[-4,-6],[1,-5],[4,-1],[8,1],[14,1],[21,4],[21,8],[14,9],[5,6],[-8,7],[-20,9]],[4,6,9,11,12])
const patrol=bed(rim,'patrol',2.4,'terrace',ice,[[4,-10],[11,-11],[22,-8],[22,-5],[17,-3.4],[5,-3.4]],[4],[2])
const rescue=bed(rim,'rescue',-1.2,'yard','snowSlush',[[-20,-11],[-10,-13],[-2,-13],[1,-10],[0,-7.62],[-4,-8.55],[-12,-6],[-19,-6]],[1,4,5])
link('battlement','straight',[steps,10,1],[patrol,10,-3.4],2.6)
link('last','straight',[rescue,-2,-8.085],[steps,-2,-5.6],2.7)
link('wind','ramp',[rescue,-12,-6],[steps,-20,2],1.8,2)
gate(0,[rescue,-6,-12.8],180)
house('rim_lookout',[patrol,14,-6.2],-13,7,5,3,'hip','iw')
house('ridge_rescue_hut',[rescue,-14,-9.2],14,7.4,5.8,1,'gable','rw')
house('rim_lamp_depot',[steps,-13,4.9],164,7,5.3,1,'shed','ip')
house('+post',[steps,4,4],-166,4.6,5,2,'gable','r')
vista([patrol,8,-7.4],[-5,5],'墙垛之间俯瞰坑心，回望瞭望台下最后一级风雪石阶',[patrol,11,-8],131)
frame([steps,-17,3],'street.streetLight.minerLamp',25)
frame([patrol,19,-6],'street.streetLight.minerLamp',-100)
frame([steps,-7,6.6],'street.streetLight.boundaryPost',170,'patrol')
frame([steps,17,4],'street.streetLight.boundaryPost',-120,'rim')
wall(rim,[[-39,12,4],[-36,-11,6],[-19,-29,5],[9,-32,6],[28,-24,4],[37,2,3],[30,18,2],[8,25,3],[-24,26,5]])

// 城内 19 条接驳，保留四段货井及白崖索道。跨区折点直接使用大图坐标。
// 井心出发的运料坡先沿南壁绕出，再反向贴着木屋内弧进站。
link('gallery','bridge',[crescent,16,-2],[apron,-15,3],4.8)
link('spiral','ramp',[crescent,-16,-2],[walk,14,0],3.6,0,
  [[-21,-2],[-24,3],[-26,10],[-33,13],[-42,13],[-46,9],[-46,6],[-43,6],[-25,6],[-19,3],[-18,-6],[-23,-10]])
link('boilers','arc',[apron,-11,8],[saw,-13,-6.75],3.5,5)
link('colliery','bridge',[saw,18.75,4],[track,-16,-3.5],3.8)
link('lodging','dogleg',[walk,-13,-7.667],[queue,-16.6,2.7],2.7,-6.5)
link('day_lift','lift',[crescent,0,-14],[hide,0,11],2.6)
link('market','bridge',[queue,20,-4],[arcade,-20.5,3],3.5,1.3)
link('apprentice','arc',[flats,5.5,-13.28],[crane,18,8.2],2.1,2.6)
link('furnace_lift','lift',[valve,8,-13],[east,22,6.45],2.35)
// 市廊东端向井口悬挑四跑，每跑十二踏。上两跑从三米高的铁哨台下折回西桥头。
function marketStair() {
  const from=mark([arcade,18.5,6],true),to=mark([west,-19,-4],true)
  const riser=(to.at.y-from.at.y)/48,tread=.31
  const anchors=[from.at],landings: NonNullable<Connection['landings']>=[]
  function flight(dx:number,dz:number) {
    const p=anchors.at(-1)!
    for(let i=1;i<=12;i++)anchors.push({x:p.x+dx*i*tread,z:p.z+dz*i*tread,y:p.y+i*riser})
  }
  function turn(...corners:XY[]) {
    for(const [x,z] of corners) {
      const at={x,z,y:anchors.at(-1)!.y}
      landings.push({at,size:{x:1.4,z:1.4}})
      anchors.push(at)
    }
  }
  flight(0,1)
  turn([18.5,-51],[17,-51])
  flight(-1,0)
  turn([11.85,-51],[11.85,-48],[13.28,-48])
  flight(1,0)
  turn([18.42,-48],[18.42,-45.1],[17,-45.1])
  flight(-1,0)
  turn([11,-45.1])
  anchors.push(to.at)
  roads.push({id:'velk.road.'+market.id+'~'+iron.id,kind:'switchback',from,to,
    width:2.2,clearance:2.25,centerline:anchors,steps:{anchors,riser,tread},landings,under:[sentry.s.id]})
}
marketStair()
link('upper_lift','lift',[arcade,-19.6,-1.05],[red,-15.8,4.55],2.3)
link('class','arc',[crane,16,2.667],[red,-18,2],3.6,-6)
link('parish','fan',[east,31,-3],[nave,-2,16],3.5,2.4)
link('processional','bridge',[red,19.5,-2],[nave,-17,-4.85],3.8)
link('dispatch','tunnel',[nave,16,8],[seal,-16,-8],3)
link('cliff_lift','lift',[seal,-3,-12.45],[post,-12,5],2.6)
link('white_cliff','cable',[head,19,-7],[dock,-20,2],2.4)
link('snowroad','ramp',[nave,-14,-7.5],[steps,-21,6],3.2,0,
  [[41,-94],[37,-97],[31,-97],[28,-107],[22,-114],[18,-124],[23,-134],[31,-135],[34,-128],[29,-117],[34,-112]])
link('wall','bridge',[post,-18,-4],[steps,21,6],2.7,2.7)

// 台面只扣除落地的柜体、炉座、车厢和作业架。挑檐、吊臂、上方跨管下仍可通行。
// 这些矩形在渲染端补同尺寸的基座。保留井口、祭台的原多边形孔。
function plinth(shelf:Shelf,...feet:[number,number,number,number][]){
  for(const [x,z,w,d] of feet){
    shelf.s.holes.push(ring([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]))
  }
}
plinth(crescent,[-2.99,-11.92,2.05,.79],[4.55,-11.23,2.05,.79],[10.54,.78,1.64,.71])
plinth(apron,[-10.77,-2.21,2.83,1.17],[-4.38,3.3,1.05,.83],[-5.65,3.18,.81,.81])
plinth(coal,[-8.28,5.96,1.14,2])
plinth(walk,[4.6,-2.28,3.92,1.24])
plinth(plank,[-9.8,8.49,1.96,.72])
plinth(saw,[-13.95,-4.18,.81,1.13],[-5.77,1.34,2.88,1.09],[-8.69,-6.1,3.01,1.28])
plinth(steam,[-7.97,10.91,2.83,1.09])
plinth(track,[-1.79,2.41,3.71,.83],[-4.94,-2.27,3.14,.91])
plinth(track,[-11.72,-1.51,.79,1.96])
plinth(cellar,[-.59,14.88,2.89,1.09])
plinth(queue,[4.55,2.31,3.45,.82])
plinth(clinic,[.16,11.81,2.03,.81])
plinth(inn,[-1.26,-6.29,1.35,.86])
plinth(arcade,[-8.15,-4.09,2.93,1],[5.9,-3.32,2.93,1],[-16.32,4.75,2.93,1],[-4.35,-2.74,2.05,.81])
plinth(hide,[-1.34,6.34,2.81,1.32],[4.58,10.14,1.66,.81])
plinth(crane,[7.39,6.13,2.48,.92],[6.19,10.94,1.29,.88])
plinth(crane,[12.21,10.84,2.36,.96])
plinth(classTop,[-16.93,.29,.82,1.95])
plinth(sentry,[-17.91,-5.24,2.41,.85],[-20.43,-9.59,2.34,1.43])
plinth(sentry,[-14.05,-4.71,.96,1.12])
plinth(east,[27.32,-1.95,2.89,1.05])
plinth(red,[-.04,-1.4,2.22,.93],[-4.22,-2.42,2.2,.87],[-2.38,4.09,1.96,.92])
plinth(nave,[-4.63,9.77,3.11,1.09])
plinth(altar,[5.26,-9.25,2.06,.81])
plinth(seal,[-.92,-8.38,2.84,1.12],[-.83,-11.41,2.04,.81])
plinth(post,[-3.22,4.55,4.48,.91],[-6.78,4.63,2.45,.86],[-8.98,4.29,1.65,1.2],[-10.66,.44,2.27,1.14])
plinth(post,[-15.32,-1.41,1.78,2.92],[-12.87,-1.33,1.3,1.82])
plinth(head,[15.08,-4.31,2.36,1.11])
plinth(dock,[-14.54,5.05,2.08,.86],[-8.91,-.68,.5,.5],[-8.96,2.66,.42,.42])
plinth(patrol,[7.02,-4.33,2.99,.69])
plinth(patrol,[12.44,-5.22,1,2.03])

for(const [d,rimPoints] of rims)closeRim(d,rimPoints)

const layout: CityLayoutV4 = {
  cityId:'velk',layoutVersion:4,topology:'spiral-sinkhole+chord-bridge',districts,roads,
  civilization:ring([[-112,-96],[-35,-121],[13,-128],[37,-122],[53,-125],[63,-124],[66,-132],
    [82,-134],[125,-125],[132,-108],[126,-70],[105,-26],[80,3],[108,47],[106,67],[111,87],
    [79,92],[31,70],[-26,40],[-79,21],[-92,-43]]),
  overview:{outline:{},roads:[],labels:{}},legacy:{doors:{},anchors:{}}
}
layout.overview=cityOverview(layout)
export default layout
