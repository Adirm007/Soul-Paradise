// DRS-08 · 玻璃店。沿菱形网裁出独立厚玻璃，边界格真正切半。
// 铅条在 A1，双面压条在 B3，背面的小铜铃独立安装在 A4。
import { sides,TAU } from './joinery.mjs'
import { hinge,spin,latch,ports,socket,grip,skin,plinth,keeper,rose,diamond,
  indexDisc,shell,shield,bossBand,timberSlats } from './fittings.mjs'
import { motion } from './pose.mjs'
import { clear } from './surfaces.mjs'
const {abs,cos,sin,PI}=Math
const X=.566,swing=hinge(X,0,-90),navy=[.39,.58,.82]
const dx=.123,dy=.147,Y=1.654
function glasswork(stock,parent){
  const panes=stock('彩玻厚片',null,{parent,layer:'glass',material:clear})
  const leads=stock('菱形铅骨',null,{parent,layer:'lead'})
  const edges=new Map(),dots=new Map()
  const pt=([x,y])=>[x*dx,Y+y*dy]
  let n=0
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    if((i+j)%2)continue
    const raw=[[i-1,j],[i,j-1],[i+1,j],[i,j+1]].filter(([x,y])=>abs(x)<=4&&abs(y)<=4)
    if(abs(i)===4&&abs(j)===4)raw.push([i,j])
    raw.sort((a,b)=>Math.atan2(a[1]-j,a[0]-i)-Math.atan2(b[1]-j,b[0]-i))
    const r=Math.max(abs(i),abs(j)),d=abs(i)+abs(j)
    let c=(i+j)%4===0?'#8bd4f8':'#b5d9f1'
    if(r===4)c=(i===0||j===0)?'#ffae38':'#294993'
    else if(d===0)c='#ffe78f'
    else if(d===2)c=r===2?'#1375a5':'#ff9a27'
    else if(r===2&&d===4)c='#52408c'
    else if(r===3)c=i*j<0?'#2d83b1':'#63afde'
    if(i===2&&j===2)c='#c14656' // 唯一一片酒红色补片
    panes.plate('glass',raw.map(pt),0,.036,c,.095)
    n++
    for(let a=0;a<raw.length;a++){
      const p=raw[a],q=raw[(a+1)%raw.length]
      const id=[p.join(','),q.join(',')].sort().join('|')
      edges.set(id,[pt(p),pt(q)])
      dots.set(p.join(','),[p,pt(p)])
    }
  }
  for(const [a,b] of edges.values()){
    const bias=(a[0]-b[0])*(a[1]-b[1])>0?.001:0
    leads.bar('lead',[...a,0],[...b,0],.018,.057+bias,.003,1.12)
  }
  for(const [[i,j],[x,y]] of dots.values()){
    if(abs(i)===4||abs(j)===4)continue
    const gilt=abs(i)+abs(j)===1
    if(!leads.map||gilt){
      leads.rod(gilt?'brass':'steel',[x,y,-.034],[x,y,.034],gilt?.02:.012,6,gilt?1.12:.63)
    }
  }
  panes.group.userData.panes=n
  leads.group.userData.joints=dots.size
  socket(panes,'glassMiddle',[0,Y,0],[0,0,1],'light')
}
motion('bell',(o,d,t)=>{
  const a=.19*sin(t*PI)*sin(t*PI*3)
  o.rotation.z=a
  const [x,y]=d.pivot
  o.position.set(x-x*cos(a)+y*sin(a),y-y*cos(a)-x*sin(a),0)
})
export function shop({stock,map},key){
  if(key==='A1'){
    const b=stock('橡木护板与窗扇',swing)
    for(const s of sides){
      if(s>0)b.box('oak',[.565,1.192,0],[.145,2.28,.108],.011,.74,{seed:61})
      else {
        b.box('oak',[-.565,.379,0],[.145,.654,.108],.009,.86,{seed:9})
        b.box('oak',[-.565,1.557,0],[.145,1.55,.108],.009,.86,{seed:9})
        // 锁舌的槽口由两片面皮遮住，从自由端看可见真实空隙。
        for(const q of sides)b.box('oak',[-.565,.744,q*.038],[.145,.077,.032],.002,.86)
      }
    }
    b.box('oak',[0,.143,0],[.992,.18,.106],.008,.72)
    b.box('oak',[0,.998,0],[.992,.136,.115],.012,.75)
    b.box('oak',[0,2.286,0],[.992,.088,.108],.007,.73)
    timberSlats(b,{l:-.492,r:.492,lo:.232,hi:.931,n:5,t:.065,tone:.74})
    for(const s of sides){
      b.box('oak',[0,.576,s*.034],[.817,.549,.029],.01,.55)
      b.box('oak',[0,.576,s*.048],[.746,.486,.028],.009,s>0?1.04:.86)
      if(s>0){
        b.plate('blue',[[-.309,.545],[-.204,.694],[0,.789],[.204,.694],[.309,.545],[0,.38]],.075,.031,navy,.066)
        b.ring('copper',[0,.575,.093],.163,.151,.009,1.06,'z',20)
        shell(b,0,.577,.093,.115)
        for(const k of sides)b.pin(k*.228,.56,.089,.018,'brass')
      }else{
        for(const k of sides)b.box('oak',[k*.146,.577,-.069],[.037,.476,.026],.007,.64)
      }
    }
    glasswork(stock,b.group)
    socket(b,'bearingLower',[X,.054,0],[0,-1,0],'axis')
    socket(b,'bearingUpper',[X,2.331,0],[0,1,0],'axis')
    socket(b,'meeting',[-.637,1.013,0],[-1,0,0])
  }
  if(key==='A2'){
    const b=stock('锡釉拱冠与蓝木柱')
    ports(b,.67,2.355,.214)
    for(const s of sides){
      const x=s*.81
      plinth(b,x,.27,.43,.366,'stone',1.17)
      b.box('blue',[x,1.306,0],[.251,2.168,.332],.021,navy,{seed:84+s})
      b.box('oak',[x,2.283,0],[.269,.17,.363],.013,.66)
      for(const y of [.4,2.18])bossBand(b,x,y,0,.257,.082,.368,'copper')
      for(const k of sides){
        b.box('blue',[x,1.295,k*.169],[.172,1.734,.049],.013,[.52,.8,.94])
        b.box('blue',[x,1.295,k*.194],[.124,1.669,.019],.007,[.36,.5,.75])
        for(const h of [.619,1.957]){
          diamond(b,'brass',x,h,k*.204,.081,.186,.016)
          b.pin(x,h,k*.215,.021,'slip',k,'#cde0e2')
        }
        if(!map)for(const q of sides)b.box('copper',[x+.084*q,1.291,k*.187],[.012,1.69,.015],.003,.93)
      }
    }
    b.box('blue',[0,2.445,0],[1.945,.18,.365],.012,navy)
    b.box('brass',[0,2.38,0],[1.971,.027,.406],.004)
    b.box('oak',[0,2.547,0],[2.001,.067,.436],.01,.72)
    // 半圆扇楣，内外各保留不同的釉陶镶片，中心座留给门位标记。
    const top=Array.from({length:17},(_,i)=>[.867*cos(i*PI/16),2.558+.468*sin(i*PI/16)])
    b.plate('blue',top,0,.301,navy,.033)
    for(const k of sides){
      const arc=top.map(([x,y])=>[x,y,k*.16])
      b.tube('oak',arc,.045,.72,22,false,8)
      b.tube('brass',top.map(([x,y])=>[x*.96,2.558+(y-2.558)*.909,k*.181]),.014,1.09,20)
      for(let j=0;j<11;j++){
        const phi=PI*(j+.5)/11
        const a=phi-.114,beta=phi+.114
        const coords=[[.326,a],[.741,a],[.769,phi],[.741,beta],[.326,beta]].map(([u,t])=>[u*cos(t),2.557+u*.49*sin(t)])
        b.plate('slip',coords,k*.161,.026,j===5?'#f7c277':j%2?'#e1d2b3':k>0?'#6399bb':'#60869e',.061)
      }
    }
    // 覆盖榫缝的铅顶，台阶式接头做在曲面分段处。
    for(let i=1;i<top.length;i++){
      b.bar('lead',[...top[i-1],0],[...top[i],0],.048,.311,.006,.84)
    }
    for(const s of sides){
      b.turn('copper',[s*.929,2.574,0],[s*.929,2.752,0],
        [[0,.075],[.21,.075],[.34,.051],[.53,.034],[.79,.04],[1,.017]],10)
      b.rod('slip',[s*.929,2.741,0],[s*.929,2.785,0],.034,8,'#fbe3bf',.017)
    }
  }
  if(key==='A3'){
    const b=stock('黄铜轴碗')
    for(const s of sides){
      const y=s>0?2.358:.025
      b.box('iron',[.646,y,0],[.352,.042,.203],.009)
      b.rod('brass',[X,y-.021,0],[X,y+.021,0],.074,12)
      b.ring('copper',[X,y,0],.074,.074,.008,1,'y')
      socket(b,'socket'+s,[X,s>0?2.331:.054,0],[0,s>0?-1:1,0],'axis')
    }
    const pivot=stock('黄铜轴颈',swing)
    for(const s of sides){
      const y=s>0?2.334:.05
      pivot.rod('brass',[X,y-.027,0],[X,y+.027,0],.04,10)
      for(const k of sides)diamond(pivot,'copper',.563,s>0?2.24:.151,k*.058,.078,.159,.022)
    }
  }
  if(key==='A4'){
    const b=stock('缓冲肩')
    for(const y of [.39,1.68]){
      b.box('blue',[-.695,y,.102],[.176,.133,.091],.011,navy)
      b.box('hide',[-.629,y,.06],[.055,.095,.012],.003,.57)
      b.pin(-.688,y,.149,.024,'copper')
    }
    socket(b,'closedStop',[-.623,1.68,.054],[0,0,-1],'stop')
    const arm=stock('铃座',null,{layer:'bell'})
    skin(arm,-.494,2.464,-.215,.136,.164,.052,'iron',-1)
    arm.tube('brass',[[-.494,2.497,-.23],[-.494,2.563,-.337],[-.494,2.546,-.421],[-.494,2.512,-.44]],.015,1,10)
    arm.ring('copper',[-.494,2.515,-.44],.036,.032,.008,1,'x')
    socket(arm,'bellHinge',[-.494,2.501,-.44],[0,0,1],'axis')
    const bell=stock('摇铃',{handler:'bell',pivot:[-.494,2.501,-.44]},{parent:arm.group})
    const x=-.494,z=-.44
    bell.turn('brass',[x,2.378,z],[x,2.505,z],
      [[0,.082],[.12,.083],[.21,.064],[.52,.047],[.82,.039],[.92,.025],[1,.022]],12)
    bell.rod('copper',[x,2.343,z],[x,2.386,z],.017,8)
    bell.rod('brass',[x,2.337,z],[x,2.361,z],.023,7)
  }
  if(key==='B1'){
    const b=stock('双面釉陶旋把',swing)
    for(const k of sides){
      rose(b,'copper',-.533,.993,k*.071,.106,k)
      b.rod('iron',[-.533,.993,k*.045],[-.533,.993,k*.07],.059,8)
      b.turn('brass',[-.533,.993,k*.078],[-.533,.993,k*.152],[[0,.043],[.48,.028],[.86,.031],[1,.041]],9)
      b.turn('slip',[-.533,.993,k*.128],[-.533,.993,k*.213],
        [[0,.035],[.3,.056],[.65,.056],[.93,.036],[1,.022]],10,'#ffebc2')
      b.pin(-.533,.993,k*.214,.023,'brass',k)
      grip(b,'knob'+k,-.533,.993,k*.213,k)
    }
  }
  if(key==='B2'){
    const b=stock('小店锁匣',swing)
    for(const k of sides){
      shield(b,'iron',-.55,.743,k*.057,.128,.261,.03)
      b.rod('copper',[-.55,.755,k*.069],[-.55,.755,k*.098],.054,11)
      const thumb=stock('旋钮'+k,spin('z',[-.55,.755,0],k*PI/2,'bolt'),{parent:b.group})
      thumb.box('brass',[-.55,.755,k*.11],[.084,.025,.024],.005,1.12)
    }
    const bolt=stock('锁舌',latch(-.044),{parent:b.group})
    bolt.box('steel',[-.579,.744,0],[.11,.059,.034],.006,1.2)
    socket(bolt,'boltEnd',[-.634,.744,0],[-1,0,0],'bolt')
    const fixed=stock('门框锁扣')
    for(const s of sides){
      fixed.box('copper',[-.679,.744+s*.056,0],[.031,.04,.134],.005)
      fixed.box('copper',[-.679,.744,s*.047],[.031,.075,.04],.003)
    }
    socket(fixed,'strike',[-.678,.744,0],[1,0,0])
  }
  if(key==='B3'){
    const b=stock('压条',swing,{layer:'beading'})
    for(const s of sides)for(const k of sides){
      b.box('oak',[k*.489,Y,s*.052],[.039,1.204,.032],.005,.54)
      b.box('brass',[k*.468,Y,s*.044],[.014,1.146,.018],.003,1.08)
      b.box('oak',[0,Y+k*.586,s*.052],[.947,.045,.035],.006,.68)
      b.box('brass',[0,Y+k*.561,s*.044],[.926,.016,.018],.003,1.06)
    }
    const toe=stock('踏脚护缘',swing)
    for(const s of sides){
      toe.box('copper',[0,.15,s*.062],[1.01,.106,.026],.008,.95)
      socket(toe,'kickPlate'+s,[0,.15,s*.075],[0,0,s])
      socket(b,'bead'+s,[-.489,Y,s*.068],[0,0,s])
      for(const x of [-.421,0,.421])toe.pin(x,.15,s*.075,.015,'brass',s)
      for(const k of sides)toe.box('brass',[k*.409,.574,s*.049],[.016,.531,.019],.003,.91)
    }
  }
  if(key==='B4'){
    for(const k of sides){
      const b=stock('釉陶盘座'+k,null,{layer:'marker'})
      b.rod('slip',[0,2.585,k*.157],[0,2.585,k*.233],.195,16,'#f4deb7')
      b.ring('copper',[0,2.585,k*.235],.184,.184,.019,1,'z',20)
      indexDisc(stock,0,2.585,k*.256,.151,k,'round')
    }
  }
}
