import {PI,TAU,axes,seq,noise,polar,group,place,signs} from './form.mjs'
import {part,setState} from './kit.mjs'

const fe='iron',cu='copper',gilt=[1.74,1.86,1.62]
// 横向两点托住，避开木箱锁舌和木桶的龙头。下表只管夹具伸至哪个表面。
export const backs=Object.freeze({chest:.166,crate:.085,cupboard:.051,basket:.132,barrel:.129})
function mount(on){
  if(on!=null&&!Object.hasOwn(backs,on))throw RangeError('请传入五类可挂容器之一或 null')
  return on ? .066 : 0
}
function clip(s,on){
  if(!on)return
  for(const e of signs){
    const x=e*.121
    s.block(fe,[x,-.038,-backs[on]+.002],[.036,.061,.016],1.24,.002,.005)
    s.tube(fe,[[x,-.036,-backs[on]],[x,-.036,-.005],[x,-.051,.028],[x*.72,-.061,.069]],
      [.014,.012,.011,.011],1.37,6,false,axes[0])
    s.pin(cu,[x,-.038,-backs[on]+.009],.009,1.56)
    s.anchor('contact-'+e,x,-.038,-backs[on],[0,0,-1])
  }
}
// 非轴对称的破晶。每道折线在两层台阶间错位，尖端向一个侧面偏折。
function shard(s,m,x,y,z,w,h,lean,tint,n=6){
  const base=seq(n,i=>{
    const a=TAU*i/n+.14
    return [x+Math.sin(a)*w*.68,y,z+Math.cos(a)*w*.59]
  })
  const ridge=base.map(([u,,v],i)=>[
    x+(u-x)*1.51+lean*.67,y+h*(.55+noise(i,35)*.24),z+(v-z)*1.47])
  const tip=[x+lean,y+h,z+w*.12]
  for(let j=0;j<n;j++){
    const q=(j+1)%n,fac=.76+.52*noise(j,9)
    const tone=tint.map(v=>v*fac)
    s.face(m,[base[j],base[q],ridge[q],ridge[j]],tone)
    s.face(m,[ridge[j],ridge[q],tip],tone.map(v=>v*1.54))
  }
  s.face(m,base,tint,{out:[0,-1,0]})
}
export function LIT_04_1(k,o={}){
  const z=mount(o.on)
  return part(k,'LIT_04_1',z,s=>{
    shard(s,'gem',-.006,-.058,z,.061,.219,.033,[1.08,1.56,1.79],7)
    shard(s,'gem',-.032,-.054,z+.008,.033,.123,-.034,[1.16,1.36,1.83],5)
    shard(s,'gem',.016,-.054,z+.019,.031,.085,.041,[1.66,1.26,1.74],5)
    for(const active of [true,false])s.layer(active?'lit-crystal':'cold-crystal',{active},u=>{
      const m=active?'lumen':'rock'
      shard(u,m,0,-.051,z+.003,.045,.184,.022,active?[1.78,1.65,1.72]:[.15,.22,.52],6)
      shard(u,m,-.022,-.052,z+.014,.019,.098,-.027,active?[1.24,1.28,1.58]:[.25,.22,.58],5)
      for(const e of signs){
        u.tube(m,[[.018,.112,z+e*.022],[-.006,.061,z+e*.049],[.007,.034,z+e*.049],
          [-.02,-.002,z+e*.039]],[.0009,.003,.002,.0008],active?[2.8,1.63,1.29]:[.91,1.21,1.87],4)
      }
    })
    s.anchor('core',0,0,z)
  },o)
}
export function LIT_04_2(k,o={}){
  const on=o.on??null,z=mount(on)
  return part(k,'LIT_04_2',on,s=>{
    clip(s,on)
    s.turn(fe,[0,0,z],[[0,-.079,.58],[.065,-.079,.7],[.095,-.065,1.33,cu],
      [.094,-.057,1.62],[.079,-.049,1.42,fe],[.062,-.047,1.25],[.051,-.065,.8],[0,-.065,.42]],8)
    for(let i=0;i<4;i++){
      const a=TAU*(i+.5)/4
      const pt=(r,y)=>{const p=polar(a,r,y);p[2]+=z;return p}
      const h=i%2?.007:.031
      s.tube(cu,[pt(.064,-.067),pt(.086,-.046),pt(.082,-.018),pt(.063,h),pt(.054,h+.009)],
        [.015,.014,.011,.008,.003],gilt,5,false,polar(a+PI/2,1))
      s.disc(fe,pt(.082,-.028),.014,.009,1.52,6)
    }
    s.anchor('seat',0,-.079,z,[0,-1,0])
  },o)
}
export function LIT_04_3(k){
  return part(k,'LIT_04_3',0,s=>{
    s.turn(fe,[0,0,0],[[0,-.1,.52],[.116,-.1,.77],[.123,-.091,1.44],[.118,-.083,1.63,cu],
      [.096,-.08,1.37],[.08,-.076,1.43,fe],[0,-.076,.66]],8)
    for(let j=0;j<8;j++)s.pin(cu,polar((j+.5)*TAU/8,.105,-.082),.007,1.51,'y')
    s.anchor('floor',0,-.1,0,[0,-1,0])
  })
}
// 松脂沿重力方向缓慢下坠。半透明壳内留有气孔、木屑和弯曲的琥珀芯。
function drop(s,m,c,r,h,t=1,seed=0){
  const n=14
  const rings=[[.005,0,0],[.66,.04,-.03],[.97,.17,-.086],[1,.37,-.07],[.86,.567,.018],
    [.63,.734,.16],[.48,.879,.17],[.26,.97,.105],[.008,1,.022]]
  const pt=(j,i)=>{
    const a=i*TAU/n,[R,H,u]=rings[j],v=.95+noise(i,seed)*.1
    return [c[0]+r*(v*R*Math.sin(a)+u),c[1]+h*(H+.024*R*Math.cos(3*a)),
      c[2]+r*.844*(v*R*Math.cos(a)+.055*Math.sin(j))]
  }
  for(let i=0;i<n;i++)for(let j=0;j<rings.length-1;j++){
    const q=(i+1)%n
    s.face(m,[pt(j,i),pt(j,q),pt(j+1,q),pt(j+1,i)],t,{uv:[[i/n*.48,j*.067],[(i+1)/n*.48,j*.067],
      [(i+1)/n*.48,(j+1)*.067],[i/n*.48,(j+1)*.067]]})
  }
  for(const j of [0,rings.length-1])s.face(m,seq(n,i=>pt(j,i)),t,{out:[0,j?1:-1,0]})
}
export function LIT_05_1(k,o={}){
  const z=mount(o.on)
  return part(k,'LIT_05_1',z,s=>{
    drop(s,'resin',[0,-.059,z],.081,.159,1.25)
    drop(s,'resin',[.053,-.054,z+.021],.034,.085,1.2,1)
    drop(s,'resin',[-.047,-.054,z-.005],.044,.11,1.45,2)
    for(let j=0;j<9;j++){
      const a=j*TAU/9
      const p=polar(a,.055,-.028+noise(j,42)*.071)
      p[2]+=z
      s.turn(j%4?'copper':'cinder',p,[[0,-.008],[.007,-.003,1.37],[.005,.006,1.9],[0,.009,1.58]],6)
    }
    for(const active of [false,true])s.layer(active?'lit-amber':'cold-amber',{active},u=>{
      drop(u,active?'ember':'rock',[0,-.055,z+.004],.061,.132,active?[2.57,2.11,1.62]:[.91,.22,.082])
    })
    s.anchor('core',0,0,z)
  },o)
}
export function LIT_05_2(k,o={}){
  const on=o.on??null,z=mount(on)
  return part(k,'LIT_05_2',on,s=>{
    const h=on?-.077:-.1
    s.turn(fe,[0,0,z],[[0,h,.61],[.079,h,1.18],[.087,h+.008,1.74],[.087,-.068,1.34,cu],
      [.113,-.053,1.41],[.118,-.039,1.56],[.111,-.033,1.61,fe],[.099,-.045,1.34],
      [.071,-.057,.93],[0,-.057,.62]],12)
    for(const e of signs){
      s.ring(cu,[e*.106,-.042,z],.02,.005,1.44,'z',10)
    }
    for(const a of [.35,1.19,4.91]){
      const q=polar(a,.093,-.055);q[2]+=z
      drop(s,'resin',q,.012,.024,1.65,5)
    }
    if(!on)s.anchor('floor',0,h,0,[0,-1,0])
    s.anchor('lip',0,-.033,z)
  },o)
}
export function LIT_05_3(k,o={}){
  const on=o.on??null,z=mount(on)
  return part(k,'LIT_05_3',on,s=>{
    clip(s,on)
    const rr=[.097,.099,.089,.076,.055]
    for(const e of signs)for(let j=0;j<6;j++){
      const path=seq(5,i=>{
        const a=(j+e*i*.5)*TAU/6
        const p=polar(a,rr[i]+e*.0015,-.045+i*.029)
        p[2]+=z;return p
      })
      s.tube(e===1?cu:fe,path,.0041,e===1?1.33:1.65,5)
      if(e===1)for(const i of [1,3])s.disc(cu,path[i],.006,.009,1.48,6)
    }
    s.ring(fe,[0,.071,z],.055,.005,1.57,'y',12,5)
    for(const e of signs)s.tube(cu,[[e*.053,.071,z],[e*.048,.101,z],[e*.025,.12,z],[0,.122,z]],.005,1.46,5)
    s.ring(cu,[0,.13,z],.012,.004,1.57,'z',10)
    s.anchor('loop',0,.139,z)
  },o)
}
export function portable(k,{item='prism',on=null,...state}={}){
  if(!['prism','resin'].includes(item))throw RangeError('item 须为 prism 或 resin')
  const root=group(k.T,item)
  root.userData.on=on
  const parts=item==='prism'?[LIT_04_1,LIT_04_2,...(on?[]:[LIT_04_3])]:[LIT_05_1,LIT_05_2,...(on?[LIT_05_3]:[])]
  for(const build of parts)place(root,build(k,{on}))
  place(root,group(k.T,'focus'))
  return setState(root,state)
}
// 已有容器根时只需要局部坐标。用快照的世界坐标安装时不重复套用父矩阵。
export function hangOn(k,body,{id,depth=1,item='prism',active=false}){
  if(!id||!Object.hasOwn(backs,id))throw RangeError('容器 ID 不可挂灯')
  return place(body,portable(k,{on:id,item,active}),0,.36,depth/2)
}
export function placeLight(k,deckLight,angle=0){
  if(!deckLight||deckLight.remaining<=0)return null
  const {at,lift,item,on}=deckLight
  const root=portable(k,{item,on,active:true})
  root.position.set(at.x,at.y*.36+lift,at.z)
  if(on)root.rotation.y=-angle*PI/180
  return root
}
