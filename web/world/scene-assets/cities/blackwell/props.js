import { MeshBasicMaterial } from '../../../three.module.js'
import { repeat, sides, tau } from './materials.js'
const {PI,sin,cos}=Math

// 雾桥的工位人物。每种工作单独画手势和手中物，横向同色像素连成一段，
// 与可交谈的居民分开。转镜时只转像面，脚影和落脚点不跟着移动。
const hats={
  cap:['    #####','  ##cccccc#',' #ccwccccCC#',' #CCggggyyy##','  ##HHHhhhhhh#'],
  feather:['         yy','    ####yw','   #ccccyC#','  #cccccCCC#',' #yyyyyyyygg#','##CCCCCCCCCCC#'],
  silk:['   #######','   #HHhhhc#','   #Hhhhhh#','   #hhhhhH#','   #cyyycc#','  #hhhhhhhhh#'],
  curls:['   ### ####','  #HHH#hhHH#',' #HwwHHHhhHh#',' #HHHHhhHHhh#',' #hHHhHHhhH#']
}
const gestures={
  parcel:['  #cCycccc#',' #ccCggggggg#',' #Cc#yygwwgg#',' #cc#ggggggg#',' #cpsssgyyyss#','  #ppssggggp#','  #Cg#######','  #ccCCggC#',' #ccCCcyCc#',' #CCCCCcCCC#'],
  fruit:['  #cCwwwcC#  y',' #ccCygcCc# ryr',' #CccygccC# rrr',' #ccCygccCssss#',' #CcCygCssppp#','  #CCgppwC#','  #ggggggg#','  #cCwwwwC#',' #ccCwwwwC#',' #CCCwwwwC#'],
  writ:['  #cCwwgCC#',' #ccCwwycC#  ##',' #ccCcycC# #ww#',' #CcCcyC##www#',' #cCgCsswwwr#','  #ppsswgwg#','  #CcCgggc#','  #ccCcyCc#',' #ccCCcyCc#',' #CCCCCcCCC#'],
  punch:['  #CcwywcC#',' #ccCcyCCcc#',' #yccCcyCcC#',' #CccCcyCcs###',' #CCggccCsswww#','  #CCgppss####','  #CCCCCgc#',' #ccCCCcyC#',' #cCCCccCC#'],
  mallet:['  #ccgcccC#   aa',' #ccgygwww#  aaaa',' #Ccwggwwww# ahag',' #CcccgywwC#g  a',' #CCcccgsspg#','  #CCCgppsg#','  #gggggggw#','  #ChHywwww#',' #ChhhHwww#'],
  dial:['  #ccgwwgC#  yyy',' #ccgcwwgc# ywawy',' #cccgwggC# ywawy',' #CCCcgycss# yyy',' #ccCcgssppgg g','  #cccsspgg#','  #gygggggg#','  #cCgggggC#','  #CCgCggCC#']
}
export function streetFigure(p,x,z,hat,pose,cloth,flip=1,unit=.055,base=0){
  if(!p.lod||!p.ctx.motion)return
  const colors={'#':0x201627,h:0x452837,H:hat==='curls'?0xb7a8a5:0x945641,y:0xffca58,g:0xb76e37,
    p:0xb56148,s:0xf1b177,a:0x96adbf,w:0xffefce,r:0xbb3045,c:cloth,C:(cloth&0xfefefe)>>>1,
    t:0xeb8c68,o:0x62372a,l:0xffd29a,f:0xffdec2}
  const face=[
    '   ##hhHHHHhhHHhhHHhhhh##',
    '  #hHHhHhHHHhhHppppppppp#',
    '  #hhhHhhhhhHhpttssssttt#',
    '   #hhhHhhhhhpsslloosslo#',
    '   #hhhhhHpHhpsllfffflls#',
    '   #hhhhppshHsl##wlls##w#',
    '    #hhhpsphhsl###lls####',
    '    #hhhhpphpsl#o#lls#o#s#',
    '     #hhhgphpsstttlslsttp#',
    '     #hH#yhhHpsssssopllp#',
    '      ##hhh#hppssllllsp#',
    '       ####g#oppttppp##',
    '         #ggg#ppppp##']
  const coat=[...gestures[pose],'  #Chh##hh#','   #hh##hh#','   #gg##gg#','  #hhH##hHH#','  ####  ####']
  unit=Math.min(unit,.97/(coat.length+face.length/2+hats[hat].length))
  p.ctx.motion({id:p.ctx.id+'.figure.'+x+'.'+z,pivot:[x,base,z],draw(k){
    k.contact(0,0,0,.72,.37)
    function strip(rows,base,pitch){
      rows.forEach((line,i)=>{
        for(const segment of line.matchAll(/(\S)\1*/g)){
          const n=segment[0].length
          k.box('plaster',flip*((segment.index+n/2)*pitch-7*unit),base+(rows.length-i-.5)*pitch,0,
            n*pitch,pitch,.005,0,0,0,colors[segment[1]])
        }
      })
    }
    strip(coat,0,unit)
    strip(face,coat.length*unit,unit/2)
    strip(hats[hat],(coat.length+face.length/2)*unit,unit)
  },update(group){
    if(group.userData.cutKind)return
    group.userData.cutKind='fixture'
    group.traverse(mesh=>{
      if(!mesh.isMesh||mesh.userData.contact)return
      mesh.castShadow=mesh.receiveShadow=false
      mesh.userData.noPick=true
      const ink=new MeshBasicMaterial({color:p.phase.lit?0x776977:0x91848e,vertexColors:!mesh.isInstancedMesh})
      mesh.material=ink
      mesh.geometry.addEventListener('dispose',()=>ink.dispose())
      mesh.onBeforeRender=(_r,_s,camera)=>{
        const m=camera.matrixWorld.elements
        mesh.rotation.y=Math.atan2(m[8],m[10])
        mesh.updateMatrixWorld(true)
      }
    })
  }})
}

export function prop(p,name,x=0,y=0,z=0,scale=1,yaw=0) {
  const model=fittings[name]
  const draw=props[name]
  if(model) {
    const ward=p.ctx.id?.endsWith('.sanatorium.i.main')
    p.model(model,{x,y,z,yaw,scale,lights:!ward&&y<2.9},draw)
  } else p.place(x,y,z,draw,yaw,scale)
}
const fittings={
  shadeLamp:'interior.shadeLamp',trolley:'interior.trolley',curtain:'interior.curtain.2_4',
  candelabra:'interior.candelabra',bollard:'street.bollard',bench:'street.bench',
  flowerBox:'street.flowerBox',mooringPost:'street.mooringPost',hydrant:'street.hydrant',
  noticeBoard:'street.noticeBoard',rope:'street.rope',shopSign:'street.shopSign.blackwell'
}
function panel(p,w,h,wood='ink') {
  p.box(wood,0,h*.5,0,w,h,.14)
  for(const s of sides)p.box('penny',s*(w*.5-.044),h*.5,.08,.037,h-.1,.031)
  for(const y of [.05,h-.05])p.box('penny',0,y,.08,w-.12,.035,.031)
}
function books(p,x,y,z,n) {
  repeat(n,i=>{
    const h=.32+.19*cos(i*2.6+x)
    p.box(['claret','ink','calf','plush'][i%4],x+i*.123,y+h*.5,z,.119,h,.24,0,0,i===n-1?-.18:0)
    if(p.fine)p.box('gilt',x+i*.123,y+h*.74,z+.124,.09,.025,.01)
  })
}
function bottle(p,x,y,z,col='remedy') {
  p.cyl(col,x,y+.19,z,.136,.14,.38)
  p.cyl('shaft',x,y+.4,z,.14,.16,.061)
  p.box('vellum',x,y+.14,z+.14,.18,.095,.019)
}
function dish(p,x,y,z) {
  p.cyl('bone',x,y+.03,z,.26,.16,.06)
  p.ring('penny',x,y+.058,z,.26,.014,PI/2)
}
function dial(p,r,y,m) {
  p.rod(m,[0,y,-.11],[0,y,.1],r)
  p.ring('penny',0,y,.11,r,.04)
  repeat(12,(i,a)=>p.box('shaft',r*.82*sin(a),y+r*.82*cos(a),.12,.026,r*.18,.028,0,0,-a))
  p.rod('claret',[0,y,.143],[r*.54,y+r*.52,.143],.028)
  p.rod('shaft',[0,y,.16],[-r*.19,y+r*.68,.16],.025)
}
function gasLamp({k,phase}) {
  k.add('gasLamp',{tier:2,lights:phase.lit,remap:phase.lit?{}:{light:'parchment'}})
}
function crossStand(p,h) {
  p.cyl('ink',0,h/2,0,.064,.104,h)
  p.cyl('penny',0,.13,0,.13,.38,.27)
  p.cyl('penny',0,h,0,.18,.08,.15)
}
export const props={
  gasLamp,soulLamp:gasLamp,
  bench(p){
    p.box('calf',0,.47,0,1.97,.1,.62)
    p.box('calf',0,.82,-.29,1.97,.35,.08,-.12)
    for(const s of sides)p.box('shaft',s*.8,.23,0,.11,.46,.53)
  },
  flowerBox(p){
    p.box('ink',0,.21,0,1.53,.42,.53)
    for(const s of sides)p.box('penny',s*.66,.22,0,.08,.41,.57)
    repeat(5,i=>p.ball('leaf',.285*(i-2),.51,0,.22,.22,.22))
  },
  mooringPost(p){p.cyl('shaft',0,.42,0,.23,.32,.84,8);p.box('penny',0,.68,0,.9,.16,.17)},
  hydrant(p){p.cyl('lacquer',0,.48,0,.17,.26,.96,8);p.rod('penny',[-.38,.65,0],[.38,.65,0],.13)},
  noticeBoard(p){p.place(0,.6,0,()=>panel(p,2.26,1.53));for(const s of sides)p.box('ink',s*.95,.48,0,.13,.96,.14)},
  rope(p){repeat(3,i=>p.ring('calf',0,.044+.043*i,0,.44-.08*i,.043,PI/2))},
  shopSign(p){p.rod('shaft',[0,.4,0],[0,.4,1.34],.045);p.place(0,-.43,.8,()=>panel(p,1,.76),PI/2)},
  shadeLamp(p){
    crossStand(p,1.33)
    p.ball('surgical',0,1.55,0,.27,.33,.27)
    p.cyl('linen',0,1.64,0,.26,.46,.47)
    for(const y of [1.38,1.49])p.cyl('bone',0,y,0,.37,.42,.05)
    p.ring('penny',0,1.87,0,.26,.024,PI/2)
  },
  curtain(p){
    p.rod('penny',[-1.02,2.58,0],[1.02,2.58,0],.04)
    repeat(14,i=>{
      const z=.086*cos(2.83*i)
      p.box('linen',(i-6.5)*.139,1.48,z,.16,2.14,.14,-.04,0,.012*sin(i),i%2?0xffffff:0xd7e1ea)
      p.box('linen',(i-6.5)*.139,.32,z+.121,.163,.36,.141,-.31+.13*sin(i))
      if(p.fine)p.ring('penny',(i-6.5)*.139,2.56,0,.094,.014,0,PI/2)
    })
  },
  bellPull(p){
    p.box('bone',0,.84,0,.52,1.54,.09)
    p.cyl('gilt',0,1.42,.17,.084,.27,.24)
    p.rod('claret',[0,1.41,.22],[0,.28,.22],.029)
    p.ring('penny',0,.24,.24,.14,.037)
  },
  draught(p){
    p.box('bone',0,.033,0,1.14,.066,.64)
    bottle(p,-.32,.07,-.08);bottle(p,.04,.07,-.06,'pane')
    p.cyl('linen',.36,.22,.1,.12,.094,.31)
    p.rod('penny',[.22,.07,.19],[.51,.54,.17],.019)
  },
  nightJournal(p){
    p.box('ink',0,.062,0,1.17,.124,.87)
    p.box('vellum',0,.13,0,1.1,.04,.8)
    p.curve('claret',34,t=>[t-.5,.16,.21*sin(t*34)**5-.08*sin(t*12)],.011)
    p.rod('shaft',[-.42,.18,.29],[.34,.18,.23],.026)
  },
  trolley(p){
    for(const x of sides)for(const z of sides){
      p.ring('shaft',x*.48,.115,z*.28,.11,.027,0,PI/2)
      p.rod('penny',[x*.48,.19,z*.28],[x*.48,1.17,z*.28],.035)
    }
    for (const y of [.32,.94])p.box('bone',0,y,0,1.09,.06,.67)
    repeat(3,i=>bottle(p,i*.31-.33,.98,0))
  },
  specimen(p){
    p.cyl('remedy',0,.62,0,.39,.39,1.12,16)
    for(const y of [.07,1.18])p.cyl('penny',0,y,0,.43,.44,.11)
    p.curve('bone',16,t=>[.2*cos(9*t),.12+.93*t,.2*sin(9*t)],.071)
    p.ball('bile',.04,.43,.09,.19,.27,.11)
    p.box('vellum',0,.24,.39,.41,.17,.03)
  },
  specimenWall(p){
    p.box('ink',0,1.42,-.39,2.74,2.84,.12)
    for(const s of sides)p.box('shaft',s*1.34,1.42,0,.11,2.84,.9)
    repeat(4,i=>p.box('calf',0,.08+.89*i,0,2.64,.1,.86))
    repeat(12,i=>prop(p,'specimen',i%4*.61-.91,.13+.89*Math.floor(i/4),0,.63,(i%3-1)*.4))
  },
  scalpelCase(p){
    p.box('ink',0,.09,0,1.21,.18,.79)
    p.box('claret',0,.184,0,1.12,.025,.71)
    repeat(6,i=>{
      p.box('bone',i*.17-.43,.24,.12,.067,.073,.34)
      p.rod('shaft',[i*.17-.43,.24,-.04],[i*.17-.43,.24,-.21-i*.018],.026)
    })
  },
  skeleton(p){
    crossStand(p,2.13)
    p.curve('bone',9,t=>[.1*sin(t*PI*2),.5+1.5*t,.09],.061)
    repeat(7,i=>p.ring('bone',0,1.01+.121*i,.13,.21+.11*sin(PI*i/7),.028,1.31))
    p.ball('bone',0,2.06,.12,.32,.22,.24)
    for(const s of sides)p.rod('bone',[s*.23,2.11,.08],[s*.54,2.46,-.16],.052)
  },
  lens(p){
    p.box('shaft',0,.065,0,.8,.13,.51)
    p.curve('penny',9,t=>[.28*cos(PI*t),.54+.45*sin(PI*t),0],.064)
    p.rod('shaft',[-.22,.54,0],[.11,1.35,0],.114)
    p.ball('remedy',.13,1.39,0,.1,.068,.092)
    p.box('bone',-.18,.34,0,.4,.058,.4)
    p.rod('penny',[.22,.09,0],[.26,.6,0],.065)
  },
  surgeonLight(p){
    crossStand(p,2.11)
    p.rod('penny',[0,2.1,0],[.57,2.54,0],.042)
    p.rod('shaft',[.57,2.54,0],[1.26,2.23,0],.058)
    p.cyl('shaft',1.26,2.11,0,.17,.49,.26)
    p.ball('surgical',1.26,1.98,0,.41,.09,.41)
  },
  scales(p){
    crossStand(p,1.95)
    p.rod('gilt',[-1.1,1.95,0],[1.1,1.95,0],.053)
    p.ball('gilt',0,2.13,0,.11,.24,.11)
    for(const s of sides){
      p.ring('penny',s*1.06,1.95,0,.086,.026)
      repeat(3,(i,a)=>p.rod('gilt',[s*1.06,1.91,0],[s*1.06+.43*sin(a),.93,.43*cos(a)],.013))
      p.cyl('penny',s*1.06,.86,0,.45,.14,.15,18)
      p.ring('gilt',s*1.06,.934,0,.45,.031,PI/2)
    }
  },
  sealPress(p){
    p.box('ink',0,.11,0,1.16,.22,.73)
    for(const s of sides)p.box('penny',s*.42,.63,0,.09,1.04,.16)
    p.box('shaft',0,1.12,0,1.08,.14,.27)
    p.cyl('gilt',0,.91,0,.071,.072,1.03)
    p.cyl('penny',0,.45,0,.2,.24,.13)
    p.rod('ink',[-.42,1.41,0],[.56,1.41,0],.054)
    p.ball('claret',0,.23,0,.134,.046,.13)
  },
  contract(p){
    p.box('vellum',0,.04,0,1.21,.07,.82)
    for(const s of sides)p.rod('vellum',[s*.57,.11,-.48],[s*.57,.11,.48],.083)
    repeat(6,i=>p.box('ink',-.06,.081,.09*i-.27,.64+.14*cos(i),.01,.012))
    p.cyl('lacquer',.31,.106,.21,.086,.086,.043)
  },
  tongue(p){
    p.cyl('coal',0,.36,0,.7,.91,.72,8)
    p.ring('gilt',0,1.62,0,.83,.064)
    for (const s of sides)p.curve('bone',12,t=>[s*.27*sin(t*PI),.72+1.7*t,.06+.24*sin(t*PI)],.084)
    p.ball('poppy',0,1.31,.34,.172,.59,.136)
    p.rod('claret',[0,1.02,.46],[0,.81,.61],.091)
  },
  gavel(p){
    p.cyl('calf',0,.066,0,.37,.41,.13)
    p.rod('ink',[-.21,.28,0],[.21,.28,0],.16)
    p.rod('penny',[0,.28,0],[.46,.16,.64],.052)
    p.rod('calf',[.42,.17,.61],[.57,.15,.8],.081)
  },
  safe(p){
    p.box('shaft',0,.83,0,1.34,1.66,.97)
    p.box('coal',0,.86,.53,1.18,1.45,.12)
    p.ring('penny',0,.86,.62,.38,.047)
    repeat(5,(i,a)=>p.rod('penny',[0,.86,.62],[.36*cos(a),.86+.36*sin(a),.62],.031))
    p.cyl('ink',0,1.72,0,.14,.22,.11)
  },
  bookstall(p){
    if(p.ctx.room&&p.k.hasModel('interior.bookcase.t2')) return p.k.add('bookcase',{w:2.34,h:2.24,d:.67})
    p.box('calf',0,1.14,-.27,2.32,2.28,.15)
    for(const s of sides)p.box('ink',s*1.15,1.13,0,.12,2.26,.66)
    repeat(5,i=>p.box('ink',0,.06+i*.55,0,2.29,.069,.63))
    repeat(4,i=>books(p,-.99,i*.55+.1,.082,17-i%3))
  },
  rareBooks(p){
    repeat(6,i=>{
      p.place(.045*sin(i),.074+i*.149,0,()=>{
        p.box(i%2?'calf':'plush',0,0,0,1.23,.149,.74)
        p.box('vellum',0,0,.37,1.14,.097,.017)
        p.box('penny',-.52,.076,0,.037,.017,.76)
      },.22*sin(i))
    })
  },
  doubleCase(p){
    p.box('ink',0,.47,0,1.66,.94,.97)
    for(const w of [1.43,1.62])p.box('pane',0,1.21,0,w,w-.91,w*.52)
    prop(p,'contract',0,.95,0,.76)
    for(const s of sides)for(const t of sides)p.box('penny',s*.78,1.24,t*.39,.042,.69,.042)
    p.box('penny',0,1.58,0,1.67,.051,.91)
  },
  loosePage(p){
    p.box('vellum',0,.07,0,.76,.04,1.1,-.06,.2)
    repeat(5,i=>p.box('ink',-.032,.1+i*.007,.12*i-.24,.43+.04*sin(i),.01,.021,0,.2))
    p.ball('claret',.19,.14,.32,.087,.017,.089)
  },
  caseBoard(p){
    panel(p,2.31,1.85)
    const nodes=[[-.78,1.27],[.39,1.37],[.78,.46],[-.51,.46],[-.12,.92]]
    nodes.forEach(([x,y],i)=>{
      p.box('vellum',x,y,.106,.43,.54,.029,0,0,.19*sin(i))
      p.ball('claret',x,y,.15,.04,.044,.044)
      p.rod('claret',[x,y,.15],[...nodes[(i+2)%5],.15],.016)
    })
  },
  brassPlaque(p){
    panel(p,1.36,.77,'penny')
    p.ring('ink',-.28,.46,.099,.17,.021)
    p.rod('ink',[-.17,.36,.12],[.06,.14,.12],.024)
    repeat(4,i=>p.box('ink',.32,.24+i*.1,.1,.42,.027,.022))
  },
  fogCamera(p){
    repeat(3,(i,a)=>p.rod('calf',[.41*cos(a),0,.41*sin(a)],[0,1.28,0],.049))
    p.box('ink',0,1.51,0,.68,.51,.44)
    p.rod('penny',[0,1.51,.17],[0,1.51,.48],.189)
    p.rod('pane',[0,1.51,.48],[0,1.51,.505],.146)
  },
  playingFan(p){
    repeat(6,i=>p.place(0,.021*i,0,()=>{
      p.box('linen',0,.02,-.32,.32,.025,.51)
      p.box(i%2?'claret':'ink',0,.04,-.42,.087,.014,.087,0,.72)
    },(i-2.5)*.37))
  },
  chips(p){
    p.box('ink',0,.04,0,1.29,.08,.62)
    repeat(5,i=>repeat(3+i,j=>p.cyl(['bone','claret','penny'][i%3],i*.24-.48,.11+j*.06,0,.109,.109,.058)))
  },
  shoe(p){
    p.box('calf',0,.26,0,.63,.42,1.14,-.24)
    p.box('linen',0,.35,.23,.53,.24,.94,-.26)
    p.box('claret',0,.48,.22,.48,.022,.91,-.26)
    p.ring('gilt',0,.51,.46,.13,.019,1.3)
  },
  oddsBoard(p){
    panel(p,1.72,2.17)
    repeat(5,i=>{
      p.box('gilt',0,.31+i*.38,.12,1.39,.02,.02)
      repeat(i+1,j=>p.ball(j%2?'claret':'penny',j*.23-.53,.47+i*.38,.12,.071,.074,.036))
    })
  },
  coatRack(p){
    crossStand(p,1.91)
    repeat(5,(i,a)=>p.rod('penny',[0,1.51,0],[.39*sin(a),1.94,.39*cos(a)],.04))
    p.box('plush',.28,1.14,0,.54,1.47,.33,0,0,-.11)
    p.cyl('ink',-.34,2.09,.11,.32,.23,.32)
    p.cyl('ink',-.34,1.94,.11,.48,.48,.06)
  },
  operaGlass(p){
    for(const s of sides){
      p.rod('ink',[s*.18,.21,-.32],[s*.18,.21,.32],.14)
      p.ring('gilt',s*.18,.21,.33,.15,.036)
      p.ball('remedy',s*.18,.21,.34,.12,.12,.04)
    }
    p.rod('penny',[-.16,.21,0],[.42,.21,0],.041)
    p.rod('gilt',[.42,.21,0],[.88,.13,0],.037)
  },
  playbill(p){
    panel(p,1.32,2.05,'claret')
    p.box('vellum',0,1.02,.11,1.02,1.74,.061)
    p.ring('claret',0,1.31,.15,.33,.029)
    for(const s of sides)p.ball('ink',s*.14,1.33,.16,.076,.044,.027)
    repeat(4,i=>p.box('ink',0,.34+i*.13,.16,.52+i*.083,.02,.021))
  },
  velvetSeat(p){p.k.add('chair',{tier:2,scale:[1.23,1.2,1.16]})},
  stageLight(p){
    crossStand(p,.61)
    p.rod('shaft',[0,.62,-.54],[0,.81,.14],.38)
    p.ball('gas',0,.82,.15,.32,.32,.14)
    p.ring('gilt',0,.84,.17,.34,.036,-.25)
    for(const s of sides)p.box('shaft',s*.39,.82,.28,.036,.57,.34,0,s*.41)
  },
  goldLyre(p){
    for(const s of sides)p.curve('gilt',14,t=>[s*(.47*sin(t*PI)+t*.42),.19+1.56*t,0],.077)
    p.rod('gilt',[-.71,1.46,0],[.71,1.46,0],.062)
    repeat(7,i=>p.rod('penny',[(i-3)*.082,.23,0],[(i-3)*.14,1.46,0],.012))
    p.cyl('ink',0,.19,0,.51,.63,.38)
  },
  wine(p){
    p.cyl('penny',0,.044,0,.68,.68,.088,16)
    bottle(p,0,.09,0,'poppy')
    for(const s of sides){
      p.cyl('pane',s*.42,.21,0,.033,.047,.26)
      p.cyl('poppy',s*.42,.46,0,.151,.066,.24)
      p.ring('gilt',s*.42,.58,0,.15,.013,PI/2)
    }
  },
  mirror(p){
    panel(p,1.52,2.12)
    p.place(0,1.05,.13,()=>p.rod('pane',[0,0,-.02],[0,0,.02],.61),0,[1,1.51,1])
    p.place(0,1.05,.19,()=>p.ring('gilt',0,0,0,.62,.042),0,[1,1.51,1])
    p.ball('poppy',0,2.12,.08,.11,.17,.076)
  },
  coffin(p){
    p.cyl('ink',0,1.26,0,.76,.49,2.49,6)
    p.cyl('plush',0,2.69,0,.29,.78,.41,6)
    p.box('gilt',0,1.63,.72,.051,1.42,.04)
    p.ring('penny',0,1.91,.73,.31,.02)
  },
  candelabra(p){
    crossStand(p,1.09)
    repeat(5,i=>{
      const x=(i-2)*.26,y=1.16+.18*cos(i*3)
      p.rod('gilt',[0,.73,0],[x,y,0],.034)
      p.cyl('bone',x,y+.21,0,.052,.052,.41)
      p.ball('gas',x,y+.48,0,.041,.094,.044)
    })
  },
  rifleRack(p){
    panel(p,1.93,1.64)
    repeat(4,i=>{
      const x=i*.42-.66
      p.box('calf',x,.44,.23,.18,.82,.153,0,0,.15)
      p.rod('shaft',[x-.056,.73,.23],[x-.18,1.94,.23],.052)
      p.ring('penny',x+.067,.68,.23,.086,.021)
    })
    p.box('shaft',0,1.11,.31,1.96,.082,.085)
  },
  contraband(p){
    p.box('calf',0,.39,0,1.42,.78,.96)
    for (const x of sides)p.box('shaft',x*.56,.4,0,.106,.82,1.01)
    p.box('ink',0,1.21,-.46,1.42,.95,.11,-.19)
    repeat(4,i=>bottle(p,i*.26-.44,.8,.19,i%2?'remedy':'poppy'))
  },
  reliquary(p){
    p.cyl('coal',0,.46,0,.41,.55,.92,8)
    repeat(3,i=>p.ring('penny',0,1.49,0,.51,.028,0,i*PI/3))
    p.ball('surgical',0,1.49,0,.153,.21,.152)
  },
  tideClock(p){crossStand(p,1.57);dial(p,.58,1.61,'bone')},
  gauge(p){p.cyl('shaft',0,.39,0,.093,.16,.78);dial(p,.39,.84,'vellum')},
  valve(p){
    p.cyl('shaft',0,.65,0,.27,.34,1.31)
    p.rod('penny',[0,1.18,0],[0,1.18,.61],.12)
    p.ring('lacquer',0,1.18,.61,.51,.074)
    repeat(6,(i,a)=>p.rod('shaft',[0,1.18,.61],[.48*cos(a),1.18+.48*sin(a),.61],.039))
  },
  luggage(p){
    repeat(3,i=>p.place(.066*i,i*.38,0,()=>{
      p.box(i%2?'calf':'ink',0,.19,0,1.24,.37,.71)
      for(const s of sides)p.box('penny',s*.39,.19,0,.054,.382,.74)
      p.ring('penny',0,.21,.39,.103,.017)
    },i*.19))
  },
  timetable(p){
    panel(p,2.44,1.94)
    repeat(6,i=>repeat(4,j=>p.box('vellum',j*.54-.81,.26+i*.27,.084,.36+.086*cos(i*j),.068,.027)))
    prop(p,'tideClock',0,1.3,0,.66)
  },
  ticketPunch(p){
    p.box('ink',0,.13,0,.81,.26,.61)
    p.rod('shaft',[0,.23,-.19],[0,.67,.21],.061)
    p.ball('calf',0,.68,.22,.104,.11,.11)
    repeat(4,i=>p.box('vellum',.12*i-.22,.28,.19,.112,.023,.33))
  },
  letterBox(p){
    p.cyl('claret',0,.81,0,.41,.45,1.62)
    p.cyl('shaft',0,1.72,0,.34,.51,.22)
    p.box('coal',0,1.37,.42,.54,.12,.06)
    p.box('vellum',0,.84,.45,.33,.51,.03)
  },
  tea(p){
    dish(p,-.41,0,0);dish(p,.41,0,0)
    p.ball('bone',0,.23,0,.24,.23,.24)
    p.rod('bone',[.17,.22,0],[.37,.44,0],.053)
    p.ring('penny',-.24,.29,0,.12,.023)
    for (const s of sides)p.cyl('bone',s*.41,.16,0,.132,.08,.21)
  },
  handBell(p){
    p.box('calf',0,.05,0,.83,.09,.65)
    p.ball('penny',0,.16,0,.26,.22,.26)
    p.cyl('shaft',0,.4,0,.042,.042,.11)
    p.cyl('gilt',0,.48,0,.097,.07,.058)
  },
  keys(p){
    panel(p,1.65,1.51)
    repeat(12,i=>{
      const x=i%4*.38-.57,y=.48+Math.floor(i/4)*.43
      p.ring('penny',x,y,.13,.071,.02)
      p.box('penny',x,y-.16,.13,.036,.24,.03)
      p.box('penny',x+.04,y-.25,.13,.11,.04,.033)
    })
  },
  wardBed(p){
    if(p.k.hasModel('interior.wardBed')) {
      p.k.addModel('interior.wardBed',{z:-.62})
      prop(p,'bellPull',-.46,.78,-1.69,.63)
      return
    }
    p.box('bone',0,.34,-.71,1.41,.68,2.65)
    p.box('linen',0,.76,-.71,1.38,.24,2.59)
    p.ball('linen',0,.94,-1.49,.57,.14,.36)
    p.box('linen',0,.91,-.21,1.46,.17,1.52)
    for(const s of sides){
      p.rod('penny',[s*.83,0,-1.93],[s*.83,2.42,-1.93],.048)
      p.rod('penny',[s*.83,2.42,-1.93],[s*.83,2.42,.41],.047)
      prop(p,'curtain',s*.83,0,-1.2,.91,s*PI/2)
    }
    prop(p,'bellPull',-.52,.87,-1.98,.72)
  },
  parasols(p){
    p.cyl('penny',0,.34,0,.41,.31,.68,10)
    p.cyl('coal',0,.69,0,.36,.36,.04,10)
    for(const s of sides){
      p.cyl(s<0?'plush':'shaft',s*.16,1.03,0,.146,.063,.74)
      p.rod('ink',[s*.16,1.36,0],[s*.16,1.62,0],.041)
      p.curve('penny',8,t=>[s*(.26-.1*cos(PI*t)),1.62+.13*sin(t*PI),0],.033)
    }
  },
  ticketSeat(p){
    prop(p,'velvetSeat',-.43,0,0)
    prop(p,'shadeLamp',.58,0,-.18,1.19)
    prop(p,'luggage',0,0,-.91,.54)
  },
  patientBooks(p){
    prop(p,'nightJournal',-.21,0,0,.86)
    prop(p,'draught',.61,0,0,.55)
  },
  juror(p){
    prop(p,'velvetSeat',0,0,-.47,1.21)
    for(const s of sides)p.box('pier',s*.66,.57,0,.16,1.14,1.36)
    p.box('ink',0,1.01,.53,1.56,.2,.26)
    p.box('penny',0,1.14,.53,1.61,.05,.29)
  },
  witness(p){
    prop(p,'contract',-.36,0,0,.85)
    prop(p,'sealPress',.58,0,0,.61)
  },
  rareChest(p){
    p.box('calf',0,.32,0,1.88,.64,1.17)
    prop(p,'rareBooks',-.36,.65,0,.82)
    books(p,.31,.65,.17,5)
    p.box('penny',0,.46,.6,.24,.2,.06)
  },
  pricing(p){
    prop(p,'lens',-.58,0,0,.64)
    prop(p,'loosePage',.23,0,0,.81)
    p.ring('penny',.52,.19,0,.23,.026,PI/2)
  },
  seatBox(p){
    prop(p,'velvetSeat',0,0,-.23,1.06)
    for (const s of sides)p.box('plush',s*.73,.58,0,.18,1.17,1.43)
    p.box('gilt',0,.88,.51,1.55,.12,.31)
    prop(p,'operaGlass',0,.96,.48,.53)
  },
  wagerWheel(p){
    // 轮盘旁的四列投注格、筹码托与赔率牌共同组成下注区。
    p.k.add('roulette',{x:-.34,z:-.18,scale:.87})
    p.box('ink',.67,.43,-.16,.76,.86,1.31)
    p.box('plush',.67,.88,-.16,.73,.06,1.27)
    repeat(16,i=>p.box(i%2?'claret':'coal',.42+(i%4)*.164,.923,Math.floor(i/4)*.23-.62,.147,.026,.19))
    prop(p,'chips',.67,.93,.31,.44)
    prop(p,'oddsBoard',.54,.92,-.88,.59)
  },
  cardBooth(p){
    prop(p,'velvetSeat',-.46,0,-.51)
    prop(p,'oddsBoard',.57,0,-.83,.61)
    p.box('ink',0,.47,.21,1.86,.94,.77)
    prop(p,'playingFan',-.41,.96,.49,.67)
    prop(p,'shoe',.41,.95,.12,.42)
  },
  decanter(p){
    panel(p,1.96,2.19)
    repeat(3,i=>{
      p.box('calf',0,.19+i*.68,.26,2.11,.083,.59)
      repeat(5,j=>bottle(p,j*.37-.74,.24+i*.68,.31,'poppy'))
    })
    prop(p,'wine',0,0,-.57,.79)
  },
  nightStand(p){
    prop(p,'keys',0,0,-.43)
    p.box('ink',0,.42,0,1.69,.84,.78)
    prop(p,'handBell',0,.85,.05)
  },
  travelBed(p){
    p.k.add('bed',{x:0,z:-.41,yaw:PI/2,tier:2,scale:.83})
    prop(p,'curtain',0,0,-1.11,.91)
    prop(p,'luggage',-.82,0,.38,.48)
  },
  stageWing(p){
    for(const s of sides){
      p.box('plush',s*.86,1.03,0,.37,2.07,.32,0,0,-s*.061)
      p.ring('gilt',s*.86,.96,0,.25,.035,PI/2)
    }
    prop(p,'goldLyre',0,0,0,.91)
  },
  bollard(p){
    p.cyl('pier',0,.17,0,.34,.48,.34,8)
    p.cyl('shaft',0,.61,0,.21,.26,.69,8)
    p.cyl('penny',0,.98,0,.31,.28,.13,8)
    p.ring('shaft',0,.61,.32,.21,.056)
  }
}
// 窄面凸窗上的小书库。层板深度同时限定书脊和桌面物品，避免伸到门外通道。
export function bookBay(p,w,h,edition=0) {
  const rows=Math.max(2,Math.floor(h/.4)),cols=Math.ceil(w/.135)
  p.box('panel',0,h/2,-.17,w,h,.09)
  for(const side of sides)p.box('walnut',side*w*.5,h/2,-.05,.066,h,.29)
  repeat(rows,(r)=>{
    const y=r*h/rows
    p.box('calf',0,y+.02,-.05,w,.045,.31)
    const n=p.fine?cols:Math.max(3,Math.ceil(cols/2))
    repeat(n,j=>{
      const ix=(r*13+j*7+edition)%11,x=(j+.5-n/2)*w/n
      const height=(h/rows-.044)*(.68+.029*ix)
      p.box(['claret','ink','woad','plush','calf','damask'][ix%6],x,y+.04+height/2,-.028,
        w/n-.012,height,.204)
      if(p.lod&&ix%3)p.box(ix<5?'vellum':'penny',x,y+.093,.082,w/n-.025,.021,.01)
    })
  })
  p.box('walnut',0,h,-.048,w+.08,.064,.33)
}

// 按实际沿街道具占地装配。层层外挑的铁托从勒脚朝岩壁回收。
export function corbels(p,w,d,depth,iron=false){
  const n=Math.max(2,Math.ceil(w/2.4)),material=iron?'shaft':'shale'
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5),z=-d+.21
    p.box(material,x,-.32,-d*.5,.32,.21,d+.18)
    p.rod(material,[x,-.38,z],[x,-depth,-.32],iron?.115:.22)
    if(p.lod)p.rod('penny',[x,-.38,z+.23],[x,-depth+.13,-.33],.042)
  }
  p.box('damp',0,-.22,-d+.12,w+.15,.42,.47)
}

export function ticketBooth(p,name){
  const river=name==='river_steps',w=river?2.85:3.43
  // 服务点的 Front.at 为工作面前方，柜台前沿反向移至实际台口。
  const pose=p.ctx.lot.workface[0],back=Math.hypot(pose.at.x-pose.front.x,pose.at.z-pose.front.z)
  p.place(0,0,-back,()=>{
    p.box('panel',0,1.23,-1.88,w,2.46,.16)
    for(const side of sides)p.box('shaft',side*(w/2-.12),1.28,-.15,.16,2.56,.18)
    p.box('walnut',0,.45,-.32,w,.89,.56)
    p.box('penny',0,.92,-.32,w+.15,.09,.72)
    p.box('tileRoof',0,2.61,-.9,w+.42,.25,2.63,.17)
    p.ring('penny',0,2.25,-.13,.27,.041)
    prop(p,river?'gauge':'tideClock',.49,1,-1.32,.53)
    prop(p,river?'ticketPunch':'contract',-.69,.97,-.29,.61)
    p.k.addModel('street.signage.blackwellBracket',{x:w*.4,y:1.91,z:.07,scale:.68})
  })
}
