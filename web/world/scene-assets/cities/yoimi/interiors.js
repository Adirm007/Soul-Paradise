import {assembleCityRoom, commonCityFurniture, roomVisible} from '../../building.js'
import {onSurface} from '../../layout.js'
import {kit, sides, half} from './materials.js'
import {prop, steam} from './props.js'
import {car} from './landmarks.js'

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

// 总站第一跨是检车线。横停的检修车按车窗分段，端部留出枕木、止挡和检修铃。
// 簇的 +Z 朝操作位，轨距按车轮接地点缩放；车顶取电弓收起，给 2.6 米夹层让高。
const tramModel='street.transitProp.tram'
const tramWidth=d=>Math.min(2.02,d*.87)
function inspectionTrack(k,c,w,d,ctx){
  if(c.feature!=='tram')return
  const g=kit(k,ctx),{b,r}=g
  const rail=tramWidth(d)*(ctx.motion||k.hasModel(tramModel)?1.154/2.598:.83/3.12)
  b('basalt',0,.022,0,w,.044,d)
  const count=Math.ceil(w/.43)
  for(let i=0;i<count;i++){
    const x=w*((i+.5)/count-.5)
    b('ink',x,.068,0,.156,.056,d*.94)
    if(g.fine)for(const side of sides)b('iron',x,.111,side*rail,.14,.042,.19)
  }
  for(const side of sides){
    const z=side*rail
    b('castIron',0,.127,z,w,.074,.093)
    b('mirrored',0,.166,z,w,.02,.09)
    b('curb',0,.067,side*d*.476,w,.127,.045*d)
    const end=-w*.5+.34
    r('castIron',[end-.21,.164,z],[end+.17,.61,z],.06)
    r('castIron',[end+.51,.164,z],[end+.17,.61,z],.06)
  }
  b('wine',-w*.5+.52,.572,0,.15,.21,d*.87)
  for(const z of [-.27,0,.27])b('rice',-w*.5+.604,.57,z*d,.034,.13,.18)
  // 轨间的检修沟独立于车体。枕木上加分段脚踏、工具托盘和扳杆。
  const gap=rail-.11
  // 静态预览沿用带轮的整车。实景用纵梁连接两副轮对，留出检修沟。
  const bogie=2
  if(ctx.motion)for(const side of sides){
    const x=side*bogie
    for(const i of sides){
      const axle=x+i*.536
      r('castIron',[axle,.427,-rail-.128],[axle,.427,rail+.128],.092)
      for(const s of sides){
        const z=rail*s
        r('castIron',[axle,.427,z-.081],[axle,.427,z+.081],.251)
        r('brass',[axle,.427,z-.099],[axle,.427,z+.099],.143)
      }
      b('wine',x,.494,i*gap*.592,1.34,.177,.191)
      for(const j of sides)b('brass',x+j*.389,.483,i*gap*.592,.059,.237,.218)
    }
    b('castIron',x,.617,0,.884,.092,gap*1.549)
    b('castIron',0,.714,side*gap*.67,5.85,.105,.136)
    for(const i of sides)b('brass',x+i*.361,.666,0,.039,.023,gap*1.477)
  }
  for(let i=-3;i<=3;i++){
    const x=i*.674
    b('castIron',x,.127,0,.65,.042,gap*2)
    for(const s of sides)b('brass',x,.159,s*gap*.914,.63,.025,.043)
    if(i===-1||i===2){
      b('wine',x,.163,0,.532,.029,gap*1.55)
      for(const s of sides)r('brass',[x+s*.116,.184,-gap*.572],[x+s*.116,.184,gap*.535],.025)
    }else for(let j=-2;j<=2;j++)b('cedarWood',x+.121*j,.161,0,.106,.024,gap*1.51)
  }
  if(!ctx.motion)return
  // 双端动力车之间拆开地板检修。两端各自让视，驾驶窗与受电弓随车体进退。
  for(const end of sides){
    roomUnit(g,c.id+'.coach.'+end,c.at,raw=>{
      const q=kit(raw,ctx)
      q.at(c.at.x,c.at.y,c.at.z,()=>q.at(bogie*end,0,0,()=>coachSection(q,-end),0,[1,1,.83]),c.yaw)
    })
  }
}

function coachSection(g,end){
  const {b,r,t,o}=g
  const span=2.09
  b('ink',0,.822,0,span,.116,1.87)
  b('tramGreen',0,1.089,0,span,.42,1.842)
  b('rice',0,1.589,0,span,.58,1.803)
  b('wine',0,1.927,0,span,.102,2.025)
  b('sumi',0,2.022,0,span,.096,1.745)
  for(const s of sides){
    for(const y of [1.021,1.274,1.886])b('mirrored',0,y,s*.928,span,.036,.038)
    for(const j of [-1,0,1]){
      const u=j*span/3,z=s*.926
      if(j===-end){
        b('wine',u,1.381,z,.625,.984,.064)
        b('screen',u,1.597,s*.968,.461,.428,.036)
        b('mirrored',u,.877,s*.993,.636,.043,.192)
        r('brass',[u+.245,1.12,s*.976],[u+.245,1.431,s*.976],.021)
      }else{
        b('ink',u,1.589,z,.595,.535,.053)
        b('screen',u,1.59,s*.957,.517,.465,.03)
        b('tramGreen',u,1.72,s*.977,.546,.034,.025)
      }
    }
  }
  b('ink',-end*span*.5,1.577,0,.068,.53,1.728)
  for(const j of [-1,0,1])b('screen',-end*(span*.5+.042),1.59,j*.555,.033,.462,.48)
  const x=end*span*.5
  b('ink',x,.845,0,.211,.136,1.97)
  for(const j of [-1,0,1]){
    b('tramGreen',x,1.585,j*.561,.078,.574,.559)
    b('screen',x+end*.041,1.592,j*.561,.042,.474,.467)
  }
  b('mirrored',x,1.276,0,.075,.049,1.853)
  for(const s of sides){
    r('ink',[x+end*.065,1.294,s*.393],[x+end*.065,1.608,s*.695],.015)
    b('wine',x+end*.024,1.101,s*.632,.065,.184,.184,Math.PI/4)
  }
  b('brass',x+end*.025,1.104,0,.079,.25,.25)
  t('brass',x+end*.064,1.106,0,.141,.028,0,half)
  o('candle',x+end*.065,1.106,0,.089,.121,.121)
  b('ink',x,1.969,0,.089,.205,.711)
  b('screen',x+end*.052,1.969,0,.024,.135,.615)
  b('mirrored',0,2.102,0,1.16,.068,.819)
  for(const s of sides){
    r('castIron',[0,2.127,0],[s*.57,2.247,0],.041)
    r('castIron',[s*.57,2.247,0],[0,2.366,0],.041)
  }
  b('mirrored',0,2.366,0,.091,.049,.922)
}

function tramBay(k,c,w,d,ctx){
  if(c.feature!=='tram')return false
  const g=kit(k,{}),{b,r,t}=g
  const width=tramWidth(d),length=Math.min(5.16,w*.68),height=Math.min(1.89,width*.99)
  const axle=.176,center=w*.045
  if(!ctx.motion&&k.hasModel(tramModel)){
    g.model(tramModel,{x:center,y:axle,z:0,yaw:half,w:width,h:height,d:length,
      remap:{timberFrame:'cedarWood',stainedAmber:'washiPanel'}})
    const top=height+axle
    for(const s of sides){
      r('castIron',[center,top,0],[center+s*.58,top+.13,0],.026)
      r('castIron',[center+s*.58,top+.13,0],[center,top+.26,0],.026)
    }
    b('mirrored',center,top+.26,0,.078,.039,.65)
  }else if(!ctx.motion){
    const sy=(height+.21)/5.18
    g.at(center,axle-.161*sy,0,()=>car(g,false),0,[length/8.36,sy,width/3.12])
  }
  const x=w*.5-.26,z=-d*.34
  g.c('castIron',x,.9,z,.05,.086,1.68,8)
  b('tramGreen',x,1.58,z,.4,.5,.14)
  for(const s of sides){
    t('brass',x,1.58+s*.115,z+.085,.083,.018)
    g.o(s>0?'lantern':'jade',x,1.58+s*.115,z+.085,.076,.076,.03)
  }
  return true
}

// 挂点自己绘制的门侧、横楣与吊饰各自跟随所在楼板退场。
function roomUnit(g,id,p,draw){
  const {ctx}=g
  if(!ctx.motion)return draw(g.k)
  const slab=ctx.room.planV4.slabs.find(s=>s.y===p.y&&s.kind!=='landing')
  ctx.motion({
    id:ctx.room.id+'.'+id,pivot:[0,0,0],draw,
    update(group){
      Object.assign(group.userData,{cutKind:'partition',slab:slab?.id,levelY:p.y})
    }
  })
}

// 町屋的障子格收在内门两侧，通行宽度和投影都沿用隔断的实体。
// 门楣细带在浴场换靛蓝、祭室换朱漆，洋馆以铸铁嵌条收口。
function roomRails(g,room,visible,western,accent){
  const trim=western?'castIron':'cedarWood'
  for(const [i,opening] of room.planV4.openings.entries()){
    const wall=room.partitions[i],{at,width}=opening
    if(!wall||!visible(at))continue
    const along=wall.axis==='x',coord=along?at.x:at.z
    const yaw=along?0:-half
    for(const side of sides){
      const edge=coord+side*width/2
      const span=Math.min(.64,side>0?wall.end-edge:edge-wall.start)
      if(span<.35)continue
      const x=side*(width+span)*.5
      const draw=k=>k.withTransform({...at,yaw},()=>{
        const frame=kit(k,g.ctx)
        frame.b(trim,x+side*span/2,1.11,0,.059,2.22,.19)
        frame.b(trim,x,.1,0,span,.19,.17)
        for(const face of sides){
          const z=face*.095
          if(!western)frame.b('linen',x,1.38,z,span,.99,.032)
          for(let j=0;j<=3;j++)frame.b(trim,x+(j/3-.5)*span,1.38,z*1.27,.032,1.07,.032)
          for(const h of western?[.86,1.9]:[.86,1.18,1.48,1.71,1.9])
            frame.b(trim,x,h,z*1.3,span+.04,.036,.037)
          frame.b(accent,x,.797,z*1.22,span,.07,.03)
        }
      })
      roomUnit(g,'koshi.'+i+'.'+side,at,draw)
    }
    roomUnit(g,'lintel.'+i,at,k=>k.withTransform({...at,yaw},()=>{
      const t=kit(k,g.ctx)
      for(const face of sides)t.b(accent,0,2.29,.114*face,width+.19,.083,.035)
    }))
  }
}

// 桌席在共享装配器分配的局部范围内绘制，+Z 留给工作面。
// 占地已扣过斜放余量，坐垫、长凳和托盘随所在楼层一起退场。
function parlour(g,key,w,d){
  const {b,c,t}=g
  const pad=(x,z,tone,size=.56)=>{
    const l=Math.min(size,w*.29,d*.242)
    b('ink',x,.067,z,l,.07,l)
    b(tone,x,.125,z,l+.008,.081,l+.008)
    for(const sign of sides)b('goldLeaf',x+sign*l*.39,.168,z,l*.023,.008,l*.78)
  }
  if(key==='rain_matcha_house'){
    // 雨巷：一人点茶，一人候茶。方炉嵌在竹席边的小板内。
    const r=Math.min(.3,w*.136,d*.14)
    b('cedar',0,.094,0,w*.86,.114,d*.52)
    b('ink',-w*.213,.167,0,r*2.34,.046,r*2.34)
    c('iron',-w*.213,.22,0,r,r*.7,.096,10)
    g.o('castIron',-w*.213,.337,0,r*.81,.165,r*.81)
    c('mirrored',-w*.213,.503,0,r*.54,r*.77,.046,12)
    t('ink',-w*.213,.453,0,r*.68,.018)
    b('bamboo',w*.18,.168,0,w*.36,.034,d*.38)
    for(const s of sides){
      c('rice',w*.18+s*w*.077,.243,0,.088,.061,.116,10)
      c('pine',w*.18+s*w*.077,.304,0,.077,.077,.008,10)
      pad(-s*w*.16,d*.372*s,s>0?'jade':'silk')
    }
    return
  }
  if(key==='step_sweet_tea'||key==='ryokan_cedar'){
    // 甘酒棚为赤毡长凳，杉汤旅舍为靠墙格栅背凳，空出放木桶的一端。
    const sweet=key==='step_sweet_tea',span=w*.9,z=-d*.18
    const depth=Math.min(.68,d*.45)
    for(const s of sides)b('ink',s*w*.34,.24,z,.13,.48,depth*.78)
    b('cedarWood',0,.472,z,span,.112,depth)
    if(sweet){
      b('wine',-w*.129,.552,z,span*.67,.054,depth+.032)
      prop(g,'sweets',w*.283,.53,z,Math.min(w*.23,depth*.93))
      if(d>1.46)pad(-w*.21,d*.251,'reed')
    }else{
      for(let j=-3;j<=3;j++)b('cedar',j*w*.129,.72,z-depth*.42,.061,.57,.082)
      b('ink',0,1.003,z-depth*.42,span,.103,.12)
      for(const s of sides)b('linen',s*w*.2,.585,z+.05,w*.32,.114,depth*.64)
      prop(g,'cedarPail',w*.31,.04,d*.28,Math.min(1.1,d*.53))
    }
    return
  }
  if(key==='ryokan_moon'){
    const radius=Math.min(w*.31,d*.243)
    c('ink',0,.247,0,radius*.18,radius*.6,.44,8)
    c('goldLeaf',0,.433,0,radius,radius*.99,.04,20)
    c('lacquer',0,.476,0,radius,radius,.054,20)
    prop(g,'sweets',0,.503,0,radius*1.13,-.23)
    pad(w*.23,d*.308,'petal')
    pad(-w*.321,-d*.17,'silk')
    return
  }
  if(key==='p.onsen_annex'){
    b('cedarWood',0,.33,-d*.163,w*.73,.61,d*.45)
    b('ink',0,.662,-d*.163,w*.8,.072,d*.49)
    const scale=Math.min(.77,w*.32,d*.39)
    prop(g,'oldMirror',-w*.113,.698,-d*.24,scale)
    prop(g,'combStand',w*.199,.698,-d*.139,scale*.62)
    pad(-w*.113,d*.212,'jade')
    return
  }
  const tea=key==='tea_house',a=w*.73,depth=d*.47
  if(tea)lowDesk(g,.43,a,depth)
  else{
    b('cedarWood',0,.487,0,a,.105,depth)
    for(const s of sides)b('ink',s*w*.268,.229,0,.108,.45,depth*.96)
  }
  prop(g,tea?'teaService':'writingSet',-a*.08,tea?.43:.54,0,Math.min(.83,a*.58,depth*.78))
  pad(w*.08,d*.364,tea?'wine':'silk')
  if(tea)pad(-w*.15,-d*.364,'jade')
}

function roomPiece(key,clusters,ctx){
  const instrument=c=>/\.organ$|\.piano\./.test(c.asset)
  const solo=clusters.find(instrument)
  const tea=clusters.find(c=>c.asset.endsWith('.lowTable'))
  return (k,c,w,d)=>{
    if(c.feature)return tramBay(k,c,w,d,ctx)
    const g=kit(k,{})
    // 长屋坡卖桶茶，沿原池槽的实体占地摆小木桶和出茶案。
    if(key==='slope_bath_stall'&&c.kind==='bath'){
      const tray=c.asset.endsWith('.cascadePool')
      const r=Math.min(w*.43,d*(tray?.28:.416))
      const z=tray?-d*.14:0
      k.cylinder('cedarWood',0,.322,z,r,r*.91,.637,16)
      for(const y of [.116,.51,.64])k.cylinder(y===.64?'wood':'bronze',0,y,z,r+.025,r+.025,.048,16)
      k.cylinder('water',0,.67,z,r*.89,r*.89,.014,16,0x9dcabe)
      if(tray){
        const depth=d*.218
        k.box('darkWood',0,.231,d*.345,w*.82,.452,depth)
        k.box('lacquerRed',0,.49,d*.345,w*.89,.072,depth+.032)
        prop(g,'teaService',0,.53,d*.345,Math.min(.77,w*.49,depth))
        for(const sign of sides){
          k.box('linen',sign*w*.338,.562,d*.345,w*.14,.067,depth*.78,0,sign*.1,0,0xffe1ad)
        }
      }else{
        k.rod('bamboo',[-r*.88,.71,z-r*.54],[r*.21,.739,z+r*.73],.031)
        k.cylinder('cedarWood',r*.24,.756,z+r*.71,.108,.09,.136,9)
      }
      return true
    }
    if(key==='grand_shrine'&&c.asset.endsWith('.offeringBox')){
      if(c.workface&&!c.at.y){
        prop(g,'handBasin',0,0,0,Math.min(1,w/1.97,d/1.28))
        return true
      }
      if(!c.workface){
        if(c.at.y>0||c.at.x<0)prop(g,'prayerBoard',0,0,0,Math.min(1,w/2.57,d/.48))
        else{
          g.b('cedarWood',0,.287,0,w*.92,.57,d*.82)
          g.b('ink',0,.597,0,w,.073,d)
          prop(g,'incense',0,.638,0,Math.min(.57,w*.46,d*.71))
        }
        return true
      }
    }
    if(instrument(c)){
      // 歌舞伎用三味线与扇架。兼容仍保存了多架琴的旧房间。
      if(c===solo&&key==='akamaku_theater'){
        g.b('ink',0,.11,0,w*.88,.22,d*.77)
        const scale=Math.min(.85,d*.62,w*.31)
        g.b('wine',-w*.19,.22+scale*.43,-.14*scale,.14,.86*scale,.115)
        prop(g,'shamisen',-w*.19,.22,0,scale)
        prop(g,'stageFan',w*.17,.22,0,scale*.77)
        return true
      }
      if(c===solo&&/shrine|priest|torii/.test(key))return false
      g.b('cedar',0,.487,0,w*.85,.97,d*.75)
      g.b('ink',0,.999,0,w*.93,.086,d*.81)
      for(const s of sides){
        g.b('darkWood',s*w*.205,.51,d*.383,w*.392,.79,.054)
        g.b('brass',s*w*.074,.51,d*.412,.058,.181,.052)
      }
      prop(g,/ryokan|sento/.test(key)?'combStand':'writingSet',0,1.042,0,Math.min(.8,w*.65,d*.68))
      return true
    }
    if(c.asset.endsWith('.lowTable')){
      if(c===tea)parlour(g,key,w,d)
      else{
        // 旧布局中的其余茶位改为等候座与寄物架。
        g.b('cedarWood',0,.278,-d*.13,w*.91,.48,d*.52)
        g.b('silk',-w*.16,.549,-d*.13,w*.51,.07,d*.51)
        prop(g,'strawBundle',w*.272,.52,-d*.13,Math.min(.49,w*.29,d*.44))
      }
      return true
    }
    if(key==='soba_shop'&&c.asset.endsWith('.square4')&&Math.min(w,d)>1.45){
      const top=.78
      g.b('cedarWood',0,top-.066,0,w*.72,.132,d*.55)
      for(const s of sides){
        g.b('ink',w*.27*s,top*.46,0,.096,top*.92,d*.49)
        g.b('cedar',0,.221,s*d*.396,w*.7,.443,d*.174)
        prop(g,'soba',s*w*.16,top,0,Math.min(.65,w*.26,d*.4),s*.24)
      }
      return true
    }
    return false
  }
}

function tatamiSeat(g,group,brocade,bath){
  const xs=group.solid.map(q=>q.x),zs=group.solid.map(q=>q.z)
  const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs)
  const {x,y,z}=group.at,hem=brocade?'wine':bath?'jade':'silk'
  const turn=w>d
  const across=turn?d:w,depth=turn?w:d,count=Math.max(1,Math.round(across/.88))
  const step=(across-.09)/count
  g.at(x,y,z,()=>{
    g.b('cedarWood',0,.011,0,across,.017,depth)
    for(let j=0;j<count;j++){
      const u=(j-(count-1)/2)*step
      g.b('tatami',u,.024,0,step-.012,.011,depth-.096)
      for(const sign of sides)g.b(hem,u+sign*(step*.5-.029),.033,0,.034,.009,depth-.096)
    }
  },turn?half:0)
}

// 装修槽和遮挡由共享装配器处理。城市小件系在玄关、已有群落和楼板坐标上，
// 避开上层剖切后会消失的家具，保留玄关内外两侧的通行净宽。
function planRoom(k,ctx,key) {
  const {room}=ctx,{slabs,door,clusters}=room.planV4
  const shrine=/shrine|priest|dojo|torii|hermitage/.test(key)
  const west=/western|villa|brick|tram|ocean|press|council|post_office/.test(key)
  const bath=/ryokan|onsen|bath_stall|sento/.test(key)
  const brocade=/theater|den|kimono|moon|matcha|tea_house/.test(key)
  const g=kit(k,ctx)
  assembleCityRoom(k,ctx,{
    feature:roomPiece(key,clusters,ctx),
    clusterBase:(raw,c,w,d)=>inspectionTrack(raw,c,w,d,ctx),
    slabDetail(raw,surface){
      if(key==='tram_line'&&!surface.y){
        // 车体让视时，独立的试铃架仍固定在检修槽的止轮器内侧。
        const pit=clusters.find(c=>c.feature==='tram')
        const draw=raw=>raw.withTransform({...pit.at,yaw:pit.yaw},()=>{
          const x=-(pit.solid[2].x-pit.solid[0].x)*.5+.54
          raw.box('castIron',x,.149,0,.683,.167,1.49)
          for(const s of sides){
            raw.box('lacquerRed',x,.846,s*.598,.098,1.447,.104)
            raw.rod('brass',[x,.25,s*.598],[x,.688,s*.296],.038)
          }
          raw.box('darkWood',x,1.604,0,.139,.142,1.416)
          raw.cylinder('brass',x,1.31,0,.119,.327,.481,12)
          raw.ring('bronze',x,1.082,0,.328,.049,Math.PI/2)
          raw.ball('castIron',x,1.032,0,.088,.103,.088)
          raw.rod('ropeHemp',[x,1.035,0],[x,.497,-.31],.025)
        })
        if(pit&&ctx.motion)ctx.motion({id:pit.id+'.testBell',pivot:[0,0,0],draw,update(group){
          Object.assign(group.userData,{cutKind:'partition',slab:surface.slabId,levelY:surface.y})
        }})
        else if(pit)draw(raw)
      }
      if(west||!g.lod)return
      const slab=slabs.find(s=>s.id===surface.slabId)
      if(!slab)return
      const deck=kit(raw,ctx)
      for(const group of clusters){
        if(group.at.y!==surface.y||group.feature||!group.solid.length)continue
        if((group.kind==='sleep'||group.asset.endsWith('.lowTable'))&&onSurface(slab,group.at))
          tatamiSeat(deck,group,brocade,bath)
      }
    },
    style:west?'timber':'shoji',wall:west?'plasterLime':'washiPanel',
    trim:shrine?'lacquerRed':west?'darkWood':brocade?'lacquer':'cedarWood',
    floor:key==='tram_line'?'terrazzo':west?'parquet':bath?'boardwalk':'yoimiFloorTatamiEdge',
    upper:west?'parquet':bath?'cedarWood':'tatami',
    metal:shrine||brocade?'gold':west?'castIron':'bronze',window:west?'glassWindow':'paperWindow',
    runner:shrine?0xaa3628:brocade?0x883451:bath?0x337772:west?0x644a56:0x354965
  })
  commonCityFurniture(k,ctx)
  const visible=p=>slabs.some(s=>s.y===p.y&&roomVisible(ctx,s.floor)&&
    (s.y<2.35||s.floor===ctx.floor))
  if(g.lod)roomRails(g,room,visible,west,west?'brass':shrine?'vermilion':bath?'silk':brocade?'wine':'ink')
  if(visible(door.inside)) {
    const {x,y,z}=door.inside
    g.at(x,y,z,()=>{
      g.b(west?'terrazzo':bath?'boardwalk':'yoimiFloorTatamiEdge',0,.009,-.05,1.32,.016,.79)
      for(const a of sides){
        g.b(west?'brass':shrine?'vermilion':'ink',0,.023,a*.35-.05,1.36,.012,.038)
        if(bath)for(let j=0;j<3;j++)g.b('cedar',a*(.11+j*.208),.034,-.05,.156,.028,.65)
      }
    },door.facing)
    if(!west&&g.lod)roomUnit(g,'furin',door.inside,k=>{
      const t=kit(k,ctx)
      t.at(x,y,z,()=>prop(t,'furin',.68,2.53,-.36,.56),door.facing)
    })
  }
  for(const group of clusters){
    const {at:p,yaw,kind}=group
    if(!visible(p)||group.feature)continue
    if(kind==='bath'&&bath)steam(g,p.x,p.y+.67,p.z,key==='ryokan_moon'?1.21:.65)
    if(!g.lod)continue
    if(key==='grand_shrine'&&group.workface&&group.asset.endsWith('offeringBox')){
      roomUnit(g,'purification.'+group.id,p,k=>k.withTransform({...p,yaw},()=>{
        const t=kit(k,ctx)
        t.b('vermilion',0,2.81,0,2.39,.14,.24)
        for(const side of sides)t.c('wine',side*1.07,1.42,0,.07,.097,2.85,8)
        prop(t,'sacredRope',0,2.79,.15,.73)
        t.c('goldLeaf',0,2.1,0,.09,.2,.31)
        t.r('reed',[0,2.78,0],[0,2.22,0],.027)
      }))
    }
  }
}
function furnish(raw,ctx,key) {
  if(ctx.room?.planV4)return planRoom(raw,ctx,key)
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
