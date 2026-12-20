// 跨长 2。+X 为前进方向，+Z 侧为单组侧件的装配面。另一侧绕 Y 转半圈。
import {component,layer,group,place,mark,seq,around,arc,octet,band,bulb,PI,TAU,both,X,Y,Z,sin,cos,mul,plus,rect,rad,rail,unit,phase} from './kit.mjs'
export const thickness={3:.196,4:.112,5:.144,6:.128,7:.32,8:.153}
const material={3:'birch',4:'grain',5:'zinc',6:'grain',7:'slab',8:'nut'}
const fasten=(b,p,s=1)=>b.stud(p,.026,2,'bronze',1.32,s)
function hawsers(b,points,r=.046){
 b.tube('cord',points,r,8,.94)
 for(const s of both)b.tube(s>0?'cord':'hide',points.map(([x,y,z],i)=>[x,y+sin(i*1.32)*r*.81*s,z+cos(i*1.32)*r*.81*s]),r*.26,5,1.12)
}
function plank(b,n,w,x,d,h,k=1){
 const m=n===3?'birch':n===7?'flag':n===5?'zinc':n===6?'grain':'walk'
 b.box(m,[x,-h/2,0],[w,h,d],n===7?.011:.004,k,2)
 if(n!==7)for(const e of both){
  b.stud([x,-.002,e*.825],.017,1,n===5?'bronze':'iron',1.14)
  if(n===5)b.box('iron',[x,-h*.58,e*.93],[w*.63,h*.91,.073],.005)
 }
}
function deck(n,j,b,g){
 const h=thickness[n],m=material[n]
 if(j===1){
  mark(g,'west',[-1,0,0],[-1,0,0]);mark(g,'east',[1,0,0],X)
  if(n===3){
   // 刨平上缘，中央仍有完整踏面。纵木下面的横枕另取。
   seq(10,i=>{
    const z=(i-4.5)*.2
    b.frame([0,0,z],[],()=>{
     const section=[[-.093,0],[.093,0],[.1,-.048],[.1,-.11],[.071,-.179],[0,-h],[-.071,-.179],[-.1,-.11],[-.1,-.048]]
     b.shape('birch',section,0,-1,1,.003,.95+.17*(i%3),0,'pith')
     for(const e of both){
      b.cyl('pith',[e,-.093,0],.077,.003,10,1.06,0)
      b.cyl('nut',[e*1.002,-.093,.007],.014,.003,7,.71,0)
     }
    })
   })
   for(const e of both)for(const x of [-.76,.76]){
    b.tube('iron',[[x,-.052,e*.652],[x,.015,e*.652],[x,.017,e*.935],[x,-.059,e*.935]],.013)
   }
  }else if(n===7){
   // 端部磕角，撬窝在两条纵向边面凿入实体，保留有厚度的底壁、侧壁和后壁。
   b.shape('flag',rect(0,0,2,1.822,.062),1,-h,0,.009,1.19)
   for(const s of both){
    const z=.938*s
    for(const [low,high] of [[-h,-.222],[-.108,-.001]]){
     b.shape('flag',rect(0,z,1.893,.121,.025),1,low,high,.004,1.16)
    }
    for(const [x,w] of [[0,1.08],[-.82,.254],[.82,.254]])
     b.box('flag',[x,-.165,z],[w,.115,.121],.003,1.15)
    for(const x of [-.617,.617]){
     b.box('slab',[x,-.166,s*.919],[.153,.114,.019],.002,.41)
     b.box('salt',[x,-.219,s*.962],[.144,.008,.065],.001,1.11)
     for(const e of both)b.beam('slab',[x+e*.075,-.208,s*.979],[x+e*.066,-.219,s*.979],.018,.036,.002)
    }
   }
  }else{
   const count={4:9,5:8,6:8,8:7}[n]
   seq(count,i=>plank(b,n,2/count-(n===4?.021:.005),-1+(2*i+1)/count,n===4?1.93+.08*sin(i*3):2,h,1+.18*cos(2.1*i)))
   if(n===4)for(const s of both)seq(9,i=>{
    const x=(i-4)*2/9
    b.tube('cord',[[x,-.153,s*.831],[x,-.146,s*.963],[x,-.102,s*1.021],[x,-.024,s*1.022],[x,.012,s*.99],[x,.012,s*.866],[x,-.004,s*.831],[x,-.079,s*.831]],.012,6,1.19,{ref:X,loop:true})
   })
   if(n===5)for(const s of both)b.box('iron',[0,-.064,s*.987],[2,.102,.039],.005)
  }
 }
 if(j===2){
  mark(g,'pivot',[0,0,0],Z);mark(g,'exit',[.55,0,0],X)
  const count=n===7?1:3
  seq(count,i=>plank(b,n,.55/count-.003,.55*(i+.5)/count,2,h,1.16))
  for(const e of both){
   b.box(n===7?'salt':'iron',[.27,-.023,e*.922],[.552,.064,.086],.006)
   b.stud([.098,.008,e*.922],.024,1)
   b.stud([.437,.008,e*.922],.024,1)
   if(n===6){
    b.cyl('iron',[0,-.043,e*1.078],.078,.206,10,1.21,2)
    fasten(b,[0,-.043,e*1.186],e)
   }
  }
 }
 if(j===3){
  // 岸顶留同一坡度。横向止滑带、铁趾和圆枕按各自桥型收头。
  if(n===3)for(const e of both)b.cyl('birch',[1.164,-.158,e*.953],.076,.184,10,1.09,2)
  if(n===4)for(const e of both)b.tube('cord',[[.599,.006,e*.974],[.732,-.017,e*.979],[1.146,-.08,e*.976],[1.171,-.139,e*1.036],[1.197,-.215,e*.977]],.019,6,1.27,{ref:Y})
  if(n===5)seq(6,i=>{const x=.611+i*.11;b.box('iron',[x,.002-(x-.55)*.12/.7,0],[.021,.012,1.742],.002)})
  if(n===6)for(const e of both){
   b.box('iron',[1.171,-.176,e*.946],[.119,.109,.134],.008)
   b.cyl('bronze',[1.182,-.174,e*1.031],.041,.073,10,1.3,2)
  }
  if(n===8)for(const e of both)for(const z of [.681,.839])b.beam('bronze',[.571,-.002,z*e],[1.243,-.116,z*e],.013,.025,.003)
  mark(g,'crest',[.55,0,0],[-1,0,0]);mark(g,'toe',[1.25,-.12,0],X)
  b.shape(n===7?'flag':m,[[.55,0],[1.25,-.12],[1.25,-.218],[.55,-Math.max(.218,h)]],2,-1,1,.004,1.26)
  for(const e of both){
   b.beam(n===7?'salt':'iron',[.553,-.017,e*.942],[1.24,-.134,e*.942],.048,.091,.004)
   for(const x of [.62,.879,1.15])b.stud([x,.009-(x-.55)*.12/.7,e*.942],.015,1,'bronze')
  }
 }
 if(j===4){
  mark(g,'edge',[0,0,1],Z)
  if(n===4)hawsers(b,arc(18,t=>[2*t-1,-.061-.055*sin(t*PI),1.024]),.051)
  else{
   const t=n===7?.105:.144
   b.box(m,[0,-.012,1.064],[2,t,.132],.009,n===8?1.45:1.12)
   for(const x of [-.805,.805]){
    b.box(n===7?'salt':'iron',[x,-.011,1.066],[.118,t+.018,.143],.007)
    b.stud([x,t/2,1.061],.019,1,n===7?'flag':'bronze')
   }
   if(n===3)for(const x of [-.54,.54])b.cyl('pith',[x,.012,1.135],.049,.018,9,1.05,2)
   if(n===6)for(const x of [-.647,.647]){
    b.ring('iron',[x,-.045,1.159],.063,.064,.014,2,10,1.4)
    b.stud([x,.012,1.162],.022)
   }
   if(n===8)b.box('grain',[0,.074,1.06],[2,.037,.118],.004,1.26)
   if(n===5)b.box('bronze',[0,-.011,1.135],[1.56,.034,.012],.003)
  }
 }
}
function pontoon(b,x){
 b.frame([x,-.67,0],[PI/2,0,0],()=>{
  b.lathe('grain',[0,0,0],[[-1.194,.222],[-1.144,.266],[-.652,.328],[0,.348],[.652,.328],[1.144,.266],[1.194,.222]],14,1.24,{cap:'end'})
  for(const s of both){
   for(const [y,r] of [[1.093,.286],[.749,.332],[.241,.351]])b.cyl('iron',[0,y*s,0],r,.055,14,1.18)
   b.ring('bronze',[0,s*1.195,0],.209,.209,.018,1)
   b.cyl('nut',[.064,s*1.197,0],.05,.022,9)
  }
 })
}
function underspan(n,j,b,g,opt){
 const h=thickness[n],m=material[n],steel=n===5,rock=n===7
 mark(g,'bearing',[0,-h,0],Y)
 if(j===1){
  if(n===6){
   pontoon(b,0)
   b.box('nut',[0,-.268,0],[.323,.157,2.243],.018)
   for(const e of both)b.tube('cord',[[-.281,-.22,e*.747],[-.318,-.679,e*.747],[0,-1.01,e*.747],[.318,-.679,e*.747],[.281,-.22,e*.747]],.023)
  }else if(n===4){
   for(const e of both){
    b.box('nut',[0,.636,e*1.119],[.226,2.192,.224],.017)
    b.box('flag',[0,-.509,e*1.119],[.443,.296,.409],.022)
    b.cyl('iron',[0,1.694,e*1.12],.137,.284,10,1.28,2,.006)
    for(const y of [.114,1.458,1.536])b.box('cord',[0,y,e*1.119],[.249,.058,.247],.009,1.18)
   }
   b.box('grain',[0,-.267,0],[.223,.202,2.354],.012)
  }else if(rock){
   for(const e of both){
    seq(3,i=>b.box(i===1?'slab':'flag',[0,-.764-i*.317,e*.685],[.568,.319,.523],.025))
    b.box('salt',[0,-1.631,e*.685],[.784,.16,.704],.023)
   }
   b.box('slab',[0,-.569,0],[.786,.232,2.249],.029,1.29)
  }else{
   for(const e of both){
    const z=e*.777
    b.cyl(steel?'iron':m,[0,-.972,z],.128,1.192,10,1.2)
    b.cyl(steel?'zinc':'iron',[0,-1.504,z],.16,.139,10,1.18)
    b.box('flag',[0,-1.586,z],[.449,.173,.454],.028)
    b.beam(m,[0,-1.326,z],[0,-.402,-z],.098,.088,.006,1.34,X)
    b.box('iron',[0,-.546,z],[.269,.12,.278],.008)
    b.stud([0,-.545,e*.925],.032,2,'bronze',1.32,e)
   }
   b.box(m,[0,-h-.241,0],[.289,.186,2.294],.015,1.37)
  }
 }
 if(j===2){
  for(const e of both){
   if(n===4){
    const a=opt.index??0,N=opt.spans??1,f=t=>1.695-.65*4*(a+t)/N*(1-(a+t)/N)
    hawsers(b,arc(24,t=>[t*2-1,f(t),e*1.119]),.049)
    hawsers(b,arc(18,t=>[t*2-1,-.145,e*.834]),.052)
    seq(5,i=>{
     const t=(i+.5)/5,y=f(t)
     const x=2*t-1
     b.tube('cord',[[x,-.145,e*.834],[x,-.123,e*1.109],[x,y,e*1.119]],.021,6,1.26)
     b.cyl('hide',[x,y,e*1.119],.061,.071,8,.94,0)
    })
   }else if(steel){
    const z=e*.856
    b.box('zinc',[0,-h-.08,z],[2,.155,.068],.005,1.18)
    for(const v of [-.151,-.009])b.box('zinc',[0,v-h,z],[2,.035,.198],.004,1.1)
    for(const x of [-.849,0,.849])b.box('iron',[x,-h-.078,z],[.052,.142,.134],.005)
   }else if(rock){
    seq(2,i=>b.box(i?'slab':'flag',[i-.5,-.389,e*.659],[.996,.138,.448],.011,1.02))
   }else{
    b.box(m,[0,-h-(n===6?.053:.081),e*.738],[2,n===6?.104:.162,.151],.008,1.23)
    if(n===8)b.beam('grain',[-.88,-.866,e*.745],[.046,-.287,e*.745],.119,.118,.007)
    if(n===8)b.beam('grain',[.88,-.866,e*.745],[-.046,-.287,e*.745],.119,.118,.007)
   }
  }
 }
 if(j===3){
  if(n===4){
   for(const e of both)b.tube('cord',[[-1,-.179,e*.835],[0,-.268,0],[1,-.179,-e*.835]],.031,6,.76)
   b.box('grain',[0,-.178,0],[.107,.128,2.214],.007)
  }else if(rock){
   b.box('salt',[0,-.387,0],[.186,.139,1.038],.009,.97)
   for(const e of both)b.box('slab',[0,-.464,e*.522],[.329,.097,.328],.009,1.08)
  }else{
   seq(3,i=>{
    const x=(i-1)*.665
    b.box(n===6?'nut':m,[x,-h-.057,0],[.122,.114,1.472],.007,1.23)
    for(const s of both)b.stud([x,-h-.114,s*.556],.021,1,'bronze',1.32,-1)
   })
   if(steel||n===8)for(const e of both)b.beam(m,[-.874,-.341,e*.844],[.874,-.341,-e*.844],.073,.087,.007,1,Y)
  }
 }
 if(j===4){
  for(const e of both){
   const z=e*1.117
   b.box(rock?'salt':'slab',[.705,-.397,z],[.803,.601,.381],.034,1.17)
   b.box('flag',[.77,-.769,z],[1.143,.214,.531],.024)
   b.box(rock?'flag':'iron',[1.035,-.002,e*1.155],[.189,.29,.193],.012,1.27)
   b.box('iron',[.815,-.053,z],[.232,.103,.224],.014)
   b.ring('bronze',[.81,.053,z],.071,.087,.019,2,12,1.32)
   if(n===3)for(const d of both)b.cyl('birch',[.477+d*.135,-.399,e*1.31],.089,.076,10,1.1,2)
   if(n===5){
    b.box('iron',[.723,-.4,e*1.31],[.627,.35,.044],.009)
    for(const x of [.497,.931])for(const y of [-.312,-.496])fasten(b,[x,y,e*1.339],e)
   }
   if(n===8)b.beam('nut',[.31,-.779,e*1.323],[1.116,-.152,e*1.324],.093,.129,.008,1.33)
   if(n===4||n===6)hawsers(b,arc(16,t=>[.808*t,(1-t)*(n===4?1.695:.217)+t*.081-(n===4?.075:.189)*sin(PI*t),z+e*.025]),.038)
  }
  b.box('slab',[.85,-.395,0],[.79,.19,1.989],.014)
  b.box(rock?'flag':'nut',[.406,-(rock?.374:.226),0],[.271,rock?.116:.202,1.96],.009,1.17)
 }
}


function trussPlate(b,x,y,z){
 const v=[[-.127,-.075],[.127,-.075],[.124,.04],[.036,.126],[-.047,.126],[-.127,.038]]
 b.shape('zinc',v.map(([u,v])=>[x+u,y+v]),2,z-.017,z+.017,.005,1.17)
 for(const [u,v] of [[-.084,-.031],[.084,-.031],[0,.076]])fasten(b,[x+u,y+v,z+.019])
}
function roofHalf(b){
 const ridge=3.43
 b.beam('nut',[0,ridge,.01],[0,2.449,1.351],.076,1.98,.006,1,X)
 for(let i=0;i<6;i++){
  const z=(i+.5)*.23,y=ridge-.732*z+.041
  const n=i%2===0?6:5
  seq(n,k=>b.frame([-1+(k+.5)*2/n,y,z],[.589,0,0],()=>{
   b.box((k+i)%4?'nut':'walk',[0,0,0],[2/n-.006,.067,.315],.005,.97+.28*((k+i)%3))
  }))
 }
 b.box('grain',[0,2.428,1.298],[2,.113,.129],.007,1.17)
 b.box('bronze',[0,2.409,1.368],[2,.044,.013],.003)
}
function side(n,j,b,g,opt){
 const m=material[n],steel=n===5,rock=n===7,z=1.087
 mark(g,'rail',[0,0,z],Z)
 if(j===1||j===4){
  const broken=j===4
  const sections=broken?[[-1,-.422],[.513,1]]:[[-1,1]]
  if(n===8)layer(g,'canopy',[0,0,0],roofHalf,{role:'roof'})
  for(const [a,c] of sections){
   const u=(a+c)/2,d=c-a
   if(n===4||n===6){
    for(const y of [.422,.883]){
     const p=arc(18,t=>[a+t*d,y-.103*sin(PI*t)-(broken?(a===-1?t:1-t)*.236:0),z])
     hawsers(b,p,n===4?.034:.039)
     if(broken){
      const P=a===-1?p.at(-1):p[0]
      for(const v of [-.045,0,.045])b.tube('cord',[P,plus(P,[Math.sign(-P[0])*.087,v*.33,v]),plus(P,[Math.sign(-P[0])*.13,-.121+v,v])],.011,5,1.27)
     }
    }
    if(!broken)for(const x of n===6?[0]:[-.5,0,.5]){
     const h=.883-.103*cos(PI*x/2)
     if(n===4)b.cyl('cord',[x,h-.223,z],.018,.481,7,1.36)
     else b.box('grain',[x,h*.51,z],[.092,h+.076,.098],.008,1.25)
    }
   }else if(rock){
    const cnt=broken?1:4
    seq(cnt,i=>b.shape('flag',rect(a+d*(i+.5)/cnt,z,d/cnt-.009,.23,.034),1,.021,.468,.014,i%2?.96:1.21))
    b.box('salt',[u,.509,z],[d,.105,.278],.014,1.08)
    if(!broken)for(const x of [-.503,.503])b.box('slab',[x,.33,z+.102],[.071,.49,.078],.008)
   }else{
    const high=steel?1.219:.882
    for(const y of [.156,high])b.box(m,[u,y,z],[d,.108,.109],.008,1.32)
    if(steel||n===8){
     if(!broken){
      const t=n===8?2.303:high
      for(const e of both)b.beam(m,[e*.984,t,z],[0,.151,z],.107,.114,.006,1.21)
      if(n===8)b.box('grain',[0,t,z],[2,.132,.146],.008,1.16)
      if(steel){
       trussPlate(b,0,.151,z+.077)
       b.box('zinc',[0,high+.067,z],[2,.028,.148],.002)
       b.box('iron',[0,.654,z],[2,.055,.061],.003)
      }else for(const s of both)b.box('grain',[s*.49,.528,z],[.056,.662,.066],.005)
     }else{
      for(const s of [a===-1?-1:1])b.beam(m,[s*.98,n===8?2.32:high,z],[s*(.62-.08*s),.336,z],.113,.109,.007)
      if(n===8)b.box('nut',[u,2.305,z],[d,.152,.173],.008)
     }
    }else{
     const count=broken?1:4
     seq(count,i=>{
      const x=a+d*(i+.5)/count
      b.cyl('birch',[x,.523,z],.037,.685,8)
      b.cyl('iron',[x,.808,z],.044,.048,8)
     })
    }
    if(broken){
     const end=a===-1?c:a
     for(const y of [.156,high])for(const s of both){
      b.beam(steel?'zinc':'end',[end,y+s*.028,z],[end-Math.sign(end)*(.08+s*.024),y+s*.039,z+s*.028],.035,.044,.001,1.17)
     }
    }
   }
  }
 }
 if(j===2){
  const h=({3:1.06,4:1.024,5:1.322,6:1.04,7:.695,8:2.563})[n]
  if(rock){
   b.box('slab',[0,h*.45,z],[.277,h,.269],.018)
   b.box('salt',[0,h,z],[.31,.123,.319],.019)
   b.box('flag',[0,h+.078,z],[.194,.04,.187],.008)
  }else{
   b.box(m,[0,h*.5-.069,z],[.144,h+.209,.141],.009,1.22)
   for(const y of [.066,h-.156]){
    b.box(n===4||n===6?'cord':'iron',[0,y,z],[.168,.082,.171],.009,1.28)
    fasten(b,[0,y,z+.09])
   }
   if(n===8){
    b.beam('grain',[0,2.385,1.322],[0,3.39,0],.128,.14,.009,1.34,X)
    b.beam('grain',[0,2.378,z],[0,2.378,0],.124,.147,.01,1.36,X)
    b.beam('nut',[0,1.839,z],[0,2.341,.756],.118,.094,.007,1.32,X)
    for(const y of [.881,1.991,2.292])octet(b,[0,y,z+.081],.057)
   }else if(steel){
    trussPlate(b,0,.155,z+.105)
    trussPlate(b,0,1.176,z+.105)
   }else b.cyl(n===3?'pith':'bronze',[0,h+.054,z],.097,.042,8,1.16)
  }
 }
 if(j===3){
  const y=rock?.585:.91
  b.box(m,[.565,y/2-.06,1.129],[.145,y+.143,.159],.014,1.28)
  b.beam(m,[0,y,z],[.594,y,1.129],.103,.105,.007,1.37)
  b.beam(m,[.606,y*.9,1.129],[1.069,.095,1.157],.1,.124,.007,1.12)
  b.box(rock?'flag':'iron',[.574,y-.06,1.129],[.181,.13,.178],.006)
  fasten(b,[.57,y-.046,1.227])
  if(n===3)b.cyl('pith',[.565,y+.045,1.128],.106,.054,9)
  if(n===4)for(const h of [.644,.711,.778])b.box('cord',[.566,h,1.129],[.173,.037,.194],.006,1.22)
  if(n===5){trussPlate(b,.565,y-.041,1.244);b.beam('iron',[0,1.211,z],[.563,y,1.127],.092,.107,.007)}
  if(n===6){
   b.cyl('bronze',[.565,y+.082,1.131],.068,.114,9,1.28)
   b.cyl('iron',[.565,y+.138,1.13],.027,.231,9,1.12,0)
   b.tube('cord',[[.581,y+.092,1.167],[.686,.817,1.219],[.789,.156,1.119]],.016,6)
  }
  if(n===8){
   // 高山墙端板与吊灯。两件在中脊收口，吊灯只悬在两侧。
   layer(g,'pediment',[0,0,0],p=>{
    p.shape('nut',[[0,2.434],[1.242,2.434],[0,3.369]],0,.068,.117,.005,1.36)
    for(let i=0;i<6;i++){
     const u=.085+.173*i,t=3.338-.759*u
     p.box('grain',[.122,(2.422+t)/2,u],[.039,t-2.422,.14],.003,1.07+.11*(i%2))
    }
    p.beam('iron',[.129,3.431,0],[.129,2.36,1.398],.11,.113,.007,1.21,X)
    p.beam('bronze',[.197,3.426,0],[.197,2.354,1.398],.032,.021,.003,1.42,X)
    p.box('nut',[.111,2.402,.63],[.146,.096,1.26],.009)
    p.beam('iron',[.111,2.489,.883],[.52,2.489,.883],.055,.053,.003)
    p.ring('iron',[.47,2.426,.883],.044,.066,.011,2,10)
    p.cyl('iron',[.47,2.346,.883],.142,.098,8,1.1,1,.006,.05)
    p.cyl('iron',[.47,2.068,.883],.129,.049,8,1.13,1,.006)
    around(6,a=>p.cyl('iron',[.47+.111*cos(a),2.189,.883+.111*sin(a)],.011,.237,6))
   },{role:'roof'})
   layer(g,'lantern',[.47,2.198,.883],p=>p.cyl('amber',[0,0,0],.107,.229,8,1.34,1,.009),{type:'lit',role:'roof'})
   mark(g,'lamp',[.47,2.198,.883],[0,-1,0])
  }
 }
}
export function bridgePart(id,opt={}){
 const [,code,index]=id.split('_'),n=parseInt(code),family=code.at(-1),j=+index
 return component(id,(b,g)=>{
  phase(g,{span:2,thickness:thickness[n],width:2,category:family})
  if(family==='A')deck(n,j,b,g)
  if(family==='B')underspan(n,j,b,g,opt)
  if(family==='C')side(n,j,b,g,opt)
 },opt,n===4&&family==='B'&&j===2?[opt.index??0,opt.spans??1].join('.'):'base')
}
export function bridge(n,{spans=2,damage=false,water=0,lit=false,roof=true,section='all'}={}){
 if(!Number.isInteger(spans)||spans<1||spans>12||Math.abs(water)>.1)throw RangeError('跨数 1…12，浮差 ±0.10')
 const groupRoot=group('BRG-0'+n),tilt=n===6?Math.asin(water/1.25):0
 const add=(key,x,angle=0,index=0,root=groupRoot)=>{
  if(section!=='all'&&!section.includes(key[0]))return
  const o=bridgePart('BRG_0'+n+key[0]+'_'+key[1],{spans,index,lit,roof})
  return place(root,o,x,0,0,angle)
 }
 for(let i=0;i<spans;i++){
  const x=2*i+1-spans
  add('A1',x);add('B2',x,0,i);add('B3',x)
  if(n===6)add('B1',x)
  for(const r of [0,PI]){
   add('A4',x,r)
   add(damage&&i===0&&r===0?'C4':'C1',x,r)
  }
 }
 for(let i=0;i<=spans;i++){
  const x=2*i-spans,end=i===0||i===spans
  if(n!==6&&(n!==4||end))add('B1',x)
  if(n!==4||!end)for(const yaw of [0,PI])add('C2',x,yaw)
 }
 for(const e of both){
  const x=e*spans,angle=e===1?0:PI
  const head=place(groupRoot,group('head.'+e),x,0,0,angle)
  const tongue=place(head,group('tongue'),0,0,0)
  tongue.rotation.z=-tilt
  add('A2',0,0,0,tongue);add('A3',0,0,0,tongue)
  add('B4',0,0,0,head)
  for(const s of both){
   const post=add('C3',0,0,0,head)
   if(post)post.scale.z=s
  }
  mark(groupRoot,'bank.'+e,[e*(spans+1.25*cos(tilt)-.12*sin(tilt)),-1.25*sin(tilt)-.12*cos(tilt),0],[e,0,0])
 }
 phase(groupRoot,{spans,water:n===6?water:0,damage,tilt,deck:[-spans,spans]})
 return groupRoot
}

