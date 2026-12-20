// 统一的件间接口。运动轴、握把和拼口均以门洞地面中心为原点。
import { anchor, TAU, degrees, sides,dim } from './joinery.mjs'
const {sin,cos,PI}=Math
export const spin=(axis,pivot,angle,input='open')=>({axis,pivot,angle,input})
export const move=(offset,input='open')=>({offset,input})
export const latch=x=>move([x,0,0],'bolt')
export const hinge=(x,z,deg)=>spin('y',[x,0,z],degrees(deg))
export function socket(b,name,point,n,kind){return anchor(b.group,name,point,n,kind)}
export function grip(b,name,x,y,z,s,n=null){
  return socket(b,name,[x,y,z],n??[0,0,s],'grip')
}
export function ports(b,half,h,depth){
  for(const side of sides){
    socket(b,side<0?'west':'east',[half*side,0,0],[side,0,0],'seam')
    socket(b,side<0?'backFace':'frontFace',[0,0,depth*side],[0,0,side],'face')
  }
  socket(b,'crown',[0,h,0],[0,1,0],'seam')
  socket(b,'sill',[0,0,0],[0,-1,0],'base')
}
export function diamond(b,key,x,y,z,w,h,d,c=1){
  b.plate(key,[[x-w/2,y],[x,y-h/2],[x+w/2,y],[x,y+h/2]],z,d,c,.14)
}
export function skin(b,x,y,z,w,h,d,key='iron',s=1){
  const u=w/2,v=h/2
  const pts=[[-.64,-1],[.64,-1],[1,-.64],[1,.64],[.64,1],[-.64,1],[-1,.64],[-1,-.64]]
  b.plate(key,pts.map(([a,p])=>[x+a*u,y+p*v]),z,d,1,.11)
  if(!b.map)for(const k of sides)b.pin(x,y+k*h*.39,z+s*d/2,Math.min(.013,w*.1),'copper',s)
}
export function shield(b,key,x,y,z,w,h,d,c=1){
  b.plate(key,[[-.48,.36],[0,.5],[.48,.36],[.45,-.13],[.30,-.31],[0,-.5],[-.30,-.31],[-.45,-.13]]
    .map(([a,k])=>[x+a*w,y+k*h]),z,d,c,.11)
}
// 套筒和门环。环是真孔，背面保留固定脚。
export function knocker(b,x,y,face,s=1,r=.087,key='brass',name='pull'){
  const z=face+s*.022
  shield(b,'iron',x,y+r*.68,z,r*1.81,r*2.75,.046)
  if(!b.map)shield(b,'copper',x,y+r*.74,z+s*.024,r*1.37,r*2.32,.016,1.08)
  b.rod('lead',[x,y+r,z],[x,y+r,z+s*.063],r*.44,8)
  b.rod(key,[x-r*.47,y+r,z+s*.063],[x+r*.47,y+r,z+s*.063],r*.34,8)
  b.ring(key,[x,y,z+s*.063],r,r*1.11,r*.19,1,'z',18)
  b.pin(x,y+r*1.55,z+s*.031,.014,'brass',s)
  grip(b,name,x,y-r,z+s*(.063+r*.19),s)
}
export function bridgePull(b,x,y,face,s=1,key='brass',length=.26,offset=.107,name='pull'){
  const z=face+s*offset
  for(const k of sides){
    const v=y+k*length*.5
    diamond(b,'iron',x,v,face+s*.011,.126,.166,.027)
    b.rod('copper',[x,v,face],[x,v,z],.024,8)
    b.pin(x,v,z,.03,key,s)
  }
  b.rod(key,[x,y-length*.61,z],[x,y+length*.61,z],.024,9)
  if(!b.map)for(const k of sides)b.rod('copper',[x,y+k*length*.25,z],[x,y+k*length*.35,z],.027,8)
  grip(b,name,x,y,z+s*.024,s)
}
export function rose(b,key,x,y,z,r,s=1,c=1){
  const points=Array.from({length:16},(_,i)=>{
    const a=i*Math.PI/8,w=i%2?.72:1
    return [x+r*w*cos(a),y+r*w*sin(a)]
  })
  b.plate(key,points,z,.018,c,.17)
  b.pin(x,y,z+s*.009,r*.38,'brass',s)
}
export function plinth(b,x,width,d,height=.31,kind='stone',tone=1){
  b.box(kind,[x,height*.33,0],[width,height*.66,d],.023,tone)
  b.box(kind,[x,height*.78,0],[width*.84,height*.26,d*.89],.014,dim(tone,1.15))
  b.box('iron',[x,height*.94,0],[width*.89,height*.14,d*.92],.007)
  if(!b.map)for(const s of sides)b.pin(x,height*.32,s*d*.5,.018,'steel',s,.69)
}
export function ledge(b,x,y,z,w,h,d,key='oak',tone=1){
  b.box(key,[x,y,z],[w,h,d],.014,tone)
  b.box(key,[x,y+h*.5+.016,z],[w+.072,.046,d+.047],.009,dim(tone,1.12))
  b.box(key,[x,y-h*.5-.012,z],[w-.05,.031,d*.95],.008,dim(tone,.68))
}
// 位置盘有一处较长的空档。拨针随真实行程转动，没有发光和文字。
export function indexDisc(stock,x,y,z,r,s=1,profile='round',parent){
  const options={parent,layer:'marker'}
  const base=stock('刻槽座'+s,null,options)
  const needle=stock('指针'+s,spin('z',[x,y,z],-s*PI*.74),options)
  const face=z+s*.025
  if(profile==='shield')shield(base,'copper',x,y,z,r*2.48,r*2.62,.048)
  base.rod('iron',[x,y,z-s*.025],[x,y,face],r,14,.7)
  base.ring('brass',[x,y,face],r*.91,r*.91,r*.083,1,'z',18)
  if(!base.map)for(let i=0;i<7;i++){
    const a=(i-3)*PI*.22
    base.pin(x+r*.71*sin(a),y+r*.71*cos(a),face,r*(i===3?.12:.064),'brass',s)
  }
  const X=x-r*.62*s,Y=y+r*.29
  const h=r*.18+.014
  needle.bar('brass',[x,y,face+s*h],[X,Y,face+s*h],r*.18,.017,.003,1.24)
  diamond(needle,'brass',X,Y,face+s*h,r*.36,r*.38,.023)
  needle.rod('copper',[x,y,face],[x,y,face+s*(h+.013)],r*.2,9)
  needle.pin(x,y,face+s*(h+.013),r*.24,'copper',s)
  socket(needle,'index'+s,[X,Y,face+s*(h+.012)],[0,0,s],'marker')
}
// 留贯通的方孔，水平插销在两脚之间滑动。
export function keeper(b,x,y,z,w,inside,from,key='iron'){
  const s=Math.sign(z),d=inside+.018,L=Math.abs(z+s*(inside+.01)-from)
  for(const k of sides)b.box(key,[x,y+k*(inside+.011),from+s*L/2],[w,.022,L],.003)
  b.box(key,[x,y,z+s*(inside+.012)],[w,2*d,.024],.004)
  b.pin(x,y,z+s*(inside+.024),Math.min(.016,w*.28),'copper',s)
}
export function ironTail(b,x,y,z,s,length,width,key='iron',col=1){
  const a=length*s,w=width
  const p=[[0,-.53],[.13,-.53],[.22,-.38],[.72,-.29],[.81,-.61],[1,0],[.81,.61],[.72,.29],[.22,.38],[.13,.53],[0,.53]]
  b.plate(key,p.map(([v,u])=>[x+a*v,y+u*w]),z,.026,col,.057)
  const face=Math.sign(z)||1
  for(const u of [.13,.55,.819])b.pin(x+a*u,y,z+.014*face,w*.167,'steel',face)
}
// 缺口螺旋嵌线，节制地留在少数固定位置。
export function shell(b,x,y,z,r,s=1,key='brass'){
  const arc=Array.from({length:14},(_,i)=>{
    const a=(i*.117+.11)*TAU,t=r*(1-i*.059)
    return [x+t*cos(a),y+t*sin(a),z]
  })
  b.tube(key,arc,r*.069,1.12,26)
  b.pin(x,y,z,r*.125,key,s)
  if(!b.map)for(let i=0;i<6;i++){
    const a=PI*(.22+i*.225)
    b.pin(x+r*1.12*cos(a),y+r*1.12*sin(a),z-s*r*.046,r*.059,key,s)
  }
}
export function bossBand(b,x,y,z,w,h,d,key='iron',c=1){
  b.box(key,[x,y,z],[w,h,d],.009,c)
  for(const s of sides)b.pin(x,y,z+s*d/2,Math.min(.027,h*.29),'copper',s)
}
export function timberSlats(b,{l,r,lo,hi,n,t,z=0,key='oak',gap=.005,tone=1,hand=0}){
  const step=(r-l)/n
  for(let i=0;i<n;i++){
    const k=hand===i+1?'hand':key,x=l+(i+.5)*step
    const c=dim(tone,[1.02,.74,.94,.67,1.09,.885,.798][i%7])
    b.box(k,[x,(lo+hi)*.5,z],[step-gap,hi-lo,t],.0083,c,{seed:i*19+14,edge:dim(c,.71)})
    if(i>0)b.box('oak',[x-step*.5,(lo+hi)*.5,z],[gap+.004,hi-lo-.024,t*.77],0,.18)
  }
}
