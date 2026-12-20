// 只提供屋面侧。洞口贯穿瓦、挂瓦条、封板、椽；上装高度与现场光照由使用方决定。
import {boxPlanes} from './mesh.mjs'
import {field,panel} from './panels.mjs'
const {PI,cos,sin,abs,max,min}=Math
export function socket(p,kind){
  if(kind==='C4')return {width:.148,depth:.148,x:.74,z:1.263,y:.008,dir:[0,-1,0],shape:'round'}
  const well=kind==='C1'
  const a=well?.356:.192,c=well?.285:.192,w=well?.096:.114
  return {width:a*2,depth:c*2,a,c,w,x:0,z:0,y:p.pitch*(1+c+w)+p.lip+(well?.136:.19),dir:[0,1,0],shape:'square'}
}
// a,c 是矩形净口的一半。四边各有外、内、端、顶、底面。
function ring(b,a,c,w,lo,hi,key,seed,op={}){
  for(const s of [-1,1]){
    b.box(-a-w,a+w,s<0?-c-w:c,s<0?-c:c+w,lo,hi,key,{end:op.end,seed:seed+s,tint:op.tint})
    b.box(s<0?-a-w:a,s<0?-a:a+w,-c,c,lo,hi,key,{end:op.end,seed:seed+s+7,tint:op.tint,swap:true})
  }
}
export function collar(b,p,o,k){
  const well=k==='C1'
  const {seed}=o,{a,c,w,y:seat}=socket(p,k),A=a+w,C=c+w
  const bore=boxPlanes([-A,A,-C,C])
  panel(b,p,{...o,mask:{holes:[bore]}})
  const bottom=(_,z)=>p.pitch*(1-z)+.052
  const key=well?'weather':'ashlar'
  b.section('闭合洞壁与水平承口',()=>{
    ring(b,a+.018,c+.018,w-.018,bottom,seat-.072,key,seed,{end:well,tint:well?.88:.73})
    ring(b,a,c,w+.025,seat-.072,seat-.034,well?'beam':'ashlar',seed+1,{end:well,tint:1.03})
    ring(b,a,c,w+.043,seat-.036,seat,well?p.flashing:'lead',seed+2)
    // 井沿留一圈干净坐面。深色内衬在外框之内结束，绝不跨过净口。
    ring(b,a,c,.018,bottom,seat-.072,well?'tar':'iron',seed+5,{tint:.66})
    for(let s of [-1,1]){
      for(let f of [-1,1]){
        const x=s*(A+.016),z=f*(C+.018)
        b.box(x-.021,x+.021,z-.021,z+.021,(_,z)=>p.pitch*(1-z)+p.lip+.014,seat-.071,
          well?'iron':'oxide',{vertical:true,seed:seed+7})
      }
    }
  })
  b.section('坡面泛水及背坡分水片',()=>b.scope(field(p),()=>{
    ring(b,A,C,.119,.238,p.lip+.025,p.flashing,seed+9)
    ring(b,A,C,.037,p.lip+.019,p.lip+.103,well?'bronze':'lead',seed+10)
    const d=.158
    b.solid([[-A-.092,-C-.045],[0,-C-d-.079],[A+.092,-C-.045]],
      .262,(x,z)=>p.lip+.028+(-z-C)*.34,p.flashing,{seed:seed+10})
    b.box(-A-.16,A+.16,C+.094,C+.139,p.lip+.006,p.lip+.033,p.strap,{seed:seed+11})
    for(const s of [-1,1])for(const t of [-1,1])
      b.stud([s*(A+.067),p.lip+.025,t*(C+.065)],[0,1,0],.017,well?'brass':'iron')
  }))
  b.section(well?'井裙木板与铁攀':'耐火砌圈和铅裙',()=>{
    const faceY=(1-C)*p.pitch+p.lip+.099
    const span=seat-.071-faceY
    const rows=Math.ceil(span/(well?.151:.136))
    for(let j=0;j<rows;j++){
      const y=faceY+j*span/rows,dy=span/rows-.005
      if(well){
        b.box(-A+.013,A-.013,C-.012,C+.011,y,y+dy,j%2?'board':'split',{seed:seed+j,end:true,tint:.87})
      }else{
        const split=j%2?-.069:.071
        for(const [l,r] of [[-A+.008,split-.004],[split+.004,A-.008]])
          b.box(l,r,C-.006,C+.016,y,y+dy,'ashlar',{seed:seed+j*31+(r>0?3:0),tint:.96+(.07*(j%2))})
      }
    }
    for(const s of [-1,1]){
      const x=s*(A-.059)
      b.box(x-.021,x+.021,C+.009,C+.033,faceY-.007,seat-.071,well?'iron':'oxide',{seed,vertical:true})
      for(const y of [faceY+.05,seat-.112])
        b.stud([x,y,C+.033],[0,0,1],.016,well?'brass':'lead')
      const l=s<0?-A-.014:A-.002,r=s<0?-A+.002:A+.014
      for(let j=1;j<rows;j++){
        const y=faceY+j*span/rows
        const z=max(-C,1-(y-p.lip-.098)/p.pitch)
        if(z<C-.01)b.box(l,r,z,C,y-.007,y+.004,well?'tar':'iron',{seed:j,swap:true})
      }
    }
    if(well&&!b.far){
      const y=seat-.155
      b.box(-.111,.111,C+.005,C+.028,y-.014,y+.014,p.flashing,{seed})
      b.stud([0,y,C+.028],[0,0,1],.02,'lead')
    }
  })
}
export function wallSide(b,p,o){
  const {seed}=o
  panel(b,p,{...o,limits:[-.5,.5],offset:o.offset-.5})
  b.scope(field(p),()=>b.section('墙边折缝与阶梯盖片',()=>{
    b.box(.298,.5,-1,1,.247,p.lip+.028,p.flashing,{seed,swap:true})
    b.box(.305,.326,-1,1,p.lip+.014,p.lip+.048,'lead',{seed,swap:true})
    b.box(.461,.5,-1,1,p.lip+.022,p.lip+.301,'oxide',{seed,swap:true})
    for(let j=0;j<p.rows;j++){
      const z=-1+p.step*j,t=p.lip+.214
      b.box(.438,.464,z,z+p.step,p.lip+.025,(_,v)=>t+.071*(v-z)/p.step,p.flashing,
        {seed:seed+j,tint:j%2?.86:1,swap:true})
      b.box(.432,.44,z,z+.014,p.lip+.026,t,'lead',{seed:seed+j})
      b.stud([.436,t-.044,z+.06],[-1,0,0],.013,'brass',j)
    }
    b.box(.415,.5,-1,1,p.lip+.259,p.lip+.308,p.strap,{seed,swap:true})
    b.box(.407,.439,-1,1,p.lip+.25,p.lip+.267,'lead',{seed,swap:true})
  }))
}

// 方槽向右下倾，圆形水喉贯穿槽底。四方肩到圆管采用同心放样，内部无盖片。
function throat(b,cx,cz,y0,y1,r0,r1,d0,d1,key,seed,tint=1){
  const n=b.far?8:16
  const ring=(i,r)=>{
    const a=i*2*PI/n,u=cos(a),v=sin(a)
    const k=r<0?-r/max(abs(u),abs(v)):r
    return [cx+u*k,cz+v*k]
  }
  for(let i=0;i<n;i++){
    const poly=[ring(i,r0),ring(i,r1),ring(i+1,r1),ring(i+1,r0)]
    const outer=[ring(i,d0),ring(i,d1),ring(i+1,d1),ring(i+1,d0)]
    const shape=[[0,0],[1,0],[1,1],[0,1]]
    b.sweep(shape,(t,u,v)=>{
      const k=v?3-u:u,[x,z]=poly[k],[a,c]=outer[k]
      return [x+(a-x)*t,y0+(y1-y0)*t,z+(c-z)*t]
    },key,{seed:seed+i,tint,lights:[.88,1,.88,.48]})
  }
}
export function drain(b,p,{seed}){
  const {x,z,y}=socket(p,'C4'),k=p.flashing
  const fall=x=>.103+max(0,.615-x)*.025
  b.section('檐槽与卷边',()=>{
    const head=(x)=>fall(x)+.023
    const hole=boxPlanes([x-.125,x+.125,z-.125,z+.125])
    b.box(-.11,1,z-.125,z+.125,fall,head,k,{mask:{holes:[hole]},seed,tint:.72})
    for(let s of [-1,1]){
      const a=z+.125*s,c=z+.152*s
      for(const [l,r] of [[-.11,.615],[.615,1]])b.box(l,r,min(a,c),max(a,c),fall,.23,k,{seed:seed+s})
      b.rod([-.11,.23,c],[1,.23,c],.019,p.id===1?'bronze':'lead',{n:8,seed})
      const d=s<0?-.11:.98
      b.box(d,d+.02,z-.125,z+.125,fall,.234,k,{seed:seed+s+7})
    }
    for(let c of [-.044,.32,.537,.936]){
      const y=fall(c)
      b.box(c-.023,c+.023,z-.164,z+.164,y-.02,y+.002,p.strap,{seed,swap:true})
      b.box(c-.023,c+.023,z+.15,z+.164,y-.018,.216,p.strap,{seed})
      b.box(c-.023,c+.023,1.064,z-.15,y-.016,.207,p.strap,{seed,swap:true})
      b.stud([c,.185,z+.164],[0,0,1],.015,'brass')
    }
  })
  b.section('开口水喉',()=>{
    throat(b,x,z,y,.079,.074,.098,.074,.098,'iron',seed)
    throat(b,x,z,.079,.103,.074,.098,.074,-.125,k,seed+4)
    throat(b,x,z,.103,.126,.074,-.125,.079,-.125,k,seed+6,.81)
    throat(b,x,z,.031,.054,.098,.111,.098,.111,p.id===1?'lead':'bronze',seed+11)
    if(!b.far)throat(b,x,z,.126,.136,.079,.092,.081,.091,'lead',seed+23)
  })
}
export function openings(b,p,k,o){
  if(k==='C1'||k==='C2')collar(b,p,o,k)
  if(k==='C3')wallSide(b,p,o)
  if(k==='C4')drain(b,p,o)
}
