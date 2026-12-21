import { assembleCityRoom, commonCityFurniture } from '../../building.js'
import { paint, repeat, sides, slug } from './materials.js'
import { prop, vine, plant } from './props.js'
const {PI,cos,sin}=Math

// 逐项对应实册 zones 的次序。操作面以 roomId 定位，包含穿插在前厅与侧室之间的楼上工作面。
// @ 表示由 I2 按 GLB 实测外包收边。其余为本城专用器物。
const plans={
  great_greenhouse:'glass nursery still mossBed fernery seeds herbAirer oilFlight rainSpout drying',
  elder_hall:'oath ledger oathScales knotArchive @refectory @archive councilSeat sunHarp windChimes',
  merchant_lodge:'trade cargoNet ledger canopyChart @refectory knotArchive score',
  winch_lift:'mill pulley score brake canopyChart transportHook ledger @daybed',
  ropeladder_tavern:'trade teaService brewVat hammock @refectory resinCask keyBoard cargoNet @daybed',
  distillery:'glass still alembicTree oilFlight herbAirer gauge resinTap @archive',
  apothecary:'herb oilFlight @apothecary',
  herbal_academy:'herb mortar oilFlight mossAtlas @archive alembicTree herbAirer @consultation @apothecary',
  bowyer:'trade bow quiver',
  steam_sawmill:'mill logSled brake gauge resinTap saw furnaceLamp pulley',
  hollow_oak:'oath oathScales knotArchive sunHarp rootSeal @altar dreamScreen echoStone',
  whisper_hollow:'root earHorn echoStone rootSeal @washstand dreamScreen cocoon scriptorium',
  moth_lodge:'moth eyepiece mask cocoon dreamScreen scriptorium',
  root_darkrooms:'root darkScreen eyepiece',
  flower_teahouse:'herb teaService tastingWheel herbAirer @refectory @hearth nursery @cabinet.t2 hammock',
  rain_baths:'rain @washstand rainSpout oilFlight teaService @cedarBath dreamScreen resinCask @daybed',
  zipline_station:'trade transportHook pulley canopyChart @refectory @archive cargoNet brake hammock',
  root_blackmarket:'moth mask resinCask cocoon ledger cargoNet darkScreen score scriptorium',
  branchrest_inn:'rain keyBoard ledger dreamScreen @daybed @cedarBath teaService @refectory knotArchive hammock',
  canopy_letters:'trade scriptorium press',
  light_shrine:'oath sunHarp @altar',
  notary_branch:'oath ledger knotArchive',
  archery_wager:'trade quiver score bow @casinoTable.t2 ledger @archive bullseye @refectory',
  caravan_post:'trade cargoNet ledger canopyChart pulley resinCask hammock',
  mire_watch:'bog canopyChart earHorn',
  mire_lamp_shack:'bog resinLamp lampOil',
  boot_dry_tavern:'bog teaService smoker',
  spore_herbalist:'bog sporeLog mortar',
  root_shrine:'root rootSeal earHorn',
  timber_tally_office:'mill score logSled',
  winch_ticket_booth:'mill pulley ledger',
  grease_rope_shop:'mill resinTap lampOil',
  lumber_guild_shed:'mill canopyChart saw',
  saw_sharpening_shop:'mill saw @hearth',
  resin_mess_hall:'mill @refectory smoker',
  hammock_loft:'trade keyBoard cargoNet hammock @daybed @cedarBath teaService windChimes hammock',
  knot_braider:'trade loom knotArchive',
  fletcher_booth:'trade quiver bow',
  hook_rental_desk:'trade transportHook score',
  canopy_tea_kiosk:'rain windChimes tastingWheel',
  amber_glass_shop:'glass oilFlight resinTap',
  knot_archive_pavilion:'oath knotArchive scriptorium',
  herb_sanctuary:'herb teaService @consultation',
  canopy_observatory:'rain eyepiece canopyChart',
  seed_vault_shop:'glass seeds nursery',
  glass_tea_terrace:'glass teaService nursery',
  root_hut:'bog resinLamp smoker hammock scriptorium @refectory @daybed dreamScreen @washstand @archive',
  trade_room:'trade cargoNet ledger @daybed knotArchive @refectory @archive',
  canopy_cabin:'herb teaService alembicTree hammock mossAtlas @refectory @daybed windChimes @apothecary',
  elder_loft:'oath sunHarp councilSeat @daybed scriptorium teaService knotArchive'
}
const palettes={
  glass:['tile','laneSylvane','plaster','cedarWood','copperPatina',0x5d9070],
  herb:['laneSylvane','herringbone','plaster','cedarWood','bronze',0x648452],
  oath:['herringbone','cedarWood','wood','darkWood','gold',0x846046],
  trade:['wood','bamboo','cedarWood','darkWood','bronze',0x9f553c],
  mill:['slate','wood','splitLog','darkWood','iron',0x88542c],
  rain:['bamboo','laneSylvane','plaster','cedarWood','copperPatina',0x36676f],
  root:['slate','darkWood','bark','basalt','copper',0x433452],
  bog:['wood','bamboo','bark','darkWood','copperPatina',0x466050],
  moth:['darkWood','herringbone','wallpaper','basalt','brass',0x774967]
}
function trestle(p,h) {
  const cap=Math.min(h,.12)
  p.box('heart',0,h-cap/2,0,2.19,cap,1.09)
  if(h>.21)p.box('tar',0,h-.159,0,2,.092,.82)
  for(const s of sides){
    p.box('spur',s*.864,h*.5,0,.156,h,.902)
    if(h>.38){
      p.box('wire',s*.864,.126,0,.172,.044,.931)
      p.rod('peel',[s*.87,h*.4,0],[s*.44,h-.14,0],.081)
    }
  }
}

const mounts={
  // 缩放，台高，偏心 x/z。保留长锯、吊床和观测镜的纵深。
  still:[[.98,.98,.83],0,-.4,-.036],mossBed:[.94,.61],sporeLog:[.94,.74],
  herbAirer:[1],oilFlight:[1,.85],rainSpout:[[1,1,.61],0,0,-.48],
  ledger:[1,.85],oathScales:[.95],knotArchive:[.97,.04],councilSeat:[[1,1,.83],0,0,.04],
  windChimes:[.9,.048],cargoNet:[.95,.024],canopyChart:[1],score:[1,.31],
  brake:[.91,.78],pulley:[1,.79],teaService:[1,.814],brewVat:[[.98,1,.66]],
  hammock:[[.69,.91,.99],.11],resinCask:[.83,0,0,-.14],alembicTree:[.86,.26],
  gauge:[1,.82],resinTap:[[1,1,.657],0,0,-.21],quiver:[1,.29],mortar:[.9,.82],
  mossAtlas:[1,.85],logSled:[.676,.109],saw:[1,.48],furnaceLamp:[1,.025],
  rootSeal:[1,.75],dreamScreen:[.88,.18],echoStone:[.98,.24],earHorn:[1,.47,0,-.32],
  cocoon:[1,.26],eyepiece:[[1,1,.6],.027,0,.053],mask:[1,.84],tastingWheel:[[1,1,.71],.32],
  keyBoard:[1,.76,0,-.22],press:[1],bullseye:[1,.034],resinLamp:[1,.83],lampOil:[1,.81],smoker:[.94]
}
function nursery(p,item){
  const {box,ball,rod}=p
  trestle(p,.76)
  box('tar',0,.838,0,1.96,.156,.95)
  box('shade',0,.938,0,1.89,.056,.89)
  for(const a of sides)box('wire',0,.894,a*.471,1.96,.048,.026)
  for(let i=-1;i<=1;i++){
    const x=i*.66
    if(item==='seeds'){
      p.cyl('flask',x,1.256,0,.23,.249,.58)
      p.cyl('knot',x,1.581,0,.24,.225,.084)
      repeat(9,(j,a)=>ball(i?'dawnleaf':'orchid',x+.128*cos(a),1.05+.047*j,.118*sin(a),.071,.071,.062))
      box('oath',x,1.24,.238,.191,.24,.03)
    }else{
      const h=1.59+.24*cos(i*3)
      rod('crown',[x,.94,0],[x,h,0],.027)
      for(const s of sides)for(let j=0;j<3;j++) {
        const u=x+s*(.23-.04*j),y=1.15+j*.167
        rod('shade',[x,y-.12,0],[u,y+.074,.19*s],.029)
        ball(j%2?'crown':'dawnleaf',u,y+.07,.2*s,.108,.065,.133)
      }
      if(item==='nursery')repeat(6,(j,a)=>{
        ball(j%2?'cream':'orchid',x+.15*cos(a),h,.16*sin(a),.117,.094,.11)
        if(!j)ball('bloom',x,h+.079,0,.082,.072,.087)
      })
    }
  }
}
function display(p,item) {
  const {box,rod,ring}=p
  if(['nursery','seeds','fernery'].includes(item))return nursery(p,item)
  if(item==='scriptorium'){
    trestle(p,.86)
    prop(p,'ledger',-.66,.86,-.17,.72)
    prop(p,'resinLamp',.77,.86,-.19,.61)
    box('oath',.109,.875,.067,.75,.024,.74,0,.178)
    for(let i=0;i<5;i++)box('tar',.058+i*.015,.89,.291-i*.108,.442,.005,.019,0,.178)
    rod('cane',[.46,.89,.1],[.708,1.56,-.041],.018)
    p.ball('cream',.68,1.51,-.02,.063,.163,.036)
  }else if(item==='darkScreen'||item==='loom'||item==='drying'||item==='transportHook'){
    for(const a of sides)box('peel',a*.982,1.14,0,.16,2.28,.36)
    box('heart',0,2.23,0,2.23,.168,.421)
    if(item==='transportHook'){
      for(const a of sides)prop(p,item,.48*a,.173,0,.94)
    }else if(item==='darkScreen'){
      repeat(12,i=>box('velvet',i*.15-.825,1.155,(i%2)*.069,.16,2.07,.105,0,0,0,0x341d40))
      prop(p,'mask',0,.66,.225,.86)
    }else{
      repeat(7,i=>{
        const x=(i-3)*.252
        rod('knot',[x,2.18,0],[x,.3,0],.023)
        repeat(4,j=>{
          if(item==='loom')ring(j%2?'cane':'verdigris',x,.57+j*.388,0,.101,.031)
          else p.ball(i%2?'orchid':'dawnleaf',x,.54+j*.411,0,.107,.15,.143)
        })
      })
      box('heart',0,.29,0,2.11,.153,.33)
    }
  }else if(item==='sunHarp'||item==='bow'){
    trestle(p,.14)
    for(const s of sides)prop(p,item,s*.13,.14,0,.92,s===1?0:PI)
  }else{
    const [scale,h=0,x=0,z=0]=mounts[item]
    if(h)trestle(p,h)
    if(item==='windChimes'||item==='cocoon'){
      for(const s of sides)rod('peel',[s*.91,0,0],[s*.61,2.21,0],.08)
      rod('heart',[-.84,2.21,0],[.84,2.21,0],.082)
      rod('knot',[0,1.759,0],[0,2.22,0],.02)
    }
    if(item==='bullseye'||item==='saw'||item==='pulley')box('tar',0,.6,-.236,.136,1.2,.185)
    prop(p,item,x,h,z,scale)
    if(['ledger','mortar','lampOil','resinLamp','mask','quiver','gauge','brake'].includes(item))
      prop(p,item==='resinLamp'?'lampOil':'resinLamp',-.839,h,.03,.55)
  }
}

// 半穹沿北墙外缘向后延展。近侧剖开，保留六道经肋与两层纬箍。
function skylight(p,s){
  const {x0,x1,z0,y}=s,w=x1-x0
  const r=w*.436,h=Math.min(4.1,r*.52)
  p.place((x0+x1)/2,y+3,z0-.42,()=>{
    p.k.vault('glass',0,0,0,1,1)
    repeat(12,(_,a)=>p.curve('verdigris',10,t=>{
      const theta=t*PI/2
      return [cos(a)*cos(theta),sin(theta),sin(a)*cos(theta)]
    },.012))
    for(const theta of [.04,.61,1.07])p.ring('wire',0,sin(theta),0,cos(theta),.008,PI/2)
    p.cyl('verdigris',0,1,0,.049,.127,.143)
    p.ball('bloom',0,1.12,0,.028,.073,.035)
  },0,[r,h,1.97])
}
function frond(p,x,y,z,size,dark){
  p.place(x,y,z,()=>{
    repeat(5,(i,a)=>{
      const u=cos(a),v=sin(a),lift=.46+.22*sin(i*7)
      p.rod('cane',[0,0,0],[u,lift,v],.028)
      p.box(dark?'shade':i%2?'crown':'dawnleaf',.68*u,lift*.73,.68*v,.47,.099,.96,-.38,PI/2-a)
    })
    p.ball(dark?'sap':'orchid',0,.51,0,.217,.302,.217)
  },0,size)
}
function canopy(p,s,style,key){
  const {x0,x1,z0,z1,y,floor}=s
  const {box,rod,ball,cyl,curve}=p
  const dim=['root','moth','bog'].includes(style)
  const top=floor>0||p.ctx.room.surfaces.length===1
  const glass=style==='glass',mill=style==='mill'
  if(top&&glass)skylight(p,s)
  const edge=(x,z,length,yaw,back)=>{
    const count=Math.round(length/3.86),step=length/count
    p.place(x,y,z,()=>{
      for(let i=0;i<=count;i++){
        const u=(i-count/2)*step
        const open=back?top:top||z+u*sin(-yaw)>-2
        const h=open?3.97+.36*cos(i*6.8):3
        const radius=dim ? .84:mill ? .54:.69
        cyl('peel',u,h/2,-.9,radius*.69,radius,h,9)
        for(const a of sides) {
          rod('peel',[u,1.72,-.88],[u+a*.76,.07,-1.21],.217)
          if(open)rod('peel',[u,2.48,-.67],[u+a*step*.42,3.66,-.48],.188)
        }
        for(const v of [.51,2.76])p.ring(mill?'chain':'knot',u,v,-.9,radius*(1-.31*v/h),.063,PI/2)
        if(!open)continue
        if(!mill)p.place(u,h-.23,-.96,()=>frond(p,0,0,0,(dim ? .73:.93)+.19*sin(i),dim),i*2.43)
        if(i===count)continue
        const mid=u+step/2
        if(!glass||!back) {
          curve('heart',8,t=>[u+t*step,2.96+.88*sin(PI*t),-.186],.127)
          curve(mill?'chain':'cane',6,t=>[u+t*step,2.83+.81*sin(PI*t),-.21],.045)
        }
        if(mill){
          box('tar',mid,3.12,-.63,step,.16,.19)
          prop(p,'pulley',mid,3.12,-.35,.71)
        }else if(dim){
          for(const a of sides)vine(p,mid+a*.73,3.57,-.58,.58,0,true)
          ball('sap',mid,3.293,-.12,.137,.24,.149)
        }else{
          rod('knot',[mid,3.82,-.19],[mid,3.449,-.19],.021)
          prop(p,style==='oath'?'windChimes':'resinLamp',mid,3.01,-.19,.43)
          if(i%2===0)vine(p,mid+.76,3.56,-.39,.61)
        }
      }
    },yaw)
  }
  edge((x0+x1)/2,z0,x1-x0,0,true)
  for(const side of sides)edge(side===1?x1:x0,(z0+z1)/2,z1-z0,-side*PI/2,false)
  if(floor!==0)return
  // 悬廊的两侧索桁落在矮墙外。林底改为木桩与湿生蕨带。
  for(const side of sides){
    const x=side*(x1+1.27)/2
    box(dim?'bog':'heart',x,.017,z1+.515,x1-1.27,.2,.58)
    const n=Math.ceil((x1-1.27)/2.5),d=(x1-1.27)/n
    for(let i=0;i<=n;i++){
      const u=side*(1.27+i*d)
      cyl('peel',u,.291,z1+.48,.112,.146,.77,7)
      if(i===n)continue
      if(dim)plant(p,'grass.tuft.2',u+side*d*.51,.089,z1+.55,.86,i)
      else {
        curve('knot',5,t=>[u+side*d*t,.55-.248*sin(t*PI),z1+.48],.037)
        if(i%2===0||key==='great_greenhouse')frond(p,u+side*d*.5,.114,z1+.613,.36,false)
      }
    }
  }
}

// 每个门洞只用一座弯木门冠。门额正面贴花，夹层下不额外加高。
function lintels(p){
  const {room}=p.ctx
  for(const w of room.partitions)for(const o of w.openings){
    const along=w.axis==='x',r=o.width*.5
    const x=along?o.center:w.at,z=along?w.at:o.center
    const under=!w.floor&&room.surfaces.some(s=>s.floor>0&&z-(along ? .31:r+.21)<s.z1)
    p.place(x,w.y,z,()=>{
      for(const a of sides){
        p.rod('wire',[a*(r+.026),2.414,.211],[0,2.625,.211],.029)
        p.box('crown',a*.26,2.543,.243,.436,.103,.075,0,0,-a*.317)
      }
      p.ball('sap',0,2.556,.25,.077,.103,.053)
      if(under)return
      p.curve('peel',8,t=>[(t-.5)*(2*r+.24),2.739+.347*sin(PI*t),0],.072)
      for(const a of sides)p.box('cane',a*(r+.09),2.787,0,.162,.236,.246)
      frond(p,0,3.041,0,.333,false)
    },along?0:-PI/2)
  }
}
function footbridge(p,style){
  const {room}=p.ctx,wet=['root','bog','moth'].includes(style)
  for(const c of room.corridors){
    if(c.theme!=='entry')continue
    const x=(c.x1+c.x0)/2
    for(let z=c.z1-.44,i=0;z>c.z0+.235;z-=.396,i++){
      if(room.stairs.some(s=>s.runs.some(q=>x+1>q.x0&&x-1<q.x1&&z+.21>q.z0&&z-.21<q.z1)))continue
      if(room.solids.some(q=>q.y===c.y&&Math.abs(x-q.x)<q.halfX+1&&Math.abs(z-q.z)<q.halfZ+.21))continue
      if(wet||style==='trade'||style==='mill')p.box(i%3?'heart':'spur',x,.038,z,1.61,.018,.356)
      for(const side of sides){
        const u=x+side*.703
        p.box(wet?'knot':'wire',u,.051,z,.05,.013,.397)
        if(i%2===1)p.box(wet?'sap':'crown',u-side*.104,.057,z,.246,.013,.121,0,.64*side)
      }
    }
  }
}
// 窗座保持 perimeter 的间距与朝向。林底用遮光百叶，暖房做分格花窗和苗架。
function lattice(p,style){
  const {k,box,rod,ball}=p
  let i=0
  return {...k,addModel(name,opt){
    if(name!=='interior.hallPendant'||opt.scale<.7)return k.addModel(name,opt)
    // 把已有挂灯位换成悬篮。最下方垂花也在角色净空以上。
    p.place(opt.x,opt.y,opt.z,()=>{
      const dark=style==='root'||style==='moth'
      repeat(3,(_,a)=>rod('knot',[0,1.79,0],[.61*cos(a),.784,.61*sin(a)],.028))
      p.ring('wire',0,.782,0,.604,.046,PI/2)
      p.cyl('knot',0,.659,0,.591,.322,.247,11)
      p.cyl('shade',0,.81,0,.559,.564,.071)
      ball(dark?'sap':'light',0,.351,0,.245,.302,.245)
      repeat(9,(i,a)=>{
        const u=cos(a),v=sin(a),x=.608*u,z=.608*v,h=.526+.231*sin(i*7)
        rod('crown',[.36*u,.844,.36*v],[x,h,z],.032)
        ball(i%2?'crown':'shade',.51*u,.851,.51*v,.171,.107,.161)
        ball(dark?'bloom':i%2?'orchid':'cream',x,h,z,.102,.143,.099)
      })
      frond(p,0,.879,0,.481,dark)
    },0,opt.scale)
  },add(name,opt){
    if(name!=='paperWindow'&&name!=='glassWindow')return k.add(name,opt)
    const dark=style==='root'||style==='moth'
    const bay=i++
    p.place(opt.x,opt.y,opt.z,()=>{
      box(dark?'tar':'flask',0,.823,0,1.61,1.64,.071)
      if(dark){
        repeat(8,j=>box(j%2?'peel':'tar',0,.124+j*.198,.074,1.54,.184,.102,-.23))
        for(const a of sides)rod('knot',[a*.217,.115,.149],[a*.617,1.59,.149],.025)
        prop(p,style==='root'?'rootSeal':'mask',0,.265,.14,[.62,.62,.188])
      }else{
        for(const a of sides)rod('verdigris',[a*.62,.051,.081],[0,1.56,.081],.026)
        for(let j=0;j<5;j++){
          const x=(j-2)*.294,h=.36+.229*cos(j*3+bay)
          rod('shade',[x,.051,.123],[x,h,.132],.021)
          ball(j%2?'dawnleaf':'crown',x+.055,h*.68,.126,.088,.061,.031)
          ball((j+bay)%2?'orchid':'cream',x,h,.124,.104,.121,.045)
        }
        box('heart',0,.094,.087,1.58,.19,.176)
      }
      for(const a of sides)box('heart',a*.768,.826,.09,.09,1.64,.122)
      box('wire',0,1.603,.09,1.64,.086,.13)
    })
  }}
}

// 隔墙上沿的枝架只使用已扣除门洞的墙段。低净空处只留藤编嵌线。
function boughs(p,style){
  const {room}=p.ctx
  const dim=['bog','root','moth'].includes(style)
  for(const s of room.solids){
    if(s.kind!=='wall')continue
    const along=s.halfX>s.halfZ,r=Math.max(s.halfX,s.halfZ)-.35
    if(r<.67)continue
    const open=s.y>0||room.surfaces.length===1||s.z-s.halfZ> -2.69
    p.place(s.x,s.y,s.z,()=>{
      for(const a of sides){
        p.curve('knot',6,t=>[r*(2*t-1),2.628-.166*sin(t*PI),a*.167],.028)
        for(const sign of sides)p.box('verdigris',sign*r,2.55,a*.159,.114,.244,.124)
      }
      if(!open)return
      const n=Math.max(1,Math.round(r*1.06))
      p.rod('peel',[-r,2.744,0],[r,2.744,0],.095)
      repeat(n,i=>{
        const x=((i+.5)/n*2-1)*r
        if(style==='mill'||style==='trade')prop(p,'pulley',x,2.806,0,.4)
        else{
          p.box('shade',x,2.849,0,Math.min(1.32,r*1.68/n),.16,.241)
          frond(p,x,2.888,0,.438,dim)
          if(p.fine)for(const a of sides){
            const u=x+a*.349,h=.222+.149*cos(i*4)
            p.rod('crown',[u,2.866,.138],[u+.09,2.866-h,.163],.026)
            p.ball(dim?'sap':'cream',u+.09,2.866-h,.169,.071,.094,.069)
          }
        }
      })
    },along?0:-PI/2)
  }
}

export function build(k,ctx) {
  const key=slug(ctx.hookId||ctx.id?ctx:{id:ctx.room.model}),p=paint(k,ctx)
  const [style,...items]=plans[key].split(' ')
  if(!ctx.room){
    if(items[0].startsWith('@'))k.add('table')
    else display(p,items[0])
    return
  }
  const [floor,upper,wall,trim,metal,runner]=palettes[style]
  const dim=['root','moth'].includes(style)
  const interior=dim?{...ctx,addLight:spec=>{
    if(spec.kind!=='window')ctx.addLight?.(spec)
  }}:ctx
  const garden=dim||['herb','glass','rain'].includes(style)
  assembleCityRoom(garden?lattice(p,style):k,interior,{
    style:'timber',floor,upper,wall,trim,metal,runner,
    window:dim?'paperWindow':style==='oath'?'stainedWindow':'glassWindow',
    remap:dim?{paper:'velvet',daylight:'basalt',light:'crystal'}:{gold:metal},
    surface:s=>canopy(p,s,style,key),
    zone({index,w,d,fit}){
      const item=items[index]
      if(!item)return false
      p.box('tar',0,.012,0,w-.012,.022,d-.013)
      for(const side of sides){
        p.box('heart',0,.027,side*(d/2-.028),w-.026,.016,.045)
        for(const a of sides)p.box('wire',a*(w/2-.113),.036,side*(d/2-.064),.141,.012,.029,0,side*a*.41)
      }
      if(item.startsWith('@')){
        let placed
        k.withTransform({y:.019},()=>{placed=fit('interior.'+item.slice(1))})
        return placed
      }
      p.place(0,.024,0,()=>display(p,item),0,[w/2.36,1,d/1.24])
      return true
    },
    decorate(area){
      const {at,front}=ctx.room.zones.find(v=>v.roomId===area.id)
      const sun=style==='glass'||area.floor>0&&!dim
      p.light(area.id,[at.x+.41*(front.x-at.x),at.y+2.07,at.z+.41*(front.z-at.z)],
        dim?0x8de9d7:sun?0xffefae:0xffc27b,dim ? .51:sun ? .87:.7,6.6,0,1,
        {kind:sun?'window':'room',direction:[.22,-1,.36],shaft:sun,drop:1.94,pool:2.56})
    }
  })
  boughs(p,style)
  lintels(p)
  footbridge(p,style)
  commonCityFurniture(k,ctx)
}

export function smallRoom(k,ctx,shell) {
  if(ctx.room)return build(k,ctx)
  // 无场景时只校验套件与器物，实机一律走上方的分层装配。
  k.add(shell,{seed:ctx.seed,lights:false})
  build(k,ctx)
}

// 离线挂点目录由 atlas + cityInterior 的实册导出。游戏装配始终读取 ctx.room。
const catalogue={
  great_greenhouse:[["安神花",-3,0,2,-3,3],["精油釜",-15,0,-9,-14,-9],["再生苔",6,3,-14,6,-13],["蕨类育苗室",-15,0,0,-14,0],["采种间",-15,0,9,-14,9],["香草床",12,0,-12,13,-12],["花粉室",15,0,0,14,0],["雨水蓄池间",12,0,6,13,6],["晾花廊",-9,3,-14,-9,-13]],
  elder_hall:[["来客簿",-3,0,2,-3,3],["誓秤",-12,0,-6,-11,-6],["古契架",5,3,-11,5,-10],["会客室",-12,0,6,-11,6],["档案室",-4,0,-11,-4,-10],["议事间",6,0,-11,6,-10],["门厅",3,0,6,3,7],["阁间",-7,3,-11,-7,-10]],
  merchant_lodge:[["货网",-3,0,2,-3,3],["贸易账",-9,0,-12,-9,-11],["索道图",5,3,-12,5,-11],["会客室",0,0,-12,0,-11],["档案室",8,0,-12,8,-11],["阁间",-7,3,-12,-7,-11]],
  ropeladder_tavern:[["茶盏",-3,0,2,-3,3],["酒桶",-8,0,-13,-8,-12],["绳床",6,3,-13,6,-12],["雅座",8,0,-13,8,-12],["备餐间",-13,0,6,-13,7],["门厅",-3,0,9,-2,9],["储粮间",7,0,6,7,7],["阁间",-9,3,-13,-9,-12]],
  herbal_academy:[["研钵",-3,0,2,-3,3],["调香盘",-12,0,-7,-11,-7],["药谱",5,3,-10,5,-9],["书库",-10,0,-2,-10,-1],["研修室",-12,0,7,-11,7],["备课间",-4,0,-10,-4,-9],["教员室",6,0,-10,6,-9],["阁间",-7,3,-10,-7,-9]],
  steam_sawmill:[["进料架",-3,0,-12,-3,-11],["制动杆",9,0,-5,10,-5],["压力表",-6,3,-12,-6,-11],["原料库",9,0,5,10,5],["检修间",-12,0,6,-12,7],["门厅",3,0,6,3,7],["阁间",7,3,-12,7,-11]],
  whisper_hollow:[["听筒",-3,0,2,-3,3],["回声石",-8,0,-12,-8,-11],["根部封印",-7,3,-12,-7,-11],["净室",8,0,-12,8,-11],["隔离间",-13,0,6,-13,7],["门厅",6,0,6,6,7],["阁间",8,3,-12,8,-11]],
  moth_lodge:[["目镜",-3,0,2,-3,3],["蛾面具",1,0,-10,1,-9],["蜕茧",5,3,-10,5,-9],["门厅",3,0,6,3,7],["阁间",-8,3,-10,-8,-9]],
  flower_teahouse:[["茶具",-3,0,2,-3,3],["试饮盘",-7,0,-12,-7,-11],["干花架",5,3,-12,5,-11],["雅座",7,0,-12,7,-11],["备餐间",-12,0,6,-12,7],["门厅",-3,0,9,-2,9],["储粮间",6,0,6,6,7],["阁间",-8,3,-12,-8,-11]],
  rain_baths:[["梳洗台",-3,0,2,-3,3],["落水阀",-8,0,-13,-8,-12],["香油盘",-7,3,-13,-7,-12],["茶憩间",8,0,-13,8,-12],["蒸室",-13,0,6,-13,7],["门厅",-3,0,9,-2,9],["司水间",7,0,6,7,7],["阁间",8,3,-13,8,-12]],
  branchrest_inn:[["房匙板",-8,0,3,-7,3],["住客簿",-13,0,-8,-12,-8],["更衣屏",-6,3,-12,-6,-11],["树影客房",-13,0,0,-12,0],["雨棚浴间",-13,0,8,-12,8],["香茶室",10,0,-11,11,-11],["配膳间",13,0,0,12,0],["藤编账房",10,0,5,11,5],["吊床间",7,3,-12,7,-11]],
  archery_wager:[["箭袋",3,0,2,3,3],["计分台",-13,0,-7,-12,-7],["弓具架",-6,3,-13,-6,-12],["私局",-13,0,7,-12,7],["兑付间",10,0,-6,11,-6],["账房",10,0,6,11,6],["观局席",0,0,-13,0,-12],["阁间",7,3,-13,7,-12]],
  root_hut:[["会客厅",-3,0,2,-3,3],["起居间",-11,0,-7,-10,-7],["卧房",4,3,-10,4,-9],["书斋",-11,0,0,-10,0],["膳间",-11,0,7,-10,7],["客房",11,0,-7,10,-7],["衣帽间",11,0,0,10,0],["盥洗间",11,0,7,10,7],["藏书间",-7,3,-10,-7,-9]],
  trade_room:[["会客厅",5,0,4,4,4],["起居间",-10,0,0,-9,0],["卧房",4,3,-9,4,-8],["书斋",7,0,-3,8,-3],["膳间",0,0,-9,0,-8],["藏书间",-6,3,-9,-6,-8]],
  canopy_cabin:[["会客厅",-3,0,2,-3,3],["起居间",9,0,-4,10,-4],["卧房",-5,3,-10,-5,-9],["书斋",9,0,4,10,4],["膳间",-7,0,-10,-7,-9],["客房",4,0,-10,4,-9],["门厅",-3,0,6,-3,7],["藏书间",7,3,-10,7,-9]],
  elder_loft:[["会客厅",-3,0,2,-3,3],["起居间",-13,0,0,-12,0],["卧房",7,3,-11,7,-10],["书斋",-4,0,-11,-4,-10],["膳间",7,0,-11,7,-10],["藏书间",-8,3,-11,-8,-10]]
}
export const zones=Object.fromEntries(Object.entries(catalogue).map(([id,rows])=>[
  id,rows.map(([label,x,y,z,u,v])=>({label,at:[x,y,z],front:[u,y,v]}))
]))
