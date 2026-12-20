// DRS-05 · 织工的隔帘。u 从中缝朝两侧，v 从坠边到吊点。
// 同一函数驱动正背布面、包边、坠块、吊环、搭扣和握绳，开合不重抽纹理。
import * as T from '/three.module.js'
import { TAU, sides } from './joinery.mjs'
import { socket,ports,grip,plinth,diamond } from './fittings.mjs'
import { uvOf,solid } from './surfaces.mjs'
import { motion } from './pose.mjs'
const {sin,cos,abs,PI,exp}=Math
const rodY=2.398
const holes=[.063,.282,.50,.718,.937]
export function fold(s,u,v,t){
  const cinch=exp(-((v-.448)**2)/.045)
  const width=.652-t*(.405+.117*cinch+.018*v)
  const center=.652-width
  const wave=TAU*(4.55*u-.033)+sin(v*3.66+u*5.2)*(.22+(.4*t))*sin(v*PI)+.095*s*Math.min(1,24*u)
  const bias=.019*(1-u)*sin(PI*v)
  const amp=.028+.011*(1-v)+.013*t*(1-v*v)
  const x=s*(center+width*u+sin(PI*u)*bias*(1-.76*t))
  const z=amp*cos(wave)+.0055*sin(2*wave)-.043*sin(v*PI)*sin(u*3.63+t)+
    s*.012*exp(-24*u)*Math.min(1,24*u)*(1-t)*(1-v*v)
  const hem=.104+.012*(sin(wave)+1)+t*(.039+.107*(1-u)**2)
  const top=2.302+.012*cos(TAU*(u-.063)/.219)
  const y=hem*(1-v)+top*v-.028*t*sin(PI*v)*cos(PI*u)
  return [x,y,z]
}
const follow=(s,u,v,offset=[0,0,0])=>({handler:'follow',s,u,v,offset})
motion('follow',(o,d,t)=>{
  const p=fold(d.s,d.u,d.v,t)
  if(d.through)p[2]=0
  o.position.set(...p.map((x,i)=>x+d.offset[i]))
})
motion('belt',(o,d,t)=>{
  const phase=Math.max(0,(t-.6)*2.5)
  const a=d.s*PI*.5*phase*phase*(3-2*phase)
  o.rotation.z=a
  o.position.set(d.s*.707,1.305,0)
})
// 翻扣先离开对面的蘑菇钉，再转出，最后落座。两侧采用同一扣合量。
motion('clasp',(o,d,t,bolt)=>{
  o.position.z=d.side*.042*Math.min(1,bolt/.15,(1-bolt)/.15)
  o.rotation.z=Math.min(1,Math.max(0,(bolt-.15)/.7))*PI/2
})
motion('runner',(o,d,t)=>{
  const p=fold(d.s,d.u,1,t)
  o.position.set(p[0],rodY,0)
})
// 收束后，相邻褶面的大小会相差一个数量级。先取每个三角形的单位法线
// 再等权平均，以免宽面把相邻窄折面的顶点法线推到背面。
function pleatNormals(g){
  const p=g.attributes.position,ix=g.index.array
  if(!g.attributes.normal)g.setAttribute('normal',new T.BufferAttribute(new Float32Array(p.count*3),3))
  const n=g.attributes.normal,array=n.array
  array.fill(0)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<ix.length;i+=3){
    a.fromBufferAttribute(p,ix[i])
    b.fromBufferAttribute(p,ix[i+1]).sub(a)
    c.fromBufferAttribute(p,ix[i+2]).sub(a)
    b.cross(c).normalize()
    for(let j=i;j<i+3;j++){
      const k=ix[j]*3
      array[k]+=b.x;array[k+1]+=b.y;array[k+2]+=b.z
    }
  }
  g.normalizeNormals()
  n.needsUpdate=true
}
motion('pleat',(mesh,d,t)=>{
  const g=mesh.geometry,pos=g.attributes.position,params=g.attributes.pleat
  for(let i=0;i<params.count;i++){
    const [x,y,z]=fold(d.s,params.getX(i),params.getY(i),t)
    pos.setXYZ(i,x,y,z+params.getZ(i))
  }
  pos.needsUpdate=true
  pleatNormals(g)
  g.computeBoundingBox();g.computeBoundingSphere()
})
// 布有前层、里衬和封闭的四道侧面。包边用同一网格坐标重新压缝。
function fabric(parent,s,map,border=false){
  const positions=[],coords=[],colors=[],ix=[],params=[]
  const nx=map?28:68,ny=map?10:24
  function rect(steps,rows,uvk,reverse,key,tint){
    const start=params.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=steps;i++){
      const u=i/steps,v=j/rows
      const [U,V,D]=uvk(u,v)
      positions.push(0,0,0)
      params.push(U,V,D)
      const [a,b]=uvOf(key,u,1-v)
      coords.push(a,b)
      const thread=border?1:1-.16*(.5-.5*cos(TAU*(4.55*U-.033)))
      colors.push(...tint.map(c=>c*thread))
      if(i<steps&&j<rows){
        const a=start+j*(steps+1)+i,b=a+1,c=a+steps+1,d=c+1
        if(reverse)ix.push(a,c,b,b,c,d);else ix.push(a,b,c,b,d,c)
      }
    }
  }
  if(!border){
    for(const k of sides)rect(nx,ny,(u,v)=>[u,v,k*.0115],s*k<0,k>0?'face':'lining',
      k>0?[1.14,1.13,1.12]:[.95,.94,1.02])
    for(const t of [0,1]){
      rect(1,ny,(u,v)=>[t,v,(u-.5)*.023],(t===0)!==(s>0),'port',[.79,.72,.83])
      rect(nx,1,(u,v)=>[u,t,(v-.5)*.023],(t===0)!==(s>0),'port',[.86,.75,.78])
    }
  }else{
    for(const k of sides){
      // 包缝有暗边、折返金线和连续的下折边，背面比正面旧。
      const col=k>0?[1.28,1.16,1.02]:[.89,.77,.71]
      for(const p of [0,1]){
        const u0=p?1-.021:.001
        rect(3,ny,(u,v)=>[u0+.02*u,.006+v*.988,k*.017],s*k<0,'hide',[.56,.51,.58])
        rect(2,ny,(u,v)=>[u0+.006+.009*u,.005+.99*v,k*.020],s*k<0,'hem',col)
      }
      rect(nx,2,(u,v)=>[u,.003+.021*v,k*.019],s*k<0,'port',[.71,.63,.68])
      rect(nx,1,(u,v)=>[u,.007+.006*v,k*.023],s*k<0,'hem',col)
      rect(nx,2,(u,v)=>[u,.975+.021*v,k*.016],s*k<0,'port',[.81,.74,.75])
    }
  }
  const g=new T.BufferGeometry()
  for(const [key,data,count] of [['position',positions,3],['pleat',params,3],['uv',coords,2],['color',colors,3]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,count))
  g.setIndex(ix)
  const mesh=new T.Mesh(g,solid)
  mesh.name=(border?'返针护边':'厚呢与里衬')+s
  mesh.castShadow=mesh.receiveShadow=true
  mesh.userData={drive:{handler:'pleat',s},flex:true}
  parent.add(mesh)
}
export function curtain({part,stock,map},key){
  if(key==='A1'){
    for(const s of sides){
      fabric(part,s,map)
      for(const [i,u] of holes.entries()){
        const b=stock('坠块'+s+':'+i,follow(s,u,0))
        b.rod('twine',[0,.013,0],[0,-.037,0],.006,6)
        b.turn('brass',[0,-.081,0],[0,-.018,0],[[0,.006],[.24,.015],[.71,.014],[1,.007]],7,.92)
        if(!map)b.rod('copper',[0,-.061,0],[0,-.051,0],.016,7)
        socket(b,'weight'+s+':'+i,[0,-.081,0],[0,-1,0],'weight')
        const top=stock('吊耳'+s+':'+i,follow(s,u,1))
        top.box('port',[0,.012,0],[.017,.043,.022],.003,1.13)
        socket(top,'loop'+s+':'+i,[0,0,0],[0,1,0],'axis')
      }
    }
  }
  if(key==='A2'){
    const b=stock('绞柱与披楣')
    ports(b,.67,2.275,.196)
    for(const s of sides){
      const x=s*.801
      plinth(b,x,.251,.351,.237,'stone',.91)
      b.turn('oak',[x,.197,0],[x,2.447,0],[[0,.114],[.043,.114],[.065,.083],[.08,.119],[.11,.092],
        [.145,.071],[.298,.063],[.32,.095],[.345,.075],[.635,.076],[.665,.095],[.694,.067],
        [.828,.064],[.88,.096],[.915,.122],[.939,.094],[.96,.126],[1,.126]],10,.49)
      for(const y of [.369,.901,1.705,2.285]){
        b.rod('copper',[x,y-.027,0],[x,y+.027,0],.107,10,.94)
        b.ring('brass',[x,y,0],.108,.108,.012,1,'y')
      }
      b.box('oak',[x,2.47,0],[.237,.182,.282],.022,.55)
      b.turn('brass',[x,2.584,0],[x,2.811,0],[[0,.076],[.21,.057],[.36,.024],[.63,.06],[.76,.058],[1,.012]],9,1.07)
    }
    b.box('oak',[0,2.564,0],[1.97,.131,.31],.017,.67)
    b.box('copper',[0,2.622,0],[2.054,.041,.371],.008,.84)
    // 两侧深色绒披与中间的钟形弧，背面保留素织里料。
    for(const k of sides){
      const z=k*.128
      for(let j=-1;j<=1;j++){
        const x=j*.491
        const edge=Array.from({length:13},(_,i)=>{
          const u=i/12
          return [x+.493*(u-.5),2.416-(j===0?.141:.101)*sin(PI*u)]
        })
        b.plate('port',[[x-.246,2.53],...edge,[x+.246,2.53]],z,.039,k>0?[1.38,1,1.08]:.75)
        b.tube('hem',edge.map(([a,y])=>[a,y+.016,z+k*.017]),.009,1.1,18)
        if(k>0){
          diamond(b,'hem',x,2.416,z+.026,.091,j===0?.142:.107,.022)
          b.pin(x,2.414,z+.044,.017,'port')
        }
      }
      for(const n of [-.741,-.246,.246,.741]){
        b.box('hide',[n,2.477,z+k*.023],[.044,.149,.037],.004)
        b.pin(n,2.507,z+k*.045,.016,'brass',k)
      }
      b.box('oak',[0,2.523,k*.163],[1.963,.046,.04],.006,.83)
    }
  }
  if(key==='A3'){
    const b=stock('铜滑杆')
    b.rod('copper',[-.91,rodY,0],[.91,rodY,0],.027,10,1.38)
    for(const s of sides)for(const [i,u] of holes.entries()){
      const ring=stock('吊环'+s+':'+i,{handler:'runner',s,u})
      ring.ring('brass',[0,0,0],.054,.055,.009,.98,'x',13)
      const p=fold(s,u,1,0)
      ring.rod('hem',[0,-.055,0],[0,p[1]-rodY,p[2]],.008,6)
      socket(ring,'carrier'+s+':'+i,[0,p[1]-rodY,p[2]],[0,-1,0],'axis')
    }
    socket(b,'rod',[-.801,rodY,0],[1,0,0],'axis')
  }
  if(key==='A4'){
    const b=stock('铜止圈与束带钩')
    for(const s of sides){
      b.rod('iron',[s*.655,rodY,0],[s*.711,rodY,0],.069,10)
      b.rod('brass',[s*.652,rodY,0],[s*.661,rodY,0],.074,10)
      b.tube('brass',[[s*.791,1.325,.056],[s*.72,1.30,.09],[s*.692,1.316,.114],[s*.697,1.34,.133]],.014,1,11)
      socket(b,'hook'+s,[s*.707,1.305,.132],[-s,0,0],'stop')
    }
    b.rod('iron',[-.025,rodY,0],[.025,rodY,0],.062,9)
    for(const s of sides)b.rod('brass',[s*.023,rodY,0],[s*.028,rodY,0],.067,9)
  }
  if(key==='B1')for(const s of sides){
    const b=stock('里外编绳把'+s,{...follow(s,.122,.473),through:true})
    for(const k of sides){
      const x=s*.017
      b.rod('hide',[0,0,0],[0,0,k*.109],.016,7)
      b.ring('twine',[x,-.079,k*.116],.038,.081,.012,1.23,'z',16)
      b.pin(0,0,k*.116,.025,'brass',k)
      b.ring('hem',[x,-.151,k*.116],.019,.021,.009,1.15,'y',10)
      b.turn('hem',[x,-.251,k*.116],[x,-.157,k*.116],[[0,.026],[.17,.025],[.65,.014],[.85,.021],[1,.013]],8,1.22)
      grip(b,'cord'+s+':'+k,x,-.157,k*.129,k)
    }
  }
  if(key==='B2'){
    for(const s of sides){
      const b=stock('中缝皮耳'+s,{...follow(s,.076,.292),through:true})
      for(const k of sides){
        b.rod('hide',[0,0,0],[0,0,k*.112],.013,7)
        diamond(b,'hide',0,0,k*.11,.061,.127,.022,.78)
        b.rod('copper',[0,0,k*.119],[0,0,k*.149],.012,7)
        b.pin(0,0,k*.149,.015,'copper',k)
        if(s<0){
          const arm=stock('翻扣'+k,{handler:'clasp',side:k},{parent:b.group})
          arm.rod('copper',[0,0,k*.106],[0,0,k*.141],.01,7)
          arm.box('brass',[0,-.041,k*.137],[.022,.085,.015],.004,1.06)
          arm.ring('brass',[0,-.104,k*.137],.024,.026,.008,1.07,'z',12)
          socket(arm,'fastener'+k,[0,-.104,k*.137],[1,0,0],'bolt')
        }else socket(b,'stud'+k,[0,0,k*.137],[-1,0,0],'bolt')
      }
    }
  }
  if(key==='B3')for(const s of sides){
    fabric(part,s,map,true)
    // 厚边皮扣缝在外侧，管带沿门柱垂落，不横跨净口。
    const b=stock('侧扣带'+s)
    const arm=stock('束腰皮带'+s,{handler:'belt',s})
    b.rod('copper',[s*.707,1.305,-.155],[s*.707,1.305,.155],.024,8)
    socket(b,'beltPin'+s,[s*.707,1.305,.155],[0,0,1],'axis')
    b.box('hide',[s*.755,1.305,0],[.119,.108,.094],.012)
    for(const k of sides){
      const x=s*.724,z=k*.132
      b.tube('hem',[[s*.79,1.164,k*.08],[x,1.066,z],[s*.71,.991,z],[s*.724,.944,z]],.014,.92,9)
      b.rod('copper',[x,.91,z],[x,.962,z],.028,7)
      b.turn('hem',[x,.73,z],[x,.916,z],[[0,.036],[.13,.033],[.7,.02],[.86,.024],[1,.019]],9,1.03)
      const Z=k*.149
      arm.box('hide',[0,.105,Z],[.092,.236,.034],.009,1.16)
      for(const e of sides)arm.box('hem',[e*.033,.104,k*.169],[.01,.224,.012],.003)
      arm.pin(0,0,k*.168,.029,'brass',k)
      diamond(arm,'brass',0,.182,k*.17,.077,.088,.021)
      arm.pin(0,.182,k*.182,.016,'port',k)
    }
  }
  if(key==='B4')for(const s of sides){
    const b=stock('半月垂饰'+s,{...follow(s,.118,.867),through:true},{layer:'marker'})
    for(const k of sides){
      b.rod('hem',[0,.012,0],[0,0,k*.11],.009,6)
      const arc=Array.from({length:11},(_,i)=>{
        const a=(i/10-.5)*PI
        return [s*(.056*cos(a)-.017),-.072+.068*sin(a),k*.114]
      })
      b.tube('brass',arc,.009,1.16,16)
      b.pin(0,0,k*.114,.021,'copper',k)
      diamond(b,'brass',-s*.017,-.147,k*.114,.032,.065,.015)
      socket(b,'halfMoon'+s+':'+k,[0,-.072,k*.114],[0,0,k],'marker')
    }
  }
}
