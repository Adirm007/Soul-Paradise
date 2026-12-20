// 两件现场设备共用十二棱基脚。支座、锚栓和操作件限在半格半径内。
import {PI,TAU,seq,axes,signs,orient,polar,group,place,noise,circle,plus} from './form.mjs'
import {part,setState} from './kit.mjs'
const fe='iron',cu='copper',r='rock',frost='ice'
const rim=[1.67,1.8,1.45],russet=[1.17,.43,.45],pale=[1.51,1.36,1.22]
function bed(s){
  s.turn(r,[0,0,0],[[0,0,.43],[.445,0,.46],[.478,.019,.77],[.478,.075,.86],
    [.462,.094,1.34],[.437,.094,.88,fe],[.437,.113,1.25],[.423,.118,1.4,r],[0,.118,1.11]],12)
  s.turn(fe,[0,0,0],[[0,.114],[.326,.114,.76],[.338,.136,1.12],[.338,.157,1.21,cu],
    [.331,.17,1.27],[.309,.17,1.4,fe],[0,.17,1.03]],12)
  for(let i=0;i<12;i++)s.pin(i%3===1?cu:fe,polar(i*TAU/12,.383,.118),.022,1.37,'y')
  s.anchor('front',0,0,1,[0,0,1])
}
function spool(s,[x,y,z],d=.115){
  s.turn(fe,[x,y,z],[[d*.69,-.054,.72],[d,-.047,1.32],[d,-.027,1.55,cu],
    [d*.96,-.026,1.45],[d*.96,.022,1.06,fe],[d,.023,1.26],[d,.043,1.48],
    [d*.7,.055,.61],[d*.69,-.054,.6]],10)
  for(const e of signs)s.pin(cu,[x,y,z+d*e*.93],d*.15,1.44,'z',e)
}
function valve(s,live){
  const z=live?.387:.355,y=.678,a0=live?PI*.68:.13
  s.disc(fe,[0,y,(z+.144)/2],.049,z-.116,1.43,10,'z')
  s.ring(cu,[0,y,z],.207,.026,russet,'z',20,7)
  s.ring(cu,[0,y,z+.018],.217,.008,[1.47,.65,.46],'z',20,4)
  for(let j=0;j<5;j++){
    const a=a0+TAU*j/5
    const pt=(b,l,h=0)=>[Math.cos(b)*l,y+Math.sin(b)*l,z+h]
    s.tube(cu,[pt(a-.15,.037),pt(a,.115,-.009),pt(a+.21,.205)],[.026,.019,.023],russet,6,false,axes[2])
    s.disc(cu,pt(a+.21,.205,.004),.03,.056,j===1?rim:russet,8,'z')
    if(j===1){
      s.disc(fe,pt(a+.21,.205,.039),.021,.032,1.31,7,'z')
      s.disc(cu,pt(a+.21,.205,.057),.019,.009,1.58,7,'z')
    }
  }
  s.disc(fe,[0,y,z+.008],.068,.064,1.36,10,'z')
  s.disc(cu,[0,y,z+.046],.052,.024,rim,6,'z')
  s.pin(fe,[0,y,z+.057],.028,.97)
}
export function LIT_02_1(k,o={}){
  return part(k,'LIT_02_1',0,s=>{
    bed(s)
    // 后部六根回流管各自折回，端口有活接螺母和压圈。
    for(let j=-1;j<=1;j++){
      const x=j*.228,h=1.016-(j+1)*.081
      const path=[[x,.142,-.178],[x,h-.118,-.178],[x,h-.042,-.144],
        [x,h,-.086],[x,h,-.032],[x,h-.044,.036],[x,h-.122,.064],[x,.158,.064]]
      s.tube(cu,path,.079,j===0?1.15:.9,12,false,axes[0])
      for(const z of [-.178,.064]){
        spool(s,[x,.233,z],.101)
        spool(s,[x,h-.159,z],.096)
        for(const y of [.367,.429,.491,.553,.615]){
          if(y>h-.232)break
          s.disc(fe,[x,y,z],.092,.024,1.48,10)
          s.disc(cu,[x,y+.014,z],.088,.009,1.41,10)
        }
      }
    }
    for(const e of signs){
      s.block(fe,[e*.279,.282,-.058],[.099,.286,.352],1.2,.013,.032)
      s.block(cu,[e*.281,.285,-.058],[.102,.057,.36],1.03,.007,.032)
      s.pin(fe,[e*.332,.282,-.06],.032,1.5,'x',e)
    }
    s.disc(fe,[0,.678,.122],.121,.19,1.27,12,'z')
    s.disc(cu,[0,.678,.224],.133,.031,1.2,12,'z')
    s.disc(fe,[0,.678,.25],.074,.046,1.21,8,'z')
    for(let i=0;i<6;i++){
      const a=i*TAU/6
      s.pin(fe,[.099*Math.cos(a),.678+.099*Math.sin(a),.238],.019,1.35)
    }
    s.layer('shut',{active:false},u=>valve(u,false))
    s.layer('open',{active:true},u=>valve(u,true))
    s.anchor('valve',0,.678,.355,[0,0,1])
    s.anchor('apron',0,.118,.39)
  },o)
}
export function LIT_02_2(k,o={}){
  return part(k,'LIT_02_2',0,s=>{
    s.layer('rime',{active:false},u=>{
      const pt=(a,r,z)=>[Math.cos(a)*r,.678+Math.sin(a)*r,z]
      for(const [a,b,z] of [[.03,1.54,.358],[2.38,4.82,.363],[5.19,5.69,.357]]){
        const path=seq(9,j=>pt(a+(b-a)*j/8,.205+noise(j)*.008,z))
        u.tube(frost,path,seq(9,j=>j===0||j===8?.025:.038+noise(j,86)*.018),1.25,7,false,axes[2])
      }
      for(const [i,a] of [3.36,3.77,4.05,4.47,4.72,5.42,2.8,.18].entries()){
        const p=pt(a,.213,.374),h=.067+.104*noise(i,47)
        u.turn(frost,p,[[.001,-h,1.67],[.017,-h*.42,1.42],[.026,-.026,.92],
          [.032,.005,1.36],[0,.022,1.6]],5)
      }
      for(const e of signs){
        u.turn(frost,[e*.222,.25,.082],[[.084,0,1.1],[.11,.009,1.4],[.102,.052,1.12],
          [.088,.09,1.04],[.079,.134,1.48],[.072,.002,1.12]],9)
      }
    })
    s.anchor('freeze',0,.678,.355,[0,0,1])
  },o)
}
export function LIT_02_3(k,o={}){
  return part(k,'LIT_02_3',0,s=>{
    for(const active of [false,true]){
      s.layer(active?'thaw':'drips',{active},u=>{
        const outline=seq(22,i=>{
          const a=i*TAU/22,R=.82+.18*noise(i,18)
          const theta=(active?.57:.431)*R*Math.sin(a)
          const radius=.375+R*Math.cos(a)*(active?.046:.034)
          return [Math.sin(theta)*radius,Math.cos(theta)*radius]
        })
        u.panel('water','y',outline,.118,.132,1.56,.0032)
        u.ring('water',[.019,.133,.378],.023,.003,2.27,'y',10,4,.71)
        if(active)for(const e of signs)u.disc('water',[e*.215,.123,.312],.016,.01,1.67,9)
      })
    }
    s.anchor('bed',0,.118,.386)
  },o)
}
export function tubing(k,o={}){
  const root=group(k.T,'tubing');root.userData.art='shelter'
  for(const make of [LIT_02_1,LIT_02_2,LIT_02_3])place(root,make(k))
  return setState(root,o)
}

// 口沿以下仍然有完整内壁和吸音暗底。两根小管朝后斜排，避开前方膜环。
const pipes=[[-.302,.003,.962,.091],[-.174,-.206,1.288,.089],[0,-.062,1.618,.133],
  [.177,-.201,1.454,.093],[.297,.004,1.119,.108]]
export function LIT_03_1(k,o={}){
  return part(k,'LIT_03_1',0,s=>{
    bed(s)
    for(const [j,[x,z,h,d]] of pipes.entries()){
      const R=d*.68
      s.turn(fe,[x,0,z],[[0,.128,.47],[R,.128,.84],[R,.324,1.02,cu],
        [R*.97,.344,.95],[R*.97,h-.198,1.17,fe],[R*1.05,h-.157,1.4],
        [R*1.15,h-.095,1.12,cu],[d,h-.022,1.32],[d,h,1.6],[d*.82,h,rim],
        [d*.82,h-.02,.66],[R*.82,h-.098,.51,fe],[R*.66,h-.179,.59],
        [R*.61,h-.315,.28],[0,h-.315,.16]],12)
      spool(s,[x,.289,z],R*1.38)
      // 管箍只包外壁。保留开口到暗底完整的 0.315 格内腔。
      const band=(m,y,radius,height,t)=>{
        const base=R*.91
        s.turn(m,[x,y,z],[[base,-height/2,.73],[radius,-height/2,t],
          [radius,height/2,t],[base,height/2,t],[base,-height/2,.57]],12)
      }
      for(const y of [.427,h-.223]){
        band(fe,y,R*1.16,.061,1.32)
        band(cu,y+.019,R*1.205,.015,1.56)
      }
      for(let i=0;i<j%3+1;i++)band(fe,h-.315-i*.042,R*1.1,.022,1.5)
      band(fe,h-.137,R*1.22,.027,1.43)
      s.anchor('mouth-'+j,x,h,z)
    }
    // 背部支带、落脚叉和环托分处三个深度。
    for(const y of [.365,.756]){
      const curve=[[-.3,y,-.066],[-.224,y,-.243],[0,y,-.279],[.224,y,-.243],[.301,y,-.066]]
      s.tube(fe,curve,.03,1.22,6,false,axes[1])
      for(const e of signs)s.pin(cu,[e*.17,y,-.285],.026,1.4,'z',-1)
    }
    for(const e of signs){
      s.tube(fe,[[e*.183,.16,.168],[e*.181,.318,.206],[e*.205,.52,.212],[e*.235,.735,.104],
        [e*.283,.744,.074]],[.044,.033,.026,.028,.018],1.43,7,false,axes[0])
      s.disc(cu,[e*.18,.273,.204],.044,.051,1.39,8)
      s.pin(cu,[e*.226,.605,.192],.031,rim)
    }
    s.disc(fe,[0,.636,.142],.142,.271,1.16,12,'z')
    s.anchor('hoop',0,.636,.277,[0,0,1])
  },o)
}
function skin(s,taut){
  const n=28,R=.198
  const point=(i,t)=>{
    const a=i*TAU/n
    const y=.636+Math.sin(a)*R*t
    const d=taut?.038*(1-t*t):(-.034+.027*Math.cos(7*a)*t+.013*Math.sin(4*a)*t)*(1-t*t)
    return [R*t*Math.cos(a),y+(taut?0:-.057*(1-t*t)),.317+d]
  }
  const colors=(i,t)=>taut?[1.38,1.53,1.69]:[.87,.86,.99].map(x=>x*(.94+Math.cos(i*TAU*7/n)*t*.28))
  for(let i=0;i<n;i++){
    for(let j=4;j>0;j--){
      const t=j/4,u=(j-1)/4
      const pts=[point(i,t),point(i+1,t),point(i+1,u),point(i,u)]
      if(!u)pts.pop()
      s.face('skin',pts,1,{colors:[colors(i,t),colors(i+1,t),colors(i+1,u),colors(i,u)],out:axes[2],
        uv:pts.map(([x,y])=>[x+.5,y])})
      s.face('skin',pts,.49,{out:[0,0,-1],uv:pts.map(([x,y])=>[x+.5,y])})
    }
  }
  const center=point(0,0)
  s.disc(fe,center,.033,.019,1.22,10,'z')
  s.pin(cu,plus(center,axes[2],.009),.021,1.58)
}
export function LIT_03_2(k,o={}){
  return part(k,'LIT_03_2',0,s=>{
    s.layer('slack',{active:false},u=>skin(u,false))
    s.layer('taut',{active:true},u=>skin(u,true))
    s.anchor('rim',0,.636,.317,[0,0,1])
  },o)
}
export function LIT_03_3(k){
  return part(k,'LIT_03_3',0,s=>{
    const p=[0,.636,.294]
    s.turn(fe,p,[[.169,-.02,.62],[.22,-.02,1.2],[.242,-.011,1.43],[.249,.022,1.29,cu],
      [.238,.054,1.54],[.21,.057,rim],[.194,.043,1.17,fe],[.188,.023,.84],
      [.189,-.008,.81],[.169,-.02,.56]],24,'z')
    for(let i=0;i<12;i++){
      const a=i*TAU/12
      const xy=(a,d,h)=>plus(p,circle('z',a,d,h))
      s.pin(fe,xy(a,.223,.056),.014,1.07)
      s.tube(cu,[xy(a-.102,.246,.001),xy(a,.246,.045),xy(a+.102,.246,.001)],.008,1.48,4)
    }
    for(const e of signs)s.disc(cu,[e*.226,.635,.229],.037,.115,1.21,10,'z')
    s.anchor('back',0,.636,.274,[0,0,-1])
  })
}
export function chimes(k,o={}){
  const root=group(k.T,'chimes');root.userData.art='signal'
  for(const make of [LIT_03_1,LIT_03_2,LIT_03_3])place(root,make(k))
  return setState(root,o)
}
