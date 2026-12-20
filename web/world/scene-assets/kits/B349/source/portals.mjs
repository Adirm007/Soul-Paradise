import {PI, TAU, axes, signs, group, place, seq, rect} from './form.mjs'
import {part} from './kit.mjs'

const fe='iron',cu='copper',stone='rock',oak='oak'
export const opening=Object.freeze({half:.67,jamb:.87,foot:.56,spring:2.22,head:2.76,step:2})
const salt=[1.43,1.39,1.28],dusk=[.55,.56,.69],ash=[.86,.83,.91]
const gilt=[1.55,1.85,1.66],red=[1.13,.38,.31]
// 石料按层起线，正背面都带倒角和饰钉。
function foot(s,x,w){
  const course=(at,h,a,d,t,b=.008)=>s.block(stone,[x,at+h*.5,0],[w*a,h,d],t,b,.041)
  course(0,.108,1,.46,dusk,.013)
  course(.108,.055,.946,.419,salt)
  course(.163,.253,.811,.342,ash,.012)
  course(.416,.039,.88,.377,dusk,.005)
  course(.455,.067,.993,.434,salt,.01)
  course(.522,.038,.843,.367,dusk,.003)
  for(const e of signs){
    const z=e*.174
    const outline=[[-.102,.233],[-.07,.191],[.064,.191],[.102,.233],[.098,.345],[0,.397],[-.098,.345]]
    s.panel(fe,'z',outline.map(([u,v])=>[x+u,v]),z-.009,z+.009,1.25,.004)
    s.ring(cu,[x,.288,e*.186],.061,.012,1.45,'z',12,5,1.19)
    s.pin(cu,[x,.296,e*.182],.022,gilt,'z',e)
    for(const j of signs)s.pin(fe,[x+j*w*.305,.484,e*.216],.011,1.32,'z',e)
  }
}
// 门口在楼面切掉 1.34×.50 的同厚部分。铜质护条只填入低处。
export function WAY_09_1(k){
  return part(k,'WAY_09_1',0,s=>{
    s.block(stone,[0,-.088,0],[1.34,.074,.5],.53)
    s.block(oak,[0,-.027,0],[1.34,.054,.207],1.02,.007,0,0)
    for(const e of signs){
      s.block(cu,[0,-.028,e*.117],[1.34,.052,.026],.96,.003)
      for(const j of [-1,0,1]){
        const x=j*.447
        s.block(stone,[x,-.0265,e*.19],[j===0?.448:.446,.053,.12],j===0?1.16:.94,.005,.012)
      }
      for(const j of signs)for(const x of [.435,.533,.615]){
        s.disc(fe,[x*j,-.007,e*.114],.010,.014,1.23,6)
      }
      s.anchor(e<0?'outer':'inner',0,0,e*.25,[0,0,e])
    }
  })
}
export function WAY_09_2(k){
  return part(k,'WAY_09_2',0,s=>{
    foot(s,0,.4);s.anchor('tenon',0,.56,0)
  })
}
function upright(s,x,w){
  s.block(oak,[x,.83,0],[w-.056,1.66,.298],.59,.013,.026,1)
  for(const e of signs){
    const q=e*.156
    s.block(oak,[x,.827,q],[w-.146,1.48,.048],.87,.009,.017,1)
    for(const j of signs){
      const u=x+j*(w/2-.065)
      s.block(oak,[u,.82,.145*e],[.057,1.553,.066],1.03,.007,.012,1)
      s.block(fe,[u,.878,e*.179],[.024,1.169,.018],1.16,.003)
      for(const y of [.342,1.37])s.pin(cu,[u,y,.188*e],.012,1.6,'z',e)
    }
    // 槽内是退色的红漆梭形片，铸边上下分开收尖。
    const lo=[[0,.297],[.065,.54],[.065,1.13],[0,1.4],[-.065,1.13],[-.065,.54]]
    s.panel(fe,'z',lo.map(([u,v])=>[x+u,v]),.185*e-.01,.185*e+.01,1.42,.004)
    const tile=[[0,.418],[.038,.595],[.038,1.068],[0,1.281],[-.038,1.068],[-.038,.595]]
    s.panel(oak,'z',tile.map(([u,v])=>[x+u,v]),.195*e-.006,.195*e+.006,red,.002,1)
    for(const y of [.584,1.092])s.pin(cu,[x,y,e*.2],.018,1.58,'z',e)
  }
  for(const y of [.051,.177,1.497,1.61]){
    s.block(fe,[x,y,0],[w-.017,.085,.403],1.16,.009,.021)
    s.block(cu,[x,y+.012,0],[w-.012,.018,.411],1.28,.002,.02)
    for(const e of signs)for(const j of signs)s.pin(cu,[x+j*(w*.315),y-.017,e*.202],.014,1.54,'z',e)
  }
  s.block(stone,[x,1.636,0],[w,.048,.425],salt,.006,.021)
}
export function WAY_09_4(k){
  return part(k,'WAY_09_4',0,s=>{
    upright(s,0,.4)
    s.anchor('cap',0,1.66,0)
  })
}
// 偏心潮轮。外缘刻痕分疏密两组，背面为另一块检修盖。
function wheel(s,x,y,z,scale,e){
  const p=(a,b,c)=>[x+a*scale,y+b*scale,z+c*e*scale]
  s.disc(fe,p(0,0,0),.146*scale,.03*scale,1.14,12,'z')
  s.ring(cu,p(0,0,.019),.13*scale,.015*scale,gilt,'z',20)
  s.ring(cu,p(.016,.009,.027),.076*scale,.009*scale,1.12,'z',16)
  s.pin(cu,p(.028,.007,.026),.028*scale,1.74,'z',e)
  if(e<0){
    for(const u of signs)s.pin(cu,p(.095*u,0,.022),.013*scale,1.64,'z',e)
    return
  }
  for(let i=0;i<12;i++){
    if(i===2||i===3)continue
    const a=i*TAU/12
    s.pin(cu,p(.106*Math.sin(a),.106*Math.cos(a),.017),scale*(i%3?.008:.014),1.5,'z',e)
  }
}
function head(s,centers){
  const pair=centers.length===2
  const L=pair?4.14:2.14
  const topBeam=(x,l)=>s.block(oak,[x,.353,0],[l,.194,.328],.82,.012,.013,0)
  if(pair){topBeam(-1.035,2.07);topBeam(1.035,2.07)}
  else topBeam(0,L)
  s.block(fe,[0,.45,0],[L,.035,.368],1.14,.004,.016)
  // 两道压顶的横梁在中柱上对接，顺纹裁片不超出图集。
  for(const x of centers){
    const len=pair?2.07:2.14
    s.block(oak,[pair?x*1.035:0,.499,0],[len,.082,.401],.97,.01,.018,0)
    for(const j of signs){
      const pts=[[.73,0],[.607,0],[.564,.065],[.461,.136],[.314,.193],[.131,.222],
        [0,.222],[0,.302],[.73,.302]]
      const profile=pts.map(([a,b])=>[x+a*j,b])
      s.panel(oak,'z',profile,-.154,.154,.87,.007,0)
      for(const e of signs){
        const rail=[[.704,.025],[.624,.025],[.581,.088],[.469,.159],[.313,.215],[.112,.245]]
        s.tube(fe,rail.map(([u,v])=>[x+u*j,v,.158*e]),.022,1.09,6,false,axes[2])
        s.tube(cu,rail.map(([u,v])=>[x+u*j,v+.009,.18*e]),.008,gilt,5,false,axes[2])
        const fin=[[.659,.111],[.635,.226],[.462,.226],[.585,.165]].map(([u,v])=>[x+u*j,v])
        s.panel(fe,'z',fin,e*.161-.009,e*.161+.009,1.48,.003)
        s.pin(cu,[x+.598*j,.195,e*.17],.016,1.51,'z',e)
        s.block(fe,[x+.387*j,.355,e*.173],[.476,.067,.029],1.03,.004)
        for(const u of [.212,.454,.584])s.pin(cu,[x+u*j,.355,e*.189],.013,1.33,'z',e)
      }
    }
    for(const e of signs)wheel(s,x,.354,e*.181,1,e)
    s.anchor('crown-'+x,x,.222,0,[0,-1,0])
  }
  for(const x of pair?[-1.87,0,1.87]:[-.87,.87]){
    const w=pair&&x===0?.66:.4
    s.block(stone,[x,.135,0],[w,.27,.345],ash,.011,.027)
    s.block(stone,[x,.042,0],[w,.084,.423],salt,.008,.036)
    s.block(fe,[x,.265,0],[w*.92,.039,.359],1.14,.004,.021)
    for(const e of signs){
      const z=e*.198
      for(const j of signs){
        const v=x+j*w*.29
        s.block(fe,[v,.324,z],[.063,.425,.045],1.37,.006,.007)
        for(const h of [.148,.493])s.pin(cu,[v,h,e*.221],.021,1.4,'z',e)
      }
      if(x===0)wheel(s,0,.25,.198*e,1.15,e)
      else s.pin(cu,[x,.166,e*.175],.031,1.39,'z',e)
    }
  }
}
export function WAY_09_3(k){
  return part(k,'WAY_09_3',0,s=>head(s,[0]))
}
export function WAY_12_1(k){
  return part(k,'WAY_12_1',0,s=>{
    foot(s,0,.66)
    s.block(stone,[0,1.39,0],[.568,1.66,.366],ash,.014,.041)
    for(const e of signs){
      for(const j of signs){
        s.block(stone,[j*.19,1.39,e*.154],[.132,1.64,.134],salt,.012,.043)
        s.block(fe,[j*.19,1.398,.222*e],[.035,1.227,.019],1.21,.003)
      }
      const rib=[[0,.697],[.103,.883],[.103,1.876],[0,2.109],[-.103,1.876],[-.103,.883]]
      s.panel(fe,'z',rib,e*.188-.014,e*.188+.014,1.28,.005)
      s.tube(cu,[[0,.734,e*.209],[0,2.066,e*.209]],.013,1.34,6)
      wheel(s,0,1.458,.221*e,1.17,e)
    }
    for(const h of [.627,2.151]){
      s.block(stone,[0,h,0],[.66,.132,.458],dusk,.012,.035)
      s.block(cu,[0,h,0],[.651,.025,.466],1.25,.004,.028)
    }
    s.anchor('cap',0,2.22,0)
    for(const j of signs)s.anchor('jamb-'+j,j*.33,0,0,[j,0,0])
  })
}
export function WAY_12_2(k){
  return part(k,'WAY_12_2',0,s=>head(s,[-1,1]))
}
function curb(s,length){
  s.block(stone,[0,.084,0],[length,.168,.255],dusk,.012,.017)
  s.block(stone,[0,.176,0],[length,.064,.235],salt,.008,.012)
  s.block(oak,[0,.63,0],[length,.08,.148],.8,.014,.014,0)
  s.block(fe,[0,.576,0],[length,.036,.088],1.54,.004)
  const n=Math.max(1,Math.round(length/.37))
  for(let i=0;i<=n;i++){
    const x=(i/n-.5)*(length-.1)
    s.disc(fe,[x,.39,0],.03,.382,1.22,6)
    for(const y of [.238,.518])s.disc(cu,[x,y,0],.045,.043,1.21,8)
    if(i<n){
      const w=(length-.1)/n
      s.ring(fe,[x+w/2,.386,0],w*.394,.017,1.68,'z',10,5,.138/(w*.394))
      for(const e of signs)s.pin(cu,[x+w/2,.527,.012*e],.017,1.65,'z',e)
    }
  }
}
export function WAY_12_3(k,{length=1}={}){
  if(length<.4||length>2.5||!Number.isFinite(length))throw RangeError('短栏长度 0.4 至 2.5')
  return part(k,'WAY_12_3',length,s=>{
    curb(s,length)
    for(const j of signs)s.anchor('edge-'+j,j*length/2,.63,0,[j,0,0])
  })
}
export function WAY_12_4(k){
  return part(k,'WAY_12_4',0,s=>{
    // 西端与南端之间转九十度。实切斜鼻避免挤到偏门正面格。
    const line=[[-.5,-.127],[.015,-.127],[.127,-.015],[.127,.5],[-.127,.5],[-.127,.25],[-.25,.127],[-.5,.127]]
    s.panel(stone,'y',line,0,.16,dusk,.009)
    s.panel(stone,'y',line,.16,.207,salt,.007)
    s.block(oak,[-.042,.407,.042],[.182,.4,.182],.83,.012,.029,1)
    s.panel(oak,'y',line.map(([x,z])=>[x===-.5?x:x*.61,z===.5?z:z*.61]),.59,.67,.9,.009)
    for(const u of [-.395,-.247]){
      for(const [x,z] of [[u,0],[0,-u]]){
        s.disc(fe,[x,.398,z],.023,.394,1.3,6)
        s.disc(cu,[x,.374,z],.041,.048,1.45,8)
      }
    }
    s.turn(fe,[-.042,0,.042],[[0,.622,1],[.124,.622,1],[.119,.682,1.42,cu],[.09,.705,1.28],[0,.758,1.62]],8)
    s.anchor('west',-.5,.63,0,[-1,0,0]);s.anchor('south',0,.63,.5,[0,0,1])
  })
}
// 以同侧的内廊中心为原点。共边时外门取 -2，只有一根完整中柱。
export function portal(k,{pair=false,offset=0,low=false,apron=false,width=pair?5:3,sillZ=0}={}){
  if(!Number.isFinite(sillZ)||Math.abs(sillZ)>.25)throw RangeError('门槛中心偏移不能超过四分之一格')
  const root=group(k.T,pair?'double':'single')
  const xs=pair?[offset-2,offset]:[offset]
  if(apron){
    if(!Number.isFinite(width)||width<(pair?4.14:2.14))throw RangeError('安装面小于门框')
    const bed=part(k,'apron',[pair,width,sillZ],s=>{
      const pave=(a,b,u,v,t)=>{
        if(b-a>1e-6&&v-u>1e-6)s.block(stone,[(a+b)/2,-.0625,(u+v)/2],[b-a,.125,v-u],t,.006,.01)
      }
      let begin=-width/2
      for(const x of pair?[-1,1]:[0]){
        pave(begin,x-.67,-.5,.5,ash)
        pave(x-.67,x+.67,-.5,sillZ-.25,.88)
        pave(x-.67,x+.67,sillZ+.25,.5,.94)
        begin=x+.67
      }
      pave(begin,width/2,-.5,.5,ash)
    })
    place(root,bed,offset-(pair?1:0))
  }
  for(const x of xs){
    place(root,WAY_09_1(k),x,0,sillZ)
    for(const e of signs){
      const region=place(root,group(k.T,'pick-'+x+'-'+e),x,0,e*.5)
      region.userData.normal=[0,0,e];region.userData.width=1
    }
  }
  for(const x of [xs[0]-.87,offset+.87]){
    place(root,WAY_09_2(k),x)
    if(!low)place(root,WAY_09_4(k),x,.56)
  }
  if(pair&&!low)place(root,WAY_12_1(k),offset-1)
  if(pair&&low)place(root,WAY_09_2(k),offset-1)
  if(!low)place(root,pair?WAY_12_2(k):WAY_09_3(k),offset-(pair?1:0),2.22)
  root.userData.gates=xs;return root
}
