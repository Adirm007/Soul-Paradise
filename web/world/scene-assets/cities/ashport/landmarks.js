import {studio, motion, sides, tau, slug} from './materials.js'
const {sin,cos,PI,atan2}=Math
const flat=PI/2

export function swell(k,ctx,id,x,y,z,width,depth) {
  const {b,lod}=studio(k,ctx)
  b('bluewater',x,y-.18,z,width,.36,depth)
  if(!lod)return
  motion(k,ctx,id,[x,y+.05,z],(q,t)=>{
    const {b}=studio(q,ctx)
    for(let i=0;i<(lod>1?58:26);i++) {
      const u=((i*31)%59)/59-.5,v=((i*17)%53)/53-.5
      b(i%5?'surf':'fog',u*width*.88,.021*sin(i)+.014*sin(t),v*depth*.9,.2+.09*(i%8),.03,.056,0,.11*sin(i))
    }
  },(g,t)=>{
    g.position.x=x+.24*sin(.94*t)
    g.position.z=z+.23*cos(t*.73)
    g.position.y=y+.047+.023*sin(t*1.47)
  })
}

function lantern(k,ctx) {
  const {b,c,o,s,r,light,lod}=studio(k,ctx)
  const active=ctx.beaconOn!==false && ctx.lightsOn!==false
  c('rivet',0,60.37,-8,4.26,3.1,1.26,16)
  c('jade',0,66.8,-8,.84,4.22,3.1,16)
  c('brasswork',0,68.98,-8,.05,.71,2.04)
  for(const y of [61,62,65.28])o('brasswork',0,y,-8,y===62?4.27:3.94,.116,flat)
  for(let i=0;i<16;i++) {
    const a=i*tau/16,x=cos(a),z=sin(a)
    b('rivet',x*4.23,61.53,-8+z*4.23,.093,1.14,.093)
    if(!(i%2)) b('tar',x*3.64,63.16,-8+z*3.64,.17,4.4,.17)
    if(lod)b('fog',x*3.38,63.16,-8+z*3.38,.07,4.2,1.31,0,-a)
  }
  c(active?'beacon':'cliff',0,63.1,-8,1.2,1.2,3.6)
  if(!active)return
  light('lens',[0,63,-8],0xb6eeff,12,21,.06,.42)
  motion(k,ctx,'fresnel',[0,63.16,-8],(q,t)=>{
    q.withTransform({yaw:t*.24},()=>{
      const {o,b,s,r}=studio(q,ctx)
      for(let j=1;j<=6;j++) o('cod',2.94-j*.116,0,0,.3*j,.133,0,flat)
      o('brasswork',2.2,0,0,1.99,.16,0,flat)
      s('beacon',2.92,0,0,.34,.77,.77)
      b('jade',-2.61,0,0,.24,3.64,2.7)
      for(const sign of sides) r('brasswork',[-2.65,sign*1.69,0],[2.23,sign*1.69,0],.087)
      // 将冷白光芯与两面雾片分开，外缘扩散，保留后景。
      r('beacon',[3,0,0],[32,-1.62,0],.058)
      for(let j=0;j<6;j++) {
        const d=6.5+6.4*j
        b('surf',d,-.053*d,0,6.44,.31+j*.36,2.22+j*.91,0,0,-.053)
        if(lod) for(const side of sides)
          b('fog',d,-.053*d,side*(.36+.062*d),6.5,1.2+.39*j,.06,0,-side*.062,-.053)
      }
      for(const u of sides) r('fog',[3,0,u*.8],[41,-2.15,u*1.44],.093)
    })
  },(g,t)=>{g.rotation.y=t*.24})
}

function lighthouse(k,ctx) {
  const {c,s,b,r,o,lod}=studio(k,ctx)
  c('cliff',0,2.6,-8,7.19,8,5.2,12)
  c('tar',0,6.66,-8,6.2,7.46,3.05,12)
  b('rusted',0,2.1,-.17,3.44,4.2,.57)
  o('brasswork',0,2.78,.19,.73,.16)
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
    const stone=west?'salt':'night',top=west?'stone':'tar'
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
        c('rivet',x,1.58,z,.09,.21,.58)
        c('amber',x,2.08,z,.184,.129,.6,6)
        c('rivet',x,2.5,z,.02,.29,.28,6)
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
    s('amber',0,4,z,.29,.44,.29)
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
          s('surf',x,y-.5,u*(z*1.1),.22,.22,.12)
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
  at(0,0,-8,()=>hull(k,ctx))
  at(-7,0,-14,()=>crane(k,ctx),-.47)
  at(8,0,-2,()=>crane(k,ctx),PI-.53,.69)
  k.contact(0,-2.55,-8,19,9)
}

function pier(k,ctx) {
  const {b,r,c,at}=studio(k,ctx)
  swell(k,ctx,'wake',0,-1.93,-9,20,18)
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
export function build(k,ctx) {return builders[slug(ctx)](k,ctx)}
