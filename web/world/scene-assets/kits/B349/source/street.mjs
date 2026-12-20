import {PI,TAU,group,place,seq,polar,axes,signs,orient} from './form.mjs'
import {part,setState} from './kit.mjs'
import {flame} from './lamplight.mjs'
import {WAY_09_2} from './portals.mjs'
const fe='iron',cu='copper',bright=[1.46,1.61,1.54],oxide=[.68,.92,1.02]
function stem(s){
  s.turn(fe,[0,0,0],[[0,0,.56],[.123,0,.79],[.139,.017,1.31],[.133,.046,1.41,cu],
    [.121,.059,1.16],[.104,.06,1.64,fe],[.09,.098,1.31],[.059,.155,1.4],[.051,.27,1.08],
    [.066,.3,1.25,cu],[.067,.325,1.33],[.057,.335,1.54,fe],[.073,.375,1.45],[.113,.416,1.33],[0,.418,.64]],10)
  for(let j=0;j<5;j++){
    const a=TAU*j/5
    s.tube(fe,[[.099,.062],[.073,.14],[.058,.236],[.063,.287]].map(([d,h])=>polar(a,d,h)),
      [.018,.013,.009,.007],1.68,5)
  }
}
function cage(s){
  s.turn(fe,[0,0,0],[[0,.401,.44],[.103,.401,.63],[.151,.432,1.12,cu],[.155,.446,1.41],
    [.15,.457,1.33,fe],[.127,.463,1.24],[.111,.47,.58],[.059,.464,.69,cu],
    [.057,.483,1.46],[.035,.501,1.56],[0,.501,.54]],8)
  s.disc('cinder',[0,.515,0],.015,.032,1,6)
  for(let i=0;i<6;i++){
    const a=(i+.5)*TAU/6,p=orient(a)
    const frame=[[.127,.449],[.139,.49],[.16,.766],[.158,.804],[.17,.837]]
    s.tube(fe,frame.map(([d,h])=>p(0,h,d)),[.015,.011,.012,.017,.015],1.39,6)
    for(const [d,h] of [[.138,.489],[.157,.779]])s.disc(cu,p(0,h,d),.019,.024,1.54,7)
  }
  for(let i=0;i<6;i++){
    const a=i*TAU/6,p=orient(a)
    for(const e of signs){
      const edge=[[.076,.766],[.064,.741],[.024,.707],[0,.662]]
      s.tube(fe,edge.map(([x,y])=>p(e*x,y,.144)),[.009,.008,.007,.009],1.37,5,false,polar(a,1))
      s.tube(cu,[p(.062*e,.53,.125),p(.021*e,.552,.127),p(0,.578,.129)],.005,1.39,4)
    }
    s.tube(cu,[p(0,.804,.143),p(0,.737,.145),p(0,.692,.143)],[.011,.016,.003],bright,5)
    if(i===0){
      s.block(fe,[.057,.619,.131],[.035,.055,.018],1.5,.004)
      s.pin(cu,[.057,.617,.141],.011,1.6)
    }
  }
  s.turn(fe,[0,0,0],[[.142,.784,.64],[.173,.784,1.1],[.174,.812,1.34,cu],
    [.167,.822,1.64],[.14,.824,1.23,fe],[.14,.793,.46],[.142,.784,.61]],6)
}
// 六片小幅厚玻璃分别具有内、外壁和磨边，玻璃作为整体能取下。
function panes(s){
  for(let i=0;i<6;i++){
    const a=i*TAU/6,p=orient(a)
    const points=[[-.066,.459],[.066,.459],[.079,.793],[-.079,.793]]
    const at=d=>points.map(([x,y])=>p(x,y,d+(y-.459)*.068))
    const inside=at(.104),outside=at(.116)
    const uv=points.map(([x,y])=>[x+.38+.179*i,y])
    s.face('glass',outside,1.88,{out:polar(a,1),uv})
    s.face('glass',inside,1.41,{out:polar(a,-1),uv})
    for(let j=0;j<4;j++){
      const q=(j+1)%4
      s.face('glass',[inside[j],inside[q],outside[q],outside[j]],2.12)
    }
  }
}
export function LIT_06_1(k,{suspended=false,...o}={}){
  return part(k,'LIT_06_1',suspended,s=>{
    if(!suspended)stem(s)
    else s.turn(cu,[0,0,0],[[0,.336,.63],[.032,.372,1.31],[.024,.383,.93,fe],
      [.07,.41,1.51],[0,.42,.46]],8)
    cage(s);s.layer('shade',{shade:true},panes)
    flame(s,[0,.52,0],1.02)
    s.anchor('cap',0,.824,0)
    if(!suspended)s.anchor('foot',0,0,0,[0,-1,0])
  },o)
}
export function LIT_06_2(k){
  return part(k,'LIT_06_2',0,s=>{
    s.block(fe,[0,.021,0],[.327,.042,.336],1.37,.007,.054)
    s.turn(cu,[0,0,0],[[.141,.04,.82],[.158,.045,1.42],[.149,.059,1.56,fe],
      [.139,.099,1.19],[.15,.105,1.46,cu],[.148,.117,1.56],[.113,.117,1.02,fe],[.11,.075,.57],[0,.074,.44]],10)
    for(const e of signs)for(const j of signs)s.pin(cu,[e*.115,.042,j*.116],.016,bright,'y')
    s.anchor('sill',0,0,0,[0,-1,0]);s.anchor('socket',0,.117,0)
  })
}
export function LIT_06_3(k){
  // 鹅颈臂沿门框向外伸出，横向宽度保持在门侧矮础以内。
  return part(k,'LIT_06_3',0,s=>{
    stem(s)
    s.turn(fe,[0,0,0],[[0,.39],[.079,.39,1.37],[.078,.443,1.33,cu],[.067,.45,1.55,fe],
      [.052,.47,1.24],[.05,1.162,1.3],[.067,1.199,1.42,cu],[.065,1.235,1.54,fe],
      [.043,1.259,1.27],[0,1.283,1.65]],8)
    const line=p=>p.map(([d,h])=>[0,h,d])
    const neck=[[0,1.173],[.073,1.266],[.149,1.335],[.26,1.381],[.378,1.393],[.47,1.356],
      [.512,1.279],[.495,1.211],[.453,1.186],[.415,1.202],[.414,1.241]]
    s.tube(fe,line(neck),[.037,.035,.032,.025,.022,.023,.024,.018,.016,.013,.007],1.45,8,false,axes[0])
    s.tube(cu,line([[.038,.826],[.119,.893],[.2,1.05],[.246,1.246],[.352,1.386]]),
      [.019,.02,.014,.015,.018],1.15,6,false,axes[0])
    s.tube(fe,line([[.039,1.175],[.128,1.108],[.202,1.106],[.263,1.146],[.256,1.204],[.207,1.22],[.183,1.181]]),
      [.02,.019,.014,.012,.012,.01,.009],1.25,6,false,axes[0])
    for(const y of [.738,.835,1.136])s.disc(cu,[0,y,0],.061,.03,1.51,10)
    s.anchor('crook',0,1.195,.451,[0,-1,0])
  })
}
export function LIT_06_4(k){
  return part(k,'LIT_06_4',0,s=>{
    s.turn(fe,[0,0,0],[[0,0,.48],[.162,0,.62],[.186,-.013,.96],[.191,.008,1.71,cu],
      [.186,.022,1.44],[.164,.03,1.39,fe],[.116,.086,oxide],[.088,.136,1.48],
      [.067,.154,1.24],[.058,.187,1.43,cu],[.066,.194,1.58],[.049,.219,1.35],[0,.219,1.03]],12)
    for(let j=0;j<6;j++){
      const a=(j+.5)*TAU/6
      s.tube(cu,[[.18,.017],[.153,.042],[.11,.094],[.083,.148],[.043,.172]].map(([d,h])=>polar(a,d,h)),
        [.009,.008,.007,.006,.004],1.52,5,false,polar(a+PI/2,1))
      s.tube(fe,[polar(a+.45,.12,.087),polar(a+.45,.094,.126)],.008,1.78,4)
    }
    s.disc(fe,[0,.227,0],.034,.022,1.47,8)
    s.ring(cu,[0,.294,0],.062,.011,1.6,'z',16,6,1.22)
    s.anchor('ring',0,.37,0)
  })
}
export function street(k,{bracket=false,base=true,...state}={}){
  const root=group(k.T,'street'),h=base?.56:0
  if(base)place(root,WAY_09_2(k))
  place(root,LIT_06_2(k),0,h)
  const y=h+.117,z=bracket?.451:0
  if(bracket)place(root,LIT_06_3(k),0,y)
  place(root,LIT_06_1(k,{suspended:bracket}),0,y,z)
  place(root,LIT_06_4(k),0,y+.824,z)
  return setState(root,state)
}
