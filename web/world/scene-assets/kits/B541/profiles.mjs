// 整跨中心为原点。纵剖面用 v=1−z 表示从檐边起算的水平进深，h 为沿 Y 的构造高度。
export const profiles=Object.freeze([
  {id:1,title:'劈木瓦陡坡顶',skin:'cedar',pitch:1.26,rows:7,cols:7,lap:.102,drop:.067,lip:.352,cap:'split',flashing:'bronze',strap:'iron',roll:.182},
  {id:2,title:'红陶平瓦屋',skin:'fired',pitch:1.08,rows:8,cols:7,lap:.088,drop:.046,lip:.350,cap:'ridge',flashing:'oxide',strap:'bronze',roll:.174},
  {id:3,title:'板岩屋面',skin:'shale',pitch:.81,rows:8,cols:6,lap:.086,drop:.032,lip:.322,cap:'lead',flashing:'lead',strap:'iron',roll:.155}
].map(p=>Object.freeze({...p,rise:p.pitch*2,step:2/p.rows,slope:Math.hypot(1,p.pitch)})))
export const slopeFrame=(p,base=0)=> ([x,h,z])=>[x,base+(1-z)*p.pitch+h,z]
export const ledger=Object.freeze({rafter:[.04,.151],boarding:[.151,.201],batten:[.201,.273]})
export const lowHeight=(p,q)=>p.lip-p.drop*q-p.drop*(p.id===1?1-Math.min(.74,Math.max(0,q*.6)):1)
export const highHeight=(p,q)=>p.lip-p.drop*q
export function anchors(p,w=2){
  return {
    eave:[[0,0,1],[0,0,1]],high:[[0,p.rise,-1],[0,0,-1]],
    west:[[-w/2,p.pitch,0],[-1,0,0]],east:[[w/2,p.pitch,0],[1,0,0]],
    normal:[[0,p.pitch+.201,0],[0,1/p.slope,p.pitch/p.slope]]
  }
}
export function assignment(node){
  const m=/^ROF_0([123])([ABCD])_([1-5])$/.exec(node)
  if(!m||(+m[3]===5&&m[2]!=='B'))throw RangeError('没有这个屋面单件 '+node)
  return {p:profiles[+m[1]-1],key:m[2]+m[3]}
}
