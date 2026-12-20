// OBJ-01 · 由木料的真实截面挤出，倒角前后各留一圈边。所有坐标都在根节点局部。
import { oakUV, regions } from './oak.mjs'

export function joinery(T) {
  const pos=[], colors=[], uv=[], idx=[]
  let serial=0
  const unit=(x,y)=>[x/Math.hypot(x,y),y/Math.hypot(x,y)]
  const sub=([x,y],[a,b])=>[x-a,y-b]
  const dot=([x,y],[a,b])=>x*a+y*b
  const cross=([x,y],[a,b])=>x*b-y*a
  const rot=([x,y])=>[-y,x]
  const scale=(a,s)=>a.map(t=>t*s)
  const add=(a,b)=>a.map((t,i)=>t+b[i])
  function beam(points,axes,lo,hi,b,grain,tone,opt={}) {
    const n=points.length, id=serial++
    const [u,v,z]=axes
    const p=points.slice()
    if(p.reduce((area,q,i)=>area+cross(q,p[(i+1)%n]),0)<0) p.reverse()
    const edge=p.map((q,i)=>unit(...sub(p[(i+1)%n],q)))
    // 桌板内拼边只刨一小刀，外沿保留较宽的磨面。
    const lip=edge.map(([du,dv],i)=>{
      if (opt.board==null) return b
      if (Math.abs(dv)<.001 && Math.abs(p[i][1])<.38) return .0036
      return Math.abs(du)<.26?.018:b
    })
    const inset=p.map((q,i)=>{
      const j=(i+n-1)%n, a=rot(edge[j]), d=rot(edge[i]), cos=dot(a,d)
      if (cos>.99999) return add(q,scale(d,lip[i]))
      const w=(lip[j]-cos*lip[i])/(1-cos*cos)
      return add(add(q,scale(a,w)),scale(d,lip[i]-cos*w))
    })
    function lift([a,d],t) {
      const point=[]
      point[u]=a; point[v]=d; point[z]=t
      return point
    }
    const center=[0,1,2].map(axis=>{
      const values=p.map(q=>lift(q,(lo+hi)/2)[axis])
      return (Math.min(...values)+Math.max(...values))*.5
    })
    const crossAxes=[[2,1],[0,2],[0,1]][grain]
    function coords(q,normal,kind) {
      const delta=q.map((x,i)=>x-center[i])
      if (kind==='high' && opt.board!=null)
        return oakUV(regions.boards[opt.board],q[0]/1.936+.5,(q[2]-opt.z0)/(opt.z1-opt.z0))
      if (opt.fascia && kind==='high')
        return oakUV(regions.edge,q[0]/1.6+.5,(.678-q[1])/.244)
      if (Math.abs(normal[grain])>.7) {
        const [a,d]=crossAxes
        const face=normal[grain]>0 ? 1 : 0
        const region=(id+face)%2?regions.endA:regions.endB
        const s=opt.endScale??1
        const mid=region===regions.endA?[.56,.45]:[.35,.56]
        // 同一长板两端沿同一圈纹，板材取自不同弦切高度。
        const [du,dv]=opt.board!=null
          ? [[.069,-.158],[-.042,.014],[.014,.151],[-.14,-.079]][opt.board]
          : [opt.peg?0:.5-mid[0],(id%3-1)*.022]
        return oakUV(region,mid[0]+du+delta[a]*s,mid[1]+dv-delta[d]*s)
      }
      const [a,d]=crossAxes
      const k=Math.abs(normal[a])>Math.abs(normal[d])?d:a
      const t=delta[k]*(k===1?-1:1)
      const start=128+(id*71%55-27)
      const offset=opt.board!=null ? [24,44,60,73][opt.board] :
        25+(id*37+Math.sign(normal[3-grain-k])*12+12)%46
      return oakUV(regions.long,(start+delta[grain]*96)/256,(offset+t*96)/96)
    }
    const right=(u+1)%3===v
    function face(vertices,triangles,normal,kind,factor) {
      const start=pos.length/3
      for(const q of vertices) {
        pos.push(...q)
        const shade=(opt.ao?.(q)??1)*tone*factor
        colors.push(shade,shade,shade)
        uv.push(...coords(q,normal,kind))
      }
      for(const [a,d,e] of triangles) idx.push(start+a,start+(right?d:e),start+(right?e:d))
    }
    const up=[0,0,0]; up[z]=1
    const cut=T.ShapeUtils.triangulateShape(inset.map(q=>new T.Vector2(...q)),[])
    face(inset.map(q=>lift(q,hi)),cut,up,'high',1)
    face(inset.map(q=>lift(q,lo)),cut.map(([i,j,k])=>[i,k,j]),scale(up,-1),'low',z===1?.69:1)
    const tris=[[0,1,2],[2,3,0]]
    const high=hi-b, low=lo+b
    for(let i=0;i<n;i++) {
      const j=(i+1)%n
      const outward=lift([edge[i][1],-edge[i][0]],0)
      const a=lift(p[i],low), c=lift(p[j],low), d=lift(p[j],high), e=lift(p[i],high)
      const top=opt.board!=null, seam=top&&lip[i]<.005
      face([a,c,d,e],tris,outward,'body',seam?.34:top?.94:1)
      if (b) {
        const worn=top ? (seam?.53:1.55+.32*Math.sin(i*19+id)) : 1.21
        face([e,d,lift(inset[j],hi),lift(inset[i],hi)],tris,outward,'rim',worn)
        face([lift(inset[i],lo),lift(inset[j],lo),c,a],tris,outward,'rim',top?.73:worn)
      }
    }
  }
  function finish() {
    const g=new T.BufferGeometry()
    g.name='OBJ-01/trestle'
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
  return {beam,finish}
}
