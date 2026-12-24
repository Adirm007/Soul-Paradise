import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import type { CityLayoutV4, Connection, ConnectionKind, DistrictLayout, EdgeTreatment, Lot, Ring, Surface, SurfaceKind, V2, V3 } from '../../space3d/types.ts'
import { area, planar } from '../../space3d/polygon.ts'
import { samplePolyline, translated } from '../../space3d/connection.ts'
import { cityOverview } from '../../space3d/projection.ts'

// 奥尔登 · 筑城测点（x,z,主街海拔,相对高程,视廊,框景）。所有街段、宅基地、梯口均在区内手排。
const survey = {
  cathedral_square: [0,0,10.5,[0,1.5,3,-3],'登扇阶顶先见日晷圆台 → 中继：教堂玫瑰窗 → 终点：北侧钟塔尖','南缘扇阶栏杆柱头 + 前景两盏铜灯笼'],
  inner_cobble: [-62,-8,7.5,[0,1.2,-1.5],'弧街转角露出麦灯旅馆二层挑檐 → 中继：咖啡馆金叶招牌 → 终点：弧线尽头教堂侧尖','近景拱廊拱肩（虚焦）'],
  bread_street: [-74,-62,6,[0,1.8,3.6,6],'巷口仰视四台烟囱错落 → 中继：浴堂汽窗 → 终点：学院钟楼','近景晾面包木架 + 面粉袋堆'],
  manor_hill: [58,-60,13.5,[0,2.1,4.2,-3],'马车院仰看三层花园挡墙 → 中继：双弧阶中央喷泉 → 终点：宅邸角塔','近景修剪树篱与铁花栏'],
  notary_lane: [60,0,7.5,[0,1.5,-1.5],'巷口斜望三角庭天平 → 中继：钱庄铜门 → 终点：折角后露出的路堤蒸汽塔','近景悬挂木招牌'],
  cross_market: [6,58,4.5,[0,0.9,-1.8],'扇阶脚下俯见集市台篷顶 → 中继：麦捆酒馆接单板 → 终点：南方面粉厂水轮','近景篷布边缘与悬挂麦束'],
  academy_close: [-18,-62,12,[0,1.5,-3],'回廊拱洞框住内院日规 → 中继：抄经室高窗 → 终点：北门楼','近景回廊柱 + 垂藤'],
  canteen_row: [-62,58,3,[0,2.4,4.8],'下段仰看上段栏杆与晾衣绳 → 中继：食堂大烟囱 → 终点：内环弧街拱廊','近景晾衣绳衣物'],
  brick_dorms: [-70,118,0,[0,3,6],'院门洞内先见三层外廊晾被 → 中继：医院红十字灯 → 终点：渠对岸面粉厂','近景院门洞拱 + 自行车'],
  flour_works: [20,122,0,[0,-2,2.4,4.8],'渠桥上见水轮翻水 → 中继：过磅房吊臂 → 终点：南城门','近景水轮叶片（虚焦）'],
  mill_ring: [-128,-70,4.5,[0,2.4,4.8,7.2],'磨坊宅前仰望风翼 → 中继：帆布坊晾帆 → 终点：丘脚跨渠','近景麦秆垛'],
  wheat_belt: [-128,40,0,[0,0.6,-2],'田埂上见麦仓高顶 → 中继：渠上木桥 → 终点：西门堡垒','近景麦穗（前景虚焦）'],
  rail_yard: [72,70,4.5,[0,4.5,-1.5],'拱洞内透见东侧旧站 → 中继：站钟 → 终点：堤上蒸汽机车','近景铁栏与信号灯'],
  east_old_station: [128,10,1.5,[0,-2.4,1.5],'街口俯看排水拱黑洞 → 中继：值班房灯 → 终点：东门外荒原','近景生锈信号臂'],
  hunters_gate: [-128,-12,3,[0,3,6,-1.5],'门洞内光圈 → 中继：墙顶旗杆 → 终点：门外麦田','近景城门铁闸齿'],
} satisfies Record<string,[number,number,number,number[],string,string]>

type XY = [number,number]
type Pin = [Surface,number,number]
const rad = Math.PI/180
const ring = (coords:XY[]):Ring => coords.map(([x,z])=>({x,z}))
const level = (s:Surface)=>s.elevation.kind==='flat'?s.elevation.y:0
const point = ([s,x,z]:Pin):V3=>({x,y:level(s),z})
const endpoint = (p:Pin)=>({surface:p[0].id,at:point(p)})
const stone='sandstone', lane='cobble', brick='brick', wet='wetCobble'
const layout:CityLayoutV4={
  cityId:'alden',layoutVersion:4,topology:'concentric-terrace+diagonal-canal',
  districts:{},roads:[],overview:{outline:{},roads:[],labels:{}},legacy:{doors:{},anchors:{}}
}

function precinct(name:keyof typeof survey) {
  const [x,z,y,bands]=survey[name]
  const id='alden.d.'+name
  const d:DistrictLayout={id,origin:{x,y,z},bands,surfaces:[],connections:[],lots:[],backdrop:[],framing:[],
    spawn:{at:{x:0,y:0,z:0},surface:'',facing:0},views:[],gates:[]}
  layout.districts[id]=d
  layout.overview.labels[id]={x,z}
  return d
}

// 每个实土台从地表包到底部，临低台的共边单列实际落差。栈廊、门桥用独立桥台，不截断下层。
function bed(d:DistrictLayout,name:string,y:number,kind:SurfaceKind,coords:XY[],material=lane,
  walls:number[]=[0],layer=0):Surface {
  const outline=ring(coords)
  const buried=y-Math.min(...d.bands)+1.8
  const edge:EdgeTreatment[]=outline.map((_,i)=>walls.includes(i)?retain(buried):{kind:'open'})
  // 先按施工图边号落挡墙，再统一正向。
  if(area(outline)<0) { outline.reverse();edge.reverse();edge.push(edge.shift()!) }
  const s:Surface={id:d.id+'.s.'+name,kind,layer,outline,holes:[],elevation:{kind:'flat',y},material,edge}
  d.surfaces.push(s)
  return s
}
function retain(drop:number):EdgeTreatment {
  return {kind:'retain',drop,style:drop<=2.4?'arch.retainWallRegional.alden.h24':'arch.retainWallRegional.alden.h48'}
}
function bank(s:Surface,indices:number[],drop:number,kind:'water'|'retain'|'rail'|'earth'='retain'){
  for(const i of indices)s.edge[i]=kind==='retain'?retain(drop):kind==='water'?{kind,drop}:
    kind==='rail'?{kind,style:'arch.terraceEdge.ironRail.l4'}:{kind:'skirt',drop,style:'earth'}
}
function reach(d:DistrictLayout,coords:XY[],height:number,style:string){
  d.backdrop.push({kind:'water',ring:ring(coords),height,style})
}
function sight(d:DistrictLayout,foot:Pin,target:XY,asset:string,fx:number,up:number,fz:number,
  skyline:[XY,XY,number],kind:'skyline'|'canopy'='skyline'){
  const at=point(foot),angle=Math.atan2(at.x-target[0],at.z-target[1])
  const [, , , , note,foreground]=survey[d.id.slice(8) as keyof typeof survey]
  d.views.push({id:d.id+'.approach',at,angle,note})
  d.spawn={...endpoint(foot),facing:Math.atan2(target[0]-at.x,target[1]-at.z)}
  frameAt(d,foreground,asset,fx,at.y+up,fz,angle)
  const [a,b,height]=skyline
  d.backdrop.push({kind,ring:ring([a,b]),height,style:d.id+'.horizon'})
}
function frameAt(d:DistrictLayout,kind:string,asset:string,x:number,y:number,z:number,yaw=0) {
  const f={kind,at:{x,y,z},asset,yaw,noPick:true,layer:2}
  d.framing.push(f)
}
function gate(d:DistrictLayout,n:number,pos:Pin,degrees:number,support:Lot) {
  d.gates.push({...endpoint(pos),gateId:'alden.gate.'+n,facing:degrees*rad})
  if(n<4)(support.subHooks??=[]).push({hookId:'mdl.alden.iron_gates.'+['north','east','south','west'][n],at:point(pos),yaw:(degrees+180)*rad})
}

const bays:Record<string,string>={
  sun:'arch.facadeBayRegional.aldenSunArch.w45',mill:'arch.facadeBayRegional.aldenMillLoft.w45',
  loge:'arch.facadeBayRegional.aldenColonnade.w45',rose:'arch.facadeBayRegional.aldenRoseDoor.w45',
  shop:'arch.facadeBay.shopfront.w3',bow:'arch.facadeBay.bayWindow.w45',rail:'arch.facadeBay.balcony.w3',
  loft:'arch.facadeBay.jetty.w3',window:'arch.facadeBay.window2.w3',arcade:'arch.facadeBay.arcade.w45'
}
const tenements={
  round:'arch.cornerBuilding.round.s9',acute:'arch.cornerBuilding.acuteWedge.s9',cut:'arch.cornerBuilding.chamfer.s9',
  turret:'arch.cornerBuilding.turret.s9',shop:'arch.rowhouseNarrow.s2.w5',loft:'arch.rowhouseNarrow.s3.w4',
  beams:'arch.overhangHouse.jettied.w6',mill:'arch.backyardWorkshop.shedYard.s8',gate:'arch.backyardWorkshop.gateYard.s8'
}
// 正面中点固定门槛，向局部 -Z 退深。削角只落在背街侧。
function house(d:DistrictLayout,name:string,p:Pin,degrees:number,w:number,depth:number,stories:number,
  roof:string,sequence:string,cut=0,plinth?:number):Lot {
  const yaw=degrees*rad, sn=Math.sin(yaw), cs=Math.cos(yaw), threshold=point(p)
  const site=(x:number,z:number)=>({x:p[1]+x*cs+z*sn,z:p[2]-x*sn+z*cs})
  const a=w/2,footprint=[site(a,0),site(-a,0),site(-a,-depth+cut),
    ...(cut?[site(-a+cut,-depth)]:[]),site(a,-depth)]
  const home=name.startsWith('p.'),fill=name.startsWith('infill.'),service=['iron_gates','grand_sundial'].includes(name)
  const owner=fill?d.id+'.'+name:'alden.'+(home?'':'b.')+name
  const outside={...site(0,1.18),y:threshold.y}
  const lot:Lot={owner,footprint,yaw,stories,roof:'arch.roofModule.'+roof+'.w'+(w<8?6:w<11?9:12),
    base:{y:threshold.y,plinth:plinth??(threshold.y-Math.min(...d.bands)+1.25)},
    facade:{edge:0,bays:sequence.split(' ').map(b=>bays[b]??b)},
    hookId:home?hookIdForProperty(owner):fill?'':hookIdForBuilding(owner)}
  if(service){lot.service=true;lot.workface=[{at:threshold,front:outside}]}
  else if(!fill)lot.door={threshold,outside,facing:yaw,surface:p[0].id,room:primaryRoomId(owner)}
  d.lots.push(lot)
  return lot
}
function fill(d:DistrictLayout,name:string,p:Pin,degrees:number,w:number,depth:number,stories:number,style:keyof typeof tenements) {
  return house(d,'infill.'+name,p,degrees,w,depth,stories,'gable',tenements[style])
}

// 街心不可穿行的喷泉、天平、摊架与机车只切去实际占地，脚下另有实心基座。
function reserve(s:Surface,x:number,z:number,w:number,d:number){
  s.holes.push(ring([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]))
}

// 梯级沿手绘折线量距放样。整段先分梯跑，折点保留足尺平转台。螺旋车道每几步间隔一个缓台。
function link(id:string,kind:ConnectionKind,a:Connection['from'],b:Connection['to'],width:number,
  bends:XY[]=[],under:Surface[]=[]):Connection {
  const start=a.at,end=b.at,path:V2[]=[start,...ring(bends),end]
  const lengths=path.slice(1).map((q,i)=>planar(path[i]!,q)),total=lengths.reduce((v,l)=>v+l,0)
  const diff=end.y-start.y
  const c:Connection={id,kind,from:a,to:b,width,clearance:2.2,centerline:[start,end]}
  if(under.length)c.under=under.map(s=>s.id)
  if(!diff||['bridge','tunnel','ramp','ladder'].includes(kind)){
    let t=0
    c.centerline=[start,...path.slice(1,-1).map((q,i)=>({...q,y:start.y+diff*(t+=lengths[i]!)/total})),end]
    return c
  }
  const count=Math.round(Math.abs(diff)/.165)
  const riser=diff/count
  const flights=Math.max(Math.ceil(count/16),kind==='spiral'?5:kind==='dogleg'||kind==='switchback'?2:1)
  const tread=Math.min(.32,(total-(flights-1)*1.25)/count)
  const rest=(total-count*tread)/Math.max(1,flights-1)
  function along(distance:number,y:number):V3{
    let i=0
    while(i<lengths.length-1&&distance>lengths[i]!){distance-=lengths[i]!;i++}
    const u=path[i]!,v=path[i+1]!,k=distance/lengths[i]!
    return {x:u.x+(v.x-u.x)*k,y,z:u.z+(v.z-u.z)*k}
  }
  const anchors=[start],landings:NonNullable<Connection['landings']>=[]
  let s=0,steps=0
  function landing(length:number){
    if(length<1e-6)return
    const y=start.y+steps*riser
    if(length>=1.2)landings.push({at:along(s+.6,y),size:{x:1.2,z:1.2}})
    const n=Math.ceil(length/.45)
    for(let i=1;i<=n;i++)anchors.push(along(s+i*length/n,y))
    s+=length
  }
  for(let f=0;f<flights;f++){
    if(f||flights===1)landing(rest)
    while(steps<Math.round((f+1)*count/flights)){
      s+=tread;steps++
      anchors.push(along(s,start.y+steps*riser))
    }
  }
  anchors[anchors.length-1]=end
  c.steps={riser:Math.abs(riser),tread,anchors}
  c.centerline=samplePolyline(anchors)
  if(landings.length)c.landings=landings
  return c
}
function way(d:DistrictLayout,name:string,kind:ConnectionKind,width:number,a:Pin,b:Pin,bends:XY[]=[],under:Surface[]=[]){
  d.connections.push(link(d.id+'.c.'+name,kind,endpoint(a),endpoint(b),width,bends,under))
}
function road(a:Pin,b:Pin,width:number,bends:XY[]=[],kind:ConnectionKind='ramp'){
  const owner=(p:Pin)=>layout.districts[p[0].id.split('.s.')[0]!]!
  const world=(p:Pin)=>({surface:p[0].id,at:translated(point(p),owner(p).origin)})
  const id='alden.road.'+owner(a).id.slice(8)+'~'+owner(b).id.slice(8)
  const c=link(id,kind,world(a),world(b),width,bends)
  layout.roads.push(c)
  return c
}


// 丘冠。日晷夹在教堂前廊与扇形三跑之间，朝圣者可由两翼推车上台。
const crown=precinct('cathedral_square')
const apse=bed(crown,'rose',3,'terrace',[[-14,-16],[-10,-19],[10,-19],[14,-16],[14,-7],[-14,-7]],stone,[0,1,2,5])
const dial=bed(crown,'gnomon',1.5,'plaza',[[-5,-4],[5,-4],[7,-2],[7,1],[5,3],[-5,3],[-7,1],[-7,-2]],stone,[2,6])
const fan=bed(crown,'procession',0,'plaza',[[-19,0],[-11,0],[-7,3],[-5,6],[5,6],[7,3],[11,0],[19,0],[19,6],[12,8],[8,9],[-8,9],[-12,8],[-19,6]],lane,[1,5,9,11])
const palm=bed(crown,'palms',-3,'landing',[[-13,16],[13,16],[16,19],[10,22],[3,23],[-3,23],[-10,22],[-16,19]],lane,[2,3,5,6])
way(crown,'altar','fan',4.9,[dial,0,-4],[apse,0,-7],[[.21,-5.5]])
way(crown,'hours','straight',3.6,[fan,0,6],[dial,0,3])
for(const side of [-1,1]){
  way(crown,'wing'+side,'ramp',2.65,[fan,side*15,0],[apse,side*12,-7],[[side*23,-2],[side*23,-8],[side*18,-8.3],[side*15,-6],[side*12,-5.7]])
  way(crown,'petal'+side,'arc',3.4,[palm,side*8.8,16],[fan,side*6,9],[[side*8.6,14],[side*7.7,12],[side*6.4,10.5]])
}
way(crown,'jubilee','fan',6.2,[palm,0,16],[fan,0,9])
house(crown,'cathedral',[apse,0,-12],0,15,12,3,'gable','loge rose sun rose loge',1.5)
house(crown,'grand_sundial',[dial,0,1.15],0,2.55,2.55,1,'dome','sun',.35,.26)
house(crown,'forbidden_vault',[fan,-17.4,4.6],76,6.4,5.8,1,'flatTerrace','arcade rose',1)
house(crown,'inquisition_office',[fan,17.2,5.5],-74,8.7,7.4,2,'hip','sun loge window',1.8)
fill(crown,'choir',[apse,-11.8,-14],25,5.3,6.4,2,'shop')
for(const side of [-1,1])fill(crown,'vineyard'+side,[apse,side*(23+2.65/2),-5],side*-90,6.6,4,1,'gate')
fill(crown,'bell_school',[apse,11,-13],-27,5.3,6.2,2,'turret')
fill(crown,'pilgrims',[palm,-12,19],107,5.8,6,1,'gate')
fill(crown,'hostel',[palm,12,19],-108,5.7,5.9,2,'cut')
sight(crown,[fan,1.5,7.9],[0,-6],'nature.foregroundFrame.lanternFront',-4.7,3.2,11.2,[[-26,-32],[24,-32],7])
frameAt(crown,'铜灯右柱','nature.foregroundFrame.lanternFront',5.6,3.2,11.2)

// 内环。北廊、街心与南侧窖口共用折线的切向，三条登廊横阶沿弧展开。
const crescent=precinct('inner_cobble')
const curve=bed(crescent,'bend',0,'street',[[-24,-6],[-16,-2],[-7,1],[5,1],[15,-2],[24,-7],[24,-1],[16,3],[6,6],[-8,6],[-15,3.7],[-18,2.6],[-24,0]],lane,[1,3,7,9])
const arcade=bed(crescent,'arcade',1.2,'lane',[[-23,-13],[-17,-10],[-7,-7],[5,-7],[13,-9],[21,-13],[23,-9],[14,-4.4],[5,-1.4],[-7,-1.4],[-15,-4.4],[-24,-9]],lane,[1,3,7,9])
const cellar=bed(crescent,'cellars',-1.5,'lane',[[-16,6],[-8,9],[6,9],[14,6],[16,10],[7,13],[-8,13],[-18,9]],wet,[4,6])
way(crescent,'west','arc',2.4,[curve,-20,-4],[arcade,-19.5,-6.7],[[-19.5,-5.3]])
way(crescent,'press','straight',2.8,[curve,-4,1],[arcade,-4,-1.4])
way(crescent,'satin','straight',2.5,[curve,10,-.5],[arcade,9.5,-2.9])
way(crescent,'vaults','straight',2.4,[cellar,1,9],[curve,1,6])
house(crescent,'wheatlamp_inn',[arcade,-11.6,-7],-17,9.6,6.8,3,'mansard','loft sun rail',1)
house(crescent,'goldleaf_cafe',[arcade,.6,-5.4],-3,8,6,2,'hip','bow shop bow',.8)
house(crescent,'silk_tailor',[arcade,13,-7.3],20,6.4,6,3,'gable','rose shop')
house(crescent,'wheat_morning_press',[cellar,-6,11.7],177,8.6,4.6,2,'sawtooth','window mill rail',.7,1.5)
fill(crescent,'bindery',[cellar,10,10.5],-159,7,5,2,'beams')
fill(crescent,'tailors',[curve,20,1],-154,5.2,5.7,2,'acute')
fill(crescent,'vault',[curve,-19,1],154,6.6,4.7,2,'shop')
// 咖啡馆下层外摆沿弧街切线入地，南侧仍可并行。
reserve(curve,-13.76,-.25,2.58,.85)
sight(crescent,[curve,-17,-.1],[-9,-6],'nature.foregroundFrame.archSpandrel',-20,3.95,-1.4,[[-22,-23],[22,-22],9])

// 面包街，街道沿烤炉的侧面退让，每一段都有不同方向的晒台。
const bread=precinct('bread_street')
const steam=bed(bread,'bath',0,'yard',[[-18,6.4],[-7,6.4],[-7,10],[-3,10],[-3,16],[-15,16],[-18,13]],wet,[0,5])
const oven=bed(bread,'kiln',1.8,'lane',[[-14,-3],[-5,-3],[-5,3],[-14,3]],brick,[0,2])
const rolls=bed(bread,'flour',3.6,'terrace',[[1,-7],[10,-7],[10,-1],[6,2],[1,2]],lane,[0,2,3])
const school=bed(bread,'bells',6,'landing',[[6,-16],[16,-16],[19,-13],[19,-9],[14,-8],[6,-8]],brick,[0,2,3])
way(bread,'warm','straight',3.5,[steam,-11,6.4],[oven,-11,3])
way(bread,'turn','dogleg',2.45,[oven,-5,1.5],[rolls,1,-.5],[[-2.55,1.5],[-2.55,-.5]])
way(bread,'peel','straight',3.2,[rolls,10,-4],[school,14,-8])
house(bread,'public_bath',[steam,-15,10.4],83,8.6,6.3,1,'dome','arcade sun window',1)
house(bread,'oldrecipe_patisserie',[oven,-10,-1.9],6,7.8,6.4,2,'mansard','shop bow rail')
house(bread,'p.bread_rowhouse',[rolls,3.3,-5.8],4,5.2,7.2,3,'gable','shop loft')
fill(bread,'bread_kiln',[steam,-6,14],175,5.5,5.2,1,'mill')
fill(bread,'pie',[rolls,6,.9],-151,5.8,5.8,2,'round')
fill(bread,'sisters',[school,12,-14],0,7.4,5.7,2,'beams')
sight(bread,[steam,-10,10.5],[-5,-1],'nature.foregroundFrame.eaveCorner',-15,3.6,13,[[-19,-24],[21,-28],13])

// 庄园坡。马车穿门抵达回车院，行人绕过喷水池走成对弧阶。
const manor=precinct('manor_hill')
const coach=bed(manor,'coach',-3,'yard',[[-10,13],[9,13],[13,16],[9,20],[-7,20],[-11,17]],lane,[1,4])
const drive=bed(manor,'drive',-3,'landing',[[-4,22],[4,22],[4,25],[-4,25]],wet,[1])
const garden=bed(manor,'lime',0,'terrace',[[-13,1],[13,1],[15,5],[10,6],[-10,6],[-15,5]],'terrazzo',[1,3,5])
const fountain=bed(manor,'spray',2.1,'plaza',[[-16,-7],[10,-7],[14,-5],[13,-3],[-13,-3],[-16,-4]],stone,[0,3,4])
const cape=bed(manor,'belvedere',4.2,'terrace',[[-12,-17],[0,-21],[15,-18],[19,-13],[14,-11],[-10,-11],[-13,-14]],'checkerMarble',[0,3,4,5])
way(manor,'coachway','tunnel',4.5,[drive,0,22],[coach,0,20])
way(manor,'servants','dogleg',3,[coach,-3,13],[garden,2,6],[[-3,9.5],[2,9.5]])
for(const u of [-1,1]){
  way(manor,'rose'+u,'arc',2.8,[garden,8*u,1],[fountain,5*u,-3],[[7.8*u,-.8],[6.7*u,-2.2]])
  way(manor,'water'+u,'arc',2.5,[fountain,4*u,-7],[cape,6*u,-11],[[5.25*u,-8],[5.8*u,-9.3]])
}
house(manor,'manor_card_room',[fountain,-13.8,-5],85,7.1,6.2,2,'mansard','rail rose bow',1.4)
house(manor,'manor_council',[cape,-3,-15.4],8,10.5,7.3,3,'hip','loge sun loge',1.6)
house(manor,'p.manor_house',[cape,13,-14],-39,10.8,7.6,2,'mansard','bow rose sun rail',1.1)
fill(manor,'gatekeeper',[coach,9,16.2],-68,5.5,5.7,1,'turret')
fill(manor,'gardener',[garden,-12,3.3],74,5,6,1,'gate')
reserve(fountain,0,-5,2.56,2.56)
sight(manor,[coach,-2,15.5],[.1,-6],'nature.shrub.hedge',3,0,18.3,[[-24,-29],[23,-32],9],'canopy')

// 公证巷，直街撞上三角院，沿钱庄的退界斜落至路堤。
const notary=precinct('notary_lane')
const quill=bed(notary,'nib',0,'lane',[[-20,-3],[-9,-3],[-5,-6],[-1,-6],[-1,2],[-6,3],[-20,1]],lane,[1,2,5])
const scales=bed(notary,'balance',1.5,'plaza',[[-6,-9],[-3,-14],[5,-14],[10,-6],[8,-1],[2,-2],[2,-9]],stone,[1,2,4])
const court=bed(notary,'coin',-1.5,'yard',[[5,4],[13,-7],[19,-4],[17,2],[10,11],[5,10]],'terrazzo',[1,3,4])
way(notary,'deeds','straight',3,[quill,-3,-6],[scales,-3,-9])
way(notary,'cart','ramp',2.4,[quill,-9,2.57],[court,5,7],[[-5,6],[0,8]])
way(notary,'gold','straight',2.4,[quill,-1,1],[court,5,4.7])
house(notary,'brass_scrivener',[quill,-14,-2],-4,6.7,6.4,2,'gable','shop rail')
house(notary,'notary_house',[scales,2,-12.5],-12,8.4,5.3,2,'hip','loge sun rose',1)
house(notary,'counting_house',[court,14,3.8],-127,8.4,6,3,'mansard','window sun rail',1.5)
fill(notary,'records',[quill,-16.26,.9],171,5.1,5.1,2,'loft')
fill(notary,'coffer',[scales,7,-6.8],-66,5,5,1,'cut')
fill(notary,'bond',[court,17,-3.4],-95,5.4,4.5,2,'shop')
fill(notary,'tally',[court,8,9.1],154,4.6,5.5,1,'shop')
reserve(scales,4.35,-5.2,2.25,2.25)
sight(notary,[quill,-7,-.6],[4,-6],'nature.foregroundFrame.eaveCorner',-10,3.1,-3,[[-8,-22],[25,-14],8])


// 十字集市。两条街交角 70°，西南角的低戏场从侧弧阶入，布市中央留穿堂路。
const market=precinct('cross_market')
const tents=bed(market,'awnings',.9,'plaza',[[-4,-6],[7,-6],[4,6],[-8,6]],lane,[0,1,2,3])
const tavern=bed(market,'sheaf',0,'street',[[-20,-5],[-11,-6],[-7,-5],[-10,5],[-18,5],[-21,2]],lane,[0,3])
const lamps=bed(market,'wick',0,'lane',[[9,-5],[15,-6],[21,-2],[21,3],[16,5],[6,5]],brick,[2,4])
const lottery=bed(market,'draw',0,'street',[[-2,-16.2],[7,-18],[9,-15],[7.65,-8],[-3.7,-8]],wet,[0,2])
const south=bed(market,'ale',0,'landing',[[-10,8],[3,8],[0,16],[-11,15]],lane,[1])
const stage=bed(market,'theatre',-1.8,'pit',[[-19,9],[-14,9],[-14,16],[-21,17],[-23,13]],'boardwalk',[2,3])
way(market,'cloth','straight',4.8,[tavern,-8.5,0],[tents,-6,0])
way(market,'wax','arc',3,[lamps,7.5,0],[tents,5.5,0],[[6.6,.28]])
way(market,'prizes','straight',4.4,[lottery,3,-8],[tents,3,-6])
way(market,'ale','straight',3.4,[south,-3,8],[tents,-3,6])
way(market,'pit','arc',3.2,[stage,-16,9],[tavern,-15,5],[[-16.25,7],[-15.8,6]])
way(market,'backstage','straight',2.4,[stage,-14,12],[south,-10.57,12])
house(market,'sheaf_tavern',[tavern,-14,-3.8],-16,9.5,7.4,2,'hip','loft shop bow',1.9)
house(market,'harvest_lottery',[lottery,6.6,-13],-61,6.7,5.7,2,'dome','rail shop',1)
house(market,'lamp_chandler',[lamps,14,-3],17,6,6,2,'mansard','rose bow')
house(market,'harvest_stage',[stage,-17,15],167,8,5,1,'shed','loge arcade loge')
fill(market,'ribbons',[south,.7,12.5],-68,6,6,2,'acute')
fill(market,'lutes',[lottery,-.78,-12.83],72,5.8,5.7,2,'beams')
fill(market,'victuals',[lamps,15,3.9],-170,5.4,5.2,1,'shop')
for(const [x,z] of [[-2.7,-4.17],[5,-4.23],[-5,4],[2,4]] as XY[])reserve(tents,x,z,2.34,1.42)
// 北街果行与送货车占去两块完整铺位。两面之间为 4.4 米正阶和两翼路缘。
reserve(tents,-2.7,-2.15,3.68,1.8)
reserve(lottery,.16,-13.73,2.32,1.01)
reserve(lottery,-1.37,-9.22,3.31,1.94)
reserve(lottery,6.72,-10.87,1.48,1.94)
frameAt(market,'南排布棚挂灯','street.streetLight.doorLamp',-3.89,2.98,4.71,0)
frameAt(market,'果棚挑灯','street.streetLight.doorLamp',.17,2.16,-10.14,Math.PI)
frameAt(market,'布市西灯','street.streetLight.doorLamp',-3.68,3.12,-4.29,Math.PI)
frameAt(market,'布市东灯','street.streetLight.doorLamp',4,3.12,-4.36,Math.PI)
sight(market,[lottery,1,-10.7],[-5,2],'nature.foregroundFrame.canopyEdge',5,3.7,-11.4,[[-27,26],[20,31],6])

// 环廊以两座花圃分隔书庭和天球台，门楼横跨北沟，抄经室另高半层。
const close=precinct('academy_close')
const courtWalk=bed(close,'cloister',0,'yard',[[-12,-7],[12,-7],[12,7],[7,10],[-10,11],[-12,9]],'terrazzo',[0,2,4])
courtWalk.holes=[ring([[-7,-3],[-2,-3],[-2,3],[-7,3]]),ring([[2,-3],[6,-3],[6,2],[2,3]])]
const scribe=bed(close,'script',1.5,'terrace',[[15,-7],[20,-6],[20,7],[15,8]],stone,[0,1,2])
const north=bed(close,'gate',-3,'landing',[[-7,-21],[6,-21],[8,-19],[6,-17],[-7,-17]],wet,[1,3])
const moat=bed(close,'moat',-3,'quay',[[-8,-15.5],[7,-15.5],[9,-14],[7,-13.5],[-7,-13.5]],wet,[4])
way(close,'gatehouse','bridge',4.2,[north,0,-17],[moat,0,-15.5])
way(close,'sunbeam','straight',3.6,[moat,0,-13.5],[courtWalk,0,-7])
way(close,'margin','straight',2.5,[courtWalk,12,4],[scribe,15,4])
way(close,'folios','straight',2,[courtWalk,12,-4],[scribe,15,-4])
const alma=house(close,'solar_academy',[courtWalk,-4,10.7],179,11.8,9.4,3,'hip','loge rose sun loge',1.5)
house(close,'sun_scriptorium',[scribe,17.25,0],-93,8,5.5,2,'gable','sun window rail')
house(close,'scholar_teahouse',[courtWalk,-11,0],89,7.8,6.3,2,'mansard','bow shop')
fill(close,'library',[courtWalk,8,9.7],-148,6.2,6,2,'turret')
fill(close,'watch',[north,-5.8,-18.6],81,4.8,4,2,'cut')
gate(close,0,[north,0,-21],180,alma)
reach(close,[[-19,-17],[18,-17],[18,-14],[-19,-14]],-3.6,'北门护城沟')
fill(close,'lectern',[courtWalk,7.6,-6.8],-8,5.6,6,2,'shop')
frameAt(close,'回廊紫藤','nature.shrub.ivyWall',-8.6,0,5)
frameAt(close,'藏书庭花池','nature.shrub.flowerBed',6,0,3.3)
sight(close,[courtWalk,1,7.7],[0,-6],'nature.foregroundFrame.archSpandrel',-3,3.4,9,[[-18,-28],[21,-30],5],'canopy')

// 食堂坡。南北两段巷在东、西端依次折返，车行线与上课小径分离。
const canteen=precinct('canteen_row')
const bake=bed(canteen,'copper',0,'lane',[[-19,6],[-10,6],[-10,11.15],[-2,11.15],[-2,12],[-10,12],[-15,14],[-20,11]],stone,[3,4,6,7])
const mess=bed(canteen,'kettle',2.4,'street',[[10,-6],[18,-6],[20,-3],[20,8],[16,12],[10,12]],lane,[1,3,5])
const chalk=bed(canteen,'class',4.8,'lane',[[-19,-12],[-11,-12],[-11,-2],[-17,-2],[-20,-5]],brick,[0,3,4])
const reading=bed(canteen,'slates',4.8,'terrace',[[-11,-12],[4,-12],[8,-10],[6,-7],[-11,-7]],brick,[0,2])
way(canteen,'carters','ramp',4.05,[bake,-10,9],[mess,10,9])
way(canteen,'alms','ramp',3.5,[mess,10,-3.9],[chalk,-11,-3.9])
way(canteen,'school','switchback',2.2,[bake,-14,6],[chalk,-14,-2],[[-14,4.6],[-12,3],[-9,3],[-8.2,2.6],[-8,1],[-9,.3],[-12,.3],[-14,-1.3]])
house(canteen,'copper_bakery',[bake,-17.1,8],67,6.1,5.1,2,'gable','bow shop')
house(canteen,'church_canteen',[mess,16.8,.5],-82,10,5.45,2,'sawtooth','loge sun mill',1.35)
house(canteen,'literacy_hall',[reading,-6,-10.6],-8,8.4,6.5,2,'hip','window rose rail',.85)
fill(canteen,'coal',[bake,-4,11.7],177,6,5.6,1,'mill')
fill(canteen,'wash',[mess,4,6.3],3,6,6.5,2,'beams')
fill(canteen,'type',[reading,3.2,-10.7],-15,6.3,6,2,'shop')
fill(canteen,'clergy',[chalk,-17.5,-7.6],86,5,5,3,'loft')
sight(canteen,[bake,-12,8.3],[5,1],'nature.foregroundFrame.canopyEdge',-14.5,3,11.7,[[16,-22],[30,13],9])

// 红砖院。医院一侧留出担架入口；二层通廊越过院门，三层走廊在西翼折角。
const dorm=precinct('brick_dorms')
const quad=bed(dorm,'linen',0,'yard',[[-11,-9],[12,-9],[14,-6],[14,6.9],[11,9],[-11,9]],'laneAlden',[0,3,5])
const porch=bed(dorm,'entrance',0,'landing',[[-5,13],[3,13],[3,19.8],[10,19.8],[10,22],[-6,21]],lane,[2])
const roof=bed(dorm,'lintel',3,'bridge_deck',[[-10,9],[10,9],[10,13],[-10,13]],'boardwalk',[],1)
const gallery=bed(dorm,'wards',3,'catwalk',[[-11,-9],[7,-9],[7,-6],[-8,-6],[-8,9],[-11,9]],'boardwalk',[],1)
const linen=bed(dorm,'laundry',6,'catwalk',[[-11,-9],[11,-9],[11,-6],[-8,-6],[-8,2],[-11,2]],'boardwalk',[],2)
bank(roof,[2],0,'rail')
bank(gallery,[2],0,'rail')
bank(linen,[3],0,'rail')
way(dorm,'stretcher','tunnel',4.6,[porch,0,13],[quad,0,9],[],[roof])
way(dorm,'front','straight',2.6,[porch,7,19.8],[roof,7,13])
way(dorm,'west','ladder',1.1,[quad,-11,4],[gallery,-11,4])
way(dorm,'top','ladder',1.1,[gallery,5,-6],[linen,5,-6])
house(dorm,'long_table',[quad,1.2,-9],0,7.5,7.4,3,'gable','mill sun rail',0,1.2)
house(dorm,'mercy_hospital',[quad,13.5,0],-84,10.4,8.2,2,'hip','rose loge window',1.2)
house(dorm,'p.dorm_bunk',[gallery,-11,-1.8],90,9,7.5,2,'mansard','rail window rail',0,3.1)
house(dorm,'p.brick_flat',[linen,-6,-8.6],0,6.3,6.6,1,'gable','loft rail',0,6.2)
fill(dorm,'washery',[quad,-11,7.8],90,5.6,7,3,'loft')
fill(dorm,'sisters',[porch,-5.2,16.4],93,5.5,5.2,2,'shop')
fill(dorm,'dispensary',[quad,9,-9],0,5,6,3,'loft')
frameAt(dorm,'洗衣藤架','nature.shrub.ivyWall',-9.65,0,-1)
quad.holes=[ring([[-2,-2],[2,-2],[2,1],[-2,1]])]
frameAt(dorm,'井边葡萄藤','nature.shrub.hedge',0,0,1.24)
frameAt(dorm,'二楼晾衣绳','nature.foregroundFrame.canopyEdge',-7.9,4.7,-7.6)
frameAt(dorm,'窗下药圃','nature.shrub.flowerBed.m',-8,0,-6)
frameAt(dorm,'院门铁灯','street.streetLight.gasLamp',10,0,8)
frameAt(dorm,'消毒水井','street.drainage.rainWell',8.1,0,-2)
sight(dorm,[quad,1.2,7],[4,-6],'nature.foregroundFrame.archSpandrel',-3,3.1,11,[[-24,-22],[19,-23],6])

// 跌水厂。南门垂直对渠桥，船工沿低驳岸穿过过磅跨廊。
const flour=precinct('flour_works')
const race=bed(flour,'race',0,'quay',[[-24,-11],[-8,-14],[13,-12],[13,-6],[7,-4],[-6,-4],[-13,-6],[-24,-6]],lane,[0,1])
const wharf=bed(flour,'wharf',-2,'quay',[[-15,-2],[-3,-2],[-1,0],[-4,1],[-15,1]],wet,[4])
const grist=bed(flour,'weigh',2.4,'terrace',[[-23,6],[-8,6],[-8,18],[-15,18],[-17,15],[-21,15],[-25,12]],'cobble',[2,3,4])
const loft=bed(flour,'hoist',4.8,'bridge_deck',[[-24,-3],[-17,-3],[-17,1],[-25,1]],'boardwalk',[],1)
const hatch=bed(flour,'hatch',-2,'quay',[[-25,-2],[-22,-2],[-22,1],[-25,1]],wet,[2])
hatch.ceiling=4.5
way(flour,'towpath','tunnel',2.16,[wharf,-15,-.5],[hatch,-22,-.5],[],[loft])
const tail=bed(flour,'south',0,'quay',[[-3,7],[8,7],[20,11],[19,16],[7,17],[6,21],[-1,21],[-4,15]],lane,[2,4,6])
bank(race,[4],2.65,'water')
bank(tail,[0],2.6,'water')
way(flour,'grain','ramp',3.6,[race,-23,-6],[grist,-24.1,9.3],[[-29,-4],[-29,9.3]])
way(flour,'millpond','bridge',4.4,[race,3,-4],[tail,3,7])
way(flour,'ladle','quaystep',2.6,[wharf,-11,-2],[race,-11,-5.43])
way(flour,'crane','straight',2.6,[grist,-20,6],[loft,-20,1])
way(flour,'grinding','bridge',3.1,[race,-17,-6],[grist,-17,6])
// 过磅房收短临渠后墙，给低驳岸至水轮的视线留出斜角。正面门槛和工作面沿用原位。
house(flour,'grain_weighhouse',[grist,-12,9],-8,7.5,4.25,2,'hip','mill loge rail')
house(flour,'steam_flourmill',[race,-6,-10],3,12,8.4,3,'sawtooth','mill sun mill',1.2)
house(flour,'millers_taproom',[tail,11,9],-15,6.3,5.3,1,'shed','loge mill')
fill(flour,'silo',[loft,-21.4,-.6],90,3.4,3.5,2,'mill').base.plinth=.35
fill(flour,'customs',[race,10,-9],-80,6,7,2,'gate')
fill(flour,'straw',[grist,-18.8,13.3],169,6,6.4,1,'mill')
gate(flour,2,[tail,3,21],0,flour.lots[1]!)
reach(flour,[[-30,-5],[-10,-4],[15,-4],[30,0],[30,11],[9,7],[-4,7],[-30,5]],-2.35,'穗渠下游')
frameAt(flour,'绞盘系索','street.mooring.bollard',-24.1,-2,.43)
frameAt(flour,'粮道里程灯','street.streetLight.post',-27.45,1.44,4.5)
sight(flour,[race,3,-5.9],[-8,2],'nature.foregroundFrame.eaveCorner',7,3.4,-8.8,[[-25,29],[23,25],5],'canopy')


// 风车环。逆行一圈半的盘山道每半圈在一处养护场断开，南坡另开挑粮近路。
const mill=precinct('mill_ring')
const sluice=bed(mill,'locks',0,'quay',[[-5,14],[5,14],[10,17],[7,21],[-6,21],[-9,18]],wet,[1,4])
const sail=bed(mill,'canvas',2.4,'yard',[[-5,-17],[5,-17],[5,-10],[-5,-10]],'boardwalk',[0,2])
const grind=bed(mill,'cottage',4.8,'terrace',[[-4,7],[4,7],[4,12],[-4,12]],lane,[0,2])
const cap=bed(mill,'summit',7.2,'terrace',[[-4,-7],[4,-7],[6,-2],[4,3],[-4,3],[-6,-2]],brick,[0,1,2,4,5])
function wind(a:Pin,b:Pin,radius:number,side:number,id:string){
  const path:XY[]=Array.from({length:23},(_,i)=>{
    const t=(i+1)/24
    return [a[1]+(b[1]-a[1])*t+side*radius*Math.sin(Math.PI*t),(a[2]+b[2])/2+(a[2]-b[2])/2*Math.cos(Math.PI*t)]
  })
  way(mill,id,'spiral',2.35,a,b,path)
  const ramp=mill.connections.at(-1)!
  for(const t of [.23,.47,.73]){
    const p=ramp.centerline[Math.floor(ramp.centerline.length*t)]!
    const k=1.04/Math.hypot(p.x,p.z)
    frameAt(mill,'盘道界石',t===.47?'street.streetLight.boundaryPost':'nature.shrub.grassTuft',p.x*(1+k),p.y,p.z*(1+k))
  }
}
wind([sluice,5,14],[sail,5,-13],12,1,'leat')
wind([sail,-5,-13],[grind,-4,7.4],8,-1,'sails')
wind([grind,4,9],[cap,4,-7],4.3,1,'stone')
way(mill,'sack','straight',1.85,[sluice,-3,14],[grind,-4,11],[[-6.4,13.5],[-9,12.7],[-9,11.5],[-7,11]])
way(mill,'rye','straight',1.9,[grind,-1.4,7],[cap,.6,3])
house(mill,'great_windmill',[cap,0,.9],-6,6.8,6.5,3,'hip','mill sun',1)
house(mill,'canvas_sailmaker',[sail,0,-15.4],0,7.3,6.3,2,'shed','loge mill rail')
house(mill,'p.mill_cottage',[grind,.5,10.6],-178,4.7,4.1,1,'gable','mill bow')
fill(mill,'lockhouse',[sluice,-6.8,18.8],79,5.3,6.6,2,'mill')
reach(mill,[[-32,19],[-8,17],[2,20],[19,21],[32,25],[33,31],[14,27],[4,29],[-13,26],[-34,28]],-.65,'穗渠源头')
// 磨坊宅前位于上下两段盘道之间，向上望见塔身，回望俯看渠桥。
sight(mill,[grind,-2.95,9.14],[0,-2],'nature.foregroundFrame.reedFront',7,-4.8,18.4,[[-25,-26],[17,-30],5],'canopy')

// 条田带。南流的穗渠斜切条田，田埂与滩头有独立的短梯和柳荫泊位。
const wheat=precinct('wheat_belt')
const harvest=bed(wheat,'store',0,'quay',[[-22,-9],[-8,-14],[-5,-10],[-2,0],[-7,6],[-21,3]],lane,[0,4,5])
const barley=bed(wheat,'barley',.6,'lane',[[-26,5],[-12,5],[-4,8],[-3,12],[-12,9],[-26,9]],'riverPebble',[0,4])
const furrow=bed(wheat,'furrow',0,'quay',[[2,-14],[9,-16],[12,-8],[19,-4],[23,1],[15,5],[9,3],[6,-1]],'cobble',[1,3])
const ford=bed(wheat,'landing',-2,'quay',[[-4,4],[1,4],[4,13],[-.5,14]],wet,[1,2])
const lea=bed(wheat,'lea',.6,'lane',[[10,5],[17,7],[26,5],[27,9],[16,11],[9,9]],'riverPebble',[3,4])
bank(harvest,[2],2.5,'water')
bank(furrow,[7],2.5,'water')
way(wheat,'willows','bridge',2.9,[harvest,-3.2,-4],[furrow,5.08,-4])
way(wheat,'reed','quaystep',2.2,[ford,-1,4],[harvest,-2,0])
way(wheat,'west','straight',2.8,[harvest,-17,3.86],[barley,-17,5])
way(wheat,'east','straight',2.6,[furrow,13,4.33],[lea,13,5.86])
house(wheat,'wheat_granary',[harvest,-12,-7],-20,9,8.1,3,'gable','mill sun mill',1.5,1.8)
house(wheat,'field_teahouse',[furrow,9,-6],-49,5.4,4.5,1,'shed','arcade shop')
house(wheat,'plow_smithy',[lea,19,9.3],-168,7.4,6.2,1,'sawtooth','mill loge',1)
fill(wheat,'barn',[barley,-18,8.4],163,7,6,1,'mill')
fill(wheat,'kiln',[furrow,19,-1],-67,5.3,6,1,'gate')
reach(wheat,[[-14,-26],[-1,-27],[7,-1],[16,26],[5,26],[-2,4]],-2.3,'条田灌渠')
frameAt(wheat,'田垄柳','nature.tree.willow.b',-7,0,3.2)
sight(wheat,[lea,11,7],[-9,-6],'nature.foregroundFrame.reedFront',13.6,0,9.3,[[-30,-18],[-32,17],6],'canopy')

// 路堤站。三孔拱洞横贯高架，中央穿行；站厅两端的双跑阶分别通向月台南北端。
const rail=precinct('rail_yard')
const hall=bed(rail,'hall',0,'street',[[-11,-12],[-6,-12],[-6,13],[-15,13],[-17,7],[-17,1],[-11,1]],lane,[0,3])
const track=bed(rail,'express',4.5,'bridge_deck',[[4,-16],[13,-16],[13,15],[4,15]],'granite',[],1)
const westPort=bed(rail,'subway',-1.5,'lane',[[-3,-3],[4,-3],[4,3],[-3,3]],wet,[0,2])
const depot=bed(rail,'freight',-1.5,'yard',[[13,-6],[22,-6],[24,4],[20,9],[13,9]],brick,[1,2])
way(rail,'entrance','straight',3.6,[westPort,-3,0],[hall,-6,0])
way(rail,'express','tunnel',4.1,[westPort,4,0],[depot,13,0],[],[track])
for(const u of [-1,1]){
  // 两端垂直接入台沿，缓弯连续转向，避免宽踏鼻在平台两侧相互穿出。
  const sweep=Array.from({length:15},(_,i):XY=>{
    const t=(i+1)/16
    return [-6+10*t,u*(8-2*Math.cos(Math.PI*t))]
  })
  way(rail,'concourse'+u,'dogleg',3.3,[hall,-6,6*u],[track,4,10*u],sweep)
}
way(rail,'luggage','ramp',2.6,[hall,-12,13],[track,5.86,15],[[-12,16],[-22,16],[-24,18],[-22,21],[5.86,21]])
bank(track,[1],0,'rail')
house(rail,'rail_station',[hall,-11,-5],89,11.8,8.5,2,'sawtooth','loge sun mill loge',1.2)
house(rail,'post_office',[hall,-15,7.5],111,7.6,6,2,'hip','sun shop rail',1)
house(rail,'freight_office',[depot,18,6.5],173,6.8,5.6,1,'shed','mill shop')
fill(rail,'signal',[depot,18,-4.6],-8,5,5,2,'loft')
frameAt(rail,'货场路灯','street.streetLight.gasLamp',-19,.84,17.1)
frameAt(rail,'车挡','street.streetLight.boundaryPost',-6,2.82,20)
frameAt(rail,'包裹灯','street.streetLight.gasLamp',6,3.73,20)
gate(rail,4,[track,7,-14],180,rail.lots[0]!)
gate(rail,5,[hall,-10,11],0,rail.lots[1]!)
frameAt(rail,'北站钟','street.civicMonument.clockPillar',6.65,4.5,-6.65)
frameAt(rail,'站台南灯','street.streetLight.post',12,4.5,4)
frameAt(rail,'时刻表','street.signage.posterColumn',-7.22,0,8.87)
reserve(track,10,-.3,2.96,6.6)
sight(rail,[hall,-8.85,1.75],[6,3.14],'nature.foregroundFrame.eaveCorner',-11,3.2,1.7,[[29,-21],[33,18],7])

// 旧站低庭。荒废站屋背后是排水道，最东一跨仍通向城外。
const old=precinct('east_old_station')
const apron=bed(old,'apron',0,'street',[[-19,-8],[-8,-11],[0,-8],[0,8],[-7,12],[-19,7]],wet,[0,4])
const watch=bed(old,'watch',1.5,'terrace',[[-8,-16],[6,-16],[8,-11],[0,-11],[-8,-14]],lane,[0,1])
const drain=bed(old,'drain',-2.4,'quay',[[4.5,-7],[10,-6],[10,7],[4.5,5]],wet,[0,2])
const east=bed(old,'east',-2.4,'landing',[[16,-6],[22,-5],[22,5],[16,7]],'riverPebble',[0,2])
way(old,'watch','straight',2.5,[apron,-4,-9.5],[watch,-4,-12.5])
way(old,'outfall','quaystep',3.6,[drain,4.5,1],[apron,0,1])
const viaduct=bed(old,'signal',1.5,'bridge_deck',[[10,-11],[16,-11],[16,7],[10,7]],wet,[],1)
bank(viaduct,[1,2,3],0,'rail')
way(old,'culvert','tunnel',3.1,[drain,10,1],[east,16,1],[],[viaduct])
way(old,'patrol','bridge',2.05,[watch,6.7,-11],[viaduct,12,-11],[[7.6,-13],[11,-13]])
frameAt(old,'巡轨灯','street.streetLight.post',10.85,1.5,-2.7)
frameAt(old,'旧站信号','street.streetLight.boundaryPost',13,1.5,5.6)
house(old,'old_station',[apron,-11,-6.6],-4,8.4,6,1,'sawtooth','mill window sun',1)
house(old,'drain_watchhouse',[watch,3,-13.5],-2,6.2,6.3,3,'hip','rail window')
house(old,'old_oil_kiosk',[apron,-6,8],-159,5.3,5.4,1,'shed','shop sun')
fill(old,'porter',[apron,-15,5],143,5.8,6,1,'cut')
fill(old,'pump',[drain,7,4.9],170,4.2,5,1,'mill')
gate(old,1,[east,22,1],90,old.lots[1]!)
reach(old,[[1,7],[17,5],[25,7],[24,15],[2,12]],-2.82,'旧站溢洪沟')
fill(old,'stores',[apron,-17,-1.6],78,5,5,1,'gate')
sight(old,[apron,-8,2],[10,1],'nature.foregroundFrame.archSpandrel',-11,3,6,[[29,-21],[34,18],3],'canopy')

// 西门。棱堡的巡道压在门洞之上；马厩、军械库与悬赏厅各开向独立的标高。
const hunt=precinct('hunters_gate')
const bailey=bed(hunt,'bailey',0,'yard',[[-11,-9],[6,-9],[12,-5],[12,5],[7,8],[-11,8]],lane,[1,3])
const guild=bed(hunt,'trophy',3,'terrace',[[-12,-20],[4,-20],[11,-16],[9,-14],[-12,-14]],lane,[0,1,3])
const parapet=bed(hunt,'patrol',6,'bridge_deck',[[-18,-18],[-13,-18],[-13,15],[-19,15],[-22,9],[-19,5],[-19,-8],[-22,-13]],'aldenPlinth',[],1)
const horses=bed(hunt,'stable',-1.5,'yard',[[-13,11],[5,11],[7,14],[4,18],[-13,18]],'cobble',[2,3])
const west=bed(hunt,'barbican',0,'landing',[[-25,-4],[-19,-4],[-19,4],[-25,4]],wet,[0,2])
way(hunt,'gate','tunnel',5.5,[west,-19,0],[bailey,-11,0],[],[parapet])
way(hunt,'guild','straight',4.1,[bailey,5,-9],[guild,0,-14])
way(hunt,'farrier','straight',3.6,[horses,-5,11],[bailey,-5,8])
way(hunt,'east','ramp',2.6,[horses,6.22,15.04],[bailey,12,5],[[13,16]])
way(hunt,'north','ramp',2.4,[guild,4,-20],[parapet,-13,-17],[[4,-24],[-12,-24],[-12,-17]])
bank(parapet,[4,5,6],0,'rail')
const lodge=house(hunt,'hunters_guild',[guild,-4,-16.1],0,10.4,6,2,'hip','rail sun rose',.85)
house(hunt,'gate_armory',[bailey,-8,-6],39,6.6,4,1,'flatTerrace','mill sun',.85)
house(hunt,'west_gate_stables',[horses,-4,16],173,9.1,5.4,2,'gable','mill loge mill',1.2)
house(hunt,'iron_gates',[bailey,-8,4.85],78,2,1.8,1,'shed','mill',0,.3)
fill(hunt,'maps',[bailey,7,-3.7],-66,6.1,6,2,'turret')
gate(hunt,3,[west,-25,0],-90,lodge)
for(const z of [-13,-4,5,13])frameAt(hunt,'雉堞界灯','street.streetLight.boundaryPost',-18.5,6,z)
frameAt(hunt,'旗台','street.streetLight.lanternPole',-14,6,2)
frameAt(hunt,'粮道哨灯','street.streetLight.post',-5,4.42,-23.1)
frameAt(hunt,'告示灯柱','street.signage.posterColumn',6,0,6)
frameAt(hunt,'猎队用水井','street.drainage.rainWell',-1,0,5)
frameAt(hunt,'北廊站灯','street.streetLight.boundaryPost',-11.08,5.34,-22)
frameAt(hunt,'议价告示','street.signage.posterColumn',3.75,0,-5.9)
sight(hunt,[bailey,-3,1],[-18,0],'nature.foregroundFrame.archSpandrel',1,4,4,[[-32,-24],[-31,20],7],'canopy')


// 炉前冷却架、揉面案与食堂分餐台。
reserve(steam,-13.39,8.19,2.28,1.04)
reserve(steam,-7.57,12.02,2.16,1.02)
reserve(steam,-15.4,12.61,2.86,1.19)
reserve(steam,-6.83,14.81,3.52,1.08)
reserve(bake,-11.56,6.62,2.47,.91)
reserve(bake,-17.54,10.35,1.52,1.73)
// 学院夹道两侧课桌。井边的担架道在洗廊与叠巾台之间。
reserve(courtWalk,4.86,4.69,3.06,1.11)
reserve(courtWalk,4.93,8.82,3.37,1.02)
reserve(courtWalk,-.36,9.49,2.02,.86)
reserve(courtWalk,-5.99,9.9,.88,1.23)
reserve(courtWalk,-2.01,9.9,.88,1.18)
reserve(courtWalk,-3.56,4.57,2.74,1.21)
reserve(quad,-4.81,1.55,3.64,2.61)
reserve(quad,-4.84,7.83,3.1,1.12)
reserve(quad,5.48,8.19,3.24,1.02)
frameAt(dorm,'担架门侧灯','street.streetLight.doorLamp',8.86,2.54,12.98,0)
reserve(quad,4.84,4.68,2.91,1.46)
reserve(quad,-.38,-3.96,4.65,1.06)
// 候车长椅、猎具交还台与练习靶。
reserve(hall,-12.04,5.87,.81,2.43)
frameAt(rail,'候车座旁时刻牌','street.signage.posterColumn',-9.07,0,6.12)
reserve(bailey,-3.61,-3.64,2.69,1.03)
reserve(bailey,1.44,-3.99,1.49,1.24)
reserve(bailey,-2.84,4.19,3.12,1.04)
reserve(bailey,-7.46,-3.49,2.56,.79)
reserve(bailey,.21,5.62,.63,2.04)
// 供灯台、唱经台、请柬廊和街边文书案。
reserve(fan,-4.1,7.05,2.06,1.26)
reserve(fan,-3.78,8.58,.82,.67)
reserve(fan,3.78,8.58,.82,.67)
reserve(dial,3.92,1.85,1.42,.77)
reserve(coach,2.83,14.59,2.53,.94)
reserve(coach,3.7,18.33,1.74,1.54)
reserve(quill,-8.86,-2.17,2.47,1.03)

// 过磅台、吊架、田埂秤和旧站轮轴台。
reserve(race,-.98,-5.32,1.72,2.08)
reserve(race,6.36,-5.32,1.66,1.51)
reserve(race,8.53,-5.49,2.02,.82)
reserve(lea,14.87,8.53,1.66,.86)
reserve(apron,-5.9,5.06,1.01,2.18)
reserve(apron,-10.9,-1.94,2.76,1.14)
reserve(apron,-12.4,3.82,1.47,2.41)

// 城外坐标。内环绕开教堂基座，外环沿粮道折向西门；桥路均接在对应街区的可走边上。
road([fan,-9.26,8.68],[curve,24,-4],3.2,[[-14,13],[-25,13],[-31,6],[-34,-10]])
road([arcade,-19.38,-11.19],[steam,-12.55,16],2.8,[[-84,-28],[-86,-35]])
road([fan,9.26,8.68],[quill,-20,-.3],2.6,[[15,13],[25,13],[33,1]])
road([drive,0,25],[quill,-5.76,-5.43],2.7,[[53,-28],[50,-16],[51,-9]])
road([palm,0,23],[lottery,3.67,-17.33],3.1,[[2,30],[9,35]],'fan')
road([apse,-14,-11.05],[scribe,16.03,7.79],2.8,[[-19,-13],[-22,-24],[-4,-39],[-1,-48]])
road([school,19,-11],[courtWalk,-12,-6],3.3,[[-42,-76],[-34,-69]])
road([coach,-10.68,15.74],[scribe,16.27,-6.75],3,[[35,-50],[17,-74],[1,-75]])
road([cellar,1,13],[chalk,-13,-12],3.4,[[-61,18],[-74,31]])
road([tavern,-21,2],[mess,19.08,8.92],3.6,[[-25,63],[-36,69]])
road([bake,-11,12.4],[quad,11.76,8.43],2.9,[[-72,85],[-40,103],[-44,125],[-50,131]])
road([south,-6,15.45],[race,4.24,-12.83],4.2,[[1,87],[23,97]])
// 宿舍出桥先缓拱，留足下层食堂坡道的桥腹净高，再降到过磅台。
const flourBridge=road([roof,10,10.3],[grist,-23.85,12.86],2.8,[[-38,134],[-15,137]],'bridge')
flourBridge.centerline[1]!.y=3.55
road([oven,-14,1.7],[sluice,9.22,18.04],2.9,[[-100,-61],[-112,-53]])
road([bake,-16.11,13.33],[lea,26.5,7],3,[[-89,76],[-94,55],[-98,47]],'bridge')
road([quill,-11.97,2.15],[hall,-6,-11.7],2.7,[[49,10],[53,26],[68,45],[69,52],[68,56]])
road([lamps,21,1],[hall,-9.3,-12],2.65,[[36,63],[44,54],[53,50],[62.7,53]])
road([court,14.16,-6.42],[apron,-19,2.95],2.5,[[81,-14],[94,-11],[99,14]],'arc')
road([curve,-24,-3],[bailey,12,2],2.8,[[-99,-15],[-109,-10]],'arc')
road([sluice,4,21],[guild,7.52,-17.99],3,[[-119,-43],[-115,-36]])
road([furrow,6,-15.14],[horses,-11.72,18],2.7,[[-124,19],[-140,12]])
// 外裙补齐条田至宿舍的粮车环线，铁道侧由站场直达旧站低庭。
road([lea,12.11,9.89],[porch,-2.28,21.23],3.6,[[-113,74],[-100,101],[-96,138],[-79,144]])
road([depot,22.79,-2.03],[apron,-10.74,10.44],2.8,[[102,63],[107,44],[117,32]])
layout.civilization=ring([[-156,-84],[-139,-99],[-88,-95],[-39,-86],[-18,-83],[10,-85],
  [60,-91],[87,-78],[110,-39],[150,-16],[150,11],[150,22],[143,40],[110,84],[88,109],[50,144],
  [23,143],[-9,148],[-75,148],[-108,124],[-154,67],[-161,32],[-153,-12],[-157,-53]])
layout.overview=cityOverview(layout)
export default layout
