import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import { cityOverview } from '../../space3d/projection.ts'
import type { CityLayoutV4, Connection, DistrictLayout, Lot, Ring, Surface, V3 } from '../../space3d/types.ts'

// 沉钟。平面点按 x,z 记，标高只在岩层上给一次。门、机位、楼梯和跨区路线引用岩层。
type Point = [number,number]
type Level = { d:DistrictLayout, s:Surface, y:number }
const ring = (points:Point[]):Ring => points.map(([x,z])=>({x,z}))
const at = (x:number,y:number,z:number):V3 => ({x,y,z})
const slab = (x:number,z:number,u:number,v:number):Point[] => [[x,z],[u,z],[u,v],[x,v]]
const districts:CityLayoutV4['districts'] = {}
const roads:Connection[] = []
const shale='mornhallFloorShale', iron='mornhallRoofCage', stone='mornhallCutRock', vein='mornhallOreVein'
const north=180, east=90, west=-90
const rad=(a:number)=>a*Math.PI/180

function vault(name:string,x:number,y:number,z:number,bands:number[],wall:Point[],height:number,face:string) {
  const id='mornhall.d.'+name
  const d:DistrictLayout={
    id,origin:at(x,y,z),bands,surfaces:[],connections:[],lots:[],framing:[],views:[],gates:[],
    backdrop:[{kind:name==='surface_fort'?'cliff':'cavern',ring:ring(wall),height,style:'nature.cliffFace.'+face+'.h24'}],
    spawn:{surface:'',at:at(0,0,0),facing:0}
  }
  districts[id]=d
  return d
}

// 每个台阶切到共同基岩。铁廊、悬空栈桥单独封底；开口和栏杆只在指定边。
function cut(d:DistrictLayout,name:string,y:number,kind:Surface['kind'],points:Point[],mat=shale,
             edges='',holes:Point[][]=[]):Level {
  const deck=['catwalk','bridge_deck','boardwalk'].includes(kind)
  const drop=+(y-Math.min(...d.bands)+2.7).toFixed(2)
  const s:Surface={id:d.id+'.s.'+name,kind,elevation:{kind:'flat',y},material:mat,
    layer:d.bands.filter(h=>h<y).length,
    outline:ring(points),holes:holes.map(ring),edge:points.map((_,i)=>{
      switch(edges[i]){
        case 'o':return {kind:'open'}
        case 'r':return {kind:'rail',style:'iron'}
        case 'w':return {kind:'water',drop:y+2.3}
        case 's':return {kind:'skirt',style:'scree',drop}
        default:return deck?{kind:'rail',style:'iron'}:
          {kind:'retain',drop,style:drop<=2.4?'arch.retainWallRegional.mornhall.h24':'arch.retainWallRegional.mornhall.h48'}
      }
    })}
  d.surfaces.push(s)
  return {d,s,y}
}
function view(l:Level,x:number,z:number,u:number,v:number,note:string) {
  const angle=Math.atan2(x-u,z-v)
  l.d.spawn={surface:l.s.id,at:at(x,l.y,z),facing:Math.atan2(u-x,v-z)}
  l.d.views.push({id:l.d.id+'.view.'+l.s.id.split('.').at(-1),at:l.d.spawn.at,angle,note})
}
function gate(l:Level,id:number,x:number,z:number,facing:number) {
  l.d.gates.push({gateId:'mornhall.gate.'+id,surface:l.s.id,at:at(x,l.y,z),facing:rad(facing)})
}
function frame(l:Level,asset:string,x:number,z:number,yaw=0,h=0,kind='frame',footprint?:Ring) {
  l.d.framing.push({kind,at:at(x,l.y+h,z),yaw:rad(yaw),asset,...(footprint&&{footprint})})
}
const lip='nature.foregroundFrame.rockLip', frost='nature.foregroundFrame.icicles'
const rack='street.tradeSet.lanternRack', ore='street.tradeSet.oreCart', tooth='nature.rockSet.stalagmite.m'
const post='street.streetLight.minerLamp'
const bay:Record<string,string>={w:'StoneWindow',g:'CageGate',m:'OreFront',b:'BellArch'}

// 从立面中点沿局部 -Z 凿进岩壁。字母序列是每一开间的石窗、笼栅、矿柜或钟拱。
function lot(l:Level,key:string,x:number,z:number,degrees:number,w:number,depth:number,
             stories:number,roof:string,bays:string,plinth?:number) {
  const home=key.startsWith('p.'),fill=key.startsWith('+'),mark=key.startsWith('*')
  const owner=fill?l.d.id+'.infill.'+key.slice(1):'mornhall.'+(home?key:'b.'+(mark?key.slice(1):key))
  const yaw=rad(degrees),sin=Math.sin(yaw),cos=Math.cos(yaw)
  const world=(u:number,v:number)=>({x:x+u*cos+v*sin,z:z-u*sin+v*cos})
  const footprint=slab(-w/2,-depth,w/2,0).map(([u,v])=>world(u,v))
  const base={y:l.y,plinth:plinth??Math.max(.36,l.y-Math.min(...l.d.bands)+.85)}
  const block:Lot={owner,footprint,base,yaw,stories,
    roof:'arch.roofModule.'+roof+'.w'+(w<7.6?6:w<10.5?9:12),
    facade:{edge:2,bays:bays.startsWith('arch.')?[bays]:[...bays].map(b=>'arch.facadeBayRegional.mornhall'+bay[b]+'.w45')},
    hookId:fill?'':home?hookIdForProperty(owner):hookIdForBuilding(owner)}
  const threshold=at(x,l.y,z),outside={...world(0,1.18),y:l.y}
  if(mark) {
    block.service=true
    block.workface=[{at:threshold,front:outside}]
  } else if(!fill)block.door={threshold,outside,facing:yaw,surface:l.s.id,room:primaryRoomId(owner)}
  l.d.lots.push(block)
}
type End=[Level,number,number]
function end([l,x,z]:End,global:boolean) {
  const o=global?l.d.origin:at(0,0,0)
  return {surface:l.s.id,at:at(x+o.x,l.y+o.y,z+o.z)}
}
function link(name:string,kind:Connection['kind'],a:End,b:End,width:number,via:V3[]=[]){
  const d=a[0].d,global=d!==b[0].d,from=end(a,global),to=end(b,global)
  const id=global?'mornhall.road.'+d.id.slice(11)+'~'+b[0].d.id.slice(11):d.id+'.c.'+name
  const c:Connection={id,kind,from,to,width,clearance:2.25,centerline:[from.at,...via,to.at]}
  if(global)roads.push(c)
  else d.connections.push(c)
  return c
}

// 长阶每跑最多 16 级。街面之间的余长分给中间休息台及首尾平道。
function stair(name:string,a:End,b:End,width:number,kind:Connection['kind']='straight',bow=0) {
  const c=link(name,kind,a,b,width),p=c.from.at,q=c.to.at
  const dist=Math.hypot(q.x-p.x,q.z-p.z),dy=q.y-p.y
  const count=Math.round(Math.abs(dy)/.168),flights=Math.ceil(count/16)
  const rise=dy/count,tread=Math.min(.31,(dist-(flights-1)*1.2)/count)
  const rest=flights===1?0:Math.min(2.3,(dist-count*tread)/(flights-1))
  let run=Math.max(0,(dist-count*tread-(flights-1)*rest)/2)
  const along=(s:number,n:number)=>{
    const t=s/dist,k=bow*4*t*(1-t)/dist
    return at(p.x+(q.x-p.x)*t+(q.z-p.z)*k,p.y+rise*n,p.z+(q.z-p.z)*t-(q.x-p.x)*k)
  }
  const anchors=[p]
  if(run>.001)anchors.push(along(run,0))
  for(let n=1;n<=count;n++){
    run+=tread
    anchors.push(along(run,n))
    if(n<count&&Math.floor(n*flights/count)>Math.floor((n-1)*flights/count)){
      const middle=along(run+rest/2,n)
      ;(c.landings??=[]).push({at:middle,size:{x:Math.max(1.2,rest),z:Math.max(1.2,rest)}})
      run+=rest
      anchors.push(along(run,n))
    }
  }
  if(dist-run>.001)anchors.push(q)
  else anchors[anchors.length-1]=q
  c.steps={anchors,riser:Math.abs(rise),tread}
  c.centerline=anchors
  return c
}

// 机具站位是原蓝图的区内高度。高出主街的检修层沿同一条竖轨伸出，不扩大下层基座。
function shaft(name:string,base:Level,x:number,z:number,count:number,occupied:Level[],side:1|-1=1) {
  const stops=Array.from({length:count},(_,i)=>6*i)
  const levels=stops.map(y=>{
    const existing=occupied.find(l=>l.y===y)
    if(existing)return existing
    const a=x-1.65-(y%18)/12,b=x+2.4+(y%24)/12,v=z+side*(2.35+y%30/24)
    const pts:Point[]=[[a,z],[b,z],[b,v-side*.6],[b-.6,v],[a,v]]
    return cut(base.d,name+y,y,'catwalk',side===1?pts:pts.reverse(),'rivetSteel',side===1?'o':'rrror')
  })
  const c=link(name,'lift',[base,x,z],[levels.at(-1)!,x,z],2.1)
  c.machine={kind:'cage',stops}
  // 岩顶从最高停靠层起算。外围围岩与分区内壁共用同一条闭环和起拱标高。
  const shell=base.d.backdrop.find(b=>b.kind==='cavern')!
  shell.height=Math.max(shell.height,stops.at(-1)!+22)
  const ys=[...new Set([...base.d.bands,...stops])].sort((a,b)=>a-b)
  for(const s of base.d.surfaces)if(s.elevation.kind==='flat')s.layer=ys.indexOf(s.elevation.y)
  return levels
}

// L0 荒原。院门在风口，东侧军需台和背风凹院相差两跑长阶。
const fort=vault('surface_fort',0,300,-150,[0,3,-3],[[-28,16],[-28,-22]],6,'ledge')
const court=cut(fort,'breach',0,'yard',[[-14,-9],[-5,-9],[-5,-16],[3,-16],[3,-10],[7,-10],[7,-3],[4,0],[4,1],[-11,1],[-14,-2]],'snowSlush','ssoss---s-s')
const parapet=cut(fort,'parapet',3,'terrace',[[14,-12],[19,-12],[21,-9],[21,2],[14,2]],stone)
const well=cut(fort,'windlass',-3,'pit',[[-10,8],[5,8],[10,12],[10,16],[-7,16],[-10,14]],iron)
stair('guard',[court,7,-6],[parapet,14,-6],2.8,'arc',.72)
stair('sally',[well,-3,8],[court,-3,1],3.6)
link('baggage','lift',[well,5,8],[parapet,14,0],2,[at(11,-3,4),at(11,3,4)]).machine={kind:'cage',stops:[-3,3]}
lot(court,'surface_wayfarer_inn',-14,-5,east,7,5,2,'gable','ww')
lot(parapet,'fort_quartermaster',17.5,-12,0,7.6,5,1,'shed','mg')
lot(well,'surface_blockhouse',-10,11,east,8.5,6,2,'flatTerrace','gbg')
lot(court,'+picket',5,-10,0,3.8,4,1,'hip','g')
gate(court,0,-1,-16,north)
view(court,-2,-9,-.32,-15,'从背风院回望雪线城门，信号灯和垛口夹着出城的车辙')
frame(court,'street.tradeSet.cornerClutter',2,0,120)
frame(court,post,-9,-8)
frame(court,frost,-4,-14,170,3.6)
frame(well,'street.tradeSet.unloading',7,14,42,0,'landmark')
frame(parapet,post,14.6,1,35)

// 一号主笼居中，西客东货。中段月台挖穿采光井，另一列缓阶在其后折向税关。
const plaza=vault('lift_plaza',0,0,-56,[0,3,6],
  [[-31,-32],[-17,-44],[8,-40],[29,-24],[46,-12],[48,14],[32,29],[14,34],[9,53],[-13,51],[-24,30],[-45,16],[-43,-7]],31,'cave')
const queue=cut(plaza,'queue',0,'plaza',[[-15,0],[-4,0],[-4,-6],[6,-6],[6,0],[14,0],[14,10],[9,10],[4,15],[-5,15],[-11,9],[-15,9]],shale)
const loop=cut(plaza,'turntable',3,'platform',[[-17,-14],[-3,-14],[-3,-7],[-17,-7]],'rivetSteel','----',[slab(-13,-12,-9,-9)])
const customs=cut(plaza,'tickets',6,'catwalk',[[4,-15],[17,-15],[17,-3],[13,-1],[7,-1],[7,-6],[4,-6]],iron,'ooorooo')
stair('westRun',[queue,-7,0],[loop,-7,-7],3)
stair('clerks',[loop,-3,-12],[customs,4,-12],2.4,'dogleg')
shaft('passenger',queue,5,-6,14,[queue,customs])
lot(queue,'lift_one',.2,-6,0,6.2,4.2,3,'flatTerrace','gg',.7)
lot(queue,'lift_two',-15,4,east,7.4,5,3,'shed','wg')
lot(queue,'lift_three',14,6,west,7.3,7,3,'sawtooth','mg')
lot(customs,'toll_house',12,-15,0,8.9,5.2,2,'mansard','bwb',.65)
lot(customs,'shaft_post',17,-7,west,7.8,4.6,1,'hip','wg',.6)
lot(loop,'+exchange',-9,-14,0,8.2,5,1,'flatTerrace','mw')
view(queue,-2.15,9,-4.65,-5,'从三角候车带望向西客梯与井笼，税钟后是层叠的矿廊与灯火')
lot(queue,'+claims',7,3,west,4,3.8,2,'shed','mg')
lot(queue,'+dispatch',-7.51,12.8,135,6.6,4.3,2,'gable','wb')
frame(queue,'street.tradeSet.cartRepair',4,13,210)
frame(queue,'street.tradeSet.oreCart',-3.7,13,20)
frame(queue,'street.tradeSet.ropeCoil',-9,8,32)
frame(queue,'street.signage.ironPlaque',3.3,-5.7,0,2.2,'landmark')
frame(loop,rack,-16,-8,60)
frame(customs,'street.tradeSet.cornerClutter',8,-2,-30)

// 钟落池、环街和分开的扇形看台。低池和环街之间真正镂空，仅由两道对向踏步相接。
const square=vault('bell_square',0,0,0,[0,-1.5,1.5],
  [[-16,-49],[12,-52],[26,-32],[30,-19],[46,-10],[48,17],[27,27],[11,49],[-15,51],[-34,27],[-49,10],[-48,-14],[-28,-29]],32,'concave')
const pool=cut(square,'impact',-1.5,'pit',[[-2,-4],[2,-4],[4,-2],[4,2],[2,4],[-2,4],[-4,2],[-4,-2]],vein)
const ambulatory=cut(square,'procession',0,'street',[[-5,-12],[5,-12],[12,-5],[12,5],[5,12],[3,12],[3,7],[7,3],[7,-3],[3,-7],[-3,-7],[-7,-3],[-7,3],[-3,7],[-3,12],[-5,12],[-12,5],[-12,-5]],shale,'-----o-------o----')
const gallery=cut(square,'echo',0,'street',slab(-3,7,3,12),shale,'-o-o')
const press=cut(square,'broadside',1.5,'terrace',[[-17,-11],[-10,-18],[1,-18],[1,-15],[-6,-15],[-14,-7]],stone)
const tea=cut(square,'tea',1.5,'terrace',[[6,15],[14,7],[17,10],[9,18],[4,18],[4,15]],'laneMornhall')
const bar=cut(square,'chancery',1.5,'terrace',[[15,-8],[19,-10],[19,-1],[15,-1]],stone)
stair('echo',[pool,0,4],[gallery,0,7],3.6,'fan')
stair('choir',[pool,0,-4],[ambulatory,0,-7],2.1)
stair('bills',[ambulatory,-3,-12],[press,-3,-15],2.2,'arc',.28)
stair('tea',[ambulatory,9,8],[tea,11,10],2.8,'fan')
stair('notary',[ambulatory,12,-3],[bar,15,-3],2,'arc',-.26)
lot(pool,'*cracked_bell',0,.9,0,1.8,1.8,1,'dome','b',.2)
lot(press,'bell_press',-13.5,-14.5,45,8.5,5,2,'mansard','gw')
lot(bar,'notary_desk',19,-5.7,west,7.2,4.8,2,'hip','bm')
lot(tea,'bell_tea_counter',13,14,-135,8,5.5,1,'dome','wb')
lot(ambulatory,'+watch',-9,8,135,5.5,4.6,2,'shed','g')
lot(ambulatory,'+bronze',8,-9,-45,5.4,4.3,1,'hip','m')
view(gallery,-2,10,0,0,'悬钟铜缘横过钟落池，背后看台的茶烟被矿辉染亮')
frame(ambulatory,'street.tradeSet.bookStall',-9.9,-4,70)
frame(ambulatory,'street.tradeSet.cornerClutter',10,4,-110)
frame(ambulatory,'street.tradeSet.grainScale',4,-10,0,0,'landmark')
frame(ambulatory,'street.tradeSet.ropeCoil',-5,11,30)

// 三道石笋裂隙围绕无源晶簇。西洞沿斜面入主路，南隙通暗河。
const dome=vault('dome_floor',-54,0,-4,[0,1.8,-1.8],
  [[-34,-12],[-27,-33],[4,-42],[17,-39],[24,-15],[52,-8],[51,16],[20,22],[7,39],[-9,66],[-30,67],[-32,31],[-43,16]],30,'overhang')
const rays=cut(dome,'fault',0,'lane',[[-13,-3],[-9,-7],[-3,-5],[1,-5],[4,-2],[14,-2],[14,3],[4,3],[1,8],[1,15],[-4,15],[-4,6],[-10,4],[-14,0]],'laneMornhall','ss--s--ss-s-ss',
  [[[-6,-2],[-3,-3],[-1,-1],[-3,2],[-6,1]]])
const prism=cut(dome,'prism',1.8,'terrace',[[-9,-12],[-6,-15],[8,-15],[12,-10],[7,-8.5],[-4,-8.5]],stone)
const mess=cut(dome,'hollow',-1.8,'pit',[[-17,7],[-12,7],[-9,10],[-11,16],[-17,13]],'wetCobble')
stair('quartz',[rays,-2,-5],[prism,-2,-8.5],2.4,'arc',-.28)
stair('soup',[mess,-13,7],[rays,-10.5,3.5],1.9,'arc',.35)
lot(rays,'*sourceless_dome',-4,2.5,0,2.4,1.9,1,'dome','m')
lot(prism,'vein_survey_hall',9.6,-13,-51,6.6,5.8,3,'shed','gw')
lot(prism,'quartz_lamp_shop',-5,-15,0,7.5,4.7,2,'hip','mw')
lot(mess,'dome_canteen',-17,10,east,6.4,4.6,1,'gable','w')
lot(rays,'+core',8,3,north,5,4,1,'shed','m')
view(rays,6,1,-4,-.5,'分岔石隙透出无源矿辉，西南岩凹的饭堂冒起炉烟')
frame(rays,tooth,2,5,25)
frame(rays,'nature.rockSet.stalagmite.l',-11,-7,0,-.45)
frame(prism,rack,5,-13,10,0,'landmark')
frame(mess,lip,-11,15,-38)

// 东向营门与靶场。伤员可经西翼担架坡下到维护室，不必绕回军械台。
const guard=vault('guard_barracks',-50,0,-50,[0,2.4,-1.2],
  [[-37,-21],[-16,-31],[20,-27],[29,-13],[45,-8],[47,14],[25,21],[4,40],[-13,52],[-30,44],[-34,19],[-42,8]],28,'ledge')
const drill=cut(guard,'parade',0,'yard',[[-6,-4],[8,-4],[8,-1],[16,-1],[16,4],[7,4],[4,8],[4,14],[-1,14],[-1,7],[-6,7]],'laneMornhall')
const arms=cut(guard,'magazine',2.4,'terrace',[[-6,-12],[-2,-15],[11,-15],[11,-9],[-6,-9]],iron)
const ward=cut(guard,'triage',-1.2,'lane',[[-19,-6],[-16,-6],[-16,1],[-9,1],[-9,10],[-19,10]],shale)
stair('salute',[drill,3,-4],[arms,3,-9],3.4)
link('litter','ramp',[ward,-16,-2],[drill,-6,-2],2)
stair('forge',[ward,-9,5],[drill,-6,5],1.7,'dogleg')
lot(arms,'guard_armory',4,-15,0,10,6,2,'sawtooth','ggm')
lot(ward,'rail_armory_booth',-19,0,east,7.5,4.6,2,'gable','gm')
lot(ward,'patrol_infirmary',-13,10,north,8.4,5.4,1,'hip','ww')
lot(drill,'+barrack',9.3,4,north,4.4,3.6,2,'shed','g')

view(drill,13,1.5,-2,-3,'从营门斜看枪架、校场操旗和绞盘值守楼')
frame(drill,'street.tradeSet.cartRepair',-3,6,190)
frame(drill,'street.signage.flag',7,-3,60,0,'landmark')
frame(arms,'street.tradeSet.oreCart',-4,-11,20)
frame(ward,'street.tradeSet.unloading',-17,8,130)

// 岩柱市。报价石台从人字形货道的分岔处抬起，矿车另走南边卸货坡。
const market=vault('ore_market',54,0,4,[0,1.5,-1.5],
  [[-21,-34],[-14,-53],[13,-55],[21,-26],[32,-12],[42,9],[38,24],[12,27],[-2,43],[-17,60],[-32,52],[-30,21],[-51,9],[-50,-14]],31,'convex')
const aisle=cut(market,'arcade',0,'street',[[-17,-4],[-13,-4],[-13,-14],[-8,-14],[-8,-2],[5,-2],[10,-7],[16,-7],[16,4],[7,4],[3,7],[-6,7],[-9,3],[-17,3]],shale)
const podium=cut(market,'assay',1.5,'terrace',[[-5,-11],[4,-11],[6,-8],[3,-5],[-5,-5]],stone)
const weigh=cut(market,'hopper',-1.5,'pit',[[-11,10],[-3,10],[4,14],[10,14],[10,18],[1,18],[-11,15]],'wetCobble')
stair('bids',[aisle,1,-2],[podium,1,-5],3.2,'arc',.26)
stair('upstage',[aisle,-8,-8],[podium,-5,-8],2)
stair('scale',[weigh,-5,10],[aisle,-5,7],1.8)
link('handcart','ramp',[aisle,15,4],[weigh,7,14],2.6)
lot(podium,'ore_exchange',-.5,-11,0,10.4,6.2,2,'dome','mbm')
lot(aisle,'lamp_tavern',12,-7,0,8.5,6,2,'hip','wb')
lot(weigh,'ore_weigh_station',-11,12,east,6,5,1,'shed','m')
lot(aisle,'+specimens',-13,-9,east,6,4.6,2,'gable','mw')
lot(aisle,'+charcoal',-2,5,north,3.8,2,2,'shed','m')
view(aisle,-11,.3,1,-6,'穿过样本橱和柱影，交易所报价钟高过卸矿车')
frame(aisle,ore,6,3,-32)
frame(weigh,'street.tradeSet.grainScale',3,16,190)
frame(aisle,'street.tradeSet.stallCanopy',14,1,-70)
frame(podium,rack,4,-8,35,0,'landmark')

// 矿工廊。长桌在下，风钻房包住上层转角，中央会堂横跨岩脊。
const guild=vault('miners_quarter',104,6,12,[0,3,-3],
  [[-19,-26],[1,-52],[22,-55],[31,-26],[37,5],[24,21],[1,27],[-20,24],[-36,14],[-45,-11],[-40,-22]],33,'ledge')
const muster=cut(guild,'muster',0,'terrace',[[-6,-6],[3,-6],[5,-4],[5,5],[1,9],[-6,9]],stone)
muster.s.edge[5]={kind:'retain',drop:3,style:'arch.retainWallRegional.mornhall.h24'}
const galley=cut(guild,'refectory',-3,'lane',[[-18,-5],[-13,-5],[-13,-2],[-6,-2],[-6,2],[-13,2],[-13,10],[-15,13],[-19,13],[-21,9],[-21,3],[-18,3]],shale)
const shop=cut(guild,'drill',3,'platform',[[12,-15],[18,-15],[18,8],[12,5]],iron)
stair('shift',[galley,-13,6],[muster,-6,6],2.3,'dogleg')
stair('drill',[muster,5,-2],[shop,12,-2],2)
link('shortcut','ladder',[galley,-6,0],[muster,-6,0],1.4)
lot(muster,'miners_guildhall',-1.5,-6,0,11.6,6.8,2,'sawtooth','wbg')
lot(galley,'long_table',-17,13,180,7.9,4,1,'gable','ww')
lot(shop,'pickaxe_smithy',18,-5,west,10.5,6,2,'sawtooth','mgm')
lot(muster,'+lampLockers',-2,9,north,5.5,4,2,'shed','m')
view(muster,-4,5,2,-6,'工班廊尽头的会堂，左下长桌灯与右上风钻炉相望')
frame(muster,'street.tradeSet.slagPile',4,4,-11)
frame(galley,ore,-20,6,90)
frame(shop,'street.tradeSet.cartRepair',14,-11,120,0,'landmark')
frame(shop,rack,15,4,-55)

// 分会。西拱与中庭隔岩相通，半地下回音廊开在两条支洞的交界处。
const chapter=vault('axis_chapter',102,12,-46,[0,2.4,-2.4],
  [[-48,-20],[-21,-26],[-6,-42],[17,-43],[24,-16],[33,4],[30,28],[25,53],[6,51],[-7,25],[-30,19],[-50,6]],35,'cave')
const nave=cut(chapter,'choir',0,'plaza',[[-7,-6],[-2,-6],[0,-11],[4,-11],[6,-5],[9,-2],[6,3],[-1,6],[-7,2]],shale)
const vestibule=cut(chapter,'narthex',0,'landing',slab(-17,-6,-12,0),vein)
const sanctum=cut(chapter,'altar',2.4,'terrace',[[-10,-15],[-4,-18],[-1,-17],[-1,-11],[-9,-11]],stone)
const crypt=cut(chapter,'vaults',-2.4,'pit',[[7,8],[11,3],[16,3],[16,14],[9,14],[5,11]],'laneMornhall')
link('ribbed','tunnel',[vestibule,-12,-3],[nave,-7,-3],3.6)
stair('oath',[nave,-4,-6],[sanctum,-4,-11],2.9,'fan')
stair('class',[crypt,9,5.5],[nave,5,3+3/7],2.1,'arc',-.44)
lot(sanctum,'axis_shrine',-7,-16.5,Math.atan(.5)*180/Math.PI,7.2,5,2,'dome','bb')
lot(crypt,'deep_school',16,9,west,9.6,6,2,'mansard','wbw')
lot(crypt,'doll_repair',12.6,3,0,6,4.4,1,'shed','gm')
lot(nave,'+chartRoom',2,-11,0,5,4,2,'gable','w')
lot(vestibule,'+pledges',-13.9,0,north,3.8,3.3,1,'shed','b')
view(vestibule,-15,-3,-2,-5,'由地质分会重拱望见铁母碑，右廊下沉至学院')
frame(vestibule,'street.tradeSet.ropeCoil',-12.6,-.67,34)
frame(nave,'street.tradeSet.bookStall',-4,3,0,0,'landmark')
frame(crypt,'street.tradeSet.cornerClutter',14,5,120)

// 石窗墙。贴壁笼贯通 10 个站位；折梯在外侧逐层换手，不用乘笼也能回到所有住户。
// 东南采面退至收货台外侧，给朝西的视线留出井腹净空。
const stoneWall=vault('stone_tiers',52,6,-54,[0,6,12,18],
  [[-37,-19],[-17,-27],[-13,-43],[5,-44],[18,-20],[30,-17],[44,-5],[49,17],[48,33],[19,52],[5,52],[-12,54],[-24,25],[-48,14],[-50,-4]],36,'ledge')
// 矿市上站先接到收货台，卸货、转身都在三跑外梯的投影之外。
const sill=cut(stoneWall,'inn',0,'street',[[-17,-2],[12,-2],[12,4],[4,4],[4,11],[7,14],[12,14],[14,16],[14,19],[11,21],[6,21],[4,19],[-2,19],[-2,4],[-17,4]],shale)
const loggia=cut(stoneWall,'lounge',6,'catwalk',[[-14,-2],[17,-2],[17,2],[12,4],[-14,4]],iron,'ooooo')
const niche=cut(stoneWall,'niche',12,'catwalk',[[-15,-2],[11,-2],[14,1],[11,4],[-15,4]],'rivetSteel','orroo')
const penthouse=cut(stoneWall,'flat',18,'catwalk',[[-14,-2],[8,-2],[11,1],[11,4],[-17,4],[-17,0]],iron,'orrorr')
shaft('residents',sill,-10,-2,10,[sill,loggia,niche,penthouse])
function balcony(name:string,low:Level,high:Level,side:number,z:number){
  // 交替收进中段的两跑，错开上下行梯口。
  const from=side>0?5.4:-3.2,to=-from
  const c=link(name,'switchback',[low,from,4],[high,to,4],1.6)
  const points=[c.from.at],landings:NonNullable<Connection['landings']>=[]
  const y=low.y
  // 两个九十度转角，三跑各十二级；用两段等高平台接合内外踏鼻。
  const leg=(x:number,v:number,u:number,w:number,h:number)=>{
    for(let i=1;i<=12;i++)points.push(at(x+(u-x)*i/12,h+i/6,v+(w-v)*i/12))
  }
  const turn=(x:number,v:number,u:number,w:number,h:number)=>{
    const p=at(x,h,v)
    points.push(p,at(u,h,w))
    landings.push({at:p,size:{x:1.8,z:1.8}})
  }
  leg(from,4,from,z,y)
  turn(from,z+.9,side*1.8,z+.9,y+2)
  leg(side*1.8,z+.9,-side*1.8,z+.9,y+2)
  turn(to,z+.9,to,z,y+4)
  leg(to,z,to,4,y+4)
  c.steps={anchors:points,riser:1/6,tread:.3}
  c.centerline=points
  c.landings=landings
}
balcony('porters',sill,loggia,1,7.6)
balcony('bunks',loggia,niche,-1,7.9)
balcony('residence',niche,penthouse,1,7.5)
link('escape','ladder',[sill,-12.5,4],[loggia,-12.5,4],1.1)
lot(sill,'stonewindow_inn',0,-2,0,10,6,2,'flatTerrace','wbw')
lot(niche,'p.bunk_niche',-3,-2,0,5.5,3.7,1,'shed','w',.55)
lot(penthouse,'p.window_flat',3,-2,0,7,5.8,1,'hip','ww',.5)
lot(loggia,'+joiner',9,-2,0,5.5,4,1,'shed','gm',.48)
lot(sill,'+cistern',9,-2,0,5.8,5,1,'gable','m')
// 独立切石场与收货台不叠层。旧屋基和井塔层号确定后再追加井底标高。
stoneWall.bands.push(-1.5)
const cuttingYard=cut(stoneWall,'cutting_yard',-1.5,'yard',[[-11.5,12],[-5,12],[-5,16],[-6,17],[-11.5,17]],'wetCobble','ooooo')
stair('cutters',[cuttingYard,-5,14.5],[sill,-2,14.5],1.94)
// 收货台向东挑出分拣位，让交货和候梯的人流避开折梯的上层投影。
view(sill,11.94,17.42,-8,14.74,'从分拣位望向来货斜桥和三跑外梯，货笼在接岸另一侧')
frame(sill,rack,-7,0,55,0,'landmark')
frame(sill,ore,7.38,19.62,-62)
frame(sill,post,12.94,15.93)
frame(sill,post,-1.4,10.8)
frame(loggia,post,14,1)
frame(loggia,'street.tradeSet.drying',1,0,15)
frame(niche,post,11,2,0)
frame(penthouse,'street.tradeSet.ropeCoil',-5,0,18)

// 三道错峰铁栈。维护井采用原 6m 间隔，悬挑民居则在独立的 4.5m 间隔支线上。
const ironWall=vault('iron_galleries',60,24,-96,[0,4.5,9],
  [[-43,-26],[-22,-33],[-4,-27],[17,-29],[39,-17],[40,8],[19,22],[-7,26],[-14,49],[-31,48],[-36,17],[-48,-7]],25,'overhang')
const grease=cut(ironWall,'grease',0,'terrace',[[-22,-3],[-6,-3],[-6,2],[-10,2],[-10,7],[-16,7],[-16,2],[-22,2]],stone)
const trestle=cut(ironWall,'trestle',0,'catwalk',[[4,-3],[19,-3],[19,3],[12,3],[8,1],[4,1]],iron,'orrrro')
const broth=cut(ironWall,'soup',4.5,'catwalk',[[-8,-8],[10,-8],[10,-3],[-8,-3]],'rivetSteel','oroo')
const house=cut(ironWall,'derrick',9,'catwalk',[[-18,-10],[-13,-12],[-8,-12],[-8,-6],[-13,-4],[-18,-4]],iron,'roooro')
const gantry=shaft('chain',trestle,14,-3,8,[trestle],-1)
// 井旁备用铁梯逐层换侧，顶站可直接步行至穹下上层。
for(let i=1;i<gantry.length;i++){
  const x=i%2?15.9:12.4
  link('safety'+i,'ladder',[gantry[i-1]!,x,-3],[gantry[i]!,x,-3],.94)
}
// 42m 井笼站以北另设离井转台，避免从高廊返回时误落在专用停靠点上。
gantry[7]!.s.edge[0]={kind:'open'}
const rimGate=cut(ironWall,'crownLink',43.5,'catwalk',slab(11,-12,18,-8.85),iron,'roor')
rimGate.s.layer=gantry[7]!.s.layer+1
stair('departure',[gantry[7]!,15,-5.85],[rimGate,15,-8.85],1.5)
frame(rimGate,post,12,-10)
link('truss','bridge',[grease,-6,-.4],[trestle,4,-.4],2.5)
stair('steam',[trestle,5,-3],[broth,-6,-3],1.6)
link('claw','ladder',[broth,-8,-7],[house,-8,-7],1.2)
lot(grease,'cable_grease_shop',-13,-3,0,8.4,5,2,'sawtooth','mg')
lot(broth,'catwalk_noodle_bar',2,-8,0,6,4,1,'shed','wb',.45)
lot(house,'p.gallery_house',-18,-7,east,6.8,5.8,2,'gable','bg',.55)
view(grease,-15,4,-1,-2,'隔着缆槽看汤棚蒸汽，第二道铁梯攀向高宅')
frame(grease,ore,-19,0,110)
frame(trestle,'street.tradeSet.ropeCoil',10,0,32)
frame(broth,'street.tradeSet.cornerClutter',9,-6,25,0,'landmark')

// 顶光只从斜井切入。低宅和神龛分居峭壁两端，天井露台续上井笼第二区间。
const crown=vault('upper_tier',104,72,-100,[0,3,-1.5],
  [[-35,-20],[-14,-23],[5,-29],[23,-19],[29,1],[19,24],[11,46],[-9,48],[-16,17],[-34,8]],27,'cave')
const ledge=cut(crown,'rim',0,'street',[[-16,-4],[-4,-4],[0,-1],[9,-1],[9,4],[-1,4],[-7,1],[-16,1]],shale)
const halo=cut(crown,'toplight',3,'terrace',[[0,-11],[9,-11],[12,-8],[1,-8]],vein)
const suite=cut(crown,'overlook',-1.5,'terrace',[[2,7],[11,7],[15,11],[9,13],[2,10]],stone)
const attic=cut(crown,'lantern',6,'catwalk',slab(-16,-4,-10,.5),iron,'orrr')
shaft('skylight',ledge,-13,-4,2,[ledge,attic])
stair('halo',[ledge,5,-1],[halo,5,-8],2.2,'dogleg')
stair('suite',[suite,5,7],[ledge,5,4],2.4)
lot(halo,'toplight_niche',5,-11,0,7,4.4,1,'dome','bb')
lot(ledge,'upper_drygoods',-6,-4,0,6.8,4.3,2,'shed','mg')
lot(suite,'p.dome_suite',12,12,-180+Math.atan(1/3)*180/Math.PI,9.5,5,2,'mansard','wbw')
view(ledge,-7,-.5,4,-6,'掠过干货行上方的顶光龛，回身可俯望钟场')
frame(ledge,'street.tradeSet.drying',.7,2,5)
frame(halo,rack,9,-9,0,0,'landmark')
frame(suite,'street.tradeSet.cornerClutter',3,9,-20)
frame(attic,post,-15,0)


// 中央站。票厅前横向分流，西上旅舍，南下两道月台梯，货线穿向铁桥。
const terminus=vault('central_station',0,-6,54,[0,-3,3],
  [[-43,-5],[-27,-27],[-11,-31],[-7,-51],[11,-51],[20,-25],[42,-21],[49,3],[41,23],[22,28],[-20,27],[-46,19]],31,'cave')
const concourse=cut(terminus,'hall',0,'street',[[-18,-4],[-4,-4],[-4,-14],[2,-14],[2,-5],[18,-5],[18,1],[-18,1]],shale)
const platform=cut(terminus,'express',-3,'platform',[[-20,8],[18,8],[21,11],[21,14],[-16,14],[-20,12]],'laneMornhall')
const sleeper=cut(terminus,'berth',3,'terrace',[[-17,-16],[-8,-16],[-8,-11],[-17,-11]],stone)
stair('ticket',[concourse,-12,-4],[sleeper,-12,-11],2.6,'dogleg')
stair('arrival',[platform,-6,8],[concourse,-6,1],3.1)
stair('departure',[platform,13,8],[concourse,13,1],2.5)
lot(concourse,'central_station',10,-5,0,13,8,2,'sawtooth','gbbg')
lot(sleeper,'station_ticket_inn',-17,-13.5,east,7.2,5,2,'hip','wb')
lot(platform,'steam_bento_stall',-12,8,0,6.5,4,1,'shed','w')
lot(concourse,'+telegraph',-18,-1,east,5,4,1,'hip','m')
gate(platform,2,6,13.8,0)
view(concourse,-1,-2,9,-6,'站厅双拱护住时刻盘，月台下层能听到汽笛')
frame(concourse,'street.tradeSet.unloading',3,-3,110)
frame(sleeper,post,-9,-15)
// 站台外五节九米轨床与机车一起投影，轨沟不作步行面。
frame(platform,'street.transitProp.locomotive',-8,16,90,-.5,'landmark',ring(slab(-22.5,14,22.5,17.55)))
frame(platform,'street.tradeSet.cartRepair',17,12,80)
frame(platform,rack,1,9,35)

// 铁桥。轨面跨越检修廊，桥腹距检修脚点 2.7 m；台边桥墩不占下层通道。
const viaduct=vault('rail_bridge',-54,-6,58,[0,-1.5,1.5],
  [[-41,-14],[-18,-26],[-14,-53],[8,-57],[19,-29],[44,-17],[49,10],[25,21],[9,37],[-9,42],[-28,26],[-44,11]],34,'overhang')
const head=cut(viaduct,'east',0,'landing',slab(15,-3,21,4),stone)
const tail=cut(viaduct,'west',0,'landing',slab(-21,-4,-15,3),stone)
const span=cut(viaduct,'track',1.5,'bridge_deck',[[-12,-2],[12,-2],[12,2],[-12,2]],iron,'ooro')
const oil=cut(viaduct,'wick',-1.5,'catwalk',[[0,-10],[12,-10],[12,-2],[9,-2],[9,-5],[7,-5],[0,-5]],iron,'ororror')
const fire=cut(viaduct,'boiler',-1.5,'catwalk',[[-7,5],[7,5],[7,9],[-4,9],[-7,7]],'rivetSteel','ororo')
oil.s.ceiling=fire.s.ceiling=1.2
stair('east',[head,15,0],[span,12,0],3)
stair('west',[tail,-15,0],[span,-12,0],3)
link('inspection','bridge',[fire,3,5],[oil,3,-5],2).under=[span.s.id]
stair('boiler',[fire,-7,6],[tail,-16,3],1.6,'quaystep')
link('service','ladder',[oil,10,-2],[span,10,-2],1.2)
lot(span,'*rail_bridge',-3,-1.9,0,1.35,.65,1,'flatTerrace','g',.12)
lot(span,'bridge_signal_box',-9,-2,0,5.3,4,2,'hip','g',.58)
lot(oil,'bridge_lamp_post',6,-10,0,6,4,1,'shed','m',.5)
lot(fire,'bridge_tea_hut',-1,9,north,6.6,3.8,1,'gable','wb',.5)
view(head,19,1,-8,-1,'沿铁桁看信号房，检修廊从轨底穿出，古道在河雾中')
frame(head,post,20,3)
frame(span,'street.signage.flag',6,1.95,90,0,'landmark')
frame(oil,rack,1,-8)
frame(fire,'street.tradeSet.ropeCoil',5,8,19)
viaduct.backdrop.push({kind:'water',style:'water',height:-7.5,ring:ring([[-25,-30],[-5,-30],[23,29],[4,29]])})

// 古道界线过拱下正中，门外仍有一段可走的无灯甬道。
const passage=vault('black_road_gate',-104,-6,64,[0,2.4,-2.4],
  [[-42,-8],[-26,-22],[-12,-31],[9,-28],[16,-21],[41,-15],[39,6],[23,13],[11,26],[-12,29],[-32,15]],29,'cave')
const sillRoad=cut(passage,'lintel',0,'street',[[-16,-4],[4,-4],[9,-8],[18,-8],[18,-2],[9,-2],[5,3],[-16,3]],vein)
const beyond=cut(passage,'exile',0,'lane',[[-23,-3],[-19,-3],[-19,2],[-23,2]],'obsidian')
const watch=cut(passage,'watch',2.4,'terrace',[[-12,-12],[-8,-15],[2,-15],[2,-9],[-12,-9]],stone)
const stores=cut(passage,'lampoil',-2.4,'pit',[[-9,8],[4,8],[10,12],[7,15],[-9,15]],'wetCobble')
link('oath','tunnel',[sillRoad,-16,-.5],[beyond,-19,-.5],4.2)
stair('beacon',[sillRoad,-7,-4],[watch,-7,-9],2.4)
stair('stores',[stores,0,8],[sillRoad,0,3],2.6,'arc',.4)
link('sled','ramp',[sillRoad,16,-2],[stores,7,15],2.2)
lot(sillRoad,'*black_road_arch',-13,-3,0,2.2,1.65,1,'dome','b')
lot(watch,'nightwatch_post',-4,-15,0,9,5.3,3,'flatTerrace','gg')
lot(stores,'tunnel_scout_hall',-9,12,east,8,5,2,'mansard','bw')
lot(stores,'blackroad_oil_store',2,15,north,6.7,4,1,'shed','m')
lot(sillRoad,'+passport',6,-3.25,-130,4.8,3.8,1,'gable','g')
gate(sillRoad,1,-13,-.5,west)
view(sillRoad,1,.1,-13,-.5,'最后一盏巡灯勾出古拱，拱外石刻没入黑色古道')
frame(watch,'street.signage.flag',-10,-11,0,0,'landmark')
frame(stores,'street.tradeSet.unloading',6,12,120)
frame(sillRoad,post,14,-7,45)
frame(beyond,lip,-22,2,-70)

// 西北暗河斜切回水湾，竞速场在北坡，地热浴窟沿低水线，缆桩和栈桥围出内港。
const cove=vault('dark_river',56,-13.5,60,[0,-1.5,3],
  [[-34,-20],[-28,-35],[-9,-49],[18,-46],[21,-23],[36,-4],[35,18],[18,30],[-13,33],[-31,25],[-46,16],[-45,-3]],32,'concave')
const harbor=cut(cove,'inlet',0,'quay',[[-11,-5],[6,-5],[14,3],[12.5,4],[9.5,6],[4,3],[1,1],[-6,1],[-9,5],[-14,1]],'wetCobble','--wwwwwwww')
const track=cut(cove,'course',3,'terrace',[[-18,-18],[3,-18],[7,-15],[3,-12],[-18,-12]],stone)
const spring=cut(cove,'spring',-1.5,'pit',[[11.5,9],[19,4],[22,9],[16,15],[11,12]],'laneMornhall','---ww')
const wharf=cut(cove,'float',0,'boardwalk',slab(-5,7,0,15),'boardwalk','orro')
stair('bets',[harbor,-6,-5],[track,-6,-12],3)
stair('hot',[spring,13,8],[harbor,11,5],2.1,'quaystep')
link('moor','bridge',[harbor,-2,1],[wharf,-2,7],2.4)
lot(track,'cart_derby',-6,-18,0,13,6.6,2,'flatTerrace','mwgm')
lot(spring,'steam_grotto',19,12,-135,8.4,5,1,'dome','ww')
lot(harbor,'river_ferry_shed',2,-5,0,6.8,5,1,'shed','mg')
lot(track,'+steward',3,-18,0,3.6,4.5,1,'hip','g')
view(harbor,-10,-1,1,2,'近处缆桩下有暗河反光，环轨横过热泉雾')
frame(wharf,'street.mooring.skiff',-7,12,-18,-2.3)
frame(wharf,'street.mooring.bollard',-.5,13)
frame(harbor,'street.tradeSet.ropeCoil',7,2)
frame(track,ore,-14,-14,-83,0,'landmark')
frame(spring,tooth,14,12)
cove.backdrop.push({kind:'water',style:'water',height:-2.3,ring:ring([[-32,-18],[-14,-5],[29,6],[22,29],[-28,24]])})

// 跨区路线按大图坐标出图。升降的平移在上下栈桥完成，主落差集中在垂直井道。
function transfer(a:End,b:End,x:number,z:number){
  const top=end(a,true).at.y,bottom=end(b,true).at.y
  const c=link('','lift',a,b,2.1,[at(x,top,z),at(x,bottom,z)])
  c.machine={kind:'cage',stops:[top,bottom]}
}
transfer([well,-2,16],[loop,-15.6,-14],-15.6,-87)
link('','tunnel',[queue,0,15],[ambulatory,3,-12],3.2,[at(4,0,-27)])
link('','tunnel',[ambulatory,-12,0],[rays,14,1],4,[at(-25,0,0)])
link('','tunnel',[queue,-13,9],[drill,16,2],2.4,[at(-21,0,-45)])
link('','tunnel',[rays,-11,-5],[drill,1,14],3.4,[at(-70,0,-23),at(-64,0,-29),at(-52,0,-29)])
link('','tunnel',[ambulatory,12,2],[aisle,-17,-1],3.8,[at(27,0,6)])
stair('',[aisle,16,0],[galley,-21,6],2.6)
stair('',[shop,15,-15],[crypt,13,14],2.2)
transfer([queue,11,10],[sill,-17,1],25,-37)
transfer([aisle,-10,-14],[sill,0,19],47,-28)
stair('',[vestibule,-17,-3],[sill,12,1],2.8)
transfer([well,10,14],[grease,-22,-1],28,-113)
transfer([sill,-13,-2],[grease,-13,7],43,-72)
transfer([sanctum,-1,-16],[suite,4,10+6/7],102,-76)
stair('',[rimGate,18,-11],[ledge,-16,-2],1.7)
stair('',[gallery,0,12],[concourse,-1,-14],4,'straight')
stair('',[rays,-2,15],[tail,-18,-4],2.4)
const train=link('','rail',[concourse,-15,1],[head,21,1],2.2,[at(-18,-6,59),at(-27,-6,59)])
train.machine={kind:'rail',stops:[-6,-6]}
link('','tunnel',[tail,-21,0],[sillRoad,18,-6],3.7)
transfer([weigh,8,18],[harbor,-11,-5],35,35)
link('','ramp',[platform,21,12],[track,-18,-14],3,[at(29,-9.7,58)])

const city:CityLayoutV4={
  cityId:'mornhall',layoutVersion:4,topology:'cavern-hub-radial+vertical-shafts+lower-chasm',districts,roads,
  civilization:ring([[-117,41],[-83,25],[-81,-67],[-25,-95],[-25,-166],[26,-166],[86,-125],[133,-125],
    [136,-6],[128,34],[84,91],[-91,89],[-117,78]]),
  overview:{outline:{},labels:{},roads:[]},legacy:{anchors:{},doors:{}}
}
city.overview=cityOverview(city)
export default city
