import { paint, repeat, sides, slug } from './materials.js'
import { prop } from './props.js'
import { roots } from './landmarks.js'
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

// 贴平台边缘拔起的通天古杉：粗皮主干、板根、铁环抱箍、承台大枝与多层绿荫树冠。
function tree(p,index,high,compact=false) {
  const {ball,cyl,rod,lod,fine}=p
  const r=(compact?2.9:3.6)+.62*cos(index*5),top=98+7*sin(index*8)
  cyl('peel',0,20,0,r,r+1.6,40,12)
  cyl('peel',0,52,0,r*.78,r,24,12)
  cyl('peel',0,(top+64)/2,0,.64,r*.78,top-64,10)
  if(!high) roots(p,r+1.35)
  if(lod && !compact) repeat(fine?10:6,(i,a)=>{
    const x=cos(a),z=sin(a)
    rod(i%3?'peel':'tar',[x*(r+1.5),.5,z*(r+1.5)],[x*r,40,z*r],.22)
    rod('peel',[x*r,40,z*r],[x*r*.7,70,z*r*.7],.2)
  })
  const boughs=compact?(lod?6:4):(lod?10:5)
  repeat(boughs,(i,a)=>{
    const t=a+index*1.72,y=top-i*2.65,reach=4.2+i*.58
    const x=cos(t)*reach,z=sin(t)*reach
    rod('peel',[0,y-5,0],[x,y,z],.66)
    ball(i%3?'crown':'shade',x,y,z,6.1+i*.22,2.45,5.7)
    if(lod) {
      ball('dawnleaf',x*.84,y+1.75,z,4.1,1.48,4.5)
      if(!compact && fine && i>=5) repeat(4,j=>{
        const b=t+(j-1.5)*.54,len=5.1+.65*sin(j*3+i)
        const u=x+len*cos(b),v=z+len*sin(b),hy=y-.6-.38*cos(j)
        rod('peel',[x*.61,y-2,z*.61],[u,hy,v],.13)
        p.place(u,hy,v,()=>{
          ball('shade',0,0,0,2.1,.82,1.4)
          ball('crown',.52,.54,.26,1.55,.64,1)
          if(j%2) p.curve('shade',6,q=>[.26*sin(q*5),-.3-q*(2.8+.7*sin(i)),.38*cos(q*4)],.05)
        },-b)
      })
    }
  })
  if(high) {
    // 平台层下方伸出粗壮树枝承托红杉栈台，并配铁箍与垂藤。
    for(const s of sides) {
      rod('peel',[0,high-9.5,0],[s*9.5,high-1.1,8.5],1.18)
      rod('peel',[0,high-4.5,0],[s*7.5,high-10.5,-6.5],.92)
    }
    p.ring('chain',0,high-1.8,0,r+.34,.32,PI/2)
    p.ring('chain',0,high+3.6,0,r+.22,.24,PI/2)
    if(lod) {
      // 树干腰部环绕的苍翠下层树冠（恰好落在木台下沿 -11m..-3m 俯瞰视线中！）
      repeat(4,(i,a)=>{
        const bx=cos(a+index)*(r+4.4),bz=sin(a+index)*(r+4.4),by=high-5.5-i*1.6
        ball(i%2?'crown':'shade',bx,by,bz,5.2,2.3,4.8)
        ball('dawnleaf',bx*.85,by+1.3,bz*.85,3.2,1.1,3.1)
      })
      if(fine) repeat(4,i=>p.curve('shade',6,t=>[(r+.6)*cos(i*1.6)+.45*sin(t*6),high+7-t*(13+i),(r+.6)*sin(i*1.6)],.058))
    }
  }
}

// 开放木栈护栏段：红杉立柱、竹藤扶手与双股麻绳。
function ropeRail(p,x0,z0,x1,z1,y=0) {
  const len=Math.hypot(x1-x0,z1-z0)
  if(len<.5) return
  const posts=Math.max(2,Math.round(len/3.6))
  for(let i=0;i<=posts;i++) {
    const t=i/posts,px=x0+(x1-x0)*t,pz=z0+(z1-z0)*t
    p.box('heart',px,y+.54,pz,.16,1.16,.16)
    if(i===0 || i===posts) p.box('cane',px,y+1.16,pz,.22,.1,.22)
  }
  p.rod('cane',[x0,y+1.04,z0],[x1,y+1.04,z1],.056)
  p.rod('knot',[x0,y+.62,z0],[x1,y+.62,z1],.038)
  p.rod('knot',[x0,y+.32,z0],[x1,y+.32,z1],.032)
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

// 跨街雕花红杉木拱：高净空 6.4 米，悬挂风铃与暖光花灯。
function streetArch(p,x,low) {
  const {box,rod,curve,ball}=p
  for(const s of sides) {
    box('peel',x,3.2,s*5.5,.52,6.4,.52)
    box('heart',x,.35,s*5.5,.74,.7,.74)
    rod('spur',[x,4.2,s*5.5],[x,6.2,s*3.1],.18)
    rod('cane',[x,3.2,s*5.5],[x,3.2,s*4.5],.06)
    if(p.lod) {
      if(low) prop(p,'resinLamp',x,2.45,s*4.5,.68)
      else {
        ball('light',x,2.78,s*4.5,.2,.3,.2)
        p.ring('wire',x,2.78,s*4.5,.28,.026)
      }
    }
  }
  curve('heart',14,t=>[x,6.15+1.35*sin(PI*t),(t-.5)*11],.22)
  curve('cane',14,t=>[x,5.65+1.25*sin(PI*t),(t-.5)*10.4],.085)
  if(p.lod) {
    prop(p,low?'resinLamp':'windChimes',x,low?6.45:5.6,0,.95)
    for(const s of sides) ball('crown',x,6.65,s*3.6,1.15,.55,1.15)
  }
}

// 林底泥沼区：蜿蜒苔藓栈道、微光沼泽水洼、巨杉板根、蕨丛菌木与直冲树冠的高空绞索。
function forestFloor(p,mode,w,d) {
  const hw=w/2,hd=d/2,frontZ=d>=52?9:8
  // 深泥底床与环绕栈道的暗绿泥沼水洼
  p.box('bog',0,-.55,0,w+.4,1.04,d+.4)
  for(const s of sides){
    const outerZ=s*(hd+9)
    // 外围广袤泥沼水面
    p.box('pool',0,-.24,outerZ,w+24,.26,18)
    // 沿街两侧与巷缝内的微光沼泽浅水洼（街景立即可见水面反光！）
    for(const wx of [-45,-24,0,24,45]) {
      if(wx===0) continue
      p.ball('pool',wx,-.01,s*(frontZ-1.4),3.6,.04,2.1)
    }
    p.ball('pool',s*38,-.01,s*(hd-2.2),5.4,.05,3.2)
    // 沼泽苔藓丘、蕨类丛与荧光菌木
    repeat(p.lod?16:7,i=>{
      const x=w*((i+.5)/(p.lod?16:7)-.5)
      if(Math.abs(x)<5) return
      const bz=s*(hd+5+2.5*sin(i*1.9))
      p.ball('bog',x,.08,bz,4.2,1.1+.7*sin(i*2),3.5)
      p.ball('shade',x,.72+.5*sin(i*2),bz,3.2,.75,2.7)
      if(p.lod) prop(p,i%3?'fern':'sporeLog',x,1.1+.4*sin(i*2),bz-s*1.1,1.3,i)
    })
    // 沿街暗桩木护边与巨根跨水
    for(const x of [-44,-24,-5.5,5.5,24,44]) {
      p.rod('peel',[x,-1.2,s*(hd+6)],[x,.12,s*5.6],.34)
      p.ball('shade',x,.22,s*6.2,1.1,.36,.95)
    }
    if(mode==='fen'||mode==='bog') repeat(9,i=>p.ball('pool',s*(6+4.6*i),.015,s*(3.4+.22*sin(i)),2.2,.024,.56))
    // 栈道边缘低桩麻绳栏
    for(const [a,b] of [[-hw+1,-26],[-22,-5.5],[5.5,22],[26,hw-1]]) {
      if(p.lod) ropeRail(p,a,s*(hd-.4),b,s*(hd-.4),0)
    }
    // 仰视直插 46 米树冠的绞盘钢缆与悬吊货网（将林底与高空树冠城连为一体！）
    if(p.lod) {
      for(const cx of [-24,24]) {
        p.rod('chain',[cx,2.5,s*(hd+4.8)],[cx+s*4,46,s*(hd+8.5)],.09)
        prop(p,'pulley',cx+s*1.2,15,s*(hd+5.9),1.45)
        prop(p,'cargoNet',cx+s*1.2,12.8,s*(hd+5.9),1.1)
      }
    }
  }
  // 蜿蜒起伏的林底苔藓红杉栈道（主街 X 轴 + 建筑门前支栈）
  p.box('tar',0,-.16,0,w,.3,5.8)
  const planks=p.lod?46:16
  repeat(planks,i=>{
    const px=(i+.5)*w/planks-hw
    const sway=.38*sin(i*.42)
    p.box(i%5?'heart':'spur',px,-.09,sway,w/planks-.05,.2,5.15+.28*cos(i*.9))
    if(p.lod && i%6===0) p.ball('shade',px,.02,sway+(i%12?2.45:-2.45),.95,.14,.52)
  })
  // 南北岔道栈板
  p.box('tar',0,-.14,0,6.2,.28,d)
  // 建筑前短栈与路沿
  for(const s of sides) for(const cx of [-34,-14,14,34]) {
    p.box('heart',cx,-.12,s*(frontZ-1.4),16,.24,3.4)
  }
}

// 高空树冠层：彻底告别实心平板！开放式挑空红杉栈道、分体屋台、敞口绳栏、贴边通天古杉与下层绿海。
function canopy(p,h,w,d,mode) {
  const {rod,box,curve,ball,lod,fine}=p
  const hw=w/2,hd=d/2,frontZ=d>=52?9:8

  // 1. 中央悬空红杉主栈道（沿 X 通长，宽 2*frontZ+1.2，底部显露原木托梁与斜撑）
  const mainW=2*frontZ+1.2
  box('heart',0,-.22,0,w,.44,mainW)
  if(lod) {
    // 明显可读的横铺木栈板纹理与中央竹藤走道
    const n=40
    repeat(n,i=>box(i%4?'heart':'spur',(i+.5)*w/n-hw,.004,0,w/n-.05,.04,5.4))
    for(const s of sides) {
      box('peel',0,-.68,s*3.1,w+.8,.56,.58)
      box('peel',0,-.74,s*(frontZ+.25),w+.8,.64,.62)
      box('cane',0,.06,s*2.85,w,.1,.22)
    }
    for(let bx=-hw+4;bx<=hw-4;bx+=8) {
      box('peel',bx,-.92,0,.58,.62,mainW+1.2)
    }
  }

  // 2. 分体悬挑建筑木台（按 [-34,-14,+14,+34] 分块，中间在 ±24、±4.5 与东西两端留出真实悬空透景隙！）
  const pierDepth=hd-frontZ-.15
  const pierCenterZ=frontZ+.45+pierDepth*.5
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
        for(const dx of [-6,0,6]) curve('shade',5,t=>[cx+dx+.35*sin(t*5),-.5-t*5.4,s*(hd+.15+.4*cos(t*4))],.065)
      }
    }

    // 东西两端的开放式悬挑观景木台（x = ±(hw-3.2)，直面下方树冠绿海！）
    for(const ex of sides) {
      const ox=ex*(hw-2.6)
      // 观景挑台边梁与斜撑
      box('spur',ex*(hw-.25),-.42,0,.52,.58,mainW+.6)
      rod('peel',[ox,-.8,s*(frontZ+.2)],[ex*(hw+3.2),-7.5,s*(hd+1.5)],.44)
      // 敞口端护栏（留出东西主道中央 6 米开口）
      ropeRail(p,ex*(hw-.25),s*3.4,ex*(hw-.25),s*(frontZ+.5),0)
      ropeRail(p,ex*43.2,s*(frontZ+.5),ex*(hw-.25),s*(frontZ+.5),0)
      // 巷缝口（x = ±24）与十字路口边（x = ±4.5）的观景绳栏，让街上可直接俯视林海！
      ropeRail(p,ex*23.2,s*(frontZ+.4),ex*24.8,s*(frontZ+.4),0)
      ropeRail(p,ex*3.4,s*(frontZ+.4),ex*4.8,s*(frontZ+.4),0)
    }

    // 南北向悬空木桥（x=0 宽 6.2m，从主街跨向南北两翼，两侧带悬索护栏）
    const nsLen=hd-frontZ+4
    ropeBridge(p,0,0,s*(frontZ+nsLen*.5-.2),nsLen,PI/2,5.8)

    // 外围跨树悬索吊桥（悬在屋后与巨杉之间，俯瞰极具层次！）
    ropeBridge(p,0,1.2,s*(hd+11.5),w*.46,0,4.2)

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

    // 紧贴栈台边沿与缝隙正下方的层叠苍翠树冠（y = -12..-3，俯视与仰视均直入眼帘！）
    if(lod) {
      for(const fx of [-46,-32,-24,-10,0,10,24,32,46]) {
        const fy=-4.8-Math.abs(sin(fx*1.7))*5.2
        const fz=s*(hd+3.4+Math.abs(cos(fx))*6.5)
        ball(fx%4?'crown':'shade',fx,fy,fz,6.4,2.8,5.8)
        ball('dawnleaf',fx+1.6,fy+1.5,fz-s*1.2,3.8,1.3,3.6)
      }
      // 东西悬挑端正下方绿冠海
      for(const ex of sides) for(const ez of [-12,0,12]) {
        const fy=-5.2-Math.abs(sin(ez+ex))*4.6
        ball(ez===0?'dawnleaf':'crown',ex*(hw+5.5),fy,ez,6.2,2.7,5.6)
      }
      // 屋间透景缝下方（y = -6.5..-10.5）隐约托起的浓绿枝叶
      for(const gx of [-24,-4.2,4.2,24]) {
        ball('shade',gx,-7.8,s*(frontZ+6.5),4.2,2.2,4.2)
        ball('crown',gx,-5.9,s*(frontZ+7.5),3.1,1.4,3.1)
      }
    }
  }

  // 跨街红杉雕花拱（x = ±24，为街景提供强烈 HD-2D 景深边框！）
  if(lod) {
    streetArch(p,-24,false)
    streetArch(p,24,false)
  }

  // 分区主题场设
  if(mode==='conflict'){
    for(const s of sides){
      prop(p,s>0?'furnaceLamp':'rootSeal',s*6.2,0,4.2,1.45)
      prop(p,s>0?'cargoNet':'quiver',s*8.4,0,4.2,1.3)
      box(s>0?'lacquer':'crown',s*7.4,2.6,4.2,1.48,1.2,.08)
      rod('chain',[s*7.4,0,4.2],[s*7.4,3.4,4.2],.06)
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
  // 碎光斑随树冠覆盖变化，避免生成一整片自发光地面。
  if (lod && p.phase.keyIntensity>.6) {
    repeat(11,i=>{
      const x=34*sin(i*8+1),z=1.35*cos(i*7)
      repeat(5,j=>ball('cane',x+sin(j)*.78,.012,z+cos(i+j)*.47,.24+.17*cos(j),.009,.115,p.phase.spot))
    })
    p.light('sunbreak',[-4,4,1],p.phase.spot,6,8)
  }
}

// 绞盘建筑在北侧，吊笼由横向索桥牵引到区段中心。
// 只装到当前停靠层，俯视时玩家上方的廊台随楼层让视。
function winchGalleries(p,d) {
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
        rod('knot',[s*2.5,h+.92,z],[s*14.42,h+.92,z],.061)
        repeat(7,i=>box('spur',s*(2.53+i*1.98),h+.53,z,.11,1.11,.11))
        rod('chain',[s*14.41,h-.35,z],[s*2.42,h+3.07,z],.092)
      }
      if(h===y) prop(p,s<0?'gauge':'brake',s*14.14,h,-3.36)
    }
    if(h===y) box('spur',0,h-.23,0,5,.46,7.21)
  }
}

export function build(k,ctx) {
  const p=paint(k,ctx),key=slug(ctx),[h,a,b,mode]=streets[key]
  const w=ctx.width??96,d=ctx.depth??48,hw=w/2,hd=d/2
  const index=Object.keys(streets).indexOf(key)
  if(h) canopy(p,h,w,d,mode)
  else forestFloor(p,mode,w,d)
  if(mode==='yard') winchGalleries(p,d)
  if(mode==='bog'||mode==='dell'){
    for(const sign of sides){
      const z=sign*(hd+7)
      p.rod('peel',[sign*18,4.6,z+sign*5],[sign*5,.17,z],1.15)
      repeat(7,i=>{
        const x=sign*(5+i*1.8)
        p.ball('shade',x,.96+i*.44,z+i*.65*sign,1.25,.49,.97)
        if(p.fine) prop(p,'sporeLog',x,.72+i*.39,z+i*.58*sign-sign*.8,.72,i)
      })
    }
    if(p.lod) {
      streetArch(p,-24,true)
      streetArch(p,24,true)
    }
  }
  for(const s of sides){
    // 通天古杉紧贴平台外缘（z = ±(d/2+5.2) 于 x = ±24，以及四角 x = ±(w/2+4.5)）拔地而起！
    p.place(24*s,-h,-hd-5.2,()=>tree(p,index*2+s,h,false))
    p.place(24*s,-h,hd+5.2,()=>tree(p,index*2+s+4,h,false),PI)
    p.place((hw+4.5)*s,-h,-hd-2.5,()=>tree(p,index*3+s+7,h,true),s*.7)
    p.place((hw+4.5)*s,-h,hd+2.5,()=>tree(p,index*3+s+11,h,true),PI-s*.7)
    if(!p.lod) continue
    // 沿街安全路沿（避开 ±14 / ±34 建筑门槛与 ±24 木拱柱）布置主题货摊、花箱与路灯
    for (const x of [-44.5,-20.5,20.5,44.5]){
      const z=s*4.45
      prop(p,(x*s>0?a:b),x,0,z,.94,s>0?PI:0)
      if(p.fine) prop(p,h?'flowers':'fern',x+(x>0?1.75:-1.75),0,z,.96,x)
    }
    for (const lx of [-34,-5,5,34]) {
      const lz=s*(Math.abs(lx)===5?3.45:4.1)
      if(Math.abs(lx)===5) prop(p,h?'petalLamp':'resinLamp',lx,0,lz,1.28)
      else if(p.fine) prop(p,h?'petalLamp':'resinLamp',lx,0,lz,1.02)
    }
    p.light('path'+s,[s*5,h?2.1:1,s*3.45],h?0xffc479:0x61e593,p.phase.lampBoost*3.5,7,.07,1.6)
  }
}
