import {rand,boxPlanes} from './mesh.mjs'
import {field,panel,fascia,soffit} from './panels.mjs'
const {abs,min,max}=Math
// 在原来屋面的同一局部系里拆除外瓦、背板。露出的椽不随外瓦一起消失。
function planes(points){
  return points.map(([x,z],i)=>{
    const [u,v]=points[(i+1)%points.length]
    return [z-v,u-x,x*v-z*u]
  })
}
const splitDeck=[[-.52,-.28],[-.201,-.43],[.33,-.42],[.602,-.22],[.585,.197],[.30,.466],[-.32,.49],[-.56,.238]]
const splitFace=[[-.675,-.25],[-.42,-.566],[.151,-.641],[.523,-.48],[.72,-.025],[.675,.354],[.306,.601],[-.38,.562],[-.712,.249]]
const tooth=(b,x,z,w,len,y,key,seed)=>{
  const f=rand(seed,11)>.5?-1:1
  const cut=.24+rand(seed,22)*.52
  const p=[[-.52,0],[.5,0],[.45,cut],[.32,cut+.042],[.26,cut+.3],[.08,cut-.09],
    [-.04,.8],[-.13,1],[-.21,.965],[-.26,.48],[-.4,.59]].map(([u,v])=>[x+w*(f*u+.18*v),z+len*v])
  b.solid(p,(_,t)=>y-(t-z)*.13,(_,t)=>y+.034-(t-z)*.13,key,
    {seed,end:true,swap:true,side:'heart',sideLight:.72,tint:.84})
}
function breach(b,p,o){
  const deckMask={holes:[planes(splitDeck)]}
  const bites=[
    [[-.427,-.28,.42,.714],[.515,.75,-.36,.14],[-.59,-.43,-.55,-.42],[-.675,-.455,.12,.39]],
    [[-.634,-.327,-.622,-.271],[.291,.52,.373,.648],[-.45,-.06,.47,.651],[.393,.768,-.257,.216]],
    [[-.78,-.43,-.138,.171],[.132,.425,-.654,-.307],[.385,.75,.244,.443],[-.195,.061,.456,.619]]
  ][p.id-1]
  const tileMask={holes:[planes(splitFace),...bites.map(boxPlanes)]}
  panel(b,p,{...o,tileMask,deckMask,broken:true})
  b.scope(field(p),()=>b.section('断板、钉眼和幸存横撑',()=>{
    b.box(-.61,.611,.125,.181,.15,.213,'split',{seed:o.seed,end:true})
    b.box(-.51,-.058,-.248,-.19,.151,.206,'beam',{seed:o.seed+1,end:true})
    for(let x of [-.482,0,.482])b.stud([x,.213,.153],[0,1,0],.011,'lead')
    for(const [i,[x,z,w,l]] of [[-.357,-.44,.164,.205],[-.183,-.45,.136,.139],[.137,-.461,.19,.206],
      [.321,-.445,.105,.11],[-.256,.51,.184,-.167],[.213,.492,.203,-.216],[.359,.435,.119,-.123]].entries())
      if(i!==p.id+1)tooth(b,x,z,w,l*(.69+.53*rand(i,p.id)),.169,i%2?'weather':'board',o.seed+i*16+p.id)
    // 一块没完全脱落的裂边。下面仍可看见完整的板厚。
    const piece=[[.414,.496],[.50,.353],[.53,.381],[.638,.283],[.659,.488],[.64,.59],[.475,.612]]
    b.solid(piece,(x,z)=>.167+z*.165,(x,z)=>.205+z*.165,p.skin+11,{full:true,seed:o.seed,
      side:p.id===1?'heart':p.id===2?'ridge':'edge',tint:.91})
    const shard=[[.44,-.52],[.674,-.42],[.687,-.29],[.613,-.277],[.605,-.188],[.558,-.272],[.525,-.234]]
    b.solid(shard,(x,z)=>.24+.29*(x-.571),(x,z)=>.29+.29*(x-.571),
      p.skin+3,{seed:o.seed,full:true,side:p.cap})
    b.solid([[-.628,.154],[-.487,.199],[-.546,.245],[-.472,.339],[-.61,.374],[-.685,.244]],
      .211,(x,z)=>.257-.216*(x+.59),p.skin+2,{full:true,side:p.cap})
  }))
}
export const recess=Object.freeze({x:.065,z:-.074,rx:.872,rz:.781,depth:.444})
// 断成四面向内折的坡。按同一组折线裁切每个实心面，而非只移动瓦心。
// 插值 UV 后重新求法线，使外瓦、封板、椽和切边的转折位置保持相同。
const mix=(u,v,t)=>u.map((x,i)=>x+(v[i]-x)*t)
function split(points,distance){
  const ins=[],outs=[]
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[j],b=points[i],u=distance(a),v=distance(b)
    if((u<0)!==(v<0)){
      const pt=mix(a,b,u/(u-v));ins.push(pt);outs.push(pt)
    }
    ;(v<0?outs:ins).push(b)
  }
  return [ins,outs]
}
function depression(b,p,o){
  const {x,z,rx,rz,depth}=recess
  const d=[v=>1-(v[0]-x)/rx,v=>1+(v[0]-x)/rx,v=>1-(v[2]-z)/rz,v=>1+(v[2]-z)/rz]
  const raw=b.face.bind(b)
  function deform(points,tex,shade,flip){
    const emit=(poly,disp)=>{
      if(poly.length<3)return
      const vs=poly.map(p=>[p[0],p[1]-disp(p),p[2]]),uv=poly.map(p=>p.slice(3))
      for(let i=2;i<poly.length;i++)raw([vs[0],vs[i-1],vs[i]],[uv[0],uv[i-1],uv[i]],shade,flip)
    }
    let inner=points.map((pt,i)=>[...pt,...tex[i]])
    for(let a=0;a<d.length;a++){
      const [inside,out]=split(inner,d[a])
      if(out.length){
        // 共享长边的两侧都要在外折线处补点，避免用一条长边对着两条短边。
        let pieces=[out]
        for(let t=a+1;t<d.length;t++)pieces=pieces.flatMap(q=>split(q,d[t])).filter(q=>q.length>=3)
        for(const cut of pieces)emit(cut,()=>0)
      }
      inner=inside
      if(inner.length<3)return
    }
    for(let i=0;i<4;i++){
      let cell=inner
      for(let j=0;j<4;j++)if(i!==j)cell=split(cell,v=>d[j](v)-d[i](v))[0]
      const [bottom,slope]=split(cell,v=>d[i](v)-.82)
      emit(slope,v=>depth*d[i](v));emit(bottom,()=>depth*.82)
    }
  }
  const crack=planes([[-.461,-.184],[-.226,-.316],[.416,-.041],[.32,.052],[-.165,-.082]])
  const scar=planes([[-.133,-.212],[.12,-.18],[.04,.075],[-.134,.272],[-.092,-.059]])
  const holes=[crack,scar,boxPlanes([-.271,-.096,-.306,-.034])]
  if(p.id===2)holes.push(boxPlanes([.155,.432,-.091,.108]))
  b.scope({face:deform},()=>{
    panel(b,p,{...o,tileMask:{holes},broken:true})
    b.scope(field(p),()=>{
      b.solid([[-.147,-.133],[.115,-.068],[.047,-.013],[-.198,-.022]],.215,.273,p.skin+4,{seed:7,full:true,tint:.8})
      b.solid([[-.409,-.19],[-.192,-.304],[-.255,-.141],[-.22,-.088],[-.34,-.125]],.235,.286,p.skin+8,{full:true,tint:.96,side:p.cap})
    })
  })
}
function patch(b,p,o){
  panel(b,p,{...o,damage:'patch'})
  b.scope(field(p),()=>b.section('补瓦下的铅片与双侧钳条',()=>{
    // 垫片伸进原排瓦。铆钉集中在换瓦边界，中央保留新瓦面。
    b.box(-.606,.48,-.365,.523,.26,.319,'oxide',{seed:o.seed})
    for(const [i,x] of [-.55,.423].entries()){
      const y=p.lip+.043,key=p.id===3?'bronze':'iron'
      const t=i===0?-.427:-.206,e=i===0?.312:.606
      const strap=[[x-.063,t+.06],[x,t],[x+.063,t+.06],[x+.032,t+.121],[x+.032,e-.134],[x+.061,e-.078],
        [x+.041,e-.027],[x,e],[x-.046,e-.029],[x-.061,e-.078],[x-.032,e-.132],[x-.032,t+.121]]
      b.solid(strap,y-.084,y+.021,key,{seed:o.seed+i,swap:true})
      b.box(x-.014,x+.014,t+.077,e-.061,y+.018,y+.029,p.flashing,{seed:43+i,swap:true})
      for(const z of [t+.052,.04,e-.062])b.stud([x,y+(z===t+.052?.021:.029),z],[0,1,0],.022,'brass',i)
    }
    // 下缘有一块压片，外露面留出打补丁的浅色切口。
    const batten=[[-.47,.487],[.36,.487],[.41,.535],[.315,.61],[-.406,.61],[-.502,.544]]
    b.solid(batten,p.lip-.033,p.lip+.056,p.id===1?'heart':p.flashing,{seed:o.seed,side:'iron',end:true})
    for(const x of [-.366,.26])b.stud([x,p.lip+.056,.548],[0,1,0],.017,'lead')
  }))
}
function tornEdge(b,p,o){
  const jag=[[[.415,.56,.61,.85],[.74,1,.205,.52],[.28,.439,.834,1]],
    [[.37,.75,.531,.8],[.742,.958,.21,.429],[.868,1,.071,.264]],
    [[.256,.559,.681,.998],[.586,.728,.377,.651],[.822,1,.134,.46]]][p.id-1]
  const tileMask={planes:[[-1,-.86,1.107]],holes:jag.map(boxPlanes)}
  const deckMask={planes:[[-1,-1.01,1.412]],holes:[boxPlanes([.57,.725,.726,.904]),boxPlanes([.807,.906,.48,.635])]}
  const beamMask={planes:[[-1,-.86,1.44]]}
  panel(b,p,{...o,tileMask,deckMask,beamMask,broken:true})
  b.scope({mask:deckMask},()=>soffit(b,p,o))
  fascia(b,p,{...o,broken:true})
  b.section('檐尾撕裂与翻卷铁带',()=>{
    b.scope(field(p),()=>{
      for(const [i,[x,z,w,l]] of [[.416,.912,.092,.083],[.51,.809,.103,.173],[.736,.623,.117,.113],[.86,.467,.145,.162]].entries())
        tooth(b,x,z,w,l,.149,i%2?'heart':'split',o.seed+i+p.id)
      b.box(.884,.972,.48,.625,.032,.114,'heart',{seed:88,swap:true,end:true})
      for(const [i,[x,z,w,l]] of [[.172,.85,.146,.083],[.362,.63,.158,.143],[.545,.4,.159,.126],
        [.721,.24,.128,.115],[.842,.043,.133,.124]].entries()){
        if(i===p.id)continue
        const outline=[[0,0],[w,-.012],[w*1.1,l*.55],[w*.65,l*.825],[w*.51,l*1.33],[w*.24,l*.79]].map(([u,v])=>[x+u,z+v])
        b.solid(outline,(_,v)=>.263-(v-z)*.25,(_,v)=>.308-(v-z)*.25,p.skin+(i*2),{full:true,seed:i,side:p.cap})
      }
    })
    for(const [z,y,a] of [[1.07,.04,.134],[1.049,.146,.086],[1.047,.22,.178]]){
      b.solid([[.407,z-.025],[.42+a,z-.012],[.47,z+.008],[.51,z+.017],[.409,z+.02]],y,y+.024,
        'heart',{seed:47,side:'split',tint:.93})
    }
    const strap=[[.32,.179],[.36,.222],[.483,.127],[.511,.066],[.477,.051],[.44,.102]]
    b.sweep(strap,(t,x,y)=>[x,y,1.059+.027*t+(x-.32)*.29],p.strap,{seed:o.seed})
    b.stud([.355,.181,1.093],[0,0,1],.019,'brass')
  })
}
export function damage(b,p,k,o){
  return ({D1:breach,D2:depression,D3:patch,D4:tornEdge})[k](b,p,o)
}
