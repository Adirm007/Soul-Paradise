import { sides, half, materials } from './materials.js'
const {sin,cos,PI}=Math
export function prop(g,name,x,y,z,scale=1,yaw=0){
  g.at(x,y,z,()=>props[name](g),yaw,scale)
}
// 家纹取折扇抱月。印面朝 +Z，近景可以看清三支扇骨。
function mon({o,r,t,fine},y,z,d) {
  o('ink',0,y,z,d,d,.026)
  t('goldLeaf',0,y,z+.03,d*.81,d*.065)
  if(fine)for(const i of [-1,0,1])r('rice',[0,y-d*.51,z+.046],[i*d*.46,y+d*.38,z+.049],d*.077)
}
// 每股蒸汽各用一组可回收的微粒，按源点的高度漂散。
export function steam(g,x,y,z,spread=.53){
  if(!g.lod || !g.ctx.motion || g.ctx.reducedMotion)return
  const pivot=g.point([x,y,z]),count=g.fine?32:14
  const phase=pivot[0]*1.73+pivot[2]*.64
  g.ctx.motion({
    id:'spring/'+pivot.join('/'),pivot,
    draw(k){
      for(let i=0;i<count;i++)k.box('daylight',0,.1,0,.014,.026,.014)
    },
    update(group,seconds){
      const mesh=group.children[0]
      if(!mesh?.isInstancedMesh)return
      mesh.frustumCulled=false
      mesh.userData.noPick=true
      const data=mesh.instanceMatrix.array
      for(let i=0;i<count;i++){
        const u=(i*.618+seconds*(.26+(i%5)*.033))%1
        const a=i*2.4+phase+u*1.3, r=spread*(.18+(i%7)*.115)*(1+u*.6)
        const j=i*16,size=.023*sin(u*PI)
        data[j]=data[j+10]=size
        data[j+5]=size*1.48
        data[j+12]=r*cos(a)+u*u*.37
        data[j+13]=.035+u*(1.15+.2*cos(i))
        data[j+14]=r*sin(a)
      }
      mesh.instanceMatrix.needsUpdate=true
    }
  })
}

export function rock(g,x,y,z,size='m',scale=1,yaw=0){
  const [w,h,d]=({s:[.66,.24,.59],m:[1.4,.84,1.14],l:[2.82,2.1,2.38]})[size]
  g.model('nature.rock.'+size,{x,y,z,scale,yaw},()=>g.at(x,y,z,()=>{
    g.c('ashlar',0,h*.47,0,w*.34,w*.54,h,7)
  },yaw,[scale,scale,scale*d/w]))
}

// 相对于两种树干的外侧枝梢，较小的叶簇从原枝条处分叉。
const tips={
  maple:[[-2.44,5.11,1.12],[3.82,4.34,.16],[1.26,7.58,.43],[1.61,4.42,-2.97],[-.92,4.98,2.72]],
  sakura:[[-2.06,4.51,-.51],[3.3,3.08,-.93],[.96,6.03,.33],[.4,4.24,-2],[.8,4.07,1.87]]
}
export function gardenTree(g,x,y,z,type,scale=1,yaw=0){
  const maple=type==='maple',pine=type==='pine'
  const opt={x,y,z,scale,yaw}
  // 橡树保留原有 leaf 叶面与轮廓。樱冠以根位决定偏角，换视角和细节档时保持稳定。
  if(maple)opt.tint=materials.maple[1]
  if(!maple&&!pine){
    opt.tint=0xf6abb1
    opt.yaw+=.47+.93*sin(x*1.73+z*.91)
  }
  const tree=pine?'nature.tree.pine':maple?'nature.tree.oak':'nature.tree.sakura'
  g.model(tree,opt,()=>prop(g,'bamboo',x,y,z,scale,yaw))
  if(!tips[type] || !g.fine || Math.abs(z)>10 || Math.abs(x)>27 || !g.k.hasModel(tree))return
  g.at(x,y,z,()=>{
    for(const [i,[u,v,w]] of tips[type].entries()){
      g.k.addModel('nature.bush.1',{x:u,y:v-.09,z:w,yaw:2.4*i+.71*x,
        scale:1.35+.18*sin(i+z),tint:opt.tint,lights:false})
    }
  },opt.yaw,scale)
}

export function shrub(g,x,y,z,i,scale=1){
  g.model('nature.bush.'+(1+Math.abs(i)%4),{x,y,z,scale,yaw:i*.71},
    ()=>g.c('pine',x,y+.35*scale,z,.31*scale,.62*scale,.7*scale,7))
}

export function hanging(g,x,y,z,red=true,scale=1,lit=true){
  g.at(x,y,z,()=>{
    const fallback=()=>g.k.add('lantern',{tier:2,scale:1.33,lights:false})
    if(red){
      g.model('street.paperLantern',{tint:0xff643f},fallback)
      for(const dy of [-.84,-.28])g.t('vermilion',0,dy,0,.298,.025,half)
      if(g.lod)mon(g,-.56,.305,.133)
    }else fallback()
    if(lit)g.light([0,-.55,0],red?0xff893d:0xffc073,.85,5.6,{kind:'paper',pool:2.55,drop:2.3})
  },0,scale)
}

export const props={
  crestLantern(g){hanging(g,0,0,0)},
  bonbori(g){
    g.c('wine',0,.63,0,.067,.117,1.26,8)
    g.c('ink',0,.1,0,.18,.31,.2,8)
    g.k.add('lantern',{y:2,scale:1.21,lights:false})
    g.c('sumi',0,2.1,0,.08,.52,.29,6)
    g.light([0,1.52,0],0xffac61,.71,4.6,{kind:'paper',drop:1.52,pool:2.1})
  },
  gasLight(g){
    g.k.add('gasLamp',{tier:2,lights:false})
    g.light([0,2.46,0],0xffbd79,.93,7.3,{kind:'lamp',pool:3.35})
  },
  stoneLight(g){
    g.model('street.stoneLantern',{},()=>{
      g.c('ashlar',0,.59,0,.14,.22,1.18,8)
      for(const y of [.1,1.12,1.58])g.c('curb',0,y,0,.39,.43,.16,6)
      g.b('candle',0,1.34,0,.42,.4,.42)
      g.c('ashlar',0,1.77,0,.08,.52,.29,6)
      g.c('curb',0,2,0,.05,.13,.18,8)
    })
    g.light([0,1.34,0],0xffbc76,.72,4.4,{kind:'lamp',drop:1.34,pool:1.96})
  },
  furin({r,b,c}){
    r('silk',[0,0,0],[0,-.66,0],.014)
    c('mirrored',0,-.29,0,.074,.176,.23,10)
    c('mirrored',0,-.4,0,.14,.19,.073)
    b('petal',.04,-.82,0,.116,.43,.023,0,0,.21)
  },
  prohibition({b}){
    b('mulberry',0,-.38,0,.22,.76,.024)
    b('vermilion',0,-.63,.019,.12,.12,.011)
    for(let i=0;i<5;i++)b('ink',0,-.1-i*.092,.017,.09,.022,.015,0,0,i%2 ? .4:-.2)
  },
  noren(g){
    for(let i=-2;i<=2;i++)g.at(i*.56,0,0,()=>{
      g.b('silk',0,-.56,0,.535,1.12,.044)
      g.b('rice',0,-1.016,.026,.54,.052,.016)
      if(i%2===0) mon(g,-.57,.036,.19)
    },i*.044)
    g.r('reed',[-1.61,0,0],[1.61,0,0],.048)
  },
  sacredRope(g){
    for(let i=-4;i<=4;i++){
      const y=i*i*.017-.36
      g.r('reed',[i*.42-.21,y-i*.017,0],[i*.42+.21,y+i*.017,0],.101)
      if(i%2===0)for(let j=0;j<4;j++)g.b('rice',i*.42+(j%2)*.034,y-.18-j*.14,.04,.125,.216,.027,0,0,j%2 ? .46:-.46)
    }
  },
  prayerBoard(g){
    g.b('cedar',0,1,0,2.46,1.71,.12)
    for(const x of sides)g.b('ink',x*1.16,.96,0,.13,1.92,.19)
    for(let i=-2;i<=2;i++)for(const y of [.47,1,1.53]){
      g.b('reed',i*.42,y,.11,.36,.31,.04,0,0,i*.046)
      g.b('wine',i*.42,y,.14,.13,.13,.024,0,0,Math.PI/4)
    }
  },
  offeringBox({b}){
    b('cedar',0,.45,0,1.71,.89,1)
    for(const s of sides)b('goldLeaf',s*.72,.45,0,.094,.93,1.04)
    for(let i=-4;i<=4;i++)b('ink',i*.18,.93,0,.088,.094,1)
  },
  handBasin({b,c,r}){
    b('ashlar',0,.31,0,1.88,.62,1.1)
    for(const s of sides){
      b('curb',s*.85,.79,0,.18,.39,1.1)
      b('curb',0,.79,s*.48,1.54,.39,.14)
    }
    b('bath',0,.92,0,1.53,.025,.85)
    r('jade',[-.36,0,-.6],[-.36,1.44,-.6],.071)
    r('jade',[-.36,1.44,-.6],[-.36,1.34,0],.073)
    r('ripple',[-.36,1.31,0],[-.36,.99,0],.028)
    c('reed',.5,1.11,0,.16,.16,.2)
    r('reed',[.5,1.14,0],[.5,1.17,.69],.026)
  },
  gohei(g){
    g.c('cedar',0,.91,0,.03,.046,1.82)
    g.b('ink',0,.056,0,.51,.112,.58)
    for(const s of sides) for(let i=0;i<5;i++) g.b('mulberry',s*(.08+i*.064),1.79-.13*i,0,.13,.24,.033,0,0,s*(i%2 ? .91:-.29))
  },
  incense({c,t,r}){
    c('mirrored',0,.28,0,.41,.24,.46)
    t('goldLeaf',0,.52,0,.41,.038,half)
    for(const s of [-1,0,1])r('wine',[s*.096,.51,0],[s*.21,1,0],.019)
  },
  mothScreen(g){
    g.b('ink',0,.98,0,1.9,1.96,.12)
    for(const s of sides) {
      g.o('rice',s*.38,1.26,.08,.41,.28,.062)
      g.o('rice',s*.21,.86,.08,.21,.19,.07)
      g.o('wine',s*.43,1.29,.14,.11,.11,.041)
      g.r('goldLeaf',[0,1.36,.18],[s*.24,1.62,.18],.019)
    }
  },
  strawBundle({c,t}){
    c('reed',0,.58,0,.47,.51,1.16)
    for(const y of [.14,.55,1])t('ink',0,y,0,.49,.031,half)
  },
  combStand({b,r}){
    b('wine',0,.11,0,1.18,.22,.61)
    for(let i=-3;i<=3;i++)r('goldLeaf',[.117*i,.22,0],[i*.16,.64,0],.027)
    b('vermilion',0,.68,0,1.11,.15,.1)
  },
  silkRolls({r,t}){
    for(let i=-1;i<=1;i++){
      r(['silk','petal','wine'][i+1],[.34*i,.16,-.51],[.34*i,.16,.51],.16)
      t('reed',i*.34,.16,.52,.074,.022)
    }
  },
  kasa(g){
    g.c('cedar',0,.98,0,.032,.038,1.96)
    g.c('wine',0,1.69,0,.12,1.06,.48,16)
    for(let i=0;i<16;i++) g.r('reed',[0,1.98,0],[1.061*sin(i*PI/8),1.46,1.061*cos(i*PI/8)],.014)
    g.t('goldLeaf',0,1.54,0,.86,.026,half)
  },
  borrowedUmbrella(g){
    g.c('petal',0,.67,0,.29,.031,1.34,8)
    g.t('reed',0,1.59,0,.14,.039)
    g.c('cedar',0,1.39,0,.037,.042,.23)
    for(let i=0;i<4;i++)g.b('wine',i*.046-.078,1.66,.046,.016,.054,.017)
  },
  oldMirror(g){
    g.b('ink',0,.08,0,1.26,.16,.56)
    g.b('cedar',0,.46,0,.1,.92,.12)
    g.o('mirrored',0,1.04,.11,.58,.68,.064)
    g.at(0,1.04,.14,()=>g.t('goldLeaf',0,0,0,.62,.046),0,[1,1.14,1])
    g.b('ripple',0,1.04,.19,.67,.04,.024,0,0,.66)
  },
  sealedWell(g){
    g.c('rain',0,.53,0,1.17,1.07,1.06,10)
    g.c('ink',0,1.08,0,.92,.92,.05)
    for(const s of sides)g.b('cedar',0,1.13+s*.053,0,2.42,.11,.29,0,s*.58)
    prop(g,'sacredRope',0,1.11,1.12,.66)
    prop(g,'prohibition',0,1.13,1.19)
  },
  bamboo(g){
    for(const i of [-1,0,1]){
      const h=5.24+i*.86, lean=.13*i
      g.r('jade',[i*.33,0,0],[i*.33+lean*h,h,0],.089)
      for(let j=1;j<h;j++){
        const x=i*.33+lean*j
        g.c('reed',x,j,0,.106,.106,.071,8)
        if(j>2){
          const s=j%2?1:-1
          g.r('jade',[x,j,0],[x+s*.75,j+.36,0],.027)
          g.b('lichen',x+s*.71,j+.28,0,.83,.061,.21,0,0,-s*.19)
        }
      }
    }
  },
  withered(g){
    for(let i=0;i<5;i++){
      const h=3+i%3, x=i*.44-1
      g.r('ink',[x,0,0],[x-.32,h,0],.096)
      for(let j=1;j<h;j++)g.r('ink',[x-.32*j/h,j,0],[x+(j%2 ? .58:-.53),j+.83,.25],.036)
    }
  },
  cedarPail(g){
    g.c('reed',0,.23,0,.33,.28,.45,12)
    for(const y of [.08,.38])g.t('ink',0,y,0,.31,.023,half)
    g.t('cedar',0,.46,0,.28,.034)
    g.b('rice',.25,.41,0,.18,.13,.53)
  },
  bathStool({b}){
    b('reed',0,.39,0,.81,.1,.48)
    for(const s of sides)b('cedar',s*.28,.2,0,.069,.41,.42,0,0,.19*s)
  },
  hinokiTub(g){
    g.b('seabed',0,.08,0,2.63,.16,1.78)
    g.b('bath',0,.6,0,2.49,.061,1.68)
    for(const s of sides){
      g.b('cedar',s*1.3,.355,0,.14,.71,1.96)
      g.b('cedar',0,.355,s*.91,2.6,.71,.14)
      g.b('reed',s*1.3,.67,0,.16,.16,1.96)
      g.b('reed',0,.67,s*.91,2.6,.16,.14)
    }
    steam(g,-.38,.64,0)
  },
  hotSpring(g){
    g.at(0,0,0,()=>{
      g.c('seabed',0,.047,0,1.97,1.99,.12,24)
      g.c('bath',0,.50,0,1.84,1.84,.04,24)
    },0,[1.3,1,.8])
    for(let i=0;i<16;i++){
      const a=i*PI/8
      rock(g,2.34*cos(a),-.06,1.51*sin(a),'m',.84+.14*sin(i*9),-a)
      if(i%3===1)rock(g,2.57*cos(a+.13),-.03,1.83*sin(a+.13),'s',.84,-a)
    }
    g.r('jade',[-1.55,.94,-1.19],[-.95,.85,-.64],.092)
    g.c('jade',-1.55,.47,-1.19,.095,.12,.94)
    g.c('ripple',-.95,.69,-.64,.055,.04,.34)
    steam(g,-.83,.53,.14,.41)
    steam(g,.72,.53,-.31,.35)
  },
  teaService(g){
    g.b('wine',0,.04,0,1.26,.077,.75)
    g.o('jade',0,.29,0,.28,.21,.24)
    g.t('ink',0,.49,0,.23,.033)
    g.r('jade',[0,.29,0],[.4,.41,0],.062)
    for(const s of sides)g.c('rice',s*.43,.17,.19,.11,.087,.19)
  },
  sake({c,t}) {
    c('rice',0,.24,0,.11,.21,.48)
    c('rice',0,.55,0,.092,.072,.26)
    t('wine',0,.22,0,.18,.023,half)
    for(const s of sides)c('wine',s*.39,.076,.24,.11,.07,.15)
  },
  soba(g){
    g.c('silk',0,.21,0,.46,.25,.42,16)
    g.c('cedar',0,.42,0,.42,.42,.019)
    for(let i=-2;i<=2;i++)g.t('reed',i*.077,.45,0,.21,.018,half)
    for(const s of sides)g.r('ink',[-.43,.48,s*.04],[.56,.53,s*.04],.019)
  },
  noodleRack(g){
    for(const x of sides) g.b('cedar',x*.82,.89,0,.081,1.78,.15)
    g.r('reed',[-1,1.73,0],[1,1.73,0],.045)
    for(let i=-8;i<=8;i++) g.b('mulberry',i*.083,1,.046,.047,1.37+.11*sin(i),.056)
  },
  sweets({b,o}){
    b('ink',0,.06,0,1.14,.12,.69)
    for(let i=-1;i<=1;i++)for(const s of sides)o(['rice','petal','jade'][i+1],i*.32,.217,s*.15,.145,.112,.134)
  },
  charcoal({b,c}){
    b('ink',0,.21,0,1.16,.42,.72)
    for(let i=-2;i<=2;i++)c(i%2?'candle':'wine',i*.19,.47,0,.09,.14,.16,5)
    for(const x of sides)b('mirrored',x*.26,.67,0,.04,.06,.87)
  },
  clock(g){
    if(g.k.hasModel('arch.clockFace.t2'))return g.k.add('clockFace',{y:.81,z:.1,scale:.74,lights:false})
    g.o('rice',0,.81,0,.77,.77,.12)
    g.t('goldLeaf',0,.81,.13,.77,.071)
    for(let j=0;j<12;j++)g.b('ink',.61*sin(j*PI/6),.81+.61*cos(j*PI/6),.13,.054,.14,.041,0,0,-j*PI/6)
    g.path('ink',.036,[-.38,1.11,.21],[0,.81,.21],[.48,1.14,.21])
  },
  balanceWheel(g){
    for(const s of sides) {
      g.t('mirrored',s*.32,.42,0,.32,.034)
      for(let i=0;i<8;i++)g.b('goldLeaf',s*.32+.32*sin(i*PI/4),.42+.32*cos(i*PI/4),0,.06,.145,.08,0,0,-i*PI/4)
    }
    g.b('ink',0,.05,0,1.55,.1,.52)
  },
  clockCase(g){
    g.b('cedar',0,1.04,0,.87,2.08,.55)
    prop(g,'clock',0,1.25,.31,.52)
    g.b('ink',0,.69,.3,.58,.98,.057)
    g.b('goldLeaf',0,.84,.35,.036,.92,.06)
    g.o('mirrored',0,.39,.35,.19,.19,.05)
  },
  hanafuda({b,o}){
    b('wine',0,.061,0,1.74,.12,1.16)
    for(const z of sides)for(let i=-2;i<=2;i++){
      b('rice',i*.28,.14,z*.235,.23,.035,.36)
      b('ink',i*.28,.17,z*.235,.04,.02,.26,0,i*.39)
      o(i%2?'vermilion':'jade',i*.28+.04,.19,z*.235,.062,.016,.068)
    }
  },
  diceCup(g){
    g.c('ink',-.31,.26,0,.21,.25,.52)
    for(const x of [.12,.41]){
      g.b('rice',x,.117,0,.23,.23,.23,0,x)
      g.c('wine',x,.24,0,.039,.039,.012)
    }
  },
  shamisen({b,r}){
    b('cedar',0,.38,0,.62,.76,.24)
    b('rice',0,.38,.14,.53,.68,.069)
    b('ink',0,1.36,0,.12,1.6,.14)
    for(const x of [-.04,0,.04])r('goldLeaf',[x,.21,.19],[x,2.13,.09],.009)
    for(const y of [1.89,2,2.11])b('cedar',0,y,0,.36,.05,.06)
  },
  stageFan(g){
    for(let i=-5;i<=5;i++){
      const a=i*.21
      g.r('reed',[0,0,0],[sin(a),cos(a),0],.017)
      g.b(i%3?'petal':'vermilion',.77*sin(a),.77*cos(a),.021,.19,.46,.035,0,0,-a)
    }
  },
  bladeRack(g){
    for(const x of sides)g.b('ink',x*.56,.52,0,.16,1.04,.37)
    for(let j=0;j<3;j++){
      g.b(j%2?'jade':'mirrored',0,.29+j*.29,.17,1.93,.09,.096,0,0,.035)
      g.b('wine',-.81,.26+j*.29,.17,.42,.12,.12)
    }
  },
  writingSet(g){
    g.b('mulberry',0,.04,0,1.22,.078,.83)
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)g.b('ink',.12*i,.09,j*.17,.072,.016,.021,0,j*.36)
    g.r('reed',[-.44,.14,-.49],[-.44,.14,.53],.031)
    g.b('wine',.43,.11,.31,.12,.071,.13)
  },
  foldingFrame(g){
    for(let j=0;j<7;j++)g.t('reed',0,.1+j*.16,0,.38,.023,half)
    for(const x of sides)g.r('cedar',[.37*x,0,0],[.37*x,1.17,0],.034)
    g.c('ink',0,.05,0,.47,.48,.1)
  },
  stationSign(g){
    g.c('ink',0,1.44,0,.054,.071,2.88)
    g.b('rice',0,1.52,0,.68,1.07,.107)
    for(let i=0;i<5;i++)g.b('ink',0,1.21+i*.141,.061,.5,.033,.015)
    g.o('wine',0,2.63,0,.55,.55,.091)
    g.b('rice',0,2.63,.11,.95,.19,.047)
  },
  lostStop(g){
    g.b('ink',0,1.6,0,.14,3.21,.16)
    g.b('cedar',0,2.44,0,.61,1.83,.13)
    for(let i=0;i<4;i++){
      g.b('mulberry',0,1.87+i*.39,.081,.24,.052,.024,0,0,.28*i)
      g.b('mulberry',.04,1.91+i*.39,.081,.064,.24,.024)
    }
    prop(g,'prohibition',0,1.54,.08)
  },
  rickshaw(g){
    for(const s of sides){
      g.t('ink',s*.82,.76,0,.7,.055,0,half)
      for(let i=0;i<10;i++)g.r('mirrored',[s*.82,.76,0],[s*.82,.76+.69*cos(i*PI/5),.69*sin(i*PI/5)],.019)
      g.r('cedar',[s*.68,.66,-.39],[s*.58,.08,2.46],.057)
      g.r('ink',[s*.66,.9,-.58],[s*.66,2.18,-.59],.05)
    }
    g.b('wine',0,.85,0,1.46,.36,1.2)
    g.b('ink',0,1.36,-.57,1.49,1.13,.21)
    g.b('wine',0,2.22,-.11,1.78,.12,1.47,.17)
    prop(g,'crestLantern',.64,2.12,.46,.54)
  },
  buoy({c,t}){
    c('vermilion',0,.49,0,.22,.57,.98,8)
    c('rice',0,.52,0,.4,.47,.16,8)
    t('ink',0,1.12,0,.16,.049)
  },
  harborRope({c,t,k}){
    if(k.hasModel('street.mooringPost'))return k.addModel('street.mooringPost',{lights:false})
    c('ink',0,.46,0,.26,.33,.92)
    for(let i=0;i<4;i++)t('reed',0,.16+i*.11,0,.3+i*.03,.041,half)
    c('goldLeaf',0,.89,0,.39,.39,.11)
  },
  judgeScales(g){
    g.b('ink',0,.78,0,.13,1.56,.24)
    g.r('goldLeaf',[-.87,1.45,0],[.87,1.45,0],.04)
    for(const s of sides){
      for(const a of sides)g.r('mirrored',[s*.71,1.45,0],[s*.71,.56,a*.31],.019)
      g.c('mirrored',s*.71,.49,0,.35,.17,.14)
    }
  }
}
