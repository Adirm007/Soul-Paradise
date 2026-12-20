// 三类圆窗共用洞心与双面装配。前后半壳均有实体外法线，透明件分开绘制背面和正面。
import {component,layer,phase,link,group,place,mark,seq,around,arc,polar,studs,octet,band,bulb,PI,TAU,both,X,Y,Z,sin,cos,mul,plus,rect,rad,rail,unit} from './kit.mjs'
export const eyes={7:[.57,.78,'grain','iron'],8:[.5,.705,'bronze','zinc'],9:[.92,1.17,'salt','slab']}
function lens(b,m,r,y,shape,n=36){
 const p=(a,[t,d])=>polar(0,y,d,r*t,a)
 const uv=(a,t)=>[.5+.49*t*cos(a),.5-.49*t*sin(a)]
 for(let j=1;j<shape.length;j++){
  const A=shape[j-1],B=shape[j],s=Math.sign(B[0]-A[0])
  around(n,a=>{
   const c=a+TAU/n
   b.face(m,[p(a,A),p(a,B),p(c,B),p(c,A)],s?[0,0,s]:[cos(a),sin(a),0],
    (_,i)=>[0,3].includes(i)?A[2]:B[2],[uv(a,A[0]),uv(a,B[0]),uv(c,B[0]),uv(c,A[0])])
  })
 }
 for(const [q,d] of [[shape[0],Z],[shape.at(-1),[0,0,-1]]])
  b.face(m,around(n,a=>p(a,q)),d,q[2],around(n,a=>uv(a,q[0])))
}
function star(b,y,z,s){
 const t=z<0?-1:1
 const path=around(14,(a,i)=>[s*cos(a)*(i%2?.067:.156),y+s*sin(a)*(i%2?.067:.156)],PI/2)
 b.shape('bronze',path,2,z-.014,z+.014,.004,1.5)
 b.cyl('azure',[0,y,z+.015*t],.055*s,.027,7,1.4,2,.004)
 band(b,'bronze',0,y,z,.176*s,.196*s,.036,22,1.5,.22,TAU-.32,.001)
}
function rose(b,g,r,y){
 // 石肋将外圈分成十二叶，玻璃分瓣镶嵌，背面另压铅筋。
 const point=(t,a)=>[t*cos(a),y+t*sin(a)]
 layer(g,'stained',[0,0,0],p=>{
  p.cyl('azure',[0,y,0],.235,.075,24,1.14,2,.007)
  around(12,(a,i)=>{
   const q=(d,w)=>point(d,a+w)
   const rim=[q(.2,-.262),q(.919,-.262),q(.924,0),q(.919,.262),q(.2,.262),q(.21,0)]
   const path=[q(.216,0),q(.47,-.23),q(.668,-.198),q(.761,0),q(.668,.198),q(.47,.23)]
   // 逆时针相邻的各段尖瓣共边，夹层不叠透明平面。
   const left=[rim[0],rim[1],q(.811,-.24),path[3],path[2],path[1],path[0]]
   const right=[path[0],path[5],path[4],path[3],q(.811,.24),rim[3],rim[4]]
   p.shape('azure',left,2,-.026,.026,0,1.31)
   p.shape('azure',right,2,-.026,.026,0,.95)
   p.shape(i%3===0?'amber':i%2?'ruby':'pearl',path,2,-.032,.032,.002,1.24)
   p.shape(i%2?'pearl':'ruby',[q(.811,-.24),rim[1],rim[2],rim[3],q(.811,.24),path[3]],2,-.03,.03,.002,1.23)
  },PI/12)
 },{type:'glass'})
 for(const s of both){
  const z=s*.048
  star(b,y,z,1)
  b.ring('iron',[0,y,z],.221,.221,.021,2,36)
  around(12,(a,i)=>{
   const q=(r,w)=>polar(0,y,z,r,a+w)
   b.tube(s>0?'salt':'lead',[q(.23,-PI/12),q(.62,-PI/12),q(.929,-PI/12)],s>0?.024:.015,7,1.23)
   const path=[q(.217,0),q(.47,-.23),q(.668,-.198),q(.761,0),q(.668,.198),q(.47,.23)]
   b.tube('iron',path,.014,5,1,{loop:true})
   for(const e of both)b.tube('lead',[q(.76,0),q(.817,e*.25)],.011,5)
   b.ring(s===1?'salt':'iron',q(.817,0),.083,.083,s===1?.021:.014,2,12,1.1)
   b.stud(q(.468,0),.025,2,'bronze',1.47,s)
  },PI/12)
 }
}
function eye(n,j,b,g){
 const [r,y,caseM,trim]=eyes[n],o=y-.028,h=n===9?12:10
 mark(g,'center',[0,y,0],Z)
 phase(g,{opening:{shape:'circle',radius:r+.095,depth:.28,center:[0,y,0]},mount:'wall'})
 if(j===1){
  band(b,caseM,0,y,.116,r,r+.163,.154,h*2,n===8?1.32:1,0,TAU,.009)
  for(const [R,w,d,m] of [[r,.022,.168,trim],[r+.137,.017,.198,trim],[r+.05,.011,.199,'bronze']])
   b.ring(m,[0,y,d],R,R,w,2,40,1.22)
  studs(b,0,y,.196,r+.092,h,.031,n===8?'iron':'bronze',PI/h)
  if(n===9)around(h,a=>b.frame(polar(0,y,.212,r+.088,a),[0,0,a],()=>{
   b.shape('slab',[[-.073,0],[0,.043],[.072,0],[0,-.043]],2,-.019,.016,.004)
   b.stud([0,0,.019],.018)
  }))
  if(n===8){
   band(b,'strap',0,y,.069,r-.018,r+.027,.05,32,.6)
   studs(b,0,y,.211,r+.092,h,.017,'lead',PI/h)
   // 三条高度矛盾的短盐线切过同一道压边，方向随装配转动。
   for(let i=0;i<3;i++){
    const radius=r+.061+.011*i
    b.tube(i===1?'agate':'pearl',arc(8,t=>polar(0,y,.196,radius+.005*sin(17*t+i),3.32+.146*i+.369*t)),.005,5,1.25)
   }
  }
 }
 if(j===2){
  if(n===9)rose(b,g,r,y)
  else{
   layer(g,'lens',[0,0,0],p=>{
    lens(p,n===7?'bull':'pearl',r+.006,y,n===7?
     [[.042,.139,1.5],[.106,.114,1.14],[.15,.076,.81],[.24,.089,1.09],[.49,.075,1.05],[.9,.052,1.06],[1,.037,.67],[1,-.044,.72],[.89,-.037,.8],[.21,.002,1],[.054,.032,1.1]]:
     [[.12,.034,1.22],[.77,.041,1.04],[.94,.062,.96],[1,.061,.75],[1,-.063,.65],[.94,-.057,.87],[.72,-.027,1.04],[.12,-.021,1.21]])
   },{type:'glass'})
   if(n===7)layer(g,'seeds',[0,0,0],q=>{
    for(const [x,v,R] of [[-.212,.24,.029],[.32,.14,.016],[-.326,-.189,.022],[-.25,.208,.009],[.09,-.31,.013],[.218,-.106,.018]]){
      q.ring('pearl',[x,y+v,.067],R,R*1.14,.004,2,9,1.48)
      q.stud([x+R*.59,y+v+R*.68,.076],R*.35,2,'pearl',1.56)
    }
   },{type:'glass'})
   b.ring('iron',[0,y,.058],r,r,.027,2,36)
   b.ring('lead',[0,y,-.048],r,r,.023,2,36)
  }
 }
 if(j===3){
  band(b,trim,0,y,-.043,r+.014,r+.097,.2,24,.93)
  band(b,caseM,0,y,-.154,r,r+.163,.076,24,1.08)
  b.ring(trim,[0,y,-.188],r+.056,r+.056,.014,2,32)
  studs(b,0,y,-.196,r+.113,h,.023,n===8?'iron':'bronze')
 }
 if(j===4){
  b.shape(caseM,rect(0,.037,1.77*o,.51,.08),1,0,.115,.013,1.07)
  b.box(trim,[0,.067,.293],[1.53*o,.078,.035],.008,.87)
  for(const s of both){
   b.shape(caseM,[[.19,.105],[.54,.105],[.54,.216],[.453,.216],[.34,.15]].map(([x,v])=>[x*o*s,v*o]),2,-.13,.19,.006)
   b.stud([s*o*.66,.07,.31],.021)
  }
  mark(g,'seat',[0,.115,.195])
 }
 if(j===5){
  band(b,trim,0,y,.225,o-.02,o+.055,.178,19,1.18,-.14,PI+.14,.006)
  b.tube('bronze',arc(30,t=>polar(0,y,.312,o+.019,-.14+t*(PI+.28))),.014,6,1.43)
  for(const s of both)b.stud([s*(o+.007),y-.108,.314],.033)
 }
 if(j===6){
  for(const e of both){
   // 挡片沿墙横移，夹轮沿上下轨平移。上、下轨避开玻璃。
   b.box(trim,[0,y+e*o,.352],[4*o+.12,.049,.04],.008)
   b.cyl('bronze',[e*(2*o+.055),y-o,.355],.048,.071,8,1.1,0)
   layer(g,'shutter.'+e,[0,y,.414],p=>{
    const R=r+.039
    for(let i=0;i<5;i++){
     const x0=R*i/5+.003,x1=R*(i+1)/5-.003
     const line=arc(3,t=>{const x=x0+(x1-x0)*t;return [e*x,Math.sqrt(R*R-x*x)]})
     p.shape(n===8?'iron':i%2?'grain':'nut',[...line,...line.toReversed().map(([x,v])=>[x,-v])],2,-.027,.027,.003,1.1,1)
    }
    for(const s of both){
     p.box(trim,[e*.115*R,s*(R+o)/2,-.011],[.064,o-R+.13,.04],.006)
     p.cyl('bronze',[e*.115*R,s*o,0],.045,.061,10,1.4,2)
     p.box(n===9?'bronze':'iron',[e*.44*R,s*R*.37,.032],[.85*R,.078,.021],.005)
     for(const t of [.1,.78])p.stud([e*R*t,s*R*.37,.045],.017)
    }
    p.tube('bronze',[[e*.12,0,.03],[e*.12,0,.102],[e*.12,.14,.102],[e*.12,.14,.03]],.014)
   },{move:[e*(o+.018),0,0],role:'shade'})
  }
  mark(g,'guide',[0,y,.414],X)
 }
 if(j===7){
  for(const s of both){
   b.box(trim,[s*(o+.06),y,0],[.121,.427,.31],.02)
   for(const e of both){
    const x=s*(o+.064)
    b.beam(trim,[x,y, .135],[x,y+e*o,.335],.057,.06,.004)
    b.box(caseM,[x,y+e*o,.23],[.111,.13,.207],.008)
    b.stud([x,y+e*.136,.166],.027)
   }
   b.ring('bronze',[s*(o+.064),y,.21],.057,.075,.014,0,12)
  }
 }
 if(j===8){
  band(b,n===7?'grain':trim,0,y,-.212,r-.004,r+.117,.051,h*2,1.17)
  for(const R of [r+.015,r+.105])b.ring('bronze',[0,y,-.24],R,R,.011,2,40,1.4)
  around(h,a=>{
   b.frame(polar(0,y,-.245,r+.058,a),[0,0,a],()=>{
    b.shape(caseM,[[0,-.095],[.038,0],[0,.095],[-.038,0]],2,-.013,.005,.003,1.36)
    b.stud([0,0,-.014],.017,2,'bronze',1.7,-1)
   })
  })
 }
}


// 地窖窗沿斜井法向装入，留三处贯通的排水槽。
function square(b,m,w,h,t,z,d,k=1){
 for(const e of both){
  b.box(m,[0,e*(h+t)/2,z],[w+2*t,t,d],.009,k)
  b.box(m,[e*(w+t)/2,0,z],[t,h,d],.009,k)
 }
}
function cellar(j,b,g){
 const O=[0,.51,0],rot=[-.68,0,0],normal=[0,sin(.68),cos(.68)]
 mark(g,'center',O,normal)
 phase(g,{opening:{width:1.71,height:.96,depth:.28,tilt:-.68},mount:'well'})
 b.frame(O,rot,()=>{
  if(j===1){
   square(b,'slab',1.5,.74,.125,.105,.18,1.22)
   square(b,'iron',1.48,.72,.049,.209,.044)
   for(const e of both){
    if(e===1)seq(9,i=>b.box('iron',[(i-4)*.171,0,.264],[.031,.84,.058],.005,1.19))
    b.box('zinc',[0,e*.21,.307],[1.61,.044,.031],.005)
    seq(9,i=>b.stud([(i-4)*.171,e*.21,.327],.015,2,i%3?'lead':'bronze'))
   }
  }
  if(j===2){
   layer(g,'well.glass',O,p=>{
    for(const e of both)p.box('bull',[e*.375,0,0],[.744,.754,.053],.006,1.03)
   },{type:'glass',rotation:rot})
   b.box('lead',[0,0,0],[.042,.76,.092],.006)
  }
  if(j===3){square(b,'nut',1.49,.73,.106,-.064,.21);square(b,'slab',1.5,.74,.154,-.172,.072)}
  if(j===4){
   for(const e of both){
    b.box('flag',[e*.949,0,.134],[.168,1.126,.35],.018)
    b.stud([e*.947,-.364,.319],.041)
    for(const x of [.213,.682])b.box('flag',[e*x,-.544,.131],[.368,.106,.33],.01,1.28)
   }
   b.box('iron',[0,-.598,.118],[1.73,.036,.344],.006)
  }
  if(j===5){
   b.shape('zinc',[[-1.07,.16],[1.07,.16],[1,.42],[-1,.42]],1,.493,.53,.006)
   b.box('iron',[0,.482,.412],[2.02,.077,.032],.005)
   for(const s of both)b.box('bronze',[s*.886,.48,.419],[.069,.105,.041],.005,1.26)
  }
  if(j===6)for(const e of both){b.box('iron',[e*.804,.426,-.269],[.044,1.74,.061],.004);b.box('bronze',[e*.805,1.284,-.285],[.078,.058,.109],.004)}
  if(j===7)for(const e of both){
   b.shape('iron',[[-.4,-.068],[.432,-.105],[.432,.287],[.32,.287],[-.36,.065]],0,e*.991-.043,e*.991+.043,.006)
   for(const v of [-.28,.35])b.stud([e*1.034,v,0],.037,0,'bronze',1.64,e)
  }
  if(j===8){square(b,'grain',1.46,.715,.122,-.206,.071);square(b,'bronze',1.462,.716,.021,-.249,.022,1.33)}
 })
 if(j===6)layer(g,'guide',O,(_,slide)=>{
  layer(slide,'grille.blind',[0,0,-.311],p=>{
   seq(6,i=>p.box('nut',[0,(i-2.5)*.133,0],[1.63,.13,.049],.004,1.11))
   for(const e of both)p.box('iron',[e*.52,0,-.034],[.066,.8,.018],.004)
   p.ring('bronze',[0,-.32,-.079],.06,.041,.011,1,12,1.5)
  },{move:[0,.847,0],role:'shade'})
 },{rotation:rot})
}
function dome(j,b,g){
 const O=[0,.17,0],point=(a,r,z)=>[r*cos(a),.17+.83*r*sin(a),z]
 phase(g,{opening:{width:1.82,depth:1.94,thickness:.26},mount:'roof'})
 mark(g,'center',O,Y)
 if(j===1){
  for(const e of both){
   b.box('nut',[e*.95,.096,0],[.152,.165,2.25],.014,1.26)
   b.box('zinc',[0,.088,e*1.042],[1.79,.17,.14],.012)
   for(const x of [-.82,0,.82])b.stud([x,.103,e*1.118],.026,2,'bronze',1.42,e)
  }
  seq(5,i=>{
   const z=(i-2)*.52
   b.tube('iron',arc(24,t=>point(t*PI,.91,z)),.044,8,1.15)
   b.tube('bronze',arc(24,t=>point(t*PI,.945,z)),.015,6,1.34)
   for(const e of both)b.box('bronze',[e*.92,.213,z],[.094,.091,.101],.006,1.31)
  })
  seq(5,i=>{const [x,y]=point((i+1)*PI/6,.908,0);b.box('lead',[x,y,0],[.036,.039,2.137],.006)})
 }
 if(j===2){
  layer(g,'vault',[0,0,0],p=>{
   for(const s of both){
    p.grid('pearl',30,6,(u,v)=>point(u*PI,.891+s*.014,(v-.5)*2.08),(u)=>[s*cos(u*PI),s*sin(u*PI),0],1.04)
    p.shape('bull',arc(24,t=>[.89*cos(PI*t),.17+.739*sin(PI*t)]),2,s*1.038-.017,s*1.038+.017,0,1.06)
    p.box('pearl',[s*.891,.172,0],[.032,.024,2.07],0)
   }
  },{type:'glass'})
  for(const s of both){
   for(const a of [1,2,3,4,5])b.beam('iron',[0,.17,s*1.054],point(a*PI/6,.9,s*1.054),.027,.036,.003)
   b.cyl('bronze',[0,.182,s*1.055],.111,.097,12,1.32,2,.008)
  }
 }
 if(j===3)for(const s of both){
  b.box('slab',[s*.93,-.13,0],[.094,.26,2.123],.008)
  b.box('slab',[0,-.13,s*1.017],[1.775,.26,.099],.007)
  b.box('salt',[s*.95,-.259,0],[.19,.077,2.241],.011)
 }
 if(j===4)for(const s of both){
  for(const x of [1.046,1.195])b.box('zinc',[s*x,.118,0],[.024,.118,2.364],.004)
  b.box('iron',[s*1.12,.061,0],[.172,.02,2.364],.003)
  b.tube('bronze',[[s*1.12,.093,1.169],[s*1.12,.059,1.249],[s*1.12,-.076,1.262]],.053,9,.93,{caps:false})
 }
 if(j===5)for(const s of both){
  b.box('bronze',[0,.04,1.143*s],[2.377,.05,.134],.009,1.23)
  b.tube('zinc',arc(24,t=>point(t*PI,.932,s*1.098)),.03,7,1.42)
  if(s===1)b.box('iron',[0,.963,0],[.115,.066,2.423],.008)
 }
 if(j===6){
  for(const e of both)b.box('lead',[e*.847,-.07,0],[.056,.06,2.05],.005)
  for(const e of both)seq(5,i=>{
   layer(g,'blind.'+e+'.'+i,[0,-.03-i*.027,(.097+i*.194)*e],p=>{
    p.box('oil',[0,0,0],[1.72,.02,.204],.003,1.37)
    p.box('hem',[0,-.012,e*.08],[1.727,.006,.027],0)
   },{move:[0,0,e*(4-i)*.194],role:'shade'})
  })
 }
 if(j===7)for(const e of both)for(const s of both){
  b.shape('iron',[[.96,-.185],[.96,.063],[1.217,.063],[1.217,.009],[1.035,-.172]].map(([x,y])=>[x*e,y]),2,s*.789-.066,s*.789+.066,.009)
  b.stud([e*1.04,-.086,s*.858],.029,2,'bronze',1.31,s)
 }
 if(j===8)for(const e of both){
  b.box('grain',[0,-.256,e*1.02],[1.74,.099,.158],.009)
  b.box('bronze',[.85*e,-.273,0],[.037,.081,2.017],.006)
  for(const s of both)b.stud([e*.761,-.314,s*1.02],.031,1,'bronze',1.53,-1)
 }
}


// 翻板与上遮棚不能等速，开启时上棚先行，收起时最后合拢。
function market(j,b,g){
 const hinge=[0,.16,.206],H=1.065
 mark(g,'center',[0,.866,0],Z)
 phase(g,{opening:{width:2.06,height:1.634,depth:.28},mount:'stall'})
 if(j===1){
  b.frame([0,.866,0],[],()=>square(b,'grain',1.92,1.49,.121,.09,.19,1.2))
  b.box('nut',[0,1.283,.074],[1.99,.094,.229],.011)
  for(const e of both){
   for(const h of [.183,1.284,1.607]){
    b.box('iron',[1.014*e,h,.19],[.14,.107,.04],.006)
    b.stud([1.014*e,h,.212],.026)
   }
   b.cyl('bronze',[e*.941,.16,.206],.047,.101,10,1.32,0,.004)
  }
 }
 if(j===2){
  layer(g,'transom',[0,1.473,.066],p=>seq(8,i=>p.box(i%3===1?'azure':'amber',[(i-3.5)*.24,0,0],[.236,.287,.059],.007,1.18)),{type:'glass'})
  seq(7,i=>b.box('lead',[(i-3)*.24,1.473,.066],[.024,.29,.096],.004))
  seq(4,i=>{
   b.beam('bronze',[(i-2)*.48,1.353,.126],[(i-1.5)*.48,1.59,.126],.018,.024)
   b.beam('bronze',[(i-1.5)*.48,1.59,.126],[(i-1)*.48,1.353,.126],.018,.024)
  })
 }
 if(j===3){
  b.frame([0,.866,0],[],()=>square(b,'nut',1.919,1.49,.117,-.081,.163,1.2))
  for(const e of both)b.box('bronze',[e*.976,.71,-.168],[.024,1.21,.022],.002)
 }
 if(j===4){
  mark(g,'hinge',hinge,X)
  const flap=layer(g,'counter',hinge,(p,m)=>{
   seq(6,i=>p.box('grain',[0,(i+.5)*H/6,0],[1.81,H/6-.002,.067],.004,.91+.13*(i%3)))
   for(const e of both){
    p.box('nut',[e*.797,H/2,.045],[.094,H,.028],.005)
    p.cyl('iron',[e*.824,0,0],.044,.172,10,1,0)
    for(const v of [.166,H-.151])p.stud([e*.797,v,.066],.023)
    p.box('bronze',[e*.89,.545,-.034],[.022,1.02,.011],.002)
   }
   p.box('bronze',[0,H-.017,0],[1.807,.039,.074],.004,1.26)
   mark(m,'goods',[0,.54,-.034],[0,0,-1])
  },{turn:[PI/2,0,0],delay:.4,rush:1/.6})
  for(const s of both){
   const base=[s*.924,1.003,.111]
   link(g,'stay.'+s,base,hinge,[s*.924,.717,0])
   b.cyl('bronze',base,.047,.081,9,1.4,0)
   const k=layer(flap,'ear.'+s,[s*.914,.717,0],p=>p.cyl('iron',[0,0,0],.036,.052,10,1.36,0))
   mark(k,'pin.'+s,[s*.01,0,0],mul(X,s))
  }
 }
 if(j===5){
  b.beam('nut',[-1.215,1.73,.218],[1.215,1.73,.218],.094,.266,.012)
  b.box('zinc',[0,1.701,.351],[2.41,.092,.037],.008)
  for(const e of both)b.stud([e*1.126,1.712,.37],.026)
 }
 if(j===6){
  const pivot=[0,1.635,.39]
  mark(g,'hinge',pivot,X)
  layer(g,'awning',pivot,p=>{
   seq(11,i=>{
    const x=(i-5)*.212,m=i%2?'madder':'flax'
    p.box(m,[x,-.796,0],[.211,1.57,.047],.005)
    p.shape(m,[[x-.105,-1.55],[x+.105,-1.55],[x+.105,-1.629],[x,-1.68],[x-.105,-1.629]],2,-.023,.023,.004)
   })
   p.cyl('bronze',[0,0,0],.041,2.445,10,1.26,0)
   for(const e of both)p.box('nut',[e*1.116,-.776,-.038],[.066,1.56,.052],.004)
  },{turn:[-PI*.47,0,0],role:'shade',rush:2})
 }
 if(j===7)for(const e of both){
  const x=e*1.194
  b.shape('iron',[[-.046,1.142],[-.046,1.727],[.413,1.727],[.427,1.58],[.348,1.524],[.05,1.142]],0,x-.048,x+.048,.009)
  b.cyl('bronze',[x,1.635,.39],.072,.122,10,1.23,0,.006)
  b.beam('nut',[x,1.36,.068],[1.036*e,1.42,.077],.108,.152,.009)
 }
 if(j===8){
  b.frame([0,.866,0],[],()=>square(b,'grain',1.946,1.512,.114,-.194,.056,1.25))
  for(const s of both){
   b.box('bronze',[0,.866+s*.81,-.227],[2.166,.037,.014],.003,1.42)
   for(const t of both)b.stud([s*1.022,.866+.813*t,-.239],.026,2,'iron',1.42,-1)
  }
 }
}
export const westY=5.63
function abbey(j,b,g){
 mark(g,'gate',[0,0,0],Z); mark(g,'rose',[0,westY,0],Z)
 phase(g,{mount:'west',reference:['WAY-09 v1','WIN-09A v1']})
 if(j===1){
  band(b,'slab',0,westY,0,1.024,1.49,.28,28,1.06,0,TAU,.012)
  band(b,'salt',0,westY,.166,1.177,1.406,.181,28,1,0,TAU,.013)
  for(const R of [1.195,1.388,1.471])b.ring(R===1.388?'bronze':'slab',[0,westY,.255],R,R,.029,2,56,1.28)
  around(14,a=>{
   b.frame(polar(0,westY,.261,1.297,a),[0,0,a],()=>{
    b.shape('flag',[[-.081,0],[0,-.168],[.081,0],[0,.168]],2,-.018,.021,.009)
    b.stud([0,0,.023],.029)
   })
  })
  for(const s of both)b.box('slab',[s*1.42,westY,0],[.238,.426,.318],.029)
 }
 if(j===2){
  // 横梁顶为 2.76。外券前移作包口，竖向精确对接已验内衬。
  for(const s of both){
   seq(7,i=>b.box(i%2?'flag':'slab',[s*1.235,(i+.5)*2.22/7,0],[.336,.318,.469],.016,1.13))
   for(let k=0;k<3;k++){
    const z=.293-k*.079,R=.705+.151*k
    const a=t=>[s*R*(1-.35*t-.65*t*t),2.22+(1.04+.18*k)*t,z]
    seq(8,i=>{let p=a(i/8),q=a((i+1)/8);b.beam(k===1?'slab':'salt',p,q,.15,.139,.009,k===0?.98:1.09)})
    b.tube(k===1?'bronze':'flag',arc(12,t=>plus(a(t),[0,0,.072])),.026,8,1.44)
   }
  }
  b.shape('salt',[[-.137,3.61],[.137,3.61],[.08,3.304],[0,3.201],[-.08,3.304]],2,.094,.38,.014)
  b.stud([0,3.47,.39],.048)
 }
 if(j===3){
  for(const s of both){
   const p=[1.622*s,2.695,.135],q=[0,4.123,.135]
   b.beam('slab',p,q,.23,.432,.021,1.2)
   b.beam('salt',plus(p,[0,.096,0]),plus(q,[0,.096,0]),.11,.489,.014)
   b.beam('bronze',plus(p,[0,.009,.225]),plus(q,[0,.009,.225]),.038,.026,.004,1.2)
   b.shape('flag',[[1.49,2.72],[.001,2.72],[.001,4.1]].map(([x,y])=>[s*x,y]),2,-.093,.086,.011)
  }
  b.box('slab',[0,4.111,0],[.56,.187,.251],.019)
  b.shape('salt',[[0,4.372],[.128,4.049],[0,3.902],[-.128,4.049]],2,-.12,.408,.016)
  b.ring('bronze',[0,4.069,.433],.061,.061,.019,2,10,1.43)
 }
 if(j===4){
  // 单柱左右复用，柱底对门中心的横向偏移由装配器给定。
  b.box('slab',[0,.133,0],[.37,.266,.38],.027,1.03)
  b.lathe('salt',[0,0,0],[[.253,.188],[.324,.188],[.36,.118],[.51,.093],[2.15,.094],[2.193,.14],[2.256,.153],[2.366,.133],[2.489,.198],[2.638,.2]],10,1.11)
  for(const s of both){
   b.tube(s===1?'slab':'salt',arc(44,t=>[s*.094*cos(t*PI*7),.424+1.79*t,s*.094*sin(t*PI*7)]),.033,7,1.19)
   b.ring('bronze',[0,s>0?2.22:.397,0],.139,.139,.021,1,16,1.33)
  }
  b.box('flag',[0,2.651,0],[.42,.128,.421],.015,1.3)
 }
}
export function windowPart(id,opt={}){
 const [,code,k]=id.split('_'),n=parseInt(code),j=Number(k)+(code.endsWith('B')?4:0)
 return component(id,(b,g)=>{
   if(id.startsWith('ABB'))return abbey(j,b,g)
   if(n<10)eye(n,j,b,g)
   if(n===10)cellar(j,b,g)
   if(n===11)dome(j,b,g)
   if(n===12)market(j,b,g)
 },opt)
}
export function windowSet(n,opt={}){
 const g=group('WIN-'+n),code='WIN_'+String(n).padStart(2,'0')
 for(const suffix of opt.baseOnly?['A']:['A','B'])seq(4,i=>g.add(windowPart(code+suffix+'_'+(i+1),{open:1,...opt})))
 return g
}
export function west(door,opt={}){
 const g=group('ABB-06')
 if(door)place(g,door,0,0,0,PI)
 place(g,windowSet(9,{baseOnly:true,...opt}),0,westY-eyes[9][1],0)
 for(const j of [1,2,3])g.add(windowPart('ABB_06_'+j))
 for(const s of both)place(g,windowPart('ABB_06_4'),1.199*s,0,.372)
 return g
}

