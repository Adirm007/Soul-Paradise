// 宵见 · 从海湾到竹林。点对统一为 [东, 南]（米），各台面自带标高。
// 手排街廓、街角、门槛和落脚边，以下仅把测点转成空间契约，不依赖蓝图或随机数。
import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import { area, elevationAt, onSurface, planar, segmentEvery } from '../../space3d/polygon.ts'
import { cityOverview } from '../../space3d/projection.ts'
import type { CityLayoutV4, Connection, DistrictLayout, Lot, Ring, Surface, V3 } from '../../space3d/types.ts'

type Point = [number, number]
type Pin = [Surface, number, number]
const districts:Record<string,DistrictLayout> = {}
const roads:Connection[] = []
const xy = ([x,z]:Point) => ({x,z})
const ring = (points:Point[]):Ring => {
  const r=points.map(xy)
  return area(r)>0?r:r.reverse()
}
const at = ([s,x,z]:Pin):V3 => ({x,z,y:elevationAt(s,{x,z})})
const district = (s:Surface) => districts[s.id.split('.s.')[0]!]!
const line = (a:V3,b:V3,t:number):V3 => ({
  x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t
})
function ward(name:string,x:number,z:number,y:number,bands:number[]):DistrictLayout {
  const id='yoimi.d.'+name
  return districts[id]={id,origin:{x,z,y},bands,surfaces:[],connections:[],lots:[],gates:[],
    spawn:{at:{x:0,y:0,z:0},surface:'',facing:0},views:[],framing:[],backdrop:[]}
}
function slab(d:DistrictLayout,name:string,y:number,outline:Point[],kind:Surface['kind']='terrace',
              material='laneYoimi'):Surface {
  const s:Surface={id:d.id+'.s.'+name,outline:ring(outline),kind,material,holes:[],edge:[],
    layer:d.bands.slice().sort((a,b)=>a-b).indexOf(y),elevation:{kind:'flat',y}}
  d.surfaces.push(s)
  return s
}
// 石垣在岩床内收脚，木廊和吊笼停靠层不作邻地。墙体再下埋 0.3 m，
// 保证最低层下 1.8 m 的谷底到 2.1 m 的台脚之间也有实体。
function masonry(d:DistrictLayout) {
  const bed=Math.min(...d.bands)-2.52
  const earth=d.surfaces.filter(s=>!['bridge_deck','catwalk','boardwalk'].includes(s.kind))
  const boundaries=d.surfaces.flatMap(s=>[s.outline,...s.holes])
  for(const l of d.lots){
    if(l.footprint.some(p=>!(d.surfaces).some(s=>Math.abs(elevationAt(s,p)-l.base.y)<.4&&onSurface(s,p))))
      l.base.plinth=l.base.y-bed
  }
  for(const s of d.surfaces) {
    s.edge=s.outline.map((a,i)=>{
      if(!earth.includes(s))return {kind:'open'}
      const b=s.outline[(i+1)%s.outline.length]!,r=.001/planar(a,b)
      const outside=(p:Ring[number])=>({x:p.x+(b.z-a.z)*r,z:p.z+(a.x-b.x)*r})
      // 在每个台地交点分段查邻面。平接的廊口保留通行，廊下由台身和谷床收口。
      let drop=0,shore=false,stepped=false
      segmentEvery(a,b,boundaries,mid=>{
        const p=outside(mid)
        if(d.surfaces.some(n=>n!==s&&onSurface(n,p)&&Math.abs(elevationAt(n,mid)-elevationAt(s,mid))<.001))
          return true
        const adjacent=earth.filter(n=>n!==s&&onSurface(n,p))
        if(!adjacent.length)shore=true
        const below=Math.max(bed,...adjacent.map(n=>elevationAt(n,p)))
        if(adjacent.length&&below<elevationAt(s,p))stepped=true
        drop=Math.max(drop,elevationAt(s,p)-below)
        return true
      })
      if(drop<.001)return {kind:'open'}
      if(shore)drop=Math.max(elevationAt(s,a),elevationAt(s,b))-bed
      if(s.kind==='quay'&&shore)return {kind:'water',drop}
      // 同一边同时邻接低台与谷底时，由连续土坡收脚，不把固定高度墙段压进低台。
      if(shore&&stepped)return {kind:'skirt',style:'earth',drop}
      return {kind:'retain',style:drop<=2.4?'arch.retainWallRegional.yoimi.h24':'arch.retainWallRegional.yoimi.h48',drop}
    })
  }
}
const frontage={
  k:'arch.facadeBayRegional.yoimiKoshi.w45',n:'arch.facadeBayRegional.yoimiNoren.w45',
  b:'arch.facadeBayRegional.yoimiBrickWestern.w45',e:'arch.facadeBayRegional.yoimiEngawa.w45',
  j:'arch.overhangHouse.jettied.w6',c:'arch.overhangHouse.cantileverCliff.w9',
  t:'arch.cornerBuilding.turret.s9',r:'arch.rowhouseNarrow.s2.w4',u:'arch.rowhouseNarrow.s3.w5',
  g:'arch.backyardWorkshop.gateYard.s8',w:'arch.backyardWorkshop.shedYard.s8'
}
const openAir=new Set(['kitchen_shrine','torii_path','stone_buddha','rickshaw_stand'])
// x,z 是正面中点，门的偏位沿当地檐口量。无房间的结构点保留独立交互面。
function house(s:Surface,name:string,x:number,z:number,deg:number,w:number,depth:number,
               stories:number,bays:string,roof='irimoya',offset=0):Lot {
  const d=district(s),yaw=deg*Math.PI/180
  const fill=name.startsWith('#'),home=name.startsWith('p.')
  const owner=fill?d.id+'.infill.'+name.slice(1):'yoimi.'+(home?'':'b.')+name
  const hookId=fill?'mdl.'+owner:home?hookIdForProperty(owner):hookIdForBuilding(owner)
  const u=Math.cos(yaw),v=Math.sin(yaw)
  const corner=(a:number,b:number)=>({x:x+a*u+b*v,z:z-a*v+b*u})
  const y=elevationAt(s,corner(offset,0))
  const threshold={...corner(offset,0),y},outside={...corner(offset,1.15),y:elevationAt(s,corner(offset,1.15))}
  const lot:Lot={owner,hookId,base:{y,plinth:.42},yaw,stories,
    footprint:[corner(-w/2,-depth),corner(w/2,-depth),corner(w/2,0),corner(-w/2,0)],
    roof:'arch.roofModule.'+roof+'.w'+(w<7.5?6:w<10.5?9:12),
    facade:{edge:2,bays:[...bays].map(k=>frontage[k as keyof typeof frontage])}}
  if(openAir.has(name))lot.workface=[{at:threshold,front:outside}]
  else if(!fill)lot.door={threshold,outside,surface:s.id,room:primaryRoomId(owner),facing:yaw}
  d.lots.push(lot)
  return lot
}
function view(pin:Pin,target:Point,note:string,left:string,right:string) {
  const d=district(pin[0]),p=at(pin),angle=Math.atan2(p.x-target[0],p.z-target[1])
  d.spawn={at:p,surface:pin[0].id,facing:angle+Math.PI}
  d.views.push({id:d.id+'.v.approach',at:p,angle,note})
  // 近景与镜头互为局部坐标，按 E2 的 layer 2 排除拾取。
  for(const [side,key] of [[-1,left],[1,right]] as const) {
    const x=side*4.6,z=side<0?3.8:5.1
    d.framing.push({kind:key,yaw:angle,asset:'nature.foregroundFrame.'+key,at:{
      x:p.x+x*Math.cos(angle)+z*Math.sin(angle),z:p.z-x*Math.sin(angle)+z*Math.cos(angle),
      y:p.y+(key==='reedFront'||key==='rockLip'?-.28:4.8+side*.4)}})
  }
}
function frame(pin:Pin,key:string,yaw=0,lift=0){
  const p=at(pin)
  district(pin[0]).framing.push({kind:key,asset:'nature.foregroundFrame.'+key,yaw,at:{...p,y:p.y+lift}})
}
function horizon(d:DistrictLayout,kind:'skyline'|'water'|'cliff',height:number,...points:Point[]) {
  // 海蚀凹面、汤谷水蚀壁、参道岩肩和背街石坎各有不同断面。
  const profile=/harbor|pier|onsen/.test(d.id)?'concave':
    /torii|peak|buddha/.test(d.id)?(height>8?'convex':'ledge'):
    height>7?'straight':'ledge'
  const style='nature.cliffFace.'+profile+'.h'+(height<=6?6:12)
  d.backdrop.push({kind,height,ring:points.map(xy),style:kind==='cliff'?style:'yoimi'})
}
function gate(pin:Pin,i:number,facing:number) {
  district(pin[0]).gates.push({gateId:'yoimi.gate.'+i,at:at(pin),surface:pin[0].id,facing})
}

// 每段实测步深 0.28–0.34 m。曲线按等弧长取样，长段等分梯跑并留出转台。
function route(name:string,kind:Connection['kind'],start:Pin,end:Pin,width:number,bow=0,stops?:number[]) {
  const l=district(start[0]),r=district(end[0]),outer=l!==r
  function endpoint(pin:Pin) {
    const p=at(pin),o=district(pin[0]).origin
    return {surface:pin[0].id,at:outer?{x:p.x+o.x,y:p.y+o.y,z:p.z+o.z}:p}
  }
  const from=endpoint(start),to=endpoint(end),a=from.at,b=to.at
  const id=outer?'yoimi.road.'+l.id.slice(8)+'~'+r.id.slice(8):l.id+'.c.'+name
  const c:Connection={id,kind,from,to,width,clearance:2.45,centerline:[a,b]}
  const h=Math.abs(a.y-b.y),length=planar(a,b)
  if(stops)c.machine={kind:'cage',stops}
  if(kind==='rail')c.machine={kind:'rail',stops:[a.y,b.y],hookId:'mdl.yoimi.tram_line.car'}
  if(!stops){
    const arc=Array.from({length:81},(_,j)=>{
      const t=j/80,p=line(a,b,t),k=bow*4*t*(1-t)/length
      return {x:p.x+k*(b.z-a.z),y:p.y,z:p.z-k*(b.x-a.x)}
    })
    const runs=[0]
    for(let j=1;j<arc.length;j++)runs.push(runs[j-1]!+planar(arc[j-1]!,arc[j]!))
    const run=runs.at(-1)!
    const sample=(s:number,t:number)=>{
      const j=Math.max(1,runs.findIndex(v=>v>=Math.min(s,run)))
      const p=line(arc[j-1]!,arc[j]!, (s-runs[j-1]!)/(runs[j]!-runs[j-1]!))
      p.y=a.y+(b.y-a.y)*t
      return p
    }
    if(h>.01&&kind!=='ramp'&&kind!=='rail'&&kind!=='bridge'){
      const n=Math.max(Math.ceil(h/.18-1e-6),Math.min(Math.floor(h/.15+1e-6),Math.round(h/.165)))
      const flights=Math.ceil(n/16),tread=Math.min(.32,(run-(flights-1)*1.25)/n)
      const spare=Math.max(0,run-n*tread),landing=flights>1?spare/(flights-1):0
      const anchors=[a],landings:NonNullable<Connection['landings']>=[]
      let s=0
      function flat(distance:number,t:number) {
        const count=Math.ceil(distance/.45)
        for(let j=1;j<=count;j++) anchors.push(sample(s+distance*j/count,t))
        s+=distance
      }
      if(flights===1&&spare>.001)flat(spare/2,0)
      for(let j=1;j<=n;j++){
        s+=tread
        anchors.push(sample(s,j/n))
        if(j<n&&Math.floor(j*flights/n)>Math.floor((j-1)*flights/n)){
          landings.push({at:sample(s+landing/2,j/n),size:{x:1.24,z:1.24}})
          flat(landing,j/n)
        }
      }
      if(flights===1&&spare>.001)flat(spare/2,1)
      anchors[anchors.length-1]=b
      c.steps={riser:h/n,tread,anchors}
      if(landings.length)c.landings=landings
      c.centerline=anchors
    }else if(bow){
      const count=Math.ceil(run/.42)
      c.centerline=[a,...Array.from({length:count-1},(_,j)=>sample(run*(j+1)/count,(j+1)/count)),b]
    }
  }
  if(outer)roads.push(c)
  else l.connections.push(c)
  return c
}

// 潮汐线。港町的整排雨棚被邮路凿开，南侧落到装卸潮阶，北侧沿坡背转往车站。
const port=ward('harbor_town',10,96,0,[0,1.5,-1.5,3])
const quay=slab(port,'fish_lane',0,[[-24,-2],[-20,-6],[-8,-6],[-8,-3],[8,-3],[8,-6],[19,-6],[22,1],[18,6],[8,6],[8,4],[-4,4],[-4,7],[-16,7],[-24,4]],'quay','wetCobble')
const tide=slab(port,'tide',-1.5,[[-16,7],[-4,7],[8,7],[8,6],[18,6],[16,12],[6,14],[-8,14],[-16,11]],'quay','boardwalk')
const mail=slab(port,'mail',1.5,[[-12,-12],[-8,-12],[-8,-9],[0,-9],[0,-12],[14,-12],[19,-9],[19,-6],[8,-6],[-12,-6]],'terrace','granite')
const ridge=slab(port,'ridge',3,[[-20,-14],[-17,-17],[5,-17],[9,-14],[9,-12],[-12,-12],[-12,-9],[-20,-9]],'lane')
route('back_alley','straight',[mail,-4,-9],[ridge,-4,-12],1.8)
house(quay,'yokocho_izakaya',-13,.5,0,8,6,2,'knk','gable',1.2)
house(quay,'#nets',-19.8,-.45,5,4.2,3.3,2,'ke')
house(quay,'#rope',13,0,-4,7,5,2,'j')
house(quay,'#ice',19,1,-20,4,4,1,'w')
house(mail,'post_office',8,-7.55,0,8,4.3,2,'bb','hip',-1)
house(mail,'#sorting',15.4,-7,0,5.6,3.6,1,'r')
house(tide,'harbor_fishcake',6,10.5,180,5.5,3,1,'n','shed')
house(tide,'#smoke',-9,10,180,5,3.5,1,'n')
house(ridge,'#loft',-13,-13,0,6,3.7,2,'u')
house(ridge,'#ink',1,-13.8,0,6,3,2,'r')
route('post','straight',[quay,1,-3],[mail,1,-6],3.1)
route('low_water','quaystep',[quay,-1,4],[tide,-1,7],3.4)
route('back_cut','dogleg',[quay,-6,-3],[mail,-6,-6],2.1,.65)
view([quay,-7,3],[-10,-6],'横丁暖帘间望邮局石台，网架后露出上坂的黑瓦','eaveCorner','lanternFront')
horizon(port,'water',-2,[-64,-15],[64,-15],[64,64],[-64,64])
horizon(port,'skyline',8,[-7,-24],[14,-25],[25,-19])
horizon(port,'cliff',6,[29,-21],[34,-2],[29,12])
horizon(port,'cliff',5,[-38,37],[-22,45],[2,49],[20,46])

// 检票台向海伸出，外栈桥折向西南，潮风茶屋贴低水线。
const pier=ward('pier_ocean',-50,108,0,[0,-1.5,1.5])
const pierHead=slab(pier,'customs',1.5,[[-4,-15],[18,-15],[22,-11],[22,-5],[15,-3],[3,-3],[3,-6],[-4,-6]],'quay','granite')
const jetty=slab(pier,'ticket',0,[[-5,-3],[3,-3],[15,-3],[22,-6],[22,1],[17,3],[5,4],[-5,6]],'quay','boardwalk')
const prow=slab(pier,'bollards',0,[[-25,7],[-14,3],[-14,10],[-23,14],[-26,12]],'boardwalk','boardwalk')
const float=slab(pier,'tea_float',-1.5,[[0,9],[13,9],[16,13],[13,16],[-2,16],[-3,12]],'boardwalk','wood')
house(pierHead,'ocean_office',11.4,-8,0,8.6,6.8,2,'beb','hip')
house(pierHead,'pier_customs_shed',-.8,-10,90,6,3,1,'k','gable')
house(jetty,'#scales',12,1,180,5,2.3,1,'w')
house(float,'seaside_tea_booth',9,12,-90,5.5,4.5,1,'ne','hip')
route('gangway','bridge',[jetty,-5,2],[prow,-14,6],4.7,.48)
route('mooring','quaystep',[jetty,5,4],[float,5,9],2.4)
route('check','straight',[jetty,1,-3],[pierHead,1,-6],3.2)
gate([prow,-24,10],1,-1.2)
gate([prow,-18,10],2,-.4)
pier.framing.push({kind:'notice',at:{...at([pierHead,10,-14.85]),y:3.05},yaw:Math.PI,asset:'street.signage.ironPlaque'})
view([jetty,3,1],[-14,6],'斜栈桥压向汽船烟囱，下方是潮风茶铺的灯','hangingBranch','eaveCorner')
horizon(pier,'water',-2,[-66,-26],[58,-26],[58,66],[-66,66])
horizon(pier,'cliff',6,[32,-17],[22,-24],[14,-26])
horizon(pier,'skyline',7,[-8,-25],[-23,-21],[-32,-12])
horizon(pier,'cliff',4,[-49,19],[-40,32],[-15,45],[6,42])

// 洋馆沿斜坡分踞三处折角，坡底花园、半山铁廊和钟塔背巷围住斜坡内侧。
const west=ward('concession',-56,58,4.5,[0,2.4,4.8,-1.5,7])
const press=slab(west,'press',0,[[-22,-4],[-12,-4],[-12,11],[-22,11]],'street','yoimiRedBrick')
const council=slab(west,'balcony',2.4,[[12,-6],[21,-6],[23,4],[20,9],[12,9],[12,5]],'terrace','yoimiRedBrick')
const villa=slab(west,'rose',-1.5,[[-22,14],[-12,14],[-12,11],[6,11],[8,16],[5,19],[-17,19]],'yard','herringbone')
const clock=slab(west,'clock',4.8,[[-19,-16],[-10,-19],[17,-19],[21,-15],[21,-10.5],[-19,-10.5]],'plaza','granite')
const belvedere=slab(west,'bell_deck',7,[[-16,-6],[-12,-6],[-12,0],[-16,0]],'catwalk','castIron')
house(press,'slope_evening_press',-16,4,90,7.6,5.6,2,'bb','sawtooth')
house(council,'town_council',16,0,-90,8.5,5,3,'bbb','mansard',1)
house(villa,'p.concession_villa',-5,15,180,11,4,2,'beb','mansard',-1.6)
house(clock,'western_clockshop',11,-13,0,8.5,6,3,'bb','mansard')
house(clock,'#tin',3,-13,0,6,5.7,2,'t')
house(clock,'#arcade',-4,-13,0,6.5,5.4,2,'u')
house(clock,'#coach',-15,-13.4,0,5,3.2,1,'g')
route('gaslit','ramp',[press,-12,6],[council,12,1],4.8,1.6)
route('rose','straight',[press,-16,11],[villa,-16,14],2.4)
route('turret','dogleg',[council,14,-6],[clock,14,-10.5],2.6,.36)
route('chimes','straight',[clock,-14,-10.5],[belvedere,-14,-6],2)
route('iron','lift',[press,-12,0],[belvedere,-12,0],1.8,0,[0,7])
const halfway=west.connections[0]!.centerline[30]!
west.framing.push({kind:'gas',asset:'street.streetLight.gasLamp',at:{...halfway,z:halfway.z+2.21},yaw:.2})
view([press,-13.5,7],[12,-4],'从夕刊社看斜坡铁廊，铸铁栏上升到钟塔','lanternFront','hangingBranch')
horizon(west,'skyline',10,[29,-4],[28,-17],[19,-24])
horizon(west,'cliff',8,[-29,-5],[-26,-22],[-14,-26])
horizon(west,'skyline',6,[-25,12],[-20,24],[-9,26])

// 下沉候车庭开在回环轨内，坡口留给旅客，另一侧横穿到售票台。
const tram=ward('tram_terminus',0,58,6,[0,1.5,-1.5])
const loop=slab(tram,'loop',0,[[-21,-5],[-14,-9],[-4,-9],[-4,-6],[6,-6],[6,-9],[14,-9],[21,-3],[21,5],[13,10],[6,10],[6,1],[4,-3],[-5,-3],[-6,1],[-6,9.66667],[-16,8],[-21,4]],'street','wetCobble')
const shelter=slab(tram,'shelter',0,[[-6,1],[-4,5],[4,5],[6,1],[6,10],[-6,9.66667]],'platform','wetCobble')
const court=slab(tram,'wait',-1.5,[[-4,-3],[4,-3],[5,1],[3,2],[-3,2],[-5,1]],'pit','terrazzo')
const booth=slab(tram,'clock',1.5,[[-13,-16],[9,-16],[15,-13],[14,-9],[-14,-9]],'platform','yoimiRedBrick')
house(booth,'tram_ticket_house',-5.8,-11,0,7,4.8,2,'bb','hip')
const depot=house(loop,'tram_line',12,-5,-14,8,4,1,'be','flatTerrace')
depot.subHooks=[{hookId:'mdl.yoimi.tram_line.track',at:at([shelter,0,7.37]),yaw:0},
  {hookId:'mdl.yoimi.tram_line.car',at:at([loop,8.4,.4]),yaw:0}]
house(loop,'brick_bakery_yoimi',-13,0,90,7,6.4,2,'bn','gable')
house(loop,'#papers',-11.93,4.42,172,3.52,1.95,1,'w')
house(loop,'#kiosk',13,5,-158,5.8,3.2,1,'r')
house(booth,'#office',8,-11,0,6.6,4.8,2,'t')
route('clock','arc',[loop,1,-6],[booth,1,-9],3.4,.32)
route('court','fan',[shelter,0,5],[court,0,2],3.6,-.38)
house(loop,'#conductor',-13,-5.7,0,5.2,2.6,1,'r')
tram.framing.push({kind:'notice',at:at([booth,-9.96,-15]),yaw:Math.PI,asset:'street.signage.posterColumn'})
tram.framing.push({kind:'courtLamp',at:at([court,-4.35,.35]),yaw:1.55,asset:'street.streetLight.gasLamp'})
view([loop,-10,4],[1,-8],'从面包店外望过雨庭、车轨与总站报时钟','eaveCorner','hangingBranch')
horizon(tram,'skyline',8,[-26,-4],[-26,-13],[-18,-22],[-6,-23])
horizon(tram,'cliff',7,[6,-25],[22,-18],[27,-7])
horizon(tram,'skyline',6,[-7,20],[11,18],[22,13])

// 两次转折。面台与灶祠从相邻两面看得见，最后一跑另辟一条奉纳近道。
const noodle=ward('soba_alley',56,60,7.5,[0,2.4,4.8])
const sake=slab(noodle,'barrels',0,[[-18,4],[-8,4],[-8,1],[3,1],[3,9],[-4,13],[-16,13],[-18,10]],'lane','wetCobble')
const soba=slab(noodle,'noren',2.4,[[7.5,-6],[16,-6],[18,3],[14,10],[7.5,10]],'lane','laneYoimi')
const hearth=slab(noodle,'stove',4.8,[[-10,-14],[-4,-18],[10,-18],[13,-13],[12,-10.5],[4,-10.5],[4,-8],[-8,-8]],'yard','mossJoint')
house(sake,'sake_barrel_shop',-7,8,180,8.5,4.6,2,'kk','gable',-1.3)
house(sake,'#sacks',-14,8.5,180,4.3,4,1,'w')
house(sake,'#cedar',-4,3,0,4,2.5,2,'kn')
house(soba,'soba_shop',11.4,.5,-90,8.3,5.4,2,'knk','hip',1.6)
house(soba,'#miso',11,7.1,-90,3.8,4,1,'n')
house(hearth,'kitchen_shrine',1,-12,12,4,3.2,1,'e')
house(hearth,'#rice',-5,-11.6,0,5,3.9,1,'g')
house(hearth,'#broth',8,-13.5,0,5,4.4,2,'k')
route('steam','arc',[sake,3,5],[soba,7.5,5],2.7,.56)
route('offerings','dogleg',[soba,9.4,-6],[hearth,7,-10.5],2,.55)
route('pilgrim','arc',[sake,1,1],[hearth,1,-8],1.65,-1.7)
view([sake,0,6],[10,-1],'酒桶间右折，面铺暖帘旁仰见灶祠灯','lanternFront','eaveCorner')
horizon(noodle,'skyline',8,[20,16],[25,5],[23,-16])
horizon(noodle,'cliff',7,[-24,-5],[-20,-18],[-7,-24])
horizon(noodle,'skyline',6,[-22,17],[-4,21],[12,19])

// 纸灯坂。茶寮东出、工房西折、车夫向东、町屋回西。沿西崖为高架看灯廊。
// 车夫台到町屋的末折与 8 米停靠层共用一条坡廊，16 米顶站专作观海，不把门设在机具专用层。
const hill=ward('lantern_slope',0,12,9,[0,3,6,8,16])
const tea=slab(hill,'tea',0,[[-18,13],[-3,13],[-3,17],[7,17],[7,22],[-13,22],[-18,20]],'lane')
const atelier=slab(hill,'drying',3,[[3,5],[18,5],[18,14],[3,14]],'terrace','boardwalk')
const stand=slab(hill,'rickshaw',6,[[-15,-7],[-2,-7],[-2,3],[-15,3]],'landing','granite')
// 廊口 z=-11 至 -14 与上段平接，两侧的裸边各自落墙。
const eaves=slab(hill,'upper',8,[[3,-20],[15,-20],[19,-14],[19,-7],[3,-7],[3,-11],[3,-14]],'terrace','laneYoimi')
const traverse=slab(hill,'gallery',8,[[3,-14],[3,-11],[-16,-11],[-16,-6],[-18,-6],[-18,0],[-16,0],[-16,17],[-21,17],[-21,-14]],'catwalk','boardwalk')
const top=slab(hill,'watch',16,[[-21,12],[-13,12],[-13,17],[-21,17]],'catwalk','wood')
// 吊笼中站的脚线在 z=17。廊台顺坡以 1:30 升至町屋门槛 +9，横向接上末折。
traverse.elevation=eaves.elevation={kind:'plane',y0:8+17/30,gx:0,gz:-1/30}
house(tea,'tea_house',-11,17,90,7.5,6,2,'en','hip')
house(tea,'#bean',2,20,180,6,2,1,'kn')
house(atelier,'lantern_atelier',9,9,-90,7.8,7.5,2,'nke','flatTerrace',-.8)
house(stand,'rickshaw_stand',-9,-3.1,90,5.5,4.5,1,'e','shed')
house(stand,'#stable',-8.5,1.6,90,2.8,5,1,'w')
house(eaves,'p.machiya',11,-13,0,8.4,6.5,2,'ken','irimoya',1.5)
house(eaves,'#fans',4.8,-14.5,0,3.15,3,1,'w','shed')
house(eaves,'#paper',16,-11,-90,5,3,2,'u')
route('east_fold','switchback',[tea,-3,15],[atelier,3,11],3.6,-.76)
route('west_fold','dogleg',[atelier,4.8,5],[stand,-2,1],3.15,.85)
route('last_fold','switchback',[stand,-3.8,-7],[eaves,3,-9],2.8,.62)
route('skyline','lift',[tea,-18,17],[top,-18,17],1.8,0,[0,8,16])
for(const z of [-8,3,12]) hill.framing.push({kind:'railLamp',at:at([traverse,z===3?-16.4:-20.7,z]),yaw:1.57,asset:'street.streetLight.lanternPole'})
for(const x of [-10,1]) hill.framing.push({kind:'railLamp',at:at([traverse,x,-13.74]),yaw:0,asset:'street.streetLight.lanternPole'})
frame([eaves,10,-20],'rockLip')
frame([atelier,17.5,12.8],'rockLip')
view([tea,-6,18],[4,3],'檐下抬头沿折坂追灯，工房竹架和车夫亭错层显露','lanternFront','lanternFront')
// 向东走长屋坡、向西走雨巷、南北两段轨道均留山口。东南角第二道崖托住晒台和茶街。
horizon(hill,'cliff',10,[-27,22],[-27,4])
horizon(hill,'cliff',12,[-26,-10],[-24,-23],[-12,-28],[-3,-29])
horizon(hill,'skyline',12,[10,-28],[23,-23],[28,-9])
horizon(hill,'cliff',6,[27,5],[25,17],[18,24],[6,28])
// 茶屋背面的排水巷在电车西侧折返。低坎前露出两间染坊的屋脊。
horizon(hill,'cliff',2.6,[-10,31],[-16,31],[-22,28])

// 四雨巷。低渠从茶寮的架空檐廊下穿行，井字雨链在四条小巷的折点汇水。
const rain=ward('rain_alleys',-50,6,15,[0,1.8,-1.8])
const parasol=slab(rain,'paper',0,[[-18,-8],[-8,-8],[-8,-4],[-5,-4],[-5,2],[-18,2]],'lane','wetCobble')
const repair=slab(rain,'mending',0,[[4,-1],[15,-1],[19,3],[19,8],[7,8],[7,13],[1,13],[1,7],[4,7]],'lane','wetCobble')
const well=slab(rain,'well',1.8,[[-1.5,-6],[4,-6],[4,-1],[.5,-1],[.5,3],[-1.5,3],[-1.5,-2]],'landing','granite')
const matcha=slab(rain,'tea',1.8,[[-10,-15],[9,-15],[12,-10],[10,-6],[4,-6],[-1.5,-6],[-5,-6],[-8,-6],[-10,-6]],'terrace','laneYoimi')
const arcade=slab(rain,'arcade',1.8,[[-5,-6],[-1.5,-6],[-1.5,-2],[-5,-2]],'bridge_deck','boardwalk')
const gutter=slab(rain,'runoff',-1.8,[[-5,-3],[-2,-3],[-2,5],[-6,9],[-13,9],[-13,5.5],[-5,5.5]],'lane','wetCobble')
gutter.ceiling=1.45
house(parasol,'umbrella_shop',-11,-2,0,8,5.7,2,'nk','gable',1.3)
house(parasol,'#thread',-16,-2,0,2,5,2,'e')
house(repair,'oilpaper_umbrella',10,3,-90,6.6,6,1,'ek','hip')
house(repair,'#paste',5.1,10,180,3.4,3,2,'j')
house(matcha,'rain_matcha_house',3.2,-9,0,7,5.7,2,'ee','irimoya',-1.2)
house(matcha,'#sweet',-7,-9,0,5,5,2,'j')
route('well','straight',[parasol,-5,0],[well,-1.5,0],1.8)
route('paper','arc',[repair,4,1],[well,.5,1],1.8,-.3)
route('gutter','straight',[parasol,-10,2],[gutter,-10,5.5],1.7)
route('tea_walk','dogleg',[gutter,-2.4,5.4],[repair,1,8],1.6,.32)
view([parasol,-8,.6],[1.5,-4],'伞铺檐下望雨井，架廊下的石渠斜穿茶寮','eaveCorner','hangingBranch')
horizon(rain,'skyline',7,[3,-21],[18,-18],[23,-9])
horizon(rain,'cliff',5,[19,15],[11,21],[4,29])
horizon(rain,'cliff',4,[-16,15],[-23,12])
horizon(rain,'skyline',6,[-25,-5],[-18,-18],[-10,-21])

// 花街。迹线沿石弓弯曲，外弦展开剧场正阶，里弦藏半地下赌坊。
const flower=ward('hanamachi',-100,0,15,[0,2.4,-1.2])
const silk=slab(flower,'silk',0,[[-19,1],[-12,-3],[-6,-4],[-6,0],[3,0],[3,-4],[9,-3],[18,3],[18,10],[12,9],[5,6],[0,5],[-8,6],[-14,10],[-19,9]],'street','wetCobble')
const stage=slab(flower,'red',2.4,[[-14,-12],[-9,-17],[5,-17],[13,-12],[10,-5],[3,-4.5],[-6,-4.5],[-13,-6]],'plaza','yoimiIshigaki')
const den=slab(flower,'cards',-1.2,[[-8,8.5],[1,8.5],[9,10],[9,15],[-5,17],[-9,14]],'pit','slate')
house(stage,'akamaku_theater',-1,-8,0,13,8.5,3,'knnk','irimoya')
house(stage,'#backstage',8.8,-8,-20,5,5,2,'j')
house(silk,'kimono_draper',-12,3,70,7,5.7,2,'ek','hip',-.9)
house(silk,'#silks',9,1,-32,6,3,2,'kn')
house(silk,'#fans',14,4,-34,5,3.5,2,'e')
house(den,'hanafuda_den',-2,11.5,175,8,4.7,1,'nn','gable')
house(den,'#dyer',5,12,170,4.6,3,1,'w')
route('fan','arc',[silk,-1.5,0],[stage,-1.5,-4.5],4.6,-.42)
route('curtain','arc',[silk,-4,5.5],[den,-4,8.5],1.9,.32)
house(stage,'#wardrobe',-9,-9,0,2.8,5.6,1,'w')
frame([stage,2,-17],'eaveCorner',Math.PI,4.61)
view([silk,6,3],[-2,-7],'绸缎铺的灯弧引向赤幕座，花札屋红帘沉入里巷','lanternFront','eaveCorner')
horizon(flower,'skyline',10,[-23,-16],[-10,-23],[11,-23],[22,-9])
horizon(flower,'cliff',5,[-26,-14],[-28,6],[-21,18])
horizon(flower,'skyline',7,[-9,24],[7,23],[23,15])

// 古玩市。下仓夹着坡街，高阁靠三角地的锐角立起。
const curio=ward('curio_market',-50,-40,15,[0,2.4,-1.8,4.2])
const weigh=slab(curio,'weigh',0,[[-16,6],[-8,-1.8],[-1,-1.8],[-1,2],[3,2],[3,10],[-4,13],[-16,10]],'street','herringbone')
const vault=slab(curio,'vault',-1.8,[[6.5,2],[16,2],[19,10],[10,14],[6.5,11]],'pit','wetCobble')
const market=slab(curio,'market',2.4,[[3.5,-7],[9,-7],[10,-10],[17,-7],[17,2],[6,2],[3.5,0]],'plaza','laneYoimi')
const incense=slab(curio,'loft',4.2,[[-10,-12],[-6,-16],[3,-16],[8,-13],[8,-10.5],[-10,-10.5]],'terrace','boardwalk')
house(weigh,'antique_appraiser',-7,4,65,7.5,5.2,2,'ek','gable')
house(weigh,'#chests',-8,9,180,5,2.3,1,'n')
house(vault,'curio_blackmarket',10,7,-90,8,6,2,'kk','shed')
house(market,'#fans',10,-5,-80,6,5,1,'kn')
house(market,'#prints',13,.2,0,5,2,1,'w')
house(incense,'incense_booth',-2,-12.5,0,7,3.2,1,'n','hip')
route('warehouse','straight',[weigh,3,6],[vault,6.5,6],2.5)
route('stairs','arc',[weigh,-1,-.65],[market,3.5,-1.5],2,.42)
route('loft','straight',[market,5.6,-7],[incense,5.6,-10.5],1.6)
route('incense','straight',[weigh,-4,-1.8],[incense,-4,-10.5],1.8)
view([weigh,-3,6],[7,-6],'低仓秤杆、验真柜与阁楼香烟排成斜三角','eaveCorner','lanternFront')
horizon(curio,'cliff',8,[-25,-7],[-15,-21],[4,-24],[17,-21])
horizon(curio,'skyline',6,[25,5],[22,15],[6,23])
horizon(curio,'skyline',5,[-12,20],[-22,13],[-27,1])

// 除厄师町。道场大阶和背阴车道分开，水锤作坊沿西沟退到石垣下。
const warding=ward('exorcist_ward',0,-46,22.5,[0,3,-2.4])
const paper=slab(warding,'paper',0,[[-8,3],[8,3],[19,3],[20,9],[9,15],[-7,15],[-10,10],[-8,8]],'street')
const dojo=slab(warding,'dojo',3,[[-12,-13],[-8,-17],[13,-17],[18,-11],[18,-5],[9,-4],[-12,-4]],'terrace','yoimiIshigaki')
const smith=slab(warding,'smith',-2.4,[[-21,-9],[-12.5,-9],[-12.5,8],[-19,8],[-22,0]],'yard','wetCobble')
house(paper,'talisman_stationer',12,7,-90,7,5,1,'nk','gable')
house(paper,'#ritual',6,10,180,6,4,2,'kn')
house(paper,'#ink',-5,11,180,5,3.5,1,'e')
house(dojo,'exorcist_dojo',1,-7,0,12,9,2,'eke')
house(dojo,'#armour',-8,-7,0,5,7,1,'g')
house(dojo,'#bows',13,-8,-10,6,6,1,'r')
house(smith,'bamboo_smith',-16,0,90,7.4,5.2,2,'kn','shed',1.4)
route('ceremony','straight',[paper,0,3],[dojo,0,-4],4.2)
route('mill','dogleg',[smith,-12.5,5],[paper,-8,5],2,-.38)
route('sparring','arc',[paper,10,3],[dojo,9,-4],2)
view([paper,-3,8],[2,-8],'竹钢水锤声自西沟传来，正阶上是道场破风','hangingBranch','eaveCorner')
horizon(warding,'cliff',10,[-29,-14],[-16,-24],[0,-26])
horizon(warding,'cliff',8,[16,-25],[23,-24],[29,-24])
horizon(warding,'skyline',6,[-27,1],[-23,14],[-9,20])

// 汤谷。三个独立水头与两次过溪，东岸月见、左岸杉汤与谷底离屋斜相望。
const valley=ward('onsen_valley',56,-48,22.5,[0,-3,-6,2.4])
const moon=slab(valley,'moon',0,[[3,-18],[13,-20],[20,-15],[20,-4],[16,-2],[3,-2]],'terrace','boardwalk')
const spring=slab(valley,'source',0,[[-19,-15],[-12,-18],[-3,-15],[-3,-6],[-14,-6],[-14,-9],[-19,-9]],'landing','mossJoint')
const cedar=slab(valley,'cedar',-3,[[-19,1],[-13,1],[-3,1],[-3,12],[-16,12],[-20,8]],'terrace','laneYoimi')
const steam=slab(valley,'steam',-3,[[3,5],[12,5],[19,1],[20,9],[14,12],[3,12]],'landing','wetCobble')
const annex=slab(valley,'annex',-6,[[-15,14],[3,14],[3,19],[12,19],[14,22],[4,23],[-11,21],[-15,18]],'yard','mossJoint')
const rim=slab(valley,'rim',2.4,[[-19,-4],[-14,-4],[-14,1],[-19,1]],'catwalk','cedarWood')
house(moon,'ryokan_moon',11,-8,-7,13,9.5,3,'eken','irimoya',-2)
house(cedar,'ryokan_cedar',-10,6,90,9,7.8,2,'en','gable')
house(annex,'p.onsen_annex',-4,16,180,9,4.3,1,'ee','hip')
house(steam,'#footbath',14,7,-65,5,4,1,'e')
house(spring,'#cistern',-7,-12,0,6,3.5,1,'en')
route('red_upper','bridge',[spring,-3,-8],[moon,3,-8],2.75)
route('cascade','straight',[moon,8,-2],[steam,8,5],2.2)
route('red_lower','bridge',[steam,3,8],[cedar,-3,8],2.35,.5)
route('left_bank','arc',[spring,-8,-6],[cedar,-8,1],2.2,-.65)
route('retreat','dogleg',[steam,8,12],[annex,8,19],1.9,.42)
route('pavilion','straight',[spring,-17,-9],[rim,-17,-4],1.7)
house(annex,'#firewood',-12.1,15,180,4,4,1,'w')
frame([annex,-1,21.5],'rockLip')
frame([moon,19,-11],'rockLip')
frame([cedar,-18,5],'rockLip')
view([spring,-11,-9],[6,1],'从泉眼两桥同框，隔着雾看杉汤与月见屋脊','hangingBranch','lanternFront')
horizon(valley,'cliff',8,[18,24],[27,10],[27,-9],[22,-22])
horizon(valley,'cliff',7,[-29,-22],[-12,-27],[8,-30],[22,-24])
horizon(valley,'skyline',3,[-26,0],[-27,13],[-21,22])
// 汤溪在月见屋后汇成源潭，过两级木堰，在离屋东边沿竹坞绕出。
// 水口为宵见自有轮廓，外围石垣、湿岸与河床从同一条水线取样。
horizon(valley,'water',-6.45,
  [-17,-16],[-14,-18.9],[-9.5,-19.6],[-6,-18.8],[-4.6,-20.1],[-2,-21.4],
  [1.7,-21.1],[4.2,-19.8],[8.3,-20.6],[13.5,-20.5],[16.1,-18],
  [18.1,-13],[17.4,-8.3],[18.7,-4.1],[16.2,.6],[18.6,4.9],[18.4,8.3],
  [16.1,10.7],[15.6,14.3],[12.1,16.3],[9.6,16],[6.9,17.9],[5.2,21.3],
  [3.8,23.6],[.7,24.8],[-2.1,24],[-4.6,21.1],[-8.8,20],[-12.8,18.4],
  [-13.9,15.2],[-12.1,12.1],[-16.4,9.4],[-18.3,5.6],[-17.8,2.7],[-14.2,.1],
  [-15.8,-3.7],[-14.4,-7.1],[-17.9,-10.2],[-18.1,-13.4])

// 连栋长屋用三个错位的 L 形地界缝合，洗衣廊向中巷挑出。
const row=ward('longhouse_hill',56,4,15,[0,2.4,4.8])
const sento=slab(row,'bath',0,[[-16,3],[1,3],[1,6],[11,6],[11,3],[19,3],[19,12],[13,16],[-13,16],[-19,11]],'street','wetCobble')
const laundry=slab(row,'lines',2.4,[[-20,-5],[-13,-5],[-13,-2],[-5,-2],[-5,-5],[16,-5],[18,1.5],[1,1.5],[1,3],[-20,3]],'lane','laneYoimi')
const nagaya=slab(row,'tile',4.8,[[-17,-12],[-11,-16],[13,-16],[19,-11],[19,-5],[-5,-5],[-5,-6.5],[-14,-6.5],[-17,-8]],'lane','boardwalk')
house(sento,'public_sento',-8,9,90,8.7,6.8,2,'ne','hip')
house(sento,'#soap',-3.6,11,180,6,4.8,1,'n')
house(sento,'#kindling',6.8,11,180,5.6,4.7,1,'r')
house(sento,'#dyepot',14,10,180,7,4,2,'j')
house(laundry,'slope_bath_stall',2,-1,0,6,4,1,'n','shed')
house(laundry,'#looms',8.5,-1,0,6.3,4,2,'ke')
house(laundry,'#hemp',14,-1,0,4,4,2,'r')
house(laundry,'#boards',-16,-.5,0,5,4,1,'w')
house(nagaya,'p.longhouse_room',-4,-10,0,6,5.4,2,'ke','gable',-.65)
house(nagaya,'#twins',2.5,-10.3,0,6.5,5.6,2,'r')
house(nagaya,'#sisters',9,-10,0,6,6,2,'u')
house(nagaya,'#watch',15,-9,0,5,4,2,'r')
route('wash','straight',[sento,7,6],[laundry,7,1.5],2.5)
route('linen','dogleg',[laundry,-9,-2],[nagaya,-9,-6.5],2.1,-.45)
house(sento,'#charcoal',-3,4.41,0,5,1.41,2,'ek')
frame([sento,-17.5,10],'rockLip')
view([sento,-5,8],[4.5,-3.8],'晾竿两侧为烟囱与汤桶铺，三层长屋瓦脊接向汤谷','eaveCorner','lanternFront')
horizon(row,'skyline',8,[25,-15],[28,4],[24,15],[13,21])
horizon(row,'cliff',8,[-3,-25],[14,-22],[23,-18])
horizon(row,'skyline',7,[-26,1],[-24,-12],[-18,-21])

// 古道。两段大石级各有一处歇脚台，末段把山门和缆笼上站分开。
const steps=ward('torii_steps',0,-95,22.5,[0,4.5,9,10.5,12])
const sill=slab(steps,'foot',0,[[-12,22],[6,22],[9,25],[6,28],[-8,28],[-12,26]],'landing','granite')
const amulet=slab(steps,'amulet',4.5,[[-4,7],[7,7],[11,9],[10,12],[-4,12]],'terrace','laneYoimi')
const sweet=slab(steps,'tea',9,[[-10,-10],[5,-10],[5,-3],[-9,-3],[-11,-7]],'landing','granite')
const sanmon=slab(steps,'gate',10.5,[[-5,-20],[10,-20],[11,-14],[6,-13],[-5,-13]],'plaza','yoimiIshigaki')
const cable=slab(steps,'pilgrim',12,[[-14,-18],[-11,-18],[-11,26],[-14,26]],'catwalk','boardwalk')
house(sill,'torii_path',-4,24,90,3.5,3,1,'e')
house(amulet,'torii_amulet_stall',4,9.6,-90,4.6,5.8,1,'n','hip')
house(sweet,'step_sweet_tea',-3.7,-6.5,90,6,5.5,1,'en','gable')
house(sanmon,'lantern_chandler_yoimi',4,-16.5,-90,6,5.9,1,'kn','hip')
route('first','straight',[sill,0,22],[amulet,0,12],3.6)
route('second','straight',[amulet,.6,7],[sweet,.6,-3],3.6)
route('third','straight',[sweet,0,-10],[sanmon,0,-13],3.6)
route('gate_turn','dogleg',[sanmon,-5,-16],[cable,-11,-16],1.8,.2)
route('pilgrims','lift',[sill,-12,26],[cable,-12,26],1.8,0,[0,12])
for(const z of [-9,2,13,21]) steps.framing.push({kind:'watchLamp',at:at([cable,-13.6,z]),yaw:1.57,asset:'street.stoneLantern'})
view([sill,1.3,26],[0,-13],'朱柱深处见甘酒棚，转台上方层层揭开山门','hangingBranch','lanternFront')
// 山门背坡沿参道分三级降至南口。中间让出进城石阶，隔巷另有瓦顶门房。
horizon(steps,'cliff',14,[-20,3],[-21,-18],[-13,-27],[-6,-28])
horizon(steps,'cliff',11,[7,-27],[18,-23],[19,-7])
horizon(steps,'cliff',6,[18,-7],[20,9],[16,22])
horizon(steps,'cliff',4,[-9,39],[-19,31],[-23,15],[-20,3])
horizon(steps,'skyline',5,[-14,43],[-1,46],[15,43],[21,32])

// 神域三进，西庭与东绘马所侧向开门，不在拜殿前占用仪轨中轴。
const peak=ward('grand_shrine_peak',0,-140,33,[0,2.4,4.8])
const walk=slab(peak,'purification',0,[[-10,4],[-4,4],[-4,8],[4,8],[4,4],[17,4],[17,12],[6,12],[5,16],[-6,16],[-10,12]],'street','granite')
const bell=slab(peak,'prayer',2.4,[[-19,-7],[-5,-7],[-5,-3],[5,-3],[5,-7],[20,-7],[20,2],[14,3.5],[-17,3.5]],'plaza','yoimiIshigaki')
const sun=slab(peak,'sun',4.8,[[-13,-15],[-7,-19],[10,-19],[15,-14],[15,-7.5],[-13,-7.5]],'terrace','granite')
house(sun,'grand_shrine',0,-10.8,0,15,8,2,'ekke')
house(bell,'priest_manor',-10,-2,90,9,8.8,2,'eke','hip')
house(walk,'shrine_treasury',9,8,-90,7,7.7,1,'kn','gable')
house(bell,'#dance',12,-1,0,7,5.7,1,'g')
route('purify','arc',[walk,0,8],[bell,0,3.5],4.8,.45)
route('sanctum','fan',[bell,0,-3],[sun,0,-7.5],5.5,.48)
house(sun,'#relics',11,-10,0,5.7,5,1,'g')
house(sun,'#store',-10,-10,0,4,4.6,1,'r')
frame([sun,0,-19],'rockLip')
frame([walk,-7,5],'rockLip')
frame([walk,16,11.6],'rockLip')
view([walk,-1.6,13],[1,-10],'穿过注连绳看拜殿铃，正脊上方留出晨光','eaveCorner','hangingBranch')
horizon(peak,'cliff',10,[-25,-17],[-14,-27],[11,-27],[24,-17])
horizon(peak,'cliff',7,[-9,23],[-22,16],[-28,0],[-26,-17])
horizon(peak,'skyline',6,[9,22],[22,17],[27,6])

// 界碑与山脊线相切。往东过石佛，灯火尽处是界外竹篱。
const border=ward('stone_buddha',52,-150,33,[0,1.8,-2.4])
const pass=slab(border,'pass',0,[[-19,1],[-11,-6],[0,-6],[0,3],[-4,5],[-9,5],[-9,9],[-19,9]],'lane','mossJoint')
const rock=slab(border,'votive',1.8,[[3.5,-8],[12,-11],[19,-6],[19,0],[12,3],[3.5,3]],'terrace','granite')
const moth=slab(border,'moth',-2.4,[[-8,9.5],[0,9.5],[6,6],[13,7],[11,14],[-4,15],[-9,13]],'yard','cedarWood')
house(pass,'ridge_lantern_post',-7,-.5,-4,7,5,1,'nk','hip')
house(rock,'stone_buddha',8,-5,8,3.4,3,1,'e')
house(rock,'bamboo_watch_hut',15,-3,14,5,4.5,1,'k','shed')
house(moth,'moth_hermitage',4,11,175,9,3.7,1,'ee','gable')
house(pass,'#chest',-14,5.5,180,5,3.5,1,'w')
route('border','fan',[pass,0,0],[rock,3.5,0],2.5,.35)
route('white_moths','straight',[pass,-6,5],[moth,-6,9.5],1.8)
gate([rock,18,-1.5],0,Math.PI/2)
view([pass,-8,2],[9,-4],'石佛越过灯笼屋露出肩头，竹林吞没东去山径','hangingBranch','canopyEdge')
horizon(border,'cliff',8,[27,7],[30,-7],[19,-17],[6,-21])
horizon(border,'cliff',5,[6,-21],[-10,-17],[-22,-13],[-30,-5])
horizon(border,'cliff',3,[-29,17],[-18,18],[-5,23],[15,22],[27,7])
horizon(border,'skyline',7,[-40,14],[-44,-4],[-37,-19])

// 世界道路两端仍按当地临街边给出，变换到世界系后再定坡与踏步。电车两程共用西侧线。
route('', 'ramp',[quay,-24,2.5],[jetty,22,-2],4,.7)
route('', 'ramp',[pierHead,4.6,-15],[villa,3.2,19],3.4,-1)
route('', 'ramp',[ridge,-4,-17],[loop,-16,8],3.5,-1.35)
route('', 'straight',[council,23,4],[loop,-21,2],3)
route('', 'ramp',[loop,21,1],[sake,-18,6],3.3,-1.6)
route('', 'rail',[booth,1,-16],[tea,-4,22],3.2,.6)
route('', 'straight',[clock,-9,-19],[repair,2,13],2.25)
route('', 'straight',[traverse,-21,-4],[repair,19,4],2.5,-2.6)
route('', 'ramp',[parasol,-18,.5],[silk,18,7],2.6,.85)
route('', 'arc',[matcha,-2.4,-15],[weigh,-3,12+4/7],2.4,1.5)
route('', 'rail',[eaves,4.2,-20],[paper,0,15],3.2,-2)
route('', 'dogleg',[market,17,-2],[smith,-21.17,-7.47],2.6,1.25)
route('', 'ramp',[paper,19.5,6],[spring,-19,-11],3,1.6)
route('', 'straight',[hearth,3,-18],[sento,1.8,16],2.6)
route('', 'ramp',[stand, -2,-4],[sento,-17.5,7],2.4,-1.9)
route('', 'straight',[annex,-11,21],[nagaya,-10,-16],2.3)
route('', 'straight',[dojo,8,-17],[sill,2,28],2.4)
route('', 'bridge',[sanmon,0,-20],[walk,0,16],4.2)
route('', 'arc',[bell,20,-2],[pass,-19,3],2.7,.85)

for(const d of Object.values(districts))masonry(d)
const yoimi:CityLayoutV4={
  cityId:'yoimi',layoutVersion:4,topology:'zigzag-spine+contour-lanes+side-ravine',
  districts,roads,overview:{outline:{},labels:{},roads:[]},legacy:{doors:{},anchors:{}},
  civilization:ring([[-130,-25],[-79,-72],[-23,-121],[-21,-167],[59,-170],[60,-155],[62,-136],
    [31,-116],[88,-66],[87,83],[30,119],[-39,130],[-79,125],[-85,33],[-124,24]])
}
yoimi.overview=cityOverview(yoimi)
export default yoimi
