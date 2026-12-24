// 卡尔莫 · 三条岩架夹一条沉轨。下列尺寸均为米，平面点按 (x,z) 书写。
// 每段街面、门向、梯口、井位均独立定点；这里只把量尺转换到空间契约。
import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import type { CityLayoutV4, Connection, DistrictLayout, Lot, Ring, Surface, V3 } from '../../space3d/types.ts'
import { lerp, translated, samplePolyline } from '../../space3d/connection.ts'
import { area, onSurface, planar } from '../../space3d/polygon.ts'
import { cityOverview } from '../../space3d/projection.ts'

type Point = [number,number]
type End = [Surface,number,number]
type Flight = 'straight'|'arc'|'dogleg'|'switchback'
const districts: CityLayoutV4['districts'] = {}
const roads: Connection[] = []
const plate='kalmorFloorPlate', basalt='kalmorBasaltCol', clinker='laneKalmor'
const block='arch.rowhouseNarrow.s2.w5', yard='arch.backyardWorkshop.shedYard.s8'
const wedge='arch.cornerBuilding.acuteWedge.s9', corner='arch.cornerBuilding.chamfer.s9'
const turret='arch.cornerBuilding.turret.s9', loft='arch.rowhouseNarrow.s3.w4'
const rad=(deg:number)=>deg*Math.PI/180
const ring=(points:Point[]):Ring=>points.map(([x,z])=>({x,z}))
// 断层沿走向分段落到公共地床。数字是各段脊顶的本区标高，断口留给厂院和出谷线路。
type Seam = [Point,...[number,number,number][]]
const seams:Record<string,Seam[]>={
  basalt_upper:[
    [[-39,18],[-29,4,6],[-31,-13,12],[-16,-29,16],[8,-33,12]],
    [[26,-31],[38,-17,8],[47,-14,4]]
  ],
  axis_precinct:[
    [[-39,-16],[-22,-24,11],[-8,-35,19],[12,-31,15],[24,-24,10]],
    [[34,8],[24,21,4],[21,36,7]]
  ],
  seven_works:[
    [[-48,-14],[-28,-19,5],[-20,-32,9]],
    [[16,-34],[28,-25,12],[43,-19,6]],
    [[-36,13],[-23,26,7],[-19,41,3]],
    [[-11,39],[3,35,7],[16,33,6],[24,28,4]]
  ],
  glass_quarter:[
    [[-47,-14],[-32,-21,9],[-19,-34,13]],
    [[11,31],[29,23,6],[40,21,4]],
    [[29,-36],[33,-22,11],[46,-5,7]]
  ],
  blacksmoke:[
    [[-33,-16],[-21,-24,6],[-14,-37,9]],
    [[10,-32],[27,-20,13],[42,-18,5]],
    [[-36,13],[-29,26,8],[-12,37,5]]
  ],
  clockwork_row:[
    [[-34,13],[-24,23,9],[-6,30,6],[7,42,4]],
    [[-7,-31],[11,-25,7],[24,-30,12],[38,-21,8]]
  ],
  forge_hammers:[
    [[-45,11],[-32,-7,10],[-28,-28,15],[-7,-33,12],[4,-42,6]],
    [[17,37],[11,24,6],[-8,27,3]]
  ],
  ash_market:[
    [[-45,-21],[-29,-24,9],[-17,-35,5]],
    [[24,-41],[23,-24,13],[37,-13,7]],
    [[-43,12],[-31,26,4],[-29,39,6]]
  ],
  ore_rails:[
    // 双向出车，东端留通向矿门的喇叭口，月台上方是北侧卸货场。
    [[-43,-16],[-31,-27,8],[-13,-33,12],[7,-37,8],[27,-30,5]],
    [[24,-24],[35,-17,7],[47,-13,3]],
    [[40,10],[27,15,4],[18,27,2]],
    [[-36,8],[-27,23,6],[-9,32,3]]
  ],
  slag_slums:[
    [[-41,-12],[-26,-20,5],[-17,-31,11]],
    [[17,-34],[33,-16,10],[46,-14,5]],
    [[41,15],[24,26,14],[4,32,11],[-6,39,7]]
  ],
  doll_alleys:[
    // 北边吊笼、东西出巷避开山脊，南侧工棚后有一道低岗。
    [[-41,-11],[-25,-18,9],[-11,-25,4]],
    [[15,-38],[23,-23,11],[37,-14,7]],
    [[-38,23],[-18,30,7],[1,35,3],[19,30,6],[34,19,4]]
  ],
  proving_grounds:[
    [[-40,24],[-35,3,11],[-43,-11,15],[-23,-23,12],[-13,-40,7]],
    [[22,-29],[32,-12,7],[42,-8,3]]
  ],
  geothermal_springs:[
    // 两岸向南分开，泉眼后压高，顺冷水出口逐级放低。
    [[-42,-27],[-26,-25,5],[-10,-31,10],[9,-40,6]],
    [[-39,1],[-30,12,6],[-27,23,3],[-15,36,1]],
    [[29,-37],[35,-20,8],[46,-11,4]],
    [[33,29],[20,35,3],[5,33,1]]
  ],
  crater_slope:[
    // 主峰只压在采样台背后。两翼是不对称的露采面，西南切开运矿口。
    [[-36,4],[-25,-9,7],[-28,-24,13],[-16,-33,18],[-3,-39,22],[16,-34,17],[27,-27,12]],
    [[46,-12],[34,1,9],[29,17,5],[38,31,3]],
    [[-23,34],[-9,40,4],[10,39,2]]
  ],
  lava_gate:[
    // 岩沟沿南北延伸，门外侧压低，给吊桥和闸楼留出完整天际线。
    [[-41,-11],[-23,-20,8],[-16,-33,12],[-8,-45,5]],
    [[22,-37],[36,-24,6],[42,-10,2]],
    [[42,8],[33,21,4],[26,39,7]],
    [[-43,17],[-26,22,5],[-16,33,9],[1,38,4]]
  ]
}
const height=(s:Surface)=>s.elevation.kind==='flat'?s.elevation.y:0
const end=([s,x,z]:End)=>({surface:s.id,at:{x,y:height(s),z}})
const link=(id:string,kind:Connection['kind'],from:Connection['from'],to:Connection['to'],width:number):Connection=>
  ({id,kind,from,to,width,centerline:[from.at,to.at],clearance:2.25})

// 按实长排踏步。每段折线可指定转台入口/出口，超长直跑把多余进深分给休息坪。
function flight(c:Connection,via:V3[]=[],bow=0){
  const start=c.from.at,finish=c.to.at
  const rise=finish.y-start.y, n=Math.max(Math.ceil(Math.abs(rise)/.18-1e-6),Math.floor(Math.abs(rise)*6+.001))
  const anchors=[start],landings:NonNullable<Connection['landings']>=[]
  const rest=(at:V3)=>landings.push({at,size:{x:Math.max(1.3,c.width),z:1.3}})
  for(const b of [...via,finish]){
    const a=anchors.at(-1)!,steps=Math.round(Math.abs((b.y-a.y)*n/rise)),length=planar(a,b)
    if(!steps){rest(lerp(a,b,.5));anchors.push(...samplePolyline([a,b]).slice(1));continue}
    const breaks=Math.ceil(steps/16)-1
    const depth=(length-breaks*1.3)/steps
    const tread=depth<=.34?depth:.31
    const extra=length-tread*steps
    let run=0
    for(let i=1;i<=steps;i++){
      if((breaks&&i>1&&Math.floor((i-1)*(breaks+1)/steps)!==Math.floor((i-2)*(breaks+1)/steps))||
        (!breaks&&extra>1e-6&&i===Math.ceil(steps/2))){
        const len=extra/Math.max(1,breaks)
        const p={...lerp(a,b,(run+len)/length),y:anchors.at(-1)!.y}
        if(len>=1.2)rest(lerp(anchors.at(-1)!,p,.5))
        anchors.push(...samplePolyline([anchors.at(-1)!,p]).slice(1));run+=len
      }
      run+=tread
      const p=lerp(a,b,run/length),k=bow*Math.sin(Math.PI*i/steps)/length
      anchors.push(i===steps?b:{x:p.x+(b.z-a.z)*k,z:p.z-(b.x-a.x)*k,y:a.y+(b.y-a.y)*i/steps})
    }
  }
  c.steps={anchors,riser:Math.abs(rise/n),tread:planar(anchors[0]!,anchors[1]!)}
  c.centerline=samplePolyline(anchors)
  if(landings.length)c.landings=landings
  return c
}
function district(slug:string,x:number,z:number,y:number,bands:number[]){
  const id='kalmor.d.'+slug,low=Math.min(...bands)-2.4
  const d:DistrictLayout={id,origin:{x,y,z},bands,surfaces:[],connections:[],lots:[],gates:[],
    views:[],framing:[],backdrop:[],spawn:{surface:'',at:{x:0,y:0,z:0},facing:0}}
  districts[id]=d
  function floor(key:string,h:number,kind:Surface['kind'],material:string,pts:Point[],holes:Point[][]=[]){
    const outline=ring(pts)
    if(area(outline)<0)outline.reverse()
    const s:Surface={id:id+'.s.'+key,kind,material,outline,holes:holes.map(ring),elevation:{kind:'flat',y:h},
      layer:bands.filter(b=>b<h).length,edge:outline.map(()=>({kind:'open'}))}
    d.surfaces.push(s)
    return s
  }
  function join(key:string,kind:Connection['kind'],a:End,b:End,width:number,mids:V3[]=[]){
    const c=link(id+'.c.'+key,kind,end(a),end(b),width)
    c.centerline.splice(1,0,...mids)
    if(kind==='lift')c.machine={kind:'cage',stops:[c.from.at.y,c.to.at.y]}
    d.connections.push(c)
    return c
  }
  function stairs(key:string,kind:Flight,a:End,b:End,width:number,bow=0,mids:V3[]=[]){
    return flight(join(key,kind,a,b,width),mids,bow)
  }
  // 地块正面中点即门槛。封闭填充屋、非入内地标和实门分别装配。
  function house(key:string,s:Surface,x:number,z:number,deg:number,w:number,depth:number,stories:number,
    roof:string,bays='BI',infill?:string){
    const y=height(s),yaw=rad(deg),sn=Math.sin(yaw),cs=Math.cos(yaw)
    const home=key.startsWith('p.'),solid=key==='chimney_trio'||key==='lava_gate'
    const owner=infill?id+'.infill.'+key:home?'kalmor.'+key:'kalmor.b.'+key
    const offset=(u:number,v:number)=>({x:x+cs*u+sn*v,z:z-sn*u+cs*v})
    const footprint=[offset(w/2,0),offset(-w/2,0),offset(-w/2,-depth),offset(w/2,-depth)]
    const threshold={x,y,z},outside={...offset(0,1.17),y}
    const skins:Record<string,string>={B:'BasaltBay',I:'IronArcade',G:'GlassKiln',S:'SmokeDoor'}
    const lot:Lot={owner,footprint,base:{y,plinth:y-low},yaw,stories,
      hookId:infill??(home?hookIdForProperty(owner):hookIdForBuilding(owner)),
      roof:'arch.roofModule.'+roof+'.w'+(w<8?6:w<11?9:12),
      facade:{edge:0,bays:infill?[infill]:[...bays].map(b=>'arch.facadeBayRegional.kalmor'+skins[b]+'.w45')}}
    if(solid)lot.workface=[{at:threshold,front:outside}]
    else if(!infill)lot.door={threshold,outside,facing:yaw,room:primaryRoomId(owner),surface:s.id}
    d.lots.push(lot)
  }
  function fill(key:string,s:Surface,x:number,z:number,deg:number,w:number,depth:number,model:string,stories=2){
    house(key,s,x,z,deg,w,depth,stories,'shed','',model)
  }
  function frame(asset:string,s:Surface,x:number,z:number,angle=0,dy=0,kind='street'){
    d.framing.push({asset,at:{x,y:height(s)+dy,z},yaw:rad(angle),kind})
  }
  function vista(a:End,[x,z]:Point,note:string,ridge:[Point,Point],top:number,style='concave'){
    const {at,surface}=end(a),angle=Math.atan2(at.x-x,at.z-z)
    d.spawn={at,surface,facing:Math.atan2(x-at.x,z-at.z)}
    d.views.push({id:id+'.v.approach',at,angle,note})
    // 主峰在近层玄武岩背后，为反向镜头和坡顶采样台留出一层低谷。
    const [left,right]=ridge
    const dx=right[0]-left[0],dz=right[1]-left[1],length=Math.hypot(dx,dz)
    const outward=Math.sign(left[0]*dz-left[1]*dx)/length
    const crest=(t:number,r:number):Point=>[left[0]+dx*t+dz*outward*r,left[1]+dz*t-dx*outward*r]
    const gap=14+top*.72
    const spine=[crest(0,gap+6),crest(.31,gap),crest(.72,gap+3),crest(1,gap-2)]
    for(const [i,h] of [top*.74,top,top*.83].entries()){
      const face=[style,'overhang','convex'][i]
      d.backdrop.push({kind:'cliff',ring:ring(spine.slice(i,i+2)),height:h,style:'nature.cliffFace.'+face+'.h24'})
    }
    // 两点一段，不从末端连回首端。坡面、路线净空和贴崖细节使用同一份采样。
    for(const [origin,...segments] of seams[slug]!){
      let start=origin
      for(const [j,[u,v,h]] of segments.entries()){
        const end:Point=[u,v]
        const face=h<5?'blackwellShale':h<9?'strataRock':
          'nature.cliffFace.'+(['ledge','convex','concave','overhang'][(j+segments.length)%4])+'.h12'
        d.backdrop.push({kind:'cliff',ring:ring([start,end]),height:h,style:face})
        start=end
      }
    }
    // 边带同标高敞开。外崖一直落到谷床，共边从上台精确收口至下台。
    for(const s of d.surfaces){
      if(['roof_walk','catwalk','bridge_deck'].includes(s.kind))continue
      s.edge=s.outline.map((p,i)=>{
        const q=s.outline[(i+1)%s.outline.length]!,k=.001/planar(p,q)
        const tests=[.1,.5,.9].map(t=>({x:p.x+t*(q.x-p.x)+(q.z-p.z)*k,z:p.z+t*(q.z-p.z)+(p.x-q.x)*k}))
        const h=height(s),adj=d.surfaces.filter(t=>t!==s&&tests.some(p=>onSurface(t,p))).map(height)
        if(adj.some(v=>v>=h))return {kind:'open'}
        const drop=h-Math.max(low,...adj)
        if(!adj.length&&s.material===clinker&&i%3===1)return {kind:'skirt',drop,style:'strataRock'}
        return {kind:'retain',drop,style:drop<=2.4?'arch.retainWallRegional.kalmor.h24':'arch.retainWallRegional.kalmor.h48'}
      })
    }
    return d
  }
  return {floor,stairs,join,house,fill,frame,vista,gates:d.gates}
}

// 北崖。铜门居中，柱廊东西两段错一层；南面看台的开口对向七厂。
{
  const {floor,house,fill,stairs,vista,frame}=district('basalt_upper',-40,-92,16.5,[0,1.8,3.6])
  const ledge=floor('overlook',0,'street',basalt,[[-20,2],[-10,2],[-6,4],[11,4],[16,3],[21,3],[21,8],[9,9],[3,12],[-6,12],[-15,9],[-20,7]])
  ledge.holes.push(ring([[-6.24,10.12],[-2.02,10.12],[-2.02,10.84],[-6.24,10.84]]))
  const gallery=floor('colonnade',1.8,'terrace','granite',[[-15,-6],[-8,-9],[-4,-9],[-4,-3],[8,-3],[8,-7],[14,-7],[19,-4],[19,0],[11,1],[-6,1],[-10,-1],[-15,-1]])
  const crown=floor('lintel',3.6,'landing',plate,[[-4,-11],[8,-11],[8,-6],[-4,-6]])
  house('notary_ember',gallery,-14,-3.5,74,6.6,6,2,'mansard','IB')
  house('whiteday_chapel',gallery,17,-3,-70,5.5,5.7,2,'gable','B')
  house('p.basalt_mansion',crown,1,-10,0,11.5,6.5,3,'hip','BIB')
  fill('registry',ledge,-10.6,8,164,6.6,4.3,block)
  fill('porch',ledge,12,8.5,-166,6.5,4.7,corner)
  stairs('registry_arc','arc',[ledge,-12,2],[gallery,-12,-1],2.5,-.39)
  stairs('fan','arc',[ledge,7,4],[gallery,7,1],3.2,.46)
  stairs('bronze','straight',[gallery,1,-3],[crown,1,-6],3.7)
  frame('nature.rockSet.basaltColumns',ledge,-5,11.9,23)
  frame('street.drainage.heatGrate',ledge,3,10.7)
  frame('street.civicMonument.clockPillar',gallery,-6,-5,30)
  frame('street.streetLight.minerLamp',ledge,18,7.5)
  vista([ledge,-3,8.4],[-2,1],'柱廊下烟海漫过扶墙，宅邸铜门后露出火口。',[[-34,-23],[36,-30]],10,'ledge')
}

// 主轴中庭，两条货坡在外缘折回。铜环沟贯穿主阶前的平台。
{
  const {floor,house,fill,join,stairs,frame,vista}=district('axis_precinct',28,-96,16.5,[0,4.5,-1.5])
  const apron=floor('dial',0,'plaza',plate,[[-18,5],[18,5],[18,10],[10,10],[8,14],[4,14],[4,10],[-4,10],[-4,15],[-10,15],[-12,11],[-18,11]])
  const hall=floor('sanctum',4.5,'terrace',basalt,[[-18,-13],[-10,-13],[-6,-15],[6,-15],[9,-12],[18,-12],[18,-6],[6,-6],[5,-5.7],[-5,-5.7],[-7,-6],[-18,-6]])
  const trench=floor('teeth',-1.5,'pit','bronze',[[-4,12.7],[4,12.7],[4,16],[9,16],[9,19],[5,20],[-8,20],[-10,17],[-4,16]])
  house('axis_cathedral',hall,0,-12,0,15,10.5,3,'dome','IBBI')
  house('gear_drafting_hall',apron,-13.4,10,173,8,5.7,2,'hip','IS')
  house('brass_canteen',apron,13.2,9.5,-155,7.5,6,1,'shed','IG')
  fill('bellows',hall,-13,-11.8,9,6,6,loft,3)
  fill('sexton',hall,13,-11,-13,7.4,5.4,corner)
  stairs('tooth','straight',[trench,0,12.7],[apron,0,10],3)
  stairs('procession','straight',[apron,0,5],[hall,0,-5.7],5.8,0,[
    {x:0,y:1.5,z:2.3},{x:0,y:1.5,z:1},{x:0,y:3,z:-1.7},{x:0,y:3,z:-3}])
  for(const sign of [-1,1]){
    frame('street.streetLight.minerLamp',apron,sign*16,2.65,180,1.58)
    frame('street.streetLight.post',hall,sign*22,-2.7,0,-1.4)
    frame('street.drainage.heatGrate',hall,sign*13,-3.5,0,-.56)
    join(sign<0?'west_haul':'east_haul','ramp',[apron,sign*6,5],[hall,sign*10,-6],2.3,[
      {x:sign*6,y:.39,z:1.7},{x:sign*23,y:2.4,z:1.7},{x:sign*23,y:3,z:-3.4},
      {x:sign*10,y:4.2,z:-3.4}])
  }
  frame('street.civicMonument.scaleStatue',apron,5.6,13)
  frame('street.streetLight.post',apron,-6,14)
  frame('street.drainage.heatGrate',trench,6.5,17)
  frame('street.streetLight.minerLamp',hall,-7,-7)
  vista([apron,-.45,7.6],[.35,-9],'齿轮沟上三跑主阶汇入齿穹，东北炉光透过轴心。',[[-32,-31],[35,-29]],16)
}

// 办公翼悬在拆解庭北边，货道沿南墙斜上至吊台。
{
  const {floor,house,fill,stairs,join,frame,vista}=district('seven_works',-44,-44,7.5,[0,3,-3])
  const works=floor('yard',0,'yard','basalt',[[-21,-1],[-9,-1],[-8,1],[9,1],[9,-2],[21,-2],[21,4],[15,7],[5,7],[4,5],[-9,5],[-12,9],[-21,9]])
  const board=floor('vote',3,'terrace',basalt,[[-18,-12],[-9,-15],[6,-15],[10,-12],[17,-12],[17,-6],[-8,-6],[-12,-8],[-18,-8]])
  const lab=floor('sump',-3,'pit',clinker,[[-9,12],[5,12],[9,13],[12,10],[18,10],[19,16],[11,18],[-9,18]])
  house('seven_hall',board,0,-12,0,12,7.2,2,'mansard','IBI')
  house('doll_lab',lab,-3,16,180,8.6,4,1,'flatTerrace','IG')
  house('slag_assay_lab',works,-15,7.4,161,8,6.5,1,'sawtooth','SI')
  fill('wages',board,-13,-11,16,7,6,turret,3)
  fill('pour',works,-13.65,0,0,8.3,5.6,yard,1)
  fill('locker',works,14,-1,0,6,4.5,block)
  stairs('seven','straight',[works,-1,1],[board,-1,-6],3.6)
  stairs('cellar','straight',[works,2,5],[lab,2,12],2)
  join('derrick','lift',[works,12,7],[lab,12,10],2.4)
  join('haul','ramp',[lab,-9,17.5],[works,-21,6],2.4,[{x:-24,y:-1.5,z:19},{x:-25,y:-.45,z:7}])
  frame('street.tradeSet.oreCart.m',works,-9,3,62)
  frame('street.streetLight.minerLamp',lab,-17,19.2,0,.8)
  frame('street.streetLight.post',works,-25.4,12,0,-.9)
  frame('street.tradeSet.unloading',lab,16,14,-70)
  frame('street.tradeSet.grainScale',board,10,-10)
  frame('street.streetLight.minerLamp',board,-8,-7)
  frame('street.drainage.heatGrate',works,8,4)
  vista([works,-7,3.31],[.3,-1.21],'从锅炉排气口看向北阶，化验室的回水罐在右侧冒出白汽。',[[-32,-25],[28,-28]],17,'convex')
}

// 窑列按工序由西向东，背后冷却廊横跨两只窑顶。
{
  const {floor,house,fill,stairs,join,frame,vista}=district('glass_quarter',30,-46,7.5,[0,1.8,4.2])
  const hot=floor('firing',0,'street',clinker,[[-23,-3],[-15,-4],[7,-4],[10,-1],[8,2],[-1,2],[-7,4],[-18,4],[-23,2]])
  const sand=floor('quartz',1.8,'yard','sandstone',[[13,-7],[23,-7],[25,-3],[25,5],[20,7],[13,4]])
  const cold=floor('anneal',4.2,'roof_walk','granite',[[-18,4],[0,4],[5,5],[8,7],[8,10],[-7,10],[-11,8],[-18,8]])
  house('glassworks_great',hot,-9,-3,0,15,9,2,'sawtooth','GGSG')
  house('seal_mint',hot,-21,-.5,87,6,5.6,3,'hip','BI')
  house('quartz_sand_depot',sand,18,-5,10,7,7,2,'shed','GS')
  fill('mould',hot,4.65,-3,0,5,6.6,corner)
  fill('salt',sand,23.5,1,-90,5,4.3,block)
  stairs('flux','straight',[hot,10,-1],[sand,13,-1],2.9)
  join('rungs','ladder',[hot,-14,4],[cold,-14,4],1.2)
  stairs('blower','straight',[sand,14,4.43],[cold,8,8],2.1)
  frame('street.tradeSet.lanternRack',hot,-1,1.7,170)
  frame('street.tradeSet.cornerClutter',cold,4,8)
  frame('street.streetLight.post',cold,-6,9.4)
  frame('street.streetLight.minerLamp',sand,22,4)
  vista([hot,3.6,.49],[-4.9,-2.66],'琥珀窑眼沿砂行延至铅印坊塔，远处是主轴齿穹。',[[-31,-18],[30,-21]],12,'overhang')
}

// 三炉脚夹一条地窖巷；检修桥横切炉道，低巷从桥腹下通过。
{
  const {floor,house,fill,stairs,join,frame,vista}=district('blacksmoke',-10,0,7.5,[0,-3,3])
  const tap=floor('taphouse',0,'lane',basalt,[[-5,-13],[6,-13],[6,-3],[9,-2],[9,1],[2,1],[0,-1],[-5,-1]])
  const foot=floor('stacks',0,'street',plate,[[-17,1],[-10,1],[-7,-1],[0,-1],[0,3],[-5,4],[-11,6],[-17,5]])
  const cell=floor('cellar',-3,'lane',clinker,[[4,1],[9,1],[9,9],[4,11],[1,10],[1,6],[4,6]])
  const den=floor('vault',-3,'pit',basalt,[[1,13],[11,13],[14,15],[11,18],[-1,18],[-3,15]])
  const flue=floor('flue',3,'catwalk',plate,[[9,-2],[17,-2],[17,3],[11,3],[11,7],[9,7]])
  house('chimney_trio',foot,-10,1.7,0,9,8,5,'flatTerrace')
  house('smoke_tavern',tap,5,-7,-89,8.5,6.2,2,'mansard','SS')
  house('darkroom_lets',den,5,17.7,180,7,2.3,1,'shed','B')
  house('ash_blackmarket',flue,14,-1,0,5,4,1,'shed','S')
  fill('stokers',foot,-11,5,171,6,5,block)
  fill('grate',tap,-3.7,-10,90,4.6,4.8,yard,1)
  stairs('casks','straight',[foot,-6,4.333],[cell,1,8],1.9)
  join('barrels','tunnel',[cell,6,10.2],[den,6,13],2.4)
  join('ladder','ladder',[tap,9,0],[flue,9,0],1.2)
  join('inspection','bridge',[foot,-2.6,3.52],[flue,9,5],1.7).under=[cell.id]
  frame('nature.foregroundFrame.archSpandrel',tap,-2,-8.8,160,4)
  frame('street.drainage.heatGrate',cell,7,3)
  frame('street.streetLight.minerLamp',den,11,15)
  frame('street.streetLight.post',foot,-15,4)
  vista([tap,1.2,-5.8],[-5.4,-3.3],'烟道从出铁口上方接向酒馆，顺着铸模旁的短轨可见地窖入口。',[[-26,24],[26,27]],9,'cave')
}

// 骑楼沿崖缘弯折，沿街作业间与学院由内外两条楼梯相接。
{
  const {floor,house,fill,stairs,frame,vista}=district('clockwork_row',-64,-6,7.5,[0,1.5,-1.5])
  const bend=floor('escapement',0,'street',plate,[[-19,-6],[-13,-6],[-7,-3],[-5,0],[3,2],[11,2],[11,7],[3,7],[-8,5],[-14,1],[-19,-1]])
  const school=floor('arcade',1.5,'terrace',basalt,[[-5,-8],[4,-9],[12,-6],[13,-2],[10,-.7],[1,-.7],[-5,-2.7]])
  const guns=floor('muzzle',-1.5,'lane','wetCobble',[[13.7,1],[17,0],[22,2],[22,8],[17,10],[13.7,8]])
  house('guild_academy',school,3,-6,0,10.7,7.7,3,'hip','BIB')
  house('prosthetic_atelier',bend,-10.5,-3,-23,6.8,4.9,2,'gable','GI')
  house('gun_foundry',guns,17.7,1.8,4,8,6.2,2,'sawtooth','SG')
  house('p.artisan_loft',bend,-2,5.7,170,6,6,3,'mansard','II')
  fill('spools',bend,6,6.5,180,6,4,block)
  fill('engraver',bend,-17,-5.4,0,4,5,loft,3)
  stairs('portico','arc',[bend,6,2],[school,6,-.7],2.6,.37)
  stairs('lock','straight',[bend,11,5],[guns,13.7,5],2.3)
  frame('nature.foregroundFrame.eaveCorner',guns,19.7,1.8,90,3.6)
  frame('street.civicMonument.clockPillar',bend,-6,3.6,120)
  frame('street.streetLight.post',school,10,-4)
  vista([guns,16.61,5.64],[12.51,1.93],'铸铁骑楼外的钟牌引向弯街尽头的蒸汽锤房。',[[-31,-20],[24,-19]],13)
}

// 西翼蒸汽锤台。背坡的两跑梯有水平转角，提灯栈道在高处挑出。
{
  const {floor,house,fill,stairs,frame,vista}=district('forge_hammers',-96,-40,7.5,[0,2.4,-2.4])
  const lip=floor('hammer',0,'yard',plate,[[-15,-5],[-9,-5],[-6,-1],[2,-1],[2,-5],[9,-5],[9,-2],[16,-2],[16,3],[5,3],[2,6],[-5,6],[-9,3],[-15,3]])
  const lights=floor('lamp',2.4,'platform','brick',[[-5,-11],[5,-14],[14,-12],[14,-9.5],[2,-9.5],[2,-5.5],[-5,-5.5]])
  const terrace=floor('row',-2.4,'lane',clinker,[[-15,10.5],[-4,10.5],[-4,15],[-12,16],[-17,14]])
  house('lamp_works',lights,5,-11,0,10,6,2,'sawtooth','GSG')
  house('bellows_tavern',lip,-12,-4,27,7,6,2,'gable','IS')
  house('p.worker_row',terrace,-10,14.5,-174,7,4,2,'shed','SB')
  fill('press',lip,8,2.54,180,8.37,5,yard,1)
  fill('quench',lip,-13,2.5,180,5,5,corner)
  stairs('spark','straight',[lip,-2,-1],[lights,-2,-5.5],3.2)
  stairs('shift','dogleg',[lip,-3,6],[terrace,-4,12.5],2,0,[
    {x:-1.8,y:-1.2,z:7.8},{x:-1.8,y:-1.2,z:12.5}])
  frame('street.tradeSet.cartRepair',lip,-12.4,.91,20)
  frame('street.streetLight.minerLamp',terrace,-14,12)
  frame('street.tradeSet.lanternRack',lights,11,-10)
  vista([lip,9.24,.61],[4.21,-3.11],'铁砧边飞溅的火星映亮灯桩，北向柱廊高出蒸汽。',[[-26,-21],[26,-24]],15,'ledge')
}

// 灰篷环抱三角摊坑，南端狭桥抬头正见旅馆。
{
  const {floor,house,fill,stairs,join,frame,vista}=district('ash_market',60,0,7.5,[0,-1.8,1.8])
  const plaza=floor('press',0,'plaza','wetCobble',[[-18,-6],[-13,-10],[-3,-10],[11,-5],[11,0],[1,0],[-10,-3],[-12,6],[-18,6]])
  const inn=floor('balcony',1.8,'terrace',basalt,[[14,-6],[21,-7],[22,6],[17,12],[11,10],[14,0]])
  const stall=floor('stalls',-1.8,'pit',clinker,[[-9,1],[-1,3],[9,3],[7,8],[0,14],[-9,10]])
  const bridge=floor('head',0,'landing',plate,[[-19,14],[-11,14],[-7,18],[-11,21],[-18,21]])
  house('ember_inn',inn,19.4,1,-95,10,4.5,3,'mansard','BII')
  house('furnace_press',plaza,-13.1,0,-90,7.1,3.6,2,'hip','IB')
  house('cinder_ironmonger',stall,1,11,-165,6,4.7,1,'shed','S')
  fill('dross',plaza,-8,-9,7,7,5,wedge)
  fill('scales',plaza,5,-6,-21,6,5,loft,3)
  fill('fish',stall,-8,6,90,4,3.5,yard,1)
  stairs('inn','arc',[plaza,11,-2],[inn,14,-2],3,-.38)
  stairs('hawker','straight',[plaza,5,0],[stall,5,3],2.4)
  join('pilgrim','bridge',[bridge,-15,14],[plaza,-15,6],3)
  frame('street.tradeSet.stallCanopy',bridge,-18,17,76)
  frame('street.tradeSet.grainScale',stall,-3,6)
  frame('street.streetLight.minerLamp',plaza,-5,-2.3)
  frame('street.tradeSet.bookStall',plaza,-3,-8)
  frame('street.streetLight.post',inn,16,9)
  vista([bridge,-15.06,18.33],[-11.01,6.24],'灰篷过后看见旅馆余烬灯，桥下岔轨在东面分进站场。',[[-31,-22],[34,-24]],11)
}

// 桥式车站。轨槽在东西向贯穿桥腹；向东折返下月台，签票台在北岸。
{
  const {floor,house,fill,stairs,join,frame,vista,gates}=district('ore_rails',124,10,0,[0,-4.5,4.5])
  const platform=floor('track',-4.5,'platform',plate,[[-26,-3],[22,-3],[27,-1],[27,3],[3,3],[0,4],[-26,4]])
  platform.ceiling=-.42
  const south=floor('post',0,'bridge_deck',basalt,[[-21,6],[6,6],[10,9],[10,14],[-7,14],[-10,12],[-21,12]])
  const north=floor('station',0,'bridge_deck','granite',[[-20,-11],[-14,-14],[-10,-14],[-8,-10],[10,-10],[10,-5],[-20,-5]])
  const box=floor('signal',4.5,'catwalk',plate,[[10,-10],[21,-10],[23,-5],[10,-5]])
  house('freight_post',south,-10,10.6,180,8,5,2,'shed','IB')
  house('rail_station',north,0,-9,0,13,7,2,'hip','IIBI')
  house('rail_dispatch_box',box,17,-9,0,6.7,5,2,'gable','II')
  fill('sacks',north,-14,-10,15,6,5,yard,1)
  fill('depot',south,-19,9,90,5,5,block)
  join('overtrack','bridge',[north,0,-5],[south,0,6],4.2).under=[platform.id]
  stairs('platform','dogleg',[south,10,11],[platform,17,3],2.4,0,[
    {x:13.9,y:-2.1666666667,z:11},{x:17,y:-2.1666666667,z:11},{x:17,y:-2.1666666667,z:7.2}])
  join('dispatch','ladder',[north,10,-7],[box,10,-7],1.3)
  gates.push({gateId:'kalmor.gate.1',...end([platform,23,1]),facing:rad(90)})
  frame('street.tradeSet.unloading',south,6,11)
  frame('street.transitProp.railSegment',platform,-21,-1.8,90)
  frame('street.transitProp.locomotive',platform,-12,-1.6,90)
  frame('street.streetLight.minerLamp',platform,-2,3)
  frame('street.tradeSet.oreCart',platform,9,2,90)
  frame('street.streetLight.minerLamp',platform,-15,3.2)
  frame('street.tradeSet.oreCart',platform,-23,2.3)
  for(const x of [-6,5,17])frame('street.streetLight.minerLamp',platform,x,-2.8)
  frame('street.streetLight.post',south,-4,13)
  frame('street.tradeSet.cornerClutter',box,21,-7)
  frame('street.signage.posterColumn',north,-9,-6)
  vista([south,.37,9.06],[-2.88,-4.6],'桥腹露出沉轨与机车，北岸站房右上是高架签票台。',[[-36,-24],[32,-20]],11,'cave')
}

// 矿渣圈围出的斗场看台。西侧长坡绕到锅房，东肩为顶层棚户。
{
  const {floor,house,fill,stairs,join,frame,vista}=district('slag_slums',0,58,0,[0,2.4,4.8])
  const pit=floor('arena',0,'pit',clinker,[[-8,-5],[-4,-8],[5,-8],[9,-4],[9,3],[5,6],[-6,6],[-10,2],[-10,-3]],[[[-3,-1],[0,-3],[3,-1],[3,1],[0,3],[-3,1]]])
  const rim=floor('broth',2.4,'terrace',clinker,[[-16,3],[-12,8],[-7,10.5],[7,10.5],[12,7],[15,7],[15,14],[7,16],[-6,16],[-17,11],[-20,5]])
  const ridge=floor('scrap',4.8,'terrace',clinker,[[13.5,-9],[22,-7],[22,3],[14,3],[13.5,0]])
  house('slagpit_arena',pit,-.1,-7,0,9.3,7.5,2,'flatTerrace','BSB')
  house('bigpot_canteen',rim,-10,12,139,7,5.4,1,'shed','IS')
  house('p.slag_shack',ridge,20,-4,-93,5.4,4.6,1,'shed','S')
  fill('rust',rim,6,15,-173,6,4.2,block)
  fill('cage',pit,-7,-5,45,4,4.7,corner)
  stairs('rings','arc',[pit,-4,6],[rim,-4,10.5],2.7,.44)
  stairs('tin','straight',[rim,14,7],[ridge,14,3],1.9)
  join('coal','ramp',[pit,-10,1],[rim,-20,5],2,[{x:-21,y:1.2,z:-5}])
  frame('street.tradeSet.slagPile',rim,2,14,135)
  frame('street.tradeSet.oreCart',pit,7,0,67)
  frame('street.tradeSet.cornerClutter',rim,-15,8)
  frame('street.streetLight.minerLamp',ridge,15,-7)
  vista([rim,-1.34,13.29],[1.29,2.47],'废铁下方是下沉斗场，锅房白汽升到烟囱腰际。',[[-27,-22],[29,-18]],18,'convex')
}

// 两条暗巷穿过二层覆管，修补铺的铁梯亦作后巷捷径。
{
  const {floor,house,fill,stairs,join,frame,vista}=district('doll_alleys',-60,58,0,[0,-2.4,2.4])
  const east=floor('drip',0,'lane',plate,[[0,-10],[8,-10],[8,-3],[15,-3],[15,1],[4,1],[4,-6],[0,-6]])
  const west=floor('alphabet',0,'lane',basalt,[[-16,-8],[-9,-8],[-9,-3],[-6,-3],[-6,3],[-12,3],[-12,-1],[-16,-1]])
  const den=floor('dolls',-2.4,'pit','wetCobble',[[-12,7.5],[-3,7.5],[1,5],[5,5],[6,8],[9,9],[9,14],[1,14],[-3,13],[-13,12]])
  const pipes=floor('steam',2.4,'catwalk',plate,[[-6,-3],[4,-3],[4,1],[-6,1]])
  house('doll_underground',den,-6,11.8,-173,8,5.6,1,'flatTerrace','SB')
  house('spring_repair_shop',east,7,-6.7,-90,6.2,5.2,1,'sawtooth','II')
  house('quiet_tea_cellar',pipes,-2,-2.8,0,6.6,3,1,'shed','G')
  fill('parts',west,-14,-5.5,42,5.5,5.4,loft,3)
  fill('silk',den,4,10.28,-75,4.6,4.1,yard,1)
  fill('drain',west,-8,2.4,180,5.4,4,yard,1)
  join('alley','tunnel',[west,-6,0],[east,4,0],2.35).under=[pipes.id]
  stairs('hidden','straight',[east,5.7,1],[den,4.3,5],1.8)
  join('rope','ladder',[west,-6,-2.3],[pipes,-6,-2.3],1.1)
  join('drip','ladder',[east,4,-2],[pipes,4,-2],1.3)
  frame('street.drainage.downpipe',east,6.9,-4,90)
  frame('street.streetLight.minerLamp',west,-11,-2)
  frame('street.tradeSet.ropeCoil',den,-3,9)
  vista([east,10.41,-1.88],[2,-1.31],'冷凝水滴穿过覆顶，灯下茶窖与暗巷另一端的靶墙相望。',[[-25,21],[-26,-18]],14,'overhang')
}

// 沿西谷壁排靶，低矮土垒把回收坑与候射带分开。
{
  const {floor,house,fill,stairs,frame,vista}=district('proving_grounds',-118,66,0,[0,1.8,-1.2])
  const booth=floor('range',0,'street',clinker,[[-12,0],[1,0],[4,2],[14,2],[14,-4],[24,-4],[24,7],[4,7],[1,5],[-12,5]])
  const gallery=floor('bleachers',1.8,'terrace',plate,[[-16,-8],[4,-8],[10,-6],[10,-3],[2,-3],[-6,-3],[-16,-5]])
  const sand=floor('targets',-1.2,'pit','sandstone',[[-27,-2],[-22,-6],[-14.1,0],[-14.1,5],[-19,9],[-27,7]])
  house('proving_range',booth,21,1,-90,9,7,2,'flatTerrace','BII')
  house('powder_chandler',gallery,-5,-7,0,6.7,5.8,1,'shed','SB')
  house('gunsmith_clinic',booth,9,6.5,166,7.6,5.5,2,'hip','GI')
  fill('magazine',booth,-5,4.6,180,8.2,6.4,yard,1)
  fill('bunds',gallery,4,-6.8,-14,6,5.4,corner)
  stairs('stand','straight',[gallery,-2,-3],[booth,-2,0],3)
  stairs('sand','straight',[booth,-12,2],[sand,-14.1,2],2.5)
  frame('street.tradeSet.unloading',gallery,8,-4)
  frame('street.tradeSet.oreCart',booth,15.7,-2.7)
  frame('street.tradeSet.slagPile',sand,-24,4)
  frame('street.streetLight.minerLamp',booth,14,6)
  frame('street.tradeSet.cornerClutter',booth,2,3.5)
  frame('street.streetLight.post',gallery,-13,-6)
  vista([gallery,-8.2,-4.92],[-21,-.49],'看台望向沙坑靶列，铅弹铺后方的玄武崖布满凹痕。',[[-34,18],[-35,-16]],12,'cave')
}

// 玄武岩泉眼沿西岸跌落三次，汤屋廊桥横接东岸旅舍。
{
  const {floor,house,fill,stairs,join,frame,vista}=district('geothermal_springs',60,62,0,[0,-1.5,-3,1.8])
  const hot=floor('caldera',0,'quay','wetCobble',[[-19,-12],[-11,-16],[1,-14],[4,-9],[4,-5],[-15,-5],[-19,-8]])
  const mist=floor('mist',-1.5,'terrace',basalt,[[-18,-2.3],[-6,-2.3],[-6,6],[-18,6],[-21,2]])
  mist.holes.push(ring([[-7.81,1.59],[-6.75,1.59],[-6.75,4.51],[-7.81,4.51]]))
  const cold=floor('outlet',-3,'quay','wetCobble',[[-17,8.7],[3,8.7],[6,13],[2,17],[-15,17],[-18,14]])
  const inn=floor('rest',1.8,'terrace','cedarWood',[[7,-11],[16,-14],[21,-9],[21,2],[15,8],[8,5],[7,-3]])
  const porch=floor('veranda',0,'landing',plate,[[10.6,10.3],[11.9,9.0875],[17,11],[17,17],[11,17],[9,15],[7.4,11.7]])
  house('lava_baths',hot,-5,-12,4,11,8,2,'hip','GIG')
  house('mineral_soap_shop',cold,-6,16,180,7.5,5.6,1,'shed','GS')
  house('steam_rest_inn',inn,17,-4,-79,10,6.6,2,'gable','BGI')
  fill('salts',mist,-16.34,1.72,89,6.62,5.6,block)
  fill('laundry',porch,13,16,178,5,4,yard,1)
  stairs('foam','straight',[hot,-12,-5],[mist,-12,-2.3],2.2)
  stairs('cool','arc',[mist,-9,6],[cold,-9,8.7],2.7,-.35)
  stairs('inn','straight',[hot,4,-8],[inn,7,-8],3)
  stairs('back','arc',[inn,11.8,6.63],[porch,12.9,9.463],2,.31)
  join('bath','bridge',[hot,2,-5],[porch,9,11],2.5)
  frame('nature.foregroundFrame.reedFront',mist,-8,4.7)
  frame('street.streetLight.minerLamp',cold,-14,14)
  frame('street.tradeSet.drying',inn,19,1.4,-80)
  frame('street.streetLight.minerLamp',cold,2,13)
  frame('street.streetLight.post',porch,16,14)
  frame('street.tradeSet.lanternRack',hot,1,-12)
  vista([mist,-10.52,2.6],[-7.08,-6.28],'白汽盖过泉池，汤屋外斜木桥下是蓝绿落水，东岸映出城门红光。',[[-25,-27],[24,-22]],9,'ledge')
}

// 四跑折返。勘探井保留原停靠层 0 / 8，平台以六级短阶收至 +9 火口。
{
  const {floor,house,fill,join,stairs,frame,vista}=district('crater_slope',96,-104,19.5,[0,3,6,8,9])
  const foot=floor('ore',0,'yard','basalt',[[-15,12],[13,12],[13,19],[4,21],[-8,21],[-15,17]])
  const lamps=floor('lamps',3,'landing',basalt,[[-16,1],[-1,1],[-1,5],[-12,5],[-16,4]])
  const post=floor('watch',6,'terrace',plate,[[1,-11],[9,-11],[9,-4],[1,-4]])
  const cage=floor('cage',8,'catwalk',plate,[[13,-9],[17,-9],[17,12],[13,12]])
  const rim=floor('lip',9,'terrace',basalt,[[-11,-21],[0,-23],[12,-20],[17,-15],[17,-12.4],[13,-12.4],[13,-14],[-9,-14]])
  house('ore_office',foot,-3,19.4,-180,9,5,3,'sawtooth','SIB')
  house('basalt_lamp_stall',lamps,-11,1.6,4,6,5,1,'shed','S')
  house('ash_survey_post',post,5,-9.65,0,6.8,4.2,3,'hip','IB')
  fill('winch',foot,11,17,-92,6,6,yard,1)
  stairs('sulfur','switchback',[foot,1,12],[lamps,-6,5],2.6,0,[
    {x:-.7,y:1.5,z:9.85},{x:-4.3,y:1.5,z:7.15}])
  stairs('crystals','switchback',[lamps,-1,2.5],[post,4,-4],2.3,0,[
    {x:1.55,y:4.5,z:1.45},{x:3.5,y:4.5,z:-1.3}])
  stairs('wind','switchback',[post,9,-6],[cage,13,-6],1.8)
  stairs('caldera','switchback',[cage,15,-9],[rim,15,-12.4],3.1,0,[{x:15,y:8.5,z:-9.9},{x:15,y:8.5,z:-11.5}])
  join('shaft','lift',[foot,13,12],[cage,13,12],2)
  frame('nature.rockSet.basaltColumns',foot,4,20)
  frame('street.tradeSet.oreCart',foot,-12,16)
  frame('street.streetLight.minerLamp',lamps,-2,4)
  frame('street.streetLight.boundaryPost',cage,16.6,2,15)
  frame('street.streetLight.boundaryPost',rim,4,-19)
  frame('street.transitProp.zipHook',rim,11,-18,95)
  frame('street.tradeSet.slagPile',rim,-8,-17)
  frame('street.streetLight.minerLamp',foot,-1,12.4)
  frame('street.drainage.heatGrate',rim,-2,-16)
  frame('street.streetLight.post',cage,14,8)
  frame('street.drainage.heatGrate',cage,15,-3)
  frame('street.tradeSet.cornerClutter',post,8,-8.4)
  vista([foot,.3,16.2],[8.7,1.2],'斜坡尽头勘探塔压住赤红火山口，右侧矿笼升入管架。',[[-27,-26],[27,-29]],17,'overhang')
}

// 东门。桥面 x=11.5 是文明线，矿门热食棚和吊桥另一端分居昼夜两侧。
{
  const {floor,house,fill,join,stairs,frame,vista,gates}=district('lava_gate',128,64,0,[0,3,-2.4])
  const yardIn=floor('muster',0,'street',basalt,[[-20,-5],[-15,-5],[-10,-3],[-5,-3],[-3,-4],[-3,5],[-12,5],[-14,3],[-20,3]])
  const throat=floor('chamber',0,'landing',plate,[[3,-5],[7,-5],[7,5],[3,5]])
  const beyond=floor('night',0,'landing',plate,[[16,-5],[21,-7],[22,4],[18,6],[16,4]])
  const office=floor('check',3,'terrace',plate,[[-12,-15],[3,-15],[7,-12],[7,-5],[0,-5],[-3,-10],[-12,-10]])
  const low=floor('meal',-2.4,'pit',clinker,[[-17,9.5],[-1,9.5],[4,12],[3,16],[-16,16]])
  house('lava_gate',throat,5,-3.6,0,4,1.4,4,'flatTerrace')
  house('lava_gate_customs',office,-3,-12.5,0,9,5.4,2,'hip','BI')
  house('ember_armory_booth',low,-12,15.2,180,6,3,1,'shed','I')
  house('gate_coal_canteen',low,1,13,-112,5,4.3,1,'shed','G')
  fill('bastion',yardIn,-17,-4,10,6,6,turret,3)
  stairs('watch','straight',[yardIn,-8,-3],[office,-8,-10],2.2)
  stairs('meals','straight',[yardIn,-8,5],[low,-8,9.5],2.6)
  join('portcullis','tunnel',[yardIn,-3,1],[throat,3,1],3.8)
  join('chains','bridge',[throat,7,1],[beyond,16,1],3.7)
  gates.push({gateId:'kalmor.gate.0',...end([beyond,20,1]),facing:rad(90)})
  frame('street.fenceRail.pipeRail.l2',yardIn,-12,4.7)
  frame('street.streetLight.boundaryPost',beyond,18,4)
  frame('street.streetLight.minerLamp',office,3,-10)
  frame('street.tradeSet.unloading',low,-5,14)
  vista([yardIn,-10.51,.86],[-3,.16],'从铁闸拱洞望见吊桥锁链，越过沟心熔光便是永夜。',[[29,-25],[34,24]],6,'cave')
}

// 旧道路顺序保持不变。口岸用本区边界点，跨谷折点则直接以世界米给出。
type Exit = [string,string,number,number]
function road(kind:Connection['kind'],a:Exit,b:Exit,w:number,via:V3[]=[]){
  function world([key,s,x,z]:Exit){
    const d=districts['kalmor.d.'+key]!,surface=d.id+'.s.'+s
    return {surface,at:translated({x,y:height(d.surfaces.find(t=>t.id===surface)!),z},d.origin)}
  }
  const c=link('kalmor.road.'+a[0]+'~'+b[0],kind,world(a),world(b),w)
  if(kind==='straight'&&c.from.at.y!==c.to.at.y)flight(c)
  else c.centerline.splice(1,0,...via)
  if(kind==='lift'||kind==='rail')c.machine={kind:kind==='lift'?'cage':'rail',stops:[c.from.at.y,c.to.at.y]}
  roads.push(c)
}
road('bridge',['basalt_upper','overlook',21,5],['axis_precinct','dial',-18,7.2],3.2)
road('lift',['basalt_upper','overlook',0,12],['seven_works','vote',12,-12],2.5)
road('straight',['axis_precinct','teeth',0,20],['glass_quarter','firing',.52,-4],2.2)
road('bridge',['seven_works','yard',21,1],['glass_quarter','firing',-19,3.6],2.4,[{x:0,y:7.5,z:-39}])
road('bridge',['seven_works','yard',18,5.5],['blacksmoke','taphouse',0,-13],3.1)
road('bridge',['blacksmoke','stacks',-17,3],['clockwork_row','muzzle',22,5],2.8)
road('bridge',['seven_works','yard',-21,2],['forge_hammers','hammer',16,1],3.3)
road('straight',['clockwork_row','escapement',-19,-2],['forge_hammers','hammer',14,3],2.5,[{x:-88,y:7.5,z:-11},{x:-81.7,y:7.5,z:-29}])
road('straight',['glass_quarter','quartz',20,7],['ash_market','press',-1,-9.286],2.6)
road('tunnel',['blacksmoke','flue',17,1],['ash_market','press',-18,-4],3.3)
road('ramp',['ash_market','stalls',7,8],['ore_rails','station',-20,-7],2.8,
  [{x:72,y:4.8,z:14},{x:90,y:2.6,z:19},{x:97,y:1.3,z:11}])
road('straight',['blacksmoke','vault',12.5,16.5],['slag_slums','arena',9,0],2.5)
road('lift',['clockwork_row','muzzle',18,9.6],['doll_alleys','drip',2,-10],2.8)
road('tunnel',['slag_slums','broth',-18.55,7.9],['doll_alleys','drip',15,0],3.2)
road('bridge',['doll_alleys','alphabet',-16,-2],['proving_grounds','range',19,7],2.6,[{x:-88,y:0,z:75}])
road('ramp',['ash_market','stalls',-5,11.778],['geothermal_springs','rest',12,-12.67],2.6)
road('straight',['slag_slums','scrap',22,2],['geothermal_springs','caldera',-19,-9],2.8)
road('rail',['axis_precinct','sanctum',18,-9.6],['crater_slope','ore',-15,14],2.3)
road('rail',['ore_rails','post',3,14],['lava_gate','check',5,-13.5],2.6)
road('tunnel',['geothermal_springs','veranda',17,12],['lava_gate','muster',-20,0],3.1)

const kalmor:CityLayoutV4={
  layoutVersion:4,cityId:'kalmor',topology:'valley-ladder(three-shelves+rail-trench)',districts,roads,
  civilization:ring([[-164,37],[-136,-69],[-71,-123],[130,-139],[158,-12],[158,36],[139.5,49],
    [139.5,89],[50,99],[-90,96],[-159,88]]),
  overview:{labels:{},outline:{},roads:[]},legacy:{doors:{},anchors:{}}
}
kalmor.overview=cityOverview(kalmor)
export default kalmor
