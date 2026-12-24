// 灰港 · 南面外海，北岸崖肩，东桥的脊线是城界。所有经纬用米，转角手稿用度。
import type { CityLayoutV4, Connection, DistrictLayout, EdgeTreatment, Lot, Ring, Surface, V3 } from '../../space3d/types.ts'
import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import { cityOverview } from '../../space3d/projection.ts'
import { samplePolyline, translated } from '../../space3d/connection.ts'

type Point = [number, number]
type End = [Surface, number, number]
type Kind = Connection['kind']
const xy = (x:number,z:number) => ({x,z})
const xyz = (x:number,y:number,z:number) => ({x,y,z})
const rad = (degrees:number) => degrees*Math.PI/180
const ring = (points:Point[]):Ring => points.map(([x,z])=>xy(x,z))
const rect = (x:number,z:number,u:number,v:number):Point[] => [[x,z],[u,z],[u,v],[x,v]]
const deck:EdgeTreatment = {kind:'void'}
const iron:EdgeTreatment = {kind:'rail',style:'iron'}
const wall = (drop:number):EdgeTreatment => ({kind:'retain',drop,style:'arch.retainWallRegional.ashport.'+(drop>2.4?'h48':'h24')})
const tide = (drop:number):EdgeTreatment => ({kind:'water',drop})
const rock = (drop:number):EdgeTreatment => ({kind:'skirt',style:'nature.cliffFace.ledge.h6',drop})
const tar='ashportTarGranite', boards='ashportFloorDeck', salt='tidalWet'
const idOf = (name:string) => 'ashport.d.'+name
const districts:CityLayoutV4['districts']={}
const roads:Connection[]=[]
const routes = {
  east_bridge: '桥头先见拱肋向上弯 → 中继：桥中央界灯 → 终点：对岸永夜黑地',
  bridge_west: '桥台上俯见低码头渔船 → 中继：食堂烟囱 → 终点：西北灯塔',
  lighthouse_cliff: '崖阶顶回身见全港 → 中继：灯塔铁骨 → 终点：远海',
  cliff_stairs: '阶底仰视五道折线 → 中继：鱼汤摊汽 → 终点：灯塔',
  customs_row: '桥西头来时见大楼钟面 → 中继：交易所旗 → 终点：崖阶底',
  merchant_terrace: '坡下见骑楼学堂横跨 → 中继：别墅铁阳台 → 终点：灯塔',
  dry_docks: '坞缘俯见船肋 → 中继：龙门吊 → 终点：外海航线',
  shipyard: '船台根部见三条斜龙骨 → 中继：铆火 → 终点：外海',
  fish_market: '关税街下行见棚顶连拱 → 中继：卸货吊臂 → 终点：潮沟口',
  sailors_row: '街口见锯齿凹凸立面 → 中继：锚链酒馆铁锚 → 终点：东桥',
  warehouses: '仓间窄水道透见外海 → 中继：仓顶吊车 → 终点：防波堤灯',
  breakwater: '堤根见堤线弯入雾 → 中继：哨所灯 → 终点：堤端石龛',
  bilge_slums: '木板巷口见层叠晾衣 → 中继：船腹灯 → 终点：仓区吊车',
  parish_slope: '桥西头仰看钟坪 → 中继：钟 → 终点：远海',
  salvage_beach: '滩头见搁浅船屋 → 中继：引灯 → 终点：防波堤'
}

function endpoint([s,x,z]:End) {
  const e=s.elevation
  if(e.kind!=='flat') throw Error(s.id)
  return {surface:s.id,at:xyz(x,e.y,z)}
}

// 弧度是圆心角。转台在弧长中占独立的水平区间，不从踏深里扣。
// 平缓长街接陡梯时，首尾的平段是路的一部分，仍沿同一条中心线寻路。
function flight(c:Connection,sweep=0) {
  const a=c.from.at,b=c.to.at,dx=b.x-a.x,dz=b.z-a.z
  const angle=rad(sweep),chord=Math.hypot(dx,dz)
  const length=angle?chord*angle/(2*Math.sin(angle/2)):chord
  const rise=b.y-a.y,n=Math.ceil(Math.abs(rise)/.17-1e-6)
  const count=Math.ceil(n/16),pad=1.5
  const tread=Math.min(.32,(length-pad*(count-1))/n)
  const over=Math.max(0,(length-pad*(count-1)-n*tread)/2)
  const anchors=[a],landings:NonNullable<Connection['landings']>=[]
  function at(run:number,i:number) {
    const t=run/length,y=a.y+rise*i/n
    if(!angle) return xyz(a.x+t*dx,y,a.z+t*dz)
    const ph=angle*(t-.5),k=1/(2*Math.sin(angle/2))
    const u=.5+Math.sin(ph)*k,v=(Math.cos(ph)-Math.cos(angle/2))*k
    return xyz(a.x+dx*u-dz*v,y,a.z+dz*u+dx*v)
  }
  let run=over
  if(over>.001) anchors.push(at(run,0))
  for(let i=1;i<=n;i++) {
    run+=tread
    anchors.push(at(run,i))
    if(i<n&&Math.floor(i*count/n)>Math.floor((i-1)*count/n)) {
      const size=Math.max(pad,c.width)
      landings.push({at:at(run+pad/2,i),size:xy(size,size)})
      run+=pad
      anchors.push(at(run,i))
    }
  }
  if(over>.001) anchors.push(b)
  else anchors[anchors.length-1]=b
  c.steps={riser:Math.abs(rise)/n,tread,anchors}
  if(landings.length) c.landings=landings
  c.centerline=samplePolyline(anchors)
  return c
}

function passage(id:string,kind:Kind,width:number,from:Connection['from'],to:Connection['to'],bend=0) {
  const c:Connection={id,kind,from,to,width,centerline:[from.at,to.at],clearance:2.4}
  if(['straight','quaystep','arc','switchback','dogleg','fan'].includes(kind)&&from.at.y!==to.at.y) flight(c,bend)
  if(kind==='lift'||kind==='winch'||kind==='ferry') {
    c.machine={kind:kind==='lift'?'cage':kind,stops:[from.at.y,to.at.y]}
  }
  return c
}

const bays = {
  quay:'arch.facadeBayRegional.ashportTarWharf.w45',
  lamp:'arch.facadeBayRegional.ashportIronLantern.w45',
  net:'arch.facadeBayRegional.ashportNetLoft.w45',
  arch:'arch.facadeBayRegional.ashportCustomsArch.w45',
  glass:'arch.facadeBay.bayWindow.w3', pair:'arch.facadeBay.window2.w3'
}
const filler = {
  sail:'arch.overhangHouse.jettied.w6', bridge:'arch.overhangHouse.bridgeHouse.w9',
  cliff:'arch.overhangHouse.cantileverCliff.w6', tall:'arch.rowhouseNarrow.s3.w5',
  shed:'arch.backyardWorkshop.shedYard.s8', court:'arch.backyardWorkshop.courtWallL.s8',
  wedge:'arch.cornerBuilding.acuteWedge.s9', turret:'arch.cornerBuilding.turret.s9',
  round:'arch.cornerBuilding.round.s9', pair:'arch.rowhouseNarrow.s2.w4'
}

// 外海延伸至远雾后。坞口以下的海水绕进两侧岸腹，水线始终收在闸槽和石壁内部。
function harborSea(dry:boolean,height:number):DistrictLayout['backdrop'] {
  const north:Point[]=[[-225,-36],[-183,-143],[-56,-216],[99,-194],[198,-123],[231,19]]
  const south:Point[]=[[186,152],[52,228],[-114,209],[-207,128]]
  const water=(points:Point[])=>({kind:'water' as const,height,style:'water',ring:ring(points)})
  if(!dry)return [water([...north,...south])]
  const west:Point=[-12.9,12.6],east:Point=[12.9,12.6]
  return [water([...north,east,[12.9,-11.4],[-12.9,-11.4],west]),water([west,east,north[5]!,...south,north[0]!])]
}
function precinct(name:keyof typeof routes,x:number,z:number,y:number,bands:number[]) {
  const id=idOf(name),origin=xyz(x,y,z)
  const sea=-3-y
  const d:DistrictLayout=districts[id]={id,origin,bands,surfaces:[],lots:[],connections:[],views:[],
    spawn:{at:xyz(0,0,0),surface:'',facing:0},gates:[],framing:[],
    backdrop:harborSea(name==='dry_docks',sea)}
  function floor(key:string,kind:Surface['kind'],level:number,material:string,points:Point[],
                 rim:EdgeTreatment,trim:Record<number,EdgeTreatment>={}) {
    const layer=bands.slice().sort((a,b)=>a-b).indexOf(level)
    const s:Surface={id:id+'.s.'+key,kind,material,layer,elevation:{kind:'flat',y:level},outline:ring(points),
      holes:[],edge:points.map((_,i)=>trim[i]??rim)}
    d.surfaces.push(s)
    return s
  }
  function link(key:string,kind:Kind,width:number,a:End,b:End,bend=0) {
    const c=passage(id+'.c.'+key,kind,width,endpoint(a),endpoint(b),bend)
    d.connections.push(c)
    return c
  }
  function gate(i:number,p:End,angle:number) {
    d.gates.push({...endpoint(p),gateId:'ashport.gate.'+i,facing:rad(angle)})
  }
  function view(p:End,tx:number,tz:number) {
    const {surface,at}=endpoint(p)
    const angle=Math.atan2(at.x-tx,at.z-tz)
    d.spawn={at,surface,facing:Math.atan2(tx-at.x,tz-at.z)}
    d.views.push({id:id+'.view.arrival',at,angle,note:routes[name]})
  }
  function frame(asset:string,x:number,y:number,z:number,angle=0,kind='foreground',support?:Surface) {
    d.framing.push({asset,at:xyz(x,y,z),yaw:rad(angle),kind,...(support?{bridgeSupport:support.id}:{})})
  }
  function back(kind:'cliff'|'skyline',height:number,a:Point,b:Point,style='nature.cliffFace.concave.h12') {
    d.backdrop.push({kind,height,ring:ring([a,b]),style:kind==='skyline'?'ashportRoofZinc':style})
  }
  // 前沿中点是门槛，轮廓逆时针，第 2 边为檐下。屋后有支承至水线的石座。
  function lot(owner:string,pos:End,degrees:number,w:number,depth:number,stories:number,roof:string,
               panels:string[],plinth?:number) {
    const yaw=rad(degrees),sn=Math.sin(yaw),cs=Math.cos(yaw)
    const {at:p,surface}=endpoint(pos)
    const loc=(x:number,z:number)=>xy(p.x+cs*x+sn*z,p.z-sn*x+cs*z)
    const footprint=[loc(-w/2,-depth),loc(w/2,-depth),loc(w/2,0),loc(-w/2,0)]
    const base={y:p.y,plinth:plinth??Math.max(.4,p.y-sea+.15)}
    const home=owner.startsWith('ashport.p.'),infill=owner.includes('.infill.')
    const hookId=infill?'mdl.'+owner:home?hookIdForProperty(owner):hookIdForBuilding(owner)
    const building:Lot={owner,footprint,base,yaw,stories,roof:'arch.roofModule.'+roof+'.w'+(w<8?6:w<11?9:12),
      facade:{edge:2,bays:panels},hookId}
    const outside={...loc(0,1.16),y:p.y}
    if(owner==='ashport.b.east_bridge'||owner==='ashport.b.pier_ironship') {
      building.service=true
      building.workface=[{at:p,front:outside}]
    } else if(!infill) building.door={threshold:p,outside,surface,facing:yaw,room:primaryRoomId(owner)}
    d.lots.push(building)
    return building
  }
  function door(slug:string,pos:End,degrees:number,w:number,depth:number,stories:number,roof:string,
                panels:(keyof typeof bays)[],plinth?:number) {
    return lot('ashport.'+(slug.startsWith('p.')?'':'b.')+slug,pos,degrees,w,depth,stories,roof,
      panels.map(p=>bays[p]),plinth)
  }
  function fill(slug:string,model:keyof typeof filler,pos:End,degrees:number,w:number,depth:number,stories:number,plinth?:number) {
    return lot(id+'.infill.'+slug,pos,degrees,w,depth,stories,'gable',[filler[model]],plinth)
  }
  function stall(slug:string,pos:End,degrees:number) {
    const booth=fill(slug,'shed',pos,degrees,3.45,2.36,1,.29)
    booth.service=true
  }
  return {floor,link,gate,view,frame,back,door,fill,stall}
}

// 东桥。钢拱中线 x=0，界灯下还有一条从桥台背后掏出来的候潮廊。
{
  const {floor,link,door,view,gate,frame,back}=precinct('east_bridge',140,-10,6,[0,1.2,-6])
  const west=floor('inspection','quay',0,tar,[[-30,-6],[-26,-10],[-22,-9.6],[-18,-8],[-16,-3],[-11,-3],[-11,3],[-30,3]],tide(9.4),{0:rock(9.6),1:rock(9.6),2:rock(9.6)})
  west.holes.push(ring(rect(-21.24,-4.73,-20.82,-4.36)))
  const east=floor('black_bank','quay',0,'rivetSteel',[[11,-3],[18,-3],[19,-8],[25,-10],[30,-8.4],[33,-4],[32,1],[29,3],[11,3]],tide(9.4),{2:rock(9.6),3:rock(9.6),4:rock(9.6),5:rock(9.6),6:rock(9.6)})
  const crown=floor('meridian','bridge_deck',1.2,'rivetSteel',[[-8.6,-3],[8.6,-3],[8.6,3],[4,3],[4,5],[-4,5],[-4,3],[-8.6,3]],deck)
  const low=floor('tidal_walk','boardwalk',-6,boards,[[-13,3],[-7,3],[-5,-2],[5,-2],[7,3],[13,3],[13,7],[5,7],[3,1],[-3,1],[-5,7],[-13,7]],deck)
  low.ceiling=.65
  const inn=floor('tea_pier','boardwalk',-6,boards,rect(-4.5,-7,4.5,-3),deck)
  link('sunrise','straight',4.6,[west,-11,0],[crown,-8.6,0])
  link('sunset','straight',4,[east,11,0],[crown,8.6,0])
  link('west_chain','dogleg',2,[west,-27.8,3],[low,-13,5])
  link('east_chain','quaystep',2.2,[east,27.8,3],[low,13,5])
  link('tea_crossing','bridge',2.2,[low,0,-2],[inn,0,-3]).under=[crown.id]
  door('east_bridge_toll',[west,-24,-2.5],6,6.3,4.5,2,'hip',['arch','lamp'])
  door('east_bridge_oil',[east,24,-2.3],-9,5,4.2,1,'shed',['lamp','pair'])
  door('east_bridge_shelter',[inn,0,-4.7],0,5.6,3,1,'gable',['net','pair'],.55)
  door('east_bridge',[crown,0,3.65],180,2.5,1.25,1,'dome',['lamp'],.3)
  gate(0,[crown,0,0],90)
  view([west,-18,1.1],0,-2.2)
  frame('street.streetLight.boundaryPost',0,1.2,-2.6,90,'landmark')
  frame('street.mooring.ring',-21,0,2.85,15)
  frame('street.tradeSet.unloading',-19.5,0,-5.9,8)
  frame('street.mooring.bollard',-7,-6,5.9)
  frame('street.streetLight.boundaryPost',20,0,-5)
  frame('street.tradeSet.ropeCoil',8,-6,4.25)
  frame('street.streetLight.post',15,0,-2.5,83)
  frame('street.fenceRail.ironRail.l4',-17,0,2.9)
  frame('street.streetLight.post',-20.4,-3,4.9)
  frame('street.streetLight.post',20.4,-3,4.9)
  back('cliff',2,[20,-16],[31,-12],'nature.cliffFace.ledge.h6')
  back('cliff',5,[31,-12],[36,-5],'nature.cliffFace.convex.h12')
  back('cliff',8,[36,-5],[39,9])
  back('cliff',3,[39,9],[47,18],'nature.cliffFace.ledge.h6')
  back('skyline',10,[28,-21],[41,-16])
  back('skyline',14,[41,-16],[46,4])
  back('skyline',5,[-40,-15],[-26,-12])
  back('cliff',1,[-26,-12],[-14,-18])
}

// 桥西的三角转运场。车坡从高架向西滑落，客流走弧阶直接落到转船坪。
{
  const {floor,link,door,fill,view,frame,back,stall}=precinct('bridge_west',80,0,4.5,[0,-3,-4.5,1.5])
  const pier=floor('shoulder','street',0,'laneAshport',[[-22,-9],[-14,-12],[-3,-12],[2,-9],[22,-9],[23,-3],[17,1],[3,1],[-4,-2],[-22,-2]],wall(7.9),{6:wall(3),8:wall(3)})
  const mess=floor('chimney','terrace',1.5,'cobble',[[-15,-19],[-6,-19],[1,-16],[1,-14.7],[-15,-14.7]],wall(9.4),{3:wall(1.5)})
  const lower=floor('derrick','quay',-3,'weatheredStone',[[-21,4],[-17,4],[-15,8],[13,8],[12,13],[4,14],[-12,12],[-21,9]],tide(4.9))
  const slip=floor('fishing','boardwalk',-4.5,boards,[[-14,14.95],[-8,15.2],[1,15.2],[2,18],[-6,20],[-15,18]],deck)
  link('smoke','straight',2.4,[pier,-8,-12],[mess,-8,-14.7])
  link('hooks','arc',2.7,[lower,8,8],[pier,8,1],57)
  const ramp=link('cart','ramp',2.6,[pier,1,1/7],[lower,-19,4])
  ramp.centerline=[ramp.from.at,xyz(-4,-.5,1.1),xyz(-20,-2.36,1.1),xyz(-23,-2.64,2),ramp.to.at]
  link('scales','quaystep',2.3,[slip,-9,15.1583333333],[lower,-9,12.375])
  door('bridge_canteen',[mess,-9,-16.9],3,8.6,5,2,'gable',['quay','net','glass'])
  door('watch_house',[pier,13,-5.5],-13,7.1,5.4,3,'hip',['arch','lamp'])
  door('quayside_chandler',[lower,-16,9.4],121,4.3,4.1,2,'shed',['net','quay'],4.9)
  fill('tackle','wedge',[pier,-14,-6.7],18,6.6,5.4,2)
  fill('customs_annex','pair',[pier,1,-6],-10,4.4,4.7,2)
  stall('canvas',[pier,-4.55,-6.91],-58)
  view([pier,14.2,-1.2],6.5,8.9)
  frame('street.mooring.bollard',17,0,.6)
  frame('street.mooring.ring',10,-3,12)
  frame('street.tradeSet.unloading',-2,-3,9.5,14,'landmark')
  frame('street.tradeSet.ropeCoil',-4,-4.5,18)
  frame('street.signage.posterColumn',-20,0,-7)
  frame('street.drainage.gutterCover',-11,0,-2.2)
  back('cliff',8,[-28,-24],[-11,-29])
  back('cliff',4,[-11,-29],[-6,-21])
  back('skyline',12,[11,-24],[24,-21])
  back('skyline',7,[24,-21],[34,-15])
}

// 灯塔台顶与嵌岩白炉。北侧塔脚挖去一角，风口沿栈桥接到悬挑修配所。
{
  const {floor,link,door,fill,view,frame,back,stall}=precinct('lighthouse_cliff',-110,-92,30,[0,3,-4.5])
  const ridge=floor('rim','terrace',0,'lichenRock',[[-16,-5],[-10,-9],[-5,-9],[-5,0],[6,0],[6,-6],[11,-6],[14,1],[10,6],[0,6],[-7,10],[-14,8],[-17,2]],rock(33.6),{8:wall(4.5)})
  const tower=floor('lantern','terrace',3,'weatheredStone',[[-7,-14],[-2,-17],[4,-16],[7,-12],[5,-7],[-4,-7]],rock(36.5),{4:wall(3)})
  const cave=floor('oil_cellar','quay',-4.5,'wetCobble',[[-6,13],[0,13],[0,15.45],[11,15.45],[11,18],[-5,18],[-10,16]],rock(29))
  const glass=floor('prism','catwalk',0,boards,[[15,-10],[19,-10],[20,-3],[15,-3]],deck)
  link('spire','straight',3,[ridge,0,0],[tower,0,-7])
  flight(link('furnace','tunnel',2.2,[cave,6,15.45],[ridge,6,6]))
  link('service','bridge',1.9,[ridge,10,-6],[glass,15,-6])
  door('great_lighthouse',[tower,.6,-9.3],-6,8.2,7.2,4,'dome',['lamp','glass','lamp'],4.15)
  door('lighthouse_furnace',[cave,-4.9,14.9],98,4.5,5.6,1,'gable',['arch','lamp'])
  door('lens_workshop',[glass,17.3,-6.3],-17,4.4,4,2,'shed',['glass','pair'],.52)
  fill('keepers','cliff',[ridge,-11,-2.2],29,5.4,4.8,2)
  stall('wick',[ridge,-10.8,3.9],41)
  view([ridge,5.6,3.4],.6,-9)
  frame('nature.foregroundFrame.reedFront',8.5,0,5.6,-15)
  frame('street.fenceRail.ironRail.l4',-9,0,9.1,-14)
  frame('street.tradeSet.ropeCoil',-15,0,2)
  frame('street.fenceRail.ironRail.l2',12,0,3)
  frame('street.civicMonument.sundialDais',-6,0,4)
  frame('street.mooring.bollard',8,-4.5,17)
  frame('street.streetLight.boundaryPost',3.8,3,-7.6,0,'landmark')
  back('cliff',1,[-25,-18],[-28,-7])
  back('cliff',-3,[-28,-7],[-22,4],'nature.cliffFace.ledge.h12')
  back('cliff',-9,[-22,4],[-25,13])
  back('skyline',-6,[-27,15],[-19,24])
  back('cliff',-12,[27,12],[20,22],'nature.cliffFace.convex.h12')
  back('cliff',-4,[-25,-18],[-13,-25],'nature.cliffFace.convex.h12')
  back('skyline',3,[-13,-25],[6,-29])
  back('cliff',-6,[6,-29],[23,-23],'nature.cliffFace.ledge.h12')
  back('cliff',-12,[23,-23],[29,-11])
}

// 崖阶五层嵌进同一道岩隙。第四台取旧井笼的实测 14 m，保留顶段 4 m 爬升。
{
  const {floor,link,door,fill,view,frame,back}=precinct('cliff_stairs',-40,-70,12,[0,4.5,9,14,18])
  const base=floor('drip','landing',0,'wetCobble',[[-15,14],[-5,14],[-5,20],[-8,24],[-14,22]],rock(15.5))
  const soup=floor('steam','terrace',4.5,'basalt',[[4,4],[12,4],[15,10],[10,14],[4,14]],rock(20))
  const braid=floor('braid','terrace',9,'strataRock',[[-14,-6],[-5,-6],[-5,4],[-14,4],[-16,1]],rock(24.5))
  const croft=floor('croft','terrace',14,'laneAshport',[[5,-17],[14,-17],[16,-10],[11,-5],[5,-5]],rock(29.4))
  const crown=floor('crest','landing',18,'lichenRock',[[-14,-24],[-2,-24],[-2,-17],[-10,-17],[-14,-20]],rock(33.4))
  const cage=floor('cage','catwalk',14,'rivetSteel',rect(-15,10,-10,14),deck)
  const turn=floor('crosspiece','catwalk',14,'rivetSteel',rect(-12,-11,-8,-6),deck)
  link('fish_run','switchback',2.35,[base,-5,16],[soup,4,11],-24)
  link('twine','dogleg',2.2,[soup,4,6],[braid,-5,2],32)
  link('cottage','switchback',2.5,[braid,-5,-3],[croft,5,-8.5],-35)
  link('lookout','dogleg',2.2,[croft,5,-14.7],[crown,-2,-19.5],28)
  link('counterweight','lift',1.9,[base,-12.5,14],[cage,-12.5,14])
  link('gallery','bridge',1.9,[cage,-11,10],[turn,-10,-6])
  link('overlook','bridge',1.85,[turn,-8,-10],[croft,5,-12])
  door('stair_tea_stall',[soup,9,8.7],-71,4,3.4,1,'shed',['lamp','net'],3.4)
  door('rope_mender',[braid,-9.4,-1],84,5.2,4.1,1,'gable',['net','pair'],4.8)
  door('p.cliff_cottage',[croft,9.5,-11.5],-62,6,5,2,'hip',['lamp','glass'],4.45)
  fill('springs','cliff',[crown,-8,-20],19,5.1,4.2,1)
  view([base,-6.83,19.46],-13.58,10.36)
  frame('nature.foregroundFrame.rockLip',-12.4,.08,22.1,-12)
  frame('street.tradeSet.fishLine',8,4.5,12.8,-40,'landmark')
  frame('street.streetLight.post',-6,9,-5)
  frame('street.signage.flag',6,14,-6.7)
  frame('street.tradeSet.ropeCoil',-12,14,10.9)
  frame('street.fenceRail.ironRail.l2',-4,18,-17.1)
  back('cliff',22,[-23,-13],[-20,1],'nature.cliffFace.overhang.h24')
  back('cliff',11,[-20,1],[-24,15])
  back('cliff',4,[-24,15],[-20,23],'nature.cliffFace.ledge.h6')
  back('cliff',17,[17,-28],[23,-12])
  back('cliff',10,[23,-12],[20,2])
}

// 关税街。报社所在的缓弯石街在高廊和潮沟间转折。铁库与卸货坪分居栈指两侧。
{
  const {floor,link,door,fill,view,frame,back}=precinct('customs_row',10,-10,4.5,[0,3,-3])
  const street=floor('boulevard','street',0,'laneAshport',[[-29,-4],[-18,-1],[6,-1],[16,-4],[28,-4],[28,2],[14,2],[7,5],[-19,5],[-29,1]],wall(7.9),{7:wall(3)})
  const arcade=floor('exchange','terrace',3,'weatheredStone',[[-23,-16],[-6,-20],[13,-18],[22,-15],[17,-11],[5,-8],[-18,-8],[-23,-11]],wall(10.9),{5:wall(3)})
  const dock=floor('unload','quay',-3,'wetCobble',[[-17,12],[7,12],[12,9],[18,9],[18,14],[6,16],[5,20],[0,20],[0,16],[-17,16]],tide(4.9))
  const vault=floor('vault','quay',-3,salt,rect(-27,8,-20,14),tide(4.9))
  link('public','straight',3.8,[street,-4,-1],[arcade,-4,-8])
  link('records','arc',2.3,[street,-15,-1],[arcade,-15,-8],-40)
  link('cases','quaystep',2.5,[dock,4,12],[street,4,5])
  link('ink','tunnel',2.6,[dock,-17,13],[vault,-20,10])
  door('customs_tower',[arcade,-5,-12],2,10.7,7.1,4,'mansard',['arch','lamp','arch'],4)
  door('voyage_exchange',[arcade,8.4,-12],-11,9.4,5.7,3,'dome',['glass','arch','glass'],5.6)
  door('notary_quay',[arcade,-17.8,-12.5],17,6.6,5,2,'hip',['pair','arch'],5.2)
  door('chart_vault',[vault,-24,10.4],37,4.2,4.6,1,'flatTerrace',['arch'])
  door('tide_press',[street,21,-3],-7,7.2,6,3,'gable',['quay','glass'])
  fill('clockmaker','tall',[street,-24,-2.6],-12,4.9,5,3)
  fill('tally','pair',[street,10,-1.9],12,4.8,4.6,2)
  fill('bailiff','shed',[dock,-7,12.45],0,6.3,4.3,1)
  fill('lockers','sail',[dock,15,10.2],-14,5,4.3,2)
  // 台秤在南侧驳岸压顶内，最窄处仍留 4.4 米双向车道。
  street.holes.push(ring(rect(15.82,.48,19.42,1.87)))
  view([street,13.3,.45],-4,-11)
  frame('street.mooring.ring',15,0,1.83,0)
  frame('street.tradeSet.unloading',-12,-3,14.7)
  frame('street.civicMonument.clockPillar',-10,3,-9.4,0,'landmark')
  frame('street.drainage.rainWell',-11,0,3.2)
  frame('street.streetLight.post',16,3,-14)
  frame('street.fenceRail.ironRail.l4',1.45,3,-18.76,-6)
  frame('street.streetLight.post',-3,0,4.5)
  frame('street.tradeSet.ropeCoil',1,-3,18)
  back('skyline',16,[-32,-29],[-13,-24])
  back('skyline',10,[-13,-24],[4,-28])
  back('skyline',14,[4,-28],[24,-24])
  back('cliff',14,[-42,-16],[-40,-8])
}

// 海商坡。学堂有跨越斜坡的廊桥。西侧是独立的卷扬瞭望台，学堂上院可绕行回到坡底。
{
  const {floor,link,door,fill,view,frame,back}=precinct('merchant_terrace',-62,-28,10.5,[0,2.1,4.2,9.1,14])
  const low=floor('palms','lane',0,'laneAshport',[[-20,10],[6,10],[8,15],[-9,19],[-17,17],[-20,14]],rock(14))
  const garden=floor('garden','terrace',2.1,tar,[[1,-13],[17,-13],[22,-8],[19,-1],[10,0],[8,-5],[1,-5]],rock(16),{5:wall(2.1)})
  const high=floor('loge','terrace',4.2,'terrazzo',[[-19,-17],[-5,-18],[-3,-13],[-3,-5],[-19,-5],[-22,-9]],rock(18.1))
  const bridge=floor('astrolabe','bridge_deck',4.2,boards,[[-5,2],[11,2],[11,6],[-5,6]],deck)
  const lookout=floor('belvedere','catwalk',14,'rivetSteel',[[-20,6],[-16,5],[-13,7],[-13,10],[-20,10]],deck)
  const turn=floor('switch','landing',9.1,tar,[[-29,-3],[-27,-3],[-27,4],[-30,4],[-31,0]],rock(23))
  link('outer','switchback',2,[high,-19,-5],[turn,-27,1],-50)
  link('vista','dogleg',1.9,[turn,-27,3],[lookout,-20,9],75)
  link('rising','ramp',3.4,[low,-8,10],[garden,4,-5]).under=[bridge.id]
  link('lawn','arc',2.5,[garden,1,-9],[high,-3,-9],32)
  link('span','bridge',2.7,[high,-4.8,-5],[bridge,-3.5,2])
  link('school','straight',2.2,[garden,7,-5],[bridge,4.8,2])
  link('belvedere','winch',2,[low,-16,10],[lookout,-16,10])
  door('navigation_school',[bridge,7,3.9],-90,4.6,6,2,'gable',['lamp','quay'],.4)
  door('merchant_council',[high,-10,-11.5],-6,9,6.3,3,'hip',['arch','glass','arch'],6)
  door('p.merchant_villa',[garden,13,-6.9],-30,7.8,6.8,2,'mansard',['lamp','glass','lamp'],5)
  fill('east_garden','round',[garden,5,-11.6],10,5.9,5.4,2)
  fill('west_garden','turret',[high,-17,-9],30,5.2,5,3)
  fill('pilot','cliff',[low,-8,15.7],165,6.1,5.4,2)
  view([low,-2.7,13.8],-11,22)
  frame('nature.foregroundFrame.hangingBranch',-18,4.8,15,74)
  frame('street.civicMonument.sundialDais',16,2.1,-3,-7,'landmark')
  frame('street.fenceRail.stoneBalustrade.l4',-10,4.2,-5.1)
  frame('street.signage.flag',-14,14,8)
  frame('street.tradeSet.bookStall',-.3,4.2,3.4)
  frame('street.streetLight.post',4,0,14)
  back('cliff',15,[-27,-23],[-14,-28])
  back('cliff',9,[-14,-28],[2,-24])
  back('cliff',6,[2,-24],[18,-27])
  back('skyline',11,[27,-15],[31,0])
  back('skyline',6,[31,0],[27,7])
}

// 闸坞。船肋下是可走的干底，吊车检修梁悬在坞口，旅客由东侧检票栈登船。
{
  const {floor,link,door,fill,view,gate,frame,back,stall}=precinct('dry_docks',-70,52,0,[0,-6,3])
  // 两个 T 形栈头并入原有岸面，旧档站位和升降桥端点仍在同一层。
  const rim=floor('gatewall','quay',0,'weatheredStone',[[-24,-12],[-19,-17],
    [-8.2,-17],[-8.2,-20.4],[-21.8,-20.4],[-21.8,-22.2],[5.5,-22.2],[5.5,-20.4],[-5.8,-20.4],[-5.8,-17],
    [11.9,-17],[11.9,-22.2],[24.5,-22.2],[24.5,-20.4],[14.3,-20.4],[14.3,-17],
    [17,-17],[23,-12],[23,9],[16,12],[12,12],[12,-10],[-12,-10],[-12,13],[-19,13],[-24,6]],tide(7.4),{2:deck,3:deck,4:deck,5:deck,6:deck,7:deck,8:deck,10:deck,11:deck,12:deck,13:deck,14:deck,20:wall(6),21:wall(6),22:wall(6)})
  const bed=floor('keel','pit',-6,'wetCobble',[[-7,-7],[7,-7],[7,7.2],[10,7.2],[10,12],[-10,12],[-10,7.2],[-7,7.2]],wall(1.3))
  bed.ceiling=2.6
  // 两侧斜撑脚在 x=±2.5，不能只按龙骨的收尖轮廓留洞。
  bed.holes.push(ring([[-2.8,-5.1],[2.8,-5.1],[2.8,6.45],[.55,7],[-.55,7],[-2.8,6.45]]))
  const beam=floor('beam','catwalk',3,'rivetSteel',rect(-17,9,17,12),deck,{0:iron})
  const ticket=floor('line','boardwalk',0,boards,[[17,15],[24,15],[27,19],[26,22],[14,22]],deck)
  link('gate_chain','quaystep',2.5,[bed,-9,7.2],[rim,-9,-10])
  link('platen','straight',2.1,[bed,8.6,7.2],[rim,8.6,-10])
  link('west_hoist','straight',2.1,[rim,-12,2], [beam,-13.5,9])
  link('haul','ladder',1.4,[rim,16,12],[beam,16,12])
  link('gangway','bridge',2.8,[rim,18,11.14285714286],[ticket,20,15])
  door('drydock_one',[rim,-15,-14],0,8.6,6,2,'sawtooth',['quay','lamp','pair'])
  door('pier_ironship',[ticket,22,18.5],-90,3.5,2.2,1,'shed',['lamp'],.5)
  door('p.houseboat',[rim,-21,2],80,7,5,2,'hip',['glass','net'],5.2)
  fill('stevedore','shed',[rim,17,-13],-22,7.1,6.4,2)
  fill('valves','tall',[rim,0,-15],2,6,4,2)
  fill('pumps','pair',[rim,20,-3],-82,5.6,4.7,2)
  fill('timber','shed',[rim,-16.9,-4.6],77,5.7,5.4,1)
  stall('oil',[rim,15.9,2.7],-71)
  view([rim,-4,-12],-5.8,5)
  gate(2,[ticket,18,20],13)
  frame('street.streetLight.boundaryPost',-19.6,0,-21.94)
  frame('street.tradeSet.ropeCoil',-14,0,-20.77,25)
  frame('street.mooring.bollard',-9.4,0,-20.66)
  frame('street.streetLight.boundaryPost',-3.7,0,-21.94)
  frame('street.tradeSet.ropeCoil',2.7,0,-20.8,-17)
  frame('street.mooring.bollard',15.5,0,-20.66)
  frame('street.streetLight.boundaryPost',20.4,0,-21.94)
  frame('street.mooring.bollard',-6,0,-10.4)
  frame('street.tradeSet.ropeCoil',14,0,4)
  frame('street.tradeSet.unloading',-17,0,8)
  frame('street.mooring.bollard',-18,0,12)
  frame('street.fenceRail.pipeRail.l2',9.5,-3,-1.4,90)
  frame('street.streetLight.boundaryPost',0,3,11.6,0,'landmark',beam)
  frame('street.drainage.heatGrate',3,-6,-3)
  frame('street.tradeSet.ropeCoil',3,-6,9)
  frame('street.tradeSet.unloading',-21,0,-9.7,76)
  frame('street.drainage.gutterCover',21,0,6)
  frame('street.tradeSet.cartRepair',-5.4,-6,3,82)
  frame('street.drainage.outlet',-5,-6,-6.8)
  frame('street.fenceRail.pipeRail.l4',-10,3,11.9,0,'foreground',beam)
  frame('street.fenceRail.pipeRail.l4',10,3,11.9,0,'foreground',beam)
  // 北岸仓屋直接按岸台标高承托。
  back('cliff',9,[-33,-22],[-32,-11])
}

// 船厂。三条长短各异的倾斜龙骨，木脚手架架在船台缝里。
{
  const {floor,link,door,fill,view,frame,back}=precinct('shipyard',-132,72,.5,[0,2.4,-2.4])
  const forge=floor('forge','yard',0,'laneAshport',[[-25,-14],[-18,-20],[7,-19],[23,-15],[25,-9],[12,-9],[12,-12],[-6,-12],[-6,-9],[-22,-9]],wall(3.9))
  const a=floor('tug','boardwalk',-2.4,boards,rect(-23,14,-14,18),deck)
  const b=floor('hull','quay',-2.4,salt,[[-8,16],[3,16],[1,20],[-5,21]],tide(1.6))
  const c=floor('barge','boardwalk',-2.4,'rivetSteel',[[13,12],[23,12],[25,17],[18,19],[13,17]],deck)
  const walk=floor('trestle','catwalk',2.4,boards,[[-12,-9],[-9,-9],[-9,13],[-12,13]],deck)
  const rig=floor('iron','catwalk',2.4,'rivetSteel',rect(7,-12,10,7),deck)
  link('tug','ramp',4.25,[forge,-17,-9],[a,-19,14])
  link('liner','ramp',5.8,[forge,-1,-12],[b,-3,16])
  link('tender','ramp',3.8,[forge,16,-9],[c,19,12])
  link('timber','ladder',1.5,[forge,-10.5,-9],[walk,-10.5,-9])
  link('sling','bridge',1.8,[walk,-9,4],[rig,7,4])
  link('iron','ladder',1.5,[forge,8.5,-12],[rig,8.5,-12])
  door('gear_shipworks',[forge,13,-14.6],-14,9.8,6.5,3,'sawtooth',['pair','quay','lamp'])
  door('rivet_smithy',[forge,-15,-14.8],12,7.2,6,2,'gable',['quay','arch'])
  door('keel_canteen',[forge,-3,-17.2],-5,5,4.2,1,'shed',['net','pair'])
  fill('caulk','shed',[forge,-21,-12],54,5,5.3,1)
  fill('boiler','pair',[forge,21,-12],-26,4.3,4.4,2)
  view([forge,-6,-14],-1,12)
  frame('street.fenceRail.pipeRail.l2',-10,2.4,-5,90)
  frame('street.tradeSet.cartRepair',-18,-2.4,16)
  frame('street.tradeSet.ropeCoil',-6,-2.4,18)
  frame('street.tradeSet.unloading',21,-2.4,15)
  frame('street.streetLight.post',-10,2.4,10)
  frame('street.signage.posterColumn',9,2.4,-4,0,'landmark')
  frame('street.drainage.gutterCover',-16.45,-1.2,2.5,85)
  frame('street.drainage.gutterCover',.6,-1.2,2,87)
  frame('street.drainage.gutterCover',18.9,-1.2,1.5,98)
  back('skyline',10,[-26,-30],[-9,-24])
  back('skyline',15,[-9,-24],[12,-29])
  back('skyline',7,[12,-29],[24,-30])
  back('cliff',8,[-34,-20],[-32,8])
}

// 鱼市铁柱长棚，背街汤屋从两个方向可达；南岸开一条缺口供带冰货船靠泊。
{
  const {floor,link,door,fill,view,frame,back,stall}=precinct('fish_market',10,56,1.2,[0,-2.7,1.8])
  const hall=floor('auction','plaza',0,'laneAshport',[[-22,-4],[-10,-8],[12,-8],[18,-5],[22,1],[17,4],[6,4],[5,1],[-3,1],[-4,5],[-17,5],[-22,2]],wall(4.7),{5:wall(2.7),9:wall(2.7)})
  const saltPan=floor('brine','lane',1.8,'wetCobble',[[-14,-14],[-5,-18],[8,-16],[14,-11.25],[-13,-11.25]],wall(6.4),{3:wall(1.8)})
  const slip=floor('ice','quay',-2.7,'tidalWet',[[-19,9.9],[-4,9.9],[-4,14],[8,14],[8,9],[16,9],[22,13],[16,17],[-15,18]],tide(1.95))
  link('cold','quaystep',3.15,[slip,-9,9.9],[hall,-9,5])
  link('auction','arc',2.3,[slip,12,9],[hall,12,4],-40)
  link('steam','straight',2.5,[hall,6,-8],[saltPan,6,-11.25])
  link('spice','arc',2,[hall,-7,-8],[saltPan,-7,-11.25],36)
  door('fish_hall',[hall,-1,-3.4],0,7.8,5.6,2,'gable',['net','arch','quay'])
  door('brine_bath',[saltPan,1,-14.2],-5,7,4.6,2,'hip',['lamp','arch'],3.6)
  door('p.net_loft',[hall,-17,-.8],62,5.9,5,3,'shed',['net','pair'])
  fill('eels','sail',[hall,14,-2.7],-35,5.8,5.5,2)
  fill('brine_shed','shed',[slip,-15,11.8],12,5.7,4.7,1)
  fill('kilns','pair',[saltPan,-10,-13.8],8,4.8,4,2)
  stall('salmon',[hall,-10.5,-.42],9)
  stall('ice_salt',[slip,17.05,13.8],-66)
  view([hall,9,-5.6],-3,-1.5)
  frame('street.tradeSet.fishLine',10.8,0,-6.4,-30)
  frame('street.tradeSet.drying',-13,0,3.8,11)
  frame('street.tradeSet.ropeCoil',-12,0,-5.9)
  frame('street.tradeSet.grainScale',3,0,.25,10,'landmark')
  frame('street.tradeSet.unloading',15,-2.7,14)
  frame('street.mooring.bollard',-4.4,-2.7,14.4)
  frame('street.tradeSet.ropeCoil',5,-2.7,15.3)
  frame('street.tradeSet.stallCanopy',8.3,0,2.9,5)
  back('skyline',9,[-30,-19],[-27,-4])
  back('skyline',11,[-19,-23],[-2,-27])
  back('skyline',7,[-2,-27],[2,-22])
  back('skyline',10,[17,-25],[25,-21])
}

// 水手街的退台阳台越过两条窄巷，中段可以直接走到歌舞厅的侧挑台。
{
  const {floor,link,door,fill,view,frame,back,stall}=precinct('sailors_row',76,56,1.5,[0,-1.5,3])
  const saw=floor('jaws','street',0,'laneAshport',[[-25,-4],[-22,-7],[-17,-9],[-8,-9],[-8,-5],[1,-5],[4,-10],[15,-10],[15,-6],[23,-6],[26,-1],[21,3],[13,3],[13,0],[6,0],[6,4],[-5,4],[-5,1],[-13,1],[-13,5],[-21,5]],tide(4.85))
  const shore=floor('launch','boardwalk',-1.5,boards,[[-23,7.8],[-12,7.8],[-12,11],[-5,11],[-5,6.8],[6,6.8],[6,12],[13,12],[13,5.8],[22,5.8],[22,10],[18,10],[18,16],[-17,16],[-17,12],[-23,12]],deck)
  const rail=floor('veranda','catwalk',3,boards,[[-18,-5.8],[-9,-5.8],[-7,-2],[0,-2],[2,-5],[5,-5],[2,1],[-8,1],[-10,-3],[-18,-3]],deck)
  const wing=floor('stage','catwalk',3,boards,rect(6,-6,19,-3.8),deck)
  link('tap','quaystep',2.2,[shore,-17,7.8],[saw,-17,5])
  link('boards','straight',2.4,[shore,18,5.8],[saw,18,3])
  link('boat','quaystep',2.7,[shore,1,6.8],[saw,1,4])
  link('upper','straight',2,[saw,-25,-4],[rail,-18,-4])
  link('crow','bridge',1.8,[rail,4.9,-4.8],[wing,6,-4.9])
  link('fly','ladder',1.3,[saw,17,-6],[wing,17,-6])
  door('anchor_tavern',[saw,-13.5,-6.7],4,7.8,6.6,3,'mansard',['quay','lamp','glass'])
  door('tidewatch_inn',[saw,-3.7,-3.6],-3,7.2,7,3,'gable',['net','lamp'])
  door('harbor_arms',[saw,21,-3.8],-37,4.7,5.4,2,'shed',['lamp','quay'])
  door('shanty_hall',[saw,9.5,-7.8],-6,9.4,7.6,2,'hip',['lamp','glass','lamp'])
  fill('galley','sail',[saw,-21,-7.2],33,4.9,5,2)
  fill('bars','shed',[shore,8,13.8],180,5,4,1)
  stall('rum',[saw,-17,-.49],32)
  stall('tobacco',[shore,-1.4,12.7],151)
  view([saw,-20,1.7],-11,-5.4)
  frame('street.tradeSet.ropeCoil',-21,0,3.8)
  frame('street.drainage.rainWell',7,0,-.9)
  frame('street.mooring.ring',13.3,0,1.8)
  frame('street.streetLight.post',-9,0,.58,0,'landmark')
  frame('street.mooring.bollard',-15,-1.5,14)
  frame('street.mooring.ring',-7,-1.5,12)
  frame('street.mooring.bollard',16,-1.5,13)
  frame('street.fenceRail.woodFence.l4',-13,3,-3.1)
  frame('street.fenceRail.ironRail.l4',11,3,-3.95)
  frame('street.tradeSet.lanternRack',-.3,3,-1.4)
  back('skyline',8,[-22,-18],[-5,-21])
  back('skyline',13,[12,-22],[21,-18])
}

// 三座仓的货门向侧水道开启。潮位栈与屋脊行吊在同一航线上错层交叉。
{
  const {floor,link,door,fill,view,frame,back,stall}=precinct('warehouses',96,116,.6,[0,1.2,-2.4,4.8])
  const bank=floor('apron','quay',1.2,tar,[[-24,-15],[-13,-19],[7,-19],[25,-15],[23,-10],[-23,-10]],tide(5.2),{4:wall(1.2)})
  bank.holes.push(ring(rect(-14.26,-15.04,-12.62,-13.68)))
  const red=floor('tea','quay',0,boards,[[-22,-7.6],[-12,-7.6],[-12,12],[-14,15],[-22,15]],tide(4))
  const white=floor('salt','quay',0,'laneAshport',rect(-5,-7.6,5,18),tide(4))
  const blue=floor('cloth','quay',0,boards,[[12,-7.6],[22,-7.6],[24,9],[20,13],[12,13]],tide(4))
  const jetty=floor('gangplank','boardwalk',-2.4,boards,[[-23,19.5],[-13,19.5],[-8,21],[12,21],[13,17.5],[21,17.5],[21,22],[-22,23]],deck)
  jetty.ceiling=-.35
  const line=floor('trolley','catwalk',4.8,'rivetSteel',rect(-19,11,19,13),deck,{0:iron})
  link('red','quaystep',2.45,[red,-14,-7.6],[bank,-14,-10])
  link('white','straight',2.9,[white,2,-7.6],[bank,2,-10])
  link('blue','quaystep',2.3,[blue,14,-7.6],[bank,14,-10])
  link('rafts','quaystep',2,[jetty,-16,19.5],[red,-16,15])
  link('tow','straight',2.4,[jetty,15,17.5],[blue,15,13])
  link('signal','ladder',1.6,[blue,14,13],[line,14,13])
  link('sacks','ladder',1.4,[red,-12,11],[line,-12,11])
  link('weigh','bridge',1.8,[white,-5,8],[red,-12,8])
  link('sail','bridge',2.1,[white,5,9],[blue,12,9])
  door('quay_appraiser',[bank,-6,-14.2],9,7.8,6.3,3,'hip',['glass','arch','lamp'],3)
  door('post_office',[bank,11.5,-13.8],-12,7,5.4,2,'mansard',['pair','lamp'])
  door('p.quay_rowhouse',[blue,17,-1],-90,7.2,5,3,'gable',['net','lamp'],4)
  fill('tea','shed',[red,-16,1],90,12.8,6,2)
  fill('salt','court',[white,1,0],90,13,6,2)
  fill('cloth','sail',[blue,17,6.3],-90,5.7,5.7,2)
  fill('customs','tall',[bank,-19,-13],14,4.9,5,3)
  stall('unclaimed',[bank,.4,-15.4],-17)
  stall('carter',[white,-1,12.4],-21)
  view([bank,-10,-11.4],-7,9)
  frame('street.tradeSet.unloading',-13.4,0,-3)
  frame('street.tradeSet.drying',-14,0,4,90)
  frame('street.tradeSet.ropeCoil',-19,0,13)
  frame('street.drainage.rainWell',20,1.2,-12)
  frame('street.tradeSet.grainScale',5.9,1.2,-15)
  frame('street.mooring.bollard',2,0,16)
  frame('street.tradeSet.unloading',3,0,3,90)
  frame('street.signage.posterColumn',0,4.8,12.6,0,'landmark')
  frame('street.mooring.bollard',-7,-2.4,22)
  frame('street.mooring.bollard',7,-2.4,21.5)
  frame('street.fenceRail.pipeRail.l4',-8,4.8,12.9)
  frame('street.fenceRail.pipeRail.l4',9,4.8,12.9)
  back('skyline',14,[-28,-24],[-18,-29])
  back('skyline',8,[3,-29],[8,-26])
  back('skyline',11,[8,-26],[25,-28])
}

// 防波堤。石笼胸墙顺弯折的堤顶落向石龛，内湾岩洞另有水线入口。
{
  const {floor,link,door,view,gate,frame,back}=precinct('breakwater',-62,132,0,[0,1.5,-2.1])
  const spit=floor('causeway','quay',0,'weatheredStone',[[-13,-28],[-5,-28],[1,-11],[1,-5],[11,16],[13,23],[8,29],[3,24],[4,18],[-5,-3],[-6,-10]],tide(3.5))
  spit.holes.push(ring([[-6.65,-27.32],[-6.11,-27.52],[-4.71,-23.72],[-5.25,-23.52]]))
  const guard=floor('sea_wall','terrace',1.5,'copingStone',[[-.3,-24],[2,-24],[5,-11],[5,-5],[12,10],[9,11],[2.8,-4],[2.8,-11]],tide(4.85),{5:wall(1.5)})
  const cave=floor('cove','quay',-2.1,salt,[[-13,-6],[-9,-6],[-8,0],[-6,6],[-8,12],[-13,10]],tide(1.28))
  const reef=floor('grotto','landing',-2.1,'tidalWet',rect(-5,13,0,17),tide(1.4))
  link('parapet','straight',1.9,[spit,-1.82352941176,-19],[guard,.8923076923,-19])
  link('rollers','quaystep',1.8,[cave,-8,0],[spit,-3.71428571429,0])
  link('cut','tunnel',2,[cave,-8,12],[reef,-5,15])
  link('shrine','fan',1.8,[reef,0,15],[spit,3.57142857143,17],-44)
  door('smugglers_cove',[cave,-11,4],90,5,3.8,1,'shed',['quay','net'])
  door('jetty_watch',[guard,4.82,-9],-90,4,3.6,2,'hip',['lamp','glass'])
  door('tide_shrine',[spit,9.5,21],-75,3.7,2.4,1,'gable',['arch'])
  gate(1,[spit,7.5,26.6],15)
  view([spit,-8.9,-22],-.7,-6)
  frame('street.mooring.bollard',-11.6,0,-26)
  frame('street.mooring.bollard',-6.9,0,-13)
  frame('street.mooring.ring',-.2,0,-8)
  frame('street.streetLight.boundaryPost',3,1.5,-4,0,'landmark')
  frame('street.fenceRail.ironRail.l4',6,1.5,.65,116)
  frame('street.streetLight.post',9.5,1.5,9)
  frame('street.tradeSet.ropeCoil',.5,0,7.4,25)
  frame('street.mooring.ring',11,0,18)
  back('cliff',6,[-31,-32],[-21,-38])
}

// 底舱。碎木巷沿搁浅船底拐入骰屋，下层回船腹，中层绕染坊，上层走晾网廊。
{
  const {floor,link,door,fill,view,frame,back}=precinct('bilge_slums',20,116,-1.5,[0,1.8,3.6])
  const belly=floor('hulk','boardwalk',0,boards,[[-19,-13],[-9,-13],[-9,-8],[-3,-8],[-3,3],[4,3],[4,7],[-7,7],[-7,-4],[-14,-4],[-14,5],[-18,5]],deck)
  belly.ceiling=3.2
  const tail=floor('knot','boardwalk',0,'boardwalk',[[8,2],[16,2],[16,-4],[20,-4],[20,10],[13,10],[13,6],[8,6]],deck)
  const run=floor('linen','catwalk',1.8,boards,[[-14,10],[3,10],[3,14],[-10,14],[-10,17],[-16,17]],deck)
  const high=floor('tar','catwalk',3.6,boards,[[-11,-1],[10,-1],[10,-10],[18,-10],[18,-6],[14,-6],[14,2],[-11,2]],deck)
  const loft=floor('cards','catwalk',3.6,boards,rect(-18,-8,-14,-1),deck)
  link('knot','bridge',1.8,[belly,4,4],[tail,8,4])
  link('dye','straight',1.95,[belly,-4,7],[run,-3,10])
  link('lines','ladder',1.3,[belly,-14,-4],[loft,-14,-4])
  link('gallows','bridge',1.7,[loft,-14,-2],[high,-11,.5])
  link('ratlines','ladder',1.5,[tail,16,-4],[high,16,-6])
  door('bilge_dice',[loft,-15.9,-5.3],15,4.9,4,2,'shed',['lamp','pair'],.38)
  door('blind_tide_hold',[belly,-12,-9.8],-22,6.1,5.3,1,'gable',['quay','net'],1.7)
  door('tar_apothecary',[high,5,.1],-3,4.7,4.4,2,'gable',['net','glass'],.4)
  fill('ragpicker','sail',[tail,18.6,5],-89,4.7,4.2,2)
  fill('washer','pair',[run,-9,13],175,5.4,4.2,3,3.4)
  fill('shack','cliff',[high,14,-7],3,4,5,2)
  fill('strand','pair',[belly,-15.8,2.6],166,4.1,4.5,2)
  view([belly,-4.7,5],-8,-5)
  frame('street.tradeSet.drying',-12,1.8,11.4,0,'foreground',run)
  frame('street.mooring.bollard',-6.6,0,6.7)
  frame('street.streetLight.post',9,3.6,1.1)
  frame('street.tradeSet.ropeCoil',-6,3.6,1.4)
  frame('street.mooring.bollard',10,0,5.6)
  frame('street.tradeSet.ropeCoil',-10,0,-6,0,'landmark')
  back('skyline',8,[-28,-17],[-20,-21])
  back('skyline',6,[-6,-19],[6,-23])
  back('skyline',10,[6,-23],[21,-22])
  back('skyline',9,[-28,9],[-26,-14])
}

// 教区半圆钟坪。钟坪正面双弧梯错开书铺，低处直梯沿救护所外墙下降。
{
  const {floor,link,door,fill,view,frame,back}=precinct('parish_slope',60,-72,15,[0,1.8,-3.6])
  const aisle=floor('cloister','lane',0,'pilgrimSlab',[[-20,-5],[-16,-8],[-10,-1],[-6,2],[6,2],[10,-1],[16,-7],[20,-4],[16,4],[9,7],[-9,7],[-16,4]],wall(18.4),{9:wall(3.6)})
  const bell=floor('apse','terrace',1.8,'terrazzo',[[-12,-8],[-11,-13],[-6,-17],[1,-18],[9,-15],[12,-10],[11,-5],[6,-2],[-5,-2],[-10,-5]],rock(20.3),{7:wall(1.8)})
  const clinic=floor('hospice','lane',-3.6,'cobble',[[-14,15.5],[10,15.5],[14,18],[3,19],[-12,19]],rock(15))
  link('cantor','arc',2.25,[aisle,-4,2],[bell,-4,-2],-60)
  link('pilgrim','arc',2.5,[aisle,4,2],[bell,4,-2],64)
  link('porters','straight',2.4,[clinic,-5,15.5],[aisle,-5,7])
  link('vigil','dogleg',2.1,[clinic,7,15.5],[aisle,7,7],25)
  door('parish_church',[bell,-.5,-7],-4,10.2,9.1,3,'gable',['glass','arch','glass'],5)
  door('seaman_hospice',[clinic,1.5,17.6],173,7.8,5,2,'hip',['pair','glass'])
  door('bell_bookshop',[aisle,12.5,-.9],148,5.4,4.4,2,'shed',['lamp','pair'])
  fill('rectory','turret',[aisle,-15,-3],124,5.6,5,2)
  fill('vestry','pair',[bell,8,-8],-48,4.7,4.8,2)
  view([aisle,-10,4.2],0,-5)
  frame('street.fenceRail.stoneBalustrade.l4',-10,0,6.2,-22)
  frame('street.civicMonument.obelisk',-8,1.8,-7,10,'landmark')
  frame('street.fenceRail.stoneBalustrade.l4',-2,1.8,-17.2,7)
  frame('street.tradeSet.bookStall',16,0,-1,-42)
  frame('street.civicMonument.sundialDais',.3,0,5.8)
  frame('street.streetLight.post',-12,-3.6,17.2)
  frame('street.fenceRail.ironRail.l4',10,-3.6,18.1)
  back('skyline',11,[-24,-17],[-12,-25])
  back('cliff',10,[14,-26],[30,-12])
}

// 漂流滩。高潮垛下方是弧形卵石带，木排车道和潮池间的浅阶各走一边。
{
  const {floor,link,door,fill,view,frame,back,stall}=precinct('salvage_beach',-140,142,-.5,[0,1.2,-1.2])
  const bank=floor('shingle','yard',0,'riverPebble',[[-27,2],[-17,-4],[-4,-7],[7,-6],[19,-1],[26,5],[23,9],[14,4],[4,1],[-6,1],[-17,4],[-22,8]],{kind:'skirt',style:'sand',drop:3})
  const crates=floor('bales','terrace',1.2,boards,[[-22,-10],[-8,-14],[6,-16],[18,-10],[17,-5],[6,-9],[-6,-9.4],[-16,-7]],wall(4.1),{5:wall(1.2)})
  const pool=floor('pools','quay',-1.2,'sandRipple',[[-24,12],[-12,6],[-6,3.4],[5,3.4],[14,7],[25,13],[19,18],[8,12],[-4,15],[-16,17]],tide(1.7))
  // 两片潮池共用连续沙底。
  link('barrows','ramp',2.6,[bank,4,-6.2727272727],[crates,16,-5.3636363636])
  link('buoys','quaystep',2.3,[bank,-4,-7],[crates,-4,-9.33333333333])
  link('stone','quaystep',2.2,[pool,2,3.4],[bank,2,1])
  link('net','ramp',2,[pool,-11,5.56666666667],[bank,-22,8])
  door('salvage_divers',[crates,-12,-10],16,7.2,5.6,2,'hip',['quay','glass'])
  door('driftwood_yard',[crates,6,-11.3],-16,8.4,5,2,'sawtooth',['net','pair','quay'])
  door('beach_lamp_hut',[pool,19,13.3],-54,5.2,4,1,'gable',['lamp','glass'])
  fill('salvagers','shed',[bank,-18,-.9],32,4.7,3.9,1)
  fill('drying','pair',[crates,-2,-12.8],6,4.9,4,1)
  stall('copper',[bank,-1.7,-2.8],-18)
  stall('finds',[pool,-2,9.9],33)
  view([bank,14,1.5],18,13)
  frame('street.tradeSet.drying',18,0,1.1,-35)
  frame('street.mooring.bollard',24,0,6.5)
  frame('street.tradeSet.unloading',-10,0,-2,18)
  frame('street.tradeSet.ropeCoil',8,0,.8,35)
  frame('street.mooring.ring',-17,-1.2,15)
  frame('street.tradeSet.ropeCoil',-8,-1.2,14.6)
  frame('street.tradeSet.fishLine',.2,-1.2,12.6,18)
  frame('street.mooring.bollard',8,-1.2,8)
  frame('street.streetLight.boundaryPost',16,-1.2,14,0,'landmark')
  back('cliff',7,[-32,1],[-23,-19])
  back('cliff',11,[-22,-24],[-6,-27],'nature.cliffFace.ledge.h12')
  back('cliff',6,[-6,-27],[8,-23])
  back('cliff',3,[8,-23],[11,-30],'nature.cliffFace.ledge.h6')
}

// 道路采用全城坐标；原蓝图每一对相邻区都保留双向通行。
// 端点用当地岸线坐标。其间的折点沿潮沟和崖脚走，不经过相邻建筑的地基。
type Terminal=[keyof typeof routes,string,number,number]
function terminal([slug,key,x,z]:Terminal) {
  const d=districts[idOf(slug)]!
  const local=endpoint([d.surfaces.find(s=>s.id===d.id+'.s.'+key)!,x,z])
  return {...local,at:translated(local.at,d.origin)}
}
function road(kind:Kind,width:number,start:Terminal,end:Terminal,via:V3[]=[]) {
  const id='ashport.road.'+start[0]+'~'+end[0]
  const c=passage(id,kind,width,terminal(start),terminal(end))
  if(via.length) c.centerline=[c.from.at,...via,c.to.at]
  roads.push(c)
}
road('straight',3,['east_bridge','inspection',-30,0],['bridge_west','shoulder',22,-9])
road('bridge',2.6,['lighthouse_cliff','rim',14,1],['cliff_stairs','crest',-14,-22],[xyz(-77,30,-87)])
road('bridge',3.8,['bridge_west','shoulder',-22,-5],['customs_row','boulevard',28,0],[xyz(48,4.5,-6)])
road('straight',3,['cliff_stairs','drip',-8,24],['customs_row','exchange',-23,-11])
// 先横过油库高侧，避开炉顶双烟囱和低层炉门，在海蚀台转向卷扬瞭望台。
road('lift',2.2,['lighthouse_cliff','rim',-7,10],['merchant_terrace','belvedere',-18.6,10],
  [xyz(-111,30,-80.3),xyz(-106.5,29.7,-69),xyz(-97,29,-49),xyz(-94,26.3,-14),xyz(-81,25,-13)])
road('dogleg',3,['customs_row','boulevard',-29,0],['merchant_terrace','palms',8,15])
road('lift',2.4,['merchant_terrace','palms',-2,17.35294117647],['dry_docks','gatewall',8,-17],
  [xyz(-59,8.3,2),xyz(-59,5.1,15)])
road('ramp',3.5,['dry_docks','gatewall',-24,-6],['shipyard','forge',25,-9],[xyz(-103,.17,50)])
road('ramp',3,['customs_row','unload',3,20],['fish_market','brine',8,-16],[xyz(20,2,23)])
road('bridge',3.4,['dry_docks','gatewall',23,4],['fish_market','auction',-20,3.2],[xyz(-28,.5,64)])
road('straight',3,['bridge_west','fishing',2,18],['sailors_row','jaws',2.5,-7.5])
road('bridge',3,['fish_market','auction',22,1],['sailors_row','jaws',-23.7,-1.075],[xyz(42,1.3,60)])
road('ramp',3.2,['sailors_row','launch',1.5,16],['warehouses','apron',4.35,-19],[xyz(87,1.1,87)])
road('bridge',2.7,['dry_docks','gatewall',-15,13],['breakwater','causeway',-10,-28],[xyz(-80,0,79)])
road('bridge',2.25,['fish_market','ice',7,17.29032258],['bilge_slums','hulk',-18,-13],[xyz(11,-1.5,91)])
road('bridge',2.2,['warehouses','tea',-22,10],['bilge_slums','knot',20,-1],[xyz(56,-1,113)])
road('ferry',2.4,['breakwater','causeway',11,16],['bilge_slums','linen',-15,17],[xyz(-17,0,133)])
road('switchback',2.8,['bridge_west','shoulder',6,-9],['parish_slope','hospice',8,18.54545454545])
road('ramp',3,['cliff_stairs','steam',15,10],['parish_slope','cloister',-20,-5],[xyz(11,15.6,-65)])
road('ferry',2.4,['shipyard','hull',-5,21],['salvage_beach','bales',17,-5],[xyz(-122,-1,111)])
road('bridge',2.5,['breakwater','causeway',3,24],['salvage_beach','shingle',26,5],[xyz(-91,-.3,164)])

const ashport:CityLayoutV4={
  cityId:'ashport',layoutVersion:4,topology:'crescent-shore+inlet-two-banks+cliff-zigzag',
  districts,roads,overview:{outline:{},roads:[],labels:{}},legacy:{doors:{},anchors:{}},
  civilization:ring([[-163,-131],[-60,-140],[98,-116],[132,-58],[140,-22],[140,2],[127,42],
    [138,136],[106,158],[24,154],[-32,164],[-54,161],[-73,168],[-113,163],[-174,170],[-183,139],[-175,41]])
}
ashport.overview=cityOverview(ashport)
export default ashport
