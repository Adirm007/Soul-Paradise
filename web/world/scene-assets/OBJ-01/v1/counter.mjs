import { loadOak } from './oak.mjs'
import { joinery } from './timber.mjs'

export const bowl = Object.freeze([.14,.82,.144])
const X=0,Y=1,Z=2, XY=[X,Y,Z], XZ=[X,Z,Y], ZY=[Z,Y,X]
const both=[-1,1]
const mirror=half=>[...half,...half.slice().reverse().map(([x,y])=>[-x,y])]
const rect=(l,r,b,t)=>[[l,b],[r,b],[r,t],[l,t]]
const oct=(cx,cy,r)=>Array.from({length:8},(_,i)=>{
  const a=(i+.5)*Math.PI/4
  return [cx+Math.cos(a)*r,cy+Math.sin(a)*r]
})
const cavity=y=>1-.44*Math.max(0,1-Math.abs(y-.678)/.11)

export function counterGeometry(T) {
  const {beam,finish}=joinery(T)
  // 手刨厚板，拼缝错开。左右的缺口不在同一直线上。
  const boards=[
    [[-.983,-.421],[-.922,-.478],[-.68,-.485],[-.37,-.477],[-.32,-.465],[-.25,-.482],
     [.54,-.485],[.763,-.48],[.913,-.476],[.981,-.408],[.979,-.245],[-.983,-.245]],
    [[-.984,-.241],[.979,-.241],[.985,-.133],[.975,-.094],[.984,-.042],[.984,-.001],[-.981,-.001]],
    [[-.98,.003],[.984,.003],[.98,.281],[-.985,.281],[-.985,.17],[-.97,.125],[-.98,.084]],
    [[-.985,.285],[.98,.285],[.98,.405],[.949,.454],[.91,.482],[.69,.485],
     [.32,.482],[.279,.468],[.237,.482],[-.231,.485],[-.58,.478],[-.755,.485],[-.91,.479],[-.98,.417]]
  ]
  const seams=[-.485,-.243,.001,.283,.485]
  boards.forEach((p,i)=>{
    beam(p,XZ,.678,.82,.021,X,1,{board:i,z0:seams[i],z1:seams[i+1]})
  })
  // 平嵌蝴蝶榫和木钉在色图里，保持桌面平齐。
  // 两端橇脚底的弧缺只留四处着地。柱肩、承板枕和中梁按各自木纹取向。
  for (const sign of both) {
    const x=sign*.685
    const end=(profile,r,b,axis,tone,opt)=>beam(profile,ZY,x-r,x+r,b,axis,tone,opt)
    end(mirror([[.126,.048],[.162,.035],[.196,0],[.411,0],[.437,.031],[.437,.084],[.392,.124],
      [.242,.124],[.198,.151]]),.111,.013,Z,.84,
      {ao:q=>.72+.28*Math.min(1,q[1]/.07)})
    end(mirror([[.196,.129],[.196,.174],[.141,.216],[.12,.395],[.144,.453],
      [.237,.528],[.237,.568]]),.088,.012,Y,.8,
      {ao:q=>.73+.27*Math.min(1,Math.abs(q[1]-.13)/.075,Math.abs(q[1]-.55)/.086)})
    end(mirror([[.215,.55],[.282,.566],[.319,.594],[.394,.594],[.436,.631],[.436,.678]]),
      .115,.012,Z,.94,{ao:q=>cavity(q[1])})
    for (const d of both) {
      // 端枕下的承托小肩，沿桌长看去是两对外露的方榫。
      const a=sign>0?x+.11:x-.134
      const z=d*.286
      beam(rect(z-.044,z+.044,.604,.654),ZY,a,a+.024,.005,X,.62,{peg:true,endScale:1.8})
    }
    const bl=sign>0?.77:-.944
    beam([[-.078,.219],[.077,.219],[.077,.311],[.061,.327],[-.078,.327]],ZY,
      bl,bl+.174,.009,X,.83,{peg:true,endScale:1.45})
    // 中梁穿出柱外，再用从上方打入、上宽下窄的硬木楔锁紧。
    beam([[.787,.154],[.827,.154],[.856,.348],[.872,.361],[.872,.409],
      [.854,.434],[.784,.434],[.778,.365]]
      .map(([a,y])=>[sign*a,y]),XY,-.051,.051,.006,Y,1.91)
    for(const z of [-.11,.11]) {
      const a=sign>0?.77:-.782
      beam(oct(z,.478,.023),ZY,a,a+.012,.002,X,.51,{peg:true,endScale:2})
    }
  }
  // 横撑在两柱之间，榫肩抵到柱内，束腰处留出脚下负形。
  beam(mirror([[.606,.188],[.606,.348],[.524,.348],[.494,.332],[.447,.332],
    [.432,.342]]),XY,-.084,.084,.011,X,.8,{ao:q=>.67+.33*Math.min(1,(.605-Math.abs(q[0]))/.102)})
  for(const sign of both) {
    // 酒馆常见的折线托肩，浅尖拱收向中缝。外露端面和贯穿榫由同一份料给出。
    const z=sign*.294
    const skirt=mirror([[.565,.475],[.64,.475],[.653,.505],[.758,.505],[.8,.551],
      [.8,.569],[.57,.569],[.57,.678]])
    // 从中段向两侧加深裙板。
    skirt.unshift([.05,.583],[.327,.556],[.458,.516],[.491,.488],[.535,.488])
    skirt.push([-.535,.488],[-.491,.488],[-.458,.516],[-.327,.556],[-.05,.583],[0,.598])
    beam(skirt,XY,z-.043,z+.043,.009,X,.99,{fascia:sign>0,ao:q=>cavity(q[1])})
    for (const d of both) {
      const x=d*.696
      const a=sign>0?.336:-.353
      beam(oct(x,.542,.029),XY,a,a+.017,.003,Z,1.7,{peg:true,endScale:2})
    }
    // 固定在柱内侧的斜肩，桌下两端留下可见的尖拱开口。
    const support=[[.166,.678],[.555,.678],[.61,.596],[.61,.351],
      [.529,.353],[.519,.406],[.464,.48],[.387,.548],[.292,.593],[.166,.622]]
    beam(support.map(([x,y])=>[sign*x,y]),XY,-.053,.053,.011,X,.85,
      {ao:q=>cavity(q[1])})
  }
  return finish()
}

// 可注入同一油木库。独立取出根组，改位姿时只动根组。几何、材质和纹理在同一套内共享。
export async function createCounterKit(T, oak) {
  const surface=oak??await loadOak(T)
  const geometry=counterGeometry(T), material=surface.material(true)
  function make() {
    const root=new T.Group()
    root.name='counter'
    Object.assign(root.userData,{pick:'counter',width:2,depth:1,opaque:false,transmits:true})
    const mesh=new T.Mesh(geometry,material)
    mesh.name='oak'
    mesh.castShadow=mesh.receiveShadow=true
    const slot=new T.Object3D()
    slot.name='bowl'
    slot.position.fromArray(bowl)
    root.add(mesh,slot)
    return root
  }
  return {make, geometry, material, dispose() {
    geometry.dispose()
    material.dispose()
    if (!oak) surface.dispose()
  }}
}
