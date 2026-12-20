import {T,ticket,PI,tau,sin,cos,sqrt,abs,max,min,hypot,seq,sides,O,X,Y,Z,RX,RZ,add,mix,mul,radial,arc,curve,rand,arr,around,disc,hoop,sleeve,jewel,leafTip,cut,panel,dish,pot,bail,handle,planks,frame,band,arch,coronet,bench,stand,wheel,axle,boltRow,flanged,barrel,grip,linked,hinge} from './forms.mjs'
// 铸件。上下砂框、阀坯、修边件使用同一横向筒心与分模面。
// 阀体沿 X 拆出两端法兰、管身和鼓肚。下箱砂面按同一剖面的负半周留型腔。
const valveR=.079
const flangeRadius=.134,flangeX=.241,flangeHalf=.022
function dragSand(s){
  const edge=flangeX+flangeHalf+.004,step=flangeX-flangeHalf-.004,H=.245,d=.249
  const part=[-edge,-step-.002,-step,...seq(17,i=>(i-8)*.021),step,step+.002,edge]
  const pts=x=>{
    const collar=abs(x)>step+.001,belly=sqrt(max(0,1-(x/.16)**2))
    const z=collar?flangeRadius+.004:max(valveR+.004,.147*belly)
    const y=collar?flangeRadius+.002:max(valveR+.004,.135*belly)
    return [[x,H,-d],...seq(13,i=>[x,H-y*sin(PI*i/12),-z*cos(PI*i/12)]),[x,H,d]]
  }
  for(let i=1;i<part.length;i++){
    const A=pts(part[i-1]),B=pts(part[i])
    for(let j=1;j<A.length;j++){
      const outside=j===1||j===A.length-1
      const face=[A[j-1],A[j],B[j],B[j-1]]
      const aim=outside?Y:[0,1,cos((j-1.5)*PI/12)]
      s.face(outside?'pumice':'grit',face,aim,null,outside?1:.74)
    }
  }
  for(const k of sides){
    const A=pts(k*edge).slice(1,-1)
    s.face('grit',A,[-k,0,0],null,.65)
    s.box('pumice',k*(edge+.405)/2,.125,0,.405-edge,.24,.498,0)
    s.box('grit',0,.125,d*k,2*edge,.24,.002,0)
  }
  s.box('grit',0,.007,0,2*edge,.006,.498,0)
  s.pin('belly',[0,H-.135,0])
}
function valve(s,raw=false,m='cu'){
  s.egg(m,0,0,0,.151,.133,.131,16,8)
  sleeve(s,m,0,0,0,valveR,.526,.022,'x',16)
  for(const a of sides){
    sleeve(s,raw?'iron':'brass',a*flangeX,0,0,flangeRadius,flangeHalf*2,.075,'x',16)
    s.pose([a*.241,0,0],RZ,b=>around(b,6,u=>u.cyl(raw?'rust':'black',0,0,.105,.009,.045,6)))
  }
  sleeve(s,m,0,.13,0,.074,.15,.021)
  sleeve(s,raw?'rust':'brass',0,.207,0,.101,.032,.047)
  s.pose(O,O,u=>u.ring(raw?'rust':'bronze',0,0,0,.135,raw?.009:.003,20,4),[1.12,1,1])
  for(const k of sides)s.box(raw?'rust':'bronze',0,0,.079*k,.45,raw?.013:.005,.005,.001)
  s.pin('split',O);s.pin('flange',[.263,0,0],X)
}
function sprue(s){
  s.cyl('bronze',0,.303,0,.041,.184,10,.054)
  s.box('rust',.088,.382,0,.239,.039,.059)
  s.cyl('cu',.19,.415,0,.039,.093,8,.068)
  s.cyl('bronze',.19,.222,0,.021,.31,9)
  s.pin('gate',[0,.211,0],[0,-1,0])
}
function turntable(s,y,r=.315,m='fer'){
  s.cyl('black',0,y+.028,0,r*.89,.056,14)
  s.move('turn',[0,y+.077,0],'ry',0,tau,u=>{
    u.cyl(m,0,0,0,r,.063,20,r,.007)
    u.ring('cu',0,.029,0,r*.91,.006,20,4)
    around(u,6,b=>jewel(b,0,.031,r*.805,.013,'brass','y'))
  })
}
ticket('MIN_10','造型台上托砂框，砂床与冷架各留独立工位。分模基准通过 split 对正。',
 s=>{
   bench(s,1.66,.976,.79)
   frame(s,0,.79,0,1.59,.105,.925,.045,'aged',false)
   s.box('grit',0,.824,0,1.5,.066,.835,.003)
   for(const e of sides)s.box('fer',e*.61,.868,0,.068,.025,.89,.003)
   boltRow(s,0,.838,.466,8,.207)
   s.work(0,.857,0);s.pin('flask',[0,.857,0])
 },
 s=>{
   s.box('ashlar',0,.085,0,1.13,.17,.73,.024)
   for(const e of sides){
     s.box('fer',e*.445,.48,0,.102,.68,.134,.009)
     for(const z of sides)s.beam('iron',[e*.445,.178,z*.299],[e*.445,.58,0],.056,.07)
     disc(s,'cu',e*.445,.807,0,.097,.138,'x',12,.009)
   }
   s.move('pour',[0,.807,0],'rx',0,1.03,u=>{
     for(const e of sides)disc(u,'iron',e*.36,0,0,.047,.32,'x',10)
     u.lathe(0,-.412,0,[[0,0,'coalstone'],[.16,0],[.209,.059],[.267,.33],[.27,.53,'fer'],[.292,.548],[.296,.598,'iron'],[.247,.598,'soot'],[.224,.35],[.161,.081],[0,.081]],16)
     u.ring('cu',0,0,0,.27,.021,16)
     u.pin('lip',[0,.186,.267])
   })
   s.work(0,.807,0,X)
 },
 s=>{
   s.box('coalstone',0,.066,0,1.84,.132,1.09,.023)
   frame(s,0,.119,0,1.82,.22,1.07,.086,'ashlar',false)
   s.box('pumice',0,.211,0,1.65,.159,.9)
   for(const e of sides)arr(s,5,(u,i)=>u.box(i===1?'slate':'granite',0,0,0,.355,.076,.111,.009),[.364,0,0],[0,.343,e*.49])
   arr(s,4,u=>u.box('grit',0,.293,-.35,.276,.011,.018,.002),[.351,0,0])
   s.work(0,.29,0)
 },
 s=>{
   for(const a of sides){
     for(const b of sides)s.beam('fer',[a*.665,0,b*.327],[a*.57,.694,b*.267],.081,.081)
     s.box('black',0,.624,a*.27,1.467,.11,.094)
     s.box('aged',0,.128,a*.307,1.39,.073,.09)
     boltRow(s,0,.632,a*.32,6,.258)
   }
   arr(s,12,(u,i)=>u.box(i%3?'iron':'steel',0,.707,0,.067,.069,.766,.007),[.125,0,0])
   s.work(0,.7415,0)
 })
ticket('MIN_11','与砂床等宽方向装配，分型砂箱可直提上框。握持轴由 grip 指定。',
 s=>{
   function half(u,j){
     frame(u,0,0,0,.9,.245,.59,.044,j?'aged':'board',false)
     band(u,'fer',0,.034,0,.925,.616,.055)
     for(const e of sides){
       u.tube('fer',[[e*.433,.136,-.137],[e*.539,.136,-.124],[e*.539,.136,.124],[e*.433,.136,.137]],.023)
       for(const a of sides){u.box('iron',e*.348,.12,a*.298,.057,.243,.023);if(j)u.box('fer',e*.348,.135,a*.336,.078,.082,.079)}
       boltRow(u,0,.143,e*.301,3,.348,.024)
     }
   }
   half(s,0);s.switch('sand',dragSand,true)
   for(const k of sides)for(const f of sides){
     const x=k*.349,z=f*.334
     s.box('fer',x,.185,z,.081,.083,.083)
     sleeve(s,'cu',x,.212,z,.031,.197,.017,'y',10)
     s.move('liftPost'+k+':'+f,[x,.214,z],'sy',.186,.691,u=>u.cyl('steel',0,.5,0,.013,1,8),'cope')
   }
   s.move('cope',[0,.248,0],'py',0,.505,u=>half(u,1))
   s.pin('split',[0,.246,0]);s.grip(.54,.136,0,Z)
   s.note('上框垂直提起，净开 0.508。下框 sand 是按同一阀体与两端法兰展开的半腔，移除后可单用砂框。')
 },
 s=>{
   s.lathe(0,0,0,[[0,0,'light'],[.022,0],[.046,.283,'cu'],[.07,.311],[.075,.34,'aged'],[.121,.347],[.121,.385],[0,.385]],12)
   s.grip(0,.365,0,Y)
 },
 s=>{
   s.tube('steel',[[-.22,.022,0],[.111,.022,0],[.18,.022,-.013],[.21,.022,-.067],[.19,.022,-.116],[.14,.022,-.151]],[.016,.016,.016,.017,.012,.002])
   grip(s,[-.36,.026,0],[-.131,.026,0]);s.grip(-.23,.026,0)
 },
 s=>{
   grip(s,[0,.072,0],[0,.482,0],.036,'board')
   s.cyl('aged',0,.057,0,.106,.114,10,.074,.006)
   s.cyl('cu',0,.089,0,.087,.029,12)
   s.cyl('board',0,.49,0,.046,.087,8,.063)
   s.grip(0,.283,0,Y)
 })
ticket('MIN_12','同一阀体的毛坯与修边件。铸道单取，两侧端面留孔，分模面在管轴中心。',
 s=>{
   barrel(s,0,0,0,.239,.41,{wet:true});s.cyl('grit',0,.319,0,.199,.063)
   for(let i=0;i<11;i++)s.egg(i%2?'stone':'grit',sin(i*4)*.119,.344,cos(i*4)*.113,.051,.029,.046,6,4,true)
   bail(s,'iron',0,.354,0,.257,.256,.013)
 },
 s=>{valve(s,true,'bronze');sprue(s)},
 s=>valve(s),
 s=>sprue(s))
// 锤印随锻打方向拉长，小片在近景能读到氧化色。
function dents(s,x,y,z,w,n=8,m='wrought'){
  for(let i=0;i<n;i++){
    const a=x+w*((i+.5)/n-.5)
    s.egg(i%4?m:'steel',a,y,z+(rand(i+5)-.5)*.035,w/n*.45,.002,.008,7,4,true)
  }
}
export function hammer(s,length=.64,r=.077,m='iron',ball=false){
  const x=length*.343
  s.rod('oak',[-length*.5,r,0],[length*.476,r,0],r*.43,10,r*.36)
  grip(s,[-length*.519,r,0],[-length*.17,r,0],r*.489,'hide')
  s.box(m,x,r,0,r*1.66,r*1.63,r*1.96,.009)
  disc(s,m,x,r,.99*r,r*.725,1.51*r,'z',12,.004,r)
  if(ball)s.egg(m,x,r,-r*1.25,r,r,r,12)
  else disc(s,'steel',x,r,-r*1.16,r*.95,r*1.29,'z',12,.006,r*.68)
  jewel(s,x,r*1.825,0,r*.26,'brass','y')
  s.grip(-length*.36,r,0)
}
function tongs(s,wide=false){
  for(const e of sides)s.move(e>0?'jawR':'jawL',O,'ry',0,e*.17,u=>{
    const y=e*.015
    u.tube('iron',[[-.493,y,e*.078],[-.29,y,e*.041],[-.1,y,e*.042],[0,y,0],[.098,y,-.044*e],[.196,y,e*-.045],[.29,y,-e*.022]],.014,7)
    grip(u,[-.515,y,e*.085],[-.316,y,e*.045],.019)
    u.box('steel',.274,y,-.024*e,wide?.104:.069,wide?.089:.038,.021,.003)
  },'spread')
  s.cyl('cu',0,0,0,.038,.075,10)
  s.grip(-.397,0,0)
}
export function chips(s,a='rust',b='blued',n=11,r=.19){
  for(let i=0;i<n;i++){
    const u=i*2.399,L=r*sqrt(i/n),q=r*(.22+.15*rand(i))
    const rx=.092*sin(i),rz=.09*cos(i),rot=[rx,u,rz]
    const pts=[[-q,-q*.3],[q*.42,-q*.6],[q,q*.21],[q*.1,q*.44],[-q*.88,q*.22]]
    const rest=-min(...pts.map(([x,z])=>new T.Vector3(x,-.0045,z).applyEuler(new T.Euler(...rot)).y))
    s.pose([L*cos(u),rest,L*sin(u)],rot,v=>{
      v.tile(i%3?a:b,[...pts],0,.009)
    })
  }
}
ticket('MIN_13','踏板和风箱联动。炉膛、金属热色、槽水由独立通道控制，挂点不发光。',
 s=>{
   for(let k=0;k<5;k++){
     const y=k*.139+.071
     arr(s,3,(u,i)=>u.box(k===0?'slate':(i+k)%3?'ashlar':'granite',0,y,0,.377,.139,.85,.012),[.38,0,0],[-.219,0,0])
   }
   s.box('black',-.219,.724,0,1.211,.07,.914)
   frame(s,-.219,.737,0,1.14,.174,.872,.119,'ashlar',false)
   for(let i=0;i<29;i++)s.egg(i%4?'coalstone':'soot',-.219+.352*sin(i*4.23),.829,.21*cos(i*3.1),.081,.069,.076,6,4,true)
   s.switch('lit',u=>{for(let i=0;i<12;i++)u.egg('glow',-.218+.268*sin(i*4),.853,.167*cos(i),.061,.053,.048,7,4,true)})
   for(const e of sides)s.box('fer',-.219+e*.383,1.186,-.34,.053,.906,.065)
   s.pose([-.219,1.64,-.141],O,u=>{
     u.lathe(0,0,0,[[.56,0,'fer'],[.575,.058],[.233,.412,'cu'],[.231,.469,'fer'],[.215,.482],[.201,.783],[.24,.796],[.242,.871],[.174,.871,'black'],[.176,.46],[.489,.068],[.56,0]],8,{flat:true})
     u.ring('cu',0,.061,0,.571,.018,8)
   },[1,1,.74])
   s.tube('iron',[[.202,.785,-.113],[.489,.786,-.118],[.58,.693,-.118],[.58,.431,-.118]],.046)
   s.box('board',.594,.506,-.041,.432,.058,.561)
   s.move('bellows',[.594,.469,-.041],'sy',1,.718,u=>{
     for(let j=0;j<5;j++)u.box(j%2?'fell':'hide',0,-.037-j*.073,0,j%2?.361:.406,.083,j%2?.478:.511,.034)
   },'step')
   for(const k of sides){
     s.box('fer',.594+k*.185,.094,.316,.058,.188,.17)
     s.box('aged',.594+k*.177,.261,-.369,.061,.522,.11)
     s.box('iron',.594+k*.178,.034,-.023,.081,.068,.809)
   }
   axle(s,.594,.167,.316,.026,.493)
   s.move('treadle',[.594,.167,.316],'rx',0,.246,u=>{
     for(const k of sides)u.beam('fer',[k*.119,-.09,-.417],[k*.119,0,.05],.042,.042)
     disc(u,'cu',0,-.09,-.417,.024,.292,'x',10)
     u.box('board',0,0,.227,.289,.05,.437)
     u.box('fer',0,.028,.375,.339,.024,.144)
     u.pin('pedal',[0,.04,.375]);u.pin('cam',[0,-.09,-.417])
   },'step')
   s.work(-.219,.919,0)
 },
 s=>{
   s.lathe(0,0,0,[[0,0,'aged'],[.363,0],[.312,.485],[.32,.564],[0,.564]],12,{flat:true})
   for(const y of [.089,.451])sleeve(s,'fer',0,y,0,.376-.102*y,.056,.036,'y',12)
   panel(s,'iron',[[-.271,.554],[.277,.554],[.24,.607],[.104,.653],[.087,.74],[.174,.794],[.311,.8],[.311,.923],[-.259,.923],[-.298,.801],[-.155,.781],[-.119,.709],[-.15,.635],[-.264,.597]],0,.301,'fer')
   disc(s,'iron',-.388,.846,0,.019,.326,'x',12,.002,.091)
   s.box('steel',.016,.93,0,.607,.054,.333,.009);dents(s,.026,.957,-.085,.41)
   s.work(0,.957,0)
 },
 s=>{
   frame(s,0,0,0,1.31,.644,.717,.109,'granite')
   frame(s,0,.593,0,1.369,.091,.77,.147,'stone',false)
   band(s,'fer',0,.147,0,1.327,.749,.054)
   s.switch('water',u=>u.box('bath',0,.523,0,1.079,.031,.485,.012),true)
   s.work(0,.539,0)
 },
 s=>{
   bench(s,1.178,.756,.779,1)
   s.cyl('cu',0,.802,0,.233,.046,16)
   for(const e of [-.11,.11])s.cyl('steel',e,.89,0,.046,.186,10)
   s.cyl('steel',.317,.809,0,.046,.06,10)
   s.move('lever',[.11,.872,0],'ry',0,1.97,u=>{u.box('fer',.315,0,0,.603,.057,.08);grip(u,[.54,0,0],[.793,0,0],.047)})
   s.work(-.004,.825,.079)
 })
ticket('MIN_14','钳口按同一铆轴对开，底模和芯轴从承重底面取用。',
 s=>hammer(s),s=>tongs(s),
 s=>{s.cyl('fer',0,.027,0,.127,.054,8);s.cyl('steel',0,.216,0,.083,.346,16,.026);s.ring('cu',0,.086,0,.079,.008);s.grip(0,.161,0,Y)},
 s=>{s.box('fer',0,.057,0,.302,.114,.237,.017);s.box('steel',0,.124,0,.267,.031,.204);around(s,6,u=>leafTip(u,'iron',[0,.14,.011],[0,.141,.094],.023,.009));s.pin('die',[0,.149,0])})
ticket('MIN_15','同一方向的条料、半成铰链和弯扣，热层默认关闭。氧化皮单独取放。',
 s=>{
   arr(s,3,u=>{u.box('iron',0,.023,0,.837,.046,.071);dents(u,0,.046,0,.728)},[0,0,.092])
   s.switch('lit',u=>u.box('glow',-.311,.023,0,.211,.047,.072))
 },
 s=>{
   s.box('iron',-.107,.022,0,.324,.036,.22)
   for(const e of sides)sleeve(s,'steel',.059,.051,e*.079,.048,.067,.017,'z')
   dents(s,-.119,.041,0,.22)
   for(const a of sides)jewel(s,-.211,.041,.062*a,.022,'black','y')
 },
 s=>{
   panel(s,'fer',[[-.21,.029],[-.15,0],[.101,0],[.201,.031],[.121,.067],[-.134,.067]],0,.036)
   s.tube('steel',[[-.128,.031,0],[-.12,.023,.073],[0,.023,.076],[.122,.023,.097],[.162,.023,.059],[.139,.023,.036]],.019)
   disc(s,'cu',-.126,.039,.054,.041,.089,'y',8);s.grip(.037,.026,.079)
 },
 s=>chips(s,'iron','rust',16,.191))
// 轧板。两辊可各自转动；卷材、波纹板均沿实际截面建实体。
function roller(s,x,y,z,r,len,channel,sign=1){
  s.move(channel,[x,y,z],'rx',0,sign*tau,u=>{
    disc(u,'steel',0,0,0,r,len,'x',20,.006)
    for(const a of sides){
      disc(u,'cu',a*(len/2-.036),0,0,r+.003,.033,'x',20)
      disc(u,'fer',a*(len/2+.099),0,0,r*.455,.209,'x',10)
      u.box('brass',a*(len/2+.202),r*.164,0,.012,r*.35,r*.135,.002)
    }
  })
}
function rollingFrame(s,dual){
  s.box('slate',0,.056,0,1.61,.112,.862,.019)
  const y=dual?1.334:.88
  for(const e of sides){
    for(const k of sides){
      s.box('fer',e*.626,y/2+.1,k*.226,.151,y,.127,.013)
      s.box('iron',e*.626,.177,k*.226,.22,.132,.19,.019)
      jewel(s,e*.627,.186,k*.326,.033,'brass')
    }
    s.box('iron',e*.626,y+.117,0,.221,.127,.672,.018)
    s.box('fer',e*.625,.48,0,.14,.661,.324)
    if(dual){
      s.cyl('cu',e*.626,1.394,0,.048,.46,10)
      s.cyl('steel',e*.626,1.602,0,.087,.082,6)
      s.pin(e<0?'adjustL':'adjustR',[e*.626,1.643,0])
    }
    for(const h of dual?[.666,1.026]:[.666]){
      s.box('iron',e*.627,h,0,.16,.229,.37,.009)
      disc(s,'cu',e*.701,h,0,.119,.047,'x',14)
    }
  }
  s.box('fer',0,.37,0,1.241,.132,.131)
  roller(s,0,.666,0,.162,1.069,'lower')
  if(dual)roller(s,0,1.026,0,.162,1.069,'upper',-1)
  else s.move('drive',[.787,.666,0],'rx',0,tau,u=>u.pose(O,RZ,v=>wheel(v,.319,'cu',5,true)),'lower')
  s.work(0,.828,0);s.pin('feed',[0,.846,.353],Z)
}
export function coil(s,m,start,gap,turns,height,t,binding=false){
  const N=turns*28
  for(let i=0;i<N;i++){
    const a=tau*i/28,b=tau*(i+1)/28
    const p=(j,u)=>radial(start+gap*j/28+(u?t:0),tau*j/28,0)
    const a0=p(i,0),a1=p(i,1),b0=p(i+1,0),b1=p(i+1,1),up=q=>add(q,[0,height,0])
    const n=radial(1,(a+b)/2)
    s.face(m,[a0,b0,up(b0),up(a0)],mul(n,-1),null,.54)
    s.face(m,[a1,b1,up(b1),up(a1)],n,null,.93)
    s.face(m,[a0,a1,b1,b0].map(up),Y,null,1.37)
    s.face(m,[a0,a1,b1,b0],[0,-1,0],null,.87)
    if(!i)s.face(m,[a0,a1,up(a1),up(a0)],[-1,0,0])
    if(i===N-1)s.face(m,[b0,b1,up(b1),up(b0)],X)
  }
  if(binding)for(const y of [.22,.78])sleeve(s,'reddish',0,y*height,0,start+gap*turns+t+.003,.028,.014)
  s.pin('core',[0,height/2,0])
}
ticket('MIN_16','工作面统一 y=0.828，送板沿 −Z。双辊各自绕 X，间隙 0.036，轧机调节螺杆与手轮分件。',
 s=>rollingFrame(s,true),
 s=>{
   for(const e of sides){
     s.box('aged',e*.568,.693,0,.135,.161,1.682,.012)
     for(const z of sides){
       s.box('fer',e*.568,.334,z*.688,.111,.668,.129)
       s.beam('iron',[e*.568,.229,z*.688],[e*.569,.655,z*.289],.062,.065)
       s.box('board',0,.156,z*.688,1.185,.086,.102)
     }
   }
   for(let j=0;j<8;j++)roller(s,0,.758,(j-3.5)*.203,.07,.964,'roll'+j)
   s.work(0,.828,.1)
 },
 s=>rollingFrame(s,false),
 s=>{
   bench(s,1.36,1.331,.781)
   for(const a of sides){
     s.box('steel',a*.333,.8045,0,.077,.047,1.286)
     s.box('black',a*.623,.86,0,.064,.183,1.296)
     for(const e of sides)jewel(s,a*.623,.952,e*.557,.019,'brass','y')
   }
   s.box('aged',0,.898,-.62,1.226,.241,.067)
   s.work(0,.828,0)
 })
ticket('MIN_17','调节轮以 wheelHub 对螺杆。钳沿铆点展开，量规留真实开口，空芯筒可卸。',
 s=>{wheel(s,.213,'cu',5,true);s.pin('wheelHub',[0,-.038,0],[0,-1,0]);s.grip(0,.123,.192,Y)},
 s=>tongs(s,true),
 s=>{
   cut(s,'steel',[[-.19,-.077],[.176,-.077],[.191,.082],[.112,.082],[.112,-.014],[.079,-.014],[.079,.082],[.011,.082],[.011,-.014],[-.009,-.014],[-.009,.082],[-.191,.082]],.018,.036)
   jewel(s,-.132,.037,0,.028,'cu','y');s.grip(-.115,.018,0)
 },
 s=>{sleeve(s,'fer',0,.22,0,.077,.44,.022);for(const y of [.037,.399])sleeve(s,'brass',0,y,0,.085,.027,.016);s.grip(0,.224,0,Y)})
ticket('MIN_18','卷材为真实螺旋，内径 0.18，料厚 0.012。板材沿轧制方向分层。',
 s=>{arr(s,3,(u,i)=>u.box(i===2?'steel':'iron',i*.017,0,i*.012,.717,.061,.491,.006),[0,.062,0],[0,.093,0])},
 s=>coil(s,'steel',.09,.019,5,.512,.012,true),
 s=>{
   const pts=seq(37,i=>[-.36+i*.02,.018*cos(PI*i/3)])
   panel(s,'zinc',pts.concat(pts.map(([x,y])=>[x,y-.014]).reverse()),0,.529,'steel')
 },
 s=>{for(let j=0;j<6;j++)s.pose([0,.009+j*.003,(j-2.5)*.032],[0,.074*sin(j),0],u=>u.box(j%2?'iron':'steel',0,0,0,.512+.047*j,.013,.03,.002))})
// 铜工。杯口、模座和滚压轮只在凸缘上用抛光材质。
function repousse(s,r,h){
  around(s,12,(u,j)=>{
    u.egg(j%3?'bronze':'reddish',0,h,r-.002,.022,.037,.007,8,5)
    u.egg('rose',-.007,h+.027,r+.002,.011,.006,.004,6,4)
  })
}
ticket('MIN_19','压头沿 X 推进，凸模与薄铜件单取。冲洗槽内衬与液面分开。',
 s=>{
   bench(s,1.633,.751,.749,1)
   for(const e of sides)s.box('steel',0,.788,e*.126,1.481,.081,.063)
   s.box('fer',-.584,1.011,0,.239,.412,.421,.036)
   s.move('spindle',[-.591,1.13,0],'rx',0,tau,u=>{
     axle(u,0,0,0,.07,.568)
     disc(u,'cu',.251,0,0,.219,.105,'x',20,.014)
     u.egg('aged',.321,0,0,.179,.19,.19,16,8)
     u.pose([-.291,0,0],[0,0,PI/2],v=>wheel(v,.245,'aged',5,true))
   })
   s.move('chuck',[.526,.827,0],'px',0,-.374,u=>{
     u.box('fer',0,.177,0,.121,.355,.357)
     axle(u,-.048,.303,0,.059,.356)
     disc(u,'brass',-.215,.303,0,.096,.042,'x')
   })
   s.work(-.052,1.13,0,X)
 },
 s=>{
   stand(s,.638,.319,'aged')
   s.box('fer',0,.669,0,.375,.121,.371,.023)
   s.egg('steel',0,.77,0,.19,.181,.19,16,8);s.work(0,.951,0)
 },
 s=>{
   frame(s,0,0,0,1.16,.708,.752,.104,'ashlar')
   frame(s,0,.094,0,.957,.629,.548,.026,'trench',true)
   frame(s,0,.698,0,1.202,.061,.79,.127,'cu',false)
   band(s,'iron',0,.169,0,1.191,.782,.069)
   s.switch('liquid',u=>u.box('etch',0,.593,0,.898,.032,.49),true)
   s.work(0,.609,0)
 },
 s=>{
   bench(s,1.362,.844,.804,2)
   s.box('steel',0,.833,0,1.074,.058,.779,.01)
   for(const e of sides){s.box('fer',e*.584,1.021,0,.085,.44,.115);disc(s,'cu',e*.584,1.045,0,.098,.132,'x')}
   s.move('press',[0,1.058,0],'py',0,-.069,u=>roller(u,0,0,0,.118,1.014,'polish'))
   s.work(0,.862,.246)
 })
ticket('MIN_20','球锤以铜头收边。圆口靠模与布轮保留中心孔。',
 s=>hammer(s,.519,.066,'cu',true),
 s=>{
   s.rod('steel',[-.214,0,0],[.221,0,0],.021,8,.007);disc(s,'iron',-.206,0,0,.037,.047,'x',10)
   grip(s,[-.174,0,0],[-.043,0,0],.024,'hide');s.grip(-.106,0,0)
 },
 s=>{sleeve(s,'aged',0,.059,0,.197,.118,.066);sleeve(s,'cu',0,.11,0,.196,.028,.071);s.pin('bore',[0,.12,0])},
 s=>{
   for(let i=0;i<5;i++)sleeve(s,i%2?'sack':'linen',0,.011+i*.022,0,.183+sin(i)*.005,.021,.152)
   sleeve(s,'brass',0,.055,0,.061,.139,.029);s.pin('shaft',[0,.055,0])
 })
ticket('MIN_21','坯件到壶身都保留敲击凹点和翻口的实体厚度，锈片不发光。',
 s=>{s.cyl('reddish',0,.012,0,.297,.024,28,.297,.004);s.ring('rose',0,.023,0,.293,.002,28,4)},
 s=>{pot(s,'reddish',0,0,0,.149,.243,'bronze');repousse(s,.148,.117);s.ring('rose',0,.241,0,.121,.006)},
 s=>{
   s.lathe(0,0,0,[[0,0,'cu'],[.154,0],[.191,.043],[.225,.126],[.225,.189],[.198,.268],[.119,.331],[.112,.377,'rose'],[.131,.385],[.128,.4,'bronze'],[.109,.401],[.098,.37],[.108,.321],[.179,.251],[.207,.17],[.209,.123],[.139,.021],[0,.021]],24)
   repousse(s,.225,.157)
   for(const a of sides)hoop(s,'brass',a*.184,.274,0,.036,.01,'z',12)
   s.ring('rose',0,.052,0,.196,.006)
 },
 s=>chips(s,'patina','reddish',12,.233))

// 同模数齿轮。以基圆渐开线离散齿腹，齿顶及齿根留负载间隙。
export const gearing={mod:.032,driver:20,follower:14,pressure:22*PI/180}
export function tooth(z,mod=gearing.mod){
  const R=z*mod/2,alpha=gearing.pressure,base=R*cos(alpha),tip=R+.875*mod,root=R-1.22*mod
  const inv=a=>Math.tan(a)-a
  const pts=seq(6,i=>{
    const r=base+(tip-base)*i/5,angle=.91*PI/(2*z)+inv(alpha)-inv(Math.acos(min(1,base/r)))
    return [sin(angle)*r,cos(angle)*r]
  })
  if(root<base)pts.unshift(pts[0].map(v=>v*root/base))
  else pts[0]=pts[0].map(v=>v*root/base)
  return [...pts,...pts.slice().reverse().map(([x,d])=>[-x,d])]
}
export function gear(s,z=20,mod=.032,m='cu',bevel=false){
  const R=mod*z/2,r=R-1.22*mod,t=2.11*mod,points=tooth(z,mod)
  sleeve(s,m,0,0,0,r+.002,t*.98,r*.231,'y',z*3)
  sleeve(s,'iron',0,0,0,R*.266,t*1.53,R*.138,'y',12)
  sleeve(s,'brass',0,t*.761,0,R*.226,t*.12,R*.099,'y',12)
  around(s,z,b=>{
    if(!bevel)cut(b,m,points,0,t)
    else{
      const lower=points.map(([x,y])=>[x,-t*.5,y]),upper=points.map(([x,y])=>[x*.74,t*.57,y*.74])
      const c=[0,0,R*.849]
      for(let i=0;i<points.length;i++){
        const j=(i+1)%points.length,p=[lower[i],lower[j],upper[j],upper[i]]
        const a=mix(p[0],p[2],.5)
        b.face(m,p,add(a,mul(c,-1)))
      }
      b.face(m,lower,[0,-1,0]);b.face('brass',upper,Y)
    }
  })
  around(s,z%3===0?6:5,b=>{
    b.box(m,0,0,R*.475,R*.145,t*.62,R*.583,.007)
    jewel(b,0,t*.314,R*.58,R*.048,'gold','y')
  })
}
function indexPlate(s,r,n){
  sleeve(s,'cu',0,.027,0,r,.046,r-.029,'y',32)
  s.ring('gold',0,.05,0,r*.716,.005)
  around(s,n,(b,i)=>{
    b.cyl('black',0,.051,r*.837,r*.034,.004,7)
    if(i%3===0)b.box('iron',0,.052,r*.943,.009,.003,r*.087,.001)
  })
}
ticket('MIN_22','两轮模数 0.032，20 齿与 14 齿，节圆半径 0.320、0.224。轴距 0.544，同一 turn 通道反向传动。',
 s=>{
   bench(s,1.113,.875,.791)
   standBase(s)
   s.move('turn',[0,.938,0],'ry',0,tau,u=>{indexPlate(u,.333,24);u.cyl('fer',0,.068,0,.041,.136,8);grip(u,[0,.041,.281],[0,.241,.281])})
   s.box('iron',0,.963,-.378,.057,.35,.081)
   s.rod('brass',[0,1.121,-.375],[0,1.03,-.246],.029,7,.011)
   s.work(0,.989,0)
 },
 s=>{
   bench(s,1.37,.781,.76,1)
   turntable(s,.76,.256,'iron')
   for(const e of sides){
     s.box('fer',e*.527,1.133,-.17,.103,.758,.13)
     s.box('cu',e*.527,1.39,-.17,.126,.096,.142)
   }
   s.box('fer',0,1.512,-.17,1.241,.109,.17)
   s.move('cut',[.133,1.347,-.083],'py',0,-.236,u=>{
     u.box('iron',0,0,0,.188,.157,.392)
     u.cyl('steel',0,.195,-.087,.044,.421,10)
     u.cyl('steel',0,-.124,.113,.054,.213)
     u.move('cutter',[0,-.23,.113],'ry',0,tau,v=>gear(v,14,.014,'steel'))
   })
   s.work(0,.8685,0)
 },
 s=>{
   bench(s,1.106,.721,.78,2)
   s.cyl('fer',0,.827,0,.181,.094,12);sleeve(s,'brass',0,.891,0,.135,.043,.039)
   s.box('fer',0,1.13,-.254,.171,.728,.158,.031)
   s.box('iron',0,1.49,-.094,.194,.132,.529)
   s.move('press',[0,1.441,0],'py',0,-.161,u=>{
     u.cyl('steel',0,0,0,.043,.63);u.cyl('cu',0,-.321,0,.091,.066)
     u.move('wheel',[0,.317,0],'ry',0,tau,v=>wheel(v,.189,'cu',6,true),'press')
   })
   s.work(0,.9125,0)
 },
 s=>{
   s.box('aged',0,.08,0,1.546,.16,.648,.021)
   for(const e of sides){
     s.box('fer',e*.662,.531,-.128,.107,.831,.127)
     s.beam('iron',[e*.662,.177,.249],[e*.662,.598,-.11],.076,.082)
     s.box('cu',e*.662,.924,-.128,.119,.073,.155)
   }
   s.box('fer',0,.594,-.145,1.401,.148,.109)
   s.box('board',0,.951,-.135,1.471,.073,.116)
   for(const [ch,x,z,a] of [['driver',-.24,20,tau],['follower',.304,14,-tau*20/14]]){
     disc(s,'steel',x,.594,-.029,z*.00192,.361,'z',16)
     s.move(ch,[x,.594,.043],'rz',0,a,u=>{
       u.pose(O,RX,b=>gear(b,z,.032,z===20?'cu':'steel'))
       disc(u,'brass',0,0,.08,.045,.032,'z',8)
       u.box('black',0,0,.097,.039,.039,.006,.001)
       u.pin(ch+'Hub',[0,0,.101],Z)
     },'turn')
   }
   s.work(-.24,.594,.144,Z)
 })
function standBase(s){s.cyl('fer',0,.847,0,.241,.112,12,.307);sleeve(s,'cu',0,.91,0,.304,.059,.05)}
ticket('MIN_23','量片按同一圆周节距开齿。试柄方头在轴心沿 −Z 插入。',
 s=>{indexPlate(s,.213,24);s.pin('bore',[0,.029,0])},
 s=>{s.lathe(0,0,0,[[0,0,'steel'],[.071,0],[.072,.029],[.046,.045],[.046,.122,'cu'],[.056,.133],[.044,.161],[0,.161]],12);s.grip(0,.102,0,Y)},
 s=>{
   s.box('iron',0,.019,0,.504,.038,.089)
   arr(s,5,b=>b.tile('cu',[[-.031,0],[.031,0],[.015,.048],[-.015,.048]],.019,.029),[PI*.032,0,0],[0,0,.043])
   jewel(s,-.211,.037,-.008,.018,'brass','y');s.grip(-.14,.021,0)
 },
 s=>{
   s.box('fer',0,.014,0,.031,.031,.058)
   s.box('cu',.097,.014,.043,.244,.042,.034)
   disc(s,'saddle',.2,.014,.132,.033,.159,'z',10,.003)
   s.grip(.2,.014,.148,Z);s.pin('square',[0,.014,-.029],[0,0,-1])
 })
ticket('MIN_24','分出毛盘、直齿轮、锥面齿轮和缺齿碎块。只有试转框使用成对平行轴。',
 s=>{sleeve(s,'bronze',0,.04,0,.259,.08,.218);s.ring('cu',0,.08,0,.22,.005)},
 s=>gear(s,20),s=>gear(s,16,.031,'iron',true),
 s=>{arr(s,3,(u,i)=>u.pose(O,[0,.16*i,0],b=>{b.tile('bronze',[[-.039,-.04],[.028,-.041],[.024,.013],[-.031,.021]],.026,.052);b.tile('reddish',[[-.027,.005],[.026,.005],[.01,.053-i*.008],[-.014,.069-i*.015]],.027,.049)}),[.103,0,0])})
// 制管。外半径 .079 沿用 LIT-02，所有管端留物理内壁和法线。
function pipes(s,path,r=.079,m='cu',ends=true){
  s.tube(m,path,r,16,.017)
  if(ends)for(const [i,j] of [[0,1],[path.length-1,path.length-2]]){
    const dir=new T.Vector3(...path[i]).sub(new T.Vector3(...path[j])).normalize().toArray()
    s.pin(i?'out':'in',path[i],dir)
  }
}
function clamp(s,x){
  s.box('fer',x,.828,0,.115,.152,.362)
  s.pose([x,.96,0],RZ,u=>sleeve(u,'iron',0,0,0,.136,.104,.052))
  s.cyl('cu',x,1.119,0,.029,.147,8)
  s.rod('steel',[x,1.175,-.152],[x,1.175,.152],.018)
}
ticket('MIN_25','内径 0.124，外径 0.158。空心管口、密封面与独立阀轮，管床纵轴沿 X。',
 s=>{
   bench(s,1.397,.773,.797,1);s.cyl('cu',0,.879,0,.197,.162,24)
   s.ring('iron',0,.95,0,.202,.021)
   s.move('bend',[0,.978,0],'ry',0,PI*.71,u=>{
     u.box('iron',.304,0,0,.668,.059,.087)
     u.cyl('steel',.39,-.088,0,.047,.148,10)
     grip(u,[.553,0,0],[.86,0,0],.046,'hide')
   })
   s.work(0,.88,.276,Z)
 },
 s=>{
   bench(s,1.359,.743,.78)
   for(const x of [-.449,.149])clamp(s,x)
   s.box('aged',.504,.816,0,.138,.081,.206)
   s.move('die',[.504,.96,0],'rx',0,tau,u=>{
     sleeve(u,'steel',0,0,0,.177,.119,.092,'x',12)
     for(const k of sides)grip(u,[0,0,k*.146],[0,0,k*.329],.026)
   })
   s.work(-.15,.96,0,X)
 },
 s=>{
   bench(s,1.611,.668,.719,1)
   for(let i=0;i<6;i++){
     const x=(i-2.5)*.229,z=(i%2?1:-1)*.185
     s.move('straight'+i,[x,.832,z],'ry',0,i%2?-tau:tau,u=>{
       u.cyl('steel',0,0,0,.105,.227,14);u.cyl('cu',0,.129,0,.058,.043,8)
       u.box('iron',0,.153,0,.067,.007,.01,.001)
     },'roll')
   }
   s.work(0,.832,0,X)
 },
 s=>{
   bench(s,1.451,.813,.719)
   frame(s,0,.719,0,1.34,.169,.712,.046,'zinc')
   s.switch('water',b=>b.box('bath',0,.806,0,1.242,.025,.612),true)
   for(const k of sides){
     s.box('fer',k*.561,.938,-.042,.111,.321,.185)
     pipes(s,[[k*.691,1.107,0],[k*.422,1.107,0]],valveR,'cu',false)
     flanged(s,k*.437,1.107,0);s.pin(k<0?'left':'right',[k*.422,1.107,0],[-k,0,0])
   }
   s.move('valve',[.681,1.107,0],'rx',0,tau,b=>b.pose(O,RZ,u=>wheel(u,.148,'reddish',5)))
   s.work(0,1.107,0,X)
 })
ticket('MIN_26','链钳绕夹口包合，弯模半周留开口，塞头与检测环独立。',
 s=>{
   grip(s,[-.363,.029,0],[.066,.029,0],.032)
   s.box('iron',.084,.031,0,.112,.067,.166)
   for(let i=0;i<11;i++){
     const a=-2.057+i*.411
     hoop(s,i===5?'cu':'fer',.186+.119*cos(a),.032,.119*sin(a),.028,.009,i%2?'y':'x',10,4)
   }
   s.grip(-.224,.029,0)
 },
 s=>{disc(s,'steel',.064,.079,0,.084,.225,'x',14,.003,.027);grip(s,[-.247,.079,0],[-.021,.079,0],.041);s.grip(-.14,.079,0)},
 s=>{
   const a=seq(15,i=>[.241*cos(i*PI/14),.241*sin(i*PI/14)]),b=a.map(q=>mul(q,.54))
   cut(s,'iron',a.concat(b.reverse()),.057,.114)
   s.tube('cu',a.map(([x,z])=>[x,.108,z]),.012)
   s.pin('centre',[0,.057,0])
 },
 s=>{sleeve(s,'brass',0,.032,0,.123,.064,.042, 'y',24);s.ring('iron',0,.056,0,.122,.007);s.pin('bore',[0,.032,0])})
ticket('MIN_27','直管、连续弯管与短管均有内壁。短管含法兰，端到端 0.844，对接试水台左右口。',
 s=>{pipes(s,[[-.415,0,0],[.415,0,0]]);for(const a of sides)sleeve(s,'bronze',.348*a,0,0,.083,.029,.009,'x')},
 s=>pipes(s,[[-.35,0,-.179],[-.1,0,-.179],...seq(8,i=>[-.1+.248*sin((i+1)*PI/16),0,.069-.248*cos((i+1)*PI/16)]),[.148,0,.28]]),
 s=>{pipes(s,[[-.422,0,0],[.422,0,0]]);for(const e of sides)flanged(s,e*.394,0,0)},
 s=>arr(s,3,(u,i)=>u.pose(O,[0,.321*i,0],v=>sleeve(v,i%2?'reddish':'cu',0,(.046+.011*i)*.5,0,.079,.046+.011*i,.017)),[.189,0,0]))

// LIT-01 v1 六片罩的外轮廓与层厚。零件不复制整灯。
const crown=[[-.127,0],[.127,0],[.127,.274],[.108,.366],[.067,.453],[0,.526],[-.067,.453],[-.108,.366],[-.127,.274]]
function glazing(s){
  around(s,6,u=>{
    panel(u,'quartz',crown,.229,.02,'pane')
    for(const x of sides)u.tube('silverGlass',[[x*.124,.015,.239],[x*.124,.274,.239],[x*.107,.363,.239],[x*.065,.452,.239],[0,.525,.239]],.004,5)
  })
  s.pin('seat',O)
}
function lampFrame(s){
  around(s,6,u=>{
    for(const k of sides){
      u.tube('fer',[[k*.139,.029,.246],[k*.139,.157,.246],[k*.139,.429,.246],[k*.119,.529,.246],[k*.072,.622,.246],[0,.692,.246]],.016,7)
      u.tube('cu',[[k*.124,.421,.261],[k*.074,.493,.261],[0,.469,.261]],.009,6)
      jewel(u,k*.122,.42,.259,.014)
    }
    u.box('iron',0,.127,.254,.31,.043,.026,.004)
    u.box('brass',0,.053,.254,.328,.026,.034,.003)
  })
  sleeve(s,'fer',0,.026,0,.312,.052,.061,'y',12)
  sleeve(s,'iron',0,.675,0,.289,.027,.059,'y',12)
  s.pin('seat',[0,.15,0])
}
ticket('MIN_31','六面铁框沿用 LIT-01 的单片宽 0.254、厚 0.020。只供装配调试，整灯由已验入口提供。',
 s=>{
   bench(s,1.757,.92,.823,3)
   s.box('lake',-.361,.834,0,.849,.022,.711,.008)
   for(const e of sides)s.box('aged',e*.403,1.112,-.391,.071,.579,.076)
   s.box('board',0,1.408,-.39,1.169,.074,.102)
   for(let i=-2;i<=2;i++)s.tube('cu',[[i*.211,1.397,-.347],[i*.211,1.31,-.334],[i*.211,1.28,-.287],[i*.211,1.318,-.261]],.012)
   s.work(-.361,.845,0);s.pin('shade',[.411,.823,0])
 },
 s=>{
   bench(s,1.247,.798,.75)
   for(const e of sides){
     s.box('fer',e*.365,1.003,0,.09,.511,.163)
     disc(s,'cu',e*.365,1.217,0,.092,.132,'x')
   }
   s.move('buff',[0,1.217,0],'rx',0,tau,u=>{
     axle(u,0,0,0,.061,.97)
     arr(u,6,(v,i)=>disc(v,i%2?'linen':'sack',0,0,0,.25,.047,'x',24,.008),[.046,0,0])
     u.pose([.503,0,0],RZ,v=>wheel(v,.199,'cu',5,true))
   })
   s.work(0,1.217,.251,Z)
 },
 s=>{
   bench(s,1.274,.877,.701,0,'ebon')
   for(const e of sides){
     s.box('ebon',e*.559,1.169,0,.088,.939,.842)
     s.box('cu',e*.516,1.169,.387,.027,.921,.037)
   }
   s.box('black',0,1.162,-.39,1.071,.922,.054)
   s.box('aged',0,1.658,0,1.229,.089,.887)
   s.move('cover',[-.531,1.165,.443],'ry',0,-1.74,u=>{
     for(const e of sides){
       u.box('ebon',.531,.284*e,0,1.071,.338,.055)
       u.box('ebon',.531+e*.328,0,0,.417,.231,.055)
       u.box('black',.531,.382*e,.033,1.054,.067,.021)
       boltRow(u,.531,.382*e,.049,6,.17)
     }
     panel(u,'pane',[[.407,-.118],[.655,-.118],[.655,.118],[.407,.118]],.002,.021)
     hoop(u,'cu',.531,0,.036,.137,.023,'z',12);disc(u,'bronze',.954,0,.049,.018,.069,'z');jewel(u,.954,0,.082,.047)
   })
   s.work(0,.701,0)
 },
 s=>{
   stand(s,.671,.364)
   s.cyl('black',0,.71,0,.396,.082,12)
   around(s,6,u=>{u.box('brass',0,.783,.342,.087,.084,.054);jewel(u,0,.8,.372)})
   s.ring('cu',0,.757,0,.254,.009)
   s.cyl('copper',0,.786,0,.063,.071,8)
   s.work(0,.751,0)
 })
ticket('MIN_32','穿针留线眼，内撑沿六条肋杆伸出，夹模对向夹持，孔板有实体孔。',
 s=>{s.rod('steel',[-.231,0,0],[.185,0,0],.002,7,.011);hoop(s,'brass',.209,0,0,.021,.006,'y',14);s.grip(.124,0,0)},
 s=>{
   s.cyl('fer',0,.179,0,.029,.358,10);s.cyl('cu',0,.356,0,.049,.066,8)
   around(s,6,(u,i)=>{
     u.rod('brass',[0,.139,0],[0,.139,.187],.012)
     u.move('spoke'+i,[0,.139,.118],'pz',0,.056,b=>{b.rod('iron',[0,0,0],[0,0,.087],.018);b.box('hide',0,0,.081,.05,.146,.019)},'stretch')
   })
   s.grip(0,.276,0,Y)
 },
 s=>{
   s.box('aged',0,.039,0,.708,.078,.168)
   axle(s,0,.102,0,.018,.693)
   for(const e of sides)s.move(e>0?'R':'L',[e*.274,.123,0],'px',0,-e*.093,u=>{
     u.box('fer',0,0,0,.072,.18,.183);u.box('hide',-e*.041,.051,0,.021,.061,.145)
   },'clamp')
   s.pin('axis',[0,.102,0],X)
 },
 s=>{
   sleeve(s,'brass',0,.021,0,.194,.042,.104,'y',24)
   around(s,13,(u,i)=>{u.box('black',0,.043,.155,.012,.004,i%3?.041:.061,.001);if(i%4===0)jewel(u,0,.044,.11,.009,'silver','y')})
   s.pin('aperture',[0,.042,0])
 })
ticket('MIN_33','坐标 seat 共轴，磨砂坯在框内，未组装整灯。芯绳与备件箱分取。',
 s=>lampFrame(s),s=>glazing(s),
 s=>{
   for(let i=0;i<7;i++)s.ring('linen',0,.019,0,.053+.021*i,.011,21,6)
   for(const e of sides)s.box('hide',e*.107,.021,0,.173,.029,.046,.006)
   s.tube('linen',[[.158,.024,.071],[.226,.018,-.013],[.269,.012,.086]],.011,7)
 },
 s=>{
   frame(s,0,0,0,.641,.389,.482,.035,'board')
   for(const y of [.058,.335])band(s,'fer',0,y,0,.666,.497,.039)
   arr(s,5,u=>u.box('sack',0,.19,0,.023,.29,.404),[.097,0,0])
   for(const e of sides)boltRow(s,0,.331,e*.25,5,.122)
 })
// 热力。暖气组原有六路回流，不另凿开口；装配件止于同径检修口。
export function dial(s,x,y,z,r,clock=false,m='milk'){
  disc(s,'fer',x,y,z,r,r*.32,'z',24,.004)
  disc(s,m,x,y,z+r*.18,r*.894,r*.084,'z',28)
  hoop(s,'cu',x,y,z+r*.202,r*.932,r*.071,'z',28)
  const N=clock?12:15
  seq(N,i=>{
    const a=clock?i*tau/N:-2.16+i*4.32/(N-1)
    s.pose([x,y,z+r*.224],[0,0,a],u=>u.box(i%3?'iron':'bronze',0,r*.747,0,r*(i%3?.035:.071),r*(i%3?.112:.198),r*.016,.0001))
  })
  function hand(key,len,offset,initial){
    s.move(key,[x,y,z+r*offset],'rz',clock?0:2.19,clock?-tau:-2.19,u=>{
      leafTip(u,len>.7?'fer':'reddish',[0,-r*.24,0],[0,r*len,0],r*(len>.7?.056:.082),r*.021)
      u.pin(key+'Axis',O,Z)
    },key,initial)
  }
  disc(s,'brass',x,y,z+r*.32,r*.063,r*.241,'z',10)
  hand(clock?'minute':'needle',.788,.312,clock?.19:.35)
  if(clock)hand('hour',.565,.404,.829)
  jewel(s,x,y,z+r*(clock?.441:.348),r*.092,'brass')
}
function steamLine(s,x,y,z,L=1.46){
  pipes(s,[[x-L*.5,y,z],[x+L*.5,y,z]])
  for(const e of sides)flanged(s,x+e*(L*.5-.031),y,z)
}
ticket('MIN_34','接 LIT-02 v1 的 12 面铜管外半径 0.079 与活接半径 0.101。新件横管中心 y=0.935。原暖气为闭路，接入需现场转接。',
 s=>{
   for(const e of sides){
     s.box('slate',e*.498,.143,0,.318,.286,.981,.028)
     s.box('fer',e*.498,.31,0,.182,.227,.822,.023)
   }
   disc(s,'fer',0,.722,0,.486,1.442,'x',24,.037)
   for(const e of sides){
     s.egg('iron',e*.701,.722,0,.214,.469,.469,24,10)
     for(const r of [.514,.691])hoop(s,'cu',e*r,.722,0,.485,.029,'x',24)
     s.pose([e*.684,.722,0],RZ,u=>around(u,16,v=>jewel(v,0,0,.514,.02,'brass')))
   }
   for(let i=0;i<3;i++)s.box('aged',0,.589+i*.065,.483,.449,.049,.057)
   sleeve(s,'iron',-.409,1.384,0,.113,.433,.028,'y',14)
   sleeve(s,'cu',-.409,1.554,0,.145,.062,.072)
   s.cyl('bronze',.203,1.228,0,.087,.172,9)
   dial(s,.203,1.395,.042,.166)
   steamLine(s,0,.935,-.385,2.127)
   s.work(.203,1.395,.111,Z)
 },
 s=>{
   bench(s,1.292,.642,.682,1)
   for(const k of sides)s.box('fer',k*.399,.717,0,.129,.089,.351)
   s.box('iron',0,.939,0,1.106,.438,.426,.048)
   steamLine(s,0,.935,0,1.647)
   for(let i=0;i<3;i++){
     const x=(i-1)*.346
     s.tube('cu',[[x,1.121,0],[x,1.441,0]],.079,12,.017)
     flanged(s,x,1.389,0,.079,'y')
     disc(s,'brass',x,.937,.238,.056,.161,'z')
     s.move('tap'+i,[x,.937,.325],'rz',0,2.29,u=>u.pose(O,RX,v=>wheel(v,.139,'reddish',4)))
     s.pin('branch'+i,[x,1.441,0])
   }
   s.work(0,.937,.358,Z)
 },
 s=>{
   frame(s,0,0,0,1.482,.609,.804,.066,'zinc')
   for(const e of sides){band(s,'fer',0,.308+.239*e,0,1.508,.828,.057);s.box('iron',e*.539,.751,-.33,.078,.387,.06)}
   steamLine(s,0,.935,-.32,1.62)
   s.tube('cu',[[0,.935,-.32],[0,.935,-.131],[0,.902,-.056],[0,.782,-.027]],.051,12,.014)
   s.switch('water',u=>u.box('bath',0,.488,0,1.349,.021,.665),true)
   s.work(0,.498,0)
 },
 s=>{
   for(const e of sides){
     s.box('ashlar',e*.38,.064,0,.222,.128,.546)
     s.box('fer',e*.38,.47,0,.119,.802,.138)
     hoop(s,'iron',e*.38,.935,0,.137,.031,'x')
     s.beam('iron',[e*.38,.124,-.214],[e*.38,.578,0],.057,.059)
   }
   s.box('aged',0,.327,0,.747,.088,.107)
   steamLine(s,0,.935,0,1.268)
   for(let i=0;i<13;i++)sleeve(s,i%3?'sack':'linen',0+(i-6)*.077,.935,0,.127,.074,.049,'x',12)
   s.work(0,.935,0,X)
 })
ticket('MIN_35','表针独立，检修扳轮适配试汽旋钮。泄水口沿 −Y，未指定压力或效果。',
 s=>{dial(s,0,.207,0,.183);s.cyl('cu',0,.043,0,.041,.086,8);s.pin('stem',O,[0,-1,0])},
 s=>{s.cyl('steel',0,.077,0,.043,.154,8);s.cyl('iron',0,.033,0,.102,.058,6);s.move('turn',[0,.154,0],'ry',0,PI,u=>{wheel(u,.164,'reddish',4);u.pin('cap',[0,.03424,0]);u.grip(.136,.001,0,Y)});s.pin('seat',O,[0,-1,0])},
 s=>{pipes(s,[[-.183,.24,0],[0,.24,0],[.087,.217,0],[.126,.158,0],[.126,0,0]]);flanged(s,-.152,.24,0);sleeve(s,'brass',.126,.027,0,.088,.031,.021)},
 s=>{wheel(s,.233,'cu',6,true);s.grip(0,.109,.211,Y);s.pin('seat',[0,-.0414926,0],[0,-1,0])})
ticket('MIN_36','保温层、接滴盘、阀芯和剥落沉积物分放。与横管同轴时卷带转 90°。',
 s=>coil(s,'linen',.087,.017,5,.123,.013,true),
 s=>{frame(s,0,0,0,.637,.071,.35,.017,'zinc');for(const e of sides)s.box('brass',.326*e,.054,0,.057,.025,.179)},
 s=>{dish(s,'iron',0,0,0,.242,.05);around(s,5,u=>{u.cyl('cu',0,.083,.143,.024,.11,8);u.cyl('steel',0,.044,.143,.049,.035,8);u.ring('brass',0,.119,.143,.029,.006,12)})},
 s=>chips(s,'marl','pumice',14,.193))
