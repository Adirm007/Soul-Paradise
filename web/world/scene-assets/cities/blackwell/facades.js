import { paint, repeat, sides, slug } from './materials.js'
import { prop } from './props.js'
import { vault } from './landmarks.js'
const {PI,sin,cos}=Math
const fronts={
  sanatorium:[18,15,4,'bone','ward','shadeLamp'],
  throat_altar:[10,11,2,'coal','shut','tongue'],
  judges_court:[18,15,3,'key','court','gavel'],
  nobles_assembly:[16,12,3,'arch','manor','candelabra'],
  book_street:[19,13,3,'brick','books','rareBooks'],
  sealed_archive:[15,14,4,'pier','glass','doubleCase'],
  arch_market:[17,15,2,'pier','market','contraband'],
  red_velvet_theater:[18,16,4,'pier','marquee','playbill'],
  fogmoor_club:[16,13,3,'coal','cards','oddsBoard'],
  detective_agency:[10,11,2,'brick','study','fogCamera'],
  vampire_salon:[14,14,3,'coal','lancet','mirror'],
  relic_appraisal:[10,9,2,'key','vault','reliquary'],
  lamplighters:[12,13,2,'pier','utility','valve'],
  fogmoor_inn:[14,14,4,'brick','inn','luggage'],
  blackwater_press:[13,13,3,'brick','press','playbill'],
  post_office:[12,11,2,'arch','postal','letterBox'],
  cold_parish:[13,16,3,'arch','parish','candelabra'],
  coroner:[11,14,2,'pier','clinic','trolley'],
  tea_parlour:[12,11,2,'lintel','parasol','tea'],
  rail_station:[19,16,3,'brick','rail','timetable'],
  gaslamp_mains:[16,15,2,'pier','mains','gauge'],
  spire_lamp_depot:[13,12,2,'pier','utility','soulLamp'],
  belfry_coffee_house:[14,11,3,'brick','coffee','tea'],
  barrister_chambers:[14,12,3,'key','chambers','scales'],
  gavel_tea_room:[13,11,2,'lintel','parasol','tea'],
  silk_milliner:[13,12,3,'arch','milliner','coatRack'],
  linen_apothecary:[13,12,3,'bone','clinic','shadeLamp'],
  seal_engraver:[12,11,2,'coal','engraver','sealPress'],
  gorge_coach_inn:[15,12,3,'brick','inn','luggage'],
  gate_oil_store:[13,11,2,'pier','oilStore','valve'],
  surgical_cutler:[13,11,2,'pier','cutler','scalpelCase'],
  fog_tobacco_pub:[14,12,3,'brick','pub','candelabra'],
  oldspan_chandler:[12,11,2,'arch','oilStore','soulLamp'],
  bridge_soup_stall:[13,11,2,'brick','soupStall','tea'],
  pawn_vault_arch:[13,12,2,'pier','vault','safe'],
  velvet_wine_bar:[14,12,3,'coal','wineBar','wine'],
  mask_costume_shop:[13,11,2,'brick','costume','mirror'],
  ferryman_boathouse:[14,12,2,'pier','boathouse','bollard'],
  arch_watch_shack:[12,11,2,'arch','watchShack','gauge'],
  deep_oil_shelter:[12,11,2,'pier','oilStore','soulLamp'],
  arch_garret:[9,11,2,'pier','garret','bollard'],
  cliff_apartment:[12,13,3,'key','balconies','coatRack'],
  bridge_rowhouse:[16,14,3,'brick','row','letterBox'],
  manor_lease:[18,16,4,'coal','manor','candelabra']
}
// 窗台在局部 y=0，墙面 z=0。短压条也用直板合批，弧顶与窗棂共用端点。
function strip(p,mat,x0,y0,x1,y1,z,width,depth) {
  p.box(mat,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0)+.014,width,depth,0,0,Math.atan2(y1-y0,x1-x0))
}

function gothicLancetBay(p,w,h,mat,street=true) {
  const {box,fine}=p,lights=w>1.69?3:2,step=w/lights
  const spring=h*.68,peak=h*.94,top=h*1.22
  box('lintel',0,-.08,.16,w+.38,.18,.42)
  box('shaft',0,spring*.5,.06,w+.12,spring,.18)
  repeat(lights,i=>{
    const x=(i+.5-lights/2)*step
    box(mat,x,spring*.5,.17,step-.092,spring,.075)
    // 每片窗芯向上收尖，石棂在剪影中保留窄暗缝。
    const n=fine&&street?4:2
    repeat(n,j=>box(mat,x,spring+(peak-spring)*(j+.5)/n,.165,
      (step-.092)*(1-j/n),(peak-spring)/n+.005,.07))
    if(street&&p.lod) for(const s of sides) {
      strip(p,'key',x+s*step*.5,spring,x+s*step*.32,h*.85,.24,.071,.1)
      strip(p,'key',x+s*step*.32,h*.85,x,peak,.24,.071,.1)
    }
  })
  for(const s of sides) {
    box('key',s*w*.5,spring*.5,.22,.12,spring,.21)
    strip(p,'lintel',s*w*.5,spring,s*w*.39,h*.98,.22,.14,.2)
    strip(p,'lintel',s*w*.39,h*.98,0,top,.22,.14,.2)
  }
  if(!street||!p.lod) return
  box('shaft',0,h*.43,.237,w,.055,.07)
  const r=Math.min(.105,w*.093)
  repeat(3,(i,a)=>{
    const x=sin(a)*r*1.18,y=h*1.023+cos(a)*r*1.18
    p.rod(mat,[x,y,.19],[x,y,.24],r)
    if(fine) p.ring('penny',x,y,.26,r,r*.23)
  })
}

// 外侧玻璃从墙边斜接正面，三面橱窗的铅条沿各自窗面排布。
function victorianOrielBay(p,w,h,mat,street=true) {
  const {box,place,fine}=p,depth=street?.56:.28
  const mid=w*.55,side=(w-mid)/2
  function pane(span) {
    box(mat,0,h*.5,0,span,h,.08)
    for(const s of sides) box('ink',s*span/2,h*.5,.02,.076,h+.08,.13)
    box('shaft',0,h*.68,.072,span,.068,.082)
    if(!street||!fine) return
    box('shaft',0,h*.5,.062,.049,h,.068)
    for(const s of sides) {
      strip(p,'penny',s*span*.47,h*.69,0,h*.99,.09,.038,.055)
      strip(p,'shaft',0,h*.69,s*span*.47,h*.99,.09,.033,.052)
    }
  }
  place(0,0,depth,()=>pane(mid))
  for(const s of sides) {
    place(s*(mid+side)/2,0,depth/2,()=>pane(Math.hypot(side,depth)),s*Math.atan2(depth,side))
    box('key',s*w*.31,-.22,depth*.36,.21,.46,depth*.82,.64)
  }
  box('lintel',0,-.058,depth*.52,w+.21,.15,depth+.22)
  box('ink',0,h+.05,depth*.48,w+.19,.17,depth+.25)
  box('crown',0,h+.22,depth*.43,w+.28,.13,depth+.34,.27)
  if(street&&p.lod) {
    box('penny',0,h-.04,depth+.096,mid+.11,.061,.08)
    const x=w*.56
    box('shaft',x,h-.15,.26,.063,.062,.54)
    box('shaft',x,h-.29,.47,.04,.29,.045)
    box(p.phase.lit?'gas':'mist',x,h-.52,.47,.19,.29,.19)
    box('shaft',x,h-.36,.47,.27,.072,.26)
  }
}

function archedHead(p,w,h,mat,frame,band,street) {
  const n=street&&p.fine?10:6,r=w*.5,rise=w*.29
  p.box(mat,0,h*.5,.09,w,h,.14)
  repeat(n,i=>{
    const a=i*PI/n,b=(i+1)*PI/n
    const x0=r*cos(a),x1=r*cos(b),dy=rise*sin((a+b)/2)
    p.box(mat,(x0+x1)/2,h+dy*.5,.09,x0-x1+.009,dy,.14)
    strip(p,frame,x0,h+rise*sin(a),x1,h+rise*sin(b),.19,band,band+.12)
  })
  p.box('key',0,h+rise,.25,band*1.29,band*1.7,band+.16)
  for(const s of sides) p.box(frame,s*r,h*.5,.13,band,h,band+.12)
}

function archCellarGrateBay(p,w,h,mat,street=true) {
  const spring=h*.8
  archedHead(p,w,spring,mat,'arch',.27,street)
  p.box('key',0,-.12,.18,w+.54,.25,.6)
  for(const s of sides) p.box('lintel',s*w/2,spring,.21,.37,.19,.52)
  const bars=street&&p.fine?7:3
  repeat(bars,i=>{
    const t=(i+1)/(bars+1)-.5,rise=spring+w*.29*Math.sqrt(1-4*t*t)
    p.box('shaft',w*t,rise/2,.28,.069,rise,.086)
  })
  for(const t of [.21,.73]) p.box('shaft',0,t*spring,.32,w,.086,.076)
}

function ironClerestoryBay(p,w,h,mat,street=true) {
  const spring=h*.98
  archedHead(p,w,spring,mat,'brick',.17,street)
  p.box('shaft',0,-.05,.09,w+.31,.17,.34)
  repeat(3,i=>p.box('shaft',w*(i-1)*.24,spring*.5,.19,.056,spring,.085))
  repeat(street?4:2,i=>p.box('shaft',0,spring*(i+1)/(street?4:2),.21,w,.063,.093))
  if(street&&p.lod) for(const s of sides) strip(p,'shaft',0,spring,s*w*.31,spring+w*.22,.22,.058,.1)
}

function turret(p,x,y,z,r,h){
  const {cyl,ring}=p
  cyl('pier',x,y+h/2,z,r*.92,r,h,8)
  cyl('key',x,y+h,z,r*1.14,r*1.05,.62,8)
  cyl('crown',x,y+h+1.56*r,z,.025,r*1.18,3.14*r,8)
  ring('penny',x,y+h+1.23*r,z,r*.73,.058,PI/2)
  p.ball('penny',x,y+h+3.16*r,z,.15,.29,.15)
  if(p.lod)repeat(4,(i,a)=>{
    // 八角筒的窗面落在平边而非尖角。
    const yaw=a+PI/8
    p.place(x+sin(yaw)*r*.86,y+h-2.61,z+cos(yaw)*r*.86,
      ()=>gothicLancetBay(p,r*.56,1.65,p.phase.lit&&i%2===0?'gas':'mist',false),yaw)
  })
}

function chimneyCluster(p,x,y,z) {
  const {box}=p
  box('brick',x,y-.85,z,1.28,3.71,.95)
  for(const h of [.62,.96]) box('key',x,y+h,z,1.48,.15,1.11)
  repeat(3,i=>{
    const u=x+.41*(i-1),h=i===1?1.14:.78
    box('brick',u,y+1+h/2,z,.32,h,.39)
    box('lintel',u,y+1+h,z,.4,.17,.49)
    if(p.fine) box('shaft',u,y+1.1+h,z,.24,.032,.29)
  })
}

function dormer(p,x,y,z,lit) {
  p.box('arch',x,y,z-.57,1.63,1.69,1.42)
  p.rod(lit?'gas':'mist',[x,y,z+.13],[x,y,z+.22],.625)
  p.ring('penny',x,y,z+.27,.65,.091)
  for(const s of sides) {
    strip(p,'crown',x+s*1.02,y+.58,x,y+1.14,z-.45,.16,1.79)
    if(p.lod) strip(p,'shaft',x+s*.44,y-.44,x-s*.44,y+.44,z+.255,.067,.08)
  }
}

// 按斜脊逐排缩短檐瓦，四坡在脊线上搭接，转到侧后方也不会看见穿出屋角的整块板。
function hipCourse(p,w,d,h,rx,rz,rise) {
  const {box,rod}=p
  const n=p.fine?10:6
  for(const s of sides) {
    repeat(n,i=>{
      const t=(i+.5)/n,x=w/2+.16-rx*t,z=d/2+.16-rz*t,y=h+rise*t
      box('crown',s*x,y,-d/2,Math.hypot(rx,rise)/n+.046,.19,z*2+.084,0,0,-s*Math.atan2(rise,rx))
      box('crown',0,y,-d/2+s*z,x*2+.084,.19,Math.hypot(rz,rise)/n+.046,s*Math.atan2(rise,rz))
    })
    for(const t of sides) rod('shaft',[s*(w/2+.16),h,-d/2+t*(d/2+.16)],
      [s*(w/2+.16-rx),h+rise,-d/2+t*(d/2+.16-rz)],.147)
  }
}

// 陡裙坡在铜泛水处折向低坡，两面牛眼窗都从坡面挑出。
function mansard(p,w,h,d) {
  const {box}=p
  const run=d/2-1.24,len=Math.hypot(run,.76)
  box('shaft',0,h+.15,-d*.5,w+.52,.36,d+.43)
  hipCourse(p,w,d,h+.18,1.38,1.4,2.92)
  for(const s of sides) {
    box('penny',0,h+3.1,-d*.5+s*run,w-2.41,.18,.24)
    box('crown',0,h+3.48,-d*.5+s*run*.5,w-2.29,.22,len+.14,s*Math.atan2(.76,run))
    repeat(6,i=>box('crown',s*(w*.5-1.22),h+3.14+i*.126,-d*.5,.22,.14,run*2*(1-i/6)))
    for(const t of sides) {
      if(p.lod) p.place(s*w*.23,h+1.54,t===1?.064:-d-.064,()=>dormer(p,0,0,0,p.phase.lit&&t===s),t===1?0:PI)
    }
  }
  box('penny',0,h+3.89,-d*.5,w-1.95,.21,.33)
  chimneyCluster(p,-w*.29,h+3.55,-d*.61)
  if(p.lod) {
    box('shaft',0,h+4.35,-d*.5,w-2.64,.091,.1)
    const n=Math.ceil((w-2.7)/.84)
    repeat(n+1,i=>{
      const x=(i/n-.5)*(w-2.7)
      box('shaft',x,h+4.29,-d*.5,.077,.91,.09)
      if(p.fine) box('penny',x,h+4.77,-d*.5,.19,.19,.14,0,0,PI*.25)
    })
  }
}

function twinGables(p,w,h,d) {
  const {box}=p,run=w*.25,rise=Math.min(6.3,run*1.48)
  box('key',0,h+.08,-d/2,w+.46,.25,d+.58)
  for(const s of sides) {
    const x=s*run
    for(const t of sides) {
      strip(p,'crown',x+t*(run+.1),h+.13,x,h+rise,-d*.5,.23,d+.83)
      const z=t===1?.13:-d-.13,n=p.fine?14:8
      // 山墙与斜坡对齐，正背面均封口。
      repeat(n,i=>box('arch',x,h+rise*(i+.5)/n,z,run*2*(1-i/n),rise/n+.04,.24))
      for(const q of sides) strip(p,'lintel',x+q*run,h+.12,x,h+rise,z+t*.28,.25,.42)
      if(p.lod) p.place(x,h+.37,z+t*.18,()=>gothicLancetBay(p,run*.61,rise*.38,p.phase.lit?'gas':'mist',false),t===1?0:PI)
    }
    box('key',x,h+rise-.18,.26,.48,1.32,.66)
    p.cyl('arch',x,h+rise+.98,.26,.045,.51,1.62,8)
    box('penny',x,h+rise+2.08,.26,.086,1.29,.09)
    if(p.lod) box('penny',x,h+rise+1.94,.26,.53,.063,.079)
  }
  chimneyCluster(p,-w*.31,h+rise-.35,-d*.72)
}

// 拱腹有独立端窗。站房用整跨铁骨，亭顶只在中央开天窗。
function trainShed(p,w,h,d,rise=Math.min(4.6,w*.3)) {
  const {box,lod}=p,n=p.fine?14:10,r=w/2
  const ribs=lod?Math.ceil(d/2.72):2
  box('shaft',0,h,-d/2,w+.31,.28,d+.41)
  repeat(n,i=>{
    const a=i*PI/n,b=(i+1)*PI/n,x0=r*cos(a),x1=r*cos(b)
    const y0=h+rise*sin(a),y1=h+rise*sin(b)
    strip(p,'mist',x0,y0,x1,y1,-d*.5,.081,d+.16)
    if(i) box('shaft',x0,y0,-d*.5,.11,.13,d+.39)
    repeat(ribs+1,j=>{
      const z=.12-j*(d+.24)/ribs
      strip(p,'shaft',x0,y0,x1,y1,z,.26,.16)
      if(j===0||j===ribs) {
        const height=(y0+y1)*.5-h
        box('mist',(x0+x1)*.5,h+height*.5,z,x0-x1,height,.088)
        if(i) box('shaft',x0,(h+y0)*.5,z,.11,y0-h,.18)
      }
    })
  })
  box('penny',0,h+rise+.14,-d*.5,.24,.17,d+.52)
}

function slatePavilion(p,w,h,d) {
  const {box}=p
  // 石板环坡收至铅玻璃采光带，伸到檐边的角塔有八面独立灯窗。
  hipCourse(p,w,d,h+.03,w*.255+.16,2.21,1.83)
  for(const s of sides) box('key',0,h+.03,-d*.5+s*d*.5,w+.48,.26,.36)
  box('arch',0,h+.93,-d*.5,w*.49,1.86,d-4.1)
  p.place(0,h+1.86,-2.05,()=>trainShed(p,w*.49,0,d-4.1,1.61))
  const x=w*.34,z=-d+2.3,r=Math.min(1.54,w*.133)
  p.cyl('pier',x,h+.56,z,r,r,3.2,8)
  p.cyl('key',x,h+2.21,z,r*1.08,r*1.09,.33,8)
  p.cyl('crown',x,h+3.94,z,.12,r*1.31,2.13,8)
  repeat(8,(i,a)=>{
    const theta=a+PI/8
    p.place(x,h+2.35,z,()=>{
      box('shaft',0,.44,r*.9,r*.78,.94,.15)
      box(p.phase.lit?'gas':'mist',0,.46,r*.98,r*.49,.63,.06)
    },theta)
  })
  box('penny',x,h+5.29,z,.11,.87,.11)
}

// 同类服务共享建筑语汇。窗口和屋脊独立决定，住宅、工坊及商铺不再整排同模。
const lancetTypes=new Set(['court','manor','lancet','parish','shut','ward','chambers','marquee','engraver','watchShack'])
const grateTypes=new Set(['garret','market','vault','mains','oilStore','boathouse'])
const foundries=new Set(['press','utility','clinic','rail','glass','cutler'])
const gables=new Set(['court','shut','lancet','parish','books','watchShack','chambers','row','pub'])
const sheds=new Set(['rail','glass','press','boathouse','cutler','utility'])
const pavilions=new Set(['ward','clinic','market','vault','coffee','balconies','marquee','postal','study','milliner'])
function frontage(type) {
  const window=lancetTypes.has(type)?gothicLancetBay:grateTypes.has(type)?archCellarGrateBay:
    foundries.has(type)?ironClerestoryBay:victorianOrielBay
  const roof=gables.has(type)?twinGables:sheds.has(type)?trainShed:pavilions.has(type)?slatePavilion:mansard
  return {window,roof}
}
function facade(p,type,w,d,h) {
  const {box,rod,ball,cyl,ring,curve,place,lod}=p
  const x=w*.32
  function marquee(mat,n,depth=1.9) {
    repeat(n,i=>{
      const u=(i+.5)*w/n-w/2
      box(i%2?mat:'plush',u,3.06,-depth*.46,w/n,.13,depth,-.24)
      ball(i%2?mat:'plush',u,2.79,.032,w/n*.5,.28,.12)
    })
  }
  function balcony(x,y,w){
    box('key',x,y,-.68,w,.23,1.63)
    box('shaft',x,y+1,.06,w,.081,.094)
    repeat(11,i=>rod('shaft',[x+w*(i/10-.5),y,.06],[x+w*(i/10-.5),y+1,.06],.033))
    for(const s of sides)rod('shaft',[x+s*w*.4,y-.04,.06],[x+s*w*.4,y-.91,-1.44],.082)
  }
  function rosette(y,r,m) {
    rod('shaft',[0,y,-1.41],[0,y,-1.18],r)
    ring('penny',0,y,-1.14,r,.095)
    repeat(10,(i,a)=>{
      ball(m,r*.62*cos(a),y+r*.62*sin(a),-1.118,r*.213,r*.206,.061)
      rod('penny',[0,y,-1.1],[r*cos(a+.31),y+r*sin(a+.31),-1.1],.036)
    })
  }
  const accents={
    ward(){
      for(const s of sides){
        turret(p,s*7.08,h-2,-5.1,1.84,2.82)
        for(const y of [3.6,7.2,10.8]){
          balcony(s*4.97,y,6.35)
          prop(p,'curtain',s*4.94,y+.33,-.91)
        }
        prop(p,'shadeLamp',s*2,0,-.67,1.49)
      }
      p.k.vault('glass',0,h+2.41,-7.52,3.06,2.52)
      p.light('ward',[0,4,.37],0xfff6df,6,10)
    },
    shut(){
      box('shaft',0,3,-.93,6.18,.2,2.27)
      for(const s of sides)rod('shaft',[s*1.74,.33,-1.02],[s*1.74,5.81,-1.02],.22)
      rosette(4.89,1.41,'poppy')
    },
    court(){
      repeat(8,i=>{
        const x=(i<4?i-4:i-3)*1.91
        cyl('lintel',x,3.21,-.46,.27,.38,6.42,10)
        for(const y of [.3,6.26])box('bone',x,y,-.46,1,.43,1)
      })
      box('lintel',0,6.69,-.88,w,.46,1.82)
      for(const s of sides)rod('key',[s*w*.5,7,-.14],[0,h,-.14],.26)
      prop(p,'scales',0,7,-.51,1.48)
    },
    manor(){
      for(const s of sides)turret(p,s*(w/2-1.98),0,-2.39,1.85,h+2.18)
      balcony(0,3.6,7);rosette(h-2,2.11,'poppy')
    },
    books(){
      repeat(3,i=>{
        const x=(i-1)*6.19
        box('ink',x,1.42,-1.38,1.81,2.84,.21)
        box(i===1?'penny':'crown',x,3.07,-.7,5.78,.21,2.16,-.29)
        for(const s of sides)prop(p,'bookstall',x+s*1.99,0,-.83,.76)
        box('ink',x,4,-1.13,5.62,1.16,.42)
        repeat(4,j=>box('vellum',x+j*.86-1.3,4,-.9,.55,.09,.05))
      })
    },
    glass(){
      for(const s of sides){
        for(const z of [-.47,-.87])box('mist',s*4.39,6.93,z,5.14,13.48,.07)
        repeat(7,i=>box('shaft',s*4.39,2*i+.93,-.39,5.3,.089,.09))
      }
      prop(p,'safe',0,4.32,-.66,1.44)
    },
    market(){
      place(0,6.8,-1.47,()=>vault(p,11.9,4.06,2.74,'round','arch'))
      for(const s of sides)box('pier',s*6.13,3.4,-1.48,2,6.81,2.91)
      marquee('ink',9)
      prop(p,'rifleRack',-3.09,0,-.66)
    },
    marquee(){
      marquee('claret',16)
      for(const s of sides){
        box('claret',s*6,9,-1,2.48,10.54,.36)
        repeat(8,i=>ball('gas',s*4.39,3.6+i*1.34,-.71,.13,.13,.13))
        prop(p,'playbill',s*3.11,0,-.43,1.15)
      }
      prop(p,'goldLyre',0,7,-.6,3.21)
      repeat(18,i=>ball('gas',i-8.5,3.33,-.01,.14,.14,.13))
      p.light('marquee',[0,3.68,.46],0xff7442,11,11)
    },
    cards(){
      balcony(0,3.6,8.31)
      repeat(5,i=>{
        box('linen',(i-2)*1.43,7.79,-.76,1.52,2.41,.16,0,0,(2-i)*.2)
        box(i%2?'claret':'ink',(i-2)*1.43,7.79,-.64,.71,.71,.13,0,0,.8)
      })
      for(const s of sides)prop(p,'candelabra',s*3,.08,-.42,1.35)
    },
    study(){prop(p,'brassPlaque',1.98,1.31,-1.21,1.27);balcony(-2.44,3.64,3.55)
      rod('shaft',[2.42,2.6,-.16],[2.42,4.2,-1.37],.052);ring('penny',2.42,3.16,-.23,.76,.14)},
    lancet(){for(const s of sides)turret(p,s*5.47,h-5,-2.04,1.37,7.38)
      curve('penny',18,t=>[3*cos(t*PI),3.64+6.27*sin(t*PI),-.71],.1);rosette(6.74,1.91,'poppy')},
    vault(){rosette(4.69,1.36,'surgical');prop(p,'safe',-2.16,0,-.84)},
    utility(){for(const s of sides){prop(p,'soulLamp',s*3.13,0,-.59,1.63)
      rod('penny',[s*3.13,3.9,-1.21],[s*4.95,h+4,-1.21],.19)}},
    inn(){for(const y of [3.6,7.2,10.8])balcony(0,y,9.62)
      prop(p,'keys',0,h-2.29,-.53,1.36)},
    press(){prop(p,'playbill',0,h-6,-1,2.16);prop(p,'rareBooks',-3.51,0,-.73,1.48)},
    postal(){marquee('claret',11)
      box('vellum',0,5,-1.13,4,2.08,.21)
      for(const s of sides)rod('penny',[s*2,6,-.96],[0,4.57,-.96],.079)},
    parish(){turret(p,0,h,-5,2.81,5.42);rosette(6.81,2.71,'mist')},
    clinic(){repeat(5,i=>box('bone',i*.24-.48,4.75,-.91,.15,1.52-.16*Math.abs(i-2),.16))
      prop(p,'shadeLamp',-2.24,0,-.5,1.43)},
    parasol(){marquee('linen',12);balcony(0,3.62,6.31);prop(p,'tea',0,4,-.74,2.12)},
    rail(){
      for(const s of sides){
        box('mist',s*4.67,4,-6.38,8.85,.11,13,.12)
        turret(p,s*7.62,h-1,-7,1.71,4.63)
      }
      repeat(5,i=>curve('shaft',14,t=>[8.84*cos(t*PI),4.1+3.41*sin(t*PI),-i*2.82],.14))
      prop(p,'tideClock',0,4.11,-.8,2.21)
      for(const x of [-1.21,1.21])box('shaft',x,.041,-7,.13,.082,14)
    },
    mains(){repeat(6,i=>{const x=i*2.22-5.55
      cyl('penny',x,h*.61,-1.16,.31,.46,h*1.22)
      prop(p,'valve',x,1.84,-.87,1.29)
      cyl('shaft',x,h,-8,.46,.77,9+i*.64)})},
    garret(){place(0,h+.73,-1,()=>vault(p,w,h*.52,1.52,'ruin','arch'))
      for(const s of sides)box('pier',s*3.92,2.91,-.95,1,5.82,1.72)},
    balconies(){for(const s of sides){balcony(s*2.64,3.6,4.17);balcony(s*2.64,7.2,5.36)
      box('shaft',s*5.8,-5,-1.12,.56,11,.76)}},
    row(){for(const s of sides){
      box('brick',s*5.26,5.22,-.89,4.69,10.42,1.75)
      repeat(3,i=>place(s*5.26,.58+i*3.6,.01,()=>victorianOrielBay(p,2.49,1.98,i===1?'gas':'mist')))
      for(const t of sides)rod('key',[s*5.26+t*2.48,10.39,0],[s*5.26,13.6,0],.16)
    }},
    coffee(){
      marquee('claret',10)
      balcony(0,3.62,7.2)
      prop(p,'brassPlaque',-2.6,3.95,-.95,1.15)
      for(const s of sides) prop(p,'soulLamp',s*4.2,0,-.52,.78)
    },
    chambers(){
      for(const s of sides) {
        cyl('key',s*2.4,1.9,-.75,.24,.32,3.8,8)
        balcony(s*3.4,7.2,3.8)
      }
      box('lintel',0,3.9,-.8,6.6,.36,1.2)
      prop(p,'scales',0,4.1,-.75,1.05)
    },
    milliner(){
      marquee('linen',10)
      balcony(0,3.6,6.8)
      for(const s of sides) {
        box('ink',s*3.6,1.5,-.92,2.6,2.1,.52)
        box('gas',s*3.6,1.55,-.63,2.2,1.7,.06)
      }
      prop(p,'brassPlaque',0,4.05,-.95,1.2)
    },
    engraver(){
      marquee('ink',8)
      rosette(5.1,1.25,'poppy')
      prop(p,'brassPlaque',-2.2,3.85,-.92,1.15)
      for(const s of sides) rod('penny',[s*3.8,1.2,-1.1],[s*3.8,5.6,-1.1],.06)
    },
    oilStore(){
      marquee('ink',9)
      for(const s of sides) {
        prop(p,'soulLamp',s*3.4,0,-.52,.92)
        cyl('penny',s*4.5,h*.5,-1.1,.22,.28,h*.95,8)
      }
      prop(p,'brassPlaque',0,3.95,-.96,1.15)
    },
    cutler(){
      balcony(0,3.6,5.8)
      for(const s of sides) {
        box('shaft',s*3.4,1.6,-.92,2.4,2.1,.45)
        box('surgical',s*3.4,1.65,-.67,2,1.7,.06)
      }
      prop(p,'brassPlaque',0,4.05,-.94,1.15)
    },
    pub(){
      marquee('claret',10)
      balcony(0,3.6,8.2)
      for(const s of sides) {
        prop(p,'soulLamp',s*4.6,0,-.55,.86)
        rod('shaft',[s*3.2,2.8,-.18],[s*3.2,4.3,-1.2],.05)
      }
      prop(p,'brassPlaque',-3.2,3.4,-.24,.95)
    },
    soupStall(){
      marquee('claret',10)
      box('ink',-2.4,.52,-.62,3.6,1.04,.95)
      cyl('penny',-2.8,1.35,-.62,.36,.44,.65,8)
      prop(p,'soulLamp',2.8,0,-.52,.84)
    },
    wineBar(){
      marquee('claret',11)
      balcony(0,3.6,7.6)
      rosette(h-1.8,1.45,'poppy')
      for(const s of sides) prop(p,'candelabra',s*3.2,.06,-.52,1.15)
    },
    costume(){
      marquee('claret',10)
      for(const s of sides) {
        box('plush',s*3.5,1.6,-.92,2.5,2.2,.44)
        box('gas',s*3.5,1.65,-.68,2.1,1.8,.06)
      }
      prop(p,'goldLyre',0,4.1,-.82,1.65)
    },
    boathouse(){
      place(0,h+.55,-1,()=>vault(p,w*.86,3.4,1.4,'round','arch'))
      for(const s of sides) {
        prop(p,'bollard',s*4.2,0,-.45,1.15)
        prop(p,'soulLamp',s*5.2,0,-.55,.82)
      }
    },
    watchShack(){
      turret(p,w*.32,h-2,-2.2,1.55,3.4)
      balcony(-1.8,3.6,4.8)
      prop(p,'tideClock',0,4.2,-.88,1.35)
    }
  }
  if(lod || type!=='books')accents[type]()
}

function steps(p) {
  for(const s of sides) {
    p.rod('shaft',[s*3.25,1.1,0],[s*3.25,-1.96,-10],.066)
    repeat(6,i=>p.box('pier',s*3.25,.48-.6*i,-i*2,.28,1.25,.28))
    prop(p,'bollard',s*4,0,-1.12,1.46)
  }
  repeat(20,i=>p.box('quay',0,-.16-.15*i,-.25-i*.5,6.52,.32,.51))
  p.box('tide',0,-3.21,-13,18,.33,9)
  p.box('calf',0,-3.11,-12.5,9,.22,5)
}
export function build(k,ctx) {
  const p=paint(k,ctx),id=slug(ctx)
  if(id==='river_steps')return steps(p)
  const [w,d,n,wall,type,sign]=fronts[id],h=3.6*n
  const {window:bay,roof}=frontage(type)
  const ward=type==='ward',lit=ward?'surgical':p.phase.lit?'gas':'mist'
  p.box('pier',0,-.57,-d*.5,w+.63,1.14,d+.09)
  p.box(wall,0,h/2,-(d+1.55)/2,w,h,d-1.55)
  k.contact(0,0,-d*.5,w*1.14,d*1.23)
  const count=w>13?5:3
  repeat(n,j=>{
    const y=3.6*j
    p.box(ward?'bone':'key',0,y+.21,-d*.5-.55,w+.47,.34,d-.73)
    repeat(count,i=>{
      const x=(i-(count-1)/2)*w/count
      const pane=ward?'surgical':(j===0 && (i+1)%2===0)?'gas':((i+j)%3?lit:'mist')
      // 门上方留给纹章、讲台玻璃和店招。联排的外侧两列另有凸出的砖窗肚。
      const occupied=(!x&&(!j||['shut','lancet','parish','manor','marquee','chambers','clinic','vault','postal','cards','engraver'].includes(type)))||
        (type==='row'&&Math.abs(x)>4)||(type==='glass'&&Math.abs(x)>1)
      if(!occupied) p.place(x,y+.78,-1.54,()=>bay(p,w>=16?1.8:1.54,1.98,pane))
      if(p.lod && (p.fine || i%2===0)) p.place(x,y+.91,-d,()=>bay(p,1.36,1.78,p.phase.lit&&(i+j)%4===1?'gas':'mist',false),PI)
    })
    if(p.lod)for(const s of sides)repeat(3,i=>{
      if(!p.fine&&i===1) return
      p.place(s*w*.5,y+.85,-3.42-i*(d-5)/3,()=>bay(p,1.32,1.91,'mist',false),s*PI/2)
    })
  })
  for(const s of sides){
    for(const z of [-d+.23,-1.5])p.box(ward?'bone':'key',s*(w*.5-.08),h/2,z,.57,h,.62)
    p.box(ward?'linen':'ink',s*.63,1.51,-1.29,1.21,3.02,.27)
    p.box('penny',s*.19,1.39,-1.11,.09,.56,.077)
    p.box('key',s*1.41,1.63,-1.15,.25,3.26,.51)
  }
  p.box('quay',0,-.19,-.64,3.06,.38,1.32)
  p.box('key',0,3.21,-1.13,3.28,.32,.79)
  roof(p,w,h,d)
  facade(p,type,w,d,h)
  if(p.lod){
    const lift=['gavel','tea','rareBooks','sealPress','scalpelCase','wine'].includes(sign)
    if(lift)p.box('ink',w*.29,.45,-.62,1.46,.9,.94)
    prop(p,sign,w*.29,lift?.9:0,-.63,.83)
    if(p.phase.lit&&!ward){
      prop(p,'soulLamp',-1.76,0,-.54,.76)
      p.light('porch',[-1.76,2.29,.03],0xffb05d,p.phase.lampBoost*3,5,.04)
    }
  }
}

// 九桥外侧观峡亭（overlook=true）：紧凑石质八角瞭望塔 + 透空哥特三拱石廊 + 锻铁临峡栏与煤气灯。
function overlookPavilion(p) {
  const {box,cyl,rod,ring,curve,lod,fine}=p
  const w=10.5,d=7
  // 石砌观景台座与临街踏步
  box('pier',0,-.35,-d*.5,w+.4,.7,d+.3)
  box('key',0,.08,-d*.5,w,.16,d)
  box('quay',0,.04,.32,w*.7,.12,.64)

  // 外桥端（局部 +X 端）紧凑八角哥特守桥石塔，高挑黑瓦尖顶，留出局部 -X 侧直通 13 米观峡敞口！
  turret(p,3.1,0,-3.5,1.88,6.5)
  box('ink',1.25,1.25,-3.5,.28,2.5,1.15)
  if(lod) p.place(3.1,1.35,-1.77,()=>gothicLancetBay(p,.86,1.36,p.phase.lit?'gas':'mist'))

  // 西侧透空哥特三拱观峡石亭（局部 x ∈ [-5.1, +1.2]，从街上可穿拱直视黑水深峡与下层桥！）
  const cols=[-4.9,-2.85,-.8,1.25]
  for(const cx of cols) {
    for(const cz of [-.65,-6.35]) {
      box('key',cx,.24,cz,.68,.48,.68)
      cyl('arch',cx,2.15,cz,.24,.29,3.5,8)
      box('key',cx,3.96,cz,.7,.28,.7)
    }
    if(lod) rod('shaft',[cx,3.85,-.65],[cx,3.85,-6.35],.07)
  }
  // 三连尖拱眉与黑板岩亭顶
  for(const cz of [-.65,-6.35]) {
    box('arch',-1.82,4.36,cz,6.8,.48,.68)
    box('key',-1.82,4.66,cz,7,.22,.82)
    for(let i=0;i<3;i++) {
      const mx=-3.88+i*2.05
      curve('key',8,t=>[mx+.92*cos(t*PI),3.65+.62*sin(t*PI),cz],.075)
    }
  }
  p.place(-1.82,4.76,-.24,()=>trainShed(p,7.2,0,6.52,1.33))
  if(lod) prop(p,'tideClock',-1.82,4.65,-.28,.68)

  // 临峡一侧（-Z = -6.7）与西敞口（-X = -5.1）锻铁哥特护栏 + 黄铜扶手 + 双煤气路灯
  box('key',-1.85,.2,-6.72,6.8,.36,.42)
  box('penny',-1.85,1.12,-6.72,6.8,.08,.12)
  if(lod) repeat(16,i=>{
    const rx=-5+i*.42
    box('shaft',rx,.68,-6.72,.055,.88,.055)
    if(fine && i%2===0) ring('shaft',rx,.72,-6.72,.18,.025)
  })
  box('key',-5.12,.2,-3.5,.42,.36,6.4)
  box('penny',-5.12,1.12,-3.5,.12,.08,6.4)
  if(lod) repeat(14,i=>box('shaft',-5.12,.68,-.6-i*.44,.055,.88,.055))

  // 观峡亭两侧标志性维多利亚煤气灯与系缆石墩
  if(lod) {
    prop(p,'soulLamp',-4.65,.16,-.35,.92)
    prop(p,'soulLamp',-4.65,.16,-6.25,.92)
    prop(p,'bollard',-2.85,.16,-.2,.76)
  }
}

// 渲染单栋维多利亚/哥特暗砖或风化石联排街屋（供完整地块或双拼窄屋复用）。
function townhouse(p,ox,w,d,floors,wall,variant) {
  const {box,rod,ball,lod,fine}=p
  const fh=3.45,h=floors*fh
  const warmBias=p.phase.lit?2:3
  const bay=[gothicLancetBay,victorianOrielBay,ironClerestoryBay,archCellarGrateBay,victorianOrielBay,gothicLancetBay][variant%6]
  const roof=[twinGables,mansard,trainShed,slatePavilion,trainShed,mansard][variant%6]
  p.place(ox,0,0,()=>{
    // 石砌墙基、主体砖石墙体与四角石隅
    box('pier',0,-.42,-d*.5,w+.32,.84,d+.08)
    box(wall,0,h*.5,-(d+.75)*.5,w,h,d-.75)
    for(const s of sides) {
      for(const z of [-d+.22,-.78]) box('key',s*(w*.5-.06),h*.5,z,.44,h,.48)
    }

    // 临街镶板木门、门楣扇窗与花岗岩踏步
    const doorX=w<9?0:(variant%2?-w*.24:w*.24)
    box('ink',doorX,1.42,-.68,1.68,2.84,.24)
    box('penny',doorX+.52,1.32,-.52,.08,.42,.06)
    box('key',doorX,2.98,-.62,2.24,.28,.54)
    for(const s of sides) box('key',doorX+s*.96,1.48,-.62,.24,2.96,.42)
    box('gas',doorX,2.56,-.56,1.22,.42,.08)
    box('quay',doorX,-.08,-.15,2.24,.24,.94)

    // 各层腰线、发光琥珀多格提拉窗与锻铁外挑阳台
    const cols=w>=15?4:w>=11?3:2
    repeat(floors,j=>{
      const y=j*fh
      box('key',0,y+.12,-(d+.5)*.5,w+.3,.24,d-.35)
      repeat(cols,i=>{
        const wx=(i-(cols-1)/2)*(w*.76/Math.max(1,cols-1))
        if(j===0 && Math.abs(wx-doorX)<2.26) return
        const glowing=((i+j*2+variant)%warmBias!==0) || (j===0 && (i+variant)%2===0)
        p.place(wx,y+.72,-.74,()=>bay(p,w<9?1.12:1.57,1.82,glowing?'gas':'mist'))
      })
      if(lod) {
        for(const s of sides) p.place(s*w*.5,y+.86,-d*.52,()=>bay(p,1.2,1.72,'mist',false),s*PI/2)
        for(const s of sides) p.place(s*w*.22,y+.86,-d,()=>bay(p,1.3,1.7,p.phase.lit&&j%2===(s>0?1:0)?'gas':'mist',false),PI)
      }
      // 二层/三层锻铁护栏阳台
      if(j===1 || (j===2 && floors>=4 && variant%2===0)) {
        const bw=Math.min(w*.62,6.4)
        const bx=j===1?0:(variant%2?-w*.18:w*.18)
        box('key',bx,y-.04,-.24,bw,.2,1.18)
        box('shaft',bx,y+.92,.3,bw,.075,.085)
        const bars=Math.max(6,Math.round(bw*1.6))
        repeat(bars,bi=>rod('shaft',[bx+bw*(bi/(bars-1)-.5),y,.3],[bx+bw*(bi/(bars-1)-.5),y+.92,.3],.028))
        for(const s of sides) rod('shaft',[bx+s*bw*.42,y-.04,.3],[bx+s*bw*.42,y-.78,-.74],.068)
      }
    })

    // 对街矮铺收低同型屋脊，保留从跟随镜头看向主门的视线。
    p.place(0,h,0,()=>roof(p,w,0,d),0,[1,floors===1?.48:1,1])

    // 临街绒布/条纹书摊雨棚、黄铜招牌、煤气灯与路侧书架
    const awColor=variant%3===0?'claret':variant%3===1?'ink':'plush'
    const awAlt=variant%2?'plush':'linen'
    const awW=w*.78,stripes=Math.max(6,Math.round(awW/1.2))
    repeat(stripes,i=>{
      const u=(i+.5)*awW/stripes-awW*.5
      box(i%2?awColor:awAlt,u,2.92,-.06,awW/stripes,.11,1.48,-.24)
      if(fine) ball(i%2?awColor:awAlt,u,2.68,.65,awW/stripes*.48,.2,.09)
    })
    if(lod) {
      const signX=doorX>0?-w*.26:w*.26
      prop(p,'brassPlaque',signX,3.62,-.62,.78)
      const lampX=doorX+(doorX>0?-1.45:1.45)
      prop(p,'soulLamp',lampX,0,-.18,.74)
      const propX=doorX?-doorX*.9:-w*.33
      if(variant%3===0) prop(p,'bookstall',propX,0,-.24,.68)
      else if(variant%3===1) prop(p,'letterBox',propX,0,-.18,.78)
      else prop(p,'bollard',propX,0,-.16,.84)
    }
  })
}

// 布莱克韦尔沿街非可进建筑：九桥观峡亭 + 2–4 层维多利亚暗砖与风化石联排街屋。
export function buildInfill(k,lot,ctx={}) {
  const p=paint(k,{...ctx,id:lot.id})
  if(lot.overlook) return overlookPavilion(p)
  const v=lot.variant??0
  const w=Math.min((lot.solid?.width??18)-.8,15.2+(v%3)*.8)
  const d=Math.min((lot.solid?.depth??14)-1,10.6+((v>>1)%2)*1.2)
  const baseStories=lot.lowFront?1:Math.max(2,Math.min(4,(lot.stories||2)+(v>=4?1:0)))
  k.contact(0,0,-d*.5,w*1.12,d*1.14)

  if(!lot.lowFront && v===2 && w>=14.8) {
    // 双拼窄面维多利亚联排屋：错落层高与砖石混搭，翻倍提升街景密度与韵律！
    const hw=w*.5-.12
    townhouse(p,-hw*.5-.06,hw,d,Math.min(4,baseStories+1),'brick',0)
    townhouse(p,hw*.5+.06,hw,d-.8,Math.max(2,baseStories),'arch',3)
    return
  }

  const wall=['brick','arch','brick','pier','brick','coal'][v%6]
  townhouse(p,0,w,d,baseStories,wall,v)
}
