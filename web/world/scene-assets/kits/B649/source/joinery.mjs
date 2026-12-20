import * as T from '/three.module.js'
import { cut, solid, clear } from './surfaces.mjs'

const {sin,cos,PI,abs,min,max,hypot}=Math
export const TAU=2*PI, sides=[-1,1]
const isWood=k=>['oak','red','blue','hand','salt'].includes(k)
const v=a=>new T.Vector3(...a)
const tint=c=>typeof c==='string'?new T.Color(c):typeof c==='number'?new T.Color(c,c,c):new T.Color(...c)
export const dim=(t,f)=>tint(t).multiplyScalar(f).toArray()
export const degrees=a=>a*PI/180
const uvRect=[[0,0],[1,0],[1,1],[0,1]]
const unit=(i,x=1)=>[i===0?x:0,i===1?x:0,i===2?x:0]
const withXYZ=(o,a,b,c)=>[o[0]+a,o[1]+b,o[2]+c]
export function group(parent,name,drive,layer){
  const g=new T.Group()
  g.name=name
  if(drive)g.userData.drive=drive
  if(layer)g.userData.layer=layer
  parent?.add(g)
  return g
}
export function anchor(parent,name,at,normal=[0,0,1],kind='mount'){
  const g=group(parent,name)
  g.position.set(...at)
  g.userData.anchor={normal,kind}
  return g
}
// 一个刚体按材质合为一个网格。全部坐标写在门心坐标系，运动在外一层组上执行。
export class Stock {
  constructor(parent,map=false,material=solid) {
    this.group=parent
    this.map=map
    this.material=material
    this.p=[];this.n=[];this.uv=[];this.rgb=[];this.idx=[]
    this.serial=1
  }
  vertex(p,n,uv,rgb){
    this.p.push(...p);this.n.push(...n);this.uv.push(...uv);this.rgb.push(...rgb)
  }
  // 单一平面，切线由真实局部棱确定。凹多边形使用预先剖分好的三角形。
  face(points,key,c=1,normal=null,coords=null,tris=null,seed=this.serial++){
    const a=v(points[0]),b=v(points[1]),d=v(points.at(-1))
    const ab=b.sub(a),ad=d.sub(a),n=tris?v([0,0,1]):ab.clone().cross(ad).normalize()
    if(n.lengthSq()<.5)throw Error(this.group.name+' 存在零面')
    const rev=normal&&n.dot(v(normal))<0
    if(rev)n.negate()
    if(!coords){
      const u=ab.normalize(),w=n.clone().cross(u)
      const raw=points.map(q=>{const p=v(q).sub(a);return [p.dot(u),p.dot(w)]})
      const xs=raw.map(p=>p[0]),ys=raw.map(p=>p[1])
      const x=min(...xs),y=min(...ys),dx=max(...xs)-x,dy=max(...ys)-y
      const m=cut(key,max(dx,dy),min(dx,dy),seed)
      coords=raw.map(([r,s])=>dx>dy?m((r-x)/dx,(s-y)/dy):m((s-y)/dy,(r-x)/dx))
    }
    const color=tint(c).toArray(),start=this.p.length/3,N=n.toArray()
    for(let i=0;i<points.length;i++) this.vertex(points[i],N,coords[i],color)
    const put=(i,j,k)=>this.idx.push(start+i,start+(rev?k:j),start+(rev?j:k))
    if(tris)for(const t of tris)put(...t)
    else for(let i=2;i<points.length;i++)put(0,i-1,i)
  }
  box(key,center,size,bevel=0,color=1,opt={}){
    const half=size.map(x=>x*.5),long=half.indexOf(max(...half))
    let b=min(bevel,min(...half)*.84)
    if(this.map&&b<.028)b=0
    if(!(min(...half)>0))throw Error('零体积构件 '+this.group.name)
    const rot=opt.rot??0,ca=cos(rot),sa=sin(rot),seed=opt.seed??this.serial++
    const norm=([x,y,z])=>[x*ca-y*sa,x*sa+y*ca,z]
    const pos=p=>withXYZ(center,...norm(p))
    // 六个原平面。长纹顺着木方本身的轴，端面单取年轮，背面另开裁区。
    for(let a=0;a<3;a++)for(const s of sides){
      let u=(a+1)%3,w=(a+2)%3
      if(half[u]<half[w])[u,w]=[w,u]
      const face=side=>{const p=unit(a,s*half[a]);p[u]=side[0]*(half[u]-b);p[w]=side[1]*(half[w]-b);return pos(p)}
      let k=(a===long&&isWood(key))?'end':key
      if((k==='hand'||k==='salt')&&a!==2)k='oak'
      if(k==='salt'&&s<0)k='oak'
      const m=cut(k,size[u]-2*b,size[w]-2*b,seed*7+2*a+s,k==='hand'||k==='salt'||opt.full)
      const uv=uvRect.map(([x,y])=>m(x,1-y))
      const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(face)
      this.face(pts,k,k==='end'?dim(color,.89):color,norm(unit(a,s)),uv)
    }
    if(!b)return this
    // 十二条刨边与八个截角不共面。远景省去细倒角。
    const edgeKey=isWood(key)?'oak':key
    const edge=opt.edge??dim(color,isWood(key)&&key!=='oak'?.86:1.15)
    for(let a=0;a<3;a++)for(const s of sides)for(const t of sides){
      const i=(a+1)%3,j=(a+2)%3
      const edgePoint=(e,r)=>{
        const p=unit(a,e*(half[a]-b));p[i]=s*(half[i]-(r?b:0));p[j]=t*(half[j]-(r?0:b))
        return pos(p)
      }
      const normal=[0,0,0];normal[i]=s;normal[j]=t
      this.face([edgePoint(-1,0),edgePoint(1,0),edgePoint(1,1),edgePoint(-1,1)],edgeKey,edge,norm(normal))
    }
    for(const sx of sides)for(const sy of sides)for(const sz of sides){
      const signs=[sx,sy,sz]
      this.face([0,1,2].map(i=>pos(half.map((r,j)=>signs[j]*(r-(i===j?0:b))))),edgeKey,edge,norm(signs))
    }
    return this
  }
  bar(key,a,b,w,d,bevel=.006,color=1){
    const [x,y,z]=a,[X,Y,Z]=b
    if(Math.abs(z-Z)>1e-6)throw Error('bar 只在 XY 平面上斜放')
    return this.box(key,[(x+X)*.5,(y+Y)*.5,z],[hypot(X-x,Y-y),w,d],bevel,color,{rot:Math.atan2(Y-y,X-x)})
  }
  // XY 剖面沿 z 挤出。需要斜边的凸剖面内收一圈，轮廓可包含削角或阶台。
  plate(key,outline,z,depth,color=1,inset=0){
    let p=outline.map(a=>a.slice())
    const area=p.reduce((s,[x,y],i)=>{const b=p[(i+1)%p.length];return s+x*b[1]-y*b[0]},0)
    if(area<0)p.reverse()
    if(this.map)inset=0
    const lo=z-depth/2,hi=z+depth/2
    const cx=p.reduce((s,a)=>s+a[0],0)/p.length,cy=p.reduce((s,a)=>s+a[1],0)/p.length
    const rim=p.map(([x,y])=>[x+(cx-x)*inset,y+(cy-y)*inset])
    const delta=inset?depth*.19:0
    const triangles=T.ShapeUtils.triangulateShape(rim.map(a=>new T.Vector2(...a)),[])
    const xs=rim.map(a=>a[0]),ys=rim.map(a=>a[1])
    const x0=min(...xs),y0=min(...ys),W=max(...xs)-x0,H=max(...ys)-y0
    for(const s of sides){
      const m=cut(key,max(W,H),min(W,H),this.serial++)
      const uvs=rim.map(([x,y])=>W>H?m((x-x0)/W,1-(y-y0)/H):m((y-y0)/H,(x-x0)/W))
      this.face(rim.map(a=>[...a,s>0?hi:lo]),key,color,[0,0,s],uvs,triangles)
    }
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length,a=p[i],b=p[j]
      const n=[b[1]-a[1],a[0]-b[0],0]
      this.face([[...a,lo+delta],[...b,lo+delta],[...b,hi-delta],[...a,hi-delta]],key,dim(color,.88),n)
      if(inset)for(const s of sides){
        const z0=s>0?hi:lo,z1=z0-delta*s
        this.face([[...a,z1],[...b,z1],[...rim[j],z0],[...rim[i],z0]],key,dim(color,1.21),[0,0,s])
      }
    }
    return this
  }
  // 车制件由 (轴向比例, 半径) 定义。环面保留独立的平光棱。
  turn(key,a,b,profile,sidesCount=10,color=1,caps=true,phase=0){
    const A=v(a),axis=v(b).sub(A),len=axis.length()
    const q=new T.Quaternion().setFromUnitVectors(v([0,0,1]),axis.normalize())
    const N=this.map?max(4,Math.ceil(sidesCount*.64)):sidesCount
    if(len<1e-7)throw Error(this.group.name+' 轴长为零')
    function pos(z,r,angle){
      return new T.Vector3(cos(angle)*r,sin(angle)*r,z*len).applyQuaternion(q).add(A).toArray()
    }
    const points=profile.map(([z,r])=>Array.from({length:N},(_,i)=>pos(z,r,i*TAU/N+phase)))
    const rmax=max(...profile.map(a=>a[1]))
    const uv=cut(key,len,TAU*rmax,this.serial++)
    for(let row=1;row<points.length;row++)for(let i=0;i<N;i++){
      const j=(i+1)%N,u=points[row-1],w=points[row]
      const t=profile[row-1][0],s=profile[row][0]
      const coords=t===s?null:[uv(t,i/N),uv(t,(i+1)/N),uv(s,(i+1)/N),uv(s,i/N)]
      this.face([u[i],u[j],w[j],w[i]],key,color,null,coords)
    }
    if(caps)for(const sign of sides) {
      const k=isWood(key)?'end':key
      this.face(sign<0?points[0]:points.at(-1),k,color,axis.clone().multiplyScalar(sign).toArray())
    }
    return this
  }
  rod(key,a,b,r,n=8,c=1,r2=r){
    return this.turn(key,a,b,[[0,r],[1,r2]],n,c)
  }
  // 弯折拉环和铸花。开口管两端封闭，不使用贴片模拟铁线。
  tube(key,path,r,c=1,steps=0,closed=false,radial=6){
    const pts=path.map(v)
    const curve=new T.CatmullRomCurve3(pts,closed,'centripetal')
    const slices=max(closed?7:2,Math.round((steps||path.length*2)*(this.map?.57:1)))
    const count=this.map?4:radial
    const geo=new T.TubeGeometry(curve,slices,r,count,closed)
    const {position,normal,uv}=geo.attributes,start=this.p.length/3
    const m=cut(key,curve.getLength(),TAU*r,this.serial++),color=tint(c).toArray()
    for(let i=0;i<position.count;i++)this.vertex([position.getX(i),position.getY(i),position.getZ(i)],
      [normal.getX(i),normal.getY(i),normal.getZ(i)],m(uv.getX(i),uv.getY(i)),color)
    for(const i of geo.index.array)this.idx.push(i+start)
    if(!closed)for(const u of [0,1]){
      const off=u*slices*(count+1)
      const a=Array.from({length:count},(_,i)=>[position.getX(i+off),position.getY(i+off),position.getZ(i+off)])
      this.face(a,key,c,curve.getTangentAt(u).multiplyScalar(u?1:-1).toArray())
    }
    geo.dispose()
    return this
  }
  ring(key,[x,y,z],rx,ry,r,c=1,axis='z',steps=16){
    const path=Array.from({length:12},(_,i)=>{
      const a=cos(i*PI/6)*rx,b=sin(i*PI/6)*ry
      return axis==='z'?[x+a,y+b,z]:axis==='y'?[x+a,y,z+b]:[x,y+a,z+b]
    })
    return this.tube(key,path,r,c,steps,true)
  }
  pin(x,y,z,r=.02,key='brass',s=Math.sign(z)||1,c=1){
    if(this.map&&r<.017)return this
    return this.turn(key,[x,y,z-s*.003],[x,y,z+s*r*.6],
      this.map?[[0,r],[1,.67*r]]:[[0,r],[.43,r],[1,r*.59]],6,c)
  }
  finish(name){
    if(!this.p.length)return null
    const g=new T.BufferGeometry()
    for(const [key,buf,n] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2],['color',this.rgb,3]])
      g.setAttribute(key,new T.Float32BufferAttribute(buf,n))
    g.setIndex(this.idx);g.computeBoundingBox();g.computeBoundingSphere()
    const mesh=new T.Mesh(g,this.material)
    mesh.name=name??this.group.name+'.skin'
    mesh.castShadow=this.material!==clear
    mesh.receiveShadow=true
    this.group.add(mesh)
    return mesh
  }
}
export function build(part,map){
  const bins=[]
  function stock(name,drive=null,{parent=part,layer=null,material=solid}={}){
    const board=new Stock(group(parent,name,drive,layer),map,material)
    bins.push(board)
    return board
  }
  function finish(){for(const b of bins)b.finish()}
  return {part,map,stock,finish}
}
