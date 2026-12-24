import {detail,studio,sides,tau,motion,emitLight} from './materials.js'
import {chain,heat,throat,flume,put,gear,girder,oreLine,steam,culvert,stokers} from './props.js'
import {onSurface} from '../../layout.js'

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
  if(ctx.districtLayout)return industrialValley(k,ctx)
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

// 工坊、矿台均在街区轮廓之外。每座工坊的基座埋到谷床下，外侧接山坡，
// 内侧接卸货檐台和管线。坐标为 [x,地坪,z,朝向,面宽,檐高,用途]。
const worksites={
  basalt_upper:[[-11,-1,21,2.8,9,4,'shed'],[-21,-1.8,25,2.55,8,5,'kiln']],
  axis_precinct:[[-22,1,18,2.45,10,7,'mill'],[-15,-1,25,2.88,7,4,'tank']],
  seven_works:[[21,2,-15,-1.24,10,7,'mill'],[30,.4,-8,-1.7,7,5,'kiln']],
  glass_quarter:[[-12,1,18,3.05,11,6,'tank'],[1,2,21,-2.7,10,4,'kiln']],
  blacksmoke:[[-16,-1,14,2.2,9,6,'kiln'],[-8,-2,21,2.8,8,5,'shed'],
    [-14,-.8,-10,1.33,6,7,'tank'],[10,-.7,-15,-.85,9,6,'mill'],[15,-1,11,-1.9,6,6,'hopper']],
  clockwork_row:[[-12,1,14,2.65,8,6,'mill'],[-20,-1,9,2.15,7,4,'shed'],
    [25,-1.8,14.7,-2.55,7.6,5.1,'mill'],[33,-2.9,16.2,-2.29,5.2,4.5,'tank']],
  forge_hammers:[[-20,1,-12,.61,8,6,'kiln'],[-10,2,-21,.45,11,4,'shed']],
  ash_market:[[14,-1,-16,-.32,9,4,'shed'],[24,1,-12,-1.1,8,6,'mill'],
    [-24.35,-.87,21.94,1.78,6.8,4.9,'shed']],
  slag_slums:[[-6,1,-21,.24,9,5,'shed'],[-16,-1,-14,.84,7,4,'kiln']],
  proving_grounds:[[-7,.6,14,2.95,10,4,'hopper'],[5,0,17,-2.93,9,3,'shed']],
  // 火口沿东西开采。东侧入料斗，西侧分矿棚，南面只露低檐。
  crater_slope:[[24,3,-9,-1.32,8,7,'hopper'],[22,.6,4,-1.76,10,4,'mill'],
    [-19,1,-8,.91,8,4,'shed'],[7,.2,29,-2.98,11,4,'shed']],
  // 覆管巷西南是连檐修造坊，东北两座回收罐夹着铸件炉。
  doll_alleys:[[-20,-1,8,1.68,10,6,'mill'],[-16,-.7,18,2.55,8,4,'shed'],
    [-6,-1.5,22,3.1,10,6,'mill'],[12,1,-17,-.55,8,6,'tank'],[20,-1,11,-2.01,9,4,'kiln']],
  // 北站上层的料仓、卸货台；南岸是车轮检修棚，正东的轨道通入山腹。
  ore_rails:[[-16,.7,-20,.21,10,7,'hopper'],[-4,1.7,-24,.06,10,4,'shed'],
    [12,.3,-21,-.31,13,6,'mill'],[-12,-1,22,3.03,11,4,'shed']],
  // 泉区西南的冷水塔和烘房沿坡分开，东北侧热罐隔着旅店取水。
  geothermal_springs:[[-22,-.6,17,2.26,8,5,'tank'],[-12,-1.7,25,2.91,11,4,'shed'],
    [24,2.8,-17,-.86,9,7,'tank'],[-6,.4,-24,.09,10,4,'mill']],
  // 闸楼外为永夜，窑场、配煤棚均退至沟西。
  lava_gate:[[-14,2.4,-22,.42,9,8,'kiln'],[-22,1,-12,.96,8,5,'hopper'],
    [-21,-1,11,1.9,8,4,'shed'],[-10,-.4,25,2.68,10,5,'kiln']]
}

// 复用建筑批次的生命周期，单个近景在独立包围盒内合批，远山和地床不进组。
function separate(k,ctx,id,cutKind,draw,lightId,bridgeSupport){
  if(typeof ctx.motion!=='function')return draw(k)
  ctx.motion({id:ctx.id+'/'+id,pivot:[0,0,0],draw:raw=>draw(studio(raw,ctx)),
    update(group){
      if(group.userData.cutKind===cutKind)return
      group.userData.cutKind=cutKind
      if(lightId)group.userData.lightId=ctx.id+'.'+lightId
      if(bridgeSupport)group.userData.bridgeSupport=bridgeSupport
    }})
}

function outbuilding(k,base,[x,y,z,yaw,w,h,kind]){
  const depth=kind==='tank'?5.3:kind==='mill'?6.5:4.8
  const slab=y-base+4.6
  k.at(x,y,z,()=>{
    k.box('strataRock',0,-slab*.5-.13,.38,w+.91,slab,depth+2)
    k.box('plate',0,-.15,.63,w+1.21,.34,depth+2.67)
    const front=depth*.5
    for(const s of sides){
      k.box('cast',s*w*.43,-slab*.5,front+1.42,.38,slab,.29)
      k.rod('axle',[s*w*.43,-1.47,front+1.44],[s*w*.43,-.18,front+1.97],.11)
    }
    if(kind==='kiln'){
      furnaceBank(k,w,h,1+(w>=9?1:0))
      return
    }
    if(kind==='tank'){
      // 铜箍蓄压罐，短罐的出水管插进长罐侧壁。
      for(const s of sides){
        const u=w*.235*s,r=w*(s<0?.194:.162),t=s<0?h:h*.68
        k.cylinder(s<0?'patina':'cast',u,t/2,0,r,r,t,12)
        k.vault('axle',u,t,0,r,r*.41)
        for(const v of [.19,t*.7,t])k.cylinder('cast',u,v,0,r+.09,r+.09,.21,12)
        k.cylinder('pipe',u,t+.68,0,.2,.28,1.62,8)
        flume(k,[u,1.1,r*.8],[u,1.1,front+.4],.21)
      }
      flume(k,[-w*.24,1.1,front+.4],[w*.24,1.1,front+.4],.27)
      return
    }
    if(kind==='hopper'){
      for(const s of sides){
        for(const v of [-1.55,1.55])k.box('cast',s*w*.37,h*.5,v,.46,h,.51)
        k.rod('axle',[s*w*.37,.3,1.55],[-s*w*.37,h*.57,1.55],.12)
        k.box('seam',s*w*.21,h*.61,0,.32,h*.53,3.45,0,0,-s*.62)
      }
      k.box('flue',0,h*.84,0,w,h*.32,3.91)
      k.box('axle',0,h,0,w+.29,.29,4.14)
      k.addModel('street.tradeSet.slagPile.m',{x:0,y:h,z:0,w:w*.8,h:1.75,d:3.67,lod:1,lights:false})
      k.box('plate',0,h*.33,1.46,1.97,.31,4,.39)
      return
    }
    const tall=kind==='mill',roof=tall?'roof':'seam'
    k.box(tall?'kiln':'resin',0,h*.5,0,w,h,depth)
    k.box('cast',0,.39,0,w+.16,.74,depth+.11)
    // 锯齿厂房和单坡货棚在轮廓、采光带和装卸口上分开。
    if(tall){
      for(const s of sides){
        k.box(roof,0,h+.54,s*depth*.25,w+.69,.29,depth*.56,.32)
        k.box('patina',0,h+.52,(s-1)*depth*.25,w,.94,.23)
        for(const side of sides){
          // 两个锯齿山墙分别封口，檐板下的黑缝止于采光带。
          for(let j=0;j<4;j++){
            const rise=(4-j)*.26
            k.box('flue',side*(w*.5-.09),h+rise*.5-.02,(s-1)*depth*.25+(j+.5)*depth/8,.16,rise,depth*.126)
          }
        }
      }
      k.cylinder('flue',-w*.32,h+1,-1.6,.55,.74,4,9)
      k.cylinder('cast',-w*.32,h+3,-1.6,.73,.73,.43,9)
    }else{
      k.box(roof,0,h+.16,0,w+.68,.39,depth+1.13,.136)
      k.box('flue',0,h-.08,0,w-.06,.48,depth-.05,.136)
    }
    const door=tall?w*.22:-w*.19
    k.box('flue',door,1.29,front,w*.34,2.61,.18)
    k.box('cast',door,2.69,front+.54,w*.41,.18,1.45,.16)
    for(const s of sides){
      k.box('axle',door+s*w*.16,1.3,front+.11,.16,2.58,.19)
      k.box('cast',s*w*.47,h*.49,front,.2,h,.32)
    }
    const pane=tall?w*.39:-w*.4
    k.box('cast',-door,tall?h*.68:1.86,front,Math.abs(pane),1.28,.23)
    for(let i=-1;i<=1;i++)k.box(tall?'patina':'axle',-door+i*pane*.32,tall?h*.68:1.86,front+.14,w*.106,.94,.08)
    k.box('resin',-door,.52,front+.74,1.48,1.02,1.1)
    for(const s of sides)k.box('cast',-door+s*.51,.53,front+.74,.11,1.09,1.16)
  },yaw)
}

// 沿厂墙出管，折点竖支架，长跨加斜托。每段独立让视，管座不悬空。
function conduit(k,ctx,id,base,points,r=.25,wet=false){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    separate(k,ctx,id+'/'+i,'lot',g=>{
      flume(g,a,b,r)
      const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)
      const n=Math.max(1,Math.ceil(length/6.8))
      if(wet)g.rod('patina',a.map((v,j)=>j===1?v+.45:v),b.map((v,j)=>j===1?v+.45:v),.14)
      if(length<.2)return
      for(let j=i===1?0:1;j<=n;j++){
        const t=j/n,x=a[0]+dx*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+dz*t
        const drop=y-base+3.6
        g.at(x,y,z,()=>{
          g.box('cast',0,-drop*.5,0,.32,drop,.41)
          g.box('axle',0,-r-.12,0,1.15,.24,.39)
          g.rod('cast',[0,-1.85,0],[0,-r,(j?-1:1)*Math.min(1.64,length/n*.8)],.105)
          g.cylinder('cast',0,0,0,r*1.31,r*1.31,.26,8)
        },Math.atan2(dx,dz))
      }
    })
  }
}

function industrialEdge(k,ctx,key,base){
  for(const [i,site] of worksites[key].entries())separate(k,ctx,'works/'+i,'lot',g=>outbuilding(g,base,site))
  const pipe=(id,pts,r,wet)=>conduit(k,ctx,id,base,pts,r,wet)
  switch(key){
    case 'blacksmoke':
      pipe('coke',[[-13,1,9],[-16,1,14],[-8,-.3,21]],.36)
      pipe('retort',[[-11,4,-9],[-8,4,-9],[-8,4,-5]],.4)
      pipe('brew',[[10,3,-15],[9,3,-10]],.27,true)
      pipe('charge',[[16,4,11],[16,4,6],[16,4,3.25]],.26)
      break
    case 'crater_slope':
      pipe('wash',[[17,5.3,-8],[21,5.3,-8],[24,5.3,-9],[22,2.4,4],[14.5,2.4,12]],.34)
      pipe('sort',[[-14,2,0],[-19,2.2,-8]],.19)
      pipe('winch',[[12,.9,19],[13,.9,26],[7,1.4,29]],.24)
      break
    case 'doll_alleys':
      pipe('condense',[[7,1.54,-8],[12,2.1,-12],[12,2.1,-17]],.28,true)
      pipe('return',[[-10,-.42,1],[-17,.8,5],[-20,.8,8],[-16,.8,18],[-6,-.4,22]],.26)
      pipe('supply',[[8,-.5,9],[13,.7,12],[20,.7,11]],.36)
      break
    case 'geothermal_springs':
      pipe('brine',[[-15,-3.8,16],[-19,.5,18],[-22,.5,17],[-18,-.6,21],[-12,-.6,25]],.34,true)
      pipe('inlet',[[18,2,-9],[22,3.9,-12],[24,3.9,-17]],.3,true)
      pipe('laundry',[[-10,.83,-16],[-9,1.5,-21],[-6,1.5,-24]],.23)
      break
    case 'ore_rails':
      pipe('hoist',[[-14,.85,-12],[-16,2,-20],[-4,2.6,-24],[12,2.6,-21],[17,2.6,-13]],.38)
      pipe('repair',[[-10,-.6,13],[-12,.46,22]],.19)
      break
    case 'lava_gate':
      pipe('coal',[[-11,1.8,-13],[-14,3.9,-22],[-22,3.9,-12]],.42)
      pipe('stoke',[[-16,-2,13],[-21,.41,11],[-19,.9,22],[-10,.9,25]],.34)
      break
    default:{
      // 其余厂区就近从背街屋基接支管，不跨越本区出城道路。
      const [a,b]=worksites[key]
      const point=([x,y,z])=>[x,y+1.2,z]
      const taps={
        basalt_upper:[-12,-.5,12],axis_precinct:[-15,-.6,14],seven_works:[16,1,-10],
        glass_quarter:[-12,2,8],clockwork_row:[-5,0,10],
        forge_hammers:[-14,1,-8],ash_market:[7,1,-10],slag_slums:[-2,.8,-13],proving_grounds:[-5,.6,8]
      }
      pipe('branch',[taps[key],point(a),point(b)])
    }
  }
}

function furnaceBank(k,span,h,stacks){
  // 窑室后墙咬入石座，顶面出烟道，窄窗沿走台间歇透光。
  k.box('kiln',0,1.48,0,span,3.4,4.3)
  k.box('roof',0,3.32,0,span+.41,.38,4.68)
  k.box('cast',0,.67,2.25,span+.3,.24,.66)
  for(const s of sides){
    k.box('cast',s*span*.43,1.59,2.17,.27,3.25,.39)
    k.box('flue',s*span*.21,1.93,2.18,span*.32,1.37,.19)
    for(const u of [-1,0,1])
      k.box(u===s?'axle':'hotMetal',s*span*.21+u*.58,1.93,2.3,.35,.98,.07)
  }
  for(let i=0;i<stacks;i++){
    const x=(i-(stacks-1)*.5)*1.85,r=i?.48:.73,shaft=h-i*1.42
    k.cylinder(i?'flue':'kiln',x,3.38+shaft*.5,-.56,r,r*1.33,shaft,9)
    for(const y of [3.59,3.24+shaft*.67,3.3+shaft])
      k.cylinder('cast',x,y,-.56,r*1.36,r*1.36,.29,9)
  }
}


// 公共矿灯在上端。下端扶手用带檐矮灯，入口旁的检修灯要落在实际街面上。
function shiftLights(k,ctx,d){
  const lit=[]
  const near=(p,q,r)=>Math.abs(p.y-q.y)<1.65&&Math.hypot(p.x-q.x,p.z-q.z)<r
  function lamp(id,p,surface,drop,kind='wall'){
    lit.push(p)
    emitLight(ctx,{id,kind,surface,position:[p.x,p.y+drop,p.z],drop,distance:6.1,color:0xffc27c})
  }
  for(const [i,{asset,at}] of d.framing.entries()){
    if(!asset.startsWith('street.streetLight.'))continue
    const s=d.surfaces.find(s=>Math.abs(s.elevation.y-at.y)<.1&&onSurface(s,at))
    if(s)lamp('post'+i,at,s.id,asset.endsWith('minerLamp')?2.24:asset.endsWith('boundaryPost')?1.361:2.953)
  }
  for(const c of d.connections){
    if(!c.steps)continue
    const start=c.from.at.y<c.to.at.y
    const pts=c.steps.anchors,p=start?pts[0]:pts.at(-1),b=start?pts[1]:pts.at(-2)
    const yaw=Math.atan2(b.x-p.x,b.z-p.z)
    for(const sign of sides){
      const side=sign*(c.width*.5-.05)
      const q={x:(p.x+b.x)*.5+side*Math.cos(yaw),z:(p.z+b.z)*.5-side*Math.sin(yaw),y:p.y}
      if(lit.some(a=>near(q,a,2.55)))continue
      separate(k,ctx,c.id+'.foot','fixture',g=>{
        g.cylinder('cast',q.x,q.y+.88,q.z,.064,.079,1.95,7)
        put(g,'hazardLamp',q.x,q.y+1.85,q.z,.86)
      },c.id+'.foot')
      lamp(c.id+'.foot',q,(start?c.from:c.to).surface,2.27)
      break
    }
  }
  // 主灯由各处作业台提供，不在玩家出生点自动插一根高灯杆。
}

// 卸车支线自带纵梁、下承台和两端止轮器。枕木均分，末枕不越梁。
function siding(g,len){
  const end=len/2-.29
  g.box('scree',0,-2.42,0,len+.26,4,2.97)
  for(const s of sides){
    g.box('cast',0,-.22,s*.85,len,.46,.31)
    g.box('rivetSteel',0,.19,s*.85,len-.22,.19,.14)
    g.box('resin',s*end,.59,0,.34,.72,2.47)
    for(const t of sides){
      g.rod('cast',[s*end,.83,t*.85],[s*(end-.96),.26,t*.85],.104)
      g.box('cog',s*(end-.18),.71,t*.85,.08,.21,.35)
    }
  }
  const n=Math.ceil(len/.61)
  for(let i=0;i<n;i++)g.box(i%4?'darkWood':'seam',(i+.5)*len/n-len/2,.07,0,.245,.14,2.62)
}

// 南北两岸各五跨，柱脚落入谷床，顶梁贴住厚 .30 的桥板。
function stationBents(k,ctx,base){
  for(const [id,z,left,right,depth] of [['north',-5.47,-20,10,-3.91],['south',6.48,-21,6,4.88]]){
    const w=(right-left)/5
    for(let i=0;i<5;i++)separate(k,ctx,'bent/'+id+i,'lot',g=>{
      const x=left+(i+.5)*w,foot=base-2,p=x-w/2+.34
      for(const u of [z,z+depth]){
        g.box('cast',x,-.53,u,w,.48,.47)
        g.box('seam',x,-.76,u,w,.08,.54)
        g.box('lavaRock',p,foot/2-.33,u,.64,-foot-.66,.76)
        g.box('cast',p,-1.03,u,.8,.81,.94)
        g.rod('axle',[p,-2.32,u],[p+w*.35,-.59,u],.16)
        if(i===4)g.box('lavaRock',x+w/2-.32,foot/2-.33,u,.64,-foot-.66,.76)
      }
      g.box('cast',p,-.54,z+depth/2,.44,.43,Math.abs(depth))
    })
  }
}

// v4。所有可行面、屋基、挡墙及近景已有对应的实体，这里只补岩床、产业设施和管线。
// 砌砖拱券嵌在墙上，出铁口向外伸出，只有炉眼和浇道有亮芯。
function castingArch(g){
  g.box('kiln',0,2.36,-.18,4.31,4.78,.6)
  g.box('flue',0,1.25,.16,2.51,2.46,.18)
  for(const s of sides){
    g.box('lavaRock',s*1.45,.85,.28,.43,1.7,.6)
    g.box('axle',s*1.46,1.67,.3,.61,.2,.7)
    flume(g,[s*1.94,.15,.28],[s*1.94,4.61,.28],.14)
    g.rod('pipe',[s*1.94,3.26,.32],[s*.86,3.26,.32],.13)
    g.ring('cog',s*1.94,1.21,.64,.24,.042)
  }
  for(let j=-6;j<=6;j++){
    const a=j*Math.PI/13
    g.box(j?'kiln':'bone',Math.sin(a)*1.44,1.77+Math.cos(a)*1.44,.29,.341,j?.48:.71,.63,0,0,-a)
  }
  for(let j=-5;j<=5;j++){
    const h=1.5-.037*j*j
    g.box('magma',j*.193,.34+h/2,.269,.2,h,.09)
    g.box('amber',j*.19,.48+h*.28,.331,.18,h*.56,.047)
    g.box('cast',j*.19,2.43-.017*j*j,.39,.059,1.24,.12)
  }
  g.box('cast',0,1.98,.51,2.22,.18,.19)
  g.box('cast',0,3.83,.43,4.64,.29,1.21)
  for(let j=-4;j<=4;j++){
    g.box('axle',j*.49,4.21,.95,.056,.68,.057)
    g.ball('cog',j*.49,3.84,1.05,.063,.063,.04)
  }
  g.box('axle',0,4.54,.95,4.51,.067,.065)
  // 槽底由两座低墩托住，出口垂直落入锭模。
  for(const z of [.55,1.51])g.box('lavaRock',0,.24,z,.89,.54,.49)
  g.box('flue',0,.56,1,.98,.21,1.74,.16)
  for(const s of sides)g.box('cast',s*.45,.69,1,.16,.34,1.76,.16)
  g.box('amber',0,.69,1,.56,.07,1.78,.16)
  g.box('amber',0,.44,1.88,.35,.31,.08)
  g.box('cast',0,.14,1.98,2.39,.27,.56)
  for(const s of [-1,0,1])g.box(s?'magma':'amber',s*.77,.28,1.98,.63,.042,.32)
  put(g,'tongs',1.36,.06,1.31,.92,.39)
}

function industrialValley(k,ctx){
  const d=ctx.districtLayout,key=d.id.split('.').at(-1)
  const elevations=Object.fromEntries(d.surfaces.map(s=>[s.id.split('.').at(-1),s.elevation.y]))
  const base=Math.min(...d.bands)-2.4
  industrialEdge(k,ctx,key,base)
  shiftLights(k,ctx,d)
  const keyLight=(id,x,drop,z,color=0xffc181,power=1.29)=>{
    emitLight(ctx,{id,kind:'wall',surface:d.spawn.surface,position:[x,d.spawn.at.y+drop,z],
      main:true,drop,color,distance:7.8,intensity:power})
  }
  const lot=(tag,draw)=>separate(k,ctx,tag,'lot',draw)
  const fixture=(tag,draw)=>separate(k,ctx,tag,'fixture',draw)
  const model=(id,x,y,z,yaw=0,opts={})=>{
    const draw=g=>g.addModel(id,{x,y,z,yaw,lights:false,...opts})
    if(id.startsWith('arch.')||id.includes('bookStall')||id.includes('clockPillar')||id.includes('slagPile'))lot(id+'/'+x+'/'+z,draw)
    else draw(k)
  }
  const steel=(x,y,z,h,r)=>model('arch.chimneyStack.ironTriple.h12',x,y,z,0,{w:r,h,d:r})
  const shoulder=(x,z,w,h,form='boulder',yaw=x*.32)=>lot('spur/'+x+'/'+z,g=>{
    // 散石堆低而宽，断崖向谷心露出斜层理。玄武岩柱只作采样台的露头。
    const face=['ledge','convex','overhang'].includes(form)
    const id=face?'nature.cliffFace.'+form+'.h12':'nature.rockSet.'+form+'.m'
    const rubble=form==='rubble',height=rubble?Math.min(h,w*.33):h
    const depth=w*(face ? .46 : rubble ? .74 : .62)
    g.addModel(id,{x,y:face?base+height:base-.81,z,yaw,w,d:depth,
      h:height+.81,lights:false,remap:{granite:'strataRock',basalt:'blackwellShale',moss:'soot',lichenRock:'blackwellShale'}})
  })
  // 地床已连续覆盖台地和屋基，跳过旧的多边形垫柱，只保留悬廊实际支点。
  for(const s of d.surfaces){
    if((s.kind!=='catwalk'&&s.kind!=='roof_walk')||key==='doll_alleys')continue
    const y=s.elevation.y
    for(const [i,p] of s.outline.entries()){
      if(i%2)continue
      lot(s.id+'/brace/'+i,g=>{
        g.box('cast',p.x,(base+y)/2,p.z,.34,y-base,.34)
        g.box('lavaRock',p.x,base+.66,p.z,.75,1.37,.74)
      })
    }
  }
  for(const c of d.connections){
    if(c.kind==='bridge')separate(k,ctx,c.id+'/truss','bridge',g=>girder(g,c))
    if(c.kind==='ramp')girder(k,c)
    if(c.kind==='ramp'&&key!=='axis_precinct')oreLine(k,c)
    if(c.steps)ironStairs(k,c,base)
  }
  for(const {connection} of ctx.roads??[])if(connection){
    viaduct(k,ctx,connection,base)
  }

  switch(key){
    case 'basalt_upper':{
      // 档案台外弧排灰，收灰口避开正中的升降井。
      const apron=elevations.overlook
      culvert(k,apron,[-14.4,8.68],[-5.94,11.48],.42)
      culvert(k,apron,[-5.94,11.48],[-1.58,11.48],.42)
      culvert(k,apron,[1.58,11.48],[3,11.48],.42)
      culvert(k,apron,[3,11.48],[8.84,8.62],.42)
      k.at(-7.13,apron,11.41,g=>{
        g.box('cast',0,.13,0,1.53,.29,.85)
        for(const x of [-.6,.6]){
          g.box('axle',x,.53,0,.123,.94,.16)
          g.cylinder('cog',x,1,0,.106,.122,.113,8)
        }
        g.rod('pipe',[-.77,.85,0],[.77,.85,0],.086)
        g.rod('cast',[0,.03,.47],[0,-2,.47],.24)
        g.ring('cog',0,.41,.42,.23,.038)
      },-.31)
      lot('office/filing',g=>g.at(-10.32,apron,5.88,()=>{
        put(g,'cargoSeal',0,0,0,.96)
        for(let i=0;i<4;i++){
          g.box(i===2?'wine':'linen',.13,.86+i*.105,.02,.81,.098,.51,0,.14*i)
          g.box('axle',.13,.916+i*.105,.02,.08,.016,.55,0,.14*i)
        }
        for(let i=0;i<3;i++)g.rod('bone',[-.64,.83,i*.19-.24],[-.53,1.37,i*.19-.24],.091)
      },.19))
      // 连续柱头随外弧分段转折，柱间特意让出公证所与礼拜堂的门。
      const y=elevations.colonnade
      // 公证所外的候签席和盖章案顺着下层台缘，两个梯口之间留出通路。
      const ledge=elevations.overlook
      lot('arcade/seal',g=>{
        for(const x of [-6.86,-4.68])g.box('cast',x,ledge+.42,4.72,.19,.84,.85)
        g.box('resin',-5.77,ledge+.87,4.72,2.56,.14,1.08)
        put(g,'stampingSet',-6.21,ledge+.94,4.78,.83)
        put(g,'writ',-4.99,ledge+.94,4.75,.61)
        put(g,'beacon',-7.84,ledge,4.45,.8)
      })
      lot('arcade/rest',g=>{
        for(const x of [.89,3.27])g.box('lavaRock',x,ledge+.34,4.76,.36,.67,.79)
        g.box('resin',2.08,ledge+.66,4.76,3.31,.16,.79)
        g.box('cast',2.08,ledge+1.02,4.42,3.26,.69,.11)
        for(const x of [.81,2.08,3.35])g.ring('cog',x,ledge+1.09,4.49,.17,.029)
      })
      // 下台与柱廊之间嵌入公证窗口，朱帘挡灰，暖灯落在印模与递件口上。
      lot('arcade/office',g=>g.at(-4.32,ledge,2.82,()=>{
        g.box('kiln',0,-.15,-.66,9.55,5.43,2.34)
        g.box('resin',0,1.37,.49,8.86,2.36,.21)
        for(const x of [-4.47,-1.32,1.72,4.46]){
          g.box('lavaRock',x,1.62,.56,.31,3.38,.51)
          for(const y of [.39,2.66])g.box('axle',x,y,.57,.47,.27,.6)
        }
        for(const x of [-2.94,.23,3.08]){
          g.box('flue',x,1.66,.63,2.32,1.67,.13)
          for(let j=-2;j<=2;j++){
            g.box(x<1?'bone':'patina',x+j*.39,1.76,.72,.34,1.19,.07)
            g.box('resin',x+j*.39,1.73,.76,.345,.067,.04)
          }
          g.box('axle',x,.92,.78,2.68,.15,.57)
        }
        for(let i=-6;i<=6;i++){
          const mat=i%3?'wine':'linen'
          g.box(mat,i*.76,3.14,1.01,.772,.17,2.68,.27)
          g.box(mat,i*.76,2.63,2.29,.76,.34,.12)
          g.box('cog',i*.76,2.49,2.36,.76,.048,.042)
        }
        for(const s of sides){
          g.box('resin',s*4.35,1.4,2.14,.14,2.8,.14)
          g.rod('cog',[s*4.35,1.98,2.14],[s*4.35,3.16,.93],.075)
        }
        put(g,'sealPress',.81,.01,1.96,1.04)
        put(g,'registerSafe',2.58,0,1.19,.95)
        put(g,'hazardLamp',-.08,.95,.83,.94)
      }))
      emitLight(ctx,{id:'seal',kind:'wall',surface:d.spawn.surface,position:[-4.36,1.92,4.71],
        drop:1.92,distance:7.8,main:true,color:0xffc57b,intensity:1.42})
      // 站席铺铜边木踏板。队列在长凳前转折后结束，不占用东阶和井口。
      k.at(-4.1,ledge,5.88,()=>{
        for(let j=-11;j<=11;j++)k.box(j%3?'resin':'darkWood',j*.345,.017,0,.333,.034,1.44)
        for(const z of [-.74,.74])k.box('axle',0,.023,z,8.09,.05,.06)
      })
      lot('arcade/wait',g=>{
        const q=[[.51,6.41],[2.49,6.41],[4.27,6.41],[4.27,5.12]]
        for(const [i,[x,z]] of q.entries()){
          g.cylinder('cast',x,.52,z,.062,.091,1.04,8)
          g.cylinder('axle',x,.084,z,.16,.21,.19,8)
          g.ball('cog',x,1.1,z,.112,.12,.112)
          if(!i)continue
          const [u,v]=q[i-1]
          const mid=[(x+u)/2,.74,(z+v)/2]
          g.rod('wine',[x,.99,z],mid,.045)
          g.rod('wine',mid,[u,.99,v],.045)
        }
        g.box('resin',2.56,1.16,4.52,1.23,.91,.14)
        g.box('linen',2.57,1.17,4.61,.94,.68,.068)
        for(let j=0;j<4;j++)g.box('flue',2.49,1.36-j*.11,4.66,.49+.07*Math.sin(j),.034,.03)
      })
      lot('arcade/banners',g=>{
        for(const x of [-6.21,.37]){
          g.box('wine',x,4.74,1.19,1.16,2.34,.081)
          g.rod('cast',[x,5.91,.45],[x,5.91,1.27],.093)
          g.rod('pipe',[x-.72,5.92,1.21],[x+.72,5.92,1.21],.06)
          g.ring('cog',x,4.79,1.26,.39,.052)
          g.box('bone',x,4.79,1.28,.35,.35,.09,0,0,.78)
          g.box('cog',x,3.76,1.26,1.18,.065,.047)
        }
      })
      // 公示栏的底座兼作填单案。上半部按视线让开，铜包角和待签的卷宗留在案上。
      k.at(-4.13,apron,10.48,g=>{
        g.box('cast',0,-.13,0,4.31,.36,.83)
        for(const x of [-1.81,0,1.81]){
          g.box('cast',x,.39,0,.19,.79,.68)
          g.box('lavaRock',x,.12,0,.49,.24,.8)
        }
        g.box('resin',0,.81,0,4.27,.14,.72)
        g.box('pipe',0,.82,.36,4.31,.093,.063)
        for(const x of [-1.42,-.86,.19,1.27]){
          g.box('linen',x,.904,.02,.44,.044,.51,0,.12*x)
          for(let i=-1;i<=1;i++)g.box('flue',x,.931,i*.076,.27,.009,.018)
          g.cylinder('wine',x+.1,.952,.17,.062,.062,.044,8)
        }
      })
      // 从签章窗口到升降口的铆接踏板，跟着平台折边转向。
      for(let i=0;i<8;i++){
        const x=-1.56+i*.188,z=6.35+i*.61
        k.at(x,apron,z,g=>{
          g.box('cast',0,.008,0,1.95,.026,.624)
          for(const s of sides){
            g.box('pipe',s*.79,.025,0,.051,.018,.63)
            g.cylinder('cog',s*.89,.028,.21,.047,.052,.03,6)
          }
        },.3)
      }
      lot('arcade/orders',g=>{
        for(const x of [-6.18,-2.09])g.box('cast',x,.63,10.35,.19,1.27,.19)
        for(const h of [.32,1.11])g.box('axle',-4.13,h,10.35,4.26,.14,.12)
        for(const x of [-5.46,-4.12,-2.92]){
          g.box('resin',x,.76,10.35,1.18,.83,.09)
          g.box('linen',x,.77,10.28,.68,.56,.06,0,0,x*.062)
          for(let i=0;i<3;i++)g.box('flue',x,.68+i*.09,10.24,.37,.03,.025)
        }
      })
      // 沿石缘排放，远离公证所门口与转梯。
      lot('arcade/courier',g=>g.at(-14.49,ledge,3.03,()=>{
        put(g,'registerSafe',-1.16,0,0,.91)
        put(g,'cargoSeal',.01,0,.15,.84)
        put(g,'writ',-1.15,1.52,0,.77)
      },.04))
      // 从看台转身正见悬在矿谷里的升降楼，预留净宽 2.5 米的井道。
      lot('arcade/liftHouse',g=>outbuilding(g,base,[6.92,-1.2,15.1,-2.88,7,5.31,'mill']))
      lot('arcade/records',g=>outbuilding(g,base,[-5.11,-1.4,16.74,2.91,5.13,5.32,'shed']))
      const line=[[-9,-2],[-6,-.2],[-2.9,.45],[.2,.45],[3.3,.45],[10,.45],[13,-.9],[15,-2.75]]
      for(const [i,[x,z]] of line.entries()){
        lot('arcade/'+i,g=>{
          const radius=(i===0||i===line.length-1) ? .61 : .41
          g.cylinder(i%3===1?'cast':'lavaRock',x,y+2.2,z,radius,radius+.12,4.4,i%2?8:6)
          for(const h of [.2,3.96,4.35])g.cylinder(h===3.96?'cog':'cast',x,y+h,z,.68,.65,.22,6)
          const next=line[i+1]
          if(next) {
            g.rod('lavaRock',[x,y+4.51,z],[next[0],y+4.51,next[1]],.36)
            g.rod('pipe',[x,y+4.8,z],[next[0],y+4.8,next[1]],.09)
          }
        })
      }
      shoulder(-18,11,8,5,'rubble')
      shoulder(8,14,6,3)
      shoulder(23,-12,11,10,'convex',-1.23)
      shoulder(-9,-18,7,12,'ledge',.33)
      // 工业区的烟帽从低于上城的谷地露出。
      steel(15,base-8,24,16,4)
      model('arch.chimneyStack.coolingTower.h12',24,base-6,21,0,{h:11,w:7,d:7})
      break
    }
    case 'axis_precinct':{
      const y=elevations.dial
      // 校准轴心的双立尺，让开正中游行阶。左案用金属样片，右案试转摆锤。
      for(const s of sides)lot('dial/trial/'+s,g=>g.at(s*8.87,y,4.38,()=>{
        g.box('kiln',0,.42,-.27,2.42,1.64,1.55)
        g.box('resin',0,1.22,0,2.56,.14,1.44)
        g.box('cast',s*.76,2.66,-.31,.18,3.12,.21)
        g.box('axle',s*.08,4.1,-.27,1.84,.19,.23)
        g.rod('pipe',[s*.76,3.29,-.29],[s*.11,4.1,-.29],.08)
        if(s<0){
          put(g,'caliper',.19,1.33,.25,1)
          put(g,'gaugePins',-.24,1.31,-.11,.86)
          g.rod('cast',[.36,4,-.26],[.36,3.33,-.26],.056)
          g.ball('amber',.36,3.19,-.26,.28,.39,.28)
        }else{
          g.rod('cog',[-.44,4,-.24],[-.56,1.91,.16],.038)
          g.ball('axle',-.56,1.99,.16,.34,.34,.34)
          put(g,'blueprint',.34,1.34,.29,.63)
        }
      }))
      // 两处歇脚台旁，壁灯从台沿向内挑，灯腹下方留空，照见连续踏鼻。
      for(const [side,z,h] of [[-1,1.83,1.5],[1,-2.29,3]]){
        const x=side*3.27,id='procession/'+side
        separate(k,ctx,id,'fixture',g=>{
          g.box('kiln',x,h-.46,z,.67,1.59,.89)
          g.box('cast',x,h+.32,z,.81,.18,1.03)
          g.cylinder('cast',x,h+1.66,z,.093,.16,2.66,8)
          g.rod('cog',[x,h+1.82,z],[side*2.68,h+2.94,z],.064)
          g.rod('pipe',[x,h+2.94,z],[side*2.04,h+2.94,z],.083)
          g.cylinder('cast',side*2.14,h+2.83,z,.16,.45,.24,8)
          g.cylinder('amber',side*2.14,h+2.44,z,.31,.22,.59,8)
          for(const t of sides)g.rod('axle',[side*2.14,h+2.75,z+t*.31],[side*2.14,h+2.14,z+t*.23],.036)
          g.ring('cog',side*2.14,h+2.13,z,.24,.052,tau/4)
        },id)
        emitLight(ctx,{id,kind:'lamp',surface:d.spawn.surface,position:[side*2.14,h+2.44,z],
          target:{x:0,y:h-.44,z:z+1.6},distance:7.6,drop:2.88,color:0xffc777,priority:side<0,main:side<0})
      }
      keyLight('plumb',-8.51,3.12,5.12)
      lot('dial/rotor',g=>{
        g.box('lavaRock',-11.74,-1,-1.04,7.94,5.76,2.13)
        g.box('kiln',-11.74,2.64,-1.03,7.95,3.44,2.13)
        g.box('cast',-11.74,4.41,-1.03,8.21,.25,2.31)
        gear(g,-10.69,2.37,.09,1.41)
        gear(g,-13.1,2.26,.09,.98,12,0,'pipe')
      })
      for(const side of sides){
        k.at(side*8,y,7.4,()=>{
          k.ring('axle',0,.022,0,1.68,.08,tau/4)
          for(let j=0;j<12;j++){
            const a=j*tau/12
            k.box('cog',Math.sin(a)*1.87,.027,Math.cos(a)*1.87,.42,.045,.38,0,a)
          }
        })
        lot('axle/'+side,g=>{
          g.box('lavaRock',side*4.28,y+1.05,4.41,1.3,2.25,1.8)
          gear(g,side*4.28,y+2.16,5.37,1.35,18,.21*side)
        })
        fixture('beacon/'+side,g=>put(g,'beacon',side*5.7,elevations.sanctum,-6.85,1.16))
        flume(k,[side*3.68,elevations.teeth+.37,13],[side*3.68,elevations.teeth+.37,18.6],.19)
      }
      for(const x of [-12,13])shoulder(x,-17,9,9)
      break
    }
    case 'seven_works':{
      // 回水池外的南山脊。崖脚低于谷床，不越过东南角通往黑烟区的高架。
      shoulder(-2,33,18,10.7,'ledge',-.16)
      shoulder(10,30,16,9.7,'convex',.34)
      shoulder(19.2,28,11,8.3,'overhang',.17)
      shoulder(6,26,12,7.9,'boulder',-.41)
      // 炉门旁一条短轨卸煤，另一侧泄水。盖沟过路，末端在回水罐旁转至值守台。
      culvert(k,0,[-10.12,1.69],[-3.36,1.69],.73,true)
      // 短轨末端沿西厂房设落煤斗与链轮，钢板补在车轮碾过的口部。
      for(let j=0;j<3;j++){
        const x=-11.85+j*.68
        k.box(j===1?'resin':'cast',x,.011,2.01,.66,.029,2.79)
        for(const s of sides)k.cylinder('axle',x,.031,2.01+s*1.21,.07,.07,.027,8)
      }
      fixture('yard/load',g=>g.at(-11.67,0,.86,()=>{
        for(const s of sides){
          g.box('cast',s*.93,.92,0,.14,1.87,.16)
          g.rod('axle',[s*.93,.48,0],[s*.93,1.27,.74],.066)
        }
        g.box('cast',0,1.17,.24,2.16,.16,1.24)
        g.cylinder('patina',0,1.78,.19,1.05,.42,1.09,8)
        g.ring('axle',0,2.35,.19,1.04,.074,tau/4)
        for(let j=0;j<9;j++){
          const h=j%2?.32:.24
          g.ball('slag',.66*Math.cos(j*2.39),2.33,.22+.63*Math.sin(j*2.39),.36,h,.29)
        }
        g.box('flue',.79,1.04,.61,1.62,.14,.63,0,0,-.36)
        gear(g,-.47,.81,.92,.47,12)
      }))
      culvert(k,0,[-10.2,4.08],[-7.18,4.52],.46)
      culvert(k,0,[-7.18,4.52],[-4.11,4.52],.46)
      culvert(k,0,[-4.11,4.52],[.62,4.51],.46)
      for(const x of [-7.18,-4.11]){
        k.box('flue',x,.017,4.77,.71,.05,.41)
        flume(k,[x,.56,5.41],[x,.56,4.81],.109)
        flume(k,[x,.56,4.81],[x,.09,4.81],.109)
      }
      fixture('yard/coal',g=>g.at(-4.46,.15,1.69,()=>{
        put(g,'freightCart',0,0,0,.78)
        for(const s of sides){
          g.box('seam',0,.48,s*.38,1.51,.16,.05)
          for(const x of [-.51,.51])g.ring('axle',x,.071,s*.47,.172,.036)
          g.rod('axle',[.61,.47,s*.34],[1.03,.74,s*.34],.044)
        }
        g.rod('resin',[1.03,.74,-.36],[1.03,.74,.36],.052)
      }))
      stokers(k,ctx,-5.93,1.92)
      // 沟外包住桥腹，轨道在炉棚外侧止挡。
      k.at(-9.9,0,1.69,g=>{
        g.box('resin',0,.18,0,.21,.36,1.13)
        for(const s of sides)g.rod('cast',[0,.32,s*.33],[.41,.04,s*.33],.064)
      })
      k.at(-3.14,0,5.02,g=>{
        g.box('resin',0,-.31,0,1.54,.6,.26)
        for(const x of [-.61,.61]){
          g.box('cast',x,.26,0,.14,1.49,.21)
          g.box('cog',x,.92,0,.17,.092,.26)
        }
        g.rod('pipe',[-.65,.71,0],[.65,.71,0],.098)
        g.rod('cast',[0,-.16,0],[0,-.16,.55],.17)
        g.rod('cast',[0,-.16,.55],[0,-2.61,.55],.17)
      })
      fixture('yard/rake',g=>{
        g.rod('axle',[-6.34,.69,2.16],[-4.94,1.21,.57],.044)
        g.rod('cast',[-4.94,1.21,.57],[-5.04,1.47,.42],.058)
        g.rod('pipe',[-5.04,1.47,.42],[-5.18,1.42,.46],.059)
      })
      stokers(k,ctx,-9.15,4.24,true)
      lot('yard/check',g=>g.at(-9.67,0,5.13,()=>{
        g.box('cast',0,.75,0,.16,1.51,.19)
        g.box('patina',0,1.24,0,.73,.84,.22)
        g.rod('cog',[0,1.35,0],[0,1.35,-.17],.31)
        g.rod('bone',[0,1.35,-.16],[0,1.35,-.19],.25)
        g.rod('wine',[0,1.35,-.2],[.15,1.44,-.2],.027)
        flume(g,[0,.58,0],[1.23,.58,0],.094)
        flume(g,[0,.12,-.92],[0,.65,0],.101)
      },.15))
      fixture('yard/stop',g=>{
        for(const x of [-2.33,-.26]){
          g.box('cast',x,.48,4.94,.16,1.1,.21)
          g.cylinder('axle',x,1.02,4.94,.14,.16,.11,8)
        }
        flume(g,[-2.33,.91,4.94],[-.26,.91,4.94],.085)
        for(let j=0;j<3;j++){
          const x=-2.01+j*.31
          g.rod('axle',[x,1.19,4.94],[x+.25,.03,4.67],.049)
          g.rod('cast',[x+.25,.09,4.67],[x+.34,.17,4.61],.048)
        }
      })
      const y=elevations.yard
      // 吹扫锅炉并排装在北墙，南边热井有一根回水管接入化验室。
      lot('yard/pressure',g=>g.at(-6.24,y,-.91,()=>{
        g.box('kiln',0,-2.16,-.67,6.46,4.3,4.13)
        g.box('kiln',0,2.11,-1.79,6.43,4.27,.49)
        g.box('roof',0,4.35,-.34,6.92,.25,4.41,.12)
        for(const s of sides){
          g.box('cast',s*3.03,2.12,1.14,.29,4.25,.28)
          g.rod('axle',[s*3.03,3.28,1.14],[s*2.03,4.12,1.14],.11)
        }
        for(const j of [-1,0,1]){
          const x=j*1.88
          g.rod(j?'patina':'pipe',[x,1.51,-1.79],[x,1.51,.79],.89)
          for(const z of [-.94,.54,.86])g.rod('cast',[x,1.51,z-.09],[x,1.51,z+.09],.94)
          for(const z of [.97,1.05])g.rod(z<1?'axle':'flue',[x,1.51,z-.05],[x,1.51,z+.05],z<1?.73:.62)
          for(let i=-2;i<=2;i++)g.box(j===-1?'amber':'magma',x+i*.17,1.43,1.13,.094,.68-.081*i*i,.07)
          g.rod('pipe',[x,2.14,.16],[x,3.36,.16],.18)
          g.rod('cast',[x,2.79,.17],[x,2.79,.54],.32)
          g.rod('bone',[x,2.79,.52],[x,2.79,.59],.247)
          g.rod('oxide',[x,2.79,.61],[x+j*.16,2.89,.61],.029)
          g.box('cast',x,.32,.13,1.59,.65,2.04)
        }
        flume(g,[-3.47,3.46,.16],[3.1,3.46,.16],.23)
        flume(g,[-3.34,3.46,.16],[-3.34,3.46,-2.4],.23)
      }))
      emitLight(ctx,{id:'pressure',kind:'fire',surface:d.spawn.surface,position:[-7.66,1.6,.94],drop:1.6,
        color:0xff893c,distance:7.1,main:true,intensity:1.35})
      lot('yard/return',g=>{
        g.box('kiln',-5.45,-3.38,7.1,6.44,6.51,3.75)
        for(const x of [-7.18,-4.11]){
          g.cylinder('patina',x,.47,6.83,1.28,1.41,1.45,10)
          for(const h of [.11,1.18])g.cylinder('cast',x,h,6.83,1.39,1.39,.18,10)
          g.vault('axle',x,1.21,6.83,1.31,.57)
          g.cylinder('pipe',x,2.14,6.83,.25,.33,.96,8)
          flume(g,[x,2.43,6.83],[x,2.43,9.14],.23)
          flume(g,[x,2.43,9.14],[x,-2.37,9.14],.23)
          gear(g,x,.72,5.52,.43,11)
        }
        flume(g,[-7.18,.55,5.41],[-4.11,.55,5.41],.11)
      })
      steam(k,ctx,'bleeder',-8.59,3.54,-.75,.68)
      lot('yard/assay',g=>{
        put(g,'workbench',-10.49,y,4.91,.91,-.84)
        put(g,'ingots',-11.95,y,5.21,.93,.32)
      })
      lot('sump/moulds',g=>{
        put(g,'moldRack',-6.86,elevations.sump,15.42,.92,2.79)
        put(g,'sootTrough',-4.13,elevations.sump,12.67,.88,3.19)
      })
      steel(19,base,6.6,15,4.2)
      model('arch.chimneyStack.coolingTower.h12',-21,base,-5,0,{h:11,w:6,d:6})
      lot('sump/frame',g=>{
        g.addModel('arch.liftShaft.mineHeadframe.h12',{x:12,y:elevations.sump,z:8.6,h:10,w:5,d:6,lights:false})
        for(const x of [11,13])chain(g,x,y+5.3,9.5,6.7)
      })
      put(k,'freightCart',-17,elevations.sump+.83,18.29,.78,tau/4)
      for(const x of [-6,0])model('street.drainage.heatGrate',x,elevations.sump+.02,13,0,{w:2.31,d:.91})
      steam(k,ctx,'lab',-6,elevations.sump,13,.68)
      shoulder(5,-17,10,7)
      break
    }
    case 'glass_quarter':{
      // 热窑外的小件修口台与成品护栏。吹管由火口伸到剪口钳。
      fixture('lehr/shears',g=>g.at(-7.1,0,-.49,()=>{
        g.box('cast',0,.38,0,.49,.76,.51)
        g.cylinder('axle',0,.81,0,.46,.31,.13,10)
        for(const s of sides)g.rod('cast',[s*.23,.89,.18],[-s*.14,1,-.23],.037)
        g.ball('opal',0,1.04,-.18,.16,.18,.14)
      }))
      fixture('lehr/rail',g=>{
        for(const x of [.34,2.53,4.72,6.91]){
          g.box('patina',x,.4,1.93,.108,.82,.12)
          g.ball('cog',x,.86,1.93,.112,.106,.106)
        }
        for(const h of [.23,.73])g.rod('axle',[.34,h,1.93],[6.91,h,1.93],.054)
        for(let i=0;i<4;i++){
          const x=3.05+i*.38
          g.rod('cog',[x,.75,1.93],[x,.54,1.93],.025)
          g.ball(i%2?'mist':'opal',x,.48,1.93,.119,.16,.12)
        }
      })
      culvert(k,0,[.12,1.61],[7.69,1.61],.24)
      const y=elevations.anneal
      // 炉门前吹灯泡。细长吹管横挑玻璃料，冷却架上按尺寸倒挂成品。
      lot('lehr/blowing',g=>g.at(-3.01,0,-1.91,()=>{
        put(g,'hotBench',0,0,0,1)
        g.rod('axle',[-1.44,1.64,.08],[1.58,1.28,.66],.058)
        g.ball('amber',1.69,1.26,.68,.39,.29,.29)
        for(const x of [-2.67,-1.11])g.box('patina',x,1.27,.08,.091,2.54,.14)
        g.box('pipe',-1.89,2.5,.08,1.82,.1,.17)
        for(let i=0;i<4;i++){
          const x=-2.49+i*.39,h=1.94+.14*Math.sin(i*2)
          g.rod('pipe',[x,2.54,.08],[x,h,.08],.028)
          g.ball(i%2?'opal':'mist',x,h,.08,.174,.257,.18)
        }
        put(g,'coolingShelf',-1.91,0,.04,.84)
      }))
      keyLight('glass',-1.39,1.53,-.69,0xff9c5d,1.49)
      lot('lehr/return',g=>outbuilding(g,base,[4.85,.1,4.67,3,5.5,3.36,'tank']))
      for(let i=0;i<5;i++){
        const x=-15+i*4.8,z=i<2?6:7
        lot('lehr/'+i,g=>{
          const skin=['kiln','flue','cast','kiln','patina'][i]
          g.cylinder(skin,x,(y+base)/2,z,2.39,2.76,y-base-.21,12)
          g.cylinder('cast',x,y-.4,z,2.45,2.5,.32,12)
          flume(g,[x,y-.91,z],[x,y-.91,z+3],.34)
          if(i<4)flume(g,[x,y-.91,z],[x+4.8,y-.91,i?7:6],.19)
        })
        if(i>1)put(k,i===3?'moldRack':'ampoules',x,y,z+1.82,.65)
      }
      put(k,'glassSand',17,elevations.quartz,3.4,.82)
      shoulder(-9,-12,14,6)
      break
    }
    case 'blacksmoke':{
      const y=elevations.taphouse
      // 西侧是转运线上等候脱模的铁车，东侧是预热酒罐。桥头留出 3.1 米。
      // 出铁后在酒馆外墙边校直锭钳。两侧的钳工台、锻砧之间留门道。
      lot('stack/straighten',g=>g.at(3.79,y,-9.04,()=>{
        g.box('kiln',0,.36,0,1.38,.72,2.58)
        g.box('cast',0,.75,0,1.51,.16,2.71)
        put(g,'vise',-.31,.84,-.48,.83,-tau/4)
        put(g,'tongs',-.24,.84,.58,.89)
        for(const z of [-1.15,1.15]){
          g.box('axle',.47,1.58,z,.17,2.31,.19)
          g.rod('pipe',[.47,1.81,z],[-.59,2.6,z],.075)
        }
        g.box('cast',-.14,2.67,0,1.56,.16,2.49)
        for(let j=0;j<6;j++){
          const z=j*.32-.79
          g.rod('resin',[.4,.84,z],[.39,1.79+.22*Math.sin(j),z],.073)
          g.box('axle',.39,1.79+.22*Math.sin(j),z,.51,.19,.16)
        }
      }))
      // 散热铁排压进地面，锤架和砧脚分开让视，近墙退场后仍有锻造面。
      for(const z of [-3.89,-9.38]){
        k.box('cast',3.17,y+.02,z,3.84,.046,2.1)
        for(let i=-4;i<=4;i++)k.box('axle',3.19+i*.41,y+.05,z,.17,.035,1.96)
        for(const s of sides)k.box('pipe',3.17,y+.063,z+s*.95,3.82,.042,.057)
      }
      lot('stack/dieRack',g=>g.at(4.74,y,-4.31,()=>{
        g.box('resin',0,.29,0,.74,.58,1.57)
        for(const z of [-.61,0,.61]){
          g.cylinder('cast',0,.82,z,.27,.24,.51,8)
          g.ring('cog',0,1.09,z,.23,.039,tau/4)
        }
        put(g,'tongs',-.37,.4,-.28,.73)
      }))
      lot('stack/hammer',g=>g.at(2.64,y,-3.97,()=>{
        put(g,'anvil',0,0,0,1.12,tau/4)
        g.rod('resin',[-.48,.09,.32],[.19,1.39,.83],.064)
        g.box('axle',.19,1.39,.83,.21,.24,.55,.14,.43,-.14)
      }))
      separate(k,ctx,'stack/smithLamp','fixture',g=>{
        g.rod('pipe',[4.97,2.67,-8.25],[2.34,2.67,-8.25],.075)
        g.rod('cast',[4.92,0,-8.25],[4.92,2.74,-8.25],.084)
        g.cylinder('cast',2.37,2.52,-8.25,.14,.42,.26,8)
        g.cylinder('amber',2.37,2.2,-8.25,.24,.17,.45,8)
        g.ring('cog',2.37,1.97,-8.25,.18,.04,tau/4)
      },'smith')
      emitLight(ctx,{id:'smith',kind:'wall',surface:d.spawn.surface,position:[2.37,2.16,-8.25],
        drop:2.16,distance:7.4,intensity:1.73,color:0xffbf76})
      lot('stack/tap',g=>g.at(3.89,y,-11.97,()=>{
        g.box('kiln',0,.32,0,3.52,.67,1.65)
        for(const x of [-1.12,0,1.12]){
          put(g,'brewer',x,.68,0,1.05)
          g.rod('pipe',[x,2.44,0],[x,3.12,0],.105)
        }
        flume(g,[-1.12,3.12,0],[1.12,3.12,0],.16)
        flume(g,[1.12,3.12,0],[1.12,3.12,1.74],.17)
        g.box('resin',0,.62,.96,3.47,.11,.49)
        put(g,'mugs',-.33,.69,.97,.81)
        gear(g,1.12,2.88,.24,.36,10)
      }))
      lot('stack/ingotTruck',g=>g.at(-2.62,y,-8.91,()=>{
        for(const x of [-.53,.53]){
          for(const z of [-.61,.61])g.rod('axle',[x-.14,.22,z],[x+.14,.22,z],.225)
          g.box('cast',x,.79,0,.11,.71,2.03)
        }
        g.box('resin',0,.43,0,1.26,.22,2.22)
        for(const z of [-.46,.51])put(g,'ingots',0,.54,z,.81)
        for(const s of sides)g.rod('axle',[s*.55,.53,-.93],[s*.55,1.37,-1.11],.055)
        g.rod('axle',[-.56,1.37,-1.11],[.56,1.37,-1.11],.065)
      },-.09))
      lot('stack/retorts',g=>outbuilding(g,base,[5.39,-1.21,-16.47,-.08,5.46,6.68,'tank']))
      lot('stack/pour',g=>g.at(-5.53,y,-3.94,()=>castingArch(g),tau/4))
      emitLight(ctx,{id:'pour',kind:'fire',surface:d.spawn.surface,position:[-3.53,y+1.63,-3.94],
        drop:1.63,distance:8.2,intensity:2.15,main:true,color:0xff8438})
      // 井道内侧的浇铸台接入三烟囱东墙，压住原来裸露的崖脚。
      lot('stack/apron',g=>{
        g.box('lavaRock',-4.61,-2.7,-4.28,1.35,5.38,6.69)
        g.box('kiln',-5.86,3.27,-4.14,1.18,2.14,5.31)
        g.box('cast',-4.85,.016,-4.42,1.46,.042,6.08)
        put(g,'moldRack',-4.19,y,-1.5,.93,1.32)
        put(g,'ingots',-3.25,y,-1.47,.83)
        put(g,'forgeMask',-3.1,y+.47,-1.5,.8)
        put(g,'brewer',-3.91,y,-7.04,1.15)
      })
      lot('stack/store',g=>g.at(3.36,y,-3.24,()=>{
        g.box('kiln',0,.38,.03,2.36,.76,.83)
        g.box('resin',0,.82,.03,2.52,.14,1.06)
        put(g,'mugs',-.48,.91,.04,.84)
        put(g,'brewer',.49,.91,.04,.72)
        put(g,'mugShelf',-1.58,0,-.08,.87)
        for(const x of [-1,1])g.rod('axle',[x,.42,.37],[x,.84,.6],.075)
      },-1.48))
      lot('stack/quencher',g=>g.at(-.93,y,-1.47,()=>{
        g.box('cast',0,.45,0,1.68,.91,.9)
        g.box('patina',0,.89,0,1.52,.13,.77)
        g.box('opal',0,.96,0,1.35,.039,.62)
        g.rod('axle',[-.21,.91,0],[.94,1.39,.11],.058)
        g.box('hotCrust',-.28,.94,.03,.58,.15,.25)
        put(g,'tongs',.43,.98,-.18,.79)
      }))
      // 槽钢吊架从酒馆一侧伸到东边排砂沟，钳坯悬在滑床上。
      lot('stack/scrap',g=>g.at(2.62,y,-10.21,()=>{
        g.box('cast',0,.31,0,2.02,.62,.78)
        for(let i=-3;i<=3;i++){
          g.box('seam',i*.251,.79,.02,.19,.52+.12*Math.cos(i),.51,0,.13*i,.07*i)
          g.box('hotCrust',i*.251,1.08+.06*Math.cos(i),.02,.17,.069,.46,0,.13*i,.07*i)
        }
        for(const s of sides)g.rod('axle',[s*.9,.67,0],[0,1.83,0],.049)
        g.ring('cog',0,1.93,0,.17,.049,0,tau/4)
        g.rod('cast',[0,2.01,0],[0,2.63,0],.052)
        g.rod('cast',[0,2.63,0],[1.24,2.63,0],.079)
        // 支柱、吊臂和料斗同时退场，酒馆近墙退出时仍完整承重。
        g.box('cast',1.19,1.34,0,.19,2.68,.22)
        g.box('axle',1.19,.14,0,.51,.27,.49)
        g.rod('pipe',[1.19,1.74,0],[.43,2.63,0],.094)
        g.ring('cog',.08,2.56,.09,.17,.041)
      }))
      lot('stack/flue',g=>{
        flume(g,[-10,5.87,-5],[6,5.87,-5],.39)
        for(const x of [-5.12,4.36]){
          g.box('cast',x,2.84,-5,.3,5.69,.38)
          g.rod('axle',[x,3.47,-5],[x-Math.sign(x)*1.61,5.64,-5],.15)
          g.box('cog',x,5.42,-5,.66,.19,.57)
        }
        flume(g,[-5.5,5.05,-5.77],[5.42,5.05,-5.77],.18)
        for(const x of [-4.81,-2.14,.61,3.28,4.86]){
          g.box('cast',x,5.11,-5,.19,.17,2.15)
          g.rod('axle',[x,5.18,-5.8],[x,6.16,-5.05],.096)
        }
        flume(g,[6,5.87,-5],[6,6.5,-5],.45)
      })
      for(const z of [-10.87,-2.26]){
        k.box('flue',.39,.011,z,6.89,.026,.36)
        for(let i=0;i<27;i++)k.box('axle',-2.83+i*.25,.024,z,.092,.029,.41)
      }
      // 槽边排砂沟在门前中断，侧边短轨嵌入板缝。
      for(const s of sides){
        k.box('axle',-2.29+s*.53,y+.017,-4.21,.085,.031,5.71)
        k.rod('axle',[-2.29+s*.53,y+.02,-7.04],[-2.99+s*.53,y+.02,-11.42],.058)
      }
      for(let j=0;j<14;j++)k.box('cast',-2.28,y+.013,-6.85+j*.4,1.29,.023,.095)
      lot('stack/vent',g=>{
        flume(g,[6,6.5,-5],[13,6.5,1],.38)
        // 终端回折接入黑市后墙，避开吊梯和门前工作面。
        flume(g,[13,6.5,1],[13,5.36,1],.38)
        flume(g,[13,5.36,1],[13,5.36,-1.47],.38)
      })
      model('arch.passageArch.single.w4',6,elevations.vault,11.6,0,{d:4.35,w:4.61,h:4.1})
      put(k,'shutter',8,elevations.cellar,6,.73,-tau/4)
      steam(k,ctx,'bleed',7,elevations.cellar,3,1.2)
      shoulder(18,10,7,5)
      break
    }
    case 'clockwork_row':{
      // 拆下的钟盘搁在调平凳上，检修井用半边木盖和嵌铜圈盖齐。
      const bed=elevations.muzzle
      k.cylinder('cast',18.03,bed+.012,6.67,1.22,1.22,.027,20)
      k.cylinder('resin',18.03,bed+.03,6.67,1.07,1.07,.018,20)
      k.ring('axle',18.03,bed+.035,6.67,1.13,.041,tau/4)
      for(let i=-3;i<=3;i++)k.box('cast',18.03+i*.25,bed+.048,6.67,.079,.031,2.09-.089*i*i)
      culvert(k,bed,[18.89,5.91],[20.57,4.51],.36)
      fixture('lock/service',g=>g.at(15.91,bed,2.67,()=>{
        for(const s of sides){
          g.box('cast',s*.61,.37,0,.17,.74,.72)
          g.box('axle',s*.48,1.17,0,.085,.87,.14)
        }
        g.box('resin',0,.76,0,1.68,.17,.84)
        g.rod('patina',[0,1.42,-.12],[0,1.42,.11],.61)
        g.rod('bone',[0,1.42,.11],[0,1.42,.15],.52)
        gear(g,0,1.42,.19,.43,12)
        g.rod('cast',[0,1.42,.31],[.36,1.65,.31],.034)
        g.rod('cast',[0,1.42,.31],[-.21,1.58,.31],.047)
        g.cylinder('resin',.91,.57,.62,.32,.32,.153,9)
        for(const s of sides)g.rod('axle',[.91,.52,.62],[.91+s*.21,.02,.62],.063)
      },.57,.85))
      fixture('lock/reels',g=>g.at(15.27,bed,8.64,()=>{
        g.box('resin',0,.16,0,1.53,.32,.64)
        for(const x of [-.5,0,.5]){
          g.rod('cast',[x,.31,0],[x,1.14,0],.063)
          g.cylinder('pipe',x,.66,0,.17,.17,.61,8)
          for(const h of [.39,.93])g.cylinder('axle',x,h,0,.227,.227,.073,8)
        }
      },-.53))
      const y=elevations.escapement
      // 沿降阶外弧夹在学院与铸坊之间的水钟，检修时露出摆轮。
      lot('lock/regulator',g=>g.at(12.21,-1.5,1.04,()=>{
        g.box('kiln',0,.16,-.84,3.21,5.41,2.03)
        g.box('resin',0,2.52,.24,2.42,4.84,.41)
        for(const s of sides){
          g.box('axle',s*1.21,2.49,.49,.14,5.04,.29)
          g.box('patina',s*.89,1.77,.49,.21,2.48,.26)
        }
        g.box('roof',0,4.94,-.43,3.52,.35,3.21)
        g.rod('bone',[0,3.66,.45],[0,3.66,.68],1)
        g.ring('cog',0,3.66,.69,1,.072)
        for(let j=0;j<12;j++){
          const a=tau*j/12
          g.box('resin',.81*Math.sin(a),3.66+.81*Math.cos(a),.71,.064,.19,.05,0,0,-a)
        }
        for(const [x,h] of [[-.39,.36],[.59,.39]])g.rod('flue',[0,3.66,.79],[x,3.66+h,.79],.057)
        put(g,'escapement',0,.91,.65,1.12)
        put(g,'punchClock',-1.47,0,.91,.83)
        put(g,'hazardLamp',1.17,.02,1.28,1.26)
      },.64))
      lot('lock/repair',g=>g.at(20.53,-1.5,4.24,()=>{
        put(g,'workbench',0,0,0,.96)
        put(g,'mainspring',.54,.82,.03,.67)
        put(g,'piston',-1.34,0,-.19,.97)
      },-1.5))
      keyLight('dial',14.13,1.21,1.94)
      lot('lock/spring',g=>g.at(18.64,-1.5,7.94,()=>{
        put(g,'workbench',.71,0,0,.92)
        put(g,'mainspring',1.24,.81,.09,.92)
        put(g,'hingeHand',.09,.81,.03,.65)
      },-2.83))
      for(const [x,z,yaw] of [[-14,-1.1,-.45],[-10.1,.8,-.49],[-6.1,2.51,-.29],[-2,3.5,-.15]]){
        model(x===-6.1?'arch.passageArch.single.w4':'arch.passageArch.arcadeBay.w4',x,y,z,yaw+tau/4,{w:4.85,d:4.5,h:4.6,
          remap:{stone:'castIron',copingStone:'bronze'}})
      }
      model('street.civicMonument.clockPillar.m',12,base,-7,0,{h:10,w:3,d:3})
      shoulder(-3,-14,11,8)
      break
    }
    case 'forge_hammers':{
      const y=elevations.hammer
      k.box('lavaRock',7,(base+y)*.5,-6.2,7.2,y-base,3.6)
      hammerWorks(k,ctx,7,-6.24)
      // 出锤台的长铁坯由滚轮托住，靠斜砧收头。
      lot('hammer/billet',g=>g.at(6.82,y,-3.39,()=>{
        for(const s of sides){
          g.box('cast',s*.55,.51,0,.21,1.02,2.47)
          g.rod('axle',[s*.51,.17,.96],[s*.51,1,-.92],.11)
        }
        for(let j=-2;j<=2;j++)g.rod('axle',[-.63,1.11,j*.52],[.63,1.11,j*.52],.18)
        g.box('hotCrust',0,1.41,-.52,.61,.31,3.12)
        g.box('amber',0,1.58,-.29,.53,.05,2.48)
        put(g,'anvil',-1.97,0,.29,1.18,.19)
        put(g,'tongs',-1.81,1.34,.2,.87,.48)
        put(g,'piston',1.4,0,.37,1.42)
      }))
      emitLight(ctx,{id:'billet',kind:'fire',surface:d.spawn.surface,position:[6.8,1.88,-2.04],
        main:true,drop:1.88,color:0xff7428,distance:7.6,intensity:1.51})
      lot('hammer/bellows',g=>outbuilding(g,base,[14.2,-.9,-6,-.61,6.7,5.11,'mill']))
      steel(-9,base,-13,18,4)
      put(k,'anvil',-7,y,1,.92)
      put(k,'ingots',11,y,-1.55,.97)
      for(const x of [-4,0])fixture('bench/'+x,g=>put(g,'hazardLamp',x,elevations.lamp,-8,.93))
      shoulder(-17,8,8,5)
      break
    }
    case 'ash_market':{
      // 旧铜铺挂出收来的铜圈和秤砣。外沿分两段，桥口留空。
      k.at(-12.61,0,21.09,g=>{
        for(const x of [-1.34,1.34]){
          g.box('cast',x,.52,0,.17,1.48,.16)
          g.box('axle',x,.14,0,.29,.29,.33)
          g.rod('axle',[x,.45,0],[x*.69,1.13,0],.052)
        }
        g.rod('resin',[-1.5,1.19,0],[1.5,1.19,0],.084)
        for(const [x,r] of [[-.91,.23],[-.22,.37],[.48,.22],[.98,.15]]){
          g.rod('pipe',[x,1.19,0],[x,.99,0],.033)
          g.ring(r>.25?'patina':'cog',x,1-r,0,r,.051)
        }
        g.box('resin',0,-.22,0,3.18,.48,.39)
        for(const x of [-1.34,1.34])g.rod('axle',[x,-.46,.21],[x,-1.28,-.21],.079)
      })
      fixture('market/weights',g=>{
        g.box('resin',-13.67,.21,18.93,1.49,.42,.73)
        for(let j=0;j<4;j++){
          const x=-14.17+j*.34,h=.16+j*.076
          g.cylinder('axle',x,.42+h/2,18.96,.104,.163,h,7)
          g.ring('cog',x,.46+h,18.96,.069,.021)
        }
      })
      culvert(k,0,[-17.81,20.49],[-11.14,20.49],.31)
      const y=elevations.stalls
      // 桥头回收旧铜，摊主按秤分拆和封签，顶上搭防灰布。
      lot('market/return',g=>{
        g.box('cast',-17.53,.48,19.32,.62,.96,1.22)
        put(g,'wheelBets',-17.56,.97,19.33,.61)
        put(g,'ingots',-16.65,0,19.52,.97)
      })
      lot('market/scrap',g=>g.at(-11.7,0,15.86,()=>{
        for(const x of [-1.51,1.51]){
          g.box('resin',x,1.45,.12,.15,2.9,.17)
          g.rod('pipe',[x,2.22,.12],[x*.53,2.91,.12],.069)
        }
        g.box('resin',0,.44,.02,3.01,.89,1.39)
        for(let j=-3;j<=3;j++){
          g.box(j%2?'patina':'linen',j*.52,3,.11,.53,.11,2.1,.19)
          g.box(j%2?'patina':'linen',j*.52,2.67,1.11,.51,.33,.08)
        }
        put(g,'foundryScale',.58,.89,.04,.82)
        put(g,'cargoSeal',-.71,.91,-.29,.69)
        put(g,'mainspring',-1,.92,.21,.73)
        put(g,'hazardLamp',1.21,.91,.39,.92)
        put(g,'ingots',-.47,0,1.11,.88)
      },-1.12))
      keyLight('scale',-12.7,1.81,16.95)
      lot('market/loft',g=>outbuilding(g,base,[-21.94,-1.44,9.97,1.61,6.6,5.22,'mill']))
      for(const [x,z,yaw,stock] of [[-5,2,.25,'tongs'],[6,7,-1.96,'ingots'],[-6,9,2.81,'mainspring']]){
        lot('stall/'+stock,g=>g.at(x,y,z,()=>{
          g.addModel('street.tradeSet.stallCanopy.m',{w:3.12,h:2.9,d:1.84,lights:false})
          put(g,stock,.16,.86,.48,.64)
        },yaw))
      }
      model('street.tradeSet.bookStall.m',7,elevations.press,-3.5,-.35)
      shoulder(-17,12,5,2.1)
      lot('market/siding',g=>g.at(-15,base+.18,10,()=>siding(g,14.8)))
      shoulder(-24,7,6.9,2.35,'rubble')
      lot('market/weigh',g=>outbuilding(g,base,[-25,base+.63,14,.91,5,2.77,'shed']))
      break
    }
    case 'ore_rails':{
      const y=elevations.track
      stationBents(k,ctx,base)
      // 西侧原有短轨占 -24 至 -18。两端补足路基，东出矿门，西抵缓冲挡。
      // 既有短轨轨距 1.762，轨顶高 .31。跨线桥下改为钢枕，修车段留出检修槽。
      for(const [start,end] of [[-28,-24],[-18,36]]){
        const mid=(start+end)/2
        for(const s of sides){
          const z=-1.8+s*.881
          k.box('cast',mid,y+.173,z,end-start,.189,.118)
          k.box('rivetSteel',mid,y+.274,z,end-start,.072,.163)
        }
        const n=Math.round((end-start)/.544)
        for(let i=0;i<n;i++){
          const x=start+(i+.5)*(end-start)/n
          if(x>25&&x<30){
            for(const s of sides)k.box('cast',x,y+.067,-1.8+s*.88,.32,.134,.81)
          }else{
            const iron=Math.abs(x)<2.5||i%5===1
            k.box(iron?'cast':i%3===0?'resin':'darkWood',x,y+.067,-1.8,iron ? .231 : .269,.134,2.71)
          }
          if(k.lod===2)for(const s of sides)k.box('seam',x,y+.144,-1.8+s*.881,.16,.041,.46)
        }
      }
      k.box('blackwellShale',30,y-1.87,-1.8,12.2,3.72,3.12)
      k.box('blackwellShale',33,y-1.9,-1.8,6.2,3.76,7.5)
      k.box('strataRock',-27,y-1.84,-1.8,2.6,3.68,3.19)
      k.box('resin',-27.8,y+.63,-1.8,.33,.81,2.8)
      for(const s of sides)k.rod('cast',[-27.8,y+.84,-1.8+s*.91],[-26.4,y+.15,-1.8+s*.91],.14)
      // 矿道口跨在双轨上，尽头的升降闸板嵌入坡肩。
      model('arch.passageArch.single.w4',33,y,-1.8,-tau/4,{w:6.8,d:6,h:5.8})
      lot('mine/gate',g=>{
        g.box('flue',36.18,y+1.83,-1.8,.48,6.2,5.36)
        for(const s of sides){
          g.box('cast',35.84,y+2.31,-1.8+s*1.91,.28,4.72,.26)
          g.rod('axle',[35.85,y+.32,-1.8+s*1.91],[35.85,y+3.75,-1.8],.096)
        }
      })
      shoulder(35,-10,10,9,'ledge',-1.28)
      shoulder(35,6,9,6,'rubble')
      lot('signal',g=>put(g,'railSignal',22,y,-.1,1.24,-tau/4))
      const post=d.surfaces.find(s=>s.id.endsWith('.post')).id
      const loading=(tag,draw)=>separate(k,ctx,'post/'+tag,'lot',draw,null,post)
      // 桥跨两侧的起吊臂和票灯均随站板剖切，桥下不留孤件。
      loading('crane',g=>g.at(-5.41,elevations.post,6.54,()=>{
        g.cylinder('cast',0,2.22,0,.25,.41,4.44,8)
        g.box('axle',1,4.12,0,3.4,.28,.31)
        g.rod('cast',[0,2.54,0],[1.41,4.11,0],.126)
        gear(g,2.44,4.12,.12,.42,11)
        chain(g,2.44,4.12,.11,2.74)
        g.ring('cog',2.44,1.29,.11,.17,.05)
        put(g,'railSignal',-.61,0,.39,1.14)
      },-.51))
      for(const s of sides)loading('track/'+s,g=>{
        const x=s>0?6.55:-8.61
        for(const z of [9.89,10.81])g.box('cast',x,.026,z,6.32,.052,.084)
        for(let j=-5;j<=5;j++)g.box('axle',x+j*.6,.019,10.35,.11,.04,1.29)
      })
      loading('mail',g=>{
        g.box('resin',-2.89,.52,12.45,2.17,1.03,.88)
        put(g,'punchClock',-3.45,1.05,12.44,.52)
        put(g,'writ',-2.57,1.06,12.38,.67)
        put(g,'cargoSeal',-1.39,0,12.69,.72)
      })
      loading('manifest',g=>{
        put(g,'railMap',3.49,0,6.59,1.16)
        put(g,'hazardLamp',2.76,.02,6.75,1.27)
      })
      keyLight('ticket',2.77,1.27,6.94)
      loading('cart',g=>put(g,'freightCart',-17,elevations.post,10,.8,tau/4))
      // 桥口两侧分置过磅和待运铁锭，保留正桥宽度与通向东梯的横道。
      loading('scale',g=>put(g,'goodsScale',4.87,elevations.post,7.67,.96,-.49))
      loading('pallet',g=>g.at(-4.01,elevations.post,8.48,()=>{
        for(const u of sides)g.box('resin',u*.85,.09,0,.22,.18,1.74)
        for(let i=-2;i<=2;i++)g.box('darkWood',0,.21,i*.32,2.76,.12,.29)
        put(g,'ingots',-.64,.27,-.22,1)
        put(g,'ingots',.64,.27,.16,.93)
        for(const [x,z,h] of [[-.64,-.22,.72],[.64,.16,.67]]){
          g.box('axle',x,h+.28,z,.08,.04,.78)
          for(const u of sides)g.box('axle',x,h*.5+.27,z+u*.37,.08,h,.04)
        }
      },-.11))
      model('arch.bridgeAbutment.ironTruss.h6',0,elevations.station,-4.92,0,{w:5,h:4.1})
      model('arch.passageArch.triple.w6',.2,elevations.station,-6.9,0,{w:14,h:4,d:2.8})
      lot('wagon',g=>g.addModel('street.transitProp.wagon',{x:18,y:y+.18,z:-1.8,yaw:tau/4,w:2.2,h:1.78,d:5,lights:false}))
      shoulder(26,-14,8,3.8,'rubble')
      shoulder(-25,17,7,2.9,'boulder')
      lot('repair/siding',g=>g.at(-22,base+.17,12,()=>siding(g,9),.26))
      lot('east/adit',g=>g.at(27,base,12,()=>{
        g.box('strataRock',0,-2,0,7,4.2,10)
        g.box('flue',0,.14,0,3.34,.11,7)
        for(const s of sides){
          g.rod('cast',[s*1.15,.3,3.6],[s*1.15,2.5,-3.6],.13)
          g.box('cast',s*1.15,1.29,-3.6,.36,2.58,.38)
        }
        for(let i=0;i<11;i++)g.box('resin',0,.29+i*.22,3.6-i*.72,3,.16,.37,.296)
        g.box('resin',0,2.78,-3.6,3.21,.59,.35)
      },-.61))
      // 预热炉退到货站北肩，留出西侧斜坡的通行宽度。
      lot('preheater',g=>{
        g.box('strataRock',-23,base+2.7,-13,5.74,6.4,5.51)
        g.box('flue',-23,base+6.62,-13,5.22,1.53,5.08)
        g.box('roof',-23,base+7.51,-13,5.61,.27,5.4)
        g.addModel('arch.chimneyStack.ironTriple.h12',{x:-23,y:base,z:-13,w:4,h:15,d:4,lights:false})
      })
      break
    }
    case 'slag_slums':{
      // 冷渣沿窄轨到井口翻斗，滑槽落在斗场东缘。锅房侧与矿车分开。
      const bank=elevations.broth
      culvert(k,bank,[5.48,11.31],[9.04,10.71],.91,true)
      culvert(k,bank,[9.04,10.71],[13.78,9.46],.91,true)
      culvert(k,bank,[-12,10.64],[-7.38,13.04],.39)
      culvert(k,bank,[-2.46,10.94],[3.73,11.73],.35)
      culvert(k,bank,[-1.88,15.59],[6.86,15.59],.51)
      for(const [x,z,w,a] of [[-7.31,11.71,2.42,-.41],[-3.81,12.16,2.83,-.12],[.08,13.48,2.71,.1],[6.19,13.22,3.29,.14]]){
        k.at(x,bank,z,()=>{
          for(let j=-2;j<=2;j++){
            k.box(j===1?'cast':'resin',0,.008,j*.29,w-.13*Math.abs(j),.02,.28)
            for(const s of sides)k.cylinder('axle',s*(w*.5-.24),.023,j*.29,.038,.038,.021,6)
          }
        },a)
      }
      lot('arena/skip',g=>g.at(5.62,bank,9.54,()=>{
        g.box('flue',0,-.89,-2.71,1.27,.13,6.18,-.46)
        for(const s of sides){
          g.box('seam',s*.59,-.72,-2.83,.11,.41,6.18,-.46)
          g.box('cast',s*.58,-1.15,-1.25,.18,2.03,.19)
          g.rod('axle',[s*.58,-1.95,-1.25],[s*.58,-.28,-.88],.073)
        }
        for(let j=0;j<11;j++){
          const z=-.33-j*.47
          g.ball(j%4?'slag':'hotCrust',.31*Math.cos(j*7.91),.63+z*.495,z,.22,.18,.29)
        }
        g.cylinder('cast',0,.64,.19,1.02,.44,.94,8)
        g.ring('axle',0,1.12,.19,.99,.072,tau/4)
        g.cylinder('flue',0,1.113,.19,.88,.88,.03,8)
        for(let i=0;i<5;i++)g.ball('slag',.51*Math.sin(i*2),1.1,.18+.55*Math.cos(i*2),.26,.18,.24)
      }))
      lot('arena/tipper',g=>g.at(7.27,bank+.19,11,()=>{
        put(g,'freightCart',0,0,0,.93)
        for(const s of sides){
          g.rod('resin',[.47,.48,s*.38],[1.46,.92,s*.38],.069)
          g.box('axle',0,.74,s*.45,1.71,.09,.07)
          for(const x of [-.6,.6])g.ring('axle',x,.08,s*.57,.204,.041)
        }
      },.17))
      fixture('pot/ash',g=>g.at(-7.41,bank,13.87,()=>{
        g.cylinder('cast',0,.37,0,.52,.34,.74,10)
        g.ring('pipe',0,.74,0,.51,.059,tau/4)
        g.rod('resin',[.12,.52,0],[-.38,1.64,.16],.049)
        g.box('axle',.12,.77,0,.38,.12,.32)
      }))
      // 沿崖一道灰管在各条落水口下接入回收槽。
      k.at(-2.87,bank,16,g=>{
        for(const x of [-1.56,1.46]){
          g.box('kiln',x,-1.39,0,.62,2.85,.53)
          g.box('axle',x,.11,0,.76,.26,.64)
          g.box('cast',x,.37,0,.37,.41,.42)
        }
        for(const h of [.32,.59])g.rod('pipe',[-1.56,h,0],[1.46,h,0],.068)
        g.rod('cast',[.82,-.19,0],[.82,-.19,.69],.18)
        flume(g,[.82,-.19,.69],[.82,-2.62,.69],.184)
        flume(g,[.82,-1.39,.69],[8.85,-1.39,.69],.13)
        for(const x of [2.64,6.63,8.73])g.rod('axle',[x,-1.39,.69],[x,-.68,-.1],.081)
      })
      fixture('arena/barrow',g=>{
        for(const x of [2.01,4.42,6.77]){
          g.box('resin',x,.48+bank,15.91,.17,1,.23)
          g.box('axle',x,.91+bank,15.91,.23,.16,.26)
        }
        for(const h of [.28,.72])g.rod('cast',[2.01,bank+h,15.91],[6.77,bank+h,15.91],.077)
        g.box('wine',4.05,bank+.51,15.88,1.11,.73,.2)
      })
      const y=elevations.arena
      k.cylinder('scree',0,y-1.79,0,3.12,2.48,.6,8)
      for(let j=0;j<3;j++){
        const r=2.64-j*.43
        k.ring('cast',0,y-.16-j*.54,0,r,.29,tau/4)
        k.ring('cog',0,y-.05-j*.54,0,r+.26,.06,tau/4)
      }
      // 锅房的看赛栏随斗场弧度折向东面，挂出奖牌和赔率牌。
      lot('arena/ribbon',g=>g.at(2.27,elevations.broth,10.32,()=>{
        for(const x of [-2.14,2.14])g.box('resin',x,1.04,0,.22,2.72,.23)
        for(const h of [.27,1.94])g.box('axle',0,h,0,4.63,.14,.16)
        for(let j=-2;j<=2;j++){
          const h=1.24-.17*Math.abs(j)
          g.box(j%2?'wine':'resin',j*.77,1.92-h/2,.07,.69,h,.07)
          g.ring('cog',j*.77,1.41,.14,.208,.043)
          if(j%2)g.box('linen',j*.77,1.41,.16,.21,.21,.06,0,0,.79)
        }
        put(g,'hazardLamp',-2.15,2.37,0,.82)
        put(g,'wheelBets',1.47,0,.77,.84)
      },.07))
      keyLight('stakes',.14,2.72,10.86,0xff8d51)
      put(k,'gong',4.3,y,3,1.17,1)
      put(k,'soupVat',-5.02,elevations.broth,14.21,.82)
      fixture('pot/serving',g=>{
        const level=elevations.broth
        for(const x of [-4.62,-2.59])g.box('resin',x,level+.39,14.96,.16,.77,.86)
        g.box('resin',-3.61,level+.79,14.96,2.51,.13,.97)
        for(const x of [-4.29,-3.65,-2.94]){
          g.cylinder('opal',x,level+1.01,14.93,.24,.11,.32,9)
          g.cylinder('cog',x,level+1.17,14.93,.21,.21,.025,9)
        }
        put(g,'ashBroom',-2.53,level,15.39,.82,3.08)
      })
      lot('arena/bets',g=>{
        put(g,'bettingCage',-6.71,y,1.92,.85,1.24)
        put(g,'wheelBets',-5.06,y,.27,.74,.43)
      })
      steam(k,ctx,'pot',-5.02,elevations.broth+1.09,14.21,.68)
      shoulder(15,1,6,4,'rubble')
      shoulder(10,-8,8,4.4,'convex',-.64)
      shoulder(-15,12,7,2.8)
      model('street.tradeSet.slagPile.m',-17,base-.1,-1,.4,{w:6,h:3.4,d:4})
      model('street.tradeSet.slagPile.m',12,base-.2,-5,-.72,{w:4,h:2.9,d:5})
      break
    }
    case 'doll_alleys':{
      const y=elevations.steam
      // 工匠用吊索试装膝铰与发条。把台架推到下巷护沿，留出暗梯和维修梯。
      lot('steam/test',g=>g.at(8.83,0,2.53,()=>{
        g.box('lavaRock',0,-2.5,.36,3.91,4.97,2.45)
        g.box('plate',0,-.08,.26,4.3,.26,2.73)
        for(const x of [-1.85,1.85]){
          g.box('patina',x,1.65,0,.16,3.3,.18)
          g.rod('pipe',[x,2.56,0],[x*.6,3.15,0],.089)
        }
        g.box('cast',0,3.22,0,4.14,.31,.38)
        g.box('roof',0,3.49,0,4.62,.17,2.64,.13)
        g.box('resin',0,.41,.49,3.41,.82,.81)
        for(const x of [-.98,.34]){
          chain(g,x,3.15,.41,1.26)
          put(g,x<0?'hingeHand':'kneeJoint',x,.86,.41,.92)
          gear(g,x,3.23,.28,.35,9)
        }
        put(g,'mainspring',1.04,.84,.42,.92)
        put(g,'aetherValve',-.22,.85,.44,.78)
      },3.05))
      emitLight(ctx,{id:'trial',kind:'wall',surface:d.spawn.surface,position:[8.93,1.92,1.18],drop:1.92,
        main:true,color:0x75ecdb,distance:6.4})
      lot('steam/shelf',g=>g.at(12.93,0,-2.72,()=>{
        for(let j=-1;j<=1;j++){
          g.box('resin',j*.92,.42,0,.84,.83,.48)
          g.box('cast',j*.92,.88,0,.93,.11,.55)
        }
        put(g,'escapement',.92,.91,0,.74)
        put(g,'vise',-.78,.91,.01,.77)
        put(g,'caliper',.03,.92,.07,.51)
      }))
      lot('steam/vent',g=>{
        flume(g,[7.58,2.71,-3.43],[7.58,2.71,2.48],.146)
        g.rod('cast',[7.58,2.71,2.48],[7.58,3.59,2.48],.19)
        for(const z of [-3.31,2.48]){
          g.box('cast',7.58,1.32,z,.17,2.71,.21)
          g.rod('axle',[7.58,2.08,z],[7.58,2.58,z-Math.sign(z)*.79],.097)
        }
        g.box('axle',7.58,2.55,-1,.4,.18,3.98)
      })
      lot('steam/header',g=>{
        for(const z of [-.78,.48])flume(g,[-7.25,y+1.25,z],[2.3,y+1.25,z],z<0?.24:.15)
        for(const x of [-7.25,2.3]){
          for(const z of [-1.44,1.33]){
            g.box('cast',x,(base+y+1)/2,z,.21,y+1-base,.23)
            g.box('lavaRock',x,base+.38,z,.67,.81,.71)
          }
          g.box('axle',x,y+1,0,.26,.23,3.12)
          if(x>0){
            g.rod('pipe',[x,y+1.25,.48],[x,y+1.25,1.33],.13)
            g.rod('pipe',[x,y+1.25,1.33],[x,base,1.33],.13)
          }
        }
      })
      shoulder(15,-9,7,5.1,'ledge',-1.1)
      shoulder(14,7,6,3.9,'rubble')
      shoulder(8,17,9,2.2)
      shoulder(-10,-14,9,5.6,'convex',.46)
      lot('steam/stack',g=>{
        g.box('kiln',20,base+1.6,-9,5,3.4,6)
        g.addModel('arch.chimneyStack.ironTriple.h12',{x:20,y:base+3.1,z:-9,w:3.5,h:6.9,d:3.5,lights:false})
      })
      put(k,'falseFloor',-2,elevations.dolls,8,.91)
      steam(k,ctx,'drip',7,elevations.drip,.57,.62)
      shoulder(-4,-11,6,4.9,'rubble')
      break
    }
    case 'proving_grounds':{
      // 靶后拦弹土垒压住西侧裸坡，下缘咬进谷底，上缘跟随靶棚折向。
      shoulder(-32,-4.3,13.4,10.7,'convex',1.32)
      shoulder(-31.7,5.9,14.2,12.4,'ledge',1.77)
      shoulder(-34.1,15.2,10.9,11.3,'boulder',1.58)
      // 侧方记分楼封住沙坑外侧的空坡。射道与铁皮包覆的待验工位错开。
      const gallery=elevations.bleachers
      lot('range/score',g=>g.at(-20.77,elevations.targets,8.68,()=>{
        g.box('kiln',0,2.01,.68,8.74,7.41,2.98)
        g.box('roof',0,5.94,.65,9.36,.26,4.66,-.14)
        for(const x of [-3.86,-1.28,1.28,3.86]){
          g.box('cast',x,2.91,-.89,.19,5.82,.24)
          g.rod('axle',[x,4.28,-.91],[x,5.48,-1.62],.092)
        }
        for(const x of [-2.56,0,2.56]){
          g.box('flue',x,3.61,-.87,2.11,2,.19)
          for(let j=-1;j<=1;j++)g.box(j?'patina':'bone',x+.62*j,3.76,-.99,.54,1.31,.09)
          for(const h of [3.69,2.87])g.box('resin',x,h,-1.09,2.21,.12,.24)
          g.box('resin',x,1.12,-.99,2.29,2.21,.29)
          for(const h of [.48,1.74])g.box('cast',x,h,-1.14,2.25,.16,.11)
        }
      },-.16))
      // 换纸跑车在沙坑侧边拉出两道平行槽，止于待测台，射道中央留白。
      culvert(k,elevations.targets,[-23.06,5.09],[-16.04,4.71],.54,true)
      for(const [x,z] of [[-21.1,4.84],[-18.24,4.7]]){
        for(const s of sides)k.cylinder('axle',x,elevations.targets+.07,z+s*.51,.106,.129,.12,8)
      }
      fixture('range/runners',g=>g.at(-19.4,elevations.targets+.15,4.84,()=>{
        g.box('resin',0,.09,0,1.1,.18,.86)
        for(const x of [-.36,.36])for(const s of sides)g.rod('cast',[x,0,s*.26],[x,0,s*.39],.14)
        for(let j=0;j<3;j++)g.rod('linen',[-.34+j*.23,.19,-.16],[-.38+j*.29,.86,.09],.108)
        for(const s of sides)g.box('pipe',0,.43,s*.21,1.08,.081,.064)
        for(const s of sides)g.box('cast',s*.5,.31,0,.085,.27,.51)
      }))
      lot('range/ready',g=>g.at(-15.93,-1.2,4.62,()=>{
        for(const x of [-.83,.83])g.box('resin',x,.61,0,.17,1.19,.86)
        g.box('cast',0,1.15,0,2.21,.16,.91)
        g.box('resin',0,.53,0,1.74,.26,.14)
        put(g,'shotTray',.13,1.23,0,.88)
        for(let j=0;j<3;j++){
          const z=j*.29-.29
          g.rod('axle',[-.89,.16,z],[-1.26,1.92,z],.087)
          g.rod('resin',[-.89,.16,z],[-1.03,.81,z],.124)
        }
        put(g,'target',-.1,0,.98,.66,1.17)
      },.19))
      fixture('range/queue',g=>g.at(-6.16,gallery,-3.38,()=>{
        g.box('resin',0,.35,0,2.14,.7,.49)
        for(const x of [-.79,-.48,-.17]){
          g.rod('axle',[x,.71,-.1],[x+.22,1.56,.1],.071)
          g.rod('resin',[x,.71,-.1],[x+.1,1.12,.01],.103)
        }
        put(g,'shotTray',.49,.71,0,.59)
      }))
      culvert(k,gallery,[-14.21,-5.25],[-8.68,-4.13],.27)
      culvert(k,gallery,[-8.68,-4.13],[-4.1,-3.81],.27)
      const y=elevations.targets
      lot('range/targets',g=>{
        g.box('scree',-26.74,-.8,1,1.6,6.13,13.31)
        g.box('resin',-25.23,2.39,1,4.01,.24,13.75,0,0,-.21)
        for(const z of [-4.91,6.81]){
          g.box('resin',-23.39,.42,z,.31,3.64,.31)
          g.rod('axle',[-23.39,1.37,z],[-24.74,2.29,z],.11)
        }
      })
      // 近处验枪线与远靶同向，铁管落在两具校准叉上。
      lot('range/rest',g=>g.at(-12.19,elevations.bleachers,-7.16,()=>{
        g.box('resin',0,.51,0,3.58,1.04,1.16)
        g.box('cast',0,1.03,0,3.81,.17,1.27)
        for(const x of [-1.06,.82]){
          g.rod('axle',[x,1.09,0],[x,1.61,0],.12)
          for(const s of sides)g.rod('axle',[x,1.42,0],[x,1.77,s*.26],.058)
        }
        for(const z of [-.091,.091])g.rod('cast',[-2.31,1.69,z],[.96,1.69,z],.104)
        g.box('resin',1.26,1.56,0,.89,.32,.33,0,0,-.24)
        put(g,'shotTray',.23,1.12,.32,.57)
        put(g,'hazardLamp',1.49,1.11,-.21,.93)
      },.31))
      keyLight('powder',-10.81,1.88,-7.21)
      lot('range/recovery',g=>outbuilding(g,base,[-18.9,-.43,-7,.76,6.8,4.14,'shed']))
      for(let i=0;i<5;i++){
        if(i===2)continue // 中靶已撤到待验台
        const z=[-3.11,-.99,0,2.64,5.67][i],x=-23.8-.65*Math.sin(i)
        lot('butt/'+i,g=>{
          put(g,'target',x,y,z,.81+.06*i,tau/4)
          g.box(i===2?'kiln':'resin',x-1.75,y+1.1,z,.68,3.8,2.23)
          for(let j=0;j<5;j++)g.ball('flue',x-1.39,y+2+Math.sin(j*3+i),z+.63*Math.cos(i+2*j),.05,.07,.07)
        })
      }
      put(k,'shotTray',1,elevations.bleachers,-6,.79)
      for(let i=0;i<4;i++)k.ball('clinker',-14+i*.93,elevations.bleachers+.19,-5.8,.54,.26,.37)
      shoulder(-29,-4,9,6)
      break
    }
    case 'geothermal_springs':{
      // 跌水下的歇脚坪。引一槽温水泡脚，木箅从弧阶通到皂坊，桶凳和晾巾架靠边。
      const low=elevations.outlet
      for(let i=0;i<17;i++){
        const t=i/16,x=-9+3*t*t*(3-2*t),z=9.05+5.5*t
        k.box(i%4?'resin':'axle',x,low+.025,z,1.95,.05,.29,0,.5*Math.sin(t*Math.PI))
      }
      k.at(-12.9,low,11.6,g=>{
        g.box('water',0,.31,0,3.5,.03,1.1)
        for(const s of sides){
          g.box('lavaRock',0,.2,s*.68,4.02,.42,.27)
          g.box('lavaRock',s*1.88,.2,0,.27,.42,1.12)
        }
        g.rod('pipe',[1.7,.2,-.74],[1.7,.98,-.74],.075)
        g.rod('pipe',[1.7,.95,-.74],[1.7,.95,-.32],.07)
        g.rod('water',[1.7,.94,-.32],[1.7,.32,-.32],.045)
      },.08)
      k.at(-12.9,low,13.35,g=>g.addModel('street.bench',{}),Math.PI+.08)
      k.at(.9,low,11.2,g=>g.addModel('street.bench',{}),-.35)
      k.at(-2.2,low,12.9,g=>{
        for(const s of sides)g.rod('axle',[s*1.15,0,0],[s*1.15,1.02,0],.05)
        g.rod('axle',[-1.2,.99,0],[1.2,.99,0],.04)
        for(const [x,m] of [[-.72,'wine'],[-.05,'bone'],[.62,'patina']])g.box(m,x,.68,0,.5,.62,.05,.05)
      },.2)
      for(const [x,z,s] of [[-1.1,10.1,1],[-.62,10.42,.82],[-.95,10.75,.72],[2.5,14.5,1.1],[3,14.1,.9]]){
        k.cylinder('resin',x,low+.2*s,z,.27*s,.21*s,.4*s,10)
        k.cylinder('water',x,low+.36*s,z,.22*s,.22*s,.03,10)
      }
      k.addModel('street.crates.t2',{x:1.9,y:low,z:15.4,yaw:.3,scale:.66})
      // 换鞋处独立于晾巾架，低座与木屐不随上层织物一起让视。
      const changing=elevations.mist
      // 从热池到降温池的防滑木箅。踏板跨过暗沟，东边开出一列泡脚水槽。
      for(let j=0;j<26;j++){
        const t=j/25,x=-12+3*t*t*(3-2*t),z=-2.12+8*t
        const a=Math.atan(2.25*t*(1-t))
        k.at(x,changing,z,g=>{
          g.box(j%5?'resin':'axle',0,.021,0,1.92+.13*Math.cos(t*tau),.045,.297/Math.cos(a))
          for(const s of sides)g.cylinder('pipe',s*.83,.05,0,.031,.031,.02,7)
        },a)
      }
      k.at(-7.28,changing,3.05,g=>{
        g.box('cast',0,.06,0,1.09,.54,2.96)
        g.box('water',0,.339,0,.72,.021,2.65)
        for(const s of sides){
          g.box('lavaRock',s*.46,.22,0,.16,.44,2.92)
          g.box('lavaRock',0,.22,s*1.39,.84,.44,.15)
        }
        g.rod('pipe',[.41,.18,-1.33],[.41,.96,-1.33],.085)
        g.rod('pipe',[.41,.93,-1.33],[0,.93,-1.09],.079)
        g.rod('water',[0,.92,-1.09],[0,.33,-1.09],.051)
      })
      k.at(-15.62,changing,5.43,g=>{
        for(const x of [-1.41,0,1.41])g.box('resin',x,.38,0,.16,.76,.55)
        for(const h of [.16,.68])g.box('resin',0,h,0,3.19,.12,.68)
        g.rod('pipe',[-1.58,.72,.34],[1.58,.72,.34],.047)
        for(const [dx,h,m] of [[-1.05,.23,'wine'],[-.41,.23,'patina'],[.54,.23,'cast'],[.97,.74,'resin']]){
          for(const s of sides){
            const x=dx+s*.136
            g.box('axle',x,h+.061,.04,.22,.11,.46)
            g.box(m,x,h+.16,0,.21,.16,.32)
            g.cylinder(m,x,h+.27,-.08,.115,.106,.22,7)
            g.ring('bone',x,h+.39,-.08,.109,.019,tau/4)
          }
        }
        g.box('patina',-.96,.67,.28,.71,.45,.22)
        g.box('linen',-.96,.56,.41,.71,.061,.041)
      })
      for(let j=0;j<7;j++)k.box(j%2?'resin':'axle',-14.33,changing+.022,3.21+j*.24,3.05,.047,.219)
      culvert(k,changing,[-12.41,5.61],[-12.41,1.05],.23)
      // 木台西侧换巾，东沿泡脚。两跑梯之间沿 -12 到 -9 留出斜穿的干路。
      const deck=elevations.mist
      // 直接在池岸插檐柱。侧帘遮更衣柜，朝向热池的座位仍能看到三层跌水。
      lot('bath/veranda',g=>g.at(-9.07,deck,-2.26,()=>{
        g.box('resin',0,.17,-.25,3.45,.34,1.51)
        for(const x of [-1.51,1.51]){
          g.box('resin',x,1.77,-.3,.21,3.64,.21)
          g.box('lavaRock',x,.31,-.3,.42,.63,.41)
          g.rod('resin',[x,2.63,-.3],[x*.57,3.42,-.3],.089)
        }
        for(const s of sides){
          g.box('patina',0,3.67,s*.81-.3,4.32,.19,1.83,s*.34)
          g.box('axle',0,3.31,s*1.64-.3,4.46,.19,.19)
        }
        g.box('resin',0,4.02,-.3,4.56,.21,.21)
        for(let j=-2;j<=2;j++){
          const x=j*.54
          g.box('linen',x,2.71,-.14,.51,1.09,.07,0,0,j*.025,0x287573)
          g.box('linen',x,2.31,-.09,.51,.077,.04)
          if(j%2===0)g.ring('bone',x,2.69,-.09,.16,.028)
        }
        put(g,'changingChest',.51,.36,-.21,.91)
        put(g,'bathSalts',-.68,.36,-.11,.97)
        g.rod('cast',[-1.46,3.39,.85],[-1.46,2.48,.85],.035)
        g.ball('amber',-1.46,2.47,.85,.29,.41,.29)
        for(const h of [2.12,2.82])g.cylinder('resin',-1.46,h,.85,.21,.21,.11,7)
      }))
      emitLight(ctx,{id:'bathing',kind:'wall',surface:d.spawn.surface,position:[-10.53,deck+2.47,-1.41],
        main:true,drop:2.47,color:0xffba77,distance:8,intensity:1.39})
      lot('bath/screen',g=>{
        for(let i=0;i<19;i++){
          const h=1.94+.09*Math.cos(i*6),x=-15.94+i*.26
          g.box('resin',x,deck+h/2,5.83,.24,h,.12)
        }
        for(const h of [.41,1.63])g.box('pipe',-13.65,deck+h,5.74,4.98,.11,.13)
      })
      lot('bath/dipper',g=>{
        put(g,'bathPump',-13.48,deck,.76,1.14,-.23)
        g.cylinder('resin',-13.07,deck+.28,1.53,.68,.57,.56,10)
        g.cylinder('water',-13.07,deck+.53,1.53,.6,.6,.11,10)
        g.rod('water',[-12.81,deck+1.12,.92],[-12.83,deck+.58,1.2],.065)
      })
      lot('bath/stools',g=>{
        for(const [x,z] of [[-14.9,1.26],[-13.92,2.36],[-14.69,3.2]]){
          for(const s of sides)g.box('resin',x+.24*s,deck+.18,z,.11,.36,.43)
          g.box('resin',x,deck+.4,z,.76,.11,.54)
          g.box('linen',x,deck+.51,z,.53,.11,.34,0,x*.17)
        }
      })
      // 热池尽头的落水石和岩生苔丛收住圆池边，保留右侧木桥引道。
      lot('bath/minerals',g=>{
        for(let i=0;i<10;i++){
          const a=.19*i-1.18,x=-4.1+3.1*Math.cos(a),z=-3.1+3.1*Math.sin(a)
          const h=.63+.32*Math.sin(i*4)
          g.cylinder(i%2?'scree':'blackwellShale',x,-.44,z,.39,.61,h+1.04,7)
          if(i%3===1)for(let j=-2;j<3;j++)
            g.rod('patina',[x,h*.46,z],[x+j*.16,h*.46+.6-.056*j*j,z+.28*Math.sin(j)],.048)
        }
      })
      lot('bath/boiler',g=>outbuilding(g,base,[-20.81,-2.59,7.93,-3.03,4.26,4.61,'tank']))
      function bathSeat(tag,x,y,z,yaw,n){
        lot('bath/'+tag,g=>g.at(x,y,z,()=>{
          for(const s of sides){
            g.box('cast',s*1.22,.24,0,.15,.48,.52)
            g.box('resin',0,.52,s*.15,2.94,.13,.28)
          }
          g.box('axle',0,.23,0,2.45,.1,.11)
          // 木桶、桶箍和横搭的长柄水勺。
          g.cylinder('resin',1,.82,0,.28,.23,.49,10)
          for(const h of [.68,1])g.ring('cog',1,h,0,h<.9?.243:.276,.023,tau/4)
          g.rod('bone',[.95,1.07,-.18],[.49,1.13,.18],.038)
          g.cylinder('axle',1.03,1.09,-.09,.113,.09,.1,8)
          if(n)put(g,'bathSalts',-.86,.59,0,.84)
          else for(let j=0;j<3;j++)g.box('linen',-.87,.65+j*.13,0,.69,.13,.52,0,.09*j)
        },yaw))
      }
      bathSeat('mist',-7.32,deck,-.1,tau/4,true)
      bathSeat('cool',-12.67,elevations.outlet,9.6,-.04,false)
      bathSeat('hot',-1.3,elevations.caldera,-6.02,.05,true)
      // 冷池南岸在皂坊门侧摊晾盐块，不占用回梯或井灯脚位。
      lot('bath/salts',g=>g.at(-11.62,elevations.outlet,15.52,()=>{
        for(const x of [-1.22,1.22])g.box('resin',x,.46,0,.17,.92,.91)
        g.box('resin',0,.92,0,2.98,.14,1.04)
        for(let i=0;i<4;i++)for(let j=0;j<3-i%2;j++)
          g.box(i%3?'bone':'patina',.11+i*.32,1.09+j*.19,.07,.3,.18,.44,0,.04*i)
        put(g,'bathSalts',-.88,1,-.12,1.06)
        put(g,'changingChest',2.24,0,0,.66,-.11)
      },3.04))
      lot('bath/linen',g=>g.at(-17.51,deck,4.21,()=>{
        for(const s of sides){
          g.box('resin',s*1.49,.95,0,.12,1.9,.13)
          g.box('cast',s*1.49,.11,0,.24,.22,.91)
        }
        g.rod('pipe',[-1.68,1.68,0],[1.68,1.68,0],.069)
        for(const [x,w,h,t] of [[-.97,.71,.86,0x80afac],[-.13,.55,1.23,0xe8dbc4],[.84,.83,1.04,0xb98266]]){
          g.box('linen',x,1.75-h/2,0,w,h,.15,0,0,0,t)
          g.box('linen',x,1.84-h,0,w,.052,.16,0,0,0,0x503d3a)
        }
      },1.14))
      for(const [z,len] of [[-.64,2.62],[4.18,3.19]])lot('bath/rail/'+z,g=>{
        for(const u of [-.5,0,.5]){
          g.box('cast',-6.18,deck+.45,z+len*u,.13,.9,.13)
          g.cylinder('cog',-6.18,deck+.96,z+len*u,.09,.11,.12,7)
        }
        for(const h of [.38,.83])g.box('resin',-6.18,deck+h,z,.12,.1,len)
      })
      const pools=[[-4.1,'caldera',-3.1],[-2.6,'mist',1],[-1.4,'outlet',5.7]]
      for(const [i,[x,s,z]] of pools.entries()){
        const y=elevations[s]-.19
        const lining=['blackwellShale','strataRock','lavaRock'][i]
        // 水面以到不透明面的视深 < .45 米判浅滩。池底退深，池沿和进水石仍触水。
        const bottom=y-.64
        k.cylinder(lining,x,(bottom+base)/2,z,3.1,3.41,bottom-base,16)
        for(let j=0;j<16;j++){
          const a=(j+.5)*tau/16
          k.box(lining,x+2.88*Math.sin(a),y-.26,z+2.88*Math.cos(a),1.21,.8,.36,0,a)
        }
        k.cylinder('water',x,y+.054,z,2.84,2.84,.11,16)
        k.ring('copperPatina',x,y+.09,z,2.86,.073,tau/4)
        if(i===0)model('nature.waterFeature.spring.h15',x-1.1,y+.02,z-.7,0,{w:2.61,d:2.46,h:.86})
        else if(i===1){
          k.rod('patina',[x+2,y+.09,z-1.9],[x+2,y+.68,z-1.9],.18)
          k.rod('axle',[x+2,y+.68,z-1.9],[x+1.14,y+.68,z-1.2],.16)
          k.rod('water',[x+1.14,y+.68,z-1.2],[x+1.14,y+.09,z-1.2],.096)
        }else model('nature.rockSet.rubble.m',x+2.15,y-.28,z+.15,.71,{w:1.26,h:.78,d:2.1})
        if(i<2){
          k.box('water',x,y-.67,z+2.93,1.24,1.51,.21)
          k.box('mist',x,y-1.35,z+3.09,1.52,.13,.44)
        }
        // 蒸汽从跌水处横向散开，避免在三池中央形成同样的白球。
        motion(k,ctx,'spring'+i,[x-.7,y+.17,z-1.47],g=>{
          if(g.lod)for(let j=0;j<5-i;j++){
            const t=j*.91+i
            g.ball('glass',.42*Math.sin(t),.09+j*.13,.28*Math.cos(t),.26+.053*j,.064+.011*j,.21,0xb4d4dc)
          }
        },t=>({x:.17*Math.sin(t*.59+i),y:.1+.062*Math.sin(t*.91+i),yaw:.25*Math.sin(t*.74+i)}))
      }
      // 进水管从热池岸边的法兰升起，折过池壁向下出水，避开西侧梯口。
      lot('spring/feed',g=>{
        const y=elevations.caldera
        g.cylinder('cast',-8,y+.09,-5.42,.39,.45,.22,8)
        g.rod('cast',[-8,y,-5.42],[-8,y+.94,-5.42],.21)
        flume(g,[-8,y+.94,-5.42],[-6,y+.94,-4],.19)
        for(const [x,z] of [[-8,-5.42],[-6,-4]])g.cylinder('cog',x,y+.94,z,.26,.26,.42,8)
        g.rod('cast',[-6,y+.94,-4],[-6,y+.56,-4],.18)
        g.rod('water',[-6,y+.56,-4],[-6,y-.11,-4],.12)
      })
      // 凝灰岩包住泉壁的背面，留出跌水口与西岸木梯。
      shoulder(-5,-5,5,4.3,'rubble')
      shoulder(.96,2.4,4.7,3.1,'boulder')
      shoulder(2,6.8,5.8,1.9,'rubble')
      put(k,'bathPump',12,elevations.rest,3,.88)
      shoulder(3,-17,9,7,'ledge',-.47)
      break
    }
    case 'crater_slope':{
      // 火口上层卸绳口的短挡脚铁。留出折返梯宽和井笼换乘位。
      const lip=elevations.lip,cage=elevations.cage
      for(const [x,z,w] of [[8.88,-14.22,5.63],[14.93,-14.86,3.57],[11.73,-16.19,3.96]]){
        for(const s of sides)k.box('cast',x,lip+.017,z+s*.32,w,.039,.151)
        for(let j=0;j<7;j++)k.box('axle',x+w*(j/7-.43),lip+.041,z+.23*Math.sin(j),.25,.017,.064,0,.27)
      }
      k.at(0,0,0,g=>{
        for(const [x,w] of [[8.38,3.72],[11.81,2.04]]){
          g.box('cast',x,lip+.16,-14.04,w,.32,.17)
          g.box('axle',x,lip+.33,-14.04,w,.069,.21)
          for(const s of sides){
            const u=x+w*.42*s
            g.box('seam',u,lip+.18,-14.05,.17,.4,.28)
            g.rod('cog',[u,lip+.21,-14.23],[u,lip+.21,-13.86],.047)
          }
        }
        for(const x of [13.12,16.93])g.box('cast',x,lip+.12,-13.21,.16,.26,1.51)
      })
      fixture('cage/brake',g=>g.at(13.36,cage,1.03,()=>{
        g.box('cast',0,.53,0,.47,1.09,1.23)
        g.box('patina',0,1.07,0,.61,.16,1.37)
        for(const z of [-.39,0,.39])g.rod('axle',[0,1.12,z],[.31,1.53,z],.059)
        g.rod('resin',[.31,1.53,-.47],[.31,1.53,.47],.083)
        gear(g,.04,.62,-.67,.39,12)
      }))
      culvert(k,cage,[15.89,-8.82],[15.89,9.68],.39)
      const y=elevations.ore
      // 下站靠崖的样芯分档架接回滚筛，边上嵌一条收细砂的浅槽。
      culvert(k,y,[1.66,20.57],[3.82,20.57],.29)
      k.at(2.22,y,19.91,g=>{
        for(const s of sides)g.box('cast',s*1.13,.29,0,.12,.58,1.07)
        g.box('resin',0,.61,0,2.87,.15,1.12)
        for(let j=-3;j<=3;j++){
          const x=j*.39
          g.box('axle',x-.18,.74,0,.052,.18,1.12)
          g.rod(['slag','scree','hotCrust'][Math.abs(j)%3],[x,.82,-.47],[x,.82,.27+.14*Math.sin(j)],.135)
          g.box('linen',x,.71,.46,.23,.038,.136)
        }
      },0,.79)
      // 选矿台沿阶口退一米。滚筛把粗矿送至侧车，细料落入地槽。
      lot('ore/trommel',g=>g.at(6.58,y,9.64,()=>{
        g.box('kiln',0,-1.33,0,6.68,3.58,4.22)
        for(const s of sides){
          g.box('cast',s*2.77,2.31,-.7,.42,4.62,.41)
          g.box('axle',s*2.77,1.02,1.18,.39,2.04,.52)
          g.rod('cast',[s*2.77,1.91,1.18],[s*2.77,4.37,-.7],.12)
          g.rod('pipe',[s*2.77,2.02,1.18],[s*2.77,1.93,-.7],.17)
        }
        g.box('cast',0,4.53,-.72,6.87,.42,.49)
        g.box('roof',0,4.67,-1.21,7.25,.19,2.71,-.14)
        for(let j=-4;j<=4;j++){
          const x=j*.71
          g.box('resin',x,4.79,-1.21,.067,.068,2.75,-.14)
          g.box('axle',x,4.51,-.45,.11,.11,.08)
        }
        g.rod('flue',[-2.56,1.79,.36],[2.57,2.31,.36],.83)
        for(let i=0;i<12;i++){
          const a=tau*i/12,r=.84*Math.cos(a),z=.36+.84*Math.sin(a)
          g.rod('axle',[-2.56,1.79+r,z],[2.57,2.31+r,z],.064)
        }
        for(const x of [-2.43,-1.01,.84,2.42])g.rod('cast',[x-.11,2.03+.101*x,.36],[x+.11,2.05+.101*x,.36],.95)
        g.box('flue',-1.59,.63,1.39,1.52,.18,1.45,.31)
        for(let j=0;j<9;j++)g.ball(j%3?'hotCrust':'bone',-1.58+.53*Math.sin(j*4),.76+.08*Math.cos(j),1.38+.31*Math.sin(j),.17,.16,.19)
        gear(g,2.31,1.32,1.4,.62)
        g.rod('cast',[-1.95,4.51,-.57],[-1.95,3.53,-.5],.045)
        put(g,'hazardLamp',-1.95,3.05,-.48,.94)
      },.035))
      emitLight(ctx,{id:'screen',kind:'wall',surface:d.spawn.surface,position:[4.68,3.47,11.32],drop:3.47,
        color:0xffbf78,intensity:1.64,distance:8.6,main:true})
      // 入口由洗矿槽后墙衔接检修桥。滑轮、黄铜吊架和配重跨过上站。
      lot('cage/hoist',g=>{
        for(const x of [11.63,16.53]){
          g.box('cast',x,5.12,9.28,.44,15.22,.52)
          g.rod('axle',[x,12.43,9.28],[x,10.96,11.57],.16)
          for(const h of [7.24,11.91])g.box('pipe',x,h,9.28,.56,.39,.64)
        }
        g.box('kiln',14.08,12.32,9.3,5.66,.63,.72)
        gear(g,13.48,12.14,8.85,1.16)
        gear(g,15.3,12.14,8.85,.67,12)
        g.box('roof',14.08,13.4,10.39,5.81,.14,4.12,.06)
        for(const x of [12.22,16.04])g.rod('cast',[x,13.4,9.28],[x,12.5,9.28],.21)
        put(g,'hazardLamp',16.51,10.04,8.87,1.4)
      })
      lot('cage/spray',g=>{
        for(const z of [-3,1,5,8.5]){
          g.box('cast',17.39,3.41,z,.51,12.03,.49)
          g.rod('axle',[17.4,8.44,z],[19,9.22,z],.14)
        }
        flume(g,[17.44,9.37,-3],[17.44,9.37,9.38],.37)
        flume(g,[18.74,9.42,-3],[18.74,9.42,9.38],.18)
        flume(g,[17.44,9.37,9.38],[16.71,9.37,9.38],.37)
        flume(g,[17.44,9.37,-3],[17.44,5.32,-3],.37)
        flume(g,[17.44,5.32,-3],[21.3,5.32,-7.96],.37)
      })
      lot('ore/oven',g=>outbuilding(g,base,[-9.4,-1.1,7.66,.03,6.4,4.71,'kiln']))
      // 笼口向西的窄轨贴北沿，折梯前收头。轨顶埋进石缝，横过人行线不抬脚。
      k.at(7.18,y,13.07,()=>{
        k.box('scree',0,.009,0,9.28,.028,1.65)
        for(let j=0;j<14;j++)k.box('resin',j*.67-4.36,.025,0,.16,.024,1.47)
        for(const s of sides)k.box('rivetSteel',0,.043,s*.49,9.36,.033,.088)
      })
      lot('ore/tub',g=>put(g,'freightCart',5.23,y+.19,13.07,1.017))
      lot('ore/stop',g=>{
        g.box('resin',2.66,y+.33,13.07,.23,.34,1.41)
        for(const s of sides)g.rod('cast',[2.66,y+.48,13.07+s*.49],[3.18,y+.05,13.07+s*.49],.083)
      })
      // 西边料场用旧枕木挡渣，炉口余料经斜槽滑下，背后的管线留出检修面。
      lot('ore/stock',g=>g.at(-6.54,y,13.09,()=>{
        for(const [x,z,w,h,d,a] of [[-1.5,.23,2.29,1.06,1.74,.17],[.47,-.16,2.68,1.57,1.8,-.12],[1.65,.36,1.44,.87,1.12,.53]])
          g.addModel('street.tradeSet.slagPile.m',{x,y:-.09,z,w,h,d,yaw:a,lights:false})
        for(const x of [-2.55,-.32,1.96])g.box('cast',x,.38,1.04,.14,.76,.16)
        for(const h of [.16,.43])g.box('resin',-.28,h,.93,4.91,.21,.19)
        for(const s of [-1,0,1]){
          const x=s*.58+.28
          g.rod('cast',[x,.95,.04],[x,2.03,-2.83],s?.11:.28)
          g.box('cast',x,.96,-2.72,.13,2.12,.14)
          if(s)g.box('seam',x,1.68,-1.39,.096,.47,3.1,.36)
        }
        g.box('flue',.28,1.46,-1.39,1.16,.11,3.12,.36)
        g.cylinder('cast',.28,2.33,-2.77,.97,.42,.81,8)
        g.ring('axle',.28,2.71,-2.77,.94,.057,tau/4)
      }))
      lot('ore/shed',g=>g.at(-9.07,y,17.89,()=>{
        for(const u of sides)for(const v of sides){
          const h=2.6+.16*v
          g.box('cast',u*1.75,h/2,v*.86,.16,h,.16)
          g.box('lavaRock',u*1.75,.19,v*.86,.43,.38,.43)
          g.rod('axle',[u*1.75,h-.67,v*.86],[u*1.06,h,v*.86],.063)
        }
        g.box('roof',0,2.63,0,4.22,.16,2.3,-.18)
        for(let j=-3;j<=3;j++)g.box('pipe',j*.61,2.72,0,.056,.06,2.33,-.18)
        put(g,'workbench',-.31,0,.09,1,-tau/2)
        put(g,'tongs',.98,.03,-.29,.82,.58)
        put(g,'hazardLamp',1.13,.87,.32,1.04)
        g.box('resin',1.13,.43,.32,.81,.86,.74)
      },-.08))
      const surface=d.surfaces.find(s=>s.id.endsWith('.ore')).id
      emitLight(ctx,{id:'shed',kind:'wall',surface,position:[-7.97,y+1.39,18.3],drop:1.39,distance:6.7,color:0xffb466})
      lot('ore/sample',g=>g.at(-1.28,y,18.8,()=>{
        put(g,'foundryScale',0,0,0,1.12)
        g.box('resin',1.55,.28,0,1.63,.56,.9)
        for(let j=0;j<8;j++){
          const x=1.01+j*.15
          g.cylinder(j%3?'scree':'hotCrust',x,.73,.07*Math.sin(j),.11,.13,.32+.17*Math.sin(j),6)
        }
      },-.13))
      lot('ore/weigh',g=>{
        put(g,'goodsScale',6.42,y,17.98,.92,-.68)
        put(g,'ingots',4.77,y,18.39,.86,.28)
      })
      for(const [x,z,w,a] of [[-6.09,15.86,6.12,.13],[1.33,17.62,6.7,-.2],[7.78,15.82,5.66,0]]){
        k.at(x,y,z,()=>{
          k.box('flue',0,.008,0,w,.018,.28)
          const n=Math.ceil(w/.23)
          for(let j=0;j<n;j++)k.box('cast',w*((j+.5)/n-.5),.021,0,.087,.023,.32)
          for(const s of sides)k.box('axle',0,.022,s*.17,w,.026,.044)
        },a)
      }
      lot('cage/frame',g=>{
        g.addModel('arch.liftShaft.mineHeadframe.h12',{x:13,y:elevations.ore,z:12,w:4,d:4,h:13,lights:false})
        for(const x of [12.2,13.8])chain(g,x,11,12,10)
      })
      lot('sampling',g=>put(g,'samplingDrill',-8,elevations.lip,-19,1.61))
      // 仅西北火口露出一簇柱状节理，南侧是沿斜井滑下的碎石与矿渣。
      shoulder(-20,6,10,6.6,'rubble',-.65)
      shoulder(-3.6,-4,7,5.2,'ledge',.39)
      lot('ore/crusher',g=>outbuilding(g,base,[7.61,.3,3.14,.13,6.46,5.7,'hopper']))
      shoulder(-11,-26,8,13,'basaltColumns',-.38)
      shoulder(19,-24,13,15,'overhang',-.66)
      shoulder(-16,-16,10,10,'convex',.92)
      model('street.tradeSet.slagPile.m',-17,base-.31,9,-.3,{w:7,d:3.8,h:4.3})
      model('street.tradeSet.slagPile.m',2.91,base-.2,5,.78,{w:2.8,d:4.1,h:2.5})
      // 热沟退到火口步道以外，低于采样台。崖沿外翻，压住裂隙两头。
      model('nature.shoreline.lavaRim.l12',4,elevations.lip-.24,-24,0,{w:19})
      k.at(3,7.65,-24.6,()=>rift(k,2,7.65-base),tau/4,[.72,1,1.6])
      emitLight(ctx,{id:'caldera',kind:'fire',position:[4,8.45,-24],distance:4.8,drop:.8,color:0xf77838})
      break
    }
    case 'lava_gate':{
      const y=elevations.chamber
      lot('muster/canopy',g=>{
        for(const x of [-6.38,-3.69]){
          g.box('cast',x,1.57,-2.51,.17,3.14,.18)
          g.rod('pipe',[x,2.15,-2.51],[x,2.81,-1.34],.069)
        }
        g.box('roof',-5.04,3.05,-2.29,3.48,.18,2.41,.22)
        g.box('axle',-5.04,2.81,-1.18,3.58,.14,.12)
        g.box('wine',-5.65,2.37,-1.19,.72,.93,.082)
        g.ring('cog',-5.65,2.37,-1.11,.25,.034)
      })
      // 闸链两侧的卧式绞车，链条向闸洞收紧，主道保持敞开。
      lot('muster/capstan',g=>g.at(-4.78,y,4.11,()=>{
        for(const x of [-1.08,1.08])g.box('cast',x,.69,0,.21,1.38,1.06)
        g.rod('resin',[-1.41,1.21,0],[1.51,1.21,0],.51)
        for(let j=-3;j<=3;j++)g.ring('axle',j*.23,1.21,0,.53,.106,0,tau/4)
        g.rod('axle',[0,1.78,0],[3.74,3.06,0],.136)
        g.rod('cast',[0,1.79,0],[.77,2.54,0],.071)
        put(g,'piston',-1.49,0,.07,1)
      }))
      keyLight('customs',-4.38,1.62,-1.71,0xffaf50)
      // 闸前验印，防火面罩挂在兵器摊上方，正中留出从西口到吊桥的直道。
      lot('muster/desk',g=>g.at(-5.02,y,-1.97,()=>{
        g.box('resin',0,.44,0,2.18,.88,.82)
        for(const x of [-.86,.86])g.box('axle',x,.47,0,.061,.94,.9)
        put(g,'writ',-.52,.9,0,.56)
        put(g,'stampingSet',.29,.91,0,.68)
        put(g,'hazardLamp',.89,.97,-.19,.71)
      },-.17))
      lot('muster/masks',g=>g.at(-11.96,y,3.62,()=>{
        for(const s of sides){
          g.box('cast',s*1.13,.87,0,.13,1.74,.13)
          g.box('resin',s*1.13,.13,0,.36,.26,.87)
        }
        g.box('axle',0,1.61,0,2.53,.11,.11)
        for(const x of [-.72,0,.72])put(g,'forgeMask',x,.73,-.11,.84,tau/2)
        put(g,'gloves',.12,.07,-.38,.74)
      },-.12))
      lot('muster/seals',g=>g.at(-12.52,y,-2.03,()=>{
        put(g,'cargoSeal',0,0,0,1.02)
        put(g,'cargoSeal',.87,0,.38,.63,.11)
      },-.31))
      for(let j=0;j<3;j++){
        const z=-11+j*12
        for(const sign of sides)model('nature.shoreline.lavaRim.l12',11.5+sign*4.49,y-2.4,z,-sign*tau/4)
        k.at(11.5,y-2.72,z,()=>rift(k,j,y-2.72-base))
      }
      for(const s of sides)emitLight(ctx,{id:'moat'+s,kind:'fire',position:[11.5,y-1.94,1+s*4.5],
        distance:4.1,drop:.78,color:0xed6429})
      for(const s of sides)separate(k,ctx,'chains/'+s,'bridge',g=>{
        const z=1+2.1*s
        g.rod('cast',[6.66,y+5.4,z],[16.37,y+.12,z],.1)
        for(let i=1;i<=8;i++)chain(g,6.66+i,y+5.4-i*.544,z,5.24-i*.544)
      })
      // 拱模原点在口面，转向后沿 -X 延伸。门腹跨在 -3 至 +3 的通道上，
      // 侧向看见两道铆钢箍和落地的桥脚，沿中线保留 3.8 米通行净宽。
      lot('portcullis/arch',g=>{
        g.addModel('arch.passageArch.embankment.w6',{x:3.2,y,z:1,yaw:tau/4,w:6,d:6.4,h:6.3,lights:false})
        for(const s of sides){
          const z=1+s*2.62
          g.box('lavaRock',0,(base+y)/2,z,6.47,y-base+.12,1.03)
          g.box('cast',0,y+5.92,z,6.71,.4,1.13)
          for(const x of [-2.67,2.67]){
            g.box('cast',x,y+3.23,z,.47,6.49,1.08)
            for(const h of [.35,4.63,6.34])g.box('cog',x,y+h,z,.67,.23,1.16)
          }
          g.rod('pipe',[-2.67,y+1.02,z+s*.46],[2.67,y+4.62,z+s*.46],.15)
        }
      })
      shoulder(22,-12,11,7,'ledge',-1.07)
      shoulder(21,13,9,4.8,'rubble',.45)
      shoulder(27,6,7,3.6,'boulder',.26)
      break
    }
  }
  return true
}

// 冷却熔壳夹窄缝。相邻段的沟心在端点归零，细缝以暗橙铁水勾边。
function rift(k,phase,depth){
  for(let i=0;i<3;i++){
    const h=depth+1.6
    k.at(0,-h*.5-.42,i*4-4,()=>k.cylinder('lavaRock',0,0,0,4.7,5.6,h,8),0,[1,1,.63])
  }
  k.box('lavaGlass',0,-.63,0,9.82,1.24,12,0,0,0,0xf69054)
  const vein=i=>[i===0||i===8?0:1.32*Math.sin((phase*8+i)*1.31),.018,i*1.5-6]
  for(let i=0;i<8;i++){
    const a=vein(i),b=vein(i+1),dx=b[0]-a[0],x=(a[0]+b[0])*.5,z=a[2]+.75
    k.box('scoria',x,0,z,i%3===phase ? .74 : .39,.025,Math.hypot(dx,1.5),0,Math.atan2(dx,1.5))
    if((i+phase)%3)k.rod('magma',a,b,.07)
    // 熔壳靠冷壁积聚，局部沿支裂隙向沟心伸出。错开相邻沟段的密集侧。
    const j=phase*8+i
    for(const side of sides){
      const wave=Math.sin(j*1.76+side*2.1)
      if(wave<-.71)continue
      const r=.61+.28*wave+.19*Math.cos(j*3.4)
      const u=side*(3.86-.57*wave)+x*.27,v=z+.38*Math.sin(j*2.15)
      k.at(u,0,v,()=>k.cylinder(wave>.37?'slag':'lavaRock',0,-.23,0,r,r+.59,.71+.31*wave,5+j%3),j*.72,[1.32,1,1.51+.53*wave])
      if(wave>.16){
        const q=x+side*(1.3+.46*wave)
        k.rod('magma',[x,.032,z],[q,.037,z-.61],.046)
        k.at(q,.026,z-.12,()=>k.cylinder('slag',0,-.16,0,r*.43,r*.72,.52,5),j*.36,[1,1,.71])
      }
    }
  }
}

function ironStairs(k,c,base){
  const pts=c.steps.anchors
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],yaw=Math.atan2(b.x-a.x,b.z-a.z)
    // 与编译器一致，落脚高程为本级后端。斜撑压在踢面以下。
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,len=Math.hypot(a.x-b.x,a.z-b.z)
    if(len<.01)continue
    if(i%4===1||len>.6){
      const bottom=base-.11,top=Math.min(a.y,b.y)-.19
      k.box('lavaRock',x,(bottom+top)/2,z,c.width*.83,top-bottom,Math.max(.63,len),0,yaw)
    }
    const lehr=c.id.endsWith('.blower')
    if(k.lod)k.box(lehr?'granite':'plate',x,b.y+.009,z,c.width-.09,.02,len+.005,0,yaw)
    if(lehr)k.box('axle',x,b.y+.026,z,c.width-.16,.021,.063,0,yaw)
    if(c.id.endsWith('.caldera')&&Math.abs(a.y-b.y)<.01)continue
    for(const sign of sides){
      const u=Math.cos(yaw)*sign*(c.width*.5-.05),v=-Math.sin(yaw)*sign*(c.width*.5-.05)
      const h=lehr?.59:.9
      if(i%4===1||i===pts.length-1)k.rod('cast',[x+u,b.y-.18,z+v],[x+u,b.y+h+.02,z+v],.056)
      k.rod(lehr?'patina':'pipe',[a.x+u,a.y+h,a.z+v],[b.x+u,b.y+h,b.z+v],.058)
    }
  }
}

// 跨谷连接在快照中已转到本区坐标。按实长分档，坡上运矿、桥下通风，井笼沿双绳运行。
function viaduct(k,ctx,c,base){
  const lift=c.kind==='lift',line=c.steps?.anchors??c.centerline
  if(c.kind==='bridge'){
    separate(k,ctx,c.id+'/truss','bridge',g=>girder(g,c))
    return
  }
  if(!lift)girder(k,c)
  if(['rail','ramp'].includes(c.kind))oreLine(k,c)
  const runs=[]
  let length=0
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],run=Math.hypot(a.x-b.x,a.z-b.z)
    if(run<.01)continue
    runs.push({a,b,run,start:length})
    length+=run
    if(lift)for(const s of sides){
      const x=s*(b.z-a.z)/run,z=s*(a.x-b.x)/run
      k.rod('cast',[a.x+x,a.y+3.8,a.z+z],[b.x+x,b.y+3.8,b.z+z],.087)
    }
  }
  // 蒸汽双管在端架封口。端架和管线共用包围盒，中间的承托架可独立让视。
  if(c.kind==='tunnel'&&runs.length)separate(k,ctx,c.id+'/pipeRack','lot',g=>{
    for(const {a,b,run} of runs){
      const dx=(b.z-a.z)/run,dz=(a.x-b.x)/run
      const side=(p,v,h)=>[p.x+dx*v,p.y+h,p.z+dz*v]
      for(const s of sides){
        const off=s*c.width*.39
        g.rod(s<0?'pipe':'cast',side(a,off,3.44),side(b,off,3.44),.23)
      }
      for(const p of [a,b]){
        if(p!==runs[0].a&&p!==runs.at(-1).b)continue
        const w=c.width*.5+.14
        g.rod('cast',side(p,-w,3.14),side(p,w,3.14),.14)
        for(const s of sides){
          g.rod('cast',side(p,s*w,-.46),side(p,s*w,3.28),.13)
          const [x,y,z]=side(p,s*c.width*.39,3.44),lip=p===a?.15:-.15
          g.rod('flue',[x,y,z],[x-dz*lip,y,z+dx*lip],.28)
        }
      }
    }
  })
  const count=Math.ceil(length/9.5)
  for(let i=0;i<count;i++){
    const at=(i+.5)*length/count
    const {a,b,run,start}=runs.find(r=>r.start+r.run>=at)
    const t=(at-start)/run,yaw=Math.atan2(b.x-a.x,b.z-a.z)
    const x=a.x+t*(b.x-a.x),y=a.y+t*(b.y-a.y),z=a.z+t*(b.z-a.z)
    const drop=y-Math.min(base-6,a.y-5,b.y-5),span=c.width*.5+.15
    separate(k,ctx,c.id+'/trestle/'+i,'lot',g=>g.at(x,y,z,()=>{
      g.box('cast',0,-.52,0,c.width+.77,.48,1.16)
      for(const s of sides){
        if(i%3===1)g.box('cast',s*span,-drop*.5,0,.81,drop-.52,.86)
        else g.cylinder('strataRock',s*span,-drop*.5,0,.39,.81,drop-.52,8)
        g.rod('cast',[s*span,-3.12,0],[-s*span,-.57,0],.12)
        if(lift||c.kind==='tunnel')g.box('cast',s*span,1.81,0,.22,4.68,.32)
      }
      if(lift||c.kind==='tunnel'){
        g.box('roof',0,4.02,0,span*2+.68,.35,1.14)
        if(lift)for(const s of sides)g.ring('axle',s,3.87,0,.36,.088,0,tau/4)
      }
    },yaw))
    if(k.lod)separate(k,ctx,c.id+'/miner/'+i,'fixture',g=>g.at(x,y,z,()=>{
      g.addModel('street.streetLight.minerLamp',{x:i%2?span:-span,scale:.66,lights:false})
    },yaw))
  }
}
