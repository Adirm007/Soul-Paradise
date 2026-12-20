// 工坊通用木作、车削、软料、器具。全部工序用同一世界比例，支撑面上留抓取余量。
import {T,component,layer,phase,mark,seq,arc,around,rail,octet,bulb,both,PI,TAU,X,Y,Z,sin,cos,rect,plus,mul,minus} from './kit.mjs'
export * from './kit.mjs'
export function table(b,w,d,h,{m='grain',shelf=false,stock=.095,trim='nut',legs=true}={}){
 const t=Math.min(.084,h*.22),count=Math.max(2,Math.ceil(d/.245)),y=h-t
 seq(count,i=>b.box(m,[0,h-t/2,d*((i+.5)/count-.5)],[w,t,d/count-.002],.005,.93+.085*(i%3),0))
 if(!legs)return
 const a=w/2-.09,c=d/2-.078
 for(const e of both){
  b.box(trim,[0,y-.054,e*c],[2*a,.094,.043],.006,1.31)
  b.box(trim,[a*e,y-.054,0],[.053,.096,2*c],.004,1.21)
  for(const f of both){
   const x=e*a,z=c*f
   b.box(trim,[x,y*.5,z],[stock,y,stock],.009,1.45)
   b.box('iron',[x,.055,z],[stock+.012,.055,stock+.011],.004)
   b.stud([x,y-.058,z+stock*.51*f],.019,2,'bronze',1.42,f)
  }
  b.box(m,[e*a,h*.28,0],[stock*.71,.067,2*c],.004)
 }
 if(shelf)b.box('walk',[0,h*.28+.054,0],[w-.094,.057,d-.213],.007,1.12)
 else b.box('nut',[0,h*.28,0],[w-.175,.071,.064],.005,1.33)
}
export function trestle(b,w,d,y,r=.091){
 for(const e of both){
  const x=e*w/2
  b.box('nut',[x,y/2,0],[r,y,r],.007,1.26)
  b.box('grain',[x,.05,0],[r+.028,.1,d],.009)
  for(const s of both)b.beam('grain',[x,.109,s*(d*.5-.048)],[x,.441,0],.061,.061,.004,1.13,X)
  b.stud([x,y-.062,r*.54],.021)
 }
 b.box('nut',[0,.2,0],[w,.073,.063],.006,1.42)
}
export function handle(b,a,c,r=.021,m='grain'){
 rail(b,m,a,c,r,9,1.32)
 for(const s of [.06,.89])rail(b,'bronze',a.map((v,i)=>v+(c[i]-v)*s),a.map((v,i)=>v+(c[i]-v)*(s+.055)),r*1.12,9,1.2)
}
export function bob(b,x,y,z,r,len,m,dir=0){
 b.cyl('grain',[x,y,z],r*.31,len+.051,9,1.31,dir)
 b.cyl(m,[x,y,z],r,len-.019,16,1.19,dir,.007)
 for(const e of both){
  const a=plus([x,y,z],mul([X,Y,Z][dir],e*len/2))
  b.cyl('nut',a,r*1.17,.018,12,1.48,dir,.003)
  for(let j=1;j<=2;j++)b.cyl(m,minus(a,mul([X,Y,Z][dir],e*(.015+j*.008))),r*1.017,.004,12,1.32,dir)
 }
}
export function treadle(b,g,p,r,spokes=9,m='grain'){
 layer(g,'flywheel',p,q=>{
  q.ring(m,[0,0,0],r,r,r*.079,2,36,1.22)
  q.ring('bronze',[0,0,.014],r*.919,r*.919,.009,2,36,1.26)
  around(spokes,a=>{
   const x=r*cos(a),y=r*sin(a)
   rail(q,m,[.08*x,.08*y,0],[x,y,0],r*.039,6,1.21)
   rail(q,'bronze',[.69*x,.69*y,0],[.78*x,.78*y,0],r*.055,7,1.34)
   q.stud([x,y,.024],.012)
  })
  q.cyl('nut',[0,0,0],r*.217,.137,10,1.42,2,.004)
  octet(q,[0,0,.092],.044)
 },{turn:[0,0,TAU]})
}
export function tub(b,g,r,h,m='grain',fluid='dye'){
 const n=16
 b.lathe(m,[0,0,0],[[0,.84*r],[.1*h,.881*r],[h,r],[h,r-.052],[h*.89,r-.062],[.07*h,r*.76]],n,1.08,{caps:false})
 b.cyl('nut',[0,.041,0],r*.84,.081,n)
 for(const f of [.12,.74,.934])b.ring('iron',[0,h*f,0],r*(.879+.13*f),r*(.879+.13*f),.028,1,n,1.27)
 // 顶部铁箍用中空截面，避免封住液面。
 for(const e of both){
  b.box('nut',[r*e,h*.721,0],[.085,.153,.174],.011,1.46)
  b.ring('bronze',[r*e*1.089,h*.631,0],.091,.09,.015,0,12,1.43)
 }
 if(fluid)layer(g,'bath',[0,h*.826,0],q=>{
   q.cyl(fluid,[0,0,0],r*.934,.025,24,1.15)
   for(const f of [.25,.31,.58])q.tube(fluid,arc(10,t=>[cos(t*PI+f*8)*f*r,.014,sin(t*PI+f*8)*f*r*.85]),.005,5,1.71)
 },{role:'liquid'})
}
export function trough(b,w,d,h,m='slab',water='liquid'){
 for(const e of both){
  b.box(m,[0,h*.51,e*(d/2-.056)],[w,h*.938,.11],.017,1.21)
  b.box(m,[e*(w/2-.059),h*.51,0],[.114,h*.937,d-.218],.011,1.11)
  b.box(m==='slab'?'flag':'nut',[0,h-.032,e*(d/2-.056)],[w+.048,.092,.14],.012,1.25)
  for(const f of both)b.box('iron',[e*(w/2-.097),h*.515,f*(d/2-.03)],[.069,h*.789,.103],.006)
 }
 b.box('flag',[0,h*.13,0],[w*.982,h*.26,d*.971],.016)
 if(water)b.box(water,[0,h*.74,0],[w-.212,.035,d-.222],.004,1.16)
 b.cyl('bronze',[w*.331,h*.245,d*.51],.061,.087,10,1.3,2,.005)
 b.cyl('iron',[w*.331,h*.245,d*.51+.044],.034,.012,9,.53,2)
}
export function rollers(b,g,w,y,wet=false){
 trestle(b,w,.713,y+.28)
 for(const e of both){
  const x=e*w/2
  b.box('iron',[x,y+.06,0],[.131,.379,.128],.007)
  b.cyl('bronze',[x,y+.293,0],.026,.166,9)
  b.cyl('iron',[x,y+.379,0],.019,.174,8,1,0)
 }
 for(const v of [0,1]){
  const h=y+v*.206
  layer(g,'roll.'+v,[0,h,0],p=>{
   p.cyl(wet?'birch':'grain',[0,0,0],.098,w-.076,12,1.14,0,.006)
   p.cyl('iron',[0,0,0],.032,w+.226,9,1,0)
   for(const e of both)p.cyl('bronze',[e*(w/2-.087),0,0],.104,.049,12,1.32,0)
   if(v===1){
    p.box('iron',[w*.5+.123,-.11,0],[.048,.277,.041],.004)
    p.cyl('nut',[w*.5+.207,-.215,0],.035,.177,9,1.45,0,.004)
   }
  },{turn:[v?-TAU:TAU,0,0]})
 }
 b.box('grain',[0,y+.018,.244],[w-.093,.052,.34],.006,1.18)
}
export function fabric(b,m,w,d,h,x=0,y=0,z=0,k=1){
 b.shape(m,rect(x,z,w,d,.027),1,y,y+h,.007,k)
 for(const e of both)b.box(m,[x+e*(w/2-.025),y+h,z],[.016,.004,d-.042],.001,k*1.28)
 b.box('hem',[x,y+h+.001,z+d*.375],[w-.032,.004,.016],0,k)
 b.box('flax',[x,y+h+.001,z+d*.315],[w-.033,.004,.009],0,k*1.11)
}
export function twists(b,a,c,r,turns,loose=false){
 const dist=minus(c,a),dir=unit3(dist)
 let Y1=unit3(new T.Vector3(...dir).cross(new T.Vector3(...(Math.abs(dir[1])>.9?Z:Y))).toArray())
 const Z1=new T.Vector3(...dir).cross(new T.Vector3(...Y1)).toArray()
 around(3,(angle,i)=>{
  const path=arc(Math.ceil(turns*9),v=>{
   const u=angle+turns*v*TAU,d=r*(loose?1+v*1.8:.52)
   return plus(plus(a,mul(dist,v)),plus(mul(Y1,d*cos(u)),mul(Z1,d*sin(u))))
  })
  b.tube('cord',path,r*.504,5,[.72,1.27,.91][i])
 })
}
function unit3(a){return mul(a,1/Math.hypot(...a))}
export function rack(b,x,y,z,d,w,h,m='grain'){
 b.box(m,[x,y+.022,z],[w,.044,d],.005)
 for(const e of both){
  b.box(m,[x+e*(w/2-.018),y+h*.5,z],[.035,h,d],.004,1.16)
  b.box(m,[x,y+h*.5,z+e*(d/2-.018)],[w-.068,h,.035],.004,1.18)
 }
}
export function spiral(b,m,p,r,h,n,wire){
 b.tube(m,arc(n*10,t=>[p[0]+r*cos(t*TAU*n),p[1]+h*t,p[2]+r*sin(t*TAU*n)]),wire,6,1.23)
}
export function press(b,g,w,d,type){
 const isPrint=type==='print',H=isPrint?2.14:1.347,y=isPrint?.843:.581,depth=isPrint?.113:.06
 mark(g,'paper',[0,y+.049,0],Y);mark(g,'travel',[0,y+.049,d*.24],Z)
 table(b,w,d,y,{shelf:true})
 for(const e of both){
  const x=e*(w/2-.094)
  b.box('nut',[x,(y+H)/2,0],[.119,H-y,.174],.011,1.4)
  for(const h of [y+.082,H-.144]){
   b.box('iron',[x,h,0],[.137,.091,.183],.006)
   octet(b,[x,h,.094],.029)
  }
  b.box('bronze',[x*.847,y+.014,0],[.029,.024,d-.031],.004,1.31)
 }
 b.box('grain',[0,H-.049,0],[w+.06,.159,.19],.014,1.25)
 b.cyl('bronze',[0,H+.033,0],.119,.071,10,1.33)
 layer(g,'platen',[0,y+.07,0],p=>{
  p.box('iron',[0,.021,0],[w*.66,.042,d*.617],.005)
  p.box('grain',[0,.048+depth/2,0],[w*.68,depth,d*.617],.007,1.22)
  p.cyl('iron',[0,.068+depth,0],.102,.047,10,1.18)
 },{move:[0,isPrint?.48:.211,0]})
 layer(g,'screw',[0,y+.134+depth,0],p=>{
  const len=H-y-depth+.107
  p.cyl('iron',[0,len/2,0],.054,len,10)
  spiral(p,'zinc',[0,.039,0],.055,len-.091,isPrint?16:9,.012)
  p.cyl('bronze',[0,len+.018,0],.079,.114,10,1.17)
  handle(p,[-w*.39,len+.025,0],[w*.39,len+.025,0],.027)
 },{move:[0,isPrint?.48:.211,0],turn:[0,TAU*3,0]})
 layer(g,'feed',[0,y+.026,0],p=>{
  p.box('walk',[0,.011,0],[w*.707,.025,d*.673],.005)
  p.box('bronze',[0,.018,d*.343],[.199,.028,.018],.003)
 },{move:[0,0,d*.24]})
}
export function shopPart(id,list,opt={}){
 const [,ticket,i]=id.split('_'),idx=((+ticket-1)%3)*4+Number(i)-1
 return component(id,(b,g)=>{
  const [name,h,build]=list[idx]
  build(b,g)
  // 原点为静止支撑面的中心，实测时把所有活动子级纳入母件。
  phase(g,{name,kind:idx<4?'station':idx<8?'tool':'supply',dock:h})
 },opt)
}

