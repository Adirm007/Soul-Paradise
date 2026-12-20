// 借用 LIT-01 v1 的 Smith，保留截面、弯管、铆钉及按材质合并。
// 钣金与锻条。局部长度 1 对应 96 近景纹素。每个可拆件按材质合并。
export const TAU=2*Math.PI;
export const steps=(n,f)=>Array.from({length:n},(_,i)=>f(i));
export const polar=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r];
export const local=a=>(x,y,r)=>[x*Math.cos(a)+r*Math.sin(a),y,-x*Math.sin(a)+r*Math.cos(a)];
export const add=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]);
export const sub=(a,b)=>add(a,b,-1);
export const len=a=>Math.hypot(...a);
export const unit=a=>{const d=len(a);if(d<1e-10)throw Error('零向量');return a.map(x=>x/d);};
export const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
export const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
export const facing=a=>polar(a,1,0);
const shade=s=>Array.isArray(s)?s:[s,s,s];

export class Smith {
  constructor(T){this.T=T;this.stocks=new Map();}
  // 一个平面内的三角、四边形或凸多边形。复杂孔板已经在外部剖分。
  face(m,pts,uv,ink=1,out=null,tones=null){
    const n=pts.length;
    const normal=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
    if(len(normal)<1e-11)throw Error('退化面 '+m+JSON.stringify(pts));
    const rev=out&&dot(normal,out)<0;
    if(!this.stocks.has(m))this.stocks.set(m,{pos:[],uv:[],color:[],idx:[]});
    const s=this.stocks.get(m),i0=s.pos.length/3;
    for(let i=0;i<n;i++){
      s.pos.push(...pts[i]);
      s.uv.push(...uv[i]);
      s.color.push(...shade(tones?.[i]??ink));
    }
    for(let i=1;i+1<n;i++) s.idx.push(i0,i0+(rev?i+1:i),i0+(rev?i:i+1));
  }
  // 由外向上、沿内圈向下闭合。[半径,高度,亮度,从本点起的材料]。
  spin(m,profile,count=12,phase=Math.PI/count,center=[0,0,0]){
    const da=TAU/count;
    let v=.137+center[1],skin=m;
    for(let j=1;j<profile.length;j++){
      const [r,y,t=1,next]=profile[j-1], [R,Y,T=1]=profile[j];
      skin=next??skin;
      const V=v+Math.hypot(R-r,Y-y);
      // 每节沿中线量实际弦长，锥形面宽窄变化处在棱线换段。
      const repeats=count*(R+r)*Math.sin(da*.5);
      for(let i=0;i<count;i++){
        const a=phase+i*da,b=a+da,u=i*repeats/count,U=(i+1)*repeats/count;
        const point=(angle,d,h)=>add(center,polar(angle,d,h));
        const A=point(a,r,y),B=point(b,r,y),C=point(b,R,Y),D=point(a,R,Y);
        const flat=p=>[p[0]+.5,p[2]+.5];
        if(!r)this.face(skin,[A,C,D],[A,C,D].map(flat),1,null,[t,T,T]);
        else if(!R)this.face(skin,[A,B,C],[A,B,C].map(flat),1,null,[t,t,T]);
        else this.face(skin,[A,B,C,D],y===Y?[A,B,C,D].map(flat):[[u,v],[U,v],[U,V],[u,V]],1,null,[t,t,T,T]);
      }
      v=V;
    }
  }
  // 以曲线所在平面的法向导引截面。点列可逐点收分，首尾封口可选。
  pipe(m,path,r,guide,n=5,ink=1,close=true,phase=0){
    const radii=Array.isArray(r)?r:path.map(()=>r);
    const frames=path.map((p,i)=>{
      const d=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      const h=unit(cross(guide,d)),g=cross(d,h);
      return steps(n,j=>{
        const a=TAU*j/n+phase;
        return add(add(p,h,Math.cos(a)*radii[i]),g,Math.sin(a)*radii[i]);
      });
    });
    const span=TAU*Math.max(...radii);
    let v=path[0][1];
    for(let i=1;i<frames.length;i++){
      const A=frames[i-1],B=frames[i],V=v+len(sub(path[i],path[i-1]));
      for(let j=0;j<n;j++){
        const k=(j+1)%n,u=.321+span*j/n,U=.321+span*(j+1)/n;
        this.face(m,[A[j],A[k],B[k],B[j]],[[u,v],[U,v],[U,V],[u,V]],ink);
      }
      v=V;
    }
    if(close)for(const index of [0,path.length-1]){
      const pts=frames[index];
      const uv=pts.map((_,i)=>[.5+radii[index]*Math.cos(i*TAU/n),.5+radii[index]*Math.sin(i*TAU/n)]);
      this.face(m,pts,uv,ink,sub(path[index],path[index===0?1:index-1]));
    }
  }
  // 面板的坐标在局部 XY。厚度朝观察一侧，tintEdge 仅用于切边。
  plate(m,angle,xy,r,d,ink=1,tintEdge=.62){
    const pt=local(angle),a=xy.map(([x,y])=>pt(x,y,r)),b=xy.map(([x,y])=>pt(x,y,r+d));
    const uv=xy.map(([x,y])=>[x+.5,y]);
    this.face(m,a,uv,tintEdge,facing(angle+Math.PI));
    this.face(m,b,uv,ink,facing(angle));
    const center=a.reduce((p,q)=>add(p,q,1/a.length),[0,0,0]);
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length,u=len(sub(a[i],a[j]));
      this.face(m,[a[i],a[j],b[j],b[i]],[[0,r],[u,r],[u,r+d],[0,r+d]],tintEdge,sub(a[i],center));
    }
  }
  stud(m,a,r,y,radius,ink=1,x=0){
    const p=local(a);
    this.pipe(m,[p(x,y,r),p(x,y,r+radius*.62)],[radius,radius*.72],[0,1,0],6,ink,true,Math.PI/6);
  }
  group(name,finishes){
    const T=this.T,group=new T.Group();group.name=name;
    for(const [kind,s] of this.stocks){
      if(!finishes[kind])throw Error('无材质 '+kind);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(s.pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(s.color,3));
      g.setIndex(s.idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
      const mesh=new T.Mesh(g,finishes[kind]);
      mesh.name=name+'/'+kind;
      mesh.userData.surface=kind;
      mesh.castShadow=mesh.receiveShadow=kind!=='glass'&&kind!=='wick';
      if(mesh.material.transparent){mesh.renderOrder=3;mesh.castShadow=false;}
      group.add(mesh);
    }
    return group;
  }
}
