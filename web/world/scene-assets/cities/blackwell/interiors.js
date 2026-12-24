import {assembleCityRoom, commonCityFurniture, roomVisible} from '../../building.js'
import {paint, sides, slug} from './materials.js'
import {bookBay, prop} from './props.js'

// 按 room.0、room.1 … 指定分室实物。zones 的先后是操作优先级，和房号不同。
// + 表示有底柜的小器物，@ 为共用 Blender 精模，其余取本城道具。
const rooms={
  sanatorium:'+patientBooks ward @apothecary @consultation @apothecary @washstand ward +nightJournal',
  anatomy_college:'specimenWall dissection @archive skeleton +scalpelCase +nightJournal @archive tiers specimenWall',
  blackstone_tower:'scales +witness @refectory caseBoard +gavel juror safe',
  judges_court:'juror +gavel scales @archive safe',
  nobles_assembly:'scales +contract coatRack @refectory @archive',
  throat_altar:'tongue doubleCase +rareBooks candelabra +nightJournal reliquary',
  book_street:'rareChest +pricing bookstall @archive @archive doubleCase',
  sealed_archive:'caseBoard doubleCase @archive keys +rareBooks safe rareChest',
  arch_market:'+contract reliquary +pricing contraband oddsBoard rifleRack',
  red_velvet_theater:'playbill stageWing mirror goldLyre coatRack @piano.t2 seatBox stageLight @casinoTable.t2 cardBooth',
  fogmoor_club:'+chips wagerWheel cardBooth safe +nightJournal coatRack cardBooth decanter',
  detective_agency:'+contract caseBoard +tea @archive fogCamera doubleCase safe',
  vampire_salon:'+nightJournal decanter @piano.t2 @archive +wine mirror seatBox coffin',
  clocktower:'tideClock valve gauge keys +loosePage fogCamera +lens',
  relic_appraisal:'reliquary +pricing',
  lamplighters:'@shadeLamp valve',
  fogmoor_inn:'nightStand parasols @daybed luggage +tea @daybed travelBed',
  blackwater_press:'+rareBooks sealPress',
  post_office:'letterBox +contract',
  cold_parish:'@altar candelabra @archive reliquary @refectory +nightJournal',
  coroner:'+patientBooks dissection ward @apothecary @washstand @daybed skeleton +scalpelCase',
  tea_parlour:'+tea @hearth',
  rail_station:'+ticketPunch luggage timetable rareChest tideClock keys ticketSeat +nightJournal',
  tenth_arch_maw:'skeleton fogCamera',
  gaslamp_mains:'valve gauge contraband @shadeLamp +loosePage tideClock +lens',
  spire_lamp_depot:'@shadeLamp gauge',
  belfry_coffee_house:'+tea decanter',
  barrister_chambers:'scales +witness',
  gavel_tea_room:'+tea +gavel',
  silk_milliner:'coatRack mirror',
  linen_apothecary:'+draught @apothecary',
  seal_engraver:'sealPress +witness',
  gorge_coach_inn:'nightStand keys @daybed @cedarBath +tea parasols travelBed @daybed',
  gate_oil_store:'@shadeLamp +draught',
  surgical_cutler:'+scalpelCase +lens',
  fog_tobacco_pub:'+wine @hearth',
  oldspan_chandler:'candelabra @shadeLamp',
  bridge_soup_stall:'@refectory @hearth',
  pawn_vault_arch:'safe +pricing',
  velvet_wine_bar:'decanter +wine',
  mask_costume_shop:'+operaGlass stageWing',
  ferryman_boathouse:'bollard tideClock luggage contraband +nightJournal gauge',
  arch_watch_shack:'gauge timetable',
  deep_oil_shelter:'@shadeLamp contraband',
  arch_garret:'+nightJournal luggage keys @daybed +rareBooks',
  cliff_apartment:'+tea tideClock +loosePage @refectory parasols travelBed @archive',
  bridge_rowhouse:'+contract @piano.t2 safe @refectory @daybed bookstall',
  manor_lease:'+wine @piano.t2 +witness @refectory @daybed coatRack @washstand travelBed doubleCase'
}

// 离线挂点浏览器仅传 id。实册快照列为分室号、标签、底心 XYZ、操作格 XZ。
// 进入游戏后直接读取 room.zones、solids 和楼梯，快照不参与装配或碰撞。
const catalogue={
  sanatorium:[[0,"问诊簿",-3,0,2,-3,3],[1,"白帘病床",-12,0,-7,-11,-7],[6,"防眩气灯",5,3,-10,5,-9],[2,"换药间",-10,0,-2,-10,-1],[3,"问诊室",-12,0,7,-11,7],[4,"药品库",-4,0,-10,-4,-9],[5,"消毒间",6,0,-10,6,-9],[7,"夜班值守间",-7,3,-10,-7,-9]],
  anatomy_college:[[0,"标本柜",3,0,2,3,3],[1,"解剖台",-14,0,-7,-13,-7],[7,"听课席",-6,3,-10,-6,-9],[2,"书库",-14,0,0,-13,0],[3,"研修室",-14,0,7,-13,7],[4,"备课间",14,0,-7,13,-7],[5,"教员室",14,0,0,13,0],[6,"档案室",14,0,7,13,7],[8,"阁间",8,3,-10,8,-9]],
  blackstone_tower:[[0,"双盘秤",-3,0,2,-3,3],[1,"公证卷宗",11,0,-3,12,-3],[5,"黑石裁决席",-6,3,-10,-6,-9],[2,"会客室",-12,0,6,-12,7],[3,"门厅",3,0,6,3,7],[4,"议事间",-3,0,-10,-3,-9],[6,"阁间",8,3,-10,8,-9]],
  throat_altar:[[1,"喉契匣",-12,0,0,-11,0],[0,"白舌祭坛",-3,0,2,-3,3],[4,"见证册",5,3,-10,5,-9],[2,"抄经间",9,0,-3,10,-3],[3,"静祷室",0,0,-10,0,-9],[5,"阁间",-7,3,-10,-7,-9]],
  judges_court:[[0,"证人席",3,0,4,3,3],[1,"法槌",1,0,-10,1,-9],[3,"卷宗柜",5,3,-10,5,-9],[2,"门厅",3,0,6,3,7],[4,"阁间",-8,3,-10,-8,-9]],
  book_street:[[0,"散本箱",-3,0,2,-3,3],[1,"估价桌",-10,0,-11,-10,-10],[4,"禁书阁",-6,3,-11,-6,-10],[2,"借阅处",0,0,-11,0,-10],[3,"文献库",9,0,-11,9,-10],[5,"阁间",8,3,-11,8,-10]],
  sealed_archive:[[0,"索引卡",-3,0,4,-3,3],[1,"双层玻璃匣",-8,0,-10,-8,-9],[5,"保管位",6,3,-10,6,-9],[2,"书库",7,0,-10,7,-9],[3,"门厅",-6,0,6,-6,7],[4,"备课间",7,0,6,7,7],[6,"阁间",-8,3,-10,-8,-9]],
  arch_market:[[0,"引荐簿",-3,0,2,-3,3],[1,"遗物与枪匠摊",-9,0,-11,-9,-10],[4,"暗拍台",5,3,-11,5,-10],[2,"账房",0,0,-11,0,-10],[3,"料库",8,0,-11,8,-10],[5,"阁间",-7,3,-11,-7,-10]],
  red_velvet_theater:[[0,"戏单",-3,0,2,-3,3],[1,"舞台侧幕",-15,0,-7,-14,-7],[6,"包厢",6,3,-12,6,-11],[8,"地下牌桌",-3,-3,-4,-3,-3],[2,"换装室",-15,0,6,-14,6],[3,"道具库",12,0,-5,13,-5],[4,"衣帽间",12,0,5,13,5],[5,"排演厅",0,0,-12,0,-11],[7,"灯控间",-9,3,-12,-9,-11],[9,"密谈室",0,-3,-12,0,-11]],
  fogmoor_club:[[0,"筹码柜",-3,0,2,-3,3],[1,"轮盘台",11,0,-5,12,-5],[6,"私局席",-6,3,-12,-6,-11],[2,"私局",11,0,5,12,5],[3,"兑付间",-8,0,-12,-8,-11],[4,"账房",5,0,-12,5,-11],[5,"门厅",-3,0,6,-3,7],[7,"阁间",8,3,-12,8,-11]],
  detective_agency:[[0,"委托册",-3,0,4,-3,3],[1,"线索墙",-8,0,-12,-8,-11],[5,"证物柜",-6,3,-12,-6,-11],[2,"会客室",7,0,-12,7,-11],[3,"档案室",-12,0,6,-12,7],[4,"门厅",5,0,6,5,7],[6,"阁间",8,3,-12,8,-11]],
  vampire_salon:[[0,"古族名录",-3,0,4,-3,3],[1,"血酒架",12,0,-5,13,-5],[6,"私谈席",-7,3,-11,-7,-10],[2,"会客室",12,0,5,13,5],[3,"档案室",-8,0,-11,-8,-10],[4,"议事间",5,0,-11,5,-10],[5,"门厅",-3,0,6,-3,7],[7,"阁间",8,3,-11,8,-10]],
  fogmoor_inn:[[0,"钥匙柜",-3,0,4,-3,3],[1,"伞架",-8,0,-11,-8,-10],[5,"客床",6,3,-11,6,-10],[2,"客房",8,0,-11,8,-10],[3,"门厅",-6,0,6,-6,7],[4,"茶室",7,0,6,7,7],[6,"客舍",-9,3,-11,-9,-10]],
  rail_station:[[0,"车票台",-3,0,4,-3,3],[1,"行李箱",-8,0,-11,-8,-10],[6,"雾灯候车席",-6,3,-11,-6,-10],[2,"调度室",7,0,-11,7,-10],[3,"托运间",-12,0,6,-12,7],[4,"门厅",-3,0,8,-2,8],[5,"寄存间",7,0,6,7,7],[7,"阁间",8,3,-11,8,-10]],
  arch_garret:[[0,"会客厅",-3,0,2,-3,3],[1,"起居间",-2,0,-10,-2,-9],[3,"卧房",-5,3,-10,-5,-9],[2,"门厅",-3,0,6,-3,7],[4,"藏书间",6,3,-10,6,-9]],
  cliff_apartment:[[0,"会客厅",-3,0,2,-3,3],[1,"起居间",-7,0,-9,-7,-8],[5,"卧房",-5,3,-9,-5,-8],[2,"书斋",6,0,-9,6,-8],[3,"膳间",-11,0,6,-11,7],[4,"门厅",4,0,6,4,7],[6,"藏书间",7,3,-9,7,-8]],
  bridge_rowhouse:[[0,"会客厅",3,0,9,3,8],[1,"起居间",-12,0,0,-11,0],[4,"卧房",5,3,-9,5,-8],[2,"书斋",9,0,-3,10,-3],[3,"膳间",0,0,-9,0,-8],[5,"藏书间",-7,3,-9,-7,-8]],
  manor_lease:[[0,"会客厅",-10,0,3,-9,3],[1,"起居间",-15,0,-6,-14,-6],[7,"卧房",9,3,-13,9,-12],[2,"书斋",-12,0,-2,-13,-2],[3,"膳间",-15,0,8,-14,8],[4,"客房",12,0,-6,13,-6],[5,"衣帽间",15,0,0,14,0],[6,"盥洗间",12,0,6,13,6],[8,"藏书间",-9,3,-13,-9,-12]]
}
export const zones=Object.fromEntries(Object.entries(catalogue).map(([name,rows])=>[
  name,rows.map(([n,label,x,y,z,u,v],i)=>({
    id:name+'.'+(i+1),label,at:[x,y,z],front:[u,y,v],target:[x,y+1,z],prop:rooms[name].split(' ')[n]
  }))
]))

const clinic=/sanatorium|anatomy|coroner|apothecary|surgical/
const velvet=/velvet|salon|club|manor|mask_costume/
const court=/judges|blackstone|nobles|barrister|altar|parish/
function finishes(name) {
  const white=clinic.test(name),formal=court.test(name),red=velvet.test(name)
  return {
    style:'gothic',wall:white?'plaster':formal?'basalt':'wallpaper',
    trim:white?'wainscot':formal?'granite':'darkWood',metal:white?'bronze':'brass',
    window:formal||red?'stainedWindow':'glassWindow',
    floor:white?'terrazzo':formal?'laneBlackwell':red?'parquet':'herringbone',
    upper:white?'tile':'herringbone',
    runner:white?0x7ea8a6:red?0xb3264b:formal?0x624a80:0x446378,
    remap:{cedarWood:'darkWood',wood:'wainscot',iron:'obsidian'}
  }
}

// 取实测包围盒校正超宽、偏心或过深的组合件，局部底座上限 2.36 × 1.24。
const fitments={
  rareChest:[1,1,.94],specimenWall:[.82,.84,1],scales:[.72,.94,1],tongue:[1,.96,.62],
  gavel:[1,1,.8,-.18],wine:[1,1,.78],safe:[1,1,.94,-.07],
  bookstall:[.9,1,1],loosePage:[1,1,.84],caseBoard:[.96,1,1],
  coffin:[1,.82,.73],stageLight:[1,1,.92,.08],goldLyre:[1,1,.9],
  valve:[1,1,1,-.16],timetable:[.91,.86,1],juror:[1,1,.55,.18],
  seatBox:[1,1,.64,.09],cardBooth:[.89,1,.58,.18],wagerWheel:[.85,1,.54,.1],
  decanter:[1,1,.64,.18],travelBed:[.91,.94,.52,.18],ticketSeat:[.9,1,.55,.13],
  skeleton:[1,.95,1],stageWing:[.96,1,.96,0,.015],fogCamera:[1,1,1,0,.015],contraband:[1,1,1,0,.01]
}

function desk(p) {
  p.box('walnut',0,.43,0,2.06,.86,.95)
  p.box('ink',0,.87,0,2.26,.1,1.14)
  for(const y of [.1,.76])p.box('penny',0,y,0,2.09,.034,.99)
  for(const x of [-.71,0,.71]){
    p.box('panel',x,.432,.48,.59,.52,.042)
    p.box('penny',x,.58,.519,.17,.036,.042)
  }
}

// 弧形看台的三级踏板都收进听课席阻挡面，前沿给出完整的操作格。
function rostrum(p) {
  for(let row=0;row<3;row++)for(let i=-2;i<=2;i++){
    const h=.28+row*.29,z=.34-row*.34+i*i*.009
    p.place(i*.439,0,z,()=>{
      p.box('walnut',0,h/2,0,.43,h,.36)
      p.box('claret',0,h+.045,0,.423,.09,.32)
      p.box('ink',0,h+.19,-.146,.42,.36,.06)
      p.box('penny',0,h+.37,-.146,.421,.022,.063)
    },-i*.124)
  }
}

function display(p,item,{w,d,fit}) {
  const {k}=p
  if(item.startsWith('@')&&fit('interior.'+item.slice(1)))return true
  // 白帘病床横陈，床长沿操作面，保留完整床高和帘顶。
  if(item==='ward'&&k.hasModel('interior.wardBed')){
    k.addModel('interior.wardBed',{yaw:Math.PI/2,w:d*.89,h:2.38,d:w*.96})
    return true
  }
  if(item==='dissection'&&fit('interior.anatomy.t2'))return true
  if(item==='playbill'){
    // 红绒剧场的售票亭，在戏单两侧加有檐灯的检票窗口。
    p.place(0,0,-.304,()=>prop(p,'playbill',0,0,0,.89))
    for(const s of sides){
      p.box('walnut',s*.96,1.09,-.21,.16,2.18,.18)
      p.box('claret',s*.801,1.33,-.18,.184,1.49,.17,0,0,-s*.17)
      p.ball('gas',s*.961,2.22,-.208,.133,.133,.133)
    }
    p.box('ink',0,.407,.215,2.096,.814,.53)
    p.box('walnut',0,.864,.215,2.163,.108,.68)
    p.box('plush',0,1.96,-.183,1.881,.25,.193)
    for(let i=-3;i<=3;i++)p.ball('gas',i*.239,1.97,-.062,.048,.048,.032)
    prop(p,'ticketPunch',-.471,.92,.223,.549)
    prop(p,'operaGlass',.34,.92,.243,.62)
    return true
  }
  p.place(0,0,0,()=>{
    if(item==='tiers')return rostrum(p)
    if(item==='ward'){
      p.box('walnut',0,.31,0,2.11,.62,.99)
      p.box('linen',0,.69,0,2.18,.16,1.04)
      p.ball('linen',-.73,.82,0,.31,.14,.43)
      for(const x of [-1.09,1.09]) {
        p.rod('penny',[x,0,-.5],[x,2.29,-.5],.027)
        p.box('linen',x,1.49,-.09,.064,1.54,.86)
      }
      p.rod('penny',[-1.09,2.29,-.5],[1.09,2.29,-.5],.032)
      return
    }
    const fallback={daybed:'travelBed',piano:'goldLyre',casinoTable:'cardBooth',archive:'bookstall',
      shadeLamp:'shadeLamp',apothecary:'specimenWall',altar:'reliquary',consultation:'+patientBooks',
      hearth:'candelabra',washstand:'+draught',refectory:'+tea',cedarBath:'+tea'}
    const key=item==='dissection'?'+scalpelCase':item.startsWith('@')?fallback[item.slice(1).split('.')[0]]:item
    const top=key.startsWith('+'),name=top?key.slice(1):key
    if(top)desk(p)
    if(name==='patientBooks'||name==='nightJournal'){
      const x=name==='patientBooks'?-.956:.94
      p.cyl('penny',x,1.299,-.334,.032,.061,.76)
      p.cyl('penny',x,1.633,-.334,.117,.187,.18)
      p.ball('surgical',x,1.515,-.334,.087,.089,.087)
    }
    const [sx,sy,sz,z=0,y=.005]=fitments[name]??[1,1,1]
    prop(p,name,0,(top ? .92 : 0)+y,z,[sx,sy,sz])
  },0,[w/2.36,1,d/1.24])
  return true
}

// 剖切面只留矮栏。背墙在最高可见楼层再起一排带铅条的尖拱气窗。
function clerestory(p,b,name) {
  if(!p.lod||b.floor<0||p.ctx.room.surfaces.some(f=>f.floor>b.floor))return
  const red=velvet.test(name),white=clinic.test(name),law=court.test(name)
  const span=b.x1-b.x0,n=Math.round(span/(law?4.6:3.8)),pitch=span/n
  p.place((b.x0+b.x1)/2,b.y+3,b.z0,()=>{
    p.box(law?'pier':'panel',0,.82,-.123,span,1.64,.246)
    for(const y of [.05,1.55])p.box('walnut',0,y,.036,span,.105,.178)
    for(let i=0;i<n;i++)p.place((i-(n-1)/2)*pitch,0,0,()=>{
      for(const s of sides){
        p.box('pier',s*pitch*.465,.79,.056,.25,1.58,.24)
        p.box('key',s*pitch*.465,1.45,.06,.37,.16,.29)
        p.rod('penny',[0,1.53,.108],[s*1.45,.79,.108],.041)
        p.rod('penny',[s*1.45,.79,.108],[s*1.45,.13,.108],.041)
      }
      for(let j=-3;j<=3;j++){
        const h=1.2-Math.abs(j)*.188
        p.box(red?'poppy':white?'surgical':'pane',j*.39,.16+h/2,.034,.335,h,.067)
      }
      p.ring('gilt',0,.74,.12,.43,.049)
      p.ring('penny',0,.74,.12,.28,.019)
      if(law){
        p.rod('gilt',[-.37,.79,.135],[.37,.79,.135],.027)
        for(const s of sides)p.ball('gilt',s*.29,.61,.134,.134,.052,.032)
      }else p.box('gilt',0,.74,.138,.29,.29,.043,0,0,Math.PI/4)
    })
  })
}

// 只用扣过洞口的墙段。中央壁灯两侧各让 0.34 米，薄饰面不超过墙皮 0.12 米。
function proscenium(p,b) {
  if(b.floor!==0)return
  // 北端舞台两幅褶幕绕开拱券与壁灯。各片幕布只依附门洞之外的实体段。
  for(const wall of p.ctx.room.solids){
    if(wall.y!==b.y||wall.kind!=='wall'||wall.halfX<4||wall.z>=0)continue
    const side=Math.sign(wall.x)
    const edge=wall.x-side*wall.halfX
    p.place(edge,0,wall.z+.124,()=>{
      for(let i=0;i<14;i++){
        const t=i/13,h=2.437-.43*Math.sin(t*Math.PI)
        p.box(i%2?'claret':'plush',side*(.403+i*.116),2.63-h/2,.033+i%2*.038,.128,h,.058)
        p.box('gilt',side*(.403+i*.116),2.733-h,.074+i%2*.038,.128,.061,.021)
      }
      p.box('gilt',side*1.16,2.597,.078,1.83,.082,.076)
      for(let j=0;j<5;j++)p.ball('gas',side*(.472+j*.337),2.435,.115,.055,.055,.038)
    })
  }
}

function panels(p,b,name) {
  if(!p.lod)return
  const white=clinic.test(name),red=velvet.test(name),law=court.test(name)
  if(name==='red_velvet_theater')proscenium(p,b)
  for(const wall of p.ctx.room.solids){
    if(wall.kind!=='wall'||wall.y!==b.y)continue
    const cross=wall.halfX>wall.halfZ,width=2*Math.max(wall.halfX,wall.halfZ)
    if(width<2.06)continue
    p.place(wall.x,b.y,wall.z,()=>{
      const centers=width>8?[0]:width>3.5?[-width*.25,width*.25]:[0]
      for(const x of centers)p.place(x,0,.127,()=>{
        const w=width>8?2.55:width>3.5?Math.min(2.36,width*.5-.76):width-.69
        if(white||red) {
          const folds=Math.ceil(w/.145)
          for(let j=0;j<folds;j++){
            const u=(j+.5)/folds-.5,h=1.42+Math.abs(u)*.71
            const tint=white?(j%2?0xffffff:0x98afb7):(j%2?0xc3284d:0x6a112a)
            p.box('linen',w*u,2.46-h/2,j%2*.032+.029,w/folds+.006,h,.043,0,0,0,tint)
            p.box(white?'penny':'gilt',w*u,2.53-h,j%2*.031+.054,w/folds,.038,.011)
          }
          p.rod('penny',[-w/2,2.49,.079],[w/2,2.49,.079],.033)
          p.box(white?'woad':'claret',0,2.28,.089,w,.264,.042)
          for(const s of sides)p.box('gilt',s*w*.34,2.28,.117,.11,.11,.022,0,0,Math.PI/4)
          p.ring('gilt',0,2.28,.121,.103,.016)
        }else{
          p.box('walnut',0,1.55,.021,w,1.58,.04)
          p.box(law?'pier':'damask',0,1.55,.047,w-.14,1.43,.023)
          for(const y of [.78,2.32])p.box('penny',0,y,.058,w,.042,.051)
          if(law){
            p.ring('penny',0,1.6,.078,.409,.024)
            p.box('gilt',0,1.59,.092,.356,.356,.018,0,0,Math.PI/4)
          }else{
            // 镀金椭圆相框内的旧家族剪影。
            p.place(0,1.57,.078,()=>{
              p.ring('gilt',0,0,0,.423,.026)
              p.ball('coal',0,.089,0,.163,.182,.023)
              p.ball('coal',0,-.168,0,.311,.148,.021)
            },0,[1,1.36,1])
          }
        }
      })
    },cross?0:Math.PI/2)
  }
}

// 夹层前沿的垂花与铜章。每跨在实尺栏杆外单独起落，避开整条梯线。
function pelmet(p,b,name) {
  if(!p.lod||b.floor<=0)return
  const runs=p.ctx.room.stairs.filter(s=>s.to===b.floor).flatMap(s=>s.runs)
  const white=clinic.test(name),red=velvet.test(name),law=court.test(name)
  const n=Math.ceil((b.x1-b.x0)/3.2),pitch=(b.x1-b.x0)/n
  for(let i=0;i<n;i++){
    const x=b.x0+(i+.5)*pitch
    if(runs.some(r=>x+pitch/2>r.x0-.23&&x-pitch/2<r.x1+.23&&b.z1<r.z1+.28&&b.z1>r.z0-.28))continue
    p.place(x,b.y,b.z1+.084,()=>{
      const mat=white?'woad':red?'claret':law?'pier':'damask'
      const cloth=red||white
      for(let j=-6;j<=6;j++){
        const t=j/13,h=(cloth ? .65 : .42)-1.25*t*t
        p.box(mat,t*pitch,.63-h/2,.058+(j%2)*.015,pitch/13,h,.056)
        p.box('penny',t*pitch,.64-h,.084,pitch/13,.037,.042)
      }
      for(const s of sides)p.box('gilt',s*(pitch/2-.118),.409,.097,.05,.536,.04)
      p.box('walnut',0,.667,.058,pitch,.075,.14)
      p.ring('gilt',0,.385,.118,.221,.027)
      if(white){
        for(const yaw of [0,Math.PI/2])p.box('linen',0,.385,.133,.079,.321,.035,0,0,yaw)
      }else p.box('gilt',0,.385,.132,.219,.219,.04,0,0,Math.PI/4)
    })
  }
}

export function build(k,ctx) {
  const name=slug(ctx),p=paint(k,ctx)
  if(ctx.room?.planV4)return furnishedRoom(p,name)
  const items=rooms[name].split(' ')
  if(!ctx.room) {
    // 离线图元检查，按底心与朝向陈列样品。
    for(const {at:[x,y,z],front:[u,,v],prop:item} of zones[name]??[])
      p.place(x,y,z,()=>display(p,item,{w:2.36,d:1.24,fit:()=>false}),Math.atan2(u-x,v-z))
    return zones[name]
  }
  assembleCityRoom(k,ctx,{
    ...finishes(name),
    surface(b){clerestory(p,b,name);panels(p,b,name);pelmet(p,b,name)},
    zone(face){
      const item=items[ctx.room.subRooms.indexOf(face.area)]
      if(!item)return false
      const {x,y,z}=face.zone.at
      if(p.lod&&(/ward|stage|dissection|scales|caseBoard|piano|tideClock|altar|shadeLamp/i.test(item)||face.index===0)){
        const cold=clinic.test(name)||item==='caseBoard'
        p.light(face.area.id,[x,y+2.34,z],cold?0xb4e7ff:velvet.test(name)?0xff9663:0xffd098,
          .94,6.2,0,1,{kind:'room',pool:2.64,drop:2.29})
      }
      return display(p,item,face)
    }
  })
  commonCityFurniture(k,ctx)
  return true
}
// 舞台后缘的实木台口与整幅绒幕。罩檐在包厢板下收口，转到背面时随北墙让镜。
function operaDrapes(p,stage){
  const [a,,b]=stage.outline,w=b.x-a.x,x=(a.x+b.x)/2,z=a.z+.31,y=stage.y
  const overhead=p.ctx.room.planV4.slabs.filter(s=>s.y>y&&s.kind==='mezzanine'&&
    !s.holes.some(([l,,r])=>l.x<=a.x&&r.x>=b.x&&l.z<=z&&r.z>=z+.61))
  const high=Math.min(4.21,...overhead.map(s=>s.y-y-.26))
  const lit=!['dark','pitch'].includes(p.ctx.lit)
  const draw=q=>{
    q.box('panel',0,high*.5,-.11,w-.14,high,.18)
    q.box('tileRoof',0,high*.5,.002,w*.68,high-.21,.067,0,0,0,0x395271)
    // 布景上的月轮和峡谷剪影，近台曲线呼应九桥的石拱。
    q.ball('bone',w*.123,high*.54,.062,.45,.45,.038,0xfcd394)
    for(let i=-3;i<=3;i++){
      const u=w*.083*i,v=.49+.23*Math.cos(i*3.51)
      q.box('ink',u,v*.5,.092,w*.073,v,.061)
      q.cyl('coal',u,v+.235,.093,.011,w*.059,.54,4)
      q.box('gilt',u,v*.66,.13,.061,.126,.017)
    }
    for(const s of sides){
      const u=s*(w/2-.22)
      q.rod('penny',[s*w*.24,2.2,.09],[s*w*.24,2.2,.81],.033)
      q.cyl('shaft',s*w*.24,2.19,.79,.062,.234,.13,8)
      q.ball(lit?'gas':'pane',s*w*.24,1.99,.79,.138,.184,.138)
      q.box('shale',u,high/2,.045,.34,high,.41)
      q.box('walnut',u,high/2,.251,.284,high,.12)
      for(const v of [.16,high-.2])q.box('gilt',u,v,.19,.46,.154,.44)
      const width=.235*w,folds=Math.ceil(width/.14)
      for(let j=0;j<folds;j++){
        const t=(j+.5)/folds,v=s*(w/2-.34-width*t)
        const h=high-.087-.26*t*t,d=.19+.063*Math.cos(t*8*Math.PI)
        q.box('claret',v,high-h/2,d,width/folds+.055,h,.124,0,0,s*.056,j%2?0x85122b:0xc42e49)
        q.box('penny',v+s*.056*(h/2-.08),high-h+.058,d+.07,width/folds+.043,.052,.041)
      }
      q.curve('gilt',10,t=>[s*(w/2-.33-width*t),high*(.41-.058*Math.sin(t*Math.PI)),.34],.032)
      q.cyl('gilt',s*(w/2-width-.31),high*.33,.35,.04,.087,.38,8)
    }
    const n=Math.max(24,Math.ceil(w/.156))
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,h=.28+.24*Math.abs(Math.sin(u*3*Math.PI))
      q.box(i%2?'claret':'plush',(u-.5)*w,high-h*.5,.32,w/n+.013,h,.13)
      q.box('penny',(u-.5)*w,high-h,.393,w/n+.018,.052,.036)
    }
    q.box('walnut',0,high+.028,.153,w+.05,.15,.56)
    q.ring('gilt',0,high-.26,.448,.204,.046)
    q.box('gilt',0,high-.26,.456,.18,.18,.04,0,0,Math.PI/4)
  }
  if(p.ctx.motion)p.ctx.motion({id:p.ctx.id+'.curtain',pivot:[x,y,z],draw:k=>draw(paint(k,p.ctx)),
    update(group){Object.assign(group.userData,{cutKind:'roomWall',wall:'N',slab:stage.id,levelY:y})}})
  else p.place(x,y,z,draw)
  if(lit)for(const side of sides){
    p.light('footlight'+side,[x+side*w*.24,y+1.99,z+.86],0xffb565,.89,5.35,0,1,
      {kind:'room',slab:stage.id,floor:stage.floor,drop:1.99,pool:2.28})
  }
}
function footlights(p,stage){
  const [a,,b]=stage.outline,w=b.x-a.x,y=stage.y
  const lit=!['dark','pitch'].includes(p.ctx.lit)
  // 台前沿抬升 1.2 米。逐段避开洞口和两侧登台阶，正对池座的立面包深木雕花。
  const cuts=stage.holes.map(([l,,r])=>({x0:l.x,x1:r.x,z0:l.z,z1:r.z}))
  for(const s of p.ctx.room.stairs)if(s.to===stage.floor)cuts.push(...s.runs)
  const count=Math.ceil(w/.91),pitch=w/count
  for(let i=0;i<count;i++){
    const u=a.x+(i+.5)*pitch
    if(cuts.some(r=>r.z0<b.z+.33&&r.z1>b.z-.48&&r.x0<u+pitch/2+.06&&r.x1>u-pitch/2-.06))continue
    p.place(u,y,b.z-.093,()=>{
      p.box('panel',0,-y/2,.17,pitch,y,.15)
      p.box('claret',0,-y*.53,.25,pitch-.13,y*.59,.052)
      p.box('penny',0,-.094,.28,pitch,.075,.094)
      p.box('gilt',0,-y*.52,.29,.27,.27,.049,0,0,Math.PI/4)
      p.cyl('shaft',0,.072,0,.15,.125,.14,8)
      p.ball(lit?'gas':'pane',0,.173,0,.099,.089,.099)
    })
  }
}

// 乐台首簇由装配器转到操作面。金竖琴与谱架都落在可交互台座内。
function recital(p,w,d){
  const scale=Math.min(1.13,w/2.94,d/1.51)
  p.place(0,0,0,()=>{
    p.cyl('walnut',0,.13,0,1.31,1.38,.26,12)
    p.cyl('gilt',0,.25,0,1.33,1.33,.052,12)
    p.cyl('claret',0,.3,0,1.28,1.28,.058,12)
  },0,[scale,1,scale*.52])
  p.place(-.28*scale,.33,0,()=>prop(p,'goldLyre'),0,[scale,1.02,scale])
  p.place(.89*scale,.33,0,()=>{
    p.cyl('shaft',0,.48,0,.034,.057,.95)
    p.cyl('penny',0,.05,0,.073,.21,.1)
    p.box('walnut',0,1,0,.78,.54,.08,-.32)
    for(const s of sides){
      p.box('vellum',s*.176,1,.072,.333,.446,.022,-.32,s*.1)
      for(let j=-1;j<3;j++)p.box('ink',s*.176,1+j*.067,.095-j*.022,.253,.009,.01,-.32)
    }
  },-.24,[scale,1,scale])
}

function gallerySeats(p,w,d,reversed){
  const n=Math.max(1,Math.round(w/.72)),pitch=w/n
  p.place(0,0,0,()=>{
    for(let i=0;i<n;i++){
      const u=(i+.5)*pitch-w/2
      p.box('walnut',u,.23,0,pitch*.78,.46,d*.62)
      p.box('claret',u,.46,.08*d,pitch*.9,.14,d*.71)
      p.box('panel',u,.78,-.36*d,pitch*.94,.89,.15,-.09)
      p.box('claret',u,.81,-.33*d,pitch*.74,.77,.15,-.09)
      p.box('penny',u,1.19,-.4*d,pitch*.95,.047,.164)
      p.box('gilt',u,1.009,-.4*d,.114,.114,.201,0,0,Math.PI/4)
      for(const s of sides)p.box('walnut',u+s*.435*pitch,.57,0,.064,.33,d*.76)
    }
  },reversed?Math.PI:0)
}

// 只在给定占地内替换实物。后柜在 -Z，开票、翻书及收货的操作面仍在 +Z。
const worktops={
  rail_station:['ticketPunch','timetable'],fogmoor_inn:['handBell','keys'],gorge_coach_inn:['nightJournal','parcel'],
  post_office:['ticketPunch','parcel'],arch_market:['pricing','parcel'],blackwater_press:['sealPress','books'],
  detective_agency:['contract','caseBoard'],judges_court:['gavel','books'],blackstone_tower:['witness','books'],
  sanatorium:['patientBooks','medicine'],book_street:['rareBooks','books'],sealed_archive:['contract','books'],
  clocktower:['lens','dials'],gaslamp_mains:['valve','dials'],anatomy_college:['scalpelCase','medicine']
}
function counter(p,w,d,item,back){
  // 2.6 × 1.3 的柜台模板缩到实体边界。竖向固定，避免矮台上的器物被压扁。
  p.place(0,0,0,()=>{
    p.box('panel',0,.42,.018,2.45,.84,1.11)
    p.box('calf',0,.84,.015,2.58,.14,1.23)
    p.box('penny',0,.79,.594,2.54,.064,.061)
    for(const s of sides){
      p.box('walnut',s*.59,.41,.59,1.03,.54,.066)
      p.box('penny',s*.18,.49,.62,.056,.16,.041)
    }
    prop(p,item,-.43,.91,.155,.62)
    if(back==='keys')prop(p,'keys',.41,.91,-.46,.82)
    else if(back==='caseBoard')prop(p,'caseBoard',.17,.91,-.42,.59)
    else if(back==='timetable')prop(p,'timetable',.45,.91,-.42,.52)
    else if(back==='books'){
      p.place(.57,.91,-.25,()=>bookBay(p,1.05,1.12,4))
      prop(p,'loosePage',.52,.91,.27,.47)
    }else if(back==='medicine'){
      p.box('woad',.64,1.38,-.36,1,.94,.15)
      for(const y of [.94,1.43]){
        p.box('chalk',.64,y,-.14,1.09,.076,.58)
        prop(p,'draught',.64,y+.038,-.12,.72)
      }
    }else if(back==='dials'){
      prop(p,'gauge',.54,.91,-.22,.86)
      prop(p,'loosePage',.52,.91,.27,.47)
    }else{
      prop(p,'luggage',.62,.91,-.19,.65)
      prop(p,'loosePage',.66,.91,.27,.47)
    }
  },0,[w/2.68,1,d/1.37])
}
function coffeeStand(p,w,d,setting,accent,seat){
  p.place(0,0,0,()=>{
    if(seat){
      p.cyl('walnut',0,.41,0,.11,.18,.78,9)
      p.cyl('penny',0,.071,0,.35,.45,.12,10)
      p.cyl('calf',0,.85,0,.69,.69,.12,12)
      for(const s of sides){
        p.cyl('panel',s*1.02,.24,0,.24,.31,.47,9)
        p.cyl(accent,s*1.02,.5,0,.31,.31,.115,9)
        p.box('walnut',s*1.29,.77,0,.073,.81,.56,0,0,-s*.11)
      }
    }else{
      p.box('walnut',0,.86,0,2.2,.12,1.17)
      for(const x of [-.93,.93])for(const z of [-.44,.44])p.box('panel',x,.42,z,.108,.84,.108)
      p.box(accent,0,.93,0,.72,.024,1.19)
      prop(p,'loosePage',.76,.921,.02,.63)
    }
    prop(p,setting,seat?0:-.23,seat?.92:.95,.02,seat?.74:.87)
  },0,[w/(seat?2.83:2.32),1,d/(seat?1.47:1.32)])
}
function roomFeature(p,name,stage){
  const clusters=p.ctx.room.planV4.clusters
  const front=clusters.find(c=>!c.feature&&/\.(reception|ticketWindow|nurseStation|grilleCounter|draftTable|paperBench)$/.test(c.asset))
  const courtMusic=/parish|altar|theater|vampire_salon/.test(name)
  const solo=clusters.find(c=>/organ|piano/i.test(c.asset))
  return (k,c,w,d)=>{
    const q=paint(k,p.ctx)
    if(c.feature==='stage'){
      recital(q,w,d)
      return true
    }
    if(c.feature)return false
    if(name==='red_velvet_theater'&&!c.at.y&&c.asset.endsWith('.booth')){
      // 正面收票，背后展出新剧海报与开场时间。
      k.box('wainscot',0,.447,.16*d,w*.89,.89,.49*d)
      k.box('darkWood',0,.927,.16*d,w,.12,.53*d)
      for(const x of [-.31,0,.31]){
        k.box('velvet',x*w,.469,.41*d,w*.268,.72,.04,0,0,0,0x913949)
        k.box('brass',x*w,.72,.424*d,w*.21,.033,.028)
      }
      prop(q,'playbill',-.21*w,.99,.14*d,.83)
      for(let i=0;i<5;i++)k.box('linen',w*.229+i*.031,.996+i*.016,.228*d,.41,.016,.24,0,.17*i)
      k.cylinder('bronze',.04*w,1.04,.244*d,.11,.14,.108,10)
      k.ball('brass',.04*w,1.115,.244*d,.105,.08,.105)
      return true
    }
    if(name==='bridge_rowhouse'&&!c.at.y&&c.asset.endsWith('.paperBench')){
      counter(q,w,d,'contract','parcel')
      for(let i=0;i<2;i++){
        const x=(i-.5)*.61,z=-d*.41
        k.box('parchment',x,.182,z,.55,.36,.314)
        k.box('ropeHemp',x,.184,z,.041,.383,.325)
        k.box('linen',x+.108,.369,z,.129,.018,.124)
      }
      return true
    }
    if(name==='bridge_rowhouse'&&!c.at.y&&c.asset.endsWith('.drawerWall')){
      q.box('panel',0,.32,0,w*.96,.64,d*.92)
      q.box('walnut',0,.667,0,w,.072,d)
      for(const x of [-.3,0,.3]){
        q.box('calf',x*w,.35,d*.461,w*.28,.46,.036)
        q.box('penny',x*w,.414,d*.486,.127,.046,.046)
      }
      if(c.workface)prop(q,'rareBooks',0,.704,0,Math.min(.53,d*.61))
      else{
        for(let i=0;i<2;i++){
          k.box('parchment',-.23*w,.844+i*.283,0,.556,.277,d*.721)
          k.box('ropeHemp',-.23*w,.846+i*.283,0,.051,.284,d*.73)
        }
        k.box('velvet',.186*w,.765,0,.574,.126,d*.587,0,.17,0,0x84382a)
        prop(q,'loosePage',.186*w,.834,0,.46)
      }
      return true
    }
    if(name==='anatomy_college'&&c.asset.endsWith('.dissectTable')){
      // 入口标本台用矮托盘，检视灯留在讲堂侧的解剖工位。
      q.box('panel',0,.335,0,w*.92,.67,d*.87)
      q.box('chalk',0,.708,0,w,.077,d)
      prop(q,'scalpelCase',0,.747,0,Math.min(.8,w*.34,d*.48))
      return true
    }
    if(name==='tea_parlour'){
      // 入门为对坐茶席。把长包厢留给侧台，二楼窗边供读报，茶炉落到矮柜上。
      if(c.asset.endsWith('.booth')&&(c.at.y===0||c.at.y>=2.35)){
        coffeeStand(q,w,Math.min(d,1.59),c.at.y?'nightJournal':'tea',c.at.y?'woad':'claret',true)
        return true
      }
      if(!c.at.y&&c.asset.endsWith('.hearthHood')){
        q.box('panel',0,.292,0,w*.92,.584,d*.86)
        q.box('penny',0,.612,0,w,.082,d*.96)
        q.cyl('walnut',0,.738,0,.24,.196,.19,10)
        q.cyl('penny',0,.849,0,.204,.246,.052,10)
        q.cyl('calf',0,.893,0,.06,.048,.057,9)
        return true
      }
    }
    if(/organ|piano/i.test(c.asset)&&(!courtMusic||solo!==c)){
      if(name==='anatomy_college')q.place(0,0,0,()=>prop(q,'specimenWall'),0,[w/2.91,.74,d/1.11])
      else if(name==='gorge_coach_inn'&&solo===c)recital(q,w,d)
      else counter(q,w,d,'nightJournal',courtMusic?'books':'parcel')
      return true
    }
    if(c===front&&worktops[name]){
      counter(q,w,d,...worktops[name])
      return true
    }
    if(/\.(lowTable|round4|square4)$/.test(c.asset)){
      const dining=clusters.filter(b=>b.at.y===c.at.y&&/\.(lowTable|round4|square4)$/.test(b.asset))
      const n=dining.indexOf(c)
      const setting=({
        tea_parlour:['tea','nightJournal','draught'],belfry_coffee_house:['tea','loosePage'],
        gavel_tea_room:['witness','tea'],gorge_coach_inn:['wine','nightJournal'],
        fogmoor_inn:['wine','contract'],fogmoor_club:['chips','playingFan'],
        vampire_salon:['wine','operaGlass'],bridge_rowhouse:['rareBooks','loosePage'],
        cliff_apartment:['nightJournal','lens'],arch_garret:['loosePage','rareBooks'],
        manor_lease:['wine','contract'],red_velvet_theater:['operaGlass','playingFan']
      })[name]
      if(!setting||n>=setting.length)return false
      const seat=n===0&&!/rowhouse|apartment|garret/.test(name)
      coffeeStand(q,w,d,setting[n],velvet.test(name)?'claret':clinic.test(name)?'chalk':'woad',seat)
      return true
    }
    if(name==='fogmoor_inn'&&c.asset.endsWith('.barrelRack')){
      q.place(0,0,.15*d,()=>prop(q,'decanter'),0,[w/2.25,.94,d/1.81])
      return true
    }
    if(name==='rail_station'&&c.asset.endsWith('.crateStack')){
      q.place(0,0,0,()=>prop(q,'luggage'),0,[w/1.49,1,d/.8])
      return true
    }
    if(stage&&c.asset.endsWith('.pewRow')){
      const [a,,b]=stage.outline
      const dx=(a.x+b.x)*.5-c.at.x,dz=(a.z+b.z)*.5-c.at.z
      gallerySeats(q,w,d,dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw)<0)
      return true
    }
    return false
  }
}

// 深木隔扇沿柜台背板生长。尖拱和黄铜小玫瑰呼应外墙的页岩窗套。
function tracery(p,w,d,formal,cold){
  const span=Math.min(2.93,w*.87),r=span*.23
  p.place(0,0,-d*.38,()=>{
    const mat=formal?'shale':'walnut'
    for(const x of [-2*r,0,2*r]){
      p.box(mat,x,1.04,0,.071,2.08,.107)
      p.box('penny',x,1.69,.012,.118,.087,.14)
    }
    for(const s of sides){
      const x=s*r
      for(const side of sides)p.curve(mat,5,t=>[x+side*r*(1-t*t),1.72+.48*t,0],.055)
      p.ring('penny',x,1.934,.029,Math.min(.14,r*.39),.023)
      p.box(cold?'chalk':'gilt',x,1.935,.035,.095,.095,.04,0,0,Math.PI/4)
      p.box('penny',x,1.69,.025,2*r,.039,.076)
    }
    p.box(mat,0,2.235,0,span,.078,.16)
  })
}

// 器物固定在 planV4 的家具实体上，避开操作面与装潢槽。只给实际所在层添局部陈设，
// 跨层剖切与标准家具交给统一装配器。上层未启用时不会露出悬浮的独立饰件。
function furnishedRoom(p,name){
  const {ctx,k}=p,{room}=ctx,plan=room.planV4
  const formal=court.test(name),red=velvet.test(name),cold=clinic.test(name)
  const library=/archive|book_street|detective|apartment|bridge_rowhouse|press|garret/.test(name)
  const finish=finishes(name)
  const stage=name==='red_velvet_theater'?plan.slabs.find(s=>s.kind==='stage'&&s.y===1.2):undefined
  const industrial=/rail_station|gaslamp_mains|cutler|boathouse|river_steps|oil_store/.test(name)
  const housing={
    bridge_rowhouse:['herringbone','plasterLime'],arch_garret:['darkWood','brick'],
    cliff_apartment:['parquet','plaster'],manor_lease:['parquet','wallpaper'],
    tea_parlour:['parquet','wainscot'],gorge_coach_inn:['cobble','plasterLime'],
    fogmoor_inn:['herringbone','wallpaper'],clocktower:['castIron','weatheredStone'],
    book_street:['laneBlackwell','plaster'],arch_market:['weatheredStone','brick']
  }[name]
  const current=plan.slabs.find(s=>s.floor===ctx.floor)??plan.slabs.find(s=>s.y===ctx.at?.y)??plan.slabs[0]
  const clusters=plan.clusters.filter(c=>c.at.y===current.y&&!c.feature&&!(stage&&c.asset.endsWith('.pewRow')))
  const focus=clusters.find(c=>c.workface)??clusters[0]
  let shelves=0
  assembleCityRoom(k,ctx,{
    ...finish,floor:housing?.[0]??(industrial?'wetCobble':finish.floor),
    wall:housing?.[1]??(formal?'blackwellShale':finish.wall),
    wardCurtains:name==='sanatorium',
    slabDetail(kit,s){
      if(stage&&stage.id===s.slabId)footlights(paint(kit,ctx),stage)
      if(s.y)return
      if(name==='red_velvet_theater'){
        // 沿楼池梯口外缘转向检票口的红绒带。
        kit.box('velvet',.88,.015,9.43,6.97,.025,2.26,0,0,0,0x852d43)
        for(const side of sides){
          for(const t of [.88,1.02])kit.box('linen',.88,.033,9.43+side*t,6.94,.009,.042,0,0,0,0xd2a361)
          kit.box('brocade',.88+side*2.63,.033,9.43,.86,.012,.86,0,.785,0,0xbb8343)
        }
      }
      if(name==='fogmoor_inn'){
        // 三瓣贝形毡，弧边与柜面相对，门内不再重复马厩的麻编条。
        kit.withTransform({x:0,y:.017,z:-4.54,scale:[1.56,.014,.94]},()=>{
          for(const s of [-1,0,1]){
            const z=s*.51,layer=s*.16
            kit.cylinder('linen',0,.04+layer,z,.58,.58,.64,16,0xb79b74)
            kit.cylinder('velvet',0,.84+layer,z,.543,.543,.71,16,0x414064)
            kit.cylinder('brocade',0,1.61,z,.137,.137,.68,8,0xb68849)
          }
        })
      }
    },
    feature:roomFeature(p,name,stage),
    // 随家具进入同一让视节点，基座、摆件和背饰一起隐去。
    clusterDetail(kit,c,w,d){
      if(!clusters.includes(c))return
      const p=paint(kit,ctx),item=c.asset.split('.').at(-1)
      if(library&&['scrollRack','shelfRow','drawerWall'].includes(item)&&shelves<4){
        const span=Math.min(w*.86,2.43)
        p.place(0,.28,d*.472,()=>bookBay(p,span,1.48,shelves++))
        p.box('penny',0,1.85,d*.39,span,.059,.16)
        if(p.lod&&w>2.12)p.ring('gilt',0,1.87,d*.47,.129,.022)
      }else if(red&&item==='organ'&&/theater|vampire_salon/.test(name)){
        // 沙龙风琴与剧场包厢的绒缦，琴键边保留可用的演奏空间。
        for(const s of sides){
          p.box('claret',s*w*.414,1.17,-d*.29,w*.137,2.21,.17,0,0,s*.073)
          p.box('gilt',s*w*.415,1.08,-d*.25,w*.17,.081,.25)
        }
        p.box('panel',0,2.15,-d*.27,w*.96,.156,.25)
        p.ring('penny',0,2.13,-d*.19,.148,.031)
      }else if(cold&&(name==='anatomy_college'?c.workface&&item==='glassCase':item==='dissectTable')){
        for(const s of sides)p.rod('shaft',[s*w*.412,.3,-d*.39],[s*w*.412,2.09,-d*.39],.033)
        p.box('shaft',0,2.07,-d*.39,w*.848,.071,.11)
        p.rod('penny',[0,2.07,-d*.39],[0,2.07,0],.052)
        p.cyl('surgical',0,1.99,0,.194,.296,.139,10)
      }else if(c===focus&&!stage&&!worktops[name]&&/drawerWall|grilleCounter|reception|shelfRow/.test(item)){
        tracery(p,w,d,formal,cold)
      }
    },
    trim:formal?'blackwellDampFoot':library||red?'wainscot':finish.trim,
    remap:{...finish.remap,slate:'blackwellRoofSlate',velvet:red?'velvet':cold?'paper':'velvet'}
  })
  if(stage&&roomVisible(ctx,stage.floor))operaDrapes(p,stage)
  commonCityFurniture(k,ctx)
  if(focus&&!['dark','pitch'].includes(ctx.lit)){
    const {x,y,z}=focus.at
    p.light('reading',[x,y+2.13,z],cold?0xbbf4ff:red?0xff9465:0xffcc89,.72,5.6,0,1,
      {kind:'room',pool:2.12,drop:2.13,slab:current.id,floor:current.floor})
  }
  return true
}
