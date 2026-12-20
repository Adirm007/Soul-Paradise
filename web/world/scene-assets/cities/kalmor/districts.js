import {studio,sides,tau,motion} from './materials.js'
import {fumes,fire,flume,put,gear} from './props.js'

// 街道横断面分为台地、厂沟、采场三类，轨距和排液沟按街分配。
const streets={
  basalt_upper:['colonnade','beacon','writ',0],
  axis_precinct:['axle','flywheel','beacon',0],
  seven_works:['smelter','ingots','forgeMask',1],
  glass_quarter:['lehr','ampoules','blowPipe',1],
  blacksmoke:['smoke','brewer','curtain',0],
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

function rail(k,w,z){
  for(const s of sides)k.box('cast',0,.032,z+s*.81,w*2,.064,.115)
  const step=k.lod===2?1.4:2.4
  for(let x=-w+.7;x<w;x+=step){
    k.box('resin',x,.015,z,.26,.03,2.3)
    if(k.lod===2)for(const s of sides)k.box('axle',x,.064,z+s*.92,.2,.068,.075)
  }
}

// 发光格栅炉渣/熔岩暗沟（街道两侧 z=±5.25 与外缘挡墙沿线，门前自动铺实心青铜过桥板）
function slagDrain(k,w,z,wide,bridgeDoors){
  const half=wide*.5
  k.box('hotCrust',0,.005,z,w*2-3,.02,wide)
  k.box('magma',0,.013,z,w*2-3.4,.018,wide*.52)
  for(const s of sides) k.box('cast',0,.024,z+s*(half+.11),w*2-2.6,.048,.22)
  const step=k.lod===2?2.1:4.2
  for(let x=-w+2;x<=w-2;x+=step) {
    k.box('cast',x,.026,z,.16,.024,wide+.14)
  }
  // 中心十字路口与每处门斗入口铺厚青铜防滑过桥板，避免行人踩空或挡路
  k.box('axle',0,.03,z,7.2,.034,wide+.46)
  if(bridgeDoors) for(const dx of [-34,-14,14,34]) {
    k.box('axle',dx,.03,z,3.6,.032,wide+.42)
  }
}

// 高耸红砖铁箍冶炼烟囱（纯静态红光烟口，零额外动态批）
function smokestack(k,x,z,h,r=1.35){
  k.cylinder('lavaRock',x,1.6,z,r*1.12,r*1.32,3.2,8)
  k.cylinder('kiln',x,h*.5+1.4,z,r*.64,r*1.08,h-2.8,10)
  k.cylinder('flue',x,h-.1,z,r*.78,r*.68,1.15,10)
  k.cylinder('hotCrust',x,h+.52,z,r*.62,r*.62,.14,10)
  k.cylinder('magma',x,h+.6,z,r*.44,r*.44,.12,8)
  for(let i=1;i<=4;i++){
    const y=3.2+(h-4)*i/4,rr=r*(1.08-.44*i/4)
    k.ring('cast',x,y,z,rr+.06,.11,tau/4)
  }
}

// 跨街高架铸铁蒸汽管龙门架与黄铜齿轮拱（净高 6.5 米，立柱退至巷口 z=±6.25）
function steamGantry(k,x,spanZ,grand){
  for(const s of sides){
    k.box('cast',x,3.35,s*spanZ,.5,6.7,.54)
    k.box('lavaRock',x,.55,s*spanZ,.92,1.1,.92)
    flume(k,[x,.2,s*(spanZ+.38)],[x,6.85,s*(spanZ+.38)],.24)
    if(k.lod){
      k.rod('axle',[x,4.7,s*spanZ],[x,6.45,s*(spanZ-2.1)],.1)
      k.rod('cast',[x,6.5,s*3.9],[x,5.75,s*3.9],.045)
      put(k,'hazardLamp',x,5.12,s*3.9,.8)
    }
  }
  k.box('cast',x,6.52,0,.46,.42,spanZ*2+.8)
  k.box('axle',x,6.78,0,.56,.14,spanZ*2+.9)
  flume(k,[x,7.12,-spanZ-.35],[x,7.12,spanZ+.35],grand?.34:.26)
  k.rod('patina',[x+.5,7.48,-spanZ-.35],[x+.5,7.48,spanZ+.35],.19)
  gear(k,x,6.62,0,grand?1.38:1.02,16,0,'cog')
  if(k.lod===2) {
    for(const s of sides) k.box('magma',x,6.52,s*2.6,.12,.16,1.1)
  }
}

// 街边重型锻炉火盆（纯静态熔岩辉光，零新增动态批）
function forgeBrazier(k,x,z){
  k.cylinder('lavaRock',x,.45,z,.52,.68,.9,6)
  k.cylinder('cast',x,1.02,z,.64,.5,.36,8)
  k.ring('cog',x,1.18,z,.64,.055,tau/4)
  k.ball('hotCrust',x,1.16,z,.52,.22,.52)
  k.cylinder('magma',x,1.38,z,.05,.34,.44,6)
  k.cylinder('amber',x,1.42,z,.04,.2,.54,6)
  if(k.lod) {
    for(const s of sides) k.rod('cast',[x+s*.54,1.02,z],[x+s*.42,1.65,z],.038)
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
      k.ball('magma',-sw*.44,.76,sd*.42,.22,.14,.22)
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
      fire(k,ctx,'moat'+s,x,-.22,-d-3.2,1.26)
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
  motion(k,ctx,'hammer'+x,[x,2.37,z+1.32],g=>{
    g.box('cast',0,.55,0,2.36,1.1,1.44)
    g.cylinder('cog',0,3,0,.43,.43,4.39)
  },t=>({y:1.88*Math.abs(Math.sin(t*2.18))}))
}

export function build(raw,ctx){
  const k=studio(raw,ctx)
  const [kind,left,right,lines]=streets[ctx.id.split('.').at(-1)]
  const w=(ctx.district?.width??ctx.width??96)/2,d=(ctx.district?.depth??ctx.depth??48)/2
  const edge=-d-5.2

  // 1. 街面工业铺装、嵌入式铸铁矿轨与双重发光炉渣/熔岩暗沟
  if(lines) rail(k,w,lines===1?0:-2.15)
  if(lines===2) rail(k,w,2.15)
  if(!lines) {
    // 非矿轨区也设铸铁与青铜导带及中央玄武岩井盖，消除空旷棕色平板感
    for(const s of sides) k.box('cast',0,.016,s*2.35,w*2-3,.032,.26)
    for(let mx=-36;mx<=36;mx+=12) {
      k.cylinder('cast',mx,.02,0,.78,.82,.04,8)
      k.ring('cog',mx,.038,0,.56,.04,tau/4)
    }
  }
  // 沿街两侧肩部发光炉渣沟（z=±5.25，街景与俯瞰立即可见橙红熔脉）+ 外缘挡墙内侧大熔渣槽（z=±(d-2.3)）
  for(const s of sides) {
    slagDrain(k,w,s*5.25,.66,true)
    slagDrain(k,w,s*(d-2.3),1.48,false)
    // 清除旧版多余的 s*(d+7) 空板，改为紧贴边沿的玄武岩挡墙 + 外侧炽热熔岩护城沟（z=±(d+2.5)）
    k.box('lavaRock',0,-1.35,s*(d+.35),w*2,2.7,2.1)
    k.box('cast',0,.08,s*(d+.35),w*2,.16,.52)
    k.box('hotCrust',0,-1.1,s*(d+2.7),w*2+8,1.1,3.6)
    k.box('magma',0,-.52,s*(d+2.7),w*2+6,.22,1.95)
    for(let i=-5;i<=5;i++) {
      if(i===0) continue
      const rx=i*(w/5.4)
      k.rod('cast',[rx,-7.5,s*(d-3)],[rx,-1,s*(d+.7)],.38)
      if(k.lod) k.cylinder('slag',rx,-.15,s*(d+2.7+(i%2)*.5),.38,.78,.95,6)
    }
    // 中央跨区大道跨越外侧熔岩护城沟的铆铁桥板
    k.box('cast',0,-.08,s*(d+2.7),7.4,.34,4.2)
    k.box('axle',0,.11,s*(d+2.7),7.6,.08,.4)
    flume(k,[s*6,-1.45,-d-.4],[s*w,-1.45,-d-.4],.52)
  }

  if(kind==='teeth'||kind==='lava') gorge(k,ctx,w,d+(kind==='teeth'?6:0),kind==='teeth')

  // 2. 跨街高架铸铁蒸汽管龙门架与黄铜齿轮拱（y=6.5m）
  const industrial=kind==='market'||kind==='smelter'||kind==='smoke'||kind==='hammer'||kind==='bridge'||kind==='axle'||kind==='lehr'
  steamGantry(k,-24,6.25,industrial)
  steamGantry(k,24,6.25,industrial)
  if(industrial) {
    steamGantry(k,-43.5,6.25,false)
    steamGantry(k,43.5,6.25,false)
  }

  // 3. 街边锻炉火盆、防爆提灯柱与两端道具（严格错开 ±14 / ±34 门位与 ±6.25 龙门柱）
  for(const s of sides) {
    for(const lx of [-43.5,s*5.2,-s*24,43.5]) {
      if(kind==='market' && lx===-s*24) continue
      k.box('lavaRock',lx,.2,s*4.72,.68,.4,.68)
      k.box('axle',lx,.44,s*4.72,.76,.08,.76)
      if(k.lod) put(k,'hazardLamp',lx,.48,s*4.72,.88)
    }
    if(k.lod) {
      forgeBrazier(k,s*24,s*4.72)
      forgeBrazier(k,-s*5.2,s*4.72)
      if(kind!=='lava') put(k,s>0?right:left,s*(w-1.8),0,s*8.8,1.18)
    }
  }

  // 4. 拉近的火山玄武岩天际线、高耸铆铁红砖烟囱群与东西两翼厂炉剪影
  for(const s of sides) {
    for(let i=0;i<6;i++) {
      const a=s*(8+(w-10)*i/5.5)
      const rockH=(kind==='teeth'?16:kind==='smoke'?20:14)+4.5*Math.sin(i*1.7+s)
      k.cylinder(i%2?'lavaRock':'flue',a,rockH*.42-4,edge-3.4,2.8,4.1,rockH+8,6)
      if(k.lod && i%2===1) k.box('magma',a,rockH*.36,edge-1.2,.45,rockH*.48,.22)
      // 每隔一座岩柱立起高耸红砖烟囱，俯瞰与街景均高出屋脊形成重工业天际线
      if(i%2===0) {
        const sh=(kind==='smoke'||kind==='smelter'||kind==='market'?24:19)+(i%3)*2.6
        smokestack(k,a,edge-1.6,sh,1.35+(i%2)*.2)
        if(i>0 && k.lod) flume(k,[a,11.5,edge-1.6],[a-s*13,13.5,edge-1.6],.34)
      }
    }
    // 东西两翼玄武岩崖与厂房烟囱（避开 |z|<7 东西干道口，熔岩门东侧让出城门主跨）
    for(const fz of [-d-1,-14,14,d-1]) {
      if(kind==='lava' && s>0 && Math.abs(fz)<18) continue
      const fx=s*(w+5.4)
      k.cylinder('lavaRock',fx,7-4,fz,3.2,4.4,20,6)
      if(fz<0 && Math.abs(fz)>10) smokestack(k,fx,fz,21,1.25)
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

  // 5. 分区特色主景（贴近街面与两端广场，零挡门）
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
      fumes(k,ctx,'bridge'+s,x,2.19,z,1.56,true)
    }
    if(kind==='colonnade'||kind==='axle') {
      for(let i=0;i<6;i++) {
        const a=s*(8+i*6.5)
        k.cylinder('lavaRock',a,4.2,edge+1,.75,1.15,8.4,8)
        k.box('axle',a,8.55,edge+1,2.45,.48,2.5)
        if(kind==='axle') gear(k,a,6.4,edge+1.95,1.6,16)
        else put(k,'beacon',a,8.8,edge+1)
      }
      k.box('lavaRock',s*24,9.05,edge+1,36,.64,2.1)
    }
    if(kind==='smelter'||kind==='lehr') {
      for(let i=0;i<5;i++) {
        const a=s*(10+i*7.5)
        if(kind==='lehr') {
          put(k,'annealer',a,0,edge+1.4,2.4)
          put(k,'ampoules',a,3.15,edge+1.4,1.1)
        } else {
          k.cylinder('kiln',a,5,edge+1,1.05,1.55,10+i,10)
          k.ring('cast',a,9.8+i*.5,edge+1,1.08,.16,tau/4)
        }
      }
      if(kind==='lehr') fire(k,ctx,'blast'+s,s*10,1.01,edge+2.6,.89)
      else fumes(k,ctx,'exhaust'+s,s*38,12.5,edge+1,1.04)
      if(k.lod) foundryStall(k,s*46.2,s*5.8,s>0?tau/2:0,kind==='lehr'?'ampoules':'ingots',kind==='smelter')
    }
    if(kind==='smoke'||kind==='drain') {
      for(const y of [4.2,6.4,8.6]) flume(k,[s*5,y,edge+1.2],[s*(w-3),y,edge+1.2],.48)
      for(const a of [9,19,29,39]) {
        k.box('cast',s*a,4.5,edge+1.2,1,9.2,1.85)
        if(k.lod) put(k,kind==='drain'?'falseFloor':'curtain',s*a,.08,edge+2.3,1.35)
      }
      fumes(k,ctx,'street'+s,s*8,6.5,edge+1.2,1.74,kind==='drain')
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
        foundryStall(k,-s*24,s*5.0,s>0?tau/2:0,s<0?'forgeMask':'soupVat',s<0)
        put(k,s<0?'freightCart':'anvil',s*46.2,0,s*13.8,1.25)
        forgeBrazier(k,s*46.2,-s*13.2)
      }
      if(kind==='cases' && k.lod) k.box('opal',s*46.2,1.5,5.15,2.7,1.2,.08)
    }
    if(kind==='spring') {
      k.cylinder('lavaRock',s*45.8,.25,-12.5,2.6,2.85,.5,14)
      k.cylinder('water',s*45.8,.52,-12.5,2.24,2.34,.12,14)
      fumes(k,ctx,'spring'+s,s*45.8,.56,-12.5,1.26,true)
    }
    if(kind==='butts') {
      for(let i=0;i<5;i++) put(k,'target',s*(10+7*i),0,edge+1.6,1.32)
    }
    if(kind==='slag') {
      for(let i=0;i<8;i++) {
        const a=s*(9+i*4.6)
        k.cylinder('hotCrust',a,.35,edge+1.2,.25,2.6,1.5+i%3,7)
        k.ball('slag',a+.6,1.1,edge+1.2,1.55,.92,1.2)
      }
      if(k.lod) foundryStall(k,s*46.2,5.8,tau/2,s<0?'soupVat':'ingots',true)
    }
  }
}
