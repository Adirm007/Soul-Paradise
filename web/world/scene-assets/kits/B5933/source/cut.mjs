// 继承已验引路灯的锻造、旋压、合批。面坐标先按局部料坯展开，再变换到配件空间。
import {Smith,steps,TAU,add,sub,len,cross,unit,dot,polar} from './basis/workshop.mjs'
import {dye,textileUV} from './palette.mjs'
export {steps,TAU,add,sub,len,cross,unit,dot,polar}
export const {PI,sin,cos,sqrt,hypot,abs,max,min,atan2}=Math
export const D=PI/180, Q=PI/2, sides=[-1,1], X=[1,0,0],Y=[0,1,0],Z=[0,0,1], O=[0,0,0]
export const mul=(a,b)=>a.map(x=>x*b),mix=(a,b,t)=>add(a,sub(b,a),t)
export const seq=(n,f)=>steps(n+1,i=>f(i/n,i))
export const ringXY=(n,r,x=0,y=0,a=0)=>steps(n,i=>[x+r*cos(i*TAU/n+a),y+r*sin(i*TAU/n+a)])
export const rect=(x,y,w,h)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+w*u/2,y+h*v/2])
export const tone=(v,w)=>Array.isArray(v)?mul(v,w):v*w
export const degrees=v=>Array.isArray(v)?v:[0,v||0,0]
export const pivot=(key,axis,lo,hi,p=O,initial=0)=>({key,type:'turn',axis,lo,hi,p,initial})
export const slide=(key,axis,lo,hi,p=O,initial=0)=>({key,type:'move',axis,lo,hi,p,initial})
export const show=(key,initial=1)=>({key,type:'show',initial})
export const joint=(p,n=Y)=>({p,n})
export const portMap=obj=>Object.fromEntries(Object.entries(obj).map(([name,val])=>[name,Array.isArray(val)?joint(val):val]))
const frac=v=>v-Math.floor(v)
const principal=vec=>abs(vec[0])>abs(vec[1])?(abs(vec[0])>abs(vec[2])?0:2):(abs(vec[1])>abs(vec[2])?1:2)
function putControl(T,parent,obj,name,m){
  const base=new T.Group(),pin=new T.Group()
  pin.name=name;pin.userData.channel=m
  if(m.p){pin.position.fromArray(m.p);base.position.copy(pin.position).negate()}
  parent.add(pin);pin.add(base);base.add(obj)
  return pin
}
export function setState(object,state={}){
  object.traverse(node=>{
    const m=node.userData.channel
    if(!m)return
    const value=state[m.key]??m.initial??0
    if(!Number.isFinite(+value))throw Error('通道需有限数 '+m.key)
    const t=max(0,min(1,+value)),k=m.lo+(m.hi-m.lo)*t
    node.userData.setting=t
    if(m.type==='show')node.visible=t>=.5
    if(m.hideAtZero)node.visible=t>0
    if(m.type==='turn')node.quaternion.setFromAxisAngle(node.position.clone().fromArray(m.axis).normalize(),k*D)
    if(m.type==='move')node.position.fromArray(m.p).addScaledVector(node.position.clone().fromArray(m.axis),k)
  })
  object.updateMatrixWorld(true)
  return object
}
export function bindControl(T,parent,obj,m){return putControl(T,parent,obj,obj.name+'·'+m.key,m)}
export class Cut extends Smith{
  constructor(T,mats){
    super(T)
    this.mats=mats
    this.matrix=new T.Matrix4()
    this.layers=[]
    this.a=new T.Vector3()
  }
  point(p){return this.a.fromArray(p).applyMatrix4(this.matrix).toArray()}
  at(p,r,fn,scale){
    const prev=this.matrix,T=this.T,angles=degrees(r)
    this.matrix=prev.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...angles)).setPosition(...p))
    if(scale)this.matrix.scale(new T.Vector3(...scale))
    fn(this)
    this.matrix=prev
  }
  layer(name,control,fn){
    const child=new Cut(this.T,this.mats)
    child.matrix.copy(this.matrix);fn(child)
    if(control?.p){
      const p=child.point(control.p)
      control={...control,p,axis:unit(sub(child.point(add(control.p,control.axis)),p))}
    }
    this.layers.push({name,control,child})
  }
  finish(name){
    const root=this.group(name,this.mats)
    for(const m of root.children){
      if(m.material.transparent){m.renderOrder=m.userData.surface==='wet'?1:3;m.castShadow=false}
    }
    for(const {name:id,control,child} of this.layers){
      const obj=child.finish(id+'·mesh')
      if(control)putControl(this.T,root,obj,id,control)
      else {obj.name=id;root.add(obj)}
    }
    return root
  }
  face(m,pts,uv,ink=1,out=null,tones=null){
    const [key,r,g,b]=dye(m)
    const ps=pts.map(p=>this.point(p))
    const sign=this.matrix.determinant()<0?-1:1
    const normal=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))
    const dest=out??normal
    const n=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0]))
    const paint=(v)=>Array.isArray(v)?[r*v[0],g*v[1],b*v[2]]:[r*v,g*v,b*v]
    const colors=tones?.map(paint)
    super.face(key,ps,textileUV(key,uv,this.grain),paint(ink),mul(n,(dot(normal,dest)<0?-1:1)*sign),colors)
  }
  sheet(m,pts,out,ink=1,axis,opts){
    const n=out||cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))
    const i=principal(n),a=axis!=null&&axis!==i?axis:i===0?2:0,b=3-i-a
    this.grain=opts
    this.face(m,pts,pts.map(p=>[p[a]+.13,p[b]+.47]),ink,n)
    this.grain=null
  }
  // 六个主面、十二条倒棱和八个破角；木料端面单取年轮。从厚板到细楔均有实体背面。
  box(m,x,y,z,w,h,d,b=0,ink=1,grain){
    const dims=[w,h,d],c=[x,y,z],major=grain??principal(dims)
    if(min(...dims)<=0)throw Error('尺寸 '+m+' '+dims)
    const bevel=min(b,.44*min(...dims)), offset=[frac(.39+x*.83+z*1.7+y),frac(.6+x*.4+y*.31+z)]
    const v=(s,k)=>s.map((a,j)=>c[j]+a*(dims[j]/2-(k===j?0:bevel)))
    const corner=(i,j,k)=>{const s=[1,1,1];s[i]=j;s[(i+1)%3]=k;return s}
    for(let i=0;i<3;i++)for(const s of sides){
      const other=(i+1)%3,last=(i+2)%3,dir=[0,0,0];dir[i]=s
      const signs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{const v=corner(i,s,a);v[last]=b;return v})
      this.sheet(m,signs.map(q=>v(q,i)),dir,ink,major,{end:i===major,offset})
      if(!bevel)continue
      for(const t of sides){
        const a=corner(i,s,t),q=[...a];q[last]=-1
        const normal=[...dir];normal[other]=t
        const points=[v(a,i),v(a,other),v(q,other),v(q,i)]
        const f=bevel*1.414,g=dims[last]-2*bevel
        this.grain={offset}
        this.face(m,points,[[0,0],[0,f],[g,f],[g,0]],tone(ink,1.145),normal)
        this.grain=null
      }
    }
    if(bevel)for(const i of sides)for(const j of sides)for(const k of sides){
      const s=[i,j,k]
      this.face(m,[v(s,0),v(s,1),v(s,2)],[[0,0],[0,bevel],[bevel,0]],tone(ink,.89),s)
    }
  }
  beam(m,a,b,w,d,bevel=0,ink=1,guide=Z){
    const v=sub(b,a),y=unit(v),x=unit(cross(y,abs(dot(y,guide))>.998?X:guide)),z=cross(x,y)
    const old=this.matrix,T=this.T
    this.matrix=old.clone().multiply(new T.Matrix4().makeBasis(...[x,y,z].map(v=>new T.Vector3(...v))).setPosition(...mix(a,b,.5)))
    this.box(m,0,0,0,w,len(v),d,bevel,ink,1)
    this.matrix=old
  }
  // 可带异形通孔。XY 多边形，z 为厚度中线。两面剖分相同，孔壁朝腔内。
  poly(m,pts,z,d,ink=1,holes=[],rim=.81){
    const T=this.T
    const loops=[pts,...holes].map((loop,k)=>{
      const q=loop.map(v=>new T.Vector2(...v))
      if(T.ShapeUtils.isClockWise(q)!==(k>0))q.reverse()
      return q
    })
    const index=T.ShapeUtils.triangulateShape(loops[0],loops.slice(1)),verts=loops.flat()
    const point=(p,s)=>[p.x,p.y,z+s*d/2]
    if(!index.length)throw Error('无法剖分 '+m)
    for(const tri of index)for(const s of sides)this.sheet(m,tri.map(i=>point(verts[i],s)),[0,0,s],ink)
    for(const [j,loop] of loops.entries())for(let i=0;i<loop.length;i++){
      const a=loop[i],b=loop[(i+1)%loop.length],u=a.distanceTo(b)
      if(u<1e-8)continue
      this.face(m,[point(a,-1),point(b,-1),point(b,1),point(a,1)],[[0,0],[u,0],[u,d],[0,d]],tone(ink,j?.59:rim),[b.y-a.y,a.x-b.x,0])
    }
  }
  spin(m,profile,count=12,phase=PI/count,center=O){
    // 合上轴心的实底和内腔顶分开扫掠，绝不围绕重合轴线造零面积三角。
    let first=0
    for(let j=1;j<profile.length;j++){
      if(!profile[j-1][0]&&!profile[j][0]){
        if(j>first+1)super.spin(m,profile.slice(first,j),count,phase,center)
        first=j
      }
    }
    if(profile.length>first+1)super.spin(m,profile.slice(first),count,phase,center)
  }
  disc(m,x,y,z,r,h,n=16,ink=1,b=.006){
    b=min(b,.28*h,.27*r)
    const v=y-h/2,w=y+h/2
    this.spin(m,b?[[0,v,ink],[r-b,v,ink],[r,v+b,ink],[r,w-b,ink],[r-b,w,tone(ink,1.14)],[0,w,ink]]:[[0,v,ink],[r,v,ink],[r,w,ink],[0,w,ink]],n,PI/n,[x,0,z])
  }
  rod(m,a,b,r,R=r,n=8,ink=1){
    const u=unit(sub(b,a))
    this.pipe(m,[a,b],[r,R],abs(u[1])<.95?Y:Z,n,ink,true,PI/n)
  }
  // 变半径管道。并行搬移截面避免空间折线到顶时翻转。端部可留空。
  path(m,pts,r,n=6,ink=1,guide,cap=true){
    const radii=Array.isArray(r)?r:pts.map(()=>r)
    let h,offset=0
    const frames=pts.map((p,i)=>{
      const dir=unit(sub(pts[min(i+1,pts.length-1)],pts[max(0,i-1)]))
      if(!i)h=unit(cross(dir,guide??(abs(dir[2])<.94?Z:Y)))
      const b=unit(cross(dir,h));h=cross(b,dir)
      return steps(n,j=>add(add(p,h,radii[i]*cos(TAU*j/n)),b,radii[i]*sin(TAU*j/n)))
    })
    for(let i=1;i<pts.length;i++){
      const l=len(sub(pts[i],pts[i-1])),c=TAU*(radii[i]+radii[i-1])*.5/n
      const a=frames[i-1],b=frames[i]
      for(let j=0;j<n;j++){
        const k=(j+1)%n
        this.face(m,[a[j],a[k],b[k],b[j]],[[offset,j*c],[offset,(j+1)*c],[offset+l,(j+1)*c],[offset+l,j*c]],ink)
      }
      offset+=l
    }
    if(cap)for(const i of [0,pts.length-1])this.sheet(m,frames[i],sub(pts[i],pts[i?i-1:1]),ink)
  }
  ring(m,p,r,t,axis='y',n=24,ink=1,start=0,end=TAU,stretch=1,smooth=6){
    const a=axis==='y'?Y:axis==='x'?X:Z
    const points=seq(n,k=>{
      const v=start+(end-start)*k,x=r*cos(v),y=r*sin(v)*stretch
      return add(p,axis==='y'?[x,0,y]:axis==='x'?[0,y,x]:[x,y,0])
    })
    this.pipe(m,points,t,a,smooth,ink,abs(end-start)<TAU-.001)
  }
}
