import {PI,signs,noise,group,place,axes} from './form.mjs'
import {part} from './kit.mjs'

const oak='oak',fe='iron',cu='copper'
function checkSpan(n){
  if(!Number.isInteger(n*2)||n<.5||n>2.5)throw RangeError('单跨取 0.5 至 2.5 的半格倍数')
  return n
}
// 桥板横铺。纹理的近端为年轮，伸缩缝在两端各留 0.036 格。
export function WAY_07_1(k,{length=1,variant=0}={}){
  const L=checkSpan(length),A=L/2
  return part(k,'WAY_07_1',[L,variant],s=>{
    // 缝下有深色填麻层。斜刨口和节疤裂缝均不会露出下层。
    s.block(oak,[0,-.0515,0],[L,.087,.978],.27,0,0,0)
    for(const e of signs)s.block(fe,[0,-.009,e*.493],[L,.009,.014],.99,.0015)
    const n=Math.round(L*5),w=(L-.072)/n
    for(let i=0;i<n;i++){
      const edge=j=>Math.round((-A+.036+j*w)*1e6)/1e6
      const a=edge(i),b=edge(i+1),x=(a+b)/2
      const q=noise(i,variant),d=.490+q*.004
      const top=[[a,-d+.014],[a+.009,-d],[b-.021,-d],[b,-d+.009]]
      if(q>.51)top.push([b,-.16],[b-.012,-.128],[b-.004,-.116],[b,-.083])
      top.push([b,d-.017],[b-.012,d],[a+.023,d],[a,d-.009])
      if(q<.45)top.push([a,.3],[a+.016,.28],[a,.243])
      s.panel(oak,'y',top,-.064,0,.73+.32*q,.005,2,1.16)
      for(const e of signs){
        // 钉头嵌在板的收边斜面，最高点与板面齐平。
        s.disc(fe,[x,-.0041,e*(d-.005)],.011,.008,.84,6,'y',.79)
      }
    }
    for(const e of signs){
      s.block(oak,[0,-.142,.334*e],[L,.102,.116],.72,.009,0,0)
      s.block(oak,[0,-.121,.447*e],[L,.069,.068],.54,.006,0,0)
      s.anchor(e<0?'west':'east',e*A,0,0,[e,0,0])
      s.anchor(e<0?'north-rail':'south-rail',0,0,e*.438,[0,0,e])
    }
  },{variant})
}
export function WAY_07_2(k,{end=0}={}){
  if(![-1,0,1].includes(end))throw RangeError('end = -1 | 0 | 1')
  return part(k,'WAY_07_2',end,s=>{
    const w=end?.036:.072
    s.block(fe,[-end*.018,-.036,0],[w,.068,.997],.77,.002)
    const halves=end?[-end]:signs
    for(const e of halves){
      s.block(fe,[.020*e,-.012,0],[.028,.024,.99],1.27,.003)
      for(const z of [-.39,.39])s.block(cu,[.019*e,-.013,z],[.018,.025,.071],1.25,.002)
    }
    for(const d of signs){
      s.block(fe,[-end*.018,-.069,d*.484],[w,.119,.019],1.43,.003)
      s.pin(cu,[-end*.018,-.072,d*.493],.011,1.57,'z',d)
    }
    s.anchor('butt',0,0,0,[end||1,0,0])
  })
}
// 横向托木和竖销只占缝下空间，两侧的通长梁落在同一对榫肩上。
export function WAY_07_3(k){
  return part(k,'WAY_07_3',0,s=>{
    const p=[[-.489,-.129],[-.397,-.129],[-.393,-.192],[-.275,-.192],[-.269,-.13],
      [.269,-.13],[.275,-.192],[.393,-.192],[.397,-.129],[.489,-.129],[.489,-.194],
      [.423,-.22],[.195,-.229],[.16,-.212],[-.16,-.212],[-.195,-.229],[-.423,-.22],[-.489,-.194]]
    s.panel(oak,'x',p.map(([z,y])=>[y,z]),-.064,.064,.94,.004,2)
    for(const e of signs){
      s.block(fe,[0,-.19,e*.408],[.081,.086,.05],.92,.005,.008)
      s.block(fe,[0,-.225,e*.347],[.081,.028,.157],1.02,.005)
      s.pin(cu,[0,-.17,e*.488],.017,1.42,'z',e)
    }
    s.anchor('tie',0,-.193,0)
  })
}
export function WAY_07_4(k,{length=1}={}){
  const L=checkSpan(length),a=L*.5-.063
  return part(k,'WAY_07_4',L,s=>{
    for(const e of signs){
      const f=x=>e*x*a
      s.panel(oak,'z',[[f(.01),-.14],[f(.32),-.14],[f(1),-.201],[f(1),-.224],
        [f(.87),-.22],[f(.5),-.202],[f(.22),-.175],[f(.01),-.17]],-.032,.024,.79,.003,0)
      const x=f(.925)
      s.block(fe,[x,-.164,.001],[.044,.111,.074],1.36,.004,.003)
      s.pin(cu,[x,-.183,.038],.012,1.32)
    }
    s.panel(fe,'z',[[-.042,-.109],[.042,-.109],[.027,-.176],[0,-.194],[-.027,-.176]],.027,.042,1.08,.002)
    s.pin(cu,[0,-.146,.042],.012,1.49)
    s.anchor('rim',0,-.144,0,[0,0,-1])
  })
}

// 同一条金属尖券从两面均有实厚。卷端终止在护栏之内，中央是磨亮的偏心铜环。
function ironwork(s,x,w,z=0,y=0,H=1){
  const p=(a,b,c=0)=>[x+a*w,y+b*H,z+c]
  for(const e of signs){
    s.tube(fe,[p(e*.43,.092),p(e*.43,.48)],.017,1.13,5)
    s.tube(fe,[[.43,.169],[.38,.297],[.31,.363],[.2,.41],[.071,.448],[0,.492]]
      .map(([a,b])=>p(a*e,b)),.016,1.24,5,false,axes[2])
    s.tube(fe,[[.43,.203],[.358,.156],[.25,.143],[.168,.154],[.137,.198],[.18,.229],[.222,.2]]
      .map(([a,b])=>p(a*e,b)),[.017,.015,.014,.012,.012,.011,.007],1.56,4,false,axes[2])
    s.disc(cu,p(e*.43,.301),.022,.036,1.58,7)
  }
  s.tube(fe,[p(0,.098),p(0,.48)],.013,1.55,5)
  s.ring(cu,p(0,.294),Math.min(.084,w*.175),.012,1.53,'z',12,5,1.16)
  s.disc(cu,p(0,.314),.023,.048,1.4,6,'z')
}
function bar(s,L){
  s.block(oak,[0,.533,0],[L,.073,.10],1,.012,0,0)
  s.block(fe,[0,.487,0],[L,.025,.063],1.45,.004)
  s.block(oak,[0,.08,0],[L,.069,.078],.67,.009,0,0)
  const count=Math.max(1,Math.round(L*2))
  for(let j=0;j<count;j++)ironwork(s,(j+.5)*L/count-L*.5,L/count)
  // 栏脚在跨内直接着地，单独拆掉两头挂柱时也有支点。
  for(const e of signs){
    const x=e*(L*.5-.094)
    s.block(fe,[x,.034,0],[.055,.068,.079],1.15,.006,.005)
    s.block(cu,[x,.06,0],[.059,.014,.083],.97,.002)
  }
}
export function WAY_08_1(k,{length=1}={}){
  const L=checkSpan(length)
  return part(k,'WAY_08_1',L,s=>{
    bar(s,L)
    for(const e of signs)s.anchor(e<0?'left':'right',e*L/2,.533,0,[e,0,0])
  })
}
function upright(s,x,z,style){
  s.block(fe,[x,.039,z],[.116,.078,.116],1.04,.008,.019)
  s.block(oak,[x,.324,z],[.081,.534,.081],.94,.008,.012,1)
  for(const h of [.113,.437,.558]){
    s.block(fe,[x,h,z],[.097,.056,.098],1.26,.004,.008)
    s.block(cu,[x,h+.018,z],[.1,.014,.101],1.24,.001,.008)
  }
  s.turn(fe,[x,0,z],[[0,.578],[.063,.578,.74],[.066,.598,1.5],[.051,.613,1.4],
    [.032,.618,.94,cu],[.028,.643,1.57],[0,style==='corner'?.701:.661,1.8]],8)
  for(const e of signs)s.pin(cu,[x,.445,z+e*.049],.017,1.47,'z',e)
}
export function WAY_08_2(k){
  // 整格外角，两个短翼分别对接西边和北边的直栏。
  return part(k,'WAY_08_2',0,s=>{
    upright(s,.438,.438,'corner')
    for(let i=0;i<2;i++){
      const wing=s.layer('wing-'+i,null,u=>bar(u,.938))
      wing.position.set(i?.438:-.031,0,i?-.031:.438);wing.rotation.y=i?-PI/2:0
    }
    s.anchor('west',-.5,.533,.438,[-1,0,0]);s.anchor('north',.438,.533,-.5,[0,0,-1])
  })
}
export function WAY_08_3(k){
  // 原点取实际截止处，装在末端内侧。反向端绕 Y 转半圈。
  return part(k,'WAY_08_3',0,s=>{
    upright(s,-.063,0,'end')
    s.tube(fe,[[-.069,.409,0],[-.123,.408,0],[-.182,.34,0],[-.193,.252,0],[-.164,.207,0],
      [-.13,.208,0],[-.113,.244,0]],.014,1.61,5,false,axes[2])
    s.block(fe,[-.105,.533,0],[.04,.082,.109],1.32,.005)
    s.anchor('end',0,.533,0,[1,0,0])
  })
}
export function WAY_08_4(k){
  return part(k,'WAY_08_4',0,s=>{
    upright(s,0,0,'hook')
    s.tube(fe,[[0,.422,.041],[0,.412,.07],[0,.388,.091],[0,.321,.092],[0,.295,.114],
      [0,.305,.146],[0,.344,.146]],.013,1.32,6,false,axes[0])
    s.disc(cu,[0,.342,.146],.018,.025,1.6,7)
    s.anchor('hook',0,.301,.121,[0,-1,0])
  })
}
export function gallery(k,{lengths=Array(7).fill(1),seed=0,rails=true,omit=[],slim=false}={}){
  if(!lengths.length)throw Error('至少一跨')
  const root=group(k.T,'gallery'),L=lengths.reduce((a,b)=>a+checkSpan(b),0)
  const deck=place(root,group(k.T,'deck')),guard=place(root,group(k.T,'guard'))
  let x=-L/2
  for(let i=0;i<=lengths.length;i++){
    const end=i===0?-1:i===lengths.length?1:0
    place(deck,WAY_07_2(k,{end}),x)
    if(!slim&&!end)place(deck,WAY_07_3(k),x)
    const length=lengths[i]??0,middle=x+length/2
    if(i<lengths.length){
      place(deck,WAY_07_1(k,{length,variant:(i+seed)%7}),middle)
      if(!slim)for(const e of signs)place(deck,WAY_07_4(k,{length}),middle,0,.444*e,e<0?PI:0)
    }
    if(rails)for(const e of signs){
      const before=i>0&&!omit.includes(e*i),after=i<lengths.length&&!omit.includes(e*(i+1))
      const angle=e<0?PI:0,z=e*.438
      if(after)place(guard,WAY_08_1(k,{length}),middle,0,z,angle)
      if(before&&after)place(guard,WAY_08_4(k),x,0,z,angle)
      else if(before||after)place(guard,WAY_08_3(k),x,0,z,before?0:PI)
    }
    if(i<lengths.length)x+=length
  }
  root.userData.length=L;return root
}
