import {around,sides,tau,detail} from './materials.js'

export function put(k,name,x,y,z,scale=1,yaw=0) {
  k.at(x,y,z,props[name],yaw,scale)
}
export function pipe(k,a,b,r=.16,mat='feed') {
  k.rod(mat,a,b,r)
  for(const t of [.05,.95]){
    const at=u=>a.map((v,i)=>v+(b[i]-v)*u)
    k.rod('hoist',at(t-.03),at(t+.03),r*1.3)
    if(k.lod===2) k.rod('brass',at(t-.009),at(t+.009),r*1.35)
  }
}
export function icicles(k,x,y,z,w,n=8) {
  if(!k.lod)return
  for(let i=0;i<n;i++){
    const h=.19+Math.abs(Math.sin(i*14.8+x))*((i%3)? .4:.75)
    k.cylinder('floe',x+w*((i+.5)/n-.5),y-h/2,z,.08,.006,h,5)
  }
}
// 排气口可见的是内衬、泄压阀和防雪罩。空气中的光散射交给场景管线。
export function reliefCap(k,x,y,z,r,hot) {
  k.at(x,y,z,()=>{
    k.cylinder('hoist',0,0,0,.35,.38,.16,10)
    k.cylinder(hot?'cinder':'underIce',0,.09,0,.27,.27,.04,10)
    for(const s of sides)k.rod('feed',[s*.29,0,0],[s*.29,.39,0],.036)
    k.cylinder('feed',0,.42,0,.12,.46,.23,10)
    k.cylinder('bank',0,.51,0,.11,.36,.16,10)
  },0,r)
}

export function snowLine(k,a,b,r) {
  const lift=p=>[p[0],p[1]+r*.92,p[2]]
  k.rod('bank',lift(a),lift(b),r*.51)
}

// 屋脊沿 X，前坡向街面。端墙和下檐随屋顶一起缩放。
export function lodgeRoof(k,w,d,h,bays=0) {
  k.add('pitchedRoof',{tier:2,w,d,h,mat:'snowRoof',trim:'cedarWood',
    remap:{bronze:'copper',darkWood:'cedarWood'},lights:false})
  if(!k.hasModel('arch.pitchedRoof.t2')) {
    for(let j=0;j<10;j++) k.box('barkSeal',0,h*(j+.5)/10,0,w-.4,h/10,(d-.24)*(1-j/10))
  }
  const n=Math.ceil(w/3.6)
  for(let i=0;i<n;i++) {
    const x=w*((i+.5)/n-.5),span=w/n
    detail(k,'arch.eave.velk',{x,y:-.32,z:d*.5-.19,w:span,h:.49},()=>{
      k.box('oxblood',x,-.13,d*.5-.17,span,.3,.31)
    })
    if(k.lod && bays) detail(k,'arch.ridgeCap',{x,y:h*.92,z:0,w:span,remap:{slate:'snowRoof',copperPatina:'copper'}},
      ()=>k.box('bank',x,h,0,span,.22,.36))
    if(k.lod && i%2===0) icicles(k,x,-.09,d/2+.05,span*.74,4+i%3)
  }
  if(k.lod && bays) for(let i=0;i<bays;i++) {
    const x=(i-(bays-1)*.5)*w/(bays+1),y=h*.26,z=d*.36
    detail(k,'arch.dormer',{x,y,z,w:2.08,h:1.78,d:2.1,remap:{slate:'snowRoof',darkWood:'lacquer'}},()=>{
      k.box('oxblood',x,y+.59,z,1.52,1.18,1.76)
      k.box('blueRoof',x,y+1.23,z,1.83,.2,2)
      k.box('lampwick',x,y+.57,z+.9,1,.8,.06)
    })
  }
}
function rail(k,w,h) {
  for(const s of sides) k.rod('hoist',[s*w/2,0,0],[s*w/2,h,0],.045)
  k.rod('barkSeal',[-w/2,h,0],[w/2,h,0],.065)
}
function tub(k,mat,r,h) {
  k.cylinder(mat,0,h/2,0,r,r*.82,h,10)
  for(const f of [.18,.87]) k.ring('hoist',0,f*h,0,r*(.82+.18*f),.028,tau/4)
}
function chest(k,w,h,d,mat) {
  k.box(mat,0,h/2,0,w,h,d)
  for(const s of sides) k.box('hoist',s*w*.34,h/2,0,.06,h+.03,d+.04)
  k.box('brass',0,h*.72,d*.51,.14,.17,.05)
}
function dial(k,r,mat) {
  k.rod('hoist',[0,r,0],[0,r,.12],r)
  k.ring('brass',0,r,.14,r,.052)
  k.rod(mat,[0,r,.12],[0,r,.15],r*.88)
  if(k.lod)around(12,(x,y)=>k.rod('hoist',[x*r*.68,r+y*r*.68,.16],[x*r*.82,r+y*r*.82,.16],.017))
}
function pulley(k,r) {
  k.ring('hoist',0,r,0,r,.073)
  k.ring('feed',0,r,.046,r*.86,.036)
  k.rod('brass',[0,r,-.15],[0,r,.18],.13)
  around(6,(x,y)=>k.rod('hoist',[0,r,0],[x*r,r+y*r,0],.045))
}

export const props={
  pressure(k) {
    dial(k,.44,'enamel')
    k.rod('oxblood',[0,.44,.18],[.25,.61,.18],.033)
    k.ball('hoist',0,.44,.19,.07,.07,.04)
  },
  handwheel(k) {
    k.rod('feed',[0,.55,-.42],[0,.55,.12],.13)
    k.ring('oxblood',0,.55,0,.53,.076)
    around(5,(x,y)=>k.rod('oxblood',[0,.55,0],[.52*x,.55+.52*y,0],.044))
    k.rod('barkSeal',[0,1.08,0],[0,1.08,.25],.055)
  },
  radiator(k) {
    for(let i=0;i<8;i++)k.box('feed',i*.18-.63,.5,0,.128,.87,.42)
    for(const y of [.18,.84])pipe(k,[-.87,y,0],[.87,y,0],.095,'returnPipe')
    put(k,'handwheel',.78,.65,.2,.32)
  },
  calorimeter(k) {
    k.box('hoist',0,.58,0,.62,1.16,.42)
    for(let i=0;i<4;i++) {
      k.box('lampwick',i*.13-.2,.57,.225,.075,.34+.17*i,.05)
      k.box('brass',i*.13-.2,.64+.08*i,.26,.1,.05,.045)
    }
    pipe(k,[-.55,.2,0],[.56,.2,0],.076)
  },
  ticketRoll(k) {
    k.rod('notice',[-.32,.24,0],[.32,.24,0],.22)
    k.box('notice',0,.035,.32,.6,.04,.7)
    for(let i=0;i<4;i++)k.box('oxblood',0,.065,.2+.13*i,.43,.015,.033)
  },
  soulRack(k) {
    chest(k,1.52,.34,.62,'hoist')
    for(let i=0;i<6;i++) {
      const x=i*.225-.56
      k.cylinder('mirror',x,.61,0,.073,.09,.54)
      k.cylinder('feed',x,.91,0,.105,.105,.09)
    }
    k.box('brass',0,.54,.16,1.46,.06,.05)
  },
  spanner(k) {
    k.rod('hoist',[0,0,0],[.28,1.04,0],.074)
    k.ring('brass',0,.1,0,.11,.032)
    for(const s of sides) k.rod('hoist',[.26,.95,0],[.34+s*.17,1.28,0],.075)
  },
  bell(k) {
    k.ball('hoist',0,.13,0,.1,.13,.1)
    k.cylinder('brass',0,.42,0,.21,.4,.48)
    k.vault('brass',0,.65,0,.215,.16)
    k.ring('feed',0,.21,0,.4,.04,tau/4)
    k.ring('hoist',0,.86,0,.1,.04)
  },
  crackedBell(k) {
    props.bell(k)
    k.rod('hoist',[.06,.18,.4],[-.07,.42,.31],.023)
    k.rod('hoist',[-.07,.42,.31],[.055,.62,.23],.023)
    put(k,'spanner',.47,0,0,.73)
  },
  cableReel(k) {
    for(const s of sides)k.at(0,0,s*.34,t=>pulley(t,.64))
    k.rod('barkSeal',[0,.64,-.34],[0,.64,.34],.38)
    for(let j=-3;j<=3;j++) k.ring('hoist',0,.64,j*.08,.46,.044)
  },
  brake(k) {
    chest(k,.8,.48,.6,'hoist')
    k.rod('brass',[0,.45,0],[-.33,1.29,.08],.052)
    k.ball('oxblood',-.33,1.29,.08,.14,.14,.14)
    k.ring('feed',0,.48,.1,.32,.022)
  },
  postBag(k) {
    k.ball('felt',0,.38,0,.41,.4,.26)
    k.ring('barkSeal',0,.7,0,.23,.037)
    k.box('notice',0,.48,.245,.36,.21,.03)
    k.ball('oxblood',0,.46,.27,.06,.06,.023)
  },
  mailSlot(k) {
    k.box('oxblood',0,.9,0,1.45,1.8,.64)
    for(let x=-1;x<=1;x++)for(let j=0;j<4;j++){
      k.box('barkSeal',x*.46,.27+j*.42,.335,.4,.29,.045)
      k.box('notice',x*.46,.3+j*.42,.37,.24,.07,.08)
    }
  },
  snowshoes(k) {
    for(const s of sides) {
      k.at(s*.27,.62,0,t=>t.ring('barkSeal',0,0,0,.54,.05),0,[.39,1,1])
      for(let i=-2;i<=2;i++) k.box('felt',s*.27,.62+i*.15,.01,.35,.044,.08)
    }
  },
  sled(k) {
    for(const s of sides) {
      k.box('hoist',s*.4,.07,0,.09,.12,1.85)
      k.rod('hoist',[s*.4,.07,.9],[s*.4,.4,1.24],.054)
      k.box('barkSeal',s*.4,.2,0,.08,.24,1.38)
    }
    for(let i=-2;i<=2;i++)k.box('oxblood',0,.35,i*.32,1,.08,.28)
    put(k,'postBag',0,.38,0)
  },
  icePick(k) {
    k.rod('barkSeal',[0,.02,0],[0,1.35,0],.061)
    for(const s of sides)k.rod('hoist',[0,1.2,0],[s*.47,1.02,0],.075)
    k.box('rime',0,1.21,0,.2,.17,.15)
  },
  coreTray(k) {
    k.box('barkSeal',0,.09,0,1.62,.18,.85)
    for(let i=-2;i<=2;i++) k.rod(i%2?'underIce':'floe',[-.68,.25,i*.16],[.61,.25,i*.16],.077)
    k.box('notice',.61,.35,0,.15,.02,.74)
  },
  oreBasket(k) {
    tub(k,'barkSeal',.52,.6)
    around(7,(x,y,a,i)=>k.cylinder(i%3?'mirror':'floe',.32*x,.72,.32*y,.03,.2,.45+.24*x,5))
  },
  lamp(k) {
    k.cylinder('hoist',0,.1,0,.2,.32,.2,6)
    k.cylinder('lampwick',0,.46,0,.18,.24,.62,6)
    k.cylinder('feed',0,.84,0,.07,.35,.22,6)
    k.ring('hoist',0,1,0,.12,.032)
    around(4,(x,y)=>k.rod('hoist',[x*.22,.13,y*.22],[x*.19,.78,y*.19],.03))
  },
  tripod(k) {
    around(3,(x,y)=>k.rod('barkSeal',[x*.35,0,y*.35],[0,1.4,0],.052))
    k.rod('brass',[-.53,1.35,0],[.44,1.66,0],.125)
    k.rod('mirror',[.42,1.65,0],[.55,1.7,0],.155)
  },
  compass(k) {
    dial(k,.33,'mirror')
    for(const s of sides)k.rod(s>0?'oxblood':'hoist',[0,.33,.2],[.13*s,.33+s*.24,.2],.046)
    k.ring('feed',0,.76,0,.09,.03)
  },
  silverLens(k) {
    rail(k,1.06,.7)
    k.ring('brass',0,.72,.12,.52,.047)
    k.rod('mirror',[0,.72,.07],[0,.72,.15],.49)
    k.rod('hoist',[0,.18,0],[0,.7,0],.046)
  },
  cloak(k) {
    rail(k,1.7,1.77)
    for(let i=-1;i<=1;i++){
      k.cylinder(i?'felt':'oxblood',i*.5,.98,0,.16,.31,1.37,7)
      k.ball('rime',i*.5,1.56,0,.24,.15,.24)
      k.ring('brass',i*.5,1.75,0,.09,.026)
    }
  },
  pelts(k) {
    for(let j=0;j<4;j++){
      k.box(j%2?'barkSeal':'felt',0,.08+j*.16,0,1.35,.15,.8,0,j*.1)
      for(let x=-3;x<=3;x++)k.box('rime',x*.17,.08+j*.16,.4,.07,.08,.16)
    }
  },
  jerky(k) {
    rail(k,1.64,1.54)
    for(let i=-3;i<=3;i++){
      k.ring('hoist',i*.21,1.49,0,.084,.023)
      k.ball(i%2?'oxblood':'barkSeal',i*.21,1,0,.093,.45+.025*i,.116)
    }
  },
  stew(k) {
    k.ball('hoist',0,.41,0,.57,.42,.57)
    k.cylinder('copper',0,.68,0,.46,.43,.04)
    for(const s of sides)k.ring('brass',s*.57,.45,0,.14,.035)
    k.rod('barkSeal',[.2,.7,0],[.58,1.17,0],.045)
  },
  rationScale(k) {
    k.cylinder('hoist',0,.41,0,.052,.18,.82)
    k.rod('brass',[-.64,.89,0],[.64,.81,0],.038)
    for(const s of sides){
      for(const p of sides)k.rod('feed',[.53*s,.84,0],[.53*s+p*.21,.42,0],.015)
      k.cylinder('feed',s*.53,.4,0,.27,.14,.073)
    }
  },
  ticketPress(k) {
    chest(k,1,.36,.63,'hoist')
    k.box('feed',-.36,.66,0,.14,.66,.18)
    k.rod('hoist',[-.36,.95,0],[.51,1.31,0],.055)
    k.cylinder('brass',0,.72,0,.077,.15,.6)
    put(k,'ticketRoll',.16,.37,.16,.55)
  },
  kettle(k) {
    tub(k,'feed',.26,.38)
    k.ring('hoist',0,.49,0,.23,.036)
    k.rod('feed',[.14,.18,0],[.48,.42,0],.068)
  },
  towels(k) {
    for(let i=0;i<3;i++) {
      k.rod(i===1?'felt':'rime',[-.41,.19+.21*i,0],[.41,.19+.21*i,0],.132)
      k.box('feed',0,.19+.21*i,0,.082,.25,.26)
    }
  },
  ladle(k) {
    tub(k,'barkSeal',.37,.56)
    k.cylinder('glass',0,.57,0,.33,.33,.023)
    k.rod('barkSeal',[.08,.53,0],[.61,.84,0],.047)
    k.ball('feed',.55,.82,0,.13,.083,.13)
  },
  saunaStove(k) {
    tub(k,'hoist',.63,1)
    for(let j=-2;j<=2;j++) k.box('lampwick',j*.15,.5,.53,.065,.45,.09)
    around(7,(x,y,a,i)=>k.ball('underIce',.4*x,1+.09*(i%2),.4*y,.24,.17,.24))
  },
  splints(k) {
    for(let i=-2;i<=2;i++) k.box('barkSeal',i*.16,.13,0,.13,.18,1.38)
    for(const s of sides)k.box('rime',0,.15,s*.42,.87,.23,.15)
  },
  salves(k) {
    for(let i=-2;i<=2;i++) {
      k.cylinder(i%2?'returnPipe':'mirror',i*.28,.2,0,.116,.125,.4)
      k.cylinder('barkSeal',i*.28,.45,0,.09,.09,.1)
      k.box('notice',i*.28,.18,.12,.16,.12,.03)
    }
  },
  hotPad(k) {
    k.ball('oxblood',0,.12,0,.33,.12,.48)
    k.rod('brass',[0,.11,-.41],[0,.11,-.56],.086)
    k.box('felt',0,.15,0,.65,.19,.19)
  },
  antlers(k) {
    k.box('barkSeal',0,.56,0,.63,.81,.16,0,0,Math.PI/4)
    for(const s of sides)for(let i=0;i<4;i++){
      const x=s*i*.257,y=.49+i*i*.04
      k.rod('enamel',[x,y,.15],[x+.26*s,y+.08*i+.04,.19],.075)
      if(i)k.rod('enamel',[x,y,.18],[x+.13*s,y+.3,.22],.048)
    }
  },
  tankards(k) {
    for(let i=-1;i<=1;i++){
      tubAt(k,i*.4)
      k.ring('feed',i*.4+.15,.18,0,.09,.021)
    }
    function tubAt(t,x){t.at(x,0,0,s=>tub(s,'barkSeal',.13,.33))}
  },
  cards(k) {
    for(let i=-2;i<=2;i++){
      k.box('notice',i*.19,.04+i*.009,0,.27,.015,.4,0,i*.18)
      k.box(i%2?'oxblood':'hoist',i*.19,.05+i*.009,.11,.062,.016,.065,0,.72)
    }
  },
  chips(k) {
    for(let i=0;i<3;i++)for(let j=0;j<3+i*2;j++)k.cylinder(j%2?'oxblood':'brass',(i-1)*.23,.024+j*.046,0,.103,.103,.044,8)
  },
  noticeBoard(k) {
    rail(k,2.16,1.9)
    k.box('barkSeal',0,1.26,0,2.16,1.24,.14)
    for(let j=0;j<5;j++){
      k.box('notice',j*.39-.79,1.34-j%2*.23,.09,.34,.59,.026,0,0,j*.07-.13)
      k.ball('oxblood',j*.39-.79,1.56-j%2*.23,.12,.045,.05,.014)
    }
  },
  sunSeal(k) {
    k.ring('brass',0,.85,0,.48,.06)
    k.rod('mirror',[0,.85,-.04],[0,.85,.06],.34)
    around(12,(x,y,a,i)=>k.rod(i%2?'feed':'brass',[x*.48,.85+y*.48,0],[x*.85,.85+y*.85,0],.041))
  },
  votive(k) {
    tub(k,'enamel',.35,.74)
    around(5,(x,y,a,i)=>{
      k.cylinder('notice',x*.2,.88,y*.2,.05,.05,.48+i*.08)
      k.cylinder('lampwick',x*.2,1.17+i*.04,y*.2,.006,.049,.21,5)
    })
  },
  ridgeSign(k) {
    k.box('barkSeal',0,1.21,0,.17,2.42,.17)
    k.box('barkSeal',0,1.86,-.11,1.93,.55,.12)
    k.box('bank',0,2.16,-.11,2,.11,.21)
    // 反面朝山脊。回望才见回程箭与“井”刻痕。
    for(const s of sides){
      k.rod('enamel',[-.8,1.84,-.19],[-.56,1.84+s*.16,-.19],.028)
      k.box('enamel',.34+s*.13,1.84,-.19,.046,.44,.027)
      k.box('enamel',.34,1.84+s*.09,-.19,.59,.043,.027)
    }
    k.box('enamel',-.42,1.84,-.19,.73,.052,.027)
  },
  logBin(k) {
    rail(k,1.4,.85)
    for(let i=0;i<4;i++)for(let j=0;j<4-i;j++){
      const x=(j+i*.5-1.5)*.31,y=.16+i*.27
      k.rod('barkSeal',[x,y,-.34],[x,y,.35],.154)
      k.rod('wood',[x,y,.35],[x,y,.37],.118)
    }
  },
  mineCart(k) {
    chest(k,1.62,.92,.87,'hoist')
    for(const s of sides)for(const p of sides)k.rod('feed',[s*.56,.1,p*.4],[s*.56,.1,p*.55],.2)
    put(k,'oreBasket',0,.78,0,.77)
  },
  flareCase(k) {
    chest(k,1.12,.56,.61,'oxblood')
    for(const s of sides)k.rod('brass',[s*.42,.58,0],[s*.42,.92,0],.091)
    k.box('enamel',0,.25,.34,.32,.08,.04)
  },
  ledger(k) {
    for(const s of sides) {
      k.box('felt',s*.34,.05,0,.68,.09,.81,0,0,s*.07)
      k.box('notice',s*.33,.11,0,.62,.045,.76,0,0,s*.07)
      for(let i=-2;i<=2;i++)k.box('hoist',s*.32,.143,i*.123,.42,.01,.013)
    }
  },
  travelClock(k) {
    // 两只斜撑托住钟壳下弧，提环铰座穿入外圈。
    k.box('hoist',0,.068,.064,1.09,.136,.53)
    k.box('feed',0,.152,.064,1.01,.056,.46)
    for(const s of sides) {
      k.rod('hoist',[s*.43,.16,.06],[s*.26,.42,.06],.076)
      k.rod('brass',[s*.35,.31,-.03],[s*.35,.31,.158],.05)
    }
    k.at(0,.213,0,()=>{
      dial(k,.45,'notice')
      for(const s of sides) k.rod('hoist',[0,.45,.17],[s*.2,s*.13+.63,.17],.026)
      k.cylinder('feed',0,.93,.067,.074,.106,.136,8)
      k.ring('brass',0,1.1,.067,.14,.031)
    })
  },
  petition(k) {
    props.ledger(k)
    put(k,'spanner',.69,.03,-.19,.55)
  },
  closedLoop(k) {
    pipe(k,[-.88,.36,0],[.88,.36,0],.19)
    for(const s of sides)pipe(k,[.76*s,.35,0],[.76*s,1,0],.13,'returnPipe')
    put(k,'handwheel',0,.06,.26,.61)
    k.box('notice',.65,.68,.16,.35,.26,.04)
  },
  unionBoard(k){
    put(k,'noticeBoard',0,0,0,.8)
    put(k,'crackedBell',.43,.17,.16,.5)
  },
  postScale(k){
    props.rationScale(k)
    put(k,'postBag',.53,.45,0,.43)
  },
  serviceTools(k) {
    put(k,'travelClock',-.46,0,0,.91)
    put(k,'spanner',.33,0,0,.82)
    put(k,'brake',.47,0,0,.6)
  },
  ticketBox(k){
    chest(k,1.43,.56,.68,'oxblood')
    put(k,'ticketRoll',0,.57,-.07,.73)
    k.box('hoist',0,.31,.36,.71,.08,.06)
  },
  locker(k) {
    chest(k,1.63,1.89,.72,'barkSeal')
    for(const s of sides){
      k.box('oxblood',s*.37,.92,.39,.64,1.69,.09)
      k.ring('brass',s*.24,1,.48,.086,.025)
    }
    put(k,'towels',0,1.92,0,.72)
  },
  bathTap(k) {
    put(k,'closedLoop',0,0,0,.91)
    put(k,'ladle',-.54,.48,.13,.59)
  },
  pineBench(k) {
    for(const s of sides)k.box('barkSeal',s*.73,.27,0,.16,.54,.76)
    for(const z of [-.31,0,.31])k.box('wood',0,.57,z,2.06,.11,.28)
    put(k,'towels',-.52,.64,0,.87)
  },
  trainingValve(k){
    put(k,'handwheel',-.39,.25,.11,.93)
    put(k,'calorimeter',.49,0,0,1.09)
    pipe(k,[-.74,.57,-.28],[.69,.57,-.28],.13)
  },
  examKit(k){
    put(k,'compass',.54,0,.12,1.04)
    put(k,'coreTray',-.25,0,-.02,.72)
  },
  chipsDesk(k) {
    chest(k,1.85,.99,.75,'barkSeal')
    put(k,'chips',-.46,1,0,1.32)
    put(k,'ticketRoll',.44,1,0,.66)
  },
  heatedCot(k){
    props.pineBench(k)
    k.box('felt',0,.73,0,1.95,.21,.91)
    put(k,'hotPad',.36,.84,0,.92)
    k.rod('rime',[-.76,.95,-.31],[-.76,.95,.32],.15)
    pipe(k,[-.81,.31,.34],[.81,.31,.34],.077)
  },
  triage(k) {
    put(k,'ledger',-.33,0,0,.79)
    put(k,'splints',.53,0,0,.67)
  },
  washBasin(k){
    k.cylinder('enamel',-.35,.17,0,.46,.34,.34)
    k.cylinder('glass',-.35,.35,0,.41,.41,.017)
    put(k,'salves',.54,0,0,.61,tau/4)
  },
  mineChart(k){
    k.box('notice',0,.05,0,1.76,.1,1)
    for(let j=0;j<6;j++)k.rod('hoist',[j*.24-.72,.12,Math.sin(j)*.31],[(j+1)*.24-.72,.12,Math.sin(j+1)*.31],.026)
    for(const s of sides)k.rod('oxblood',[.32-s*.13,.13,-.42],[.32+s*.13,.13,-.14],.036)
  },
  pickStand(k){
    rail(k,1.88,1.16)
    for(const s of sides)put(k,'icePick',s*.44,.04,.09,.92)
  }
}
