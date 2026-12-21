import { paint, repeat, sides, slug } from './materials.js'
import { prop, plant, vine, lamp, planter } from './props.js'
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
  const p=paint(k,ctx),key=slug(ctx),[h,a,b,mode]=streets[key]
  const w=ctx.width??96,d=ctx.depth??48,index=Object.keys(streets).indexOf(key)
  woodlands(p,h,w,d,index)
  if(h) canopy(p,w,d,mode)
  else forestFloor(p,mode,w,d)
  if(mode==='yard') winchGalleries(p)
  for(const s of sides) streetArch(p,s*24,!h)
  roadside(p,mode,index,h,a,b)
}
