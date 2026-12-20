// 料架、器口和受力节点。每块板有独立端面，U 型剖面不封空心。
import {T,PI,cos,sin,tau,seq,rand,around,arr,sides,O,X,Y,Z,RX,RZ,mul,add,radial,curve,mix} from './core.mjs'
export * from './core.mjs'
export function disc(s,m,x,y,z,r,h,axis='y',n=16,b=0,r2=r){
  s.pose([x,y,z],axis==='y'?O:axis==='x'?RZ:RX,u=>u.cyl(m,0,0,0,r,h,n,r2,b))
}
export function hoop(s,m,x,y,z,r,t,axis='y',n=20,k=6){
  s.pose([x,y,z],axis==='y'?O:axis==='x'?RZ:RX,u=>u.ring(m,0,0,0,r,t,n,k))
}
export function sleeve(s,m,x,y,z,r,h,th,axis='y',n=20){
  s.pose([x,y,z],axis==='y'?O:axis==='x'?RZ:RX,u=>u.lathe(0,0,0,
    [[r-th,-h/2,m,.78],[r,-h/2,m],[r,h/2,m,1.21],[r-th,h/2,m,.54],[r-th,-h/2]],n,{flat:n<12}))
}
export function jewel(s,x,y,z,r=.025,m='brass',axis='z'){
  disc(s,m,x,y,z,r,r*.56,axis,7,r*.12,r*.83)
}
export function leafTip(s,m,a,b,w,th=.012){
  const v=new T.Vector3(...b).sub(new T.Vector3(...a)),d=v.length()
  s.pose(a,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()),u=>{
    u.lathe(0,0,0,[[0,0,m],[w,.39*d],[w*.61,.66*d],[0,d]],6,{flat:true})
  },[1,1,th/w])
}
// 非凸轮廓统一三角化。顶底各自展开，侧条走周长。
export function cut(s,m,pts,y,h,edge=m){
  const indices=T.ShapeUtils.triangulateShape(pts.map(p=>new T.Vector2(...p)),[])
  const up=pts.map(([x,z])=>[x,y+h/2,z]), dn=pts.map(([x,z])=>[x,y-h/2,z])
  for(const ids of indices){
    const uv=ids.map(i=>pts[i].map(v=>.5+v*.75))
    s.face(m,ids.map(i=>up[i]),Y,uv);s.face(m,ids.map(i=>dn[i]),[0,-1,0],uv,.78)
  }
  const sign=Math.sign(pts.reduce((a,[x,z],i)=>{const [u,v]=pts[(i+1)%pts.length];return a+x*v-z*u},0))
  for(let i=0;i<pts.length;i++){
    const j=(i+1)%pts.length,dx=pts[j][0]-pts[i][0],dz=pts[j][1]-pts[i][1]
    s.face(edge,[up[i],up[j],dn[j],dn[i]],[sign*dz,0,-sign*dx],null,.87)
  }
}
export function panel(s,m,xy,z,d,edge=m){
  s.pose([0,0,z],RX,u=>cut(u,m,xy.map(([x,y])=>[x,-y]),0,d,edge))
}
export function dish(s,m,x,y,z,r,h,inside=m,n=24){
  const b=Math.min(h*.25,r*.085)
  s.lathe(x,y,z,[[0,.08*h,m],[.38*r,.08*h],[.42*r,0],[.55*r,0],[.59*r,.15*h],
   [.7*r,.21*h],[.85*r,.41*h],[r,.91*h,inside,1.25],[.985*r,h],[r-b,h,inside,.72],
   [.83*r,.53*h],[.65*r,.37*h],[.49*r,.28*h,inside,.83],[0,.28*h]],n)
}
export function pot(s,m,x,y,z,r,h,inside=m,n=18){
  s.lathe(x,y,z,[[0,0,m],[r*.68,0],[r*.72,.07*h],[r*.85,.12*h],[r,.49*h],[r*.91,.81*h],
  [r*.79,.91*h],[r*.87,.94*h,m,1.21],[r*.85,h,inside],[r*.74,h,inside,.78],[r*.7,.91*h],[r*.82,.78*h],[r*.9,.47*h],[r*.76,.2*h,inside,.63],[r*.56,.13*h],[0,.13*h]],n)
}
export function bail(s,m,x,y,z,r,h,t){
  s.tube(m,seq(11,(i)=>[x-r*cos(i*PI/10),y+h*sin(i*PI/10),z]),t,7)
}
export function handle(s,m,x,y,z,r,h,t,side=1){
  s.tube(m,curve([[x,y-h*.46,z],[x+side*r*.61,y-h*.34,z],[x+side*r,y+h*.08,z],[x+side*r*.77,y+.48*h,z],[x,y+h*.46,z]],9),t,7)
}
export function planks(s,x,y,z,w,h,d,n,m='board',gap=.005){
  for(let i=0;i<n;i++)s.box(m,x,y,z-d*.5+(i+.5)*d/n,w,h,d/n-gap,Math.min(.008,h*.24),0,.81+.36*rand(i+7))
}
export function frame(s,x,y,z,w,h,d,t,m='board',base=true){
  for(const a of sides){
    s.box(m,x+a*(w-t)/2,y+h/2,z,t,h,d,.004)
    s.box(m,x,y+h/2,z+a*(d-t)/2,w-2*t,h,t,.004)
  }
  if(base)s.box(m,x,y+t/2,z,w-2*t,t,d-2*t,.003)
}
export function band(s,m,x,y,z,w,d,h=.026,t=.018){
  frame(s,x,y-h/2,z,w,h,d,t,m,false)
}
export function arch(s,x,y,z,w,h,r=.03,m='fer',peak=.28){
  const p=[[w*.5,0],[w*.5,h-peak],[w*.45,h-peak*.66],[w*.28,h-peak*.33],[0,h]]
  const pts=p.map(([a,b])=>[x-a,y+b,z]).concat(p.slice(0,-1).reverse().map(([a,b])=>[x+a,y+b,z]))
  s.tube(m,pts,r,7)
}
export function coronet(s,x,y,z,r,m='brass'){
  hoop(s,m,x,y,z,r,.082*r,'z',14,5)
  for(let i=0;i<4;i++){
    const a=i*PI/2
    leafTip(s,m,[x,y,z],[x+cos(a)*r*.93,y+sin(a)*r*.93,z+.006],r*.2,r*.076)
  }
  jewel(s,x,y,z+.006,r*.2,'cu')
}
export function bench(s,w=1.6,d=.83,h=.83,mode=0,m='board'){
  const t=Math.min(w*.085,d*.157,.127),lx=w/2-t,rz=d/2-t*.93
  const iron=mode===1,slab=mode===2,M=iron?'fer':m
  for(const e of sides){
    for(const f of sides){
      const x=e*lx,z=f*rz
      s.box(M,x,h*.47,z,t,h*.94,t,.012,1)
      s.box(iron?'black':'aged',x,.043,z,t+.031,.086,t+.031,.007)
      s.box(iron?'age':'fer',x,.099,z,t+.015,.034,t+.015,.003)
      s.box('fer',x,h-.218,z,t+.015,.078,t+.013,.004)
      jewel(s,x,h-.218,z+f*(t/2+.009),.016,'cu')
      if(w>.88)s.beam(M,[x,h-.34,z],[x-e*.227,h-.112,z],t*.58,t*.71)
    }
    s.box(M,e*lx,.19,0,t*.67,.096,2*rz+t+.032,.008,2)
    s.box(M,0,h-.139,e*rz,2*lx-t,.118,t*.79,.006)
    s.box(M,lx*e,h-.14,0,t*.78,.11,rz*2-t,.006)
    if(mode===3){
      s.lathe(e*(w*.5-.045),h,-d*.5+.047,[[0,0,'aged'],[.046,0],[.046,.057,'cu'],[.033,.074],[0,.121]],8)
    }
  }
  s.box(M,0,.195,0,lx*2+t+.041,.106,t*.66,.006,0)
  if(iron||slab)s.box(iron?'iron':'slate',0,h-.057,0,w,.114,d,.016)
  else planks(s,0,h-.056,0,w,.112,d,Math.max(3,Math.round(d/.21)),m,.003)
  if(mode===3||slab){
    s.box('aged',0,h-.084,d*.5+.009,w-.024,.038,.025,.005)
    s.box('brass',0,h-.072,d*.5+.023,w-.046,.009,.01,.002)
    coronet(s,0,h-.142,rz+t*.42+.012,.058)
  }
  for(const e of sides)for(const f of sides)jewel(s,(w*.5-.056)*e,h-.001,(d*.5-.058)*f,.014,iron?'brass':'iron','y')
}
export function stand(s,y,r,m='fer'){
  s.lathe(0,0,0,[[0,0,m],[r*.98,0],[r,.15*y],[r*.95,.19*y,'age'],[r*.8,.2*y,m],
    [r*.68,.29*y],[r*.42,.37*y],[r*.31,.57*y,'cu'],[r*.36,.63*y],[r*.34,.68*y,m],[r*.31,.71*y],[r*.55,.88*y],[r*.72,.92*y],[r*.72,y],[0,y]],10,{flat:true})
  around(s,6,b=>jewel(b,0,y*.177,r*.886,.017,'brass','y'))
}
export function wheel(s,r,m='fer',n=6,crank=false){
  const t=r*.096
  s.ring(m,0,0,0,r-t,t,24,6)
  s.ring('brass',0,t*.72,0,r-t,t*.26,24,4)
  s.cyl(m,0,0,0,r*.204,t*3.71,10)
  s.cyl('cu',0,t*1.87,0,r*.135,t*.61,6)
  around(s,n,(u,j)=>{
    u.rod(m,[0,0,r*.15],[0,0,r-t],t*.72,6,t*.56)
    disc(u,'brass',0,t*.84,r-t,t*.58,t*.47,'y',6)
    if(!j&&crank){
      u.cyl('fer',0,r*.21,r-t,t*.66,r*.45,8)
      u.cyl('saddle',0,r*.56,r-t,t*1.11,r*.51,10,t*.87)
      u.cyl('gold',0,r*.82,r-t,t*.91,t*.42,7)
    }
  })
}
export function axle(s,x,y,z,r,len,axis='x',m='steel'){
  disc(s,m,x,y,z,r,len,axis,16,.006)
  for(const e of sides){
    const P=[x,y,z];P[axis==='x'?0:axis==='z'?2:1]+=e*len*.5
    disc(s,'cu',...P,r*1.12,r*.39,axis,12)
    disc(s,'fer',...P,r*.48,r*.72,axis,8)
  }
}
export function boltRow(s,x,y,z,n,dx,r=.015,m='cu'){
  arr(s,n,u=>jewel(u,0,0,0,r,m),[dx,0,0],[x,y,z])
}
export function flanged(s,x,y,z,r=.079,axis='x',n=8){
  s.pose([x,y,z],axis==='x'?RZ:axis==='y'?O:RX,u=>{
    sleeve(u,'fer',0,0,0,r*1.55,r*.48,r*.71,'y',16)
    sleeve(u,'cu',0,0,0,r*1.28,r*.59,r*.38,'y',12)
    around(u,n,v=>v.cyl('brass',0,0,r*1.33,r*.131,r*.71,6))
  })
}
export function barrel(s,x,y,z,r,h,{m='board',metal='fer',ratio=.84,inside='aged',n=14,wet=false}={}){
  // OBJ-08 v1 收分桶片的开口变体，内外各走独立 UV，内侧留浸水线。
  const step=tau/n,w=r*Math.tan(PI/n),b=1-ratio,th=Math.min(r*.14,.048)
  around(s,n,(u,j)=>{
    const edge=(H,k,d=0)=>[k*w*(ratio+b*H-d/r)*.998,h*H,r*(ratio+b*H)-d]
    const strip=(a,c,d)=>[edge(a,-1,d),edge(a,1,d),edge(c,1,d),edge(c,-1,d)]
    const uv=(a,c)=>[[j*.217+a,.22],[j*.217+a,.22+1.41*w],[j*.217+c,.22+1.41*w],[j*.217+c,.22]]
    u.face(m,strip(0,1,0),Z,uv(0,h*.75),.78+.36*rand(44+j))
    for(const [a,c] of wet?[[0,.69],[.69,.756],[.756,1]]:[[0,1]])
      u.face(inside,strip(a,c,th),[0,0,-1],uv(h*.75*a,h*.75*c),a===0&&wet?.5:a===.69?.75:.98)
    for(const k of sides){
      u.face('dark',[edge(0,k),edge(1,k),edge(1,k,th),edge(0,k,th)],[k,0,0])
      const t=k===1?1:0
      u.face(m,[edge(t,-1),edge(t,1),edge(t,1,th),edge(t,-1,th)],[0,k,0],null,1.39)
    }
    if(j%2===1)jewel(u,0,h*.829,(ratio+b*.829)*r+.015,Math.min(.014,r*.05),'cu')
  },x,y,z)
  for(const t of [.147,.829]){
    const q=r*(ratio+b*t)/cos(PI/n),d=Math.min(.064,h*.09)
    s.pose([x,y+t*h,z],[0,PI/n,0],u=>u.lathe(0,0,0,[[q-.019,-d/2,metal],[q+.012,-d/2],[q+.015,d/2],[q-.019,d/2],[q-.019,-d/2]],n,{flat:true}))
  }
  s.cyl(inside,x,y+th*.6,z,r*ratio-.006,th*1.13,n)
}
export function grip(s,a,b,r=.028,m='aged'){
  s.rod(m,a,b,r,9,r*.93)
  for(const t of [.08,.84])s.rod('cu',mix(a,b,t),mix(a,b,t+.08),r*1.09,9)
}
export function linked(s,x,top,z,length,count=7,r=.018){
  for(let i=0;i<count;i++){
    s.pose([x,top-(i+.5)*length/count,z],[0,i%2?PI/2:0,0],u=>hoop(u,'fer',0,0,0,r,r*.221,'z',10,4),[1,length/count/(1.61*r),1])
  }
}
export function hinge(s,x,y,z,r=.024,len=.16,axis='y'){
  disc(s,'iron',x,y,z,r,len,axis,8)
  disc(s,'cu',x,y,z,r*.71,len+.023,axis,8)
}

// 偏心贝旋与倒流的盐蚀。磨损固定在局部表面，不沿世界坐标游走，也不自发光。
export function whorl(s,x,y,z,r,hand=1){
  disc(s,'fer',x,y,z,r,.017,'z',18,.003)
  hoop(s,'cu',x,y,z+.009,r*.971,r*.066,'z',20,5)
  const pt=(t,k=1)=>{
    const a=hand*(t*2.81*PI+.86),R=r*k*(.094+t*.68)
    return [x+R*sin(a)+hand*r*.081*(1-t),y+R*cos(a)-r*.125*(1-t),z+.014]
  }
  s.tube('brass',seq(26,i=>pt(i/25)),r*.034,5)
  for(let j=0;j<8;j++){
    const a=.257+j*.091
    s.rod(j===3?'patina':'age',pt(a,.899),pt(a,1.223),r*.025,5)
  }
  for(let i=0;i<4;i++){
    const a=i*.423+.923
    jewel(s,x+hand*.781*r*cos(a),y+.78*r*sin(a),z+.014,r*(i===2?.071:.039),i===2?'patina':'brass')
  }
}
export function tide(s,x,y,z,length,seed=41,skin=null){
  const n=Math.floor(length*71)
  for(let i=0;i<n;i++){
    const a=rand(i+seed),b=rand(i+461)
    if(a<.245||i%19===3)continue
    const u=i/n,v=.012*Math.round(2*cos(5*PI*u)+sin(u*PI*3+.24))
    const xx=x+(u-.5)*length
    const d=skin?skin(xx,y+v)-.004:z,th=skin?.015:.005
    s.box(b>.56?'patina':'pool',xx,y+v,d,length/n+.001,.008+a*.013,th,0,null,.57+b*.23)
    if(a>.85)s.box('salt',xx,y+v+.014,d+.001,.01,.013+b*.047,th,0,null,.67)
  }
}
