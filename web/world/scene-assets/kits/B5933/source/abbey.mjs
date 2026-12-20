import {set,part,keyOf} from './catalog.mjs'
import {D,Q,X,Y,Z,O,TAU,PI,steps,seq,cos,sin,sqrt,hypot,abs,min,max,atan2,sides,add,sub,mix,mul,unit,cross,dot,len,polar,tone,ringXY,rect,pivot,slide,show,joint,sector,hoop,roundel,bead,studs,leaf,sprig,shell,star,seam,chain,skin,ribbon,arch,pad,planks,crate} from './forms.mjs'

// 从一片尖券半弧推导所有斜肋与填板。柱轴步距 4，颈高 2.58，起拱线 3。
export const spring=3,rise=2.5,radius=4
const alpha=PI/3, vertical=rise/sin(alpha)
export const half=t=>[radius*(1-cos(alpha*t)),vertical*sin(alpha*t)]
const jointX=(a,s=1)=>joint(a,[s,0,0])
const top=(a,b)=>({base:joint(O,[0,-1,0]),top:joint([0,a,0]),...b})
function fluted(g,H,w,side=8){
  g.spin('ash',[[0,0],[w*.92,0],[w,.05],[w,.16],[w*.93,.192],[w*.81,.2,.8],[w*.8,.24],[w*.72,.29,.82],[w*.72,H-.095],[w*.82,H-.074],[w*.82,H],[0,H]],side,PI/side)
  for(let j=0;j<side;j++){
    const a=TAU*j/side,p=polar(a,w*.654,0)
    g.spin(j%2?'lime':'rock',[[0,.242],[w*.225,.242],[w*.245,.29],[w*.245,.334],[w*.181,.368,.85],[w*.164,H-.164],[w*.207,H-.115],[w*.207,H-.048],[0,H-.048]],7,a,p)
  }
  for(const [h,b] of [[.189,.037],[.34,.026],[H-.08,.036]])g.disc('salt',0,h,0,w*(h===.189?.94:.895),b,side*2)
  g.disc('stain',0,H*.55,0,w*.84,.024,side*2,.76)
  g.disc('lime',0,H*.55+.017,0,w*.862,.029,side*2)
}
function capital(g){
  g.spin('lime',[[0,0],[.322,0],[.346,.048],[.346,.073],[.309,.086,.78],[.303,.12,.72],[.344,.263],[.385,.315],[.412,.338],[.412,.367],[0,.367]],12)
  for(let i=0;i<8;i++)g.at(O,i*Q/2,()=>{
    sprig(g,[0,.078,.304],.25,i%2?'ash':'pale')
    g.path('salt',[[-.116,.23,.33],[-.126,.296,.358],[-.101,.319,.38],[-.076,.294,.387]],[.018,.024,.019,.011],6,1,Z)
  })
  g.box('salt',0,.387,0,.825,.066,.825,.021,1.075)
  g.disc('stain',0,.06,0,.353,.019,16)
}
function lock(g){
  const v=[[-.105,-.24],[-.188,.135],[-.065,.239],[.063,.239],[.188,.135],[.105,-.24],[0,-.308]]
  g.poly('salt',v,0,.453,1.18)
  for(const s of sides)g.at(O,s<0?PI:0,()=>{
    g.poly('ash',v.map(([x,y])=>[x*.83,y*.88]),.235,.038)
    shell(g,[0,-.01,.269],.095,'pale',s)
    bead(g,'bronze',[0,-.173,.254],.028)
  })
}
const crown={control:show('crown')}
set('ABB-01','横跨模数 4，支点两侧各预留 0.44。中轴留空，实砌处挡光。高处与拱脚可独立撤离，断面有封顶。','柱脚→柱颈 2.58→起拱 3.00。法向 +Z，沿 X 延长共柱。左右半弧绕 Y 相差 180°，锁块心高 5.50。',[
  part('单侧券石与双面压边，从拱脚向中线起拱。',{heel:joint(O,[0,-1,0]),key:jointX([...half(1),0])},g=>{
    arch(g,t=>half(t*.985),11,.32,.34,'ash',0,'salt')
    for(const s of sides)g.path('rock',seq(24,t=>[...half(t*.985),s*.178]),.038,8,1.22,Z)
    for(const j of [2,5,8])for(const s of sides){const [x,y]=half((j+.5)/11*.985);bead(g,'lime',[x,y,s*.205],.038)}
  }),
  part('卷叶承接束柱和尖券。',top(.42),capital),
  part('轴心为两弧理论交点，朝两面雕出不同旋向的螺。',{left:jointX([-.115,-.027,0],-1),right:jointX([.115,-.027,0]),apex:O},lock),
  part('八根附柱围芯，柱脚直接落在 y=0。',top(2.58),g=>fluted(g,2.58,.42))
],(p,b)=>{
  for(const x of (b?[-4,0,4]:[-2,2])){p(4,[x,0,0]);p(2,[x,2.58,0])}
  for(const x of b?[-2,2]:[0]){
    p(1,[x-2,3,0],0,crown);p(1,[x+2,3,0],PI,crown);p(3,[x,5.5,0],0,crown)
  }
})

const flying=t=>[2.98*t,1.66*t+.276*sin(PI*t)]
set('ABB-02','从外墩跨过侧廊接高墙。支承墩周边实占，飞拱下净空独立计算，凹面盐色随石节。','外墩轴 x=0，内墙轴 x=3。起拱面 y=2.86，接墙高 4.52，侧廊取 x=0.68 至 2.48。',[
  part('逐层退台的受力墩，上方续尖塔。',top(3.28,{thrust:jointX([0,2.86,0])}),g=>{
    g.box('mortar',0,1.57,0,.566,3.14,.57)
    for(let i=0;i<10;i++){
      const w=.958-.036*i
      g.box(i%3?'rock':'ash',0,.16+i*.319,0,w,.316,w*.89,.019,.91+(i%4)*.06)
      if([1,5,9].includes(i))g.box('lime',0,.314+i*.319,0,w+.079,.084,w*.89+.065,.013)
    }
    g.box('salt',0,3.234,0,.75,.092,.74,.014)
    for(const s of sides)g.box('ash',-.272,1.61,s*.296,.18,2.53,.155,.024)
  }),
  part('飞拱由外向内上扬，内弧沉积水垢。',{pier:O,wall:jointX([2.98,1.66,0])},g=>{
    arch(g,flying,12,.37,.432,'rock',0,'ash')
    for(const s of sides)for(const j of [1,2,4,5,9,10]){
      const t=(j+.47)/12,[x,y]=flying(t)
      g.at([x,y,s*.218],s<0?PI:0,()=>g.poly('stain',[[-.041,.14],[.013,.093],[.019,-.072],[-.008,-.159],[-.027,-.037]],0,.008,.79))
    }
    const outer=seq(12,t=>flying(t))
    g.poly('ash',[...outer,[2.98,1.954],[0,.396]],0,.248,.83)
  }),
  part('顺坡压水，檐口留出滴水线。',{outer:jointX(O,-1),inner:jointX([3,1.56,0])},g=>{
    const point=t=>[3*t,1.56*t,0]
    for(let i=0;i<9;i++)g.beam('lime',point((i+.008)/9),point((i+.992)/9),.138,.51,.012,.89+(i%3)*.066)
    for(const z of [-.22,.22])g.beam('rock',[0,-.059,z],[3,1.501,z],.058,.056,.01)
  }),
  part('四角小尖柱与贯通主芯。',top(1.575),g=>{
    g.box('ash',0,.154,0,.524,.308,.524,.023)
    g.spin('lime',[[0,.295],[.419,.295],[.42,.363],[.309,.432],[.068,1.301],[.069,1.387],[.021,1.57],[0,1.575]],4,PI/4)
    for(const x of sides)for(const s of sides){
      const a=[x*.231,0,s*.23]
      g.spin('rock',[[0,0],[.093,0],[.091,.389],[.1,.43],[.016,.762],[0,.782]],6,0,a)
      for(const i of [0,1,2])bead(g,'salt',[x*(.201-.045*i),.52+i*.193,s*(.201-.045*i)],.043)
    }
    for(const y of [.36,1.293,1.388])g.disc('stain',0,y,0,y<1?.413:.085,.034,4)
  })
],(p,b)=>{
  for(const z of b?[-2,2]:[0]){
    p(1,[-1.5,0,z]);p(2,[-1.5,2.86,z]);p(3,[-1.5,3.256,z]);p(4,[-1.5,3.28,z])
    p('ABB_01_4',[1.5,0,z]);p('ABB_01_2',[1.5,2.58,z])
    // 内侧高墙只给可替换墙桩，不把整条街廊并入一座扶壁。
    p('ABB_02_1',[1.5,3,z],0,{scale:[.72,.65,.73]})
  }
})


// 从角点向中心画一根对角肋。四块弧面用同一式取样，不穿插两片未经裁剪的桶拱。
const height=x=>vertical*sqrt(max(0,1-((abs(x)+2)/radius)**2))
const rib=t=>{const [x,y]=half(t);return [x*sqrt(2),y]}
set('ABB-03','4×4 顶跨，底锚在起拱线。支承另接下柱。四片填板、石肋和暗槽可分离，沿 Z 延长只加三边横肋。','对角肋自角向中心，四面横拱端口相距 4，顶心高 2.5。拼第二跨时共用边肋。',[
  part('从角点沿 +X 指向券顶，安装时按对角线转向。',{heel:O,axis:jointX([2*sqrt(2),2.5,0])},g=>{
    arch(g,t=>rib(t*.968),13,.216,.202,'lime',0,'ash')
    g.path('pale',seq(19,t=>{const [x,y]=rib(.969*t);return [x+.084,y-.074,0]}),.059,8,1,Z)
  }),
  part('整道横肋，两侧券石相向交会，顶心有短扣。',{left:jointX([-2,0,0],-1),right:jointX([2,0,0]),boss:[0,2.5,0]},g=>{
    for(const s of sides)g.at([2*s,0,0],s<0?0:PI,()=>arch(g,t=>half(.986*t),10,.23,.206,'ash',0,'lime'))
    g.box('salt',0,2.463,0,.186,.236,.257,.019)
  }),
  part('四分之一拱壳，顶背有压缝，两侧端部有封口。',{L:jointX([-2,0,2],-1),R:jointX([2,0,2]),keystone:[0,2.5,0]},g=>{
    const web=(u,v)=>{
      const t=1-.974*v,angle=(u-.5)*PI
      const x=t*1.99*sin(angle)
      return [x,height(x)+.023,2*t-.007]
    }
    skin(g,'rock',32,16,web,[0,.141,0],[0,-1,0],1.12,6.68,2.2,.92,(u,v)=>.94+.045*cos(24*PI*u)+.04*cos(24*PI*v))
    g.layer('四分暗槽',show('grooves'),o=>{
      for(const s of sides)o.path('mortar',seq(20,t=>{const x=1.95*(1-t*.91);return [x*s,height(x)+.152,x+.029]}),.031,5,.93,[1,0,-s])
      for(const t of [.17,.37,.57,.77])o.path('ash',seq(32,u=>add(web(u,t),Y,.144)),.022,6,1.16,Z)
    })
  }),
  part('滴石分上盖和下方螺纹，接四向石肋。',{axis:O,crown:[0,.242,0]},g=>{
    g.spin('salt',[[0,-.31],[.086,-.277],[.161,-.191],[.21,-.156],[.188,-.092],[.197,.114],[.237,.154],[.237,.201],[.151,.242],[0,.242]],8)
    for(let i=0;i<8;i++)g.at(O,i*PI/4,()=>leaf(g,'ash',[0,-.242,.11],0,.105,.233,.108))
    for(const y of [-.164,.168])g.ring('bronze',[0,y,0],.213,.014)
  })
],(p,b)=>{
  for(const z of b?[-2,2]:[0]){
    for(const s of sides)for(const t of sides)p(1,[s*2,0,z+t*2],atan2(t,-s))
    for(let i=0;i<4;i++){
      const a=i*Q
      if(!(b&&z>0&&i===2))p(2,add([0,0,z],polar(a,2,0)),a)
      p(3,[0,0,z],a,{control:show('vault')})
    }
    p(4,[0,2.5,z])
  }
})
function curvedWall(g,r,R,y,h,angle=PI/5,count=5,base='rock'){
  const a=-angle/2
  sector(g,'mortar',[[r+.026,y],[R-.026,y],[R-.026,y+h],[r+.026,y+h]],a,-a,10)
  const l=h/count
  for(let j=0;j<count;j++){
    const seams=j%2?[0,.27,.73,1]:[0,.5,1]
    for(let t=1;t<seams.length;t++){
      const low=y+j*l+.005,upper=low+l-.01
      sector(g,base,[[r+.014,low],[R-.012,low],[R,low+.012],[R,upper-.012],[R-.012,upper],[r+.014,upper],[r,upper-.012],[r,low+.012]],a+angle*seams[t-1]+.001,a+angle*seams[t]-.001,4,O,.87+((j*3+t)%4)*.072)
    }
  }
}
const wedge=PI/5
const radialPort=r=>({west:joint(polar(-wedge/2,r,0),[-cos(wedge/2),0,-sin(wedge/2)]),east:joint(polar(wedge/2,r,0),[cos(wedge/2),0,-sin(wedge/2)])})
set('ABB-04','半圆净半径 2.24，外缘 2.56。弧窗实洞，弧台阶两级各高 0.18。放射礼拜间替换整段弧墙。','共心底锚，单楔 36°，面向中心。五段从 108° 排到 252°，正中不设拼缝。',[
  part('下部整墙，顶面接空窗座。', {...radialPort(2.4),sill:[0,1.12,2.4]},g=>{
    curvedWall(g,2.24,2.56,0,1.08,wedge,4)
    for(const h of [.083,1.052])hoop(g,'lime',0,h,0,2.615,2.175,.136,12,1,.014,-PI/10,wedge)
  }),
  part('向外扩出半圆小室，前缘保持真实开口。',{entry:joint([0,.36,2.215],[0,0,-1]),landing:[0,.36,2.488],back:[0,0,3.06]},g=>{
    // 同高接住两级弧阶。入口按踏缘的十段折线裁底，不把跨步留在空心台后。
    const nose=seq(10,t=>[2.215*sin((t-.5)*wedge),2.215*cos((t-.5)*wedge)])
    const arc=seq(18,t=>[.721*cos(PI*t),2.179+.721*sin(PI*t)])
    g.at(O,[Q,0,0],()=>g.poly('ash',[...nose,...arc],-.18,.36,.91))
    g.at([0,0,2.179],0,()=>{
      curvedWall(g,.703,.812,0,2.68,PI,10,'ash')
      for(const y of [.13,1.02,2.655])hoop(g,'salt',0,y,0,.853,.67,.104,24,1,.013,-Q,PI)
      g.layer('小室顶',show('chapel'),o=>{
        const profile=seq(9,t=>[.854*cos(1.51*t),2.736+.792*sin(1.51*t)])
        sector(o,'rock',[[.662,2.695],[.843,2.695],...profile,[.022,3.518],[.022,3.43],...seq(9,t=>[.668*cos(1.48*(1-t)),2.719+.713*sin(1.48*(1-t))])],-Q,Q,18)
        for(let i=-2;i<=2;i++){
          const a=i*PI/4
          o.path('ash',profile.map(([r,y])=>polar(a,r,y)),.036,6,1.16,[cos(a),0,-sin(a)])
        }
      })
    })
    for(const s of sides){
      g.box('lime',s*.711,1.342,2.313,.127,2.684,.47,.024)
      g.box('salt',s*.701,2.658,2.2,.206,.131,.32,.019)
    }
  }),
  part('窗下与弧墙承口同宽，尖顶内圈不封玻璃。',{...radialPort(2.4),opening:joint([0,1,2.4],[0,0,-1])},g=>{
    for(const s of sides)g.at([s*.564,0,2.327],s*.238,()=>{
      g.box('ash',0,.99,0,.281,1.98,.304,.018)
      for(const z of [-.13,.13])g.rod('lime',[0,.035,z],[0,1.433,z],.071,.067)
      for(const y of [.106,1.354])g.box('salt',0,y,0,.347,.124,.41,.014)
    })
    for(const s of sides)g.at([s*.503,1.349,2.367],s<0?0:PI,()=>{
      arch(g,t=>{const [x,y]=half(t);return [x*.2515,y*.3]},6,.183,.314,'lime',0,'pale')
    })
    g.box('salt',0,2.089,2.366,.148,.204,.343,.016)
    hoop(g,'ash',0,2.17,0,2.57,2.21,.112,12,1,.013,-PI/10,wedge)
  }),
  part('弧面沿半径外行，两级水平踏面各深 0.32，有连续底座。',{lower:[0,.18,1.735],upper:[0,.36,2.055]},g=>{
    for(let i=0;i<2;i++){
      const r=1.575+i*.32,h=.18*(i+1)
      sector(g,'ash',[[r+.014,0],[r+.32,0],[r+.32,h],[r+.009,h],[r,h-.012],[r,h-.046],[r+.014,h-.061]],-PI/10,PI/10,10,O,.96+i*.13)
      hoop(g,'stain',0,h-.069,0,r+.034,r+.009,.021,10,1,.002,-PI/10,wedge)
    }
  })
],(p,b)=>{
  for(let i=-2;i<=2;i++){
    const a=PI+i*wedge
    if(i===(b?1:0))p(2,O,a)
    else {p(1,O,a);p(3,[0,1.12,0],a)}
    p(4,O,a)
  }
})
set('ABB-20','一跨宽 4，庭院侧接明沟、屋内侧可配长座。角位共用联柱，不封闭整院。','+Z 朝庭，柱轴 x=±2。沟心 z=0.57，座心 z=−0.53。直段沿 X，转角绕共柱改向 90°。',[
  part('双联小尖券，跨内中柱自带，端部共柱。',{L:jointX([-2,2.16,0],-1),R:jointX([2,2.16,0])},g=>{
    fluted(g,1.95,.249)
    g.at([0,1.95,0],0,()=>capital(g),[.62,.5,.62])
    for(const x of sides){
      for(const s of sides)g.at([x+s,2.16,0],s<0?0:PI,()=>arch(g,t=>{const [a,h]=half(t);return [a*(x===s?.5:.49)+(x===s?0:.02),h*.456]},8,.226,.33,'ash',0,'lime'))
      g.box('salt',x,3.281,0,.162,.19,.392,.015)
    }
    g.box('rock',0,3.44,0,3.99,.174,.401,.012)
    g.box('lime',0,3.56,0,4,.084,.493,.015)
    roundel(g,'ash',[0,3.024,0],.371,.245,.223,12)
    g.box('lime',0,2.221,0,.296,.126,.372,.016)
    for(const s of sides)g.at([0,0,0],s===1?0:PI,()=>{
      for(let j=0;j<4;j++)g.at([0,3.024,.101], [0,0,j*Q],()=>leaf(g,'salt',[0,.233,0],0,.133,.133,.069))
    })
  }),
  part('四向对称角柱，顶部受力面接横跨。',top(2.16),g=>{
    fluted(g,1.884,.317)
    g.at([0,1.884,0],0,()=>capital(g),[.841,.65714,.841])
  }),
  part('收窄前缘与两片凿空托脚。',top(.479),g=>{
    g.box('lime',0,.414,0,1.39,.13,.418,.021)
    for(const x of [-.483,.483])g.at([x,0,0],Q,()=>{
      g.poly('ash',[[-.185,0],[.185,0],[.114,.18],[.187,.35],[-.187,.35],[-.115,.18]],0,.16)
      g.box('rock',0,.043,0,.37,.086,.182,.01)
    })
  }),
  part('沿 X 延伸的实凹排水渠，两端开放。',{L:jointX([-2,-.074,0],-1),R:jointX([2,-.074,0])},g=>{
    g.box('mortar',0,-.109,0,4,.069,.265)
    for(const s of sides)for(let i=0;i<8;i++)g.box('ash',i*.5-1.75,-.062,s*.143,.497,.124,.102,.009,.8+i%3*.11)
    for(const x of [-.79,1.29])for(let j=0;j<6;j++)g.box('coal',x+j*.038,-.017,0,.018,.023,.252,.004)
    g.layer('连通沟角',show('bend',0),o=>{
      sector(o,'mortar',[[.437,-.144],[.703,-.144],[.703,-.075],[.437,-.075]],0,Q,10,[2,0,-.57])
      for(const s of sides)for(let j=0;j<4;j++)hoop(o,'ash',2,-.062,-.57,.621+s*.143,.519+s*.143,.124,5,1,.009,j*Q/4+.002,Q/4-.004)
    })
  })
],(p,b)=>{
  p(1);p(2,[-2,0,0]);p(2,[2,0,0]);p(3,[-1,0,-.53]);p(4,[0,0,.57],0,{initial:{bend:b?1:0}})
  if(b){p(1,[2,0,-2],Q);p(2,[2,0,-4]);p(3,[1.47,0,-3],Q);p(4,[2.57,0,-2],Q)}
  else p(3,[1,0,-.53])
})
