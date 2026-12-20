import {PI,TAU,seq,radial,arc,signs,noise,group,place} from './form.mjs'
import {part} from './kit.mjs'
const r='rock',c='copper',f='iron',ink=[.31,.299,.43],pale=[1.76,1.54,1.24],brine=[.49,.73,1.05],rose=[1.16,.61,.54]
const q=PI/12, N=8
const slice=(a,b,u,v,n)=>[...arc(a,b,v,n),...arc(b,a,u,n)]
const geo=(s,m,outline,color=1,b=.003,hi=0)=>s.panel(m,'y',outline,-.026,hi,color,b)
// 孔洞与嵌片用同一条轮廓。嵌片边缘倒进去，不用叠在地表上抢深度。
function inlay(s,m,outline,tint,pieces=[]){
  const holes=pieces.map(p=>p[1]),all=[outline,...holes].flat()
  const tris=s.cut(outline,holes)
  s.face(m,all.map(([x,z])=>[x,0,z]),tint,{tris,out:[0,1,0]})
  for(const raw of [outline,...holes]){
    const points=[...raw]
    const area=points.reduce((v,[x,y],i)=>v+x*points[(i+1)%points.length][1]-y*points[(i+1)%points.length][0],0)
    if((area>0)!==(raw===outline))points.reverse()
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i],[u,v]=points[(i+1)%points.length]
      s.face(m,[[x,0,z],[u,0,v],[u,-.026,v],[x,-.026,z]],.42)
    }
  }
  for(const [kind,p,ink] of pieces)geo(s,kind,p,ink,.0025)
}
const medallion=(x,z,d,n=10)=>seq(n,i=>[x+Math.sin(i*TAU/n)*d,z+Math.cos(i*TAU/n)*d])
// 内圈是一枚矿化的分室螺。内外两道弧的起点故意错开一小格。
export function WAY_10_1(k){
  return part(k,'WAY_10_1',0,s=>{
    const rim=seq(96,i=>radial(i*TAU/96,.49))
    geo(s,r,rim,ink,.003,-.007)
    const spiral=(t,b)=>radial(t,.034+.0273*t+b)
    const end=4.45*PI,edges=seq(23,i=>end*i/22)
    for(let i=0;i<edges.length-1;i++){
      const a=edges[i],b=edges[i+1]
      const line=(x,y,d)=>seq(5,j=>spiral(x+(y-x)*j/4,d))
      geo(s,c,[...line(a,b,.014),...line(b,a,-.006)],1.6,.0014)
      if(i>=10){
        const A=a+.041,B=b-.041
        geo(s,r,[...line(A,B,-.021),...line(B,A,-.135)],i%3===1?brine:i%4?interior(i):pale,.002)
      }
    }
    function interior(i){const v=(i-10)/14;return [.75+v,.72+v*.7,.83+v*.24]}
    geo(s,c,medallion(0,0,.025,9),1.7,.002)
    for(let j=0;j<12;j++){
      const a=j*TAU/12
      geo(s,r,slice(a+.013,a+TAU/12-.013,.443,.486,6),j%4===3?rose:1.25,.003)
    }
    s.anchor('centre',0,0,0)
  })
}
export function WAY_10_2(k,{variant=0}={}){
  return part(k,'WAY_10_2',variant,s=>{
    const ring=(m,l,h,t)=>geo(s,m,slice(-q,q,l,h,N),t,.002)
    ring(c,.49,.527,1.52);ring(r,.529,.586,ink);ring(c,.589,.606,1.34)
    ring(c,1.43,1.468,1.33);geo(s,f,slice(-q,q,1.469,1.543,N),1.1,.002,-.004);ring(c,1.544,1.563,1.6)
    ring(c,1.837,1.892,1.15);ring(r,1.893,1.926,ink)
    // 等分刻度逐段缺损，没有箭头或常亮点。
    for(let j=-3;j<=3;j++){
      if(j===1&&variant===1)continue
      const a=j*q/4
      const p=radial(a,1.505)
      // 用偏心铆钉替换表面的小段，不超出踏面。
      s.disc(c,[p[0],-.005,p[1]],j===0?.027:.013,.0098,1.73,7)
    }
    s.anchor('start',...xyz(-q,1.48),[-Math.cos(q),0,-Math.sin(q)])
    s.anchor('end',...xyz(q,1.48),[Math.cos(q),0,-Math.sin(q)])
  })
}
const xyz=(a,d)=>[d*Math.sin(a),0,d*Math.cos(a)]
// 十二个石楔可单独更换。尖券中穿出两瓣石叶，旁边保留灌铅线。
export function WAY_10_3(k,{variant=0}={}){
  return part(k,'WAY_10_3',variant,s=>{
    const v=variant%3
    const main=slice(-q+.006,q-.006,.611,1.424,N)
    const leaf=[[0,.663],[-.089,.741],[-.149,.933],[-.17,1.099],[-.146,1.217],[-.086,1.306],
      [0,1.37],[.086,1.306],[.146,1.217],[.17,1.099],[.149,.933],[.089,.741]]
    const pieces=[[r,leaf,[brine,rose,[.61,.61,.81]][v]]]
    for(const e of signs){
      const bevel=[[.139,.683],[.247,1.056],[.279,1.208],[.268,1.305],[.24,1.304],[.213,1.081],[.12,.72]]
      pieces.push([c,bevel.map(([x,z])=>[x*e,z]),1.27])
      const p=radial(e*.164,1.36)
      pieces.push([r,medallion(...p,.035,8),pale])
    }
    // 先给外石留出整个瓣孔，再在瓣内切出盐白色细脉。
    const [skin,...flanks]=pieces
    const field=skin[1]
    const rim=skin[1].map(([x,z])=>[x*1.055,(z-1)*1.028+1])
    const outer=[main,...flanks.map(p=>p[1]),rim]
    const tris=s.cut(main,outer.slice(1))
    s.face(r,outer.flat().map(([x,z])=>[x,0,z]),v===1?[1.49,1.38,1.35]:[1.16,1.21,1.38],{tris,out:[0,1,0]})
    for(const [m,g,t] of flanks)geo(s,m,g,t)
    const veins=[]
    for(const e of signs){
      const l=[[.015,.765],[.059,.878],[.113,1.027],[.118,1.125],[.08,1.193],[.046,1.091]]
      veins.push([r,l.map(([x,z])=>[x*e,z]),v===2?pale:[1.63,1.37,1.11]])
    }
    veins.push([c,medallion(0,1.249,.053,12),1.66])
    inlay(s,r,field,skin[2],veins)
    for(let j=-2;j<=2;j++){
      const d=q/2.5
      const a=d*j
      const flag=slice(a-d*.5+.003,a+d*.5-.003,1.569,1.831,3)
      if(!j)inlay(s,r,flag,ink,[[c,medallion(0,1.696,.057,8),1.34]])
      else geo(s,r,flag,Math.abs(j)===1?(v?brine:rose):pale,.005)
    }
    s.anchor('inner',0,0,.606,[0,0,-1]);s.anchor('outer',0,0,1.837,[0,0,1])
  })
}
// 90° 的一条收边。四边连同缝下砂浆拼成 5×5，零点与镇广场中心同位。
export function WAY_10_4(k,{variant=0}={}){
  return part(k,'WAY_10_4',variant,s=>{
    s.panel(r,'y',[[0,0],[-2.5,2.5],[2.5,2.5]],-.125,-.026,ink)
    for(let i=0;i<12;i++){
      const a=-PI/4+i*PI/24,b=a+PI/24
      const p=[...arc(a,b,1.93,2),[Math.tan(b)*2.221,2.221],[Math.tan(a)*2.221,2.221]]
      const t=.81+noise(i,variant)*.42
      geo(s,r,p,[t*.96,t,t*1.08],.008)
    }
    const line=(m,d,h,t)=>geo(s,m,[[-d,d],[d,d],[h,h],[-h,h]],t,.003)
    line(r,2.224,2.268,[.52,.45,.56]);line(c,2.27,2.292,1.18)
    for(let i=0;i<10;i++){
      const u=i*.5-2.5,U=u+.5
      geo(s,r,[[i?u:-2.296,2.296],[i<9?U:2.296,2.296],[U,2.5],[u,2.5]],i%3?.9:1.3,.008)
    }
    s.anchor('edge',0,0,2.5,[0,0,1])
  })
}
export function court(k,{seed=0}={}){
  const root=group(k.T,'town')
  for(let j=0;j<4;j++)place(root,WAY_10_4(k,{variant:(j+seed)%4}),0,0,0,j*PI/2)
  place(root,WAY_10_1(k))
  for(let j=0;j<12;j++){
    place(root,WAY_10_2(k,{variant:(seed+j)%4}),0,0,0,j*PI/6)
    place(root,WAY_10_3(k,{variant:(seed+j)%3}),0,0,0,j*PI/6)
  }
  return root
}
