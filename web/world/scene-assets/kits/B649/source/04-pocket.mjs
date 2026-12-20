// DRS-04 · 水边作坊的移门。轮轴及叉架拉着板门向右滑入墙内。
// 轨道在 y=2.399，两个导块均在 x=0.67 以外，护板可单独撤下检视。
import { sides } from './joinery.mjs'
import { move,spin,socket,ports,grip,latch,skin,diamond,keeper,rose,timberSlats } from './fittings.mjs'
const travel=1.165,slide=move([travel,0,0]),height=2.509,R=.11
const wheels=[-.456,.505]
export function pocket({stock,map},key){
  if(key==='A1'){
    const b=stock('海蓝板门',slide)
    timberSlats(b,{l:-.688,r:.742,lo:.047,hi:2.289,n:7,t:.106,key:'blue',gap:.006})
    for(const k of sides){
      for(const x of [-.625,.675]){
        b.box('blue',[x,1.176,k*.067],[.126,2.2,.037],.007,x<0?1.18:.71)
        for(const y of [.207,2.081])b.pin(x,y,k*.087,.02,'copper',k)
      }
      for(const y of [.224,1.709,2.077]){
        b.box('blue',[.021,y,k*.071],[1.186,.115,.044],.008,y===1.709?.76:1.31)
        for(let i=0;i<5;i++)b.pin(-.479+i*.251,y,k*.093,.014,'steel',k,.89)
      }
      b.box('oak',[.023,.947,k*.059],[.05,1.328,.022],.005,.43)
      for(const t of sides){
        const x=t*.28+.02
        b.box('blue',[x,.947,k*.059],[.45,1.223,.022],.007,.75)
        b.box('blue',[x,.947,k*.075],[.397,1.166,.019],.006,t<0?1.15:.92)
        if(!map)b.box('blue',[x,.947,k*.086],[.312,1.068,.013],.006,t<0?1.28:1.02)
      }
    }
    for(const [i,x] of wheels.entries())socket(b,'hanger'+i,[x,2.165,0],[0,1,0],'axis')
    socket(b,'leading',[-.688,1.038,0],[-1,0,0])
    socket(b,'trailing',[.742,1.038,0],[1,0,0])
  }
  if(key==='A2'){
    const b=stock('木轨与端柱')
    ports(b,.67,2.301,.234)
    for(const x of [-.817,2.04]){
      b.box('oak',[x,1.249,0],[.239,2.415,.318],.019,.57,{seed:x>0?7:23})
      b.box('stone',[x,.113,0],[.238,.226,.424],.015,.86)
      b.box('iron',[x,.213,0],[.247,.071,.371],.008,.74)
      b.box('oak',[x,2.399,0],[.254,.236,.43],.015,.83)
      for(const s of sides){
        for(const v of [.33,2.12])diamond(b,'iron',x,v,s*.161,.123,.16,.017)
        b.pin(x,2.396,s*.218,.031,'steel',s)
      }
    }
    for(const [x,w] of [[-.074,1.949],[1.592,1.383]]){
      b.box('oak',[x,2.35,0],[w,.098,.153],.008,1.05)
      b.box('oak',[x,2.315,0],[w,.028,.166],.004,.48)
    }
    // 只有这两面墙裙随 pocket 层隐藏，轨道、端柱、导块保持独立。
    const wall=stock('侧藏墙裙',null,{layer:'pocket'})
    for(const k of sides){
      const z=.209*k
      for(const x of [.752,2.011]){
        wall.box('oak',[x,1.143,z],[.164,2.286,.104],.012,.58)
        for(const y of [.125,2.152])wall.box('iron',[x,y,z+k*.006],[.165,.091,.122],.008)
      }
      for(let j=0;j<12;j++){
        const y=.107+j*.186
        wall.box('oak',[1.381,y,.199*k],[1.11,.185,.058],.007,[.57,.71,.5,.62][j%4],{seed:9+11*j})
      }
      for(const y of [.234,2.079])wall.box('oak',[1.38,y,.25*k],[1.126,.123,.058],.009,.93)
      // 背面单斜撑，正面嵌一片从旧桶沿弯出的铁圈。
      if(k<0){
        wall.bar('oak',[.895,.297,-.249],[1.861,2.012,-.249],.114,.06,.01,.86)
      }else{
        wall.plate('blue',[[.905,.485],[1.372,.346],[1.848,.485],[1.848,1.694],[1.372,1.951],[.905,1.694]],
          .238,.047,.63,.061)
        wall.plate('blue',[[.959,.526],[1.372,.409],[1.793,.526],[1.793,1.649],[1.372,1.871],[.959,1.649]],
          .266,.022,1.02,.056)
        wall.ring('iron',[1.372,1.171,.286],.322,.41,.021,.84,'z',24)
        for(const s of sides){
          wall.bar('iron',[1.372,1.171+s*.676,.283],[1.372,1.171+s*.423,.283],.055,.031,.007)
          wall.pin(1.372,1.171+s*.553,.303,.023,'copper')
        }
        if(!map){
          const ripples=[[1.083,1.031],[1.249,1.084],[1.483,1.045],[1.675,1.102]]
          for(const y of [0,.059])wall.tube('copper',ripples.map(p=>[p[0],p[1]+y,.29]),.008,1.18,12)
          wall.tube('copper',[[1.169,1.404,.288],[1.252,1.306,.288],[1.358,1.3,.288],[1.451,1.372,.288],[1.474,1.47,.288]],.011,1.31,14)
        }
      }
      for(const x of [.763,2.012])for(const y of [.125,2.152])wall.pin(x,y,k*.276,.023,'copper',k)
    }
    socket(wall,'pocketEnd',[1.92,0,0],[-1,0,0],'stop')
    socket(b,'railStart',[-.817,2.399,0],[1,0,0],'axis')
    socket(b,'railEnd',[2.04,2.399,0],[-1,0,0],'axis')
  }
  if(key==='A3'){
    const fork=stock('悬轮叉架',slide)
    for(const [i,x] of wheels.entries()){
      const wheel=stock('转轮'+i,spin('z',[x,height,0],-travel/R),{parent:fork.group})
      wheel.rod('oak',[x,height,-.065],[x,height,.065],R,18,.66)
      for(const s of sides){
        wheel.rod('iron',[x,height,s*.063],[x,height,s*.076],R*.95,16,.78)
        wheel.rod('copper',[x,height,s*.076],[x,height,s*.086],R*.74,14,.93)
        if(!map)for(let n=0;n<4;n++){
          const a=n*Math.PI/2
          wheel.pin(x+Math.cos(a)*.06,height+Math.sin(a)*.06,s*.087,.011,'iron',s)
        }
        fork.plate('iron',[[x-.056,2.119],[x+.056,2.119],[x+.038,2.399],[x+.066,2.513],
          [x,2.592],[x-.066,2.513],[x-.038,2.399]],s*.117,.035,1,.082)
        fork.box('iron',[x,2.184,s*.079],[.093,.107,.071],.009)
        fork.pin(x,2.173,s*.131,.025,'copper',s)
        fork.pin(x,height,s*.14,.034,'brass',s)
      }
      // 轴销为该组件的压配处，轮面与叉架内侧有 0.0135 格余量。
      fork.rod('steel',[x,height,-.146],[x,height,.146],.021,8)
      socket(fork,'clevis'+i,[x,2.165,0],[0,-1,0],'axis')
      socket(wheel,'axle'+i,[x,height,0],[0,0,1],'axis')
    }
    const b=stock('底导块')
    for(const k of sides){
      b.box('iron',[.741,.052,k*.158],[.133,.104,.081],.012,.84)
      b.box('oak',[.741,.064,k*.111],[.124,.063,.014],.004,1.49)
      socket(b,'guide'+k,[.741,.064,k*.104],[0,0,-k],'guide')
    }
  }
  if(key==='A4'){
    const b=stock('轨端双限位')
    for(const s of sides){
      const x=s<0?wheels[0]-R:wheels[1]+travel+R
      b.box('iron',[x+s*.067,2.495,0],[.097,.215,.169],.012,.91)
      b.box('hide',[x+s*.01,2.504,0],[.02,.126,.145],.004,.77)
      b.box('iron',[x+s*.067,2.382,0],[.114,.101,.178],.01)
      for(const k of sides)b.pin(x+s*.067,2.508,k*.085,.023,'brass',k)
      socket(b,'limit'+s,[x,height,0],[-s,0,0],'stop')
    }
  }
  if(key==='B1'){
    const b=stock('双面窄提耳',slide)
    for(const s of sides){
      const x=-.607
      skin(b,x,1.033,s*.089,.126,.352,.021,'lead',s)
      for(const v of [.908,1.158]){
        b.rod('brass',[x,v,s*.091],[x,v,s*.152],.022,7)
        b.pin(x,v,s*.151,.03,'brass',s)
      }
      b.rod('brass',[x,.899,s*.152],[x,1.167,s*.152],.022,9)
      b.rod('hide',[x,.953,s*.152],[x,1.113,s*.152],.023,9,1.42)
      grip(b,'pull'+s,x,1.033,s*.175,s)
    }
  }
  if(key==='B2'){
    const keep=stock('端柱承口'),base=stock('前沿锁孔',slide)
    const bolt=stock('短钩',latch(-.073),{parent:base.group})
    for(const k of sides){
      const y=1.363,z=k*.201
      // 锁孔位于端柱包边的外表，短钩的尾部在整段行程内避开墙裙。
      keeper(keep,-.725,y,z,.042,.028,k*.157,'iron')
      keeper(base,-.639,y,z,.037,.028,k*.085,'copper')
      bolt.box('steel',[-.598,y,z],[.15,.045,.039],.005,.97)
      bolt.pin(-.528,y,k*.221,.018,'brass',k)
      socket(bolt,'hook'+k,[-.673,y,z],[-1,0,0],'bolt')
    }
  }
  if(key==='B3'){
    const b=stock('头尾折边',slide)
    for(const x of [-.684,.74]){
      b.box('copper',[x,1.167,0],[.019,2.226,.127],.004,.84)
      const sign=Math.sign(x)
      socket(b,sign<0?'leadingCap':'rearCap',[x+sign*.0095,1.167,0],[sign,0,0])
      for(const y of [.314,1.557,1.947])for(const k of sides){
        b.box('copper',[x+(x<0?.047:-.047),y,k*.09],[.104,.055,.017],.004,.88)
        b.pin(x+(x<0?.064:-.064),y,k*.095,.013,'brass',k)
      }
    }
    for(const k of sides){
      b.box('iron',[.024,.103,k*.067],[1.31,.088,.034],.006,.82)
      for(const x of [-.483,-.153,.183,.511])b.pin(x,.103,k*.085,.017,'steel',k)
    }
  }
  if(key==='B4'){
    const b=stock('随扇铜游标',slide,{layer:'marker'})
    // 贴着头板上沿，向藏门一侧偏出的长角指示运动方向。
    for(const k of sides){
      b.box('iron',[.028,1.89,k*.068],[.545,.106,.036],.009,.87)
      b.plate('brass',[[-.173,1.843],[-.112,1.89],[-.173,1.937],[.068,1.937],[.068,2.001],
        [.241,1.89],[.068,1.779],[.068,1.843]],k*.096,.026,1,.17)
      diamond(b,'blue',-.013,1.89,k*.113,.058,.058,.018)
      b.pin(-.218,1.89,k*.087,.021,'copper',k)
      // 入袋后大游标收进墙裙，提耳上方的小箭头仍可见。
      b.plate('brass',[[-.65,1.837],[-.587,1.89],[-.65,1.943],[-.612,1.943],[-.55,1.89],[-.612,1.837]],k*.094,.019,1.11)
      socket(b,'tip'+k,[-.55,1.89,k*.104],[0,0,k],'marker')
      socket(b,'arrow'+k,[.238,1.89,k*.112],[0,0,k],'marker')
    }
  }
}
