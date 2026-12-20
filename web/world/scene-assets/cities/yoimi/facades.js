import { sides, half, kit } from './materials.js'
import { prop } from './props.js'
import { irimoya } from './landmarks.js'

// 木町的纸障子和港区的拱楣分开收口。小庇、雨链、风铃按檐口定位。
export function shoji(g,w=2,h=2.24){
  g.b('screen',0,h/2,0,w,h,.11)
  const count=g.fine?6:3
  for(let i=0;i<=count;i++)g.b('ink',w*(i/count-.5),h/2,.087,.048,h,.052)
  for(let j=0;j<=4;j++)g.b('cedar',0,j*h/4,.11,w+.06,.062,.066)
}
// 千本格子悬在纸屏外，雨庇下的竹帘只垂到上横档，窗台两端收进托木。
function machiyaKoshiBay(g,w,warm) {
  const {b,fine}=g
  b('ink',0,.92,.05,w,1.94,.21)
  b(warm?'candle':'screen',0,.91,.17,w-.18,1.71,.08)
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
      b(warm?'candle':'screen',0,.91+r*(u*2-1),.081,2*r*Math.sqrt(1-(2*u-1)**2),4*r/n+.004,.11)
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
  b(warm?'candle':'screen',0,1.13,.145,1.53,1.87,.13)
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
    b(i%3===0?'petal':i%3===1?'candle':'screen',x*.77,2.08+dyPane/2,.15,1.54/n+.005,dyPane,.142)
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

function oniRidge(g,w,y,z){
  for(const s of sides){
    const x=s*w*.335
    g.b('sumi',x,y+.25,z,.5,.66,.71)
    for(const a of sides){
      g.b('ridge',x,y+.62,z+a*.29,.32,.61,.22,a*.48)
      g.b('goldLeaf',x+s*.27,y+.34,z+a*.14,.09,.098,.13,a*.21)
    }
  }
}

function udatsu(g,w,d,h,rise){
  const {b,fine}=g
  for(const s of sides){
    const x=s*(w/2-.12)
    // 阶梯卯建随屋坡爬升，每道白墙均在街侧挑出一层瓦帽。
    for(let i=0;i<4;i++){
      const depth=d*(1-i*.22),top=h+.48+rise*(i/3)**1.7
      b('rice',x,(h+top)/2-.24,-d/2,.36,top-h+.48,depth+.63)
      b('sumi',x,top,-d/2,.58,.18,depth+.78)
      b('ridge',x,top+.095,-d/2,.25,.081,depth+.84)
    }
    b('rice',x,h-.96,.12,.35,2.11,.44)
    b('cedar',x,h-1.95,.12,.5,.22,.63)
    const cx=s*(w/2-.54)
    b('mirrored',cx,h*.49,.38,.044,h*.98,.044)
    b('rain',cx,.18,.38,.61,.36,.59)
    if(fine)for(let j=.41;j<h-.19;j+=.245)g.t('mirrored',cx,j,.38,.134,.024,0,Math.round(j/.245)%2*half)
  }
  b('mirrored',0,h,.32,w,.11,.16)
}

function timberRoof(g,w,d,h,formal,entryZ=.49) {
  const rise=1.37+w*.046
  g.at(0,0,-d*.5,()=>irimoya(g,w+.69,d+.25,h+.18,rise))
  oniRidge(g,w+.69,h+.21+rise,-d/2)
  if(formal)karahafu(g,w,3.61,entryZ)
  else udatsu(g,w,d,h,rise)
}

// 砖馆的孟莎顶有陡下坡、缓上坡和两道白石檐口，转角六面瞭望亭露在折线以上。
function mansard(g,w,d,h,side=1) {
  const {b,c,at}=g
  b('rice',0,h+.12,-d/2,w+.86,.31,d+.54)
  b('port',0,h+.94,-d/2,w-1.3,1.57,d-1.3)
  for(const s of sides) {
    b('tramGreen',0,h+1.01,-d/2+s*(d/2-.28),w+.32,.24,1.87,s*1.05)
    b('tramGreen',s*(w/2-.28),h+1.01,-d/2,.24,1.87,d+.14,0,0,s*.52)
    b('tramGreen',0,h+2.08,-d/2+s*(d*.25-.32),w-1.14,.24,Math.hypot(d/2-.62,.69),s*Math.atan2(.69,d/2-.62))
    b('mirrored',0,h+1.8,-d/2+s*(d/2-.68),w-.93,.16,.23)
    b('rice',s*(w/2-.62),h+1.78,-d/2,.28,.15,d-1.15)
    for(let j=-3;j<=3;j++)b('mirrored',w*j*.13,h+1.07,-d/2+s*(d/2-.146),.077,.086,1.86,s*1.05)
  }
  for(let i=0;i<4;i++)b('tramGreen',0,h+1.78+i*.16,-d/2,w-1.21,.27,(d-1.31)*(1-i*.25))
  b('mirrored',0,h+2.47,-d/2,w-1,.16,.33)
  const x=side*(w/2-1.51),z=-d*.32
  at(x,h-.54,z,()=>{
    c('port',0,1.28,0,1.38,1.49,2.63,6)
    c('rice',0,2.58,0,1.61,1.62,.23,6)
    c('candle',0,3.28,0,1.2,1.21,1.28,6)
    for(let j=0;j<6;j++)at(0,0,0,()=>{
      b('tramGreen',0,3.32,1.21,.18,1.47,.21)
      b('goldLeaf',0,3.9,1.21,.23,.16,.25)
    },j*Math.PI/3)
    c('rice',0,4.01,0,1.54,1.54,.18,6)
    c('tramGreen',0,4.24,0,1.28,1.83,.31,6)
    c('tramGreen',0,4.69,0,1.11,1.29,.62,6)
    c('tramGreen',0,5.32,0,.24,1.12,.68,6)
    c('goldLeaf',0,5.92,0,.061,.21,.72,6)
  })
}

function eaves(g,w,h,d=1.56){
  g.b('sumi',0,h,-.86,w,.19,d,.21)
  g.b('cedar',0,h-.19,d/2-.86,w+.12,.24,.16)
  if(g.lod)for(let i=-Math.floor(w);i<=Math.floor(w);i++)
    g.r('ridge',[i*.477,h+.31,-.86-d*.5],[i*.477,h-.05,-.86+d*.5],.083)
}
function row(g,w,d,levels,pillars='cedar',wall='rice'){
  const {b,c,at,k,lod}=g
  const round=/tea|matcha|ryokan|onsen|priest|shrine|torii|hermitage/.test(g.buildingKey)
  const formal=round || /sento|theater|dojo|bath|hanafuda/.test(g.buildingKey)
  const h=levels*3.36
  k.contact(0,0,-d/2,w+1,d+1)
  b('rain',0,-.24,-d/2,w+.46,.48,d+.36)
  b(pillars,0,.164,-d/2,w+.33,.328,d-.12)
  b(wall,0,h*.5,-d/2-1.1,w,h,d-2.2)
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
  for(const s of sides){
    c(pillars,s*(w*.5-.16),1.58,-.22,.14,.16,3.16,8)
    prop(g,'crestLantern',s*(w*.5-.86),2.97,-.14,1.06)
    if(lod) {
      prop(g,'furin',s*2.61,2.97,-.16)
    }
    b('cedar',0,s===1?.079:.21,s===1?-.17:-.56,3.42,.15,.46)
  }
  timberRoof(g,w,d,h,formal)
  g.light([w/2-.86,2.27,-.09],0xff8140,.83,4.8)
  return h
}
function redPort(g,w,d,levels){
  const {b,at,lod,k}=g,h=levels*4.16
  k.contact(0,0,-d/2,w+1,d+1)
  b('port',0,h/2,-d/2-.79,w,h,d-1.58)
  b('rain',0,.27,-d/2,w+.34,.53,d)
  for(let j=0;j<levels;j++){
    const y=j*4.16
    for(const s of sides){
      const x=s*w*.267
      at(x,y+.53,-1.55,()=>taishoArchedBay(g,j===0))
      at(x,y+.53,-d,()=>taishoArchedBay(g,j===0),Math.PI)
      for(const z of [-d*.38,-d*.73])at(s*w*.5,y+.53,z,()=>taishoArchedBay(g,j===0),s*half)
      b('rice',s*(w*.5-.33),y+2.07,-1.48,.69,4.1,.46)
      if(lod)for(let i=0;i<6;i++)b('rain',s*(w*.5-.33),y+i*.68+.24,-1.44,.74,.11,.61)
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
  g.light([0,3,-.41])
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
    g.c('port',5,5,-7,.57,.93,10,8)
    g.c('rice',5,9.48,-7,.81,.81,.43,8)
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
    g.c('tramGreen',0,h+5.18,-3.91,.22,3.57,3.38,4)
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
    g.b('port',-3.11,3.91,-6,1.36,7.82,1.45)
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
    g.c('vermilion',3.31,1.31,-.74,.41,.44,1.92)
    g.b('ink',3.31,1.89,-.33,.51,.18,.081)
    g.c('wine',3.31,2.35,-.74,.33,.52,.21)
  },
  yokocho_izakaya(g){
    row(g,10,8,2,'cedar','ink')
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
      g.c('tramGreen',x*6.73,11.51,-6,.32,2.38,3.1,8)
      g.b('silk',x*6.73,7,-4.26,1.31,2.13,.18)
    }
    g.at(0,0,-1.91,()=>irimoya(g,7.26,4.26,4.14,1.5))
  },
  'p.onsen_annex'(g){
    bathhouse(g,10,1,true)
    prop(g,'sealedWell',-7,0,-4)
    for(const x of [6.78,8.5])prop(g,'bamboo',x,0,-3)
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
    g.b('port',3.8,h+1.4,-7,1.4,4.2,1.4)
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
    g.c('port',4.2,4.2,-6,.48,.76,8.4,8)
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

// 宵见商业级沿街连续街屋（和洋红砖商馆 / 黑瓦入母屋町屋双拼）：无缝补齐空余地块，不留超一屏空铺地。
export function buildInfill(k,lot,ctx={}) {
  const g=kit(k,{...ctx,id:lot.id,hookId:lot.id})
  const {b,c,at,lod,fine}=g
  const w=Math.min(17.2,Math.max(10,(lot.solid?.width??18)-.8))
  const d=Math.min(13.8,Math.max(8,(lot.solid?.depth??14)-.6))
  const v=(lot.variant??0)%6
  const dist=ctx.district??''
  const brickZone=/concession|tram_terminus|pier_ocean/.test(dist) || (dist.includes('harbor_town') && v%2===0)

  if(brickZone) {
    // 大正和洋折衷红砖商馆：白石隅柱 + 拱窗 + 墨绿铜顶 + 条纹雨棚 + 煤气灯
    const levels=Math.max(2,Math.min(3,lot.stories??2))
    const h=levels*3.65
    b('rain',0,.24,-d/2,w+.38,.48,d+.24)
    b('port',0,h/2,-d/2-.45,w,h,d-.9)
    for(const s of sides) {
      b('rice',s*(w/2-.24),h/2,-.88,.5,h,.42)
      b('rice',s*(w/2-.24),h/2,-d+.2,.5,h,.42)
    }
    for(let f=0;f<levels;f++) {
      const y=f*3.65
      b('rice',0,y+3.52,-d/2-.42,w+.42,.26,d-.5)
      const cols=w>=14?4:3
      for(let i=0;i<cols;i++) {
        const wx=(i-(cols-1)/2)*(w*.76/Math.max(1,cols-1))
        if(f===0 && Math.abs(wx)<1.4) continue
        at(wx,y+.45,-.865,()=>taishoArchedBay(g,(f+i+v)%3===0),0,.86)
        if(lod)at(wx,y+.45,-d,()=>taishoArchedBay(g,i%2===0),Math.PI,.82)
      }
    }
    for(const s of sides)for(let j=0;j<levels;j++)for(const z of [.33,.69])
      at(s*w/2,.45+j*3.65,-d*z,()=>taishoArchedBay(g,j===0),s*half,.84)
    // 门厅、绿色电车风格雨棚与折坡铜瓦顶
    b('tramGreen',0,1.56,-.82,2.16,3.12,.22)
    b('goldLeaf',0,1.45,-.68,.18,.68,.1)
    b('tramGreen',0,3.26,.16,w*.78,.18,1.75,.2)
    b('rice',0,3.34,-.25,w*.78,.12,.45,.2)
    mansard(g,w,d,h,v%2?-1:1)
    b('port',(v%2?1:-1)*w*.3,h+2.2,-d*.68,1.1,2.6,1.1)
    if(lod) {
      prop(g,'gasLight',(v%2?1:-1)*(w*.42),0,-.15,.85)
      if(fine) prop(g,v%2?'rickshaw':'stationSign',(v%2?-1:1)*(w*.32),0,.25,.82)
    }
    return
  }

  // 和风黑瓦町屋联排（双开间高低错落，含木格栅、暖纸障子、二楼木栏、暖帘与纸灯笼）
  const split=w>=14.5 && v%2===0
  const halves=split?[[-w*.255,w*.48,lot.stories??2,0],[w*.255,w*.48,Math.max(1,(lot.stories??2)+(v%3===0?1:-1)),1]]:[[0,w,lot.stories??2,0]]
  for(const [ox,mw,st,idx] of halves) {
    const lv=Math.max(1,Math.min(3,st)),h=lv*3.25
    const pillar=['cedar','ink','wine'][(v+idx)%3]
    const wall=['rice','rice','rain'][(v+idx)%3]
    at(ox,0,0,()=>{
      b('rain',0,.24,-d/2,mw+.3,.48,d+.2)
      b(wall,0,h/2,-d/2-.55,mw,h,d-1.1)
      b('ink',0,h,-d/2,mw+.3,.28,d-.2)
      const bays=mw>=11?4:mw>=7.5?3:2
      const bay=mw/bays
      for(let f=0;f<lv;f++) {
        const y=f*3.25
        for(let i=0;i<bays;i++) {
          const bx=(i-(bays-1)/2)*bay
          b(pillar,bx-bay/2,y+1.62,-1.05,.16,3.25,.22)
          if(f===0 && i===Math.floor(bays/2)) {
            b('ink',bx,1.38,-1.02,bay-.28,2.76,.16)
            b('screen',bx,1.52,-.92,bay-.56,1.62,.1)
          } else {
            b(pillar,bx,y+1.6,-1.02,bay-.16,3.1,.28)
            at(bx,y+.76,-.863,()=>timberBay(g,bay-.46,(v+idx)%3===2&&i%2===0,(f+i+v)%2===0))
          }
        }
        b(pillar,mw/2,y+1.62,-1.05,.16,3.25,.22)
        if(f>0) {
          b('ink',0,y,-.42,mw+.24,.18,1.15)
          b(pillar,0,y+.84,.08,mw,.09,.1)
          for(let rx=-mw/2+.4;rx<=mw/2-.4;rx+=lod?.9:1.8) b(pillar,rx,y+.42,.08,.06,.82,.06)
        }
      }
      if(lod)for(const s of sides)for(let j=0;j<lv;j++)
        at(s*mw*.24,j*3.25+.72,-d,()=>timberBay(g,1.96,v%3===2,j===0),Math.PI)
      // 小庇挑檐 + 暖帘 + 纸灯笼 + 入母屋黑瓦大顶
      b('sumi',0,3.04,-.24,mw+.45,.18,1.65,.22)
      b('cedar',0,2.88,.54,mw+.48,.16,.14)
      timberRoof(g,mw,d,h,lv>=2&&v%3===2,.74)
      if(lod) {
        prop(g,'crestLantern',mw*.36,2.85,.42,.92)
        prop(g,'noren',0,2.88,.36,.78)
        if(fine && idx===0) prop(g,['kasa','bamboo','bonbori','stoneLight','cedarPail','strawBundle'][v],-mw*.38,0,.35,.85)
      }
    })
  }
}

export function build(k,ctx){
  const key=ctx.key??(ctx.hookId??ctx.id).replace(/^mdl\.yoimi\./,'')
  const g=kit(k,ctx)
  g.buildingKey=key
  return models[key](g,ctx)
}
