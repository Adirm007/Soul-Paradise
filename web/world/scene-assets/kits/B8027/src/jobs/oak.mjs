// OBJ-01 v1 · 油木材质。坐标以 PNG 左上角为原点，长度单位为纹素。
export const ramp = [
  '#2a1921','#3b2427','#50352d','#67382d','#794332','#905036',
  '#a7603c','#b97244','#cb8951','#dea366','#edbc7e','#ffda9e'
]
export const regions = {
  boards: [16,64,112,160].map(y => [16,y,192,24]),
  edge: [16,208,192,32],
  long: [240,16,256,96],
  endA: [240,144,96,96],
  endB: [368,144,96,96]
}
// u 从 0 到 1 顺纤维，v 从 0 到 1 横切纤维。边界取外缘，像素中心在半格处。
export function oakUV([x,y,w,h],u,v) {
  return [(x+u*w)/512,1-(y+v*h)/256]
}
const rgb = ramp.map(hex => hex.slice(1).match(/../g).map(v => parseInt(v,16)))
const width=512, height=256
const albedo=new Uint8Array(width*height*3), rough=new Uint8Array(width*height)
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const {sin,cos,hypot,abs,exp,PI,atan2,floor,round}=Math
function random(seed) {
  let s=seed
  return () => ((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
}
function ink(i) {
  const k=clamp(i,0,rgb.length-1.001), n=floor(k)
  return rgb[n].map((a,c)=>round(a+(rgb[n+1][c]-a)*(k-n)))
}
function stamp([ox,oy,w,h], field, polish=0, pad=12) {
  for (let y=-pad;y<h+pad;y++) for (let x=-pad;x<w+pad;x++) {
    const i=(oy+y)*width+ox+x, j=clamp(y,0,h-1)*w+clamp(x,0,w-1)
    const t=field[j], color=ink(t)
    albedo.set(color,i*3)
    rough[i]=round(clamp(227-(t-3)*10-polish,120,244))
  }
}
// 阶梯笔触，边线只画断续的明暗，避免每一道木纤维都同样清晰。
function brush(w,h) {
  const field=new Float32Array(w*h)
  function dot(x,y,c,opacity=1) {
    x=round(x); y=round(y)
    if (x<0||x>=w||y<0||y>=h) return
    const i=y*w+x
    field[i] += (c-field[i])*opacity
  }
  function line(points,c,a=1) {
    for (let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], dx=points[i][0]-x, dy=points[i][1]-y
      const n=Math.max(abs(dx),abs(dy),1)
      for (let k=0;k<=n;k++) dot(x+dx*k/n,y+dy*k/n,c,a)
    }
  }
  return {field,dot,line}
}
const knots = [
  [[38,9,7,3],[147,17,3,2]], [[127,9,9,4],[7,16,4,2]],
  [[57,18,4,2],[159,7,8,3]], [[22,5,5,2],[118,14,6,3]],
  [[68,21,6,3],[167,8,4,2]],
  [[16,70,5,3],[75,21,7,4],[162,46,9,4],[231,86,6,3],[195,5,4,2],[92,60,3,2]]
]
function plank(area,id) {
  const [, ,w,h]=area, seed=13417+id*217, r=random(seed)
  const {field,dot,line}=brush(w,h)
  const base=[6.4,7.1,6.6,6.1,5.65,6][id]
  const waves=Array.from({length:140},()=>[r()*1.2-.6,r()*PI*2,r()*5+2])
  for (let x=0;x<w;x++) for (let y=0;y<h;y++) {
    let g = y + sin(x*.032+id*3+y*.06)*1.18 + sin(x*.091+y*.084+id*2)*.39
    let knotTone=0
    for (const [kx,ky,rx,ry] of knots[id]) {
      const u=(x-kx)/rx, v=(y-ky)/ry, d=hypot(u,v+.1*sin(u*2))
      g-=Math.sign(v)*ry*.89*exp(-u*u*.18-v*v*.34)
      if (d<2.4) knotTone+=
        d<.46?-3.9 : d<.73?-2.4 : d<.96?.85 :
        d<1.25?-2.15 : 1.16*cos(d*9)*clamp(2.4-d,0,1)
    }
    // 大段早材、晚材，只有部分纤维劈成一条深纹。
    const [offset,phase,rate]=waves[round(g)+20]
    const swath=sin(g*.47+x*.011+id*4)*.62+cos(g*.83-x*.023)*.48
    const ray=sin(x*.018*rate+phase)
    const late=cos(g*2.02+sin(x*.034+id)*.95)
    const cut=late>.68 && ray>-.37 ? -1.34 : late<-.72 && ray<.3 ? .56 : 0
    const age=sin(x*.044+id*2+g*.18)*.34 + sin(x*.08-g*.2)*.2
    const value=base+swath+offset+ray*.36+cut+age+knotTone
    field[y*w+x]=round(value*1.5)/1.5
  }
  for (let i=0;i<w*h/64;i++) {
    const x=floor(r()*w), y=floor(r()*h), l=floor(1+r()**2*9)
    const lit=r()<.52
    for (let k=0;k<l;k++) dot(x+k,y+(k>5&&r()<.32?1:0),lit?10.4:2.3,.19+r()*.26)
  }
  // 木髓射线，刀刮过的短口。
  for (let i=0;i<w*h/115;i++) {
    const x=floor(r()*w), y=floor(r()*h)
    line([[x,y],[x+1+floor(r()*3),y-1]],9.9,.28)
  }
  if (id<4) {
    for (let x=0;x<w;x++) {
      dot(x,0,2.2,.54)
      dot(x,h-1,2.4,.58)
      if (sin(x*.21+id)+sin(x*.05)>.4) dot(x,1,10,.53)
      if (sin(x*.16+id)>.42) dot(x,h-2,10,.42)
      if (r()>.93) dot(x,h-1,1.5,.8)
    }
    for (const side of [0,w-1]) {
      const s=side===0?1:-1
      for (let y=0;y<h;y++) {
        dot(side,y,2.7,.45)
        if (r()>.29) dot(side+s,y,10.7,.53)
      }
      const yy=5+floor(r()*12)
      line([[side,yy],[side+s*5,yy],[side+s*8,yy+1],[side+s*14,yy+1]],2,.8)
    }
    // 杯圈是一道渗入木头的断痕，第二圈朝相反方向逐渐消失。
    const z=[-.485,-.243,.001,.283,.485]
    for (const [cx,cz,rad] of [[-.48,-.157,.136],[.46,.28,.107]]) {
      for(let x=0;x<w;x++) for(let y=0;y<h;y++) {
        const dx=(x/(w-1)-.5)*1.927-cx
        const dy=z[id]+(z[id+1]-z[id])*y/(h-1)-cz
        const d=hypot(dx,dy), a=atan2(dy,dx)
        const k=sin(3*a+.4)+sin(a*7.3)*.42+cos(a*21)*.18
        if (d<rad+.016&&d>rad-.016 && k>-.68)
          dot(x,y,d<rad?2:10,d<rad?.42:.23)
        if (abs(d-rad)<.004&&k>-.08) dot(x,y,2.6,.5)
        if (d<rad-.02) dot(x,y,4,.09)
      }
    }
    if (id===0) {
      line([[2,15],[9,14],[22,14],[29,12],[34,12]],2.4)
      line([[10,15],[21,15],[28,13]],10,.64)
    }
    if (id===1) {
      line([[159,12],[170,11],[177,12],[185,10],[191,10]],1.7)
      line([[172,12],[178,13],[184,11],[191,11]],10,.7)
      line([[181,11],[185,7],[191,6]],3)
    }
    // 蝴蝶榫跨裂缝，切穿纤维。小木钉沿两道枕木埋平。
    if (id<2) {
      const [cx,cy]=id===0?[16,14]:[175,11]
      for(let y=-5;y<=5;y++) {
        const wide=1+round(abs(y)*.77)
        for(let x=-wide;x<=wide;x++) dot(cx+x,cy+y,
          abs(y)===5||abs(x)===wide?1.4:x===0?5.2:3.6)
        dot(cx+wide+1,cy+y,9,.72)
      }
    }
    for(const cx of [28,163]) {
      const cy=[7,13,15,13][id]
      for(let u=-3;u<=3;u++) for(let v=-3;v<=3;v++) {
        const d=hypot(u,v)
        if(d<=2.4) dot(cx+u,cy+v,d>1.7?(v>0?8.9:2.7):(u+v>0?5.4:4.1))
      }
    }
    if (id===2) {
      for (const [x,y,n] of [[26,6,4],[29,7,4],[33,6,3],[36,5,5],[71,15,8],[72,18,4]]) {
        line([[x,y],[x+n,y+4]],2.4,.82)
        line([[x,y+1],[x+n,y+5]],10,.59)
      }
    }
    if (id===3) {
      line([[115,14],[100,14],[87,12],[73,12],[64,13]],2.6,.88)
      line([[108,15],[96,14],[81,13]],10,.65)
      line([[191,16],[182,16],[177,18],[166,18]],2,.9)
    }
  }
  if (id===4) {
    // 局部盐蚀倒挂在裙板上缘，三道深浅不同的浪口。
    for (let x=116;x<164;x++) {
      const y=round(7+4*sin((x-115)*.113)+sin(x*.96)+r()*1.4)
      if (r()>.18) dot(x,y,9.7,.68)
      dot(x,y+1,2.8,.5)
      if (r()>.54) dot(x,y-1,8,.7)
    }
    for(const [x,y] of [[131,7],[126,6],[134,5],[137,4]]) {
      dot(x,y,1); dot(x+1,y,3); dot(x,y+1,9)
    }
  }
  stamp(area,field,id<4?10:0)
}
function crosscut(area,id) {
  const [,,w,h]=area, {field,dot,line}=brush(w,h), r=random(79+id)
  const x0=id?33:54, y0=id?54:43
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const u=x-x0, v=y-y0, a=atan2(v,u)
    const radius=hypot(u,v*1.08)
    const d=radius*(1+.04*cos(3*a+id)+.03*sin(5*a))+sin(x*.3+y*.14)*.48
    const ring=d*.227+sin(d*.43)*.088+cos(d*.14)*.23
    const t=ring-floor(ring)
    const late=t<.23?-2.8:t<.42?.86:0
    const ray=cos(a*31+cos(a*9))
    field[y*w+x]=round((radius<2?2:6.55+late+ray*.39+sin(d*.37)*.65+cos(a*6)*.6)*1.6)/1.6
  }
  for (let n=0;n<43;n++) {
    const a=r()*PI*2, d=7+r()*49, size=2+r()*8
    const p=s=>[round(x0+cos(a)*s),round(y0+sin(a)*s)]
    line([p(d),p(d+size)],n%4?9.2:2,n%4?.46:.85)
  }
  for(let n=0;n<4;n++) {
    const a=(n+r()*.6)*PI/2
    let x=x0+cos(a)*27,y=y0+sin(a)*27
    for(let i=0;i<42;i++) {
      if(r()>.89) {x+=sin(a); y-=cos(a)}
      dot(x,y,1.9,.8)
      x+=cos(a); y+=sin(a)
    }
  }
  stamp(area,field,-10,16)
}
export function paint() {
  for (let i=0;i<width*height;i++) { albedo.set(rgb[5],i*3); rough[i]=198 }
  ;[...regions.boards,regions.edge,regions.long].forEach(plank)
  crosscut(regions.endA,0)
  crosscut(regions.endB,1)
  return [albedo,rough]
}
