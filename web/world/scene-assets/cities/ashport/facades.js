import {studio,sides,tau,slug} from './materials.js'
import {prop} from './props.js'

const {PI,sin,cos,hypot,atan2}=Math
// 面宽、进深、檐高、墙面、跨数、招牌、首层窗、楼上窗、屋顶。
export const profiles={
  lighthouse_furnace:[13,11,7,'rivet',2,'gauge',portholeBrassBay,portholeBrassBay,dockVault],
  bridge_canteen:[9,8,5,'reef',1,'chowder',stormShutterBay,stormShutterBay,hullRoof],
  customs_tower:[17,14,13,'salt',3,'anchor',warehouseClerestoryBay,portholeBrassBay,gambrelRoof],
  chart_vault:[9,8,4,'cliff',1,'chart',portholeBrassBay,portholeBrassBay,dockVault],
  merchant_council:[15,11,9,'reef',2,'compass',stormShutterBay,sternGalleryBay,lookoutRoof],
  gear_shipworks:[17,13,8,'rusted',4,'valve',stormShutterBay,portholeBrassBay,shipworksRoof],
  fish_hall:[16,10,5,'deck',3,'fish',stormShutterBay,warehouseClerestoryBay,gambrelRoof],
  anchor_tavern:[11,8,7,'pitch',1,'anchor',stormShutterBay,sternGalleryBay,hullRoof],
  voyage_exchange:[14,12,9,'salt',2,'modelBoat',stormShutterBay,sternGalleryBay,lookoutRoof],
  bilge_dice:[7,7,4,'tar',1,'dice',stormShutterBay,stormShutterBay,hullRoof],
  notary_quay:[11,10,7,'reef',2,'customsPress',stormShutterBay,sternGalleryBay,lookoutRoof],
  quay_appraiser:[9,11,6,'deck',1,'pearl',stormShutterBay,warehouseClerestoryBay,hullRoof],
  smugglers_cove:[9,7,4,'night',1,'seachest',stormShutterBay,stormShutterBay,hullRoof],
  blind_tide_hold:[10,8,4,'pitch',1,'deadKnot',warehouseClerestoryBay,warehouseClerestoryBay,dockVault],
  salvage_divers:[11,10,6,'jade',2,'divingBell',portholeBrassBay,portholeBrassBay,gambrelRoof],
  navigation_school:[14,13,8,'reef',3,'scope',portholeBrassBay,portholeBrassBay,lookoutRoof],
  tidewatch_inn:[11,9,10,'deck',1,'bell',stormShutterBay,sternGalleryBay,lookoutRoof],
  tide_press:[9,10,8,'rusted',2,'ledger',stormShutterBay,warehouseClerestoryBay,gambrelRoof],
  post_office:[12,8,5,'salt',2,'flag',stormShutterBay,stormShutterBay,gambrelRoof],
  parish_church:[11,14,9,'reef',1,'shrine',portholeBrassBay,portholeBrassBay,lookoutRoof],
  watch_house:[8,9,8,'cliff',1,'harpoon',portholeBrassBay,portholeBrassBay,hullRoof],
  harbor_arms:[9,8,6,'rivet',1,'gauge',warehouseClerestoryBay,warehouseClerestoryBay,dockVault],
  brine_bath:[13,11,5,'salt',2,'salt',warehouseClerestoryBay,warehouseClerestoryBay,dockVault],
  shanty_hall:[13,9,7,'deck',2,'concertina',warehouseClerestoryBay,warehouseClerestoryBay,hullRoof],
  east_bridge_toll:[11,9,7,'salt',2,'customsPress',warehouseClerestoryBay,warehouseClerestoryBay,gambrelRoof],
  east_bridge_oil:[10,8,6,'reef',2,'oiler',stormShutterBay,warehouseClerestoryBay,gambrelRoof],
  east_bridge_shelter:[11,8,5,'deck',2,'kettle',stormShutterBay,stormShutterBay,hullRoof],
  quayside_chandler:[12,9,7,'deck',2,'coil',stormShutterBay,warehouseClerestoryBay,gambrelRoof],
  lens_workshop:[12,10,7,'rivet',2,'lens',portholeBrassBay,portholeBrassBay,dockVault],
  stair_tea_stall:[10,8,5,'reef',2,'chowder',stormShutterBay,stormShutterBay,hullRoof],
  rope_mender:[11,9,6,'deck',2,'net',stormShutterBay,warehouseClerestoryBay,gambrelRoof],
  rivet_smithy:[13,10,7,'rusted',2,'valve',warehouseClerestoryBay,portholeBrassBay,dockVault],
  keel_canteen:[12,9,5,'pitch',2,'kettle',stormShutterBay,stormShutterBay,hullRoof],
  jetty_watch:[10,9,8,'cliff',1,'flag',warehouseClerestoryBay,warehouseClerestoryBay,lookoutRoof],
  tide_shrine:[9,8,6,'salt',1,'anchor',portholeBrassBay,portholeBrassBay,hullRoof],
  tar_apothecary:[10,8,6,'pitch',2,'tarJar',stormShutterBay,stormShutterBay,gambrelRoof],
  seaman_hospice:[13,10,8,'reef',2,'hourglass',stormShutterBay,portholeBrassBay,lookoutRoof],
  bell_bookshop:[10,9,7,'salt',2,'chart',stormShutterBay,sternGalleryBay,hullRoof],
  driftwood_yard:[13,10,6,'deck',2,'relic',warehouseClerestoryBay,warehouseClerestoryBay,gambrelRoof],
  beach_lamp_hut:[10,8,5,'reef',2,'lamp',portholeBrassBay,portholeBrassBay,hullRoof],
  'p.net_loft':[8,10,7,'pitch',1,'net',stormShutterBay,warehouseClerestoryBay,hullRoof],
  'p.houseboat':[11,7,4,'deck',1,'buoy',portholeBrassBay,portholeBrassBay,hullRoof],
  'p.cliff_cottage':[9,8,5,'reef',1,'conch',stormShutterBay,stormShutterBay,hullRoof],
  'p.quay_rowhouse':[13,11,8,'salt',3,'helm',stormShutterBay,sternGalleryBay,lookoutRoof],
  'p.merchant_villa':[17,13,10,'reef',2,'modelBoat',sternGalleryBay,sternGalleryBay,lookoutRoof]
}

// 以窗中心为原点，海事楼高层改为双眼。活动铁盖向外翻起，压扣留在下缘。
function portholeBrassBay({b,s,o,lod},glass,twin=false) {
  const radius=twin ? .346:.645
  for(const x of twin?[-.395,.395]:[0]){
    s('jade',x,0,.12,radius*1.15,radius*1.15,.157)
    s('tar',x,0,.214,radius*.95,radius*.95,.114)
    s(glass,x,0,.28,radius*.755,radius*.755,.076)
    o('brasswork',x,0,.347,radius*.916,radius*.14)
    if(!lod)continue
    b('rivet',x,radius,.37,radius*1.38,.115,.16)
    b('brasswork',x,-radius*.89,.444,.118,.23,.106)
    b('rivet',x,radius*.86,.57,radius*1.61,.092,.46,.47)
    if(lod>1) {
      for(let j=0;j<8;j++){
        const a=(j+.5)*PI/4
        s('rusted',x+radius*.928*cos(a),radius*.928*sin(a),.35+radius*.13,twin ? .035:.052)
      }
      b('pitch',x,radius*.85,.598,.088,.134,.44,.47)
    }
  }
}

function stormShutterBay({b,lod},glass) {
  b('cliff',0,0,.111,1.32,1.94,.31)
  b(glass,0,0,.269,1.047,1.59,.091)
  b('salt',0,-.945,.21,1.61,.175,.51)
  b('tar',0,0,.343,.08,1.64,.083)
  for(const u of sides) {
    b('pitch',u*.687,0,.35,.31,1.74,.159,0,-u*.56)
    if(lod>1)for(const t of sides)b('rivet',u*.68,t*.576,.445,.33,.096,.085,0,-u*.56)
    if(lod>1)for(let i=-2;i<=2;i++)b('deck',u*.687,i*.201,.45,.262,.109,.068,.29,-u*.56)
  }
  if(!lod)return
  b('tar',0,.23,.338,1.06,.083,.078)
  if(lod<2)return
  b('rivet',0,-.62,.389,.54,.074,.091)
  b('rusted',.165,-.56,.436,.068,.18,.069)
}

function cargoHoist({b,r,o,lod},y,reach) {
  b('pitch',0,y,reach/2-.19,.22,.23,reach+.54)
  b('rivet',0,y-.35,reach*.38,.13,.15,hypot(reach*.76,.67),-atan2(.67,reach*.76))
  b('rusted',0,y,reach,.28,.29,.19)
  if(!lod)return
  o('rivet',0,y-.25,reach,.174,.051,0,PI/2)
  r('hemp',[0,y-.29,reach+.15],[0,y-1.34,reach+.15],.034)
  if(lod>1)o('rusted',0,y-1.42,reach+.15,.116,.032)
}

function warehouseClerestoryBay(p,glass,twin,hoist) {
  const {b,s,lod}=p
  s('rivet',0,.302,.133,.79,.79,.206)
  s(glass,0,.302,.258,.644,.644,.105)
  b('rivet',0,-.32,.113,1.58,1.35,.32)
  b(glass,0,-.311,.281,1.297,1.21,.103)
  b('rusted',0,-.97,.235,1.66,.155,.395)
  b('rivet',0,.3,.371,1.43,.079,.081)
  if(lod) {
    for(let j=-1;j<=1;j++)b('rivet',j*.332,-.032,.385,.061,1.87-.16*Math.abs(j),.081)
    b('rivet',0,-.31,.376,1.36,.071,.077)
    if(lod>1)for(const u of sides)b('rivet',u*.231,.548,.388,.059,.688,.069,0,0,-u*.756)
  }
  if(hoist)cargoHoist(p,1.19,1.05)
}

// 船尾楼的窗廊上缘较下缘前挑，挑檐与斜撑跟随两端收口。
function sternGalleryBay({b,lod},glass) {
  b('pitch',0,0,.14,1.55,1.78,.254)
  b('deck',0,0,.405,1.67,1.76,.203,.21)
  b(glass,0,0,.509,1.48,1.54,.07,.21)
  b('pitch',0,.902,.394,1.75,.155,.879)
  b('deck',0,-.889,.216,1.69,.16,.542)
  for(const u of sides) {
    b('pitch',u*.247,0,.565,.072,1.616,.075,.21)
    if(lod>1)b('pitch',u*.567,-1.069,.226,.113,.512,.127,.793)
  }
  if(lod){
    b('pitch',0,.192,.616,1.546,.069,.07,.21)
    b('brasswork',0,.86,.839,1.72,.065,.069)
    if(lod>1)for(const u of sides)b('brasswork',u*.76,0,.573,.058,1.692,.066,.21)
  }
}

// 檐口为局部零高。每一段坡面由相邻两点决定，前后封板随折点收窄。
function roofBand({b,lod},mat,frame,d,x,y,end,top) {
  const len=hypot(x-end,top-y), angle=atan2(top-y,x-end)
  for(const u of sides) {
    const cx=u*(x+end)/2,cy=(y+top)/2
    b(mat,cx,cy,-d/2,len+.105,.199,d+1.05,0,0,-u*angle)
    b(frame,cx,cy,.55,len+.114,.237,.163,0,0,-u*angle)
    if(lod)b(frame,u*x,y+.031,-d/2,.138,.19,d+1.14)
  }
}

function loadingLoft(p,base) {
  const {b,lod}=p
  b('pitch',0,base+.71,.325,1.96,1.67,1.15)
  for(const u of sides) {
    b('deck',u*.413,base+.693,.941,.786,1.36,.134)
    b('shingle',u*.56,base+1.77,.299,1.35,.178,1.645,0,0,-u*.392)
    if(lod){
      b('rivet',u*.418,base+.69,1.026,.087,1.406,.078,0,0,u*.488)
      for(const t of sides)b('rivet',u*.605,base+.694+t*.507,1.044,.437,.094,.087)
    }
  }
  cargoHoist(p,base+1.579,1.946)
}

// 每个坡段在山墙上投影成一个梯形。两侧用菱形的上半部填角，底部藏进下一段。
// 封板依次内退，避免相接处前后两面共面闪烁。
function closeGable({b,at},wall,d,x,y,end,top) {
  const run=x-end, height=top-y, depth=d-.08*y
  if(end>0)b(wall,0,(y+top)/2,-d/2,end*2,height+.01,depth)
  for(const u of end?[1,-1]:[0]){
    at(u*end,y,-d/2,()=>b(wall,0,0,0,Math.SQRT2,Math.SQRT2,depth-.03,0,0,PI/4),0,[run,height,1])
  }
}

function gambrelRoof(p,w,d,wall) {
  const {b}=p,h=Math.min(3.86,1.28+w*.169),x=w*.5,knee=w*.346
  roofBand(p,'shingle','pitch',d,x,0,knee,h*.696)
  p.add('pitchedRoof',{y:h*.696-.075,z:-d/2,yaw:PI/2,w:d+1.09,d:knee*2+.39,h:h*.36,mat:'slate'})
  closeGable(p,wall,d,x,0,knee,h*.696)
  closeGable(p,wall,d,knee,h*.696,0,h*.985)
  loadingLoft(p,h*.196)
  if(p.lod)for(const u of sides)b('deck',u*knee,h*.337,.124,.163,h*.654,.234)
}

function dockVault(p,w,d,wall,n) {
  const {b,s,lod}=p, span=w/n,rx=span*.5,ry=Math.min(rx*.756,3)
  for(let j=0;j<n;j++) {
    const cx=(j+.5)*span-w/2, segments=lod>1?12:8
    // 两端铁封板的下半藏进墙身，拱下的开敞装卸区不添立柱。
    for(const z of [-.147,-d+.147])s(wall,cx,0,z,rx,ry,.139)
    for(let i=0;i<segments;i++) {
      const a=i*PI/segments,v=(i+1)*PI/segments
      const x=rx*cos(a),y=ry*sin(a),ex=rx*cos(v),ey=ry*sin(v)
      const mx=cx+(x+ex)/2,my=(y+ey)/2,len=hypot(x-ex,y-ey),angle=atan2(y-ey,x-ex)
      b('rivet',mx,my,-d/2,len+.072,.198,d+1.06,0,0,angle)
      b('rusted',mx,my,.565,len+.102,.266,.18,0,0,angle)
      if(lod>1)b('rivet',cx+x,y+.082,-d/2,.09,.129,d+1.11)
      if(lod>1)s('brasswork',mx,my,.669,.054)
    }
    b('tar',cx,ry+.192,-d*.54,span*.236,.787,d*.56)
    p.add('pitchedRoof',{x:cx,y:ry+.55,z:-d*.54,yaw:PI/2,w:d*.62,h:.39,d:span*.35,mat:'slate'})
    if(lod)for(let i=0;i<3;i++)
      b('rusted',cx,ry+.006+i*.195,-d*.54,span*.262,.079,d*.574)
  }
}

// 船坞在中跨保留货栈折坡与双扇吊货阁，两侧是独立排烟的铆铁筒拱。
function shipworksRoof(p,w,d,wall,n) {
  const mid=w*.347, flank=(w-mid)/2
  gambrelRoof(p,mid,d,wall)
  for(const u of sides)p.at(u*(mid+flank)/2,0,0,()=>dockVault(p,flank,d,wall,n/2))
}

function windVane({b,s,lod},x,y,z) {
  b('rivet',x,y+.57,z,.081,1.175,.081)
  b('brasswork',x,y+.84,z,1.47,.065,.078)
  b('signal',x-.52,y+.84,z,.39,.336,.071)
  b('brasswork',x+.652,y+.84,z,.241,.241,.083,0,0,PI/4)
  if(lod)s('brasswork',x,y+1.16,z,.108)
}

function lookoutRoof(p,w,d,wall,n,id) {
  const {b,c,lod}=p, h=Math.min(3.2,w*.226)
  // 四坡石板顶承托瞭望台。避开别墅中央玻璃穹顶、学校右塔与旅馆钟楼。
  p.add('hipRoof',{z:-d/2,w:w+.84,d:d+1,h,tier:2})
  const villa=id==='p.merchant_villa',inn=id==='tidewatch_inn'
  const z=villa?-2.27:inn?-1.25:-d/2, hw=.284*w,hd=villa||inn ? .78:.281*d
  const level=h+.04
  b('deck',0,level,z,2*hw+.31,.26,2*hd+.28)
  for(const u of sides)for(const v of sides){
    const x=u*(hw-.23),pz=z+v*(hd-.21)
    b('pitch',x,h/2,pz,.17,h,.18)
    p.r('rivet',[x,h-.15,pz],[x-u*.73,h-.98,pz],.071)
  }
  for(const u of sides){
    if(villa||inn)b('pitch',u*hw,level/2,z+hd,.18,level,.18)
    b('rivet',0,level+.942,z+u*hd,2*hw+.09,.096,.091)
    b('rivet',u*hw,level+.942,z,.09,.096,2*hd)
    for(let j=0;j<=4;j++)b('rivet',hw*(j/2-1),level+.49,z+u*hd,.086,.94,.092)
    if(lod)for(let j=1;j<4;j++)b('rivet',u*hw,level+.49,z+hd*(j/2-1),.086,.94,.092)
  }
  const x=id==='navigation_school'||villa||inn?-hw*.62:0
  c('rivet',x,level+.34,z,.69,.816,.627,8)
  c('glass',x,level+1.083,z,.637,.637,.904,8)
  c('jade',x,level+1.875,z,.115,.992,.817,8)
  if(lod)for(const u of sides)for(const v of sides)b('rivet',x+u*.46,level+1.09,z+v*.46,.093,.985,.093)
  windVane(p,x,level+2.25,z)
  const chimneyX=hw*.87
  b('cliff',chimneyX,level+.628,z-.41,.444,1.574,.446)
  b('rusted',chimneyX,level+1.419,z-.41,.64,.204,.647)
}

function hullRoof(p,w,d,wall) {
  const {b,lod}=p,h=Math.min(3.1,w*.251)
  // 铜包檐板从外翻舷缘折入上段瓦垄。
  roofBand(p,'jade','pitch',d,w*.5,0,w*.394,h*.24)
  closeGable(p,wall,d,w*.5,0,w*.394,h*.24)
  p.add('pitchedRoof',{y:h*.24-.08,z:-d/2,yaw:PI/2,w:d+1.13,h:h*.84,d:w*.815,tier:2})
  closeGable(p,wall,d,w*.394,h*.24,0,h*.976)
  if(lod)for(const u of sides)b('pitch',0,h+.19,-d/2+u*(d/2+.458),.293,.864,.241,u*.37)
  b('rivet',w*.216,h-.033,-d*.665,.513,1.78,.527)
  b('rusted',w*.216,h+.875,-d*.665,.689,.236,.687)
}

function trimHouse(p,w,d,h,wall) {
  const {b,model,lod}=p
  const count=Math.ceil(w/2.6)
  b('tar',0,.124,-d/2,w+.42,.248,d+.36)
  for(const u of sides) {
    const z=u>0?.07:-d-.07
    for(let i=0;i<count;i++) {
      const x=(i+.5)*w/count-w/2
      model('arch.eave.ashport',{x,y:h-.45,z,yaw:u===1?0:PI,w:w/count},
        ()=>b('pitch',x,h-.21,z,w/count,.36,.46))
    }
    if(!lod)continue
    for(const x of [-w/2,w/2]){
      const n=Math.ceil(h/2.55)
      for(let j=0;j<n;j++)model('arch.quoin',{x,y:j*h/n,z:z*.994,h:h/n,
        remap:wall==='pitch'||wall==='tar'?{stone:'basalt',weatheredStone:'granite'}:{}},
        ()=>b('cliff',x,(j+.5)*h/n,z,.43,h/n-.05,.42))
    }
  }
}

function stripes(p,w,y,depth,color) {
  const {b,model}=p
  const n=Math.max(1,Math.round(w/3.6)),width=w/n
  const cloth={signal:'lacquer',jade:'copperPatina',indigo:'slate',tar:'darkWood'}[color]
  for(let j=0;j<n;j++){
    const x=(j+.5)*width-w/2
    model('street.awning.stripe',{x,y,z:.03,w:width,d:depth,remap:{carpet:'parchment',velvet:cloth??'velvet'}},()=>{
      for(let i=0;i<6;i++){
        const dx=x+(i-2.5)*width/6
        b(i%2?'sail':color,dx,y,depth/2,width/6+.012,.09,depth*1.05,.28)
        b(i%2?'sail':color,dx,y-.14*depth-.11,depth,width/6+.012,.25,.08)
      }
    })
  }
}

function shopLamp(p,x,y,z) {
  p.model('street.lampPost.wall',{x,y,z},()=>{
    p.b('rivet',x,y+.58,z+.32,.11,.14,.81)
    p.b('amber',x,y+.28,z+.64,.28,.46,.29)
  })
}
function placard(p,x,y,z) {
  p.model('street.shopSign.ashport',{x,y,z},()=>{
    p.b('rivet',x,y+.41,z+.64,.1,.08,1.38)
    p.b('jade',x,y,z+.82,.12,.67,.87)
    p.o('brasswork',x,y,z+.82,.22,.046,0,PI/2)
  })
}

// 新街屋的墙线由地块给出。装配器已经把坐标系移到门槛、转到朝街角度。
function portHouse(k,ctx,id) {
  const {lot}=ctx,{footprint:f,stories,facade}=lot
  const side=(i,j)=>hypot(f[i].x-f[j].x,f[i].z-f[j].z)
  const w=side(2,3),d=side(1,2),h=stories*3.22,edge=w/2
  const p=studio(k,ctx),{at,b,r,c,o,s,lod,add}=p
  const [,,,skin,,sign]=profiles[id]
  const masonry=['customs_tower','tide_press','gear_shipworks','rivet_smithy','parish_church','anchor_tavern']
  const wall=masonry.includes(id)?'kiln':skin
  const ship=['p.houseboat','blind_tide_hold','beach_lamp_hut'].includes(id)
  const arch=['voyage_exchange','customs_tower','notary_quay','parish_church','merchant_council'].includes(id)
  const timber=['anchor_tavern','tidewatch_inn','shanty_hall','p.net_loft','quayside_chandler','rope_mender','p.cliff_cottage'].includes(id)
  const feature=(name,x,y,z,scale=1,yaw=0)=>prop(k,ctx,name,x,y,z,scale,yaw)
  const model=(key,opts)=>{
    if(!k.hasModel(key))return false
    k.addModel(key,{...opts,lights:false})
    return true
  }
  const brass='brasswork',rail=arch?'jade':'pitch',glass=arch?'stainedAmber':'frostedGlass'
  const signX=(id.length%2?1:-1)*(edge-.62)
  const canopy=['fish_hall','bridge_canteen','east_bridge_shelter','stair_tea_stall','keel_canteen','brine_bath',
    'bilge_dice','harbor_arms','bell_bookshop','tar_apothecary','east_bridge_oil','quay_appraiser'].includes(id)
  if(id!=='watch_house'||!ctx.motion)k.contact(0,0,-d*.5,w+.54,d+.57)
  const tower=(x,z,u,width,height,lantern)=>{
    c('granitePier',x,u+height*.5,z,width*.48,width*.5,height,8)
    for(let j=0;j<8;j++) {
      const a=j*PI/4
      b(arch?'amber':'pane',x+sin(a)*width*.469,u+height-.98,z+cos(a)*width*.469,width*.29,1.3,.09,0,a)
    }
    c('jade',x,u+height+.7,z,.1,width*.64,1.4,8)
    if(lantern)feature('lamp',x,u+height+1.31,z,.67)
    else feature('flag',x,u+height+1.3,z,.95)
  }
  // 粗石下槛、分段木骨和两面舷窗。小楼与山墙挑楼使用不同的上层出挑深度。
  b(wall,0,h*.5,-d*.5-.082,w,h,d-.164)
  b(ship?'pitch':'granitePier',0,.24,-d*.5,w+.16,.48,d+.12)
  if(ship) {
    for(const u of sides) {
      s('pitch',u*(edge-.32),.68,-d*.48,.74,.82,d*.49)
      for(let n=0;n<4;n++)b(n%2?'caulk':'rusted',0,.23+n*.21,-.01,w+n*.16,.188,.15)
      feature('buoy',u*(edge-.24),.39,.36,.52)
    }
  }
  for(let level=0;level<stories;level++){
    const y=level*3.22,over=level&&timber?.48:.02
    b(rail,0,y+3.115,over-.1,w+.31,.21,.41)
    for(const u of sides){
      b(rail,u*(edge-.08),y+1.6,over-.14,.24,3.25,.48)
      b(rail,u*edge,y+3.07,-d*.5,.2,.24,d+.19)
      const count=Math.max(1,Math.floor(d/2))
      for(let j=0;j<count;j++){
        const z=-(j+.5)*d/count
        if(ship||!arch&&level===0) {
          o(brass,u*(edge+.034),y+1.73,z,.48,.066,0,PI/2)
          s((j+level)%2?'pane':'amber',u*(edge+.023),y+1.73,z,.054,.439,.439)
        } else {
          b('pitch',u*edge,y+1.78,z,.135,1.77,1.15)
          b(glass,u*(edge+.061),y+1.8,z,.07,1.49,.98)
          if(lod) b('caulk',u*(edge+.114),y+1.78,z,.058,1.6,.08)
        }
      }
      b('pitch',u*w*.25,y+1.68,-d,1.12,1.6,.19)
      b('pane',u*w*.25,y+1.68,-d-.11,.9,1.35,.12)
      if(lod)b('zinc',u*w*.25,y+2.51,-d-.11,1.39,.12,.5,-.21)
    }
    if(over>.1)b('caulk',0,y+.04,.16,w+.28,.27,.91)
    const n=level?facade.bays.length:2
    const span=level?w/n:edge-1.05
    for(let i=0;i<n;i++) {
      const x=level?(i+.5)*span-edge:(i?1:-1)*(edge-span/2)
      const key=facade.bays[level?(level-1+i)%n:i?facade.bays.length-1:0]
      if(span>1.54&&model(key,{x,y,z:over+.22,w:span-.055,h:3.08,d:over+.52,
        remap:{plaster:arch?'plasterLime':'weatheredStone',iron:'rivetSteel',wood:'ashportFloorDeck'}}))continue
      b('pitch',x,y+1.61,over,span*.72,1.73,.27)
      b(glass,x,y+1.6,over+.15,span*.59,1.47,.09)
      b('caulk',x,y+1.61,over+.21,span*.67,.074,.067)
    }
  }
  b('pitch',0,1.24,-.03,1.85,2.48,.31)
  add('doorFrame',{z:.07,w:1.93,h:2.56,d:.42,tier:arch?3:2})
  b('amber',0,2.49,.21,1.54,.17,.07)
  if(!model(lot.roof,{z:-d/2,y:h,w:w+.47,d:d+.61,h:arch?2.63:1.92,
    remap:{slateRoof:'ashportRoofZinc',clayRoofTile:'ashportRoofZinc',cedarShingle:'ashportRoofZinc',zincRoof:'ashportRoofZinc'}}))
    add(arch?'hipRoof':'pitchedRoof',{z:-d/2,y:h,w:w+.44,d:d+.66,mat:'ashportRoofZinc'})
  if(canopy) {
    const canvas=id==='brine_bath'?'jade':id==='fish_hall'||id==='east_bridge_shelter'?'indigo':'signal'
    stripes(p,w,3.07,id==='fish_hall'?2.04:1.2,canvas)
    for(const u of sides)r('pulley',[u*(edge-.15),2,.09],[u*(edge-.15),2.73,1.12],.061)
  }
  if(timber||id==='p.merchant_villa'||id==='navigation_school') {
    const ledge=id==='tidewatch_inn'||id==='anchor_tavern'?3:3.22
    const depth=id==='p.net_loft'?1.6:.95
    b('caulk',0,ledge-.09,depth*.5,w+.29,.2,depth)
    for(const u of sides)r(rail,[u*w*.36,ledge-1.04,0],[u*w*.36,ledge-.14,depth],.12)
    if(!['tidewatch_inn','anchor_tavern'].includes(id)) {
      for(let j=0;j<4;j++)model('street.fenceRail.ironRail.l2',{x:(j-1.5)*w/4,y:ledge,z:depth,w:w/4})
    }
  }
  if(arch)for(const u of sides){
    b('salt',u*(edge-.26),h/2,.39,.49,h,.44)
    b('granitePier',u*(edge-.26),h-.32,.4,.76,.49,.76)
  }
  if(id==='customs_tower') {
    tower(0,-d*.55,h-1.75,4.45,7.1,false)
    feature('tideClock',0,h+.6,.62,1.24)
    for(const u of sides) {
      b('indigo',u*3.12,h*.58,.57,1.34,5.85,.14)
      feature('anchor',u*3.12,h*.58-.84,.73,.83)
    }
  } else if(id==='fish_hall') {
    for(const u of sides){
      const x=u*(edge-1.24)
      b('caulk',x,.4,.97,2.04,.8,1.1)
      feature(u>0?'rockCrab':'silverCatch',x,.82,.97,.86)
      c('pulley',u*(edge-.17),1.4,1.93,.089,.11,2.81)
    }
    feature('floatLine',0,3.17,.42,1.13)
  } else if(id==='parish_church') {
    tower(-3.3,-2,h-3,3,7.6,false)
    feature('bell',-3.3,h+2.21,.23,1.17)
    o(brass,0,h-1.29,.5,1.25,.076)
    for(let n=0;n<8;n++)r(brass,[0,h-1.29,.5],[cos(n*PI/4)*1.25,h-1.29+sin(n*PI/4)*1.25,.5],.054)
  } else if(id==='navigation_school'||id==='lens_workshop'||id==='p.merchant_villa') {
    k.vault('glass',0,h+.94,-d*.54,w*.34,d*.29)
    feature(id==='lens_workshop'?'lens':'sextant',0,3.38,.65,.8)
  } else if(['lighthouse_furnace','gear_shipworks','rivet_smithy','brine_bath','bridge_canteen'].includes(id)) {
    for(const u of id==='bridge_canteen'?[1]:sides){
      c('rusted',w*.31*u,h+.92,-d*.56,.39,.48,5.6,9)
      for(let j=0;j<4;j++)o('pulley',w*.31*u,h+1+j*.83,-d*.56,.48,.065,PI/2)
    }
    feature(sign,0,3.3,.52,.84)
  } else if(id==='anchor_tavern') {
    feature('anchor',0,4.43,.71,1.36)
    for(const u of sides)feature('chain',u*(edge-.61),.28,.37,.88)
  } else if(id==='jetty_watch'||id==='watch_house'||id==='tidewatch_inn') {
    tower(.12*w,-d*.5,h-.71,w*.54,4.25,true)
    feature(id==='jetty_watch'?'scope':'bell',0,h-.24,.64,.87)
  } else if(id==='rope_mender'||id==='p.net_loft') {
    feature('net',-w*.27,3.5,.94,.85)
    feature('coil',edge-.74,0,.79,.6)
  } else if(id==='shanty_hall') {
    for(const u of sides)feature(u>0?'drum':'concertina',u*w*.29,.05,.63,.93)
    for(let i=-3;i<=3;i++)feature('lamp',i,2.89,.66,.36)
  } else if(id==='voyage_exchange'||id==='merchant_council'||id==='p.cliff_cottage') {
    feature(id==='p.cliff_cottage'?'scope':'modelBoat',0,3.37,.71,1.06)
    feature('flag',w*.29,h+1,-d*.52,1.18)
  } else if(lod) {
    b('caulk',-signX,.55,.4,1.01,.15,.92)
    for(const u of sides)b('pitch',-signX+u*.33,.27,.42,.13,.54,.42)
    feature(sign,-signX,.64,.61,.49)
  }
  if(lod) {
    model('street.signage.ashportBracket',{x:signX,y:2.44,z:.25,yaw:signX>0?-1.4:1.4,scale:.83})
    b('pulley',signX,2.87,.58,.16,.096,1.17)
    feature(sign,signX,2.93,.93,.34)
  }
  return true
}

export function build(k,ctx) {
  // 岗楼背窗和挑出的窗檐不能留在全区静态投影里。独立子批在原地块让视时一并退出。
  if(ctx.lot&&ctx.motion&&slug(ctx)==='watch_house') {
    const [a,b,,e]=ctx.lot.footprint
    const width=hypot(a.x-b.x,a.z-b.z),depth=hypot(a.x-e.x,a.z-e.z)
    k.contact(0,0,-depth*.5,width+.54,depth+.57)
    ctx.motion({id:ctx.lot.owner+'/windows',pivot:[0,0,0],
      draw:q=>portHouse(q,ctx,'watch_house'),
      update(group){group.userData.cutKind='lot'}})
    return true
  }
  if(ctx.lot)return portHouse(k,ctx,slug(ctx))
  const id=slug(ctx),[w,d,h,wall,n,sign,streetBay,upperBay,roofForm]=profiles[id]
  const p=studio(k,ctx),{b,c,o,r,s,at,lod,light}=p
  const place=(m,x,y,z,q=1,yaw=0)=>prop(k,ctx,m,x,y,z,q,yaw)
  const iron=wall==='tar'||wall==='pitch'||wall==='rivet'||wall==='night'
  const frame=iron?'rusted':'rivet', glass=wall==='tar'||wall==='night'?'tar':'pane'
  const shell=id==='fish_hall'||id==='gear_shipworks'
  k.contact(0,0,-d/2,w+1.8,d+1.37)
  const masonry=['customs_tower','anchor_tavern','voyage_exchange','tide_press','gear_shipworks','tidewatch_inn'].includes(id)
  const facing=masonry?'kiln':wall
  b(facing,0,h/2,-d/2-(shell?1:0),w,h,d-(shell?2:0))
  if(shell) {
    b('pitch',0,h-.16,-1,w,.32,2)
    for(const u of sides)b(facing,u*(w/2-.18),h/2,-1,.36,h,2)
  }
  trimHouse(p,w,d,h,facing)
  b('cliff',0,.34,-d/2,w+.32,.68,d+.28)
  at(0,h,0,()=>roofForm(p,w,d,wall,n,id))
  // 门柱外缘 1.22，角柱内缘 .49w−.155。保留原开间数，连最宽的船尾窗廊也留出缝隙。
  const floors=Math.max(1,Math.floor(h/3)),bays=Math.ceil((w/2-.49-1.89)/2.08)
  const pitch=(w*.49-.19-1.26)/bays,scale=Math.min(1,pitch/1.83)
  for(let j=0;j<floors;j++){
    const y=h*(j+.5)/floors
    b(frame,0,(j+1)*h/floors,-d/2,w+.39,.22,d+.43)
    for(const u of sides){
      for(let i=0;i<bays;i++){
        const x=1.26+(i+.5)*pitch
        // 鱼厅只有一层，最外档高窗与底层百叶并列。吊绳只放在边跨。
        const outer=i===bays-1
        const bay=(j>0||shell&&outer)?upperBay:streetBay
        const hoist=outer&&j===floors-1&&roofForm!==gambrelRoof
        const size=bay===portholeBrassBay?scale:[scale,1,1]
        if((!i&&!j||bay===stormShutterBay) && glass!=='tar'){
          k.add('glassWindow',{x:u*x,y:y-.96,z:shell?-1.89:.11,w:1.48*scale,h:1.92,lights:false,
            remap:u>0||j%2?{light:'paper'}:{light:'daylight'}})
        }else at(u*x,y,shell?-2:0,()=>bay(p,glass,j>0||id==='chart_vault',hoist),0,size)
        if(lod)b(glass,u*x,y,-d-.08,1.22,1.6,.2)
      }
      for(let z=shell?-3.06:-1.66;z>-d+.6;z-=2.6) {
        s(glass,u*w/2,y,z,.13,.71,.71)
        if(lod)o('brasswork',u*(w/2+.09),y,z,.76,.074,0,PI/2)
      }
    }
  }
  for(const u of sides){
    for(const z of [.18,-d]) {
      b(frame,u*w*.49,h/2,z,.31,h,.41)
      if(lod>1)for(let j=1;j<h;j+=.62)s('brasswork',u*w*.49,j,z+.21,.057)
    }
    if(shell) b('pitch',u*.52,1.52,-1,.99,3.04,2)
  }
  k.add('doorFrame',{z:.16,w:2.14,h:3.02,d:.44,tier:iron?2:3,lights:false,
    remap:{stone:iron?'basalt':'weatheredStone'}})
  b(frame,0,3.1,.31,2.68,.31,.69)
  const deck=(y,width,depth=1.79)=>{
    b('deck',0,y,depth/2,width,.21,depth)
    for(const u of sides) {
      b('pitch',u*(width/2-.22),y*.5,depth-.16,.29,y,.31)
      r(frame,[u*width*.27,y-.21,depth-.16],[u*(width/2-.22),y-1.71,depth-.16],.12)
    }
    for(let x=-width/2;x<=width/2;x+=1.21)b('rivet',x,y+.51,depth,.113,1.06,.112)
    b('hemp',0,y+.96,depth,width,.11,.11)
  }
  const hut=(x,y,z,width,height)=>{
    c('salt',x,y+height/2,z,width*.43,width/2,height,8)
    c('shingle',x,y+height+.91,z,.13,width*.59,1.82,8)
    for(let i=0;i<8;i++)b('indigo',x+width*.43*cos(i*PI/4),y+height*.71,z+width*.43*sin(i*PI/4),.19,.94,width*.25,0,-i*PI/4)
  }
  const canopy=(color,y)=>{
    stripes(p,w,y,2.4,color)
    for(const u of sides)c('pitch',u*(w/2-.22),(y-.41)/2,2.39,.11,.14,y-.41)
  }
  const spool=(x,y,size)=>{
    o('rusted',x,y,.61,size,.18)
    for(let j=0;j<8;j++) b('rivet',x+size*cos(j*PI/4),y+size*sin(j*PI/4),.61,.66,.36,.26,0,0,j*PI/4)
    for(let j=0;j<4;j++) b('rivet',x,y,.61,size*2,.14,.22,0,0,j*PI/4)
  }
  const bars=(x,z)=>{for(let j=-4;j<=4;j++)b('rivet',x+j*.22,1.42,z,.12,2.84,.126)}
  const features={
    lighthouse_furnace(){
      for(const u of sides){c('tar',u*4.4,5,-5,1.26,1.46,10);for(let i=0;i<4;i++)o('jade',u*4.4,4+i,-5,1.33,.153,PI/2)}
      spool(0,5.11,1.5)
    },
    bridge_canteen(){deck(3.22,8.94);place('quilt',-2.37,3.31,1.48,1.1);place('kettle',2.76,0,.94)},
    customs_tower(){
      hut(0,10,-6,8,12);deck(4.2,16.95,2.24)
      for(const u of sides){hut(u*6.66,0,-1.16,4.14,15.3);b('indigo',u*3.49,8.95,.64,2.12,6.21,.19);place('anchor',u*3.49,7.22,.96,1.21)}
      place('flag',0,23.54,-6,1.63)
    },
    chart_vault(){spool(0,1.56,1.52);for(const u of sides)bars(2.29*u,.47)},
    merchant_council(){deck(4.63,14.71);for(const u of sides){hut(u*5.4,7,-4,4.81,5.46);place('flag',u*5,4.79,1.29,1.14)}},
    gear_shipworks(){for(const u of sides){spool(u*4.21,5.67,1.94);c('rivet',u*6.56,7,-8,1.01,1.16,14);c('rusted',u*6.56,13.74,-8,1.16,1.13,1.16)}},
    fish_hall(){canopy('indigo',3.92);for(const u of sides)for(let i=0;i<3;i++){const x=u*(2.68+i*1.94);b('deck',x,.45,1,1.89,.9,1.31);place(['fish','crab','salt'][i],x,.91,1)}},
    anchor_tavern(){deck(3.54,10.92);place('anchor',0,4.59,.65,1.52);for(const u of sides){place('chain',u*4,.68,1.39,1.28);place('cask',u*3.01,0,.86)}},
    voyage_exchange(){deck(3.97,13.72);place('modelBoat',0,4.09,1.06,2.66);for(const u of sides)place('odds',u*4.6,0,1.16,1.32)},
    bilge_dice(){canopy('signal',3.44);place('dice',0,4.26,.48,1.98);place('rum',2.4,0,.61)},
    notary_quay(){deck(3.66,7.57);for(const u of sides){b('indigo',u*4.43,4.63,.56,1.37,4.19,.13);place('scale',u*4.43,4,.81,.81)}},
    quay_appraiser(){canopy('jade',3.42);place('divingBell',2.69,0,1.11,1.26);place('conch',-2.56,0,1.21,1.34)},
    smugglers_cove(){for(const u of sides){c('cliff',u*3.18,2.44,-1,1.19,2.13,4.88,6);place('net',u*2.73,.56,1.12)}place('seachest',-2.68,0,1.64)},
    blind_tide_hold(){bars(1.93,.51);bars(-1.93,.51);for(const u of sides){b('tar',u*3.76,1.96,.53,1.96,2.46,.14);place('tarJar',u*3,0,.98)}place('deadKnot',0,3.44,.61,1.08)},
    salvage_divers(){deck(3.34,10.7);place('divingBell',0,3.53,.9,1.84);place('capstan',-2.36,0,1);place('buoyRack',2.56,0,.67)},
    navigation_school(){deck(4.12,13.41);hut(3.92,6,-6,6,6.46);place('scope',-3.1,4.31,1.33,1.57);place('sextant',0,7.1,.81,2.08)},
    tidewatch_inn(){for(const y of [3.34,6.69])deck(y,10.97);hut(0,9,-4,5,5.21);place('bell',0,10.41,.81,1.77)},
    tide_press(){deck(4,6.89);for(const u of sides)place('odds',u*3.66,.21,.63,.92)},
    post_office(){canopy('signal',3.52);for(const u of sides)place('flag',u*5.42,h+.91,-.43,1.6)},
    parish_church(){hut(-3.97,0,-1.36,3.51,13);place('bell',-3.91,10,.48);for(let i=0;i<10;i++)r('brasswork',[0,6,.59],[1.91*cos(i*tau/10),6+1.91*sin(i*tau/10),.59],.096)},
    watch_house(){hut(1.49,5,-3,5.61,7);deck(4,7.97);for(const u of sides)place('harpoon',u*2.44,4.14,1,1.33)},
    harbor_arms(){spool(0,4.94,1.15);for(const u of sides){bars(u*2.82,.44);place('cask',u*2.82,0,1.28)}},
    brine_bath(){canopy('jade',3.53);for(const u of sides)c('jade',u*3.69,5,-6,.72,1.13,10)},
    shanty_hall(){canopy('signal',3.8);for(const u of sides){place('drum',u*3.14,.04,1.13,1.61);place('concertina',u*3.41,5,.65,1.28)}},
    east_bridge_toll(){deck(3.6,10.6);place('scale',-2.6,0,1.05,1.1);place('bell',2.6,3.7,1.2,.92);place('flag',3.8,h+1.4,-1.2,1.25)},
    east_bridge_oil(){canopy('signal',3.5);for(const u of sides){place('oiler',u*2.8,0,1.05,1.05);place('lamp',u*2.4,2.4,1.5,.72)}place('cask',-3.8,0,1.1,.92)},
    east_bridge_shelter(){canopy('indigo',3.4);b('deck',-2.7,.45,1.05,2.4,.9,.95);place('chowder',-2.7,.92,1.05,.88);place('kettle',2.8,0,1.05,1.05);for(const u of sides)place('lamp',u*3.8,2.45,1.6,.82)},
    quayside_chandler(){canopy('indigo',3.6);deck(3.8,11.4);place('coil',-3.2,0,1.1,1.15);place('buoyRack',3.2,0,1.05,.92);place('anchor',4.6,0,.78,.95);place('oiler',-4.4,3.95,1.35,.88)},
    lens_workshop(){k.vault('glass',0,h+1.6,-5,3.2,2.3);place('lens',-2.8,0,1.12,.92);place('scope',2.8,0,1.05,1.1);place('gauge',0,3.6,.55,1.08)},
    stair_tea_stall(){canopy('signal',3.4);b('deck',2.4,.45,1.05,2.2,.9,.95);place('chowder',2.4,.92,1.05,.85);place('kettle',-2.5,0,1.05,.96);place('quilt',-3.4,3.6,.82,.92)},
    rope_mender(){deck(3.5,10.6);spool(0,4.5,1.28);place('net',-3.1,3.65,1.45,1.05);place('coil',2.8,0,1.05,1.12);place('capstan',-2.8,0,1.1,.84)},
    rivet_smithy(){for(const u of sides)c('tar',u*4.2,5.5,-6.5,.72,.92,11,8);spool(0,5,1.42);place('furnace',-3.2,0,1.1,.78);place('harpoon',3.1,0,1.05,1.1);place('chain',4.2,1.2,.85,1.08)},
    keel_canteen(){canopy('jade',3.45);b('deck',-2.8,.45,1.05,2.6,.9,1);place('chowder',-2.8,.92,1.05,.86);place('kettle',2.9,0,1.05,1.02);for(const u of sides)place('cask',u*4.5,0,1.05,.92)},
    jetty_watch(){hut(3.1,5,-2.6,4.2,6.2);deck(4.1,9.6);place('scope',-2.6,4.25,1.3,1.1);place('bell',2.4,4.25,1.3,.85);place('harpoon',-2.8,0,1,.96);place('flag',3.1,12.4,-2.6,1.35)},
    tide_shrine(){b('salt',0,h+1.3,.2,2.4,2.6,.55);place('anchor',0,h+.7,.65,1.1);for(const u of sides){place('shrine',u*2.7,0,1.02,.96);place('deadKnot',u*2.4,3.5,.55,.88)}place('bell',0,3.8,.62,.84)},
    tar_apothecary(){canopy('jade',3.4);for(const u of sides){place('tarJar',u*2.8,0,1.02,1.05);place('rum',u*3.9,.55,.85,.88)}b('pitch',-3.9,.28,.85,1.1,.56,.8);b('pitch',3.9,.28,.85,1.1,.56,.8)},
    seaman_hospice(){deck(4,12.6);b('sail',0,6.2,.42,2.4,1.6,.12);b('signal',0,6.2,.5,1.3,.36,.08);b('signal',0,6.2,.5,.36,1.2,.08);place('quilt',-3.4,4.15,1.45,1.05);place('bell',3.6,4.15,1.35,.88)},
    bell_bookshop(){canopy('indigo',3.55);deck(3.8,9.6);b('deck',-2.5,.45,1.05,2.2,.9,.95);place('chart',-2.5,.92,1.05,.72);place('compass',2.5,.92,1.05,.82);b('deck',2.5,.45,1.05,1.4,.9,.95);place('bell',0,3.95,1.3,.82)},
    driftwood_yard(){canopy('jade',3.5);for(const u of sides)b('pitch',u*4.2,.35,1.15,2.6,.32,.42,0,u*.24);place('seachest',-2.8,0,1.05,1.05);place('relic',2.8,0,1.05,1.02);place('buoyRack',4.4,0,.95,.88)},
    beach_lamp_hut(){canopy('signal',3.4);c('rivet',0,h+2.2,-1.2,.14,.22,4.4,8);place('lamp',0,h+3.8,-1.2,1.15);b('deck',2.4,.45,1.05,2.2,.9,.95);place('chowder',2.4,.92,1.05,.85);place('kettle',-2.5,0,1.05,.96);place('coil',-3.8,0,1.1,.85)},
    'p.net_loft'(){deck(3.58,7.9);for(const u of sides){place('net',u*2.21,3.71,1.71,1.34);place('coil',u*2.8,0,.83)}},
    'p.houseboat'(){for(const u of sides){s('pitch',u*4.83,.57,-3.5,2.72,1.14,3.58);place('buoy',u*3.62,0,.69)}place('helm',0,4.04,.59)},
    'p.cliff_cottage'(){hut(-3.29,0,-1.84,3.44,6.42);place('scope',2.91,0,.91,1.34);place('flag',-3.31,7.94,-1.8)},
    'p.quay_rowhouse'(){deck(4.05,12.84);for(const u of sides){place('quilt',u*4.39,4.21,1.54);place('buoyRack',u*3.42,0,.91)}},
    'p.merchant_villa'(){deck(4.13,16.7,2.4);for(const u of sides){hut(u*6.33,0,-1.51,4.93,11.77);place('scope',u*3.18,4.26,1.63)}k.vault('glass',0,10,-7,4.6,4.9);place('compass',0,4.33,1.34,2.11)}
  }
  features[id]()
  if(lod && glass!=='tar'){
    b(frame,-1.36,2.22,.76,1,.134,1.37)
    place(sign,-1.36,2.31,1.09,.39)
    placard(p,-1.38,1.68,.27)
    shopLamp(p,1.24,2,.17)
    light('door',[1.24,2.257,.86],0xffbc74,.83,5,.028,1.8,{pool:1.94,drop:2.23})
  }
}

// 连续非可进海港街屋：双联焦油木构仓楼、帆布阁、船具铺与海商石屋，带山墙吊货臂与阶前货桶缆绳。
export function buildInfill(k,lot,ctx={}) {
  const p=studio(k,ctx),{b,at,lod}=p
  const w=Math.min(16.8,(lot.solid?.width??18)-.8)
  const d=Math.min(12,(lot.solid?.depth??13)-1)
  let hcode=lot.variant??0
  for(const ch of String(lot.id??'')) hcode=(Math.imul(hcode^ch.charCodeAt(0),16777619))>>>0
  const eastDark=String(ctx.district??'').includes('east_bridge') && (lot.at?.x??0)>0
  const wallPool=eastDark?['night','tar','pitch','night']:['salt','pitch','kiln','reef']
  const clothPool=eastDark?['indigo','tar']:['signal','indigo','jade','signal']
  const split=w>=11.5?2:1
  const ratio=.48+((hcode%5)*.015)
  const units=split===2
    ? [{x:-w/2+w*ratio/2,uw:w*ratio-.12,ud:d,seed:hcode},{x:w/2-w*(1-ratio)/2,uw:w*(1-ratio)-.12,ud:d-.6,seed:(hcode>>>5)^29}]
    : [{x:0,uw:w,ud:d,seed:hcode}]
  k.contact(0,0,-d/2,w+1.1,d+1.1)
  for(let idx=0;idx<units.length;idx++) {
    const {x:cx,uw,ud,seed}=units[idx]
    const floors=lot.lowFront?1:2+((seed+(idx?1:0)+(lot.stories??2))%2)
    const fh=3.2,th=floors*fh,rise=lot.lowFront?1.15:2.1+((seed>>>2)%4)*.28
    const wall=wallPool[(seed+idx)%wallPool.length]
    const cloth=clothPool[((seed>>>6)+idx)%clothPool.length]
    const trim=wall==='pitch'||wall==='night'||wall==='tar'?'rusted':'rivet'
    const roofForm=[gambrelRoof,hullRoof,dockVault][(seed+idx)%3]
    const upperBay=roofForm===gambrelRoof?warehouseClerestoryBay:roofForm===dockVault?portholeBrassBay:sternGalleryBay
    // 海盐石基、立面主体与铁骨角柱
    b(wall,cx,th/2,-ud/2,uw,th,ud)
    b('cliff',cx,.36,-ud/2,uw+.2,.72,ud+.2)
    at(cx,0,0,()=>trimHouse(p,uw,ud,th,wall))
    for(let f=1;f<=floors;f++) b(trim,cx,f*fh,-ud/2,uw+.24,.2,ud+.24)
    for(const u of sides) {
      b(trim,cx+u*(uw/2-.09),th/2,.05,.28,th,.32)
    }
    // 夹街小宅缩短屋脊，低前排的檐口高度保持不变。
    const scaleY=rise/Math.min(3.86,1.28+uw*.169)
    at(cx,th,0,()=>roofForm(p,uw,ud,wall,1),0,[uw/(uw+.55),scaleY,1])
    // 门窗与暖琥珀港灯窗格
    const bays=Math.max(2,Math.min(4,Math.round(uw/2.4)))
    for(let i=0;i<bays;i++) {
      const wx=cx+(i-(bays-1)/2)*(uw/(bays+.2))
      if(i===0) {
        k.add('doorFrame',{x:wx,z:.13,w:1.68,h:2.58,lights:false})
      } else {
        k.add('glassWindow',{x:wx,y:.76,z:.11,h:1.61,w:1.32,lights:false,
          remap:{light:eastDark?'soot':i%2?'paper':'daylight'}})
      }
      for(let f=1;f<floors;f++) {
        const pane=eastDark?'tar':((seed+i+f)%3?'pane':'paper')
        at(wx,f*fh+1.66,0,()=>upperBay(p,pane,f>1,false),0,.89)
      }
    }
    // 条纹帆布商铺雨棚
    at(cx,0,0,()=>stripes(p,uw-.28,3.01,1.54,cloth))
    if(lod) {
      placard(p,cx+uw*.37,1.99,.09)
      if(!eastDark) {
        shopLamp(p,cx-uw*.38,1.76,.08)
        const bx=cx+uw*.3
        k.add(idx?'barrelStack':'crates',{x:bx,z:.73,scale:.69,yaw:.11})
        prop(k,ctx,'coil',bx-1.09,0,.81,.67)
      }
    }
  }
}
