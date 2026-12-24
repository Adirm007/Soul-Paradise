import { paint, slug, repeat, sides } from './materials.js'
import { lotFrame } from '../../terrain-skin.js'
import { prop, plant, planter, vine, shingle } from './props.js'
const {PI,sin,cos}=Math
// 街屋各自的开间、进深、层数、门侧实物与屋顶轮廓。
const houses={
  elder_hall:[18,14,3,'crown','oathScales','councilSeat'],
  merchant_lodge:[16,13,2,'hoist','cargoNet','score'],
  ropeladder_tavern:[13,12,2,'raft','resinCask','hammock'],
  distillery:[15,11,2,'stack','still','brewVat'],
  apothecary:[11,9,1,'bay','mortar','herbAirer'],
  herbal_academy:[17,14,3,'arboretum','mossBed','alembicTree'],
  bowyer:[11,13,1,'range','bow','quiver'],
  moth_lodge:[13,10,2,'veil','mask','cocoon'],
  root_darkrooms:[9,12,1,'observatory','eyepiece','rootSeal'],
  flower_teahouse:[15,12,2,'arbor','flowers','tastingWheel'],
  rain_baths:[14,14,1,'basin','rainSpout','fern'],
  root_blackmarket:[16,10,1,'tent','lampOil','cargoNet'],
  branchrest_inn:[12,12,3,'nest','keyBoard','hammock'],
  canopy_letters:[11,9,2,'post','press','canopyChart'],
  light_shrine:[11,10,2,'halo','sunHarp','petalLamp'],
  notary_branch:[14,10,2,'council','ledger','knotArchive'],
  archery_wager:[18,15,1,'range','bullseye','score'],
  caravan_post:[18,14,1,'hoist','ropeCoil','cargoNet'],
  mire_watch:[9,8,3,'watch','resinLamp','eyepiece'],
  mire_lamp_shack:[11,10,1,'mireLamp','resinLamp','lampOil'],
  boot_dry_tavern:[14,11,2,'hearthEave','smoker','resinCask'],
  spore_herbalist:[12,10,1,'sporeRoof','sporeLog','mortar'],
  root_shrine:[10,10,2,'rootHalo','echoStone','rootSeal'],
  timber_tally_office:[13,11,2,'tally','ledger','logSled'],
  winch_ticket_booth:[11,10,2,'hoist','gauge','brake'],
  grease_rope_shop:[13,10,1,'ropeCraft','ropeCoil','lampOil'],
  lumber_guild_shed:[15,12,2,'hoist','logSled','canopyChart'],
  saw_sharpening_shop:[14,11,2,'sawShop','saw','furnaceLamp'],
  resin_mess_hall:[15,12,2,'arbor','resinCask','brewVat'],
  hammock_loft:[13,11,3,'hammockEave','hammock','keyBoard'],
  knot_braider:[12,11,2,'ropeCraft','ropeCoil','knotArchive'],
  fletcher_booth:[12,11,1,'fletcher','bow','quiver'],
  hook_rental_desk:[12,10,2,'hoist','transportHook','pulley'],
  canopy_tea_kiosk:[13,11,2,'teaPavilion','teaService','windChimes'],
  amber_glass_shop:[13,11,2,'glassShop','oilFlight','alembicTree'],
  knot_archive_pavilion:[14,12,2,'council','knotArchive','ledger'],
  herb_sanctuary:[14,12,2,'arbor','flowers','herbAirer'],
  canopy_observatory:[14,12,3,'skyDome','eyepiece','sunHarp'],
  seed_vault_shop:[13,11,2,'glassShop','mossBed','flowers'],
  glass_tea_terrace:[15,12,2,'teaPavilion','tastingWheel','flowers'],
  root_hut:[8,7,1,'earth','smoker','resinTap'],
  trade_room:[12,8,2,'raft','ledger','pulley'],
  canopy_cabin:[10,10,2,'bay','flowers','dreamScreen'],
  elder_loft:[17,13,3,'lantern','windChimes','petalLamp']
}
const counterProps=new Set(['ledger','oilFlight','teaService','lampOil','mortar'])
// 同一条弦用于贴合窗芯、木棂、檐板和玻璃肋；材质按既有板件合批。
function board(p,mat,x0,y0,x1,y1,z,thickness,depth) {
  const angle=Math.atan2(y1-y0,x1-x0)
  p.box(mat,(x0+x1)*.5,(y0+y1)*.5,z,Math.hypot(y1-y0,x1-x0)+.012,thickness,depth,0,0,angle)
}

// 尖顶由外鼓再内收的双弧合成，主脉挑到尖顶，侧脉和编藤沿弧形铁框生长。
function botanicalOgeeBay(p,w,h,mat,front=true) {
  const {box,lod,fine}=p,r=w*.48,spring=h*.62,peak=h*1.22
  const outline=t=>r*(1-t+.135*sin(2*PI*t))
  const n=fine&&front?8:4
  box(mat,0,spring/2,.053,2*r,spring,.1)
  if(front&&lod) box('flask',0,spring/2,.108,2*r,spring,.018)
  repeat(n,i=>{
    const a=i/n,b=(i+1)/n,y=spring+a*(peak-spring),next=spring+b*(peak-spring)
    box(mat,0,(y+next)/2,.053,outline(a)+outline(b),next-y+.003,.1)
    if(front&&lod) box('flask',0,(y+next)/2,.108,outline(a)+outline(b),next-y,.018)
    for(const s of sides) {
      board(p,'chain',s*outline(a),y,s*outline(b),next,.13,.102,.12)
      if(fine&&front) {
        const tendril=t=>s*(outline(t)+.1*sin(t*PI*5))
        board(p,'crown',tendril(a),y,tendril(b),next,.21,.053,.055)
      }
    }
  })
  for(const s of sides) {
    box('chain',s*r,spring*.5,.13,.11,spring,.13)
    if(lod) repeat(front?3:1,i=>{
      const y=h*(.1+i*.23)
      board(p,'verdigris',0,y,s*r*(1-.16*i),y+.29*h,.144,.064,.09)
      if(fine&&front) board(p,'cane',s*r*.47,y+.134*h,s*r*.52,y+.33*h,.166,.044,.041)
    })
  }
  box('verdigris',0,peak*.5,.15,.081,peak,.121)
  box('cane',0,-.05,.15,w+.32,.15,.46)
  if(front&&lod) box('wire',0,peak,.15,.19,.24,.19,0,0,PI*.25)
}

// 朝街的弧面玻璃包住蕨叶与花枝。背街窗深收进墙体，不伸入窄巷。
function conservatoryBay(p,w,h,mat,front=true) {
  const {box,place,lod,fine}=p,r=w*.48,spring=h*.77
  const depth=front?.59:.26,n=fine&&front?8:4
  box(mat,0,spring*.5,.025,w,spring,.046)
  box('heart',0,-.06,depth*.45,w+.23,.16,depth+.27)
  if(front && lod) {
    prop(p,'fern',-.09,.04,depth*.5,.59)
    if(fine) {
      prop(p,'flowers',w*.19,.02,depth*.45,.46)
      prop(p,'fern',-w*.21,.12,depth*.42,.43)
    }
  }
  const dome=h*.41
  place(0,spring,0,()=>p.k.vault('glass',0,0,0,1,dome),0,[r,1,depth])
  repeat(n,i=>{
    const a=PI*i/n,b=PI*(i+1)/n,x0=r*cos(a),z0=depth*sin(a),x1=r*cos(b),z1=depth*sin(b)
    const span=Math.hypot(x0-x1,z0-z1),yaw=Math.atan2(z1-z0,x0-x1)
    box('flask',(x0+x1)*.5,spring*.5,(z0+z1)*.5,span,spring,.04,0,yaw)
    box('verdigris',(x0+x1)*.5,spring,(z0+z1)*.5,span+.03,.081,.087,0,yaw)
  })
  repeat(n+1,i=>{
    if(!fine&&i%2) return
    const a=i*PI/n,x=r*cos(a),z=depth*sin(a)
    box('chain',x,spring*.5,z,.066,spring,.065)
    p.curve('chain',fine?5:3,t=>[x*cos(t*PI/2),spring+dome*sin(t*PI/2),z*cos(t*PI/2)],.035)
  })
  if(front&&lod) box('wire',0,spring+dome,.02,.13,.29,.17)
}

function cedarLatticeBay(p,w,h,mat,front=true) {
  const {box,lod,fine}=p,r=w*.44
  box(mat,0,h*.5,.062,2*r,h,.089)
  for(const y of [0,h]) box('heart',0,y,.15,w+.27,.13,.25)
  for(const s of sides) {
    box('cane',s*r,h*.5,.145,.112,h,.14)
    // 两侧百叶错开角度，中央的透光菱格由杉木压条拼成。
    board(p,'heart',0,0,s*r,h*.5,.145,.083,.084)
    board(p,'heart',s*r,h*.5,0,h,.145,.083,.084)
    if(!lod||!front) continue
    const u=s*(r+.147)
    box('heart',u,h*.5,.12,.27,h,.13)
    repeat(fine?7:4,i=>box('cane',u,(i+.5)*h/(fine?7:4),.19,.26,.089,.16,.39))
    board(p,'cane',s*r*.37,h*.5,0,h*.73,.17,.057,.051)
    board(p,'cane',s*r*.37,h*.5,0,h*.27,.17,.057,.051)
  }
  if(!front) return
  box('spur',0,-.13,.31,w+.57,.17,.68)
  box('heart',0,.024,.521,w+.34,.27,.3)
  for(const s of sides) {
    const u=s*(r+.22)
    box('heart',u,-.33,.29,.13,.63,.16,.98)
    p.rod('knot',[u,h,.11],[u,-.09,.61],.04)
    box('heart',u,.14,.56,.12,.56,.13)
  }
  box('cane',0,.39,.56,w+.31,.068,.072)
  if(!lod) return
  repeat(5,i=>{
    const x=(i-2)*w*.19,drop=.27+.17*cos(i*5)
    p.ball(i%2?'shade':'crown',x,.206,.51,.241,.136,.19)
    if(fine) p.ball('shade',x+.07,.148-drop*.5,.679,.069,drop*.61,.068)
  })
}

function barkRoundBay(p,w,h,mat,front=true) {
  const {box,fine}=p,r=Math.min(w*.5,h*.49),y=h*.52,n=fine&&front?16:10
  // 端面切成弦带，树脂芯嵌在不规则的树皮环和内层竹箍之间。
  repeat(n/2,i=>{
    const dy=r*4/n,cy=-r+dy*(i+.5)
    box(mat,0,y+cy,.06,2*Math.sqrt(r*r-cy*cy),dy+.004,.11)
  })
  repeat(n,i=>{
    const a=i*2*PI/n,b=(i+1)*2*PI/n
    board(p,'peel',r*cos(a),y+r*sin(a),r*cos(b),y+r*sin(b),.106,.21+.042*cos(i*7),.24)
    if(front&&p.lod) board(p,'cane',.87*r*cos(a),y+.87*r*sin(a),.87*r*cos(b),y+.87*r*sin(b),.227,.051,.041)
  })
  box('heart',0,y,.153,.09,r*1.92,.075)
  for(const s of sides) board(p,'heart',0,y-.16*r,s*r*.8,y+r*.49,.16,.067,.081)
  if(front&&p.lod) box('cane',0,y-.16*r,.21,.165,.165,.087,0,0,PI*.25)
}

function pod(p,x,y,z,r,h,mat) {
  p.cyl('heart',x,y+h/2,z,r,r*.86,h,10)
  p.cyl(mat,x,y+h+r*.8,z,.13,r*1.25,r*1.6,10)
  p.ring('wire',x,y+h,z,r*1.19,.081,PI/2)
  p.ball('wire',x,y+h+r*1.64,z,.14,.32,.14)
  if(p.lod)repeat(5,(i,a)=>{
    const yaw=a+PI/10
    p.place(x+r*.904*sin(yaw),y+.63,z+r*.904*cos(yaw),()=>barkRoundBay(p,.88,1.43,'flask',false),yaw)
  })
}

// 半椭圆暖房。玻璃覆盖两端与拱顶，纵向系杆、弧形桁架和通风气窗各占一层。
function greenhouseRoof(p,w,h,d) {
  const {box,lod}=p,r=w*.5+.21,rise=Math.min(3.91,w*.245),n=p.fine?16:10
  const frames=lod?Math.ceil(d/2.29):2
  box('heart',0,h,-d*.5,w+.46,.22,d+.53)
  repeat(n,i=>{
    const a=i*PI/n,b=(i+1)*PI/n,x0=r*cos(a),x1=r*cos(b)
    const y0=h+rise*sin(a),y1=h+rise*sin(b)
    board(p,'flask',x0,y0,x1,y1,-d*.5,.066,d+.47)
    if(i>0) box('verdigris',x0,y0,-d*.5,.083,.108,d+.56)
    repeat(frames+1,j=>{
      const z=.23-(d+.46)*j/frames
      board(p,'chain',x0,y0,x1,y1,z,.23,.147)
      if(j===0||j===frames) {
        const dh=(y0+y1)*.5-h
        box('flask',(x0+x1)/2,h+dh*.5,z,x0-x1,dh,.063)
        if(i>0) box('verdigris',x0,(h+y0)*.5,z,.106,y0-h,.13)
      }
    })
  })
  for(const s of sides) {
    box('verdigris',s*r,h+.02,-d/2,.26,.31,d+.82)
    box('verdigris',s*.41,h+rise+.21,-d/2,.99,.11,d+.58,0,0,-s*.33)
    if(lod) box('chain',s*.51,h+rise,-d/2,.066,.32,d+.47)
  }
  if(lod) for(const s of sides) prop(p,'fern',s*w*.24,h+.13,-1.06,1.27)
}

// 雪松双坡分为上檐、下檐两层。末片向上反折，短瓣瓦悬出滴水边。
function cedarPagodaRoof(p,w,h,d) {
  const {box,lod,fine}=p,top=h+w*.204
  const profile=[[0,top],[w*.17,h+w*.123],[w*.32,h+w*.067],[w*.36,h+w*.076]]
  const skirt=[[w*.265,h+w*.061],[w*.415,h+.28],[w*.5+.13,h+.2],[w*.5+.58,h+.52]]
  box('heart',0,h+.026,-d*.5,w+.29,.21,d+.34)
  for(const s of sides) {
    for(const [line,over] of [[profile,.53],[skirt,.32]]) {
      for(let i=1;i<line.length;i++) {
        const [x,y]=line[i-1],[end,level]=line[i]
        const slope=Math.atan2(level-y,end-x)
        box(i===3?'spur':'heart',s*(x+end)/2,(y+level)/2,-d*.5,
          Math.hypot(end-x,level-y)+.04,.22,d+2*over,0,0,s*slope,
          i===3?0xffdc91:line===profile?0xd6bf9c:0xc6aa87)
        for(const t of sides) {
          const z=t>0?over:-d-over
          board(p,'cane',s*x,y,s*end,level,z,.24,.17)
        }
        if(lod) box('spur',s*end,level+.077,-d*.5,.13,.16,d+over*2+.13)
      }
      const [edge,rim]=line[3]
      if(lod) {
        const tiles=fine?Math.ceil(d/.63):Math.ceil(d/1.18)
        repeat(tiles,i=>{
          const z=-d*(i+.5)/tiles
          box('spur',s*(edge+.082),rim+.014,z,.58,.105,d/tiles*.87,0,0,s*.46)
          if(fine) box('heart',s*(edge+.29),rim+.104,z,.27,.13,d/tiles*.61,0,0,s*.46)
        })
      }
    }
    // 双檐之间的采风带，封住两个坡面之间的断口。
    box('heart',s*w*.292,h+w*.051,-d/2,.19,w*.077,d+.62)
    if(lod) repeat(6,i=>box('cane',s*w*.301,h+w*.064,-(i+.5)*d/6,.18,.37,.16))
    for(const z of [.14,-d-.14]) {
      const count=fine?12:7
      repeat(count,i=>{
        const t=(i+.5)/count,x=t*(w*.5+.18)
        const height=Math.max(.21,(top-h)*(1-t)**1.39)
        box('heart',s*x,h+height*.5,z,(w*.5+.18)/count+.015,height,.33)
      })
      board(p,'spur',s*w*.33,h+.08,0,top-.08,z+.2*Math.sign(z),.16,.17)
    }
  }
  box('cane',0,top+.08,-d*.5,.33,.29,d+1.31)
  for(const z of [.59,-d-.59]) box('spur',0,top+.22,z,.43,.43,.48,0,0,PI*.25)
}

// 货栈山墙由连排树皮瓦防雨，挑梁在门斗侧上方伸出；两条索分别回到货钩和配重。
function hoistGable(p,w,h,d,doorX=0) {
  const {box,rod,lod}=p,r=w*.5+.33,rise=w*.266,x=(doorX<0?1:-1)*w*.227,y=h+rise*.51
  // 双坡屋脊沿纵深，绞盘吊臂从山墙挑出。
  p.k.add('pitchedRoof',{y:h-.015,z:-d/2,yaw:PI/2,w:d+1.1,d:r*2,h:rise+.19,tier:3,
    remap:{tile:'cedarWood',darkWood:'bark'}})
  for(const s of sides)board(p,'cane',s*r,h+.13,0,h+rise+.09,.54,.19,.14)
  box('spur',x,y,-.48,.36,.41,4.96)
  box('heart',x,h+rise*.22,.26,.38,rise*.54,.38)
  rod('heart',[x,h+.03,.31],[x,y-.1,1.88],.133)
  const end=1.72
  if(lod) prop(p,'pulley',x,y-.65,end,.86)
  else box('heart',x,y-.19,end,1.01,.24,.32)
  for(const s of sides) {
    const u=x+s*.41,bottom=y-(s<0?1.48:1.09)
    rod('knot',[u,y-.16,end],[u,bottom,end],.044)
    if(s<0) {
      box('peel',u,bottom-.19,end,.41,.55,.41)
      box('heart',u,bottom-.18,end,.46,.13,.46)
    } else if(slug(p.ctx)==='merchant_lodge') {
      // 梁端滑轮的出索侧和货网共用垂线，整箱在二楼栏杆外升降。
      const scale=1.07,lift=.21,eye=lift+2.21*scale
      prop(p,'cargoNet',u,lift,end,scale)
      rod('chain',[u,bottom,end],[u,eye,end],.068)
      for(const height of [bottom,eye+.16])p.cyl('wire',u,height,end,.103,.103,.25,8)
      p.ring('wire',u,eye,end,.105,.035,0,PI/2)
    } else {
      rod('knot',[u,bottom,end],[u,bottom-.25,end],.076)
      rod('knot',[u,bottom-.25,end],[u+.19,bottom-.16,end],.062)
    }
  }
}

const flowerWindows=new Set(['arboretum','halo','arbor','lantern','crown','veil','council','sporeRoof'])
const nurseryWindows=new Set(['glassShop','basin','teaPavilion','bay','skyDome'])
const roundWindows=new Set(['earth','observatory','tent','watch','mireLamp','rootHalo','stack','raft','nest'])
const gardenRoofs=new Set(['arboretum','glassShop','arbor','basin','teaPavilion','skyDome','bay'])
const cargoRoofs=new Set(['hoist','stack','tally','ropeCraft','sawShop','fletcher','range','raft','tent','post'])
function houseStyle(type) {
  const bay=flowerWindows.has(type)?botanicalOgeeBay:nurseryWindows.has(type)?conservatoryBay:
    roundWindows.has(type)?barkRoundBay:cedarLatticeBay
  const roof=gardenRoofs.has(type)?greenhouseRoof:cargoRoofs.has(type)?hoistGable:cedarPagodaRoof
  return {bay,roof}
}
function decorate(p,type,w,h,d) {
  const {rod,box,cyl,ball,ring}=p
  const x=w*.34,z=-d*.43
  const ladder=(x,length)=>{
    for(const s of sides)p.curve('knot',10,t=>[x+s*.56+.18*sin(5*t),h-t*length,-.28+.29*sin(6*t)],.046)
    repeat(Math.floor(length/.39),i=>{
      const t=i*.39/length
      box('spur',x+.18*sin(5*t),h-i*.39,-.28+.29*sin(6*t),1.26,.1,.14,0,0,.06*cos(i))
    })
  }
  const trim={
    crown(){for(const s of sides)pod(p,s*x,h-3,z,2.08,5.3,'verdigris')
      pod(p,0,h+1,z,2.8,6,'crown')},
    hoist(){
      if(slug(p.ctx)==='merchant_lodge')return
      box('heart',-x,h-.35,-.31,2.42,.24,.64)
      for(const s of sides) rod('knot',[-x+s*.81,h-.35,-.19],[-x,h-1.55,-.17],.049)
      prop(p,'cargoNet',-x,Math.max(.14,h-3.88),-.26,.77)
    },
    raft(){ladder(x,h+4.3)
      for(const s of sides){
        rod('chain',[s*w*.49,-.5,-.22],[s*w*.51,h+4,-d*.5],.13)
        rod('chain',[s*w*.49,-.5,-d],[s*w*.51,h+4,-d*.5],.13)
      }
      p.motion('ropeSign',[-x,3.1,-.48],q=>{q.box('heart',0,-.58,.36,1.5,.65,.13);q.ring('wire',0,-.58,.45,.27,.043)
        for(const s of sides)q.rod('knot',[s*.5,0,0],[s*.5,-.32,.36],.031)},t=>({yaw:.17*sin(t*1.3)}))},
    stack(){repeat(4,i=>{
      const a=i*1.49-3.2
      cyl('kettle',a,h+2,z,.31,.46,6+i*.8)
      ring('verdigris',a,h+4.9+i*.4,z,.38,.073,PI/2)
      p.curve('wire',9,t=>[a,h+3+sin(t*PI)*2-t*3,z+5*t],.11)
    })},
    bay(){pod(p,-x,h-3,-2,1.91,4.21,'crown')},
    arboretum(){for(const s of sides)pod(p,s*x,h-1,z,2.35,3.62,'flask')
      p.k.vault('glass',0,h+3.76,z,3.12,3.4)
      repeat(8,(i,a)=>p.curve('verdigris',8,t=>[3.1*cos(a)*cos(t*PI/2),h+3.76+3.4*sin(t*PI/2),z+3.1*sin(a)*cos(t*PI/2)],.076))},
    range(){for(const s of sides){
      rod('heart',[s*x,0,-.31],[s*x,h*1.6,-.31],.16)
      prop(p,'bullseye',s*x,h-.84,-.39,1.48)
    }},
    veil(){prop(p,'mask',0,h-.4,-.47,3.5)
      repeat(5,i=>prop(p,'cocoon',-x+i*x/2,h-1.7,-.32,.87))},
    observatory(){ball('tar',0,h+1,z,3,2.58,3)
      rod('chain',[0,h+2,z],[2.41,h+4.62,z+3.37],.55)
      ball('lens',2.42,h+4.68,z+3.41,.56,.61,.41)},
    arbor(){repeat(8,i=>prop(p,'flowers',i*1.7-5.95,3.29,-.61,.92))
      p.curve('crown',14,t=>[x*2*(t-.5),h-1.1*sin(t*PI),-.25],.21)},
    basin(){for(const s of sides){cyl('kettle',s*x,h,z,1.41,1.13,3)
      p.curve('verdigris',9,t=>[s*x,h+1.32+sin(PI*t)-3*t,z*(1-t)],.16)}},
    tent(){repeat(10,i=>box(i%2?'shade':'tar',i*w*.1-w*.45,2.9,-1,w*.1,.18,2.15,-.33))},
    nest(){for(const s of sides)pod(p,s*x,h*.4,-3,1.8,h*.61,'knot')},
    post(){box('oath',0,h-1.25,-.16,3,1.36,.17)
      for(const s of sides)rod('heart',[s*1.49,h-.58,-.05],[0,h-1.61,-.05],.053)},
    halo(){ring('wire',0,h+1,-.21,2.37,.19)
      repeat(14,(i,a)=>rod('wire',[2.36*cos(a),h+1+2.36*sin(a),-.23],[3*cos(a),h+1+3*sin(a),-.23],.081))
      p.k.add('lantern',{y:h+1.72,z:-.12,scale:1.76,lights:false})},
    council(){prop(p,'oathScales',0,h-2.85,-.58,1.61)},
    watch(){ladder(-x,h);pod(p,0,h+1,z,2.53,3.18,'shade')},
    earth(){for(const s of sides)rod('peel',[s*1.21,h+1,z],[s*4.1,.1,-1],.71)
      repeat(4,i=>ball('shade',i-2,h+.65,z,1.86,.82,2.11))},
    lantern(){pod(p,0,h+1,z,3.14,4,'verdigris')
      for(const s of sides){pod(p,s*x,h-4,-2.76,2.16,5.3,'verdigris')
        prop(p,'windChimes',s*x,h+1,-.78,1.28)}},
    mireLamp(){
      repeat(8,i=>box(i%2?'shade':'tar',i*w*.12-w*.42,2.85,-.55,w*.12,.14,1.65,-.28))
      for(const s of sides){
        rod('peel',[s*x,2.6,-.25],[s*x,3.5,.55],.07)
        prop(p,'resinLamp',s*x,2.56,.42,.72)
      }
      repeat(3,i=>ball('shade',(i-1)*2.6,h+.55,z,2.1,.72,1.9))
    },
    hearthEave(){
      cyl('kettle',x*.7,h+2.2,z,.32,.48,4.6,8)
      ring('chain',x*.7,h+4.2,z,.38,.07,PI/2)
      repeat(8,i=>box(i%2?'knot':'tar',i*w*.12-w*.42,2.95,-.5,w*.12,.16,1.8,-.26))
      for(const s of sides)prop(p,'resinLamp',s*(x*.85),2.2,.25,.66)
    },
    sporeRoof(){
      repeat(5,i=>{
        const u=(i-2)*w*.18
        ball(i%2?'shade':'crown',u,h+.7,z,1.9,.95,1.8)
        ball('bloom',u+.4,h+1.35,z+.5,.36,.24,.36)
      })
      for(const s of sides)prop(p,'fern',s*x,3.1,-.55,.85)
    },
    rootHalo(){
      ring('wire',0,h+.7,-.25,1.95,.15)
      p.curve('peel',14,t=>[w*.38*cos(t*PI),h-.4+2.6*sin(t*PI),-.35],.24)
      p.box('sap',0,h+.7,-.14,.69,1.14,.22,0,0,PI/4)
      for(const s of sides)rod('peel',[s*w*.45,0,-.3],[s*w*.34,h+1.2,-.3],.22)
    },
    tally(){
      box('oath',0,h-1.15,-.18,3.2,1.25,.16)
      repeat(4,i=>box('heart',0,h-1.55+i*.26,-.08,2.6,.08,.06))
      rod('heart',[-x,h-.4,-2.4],[-x,h+1.2,.25],.19)
      prop(p,'pulley',-x,h+.45,.1,.85)
    },
    ropeCraft(){
      repeat(6,i=>{
        const u=(i-2.5)*w*.14
        rod('knot',[u,h-.2,-.28],[u,h-2.1,-.28],.045)
        ring('knot',u,h-2.25,-.28,.22,.05)
      })
      repeat(8,i=>box(i%2?'cream':'knot',i*w*.11-w*.385,2.95,-.5,w*.11,.14,1.65,-.28))
    },
    sawShop(){
      cyl('chain',-x*.8,h+1.8,z,.32,.44,4.2,8)
      rod('heart',[x,h-.6,-3],[x,h+1.4,.2],.21)
      prop(p,'saw',0,h-1.2,-.22,1.22)
      repeat(6,i=>box(i%2?'chain':'tar',i*w*.14-w*.35,2.95,-.55,w*.14,.14,1.7,-.24))
    },
    hammockEave(){
      for(const s of sides){
        rod('chain',[s*w*.48,-.4,-.24],[s*w*.5,h+3.2,-d*.5],.11)
        pod(p,s*x,h-3.6,-2.4,1.65,4.1,'verdigris')
      }
      prop(p,'windChimes',0,h-.4,-.25,1.08)
    },
    fletcher(){
      repeat(8,i=>box(i%2?'cream':'crown',i*w*.11-w*.385,2.9,-.52,w*.11,.15,1.75,-.26))
      for(const s of sides){
        prop(p,'bullseye',s*x,h-.75,-.38,1.15)
        rod('cane',[s*w*.42,3.1,-.28],[s*w*.26,h+.8,-.28],.08)
      }
    },
    teaPavilion(){
      pod(p,0,h+.5,z,2.15,3.2,'verdigris')
      repeat(8,i=>box(i%2?'cream':'orchid',i*w*.11-w*.385,2.96,-.48,w*.11,.14,1.72,-.28))
      for(const s of sides){
        prop(p,'flowers',s*x,3.22,-.56,.88)
        prop(p,'windChimes',s*x*.78,h-.4,-.32,.92)
      }
    },
    glassShop(){
      p.k.vault('glass',0,h+2.99,z,2.45,2.6)
      repeat(6,(i,a)=>p.curve('verdigris',8,t=>[2.45*cos(a)*cos(t*PI/2),h+2.99+2.6*sin(t*PI/2),z+2.45*sin(a)*cos(t*PI/2)],.065))
      repeat(6,i=>prop(p,'flowers',(i-2.5)*1.75,3.18,-.58,.78))
    },
    skyDome(){
      p.k.vault('glass',0,h+3.26,z,2.85,3.2)
      repeat(8,(i,a)=>p.curve('wire',8,t=>[2.85*cos(a)*cos(t*PI/2),h+3.26+3.2*sin(t*PI/2),z+2.85*sin(a)*cos(t*PI/2)],.06))
      for(const s of sides)pod(p,s*x,h-2.5,-2.5,1.75,3.8,'verdigris')
      ring('wire',0,h+3.26,z,2.9,.09,PI/2)
    }
  }
  trim[type]()
}
// 正面保留各行会的圆窗与花瓣窗。侧后使用同宽的嵌框窗，檐口沿街连续收边。
function joinery(p,w,h,d,doorX,front,low) {
  const {k,box}=p
  k.add('doorFrame',{x:doorX,z:front,y:.01,w:2.12,h:2.8,tier:2,
    remap:{stone:'cedarWood',wood:'darkWood'}})
  const n=Math.ceil(w/2.25)
  repeat(n,i=>{
    p.model('arch.eave.sylvane',{x:w*((i+.5)/n-.5),y:h-.43,z:-.11,scale:[w/n/2,1,1]},()=>{
      box('heart',0,.23,0,2,.32,.36)
      box('cane',0,.38,.17,2,.12,.18)
    })
  })
  box('tar',0,.16,-d/2-.11,w+.19,.32,d-.17)
  box('heart',0,h-.14,-.62,w+.28,.28,1.53)
  if(!p.lod)return
  const sx=doorX-1.39
  p.model('street.shopSign.sylvane',{x:sx,y:2.28,z:front-.09,scale:.84},()=>{
    box('heart',0,0,.59,.12,.73,1.13)
    box('wire',0,.46,.64,.18,.09,1.39)
  })
  for(const s of sides) {
    vine(p,s*(w*.47),h-.13,-.07,.92,s*.25,true)
    if(h>6)vine(p,s*(w*.44),3.55,-.03,1.08,0)
    k.add('glassWindow',{x:s*w*.22,y:.81,z:-d-.064,yaw:PI,w:1.39,h:1.75,lights:false,
      remap:{stone:'cedarWood',light:low?'crystal':'paper'}})
  }
}
function balustrade(p,w,y) {
  const n=Math.ceil(w/3.9)
  repeat(n,i=>p.k.add('railing',{x:w*((i+.5)/n-.5),y,z:-.115,w:w/n,h:.93,
    remap:{iron:'cedarWood',stone:'darkWood',bronze:'brass'}}))
  p.rod('knot',[-w*.5,y+.94,-.12],[w*.5,y+.94,-.12],.034)
}
function roofline(p,w,h,d,roof,doorX=0) {
  const cargo=roof===hoistGable,garden=roof===greenhouseRoof
  if(garden) {
    // 弧顶温室种植床旁保留通风小窗。
    roof(p,w,h,d)
    p.k.add('pitchedRoof',{y:h+Math.min(3.91,w*.245)+.18,z:-d/2,yaw:PI/2,w:d+.84,h:.46,d:2.36,remap:{tile:'copperPatina'}})
  } else if(cargo) roof(p,w,h,d,doorX)
  else if(p.k.hasModel('arch.pagodaRoof.t2')) {
    p.k.add('pagodaRoof',{y:h-.04,z:-d/2,tier:2,w:w+1.3,h:w*.215,d:d+1.04,remap:{lacquer:'cedarWood',tile:'copperPatina'}})
  } else roof(p,w,h,d)
}

export function build(k,ctx) {
  if(ctx.lot)return treeHouse(paint(k,ctx),ctx.lot,slug(ctx))
  const p=paint(k,ctx),[w,d,f,type,left,right]=houses[slug(ctx)],h=3.54*f
  const {bay,roof}=houseStyle(type)
  const low=['earth','veil','observatory','tent','watch','mireLamp','hearthEave','sporeRoof','rootHalo'].includes(type)
  const skin=low?'tar':f>1?'heart':'spur'
  p.box('peel',0,-.41,-d/2,w+.46,.82,d+.13)
  p.box(skin,0,h/2,-d*.5-.82,w,h,d-1.64)
  // 深檐下的门斗、外挑窗台和屋脊均接回主墙。
  p.box('peel',0,1.57,-1.16,3.28,3.14,1.08)
  p.box('cane',0,3.04,-.88,3.56,.19,1.52)
  for(const s of sides)p.box('heart',s*w*.47,h*.5,-1.12,.28,h,1.44)
  k.contact(0,0,-d/2,w*1.23,d*1.27)
  for(const s of sides){
    for(const z of [-.44,-d+.33])p.rod('peel',[s*w*.47,-1,z],[s*w*.47,h,z],.29)
    p.rod('spur',[s*w*.26,-3,-d*.4],[s*w*.49,-.41,-.45],.26)
  }
  joinery(p,w,h,d,0,-.47,low)
  repeat(f,i=>{
    const y=i*3.54
    if(i>0){
      p.box('spur',0,y-.14,-d*.5,w+.41,.29,d)
      balustrade(p,w,y)
    }
    for(const s of sides) {
      const wx=s*w*.31,ww=Math.min(1.79,w*.173)
      p.box('heart',wx,y+1.67,-1.26,ww+.22,2.34,.91)
      p.box('cane',wx,y+3.02,-1.22,ww+.49,.17,1.26)
      p.place(wx,y+.74,-.8,()=>bay(p,ww,1.76,low||p.phase.low?'sap':'paper'))
      if(p.lod)for(const z of [-d*.33,-d*.67])k.add('paperWindow',{x:s*(w*.5+.038),y:y+.7,z,yaw:s*PI/2,w:1.31,h:1.8,lights:false})
      if(i>0)k.add('glassWindow',{x:s*w*.25,y:y+.7,z:-d-.04,yaw:PI,w:1.28,h:1.76,lights:false,remap:{stone:'cedarWood'}})
    }
  })
  roofline(p,w,h,d,roof)
  decorate(p,type,w,h,d)
  for(const [name,px,sc] of [[left,-w*.32,1.07],[right,w*.32,1.05]]) {
    if(name==='cargoNet'&&slug(ctx)==='merchant_lodge')continue
    const lift=counterProps.has(name)
    if(lift) p.box('heart',px,.44,-.34,1.48,.88,.84)
    prop(p,name,px,lift?.88:0,-.34,lift?sc*.84:sc)
  }
  p.rod('wire',[1.53,2.98,-.78],[1.53,2.98,.32],.049)
  k.add('lantern',{x:1.53,y:2.98,z:.26,lights:false,scale:1.12,remap:{lacquer:'copperPatina'}})
  p.light('door',[1.53,2.44,.26],low?0xffce88:0xffbb68,3.6,6,.038,1.47,{kind:'paper',pool:2.08,drop:2.4})
}

// 西尔瓦恩沿街非可进树屋：红杉雕花草药铺、藤编弓匠棚、树皮瓦阁楼与苔顶茶栈。
// 窗、顶与门牌建筑共用材质，矮铺仍保留露台让视。
export function buildInfill(k,lot,ctx={}) {
  const p=paint(k,{...ctx,id:lot.id})
  const v=lot.variant??0
  const low=ctx.level===0 || ctx.terrainProfile==='forest_mire'
  const workshop=/\.(sawmill_clearing|winch_station)$/.test(ctx.district)
  const bay=low?(v%2?cedarLatticeBay:barkRoundBay):
    [botanicalOgeeBay,cedarLatticeBay,barkRoundBay,cedarLatticeBay,conservatoryBay,barkRoundBay][v%6]
  const roof=v===1||v===5?hoistGable:!low&&(v===0||v===4)?greenhouseRoof:cedarPagodaRoof
  const w=Math.min((lot.solid?.width??18)-.8,14.6+(v%3)*1.1)
  const d=Math.min((lot.solid?.depth??14)-1,9.6+((v>>1)%3)*1.05)
  const floors=lot.lowFront?1:Math.max(1,Math.min(3,lot.stories||(low?1+(v%2):2+(v%2))))
  const fh=3.45,h=floors*fh
  const wall=low?(v%2?'tar':'peel'):(v%3===0?'heart':v%3===1?'spur':'heart')
  const roofMat=low?'heart':(v%3===0?'verdigris':v%3===1?'knot':'shade')
  const winGlow=low?'sap':'light'

  // 红杉托盘与挑空斜撑（树冠层向下斜撑回树干桁架，林底层坐实木桩）。
  p.box('peel',0,-.36,-d*.5,w+.42,.72,d+.16)
  p.box(wall,0,h*.5,-(d+.68)*.5,w,h,d-.68)
  k.contact(0,0,-d*.5,w*1.12,d*1.14)
  for(const s of sides){
    for(const z of [-.52,-d+.34]) p.rod('peel',[s*w*.48,-.8,z],[s*w*.48,h,z],.25)
    p.rod('spur',[s*w*.26,-3.2,-d*.42],[s*w*.48,-.36,-.44],.23)
    if(!low) p.rod('peel',[s*w*.34,-3.8,-d+.5],[s*w*.47,-.36,-d+.3],.24)
  }

  // 临街门面与雕花门楣
  const doorX=v===3?-w*.18:v===1?w*.18:0
  joinery(p,w,h,d,doorX,-.55,low)
  p.box('spur',doorX,.08,-.12,2.4,.16,.58)

  // 各层挑廊、绳栏与外挑窗
  const bays=w>=15.5?4:3
  repeat(floors,f=>{
    const y=f*fh
    if(f>0){
      p.box('spur',0,y-.12,-d*.5,w+.48,.24,d+.28)
      balustrade(p,w,y)
    }
    repeat(bays,i=>{
      const wx=(i-(bays-1)/2)*(w*.76/Math.max(1,bays-1))
      if(f===0 && Math.abs(wx-doorX)<2.25) return
      p.place(wx,y+.76,-.68,()=>bay(p,1.44,1.66,!low&&(i+f+v)%3===0?'paper':winGlow))
      // 窗下花箱与垂苔
      if(p.lod && bay!==cedarLatticeBay && (f===0 || (i+f)%2===0)){
        planter(p,wx,y+.41,-.34,.82)
      }
    })
    if(p.lod) for(const s of sides) {
      k.add('paperWindow',{x:s*(w*.5+.03),y:y+.78,z:-d*.52,yaw:s*PI/2,w:1.22,h:1.62,lights:false})
      if(f>0)k.add('glassWindow',{x:s*w*.24,y:y+.78,z:-d-.06,yaw:PI,w:1.24,h:1.66,lights:false,remap:{stone:'cedarWood'}})
    }
  })

  // 主地标对面低廊保留平露台树皮檐，不遮视线。
  if(lot.lowFront) {
    p.box(roofMat,0,h+.18,-d*.5,w+.8,.34,d+.6)
    p.box('cane',0,h+.62,-.1,w+.5,.12,.14)
    p.box('cane',0,h+.62,-d+.1,w+.5,.12,.14)
    if(p.lod) repeat(3,i=>plant(p,'bush.'+(i+1),(i-1)*w*.28,h+.34,-d*.5,1.65,i))
  } else {
    roofline(p,w,h,d,roof,doorX)
  }

  // 变体特色外挂：编织花棚、圆塔树屋、药草晾架、吊货横梁与风铃
  const awCloth=low?(v%2?'shade':'tar'):(v%3===0?'orchid':v%3===1?'cream':'crown')
  const awAlt=low?'knot':(v%2?'cream':'oath')
  if(v===0 || v===2 || v===4) {
    // 编织彩条雨棚 + 悬挂草药束
    const awW=w*.74
    repeat(8,i=>p.box(i%2?awCloth:awAlt,(i-3.5)*awW/8,2.82,.14,awW/8,.12,1.45,-.28))
    for(const s of sides) p.rod('cane',[s*awW*.46,2.1,-.58],[s*awW*.46,2.62,.78],.045)
    if(p.lod && !workshop) repeat(4,i=>{
      const hx=(i-1.5)*awW*.22
      p.rod('knot',[hx,2.62,.42],[hx,2.18,.42],.022)
      p.cyl(i%2?'dawnleaf':'crown',hx,1.96,.42,.03,.15,.46,8)
    })
  }
  if(v===3 && !lot.lowFront && !workshop) {
    // 转角八角树屋小塔楼 + 风铃
    pod(p,w*.34,h-2.8,-2.2,1.72,3.8,low?'shade':'verdigris')
    if(p.lod) prop(p,'windChimes',-w*.3,h-.3,-.24,.88)
  } else if((v===1 || v===5) && !lot.lowFront) {
    if(p.lod && !workshop) prop(p,'ropeCoil',w*.32,0,-.22,.78)
  } else if(v===4 && p.lod) {
    // 双层草药挂架与干花藤
    p.curve('crown',10,t=>[w*.76*(t-.5),h-.7*sin(t*PI),-.14],.18)
  }

  // 暖光挂灯与街侧小陈设
  if(p.lod) {
    const lx=doorX+(doorX>0?-1.55:1.55)
    p.rod('cane',[lx,2.68,-.58],[lx,2.68,.36],.045)
    // 填充铺没有独立灯光回调，保留模型自带挂灯。
    k.add('lantern',{x:lx,y:2.68,z:.32,tier:2,remap:{lacquer:'copperPatina'}})
    const sideProp=workshop?'fern':v===0?'herbAirer':v===2?'bow':v===3?'flowers':v===4?'resinCask':'flowers'
    const sx=doorX>0?-w*.35:w*.35
    prop(p,sideProp,sx,0,-.22,.82)
  }
}

// v4 以门槛为原点，楼体可向一侧偏心。首层不缩放门洞，细木窗按两侧实宽单独放样。
export function threshold(p,w,h,x,z,face) {
  p.box('tar',0,1.29,z-.08,1.86,2.58,.27)
  for(const side of sides){
    p.box('heart',side*.46,1.17,z+.07,.84,2.34,.1)
    p.rod('wire',[side*.17,.85,z+.15],[side*.17,1.29,z+.15],.036)
    p.box('joint',side*1.03,.22,z,.28,.44,.46)
    p.rod('peel',[side*1.02,.35,z],[side*.97,2.61,z],.13)
    p.rod('heart',[side*.94,2.38,z],[0,2.9,z],.14)
    p.rod('cane',[side*1.08,2.1,z],[side*1.16,2.6,z+.75],.068)
  }
  p.box('soffit',0,2.84,z+.35,2.8,.18,1.27,.26)
  p.box('wire',0,2.66,z+.93,2.83,.065,.075)
  p.box('plank',0,.045,z+.065,2.19,.09,.47)
  p.ball('sap',0,2.56,z+.13,.118,.18,.046)
  if(!p.lod)return
  const px=x>=0?Math.min(x+w*.5-.33,1.61):Math.max(x-w*.5+.33,-1.61)
  shingle(p,px,Math.min(h-.57,2.77),face%2?'bloom':'oath',face)
}

function treeHouse(p,lot,key){
  const {k}=p,{x,w,d,x0,x1,z}=lotFrame(lot),[,,,type,left,right]=houses[key]
  const {bay,roof}=houseStyle(type)
  const seed=[...key].reduce((n,c,i)=>n+c.charCodeAt(0)*(i+1),0)
  const low=p.phase.low,hang=/raft|hammock|nest|hoist|ropeCraft/.test(type)
  const stories=lot.stories,floor=3.21,h=floor*stories
  const sheen=low?'sap':/herb|arbor|glass|tea/i.test(type)?'flask':'oath'
  const shell=low?'peel':['heart','spur','heart','soffit'][seed%4]
  p.box('plank',x,-.14,z,w+.22,.28,d+.26)
  p.box(shell,x,h*.5,z-.18,w-.09,h,d-.36)
  // 穿榫落在侧墙与楼板的交点，挂厢以成对麻索而非悬空檐板承重。
  for(const side of sides){
    const u=x+side*(w/2-.11)
    for(const t of [-.26,-d+.19]){
      p.rod('peel',[u,-.72,t],[u,h+.16,t],.166)
      p.rod('heart',[x+side*w*.18,-1.78,z],[u,-.25,t],.18)
      if(hang)p.rod('rope',[u,-.48,t],[x,h+2.25,z],.081)
    }
    p.rod('rope',[u,-.63,z],[u,-.3,z],.14)
    const a=side===-1?x0:1.17,b=side===-1?-1.17:x1
    const room=b-a
    if(room>.53){
      const count=Math.max(1,Math.ceil(room/2.22))
      repeat(count,i=>{
        const px=a+(i+.5)*room/count
        p.box('heart',px,1.6,-.22,room/count-.08,2,.32)
        p.place(px,.81,-.02,()=>bay(p,Math.min(room/count*.8,1.8),1.53,sheen))
        p.box('plank',px,.72,.06,room/count,.12,.69)
      })
      const item=side===-1?left:right
      const mini=counterProps.has(item)
      prop(p,item,(a+b)/2,mini?.79:0,.255,Math.min(room*.33,mini?.57:.69))
    }
    for(let f=0;f<stories;f++){
      const length=d-.48,n=Math.max(1,Math.floor(length/2.1))
      if(!p.lod&&f>0)continue
      repeat(n,i=>{
        const pz=-.28-length*(i+.5)/n
        if(f===0&&i===0){
          p.model(lot.facade.bays[0],{x:u+side*.15,y:0,z:pz,w:length/n-.1,h:3,d:.42,yaw:side*PI/2,
            remap:{wood:'sylvaneCarvedCedar',plaster:'sylvaneMossFoot'}})
        }else k.add('paperWindow',{x:u+side*.12,y:f*floor+.8,z:pz,w:1.13,h:1.64,yaw:side*PI/2,lights:false})
      })
    }
  }
  threshold(p,w,h,x,0,seed)
  for(let f=1;f<stories;f++){
    const y=f*floor,balcony=hang||type==='crown'||(seed+f)%3===0
    p.box('heart',x,y-.08,z+.14,w+.32,.23,d+.55)
    const count=lot.facade.bays.length
    lot.facade.bays.forEach((id,i)=>{
      p.model(id,{x:x0+w*(i+.5)/count,y,z:-.18,w:w/count-.035,h:floor-.12,d:.6,
        remap:{plaster:shell==='peel'?'rootBark':'sylvaneCarvedCedar',cedarWood:'sylvaneCarvedCedar'}})
    })
    if(balcony){
      p.box('plank',x,y-.09,.1,w+.16,.16,1.48)
      p.place(x,y,.87,()=>balustrade(p,w,0))
      for(const s of sides)p.rod('heart',[x+s*w*.38,y-1,-.22],[x+s*w*.38,y,.71],.09)
    }
    if(p.lod)for(const s of sides)k.add('glassWindow',{x:x+s*w*.23,y:y+.88,z:-d-.05,yaw:PI,w:1.12,h:1.32,lights:false})
  }
  const roofKey='arch.roofModule.'+lot.roof+'.w'+(w<7.5?6:w<10?9:12)
  const remap={slateRoof:'sylvaneRoofBark',cedarShingle:'sylvaneRoofBark',clayRoofTile:'sylvaneRoofBark',wood:'sylvaneCarvedCedar'}
  if(roof===greenhouseRoof&&key!=='elder_hall')p.place(x,0,0,()=>greenhouseRoof(p,w,h,d))
  else p.model(roofKey,{x,y:h-.04,z,w:w+.87,h:Math.min(2.34,1.13+.16*d),d:d+.93,remap},
    ()=>p.box('soffit',0,.14,0,w+.65,.3,d+.58))
  if(key==='elder_hall'){
    // 三簇冠亭和九支雕杖，正中留出门洞。
    pod(p,x,h+1,z,1.89,3.21,'brassLeaf')
    for(const s of sides)pod(p,x+s*w*.39,h-2,z+.14,1.14,3.66,'soffit')
    repeat(9,i=>{
      const u=x+(i-4)*w/10
      p.rod('heart',[u,3.38,.94],[u,4.49+.17*cos(i),.94],.055)
      p.ball('wire',u,4.49+.17*cos(i),.94,.098,.14,.098)
    })
    p.curve('wire',16,t=>[x+w*(t-.5),h+.29+sin(PI*t)*1.78,.15],.117)
  }else if(type==='skyDome'||type==='watch'||type==='halo'){
    pod(p,x,h+.24,z,w*.23,1.65,'brassLeaf')
    prop(p,type==='watch'?'resinLamp':'sunHarp',x,h+1.72,-.18,.8)
  }else if(type==='stack'){
    for(const s of sides){
      p.cyl('kettle',x+s*w*.32,h,z,.17,.31,4.88,10)
      p.curve('verdigris',10,t=>[x+s*w*.32,h-1.31+2.84*t,-d*t],.117)
    }
    prop(p,'alembicTree',x,h+1.32,z,1.45)
  }else if(hang){
    p.rod('heart',[x,h+2.1,z],[x,h+2.1,.92],.13)
    p.rod('chain',[x,h+2.1,.89],[x,h+.03,.89],.053)
    prop(p,type==='raft'?'hammock':'pulley',x,h-.3,.88,.76)
  }else if(type==='basin'||type==='teaPavilion'||type==='arbor'){
    for(const s of sides)prop(p,'windChimes',x+s*w*.36,h-1.57,.35,.81)
  }else if(type==='veil'||type==='earth'||type==='sporeRoof'){
    p.model('nature.shrub.mossClump.m',{x,y:h+.77,z,w:w*.79,h:.83,d:d*.85})
  }
  if(p.lod){
    const s=seed%2?-1:1
    vine(p,x+s*w*.46,h+.04,.24,Math.min(1.25,h*.34),.2*s)
    if(type==='nest')prop(p,'hammock',x,3.44,.33,.92)
    k.contact(x,0,z,w*1.04,d*1.08)
  }
}
