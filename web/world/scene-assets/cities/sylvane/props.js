import { repeat, sides, tau } from './materials.js'
const {sin,cos,PI}=Math
export function prop(p,name,x=0,y=0,z=0,scale=1,yaw=0) {
  p.place(x,y,z,props[name],yaw,scale)
}
// 林带与窗台都用地面为原点。攀藤调用方传入的是上端挂点。
export function vine(p,x,top,z,scale=1,yaw=0,ivy=false) {
  const height=ivy?2.143:2.438
  p.model(ivy?'nature.ivy.wall':'nature.vine.hang',{x,y:top-height*scale,z,scale,yaw},()=>{
    p.curve('shade',5,t=>[.13*sin(t*7),t*height,.04*cos(t*6)],.042)
    repeat(5,i=>p.box('crown',.12*cos(i),.22+i*.41,0,.25,.32,.05,0,.3,i%2?.47:-.47))
  })
}
export function plant(p,id,x,y,z,scale=1,yaw=0) {
  p.model('nature.'+id,{x,y,z,scale,yaw},()=>{
    if(id.startsWith('tree.')) {
      const giant=id==='tree.giant.sylvane',h=giant?29:8,r=giant?10:2.8
      p.cyl('peel',0,h*.37,0,r*.08,r*.23,h*.74,8)
      repeat(4,(i,a)=>{
        const x=cos(a)*r*.68,z=sin(a)*r*.68,y=h*(.58+.09*i)
        p.rod('peel',[0,h*.4,0],[x,y,z],r*.06)
        p.ball(i%2?'crown':'shade',x,y,z,r*.66,h*.16,r*.62)
      })
    } else if(id.startsWith('rock.')){
      const r={'rock.s':.32,'rock.m':.69,'rock.l':1.33}[id]
      p.cyl('weatheredStone',0,r*.35,0,r*.68,r,r*.84,7)
    } else if(id==='lilypad') p.cyl('crown',0,.025,0,.33,.3,.045,9)
    else if(id==='mushroom'){
      p.cyl('cream',0,.14,0,.043,.083,.28)
      p.cyl('orchid',0,.31,0,.04,.19,.14,7)
    } else if(id==='reeds'||id.startsWith('grass.')){
      const h=id==='reeds'?1.14:.37
      repeat(4,i=>p.rod('shade',[0,0,0],[.17*cos(i*4),h*(.8+.1*i),.21*sin(i*4)],.034))
    } else if(id.startsWith('flowers.')) stems(p,3,.22,'orchid')
    else p.ball('crown',0,.32,0,.69,.44,.58)
  })
}
export function lamp(p,x,top,z,scale=1) {
  p.model('street.paperLantern',{x,y:top,z,scale},()=>p.k.add('lantern',{lights:false,scale:1.32}))
}
export function planter(p,x,y,z,scale=1,yaw=0) {
  p.model('street.flowerBox',{x,y,z,scale,yaw},()=>{
    p.box('heart',0,.21,0,1.54,.43,.53)
    stems(p,5,.29,'cream')
  })
}
function stave({cyl,ring},r,h,mat='heart') {
  cyl(mat,0,h/2,0,r,r*.83,h)
  for (const y of [.15,.84]) ring('chain',0,h*y,0,r*(.84+.16*y),.032,PI/2)
}
function stems(p,n,r,kind) {
  repeat(n,(i,a)=>{
    const x=cos(a)*r,z=sin(a)*r,h=.53+.21*sin(i*7)
    p.rod('crown',[x*.5,0,z*.5],[x,h,z],.018)
    p.ball('dawnleaf',x*.8,h*.55,z*.8,.14,.052,.085)
    p.ball(kind,x,h,z,.1,.13,.1)
    if (p.fine) p.ball('cream',x,h+.09,z,.061,.06,.064)
  })
}
function vial(p,x,y,z,kind) {
  p.ball(kind,x,y+.18,z,.135,.18,.135)
  p.cyl('flask',x,y+.37,z,.052,.056,.19,8)
  p.cyl('spur',x,y+.48,z,.046,.035,.075,8)
  p.ring('wire',x,y+.27,z,.112,.014,PI/2)
}
function rack(p,w,h) {
  for (const s of sides) p.box('heart',s*(w/2-.06),h/2,0,.12,h,.5)
  for (const y of [.1,h]) p.box('cane',0,y,0,w,.08,.6)
}
function leafFan(p,r,mat) {
  repeat(8,(i,a)=>p.place(0,0,0,()=>{
    p.box(mat,0,.3,r*.45,.23,.065,r,-.48,0,i*.15)
    p.rod('cane',[0,.06,0],[0,.57,r*.85],.015)
  },a))
}
export const props={
  resinLamp(p) {
    p.cyl('wire',0,.11,0,.24,.32,.22)
    p.cyl('sap',0,.48,0,.128,.199,.61,8)
    repeat(5,(i,a)=>p.rod('verdigris',[.24*cos(a),.17,.24*sin(a)],[.1*cos(a),.91,.1*sin(a)],.021))
    p.cyl('verdigris',0,.9,0,.07,.24,.19)
    p.ring('wire',0,1.07,0,.11,.025)
  },
  petalLamp(p) {
    p.cyl('heart',0,.66,0,.049,.1,1.32)
    leafFanAt(p,1.03,.4,'verdigris')
    p.k.add('lantern',{y:2.12,lights:false,remap:{lacquer:'copperPatina'}})
  },
  flowers(p) {stave(p,.54,.38);plant(p,'flowers.2',0,.36,0,1.14)},
  fern(p) {plant(p,'bush.1',0,0,0)},
  mossBed(p) {
    p.box('heart',0,.24,0,1.8,.46,.85)
    repeat(3,i=>plant(p,'grass.tuft.2',i*.56-.56,.43,0,.78,i*2))
    p.box('oath',.51,.72,.29,.28,.18,.04,-.2)
  },
  sporeLog(p) {
    p.rod('peel',[-.91,.28,0],[.9,.27,.08],.29)
    repeat(3,i=>plant(p,'mushroom',i*.48-.48,.52,.08*sin(i),.76,i))
  },
  still(p) {
    stave(p,.54,.46,'chain')
    p.ball('kettle',0,.92,0,.64,.71,.62)
    p.cyl('kettle',0,1.6,0,.12,.42,.44)
    p.curve('kettle',10,t=>[t*1.12,1.8+.51*sin(t*PI)-t*.52,0],.076)
    p.cyl('verdigris',1.12,.72,0,.32,.28,1)
    if(p.lod)p.curve('wire',36,t=>[1.12+.33*cos(t*tau*4),1.28-.94*t,.33*sin(t*tau*4)],.034)
    p.rod('wire',[1.12,.64,0],[1.12,.52,.58],.04)
    vial(p,1.12,0,.58,'sap')
  },
  mortar(p) {
    p.cyl('stone',0,.25,0,.45,.27,.46)
    p.cyl('shade',0,.485,0,.39,.39,.013)
    p.rod('cane',[-.12,.37,0],[.53,1.1,.16],.094)
    p.ball('cream',.53,1.1,.16,.14,.16,.14)
  },
  oilFlight(p) {
    p.box('heart',0,.04,0,1.6,.08,.52)
    ;['sap','kettle','orchid','crown','bloom'].forEach((c,i)=>vial(p,i*.3-.6,.09,0,c))
  },
  press(p) {
    rack(p,1.52,1.72)
    p.cyl('verdigris',0,1.33,0,.1,.11,1.52)
    repeat(2,i=>p.box('spur',0,.39+i*.3,0,1.24,.16,.9))
    p.rod('chain',[-.78,2.02,0],[.66,2.02,0],.06)
    repeat(4,i=>p.box('oath',0,.49+i*.036,0,1.05,.03,.7,0,.03*i))
  },
  herbAirer(p) {
    rack(p,2,2.06)
    repeat(6,i=>{
      const x=i*.28-.7
      p.rod('knot',[x,2,0],[x,1.62,0],.025)
      p.cyl(i%2?'dawnleaf':'crown',x,1.36,0,.03,.16,.62,7)
      p.ring('knot',x,1.57,0,.079,.02,PI/2)
    })
  },
  alembicTree(p) {
    p.cyl('chain',0,.95,0,.04,.08,1.9)
    repeat(5,(i,a)=>{
      const x=.49*cos(a),z=.47*sin(a),y=.54+i*.3
      p.rod('wire',[0,y,0],[x,y,z],.032)
      p.ring('wire',x,y,z,.135,.022,PI/2)
      vial(p,x,y-.18,z,i%2?'sap':'flask')
    })
  },
  mossAtlas(p) {
    for(const s of sides) {
      p.box('crown',s*.36,.11,0,.76,.18,1,0,0,s*.15)
      p.box('oath',s*.36,.22,0,.71,.06,.94,0,0,s*.15)
      p.rod('shade',[s*.2,.27,.3],[s*.52,.3,-.29],.024)
      repeat(3,i=>p.ball('crown',s*(.28+.09*i),.29+i*.012,.14-i*.14,.11,.03,.07))
    }
  },
  oathScales(p) {
    p.cyl('heart',0,.94,0,.07,.21,1.88)
    p.rod('wire',[-.91,1.85,0],[.91,1.85,0],.046)
    for(const s of sides){
      repeat(3,(i,a)=>p.rod('knot',[s*.83,1.84,0],[s*.83+.33*cos(a),1,.33*sin(a)],.014))
      p.cyl('wire',s*.83,.92,0,.36,.12,.16)
    }
    p.ball('bloom',0,2,0,.12,.23,.12)
  },
  knotArchive(p) {
    rack(p,2.1,2.4)
    repeat(8,i=>{
      const x=i*.23-.81,h=.45+.5*cos(i)*.5
      p.rod('knot',[x,2.38,0],[x,h,0],.028)
      repeat(i%4+1,j=>p.ring('knot',x,h+.2*j,0,.073,.025))
      p.box('oath',x,h-.1,0,.17,.26,.051,0,0,.2*sin(i))
    })
  },
  councilSeat(p) {
    stave(p,.58,.56)
    repeat(7,i=>p.rod('cane',[(i-3)*.14,.48,-.41],[(i-3)*.2,2-.21*Math.abs(i-3),-.61],.094))
    p.ball('crown',0,.63,0,.56,.1,.48)
  },
  sunHarp(p) {
    p.curve('cane',16,t=>[.87*sin(PI*t),.1+2*t,0],.094)
    p.rod('heart',[0,.1,0],[0,2.1,0],.08)
    repeat(10,i=>p.rod('wire',[0,.27+i*.17,0],[.87*sin(PI*(.17+i*.17)/2),.27+i*.17,0],.012))
    p.cyl('wire',0,2.17,0,.012,.12,.29,6)
  },
  windChimes(p) {
    p.ring('wire',0,1.42,0,.56,.041,PI/2)
    repeat(9,(i,a)=>{
      const x=cos(a)*.54,z=sin(a)*.54
      p.rod('knot',[0,1.97,0],[x,1.4,z],.017)
      p.cyl('cane',x,1-.04*i,z,.043,.06,.8+.08*i)
    })
  },
  ledger(p) {
    repeat(4,i=>p.box(i===3?'oath':'peel',0,.068+.123*i,0,.86,.118,.57,0,.12*sin(i)))
    p.rod('wire',[-.22,.52,.12],[.13,.56,-.12],.02)
    p.ball('cream',.15,.59,-.14,.09,.037,.15)
  },
  cargoNet(p) {
    p.box('spur',0,.54,0,1.44,1,.99)
    repeat(5,i=>p.rod('knot',[i*.31-.62,0,.53],[i*.31-.62,1.05,.53],.026))
    for(const s of sides)for(const z of [-.53,.53])p.rod('knot',[s*.72,0,z],[0,1.96,0],.037)
    p.ring('chain',0,2.05,0,.16,.041)
  },
  resinCask(p) {
    stave(p,.5,1.27)
    p.cyl('sap',0,1.28,0,.47,.47,.032)
    p.rod('kettle',[0,.41,.42],[0,.4,.77],.075)
    p.box('wire',0,.53,.63,.29,.055,.05)
  },
  logSled(p) {
    for(const s of sides)p.box('chain',0,.1,s*.57,3.21,.2,.14)
    repeat(4,i=>{
      const y=.41+Math.floor(i/2)*.55,z=(i%2-.5)*.59
      p.rod('peel',[-1.46,y,z],[1.3,y,z],.29)
      p.rod('cane',[1.28,y,z],[1.34,y,z],.24)
    })
    for(const x of sides)p.ring('chain',x,.7,0,.79,.038,0,PI/2)
  },
  pulley(p) {
    p.ring('chain',0,.55,0,.49,.08)
    p.ring('wire',0,.55,0,.32,.038)
    repeat(8,(i,a)=>p.rod('heart',[0,.55,0],[cos(a)*.47,.55+sin(a)*.47,0],.05))
    p.rod('chain',[0,.55,-.21],[0,.55,.21],.115)
  },
  ropeCoil(p) {
    p.model('street.rope',{},()=>{
      repeat(6,i=>p.ring('knot',0,.054+.098*i,0,.46,.056,PI/2))
      p.curve('knot',9,t=>[.45+.21*sin(t*6),.59-.54*t,.9*t],.044)
    })
  },
  brake(p) {
    p.box('chain',0,.25,0,1,.5,.67)
    p.rod('kettle',[-.1,.36,0],[.46,1.36,0],.066)
    p.ball('lacquer',.46,1.38,0,.16,.16,.16)
    repeat(5,i=>p.box('wire',i*.16-.37,.53,.21,.052,.065,.19))
  },
  saw(p) {
    p.rod('chain',[0,.78,-.065],[0,.78,.065],.69)
    repeat(18,(i,a)=>p.box('iron',.68*cos(a),.78+.68*sin(a),0,.21,.145,.09,0,0,a+.46))
    p.ring('wire',0,.78,.076,.26,.039)
    p.rod('kettle',[0,.78,-.22],[0,.78,.22],.112)
  },
  gauge(p) {
    p.cyl('kettle',0,.46,0,.063,.12,.92)
    p.rod('cream',[0,1,-.12],[0,1,.07],.36)
    p.ring('wire',0,1,.09,.36,.056)
    p.rod('lacquer',[0,1,.12],[.18,1.23,.12],.026)
  },
  furnaceLamp(p) {
    for(const x of sides)p.rod('chain',[x*.45,0,0],[0,1.48,0],.055)
    p.rod('chain',[0,1.46,-.55],[0,1.46,.07],.44)
    p.ball('daylight',0,1.46,.12,.4,.4,.14)
    repeat(4,i=>p.box('iron',0,1.21+i*.17,.25,.78,.027,.052))
  },
  bow(p) {
    p.curve('heart',12,t=>[.5*sin(t*PI),.02+t*2,0],.045)
    p.rod('knot',[0,.02,0],[0,2.02,0],.013)
    p.rod('wire',[.48,.84,0],[.48,1.17,0],.065)
  },
  quiver(p) {
    stave(p,.24,.88,'peel')
    repeat(6,(i,a)=>{
      p.rod('cane',[0,.2,0],[.27*cos(a),1.56,.27*sin(a)],.022)
      p.box('cream',.25*cos(a),1.44,.25*sin(a),.11,.22,.035,0,a)
    })
  },
  bullseye(p) {
    for (const s of sides)p.rod('heart',[s*.52,0,0],[0,1.48,-.1],.077)
    ;['knot','cream','crown','cream','lacquer'].forEach((m,i)=>p.rod(m,[0,1.41,.036*i],[0,1.41,.036*i+.044],.64-i*.13))
  },
  score(p) {
    rack(p,1.7,1.7)
    repeat(4,i=>{
      p.rod('chain',[-.8,.39+i*.32,0],[.8,.39+i*.32,0],.017)
      repeat(5,j=>p.ball(i%2?'wire':'verdigris',-.63+j*.16+.24*(i%3),.39+i*.32,0,.065,.1,.1))
    })
  },
  mask(p) {
    for (const s of sides){
      p.ball('orchid',s*.34,.73,0,.43,.34,.1)
      p.ball('oath',s*.23,.32,0,.28,.22,.084)
      p.ring('tar',s*.45,.75,.11,.135,.041)
      p.rod('wire',[0,.89,0],[s*.31,1.3,0],.02)
    }
    p.ball('tar',0,.55,.08,.095,.44,.08)
  },
  cocoon(p) {
    p.ball('cream',0,.83,0,.38,.76,.38)
    p.curve('knot',42,t=>[.39*sin(t*PI)*cos(32*t),.05+1.56*t,.39*sin(t*PI)*sin(32*t)],.026)
    p.ring('chain',0,1.63,0,.11,.032)
  },
  eyepiece(p) {
    repeat(3,(i,a)=>p.rod('verdigris',[.59*cos(a),0,.59*sin(a)],[0,1.28,0],.043))
    p.rod('tar',[0,1.76,-.81],[0,1,.62],.18)
    p.ball('lens',0,1.78,-.84,.18,.19,.08)
    p.ring('wire',0,1,.62,.17,.033,.47)
  },
  earHorn(p) {
    p.cyl('chain',0,.55,0,.04,.13,1.1)
    repeat(6,i=>p.ring('kettle',0,1.1,.13*i,.12+.015*i*i,.085))
    p.ring('wire',0,1.1,.73,.52,.04)
  },
  echoStone(p) {
    p.cyl('basalt',0,.71,0,.34,.57,1.41,6)
    repeat(3,i=>p.ring('sap',0,1,.4,.1+i*.091,.016))
    p.ball('shade',.08,1.39,0,.39,.12,.37)
  },
  rootSeal(p) {
    p.ring('peel',0,.74,0,.63,.13)
    repeat(7,(i,a)=>p.rod('knot',[.58*cos(a),.74+.58*sin(a),0],[.58*cos(a+2.7),.74+.58*sin(a+2.7),.08],.021))
    p.ball('sap',0,.74,.12,.13,.21,.09)
  },
  teaService(p) {
    p.box('tar',0,.04,0,1.65,.08,.83)
    p.ball('verdigris',0,.33,0,.34,.26,.28)
    p.ring('wire',0,.58,0,.24,.035)
    p.rod('verdigris',[.26,.29,0],[.49,.52,0],.072)
    for(const s of sides)p.cyl('cream',s*.64,.21,.17,.139,.094,.24)
  },
  tastingWheel(p) {
    p.cyl('heart',0,.43,0,.09,.3,.86)
    p.cyl('wire',0,.88,0,.79,.75,.08)
    repeat(8,(i,a)=>{
      p.cyl('cream',.56*cos(a),.99,.56*sin(a),.16,.1,.14)
      p.ball(i%2?'orchid':'dawnleaf',.56*cos(a),1.07,.56*sin(a),.14,.05,.13)
    })
  },
  brewVat(p) {
    stave(p,.81,1.07)
    p.ball('kettle',0,1.11,0,.8,.19,.79)
    p.curve('kettle',6,t=>[t*.91,1.21+.54*sin(t*2.71),0],.069)
    p.ring('wire',0,.78,.75,.21,.04)
  },
  hammock(p) {
    for(const s of sides)p.rod('heart',[s*1.43,0,0],[s*1.52,1.52,0],.09)
    repeat(9,i=>p.curve(i%2?'cream':'knot',8,t=>[(t-.5)*3,.5+4*(t-.5)**2,(i-4)*.12*sin(t*PI)],.067))
  },
  keyBoard(p) {
    p.box('heart',0,.73,0,1.32,1.46,.12)
    repeat(8,i=>{
      const x=(i%4)*.32-.48,y=.55+.61*Math.floor(i/4)
      p.ring('wire',x,y,.1,.088,.021)
      p.box('wire',x,y-.2,.1,.04,.3,.04)
      p.box('wire',x+.04,y-.31,.1,.12,.07,.04)
    })
  },
  rainSpout(p) {
    p.cyl('verdigris',0,1,0,.077,.14,2)
    p.rod('cane',[0,1.99,0],[0,1.7,.94],.12)
    repeat(4,i=>p.rod('flask',[0,1.71,.94],[0,.21+i*.07,.94+.1*i],.027))
    p.cyl('stone',0,.17,1.09,.59,.44,.34)
    p.cyl('sap',0,.35,1.09,.52,.52,.03)
  },
  washStand(p) {
    p.model('interior.washstand',{},()=>{
      rack(p,1.28,1.06)
      p.cyl('verdigris',0,1.2,0,.51,.3,.22)
    })
    p.box('heart',0,1.45,-.27,.082,1.2,.078)
    p.ring('wire',0,1.93,-.23,.51,.06)
    p.ball('flask',0,1.93,-.23,.48,.48,.049)
  },
  lampOil(p) {
    p.ball('sap',0,.52,0,.38,.52,.38)
    p.cyl('knot',0,.95,0,.16,.21,.16)
    p.ring('wire',.25,.81,0,.19,.042)
    p.box('oath',0,.49,.37,.32,.25,.036)
  },
  smoker(p) {
    p.cyl('tar',0,.56,0,.44,.61,1.12,9)
    p.cyl('kettle',0,1.31,0,.12,.6,.38)
    p.box('cinder',0,.41,.54,.49,.42,.065)
    p.rod('chain',[0,1.49,0],[0,2.14,0],.118)
  },
  dreamScreen(p) {
    repeat(3,i=>p.place((i-1)*.8,0,i%2?-.14:0,()=>{
      p.box('cream',0,1.01,0,.81,1.94,.071)
      for(const s of sides)p.box('heart',s*.406,1,0,.06,2.13,.09)
      p.ring('verdigris',0,1.21,.049,.32,.027)
      p.ball('crown',0,1.21,.055,.1,.22,.03)
    },(i-1)*-.36))
  },
  resinTap(p) {
    p.cyl('peel',0,.86,0,.43,.51,1.72)
    p.rod('wire',[0,1.3,.38],[0,1.14,.92],.058)
    p.ball('sap',0,1,.91,.042,.09,.042)
    p.place(0,0,.85,()=>stave(p,.28,.51))
  },
  transportHook(p) {
    p.rod('chain',[0,1.98,0],[0,.75,0],.06)
    p.curve('chain',9,t=>[.26-.26*cos(PI*t),.75-.46*sin(PI*t),0],.077)
    p.ring('wire',0,1.99,0,.14,.044)
  },
  canopyChart(p) {
    rack(p,2.2,1.91)
    p.box('oath',0,1.06,0,2,1.46,.08)
    repeat(5,i=>{
      const x=-.69+i*.34,y=.9+.27*sin(i*2)
      p.ring('shade',x,y,.07,.136,.028)
      p.rod('verdigris',[x,y,.07],[0,1.62,.07],.017)
    })
  }
}
function leafFanAt(p,y,r,m){p.place(0,y,0,()=>leafFan(p,r,m))}

// 市集招幌的两种系法。沿局部 +Z 伸出，始终留出门前 1.15 m 站位。
export function shingle(p,x,y,token,seed) {
  const s=Math.sign(x)||1
  p.model('street.signage.sylvaneBracket',{x,y,z:.11,w:.92,h:.65,d:.27,yaw:s*1.57})
  p.rod('wire',[x,y+.4,-.24],[x,y+.4,.91],.047)
  for(const z of [.34,.79])p.rod('chain',[x,y+.4,z],[x,y-.16,z],.024)
  p.place(x,y-.49,.57,()=>{
    if(seed%3===0) p.cyl('heart',0,0,0,.39,.45,.69,8)
    else p.box('heart',0,0,0,.78,.69,.13,0,0,seed%3===1?.13:-.08)
    for(const a of sides) {
      const z=a*(seed%3===0?.45:.083)
      p.ring('wire',0,0,z,.26,.024)
      p.box(token,0,0,z,.18,.34,.045,0,0,.61)
    }
  },s*1.57)
}

// 一截架空廊板下的斜撑、卸力箍和枝端回钩。
export function fork(p,start,end,r) {
  const [x,y,z]=start,[u,v,w]=end
  const elbow=[x*.35+u*.65,y*.42+v*.58-1.1,z*.35+w*.65]
  p.rod('peel',start,elbow,r)
  p.rod('peel',elbow,end,r*.74)
  p.rod('heart',[u,v-.53,w],[u,v+.07,w],r*.92)
  if(!p.lod)return
  p.ring('rope',u,v-.46,w,r*.94,.066,Math.PI/2)
  p.ring('wire',u,v-.23,w,r*.94,.035,Math.PI/2)
  p.ball('joint',elbow[0],elbow[1]+r*.63,elbow[2],r*1.6,r*.52,r)
}

// 杉枝末端的短苔帘与枝杈共用剖切组，挂点在枝芯，叶尖向林外倾斜。
export function curtain(p,arm,angle,seed) {
  const [x,y,z]=arm
  p.place(x,y,z,()=>{
    const length=1.15+.23*sin(seed*3)
    p.rod('peel',[0,0,0],[length,-.16,.18],.078)
    repeat(3,i=>{
      const u=(i+1)/3,h=.47+.26*sin(i*2+seed)
      const stem=[length*u,-.16*u,.18*u]
      const tip=[stem[0]+.14,-h-.15,stem[2]]
      p.rod('joint',stem,tip,.022)
      p.ball(i%2?'shade':'crown',...stem,.36,.21,.29)
      p.ball('crown',...tip,.16,.095,.12)
    })
  },-angle)
}
