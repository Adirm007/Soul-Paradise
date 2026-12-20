import {T,ticket,PI,tau,sin,cos,sqrt,abs,max,min,hypot,seq,sides,O,X,Y,Z,RX,RZ,add,mix,mul,radial,arc,curve,rand,arr,around,disc,hoop,sleeve,jewel,leafTip,cut,panel,dish,pot,bail,handle,planks,frame,band,arch,coronet,bench,stand,wheel,axle,boltRow,flanged,barrel,grip,linked,hinge} from './forms.mjs'
import {coil} from './metals.mjs'
import {casework,caseGrid,lookingGlass,brush,scissors,leaf,finial,folded,ledger,bundle} from './trades.mjs'
import {dial} from './metals.mjs'
ticket('CIV_28','镜片法向与承托框一起转，反射从现场环境采样。研镜与抛光的接触面各自留空。',
 s=>{
   stand(s,.744,.437,'fer')
   s.move('spin',[0,.804,0],'ry',0,tau,u=>{
     u.cyl('cu',0,0,0,.413,.127,24,.413,.013)
     u.cyl('slate',0,.061,0,.362,.049,24)
     for(const r of [.12,.21,.313])u.ring('stone',0,.085,0,r,.006,24,4)
     around(u,6,b=>jewel(b,0,.062,.383,.015,'gold','y'))
     u.work(0,.0855,0)
   })
 },
 s=>{
   bench(s,1.426,.829,.798,0,'aged')
   s.box('lake',0,.817,0,1.307,.038,.736)
   for(const k of sides){
     s.box('fer',k*.561,1.016,-.263,.091,.374,.115)
     s.rod('brass',[k*.561,1.167,-.264],[k*.561,1.167,.214],.024)
   }
   s.move('slide',[0,1.167,0],'pz',-.167,.141,u=>{
     axle(u,0,0,0,.041,1.139)
     u.cyl('iron',0,-.107,0,.066,.231)
     u.cyl('hide',0,-.257,0,.237,.101,20)
     u.cyl('linen',0,-.31,0,.227,.021,20)
   },'slide',0)
   s.work(.319,.836,.197)
 },
 s=>{
   frame(s,0,0,0,1.309,.679,.774,.124,'ashlar')
   frame(s,0,.653,0,1.358,.094,.807,.153,'trench',false)
   s.switch('bath',u=>u.box('bath',0,.558,0,1.049,.038,.507,.012),true)
   for(const x of [-.37,.37])s.box('cu',x,.742,0,.041,.029,.834)
   s.work(0,.577,0)
 },
 s=>{
   for(const e of sides){
     s.box('aged',e*.478,.059,0,.139,.118,.734)
     s.box('board',e*.478,.709,0,.112,1.297,.127)
     finial(s,e*.478,1.36,0,.059)
     for(const k of sides)s.beam('aged',[e*.478,.089,.291*k],[e*.478,.583,0],.057,.049)
     disc(s,'cu',e*.469,.921,0,.069,.225,'x')
   }
   s.box('aged',0,.265,0,.96,.077,.09)
   s.move('tilt',[0,.921,0],'rx',-.72,.72,u=>{
     lookingGlass(u,0,0,0,.361,1.399,'fer',false)
     for(const e of sides)u.box('cu',0,.49*e,.019,.086,.092,.067)
     u.work(0,0,.042,Z)
   },'tilt',.51)
 })
ticket('CIV_29','研磨碗内有沉釉，抛光盘有皮面和轴孔。滑尺按槽移动。',
 s=>{dish(s,'granite',0,0,0,.198,.151,'slate');s.ring('stone',0,.141,0,.193,.009);s.pin('fines',[0,.042,0])},
 s=>{sleeve(s,'aged',0,.027,0,.211,.054,.189);sleeve(s,'hide',0,.064,0,.216,.033,.193);sleeve(s,'cu',0,.053,0,.048,.107,.029);s.pin('shaft',[0,.051,0])},
 s=>{
   s.box('aged',0,.031,0,.617,.062,.077)
   s.box('brass',0,.066,0,.602,.01,.027)
   arr(s,17,(u,i)=>u.box('black',0,.072,0,.004,.003,i%4?.013:.026,.001),[.033,0,0])
   s.move('slide',[0,0,0],'px',-.235,.235,u=>{
     u.box('cu',0,.071,0,.056,.023,.108);u.rod('fer',O,[0,.128,0],.013)
     hoop(u,'iron',0,.183,0,.056,.009,'x',16)
   },'slide',.73);s.grip(-.234,.028,0)
 },
 s=>brush(s,.074,.312))
ticket('CIV_30','保留磨砂、透明凸面和背银三种表面；套框中空，可以单独更换镜片。',
 s=>{s.cyl('quartz',0,.027,0,.217,.054,24,.213,.008);s.ring('fog',0,.044,0,.211,.007);s.pin('normal',[0,.054,0])},
 s=>{
   s.lathe(0,0,0,[[0,0,'whiteGlass'],[.096,.008],[.163,.026],[.192,.045,'pane'],[.192,.058,'whiteGlass'],[.143,.081],[.081,.097],[0,.103]],28)
   s.pin('normal',[0,.103,0])
 },
 s=>{s.cyl('fer',0,.016,0,.283,.032,28);s.cyl('mirror',0,.039,0,.274,.017,28,.271,.003);s.pin('normal',[0,.0475,0])},
 s=>{for(let i=0;i<3;i++){const R=.217+.061*i;sleeve(s,i===1?'cu':'aged',0,.033,0,R,.066,.041,'y',24);s.ring('brass',0,.067,0,R-.019,.009,24,5)}s.pin('inset',[0,.034,0])})
// 折脊花瓣、细萼与切枝。包装只围底部，开放上口，不连到门窗。
function flower(s,origin,r,kind,seed){
  const petal=['beetLight','heart','carrotLight','beet'][kind%4]
  s.pose(origin,[.21*sin(seed),seed*.891,.34*cos(seed)],u=>{
    for(const k of [0,1]){
      const n=k?5:7
      for(let j=0;j<n;j++){
        const a=tau*(j+.37*k)/n,L=r*(k?.67:1)*(.927+rand(j+9)*.162)
        leaf(u,[0,.003,0],radial(L,a,r*(k?.72:.31)),L*.41,petal,Y,.52)
      }
    }
    u.egg('carrotLight',0,.027,0,r*.331,r*.244,r*.331,8,4,true)
    u.egg('herb',0,-.012,0,r*.224,r*.287,r*.219,7,4,true)
  })
}
function bouquet(s,n,tied=true){
  const tips=[]
  for(let i=0;i<n;i++){
    const a=i*2.399,k=sqrt(i/n),b=radial(.05*k,a+PI,0),p=radial(k*.186,a,.629-k*.109+.031*sin(i))
    const joint=radial(k*.032,a,.221)
    s.tube(i%3?'herb':'stem',[b,joint,p],.006,5)
    leaf(s,mix(joint,p,.352),add(mix(joint,p,.762),radial(.115,a+.68,.061)),.043,i%2?'leaf':'celery')
    tips.push(p)
  }
  s.switch('heads',u=>tips.forEach((p,i)=>flower(u,p,.078,i,i)),true)
  if(tied){
    s.switch('wrap',u=>{
      for(let i=0;i<12;i++){
        const a=tau*i/12,b=a+tau/12
        const h=k=>.438+.051*sin(k*3)
        const pts=[radial(.04,a,.128),radial(.04,b,.128),radial(.212,b,h(b)),radial(.212,a,h(a))]
        u.face(i%4?'paper':'agedPaper',pts,radial(1,a))
        u.face('agedPaper',pts,radial(-1,a),null,.84)
      }
      u.ring('red',0,.212,0,.089,.017)
      for(const k of sides){
        const loop=seq(13,i=>[k*(.013+.064*(1-cos(tau*i/12))),.211+.034*sin(tau*i/12),.093+.02*(1-cos(tau*i/12))])
        u.tube('red',loop,.009,6)
        u.tube('red',[[0,.211,.093],[k*.06,.161,.127],[k*.114,.088,.148]],.012,6)
      }
      u.egg('red',0,.211,.093,.03,.027,.02,9,6)
    },true)
  }
}
export function wicker(s,r=.411,h=.386){
  s.cyl('aged',0,.027,0,r*.753,.054,16)
  around(s,16,u=>u.rod('twine',[0,.024,.738*r],[0,h,r],r*.039,6))
  for(let i=0;i<9;i++){
    const t=(i+.5)/9
    s.tube(i%3?'straw':'hemp',seq(33,j=>radial(r*(.758+t*.241+cos(j*PI/2+PI*i)*.031),j*tau/32,h*t)),h*.041,5)
  }
  s.ring('twine',0,h,0,r,r*.053,20)
}
ticket('CIV_34','切花桶可拆，空花车有双轮、后撑和双推柄。挂杆与桌面分区。',
 s=>{
   bench(s,1.703,.581,.517)
   for(let i=-1;i<=1;i++){
     const x=i*.535
     s.switch('buckets',u=>u.pose([x,.517,0],O,v=>barrel(v,0,0,0,.23,.52,{metal:'cu',n:10,wet:true})),true)
     s.pin('stems'+(i+1),[x,.558,0])
   }
   s.work(0,.517,0)
 },
 s=>{
   bench(s,1.745,.976,.812,3)
   s.box('sack',-.229,.823,.023,1.039,.021,.752)
   for(const e of sides)s.box('fer',.493+e*.177,.976,-.239,.042,.341,.073)
   axle(s,.493,1.083,-.239,.033,.483)
   for(let i=0;i<4;i++)disc(s,['roseGlass','lake','linen','red'][i],.384+i*.074,1.084,-.239,.127,.064,'x',16,.004)
   s.work(-.229,.8335,.023)
 },
 s=>{
   axle(s,0,.382,.11,.052,1.239)
   for(const e of sides){
     s.box('aged',e*.358,.486,-.183,.086,.091,1.313)
     s.beam('board',[e*.358,.468,-.711],[e*.358,.909,-1.182],.082,.066)
     s.box('aged',e*.358,.246,-.529,.081,.492,.079)
     s.move('wheel'+e,[e*.572,.382,.11],'rx',0,tau,u=>u.pose(O,[0,0,-e*PI/2],v=>wheel(v,.382,'aged',8)),'roll')
   }
   planks(s,0,.564,-.067,.963,.072,1.167,6)
   s.pose([0,.6,-.067],O,u=>wicker(u,.442,.421),[1,1,1.204])
   s.work(0,.654,-.067)
 },
 s=>{
   s.mount('wall')
   for(const e of sides){
     s.box('aged',e*.635,0,0,.14,.474,.07)
     s.beam('fer',[e*.635,-.158,.027],[e*.635,.133,.341],.053,.056)
     s.box('fer',e*.635,.129,.187,.059,.061,.379)
   }
   axle(s,0,.154,.337,.041,1.498,'x','board')
   arr(s,5,u=>u.tube('cu',[[0,.16,.328],[0,.04,.321],[0,.013,.356],[0,.062,.409]],.012),[.261,0,0])
   s.work(0,.015,.361,[0,-1,0])
 })
ticket('CIV_35','修枝剪从销轴合口，花壶两端为细嘴与提柄，插枝座保留实孔。',
 s=>scissors(s,true),
 s=>{
   pot(s,'patina',0,0,0,.201,.322,'bronze')
   handle(s,'cu',-.174,.183,0,.147,.192,.017,-1)
   s.tube('cu',[[.141,.091,0],[.244,.129,0],[.413,.321,0],[.533,.38,0]],[.052,.043,.019,.016],10,.008)
   s.ring('brass',0,.316,0,.167,.008)
   s.grip(-.318,.19,0,Y)
 },
 s=>{
   s.cyl('red',0,.078,0,.106,.126,18)
   for(const y of [.014,.141])sleeve(s,'board',0,y,0,.134,.024,.109)
   s.box('red',.132,.074,.099,.267,.108,.009);s.pin('shaft',[0,.074,0])
 },
 s=>{
   s.cyl('slate',0,.036,0,.211,.072,16,.211,.009)
   around(s,10,u=>sleeve(u,'cu',0,.093,.14,.037,.057,.01,'y',10))
   around(s,4,u=>sleeve(u,'iron',0,.11,.051,.032,.076,.009,'y',10))
   s.pin('stems',[0,.072,0])
 })
ticket('CIV_36','沿用 FOR-02 折脊叶，花头 heads、包装 wrap、落瓣 petals 分层。花束与干花环可单挂。',
 s=>{
   const tips=[]
   for(let i=0;i<5;i++){
     const p=[(i-2)*.072,.042+.027*(i%2),-.211-.094*cos(2.194*i)]
     const heel=[(i-2)*.036,.006,.294+.051*cos(i)]
     s.tube(i%2?'stem':'herb',[heel,mix(heel,p,.45),p],.006,5)
     const v=mix(heel,p,.65)
     leaf(s,v,add(v,[.127*(i%2?1:-1),.029,-.077]),.041,i%2?'leaf':'celery')
     tips.push(p)
   }
   s.switch('heads',u=>tips.forEach((p,i)=>flower(u,p,.077,i,i+7)),true)
 },
 s=>{bouquet(s,11);s.pin('tie',[0,.212,.094],Z)},
 s=>{
   s.ring('twine',0,.035,0,.269,.036,24)
   around(s,15,(u,i)=>{
     leaf(u,[0,.054,.263],[.161,.096,.349],.047,i%2?'celery':'herb')
     u.switch('head'+i,v=>flower(v,[0,.086,.263],.055,i%3?2:1,i),true,'heads')
   })
   s.pin('hook',[0,.043,-.279])
 },
 s=>{
   s.switch('wrap',u=>{
     u.box('paper',0,.006,0,.436,.012,.351)
     for(const e of sides)u.pose([e*.19,.057,0],[0,0,e*1.31],v=>v.box('agedPaper',0,0,0,.119,.012,.352))
   },true)
   s.switch('petals',u=>{for(let i=0;i<28;i++){
     const p=radial(.118*sqrt(i/28),i*2.317,.012+(i%2)*.0018)
     leaf(u,p,add(p,radial(.071,i*.8,.024)),.029,i%3?'beetLight':'heart')
   }},true)
 })

// 测绘。可换层保持空白，砂面与试样不含路线。
function ruler(s,l,w=.072){
  s.box('oak',0,.016,0,l,.032,w)
  s.box('brass',0,.033,-w*.391,l-.009,.005,w*.196,.001)
  const n=Math.floor((l-.029)/.019)
  arr(s,n,(u,i)=>u.box('black',0,.035,-w*.186,.005,.003,(i%5?.22:.55)*w,.001),[.019,0,0])
}
function mapsheet(s,w,d){
  s.switch('sheet',u=>{
    u.box('paper',0,.003,0,w,.006,d,.002)
    for(const e of sides){
      u.box('agedPaper',0,.0065,e*(d/2-.023),w-.041,.001,.005,.0002)
      u.box('agedPaper',e*(w/2-.023),.0065,0,.005,.001,d-.041,.0002)
    }
  },true)
}
ticket('CIV_37','斜案绕前横梁起落。图幅 sheet 与沙面 relief 可替换，挂点跟随案面。',
 s=>{
   bench(s,1.655,.941,.771,0,'aged')
   s.move('draft',[0,.807,.416],'rx',.024,.496,u=>{
     planks(u,0,0,-.43,1.548,.074,.862,4)
     u.box('cu',0,.058,-.036,1.496,.058,.032)
     u.pose([0,.037,-.439],O,v=>mapsheet(v,1.248,.68))
     for(const e of sides)disc(u,'brass',e*.536,.054,-.732,.038,.024,'y',10)
     u.work(0,.044,-.436)
     for(const e of sides){
       u.pin('stud'+e,[e*.613,-.037,-.74],[0,-1,0])
       disc(u,'cu',e*.613,-.037,-.74,.014,.084,'x',10)
     }
   },'draft',.64)
   for(const e of sides){
     hinge(s,e*.576,.807,.416,.045,.183,'x')
     // 台内滑杆只露出两销之间的部分，杆端始终随板底转动。
     disc(s,'fer',e*.613,.769,-.324,.014,.093,'x',10)
     s.pin('pivot'+e,[e*.613,.771,-.324],X)
     s.layer('prop'+e,[e*.613,.771,-.324],u=>{
       u.box('iron',0,.5,0,.046,1,.024,.003)
       u.pin('tip'+e,Y)
     },O,{stay:'stud'+e,piston:true})
   }
 },
 s=>{
   for(const e of sides){
     s.box('aged',e*.572,.054,0,.169,.108,.778)
     s.beam('board',[e*.572,.104,.262],[e*.572,1.834,-.157],.082,.096)
     s.beam('aged',[e*.572,.104,-.326],[e*.572,1.431,-.062],.073,.083)
   }
   s.pose([0,1.181,0],[-.225,0,0],u=>{
     u.box('board',0,0,0,1.218,1.147,.064)
     u.pose([0,0,.036],RX,v=>mapsheet(v,1.043,.997))
     u.box('cu',0,-.536,.073,1.214,.043,.116)
     u.move('bar',[0,.284,.065],'py',-.67,.128,b=>b.box('aged',0,0,0,1.306,.054,.036),'bar',.67)
     u.work(0,0,.044,Z)
   })
 },
 s=>{
   casework(s,1.233,1.463,.771,[.163,1.433])
   s.pose([0,.18,0],O,u=>caseGrid(u,1.071,.721,1.195,0,4,4,false))
   s.work(-.134,.246,.216)
 },
 s=>{
   bench(s,1.637,1.064,.772)
   frame(s,0,.772,0,1.541,.199,.991,.042,'aged',false)
   s.switch('relief',u=>{
     u.box('pumice',0,.827,0,1.449,.107,.896)
     for(let i=0;i<7;i++)u.egg(i%2?'grit':'pumice',-.458+i*.136,.884,.174*sin(i*1.2),.192,.076+rand(i)*.114,.183,9,5,true)
   },true)
   boltRow(s,0,.871,.501,9,.167)
   s.work(0,.881,.337)
 })
ticket('CIV_38','圆规两脚反向张开，瞄准架独立回转。标尺仅有刻线。',
 s=>{
   for(const e of sides)s.move('leg'+e,O,'ry',e*.065,e*.491,u=>{
     u.rod('cu',O,[.291,0,0],.023,7,.015);u.rod('steel',[.285,0,0],[.356,0,0],.016,7,.002)
   },'spread',.69)
   s.cyl('brass',0,0,0,.044,.059,10);s.rod('aged',[-.121,0,0],O,.016);s.grip(-.068,0,0)
 },
 s=>{ruler(s,.796);s.grip(0,.016,0)},
 s=>{
   for(const e of sides)s.box('aged',e*.136,.039,0,.135,.078,.09)
   for(const k of sides)s.box('cu',0,.041,k*.041,.437,.07,.015)
   disc(s,'pane',0,.053,0,.038,.174,'x',12)
   s.egg('salt',0,.062,0,.022,.021,.021,10)
   s.pin('bubble',[0,.062,0])
 },
 s=>{
   around(s,3,u=>u.beam('board',[0,0,.38],[0,.957,.063],.061,.059))
   s.cyl('iron',0,.947,0,.144,.094,12)
   s.move('azimuth',[0,1.051,0],'ry',0,tau,u=>{
     u.cyl('cu',0,0,0,.173,.117,16)
     for(const e of sides)u.box('iron',0,.139,.096*e,.082,.218,.027)
     disc(u,'cu',0,.214,0,.028,.248,'z')
     u.move('sight',[0,.214,0],'rz',-.327,.327,v=>{
       sleeve(v,'cu',0,0,0,.074,.517,.022,'x')
       disc(v,'pane',.252,0,0,.059,.016,'x');sleeve(v,'fer',.231,0,0,.085,.067,.019,'x')
       v.pin('lens',[.264,0,0],X)
     },'sight',.6)
   })
 })
ticket('CIV_39','空白纸和卷芯不锁定地图。标尺桩、岩土样块作为取放物。',
 s=>{s.box('agedPaper',0,.009,0,.651,.017,.416);s.pose([.027,.018,.012],[0,.05,0],u=>mapsheet(u,.62,.408))},
 s=>{s.pose(O,RX,u=>coil(u,'paper',.032,.011,4,.662,.007));hoop(s,'red',0,0,.334,.079,.011,'z',16)},
 s=>{s.rod('aged',[0,0,0],[0,.245,0],.004,6,.043);s.box('board',0,.718,0,.086,.962,.076);arr(s,9,(u,i)=>u.box(i%2?'paper':'red',0,0,0,.089,.056,.079,.002),[0,.087,0],[0,.748,0]);s.grip(0,.387,0,Y)},
 s=>{for(let i=0;i<4;i++)s.tile(['slate','ashlar','clay','pumice'][i],[[-.181,-.13],[.12,-.151],[.19,.051],[.099,.135],[-.161,.134]].map(p=>mul(p,1-i*.079)),.026+i*.052,.052)})
// 旅店背面贯通，行李可从柜后取。吊牌为实体空白片。
export function tag(s,w=.109,h=.173,m='board'){
  panel(s,m,[[-w/2,0],[w/2,0],[w/2,h*.78],[w*.27,h],[-w*.27,h],[-w/2,h*.78]],0,.022)
  disc(s,'black',0,h*.828,0,.014,.023,'z',10)
  hoop(s,'cu',0,h*.828,.012,.015,.004,'z',10,4)
}
function key(s,length=.224){
  hoop(s,'brass',0,0,0,.051,.011,'y',14,6)
  s.rod('cu',[.042,0,0],[length,0,0],.012,8)
  for(const a of [length-.011,length-.042])s.box('cu',a,0,.021,.021,.024,.048,.003)
  disc(s,'gold',.091,0,0,.019,.023,'x',10)
}
ticket('CIV_40','柜后留出取放带。钥匙、标签、行李与台铃都独立，不预写房号。',
 s=>{
   s.mount('wall')
   casework(s,1.013,1.123,.22,[.142])
   for(let j=0;j<3;j++)arr(s,4,u=>{
     u.tube('cu',[[0,0,0],[0,-.042,.12],[0,.001,.136]],.013)
     u.box('agedPaper',0,.067,.003,.124,.061,.014)
   },[.211,0,0],[0,.289+j*.289,-.085])
   s.work(-.106,.544,.039,Z)
 },
 s=>{
   bench(s,1.879,.861,1.041,3)
   for(const e of sides){
     s.box('aged',.421*e,.566,.331,.796,.681,.053)
     s.box('board',.421*e,.566,.366,.724,.593,.029)
     coronet(s,.421*e,.582,.385,.113)
   }
   s.box('aged',0,.209,.364,1.781,.112,.082)
   s.box('lake',-.146,1.055,0,1.292,.029,.696)
   s.work(-.144,1.0695,0);s.pin('rear',[0,0,-.987],Z)
 },
 s=>{
   caseGrid(s,1.963,.81,1.932,0,3,3,false)
   for(const k of sides)for(let i=0;i<3;i++)for(let j=0;j<3;j++){
     const x=(i-1)*.651,y=.031+j*.626
     s.box('cu',x,y,k*.419,.139,.041,.014)
     s.box('paper',x,y,k*.428,.114,.031,.007,.001)
   }
   s.work(0,.683,0);s.pin('rear',[0,0,-.988],Z)
 },
 s=>{
   s.box('aged',0,.06,0,.549,.12,.432,.024)
   s.cyl('board',0,.133,0,.2,.036,16)
   s.ring('brass',0,.149,0,.187,.007)
   coronet(s,0,.064,.222,.041)
   s.work(0,.151,0)
 })
ticket('CIV_41','按铃可压，钥匙束有独立握环，叫醒钟与修钟架使用同一针轴约定。',
 s=>{
   s.cyl('fer',0,.024,0,.174,.048,18,.169,.009)
   s.lathe(0,0,0,[[.138,.064,'cu'],[.164,.064],[.163,.085],[.138,.096],[.119,.169],[.069,.213],[.027,.218],[.027,.198,'bronze'],[.09,.15],[.129,.073],[.138,.064]],20)
   s.cyl('iron',0,.113,0,.026,.177)
   s.move('press',[0,.249,0],'py',0,-.027,u=>{u.cyl('steel',0,0,0,.018,.127);u.egg('brass',0,.052,0,.043,.017,.043);u.pin('button',[0,.069,0])})
 },
 s=>{
   hoop(s,'iron',0,.019,0,.099,.012)
   for(const a of [-.824,0,.774])s.pose([.092*cos(a),.011,.092*sin(a)],[0,-a,0],u=>key(u,.18+.051*cos(a)))
   s.grip(-.092,.022,0,Z)
 },
 s=>{tag(s,.159,.211,'aged');hoop(s,'twine',0,.247,0,.076,.009,'x');s.grip(0,.311,0,Z)},
 s=>{
   dial(s,0,.239,0,.208,true,'milk')
   for(const k of sides){
     s.rod('cu',[k*.088,.104,0],[k*.151,0,0],.018)
     s.pose([k*.135,.447,0],[0,0,k*-.563],u=>{
       u.cyl('fer',0,-.051,0,.012,.117);u.egg('cu',0,0,0,.092,.047,.074,12)
     })
   }
   s.pin('set',[0,.239,-.036],[0,0,-1])
 })
ticket('CIV_42','登记册封闭，房签无字。床品折叠与布包束口分别表现。',
 s=>ledger(s,.41,.311,'fell'),
 s=>{s.pose(O,[-PI/2,0,0],u=>tag(u,.149,.222,'paper'));hoop(s,'twine',0,.012,-.239,.054,.008,'y',14)},
 s=>{bundle(s,.238,.451,'lake');s.pose([0,.286,.184],[-.382,0,0],u=>tag(u,.076,.096,'paper'));s.rod('twine',[0,.36,.061],[0,.352,.158],.009)},
 s=>{folded(s,.569,.542,.18);s.pose([0,.181,0],O,u=>folded(u,.529,.513,.141,'lake','twine'))})

// 乐器。琴腰按对称样条成形，弦列用两组暗弦与一组亮弦。
const side=[[-.338,0],[-.311,.132],[-.247,.186],[-.158,.196],[-.076,.157],[.009,.109],[.07,.121],[.142,.147],[.211,.14],[.249,.099],[.269,0]]
function waist(){
  const v=new T.SplineCurve(side.map(p=>new T.Vector2(...p))).getPoints(22).map(q=>q.toArray())
  return v.concat(v.slice(1,-1).reverse().map(([x,z])=>[x,-z]))
}
function soundboard(s){
  const outline=waist()
  cut(s,'oak',outline,0,.027,'aged')
  for(const k of [-1,1])s.pose([-.066,.015,.059*k],[0,k*.027,0],u=>{
    u.tube('ebon',[[-.058,0,k*.021],[-.026,0,k*.022],[.052,0,-.031*k],[.094,0,-.032*k]],.006,6)
    for(const x of [-.058,.094])u.cyl('black',x,0,k*(x<0?.022:-.032),.009,.008,8)
  })
  const line=outline.map(([x,z])=>[x*.943,.014,z*.936])
  s.tube('aged',line.concat([line[0]]),.0033,5)
  s.pin('bridge',[-.074,.0135,0])
}
function neck(s){
  s.rod('aged',[.176,0,0],[.638,0,0],.046,9,.029)
  s.box('ebon',.391,.037,0,.523,.027,.098)
  for(let i=0;i<9;i++)s.box('tin',.228+.048*i,.052,0,.006,.006,.102,.001)
  s.box('board',.717,.009,0,.172,.067,.112,.011)
  for(const k of sides)for(let i=0;i<3;i++){
    disc(s,'cu',.663+.057*i,.004,k*.064,.009,.073,'z',8)
    s.egg('ebon',.663+.057*i,.006,k*.099,.024,.015,.018,8,4)
  }
  s.pin('join',[.195,0,0],[-1,0,0])
}
function spool(s,r=.078,h=.16,m='twine'){
  s.cyl(m,0,h*.5,0,r,h,18)
  for(const y of [0,h])s.cyl('board',0,y,0,r*1.233,.023,12)
  for(let i=0;i<8;i++)s.ring(i%3?m:'brass',0,h*(i+.5)/8,0,r,.004,16,4)
}
ticket('CIV_46','修琴台和弯木模留出琴腰轮廓。定弦座与落地琴架不产生声音或角色。',
 s=>{
   bench(s,1.867,.858,.815,3)
   s.box('lake',0,.829,0,1.636,.028,.689)
   for(const e of sides){
     s.box('aged',e*.716,.877,0,.134,.083,.467)
     s.box('hide',e*.716,.923,0,.114,.024,.391)
     s.move('jaw'+e,[e*.721,.985,-.128],'pz',0,.195,u=>{
       u.box('cu',0,0,0,.08,.108,.069);u.box('hide',0,0,.043,.088,.086,.026)
     },'adjust')
   }
   s.work(0,.843,0)
 },
 s=>{
   s.box('aged',0,.041,0,.896,.082,.32,.017)
   for(const e of sides){
     s.box('board',.328*e,.167,0,.096,.249,.286)
     for(const a of sides)s.box('hide',.328*e,.299,.097*a,.111,.072,.086)
   }
   s.move('key',[.331,.268,.185],'rz',0,tau,u=>{disc(u,'cu',0,0,0,.032,.123,'z');u.box('aged',0,0,.067,.156,.033,.039)})
   s.work(.327,.292,0)
 },
 s=>{
   s.box('aged',0,.04,0,.941,.08,.706,.012)
   cut(s,'board',waist(),.159,.157)
   for(const a of sides)s.tube('cu',side.slice(1,-1).map(([x,z])=>[x,.159,a*(z+.042)]),.019)
   around(s,10,u=>{u.cyl('fer',0,.164,.294,.019,.171,10);u.cyl('brass',0,.252,.294,.029,.03,6)})
   s.work(0,.2375,0)
 },
 s=>{
   for(const e of sides){
     s.box('aged',.231*e,.044,0,.108,.088,.673)
     s.beam('board',[e*.231,.071,-.137],[0,1.084,-.265],.058,.059)
     s.tube('cu',[[e*.146,.149,-.103],[e*.146,.143,.272],[e*.146,.229,.283]],.025)
     s.rod('hide',[e*.146,.144,-.081],[e*.146,.144,.244],.035)
   }
   s.box('board',0,.132,-.093,.531,.126,.087)
   s.rod('aged',[0,.949,-.244],[0,1.311,-.294],.037)
   s.tube('hide',[[-.103,1.158,-.051],[-.079,1.158,-.254],[0,1.158,-.275],[.079,1.158,-.254],[.103,1.158,-.051]],.024)
   s.work(0,.179,.032)
 })
ticket('CIV_47','校音叉留开口，琴弓弓杆和弓毛分离，拨片匣收盖可推开。',
 s=>{s.tube('silver',[[.21,0,.049],[0,0,.049],[-.051,0,.039],[-.071,0,0],[-.051,0,-.039],[0,0,-.049],[.21,0,-.049]],.012);grip(s,[-.22,0,0],[-.066,0,0],.018);s.grip(-.15,0,0)},
 s=>{sleeve(s,'cu',0,.053,0,.048,.106,.021,'y',8);s.box('iron',.081,.109,0,.216,.026,.047);s.cyl('board',.163,.184,0,.033,.124);s.grip(.163,.18,0,Y)},
 s=>{
   s.tube('aged',curve([[-.482,0,0],[-.309,0,-.03],[.223,0,-.054],[.482,0,-.017],[.486,0,.035]],18),.009)
   s.box('ebon',-.401,0,.016,.103,.033,.059)
   s.rod('linen',[-.435,0,.042],[.485,0,.042],.006,6)
   grip(s,[-.346,0,-.021],[-.248,0,-.034],.016,'hide');s.grip(-.306,0,-.028)
 },
 s=>{
   frame(s,0,0,0,.265,.084,.203,.016,'board')
   for(const e of sides)s.tile(e>0?'saddle':'milk',[[e*.058,-.068],[e*.093,.014],[e*.071,.06],[e*.031,.039],[e*.022,.005]],.025,.011)
   s.move('cover',[0,.093,0],'px',0,.229,u=>u.box('aged',0,0,0,.273,.022,.209),'cover',.75)
 })
ticket('CIV_48','琴面、琴颈和线轴分取。琴体有侧板与背板，成琴挂点在弦枕与琴桥。',
 s=>soundboard(s),s=>neck(s),
 s=>{spool(s,.096,.127,'silver');s.tube('tin',[[.061,.057,.071],[.141,.031,.1],[.206,0,.037]],.004,5)},
 s=>{
   cut(s,'aged',waist(),.058,.116)
   s.pose([0,.129,0],O,soundboard)
   s.pose([0,.147,0],O,neck)
   s.box('aged',-.257,.158,0,.062,.047,.129)
   s.box('brass',-.074,.171,0,.029,.061,.117)
   for(let i=0;i<5;i++){
     const z=(i-2)*.016
     s.tube(i%2?'tin':'brass',[[-.266,.181,z],[-.074,.207,z],[.638,.205,z*.789],[.708,.047,z]],.0036,5)
   }
   s.pin('nut',[.638,.205,0])
 })
