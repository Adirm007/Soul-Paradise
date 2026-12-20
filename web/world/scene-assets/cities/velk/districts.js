import {studio,sides,tau} from './materials.js'
import {put,pipe,icicles,plume} from './props.js'

// 岩肩高、主景、路旁道具。中心十字留给 S4 道路和升降落脚点。
const wards={
  well_floor:[24,'bowl','kettle','lamp'],
  mainshaft:[27,'shaft','soulRack','handwheel'],
  lower_timber:[22,'terraces','logBin','sled'],
  boiler_ward:[22,'shaft','noticeBoard','spanner'],
  mine_gate:[24,'mine','mineCart','icePick'],
  middle_ring:[20,'terraces','radiator','travelClock'],
  ring_market:[20,'bazaar','jerky','cloak'],
  workshop_ledges:[19,'mine','coreTray','silverLens'],
  iron_galleries:[16,'trestle','pressure','lamp'],
  upper_terraces:[18,'terraces','pelts','snowshoes'],
  parish_ice:[20,'shrine','sunSeal','votive'],
  committee_ledge:[19,'shrine','noticeBoard','calorimeter'],
  cable_station:[22,'steel','cableReel','bell'],
  rope_platform:[24,'rope','postBag','brake'],
  well_rim:[26,'rim','ridgeSign','tripod']
}

function shoulder(k,x,z,h,i,icy){
  const w=5.2+Math.cos(i*41.87)*.85
  k.cylinder('underIce',x,h*.5-6,z,w*.74,w*1.04,h+12,6)
  k.cylinder('rime',x,h-.15,z,w*.72,w*.88,1.05,6)
  k.cylinder('bank',x,h+.45,z,w*.56,w*.74,.55,6)
  if(icy || i%2===0){
    k.cylinder('floe',x,h*1.12,z,.25,w*.72,h*.34,5)
    k.cylinder('bank',x,h*1.24,z,.18,w*.38,h*.16,5)
  }
  if(k.lod) {
    k.cylinder('underIce',x+1.1,h*.34-6,z+2.25,2.1,2.55,h*.68+12,5)
    k.cylinder('floe',x-1.2,h*.56,z+2.5,.35,1.25,h*.28,5)
    icicles(k,x,h-.45,z+2.85,5.2,k.lod===2?6:4)
  }
}

function embedded(k,x,y,z,w,yaw=0) {
  k.at(x,y,z,()=>{
    k.box('underIce',0,-.36,0,w+.9,.72,3.4)
    k.box('oxblood',0,1.58,0,w,3.16,3)
    for(const s of sides) {
      k.box('blueRoof',s*w*.25,3.8,0,w*.64,.44,3.7,0,0,-s*.44)
      k.box('lampwick',s*w*.26,1.72,1.56,1.04,1.28,.16)
      k.box('barkSeal',s*w*.26,1.72,1.66,.09,1.34,.1)
      k.rod('hoist',[s*w*.36,-2.9,-1],[s*w*.36,0,1.45],.13)
    }
    k.box('bank',0,4.28,0,.44,.22,3.7)
    pipe(k,[-w/2,.48,1.78],[w/2,.48,1.78],.13)
  },yaw)
}

// 维尔克保温炭炉与烘手站（纯静态发光件，不增额外动态批）
function brazierStation(k,x,z,yaw=0) {
  k.at(x,0,z,()=>{
    k.cylinder('underIce',0,.42,0,.52,.66,.84,8)
    k.cylinder('hoist',0,.92,0,.62,.48,.28,8)
    k.cylinder('lampwick',0,1.12,0,.46,.38,.26,8)
    k.ring('feed',0,.88,0,.58,.055,tau/4)
    for(const s of sides) {
      k.rod('hoist',[s*.48,.92,0],[s*.58,2.24,0],.045)
      k.box('barkSeal',s*.98,.32,0,.68,.12,.42)
      k.box('hoist',s*.98,.15,0,.1,.32,.36)
    }
    k.cylinder('feed',0,2.34,0,.16,.84,.42,8)
    k.cylinder('bank',0,2.52,0,.12,.68,.12,8)
    if(k.lod===2) pipe(k,[-1.2,.2,.24],[1.2,.2,.24],.055)
  },yaw)
}

// 维尔克毛皮与热食早市木棚（复用城内既有材质，零新增绘制批次）
function furStall(k,x,z,yaw,good) {
  k.at(x,0,z,()=>{
    const sw=3.1,sd=1.65
    k.box('barkSeal',0,.48,0,sw,.96,sd*.68)
    k.box('oxblood',0,.48,sd*.35,sw-.18,.78,.08)
    for(const sx of sides) for(const sz of sides) k.box('barkSeal',sx*(sw*.5-.12),1.32,sz*(sd*.5-.12),.13,2.64,.13)
    k.box('felt',0,2.62,0,sw+.36,.16,sd+.52,.22)
    k.box('blueRoof',0,2.75,-.06,sw+.4,.14,sd+.44,.22)
    icicles(k,0,2.42,sd*.5+.2,sw,5)
    put(k,good,0,.97,0,.78)
    if(k.lod) put(k,'lamp',sw*.45,1.86,sd*.48,.62)
  },yaw)
}

// 跨街高架保温铜暖管拱门（净高 7.2 米，立柱退至巷口 z=±5.8，绝不遮挡门位）
function steamArch(k,x,spanZ,heavy) {
  for(const s of sides) {
    k.box('hoist',x,3.7,s*spanZ,.42,7.4,.42)
    k.box('underIce',x,.55,s*spanZ,.78,1.1,.78)
    pipe(k,[x,.2,s*(spanZ+.32)],[x,7.25,s*(spanZ+.32)],heavy?.32:.24)
    if(k.lod) {
      k.rod('hoist',[x,5.4,s*spanZ],[x,7.1,s*(spanZ-1.8)],.09)
      put(k,'lamp',x,5.85,s*(spanZ-.95),.78)
    }
  }
  k.box('hoist',x,7.22,0,.38,.36,spanZ*2+.6)
  pipe(k,[x,7.55,-spanZ-.3],[x,7.55,spanZ+.3],heavy?.36:.26,'feed')
  pipe(k,[x+.45,6.88,-spanZ-.3],[x+.45,6.88,spanZ+.3],heavy?.22:.16,'returnPipe')
  if(k.lod) {
    k.at(x,6.68,0,t=>icicles(t,0,0,0,spanZ*1.5,6),tau/4)
    put(k,'pressure',x,7.55,0,1.05)
  }
}

// 井沿/索桥/铁廊桥层南缘绝壁栏杆、下坠悬索与深井发光暖管环
function chasmOverlook(k,w,d,hasCables) {
  const edgeZ=d-.95
  for(const s of sides) {
    const start=6,end=w-2,len=end-start,mid=s*(start+len/2)
    // 临渊石座、积雪栏帽与铆铁栏杆
    k.box('underIce',mid,.24,edgeZ,len,.48,.68)
    k.box('bank',mid,.51,edgeZ,len,.1,.52)
    k.box('hoist',mid,1.12,edgeZ,len,.1,.14)
    k.box('feed',mid,.82,edgeZ,len,.08,.08)
    for(let x=start;x<=end;x+=4.5) {
      const px=s*x
      k.box('underIce',px,.62,edgeZ,.46,1.24,.56)
      k.box('bank',px,1.29,edgeZ,.52,.12,.58)
      if(k.lod && x%9<4.5) put(k,'lamp',px,1.35,edgeZ,.72)
    }
    icicles(k,mid,-.15,edgeZ+.42,len*.85,k.lod===2?14:8)
    // 悬臂钢绞索臂与斜坠进深井谷底的双道钢缆
    if(hasCables) for(const cx of [12,30]) {
      const px=s*cx
      k.box('hoist',px,1.8,edgeZ+.25,.34,3.6,.34)
      k.rod('hoist',[px,3.2,edgeZ+.25],[px,4.4,edgeZ+2.6],.16)
      k.rod('hoist',[px,1.1,edgeZ+.25],[px,4.2,edgeZ+2.4],.1)
      k.rod('hoist',[px,4.3,edgeZ+2.5],[px,-22,edgeZ+22],.13)
      k.rod('rime',[px,4.42,edgeZ+2.5],[px,-21.8,edgeZ+22],.065)
      if(k.lod) put(k,'cableReel',px,.48,edgeZ-.45,.88,tau/4)
    }
  }
  // 俯瞰可见的深井下层铜管环、崖壁红屋剪影与井底白炉辉光
  const wellZ=d+20
  for(const [r,y,mat] of [[15,-12,'feed'],[22,-17,'returnPipe'],[30,-22,'feed']]) {
    k.ring(mat,0,y,wellZ,r,.62,tau/4)
  }
  k.cylinder('lampwick',0,-25.5,wellZ,8.5,10,1.2,12)
  k.cylinder('enamel',0,-24,wellZ,4.6,5.2,3.4,12)
  if(k.lod) for(const s of sides) {
    embedded(k,s*20,-13,d+10,6.2,tau/2)
    embedded(k,s*34,-18,d+14,6.4,tau/2)
  }
}

export function build(raw,ctx) {
  const k=studio(raw,ctx)
  const [height,shape,left,right]=wards[ctx.id.split('.').at(-1)]
  const w=(ctx.district?.width??ctx.width??96)/2,d=(ctx.district?.depth??ctx.depth??48)/2
  const rim=shape==='rim',street=shape==='trestle',span=shape==='rope',steel=shape==='steel'
  const overlook=rim||span||street||steel

  // 1. 拉近的弧形天坑冰岩井壁（北弧 z=-d-4.5..-d-9 + 东西两侧向内包抄的崖翼 x=±(w+5.5)）
  // 街景与俯瞰一眼可见“置身雪峰巨型石碗天坑内部”与半空崖壁红屋群。
  if(!span && !street) {
    const northArc=x=>-d-4.5-(1-(x/w)**2)*4.5
    const step=6.5,count=Math.ceil((w-4)/step)
    for(const s of sides) {
      let prevPt=null
      for(let i=0;i<count;i++) {
        const x=s*(7+i*step),z=northArc(x)
        const h=height*(.92+.16*Math.sin(17*i+s*2.5))+(x/w)**2*7+6
        shoulder(k,x,z,h,i,rim||steel)
        // 两层半空嵌入崖壁的红漆木屋，高出主街屋顶，街景抬头立即可见
        if(k.lod && i%2===0) embedded(k,x,12.2+(i%3)*1.4,z+3.6,6.4)
        if(k.lod && (shape==='bowl'||shape==='terraces'||shape==='bazaar') && i%2===1) {
          embedded(k,x,18.8+(i%2)*1.6,z+3.1,6)
        }
        // 攀附冰壁的粗大垂直双铜暖管与巨型手轮阀
        if(i%2===0 && !rim) {
          pipe(k,[x,-3,z+4.4],[x,h*.82,z+4.4],.42,'feed')
          pipe(k,[x+1.05,-3,z+4.4],[x+1.05,h*.82,z+4.4],.26,'returnPipe')
          if(k.lod) put(k,'handwheel',x,11.4,z+4.92,1.55)
        }
        // 沿弧形井壁环绕的双道高空供暖铜环管
        const cur=[x,11.2,z+4.2]
        if(prevPt && !rim) {
          pipe(k,prevPt,cur,.46,'feed')
          pipe(k,[prevPt[0],16.8,prevPt[2]-.3],[cur[0],16.8,cur[2]-.3],.34,'returnPipe')
        }
        prevPt=cur
      }
      // 东西两翼弧形井壁包抄（避开 |z|<6.5 东西跨区干道口），强化封闭天坑环视感
      for(const fz of [-d-2,-13.5,13.5,d-2]) {
        const fx=s*(w+5.4+(fz/d)**2*1.8)
        const fh=height*(.88+.12*Math.cos(fz))+4
        shoulder(k,fx,fz,fh,Math.round(Math.abs(fz)),rim||steel)
        if(k.lod && fz<0) embedded(k,fx-s*3.4,12.6,fz,6.2,-s*tau/4)
        if(!rim && Math.abs(fz)>10) pipe(k,[fx-s*4,-3,fz],[fx-s*4,fh*.78,fz],.38,'feed')
      }
    }
  } else {
    // 铁廊桥层 / 索桥平台保留东西崖肩锚座，突出悬跨天坑高空的震撼落差
    for(const s of sides) {
      for(const fz of [-d-5,-15]) {
        const fx=s*(w+6)
        shoulder(k,fx,fz,height+8,Math.round(Math.abs(fz)),true)
        if(k.lod) embedded(k,fx-s*3.5,11.8,fz,6,-s*tau/4)
      }
    }
  }

  // 2. 紧贴街区边缘的岩石收口与地下供暖总管（清除旧版多余的 s*(d+5.7) 大片空外沿）
  for(const s of sides) {
    k.box('underIce',0,-1.25,s*(d+.55),w*2,2.5,2.2)
    k.box('rime',0,.03,s*(d+.45),w*2,.08,1.1)
    for(let i=-3;i<=3;i++) if(i!==0) {
      const rx=i*(w-5)/3
      k.rod('hoist',[rx,-8.5,s*(d-4)],[rx,-1,s*(d+.8)],.42)
    }
    const edge=w-1.8
    pipe(k,[s*edge,-2.8,-d],[s*edge,-2.8,d],.44,'feed')
    pipe(k,[s*edge,-3.9,-d],[s*edge,-3.9,d],.26,'returnPipe')
    if(!rim && !span) {
      pipe(k,[s*6,-1.1,-d-1.1],[s*w,-1.1,-d-1.1],.54,'feed')
      pipe(k,[s*6,-2.4,-d-1.1],[s*w,-2.4,-d-1.1],.36,'returnPipe')
    }
  }

  // 3. 街面高密度商业级细部：中央地热铁格栅暖沟、斜向铜管分流槽、雪缘木栈人行道、炭炉与毛皮早市
  // 中央供暖铁格栅主脊（y<=0.03 平齐地面，完全不阻挡行走）
  k.box('underIce',0,-.045,0,w*2-2,.08,3.2)
  for(const s of sides) {
    k.box('hoist',0,.018,s*1.64,w*2-2,.036,.22)
    pipe(k,[-w+1,-.02,s*.55],[w-1,-.02,s*.55],.14,s>0?'feed':'returnPipe')
    // 两侧雪缘杉木栈道（z=±4.9）与街缘积雪棱（避开门口 ±14 / ±34 与中心十字）
    k.box('barkSeal',0,.015,s*5.05,w*2-4,.03,1.72)
    for(const sx of [-44,-24,-5.5,5.5,24,44]) {
      k.box('bank',sx,.1,s*4.18,3.2,.18,.48)
    }
  }
  const grateStep=k.lod===2?2.2:4.4
  for(let gx=-w+2;gx<=w-2;gx+=grateStep) {
    k.box('hoist',gx,.024,0,.18,.026,3.25)
  }
  for(let bx=-40;bx<=40;bx+=16) {
    k.box('feed',bx,.028,0,1.1,.024,1.2)
  }
  // 斜向分支热管格栅槽（从中央暖沟斜引至巷口与街屋铜管立管）
  for(const bx of [-42,-24,-6,6,24,42]) for(const s of sides) {
    k.box('hoist',bx,.02,s*3.35,.72,.028,3.2,0,s*(bx>0?-.28:.28))
    k.box('feed',bx,.026,s*3.35,.22,.022,3.1,0,s*(bx>0?-.28:.28))
  }

  // 街旁灯柱、保温炭炉与跨街铜暖管拱门（全部锚定在巷口 x=±24、十字角 x=±5.2 与两端广场 x=±43.5/±46.2，零挡门零叠件）
  for(const s of sides) {
    for(const lx of [-43.5,s*5.2,-s*24,43.5]) {
      if(shape==='bazaar' && lx===-s*24) continue
      k.box('underIce',lx,.18,s*4.85,.62,.36,.62)
      if(k.lod) put(k,'lamp',lx,.36,s*4.85,.88)
    }
    if(k.lod) {
      brazierStation(k,s*24,s*4.95,s>0?tau/2:0)
      brazierStation(k,-s*5.2,s*5.1,s>0?tau/2:0)
      put(k,s<0?left:right,s*(w-1.8),0,s*8.8,1.22)
    }
  }
  steamArch(k,-24,6.25,shape==='shaft'||shape==='bazaar')
  steamArch(k,24,6.25,shape==='shaft'||shape==='bazaar')
  if(shape==='shaft'||shape==='bazaar'||shape==='bowl') {
    steamArch(k,-43.5,6.25,false)
    steamArch(k,43.5,6.25,false)
  }

  // 4. 分区特色主景（贴近视线焦点且避开全部门斗）
  if(overlook) chasmOverlook(k,w,d,span||steel||street)

  for(const s of sides) {
    const x=s*(w-3.4),z=-d-3.8
    if(shape==='bowl') {
      // 井底广场中央嵌铜日轮地环与两端毛皮/热茶摊
      if(s>0) {
        k.ring('feed',0,.03,0,4.8,.12,tau/4)
        k.ring('brass',0,.032,0,3.2,.08,tau/4)
      }
      if(k.lod) furStall(k,s*46.2,s*5.8,s>0?tau/2:0,s<0?'kettle':'pelts')
    }
    if(shape==='shaft') {
      // 主井与锅炉区：巨型三联高压主干铜管簇与气压表排，耸立在街尾与北崖之前
      for(const r of [1.2,2.8,4.4]) {
        const a=x-s*r*1.65
        pipe(k,[a,0,z],[a,height*.88,z],.72,'feed')
        pipe(k,[a,height*.88,z],[a,height*.88,z-4.5],.72,'feed')
        put(k,'pressure',a,3.8,z+.78,1.45)
      }
      plume(k,ctx,'bleed'+s,x,6.2,z,1.18)
      pipe(k,[x,0,z],[x,6.2,z],.3,'returnPipe')
    }
    if(shape==='mine') {
      // 矿井口与工坊岩台：嵌入式窄轨矿车线与矿筐道具
      for(const m of sides) k.box('hoist',0,.028,s*2.8+m*.52,w*1.9,.056,.095)
      for(let rx=-w+2;rx<w-2;rx+=1.35) k.box('barkSeal',rx,.016,s*2.8,.22,.032,1.5)
      if(k.lod) put(k,'oreBasket',s*46.2,0,s*5.5,1.35)
    }
    if(shape==='bazaar' || shape==='terraces') {
      // 中环集市与各环台地：成排毛皮肉干早市棚
      furStall(k,s*46.2,5.8,tau/2,s<0?'jerky':'pelts')
      furStall(k,s*46.2,-5.8,0,s<0?'cloak':'snowshoes')
      if(shape==='bazaar' && k.lod) {
        furStall(k,-s*24,s*5.05,s>0?tau/2:0,s<0?'jerky':'kettle')
      }
    }
    if(shape==='shrine') {
      // 白火教区与委员会岩台：白瓷冰雕柱廊与日轮圣徽
      for(let i=0;i<5;i++) {
        const px=s*(8+i*8.2)
        k.box('enamel',px,4.2,z,1.05,8.4,1.05)
        k.box('bank',px,8.52,z,1.22,.24,1.22)
        put(k,'sunSeal',px,7.1,z+.64,1.25)
      }
      if(k.lod) put(k,'votive',s*45.2,0,s*5.4,1.2)
    }
    if(street||span) {
      // 跨井铁廊桁架底腹与保温主铜管
      for(let i=0;i<16;i++) {
        const a=-w+w*i/8,b=a+w/8
        k.rod('hoist',[a,-7.2,s*3.9],[b,-.3,s*3.9],.28)
        k.rod('hoist',[a,-.3,s*3.9],[b,-7.2,s*3.9],.28)
      }
      k.box('hoist',0,-7.2,s*3.9,w*2,.64,.68)
      pipe(k,[-w,-2,s*4.5],[w,-2,s*4.5],.45,'feed')
    }
    if(steel||span) {
      // 北侧高架缆索钢塔与挂霜抛物线主索（拉近至 -d-4.5，街景与俯瞰锐利清晰）
      const head=-d-4.5,end=head-24
      for(const dx of sides) {
        const px=x+dx*1.55
        k.box('hoist',px,5.5,head,.4,15,.46)
        k.rod('hoist',[px,-1,head+5.5],[px,8.5,head],.21)
        for(let j=0;j<10;j++) {
          const point=i=>[px,12.5+2*i/10-2.6*(1-(i/5-1)**2),head-24*i/10]
          k.rod('hoist',point(j),point(j+1),.15)
          const snow=i=>{const [xx,y,zz]=point(i);return [xx,y+.115,zz]}
          k.rod('rime',snow(j),snow(j+1),.078)
        }
      }
      k.box('feed',x,12.5,head,4,.54,.76)
      shoulder(k,x,end,18,1,true)
      if(span) {
        k.box('underIce',x,-.54,head,6,1,5)
        k.box('barkSeal',x,.04,head,5.7,.13,4.51)
        put(k,'cableReel',x,.11,head,1.5)
      }
    }
    if(rim) {
      // 井沿城界：被暴雪截断的最后一级石阶与雪脊路标
      for(let n=0;n<6;n++) {
        k.box('underIce',s*3.88,.14*n,-d+2.76-.48*n,2.56,.29,.49)
        k.box('rime',s*3.88,.14*n+.155,-d+2.76-.48*n,2.56,.035,.49)
      }
      for(let i=0;i<4;i++) {
        put(k,'ridgeSign',s*(6.5+i*.7),0,-d-2*i,1.25)
        k.box('underIce',s*(6.5+i*.7),-.41,-d-2*i,3,.82,2.12)
        k.box('bank',s*(6.5+i*.7),-.05,-d-2*i,3.12,.13,2.12)
      }
    }
  }
}
