import { sides, half, kit } from './materials.js'
import { prop, shrub, placed, eaveLights, steam, streetUnit } from './props.js'
import { yoimiFinish } from './materials.js'
import { lotFrame } from '../../terrain-skin.js'
import { irimoya } from './landmarks.js'

// 木町的纸障子和港区的拱楣分开收口。小庇、雨链、风铃按檐口定位。
export function shoji(g,w=2,h=2.24){
  g.model('interior.shoji',{w,h,remap:{shoji:g.ctx.room?'daylight':'paper'}},()=>{
    g.b(g.ctx.room?'daylight':'screen',0,h/2,0,w,h,.11)
    for(let i=0;i<=5;i++)g.b('ink',w*(i/5-.5),h/2,.087,.048,h,.052)
    for(let j=0;j<=4;j++)g.b('cedar',0,j*h/4,.11,w+.06,.062,.066)
  })
}
function machiyaKoshiBay(g,w,warm) {
  const {b,fine}=g
  b('ink',0,.92,.025,w,1.94,.1)
  g.k.add('paperWindow',{y:.052,z:.173,w:w-.09,h:1.76,remap:warm?{}:{paper:'shoji'},lights:false})
  const n=Math.max(6,Math.round(w/(fine?.143:.29)))
  for(let i=0;i<=n;i++){
    const x=(i/n-.5)*(w-.12)
    b(i%3?'cedar':'ink',x,.91,.31,i%3?.043:.079,1.84,.16)
  }
  for(const y of [.31,1.32,1.68])b('ink',0,y,.26,w,.057,.107)
  b('ink',0,-.042,.24,w+.14,.155,.67)
  b('cedar',0,1.99,.25,w+.23,.11,.78,.18)
  for(const s of sides) {
    b('cedar',s*(w*.5-.08),.9,.26,.136,1.88,.49)
    b('cedar',s*w*.34,-.19,.29,.11,.13,.59,-.31)
    b('ink',s*w*.27,1.81,.64,.045,.4,.052)
  }
  for(let j=0;j<(fine?5:2);j++)b('reed',0,1.92-j*.067,.599,w-.04,.051,.066)
}

// 丸窓的纸芯和圆框均由短弦切片拼合，竹枝端点按圆求交，不伸出纸屏。
function marumadoBay(g,w,warm) {
  const {b}=g,r=Math.min(.92,w*.45),n=g.fine?24:14
  for(let j=0;j<n;j++){
    const a=(j+.5)*2*Math.PI/n
    b(j%3?'ink':'cedar',r*Math.cos(a),.91+r*Math.sin(a),.2,2*r*Math.tan(Math.PI/n)+.033,.159,.34,0,0,a+half)
    if(j<n/2){
      const u=(j+.5)*2/n
      b(warm?'screen':'mulberry',0,.91+r*(u*2-1),.081,2*r*Math.sqrt(1-(2*u-1)**2),4*r/n+.004,.11)
    }
  }
  for(const off of [-.33,.17]) {
    const span=2*r*Math.sqrt(1-off*off)
    b('cedar',off*r,.91,.211,.064,span,.11)
    b('reed',0,.91+r*off,.231,span,.052,.093)
  }
  for(const s of sides) {
    b('jade',s*.3*r,1.2,.278,.06,.93*r,.068,0,0,-s*.56)
    if(g.fine)for(let j=0;j<3;j++)b('jade',s*(.27+j*.078)*r,1.18+j*.127,.31,.32*r,.073,.062,0,0,s*(j%2?1.16:.24))
  }
  b('cedar',0,-.076,.18,w*.83,.13,.42)
}

function taishoArchedBay(g,warm=false) {
  const {b,fine}=g
  b('ink',0,1.07,0,1.83,2.12,.22)
  b(warm?'screen':'mulberry',0,1.13,.145,1.53,1.87,.13)
  for(const s of sides){
    b('port',s*.99,1.15,.08,.27,1.91,.24)
    for(let i=0;i<4;i++)b(i%2?'port':'rice',s*.98,.41+i*.49,.16,.31,.42,.31)
    b('tramGreen',s*.78,1.17,.26,.13,1.96,.16)
    b('tramGreen',s*.38,1.17,.27,.061,1.92,.1)
    b('rice',s*.97,2.07,.23,.48,.22,.46)
  }
  b('tramGreen',0,1.16,.27,.13,2,.14)
  for(const y of [.22,1.12,1.21,2.08])b('tramGreen',0,y,.285,1.76,.09,.126)
  const n=fine?11:7
  for(let i=0;i<n;i++){
    const a=(i+.5)*Math.PI/n,dx=Math.cos(a),dy=Math.sin(a)
    b(i===(n-1)/2?'rice':i%2?'port':'rice',.98*dx,2.08+.98*dy,.16,3.2/n,i===(n-1)/2?.48:.31,.36,0,0,a+half)
    b('tramGreen',.79*dx,2.08+.79*dy,.27,2.61/n,.095,.156,0,0,a+half)
    const x=(2*i+1)/n-1,dyPane=.77*Math.sqrt(1-x*x)
    b(i%3===0?'petal':i%3===1?'screen':'mulberry',x*.77,2.08+dyPane/2,.15,1.54/n+.005,dyPane,.142)
    if(i%2)b('tramGreen',dx*.4,2.08+dy*.4,.31,.84,.048,.092,0,0,a)
  }
  b('goldLeaf',0,2.12,.36,.22,.22,.09,0,0,Math.PI/4)
  b('rice',0,.12,.18,2.32,.22,.57)
}

function timberBay(g,w,round,warm) {
  if(round)marumadoBay(g,w,warm)
  else machiyaKoshiBay(g,w,warm)
}

// 唐破风的两段反曲共用同一条轮廓线，金边、桧木山花与瓦面逐段同切。
function karahafu(g,w,y,z) {
  const {b}=g,span=Math.min(w*.32,3.07),n=g.fine?14:8
  const crown=u=>y+.12+.64*Math.cos(Math.PI*u)+.22*Math.cos(2*Math.PI*u)+.44*u
  for(const s of sides){
    for(let j=0;j<n;j++){
      const u=j/n,v=(j+1)/n,x=s*span*(u+v)/2,dy=crown(v)-crown(u)
      const mid=(crown(v)+crown(u))/2,len=Math.hypot(span/n,dy),roll=s*Math.atan2(dy,span/n)
      b('sumi',x,mid,z-1.14,len+.036,.27,2.68,0,0,roll)
      b('cedar',x,mid-.14,z+.17,len+.034,.23,.26,0,0,roll)
      b('goldLeaf',x,mid-.144,z+.32,len+.042,.063,.091,0,0,roll)
      b('wine',x,(mid+y-.32)/2,z-.42,span/n+.012,Math.max(.11,mid-y+.31),1.08)
    }
    b('vermilion',s*span*.79,(y-.33)/2,z-.49,.17,y-.33,.23)
    b('goldLeaf',s*span*.79,y-.53,z-.49,.28,.22,.34)
  }
  b('cedar',0,y-.34,z-.27,span*2,.18,.74)
  b('ink',0,y+.13,z+.16,.61,.61,.18,0,0,Math.PI/4)
  b('goldLeaf',0,y+.13,z+.29,.38,.38,.17,0,0,Math.PI/4)
}

// 御影石滴水座、锁链与侧挑招牌共用檐口坐标，避开门前的净宽。
function shopSign(g,x,y,z){
  g.model('street.shopSign.yoimi',{x,y,z,scale:.87},()=>{
    g.b('ink',x,y+.31,z+.52,.13,.15,1.24)
    g.b('vermilion',x,y-.13,z+.69,.14,.69,.82)
    g.b('goldLeaf',x,y-.16,z+.69,.16,.08,.83)
  })
}
function rainChain(g,x,h,z){
  g.b('ashlar',x,.15,z,.44,.3,.51)
  g.c('mirrored',x,h/2,z,.021,.027,h,8)
  if(g.fine)for(let j=.42;j<h;j+=.236)g.t('mirrored',x,j,z,.127,.019,0,Math.round(j/.236)%2*half)
}

function timberRoof(g,w,d,h,formal,entryZ=.49) {
  const rise=1.37+w*.052
  g.at(0,0,-d*.5,()=>irimoya(g,w+.92,d+.74,h+.09,rise))
  // 城市变体的脊长约为屋宽三成。
  g.model('arch.ridgeCap',{y:h+rise+.17,z:-d/2,w:(w+.92)*.33,h:.23,d:.49},
    ()=>g.b('ridge',0,h+rise+.21,-d/2,w*.33,.21,.38))
  if(formal)karahafu(g,w,3.61,entryZ)
  for(const s of sides)rainChain(g,s*(w/2-.31),h-.05,.23)
}

// 屋顶六角瞭望亭以横向腰线和镂空铜窗收尾，钟塔的天际线独立。
function mansard(g,w,d,h,side=1) {
  const {b,c,at}=g
  b('curb',0,h+.06,-d/2,w+.66,.22,d+.4)
  g.k.add('pagodaRoof',{w:w+.81,h:2.29,d:d+.62,y:h+.13,z:-d/2,tier:2})
  if(/clockshop|villa/.test(g.buildingKey))return
  const x=side*(w/2-1.7),z=-d*.32
  at(x,h-.14,z,()=>{
    c('port',0,1,0,1.32,1.42,2,8)
    c('curb',0,2.04,0,1.5,1.54,.21,8)
    c('screen',0,2.71,0,1.15,1.15,1.16,8)
    for(let j=0;j<8;j++)at(0,0,0,()=>{
      b('tramGreen',0,2.72,1.16,.137,1.24,.18)
      b('mirrored',0,2.87,1.13,.81,.054,.16)
    },j*Math.PI/4)
    c('curb',0,3.35,0,1.45,1.51,.19,8)
    g.k.add('pagodaRoof',{w:3.82,h:1.78,d:3.82,y:3.41,tier:2})
    c('goldLeaf',0,5.36,0,.031,.18,.6,8)
  })
}

function eaves(g,w,h,d=1.56,z=-.86){
  const n=Math.max(2,Math.round(w/2))
  for(let i=0;i<n;i++){
    const x=w*((i+.5)/n-.5)
    g.model('arch.eave.yoimi',{x,y:h-.25,z,w:w/n,h:.51,d},()=>{
      g.b('sumi',x,h,z,w/n,.19,d,.21)
      g.b('cedar',x,h-.19,z+d/2,w/n,.24,.16)
    })
  }
}

function row(g,w,d,levels,pillars='cedar',wall='rice'){
  const {b,c,at,k,lod}=g
  const round=/tea|matcha|ryokan|onsen|priest|shrine|torii|hermitage/.test(g.buildingKey)
  const formal=round || /sento|theater|dojo|bath|hanafuda/.test(g.buildingKey)
  const h=levels*3.36
  k.contact(0,0,-d/2,w+1,d+1)
  b('rain',0,-.24,-d/2,w+.46,.48,d+.36)
  b(pillars,0,.164,-d/2,w+.33,.328,d-.12)
  b(wall,0,h*.5,-d/2-.99,w,h,d-1.98)
  b('ink',0,.38,-d/2-.87,w+.22,.29,d-1.64)
  b('ink',0,h,-d/2,w+.4,.33,d-.1)
  const count=w>=13?5:3, bay=w/count
  for(let j=0;j<levels;j++){
    const y=j*3.36
    for(const s of sides){
      b(pillars,s*w*.5,y+1.7,-d/2,.18,3.4,d-.21)
      for(const z of [.34,.71]){
        at(s*w*.5,y+.65,-d*z,()=>timberBay(g,1.81,round,j===0),s*half)
        b(pillars,s*w*.5,y+1.65,-d*z-1.32,.21,3.3,.19)
      }
      at(s*w*.27,y+.68,-d,()=>timberBay(g,1.81,round,j===0),Math.PI)
      b(pillars,0,y+3.19,s===1?-1.69:-d,w+.4,.29,.24)
    }
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*bay
      if(j===0&&x===0){
        k.add('doorFrame',{y:.21,z:-2.11,w:3.04,h:2.88,remap:{stone:'darkWood'},lights:false})
        for(const s of sides) {
          b('ink',s*.69,1.46,-2.03,1.35,2.86,.15)
          at(.69*s,.88,-1.93,()=>shoji(g,1.13,1.71))
          b('goldLeaf',s*.135,1.32,-1.72,.07,.63,.08)
          b(pillars,s*1.45,1.58,-1.79,.17,3.14,.41)
          if(lod)prop(g,'prohibition',s*1.41,2.11,-1.56,.81)
        }
      } else {
        b(pillars,x,y+1.61,-1.99,bay-.12,3.16,.5)
        at(x,y+.87,-1.69,()=>timberBay(g,bay-.47,round&&(i!==1||count===3),j===0||i%2===0))
        b('ink',x,y+.71,-1.51,bay,.18,.48)
      }
      b(pillars,x-bay*.5,y+1.68,-1.63,.18,3.36,.27)
    }
    if(j) {
      b('ink',0,y,-1.06,w+.39,.22,1.82)
      b(pillars,0,y+.91,-.26,w,.097,.11)
      for(let x=-w/2;x<=w/2;x+=lod ? .51 : 1)b(pillars,x,y+.47,-.26,.061,.93,.061)
    }
  }
  eaves(g,w+.62,3.18)
  shopSign(g,-w*.33,2.68,-1.17)
  if(lod&&levels>1)g.model('arch.windowBox',{x:w*.25,y:3.42,z:-.1,w:1.73},()=>g.b('cedar',w*.25,3.51,-.1,1.7,.32,.44))
  for(const s of sides){
    c(pillars,s*(w*.5-.16),1.58,-.22,.14,.16,3.16,8)
    prop(g,'crestLantern',s*(w*.5-.86),2.97,-.14,1.06)
    if(lod) {
      prop(g,'furin',s*2.61,2.97,-.16)
    }
    b('cedar',0,s===1?.079:.21,s===1?-.17:-.56,3.42,.15,.46)
  }
  timberRoof(g,w,d,h,formal)
  return h
}
function redPort(g,w,d,levels){
  const {b,at,lod,k}=g,h=levels*4.16
  k.contact(0,0,-d/2,w+1,d+1)
  b('port',0,h/2,-d/2-.79,w,h,d-1.58)
  k.add('doorFrame',{z:-1.69,y:.47,w:3.49,h:3.19,tier:2,lights:false})
  shopSign(g,-w*.31,3.19,-1.31)
  b('rain',0,.27,-d/2,w+.34,.53,d)
  for(let j=0;j<levels;j++){
    const y=j*4.16
    for(const s of sides){
      const x=s*w*.267
      at(x,y+.53,-1.55,()=>taishoArchedBay(g,j===0))
      k.add('glassWindow',{x,y:y+.87,z:-d,yaw:Math.PI,w:1.89,h:2.46,tier:2,remap:{light:'daylight'},lights:false})
      for(const z of [-d*.38,-d*.73])at(s*w*.5,y+.53,z,()=>taishoArchedBay(g,j===0),s*half)
      for(const part of [0,1])g.model('arch.quoin',{x:s*(w*.5-.29),y:y+part*2.04,z:-1.55,w:.69,h:2.05,d:.59},
        ()=>b('curb',s*(w*.5-.29),y+1.02+part*2.04,-1.55,.69,2.04,.59))
      if(lod&&j>0)g.model('arch.windowBox',{x,y:y+.16,z:-1.11},()=>b('cedar',x,y+.34,-1.11,1.59,.33,.43))
    }
    if(j)at(0,y+.53,-1.54,()=>taishoArchedBay(g,j===0))
    b('rice',0,y+4,-d/2-.57,w+.68,.33,d-.51)
  }
  for(const s of sides){
    b('tramGreen',s*.78,1.79,-1.48,1.51,3.52,.18)
    b('goldLeaf',s*.13,1.68,-1.33,.09,.71,.13)
    g.c('rice',s*1.89,1.91,-.36,.17,.25,3.82)
    prop(g,'gasLight',s*(w/2-.59),0,-.66,.94,s>0?Math.PI:0)
  }
  eaves(g,4.81,3.86)
  prop(g,'furin',-1.45,3.57,-.16,1.31)
  prop(g,'prohibition',1.47,2.84,-1.31)
  mansard(g,w,d,h,/press|bakery|clockshop/.test(g.buildingKey)?-1:1)
  g.model('street.lampPost.wall',{x:1.58,y:2.53,z:-1.39},()=>prop(g,'furin',1.58,2.81,-1.31))
  g.light([1.58,2.78,-.75],0xffb56f,.62,5.1,{kind:'lamp',pool:2.68})
  return h
}
function counter(g,x,item){
  g.b('cedar',x,.59,-.82,2.16,1.18,1.11)
  g.b('ink',x,1.22,-.82,2.36,.11,1.19)
  prop(g,item,x,1.28,-.73,.81)
}
function bathhouse(g,w,levels,privateBath){
  row(g,w,11,levels,privateBath?'wine':'cedar')
  prop(g,'noren',0,3,-.43)
  for(const s of sides)prop(g,'stoneLight',s*(w/2+.45),0,-1)
  for(let i=-5;i<=5;i++) g.c('jade',i*1.51,1.21,-17,.084,.108,2.42)
  for(const y of [.66,1.67])g.b('reed',0,y,-17,16,.12,.11)
  prop(g,privateBath?'hotSpring':'hinokiTub',1,0,-14,1.31)
  prop(g,'bamboo',-5,0,-15)
  prop(g,'cedarPail',4.81,0,-14)
  prop(g,'bathStool',5.69,0,-13.8)
  if(privateBath)prop(g,'stoneLight',6.71,0,-16)
}
export const models={
  town_council(g){
    const h=redPort(g,16,13,3)
    for(const s of sides){
      g.b('silk',s*2.31,7.23,-1.28,1.31,5.32,.19)
      g.b('goldLeaf',s*6,h-.28,-1.11,1.5,.31,.27)
    }
    prop(g,'clock',0,9.47,-.89,1.57)
  },
  priest_manor(g){
    row(g,16,14,2,'wine')
    for(const s of sides) {
      prop(g,'gohei',s*3.28,.48,-.49)
      prop(g,'stoneLight',s*8.52,0,-2.31,1.24)
    }
    prop(g,'sacredRope',0,3,-.31,1.56)
  },
  exorcist_dojo(g){
    // 红砖讲堂与木造稽古场用一座连廊相接。
    g.at(4.38,0,-2.11,()=>redPort(g,8.82,11,2))
    g.at(-4.24,0,-2.11,()=>row(g,8.46,11,1,'ink'))
    g.b('cedar',0,1.69,-2.56,4.1,3.38,1.38)
    g.b('ink',0,1.51,-1.82,2.74,3.02,.18)
    eaves(g,8,3.67)
    for(const s of sides)prop(g,'gohei',s*2,0,-.42,1.31)
    prop(g,'bladeRack',-6,0,-.71)
    prop(g,'sacredRope',0,3.51,-.33)
  },
  ryokan_moon(g){
    bathhouse(g,16,3,true)
    g.t('goldLeaf',0,8.62,-.49,1.36,.11)
    g.t('wine',-.31,8.74,-.44,1.16,.09)
    for(const x of [-5,5])prop(g,'crestLantern',x,8.96,-.44,1.65)
  },
  ryokan_cedar(g){
    bathhouse(g,12,2,false)
    prop(g,'bamboo',6.85,0,-3)
    for(const x of [-3.91,3.91])prop(g,'strawBundle',x,.37,-.86)
  },
  public_sento(g){
    row(g,14,9,1,'ink')
    g.k.add('chimney',{x:5,z:-7,scale:[.88,1.42,.88],lights:false})
    prop(g,'noren',0,2.95,-.26)
    prop(g,'hinokiTub',-4,.32,-.81,.76)
    prop(g,'cedarPail',4,.32,-.81)
  },
  soba_shop(g){
    row(g,10,8,1)
    prop(g,'noren',0,3,-.12)
    counter(g,3.41,'soba')
    prop(g,'noodleRack',-3.29,.36,-.98)
    prop(g,'kasa',5.96,0,-2.37)
  },
  tea_house(g){
    row(g,9,9,2,'wine')
    counter(g,3,'teaService')
    counter(g,-3,'sweets')
    prop(g,'kasa',-5.37,0,-1.81)
  },
  western_clockshop(g){
    const h=redPort(g,11,10,2)
    g.b('port',0,h+.31,-3.92,4.34,6.4,4.47)
    prop(g,'clock',0,h-.54,-1.62,2.23)
    g.k.add('pagodaRoof',{y:h+3.37,z:-3.91,w:5.93,h:3.5,d:5.76,tier:2})
    g.c('goldLeaf',0,h+7,-3.91,.04,.15,1.56)
    for(const s of sides)prop(g,'clockCase',s*3.31,.51,-.84)
  },
  lantern_atelier(g){
    row(g,12,8,2,'ink')
    for(let j=-3;j<=3;j++)prop(g,'crestLantern',j*1.51,6.36,-.33,1.1+(j%2)*.33)
    counter(g,3.67,'foldingFrame')
    counter(g,-3.67,'silkRolls')
  },
  bamboo_smith(g){
    row(g,11,9,1,'ink','rain')
    prop(g,'bladeRack',-3.5,.36,-.58,1.38)
    counter(g,3.74,'charcoal')
    prop(g,'bamboo',6.5,0,-2.73)
    g.k.add('chimney',{x:-3.11,z:-6,scale:[.76,1.12,.76],lights:false})
  },
  umbrella_shop(g){
    row(g,9,9,1,'wine')
    for(const x of [-5.56,-3.13,3.41,5.67])prop(g,'kasa',x,.29,-1,1+.08*x)
    prop(g,'borrowedUmbrella',1.83,.32,-.19)
  },
  hanafuda_den(g){
    row(g,12,11,2,'wine','ink')
    counter(g,4,'hanafuda')
    prop(g,'noren',0,3,-.14)
    for(const s of sides) {
      g.b('rice',s*3.6,5.1,-.51,1.02,1.83,.093,0,0,-s*.17)
      g.o('vermilion',s*3.64,5.48,-.44,.29,.29,.047)
    }
  },
  akamaku_theater(g){
    row(g,17,14,3,'wine','ink')
    for(let j=-5;j<=5;j++){
      g.b('wine',j*1.36,5.97,-.59,1.32,3.92,.096,0,j%2*.19)
      prop(g,'crestLantern',j*1.36,8.88,-.33,.87)
    }
    prop(g,'stageFan',0,4.39,-.19,3.1)
    for(const x of [-4.86,4.86])prop(g,'bonbori',x,.34,-.81)
  },
  curio_blackmarket(g){
    row(g,11,9,2,'ink','rain')
    counter(g,3.34,'oldMirror')
    counter(g,-3.34,'judgeScales')
    prop(g,'mothScreen',-2.67,3.6,-.8)
  },
  moth_hermitage(g){
    row(g,7,7,1,'ink','rain')
    prop(g,'mothScreen',2.42,.33,-.63)
    for(const x of [-5,5])prop(g,'withered',x,0,-3.31)
    prop(g,'sacredRope',0,3,-.2)
  },
  ocean_office(g){
    redPort(g,15,13,2)
    for(const s of sides) {
      prop(g,'buoy',s*5,.54,-.68)
      prop(g,'harborRope',s*6,.54,-.68)
      g.t('vermilion',s*4.09,6.1,-1.08,.92,.146)
    }
    g.r('ink',[0,10,-7],[0,16,-7],.084)
    g.b('silk',1.64,15,-7,3.28,1.69,.061)
  },
  slope_evening_press(g){
    redPort(g,12,8,2)
    g.b('ink',4,5,-6,1.31,10,1.27)
    for(let i=0;i<3;i++)prop(g,'writingSet',-4+i,.55,-.69,.79)
    counter(g,4,'silkRolls')
  },
  post_office(g){
    redPort(g,10,10,1)
    g.k.add('redBrick',{tier:2,z:-12.21,yaw:Math.PI,scale:[1.52,1.13,1.17],lights:false})
    g.k.add('balcony',{x:0,y:3.34,z:-14.78,yaw:Math.PI,w:3.61,lights:false})
    g.c('vermilion',3.31,1.31,-.74,.41,.44,1.92)
    g.b('ink',3.31,1.89,-.33,.51,.18,.081)
    g.c('wine',3.31,2.35,-.74,.33,.52,.21)
  },
  yokocho_izakaya(g){
    // 临海一层酒屋，门廊仍对正街，后檐退到晒场内侧。
    row(g,10,6.6,1,'cedar','ink')
    counter(g,-3.18,'sake')
    counter(g,3.18,'charcoal')
    prop(g,'crestLantern',1.86,3,-.12,1.64)
    prop(g,'noren',0,3,-.36)
  },
  'p.longhouse_room'(g){
    row(g,14,7,1,'ink')
    for(const x of [-5,-2,2,5])prop(g,'cedarPail',x,.33,-.71)
    prop(g,'borrowedUmbrella',-1.69,.33,-.51)
  },
  'p.machiya'(g){
    row(g,10,14,2,'cedar')
    prop(g,'noren',0,3,-.11)
    prop(g,'bamboo',5.66,0,-2.31,.74)
    prop(g,'stoneLight',-5.62,0,-1.71,.89)
  },
  'p.concession_villa'(g){
    redPort(g,16,15,2)
    for(const x of sides){
      g.c('rice',x*6.73,5,-6,1.72,1.85,10,8)
      g.k.add('pagodaRoof',{x:x*6.73,y:9.95,z:-6,w:4.82,d:4.71,h:3.1,tier:2})
      g.b('silk',x*6.73,7,-4.26,1.31,2.13,.18)
    }
    g.at(0,0,-1.91,()=>irimoya(g,7.26,4.26,4.14,1.5))
  },
  'p.onsen_annex'(g){
    bathhouse(g,10,1,true)
    prop(g,'sealedWell',-7,0,-4)
    // 汤屋侧院以矮植栽衔接雨链和石灯，保留通向后院的视线。
    for(const s of sides)shrub(g,6.31+s*.52,0,-2.63+s*.38,2+s,.94)
    prop(g,'kasa',-6,0,-1.26)
  },
  harbor_fishcake(g){
    row(g,11,8,1,'cedar','ink')
    prop(g,'noren',0,3,-.14)
    counter(g,-3.2,'soba')
    counter(g,3.2,'charcoal')
    for(const x of [-4.2,0,4.2]) prop(g,'crestLantern',x,3.05,.18,1.15)
    prop(g,'harborRope',5.8,0,-1.1)
  },
  pier_customs_shed(g){
    const h=redPort(g,12,10,1)
    g.b('tramGreen',0,h+.31,-.01,12.6,.18,.58)
    prop(g,'stationSign',4.4,0,-.72)
    prop(g,'buoy',-4.6,.35,-.82)
    prop(g,'harborRope',-5.6,.35,-.82)
  },
  seaside_tea_booth(g){
    row(g,10,8,1,'wine')
    counter(g,3.1,'teaService')
    counter(g,-3.1,'sweets')
    prop(g,'kasa',5.4,0,-1.2,1.12)
    prop(g,'noren',0,3,-.14)
    prop(g,'bonbori',-5.1,0,-.9,.92)
  },
  tram_ticket_house(g){
    const h=redPort(g,11,9,2)
    g.b('tramGreen',0,3.62,.25,9.6,.22,2.1,.16)
    prop(g,'clock',0,h-.4,-1.35,1.48)
    prop(g,'stationSign',4.8,0,-.45)
    prop(g,'gasLight',-4.8,0,-.55)
  },
  brick_bakery_yoimi(g){
    const h=redPort(g,12,10,2)
    g.k.add('chimney',{x:3.8,y:h-.61,z:-7,scale:[.8,.6,.8],lights:false})
    for(let i=-3;i<=3;i++) g.b(i%2?'wine':'rice',i*1.3,3.55,.22,1.28,.16,1.7,.22)
    counter(g,-3.4,'sweets')
    counter(g,3.4,'sweets')
  },
  sake_barrel_shop(g){
    row(g,11,9,2,'ink')
    prop(g,'noren',0,3,-.16)
    counter(g,3.3,'sake')
    for(const x of [-4.6,-3.4,-2.2]) prop(g,'strawBundle',x,.34,-.85,.92)
    g.o('lichen',0,3.2,.18,.48,.48,.48)
  },
  oilpaper_umbrella(g){
    row(g,11,9,2,'cedar','rain')
    for(const x of [-4.8,-2.8,2.8,4.8]) prop(g,'kasa',x,.32,-.9,1.02)
    prop(g,'borrowedUmbrella',-1.6,.34,-.35)
    counter(g,3.3,'foldingFrame')
  },
  rain_matcha_house(g){
    row(g,11,9,2,'wine')
    prop(g,'noren',0,3,-.14)
    counter(g,-3.2,'teaService')
    counter(g,3.2,'sweets')
    prop(g,'bamboo',5.9,0,-2.1,.85)
    prop(g,'bonbori',-5.4,0,-1.1,.95)
  },
  kimono_draper(g){
    row(g,13,10,2,'wine','rice')
    prop(g,'noren',0,3,-.14)
    counter(g,-3.8,'silkRolls')
    counter(g,3.8,'combStand')
    for(const s of sides) {
      g.b('petal',s*4.5,5.1,-.42,1.15,2.4,.08)
      prop(g,'bonbori',s*5.9,0,-1.05,.96)
    }
  },
  antique_appraiser(g){
    row(g,12,10,2,'ink','rain')
    counter(g,-3.4,'judgeScales')
    counter(g,3.4,'oldMirror')
    prop(g,'mothScreen',-2.8,3.62,-.82,.92)
    prop(g,'stoneLight',5.8,0,-1.2,.88)
  },
  incense_booth(g){
    row(g,10,8,2,'cedar')
    counter(g,-3.1,'incense')
    counter(g,3.1,'foldingFrame')
    for(let i=-2;i<=2;i++) prop(g,'crestLantern',i*1.8,6.25,-.28,1.08)
  },
  talisman_stationer(g){
    row(g,11,9,2,'vermilion','rice')
    counter(g,-3.2,'writingSet')
    prop(g,'gohei',3.4,.36,-.72,1.15)
    for(const x of [-4.2,4.2]) prop(g,'prohibition',x,2.6,-.35,1.15)
    prop(g,'sacredRope',0,3.12,-.24)
  },
  slope_bath_stall(g){
    row(g,11,9,1,'cedar')
    prop(g,'noren',0,3,-.16)
    prop(g,'hinokiTub',-3.6,.34,-.82,.72)
    prop(g,'cedarPail',3.6,.34,-.82,1.12)
    prop(g,'bathStool',4.5,.34,-.82)
    g.k.add('chimney',{x:4.2,z:-6,scale:[.78,1.2,.78],lights:false})
  },
  torii_amulet_stall(g){
    row(g,10,8,1,'vermilion','rice')
    prop(g,'sacredRope',0,3.05,-.22,1.25)
    prop(g,'prayerBoard',-3.2,.32,-.78,.88)
    prop(g,'gohei',3.3,.32,-.78,1.2)
    for(const s of sides) prop(g,'stoneLight',s*5.5,0,-1.1,.95)
  },
  step_sweet_tea(g){
    row(g,11,8,1,'wine')
    counter(g,-3.2,'teaService')
    counter(g,3.2,'sake')
    for(const s of sides) prop(g,'kasa',s*5.6,0,-1.1,1.08)
    prop(g,'bonbori',0,3.12,-.2,.88)
  },
  lantern_chandler_yoimi(g){
    row(g,12,9,2,'ink')
    counter(g,-3.4,'foldingFrame')
    counter(g,3.4,'incense')
    for(let i=-3;i<=3;i++) prop(g,'crestLantern',i*1.55,3.15+(i%2)*.35,-.12,1.15)
  },
  shrine_treasury(g){
    row(g,14,11,2,'vermilion','rice')
    prop(g,'sacredRope',0,3.15,-.22,1.45)
    prop(g,'offeringBox',0,.34,-.82,1.1)
    prop(g,'prayerBoard',-4.6,.34,-.82,.95)
    prop(g,'gohei',4.6,.34,-.82,1.28)
  },
  ridge_lantern_post(g){
    row(g,10,8,2,'ink','rain')
    for(const s of sides) prop(g,'stoneLight',s*5.2,0,-1.05,1.08)
    for(let i=-2;i<=2;i++) prop(g,'crestLantern',i*1.75,6.25,-.24,1.12)
    prop(g,'prohibition',3.4,2.4,-.24,1.1)
  },
  bamboo_watch_hut(g){
    row(g,11,9,1,'ink','rain')
    prop(g,'bladeRack',-3.4,.35,-.75,1.25)
    prop(g,'lostStop',3.6,0,-.72,.92)
    for(const s of sides) prop(g,'bamboo',s*6.1,0,-2.4,.95)
    prop(g,'stoneLight',-5.3,0,-.85,.95)
  }
}

// 侧庇向空院出挑。两根外柱承托檐梁，撑木和铜包边跟随左右方向翻转。
function quayAwning(g,width,front,side,reach,trim){
  const span=front*.72
  g.at(side*width/2,0,-front*.55,()=>{
    g.model('arch.eave.yoimi',{z:reach*.49,y:2.52,w:span+.32,h:.53,d:reach+.13},
      ()=>g.b('sumi',0,2.81,reach*.49,span+.32,.18,reach+.13,.23))
    g.b(trim,0,2.53,reach-.12,span+.26,.18,.18)
    g.b('mirrored',0,2.63,reach-.01,span+.32,.064,.092)
    for(const s of sides){
      const x=s*(span/2-.16)
      g.b('ashlar',x,.19,reach-.12,.31,.38,.31)
      g.b('cedar',x,1.39,reach-.12,.14,2.22,.14)
      g.r(trim,[x,1.94,reach-.12],[x,2.68,reach-.86],.076)
    }
  },side*half)
}

// 南堤的街屋以浅进深铺面朝街，后场用矮石垣沿原地块收口，留出朝海的视线。
function quayHouse(g,w,lot) {
  const d=lot.solid.depth
  // 东西两端和西内街的地块可能同号，另按位置错开面宽、檐高、雨搭与脊饰。
  const bay=(lot.at.x>0?2:0)+(Math.abs(lot.at.x)<24?1:0)
  const style=(bay+(lot.variant??0))%4
  const [inset,depth,sy,side,trim]=[
    [4.6,6.3,.94,-1,'cedar'],[5.1,5.9,1,1,'wine'],
    [6.8,6.6,.87,-1,'ink'],[5.9,5.5,.91,-1,'cedar']
  ][style]
  const width=w-inset,front=Math.min(depth,d*.5)
  const halfWidth=w/2,back=.16-d
  g.b('ashlar',0,.055,-d/2,w+.68,.13,d)
  g.b('rain',0,.28,back,w+.66,.36,.28)
  g.b('curb',0,.49,back,w+.7,.08,.31)
  for(const s of sides) {
    const x=s*(halfWidth+.21)
    g.b('rain',x,.28,(back+.14)/2,.24,.36,-back-.14)
    g.b('curb',x,.49,(back+.155)/2,.27,.08,-back-.155)
    g.b('cedar',s*(halfWidth-1.25),.45,-.15,2.99,.72,.24)
    g.b('ink',s*(halfWidth-1.25),.85,-.15,3.04,.1,.31)
  }
  g.at(0,.12,0,()=>{
    row(g,width,front,1,trim,style===2?'cedar':'rice')
    quayAwning(g,width,front,side,inset*.5-.33,trim)
    const apex=3.36+1.37+width*.052
    if(style===1){
      // 朝海老虎窗埋入瓦面，下槛藏在檐上，檐角保留屋脊。
      const x=width*.13*side
      g.model('arch.dormer',{x,y:apex-1.23,z:-front*.76,yaw:Math.PI,w:2.36,d:2.22,h:1.48},
        ()=>g.k.add('pitchedRoof',{x,y:apex-.7,z:-front*.76,w:2.36,d:2.22,h:.81,lights:false}))
    }else if(style===3){
      const x=width*.27
      g.k.add('chimney',{x,y:2.97,z:-front*.59,scale:[.48,.39,.43],tier:2,lights:false})
    }else{
      for(const s of sides){
        const x=s*(width+.92)*.145
        g.b('ridge',x,apex+.31,-front/2,.37,.53,.55)
        g.c('mirrored',x,apex+.65,-front/2,.058,.19,.23,8)
      }
    }
    if(style===2)g.at(0,0,-front,()=>eaves(g,width*.79,2.91,1.12,.29),Math.PI)
  },0,[1,sy,1])
}

// 宵见商业级沿街连续街屋（和洋红砖商馆 / 黑瓦入母屋町屋双拼）：无缝补齐空余地块，不留超一屏空铺地。
export function buildInfill(k,lot,ctx={}) {
  const g=kit(k,{...ctx,id:lot.id,hookId:lot.id})
  const w=Math.min(17.2,lot.solid.width-.8),d=Math.min(13.8,lot.solid.depth-.6)
  const v=(lot.variant??0)%6,dist=ctx.district??''
  const brick=/concession|tram_terminus|pier_ocean/.test(dist)||dist.includes('harbor_town')&&v%2===0
  const levels=lot.lowFront?1:Math.min(3,lot.stories??2)
  g.buildingKey='infill'
  if(dist.includes('harbor_town')&&lot.at.z>0) {
    quayHouse(g,w,lot)
    return
  }
  if(brick && levels>=2) {
    // 两幢山花洋馆沿街错开，背立面补窗，转角的花槽悬在隅石之间。
    for(const s of sides) {
      const x=s*w*.249,h=levels*3.51+(s>0?.52:-.34)
      g.at(x,0,s>0?-.42:0,()=>{
        const width=w*.495
        k.add('redBrick',{z:-d*.5-.38,tier:2,scale:[width/6,h/6,(d-.4)/4],lights:false})
        g.b('ashlar',0,.18,-d/2,width,.36,d-.04)
        for(const a of sides) {
          for(let j=0;j<levels;j++)g.at(a*width*.24,j*3.24+.49,-d*.945,()=>taishoArchedBay(g,j===0),Math.PI,.76)
          k.add('glassWindow',{x:a*width*.48,z:-.29*d,y:h*.52,h:1.66,w:1.23,yaw:a*half,lights:false,
            remap:{light:'daylight'}})
          g.model('arch.windowBox',{x:a*width*.292,y:h*.52-.47,z:-.55,w:1.8},
            ()=>g.b('cedar',a*width*.292,h*.52-.29,-.55,1.71,.29,.47))
        }
        g.model('street.awning.stripe',{y:h*.409,z:-.58,w:width*.57,h:.89},
          ()=>g.b('wine',0,h*.409,.02,width*.57,.16,1.47,.19))
        g.k.add('gasLamp',{x:s*(width*.5-.71),z:.28,scale:.85,tier:2})
      })
    }
    return
  }
  if(brick){
    // 南列须保留低屋面，避免遮住街心与对面的高窗。
    redPort(g,w,d,1)
    return
  }
  const split=w>=14.5&&v%2===0
  const halves=split?[[-w*.253,w*.475,levels],[w*.253,w*.475,Math.max(1,levels-1)]]:[[0,w,levels]]
  for(const [ox,mw,st] of halves)g.at(ox,0,0,()=>{
    if(st===1) {
      // 一层长屋使用整栋瓦屋，后巷补出格子窗，低檐前留出挂帘的雨廊。
      const h=4.47
      k.add('nagaya',{tier:2,z:-d/2,scale:[mw/6,h/3.2,d/3],lights:false})
      g.b('ashlar',0,.15,-d/2,mw*.99,.3,d*.96)
      for(const s of sides){
        k.add('paperWindow',{x:s*mw*.28,y:1.07,z:-d*.858,w:mw*.27,h:1.74,yaw:Math.PI,lights:false})
        k.add('paperWindow',{x:s*mw*.477,y:1.13,z:-d*.55,w:2.22,h:1.58,yaw:s*half,lights:false})
      }
      eaves(g,mw*.97,3.04,1.24,-.31)
      // 连排装饰没有局部 addLight 回调，由套件在实例坐标解析灯位。
      k.add('lantern',{x:-mw*.34,y:2.86,z:.22,scale:1.28,tier:2})
      shopSign(g,mw*.39,2.7,-.46)
    }else {
      row(g,mw,d,st,['cedar','ink','wine'][v%3],v===5?'ashlar':'rice')
      k.add('lantern',{x:1.71,y:2.94,z:.22,tier:2})
    }
    prop(g,'noren',0,2.78,.22,.73)
    if(g.lod){
      g.model('street.flowerBox',{x:-mw*.33,y:.02,z:.34,w:1.29},()=>prop(g,'cedarPail',-mw*.33,0,.33))
      prop(g,['kasa','bamboo','bonbori','stoneLight','cedarPail','strawBundle'][v],mw*.32,0,.38,.81)
    }
  })
}

// E2 已把门槛移至原点并应用 yaw。这里的 x 是偏门相对屋身的反向位移。
const shopObjects={
  post_office:'writingSet',yokocho_izakaya:'sake',harbor_fishcake:'charcoal',
  pier_customs_shed:'harborRope',seaside_tea_booth:'teaService',brick_bakery_yoimi:'sweets',
  sake_barrel_shop:'sake',soba_shop:'noodleRack',tea_house:'teaService',
  umbrella_shop:'kasa',oilpaper_umbrella:'borrowedUmbrella',rain_matcha_house:'sweets',
  hanafuda_den:'diceCup',kimono_draper:'silkRolls',curio_blackmarket:'oldMirror',
  antique_appraiser:'judgeScales',incense_booth:'incense',bamboo_smith:'bladeRack',
  talisman_stationer:'writingSet',slope_bath_stall:'cedarPail',public_sento:'bathStool',
  torii_amulet_stall:'gohei',step_sweet_tea:'sake',lantern_chandler_yoimi:'bonbori',
  shrine_treasury:'prayerBoard',moth_hermitage:'withered',ridge_lantern_post:'stoneLight',
  bamboo_watch_hut:'strawBundle','p.longhouse_room':'cedarPail','p.machiya':'kasa'
}
function v4Front(g,key,lot){
  const {k,b,c,r}=g,{x,w,d,x0,x1}=lotFrame(lot)
  const west=lot.facade.bays.some(id=>id.includes('BrickWestern'))
  const theatre=key==='akamaku_theater',moon=key==='ryokan_moon',cedar=key==='ryokan_cedar'
  const steamBath=moon||cedar||key==='public_sento'||key==='p.onsen_annex'
  const shop=/shop|stall|booth|izakaya|house|atelier|hanafuda|draper|chandler|fishcake/.test(key)
  const sacred=/priest|shrine|dojo|torii|hermitage/.test(key)
  const trim=west?'curb':theatre||sacred?'vermilion':cedar?'cedar':'ink'
  const skin=west?'yoimiRedBrick':theatre?'wine':cedar||shop?'cedar':'rice'
  const pitch=west?3.55:moon?3.45:theatre?3.67:cedar?2.95:3.17
  const h=pitch*lot.stories,reach=moon?1.12:theatre?.85:key==='yokocho_izakaya'?1.2:west?.27:.48
  // 收进立面组件的背侧，留出挑窗、缘侧、铸铁阳台各自的进深。
  for(let f=0;f<lot.stories;f++){
    const y=f*pitch,front=f?reach:0
    b(skin,x,y+pitch/2,(-d+front)/2,w,pitch,d+front)
    b(trim,x,y+.14,(-d+front)/2,w+.14,.28,d+front+.18)
    b(trim,x,y+pitch-.12,(-d+front)/2,w+.14,.22,d+front+.18)
    for(const u of [x0+.09,x1-.09]){
      const side=u<x?-1:1
      b(trim,u,y+pitch/2,front+.05,.2,pitch,.22)
      const n=Math.max(1,Math.floor(d/2.3))
      for(let j=0;j<n;j++){
        const z=-d*(j+.5)/n
        k.add(west?'glassWindow':'paperWindow',{x:u+side*.12,y:y+.87,z,yaw:side*half,
          w:Math.min(d/n-.33,1.7),h:1.44,lights:false,remap:west?{light:'daylight'}:{paper:'washiPanel'}})
        if(!west)b('ink',u+side*.2,y+2.42,z,.47,.12,d/n-.14,0,0,side*.16)
      }
    }
    const back=Math.max(2,Math.floor(w/2.4))
    for(let j=0;j<back;j++)k.add(west?'glassWindow':'paperWindow',
      {x:x0+w*(j+.5)/back,y:y+.9,z:-d-.04,yaw:Math.PI,w:Math.min(1.63,w/back-.32),h:1.54,lights:false})
    // 偏门两边分开切开间，任何楼层都不缩放门宽。
    for(const [a,end] of (f?[[x0,x1]]:[[x0,-1],[1,x1]])){
      const count=Math.max(1,Math.round((end-a)/(west?2.75:3.35))),span=(end-a)/count
      if(span<.78)continue
      for(let i=0;i<count;i++){
        const bx=a+span*(i+.5),j=lot.facade.bays.length
        const id=lot.facade.bays[(i+f+(bx>0?1:0))%j]
        g.at(bx,y,front,()=>{
          if(moon&&f===1||key==='tea_house'&&!f&&bx>0)
            g.at(0,.71,0,()=>marumadoBay(g,Math.min(span-.12,2.35),true))
          else if(west&&f===0&&span>=2.23)taishoArchedBay(g,true)
          else g.model(id,{z:.55,w:span-.04,h:pitch-.13,d:.65,remap:yoimiFinish},()=>
            g.at(0,.68,0,()=>machiyaKoshiBay(g,Math.max(.68,span-.2),f===0)))
        })
      }
    }
    if(!f)continue
    const balcony=west||steamBath||theatre||key==='p.machiya'
    const apron=balcony?.98:.47
    b(west?'stone':'cedar',x,y-.03,front+.23,w+.28,.17,apron+.45)
    for(const side of sides)r(trim,[x+side*w*.41,y-.95,0],[x+side*w*.41,y-.09,front+apron*.48],.095)
    if(balcony){
      const rail=west?'castIron':theatre?'vermilion':'cedar'
      for(const dy of [.21,.93])b(rail,x,y+dy,front+.83,w+.05,.09,.089)
      for(let u=x0;u<=x1;u+=west?.24:.43)b(rail,u,y+.51,front+.83,.052,.94,.076)
      if(west)for(let u=x0+.3;u<x1-.2;u+=.72)g.t('brass',u,y+.57,front+.86,.26,.03)
    }
  }
  const roofW=w+(sacred?1.34:.73),roofD=d+reach+.84
  g.model(lot.roof,{x,y:h,z:(reach-d)/2,w:roofW,d:roofD,h:Math.min(3.5,1.06+w*.145),
    remap:yoimiFinish},()=>k.add('hipRoof',{x,y:h,z:-d/2,w:roofW,d:roofD,mat:'yoimiBlackTile'}))
  b('yoimiBlackTile',x,h,(-d+reach)/2,roofW,.16,roofD)
  k.add('doorFrame',{z:.1,w:1.85,h:2.42,lights:false})
  b('ink',0,1.16,.035,1.67,2.32,.08)
  for(const s of sides){
    b(west?'tramGreen':'cedar',s*.38,1.17,.115,.72,2.21,.095)
    b(west?'glass':'screen',s*.38,1.54,.172,.6,1.06,.036)
    for(let j=-1;j<=1;j++)b(trim,s*.38+j*.15,1.54,.21,.035,1.1,.046)
    b('goldLeaf',s*.09,1.04,.24,.05,.24,.038)
  }
  if(moon||theatre||sacred&&w>8)karahafu(g,Math.min(8,w),3.55,1.12)
  else b(west?'verdigrisCopper':'yoimiBlackTile',0,2.86,.39,Math.min(3.5,w),.16,1.71,.15)
  if(shop||steamBath||theatre){
    placed(g,'street.signage.noren',0,1.97,.48,0,1,{w:2.48,h:.79,tint:moon?0x58649a:cedar?0xc3af77:0xdb6a4d})
    placed(g,'street.signage.yoimiBracket',x1-.55,2.14,.59,0,.77)
  }
  if(!west&&g.lod)rainChain(g,x0+.17,pitch-.1,.39)
  if(!west&&g.fine)prop(g,'furin',x1-.43,pitch-.12,.57)
  const flank=x0+x1>0?x1-.79:x0+.79
  if(shopObjects[key])prop(g,shopObjects[key],flank,.015,.68,Math.min(.84,w*.107),-.27*Math.sign(flank))
  if(steamBath){
    if(cedar||key==='public_sento'){
      const u=x-w*.33
      c('yoimiRedBrick',u,h*.72,-d*.73,.46,.73,h*1.44,12)
      for(const dy of [1.18,1.42])c('castIron',u,h*dy,-d*.73,.58,.58,.22,12)
      steam(g,u,h*1.45,-d*.73,1.14)
    }else{
      eaveLights(g,x0+.46,x1-.46,pitch*2-.15,1.67,7,.71,false)
      prop(g,'hinokiTub',flank,0,.73,.63)
      steam(g,flank,.54,.75,.62)
    }
  }
  if(theatre){
    for(const side of sides){
      const u=x+side*w*.365
      b('brocade',u,5.95,2.03,2.22,5.05,.11)
      for(const dx of [-.99,.99])b('goldLeaf',u+dx,5.9,2.12,.068,5.15,.05)
      prop(g,'stageFan',u,5.43,2.12,1.08)
    }
    eaveLights(g,x0,x1,3.23,1.86,12,.77,true)
  }else if(key==='lantern_atelier'){
    for(const z of [-d*.74,-.54])eaveLights(g,x-w*.41,x+w*.41,h+2.69,z,6,.83,z< -1,h)
    placed(g,'street.tradeSet.lanternRack.m',x0+1.32,.04,.61,0,.67)
  }else if(key==='western_clockshop'){
    b('port',x,h+1.43,-d/2,3.12,4.5,3.28)
    g.model('arch.roofModule.dome.w6',{x,y:h+3.7,z:-d/2,w:3.8,d:4,h:2.4,remap:{slateRoof:'verdigrisCopper'}})
    for(let i=0;i<4;i++)g.at(x,h+1.08,-d/2,()=>prop(g,'clock',0,0,1.65,1.39),i*half)
    c('brass',x,h+6,-d/2,.025,.11,2.36,8)
  }else if(key==='town_council'){
    for(const u of [x0+.3,x1-.3])b('silk',u,5.78,1.34,.93,4.49,.09)
    prop(g,'clock',0,7.6,1.18,1.19)
  }else if(key==='tram_ticket_house')prop(g,'clock',0,3.53,1.22,1.12)
  else if(key==='p.concession_villa')streetUnit(g,'fixture','villa/lamp',t=>
    placed(t,'street.streetLight.gasLamp',x1-.37,0,1.05))
  else if(key==='yokocho_izakaya')eaveLights(g,x0,x1,3.41,1.65,7,.74,true)
  else if(sacred)prop(g,'sacredRope',0,2.98,.89,.98)
  else if(key==='bamboo_smith'){
    const u=x0+1.7
    g.t('cedar',u,1.59,.59,1.4,.13)
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6
      r('ink',[u,1.59,.59],[u+Math.cos(a)*1.4,1.59+Math.sin(a)*1.4,.59],.045)
      b('cedar',u+Math.cos(a)*1.36,1.59+Math.sin(a)*1.36,.59,.58,.12,.74,0,0,a+half)
    }
  }
}

export function build(k,ctx){
  const key=ctx.key??(ctx.hookId??ctx.id).replace(/^mdl\.yoimi\./,'')
  const g=kit(k,ctx)
  if(ctx.lot)return v4Front(g,key,ctx.lot)
  g.buildingKey=key
  return models[key](g,ctx)
}
