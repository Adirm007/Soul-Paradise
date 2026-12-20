import {D,Q,X,Y,Z,O,steps,seq,PI,TAU,sides,add,sub,mix,mul,len,cross,dot,unit,sin,cos,hypot,abs,min,max,polar,tone,ringXY} from './cut.mjs'
export * from './cut.mjs'

// 以 [径,高,明度?,材料?] 的闭剖面绕 Y 展开，缺口两面真封。a=0 朝 +Z，正角指向 +X。
export function sector(g,m,profile,a,b,segments=12,p=O,light=1,warp){
  const closed=abs(b-a)>=TAU-1e-6
  const map=(k,ang)=>{const [r,h]=profile[k];return add(p,warp?warp(r,h,ang,k):polar(ang,r,h))}
  let rise=0
  for(let i=0;i<profile.length;i++){
    const k=(i+1)%profile.length,[r,y,t=1,mat=m]=profile[i],[R,H,T=1]=profile[k],L=hypot(r-R,y-H)
    if(L<1e-8||(!r&&!R))continue
    for(let j=0;j<segments;j++){
      const u=a+(b-a)*j/segments,v=a+(b-a)*(j+1)/segments
      const pts=[map(i,u),map(i,v),map(k,v),map(k,u)]
      const C=(r+R)*.5
      const uv=[[u*C,rise],[v*C,rise],[v*C,rise+L],[u*C,rise+L]]
      const tones=[t,t,T,T].map(f=>tone(light,f))
      if(!r||!R){const drop=!r?1:3;pts.splice(drop,1);uv.splice(drop,1);tones.splice(drop,1)}
      g.face(mat,pts,uv,light,null,tones)
    }
    rise+=L
  }
  if(!closed){
    const loop=profile.map(([r,y])=>new g.T.Vector2(r,y))
    const triangles=g.T.ShapeUtils.triangulateShape(loop,[])
    for(const [ang,s] of [[a,-1],[b,1]])for(const tri of triangles)g.sheet(m,tri.map(i=>map(i,ang)),[s*cos(ang),0,-s*sin(ang)],tone(light,.72))
  }
}
export function hoop(g,m,x,y,z,r,inner,h,n=24,ink=1,b=.006,a=0,span=TAU){
  b=min((r-inner)*.32,b,h*.28)
  const l=y-h/2,u=y+h/2
  sector(g,m,b?[[inner+b,l,.75],[r-b,l,.83],[r,l+b],[r,u-b],[r-b,u,1.19],[inner+b,u,1.05],[inner,u-b,.8],[inner,l+b,.69]]:[[inner,l],[r,l],[r,u],[inner,u]],a,a+span,n,[x,0,z],ink)
}
export function roundel(g,m,p,r,ri,d,n=24,ink=1){
  g.at(p,[Q,0,0],()=>ri?hoop(g,m,0,0,0,r,ri,d,n,ink):g.disc(m,0,0,0,r,d,n,ink))
}
export function bead(g,m,p,r,ink=1,n=8){
  g.spin(m,[[0,-r,.74],[r*.73,-r*.68,.93],[r,0],[r*.73,r*.68,1.15],[0,r,1.01]].map(([x,y,k=1])=>[x,y,tone(ink,k)]),n,PI/n,p)
}
export function studs(g,m,p,r,at,n=6,R=.012,ink=1){
  for(let j=0;j<n;j++){
    const a=TAU*j/n,t=at==='y'?polar(a,r,0):[r*cos(a),r*sin(a),0]
    bead(g,m,add(p,t),R,ink,6)
  }
}
// 图案来自海螺的卷轴、三裂叶与中间缺一针的天体测具。
export function leaf(g,m,p,angle,w,h,lift,ink=1){
  g.at(p,[0,0,angle],()=>{
    const edge=[[0,0,0],[-.46*w,.36*h,.1*lift],[-.31*w,.76*h,.61*lift],[0,h,lift],[.39*w,.71*h,.6*lift],[.5*w,.35*h,.09*lift]]
    const spine=[0,.53*h,.87*lift]
    for(let j=0;j<6;j++){
      const a=edge[j],b=edge[(j+1)%6],c=add(a,Z,-.14*w),d=add(b,Z,-.14*w)
      g.sheet(m,[a,b,spine],Z,tone(ink,j<3?.85:1.17))
      g.sheet(m,[c,d,add(spine,Z,-.14*w)],mul(Z,-1),tone(ink,.72))
      g.face(m,[a,c,d,b],[[0,0],[0,.14*w],[h/3,.14*w],[h/3,0]],tone(ink,.8),sub(a,spine))
    }
  })
}
export function sprig(g,p,s,m='gold',a=0){
  g.at(p,[0,0,a],()=>{
    for(const i of sides)leaf(g,m,[0,.018*s,0],i*.73,.37*s,.74*s,.105*s,.81)
    leaf(g,m,O,0,.39*s,s,.18*s)
    bead(g,m,[0,.022*s,.015*s],s*.086)
  })
}
export function shell(g,p,r,m='gold',hand=1){
  const path=seq(25,t=>{const a=t*TAU*1.48+.22,R=r*(.075+.93*t);return add(p,[cos(a)*R*hand,sin(a)*R,.052*r+t*r*.1])})
  g.path(m,path,seq(25,t=>r*(.04+.086*t)),5,1,Z)
  for(const t of [12,15,18,21,24])bead(g,m,path[t],r*(.08+.08*t/25),1.28,6)
}
export function star(g,p,r,m='gold',n=4,rotation=0){
  g.poly(m,steps(n*2,i=>{const a=i*PI/n+rotation,R=i%2?r*.34:r;return [p[0]+R*cos(a),p[1]+R*sin(a)]}),p[2],.105*r)
}
export function seam(g,m,a,b,r=.006,n=8,ink=1){
  for(let i=0;i<n;i++)g.rod(m,mix(a,b,(i+.08)/n),mix(a,b,(i+.72)/n),r,r,4,ink)
}
export function chain(g,m,a,b,N=10,wire=.009,sag=.04){
  const line=t=>add(mix(a,b,t),Y,-sag*4*t*(1-t))
  for(let i=0;i<N;i++){
    const u=line(i/N),v=line((i+1)/N),d=unit(sub(v,u)),L=len(sub(v,u)),c=mix(u,v,.5)
    const x=unit(cross(d,abs(d[2])>.88?X:Z)),z=cross(d,x)
    const w=add(mul(x,i%2?.24:.94),z,i%2?.94:-.24)
    const path=seq(10,t=>add(add(c,w,cos(TAU*t)*L*.37),d,sin(TAU*t)*(L*.56+wire)))
    g.pipe(m,path,wire,cross(d,w),5,i%2?.82:1,false)
  }
}
// 按真实厚度连接两张有相同拓扑的曲面。给拱顶、风箱褶、垂布和翻卷石皮共用。
export function skin(g,m,nu,nv,fn,depth,front=Z,ink=1,U=1,V=1,backInk=.71,shade){
  const points=seq(nv,v=>seq(nu,u=>fn(u,v)))
  const backs=points.map((row,j)=>row.map((p,i)=>add(p,typeof depth==='function'?depth(i/nu,j/nv):depth)))
  const normal=(i,j)=>typeof front==='function'?front(i/nu,j/nv):front
  const edge=(a,b,c,d)=>{
    const w=len(sub(b,a)),h=len(sub(c,b))
    if(w<1e-7||h<1e-7)return
    g.face(m,[a,b,c,d],[[0,0],[w,0],[w,h],[0,h]],tone(ink,.8))
  }
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    const ij=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],n=normal(i+.5,j+.5)
    for(const side of [1,-1]){
      const table=side===1?points:backs
      const vertices=ij.map(([x,y])=>table[y][x])
      const uv=ij.map(([x,y])=>[U*x/nu,V*(1-y/nv)])
      const f=tone(ink,side===1?1:backInk)
      g.face(m,vertices,uv,f,mul(n,side),shade?ij.map(([x,y])=>tone(f,shade(x/nu,y/nv))):null)
    }
  }
  for(const j of [0,nv])for(let i=0;i<nu;i++){
    const a=j?i+1:i,b=j?i:i+1
    edge(points[j][a],backs[j][a],backs[j][b],points[j][b])
  }
  for(const i of [0,nu])for(let j=0;j<nv;j++){
    const a=i?j:j+1,b=i?j+1:j
    edge(points[a][i],backs[a][i],backs[b][i],points[b][i])
  }
}
// 在 XY 平面沿任意受力线排独立券石和整条内外压边。
export function ribbon(g,m,path,w,d,z=0,ink=1){
  const p=path.map((v,i)=>{
    const [dx,dy]=unit(sub(path[min(i+1,path.length-1)],path[max(i-1,0)]))
    const a=(Array.isArray(w)?w[i]:w)/2
    return [add(v,[-dy,dx],a),add(v,[dy,-dx],a)]
  })
  g.poly(m,[...p.map(a=>a[0]),...p.map(a=>a[1]).reverse()],z,d,ink)
}
export function arch(g,fn,n,w,d,m='lime',z=0,beadMat='pale'){
  const tangent=t=>unit(sub(fn(t+.0002),fn(t-.0002)))
  const edge=(t,s)=>{const [x,y]=tangent(t);return add(fn(t),[-y,x],s)}
  ribbon(g,'mortar',seq(n,fn),w*.91,d*.88,z)
  for(let j=0;j<n;j++){
    const a=(j+(j?.018:0))/n,b=(j+1-(j===n-1?0:.018))/n
    g.poly(m,[edge(a,w*.5),edge(b,w*.5),edge(b,-w*.5),edge(a,-w*.5)],z,d,.85+.19*((j*7+2)%5)/4)
  }
  for(const side of sides){
    const row=seq(n*2,t=>[...edge(t,-w*.34),z+side*d*.494])
    g.path(beadMat,row,w*.083,6,.94,Z)
  }
  ribbon(g,m,seq(n,t=>edge(t,w*.37)),w*.108,d*1.084,z,1.17)
}
export function pad(g,m,x,y,z,w,h,d,ink=1,tuft=0,trim='ochre'){
  // 侧鼓绒垫，压低中缝与结扣。顶面在 y+h。
  const sample=(u,v)=>{
    const a=u*2-1,b=v*2-1,k=(1-a*a)*(1-b*b)
    return [x+a*w*.5*(1-.067*b**8),y+h*(.77+.23*k)-h*tuft*Math.exp(-5*(a*a+b*b)),z-b*d*.5*(1-.06*a**8)]
  }
  skin(g,m,10,8,sample,(u,v)=>[0,y-sample(u,v)[1],0],Y,ink,w,d,.66,(u,v)=>1-.62*tuft*Math.exp(-7*((2*u-1)**2+(2*v-1)**2)))
  const line=[...seq(10,u=>sample(u,0)),...seq(8,v=>sample(1,v)).slice(1),...seq(10,u=>sample(1-u,1)).slice(1),...seq(8,v=>sample(0,1-v)).slice(1)]
  g.pipe(trim,line,min(.009,h*.12),Y,5,.85,false)
}
export function planks(g,x,y,z,w,d,h,n,m='wood',along=0){
  for(let i=0;i<n;i++){
    const t=(i+.5)/n-.5
    g.box(m,x+(along?w*t:0),y,z+(along?0:d*t),along?w/n-.004:w,h,along?d:d/n-.004,.007,.9+.11*((i*3+1)%5)/4,along?2:0)
  }
}
export function crate(g,x,y,z,w,h,d,m='wood',wall=.044){
  g.box(m,x,y+wall/2,z,w,wall,d,.007,.63)
  for(const s of sides){
    g.box(m,x+s*(w-wall)/2,y+h/2,z,wall,h,d-.002,.005,.89)
    g.box(m,x,y+h/2,z+s*(d-wall)/2,w-wall*2,h,wall,.007,1)
    for(const t of sides)for(const b of [.2,.8])bead(g,'bronze',[x+s*(w/2-wall*1.7),y+h*b,z+t*d/2],.011)
  }
}
