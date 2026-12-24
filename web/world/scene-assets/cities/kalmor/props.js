import {MeshBasicMaterial} from '../../../three.module.js'
import {emitLight,around,sides,tau,motion} from './materials.js'

// 顺着两端实际落点铺盖沟。格栅和轮缘只高出数厘米，过路面不立柱。
export function culvert(k,y,[x,z],[u,v],width,rails=false){
  const len=Math.hypot(u-x,v-z),n=Math.ceil(len/(rails?.64:.22))
  k.at((x+u)/2,y,(z+v)/2,()=>{
    k.box(rails?'scree':'flue',0,.008,0,len,.022,width+.13)
    for(let j=0;j<n;j++){
      const dx=len*((j+.5)/n-.5)
      k.box(rails?'resin':'cast',dx,.022,0,rails?.21:.084,.023,width+.06)
    }
    for(const s of sides){
      k.box(rails?'cast':'axle',0,.034,s*width/2,len,.032,rails?.117:.058)
      if(rails)k.box('axle',0,.052,s*width/2,len,.014,.062)
    }
  },Math.atan2(z-v,u-x))
}

// 七厂炉前班与回水班的背景剪影。按行合并同色像素，共用场景批次和让视。
export function stokers(k,ctx,x,z,returnLine=false){
  if(!ctx.motion||!k.lod)return
  const cap=returnLine?['    ######','   #abbbaa#','  #bbeeaabb#','  #aaaaabc#']:
    ['     #####','   ##oommo#','  #oooggggo#','  #omogwwgo#']
  const work=returnLine?['   #aabbb#','  #bbabggb##','  #baobbbbba#','  #baaog##ffs#','  #obbbo# ###']:
    ['   #ooogg#','  #aabbogb#','  #abboggb# #','  #abbaaosff#','  #boobb####']
  const rows=[...cap,'  #ggggggggg#',' #cccccssss#',' #ccb#ee#ee#',' #ccsgwwgww#',
    '  #cfsffsssf#','   #cssoooo#','   ##ccccc#',...work,'  #ogggggg#','  #accogoa#',
    ' #abcccobba#',' #aabbbaabb#','  #cc##ccc#','  #oo# #oo#','  #cc# #cc##',' #ccco##ccco#',' ##### ######']
  const colors={'#':0x201525,a:returnLine?0x4eafa8:0xba5241,b:returnLine?0x395366:0x612f42,
    e:0x62a9be,c:0x372136,s:0xb76245,f:0xffcf88,o:0x985238,m:0xe16a37,g:0xf6b749,w:0xfff1c1}
  ctx.motion({id:ctx.id+'/stoker/'+x,pivot:[x,0,z],draw(raw){
    raw.contact(0,0,0,.69,.36)
    const u=(returnLine?.92:.97)/rows.length
    rows.forEach((row,j)=>{
      for(const run of row.matchAll(/(\S)\1*/g)){
        const n=run[0].length
        raw.box('plaster',(run.index+n/2-7)*u*(returnLine?-1:1),(rows.length-j-.5)*u,0,
          n*u,u,.008,0,0,0,colors[run[1]])
      }
    })
  },update(group){
    if(group.userData.cutKind)return
    group.userData.cutKind='fixture'
    group.traverse(o=>{
      if(!o.isMesh||o.userData.contact)return
      o.userData.noPick=true
      o.castShadow=o.receiveShadow=false
      // 炉门的点光源紧贴铲煤手，保留像素固有色，避免脸和外套被染为同一橙色。
      const cloth=new MeshBasicMaterial({color:ctx.timeOfDay==='night'?0x806f76:0x9d8e7e,vertexColors:!o.isInstancedMesh})
      o.material=cloth
      o.geometry.addEventListener('dispose',()=>cloth.dispose())
      o.onBeforeRender=(_r,_s,camera)=>{
        const m=camera.matrixWorld.elements
        group.rotation.y=Math.atan2(m[8],m[10])
        group.updateMatrixWorld(true)
      }
    })
  }})
}

export function put(k,name,x,y,z,scale=1,yaw=0) {
  k.at(x,y,z,props[name],yaw,scale)
}

// 端视齿轮。大圈与轴套传力分开，齿中心相位也用于静帧。
export function gear(k,x,y,z,r,n=16,phase=0,mat='cog') {
  k.ring(mat,x,y,z,r*.86,r*.114)
  k.ring('axle',x,y,z,r*.27,r*.069)
  k.rod('cast',[x,y,z-r*.21],[x,y,z+r*.21],r*.18)
  around(n,(_,__,a,i)=>{
    const t=a+phase,u=Math.sin(t),v=Math.cos(t)
    if(k.lod)k.box(mat,x+u*r*.986,y+v*r*.986,z,r*2.82/n,r*.21,r*.21,0,0,-t)
    if(i%Math.ceil(n/6)===0)k.rod(mat,[x+u*r*.23,y+v*r*.23,z],[x+u*r*.86,y+v*r*.86,z],r*.073)
  })
}

export function flume(k,a,b,r=.17) {
  k.rod('cast',a,b,r)
  for(let i=0;i<4;i++) {
    const q=t=>a.map((v,j)=>v+(b[j]-v)*t)
    k.rod(i%3?'axle':'cog',q(i*.314),q(i*.314+.057),r*1.19)
  }
}
// 热源的闪烁由灯光管线统一生成。火焰几何只用于开放坩埚。
export function heat(ctx,id,x,y,z,pool=3.3,intensity=1.3) {
  emitLight(ctx,{id,kind:'fire',position:[x,y,z],color:0xff7025,intensity,
    distance:pool*2.15,pool,drop:y})
}
export function fire(k,ctx,id,x,y,z,r=1){
  k.cylinder('hotCrust',x,y,z,r,r*.9,.14*r,10)
  k.cylinder('magma',x,y+.08*r,z,r*.82,r*.86,.045*r,10)
  motion(k,ctx,id,[x,y,z],s=>{
    around(k.lod===2?9:4,(u,v,a,i)=>{
      const h=r*(.74+.38*Math.cos(3*a))
      s.cylinder(i%2?'magma':'amber',u*r*.53,h*.5,v*r*.53,.022,r*.25,h,5)
    })
  },t=>({scale:[1,.87+.21*Math.sin(8*t+x)+.095*Math.cos(17*t),1],yaw:.15*t}))
  heat(ctx,id,x,y+r,z,2.25+r*1.4,.7+r*.6)
}

// 嵌入炉壁的铸铁闸门。两侧砌石承托弧顶，金白色内芯从炉栅后透出。
export function throat(k,ctx,id,x,y,z,scale=1) {
  k.at(x,y,z,()=>{
    k.box('flue',0,1,-.15,2.6,2.05,.33)
    k.box('hotCrust',0,.94,.03,2.09,1.85,.12)
    k.box('oxide',0,.98,.109,1.78,1.49,.056)
    for(let i=-3;i<3;i++){
      const h=1.16-.23*Math.abs(i+.5)+.09*Math.sin(i*4)
      k.box('hotMetal',i*.26+.13,.39+h/2,.146,.21,h,.032)
    }
    k.box('magma',0,.54,.164,.81,.13,.018)
    k.add('arch',{z:.21,w:2.83,h:2.28,d:.49,mat:'basalt',remap:{granite:'iron'}})
    for(let i=-3;i<=3;i++){
      const h=1.74-i*i*.044
      k.box('cast',i*.26,.22+h/2,.245,.094,h,.16)
    }
    k.box('cast',0,.33,.35,2.19,.18,.12)
    k.box('seam',0,.17,.34,2.51,.26,.98)
    k.box('hotCrust',0,.315,.48,1.88,.064,.56)
    for(const s of sides){
      k.rod('cog',[s*.92,.33,.37],[s*.92,.33,.455],.075)
      k.ring('axle',s*1.14,.97,.54,.135,.035)
    }
  },0,scale)
  heat(ctx,id,x,y+scale,z+scale*.91,3+scale,1.52)
}

export function chain(k,x,top,z,length) {
  const count=Math.ceil(length/.16)
  k.rod('cast',[x,top,z],[x,top-length,z],.024)
  if(k.lod===2)for(let i=0;i<count;i++)
    k.ring(i%4?'cast':'seam',x,top-(i+.5)*length/count,z,.086,.021,0,i%2*tau/4)
}

function base(k,w,h,d,mat='cast'){
  k.box(mat,0,h/2,0,w,h,d)
  for(const s of sides)k.box('axle',s*w*.41,h/2,0,.077,h+.03,d+.05)
  k.box('cog',0,h-.04,0,w+.06,.09,d+.06)
}
function posts(k,w,h) {
  for(const s of sides)k.box('cast',s*w*.5,h*.5,0,.12,h,.28)
  k.box('axle',0,h,0,w+.14,.13,.35)
}
function retort(k,r,mat){
  k.cylinder(mat,0,r*.67,0,r,r*.76,r*1.35,10)
  k.ring('cast',0,r*1.35,0,r,.055,tau/4)
}
export function tankard(k,x,y,z,yaw=0) {
  k.at(x,y,z,()=>{
    k.cylinder('clinker',0,.16,0,.127,.145,.32,10)
    k.cylinder('resin',0,.322,0,.112,.112,.01,10)
    k.ring('axle',0,.317,0,.123,.016,tau/4)
    k.ring('cog',.15,.17,0,.081,.022)
  },yaw)
}

export function flagon(k,x,y,z,mat='patina') {
  k.cylinder(mat,x,y+.142,z,.17,.137,.284,10)
  k.cylinder(mat,x,y+.336,z,.063,.17,.104,10)
  k.cylinder('axle',x,y+.445,z,.078,.06,.12,10)
  k.ring('axle',x-.157,y+.27,z,.093,.022)
  k.cylinder('resin',x,y+.523,z,.053,.05,.05,8)
}

export const props={
  blowPipe(k){
    k.rod('cast',[-.99,.54,0],[.69,.19,0],.041)
    k.rod('magma',[.64,.2,0],[.91,.153,0],.159)
    k.rod('resin',[-.89,.52,0],[-.53,.44,0],.086)
  },
  annealer(k){
    base(k,1.83,1.23,1.02,'kiln')
    k.box('magma',0,.63,.525,1.3,.55,.037)
    for(let i=-3;i<=3;i++)k.box('cast',i*.18,.63,.571,.038,.62,.064)
    for(const s of sides)k.box('clinker',s*.55,1.46,0,.46,.44,.66)
  },
  gaugePins(k){
    base(k,1.45,.19,.63)
    for(let i=-3;i<=3;i++){
      k.cylinder('cog',i*.18,.51,0,.04,.04,.64)
      k.ring('opal',i*.18,.84,0,.081,.022)
    }
  },
  ampoules(k){
    posts(k,1.59,1.56)
    k.box('resin',0,.1,0,1.65,.16,.48)
    for(let i=-4;i<=4;i++) {
      k.cylinder('opal',i*.16,.81,0,.055,.073,1.32)
      k.cylinder(i%2?'cog':'axle',i*.16,1.44,0,.078,.078,.124)
    }
    k.box('axle',0,.77,.13,1.52,.051,.061)
  },
  bellJar(k){
    k.cylinder('resin',0,.084,0,.39,.39,.16)
    k.cylinder('opal',0,.46,0,.31,.32,.67)
    k.vault('glass',0,.79,0,.31,.34)
    k.cylinder('cog',0,1.17,0,.08,.05,.14)
    gear(k,0,.44,0,.24,9)
  },
  glassSand(k){
    retort(k,.47,'clinker')
    k.cylinder('bone',0,.72,0,.06,.43,.21)
    k.rod('patina',[0,.72,0],[.39,1.14,0],.042)
    k.ball('cog',.39,1.14,0,.13,.08,.13)
  },
  sealPress(k){
    base(k,1.5,.29,.79)
    posts(k,1.21,1.5)
    k.cylinder('cog',0,1.09,0,.092,.092,1.29)
    k.cylinder('cast',0,.61,0,.23,.32,.28,8)
    gear(k,0,1.41,.19,.41)
    k.rod('axle',[0,1.4,.2],[.79,1.71,.22],.053)
  },
  ingots(k){
    for(let i=0;i<3;i++)for(let j=0;j<3-i;j++)k.box(i===2?'cog':'cast',(j+i*.5-1)*.4,.12+i*.24,0,.36,.23,.73)
  },
  caliper(k){
    k.box('axle',0,.1,0,1.38,.081,.13)
    for(const s of sides) {
      k.box('cast',s*.46,.1,.17,.12,.12,.49)
      k.box('cog',s*.41,.1,.39,.23,.1,.085)
    }
    for(let i=-5;i<=5;i++)k.box('bone',i*.1,.145,0,.014,.018,.06)
  },
  flywheel(k){
    gear(k,0,.67,0,.62,18)
    k.rod('axle',[0,.67,-.4],[0,.67,.35],.11)
    for(const s of sides)k.rod('cast',[0,.62,-.33],[.32*s,.03,-.33],.063)
  },
  escapement(k){
    base(k,1.38,1.45,.49,'resin')
    gear(k,-.21,.91,.29,.41,15)
    gear(k,.37,.55,.29,.255,10,.19,'cast')
    k.rod('patina',[0,1.26,.41],[.25,.32,.41],.035)
    k.ball('cog',.25,.32,.43,.15,.15,.06)
  },
  mainspring(k){
    let prev=[0,.5,0]
    for(let i=1;i<=45;i++){
      const a=i*.49,r=i*.01,next=[r*Math.sin(a),.5+r*Math.cos(a),0]
      k.rod('cog',prev,next,.028)
      prev=next
    }
    k.box('cast',0,.056,0,1,.11,.33)
  },
  hingeHand(k){
    k.box('axle',0,.62,0,.46,.48,.16)
    k.cylinder('patina',0,.2,0,.17,.26,.39,8)
    gear(k,0,.63,.107,.18,9)
    for(let j=-2;j<=2;j++){
      const x=j*.102,h=1.27-.071*Math.abs(j)
      k.rod('cog',[x,.81,0],[x*1.24,h,.04],.044)
      k.ball('cast',x*1.24,h,.04,.052,.052,.052)
      k.rod('cog',[x*1.24,h,.04],[x*1.29,h+.16,.14],.034)
    }
  },
  kneeJoint(k){
    k.box('resin',0,.1,.15,.37,.19,.69)
    k.rod('cast',[0,.17,0],[.1,.78,0],.097)
    gear(k,.1,.78,0,.23,10)
    for(const s of sides)k.rod('cog',[.1,.78,0],[s*.19,1.54,0],.074)
    k.cylinder('patina',0,1.5,0,.27,.22,.28)
  },
  surgeonKit(k){
    base(k,1.41,.15,.64,'patina')
    for(let i=-3;i<=3;i++){
      k.rod('cast',[i*.18,.2,-.24],[i*.18,.2,.14],.043)
      k.ring('cog',i*.18,.21,.19,.061,.019,tau/4)
    }
  },
  aetherValve(k){
    retort(k,.43,'opal')
    k.cylinder('amber',0,.36,0,.13,.07,.48)
    flume(k,[-.64,.5,0],[.62,.5,0],.074)
    gear(k,0,.48,.41,.28,12)
  },
  revolver(k){
    k.box('resin',-.32,.21,0,.165,.41,.19,0,0,-.32)
    k.rod('cast',[-.31,.44,0],[.53,.44,0],.086)
    k.rod('axle',[-.24,.39,0],[.03,.39,0],.16)
    k.ring('cog',-.12,.24,0,.094,.021)
    k.box('cog',.43,.54,0,.065,.067,.062)
  },
  twinBarrel(k){
    k.box('resin',-.62,.18,0,.65,.26,.2,0,0,.23)
    k.box('axle',-.21,.29,0,.31,.19,.23)
    for(const s of sides) k.rod('cast',[-.23,.32,s*.08],[1,.32,s*.08],.069)
    k.ring('cog',-.26,.16,0,.097,.021)
    k.box('resin',.24,.21,0,.41,.12,.24)
  },
  gunRack(k){
    posts(k,2.13,1.88)
    for(let i=0;i<3;i++) {
      k.box('resin',0,.19+i*.55,0,2.13,.12,.46)
      put(k,i===1?'revolver':'twinBarrel',0,.23+i*.55,0,.86)
    }
  },
  shotTray(k){
    base(k,1.29,.16,.69,'resin')
    for(let i=-3;i<=3;i++)for(const s of sides){
      k.cylinder('cog',i*.16,.29,s*.16,.063,.069,.25,8)
      k.ball('cast',i*.16,.43,s*.16,.062,.091,.062)
    }
  },
  target(k){
    posts(k,1.46,2.19)
    for(let i=5;i>0;i--) k.rod(i%2?'bone':'wine',[0,1.28,.16],[0,1.28,.34-.025*i],i*.139)
    k.ball('flue',.15,1.37,.32,.044,.044,.047)
    k.ball('flue',-.27,1.19,.29,.041,.041,.041)
  },
  gong(k){
    posts(k,1.47,1.76)
    k.rod('cog',[0,.92,0],[0,.92,.11],.62)
    k.ball('axle',0,.92,.12,.32,.32,.14)
    for(const s of sides)k.rod('cast',[s*.29,1.37,0],[s*.48,1.77,0],.027)
  },
  piston(k){
    k.cylinder('cast',0,.47,0,.36,.43,.94)
    k.cylinder('cog',0,1.18,0,.16,.16,.57)
    k.box('axle',0,1.54,0,1,.27,.61)
    flume(k,[.38,.12,0],[.38,1.16,0],.083)
  },
  anvil(k){
    base(k,.73,.51,.52,'resin')
    k.box('cast',0,.73,0,.52,.48,.45)
    k.box('cast',0,.98,0,1.18,.24,.62)
    k.box('axle',0,.53,0,.76,.097,.59)
    for(let i=0;i<5;i++)k.box('cast',.63+i*.077,.98+i*.01,0,.095,.2-i*.034,.53-i*.093)
    for(const s of sides)k.box('cast',s*.32,.83,0,.17,.31,.44,0,0,-s*.58)
    for(const z of [-.21,.21])k.rod('cast',[-.32,.55,z],[-.32,.64,z],.055)
    // 砧上坯料的两头结皮，中段仍红热。
    k.box('oxide',.16,1.143,0,.72,.086,.18)
    for(const s of sides)k.box('hotCrust',.16+s*.31,1.144,0,.112,.089,.19)
    k.box('hotMetal',.18,1.182,0,.29,.026,.102)
    k.box('hotMetal',.16,1.153,.09,.19,.036,.009)
    for(const s of sides) {
      k.rod('cast',[-.17,1.14,s*.111],[-.41,1.14,-s*.018],.025)
      k.rod('axle',[-.41,1.14,-s*.018],[-.81,1.14,-s*.12],.028)
    }
    k.cylinder('cog',-.38,1.14,0,.042,.042,.082,8)
  },
  tongs(k){
    for(const s of sides){
      k.rod('cast',[-s*.19,0,0],[s*.12,.88,0],.036)
      k.rod('axle',[s*.12,.88,0],[s*.04,1.03,0],.055)
    }
    k.ball('cog',0,.56,0,.076,.076,.07)
  },
  freightCart(k){
    base(k,1.81,.88,.95,'flue')
    for(const s of sides)for(const d of sides)k.rod('cast',[s*.65,.096,d*.41],[s*.65,.096,d*.59],.23)
    around(7,(x,z,a,i)=>k.cylinder(i%2?'slag':'hotCrust',x*.59,1,z*.24,.053,.25,.54+.22*z,5))
  },
  railSignal(k){
    k.box('cast',0,1.21,0,.19,2.42,.21)
    k.box('axle',.46,2.26,0,1.29,.24,.16,0,0,.37)
    for(const s of sides){
      const y=1.69+s*.31
      k.rod('cast',[0,y,0],[0,y,.21],.21)
      k.rod(s>0?'magma':'opal',[0,y,.21],[0,y,.25],.142)
      k.box('cast',0,y+.2,.23,.46,.044,.39,.2)
    }
  },
  punchClock(k){
    base(k,1.19,1.44,.65)
    k.box('flue',0,.39,.334,.78,.11,.07)
    k.rod('bone',[0,.95,.33],[0,.95,.39],.34)
    k.ring('cog',0,.95,.41,.344,.04)
    k.rod('cast',[0,.95,.41],[.19,1.11,.43],.033)
  },
  cargoSeal(k){
    base(k,1.64,.83,.96,'resin')
    k.box('bone',0,.48,.514,.51,.28,.04)
    gear(k,0,.51,.56,.15,8)
    for(const s of sides)k.rod('cast',[s*.7,.89,0],[s*.7,1.08,0],.065)
  },
  hazardLamp(k){
    k.cylinder('cast',0,.12,0,.19,.26,.24,6)
    k.cylinder('amber',0,.49,0,.19,.19,.56,6)
    k.cylinder('cog',0,.84,0,.04,.27,.19,6)
    around(4,(x,z)=>k.rod('cast',[x*.2,.16,z*.2],[x*.2,.82,z*.2],.031))
    k.ring('axle',0,.96,0,.11,.029)
  },
  beacon(k){
    k.cylinder('lavaRock',0,.81,0,.22,.44,1.62,6)
    k.cylinder('patina',0,1.64,0,.48,.24,.31,6)
    put(k,'hazardLamp',0,1.79,0,1.41)
    for(const s of sides)k.rod('cog',[s*.42,1.69,0],[s*.29,2.81,0],.053)
  },
  soupVat(k){
    retort(k,.65,'flue')
    k.cylinder('amber',0,.88,0,.61,.61,.03)
    for(const s of sides)k.ring('cast',s*.68,.8,0,.14,.04)
    k.rod('resin',[.16,.71,0],[.59,1.23,0],.056)
  },
  brewer(k){
    k.cylinder('axle',0,.77,0,.42,.47,1.48)
    k.vault('patina',0,1.5,0,.43,.38)
    flume(k,[0,.61,.42],[0,.61,.79],.064)
    k.cylinder('cog',0,.76,.71,.031,.054,.25)
  },
  mugs(k){
    for(let i=-1;i<=1;i++){
      k.cylinder('opal',i*.43,.21,0,.14,.15,.42)
      k.cylinder('bone',i*.43,.44,0,.16,.16,.066)
      k.ring('cog',i*.43+.14,.23,0,.1,.024)
    }
  },
  gloves(k) {
    for(const s of sides){
      k.ball('wine',s*.25,.26,0,.21,.26,.29)
      k.ball('wine',s*.43,.19,.13,.094,.13,.14)
      k.box('bone',s*.25,.21,-.22,.32,.32,.21)
    }
  },
  bettingCage(k){
    posts(k,1.61,1.6)
    for(let i=-3;i<=3;i++)k.box('cog',i*.19,.99,0,.034,1.16,.046)
    base(k,1.7,.29,.6,'wine')
    for(let i=-2;i<=2;i++)k.cylinder('cog',i*.24,.36,.16,.08,.08,.14+.027*i)
  },
  wheelBets(k){
    retort(k,.52,'resin')
    k.ring('cog',0,.76,0,.56,.07,tau/4)
    around(16,(x,z,a,i)=>k.box(i%2?'wine':'cast',x*.38,.77,z*.38,.113,.084,.29,0,a))
    k.cylinder('axle',0,.84,0,.05,.16,.39)
    k.ball('bone',.21,.87,.34,.057,.057,.057)
  },
  resistors(k) {
    base(k,1.56,.24,.64,'patina')
    for(let i=-2;i<=2;i++){
      k.cylinder('bone',i*.27,.53,0,.06,.06,.59)
      for(let j=0;j<4;j++)k.ring('cast',i*.27,.34+j*.122,0,.089,.023,tau/4)
    }
  },
  blackLens(k) {
    k.box('cast',0,.09,0,1.18,.18,.44)
    k.ring('patina',0,.69,0,.56,.074)
    k.ball('slag',0,.69,0,.5,.5,.16)
    k.ring('cog',0,.69,.13,.27,.018)
  },
  curtain(k) {
    posts(k,1.94,2.43)
    for(let i=-4;i<=4;i++)k.box(i%2?'flue':'wine',i*.21,1.26,i%2*.08,.22,2.34,.13)
    k.box('cog',0,2.31,.13,1.95,.11,.06)
  },
  falseFloor(k) {
    k.box('resin',0,.07,0,1.72,.14,1.21)
    for(const s of sides)k.box('cast',s*.61,.16,0,.08,.05,1.21)
    k.ring('cog',0,.18,.37,.14,.034,tau/4)
    k.box('flue',0,.149,-.46,1.3,.03,.081)
  },
  ribs(k) {
    for(let i=-2;i<=2;i++)for(const s of sides){
      const x=i*.29,h=1.16-Math.abs(i)*.1
      k.rod('bone',[x,0,0],[x,h*.51,.39*s],.079)
      k.rod('bone',[x,h*.51,.39*s],[x+.1,h,.2*s],.064)
      k.ball('bone',x,h*.51,.39*s,.093,.1,.093)
    }
  },
  molar(k) {
    k.cylinder('slag',0,.24,0,.56,.43,.48,6)
    for(const s of sides)for(const p of sides){
      k.cylinder('bone',s*.18,.61,p*.16,.183,.061,.51,6)
      k.ball('bone',s*.18,.86,p*.16,.21,.16,.21)
    }
    k.rod('hotCrust',[0,.49,.34],[0,.18,.54],.047)
  },
  samplingDrill(k){
    posts(k,1.06,1.69)
    k.cylinder('axle',0,.97,0,.086,.086,1.66)
    for(let i=0;i<6;i++)k.cylinder('cast',0,.23+i*.15,0,.19,.088,.11,7)
    gear(k,0,1.51,.2,.31,12)
  },
  bathPump(k){
    k.cylinder('patina',0,.68,0,.163,.27,1.36)
    flume(k,[0,1.12,0],[.6,1.12,0],.086)
    k.rod('cast',[0,1.41,0],[-.63,1.87,0],.049)
    k.ball('cog',-.63,1.87,0,.12,.11,.1)
    k.rod('water',[.61,1.07,0],[.61,.1,0],.049)
  },
  bathSalts(k){
    for(const s of sides){
      k.cylinder('opal',s*.24,.19,0,.18,.21,.38)
      k.cylinder('bone',s*.24,.43,0,.03,.17,.17,6)
      k.box('patina',s*.24,.23,.19,.24,.09,.052)
    }
  },
  writ(k){
    k.box('bone',0,.042,0,1.26,.084,.74)
    for(const s of sides)k.rod('bone',[s*.61,.111,-.39],[s*.61,.111,.39],.094)
    for(let i=-2;i<=2;i++)k.box('cast',-.16,.09,i*.11,.61,.015,.024)
    k.cylinder('wine',.34,.12,.16,.107,.107,.062,8)
  },
  stampingSet(k){
    base(k,1.46,.29,.67,'resin')
    for(let i=-3;i<=3;i++){
      k.cylinder('axle',i*.19,.51,0,.09,.048,.44,7)
      k.ball('cog',i*.19,.73,0,.092,.09,.09)
    }
  },
  forgeMask(k){
    k.box('patina',0,.58,0,.67,1,.35)
    k.box('slag',0,.74,.19,.5,.24,.09)
    for(let i=-2;i<=2;i++)k.box('cast',i*.09,.36,.19,.048,.22,.041)
    k.ring('resin',0,.98,-.09,.29,.044)
  },
  ashBroom(k){
    k.rod('resin',[0,.23,0],[.36,1.71,0],.046)
    for(let i=-4;i<=4;i++)k.rod('clinker',[0,.34,0],[i*.08,0,.08],.05)
    k.box('axle',.02,.32,0,.32,.12,.14)
  },
  blueprint(k){
    k.box('patina',0,.047,0,1.55,.094,.87)
    for(let i=-2;i<=2;i++)k.box('bone',i*.29,.106,0,.017,.014,.73)
    k.ring('bone',0,.115,0,.31,.021,tau/4)
    k.rod('resin',[-.65,.136,.32],[.31,.136,-.22],.034)
  },
  motherIcon(k) {
    // 铁母徽像由轴、冠轮与垂链构成。
    base(k,1.64,.31,.62,'lavaRock')
    k.cylinder('axle',0,1.21,0,.16,.37,1.81,8)
    gear(k,0,1.57,.15,.71,17)
    for(const s of sides){
      k.rod('cog',[s*.59,1.39,0],[s*.69,.34,0],.038)
      k.ball('patina',s*.69,.39,0,.11,.11,.09)
    }
    put(k,'mainspring',0,.43,.29,.81)
  },
  moldRack(k){
    posts(k,1.73,1.56)
    for(let j=0;j<2;j++){
      k.box('axle',0,.17+j*.71,0,1.79,.12,.59)
      for(let i=-2;i<=2;i++){
        k.cylinder('clinker',i*.3,.43+j*.71,0,.09+.01*i,.13,.37,8)
        k.cylinder('flue',i*.3,.62+j*.71,0,.061,.061,.033)
      }
    }
  },
  hotBench(k) {
    put(k,'annealer',0,0,0,.94)
    put(k,'blowPipe',0,1.21,.04,.87)
  },
  coolingShelf(k){
    put(k,'ampoules',0,0,-.11,.99)
    put(k,'gaugePins',0,.07,.23,.73)
  },
  foundryScale(k) {
    base(k,1.91,.45,.94)
    k.cylinder('axle',0,.84,-.33,.066,.1,.91)
    k.rod('cog',[-.62,1.29,-.33],[.61,1.29,-.33],.044)
    for(const s of sides) {
      k.box('cog',s*.47,.64,0,.82,.09,.76)
      k.rod('cast',[s*.47,.66,-.33],[s*.47,1.3,-.33],.024)
    }
    put(k,'ingots',-.46,.69,0,.57)
  },
  sealSafe(k) {
    base(k,1.78,1.52,.66,'patina')
    for(const s of sides){
      k.box('cast',s*.43,.76,.35,.73,1.31,.071)
      gear(k,s*.26,.71,.41,.2,9)
    }
    put(k,'stampingSet',0,1.52,0,.81)
  },
  councilChair(k){
    k.box('wine',0,.31,0,1.61,.62,.84)
    k.box('resin',0,1,-.31,1.72,1.69,.23)
    for(let i=-3;i<=3;i++)k.ring('cog',i*.21,1.41,-.14,.087,.026)
    for(const s of sides)k.box('axle',s*.76,.67,0,.13,.39,.83)
  },
  agenda(k) {
    posts(k,1.98,2.09)
    k.box('patina',0,1.34,0,1.96,1.42,.16)
    for(let i=0;i<7;i++){
      k.box('bone',-.13,.79+i*.17,.11,1.23,.081,.07)
      k.box(i%2?'wine':'cog',.68,.79+i*.17,.12,.12,.12,.06)
    }
  },
  workbench(k){
    base(k,1.97,.82,.86,'resin')
    put(k,'caliper',0,.84,.08,.96)
    gear(k,-.46,1.19,-.27,.36,11)
  },
  vise(k) {
    base(k,1.47,.34,.79)
    for(const s of sides)k.box('axle',s*.16,.54,0,.16,.41,.48)
    k.rod('cog',[-.66,.48,0],[.64,.48,0],.054)
    k.rod('cast',[.59,.13,0],[.59,.84,0],.033)
    put(k,'twinBarrel',0,.68,0,.91)
  },
  optics(k) {
    base(k,1.86,.41,.69,'resin')
    posts(k,1.74,1.83)
    for(let i=-2;i<=2;i++){
      k.rod('cast',[i*.3,.51,0],[i*.3,1.63,0],.107)
      k.cylinder('opal',i*.3,1.63,0,.14,.134,.09)
    }
    k.box('cog',0,1.02,.13,1.76,.074,.078)
  },
  ringGate(k) {
    posts(k,2.07,1.96)
    put(k,'gong',0,.06,0,1.02)
    put(k,'gloves',.52,0,.26,.77)
  },
  sootTrough(k) {
    base(k,1.93,.63,.87,'resin')
    k.box('flue',0,.65,0,1.75,.06,.68)
    for(const s of sides){
      k.box('axle',0,.702,s*.363,1.86,.143,.07)
      k.box('axle',s*.894,.702,0,.07,.143,.68)
      k.box('cast',s*.67,.72,0,.36,.126,.67)
    }
    // 铜灰斗、筛网和搭在槽边的擦布。
    for(let j=-3;j<=3;j++)k.rod('cast',[j*.126,.699,-.34],[j*.126,.699,.34],.022)
    k.cylinder('clinker',.23,.718,.04,.116,.252,.07,7)
    k.cylinder('copper',-.59,.836,.04,.19,.129,.11,9)
    k.cylinder('flue',-.59,.89,.04,.17,.17,.012,9)
    k.rod('resin',[-.43,.86,.04],[-.05,.822,.13],.033)
    k.box('wine',.67,.802,.17,.3,.058,.72)
    k.box('wine',.67,.659,.5,.3,.252,.059)
  },
  mugShelf(k) {
    posts(k,1.79,1.99)
    for(let i=0;i<3;i++){
      k.box('resin',0,.19+i*.61,0,1.79,.11,.69)
    }
    put(k,'mugs',-.12,.245,0,.89)
    for(const x of [-.47,.12,.57])flagon(k,x,.855,0,x>0?'wine':'patina')
    tankard(k,-.54,1.465,.08)
    for(let j=0;j<4;j++)k.cylinder('bone',.34,1.51+j*.074,0,.23,.16,.09,10)
  },
  shutter(k){
    posts(k,1.96,2.13)
    for(let i=0;i<10;i++)k.box('flue',0,.15+i*.191,0,1.96,.21,.18,.44)
    gear(k,.61,1.14,.19,.32,13,0,'axle')
  },
  observation(k){
    put(k,'blackLens',-.24,0,0,.92)
    put(k,'bellJar',.62,0,0,.76)
  },
  changingChest(k) {
    props.cargoSeal(k)
    put(k,'forgeMask',0,.89,0,.94)
    k.box('wine',-.54,1.03,0,.39,.22,.79)
  },
  copperCot(k) {
    base(k,2.08,.66,.93,'axle')
    k.box('wine',0,.76,0,1.96,.16,.87)
    for(const s of sides)k.box('cast',s*.59,.85,0,.13,.051,.91)
    put(k,'resistors',-.81,.85,0,.46,tau/4)
  },
  restBed(k) {
    base(k,2.04,.49,.91,'resin')
    k.box('bone',0,.61,0,1.99,.24,.86)
    k.box('wine',.33,.79,0,1.28,.19,.89)
    k.rod('clinker',[-.69,.85,-.34],[-.69,.85,.34],.17)
  },
  registerSafe(k) {
    base(k,1.61,1.64,.66,'resin')
    for(let i=0;i<4;i++){
      k.box('axle',0,.26+i*.37,.35,1.52,.29,.053)
      k.box('bone',0,.26+i*.37,.39,.47,.17,.03)
    }
    put(k,'writ',0,1.66,0,.78)
  },
  goodsScale(k) {
    props.foundryScale(k)
    put(k,'cargoSeal',.45,.69,0,.42)
  },
  railMap(k) {
    base(k,2,.24,.91,'clinker')
    for(const s of sides)k.box('cast',0,.28,s*.19,1.96,.07,.05)
    for(let i=-3;i<=3;i++)k.box('resin',i*.26,.27,0,.087,.07,.62)
    put(k,'railSignal',-.63,.28,-.29,.58)
    put(k,'freightCart',.26,.33,0,.47)
  }
}

// 钢架只沿桥和货坡外沿搭建，走面与踏步由 terrain-skin 封闭。
export function girder(k,c) {
  const pts=c.steps?.anchors??c.centerline
  // 编译器把长跨细分到半米，重新按桁节划分斜撑。
  const joints=[pts[0]]
  for(let i=1;i<pts.length;i++){
    const a=joints.at(-1),p=pts[i],b=pts[i+1]
    const turn=b&&Math.abs((p.x-a.x)*(b.z-p.z)-(p.z-a.z)*(b.x-p.x))>.002
    if(!b||turn||Math.hypot(a.x-p.x,a.z-p.z)>=1.95)joints.push(p)
  }
  for(let i=1;i<joints.length;i++){
    const a=joints[i-1],b=joints[i],len=Math.hypot(b.x-a.x,b.z-a.z)
    if(len<.01)continue
    for(const s of sides){
      const u=(b.z-a.z)/len*s*(c.width*.5+.045),v=(a.x-b.x)/len*s*(c.width*.5+.045)
      const point=(p,h)=>[p.x+u,p.y+h,p.z+v]
      k.rod('cast',point(a,-.28),point(b,-.28),.11)
      k.rod('pipe',point(a,.93),point(b,.93),.052)
      k.rod('cast',point(a,-.28),point(a,.96),.065)
      if(i===joints.length-1)k.rod('cast',point(b,-.28),point(b,.96),.065)
      if(k.lod){
        k.rod('axle',point(a,.12),point(b,.12),.05)
        k.rod('seam',point(a,i%2?.12:.88),point(b,i%2?.88:.12),.046)
        if(c.kind==='ramp')k.rod('cast',point(a,.03),point(b,.03),.09)
      }
    }
  }
}

// 沿矿道压入双轨和枕木。转向、坡度服从运输带，轨顶只露出鞋底高度。
export function oreLine(k,c){
  const pts=c.centerline
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],len=Math.hypot(b.x-a.x,b.z-a.z)
    if(len<.01)continue
    const yaw=Math.atan2(b.x-a.x,b.z-a.z)
    for(const sign of sides){
      const u=Math.cos(yaw)*sign*.58,v=-Math.sin(yaw)*sign*.58
      k.rod('rivetSteel',[a.x+u,a.y+.045,a.z+v],[b.x+u,b.y+.045,b.z+v],.047)
    }
    if(k.lod&&i%2)k.box('resin',a.x,a.y+.012,a.z,1.71,.043,.14,0,yaw)
  }
}

export function steam(k,ctx,id,x,y,z,r){
  if(!k.lod)return
  motion(k,ctx,id,[x,y,z],s=>{
    for(let i=0;i<6;i++){
      const size=(.18+.045*i)*r
      s.ball('mist',r*.17*Math.sin(i*2),(.15+i*.26)*r,r*.11*Math.cos(i),size,size*.68,size*.84)
    }
  },t=>({x:Math.sin(t*.65+x)*r*.14,y:r*.1*(1+Math.sin(t*1.4)),yaw:t*.21,
    scale:[1,1+.23*Math.sin(t*1.25+z),1]}))
}

// 交错六棱岩柱收在坡脚处，底边在岩床内穿插。
export function pipeRock(k,x,base,z,h,r,hot=false){
  for(const [u,v,l,w] of [[0,0,1,1],[.84,.58,.76,.67],[-.81,.43,.5,.61],[.09,.83,.4,.62]]){
    const y=h*l
    k.cylinder('lavaRock',x+r*u,base+y/2,z+r*v,r*w*.8,r*w,y,6)
    k.cylinder(hot?'hotCrust':'scree',x+r*u,base+y-.07,z+r*v,r*w*.81,r*w*.84,.15,6)
    if(hot&&w<.8)k.cylinder('magma',x+r*u,base+y-.18,z+r*v,r*w*.81,r*w*.84,.044,6)
  }
}
