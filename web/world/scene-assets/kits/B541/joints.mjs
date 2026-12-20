import {boxPlanes,sample,rand} from './mesh.mjs'
import {slopeFrame} from './profiles.mjs'
import {panel,field} from './panels.mjs'
const {abs,cos,sin,PI,SQRT2,min,max}=Math
// 主脊的截面按系列分开制作。原点落在两片上端的基线，不跟随外皮高度。
function crestProfile(p){
  const a=p.pitch
  if(p.id===1)return [[-.203,.274-.203*a],[-.203,.397-.203*a],[-.187,.434-.187*a],
    [-.026,.439-.026*a],[.028,.439-.028*a],[.182,.431-.182*a],[.203,.398-.203*a],
    [.203,.274-.203*a],[0,.246]]
  if(p.id===2){
    const curve=Array.from({length:13},(_,i)=>[-.193*cos(PI*i/12),.234+.223*sin(PI*i/12)])
    return [[-.193,.24-.193*a],...curve,[.193,.24-.193*a],[0,.262]]
  }
  return [[-.184,.237-.184*a],[-.184,.386-.184*a],[-.153,.382-.153*a],[-.073,.382-.073*a],
    [-.049,.352],[-.044,.395],[-.029,.424],[.029,.424],[.044,.395],[.049,.352],
    [.073,.382-.073*a],[.153,.382-.153*a],[.184,.386-.184*a],[.184,.237-.184*a],[0,.246]]
}
function capRib(p){
  const cap=crestProfile(p)
  const outer=cap.slice(1,-2)
  const inner=outer.slice().reverse().map(([x,y])=>[x*.966,y-.015])
  return [...outer.map(([x,y])=>[x*1.042,y+.019]),...inner]
}
export function ridge(b,p,{seed=541}={}){
  const section=crestProfile(p),count=[0,2,5,3][p.id]
  b.section('脊托与主脊',()=>{
    b.box(-1,1,-.055,.055,.164,.315,p.id===2?'ashlar':'tar',{end:true,seed})
    for(let j=0;j<count;j++){
      let x=-1+j*2/count
      b.sweep(section,(t,u,y)=>[x+2*t/count,y,u],p.cap,
        {end:p.id===1?'end0':p.cap,seed:seed+53*j,tint:.92+rand(seed,j)*.21})
    }
    if(p.id===3)b.rod([-1,.416,0],[1,.416,0],.041,'lead',{n:10,seed})
  })
  b.section('压条和封箍',()=>{
    const positions=p.id===1?[-.83,0,.83]:p.id===2?[-.973,-.6,-.2,.2,.6,.973]:[-.91,-1/3,1/3,.91]
    for(const [j,x] of positions.entries()){
      const w=p.id===2?.025:.033
      const key=p.id===1?'iron':p.id===2?'ridge':'lead'
      b.sweep(capRib(p),(t,u,v)=>[x+(2*t-1)*w,v,u],key,{seed:seed+5*j,tint:p.id===2?1.17:.88})
      if(p.id===3)b.rod([x-w,.416,0],[x+w,.416,0],.052,'lead',{n:10,seed:seed+j})
      if(p.id!==2)for(const s of [-1,1])b.stud([x,(p.id===3?.405:.457)-.125*p.pitch,.128*s],[0,1,p.pitch*s],.016,p.id===1?'brass':'lead',j)
    }
    if(p.id===1&&!b.far)for(const s of [-1,1]){
      // 倒角压木的一道实际裂口，以深色木芯衔接断续的烘干纹。
      const cuts=[[-.633,.092],[-.483,.103],[-.42,.102],[-.373,.115],[-.168,.131],[-.413,.117],[-.478,.111]]
      b.solid(cuts.map(([x,z])=>[x,z*s]),(_,z)=>.412-p.pitch*abs(z),(_,z)=>.440-p.pitch*abs(z),'tar',{tint:.45})
    }
  })
}
function arc(b,pos,r1,r2,a0,a1,thickness,key,seed){
  const [x,y,z]=pos
  const n=max(3,Math.ceil((a1-a0)*4.2))
  const pts=Array.from({length:n+1},(_,i)=>a0+i*(a1-a0)/n)
  const path=pts.map(a=>[r2*cos(a),r2*sin(a)]).concat(pts.slice().reverse().map(a=>[r1*cos(a),r1*sin(a)]))
  b.sweep(path,(t,u,v)=>[x+t*thickness,y+v,z+u],key,{seed})
}
export function stopper(b,p,{seed=541}={}){
  b.section('封端与滴尖',()=>{
    b.sweep(crestProfile(p),(t,u,v)=>[.087*t,v,u],p.cap,{seed,end:p.id===1?'end3':p.cap,tint:.87})
    const face=[[-.177,.203],[-.154,.304],[-.103,.39],[0,.445],[.103,.39],[.154,.304],
      [.177,.203],[.114,.112],[.068,.066],[0,.008],[-.068,.066],[-.114,.112]]
    b.sweep(face,(t,u,v)=>[.074+t*.044,v,u],p.strap,{seed})
    b.sweep(face,(t,u,v)=>[.118+t*.015,.213+(v-.213)*.85,u*.85],p.id===3?'lead':p.cap,{seed})
    b.rod([.13,.233,0],[.145,.233,0],.128,'iron',{n:16,seed})
    // 缺了一段的测深环。内侧第二圆心偏向下方，盐珠只围绕旧孔。
    if(!b.far){
      arc(b,[.145,.233,0],.095,.12,.74,6.49,.014,p.id===3?'lead':'bronze',seed+2)
      arc(b,[.143,.216,-.008],.052,.069,-.54,4.32,.021,'brass',seed)
      b.rod([.145,.221,-.007],[.165,.221,-.007],.03,'bronze',{n:8,seed})
      b.stud([.165,.221,-.007],[1,0,0],.018,'brass')
      for(const a of [1.57,3.14,4.71,6.28])b.stud([.159,.233+.108*sin(a),.108*cos(a)],[1,0,0],.009,'brass')
      for(const y of [.067,.38])b.stud([.133,y,0],[1,0,0],.013,'lead')
    }
  })
}

// 两片同坡三角面交于 x=z。阳角取较低面，阴角取较高面。
// 按斜线里程 v 与横距 d 展开，并在整个方形边界裁掉多出的压条。
function diagonal(b,p,a,c,start,end,lo,hi,key,seed,tint=1){
  const xy=(v,d)=>[1-v+d/SQRT2,1-v-d/SQRT2]
  const poly=[xy(start,a),xy(end,a),xy(end,c),xy(start,c)]
  const y=h=>(x,z)=>p.pitch*(1-(x+z)*.5)+h((x-z)/SQRT2)
  const tex=sample(key,seed,min(1,(end-start)*Math.hypot(2,p.pitch)*96/224),min(1,(c-a)*96/44))
  const project=(x,z)=>tex((1-(x+z)*.5-start)/(end-start),((x-z)/SQRT2-a)/(c-a))
  b.solid(poly,y(lo),y(hi),key,{mask:{planes:boxPlanes([-1,1,-1,1])},project,seed,tint,end:p.id===1})
}
export function elbow(b,p,o,hip){
  const sign=hip?1:-1
  for(const mirror of [false,true]){
    // 第二面绕 Y 转 90°，沿瓦列的局部 X 随之反向，延长时仍能按原序取纹。
    const frame=([x,y,z])=>mirror?[z,(1-z)*p.pitch+y,-x]:[x,(1-z)*p.pitch+y,z]
    const across=mirror?sign:-sign
    const mask={planes:[[across,sign,0]]}
    const tileMask={planes:[[across,sign,hip?-.026:-.169]]}
    panel(b,p,{...o,frame,mask,tileMask})
  }
  const a=p.pitch/SQRT2
  b.section(hip?'斜脊与收缝':'折底汇水沟',()=>{
    for(const s of [-1,1]){
      const course=(d1,d2,v0,v1,y0,y1,key,seed,tint)=>diagonal(b,p,d1*s,d2*s,v0,v1,
        d=>y0(abs(d)),d=>y1(abs(d)),key,o.seed+seed,tint)
      const mat=hip?p.cap:p.flashing
      const count=hip?[0,3,8,4][p.id]:4
      const slope=d=>(hip?-1:1)*a*d
      const w=hip?.143:.157
      const round=hip&&p.id===2
      const top=d=>hip?(round?.281+.188*Math.sqrt(max(0,1-(d/w)**2)):.428+slope(d)):.278+slope(d)
      const facets=round?(b.far?3:6):1
      for(let j=0;j<count;j++){
        const v0=j*2/count,v1=(j+1)*2/count
        for(let f=0;f<facets;f++){
          const lo=w*sin(f*PI/(2*facets)),hi=w*sin((f+1)*PI/(2*facets))
          course(lo,hi,v0,v1,d=>.239+slope(d),top,mat,j,s<0?.96:1)
          if(j>0){
            const rib=hip?(p.id===1?'iron':mat):'oxide'
            const k=hip?.024:.008
            course(lo,hi,v0-.018,v0+.018,d=>top(d)-.006,d=>top(d)+k,rib,j+4,1.05)
          }
        }
      }
      if(hip){
        if(p.id===3)course(0,.038,0,2,d=>top(d)-.005,d=>.481-d*1.1,'lead',52)
        if(p.id===1)for(const t of [2/3,4/3]){
          const d=.112*s
          b.stud([1-t+d/SQRT2,t*p.pitch+top(.112)+.024,1-t-d/SQRT2],
            s>0?[p.pitch,1,0]:[0,1,p.pitch],.021,'brass',31)
        }
      }else{
        // 两道折边挡回流，中缝较低。仅在切边下方留防水衬板。
        course(.085,.108,0,2,d=>.267+slope(d),d=>.316+slope(d),'lead',4)
        course(0,.027,0,2,d=>.276+slope(d),d=>.281+slope(d),'oxide',19,.59)
      }
    }
  })
}
export function stepJoint(b,p,o){
  const lift=o.lift??.72
  if(!(lift>=.36&&lift<=1.08))throw RangeError('高低接缝支持 0.36 至 1.08 格')
  panel(b,p,{...o,limits:[-1,0],frame:slopeFrame(p,lift)})
  panel(b,p,{...o,limits:[0,1]})
  b.scope(field(p),()=>b.section('错层封边与阶梯泛水',()=>{
    const rows=Math.ceil(lift/.187)
    for(let j=0;j<rows;j++){
      const y0=.223+j*lift/rows
      b.box(-.057,.015,-1,1,y0,y0+lift/rows,'weather',{seed:o.seed+17*j,end:true,swap:true,tint:j%2?.78:1})
    }
    b.box(-.077,.054,-1,1,lift+.165,lift+.329,'beam',{swap:true,end:true,seed:o.seed})
    b.box(-.106,.072,-1,1,lift+.316,lift+p.lip+.041,p.flashing,{swap:true,seed:o.seed})
    b.box(.05,.072,-1,1,lift+.235,lift+.33,p.strap,{swap:true,seed:o.seed})
    b.box(.015,.154,-1,1,.302,p.lip+.015,p.flashing,{swap:true,seed:o.seed})
    for(let i=0;i<p.rows;i++){
      const z0=-1+i*p.step,z1=z0+p.step
      b.box(.015,.036,z0,z1,.283,p.lip+.158,p.flashing,{seed:o.seed+i,swap:true,tint:i%2?1:.87})
      b.box(.031,.047,z0,z1,p.lip+.135,p.lip+.184,'lead',{seed:o.seed+i,swap:true})
      if(!b.far&&i%2===0)b.stud([.047,p.lip+.154,z0+.11],[1,0,0],.014,'brass',i)
    }
  }))
}
export function joints(b,p,k,o){
  if(k==='B1')ridge(b,p,o)
  if(k==='B2'||k==='B3')elbow(b,p,o,k==='B2')
  if(k==='B4')stepJoint(b,p,o)
  if(k==='B5')stopper(b,p,o)
}
