// B349 · 低多边形工坊，模型坐标与格等长。一个独立状态只按所用材质分批。
export const PI=Math.PI, TAU=2*PI, signs=[-1,1]
export const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
export const plus=(p,q,f=1)=>p.map((x,i)=>x+q[i]*f)
export const diff=(a,b)=>plus(a,b,-1)
export const dist=p=>Math.hypot(...p)
export const dir=p=>{ const h=dist(p); if(h<1e-10) throw Error('重叠的轨迹点'); return p.map(x=>x/h) }
export const dot=(p,q)=>p.reduce((v,x,i)=>v+x*q[i],0)
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export const mul=(v,t)=>Array.isArray(v)?v.map(x=>x*t):v*t
export const polar=(a,r,y=0)=>[r*Math.sin(a),y,r*Math.cos(a)]
export const radial=(a,r)=>[r*Math.sin(a),r*Math.cos(a)]
export const arc=(a,b,r,n)=>seq(n+1,i=>radial(a+(b-a)*i/n,r))
export const orient=a=>(x,y,z)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)]
export const axes=[[1,0,0],[0,1,0],[0,0,1]]
export const plane=(axis,u,v,d)=>axis==='x'?[d,u,v]:axis==='y'?[u,d,v]:[u,v,d]
export const circle=(axis,a,r,h)=>axis==='x'?[h,r*Math.cos(a),r*Math.sin(a)]:
  axis==='z'?[r*Math.cos(a),r*Math.sin(a),h]:polar(a,r,h)
export const indexOfAxis=axis=>'xyz'.indexOf(axis)
const tone=v=>Array.isArray(v)?v:[v,v,v]
export function rect(x,z,w,d,cut=0){
  const a=x-w/2,b=x+w/2,p=z-d/2,q=z+d/2,k=Math.min(cut,.45*w,.45*d)
  return !k?[[a,p],[b,p],[b,q],[a,q]]:
    [[a+k,p],[b-k,p],[b,p+k],[b,q-k],[b-k,q],[a+k,q],[a,q-k],[a,p+k]]
}
export const noise=(i,seed=0)=>{
  let n=Math.imul(i+131,0x2c1b3c6d)+Math.imul(seed+571,0x297a2d39)
  n=Math.imul(n^n>>>16,0x85ebca6b);return ((n^n>>>13)>>>0)/4294967296
}
export function group(T,name,at=[0,0,0]){
  const g=new T.Group();g.name=name;g.position.set(...at);return g
}
export function place(parent,obj,x=0,y=0,z=0,angle=0){
  obj.position.set(x,y,z);obj.rotation.y=angle;parent.add(obj);return obj
}
// 凸角退让，凹角保留内凹。钝角直边走同一条刨线。
function inset(points,d){
  const v=points.map((p,i)=>dir(diff(points[(i+1)%points.length],p)))
  const turn=([x,y])=>[-y,x]
  return points.map((p,i)=>{
    const a=turn(v[(i+v.length-1)%v.length]),b=turn(v[i])
    return plus(p,plus(a,b),d/Math.max(.42,1+dot(a,b)))
  })
}
function panelUV(m,grain,center,size,id){
  const wood=m==='oak'
  const span=Math.min(96,248/size[grain])
  return (p,N)=>{
    const x=diff(p,center)
    if(wood){
      const [a,b]=[[2,1],[0,2],[0,1]][grain]
      if(Math.abs(N[grain])>.71){
        const u=(id%2?240:368)+48+x[a]*Math.min(96,84/size[a])
        return [u/512,1-(192-x[b]*Math.min(96,84/size[b]))/256]
      }
      const k=Math.abs(N[a])>Math.abs(N[b])?b:a
      const r=Math.min(96,86/size[k])
      const u=368+(noise(id,19)-.5)*(248-size[grain]*span)+x[grain]*span
      const v=64+(noise(id,27)-.5)*(88-size[k]*r)+x[k]*r*(k===1?-1:1)
      return [u/512,1-v/256]
    }
    const n=N.map(Math.abs),k=n.indexOf(Math.max(...n))
    const freq=m==='rock'?.5:1
    const [a,b]=[[2,1],[0,2],[0,1]][k]
    return [p[a]*freq+noise(id,41),p[b]*freq+noise(id,29)]
  }
}
export class Form {
  constructor(kit,name,seed=0){
    this.kit=kit;this.T=kit.T;this.root=group(kit.T,name)
    this.buffers=new Map();this.serial=seed*101
  }
  anchor(name,x,y,z,normal=[0,1,0]){
    const g=group(this.T,name,[x,y,z]);g.userData.normal=normal;this.root.add(g);return g
  }
  layer(name,when,build){
    const s=new Form(this.kit,name,this.serial++)
    build(s);const p=s.finish();p.userData.when=when;this.root.add(p);return p
  }
  // 每个硬折面各有自己的顶点。可选的三角表处理凹切面和镂空。
  face(m,pts,ink=1,{out=null,uv=null,colors=null,tris=null}={}){
    if(!this.buffers.has(m))this.buffers.set(m,{position:[],uv:[],color:[],idx:[]})
    const b=this.buffers.get(m),j=b.position.length/3
    const f=tris?.[0]??[0,1,2]
    const N=dir(cross(diff(pts[f[1]],pts[f[0]]),diff(pts[f[2]],pts[f[0]])))
    const reverse=out&&dot(N,out)<0
    const project=uv??panelUV(m,0,[0,0,0],[1,1,1],this.serial)
    for(let i=0;i<pts.length;i++){
      b.position.push(...pts[i])
      b.uv.push(...(typeof project==='function'?project(pts[i],N):project[i]))
      b.color.push(...tone(colors?.[i]??ink))
    }
    for(const [a,c,d] of tris??seq(pts.length-2,k=>[0,k+1,k+2])){
      b.idx.push(j+a,j+(reverse?d:c),j+(reverse?c:d))
    }
  }
  cut(points,holes=[]){
    const vec=p=>p.map(a=>new this.T.Vector2(...a))
    return this.T.ShapeUtils.triangulateShape(vec(points),holes.map(vec))
  }
  panel(m,axis,outline,lo,hi,ink=1,bevel=0,grain,wear=1.26){
    if(!(hi>lo&&outline.length>=3))throw Error('不合法的挤出截面 '+this.root.name)
    const p=[...outline],n=p.length
    if(p.reduce((sum,[x,y],i)=>sum+x*p[(i+1)%n][1]-y*p[(i+1)%n][0],0)<0)p.reverse()
    const b=Math.min((hi-lo)*.4,bevel)
    const top=b?inset(p,b):p
    const lift=([u,v],h)=>plane(axis,u,v,h)
    const bottom=p.map(a=>lift(a,lo)),cap=p.map(a=>lift(a,hi))
    const min=seq(3,i=>Math.min(...bottom.map(q=>q[i])))
    const max=seq(3,i=>Math.max(...cap.map(q=>q[i])))
    const size=diff(max,min),center=plus(min,size,.5)
    grain??=size.indexOf(Math.max(...size))
    const uv=panelUV(m,grain,center,size,++this.serial)
    const N=axes[indexOfAxis(axis)],tris=this.cut(top)
    this.face(m,top.map(q=>lift(q,hi)),ink,{uv,out:N,tris})
    this.face(m,top.map(q=>lift(q,lo)),mul(ink,axis==='y'?.72:1),{uv,out:mul(N,-1),tris})
    for(let i=0;i<n;i++){
      const j=(i+1)%n,[u,v]=diff(p[j],p[i]),out=plane(axis,v,-u,0)
      const a=lift(p[i],lo+b),c=lift(p[j],lo+b),d=lift(p[j],hi-b),e=lift(p[i],hi-b)
      this.face(m,[a,c,d,e],mul(ink,axis==='y'?.82:1),{out,uv})
      if(b){
        this.face(m,[e,d,lift(top[j],hi),lift(top[i],hi)],mul(ink,wear),{out,uv})
        this.face(m,[lift(top[i],lo),lift(top[j],lo),c,a],mul(ink,axis==='y'?.66:wear),{out,uv})
      }
    }
  }
  block(m,[x,y,z],[w,h,d],ink=1,bevel=0,cut=0,grain){
    this.panel(m,'y',rect(x,z,w,d,cut),y-h/2,y+h/2,ink,bevel,grain)
  }
  // 车床剖面按底心、外缘、内缘方向绕行。半径为零时用单三角封盘。
  turn(m,c,profile,n=12,axis='y',phase=PI/n){
    let v=noise(++this.serial,25)
    for(let k=1;k<profile.length;k++){
      const [r,h,t=1,next]=profile[k-1],[R,H,T=1]=profile[k]
      if(next)m=next
      const V=v+Math.hypot(R-r,H-h)
      if(V===v||(!r&&!R))continue
      const du=(R+r)*Math.sin(PI/n)*(m==='rock'?.5:1)
      const point=(i,d,l)=>plus(c,circle(axis,phase+i*TAU/n,d,l))
      for(let i=0;i<n;i++){
        const a=point(i,r,h),b=point(i+1,r,h),d=point(i+1,R,H),e=point(i,R,H)
        const u=i*du,U=u+du
        if(!r)this.face(m,[a,d,e],1,{colors:[t,T,T]})
        else if(!R)this.face(m,[a,b,d],1,{colors:[t,t,T]})
        else this.face(m,[a,b,d,e],1,{colors:[t,t,T,T],uv:h===H?null:[[u,v],[U,v],[U,V],[u,V]]})
      }
      v=V
    }
  }
  disc(m,c,r,h,t=1,n=12,axis='y',s=1){
    this.turn(m,c,[[0,-h/2,t],[r,-h/2,t],[r*s,h/2,t],[0,h/2,t]],n,axis)
  }
  // 锻条截面依次沿折线平移。封闭轨道共用起点处的方向。
  tube(m,path,r,t=1,n=6,loop=false,guide=null){
    const N=path.length
    const radius=i=>Array.isArray(r)?r[i]:r
    const tangent=i=>dir(diff(path[loop?(i+1)%N:Math.min(i+1,N-1)],path[loop?(i+N-1)%N:Math.max(0,i-1)]))
    let last=null
    const rows=path.map((p,i)=>{
      const D=tangent(i)
      const a=guide??last??(Math.abs(D[1])>.87?axes[2]:axes[1])
      const b=dir(cross(a,D)),up=cross(D,b)
      last=up
      return seq(n,j=>plus(plus(p,b,radius(i)*Math.cos(j*TAU/n)),up,radius(i)*Math.sin(j*TAU/n)))
    })
    const w=TAU*radius(0)
    let v=noise(++this.serial,98)
    for(let k=0;k<(loop?N:N-1);k++){
      const l=(k+1)%N
      const a=rows[k],b=rows[l],V=v+dist(diff(path[k],path[l]))
      for(let j=0;j<n;j++){
        const i=(j+1)%n,u=w*j/n,U=w*(j+1)/n
        this.face(m,[a[j],a[i],b[i],b[j]],t,{uv:[[u,v],[U,v],[U,V],[u,V]]})
      }
      v=V
    }
    if(!loop)for(const k of [0,N-1])this.face(m,rows[k],t,{out:mul(tangent(k),k?1:-1)})
  }
  ring(m,c,r,b,t=1,axis='z',n=16,count=5,stretch=1){
    const path=seq(n,i=>{
      const v=circle(axis,TAU*i/n,r,0);v[axis==='y'?2:1]*=stretch
      return plus(c,v)
    })
    this.tube(m,path,b,t,count,true,axes[indexOfAxis(axis)])
  }
  pin(m,c,r,t=1,axis='z',s=1){
    const p=plus(c,axes[indexOfAxis(axis)],s*r*.24)
    this.disc(m,p,r,r*.65,t,6,axis,s>0?.72:1.3)
  }
  finish(){
    const T=this.T
    for(const [kind,b] of this.buffers){
      const mat=this.kit.materials[kind]
      if(!mat)throw Error('未备材质 '+kind)
      const geo=new T.BufferGeometry()
      for(const [key,stride] of [['position',3],['uv',2],['color',3]]){
        geo.setAttribute(key,new T.Float32BufferAttribute(b[key],stride))
      }
      geo.setIndex(b.idx);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,mat);mesh.name=this.root.name+'/'+kind
      mesh.userData.skin=kind
      mesh.receiveShadow=!mat.isMeshBasicMaterial
      mesh.castShadow=!mat.transparent&&!mat.isMeshBasicMaterial
      if(mat.transparent)mesh.renderOrder=kind==='glass'?4:2
      this.root.add(mesh);this.kit.geometries.add(geo)
    }
    return this.root
  }
}
