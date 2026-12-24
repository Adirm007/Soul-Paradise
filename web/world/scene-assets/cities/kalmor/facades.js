import {lotFrame} from '../../terrain-skin.js'
import {detail,emitLight,studio,sides,tau} from './materials.js'
import {put,gear,flume,heat,chain,steam} from './props.js'

// 门洞两侧并非镜像商标。左橱窗陈列成品，右侧展示其生产或服务设施。
const elevations={
  seal_mint:[14,2,'kiln','saw','sealPress','ampoules'],
  seven_hall:[18,3,'lavaRock','seven','stampingSet','writ'],
  guild_academy:[17,3,'kiln','observatory','escapement','blueprint'],
  prosthetic_atelier:[13,2,'patina','bow','hingeHand','kneeJoint'],
  gun_foundry:[16,2,'flue','bow','gunRack','shotTray'],
  lamp_works:[14,1,'kiln','saw','beacon','hazardLamp'],
  slagpit_arena:[18,2,'lavaRock','arena','gloves','gong'],
  smoke_tavern:[12,3,'resin','arcade','mugs','brewer'],
  darkroom_lets:[10,2,'flue','screen','shutter','blackLens'],
  ash_blackmarket:[11,1,'cast','screen','cargoSeal','mainspring'],
  bigpot_canteen:[14,1,'kiln','arcade','soupVat','mugs'],
  doll_underground:[10,2,'clinker','drain','falseFloor','railSignal'],
  doll_lab:[15,3,'cast','saw','resistors','bellJar'],
  lava_baths:[16,2,'patina','dome','bathPump','bathSalts'],
  notary_ember:[12,2,'lavaRock','arcade','stampingSet','punchClock'],
  furnace_press:[11,3,'kiln','tower','writ','flywheel'],
  freight_post:[15,1,'kiln','freight','cargoSeal','railSignal'],
  rail_station:[18,2,'cast','rail','punchClock','freightCart'],
  ember_inn:[13,3,'kiln','tower','hazardLamp','mugs'],
  ore_office:[12,2,'clinker','freight','samplingDrill','freightCart'],
  whiteday_chapel:[10,2,'clinker','rose','bellJar','hazardLamp'],
  gear_drafting_hall:[14,2,'lavaRock','observatory','blueprint','caliper'],
  brass_canteen:[13,2,'kiln','arcade','mugs','brewer'],
  slag_assay_lab:[14,2,'cast','saw','foundryScale','ingots'],
  quartz_sand_depot:[13,2,'patina','bow','glassSand','ampoules'],
  bellows_tavern:[14,2,'kiln','arcade','mugs','anvil'],
  cinder_ironmonger:[14,2,'kiln','bow','anvil','hazardLamp'],
  rail_dispatch_box:[13,2,'cast','freight','punchClock','railSignal'],
  spring_repair_shop:[12,2,'patina','drain','mainspring','hingeHand'],
  quiet_tea_cellar:[12,2,'resin','screen','mugs','blackLens'],
  powder_chandler:[12,2,'flue','bow','shotTray','revolver'],
  gunsmith_clinic:[13,2,'clinker','arcade','surgeonKit','bellJar'],
  mineral_soap_shop:[12,2,'patina','bow','bathSalts','aetherValve'],
  steam_rest_inn:[14,3,'kiln','tower','bathPump','hazardLamp'],
  ash_survey_post:[13,2,'lavaRock','freight','samplingDrill','blueprint'],
  basalt_lamp_stall:[12,2,'flue','bow','beacon','hazardLamp'],
  lava_gate_customs:[13,2,'lavaRock','arcade','stampingSet','writ'],
  ember_armory_booth:[13,2,'cast','bow','gunRack','shotTray'],
  gate_coal_canteen:[12,2,'kiln','terrace','soupVat','mugs'],
  slag_shack:[8,1,'resin','shed','ashBroom','ingots'],
  worker_row:[12,2,'kiln','terrace','forgeMask','punchClock'],
  artisan_loft:[14,2,'patina','observatory','caliper','anvil'],
  basalt_mansion:[17,3,'lavaRock','dome','flywheel','beacon']
}

// 檐口以接近两米的模数收边，下方铜压条连通转角铸柱。
function cornice(k,w,h,front){
  const n=Math.ceil(w/2),span=w/n
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*span
    detail(k,'arch.eave.kalmor',{x,y:h-.21,z:front+.18,w:span},g=>{
      g.box('cast',0,.21,0,span,.31,.43)
      g.box('axle',0,.39,.06,span,.077,.48)
    })
  }
  detail(k,'arch.cornice',{y:.09,z:front+.12,w,h:.38,remap:{marble:'basalt',stone:'basalt',granite:'iron'}},
    g=>g.box('lavaRock',0,.17,0,w,.34,.35))
}

function hardware(k,ctx,w,front,infill=false){
  const x=infill?1.23:1.43
  const z=infill?front+.29:-.12
  k.add('doorFrame',{z:z-.17,w:x*1.89,h:3.05,d:.41,remap:{wood:'darkWood',stone:'basalt'}})
  for(const s of sides) {
    detail(k,'street.lampPost.wall',{x:s*x,y:2.18,z,scale:.74,lights:infill && s===-1},
      g=>put(g,'hazardLamp',0,-.29,.32,.82))
    if(!infill)emitLight(ctx,{id:'porch'+s,kind:'lamp',position:[s*x,2.37,z+.49],
      color:0xffbf72,distance:5.2,pool:2.63,intensity:.76,drop:2.38})
  }
  if(k.lod)detail(k,'street.shopSign.kalmor',{x:w*.438,y:2.92,z:front+.17},
    g=>{g.box('cast',0,.26,.61,.11,.16,1.24);gear(g,0,-.15,.78,.39,9)})
}

function arch(k,x,y,z,r,mat){
  for(let i=-6;i<=6;i++) {
    const a=i*Math.PI/13
    k.box(mat,x+r*Math.sin(a),y+r*Math.cos(a),z,r*.29,r*.24,.39,0,0,-a)
  }
}
// 窗心作为局部原点。炉火条藏在斜叶背后，近看能看见穿叶的直栅和铆钉。
function ironLouverBay(k,w,h,lit) {
  k.box('flue',0,0,.065,w+.25,h+.22,.19)
  k.add('glassWindow',{z:.172,y:-h/2,w,h,d:.22,lights:false,remap:{stone:'basalt',light:lit?'paper':'soot'}})
  const count=k.lod===2?7:5,step=h/count
  for(let i=0;i<count;i++) {
    const y=h*.5-step*(i+.5)
    k.box('cast',0,y,.28,w,.52*step,.23,.42)
    if(lit && k.lod===2)k.box('magma',0,y-.42*step,.218,w*.96,.069,.022)
  }
  for(const s of sides) {
    k.box('cast',s*(w/2+.045),0,.24,.17,h+.14,.46)
    k.box('axle',s*w*.24,0,.46,.067,h,.081)
    if(k.lod===2)for(const t of [-.43,0,.43])k.box('axle',s*(w/2+.045),h*t,.48,.095,.095,.069,0,0,tau/8)
  }
  k.box('cast',0,h*.5+.16,.34,w+.47,.16,.82,.36)
  k.box('clinker',0,h*.5+.242,.32,w+.39,.034,.64,.36)
  k.box('axle',0,-h*.5-.09,.23,w+.34,.16,.51)
}

function gunsmithSlitBay(k,w,h,lit) {
  k.box('flue',0,0,.05,w+.12,h+.25,.21)
  k.box(lit?'amber':'opal',0,0,.17,w*.29,h*.79,.046)
  for(const s of sides) {
    k.box('lavaRock',s*.345*w,0,.31,w*.36,h,.57,0,s*.37)
    k.box('lavaRock',0,s*h*.475,.3,w+.24,h*.24,.62,-s*.31)
    k.box('cast',0,s*h*.215,.23,w*.42,.1,.17)
  }
  const x=-w*.395
  k.rod('axle',[x,-h*.39,.67],[x,h*.34,.67],.073)
  for(const s of sides)k.rod('cog',[x,s*h*.31,.47],[x,s*h*.31,.69],.1)
  k.rod('axle',[x,h*.34,.67],[-x,h*.34,.67],.067)
  k.rod('cast',[-x,h*.34,.49],[-x,h*.34,.73],.096)
  if(k.lod===2) {
    const step=h*.087
    for(let i=0;i<7;i++)k.ring('cast',-x,h*.285-i*step,.73,.59*step,.025,0,(i%2)*1.13)
    k.box('cog',-x,h*.285-7*step,.73,.35,.105,.103)
  }
}

// 用同一批玻璃条填弧内，不让透明圆片与下半块玻璃重叠变暗。
function fanGlass(k,mat,y,z,r,sign) {
  const rows=6
  for(let i=0;i<rows;i++) {
    const t=(i+.5)/rows
    k.box(mat,0,y+sign*t*r,z,2*r*Math.sqrt(1-t*t),r/rows,.08)
  }
}

function gearRoseBay(k,w,h,lit) {
  const r=Math.min(w*.54,h*.47)
  for(let i=0;i<8;i++) {
    const a=i*tau/8
    k.box('cast',Math.sin(a)*r*.87,Math.cos(a)*r*.87,.109,r*.7,r*.17,.25,0,0,-a)
  }
  for(const s of sides)fanGlass(k,lit?'amber':'opal',0,.17,r*.86,s)
  gear(k,0,0,.31,r,k.lod===2?18:12)
  for(const a of [-1.19,.57])k.box('cast',Math.sin(a)*r*.31,Math.cos(a)*r*.31,.448,.075,r*.89,.069,0,0,-a)
  k.rod('axle',[0,0,.38],[0,0,.54],r*.11)
  k.box('lavaRock',0,-r*1.12,.14,r*1.31,.16,.41)
}

// 圆拱起拱线以下由直壁收口，钢棂上端逐根贴合拱弧。
function foundryArchBay(k,w,h,lit,shutters=false) {
  const r=Math.min(w/2,h*.42),base=-h/2,y=h/2-r
  k.add('stainedWindow',{y:base,z:.122,w:w+.12,h:h+.1,d:.22,lights:false,
    mat:'basalt',remap:{stainedGlass:lit?'stainedGlass':'soot'}})
  arch(k,0,y,.185,r+.074,'lavaRock')
  for(const s of sides)k.box('lavaRock',s*(r+.077),(base+y)/2,.18,.2,y-base,.38)
  for(const t of [-.57,0,.57]) {
    const top=y+r*Math.sqrt(1-t*t)
    k.box('cast',r*t,(base+top)*.5,.209,.076,top-base,.098)
  }
  for(const t of [.46,1]) k.box('cast',0,base+t*(y-base),.21,r*2,.078,.1)
  k.box('clinker',0,base-.1,.24,2*r+.44,.18,.57)
  if(shutters) {
    for(const s of sides) {
      const x=s*r*.84
      k.box('cast',x,(base+y)/2,.42,r*.45,y-base,.105,0,s*1.08)
      for(const f of [.23,.76]) k.box('axle',s*r,base+(y-base)*f,.307,.16,.139,.36)
    }
    k.rod('axle',[0,base,.21],[0,base,.62],.092)
    k.ring('cog',0,base,.62,.16,.037)
    k.box('axle',0,base,.62,.31,.05,.048,0,0,.87)
  } else if(k.lod===2)gear(k,0,y+r,.42,.257,8,0,'axle')
}

const ashArchBay=(k,w,h,lit)=>foundryArchBay(k,w,h,lit,true)
const workshopWindows={
  saw:ironLouverBay,drain:ironLouverBay,shed:ironLouverBay,
  seven:gearRoseBay,observatory:gearRoseBay,rose:gearRoseBay,
  arcade:ashArchBay,terrace:ashArchBay,tower:ashArchBay,dome:ashArchBay,
  screen:gunsmithSlitBay,freight:foundryArchBay,rail:foundryArchBay,
  bow:foundryArchBay,arena:foundryArchBay
}
const secure=new Set(['powder_chandler','gunsmith_clinic','ember_armory_booth','quartz_sand_depot'])
const factories=new Set(['gun_foundry','cinder_ironmonger','spring_repair_shop','prosthetic_atelier'])
const hoists=new Set(['seven_hall','rail_station','freight_post','ember_inn'])
function windowFor(id,style) {
  if(secure.has(id))return gunsmithSlitBay
  if(id==='prosthetic_atelier')return gearRoseBay
  if(factories.has(id))return ironLouverBay
  return workshopWindows[style]
}

// 屋顶局部原点在屋面中心。两侧街屋掉头时同步反转坡向，让短玻璃面始终朝北（世界 -Z）。
function sawtoothRoof(k,w,d,yaw,rows=3) {
  const step=d/rows,rise=step*.49,lean=step*.19,run=step-lean
  const panel=Math.hypot(lean,rise),a=-Math.atan2(rise,lean)
  k.at(0,0,0,()=>{
    for(let i=0;i<rows;i++) {
      const back=-d/2+i*step,mid=back+lean*.5
      k.box('cast',0,rise/2,back+lean+run/2,w,.19,Math.hypot(run,rise)+.08,Math.atan2(rise,run))
      k.box('opal',0,rise/2,mid,w-.19,.099,panel,a)
      k.box('amber',0,rise*.34,back+lean*.34+.068,w-.21,.07,panel*.57,a)
      k.box('axle',0,rise,back+lean,w+.11,.18,.27)
      k.box('cast',0,.02,back,w,.19,.23)
      for(let j=-3;j<=3;j++)k.box('cast',j*w/6,rise/2,mid,.106,.19,panel+.08,a)
      for(const s of sides)for(let j=0;j<6;j++) {
        const t=j/6
        k.box('flue',s*(w/2-.066),rise*(j+.5)/6,back+step*.5+t*(lean-step*.5),.14,rise/6,step*(1-t))
      }
    }
  },Math.cos(yaw)<0?Math.PI:0)
}

function flueStack(k,x,z,height) {
  k.add('chimney',{x,z,scale:[.8,height/7,.8],remap:{weatheredStone:'basalt'}})
  k.cylinder('hotCrust',x,height-.02,z,.34,.34,.052,10)
}

function ribbedRidge(k,w,d) {
  const run=w*.41,rise=2.26
  for(const s of sides) {
    k.box('cast',s*run/2,rise/2,0,Math.hypot(run,rise),.22,d,0,0,-s*Math.atan2(rise,run))
    for(let i=-2;i<=2;i++) {
      const a=[0,rise+.11,i*d*.232],b=[s*run,.11,i*d*.232]
      k.rod('axle',a,b,.124)
      if(k.lod===2)for(const u of [.34,.69,.95])k.box('cast',b[0]*u,rise*(1-u)+.23,a[2],.19,.19,.19)
    }
    for(let i=0;i<9;i++)k.box('flue',0,rise*(i+.5)/9,s*(d/2-.12),run*2*(1-i/9),rise/9,.22)
  }
  k.box('flue',0,rise+.11,0,2.16,1.18,d)
  for(const s of sides) {
    k.box('amber',s*1.09,rise+.33,0,.08,.64,d-.25)
    for(let i=-4;i<=4;i++)k.box('cast',s*1.14,rise+.34,i*d*.116,.1,.81,.09)
  }
  k.box('patina',0,rise+.81,0,2.66,.24,d+.18)
}

function battlements(k,w,d,vent) {
  for(const s of sides) {
    k.box('lavaRock',0,.39,s*(d/2-.19),w,.8,.39)
    k.box('lavaRock',s*(w/2-.19),.39,0,.39,.8,d-.78)
    for(let i=-4;i<=4;i++) {
      const y=i%2? .97:1.14
      k.box('lavaRock',i*w/9,y,s*(d/2-.19),w*.066,2*y-1.58,.39)
      k.box('axle',i*w/9,2*y-.76,s*(d/2-.19),w*.068,.083,.43)
      if(Math.abs(i)<4)k.box('lavaRock',s*(w/2-.19),1,i*d/8,.39,.45,d*.066)
    }
  }
  if(!vent)return
  k.cylinder('cast',0,.57,0,1.28,1.45,1.17,8)
  k.vault('patina',0,1.16,0,1.42,1.21)
  for(let i=0;i<12;i++) {
    const a=tau*i/12
    k.box('cog',1.37*Math.sin(a),1.11,1.37*Math.cos(a),.26,.29,.42,0,a)
  }
  k.rod('axle',[0,2.26,0],[0,2.68,0],.177)
  k.ring('cog',0,2.84,0,.27,.064)
}

function railRoof(k,w,h,z,d,high) {
  const x=w*.347,top=high?5.68:4.36
  k.at(0,h,z,()=>{
    if(high)ribbedRidge(k,w,d-.45)
    battlements(k,w,d,false)
    for(const s of sides) {
      flueStack(k,s*x,-d*.28,top)
      k.box('cast',s*x,2.05,d*.31,.24,4.1,.28)
      k.rod('axle',[s*x,2.87,d*.31],[s*x*.71,4,d*.31],.118)
    }
    flume(k,[-x,top-.83,-d*.28],[x,top-.83,-d*.28],.21)
    k.box('cast',0,4.09,d*.31,w*.83,.26,.38)
    k.box('axle',0,4.29,d*.31,w*.86,.11,.53)
    k.box('patina',-x*.65,3.83,d*.31,.88,.51,.69)
    k.rod('cast',[-x*.65,3.73,d*.31],[-x*.65,2.19,d*.31],.054)
    k.ring('axle',-x*.65,2.08,d*.31,.22,.05)
  })
}

function ribbedDome(k,x,y,z,r,height) {
  k.vault('patina',x,y,z,r,height)
  const count=k.lod===2?12:8
  for(let i=0;i<count;i++) {
    const a=tau*i/count
    const point=j=>{
      const t=j*tau/24,b=(r+.046)*Math.cos(t)
      return [x+Math.sin(a)*b,y+height*Math.sin(t),z+Math.cos(a)*b]
    }
    for(let j=0;j<6;j++)k.rod(i%2?'cast':'axle',point(j),point(j+1),.089)
  }
  for(const s of [-1,0,1]) {
    const top=y+height+1.19-Math.abs(s)*.46
    k.cylinder('cast',x+s*.36,top-.74,z,.139,.166,1.48,8)
    k.cylinder('axle',x+s*.36,top,z,.195,.195,.15,8)
  }
}

export function build(raw,ctx) {
  const k=studio(raw,ctx)
  const id=ctx.id.split('.').at(-1)
  if(ctx.lot)return streetFront(k,ctx,id)
  const [w,n,wall,style,item,tool]=elevations[id]
  const bay=windowFor(id,style)
  const sideBay=id==='gun_foundry'?gunsmithSlitBay:
    bay===ironLouverBay||style==='seven'?foundryArchBay:bay
  const h=n*3.81,d=n+9,z=-3.7-d/2,front=-3.7
  k.box('lavaRock',0,-.42,z,w+.62,1.97,d+.54)
  k.box(wall,0,h*.5,z,w,h,d)
  k.box('flue',0,h+.12,z,w+.59,.43,d+.64)
  k.box('clinker',0,h+.39,z,w+.51,.14,d+.52)
  k.contact(0,0,z,w+1,d+1)
  cornice(k,w+.52,h,front)
  hardware(k,ctx,w,front)
  if(hoists.has(id))railRoof(k,w,h+.46,z,d,id!=='ember_inn')
  else if(style==='saw'||factories.has(id)) {
    k.at(0,h+.46,z,()=>{
      sawtoothRoof(k,w,d,ctx.yaw??0)
      for(const s of sides)flueStack(k,s*w*.372,-d*.29,3.84+s*.44)
    })
  } else if(!['observatory','dome','rose','shed','arena'].includes(style)) {
    if(['seven','tower','drain'].includes(style))k.at(0,h+.46,z,()=>battlements(k,w,d,true))
    else k.add('pitchedRoof',{y:h+.41,z,w:w+.83,d:d+.84,h:2.18,mat:'slate',remap:{darkWood:'iron'}})
  }
  for(const s of sides){
    const x=s*(w/2-.33)
    k.box('cast',x,h/2,front,.54,h,.68)
    k.box('axle',x,.63,front+.24,1.04,1.26,.76)
    flume(k,[x,0,front+.59],[x,h+.84,front+.59],.14)
    k.box('lavaRock',s*1.41,1.84,-1.94,.46,3.68,3.62)
    if(k.lod && (style==='saw'||factories.has(id))){
      k.add('pipes',{x:s*(w*.5-1.06),z:front+.27,y:.55,scale:.81})
      if(s<0)heat(ctx,'bank',x*.64,1.63,front+1.41,2.81,.93)
    }
    if(k.lod)for(let j=0;j<n;j++){
      const y=j*3.81+1.94
      // 外挑橱窗已经占了底层，窄面宽只留一樘。
      if(style!=='bow'||j>0)for(let i=0;i<(w>13?2:1);i++) {
        const colonnade=style==='seven' && j>0
        const wx=colonnade?3.78+i*2.52:w<10?2.53:2.81+i*2.54
        k.at(s*wx,y,front,()=>bay(k,colonnade?1.27:1.66,2.13,(i+j)%3!==2 && style!=='screen'))
      }
      k.at(x+s*.36,y,z,()=>sideBay(k,sideBay===foundryArchBay?2.08:1.91,2.52,j%2===0),s*tau/4)
      if(s<0)k.box('axle',0,y+1.65,z,w+.36,.22,d+.59)
    }
    const a=s*w*.301
    k.box('flue',a,.33,-2.13,w*.26,.66,1.88)
    put(k,s<0?item:tool,a,.67,-2.12,w<10? .85:1.13)
    if(style==='screen'||style==='drain')k.box('cast',a,1.73,-1.08,w*.26,2.42,.12)
  }
  k.box('cast',0,3.48,-1.92,3.57,.43,3.69)
  k.add('arch',{w:3.54,h:3.83,z:-.38,d:.57,mat:'basalt',remap:{granite:'bronze'}})
  gear(k,0,3.49,-.34,.64,12)
  switch(style) {
    case 'seven':
      for(let j=-3;j<=3;j++) {
        k.cylinder('lavaRock',j*2.52,8,-1.87,.51,.61,8,8)
        k.box('cog',j*2.52,11.64,-1.84,1.42,.31,1.43)
        gear(k,j*2.52,9.13,-1.17,.96,11+Math.abs(j)*2,0,j%2?'patina':'cog')
        if(j)k.box('wine',j*2.52,6.39,-1.61,1.17,4.09,.11)
      }
      k.box('axle',0,12,-2,18.63,.61,4)
      k.box('lavaRock',0,3.94,-2,18.32,.42,4)
      for(let i=0;i<6;i++)k.box('lavaRock',0,12.48+i*.51,-2,17-i*2.7,.53,3.71)
      gear(k,0,13.54,-.35,1.68,21)
      break
    case 'observatory':
      k.cylinder('flue',0,h+1.29,z,3.42,3.62,2.56,12)
      ribbedDome(k,0,h+2.58,z,3.41,2.7)
      if(id==='guild_academy') {
        // 学院的两翼是教学工场。后侧管桥从穹顶外缘绕过，避开朝街的观测筒。
        const x=w*.365,back=z-d*.36
        for(const s of sides) {
          k.at(s*x,h+.46,z,()=>{
            sawtoothRoof(k,w*.245,d-.18,ctx.yaw??0)
            flueStack(k,0,back-z,4.61)
          })
        }
        flume(k,[-x,h+4.18,back],[x,h+4.18,back],.195)
      }
      k.rod('axle',[0,h+3,z],[3.33,h+6,z+4.08],.41)
      k.rod('opal',[3.33,h+6,z+4.08],[3.41,h+6.08,z+4.19],.395)
      gear(k,0,h-1,-3.39,2.19,23)
      for(const s of sides) gear(k,s*3.18,h-.02,-3.24,.82,12,.12,'axle')
      break
    case 'bow':
      for(const s of sides) {
        const x=s*w*.301
        k.box('flue',x,1.92,front+.39,w*.264,2.62,.8)
        k.at(x,1.91,front+.8,()=>bay(k,2.12,1.96,true))
        k.box('opal',x,1.97,-1.04,w*.264,2.52,.048)
        k.box('patina',x,3.28,-2.38,w*.29,.23,2.87)
        for(const p of sides)k.box('cast',x+p*w*.132,1.98,-1.03,.12,2.56,.13)
        for(let i=-2;i<=2;i++)put(k,s<0?item:tool,x+i*.72,4.13,-2.67,.54)
        k.box('axle',x,4.02,-2.78,w*.29,.22,.68)
        arch(k,x,4.43,-2.94,w*.142,'axle')
      }
      break
    case 'arena':
      for(const s of sides){
        k.cylinder('lavaRock',s*6,5,z,3.49,3.74,10,10)
        for(const y of [4.9,7.3,9.82])k.ring('axle',s*6,y,z,3.61,.18,tau/4)
        k.box('wine',s*5,6,-3.24,2.71,5.74,.17)
        put(k,'gloves',s*5,6.37,-2.73,2.03)
      }
      arch(k,0,3.36,-1.64,3.82,'lavaRock')
      put(k,'gong',0,5,-2.41,2.41)
      break
    case 'arcade':
    case 'terrace':
      k.box('cast',0,3.67,-2,w+.51,.34,3.72)
      for(const s of sides) {
        for(const p of [1.52,w/2-.39])k.cylinder('axle',s*p,1.83,-.51,.128,.26,3.66,8)
        arch(k,s*(w*.25+.61),2,-.51,w*.25-.97,'kiln')
      }
      if(n>1)k.add('railing',{w:w-.37,y:3.84,z:-.39,mat:'iron'})
      break
    case 'screen':
    case 'drain':
      k.box('flue',0,3.61,-1.99,w+.42,.32,3.75,.09)
      for(const s of sides) {
        for(let i=0;i<7;i++)k.box('resin',s*w*.302,1+i*.31,-1,w*.27,.19,.22,.4)
        flume(k,[s*w*.44,.17,-1.38],[s*w*.44,h+.81,-1.38],.34)
      }
      if(style==='drain')k.ring('cast',0,h-1.79,-3.28,1.58,.24)
      break
    case 'dome':
      for(const s of sides){
        ribbedDome(k,s*w*.226,h+.45,z,w*.22,3.6)
        k.box('patina',s*w*.245,4.63,-3,.38,3.68,1.73)
      }
      k.add('stainedWindow',{z:-3.42,y:4.26,h:3.08,w:2,lights:false})
      break
    case 'freight':
    case 'rail':
      for(const x of [-w*.42,w*.42]) {
        k.box('cast',x,2.41,-.38,.26,4.82,.27)
        k.rod('cast',[x,2.78,-.44],[x*.7,4.67,-.43],.102)
        k.box('axle',x,4.82,-2,.27,.33,4)
        k.box('cast',x,.05,-2,.14,.1,4)
      }
      k.box('patina',0,4.79,-2,w+.32,.32,3.84,.11)
      if(style==='rail'){
        arch(k,0,5,-.42,6.86,'cast')
        for(let j=-6;j<=6;j++) k.box('amber',j,6,-.67,.77,Math.sqrt(45-j*j)*1.27,.14)
        k.add('clockFace',{y:7.44,z:-.42,scale:1.88})
      }
      break
    case 'tower':
      k.cylinder('kiln',w*.31,h,z,1.91,2.2,7.92,8)
      k.cylinder('cast',w*.31,h+4.96,z,.43,2.41,2.16,8)
      k.add('clockFace',{x:w*.31,y:h+1.82,z:z+2})
      k.box('wine',-w*.37,h*.57,-2.86,1.24,h*.74,.21)
      break
    case 'rose':
      k.add('roseWindow',{y:h-2.11,z:-3.4,scale:1.8,lights:false})
      k.add('pitchedRoof',{y:h+.36,z,w:w+.81,d:d+.84,h:2.78,mat:'slate'})
      k.cylinder('flue',0,h+2.78,z,.16,.4,4.5,6)
      break
    case 'shed':
      k.add('pitchedRoof',{y:h+.38,z,w:w+.81,h:1.44,d:d+1.14,mat:'rust'})
      for(const s of sides)k.rod('cast',[s*w*.43,0,-.52],[s*w*.29,h,front],.124)
      k.box('clinker',0,3.34,-2,w+.12,.16,3.71,.19)
      break
  }
}

// 卡尔莫连续沿街重工坊与玻璃窑排屋：暗砖玄武岩墙、拱形炉光窗、铁棚齿轮招牌、外露蒸汽管与煤渣箱，零额外动态批。
export function buildInfill(raw,lot,ctx={}) {
  const k=studio(raw,ctx)
  const w=Math.min(16.8,(lot.solid?.width??18)-.8)
  const d=Math.min(12,(lot.solid?.depth??14)-1)
  const v=Math.abs(lot.variant??0)|0
  const n=lot.lowFront?1:Math.max(2,Math.min(3,(lot.stories||2)===1?2+(v%2):lot.stories))
  const story=3.55,h=n*story,front=-.24,z=front-d/2
  const walls=['kiln','lavaRock','flue','kiln','cast','lavaRock']
  const upper=walls[v%walls.length]
  const baseWall=v%2===0?'lavaRock':'flue'
  const roofType=v%3
  const badges=['anvil','flywheel','forgeMask','ampoules','caliper','hazardLamp']
  const wares=['ingots','glassSand','cargoSeal','anvil','shotTray','mugs']

  k.contact(0,0,z,w+1,d+1)
  k.box('lavaRock',0,-.44,z,w+.48,1.56,d+.4)
  // 底层厚玄武岩/煤烟砖锻坊基座 + 上层重工业暗红砖/铆铁立面
  k.box(baseWall,0,story*.5,z,w,story,d)
  if(n>1) k.box(upper,0,story+(h-story)*.5,z,w-.08,h-story,d-.08)
  cornice(k,w+.41,h,front)
  hardware(k,ctx,w,front,true)
  // 前景保留矮顶。后排以锯齿、铆肋与齿垛轮换，所有烟道并入街区静态批。
  k.box('flue',0,h+.12,z,w+.54,.36,d+.54)
  if(lot.lowFront) {
    k.add('pitchedRoof',{y:h+.29,z,w:w+.58,d:d+.38,h:1.24,mat:'rust'})
    detail(k,'nature.frame.roofEdge',{z:front+.12,y:h+.21,w:w*.93,h:.55,remap:{tile:'rust',cedarWood:'iron'}},
      g=>g.box('cast',0,.25,0,w*.93,.32,.74))
    k.box('axle',0,h+.68,front+.06,w+.24,.14,.24)
  } else k.at(0,h+.3,z,()=>{
    if(roofType===0)ribbedRidge(k,w,d)
    else if(roofType===1)sawtoothRoof(k,w,d,lot.yaw??0)
    else battlements(k,w,d,true)
    for(const s of v%2===0?[1]:sides)flueStack(k,s*w*.34,-d*.22,3.3+roofType*.85)
  })
  const bay=[foundryArchBay,ironLouverBay,ashArchBay][roofType]
  // 楼层青铜腰线、转角铸铁工字柱与铆铁墙栓
  for(let j=1;j<n;j++) {
    const y=j*story
    k.box('axle',0,y,z,w+.42,.26,d+.42)
    k.box('cast',0,y+.18,front+.18,w+.36,.1,.22)
  }
  for(const s of sides) {
    const x=s*(w*.5-.26)
    k.box('cast',x,h*.5,front+.08,.48,h,.56)
    k.box('axle',x,.55,front+.2,.82,1.1,.68)
    // 外露垂直铸铁蒸汽管 + 水平跨面导汽管
    flume(k,[x-s*.28,0,front+.38],[x-s*.28,h+.45,front+.38],.14)
    // 底层炉光拱窗与上层工业铁框窗
    k.at(s*w*.305,1.69,front+.04,()=>bay(k,1.75,1.92,true))
    for(let j=1;j<n;j++) {
      const wy=j*story+1.78
      k.at(s*w*.315,wy,front,()=>bay(k,1.58,1.92,(j+v+(s>0?1:0))%4!==3))
    }
    if(k.lod && n>1)k.at(x+s*.24,story+1.78,z,()=>bay(k,1.76,2.12,true),s*tau/4)

  }
  for(let j=1;j<n;j++) {
    const wy=j*story+1.78
    const center=roofType===0?gearRoseBay:bay
    k.at(0,wy,front,()=>center(k,1.58,1.92,(j+v)%3!==2))
  }
  // 水平蒸汽横管、拱门与铆钉黄铜齿轮浮雕
  flume(k,[-w*.46,story-.28,front+.4],[w*.46,story-.28,front+.4],.13)
  arch(k,0,2.42,front+.18,1.16,'axle')
  gear(k,0,3.52,front+.26,.68,14,0,'cog')
  // 铁架商铺雨棚（铸铁框 + 铜绿波纹棚面 + 斜拉钢杆）
  k.box('cast',0,3.12,front+.62,w*.76,.22,1.32,.18)
  k.box(v%2?'patina':'wine',0,3.24,front+.62,w*.72,.12,1.24,.18)
  for(const s of sides) {
    k.rod('cast',[s*w*.34,4.25,front+.08],[s*w*.34,3.04,front+1.18],.06)
    k.rod('cast',[s*1.5,4.15,front+.08],[s*1.5,3.04,front+1.18],.055)
  }
  if(k.lod) {
    // 门侧防爆提灯、铆钉齿轮/铁砧招牌与门口煤渣箱
    k.rod('cast',[w*.18,3.62,front+.18],[w*.18,3.62,front+1.06],.052)
    put(k,badges[v%badges.length],w*.18,2.92,front+.96,.68)
    // 左侧铆铁煤/炉渣箱（暗红热渣微光）
    const bx=-w*.37
    k.box('cast',bx,.44,front+.5,1.55,.88,.82)
    k.box('axle',bx,.88,front+.5,1.62,.08,.88)
    detail(k,'nature.rock.m',{x:bx-.21,y:.9,z:front+.48,w:.84,d:.69,h:.44,remap:{ash:'soot'}},
      g=>g.cylinder('slag',0,.15,0,.2,.37,.29,6))
    k.cylinder('hotCrust',bx+.36,1.04,front+.5,.18,.31,.24,7)
    // 右侧工坊五金/矿材堆件
    put(k,wares[v%wares.length],w*.37,0,front+.52,.78)
  }
}

// 地块的局部 Z=0 正好经过门槛。墙厚全部吃进室内，门轴前留出通行净距。
function streetFront(k,ctx,id){
  const {lot}=ctx,{w,d,z}=lotFrame(lot)
  const [,,wall,style,stock,tool]=elevations[id]
  const h=lot.stories*3.35,bays=lot.facade.bays
  const industrial=['saw','freight','rail','drain'].includes(style)
  const open=['ash_blackmarket','cinder_ironmonger','ember_armory_booth','basalt_lamp_stall','gate_coal_canteen'].includes(id)
  const civic=['seven','observatory','rose','dome'].includes(style)
  const awning=open||style==='arcade'||style==='terrace'
  const front=open?-.87:-.22
  k.box(wall,0,h/2,z+front*.5,w,h,d+front)
  k.box('scree',0,.26,z+front*.5,w+.05,.52,d+front+.09)
  k.box('plate',0,h-.04,z,w+.24,.24,d+.18)
  k.contact(0,0,z,w+.42,d+.34)
  if(!open)cornice(k,w,h,front)
  for(const s of sides){
    const x=s*(w/2-.14)
    k.box('cast',x,h/2,front,.27,h,.31)
    k.box('pipe',x,.6,front,.43,1.2,.43)
    if(industrial||style==='screen')flume(k,[x,.57,front+.19],[x,h+.42,front+.19],.088)
    const bay=windowFor(id,style)
    // 转角和背街同样有窗，作坊高窗和居民凸窗各有朝向。
    if(k.lod)for(let i=0;i<lot.stories;i++){
      const y=i*3.35+1.79
      for(let j=0;j<(d>6.8?2:1);j++){
        const rz=d>6.8?-d*(.32+.38*j):z
        k.at(s*w/2,y,rz,()=>bay(k,1.39,1.75,(j+i)%2===0),s*tau/4)
      }
      k.at(s*w*.24,y,-d,()=>bay(k,1.45,1.6,i!==0),tau/2)
    }
    if(!open){
      const span=(w-2.49)/2,cx=s*(1.12+span*.5)
      k.addModel(s<0?bays[0]:bays.at(-1),{x:cx,z:.06,w:span-.08,h:3.23,d:.58,lights:false})
      if(k.lod){
        k.box('cast',cx,.61,.16,span*.81,.12,.47)
        put(k,s<0?stock:tool,cx,.675,.2,Math.min(.59,span*.31))
      }
    }else{
      k.box('resin',s*w*.31,.45,-.33,w*.34,.9,1.12)
      put(k,s<0?stock:tool,s*w*.31,.915,-.33,.76)
    }
  }
  for(let i=1;i<lot.stories;i++){
    const y=i*3.35
    k.box('axle',0,y,front,w+.17,.16,.52)
    if(style==='seven')continue
    for(const [j,asset] of bays.entries()){
      k.addModel(asset,{x:(j+.5-bays.length/2)*w/bays.length,y,z:front+.29,
        w:w/bays.length-.12,h:3.26,d:.61,lights:false})
    }
  }
  k.box('resin',0,1.26,front+.042,1.79,2.52,.13)
  k.add('doorFrame',{z:-.02,w:2.24,d:.36,h:2.79,remap:{stone:'kalmorBasaltCol',wood:'kalmorRoofIron'}})
  k.box('axle',0,2.72,0,2.54,.18,.36)
  if(k.lod){
    k.addModel('street.signage.kalmorBracket',{x:1.33,y:2.37,z:.17,lights:false})
    for(const s of sides)k.ring('cog',s*.18,1.19,front+.13,.089,.021)
  }
  if(awning){
    const span=w*.49
    k.box(open?'wine':'roof',0,2.98,.19,w+.4,.16,1.97,.14)
    for(const s of sides){
      k.cylinder('cast',s*span,1.45,.82,.075,.13,2.9,8)
      k.rod('axle',[s*span,2.04,.81],[s*(span-.63),2.83,.81],.072)
    }
    for(let j=0;j<Math.floor(w/.45);j++)k.box(j%2?'axle':'wine',-span+.22+j*.45,2.71,1.16,.44,.25,.07)
  }
  if(style!=='arena'&&style!=='seven')k.addModel(lot.roof,{y:h,z,w:w+.49,h:open?.83:civic?2.3:1.6,d:d+.51,
    remap:{slateRoof:'kalmorRoofIron',clayRoofTile:'kalmorRoofIron',wood:industrial?'castIron':'darkWood'}})
  if(industrial||id==='smoke_tavern'){
    const bundle=id==='lamp_works'||id==='smoke_tavern'?'arch.chimneyStack.ironTriple.h12':'arch.chimneyStack.pipeBundle.h12'
    const repair=id==='spring_repair_shop'
    k.addModel(bundle,{x:(repair?.29:-.29)*w,y:h-.14,z:-d*.69,w:w*.29,h:repair?2.58:3.9+w*.26,d:1.83})
    if(industrial)heat(ctx,'vent',-w*.27,1.57,.69,2.6,1.04)
  }

  switch(style){
    case 'seven':{
      // 七个厂席对应七组不同齿数的卷扬轮。底层挑檐在门前收住。
      k.box('lavaRock',0,3.28,.22,w+.5,.39,1.46)
      for(let i=-3;i<=3;i++){
        const x=i*w/7
        k.cylinder('lavaRock',x,5,.51,.24,.33,3.51,6)
        gear(k,x,5.34,.85,.6,11+Math.abs(i)*2,i*.26,i%2?'axle':'cog')
        if(i)k.box('wine',x,4.09,.79,.68,1.28,.07)
      }
      for(let i=0;i<5;i++)k.box(i===1?'axle':'lavaRock',0,h+i*.39,z+.35,w+.61-i*w*.152,.46,d+.95)
      gear(k,0,h+.48,.97,1.6,24)
      k.addModel('arch.chimneyStack.brickTall.h12',{x:w*.29,y:h,z:-d*.73,w:1.52,h:6,d:1.61})
      break
    }
    case 'observatory':{
      const r=Math.min(w,d)*.31
      k.cylinder('flue',0,h+1,z,r,r+.18,2.22,12)
      ribbedDome(k,0,h+2,z,r,r*.83)
      k.rod('axle',[0,h+2.5,z],[r,h+5.2,z+r*1.22],.31)
      k.rod('opal',[r,h+5.2,z+r*1.22],[r+.1,h+5.3,z+r*1.32],.31)
      gear(k,0,2.99,.21,.68,14)
      break
    }
    case 'arena':
      for(const s of sides){
        k.cylinder('lavaRock',s*w*.34,h/2,z,w*.17,w*.19,h+.91,10)
        k.box('wine',s*w*.31,4.91,.16,1.39,2.58,.11)
        put(k,'gloves',s*w*.31,4.38,.3,1.03)
      }
      arch(k,0,3.74,.25,w*.31,'cast')
      put(k,'gong',0,3.38,.34,1.32)
      break
    case 'rail':
      for(const s of sides){
        k.box('cast',s*w*.47,2.15,.85,.23,4.3,.25)
        k.rod('axle',[s*w*.47,2.5,.85],[s*w*.32,4.19,.85],.13)
      }
      k.box('patina',0,4.22,.41,w+.36,.22,2.65,.12)
      arch(k,0,4.37,.47,2.71,'cast')
      k.add('clockFace',{y:5.49,z:.62,scale:1.09})
      break
    case 'tower':
      k.cylinder('kiln',w*.31,h+.4,z,1.53,1.67,6.4,8)
      k.cylinder('roof',w*.31,h+4.4,z,.29,1.88,1.97,8)
      k.add('clockFace',{x:w*.31,y:h+2,z:z+1.55,scale:.91})
      break
    case 'dome':
      for(const s of sides)ribbedDome(k,s*w*.285,h+1,z,w*.155,2.45)
      if(id==='lava_baths')k.addModel('arch.chimneyStack.coolingTower.h12',{x:0,z:-d*.75,y:h,w:2,h:5,d:2})
      break
    case 'rose':
      k.add('roseWindow',{y:h-1.67,z:.19,scale:1.47,lights:false})
      k.cylinder('flue',0,h+2.75,z,.05,.43,4.32,8)
      break
    case 'screen':
    case 'drain':
      for(const s of sides)for(let i=0;i<6;i++)k.box('resin',s*w*.31,1+i*.26,.09,w*.24,.13,.14,.39)
      break
    case 'bow':
      gear(k,0,2.85,.29,.44,11)
      if(k.lod)for(const s of sides)k.box('opal',s*w*.31,1.35,.38,w*.25,1.49,.06)
      break
  }
  tradeDetails(k,ctx,id,w,d,h)
  return true
}

// 街口以上的轮廓按行业定形，避免配件落在门外操作点上。
function tradeDetails(k,ctx,id,w,d,h){
  const z=-d*.5
  switch(id){
    case 'steam_rest_inn':
      k.box('patina',-w*.31,h+.87,z,1.9,2.64,2.26)
      for(const s of sides){
        flume(k,[-w*.31+s*.53,h+.76,z],[-w*.31+s*.53,h+2.79,z],.18)
        k.box('patina',s*w*.23,3.3,.36,w*.47,.24,1.51)
        k.add('railing',{x:s*w*.23,y:3.42,z:1.02,w:w*.42,mat:'iron'})
      }
      steam(k,ctx,'vent',-w*.31,h+2.8,z,1.27)
      break
    case 'ember_inn':
      for(const s of sides){
        chain(k,s*1.56,5.72,.42,1.64)
        k.box('cast',s*1.56,5.75,.1,.16,.14,1.14)
        k.add('lantern',{x:s*1.56,y:3.72,z:.42,scale:1.41,lights:false})
      }
      k.box('wine',0,3.36,.45,4.27,.21,1.34,.14)
      heat(ctx,'ember',1.56,3.65,.67,2.43,1.19)
      break
    case 'seal_mint':
    case 'ash_survey_post':{
      const east=id==='ash_survey_post'
      k.box('plate',0,h+1.51,z,w*.91,.27,d*.78)
      for(const s of sides)k.add('railing',{w:w*.91,y:h+1.61,z:z+s*d*.38,mat:'iron'})
      if(east){
        k.cylinder('cast',0,h+3.21,z,.18,.32,3.32,8)
        k.rod('axle',[-1.41,h+3,z-.46],[1.74,h+3.85,z+.58],.28)
        k.rod('opal',[1.74,h+3.85,z+.58],[1.81,h+3.875,z+.6],.24)
        put(k,'beacon',-w*.29,h+1.62,z,1.08)
      }else{
        k.cylinder('kiln',0,h+3.49,z,1.56,1.91,3.96,8)
        k.cylinder('patina',0,h+6.63,z,.16,2.1,2.51,8)
        gear(k,0,h+3.57,z+1.74,1.01,21)
        for(const s of sides)k.box('wine',s*1.91,h-1.9,.18,.63,3.31,.1)
      }
      break
    }
    case 'lamp_works':
      k.box('axle',0,3.1,.31,w,.15,.79)
      for(let i=-3;i<=3;i++){
        const x=w*i/8
        k.cylinder('cast',x,3.58,.51,.063,.11,.88,8)
        k.ball(i%2?'amber':'opal',x,4.08,.51,.19,.32,.19)
      }
      break
    case 'rail_dispatch_box':
    case 'ore_office':
    case 'freight_post':
      for(const s of sides){
        const x=s*w*.34
        k.box('cast',x,h+.96,z,.23,1.96,1.81)
        k.rod('cast',[x,h+.84,z],[x,h+2.37,.63],.17)
      }
      k.box('axle',0,h+2.3,.63,w*.84,.31,.33)
      if(id==='rail_dispatch_box'){
        put(k,'railSignal',0,h+2.42,.63,1.54)
      }else{
        gear(k,0,h+2.32,.83,.54,12)
        chain(k,w*.22,h+2.16,.69,2.55)
        k.ring('cog',w*.22,h-.49,.69,.16,.036)
      }
      break
    case 'worker_row':
      for(const s of sides){
        k.box('resin',s*1.84,3.31,.14,3.15,.21,1.34)
        k.add('railing',{x:s*1.84,y:3.42,z:.74,w:3.1,mat:'iron'})
        k.box('wine',s*1.65,4,.86,.67,1.07,.044)
        k.box('kiln',s*2.51,h+.56,z,.76,3.24,.76)
      }
      break
    case 'artisan_loft':
      k.box('cast',0,h-3.21,.38,w+.24,.31,1.56)
      for(const s of sides)k.rod('axle',[s*w*.4,h-4.34,0],[s*w*.4,h-3.27,1.12],.095)
      k.add('railing',{y:h-3.1,z:1,w:w-.14,mat:'iron'})
      break
    case 'basalt_mansion':
      for(const s of sides){
        k.cylinder('lavaRock',s*2.1,3.28,.4,.36,.46,6.56,6)
        k.box('cog',s*2.1,6.52,.4,.84,.18,.9)
      }
      arch(k,0,6.55,.47,2.12,'axle')
      gear(k,0,7.72,.62,.88,18)
      break
    case 'quiet_tea_cellar':
    case 'smoke_tavern':
    case 'bellows_tavern':
      k.rod('axle',[-w*.39,2.96,.43],[w*.39,2.96,.43],.071)
      for(const s of sides)k.box(id==='quiet_tea_cellar'?'patina':'wine',s*w*.288,2.62,.46,w*.19,.68,.05)
      if(id==='bellows_tavern')put(k,'anvil',0,3.12,.16,.78)
      if(id==='smoke_tavern')gear(k,0,3.81,.42,.74,18)
      break
  }
}
