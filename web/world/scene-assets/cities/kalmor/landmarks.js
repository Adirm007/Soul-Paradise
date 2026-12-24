import {lotFrame} from '../../terrain-skin.js'
import {detail,around,sides,studio,motion,tau,emitLight} from './materials.js'
import {chain,heat,throat,flume,gear,put} from './props.js'

function axis(k,ctx) {
  const z=-9.44
  k.contact(0,0,z,19.6,17)
  // 八角黑石下殿，内收的亮窗鼓座，十六道铜肋穿入轴塔。
  for(const [mat,y,a,b,h,n] of [
    ['lavaRock',.62,8.3,8.49,1.24,16],['cast',4.6,7.5,7.99,7.11,16],
    ['axle',8.21,7.91,7.67,.42,16],['patina',8.89,6.37,7.84,1.15,16],
    ['lavaRock',10.67,6.35,6.35,2.78,16],['cog',12.1,6.6,6.6,.38,24],
    ['cast',17.73,1.63,2.04,2.38,12],['patina',20,.25,2.12,2.67,12]
  ])k.cylinder(mat,0,y,z,a,b,h,n)
  k.add('dome',{y:12.22,z,w:12.81,d:12.81,h:5.41,remap:{stone:'basalt'}})
  around(16,(u,v,a,i)=>{
    k.at(0,0,z,()=>{
      k.add('stainedWindow',{y:9.53,z:6.33,w:1.59,h:2.24,mat:'basalt',lights:false})
      if(i) {
        k.box('lavaRock',0,4.07,7.45,1.06,8.14,1.25)
        k.box('cog',0,6.91,8.15,.31,2.16,.21)
        k.box('magma',1.38,4.66,7.61,.67,4.44,.14)
        k.rod('cast',[0,1,8.61],[0,5.87,7.73],.32)
      }
      for(let j=0;j<6;j++){
        const at=p=>[0,12.25+5.54*Math.sin(p*tau/24),6.54*Math.cos(p*tau/24)]
        k.rod(i%2?'axle':'cog',at(j),at(j+1),i%2? .084:.144)
      }
    },a)
  })
  for(const s of sides){
    k.box('lavaRock',s*2.52,4,-1.53,1.68,8,2.57)
    k.box('cog',s*2.52,4,-.21,.32,7.93,.18)
    k.box('cast',s*.83,2.07,-1.17,1.61,4.14,.46)
    k.box('magma',s*1.32,2.64,-.92,.11,2.48,.064)
    k.add('gasLamp',{x:s*4.64,z:-1.18})
    k.add('boiler',{x:s*6.23,z:-2.75,scale:1.32,lights:false})
    heat(ctx,'retort'+s,s*6.23,1.36,-1.18,3.81)
    chain(k,s*3.69,6.34,-.75,3.7)
    k.ring('cog',s*3.69,2.55,-.75,.17,.05)
    flume(k,[s*6.7,1,-4.91],[s*6.7,12.67,-4.91],.52)
    k.cylinder('cog',s*6.7,13.31,-4.91,.073,.87,1.91,8)
  }
  k.add('doorFrame',{w:3.48,h:4.09,d:.42,z:-.78})
  k.box('axle',0,4.13,-1,5,.49,1.76)
  // 中央主轴的背火透过旋转的辐条，两侧保留深色齿隙。
  k.rod('flue',[0,7.54,-2.36],[0,7.54,-1.22],2.77)
  k.ring('magma',0,7.54,-1.19,2.07,.18)
  k.ring('axle',0,7.54,-1.21,2.46,.12)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    k.box('hotCrust',1.39*Math.sin(a),7.54+1.39*Math.cos(a),-1.12,.49,.83,.14,0,0,-a)
  }
  // 成对齿圈在 XY 平面逆向啮合。副轴直径减半、角速度加倍。
  for(const [x,y,r,n,speed] of [[0,7.54,2.91,32,.088],[4.3,7.54,1.455,16,-.176],[-4.3,7.54,1.455,16,-.176]]){
    k.rod('cast',[x,y,-4.33],[x,y,-.37],r*.13)
    motion(k,ctx,'axis'+x,[x,y,-.51],(t,phase=0)=>gear(t,0,0,0,r,n,(x? .19:0)-phase),
      sec=>({spin:speed*sec}))
  }
  k.rod('cog',[0,18,z],[0,23,z],.161)
  gear(k,0,22.1,z,1.33,18)
  heat(ctx,'axis',0,7.54,-.04,5.2,1.55)
}

function pourSteel(k,ctx) {
  // 浮渣向包壁聚集，液面沿前缘缺口溢出。
  k.cylinder('seam',0,2.58,-4.41,1.18,.76,1.47,14)
  k.ring('cast',0,3.27,-4.41,1.17,.098,tau/4)
  k.cylinder('hotCrust',0,3.32,-4.41,1.06,1,.075,14)
  k.cylinder('oxide',-.03,3.355,-4.36,.85,.89,.03,13)
  k.cylinder('hotMetal',.04,3.37,-4.28,.57,.62,.019,11)
  k.cylinder('magma',.12,3.382,-4.21,.19,.23,.012,8)
  for(const [x,z,r] of [[-.68,-4.6,.22],[-.52,-4.71,.12],[.35,-5.1,.15],[.71,-4.45,.23],[.5,-3.82,.11],[-.35,-3.81,.16]]){
    k.cylinder('slag',x,3.39,z,r*.69,r,.084,5)
  }
  k.rod('oxide',[0,3.26,-3.91],[0,3.31,-3.16],.18)
  k.rod('hotMetal',[0,3.29,-3.89],[0,3.36,-3.16],.14)

  // 出口越过铁箍，向下收束。细流前侧露出亮纹，保留暗红的两边。
  const stream=[[0,3.36,-3.16,.155],[.012,3.06,-3.04,.137],[.029,2.54,-2.94,.11],
    [.02,1.78,-2.86,.094],[-.007,1.03,-2.8,.077],[-.02,.46,-2.76,.068]]
  for(let i=1;i<stream.length;i++){
    const [x,y,z,r]=stream[i-1],[u,v,w]=stream[i]
    k.rod('oxide',[x,y+.014,z],[u,v-.014,w],r)
    k.rod('hotMetal',[x,y,z+r*.69],[u,v,w+r*.69],r*.54)
  }

  k.box('lavaRock',0,.17,-2.81,3.94,.34,1.55)
  k.box('hotCrust',0,.36,-2.81,3.62,.071,1.32)
  for(const s of sides) {
    k.box('slag',0,.4,-2.81+s*.61,3.74,.11,.14)
    k.box('oxide',s*.75,.405,-2.77,1.49,.039,.32,0,s*.058)
  }
  for(const [x,z,len,d,a] of [[-1.26,-2.81,.26,.072,-.16],[-.75,-2.8,.43,.13,.09],
    [-.17,-2.74,.54,.17,-.09],[.46,-2.78,.31,.13,.19],[1.07,-2.84,.45,.081,-.11]]){
    k.box('hotMetal',x,.426,z,len,.031,d,0,a)
  }
  for(const [x,z] of [[-1.04,-2.94],[-.46,-2.65],[.23,-2.88],[.73,-2.7],[1.44,-2.97]]){
    k.cylinder('slag',x,.417,z,.087,.17,.067,6)
  }
  k.cylinder('oxide',-.02,.45,-2.76,.21,.34,.09,9)
  k.cylinder('magma',-.02,.494,-2.76,.108,.15,.031,7)
  if(k.lod)for(const [x,y,d,r] of [[-.45,.76,.15,.039],[.26,.91,-.07,.029],[.38,.64,.21,.047],
    [-.18,.72,-.17,.032],[.57,.56,-.19,.025],[-.67,.53,.06,.024]]){
    k.rod('oxide',[x*.29,.47,-2.76+d*.3],[x*.67,.47+(y-.47)*.74,-2.76+d*.7],r)
    k.ball('hotMetal',x,y,-2.76+d,r,r*1.4,r)
  }
  heat(ctx,'pour',-.44,1.36,-1.94,3.65,1.12)
  // 炉唇前的暗红回光斜掠槽座，外侧石阶借一片更宽的橙光，留出脚底接触影。
  emitLight(ctx,{id:'lipBounce',position:[.86,.72,-.94],color:0xe95726,
    intensity:.46,distance:3.2,pool:1.35,drop:.72})
  emitLight(ctx,{id:'stepBounce',position:[-.58,1.24,2.84],color:0xff8946,
    intensity:.82,distance:5.4,pool:2.45,drop:1.24})
}

function chimneys(k,ctx){
  const towers=[[-6.51,-6.33,25,2.86],[0,-12.77,35,3.37],[6.51,-6.33,29,2.89]]
  for(const [x,z,h,r] of towers){
    k.contact(x,0,z,2*r+1,2*r+1)
    k.cylinder('lavaRock',x,2,z,r,r*1.21,4,10)
    k.add('chimney',{x,z,scale:[r*1.16,h/7,r*1.16],remap:{weatheredStone:'basalt'}})
    k.cylinder('hotCrust',x,h-.07,z,r*.53,r*.53,.17,18)
    for(let i=0;i<8;i++){
      const y=4+(h-4)*i/8,rr=r*(1-.42*i/8)
      k.ring('cast',x,y,z,rr,.134,tau/4)
      if(i%3===0) {
        k.ring('cast',x,y,z,rr+.36,.34,tau/4)
        k.ring('axle',x,y+.93,z,rr+.61,.061,tau/4)
        if(k.lod)around(14,(u,v)=>k.box('cast',x+(rr+.61)*u,y+.48,z+(rr+.61)*v,.074,.91,.076))
      }
    }
    for(const s of sides){
      k.rod('cast',[x+s*.29,1,z+r+.47],[x+s*.29,h,z+r*.63+.24],.069)
      k.box('lavaRock',x+s*r*.61,2.43,z+r*.88,.83,4.86,1.19)
    }
    if(k.lod===2)for(let i=0;i<h*1.79;i++) k.box('axle',x,1+i*.53,z+r+.47-(r*.37+.23)*i*.53/(h-1),.59,.064,.086)
    throat(k,ctx,'throat'+x,x,0,z+r+.31,1.39)
    k.add('pipes',{x,y:3.91,z:z+r+.08,scale:1.23})
  }
  for(const s of sides){
    flume(k,[s*6.51,6.46,-6.33],[0,6.46,-12.77],.91)
    flume(k,[s*6.51,12.67,-6.33],[0,12.67,-12.77],.59)
    k.rod('cast',[s*6.51,3,-6.33],[0,16,-12.77],.19)
  }
  k.box('cast',0,9.07,-5.51,13.4,.51,2.28)
  for(let i=-6;i<6;i++){
    k.rod('axle',[i,8.87,-4.4],[i+1,7.7,-4.4],.098)
    k.rod('axle',[i+1,8.87,-4.4],[i,7.7,-4.4],.098)
  }
  k.box('cast',0,7.62,-4.4,13,.23,.26)
  k.add('railing',{z:-4.46,y:9.32,w:13,mat:'iron'})
  k.add('winch',{z:-5.42,y:9.32,scale:1.32})
  // 高炉前的倾注包由双链悬挂，包底留有铸铁浇道。
  for(const s of sides){
    chain(k,s*1.29,7.61,-4.41,4.28)
    k.rod('cast',[s*1.29,3.33,-4.41],[s*.82,2.7,-4.41],.088)
    k.add('boiler',{x:s*3.28,z:-7.29,lights:false})
    heat(ctx,'bank'+s,s*3.28,.98,-6.12)
  }
  pourSteel(k,ctx)
}

// S4 的 structure 位于东界、yaw=0。门内朝西，桥板从界碑向 +X 延伸。
function bastion(k,ctx){
  k.at(0,0,0,bastionMasonry,-tau/4)
  for(const s of sides){
    heat(ctx,'rift'+s,12,.75,s*6.6,4.19)
    heat(ctx,'gate'+s,2.79,3.96,s*6.6,4.53)
  }
}
function bastionMasonry(k){
  for(const s of sides){
    const x=s*6.6
    for(let i=-2;i<=2;i++){
      const h=10.9-Math.abs(i)*1.5
      k.cylinder('lavaRock',x+i*1.02,h*.5,-6,1.34,1.56,h,6)
      k.cylinder('cast',x+i*1.02,h,-6,1.42,1.34,.36,6)
      k.cylinder('hotCrust',x+i*1.02,h+.22,-6,1.3,1.33,.11,6)
    }
    detail(k,'nature.basaltColumn',{x:x+s*2.1,z:-5.3,w:2.63,h:9.1,d:3.51},
      g=>g.cylinder('lavaRock',0,4.55,0,1.13,1.59,9.1,6))
    k.box('flue',x,3.44,-4.23,4.88,6.88,1.12)
    k.box('magma',x,4.12,-3.61,1.67,4.7,.13)
    for(let j=-2;j<=2;j++) k.box('cast',x+.32*j,4.18,-3.52,.131,5,.16)
    k.box('cast',s*3.62,5.34,-5,.72,10.68,3.42)
    k.box('cog',s*3.62,5.34,-3.21,.18,10.68,.18)
    put(k,'beacon',s*3.92,0,-1.54,1.33)
    gear(k,x,7.21,-3.44,1.31,21)
    k.rod('axle',[x,7,-3.4],[s*2.39,11.77,-4],.113)
    // 熔脉曲折越过玄武岩柱，桥面从中间穿出。
    k.box('hotCrust',x,-.41,-12.66,6.36,.78,9.67)
    for(let j=0;j<10;j++){
      const at=i=>[x+Math.sin(i*1.71)*1.36,.04,-8.28-i*.89]
      k.rod('magma',at(j),at(j+1),.32)
      k.cylinder('slag',x+Math.cos(j)*1.87,.27,-8.9-j*.9,.51,.87,.73+.31*Math.cos(j),6)
    }
    for(const z of [-7.1,-11.3,-15.5])k.add('railing',{x:s*2.84,z,yaw:tau/4,w:4.2,h:1.12,trim:'basalt'})
  }
  k.box('lavaRock',0,10.34,-5,11,1.24,4.2)
  for(let i=-6;i<=6;i++){
    const a=i*.235
    k.box('clinker',3.83*Math.sin(a),5.18+3.83*Math.cos(a),-3.25,1.11,1.61,1.04,0,0,-a)
    k.cylinder('cast',i*.48,7.22,-5,.149,.014,2.19,5)
  }
  gear(k,0,10.68,-2.89,1.97,18)
  for(let j=0;j<30;j++) k.box('cast',0,-.17,-.29-j*.59,5.71,.34,.574)
  for(const s of sides)k.box('axle',s*1.31,.021,-8.91,.152,.042,17.76)
}

function range(k) {
  k.box('clinker',0,-.16,-8.93,18,.32,17.86)
  for(let j=0;j<5;j++){
    const x=(j-2)*3.39
    k.box('lavaRock',x,2.5,-16.71,3.38,5,1.92)
    for(let i=0;i<6;i++) k.box('resin',x,.41+i*.72,-15.64,3.31,.64,.61,-.23)
    k.box('cast',x,.027,-9,.081,.055,11.66)
    for(let i=0;i<4;i++)k.box('bone',x,.031,-4-i*2.46,1.21,.067,.098)
    put(k,'target',x,0,-14.41+j%3*1.62,1.31)
    k.box('resin',x,1,-3.12,2.51,.14,.84)
    for(const s of sides) k.box('cast',x+s*1,.47,-3.12,.12,.94,.63)
    put(k,j%2?'twinBarrel':'revolver',x,1.07,-3)
    k.box('axle',x,3.36,-2.03,3.43,.23,3.85,.13)
  }
  for(let j=-3;j<3;j++){
    const x=(j+.5)*3.39
    k.box('cast',x,1.68,-2.41,.19,3.36,.26)
    k.box('lavaRock',x,1.16,-4.19,.29,2.32,2.44)
  }
  k.add('pitchedRoof',{y:3.63,z:-2.03,w:17.4,d:4.35,h:1.43,mat:'rust'})
  for(const x of [-7.97,7.97]){
    k.add('crates',{x,z:-5.24,scale:.71})
    k.add('gasLamp',{x,z:-.63})
  }
  put(k,'railSignal',8.84,0,-1)
  put(k,'shotTray',-7,.07,-1)
}

function glassworks(k,ctx) {
  k.box('flue',0,3.76,-12.38,18,7.52,9.82)
  for(let j=-2;j<=2;j++){
    const x=j*3.5
    k.add('pitchedRoof',{x,y:7.48,z:-12.38,yaw:tau/4,w:10.43,d:3.53,h:1.66,mat:'copperPatina'})
    k.add('glassWindow',{x,y:6.01,z:-7.33,w:3.18,h:1.46,lights:false,remap:{light:'paper',stone:'iron'}})
    k.add('chimney',{x,y:7.27,z:-14.36,scale:[.82,1+j*.04,.82]})
  }
  for(const s of sides){
    for(let j=0;j<2;j++) {
      const x=s*(3.57+j*4.06),z=-5.1-j*.61
      k.cylinder('kiln',x,1.49,z,1.85,2.12,2.98,14)
      k.vault('kiln',x,2.9,z,1.86,1.96)
      k.cylinder('cast',x,5.42,z,.41,.73,1.72)
      flume(k,[x,6.29,z],[x,6.29,-9.55],.42)
      for(const y of [.34,2.77,3.4])k.ring('cast',x,y,z,2.1-y*.09,.092,tau/4)
      throat(k,ctx,'kiln'+x,x,.27,z+2.02,1.04)
      k.add('pipes',{x,y:2.78,z:z+1.81,scale:.84})
    }
    put(k,'ampoules',s*5.33,0,-1.04,1.41)
    k.box('patina',s*.87,2.21,-7.16,1.72,4.42,.42)
    k.box('cast',s*1.71,2.2,-.66,.27,4.43,.36)
  }
  k.add('vaultRib',{y:0,z:-4.77,w:3.62,h:4.56,d:5.35,mat:'basalt'})
  k.box('axle',0,4.54,-3.91,3.91,.38,7.52)
  gear(k,0,4.43,-.49,1.19,18)
}

export const landmarks={axis_cathedral:axis,chimney_trio:chimneys,lava_gate:bastion,proving_range:range,glassworks_great:glassworks}
export function build(raw,ctx){
  const id=ctx.id.split('.').at(-1),k=studio(raw,ctx)
  if(ctx.lot)return landmarkLot(k,ctx,id)
  landmarks[id](k,ctx)
}

// 非入内地标由工作面前的站位挂载，先退回到实际基座正面。
function landmarkLot(k,ctx,id){
  const {lot}=ctx,{w,d}=lotFrame(lot)
  const work=lot.workface?.[0]
  const z=work?-Math.hypot(work.front.x-work.at.x,work.front.z-work.at.z):0
  if(id==='axis_cathedral'){
    // 旧大殿的八角鼓座、窗肋和三只啮合齿轮保留；光源及转轴同步换算到新基座。
    const size=[w/18.7,.79,d/18.1],map=p=>p.map((n,i)=>n*size[i])
    const light=spec=>emitLight(ctx,{...spec,id:spec.id.split('.').at(-1),position:map(spec.position)})
    const geared={...ctx,light,motion:ctx.motion&&(({pivot,draw,update,id})=>{
      ctx.motion({id,pivot:map(pivot),draw,update(group,t){
        update(group,t)
        group.position.fromArray(map(pivot))
        group.scale.set(size[0],size[0],size[2])
      }})
    })}
    k.at(0,0,0,()=>axis(k,geared),0,size)
  }else if(id==='chimney_trio'){
    const south=z-.51
    k.box('lavaRock',0,1.29,z-d*.5,w,2.58,d)
    k.addModel('arch.chimneyStack.ironTriple.h24',{x:0,y:2.51,z:z-d*.53,w:w*.94,h:24,d:d*.79})
    k.box('cast',0,3.48,south,w,.38,1.27)
    for(const [i,offset] of [-1,0,1].entries()){
      const x=offset*w*.319
      throat(k,ctx,'hearth'+i,x,.09,z,.9)
      flume(k,[x,2.32,south],[x,6.9,south],.22)
      k.rod('axle',[x,6.9,south],[x,7.6,z-d*.41],.39)
      chain(k,x+.78,5.71,south,2.11)
    }
    for(const h of [4.23,9.61,13.4])flume(k,[-w*.36,h,z-d*.24],[w*.36,h,z-d*.24],.13)
    heat(ctx,'stack',0,2.36,z+.39,4.8,2.2)
  }else if(id==='glassworks_great'){
    // 排窑背靠锯齿高窗。四条上升烟管接入屋顶集气道。
    k.box('kiln',0,3.34,-d*.74,w,6.68,d*.52)
    k.addModel(lot.roof,{z:-d*.74,y:6.61,w:w+.23,d:d*.58,h:2.25,remap:{slateRoof:'kalmorRoofIron'}})
    for(const i of [-2,-1,1,2]){
      const x=Math.sign(i)*(1.44+Math.abs(i)*2.29),r=1.33,zz=-2.11-Math.abs(i)*.25
      k.cylinder('kiln',x,1.31,zz,r,r+.31,2.62,12)
      k.vault('kiln',x,2.59,zz,r,1.33)
      k.ring('cast',x,2.57,zz,r+.06,.08,tau/4)
      throat(k,ctx,'kiln'+i,x,.14,zz+r,.93)
      flume(k,[x,3.66,zz],[x,5.6,zz],.26)
      flume(k,[x,5.6,zz],[x,5.6,-d*.67],.28)
      k.addModel('arch.facadeBayRegional.kalmorGlassKiln.w45',{x,y:3.54,z:-d*.47,w:3,h:2.77,d:.53,lights:false})
    }
    k.addModel('arch.chimneyStack.pipeBundle.h12',{x:-w*.22,y:6.55,z:-d*.68,w:3,h:7.31,d:2.42})
    for(const s of sides){
      k.box('cast',s*1.36,1.85,-2,.21,3.7,4)
      put(k,'ampoules',s*2,0,-.42,.78)
    }
    k.add('doorFrame',{d:.52,w:2.62,h:3.4,z:-.08})
    k.box('roof',0,3.65,-2,3.71,.33,4.41)
    gear(k,0,3.46,0,.74,15)
  }else if(id==='proving_range'){
    // 雨棚与器材壁；露天靶列在区内另一端的低沙坑。
    k.box('lavaRock',0,2,-d*.68,w,4,d*.64)
    k.addModel(lot.roof,{y:4,z:-d*.53,w:w+.32,d:d+.25,h:.65})
    for(const sign of sides){
      const x=sign*w*.296
      k.box('cast',x,.91,-.74,w*.28,.21,1.28)
      put(k,sign<0?'shotTray':'twinBarrel',x,1.03,-.7,.97)
      for(const p of sides)k.box('cast',x+p*w*.14,1.96,-.48,.18,3.93,.21)
      k.box('roof',x,3.4,-1.34,w*.32,.19,3.17,.12)
      put(k,'target',x,1.19,-d*.33,.91)
    }
    k.add('doorFrame',{w:2.12,h:3,z:-.12})
    k.add('railing',{z:-.44,w:w-.46,y:4.57,mat:'iron'})
  }else if(id==='lava_gate'){
    // 门楼与吊桥都沿东西轴，北墩是蓝图中的工作面，门洞正对过城界动作。
    const bridge=z+4.6
    k.addModel('arch.shrineGate.drawbridgeGate.w8',{x:.62,z:bridge,yaw:-tau/4,w:12,h:9,d:3.4,
      remap:{weatheredStone:'kalmorBasaltCol',iron:'kalmorRoofIron'}})
    for(const s of sides){
      const post=bridge+(s<0?-5.76:3.86)
      k.cylinder('lavaRock',0,3.91,post,1.24,1.57,7.82,8)
      k.cylinder('roof',0,8.3,post,.39,1.67,1.54,8)
      k.at(-1.35,5.1,post,()=>gear(k,0,0,0,.92,15),-tau/4)
      put(k,'beacon',0,9,post,1.24)
      // 热源收在灯罩内，灯座离地高，不把整座门塔的高度当作灯的挂高。
      emitLight(ctx,{id:'beacon'+s,kind:'fire',position:[0,11.77,post],distance:3.6,drop:1.08,color:0xffad58})
    }
  }
  return true
}
