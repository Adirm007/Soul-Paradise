import { paint, repeat, sides, slug, tau } from './materials.js'
import { lotFrame } from '../../terrain-skin.js'
import { threshold } from './facades.js'
import { prop, vine, plant, planter, lamp } from './props.js'
const {sin,cos,PI,hypot,atan2}=Math

// 两端柱与木托夹住玻璃，按椭圆弧逐片放样。前后端扇面另做放射撑。
function conservatory(p,x,z,r,h,d,rise) {
  const {rod,box,ring,lod,fine}=p
  if(p.k.hasModel('arch.greenhouse.t2')){
    // GLB 的脊线沿 X，转至纵深并把玻璃暖房内地坪对齐栽培槽。
    const height=(h+rise)/.9585
    p.k.add('greenhouse',{x,y:-.0415*height,z,yaw:PI/2,w:d,h:height,d:r*2,tier:2,
      remap:{iron:'copperPatina',stone:'cedarWood'},lights:false})
    box('peel',x,-.48,z,r*2+.2,.5,d+.16)
    repeat(7,i=>p.cyl('wire',x,h+rise+.34,z+(i-3)*d/7,.016,.13,.93,8))
    return
  }
  const n=fine?18:10, bays=fine?8:4
  p.place(x,0,z,()=>{
    box('heart',0,-.32,0,r*2+.66,.64,d+.6)
    for (const s of sides) {
      // 侧墙的透明带放在横梁之间，内侧只有踢脚梁。
      box('verdigris',s*r,.24,0,.18,.48,d)
      box('flask',s*(r+.1),h/2,0,.052,h-.12,d)
      for(const y of [.2,h*.55,h])box('wire',s*(r+.13),y,0,.12,.095,d+.25)
      repeat(bays+1,i=>{
        const at=d*i/bays-d/2
        box('heart',s*(r+.08),h*.5,at,.23,h,.21)
        rod('verdigris',[s*r,h-.91,at],[s*(r-.8),h+rise*.48,at],.066)
        if(fine) ring('wire',s*(r+.22),h*.77,at-.37,.32,.034,0,PI/2)
      })
      const front=s*d/2
      box('flask',0,h/2,front,r*2,h,.08)
      repeat(7,i=>box('heart',(i-3)*r/3,h*.5,front,.12,h,.17))
      box('wire',0,h,front,r*2,.16,.26)
    }
    const at=i=>[-r*cos(i*PI/n),h+rise*sin(i*PI/n)]
    repeat(n,i=>{
      const [x0,y0]=at(i),[x1,y1]=at(i+1)
      box('flask',(x0+x1)/2,(y0+y1)/2,0,hypot(x1-x0,y1-y0)+.012,.067,d,0,0,atan2(y1-y0,x1-x0))
      box(i%3?'verdigris':'wire',x0,y0,0,.085,.13,d+.26)
      repeat(bays+1,j=>{
        const z=j*d/bays-d/2
        rod('verdigris',[x0,y0,z],[x1,y1,z],j%2?.054:.093)
      })
      for(const s of sides) {
        const z=s*d/2
        box('flask',(x0+x1)/2,(y0+y1+2*h)/4,z,x1-x0,(y0+y1)/2-h,.066)
        if(i%2===0)rod('wire',[0,h,z+s*.08],[x1,y1,z+s*.08],.042)
      }
    })
    box('kettle',0,h+rise,0,.27,.32,d+.36)
    if(lod)repeat(bays+1,i=>{
      const z=i*d/bays-d/2
      p.cyl('wire',0,h+rise+.55,z,.012,.14,1.1,7)
      p.ball('verdigris',0,h+rise+.42,z,.21,.24,.21)
    })
  })
}
function greenhouse(p) {
  const {box,rod,ring,cyl,light}=p
  conservatory(p,0,-8.5,4.48,6,16.8,4.7)
  for(const s of sides){
    conservatory(p,s*6.94,-8.5,2.35,3.3,12,2.15)
    repeat(5,i=>{
      prop(p,'flowers',s*3,.03,-1.36-i*3.1,1.36)
      prop(p,'mossBed',s*6.94,0,-3.52-2.24*i,1.21)
    })
    prop(p,'still',s*5.82,.03,-1.64,.88,s*PI/2)
    rod('kettle',[s*5.78,1.3,-2.62],[s*5.78,6.6,-2.62],.15)
    for (const y of [3.1,5.7,6.4])ring('wire',s*5.78,y,-2.62,.19,.046,PI/2)
    planter(p,s*2.86,.02,.03,1.12)
    vine(p,s*4.31,5.71,-.04,1.38,0,true)
    lamp(p,s*1.91,3.33,.26,.87)
    light('entry'+s,[s*1.91,2.77,.26],0xffc37a,3.6,7,.026,1.68,{kind:'paper',pool:2.3})
  }
  box('heart',0,3.34,-.1,4.4,.25,.93)
  p.k.add('doorFrame',{z:.054,w:3.36,h:3.29,remap:{stone:'cedarWood',wood:'copperPatina'}})
  ring('verdigris',0,5.21,.05,1.66,.14)
  repeat(12,(i,a)=>p.ball(i%2?'bloom':'orchid',1.16*cos(a),5.21+1.16*sin(a),.08,.28,.31,.12))
  cyl('kettle',0,11.33,-8.49,.91,1.47,1.58)
  cyl('verdigris',0,12.78,-8.49,.05,1.33,1.6)
  prop(p,'windChimes',0,13.21,-8.49,1.17)
  light('glass',[0,4,-3],0xffde9e,5.7,10,0,1,{kind:'room',pool:3.15})
}

function lift(p) {
  const {box,rod,ring,lod,fine}=p
  const carY=Math.max(0,Math.min(50,p.ctx.liftHeight??p.ctx.at?.y??0))
  for (const x of [-4,4])for(const z of [-9,-1]) {
    box('heart',x,28,z,.68,56,.68)
    box('chain',x,1,z,1.04,2,1.04)
    repeat(10,i=>{
      box('chain',x,4.82+i*5,z,.88,.38,.88)
      if(z===-9) rod('spur',[x,i*5,z],[-x,i*5+5,z],.18)
    })
  }
  repeat(11,i=>{
    const y=i*5
    for(const s of sides){
      box('heart',s*4,y,-5,.48,.5,8.4)
      rod('spur',[s*4,y,-9],[s*4,y+5,-1],.21)
      if(i<10)rod('heart',[s*4,y,-1],[s*4,y+5,-9],.16)
    }
    box('heart',0,y,-9,8.5,.6,.46)
    if(i>0 && i!==8 && i!==10) box('heart',0,y,-1,8.42,.48,.4)
  })
  for (const y of [0,40,50]){
    box('spur',0,y-.16,-.75,9,.32,1.54)
    for(const s of sides){
      box('spur',s*3.78,y-.16,-5,2,.32,8)
      prop(p,'brake',s*3.55,y,-1.49)
    }
  }
  for(const s of sides) {
    box('chain',s*2.77,26.5,-5,.17,53,.32)
    if(s>0)rod('chain',[-4,55,-5],[4,55,-5],.27)
    prop(p,'pulley',s*2,53.82,-5,2.19,PI/2)
    for(const z of [-6.02,-3.98]){
      rod('chain',[s*2,4.12+carY,z],[s*2,55,z],.083)
      if(lod)repeat(fine?123:58,i=>{
        const y=4.15+(fine ? .414 : .88)*i
        if(y>4+carY)ring('chain',s*2,y,z,.218,.052,0,i%2*PI/2)
      })
    }
    const balance=48-carY*.86
    box('chain',s*3.13,balance,-7.57,.75,7,1.2)
    rod('knot',[s*3.13,balance+3.5,-7.57],[s*3.13,55,-5],.112)
    box('heart',s*4,55,-5,.8,.81,8.62)
    rod('heart',[s*4,55,-5],[0,58.24,-5],.31)
    p.k.add('winch',{x:s*3.57,y:0,z:-3.84,yaw:PI/2,scale:.74})
  }
  // 井架口不横穿斜撑；轿厢由世界投影的高度驱动，停驶时不随帧漂移。
  p.k.add('pitchedRoof',{y:55.34,z:-5,yaw:PI/2,w:10,h:3.19,d:10.11,remap:{tile:'copperPatina'}})
  const y=carY
  p.k.add('lantern',{x:1.94,y:y+3.32,z:-1.82,lights:false})
  box('heart',0,y+3.44,-1.75,5.04,.19,.22)
  box('heart',0,y-.19,-5,5.22,.38,6.86)
  for(const s of sides) {
    p.k.add('railing',{x:s*2.48,y,z:-5,yaw:PI/2,w:6.68,h:1.22,mat:'iron',trim:'brass'})
    for(const z of [-8.25,-1.75]) {
      box('spur',s*2.48,y+1.75,z,.25,3.5,.25)
      rod('chain',[s*2.48,y+3.46,z],[s*2,y+4.14,z< -5?-6.02:-3.98],.1)
    }
    box('heart',s*2.48,y+3.46,-5,.3,.3,6.74)
  }
  box('chain',0,y+.59,-8.35,5,1.18,.14)
  prop(p,'gauge',-3.54,50,-3.65,1.44)
  p.light('shaft',[1.94,y+2.87,-1.82],0xf5ae58,4,8,.035,1.31,{kind:'paper',drop:2.86,pool:2.6})
}

function zipline(p) {
  for(const s of sides) {
    const x=s*6
    p.box('heart',x,3,-3,.58,6,.68)
    p.rod('spur',[s*8,0,-9],[x,5,-3],.34)
    p.rod('chain',[x,5,-3],[s*8,0,-.41],.099)
    prop(p,'pulley',x,4.36,-2.57,1.76)
    prop(p,'brake',s*5,0,-1.3,1.29)
    prop(p,'ropeCoil',s*7,0,-2.3)
    p.k.add('winch',{x:s*5.77,z:-5.47,yaw:s*PI/2})
    p.k.add('gallery',{x:s*6.86,y:-.235,z:-11.64,yaw:s*PI/2,tier:3,remap:{tile:'copperPatina'}})
    lamp(p,x,4.03,-2.66)
    p.light('dispatch'+s,[x,3.41,-2.66],0xffbd68,4,8,.03,1,{kind:'paper',pool:2.8})

    p.curve('chain',14,t=>[x*(1-.8*t),5.98-1.36*sin(PI*t),-2.58-t*14],.052)
    prop(p,'transportHook',s*3.6,2.71,-9.58)
    p.box('spur',s*5,-.24,-8.56,7.3,.48,16.84)
    p.rod('heart',[s*8,-6,-14],[s*8,0,-2],.32)
  }
  p.box('heart',0,6,-3,13.82,.47,.58)
  p.box('spur',0,-.24,-2.52,4,.48,5)
  p.box('spur',0,-.24,-15,4,.48,4)
  prop(p,'canopyChart',0,0,-3.9,1.7)
}

export function roots(p,r) {
  repeat(p.lod?12:7,(i,a)=>p.place(0,0,0,()=>{
    const length=r*(1.48+.36*sin(8*i))
    p.rod('peel',[r*.62,3.11,0],[length,.1,.4],.63)
    p.ball('peel',r,.91,.2,r*.41,1.12,.63)
    p.rod('peel',[r*.93,.86,.31],[length*1.1,.04,1.46],.36)
    if(p.lod)p.ball('shade',r,1.81,.25,.98,.39,.56)
  },a))
}
function hollow(p,deep=false) {
  const {cyl,place,box,ball,rod,curve,fine}=p
  const base=deep?0:-60,r=deep?5.11:6.42
  place(0,0,-8.76,()=>{
    // 树洞内壁与外皮由独立弧瓣围合，朝街开口，洞底独立通行。
    if(base) cyl('peel',0,base/2,0,r,r+1,-base,18)
    cyl('peel',0,9.42,0,r*.44,r,5.12,18)
    plant(p,'tree.giant.sylvane',0,8.8,0,1.14,deep?.24:2.74)
    repeat(24,(i,a)=>{
      const entry=i<2 || i>22
      if(!entry)place(0,0,0,()=>{
        box('peel',0,3.54,r-.49,r*.29,7.24,1.4)
        box('tar',0,3.4,r-1.23,r*.25,6.91,.19)
        if(fine)rod('spur',[0,.47,r+.27],[.27,8.3,r-.13],.12)
      },a)
      const x=sin(a),z=cos(a)
      rod('peel',[x*r,entry?6:.39,z*r],[x*r*.22,12+sin(i)*1.32,z*r*.22],entry?.3:.62)
      if(fine && !entry && i%2)vine(p,x*(r+.34),7.6,z*(r+.34),1.39+.48*cos(i*7),a,true)
    })
    if(base)place(0,base,0,()=>roots(p,r+1))
    else for(const s of sides){
      rod('peel',[s*3,4,2],[s*8,.31,7],1.18)
      ball('shade',s*6,2,5,1.28,.74,1.18)
    }
    curve('peel',24,t=>[2.65*cos(t*PI),6.9*sin(t*PI),r],.63)
    curve(deep?'shade':'wire',24,t=>[2.32*cos(t*PI),6.62*sin(t*PI),r+.52],.13)
    cyl(deep?'bog':'heart',0,-.14,0,r+.55,r+.17,.28,24)
    prop(p,deep?'earHorn':'oathScales',0,0,-2,1.8)
    for(const s of sides){
      prop(p,deep?'echoStone':'knotArchive',s*3.3,0,.22,1.35,-s*1.21)
      prop(p,deep?'sporeLog':'petalLamp',s*3.45,0,5.92,1.46)
      plant(p,deep?'mushroom':'bush.4',s*4.48,0,6.03,1.26,s)
      vine(p,s*2.91,6.51,r+.12,1.18)

    }
  })
  box('spur',0,-.16,-1.86,4,.32,3.76)
  for(const s of sides) p.light('court'+s,[s*3.45,deep?.91:2.45,-2.84],deep?0x85eac2:0xffcc75,3.5,6,.052,1.18,{kind:deep?'crystal':'paper',pool:1.91})
}
function sawmill(p) {
  const {box,rod}=p
  box('tar',0,-.24,-8,18,.48,16)
  p.k.add('pitchedRoof',{y:6.25,z:-8,yaw:PI/2,w:17,h:2.55,d:18.2,remap:{tile:'iron',darkWood:'cedarWood'}})
  p.k.add('winch',{x:1.06,z:-10.82})
  p.k.add('pipes',{x:-3,y:.45,z:-13.44,scale:1.67})
  for(const s of sides){
    repeat(4,i=>{
      box('heart',s*7.7,3.2,-1-4.4*i,.42,6.4,.55)
      rod('chain',[s*7.7,3.8,-1-i*4.4],[s*4,7.32,-1-i*4.4],.19)
    })
    p.light('forge'+s,[s*6,1.43,-1.32],0xff9c54,4.7,7,.07,2.31,{kind:'fire',pool:2.2})
    box('chain',s*3.7,.56,-7,.28,.26,13)
    prop(p,'furnaceLamp',s*6,0,-1.32,1.42)
    prop(p,'logSled',s*4.18,0,-3.87,1.37,PI/2)
    prop(p,'saw',s*3.17,.34,-7.77,2.5)
  }
  box('heart',0,3.14,-15.61,16,6.28,.46)
  repeat(4,i=>p.cyl('chain',2+i,7,-12,.32,.44,13-i,10))
  p.k.add('boiler',{x:-5,z:-11,scale:1.83,lights:false})
  p.light('boiler',[-5,1.83,-9.14],0xffae65,4.1,7,.05,2.62,{kind:'fire',pool:2.7})
  prop(p,'gauge',-3.33,0,-10,1.9)
  prop(p,'brake',-1.24,0,-8,1.55)
}
const works={great_greenhouse:greenhouse,winch_lift:lift,zipline_station:zipline,
  hollow_oak:p=>hollow(p),whisper_hollow:p=>hollow(p,true),steam_sawmill:sawmill}
export function build(k,ctx) {
  const key=slug(ctx),p=paint(k,ctx)
  if(ctx.lot)return monument(p,key,lotFrame(ctx.lot))
  works[key](p)
}

// 按门槛局部坐标放样，玻璃穹半径从真实地块取值。树井和视线沿穹顶中轴对齐。
function glassCrown(p,{x,z,w,d}){
  const r=Math.min(w,d)/2-.18,h=4.3,rise=8.2,n=p.fine?32:24
  p.place(x,0,z,()=>{
    p.cyl('joint',0,.19,0,r+.11,r+.36,.42,n)
    p.cyl('flask',0,h/2,0,r-.11,r-.11,h,n)
    p.k.vault('glass',0,h,0,r-.09,rise)
    // 穹内母树和环形苗床可从半透明玻璃后读到。
    p.cyl('peel',0,4.1,0,.56,1.58,8.2,12)
    repeat(7,(i,t)=>{
      p.rod('peel',[0,2.4,0],[4.8*sin(t),7.2+cos(i),4.8*cos(t)],.36)
      p.ball(i%2?'crown':'shade',4.5*sin(t),6.9+cos(i),4.5*cos(t),2.9,2,2.6)
    })
    for(const y of [.58,2.97,h])p.ring('verdigris',0,y,0,r,.146,PI/2)
    for(const a of [.29,.58,.88,1.2]){
      p.ring('wire',0,h+rise*sin(a),0,r*cos(a),.088,PI/2)
    }
    repeat(n,(i,t)=>{
      if(i)p.rod('chain',[r*sin(t),.18,r*cos(t)],[r*sin(t),h,r*cos(t)],.118)
      p.curve(i%3?'chain':'verdigris',p.fine?16:10,u=>{
        const a=PI*u/2
        return [r*cos(a)*sin(t),h+rise*sin(a),r*cos(a)*cos(t)]
      },i%3?.084:.15)
      if(i%3===1) {
        p.place(sin(t)*(r+.13),.22,cos(t)*(r+.13),()=>{
          p.box('heart',0,.32,0,1.66,.55,.95)
          p.model('nature.shrub.flowerBed.m',{y:.56,w:1.92,h:.92,d:.97})
        },t)
      }
    })
    p.cyl('verdigris',0,h+rise,0,1.23,1.71,1.02,n)
    p.cyl('flask',0,h+rise+.96,0,1.01,1.06,1.28,12)
    p.cyl('brassLeaf',0,h+rise+1.96,0,.07,1.37,1.13,12)
    prop(p,'petalLamp',0,h+rise+2.53,0,.7)
  })
  p.box('heart',0,1.78,-.35,3.66,3.56,.76)
  threshold(p,3.7,h,0,0,7)
  for(const s of sides) {
    prop(p,'alembicTree',s*2.3,0,-.24,.93)
    p.light('orchid'+s,[s*3.5,1.93,-2],0xb0fcb4,3.6,8,.05,1.12,{kind:'lamp'})
  }
}
function heartwood(p,key,{w,d,z}){
  const fallen=key==='whisper_hollow',r=w*.49,h=fallen?4.1:8.5
  if(fallen){
    p.rod('peel',[0,1.43,-.2],[0,1.43,-d],r)
    for(const u of [0,.15,.41,.7,1])p.ring(u?'joint':'plank',0,1.43,-d*u,r-.16,.19)
    for(const side of sides)p.rod('peel',[side*r*.29,2,z],[side*r*.92,h,z-1.25],.55)
    p.model('nature.shrub.mossClump.m',{x:0,y:1.34+r,z,w:w*.74,h:.8,d:d*.8})
    p.curve('sap',16,t=>[1.78*cos(t*PI),.24+3.2*sin(t*PI),.034],.071)
  }else{
    p.cyl('peel',0,h/2,z,r*.68,r,h,12)
    repeat(9,(i,t)=>{
      const x=sin(t)*r*.82,v=z+d*.38*cos(t)
      p.rod('peel',[x,.15,v],[x*1.42,h+1.5*sin(i*4),z+.82*r*cos(t)],.31)
      if(i%3===0)vine(p,x,h,v,1.6,t)
    })
    p.ring('wire',0,h*.74,z,r*.95,.077,PI/2)
    p.box('heart',0,1.7,-.48,3.33,3.4,.96)
    prop(p,'oathScales',0,3.1,-.18,1.1)
  }
  threshold(p,w,h,0,.045,2)
  for(const side of sides){
    const x=side*(r-.72)
    prop(p,fallen?'sporeLog':'rootSeal',x,0,-.16,.78,side*1.1)
    p.light('echo'+side,[x,1.23,.18],fallen?0x74cbaa:0xffcb77,1.9,5,.08,1.3,{kind:'crystal'})
  }
}
function wheel(k){
  for(const x of [-.52,.52]){
    k.ring('sylvaneCarvedCedar',x,0,0,2.01,.17,0,PI/2)
    k.ring('iron',x,0,0,1.69,.085,0,PI/2)
    repeat(8,(_,t)=>k.rod('cedarWood',[x,0,0],[x,2*cos(t),2*sin(t)],.092))
  }
  repeat(18,(_,t)=>k.box('sylvaneFloorRing',0,2.15*cos(t),2.15*sin(t),1.45,.53,.21,t))
}
function millHouse(p,{x,z,w,d}){
  p.model('arch.roofModule.sawtooth.w12',{x,z,y:5.52,w:w+.84,d:d+.91,h:2.5,remap:{slateRoof:'sylvaneRoofBark'}})
  p.box('heart',x,2.71,-d+.12,w,5.45,.24)
  p.box('plank',x,-.17,z,w,.34,d)
  for(const s of sides){
    repeat(4,i=>{
      const u=x+s*w*.47,v=-.19-i*(d-.4)/3
      p.rod('peel',[u,-.82,v],[u,5.69,v],.26)
      p.rod('chain',[u,3.65,v],[u*.62,5.6,v],.097)
    })
    p.box('spur',s*3.1,3.06,-.16,4.07,.34,.43)
    prop(p,s<0?'logSled':'saw',s*3.1,.04,-1.7,1.27)
    p.cyl('chain',s*w*.37,5,z,.31,.54,8.1+s,10)
    p.cyl('wire',s*w*.37,9+s*.5,z,.46,.46,.22)
  }
  p.k.add('boiler',{x:2.3,y:.06,z:-d+.92,scale:1.21,lights:false})
  threshold(p,w,5.4,x,0,4)
  p.rod('chain',[-w*.47,1.04,z],[-w*.5-2,1.04,z],.23)
  const pivot=[-w*.5-1.22,1.04,z]
  if(p.ctx.motion)p.ctx.motion({id:p.ctx.id+'.wheel',pivot,draw:wheel,update:(g,t)=>{g.rotation.x=-.37*t}})
  else p.place(...pivot,()=>wheel(p.k))
}
function stationHouse(p,key,{x,z,w,d}){
  const lift=key==='winch_lift',h=lift?8.9:5.35
  p.box('heart',x,h*.25,z-.36,w-.32,h*.5,d-.72)
  for(const s of sides){
    for(const v of [-.31,-d+.22]){
      const u=x+s*w*.46
      p.rod('heart',[u,-.54,v],[u,h+.22,v],.22)
      p.rod('chain',[u,h*.43,v],[x-s*w*.46,h,v],.072)
      p.cyl('wire',u,h*.5,v,.265,.265,.29,9)
    }
    p.box('plank',x,h*(s===1?1:.5),z,w+.44,.24,d+.48)
    p.ring('kettle',x+s*w*.22,h*.78,-.39,.86,.13)
    repeat(7,(_,a)=>p.rod('wire',[x+s*w*.22,h*.78,-.39],[x+s*w*.22+.8*cos(a),h*.78+.8*sin(a),-.39],.046))
    prop(p,lift?'gauge':'transportHook',s*w*.32,.06,-.11,.8)
  }
  p.model(lift?'arch.roofModule.hip.w6':'arch.roofModule.gable.w6',{x,y:h,z,w:w+.98,d:d+.72,h:1.69,remap:{slateRoof:'sylvaneRoofBark'}})
  p.rod('peel',[x,h,z],[x,h+3.8,z],.082)
  p.model('street.signage.flag',{x,y:h+2.7,z,yaw:lift?.2:1.2,w:1.62,h:1.2})
  threshold(p,w,h,x,0,5)
}
function monument(p,key,frame){
  if(key==='great_greenhouse')return glassCrown(p,frame)
  if(key==='steam_sawmill')return millHouse(p,frame)
  if(key==='hollow_oak'||key==='whisper_hollow')return heartwood(p,key,frame)
  return stationHouse(p,key,frame)
}
