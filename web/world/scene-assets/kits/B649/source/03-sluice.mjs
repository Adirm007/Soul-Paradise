// DRS-03 · 双面绞盘式铁栅闸。升降只沿 Y，上槽穿过上下两道过梁。
// 两条悬索按卷筒收放，保留上方的独立行程，不折叠到普通房间的层高中。
import { sides, TAU } from './joinery.mjs'
import { move,spin,ports,socket,grip,bossBand,shield,diamond,rose } from './fittings.mjs'
import { motion } from './pose.mjs'

const {sin,cos,PI}=Math
const travel=2.291,lift=move([0,travel,0]),drum=4.84,radius=.147
const X=1.105,W=.245,Y=1.221
const iron=[.86,.98,1.08]
motion('reel',(o,d,t)=>{
  o.scale.y=1-t*travel/(drum-d.bottom)
  o.position.y=drum*(1-o.scale.y)
})
function cap(b,x,y,width,d,shade=1){
  b.box('stone',[x,y,0],[width,.133,d],.021,shade)
  b.box('stone',[x,y+.083,0],[width+.056,.06,d+.062],.01,shade*1.13)
  b.box('iron',[x,y-.083,0],[width-.031,.042,d-.026],.008,.72)
}
function arch(b,x,y,z,w,h,k){
  const a=[[x-w,y,z],[x-w*.97,y+h*.41,z],[x-w*.66,y+h*.73,z],[x,y+h,z],[x+w*.66,y+h*.73,z],[x+w*.97,y+h*.41,z],[x+w,y,z]]
  b.tube(k,a,.018,1.1,14,false,6)
}
export function sluice({stock,map},key){
  if(key==='A1'){
    const b=stock('九根八棱栅条',lift)
    // 上下横梁伸入侧槽。关位最低沿 0.029，开足最低沿 2.320。
    b.box('iron',[0,.133,0],[1.88,.208,.164],.018,.95)
    b.box('iron',[0,2.208,0],[1.88,.164,.142],.014,iron)
    for(const x of [-.886,.886])b.box('iron',[x,1.198,0],[.108,2.081,.122],.013,.77)
    for(let i=-4;i<=4;i++){
      const x=i*.184
      b.rod('iron',[x,.207,0],[x,2.153,0],i===0?.042:.034,8,i%2===0?1.28:.94)
      for(const h of [.263,2.1]){
        b.rod('iron',[x,h-.041,0],[x,h+.041,0],.051,8,.74)
        if(!map)b.rod('copper',[x,h-.017,0],[x,h+.017,0],.054,8,.89)
      }
    }
    for(const k of sides){
      b.box('iron',[0,1.066,k*.042],[1.743,.096,.052],.009,.76)
      for(let i=-4;i<=4;i++)b.pin(i*.184,1.066,k*.069,i%2?.016:.023,i%2?'steel':'brass',k,.94)
      for(const x of [-.552,-.184,.184,.552]){
        arch(b,x,1.438,k*.051,.167,.558,'iron')
        diamond(b,'steel',x,1.952,k*.051,.086,.166,.037,.71)
      }
    }
    for(const s of sides){
      const x=s*.548
      b.ring('iron',[x,2.308,0],.048,.066,.019,1,'z',14)
      socket(b,'liftEye'+s,[x,2.352,0],[0,1,0],'axis')
    }
  }
  if(key==='A2'){
    const b=stock('双层石门墩与剖开过梁')
    ports(b,.865,2.423,.345)
    for(const s of sides){
      const x=s*1.136
      // 石墩内侧让出闸条和铜导槽。墙体只落在槽后。
      for(let i=0;i<7;i++){
        b.box('stone',[s*1.197,.1725+i*.347,0],[.374,.342,.601],.022,[.67,.88,.69,1.02,.76,.71,.84][i])
        for(const k of sides){
          b.box('stone',[x,.1725+i*.347,k*.232],[.47,.338,.184],.018,[.83,.64,.89,.79,1.01,.78,.74][i])
        }
      }
      for(const k of sides){
        b.box('stone',[x,.121,k*.263],[.531,.242,.223],.019,.75)
        b.box('stone',[x,.26,k*.25],[.516,.073,.205],.012,1.13)
        b.box('iron',[x,2.295,k*.258],[.531,.078,.214],.01,.78)
        b.box('stone',[x,2.394,k*.247],[.542,.123,.218],.018,.97)
        // 二层用轻构架，保持可看穿的滑槽，两个高度一眼可分。
        b.box('iron',[s*1.034,3.556,k*.184],[.168,2.148,.143],.012,1.23)
        b.box('iron',[s*1.21,3.537,k*.183],[.085,2.147,.122],.009,.71)
        for(const v of [2.796,3.634,4.391]){
          b.box('iron',[s*1.101,v,k*.225],[.359,.097,.092],.009,.88)
          for(const u of [1.013,1.204])b.pin(s*u,v,k*.273,.02,'copper',k)
        }
        for(const j of [0,1])b.bar('steel',[s*1.054,2.884+j*.792,k*.206],[s*1.188,3.551+j*.792,k*.206],.052,.055,.006,.71)
      }
      cap(b,s*1.124,4.623,.361,.589,.84)
      b.box('iron',[s*1.124,4.801,0],[.246,.214,.491],.018,.69)
      b.box('stone',[s*1.124,4.959,0],[.318,.126,.542],.02,.81)
      b.box('copper',[s*1.124,4.887,0],[.299,.051,.511],.008,.86)
    }
    for(const k of sides){
      b.box('iron',[0,2.573,k*.251],[2.834,.287,.216],.021,.93)
      b.box('steel',[0,2.441,k*.268],[2.758,.036,.219],.006,.89)
      for(const x of [-1.21,-.783,-.546,.546,.783,1.21])b.pin(x,2.576,k*.362,.032,'steel',k,.87)
      b.box('iron',[0,4.568,k*.201],[2.361,.126,.131],.013,.86)
      b.box('copper',[0,4.611,k*.269],[2.397,.033,.038],.006,.91)
      shield(b,'steel',0,2.565,k*.369,.466,.407,.054,.79)
      // 不完整的铸圈。弧在一侧提早收头。
      const loop=Array.from({length:11},(_,i)=>{
        const a=(.085+i*.087)*TAU
        return [.133*cos(a),2.586+.133*sin(a),k*.403]
      })
      b.tube('copper',loop,.015,1.14,20)
      diamond(b,'brass',0,2.572,k*.404,.096,.17,.034)
    }
  }
  if(key==='A3'){
    const guides=stock('贯通纵槽')
    for(const s of sides){
      const x=s*.993
      guides.box('iron',[s*.978,2.305,0],[.053,4.61,.258],.007,.69)
      for(const k of sides)guides.box('steel',[s*.926,2.298,k*.111],[.156,4.596,.033],.006,.84)
      // 梁外各有两道铜衬，内侧间距 0.189 格。
      socket(guides,'rail'+s,[s*.895,0,0],[0,1,0],'axis')
      guides.rod('iron',[x,drum,-radius],[s*1.287,drum,-radius],.086,10)
    }
    const winch=stock('卷筒',spin('x',[0,drum,-radius],-travel/radius))
    winch.rod('iron',[-1.109,drum,-radius],[1.109,drum,-radius],.086,12,.96)
    for(const s of sides){
      const x=s*.548
      winch.rod('iron',[x-.174,drum,-radius],[x+.174,drum,-radius],.138,16,1.3)
      for(const k of sides){
        winch.rod('copper',[x+k*.132,drum,-radius],[x+k*.167,drum,-radius],.173,14)
        winch.rod('iron',[x+k*.072,drum,-radius],[x+k*.121,drum,-radius],.146,14,.63)
      }
      if(!map)for(let j=-2;j<=2;j++)winch.ring('twine',[x+j*.044,drum,-radius],.136,.136,.013,.76,'x')
    }
    winch.rod('iron',[-.121,drum,-radius],[.121,drum,-radius],.154,12,1.21)
    for(const s of sides)winch.rod('brass',[.056*s,drum,-radius],[.083*s,drum,-radius],.173,12)
    const ropes=stock('收索',{handler:'reel',bottom:2.352})
    for(const s of sides){
      const x=s*.548
      ropes.rod('twine',[x,2.352,0],[x,drum,0],.021,7,.78)
      socket(ropes,'rope'+s,[x,2.352,0],[0,-1,0],'axis')
    }
    socket(winch,'drum',[0,drum,-radius],[1,0,0],'axis')
  }
  if(key==='A4'){
    const b=stock('上下闸靴')
    for(const s of sides){
      b.box('iron',[s*.908,.0145,0],[.116,.029,.193],.004,.82)
      b.box('copper',[s*.908,4.622,0],[.123,.082,.201],.01,.71)
      b.box('iron',[s*.902,4.705,0],[.158,.104,.242],.014,.79)
      socket(b,'low'+s,[s*.906,.029,0],[0,1,0],'stop')
      socket(b,'high'+s,[s*.906,4.581,0],[0,-1,0],'stop')
    }
  }
  if(key==='B1'){
    const base=stock('双侧轮座')
    for(const k of sides){
      base.rod('iron',[X,Y,k*.31],[X,Y,k*.373],.205,12,.68)
      base.rod('copper',[X,Y,k*.355],[X,Y,k*.386],.137,12,.96)
      base.rod('steel',[X,Y,k*.371],[X,Y,k*.45],.046,9)
      const b=stock('绞盘'+k,spin('z',[X,Y,0],TAU))
      const z=k*.456
      b.ring('copper',[X,Y,z],W,W,.028,1.13,'z',28)
      b.rod('iron',[X,Y,k*.412],[X,Y,k*.501],.075,12,1.13)
      b.pin(X,Y,k*.501,.048,'brass',k)
      for(let j=0;j<6;j++){
        const a=j*PI/3+.18,x=X+W*cos(a),y=Y+W*sin(a)
        b.rod('steel',[X,Y,z],[x,y,z],.022,7,.82)
        b.pin(x,y,z+k*.023,.026,'brass',k)
        if(j===0){
          b.turn('oak',[x,y,k*.476],[x,y,k*.643],[[0,.028],[.19,.026],[.71,.032],[.93,.029],[1,.024]],9,1.41)
          b.pin(x,y,k*.649,.031,'brass',k)
          grip(b,'crank'+k,x,y,k*.645,k)
        }
      }
    }
  }
  if(key==='B2'){
    const fixed=stock('轮缘锁架')
    const dog=stock('止转闩',move([0,-.114,0],'bolt'))
    for(const k of sides){
      shield(fixed,'iron',X,1.688,k*.342,.267,.326,.065)
      for(const dx of [-.067,.067]){
        fixed.box('copper',[X+dx,1.672,k*.41],[.054,.127,.152],.009,.86)
        fixed.pin(X+dx,1.672,k*.489,.018,'steel',k)
      }
      // 插入手轮上部的两辐之间，锁住闭位。闩脚跨过轮圈前后。
      for(const q of [-.046,.046])dog.box('steel',[X,1.608,k*(.456+q)],[.065,.182,.023],.005,.86)
      dog.box('brass',[X,1.687,k*.456],[.069,.067,.135],.009,.9)
      dog.rod('copper',[X,1.684,k*.506],[X,1.684,k*.559],.026,8)
      dog.pin(X,1.684,k*.559,.034,'brass',k)
      socket(dog,'dog'+k,[X,1.517,k*.502],[0,-1,0],'bolt')
    }
  }
  if(key==='B3'){
    const b=stock('闸梁护缘',lift)
    for(const k of sides){
      b.box('steel',[0,.075,k*.083],[1.642,.048,.025],.005,.76)
      socket(b,'sillTrim'+k,[0,.075,k*.0955],[0,0,k])
      b.box('copper',[0,.202,k*.083],[1.638,.039,.025],.006,.93)
      for(const x of [-.775,-.511,-.25,0,.25,.511,.775]){
        b.pin(x,.142,k*.082,.029,'steel',k,.89)
      }
      for(const s of sides){
        b.box('steel',[s*.847,1.178,k*.062],[.036,1.984,.031],.005,.78)
        b.box('copper',[s*.804,2.222,k*.074],[.117,.124,.026],.007)
      }
    }
  }
  if(key==='B4'){
    const staff=stock('铜尺',null,{layer:'marker'})
    const needle=stock('行程浮标',move([0,1.796,0]),{layer:'marker'})
    for(const k of sides){
      staff.box('iron',[-1.108,1.337,k*.341],[.137,1.925,.048],.011,.62)
      staff.box('copper',[-1.108,1.337,k*.369],[.023,1.872,.018],.003,.92)
      for(let j=0;j<9;j++){
        const y=.439+j*1.796/8
        staff.box('brass',[-1.108,y,k*.369],[j%2?.076:.131,.011,.017],.002)
      }
      diamond(needle,'brass',-1.108,.439,k*.41,.216,.177,.059,1.15)
      needle.box('iron',[-1.108,.439,k*.383],[.021,.052,.01],.003,.69)
      diamond(needle,'iron',-1.108,.439,k*.436,.086,.089,.026)
      needle.pin(-1.108,.439,k*.448,.018,'steel',k)
      socket(needle,'level'+k,[-1.108,.439,k*.456],[0,0,k],'marker')
    }
  }
}
