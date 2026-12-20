import {whorl,tide,T,ticket,PI,tau,sin,cos,sqrt,abs,max,min,hypot,seq,sides,O,X,Y,Z,RX,RZ,add,mix,mul,radial,arc,curve,rand,arr,around,disc,hoop,sleeve,jewel,leafTip,cut,panel,dish,pot,bail,handle,planks,frame,band,arch,coronet,bench,stand,wheel,axle,boltRow,flanged,barrel,grip,linked,hinge} from './forms.mjs'
// 水侧为 +Z，重物沿 −Y。悬挂件从实测吊耳装配，不从几何中心推算。
function sheave(s,x,y,z,r=.159,m='cu'){
  disc(s,'iron',x,y,z,r*.862,r*.556,'x',16)
  for(const e of sides){
    disc(s,m,x+e*r*.278,y,z,r,r*.151,'x',16,.01)
    disc(s,'steel',x+e*r*.386,y,z,r*.311,r*.341,'x',10)
  }
  hoop(s,'hemp',x,y,z,r*.919,.023,'x',22)
}
function block(s,r=.176){
  for(const k of sides){
    s.box('fer',k*r*.613,0,0,r*.19,r*2.676,r*.717,.026)
    disc(s,'brass',k*r*.701,0,0,r*.244,.051,'x',10)
  }
  s.move('spin',O,'rx',0,tau,u=>sheave(u,0,0,0,r))
  for(const k of sides)disc(s,'iron',0,k*r*1.16,0,r*.119,r*1.42,'x',8)
}
const craneTop=2.723,craneReach=2.374
ticket('DOC_03','吊臂塔脚与绞盘共轴。局部 +Z 指向水面，回转 ±75°。空载收钩与放下网兜分开；挂点载荷只按网兜对称形体核对。',
 s=>{
   s.pin('slew',O,[0,-1,0])
   s.move('yaw',O,'ry',-5*PI/12,5*PI/12,u=>{
     u.cyl('fer',0,.067,0,.424,.134,16)
     // 轮盘后的实心限位舌在两端分别顶住止块皮垫。
     u.box('fer',0,.124,-.511,.078,.067,.326,.004)
     for(const e of sides)u.pin('tongue'+e,[-e*.039,.124,-.635],[-e,0,0])
     u.box('aged',0,1.482,0,.316,2.776,.312,.017)
     for(const e of sides){
       u.box('board',e*.226,2.487,.862,.163,.24,3.254,.016)
       u.beam('board',[e*.199,.466,.013],[e*.23,2.439,1.947],.149,.159)
       u.beam('fer',[e*.192,.583,0],[e*.22,2.413,-.645],.104,.109)
       u.tube('iron',[[e*.145,3.488,0],[e*.246,2.611,2.284]],.029)
       u.tube('iron',[[e*.141,3.491,0],[e*.224,2.589,-.697]],.023)
       for(const z of [-.639,0,1.899,2.331]){
         u.box('fer',e*.226,2.486,z,.183,.262,.104)
         jewel(u,e*.324,2.487,z,.037,'cu','x')
       }
     }
     u.box('fer',0,1.67,.158,.294,.331,.028)
     whorl(u,0,1.67,.181,.139)
     u.box('board',0,3.176,0,.243,.836,.235,.016)
     for(const y of [.326,.583,1.417,2.27,2.69,3.463])band(u,'fer',0,y,0,y>3?.274:.356,y>3?.266:.356,.115)
     u.lathe(0,3.555,0,[[0,0,'cu'],[.164,0],[.179,.061],[0,.313]],8,{flat:true})
     for(let i=0;i<3;i++)u.box('granite',0,2.201-.192*i,-.588,.511,.186,.366,.018)
     u.box('fer',0,1.702,-.584,.568,.095,.414)
     for(const e of sides)u.rod('iron',[e*.252,1.716,-.592],[e*.252,2.371,-.592],.038)
     u.move('pulley',[0,craneTop,craneReach],'rx',0,tau,v=>sheave(v,0,0,0,.177),'lower')
     for(const k of sides){
       u.box('iron',k*.172,2.628,craneReach,.072,.341,.166)
       disc(u,'cu',.178*k,craneTop,craneReach,.049,.117,'x')
     }
     disc(u,'steel',0,craneTop,craneReach,.033,.462,'x')
     u.pin('takeUp',[0,1.177,.351],Y)
     u.box('fer',0,1.184,.245,.054,.052,.194)
     hoop(u,'cu',0,1.181,.354,.046,.011,'y',12)
     u.tube('hemp',[[0,1.177,.351],[0,2.738,.361],[0,2.863,.421],[0,2.887,craneReach]],.023)
     u.pin('lead',[0,craneTop,craneReach],[0,-1,0])
     for(const f of sides)u.pin('fall'+f,[0,craneTop,craneReach+.159*f],[0,-1,0])
     // 两道垂索从轮槽引出，滑车中心与垂索中线一致。
     u.move('fall',[0,craneTop,craneReach],'sy',.449,1.782,v=>{
       for(const k of sides)v.rod('hemp',[0,0,.159*k],[0,-1,.159*k],.019,7)
       v.pin('block',[0,-1,0],[0,-1,0])
     },'lower',.43)
   },'yaw',.5)
   s.note('导向轮心在回转轴前 2.374。空载 lower=0 收钩，带网时另扣网深；只给几何行程。')
 },
 s=>{
   s.cyl('ashlar',0,.122,0,.715,.244,12,.681,.02)
   s.cyl('fer',0,.321,0,.588,.171,16)
   s.ring('cu',0,.382,0,.582,.028,24)
   s.cyl('iron',0,.446,0,.47,.081,16)
   around(s,12,u=>jewel(u,0,.244,.636,.033,'cu','y'))
   for(const e of sides)s.pose(O,[0,e*5*PI/12,0],u=>{
     u.box('ashlar',-e*.177,.314,-.635,.386,.185,.284,.016)
     u.pin('stop'+e,[-e*.039,.6105,-.635],[e,0,0])
   })
   for(const e of sides){
     s.box('aged',.39*e,.644,.626,.122,1.018,.159,.017)
     s.beam('iron',[.384*e,.188,.389],[.39*e,.91,.633],.072,.092)
     s.box('slate',.391*e,.094,.61,.239,.188,.534,.014)
     s.box('fer',.39*e,1.104,.626,.144,.084,.178)
   }
   s.move('winch',[0,.928,.626],'rx',0,2*tau,u=>{
     axle(u,0,0,0,.067,1.224)
     disc(u,'board',0,0,0,.203,.618,'x',16)
     for(const k of sides)disc(u,'fer',.297*k,0,0,.276,.052,'x',16,.007)
     arr(u,13,v=>hoop(v,'twine',0,0,0,.214,.021,'x',18,5),[.041,0,0])
     u.pose([.548,0,0],RZ,v=>wheel(v,.391,'aged',6,true))
   })
   s.pin('slew',[0,.4865,0]);s.pin('rope',[0,1.071,.441]);s.pin('operator',[.81,0,1.151],[-1,0,0])
 },
 s=>{
   s.mount('hang');block(s,.173)
   s.tube('steel',[[0,-.172,0],[0,-.306,0],[.052,-.387,0],[.038,-.461,0],[0,-.477,0],[-.061,-.451,0],[-.082,-.396,0],[-.065,-.356,0]],[.034,.037,.031,.028,.026,.023,.018,.007],9)
   for(const f of sides)s.pin('fall'+f,[0,0,.159*f],Y)
   s.pin('block',O);s.pin('hook',[0,-.451,0],[0,-1,0])
 },
 s=>{
   s.mount('hang')
   hoop(s,'iron',0,.976,0,.074,.018,'z',14)
   // 反手捻和顺手捻各十二道，起吊环正投影与网底相同。
   for(const sign of sides)for(let j=0;j<12;j++){
     const pts=seq(11,i=>radial([.027,.179,.298,.379,.427,.431,.389,.324,.243,.144,.048][i],j*PI/6+sign*i*PI/12,.033+.086*i))
     s.tube(sign===1?'twine':'hemp',pts,.012,5)
   }
   for(const [h,r] of [[.034,.04],[.382,.425],[.549,.395],[.894,.053]])s.ring('straw',0,h,0,r,.017,24,5)
   s.pin('hang',[0,1.031,0]);s.pin('centre',[0,.452,0])
 },
 s=>{
   s.box('iron',0,.041,0,.327,.082,.236)
   panel(s,'fer',[[-.141,.072],[.13,.072],[.116,.279],[.068,.311]],0,.192)
   s.box('hide',.124,.207,0,.033,.217,.202)
   for(const k of sides)jewel(s,-.11,.082,.072*k,.023,'cu','y')
   s.pin('stop',[.1405,.204,0],X)
   s.note('同件两份，止块皮面朝轮盘后舌，按底座 stop-1 与 stop1 安装。')
 })
ticket('DOC_04','仓门门槛 y=3.60。板根 threshold 与门槛同高，滚槽高端对板外端。货栈顶滑轮悬挂在梁底。',
 s=>{
   s.mount('hang')
   block(s,.219)
   s.box('aged',0,.428,0,.79,.179,.719,.017)
   for(const e of sides){
     s.box('fer',e*.143,.318,0,.059,.184,.144)
     for(const k of sides)jewel(s,e*.142,.334,k*.221,.038,'cu','y')
   }
   s.pin('hang',[0,.5175,0]);s.pin('pulley',O,X)
 },
 s=>{
   planks(s,0,-.061,.94,1.216,.122,1.88,9,'board',.005)
   for(const k of sides){
     s.box('aged',k*.451,-.197,.952,.128,.154,1.941)
     s.beam('board',[k*.451,-1.161,.067],[k*.451,-.214,1.508],.124,.122)
     s.box('fer',k*.451,-.668,0,.141,1.149,.152)
     for(const y of [-.244,-1.117])jewel(s,k*.451,y,.081,.031)
     s.box('cu',k*.571,.024,.93,.067,.048,1.834)
   }
   s.pin('threshold',O,[0,0,-1]);s.pin('landing',[0,0,1.455]);s.pin('end',[0,0,1.88],Z)
   s.note('接门槛后占前伸 1.923、下托 1.243。两侧止轮线之间净宽 1.075。')
 },
 s=>{
   const angle=Math.atan2(.74,2.41),L=hypot(.74,2.41)
   s.pose([0,.74,0],[angle,0,0],u=>{
     planks(u,0,-.059,L/2,.987,.118,L,13)
     for(const e of sides){
       u.box('aged',e*.513,.053,L/2,.096,.283,L)
       u.box('iron',e*.514,.192,L/2,.108,.041,L)
       for(const k of [.072,.5,.928])u.box('fer',e*.515,.062,k*L,.115,.302,.071)
     }
   })
   for(const k of sides){
     s.box('board',k*.417,.316,0,.106,.657,.129)
     s.beam('aged',[k*.417,.01,.041],[k*.417,.416, .73],.077,.084)
   }
   s.pin('high',[0,.74,0],[0,0,-1]);s.pin('low',[0,0,2.41],Z)
 },
 s=>{
   s.mount('wall')
   s.box('fer',0,.053,0,.253,.382,.053)
   for(const k of sides)jewel(s,k*.076,.173,.03,.024)
   disc(s,'steel',0,0,.082,.048,.151,'z')
   hoop(s,'cu',0,0,.243,.123,.029,'y',18)
   s.pin('feed',[0,0,.243],Y)
 })
ticket('DOC_13','海岸信号分片控制，lit 只显示透镜芯，sector 只开合遮片；无权威照度和常亮扇光。',
 s=>{
   disc(s,'pane',0,0,0,.474,.073,'z',32)
   for(let i=1;i<=7;i++)hoop(s,i%2?'whiteGlass':'pane',0,0,.044,.062*i,.031,'z',28,5)
   hoop(s,'cu',0,0,0,.495,.043,'z',28)
   for(const k of sides)disc(s,'fer',k*.553,0,0,.051,.136,'x')
   s.switch('lit',v=>v.egg('flame',0,0,-.058,.122,.122,.074,16,8))
   s.pin('focus',O,Z)
 },
 s=>{
   sleeve(s,'ashlar',0,.125,0,1.637,.25,.923,'y',24)
   sleeve(s,'granite',0,.059,0,1.69,.111,.294,'y',24)
   s.ring('cu',0,.234,0,1.617,.031,24)
   around(s,24,(u,i)=>{
     u.box('slate',0,.248,1.156,.017,.009,.807,.002)
     const r=i%4===0?.341:i%3===0?.212:.109
     u.tile(i%4===0?'cu':'aged', [[-.048,1.386],[0,1.386-r],[.048,1.386]],.252,.009)
     if(i%4===0)jewel(u,0,.258,1.459,.031,'patina','y')
   })
   // 扶栏留出一处接入缺口。
   for(let i=0;i<=16;i++){
     const a=(i+1)*tau/18,p=radial(1.531,a,.244)
     s.rod('fer',p,add(p,[0,.934,0]),.032)
     s.egg('cu',...add(p,[0,.921,0]),.052,.058,.052,8,4)
     if(i<16)for(const h of [.727,1.123])s.rod('iron',radial(1.531,a,h),radial(1.531,a+tau/18,h),.031)
   }
   s.pin('landing',[0,.25,1.112],Z);s.pin('foot',[0,.25,0])
 },
 s=>{
   s.pose(O,RX,u=>dish(u,'bronze',0,0,0,.537,.259,'rose',28))
   hoop(s,'cu',0,0,.249,.533,.023,'z',28)
   for(const k of sides)s.beam('iron',[0,-.513,.239],[k*.46,.205,.146],.042,.057)
   s.pin('focus',[0,0,.364],Z)
 },
 s=>{
   for(const k of sides){
     s.box('fer',0,k*.511,0,1.068,.054,.092)
     s.box('fer',k*.529,0,0,.041,1.044,.091)
   }
   arr(s,8,(u,i)=>u.move('fin'+i,O,'ry',0,1.475,b=>{
     b.box(i%2?'black':'fer',0,0,0,.126,.978,.016,.004)
     b.box('cu',.055,0,.008,.008,.971,.009,.002)
     b.cyl('brass',0,0,0,.009,1.114,7)
   },'sector'),[.127,0,0])
   s.pin('focus',O,Z)
 })

// 共用沿 X 的船体放样。每道站位为 [纵向 x, 半宽, 龙骨底高, 舷高]。
// 内外船板成对展开，端面与舷顶实封，接长处复用完全相同的截面。
const flare=[.59,.707,.829,.91,.976,1,1.011],level=[0,.11,.258,.415,.612,.821,1]
function skin(A,k,side,inner=false){
  const [x,r,b,h]=A,th=Math.min(.063,.28*r)
  const y=b+(h-b)*level[k]
  return [x,y,side*(r*flare[k]-(inner?th:0))]
}
function hull(s,rows,{openL=false,openR=false,paint='aged',rail='board',wales='cu',deck=0,depth=.091}={}){
  function point(A,side,out=true){
    const [x,r,b]=A
    return [x,b+(out?0:depth),side*(r*flare[0]-(out?0:Math.min(.063,.28*r)))]
  }
  for(let i=1;i<rows.length;i++){
    const A=rows[i-1],B=rows[i]
    for(const side of sides){
      const n=[0,0,side]
      const a=(k,inner=false)=>skin(A,k,side,inner),b=(k,inner=false)=>skin(B,k,side,inner)
      for(let k=0;k<6;k++){
        const tex=(p,top)=>[p[0]*.75+.084*k,.173*k+top*(A[3]-A[2])*(level[k+1]-level[k])*.75]
        const uv=[tex(A,0),tex(B,0),tex(B,1),tex(A,1)]
        const outdoor=k===4?paint:k===0?'ebon':k===5?'aged':'board'
        s.face(outdoor,[a(k),b(k),b(k+1),a(k+1)],n,uv,.71+.31*rand(k+3))
        s.face('board',[a(k,true),b(k,true),b(k+1,true),a(k+1,true)],mul(n,-1),uv,.64+.28*rand(k+6))
        if(k!==0){
          const c=add(a(k),mul(n,.003)),d=add(b(k),mul(n,.003))
          s.face('pitch',[c,d,add(d,[0,.011,0]),add(c,[0,.011,0])],n,null,.73)
        }
      }
      s.face(rail,[a(6),b(6),b(6,true),a(6,true)],Y,null,1.27)
      s.face('ebon',[a(0),b(0),b(0,true),a(0,true)],[0,-1,0])
      if(!deck)s.face('aged',[a(0,true),b(0,true),point(B,side,false),point(A,side,false)],mul(n,-1))
      if(deck){
        const p=(v,t)=>[v[0],deck,v[1]*t]
        for(let j=0;j<5;j++){
          const a=side*(j*.188+.001),b=side*((j+1)*.188-.001)
          s.face('board',[p(A,a),p(B,a),p(B,b),p(A,b)],Y,[[A[0]*.74,.135*j],[B[0]*.74,.135*j],[B[0]*.74,.135*j+.128],[A[0]*.74,.135*j+.128]],.82+rand(j+side*7)*.32)
        }
      }
    }
    s.face('ebon',[point(A,-1),point(A,1),point(B,1),point(B,-1)],[0,-1,0])
    s.face('aged',[point(A,-1,false),point(A,1,false),point(B,1,false),point(B,-1,false)],Y)
    if(!deck)for(let j=0;j<5;j++){
      const p=(v,t)=>[v[0],v[2]+depth+.019,t*(v[1]*flare[0]-.031)]
      const lo=(j-2.5)*.392+.006,hi=lo+.38
      s.face('board',[p(A,lo),p(B,lo),p(B,hi),p(A,hi)],Y,null,.79+.31*rand(j+84))
    }
  }
  for(const e of sides){
    const edge=rows.map(v=>skin(v,6,e))
    const base=rows.map(v=>skin(v,4,e))
    s.tube(rail,edge,.046,6)
    s.tube(wales,base,.023,6)
    s.tube('ebon',rows.map(v=>skin(v,2,e)),.013,5)
  }
  for(const [end,open,V] of [[-1,openL,rows[0]],[1,openR,rows.at(-1)]]){
    if(open)continue
    for(let k=0;k<6;k++){
      const l=(i,t)=>add(skin(V,i,t),[-end*.039,0,0])
      s.face(k%2?'aged':'board',[skin(V,k,-1),skin(V,k,1),skin(V,k+1,1),skin(V,k+1,-1)],[end,0,0])
      s.face('aged',[l(k,-1),l(k,1),l(k+1,1),l(k+1,-1)],[-end,0,0])
    }
    s.beam(rail,skin(V,6,-1),skin(V,6,1),.074,.077)
  }
  s.tube('ebon',rows.map(([x,r,b])=>[x,b-.034,0]),.079,6)
}
function rib(s,station,m='aged',th=.039){
  const p=(i,k)=>add(skin(station,i,k,true),[0,0,-k*.016])
  const points=[6,5,4,3,2,1].map(i=>p(i,-1)).concat([1,2,3,4,5,6].map(i=>p(i,1)))
  s.tube(m,points,th,6)
}
function cleat(s,x,y,z){
  s.box('iron',x,y+.034,z,.179,.062,.105)
  for(const k of sides)s.rod('iron',[x+k*.042,y,z],[x+k*.062,y+.147,z],.022,8)
  s.box('fer',x,y+.144,z,.236,.047,.069)
}
const skiff=[[-1.876,.449,.091,.75],[-1.51,.656,.012,.691],[-.92,.719,0,.663],[-.61,.73,0,.659],[0,.732,0,.659],[.61,.73,0,.659],[1.04,.679,.018,.676],[1.584,.398,.108,.817],[1.924,.078,.321,1.044]]
ticket('DOC_05','船首 +X，靠岸舷 +Z。空渡舟的装配水线以 waterline 为准，落脚点在两块可拆横板之间。桨和桨架按轴点装配。',
 s=>{
   hull(s,skiff,{paint:'patina',wales:'fer'})
   for(const j of [1,2,3,5,6,7])rib(s,skiff[j],'aged',.03)
   for(const x of [-.61,.61]){
     for(const e of sides)s.box('aged',x,.389,e*.611,.296,.068,.151)
     s.pin(x<0?'seatA':'seatB',[x,.423,0])
   }
   for(const e of sides)s.pin(e<0?'gunwaleL':'gunwaleR',[0,.705,e*.739])
   s.box('board',-1.59,.548,0,.287,.079,1.002)
   s.tube('aged',[[1.459,.136,0],[1.891,.519,0],[1.934,1.148,0]],.061,8)
   cleat(s,1.763,.919,0)
   for(const k of sides)s.pose([0,.442,k*.706],[0,k>0?0:PI,0],u=>tide(u,0,0,0,1.119,17,(x,y)=>(.732-.002*abs(x)/.61)*(.976+((.442+y)/.659-.612)*.024/.209)-.706))
   s.pin('waterline',[0,.31,0]);s.pin('land',[0,.705,.739],Z);s.pin('sole',[0,.11,0])
   s.note('水位以 waterline 为准。中跨留 0.94 的登舟开间，foot 区在内底顶面。')
 },
 s=>{
   for(const e of sides){
     s.box('board',e*.071,.043,0,.139,.086,1.219,.009,2)
     for(const k of sides)jewel(s,e*.071,.088,k*.542,.016,'fer','y')
   }
   s.pin('seat',O,[0,-1,0])
 },
 s=>{
   s.rod('board',[0,0,-.741],[0,0,.851],.033,10,.047)
   grip(s,[0,0,-.867],[0,0,-.59],.041,'aged')
   sleeve(s,'hide',0,0,0,.052,.219,.023,'z')
   s.tile('board',[[-.042,.751],[.042,.751],[.129,1.007],[.146,1.426],[.092,1.568],[-.092,1.568],[-.146,1.426],[-.129,1.007]],0,.057)
   s.box('fer',0,0,1.419,.286,.062,.044)
   s.pin('lock',O,X);s.grip(0,0,-.698,Z)
 },
 s=>{
   s.box('iron',0,.036,0,.242,.071,.125)
   s.cyl('cu',0,.104,0,.029,.127,10)
   s.move('sweep',[0,.155,0],'ry',-.647,.647,u=>{
     u.tube('brass',[[-.095,.137,0],[-.091,.061,0],[-.058,.017,0],[0,0,0],[.058,.017,0],[.091,.061,0],[.095,.137,0]],.018)
     u.pin('lock',[0,.076,0],X)
   },'sweep',.5)
   s.pin('gunwale',O,[0,-1,0])
 })
const barge=[[-3.061,.861,.194,1.058],[-2.677,1.136,.023,.975],[-2.291,1.186,0,.943],[-1.718,1.186,0,.943],[-1,1.186,0,.943],[0,1.186,0,.943],[1,1.186,0,.943],[1.718,1.186,0,.943],[2.319,1.17,.018,.978],[2.81,.993,.167,1.062],[3.144,.502,.315,1.179]]
ticket('DOC_06','空货舱不带货物。平甲板与跳板接口同高，独立舱盖、船棚和艉舵按挂点装配。',
 s=>{
   hull(s,barge,{paint:'wineHide',wales:'aged'})
   for(let j=1;j<barge.length-1;j++)rib(s,barge[j])
   for(const k of sides){
     planks(s,0,.94,.951*k,5.282,.098,.511,3,'board',.004)
     s.box('aged',0,.85,k*.763,5.278,.124,.087)
     for(const e of sides)cleat(s,e*2.341,.989,k*.928)
     for(let i=0;i<6;i++)s.box('ebon',(i-2.5)*.807,.527,k*1.158,.129,.583,.117,.019)
     s.pin(k===1?'land':'landB',[.117,.989,k*1.205],[0,0,k])
   }
   for(const x of [-1.999,1.999]){
     planks(s,x,.94,0,1.274,.098,1.402,7)
     for(const y of [-.658,.658])s.box('aged',x,.526,y,.143,.866,.091)
   }
   frame(s,0,.736,0,2.756,.347,1.444,.093,'aged',false)
   s.box('board',0,.257,0,3.026,.087,1.442)
   s.pin('hatch',[0,1.083,0]);s.pin('canopy',[-1.792,.989,0]);s.pin('tiller',[-3.081,1.1,0]);s.pin('waterline',[0,.443,0]);s.pin('hold',[0,.3005,0])
   s.note('平甲板沿两舷贯通，双侧各留 0.511 宽边板。板端不得盖住舱盖提环。')
 },
 s=>{
   arr(s,9,(u,i)=>u.box(i%2?'board':'aged',0,.048,0,.301,.096,1.457,.008,2),[.309,0,0])
   for(const k of sides){
     s.box('fer',0,.11,k*.486,2.764,.039,.075)
     for(const e of sides)hoop(s,'cu',e*1.051,.128,k*.49,.076,.012,'z',14)
   }
   s.pin('hatch',O,[0,-1,0])
 },
 s=>{
   const roof=(x,t)=>[x,1.054+.433*sin(PI*t),-.973*cos(PI*t)]
   for(const x of [-.647,0,.647]){
     s.tube('aged',seq(17,j=>roof(x,j/16)),.046,8)
     for(const e of sides){
       s.box('aged',x,.53,.972*e,.091,1.061,.091)
       s.box('iron',x,.092,.972*e,.123,.184,.121)
     }
   }
   for(let i=0;i<6;i++)for(let j=0;j<16;j++){
     const x=i*.226-.678,t=j/16,a=roof(x,t),b=roof(x+.226,t),c=roof(x+.226,t+1/16),d=roof(x,t+1/16)
     const n=[0,sin(PI*(t+.03)),-cos(PI*(t+.03))]
     s.face(i===0||i===5?'red':'linen',[a,b,c,d],n)
     s.face('sack',[a,b,c,d],mul(n,-1),null,.86)
   }
   for(const e of sides)s.rod('twine',[-.732,1.063,.977*e],[.728,1.063,.977*e],.022,6)
   s.pin('canopy',O,[0,-1,0])
 },
 s=>{
   s.move('steer',O,'ry',-.51,.51,u=>{
     u.cyl('fer',0,-.469,0,.06,1.317,12)
     u.beam('board',[0,.132,0],[1.03,.338,0],.083,.088)
     grip(u,[.901,.312,0],[1.351,.415,0],.046,'hide')
     panel(u,'aged',[[0,-.57],[-.43,-.6],[-.548,-1.12],[-.083,-1.174],[0,-1.074]],0,.081)
     for(const y of [-.669,-1.036])u.box('fer',-.198,y,0,.476,.066,.103)
     u.grip(1.18,.383,0)
   },'steer',.5)
   s.pin('tiller',O,Y)
 })

const joint=x=>[x,1.211,0,1.142]
const broadside=[joint(-1.1),joint(-.517),joint(0),joint(.517),joint(1.1)]
const bow=[joint(0),[.579,1.195,.001,1.16],[1.147,1.011,.056,1.284],[1.643,.717,.188,1.438],[2.039,.373,.379,1.574],[2.338,.073,.716,1.77]]
const stern=[[-2.028,.799,.296,1.512],[-1.769,1.019,.108,1.346],[-1.384,1.12,.076,1.236],[-.727,1.193,.009,1.165],joint(0)]
const deckY=1.124
function section(s,stations,openL,openR){
  hull(s,stations,{openL,openR,paint:'lake',rail:'aged',wales:'cu',deck:deckY})
  for(const e of sides){
    const curve=stations.map(v=>add(skin(v,6,e),[0,.449,0]))
    s.tube('aged',curve,.039,7)
    s.tube('twine',curve.map(p=>add(p,[0,-.201,0])),.017,6)
    stations.forEach((p,i)=>{
      if(i===stations.length-1&&openR)return
      const x=skin(p,6,e)
      s.rod('board',x,curve[i],.041,8)
      s.cyl('cu',...curve[i],.05,.098,8)
      if(!i&&openL)return
      const y=skin(p,4,e)
      s.beam('aged',skin(p,1,e),x,.071,.058,.006)
      disc(s,'cu',...y,.044,.092,'z',8)
    })
  }
  for(const [P,key,n] of [[stations[0],openL?'aft':'transom',[-1,0,0]],[stations.at(-1),openR?'fore':'stem',X]]){
    s.pin(key,[P[0],deckY,0],n)
    if(key==='fore'||key==='aft'){
      for(const e of sides){
        s.pin(key+e,skin(P,6,e),n)
        s.pin(key+'Rail'+e,add(skin(P,6,e),[0,.449,0]),n)
      }
    }
  }
  s.pin('waterline',[stations[Math.floor(stations.length/2)][0],.523,0])
}
ticket('DOC_07','首朝 +X，插入任意个 2.20 长中段。各段拼缝同剖面，舷顶比甲板高 0.018，栏心再高 0.449。接合时先对 fore 与 aft，后比两边栏端。',
 s=>{
   section(s,bow,true,false)
   s.tube('aged',[[.407,-.01,0],[.834,-.024,0],[1.408,.043,0],[1.944,.217,0],[2.341,.696,0],[2.395,1.854,0]],.106,7)
   s.beam('board',[1.259,1.194,0],[3.176,2.058,0],.123,.113)
   for(const e of sides){
     s.rod('twine',[.579,1.616,e*1.205],[3.044,1.998,0],.014)
     s.rod('twine',[3.044,1.998,0],[2.309,.843,e*.044],.014)
     s.tube('cu',[[1.186,1.224,1.003*e],[1.721,1.317,.721*e],[2.082,1.475,.371*e],[2.367,1.819,.154*e]],.035)
     cleat(s,.729,1.124,e*.76)
   }
   s.pin('bowsprit',[3.176,2.058,0],X)
 },
 s=>{
   section(s,broadside,true,true)
   for(const e of sides){
     s.box('aged',0,1.153,e*.95,2.189,.067,.164)
     for(const x of [-.771,.771]){
       s.rod('iron',[x,.733,e*1.202],[x,1.212,e*1.287],.023)
       hoop(s,'cu',x,1.233,e*1.286,.054,.013,'z',12)
       s.pin('stay'+x+':'+e,[x,1.233,e*1.286])
     }
   }
   s.pin('mast',[0,deckY,0]);s.pin('rib',[0,.156,0])
 },
 s=>{
   section(s,stern,false,true)
   // 高艉楼为封闭环境件，铅圈内是厚玻璃，不绘制假入口。
   s.box('aged',-1.349,1.605,0,1.183,.96,1.786,.018)
   for(const e of sides){
     arr(s,7,(u,i)=>u.box(i%3?'board':'aged',0,0,0,.159,.751,.052,.004,1),[.161,0,0],[-1.337,1.653,e*.901])
     for(const x of [-1.612,-1.054]){
       disc(s,'black',x,1.742,e*.943,.173,.05,'z')
       disc(s,'pane',x,1.742,e*.975,.149,.037,'z')
       hoop(s,'cu',x,1.742,e*.991,.162,.022,'z',16)
       s.box('iron',x,1.742,e*.994,.026,.304,.022)
     }
     s.box('cu',-1.337,2.031,e*.914,1.286,.036,.074)
     s.box('board',-1.363,2.153,e*.887,1.477,.107,.131)
   }
   planks(s,-1.349,2.113,0,1.426,.111,1.918,9)
   for(const e of sides){
     s.pose([-1.349,1.512,e*.969],[0,e>0?0:PI,0],u=>tide(u,0,0,-.041,.97))
     s.pose([-.751,1.677,e*.431],[0,PI/2,0],u=>whorl(u,0,0,0,.137,e))
   }
   s.box('board',-1.945,1.674,0,.082,.843,1.751)
   for(const k of [-1,0,1]){
     s.box('black',-1.995,1.745,k*.512,.047,.37,.334)
     s.box('pane',-2.021,1.745,k*.512,.034,.329,.294)
     s.box('cu',-2.048,1.745,k*.512,.034,.347,.026)
     s.box('iron',-2.049,1.734,k*.512,.037,.023,.324)
   }
   s.pin('upper',[-1.291,2.1685,0])
 },
 s=>{
   rib(s,joint(0),'board',.064)
   s.box('aged',0,.159,0,.174,.142,1.708)
   for(const e of sides){
     s.beam('aged',[0,.199,e*.61],[0,.979,e*1.097],.061,.071)
     disc(s,'cu',0,.398,e*.731,.032,.10,'x')
   }
   s.pin('rib',[0,.156,0])
 })
// 帆顶沿 X。展开和收束各自成形，安装对同一组四个以上的拴点，不做平面缩放。
const yardY=4.123
export const clews=[-1.674,-1.116,-.558,0,.558,1.116,1.674]
function ties(s){
  s.pin('head',O)
  for(const [i,x] of clews.entries()){
    hoop(s,'twine',x,.061,0,.097,.012,'x',12)
    s.pin('tie'+i,[x,.061,0])
  }
}
function fabric(s,sample,nx,ny){
  const at=(i,j)=>sample(i/nx,j/ny)
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const p=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)]
    const face=(ii,jj)=>[ii/nx*2.74,jj/ny*1.846]
    const uv=[face(i,j),face(i+1,j),face(i+1,j+1),face(i,j+1)]
    const colour=(i===0||i===nx-1)?'lake':(j===1||j===ny-2)?'twine':i%6===0?'sack':'linen'
    const q=i%4===3?.81:i%4===0?.959:1
    for(const n of [[0,0,-1],Z]){
      const k=n[2]===1?1:.88
      s.face(colour,[p[0],p[1],p[2]],n,[uv[0],uv[1],uv[2]],q*k)
      s.face(colour,[p[0],p[2],p[3]],n,[uv[0],uv[2],uv[3]],q*k)
    }
  }
  for(const t of [0,1]){
    s.tube('twine',seq(nx+1,i=>sample(i/nx,t)),.014,5)
    s.tube('hemp',seq(ny+1,j=>sample(t,j/ny)),.017,6)
  }
  for(let i=0;i<7;i++)s.pin('hem'+i,sample(i/6,1),[0,-1,0])
}
ticket('DOC_08','桅脚对中段 mast，横桁与两种布帆共用七个吊点。展开时下垂到 −Y 并向 +Z 鼓出。绳梯按 0.30 等距，不登记正式通路。',
 s=>{
   s.cyl('board',0,2.398,0,.121,4.796,14,.074)
   for(const y of [.13,.452,1.499,2.931,3.894,4.151,4.626]){
     const r=.139-y*.0092
     sleeve(s,y===4.151?'cu':'fer',0,y,0,r,.106,.033)
   }
   s.cyl('aged',0,.119,0,.256,.238,10,.211)
   s.cyl('brass',0,.243,0,.211,.046,10)
   for(const e of sides){
     s.box('aged',.169*e,.863,0,.123,.079,.574)
     s.beam('aged',[.069*e,.541,0],[.189*e,.913,0],.054,.071)
     for(const k of sides){
       const anchor=[e*.771,.109,k*1.286]
       s.rod('hemp',[0,4.542,0],anchor,.016,7)
       s.pin('stay'+e*.771+':'+k,anchor,[0,-1,0])
     }
     s.rod('twine',[0,4.656,0],[.191,4.123,e*1.86],.017,7)
     s.pin('lift'+e,[.191,4.123,e*1.86],[0,-1,0])
   }
   s.cyl('cu',0,4.808,0,.114,.089,10)
   s.egg('cu',0,4.922,0,.078,.126,.078,10,6)
   s.box('iron',.103,yardY,0,.204,.196,.243)
   s.pin('step',O,[0,-1,0]);s.pin('yard',[.191,yardY,0],X)
   s.pin('ladder',[-.553,3.624,0],[0,-1,0])
   s.box('aged',-.287,3.666,0,.682,.084,.842)
   for(const e of sides){
     s.beam('aged',[-.074,3.325,.077*e],[-.357,3.631,.285*e],.061,.056)
     disc(s,'cu',-.553,3.671,e*.264,.034,.117,'y',10)
     s.box('fer',-.553,3.612,e*.264,.035,.044,.067)
     s.pin('eye'+e,[-.553,3.624,e*.264],[0,-1,0])
   }
 },
 s=>{
   for(const e of sides){
     s.rod('board',O,[e*2.002,0,0],.091,12,.058)
     disc(s,'cu',1.936*e,0,0,.073,.084,'x')
     hoop(s,'hemp',e*1.86,0,0,.077,.022,'x',13)
     s.pin('lift'+(-e),[e*1.86,0,0])
   }
   for(const [i,x] of clews.entries()){
     s.pin('tie'+i,[x,0,0])
     for(const e of sides)hoop(s,'twine',x+e*.029,0,0,.086-.012*abs(x),.009,'x',12,5)
   }
   s.pin('yard',O,[0,0,-1]);s.pin('head',[0,-.061,0],[0,-1,0])
 },
 s=>{
   ties(s)
   const f=(u,v)=>{
     const a=PI*2*v-Math.PI/2,fold=.076*sin(PI*6*u)**2,R=.136+.038*sin(PI*u)+fold*.45
     return [(u-.5)*3.348,-.117-fold*.62-R*sin(a),R*cos(a)+.027*sin(7*PI*u)]
   }
   // 折帆有正、背和端头。每道束绳固定鼓包，背向折面法向按圆周求取。
   for(let i=0;i<36;i++)for(let j=0;j<12;j++){
     const u=i/36,v=j/12,a=tau*(v+1/24)-PI/2
     const p=[f(u,v),f(u+1/36,v),f(u+1/36,(j+1)/12),f(u,(j+1)/12)]
     s.face(i%6?'linen':'lake',p,[0,-sin(a),cos(a)],null,j%3?.821:1)
   }
   for(const end of [0,1])s.face('sack',seq(12,j=>f(end,j/12)),end?X:[-1,0,0])
   for(const [i,x] of clews.entries()){
     s.tube('twine',seq(14,j=>[x,.015+(f(i/6,j/13)[1]-.016)*1.071,f(i/6,j/13)[2]*1.07]),.017,6)
     s.pin('hem'+i,f(i/6,.5),[0,-1,0])
   }
 },
 s=>{
   ties(s)
   const field=(u,v)=>{
     const belly=sin(PI*v)*(.328+.202*sin(PI*u))
     return [(u-.5)*(3.348+.359*v),-v*(2.337+.162*sin(PI*u))-.055*sin(6*PI*u)**2*(1-v),
      belly+v*.152+.032*sin(PI*12*u)*sin(PI*v)]
   }
   fabric(s,field,36,18)
   for(const e of [0,1])s.tube('twine',[field(e,1),[e?1.892:-1.892,-2.512,.087],[e?1.737:-1.737,-2.624,.09]],.013)
 },
 s=>{
   s.mount('hang')
   for(const e of sides){
     const p=e*.264
     s.rod('twine',[p,0,0],[p,3.559,0],.021,7)
     hoop(s,'hemp',p,3.57,0,.05,.015,'x',14,5)
     s.pin(e<0?'leftHand':'rightHand',[p,3.511,0],Y)
     s.pin('eye'+e,[p,3.624,0])
     disc(s,'fer',p,.012,0,.049,.024,'y',9)
     for(let j=0;j<12;j++)s.cyl('hemp',p,.148+.3*j,0,.036,.078,8)
   }
   for(let i=0;i<12;i++){
     const y=.148+i*.3
     disc(s,'board',0,y,0,.024,.622,'x',9)
     s.pin('rung'+i,[0,y,0])
   }
   s.pin('hang',[0,3.624,0]);s.pin('foot',[0,.148,.24],Z)
   s.note('船用悬挂索具，两绳心距 0.528。12 档，首末档中心 0.148 和 3.448。')
 })
