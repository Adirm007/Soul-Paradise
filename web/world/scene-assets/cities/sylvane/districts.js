import { MeshBasicMaterial } from '../../../three.module.js'
import { paint, repeat, sides, slug, tau } from './materials.js'
import { prop, plant, vine, lamp, planter, fork, curtain } from './props.js'
import { modelSpec } from '../../models.js'
import { inRing } from '../../layout.js'
import { mergeGeometries } from '../../../hd2d/vendor/BufferGeometryUtils.js'
const {PI,sin,cos}=Math
// 主路沿 X，十字交叉口及门前不落树脚。高程由 S4 统一量到街面。
const streets={
  mire_edge:[0,'resinTap','fern','fen'],
  root_quarter:[0,'resinLamp','eyepiece','bog'],
  whisper_hollows:[0,'sporeLog','echoStone','dell'],
  sawmill_clearing:[0,'logSled','furnaceLamp','works'],
  winch_station:[0,'brake','gauge','yard'],
  logging_platforms:[40,'logSled','saw','conflict'],
  trade_tier:[50,'cargoNet','resinCask','store'],
  rope_tavern_tier:[50,'ropeCoil','brewVat','hang'],
  hunters_spur:[50,'quiver','bullseye','hunt'],
  zipline_hub:[60,'pulley','transportHook','line'],
  distill_tier:[60,'still','herbAirer','oil'],
  oath_glade:[60,'oathScales','knotArchive','oath'],
  crown_lofts:[70,'dreamScreen','flowers','flower'],
  elder_terrace:[70,'sunHarp','councilSeat','grove'],
  greenhouse_crown:[70,'mossBed','alembicTree','garden']
}

// 地基只接管本区，街外的坡道和通向邻区的桥由街道系统沿路径铺设。
function woodlands(p,h,w,d,index) {
  const {k,box,rod,ring}=p,hw=w/2,hd=d/2
  box(h?'shade':'bog',0,h?-29:-3.3,0,w+320,2,d+320)
  for(const s of sides) {
    // 第一层为负重杉，外侧交错两列阔叶树与针叶树。高台下留出俯视树海的间隙。
    for(const sign of sides){
      const x=sign*24,z=s*(hd+6.3)
      k.add('cedar',{x,y:-h-.7,z,tier:2,scale:[1.12,.96+.08*cos(index+s),1.12],yaw:index+s*sign})
      if(h) {
        for(const t of sides) rod('peel',[x,-10,z],[x+t*8,-.82,s*(hd-1)],1.07)
        ring('chain',x,-2.28,z,2.92,.19,PI/2)
      } else {
        for(const t of sides) rod('peel',[x,3.6,z],[x+t*5,-.2,s*(hd+1)],.79)
      }
      plant(p,'tree.giant.sylvane',sign*(hw+7),h?-16:-1,s*(hd+1.5),1.03+.13*sin(index+sign),index*s)
    }
    repeat(p.lod?13:7,i=>{
      const phase=i*3.82+index*1.4+s
      const x=(i-(p.lod?6:3))*(p.lod?11:19)+sin(phase)*3.5
      const z=s*(hd+16+4*cos(phase))
      plant(p,i%3?'tree.oak':'tree.pine',x,h?-13:-1,z,1.85+.53*sin(phase),phase)
      if(p.lod && i%2) plant(p,'tree.giant.sylvane',x+6,h?-18:-1,z+s*13,.95+.22*cos(i),phase)
    })
    if(h) {
      for(const x of [-48,-32,-19,0,19,32,48]) {
        plant(p,'tree.giant.sylvane',x,-30,s*(hd-4),.79+.1*cos(x+index),x+s)
      }
      for(const z of [-14,0,14]) plant(p,'tree.oak',s*(hw+5),-18,z,1.67,z+s)
    }
  }
}

function ropeRail(p,x0,z0,x1,z1,y=0) {
  const len=Math.hypot(x1-x0,z1-z0)
  if(len<.5)return
  const n=Math.ceil(len/4.4),yaw=Math.atan2(z0-z1,x1-x0)
  repeat(n,i=>{
    const t=(i+.5)/n
    p.k.add('railing',{x:x0+(x1-x0)*t,y,z:z0+(z1-z0)*t,yaw,w:len/n,h:.94,
      mat:'cedarWood',trim:'brass',remap:{stone:'darkWood'}})
  })
  p.rod('knot',[x0,y+1,z0],[x1,y+1,z1],.043)
}

// 悬索吊桥段（横向连枝或南北悬廊）。
function ropeBridge(p,x,y,z,len,yaw=0,width=4.6) {
  const {rod,box,curve,lod}=p
  p.place(x,y,z,()=>{
    const n=lod?20:8
    repeat(n,i=>box(i%4?'heart':'spur',len*((i+.5)/n-.5),-.12,0,len/n-.04,.24,width))
    for(const s of sides){
      const hz=s*(width*.5+.04)
      for(const q of sides) box('peel',q*len*.5,1.45,hz,.4,4.8,.42)
      box('heart',0,-.44,s*(width*.46),len+.4,.38,.32)
      const line=t=>[len*(t-.5),3.45-2.25*4*t*(1-t),hz]
      curve('knot',n,line,.082)
      repeat(Math.floor(n/2),i=>{
        const [a,b,c]=line((2*i+1)/n)
        rod('knot',[a,b,c],[a,-.45,c],.042)
      })
      rod('cane',[-len*.5,.96,hz],[len*.5,.96,hz],.058)
    }
  },yaw)
}

// 横跨街口的承重枝。枝头叶簇在主路的近景带，枝根贴住拱柱，中心留出望向门口的视线。
function streetArch(p,x,low) {
  for(const s of sides){
    const z=s*4.62
    p.cyl('peel',x,2.68,z,.17,.29,6.74,9)
    p.ring('wire',x,.58,z,.29,.036,PI/2)
    p.rod('spur',[x,3.73,z],[x,6.02,s*2.57],.16)
    p.rod('cane',[x,3.34,z],[x,3.34,s*3.49],.065)
    lamp(p,x,3.34,s*3.56,.83)
    p.light('arch'+x+'_'+s,[x,2.79,s*3.56],low?0xffca79:0xffbd69,3.7,7,.034,1.24,{kind:'paper',pool:2.1,drop:2.7})
    if(p.lod){
      vine(p,x+.21,5.88,z,.87,s*PI/2)
      plant(p,'bush.2',x,5.52,z,1.28,x)
    }
  }
  p.curve('heart',14,t=>[x,5.93+1.35*sin(PI*t),(t-.5)*9.24],.22)
  p.curve('cane',14,t=>[x,5.35+1.25*sin(PI*t),(t-.5)*8.9],.075)
  if(p.lod) {
    prop(p,'windChimes',x,4.79,0,.93)
    for(const s of sides) {
      const z=s*2.23
      if(s>0)p.rod('knot',[x,5.37,0],[x,6.57,0],.036)
      p.model('street.stringLights',{x,y:5.37,z,yaw:PI/2,w:4.47},()=>{
        p.curve('knot',8,t=>[4.46*(t-.5),-.42*sin(PI*t),0],.023)
      })
    }
  }
}

// 水床在板面下，沿主街两侧挖浅渠，在门前保留宽栈板。
function forestFloor(p,mode,w,d) {
  const hw=w/2,hd=d/2,frontZ=d>=52?9:8
  const {box,k}=p
  box('bog',0,-1.24,0,w+46,.88,d+44)
  box('marsh',0,-.088,0,w+44,.032,d+42)
  box('tar',0,-.24,0,w,.4,6.16)
  repeat(56,i=>{
    const x=(i+.5)*w/56-hw
    box(i%6?'heart':'spur',x,-.084,0,w/56-.023,.18,6.04+.13*sin(i*.9))
  })
  for(const s of sides) {
    const bedDepth=hd-frontZ+1.46
    box('bog',0,-.49,s*(hd-bedDepth/2),w,.94,bedDepth)
    box('heart',0,-.135,s*(hd+3.05)/2,6.4,.27,hd-3.05)
    for(const x of [-34,-14,14,34]) {
      box('heart',x,-.13,s*(frontZ/2+1.54),4.15,.26,frontZ-3.05)
      for(const t of sides) box('peel',x+t*1.89,-.31,s*(frontZ/2+1.5),.21,.22,frontZ-2.85)
    }
    // 栈沿的独立小平台承托灯和街市。渠宽随根岸变化。
    for(const t of sides) {
      for(const [cx,span] of [[7.27,8.04],[23.95,13.62],[(hw+36.42)/2,hw-36.42]]) {
        box('spur',t*cx,-.136,s*4.01,span,.272,1.91)
        box('peel',t*cx,-.32,s*4.78,span,.32,.26)
      }
      for(const x of [5.4,10,18,22.2,26.2,30,38,44.4]){
        const az=frontZ-1.39-.33*cos(x)
        const px=t*x,phase=x*s*t
        box('shade',px,-.55,s*(az+.37),2.56,.58,1.92)
        plant(p,'rock.m',px,-.51,s*az,.68+.19*sin(phase),phase)
        plant(p,'lilypad',px+.9,-.079,s*5.63,.74,phase)
        if(p.lod) {
          plant(p,'reeds',px-.37,-.39,s*(az-.39),.48+.18*cos(phase),x)
          plant(p,'rock.s',px+.46,-.25,s*(az-.33),.77,x)
          p.cyl('peel',px,-.3,s*4.91,.12,.17,1.24,9)
          p.ring('knot',px,.19,s*4.91,.14,.028,PI/2)
        }
      }
    }
    for(const [a,b] of [[-hw+1,-26],[-22,-5.5],[5.5,22],[26,hw-1]])ropeRail(p,a,s*(hd-.4),b,s*(hd-.4))
    repeat(p.lod?12:6,i=>{
      const x=w*((i+.5)/(p.lod?12:6)-.5)
      if(Math.abs(x)<5)return
      const z=s*(hd+3+1.6*cos(i))
      plant(p,'rock.l',x,-.63,z,.94+.29*sin(i*7),i)
      plant(p,'reeds',x+1.54,-.54,z-s,.91,i)
      plant(p,'lilypad',x-2.16,-.079,z-s*1.5,1,i)
      if(i%3===0)plant(p,'tree.willow',x,-.54,z,1.16+.18*sin(i),i)
    })
    // 沿外岸下到水面的十级收货石阶，栈道接口保持 y=0。
    for(const x of [-24,24]){
      box('bog',x,-1.34,s*(hd+1.6),2.75,1,3.94)
      p.model('arch.stepRun.stone',{x,y:-1.5,z:s*(hd+1.5),yaw:s>0?PI:0,scale:[2.7,1,1]},()=>{
        repeat(10,i=>box('weatheredStone',0,(i+.5)*.15,(i-4.5)*.3,1,.15,.3))
      })
      if(mode==='works'||mode==='yard')k.add('winch',{x:x-3,z:s*(hd-1.7),yaw:s>0?PI:0})
      p.rod('chain',[x,2.5,s*(hd+4.8)],[x+s*4,46,s*(hd+8.5)],.09)
      prop(p,'pulley',x+s*1.2,15,s*(hd+5.9),1.45)
      prop(p,'cargoNet',x+s*1.2,12.8,s*(hd+5.9),1.1)
    }
  }
}

// 商道的两条车辙夹着窄板，拼缝错开。桥头顺接南北向长板。
function tradeDeck(p,hw,edge) {
  const {box}=p
  const tones=[0xe5c6a3,0xf5d6ab,0xd6b799,0xefd1a7,0xeac6a1]
  for(const s of sides){
    const cuts=[0,.72,1.84,2.72,4.65,edge]
    for(let j=0;j<cuts.length-1;j++){
      const z=s*(cuts[j]+cuts[j+1])/2,depth=cuts[j+1]-cuts[j]
      let start=-hw
      for(let i=0;start<hw;i++){
        const phase=i*2.39+j*4.37+s*1.71
        let end=start+5.6+1.85*sin(phase)
        if(end>hw-1.8)end=hw
        const tint=tones[Math.floor((1+cos(phase*3.7))*2.49)]
        box(sin(phase*4)<-.68?'spur':'heart',(start+end)/2,.002,z,end-start-.025,.04,depth-.021,0,0,0,tint)
        start=end
      }
    }
    for(const z of [.74,1.81])box('spur',0,.024,s*z,2*hw,.022,.085)
    for(const x of [-2.83,2.83])box('peel',x,.023,s*(edge+2.72)/2,.17,.056,edge-2.72)
    for(const x of [-8.7,-5.8,6.1,10.7,18.9,-26.6]){
      repeat(7,i=>{
        const a=x*3+i*2.4
        box(i%3?'crown':'dawnleaf',x+.87*cos(a),.052,s*(2.24+.48*sin(a*1.3)),.11+.06*cos(i),.022,.063,0,a,.14)
      })
    }
  }
  // 纵板逐列接入索桥，板端长短交错，横向车辙仍从下方连续穿过。
  const pitch=5.44/11
  repeat(11,i=>{
    const x=(i-5)*pitch
    const cuts=[-edge,-edge+1.87+.81*sin(i*2.5),-2.1+.89*cos(i*4),
      2.28+.92*sin(i*3.7),edge-1.73+.71*cos(i*2.3),edge]
    for(let j=1;j<cuts.length;j++){
      const a=cuts[j-1],b=cuts[j]
      box((i+j*3)%9?'heart':'spur',x,.022,(a+b)/2,b-a-.022,.034,pitch-.014,
        0,PI/2,0,tones[(i*3+j*j+i*j)%tones.length])
    }
  })
  for(const s of sides)for(const t of sides){
    const reach=s*t>0?1.46:.83,count=s*t>0?7:4
    const trail=u=>[t*(2.78-.26*sin(u*3.6)-.29*u),.067,s*(edge+.02-reach*u)]
    p.curve('shade',6,trail,.028)
    repeat(count,i=>{
      const [x,,z]=trail((i+.42)/count)
      const a=i*2.4+s+t*.53
      deckLeaf(x+.11*cos(a),z+.08*sin(a),a,false)
      if(i%2===0)deckLeaf(x-t*(.48+.31*cos(a)),z-s*.36,a+.7,true)
    })
  }
  function deckLeaf(x,z,a,fallen){
    p.k.contact(x,.031,z,.34,.21)
    box(fallen?'dawnleaf':'crown',x,.057,z,.18+.05*sin(a),.018,.084,0,a,.08)
  }
  for(const x of [-2.8,2.8])box('peel',x,.031,0,.14,.044,5.43)
}

// 林冠栈台与跨树索桥。
function canopy(p,w,d,mode) {
  const {rod,box,curve,lod}=p
  const hw=w/2,hd=d/2,frontZ=d>=52?9:8

  // 中央主栈下设横梁，屋台向外悬挑。
  const mainW=2*frontZ+1.2
  box('heart',0,-.22,0,w,.44,mainW)
  if(lod) {
    // 明显可读的横铺木栈板纹理与中央竹藤走道
    if(mode==='store')tradeDeck(p,hw,mainW/2)
    else repeat(40,i=>box(i%4?'heart':'spur',(i+.5)*w/40-hw,.004,0,w/40-.05,.04,5.4))
    for(const s of sides) {
      box('peel',0,-.68,s*3.1,w+.8,.56,.58)
      box('peel',0,-.74,s*(frontZ+.25),w+.8,.64,.62)
      box('cane',0,.06,s*2.85,w,.1,.22)
    }
    for(let bx=-hw+4;bx<=hw-4;bx+=8) {
      box('peel',bx,-.92,0,.58,.62,mainW+1.2)
    }
  }

  // 街屋分块坐落在纵梁上，屋间铺窄板，沿外缘留竖向透景缝。
  const pierDepth=hd-frontZ-.6
  const pierCenterZ=frontZ+.6+pierDepth*.5
  for(const s of sides) {
    for(const cx of [-34,-14,14,34]) {
      box('heart',cx,-.28,s*pierCenterZ,18.2,.56,pierDepth)
      box('spur',cx,-.66,s*(hd-.15),18.5,.42,.56)
      // 屋台下向古杉与下层树杈收拢的木桁斜撑
      for(const dx of [-7.5,0,7.5]) {
        box('peel',cx+dx,-.82,s*pierCenterZ,.48,.68,pierDepth+.6)
        rod('peel',[cx+dx,-.9,s*(hd-.4)],[cx+dx*.6,-8.2,s*(frontZ+2)],.36)
      }
      // 后缘与侧缘开放木栈护栏（留出建筑背后观景走道与巷缝护栏）
      ropeRail(p,cx-9,s*(hd-.25),cx+9,s*(hd-.25),0)
      if(lod) {
        // 屋台底沿垂吊的绿苔藤蔓
        for(const dx of [-6,0,6]) vine(p,cx+dx,-.26,s*(hd+.15),1.65+.32*sin(dx),s>0?0:PI)
      }
    }

    for(const ex of sides) {
      // 支巷在 x=±4、±24 以及街屋外侧。按可落脚位置留桥，不把横栏封在巷口。
      if(mode==='store'){
        box('heart',ex*4,-.137,s*pierCenterZ,1.53,.274,pierDepth)
        box('cane',ex*4.71,.021,s*pierCenterZ,.12,.065,pierDepth)
        repeat(7,i=>box('spur',ex*4,.015,s*(frontZ+.6+(i+.5)*pierDepth/7),1.28,.04,.23))
        ropeRail(p,ex*3.29,s*(frontZ+1),ex*3.29,s*(hd-.5))
      }else box('tar',ex*4,-.137,s*pierCenterZ,1.53,.274,pierDepth)
      box('spur',ex*24,-.142,s*pierCenterZ,1.52,.284,pierDepth)
      box('heart',ex*(hw+43.32)/2,-.156,s*pierCenterZ,hw-43.32,.312,pierDepth)
      box('peel',ex*24,-.45,s*pierCenterZ,.38,.39,pierDepth)
      ropeRail(p,ex*(hw-.25),s*(frontZ+.6),ex*(hw-.25),s*hd)
      ropeRail(p,ex*43.12,s*(hd-.25),ex*(hw-.25),s*(hd-.25))
      const ox=ex*(hw-2.6)
      // 观景挑台边梁与斜撑
      box('spur',ex*(hw-.25),-.42,0,.52,.58,mainW+.6)
      rod('peel',[ox,-.8,s*(frontZ+.2)],[ex*(hw+3.2),-7.5,s*(hd+1.5)],.44)
      // 敞口端护栏（留出东西主道中央 6 米开口）
      ropeRail(p,ex*(hw-.25),s*3.4,ex*(hw-.25),s*(frontZ+.5),0)
    }

    // 沿 Z 的主桥接入两座对开的横桥。四个端柱共用一块有斜撑的转接台。
    const nsLen=hd+9.4-frontZ-.6
    ropeBridge(p,0,0,s*(frontZ+.6+nsLen*.5),nsLen,PI/2,5.8)
    box('spur',0,-.15,s*(hd+11.5),5.8,.3,4.2)
    ropeRail(p,-2.9,s*(hd+13.5),2.9,s*(hd+13.5))
    for(const t of sides) {
      ropeBridge(p,t*13.45,0,s*(hd+11.5),21.1,0,4.2)
      rod('peel',[t*24,-8,s*(hd+6.3)],[t*24,-.24,s*(hd+12)],.73)
      rod('chain',[t*2.79,-.24,s*(hd+11.5)],[t*24,11.3,s*(hd+6.3)],.107)
      if(lod) {
        lamp(p,t*2.91,3.64,s*(hd+9.41),.79)
        p.light('bridge'+s+'_'+t,[t*2.91,3.16,s*(hd+9.41)],0xffbc6a,2.9,7,.028,1.48,{kind:'paper',pool:2.32})
        vine(p,t*2.71,-.09,s*(hd+13.55),1.26)
      }
    }

    // 高空绷紧的铁链滑索与悬吊滑轮货网
    const trail=t=>[w*(t-.5)*.54,8.6+3.6*(2*t-1)**2+s*1.6*t,s*(hd+9.5)]
    curve('chain',14,trail,.086)
    // 向下直垂树冠深渊的绞盘索与吊篮
    for(const wx of [-24,24]) {
      rod('chain',[wx,7.2,s*(hd+4.8)],[wx,-20,s*(hd+6.5)],.072)
      if(lod) {
        prop(p,'pulley',wx,6.2,s*(hd+5),1.25)
        prop(p,'cargoNet',wx,-5.5,s*(hd+5.6),1.15)
      }
    }
    if(lod && ['line','store','conflict','hang','oil'].includes(mode)) {
      for(const t of [.16,.44,.78]) {
        const [tx,ty,tz]=trail(t)
        prop(p,'pulley',tx,ty-1.05,tz)
        prop(p,mode==='hang'?'ropeCoil':'cargoNet',tx,ty-2.95,tz)
      }
    }

    for(const gx of [-24,-4.2,4.2,24]){
      plant(p,'tree.oak',gx,-13,s*(frontZ+6.5),1.31,gx)
      if(lod)vine(p,gx,-.21,s*(frontZ+.66),1.39,s>0?0:PI)
    }
  }
  // 分区主题场设
  if(mode==='conflict'){
    for(const s of sides){
      prop(p,s>0?'furnaceLamp':'rootSeal',s*6.2,0,6.44,1.17)
      prop(p,s>0?'cargoNet':'quiver',s*8.4,0,6.44,1.06)
      box(s>0?'lacquer':'crown',s*7.4,2.6,6.44,1.48,1.2,.08)
      rod('chain',[s*7.4,0,6.44],[s*7.4,3.4,6.44],.06)
    }
  }
  if(mode==='line'){
    for(const s of sides) {
      curve('chain',20,t=>[s*w*(t-.5),11.5-5.5*t-1.8*sin(PI*t),d*(t-.5)*.78],.082)
      prop(p,'transportHook',s*w*.2,3.6,d*.18)
      prop(p,'pulley',s*w*.2,5.5,d*.18)
    }
  }
  if(mode==='oath' && lod) {
    p.ring('wire',0,.03,0,3.2,.05,PI/2)
    p.ring('cane',0,.025,0,2.5,.04,PI/2)
  }
  if(mode==='garden' && lod) {
    for(const s of sides) for(const gx of [-24,24]) prop(p,'mossBed',gx,0,s*6.2,.95)
  }

}

// 绞盘建筑在北侧，吊笼由横向索桥牵引到区段中心。
// 只装到当前停靠层，俯视时玩家上方的廊台随楼层让视。
function winchGalleries(p) {
  const {box,rod,ctx}=p
  const stops=ctx.stops??[0,40,50],y=ctx.at?.y??(ctx.floor??0)*3
  const north=ctx.doors?.find(f=>f.landmarkModel?.endsWith('.winch_lift'))?.at??{x:-14,z:-8}
  for(const s of sides){
    for(const x of [-2.42,2.42]){
      rod('chain',[x,y+3.16,s*3.44],[x,54,s*3.44],.067)
      if(y>0) rod('chain',[x,0,s*3.44],[x,y,s*3.44],.057)
      box('heart',x,y+1.58,s*3.44,.19,3.16,.19)
    }
    box('heart',0,y+3.16,s*3.44,5.13,.22,.22)
    rod('chain',[s*2.42,54,3.44],[s*2.42,54,-3.44],.154)
    rod('chain',[s*2.42,54,-3.44],[north.x+s*2,55,north.z-5],.154)
    for(const z of [-3.44,3.44]) prop(p,'pulley',s*2.42,52.94,z,1.92,PI/2)
  }
  for(const h of stops){
    if(h===0||h>y) continue
    for(const s of sides){
      box('heart',s*8.62,h-.23,0,12.24,.46,7.21)
      box('peel',s*8.62,h-.59,0,12.3,.36,.69)
      for(const z of [-3.48,3.48]){
        ropeRail(p,s*2.5,z,s*14.42,z,h)
        rod('chain',[s*14.41,h-.35,z],[s*2.42,h+3.07,z],.092)
      }
      if(h===y) {
        prop(p,s<0?'gauge':'brake',s*14.14,h,-2.8)
        p.k.add('winch',{x:s*12.1,y:h,z:2.41,scale:.75})
        lamp(p,s*2.42,h+3.13,3.44,.73)
        p.light('cage'+s,[s*2.42,h+2.63,3.44],0xffb960,3.8,7,0,1,{kind:'paper',pool:2.3})
      }
    }
    if(h===y) box('spur',0,h-.23,0,5,.46,7.21)
  }
}

// 路心和支路留白，陈设聚在平台与门槛两侧。花色、树种和货物由街区用途决定。
function roadside(p,mode,index,high,a,b) {
  const garden=['flower','grove','garden','oath','oil'].includes(mode)
  const freight=['yard','works','line','conflict'].includes(mode)
  const market=['store','hang','oil','flower','hunt'].includes(mode)
  const {k,box}=p
  for(const s of sides){
    const yaw=s>0?PI:0
    for(const t of sides){
      const u=s*t
      // 近街的树冠本身投影到主路。栈桥上的树从木台下方穿出托环。
      const x=t*(u>0?8.8:28.65),z=s*4.19
      const tree=high?(garden?'tree.oak':u>0?'tree.pine':'tree.oak'):u>0?'tree.willow':'tree.oak'
      const trade=mode==='store'
      if(trade){
        const species=u>0&&t<0?'tree.pine':t>0&&u>0?'tree.willow':'tree.oak'
        if(species==='tree.pine'){
          // 绕根颈向栈外微倾，根脚留在托环中心。
          const pine=(kit,px,py,pz)=>plant(kit,species,px,py,pz,[.82,.96,.85],4.04)
          if(p.lod&&typeof p.ctx.motion==='function'){
            p.ctx.motion({id:p.ctx.id+'.tradePine',pivot:[x,.014,z],
              draw:kit=>pine(paint(kit,p.ctx),0,0,0),
              update(group){group.rotation.set(-.049,0,.035)}})
          }else pine(p,x,.014,z)
        }else plant(p,species,x,-.06,z,u>0?.71:.87+.14*s,index+t*1.83+s*.74)
        for(const q of sides){
          const knee=[x+q*.68,.18+.04*q,z-s*(.32+.12*q)]
          p.rod('peel',[x,.81+.16*q,z],knee,.15)
          p.rod('peel',knee,[x+q*(1.22+.16*q),.034,z-s*(.59-.18*q)],.084)
        }
      }else plant(p,tree,x,high?-1.06:-.72,z,1.04+.125*sin(index+u),index+u)
      p.ring('knot',x,.13,z,.63,.074,PI/2)
      if(high) p.cyl('peel',x,trade?-1.72:-2.2,z,.49,.27,trade?3.5:2.54,9)
      if(p.lod&&!trade){
        const sign=-t
        const fx=x+sign*1.34
        p.rod('peel',[x,1.21,z],[fx,2.07,s*5.86],.115)
        const turn=sign>0?0:PI
        for(const id of ['nature.frame.branch','nature.frame.leaves']){
          const leaves=id.endsWith('leaves')
          p.model(id,{x:fx+sign*1.15,y:1.83,z:s*5.86,scale:leaves?.59:.67,yaw:turn},()=>{
            if(leaves)box('crown',.96,1.62,0,1.3,.32,.74,0,0,.35)
            else p.rod('peel',[-2,0,0],[1,1.69,0],.13)
          })
        }
      }
      for(const lx of [4.51,17.46,37.32]){
        const x=t*lx,z=s*3.96
        p.cyl('heart',x,1.31,z,.069,.14,2.79,9)
        p.rod('wire',[x,2.65,z],[x+t*.59,2.65,z],.047)
        p.rod('cane',[x,2.14,z],[x+t*.47,2.65,z],.04)
        k.add('lantern',{x:x+t*.51,y:2.65,z,tier:2,lights:false,remap:{lacquer:high?'copperPatina':'cedarWood'}})
        p.light('path'+s+'_'+x,[x+t*.51,2.19,z],high?0xffc173:0xffcc89,3.5,6.7,.042,1.47,{kind:'paper',pool:2.21,drop:2.15})
      }
      if(!p.lod)continue
      const pavilion=high && u>0
      if(pavilion){
        k.add('gallery',{x:t*29.18,y:-.278,z:s*5.37,yaw,tier:3,scale:[.88,1.22,1.21],remap:{tile:'copperPatina',stone:'bark'}})
        vine(p,t*27,3.31,s*4.36,.67)
        vine(p,t*30.94,3.31,s*4.36,.82)
        lamp(p,t*29.24,3,s*4.33,.59)
      }
      if(market && u<0)k.add('marketStall',{x:t*8.7,z:s*4.98,yaw,tier:2})
      else {
        const bx=t*(pavilion?28.1:u>0?28.6:8.62)
        p.model('street.bench',{x:bx,z:s*4.28,yaw,scale:.89},()=>{
          box('spur',0,.46,0,2,.13,.51)
          for(const q of sides)box('heart',q*.71,.23,0,.19,.46,.47)
        })
      }
      if(freight)k.add('winch',{x:t*40.37,z:s*4.03,yaw,scale:.81})
      else planter(p,t*40.21,0,s*4.04,1,yaw)
      prop(p,u>0?a:b,t*20.15,0,s*4.18,.86,yaw)
      prop(p,u>0?b:a,t*44.52,0,s*4.05,.92,yaw)
      prop(p,'ropeCoil',t*22,0,s*3.98,.78,yaw)
      if(freight||market)k.add(u>0?'crates':'barrelStack',{x:t*42.53,z:s*4.12,yaw,scale:.74})
      else planter(p,t*42.53,0,s*4.32,.85,yaw)
      // 用短丛分隔道具。高台沿线设栽培槽，林底则是湿土与菌环。
      for(const [j,ax] of [6.12,10.81,18.64,23.15,25.54,26.71,30.54,38.48,46.38].entries()){
        const x=t*ax,z=s*(3.83+.32*sin(j*6.4+index)),v=index+j+(u>0?2:0)
        const y=high?.26:.035
        if(high){
          box('tar',x,.13,z,1.08,.26,.63)
          box('bog',x,.25,z,.95,.04,.56)
        } else p.cyl('shade',x,-.04,z,.53,.63,.16,8)
        plant(p,'bush.'+(v%4+1),x-.14,y,z,.48+.12*cos(j),v)
        plant(p,'grass.tuft.'+(v%3+1),x+.28,y,z-.14*s,.55,v*3)
        if(p.fine) {
          plant(p,high||v%3?'flowers.'+((v+1)%3+1):'mushroom',x+.16,y,z+.18*s,.76,v)
          plant(p,high?'grass.tuft.1':'rock.s',x-.39,y,z-.21*s,.64,v)
        }
      }
    }
  }
}

export function build(k,ctx) {
  if(ctx.districtLayout)return branches(paint(k,ctx),ctx.districtLayout)
  const p=paint(k,ctx),key=slug(ctx),[h,a,b,mode]=streets[key]
  const w=ctx.width??96,d=ctx.depth??48,index=Object.keys(streets).indexOf(key)
  woodlands(p,h,w,d,index)
  if(h) canopy(p,w,d,mode)
  else forestFloor(p,mode,w,d)
  if(mode==='yard') winchGalleries(p)
  for(const s of sides) streetArch(p,s*24,!h)
  roadside(p,mode,index,h,a,b)
}

// 三株母树的主枝在不同高度分叉。逐区给出树轴、径、第一枝高度及承担外挑的次生枝。
// 树轴落在树井或街缘外，不用地面装饰堵住梯口。
const trunks={
  mire_edge:[[10,-10,2.6,9],[-17,-8,1.5,7],[-4,11,1.1,6]],
  root_quarter:[[.5,-15.6,4.6,12],[8,-12,2.1,8],[-11,16,2.4,5]],
  whisper_hollows:[[-6,-2,1.68,7],[6,-11,3.4,8],[12,10,2.5,6]],
  sawmill_clearing:[[18,-9,3.5,11],[-25,3,2.7,7],[-4,15,1.2,8]],
  winch_station:[[-7,1.4,1.58,12],[5,-17,3.9,19],[19,-4,2.7,10]],
  logging_platforms:[[0,-5,1.04,11],[-9,9,1.72,8],[19,2,2.04,7]],
  trade_tier:[[0,0,3.82,12],[-15,-13,1.56,6],[13,10,1.35,7]],
  rope_tavern_tier:[[5,-7,1.95,10],[-12,8,1.6,5],[19,6,2.2,7]],
  hunters_spur:[[19,-5,3.5,8],[-11,8,1.3,6]],
  zipline_hub:[[.8,.3,2.12,12],[-11,7,1.25,6]],
  distill_tier:[[-3,-9,2.4,9],[18,4,1.75,6],[-14,6,1.8,7]],
  oath_glade:[[-16,10,3.7,8],[7,-17,3.3,9],[5,16,2.8,6]],
  crown_lofts:[[-9,6,2.35,8],[19,7,1.7,5],[-8,-15,1.38,7]],
  elder_terrace:[[-6.9,2.38,1.27,8],[7,-12,1.84,7]],
  greenhouse_crown:[[-14,-13,2.16,9],[22,-8,1.67,7],[-24,6,1.47,8]]
}
// 用现有 motion 批次收拢单件的全部材质；同一挂点的灯具和光池共用编号。
function separate(p,name,cutKind,draw,deckId,segments){
  if(!p.ctx.motion)return draw(p)
  const id=p.ctx.id+'.'+name
  p.ctx.motion({id,pivot:[0,0,0],draw:k=>draw(paint(k,p.ctx)),update(group){
    if(group.userData.cutKind)return
    group.userData.cutKind=cutKind
    segments?.push(group)
    // 整跨消隐时带走从属件。上方吊索保留自己的包围盒，走在桥上也能单独让视。
    if(deckId){
      group.userData.bridgeSupport=deckId
    }
    if(deckId?.startsWith('sylvane.road.')){
      const skin=group.parent?.parent?.children.find(n=>n.name==='terrain-skin/'+p.ctx.districtLayout.id)
      for(const node of skin?.children??[]){
        if(node.name.startsWith('pier/'+deckId+'/'))node.userData.bridgeSupport=deckId
      }
    }
    if(cutKind==='fixture'||name.startsWith('branch-'))group.userData.lightId=id
    group.userData.staticScenery=true
    group.traverse(o=>{
      o.userData.noPick=true
      if(cutKind==='frame'){
        o.layers.set(2)
        o.userData.layer='foreground'
        o.castShadow=false
      }
    })
  }})
}

function cedar(p,key,[x,z,r,h],i,low) {
  const base=low?-7:-31,shaft=key==='winch_station'&&!i,top=shaft?58:h+2.1
  const target=p.ctx.districtLayout.spawn.at
  const yaw=Math.atan2(target.x-x,target.z-z),reach=r+.85
  const on=(t,h)=>[x+sin(yaw)*t,target.y+h,z+cos(yaw)*t]
  const name='branch-'+i
  separate(p,name,'lot',q=>{
    q.rod('heart',on(r*.55,3.84),on(reach+.17,3.84),.102)
    q.rod('heart',on(r*.59,2.84),on(reach-.34,3.84),.067)
    q.rod('chain',on(reach,3.84),on(reach,3.47),.035)
    lantern(q,name,...on(reach,0),3.16)
    // 树干和吊灯、枝杈、梢叶共用挂点。切掉近侧母树时，不留下孤枝或灯架。
    q.cyl('peel',x,(base+top)/2,z,r*.69,r,top-base,13)
    q.cyl('peel',x,top+1.41,z,r*.18,r*.7,3.04,9)
    repeat(q.lod?8:5,(_,t)=>{
      const a=t+i*1.36
      q.rod('peel',[x+cos(a)*r*.92,base,z+sin(a)*r*.92],
        [x+cos(a+.29)*r*.64,top,z+sin(a+.29)*r*.64],r*.12)
    })
    if(low&&key!=='whisper_hollows'&&!shaft)
      q.model('nature.rootSystem.buttress.s6',{x,y:-2.1,z,w:r*3.1,h:4.2,d:r*3.1,yaw:.6*i})
    if(!low&&q.lod){
      q.model('nature.tree.giantTrunk.b',{x,y:base,z,w:r*3.6,h:20,d:r*3.6,yaw:i})
      q.ring('rope',x,-1.5,z,r*.94,.11,PI/2)
    }
    boughs(q,key,x,z,top,r,i)
  })
}

function boughs(q,key,x,z,top,r,i){
  // 迎光面由长枝伸出，背阴面在低一层分叉。梢尖以实叶片打散外缘。
  const phase=x*.41-z*.19+i*1.73
  const wet=key==='mire_edge'||key==='sawmill_clearing'
  const species=wet?['willow.c','willow.a','oak.c']:['oak.a','oak.c','oak.b']
  const levels=2+(r>1.65?1:0)+(r>3?1:0)
  const width=r*2.45+3.1
  q.model('nature.tree.'+species[i%3],{x,y:top-.75,z,w:width,h:4.1+r*.9,d:width*.78,yaw:phase,lod:1})
  repeat(levels,j=>{
    const a=phase+2.39*j,span=Math.min(7.6,r*(1.81+.42*cos(phase+j))+1.87)
    const root=top+1.52-j*1.27,tip=root+1.41+sin(a)*.6
    const at=(u,y,v=0)=>[x+cos(a)*u-sin(a)*v,y,z+sin(a)*u+cos(a)*v]
    const bend=at(span*.51,root+.13,-.36),end=at(span,tip)
    q.rod('peel',at(.13*r,root-1.83),bend,r*.205)
    q.rod('peel',bend,end,r*.117)
    const fan=cos(a*1.6),sun=sin(phase+j*1.31)
    for(const side of sides){
      const fork=at(span*(side>0?.76:.57),tip+side*(.5+.21*fan),side*span*(.25+.08*sun))
      q.rod('peel',bend,fork,r*.086)
      const width=span*(.71+.19*side*fan)
      q.model('nature.shrub.hedge.m',{x:fork[0],y:fork[1]-.3,z:fork[2],w:width,
        h:1.12+.18*span,d:span*(.37+.08*sun),yaw:-a-side*(.66+.31*fan),lod:1})
    }
    const [u,y,v]=end
    q.model('nature.tree.'+species[(i+j+1)%3],{x:u,y:y-.49,z:v,w:span*.92,h:2.34+.32*span,
      d:span*(.76+.17*sun),yaw:a+.83,lod:1})
    if(j===levels-1&&q.lod)curtain(q,end,a,i+j)
  })
}

// 各区只指定林隙走向和树屋的宿主位置。林床的低枝透过高台可见，
// 中景把吊屋挂在活树上，远景在林隙另一侧抬高到雾中。
const glades={
  mire_edge:[.54,[-32,-19],[30,18]],root_quarter:[-.36,[-24,-27],[37,14]],
  whisper_hollows:[1.61,[-27,21]],sawmill_clearing:[1.25,[32,-13],[-24,23]],
  winch_station:[.83,[-22,-26],[27,18],[-32,15]],logging_platforms:[-.63,[-26,16],[29,-17]],
  trade_tier:[.39,[-26,-16],[23,24],[-19,32]],rope_tavern_tier:[-.82,[25,-24],[-19,24]],
  hunters_spur:[1.37,[-27,-21]],zipline_hub:[-.18,[26,-19],[-23,16]],
  distill_tier:[.91,[-21,-21],[28,18]],oath_glade:[.13,[24,24]],
  crown_lofts:[-.57,[24,21],[-26,-18]],elder_terrace:[1.03,[-29,14],[16,-28]],
  greenhouse_crown:[-.25,[23,-23],[-26,17],[30,14]]
}
function forestGroup(p,id,cut,draw){
  p.ctx.motion({id,pivot:[0,0,0],draw:k=>draw(paint(k,p.ctx)),update(group){
    if(group.userData.noPick)return
    if(cut)group.userData.cutKind='lot'
    group.traverse(o=>{
      o.layers.set(3)
      o.userData.noPick=true
      o.userData.layer='backdrop'
      o.castShadow=false
    })
  }})
}
// 树下养护廊。坐标按 [东, 南, 标高]，只在低于活动层的背景绘制。
// 伐木台是长斜道，交易层绕树井，猎径止于短枝，酿坊顺水，长老台从会堂背面折返。
const lowerWays={
  logging_platforms:[[-26,7,-16],[-13,5,-13],[2,9,-12],[16,16,-14],[26,21,-17]],
  trade_tier:[[-19,-8,-14],[-9,-14,-12],[5,-12,-11],[11,-4,-10],[6,8,-12],[-5,9,-14],[-18,19,-15]],
  rope_tavern_tier:[[-22,15,-12],[-12,11,-13],[-4,3,-14],[12,2,-12],[18,-12,-14]],
  hunters_spur:[[-24,-14,-14],[-12,-5,-11],[-6,6,-12],[6,9,-15]],
  zipline_hub:[[-18,12,-15],[-6,9,-12],[5,2,-10],[6,-11,-11],[18,-16,-14]],
  distill_tier:[[-17,-13,-15],[-11,-1,-13],[-13,11,-14],[-6,18,-16],[8,19,-15],[18,14,-13]],
  oath_glade:[[16,19,-15],[11,8,-13],[14,-6,-14],[2,-15,-16],[-12,-17,-15]],
  crown_lofts:[[-22,-15,-14],[-20,-1,-12],[-10,10,-11],[1,16,-13],[16,16,-14]],
  elder_terrace:[[-30,9,-15],[-19,5,-12],[-16,-5,-11],[-7,-9,-10],[3,-7,-11],
    [7,4,-9],[1,12,-10],[-8,16,-12],[-22,18,-14]],
  greenhouse_crown:[[-24,22,-14],[-10,22,-12],[1,27,-11],[14,29,-13],[25,21,-14],
    [28,8,-12],[24,-6,-10],[17,-16,-11],[7,-22,-13],[-9,-24,-14],[-21,-18,-16]]
}

function rungLadder(p,x,z,base,top,yaw){
  if(top-base<.45)return
  p.place(x,base,z,()=>{
    const rise=top-base,n=Math.ceil(rise/.38)
    for(const s of sides)p.rod('heart',[s*.49,-.08,0],[s*.49,rise+.81,0],.086)
    repeat(n,i=>p.box('spur',0,rise*(i+.57)/n,0,1.05,.093,.14))
  },yaw)
}

// 两端都搭在实杈上的微垂吊廊。边索随踏板下降，桥心一侧挂苔。
function footwalk(q,[x,z,y],[u,v,h],w){
  const length=Math.hypot(u-x,v-z)
  if(length<.5)return
  const sag=Math.min(.91,length*.044),n=Math.ceil(length/.47)
  const height=t=>(h-y)*t-4*sag*t*(1-t)
  q.place(x,y,z,()=>{
    repeat(n,i=>{
      const t=(i+.5)/n
      const tint=sin(i*2.71+x)>.54?0xe9d7b8:cos(i*1.97+u)>.62?0xd5cabb:0xf8edd7
      q.box('boardwalk',0,height(t)-.09,t*length,w+.07*sin(i*7),.19,length/n+.02,
        -Math.atan((h-y+4*sag*(2*t-1))/length),0,0,tint)
    })
    for(const s of sides){
      const at=(t,a)=>[s*w*.45,height(t)+a,t*length]
      const count=Math.ceil(length/2.46)
      q.curve('heart',count,t=>at(t,-.23),.139)
      q.curve('rope',count,t=>at(t,.96),.074)
      repeat(count+1,i=>q.rod('heart',at(i/count,-.35),at(i/count,1.1),.093))
    }
    if(length>7)vine(q,w*.47,height(.36),length*.36,1.23)
  },Math.atan2(u-x,v-z))
}

function forestWorks(q,way,links,axes,phase){
  for(const [i,post] of way.entries()){
    const [x,z,y]=post,r=i%3===0?2.38:1.73
    if(i)footwalk(q,way[i-1],post,1.91+.26*cos(i+phase))
    q.cyl('heart',x,y-.37,z,r,r*.78,.6,8)
    q.cyl('boardwalk',x,y-.06,z,r,r,.15,8)
    q.cyl('peel',x,(y-28)*.5,z,.44,.87,y+28,9)
    for(const s of sides){
      q.rod('peel',[x,y-3.7,z],[x+s*r*.84,y-.27,z],.24)
      q.rod('heart',[x,y-2.5,z],[x,y-.27,z+s*r*.88],.196)
    }
    if(i%3===0){
      const a=phase+i*2.1
      q.model('nature.shrub.fern',{x:x+1.7*cos(a),y:y-.11,z:z+1.7*sin(a),w:2.27,h:1.41,d:1.84,yaw:a,lod:1})
    }
    if(!i||i===way.length-1){
      const [u,v]=way[i?i-1:1],a=Math.atan2(x-u,z-v)
      rungLadder(q,x+r*sin(a),z+r*cos(a),-25.6,y,a)
    }
  }
  for(const [x,z] of links){
    const dist=([u,v])=>Math.hypot(x-u,z-v)
    const near=way.reduce((a,b)=>dist(a)<dist(b)?a:b)
    q.cyl('heart',x,-16.32,z,1.72,1.18,.62,7)
    q.cyl('peel',x,-22,z,.28,.66,11.6,8)
    footwalk(q,[x,z,-16],near,1.48)
  }
  // 板根从母杉脚向溪沟分叉，伸到苔土下。高台被让视时林床的根肩仍接地。
  for(const [i,[x,z,r]] of axes.entries()){
    const span=8+r*2.1
    q.model('nature.rootSystem.buttress.s6',{x,y:-25.87,z,w:span,h:6.7+r*1.33,d:span*1.19,yaw:phase+i,lod:1})
    repeat(5,(j,t)=>{
      const a=phase+t+i,reach=span*(.58+.38*sin(1.7*j+phase)**2)
      const at=(k,h,off)=>[x+cos(a)*reach*k-sin(a)*off,h,z+sin(a)*reach*k+cos(a)*off]
      const elbow=at(.47,-21.7,.86)
      q.rod('peel',at(0,-16-j*.73,0),elbow,.98-j*.058)
      q.rod('peel',elbow,at(1,-25.37,-.4),.58)
      q.rod('joint',elbow,at(.86,-24.8,3.4),.35)
    })
  }
}

function forestBanks(q,d,phase){
  const pool=d.backdrop.find(b=>b.kind==='water')
  // 岸的法向由水环绕序确定，石脚压水线，蕨丛站在泥肩上。
  if(pool){
    const {ring,height}=pool
    const order=Math.sign(ring.reduce((n,a,i)=>{
      const b=ring[(i+1)%ring.length]
      return n+a.x*b.z-a.z*b.x
    },0))
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.z-a.z
      const length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),seed=i*3.78+phase
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2
      q.place(x,height,z,()=>{
        const h=1.32+.69*cos(seed),w=2.9+sin(seed)
        q.ball(i%3?'lichenRock':'rootLoam',order*w*.58,-1.43,0,w,1.48+h,length*.71)
        q.ball('sylvaneMossFoot',order*w,-.97,-length*.18,w*.87,1.26+h,length*.47)
        q.model('nature.shrub.'+(i%4?'fern':'reed.m'),{x:order*w,y:h-.13,z:-length*.18,
          w:3.71+cos(seed),h:1.7+sin(seed)*.54,d:2.88,yaw:seed,lod:1})
        // 冲刷侧露石，缓岸长蕨，向水中探出长短不一的泥舌。
        const toes=Math.ceil(length/3.8)
        repeat(toes,j=>{
          const t=seed+j*2.47,r=1.14+.63*cos(t),f=(j+.5)/toes-.5
          q.ball(sin(t)<0?'lichenRock':'sylvaneMossFoot',order*.15,-.82,f*length,r,1.05+r*.54,r*1.38)
          if(cos(t)>-.17)q.model('nature.shrub.fern',{x:order*.14,y:.18,z:f*length,
            w:2.48+r,h:1.38+r*.62,d:r*1.61,yaw:t,lod:1})
        })
        if(i%5===2){
          q.rod('peel',[order*3.1,h,.8],[-order*3.8,-.27,-3],.49)
          q.rod('peel',[order*.34,h*.56,-.72],[-order*1.42,h+.95,-.18],.21)
          q.rod('spur',[order*3.1,h,.8],[order*3.21,h+.024,.87],.41)
        }
      },yaw)
    }
  }
  // 成片的低蕨与苔丘留出贯穿林下的溪水。避开均匀铺满的亮绿色草坪。
  repeat(144,i=>{
    const angle=i*2.4+phase,r=6.2*Math.sqrt(i+1)*(1+.12*sin(i*2.8))
    const x=cos(angle)*r,z=sin(angle)*r
    if(pool&&inRing({x,z},pool.ring))return
    const shoulder=Math.max(0,Math.min(1,(r-27)/21))
    const span=4.9+2.2*cos(angle*3.72)+shoulder*3.64,rise=2.94+1.22*sin(i*1.3)+shoulder*2.1
    q.place(x,-25,z,()=>{
      q.ball(i%3?'sylvaneMossFoot':'lichenRock',0,-2.62,0,span,2.62+rise,span*.73)
      q.ball('rootLoam',span*.57,-1.64,1,span*.79,rise+1,span*.49)
      q.model('nature.shrub.'+(i%3?'hedge.m':'fern'),{x:0,y:rise-.64,z:0,
        w:span*1.56,h:2.6+sin(angle)+shoulder,d:span*.92,yaw:angle,lod:1})
      if(i%4===1){
        q.rod('peel',[-span*.71,rise-.82,1.5],[span*.94,.27,2.3],.59)
        q.rod('peel',[0,rise*.5,1.88],[1.4,rise*.6+1.6,3],.23)
      }
    },angle*1.46)
  })
}

function understory(p,d,low,key){
  if(!p.ctx.motion)return
  const [angle,...lofts]=glades[key]
  const phase=d.origin.x*.19+d.origin.z*.073
  const wet=key==='mire_edge'||key==='sawmill_clearing',tower=key==='winch_station'
  const bed=low?-7:-29
  const paths=[]
  for(const {connection:c} of p.ctx.roads??[]){
    if(!c)continue
    const pts=c.steps?.anchors??c.centerline
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],u=b.x-a.x,v=b.z-a.z
      paths.push({a,u,v,den:u*u+v*v||1,pad:c.width*.5})
    }
  }
  function corridor(x,z,r){
    return paths.some(({a,u,v,den,pad})=>{
      const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/den))
      return Math.hypot(x-a.x-u*t,z-a.z-v*t)<pad+r
    })
  }
  const species=wet?['willow.a','oak.c','deadTree.b','willow.c','cedar.a','oak.a']:
    ['oak.a','pine.c','cedar.a','oak.c','pine.b','oak.b']
  const tree=(q,id,x,z,w,top,yaw)=>q.model('nature.tree.'+id,{x,y:bed,z,w,d:w*.83,h:top-bed,yaw,lod:1})
  const occupied=[],links=[],way=lowerWays[key]
  const creek=way&&d.backdrop.find(b=>b.kind==='water')
  if(key==='rope_tavern_tier')links.push([-13,6.42])
  for(const [i,[u,v]] of lofts.entries()){
    // 若正对跨区吊桥，沿外坡偏移，屋背不与桥头相撞。
    const step=Math.atan2(v,u)
    for(const shift of [0,.32,-.37,.67,-.83]){
      const x=Math.hypot(u,v)*cos(step+shift),z=Math.hypot(u,v)*sin(step+shift)
      if(corridor(x,z,8)||occupied.some(([a,b])=>Math.hypot(x-a,z-b)<14))continue
      occupied.push([x,z])
      const y=tower?5+i*11:low?2+i*3:-10+i*4+sin(phase)*2
      const yaw=Math.atan2(-x,-z)+.34*sin(u),w=5+i*.71
      const nest=i===1,lip=nest?4.98:5.54
      if(way)links.push([x+sin(yaw)*lip,z+cos(yaw)*lip])
      forestGroup(p,d.id+'.loft.'+i,true,q=>{
        tree(q,i===1?'oak.b':'cedar.a',x,z,w*2.4,y+17+i*2,yaw)
        q.place(x,y,z,()=>{
          const base=(way?-16:bed)-y
          q.rod('peel',[0,bed-y,0],[0,7.92,0],.79)
          q.rod('peel',[0,-5,0],[0,-.37,4],.63)
          for(const s of sides){
            q.rod('peel',[0,-4.61,0],[s*w*.41,-.31,4.4],.34)
            q.rod('rope',[0,7.61,0],[s*w*.46,-.16,4.5],.079)
            q.rod('heart',[s*w*.41,-.36,4.4],[s*w*.41,-.36,.06],.22)
          }
          q.rod('heart',[w*.41,-.36,4.4],[-w*.41,-.36,4.4],.118)
          const id=nest?'arch.treeDeck.crowNest.s6':'arch.treeDeck.hangingHouse.s6'
          const spec=modelSpec(id),h=nest?3.82:4.95+i
          const drop=spec?spec.mount.deckY*h/spec.dimensions[1]:.38
          q.model(id,{x:0,y:-drop,z:2.65,w,h,d:4.5,lod:1})
          q.box('boardwalk',0,-.14,lip-.48,1.94,.27,1.31)
          rungLadder(q,0,lip,base,0,0)
        },yaw)
      })
      break
    }
  }
  // 台地四周和跨区通路旁的高树逐株让视。低林与深背景仍按模型合批。
  const far=[],floor=Math.min(...d.bands)
  function plantTree(id,x,z,w,top,yaw){
    if(creek&&inRing({x,z},creek.ring))return
    const draw=q=>tree(q,id,x,z,w,top,yaw)
    if(top>floor&&(Math.hypot(x,z)<43||corridor(x,z,w*.55+15)))
      forestGroup(p,d.id+'.tree.'+x.toFixed(2)+'.'+z.toFixed(2),true,draw)
    else far.push(draw)
  }
  const radius=p.lod?6:5
  const offset=90+Math.floor(phase*phase)
  for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
    const seed=phase+i*5.19+j*9.63+i*j*1.87
    const u=i*12+4*sin(seed),v=j*12+4*cos(seed*1.35)
    const x=u*cos(angle)-v*sin(angle),z=u*sin(angle)+v*cos(angle),r=Math.hypot(x,z)
    if(r>82||r<(low?25:6)||occupied.some(([a,b])=>Math.hypot(x-a,z-b)<8))continue
    if(Math.abs(v-6*sin(u*.073+phase))<7&&r<52)continue
    if(way&&way.some(([a,b])=>Math.hypot(x-a,z-b)<4.3))continue
    const width=7.6+2.3*cos(seed)+1.77*sin(j*3.37+i)+Math.min(5,r*.071)
    if(corridor(x,z,width*.48+1.2))continue
    const near=r<28,back=r>49
    const top=low?(tower?(back?39:21):back?19:8):(near?-11:back?7:-3)
    const rise=(near?2.31:5.74)*sin(seed*.83)+2.61*cos(v*.11)
    const index=(i*5+j*2+offset)%species.length
    plantTree(species[index],x,z,width,top+rise,seed)
    if(!near&&sin(seed*2.4)>.19){
      const a=x+cos(seed)*6,b=z+sin(seed)*6
      const sapling=index%3===0?(wet?'willow.b':'pine.a'):species[(index+2)%species.length]
      if(!corridor(a,b,4))plantTree(sapling,a,b,width*.61,top+rise*.45-4,seed+.91)
    }
  }
  forestGroup(p,d.id+'.forest',false,q=>{
    far.forEach(draw=>draw(q))
    if(way){
      forestBanks(q,d,phase)
      forestWorks(q,way,links,trunks[key],phase)
    }else if(low&&!wet){
      // 根区、树洞和绞盘的林窗透到地面。错落的土脊截断大块苔纹，蕨群顺脊收矮。
      const base=Math.min(...d.bands)
      repeat(91,i=>{
        const t=i*2.4+phase,r=20+38*Math.sqrt(i/91)
        const x=cos(t)*r,z=sin(t)*r,w=4.5+2.1*sin(3.7*t)
        if(corridor(x,z,w+1)||occupied.some(([a,b])=>Math.hypot(a-x,b-z)<w+.5))return
        const y=base+1.18+.075*(r-20)+.71*sin(t*1.7)
        q.place(x,y,z,()=>{
          q.ball(i%3?'rootLoam':'lichenRock',0,-4.3,0,w,4.3,w*.64)
          q.model('nature.shrub.'+(i%3?'fern':'hedge.m'),{x:0,y:-.39,z:0,
            w:w*1.37,h:1.21+.48*cos(t),d:w*.78,yaw:-.26,lod:1})
          if(i%4===0)q.rod('peel',[-w*.69,-1.43,0],[w*.86,-.46,.78],.34)
        },t*1.88)
      })
    }
  })
}

// 同台绳栏和垂藤都在原点装配，实体逐段让视。仅把同一剔面方式的实心投影拼成一份索引。
function deckShadows(segments){
  const sides=new Map()
  for(const node of segments){
    const shadow=node.children.find(o=>o.name==='静态投影')
    for(const mesh of shadow?.children??[]){
      if(!mesh.castShadow||!mesh.geometry.index)continue
      const side=mesh.material.side
      if(!sides.has(side))sides.set(side,[])
      sides.get(side).push({node,mesh})
    }
  }
  for(const parts of sides.values()){
    if(parts.length<2)continue
    const geometry=mergeGeometries(parts.map(p=>p.mesh.geometry))
    if(!geometry)continue
    const {node,mesh}=parts[0],batch=mesh.clone(false)
    batch.geometry=geometry
    batch.raycast=mesh.raycast
    const original=geometry.index.array.slice()
    let offset=0
    for(const part of parts){
      const end=offset+part.mesh.geometry.index.count
      part.indices=original.subarray(offset,end)
      part.mesh.castShadow=false
      offset=end
    }
    // 镜头让视先更新段落，再更新世界矩阵。只在显隐变化时重排索引，日照和灯影共用。
    const update=batch.updateMatrixWorld
    batch.updateMatrixWorld=function(force){
      if(parts.some(p=>p.visible!==p.node.visible)){
        let count=0
        for(const part of parts){
          part.visible=part.node.visible
          if(!part.visible)continue
          geometry.index.array.set(part.indices,count)
          count+=part.indices.length
        }
        geometry.setDrawRange(0,count)
        geometry.index.needsUpdate=true
        this.visible=count>0
      }
      update.call(this,force)
    }
    // 借用第一段的投影材质，新增的索引几何只跟随该段释放一次。
    mesh.geometry.addEventListener('dispose',()=>geometry.dispose())
    node.parent.add(batch)
  }
}

// 只在廊板下装支架。GLB 梁架的顶面和可走板保持缝隙，边栏在楼梯和门前断开。
function supportDeck(p,s,axes,low,exits) {
  const y=s.elevation.y,r=s.outline
  const deckId=['tree_deck','catwalk','boardwalk','bridge_deck'].includes(s.kind)?s.id:undefined
  const segments=deckId&&!low&&(p.lod===1||s.id.includes('.zipline_hub.')||s.id.includes('.trade_tier.'))?[]:null
  const x=r.reduce((n,v)=>n+v.x/r.length,0),z=r.reduce((n,v)=>n+v.z/r.length,0)
  const distance=([u,v])=>Math.hypot(u-x,v-z)
  const [u,v]=axes.reduce((a,b)=>distance(a)<distance(b)?a:b)
  if(!low){
    const ends=r.filter((_,i)=>i%Math.ceil(r.length/3)===0)
    for(const [i,q] of ends.entries()){
      const tip=[q.x*.76+x*.24,y-.56,q.z*.76+z*.24]
      const support=k=>fork(k,[u,y-9,v],tip,.42)
      if(y>Math.min(...p.ctx.districtLayout.bands)+.5)separate(p,s.id+'.brace.'+i,'lot',support,deckId)
      else support(p)
    }
  }
  // 让开阁楼时，围住折梯缺口的封边木随同一块楼板退出。
  const notched=s.id.endsWith('.crown_lofts.s.finch')
  if(notched)separate(p,s.id+'.edge','bridge',q=>{
    for(const [i,a] of r.entries()){
      const b=r[(i+1)%r.length]
      if(i!==4)q.rod('heart',[a.x,y-.24,a.z],[b.x,y-.24,b.z],.18)
    }
  },deckId,segments)
  for(let i=0;i<r.length;i++){
    const a=r[i],b=r[(i+1)%r.length],dx=b.x-a.x,dz=b.z-a.z
    const length=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx)
    if(low){
      if(i%2===0||length>5){
        p.cyl('joint',a.x,(y-4)/2,a.z,.18,.32,4+y,7)
        p.cyl('rope',a.x,y-.46,a.z,.25,.25,.17,8)
      }
    }else{
      if(!notched&&!s.id.endsWith('.s.dive-west'))p.rod('heart',[a.x,y-.24,a.z],[b.x,y-.24,b.z],.18)
      if(i%3===0&&p.lod)separate(p,s.id+'.vine.'+i,'lot',q=>vine(q,a.x,y-.26,a.z,.64+(i%5)*.19,yaw),deckId,segments)
    }
    if(s.kind==='yard'||s.kind==='quay'||s.kind==='pit'||s.kind==='bridge_deck')continue
    const n=Math.max(1,Math.round(length/2)),rails=[]
    repeat(n,j=>{
      const x=a.x+dx*(j+.5)/n,z=a.z+dz*(j+.5)/n
      if(exits.some(e=>Math.abs(e.y-y)<1&&Math.hypot(x-e.x,z-e.z)<e.gap+length/(2*n)))return
      rails.push({x,z,j})
    })
    if(rails.length)separate(p,s.id+'.rim.'+i,'bridge',q=>{
      // 绳栏以首柱为原点，末柱落在下一段的起点。门洞与花丛仍取跨中。
      for(const {x,z,j} of rails){
        q.model('street.fenceRail.ropeRail.l2',{x:a.x+dx*j/n,y,z:a.z+dz*j/n,w:length/n,h:.88,d:.2,yaw})
        if(q.lod&&(i+j)%4===0)
          q.model((i+j)%8?'nature.shrub.fern':'nature.shrub.mossClump.m',{x,y:y-.18,z,w:1.4,h:.56,d:.73,yaw})
      }
    },deckId,segments)
  }
  if(segments)deckShadows(segments)
}

// 区域专有器物钉在命名面，标高只从账册读取。摆放保持在工作面、梯口和门前之外。
const cargo={
  mire_edge:[['punt',-24,4,'street.mooring.bollard'],['beacon',-12.9,5.8,'resinLamp'],['heron',6,-2.9,'ropeCoil']],
  root_quarter:[['throat',6,10.7,'resinTap'],['moth',13.8,6,'cocoon'],['spine',-16,-1.5,'fern']],
  whisper_hollows:[['dew',-2,-7,'sporeLog'],['archive',-8,11,'earHorn'],['bracket',11,3,'mortar']],
  sawmill_clearing:[['gauge',-9,4.9,'logSled'],['wagon',-20,-14.2,'street.transitProp.wagon'],['wheel',3.6,12,'brake']],
  winch_station:[['shaft',-11,2,'gauge'],['tariff',6.4,-7.7,'ledger'],['change',-1.6,3.4,'street.tradeSet.unloading'],['bell',3,-2,'windChimes']],
  logging_platforms:[['cookhouse',-12,2,'resinCask'],['flags',13,-2,'street.signage.flag'],['teeth',-5,10,'saw'],['flume',16,8,'logSled']],
  trade_tier:[['heart',-4.2,-6.2,'street.tradeSet.grainScale'],['rest',-11.4,14,'teaService'],['letter',16,5,'press'],['guild',12,-10,'ledger']],
  rope_tavern_tier:[['basket',3,10,'ropeCoil'],['bow',13,5,'hammock'],['sleep',15.2,-3,'keyBoard']],
  hunters_spur:[['bullseye',-18,0,'bullseye'],['longbow',2.7,-5.3,'bow'],['plume',7,9.6,'quiver']],
  zipline_hub:[['nest',-3,-6,'pulley'],['sling',-6,10,'ropeCoil'],['chimes',14.22,1.68,'windChimes']],
  distill_tier:[['copper',4,-11,'still'],['rain',-6,10,'washStand'],['foam',12,12,'rainSpout'],['pipe',-15,-9,'gauge']],
  oath_glade:[['balance',3,2,'councilSeat'],['lip',-12,-8,'knotArchive'],['vestry',11.6,6.9,'mossBed']],
  crown_lofts:[['book',-4,-6,'mossAtlas'],['press',9,-9,'herbAirer'],['jasmine',10,-4,'teaService']],
  elder_terrace:[['weather',3.4,14,'eyepiece'],['council',-5.5,-1.1,'councilSeat'],['elder',-6,-13,'sunHarp']],
  greenhouse_crown:[['iris',-9,-3.9,'alembicTree'],['nectar',-11,10,'tastingWheel'],['parterre',14,14,'mossBed']]
}
function branches(p,d){
  const key=d.id.split('.').at(-1),axes=trunks[key]
  if(!axes)return
  const low=d.origin.y===0
  const get=name=>d.surfaces.find(s=>s.id.endsWith('.s.'+name))
  const exits=d.connections.flatMap(c=>[c.from,c.to].map(({at})=>({...at,gap:c.width*.55})))
  for(const r of p.ctx.roads??[])exits.push({...r.start,gap:r.width*.55})
  for(const l of d.lots)if(l.door)exits.push({...l.door.threshold,gap:1.32},{...l.door.outside,gap:.95})
  for(const g of d.gates)exits.push({...g.at,gap:1.55})
  for(const s of d.surfaces)if(s.elevation.kind==='flat')supportDeck(p,s,axes,low&&s.elevation.y<10,exits)
  axes.forEach((a,i)=>cedar(p,key,a,i,low))
  // 悬在板外的屋角需要独立牛腿。后墙落到地块里，斜材从门侧梁底伸向屋后。
  for(const l of d.lots){
    if(!l.owner.includes('.infill.'))continue
    const [a,b,c,d]=l.footprint,y=l.base.y
    const draw=q=>{
      for(const [back,front] of [[a,d],[b,c]]){
        q.rod('peel',[front.x,y-.38,front.z],[back.x,y-.38,back.z],.21)
        q.rod('heart',[front.x,y-1.83,front.z],[back.x,y-.38,back.z],.155)
        q.cyl('joint',front.x,y-1.09,front.z,.21,.24,1.54,8)
        if(low&&y<=3)q.cyl('joint',front.x,(y-4)/2,front.z,.22,.33,4+y,8)
      }
    }
    if(l.owner.endsWith('.infill.vane'))separate(p,'vane-legs','bridge',draw,get('dive-west').id)
    else draw(p)
  }
  understory(p,d,low,key)
  for(const [i,[face,x,z,name]] of cargo[key].entries()){
    const y=get(face).elevation.y
    if(name==='windChimes'){
      // 吊在桥口南侧的挑臂下，铃坠不占踏面，铃冠与挂钩重叠。
      separate(p,'cargo-'+face,'lot',q=>{
        q.cyl('heart',x-.78,y+1.37,z,.081,.12,3.24,8)
        q.rod('heart',[x-.88,y+2.86,z],[x+.21,y+2.86,z],.078)
        q.rod('wire',[x-.78,y+2.24,z],[x-.19,y+2.85,z],.049)
        q.rod('chain',[x,y+2.86,z],[x,y+2.68,z],.029)
        prop(q,name,x,y+1,z,.86)
      })
    }else if(name==='resinLamp')separate(p,'cargo-'+face,'fixture',q=>prop(q,name,x,y,z,.86,Math.atan2(-x,-z)))
    else separate(p,'cargo-'+face,'lot',q=>{
      if(name.startsWith('street.'))q.model(name,{x,y,z,yaw:i*.92,scale:.79})
      else prop(q,name,x,y,z,.86,Math.atan2(-x,-z))
    })
  }
  // 有孔穿干环和鸦巢使用实测踏面挂高，仅让梁腹露在真实可走面下。
  function brace(id,x,z,y,w,depth){
    const spec=modelSpec(id)
    if(!spec)return
    const h=spec.dimensions[1]*.54,t=spec.mount.deckY*.54
    p.model(id,{x,z,y:y-t-.44,w,d:depth,h})
  }
  if(key==='trade_tier')brace('arch.treeDeck.trunkRing.s12',0,0,0,14,14)
  if(key==='logging_platforms')brace('arch.treeDeck.branchDeck.s6',-6,1,0,9,6)
  if(key==='crown_lofts')brace('arch.treeDeck.canopyWalk.s6',3,3,0,9,3.8)
  if(key==='zipline_hub')brace('arch.treeDeck.crowNest.s6',.8,.3,0,11,11)
  if(key==='rope_tavern_tier'){
    separate(p,'sling-house','lot',q=>{
      q.model('arch.treeDeck.hangingHouse.s6',{x:-13,y:1.7,z:4,w:5.6,h:4,d:4.4})
      q.box('boardwalk',-13,2.09,6.06,1.76,.27,1.13)
      rungLadder(q,-13,6.42,-16,2.23,0)
      for(const x of [-15,-11])q.rod('rope',[x,2,4],[-12,8,8],.093)
    })
    for(const x of [-10.4,-5.8])separate(p,'suspension.'+x,'lot',q=>{
      for(const z of [-6.2,1.5])q.rod('rope',[x,-.4,z],[5,9,-7],.084)
    })
  }
  if(key==='winch_station')liftRepairs(p,d)
  if(low)riverside(p,key)
  else branchTrades(p,d,key)
  if(key==='zipline_hub')inspectionDrum(p)
  if(key==='trade_tier')weighingHouse(p)
  if(key==='whisper_hollows')mycelium(p)
  if(key==='rope_tavern_tier')taproom(p)
  resinLights(p,d,axes,exits)
  cablework(p,d)
  if(low)wetlands(p,key)
  else highland(p,d,key)
}


// 沿脚印留实土，路肩由扁石与苔土咬合。每块薄层都从台面下长出。
function groundCover(p,key){
  function patch(mat,x,z,rx,rz,yaw,top,y=0){
    p.place(x,y,z,()=>p.cyl(mat,0,(top-.14)/2,0,.79,1,.14+top,7),yaw,[rx,1,rz])
  }
  if(key==='root_quarter'){
    // 入口望向黑市的一线，以及西侧梯口、南北吊桥的落脚处都让出。
    for(const [x,z,w,d,t] of [
      [-16.4,4.12,2.13,.74,.1],[-14.4,7.96,2.9,.67,-.14],[-9.2,7.26,1.67,.94,.18],
      [-3.46,1.32,.68,.46,-.61],[2.7,1.46,1.1,.62,-.78],[2.91,2.45,.62,.53,.14],
      [5.83,5.77,1.55,.74,.11],[7.8,10.26,1.23,1.1,-.4],[3.58,11.3,2.03,.68,0]
    ]){
      patch('sylvaneMossFoot',x,z,w,d,t,.045)
      patch('lichenRock',x+.22*w,z-.13,w*.45,d*.56,t+.41,.091)
      if(p.lod)p.model('nature.shrub.'+(d>.74?'fern':'grassTuft.m'),{x,y:.035,z,w:.84,h:.31+d*.24,d:.65,yaw:t})
    }
    // 拱根两侧埋入的斜根，压住石缝，不横穿巷道。
    for(const s of sides){
      patch('rootLoam',s*3.1,.57,.83,.51,s*.17,.035)
      p.rod('peel',[s*3.32,.02,.49],[s*4.83,.23,-2.8],.16)
    }
  }else if(key==='whisper_hollows'){
    // 菌圃中央由北索桥到南侧树洞的踩实带，东支拐上药房石坎。
    for(const [i,[x,z,w,d,t]] of [
      [-2.97,-9.41,1.32,1.92,-.16],[-2.18,-7.02,1.56,2.38,.6],[-1.01,-4.1,1.32,2.49,.17],
      [-.05,-1.73,2.21,1.64,-.18],[-1.42,.37,1.19,2.49,-.83],[-3.24,2.03,1.46,1.68,-.44],
      [2,.01,1.28,1.94,.94],[4.3,1.68,1.94,1.16,-.24]
    ].entries())patch('mud',x,z,w,d,t,.018+.005*(i%3))
    patch('rootLoam',-4.17,-2.07,.86,1.61,.13,.027)
    patch('rootLoam',-6.36,.26,1.58,.86,.23,.034)
  }else if(key==='winch_station'){
    patch('rootLoam',-7.11,3.05,1.67,.78,-.04,.031)
    patch('lichenRock',-8.46,2.7,1.05,.58,.92,.068)
  }
}

// 淤泥在桩脚积起高背，水侧收成细尾。高程相对水面，底端埋入河床。
function marshBanks(p,water){
  function shoal(x,z,w,d,yaw,rise,mat='mud',n=6){
    p.place(x,water,z,()=>{
      p.cyl(mat,0,(rise-3.6)/2,0,.9,1.23,3.6+rise,n)
      p.cyl('fenMud',-.09,rise-.023,.045,.62,.79,.086,n+1)
    },yaw,[w,1,d])
  }
  function stand(x,z,spread,h,yaw,kind='reed'){
    p.model('nature.shrub.'+kind,{x,y:water-.12,z,w:spread,h,d:spread*.61,yaw})
  }
  // 卷入水下的泥岸。每组背靠一个实际湾口，根束只在冲刷深的一端露出。
  const banks=[
    [-27,-14,6.2,2.42,.59,1.53],[-14.7,-14.1,6.37,3.8,-.44,2.3],
    [-8.67,-12.89,3.8,1.52,.32,.85],[1.1,-18.4,6.18,2.2,.14,1.22],
    [12.8,-14.7,6.09,2.58,-.21,1.41],[24.91,-8,3.86,4.95,.27,1.94],
    [27.1,11.48,5.81,2.67,.73,1.13],[13.84,13.72,6.1,4.36,-.46,1.74],
    [8.29,17.38,3.88,1.32,.74,.94],[-.82,19.59,7.73,3.03,.33,1.09],
    [-12.53,16.18,3.45,4.5,.12,1.12],[-17.39,12.79,4.23,2.31,.43,.91],
    [-26.53,13.59,4.87,1.99,-.59,1.27],[-32.29,3.91,2.4,6.76,-.28,1.4]
  ]
  for(const [i,[x,z,w,d,a,rise]] of banks.entries()){
    const normal=Math.atan2(-x,-z),u=sin(normal),v=cos(normal)
    p.place(x,water,z,()=>{
      p.ball(i%3?'fenMud':'lichenRock',0,-1.42,0,w,1.42+rise,d)
      p.ball(i%2?'sylvaneMossFoot':'mud',w*.26,-.66,.23,w*.68,.81+rise*.83,d*.77)
    },a)
    const r=.73*Math.min(w,d)
    stand(x+u*r,z+v*r,2.31+1.43*cos(i*.82)**2,1.47+rise,a,i%3?'reed.m':'fern')
    if(i%3!==0)stand(x+u*r+1.88*v,z+v*r-1.88*u,2.87,1.64,a+.37)
    if([1,5,7,11].includes(i)){
      p.model('nature.rootSystem.buttress.s6',{x,y:water-.89,z,w:6.8,h:3.2,d:5.76,yaw:normal,lod:1})
      separate(p,'bank-tree.'+i,'lot',q=>q.model('nature.tree.'+(i===7?'deadTree.b':i===1?'willow.a':'willow.c'),{
        x,y:water+.12,z,w:6.91+rise,h:6.27+rise,d:6.8,yaw:a+i,lod:1}))
      for(const side of sides){
        const bend=[x+u*2.12+v*side,water+.56,z+v*2.12-u*side]
        p.rod('peel',[x,water+1.78,z],bend,.32)
        p.rod('peel',bend,[x+u*4.83+v*side*2,water-.61,z+v*4.83-u*side*2],.23)
      }
    }
  }
  // 哨所外两片半沉倒木和一列被冲断的旧筏桩，水路从二者之间穿过。
  for(const [x,z,dx,dz,r] of [[-15.2,-9.43,4.67,3.56,.38],[10.4,11.31,-3.46,-3.25,.26]]){
    shoal(x,z,2.86,1.71,.6,.22,'fenMud',7)
    p.rod('peel',[x,water+.61,z],[x+dx,water-.41,z+dz],r)
    p.rod('heart',[x+.27*dx,water+.34,z+.27*dz],[x+.33*dx,water+1.11,z+.61*dz],r*.37)
    stand(x-1.2,z,2.31,1.51,.44)
    stand(x+1,z+.46,2.67,1.93,1.06,'reed.m')
  }
  for(const [x,z,h] of [[-8.1,-10,.55],[-6.9,-10.24,1.06],[-4.2,-11.41,.34],[-3.22,-11.35,.85]]){
    p.cyl('tar',x,water+(h-2)*.5,z,.145,.22,h+2,7)
    p.cyl('rope',x,water+h-.18,z,.165,.18,.14,7)
  }
  // 渡埠背风处的低泥舌，靠木撑一边堆着卵石和拦网桩。
  shoal(-20.1,1.54,4.63,1.76,-.17,.23,'mud',7)
  shoal(-17.63,.47,2.27,1.31,.64,.31,'sylvaneMossFoot')
  shoal(-22.94,1.81,2.65,.77,.43,.115,'riverPebble',5)
  stand(-18.6,-.55,2.41,1.34,.15)
  stand(-22.2,.29,1.61,.86,.67,'reed.m')
  // 渡埠北汊的旧鱼梁。芦滩在木桩背水处淤积，南侧仍给渡船留出回转水道。
  shoal(-24.61,-5.18,3.41,1.72,-.42,.26,'sylvaneMossFoot',8)
  shoal(-22.1,-3.82,2.66,1.19,-.59,.14,'riverPebble',6)
  stand(-25.76,-5.96,2.44,1.95,.43)
  stand(-23.41,-4.48,3.17,1.68,-.62,'reed.m')
  stand(-21.18,-3.26,1.95,1.21,-.17)
  const fence=[[-26.9,-3.64],[-25.3,-3.18],[-23.81,-2.45],[-22.66,-1.36]]
  for(const [i,[x,z]] of fence.entries()){
    p.cyl('peel',x,water-.76,z,.085,.17,3.62-i*.19,7)
    if(i)for(const h of [.18,.38,.58]){
      const [u,v]=fence[i-1]
      p.rod('cane',[u,water+h-.08*(i-1),v],[x,water+h-.08*i,z],.049)
    }
    for(const s of sides)plant(p,'lilypad',x-.51+s*.39,water+.009,z+.63+i*.17,.79+.24*sin(i+s),i+s)
  }
  const stakes=[[-23,1.88,.74],[-20.5,1.33,1.04],[-18.12,1.62,.82]]
  for(const [i,[x,z,h]] of stakes.entries()){
    p.cyl('tar',x,water+(h-1)*.5,z,.085,.12,1+h,7)
    if(i===0)continue
    const [a,b,c]=stakes[i-1]
    p.curve('rope',5,t=>[a+(x-a)*t,water+c+(h-c)*t-.08-.17*sin(PI*t),b+(z-b)*t],.041)
  }

  // 南侧水杉下的双汊芦洲，朝系船处留水口。
  shoal(-5.78,10.93,3.8,1.85,-.25,.35,'sylvaneMossFoot',5)
  shoal(-9.9,12.64,4.25,1.19,.61,.19)
  shoal(-6.25,14.3,1.04,3.75,-.52,.14,'mud',7)
  for(const [i,[x,z,r,h,t]] of [
    [-12.12,14.23,2.91,1.51,.72],[-10,12.76,2.1,1.24,.44],[-8.29,11.94,2.69,1.98,.08],
    [-6.13,10.4,2.38,1.36,-.38],[-6.95,13.44,1.62,1.17,1.59],[-7.61,16.83,2.71,1.04,.93]
  ].entries())stand(x,z,r,h,t,i%2?'reed':'reed.m')
  stand(-5,11.81,1.78,1.17,1.94,'fern')

  // 两座桥的内湾各留一件不同的落脚物，水杉倒向灯屋，断梢伸入水里。
  const stump=[-7.4,water+.4,-5.7],tip=[-3.67,water-.16,-8.15]
  shoal(-7.96,-5.72,1.96,1.01,.61,.21,'lichenRock',5)
  p.rod('peel',stump,tip,.41)
  p.rod('spur',stump,[-7.48,stump[1],-5.65],.33)
  p.rod('peel',[-5.7,water+.1,-6.83],[-5.87,water+.92,-7.44],.165)
  p.rod('peel',[-6.48,water+.28,-6.21],[-4.32,water-.22,-5.64],.143)
  stand(-7.29,-4.85,2.4,1.15,.61,'reed.m')
  stand(-8.79,-6,1.72,1.58,.12)
  shoal(.81,4.72,1.36,3.78,.7,.21,'mud',5)
  shoal(2.54,6.01,2.6,1.47,-.34,.32,'sylvaneMossFoot')
  // 捞篓短栈从哨台南缘下探，木脚插入河底。
  for(const s of sides){
    const x=2+s*.59
    p.rod('tar',[x,.55,.45],[x,water+.28,4.37],.123)
    for(const z of [2.2,4.29])p.cyl('peel',x,water-.39,z,.11,.19,3.82,7)
  }
  repeat(10,i=>p.box(i===7?'heart':'boardwalk',2,.47-.129*i,1.09+i*.353,1.62+.11*sin(i),.14,.34,0,.035*cos(i)))
  prop(p,'ropeCoil',2,water+.56,4.13,.62)
  // 拦绳与收网架把工作栈和通行桥区分开。竹篓下半截浸水，悬在右桩外。
  for(const s of sides)p.cyl('tar',2+s*.66,.71,.58,.068,.09,1.42,7)
  p.curve('rope',6,t=>[1.34+1.32*t,1.29-.27*sin(PI*t),.58],.046)
  p.rod('heart',[2.59,.24,4.29],[3.74,.45,4.29],.068)
  p.rod('rope',[3.45,.39,4.29],[3.45,water+.64,4.29],.033)
  for(const [h,r] of [[.46,.23],[.16,.43],[-.14,.36]])
    p.ring('rope',3.45,water+h,4.29,r,.035,PI/2)
  repeat(9,(_,t)=>{
    const at=(r,h)=>[3.45+r*cos(t),water+h,4.29+r*sin(t)]
    p.rod('cane',at(.36,-.19),at(.43,.16),.026)
    p.rod('cane',at(.43,.16),at(.23,.46),.026)
    p.rod('rope',at(.23,.46),at(0,.64),.017)
  })
  stand(.28,3.57,2.22,1.56,-.91)
  stand(3.71,5.6,1.78,.99,.38,'reed.m')
  stand(2.4,6.45,2.23,1.35,.13,'fern')

  // 外汊在根脚分流，倒伏的细干将两片浅滩接回岸线，水中央留出渡船回旋的空隙。
  for(const [x,z,u,v,t] of [[-3.8,12.4,1.72,14.91,.28],[-16.3,-6.26,-12.45,-2.1,-.59]]){
    const bend=[x*.45+u*.55,water+.41,z*.45+v*.55]
    p.rod('joint',[x,water+.79,z],bend,.27)
    p.rod('peel',bend,[u,water-.14,v],.21)
    p.rod('peel',bend,[u-1.8,water+.6,v+.68],.117)
    shoal(u,v,2.38,.76,t,.125,'sylvaneMossFoot',7)
    stand(u-.44,v,2.83,1.57,t+.29,'reed.m')
    stand(u+1.52,v-.79,1.66,1.08,.67-t)
    for(const [j,dx,dz] of [[1,.11,-1.2],[2,1.37,-2.73],[3,.62,-1.81],[4,-.36,-1.75],[5,-.17,-2.32]]){
      plant(p,'lilypad',u+dx,water+.008,v+dz,.46+.19*(j%4),j+t)
    }
  }
  // 酒馆檐下的淤积岸和后方水道。只在静水面散落莲叶。
  shoal(14.14,-4.36,1.45,4.21,.36,.3,'lichenRock',7)
  shoal(19.13,6.97,2.18,5.36,.92,.27)
  shoal(22.32,9.62,3.76,1.65,-.23,.12,'mud',5)
  stand(15.21,-6.82,2.85,1.55,.75,'reed.m')
  stand(17.04,5.63,3.6,1.86,-.35)
  stand(20.56,9.23,2.31,1.16,1.34,'grassTuft.m')
  stand(24.25,10.27,2.5,1.33,-.67,'reed.m')
  if(p.lod)for(const [i,[x,z]] of [[-17,-1.7],[-16,-1.99],[-11.63,10.74],[-1.47,4.35],[.68,7.43],[6,6.6],[17.7,9.15]].entries())
    plant(p,'lilypad',x,water+.008,z,.57+.13*(i%4),i*2)
}

function wetlands(p,key){
  groundCover(p,key)
  if(key==='mire_edge'){
    p.model('street.mooring.ferry',{x:-27,y:-1.18,z:6,yaw:PI/2,w:6.6,d:2.7,h:1.7})
    separate(p,'boundary','fixture',q=>q.model('street.streetLight.boundaryPost',{x:-22,y:-.59,z:3.4}))
    p.rod('rope',[-24,.12,4],[-26,-.6,4.5],.05)
    marshBanks(p,p.ctx.districtLayout.backdrop.find(b=>b.kind==='water').height)
  }else if(key==='root_quarter'){
    // 横根的最低点在侧缘，保留正中 2.3m 高的黑市通行拱口。
    separate(p,'root-arch','bridge',q=>{
      q.model('nature.rootSystem.rootArch.s6',{x:.5,y:-.14,z:-2.9,w:10.7,h:3,d:2.9})
      q.model('nature.rootSystem.rootBridge.s12',{x:.85,y:2.4,z:-3,w:13,h:.56,d:2.9})
    })
    for(const x of [-4.7,5.7])separate(p,'buttress.'+x,'lot',q=>
      q.model('nature.rootSystem.buttress.s6',{x,y:-1,z:-2.8,w:3.2,h:4.2,d:3.2}))
  }else if(key==='whisper_hollows'){
    for(const s of sides){
      separate(p,'hollow.'+s,'lot',q=>q.model('nature.rootSystem.rootArch.s6',{x:-4,y:s>0?-1.29:-.52,z:6+s*1.3,w:6,h:4,d:2.7}))
      for(let i=0;i<6;i++){
        const x=-4+s*(2.4+.55*sin(i*1.7)),z=3+i*1.04
        p.model('nature.shrub.mushroom.m',{x,y:-.18*i,z,h:.7+.36*cos(i),yaw:i})
        p.ball('sap',x,.68-.18*i,z,.17,.14,.14)
      }
      p.light('spores'+s,[-4+s*2,1.2,6],0x76e6cd,1.3,4,.11,1.1,{kind:'lamp'})
    }
  }else if(key==='sawmill_clearing'){
    p.model('nature.waterFeature.millRace.h3',{x:1,y:-1.91,z:6,w:4,h:1.31,d:7})
    separate(p,'log-rack','lot',q=>{
      // 搁木架的两端下探到锯场岩肩，木垛与立挡在侧看时一起避让。
      for(const [x,y,z] of [[-7.1,.78,7.1],[-5.4,.38,2]]){
        q.box('heart',x,y-.18,z,1.44,.36,.39,0,-.32)
        for(const s of sides)q.cyl('tar',x+.44*s,.5,z+.14*s,.124,.19,6.15,7)
      }
      for(let i=0;i<6;i++)q.rod('peel',[-7.1,1+i*.43,7.1],[-5.4,.6+i*.42,2],.24)
    })
    for(const s of sides)separate(p,'mill-davit.'+s,'lot',q=>q.rod('heart',[5+s*.85,0,-5],[3+s*.85,14,-25],.22))
  }else if(key==='winch_station'){
    // 井架与三个可站立面共轴，计费亭与绞盘房仍各按自己的门槛建造。
    separate(p,'shaft-frame','lot',q=>{
      q.model('arch.liftShaft.winchTimber.h36',{x:0,y:0,z:-1.65,w:4.6,h:53,d:4.2})
      for(const s of sides)q.rod('chain',[s*1.16,.07,-.74],[s*1.16,52,-.74],.064)
    })
    for(const y of [0,40,50]){
      p.box('wire',0,y+.023,.11,2.6,.047,.19)
      for(const s of sides)separate(p,'jamb.'+s+'.'+y,'lot',q=>q.box('joint',s*1.64,y+1.1,-.14,.27,2.2,.31))
    }
    p.light('fare',[1.9,3,0],0xffda8a,3,7,.018,.63,{kind:'lamp'})
  }
}
function highland(p,d,key){
  for(const c of d.connections){
    if(c.kind==='spiral'||c.kind==='arc'||c.kind==='dogleg'){
      const path=c.steps.anchors
      // 螺旋梯实心轴和随级扶手。转弯时以内外角平分线为栏柱方向。
      if(c.kind==='spiral'){
        const a=c.from.at,b=c.to.at,h=Math.abs(b.y-a.y)
        separate(p,'stair-axis.'+c.id,'lot',q=>q.cyl('peel',(a.x+b.x)/2,(a.y+b.y)/2-.28,(a.z+b.z)/2,.19,.28,h+3.6,9))
      }
      for(const side of sides)separate(p,'stair-rail.'+c.id+'.'+side,'bridge',qRail=>{
        let last
        for(const [i,q] of path.entries()){
          const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
          const f=side*c.width*.47/Math.hypot(a.x-b.x,a.z-b.z)
          const x=q.x+f*(b.z-a.z),z=q.z-f*(b.x-a.x),post=[x,q.y+.9,z]
          if(i%3===0||i===path.length-1)qRail.rod('heart',[x,q.y-.12,z],post,.059)
          if(last)qRail.rod(i%4?'rope':'wire',last,post,.049)
          last=post
        }
      },c.id.endsWith('.crown_lofts.c.cabin')?c.id:undefined)
    }
  }
  if(key==='logging_platforms') {
    for(const s of sides)p.rod('peel',[14+s,.17,12],[16+s,-16,40],.33)
    for(let i=0;i<4;i++)p.rod('peel',[13+i*.53,.54,11],[13+i*.53,1.06,6],.245)
  }

  if(key==='hunters_spur'){
    // 长枝上的试弓道朝西，射距刻在板面上。记分架和箭筒退到两侧护索内。
    for(const [i,x] of [-4.4,-1.8,.8,3.4,6].entries()){
      const z=-1.58+i*.37
      p.box('tar',x,.012,z,.24,.022,2.28)
      for(const s of sides){
        p.box('wire',x,.028,z+s*1.05,.28,.016,.09)
        for(let n=0;n<=i;n++)p.box('rope',x,.027,z+s*(.92-n*.1),.14,.015,.04)
      }
    }
    separate(p,'bow-score','lot',q=>{
      prop(q,'score',-2.7,0,.66,.91,-PI)
      prop(q,'quiver',-1.31,0,.55,.84)
    })
    separate(p,'bowyer-tools','lot',q=>{
      prop(q,'bullseye',2.21,0,-4.36,.92,.23)
      prop(q,'quiver',3.13,0,-4.6,1)
      prop(q,'ropeCoil',3.75,0,-4.53,.6)
    })
  }

  if(key==='distill_tier'){
    p.model('nature.waterFeature.thinFall.h3',{x:6.5,y:-4.95,z:9,h:6.1,d:1.5,w:1.16})
    separate(p,'still-pipes','lot',q=>{
      for(const s of sides)q.rod('verdigris',[8+s,3,-9],[6.5+s*.22,1,9],.105)
      q.rod('kettle',[6,1,9],[7,1,9],.27)
    })
    p.ball('marsh',7,-4.66,10,2.3,.16,2.6)
  }
  if(key==='oath_glade'){
    // 保留朝向入口的树皮裂隙，悬秤不侵入誓场行走净空。
    // 低于秤台的树心托住环座，填实两层不规则边缘之间的空腔。
    p.cyl('heart',0,-6.78,0,8.8,7.6,1.32,16)
    for(const a of [.51,1.27,1.92,2.58])
      p.rod('joint',[8.5*cos(a),-3.31,8.5*sin(a)],[7.1*cos(a),-6.45,7.1*sin(a)],.43)
    separate(p,'oath-bough','lot',q=>{
      q.rod('peel',[-16,7.7,10],[7,10,-17],.64)
      q.rod('chain',[-3,8.5,-3],[0,-1.3,0],.064)
      prop(q,'oathScales',0,-3.5,0,1.51)
    })
    repeat(12,(i,t)=>{
      const a=t*.43+.28
      p.place(9.85*cos(a),-3,9.85*sin(a),()=>{
        p.box('heart',0,.23,0,1.95,.46,.54)
        p.box('rope',0,.49,0,1.88,.056,.6)
      },-a)
    })
    p.light('oath',[0,6,0],0xf7ffcb,6,17,.06,.31,{kind:'window',direction:[0,-1,0],shaft:true})
  }
  if(key==='greenhouse_crown'){
    // 三处原有种植孔从弧梯到东侧桥头依次为花圃、齐地育苗盘和藤架。
    // 孔衬随平台保留，只有高出地面的植株和架子让视，避免退让时露空。
    for(const [x,z,r] of [[-3,14,1.39],[4,15,1.16],[10,14.5,1.28]]){
      p.cyl('joint',x,2.47,z,r,r-.12,1.12,16)
      p.ring('wire',x,3.04,z,r-.05,.043,PI/2)
    }
    separate(p,'bloom-bed','lot',q=>{
      q.model('nature.shrub.flowerBed.m',{x:-3,y:3.03,z:14,w:1.9,h:.86,d:2.46})
    })
    p.cyl('bog',4,3.04,15,1.02,1.06,.036,16)
    repeat(6,(i,a)=>{
      p.rod('cane',[4,3.067,15],[4+cos(a),3.067,15+sin(a)],.028)
      for(const r of [.43,.78]){
        const x=4+r*cos(a+.52),z=15+r*sin(a+.52)
        p.ball(i%2?'crown':'dawnleaf',x,3.1,z,.12,.07,.062)
        p.ball('shade',x+.08,3.09,z+.08,.06,.055,.11)
      }
    })
    separate(p,'vine-bed','lot',q=>{
      for(const s of sides)q.rod('cane',[10+s*.86,3.03,14.5],[10,4.83,14.5],.049)
      q.rod('heart',[9.24,4.1,14.5],[10.76,4.1,14.5],.045)
      for(const s of sides)plant(q,'flowers.2',10+s*.44,3.03,14.5,.9,s)
      repeat(9,(i,a)=>q.ball(i%3?'crown':'orchid',10+cos(a)*(.86-i*.079),3.18+i*.18,14.5+.17*sin(a),.18,.14,.17))
    })
  }
}


// 明索、悬桥垂缆和支柱直接以局部化的道路锚点为准。索向和落点随双向街口反转。
function cablework(p,d){
  const roads=(p.ctx.roads??[]).map(r=>r.connection).filter(Boolean)
  for(const c of [...d.connections,...roads]){
    // 与非桥踏级共享街景纵剖，否则整架退出时会留下半空的梯面。
    if(roads.includes(c)&&c.steps)stairTruss(p,c)
    const a=c.from.at,b=c.to.at,dx=b.x-a.x,dz=b.z-a.z
    const length=Math.hypot(dx,dz)
    if(c.kind==='lift'&&length<.05){
      if(c.machine.stops.length>2)continue
      const y=Math.max(a.y,b.y)
      separate(p,'lift.'+c.id,'lot',q=>{
        q.rod('heart',[a.x-1,y+2.8,a.z],[a.x+1,y+2.8,a.z],.17)
        prop(q,'pulley',a.x,y+2.03,a.z,.75)
        for(const s of sides)q.rod('rope',[a.x+s*.79,y+2.8,a.z],[a.x+s*.79,Math.min(a.y,b.y),a.z],.06)
      })
    }
    if(length<.1)continue
    const yaw=Math.atan2(dx,dz)
    if(c.kind==='zipline'||c.kind==='cable'){
      const powered=c.machine?.kind==='cable'
      // 跨区绳道的远端原本只剩四桩板。按同一条实缆补横担、压索和避雨斗棚。
      if(roads.includes(c)){
        const last=c.centerline.at(-2)
        const bearing=Math.atan2(b.x-last.x,b.z-last.z)
        separate(p,'arrival.'+c.id,'lot',p=>p.place(b.x,b.y,b.z,()=>{
          // 公共接岸板的前后两排桩。双斜撑跨接挑檐下方，背面检修梯落到桩脚。
          const side=c.width*.5+.34
          if(d.origin.y>0&&b.y>-19){
            for(const s of sides){
              p.rod('heart',[s*side,-5.9,.76],[-s*side,-.42,.76],.18)
              p.rod('heart',[s*side,-4.1,4.4],[s*side,-.42,.76],.19)
              p.rod('heart',[s*side,-5.9,.76],[s*side,-5.9,4.4],.17)
            }
            rungLadder(p,0,6.02,-25.6-b.y,-.03,0)
          }
          for(const s of sides){
            p.rod('heart',[s*1.21,-.54,.17],[s*1.12,3.34,.17],.154)
            p.rod('wire',[s*1.12,2.12,.17],[s*.41,3.17,.17],.065)
            p.rod('heart',[s*1.12,2.73,.17],[s*1.24,.06,2.33],.11)
            p.cyl('peel',s*1.28,1.34,4.44,.13,.18,3.42,8)
            p.rod('heart',[s*1.28,2.94,4.44],[s*1.16,2.94,1.77],.14)
            p.box('soffit',s*.85,3.37,3.25,1.98,.18,3.83,0,0,-s*.42)
          }
          p.rod('wire',[0,3.82,1.28],[0,3.82,5.24],.11)
          for(const z of [1.78,4.44]){
            p.box('heart',0,2.94,z,3.05,.22,.26)
            p.cyl('heart',0,3.35,z,.1,.13,.89,7)
          }
          p.box('heart',0,3.22,.17,2.81,.27,.46)
          p.ring('kettle',0,2.81,.08,.39,.102,0,PI/2)
          prop(p,'ropeCoil',-.74,.03,3.78,.78)
        },bearing))
        // 主索由桥路构件按中心线生成，副索绕至两侧制动轮。
        for(let i=1;i<c.centerline.length;i++){
          const u=c.centerline[i-1],v=c.centerline[i]
          const at=q=>[q.x+.31*cos(yaw),q.y+3.16,q.z-.31*sin(yaw)]
          p.rod('tar',at(u),at(v),.087)
        }
      }
      for(const q of roads.includes(c)?[a]:[a,b])separate(p,'cable.'+c.id+(q===a?'.a':'.b'),'lot',p=>p.place(q.x,q.y,q.z,()=>{
        for(const s of sides){
          p.rod('heart',[s*1.16,-.4,0],[s*.97,3.62,0],.125)
          p.rod('wire',[s*.99,2.55,0],[s*.38,3.34,0],.054)
          p.cyl('rope',s*1.09,.54,0,.17,.18,.29,8)
        }
        p.box('heart',0,3.45,0,2.76,.27,.4)
        p.cyl('brassLeaf',0,3.71,0,.1,.67,.3,8)
        p.ring('kettle',0,2.99,0,.34,.084,0,PI/2)
        p.model('street.transitProp.zipHook',{x:0,y:2.6,z:.37,h:.74,w:.65,d:.57})
        if(powered)prop(p,'brake',1.22,0,-.19,.72)
        else p.model('street.signage.flag',{x:-1.11,y:3.12,z:0,w:1.41,h:.83})
      },yaw))
    }else if(c.kind==='bridge'&&length>4.8&&!c.steps){
      separate(p,'ropes.'+c.id,'bridge',kit=>{
        for(const side of sides) {
          const offset=side*c.width*.47
          const cap=length<11?1.72:2.85
          // 吊索与横担随桥整跨退出，不能单独留下伸向空中的索头。
          const bays=Math.max(3,Math.ceil(length/4.2))
          const at=t=>[a.x+t*dx+offset*cos(yaw),a.y+t*(b.y-a.y)+cap-Math.min(.89,cap*.38)*4*t*(1-t),a.z+t*dz-offset*sin(yaw)]
          kit.curve('rope',bays*2,at,.066)
          for(let i=0;i<=bays;i++){
            const t=i/bays,q=at(t),end=!i||i===bays
            const path=c.centerline,k=(path.length-1)*t,j=Math.min(path.length-2,Math.floor(k))
            const level=path[j].y+(path[j+1].y-path[j].y)*(k-j)
            kit.rod(end?'heart':'rope',q,[q[0],level-.23,q[2]],end?.135:.032)
            if(end&&length>14){
              kit.cyl('rope',q[0],level+.44,q[2],.18,.2,.29,8)
              kit.box('heart',q[0]-offset*.5*cos(yaw),level-.24,q[2]+offset*.5*sin(yaw),Math.abs(offset)+.44,.28,.34,0,yaw)
            }
          }
        }
      },c.id)
    }else if(c.kind==='winch'){
      const points=c.centerline
      for(let i=1;i<points.length;i++) {
        const u=points[i-1],v=points[i],rise=Math.abs(u.y-v.y)
        if(rise<1||Math.hypot(u.x-v.x,u.z-v.z)>.05)continue
        separate(p,'winch.'+c.id+'.'+i,'lot',q=>
          q.model('arch.liftShaft.winchTimber.h36',{x:u.x,y:Math.min(u.y,v.y),z:u.z,w:4,d:4,h:rise+3.6,yaw}))
      }
    }
  }
}

// 高架跑梯的双侧连续斜梁与转台下的树杈。两侧街区均读取本地化后的原踏级和转台。
function stairTruss(p,c){
  const path=c.steps.anchors
  const offsets=(a,b,r)=>{
    const dx=b.x-a.x,dz=b.z-a.z,f=r/Math.hypot(dx,dz)
    return [dz*f,-dx*f]
  }
  // 折返货桥已有公共护栏和桥腹。去掉第二套通长栏杆，避免升高的前景立柱挡住板上行人。
  if(c.kind!=='bridge')for(const s of sides){
    let first=path[0]
    for(let i=1;i<path.length;i++){
      const b=path[i],last=path[i-1]
      if(i<path.length-1&&b.y!==last.y&&b.y!==path[i+1].y)continue
      const [dx,dz]=offsets(first,b,s*c.width*.44)
      const at=(q,h)=>[q.x+dx,q.y+h,q.z+dz]
      p.rod('heart',at(first,-.36),at(b,-.36),.19)
      p.rod('rope',at(first,.94),at(b,.94),.052)
      p.rod('peel',at(b,-.43),at(b,1.04),.1)
      if(b.y===last.y)p.rod('peel',at(first,-.43),at(first,1.04),.1)
      first=b
    }
  }
  for(const [i,{at:{x,y,z},size}] of (c.landings??[]).entries()){
    separate(p,'truss.'+c.id+'.'+i,'lot',q=>{
      const base=Math.min(-28,y-9)
      q.cyl('peel',x,(base+y-.41)*.5,z,.59,1.34,y-.41-base,9)
      q.cyl('joint',x,y-.58,z,1.05,.62,.76,10)
      for(const s of sides)for(const t of sides){
        const a=[x+s*size.x*.46,y-.32,z+t*size.z*.46]
        q.rod('heart',[x,y-3.65,z],a,.18)
        if(s===1)q.rod('heart',a,[x-size.x*.46,y-.32,z+t*size.z*.46],.122)
        if(t===1)q.rod('heart',a,[x+s*size.x*.46,y-.32,z-size.z*.46],.122)
      }
      q.ring('rope',x,y-1.18,z,.657,.074,PI/2)
    })
  }
}

function lantern(p,name,x,y,z,h,main=false,surface){
  p.cyl('wire',x,y+h+.24,z,.096,.32,.19,8)
  p.cyl('light',x,y+h,z,.178,.152,.36,8,0xffc270)
  p.cyl('kettle',x,y+h-.22,z,.198,.093,.13,8)
  for(const s of sides)p.rod('chain',[x+.18*s,y+h+.18,z],[x+.16*s,y+h-.18,z],.026)
  const wash=!p.phase.hd2d.day&&/\.(winch_station\.s\.shaft|sawmill_clearing\.s\.race)$/.test(surface)
  p.light(name,[x,y+h,z],0xffce8e,wash?5.6:2.4,wash?10:7,.022,.57,{kind:'lamp',drop:h,main:main||wash,surface})
}

// 横挑的琥珀灯芯与灯池使用同一中心，挑梁只从实体树干或真实板缘伸出。
function resinLights(p,d,axes,exits){
  const occupied=[]
  const near=(q,r)=>occupied.some(v=>Math.abs(v.y-q.y)<2.5&&Math.hypot(v.x-q.x,v.z-q.z)<r)
  for(const [x,z,r] of axes){
    const yaw=Math.atan2(d.spawn.at.x-x,d.spawn.at.z-z)
    occupied.push({x:x+sin(yaw)*(r+.85),y:d.spawn.at.y,z:z+cos(yaw)*(r+.85)})
  }
  // 优先在入口段落柱，再照顾后侧台地和绞盘各层，避免夹层投影挤掉入口灯位。
  const ordered=[...d.surfaces].sort((a,b)=>Number(b.id===d.spawn.surface)-Number(a.id===d.spawn.surface))
  for(const s of ordered){
    if(s.elevation.kind!=='flat')continue
    const y=s.elevation.y,ring=s.outline
    const candidates=[]
    for(const [i,a] of ring.entries()){
      const b=ring[(i+1)%ring.length],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.6)
      for(let j=0;j<n;j++){
        const t=(j+.5)/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
        const dist=Math.hypot(x-d.spawn.at.x,z-d.spawn.at.z)
        if(dist<1.55||near({x,y,z},s.id===d.spawn.surface?3.1:4.4))continue
        if(exits.some(e=>Math.abs(e.y-y)<2.5&&Math.hypot(x-e.x,z-e.z)<e.gap+.48))continue
        if(d.lots.some(l=>Math.abs(l.base.y-y)<3&&inRing({x,z},l.footprint)))continue
        candidates.push({x,z,dist})
      }
    }
    // 绞盘井口的这一盏随检修架挂在檐下。水轮一侧从净空合格的边段中选灯柱。
    if(s.id.endsWith('.winch_station.s.shaft'))continue
    const target=s.id.endsWith('.sawmill_clearing.s.race')?[4,-4.8]:null
    const score=c=>target?Math.hypot(c.x-target[0],c.z-target[1]):c.dist
    const q=candidates.sort((a,b)=>score(a)-score(b))[0]
    if(!q)continue
    const {x,z}=q,h=2.54
    const angle=target?1.28:Math.atan2(d.spawn.at.x-x,d.spawn.at.z-z)
    const u=sin(angle),v=cos(angle)
    const name='edge-'+s.id
    separate(p,name,'fixture',q=>{
      q.cyl('heart',x,y+1.45,z,.081,.139,3.39,8)
      q.cyl('rope',x,y+.45,z,.14,.16,.19,8)
      q.rod('heart',[x,y+h+.53,z],[x+.87*u,y+h+.53,z+.87*v],.076)
      q.rod('wire',[x,y+h-.06,z],[x+.49*u,y+h+.53,z+.49*v],.047)
      q.rod('chain',[x+.7*u,y+h+.54,z+.7*v],[x+.7*u,y+h+.28,z+.7*v],.036)
      lantern(q,name,x+.7*u,y,z+.7*v,h,s.id===d.spawn.surface,s.id)
    })
    occupied.push({x:x+.7*u,y,z:z+.7*v})
  }
  for(const c of d.connections){
    if(!c.steps)continue
    const pts=c.steps.anchors
    // 每跑楼梯侧沿嵌铜，暖灯设在半程外侧，不占层内通行面。
    const mid=Math.floor(pts.length/2)
    const deckId=c.id.endsWith('.crown_lofts.c.cabin')?c.id:undefined
    const studs=[]
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z
      const length=Math.hypot(dx,dz)
      if(length<.01)continue
      const t=Math.max(a.y,b.y)
      for(const side of sides){
        const f=side*(c.width*.5-.13)/length
        const x=(a.x+b.x)*.5+dz*f,z=(a.z+b.z)*.5-dx*f
        const stud=q=>q.box('wire',x,t+.014,z,.16,.026,Math.min(.14,length*.57),0,Math.atan2(dx,dz))
        if(deckId)studs.push(stud)
        else stud(p)
        if(i!==mid||side<0||near({x,y:t,z},2.1))continue
        const name='steps-'+c.id
        separate(p,name,'fixture',q=>{
          q.cyl('heart',x,t+.54,z,.074,.106,1.23,7)
          lantern(q,name,x,t,z,1.34)
        },deckId)
        occupied.push({x,y:t,z})
      }
    }
    if(deckId)separate(p,'studs.'+c.id,'bridge',q=>studs.forEach(draw=>draw(q)),deckId)
  }
}

// 树井的根盘和矮坎不随树冠退场。高棚、吊臂及其悬货分别整件让视。
function workshop(p,name,x,y,z,yaw,draw){
  separate(p,'work-'+name,'lot',q=>q.place(x,y,z,draw,yaw))
}

function rootRise(q,x,y,z,a,w,h){
  q.place(x,y,z,()=>{
    q.ball('rootLoam',0,-2.4,0,w,2.4+h,w*.61)
    for(const side of sides){
      q.curve('peel',7,t=>[side*w*(.07+.94*t),h+.13-(h+.64)*t*t,w*(.29+.1*sin(7*t+side))],.21+.038*w)
      q.curve('joint',6,t=>[side*w*(.08+.93*t),h+.29-(h+.58)*t*t,w*(.34+.1*sin(7*t+side))],.12)
    }
    for(const [u,v,s] of [[-.62,.21,.67],[-.28,.16,1],[.14,.3,.78],[.72,.19,.47]]){
      q.model('nature.shrub.fern',{x:w*u,y:h*(.8-u*u)-.17,z:w*v,w:3.4*s,h:1.86*s,d:2.51*s,yaw:u*4,lod:1})
    }
  },a)
}

function mycelium(p){
  artisan(p,.56,0,3.53,'pick',0,0x62b68a,-1)
  artisan(p,4.18,0,3.66,'carry',1,0xba5163)
  p.place(-6,-.54,-2,q=>{
    q.cyl('joint',0,0,0,2.12,2.32,1.1,16)
    repeat(7,(i,a)=>{
      const r=1.78+.22*sin(i*4)
      q.curve('peel',5,t=>[r*cos(a+.44*t)*t,1.34-.89*Math.sqrt(t),r*sin(a+.44*t)*t],.24)
      q.cyl('joint',.84*cos(a),.72,.84*sin(a),.39,.65,.61+.23*sin(i),7)
      if(i%2)q.model('nature.shrub.fern',{x:r*cos(a),y:.48,z:r*sin(a),w:1.28,h:.77,d:1.07,yaw:a})
    })
  },0,[1,1,1.19])
  // 东北角两台之间的深沟及药圃外侧。错开的覆土根脊掩住远处石阵。
  // 东沟从两岸伸出交错板根，泥层只封底，近沟沿露出断根、落叶和蕨羽。
  p.place(4.83,-.25,-3.48,q=>{
    q.cyl('rootLoam',0,-2.34,0,1,1.15,4.2,9)
  },-.55,[3.93,1,2.3])
  p.place(4.83,-.25,-3.48,q=>{
    for(const [x,z,w,h] of [[-2.34,.03,1.45,.36],[.1,-.47,1.94,.49],[2.42,.18,1.55,.26]]){
      q.place(x,0,z,()=>{
        q.ball('joint',0,-.57,0,.94,.58+h*.52,.93)
        q.ball('rootLoam',.14,-.41,-.29,.73,.49,.84)
      },x,[w,1,1.61])
      for(const s of sides){
        q.curve('peel',8,t=>[x+s*w*t,.19+h*(1-t*t)-.22*t,z+.62*sin(4*t+s)],.21)
        q.curve('spur',6,t=>[x+s*w*t,.27+h*(1-t*t)-.27*t,z+.62*sin(4*t+s)+.12],.063)
        q.model('nature.shrub.fern',{x:x+s*w*.34,y:h*.51,z:z-.47*s,w:1.82,h:.83+h,d:1.62,yaw:x+s})
      }
      for(let i=0;i<18;i++){
        const a=i*2.4+x
        q.box(i%3?'crown':'dawnleaf',x+w*.46*cos(a),h*.5-.053,z+.57*sin(a),.17,.036,.37,.12,a,.14)
      }
    }
  },-.55)
  for(const [i,[x,z,a,w,h]] of [[5.4,8.3,-2.3,4.1,1.93],[-10.5,7.6,2.64,3.8,1.41],
    [-15,13,1.91,5.4,3.3],[12.7,14.5,-2.4,6.4,3.15],[-8,-11,.51,3.8,2.24]].entries()){
    workshop(p,'rhizome'+i,x,-1.4,z,a,q=>{
      rootRise(q,0,0,0,0,w,h)
      q.model('nature.rootSystem.buttress.s6',{x:0,y:-1.95,z:-1.05,w:w*1.43,d:w,h:h+3.4,yaw:.41})
      q.model('nature.tree.oak.c',{x:.75,y:-2.5,z:-1.61,w:w*1.85,h:h+10,d:w*1.56,yaw:i,lod:1})
    })
  }
  // 晒架挑出草台。朝着采收区的簸箕下有托木，另一侧埋进岸坡。
  workshop(p,'airing',4.48,0,4.93,-2.93,q=>{
    for(const side of sides){
      q.rod('peel',[side*1.52,-2,-.4],[side*1.52,3.07,-.14],.123)
      q.rod('heart',[side*1.52,1.98,-.2],[side*1.52,2.6,.67],.072)
      q.rod('heart',[side*1.52,2.95,-1.2],[side*1.52,2.6,.7],.093)
    }
    repeat(8,i=>q.box(i%3?'soffit':'knot',(i-3.5)*.48,2.9,-.29,.49,.12,2.14,.18))
    q.rod('heart',[-1.68,2.53,.42],[1.7,2.53,.42],.08)
    repeat(7,i=>{
      const u=(i-3)*.4,h=2.18+.12*sin(i*2)
      q.rod('rope',[u,2.54,.42],[u,h,.42],.023)
      for(const side of sides){
        q.rod(i%3?'crown':'dawnleaf',[u,h,.42],[u+.092*side,h-.36,.44],.067)
        q.ball(i%3?'orchid':'cream',u+.099*side,h-.41,.44,.12,.18,.11)
      }
    })
    q.box('heart',0,.82,-.07,3.32,.14,.93)
    prop(q,'mortar',-.86,.89,-.02,.77)
    prop(q,'oilFlight',.63,.89,.12,.74)
    vine(q,-1.53,2.9,.67,.92)
  })
  workshop(p,'harvest',1.68,0,4.32,-2.93,q=>{
    prop(q,'sporeLog',0,0,0,1.31)
    q.model('nature.shrub.mushroom.m',{x:-1.2,y:0,z:.1,h:1.08})
    q.cyl('knot',.9,.28,.79,.44,.32,.56,10)
    q.ring('rope',.9,.57,.79,.43,.04,PI/2)
    q.ring('rope',.9,.54,.79,.39,.027)
    repeat(7,(i,a)=>q.ball('orchid',.9+.25*cos(a),.6+.08*sin(i*11),.79+.26*sin(a),.16,.11,.15))
    q.rod('chain',[-.23,.32,.31],[-.42,.81,.4],.052)
    q.box('spur',-.47,.92,.42,.1,.37,.1,0,0,.41)
  })
  workshop(p,'nursery',-4.91,0,.46,1.06,q=>{
    q.rod('peel',[-1.22,.19,0],[1.12,.24,0],.26)
    for(const [i,x] of [-.94,-.46,.11,.71].entries()){
      q.model('nature.shrub.mushroom.m',{x,y:.33,z:.07,h:.43+.33*sin(i*.87)})
      q.model('nature.shrub.fern',{x:x+.24,y:-.15,z:.26,h:.46,d:.84,w:.85,yaw:i})
    }
  })
  // 细碎苔痕从菌床过渡到踩实泥道，压低到鞋底以下。
  repeat(38,i=>{
    const t=i*2.39,x=-1.26+3.7*sin(t),z=.1+2.64*cos(t)+.39*sin(i)
    if(z<.6*x-3.6||z>3) return
    p.place(x,0,z,q=>q.cyl(i%3?'rootLoam':'joint',0,-.047,0,.29,.41,.123+.006*sin(i),6),t,[1.1+.44*sin(i),1,.44])
  })
}

function trestle(q,w,d,h){
  for(const side of sides){
    q.box('heart',side*w*.38,h*.5,0,.13,h,d*.83)
    q.box('wire',side*w*.38,.13,0,.16,.093,d*.86)
  }
  q.box('spur',0,h,0,w,.13,d)
  q.rod('tar',[-w*.4,h*.4,0],[w*.4,h*.4,0],.068)
}

function taproom(p){
  artisan(p,11.89,0,4.87,'tie',2,0x57a6c5,-1)
  artisan(p,9.46,0,-1.46,'carry',2,0x9bbf45,-1)
  // 伸出桥头板缘的吊桶。悬货落在栈道外，收绳盘与手柄朝向酒保。
  workshop(p,'brew-haul',7.18,0,.64,PI/2,q=>{
    q.cyl('heart',0,1.52,0,.16,.23,4.04,9)
    q.rod('heart',[0,3.41,.63],[0,3.66,-2.67],.144)
    q.rod('peel',[0,1.54,0],[0,3.51,-1.62],.129)
    for(const y of [.31,.48,2.93,3.13])q.cyl('rope',0,y,0,.234,.234,.13,9)
    prop(q,'pulley',0,3.21,-2.32,.68,PI/2)
    prop(q,'pulley',0,.64,.24,.86,PI/2)
    q.rod('rope',[.14,1.06,.53],[.14,3.88,-2.3],.038)
    q.rod('rope',[0,3.68,-2.62],[0,2.2,-2.62],.048)
    for(const s of sides){
      q.rod('rope',[0,2.2,-2.62],[s*.56,1.69,-2.62],.047)
      q.rod('rope',[s*.56,1.69,-2.62],[s*.53,.54,-2.62],.048)
    }
    q.box('heart',0,.56,-2.62,1.33,.15,1.24)
    prop(q,'resinCask',0,.64,-2.62,.97)
    q.cyl('spur',0,1.89,-2.62,.48,.49,.08,10)
  })
  // 吊屋底板向外挑出葡藤遮雨棚，梯口 x=11 留空。
  workshop(p,'arbour',13.84,0,-1.72,0,q=>{
    for(const x of [-1.33,1.49]){
      q.rod('peel',[x,-.28,.26],[x,3.62,.11],.127)
      q.rod('heart',[x,3.48,-.75],[x,2.87,2.2],.099)
      q.rod('heart',[x,1.64,.18],[x,3,1.44],.072)
    }
    repeat(8,i=>{
      q.box(i%2?'knot':'soffit',(i-3.5)*.48,3.32,.73,.47,.1,3.2,.2)
      if(i%3)vine(q,(i-3.5)*.48,3.1,2.21,.27+.18*sin(i),i)
    })
    trestle(q,2.98,1.31,.92)
    prop(q,'resinCask',-1,.99,.14,.66)
    prop(q,'oilFlight',.34,.99,.31,.81)
    q.rod('peel',[-2,2.83,2.11],[2,2.83,2.11],.088)
    for(const u of [-1.57,1.62])prop(q,'flowers',u,2.89,2.04,.61)
  })
  workshop(p,'supper',9.08,0,-.53,.21,q=>{
    trestle(q,2.25,1.06,.83)
    for(const side of sides){
      const x=side*.63
      q.cyl('kettle',x,1,.14,.145,.129,.26,9)
      q.cyl('cream',x,1.136,.14,.131,.131,.026,9)
      q.ring('wire',x+.14,1,.14,.079,.021)
      q.cyl('heart',x,.22,.96,.19,.29,.45,8)
      q.cyl('spur',x,.48,.96,.33,.36,.11,9)
    }
    q.cyl('wire',0,.93,-.16,.34,.29,.065,10)
    repeat(3,(i,a)=>q.ball('knot',.15*cos(a),1.056,.16*sin(a)-.16,.143,.123,.13))
  })
  workshop(p,'splicing',10.42,0,5.43,-2.94,q=>{
    trestle(q,1.78,.72,.69)
    for(const x of [-.67,.67]){
      q.cyl('heart',x,.99,0,.072,.09,.65)
      q.ring('wire',x,1.19,0,.14,.03)
    }
    repeat(3,i=>q.curve('rope',14,t=>[t*1.36-.68,1.14+.057*sin(19*t+i*2),.058*cos(19*t+i*2)],.038))
    prop(q,'ropeCoil',.09,.76,.04,.49)
    prop(q,'ropeCoil',-1.21,.02,.18,.83)
  })
  workshop(p,'awning',8.38,0,-1.75,0,q=>{
    for(const s of sides){
      q.rod('heart',[s*1.16,-.21,0],[s*1.16,3.37,.13],.087)
      q.rod('heart',[s*1.16,2.1,0],[s*1.16,2.92,1.36],.074)
      q.rod('heart',[s*1.16,3.31,-.73],[s*1.16,2.81,2.17],.092)
    }
    q.box('shade',0,3.18,.78,3.13,.1,3.03,.18)
    q.rod('knot',[-1.62,2.95,2.16],[1.62,2.95,2.16],.091)
    repeat(6,i=>{
      const x=(i-2.5)*.51
      q.box(i%2?'knot':'orchid',x,2.8,2.19,.49,.31,.061)
      if(i===0||i===5)vine(q,x,2.94,2.26,.47,i)
    })
  })
  workshop(p,'patio',-.21,0,-2.16,-.48,q=>{
    prop(q,'tastingWheel',0,0,0,1.26)
    for(const s of sides)q.cyl('heart',s*1.33,.31,0,.35,.23,.62,9)
  })
}


// 工位上的二维剪影只参与布景。剪影和脚影均随工位让视，不改变可交谈居民的日程。
const hoods=[
  ['      ###','     #ggg#','   ##yyygg##','  #ywygyyygg#',' #ywyyyyygggg#','##gggggggggggg#','  #hhHHhhhhh#'],
  ['     ######','   ##HHHHhh#','  #HHhhhhHhh#','  #hHHhwhhhH#',' #hhcccggccch#',' #hcccccggggc#',' #chhhhHHhhh#'],
  ['    ###','   #chc####','   #hcHHHHh#','    #HHhhhhH#','   #Hhhhhhhhh#','   #hhhhHHhhh#','   #hhhhhhHh#']
]
const workCoats={
  pick:['   #ccywwg#','  #cwcYcycc# #', '  #cccwcccY#rrr','  #YccYc##rr#wr','  #hYcYy#gygyyg#','   #sspp#yyyygg#','  #YY#ss#gggggg#',' #cccY#########',' #YccY#hhhg#','  ####hhhhhh#','   #hhh##hhh#','    ### ####'],
  carry:['   #ccywwg#','  #cccYwycc#',' #cwccYwwc###',' #cccYcw#rrrw#',' #YccYw#gygyyg#',' #YCYp#ggyyyyg#','  #cssssgggggp#','  #hhggh######','  #cYwwwwY#','  #cYwwwwY#',' #YccYYYYcc#',' #ccYYccYYc#','  #gg####gg#','  #hh#  #hh#','  #hhh# #hhh#','  ##### ####'],
  tie:['   #wwyggg#','  #ccwwyYcc#   y',' #cccccwwYc###y',' #yccYYcwwYppy',' #gccYYcww#ss#','  #YccYh#s#gyy#','  #cYccpss#y  y','  #ggggggg#gg#y','  #YcccYYc# yy','  #YYc#YYc#','   #hh##hh#','   #gh# #hg#','   #hh# #hh#','  #hhh# #hhh#','  ##### #####']
}
function artisan(p,x,y,z,pose,style,cloth,flip=1){
  if(!p.lod||!p.ctx.motion)return
  const colors={'#':0x24192b,g:0xaa6634,y:0xffc64d,w:0xfff3bf,r:0xcf372b,h:0x432337,H:style===1?0xb5ac8c:0x98554a,
    s:0xffca92,p:0xc5744f,c:cloth,C:cloth,Y:(cloth&0xfefefe)>>>1}
  const face=['  #hhHHhssss#','  #hhhss#ss#s#','  #hhpss#ss#s#','  #hhpssssss#','  #hh#ppssp#','   ##y####']
  // 按姿态总行数定高，搬运者多一行衣摆，不应因此高过路人。
  const rows=[...hoods[style],...face,...workCoats[pose]],unit=(pose==='pick'?.82:.94)/rows.length
  p.ctx.motion({id:p.ctx.id+'.artisan.'+x+'.'+z,pivot:[x,y,z],draw(k){
    k.contact(0,0,0,.53,.31)
    rows.forEach((row,i)=>{
      for(const run of row.matchAll(/(\S)\1*/g)){
        const w=run[0].length
        k.box('plaster',(run.index+w*.5-7)*unit*flip,(rows.length-i-.5)*unit,0,w*unit,unit,.006,0,0,0,colors[run[1]])
      }
    })
  },update(group){
    if(group.userData.cutKind)return
    group.userData.cutKind='fixture'
    group.traverse(o=>{
      if(!o.isMesh)return
      o.userData.noPick=true
      // 入檐后仍能读清眼睛与手上器物，只调本件色，不改公用材质或光照。
      o.castShadow=false
      if(o.userData.contact)return
      o.receiveShadow=false
      const ink=new MeshBasicMaterial({vertexColors:!o.isInstancedMesh,
        color:p.phase.hd2d.day?0xc7beb0:0x827b92})
      o.material=ink
      o.geometry.addEventListener('dispose',()=>ink.dispose())
      o.onBeforeRender=(_r,_s,camera)=>{
        const m=camera.matrixWorld.elements
        group.rotation.y=Math.atan2(m[8],m[10])
        group.updateMatrixWorld(true)
      }
    })
  }})
}


// 鸟巢内的八角空井接入转鼓。鼓和检修槽留在低处，主干退场后仍能看到轴承。
function inspectionDrum(p){
  const west=p.ctx.districtLayout.surfaces.find(s=>s.id.endsWith('.s.dive-west'))
  const [a,b]=west.outline,top=west.elevation.y-.27
  separate(p,'west-truss','bridge',q=>{
    // 板缘横梁与桁架同步退场，避免板面已退、四周悬着一圈裸框。
    for(const [i,u] of west.outline.entries()){
      const v=west.outline[(i+1)%west.outline.length]
      q.rod('heart',[u.x,top,u.z],[v.x,top,v.z],.18)
    }
    for(const x of [a.x,b.x]){
      q.rod('heart',[x,top,a.z],[x,top-1.71,a.z],.119)
      q.cyl('rope',x,top-1.48,a.z,.16,.16,.24,9)
    }
    q.rod('heart',[a.x,top-1.53,a.z],[b.x,top-1.53,b.z],.094)
    for(const [u,v] of [[a,b],[b,a]])q.rod('peel',[u.x,top,u.z],[v.x,top-1.53,v.z],.134)
  },west.id)

  p.place(.8,0,.3,q=>{
    q.cyl('tar',0,-.37,0,2.73,2.68,.76,8)
    q.cyl('brassLeaf',0,.06,0,2.51,2.54,.14,8)
    q.cyl('peel',0,.18,0,1.85,2,.18,10)
    q.ring('wire',0,.27,0,1.92,.07,PI/2)
    repeat(8,(i,a)=>{
      const x=2.28*cos(a),z=2.28*sin(a)
      q.cyl('wire',x,.182,z,.12,.15,.136,6)
      q.rod('chain',[x,.12,z],[.66*x,.16,.66*z],.067)
    })
  })
  // 缆鞍检修架沿井外弦展开，门洞、租赁篮与三个起跳口各有独立的去路。
  workshop(p,'tackle',.91,0,-1.88,PI,q=>{
    for(const side of sides){
      const x=side*1.63
      q.rod('heart',[x,-.19,.04],[x,3.24,-.32],.134)
      q.rod('heart',[x,1.84,-.2],[x,2.86,.71],.078)
      q.cyl('wire',x,.42,.016,.165,.172,.17,8)
    }
    q.rod('heart',[-1.96,2.92,.55],[1.96,2.92,.55],.14)
    q.box('brassLeaf',0,3.26,.07,4.08,.16,1.74,.26)
    repeat(5,i=>q.box('wire',(i-2)*.93,3.36,.07,.053,.061,1.77,.26))
    for(const [x,s] of [[-1.16,.41],[.08,.57],[1.08,.36]]){
      q.rod('chain',[x,2.86,.55],[x,2.22,.55],.028)
      prop(q,'pulley',x,2.41-s,.55,s)
      q.curve('rope',8,t=>[x+.19*sin(PI*2*t),2.38-s-.89*sin(PI*t),.53],.037)
      q.ring('wire',x,1.39-s,.52,.113,.032)
    }
    q.box('heart',0,.77,.28,3.47,.16,.83)
    q.box('wire',0,.79,.699,2.46,.042,.03)
    repeat(16,i=>q.box('chain',i*.15-1.12,.88,.64,.028,.017,i%4?.09:.24))
  })
  workshop(p,'buckles',-4.82,0,-3.64,1.78,q=>{
    trestle(q,1.46,.7,.73)
    prop(q,'brake',0,.8,.03,.72)
    prop(q,'ropeCoil',1.11,0,-.07,.82)
  })
  artisan(p,2.96,0,-3.42,'tie',1,0xce6146,-1)
  artisan(p,-3.68,0,-4.43,'carry',0,0x5ca287)
}

// 杉芯秤台。秤杆绕树柱横挑，货签顺环板朝内挂，留出南侧升降口。
function weighingHouse(p){
  p.cyl('peel',0,-.39,0,4.32,4.28,.82,20)
  p.cyl('heart',0,.16,0,3.89,4.14,.27,20)
  p.ring('rope',0,.28,0,3.75,.117,PI/2)
  for(const [i,a] of [.32,1.26,2.13,3.2,4.39,5.33].entries()){
    const r=3.53
    workshop(p,'store-'+i,r*sin(a),.15,r*cos(a),a,q=>{
      q.cyl('peel',0,1.8,-1.1,.51,.82,4.21,8)
      for(const side of sides){
        q.rod('heart',[side*1.29,-.24,.06],[side*1.43,3.15,.18],.091)
        q.rod('heart',[side*1.39,2.21,.09],[side*1.43,3.01,1.03],.077)
      }
      q.box(i%2?'soffit':'shade',0,3.63+.14*(i%2),-.58,3.84,.21,3.68,.34)
      q.box('wire',0,3.04,1.11,3.91,.078,.17)
      q.box('heart',0,.68,.24,2.82,.18,1)
      if(i===0){
        q.rod('chain',[0,3.19,.9],[0,2.45,.9],.044)
        q.rod('wire',[-.91,2.37,.9],[.91,2.58,.9],.06)
        for(const side of sides){
          const y=1.34+.107*side
          for(const u of sides)q.rod('rope',[side*.83,y+1.14,.9],[side*.83+u*.32,y,.9],.022)
          q.cyl('kettle',side*.83,y,.9,.37,.18,.16,10)
          q.ball(side>0?'orchid':'dawnleaf',side*.83,y+.115,.9,.24,.11,.22)
        }
        prop(q,'ledger',0,.77,.11,.72)
      }else if(i%2){
        prop(q,'cargoNet',0,.77,0,.83)
        for(let u=0;u<3;u++){
          q.rod('rope',[u*.68-.69,3,.96],[u*.68-.69,2.59,.96],.024)
          q.box('oath',u*.68-.69,2.41,.96,.28,.43,.045,0,.22,-.04+u*.07)
        }
      }else{
        prop(q,'oilFlight',-.42,.77,.31,1)
        prop(q,'flowers',.79,.77,.12,.83)
        vine(q,-1.42,3.18,1,.64,a)
      }
    })
  }
  workshop(p,'pack',7.91,0,4.79,-.93,q=>{
    prop(q,'cargoNet',0,0,0,.86)
    prop(q,'ledger',.96,.01,-.14,.84)
  })
  artisan(p,.74,0,5.38,'carry',2,0x7ea338,-1)
  artisan(p,6.74,0,4.56,'tie',0,0xb36433)
}


// 林底低栈沿泥肩悬挑。每处活动有单独的竖向轮廓和灯下工作面。
function riverside(p,key){
  apron(p,key)
  if(key==='mire_edge'){
    // 晾网架跨在两根旧桩间，带浮子的半张网垂到板外。修补人坐在干板上。
    workshop(p,'net',-6.46,0,.04,.28,q=>{
      for(const x of [-1.46,1.39]){
        q.rod('peel',[x,-2.31,-.23],[x,2.81,0],.103)
        q.cyl('rope',x,2.46,0,.128,.124,.29)
      }
      q.rod('cane',[-1.66,2.5,0],[1.66,2.5,0],.071)
      const knot=(u,v)=>[(u-.5)*2.87,2.47-v*(1.4+.7*u)-.47*sin(u*PI),-.37*v*v+.07*sin(3*u)]
      for(let i=0;i<11;i++){
        const u=i*.1
        q.curve('rope',6,t=>knot(u,t),.016)
        if(i%2)q.ball('knot',...knot(u,.08),.085,.13,.085)
      }
      for(let i=0;i<7;i++)q.curve('rope',11,t=>knot(t,i/6),.014)
      for(const x of [-1.18,-.67,-.31]){
        q.rod('cane',[x,.26,.63],[x+.18,2.33,-.15],.046)
        q.cyl('brassLeaf',x,.31,.6,.21,.16,.54,8)
      }
    })
    workshop(p,'eel-pots',-9.6,0,6.93,-.61,q=>{
      for(const [x,z,h] of [[-1,0,.83],[.08,-.14,1.13],[.28,.92,.69]]){
        q.cyl('knot',x,h*.5,z,.24,.48,h,9)
        q.cyl('tar',x,h,z,.21,.21,.02,9)
        for(const t of [.18,.72,1])q.ring('rope',x,t*h,z,.5-.24*t,.036,PI/2)
      }
    })
    artisan(p,-7.34,0,.98,'tie',0,0x599283,-1)
    workshop(p,'reed',-2.47,-1.29,3.11,-1.39,q=>{
      q.model('nature.shrub.reed.m',{x:0,y:-.2,z:0,w:2.43,h:1.98,d:1.2})
      q.rod('peel',[-1.33,.13,.4],[.96,.44,0],.33)
      q.model('nature.shrub.fern',{x:1.01,y:.08,z:.14,w:1.81,h:1.27,d:1.26})
    })
  }else if(key==='root_quarter'){
    // 旧暗室外悬蛾茧，剥丝架贴着拱根。留出中央去黑市的隧道。
    workshop(p,'cocoon',1.99,0,1.71,-1.38,q=>{
      q.rod('peel',[-1.3,-.5,-.37],[-1.1,3.68,-.44],.161)
      q.rod('peel',[1.45,-.21,-.46],[1.25,2.73,-.39],.131)
      q.rod('heart',[-1.27,3.13,-.46],[1.35,2.63,-.37],.099)
      for(const [i,u] of [-.84,-.18,.67].entries()){
        const y=2.26-.21*sin(i*2)
        q.rod('rope',[u,2.93-u*.19,-.4],[u,y,-.34],.026)
        q.ball(i?'cream':'dawnleaf',u,y-.31,-.34,.237,.44,.23)
        for(const v of [-.12,.07])q.ring('knot',u,y-.31+v,-.34,.22,.023,PI/2)
      }
      trestle(q,2.52,.87,.68)
      prop(q,'pulley',-.61,.73,0,.76)
      repeat(4,i=>q.cyl(i%2?'cream':'orchid',i*.24+.11,.94,.03,.09,.11,.41))
      vine(q,-1.13,3.22,-.18,.72)
    })
    workshop(p,'root-dye',-4.1,0,4.85,.51,q=>{
      prop(q,'brewVat',0,0,0,.84)
      q.model('nature.shrub.fern',{x:-1.13,y:-.14,z:0,h:1.18,w:1.48,d:1.29})
      q.rod('heart',[.16,.63,0],[.8,1.69,.23],.061)
    })
    artisan(p,1.11,0,2.79,'tie',1,0xae658d)
  }else if(key==='sawmill_clearing'){
    // 刻度靠尺和刨花沿量材台，桥面仍然直通大水轮。
    workshop(p,'measure',-8.21,0,-.28,-1.31,q=>{
      for(const x of [-1.52,1.52]){
        for(const side of sides)q.rod('tar',[x,-.06,side*.51],[x,1.39,-side*.53],.087)
        q.rod('heart',[x,.61,-.47],[x,.61,.47],.079)
      }
      q.rod('peel',[-2,.98,.04],[2.23,.98,.04],.32)
      q.rod('spur',[2.23,.98,.04],[2.26,.98,.04],.27)
      q.box('cane',0,1.32,.1,3.64,.04,.15)
      repeat(17,i=>q.box('tar',(i-8)*.21,1.35,.09,.022,.018,i%4?.07:.14))
      q.rod('kettle',[.41,1.26,.08],[.12,2.04,-.02],.061)
      q.box('chain',.39,1.47,.06,.44,.33,.081,0,0,.28)
      repeat(13,i=>q.box('knot',1.7*sin(i*2),.023,.82+.31*cos(i*3),.21,.04,.092,0,i))
    })
    workshop(p,'offcuts',-8.34,0,7.4,.22,q=>{
      for(const [u,h] of [[-1.28,.72],[-.74,1.26],[-.21,.48],[.49,.98]]){
        q.cyl('peel',u,h/2,0,.25,.32,h,8)
        q.cyl('spur',u,h,0,.22,.22,.036,9)
      }
      prop(q,'saw',-.14,.04,-.61,.76)
    })
    artisan(p,-9.3,0,.74,'tie',2,0xbc754c)
  }else if(key==='winch_station'){
    workshop(p,'ticket',4.16,0,.09,.22,q=>{
      for(const s of sides){
        q.rod('tar',[s*1.46,-.41,-.12],[s*1.43,3.37,0],.131)
        q.rod('chain',[s*1.46,1.62,-.12],[s*1.31,2.91,.92],.052)
      }
      q.box('soffit',0,3.29,.09,3.86,.2,2.34,.29)
      q.box('heart',0,1.02,0,3.26,.16,1.05)
      prop(q,'ledger',-.76,1.12,.16,.7)
      prop(q,'gauge',.93,1.13,.08,.76)
      // 每块铜牌对应一层，横刻槽代表 10 米。
      for(const [i,n] of [0,4,5].entries()){
        const x=(i-1)*.71
        q.rod('chain',[x,3.27,.41],[x,2.64,.41],.024)
        q.box('kettle',x,2.48,.41,.53,.46,.082)
        if(!n)q.ring('wire',x,2.48,.48,.136,.031)
        repeat(n,j=>q.box('wire',x+(j-(n-1)/2)*.086,2.48,.48,.045,.28,.026))
      }
    })
    workshop(p,'drum',6.12,0,6.38,-1.2,q=>{
      prop(q,'pulley',0,.04,0,1.4)
      q.rod('tar',[0,.7,-.5],[0,.7,.52],.12)
      q.curve('rope',9,t=>[-1.1*t,.72*(1-t)**2+.062,.67*t],.067)
    })
    artisan(p,5.37,0,.75,'carry',1,0x577ca6,-1)
  }
}

// 枝梢的狭长走面以栏外挑台和贴边器物为主，走道上方只跨索与挂旗。
function branchTrades(p,d,key){
  vergeArts(p,d,key)
  if(key==='logging_platforms'){
    workshop(p,'mark',-1.84,0,.61,.46,q=>{
      trestle(q,2.54,.86,.81)
      q.rod('peel',[-1.21,1.18,.14],[1.32,1.18,.14],.29)
      q.rod('spur',[1.32,1.18,.14],[1.35,1.18,.14],.24)
      for(const x of [-.8,.16,.56])q.ring('kettle',x,1.18,.14,.31,.035,0,PI/2)
      q.rod('tar',[-1.12,0,-.28],[-1.12,3.31,-.28],.08)
      q.box('orchid',-.63,2.79,-.28,.96,.8,.045)
      q.box('cream',-.64,2.74,-.25,.23,.61,.03,0,0,.34)
    })
    workshop(p,'rafts',3.4,0,6.46,-.31,q=>{
      prop(q,'logSled',0,0,0,.81)
      prop(q,'brake',-1.57,0,.03,.73)
    })
    artisan(p,-2.31,0,1.69,'tie',1,0xb55239)
  }else if(key==='hunters_spur'){
    // 射线两侧分别上羽与调弦。
    workshop(p,'fletch',4.01,0,2.17,-1.03,q=>{
      trestle(q,2.42,.84,.84)
      for(const x of [-1.04,1.04])q.rod('heart',[x,-.22,-.24],[x,2.61,-.24],.073)
      q.rod('rope',[-1.13,2.58,-.23],[1.14,2.58,-.23],.036)
      repeat(8,i=>{
        const x=i*.235-.82
        q.rod('cane',[x,1.03,-.24],[x,2.61,-.24],.028)
        for(const s of sides)q.box(i%2?'cream':'orchid',x+s*.052,2.31,-.24,.082,.38,.046,0,0,-.23*s)
      })
      prop(q,'quiver',-.69,.9,.08,.68)
      prop(q,'bow',1.21,0,.26,1)
    })
    artisan(p,4.67,0,1.48,'tie',0,0x77aa67,-1)
  }else if(key==='distill_tier'){
    workshop(p,'condense',-3.31,0,-3.21,-.26,q=>{
      q.box('heart',0,.18,0,4,.38,1.33)
      prop(q,'still',-1.18,.39,.03,1.24)
      prop(q,'gauge',1.38,.39,.14,1.14)
      q.rod('kettle',[-1.18,2.52,0],[-1.18,3.69,0],.116)
      q.rod('kettle',[-1.18,3.69,0],[1.41,3.69,0],.113)
      q.rod('verdigris',[1.41,3.69,0],[1.41,1.81,0],.072)
      q.curve('kettle',30,t=>[1.41+.32*sin(t*PI*6),3.43-1.61*t,.32*cos(t*PI*6)],.061)
    })
    workshop(p,'vials',-8,0,2.08,-1.95,q=>{
      trestle(q,2.2,.94,.84)
      prop(q,'oilFlight',0,.91,.07,1.15)
      prop(q,'resinCask',1.49,0,0,.83)
    })
    artisan(p,-4.33,0,-1.85,'carry',1,0x57b3bd)
  }else if(key==='oath_glade'){
    // 悬秤上方的誓结由凹口两岸牵住，长短随结数变化。
    workshop(p,'vows',0,0,-8.17,0,q=>{
      for(const s of sides)q.rod('peel',[s*4.13,-.46,0],[s*4.45,4.68,.13],.139)
      q.curve('rope',12,t=>[(t-.5)*8.92,4.48-.95*sin(PI*t),.12],.051)
      repeat(11,i=>{
        const x=(i-5)*.81,h=4.48-.95*cos(PI*x/8.92),r=.29+.09*(i%3)
        q.rod('wire',[x,h,.11],[x,h-r,.13],.027)
        q.ring('knot',x,h-r,.13,.12,.037)
        q.box(i%3?'oath':'orchid',x,h-r-.31,.12,.28,.46,.045,0,.16*sin(i),-.12)
        q.box('heart',x,h-r-.27,.154,.13,.13,.021,0,0,.74)
      })
    })
    workshop(p,'scribe',.69,0,-9.12,-2.92,q=>{
      trestle(q,1.94,.92,.79)
      prop(q,'ledger',-.57,.86,0,.83)
      prop(q,'mossAtlas',.43,.86,.04,.64)
      prop(q,'councilSeat',1.58,0,.14,.69)
    })
    artisan(p,.48,0,-10.01,'tie',1,0xaaa257,-1)
  }else if(key==='crown_lofts'){
    workshop(p,'pages',-13.14,0,-1.42,1.96,q=>{
      q.box('heart',0,.41,-.15,2.2,.77,.74)
      prop(q,'press',-.52,.83,-.14,.76)
      prop(q,'ledger',.67,.82,-.07,.68)
      q.rod('cane',[-.61,2.1,0],[-.54,2.91,0],.063)
      q.rod('cane',[-.73,2.87,0],[1.12,2.87,0],.055)
      repeat(4,i=>q.box('oath',i*.37-.23,2.48,0,.32,.77,.028,.14*i,.13,.05))
    })
    artisan(p,-12.87,0,-2.31,'carry',2,0x758bbd)
    workshop(p,'census',-6.72,0,-3.64,.19,q=>{
      prop(q,'mossBed',0,0,0,.83)
      prop(q,'eyepiece',.97,0,0,.73)
    })
  }else if(key==='elder_terrace'){
    workshop(p,'music',6.39,0,4.52,-1.02,q=>{
      prop(q,'councilSeat',-.84,0,0,.91)
      prop(q,'sunHarp',.33,0,0,1.36)
      q.cyl('heart',1,.11,0,.91,1.02,.25,9)
      prop(q,'flowers',1.48,.24,.31,.78)
    })
    workshop(p,'organ',10.38,0,2.72,-.23,q=>{
      q.box('heart',0,.41,0,2.13,.81,.78)
      repeat(9,i=>{
        const h=1+.14*i+.34*sin(i)
        q.cyl('cane',i*.21-.84,.81+h/2,0,.093,.081,h,8)
        q.cyl('wire',i*.21-.84,.71+h,0,.102,.102,.12,8)
      })
      q.box('tar',0,1.3,.08,2.14,.14,.17)
    })
    artisan(p,7.31,0,5.15,'tie',2,0x9d5575)
  }else if(key==='greenhouse_crown'){
    workshop(p,'seedlings',-11.68,0,-4.03,-1.18,q=>{
      for(const side of sides){
        q.rod('verdigris',[side*1.8,-.13,0],[side*1.8,3.09,0],.09)
        q.rod('verdigris',[side*1.8,2.12,0],[side*1.8,2.88,.81],.052)
      }
      q.box('shade',0,3.13,.04,4.22,.14,2.18,.18)
      trestle(q,3.83,1.14,.82)
      for(const [i,x] of [-1.48,-.37,.56,1.43].entries()){
        prop(q,'flowers',x,.89,.05,.7+.28*cos(i))
        q.rod('rope',[x,3,.77],[x,2.41,.77],.025)
        q.cyl('kettle',x,2.32,.77,.26,.16,.24)
        vine(q,x,2.51,.87,.52+.11*sin(i),i)
      }
    })
    workshop(p,'pollen',-12.37,0,2.19,-1.79,q=>{
      prop(q,'mossBed',-.27,0,0,1.3)
      prop(q,'mortar',1.34,0,0,.8)
      q.model('nature.shrub.flowerBed.m',{x:-.22,y:.45,z:.11,w:1.96,d:.97,h:.94})
    })
    artisan(p,-11.32,0,-2.86,'pick',0,0xce8b44,-1)
  }
}

// 低矮的磨痕跟随原踏面合批。厚物件按工位独立让视，地面痕迹不随之消失。
function scuff(p,mat,x,z,w,d,a,h=.016,tint){
  p.place(x,0,z,()=>p.cyl(mat,0,(h-.05)/2,0,.68,1,h+.05,9,tint),a,[w,1,d])
}

function barkYard(p){
  // 巨根桥东端上层收丝。染绞晾在斜撑架上，底层成捆的茧用同一条绳压住。
  workshop(p,'silk-landing',9.37,3,-.38,.23,q=>{
    for(const s of sides){
      q.box('tar',s*1.21,.08,0,.21,.17,1.38)
      q.rod('heart',[s*1.21,.1,.42],[s*1.21,2.19,.4],.091)
      q.rod('spur',[s*1.21,.1,-.53],[s*1.21,1.22,.4],.067)
    }
    q.rod('peel',[-1.53,2.08,.4],[1.57,2.08,.4],.091)
    for(const [i,mat] of ['cream','cream','orchid','orchid','shade'].entries()){
      const x=(i-2)*.403,h=.78+.19*cos(i*2)
      for(const v of [-.1,0,.1])q.curve(mat,12,t=>[x+v,2.16-h*(1-cos(t*tau))*.52,.4+.16*sin(t*tau)],.058)
      q.box('rope',x,1.93,.4,.34,.093,.39)
    }
    repeat(4,i=>q.box('spur',0,.21,i*.27-.41,2.55,.106,.25))
    for(const x of [-.61,.53]){
      for(const [z,y] of [[-.36,.5],[.09,.5],[-.14,.87]]){
        q.ball('cream',x,y,z,.53,.24,.23)
        for(const s of sides)q.ring('rope',x+s*.17,y,z,.224,.025,0,PI/2)
      }
    }
  })
  // 低垛与托木合批，近看时仍能看到沿栏码放的货件。
  p.place(8.61,3,-6.68,q=>{
    for(const z of [-.61,.61])q.box('tar',0,.09,z,1.87,.2,.19)
    for(const [x,y] of [[-.39,.54],[.39,.54]]){
      q.rod('knot',[x,y,-.98],[x,y,.97],.366)
      for(const z of [-.64,.49])q.ring('rope',x,y,z,.357,.052)
    }
  },-.22,[1,.81,1])
  p.place(12.86,3,-.44,q=>{
    for(const u of [-.67,.67])q.box('heart',u,.081,0,.18,.17,1.87)
    for(const [i,mat] of ['shade','orchid','cream','cream'].entries()){
      const z=i*.44-.67
      q.rod('spur',[-1.14,.38,z],[1.13,.38,z],.078)
      q.rod(mat,[-.91,.38,z],[.88,.38,z],.212)
      for(const u of [-.58,.58])q.ring('rope',u,.38,z,.21,.033,0,PI/2)
    }
  },.36)
  // 踩硬的河泥在剥皮台与染架间收窄，南端接 2.3 米吊桥。
  for(const [x,z,w,d,a] of [[-.12,1.5,1.12,2.1,.18],[-.92,4.3,1.3,2.36,-.21],
    [-.65,7.2,1.18,2.65,.18],[0,10.43,1.38,1.79,.08],[-2.68,5.34,1.52,.81,.17],
    [2.21,6.42,2.81,.92,-.18],[6.65,7.89,2.21,.83,-.14]]){
    // 两边留下深浅不一的踩痕，边界被原生泥地和草根切开。
    p.place(x,0,z,()=>{
      p.ball('mud',0,-.071,0,w*1.29,.089,d*1.49,0x785c4d)
      for(const s of sides)repeat(6,i=>{
        const u=s*w*(.53+.13*sin(4*i+z)),v=d*(i/3-.81)
        p.ball('mud',u,-.054,v,.38+.09*sin(i),.069,.51,0x593e2e)
      })
    },a)
  }
  // 低洼处垫下防滑的半圆短木，沿转弯逐根错开。
  for(const [i,z] of [4.9,5.34,5.78,6.2,6.61,7.04,7.49].entries()){
    const x=-1.12+.12*i
    p.place(x,0,z,()=>{
      p.rod('peel',[-.89,-.096,0],[.98+.13*cos(i),-.096,0],.179)
      p.box('cedarWood',0,.074,0,1.63,.033,.212,0,0,0,0x9a7456)
      for(const s of sides)p.cyl('tar',.66*s,.095,0,.038,.043,.022,6)
    },.06+.08*sin(i))
  }
  // 湿脚印在根窝边汇入浅水，苔土盖住屋脚的直边。
  for(const [x,z,w,d] of [[-3.44,4.56,1.05,1.1],[-3.91,6.84,1.87,1.28],
    [-2.95,8.14,1.14,1.46],[1.78,8.77,.79,1.37],[3.11,9.64,1.63,.98]]){
    p.ball('mud',x,-.21,z,w,.39,d,0x634b36)
    p.ball('shade',x+.19,-.13,z-.18,w*.83,.36,d*.81,0x948249)
    for(const s of sides)p.curve('peel',8,t=>[x+s*w*(t-.14),.23-.27*t*t,z+d*(.34*sin(5*t+s)-.2)],.102)
  }
  for(const [x,z,w,d,a] of [[-2.12,6.12,.83,.52,-.28],[-1.68,6.94,.34,.69,-.45],[1.12,8.04,.41,.7,.51]]){
    p.place(x,0,z,()=>{
      p.ball('mud',0,-.035,0,w*1.42,.069,d*1.43,0x483828)
      p.ball('iron',-.08,-.051,0,w*1.38,.098,d*1.31,0xcecfb9)
      for(const s of sides)p.ball('ash',s*w*.25,.045,.04*s,w*.26,.007,.021,0xcac296)
    },a)
  }
  workshop(p,'resin-buttress',-6.21,0,5.74,.17,q=>{
    rootRise(q,0,0,0,.46,1.31,.66)
    q.curve('peel',8,t=>[-.5+t*2.64,1.45*(1-t)**2-.17,1.41*t-.26*sin(t*6)],.29)
    q.curve('joint',7,t=>[-.65+t*2.81,1.6*(1-t)**2-.03,1.41*t-.26*sin(t*6)],.146)
    q.rod('peel',[.63,.52,.66],[1.39,-.09,2.36],.16)
    q.model('nature.shrub.fern',{x:1.38,y:.01,z:1.63,w:1.62,h:.81,d:1.18})
  })
  for(const [x,z,a] of [[-5.04,5.12,.12],[-3.36,4.44,.74],[-3.7,7.1,-.46],[-3.36,7.83,-.91],[2.67,8.1,1.04]]){
    p.place(x,0,z,()=>{
      p.curve('peel',7,t=>[1.36*t-.56,.29*sin(PI*t)-.056,.14*sin(t*7)],.163)
      p.model('nature.shrub.fern',{x:-.11,y:.05,z:-.21,h:.55,w:1.28,d:.92})
    },a)
  }
  // 根梢沿树脂铺门前向沟中探出，低于人的膝盖。
  for(const [x,z,len,bend,r] of [[-8.63,6.19,3.82,-.07,.21],[-7.85,5.42,2.86,.82,.138],[-7.21,6.94,3.58,-1.04,.175]]){
    const root=t=>[x+t*len,-.34+.52*sin(t*PI)+.09*sin(t*PI*3),z-.23*sin(t*6)+bend*t]
    p.curve('peel',11,root,r)
    p.curve('joint',8,t=>{
      const [u,h,v]=root(.12+.55*t)
      return [u,h+r*.66,v+.067*sin(7*t)]
    },r*.46)
    p.ball('shade',x+.49,-.17,z,.85,.28,.54,0x8f8155)
    p.model('nature.shrub.fern',{x:x+.53,y:.07,z:z-.32,h:.63,w:1.42,d:1.13})
  }
  // 带皮枝材夹在两道低叉里，剥开的内皮卷挂在横杆上。
  workshop(p,'bast',2.84,0,7.08,-.19,q=>{
    for(const u of [-1.06,1.17]){
      for(const s of sides)q.rod('heart',[u,-.06,s*.49],[u,1.22,-s*.52],.093)
      q.rod('peel',[u,-.13,.57],[u,2.22+.3*u,.58],.078)
    }
    q.rod('peel',[-1.63,.88,0],[1.49,.97,0],.26)
    q.rod('spur',[-1.67,.88,0],[-.34,.92,0],.264)
    q.rod('cane',[-1.38,1.84,.56],[1.33,2.34,.56],.057)
    repeat(6,i=>{
      const u=i*.29-.85,h=2.09+.184*u,l=.66+.24*sin(i*5)
      q.box(i%2?'knot':'spur',u,h-l/2,.49,.22,l,.04,.14,.07,.06*sin(i))
      q.rod('peel',[u-.125,h,.56],[u+.125,h,.56],.085)
    })
    q.rod('chain',[.32,1.22,-.51],[.18,1.24,.51],.044)
    for(const s of sides)q.rod('heart',[.25,1.23,s*.43],[-.15,1.36,s*.46],.063)
  })
}

function logRun(p){
  // 量材台旁堆起刨花。拖痕斜向水轮，桥头保留整幅通路。
  for(const [x,z,w,d,h] of [[-9.82,-.82,1.37,1.11,.27],[-10.52,.19,.79,.61,.071],
    [-10.9,4.93,1.28,.97,.18],[-12.36,4.68,.97,1.43,.32],[-9.33,6.66,.88,.49,.073]]){
    const rise=.15+h
    p.ball('thatch',x,-.06,z,w,rise,d,0xd5a76f)
    p.ball('thatch',x+w*.62,-.036,z-d*.32,w*.61,rise*.57,d*.53,0xb79364)
    repeat(32,i=>{
      const r=Math.sqrt(i/30),a=i*2.4,y=Math.max(0,rise*Math.sqrt(Math.max(0,1-r*r))-.067)
      p.place(x+w*r*sin(a),y,z+d*r*cos(a),()=>{
        p.box(i%3?'knot':'bamboo',0,0,0,.15+.067*sin(i),.038,.058,.17,0,.19*cos(i))
        if(i%4===1)p.curve('knot',6,t=>[.06*cos(5*t),.052+.06*sin(5*t),.052*t],.018)
      },a)
    })
  }
  for(const s of sides){
    p.place(-9.89,0,3.26+s*.83,()=>{
      repeat(6,i=>p.box('splitLog',.24*sin(i),.008,(i-2)*.037,4.3+.81*cos(i),.022,.031,0,0,0,i%2?0x9c6948:0xe6ad7e))
    },.15)
  }
  p.place(-13.51,.01,2.63,()=>{
    for(const s of sides)p.box('tar',s*1.71,.056,0,.42,.16,1.94)
    p.rod('peel',[-2.58,.32,.09],[2.34,.32,.09],.216)
    p.rod('spur',[2.34,.32,.09],[2.38,.32,.09],.18)
    for(const x of [-1.57,1.78])p.ring('rope',x,.32,.09,.22,.036,0,PI/2)
  },-1.42)
  // -1.2 m 水轮制动台。靠溪一侧有连接刹把与闸轮的拉杆，靠岸侧给上下台阶留空。
  workshop(p,'mill-brake',3.6,-1.2,12,0,q=>{
    for(const x of [-2.14,.34,3.06,6.74]){
      q.rod('heart',[x,-.31,-2.45],[x,1.23,-2.45],.112)
      q.cyl('kettle',x,1.17,-2.45,.14,.14,.14)
    }
    for(const h of [.39,1.02])q.rod('spur',[-2.34,h,-2.45],[6.89,h,-2.45],.078)
    q.box('tar',.02,.044,-.68,1.56,.11,2.4)
    q.rod('chain',[0,.31,0],[0,.31,-2.47],.082)
    for(const s of sides)q.rod('heart',[s*.61,0,-1.62],[s*.61,1.11,-1.62],.11)
    q.rod('chain',[-.82,.93,-1.62],[.82,.93,-1.62],.095)
    q.ring('kettle',0,.93,-1.62,.79,.1,0,PI/2)
    repeat(8,(_,a)=>q.rod('heart',[0,.93,-1.62],[0,.93+.76*cos(a),-1.62+.76*sin(a)],.052))
    for(const z of [.46,1.05])q.box('tar',3.48,.064,z,3.11,.15,.23)
    repeat(5,i=>q.box('splitLog',3.59+.14*cos(i),.2+.136*i,.76,3.71,.129,.98))
  })
  // 双滑木架上卡两根待下放的横材，锯口年轮朝外。
  workshop(p,'skids',-10.77,0,-2.93,-1.36,q=>{
    for(const u of [-1.46,1.39]){
      q.box('tar',u,.041,.1,.38,.17,3.39,-.065)
      q.box('spur',u,.134,.1,.16,.037,3.39,-.065)
      for(const z of [-1.41,1.29])q.box('chain',u,.143+z*.065,z,.43,.073,.16,-.065)
      q.rod('heart',[u,0,-.93],[u,.91,-.86],.108)
    }
    for(const [x,y,z,r] of [[.16,.476,-.32,.35],[-.22,.46,.39,.29]]){
      q.rod('peel',[x-2.56,y,z],[x+2.52,y,z],r)
      for(const s of sides){
        const u=x+s*2.56
        q.rod('spur',[u-.052,y,z],[u+.052,y,z],r*.88)
        q.ring('knot',u+s*.057,y,z,r*.58,.022,0,PI/2)
        q.rod('tar',[u-.06,y,z],[u+.06,y,z],r*.18)
      }
    }
    for(const u of [-1.72,1.68])q.ring('rope',u,.49,.03,.68,.042,0,PI/2)
  })
}

function liftRepairs(p,d){
  // 货廊至月台的第一跑和转台共用外侧桁架。梁端低于踏鼻，立木与斜撑贴在侧裙外。
  const flight=d.connections.find(c=>c.id.endsWith('.c.transom'))
  if(flight){
    const {at,size}=flight.landings[0],start=flight.from.at
    const left=at.x-size.x/2,right=start.x,z=start.z-flight.width/2-.06
    const y=at.y-.38,base=start.y-4
    const posts=[[left+.15,y],[at.x+.86,y-.47],[right-.16,start.y-.38]]
    for(const [i,[x,h]] of posts.entries()){
      p.rod('peel',[x,base-1,z],[x,h,z],.15)
      for(const t of [h-.17,base+.29])p.cyl('rope',x,t,z,.168,.168,.179,8)
      if(!i)continue
      const [u,k]=posts[i-1]
      p.rod('spur',[u,k,z],[x,h,z],.117)
      p.rod('heart',[u,base,z],[x,base,z],.15)
      p.rod('peel',[u,base+.22,z],[x,h-.28,z],.107)
      p.rod('heart',[u,k-.24,z],[x,base+.22,z],.118)
    }
    for(const h of [base+1.28,base+2.59,start.y-.63])
      p.box('spur',(left+right)/2,h,z+.055,right-left,.135,.12)
    for(const h of [base,y-2,y])p.rod('peel',[left,h,z],[left,h,at.z+size.z/2],.14)
  }
  // 检修排窗及挂索架顺升降房背面搭建。用实测后墙两端取中点，不碰正面门槛。
  const lot=d.lots.find(l=>l.owner.endsWith('.winch_lift'))
  if(!lot)return
  const [a,b]=lot.footprint
  const cx=(a.x+b.x)/2,cz=(a.z+b.z)/2,yaw=lot.yaw+PI
  const lampId='edge-'+d.spawn.surface
  separate(p,lampId,'fixture',kit=>{
    // 用原井口栏灯照检修墙，灯芯、挑臂和背架一同退场。
    lantern(kit,lampId,cx-.49*cos(yaw)+1.39*sin(yaw),lot.base.y,
      cz+.49*sin(yaw)+1.39*cos(yaw),2.89,true,d.spawn.surface)
    kit.place(cx,lot.base.y,cz,serviceRack,yaw)
  })
  function serviceRack(q){
    q.rod('heart',[-.49,3.56,.09],[-.49,3.56,1.54],.071)
    q.rod('chain',[-.49,3.56,1.39],[-.49,3.16,1.39],.03)
    const width=Math.hypot(b.x-a.x,b.z-a.z)
    for(const x of [-width*.45,-.49,width*.44]){
      q.box('tar',x,2.14,.06,.24,4.52,.31)
      for(const y of [.37,3.25])q.box('kettle',x,y,.06,.27,.16,.34)
      q.rod('heart',[x,2.84,.13],[x,3.69,.82],.086)
    }
    q.box('tar',0,.29,.1,width,.38,.23)
    q.box('soffit',0,3.84,.41,width+.19,.18,1.21,.31)
    q.box('heart',0,3.66,1,width+.26,.17,.14)
    q.box('tar',-1.61,2.06,.08,1.95,2.22,.14)
    q.box('oath',-1.61,2.06,.16,1.66,1.89,.066)
    for(const y of [1.11,1.64,2.49,3.01])q.box('tar',-1.61,y,.21,1.82,.089,.12)
    for(const x of [-2.42,-1.91,-1.38,-.79])q.box('heart',x,2.06,.22,.089,2.03,.12)
    q.box('heart',-1.61,1,.31,2.15,.15,.72)
    q.box('tar',1.06,2.08,.071,2.84,2.09,.15)
    q.rod('spur',[-.28,2.94,.24],[2.36,2.94,.24],.094)
    for(const [x,r] of [[.25,.4],[1.24,.45],[2.03,.23]]){
      q.rod('chain',[x,2.89,.19],[x,2.89,.62],.054)
      for(const z of [.32,.43,.54])q.ring('rope',x,2.9-r,z,r,.058)
      q.curve('rope',6,t=>[x+r-.11*t,2.88-r-t*(1.1+.21*x),.38+.08*sin(4*t)],.043)
    }
    q.box('heart',1.04,.58,.31,2.89,.14,.71)
    prop(q,'pulley',.61,.64,.37,.88)
    oilCan(q,1.79,.66,.39)
    // 厢房退到镜头外时检修架仍有独立背撑和踢脚板。
    for(const s of sides){
      q.rod('spur',[1.06+s*1.38,1,-.043],[1.06-s*1.38,3.04,-.043],.069)
      q.rod('heart',[-1.61+s*.91,.94,-.06],[-1.61-s*.91,3.12,-.06],.077)
    }
    for(const y of [.58,.83,3.26,3.51])q.box('heart',0,y,-.039,width-.46,.23,.135)
  }
  // 东墙的通风百叶。窗板和遮雨罩由同一对落地柱承住。
  const c=lot.footprint[3]
  workshop(p,'vent',(a.x+c.x)/2,lot.base.y,(a.z+c.z)/2,lot.yaw-PI/2,q=>{
    for(const s of sides){
      q.box('heart',s*1.72,1.66,-.034,.19,3.42,.22)
      q.rod('tar',[s*1.72,2.55,.02],[s*1.72,3.21,.41],.064)
      q.box('kettle',s*1.72,.62,-.035,.22,.24,.25)
    }
    q.box('tar',0,2.1,-.096,3.51,1.64,.21)
    q.box('soffit',0,3.36,.19,4.02,.19,.92,.32)
    repeat(7,i=>q.box('splitLog',0,1.46+i*.22,.082,3.22,.119,.26,.35,0,0,0xa66e48))
    q.box('tar',0,2.14,.21,.12,1.86,.114)
    q.box('heart',0,1.19,.052,3.92,.18,.49)
  })
}

function oilCan(q,x,y,z){
  q.cyl('kettle',x,y+.24,z,.22,.26,.48,9)
  q.cyl('tar',x,y+.52,z,.14,.21,.08,9)
  q.ring('wire',x,y+.61,z,.108,.023)
  q.rod('wire',[x+.15,y+.34,z],[x+.35,y+.58,z],.036)
}

function ropeWear(p){
  // 从井口往外拖出的两道橇痕。待吊的索具压在升降房侧墙，避开升降井口。
  for(const x of [1.92,3.02]){
    repeat(6,i=>p.box('splitLog',x+.047*i,.009,3.84+.28*cos(i),.032,.023,
      4.87+.81*sin(5*i),0,.115,0,i%2?0x795037:0xb68158))
  }
  p.place(1.23,0,5.99,q=>{
    for(const s of sides){
      q.box('tar',.47*s,.12,0,.17,.23,2.61)
      q.rod('spur',[.47*s,.11,-1.22],[.47*s,.42,-1.57],.09)
    }
    repeat(6,i=>q.box('spur',0,.29,.38*i-.97,1.41,.14,.35))
    for(const z of [-.61,.43]){
      for(const y of [.43,.57,.71,.85])q.ring('rope',0,y,z,.44,.088,PI/2)
      q.rod('tar',[-.57,.94,z],[.57,.94,z],.069)
      for(const s of sides)q.rod('chain',[.51*s,.94,z],[.68*s,.23,z],.036)
    }
  },.28,[1,.74,1])
  // 计费亭前的拖索从卷筒斜穿到导轮，钢护唇沿折线台沿收口。
  for(const [x,z,len,a] of [[3.49,8.36,5.56,.54],[8.18,6.31,4.48,.22],[12.74,5.29,4.34,.22]]){
    p.place(x,0,z,()=>{
      p.box('tar',0,.014,0,len,.043,.47)
      p.box('chain',0,.043,0,len,.035,.21)
      repeat(5,i=>p.cyl('kettle',(i-2)*len*.21,.078,0,.05,.066,.047,6))
    },a)
  }
  for(const [x,z,a,w] of [[6.85,4.61,-1.13,2.25],[5.68,6.87,-.69,1.37],[8.98,3.27,.17,2.26]]){
    scuff(p,'splitLog',x,z,w,.32,a,.024,0x965e36)
    p.place(x,0,z,()=>repeat(7,i=>{
      const v=(i-3)*.082
      p.box('splitLog',.24*sin(i),.026,v,w*(1.11+.51*cos(i)),.013,.037,0,.015*sin(i),0,i%2?0x68442f:0xcc9960)
    }),a)
  }
  // 待换的导轮夹在叉座中，旧索松落成盘，另一头接卷筒。
  p.place(6.12,0,6.38,()=>{
    p.box('tar',0,.071,0,1.08,.18,1.93)
    for(const s of sides){
      p.rod('heart',[s*.31,.12,-.63],[s*.23,.83,0],.094)
      p.rod('heart',[s*.31,.12,.63],[s*.23,.83,0],.094)
    }
  },.37)
  p.curve('rope',9,t=>[5.28-.71*t,.072,5.62+1.46*t],.067)
  for(const r of [.29,.43,.57])p.ring('rope',4.57,.068,7.06,r,.064,PI/2)
  workshop(p,'fairlead',2.89,0,8.58,.55,q=>{
    q.box('tar',0,.1,0,1.86,.26,.73)
    for(const s of sides){
      q.box('chain',s*.64,.45,0,.11,.72,.58)
      q.rod('kettle',[s*.61,.63,0],[s*.77,.63,0],.118)
    }
    q.rod('heart',[-.6,.63,0],[.6,.63,0],.216)
    for(const u of [-.49,-.36,.36,.49])q.ring('chain',u,.63,0,.23,.046,0,PI/2)
    q.curve('rope',8,t=>[.11,.84-.65*t*t,.44*t],.062)
    q.rod('rope',[.11,.22,.44],[.12,-2.61,.52],.062)
  })
}

function hideDress(p){
  // 靠北栏刮皮、绷皮，南侧箭梯口以外才是挂弓架。
  workshop(p,'draw',6.39,0,-3.62,1.41,q=>{
    for(const u of [-1.49,1.41]){
      q.rod('peel',[u,-.2,-.5],[u,2.95,-.62],.112)
      q.rod('spur',[u,.31,-.49],[u,1.06,.32],.074)
    }
    for(const y of [.83,2.73])q.rod('heart',[-1.7,y,-.55],[1.61,y,-.55],.088)
    // 两端宽、腹侧收紧的兽皮，交叉穿绳拉向框角。
    repeat(11,i=>{
      const t=i/10,w=.77+.42*cos(PI*t)**4+.08*sin(i*4),y=1.13+1.35*t
      q.box('spur',0,y,-.43,w*2,.14,.049,0,0,0,0xe8a367)
      q.box('knot',0,y,-.394,.23+.19*sin(i*1.2),.14,.026)
      for(const s of sides){
        if(!(i%2))q.rod('rope',[s*w,y,-.42],[s*1.44,y+(t-.5)*.49,-.55],.023)
      }
    })
    q.box('tar',0,.25,.36,3.22,.5,.98)
    q.box('lens',0,.52,.36,2.86,.036,.77)
    for(const s of sides){
      q.box('spur',0,.54,.36+s*.46,3.21,.23,.12)
      q.box('peel',1.56*s,.54,.36,.13,.22,.89)
    }
    q.rod('heart',[-.81,.55,.15],[-.56,.97,1.04],.047)
    q.box('chain',-.78,.65,.24,.56,.24,.065,.64)
  })
  workshop(p,'bow-rail',8.09,0,3.96,-1.39,q=>{
    for(const u of [-.98,1.01]){
      q.rod('tar',[u,-.34,0],[u,2.79,0],.086)
      q.box('heart',u,.13,0,.43,.27,.67)
    }
    q.rod('spur',[-1.25,2.46,0],[1.26,2.46,0],.088)
    for(const [u,s] of [[-.67,.92],[.15,1.08],[.94,.78]]){
      q.rod('rope',[u,2.46,.02],[u,.18+2*s,.06],.032)
      prop(q,'bow',u,.18,.06,s,PI)
    }
  })
  // 顺弓铺外沿的低刮皮凳与木板一起合批。刀与楔木收在槽内。
  p.place(11.72,0,-.58,q=>{
    q.box('tar',0,.19,.12,2.21,.37,.84)
    q.rod('peel',[-1.29,.43,.14],[1.32,.43,.14],.29)
    repeat(7,i=>q.box('knot',-.71+i*.2,.71,.14,.21,.059,.72+.31*cos(i),.17,0,0,0xb38758))
    for(const u of [-.82,.82])q.rod('spur',[u,.3,-.28],[u,.87,-.17],.069)
    q.rod('chain',[.39,.78,-.24],[.29,.74,.7],.055)
    q.rod('heart',[.29,.74,.57],[.26,.75,.87],.083)
  },-.385,[1,.74,1])
  // 靶道外嵌进同材的长板，板尾顺台边错缝，前场低绷架压住刮过的革。
  repeat(6,i=>{
    const len=3.7+.57*sin(i*2),x=10.45+.52*cos(i*4),z=2.35-.26*i
    p.box('splitLog',x,.002,z,len,.027,.251,0,0,0,i%2?0x864f2f:0x713f26)
    for(const s of sides)p.cyl('iron',x+s*(len/2-.11),.018,z,.036,.041,.012,6)
  })
  p.place(11.52,0,3.65,()=>{
    for(const s of sides){
      p.rod('tar',[-1.43,.31,s*.62],[1.43,.31,s*.62],.082)
      p.rod('peel',[s*1.24,.31,-.74],[s*1.24,.31,.74],.089)
      for(const v of [-.54,.54])p.rod('heart',[s*1.18,-.04,v],[s*1.18,.36,v],.11)
    }
    repeat(14,i=>{
      const x=.16*i-1.04,r=.31+.17*cos(x*3.6)**4+.042*sin(i*2)
      p.box('knot',x,.34,0,.164,.061,r*2,0,0,0,0xb9835d)
      if(i%2)for(const s of sides)p.rod('rope',[x,.34,r*s],[x+.074,.33,.64*s],.021)
    })
    p.rod('chain',[-.81,.41,.24],[-.52,.41,-.24],.041)
    p.rod('spur',[-.52,.41,-.24],[-.41,.41,-.45],.056)
  },-.126)
  // 斜栏内侧悬起风干肉，切肉墩与刮皮凳分列，向南让出上箭梯的通路。
  workshop(p,'smoke-rail',12.03,0,-3.18,-.46,q=>{
    for(const s of sides){
      q.rod('peel',[s*1.56,-.23,0],[s*1.56,2.47,0],.094)
      q.rod('heart',[s*1.56,.07,.69],[s*1.56,1.13,0],.07)
      q.box('tar',s*1.56,.09,.32,.24,.17,.95)
    }
    q.rod('heart',[-1.81,2.28,0],[1.8,2.28,0],.109)
    repeat(6,i=>{
      const x=(i-2.5)*.43,h=.39+.09*sin(i*4)
      q.ring('rope',x,2.22,0,.157,.032,0,PI/2)
      q.rod('chain',[x,2.12,0],[x,1.84,0],.029)
      q.ball('orchid',x,1.96-h,0,.16,h,.12,0x984733)
      q.ball('cream',x+.036,1.61-h,.013,.111,h*.32,.098,0xddaa7e)
      q.ring('rope',x,1.78,0,.127,.023,PI/2)
    })
  })
  // 高杆需要让视，低肉案与木墩则和同一侧的低凳一样并入台面。
  p.place(12.03,0,-3.18,q=>{
    q.box('tar',0,.29,.06,2.92,.53,.68)
    repeat(5,i=>q.box('spur',.56*i-1.12,.58,.06,.54,.095,.79))
    repeat(4,i=>{
      q.ball('orchid',.26*i,.701,.02,.14,.118,.32,0x923928)
      q.ball('cream',.26*i,.686,.248,.083,.084,.125,0xd8b581)
    })
    q.cyl('peel',-.79,.39,.98,.46,.52,.79,10)
    q.cyl('spur',-.79,.8,.98,.43,.46,.051,10)
    q.box('chain',-.77,.97,.98,.39,.29,.046,0,.36,-.28)
    q.rod('heart',[-.62,1.06,.92],[-.2,1.22,.77],.047)
  },-.46)
  artisan(p,11.98,0,-1.56,'tie',2,0x597e70,-1)
}

function vowSeats(p){
  // 从档案阶走入誓席，按树穴弧线扇铺芦席。蓝绿包边在中间留出递交结绳的位置。
  for(const [x,z,a,w,d] of [[-1.81,-10.47,-.08,3.83,3.42],[-5.19,-9.82,.33,2.55,3.32],[-7.63,-8.42,.61,2.17,2.94]]){
    p.place(x,0,z,()=>{
      p.box('shade',0,.002,0,w,.034,d)
      repeat(11,i=>{
        const u=w*((i+.5)/11-.5)
        p.box('knot',u,.018,.026*sin(i),w/11-.008,.023,d-.27,0,0,0,i%3?0x9e8153:0x97764f)
      })
      for(const s of sides){
        p.box('shade',0,.031,s*(d/2-.24),w,.019,.117)
        p.box('oath',0,.029,s*(d/2-.43),w,.015,.048)
        for(const u of [-.28,0,.28])p.box('kettle',u*w,.048,s*(d/2-.24),.147,.019,.147,0,PI/4)
      }
    },a)
  }
  workshop(p,'broken-oak',-5.77,0,-10.87,-.27,q=>{
    q.ball('joint',-.24,-.28,0,1.17,.64,.68)
    q.rod('peel',[-.54,-.37,.14],[-.08,1.37,0],.47)
    q.rod('spur',[-.08,1.37,0],[-.06,1.42,0],.394)
    for(const s of sides){
      q.curve('peel',9,t=>[s*t*1.43,.84*(1-t)**2-.18,.81*t+.24*sin(t*6)],.189)
      q.rod('peel',[s*.19,1,.24],[s*.42,1.48+s*.24,.22],.115)
    }
    for(const y of [.76,.91,1.04])q.ring('rope',-.24,y,.02,.51,.061,PI/2)
    for(const u of [-.33,.17,.46]){
      q.ring('wire',u,.85,-.46,.127,.032)
      q.box('orchid',u,.59,-.45,.136,.45,.061,0,0,u*.47)
    }
    q.model('nature.shrub.fern',{x:-.81,y:.02,z:.22,h:.92,w:1.47,d:1})
  })
  // 誓席后排以弧形深木踏板接到树穴，两侧的结绳垂在压席木上。
  for(const [x,z,a,len] of [[-7.08,-11.25,.54,2.44],[-9.13,-9.62,.82,2.94],[-10.94,-7.33,1.04,2.99]]){
    p.place(x,0,z,()=>{
      repeat(6,i=>p.box('splitLog',0,.007,(i-2.5)*.207,len-.03*i,.028,.201,0,0,0,i%2?0x8b5542:0x7a5032))
      for(const s of sides)p.box('wire',s*(len*.5-.22),.026,0,.044,.017,1.19)
    },a)
  }
  workshop(p,'votive',-8.32,0,-12.23,.51,q=>{
    for(const u of [-1.18,1.17])q.rod('heart',[u,-.41,0],[u,1.45,0],.086)
    q.rod('peel',[-1.42,.63,0],[1.42,.63,0],.13)
    q.curve('rope',9,t=>[2.35*t-1.18,1.37-.19*sin(PI*t),0],.043)
    repeat(7,i=>{
      const u=(i-3)*.313,h=1.37-.19*cos(u*1.33)
      q.ring('wire',u,h-.077,.02,.091,.021)
      q.box(i%3?'orchid':'cream',u,h-.32,.057,.127,.43+.14*sin(i),.044,0,.05*i,.17*cos(i))
    })
  })
  // 封绳小案与誓碗朝向书吏。
  workshop(p,'cord-seal',.13,0,-11.93,.08,q=>{
    trestle(q,1.61,.67,.47)
    q.cyl('kettle',-.37,.64,0,.28,.14,.22)
    q.cyl('orchid',-.37,.747,0,.249,.239,.025)
    for(const u of [.09,.32,.55]){
      q.box('oath',u,.54,0,.21,.04,.56)
      q.ring('orchid',u,.58,-.11,.062,.025,PI/2)
    }
    for(const z of [-.76,.76])q.ball('shade',0,.09,z,.68,.145,.31)
  })
}

function loftRepairs(p){
  // 新杉短板分两处换接，板头沿弯廊错开。节疤和沉钉各自落在板面。
  for(const [x,z,a,n,span] of [[-11.2,-3.06,.09,3,2.69],[-6.23,-1.43,-.42,5,3.01],[-3.12,.04,-.47,7,3.55],[-.23,2.41,-.41,3,1.53]]){
    p.place(x,0,z,()=>{
      repeat(n,i=>{
        const u=.316*(i-(n-1)/2),len=span-.29*cos(4*i),v=.124*sin(2*i),top=.036+.009*(i%3)
        p.box('splitLog',u,top-.041,v,.302,.082,len,0,0,0,[0x935234,0x81391d,0x87462b,0x7d3d26][i%4])
        for(const s of sides)p.cyl('chain',u,top+.007,v+s*(len/2-.17),.039,.039,.018,7)
        const knot=.3*len*sin(i*3.67+x)
        p.ball('spur',u,top,knot,.115,.011,.261)
        p.ball('tar',u+.014,top+.006,knot,.066,.015,.144)
      })
    },a)
  }
  // 外弧栏脚托起两级晾纸架，压花标本从水槽到夹板逐张沥干。
  workshop(p,'drying-steps',-6.37,0,.99,-.46,q=>{
    for(const s of sides){
      q.rod('peel',[s*1.11,-.86,-.13],[s*1.11,1.29,-.13],.078)
      q.rod('heart',[s*1.11,-.81,-.13],[s*1.11,.71,.53],.068)
    }
    for(const [y,z] of [[.24,-.38],[.74,.03],[1.18,.4]]){
      q.box('tar',0,y-.12,z,2.76,.21,.52)
      q.box('spur',0,y,z,2.81,.08,.56)
      repeat(4,i=>{
        const u=(i-1.5)*.61
        q.box('oath',u,y+.055,z,.53,.022,.45,0,.11*cos(i))
        q.ball(i%3?'crown':'orchid',u,y+.073,z,.081,.022,.155)
      })
    }
    for(const u of [-1.27,1.27])q.rod('heart',[u,.18,-.56],[u,1.15,.53],.055)
    vine(q,.94,1.21,.69,.81)
  })
}

function apron(p,key){
  if(key==='root_quarter')barkYard(p)
  if(key==='sawmill_clearing')logRun(p)
  if(key==='winch_station')ropeWear(p)
  if(key==='mire_edge'){
    workshop(p,'boots',-9.31,0,3.91,1.63,q=>{
      trestle(q,2.46,.75,.46)
      for(const x of [-.85,-.45,.23,.67]){
        q.cyl('tar',x,.77,0,.146,.153,.51,7)
        q.box('peel',x,.64,.11,.31,.211,.49)
        q.cyl('rope',x,.95,0,.161,.16,.092,7)
      }
      q.rod('cane',[-1.06,.44,-.28],[-1.32,2.27,-.22],.058)
      q.rod('cane',[1.06,.44,-.28],[1.23,2.19,-.22],.056)
      q.rod('rope',[-1.32,2.23,-.22],[1.23,2.19,-.22],.036)
      for(const s of sides)q.box(s>0?'cream':'orchid',.59*s,1.83,-.24,.67,.8,.052,-.16,.12,s*.04)
    })
  }else if(key==='root_quarter'){
    workshop(p,'silk',1.76,0,4.5,-2.77,q=>{
      q.cyl('heart',0,.36,0,.53,.49,.73,8)
      q.ring('rope',0,.74,0,.48,.037,PI/2)
      q.cyl('orchid',0,.73,0,.46,.46,.054)
      for(const u of [-1.18,-.62,.89,1.42]){
        q.rod('heart',[u,-.16,.08],[u,.86,.07],.064)
        q.ball(u>0?'cream':'dawnleaf',u,.58,.04,.23,.32,.24)
      }
    })
    workshop(p,'root-verge',-3.89,0,3.14,1.18,q=>{
      q.rod('peel',[-.74,-.14,.03],[.7,.065,-.19],.172)
      q.model('nature.shrub.fern',{x:0,y:-.06,z:0,w:1.22,h:.77,d:.96})
      q.model('nature.shrub.mushroom.m',{x:.69,y:-.03,z:0,h:.48})
    })
  }else if(key==='sawmill_clearing'){
    workshop(p,'rack',-11.67,0,4.64,1.74,q=>{
      for(const side of sides){
        q.rod('heart',[side*1.29,-.13,0],[side*1.29,2.65,0],.096)
        q.rod('heart',[side*1.29,1.18,-.06],[side*1.29,1.18,.87],.081)
      }
      q.box('soffit',0,2.67,.17,3.38,.15,1.86,.21)
      repeat(5,i=>q.box(i%2?'spur':'heart',.11*sin(i),1.32+.12*i,.38,3.06,.11,.74))
      for(const y of [.26,.69])q.rod('peel',[-1.5,y,.32],[1.51,y,.32],.211)
      q.rod('knot',[-.7,.23,.61],[-.7,1.87,.79],.044)
    })
  }else if(key==='winch_station'){
    separate(p,'work-winding','lot',kit=>{
      // 卷筒让视时收去悬段，其余松索落在板面。
      kit.curve('rope',14,t=>[7.53-1.57*t+.31*sin(PI*t),.066+1.19*(1-t)**2,2.96+3.16*t],.066)
      kit.place(7.53,0,2.96,q=>{
      for(const s of sides){
        q.rod('tar',[s*.74,0,.41],[s*.74,1.22,0],.09)
        q.rod('tar',[s*.74,0,-.41],[s*.74,1.22,0],.09)
        q.ring('kettle',s*.56,.86,0,.68,.084,0,PI/2)
      }
      q.rod('peel',[-1,.86,0],[1,.86,0],.26)
      repeat(9,i=>q.ring('rope',.114*i-.46,.86,0,.48,.062,0,PI/2))
      oilCan(q,-1.36,.02,.15)
      },-1.74)
    })
  }
}

// 细长高台的外挑面朝路中转折。檐下保持两米三以上净高。
function vergeArts(p,d,key){
  if(key==='hunters_spur')hideDress(p)
  if(key==='oath_glade')vowSeats(p)
  if(key==='crown_lofts')loftRepairs(p)
  if(key==='hunters_spur'){
    workshop(p,'range-cap',1.08,0,-.71,.08,q=>{
      for(const s of sides){
        const z=s*1.93-.26
        q.rod('peel',[0,-.34,z],[0,3.97,z],.128)
        q.rod('heart',[0,2.43,z],[0,3.63,z-s*.87],.069)
        q.cyl('rope',0,1.95,z,.159,.162,.23,9)
        q.box('shade',0,2.83,z-s*.44,.075,1.32,.72,0,0,.09)
        for(const y of [2.53,2.91])for(const hand of sides)
          q.box('cream',.081,y,z-s*.44+.14*hand,.039,.072,.36,.54*hand)
      }
      q.rod('spur',[0,3.67,-2.63],[0,3.67,2.63],.126)
      q.rod('wire',[0,3.71,0],[0,4.48,0],.084)
      q.ring('wire',0,4.16,0,.37,.054,0,PI/2)
    })
    workshop(p,'strung',7.97,0,2.94,-1.27,q=>{
      q.rod('peel',[-1.52,.38,0],[1.52,.38,0],.34)
      prop(q,'quiver',-.52,.07,.51,.86)
      prop(q,'bow',.95,.12,.04,.82)
      repeat(4,i=>q.rod('cane',[-.94,.76,.056*i],[.67,.71,.13*i],.029))
    })
  }else if(key==='elder_terrace'){
    workshop(p,'gallery',6.22,0,8.32,2.74,q=>{
      q.rod('peel',[-2.11,.19,.07],[1.96,.14,.11],.24)
      for(const [x,w] of [[-1.86,.68],[-1.11,1.13],[.49,.94],[1.57,1.16]]){
        q.model('nature.shrub.flowerBed.m',{x,y:-.04,z:-.14,w,d:.94,h:.88*w})
      }
      prop(q,'councilSeat',-.26,.02,.36,.68,1.24)
    })
  }else if(key==='crown_lofts'){
    workshop(p,'leaves',-9.22,0,-.97,-2.76,q=>{
      q.rod('heart',[-1.32,.28,-.31],[-1.32,2.66,-.31],.072)
      q.rod('heart',[1.21,-.27,-.31],[1.21,2.77,-.31],.067)
      q.rod('knot',[-1.36,2.62,-.31],[1.29,2.74,-.31],.042)
      repeat(5,i=>{
        const x=i*.47-.98
        q.box('oath',x,2.14+.026*i,-.31,.41,.94,.038,.1*cos(i),0,.026*i)
        q.box('crown',x,2.14+.026*i,-.276,.15,.34,.024,0,0,.51*sin(i))
      })
      q.box('heart',0,.64,-.3,2.6,.136,.62)
      prop(q,'mossAtlas',.51,.71,-.22,.77)
      prop(q,'ledger',-.75,.72,-.26,.67)
    })
  }else if(key==='greenhouse_crown'){
    // 高台花圃。踏石穿过花畦，两侧沿栏连栽，中段放育苗凳和玻璃钟罩。
    const bed=3
    // 花畦让开育苗屋和柑橘房的宅地，枝叶不伸进屋内。
    const open=(x,z,a,b)=>!d.lots.some(l=>Math.abs(l.base.y-bed)<1&&
      [-1,-.5,0,.5,1].some(u=>[-1,0,1].some(v=>inRing({x:x+u*a,z:z+v*b},l.footprint))))
    repeat(15,i=>{
      const x=-7.4+i*1.21,z=14.15+.62*sin(i*.72)
      if(!open(x,z,.44,.38))return
      p.box('stone',x,bed+.018,z,.83,.05,.71,0,.34*sin(i*2.3))
    })
    repeat(8,i=>{
      const x=-6.4+i*2.18
      if(Math.abs(x+8)<2)return
      if(open(x,16.75-.08*i,1.1,.6))p.model('nature.shrub.flowerBed.m',{x,y:bed-.03,z:16.75-.08*i,w:2.05,h:.72,d:1.05,yaw:.05*sin(i)})
      if(i%3!==1&&open(x+.7,12.75,1,.55))p.model(i%2?'nature.shrub.fern.m':'nature.shrub.flowerBed.m',{x:x+.7,y:bed-.03,z:12.75,w:1.8,h:.66,d:.95})
    })
    for(const [x,z,yaw] of [[6.1,15.75,PI],[-.8,12.75,0]])p.model('street.bench',{x,y:bed,z,yaw},()=>{})
    for(const [x,z] of [[7.6,12.9],[8.35,13.2],[7.95,12.35],[1.1,15.9],[1.75,16.2]]){
      if(!open(x,z,.28,.28))continue
      p.cyl('heart',x,bed+.09,z,.2,.15,.18,8)
      p.ball('crown',x,bed+.27,z,.24,.26,.24)
    }
    workshop(p,'trellis',-14.27,0,-5.08,1.12,q=>{
      for(const s of sides){
        q.rod('brassLeaf',[s*1.37,-.43,0],[s*1.37,3.1,0],.093)
        q.rod('brassLeaf',[s*1.37,2.21,.04],[s*.67,3.33,.21],.054)
        q.model('nature.shrub.flowerBed.m',{x:s*.74,y:.27,z:.28,h:.91,w:1.39,d:1})
      }
      q.box('heart',0,.22,.28,3.16,.49,1.05)
      q.curve('brassLeaf',13,t=>[1.53*cos(PI*t),2.79+.86*sin(PI*t),.05],.106)
      repeat(11,i=>{
        const x=1.57*cos(i*.31),y=2.78+.93*sin(i*.31)
        q.ball('crown',x,y,.09,.34,.31,.32)
        q.ball(i%2?'orchid':'cream',x,y,.34,.18,.193,.19)
        if(i%4===0)vine(q,x,y,.31,.39+.16*sin(i),i)
      })
    })
  }
}
