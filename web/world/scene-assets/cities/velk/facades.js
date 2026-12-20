import {studio,sides,tau,motion} from './materials.js'
import {put,pipe,icicles,plume} from './props.js'

// 面宽、层、檐坡高、外皮、主轮廓、招牌、门边实物
const elevations={
  heat_committee:[17,3,2,'enamel','tribune','sunSeal','noticeBoard'],
  boiler_union:[14,2,2.4,'oxblood','hall','spanner','noticeBoard'],
  whitefire_parish:[13,3,4,'enamel','spire','sunSeal','votive'],
  bell_niche:[8,1,1.3,'underIce','cave','crackedBell','spanner'],
  mirror_works:[12,2,2,'barkSeal','bay','silverLens','coreTray'],
  cloak_tailor:[10,2,3,'oxblood','shop','snowshoes','cloak'],
  smokehouse:[12,1,3,'barkSeal','vent','antlers','jerky'],
  ration_hall:[16,2,1.8,'underIce','hall','rationScale','ticketPress'],
  long_table:[13,1,2.6,'oxblood','shop','stew','logBin'],
  hunters_cache:[11,1,2.2,'underIce','cave','antlers','sled'],
  steam_sauna:[15,2,2,'barkSeal','vent','kettle','ladle'],
  furnace_school:[17,3,3,'oxblood','bay','pressure','oreBasket'],
  heat_ticket_den:[9,2,1.4,'barkSeal','shop','handwheel','chips'],
  frostlamp_inn:[14,3,2.8,'oxblood','inn','lamp','antlers'],
  heatpipe_press:[11,2,2.3,'underIce','vent','ticketRoll','mailSlot'],
  post_relay:[10,2,2,'oxblood','inn','postBag','sled'],
  ice_clinic:[14,2,3,'enamel','bay','hotPad','salves'],
  snow_armory:[10,1,2.8,'barkSeal','hall','icePick','flareCase'],
  mine_office:[14,2,2,'underIce','cave','tripod','mineCart'],
  rim_lookout:[9,4,2.2,'barkSeal','spire','compass','ridgeSign'],
  notary_cell:[9,2,2.2,'enamel','shop','ledger','noticeBoard'],
  sunwell_tea_hall:[14,2,2.7,'oxblood','inn','tankards','kettle'],
  well_oil_booth:[12,2,2.4,'barkSeal','shop','lamp','soulRack'],
  frost_notary_desk:[11,2,2.2,'enamel','bay','rationScale','ticketBox'],
  valve_foundry:[14,2,2.3,'underIce','hall','handwheel','closedLoop'],
  stoker_mess:[13,2,2.5,'oxblood','hall','stew','logBin'],
  dried_meat_stall:[12,2,2.8,'oxblood','shop','antlers','jerky'],
  copper_pipe_depot:[15,2,2.2,'underIce','hall','calorimeter','closedLoop'],
  trestle_watch:[12,2,2.4,'barkSeal','spire','icePick','pickStand'],
  gallery_lantern_shop:[11,2,2.6,'oxblood','bay','lamp','flareCase'],
  steam_noodle_bar:[12,2,2.3,'barkSeal','vent','kettle','stew'],
  fur_trapper_guild:[14,2,3,'oxblood','inn','antlers','pelts'],
  ledge_bunkhouse:[14,3,2.9,'oxblood','inn','lamp','logBin'],
  votive_chandlery:[11,2,2.8,'enamel','shop','sunSeal','votive'],
  warm_reading_room:[13,2,2.6,'enamel','bay','ledger','radiator'],
  cable_freight_shed:[14,2,2.2,'barkSeal','hall','cableReel','sled'],
  rope_ticket_booth:[11,2,2.4,'oxblood','shop','ticketRoll','ticketBox'],
  pulley_smith:[13,2,2.1,'underIce','vent','spanner','serviceTools'],
  windbreak_soup:[12,2,2.5,'barkSeal','hall','stew','kettle'],
  ridge_rescue_hut:[13,2,2.9,'oxblood','cave','snowshoes','sled'],
  rim_lamp_depot:[12,2,2.6,'underIce','bay','compass','flareCase'],
  timber_bunk:[8,1,2.4,'barkSeal','hut','snowshoes','logBin'],
  ring_flat:[11,2,1.7,'underIce','cave','lamp','radiator'],
  terrace_house:[13,2,3.7,'oxblood','inn','silverLens','pelts'],
  ledge_suite:[16,3,3.1,'oxblood','tribune','travelClock','tripod']
}

function gable(k,w,h,z,d) {
  const a=Math.atan2(2*h,w),l=Math.hypot(w/2,h)
  for(const s of sides) {
    k.box('barkSeal',s*w/4,h/2,z,l+.18,.32,d,0,0,-s*a)
    k.box('blueRoof',s*w/4,h/2+.29,z,l+.33,.35,d+.16,0,0,-s*a)
    if(k.lod) for(let j=1;j<6;j++)k.box('rime',s*w*j/12,h*(1-j/6)+.49,z,.14,.12,d,0,0,-s*a)
    icicles(k,s*w*.42,.07,z+d/2,w*.15,5)
    for(const end of sides) k.rod('feed',[0,h,z+end*d/2],[s*w/2,0,z+end*d/2],.109)
  }
  for(let i=0;i<9;i++)k.box('barkSeal',0,h*(i+.5)/9,z,w*(1-i/9),h/9,d-.54)
  k.box('bank',0,h+.46,z,.5,.23,d+.18)
}

// 窗台是局部原点。两层玻璃间留空气层，外侧木套向两旁展开。
function doubleFrostBay(k,w,h,lit,hot) {
  k.box('hoist',0,h/2,.04,w+.22,h+.18,.13)
  k.box(lit?'lampwick':'floe',0,h/2,.13,w,h,.04)
  if(k.lod===2)k.box('steam',0,h/2,.29,w,h,.025)
  for(const s of sides) {
    k.box('barkSeal',s*(w/2+.04),h/2,.24,.18,h+.26,.53,0,s*.34)
    k.box('rime',s*(w/2-.04),h/2,.32,.07,h,.045)
  }
  k.box('feed',0,h/2,.32,.08,h,.09)
  k.box('barkSeal',0,h*.66,.33,w,.09,.09)
  k.box('barkSeal',0,h+.1,.27,w+.43,.23,.65,.14)
  k.box('bank',0,h+.25,.27,w+.46,.13,.66,.14)
  k.box('rime',0,-.06,.23,w+.36,.14,.52)
  // 盘管折回两次，热时只在两端留霜，停暖后整道封冰。
  const r=w*.4
  for(let i=0;i<3;i++) {
    const y=-.22-i*.135
    k.rod(hot?'feed':'returnPipe',[-r,y,.2],[r,y,.2],.057)
    if(i<2) {
      const x=i?-r:r
      k.rod('feed',[x,y+.04,.2],[x,y-.175,.2],.061)
    }
    if(hot && k.lod===2)k.box('lampwick',0,y+.017,.256,w*.69,.024,.014)
  }
  for(const s of sides) {
    const y=s>0?-.49:-.22
    k.rod('hoist',[s*r,y,0],[s*r,y,.21],.08)
    k.box('rime',s*r,-.13,.43,.19,.13,.1)
  }
  if(!hot) k.box('floe',0,-.38,.29,w*.92,.49,.09)
}

// 铁拱与梯形侧玻璃共用起拱线。短锌檐收在楼层腰线以下。
function steamArchBay(k,w,h,lit,hot) {
  const r=Math.min(w*.37,h*.34),y=h-r,glass=lit?'lampwick':'floe'
  const run=w/2-r
  k.box('hoist',0,-.04,.25,w+.16,.15,.59)
  k.box(glass,0,y/2,.48,r*2,y,.07)
  // 用玻璃条填满扇面，和下方直窗共享方材批次。
  for(let i=0;i<5;i++) {
    const t=(i+.5)/5
    k.box(glass,0,y+t*r,.48,2*r*Math.sqrt(1-t*t),r/5,.07)
  }
  k.box('feed',0,y,.54,r*2,.09,.08)
  k.box('hoist',0,y*.5,.54,.075,y,.08)
  for(const s of sides) {
    k.box(glass,s*(r+run/2),y/2,.25,Math.hypot(run,.46),y,.07,0,s*Math.atan2(.46,run))
    k.box('hoist',s*r,y/2,.51,.095,y,.12)
    k.box('hoist',s*w*.5,y/2,.06,.12,y,.14)
    k.box('hoist',s*(r+.09),y+.06,.26,run+.19,.13,.56)
  }
  for(let i=-4;i<=4;i++) {
    const a=i*Math.PI/9,u=Math.sin(a),v=Math.cos(a)
    k.box('hoist',u*r,y+v*r,.49,.38*r,.13,.19,0,0,-a)
    if(!(i%2))k.rod('feed',[0,y,.55],[u*r,y+v*r,.55],.03)
  }
  k.box('hoist',0,h+.12,.32,w+.25,.13,.91,.49)
  k.box('bank',0,h+.205,.29,w+.22,.08,.87,.49)
  if(k.lod===2) {
    for(const s of sides)k.cylinder('floe',s*w*.46,h-.21,.7,.055,.006,s<0? .36:.24,5)
    k.rod('feed',[r,y*.32,.51],[r,y*.32,.68],.053)
    k.ring(hot?'brass':'returnPipe',r,y*.32,.68,.119,.03)
    k.box('hoist',r,y*.32,.68,.24,.033,.044,0,0,.6)
  }
}

function timberShutterBay(k,w,h,lit) {
  k.box('hoist',0,h*.5,.06,w,h+.22,.18)
  k.box(lit?'lampwick':'floe',0,h*.5,.17,w*.31,h,.06)
  for(const s of sides) {
    const x=s*w*.35
    k.box('barkSeal',s*w*.18,h*.5,.26,w*.08,h+.12,.41)
    k.box('barkSeal',x,h*.5,.28,w*.33,h,.26,0,s*.24)
    k.box('oxblood',x,h*.5,.42,.06,h,.06)
    for(const t of [.2,.81]) {
      k.box('hoist',x,h*t,.46,w*.39,.14,.105)
      k.box('hoist',s*w*.52,h*t,.45,.105,.25,.13)
      if(k.lod===2)k.box('feed',s*w*.25,h*t,.52,.056,.056,.034)
    }
  }
  k.box('bank',0,h+.11,.26,w+.27,.19,.64)
  k.box('barkSeal',0,-.08,.26,w+.19,.16,.61)
  if(k.lod===2) {
    k.rod('hoist',[0,h,.08],[0,h,.72],.05)
    k.rod('hoist',[0,h-.24,.42],[0,h,.68],.039)
    put(k,'lamp',0,h-.39,.69,.39)
  }
}

const alpineWindows={
  tribune:doubleFrostBay,bay:doubleFrostBay,shop:doubleFrostBay,
  hall:steamArchBay,inn:steamArchBay,vent:steamArchBay,
  cave:timberShutterBay,spire:timberShutterBay,hut:timberShutterBay
}
const windward=new Set(['snow_armory','smokehouse','cable_freight_shed','copper_pipe_depot','rim_lamp_depot'])
const loading=new Set(['mine_office','hunters_cache','cable_freight_shed','copper_pipe_depot','rim_lamp_depot','pulley_smith'])
const heating=new Set(['steam_sauna','valve_foundry','copper_pipe_depot','boiler_union','heatpipe_press','steam_noodle_bar'])

// 切掉山墙顶部两角。两坡上部按蓝瓦板宽缩进，端坡与斜脊沿同一切线收口。
function snowRoof(k,w,d,p,hip=true) {
  const half=w/2,angle=Math.atan2(p,half),cut=hip?d*.15:0
  const clip=half*.36
  const line=x=>p*(1-x/half)
  const slope=(s,a,b,depth)=>{
    k.box('blueRoof',s*(a+b)/2,line((a+b)/2)+.19,0,(b-a)/Math.cos(angle),.34,depth,0,0,-s*angle)
  }
  for(const s of sides) {
    slope(s,hip?clip:0,half,d)
    if(hip) {
      for(let i=0;i<8;i++)slope(s,clip*i/8,clip*(i+1)/8,d-2*cut*(1-(i+1)/8))
      for(let i=0;i<8;i++) {
        const u=(i+.5)/8
        k.box('blueRoof',0,p*(1-.36*u)+.17,s*(d/2-cut*(1-u)),2*clip*(i+1)/8,.26,
          Math.hypot(cut,.36*p)/8,s*Math.atan2(.36*p,cut))
      }
      for(const t of sides) k.rod('feed',[0,p+.39,s*(d/2-cut)],[t*clip,line(clip)+.39,s*d/2],.095)
    }
    const x=s*half*.81,y=p*.19+.35
    for(const t of [-.42,0,.42])k.box('hoist',x,y+.16,t*d,.14,.65,.15)
    k.rod('barkSeal',[x,y+.15,-d*.48],[x,y+.15,d*.48],.107)
    k.rod('feed',[x,y+.43,-d*.48],[x,y+.43,d*.48],.065)
    const end=hip?clip:0
    for(const t of sides)k.rod('feed',[s*half,.14,t*d/2],[s*end,line(end)+.14,t*d/2],.1)
    if(k.lod===2) for(let i=-4;i<=4;i++) {
      const len=.31+((i+5)%4)*.126
      k.cylinder('floe',s*(half-.06),.08-len/2,d*i*.108,.081,.006,len,5)
    }
  }
  // 横向原木封三角山墙，最上几层跟随切角往里收。
  for(let i=0;i<14;i++) {
    const u=i/14
    k.box('barkSeal',0,p*(i+.5)/14,0,(w-.52)*(1-u),p/14,d-.48-2*cut*Math.max(0,(u-.64)/.36))
  }
  k.box('bank',0,p+.4,0,.44,.23,d-2*cut+.12)
}

function windCap(k,x,y,z) {
  k.box('underIce',x,y-1.18,z,.98,2.36,.98)
  for(const s of sides)k.box('hoist',x+s*.39,y+.23,z,.105,.66,.64)
  for(const t of [0,.42]) {
    k.box('feed',x,y+t,z,1.36,.11,1.27)
    k.box('bank',x,y+t+.095,z,1.27,.085,1.2)
  }
}

function iceTerrace(k,w,d,p,tower) {
  k.box('blueRoof',0,.12,0,w,.35,d)
  for(const s of sides) {
    k.box('enamel',s*(w/2-.23),.56,0,.43,.92,d)
    for(let i=0;i<3;i++) {
      const y=.81+i*p*.185
      k.box('enamel',0,y/2,s*(d/2-.23),w*(1-i*.29),y,.49+i*.04)
      k.box('rime',0,y+.08,s*(d/2-.23),w*(1-i*.29)+.08,.18,.6+i*.04)
    }
    if(tower)continue
    const x=s*w*.285
    pipe(k,[x,.18,0],[x,2.17,0],.24)
    pipe(k,[x,2.17,0],[s*.94,2.17,0],.21)
  }
  if(tower)return
  k.cylinder('hoist',0,1.42,0,1.21,1.49,2.6,12)
  k.vault('brass',0,2.72,0,1.58,1.29)
  for(let i=0;i<3;i++)k.ring('feed',0,2.22+i*.23,0,1.28,.085,tau/4)
  k.cylinder('feed',0,4.06,0,.24,.38,.31)
}

// 盐盒长坡朝货场，短坡下的吊梁挑向街道，绳尾贴近檐口。
function saltboxRoof(k,w,d,p,inset=0) {
  const ridge=-.27*w
  for(const s of sides) {
    const run=w*.5-s*ridge
    k.box('blueRoof',ridge+s*run*.5,p*.5+.17,0,Math.hypot(run,p),.34,d,0,0,-s*Math.atan2(p,run))
    const x=ridge+s*run*.82,y=p*.18+.48
    for(const t of sides)k.box('hoist',x,y,t*d*.39,.14,.5,.16)
    k.rod('barkSeal',[x,y+.18,-d*.45],[x,y+.18,d*.45],.107)
  }
  for(let i=0;i<12;i++)k.box('barkSeal',ridge*i/12,p*(i+.5)/12,0,(w-.55)*(1-i/12),p/12,d-.54)
  k.box('feed',ridge,p+.32,0,.34,.17,d)
  const f=d/2-inset
  k.box('barkSeal',ridge,p*.49,f-.16,.36,.42,3.06)
  k.rod('hoist',[ridge,p*.09,f-.31],[ridge,p*.44,f+1.08],.108)
  k.ring('hoist',ridge,p*.49-.33,f+1.07,.36,.094)
  k.rod('feed',[ridge,p*.49-.33,f+.91],[ridge,p*.49-.33,f+1.26],.12)
  k.rod('barkSeal',[ridge+.35,p*.49-.33,f+1.07],[ridge+.35,-.64,f+1.07],.046)
  k.ring('hoist',ridge+.35,-.73,f+1.07,.13,.044)
}

// 动件使用建筑坐标，避免把屋脊的局部变换重复应用到独立批。
function steamHoods(k,ctx,w,h,z,p) {
  const y=h+p+.68
  for(const s of sides) {
    const x=s*w*.24
    k.cylinder('feed',x,h+(p+.68)/2,z,.64,.78,p+.68,8)
    k.cylinder('hoist',x,y,z,.83,.83,.27,8)
    k.cylinder('feed',x,y+.39,z,.41,1.03,.53,8)
    const hot=ctx.heatOn!==false
    if(hot && s<0)plume(k,ctx,'eave'+s,x,y+.67,z,.84)
    const rotor=m=>{
      for(let i=0;i<6;i++)m.at(0,0,0,()=>m.box('feed',.37,0,0,.29,.54,.14,0,.69),i*tau/6)
      m.box('feed',0,.29,0,.81,.08,.81)
    }
    if(k.lod===2 && hot)motion(k,ctx,'cowl'+s,[x,y+.74,z],rotor,t=>({yaw:s*t*1.45}))
    else k.at(x,y+.74,z,rotor)
  }
}

export function build(raw,ctx) {
  const k=studio(raw,ctx)
  const id=ctx.id.split('.').at(-1)
  const [w,n,pitch,wall,form,badge,goods]=elevations[id]
  const bay=windward.has(id)?timberShutterBay:alpineWindows[form]
  const hot=ctx.heatOn!==false
  const h=3.32*n,d=7+n*1.47,front=-2.63,z=front-d/2
  k.contact(0,0,z,w+1,d+1)
  k.box('underIce',0,-.51,z,w+.57,2,d+.35)
  k.box(wall,0,h/2,z,w,h,d)
  const steam=heating.has(id),cargo=loading.has(id)
  const civic=form==='spire'||['heat_committee','ice_clinic','furnace_school','warm_reading_room'].includes(id)
  const rise=pitch*(steam?1.16:1.52)
  k.at(0,h,z,()=>{
    if(civic)iceTerrace(k,w+.74,d+.74,pitch,form==='spire')
    else if(cargo)saltboxRoof(k,w+1.4,d+1.4,rise)
    else {
      snowRoof(k,w+1.4,d+1.4,rise,!steam)
      if(!steam)windCap(k,w*.24,rise*.61+1.47,-d*.19)
    }
  })
  if(steam)steamHoods(k,ctx,w,h,z,rise)
  for(const s of sides) {
    const x=s*(w/2-.12)
    k.box('hoist',x,h/2,front,.32,h,.41)
    k.rod('hoist',[x,-3,z-1],[x,0,front],.24)
    if(k.lod)for(let j=0;j<n;j++){
      const y=j*3.32
      if(s<0)k.box('barkSeal',0,y+.17,z,w+.35,.29,d+.38)
      const sideBay=id==='furnace_school'?steamArchBay:bay
      for(const b of [1,2])k.at(x+s*.14,y+1,front-d*b/3,()=>sideBay(k,1.22,1.51,b===1,hot),s*tau/4)
      const count=w>=13?2:1
      for(let i=0;i<count;i++) {
        if(form==='bay' && j===1)continue
        // 议事台的窗落在两列旗帜之间。商棚和廊下压低窗帽，避开承檐梁。
        const colonnade=form==='tribune'
        const wx=colonnade?3.365+i*2.37:count===1?Math.min(w*.31,2.98):2.8+i*(w*.5-4.29)
        const gallery=colonnade && j===1
        const underCanopy=j===0 && (form==='shop'||form==='hall')
        const wh=gallery?1.12:underCanopy?1.27:1.61
        k.at(s*wx,y+(gallery?1.71:.96),front,()=>bay(k,colonnade?1.15:1.47,wh,(j+i)%3!==2,hot))
      }
      k.rod('barkSeal',[x,y+.38,front+.08],[x-s*.54,y+2.93,front+.08],.119)
    }
    pipe(k,[x,-.36,front+.55],[x,h,front+.55],.21,s===1?'feed':'returnPipe')
    pipe(k,[x,1,front+.55],[x,1,z-d/2],.19)
    k.box('barkSeal',s*1.22,1.6,-1.31,.21,3.2,2.63)
    k.rod('feed',[s*1.23,1.85,-1.78],[s*1.82,3.09,-.39],.093)
    k.box('oxblood',s*.55,1.34,-.34,1.07,2.7,.16)
    k.ring('brass',s*.21,1.24,-.21,.106,.034)
    put(k,'lamp',s*1.35,1.83,-.53,.7)
  }
  k.at(0,3.09,-1.48,()=>gable(k,4.1,1.16,0,2.54))
  put(k,badge,0,3.12,-.58,.89)
  if(k.lod) {
    put(k,goods,-w*.31,0,-1.41,1.21)
    put(k,'calorimeter',w*.43,.44,-1.86)
  }
  const a=w*.32
  switch(form) {
    case 'tribune':
      k.box('underIce',0,4.47,-1.63,w,.57,2.12)
      for(const s of sides) for(let j=0;j<3;j++){
        const x=s*(2.18+j*2.37)
        k.cylinder('enamel',x,2.08,-1,.37,.49,4.19,8)
        k.box('hoist',x,4,-1,1,.48,1)
        k.box('oxblood',x,7.32,-2.18,.76,3.79,.16)
        put(k,'sunSeal',x,7,-2,.47)
      }
      k.add('railing',{w:w-.4,y:4.73,z:-.68,mat:'iron'})
      put(k,badge,0,h+.08,front+.76,1.45)
      break
    case 'cave':
      for(const s of sides)for(let i=0;i<3;i++){
        const x=s*(w*.5+.49-i*.34)
        k.cylinder('underIce',x,h*.36-i*.34,z+i*1.38,.97,1.53,h*1.31,6)
        k.cylinder('bank',x,h*1.015-i*.34,z+i*1.38,.43,1,.32,6)
      }
      for(let i=-4;i<=4;i++)k.box('rime',i*.54,3.09+Math.sqrt(6-i*i*.29),-.64,.61,.76,.9,0,0,-i*.21)
      break
    case 'spire':
      k.cylinder('underIce',0,h+2,z,2.52,2.6,6,8)
      k.cylinder('blueRoof',0,h+8,z,.12,3,6,8)
      k.rod('feed',[0,h+10,z],[0,h+12,z],.11)
      put(k,badge,0,h+2,z+2.61,1.7)
      put(k,'bell',0,h+10.76,z)
      for(const s of sides)k.box('floe',s*1.43,h*.62,front+.21,.49,h*.51,.2)
      break
    case 'vent':
      if(!steam) {
        k.cylinder('underIce',-a,h+.69,z,.61,.93,4,8)
        k.cylinder('feed',-a,h+2.76,z,.81,.8,.32)
        plume(k,ctx,'eave-1',-a,h+2.93,z,.93)
      }
      break
    case 'hall':
      for(const s of sides) {
        k.box('hoist',s*a,2.83,-1.54,a*.97,.35,2.23)
        k.box('bank',s*a,3.13,-1.54,a*.97,.23,2.27)
        for(const p of sides)k.box('barkSeal',s*a+p*a*.41,1.43,-.66,.19,2.86,.21)
        icicles(k,s*a,2.78,-.45,a*.91)
      }
      break
    case 'bay':
      for(const s of sides) {
        k.box(wall,s*a,4.79,-1.86,3.68,3,1.62)
        k.at(s*a,3.94,-1.03,()=>bay(k,2.91,1.82,true,hot))
        k.at(s*a,6.22,-1.89,()=>gable(k,4,1.43,0,2.93))
        for(const p of sides) k.rod('hoist',[s*a+p,2,-2.64],[s*a+p,3.46,-1.06],.12)
      }
      break
    case 'inn':
      k.box('barkSeal',0,3.24,-1.49,w,.27,2.28)
      k.add('railing',{w,y:3.4,z:-.42,mat:'iron'})
      for(const s of sides) {
        k.rod('feed',[s*a,3.24,-.61],[s*a,5,-.61],.067)
        put(k,'lamp',s*a,4.81,-.61,1.26)
      }
      break
    case 'shop':
      for(let i=0;i<7;i++) k.box(i%2?'felt':'enamel',-a+(.3*i-.9),2.65,-1.47,.31,.13,2.1,.25)
      put(k,badge,a,1.31,-1.43)
      break
    case 'hut':
      pipe(k,[-a,.68,-1.28],[-a,3.65,-1.28],.29)
      put(k,'radiator',a,.17,-1.61)
      break
  }
}

// 街屋只用静态构件，前景保持原有低檐和视线。
export function buildInfill(raw,lot,ctx={}) {
  const k=studio(raw,ctx)
  const w=Math.min(16.8,(lot.solid?.width??18)-.8)
  const d=Math.min(12,(lot.solid?.depth??14)-1)
  const v=Math.abs(lot.variant??0)|0
  const n=lot.lowFront?1:Math.max(2,Math.min(3,(lot.stories||2)===1?2+(v%2):lot.stories))
  const story=3.28,h=n*story,pitch=lot.lowFront?1.25:2.45+(v%3)*.55
  const front=-.22,z=front-d/2
  const upper=['oxblood','barkSeal','oxblood','enamel','underIce','oxblood'][v%6]
  const ground=v%3===0?'underIce':v%3===1?'barkSeal':upper
  const badges=['antlers','pressure','sunSeal','snowshoes','compass','kettle']
  const extras=['radiator','pelts','sled','oreBasket','calorimeter','logBin']
  const bay=[doubleFrostBay,steamArchBay,timberShutterBay][v%3]
  const hot=ctx.heatOn!==false

  k.contact(0,0,z,w+1,d+1)
  k.box('underIce',0,-.45,z,w+.46,1.52,d+.36)
  // 底层石木基段 + 上层微微挑出的北欧红漆木构
  k.box(ground,0,story*.5,z,w,story,d)
  if(n>1) k.box(upper,0,story+(h-story)*.5,z+.11,w+.22,h-story,d+.22)
  k.at(0,h,z+.08,()=>{
    if(lot.lowFront)gable(k,w+1.26,pitch,0,d+1.26)
    else if(v%3===2)saltboxRoof(k,w+1.26,d+1.26,pitch,.74)
    else {
      snowRoof(k,w+1.26,d+1.26,pitch,v%3===0)
      windCap(k,(v%2?1:-1)*w*.28,pitch*.58+1.44,-d*.14)
    }
  })
  if(!lot.lowFront && v%3!==2 && k.lod && (v%2===0 || n===3)) {
    k.box(upper,0,h+1.05,front+.04,3.2,2.1,2.2)
    k.at(0,h+2.08,front+.12,()=>gable(k,3.7,1.18,0,2.55))
    k.at(0,h+.34,front+1.16,()=>timberShutterBay(k,1.4,1.34,true))
  }
  // 挑檐横梁、托木、转角铁木柱与楼层腰线
  for(let j=1;j<n;j++) {
    const y=j*story
    k.box('barkSeal',0,y,z+.12,w+.48,.28,d+.48)
    k.box('rime',0,y+.18,front+.3,w+.46,.1,.26)
  }
  for(const s of sides) {
    const x=s*(w*.5-.14)
    k.box('hoist',x,h*.5,front+.08,.3,h,.36)
    if(k.lod) {
      for(let j=0;j<n;j++) {
        const y=j*story
        k.rod('barkSeal',[x,y+.35,front+.22],[x-s*1.05,y+story-.32,front+.22],.105)
      }
      // 底层木托撑承接二层微挑
      for(const u of [.18,.42]) k.rod('barkSeal',[s*w*u,story-.75,front+.05],[s*w*u,story-.04,front+.36],.11)
    }
    // 外挂垂直双铜暖管（供水铜管 + 回水青铜绿管）
    pipe(k,[x-s*.18,-.3,front+.34],[x-s*.18,h-.2,front+.34],.18,s>0?'feed':'returnPipe')
    if(k.lod===2) pipe(k,[x-s*.52,-.3,front+.32],[x-s*.52,story,front+.32],.12,s>0?'returnPipe':'feed')
    // 两侧窗列：底层店窗 + 上层暖黄双层窗
    k.at(s*w*.305,.94,front+.04,()=>bay(k,1.62,1.48,true,hot))
    for(let j=1;j<n;j++) {
      k.at(s*w*.315,j*story+.96,front+.24,()=>bay(k,1.42,1.54,(j+v+(s>0?1:0))%4!==3,hot))
    }
    if(k.lod && n>1) k.at(x+s*.25,story+.96,z,()=>bay(k,1.2,1.46,true,hot),s*tau/4)
    // 门框、暖色红门与雪堆墙脚
    k.box('barkSeal',s*1.1,1.48,front+.1,.22,2.96,.38)
    k.box('oxblood',s*.5,1.35,front+.04,.98,2.68,.16)
    k.ring('brass',s*.19,1.24,front+.15,.095,.028)
    k.ball('bank',s*w*.43,.22,front+.34,1.15,.36,.68)
  }
  // 居中上层窗
  for(let j=1;j<n;j++) k.at(0,j*story+.96,front+.24,()=>bay(k,1.44,1.56,(j+v)%3!==2,hot))
  // 水平横跨立面的供暖铜总管 + 红铜手轮阀
  pipe(k,[-w*.48,story-.22,front+.36],[w*.48,story-.22,front+.36],.15,'feed')
  if(k.lod) put(k,'handwheel',-w*.18,story-.22,front+.56,.52)
  // 木门斗雪顶雨棚 + 两侧条纹毡布店棚
  k.box('underIce',0,.09,front+.44,2.55,.18,.95)
  k.box('barkSeal',0,2.95,front+.56,3.8,.22,1.25,.2)
  k.box('blueRoof',0,3.1,front+.56,4.05,.18,1.36,.2)
  icicles(k,0,2.82,front+1.14,3.6,6)
  for(const s of sides) {
    k.rod('barkSeal',[s*1.65,2.08,front+.08],[s*1.65,2.92,front+1.02],.095)
    if(v%3!==2) {
      for(let i=0;i<5;i++) k.box(i%2?'felt':'enamel',s*w*.305+(i-2)*.42,2.76,front+.52,.42,.12,1.08,.24)
    }
  }
  if(k.lod) {
    // 悬吊黄铜灯笼、招牌挂件与门口木柴堆
    for(const s of sides) {
      k.rod('hoist',[s*1.85,2.85,front+.08],[s*1.85,2.85,front+.74],.042)
      put(k,'lamp',s*1.85,2.04,front+.74,.68)
    }
    k.rod('hoist',[w*.16,3.55,front+.22],[w*.16,3.55,front+1.04],.045)
    put(k,badges[v%badges.length],w*.16,2.84,front+.92,.72)
    put(k,'logBin',-w*.36,0,front+.48,.78)
    put(k,extras[v%extras.length],w*.37,0,front+.48,.76)
  }
}
