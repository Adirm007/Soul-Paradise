import {detail,studio,sides,tau,motion,emitLight} from './materials.js'
import {chain,heat,throat,flume,put,gear} from './props.js'

// 街道横断面分为台地、厂沟、采场三类，轨距和排液沟按街分配。
const streets={
  basalt_upper:['colonnade','beacon','writ',0],
  axis_precinct:['axle','flywheel','beacon',0],
  seven_works:['smelter','ingots','forgeMask',1],
  glass_quarter:['lehr','ampoules','blowPipe',1],
  blacksmoke:['smoke','brewer','hazardLamp',0],
  clockwork_row:['cases','gunRack','hingeHand',0],
  forge_hammers:['hammer','anvil','piston',1],
  ash_market:['market','glassSand','hazardLamp',1],
  ore_rails:['bridge','freightCart','railSignal',2],
  slag_slums:['slag','soupVat','ashBroom',1],
  doll_alleys:['drain','cargoSeal','falseFloor',0],
  proving_grounds:['butts','shotTray','gong',0],
  geothermal_springs:['spring','bathPump','bathSalts',0],
  crater_slope:['teeth','samplingDrill','molar',1],
  lava_gate:['lava','beacon','railSignal',2]
}

function rail(k,w,z,gap=0){
  for(const s of sides){
    if(!gap)k.box('cast',0,.032,z+s*.81,w*2,.064,.115)
    else for(const t of sides){
      k.box('cast',t*(w+gap)/2,.032,z+s*.81,w-gap,.064,.115)
      k.box('axle',t*(gap+.1),.045,z+s*.81,.2,.09,.21)
    }
  }
  const step=k.lod===2?1.4:2.4
  for(let x=-w+.7;x<w;x+=step){
    if(gap && Math.abs(x)<gap+.23)continue
    k.box('resin',x,.015,z,.26,.03,2.3)
    if(k.lod===2)for(const s of sides)k.box('axle',x,.064,z+s*.92,.2,.068,.075)
  }
}

// 熔沟以冷却的黑壳为主，只在断缝与出钢口透出热芯。人行过板与门牌对齐。
function drain(k,ctx,w,s,hot){
  const z=s*5.25
  k.box('hotCrust',0,.003,z,2*w-.4,.032,.56)
  for(const sign of sides)k.box('cast',0,.018,z+sign*.36,2*w,.065,.16)
  for(let i=0;i<w;i++){
    const x=1-w+i*2,phase=Math.sin(i*2.39+s*1.7)
    if(Math.abs(x)<4 || Math.abs(Math.abs(x)-14)<2 || Math.abs(Math.abs(x)-34)<2){
      k.box('cast',x,.034,z,1.983,.06,.98)
      for(const t of sides)k.box('axle',x+t*.78,.069,z,.044,.019,.91)
      continue
    }
    const open=hot?i%4!==1:phase>.67
    k.box('slag',x,.022,z,1.82,.012,.37,0,phase*.05)
    if(open){
      k.box('oxide',x,.029,z,.96+phase*.55,.009,.18,0,phase*.11)
      k.box('hotMetal',x+phase*.15,.034,z,(hot?.58:.24)+phase*.17,.008,hot?.084:.047,0,phase*.11)
    }
    for(let n=-2;n<=2;n++)k.box(n?'cast':'seam',x+n*.4,.044,z,n?.11:.19,.04,.69,0,phase*.27)
    if(open && i%5===2)heat(ctx,'sluice'+s+'/'+i,x,.38,z,1.82,.49)
  }
}

// 铸铁检修盖、横向排水篦与铜锁扣贴地嵌入，留出轨道与十字路口。
function inspection(k,x,z,i){
  k.box('cast',x,.006,z,1.48,.04,.62)
  k.box('flue',x,.024,z,1.35,.014,.48)
  if(i%3===0){
    k.cylinder('seam',x,.045,z,.26,.28,.038,8)
    k.box('axle',x,.07,z,.31,.031,.06,0,.4)
  }else for(let n=-3;n<=3;n++)k.box('cast',x+n*.17,.037,z,.068,.032,.5)
  for(const s of sides)k.box('axle',x+s*.69,.038,z,.088,.036,.3)
}

function stone(k,id,x,y,z,w,h,d,yaw=0){
  const remap={mortar:'ash',mud:'soot',moss:'soot',basalt:'soot'}
  detail(k,id,{x,y,z,w,h,d,yaw,remap},
    g=>g.cylinder('flue',0,h/2,0,w*.32,w*.51,h,6))
}

function stack(k,x,z,h,r){
  k.add('chimney',{x,z,scale:[r,h/7,r],remap:{weatheredStone:'basalt'}})
  k.cylinder('hotCrust',x,h-.025,z,r*.37,r*.37,.07,12)
}

function gantry(k,x,ore){
  for(const s of sides){
    k.box('lavaRock',x,.66,s*6.45,1.24,1.32,1.2)
    k.box('cast',x,3.88,s*6.45,.59,5.8,.67)
    k.rod('axle',[x,4.54,s*6.45],[x,6.69,s*4.12],.134)
    flume(k,[x+.39,.2,s*6.45],[x+.39,7.22,s*6.45],.21)
    k.add('pipes',{x,y:.33,z:s*5.74,scale:.65,yaw:s>0?Math.PI:0})
    if(k.lod) {
      chain(k,x,6.45,s*3.65,1.12)
      put(k,'hazardLamp',x,4.54,s*3.65,.8)
    }
  }
  k.box('cast',x,6.58,0,.66,.37,13.95)
  flume(k,[x+.39,7.2,-6.45],[x+.39,7.2,6.45],.27)
  gear(k,x,6.81,0,ore?1.13:.88,16)
}

function aerial(k,ctx) {
  // 两端绞盘支座与车顶滑轮共用绳高，停运时靠西停泊。
  const z=-4.05
  for(const x of [-24,24]) {
    k.box('cast',x,6.88,z,2.95,.22,1.96)
    k.add('winch',{x,y:6.99,z,scale:.84})
    k.rod('cast',[x,6.91,z],[x,9.31,z],.123)
    k.ring('axle',x,8.86,z,.41,.091)
  }
  k.rod('cast',[-24,9.25,z],[24,9.25,z],.052)
  const car=g=>g.add('cableCar',{tier:2})
  if(ctx.cableRunning===false)k.at(-20,5.51,z,car)
  else motion(k,ctx,'oreLift',[0,5.51,z],car,t=>({x:19.8*Math.sin(.132*t+.51)}))
}

function basin(k,ctx,x,z){
  k.cylinder('lavaRock',x,.37,z,.47,.63,.74,8)
  k.cylinder('cast',x,.89,z,.61,.47,.33,10)
  k.ring('axle',x,1.07,z,.59,.062,tau/4)
  k.cylinder('magma',x,1.065,z,.54,.54,.04,10)
  for(let j=0;j<7;j++){
    const a=j*2.4,r=.16+.25*(j%3)/2
    k.cylinder(j%3?'hotCrust':'slag',x+r*Math.cos(a),1.12,z+r*Math.sin(a),.09,.195,.13+.1*Math.sin(a),5)
  }
  heat(ctx,'brazier'+x+'/'+z,x,1.36,z,3.6)
}

// 路口嵌入配重盘，矿轨上的道岔拉杆压低到轨头以下。
function crossing(k,kind,lines) {
  const r=lines===2?3.21:2.43
  k.cylinder('flue',0,-.043,0,r+.08,r+.16,.082,32)
  k.cylinder(lines?'cast':'lavaRock',0,-.02,0,r-.16,r-.16,.049,32)
  for(const radius of [r-.1,r*.55])k.ring('axle',0,.012,0,radius,.029,tau/4)
  for(let i=0;i<24;i++){
    const a=i*tau/24
    k.at(0,0,0,()=>{
      k.box(i%3?'seam':'cog',0,.014,r*.81,.105,.026,i%3?.21:.45)
      k.cylinder('cast',0,.017,r-.24,.069,.081,.049,6)
      if(i%3===0)k.box('axle',0,.014,.89,.054,.025,.86)
    },a)
  }
  k.cylinder('cast',0,.019,0,.56,.58,.042,10)
  k.cylinder('axle',0,.043,0,.34,.36,.032,8)
  if(kind==='market'||kind==='cases'){
    // 门架退到北街口。双层铁索承拉两列小灯和中央锤印。
    for(const s of sides){
      const x=s*4.26
      k.add('column',{x,z:-8.87,r:.32,h:4.63,trim:'basalt'})
      k.box('cast',x,4.53,-8.87,1,.33,.92)
      k.rod('axle',[x,3.21,-8.87],[x-s*1.46,4.57,-8.87],.093)
      detail(k,'street.stringLights',{x:s*1.98,y:4.52,z:-8.81,lights:false},
        g=>{for(const t of [-1.5,-.5,.5,1.5])put(g,'hazardLamp',t,-.57,0,.51)})
    }
    k.box('cast',0,4.76,-8.87,9.25,.44,.68)
    k.add('pitchedRoof',{y:4.96,z:-8.87,w:9.68,h:.81,d:1.86,mat:'rust'})
    gear(k,0,4.95,-8.17,.95,14)
    k.box('cog',0,4.95,-7.91,.124,1.19,.12,0,0,-.54)
    k.box('axle',.24,5.36,-7.91,.79,.34,.23,0,0,-.54)
  }
}

function marketSquare(k) {
  // 轨下为煤渣道床，门下铺旧石，摊位前各自有一段磨损木台。
  k.box('soot',0,-.039,0,28,.058,2.72)
  k.box('wetCobble',0,-.032,-8.11,8.32,.054,4.64)
  for(const s of sides){
    k.box('ash',s*8.1,-.032,0,11.1,.056,1.36)
    for(const t of sides) {
      k.box('granite',s*8.72,-.031,t*2.18,12.08,.052,1.57)
      k.box('flue',s*8.72,-.01,t*2.94,12.08,.034,.086)
    }
    k.box('resin',s*6.81,-.016,-6.9,3.91,.072,2.45)
    for(const t of sides)k.box('cast',s*6.81+t*1.66,.023,-6.9,.081,.034,2.45)
  }
  k.add('marketStall',{x:-6.96,y:.02,z:-6.74,scale:.78,yaw:.08,mat:'velvet',remap:{thatch:'rust'}})
  k.at(6.82,.02,-7.02,()=>{
    foundryStall(k,0,0,0,'ampoules',false)
    put(k,'ingots',-.96,1.01,.16,.46,-.14)
    put(k,'bellJar',.93,1.01,.12,.57)
  },-.13,.85)
  // 门柱边留秤台与货箱，中央五米净空。
  put(k,'goodsScale',3.32,0,-7.93,.76,-.19)
  k.add('crates',{x:-3.56,z:-7.86,scale:.67,yaw:.13})
  put(k,'glassSand',-2.77,0,-7.31,.66)
  if(k.lod) {
    for(const s of sides){
      k.rod('axle',[s*4.26,4.26,-8.78],[s*3.52,4.26,-8.6],.065)
      k.box('wine',s*3.88,3.43,-8.64,.55,1.67,.071)
      k.box('cog',s*3.88,2.75,-8.59,.55,.055,.036)
      k.ring('axle',s*3.88,3.26,-8.58,.168,.041)
    }
  }
}

function curb(k,ctx,kind,w,s,index) {
  const yaw=s>0?Math.PI:0
  for(const sign of sides){
    for(const [i,a] of [5,22.3,42.6].entries()){
      const x=a*sign,z=s*4.46
      if((i+index+(sign===s?1:0))%3===0)basin(k,ctx,x,z)
      else{
        k.add('gasLamp',{x,z,lights:false})
        emitLight(ctx,{id:'lantern'+x+'/'+s,position:[x,2.46,z],kind:'lamp',color:0xffc578,
          intensity:1,distance:9,pool:3.68,drop:2.52,shaft:i===0})
      }
    }
    for(const [i,a] of [10.24,18.3,29.85,38.3].entries()){
      const x=sign*a,z=s*6.57,n=(i+index+(s===sign?2:0))%4
      k.at(x,0,z,()=>{
        const cart=n===0
        if(cart)detail(k,'street.cart',{scale:.72},g=>put(g,'freightCart',0,0,0))
        else k.add(n===1?'barrelStack':'crates',{scale:.7,yaw:.09*sign})
        detail(k,n===2?'street.hydrant':'street.bollard',{x:cart?1.54:1.36,z:.04,scale:.85},g=>g.cylinder('cast',0,.41,0,.15,.21,.82,8))
        if(k.lod){
          put(k,n===1?'glassSand':'ingots',cart?-1.61:-1.26,0,.09,.69)
          stone(k,'nature.rock.s',-.94,.005,.36,.43,.23,.41,x)
          stone(k,'nature.rock.s',-1.42,0,.47,.29,.14,.34,-x)
          k.contact(0,0,0,3.8,1.51)
        }
      },yaw)
    }
    if(s<0 && (kind==='cases'||kind==='slag')){
      const x=sign*6.95
      k.add('marketStall',{x,z:s*6.61,scale:.79,yaw,mat:s===sign?'velvet':'copperPatina',remap:{thatch:'rust'}})
    }
    if(s<0 && ['smelter','hammer','lehr','smoke','axle'].includes(kind)){
      const x=sign*6.92
      k.add('boiler',{x,z:-6.64,lights:false,scale:1.09})
      heat(ctx,'boiler'+sign,x,1.05,-5.39,3.64)
      k.add('pipes',{x,y:1.4,z:-7.12,scale:1.3})
    }
    if(s<0 && !['market','cases','slag','smelter','hammer','lehr','smoke','axle'].includes(kind)){
      const x=sign*6.95,z=-6.59
      if(kind==='spring'||kind==='colonnade'){
        detail(k,'street.bench',{x,z},g=>g.box('resin',0,.3,0,2,.49,.76))
        detail(k,'nature.grass.tuft.2',{x:x+.95,z:z+.35},g=>g.cylinder('clinker',0,.12,0,.07,.25,.24,5))
      }else if(kind==='bridge'){
        k.add('winch',{x,z,scale:.85})
      }else{
        const prop={teeth:'samplingDrill',butts:'target',drain:'piston',lava:'railSignal'}[kind]
        put(k,prop,x,0,z,1.26)
      }
    }
    if(s>0 && k.lod){
      detail(k,'nature.frame.fence',{x:sign*7.2,z:6.54,h:.87,w:2.55,remap:{wood:'iron',darkWood:'rust'}},
        g=>g.add('railing',{w:2.55,h:.87}))
    }
  }
  for(let i=0;i<Math.floor((2*w-2)/2.45);i++){
    const x=-w+2.1+i*2.45
    if(Math.abs(x)<3.9)continue
    inspection(k,x,s*3.59,i+index)
    if(k.lod && i%3!==0){
      const z=s*(4.15+.13*Math.sin(i*4))
      stone(k,'nature.rock.s',x,0,z,.29,.096,.25,i)
      stone(k,'nature.rock.s',x+.23,0,z+.11,.14,.079,.19,-i)
    }
  }
}

function steps(k,ctx) {
  // 共用道路已经按路径铺好踏面，十级一组的石阶只包两侧外缘。
  for(const road of ctx.roads??[]) {
    if(!road.steps || road.folded)continue
    const {path,width}=road
    for(let i=0;i+10<path.length;i+=10) {
      const a=path[i],b=path[i+10],up=b.y>a.y,dy=Math.abs(b.y-a.y)
      const yaw=Math.atan2(b.x-a.x,b.z-a.z)+(up?0:Math.PI)
      const d=Math.hypot(b.x-a.x,b.z-a.z)
      k.at((a.x+b.x)/2,Math.min(a.y,b.y)-(up?0:dy/10),(a.z+b.z)/2,()=>{
        for(const sign of sides){
          detail(k,'arch.stepRun.stone',{x:sign*(width/2+.17),w:.38,d,h:dy,remap:{weatheredStone:'basalt'}},g=>{
            for(let j=0;j<10;j++)g.box('lavaRock',0,(j+1)*dy/10-.12,(j-4.5)*d/10,.38,.24,d/10)
          })
        }
      },yaw)
    }
  }
}

// 卡尔莫重工铁棚集市摊位（铸铁立柱、斜铜绿/暗红铁顶棚、防爆灯与货品）
function foundryStall(k,x,z,yaw,ware,warm){
  k.at(x,0,z,()=>{
    const sw=3.05,sd=1.62
    k.box('lavaRock',0,.46,0,sw,.92,sd*.66)
    k.box('axle',0,.95,0,sw+.12,.1,sd*.76)
    for(const sx of sides) for(const sz of sides) k.box('cast',sx*(sw*.5-.12),1.34,sz*(sd*.5-.12),.14,2.68,.14)
    k.box('cast',0,2.68,0,sw+.36,.16,sd+.52,.2)
    k.box(warm?'wine':'patina',0,2.8,0,sw+.26,.1,sd+.42,.2)
    gear(k,0,2.46,sd*.5+.14,.36,10,0,'cog')
    put(k,ware,0,1.01,0,.78)
    if(k.lod) {
      put(k,'hazardLamp',sw*.42,1.88,sd*.48,.68)
      k.cylinder('cast',-sw*.44,.42,sd*.42,.3,.24,.64,6)
      k.cylinder('hotCrust',-sw*.44,.76,sd*.42,.22,.27,.12,8)
    }
  },yaw)
}

function gorge(k,ctx,w,d,teeth) {
  for(const s of sides){
    const x=s*(w*.43+4)
    if(teeth) {
      for(let i=0;i<6;i++){
        const a=x+s*3*i
        k.cylinder('slag',a,1,-d-3.5,1.37,2.37,5.71+1.61*Math.sin(i),6)
        put(k,'molar',a,1.17,-d-1.2,1.11+i*.32)
        if(i%2) put(k,'ribs',a,1.21,-d-2.3,1.82)
        k.rod('hotCrust',[a,2,-d-.9],[a+s,0,-d-.2],.095)
      }
    } else {
      k.box('hotCrust',x,-.93,-d-3.2,w*.72,1.37,7)
      for(let i=0;i<14;i++){
        const p=n=>[s*(7+n*(w-7)/14),-.21,-d-3.2+1.65*Math.cos(n)]
        k.rod('magma',p(i),p(i+1),.54)
        k.cylinder('slag',s*(7+i*(w-7)/14),.15,-d-3.2+1.9*Math.sin(i*1.97),.52,1.37,1.3,6)
      }
      heat(ctx,'moat'+s,x,.47,-d-3.2,4.23)
    }
  }
}

function hammerWorks(k,ctx,x,z){
  gear(k,x,3.61,z,3.2,24,0,'cast')
  for(const s of sides){
    k.box('cast',x+s*2.76,3.11,z+1.02,.33,6.22,.46)
    k.rod('axle',[x+s*2.76,.1,z+1.02],[x+s*1.67,6,z+1.02],.21)
  }
  k.box('cast',x,6.29,z+1,6.4,.72,1.07)
  k.box('lavaRock',x,1.09,z+1.04,3.41,2.18,2.07)
  k.box('magma',x,2.28,z+1.09,3.66,.22,.86)
  heat(ctx,'steel'+x,x,2.72,z+1.8,4.22)
  motion(k,ctx,'hammer'+x,[x,2.37,z+1.32],g=>{
    g.box('cast',0,.55,0,2.36,1.1,1.44)
    g.cylinder('cog',0,3,0,.43,.43,4.39)
  },t=>({y:1.88*Math.abs(Math.sin(t*2.18))}))
}

export function build(raw,ctx){
  const k=studio(raw,ctx)
  const [kind,left,right,lines]=streets[ctx.id.split('.').at(-1)]
  const w=(ctx.district?.width??ctx.width??96)/2,d=(ctx.district?.depth??ctx.depth??48)/2
  const edge=-d-5.2

  const index=Object.keys(streets).indexOf(ctx.id.split('.').at(-1))
  const hot=['smelter','hammer','lehr','lava','teeth','axle','slag'].includes(kind)
  steps(k,ctx)
  crossing(k,kind,lines)
  if(kind==='market')marketSquare(k)
  if(lines)rail(k,w,lines===1?0:-2.15,kind==='market'?2.46:0)
  if(lines===2)rail(k,w,2.15)
  if(!lines)for(let x=-36;x<=36;x+=12){
    if(!x)continue
    k.cylinder('cast',x,.012,0,.8,.84,.05,12)
    k.ring('axle',x,.04,0,.68,.035,tau/4)
    for(let n=-2;n<=2;n++)k.box('flue',x+n*.21,.043,0,.087,.012,1-n*n*.059)
  }
  for(const s of sides){
    drain(k,ctx,w,s,hot)
    curb(k,ctx,kind,w,s,index)
    gantry(k,s*24,kind==='bridge')
    for(const sign of sides){
      const x=sign*(w/2+2.1),z=s*(d+.24)
      k.box('lavaRock',x,-1.38,z,w-4.21,2.71,1.17)
      k.box('hotCrust',x,-1.29,z+s*2,w-4.24,.87,3.6)
      for(let i=0;i<6;i++){
        const a=sign*(6.6+i*(w-8)/5)
        stone(k,i%2?'nature.rock.m':'nature.rock.l',a,-1.06,z+s*2.14,2.1+i%2,1.39+.35*Math.sin(i+s),1.85,i)
        if(k.lod)k.add('railing',{x:a,z,w:4.05,h:.97,trim:'basalt'})
      }
    }
    if(kind!=='lava')put(k,s>0?right:left,s*(w-1.6),0,s*9.4,1.02)
  }
  if(['bridge','smelter','teeth','market'].includes(kind))aerial(k,ctx)
  if(kind==='teeth'||kind==='lava')gorge(k,ctx,w,d+(kind==='teeth'?6:0),kind==='teeth')

  // 柱状节理与成层岩壁穿插，山脊错开烟囱。中间给跨区道路留净空。
  for(const s of sides){
    for(let i=0;i<6;i++){
      const x=s*(8+i*7.6),h=(kind==='teeth'?19:12)+4*Math.sin(i*1.7+s+index)
      stone(k,i%2?'nature.cliff.1':'nature.cliff.2',x,-5,edge-5,9.4,h+5,6.24,.13*Math.sin(i))
      stone(k,'nature.basaltColumn',x-s*1.4,-3,edge-2.2,3.7,h+6,3.57,i*.31)
      if((index+i)%3===0 || kind==='smoke'&&i%2===0)
        stack(k,x+s*1.87,edge-.68,(hot?22:16)+3*Math.cos(i+index),1.89)
    }
    for(const fz of [-d+2,-13,13,d-2]){
      if(kind==='lava'&&s>0)continue
      stone(k,'nature.basaltColumn',s*(w+4.9),-5,fz,6.8,16+4*Math.sin(fz),7.5,.52)
    }
    if(['market','smelter','hammer','axle'].includes(kind)){
      k.add('vaultRib',{x:s*10,z:edge+1.1,mat:'basalt',w:7.8,h:9,d:4.15})
      k.box('kiln',s*10,2.85,edge+.51,5.81,5.7,2.4)
      k.add('pitchedRoof',{x:s*10,y:5.67,z:edge+.51,w:6.24,h:1.27,d:3.1,mat:'rust'})
      throat(k,ctx,'castHouse'+s,s*10,0,edge+1.7,1.9)
    }
  }
  // 北轴线中央重工业齿轮铁拱门（突出灰烬集市/主轴圣域/七厂/锻锤区核心地标感）
  if(kind==='market'||kind==='axle'||kind==='smelter'||kind==='hammer') {
    for(const s of sides) {
      k.box('lavaRock',s*5.8,4.8,edge+1.2,1.6,9.6,1.8)
      k.box('cast',s*5.8,4.8,edge+2.15,.55,9.6,.24)
    }
    k.box('cast',0,9.4,edge+1.2,13.2,.85,1.8)
    gear(k,0,10.6,edge+2.2,2.25,20,0,'cog')
    for(const s of sides) gear(k,s*3.4,10.2,edge+2.1,1.12,12,.15,'axle')
  }

  // 两翼的工序与货品随街区变化。
  for(const s of sides) {
    const x=s*(w-4.2)
    if(kind==='bridge') {
      const z=s*3.72
      k.box('cast',0,-4.21,z,w*2,.42,.48)
      k.box('cast',0,-.48,z,w*2,.49,.52)
      for(let i=-w;i<w;i+=4) {
        k.rod('cast',[i,-4.19,z],[i+4,-.48,z],.173)
        k.rod('cast',[i,-.48,z],[i+4,-4.19,z],.173)
      }
      flume(k,[x,-3.82,z],[x,2.21,z],.33)
      k.add('winch',{x:x-1.9*s,z:s*6.54,scale:.8})
    }
    if(kind==='colonnade'||kind==='axle') {
      for(let i=0;i<6;i++) {
        const a=s*(8+i*6.5)
        if(kind==='axle' && i===0)continue
        k.add('column',{x:a,z:edge+1,r:.69,h:8.4,trim:'basalt'})
        k.box('axle',a,8.55,edge+1,2.45,.48,2.5)
        if(kind==='axle') gear(k,a,6.4,edge+1.95,1.6,16)
        else put(k,'beacon',a,8.8,edge+1)
      }
      k.box('lavaRock',s*24,9.05,edge+1,36,.64,2.1)
    }
    if(kind==='smelter'||kind==='lehr') {
      for(let i=0;i<5;i++) {
        const a=s*(10+i*7.5)
        if(kind==='smelter' && i===0)continue
        if(kind==='lehr') {
          put(k,'annealer',a,0,edge+1.4,2.4)
          put(k,'ampoules',a,3.15,edge+1.4,1.1)
        } else {
          stack(k,a,edge+1,12+i,1.47)
        }
      }
      if(kind==='lehr')heat(ctx,'blast'+s,s*10,1.58,edge+2.96,4)
      if(k.lod) foundryStall(k,s*46.2,s*5.8,s>0?tau/2:0,kind==='lehr'?'ampoules':'ingots',kind==='smelter')
    }
    if(kind==='smoke'||kind==='drain') {
      for(const y of [4.2,6.4,8.6]) flume(k,[s*5,y,edge+1.2],[s*(w-3),y,edge+1.2],.48)
      for(const a of [9,19,29,39]) {
        k.box('cast',s*a,4.5,edge+1.2,1,9.2,1.85)
        if(k.lod) put(k,kind==='drain'?'falseFloor':'piston',s*a,.08,edge+2.3,1.35)
      }
      k.add('pipes',{x:s*13,y:3.56,z:edge+1.4,scale:2.3})
    }
    if(kind==='hammer') {
      hammerWorks(k,ctx,s*45.8,-13.5)
      if(k.lod) foundryStall(k,s*46.2,5.8,tau/2,s<0?'anvil':'ingots',true)
    }
    if(kind==='cases'||kind==='market') {
      // 灰烬集市与发条街：重型铁棚集市群、巷口五金摊与广场锻砧货车
      foundryStall(k,s*46.2,5.8,tau/2,kind==='market'?(s<0?'glassSand':'anvil'):(s>0?'hingeHand':'revolver'),true)
      foundryStall(k,s*46.2,-5.8,0,kind==='market'?(s<0?'ingots':'ampoules'):(s>0?'gunRack':'escapement'),false)
      if(kind==='market' && k.lod) {
        foundryStall(k,-s*26.56,s*6.66,s>0?tau/2:0,s<0?'forgeMask':'soupVat',s<0)
        put(k,s<0?'freightCart':'anvil',s*46.2,0,s*13.8,1.25)
        basin(k,ctx,s*46.2,-s*13.2)
      }
      if(kind==='cases' && k.lod) k.box('opal',s*46.2,1.5,5.15,2.7,1.2,.08)
    }
    if(kind==='spring') {
      k.cylinder('lavaRock',s*45.8,.25,-12.5,2.6,2.85,.5,14)
      k.cylinder('water',s*45.8,.52,-12.5,2.24,2.34,.12,14)
      k.add('pipes',{x:s*45.8,z:-14.91,y:.37})
      k.add('gasLamp',{x:s*45.8,z:-9.67})
    }
    if(kind==='butts') {
      for(let i=0;i<5;i++) put(k,'target',s*(10+7*i),0,edge+1.6,1.32)
    }
    if(kind==='slag') {
      for(let i=0;i<8;i++) {
        const a=s*(9+i*4.6)
        k.cylinder('hotCrust',a,.35,edge+1.2,.25,2.6,1.5+i%3,7)
        stone(k,'nature.rock.l',a+.6,.4,edge+1.2,3.1,1.84,2.4,i)
      }
      if(k.lod) foundryStall(k,s*46.2,5.8,tau/2,s<0?'soupVat':'ingots',true)
    }
  }
}
