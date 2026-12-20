import {PI} from './form.mjs'
import {gallery} from './gallery.mjs'
import {portal} from './portals.mjs'

export const rise=.36
const sides=['north','east','south','west']
// 只接受已经确认的水平直线路径。首尾是楼内门格，地板由宿主铺设。
export function spanFromPath(k,path,options={}){
  if(!Array.isArray(path)||path.length<3)throw RangeError('需要带两端门格的平廊')
  const a=path[0],b=path.at(-1),dx=path[1].x-a.x,dz=path[1].z-a.z
  if(!Number.isInteger(dx)||Math.abs(dx)+Math.abs(dz)!==1||
    path.some((p,i)=>p.y!==a.y||p.x!==a.x+i*dx||p.z!==a.z+i*dz)){
    throw RangeError('请按真实楼梯与转角另选部件')
  }
  const lengths=options.lengths??Array(path.length-2).fill(1)
  if(lengths.reduce((n,l)=>n+l,0)!==path.length-2)throw RangeError('跨长与通路节点不合')
  const g=gallery(k,{...options,lengths})
  g.position.set((a.x+b.x)/2,a.y*rise,(a.z+b.z)/2)
  g.rotation.y=-Math.atan2(dz,dx)
  return g
}
// 这里的 deck、side 和 offsets 均取自可见现场。没有门时不生成模型。
// 按墙线定位，门槛向室内退半个厚度。沿边楼面需按门槛占位开槽。
export function portalOnSide(k,deck,side,offsets,{low=false}={}){
  const i=sides.indexOf(side)
  if(i<0)throw RangeError('未知楼面边')
  const doors=[...new Set(offsets)].sort((a,b)=>a-b)
  if(!doors.length)return null
  const half=(i%2?7:9)/2
  if(doors.length>2||doors.some(x=>!Number.isFinite(x)||Math.abs(x)+1.07>half)||
      doors.length===2&&doors[1]-doors[0]!==2)throw RangeError('请按实际门距和墙长选门框')
  const obj=portal(k,{pair:doors.length===2,offset:doors.at(-1),sillZ:.25,low})
  const yaw=-PI*.5*i,d=(i%2?9:7)/2
  obj.rotation.y=yaw
  obj.position.set(deck.x-Math.sin(yaw)*d,deck.y*rise,deck.z-Math.cos(yaw)*d)
  return obj
}
