import {area,boundaryDistance,closestOnSegment,lerp2,onSurface,planar,pointInRing} from '../space3d/polygon.ts'
import type {DistrictFraming,DistrictLayout,Lot,Ring,Surface,V2,V3} from '../space3d/types.ts'
import {streetChoice,stream,type StreetPrint} from './dedupe.ts'

type DressingInput={
  layout:DistrictLayout
  form:string
  culture:string
  scale:string
  free(p:V3,r:number):boolean
  occupy(p:V3,r:number):void
  roll(limit:number):number
}

// 同一行业有不同工序。大件决定作坊用途，小件与第二工位顺着工序落在街肩。
const trades:Record<string,string[]>={
  L01:['harness','wheel','wagon','sacks','press','scale','saw','hitch'],
  L02:['wheel','sacks','mill','winnow','scale','ferry','grain','wagon'],
  L03:['nets','hull','fish','salt','smoke','oars','hoist','ferry'],
  L04:['tea','sieve','press','rake','tools','lanterns','bamboo','orchard'],
  L05:['anvil','quench','bellows','cast','rollers','tongs','kiln','ingots'],
  L06:['bind','paper','print','books','scroll','ink','reading','type'],
  L07:['hitch','cable','hoist','wheel','wagon','harness','saw','winch'],
  L08:['oars','ferry','nets','hull','paper','fish','reeds','cable'],
  L09:['herbs','press','orchard','tea','greens','mortar','seedlings','potions'],
  L10:['reeds','nets','ferry','winch','oars','hull','cable','fish'],
  L11:['thaw','boots','snow','sled','kiln','smoke','saw','stove'],
  L12:['anchor','cable','winch','hoist','hull','oars','salt','ferry'],
  L13:['chute','hopper','drill','winch','quarry','sample','hoist','ore'],
  L14:['grain','mill','winnow','sieve','rake','sacks','bamboo','flail'],
  L15:['sample','ore','scale','quarry','hopper','drill','ingots','chute'],
  L16:['slide','wagon','sacks','ferry','hoist','scale','winch','hitch']
}
export function streetProgram(seed:string,form:string,recent:StreetPrint[],wet:boolean){
  const shapes=wet?['cove','fork','slot','stoop','kink','rake','porch','court']:
    ['kink','stoop','porch','slot','fold','court','rake','fork']
  const fronts=['loft','gable','clerestory','tower','bay','parapet','hip','vault','shed','balcony']
  return streetChoice(seed,form,recent,shapes,trades[form]!,fronts)
}

export type StreetBay={at:V3;yaw:number;w:number;d:number;surface:string}
type Hand={at:V3;role:number;flip:number;pose:string}
type Forecourt=StreetBay & {owner:string;style:string;dir:number}
type WorkStreet={a:V3;b:V3;width:number}
export type Junction=StreetPrint & {
  owner:string;side:number;dye:number;phase:number
  rim:StreetBay[];hands:Hand[];court:StreetBay;fore:Forecourt[];lane:WorkStreet
}

// 四套模型清单的本地子集。尺寸按 X/Y/Z 米向上取整到毫米，免在规则端加载渲染清单。
// 坐标计算用包围盒底心。span-start 在提交时退到 -X 端，船体原点在水线上。
function model(asset:string,w:number,h:number,d:number,anchor:'wall-back-center'|'ground-center'|'span-start'|'waterline-center'='ground-center'){
  return {asset,w,h,d,anchor}
}
type Model=ReturnType<typeof model>
const street=(id:string,w:number,h:number,d:number)=>model('street.'+id,w,h,d)
const trade=(id:string,w:number,h:number,d:number)=>street('tradeSet.'+id,w,h,d)
const rail=(id:string,h:number,d:number)=>model('street.fenceRail.'+id+'.l2',2,h,d,'span-start')
const chair=model('interior.chair.t2',.6,1.1,.6)
const trolley=model('interior.trolley',.9,1.13,.584)
const wash=model('interior.washstand',1.19,1.225,.706)
const forge=model('interior.workCluster.anvilForge',2.293,1.212,1.178)
const mortar=model('interior.workCluster.mortarBench',2.358,1.653,1.214)
const glass=model('interior.workCluster.glassBench',2.358,1.458,1.214)
const paper=model('interior.workCluster.paperBench',2.358,1.513,1.224)
const wall=model('arch.terraceEdge.lowWall.l2',2,1.05,.4,'span-start')
const flowers=model('nature.flowers.3',.749,.919,.728)
const herbs=model('nature.flowers.2',.697,.655,.594)
const reeds=model('nature.reeds',1.486,1.65,1.208)
const fern=model('nature.shrub.fern',1.5,1,1.5)
const bed=model('nature.shrub.flowerBed',1.5,.74,1.5)
const bench=street('bench',2.08,1.032,.756)
const boxes=street('crates.t2',1.8,1.5,1.4)
const kegs=street('barrelStack.t2',1.6,1.7,.9)
const planter=street('flowerBox',1.606,.846,.552)
const stone=street('stoneLantern',.908,2.104,.908)
const miner=street('streetLight.minerLamp',.58,2.89,.54)
const lamp=street('streetLight.post',.6,3.567,.6)
const pole=street('streetLight.lanternPole',.428,3.556,.6)
const gas=street('streetLight.gasLamp',.58,3.567,.58)
const marker=street('streetLight.boundaryPost',.6,1.85,.6)
const grate=street('drainage.heatGrate',1,.248,1)
const drain=street('drainage.rainWell',.978,.396,1)
const pump=model('interior.kitchenCluster.sinkPump',3,1.867,1.121,'wall-back-center')
const rack=model('interior.storageCluster.barrelRack',2.939,1.778,.897,'wall-back-center')
const rope=street('rope',1.17,.173,.966)
const buoy=street('mooring.buoy',.748,.991,.748)
const bitts=street('quayBitts',1.84,1.19,.92)
const ring=street('mooring.ring',.966,1,.966)
const mooring=street('mooring.bollard',.913,.95,.942)
const skiff=model('street.rowboat',3.956,.887,1.462,'waterline-center')
const cutter=model('street.fishingBoat',6.879,4.573,2.64,'waterline-center')

// 每对主件与配件有明确关系。seat 留顾客间距，front 在矮墙或栏杆的街心一侧，
// side 靠摊角留出正面，berth 把船放在岸线外。配件可随空位换边。
type Join='side'|'front'|'seat'|'berth'
function pair(main:Model,companion:Model,join:Join='side'){return {main,companion,join}}
type Pair=ReturnType<typeof pair>
const scenes={
  catch:[pair(trade('fishLine',2.88,2.17,1.347),buoy),pair(trade('fishLine.m',2.88,2.17,1.416),wash)],
  cargo:[pair(trade('unloading',2.826,2.2,1.806),trolley),pair(trade('unloading.m',2.9,2.065,1.938),rope)],
  drying:[pair(trade('drying',2.94,2.145,1.6),wash),pair(trade('drying.m',2.94,2.145,1.485),trolley)],
  repair:[pair(trade('cartRepair',2.85,2.13,1.61),trolley),pair(trade('cartRepair.m',2.889,2.131,1.835),marker)],
  slag:[pair(trade('slagPile',2.603,1.929,1.816),grate),pair(trade('slagPile.m',2.87,2.17,1.919),miner)],
  market:[pair(trade('stallCanopy',3,2.19,1.96),chair,'seat'),pair(trade('stallCanopy.m',3,2.19,1.96),bench,'seat')],
  rigging:[pair(trade('ropeCoil',2.607,1.172,1.895),ring),pair(trade('ropeCoil.m',2.94,1.86,1.767),buoy)],
  timber:[pair(trade('cornerClutter',2.287,2.08,1.579),trolley),pair(trade('cornerClutter.m',2.7,2.08,1.557),rope)],
  grain:[pair(trade('grainScale',2.767,2.17,1.621),kegs),pair(trade('grainScale.m',2.82,2.17,1.185),trolley)],
  mine:[pair(trade('oreCart',3,1.784,1.602),miner),pair(trade('oreCart.m',3,2.2,1.275),boxes)],
  lights:[pair(trade('lanternRack',2.89,2.19,1.284),stone),pair(trade('lanternRack.m',2.89,2.19,1.155),chair,'seat')],
  books:[pair(trade('bookStall',2.69,2.2,1.665),chair,'seat'),pair(trade('bookStall.m',2.86,2.2,1.96),gas)],
  cart:[pair(street('cart',3.215,1.845,1.697),boxes),pair(street('coveredWagon',4.735,2.572,2),kegs)],
  water:[pair(street('drawWell',3.1,3.72,2.41),wash),pair(pump,drain)],
  smith:[pair(street('signSmith',2.11,3.22,.441),forge,'front'),pair(forge,grate)],
  fishmonger:[pair(street('signFish',2.11,3.22,.37),kegs,'front'),pair(street('anchor',1.622,1.742,.225),rope,'front')],
  apothecary:[pair(street('signHerb',2.11,3.22,.492),planter,'front'),pair(mortar,herbs)],
  kiln:[pair(glass,chair,'seat'),pair(street('boiler.t2',2,3,2),wash)],
  print:[pair(paper,chair,'seat'),pair(paper,trolley)],
  notice:[pair(street('noticeBoard',2.326,2.392,.678),lamp),pair(street('guildBoard',3.2,3.14,1.13),gas)],
  wharf:[pair(bitts,rope),pair(mooring,buoy),pair(ring,rope)],
  berth:[pair(mooring,skiff,'berth'),pair(bitts,cutter,'berth')],
  bank:[pair(rail('ropeRail',1.05,.198),reeds,'front'),pair(rail('woodFence',1.05,.198),fern,'front')],
  garden:[pair(wall,bed,'front'),pair(rail('bambooFence',1.002,.188),planter,'front')],
  overlook:[pair(rail('ironRail',1.049,.178),bench,'front'),pair(rail('stoneBalustrade',1.05,.198),planter,'front')],
  foundry:[pair(rail('pipeRail',1.002,.178),grate,'front'),pair(street('oreCart',2.694,2.08,2.02),marker)],
  snow:[pair(street('snowLantern',1.98,2.91,1.98),bench),pair(miner,grate)],
  rest:[pair(bench,planter),pair(bench,marker)],
  tea:[pair(street('marketStall.t2',3.5,2.6,2.2),bench,'seat'),pair(bench,pole)],
  supply:[pair(boxes,trolley),pair(kegs,rope)],
  // 小组也有两个独立的可读轮廓，供门侧窄墙、急弯和台地转角使用。
  stoop:[pair(planter,stone),pair(chair,planter)],
  spring:[pair(wash,drain),pair(pump,herbs)],
  border:[pair(stone,herbs),pair(planter,flowers)],
  porter:[pair(trolley,chair),pair(trolley,marker)],
  stores:[pair(kegs,rope),pair(boxes,grate),pair(rack,grate)],
  vent:[pair(grate,miner),pair(grate,drain)],
  landing:[pair(buoy,ring),pair(mooring,rope)],
  reading:[pair(chair,gas),pair(chair,flowers)],
  path:[pair(marker,flowers),pair(pole,herbs)]
} satisfies Record<string,Pair[]>
type Scene=keyof typeof scenes

// 前三项是入口可读的本地行当，后列为同一生产链的副业、沿街设施和休息处。
const districtTrades:Record<string,Scene[]>={
  L01:['cart','repair','timber','overlook','notice','supply','porter','rest'],             // 山脊驿路
  L02:['drying','grain','cargo','bank','water','cart','wharf','spring'],                 // 两岸转粮
  L03:['catch','rigging','fishmonger','wharf','cargo','market','landing','supply'],       // 三角洲鱼市
  L04:['market','tea','lights','garden','books','drying','stoop','print'],               // 扇坡灯市
  L05:['slag','kiln','foundry','mine','smith','repair','vent','spring'],                 // 火口窑场
  L06:['books','print','overlook','lights','notice','tea','reading','rest'],             // 崖廊书街
  L07:['repair','cargo','cart','overlook','notice','smith','porter','supply'],           // 峡桥换车
  L08:['drying','catch','bank','wharf','tea','garden','landing','border'],               // 湖滨晒场
  L09:['apothecary','timber','garden','water','drying','bank','border','stoop'],         // 林间药圃
  L10:['rigging','bank','catch','wharf','apothecary','drying','landing','spring'],       // 沼堤编网
  L11:['snow','kiln','repair','cart','timber','notice','vent','rest'],                   // 山口暖驿
  L12:['cargo','fishmonger','rigging','wharf','catch','notice','landing','supply'],      // 海岬船行
  L13:['mine','smith','slag','foundry','cargo','timber','vent','stores'],                // 坑底锻场
  L14:['grain','garden','water','drying','tea','apothecary','stoop','border'],           // 梯田量谷
  L15:['mine','notice','smith','foundry','overlook','stores','cargo','supply'],          // 方山公秤
  L16:['cart','grain','market','cargo','water','repair','supply','rest']                  // 谷口商队
}
const cultures:Record<string,Scene[]>={
  alden:['grain','market','garden','spring'],ashport:['cargo','supply','repair','porter'],
  velk:['kiln','repair','snow','vent'],kalmor:['smith','kiln','foundry','vent'],
  sylvane:['apothecary','garden','timber','border'],blackwell:['books','print','notice','reading'],
  mornhall:['mine','smith','timber','porter'],yoimi:['lights','tea','print','stoop']
}
const monuments:Record<string,Model>={
  alden:street('civicMonument.sundialDais',4,3.49,4),
  ashport:street('civicMonument.clockPillar',4,3.987,4),
  velk:street('civicMonument.wellHouse',4,3.759,3.532),
  kalmor:street('civicMonument.obelisk.m',4,3.422,3.28),
  sylvane:street('civicMonument.wellHouse.m',4,3.946,3.752),
  blackwell:street('civicMonument.scaleStatue',4,3.985,4),
  mornhall:street('civicMonument.obelisk',4,3.913,3.28),
  yoimi:street('civicMonument.fountainTiered.m',4,3.816,4)
}

// +Z 是朝向街心的正面，+X 顺着街沿。沿长边分段用圆盘完整覆盖矩形，
// 长凳、招牌与栏杆不必为一个巨大的外接圆让路。
function offset(p:V3,yaw:number,x:number,z:number):V3{
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return {x:p.x+c*x+s*z,y:p.y,z:p.z-s*x+c*z}
}
type Disc={p:V3;r:number}
function footprint(m:Model,p:V3,yaw:number){
  // 大件纵深也分格，否则 4m 方座的单个外接圆需要离岸 2.83m。
  const nx=Math.min(6,Math.ceil(m.w/Math.min(1.55,m.d))),nz=Math.ceil(m.d/1.55)
  const dx=m.w/nx,dz=m.d/nz,r=Math.hypot(dx,dz)/2+.025
  const discs:Disc[]=[]
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    discs.push({p:offset(p,yaw,(i-(nx-1)/2)*dx,(j-(nz-1)/2)*dz),r})
  }
  return discs
}

// 独立于路网和日程。作坊内至少有一位师傅和一位搭手，宽街可在拐角再接一两人。
// 近沿优先使用新挑出的驳岸，其余沿实际街边逐段试落脚，全部沿用门前及坡口扫宽。
export function workPlaces(input:Pick<DressingInput,'layout'|'free'|'occupy'>,program:StreetPrint,
                           seed:string,lot:Lot,street:Surface,lane:WorkStreet,apron?:StreetBay):Junction{
  const {layout:l,free,occupy}=input,view=l.views[0]!,pick=stream(seed,'crew')
  const c=Math.cos(view.angle),s=Math.sin(view.angle)
  const project=(p:V3)=>{
    const x=p.x-view.at.x,z=p.z-view.at.z
    return {x:c*x-s*z,z:s*x+c*z}
  }
  const [a,b]=lot.footprint.slice(lot.facade.edge)
  const at={...lerp2(a!,b!,.5),y:lot.base.y},yaw=lot.yaw,w=planar(a!,b!)
  const court={at,yaw,w,d:planar(a!,lot.footprint[1]!),surface:street.id}
  const left=project(at).x<0?-1:1,side=Math.cos(yaw-view.angle)<0?-left:left
  const rim:StreetBay[]=[],hands:Hand[]=[],fore:Forecourt[]=[]
  const j={...program,owner:lot.owner,phase:pick(65536),dye:pick(8),side,rim,court,hands,fore,lane}
  const master=/^(wheel|hull|anvil|quarry|boots|drill|tools|sled|anchor|bind|type)$/.test(j.job)?'hammer':
    /^(ferry|hoist|cable|winch|bellows|mill|press|nets|harness|lanterns|print|hopper)$/.test(j.job)?'pull':
    /^(ink|reading|paper|books|sample|scale|scroll)$/.test(j.job)?'read':
    /^(sieve|winnow|seedlings|herbs|greens|tea|salt)$/.test(j.job)?'sieve':
    /^(potions|mortar|orchard)$/.test(j.job)?'pour':
    /^(snow|rake|thaw|flail|reeds|tongs|quench|cast|rollers|grain|smoke|kiln|stove)$/.test(j.job)?'rake':'sort'
  const assistant=j.form==='L05'?'tongs':j.form==='L11'?'shovel':j.form==='L15'||j.form==='L13'?'pick':
    j.form==='L09'?'sprig':j.form==='L14'?'rake':j.form==='L04'?'sieve':
    /^(nets|hull|oars|cable|hitch|ferry|winch|boat|slide|hoist|anchor)$/.test(j.job)?'coil':
    /^(bind|type|scroll|books|print|paper|reading|ink|sample)$/.test(j.job)?'quill':'carry'
  const runner=j.form==='L06'?'read':j.form==='L09'?'pour':j.form==='L14'?'sieve':
    j.form==='L11'?'carry':j.form==='L05'?'hammer':j.form==='L13'?'pick':
    j.form==='L15'?'quill':j.form==='L10'?'pull':j.form==='L08'?(j.job==='ferry'?'pull':'sieve'):j.form==='L12'?'hammer':'carry'
  const faces=(p:V3,target:V3)=>project(p).x<project(target).x?1:-1
  // 送货与补网的帮手向外接活，读样、装订和控炉则守在台侧。
  const relay=/^(ferry|nets|oars|hoist|chute|cable)$/.test(j.job)
  for(const dir of [1,-1]){
    const x=side*dir*Math.min(w*.31,dir===1?1.26:1.43)
    const stance=dir===1?.44:relay?1.74+(j.phase%3)*.19:.85+(j.phase%5)*.112
    // 顺着案沿让半步，给两人各留一段操作空间。紧巷才退进门槛，不能站上相邻的坡道。
    let p=offset(at,yaw,x,dir===1?-.44:-.21),outside=false,best=Infinity
    for(const shift of [0,-.34,.33])for(const z of [stance,.47,-.25]){
      const dx=x+side*dir*shift
      if(Math.abs(dx)>w/2-.41)continue
      const pos=offset(at,yaw,dx,z)
      if(z>0&&(!free(pos,.39)||!l.surfaces.some(t=>t.elevation.kind==='flat'&&t.elevation.y===at.y&&
        onSurface(t,pos)&&boundaryDistance(pos,t.outline)>.41&&t.holes.every(h=>boundaryDistance(pos,h)>.41))))continue
      const across=project(pos).x
      const crowd=hands.reduce((d,h)=>Math.min(d,Math.abs(across-project(h.at).x)),Infinity)
      const score=Math.abs(shift)+Math.abs(stance-z)*.43+(z<0?1.31:0)+
        Math.max(0,1.06-Math.abs(across))*5+Math.max(0,1.75-crowd)*4
      if(score<best){best=score;p=pos;outside=z>0}
    }
    if(outside)occupy(p,.39)
    hands.push({at:p,role:hands.length,flip:faces(p,at),pose:dir===1?master:assistant})
  }
  // 铺前留搬运操作面。即使工人退进门槛，街景配对也不能在他和器具之间再塞灯杆、独椅。
  for(const x of [-1.46,0,1.46])occupy(offset(at,yaw,x,.83),1.13)

  // 镜头侧的临街房屋常会让视。沿没有门牌的原宅地向里退台，留出真实装卸进深，
  // 前脚沿用原基线，屋身压到后半进。坡上、坡下的邻排屋不在这里退台。
  const banks=l.lots.flatMap(o=>{
    if(o.door||o.service||o.footprint.length!==4||o.facade.edge!==2||o.base.y!==view.at.y)return []
    const [a,b]=o.footprint.slice(2),mid=lerp2(a!,b!,.5),at={...mid,y:o.base.y}
    const {x,z}=project(at),yaw=o.yaw,w=planar(a!,b!),d=planar(o.footprint[1]!,a!)
    if(z<-.36||z>8.6||Math.abs(x)>10.5||Math.cos(yaw-view.angle)>-.19||w<3.66||d<3.15||
      boundaryDistance(mid,street.outline)>1.68)return []
    const dir=(Math.cos(yaw-view.angle)*x<0?1:-1)
    const score=Math.abs(z-2.6)+Math.abs(Math.abs(x)-4.86)*.63-(x*left<0?2:0)
    return [{at,w,d,yaw,owner:o.owner,dir,score}]
  }).sort((a,b)=>a.score-b.score)
  const waterside=l.terrain?.basin!=null
  const terrace=waterside?['pontoon','wharf','bow','stiles']:['court','steps','garden','bay']
  for(const [i,bank] of banks.slice(0,3).entries()){
    const {at,dir,w,d,yaw,owner}=bank
    const depth=Math.min(d*.48,1.95+pick(14)*.1)
    const style=terrace[(j.phase+i)%terrace.length]!
    fore.push({at,dir,w,d:depth,yaw,owner,surface:street.id,style})
    // 外角工位处在宅地内，不把作业者放在临街通路上。
    if(hands.length>=3||depth<1.65)continue
    const pos=offset(at,yaw,dir*(w*.5-.73),-1.06),q=project(pos)
    if(Math.abs(q.x)>3.15&&Math.abs(q.x)<7.7&&q.z<5.48&&q.z>-.6){
      hands.push({at:pos,role:2,flip:faces(pos,at),pose:runner})
    }
  }
  const choices:{p:StreetBay;score:number;discs:Disc[]}[]=[]
  const consider=(bay:StreetBay,surface:Surface,bonus:number)=>{
    const {at,yaw,w,d}=bay,{x,z}=project(at)
    if(Math.abs(x)>8.7||Math.abs(x)<2.27||z>5.35||z< -5.8||Math.abs(at.y-view.at.y)>1.85)return
    if(hands.some(h=>planar(h.at,at)<w/2+1.15))return
    // 矩形角由八个小圆覆盖，允许弯角宅地紧贴货案。
    const discs:Disc[]=[]
    for(const i of [-3,-1,1,3])for(const t of [-1,1]){
      const p=offset(at,yaw,i*w/8,t*d/4),r=Math.hypot(w/8,d/4)+.04
      if(Math.abs(project(p).x)<1.44+r||!onSurface(surface,p)||boundaryDistance(p,surface.outline)<r||
        surface.holes.some(h=>boundaryDistance(p,h)<r)||!free(p,r))return
      discs.push({p,r})
    }
    // 过近会触发前景让视。把高书车、融雪槽、桨架优先落在明面上。
    const close=['L06','L11','L12'].includes(j.form)?Math.max(0,z-2.08)*4.72:0
    // 开阔桥头和矿场优先把现有工序搬到路肩。远侧已经有主作坊，不再并排两处。
    const transfer=['L01','L02','L03','L04','L07','L09','L10','L12','L13','L15','L16'].includes(j.form)
    const reach=transfer?Math.max(0,2.45-z)*1.68+Math.max(0,Math.abs(x)-4.32):0
    const score=bonus+w*2.3+d*1.45-Math.abs(Math.abs(x)-3.86)*2-Math.abs(z-1.88)*1.42-close-reach-
      Math.abs(at.y-view.at.y)*4-(x*left>0?3:0)
    choices.push({p:bay,score,discs})
  }
  if(apron)consider(apron,street,8)
  // 朝门的街沿并非唯一的作业面。顺行车带两侧试排短案或斜靠的车架，直路、转角、
  // 螺旋梯落台都按自己的实测街芯取向。四周保留原门道、转台和街芯的全部预留宽度。
  const angle=Math.atan2(lane.a.z-lane.b.z,lane.b.x-lane.a.x)
  const bias=['kink','rake','fold','stoop'].includes(j.shape)?.3:0
  for(const dir of [-1,1])for(let i=-7;i<=7;i++){
    if(Math.abs(i)<2)continue
    for(const z of [1.94,Math.min(3.12,lane.width*.5-.69)]){
      const pos=offset(view.at,angle,i*.82,dir*z)
      const yaw=angle+(dir>0?Math.PI:0)+dir*bias
      for(const [w,d] of [[3.04,1.22],[2.12,.97],[1.58,.82]] as const)
        consider({at:pos,yaw,w,d,surface:street.id},street,4)
    }
  }
  for(const slab of l.surfaces){
    if(slab.elevation.kind!=='flat'||Math.abs(slab.elevation.y-view.at.y)>1.85)continue
    const ring=slab.outline
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length]!,len=planar(a,b)
      if(len<1.8)continue
      const yaw=Math.atan2(a.z-b.z,b.x-a.x)
      for(let n=1;n<len;n+=1.1){
        const mid={...lerp2(a,b,n/len),y:slab.elevation.y}
        if(planar(view.at,mid)>12)continue
        for(const [w,d] of [[3.72,1.54],[2.77,1.32],[1.83,1.1],[1.42,.78]] as const){
          const at=offset(mid,yaw,0,d*.5+.26)
          consider({at,yaw,w,d,surface:slab.id},slab,slab===street?2:0)
        }
      }
    }
  }
  // 斜街的内弯和两条街面相交的地方常有一块宽肩。顺着真实投影找横案与纵向车位，
  // 无法容纳整台时才试窄架。与直街一样逐角查路、门、坡口与工人脚下。
  const tight=['L01','L07','L11'].includes(j.form)
  const broad=tight||['L02','L03','L04','L06','L08','L09','L10','L12','L13','L14','L15','L16'].includes(j.form)
  if(broad)for(const sign of [-1,1]){
    const stops=tight?[-1.46,-.53,.76,1.61,2.02,2.97]:[1.12,2.02,2.97,3.86]
    for(const x of [3.16,4.2,5.37])for(const z of stops){
      const at=offset(view.at,view.angle,x*sign,z)
      for(const rot of [bias+.11,1.24]){
        const yaw=view.angle-sign*rot
        for(const [w,d] of [[2.79,1.14],[1.91,.91],[1.38,.74]] as const)
          consider({at,yaw,w,d,surface:street.id},street,4.7)
        if(tight)consider({at,yaw,w:1.19,d:.66,surface:street.id},street,1)
      }
    }
  }
  // 弯道的两个转角常容不下横案。顺着斜肩试放同一套交接设备，仍检查完整占地。
  if(broad && !choices.some(({p})=>project(p.at).z>1.45 && Math.abs(project(p.at).x)<4.7)){
    for(const sign of [-1,1])for(const x of [2.72,3.66,4.68])for(const z of [1.47,2.58,3.43]){
      const at=offset(view.at,view.angle,sign*x,z)
      for(const turn of [.62,-.72,1.57]){
        const yaw=view.angle+sign*turn
        for(const [w,d] of [[2.66,1.07],[1.76,.84],[1.28,.72]] as const)
          consider({at,yaw,w,d,surface:street.id},street,4.5)
      }
    }
  }
  for(const {p,discs} of choices.sort((a,b)=>b.score-a.score)){
    if(rim.some(o=>planar(o.at,p.at)<4.4||project(o.at).x*project(p.at).x>0&&
      (!broad||Math.abs(project(o.at).z-project(p.at).z)<4.58)))continue
    if(hands.some(o=>planar(o.at,p.at)<p.w/2+1.1))continue
    discs.forEach(o=>occupy(o.p,o.r))
    rim.push(p)
    if(p.w>=2.56&&hands.length<4){
      const dir=Math.cos(p.yaw-view.angle)*project(p.at).x>0?-1:1
      const pos=offset(p.at,p.yaw,dir*(p.w*.5-.43),.08)
      hands.push({at:pos,role:hands.length,flip:faces(pos,p.at),pose:hands.length===2?runner:master})
    }
    if(rim.length>=2)break
  }
  // 候渡人的落脚由街道导航点选出。把渡口到接货台之间的操作面交给现有的
  // 居民选位规则，行人仍能穿行，候停时给上下船和推货的人让出一条通道。
  if(j.form==='L16'&&j.job==='ferry'){
    for(const run of [1.45,2.66,3.76]){
      const front=offset(view.at,view.angle,0,run)
      if(!onSurface(street,front)||boundaryDistance(front,street.outline)<.48||
        l.lots.some(o=>pointInRing(front,o.footprint)||boundaryDistance(front,o.footprint)<.46))break
      ;(lot.workface??=[]).push({at,front})
      occupy(front,.57)
    }
  }
  return j
}

type Site={
  p:V3;yaw:number;surface:Surface;inset:number;room:number
  across:number;up:number;visible:boolean;rank:number
}

// 对应街景 16:9、默认焦距，规则端不引入 Three。
export const streetDistance=5.4/Math.tan(23.1*Math.PI/360)
export function streetEye(at:V3,angle:number,pitch=0){
  const elevation=Math.PI/9+pitch,d=streetDistance*Math.cos(elevation)
  return {x:at.x+Math.sin(angle)*d,z:at.z+Math.cos(angle)*d,y:at.y+2.3+streetDistance*Math.sin(elevation)}
}

// 由街面目标向 20° 街景镜头投射。摊位检查腰部，坡口检查接近地面的踏步。
export function hiddenFromStreet(blocks:{ring:Ring;top:number}[],eye:V3,p:V3,height:number){
  const rx=eye.x-p.x,rz=eye.z-p.z,y=p.y+height
  for(const {ring,top} of blocks){
    if(top<y)continue
    const limit=Math.min(1,(top-y)/(eye.y-y))
    for(let i=0;i<ring.length;i++){
      const a=ring[i]!,b=ring[(i+1)%ring.length]!
      const dx=b.x-a.x,dz=b.z-a.z,ax=a.x-p.x,az=a.z-p.z
      const det=rx*dz-rz*dx
      if(Math.abs(det)<1e-7)continue
      const t=(ax*dz-az*dx)/det,u=(ax*rz-az*rx)/det
      if(t>0&&t<limit&&u>=0&&u<=1)return true
    }
  }
  return false
}

// 入口视角同 streetShot，按投影而非平面距离挑前几组。近侧高楼或高台后面的点只能作远街候选。
function sites({layout,roll,free}:DressingInput,dense=false,entryOnly=false){
  const view=layout.views[0]??{at:layout.spawn.at,angle:layout.spawn.facing-Math.PI}
  const c=Math.cos(view.angle),s=Math.sin(view.angle)
  const blocks=layout.lots.map(l=>({ring:l.footprint,top:l.base.y+3*l.stories+2}))
  for(const surface of layout.surfaces)
    if(surface.elevation.kind==='flat')blocks.push({ring:surface.outline,top:surface.elevation.y})
  const eye=streetEye(view.at,view.angle)
  const out:Site[]=[]
  for(const surface of layout.surfaces){
    const {outline,elevation,holes,kind}=surface
    if(elevation.kind!=='flat'||['landing','bridge_deck','roof_walk','catwalk'].includes(kind))continue
    const sign=area(outline)>0?1:-1
    for(let i=0;i<outline.length;i++){
      const a=outline[i]!,b=outline[(i+1)%outline.length]!,length=planar(a,b)
      if(length<.38)continue
      const yaw=Math.atan2(sign*(a.z-b.z),sign*(b.x-a.x))
      const count=Math.ceil(length/(dense ? .55 : 1.15))
      for(let j=0;j<count;j++){
        const edge=lerp2(a,b,(j+.36+roll(29)/100)/count)
        for(const inset of dense?[.5,1.04,1.87]:[.76,1.46,2.32]){
          const p=offset({...edge,y:elevation.y},yaw,0,inset)
          const x=p.x-view.at.x,z=p.z-view.at.z,depth=x*s+z*c,side=x*c-z*s
          const height=p.y-view.at.y-1.55
          const perspective=Math.max(.55,1-(depth*.94+height*.342)/streetDistance)
          const across=side/perspective,up=(height*.94-depth*.342)/perspective
          const inFrame=Math.abs(across)<9.35&&Math.abs(up)<4.9&&depth<8
          if((entryOnly&&!inFrame)||!onSurface(surface,p))continue
          const room=Math.min(boundaryDistance(p,outline),...holes.map(h=>boundaryDistance(p,h)))
          if(room<.29||!free(p,.24))continue
          const visible=inFrame&&!hiddenFromStreet(blocks,eye,p,.7)
          if(entryOnly&&!visible)continue
          const face=Math.cos(yaw-view.angle)
            // 优先在镜头两翼、靠近人物的街沿摆摊，避免货车叠到远阶上。
            const rank=roll(120)/100+.25*inset+(visible?
              Math.abs(Math.abs(across)-4.9)*.32+Math.abs(up+.55)*.55+Math.max(0,.3-face)*2:0)
          out.push({p,yaw,surface,inset,room,across,up,visible,rank})
        }
      }
    }
  }
  return out.sort((a,b)=>a.rank-b.rank)
}

type TerrainLayout=DistrictLayout & {terrain?:{channels?:Ring[];centres?:V3[]}}
function navigable(layout:TerrainLayout,form:string,water:number,discs:Disc[]){
  const {channels=[],centres=[]}=layout.terrain??{}
  return discs.every(({p,r})=>{
    // 实岸有向水下伸出的填方，架空栈道只需避开木桩。河道靠近岸坡时只认深槽。
    for(const pad of layout.surfaces){
      const drop=pad.elevation.kind==='flat'?pad.elevation.y-water:0
      const shoulder=pad.kind==='boardwalk' ? .15 : Math.max(.35,(drop-.25)/.85)
      if(pointInRing(p,pad.outline)||boundaryDistance(p,pad.outline)<r+shoulder)return false
    }
    for(const lot of layout.lots)
      if(pointInRing(p,lot.footprint)||boundaryDistance(p,lot.footprint)<r+Math.max(.5,(lot.base.y-water)/.79))return false
    if(form==='L10')return true
    if(channels.some(line=>line.some((q,i)=>i>0&&planar(p,closestOnSegment(p,line[i-1]!,q))<2.55-r)))return true
    // settlementField 的水下盆底。用最高的台地估上界，避开浅滩。
    return centres.length>0&&Math.min(...centres.map(q=>planar(p,q)))-r>
      3.5+Math.sqrt((Math.max(...centres.map(q=>q.y))-water+.85)/.21)
  })
}

// 木栈之间只有市集脚下有实岸。水边种苇，靠内的种植台成簇沿岸延伸。
// 树冠可伸出岸线，但不能穿屋或挡住入口。种植带与摊群共用占地表。
function lagoonGarden({layout,free,occupy,roll}:DressingInput):DistrictFraming[]{
  const bank=layout.surfaces.find(s=>s.kind==='plaza')
  if(!bank||bank.elevation.kind!=='flat')return []
  const view=layout.views[0]!,y=bank.elevation.y,planted:DistrictFraming[]=[]
  const flow=layout.terrain?.channels.flatMap(line=>line.slice(1).map((b,i)=>({a:line[i]!,b})))??[]
  const sites:{p:V3;yaw:number;rank:number}[]=[]
  const ring=bank.outline,sign=area(ring)>0?1:-1
  for(const [i,a] of ring.entries()){
    const b=ring[(i+1)%ring.length]!,span=planar(a,b)
    const yaw=Math.atan2(sign*(a.z-b.z),sign*(b.x-a.x))
    for(let t=.52;t<span;t+=1.15){
      const edge={...lerp2(a,b,t/span),y}
      const p=offset(edge,yaw,0,1.25)
      if(!onSurface(bank,p)||boundaryDistance(p,ring)<.9||!free(p,.91))continue
      const x=p.x-view.at.x,z=p.z-view.at.z
      const depth=x*Math.sin(view.angle)+z*Math.cos(view.angle)
      const across=x*Math.cos(view.angle)-z*Math.sin(view.angle)
      if(depth>-5&&Math.abs(across)<9||layout.lots.some(l=>boundaryDistance(p,l.footprint)<3.05))continue
      const water=Math.min(...flow.map(({a,b})=>planar(edge,closestOnSegment(edge,a,b))))
      sites.push({p,yaw,rank:water+roll(25)*.1+Math.max(0,depth)*.6})
    }
  }
  const target=1+roll(2),variant=roll(3)
  let count=0
  for(const {p,yaw} of sites.sort((a,b)=>a.rank-b.rank)){
    if(!free(p,.91)||planted.some(f=>planar(f.at,p)<4.5))continue
    const asset='nature.tree.palm.'+'abc'[(variant+count)%3]
    planted.push({kind:'verge',asset,at:p,yaw:yaw+roll(628)*.01})
    occupy(p,.91)
    const direction=roll(2)?1:-1
    for(const side of [direction,-direction]){
      for(let i=1;i<=3;i++){
        const at=offset(p,yaw,side*1.86*i,roll(10)*.12-.31)
        if(!onSurface(bank,at)||!free(at,.84)||boundaryDistance(at,ring)<.78)break
        const crop=boundaryDistance(at,ring)<1.16?'reed':i===1?'flowerBed':roll(2)?'hedge':'fern'
        planted.push({kind:'verge',asset:'nature.shrub.'+crop,at,yaw})
        occupy(at,.84)
      }
    }
    if(++count===target)break
  }
  return planted
}

export function dressStreet(input:DressingInput):DistrictFraming[]{
  const {layout,form,scale,roll,free,occupy}=input
  const culture=input.culture.replace(/^culture\./,'')
  const water=layout.backdrop.find(b=>b.kind==='water')?.height
  const target=({outpost:10,camp:11,town:12,small_city:13} as Record<string,number>)[scale]??12
  const result:DistrictFraming[]=form==='L10'?lagoonGarden(input):[]
  const all=sites(input),near=all.filter(s=>s.visible),placed:Site[]=[]
  const used=new Set<string>(),mains=new Set(layout.lots.filter(o=>o.service).map(o=>o.facade.bays[0]!))
  const occupied=new Map<Surface,number>()
  const shuffle=<T>(items:T[])=>{
    const a=items.slice()
    for(let i=a.length-1;i>0;i--){
      const j=roll(i+1),tmp=a[i]!
      a[i]=a[j]!;a[j]=tmp
    }
    return a
  }
  const local=districtTrades[form]??districtTrades.L16!
  const industrial=form==='L05'||form==='L13'||form==='L15'
  const harbor=['L02','L03','L08','L10','L12','L16'].includes(form)
  // 货棚与搭手是在选路后落定的。街灯、招牌等高件从近处也能截住远侧工位，
  // 按相机深度留出门口两段视线。远处的灯和靠墙小陈设仍沿街选址。
  const junction=(layout.terrain as {junction?:Junction})?.junction
  const view=layout.views[0]!,sin=Math.sin(view.angle),cos=Math.cos(view.angle)
  function toEye(p:V3){
    const x=p.x-view.at.x,z=p.z-view.at.z
    return {x:cos*x-sin*z,z:sin*x+cos*z,y:p.y-view.at.y}
  }
  const protectedSpots=junction?[junction.court.at,...junction.hands.map(h=>h.at)].map(toEye):[]
  function inFront(m:Model,p:V3){
    if(m.h<1.1||!protectedSpots.length)return false
    const pos=toEye(p)
    const r=Math.min(1.66,Math.max(m.w,m.d)*.5+.41)
    return protectedSpots.some(t=>{
      const run=pos.z-t.z
      return run>.2&&pos.y+m.h>t.y+.86+run*.36&&pos.y<t.y+1.82+run*.46&&
        Math.abs(pos.x-t.x*(1-run/(streetDistance-t.z)))<r
    })
  }
  // 同一地貌也有不同的当街生意。沿来路轮换整张货单，给首组陈设留出侧向偏好。
  const start=roll(3)
  const trades=local.slice(start,3).concat(local.slice(0,start),local.slice(3))
  const hand=roll(2)?1:-1
  const regional=shuffle(cultures[culture]??cultures.alden!)
  const service:Scene[]=target>=12?['notice','market','tea','books']:['supply','water','repair','rest']
  const line=[...new Set([...shuffle(trades.slice(0,3)),regional[0]!,...shuffle(trades.slice(3)),
    ...regional.slice(1),...shuffle(service)])]
  const small:Scene[]=['stoop','porter','spring','reading','rest','supply','border','path','vent']
  if(water!==undefined)small.push('landing','wharf')
  const narrow=shuffle(small)
  const canStand=(surface:Surface,discs:Disc[])=>discs.every(({p,r})=>
    onSurface(surface,p)&&boundaryDistance(p,surface.outline)>=r&&
    surface.holes.every(h=>boundaryDistance(p,h)>=r)&&free(p,r))

  // 同组各件全部通过后才登记。试摆失败不会在调用方留下看不见的占位。
  function commit(name:string,site:Site,a:Model,base:Disc[],b:Model,q:V3,turn:number,extra:Disc[]){
    const kind='streetLife/'+placed.length+'/'+name
    function put(m:Model,p:V3,yaw:number){
      const at=m.anchor==='span-start'?offset(p,yaw,-m.w/2,0):m.anchor==='wall-back-center'?offset(p,yaw,0,-m.d/2):p
      result.push({kind,asset:m.asset,at,yaw})
    }
    put(a,site.p,site.yaw)
    put(b,q,turn)
    for(const {p,r} of [...base,...extra])occupy(p,r)
    placed.push(site)
    occupied.set(site.surface,(occupied.get(site.surface)??0)+1)
    used.add(name)
    mains.add(a.asset)
  }

  function fit(name:string,site:Site,{main:a,companion:b,join}:Pair,side:number){
    const {p,yaw,surface,inset,room}=site
    if(room<Math.min(a.w,a.d)/2||surface.ceiling!==undefined&&p.y+Math.max(a.h,b.h)>surface.ceiling)return false
    if(inFront(a,p))return false
    if(industrial&&planar(p,view.at)<9.5&&[a,b].some(m=>
      m===trolley||m===planter||m===chair||m===flowers||m===herbs||m===pole))return false
    if(harbor&&planar(p,view.at)<9&&[a,b].some(m=>m===trolley||m===wash))return false
    if(junction&&['porter','reading','spring','vent','notice'].includes(name)&&
      !local.includes(name as Scene)&&planar(p,view.at)<6.2)return false
    const berth=join==='berth'
    if(berth||name==='wharf'||name==='landing'){
      if(water===undefined||p.y<water||p.y-water>2.6||inset>1.5)return false
      const out=offset(p,yaw,0,-inset-1.2)
      if(layout.surfaces.some(pad=>onSurface(pad,out))||layout.lots.some(l=>pointInRing(out,l.footprint)))return false
    }
    const base=footprint(a,p,yaw)
    if(!canStand(surface,base))return false
    function tryAt(x:number,z:number,angle:number){
      const q=offset(p,yaw,x,z),turn=yaw+angle
      if(berth)q.y=water!
      if(inFront(b,q))return false
      const extra=footprint(b,q,turn)
      const clear=berth
        ? navigable(layout,form,q.y,extra)&&extra.every(d=>free(d.p,d.r))
        : canStand(surface,extra)
      if(!clear)return false
      commit(name,site,a,base,b,q,turn,extra)
      return true
    }
    if(berth){
      const gap=surface.kind==='boardwalk' ? .55 : Math.max(.9,(p.y-water!)/.85+.45)
      return tryAt(0,-inset-gap-b.d/2,side===1?0:Math.PI)
    }
    const facing=join==='seat'
    const frontGap=facing ? .54 : .18
    // 客凳与摊主相向。侧座转九十度，招牌、护栏及矮墙始终在组的背面。
    const front=(dir:number)=>tryAt(dir*Math.min(.36,a.w*.16),(a.d+b.d)/2+frontGap,facing?Math.PI:0)
    if(join==='front')return front(side)||front(-side)||front(0)
    if(facing&&front(side))return true
    for(const dir of [side,-side]){
      const width=facing?b.d:b.w,turn=facing?-dir*Math.PI/2:0
      const shift=facing?a.d/2:Math.max(.08,(a.d-b.d)/2)
      if(tryAt(dir*((a.w+width)/2+(facing ? .46 : .2)),shift,turn))return true
    }
    if(facing)return front(-side)
    // 窄墙只够前后错开时，小件可以斜列。大摊的服务面始终留空。
    return a.w<=1.2&&b.w<=1.2&&(front(side)||front(-side))
  }

  const score=(s:Site,entry:boolean)=>{
    let distance=Infinity
    if(entry)for(const o of placed)
      distance=Math.min(distance,Math.hypot(s.across-o.across,s.up-o.up))
    const sameSide=placed.length>0&&placed.every(o=>o.across*s.across>0)
    const first=entry&&!placed.length&&hand?s.across*hand*.68:0
    return s.rank+first+(entry?Math.max(0,4.6-distance)*3+(sameSide?3:0):(occupied.get(s.surface)??0)*3)
  }
  function arrange(name:string,variants:Pair[],pool:Site[],entry:boolean,repeat=false){
    if(!repeat&&used.has(name))return false
    const recent=result.slice(-6)
    const duplicate=(m:Model)=>Math.max(m.w,m.h,m.d)>1.65&&recent.some(f=>f.asset===m.asset)
    const options=shuffle(variants).filter(({main,companion})=>
      !duplicate(main)&&!duplicate(companion)&&(!entry||repeat||!recent.some(f=>f.asset===companion.asset))&&(!mains.has(main.asset)||
        repeat&&main.w<=1.65&&main.asset!==result.at(-2)?.asset))
    if(!options.length)return false
    const side=roll(2)?1:-1
    for(const site of pool){
      if(entry&&placed.some(o=>Math.hypot(site.across-o.across,site.up-o.up)<(repeat?1.25:1.65)))continue
      if(placed.some(o=>planar(site.p,o.p)<(repeat?1.05:1.9)))continue
      for(const option of options)if(fit(name,site,option,side))return true
    }
    return false
  }
  function fill(pool:Site[],order:Scene[],limit:number,entry=false,repeat=false){
    const priorities=new Map<Site,number>()
    let changed=true
    for(const name of order){
      if(placed.length>=limit)return
      if(changed){
        for(const site of pool)priorities.set(site,score(site,entry))
        pool.sort((a,b)=>priorities.get(a)!-priorities.get(b)!)
      }
      changed=arrange(name,scenes[name],pool,entry,repeat)
    }
  }

  // 先把入口左右与纵深错开，留两组余量应对镜头俯仰。优先把大件放进完整开间。
  fill(near,[...line,...narrow],4,true)
  if(placed.length<4)fill(near,narrow,4,true,true)
  if(placed.length<4)fill(sites(input,true,true),[...line,...narrow],4,true,true)
  if(water!==undefined)arrange('berth',scenes.berth,all,false)
  const monument=monuments[culture]
  if(target>=12&&monument)arrange('square',[pair(monument,bench,'front')],all,false)
  fill(all,[...line,...narrow],target)
  // 狭小前哨没有整开间时，仍只在真实台面上挑可容纳两件的小角落。
  if(placed.length<8)all.push(...sites(input,true))
  while(placed.length<8){
    const before=placed.length
    fill(all,shuffle(narrow),8,false,true)
    if(before===placed.length)break
  }
  return result
}
