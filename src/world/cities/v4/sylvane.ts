// 栖枝 · 三杉。每个坐标对都是区内的 [东, 南]，海拔只在跨树时加一次。
// 这里仅组装静态米制数据，导航、存档迁移与全城轮廓由 registry 统一编译。
import type { CityLayoutV4, Connection, DistrictLayout, EdgeTreatment, Ring, Surface, V3 } from '../../space3d/types.ts'
import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import { cityOverview } from '../../space3d/projection.ts'

type Pair = [number, number]
type Deck = { d: DistrictLayout; s: Surface; y: number }
type End = [Deck, number, number]
const pi = Math.PI
const point = (x:number,z:number,y:number):V3 => ({x,y,z})
const ring = (path:Pair[]):Ring => path.map(([x,z])=>({x,z}))
function oval(x:number,z:number,w:number,h:number,n=16):Ring {
  return Array.from({length:n},(_,i)=>({x:x+w*Math.cos(2*pi*i/n),z:z+h*Math.sin(2*pi*i/n)}))
}

const city:CityLayoutV4 = {
  cityId:'sylvane', layoutVersion:4, topology:'three-trunk-tree-graph+canopy-loop',
  districts:{}, roads:[], overview:{outline:{},labels:{},roads:[]}, legacy:{doors:{},anchors:{}},
  // 西岸界灯所在的最后一根系船桩切开渡口。北面沿冠层外缘，南面包入倒木档案。
  civilization:ring([[-146,79],[-146,53],[-123,-35],[-83,-91],[-77,-121],[-2,-119],
    [75,-125],[87,-53],[91,68],[39,87],[-50,125],[-94,124],[-108,86]])
}
function district(name:string,x:number,z:number,y:number,bands:number[]):DistrictLayout {
  const id='sylvane.d.'+name
  // 高杉只在外围闭合。留出街镜后撤、转向和街口两侧的纵深。
  const phase=(x*.037+z*.057+y*.089)
  const horizon=Array.from({length:16},(_,i)=>{
    const t=phase+i*pi/8, radius=81+5*Math.sin(3*t+phase)+3*Math.cos(5*t)
    return {x:radius*Math.cos(t),z:radius*Math.sin(t)}
  })
  return city.districts[id]={
    id,origin:point(x,z,y),bands,surfaces:[],connections:[],lots:[],gates:[],framing:[],views:[],
    spawn:{surface:'',at:point(0,0,0),facing:0},
    backdrop:[{kind:'canopy',style:name,ring:horizon,
      height:name==='winch_station'?57:y===0?22:y<40?13:8}]
  }
}
function deck(d:DistrictLayout,name:string,y:number,path:Pair[],kind:Surface['kind']='tree_deck',
  material='sylvaneFloorRing',holes:Ring[]=[],drop=0):Deck {
  const outline=ring(path)
  const edge=outline.map((_,i):EdgeTreatment=>{
    if(drop<0)return {kind:'water',drop:-drop}
    if(drop>0)return (kind==='yard'||kind==='pit')&&i%3!==1
      ? {kind:'skirt',style:'rootMat',drop:drop+.35}
      : {kind:'retain',style:'arch.retainWallRegional.sylvane.'+(drop>2.4?'h48':'h24'),drop}
    return {kind:'void'}
  })
  const s:Surface={id:d.id+'.s.'+name,kind,layer:d.bands.filter(v=>v<y).length,
    elevation:{kind:'flat',y},outline,holes,edge,material}
  d.surfaces.push(s)
  return {d,s,y}
}
function water(d:DistrictLayout,y:number,path:Pair[]) {
  d.backdrop.push({kind:'water',ring:ring(path),height:y,style:'wetLine'})
}
function view([a,x,z]:End,[tx,tz]:Pair,note:string,[edge,u,v,plant]:[Deck,number,number,string]) {
  const {d,y,s}=a, angle=Math.atan2(x-tx,z-tz), at=point(x,z,y)
  d.spawn={at,surface:s.id,facing:Math.atan2(tx-x,tz-z)}
  d.views.push({id:d.id+'.arrival',at,angle,note})
  // 框景的根部落在指定板缘，随各自标高；枝梢由本区母杉伸出。
  d.framing.push({kind:'verge',asset:'nature.shrub.'+plant,at:point(u,v,edge.y-.08),yaw:angle})
}
function gate([a,x,z]:End,n:number,facing:number){
  a.d.gates.push({gateId:'sylvane.gate.'+n,at:point(x,z,a.y),surface:a.s.id,facing})
}
const bay=['sylvaneCarvedRail','sylvaneHangHouse','sylvaneRootDoor','sylvaneLeafScreen']
// 掌柜不在场的铺屋与屋檐下的小摊也给出实体占地，不在街中央散放障碍。
const stores:Record<string,string>={
  net:'arch.overhangHouse.jettied.w6', punt:'arch.backyardWorkshop.shedYard.s8',
  resin:'arch.cornerBuilding.round.s9', wax:'arch.cornerBuilding.acuteWedge.s9',
  kiln:'arch.backyardWorkshop.gateYard.s8', balance:'arch.rowhouseNarrow.s2.w5',
  pail:'arch.overhangHouse.cantileverCliff.w6', anvil:'arch.backyardWorkshop.courtWallL.s8',
  tackle:'arch.overhangHouse.bridgeHouse.w6', cask:'arch.overhangHouse.jettied.w6',
  lure:'arch.cornerBuilding.chamfer.s9', ropewalk:'arch.backyardWorkshop.shedYard.s8',
  vane:'arch.cornerBuilding.turret.s9', phial:'arch.cornerBuilding.obtuse.s9',
  cloak:'arch.rowhouseNarrow.s2.w4', lyre:'arch.overhangHouse.jettied.w6',
  linden:'arch.cornerBuilding.round.s9', citrus:'arch.backyardWorkshop.shedYard.s8'
}
const roofs=['gable','hip','shed','sawtooth','dome','flatTerrace']
// 门槛是局部原点，门簇的夹角、门洞偏心量和悬挑深度独立于甲板外接框。
function house([a,x,z]:End,key:string,degrees:number,w:number,depth:number,stories:number,
  face:number,roof:number,shift=0){
  const {s,y,d}=a,home=key.startsWith('p.'),fill=key.startsWith('+')
  const owner=fill?d.id+'.infill.'+key.slice(1):'sylvane.'+(home?'':'b.')+key
  const yaw=degrees*pi/180,cs=Math.cos(yaw),sn=Math.sin(yaw)
  const local=(u:number,v:number)=>({x:x+cs*u+sn*v,z:z-sn*u+cs*v})
  const left=shift-w/2,right=shift+w/2
  const footprint=[local(left,-depth),local(right,-depth),local(right,0),local(left,0)]
  const bays=Array.from({length:Math.max(1,Math.round(w/3.4))},(_,i)=>
    'arch.facadeBayRegional.'+bay[(face+(i===1?1:0))%4]+'.w45')
  if(fill&&stores[key.slice(1)])bays[0]=stores[key.slice(1)]!
  const door={threshold:point(x,z,y),outside:{...local(0,1.15),y},facing:yaw,surface:s.id,room:primaryRoomId(owner)}
  d.lots.push({owner,footprint,base:{y,plinth:d.origin.y===0?.72:.38},yaw,stories,
    roof:roofs[roof]!,facade:{edge:2,bays},hookId:fill?'':home?hookIdForProperty(owner):hookIdForBuilding(owner),
    ...(fill?{}:{door})})
}
function end([a,x,z]:End,world:boolean){
  const o=world?a.d.origin:point(0,0,0)
  return {surface:a.s.id,at:point(x+o.x,z+o.z,a.y+o.y)}
}
function link(name:string,kind:Connection['kind'],u:End,v:End,width:number,via:V3[]=[]){
  const d=u[0].d,b=v[0].d,road=d!==b,from=end(u,road),to=end(v,road)
  const id=road?'sylvane.road.'+d.id.slice(10)+'~'+b.id.slice(10):d.id+'.c.'+name
  const c:Connection={id,kind,width,from,to,centerline:[from.at,...via,to.at],clearance:2.3}
  if(kind==='winch'||kind==='lift')c.machine={kind:'winch',stops:[from.at.y,to.at.y]}
  if(kind==='zipline')c.oneWay=true
  if(road)city.roads.push(c)
  else d.connections.push(c)
  return c
}
// 弧阶按圆弧长分级。长梯中部保留一块等高休息台，螺旋阶围着真实的承重杉芯转。
function stair(name:string,kind:'straight'|'spiral'|'arc'|'quaystep',u:End,v:End,width:number,sweep=0){
  const c=link(name,kind,u,v,width),a=c.from.at,b=c.to.at
  const dx=b.x-a.x,dz=b.z-a.z,rise=b.y-a.y,n=Math.round(Math.abs(rise)*6)
  const theta=sweep*pi/180,k=theta?.5/Math.tan(theta/2):0
  const ox=(a.x+b.x)/2-dz*k,oz=(a.z+b.z)/2+dx*k
  const length=theta?Math.hypot(a.x-ox,a.z-oz)*Math.abs(theta):Math.hypot(dx,dz)
  const rest=n>16?1.35:0,tread=(length-rest)/n
  const at=(run:number,i:number)=>{
    const t=run/length,cs=Math.cos(theta*t),sn=Math.sin(theta*t)
    return point(theta?ox+cs*(a.x-ox)-sn*(a.z-oz):a.x+t*dx,
      theta?oz+sn*(a.x-ox)+cs*(a.z-oz):a.z+t*dz,a.y+rise*i/n)
  }
  const anchors=[a]
  for(let i=1;i<n;i++){
    anchors.push(at(i*tread+(i>n/2?rest:0),i))
    if(rest&&i===Math.floor(n/2)){
      c.landings=[{at:at(i*tread+rest/2,i),size:{x:1.5,z:1.5}}]
      for(let j=1;j<=3;j++)anchors.push(at(i*tread+j*rest/3,i))
    }
  }
  anchors.push(b)
  c.steps={anchors,riser:Math.abs(rise)/n,tread}
  c.centerline=anchors
  return c
}
// 两跑平行，第一跑方向由所在树枝指定。转台同高，前缘间距由两端点实测。
function dog(name:string,u:End,v:End,width:number,dx:number,dz:number,tread=.31,riser=1/6){
  const c=link(name,'dogleg',u,v,width),a=c.from.at,b=c.to.at
  const half=Math.round(Math.abs(a.y-b.y)/(2*riser)),r=(b.y-a.y)/(half*2)
  const anchors=[a]
  for(let j=1;j<=half;j++) anchors.push(point(a.x+dx*j*tread,a.z+dz*j*tread,a.y+r*j))
  const at=anchors.at(-1)!
  const finish=point(b.x+dx*half*tread,b.z+dz*half*tread,at.y)
  anchors.push(finish)
  for(let j=half-1;j>=0;j--)anchors.push(point(b.x+dx*j*tread,b.z+dz*j*tread,b.y-r*j))
  c.steps={anchors,riser:Math.abs(r),tread}
  c.landings=[{at:point((at.x+finish.x)/2,(at.z+finish.z)/2,at.y),
    size:{x:Math.abs(b.x-a.x)+width,z:Math.abs(b.z-a.z)+width}}]
  c.centerline=anchors
}

// 泥沼边 · 镰形渡埠，折向北岸哨台，末端再向南绕过水杉。
const mire=district('mire_edge',-124,60,0,[0,.6,-.6])
// 水道向东绕干靴馆入林，北岸让开绞盘桩，南岸在网架下回流。
water(mire,-1.2,[[-36,-10],[-32,-14],[-27,-15],[-25,-19],[-20,-20],[-16,-18],[-15,-15],
  [-11,-13],[-8,-14],[-5,-18],[2,-20],[6,-18],[9,-16],[14,-16],[19,-19],[25,-18],
  [29,-14],[28,-11],[24,-8],[25,-5],[30,-4],[33,0],[36,6],[33,10],[27,11],[24,15],
  [19,16],[15,13],[11,14],[9,18],[4,21],[-1,20],[-5,23],[-9,22],[-14,18],[-14,15],
  [-17,13],[-21,15],[-26,15],[-32,11],[-34,6],[-32,3],[-33,-2],[-36,-6]])
const ferry=deck(mire,'punt',-.6,[[-25,3],[-18,3],[-15,5],[-15,8],[-19,10],[-25,8]],'quay','boardwalk',[],-.6)
const lamp=deck(mire,'beacon',0,[[-13.8,1],[-8,-2],[-4,0],[-4,4],[-9,8],[-13.8,8]],'boardwalk','laneSylvane',[],1.2)
const watch=deck(mire,'heron',.6,[[-2,-10],[5,-10],[7,-7],[7,-2],[2,1],[-2,-1]],'boardwalk','boardwalk')
const soup=deck(mire,'kettle',0,[[10,1],[14,-3],[19,-3],[20.1,-2.2],[21.9,2.2],[18,4],[16,7],[10,6]],'boardwalk','cedarWood',[],1.2)
gate([ferry,-22,6],0,-pi/2)
house([lamp,-10,1.2],'mire_lamp_shack',17,5.6,4,1,2,1)
house([watch,1,-6.2],'mire_watch',-22,5.6,4.5,3,0,1)
house([soup,14,4.4],'boot_dry_tavern',161,5.2,3.6,1,3,2)
stair('mud-steps','quaystep',[ferry,-15,6],[lamp,-13.8,6],2.3)
link('eel-trap','bridge',[lamp,-4,1.5],[watch,-2,-3],2.4)
link('reed-elbow','bridge',[watch,7,-4],[soup,10,3],2.3,[point(9.2,-1,.4)])
house([soup,15.5,-1],'+net',-9,4.4,3.7,2,1,0)
house([ferry,-18,7.7],'+punt',171,4.3,3.8,1,3,2)
view([lamp,-6.3,3.2],[1,-6.2],'折栈回望哨灯，渡口后的杉影',[ferry,-21.4,8.4,'reed'])

// 树根区 · 两块根脊由拱根咬合，拱下北行至黑市，东侧暗巷下沉进蛾社。
const root=district('root_quarter',-62,46,0,[0,1.8,3,-1.5])
const alley=deck(root,'throat',0,[[-19,3],[-7,3],[-4,0],[4,0],[4,5],
  [9,5],[9,12],[-2,12],[-7,8],[-16,9],[-19,7]],'yard','mud',[],1.5)
const market=deck(root,'night-market',0,[[-4,-8],[3,-9],[5,-4],[-4,-4]],'yard','mossJoint',[],1.5)
const arch=deck(root,'arch',3,[[-3.8,-4.2],[5,-4.2],[5,-1.8],[-3.8,-1.8]],'bridge_deck','rootBark')
const ledge=deck(root,'spine',1.8,[[-17,-6],[-12,-8],[-9,-6],[-9,-.3],[-17,-.3]],'terrace','sylvaneMossFoot',[],1.8)
const ridge=deck(root,'high-root',3,[[-10,-13],[-4,-13],[-5,-3],[-5,-1],[-6.9,-1],[-6.9,-6],[-10,-9]],'tree_deck','rootBark')
const upper=deck(root,'east-fork',3,[[7,-9],[14,-9],[18,-5],[16,2],[7,2]],'tree_deck','laneSylvane',[],3)
const nest=deck(root,'moth',-1.5,[[11.7,5],[16,4],[21,7],[18,14],[11.7,13]],'pit','fenMud',[],1.8)
house([market,0,-6],'root_blackmarket',8,6.2,4.1,1,2,2)
house([ledge,-14,-4.2],'root_darkrooms',32,4.8,4.4,1,3,0)
house([upper,12,-3.5],'p.root_hut',-33,6.4,5,2,1,0)
house([nest,15.5,9],'moth_lodge',-106,6.6,5,1,2,4)
stair('bark-flight','straight',[alley,-12,3],[ledge,-12,-.3],2.1)
stair('sap-stairs','straight',[ledge,-9,-3],[ridge,-6.9,-3],1.6)
link('spring','bridge',[ridge,-5,-3],[arch,-3.8,-3],2.2)
link('root-bridge','bridge',[arch,5,-3],[upper,7,-3],2.2)
link('shade','tunnel',[alley,0,0],[market,0,-4],2.6).under=[arch.s.id]
stair('lodge-cut','straight',[alley,9,8],[nest,11.7,8],2)
house([alley,-5.9,2.5],'+underroot',35,3.3,2.8,1,2,2)
house([alley,-6,7.1],'+resin',-168,6.2,5.2,2,1,1)
house([upper,10,1.4],'+wax',163,4.3,4,1,0,2)
view([alley,-2,1.9],[.3,-5.2],'拱根腹下的黑市灯，东侧根脊与螺旋木栏',[alley,8.6,11.6,'mushroom.m'])

// 低语树洞 · 菌落从月牙林隙绕到倒木；洞口从北面入，伏木沿南岸伸展。
const whisper=district('whisper_hollows',-70,104,0,[0,-1.2,1.2])
const glade=deck(whisper,'dew',0,[[-11,-6],[-5,-11],[0,-11],[2,-8],[1,-3],[6,0],[6,5],
  [1,5],[-3,3],[-8,5],[-13,1]],'yard','sylvaneMossFoot',[oval(-6,-2,2,2.4)],1.6)
const log=deck(whisper,'archive',-1.2,[[-8,9],[0,8],[5,10],[3,13],[-7,14],[-11,12]],'pit','rootBark',[],1.5)
const spores=deck(whisper,'bracket',1.2,[[8.1,-8],[13,-10],[17,-7],[16,2],[12,5],[8.1,4]],'terrace','sylvaneMossFoot',[],2.8)
link('fallen-trunk','tunnel',[glade,-4,3.4],[log,-4,8.5],2.2)
stair('gills','straight',[glade,6,2],[spores,8.1,2],2)
house([log,-2,11],'whisper_hollow',166,7.8,6,1,2,1)
house([spores,11,-4.7],'spore_herbalist',-12,6,4.8,2,3,0)
house([spores,14,.3],'root_shrine',-86,3.8,3.5,1,0,4)
house([glade,-9.7,-2.8],'+herb-dryer',69,4,3.3,1,3,2)
view([glade,1.1,-1.2],[-3,8],'透过发光菌伞看向倒木档案入口',[glade,-5,-10.6,'mushroom.m'])

// 锯木场 · 西岸量材，东岸水车，马道沿溪北折登上装车坞。
const mill=district('sawmill_clearing',62,52,0,[0,2.4,-1.2])
water(mill,-1.8,[[-3,-24],[3,-25],[1,-10],[6,0],[4,12],[-5,27],[-12,24],[-2,10],[-3,2],[-5,-8]])
const tally=deck(mill,'gauge',0,[[-20,-6],[-8,-6],[-6,1],[-6,7],[-13,10],[-20,8]],'yard','splitLog',[],2)
const chute=deck(mill,'race',0,[[4,-11],[9,-13],[13,-10],[12,-2],[19,1],[18,7],[6,7],[4,4]],'yard','laneSylvane',[],1.8)
const jetty=deck(mill,'wheel',-1.2,[[1,9.1],[11,9.1],[11,13],[1,15],[-2,12]],'quay','wetLine',[],-.6)
const haul=deck(mill,'wagon',2.4,[[-24,-19],[-11,-20],[-7,-16],[-9,-13],[-17,-13],[-24,-14]],'terrace','splitLog',[],4.2)
house([tally,-15,1],'timber_tally_office',74,6.2,5.1,2,1,0)
house([chute,12,3.9],'steam_sawmill',-14,10.8,6.6,2,0,3)
house([haul,-15,-16],'caravan_post',-25,7.3,4.5,2,0,1)
gate([haul,-21,-16],1,-pi/2)
link('mill-race','bridge',[tally,-6,3],[chute,4,1],3.4)
stair('measure','quaystep',[chute,8,7],[jetty,8,9.1],2.1)
link('cart-road','ramp',[tally,-10,-6],[haul,-11,-13],3.1,
  [point(-7,-9.5,.42),point(-19.5,-9.5,1.63),point(-21,-11,1.83),point(-16,-11.6,2.05)])
house([chute,9.9,-7.2],'+sawwright',-73,4,3.5,1,0,3)
house([tally,-13,7.6],'+kiln',-168,6.9,4.6,1,2,3)
view([tally,-7.2,4.8],[11,2],'原木滑道掠过水轮，东杉升降台在溪上游',[tally,-17,7.9,'fern'])

// 母杉绞盘 · 唯一停靠表 0 / 40 / 50。36 m 发货廊由 40 m 月台外侧折梯接驳。
const station=district('winch_station',0,40,0,[0,1.8,36,40,50])
const foot=deck(station,'shaft',0,[[-15,-2],[-9,-5],[-4,-4],[-4,0],[5,0],[11,-3],[15,-1],
  [15,5],[6,7],[1,10],[-6,9],[-15,5]],'yard','laneSylvane',[oval(-7,1.4,1.8,1.8)],1.7)
const fare=deck(station,'tariff',1.8,[[5,-9],[9,-13],[15,-10],[14,-6],[11,-6.3],[5,-6.3]],'terrace','boardwalk',[],3.5)
const freight=deck(station,'dispatch',36,[[-9,-12],[-3,-12],[-3,-6],[-5,-4],[-9,-4]],'catwalk')
const stop=deck(station,'change',40,[[-9,-1],[-3,-1],[-2,0],[3,0],[4,4],[-5,6],[-9,3]],'tree_deck','laneSylvane',[oval(-7,1.4,1.78,1.35)])
const top=deck(station,'bell',50,[[-4,-5],[2,-6],[5,-3],[3,0],[-3,0],[-5,-2]],'catwalk','sylvaneCarvedCedar')
house([foot,-3,4],'winch_lift',-163,6,5.4,3,0,1)
house([fare,10,-9.3],'winch_ticket_booth',14,4.8,3.7,1,0,2)
house([foot,10,3.5],'grease_rope_shop',-135,5.3,4,1,1,0)
link('mother-winch','lift',[foot,0,0],[top,0,0],2.8).machine={kind:'winch',stops:[0,40,50],hookId:'mdl.sylvane.winch_lift'}
stair('ticket','straight',[foot,11,-3],[fare,11,-6.3],2.2)
dog('transom',[freight,-9,-4],[stop,-9,-1],1.8,-1,0)
house([foot,-11,-2],'+balance',-12,5.9,5.8,2,1,1)
house([stop,-4,3.6],'+pail',176,5.1,4.4,1,3,2)
house([foot,5.1,7],'+ratchet',-165,4.3,3.1,1,0,3)
view([foot,3.7,5],[2,0],'塔底仰望配重与木笼，计费亭后的树梢',[foot,14.6,4.8,'mossClump.m'])

// 东杉 · 调度台与食堂隔着一株圆芯，半圈梯从树后绕上旗台，系锯的绳梯直落南侧。
const logging=district('logging_platforms',54,0,24,[0,3,-3])
const mess=deck(logging,'cookhouse',0,[[-15,-5],[-1,-5],[-1,1],[6,3],[6,7],[-1,7],[-7,5],[-15,2]])
const flags=deck(logging,'flags',3,[[1,-5],[14,-5],[17,-2],[14,1],[7,1],[1,-2]],'tree_deck','splitLog')
const saw=deck(logging,'teeth',-3,[[-5,7],[5,7],[9,10],[6,14],[-4,14],[-8,11]],'tree_deck','sylvaneCarvedCedar')
const chuteHead=deck(logging,'flume',0,[[12,5],[17,5],[19,12],[12,13],[10,10]],'boardwalk','splitLog')
house([mess,-8,-1],'resin_mess_hall',-16,7,5.3,1,3,0)
house([flags,9,-2],'lumber_guild_shed',21,5.6,4.4,1,1,2)
house([saw,.5,11.3],'saw_sharpening_shop',174,8,5.4,1,0,3)
stair('wood-auger','spiral',[mess,-2.15,-5],[flags,2.15,-5],1.65,180)
link('saw-ladder','ladder',[mess,1,7],[saw,1,7],1.5)
link('log-gate','bridge',[mess,6,5],[chuteHead,11.2,7],2.4)
house([saw,-6,11],'+anvil',145,3.6,4.7,1,1,2)
house([mess,-10,2],'+tackle',-164,5.4,3.7,1,0,1)
view([mess,-5,3.7],[10,.4],'原木滑道前的号旗，越过树枝望蒸馏坊',[mess,-14.6,1.8,'fern'])

// 货栈 · 中空十二折主环，北台绕干，南旅舍两端可达，东西两条枝廊错开。
const trade=district('trade_tier',0,0,36,[0,1.8,-1.8])
const hall=deck(trade,'heart',0,[[-10,-4],[-6,-9],[0,-9],[0,-6],[4,-6],[9,-4],[10,.5],[10,3.5],[7,7],[4,9],
  [-5,9],[-9,5],[-10,1]],'tree_deck','sylvaneFloorRing',[oval(0,0,4.25,4.15,20)])
const guild=deck(trade,'guild',1.8,[[.8,-12],[7,-16],[14,-13],[14,-9],[.8,-9]],'tree_deck','sylvaneCarvedCedar')
const inn=deck(trade,'rest',-1.8,[[-11,12.3],[1,12.3],[3,16],[-1,19],[-12,18],[-14,15]])
const east=deck(trade,'letter',0,[[14,-3],[19,-6],[22,0],[19,7],[13,7]],'boardwalk','laneSylvane')
const west=deck(trade,'amber',0,[[-21,-7],[-16,-9],[-14,-4],[-15,3],[-18,5],[-22.5,3.8],[-21.5,.2]],'tree_deck','laneSylvane')
house([guild,7,-12.6],'merchant_lodge',-5,9.8,6.3,2,0,1,.6)
house([inn,-6,15.5],'branchrest_inn',-169,8.8,5.7,3,1,0,-.7)
house([east,18,.2],'canopy_letters',-93,5,4.2,2,3,2)
house([west,-18,-3],'apothecary',71,5.4,4.1,2,3,0)
house([hall,-7,3.4],'notary_branch',130,4.6,4.5,1,0,2)
house([hall,6.6,-2.1],'p.trade_room',-53,5,4.8,2,1,1)
link('pitch','bridge',[hall,-10,-3],[west,-14,-4],2.1)
link('mail','bridge',[hall,10,2],[east,13.5,2],2.5)
stair('pollen','spiral',[hall,-1.4,-9],[guild,.8,-9],1.55,180)
stair('guest','straight',[inn,-3,12.3],[hall,-3,9],2.6)
link('freight-hook','lift',[inn,.8,12.3],[hall,3,9],1.6)
view([hall,4,6.6],[-5,13.6],'母杉环栈出口回望旅舍灯和远处暖房穹顶',[east,18.8,6.65,'flowerBed.m'])

// 西杉 · 吊屋骑跨双枝，垂直绳梯一上一下。西面两根短索扣住猎手枝。
const rope=district('rope_tavern_tier',-56,-6,36,[0,-2.4,2.4])
const tavern=deck(rope,'hammock',0,[[-11,-4],[-6,-9],[1,-9],[4,-3],[2,3],[2,6],[-7,6],[-11.22,4.6],[-10.78,1.4],[-11,1.1]])
const knots=deck(rope,'basket',-2.4,[[-6,6],[2,6],[6,11],[1,14],[-7,12]],'catwalk','laneSylvane')
const nestBar=deck(rope,'sleep',2.4,[[8,-8],[13,-12],[18,-6],[16,-2],[8,-2]],'tree_deck','sylvaneCarvedCedar')
const bow=deck(rope,'bow',0,[[7,-2],[16,-2],[16,4],[10,8],[7,6]],'tree_deck','laneSylvane')
house([tavern,-5,-.8],'ropeladder_tavern',67,8.2,6.2,2,1,0,.7)
house([nestBar,12,-5],'hammock_loft',-17,5.5,4.9,2,3,2)
house([knots,-1,10],'knot_braider',154,5.6,4.2,1,0,1)
link('catch','bridge',[tavern,2,3],[bow,7,5],2.5)
link('braid','ladder',[knots,-2,6],[tavern,-2,6],1.6)
link('siesta','ladder',[bow,11,-2],[nestBar,11,-2],1.4)
house([bow,11,6.2],'+cask',-173,5.3,4.2,2,1,0)
house([tavern,-3,-7.5],'+ferment',13,3.6,3.1,1,2,1)
view([bow,9.44,4.32],[-5,-.8],'悬桥两枝间的吊屋、斜挂吊床和猎手枝',[nestBar,17.6,-6,'flowerBed.m'])

const hunt=district('hunters_spur',-104,-10,39,[0,2.4,-1.8])
// 枝梢南端向外挑出一道横梁。绞盘沿南缘靠站，东侧单独接酒馆吊桥。
const branch=deck(hunt,'longbow',0,[[-6,-4],[0,-7],[8,-6],[16,-2],[17,2],[17,5.9],[13,5],[6,4],[1,1],[-6,1]],'boardwalk','splitLog')
const range=deck(hunt,'bullseye',2.4,[[-19,-7],[-12,-8],[-10.2,-5],[-10.2,1],[-13,4],[-19,1]])
const plume=deck(hunt,'plume',-1.8,[[8,7.3],[10,7.87],[14,7.3],[14,11],[10,13],[5,10]],'catwalk')
house([branch,9,-2],'bowyer',-22,6.6,5.1,1,0,0)
house([range,-14,-3.2],'archery_wager',18,7,5,2,1,2)
house([plume,10,10.4],'fletcher_booth',-161,4.5,3.2,1,3,1)
stair('draw','straight',[branch,-6,-2],[range,-10.2,-2],2)
stair('fletch','straight',[plume,10,7.87],[branch,10,4+4/7],1.6)
house([branch,-2,-4],'+lure',18,4.4,3.7,1,1,2)
view([branch,5.9,.4],[-14,-1.5],'循长枝瞄向弓赛棚，枝下露出泥沼灯',[plume,13.7,10.6,'fern'])

// 鸟巢 · 三个分离起跳台，租赁篮在站厅后。风铃台从巢边沿半圆窄阶抵达。
const zip=district('zipline_hub',0,-50,48,[0,1.8,4.2,-2.4])
const hub=deck(zip,'nest',0,[[-8,-4],[-4,-8],[4,-8],[8,-4],[8,4],[4,8],[-4,8],[-8,4]],
  'tree_deck','sylvaneFloorRing',[oval(.8,.3,2.6,2.8,8)])
const tea=deck(zip,'chimes',1.8,[[8,-8],[13,-9],[16,-6],[15,2],[10,2],[10,-4],[8,-4.7]])
const rent=deck(zip,'sling',-2.4,[[-6,8],[1,8],[3,12],[-4,14],[-8,11]],'tree_deck','splitLog')
const jumpW=deck(zip,'dive-west',4.2,[[-14,-4],[-8,-4],[-8,2],[-13,2],[-15,-1]],'catwalk')
const jumpS=deck(zip,'dive-south',4.2,[[1,8],[4,8],[7,10],[4,14],[1,13]],'catwalk')
const jumpE=deck(zip,'dive-east',4.2,[[9,2],[14,2],[15,5],[12,7],[9,6]],'catwalk')
house([hub,-3.7,1.65],'zipline_station',90,6,4.3,2,1,1)
house([tea,13,-3.4],'canopy_tea_kiosk',-6,4.3,3.7,1,3,1)
house([rent,-3,11],'hook_rental_desk',-155,5,3.1,1,0,2)
stair('wind','spiral',[hub,8,-4],[tea,8,-6.2],1.5,180)
link('bucket','lift',[rent,-2,8],[hub,-2,8],1.8)
link('west-rungs','ladder',[hub,-8,-3],[jumpW,-8,-3],1.4)
link('south-rungs','ladder',[hub,3,8],[jumpS,3,8],1.4)
link('east-rungs','ladder',[tea,11,2],[jumpE,11,2],1.4)
house([hub,5.6,.2],'+harness',-92,3,2.8,1,1,2)
house([rent,1.8,10.9],'+ropewalk',-160,3.5,3.6,1,2,0)
house([jumpW,-11.4,-1.5],'+vane',5,3.3,3.1,1,1,4)
house([hub,5,5.4],'+reel',-122,4,3.5,1,1,2)
view([hub,-1,-6.4],[2,4],'鸟巢北缘望三座起跳塔、铜铃和阁楼悬廊',[jumpW,-13,1.65,'mossClump.m'])

// 蒸馏层 · 铜釜、瓶架、雨棚汤池、泄水口自北向南逐层出挑。
const still=district('distill_tier',56,-52,46.5,[0,2.4,-2.4,-4.8])
const glass=deck(still,'flask',0,[[-13,-3],[-5,-3],[1,-5],[11,-5],[15,0],[10,4],[-5,4],[-13,1]],'tree_deck','laneSylvane')
const kettle=deck(still,'copper',2.4,[[1,-14],[10,-15],[15,-12],[12,-9.2],[1,-9.2]],'tree_deck','sylvaneCarvedCedar')
const tub=deck(still,'rain',-2.4,[[-5,7],[4,7],[4,13],[-6,15],[-9,11]],'tree_deck','sylvaneMossFoot')
const drain=deck(still,'foam',-4.8,[[9,7],[13,7],[16,11],[14,15],[9,14]],'catwalk','wetLine')
const pipes=deck(still,'pipe',0,[[-16,-13],[-10,-14],[-6,-10],[-9,-7],[-16,-8]],'catwalk','splitLog')
house([glass,5,.8],'amber_glass_shop',-48,5.9,4,1,3,2)
house([kettle,9,-12],'distillery',-23,7.3,5,2,0,3)
house([tub,-1,10.2],'rain_baths',-170,7.5,5.4,1,3,1)
house([pipes,-12,-10],'+vat',26,4.3,3.2,1,1,2)
stair('steam','straight',[glass,2,-5],[kettle,2,-9.2],2.15)
link('condenser','bridge',[glass,-9,-3],[pipes,-9,-7],2.3)
dog('rainwalk',[glass,-5,4],[tub,-5,7],1.8,-1,0)
dog('outlet',[tub,4,9],[drain,9,9],1.55,0,-1)
house([glass,11,1.9],'+phial',-124,4.9,3.8,1,3,1)
view([glass,-10,-.2],[7,-7.4],'从悬桥望过冷凝管、汤池细瀑与穹顶',[pipes,-15.7,-12.6,'fern'])

// 誓场 · 直径十二米的树心，裂口朝东。东半螺旋至半环坐阶，再沿西壁弧梯升至洞口。
const oath=district('oath_glade',-56,-56,45,[0,-3,-6,1.8])
const balance=deck(oath,'balance',-6,[[-6,-2],[-4,-5],[-1,-6],[2,-6],[5,-4],[6,-2],[6,2],
  [4,5],[1,6],[-2,6],[-5,4],[-6,2]],'pit','sylvaneFloorRing',[],1.4)
const seats=deck(oath,'choir',-3,[[-14,2.5],[-8,2.5],[-6,6],[0,8],[6,6],[8,3],[8,0],[13,0],
  [12,6],[6,11],[-1,13],[-10,10],[-14,6]],'terrace','sylvaneCarvedCedar',[],3)
const mouth=deck(oath,'lip',0,[[-15,-3],[-15,-9],[-8,-13],[1,-13],[8,-10],[14,-10],[15.5,-9.65],[14.5,-6.35],[14,-5.6],[11,-5],
  [4,-8],[-4,-8],[-8,-5],[-8,-3]],'terrace','rootBark',[],3)
const scribe=deck(oath,'knot',1.8,[[-6,-20],[4,-19],[0,-16.3],[-7,-16.3]],'tree_deck')
const hush=deck(oath,'vestry',0,[[12,1],[17,2],[19,6],[16,10],[10,8]],'tree_deck','sylvaneMossFoot')
house([balance,-2,-3],'hollow_oak',22,5.5,4.1,2,2,4)
house([scribe,-3,-18],'knot_archive_pavilion',10,4,2.4,1,0,2)
house([hush,15,5.6],'herb_sanctuary',-119,5.3,4.2,1,3,1)
stair('inner-bark','spiral',[balance,6,0],[seats,10.3,0],1.8,180)
stair('judgment','arc',[seats,-11,2.5],[mouth,-11,-3],2.15,-120)
stair('scribe','straight',[mouth,-4,-13],[scribe,-4,-16.3],1.55)
link('oak-tunnel','tunnel',[mouth,14,-5.6],[hush,14,1.4],2.1)
house([seats,3,9],'+vow-bells',-159,4,3,1,0,1)
house([mouth,3,-10.1],'+ink',-8,4,3.1,1,2,0)
house([mouth,-9.2,-10],'+cloak',4,4.4,4.5,2,3,1)
house([seats,-7.3,8.4],'+lyre',-160,6.4,4.4,1,1,0)
house([mouth,10.1,-8.7],'+reed',-28,4.8,3.6,1,3,2)
view([mouth,-2.2,-9.31],[.54,0],'从裂口俯见誓场悬秤及树皮坐阶，转身是长老台枝桥',[scribe,-5.7,-19.5,'mushroom.m'])

// 冠层北段 · 一条薄弧廊横跨两枝，东西端高度不同，标本下室和树梢住宅背向分流。
const lofts=district('crown_lofts',0,-100,57,[0,1.8,3.6,-1.8])
const arc=deck(lofts,'crescent',0,[[-21,0],[-16,-4],[-10,-5],[-6,-4],[-3,-1],[3,1],[10,1],[14,-1],
  [20,-2],[22,2],[15,4],[7,5],[0,5],[-7,1],[-12,-1],[-17,1],[-21,4]],'catwalk','sylvaneCarvedCedar')
const school=deck(lofts,'book',0,[[-7,-11],[1,-13],[5,-10],[6,-5],[-4,-5]],'tree_deck')
const herb=deck(lofts,'press',-1.8,[[6,-11],[10,-12],[13,-10],[8,-7],[6,-5]],'catwalk','splitLog')
const flowers=deck(lofts,'jasmine',1.8,[[9,-8],[15,-9],[17,-5],[13,-2.3],[6,-2.3]],'tree_deck','sylvaneFloorRing')
const cabin=deck(lofts,'finch',3.6,[[-22,-7],[-19,-11],[-8.96,-11.6],[-8.96,-7.13],
  [-10,-7.13],[-10,-8.99],[-13.67,-8.99],[-13.67,-7.18],[-16,-7]],'tree_deck','laneSylvane')
house([arc,-17,-2.1],'light_shrine',23,4,3,1,0,4)
house([school,-1,-8.5],'herbal_academy',-6,8.4,4.3,2,0,1)
house([flowers,13.4,-5.5],'flower_teahouse',-36,6.5,4.3,1,3,0)
house([cabin,-16.6,-9],'p.canopy_cabin',-3,4.2,4,2,1,0,-.41)
link('study','bridge',[arc,1,1/3],[school,1,-5],2.5)
stair('perfume','straight',[arc,8,1],[flowers,8,-2.3],1.8)
// 西返到阁楼外挑的南沿，梯跑不再穿过弯廊与书院之间的视线。
dog('cabin',[arc,-10,-5],[cabin,-10,-8],1.65,-1,0,.28,.18)
link('herbarium','ladder',[school,6,-5],[herb,6,-5],1.35)
house([arc,14,2],'+linden',-166,4.4,3.9,1,3,0)
view([arc,-8.5,-2.4],[-17,-2.1],'转过悬廊见林光祠、茶馆灯和东侧暖房',[school,4.4,-5.3,'flowerBed.m'])

// 西梢 · 会堂与阁楼在两道嵌套的圆弧上。最低测候台从南缘向林海外挑。
const elder=district('elder_terrace',-54,-100,60,[0,2.4,4.8,-1.8])
const rim=deck(elder,'bast',0,[[-16,-6],[-11,-11],[-11,-1],[-9,3],[-4,6],[4,6],[10,2],[11,-3],
  [12,-5],[16,-5],[16,-3],[17,2],[12,7],[6,10],[-5,10],[-12,7],[-16,1]],'tree_deck','laneSylvane')
const court=deck(elder,'council',2.4,[[-9,-4],[-8,-8],[-3,-10],[4,-10],[8,-6],[9,-1],[5,1.8],[-4,1.8],[-9,-1]],
  'terrace','sylvaneFloorRing',[],2.4)
const loft=deck(elder,'elder',4.8,[[-15,-12],[-11,-14.8],[-5,-14.8],[-5,-10.8],[-8,-10.8],[-9,-11],[-14,-11]],'tree_deck','sylvaneCarvedCedar')
const scope=deck(elder,'weather',-1.8,[[-5,11.7],[-1,11.7],[1,13],[4,13],[5,14.9],[0,15.2],[-6,15]],'catwalk','splitLog')
house([court,1,-2.1],'elder_hall',-5,10,6.3,2,0,1)
house([loft,-9.3,-12.82],'p.elder_loft',90,3.69,5.6,2,1,0)
house([scope,-1,13.48],'canopy_observatory',90,3.35,3.95,1,3,4)
stair('council','straight',[rim,0,6],[court,0,1.8],3)
stair('loft','spiral',[court,-8,-8],[loft,-8,-10.8],1.5,-180)
stair('forecast','arc',[scope,2,13],[rim,2,10],1.8,90)
house([rim,-13,0],'+watch-wick',80,3.8,3.4,1,3,4)
house([rim,13,2],'+reed-organ',-78,3.4,3.8,1,0,2)
view([rim,10,5],[0,-2],'三重环台逐级露出会堂雕门，南侧测候台探出林海',[scope,4.5,14.6,'fern'])

// 东梢 · 西来悬廊沿玻璃穹脚分叉。一支弯上三径育苗台，另一支下行至茶座。
const crown=district('greenhouse_crown',54,-102,55.5,[0,3,-1.5])
const dome=deck(crown,'iris',0,[[-20,-5],[-14,-8],[-8,-13],[1,-16],[12,-14],[19,-8],[21,1],[17,8],
  [9,11],[0,10],[-8,6],[-11,2],[-15,3],[-18,3],[-20,0]],'tree_deck','boardwalk')
const garden=deck(crown,'parterre',3,[[-9,12],[-8,12],[-3,11],[4,12],[10,12],[16,10],[19,14],[11,17],
  [1,18],[-9,17]],'terrace','sylvaneMossFoot',[oval(-3,14,1,1.3),oval(4,15,1,1.1),oval(10,14.5,1.2,1)],3)
const dew=deck(crown,'nectar',-1.5,[[-19,5.7],[-12,5.7],[-9,8],[-12,16],[-20,15]],'tree_deck','laneSylvane')
house([dome,-6,-2],'great_greenhouse',-90,22,22,3,3,4)
house([dew,-14,13],'glass_tea_terrace',-175,5.8,4,1,0,2)
house([dew,-17,9],'seed_vault_shop',81,4.6,2.65,1,3,0)
stair('leaf-arc','arc',[dome,-8,6],[garden,-8,12],2.3,-90)
stair('nectar','straight',[dew,-15,5.7],[dome,-15,3],1.9)
link('garland','bridge',[dome,19,4.5],[garden,19,14],1.9)
house([garden,2,15.5],'+potting',174,4.3,2.5,1,3,2)
house([garden,11,15.4],'+citrus',151,4.5,3.2,1,3,2)
house([dome,-10,-7],'+rain-store',21,4.6,3.3,1,1,2)
house([dome,18,-4],'+pollen-sail',-68,4.5,3.4,1,3,0)
view([dome,-16,-.6],[-4,-2],'暖房倒映天光，花槽尽头可见下层茶座',[dew,-19.55,14.65,'flowerBed.m'])

// 下层水沟沿林窗走向展宽。水环只进入远景和地床，保留原层级、门洞和通路。
// 东梢的回水在南侧滑索下分出一处深潭，西梢岩溪从观测台背后穿过会堂。
water(crown,-23.6,[
  [-19,-71],[-8,-58],[2,-53],[12,-48],[19,-37],[20,-28],[16,-21],
  [6,-12],[4,-6],[6,1],[13,8],[21,12],[25,19],[24,26],[18,34],[14,46],[16,60],[23,73],
  [12,64],[6,51],[5,42],[8,32],[13,25],[14,20],[10,17],[2,14],[-5,6],[-7,-4],
  [-4,-13],[4,-21],[8,-28],[8,-35],[4,-42],[-8,-49],[-16,-58]
])
water(elder,-23.6,[
  [-68,24],[-52,21],[-40,13],[-35,7],[-33,-4],[-27,-11],[-21,-11],[-12,-6],
  [-4,-6],[4,-13],[17,-17],[29,-16],[38,-20],[54,-35],[62,-37],
  [45,-14],[34,-9],[18,-8],[11,-6],[1,2],[-7,5],[-18,2],[-23,3],[-29,14],[-39,23],[-53,27]
])
water(still,-23.6,[
  [-41,47],[-21,32],[-8,29],[1,21],[2,13],[-2,5],[1,-3],[13,-8],[20,-9],
  [27,-15],[31,-26],[48,-38],[36,-23],[33,-12],[29,-6],[13,2],[11,8],[16,14],
  [15,20],[8,27],[-2,31],[-12,39],[-24,40]
])

// 迎风面用带苔杉板包在枝条外侧。其余悬侧仍保留露出交叉撑的透空桁架。
function crib(deck:Deck,drop:number,...edges:number[]){
  for(const i of edges)deck.s.edge[i]={kind:'retain',drop,
    style:drop>2.4?'arch.retainWallRegional.sylvane.h48':'arch.retainWallRegional.sylvane.h24'}
}
crib(flags,3,1,2,3)
crib(hall,1.8,7,8,9)
crib(nestBar,2.4,0,1,2)
crib(range,2.4,0,4,5)
// 西跳台北缘敞开，与悬台同组的横撑替代挡墙，保留西侧两片杉板。
crib(jumpW,4.2,3,4)
crib(kettle,2.4,1,2)
crib(cabin,3.6,0,1,7)

// 日常货运沿索车旁线接上 36 m 廊台。手动停靠笼仅响应原蓝图三站。
link('freight-cable','cable',[fare,5,-8],[freight,-3,-7],1.8).machine={kind:'cable',stops:[1.8,36]}

// 树际通路。绞盘架在两侧枝端之间的独立承桩上，桥面中跨略下垂。
function sky(u:End,v:End,width=2.6,sag=.64){
  const c=link('','bridge',u,v,width),a=c.from.at,b=c.to.at
  for(let j=1;j<10;j++){
    const t=j/10
    c.centerline.splice(j,0,point(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,a.y+(b.y-a.y)*t-4*t*(1-t)*sag))
  }
}
function raise(u:End,v:End,t:number,kind:'winch'|'ladder'='winch'){
  const c=link('',kind,u,v,kind==='ladder'?1.75:2.7),a=c.from.at,b=c.to.at
  const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
  c.centerline=[a,point(x,z,a.y),point(x,z,b.y),b]
}
// 冠廊的缓冲段分摊在梯跑首尾和各转台，净踏高沿全程不变。
function ascent(u:End,v:End){
  const c=link('','straight',u,v,2.7),a=c.from.at,b=c.to.at
  const n=Math.round((b.y-a.y)*6),flights=Math.ceil(n/15),riser=(b.y-a.y)/n
  const length=Math.hypot(b.x-a.x,b.z-a.z)
  const tread=Math.min(.32,(length-(flights-1)*1.3)/n)
  const turn=(length-tread*n)/(flights-1)
  const along=(s:number,i:number)=>point(a.x+(b.x-a.x)*s/length,a.z+(b.z-a.z)*s/length,a.y+i*riser)
  const anchors=[a]
  c.landings=[]
  for(let i=1,f=0;i<=n;i++){
    const s=i*tread+f*turn
    anchors.push(i===n?b:along(s,i))
    if(i===Math.round((f+1)*n/flights)&&i<n){
      c.landings.push({at:along(s+turn/2,i),size:{x:Math.max(c.width,Math.abs(a.x-b.x)*turn/length),
        z:Math.max(c.width,Math.abs(a.z-b.z)*turn/length)}})
      anchors.push(along(s+turn,i))
      f++
    }
  }
  c.steps={riser,tread,anchors}
  c.centerline=anchors
}
sky([soup,21,0],[alley,-19,5],2.55,.35)
sky([alley,0,12],[glade,-3,-11],2.3,.9)
sky([alley,4,5],[foot,-15,2])
sky([tally,-20,6],[foot,15,1],3)
raise([chute,9,-13],[chuteHead,15,12+4/7],.31)
link('','winch',[freight,-4,-12],[inn,3,16],2.35,[point(5.5,23,36),point(5.5,23,34.2),point(5.5,16,34.2)])
// 东杉货桥攀升十二米，索托五跑木梯。平台错开邮亭后墙，靠岸一跑从南侧接入。
{
  const bridge=link('','bridge',[mess,-15,-2],[east,19,7],2.4)
  const line=[bridge.from.at],landings:NonNullable<Connection['landings']>=[]
  const step=(dx:number,dz:number,n:number)=>{
    const p=line.at(-1)!
    for(let i=1;i<=n;i++)line.push(point(p.x+dx*i,p.z+dz*i,p.y+i/6))
  }
  const rest=(dx:number,dz:number)=>{
    const p=line.at(-1)!
    landings.push({at:point(p.x+dx/2,p.z+dz/2,p.y),size:{x:Math.max(2.4,Math.abs(dx)),z:Math.max(2.4,Math.abs(dz))}})
    line.push(point(p.x+dx,p.z+dz,p.y))
  }
  step(-.32,0,15)
  rest(-1.8,0)
  step(0,.28,13)
  rest(0,1.44)
  step(0,.28,14)
  rest(-1.8,0)
  step(-.32,0,15)
  rest(-2,0)
  step(-.32,0,15)
  bridge.steps={riser:1/6,tread:.3,anchors:line}
  bridge.landings=landings
  bridge.centerline=line
}
raise([ridge,-8,-13],[knots,-7,12],.47)
sky([west,-22,2],[bow,16,3],2.35,.78)
link('','winch',[watch,7,-7],[branch,14,5.225],2.4,[point(-89,28,.6),point(-89,28,39),point(-89,1,39)])
sky([tavern,-11,3],[branch,17,4.31],2.6,.7)
link('','zipline',[jumpS,3,13+2/3],[guild,.8,-11],1.65)
raise([flags,14,-5],[drain,14,15],.55)
sky([tea,15.25,0],[glass,-13,-.7],2.6,.99)
// 到林冠滑索北侧再升上会堂高廊，让两条跨区线在低廊上方交叉。
raise([tavern,1,-9],[seats,-1,13],.62,'ladder')
sky([hub,-8,-4],[mouth,15,-8],2.4,.85)
ascent([hub,3,-8],[arc,6,5])
ascent([mouth,-15,-4],[rim,-12,7])
sky([arc,-21,1],[rim,16,-3],2.9,.52)
link('','zipline',[dome,19,4.5],[kettle,3,-14-2/9],1.65)
sky([arc,21.5,1],[dome,-20,-3],2.5,.25)
// 原有两条跨层滑索均保留双向街口。单向下滑，偏置另一根配重牵引上行索。
function haulBack(u:End,v:End){
  const c=link('','zipline',u,v,1.55)
  c.machine={kind:'cable',stops:[c.from.at.y,c.to.at.y]}
}
haulBack([hall,-6,-9],[jumpS,1,12])
haulBack([pipes,-9,-7],[dome,-8,6])
// 鸟巢西、东塔各发一根单向快索，回程取双向枝廊。
link('','zipline',[jumpW,-15,-1],[branch,16,-2],1.45)
link('','zipline',[jumpE,15,5],[mess,-13,-5],1.45)

city.overview=cityOverview(city)
export default city
