import {assembleCityRoom, commonCityFurniture} from '../../building.js'
import {kit, sides, half} from './materials.js'
import {prop, steam} from './props.js'

// 蓝图分室顺序。@ 为室内套件，+ 为案上小物。独立包间有各自的茶食或伎艺。
const fittings={
  grand_shrine:'sunShrine handBasin stage offeringBox prayerBoard @archive',
  tram_line:'timetable clockCase',
  town_council:'@reception +writingSet clockCase @refectory @archive',
  priest_manor:'+writingSet +clock @archive gohei mothScreen incenseDesk sunShrine @cabinet.t2',
  exorcist_dojo:'+writingSet bladeRack @archive gohei +teaService @refectory @cabinet.t2 +judgeScales @daybed',
  ryokan_moon:'front handBasin +teaService dressing moonBed petalBed',
  ryokan_cedar:'prayerBoard handBasin dressing +sweets reedBed moonBed',
  public_sento:'front dressing +teaService @cedarBath reedBed @cabinet.t2',
  soba_shop:'noodleRack +soba +sake +charcoal front strawBundle +soba @cabinet.t2',
  tea_house:'+teaService @hearth +sweets +charcoal dressing strawBundle @kotatsu +teaService',
  western_clockshop:'clockCase +balanceWheel @cabinet.t2 @reception +writingSet +clock @archive',
  lantern_atelier:'foldingFrame +writingSet @archive front +silkRolls lampStand @cabinet.t2',
  bamboo_smith:'@hearth bladeRack',
  umbrella_shop:'parasols +silkRolls',
  hanafuda_den:'front +hanafuda +sake +judgeScales @archive lampStand +writingSet @cabinet.t2',
  akamaku_theater:'front stage +sake +stageFan shamisen oldMirror +teaService dressing',
  curio_blackmarket:'@cabinet.t2 +judgeScales +teaService @archive oldMirror mothScreen',
  moth_hermitage:'mothScreen incenseDesk',
  ocean_office:'front +writingSet +buoy @cabinet.t2 timetable +judgeScales @archive +clock',
  slope_evening_press:'@archive +writingSet',
  post_office:'front @archive',
  yokocho_izakaya:'prayerBoard barrels +sake +charcoal +soba @cabinet.t2',
  harbor_fishcake:'+soba +charcoal',
  pier_customs_shed:'+judgeScales +writingSet',
  seaside_tea_booth:'+teaService +sweets',
  tram_ticket_house:'timetable front',
  brick_bakery_yoimi:'+sweets @hearth',
  sake_barrel_shop:'barrels +sake',
  oilpaper_umbrella:'parasols foldingFrame',
  rain_matcha_house:'+sweets +teaService',
  kimono_draper:'dressing +silkRolls',
  antique_appraiser:'oldMirror +judgeScales',
  incense_booth:'incenseDesk @apothecary',
  talisman_stationer:'+writingSet @archive',
  slope_bath_stall:'+teaService +charcoal',
  torii_amulet_stall:'gohei prayerBoard',
  step_sweet_tea:'+sake +sweets',
  lantern_chandler_yoimi:'lampStand foldingFrame',
  shrine_treasury:'prayerBoard offeringBox',
  ridge_lantern_post:'lampStand +incense',
  bamboo_watch_hut:'bladeRack +writingSet',
  'p.longhouse_room':'+teaService @kotatsu +writingSet +soba reedBed dressing moonBed @archive',
  'p.machiya':'@kotatsu +teaService +writingSet +sake petalBed @archive',
  'p.concession_villa':'@refectory @daybed +writingSet +teaService @daybed clockCase petalBed @archive',
  'p.onsen_annex':'+sweets @kotatsu +writingSet +teaService moonBed @archive'
}

// 离线资产索引沿用三个服务挂点，实际建造读取场景传入的全套工作面。
const preview={
  "grand_shrine":[["净手钵",-14,0,0,-13,0],["参拜殿",-3,0,2,-3,3],["签文阁",6,3,-14,6,-13]],
  "priest_manor":[["访客名帖",-3,0,2,-3,3],["历法桌",11,0,-6,12,-6],["家传仪具",-6,3,-13,-6,-12]],
  "exorcist_dojo":[["报名册",3,0,2,3,3],["试刀台",-14,0,-9,-13,-9],["除厄考席",-6,3,-13,-6,-12]],
  "ryokan_moon":[["前台",-4,0,0,-4,1],["露天汤口",-10,0,-12,-10,-11],["月见榻",6,3,-12,6,-11]],
  "ryokan_cedar":[["木牌柜",-3,0,10,-3,9],["杉汤阀",-9,0,-10,-9,-9],["草席铺",-5,3,-10,-5,-9]],
  "soba_shop":[["荞麦案",-3,0,2,-3,3],["兑餐台",-7,0,-13,-7,-12],["窗边席",5,3,-13,5,-12]],
  "western_clockshop":[["洋钟柜",-3,0,2,-3,3],["维修桌",12,0,-3,13,-3],["齿轮匣",-7,3,-13,-7,-12]],
  "lantern_atelier":[["竹骨架",-3,0,2,-3,3],["糊纸案",-12,0,-7,-11,-7],["家纹灯架",5,3,-12,5,-11]],
  "hanafuda_den":[["取筹柜",-3,0,2,-3,3],["花札席",-12,0,-6,-11,-6],["记分台",5,3,-10,5,-9]],
  "akamaku_theater":[["票根箱",-3,0,2,-3,3],["赤幕舞台",-15,0,-7,-14,-7],["帘后包间",6,3,-13,6,-12]],
  "curio_blackmarket":[["器物箱",-3,0,2,-3,3],["秤面判官祭案",-9,0,-12,-9,-11],["旧镜柜",-6,3,-12,-6,-11]],
  "yokocho_izakaya":[["接单板",-3,0,2,-3,3],["酒樽",-15,0,0,-14,0],["夜行众席",6,3,-11,6,-10]],
  "p.longhouse_room":[["会客厅",3,0,2,3,3],["起居间",-10,0,-5,-9,-5],["卧房",-4,3,-9,-4,-8]],
  "p.machiya":[["会客厅",-3,0,10,-3,9],["起居间",-11,0,-7,-10,-7],["卧房",-5,3,-10,-5,-9]],
  "p.concession_villa":[["会客厅",-3,0,2,-3,3],["起居间",13,0,-6,12,-6],["卧房",-4,3,-11,-4,-10]],
  "p.onsen_annex":[["会客厅",-3,0,11,-3,10],["起居间",-7,0,-11,-7,-10],["卧房",9,3,-11,9,-10]],
}
export const zones={},models={}
for(const [key,points] of Object.entries(preview)) {
  models[key+'.i.main']=build
  zones['mdl.yoimi.'+key+'.i.main']=points.map(([label,x,y,z,u,v],i)=>({
    id:key+'.zone.'+i,label,at:[x,y,z],front:[u,y,v],level:y/3
  }))
}

function lowDesk(g,h=.45,w=2.19,d=1.09) {
  for(const s of sides) {
    g.b('ink',s*w*.39,(h-.11)/2,0,.127,h-.11,d*.79)
    g.b('goldLeaf',s*w*.39,.09,0,.135,.041,d*.8)
  }
  g.b('wine',0,h-.062,0,w,.124,d)
  g.b('mirrored',0,h-.069,0,w+.012,.019,d+.012)
}

function futon(g,item) {
  const cloth=item==='petalBed'?'petal':item==='reedBed'?'reed':'silk'
  g.b('rice',0,.12,0,2.23,.223,1.16)
  g.o('mulberry',-.83,.295,0,.21,.144,.44)
  g.b(cloth,.24,.303,0,1.76,.211,1.18)
  g.b('rice',-.51,.415,0,.25,.044,1.17)
  for(const s of sides) g.b('goldLeaf',.32,.417,s*.45,1.39,.021,.031)
  if(cloth!=='reed') {
    g.c('mulberry',.44,.418,0,.272,.272,.021,24)
    g.c(cloth,.368,.429,0,.239,.239,.013,24)
  }
}

function stage(g,shrine) {
  g.b('ink',0,.116,0,2.29,.232,1.16)
  for(let i=-4;i<=4;i++) {
    g.b(shrine?'vermilion':'wine',i*.234,1.32,-.43,.237,2.18,.088,0,(i%2)*.34)
  }
  for(const s of sides) {
    g.b('ink',s*1.057,1.37,-.41,.115,2.31,.18)
    g.b('goldLeaf',s*1.057,2.197,-.41,.13,.176,.2)
    if(shrine) prop(g,'gohei',s*.878,.23,.17,.61)
  }
  g.b('cedar',0,2.424,-.421,2.33,.119,.235)
  if(shrine) {
    g.o('goldLeaf',0,1.572,-.32,.553,.553,.049)
    g.t('mirrored',0,1.572,-.28,.612,.027)
    prop(g,'sacredRope',0,2.35,-.201,.545)
    prop(g,'offeringBox',0,.23,.161,.736)
  } else {
    prop(g,'stageFan',.235,.551,0,.959)
    prop(g,'shamisen',-.689,.23,.191,.911)
    g.b('ink',.235,.384,0,.38,.31,.29)
  }
}

function station(g,item,fit) {
  if(item.startsWith('@')) return fit('interior.'+item.slice(1))
  if(item.startsWith('+')) {
    const name=item.slice(1),h=/judge|balance|clock|writing/.test(name) ? .819:.47
    lowDesk(g,h)
    prop(g,name,0,h,0,.89)
    if(/sake|teaService|soba|sweets/.test(name)) {
      for(const s of sides) {
        g.b('mulberry',s*.827,h+.015,0,.28,.027,.61)
        for(const offset of sides) g.b('ink',s*.827+offset*.026,h+.033,0,.016,.018,.56)
      }
    }
  } else if(item.endsWith('Bed')) futon(g,item)
  else switch(item) {
    case 'stage': case 'sunShrine': stage(g,item==='sunShrine'); break
    case 'front':
      g.b('cedar',0,.379,0,2.14,.758,.86)
      for(let i=-8;i<=8;i++) g.b('ink',i*.119,.36,.451,.045,.682,.049)
      g.b('wine',0,.811,0,2.29,.111,1.12)
      prop(g,'writingSet',-.286,.87,0,.78)
      prop(g,'combStand',.653,.87,0,.56)
      break
    case 'lampStand':
      g.b('ink',0,.097,0,2.25,.194,.95)
      for(let i=-1;i<=1;i++) {
        const h=i?1.16:1.67,x=i*.71
        g.c('wine',x,.195+h*.26,0,.051,.079,h*.53)
        g.c(i?'lantern':'screen',x,.195+h*.75,0,.255,.255,h*.49,12)
        for(const q of [.51,.75,1]) g.t('ink',x,.195+h*q,0,.256,.021,half)
        g.c('ink',x,.221+h,0,.082,.329,.113,8)
      }
      break
    case 'incenseDesk':
      lowDesk(g,.65)
      prop(g,'incense',0,.65,0,1.13)
      for(const s of sides) prop(g,'gohei',s*.8,.65,0,.64)
      break
    case 'parasols':
      g.b('ink',0,.165,0,2.08,.33,.74)
      for(let i=-2;i<=2;i++) prop(g,'borrowedUmbrella',i*.408,.33,0,.68+i*.054)
      break
    case 'timetable':
      prop(g,'stationSign',-.59,0,0,.757)
      prop(g,'clockCase',.491,0,0,.955)
      break
    case 'barrels':
      for(const s of sides) {
        g.c('reed',s*.537,.55,0,.487,.468,1.1,16)
        for(const y of [.186,.945]) g.t('ink',s*.537,y,0,.476,.037,half)
        g.b('rice',s*.537,.55,.48,.438,.532,.04)
        g.b('wine',s*.537,.55,.51,.245,.245,.024,0,0,Math.PI/4)
      }
      prop(g,'sake',-.521,1.1,0,.732)
      break
    case 'dressing':
      lowDesk(g,.57)
      prop(g,'silkRolls',-.499,.57,0,.89)
      prop(g,'combStand',.519,.57,0,.812)
      break
    case 'handBasin': prop(g,item,0,0,0,[1,.95,.803]); break
    case 'prayerBoard':
      prop(g,item,0,0,0,.9)
      // 杉汤寄牌柜朝向街门，内侧也挂一排浴签。
      for(let i=-3;i<=3;i++) {
        g.b('reed',i*.259,1.067,-.086,.174,.637,.047,0,0,i*.018)
        g.b('wine',i*.259,1.162,-.118,.104,.104,.019,0,0,Math.PI/4)
      }
      g.b('ink',0,1.71,0,2.303,.097,.358)
      break
    default: prop(g,item,0,0,0,.96)
  }
  return true
}

// 池底的实心石台与 bath.0 完全等宽等深。围石、竹篱、出水口均向池内收。
function pool(g,key,w,d) {
  const stone=key==='ryokan_moon'||key==='p.onsen_annex',moon=key==='ryokan_moon'
  const edge=stone ? .573:Math.min(.207,w*.096),h=stone ? .36:.529
  const a=w/2,b=d/2
  g.b(stone?'rain':'ink',0,.092,0,w,.184,d)
  g.b('seabed',0,h/2+.03,0,w-edge,h-.08,d-edge)
  g.b('bath',0,h,0,w-edge*1.52,.042,d-edge*1.52)
  if(stone) {
    for(const s of sides) {
      // 石块分列长边和短边，转角不重复落石。
      for(const cross of [true,false]) {
        const span=cross?w:d-2*edge,n=Math.ceil(span/.66),step=span/n
        for(let i=0;i<n;i++) {
          const u=(i+.5)*step-span/2
          const x=cross?u:s*(a-edge/2),z=cross?s*(b-edge/2):u
          const high=.21+.03*Math.sin(i*5+s)
          g.b('ashlar',x,.244,z,cross?step-.012:edge,.182,cross?edge:step-.012)
          g.o(i%3?'curb':'rain',x,.334,z,cross?step*.49:edge*.491,high,cross?edge*.491:step*.49)
          if(i%3===1) g.o('lichen',x,.31+high,z,.145,.043,.167)
        }
      }
    }
    if(moon) {
      // 竹篱、苔石灯及手桶同处池台，不占北侧干板。
      for(let i=-7;i<=7;i++) {
        const z=i*(d-.47)/14,y=1.303+.048*Math.sin(i)
        g.c('jade',-a+.111,y,z,.095,.097,2*y-.714,8)
        for(const dy of [.82,1.54,2.025]) g.c('reed',-a+.111,dy,z,.102,.103,.039,8)
      }
      for(const dy of [.89,1.74]) g.b('cedar',-a+.226,dy,0,.078,.068,d-.139)
      const x=-a+1.16,z=-b+.394
      g.c('ashlar',x,.785,z,.151,.23,.637,8)
      g.b('curb',x,1.112,z,.57,.138,.56)
      g.b('candle',x,1.355,z,.328,.367,.328)
      for(const dx of sides) for(const dz of sides) g.b('rain',x+dx*.191,1.36,z+dz*.191,.068,.419,.068)
      g.c('sumi',x,1.693,z,.111,.38,.309,6)
      g.o('curb',x,1.91,z,.094,.116,.094)
      g.light([x,1.35,z],0xffbd71,1.16,4.63,{kind:'paper',pool:2.7})
      prop(g,'cedarPail',a-.313,.515,-b+1.36,.72)
    }
  } else {
    // 町屋、钱汤和杉之汤保留各自桶宽。每道压条与板缝按实际周长放样。
    for(const s of sides) for(const cross of [true,false]) {
      const span=cross?w:d-2*edge,n=Math.ceil(span/.222)
      for(let i=0;i<n;i++) {
        const u=(i+.5)*span/n-span/2
        g.b(i%4?'cedar':'reed',cross?u:s*(a-edge/2),.339,cross?s*(b-edge/2):u,
          cross?span/n-.006:edge,.572,cross?edge:span/n-.006)
      }
      for(const dy of [.232,.524,.632]) g.b(dy>.62?'reed':'mirrored',cross?0:s*(a-edge/2),
        dy,cross?s*(b-edge/2):0,cross?span:edge,.042,cross?edge:span)
    }
  }
  if(stone&&g.fine) {
    for(let i=0;i<22;i++) {
      const a0=i*2.4,px=Math.sin(a0)*(a-edge-.14),pz=Math.cos(a0)*(b-edge-.12)
      g.b('ripple',px,h+.027,pz,.121+(i%3)*.081,.008,.023,0,Math.sin(i)*.32)
      if(i%3===0) g.o('blossom',px+.079,h+.033,pz+.075,.068,.013,.036)
    }
  }
  const x=a*.46,z=-b+edge*.53
  g.c('jade',x,.873,z,.069,.081,.829)
  g.r('reed',[x,1.253,z],[x,1.142,z+.543],.081)
  g.c('ripple',x,(1.145+h)/2,z+.543,.047,.032,1.145-h,10)
  for(const r of [.103,.197]) g.t('ripple',x,h+.026,z+.543,r,.009,half)
  steam(g,-a*.273,h+.065,0,Math.min(.49,a*.282))
  if(w>3.8) steam(g,a*.313,h+.068,b*.149,.38)
}

// 附件逐一依照实册放置。两片坐垫分别占用低案前后的独立包围盒。
function bathFixture(g,key,solid) {
  const {x,y,z,halfX:a,halfZ:b,source}=solid
  g.at(x,y,z,()=>{
    if(source==='bath.0') return pool(g,key,2*a,2*b)
    if(key==='ryokan_moon') {
      if(source==='bath.1') prop(g,'combStand',0,0,0,1.08)
      if(source==='bath.2') {
        g.b('silk',0,.041,0,2*a,.082,2*b)
        // 模型高度含茶杯，桌板位于模型本地 y=.4215。
        const top=.082+.4215*.474/.528
        g.model('interior.kotatsu',{y:.082,w:2.09,h:.474,d:1.681},()=>lowDesk(g,top,2.09,1.681))
        prop(g,'sweets',-.238,top,.016,.614)
        prop(g,'sake',.345,top,.177,.471)
      }
      if(source==='bath.3'||source==='bath.4') {
        g.b('wine',0,.089,0,2*a,.178,2*b)
        g.b('petal',0,.181,0,2*a-.066,.022,2*b-.066)
      }
      if(source==='bath.5') prop(g,'bonbori',0,0,0,[.506,.828,.7])
    } else if(key==='ryokan_cedar') {
      if(source==='bath.1') prop(g,'bathStool',0,0,0,[.88,1,.68],half)
      if(source==='bath.2') {
        g.b('ashlar',0,.143,0,2*a,.286,2*b)
        prop(g,'bamboo',0,.282,0,[.23,.34,.42])
      }
      if(source==='bath.3') {
        g.b('cedar',0,.053,0,2*a,.106,2*b)
        for(let i=-1;i<=1;i++) prop(g,'cedarPail',i*.87,.106,0)
      }
    } else if(key==='p.onsen_annex') {
      if(source==='bath.1') prop(g,'bathStool',0,0,0)
      else prop(g,'cedarPail',0,0,0,1.19)
    } else prop(g,'cedarPail',0,0,0,source==='bath.1' ? .537:.63)
  })
  return true
}

// 畳敷き。交替铺成纵横两组，留出四周木缘、入口和回廊，避开梯段投影。
function mats(g,room,area) {
  const {x0,x1,z0,z1,y,name}=area
  if(!/客|茶|憩|房|席|寝|榻|座|书|起居|上厅|正厅|演习|静祷|议事|包厢|膳间|阁间|食厅|拜殿|礼拜/.test(name)) return
  const x=(x0+x1)/2,z=(z0+z1)/2
  const cols=Math.min(5,Math.floor((x1-x0-1.2)/1.82))
  const rows=Math.min(4,Math.floor((z1-z0-1.2)/1.82))
  const holes=[...room.stairs.flatMap(s=>s.runs),...room.corridors.filter(c=>c.y===y)]
  for(const s of room.solids) if(s.kind==='fixture'&&s.y===y)
    holes.push({x0:s.x-s.halfX,x1:s.x+s.halfX,z0:s.z-s.halfZ,z1:s.z+s.halfZ})
  for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
    const u=x+(i-(cols-1)/2)*1.82,v=z+(j-(rows-1)/2)*1.82
    if(holes.some(a=>u+.93>a.x0&&u-.93<a.x1&&v+.93>a.z0&&v-.93<a.z1)) continue
    g.at(u,y,v,()=>{
      for(const s of sides) {
        const dx=.455*s
        const plain=()=>{
          g.b('reed',dx,.002,0,.902,.004,1.812)
          for(const t of sides) g.b('silk',dx+t*.42,.005,0,.043,.002,1.81)
        }
        if(g.fine) g.model('interior.tatami',{x:dx,w:.902,d:1.812,h:.006},plain)
        else plain()
      }
    },(i+j)%2?half:0)
  }
}

function lintels(g,room,shrine,western) {
  if(western) return
  for(const wall of room.partitions) for(const {center,width} of wall.openings) {
    const along=wall.axis==='x',x=along?center:wall.at,z=along?wall.at:center
    // 拉门收在两侧。门楣外悬短暖帘，最低边仍高于 2.2 米。
    g.at(x,wall.y,z,()=>{
      const span=width/2
      for(const s of sides) {
        const depth=s*.237
        g.b(shrine?'vermilion':'cedar',0,2.612,depth,width+.24,.131,.106)
        for(const t of sides) g.b('goldLeaf',t*span,2.613,depth,.08,.143,.126)
        if(shrine) prop(g,'sacredRope',0,2.601,depth+s*.077,[width/4,.312,.53])
        else if(g.lod) {
          g.at(0,2.606,depth+s*.074,()=>{
            prop(g,'noren',0,0,0,[width*.287,.338,.49])
          },s<0?Math.PI:0)
        }
      }
    },along?0:-half)
  }
}

function entrance(g,surface,shrine) {
  if(surface.floor!==0) return
  const {x,z}=g.ctx.room.door
  g.b('rain',x,.021,z-.74,2.124,.033,1.19)
  for(let i=-4;i<=4;i++) g.b('cedar',x+i*.229,.043,z-.811,.184,.02,.76)
  for(const side of sides) g.b(shrine?'vermilion':'ink',x,.043,z-.741+side*.505,2.127,.024,.086)
}

// 榻前祭席与两列悬灯只占拜殿的挑空区。
function shrineCanopy(g,room) {
  const {x,z}=room.zones.find(q=>q.roomId===room.subRooms[0].id).at
  g.at(x,0,z,()=>{
    g.b('ink',0,2.721,0,5.56,.182,.374)
    g.b('vermilion',0,2.863,0,5.94,.132,.435)
    for(const s of sides) {
      g.b('vermilion',s*1.022,2.53,-.028,.14,.245,.169)
      g.b('goldLeaf',s*2.612,2.85,0,.126,.331,.46)
      for(const t of sides) {
        const dx=s*(1.986+t*.392)
        g.c('goldLeaf',dx,2.585,0,.056,.039,.23,8)
        g.c('screen',dx,2.387,0,.188,.188,.342,10)
        for(const h of [2.201,2.563]) g.c('wine',dx,h,0,.17,.17,.052,10)
      }
      const u=s*.742
      g.b('wine',u,.009,3.64,1.44,.009,5.82)
      for(const t of sides) g.b('goldLeaf',u+t*.621,.018,3.64,.047,.008,5.804)
      for(let i=0;i<5;i++) {
        const v=1.42+i*1.102
        g.t('goldLeaf',u,.019,v,.316,.014,half)
        for(let j=0;j<6;j++) {
          const a=j*Math.PI/3
          g.b('mulberry',u+Math.sin(a)*.161,.019,v+Math.cos(a)*.161,.051,.009,.223,0,a)
        }
      }
    }
  })
}

function furnish(raw,ctx,key) {
  const g=kit(raw,ctx),{room}=ctx,items=fittings[key].split(' ')
  if(!room) {
    if(!station(g,items[0],()=>false)) prop(g,'writingSet',0,0,0)
    return
  }
  const shrine=/shrine|priest|dojo|torii|hermitage/.test(key)
  const western=/western|villa|brick|tram|ocean/.test(key)
  const bath=room.solids.some(s=>s.source==='bath.0')
  const red=/theater|den|izakaya|lantern|soba/.test(key)
  const luxurious=/moon|annex|kimono|matcha|tea_house/.test(key)
  assembleCityRoom(raw,ctx,{
    style:western?'timber':'shoji',wall:western?'plaster':'shoji',trim:shrine?'lacquer':western?'darkWood':'cedarWood',
    floor:western?'herringbone':bath?'cedarWood':shrine?'darkWood':'wood',upper:western?'herringbone':'cedarWood',
    metal:shrine||luxurious?'gold':'bronze',window:western?'glassWindow':'paperWindow',
    runner:shrine?0xa33120:red?0x842138:luxurious?0xa16074:bath?0x316764:western?0x604757:0x344265,
    surface:b=>entrance(g,b,shrine),
    decorate:area=>{if(!western) mats(g,room,area)},
    fixture:s=>bathFixture(g,key,s),
    zone({area,fit,zone}) {
      const item=items[room.subRooms.indexOf(area)]
      if(item==='lampStand'||item==='sunShrine') {
        const {x,y,z}=zone.at
        g.light([x,y+1.52,z],0xffa760,1.19,6,{kind:'paper',pool:2.31})
      }
      return item&&station(g,item,fit)
    }
  })
  lintels(g,room,shrine,western)
  if(key==='grand_shrine') shrineCanopy(g,room)
  commonCityFurniture(raw,ctx)
}

export function fitShell(k,key,ctx) { furnish(k,ctx,key) }
export function build(k,ctx) {
  const id=ctx.room?.model??ctx.hookId??ctx.id
  furnish(k,ctx,id.slice('mdl.yoimi.'.length,-'.i.main'.length))
}
