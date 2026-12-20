// DRS-02 · 仓门。两个铰点均在前沿，双扇向 +Z 镜向打开。
// 中央横销先退入左扇，右扇仅带承环。卸下 B 包后基础件仍能独立开合。
import { sides } from './joinery.mjs'
import { hinge,latch,socket,ports,plinth,skin,knocker,bridgePull,keeper,ironTail,
  ledge,bossBand,timberSlats,diamond } from './fittings.mjs'
const pivotX=1.162,pivotZ=.154
const open=s=>hinge(s*pivotX,pivotZ,90*s)
const axles=[.626,2.01]
export function freight({stock,map},key){
  if(key==='A1')for(const s of sides){
    const b=stock((s<0?'西':'东')+'扇·赤漆斜撑',open(s))
    timberSlats(b,{l:s<0?-1.199:.033,r:s<0?-.033:1.199,lo:.06,hi:2.476,n:6,t:.131,
      key:'red',tone:s<0?.90:1.04,gap:.0065})
    // 闭合缝留给背棱起转。西扇前侧另伸出薄搭边，遮住缝隙。
    if(s<0){
      b.box('oak',[-.048,1.267,.064],[.042,2.388,.038],.004,.49)
      b.box('red',[-.008,1.267,.101],[.09,2.407,.038],.006,.74)
      for(const y of [.228,.717,1.222,1.643,2.31])b.pin(-.021,y,.12,.013,'copper',1)
    }
    // 两根前横枋与外角起撑的斜枋，交点用铁饼压牢。
    for(const y of [.269,2.283]){
      b.box('oak',[s*.619,y,.099],[1.142,.154,.073],.01,.72,{seed:89+s})
      for(const x of [.11,.505,1.118]){
        b.pin(s*x,y,.133,.023,'iron')
        if(!map)b.pin(s*x,y,.147,.012,'brass')
      }
    }
    b.bar('oak',[s*1.082,.324,.1],[s*.136,2.226,.1],.146,.073,.012,.97)
    for(const u of [.12,.43,.745,.874]){
      const x=s*(1.082-.946*u),y=.324+1.902*u
      b.pin(x,y,.134,.024,'iron')
      if(!map)b.pin(x,y,.148,.013,'steel')
    }
    for(const y of [.391,1.416,2.144]){
      b.box('oak',[s*.621,y,-.095],[1.073,.109,.063],.008,.63)
      for(const x of [.13,.456,.782,1.1])b.pin(s*x,y,-.128,.02,'iron',-1)
    }
    // 背面包边内缩，避免两扇刚离开闭位时争用中心。
    b.box('oak',[s*.084,1.22,-.073],[.042,2.28,.023],.005,.48)
    for(const y of axles)socket(b,'leafPin'+s+'-'+y,[s*pivotX,y,pivotZ],[0,1,0],'axis')
    socket(b,'meeting'+s,[s*.033,1.15,.061],[-s,0,0])
  }
  if(key==='A2'){
    const b=stock('重梁与并柱')
    ports(b,1.22,2.5025,.218)
    for(const s of sides){
      const x=s*1.38
      plinth(b,x,.336,.482,.383,'stone',.87)
      b.box('oak',[x,1.405,0],[.314,2.25,.368],.028,.49,{seed:s+46})
      b.box('oak',[s*1.499,1.438,-.077],[.119,2.171,.314],.018,.43)
      for(const y of [.65,1.94,2.421])bossBand(b,x,y,0,.34,.078,.419,'iron',1.18)
      for(const z of [-.2,.2]){
        b.bar('oak',[s*1.407,2.313,z],[s*1.697,2.585,z],.113,.093,.013,.72)
        b.pin(s*1.446,2.359,z+Math.sign(z)*.048,.026,'steel',Math.sign(z))
      }
    }
    ledge(b,0,2.666,0,3.372,.272,.472,'oak',.62)
    b.box('red',[0,2.83,0],[3.579,.068,.553],.012,.71)
    for(const x of [-1.546,-.601,.601,1.546]){
      b.box('iron',[x,2.686,0],[.103,.342,.511],.009,.87)
      for(const k of sides)for(const y of [2.579,2.739])b.pin(x,y,k*.256,.023,'copper',k)
    }
    // 两只上拴桩不是灯，也不随门扇活动。
    for(const s of sides){
      b.box('oak',[s*1.378,2.862,0],[.169,.122,.181],.013,.97)
      b.box('iron',[s*1.378,2.924,0],[.2,.039,.213],.008)
    }
  }
  if(key==='A3'){
    const base=stock('铸铁轴肩')
    for(const s of sides){
      const b=stock('合页长尾'+s,open(s))
      for(const y of axles){
        const x=s*pivotX
        base.box('iron',[s*1.316,y,.186],[.166,.311,.06],.015)
        base.rod('steel',[x,y-.158,pivotZ],[x,y+.158,pivotZ],.023,9)
        for(const k of sides){
          const v=y+k*.11
          base.box('iron',[s*1.237,v,pivotZ],[.168,.063,.062],.009,.91)
          base.rod('iron',[x,v-.035,pivotZ],[x,v+.035,pivotZ],.05,9,1.2)
          base.pin(s*1.321,v,.219,.027,'copper')
          base.rod('copper',[x,y+k*.151,pivotZ],[x,y+k*.175,pivotZ],.038,8,1,.03)
        }
        b.rod('steel',[x,y-.071,pivotZ],[x,y+.071,pivotZ],.047,10,.62)
        b.box('iron',[s*1.146,y,.1],[.118,.113,.095],.01,.83)
        ironTail(b,x,y,.151,-s,y<1?.513:.609,.113,'iron',1.08)
        socket(base,'postPin'+s+'-'+y,[x,y,pivotZ],[0,1,0],'axis')
      }
    }
  }
  if(key==='A4'){
    const stop=stock('后挡和开位柱垫')
    for(const s of sides){
      for(const y of [.868,1.804]){
        stop.box('oak',[s*1.164,y,-.128],[.275,.232,.087],.009,.46)
        stop.box('hide',[s*1.06,y,-.076],[.066,.159,.021],.003)
        stop.pin(s*1.202,y,-.173,.026,'iron',-1)
      }
      // 抵住转足的斜撑，开位不封门口。
      stop.box('iron',[s*1.261,.269,.344],[.116,.122,.284],.016)
      stop.box('hide',[s*1.177,.269,.411],[.066,.1,.099],.008,.7)
      socket(stop,'rearStop'+s,[s*1.06,.868,-.0655],[0,0,1],'stop')
      socket(stop,'openStop'+s,[s*1.144,.269,.41],[-s,0,0],'stop')
    }
  }
  if(key==='B1')for(const s of sides){
    const b=stock('铸环与背弓'+s,open(s))
    knocker(b,s*.226,1.073,.065,1,.108,'steel','outerGrip'+s)
    bridgePull(b,s*.21,1.032,-.066,-1,'copper',.284,.111,'innerGrip'+s)
  }
  if(key==='B2'){
    const west=stock('西扇双销箍',open(-1)),east=stock('东扇承眼',open(1))
    for(const s of sides){
      const y=s>0?1.433:.789,z=s>0?.202:-.154
      for(const x of [-.381,-.141,.139]){
        const b=x<0?west:east
        skin(b,x,y,s*.079,.137,.235,.032,'iron',s)
        keeper(b,x,y,z,.068,.037,s*.092,'steel')
      }
      const pin=stock('独立中央插销'+s,latch(.251),{parent:west.group})
      pin.rod('steel',[-.72,y,z],[-.07,y,z],.031,8,1.21)
      pin.rod('copper',[-.725,y,z],[-.675,y,z],.04,9)
      pin.rod('iron',[-.702,y,z],[-.702,y+.109,z],.022,7)
      pin.rod('brass',[-.732,y+.109,z],[-.672,y+.109,z],.03,9)
      socket(pin,'boltEnd'+s,[-.07,y,z],[1,0,0],'bolt')
      socket(east,'strike'+s,[.139,y,z],[-1,0,0])
    }
  }
  if(key==='B3')for(const s of sides){
    const b=stock('折边铁鞋'+s,open(s))
    b.box('iron',[s*.619,.114,.082],[1.148,.14,.041],.011,.87)
    b.box('iron',[s*.645,.107,-.079],[1.085,.117,.033],.006,.77)
    b.box('steel',[s*.627,.054,0],[1.134,.022,.183],.005,.74)
    socket(b,'shoe'+s,[s*.627,.043,0],[0,-1,0])
    for(let i=0;i<6;i++){
      b.pin(s*(.13+i*.195),.118,.103,.021,'steel')
      b.pin(s*(.153+i*.195),.109,-.096,.017,'copper',-1)
    }
    for(const y of [.528,1.6])diamond(b,'iron',s*.122,y,.076,.083,.253,.028)
  }
  if(key==='B4')for(const s of sides){
    const b=stock('合拢的半枚罗盘'+s,open(s),{layer:'marker'})
    const y=1.905
    for(const k of sides){
      const z=k*.144
      const u=k>0?.047:.082
      b.plate('lead',[[s*u,y-.218],[s*.301,y],[s*u,y+.218]],z,.025,1,.09)
      b.plate('brass',[[s*(u+.015),y-.155],[s*.248,y],[s*(u+.015),y+.155],[s*(u+.057),y]],z+k*.017,.017,1.07)
      b.rod('iron',[s*(u+.041),y,k*.058],[s*(u+.041),y,k*.143],.023,7)
      b.pin(s*(u+.034),y,z+k*.022,.022,'brass',k)
      socket(b,'compass'+s+':'+k,[s*(u+.034),y,z+k*.031],[0,0,k],'marker')
    }
  }
}
