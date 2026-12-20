import { buildModel, kit, sides, half } from './materials.js'
import { shoji } from './facades.js'
import { prop } from './props.js'

// 低案、榻榻米边条、门槛均使用真实厚度。主过道 x=0，右梯与后廊遵循 cityInterior。
function tatami(g,x,y,z,cols,rows){
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=x+(i-(cols-1)/2)*1.83, d=z+(j-(rows-1)/2)*.934
    g.b('reed',a,y+.038,d,1.824,.076,.926)
    for(const s of sides)g.b('silk',a,y+.078,d+s*.432,1.824,.012,.053)
    if(g.fine)for(let n=-2;n<=2;n++)g.b('cedar',a-.81,y+.082,d+n*.13,.031,.016,.036)
  }
}
function bedding(g,x,y,z,cloth){
  g.b('rice',x,y+.144,z,1.43,.24,2.37)
  g.b(cloth,x,y+.31,z+.27,1.52,.23,1.84)
  g.b('screen',x,y+.43,z-.54,1.49,.037,.27)
  g.o('rice',x,y+.39,z-.88,.54,.14,.21)
  for(const s of sides)g.b('goldLeaf',x+s*.61,y+.438,z+.41,.036,.026,1.31)
}
function lowTable(g,x,y,z,item){
  g.b('wine',x,y+.43,z,1.94,.146,1.23)
  for(const s of sides) {
    g.b('ink',x+s*.81,y+.21,z,.14,.42,1.14)
    g.b('silk',x,y+.09,z+s*1.12,.88,.18,.81)
  }
  prop(g,item,x,y+.51,z)
}
function outsidePool(g,scale){
  // 后壁换竹篱，借开天井露出汤池与出水口。池边有可绕行的踏板。
  g.b('rain',-4,.024,4.43,7.42,.043,4.83)
  prop(g,'hotSpring',-4.18,.046,4.52,scale)
  prop(g,'bamboo',-7.25,0,5.34,.62)
  prop(g,'stoneLight',-6.67,0,2.65,.72)
  prop(g,'cedarPail',-1.26,.06,4.39,.89)
  for(let j=0;j<16;j++)g.c('jade',-7.51,1.08,2.16+j*.29,.13,.13,2.16,8)
  for(const y of [.47,1.56])g.b('reed',-7.39,y,4.37,.11,.12,4.61)
}
function roomFrame(g,floor,trim){
  const {b,at,c,r,lod,k}=g, western=floor==='port'
  b(western?'rain':floor,0,-.15,0,16,.3,14)
  b(trim,0,2.85,-5,16,.3,4)
  b(western?'port':'rice',0,3,-7,16,6,.26)
  b('ink',0,2.81,-3.04,16,.22,.17)
  b('ink',0,5.96,-6.89,16,.22,.32)
  for(const s of sides) {
    b(trim,s*4.72,.36,6.91,6.52,.72,.18)
    b('ink',s*7.92,.46,0,.16,.92,14)
    b(trim,s*7.92,3,-5,.16,6,4)
    for(let i=0;i<4;i++) b('cedar',s*7.7,1.5,5-i*3.94,.24,3,.24)
    b(trim,s*1.47,1.32,6.86,.19,2.64,.21)
    b('mirrored',s*1.47,.18,6.86,.26,.36,.28)
    for(const y of [0,3]){
      for(const x of [-6,-2,2,6]) if(x*s>0) {
        at(x,y+.44,-6.79,()=>shoji(g,3.64,2.16))
        b(trim,x,y+.34,-6.7,3.94,.18,.45)
      }
      for(const x of [-7.87,-4,0,4,7.87])if(s===1)b(trim,x,y+1.5,-6.79,.16,3,.24)
    }
    if(lod)prop(g,'furin',s*7.68,3,1.08,1.33)
  }
  b('rain',0,.016,6.27,2.81,.036,1.38)
  b('cedar',0,.07,5.66,2.81,.11,.16)
  for(const x of [-7.66,-1.94,4.79,7.71])b(trim,x,1.35,-3.19,.24,2.7,.25)
  for(const y of [3.16,3.89])b(trim,-1.53,y,-3.05,12.77,.13,.13)
  for(let i=0;i<17;i++)b(trim,-7.78+i*.78,3.51,-3.05,.082,.91,.096)
  for(let i=0;i<20;i++){
    const y=.15*(i+1),z=3-.3*(i+.5)
    b(trim,6,y-.08,z,2,.16,.307)
    if(lod)b('reed',6,y+.008,z+.117,2,.019,.053)
  }
  for(const x of [5,7]){
    r('ink',[x,-.064,3],[x,2.91,-3],.107)
    r(trim,[x,.96,3],[x,3.96,-3],.062)
    for(let i=0;i<=5;i++) c(trim,x,.48+.6*i,3-i*1.2,.062,.071,.96,8)
  }
  for(const x of [-7,4.43])prop(g,'crestLantern',x,2.72,-3.01,.68)
  if(western){
    for(let i=0;i<7;i++)for(let j=0;j<5;j++)if((i+j)%2)b('rice',i-3,.011,4-j,.99,.026,.99,0,0,0)
    k.add('chandelier',{x:-2,y:5.96,z:-5})
  } else if(floor==='cedar'){
    tatami(g,-4.16,0,-.17,3,4)
    tatami(g,-3.69,3,-5.1,4,3)
  }
  g.light([-3,2.48,-1.22],0xffb372,1.28,5.3)
  g.light([2,5.2,-5.42],0xffce88,1,5)
}
const points=[[-4,0,1],[0,0,-2],[3,3,-4]]
// 最后一个值是案面高度。0 表示落地物件。标记 z 永远在可操作侧后方一米。
function station(g,index,[,item,height,scale=1]){
  const [x,y,front]=points[index],z=front-1
  g.k.contact(x,y+.08,z,2.36,1.26)
  if(height) {
    g.b('ink',x,y+height/2,z,2.14,height,1.06)
    g.b('wine',x,y+height-.06,z,2.23,.13,1.16)
    for(const s of sides)g.b('goldLeaf',x+s*.92,y+height/2,z+.54,.041,height,.04)
  }
  if(item==='futon'){
    tatami(g,x,3,-5.56,1,3)
    bedding(g,x,3.09,-5.66,'silk')
  }else if(item==='frame'){
    for(const s of sides)g.b('cedar',x+s,4.06,z,.11,2.12,.15)
    g.b('ink',x,5.12,z,2.43,.14,.16)
    for(let j=-1;j<=1;j++)prop(g,'crestLantern',x+j*.62,5.05,z,.72)
  }else if(item==='calendar'){
    prop(g,'writingSet',x,y+height,z)
    g.t('goldLeaf',x,y+1.64,z-.41,.71,.037)
    for(let i=0;i<12;i++)g.o(i%3?'rice':'wine',x+.62*Math.sin(i*Math.PI/6),y+1.64+.62*Math.cos(i*Math.PI/6),z-.39,.083,.083,.046)
  }else if(item==='tap'){
    g.r('jade',[x-1,y+1,z],[x+1,y+1,z],.12)
    g.t('mirrored',x,y+1.28,z+.14,.32,.036)
    g.b('cedar',x,y+1.28,z+.14,.68,.089,.081)
    prop(g,'cedarPail',x+.66,y+height,z+.27,.74)
  }else prop(g,item,x,y+(height||.08),z,scale)
}

const rooms={
  grand_shrine:['cedar','vermilion',
    ['净手钵','handBasin',0],['参拜殿','offeringBox',0],['签文阁','prayerBoard',0],
    g=>{
      prop(g,'sacredRope',0,2.53,-2.89)
      for(const x of [-6,3]){
        prop(g,'bonbori',x,0,3.8)
        prop(g,'incense',x,0,5)
      }
      for(const x of [-6,-2])g.c('vermilion',x,4.5,-5.2,.18,.22,3)
      g.o('goldLeaf',-4,4.63,-6.49,1.18,1.18,.09)
      prop(g,'gohei',-4,0,4.27)
      prop(g,'sacredRope',-4,5.84,-5)
    }],
  priest_manor:['cedar','wine',
    ['访客名帖','writingSet',.57],['历法桌','calendar',.61],['家传仪具','gohei',0],
    g=>{
      lowTable(g,-4,0,4.36,'teaService')
      tatami(g,2.56,0,2.58,2,4)
      bedding(g,2.49,.08,2.56,'silk')
      prop(g,'mothScreen',-6,3,-5.68)
      prop(g,'prayerBoard',-3,3,-5.86)
    }],
  exorcist_dojo:['port','ink',
    ['报名册','writingSet',.74],['试刀台','bladeRack',.48],['除厄考席','writingSet',.54],
    g=>{
      g.b('tramGreen',-4.3,1.55,-6.72,4.63,1.88,.154)
      for(let i=0;i<5;i++)g.b('rice',-4.27,1.06+i*.24,-6.63,2.87+i*.18,.034,.02)
      for(const x of [-5.58,-2.85,2.51])for(const z of [2.71,4.8]){
        g.b('cedar',x,.41,z,1.69,.82,.84)
        prop(g,'writingSet',x,.83,z,.68)
        g.k.add('chair',{x,z:z+.81,yaw:Math.PI})
      }
      tatami(g,-3,3,-5.11,4,4)
      prop(g,'bladeRack',-4,3.12,-6,1.54)
      prop(g,'gohei',1.02,3,-5.61)
      prop(g,'sacredRope',-3,5.71,-5.94)
    }],
  ryokan_moon:['cedar','wine',
    ['前台','writingSet',.86],['露天汤口','handBasin',0],['月见榻','futon',0],
    g=>{
      outsidePool(g,1.02)
      for(const x of [-5,-2.81])bedding(g,x,3.09,-5.1,'petal')
      lowTable(g,2.76,0,3.54,'sweets')
      prop(g,'combStand',-6.25,.1,-.92)
      prop(g,'silkRolls',-3,3.18,-6.31)
      prop(g,'noren',0,2.68,-2.74,.73)
    }],
  ryokan_cedar:['cedar','cedar',
    ['木牌柜','prayerBoard',0],['杉汤阀','tap',.71],['草席铺','futon',0],
    g=>{
      prop(g,'hinokiTub',-4,0,4.11,1.64)
      prop(g,'bathStool',-1.71,0,5.34)
      for(const x of [-6,-4,-2])bedding(g,x,3.08,-5.11,'silk')
      prop(g,'bamboo',-7,0,4,.68)
      for(let i=0;i<3;i++)prop(g,'cedarPail',2.22+i*.87,0,4.12)
      prop(g,'noren',0,2.68,-2.74,.73)
    }],
  soba_shop:['ink','cedar',
    ['荞麦案','noodleRack',0],['兑餐台','soba',.91],['窗边席','sake',.55],
    g=>{
      g.b('cedar',-6.53,.5,.69,1.3,1,6.3)
      for(const z of [-1.42,0,1.42,2.88])prop(g,'soba',-6.53,1,z)
      for(const x of [-3.47,2.81])lowTable(g,x,0,4,'soba')
      prop(g,'charcoal',-3,0,-5)
      prop(g,'noren',0,2.66,-2.85,.8)
      prop(g,'strawBundle',-6,3,-5)
    }],
  western_clockshop:['port','tramGreen',
    ['洋钟柜','clockCase',0],['维修桌','clock',.82],['齿轮匣','balanceWheel',.63],
    g=>{
      for(const x of [-6,-4,-2,1])prop(g,'clockCase',x,3,-6,.86)
      for(const x of [-6,-3,2.74]){
        g.b('cedar',x,.53,4,1.8,1.06,.83)
        prop(g,'balanceWheel',x,1.07,4)
        g.b('ripple',x,1.57,4,1.88,.99,.92)
      }
      prop(g,'clock',-4,0,-6.53,1.42)
    }],
  lantern_atelier:['cedar','ink',
    ['竹骨架','foldingFrame',.45],['糊纸案','silkRolls',.77],['家纹灯架','frame',0],
    g=>{
      g.r('reed',[-7.6,3,1.26],[-1.96,2.64,-3],.067)
      for(let i=0;i<5;i++)prop(g,'crestLantern',-7.6+i*1.41,3-i*.09,1.26-i*1.065,.72)
      lowTable(g,2.72,0,4,'writingSet')
      for(const x of [-6,-4,-2])prop(g,'foldingFrame',x,0,4,1.25)
      prop(g,'kasa',-5,3,-5)
    }],
  hanafuda_den:['cedar','wine',
    ['取筹柜','diceCup',.61],['花札席','hanafuda',.56],['记分台','writingSet',.61],
    g=>{
      for(const x of [-4.3,2.58]){
        tatami(g,x,0,4,2,4)
        lowTable(g,x,.08,4,'hanafuda')
      }
      lowTable(g,-4,3.09,-5.1,'diceCup')
      prop(g,'stageFan',-4,3.52,-6.53,1.78)
      prop(g,'bonbori',-6,0,.36)
    }],
  akamaku_theater:['ink','wine',
    ['票根箱','offeringBox',0],['赤幕舞台','shamisen',.19],['帘后包间','combStand',.61],
    g=>{
      g.b('wine',-4,3.13,-5.03,6.79,.26,3.77)
      for(const x of [-1.15,1.15])g.b('wine',x,1.32,-3.29,.49,2.64,.36)
      for(const x of [2,4])g.b('wine',x,4.38,-5.67,.22,2.77,1.69)
      for(let i=-5;i<=5;i++)g.b(i%2?'wine':'vermilion',-4+i*.57,4.67,-6.49,.61,2.58,.21,0,i*.066)
      prop(g,'stageFan',-4,3.55,-6.16,2.17)
      for(const x of [-6.67,-1.31])prop(g,'bonbori',x,3.27,-5)
      for(const x of [-5,-2.51,2.51])for(const z of [2.61,4.46]){
        g.b('cedar',x,.21,z,1.96,.42,.84)
        g.b('wine',x,.47,z,1.94,.11,.83)
      }
    }],
  curio_blackmarket:['ink','cedar',
    ['器物箱','incense',.61],['秤面判官祭案','judgeScales',.66],['旧镜柜','oldMirror',.61],
    (g,ctx)=>{
      for(const x of [-6,-3,2.61])g.k.add('cabinet',{x,z:-6.12})
      for(const x of [-5,-2.51,2.51])prop(g,'strawBundle',x,0,4)
      prop(g,'mothScreen',-4,3,-6)
      prop(g,'bladeRack',-1,3,-6)
      if(ctx.tags?.includes('smiling_mirror')) {
        g.o('rice',3.16,4.79,-4.68,.19,.23,.03)
        g.path('wine',.015,[3,4.82,-4.63],[3.16,4.69,-4.63],[3.32,4.82,-4.63])
      }
    }],
  yokocho_izakaya:['cedar','ink',
    ['接单板','prayerBoard',0],['酒樽','sake',.87],['夜行众席','charcoal',.59],
    g=>{
      g.b('ink',-5.82,.54,4.2,1.46,1.08,4.48)
      for(const z of [2.54,3.71,4.87,5.86]){
        prop(g,'sake',-5.82,1.09,z)
        prop(g,'bathStool',-4.33,0,z)
      }
      lowTable(g,2.84,0,3.32,'charcoal')
      lowTable(g,-3.69,3.09,-5.13,'soba')
      prop(g,'prohibition',-6,2.47,-6.49)
    }],
  // 地契槽先排门两侧 z=6，操作面 z=5。固定卧具与浴池在侧厅。
  'p.longhouse_room':['cedar','ink',
    ['补衣','silkRolls',.39],['用餐','soba',.39],['整装','combStand',.51],
    g=>{
      bedding(g,-5,0,-4.34,'silk')
      prop(g,'charcoal',2.48,0,1.46)
      prop(g,'strawBundle',-6.5,0,1.43)
      prop(g,'cedarPail',-6,3,-5)
    }],
  'p.machiya':['cedar','cedar',
    ['待客','teaService',.47],['备餐','charcoal',.64],['誊家书','writingSet',.49],
    g=>{
      bedding(g,-4,0,-4.4,'petal')
      prop(g,'hinokiTub',2.72,0,1.24)
      prop(g,'bamboo',-7.09,0,1.72,.58)
      prop(g,'combStand',-6,0,-4)
      prop(g,'noren',0,2.64,-2.87,.73)
    }],
  'p.concession_villa':['port','tramGreen',
    ['保养座钟','clockCase',0],['会客','teaService',.72],['收藏鉴定','oldMirror',.57],
    g=>{
      g.k.add('bed',{x:-5.21,z:-4.86,tier:3})
      g.k.add('piano',{x:2.67,z:1.03})
      g.k.add('bookcase',{x:2.61,z:-6,tier:3})
      prop(g,'bonbori',-6,0,2.11)
      prop(g,'stageFan',-4,4.49,-6.56)
    }],
  'p.onsen_annex':['cedar','wine',
    ['梳洗','combStand',.59],['焚香','incense',.61],['茶席','teaService',.57],
    g=>{
      bedding(g,-5.4,0,-4.61,'petal')
      prop(g,'hotSpring',2.72,.03,1.42,.86)
      prop(g,'bamboo',-7,0,1.76,.68)
      prop(g,'cedarPail',1.31,0,-.63)
      prop(g,'stoneLight',4.37,0,-1,.77)
      prop(g,'sacredRope',-4,5.89,-6.6)
    }]
}
export const zones={},models={}
for(const [name,[floor,trim,...plan]] of Object.entries(rooms)){
  const key=name+'.i.main'
  zones['mdl.yoimi.'+key]=points.map((position,i)=>({position,front:position,at:[position[0],position[1],position[2]-1],label:plan[i][0]}))
  models[key]=(g,ctx)=>{
    roomFrame(g,floor,trim)
    points.forEach((_,i)=>station(g,i,plan[i]))
    plan[3](g,ctx)
    if(name.startsWith('p.'))decorate(g,ctx)
  }
}
// S4 投影中，跨门或跨层的槽要分开落件。连在一起的槽共用一件、朝向实际操作面。
const [wood,metal,trim,cloth,pillow,wall,enamel,fire,water,glass]=["cedar","ink","goldLeaf","silk","screen","rice","wine","candle","bath","ripple"]
function onDesk(g,item,scale){
  g.b(wood,0,.38,0,.83,.76,.69)
  g.b(trim,0,.786,0,.93,.082,.81)
  prop(g,item,0,.83,0,scale)
}
const furnishings={
  altar:g=>onDesk(g,'gohei',.73),
  workshop:g=>onDesk(g,'bladeRack',.46),
  alchemy:g=>{onDesk(g,'incense',.82);prop(g,'sake',-.2,.83,.16,.41)},
  clockwork:g=>onDesk(g,'balanceWheel',.57),
  tailor:g=>{onDesk(g,'silkRolls',.62);g.t('mirrored',0,1.21,-.19,.29,.037)},
  storage:g=>{g.b('cedar',0,.77,0,.89,1.54,.81);for(let i=0;i<4;i++)g.b('wine',0,.24+.33*i,.42,.31,.076,.08)},
  hearth:g=>{onDesk(g,'charcoal',.75);g.c('mirrored',0,1.68,-.27,.12,.19,1.31)},
  kitchen:g=>{onDesk(g,'soba',.87);prop(g,'noren',0,2.11,-.31,.33)},
  cellar:g=>{for(const y of [0,.69]){g.b('cedar',0,y+.06,0,.91,.11,.81);prop(g,'sake',0,y+.13,0,.76)}},
  lamp:g=>prop(g,'bonbori',0,0,0,.84),
  chime:g=>{g.b('ink',0,1,-.31,.12,2,.13);g.b('cedar',0,2,0,.14,.14,.76);prop(g,'furin',0,2,.21,1.27)},
  vault:g=>{g.b('ink',0,.63,0,.93,1.26,.84);prop(g,'balanceWheel',0,.32,.47,.57)},
  darkroom(g){
    g.b(metal,0,1.18,0,.94,2.36,.83)
    for(const s of sides)g.b(cloth,s*.24,1.11,.43,.44,2.22,.073,0,s*.21)
    g.b(trim,0,2.24,.44,.98,.077,.1)
  },
  lock(g){
    g.b(wood,0,.68,0,.89,1.36,.46)
    g.t(trim,0,.87,.32,.24,.06)
    g.b(metal,0,.56,.32,.68,.43,.21)
    g.o(trim,0,.59,.44,.061,.071,.021)
  },
  bath(g){
    g.c(trim,0,.36,0,.46,.39,.72)
    g.c(water,0,.73,0,.42,.42,.034)
    g.t(enamel,0,.74,0,.46,.049,half)
    g.r(metal,[-.26,.47,-.34],[-.26,1.06,-.34],.034)
    g.r(trim,[-.26,1.06,-.34],[-.26,1.06,0],.034)
  },
  study(g){
    g.b(wood,0,.42,0,.9,.84,.8)
    for(const y of [.91,1.43,1.95])g.b(wood,0,y,-.21,.95,.081,.37)
    for(let i=-3;i<=3;i++)g.b(i%2?cloth:pillow,i*.117,1.15,-.22,.09,.47,.25)
    g.b(pillow,0,.88,.19,.58,.07,.31)
  },
  guest(g){
    furnishings.bed(g)
    for(const s of sides)g.b(wood,s*.42,1,-.38,.084,2,.084)
    g.b(cloth,0,1.94,-.34,.94,.33,.12)
  },
  greenhouse(g){
    g.b(wood,0,.28,0,.92,.56,.86)
    for(const s of sides){
      g.b(metal,s*.44,.96,0,.047,1,.82)
      g.b(glass,s*.23,1.61,0,.58,.086,.84,0,0,-s*.72)
      g.b(glass,0,.98,.42*s,.9,.89,.036)
      g.o('leaf',s*.17,.91,0,.18,.33,.2)
    }
  },
  seal(g){
    g.b(wall,0,1.14,0,.91,2.28,.31)
    for(const x of [-.39,0,.39])g.b(wood,x,1.14,.18,.066,2.31,.12)
    g.b(trim,0,.67,.24,.96,.1,.069)
  },
  bed(g){
    g.b(wood,0,.26,0,.96,.52,.9)
    g.b(pillow,0,.56,0,.94,.17,.89)
    g.b(cloth,.092,.69,0,.77,.14,.93)
    g.o(pillow,-.33,.73,0,.126,.14,.32)
  },
  phonograph(g){
    g.b(wood,0,.53,0,.86,1.06,.79)
    g.c(metal,0,1.09,0,.33,.33,.056)
    g.r(trim,[-.29,1.06,-.31],[-.19,1.54,0],.055)
    g.c(trim,0,1.66,0,.42,.09,.52,12)
    g.c(metal,0,1.93,0,.32,.32,.019)
    g.o(fire,0,1.95,0,.066,.027,.066)
  }
}
function decorate(g,ctx){
  for(const {mod,slots} of ctx.furniture??[]){
    const name=mod.replace(/^mod\./,'')
    const shape=Object.hasOwn(furnishings,name)?furnishings[name]:furnishings.storage
    const spans=[]
    for(const {at,front} of slots??[]){
      const prior=spans.at(-1)
      if(prior&&prior.y===at.y&&prior.z===at.z&&prior.x+prior.width===at.x)prior.width++
      else spans.push({...at,width:1,front})
    }
    for(const {x,y,z,width,front} of spans){
      const yaw=Math.atan2(front.x-x,front.z-z),center=x+(width-1)/2
      g.at(center,y,z,()=>shape(g),yaw,[width,1,1])
      if(name==='lamp'||name==='hearth')g.light([center,y+1.58,z],0xffbc6c,.89,3.5)
    }
  }
}

const accents={
  tram_line:['stationSign',-2.66,0,-1.02,.95], town_council:['writingSet',0,.91,-1.14],
  public_sento:['hinokiTub',3.51,0,-.47,.74,half], tea_house:['teaService',0,1.13,-1.78,.95],
  bamboo_smith:['bladeRack',1.91,.97,-1.2], umbrella_shop:['kasa',2.43,0,1.06,.96],
  moth_hermitage:['mothScreen',0,1.44,-2.27], ocean_office:['buoy',2.48,0,-1.63,1.34],
  slope_evening_press:['silkRolls',-1.38,1.63,-1.19], post_office:['clockCase',1.67,1.12,-1.23,.76],
  harbor_fishcake:['soba',0,1.12,-1.74,1.05], pier_customs_shed:['harborRope',2.2,0,-1.4,.95],
  seaside_tea_booth:['teaService',.2,1.12,-1.75,.95], tram_ticket_house:['clock',0,1.5,-2.2,1.1],
  brick_bakery_yoimi:['sweets',0,1.05,-1.1,1.15], sake_barrel_shop:['sake',0,1.05,-1.1,1.1],
  oilpaper_umbrella:['borrowedUmbrella',2.1,0,-1.1,.95], rain_matcha_house:['sweets',-.3,1.12,-1.75,1.05],
  kimono_draper:['silkRolls',0,1.08,-1.1,1.15], antique_appraiser:['judgeScales',0,1.05,-1.1,.95],
  incense_booth:['incense',0,1.05,-1.1,1.1], talisman_stationer:['writingSet',0,1.04,-1.1,1.05],
  slope_bath_stall:['cedarPail',2.2,0,-1.2,1.25], torii_amulet_stall:['gohei',0,1.25,-2.1,.92],
  step_sweet_tea:['teaService',-.2,1.12,-1.75,1.0], lantern_chandler_yoimi:['foldingFrame',0,1.02,-1.1,.95],
  shrine_treasury:['prayerBoard',0,1.15,-2.2,.82], ridge_lantern_post:['stoneLight',2.1,0,-1.4,.85],
  bamboo_watch_hut:['bladeRack',1.9,0,-1.2,1.05]
}
export function fitShell(k,key,ctx){
  const g=kit(k,ctx)
  prop(g,...(accents[key]??['teaService',0,1.12,-1.75,.95]))
  for(const s of sides) {
    prop(g,'furin',s*1.68,3,2.26)
    prop(g,'crestLantern',s*2.8,3.27,.54,.74)
  }
  prop(g,'noren',0,3.15,2.37,.73)
}
export function build(k,ctx){return buildModel(models,k,ctx)}
