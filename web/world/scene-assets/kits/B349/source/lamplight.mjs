import {PI,TAU,seq,signs,group,place,axes,orient,polar,noise} from './form.mjs'
import {part,setState} from './kit.mjs'
const fe='iron',cu='copper',glass='glass'
const aged=[.85,.86,.98],bright=[1.61,1.75,1.54]
export function flame(s,base,size=1){
  const [x,y,z]=base,focus=s.anchor('focus',x,y+.074*size,z)
  s.layer('flame',{active:true,flame:true},u=>{
    for(const [m,fac,d] of [['flame',1,0],['heart',.56,.026]]){
      const rings=[[0,.001,.006],[.001,.026,.037],[-.008,.066,.041],[0,.099,.029],[.019,.144,.016],[.012,.187,.001]]
      const contour=(j,i)=>{
        const [ox,h,r]=rings[j],a=TAU*i/8
        return [x+(ox+r*fac*Math.sin(a))*size,y+h*(.32+.68*fac)*size,z+(r*fac*Math.cos(a)+d)*size]
      }
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<8;i++){
        const A=contour(j,i),B=contour(j,i+1),C=contour(j+1,i+1),D=contour(j+1,i)
        const t=[.53,.91,1.38,1.55,1.2,.88]
        u.face(m,[A,B,C,D],1,{colors:[t[j],t[j],t[j+1],t[j+1]]})
      }
    }
  })
  // 未确认点燃时即使单开 flame 或 halo 也不显示发光层。
  const halo=new s.T.Sprite(s.kit.materials.halo)
  halo.name='halo';halo.scale.setScalar(1.12*size)
  halo.userData.when={active:true,halo:true};halo.renderOrder=7
  halo.raycast=()=>{}
  focus.add(halo)
}
// 双层厚灯管。靠近排烟口的内壁以短竖带沉积烟灰。
function chimney(s){
  s.turn(glass,[0,0,0],[[.105,.215,1],[.122,.215,1.8],[.142,.242,1.62],
    [.149,.307,1.54],[.139,.351,1.71],[.101,.435,1.37],[.09,.5,1.02],[.084,.603,.89],[.089,.619,.91],
    [.078,.619,.62],[.074,.602,.25],[.08,.497,.59],[.093,.434,.86],[.128,.349,1.05],[.137,.304,.97],
    [.131,.242,.89],[.105,.215,.84]],16)
  for(let i=0;i<18;i++){
    const a=i*TAU/18,r=noise(i,217)
    const p=orient(a)
    const t=.44+r*.082
    s.face(glass,[p(-.011,.598,.075),p(.013,.598,.075),p(.006,t+.012,.083),p(-.003,t,.084)],
      [.12,.085,.109],{out:polar(a,1)})
  }
}
export function LIT_07_1(k,o={}){
  return part(k,'LIT_07_1',0,s=>{
    // 铁圈承接扁油壶。下方是真实封底，铜皮在裙边和灯嘴处翻起。
    s.turn(fe,[0,0,0],[[0,0,.62],[.139,0,.65],[.17,.019,1.2],[.173,.04,1.54],[.159,.057,.67,cu],
      [.181,.064,1.27],[.194,.098,1.21],[.191,.123,1.31],[.181,.139,1.54,fe],
      [.18,.15,1.31],[.147,.169,1.08],[.105,.177,.81,cu],[.099,.194,1.71],[0,.194,.64]],16)
    s.turn(cu,[0,0,0],[[.137,.169,.94],[.155,.183,1.16],[.151,.198,1.42,fe],[.128,.216,1.31],
      [.086,.216,.76,cu],[.076,.223,1.14],[.058,.242,1.55],[.045,.245,.91],[0,.245,.46]],16)
    s.disc('cinder',[0,.257,0],.02,.03,1,8)
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      s.disc(fe,polar(a,.116,.217),.012,.005,.61,6)
      s.disc(cu,polar(a,.166,.151),.008,.013,1.48,6)
    }
    s.disc(cu,[.074,.207,.132],.026,.116,1.24,8,'z')
    s.disc(fe,[.074,.207,.198],.036,.023,1.36,12,'z')
    s.pin(cu,[.074,.207,.211],.018,1.65)
    s.disc(cu,[-.094,.168,.118],.036,.037,.96,10)
    s.disc(fe,[-.094,.192,.118],.041,.022,1.22,10)
    s.layer('chimney',{shade:true},chimney)
    for(const e of signs){
      const path=[[.147,.046],[.193,.075],[.217,.122],[.22,.209],[.212,.49],[.193,.581],[.133,.634],[.102,.64]]
      s.tube(fe,path.map(([x,y])=>[x*e,y,0]),[.023,.024,.021,.019,.019,.026,.022,.016],1.35,7,false,axes[2])
      for(const j of signs){
        s.tube(fe,[[e*.189,.137,j*.023],[e*.152,.26,j*.081],[e*.114,.363,j*.112],
          [e*.044,.484,j*.137],[0,.538,j*.124]],.01,1.28,5,false,axes[2])
        s.tube(fe,[[e*.177,.582,j*.051],[e*.104,.504,j*.108],[e*.04,.409,j*.154],
          [0,.344,j*.171]],.009,1.56,5,false,axes[2])
        s.pin(cu,[e*.123,.333,j*.105],.013,bright,'z',j)
      }
      s.disc(cu,[.212*e,.49,0],.035,.042,1.64,10,'x')
      s.pin(fe,[.235*e,.49,0],.016,1.68,'x',e)
      s.anchor('bail-'+e,e*.228,.49,0,[e,0,0])
    }
    s.ring(fe,[0,.344,0],.169,.012,1.22,'y',16)
    s.ring(cu,[0,.536,0],.128,.009,1.5,'y',16)
    s.turn(fe,[0,0,0],[[.098,.57,.39],[.151,.57,.69],[.171,.579,1.32],[.17,.596,1.57,cu],[.149,.608,1.18,fe],
      [.115,.632,.86],[.106,.676,1.2],[.125,.686,1.61,cu],[.122,.699,1.36,fe],
      [.078,.712,1.32],[.053,.731,1.54],[0,.731,.75]],16)
    for(let j=0;j<12;j++){
      const a=j*TAU/12,p=orient(a)
      s.tube('cinder',[p(0,.632,.113),p(0,.669,.111)],.011,.49,5)
      if(j%2===0)s.tube(cu,[p(0,.597,.159),p(0,.618,.14),p(0,.633,.114)],.007,1.47,4)
    }
    flame(s,[0,.268,0],1.16)
  },o)
}
export function LIT_07_2(k){
  return part(k,'LIT_07_2',0,s=>{
    for(let i=0;i<5;i++){
      const y=.045+i*.063
      s.ring(i===2?cu:fe,[0,y,0],.026,.0078,i===2?1.44:1.63,i%2?'z':'x',12,5,1.81)
    }
    s.anchor('lower',0,0,0,[0,-1,0]);s.anchor('upper',0,.342,0)
  })
}
export function LIT_07_3(k){
  return part(k,'LIT_07_3',0,s=>{
    s.block(fe,[0,.143,0],[.264,.029,.128],1.35,.005,.03)
    for(const e of signs)s.pin(cu,[e*.088,.128,0],.022,bright,'y',-1)
    s.disc(cu,[0,.123,0],.048,.031,1.27,10)
    s.tube(fe,[[0,.114,0],[0,.086,0],[-.031,.063,0],[-.035,.025,0],[-.017,.004,0],[.007,0,0],
      [.03,.012,0],[.034,.043,0]],[.022,.018,.014,.012,.012,.012,.01,.006],1.48,7,false,axes[2])
    s.anchor('beam',0,.1575,0);s.anchor('link',0,0,0,[0,-1,0])
  })
}
export function LIT_07_4(k){
  return part(k,'LIT_07_4',0,s=>{
    const points=[[-.228,0],[-.249,.056],[-.238,.182],[-.185,.276],[-.104,.341],[-.047,.365],[0,.374],
      [.047,.365],[.104,.341],[.185,.276],[.238,.182],[.249,.056],[.228,0]]
    s.tube(fe,points.map(([x,y])=>[x,y,0]),.011,1.54,6,false,axes[2])
    for(const e of signs){
      s.ring(cu,[e*.23,0,0],.024,.007,1.58,'x',10)
      s.tube(cu,[[.237*e,.178,0],[.221*e,.211,0]],.016,1.45,7)
      s.anchor('pin-'+e,.228*e,0,0,[e,0,0])
    }
    s.anchor('carry',0,.374,0)
  })
}
export function hanging(k,o={}){
  const root=group(k.T,'beam-lamp')
  // 组根落在梁底。提环穿入链节，吊钩穿入另一端。
  const Y=-1.3635
  place(root,LIT_07_1(k),0,Y)
  place(root,LIT_07_4(k),0,Y+.49)
  place(root,LIT_07_2(k),0,Y+.864)
  place(root,LIT_07_3(k),0,-.1575)
  return setState(root,o)
}
