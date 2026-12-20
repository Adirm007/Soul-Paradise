import {PI, signs,group,place,orient,noise} from './form.mjs'
import {part} from './kit.mjs'
const r='rock',c='copper',f='iron'
const dark=[.49,.47,.6],salt=[1.36,1.31,1.22]
// 以宿主楼面的完成面为基准。最上方 0.125 让给实际铺装，底部有封底。
export function WAY_11_1(k,{width=1,depth=1,slim=false}={}){
  if(![width,depth].every(x=>x>=1&&Number.isInteger(x)))throw RangeError('楼板用整数格')
  return part(k,'WAY_11_1',[width,depth,slim],s=>{
    s.block(r,[0,-.159,0],[width,.068,depth],dark)
    if(!slim){
      s.block(r,[0,-.272,0],[width-.37,.158,depth-.37],.61)
      // 板底的长向板缝止于边框后方，仰看有真实的封闭断面。
      for(let j=0;j<depth;j++){
        const z=j-depth/2+.5
        const a=j===0?.189:0,b=j===depth-1?.189:0
        for(let i=0;i<width;i++){
          const x=i-width/2+.5
          const u=i===0?.189:0,v=i===width-1?.189:0
          s.block(r,[x+(u-v)/2,-.36,z+(a-b)/2],[1-u-v,.018,1-a-b],.78+.29*noise(i,j),.005,.013)
        }
      }
    }
    s.anchor('bed',0,-.125,0)
    for(const e of signs){
      s.anchor('side-x'+e,e*width/2,0,0,[e,0,0]);s.anchor('side-z'+e,0,0,e*depth/2,[0,0,e])
    }
  })
}
export function WAY_11_2(k,{variant=0}={}){
  return part(k,'WAY_11_2',variant,s=>{
    const a=.382+noise(variant)*.224
    s.block(r,[0,-.29,-.146],[1,.194,.089],dark,.006)
    for(const [x,w,t] of [[-.5+a/2,a,.96],[a/2,1-a,.74]]){
      s.block(r,[x,-.287,-.081],[w-.005,.106,.132],t,.009,.015)
    }
    s.block(r,[0,-.216,-.093],[1,.046,.186],salt,.007)
    s.block(r,[0,-.357,-.099],[1,.041,.163],dark,.006)
    s.block(r,[0,-.391,-.122],[1,.033,.126],1.07,.005)
    for(const e of signs){
      const x=e*.395
      s.block(f,[x,-.294,-.015],[.052,.102,.025],1.38,.004,.009)
      s.pin(c,[x,-.287,-.008],.013,1.18)
      s.anchor('lap-'+e,e*.5,-.294,-.098,[e,0,0])
    }
    s.anchor('bracket',0,-.406,-.123,[0,-1,0])
  })
}
// 右前角采用整根咬合的包角石。逆时针转 90° 即可包覆下一角。
export function WAY_11_3(k){
  return part(k,'WAY_11_3',0,s=>{
    for(const [a,b,d,t] of [[-.241,-.193,.002,salt],[-.351,-.241,.021,.82],[-.395,-.351,.01,dark],[-.424,-.395,.063,salt]]){
      const line=[[-.5,-d],[-.101,-d],[-d,-.101],[-d,-.5],[-.195,-.5],[-.195,-.26],[-.26,-.195],[-.5,-.195]]
      s.panel(r,'y',line,a,b,t,.006)
    }
    for(let i=0;i<2;i++){
      const e=s.layer('quoin-'+i,null,edge=>{
        edge.panel(f,'z',[[-.457,-.282],[-.216,-.253],[-.151,-.294],[-.216,-.338],[-.457,-.309]],-.03,-.009,1.28,.005)
        for(const x of [-.403,-.215])edge.pin(c,[x,-.295,-.011],.018,1.41)
      })
      if(i){e.rotation.y=PI/2;e.position.z=-.6}
    }
    s.anchor('corner',0,-.193,0,[Math.SQRT1_2,0,Math.SQRT1_2])
  })
}
export function WAY_11_4(k){
  return part(k,'WAY_11_4',0,s=>{
    const p=[[-.024,-.403],[-.151,-.399],[-.234,-.363],[-.47,-.363],
      [-.47,-.423],[-.363,-.506],[-.326,-.659],[-.221,-.659],[-.197,-.576],
      [-.158,-.526],[-.095,-.493],[-.024,-.478]]
    s.panel(r,'x',p.map(([z,y])=>[y,z]),-.126,.126,.98,.01)
    s.block(r,[0,-.439,-.105],[.324,.086,.204],salt,.009,.02)
    s.block(r,[0,-.638,-.271],[.278,.061,.146],dark,.009,.025)
    for(const e of signs){
      const x=e*.127
      s.tube(f,[[x,-.48,-.115],[x,-.517,-.201],[x,-.55,-.244],[x,-.623,-.266]],.014,1.38,5)
      s.pin(c,[x,-.529,-.232],.026,1.39,'x',e)
    }
    s.panel(f,'z',[[0,-.48],[.046,-.446],[0,-.403],[-.046,-.446]],-.016,-.001,1.24,.002)
    s.pin(c,[0,-.443,-.009],.015,1.58)
    s.anchor('head',0,-.406,-.123)
  })
}
export function foundation(k,{width=9,depth=7,seed=0,slim=false,arms=true}={}){
  if(width<2||depth<2)throw RangeError('整片包边最小为 2×2')
  const root=group(k.T,'foundation')
  place(root,WAY_11_1(k,{width,depth,slim}))
  if(!slim)for(let i=0;i<4;i++){
    const yaw=i*PI/2,p=orient(yaw),n=i%2?depth:width,d=(i%2?width:depth)/2
    place(root,WAY_11_3(k),...p(n/2,0,d),yaw)
    for(let j=0;j<n-1;j++){
      const x=j+1-n/2
      place(root,WAY_11_2(k,{variant:(i+j+seed)%4}),...p(x,0,d),yaw)
      if(arms&&(j+seed)%2===0)place(root,WAY_11_4(k),...p(x,0,d),yaw)
    }
  }
  return root
}
