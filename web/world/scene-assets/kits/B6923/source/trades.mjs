import {whorl,tide,T,ticket,PI,tau,sin,cos,sqrt,abs,max,min,hypot,seq,sides,O,X,Y,Z,RX,RZ,add,mix,mul,radial,arc,curve,rand,arr,around,disc,hoop,sleeve,jewel,leafTip,cut,panel,dish,pot,bail,handle,planks,frame,band,arch,coronet,bench,stand,wheel,axle,boltRow,flanged,barrel,grip,linked,hinge} from './forms.mjs'
import {dial,gear,coil,hammer} from './metals.mjs'
// 一个游摆轴服务试摆架和壁钟。配重在玻璃之后运动。
export function pendulum(s,x,y,z,len,r,limit=.18){
  s.move('swing',[x,y,z],'rz',-limit,limit,u=>{
    u.rod('brass',O,[0,-len,0],r*.118,8)
    disc(u,'cu',0,-len,0,r,.033,'z',20,.005)
    coronet(u,0,-len,.024,r*.71,'gold')
    u.pin('bob',[0,-len,0],Z)
  },'swing',.5)
}
export function finial(s,x,y,z,r=.042,m='cu'){
  s.pose([x,y,z],O,u=>u.lathe(0,0,0,[[0,0,'aged'],[r,0],[r,.56*r,m],[r*.61,r],[r*.84,1.53*r],[0,2.93*r]],8,{flat:true}))
}
export function casework(s,w,h,d,levels,m='board',rear=true){
  for(const e of sides){
    s.box(m,e*(w/2-.046),h/2,0,.092,h,d,.009,1)
    s.box('aged',e*(w/2-.05),.062,0,.119,.124,d+.041,.008)
    s.box('cu',e*(w/2-.05),.141,0,.104,.033,d+.011)
  }
  if(rear)arr(s,Math.ceil(w/.179),(u,i)=>u.box(m,0,h/2,-d/2+.014,(w-.179)/Math.ceil(w/.179)-.002,h-.031,.027,.004,1,.69+.18*rand(i)),[(w-.179)/Math.ceil(w/.179),0,0])
  for(const y of levels){
    s.box(m,0,y-.032,0,w-.18,.064,d-.027,.006)
    s.box('aged',0,y-.028,d/2-.005,w-.178,.052,.034,.003)
    for(const e of sides)jewel(s,e*(w/2-.133),y-.03,d/2+.014,.014,'cu')
  }
  s.box(m,0,h-.019,0,w+.074,.076,d+.054,.013)
  s.box('cu',0,h-.07,d/2+.006,w+.023,.016,.02,.002)
}
function brassBed(s,r=.351){
  s.cyl('aged',0,.044,0,r,.088,12,r,.011)
  sleeve(s,'cu',0,.063,0,r+.006,.021,.018,'y',12)
}
ticket('CIV_25','机芯前后可见。minute 与 hour 各转一圈，swing 为游摆幅度，不绑定场景时刻。',
 s=>{
   bench(s,1.601,.852,.847,3)
   s.box('lake',.096,.858,.075,.967,.022,.524)
   frame(s,-.598,.849,0,.285,.104,.624,.022,'aged')
   arr(s,4,u=>u.box('board',0,0,0,.257,.082,.017),[0,0,.111],[-.598,.91,0])
   s.box('aged',0,.919,-.362,1.36,.14,.094)
   for(let i=0;i<6;i++)s.cyl(i%2?'brass':'iron',i*.124-.247,1.013,-.361,.016,.102,8)
   s.work(.096,.869,.075)
 },
 s=>{
   brassBed(s)
   for(const k of sides){
     s.box('aged',k*.277,.347,0,.069,.518,.133,.013)
     disc(s,'brass',k*.268,.467,0,.047,.089,'x')
   }
   s.move('tilt',[0,.467,0],'rx',-.53,.61,u=>{
     hoop(u,'cu',0,0,0,.229,.023,'z',24)
     for(const k of sides)disc(u,'steel',k*.25,0,0,.018,.074,'x')
     suture(u)
     u.work(0,0,.016,Z)
   },'tilt',.45)
 },
 s=>{
   s.box('aged',0,.056,0,.968,.112,.532,.019)
   for(const e of sides){
     s.box('board',e*.358,.847,-.063,.105,1.531,.106,.009)
     finial(s,e*.358,1.602,-.063,.067)
     s.beam('aged',[e*.358,.104,.221],[e*.358,.583,-.06],.062,.071)
   }
   arch(s,0,1.299,-.062,.72,.557,.048,'aged',.282)
   s.box('board',0,1.363,-.074,.739,.142,.116)
   s.box('board',0,1.021,-.074,.739,.087,.116)
   dial(s,0,1.325,.037,.332,true)
   pendulum(s,0,1.037,.043,.691,.127,.222)
   s.work(0,1.325,.194,Z)
 },
 s=>{
   bench(s,.973,.593,.781)
   s.box('fer',0,.817,0,.703,.072,.224)
   for(const e of sides)s.move('vise'+e,[e*.235,.906,0],'px',0,-e*.123,u=>{
     u.box('cu',0,0,0,.099,.219,.241)
     u.box('hide',-e*.052,.076,0,.014,.073,.252)
   },'vise')
   axle(s,0,.871,0,.022,.86)
   s.move('handle',[.45,.871,0],'rx',0,PI,u=>u.pose(O,RZ,b=>wheel(b,.127,'cu',4)),'vise')
   s.work(0,.853,0)
 })
function suture(s){
  for(const k of sides)for(const a of sides)s.rod('brass',[k*.147,a*.173,0],[k*.109,a*.111,0],.017,6)
}
function tweezer(s,len=.354,spread=.04,mat='steel'){
  for(const k of sides)s.move('arm'+k,[-len/2,0,0],'ry',k*.08,0,u=>{
    u.tube(mat,[[0,0,0],[len*.3,0,-k*.009],[len*.834,0,-k*spread*.5],[len,0,-k*.004]],[.017,.012,.009,.004],6)
  },'pinch')
  s.grip(-len*.22,0,0)
}
ticket('CIV_26','维修小件以台面支承或指握分取，目镜有内圈与透镜。',
 s=>tweezer(s),
 s=>{
   s.lathe(0,0,0,[[.05,0,'fer'],[.093,0],[.094,.031,'cu'],[.076,.04,'black'],[.054,.113,'cu'],[.068,.121],[.063,.147],[.041,.147,'black'],[.038,.129],[.051,0],[.05,0]],16)
   s.egg('pane',0,.121,0,.043,.016,.043,16,6);s.grip(0,.065,0,Y)
 },
 s=>{gear(s,18,.012);s.cyl('steel',0,.053,0,.014,.128,7);s.pin('shaft',[0,0,0])},
 s=>hammer(s,.341,.041,'brass'))
ticket('CIV_27','独立空盘不带针。外壳通孔、悬挂配重和钢质螺片分别取用。',
 s=>coil(s,'steel',.029,.021,7,.036,.008),
 s=>{
   s.cyl('milk',0,.023,0,.286,.046,28,.286,.005)
   s.ring('brass',0,.045,0,.272,.011,32)
   around(s,12,u=>u.box('iron',0,.047,.221,.011,.004,.038,.001))
   s.cyl('black',0,.047,0,.015,.004,8);s.pin('hands',[0,.052,0])
 },
 s=>{disc(s,'cu',0,0,0,.142,.057,'y',20,.008);s.ring('gold',0,.031,0,.105,.008);hoop(s,'iron',0,0,-.158,.037,.01);s.pin('hook',[0,0,-.19])},
 s=>{
   s.box('aged',0,.057,0,.751,.114,.27,.014)
   hoop(s,'board',0,.414,0,.328,.07,'z',24,8)
   hoop(s,'cu',0,.414,.056,.297,.017,'z',24,6)
   for(const e of sides)s.beam('aged',[e*.278,.079,0],[e*.303,.308,0],.08,.087)
   finial(s,0,.795,0,.043)
   s.pin('dial',[0,.414,.047],Z)
 })
// 烛芯、蜡层、焰芯的控制彼此独立。场景设置 lit 才显示火焰。
export function candle(s,x,y,z,r,h,key='lit',index=0){
  s.lathe(x,y,z,[[0,0,'wax'],[r*.952,0],[r,h*.037],[r,h*.91],[r*.98,h,'drip'],[r*.69,h*.994],[r*.38,h*.96,'beeswax'],[0,h*.96]],12)
  s.ring('drip',x,y+h*.07,z,r*.99,r*.07,12,4)
  for(const k of [0,1,2]){
    const a=2.4*k+index*.72,w=r*(.132+rand(k+index)*.13)
    s.egg('drip',x+sin(a)*r*.915,y+h*(.885+.02*k),z+cos(a)*r*.919,w,h*(.135-.02*k),w,7,5)
  }
  s.rod('soot',[x,y+h*.96,z],[x+.007,y+h+.038,z],.006,6)
  s.pin('wick'+index,[x,y+h+.035,z])
  s.switch('fire'+index,u=>{
    u.lathe(x,y+h+.021,z,[[0,0,'flame'],[.022,.017],[.027,.045],[.016,.077],[0,.132]],8,{warp:(r,h,a)=>[sin(a)*r+h*h*.79,h,cos(a)*r]})
  },false,key)
}
function moldRack(s,n){
  arr(s,n,u=>{
    sleeve(u,'cu',0,.218,0,.046,.413,.011,'y',12)
    u.ring('brass',0,.411,0,.047,.007,12)
  },[.123,0,0])
}
ticket('CIV_31','双壁水浴锅与挂蜡横架。模座按中心距 0.123 排列，火光与蜡面独立。',
 s=>{
   stand(s,.537,.332)
   pot(s,'fer',0,.528,0,.416,.41,'iron')
   s.switch('water',u=>u.cyl('bath',0,.851,0,.339,.029,20),true)
   pot(s,'cu',0,.65,0,.289,.423,'bronze')
   for(const k of sides)handle(s,'cu',k*.327,.829,0,.158,.173,.024,k)
   s.work(0,1.073,0)
 },
 s=>{
   for(const e of sides){
     s.box('aged',e*.614,.054,0,.188,.108,.811)
     s.box('board',e*.614,.814,0,.092,1.591,.129)
     for(const f of sides)s.beam('aged',[e*.614,.104,f*.307],[e*.614,.602,0],.053,.063)
     finial(s,e*.614,1.598,0)
   }
   s.move('lift',[0,1.141,0],'py',0,.396,u=>{
     u.box('board',0,0,.079,1.374,.082,.063)
     arr(u,8,v=>v.tube('cu',[[0,0,.029],[0,-.102,.029],[0,-.112,.073],[0,-.079,.097]],.011,6),[.123,0,0],[0,0,.079])
     u.work(0,-.11,.154,[0,-1,0])
     u.pin('wickRack',[0,-.082,.152],[0,-1,0])
   },'lift',1)
 },
 s=>{
   bench(s,1.221,.656,.747)
   s.pose([0,.747,0],O,u=>{
     for(const e of sides){u.box('iron',0,.091,e*.147,1.132,.127,.068);u.pose([0,0,e*.076],O,v=>moldRack(v,8))}
     u.box('board',0,.307,0,1.132,.056,.048)
     for(const e of sides){u.box('aged',e*.526,.18,0,.055,.367,.376);boltRow(u,0,.111,e*.183,6,.202)}
   })
   s.work(0,1.172,.076)
 },
 s=>{
   bench(s,1.539,.957,.787,2)
   frame(s,0,.79,0,1.531,.06,.949,.029,'aged',false)
   s.box('lime',0,.793,0,1.47,.012,.882)
   s.box('zinc',0,.818,-.35,1.479,.039,.097)
   s.work(0,.799,.043)
 })
ticket('CIV_32','芯线沿绕板跨边，夹具可合。蜡勺带内壁，脱模杆按模座内径制作。',
 s=>{
   cut(s,'board',[[-.186,-.09],[.186,-.09],[.186,-.046],[.131,-.046],[.131,.046],[.186,.046],[.186,.09],[-.186,.09],[-.186,.046],[-.131,.046],[-.131,-.046],[-.186,-.046]],.016,.032)
   for(let i=0;i<7;i++)s.box('linen',0,.016,(i-3)*.012,.281,.049,.011,.005)
   s.grip(-.161,.018,0,Z)
 },
 s=>tweezer(s,.48,.052,'brass'),
 s=>{dish(s,'cu',.186,0,0,.104,.086,'bronze');s.rod('iron',[-.113,.087,0],[.102,.067,0],.016);grip(s,[-.27,.103,0],[-.095,.087,0],.026);s.grip(-.183,.095,0)},
 s=>{disc(s,'steel',0,0,0,.017,.519,'x');disc(s,'cu',.26,0,0,.032,.039,'x');grip(s,[-.241,0,-.107],[-.241,0,.107],.024);s.grip(-.24,0,0,Z)})
ticket('CIV_33','上口有冷凝边与浸蜡层。未修蜡串以芯线悬挂，火焰默认撤去。',
 s=>{for(let j=0;j<3;j++)s.pose([0,.036+j*.073,j*.01],[0,j*.354,0],u=>u.box(j===2?'drip':'wax',0,0,0,.287,.072,.139,.014))},
 s=>{
   s.mount('hang')
   s.rod('aged',[-.301,.58,0],[.301,.58,0],.018)
   arr(s,4,(u,i)=>{
     u.rod('linen',[0,.274,0],[0,.597,0],.005)
     u.lathe(0,0,0,[[0,0,'beeswax'],[.038,.032],[.048,.063],[.037,.341],[.027,.422,'wax'],[.013,.45],[0,.468]],10)
     for(const y of [.063,.093,.123])u.ring('wax',0,y,0,.044,.005,10,4)
   },[.123,0,0])
   s.pin('hang',[0,.598,0]);s.pin('rod',[0,.58,0])
 },
 s=>candle(s,0,0,0,.093,.237),
 s=>{for(let i=0;i<8;i++)s.egg(i%2?'drip':'wax',.123*cos(1.8*i),.009,.08*sin(1.8*i),.071,.014+rand(i)*.008,.043,10,5)})

// 椭圆背银镜片只响应现场光、环境和视角。背衬、压圈与镜片分别建模。
export function lookingGlass(s,x,y,z,r,ratio=1.3,edge='fer',reflect=true){
  s.pose([x,y,z],O,u=>{
    disc(u,'aged',0,0,0,r,r*.186,'z',28,.006)
    hoop(u,edge,0,0,r*.068,r*.977,r*.082,'z',28)
    hoop(u,'cu',0,0,r*.114,r*.89,r*.022,'z',28,5)
    if(reflect)u.switch('silver',v=>v.egg('mirror',0,0,r*.093,r*.882,r*.877,.012,32,12),true)
    for(let i=0;i<8;i++)jewel(u,r*.964*cos(i*PI/4),r*.964*sin(i*PI/4),r*.145,r*.046,'brass')
  },[1,ratio,1])
}
export function bottle(s,x,y,z,r,h,m='inkGlass',cork=true,profile=0){
  const v=profile?.73:1
  s.pose([x,y,z],O,u=>{
    u.lathe(0,0,0,[[0,0,m],[.76,0],[.94,.041],[1,.118],[v,.509],[v*.94,.597],[.68,.682],[.35,.74],[.334,.86],
      [.453,.878],[.451,.921],[.239,.921],[.23,.733],[.594,.641],[v*.841,.578],[.855,.175],[.765,.089],[0,.089]],16)
    if(cork)u.cyl('sack',0,.938,0,.267,.124,10,.314)
    u.ring('cu',0,.86,0,.39,.047,16,5)
    if(m==='inkGlass'||m==='roseGlass')u.cyl(m==='inkGlass'?'trench':'wine',0,.291,0,.766,.456,14,v*.82)
  },[r,h,r])
}
export function scissors(s,garden=false){
  for(const k of sides){
    s.move('blade'+k,[0,.007*k,0],'ry',.038*k,(garden?.469:.329)*k,u=>{
      if(garden){
        u.tube('fer',[[-.293,0,-k*.077],[-.239,0,-k*.068],[-.114,0,-k*.052],[0,0,0]],.015)
        grip(u,[-.291,0,-k*.077],[-.129,0,-k*.055],.023,'saddle')
        const path=k>0?[[0,.012],[.047,-.041],[.157,-.068],[.209,-.048],[.145,-.034],[.041,.021]]:[[0,-.019],[.188,-.019],[.123,.047],[.045,.055]]
        cut(u,k>0?'iron':'steel',path,0,.013)
      }else{
        u.rod('steel',[-.129,0,.036*k],[0,0,0],.009,7)
        u.pose([-.158,0,k*.044],O,v=>v.ring('brass',0,0,0,.038,.008,16,5),[1.24,1,.86])
        u.tile('silver',[[-.018,-.013],[.074,-.018],[.221,0],[.004,.009]],0,.011)
      }
    },'open',.49)
  }
  s.cyl('cu',0,0,0,.025,.038,10);s.grip(garden?-.226:-.159,0,0,Z)
}
export function brush(s,r=.051,h=.23){
  s.lathe(0,0,0,[[0,0,'aged'],[r*.98,0],[r,.092*h],[.63*r,h*.287],[r,h*.458,'cu'],[.98*r,h*.578],[0,h*.58]],12)
  for(let i=0;i<14;i++){
    const a=i*2.4,t=sqrt(i/14)
    s.rod(i%3?'linen':'twine',radial(t*r*.7,a,h*.564),radial(t*r*1.211,a,h*(1.026-.106*t)),r*.214,5,r*.349)
  }
  s.grip(0,h*.29,0,Y)
}
export function lidded(s,w,d,h,m='aged',cap='board',angle=1.789){
  const t=min(.033,h*.162)
  frame(s,0,0,0,w,h,d,t,m)
  for(const k of sides){
    hinge(s,k*w*.331,h,-d/2,.014,w*.18,'x')
    s.box('cu',k*w*.338,h*.5,d/2+.004,.024,h*.96,.012,.002)
  }
  s.move('lid',[0,h,-d/2],'rx',0,-angle,u=>{
    u.box(cap,0,t*.5,d/2,w+.014,t,d+.011,.005)
    u.box('cu',0,t*.49,d+.009,w*.114,t*1.18,.016,.002)
    u.pin('pull',[0,t*.49,d+.018],Z)
  })
  s.pin('inside',[0,t,0])
}
export function folded(s,w,d,h,m='linen',thread='cu'){
  for(let i=0;i<3;i++){
    s.box(m,0,(i+.5)*h/3,0,w-.007*i,h*.328,d,.026)
    for(const a of sides)s.box(thread,a*(w*.5-.064),(.513+i)*h/3,0,.013,h*.325,d+.004,.004)
    disc(s,m,0,(i+.5)*h/3,(i%2?1:-1)*(d/2-.009),h*.161,w-.018,'x',10)
  }
}
ticket('CIV_43','旋椅的扶手、头枕和脚踏在同一升降回转架上。洗头镜用背银面，消毒箱为背铰。',
 s=>{
   stand(s,.366,.424)
   s.cyl('steel',0,.436,0,.117,.392,16)
   s.move('lift',[0,.571,0],'py',0,.206,u=>u.move('swivel',O,'ry',0,tau,v=>{
     v.cyl('cu',0,-.093,0,.159,.229,16)
     v.box('fer',0,.022,0,.761,.122,.693,.047)
     v.box('wineHide',0,.138,0,.771,.153,.684,.055)
     v.pose([0,.186,-.323],[-.174,0,0],p=>{
       p.box('aged',0,.38,-.056,.717,.893,.112,.038)
       p.box('wineHide',0,.416,.024,.646,.762,.129,.048)
       for(const e of sides)p.rod('steel',[e*.081,.784,0],[e*.081,.963,0],.021)
       p.box('hide',0,.942,.042,.414,.18,.166,.051)
       for(const j of [0,1,2])boltRow(p,0,.239+j*.197,.092,j%2?3:2,.172,.016,'saddle')
     })
     for(const e of sides){
       v.tube('cu',[[e*.397,0,.244],[e*.427,.34,.223],[e*.411,.37,-.198],[e*.373,.094,-.241]],.035)
       v.box('fell',e*.421,.419,0,.125,.083,.63,.028)
       v.beam('fer',[e*.213,.027,.189],[e*.213,-.307,.641],.051,.049)
     }
     v.box('fer',0,-.321,.658,.612,.057,.263,.014)
     arr(v,6,b=>b.box('zinc',0,-.288,.657,.023,.007,.23,.002),[.081,0,0])
     v.work(0,.2145,0);v.pin('foot',[0,-.292,.653])
   }))
 },
 s=>{
   bench(s,1.271,.836,.72,3)
   s.box('aged',0,1.181,-.379,.173,.96,.072)
   lookingGlass(s,0,1.468,-.322,.422,1.233)
   finial(s,0,1.999,-.337)
   dish(s,'tide',0,.721,.078,.374,.253,'milk')
   s.tube('cu',[[-.42,.721,-.128],[-.42,1.109,-.128],[-.361,1.183,-.128],[-.229,1.181,-.128],[-.173,1.124,-.09]],.032,10,.008)
   s.work(0,.791,.079)
 },
 s=>{
   lidded(s,.854,.477,.369,'zinc','iron')
   arr(s,9,u=>u.box('fer',0,.113,0,.027,.068,.383),[.081,0,0])
   boltRow(s,0,.311,.243,6,.091,.014,'iron')
   s.work(0,.147,0)
 },
 s=>{
   s.mount('wall')
   for(const a of sides){
     disc(s,'cu',a*.525,.104,0,.084,.025,'z')
     disc(s,'iron',a*.525,.104,.102,.027,.201,'z')
   }
   axle(s,0,.104,.197,.031,1.219,'x','brass')
   s.work(0,.134,.197)
 })
ticket('CIV_44','剪刀有两片枢叶。梳齿留空，手镜背部用铜压圈，剃面刷在尾端支承。',
 s=>scissors(s),
 s=>{
   s.box('aged',0,.016,-.053,.432,.031,.051)
   for(let i=0;i<19;i++){
     const x=i<10?-.209+i*.018:-.027+(i-10)*.029
     s.rod('board',[x,.016,-.047],[x,.016,.087],.008,6,.003)
   }
   s.grip(0,.017,-.053)
 },
 s=>{
   s.pose(O,[-PI/2,0,0],u=>lookingGlass(u,0,0,0,.142,1.166,'cu'))
   grip(s,[0,0,.14],[0,0,.388],.021,'aged');s.grip(0,0,.283,Z)
 },s=>brush(s,.067,.246))
ticket('CIV_45','围布有折边，卷纸带空芯。热盒只展示双层结构，不产生虚构热源。',
 s=>bottle(s,0,0,0,.091,.258,'inkGlass'),s=>folded(s,.449,.312,.114,'indigo','linen'),
 s=>{arr(s,4,(u,i)=>{sleeve(u,i%2?'paper':'agedPaper',0,.033,0,.036,.166,.009,'z',12);hoop(u,'twine',0,.033,0,.036,.004,'z',12,4)},[.079,0,0])},
 s=>{lidded(s,.454,.319,.194,'cu','brass');s.box('linen',0,.065,0,.371,.063,.251,.021);for(let j=0;j<6;j++)s.box('bronze',(j-2.5)*.052,.135,.164,.027,.017,.005,.002)})
// 兑换所。浮雕是断弧和单枚叶尖，没有兑换数值。
export function coin(s,x,y,z,r=.046,m='brass'){
  s.cyl(m,x,y,z,r,.012,16)
  s.ring('gold',x,y+.006,z,r*.821,.002,16,4)
  s.egg('cu',x,y+.007,z,r*.203,.0029,r*.534,6,4,true)
}
export function ledger(s,w=.514,d=.358,m='wineHide',open=false){
  if(open){
    for(const e of sides)s.pose([0,.032,0],[0,0,e*.046],u=>{
      u.box(m,e*w*.25,0,0,w*.5,.029,d,.005)
      u.box('agedPaper',e*w*.249,.041,0,w*.477,.057,d-.023,.01)
      u.box('paper',e*w*.253,.073,0,w*.466,.007,d-.033,.003)
    })
    s.rod('twine',[0,.109,-d/2],[0,.103,d*.627],.009)
    return
  }
  s.box('agedPaper',0,.048,0,w-.028,.067,d-.03)
  for(const y of [.009,.089])s.box(m,0,y,0,w,.018,d)
  disc(s,m,-w*.478,.049,0,.049,d,'z',12)
  for(const k of sides){
    s.box('brass',w*.424,.102,d*.398*k,.043,.009,.05,.002)
    hoop(s,'cu',-w*.478,.049,d*.333*k,.049,.006,'z',12,4)
  }
}
export function bundle(s,r,h,m='sack'){
  const profile=[[0,0,m],[.65,0],[.93,.074],[1,.291],[.779,.625],[.31,.771],[.51,.948],[.39,1],[.081,.966],[0,.909]]
  s.lathe(0,0,0,profile,16,{warp:(R,y,a)=>radial(r*R*(1+.126*cos(5*a+y)*y),a,h*y)})
  s.ring('twine',0,h*.777,0,r*.335,.012)
  s.tube('twine',[[0,h*.77,r*.306],[r*.386,h*.72,r*.45],[r*.587,h*.464,r*.693]],.008)
}
function dividers(s,x,y,z,w,d,h,cols,rows,m='aged'){
  frame(s,x,y,z,w,h,d,.019,m)
  for(let i=1;i<cols;i++)s.box(m,x-w/2+w*i/cols,y+h/2,z,.017,h,d-.039,.003)
  for(let i=1;i<rows;i++)s.box(m,x,y+h/2,z-d/2+d*i/rows,w-.039,h,.016,.003)
}
export function scale(s,r=.252){
  s.pose(O,O,u=>{
    stand(u,.089,.153,'cu')
    u.cyl('brass',0,.292,0,.022,.449,12)
    finial(u,0,.501,0,.027)
    u.move('balance',[0,.471,.042],'rz',-.135,.135,v=>{
      v.box('cu',0,0,0,.547,.036,.031)
      v.rod('iron',[0,0,0],[0,.161,0],.009,6,.004)
      for(const e of sides){
        v.move('pan'+e,[e*.252,0,0],'rz',.135,-.135,b=>{
          around(b,3,o=>o.rod('brass',O,[0,-.258,.112],.004,5))
          dish(b,'brass',0,-.298,0,.124,.047,'cu',16)
          b.pin(e<0?'weight':'load',[0,-.284,0])
        },'balance',.5)
      }
    },'balance',.5)
    disc(u,'cu',0,.471,.027,.036,.114,'z')
  },[r/.252,r/.252,r/.252])
}
ticket('CIV_13','账台保留台心，分币抽屉向 +Z 推出，票据从上方插入，收款格两侧都可取。',
 s=>{
   bench(s,1.759,.921,1.017,3,'aged')
   arr(s,8,(u,i)=>u.box('board',0,.548,.327,.178,.667,.041,.007,1,.79+.23*rand(i)),[.179,0,0])
   s.box('aged',0,.241,.354,1.533,.089,.039)
   whorl(s,0,.622,.355,.121)
   for(const e of sides){s.box('cu',e*.566,.548,.353,.017,.631,.021);tide(s,e*.384,.321,.348,.571,37)}
   s.box('lake',0,1.029,0,1.254,.024,.617)
   for(const e of sides)s.box('cu',e*.589,1.04,0,.011,.005,.571,.001)
   s.work(0,1.041,0)
 },
 s=>{
   casework(s,1.173,.862,.682,[.162,.394,.626],'aged')
   for(let j=0;j<3;j++)s.move('tray'+j,[0,.168+j*.232,.032],'pz',0,.443,u=>{
     dividers(u,0,0,0,.974,.569,.121,5,3,'board')
     u.box('aged',0,.083,.292,.972,.156,.052)
     disc(u,'aged',0,.086,.332,.019,.05,'z');jewel(u,0,.086,.357,.035,'brass')
     u.pin('coins'+j,[0,.02,.198])
   })
   s.work(0,.881,0)
 },
 s=>{
   s.box('aged',0,.03,0,.587,.06,.467)
   for(let i=0;i<5;i++)s.pose([0,.041,-.152+i*.089],[-.243,0,0],u=>{
     u.box('board',0,.137-i*.014,0,.541,.274-i*.027,.024)
     u.box('cu',0,.268-i*.027,0,.558,.023,.033)
   })
   s.work(0,.157,.157)
 },
 s=>{
   bench(s,1.559,.751,.94,3)
   caseGrid(s,1.447,.384,.926,.94,4,3,false)
   s.work(.173,1.006,.018)
 })
export function caseGrid(s,w,d,h,base,nx,ny,closed=true){
  for(let i=0;i<=nx;i++)s.box('aged',w*(i/nx-.5),base+h/2,0,.054,h,d,.007)
  for(let i=0;i<=ny;i++)s.box('board',0,base+.034+(h-.054)*i/ny,0,w+.065,.049,d+.019,.004)
  if(closed)s.box('aged',0,base+h/2,-d/2,w,h,.033)
}
ticket('CIV_14','天平两盘抵消横梁倾角保持朝上。砝码、币夹和夹板保持独立抓取。',
 s=>{
   for(let i=0;i<3;i++){
     const x=(i-1)*.121,r=.041+i*.012
     s.cyl('cu',x,r,0,r,2*r,10,r*.79,.004);s.cyl('brass',x,r*2.23,0,r*.346,r*.58,8)
     s.egg('cu',x,r*2.63,0,r*.533,r*.28,r*.533,8,4)
   }
   s.grip(.121,.166,0,Y)
 },s=>scale(s),
 s=>tweezer(s,.32,.063,'cu'),
 s=>{s.box('board',0,.015,0,.269,.03,.392);s.box('brass',0,.041,-.143,.189,.024,.048);s.box('fer',0,.054,-.169,.139,.018,.026);s.grip(0,.049,-.15)})
ticket('CIV_15','账簿、币袋和票根没有固定文字。圆币为无面额浮雕。',
 s=>ledger(s,.579,.368,'wineHide',true),
 s=>bundle(s,.174,.374,'sack'),
 s=>{for(let j=0;j<9;j++)coin(s,sin(j)*.005,.006+.013*j,cos(j)*.003,.074)},
 s=>{for(let i=0;i<8;i++)s.pose([0,.004+i*.006,0],[0,i*.046,0],u=>u.box(i===7?'paper':'agedPaper',0,0,0,.248,.006,.113,.002));s.box('red',-.044,.023,0,.023,.057,.148)})

// FOR-02 v1 的折脊叶法。叶尖和中肋独立，双面用于压花与干草束。
export function leaf(s,a,b,width,m='leaf',axis=Y,fold=.39){
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
  const ref=new T.Vector3(...axis)
  if(abs(dir.dot(ref))>.985)ref.set(1,0,0)
  const across=dir.cross(ref).normalize().multiplyScalar(width).toArray()
  const mid=mix(a,b,.504),rib=add(mid,mul(axis,width*fold))
  for(const sign of sides){
    const p=add(mid,mul(across,sign))
    s.face(m,[a,p,rib],axis,null,sign>0?.78:1)
    s.face(m,[b,p,rib],axis,null,sign>0?.92:1.18)
  }
}
export function sprig(s,h=.514,n=9){
  for(let i=0;i<n;i++){
    const a=i*2.399,t=h*(.8+.198*rand(i+2)),r=.039+.074*rand(i+9)
    const b=radial(.035,a,0),tip=radial(r,a,t)
    s.rod(i%2?'stem':'twine',b,tip,.005,5,.003)
    for(let k=0;k<5;k++){
      const q=mix(b,tip,.41+k*.115)
      leaf(s,q,add(q,radial(h*.14,a+1.86*k,h*.117)),h*.036,k%3?'herb':'celery')
    }
    s.egg(i%3?'beeswax':'straw',...tip,.014,.036,.014,6,4,true)
  }
  s.ring('twine',0,.25*h,0,.057,.01,12)
  s.ring('twine',0,.296*h,0,.059,.009,12)
}
function mortar(s,r=.174,h=.197){
  s.pose(O,O,u=>u.lathe(0,0,0,[[0,0,'granite'],[.62,0],[.694,.117],[.62,.241],[.921,.677],[1,.749],[.98,.922,'stone'],[.933,1],[.784,1,'slate'],[.747,.841],[.586,.493],[.386,.31],[0,.264]],20),[r,h,r])
}
ticket('CIV_16','深色瓶阵可从拱架整层撤出。研磨与蒸馏装置只给操作面，不指代任何药效。',
 s=>{
   casework(s,1.342,1.378,.531,[.172,.571,.971],'aged')
   arch(s,0,1.307,.209,1.273,.623,.051,'board',.475)
   arch(s,0,1.343,-.213,1.273,.589,.043,'aged',.446)
   whorl(s,0,1.579,.223,.111)
   for(const e of sides){
     s.tube('cu',[[e*.471,1.414,.218],[e*.329,1.453,.218],[e*.217,1.559,.218],[0,1.771,.218]],.017)
     finial(s,e*.616,1.475,.17)
   }
   s.switch('stock',u=>{
     for(let j=0;j<3;j++)for(let i=0;i<5;i++){
       if((j===0&&i===2)||(j===1&&i===4))continue
       bottle(u,(i-2)*.221,.172+j*.399,-.016,.076+.01*(i%2),.246+.079*rand(j*5+i),i%4===2?'roseGlass':'inkGlass')
     }
   },true)
   s.work(0,.172,-.015)
 },
 s=>{
   bench(s,1.354,.713,.836,3)
   s.box('rose',-.339,.846,.006,.501,.022,.521)
   s.pose([.281,.836,0],O,u=>scale(u,.253))
   s.work(-.339,.857,.006)
 },
 s=>{
   stand(s,.605,.329,'aged')
   s.cyl('granite',0,.685,0,.381,.169,12,.323,.017)
   s.ring('cu',0,.719,0,.351,.017,12)
   sleeve(s,'hide',0,.787,0,.188,.043,.029)
   s.work(0,.769,0)
 },
 s=>{
   bench(s,1.39,.742,.765,2)
   for(const e of sides)s.rod('cu',[e*.524,.76,-.171],[e*.524,1.533,-.171],.026)
   s.rod('iron',[-.566,1.506,-.171],[.552,1.506,-.171],.022)
   for(const k of sides){
     const x=k*.363,h=k<0?1.119:.953,y=h-.176
     s.cyl('fer',x,(.767+y)/2,0,.081,y-.767,12,.183)
     s.ring('brass',x,y+.042,0,.133,.021)
     s.egg('whiteGlass',x,h,0,.192,.2,.192,16,10)
     s.tube('whiteGlass',[[x,h+.138,0],[x,1.531,0]],.043,12,.011)
   }
   s.tube('pane',curve([[-.363,1.513,0],[-.292,1.672,0],[.026,1.503,0],[.262,1.345,0],[.363,1.315,0]],14),.037,10,.012)
   s.tube('cu',seq(43,i=>[.363+.096*sin(i*.721),1.46-.0071*i,.096*cos(i*.721)]),.012,6)
   for(const x of [-.363,.363])s.rod('brass',[x,1.498,-.171],[x,1.498,0],.02)
   s.work(0,.765,.173)
 })
ticket('CIV_17','杵端有受力圆头，匙与药臼有内壁，滴管分胶球和厚玻管。',
 s=>{mortar(s);s.pin('inside',[0,.052,0])},
 s=>{s.rod('stone',[-.192,0,0],[.153,0,0],.029,12,.044);s.egg('granite',.164,0,0,.081,.058,.058,12);s.grip(-.103,0,0)},
 s=>{s.pose([.161,0,0],O,u=>dish(u,'silver',0,0,0,.058,.033),[1.36,1,1]);s.rod('brass',[-.223,.031,0],[.108,.031,0],.012,7);s.grip(-.107,.031,0)},
 s=>{s.tube('whiteGlass',[[-.11,0,0],[.139,0,0],[.215,0,0]],[.019,.019,.008],10,.005);s.egg('fell',-.148,0,0,.081,.038,.038,12);disc(s,'cu',-.097,0,0,.031,.029,'x');s.grip(-.156,0,0)})
ticket('CIV_18','干料扎绳、深色油瓶、釉罐与塞瓶分别取用。瓶内无文字。',
 s=>sprig(s,.433),s=>bottle(s,0,0,0,.072,.237,'inkGlass',true,1),
 s=>{pot(s,'plum',0,0,0,.124,.164,'salt');s.cyl('sack',0,.169,0,.096,.034,14);s.ring('honey',0,.097,0,.123,.007)},
 s=>bottle(s,0,0,0,.106,.314,'seaGlass'))
export function bucket(s,r=.2,h=.36,both=false){
  barrel(s,0,0,0,r,h,{wet:true,n:12})
  if(both)for(const k of sides){
    handle(s,'fer',r*.961*k,h*.768,0,.084,.123,.017,k)
    jewel(s,r*k,h*.773,.019,.023,'cu','x')
  }else{
    bail(s,'iron',0,h*.807,0,r+.017,r+.051,.013)
    grip(s,[-.071,h*.807+r+.046,0],[.071,h*.807+r+.046,0],.021)
  }
}
ticket('CIV_22','OBJ-08 的收分板改为开口双面桶片。内侧有浸痕，水层可撤。更衣柜在正面开启。',
 s=>{
   s.pose(O,O,u=>{
     barrel(u,0,0,0,.78,.874,{n:22,ratio:.919,wet:true})
     u.switch('water',v=>v.cyl('bath',0,.62,0,.709,.037,22),true)
     u.pin('waterline',[0,.6385,0])
   },[1.383,1,1])
   tide(s,0,.261,0,1.112,58,(x,y)=>{
     const r=.78*(.919+.081*y/.874),u=x/1.383
     const a=Math.round(Math.atan2(u,sqrt(r*r-u*u))*22/tau)*tau/22
     return (r-u*sin(a))/cos(a)
   })
   for(const k of sides)s.box('aged',k*.963,.879,0,.097,.038,.756,.011)
   s.box('board',0,.257,.845,.877,.078,.326)
   for(const k of sides)s.box('aged',k*.328,.117,.851,.079,.235,.284)
   s.work(0,.874,.784)
 },
 s=>{
   frame(s,0,0,0,1.487,.721,.707,.107,'stone')
   frame(s,0,.676,0,1.52,.089,.747,.139,'tide',false)
   s.switch('water',u=>u.box('bath',0,.596,0,1.26,.037,.477,.012),true)
   s.tube('cu',[[-.551,.722,-.307],[-.551,1.097,-.307],[-.551,1.137,-.19],[-.551,1.135,.021],[-.551,1.059,.063]],.049,10,.017)
   s.move('valve',[-.55,.942,-.211],'rz',0,2.51,u=>u.pose(O,RX,v=>wheel(v,.107,'reddish',4)))
   s.work(.051,.614,0)
 },
 s=>{
   for(const k of sides){
     s.box('aged',k*.657,.255,0,.117,.511,.532,.021)
     s.box('board',k*.657,.049,0,.167,.098,.602,.012)
   }
   s.box('aged',0,.221,0,1.53,.096,.081)
   planks(s,0,.542,0,1.779,.112,.584,4,'board',.021)
   s.work(0,.598,0)
 },
 s=>{
   casework(s,1.138,1.932,.62,[.163,.967,1.753])
   s.box('board',0,1.001,0,.066,1.75,.585)
   for(const e of sides)for(const i of [0,1]){
     const y=.551+.787*i
     const key='locker'+(i*2+(e+1)/2)
     s.move(key,[e*.483,y,.337],'ry',0,e*1.685,u=>{
       u.box('aged',-e*.212,0,0,.425,.694,.047)
       u.box('board',-e*.212,0,.031,.333,.554,.026)
       for(const a of [-1,0,1])u.box('black',-e*.211,.161+a*.047,.047,.238,.013,.007,.002)
       jewel(u,-e*.34,-.122,.046,.035,'cu')
     })
     for(const k of sides)hinge(s,e*.486,y+k*.21,.332,.032,.139)
   }
   s.work(-.224,.163,.103)
 })
ticket('CIV_23','桶耳、刷柄和挂环有独立取用位置，皂碟有釉色池底。',
 s=>{bucket(s,.228,.366,true);s.grip(.299,.281,0,Y)},
 s=>{
   grip(s,[-.36,.097,0],[.164,.097,0],.023,'board')
   s.egg('board',.207,.094,0,.131,.041,.084,12)
   for(let i=0;i<19;i++)s.rod('straw',[.207+sin(i*2.4)*sqrt(i/19)*.113,.083,.074*cos(i*2.4)*sqrt(i/19)],[.207+sin(i*2.4)*sqrt(i/19)*.119,0,.079*cos(i*2.4)*sqrt(i/19)],.012,6,.018)
   s.grip(-.244,.097,0)
 },
 s=>{s.pose(O,O,u=>dish(u,'lilac',0,0,0,.141,.061,'milk'),[1.384,1,.776]);arr(s,4,u=>u.box('pool',0,.019,0,.014,.009,.131,.003),[.054,0,0])},
 s=>{s.mount('wall');disc(s,'cu',0,.167,0,.069,.034,'z');disc(s,'fer',0,.168,.054,.024,.112,'z');hoop(s,'brass',0,0,.088,.173,.018,'z');s.pin('rail',[0,-.173,.088],X)})
export function petals(s,r=.148){
  for(let i=0;i<9;i++){
    const p=radial(r*sqrt(i/9),i*2.4,.004)
    leaf(s,p,add(p,radial(.074,i*.628,.019)),.026,i%3?'beetLight':'heart',Y,.53)
  }
}
ticket('CIV_24','花瓣装在 waterline，撤水时同步撤去。脚垫只有表面厚度，不占站位。',
 s=>{
   folded(s,.54,.391,.117,'linen','lake')
   s.pose([0,.21,0],RZ,u=>coil(u,'lake',.017,.018,4,.523,.016))
 },
 s=>{pot(s,'honey',0,0,0,.118,.206,'milk');s.cyl('salt',0,.182,0,.089,.013,16);s.ring('tide',0,.064,0,.107,.006)},
 s=>petals(s),
 s=>{
   s.box('sack',0,.011,0,.865,.022,.467)
   arr(s,16,(u,i)=>u.rod(i%2?'straw':'twine',[-.44,.023,0],[.44,.023,0],.014,6),[0,0,.029])
   for(const k of sides)arr(s,11,u=>u.box('hemp',0,.033,0,.047,.016,.031,.004),[0,0,.044],[k*.384,0,0])
 })
