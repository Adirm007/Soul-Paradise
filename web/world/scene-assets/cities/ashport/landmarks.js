import {studio, motion, sides, tau, slug} from './materials.js'
const {sin,cos,PI,atan2}=Math
const flat=PI/2

// 水面按标高连续铺设，深度差来自不透明海床与岸礁。
export function swell(k,ctx,x,y,z,width,depth) {
  const {b}=studio(k,ctx)
  b('night',x,y-4.5,z,width,1,depth)
  b('bluewater',x,y-.045,z,width,.09,depth)
}

function lantern(k,ctx) {
  const {b,c,o,r,light,lod}=studio(k,ctx)
  const active=ctx.beaconOn!==false && ctx.lightsOn!==false
  c('rivet',0,60.37,-8,4.26,3.1,1.26,16)
  c('jade',0,66.8,-8,.84,4.22,3.1,16)
  k.add('spire',{z:-8,y:67.9,scale:[.94,.35,.94],remap:{stone:'copperPatina',tile:'bronze'},lights:false})
  for(const y of [61,62,65.28])o('brasswork',0,y,-8,y===62?4.27:3.94,.116,flat)
  for(let i=0;i<16;i++) {
    const a=i*tau/16,x=cos(a),z=sin(a)
    b('rivet',x*4.23,61.53,-8+z*4.23,.093,1.14,.093)
    if(!(i%2)) b('tar',x*3.64,63.16,-8+z*3.64,.17,4.4,.17)
    if(lod)r('jade',[x*4.18,65.34,-8+z*4.18],[x*.8,68.33,-8+z*.8],.079)
  }
  c(active?'beacon':'cliff',0,63.1,-8,1.2,1.2,3.6,16)
  if(!active)return
  // 固定出光口对着海面，内层菲涅尔镜鼓在它后方旋转。
  const angle=ctx.yaw??0
  light('lens',[3.44,63.15,-8],0xd6f6ff,8,32,.09,.48,
    {kind:'window',shaft:true,direction:[cos(angle),-.12,-sin(angle)],drop:3,pool:3})
  o('brasswork',3.52,63.16,-8,1.63,.17,0,flat)
  motion(k,ctx,'fresnel',[0,63.16,-8],(q,t)=>{
    q.withTransform({yaw:t*.24},()=>{
      const {o,b,r}=studio(q,ctx)
      for(const u of sides) {
        for(let j=1;j<=6;j++) o(j%2?'beacon':'jade',u*(2.94-j*.116),0,0,.3*j,.109,0,flat)
        o('brasswork',u*2.2,0,0,1.99,.16,0,flat)
        b('beacon',u*2.8,0,0,.22,1.18,.86)
        r('brasswork',[-2.22,u*1.99,0],[2.22,u*1.99,0],.087)
      }
    })
  },(g,t)=>{g.rotation.y=t*.24})
}

function lighthouse(k,ctx) {
  const {c,s,b,r,o,lod,light}=studio(k,ctx)
  c('cliff',0,2.6,-8,7.19,8,5.2,12)
  c('tar',0,6.66,-8,6.2,7.46,3.05,12)
  k.add('doorFrame',{z:.04,w:3.44,h:4.2,d:.6,tier:3,lights:false})
  for(const u of sides){
    k.add('gasLamp',{x:u*2.8,z:-.19,scale:1.23,lights:false})
    light('gate'+u,[u*2.8,3.02,-.19],0xffb963,1,7,.02,1.1,{pool:2.65,drop:3.02})
  }
  for(const u of sides) b('salt',2.04*u,2.37,-.41,.52,4.74,1.21)
  c('tar',0,33.75,-8,1.57,3.42,52.03,16)
  const point=(i,j)=>{
    const a=i*tau/8+PI/8,rad=6.1-j*.39
    return [rad*cos(a),8+j*5.2,-8+rad*sin(a)]
  }
  for(let j=0;j<10;j++){
    const y=8+j*5.2,rad=6.1-j*.39
    c(j%3?'rivet':'rusted',0,y,-8,rad+.29,rad+.1,.46,8)
    if(j%3===0) {
      o('rivet',0,y+1.28,-8,rad+.44,.094,flat)
      c('tar',0,y+.07,-8,rad+.64,rad+.42,.28,16)
    }
    for(let i=0;i<8;i++) {
      r('tar',point(i,j),point(i,j+1),.34-j*.017)
      r('rivet',point(i,j),point(i+1,j+1),.124)
      if(lod) {
        r('rivet',point(i+1,j),point(i,j+1),.11)
        s('rusted',...point(i,j),.39)
        if(j%3===0){
          const [x,,z]=point(i,j)
          r('rivet',[x,y,z],[x*1.1,y+1.27,-8+(z+8)*1.1],.083)
        }
      }
    }
    if(lod) {
      for(const u of sides)r('rusted',[u*.58,y,-8+rad],[u*.58,y+5.2,-8+rad-.39],.058)
      for(let n=1;n<=10;n++)b('rivet',0,y+n*.52,-8+rad-n*.039,1.21,.08,.17)
      b(j%3?'amber':'tar',0,y+2,-4.5-.187*j,.75,1.35,.36)
    }
  }
  lantern(k,ctx)
  k.contact(0,0,-8,17.4,17.4)
}

function bridge(k,ctx) {
  const {b,c,r,s,o,light,lod}=studio(k,ctx)
  const hour=ctx.localHour??(typeof ctx.timeOfDay==='number'?ctx.timeOfDay:null)
  const lit=hour!=null?hour>=6 && hour<18:!['night','cityNight'].includes(ctx.timeOfDay)
  for(const u of sides) {
    const west=u<0 && lit
    const stone=west?'salt':'night',top=west?'quay':'tar'
    b(top,u*8,-.36,0,16,.72,6)
    for(let j=0;j<16;j++){
      const x=u*(j+.5)
      if(lod) for(let n=0;n<6;n++)
        b((n+j)%3?top:stone,x,-.036,-2.5+n,.97,.08,.973)
      for(const sign of sides) {
        b(stone,x,.24,sign*2.81,.99,.48,.38)
        b(top,x,.53,sign*2.81,.99,.12,.46)
      }
    }
    for(let j=0;j<2;j++) {
      const x=u*(4+8*j)
      // 放射拱券，拱腹内弧从 -5.35 起，实心填肩止于桥板底面。
      for(let n=0;n<15;n++) {
        const a=PI*(n+.5)/15
        b(stone,x+3.79*cos(a),-5.35+3.79*sin(a),0,.81,.845,5.91,0,0,a)
        if(lod)for(const v of sides)
          b(top,x+3.78*cos(a),-5.35+3.78*sin(a),v*3,.89,.78,.21,0,0,a)
      }
      for(let n=-7;n<=7;n++) {
        const h=4.74-Math.sqrt(4.06**2-(n*.5)**2)
        b(stone,x+n*.5,-.69-h/2,0,.51,h,5.81)
      }
    }
    for(let j=1;j<=4;j++)for(const v of sides) {
      const x=u*(j===4?15.61:j*4), z=v*2.76
      b(stone,x,.62,z,.69,1.24,.69)
      b(top,x,1.28,z,.8,.15,.8)
      if(j%2===0) {
        k.add('gasLamp',{x,y:1.355,z,scale:.66,lights:false})
        light('span'+x+'/'+v,[x,2.98,z],0xffb46c,.9,7,.025,1.6,{pool:2.2,drop:2.94})
      }
      if(west && j<3) {
        b(j===1?'sail':'signal',x-1.42,.28,z+v*.27,2.25,1.37,.073)
        b('sail',x-1.42,.79,z,2.25,.54,.64)
        for(let i=0;i<6;i++) b('indigo',x-2.41+i*.38,.24,z+v*.315,.052,1.3,.04)
      }
    }
  }
  for(const x of [-16,-8,0,8,16]) {
    const mat=x<0&&lit?'salt':'night'
    b(mat,x,-5,0,1.22,8.8,5.92)
    for(const v of sides)c(mat,x,-7,v*2.8,.73,1.1,4.58,6)
    b(mat,x,-5.37,0,1.58,.34,6.72)
  }
  for(const v of sides){
    const z=v*2.72
    c('cliff',0,1.86,z,.37,.54,3.72,8)
    c('brasswork',0,3.51,z,.57,.55,.28)
    c('amber',0,4,z,.22,.26,.7,8)
    o('rivet',0,4,z,.61,.075)
    light('line'+v,[0,4,z],0xffbc78,1.28,4.6)
    for(let i=0;i<4;i++) r('brasswork',[0,1+i*.46,z-.39*v],[0,1.18+i*.46,z-.39*v],.084)
  }
  if(lit){
    // 过界时全局环境光变暗，桥西仍留晒被栏的暖反射。
    for(const x of [-12,-5])light('west'+x,[x,3.8,0],0xffdfa3,2.9,7.6)
    for(let j=0;j<13;j++)b('hemp',-15+j,.014,-2.16,.97,.02,.16)
  }
  b('brasswork',0,.013,0,.11,.019,5.08)
}

function crane(k,ctx) {
  const {b,c,o,r,s,lod}=studio(k,ctx)
  c('cliff',0,1,0,1.52,1.71,2,8)
  c('rusted',0,2.15,0,1.63,1.6,.41,16)
  for(const z of sides) {
    r('rivet',[-1.11,2.26,z*.96],[0,10,z*.63],.2)
    r('rivet',[1.11,2.26,z*.96],[0,10,z*.63],.2)
    r('rusted',[0,5,z*.78],[9,8.78,z*.28],.22)
    r('tar',[0,10,z*.62],[9,8.78,z*.28],.052)
    o('brasswork',0,10,z*.63,.7,.11)
    if(lod)for(let j=0;j<5;j++) {
      r('rivet',[0,5-j*.54,z*.79],[1,5.54-j*.54,z*.79],.058)
      r('rivet',[j*1.5,5.06+j*.63,z*.54],[(j+1)*1.5,5.69+j*.63,-z*.54],.078)
    }
  }
  b('tar',-1.51,6.1,0,2.34,1.42,2.5)
  for(const z of sides) r('tar',[9,8.78,z*.21],[9,5.22,z*.18],.052)
  s('rivet',9,5.12,0,.29,.33,.29)
  o('brasswork',9,4.59,0,.44,.11)
}

// 可从船坞两侧看见铆接接缝、分段升高的首尾和靠近龙骨处的收腰。
export function hull(k,ctx) {
  const {b,r,o,s,c,lod}=studio(k,ctx)
  const width=x=>.35+2.41*(1-Math.pow(Math.abs(x)/9,3))
  const sheer=x=>1.74+1.36*Math.pow(Math.abs(x)/9,4)
  b('tar',0,-1,0,17.8,.42,.56)
  for(let i=-9;i<9;i++) {
    const x=i+.5,z=width(x),y=sheer(x)
    b('deck',x,y,0,1.023,.26,z*2)
    b('rivet',x,(y-.92)/2,0,1.01,y+.92,z*1.31)
    for(const u of sides) {
      const a=-u*atan2(width(i+1)-width(i),1)
      b('rusted',x,.07,z*u*.76,1.06,.38,z*.58,0,a*.74)
      b('tar',x,(y+.11)/2,u*z*.91,1.07,y-.08,z*.36,0,a)
      b('brasswork',x,y+.1,u*z,1.21,.11,.13,0,a)
      r('rivet',[i,sheer(i)+.75,u*width(i)],[i+1,sheer(i+1)+.75,u*width(i+1)],.046)
      if(lod) {
        r('rivet',[i,sheer(i),u*width(i)],[i,sheer(i)+.76,u*width(i)],.049)
        r('rusted',[i,-1,0],[i,.12,u*width(i)*.99],.081)
        if(i%2) {
          o('brasswork',x,y-.5,u*(z*1.1),.235,.055,0,a)
          b(i%3?'pane':'amber',x,y-.5,u*(z*1.1),.34,.34,.08,0,a)
        }
        for(const dx of [-.35,.35])s('rivet',x+dx,y-.92,u*(z*1.104),.066)
      }
    }
  }
  b('reef',-1.4,2.73,0,6.4,1.79,3.54)
  b('deck',-1.4,3.69,0,6.65,.23,3.85)
  for(const u of sides){
    for(let i=0;i<6;i++)b('indigo',-3.86+i,3,u*1.79,.78,.72,.08)
    c('rusted',-1.23+u*1.33,5.34,0,.58,.73,3.34)
    c('tar',-1.23+u*1.33,6.77,0,.73,.74,.66)
    const x=u*5.36
    r('pitch',[x,1.74,0],[x,9.35,0],.14)
    r('pitch',[x,7.1,-2.43],[x,7.1,2.43],.12)
    r('hemp',[x,9.31,0],[u*8.56,3,0],.046)
    for(const v of sides) {
      for(let n=-1;n<=1;n++)r('hemp',[x+n,2,v*2.09],[x+n*.12,7.28,0],.035)
      if(lod)for(let n=1;n<11;n++){
        const w=1-n*.08
        r('hemp',[x-w,2+n*.48,v*(2.09-n*.19)],[x+w,2+n*.48,v*(2.09-n*.19)],.025)
      }
    }
  }
  r('hemp',[-5.36,9.35,0],[5.36,9.35,0],.047)
  b('signal',6.22,8.68,0,1.74,1.14,.068)
  b('sail',6.22,8.66,0,.37,1.15,.08)
}

function dock(k,ctx) {
  const {b,at,r,lod}=studio(k,ctx)
  b('cliff',0,-2.82,-9,20,.53,18)
  for(const u of sides)b('cliff',u*9.75,-1.29,-9,.5,2.58,18)
  b('cliff',0,-1.29,-17,20,2.58,2)
  for(const u of sides) {
    for(let i=0;i<4;i++) b('salt',0,-.34-i*.64,-8+u*(7-i*.64),20,.65,2.04)
    for(let i=-4;i<=4;i++) {
      b('pitch',i*2,-1.63,-8,.59,1.83,5.85)
      r('rusted',[i*2,-2.37,-8+u*3.6],[i*2,.66,-8+u*1.61],.19)
      if(lod) b('rivet',i*2,.04,-8+u*6.3,1.94,.07,.16)
    }
  }
  for(const x of [-6,6])k.add('winch',{x,z:-1,yaw:PI,scale:.68})
  at(0,0,-8,()=>hull(k,ctx))
  at(-7,0,-14,()=>crane(k,ctx),-.47)
  at(8,0,-2,()=>crane(k,ctx),PI-.53,.69)
  k.contact(0,-2.55,-8,19,9)
}

function pier(k,ctx) {
  const {b,r,c,at}=studio(k,ctx)
  swell(k,ctx,0,-2,-9,20,18)
  k.add('crates',{x:3.6,z:-11,y:-.18,scale:.76})
  at(0,-2.02,-11,()=>hull(k,ctx),0,.96)
  for(let j=0;j<16;j++) b('deck',0,-.19,-.24-j*.5,3.25,.37,.47)
  for(const u of sides)for(let j=0;j<4;j++){
    c('pitch',u*1.64,-1,-.36-j*2,.19,.27,3.86)
    c('brasswork',u*1.64,.99,-.36-j*2,.23,.23,.14)
    if(j<3)r('hemp',[u*1.64,.82,-.36-j*2],[u*1.64,.82,-2.36-j*2],.053)
  }
}

const builders={great_lighthouse:lighthouse,east_bridge:bridge,drydock_one:dock,pier_ironship:pier}
export const landmarks=Object.keys(builders)
// 门牌只负责本地占地；桥跨、船肋和龙门吊属于街区，切屋顶时不会随值房消失。
function quayOffice(k,ctx,id,w,d) {
  const {b,c,r,o,add,model}=studio(k,ctx)
  const shed=id==='drydock_one',ticket=id==='pier_ironship'
  const h=shed?6.44:3.1,ink=ticket?'indigo':'rusted',stone=shed?'granitePier':'caulk'
  b(stone,0,h*.5,-d*.5,w,h,d)
  b('pitch',0,.25,-d*.5,w+.16,.5,d+.17)
  const n=shed?6:3
  for(let j=0;j<n;j++){
    const x=((j+.5)/n-.5)*w
    b('pulley',x,h-1,-.03,w/n-.09,1.52,.29)
    b(j%2?'amber':'pane',x,h-1,.12,w/n-.23,1.34,.13)
    b('pitch',x,h-.94,.22,w/n,.09,.12)
  }
  for(const u of sides) {
    b('pulley',u*(w/2-.12),h*.5,.05,.26,h,.31)
    b(ink,u*w*.36,h-.04,-d/2,.14,.45,d+.3)
    o('brasswork',u*(w/2+.04),h*.46,-d*.5,Math.min(.61,d*.3),.068,0,flat)
    if(shed) {
      b('pitch',u*2.6,1.5,.12,2.48,3,.33)
      for(const v of sides)r('pulley',[u*2.6+v,0,.37],[u*2.6-v,3,.37],.091)
      c('tar',u*2.6,h,-d+.8,.47,.67,4.61,10)
    }
  }
  model(ctx.lot.roof,{y:h,z:-d*.5,w:w+.48,d:d+.57,h:shed?2:.9,remap:{slateRoof:'ashportRoofZinc'}},
    ()=>b('zinc',0,h,-d*.5,w+.56,.29,d+.64))
  if(shed)add('doorFrame',{z:.19,w:2.12,h:3})
  else {
    b(ink,0,2.95,.49,w+.17,.18,1.23,.18)
    b('caulk',0,1.08,.27,w-.15,.14,.62)
    c('pulley',0,h+1.38,-d*.5,.068,.083,3.92)
    b(ticket?'signal':'sail',.49,h+2.92,-d*.5,1,.64,.08)
  }
}

// 跨河钢肋从两桥台向上抛起，中心折线和界灯与 +1.2 m 的可走驼峰对齐。
export function tideArch(k,ctx) {
  const {b,c,r,s,light,lod}=studio(k,ctx)
  const crown=ctx.districtLayout.surfaces.find(s=>s.id.endsWith('.meridian'))
  const y=crown.elevation.y,half=crown.outline[1].x
  for(const side of sides) {
    const z=side*3.14
    const rib=x=>[x,y-.94+8.15*(1-(x/14)**2),z]
    for(let j=-14;j<14;j++) {
      const a=rib(j),end=rib(j+1)
      r('pulley',a,end,.218)
      r('rusted',[j,a[1]-.46,z],[j+1,end[1]-.46,z],.113)
      if(j%2===0) {
        const deckY=y*Math.max(0,Math.min(1,(11-Math.abs(j))/(11-half)))
        if(Math.abs(j)>2||side<0) {
          r('pulley',[j,deckY-.24,z],a,.087)
          b('granitePier',j,deckY-.34,z,.41,.86,.53)
        }
        b('rusted',j,a[1],z,.47,.63,.48)
        if(lod)for(const v of sides)s('brasswork',j+v*.14,a[1]+v*.16,z+side*.25,.062)
      }
    }
    for(const u of sides) {
      const x=u*12.2
      c('granitePier',x,-4.67,z,.72,1,9.56,8)
      c('spume',x,-3-ctx.districtLayout.origin.y+.09,z,1.01,1.04,.54,8)
      c('granitePier',x,.05,z,1.11,.92,.58,8)
      for(let j=0;j<6;j++) {
        const dx=u*(3+j*1.3)
        r('pulley',[dx,y-.34,z],[dx+u*1.3,y-1.26,z],.083)
        r('pulley',[dx,y-1.26,z],[dx+u*1.3,y-.34,z],.083)
      }
      r('pulley',[u*12.2,y-1.25,z],[0,y-1.25,z],.14)
    }
    light('meridian'+side,[0,y+3.1,z],side>0?0xffaf64:0x85dfef,1.7,7,.024)
  }
  for(let i=-9;i<=9;i+=3) {
    const y0=y-.94+8.15*(1-(i/14)**2)
    r('pulley',[i,y0,-3.14],[i,y0,3.14],.108)
    if(lod)for(const sign of sides)r('rusted',[i,y0-.9,sign*3.14],[i,y0,sign*1.9],.074)
  }
  b('brasswork',0,y+.014,0,.116,.028,5.41)
}

export function build(k,ctx) {
  const id=slug(ctx)
  if(!ctx.lot)return builders[id](k,ctx)
  const {footprint:[a,b,,c]}=ctx.lot
  const w=Math.hypot(a.x-b.x,a.z-b.z),d=Math.hypot(a.x-c.x,a.z-c.z)
  if(id==='great_lighthouse') {
    // 保留 70 米塔高及菲涅尔镜运动，仅按本地塔身基座收紧径向尺寸。
    const sx=w/16,sz=d/16
    const local=([x,y,z])=>[x*sx,y,z*sz]
    const register=typeof ctx.light==='function'?ctx.light:ctx.addLight
    const scaled={...ctx,light:spec=>register?.({...spec,position:local(spec.position)})}
    if(ctx.motion)scaled.motion=spec=>ctx.motion({...spec,pivot:local(spec.pivot),
      draw:q=>q.withTransform({scale:[sx,1,sz]},()=>spec.draw(q))})
    k.withTransform({scale:[sx,1,sz]},()=>lighthouse(k,scaled))
    k.add('doorFrame',{w:2.45,h:3.4,d:.38,z:.17,lights:false})
  }else if(id==='drydock_one')quayOffice(k,ctx,id,w,d)
  else {
    // 无房间的界灯房和船票窗以工作面为外部交互点，回退到门槛建模。
    const [{at,front}]=ctx.lot.workface
    const run=Math.hypot(front.x-at.x,front.z-at.z)
    k.withTransform({z:-run},()=>quayOffice(k,ctx,id,w,d))
  }
  return true
}
