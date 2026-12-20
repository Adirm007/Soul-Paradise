// 所有面在局部坐标展开后才进屋面坐标系。裁切会重建边壁，远近景共用拼口。
import {width,height,zones} from './palette.mjs'
const {abs,min,max,hypot,cos,sin,PI,sqrt}=Math
const EPS=1e-8
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const mul=(a,c)=>[a[0]*c,a[1]*c,a[2]*c]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const norm=a=>mul(a,1/hypot(...a))
const C=(v,a=0,b=1)=>min(b,max(a,v))
export const rect=(x0,x1,z0,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]
export const value=(h,x,z)=>typeof h==='function'?h(x,z):h
export function rand(...args){
  let s=812749
  for(let x of args){
    s=Math.imul(s^x,0x45d9f3b)
    s=Math.imul(s^(s>>>16),0x846ca68b)
  }
  return ((s^(s>>>16))>>>0)/4294967296
}
function area(poly){
  let a=0
  for(let i=0,j=poly.length-1;i<poly.length;j=i++)a+=poly[j][0]*poly[i][1]-poly[j][1]*poly[i][0]
  return a*.5
}
function clean(poly){
  const result=poly.filter(([x,z],i)=>{
    const p=poly[(i+poly.length-1)%poly.length]
    return abs(x-p[0])+abs(z-p[1])>EPS
  })
  if(result.length<3||abs(area(result))<EPS)return []
  return result
}
// 凹缺口遇到斜切平面会分裂成多个环。去掉切线上折返的零宽连接，
// 各自挤出侧面，防止三角化跨过木刺之间的空隙。
function loops(poly){
  if(poly.length<4)return poly.length?[poly]:[]
  const n=poly.length
  for(let i=0;i<n;i++){
    const [x,z]=poly[i],[a,b]=poly[(i+1)%n],dx=a-x,dz=b-z
    const len=Math.hypot(dx,dz)
    for(let j=2;j<n;j++){
      const [u,v]=poly[(i+j)%n]
      if(abs((u-x)*dz-(v-z)*dx)>1e-10*len)continue
      const t=((u-x)*dx+(v-z)*dz)/(len*len)
      if(t<0||t>1)continue
      const q=poly.slice(i).concat(poly.slice(0,i))
      return [...loops(clean(q.slice(1,j+1))),...loops(clean(q.slice(j).concat([q[0]])))]
    }
  }
  return [poly]
}
// 半平面 ax+bz+c >= 0
export function cut(poly,[a,b,c]){
  let q=[]
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [x,z]=poly[j],[X,Z]=poly[i],p=x*a+z*b+c,t=X*a+Z*b+c
    if((p<-EPS)!==(t<-EPS)){
      const u=C(p/(p-t))
      q.push([x+(X-x)*u,z+(Z-z)*u])
    }
    if(t>=-EPS)q.push([X,Z])
  }
  return clean(q)
}
export const boxPlanes=([l,r,t,b])=>[[1,0,-l],[-1,0,r],[0,1,-t],[0,-1,b]]
function subtract(p,planes){
  if(planes.some(([a,b,c])=>p.every(([x,z])=>x*a+z*b+c<=EPS)))return [p]
  const out=[]
  for(const [a,b,c] of planes){
    const v=cut(p,[-a,-b,-c])
    if(v.length)out.push(v)
    p=cut(p,[a,b,c])
    if(!p.length)break
  }
  return out
}
export function clip(poly,mask={}){
  let p=clean(poly)
  for(const plane of mask.planes||[])p=cut(p,plane)
  if(!p.length)return []
  let out=[p]
  for(let hole of mask.holes||[])out=out.flatMap(q=>subtract(q,hole))
  return out.flatMap(loops)
}
function extent(arr){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const [x,z] of arr){x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z)}
  return [x0,x1,z0,z1]
}
export function sample(zone,seed=0,sx=1,sy=1,swap=false){
  const [x,y,w,h]=zones[zone]||[]
  if(!w)throw Error('缺失纹区 '+zone)
  let tw=C(sx,.02),th=C(sy,.03)
  const a=(x+rand(seed,10)*w*(1-tw))/width, b=1-(y+rand(seed,11)*h*(1-th))/height
  return (u,v)=>[a+C(swap?v:u)*tw*w/width,b-C(swap?u:v)*th*h/height]
}
function grain(key,seed,w,h,swap){
  const [,,a,b]=zones[key]
  return sample(key,seed,(swap?h:w)*96/a,(swap?w:h)*96/b,swap)
}
function basis(direction){
  const d=norm(direction),u=norm(cross(abs(d[1])<.92?[0,1,0]:[0,0,1],d))
  return [u,cross(d,u),d]
}
const neutral=p=>p
export class Builder{
  constructor(T,opts={}){
    this.T=T
    this.far=!!opts.far
    this.positions=[];this.normals=[];this.colors=[];this.uvs=[];this.indices=[]
    this.frame=neutral
    this.mask={}
    this.scaleZ=1
    this.log={}
  }
  scope(options,draw){
    const save={}
    for(const k of Object.keys(options)){save[k]=this[k];this[k]=options[k]}
    try{draw()}finally{Object.assign(this,save)}
  }
  section(k,draw){
    const a=this.indices.length
    this.scope({stage:k},draw)
    this.log[k]=(this.log[k]||0)+(this.indices.length-a)/3
  }
  // 所有向量按最终坐标求法线，避免沿斜面缩放后的假高光。
  face(points,uv,shade=1,flip=false){
    const n=points.length,m=this.positions.length/3
    let v=cross(sub(points[1],points[0]),sub(points[2],points[0]))
    let l=hypot(...v)
    if(l<1e-11)return
    // 圆管到方肩之间有扭曲四边面。两片各取自己的面法线。
    if(n===4&&abs(dot(v,sub(points[3],points[0])))>l*1e-7){
      this.face(points.slice(0,3),uv.slice(0,3),shade,flip)
      this.face([points[0],points[2],points[3]],[uv[0],uv[2],uv[3]],shade,flip)
      return
    }
    v=mul(v,(flip?-1:1)/l)
    const tint=Array.isArray(shade)?shade:[shade,shade,shade]
    for(let i=0;i<n;i++){
      this.positions.push(...points[i]);this.uvs.push(...uv[i]);this.colors.push(...tint);this.normals.push(...v)
    }
    for(let i=2;i<n;i++)if(flip)this.indices.push(m,m+i,m+i-1);else this.indices.push(m,m+i-1,m+i)
  }
  tess(profile){
    if(profile.length===3)return [[0,1,2]]
    if(profile.length===4){
      let ok=true
      const sign=Math.sign(area(profile))
      for(let i=0;i<4;i++){
        let a=profile[i],b=profile[(i+1)%4],c=profile[(i+2)%4]
        if(((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))*sign<=EPS)ok=false
      }
      if(ok)return [[0,1,2,3]]
    }
    return this.T.ShapeUtils.triangulateShape(profile.map(([u,v])=>new this.T.Vector2(u,v)),[])
  }
  // 竖向实心切片。给口沿和断边单配端纹，切开后沿用母片 UV。
  solid(poly,lo,hi,key,op={}){
    const pieces=clip(poly,op.mask??this.mask)
    if(!pieces.length)return
    const [l,r,t,b]=op.bounds||extent(poly)
    const {seed=0,tint=1,swap=false,side=key,under=key}=op
    const uv=op.uv|| (op.full?sample(key,seed):grain(key,seed,r-l,(b-t)*this.scaleZ,swap))
    const q=op.project||((x,z)=>uv((x-l)/(r-l),(z-t)/(b-t)))
    const bottom=under===key?q:(()=>{const s=grain(under,seed,r-l,(b-t)*this.scaleZ,swap);return(x,z)=>s((x-l)/(r-l),(z-t)/(b-t))})()
    for(let p of pieces){
      const begin=this.indices.length
      if(area(p)<0)p.reverse()
      const low=p.map(([x,z])=>this.frame([x,value(lo,x,z),z]))
      const high=p.map(([x,z])=>this.frame([x,value(hi,x,z),z]))
      const a=p.map(([x,z])=>q(x,z)),c=p.map(([x,z])=>bottom(x,z))
      const rev=dot(cross(sub(this.frame([1,0,0]),this.frame([0,0,0])),sub(this.frame([0,1,0]),this.frame([0,0,0]))),sub(this.frame([0,0,1]),this.frame([0,0,0])))<0
      for(const ids of this.tess(p)){
        let ccw=area(ids.map(i=>p[i]))>0
        this.face(ids.map(i=>high[i]),ids.map(i=>a[i]),tint,ccw!==rev)
        this.face(ids.map(i=>low[i]),ids.map(i=>c[i]),(op.bottomLight??.73)*tint,ccw===rev)
      }
      for(let i=0,j=p.length-1;i<p.length;j=i++){
        const A=low[j],B=low[i],U=high[i],V=high[j],w=hypot(...sub(B,A)),h=hypot(...sub(V,A))
        const xend=abs(p[i][0]-p[j][0])<EPS
        const cut=op.end&&xend!==swap
        const k=cut?'end'+((seed+i)&3):side
        const tex=grain(k,seed+j,w,h,!!op.vertical)
        this.face([A,B,U,V],[tex(0,1),tex(1,1),tex(1,0),tex(0,0)],tint*(op.sideLight??.85),!rev)
      }
      this.record?.(begin,this.indices.length,key,this.stage)
    }
  }
  box(x0,x1,z0,z1,y0,y1,key,op){
    this.solid(rect(x0,x1,z0,z1),y0,y1,key,op)
  }
  // 等截面或变截面放样。fn(t,u,v) 给出沿路径的各点，两个断面次序相同。
  sweep(profile,fn,key,op={}){
    const begin=this.indices.length
    const {seed=0,tint=1,end=key,steps=[0,1]}=op
    const [l,r,t,b]=extent(profile)
    const pts=steps.map(s=>profile.map(([u,v])=>this.frame(fn(s,u,v))))
    const last=pts.length-1,n=profile.length
    const a=pts[0],f=pts[last]
    const uv=grain(end,seed,r-l,b-t,false)
    const tex=profile.map(([u,v])=>uv((u-l)/(r-l),(v-t)/(b-t)))
    const faces=this.tess(profile)
    if(!faces.length)throw Error('放样轮廓无面积')
    const [i0,i1,i2]=faces[0],d=sub(f[i0],a[i0])
    const reverse=dot(d,cross(sub(a[i1],a[i0]),sub(a[i2],a[i0])))<0
    const res=(area(faces[0].map(i=>profile[i]))*area(profile)<0)!==reverse
    for(const ids of faces){
      const u=ids.map(i=>tex[i])
      this.face(ids.map(i=>a[i]),u,tint*.9,!reverse)
      this.face(ids.map(i=>f[i]),u,tint*.9,reverse)
    }
    for(let i=0,j=n-1;i<n;j=i++){
      const side=op.sides?.[j]||key
      const q=grain(side,seed+i,hypot(...sub(f[i],a[i])),hypot(...sub(a[i],a[j])),op.swap)
      for(let h=1;h<=last;h++){
        const s=steps[h-1],e=steps[h]
        const v=[pts[h-1][j],pts[h-1][i],pts[h][i],pts[h][j]]
        const w=[q(s,0),q(s,1),q(e,1),q(e,0)]
        this.face(v,w,tint*(op.lights?.[j]??1),res)
      }
    }
    this.record?.(begin,this.indices.length,key,this.stage)
  }
  rod(a,b,r,key,op={}){
    const delta=sub(b,a),[u,v]=basis(delta),sides=op.n??(this.far?5:8)
    const shape=Array.from({length:sides},(_,i)=>[r*cos(2*PI*i/sides),r*sin(2*PI*i/sides)])
    this.sweep(shape,(t,x,y)=>add(add(a,mul(delta,t)),mul(add(mul(u,x),mul(v,y)),1+t*((op.tip??1)-1))),key,op)
  }
  stud(a,d,r=.022,k='brass',seed=0){
    if(this.far)return
    let v=norm(d)
    this.rod(add(a,mul(v,-.005)),add(a,mul(v,r*.40)),r*1.16,'iron',{n:7,seed})
    this.rod(add(a,mul(v,r*.35)),add(a,mul(v,r*.94)),r,k,{n:6,tip:.68,seed,tint:1.14})
  }
  finish(){
    const T=this.T,g=new T.BufferGeometry()
    for(const [k,d,c] of [['position',this.positions,3],['normal',this.normals,3],['color',this.colors,3],['uv',this.uvs,2]]){
      g.setAttribute(k,new T.Float32BufferAttribute(d,c))
    }
    g.setIndex(this.indices)
    g.computeBoundingBox();g.computeBoundingSphere()
    g.userData.sections=this.log
    return g
  }
}
