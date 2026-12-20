import {emitLight,around,sides,studio,motion,tau} from './materials.js'
import {fumes,fire,flume,gear,put} from './props.js'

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
  k.vault('patina',0,12.22,z,6.41,5.41)
  around(16,(u,v,a,i)=>{
    k.at(0,0,z,()=>{
      k.box('amber',0,10.64,6.31,1.43,2.08,.16)
      k.box('axle',0,10.64,6.41,.11,2.25,.15)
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
    put(k,'beacon',s*4.86,0,-1.62,1.49)
    flume(k,[s*6.7,1,-4.91],[s*6.7,12.67,-4.91],.52)
    k.cylinder('cog',s*6.7,13.31,-4.91,.073,.87,1.91,8)
  }
  k.box('axle',0,4.13,-1,5,.49,1.76)
  // 成对齿圈在 XY 平面逆向啮合。副轴直径减半、角速度加倍。
  for(const [x,y,r,n,speed] of [[0,7.54,2.91,32,.088],[4.3,7.54,1.455,16,-.176],[-4.3,7.54,1.455,16,-.176]]){
    k.rod('cast',[x,y,-4.33],[x,y,-.37],r*.13)
    motion(k,ctx,'axis'+x,[x,y,-.51],(t,phase=0)=>gear(t,0,0,0,r,n,(x? .19:0)-phase),
      sec=>({spin:speed*sec}))
  }
  k.rod('cog',[0,18,z],[0,23,z],.161)
  gear(k,0,22.1,z,1.33,18)
  emitLight(ctx,{id:'axis',position:[0,7,-.86],color:0xfd972d,intensity:9,distance:11,pulse:.11,frequency:1.1})
}

function chimneys(k,ctx){
  const towers=[[-6.51,-6.33,25,2.86],[0,-12.77,35,3.37],[6.51,-6.33,29,2.89]]
  for(const [x,z,h,r] of towers){
    k.contact(x,0,z,2*r+1,2*r+1)
    k.cylinder('lavaRock',x,2,z,r,r*1.21,4,10)
    k.cylinder('kiln',x,h*.5+1.9,z,r*.58,r,h-3.8,18)
    k.cylinder('flue',x,h-.05,z,r*.7,r*.63,1.74,18)
    k.cylinder('hotCrust',x,h+.84,z,r*.54,r*.54,.063,18)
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
    k.box('flue',x,1.71,z+r+.48,2.58,2.94,.79)
    for(let j=-3;j<=3;j++)k.box('magma',x+j*.31,1.69,z+r+.92,.18,1.71,.16)
    fumes(k,ctx,'smelt'+x,x,h+.59,z,r*1.23)
    if(k.lod)fire(k,ctx,'throat'+x,x,h+.83,z,r*.45)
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
}

// S4 的 structure 位于东界、yaw=0。门内朝西，桥板从界碑向 +X 延伸。
function bastion(k,ctx){
  k.at(0,0,0,bastionMasonry,-tau/4)
  for(const s of sides){
    fire(k,ctx,'rift'+s,12,.14,s*6.6,1.17)
    fumes(k,ctx,'outlet'+s,12,1,s*6.6,1.55,true)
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
    k.box('cast',s*2.84,.53,-11.3,.17,1.1,12.56)
    k.box('axle',s*2.84,1.12,-11.3,.23,.092,12.66)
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
  put(k,'railSignal',8.84,0,-1)
  put(k,'shotTray',-7,.07,-1)
}

function glassworks(k,ctx) {
  k.box('flue',0,3.76,-12.38,18,7.52,9.82)
  for(let j=-2;j<=2;j++){
    k.box('patina',j*3.5,8.11,-12.38,4,.29,10.46,0,0,.45)
    k.box('amber',j*3.5,7.95,-7.38,3.25,1.34,.16)
    for(let i=-2;i<=2;i++)k.box('cast',j*3.5+i*.68,7.97,-7.26,.086,1.59,.17)
    k.cylinder('kiln',j*3.5,10.6,-14.36,.59,.83,6.7+j*.64,10)
    k.ring('cast',j*3.5,13.74+j*.32,-14.36,.64,.12,tau/4)
  }
  for(const s of sides){
    for(let j=0;j<2;j++) {
      const x=s*(3.57+j*4.06),z=-5.1-j*.61
      k.cylinder('kiln',x,1.49,z,1.85,2.12,2.98,14)
      k.vault('kiln',x,2.9,z,1.86,1.96)
      k.cylinder('cast',x,5.42,z,.41,.73,1.72)
      flume(k,[x,6.29,z],[x,6.29,-9.55],.42)
      for(const y of [.34,2.77,3.4])k.ring('cast',x,y,z,2.1-y*.09,.092,tau/4)
      k.box('flue',x,1.38,z+1.94,2.17,2,.68)
      k.box('magma',x,1.45,z+2.32,1.68,1.34,.12)
      k.box('cast',x,.77,z+2.64,2.19,.17,.94)
      fire(k,ctx,'kiln'+x,x,.91,z+2.54,.89)
    }
    put(k,'ampoules',s*5.33,0,-1.04,1.41)
    k.box('patina',s*.87,2.21,-7.16,1.72,4.42,.42)
    k.box('cast',s*1.71,2.2,-.66,.27,4.43,.36)
  }
  k.box('axle',0,4.54,-3.91,3.91,.38,7.52)
  gear(k,0,4.43,-.49,1.19,18)
}

export const landmarks={axis_cathedral:axis,chimney_trio:chimneys,lava_gate:bastion,proving_range:range,glassworks_great:glassworks}
export function build(raw,ctx){
  landmarks[ctx.id.split('.').at(-1)](studio(raw,ctx),ctx)
}
