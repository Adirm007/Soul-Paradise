import { PointLight } from '../../../three.module.js'
import { assembleCityRoom, commonCityFurniture, roomVisible } from '../../building.js'
import { paint, repeat, sides, slug } from './materials.js'
import { modelSpec } from '../../models.js'
import { prop, vine, plant, props } from './props.js'
const {PI,cos,sin}=Math

// 逐项对应实册 zones 的次序。操作面以 roomId 定位，包含穿插在前厅与侧室之间的楼上工作面。
// @ 表示由 I2 按 GLB 实测外包收边。其余为本城专用器物。
const plans={
  great_greenhouse:'glass nursery still mossBed fernery seeds herbAirer oilFlight rainSpout drying',
  elder_hall:'oath ledger oathScales knotArchive @refectory @archive councilSeat sunHarp windChimes',
  merchant_lodge:'trade cargoNet ledger canopyChart @refectory knotArchive score',
  winch_lift:'mill pulley score brake canopyChart transportHook ledger @daybed',
  ropeladder_tavern:'trade ledger brewVat hammock @refectory resinCask keyBoard cargoNet @daybed',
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
  rain_baths:'rain @washstand rainSpout oilFlight lampOil @cedarBath dreamScreen resinCask @daybed',
  zipline_station:'trade transportHook pulley canopyChart @refectory @archive cargoNet brake hammock',
  root_blackmarket:'moth mask resinCask cocoon ledger cargoNet darkScreen score scriptorium',
  branchrest_inn:'rain keyBoard ledger dreamScreen @daybed @cedarBath resinLamp @refectory knotArchive hammock',
  canopy_letters:'trade scriptorium press',
  light_shrine:'oath sunHarp @altar',
  notary_branch:'oath ledger knotArchive',
  archery_wager:'trade quiver score bow @casinoTable.t2 ledger @archive bullseye @refectory',
  caravan_post:'trade cargoNet ledger canopyChart pulley resinCask transportHook',
  mire_watch:'bog canopyChart earHorn',
  mire_lamp_shack:'bog resinLamp lampOil',
  boot_dry_tavern:'bog resinCask smoker',
  spore_herbalist:'bog sporeLog mortar',
  root_shrine:'root rootSeal earHorn',
  timber_tally_office:'mill score logSled',
  winch_ticket_booth:'mill pulley ledger',
  grease_rope_shop:'mill resinTap lampOil',
  lumber_guild_shed:'mill canopyChart saw',
  saw_sharpening_shop:'mill saw @hearth',
  resin_mess_hall:'mill @refectory smoker',
  hammock_loft:'trade keyBoard cargoNet hammock @daybed @cedarBath ledger windChimes hammock',
  knot_braider:'trade loom knotArchive',
  fletcher_booth:'trade quiver bow',
  hook_rental_desk:'trade transportHook score',
  canopy_tea_kiosk:'rain windChimes tastingWheel',
  amber_glass_shop:'glass oilFlight resinTap',
  knot_archive_pavilion:'oath knotArchive scriptorium',
  herb_sanctuary:'herb mortar @consultation',
  canopy_observatory:'rain eyepiece canopyChart',
  seed_vault_shop:'glass seeds nursery',
  glass_tea_terrace:'glass teaService nursery',
  root_hut:'bog resinLamp smoker hammock scriptorium @refectory @daybed dreamScreen @washstand @archive',
  trade_room:'trade cargoNet ledger @daybed knotArchive @refectory @archive',
  canopy_cabin:'herb mossBed alembicTree hammock mossAtlas @refectory @daybed windChimes @apothecary',
  elder_loft:'oath mossAtlas councilSeat @daybed scriptorium ledger knotArchive'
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
    if(item==='sunHarp')prop(p,item,-.38,.14,0,.92)
    else for(const s of sides)prop(p,item,s*.13,.14,0,.92,s===1?0:PI)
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
  if(ctx.room.planV4){
    assembleCityRoom(k,interior,{
      clusterDetail:treeRoom(p,key,style,items),
      clusterBase(kit,c,w,d){
        if(c.feature!=='winch')return
        const q=paint(kit,ctx)
        q.place(0,0,0,()=>{
          for(const s of sides){
            q.box('heart',0,.14,s*.84,4.22,.28,.32)
            q.box('chain',s*1.62,.34,0,.52,.26,2.25)
            for(const t of sides)q.cyl('wire',s*1.64,.49,t*.92,.077,.077,.1,6)
          }
          // 张紧器与备用缆在主轴下方。横向留出鼓轮的行程。
          for(const x of [-.66,.66]){
            q.box('plank',x,.261,0,1.16,.122,1.67)
            for(let j=0;j<3;j++)q.ring(x<0?'rope':'chain',x,.369+j*.093,.08,.393-j*.024,.051,PI/2)
            q.rod('wire',[x-.38,.353,.67],[x+.38,.353,.67],.053)
          }
        },0,[w/4.35,1,d/2.44])
      },
      mountLamps(group,points){
        if(key!=='root_darkrooms'||!resinActive(ctx))return
        for(const [i,position] of points.entries()){
          const name='resin-wall-'+i
          if(group.getObjectByName(name))continue
          const light=new PointLight(0xffcf97,3.1,4.3,1.55)
          light.position.fromArray(position)
          light.name=name
          group.add(light)
        }
      },
      slabDetail(kit,surface){
        if(key!=='root_darkrooms')return
        const slab=ctx.room.planV4.slabs.find(s=>s.id===surface.slabId)
        if(slab?.kind!=='stage')return
        const [a,,b]=slab.outline,z=(a.z+b.z)*.5,q=paint(kit,ctx)
        q.box('spur',a.x+.042,slab.y+.014,z,.084,.026,b.z-a.z)
        q.box('wire',a.x+.088,slab.y+.026,z,.027,.025,b.z-a.z)
      },
      style:'timber',floor:'sylvaneFloorRing',upper:'sylvaneCarvedCedar',
      feature(kit,c,w,d){
        if(key==='great_greenhouse'&&!c.workface&&/\.(glassCase|displayIsland|mortarBench)$/.test(c.asset)){
          // 玻璃柜留给有标本登记的工作面，周围沿原换盆台穿插晾架与苗床。
          const q=paint(kit,ctx)
          const i=ctx.room.planV4.clusters.indexOf(c)
          if(c.asset.endsWith('.glassCase')&&i%2===0){
            prop(q,'herbAirer',0,0,0,Math.min(1,w/2.23,d/1.18))
          }else if(c.asset.endsWith('.displayIsland')||i%3===0){
            const scale=Math.min(1.24,w/1.94,d/1.22)
            prop(q,'mossBed',0,0,0,scale)
            for(const side of sides)prop(q,side>0?'flowers':'fern',side*w*.297,.466*scale,0,scale*.43)
          }else{
            const h=.53+i%3*.136
            q.box('heart',0,h/2,0,w*.93,h,d*.76)
            q.box('verdigris',0,h,0,w,.084,d)
            for(const side of sides)prop(q,side>0?'flowers':'fern',side*w*.244,h+.044,0,Math.min(.68,w*.268,d*.52))
          }
          return true
        }
        if(key==='branchrest_inn'&&c.asset.endsWith('.mortarBench')){
          const q=paint(kit,ctx)
          q.box('heart',0,.385,0,w*.92,.77,d*.84)
          q.box('peel',0,.801,0,w,.085,d)
          prop(q,c.at.z>1?'keyBoard':'flowers',0,.844,-d*.23,Math.min(.69,w*.45,d*.6))
          q.box('cream',0,.851,d*.214,w*.41,.016,d*.35,0,.08)
          return true
        }
        if(c.feature!=='winch')return false
        windingEngine(paint(kit,ctx),w,d)
        if(!unlit(ctx)){
          const {x,y,z}=c.at,offset=.37*d
          const slab=ctx.room.planV4.slabs.find(s=>s.kind==='floor'&&s.y===y)
          p.light('drum-lamp',[x+offset*sin(c.yaw),y+2.72,z+offset*cos(c.yaw)],0xffcf8d,2,6.2,0,1,
            {kind:'room',main:true,drop:2.72,floor:slab?.floor,slab:slab?.id})
        }
        return true
      },
      wall:dim?'rootBark':style==='mill'?'splitLog':wall,trim:dim?'sylvaneMossFoot':'sylvaneCarvedCedar',metal,runner,
      window:dim?'paperWindow':style==='oath'?'stainedWindow':'glassWindow',
      remap:{timberFrame:'sylvaneCarvedCedar',cedarShingle:'sylvaneRoofBark',wood:'sylvaneFloorRing',
        ...(dim?{paper:'velvet',daylight:'basalt',light:'crystal'}:{gold:metal})}
    })
    commonCityFurniture(k,ctx)
    return
  }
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

// 篷车驿的马具依附货架正面，层高取自实际模型。保留原有操作面和收货通道。
function tackRail(p,w,d,top){
  const z=d*.49,h=top-.17
  p.box('heart',0,h,z,w*.91,.14,.11)
  for(const s of sides){
    const x=s*w*.28
    p.rod('wire',[x,h,z],[x,h+.04,z+.17],.04)
    p.curve('rope',12,t=>[x+.14*sin(2*PI*t),h+.04-(s>0?.76:.61)*sin(PI*t),z+.12],.032)
    p.ring('wire',x,h-(s>0?.78:.63),z+.13,.101,.024)
  }
  prop(p,'ropeCoil',0,top,-d*.07,Math.min(.47,d*.56))
}

// 室内专用器物沿真实群落的朝向装配。柜上小物、睡榻垂帘和机械吊饰都不占操作面。
function treeRoom(p,key,style,items) {
  const {ctx}=p,{planV4:plan}=ctx.room
  const active=ctx.room.surfaces.find(s=>s.floor===ctx.floor)??ctx.room.surfaces.find(s=>s.y===ctx.at?.y)??ctx.room.surfaces[0]
  const slabs=plan.slabs.filter(s=>roomVisible(ctx,s.floor))
  const dim=style==='moth'||style==='root',herb=style==='herb'||style==='glass'
  const motifs=items.filter(v=>Object.hasOwn(props,v))
  const detail=motifs.length?motifs:style==='mill'?['saw','gauge']:['resinLamp','flowers']
  const elevation=Math.max(...slabs.map(s=>s.y))
  const work=plan.clusters.filter(c=>c.workface)
  const harp=work.find((c,i)=>!c.feature&&c.kind!=='hearth'&&detail[i%detail.length]==='sunHarp')
  if(slabs.some(s=>s.y===plan.door.inside.y))thresholdSlice(p,plan.door,dim)
  if(key==='root_darkrooms')rootChamber(p,slabs)
  const crown=work.find(c=>c.asset.includes('.ringTrunk.')&&c.at.y===0)
  const focus=work.find(c=>c.at.y===active.y)
  if(focus&&!focus.feature&&!unlit(ctx)){
    const {x,y,z}=focus.at
    p.light('tree-well',[x,y+2.18,z],dim?0x94dfd6:herb?0xe0ffac:0xffcc87,
      dim?.98:1.58,5.4,0,1,{kind:'bounce',floor:active.floor,slab:active.slabId,drop:2.18})
  }
  function canopyPost(p){
    if(active.y<=-2.35)return
    const h=Math.max(3.16,elevation+2.33)
    p.cyl('peel',0,h/2,0,.24,.43,h,10)
    for(const r of [.93,1.1,1.96])p.ring(r===1.1?'wire':'rope',0,r,0,.398,.044,PI/2)
    if(key==='hammock_loft'){
      // 木阁用穿柱吊杆、结绳和高低两串风铃，与暖房花篮、旅舍牌架分开。
      p.rod('cane',[-1.28,3.08,0],[1.28,3.08,0],.092)
      for(const sign of sides){
        const x=sign*1.13,drop=sign>0?.21:.46
        p.rod('rope',[0,3.66,0],[x,3.08,0],.036)
        p.rod('rope',[x,3.08,0],[x,3.08-drop,0],.025)
        prop(p,'windChimes',x,3.08-drop-.98,0,.5)
        p.curve('knot',8,t=>[t*x,3.08-.32*sin(PI*t),0],.023)
      }
      return
    }
    // 旅舍柱头做成四面钥匙牌，短斜撑托横梁，牌与梁间有两条吊绳。
    if(key==='branchrest_inn'){
      p.cyl('heart',0,3.22,0,.49,.58,.23,8)
      repeat(4,(_,t)=>p.place(0,0,0,()=>{
        p.box('heart',0,3.1,.76,.15,.18,1.28)
        p.rod('peel',[0,2.44,.27],[0,3.04,.96],.069)
        p.box('wire',0,3.11,1.31,.18,.21,.079)
        for(const side of sides)p.rod('rope',[0,3.11,1.16],[side*.29,2.78,1.16],.024)
        prop(p,'keyBoard',0,1.99,1.16,.55)
        frond(p,0,3.19,.87,.46,false)
      },t))
      return
    }
    repeat(5,(i,t)=>{
      const reach=herb?1.9:1.24
      const x=cos(t)*reach,z=sin(t)*reach
      p.rod('peel',[0,1.82,0],[x,2.89,z],.113)
      p.ball(i%2?'shade':'crown',x,2.83,z,.62,.42,.5)
      if(i%2){
        p.rod('rope',[x,2.89,z],[x,herb?2.09:2.83,z],.021)
        if(herb)p.cyl('wire',x,2.06,z,.23,.16,.08,8)
        prop(p,herb?'flowers':'windChimes',x,2.09,z,.38,t)
      }
    })
    if(key==='great_greenhouse'){
      const radius=Math.min(...plan.size)*.45
      repeat(9,(_,t)=>{
        const angle=t*.5-PI
        p.curve('verdigris',12,s=>{
          const a=s*PI/2
          return [radius*cos(angle)*cos(a),2.3+sin(a)*5,radius*sin(angle)*cos(a)]
        },.061)
      })
    }
  }

  // 与主体共用局部坐标与让视组，桌饰、吊索和树心不会悬在已隐藏的家具上方。
  return (kit,c,w,d)=>{
    const i=work.indexOf(c)
    if(i<0)return
    const q=paint(kit,ctx)
    if(key==='root_darkrooms'&&c.asset.endsWith('.paperBench')){
      // 原透光台上方搭遮光罩、翻片架和放大目镜。避开临通道的台缘。
      const back=-d*.39
      if(!c.at.y){
        for(const s of sides)q.rod('wire',[s*w*.4,.302,back],[s*w*.4,1.72,back],.031)
        q.box('heart',0,1.73,back,w*.91,.084,.14)
        for(let j=-2;j<=2;j++)q.box('velvet',j*w*.158,1.47,back+(j%2)*.034,w*.161,.46,.052)
        prop(q,'mask',0,1.19,back+.061,.38)
      }else if(c.at.y<1){
        for(const s of sides)q.rod('wire',[s*w*.38,.74,back],[s*w*.38,1.71,back],.026)
        q.rod('rope',[-w*.41,1.65,back],[w*.41,1.65,back],.018)
        for(let j=-2;j<=2;j++){
          q.box(j===1?'lens':'cream',j*w*.145,1.45,back,w*.117,.34,.013,0,0,j*.05)
          q.box('wire',j*w*.145,1.64,back,.04,.107,.05)
        }
      }else{
        const top=modelSpec(c.asset)?.dimensions[1]??1
        prop(q,'eyepiece',0,top,0,Math.min(.63,d*.56))
      }
      return
    }
    if(c===crown)canopyPost(q)
    if(c.feature)return
    const spec=modelSpec(c.asset),h=spec?.dimensions[1]??1
    const top=Math.min(2.18,h),table=spec?.tabletop
    const item=detail[i%detail.length]
    const name=item==='sunHarp'&&c!==harp?'windChimes':item==='teaService'&&i>=detail.length?'flowers':item
    if(key==='caravan_post'&&c.asset.endsWith('.shelfRow')){
      tackRail(q,w,d,top)
    }else if(key==='caravan_post'&&c.asset.endsWith('.sinkPump')){
      // 水槽保留净空，只在侧柱挂马缰。
      q.rod('heart',[w*.37,.22,-d*.32],[w*.37,1.61,-d*.32],.058)
      q.ring('rope',w*.37,1.34,-d*.28,.24,.032)
    }else if(c.kind==='sleep'){
      for(const s of sides)q.rod('rope',[s*w*.4,.6,-d*.38],[s*w*.4,2.05,-d*.38],.039)
      q.rod('heart',[-w*.4,2.05,-d*.38],[w*.4,2.05,-d*.38],.049)
      braid(q,w*.78,1.73,-d*.38)
      prop(q,'dreamScreen',w*.28,1.09,-d*.37,.4)
    }else if(c.kind==='bath'){
      q.rod('verdigris',[-w*.42,.6,-d*.41],[-w*.42,1.61,-d*.41],.038)
      prop(q,'rainSpout',-w*.42,1.39,-d*.41,.44)
      q.model('nature.shrub.fern',{x:w*.35,y:top*.55,z:-d*.34,scale:.46})
    }else if(c!==crown&&c.kind!=='hearth'&&!c.asset.endsWith('.lowTable')){
      const y=table?table[1]*top/h:top
      if(y<1.68){
        // 没有茶盘的桌面按用途摆放，避免给每件器物重复垫一张圆几。
        const pos=(i%2?-.27:.27)*w
        const pad=herb||style==='mill'
        if(pad)q.box(herb?'cream':'tar',pos,y+.01,-d*.1,w*.37,.021,d*.57,0,.08)
        prop(q,name,pos,y+(pad?.024:.004),-d*.1,Math.min(.38,.21*w,.36*d))
      }else{
        q.rod('heart',[-w*.41,1.83,d*.42],[w*.41,1.83,d*.42],.037)
        prop(q,herb?'herbAirer':dim?'mask':style==='oath'?'knotArchive':'canopyChart',0,1.31,d*.43,.39)
      }
    }
    if(key==='elder_hall'&&c.kind==='reception')prop(q,'oathScales',0,top,0,.66)
    if(key==='zipline_station'&&c.kind==='work')prop(q,'pulley',-w*.26,top,0,.46)
    if(q.lod&&style==='moth')prop(q,'cocoon',0,1.82,0,.44)
  }
}

function unlit(ctx) {
  return ['dark','pitch',false].includes(ctx.lit??ctx.light)
}

// 门内的偏心年轮嵌片，琥珀填进木裂。中心与门槛同层，无竖向碰撞。
function thresholdSlice(p,door,dim){
  const {x,y,z}=door.inside
  p.place(x,y,z,()=>{
    p.cyl('plank',0,.009,0,.56,.58,.018,14)
    for(const [i,r] of [.13,.23,.39,.5].entries()){
      p.ring(i===3?'wire':dim?'knot':'spur',.07-i*.021,.023,-.02,r,.014,PI/2)
    }
    p.rod('kettle',[.02,.023,.23],[.23,.023,.31],.018)
    p.rod('wire',[.23,.023,.31],[.28,.023,.47],.019)
  },door.facing)
}

// 藤带在奇偶经线上交替穿过，挂在睡铺顶索上。
function braid(p,w,y,z){
  repeat(9,i=>{
    const x=w*((i+.5)/9-.5)
    p.box(i%3?'knot':'cream',x,y,z,w/10,.67,.036)
    for(const s of sides){
      const offset=i%2?.042:-.042
      p.rod(s>0?'rope':'cane',[x-w/18,y+s*.14,z+s*offset],[x+w/18,y+s*.14,z-s*offset],.037)
    }
  })
  for(const s of sides)p.rod('heart',[-w/2,y+s*.31,z],[w/2,y+s*.31,z],.043)
}

// 卷筒沿 X 轴，外齿圈与主轴同心，前方刹车手轮经蜗杆接右轴座。
// 所有构件位于设备工作面内，保留 +Z 的操作位与通往上层的楼梯。
function windingEngine(p,w,d){
  p.place(0,0,0,()=>{
    const y=1.31,z=-.11
    for(const s of sides){
      for(const t of sides){
        p.rod('heart',[s*1.64,.36,t*.89],[s*1.64,1.46,z],.159)
      }
      p.box('chain',s*1.64,y,z,.44,.54,.64)
      p.rod('wire',[s*1.46,y,z],[s*1.91,y,z],.248)
      p.rod('peel',[s*1.7,.39,-.94],[s*1.7,3.02,-.94],.145)
      p.rod('wire',[s*1.7,2.23,-.94],[s*1.14,2.94,-.94],.056)
      p.rod('plank',[s*1.05,y,z],[s*1.19,y,z],.832)
      for(const r of [.27,.64,.83])p.ring(r===.64?'kettle':'chain',s*1.18,y,z,r,.059,0,PI/2)
      repeat(8,(_,t)=>{
        const at=r=>[s*1.22,y+r*cos(t),z+r*sin(t)]
        p.rod('heart',at(.21),at(.77),.065)
        p.ball('wire',...at(.64),.061,.054,.054)
      })
    }
    p.rod('chain',[-2.05,y,z],[2.05,y,z],.152)
    p.rod('heart',[-1.06,y,z],[1.06,y,z],.523)
    repeat(17,i=>p.ring(i%6?'rope':'knot',(i-8)*.119,y,z,.571,.067,0,PI/2))
    // 木制吊梁、双导轮和两根受力绳，绳端从卷筒切线出发。
    p.box('heart',0,3,-.94,4.12,.24,.31)
    for(const s of sides){
      const x=s*.83
      p.rod('chain',[x,2.79,-1.04],[x,2.79,-.55],.091)
      p.ring('wire',x,2.79,-.61,.23,.055)
      p.rod('rope',[x,y,z-.57],[x,2.79,-.67],.061)
      p.rod('rope',[x,2.79,-.67],[x,3.13,-1.04],.061)
      p.box('chain',s*1.71,3,-.94,.23,.28,.36)
    }
    // 主动轮铸铁齿、铜边及减重辐条。
    p.ring('chain',-1.374,y,z,.858,.111,0,PI/2)
    p.ring('wire',-1.45,y,z,.85,.048,0,PI/2)
    repeat(22,(i,t)=>{
      p.box('kettle',-1.37,y+.986*cos(t),z+.986*sin(t),.198,.154,.135,t)
      if(i%2===0)p.rod('chain',[-1.38,y,z],[-1.38,y+.84*cos(t),z+.84*sin(t)],.062)
    })
    const x=1.32
    p.rod('chain',[x,y,z],[x,y,1.12],.105)
    p.rod('heart',[x,.26,.82],[x,y,.82],.104)
    p.ring('kettle',x,y,1.02,.585,.074)
    p.ring('wire',x,y,1.04,.513,.043)
    repeat(8,(_,t)=>p.rod('wire',[x,y,1.02],[x+.55*cos(t),y+.55*sin(t),1.02],.039))
    p.rod('wire',[x,y,1],[x,y,1.13],.165)
    p.rod('chain',[-1.84,.47,.65],[-1.91,1.65,.97],.061)
    p.ball('kettle',-1.91,1.65,.97,.119,.135,.119)
    // 从背架向前挑出检修灯，灯芯与灯池同轴。
    p.rod('chain',[0,3,-.94],[0,3,.91],.057)
    p.cyl('wire',0,2.93,.903,.084,.271,.16,9)
    p.cyl(unlit(p.ctx)?'lens':'light',0,2.72,.903,.141,.124,.28,9,0xffdc94)
    p.cyl('kettle',0,2.55,.903,.184,.112,.087,9)
    // 树脂油位计嵌在架顶中央。
    p.box('chain',0,2.97,-.7,1.03,.39,.21)
    for(let i=-2;i<=2;i++)p.box(i>0||unlit(p.ctx)?'lens':'bloom',i*.173,2.97,-.574,.124,.22,.055)
  },0,[w/4.35,1,d/2.44])
}

// 根室只在后侧供台生出板根，沿两道台唇嵌入浅色纤维，熄灯时仍可辨阶差。
function resinActive(ctx){
  return ctx.room.planV4.owner==='sylvane.b.root_darkrooms'&&ctx.lit==='dark'&&ctx.light!=='pitch'&&ctx.lightsOn!==false
}
function rootChamber(p,slabs){
  // 私人暗室在有效期内为 dark。保留遮光叶窗，用两盏带罩树脂灯洗亮工作墙。
  const dark=!resinActive(p.ctx)
  const entry=slabs.find(s=>s.floor===0&&s.kind!=='landing')
  if(entry&&!dark&&p.ctx.motion){
    const tray=p.ctx.room.planV4.clusters.find(c=>c.at.y===entry.y&&c.asset.endsWith('.paperBench'))
    if(tray){
      const id=tray.id+'.safe'
      const {x,z}=tray.at
      // 靠盘沿夹一盏遮光琥珀灯，光从铜盖下落在浸片和面前的过道上。
      p.ctx.motion({id,pivot:[0,0,0],draw:k=>{
        k.rod('bronze',[x,.302,z-.794],[x,1.17,z-.794],.024)
        k.rod('bronze',[x,1.17,z-.794],[x-.21,1.17,z-.794],.023)
        k.cylinder('copper',x-.21,1.133,z-.794,.05,.144,.087,10)
        k.ball('light',x-.21,1.065,z-.794,.073,.064,.073,0xff9b4f)
      },update(group){
        Object.assign(group.userData,{cutKind:'partition',slab:entry.id,levelY:entry.y,lightId:id})
        if(group.getObjectByName(id+'.wick'))return
        const glow=new PointLight(0xffb678,1.86,3.86,1.38)
        glow.position.set(x-.523,1.091,z-.658)
        glow.name=id+'.wick'
        group.add(glow)
      }})
    }
    const id=entry.id+'.resin-entry'
    const {x,z}=p.ctx.room.planV4.door.inside
    // 将琥珀灯芯嵌入门内年轮踏板的外沿，遮光铜圈只在踏板附近漏出微光。
    p.ctx.motion({id,pivot:[0,0,0],draw:k=>{
      const q=paint(k,p.ctx)
      for(let i=0;i<10;i++){
        const angle=i*PI/5
        q.box(i%5?'light':'wire',x+.463*cos(angle),.022,z+.463*sin(angle),.048,.019,.18,0,-angle,0,0xffae52)
      }
    },update(group){
      Object.assign(group.userData,{cutKind:'partition',slab:entry.id,levelY:0,lightId:id})
      if(group.getObjectByName(id+'.wick'))return
      const wick=new PointLight(0xffbc78,2.9,2.85,1.28)
      wick.position.set(x,.47,z)
      wick.name=id+'.wick'
      group.add(wick)
    }})
  }
  for(const s of slabs.filter(s=>s.kind==='stage')){
    const [a,,b]=s.outline
    const y=s.y,z=(a.z+b.z)*.5,x=b.x-.26
    const height=2.61
    const id=p.ctx.id+'.amber-'+s.id
    function arch(q){
      for(const side of sides){
        const start=z+side*((b.z-a.z)/2-.34)
        q.curve('peel',7,t=>[x-.14*sin(PI*t),y+height*sin(t*PI/2),z+(start-z)*cos(t*PI/2)],.176)
        q.curve('knot',7,t=>[x-.17-.14*sin(PI*t),y+height*sin(t*PI/2),z+(start-z)*cos(t*PI/2)],.039)
      }
      q.rod('rope',[x,y+height,z],[x-.18,y+2.16,z],.045)
      q.ball(dark?'lens':'light',x-.18,y+1.94,z,.19,.31,.19,y>1?0x95dfc5:0xffcf83)
      for(const dy of [1.78,2.1])q.ring('wire',x-.18,y+dy,z,.167,.029,PI/2)
    }
    if(p.ctx.motion)p.ctx.motion({id,pivot:[0,0,0],draw:k=>arch(paint(k,p.ctx)),update(group){
      Object.assign(group.userData,{cutKind:'partition',slab:s.id,levelY:y,lightId:id})
      // 有效期内普通照明仍关着。光源随灯罩进出剖面，离开房间时随同一组释放。
      if(!dark&&!group.getObjectByName(id+'.resin')){
        const glow=new PointLight(y>1?0xb5f2d7:0xffcc82,y>1?4.3:5.1,4.65,1.48)
        glow.position.set(x-1.24,y+1.98,z)
        glow.name=id+'.resin'
        group.add(glow)
      }
    }})
    else arch(p)
  }
}
