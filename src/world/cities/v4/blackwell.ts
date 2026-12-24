import type { CityLayoutV4, Connection, ConnectionKind, DistrictLayout, Lot, Ring, Surface, SurfaceKind, V3 } from '../../space3d/types.ts'
import { hookIdForBuilding, hookIdForProperty, primaryRoomId } from '../../contracts.ts'
import { cityOverview } from '../../space3d/projection.ts'

// 雾桥。图纸尺寸是沿各桥轴的米数，正角向下游偏。只有在落笔时才转回全城 XZ。
// 第十拱门槛是西界。沿两侧崖外缘收口，南侧在黑河水门处转折。
type XY = [number, number]
type End = Connection['from']
const ring = (points: XY[]): Ring => points.map(([x,z]) => ({x,z}))
const city: CityLayoutV4 = {
  cityId:'blackwell', layoutVersion:4, topology:'meandering-gorge+descending-bridge-stack',
  districts:{}, roads:[], overview:{outline:{},roads:[],labels:{}}, legacy:{doors:{},anchors:{}},
  civilization:ring([[-51,-233],[49,-258],[83,-234],[54,-169],[62,-65],[101,-23],[100,54],
    [61,65],[38,153],[-5,204],[-44,227],[-104,224],[-104,193],[-125,171],[-124,131],[-50,114],
    [-50,22],[-90,-9],[-90,-61],[-51,-73]])
}
const lane='laneBlackwell', cobble='wetCobble', check='blackwellFloorCheck'
// 潮脚砖只在墙根砌筑。每处主街和桥头先铺本区面层，桥面、码头、检修道另选材料。
const streetStone: Record<string,string>={
  clock_spire:'granite',span1_judges:'stone',span2_nobles:'pilgrimSlab',
  span3_whitecurtain:'weatheredStone',span4_blackstone:'slate',span5_bookstreet:'cobble',
  gorge_gate:'granite',span6_anatomy:'stone',cliff_arcades:'weatheredStone',
  span7_lantern:'laneBlackwell',span8_market:'cobble',span9_oldspan:'wetCobble',
  arches_market:'weatheredStone',red_velvet_under:'pilgrimSlab',
  riverside_low:'riverPebble',tenth_arch:'weatheredStone'
}
const rad=(degrees:number)=>degrees*Math.PI/180
const world=(d:DistrictLayout,e:End):End=>({surface:e.surface,at:{
  x:d.origin.x+e.at.x,y:d.origin.y+e.at.y,z:d.origin.z+e.at.z
}})

// 对每段单独分跑，转折置于平台。长崖梯的余长留在平台，避免拉伸踏步。
function stairs(c:Connection, bow=0) {
  const a=c.from.at, b=c.to.at, dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y
  const run=Math.hypot(dx,dz), count=Math.ceil(Math.abs(dy)/.18-1e-7), flights=Math.ceil(count/16)
  const tread=flights===1?run/count:Math.min(.312,(run-1.22*(flights-1))/count)
  const rest=flights===1?0:(run-count*tread)/(flights-1)
  const anchors=[a], landings:NonNullable<Connection['landings']>=[]
  function at(dist:number,step:number){
    const t=dist/run,k=bow*Math.sin(Math.PI*t)/run
    return {x:a.x+t*dx-k*dz,y:a.y+dy*step/count,z:a.z+t*dz+k*dx}
  }
  let dist=0
  for(let i=1;i<=count;i++){
    dist+=tread
    anchors.push(i===count?b:at(dist,i))
    if(i<count&&Math.floor(i*flights/count)>Math.floor((i-1)*flights/count)){
      landings.push({at:anchors.at(-1)!,size:{x:1.22,z:1.22}})
      dist+=rest
      anchors.push(at(dist,i))
    }
  }
  c.centerline=anchors
  c.steps={riser:Math.abs(dy)/count,tread:flights===1?run/count:tread,anchors}
  c.landings=landings
}

function precinct(slug:string, x:number,z:number,y:number, axis:number,bands:number[]){
  const id='blackwell.d.'+slug, theta=rad(axis), cs=Math.cos(theta),sn=Math.sin(theta)
  const d:DistrictLayout={id,origin:{x,y,z},bands,surfaces:[],lots:[],connections:[],gates:[],
    framing:[],backdrop:[],views:[],spawn:{at:{x:0,y:0,z:0},surface:'',facing:0}}
  city.districts[id]=d
  const pt=(u:number,v:number,h=0):V3=>({x:cs*u-sn*v,z:sn*u+cs*v,y:h})
  const plan=(coords:XY[]):Ring=>coords.map(([u,v])=>{const {x,z}=pt(u,v);return {x,z}})
  const levels=bands.slice().sort((a,b)=>a-b)
  const floor=(s:Surface)=>levels[s.layer]!
  const end=(s:Surface,u:number,v:number):End=>({surface:s.id,at:pt(u,v,floor(s))})

  // 签注的边从 0 起算，正数为页岩挡墙的净落差，铁栏与通行口另列。
  function terrace(key:string,kind:SurfaceKind,h:number,points:XY[],edges:Record<number,number|'r'>,
    material=streetStone[slug]??cobble,ceiling?:number){
    const s:Surface={id:id+'.s.'+key,kind,layer:levels.indexOf(h),outline:plan(points),holes:[],
      elevation:{kind:'flat',y:h},material,edge:points.map((_,i)=>{
        const e=edges[i]
        return e==='r'?{kind:'rail',style:'iron'}:e?{kind:'retain',drop:e,style:'arch.retainWallRegional.blackwell.'+(e>2.4?'h48':'h24')}:{kind:'open'}
      }),...(ceiling!==undefined&&{ceiling})}
    d.surfaces.push(s)
    return s
  }
  function link(key:string,kind:ConnectionKind,from:End,to:End,width:number,under:Surface[]=[],bow=0){
    const c:Connection={id:id+'.c.'+key,kind,from,to,width,clearance:2.25,centerline:[from.at,to.at],
      ...(under.length&&{under:under.map(s=>s.id)})}
    // 旋梯与回折梯在各自的井位独立放样。
    if(['straight','dogleg','arc','fan','quaystep'].includes(kind))stairs(c,bow)
    d.connections.push(c)
    return c
  }

  // 外墙以门槛为原点，门外 1.16m 落在指定标高。填充建筑同样参与占地与剖切。
  function house(s:Surface,name:string,u:number,v:number,face:number,w:number,depth:number,
      stories:number,roof:string,bay='SlateBay',plinth=.48){
    const home=name.startsWith('p.'),infill=name.startsWith('+')
    const owner=infill?id+'.infill.'+name.slice(1):'blackwell.'+(home?'':'b.')+name
    const service=name==='nine_bridges'||name==='river_steps'
    const yaw=rad(face)-theta, h=floor(s), safe=pt(u,v,h)
    const to=(a:number,b:number)=>({x:safe.x+a*Math.cos(yaw)+b*Math.sin(yaw),
      z:safe.z-a*Math.sin(yaw)+b*Math.cos(yaw)})
    const outside={...to(0,1.16),y:h}
    const bays=bay.startsWith('arch.')?[bay]:Array<string>(w>8?3:w>5.8?2:1).fill('arch.facadeBayRegional.blackwell'+bay+'.w45')
    const lot:Lot={owner,footprint:[to(-w/2,-depth),to(w/2,-depth),to(w/2,0),to(-w/2,0)],
      base:{y:h,plinth},yaw,stories,roof:'arch.roofModule.'+roof+'.w'+(w<8?6:w<11?9:12),
      facade:{edge:2,bays},hookId:infill?bays[0]!:home?hookIdForProperty(owner):hookIdForBuilding(owner)}
    if(service){lot.service=true;lot.workface=[{at:safe,front:outside}]}
    else if(!infill)lot.door={threshold:safe,outside,facing:yaw,surface:s.id,room:primaryRoomId(owner)}
    d.lots.push(lot)
    return lot
  }
  function frame(s:Surface,u:number,v:number,face=0,asset='street.streetLight.gasLamp',kind='gas'){
    d.framing.push({kind,at:pt(u,v,floor(s)),yaw:rad(face)-theta,asset})
  }
  function first(s:Surface,u:number,v:number,tx:number,tz:number,note:string){
    const p=end(s,u,v),q=pt(tx,tz)
    const angle=Math.atan2(p.at.x-q.x,p.at.z-q.z)
    d.spawn={...p,facing:Math.atan2(q.x-p.at.x,q.z-p.at.z)}
    d.views.push({id:id+'.view.arrival',at:p.at,angle,note})
    // 灯芯与实体灯架共用标识。书街五盏门楣灯单独编号，剖切时同步收掉灯池。
    let folio=0,gas=0
    d.framing=d.framing.map(f=>{
      if(!['gas','turn','folio','bracket'].includes(f.kind))return f
      const name=f.kind==='folio'?'folio'+(++folio):'gas'+(++gas)
      return {...f,lightId:'mdl.'+id+'.'+name}
    })
    // 桥额、壁灯、枝叶由各自的墩、墙、岩肩承托，不在相机前方悬挂独立构件。
    // 水道伸到岸后。河床随谷轴转向，最下游的渡船沿 X 方向进出两座水门。
    const estuary=slug==='tenth_arch'||slug==='riverside_low'
    const bed:XY[]=[[-68,-60],[-42,-74],[14,-71],[54,-66],[72,-21],[68,19],[59,69],
      [8,76],[-46,68],[-73,46],[-69,3]]
    d.backdrop.push({kind:'water',style:'blackwater',height:-26.35-y,
      ring:plan(estuary?bed.map(([u,v])=>[-v,u]):bed)})
  }
  function gate(n:number,s:Surface,u:number,v:number,face:number){
    d.gates.push({gateId:'blackwell.gate.'+n,...end(s,u,v),facing:rad(face)-theta})
  }
  function span(l:Lot,n:number,s:Surface,u=0,v=0){
    l.subHooks=[{hookId:'mdl.blackwell.nine_bridges.span'+n,at:pt(u,v,floor(s)),yaw:-theta}]
  }
  return {terrace,house,link,end,frame,first,span,gate,d,pt,port:(s:Surface,u:number,v:number)=>world(d,end(s,u,v))}
}
const ports:Record<string,End>={}

// 北岬。守钟人沿铁廊绕到钟背，咖啡馆下探到雾线。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,port}=precinct('clock_spire',52,-232,96,0,[0,3,6,-3])
  const cape=t('pendulum','plaza',0,[[-15,4],[-10,0],[-6,0],[2,0],[6,2],[6,8],[1,11],[-7,11],[-15,9]],{0:5,4:'r',5:4,7:6})
  const dial=t('dial','terrace',3,[[-7,-6.3],[-10,-9],[-8,-14],[-3,-16],[3,-14],[4,-6.3]],{0:6,1:6,2:5,3:4},check)
  const watch=t('wick','catwalk',6,[[10.4,-13],[15,-14],[15,-2],[10.4,-3]],{0:'r',1:'r',2:'r'},'iron')
  const mist=t('mist','yard',-3,[[-8,17.5],[1,17.5],[5,20],[-5,23],[-10,21]],{2:5,3:4,4:'r'})
  link('bells','fan',e(cape,-3,0),e(dial,-3,-6.3),3.4,[],.56)
  link('inspect','dogleg',e(dial,4-1/7.7,-7.3),e(watch,10.4,-7.3),1.7,[],.74)
  link('beans','arc',e(cape,-2,11),e(mist,-2,17.5),2.2,[],-.74)
  h(dial,'clocktower',-3,-9,0,7,6.4,5,'hip','GasLamp')
  h(watch,'spire_lamp_depot',14,-8,-90,5,4,2,'shed')
  h(mist,'belfry_coffee_house',-1,20,180,6.4,4.3,1,'mansard','VelvetDoor')
  h(cape,'+gear',4,5,-90,4,4.6,2,'gable','arch.overhangHouse.cantileverCliff.w6')
  h(cape,'+spring',-8.51,1.46,0,5.46,4.98,3,'hip','arch.rowhouseNarrow.s3.w5')
  h(cape,'+roaster',-8.32,9.52,180,5.37,3.97,2,'gable','arch.rowhouseNarrow.s2.w5')
  f(cape,-11.41,2.41);f(cape,-13.9,7.55);f(cape,-5,.52);f(cape,1,9.52);f(dial,-7.7,-9);f(watch,10.8,-4.3)
  first(cape,-10,6,-3,-11,'铁栏缺口处望钟锤，右上点灯廊悬在钟背')
  ports.bell=port(cape,-15,7)
}
// 一桥。西岸审判庭，东桥墩两翼围住下沉的诉状院。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port,pt}=precinct('span1_judges',0,-210,96,-8,[0,1.5,-3])
  const west=t('docket','landing',0,[[-20,-4],[-13,-4],[-13,4],[-20,4]],{0:4})
  const hall=t('gavel','terrace',1.5,[[-29,-5],[-25,-7],[-22.7,-4],[-22.7,4],[-27,6],[-29,3]],{0:6,1:5,3:4},check)
  const cloister=t('cloister','bridge_deck',0,[[-13,-3.25],[13,-3.25],[13,3.25],[-13,3.25]],{0:'r',2:'r'},lane,3.36)
  const east=t('jury','landing',0,[[13,-4],[19,-5],[24,-2],[24,3],[20,4],[13,4]],{0:4,3:3})
  const well=t('writ','yard',-3,[[11,10.4],[21,10.4],[24,14],[19,18],[12,16]],{2:6,3:'r',4:5})
  link('scales','straight',e(west,-20,0),e(hall,-22.7,0),3.4)
  // 西望法庭时可见的采光井。井内两段弧梯，中间四块等高踏板沿弧拼成转台。
  const coil=link('ink','spiral',e(east,16,4),e(well,16,10.4),1.96)
  const anchors=[coil.from.at]
  for(let i=0;i<=22;i++){
    const a=Math.PI*i/22
    anchors.push(pt(16+2.16*Math.sin(a),7.2-2.16*Math.cos(a),-Math.min(i,Math.max(9,i-4))/6))
  }
  anchors.push(coil.to.at)
  coil.steps={riser:1/6,tread:.308,anchors}
  coil.centerline=anchors
  coil.landings=[{at:anchors[12]!,size:{x:1.24,z:1.24}}]
  const court=h(hall,'judges_court',-26,0,90,9,5.6,3,'hip','GasLamp')
  h(well,'barrister_chambers',20,14,-90,5.6,4.3,2,'mansard')
  h(well,'gavel_tea_room',13,13.5,90,5,3.6,1,'gable','VelvetDoor')
  h(west,'+bailiff',-16.6,-3.6,0,5,4.7,3,'mansard','arch.rowhouseNarrow.s3.w5')
  h(east,'+witness',23.4,.6,-90,4.4,3.35,2,'hip','arch.cornerBuilding.chamfer.s9')
  h(east,'+scribe',14.32,-3.68,0,3.89,3.36,2,'hip','arch.rowhouseNarrow.s2.w4')
  h(east,'+juryBox',21.66,3.55,180,4.07,3.12,3,'mansard','arch.rowhouseNarrow.s3.w4')
  span(court,1,cloister)
  for(const u of [-11,-4,4,11])f(cloister,u,Math.sign(u)*2.58)
  f(west,-19,3.35);f(east,21.8,-1.7);f(east,17.4,-3.83)
  first(east,19,-1,-25,0,'雾光穿进券窗，西端高阶之上法庭铜门正对桥轴')
  ports.judge=port(east,19,-5);ports.appeal=port(west,-17,4)
}
// 二桥。驼峰两端均可通行，帽行的窄梯藏在西岸的弧形外廊下。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port}=precinct('span2_nobles',-20,-170,84,12,[0,2.1,-2.1])
  const steps=t('carriage','street',0,[[-24,-5],[-15.72,-5],[-15.72,5],[-21,5],[-23.52,4.54],[-25.49,3.11],[-26.3,1],[-26.28,-1.85],[-25.48,-3.9]],{3:5,4:5,5:5,6:4,7:4,8:4})
  const crown=t('roulette','bridge_deck',2.1,[[-12,-3],[-5,-4.5],[5,-4.5],[12,-3],[12,3],[3,5],[-5,5],[-12,3]],{0:'r',2:'r',4:'r',6:'r'},cobble)
  const parvis=t('assembly','plaza',0,[[15.72,-6],[21,-7],[25,-3],[25,4],[19,7],[15.72,4]],{0:5,3:6})
  const shop=t('silk','terrace',-2.1,[[-21,8.7],[-14,8.7],[-12,13],[-20,15]],{1:'r',2:4})
  link('crest','arc',e(steps,-15.72,0),e(crown,-12,0),3.5,[],.36)
  link('reins','fan',e(crown,12,0),e(parvis,15.72,0),3.2,[],-.43)
  link('hat','straight',e(steps,-18,5),e(shop,-18,8.7),1.8)
  const club=h(crown,'fogmoor_club',0,-3.6,0,10.3,6,3,'mansard','VelvetDoor')
  h(crown,'+billiards',-1,4.1,180,8,4,2,'hip','arch.overhangHouse.bridgeHouse.w9')
  h(shop,'silk_milliner',-16,12,165,5.6,4,1,'hip','GasLamp')
  h(parvis,'nobles_assembly',22,0,-90,8,6.4,3,'dome')
  h(steps,'+coachman',-23.1,-1.9,77,4.5,3.9,2,'mansard','arch.overhangHouse.jettied.w6')
  // 双坡外侧挑起试帽室，正厅从留出的梯口露出。
  h(crown,'+fitting',-8.81,3.19,180,5.62,4.11,2,'mansard','arch.rowhouseNarrow.s2.w6')
  h(crown,'+whist',-8.47,-3.53,0,5.9,4.41,3,'hip','arch.rowhouseNarrow.s3.w6')
  span(club,2,crown)
  f(steps,-24.95,2.78);f(steps,-20.71,-4.36);f(crown,-6.1,-2.88);f(crown,7,3.1);f(parvis,18,-5)
  first(steps,-20,-2,1,-4,'马车道抬起，轮盘灯从宅邸深窗映到驼峰')
  ports.manor=port(steps,-18,-5);ports.coat=port(parvis,19,7)
}
// 三桥。病院转向钢架北侧，茶室与药圃各有避风凹院。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port}=precinct('span3_whitecurtain',10,-128,72,-15,[0,3,-1.5])
  // 南缘去四桥的斜梯口同时断开铜栏与钢桁，西侧给斜踏面多让一段。
  const steel=t('ward','bridge_deck',0,[[-19,-3.3],[19,-3.3],[19,3.3],[-10.45,3.3],[-14.55,3.3],[-19,3.3]],{2:'r',4:'r'},'slate')
  const porch=t('linen','terrace',3,[[-8,-14],[1,-16],[8,-13],[8,-9.7],[-8,-9.7]],{0:7,1:6,2:6,4:6},'granite')
  const tea=t('tea','yard',-1.5,[[-27,-3],[-21.7,-3],[-21.7,4],[-25,6],[-28,2]],{0:3,3:6})
  const drug=t('remedy','quay',-1.5,[[21.7,-6],[26,-7],[28,0],[26,5],[21.7,4]],{2:6,3:4})
  link('tea','straight',e(steel,-19,1),e(tea,-21.7,1),2.6)
  link('dispenser','fan',e(steel,19,-1),e(drug,21.7,-1),2.4,[],.18)
  link('visiting','dogleg',e(steel,-3,-3.3),e(porch,-3,-9.7),2.2,[],.65)
  link('nurses','straight',e(porch,5,-9.7),e(steel,5,-3.3),1.85)
  const ward=h(porch,'sanatorium',.7,-12.4,0,13.8,6,3,'sawtooth','GasLamp')
  h(tea,'tea_parlour',-25,1.4,81,6,4.5,1,'gable')
  h(drug,'linen_apothecary',25,-1,-112,6,4.6,2,'shed')
  h(porch,'+laundry',-7.45,-12,90,4,4.5,1,'shed','arch.backyardWorkshop.shedYard.s8')
  h(steel,'+linenYard',-9.35,-3.31,0,6.47,4.34,2,'gable','arch.rowhouseNarrow.s2.w6')
  h(steel,'+infusion',-7.89,3.42,180,4.31,3.12,1,'shed','arch.rowhouseNarrow.s2.w4')
  span(ward,3,steel)
  for(const u of [-16,-9,0,9,16])f(steel,u,2.94)
  f(steel,-11.7,-2.84)
  first(steel,-11.1,-.6,0,-12,'两道护士梯错开，钢梁外白帘映出静养院的冷光')
  ports.veil=port(drug,23.85,-6.5);ports.ward=port(steel,-12,3.3)
}
// 四桥。塔座在高层，塔下留出贯穿的桥面，暗室从西墩的背面进。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port}=precinct('span4_blackstone',-14,-86,60,6,[0,4.5,-3])
  const pier=t('waiver','landing',0,[[-22,-6],[-14,-6],[-14,4],[-24,4],[-24,-6]],{3:5,4:6})
  const gate=t('oath','bridge_deck',0,[[-14,-3],[14,-3],[14,3],[-14,3]],{2:'r'},lane,3.94)
  const seal=t('wax','street',0,[[14,-4],[20,-6],[23,-2],[23,6],[14,6]],{1:5,2:4})
  const tower=t('blackstone','mezzanine',4.5,[[-5,-6],[5,-6],[5,6],[-5,6]],{0:'r',2:'r',3:'r'},cobble)
  const vault=t('larynx','pit',-3,[[-20,10.3],[-14,10.3],[-10,14],[-13,17],[-20,15]],{2:4,3:4},cobble)
  link('bail','dogleg',e(seal,14,4.3),e(tower,5,4.3),1.95,[],-.4)
  link('witness','straight',e(pier,-17,4),e(vault,-17,10.3),1.8)
  const head=h(tower,'blackstone_tower',0,-.9,0,9,5.5,4,'flatTerrace','SlateBay',.28)
  h(vault,'throat_altar',-14,14.5,-151,6.3,4.6,2,'dome','VelvetDoor')
  h(seal,'seal_engraver',20,-1,-84,6,4.2,2,'gable','GasLamp')
  h(pier,'+writs',-21.3,.2,99,5.65,3.55,3,'hip','arch.cornerBuilding.turret.s9')
  // 证词桌夹在塔前的双翼间，南侧让出下暗室的直梯。
  h(gate,'+chancery',-9.64,-2.94,0,6.13,3.65,3,'hip','arch.rowhouseNarrow.s3.w6')
  h(gate,'+record',-10.78,3.16,180,5.64,4.17,2,'mansard','arch.rowhouseNarrow.s2.w5')
  span(head,4,gate)
  f(gate,-11,-2.42);f(gate,-7,2.48);f(gate,1,2.54);f(gate,8,-2.63);f(seal,16,-3.6);f(pier,-22.8,-4.94);f(pier,-14.88,3.63);f(tower,4,-.4)
  first(pier,-18,1,0,-.4,'桥心黑塔下可穿券，向右抬眼能见高台公证厅')
  ports.tower=port(pier,-17,-6);ports.notary=port(seal,17,6)
}

// 五桥。三米六书巷，上有封档连廊。西墩下两侧的印局和桥工互通。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port,pt}=precinct('span5_bookstreet',0,-40,48,0,[0,2.55,-2.4])
  const foot=t('postern','landing',0,[[-26,-4],[-19,-6],[-14,-4],[-14,4],[-23,4],[-26,2]],{0:5,1:4})
  const books=t('folio','bridge_deck',0,[[-14,-3.2],[14,-3.2],[14,3.2],[-14,3.2]],{},lane,2.25)
  const cap=t('bindery','street',0,[[14,-5],[21,-6],[26,-2],[24,5],[14,5]],{1:6,2:6},lane)
  // 书车停在连桥出口以东。按车轴方向给车轮和撑脚留占地。
  const turn=1.32
  cap.holes.push(ring(([[-1,-.55],[1,-.55],[1,.55],[-1,.55]] as XY[]).map(([x,z])=>{
    const q=pt(16.54+x*Math.cos(turn)+z*Math.sin(turn),2.74-x*Math.sin(turn)+z*Math.cos(turn))
    return [q.x,q.z]
  })))
  // 连廊含 0.30m 楼板，抬高 0.15m 保证板下有 2.25m 净空。
  const gallery=t('seal','mezzanine',2.55,[[-2.2,-7],[2.2,-7],[2.2,7],[-2.2,7]],{1:'r',3:'r'},'darkWood')
  const print=t('ink','pit',-2.4,[[-21,8.2],[-13,8.2],[-9,12],[-14,15],[-21,14]],{2:4,4:'r'})
  link('binder','straight',e(foot,-18,4),e(print,-18,8.2),2.1)
  // 铁廊向东挑到书口正南，沿长边给活字栈桥留出 2.1 m 栏口。
  // 短桥正交进两岸。右侧到六桥的栈道直出，铁廊外缘与栈道净距 1.60 m。
  const ledge=t('flue','catwalk',0,[[2.2,9],[14.55,9],[16.65,9],[17,9.65],[17,12],[2.2,12]],
    {0:'r',2:'r',3:'r',4:'r'},'iron')
  link('type','bridge',e(cap,15.6,5),e(ledge,15.6,9),1.65)
  link('archive','fan',e(ledge,2.2,10.8),e(gallery,0,7),1.8)
  const keep=h(print,'nine_bridges',-19.5,11,90,3.7,2.5,1,'shed')
  h(print,'blackwater_press',-13,12,-118,6.4,5,2,'sawtooth','BookFront')
  h(books,'book_street',-7.85,-1.8,0,9.5,4.8,3,'mansard','BookFront',.38)
  h(books,'p.bridge_rowhouse',9.1,1.8,180,5.7,4.7,3,'hip','GasLamp')
  h(gallery,'sealed_archive',0,-3.6,0,5.4,5.5,3,'gable','BookFront',.12)
  h(books,'+vellum',-9,1.8,180,5.4,4.3,2,'gable','arch.rowhouseNarrow.s2.w5')
  h(books,'+maps',6,-1.8,0,5,5.5,2,'mansard','arch.rowhouseNarrow.s2.w5')
  h(books,'+etch',11.4,-1.8,0,4.9,4.5,3,'hip','arch.rowhouseNarrow.s3.w5')
  h(cap,'+papers',21.98,.4,-90,6.1,5,3,'mansard','arch.rowhouseNarrow.s3.w6')
  h(books,'+lithography',-4.25,1.8,180,3.65,4,2,'shed','arch.rowhouseNarrow.s2.w4')
  h(books,'+folioRepair',4.35,1.8,180,3.56,5.1,3,'mansard','arch.rowhouseNarrow.s3.w4')
  h(foot,'+copperplate',-21.2,-4.37,9,5,3.73,3,'hip','arch.overhangHouse.jettied.w6')
  span(keep,5,books)
  // 五盏门楣雾灯的悬臂端点均在书巷可走面上，由街区钩子统一供光。
  for(const [u,v] of [[-12.85,1.58],[-6.65,-1.56],[-3.55,1.58],[5.05,-1.55],[12.25,1.57]] as XY[])
    f(books,u,v,v<0?0:180,'street.streetLight.gasLamp','folio')
  f(foot,-21,-4);f(cap,17.93,4.25);f(cap,19.75,-4.68);f(gallery,-1.9,3.7)
  first(books,12.6,.4,-16,-.7,'从东书口望封档馆连廊，巷尽头是印局和峡谷城门')
  ports.wax=port(cap,18,-39/7)
  ports.train=port(foot,-26,0);ports.books=port(cap,20,5)
}
// 西站。岩门、车马低院、候车厅与高架轨道依次错位。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,port,gate}=precinct('gorge_gate',-62,-34,48,0,[0,3,-1.5,4.5])
  const plaza=t('pass','street',0,[[-19,-3],[-6,-3],[2,-5],[16,-5],[20,-2],[20,3],[4,4],[-7,6],[-19,3]],{3:5,5:4,7:6})
  const station=t('ticket','terrace',3,[[-5,-15],[9,-15],[9,-10.8],[-5,-10.8]],{0:5,2:3},lane)
  const track=t('track','platform',4.5,[[-19,-18],[-7.7,-18],[-7.7,-10],[-18,-11]],{0:4,2:6,3:6},'iron')
  const inn=t('coach','yard',-1.5,[[-12,8.75],[-1,8.75],[3,13],[-5,17],[-14,14]],{2:4,3:3,4:4})
  link('tickets','straight',e(plaza,0,-4.5),e(station,0,-10.8),3)
  link('rail','straight',e(station,-5,-12.85),e(track,-7.7,-12.85),2.25)
  link('cabriolet','fan',e(plaza,-7,6),e(inn,-7,8.75),3.2,[],.24)
  link('wagon','ramp',e(plaza,15,4-11/16),e(inn,1,10.875),2.15)
  h(station,'rail_station',3,-14.2,0,10.5,6,2,'gable','GasLamp')
  h(inn,'gorge_coach_inn',-5,13.5,163,9,5.4,2,'mansard','VelvetDoor')
  h(plaza,'gate_oil_store',11,-3.6,0,6.3,5,2,'shed')
  h(plaza,'+luggage',-11.71,-3.15,0,7.52,5.16,2,'gable','arch.rowhouseNarrow.s2.w6')
  h(plaza,'+guard',-5.01,-3.58,0,5.16,4.65,3,'mansard','arch.rowhouseNarrow.s3.w5')
  h(plaza,'+saddler',-11.63,4.08,180,4.26,3.7,2,'shed','arch.rowhouseNarrow.s2.w4')
  h(plaza,'+tack',2,4.25,180,4,3.1,2,'hip','arch.rowhouseNarrow.s2.w4')
  f(plaza,-15,2.4);f(plaza,-5,4);f(plaza,5,-4);f(plaza,17,2);f(track,-16,-12);f(inn,-11,12)
  gate(0,plaza,-18,0,-90);gate(2,track,-13,-13,0)
  first(plaza,-14,.8,3,-11,'隧洞出光，站钟与机车烟囱在高架铁道交叠')
  ports.pass=port(plaza,20,0)
}
// 六桥。下桥直通，全长玻璃教学廊架高三米。东端与西端梯道独立。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port}=precinct('span6_anatomy',18,4,36,18,[0,3,-3])
  const west=t('dissection','quay',0,[[-24,-7],[-17,-7],[-17,5],[-23,5],[-25.3,2.1],[-26.4,2.1],[-26.4,-4.8]],{3:5,4:5,5:5,6:5})
  const lower=t('public','bridge_deck',0,[[-17,-2.6],[17,-2.6],[17,2.6],[-17,2.6]],{0:'r',2:'r'},'granite',2.7)
  const upper=t('glass','bridge_deck',3,[[-10.6,-6],[10.6,-6],[10.6,2],[-10.6,2]],{2:'r'},cobble)
  const tools=t('scalpel','landing',0,[[17,-6],[24,-6],[25,2],[22,6],[17,6]],{1:5,2:4})
  const crypt=t('inquest','terrace',-3,[[-23,11.2],[-15,11.2],[-12,16],[-23,17]],{1:'r',2:5},lane)
  link('specimens','straight',e(west,-17,-4.4),e(upper,-10.6,-4.4),2.3)
  link('glass','arc',e(upper,10.6,-4),e(tools,17,-4),2.2,[],-.52)
  link('slab','dogleg',e(west,-20,5),e(crypt,-20,11.2),2.35,[],.6)
  const college=h(upper,'anatomy_college',1,-4,0,10,6,3,'dome','GasLamp',.3)
  h(tools,'surgical_cutler',22.4,.5,-90,6.5,4.2,2,'hip')
  h(crypt,'coroner',-18.5,15.5,180,7.4,5.5,1,'sawtooth')
  h(west,'+morgue',-24.68,-4.1,90,4.6,4.2,1,'shed','arch.rowhouseNarrow.s2.w5')
  h(upper,'+medical',-5.94,-5.53,0,3.76,3.92,2,'hip','arch.rowhouseNarrow.s2.w4')
  h(lower,'+apothecary',-13.9,2.85,180,5.89,4.65,2,'gable','arch.rowhouseNarrow.s2.w6')
  h(lower,'+dispensary',-6.75,2.82,180,6.87,4.1,1,'shed','arch.backyardWorkshop.courtWallL.s8')
  h(west,'+icehouse',-23.67,.75,90,4.53,4.58,2,'hip','arch.rowhouseNarrow.s2.w5')
  span(college,6,lower)
  for(const u of [-14,-5,5,14])f(lower,u,2.16,180,'street.signage.blackwellBracket','bracket')
  f(upper,-8,-5);f(upper,7,1.6);f(west,-24.84,1.81);f(west,-17.85,-2.19);f(tools,19,5.5);f(crypt,-14,14.82)
  first(west,-19.35,1.35,1,-3,'石桥暗口之上，玻璃讲堂和标本穹顶隔雾相望')
  ports.lab=port(west,-20,-7);ports.cabinet=port(tools,24,-6);ports.coroner=port(crypt,-14,12.8)
}

// 东壁。停靠层用原始 stop 高程。井笼以外另有四对悬臂折返梯，每层从岩窗前经过。
{
  const stops=[0,12,24,36,48]
  const {d,terrace:t,house:h,link,end:e,frame:f,first,port,pt}=precinct('cliff_arcades',70,14,36,0,stops)
  const tiers=[
    t('sluice','terrace',0,[[-12,-12],[2,-14],[6,-9],[6,13],[-2,16],[-6,12],[-6,-7.6],[-11,-7.6],[-13,-9.3]],{0:6,2:7,3:6,6:'r',7:'r',8:6}),
    t('porter','mezzanine',12,[[-6,-14],[3,-14],[5,-8],[5,9],[0,12],[-6,10]],{0:'r',3:'r'}),
    // 石窗层有上层长廊遮阴，铁梁之上铺浅石，保留两侧铁栏与金属吊架。
    t('oriel','catwalk',24,[[-6,-9],[1,-11],[6,-10],[6,12],[-6,14]],{0:'r',3:'r'},'stone'),
    t('music','mezzanine',36,[[-6,-12],[5,-16],[5,7],[-6,9]],{0:'r',2:'r'},lane),
    t('rose','mezzanine',48,[[-6,-10],[7,-10],[7,14],[-6,10]],{0:'r',2:'r'},'stone')
  ] as const
  const cage=link('porter','lift',e(tiers[0],-6,0),e(tiers[4],-6,0),1.95)
  cage.machine={kind:'cage',stops}
  for(let i=0;i<4;i++){
    const z=i%2===0?4.5:-8.5,lower=tiers[i]!,upper=tiers[i+1]!,y=stops[i]!
    const stair=link('return'+i,'switchback',e(lower,-6,z),e(upper,-6,z+3.3),1.85)
    const anchors=[stair.from.at],landings:NonNullable<Connection['landings']>=[]
    const tread=.29+i*.009
    let x=-6,n=0
    for(const side of [-1,1]){
      const v=z+(side===1?3.3:0)
      for(let step=1;step<=34;step++){
        x+=side*tread
        anchors.push(pt(x,v,y+(++n)*12/68))
        if(step===12||step===23){
          landings.push({at:anchors.at(-1)!,size:{x:1.24,z:1.24}})
          x+=side*1.26
          anchors.push(pt(x,v,y+n*12/68))
        }
      }
      if(side<0){
        const at=pt(x,z+1.65,y+6)
        landings.push({at,size:{x:2.14,z:5.18}})
        d.framing.push({kind:'turn',at:pt(x-.82,z+1.65,y+6),asset:'street.streetLight.gasLamp',yaw:Math.PI/2})
        anchors.push(pt(x,z+3.3,y+6))
      }
    }
    anchors[anchors.length-1]=stair.to.at
    stair.centerline=anchors
    stair.landings=landings
    stair.steps={riser:12/68,tread,anchors}
  }
  h(tiers[0],'p.manor_lease',4,5,-90,10,8,3,'hip','VelvetDoor')
  h(tiers[0],'+porterOffice',-5.46,9.15,90,6.31,3.83,2,'hip','arch.rowhouseNarrow.s2.w6')
  h(tiers[0],'+housekeeper',.08,13.82,185,6.27,3.43,2,'gable','arch.rowhouseNarrow.s2.w6')
  h(tiers[1],'+porters',3,-3,-90,6,4,2,'shed','arch.overhangHouse.cantileverCliff.w6')
  h(tiers[2],'p.cliff_apartment',4,-3,-90,7,5,2,'gable')
  h(tiers[3],'+organ',3,-6,-90,7,4,2,'mansard','arch.overhangHouse.bridgeHouse.w6')
  h(tiers[4],'vampire_salon',5,3,-90,11,7,3,'mansard','VelvetDoor')
  tiers.forEach((s,i)=>{f(s,-4.9,8-i*.35);f(s,-3,-8);f(s,2.4,i%2?4:-8);f(s,i===0?1.6:4.8,i===4?11:i===2?6:i===3?5.9:8.4)})
  f(tiers[0],-11.55,-10.87);f(tiers[0],-7.6,-8.05)
  first(tiers[0],-.45,9.6,2.94,0,'从南侧石廊回望笼灯，向上通往绯红沙龙')
  ports.arcade=port(tiers[0],-6,-3.2)
}
// 七桥。窄索面斜穿灯塔，下悬的烟斗台从桥塔外侧绕入。
{
  const {terrace:t,house:h,link,end:e,first,frame:f,span,port}=precinct('span7_lantern',-12,48,24,-10,[0,1.8,-2.4])
  const office=t('case','terrace',0,[[-24,-3],[-21,-7],[-14,-7],[-12,-2],[-12,5],[-19,7],[-24,2]],{0:6,1:5,5:6})
  const cable=t('wire','bridge_deck',0,[[-12,-2],[12,-2],[12,2],[-12,2]],{0:'r',2:'r'},'darkWood')
  const foot=t('socket','landing',0,[[12,-4],[18,-4],[22,-1],[22,2.1],[18,5],[12,5]],{4:5},'darkWood')
  const wick=t('relay','platform',1.8,[[11,-11],[19,-13],[19,-7],[11,-7]],{0:6,1:5,3:'r'},'iron')
  const pipe=t('pipe','catwalk',-2.4,[[7,9.2],[16,9.2],[17,14],[10,16],[6,13]],{2:'r',3:'r',4:'r'},'darkWood')
  link('lamp','straight',e(foot,16,-4),e(wick,16,-7),2)
  link('pipe','arc',e(foot,14,5),e(pipe,14,9.2),1.95,[],.49)
  const agency=h(office,'detective_agency',-20,-2,62,7.6,5.7,3,'mansard','GasLamp')
  h(wick,'lamplighters',14.8,-10,0,6,4.8,2,'hip')
  h(pipe,'fog_tobacco_pub',11,13.4,169,7.1,4.1,2,'gable','VelvetDoor')
  h(office,'+newspaper',-16.2,-6.11,0,4.3,3.77,2,'hip','arch.rowhouseNarrow.s2.w4')
  h(foot,'+repair',19.1,1.34,-70,4.11,3.35,1,'shed','arch.backyardWorkshop.shedYard.s8')
  h(cable,'+lampGlass',8.6,-2.11,0,5.29,4.28,2,'hip','arch.rowhouseNarrow.s2.w5')
  h(cable,'+news',-7.42,2.09,180,4.45,3.64,1,'shed','arch.rowhouseNarrow.s2.w4')
  span(agency,7,cable)
  for(const u of [-10,-3,3,10])f(cable,u,1.83*Math.sign(u))
  f(office,-16,5);f(foot,18.11,4.47)
  first(foot,17,2,-20,-2,'沿索灯的悬链线回看侦探社，铜牌从细雾间露出')
  ports.relay=port(wick,19,-9);ports.detective=port(office,-19,7)
}
// 八桥。木桥铺面上独立摊棚，两列交错。鉴定台与旅馆后码头各占一角。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port}=precinct('span8_market',8,92,12,8,[0,1.2,-2.4])
  const deck=t('awning','bridge_deck',0,[[-15,-4.6],[15,-4.6],[15,4.6],[-15,4.6]],{},'wood')
  const stamps=t('letters','yard',0,[[-24,-6],[-15,-6],[-15,5],[-21,6],[-25,3]],{3:5,4:5},'weatheredStone')
  const lodge=t('lodging','terrace',0,[[15,-7],[21,-7],[26,-2],[26,6],[15,6]],{1:6,2:5})
  const scale=t('relic','platform',1.2,[[-6,-12],[4,-11],[5,-6.7],[-6,-6.7]],{0:7,1:6,3:5},cobble)
  const bar=t('cask','boardwalk',-2.4,[[9,8.85],[12,8.85],[14,10.25],[21,10.25],[20,15],[9,14]],{3:'r',4:'r'},'wood')
  link('weigh','fan',e(deck,-2,-4.6),e(scale,-2,-6.7),2.9,[],.12)
  link('wharf','quaystep',e(lodge,18,6),e(bar,18,10.25),2.2)
  link('delivery','straight',e(deck,10,4.6),e(bar,10,8.85),1.66)
  const inn=h(lodge,'fogmoor_inn',22,0,-90,10.2,6.3,3,'mansard','VelvetDoor')
  h(stamps,'post_office',-21,-1,90,7.2,5.6,2,'hip','GasLamp')
  h(scale,'relic_appraisal',-.8,-10,0,7,5,2,'dome')
  h(bar,'+cider',14.2,13.35,180,5,3,2,'shed','arch.rowhouseNarrow.s2.w5')
  h(lodge,'+room',18.57,-6.05,0,5.27,4.82,2,'gable','arch.overhangHouse.jettied.w6')
  h(stamps,'+mailRoom',-18.38,4.89,180,5.32,4.69,2,'mansard','arch.rowhouseNarrow.s2.w5')
  span(inn,8,deck)
  for(const u of [-13,-6,3,12])f(deck,u,4.19)
  f(stamps,-17,-4.6);f(stamps,-20.39,4.05);f(lodge,20,-5);f(bar,19.8,12)
  first(stamps,-18,2,18,-2,'两列帆篷夹住灯影，秤台之外可见旅馆折向水面')
  ports.mail=port(stamps,-18,-6);ports.inn=port(bar,10,14+1/11)
}
// 九桥。第五孔的内缘下通粥棚，在桥下可沿柱脚抄近路。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,span,port}=precinct('span9_oldspan',-6,134,0,-20,[0,1.5,-3])
  const deck=t('moss','bridge_deck',0,[[-15,-3],[15,-3],[15,3],[-15,3]],{0:'r',2:'r'},'weatheredStone')
  const oil=t('tallow','terrace',0,[[-22,-6],[-15,-6],[-15,6],[-23,6],[-25,-2]],{3:5,4:5})
  const nave=t('narthex','plaza',1.5,[[17.7,-5],[23,-8],[26,-3],[26,4],[17.7,5]],{0:5,1:4,2:5},lane)
  const soup=t('gruel','quay',-3,[[-19,12.4],[-4,12.4],[-5,17],[-17,18]],{2:6,3:4})
  const crypt=t('pier','landing',-3,[[-11,-9],[-4,-10],[-4,-6],[-11,-6]],{0:5,1:4})
  link('vestry','fan',e(deck,15,-.5),e(nave,17.7,-.5),3.5,[],-.27)
  link('charity','straight',e(oil,-17,6),e(soup,-17,12.4),2.1)
  link('drip','tunnel',e(soup,-6,12.4),e(crypt,-6,-6),2.45,[deck])
  const church=h(nave,'cold_parish',22.2,-1,-90,7.8,6.1,3,'gable','SlateBay')
  h(oil,'oldspan_chandler',-21,-.8,90,6.8,5,2,'hip','GasLamp')
  h(soup,'bridge_soup_stall',-12,15.5,180,5.1,3.6,1,'shed')
  h(oil,'+vicar',-18,-5.77,0,4.35,5,2,'mansard','arch.rowhouseNarrow.s2.w4')
  h(soup,'+kitchen',-17.11,16.5,179,4.17,3.08,1,'shed','arch.backyardWorkshop.shedYard.s8')
  h(deck,'+beadle',-11.51,-3.23,0,6.24,3.32,2,'mansard','arch.rowhouseNarrow.s2.w6')
  h(deck,'+votive',-1.38,3.13,180,5.45,3.68,2,'gable','arch.rowhouseNarrow.s2.w5')
  h(deck,'+vesper',5.31,-3.31,0,5.88,4.04,3,'hip','arch.rowhouseNarrow.s3.w6')
  span(church,9,deck)
  for(const u of [-13,-6,2,9])f(deck,u,u<0?-2.68:2.68)
  f(deck,-9.8,2.53)
  f(oil,-16,4);f(nave,20,-4.7);f(crypt,-4.4,-8)
  first(deck,-10,1,22,-3,'沿五孔旧石券走向白日教堂，石隙能望见桥墩粥棚')
  ports.parish=port(nave,20,-5-2.3*3/5.3);ports.soup=port(oil,-23,6)
}

// 拱腹下层。东西横券斜交地下走私巷，南北两端的外梯让夹层形成回环。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,port}=precinct('arches_market',-50,146,-12,0,[0,2.4,-1.2,3.6])
  const shop=t('auction','street',0,[[6,-6],[15,-7],[18,-3],[18,5],[13,7],[6,5]],{0:5,1:4},cobble)
  const grating=t('grate','lane',0,[[-17,-5],[-7,-5],[-7,4],[-12,7],[-17,4]],{0:4,2:4},'granite')
  const pawn=t('pawn','terrace',2.4,[[-13,-14],[-5,-14],[-2,-9.2],[-13,-9.2]],{0:6,1:5,3:5})
  const attic=t('corbel','bridge_deck',3.6,[[-5,-6.9],[1,-6.9],[1,8],[-5,8]],{1:'r',3:'r'},'darkWood')
  const quay=t('slip','quay',-1.2,[[6,7.1],[16,73/7],[15,15],[3,13]],{1:'r',2:4})
  link('bids','tunnel',e(grating,-7,1),e(shop,6,-2),3.6,[attic])
  link('pawn','straight',e(grating,-10,-5),e(pawn,-10,-9.2),1.95)
  link('key','fan',e(pawn,-3.7,-9.2),e(attic,-3.7,-6.9),2)
  link('drain','quaystep',e(shop,7,5+2/7),e(quay,7,7.1+(73/7-7.1)/10),2)
  h(shop,'arch_market',11,-4,0,8.4,5.2,2,'hip','GasLamp')
  h(pawn,'pawn_vault_arch',-9,-12.5,0,6.8,4.3,2,'shed')
  h(attic,'p.arch_garret',-1.75,4,180,5,4.3,2,'mansard','BookFront')
  h(grating,'+ledger',-14,3,180,4,3.1,2,'gable','arch.rowhouseNarrow.s2.w4')
  h(shop,'+curiosity',17.05,-1.61,-90,4.38,3.5,3,'hip','arch.rowhouseNarrow.s3.w4')
  h(quay,'+pawnSteps',12.87,13.81,191,4.8,3.92,2,'shed','arch.overhangHouse.bridgeHouse.w6')
  h(shop,'+broker',12.51,5.3,180,5.87,3.66,2,'gable','arch.rowhouseNarrow.s2.w6')
  f(shop,16.92,1.24);f(shop,10.98,4.67);f(grating,-15,-4);f(attic,.65,-3.4);f(quay,11.45,13.86)
  first(shop,8.75,1.05,7.95,-6,'沿书摊望向拱口和拍卖厅，九桥悬梯从东侧下到摊后')
  ports.vault=port(shop,18,2);ports.mask=port(grating,-17,0);ports.drain=port(quay,7,13+2/3)
}
// 绒幕前厅凿在岩体内，低处圆厅与上层包厢各有自己的入场方向。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,port}=precinct('red_velvet_under',-96,154,-12,0,[0,-3,3])
  const mask=t('mask','plaza',0,[[7,-9],[16,-7],[20,0],[15,7],[7,7]],{0:5,1:5,2:4})
  const boxes=t('boxes','mezzanine',3,[[.6,-11],[.6,-1],[3,-1],[3,4.5],[.6,4.5],[.6,10],[-5,10],[-5,-11]],{1:'r',2:'r',3:'r',4:'r',6:'r'},lane)
  const hall=t('rotunda','pit',-3,[[.6,-4],[.6,4],[-2,8],[-7,10],[-12,8],[-15,4],[-15,-4],[-12,-8],[-7,-10],[-2,-8]],{2:4,5:5,8:4},cobble,2.64)
  const hush=t('hush','landing',-3,[[-6,14],[2,14],[3,18],[-6,19]],{1:5,2:4})
  link('dress','arc',e(mask,7,2),e(hall,.6,2),3.5,[boxes],-.88)
  link('box','dogleg',e(mask,7,-5),e(boxes,.6,-5),2.1,[],-.8)
  link('wings','tunnel',e(hall,-7,10),e(hush,-3,14),2.4)
  h(mask,'mask_costume_shop',12,4.6,180,7.8,4,2,'mansard','VelvetDoor')
  h(boxes,'velvet_wine_bar',-2,6,180,5.1,3.5,1,'hip','VelvetDoor')
  h(hall,'red_velvet_theater',-12,0,90,10.8,6.3,3,'dome','VelvetDoor')
  h(mask,'+operaHouse',13.01,-4.72,8,7.85,5.71,4,'mansard','arch.cornerBuilding.round.s9')
  h(hush,'+stageDoor',1.8,16,-90,3.92,4.41,2,'hip','arch.rowhouseNarrow.s2.w4')
  f(mask,16,-4);f(mask,17.79,1.81);f(hall,-6,8.85);f(hall,-7,-9);f(boxes,-4.5,-8);f(boxes,.25,2);f(hush,1,16)
  first(mask,15,1,-12,-1,'穿过面具陈列廊，弧梯与包厢在红幕上方会合')
  ports.stage=port(mask,20,0);ports.velvet=port(hush,-2,19-4/9)
}
// 河阶。渡船走低层石趸，总阀带动的跨河检修栈桥从渡口上空穿过。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,port,gate}=precinct('riverside_low',-40,196,-24,0,[0,-2,2.4])
  const bank=t('lock','quay',0,[[5,-11],[14,-11],[18,-6],[18,6],[13,10],[5,6]],{1:4,3:3},cobble)
  const boat=t('boats','boardwalk',-2,[[-8,-5],[1.3,-5],[1.3,5],[-5,7],[-10,4]],{0:'r',2:'r'},'darkWood',2.05)
  const ferry=t('fare','quay',-2,[[-21,-2],[-15,-3],[-15,6],[-22,5]],{0:3,2:3})
  // 总阀台向西挑出一间宽。市场下来的石阶落在北口，西口转检修桥，南口下码头。
  const valve=t('brass','terrace',2.4,[[1,-19],[2,-19],[5.6,-19],[15,-18],[14,-15.2],[1,-15.2]],{0:5,2:5,3:5},lane)
  const gantry=t('gantry','catwalk',2.4,[[-14,-10],[-11,-10],[-11,10],[-14,10]],{1:'r',3:'r'},'iron')
  link('boarding','quaystep',e(bank,5,-2),e(boat,1.3,-2),3)
  link('jetty','bridge',e(boat,-9,-.5),e(ferry,-15,-.5),2.45,[gantry])
  link('relief','straight',e(bank,9,-11),e(valve,9,-15.2),2.1)
  link('pipe','bridge',e(valve,1,-17),e(gantry,-12.5,-10),1.8)
  h(boat,'river_steps',-1.5,3.8,180,3,2.3,1,'shed')
  h(valve,'gaslamp_mains',10,-17.9,0,8,4.6,2,'sawtooth','GasLamp')
  h(bank,'ferryman_boathouse',13,0,-90,8.8,5.2,2,'gable')
  h(bank,'+buoy',8.95,5.63,173,5.55,4.1,2,'shed','arch.overhangHouse.bridgeHouse.w6')
  h(bank,'+lathe',14,-8.46,-18,5.57,4.4,1,'shed','arch.backyardWorkshop.courtWallL.s8')
  h(boat,'+weighHouse',-6.63,3.02,180,4.78,4.2,2,'gable','arch.rowhouseNarrow.s2.w5')
  h(bank,'+cordage',6.96,-5.86,0,3.75,4.1,2,'hip','arch.rowhouseNarrow.s2.w4')
  f(bank,12.63,-5.24);f(ferry,-19,-1)
  f(bank,5.42,.05);f(boat,-3.23,2.63);f(valve,7.08,-15.83)
  f(gantry,-13.65,-6.7);f(gantry,-11.5,7.82,90,'street.tradeSet.ropeCoil','detail')
  gate(3,boat,-4,.4,-90)
  first(bank,8.65,1.74,-10,-3,'从总阀管道下望渡船木趸，黑水倒映检修廊的煤气灯')
  ports.river=port(valve,3.8,-19);ports.ferry=port(ferry,-21.5,1.5)
}
// 西界。拱肋里有据点门，门外亮暗分界线和通向永夜的世界门同在 x = -104。
{
  const {terrace:t,house:h,link,end:e,frame:f,first,port,gate}=precinct('tenth_arch',-90,206,-24,0,[0,1.8,-1.5,-2])
  const bone=t('breath','lane',0,[[-18,-2],[-10,-4],[-5,-3],[2,-6],[10,-4],[15,0],[13,5],[5,5],[-5,3],[-12,5],[-18,3]],{0:3,4:4,7:3},'slate')
  const watch=t('flood','platform',1.8,[[-1,-12],[8,-14],[9,-8],[2,-9]],{0:5,1:4,3:'r'},cobble)
  const bunker=t('ember','quay',-1.5,[[4,7.75],[13,7.75],[14,12],[7,14]],{1:3,2:4})
  // 两端渡船都靠在 −26m 水趸。骨拱东口走下十二级，泊位与石巷分层。
  const berth=t('berth','boardwalk',-2,[[18.3,-1.9],[21.7,-1.9],[22.2,1.8],[21.2,3.5],[18.3,3.5]],{1:'r',2:'r',3:'r'},'boardwalk')
  link('mooring','quaystep',e(bone,14.6,1),e(berth,18.3,1),2.16)
  link('dike','straight',e(bone,4,-5.5),e(watch,4,-9+2/7),2)
  link('flares','arc',e(bone,8,5),e(bunker,8,7.75),2.1,[],.25)
  link('sluice','ramp',e(bone,-11,5-2/7),e(bunker,5.5,10.875),1.95)
  h(bone,'tenth_arch_maw',-9,-3,0,6.2,5.3,2,'dome','SlateBay')
  h(watch,'arch_watch_shack',4.5,-11,11,5,3.5,2,'hip','GasLamp')
  h(bunker,'deep_oil_shelter',10,11,194,5.7,4.8,1,'gable')
  h(bone,'+floodStore',.36,-4.02,20,4.31,3.62,1,'hip','arch.overhangHouse.cantileverCliff.w6')
  h(bone,'+gaugeHouse',1.92,3.49,180,5.28,3.29,2,'hip','arch.rowhouseNarrow.s2.w5')
  h(bone,'+oilLab',8.96,-3.94,0,5.44,3.74,2,'shed','arch.rowhouseNarrow.s2.w5')
  f(bone,-12,4.05);f(bone,-2,3.02);f(bone,2.34,-4.67);f(bone,12,4);f(bone,8.3,-3.63);f(bunker,12,9)
  f(berth,20.82,2.86)
  gate(1,bone,-14,.4,-90)
  first(bone,10,2,-14,-1,'水尺尽头骨拱在呼吸，最后一盏文明灯只照到门槛')
  ports.ribs=port(watch,.5,-10.5);ports.maw=port(berth,20,-1.9)
}

// 跨区道路以世界坐标连接原 16 对邻居。峡底有唯一一段水平水运，承接低街的河阶。
function road(a:string,b:string,kind:ConnectionKind,width:number,shaft?:XY){
  const from=ports[a]!, to=ports[b]!, first=from.at,last=to.at
  const key=(e:End)=>e.surface.split('.')[2]
  const c:Connection={id:'blackwell.road.'+key(from)+'~'+key(to),kind,from,to,width,
    clearance:2.35,centerline:[first,last]}
  if(kind==='lift'){
    const [x,z]=shaft??[(first.x+last.x)/2,(first.z+last.z)/2]
    c.centerline=[first,{x,y:first.y,z},{x,y:last.y,z},last]
    c.machine={kind:'cage',stops:[first.y,last.y]}
  }else if(kind==='ferry'){
    c.machine={kind:'ferry',stops:[first.y,last.y]}
    c.centerline=[first,{x:-67.75,z:200.35,y:-26},last]
  }else if(kind==='switchback'){
    // 老九桥西墩贴着黑市，上下口仅隔六米。向下游伸出两段平行悬梯。
    const midA={...first,y:-6,z:162},midB={...last,y:-6,z:162}
    const down={...c,to:{...to,at:midA}},back={...c,from:{...from,at:midB}}
    stairs(down);stairs(back)
    c.centerline=[...down.centerline,...back.centerline]
    c.steps={...down.steps!,anchors:c.centerline}
    c.landings=[...down.landings!,{at:midA,size:{x:2,z:2}},{at:midB,size:{x:2,z:2}},...back.landings!]
  }else if(kind==='dogleg'||kind==='arc')stairs(c,kind==='arc'?1.32:-1.08)
  city.roads.push(c)
}
road('bell','judge','bridge',3.2)
road('appeal','manor','arc',2.7)
road('coat','veil','lift',2.7)
road('ward','tower','dogleg',2.35)
road('notary','wax','arc',2.4)
road('train','pass','tunnel',3.9)
// 书街先直出 12 m 到井口，下降 12 m，再斜接解剖院西岸。
road('books','lab','lift',2.8,[ports.books!.at.x,-23])
road('cabinet','arcade','bridge',2.55)
road('coroner','relay','dogleg',2.2)
road('detective','mail','arc',2.7)
road('inn','parish','lift',2.52)
road('soup','vault','switchback',2.1)
road('mask','stage','tunnel',3.6)
road('drain','river','dogleg',2.1)
road('velvet','ribs','arc',2.5)
road('ferry','maw','ferry',2.2)

city.overview=cityOverview(city)
export default city
