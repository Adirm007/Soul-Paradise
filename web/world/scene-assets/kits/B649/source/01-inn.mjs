// DRS-01 · 旅店里门。下榫落在石窝内，背横带留出木轴的旋转半径。
import { sides } from './joinery.mjs'
import { hinge,latch,ports,socket,grip,plinth,knocker,skin,shield,diamond,keeper,
  indexDisc,shell,ironTail,bossBand,timberSlats } from './fittings.mjs'

const pivot=-.568
const swing=hinge(pivot,0,90)
export function inn({stock,map},key){
  if(key==='A1'){
    const b=stock('六板与背横带',swing)
    timberSlats(b,{l:-.639,r:.639,lo:.059,hi:2.304,n:6,t:.102,gap:.006,hand:6,tone:.86})
    // 榫销头在外，横带在内。护板下缘的修补木键是一块独立的燕尾形。
    for(const y of [.391,1.824]){
      b.box('oak',[.038,y,-.078],[1.108,.137,.064],.013,.72)
      for(const x of [-.434,-.314,-.106,.101,.319,.537]){
        b.pin(x,y,.05,.018,'oak',1,.6)
        b.pin(x===-.434?-.362:x,y,-.11,.022,'oak',-1,1.34)
      }
      if(!map)for(const x of [-.277,.47]){
        b.box('oak',[x,y,-.115],[.065,.084,.03],.006,.81)
      }
    }
    const pin=stock('木榫轴',swing)
    for(const s of sides){
      pin.rod('oak',[pivot,s>0?2.282:.06,0],[pivot,s>0?2.36:.002,0],.041,10,.73)
    }
    if(!map){
      b.plate('oak',[[-.303,.651],[-.222,.677],[-.117,.656],[-.114,.739],[-.22,.718],[-.305,.741]],.055,.013,1.38)
      b.pin(-.268,.697,.061,.012,'oak',1,.51)
      b.pin(-.149,.697,.061,.012,'oak',1,.51)
    }
    socket(b,'tenonFoot',[pivot,.004,0],[0,-1,0],'axis')
    socket(b,'tenonHead',[pivot,2.36,0],[0,1,0],'axis')
    socket(b,'freeEdge',[.638,1.057,0],[1,0,0])
  }
  if(key==='A2'){
    const b=stock('尖顶门楣与石脚')
    ports(b,.67,2.322,.19)
    for(const s of sides){
      const x=s*.79
      b.box(s<0?'oak':'salt',[x,1.318,0],[.224,2.216,.306],.022,s<0?.44:.61,{seed:s<0?99:43})
      plinth(b,s*.801,.254,.397,.348)
      b.box('oak',[x,2.254,0],[.258,.156,.339],.016,.55)
      bossBand(b,x,2.179,0,.236,.066,.337,'iron')
      // 迎面窄棱和相反面的斜削可区分里外。
      if(!map){
        b.box('oak',[x+s*.06,1.27,.164],[.036,1.805,.038],.007,1.08)
        b.box('oak',[x,1.26,-.159],[.069,1.76,.027],.006,.49)
      }
    }
    const peak=[[-.955,2.333],[-.955,2.441],[-.764,2.466],[-.514,2.491],[-.249,2.559],[0,2.688],
      [.249,2.559],[.514,2.491],[.764,2.466],[.955,2.441],[.955,2.333]]
    b.plate('oak',peak,0,.359,.64)
    for(const s of sides){
      const arch=[[.978,2.452],[.65,2.498],[.31,2.582],[.13,2.652],[0,2.72]]
      for(let i=1;i<arch.length;i++){
        const a=arch[i-1],c=arch[i]
        b.bar('oak',[s*a[0],a[1],0],[s*c[0],c[1],0],.075,.433,.008,.93)
      }
      b.pin(s*.792,2.398,.179,.038,'oak',1,1.18)
      b.pin(s*.792,2.398,-.18,.038,'oak',-1,.91)
      b.plate('oak',[[s*.864,2.345],[s*.541,2.345],[s*.638,2.27],[s*.706,2.16],[s*.864,2.16]],.187,.059,.67)
      b.pin(s*.781,2.26,.22,.025,'copper')
    }
    b.box('oak',[0,2.341,0],[1.924,.038,.404],.008,.89)
    b.box('iron',[0,2.684,0],[.089,.09,.455],.014,.76)
  }
  if(key==='A3'){
    const b=stock('上下榫窝')
    b.box('stone',[-.627,.019,0],[.224,.038,.21],.008,.83)
    b.rod('oak',[pivot,.034,0],[pivot,.055,0],.071,12,.42)
    b.rod('oak',[pivot,2.308,0],[pivot,2.331,0],.084,12,.54)
    b.ring('copper',[pivot,.047,0],.063,.063,.007,1,'y')
    b.ring('copper',[pivot,2.318,0],.077,.077,.008,1,'y')
    socket(b,'socketLow',[pivot,.004,0],[0,1,0],'axis')
    socket(b,'socketHigh',[pivot,2.36,0],[0,-1,0],'axis')
  }
  if(key==='A4'){
    const b=stock('闭位挡肩与皮垫')
    for(const y of [.6,1.58]){
      b.box('oak',[.661,y,.099],[.109,.242,.076],.01,.55)
      b.box('hide',[.633,y,.0575],[.063,.165,.013],.004,.57)
      b.pin(.649,y,.137,.019,'copper')
    }
    // 第三处挡块在背面横带开足时相抵。
    b.box('oak',[-.762,.391,-.269],[.095,.117,.268],.012,.5)
    b.box('hide',[-.697,.391,-.367],[.038,.088,.068],.004,.72)
    socket(b,'closedStop',[.626,.6,.051],[0,0,-1],'stop')
    socket(b,'openStop',[-.678,.391,-.367],[1,0,0],'stop')
  }
  if(key==='B1'){
    const b=stock('外铜环与里木把',swing)
    knocker(b,.465,1.052,.051,1,.088,'brass','outerGrip')
    for(const k of sides){
      const y=1.025+k*.114
      b.box('oak',[.459,y,-.093],[.085,.079,.09],.009,.76)
      b.pin(.459,y,-.159,.021,'brass',-1)
    }
    b.turn('oak',[.459,.843,-.139],[.459,1.211,-.139],[[0,.028],[.07,.038],[.29,.032],[.54,.026],[.81,.032],[.95,.038],[1,.026]],9,1.28)
    grip(b,'innerGrip',.459,1.026,-.168,-1)
  }
  if(key==='B2'){
    const fixed=stock('锁舌座')
    keeper(fixed,.662,1.327,-.097,.029,.035,-.046)
    fixed.box('iron',[.681,1.327,-.04],[.064,.118,.018],.003)
    const b=stock('木栓导箍',swing)
    for(const x of [.365,.571]){
      keeper(b,x,1.327,-.097,.051,.035,-.05)
    }
    const t=stock('横木栓',latch(.047),{parent:b.group})
    t.box('oak',[.42,1.327,-.097],[.412,.061,.058],.007,1.34)
    t.rod('copper',[.249,1.327,-.116],[.249,1.327,-.166],.02)
    t.pin(.249,1.327,-.165,.027,'brass',-1)
    socket(t,'boltEnd',[.626,1.327,-.097],[1,0,0],'bolt')
    // 外侧拨片与内杆同轴，卡槽位置与收栓量对应。
    skin(b,.424,1.327,.061,.31,.128,.02,'iron')
    t.pin(.349,1.327,.074,.034,'brass')
    t.box('copper',[.348,1.327,.104],[.091,.027,.023],.008)
  }
  if(key==='B3'){
    const b=stock('包角与手边压条',swing)
    for(const y of [.197,2.166]){
      ironTail(b,-.633,y,.064,1,.405,.113,'iron',.79)
      diamond(b,'copper',.546,y,.061,.109,.144,.022)
      b.pin(.546,y,.072,.02,'brass')
    }
    for(const k of sides){
      b.box('oak',[.609,1.03,k*.057],[.043,.547,.02],.006,1.43)
      for(const h of [.82,1.249])b.pin(.609,h,k*.065,.012,'brass',k)
    }
    b.box('copper',[.635,1.024,0],[.012,.32,.113],.003,.89)
    socket(b,'edgeCap',[.641,1.024,0],[1,0,0])
  }
  if(key==='B4'){
    indexDisc(stock,0,2.483,.215,.116,1,'shield')
    const b=stock('背面螺纹铜片',null,{layer:'marker'})
    b.rod('oak',[0,2.484,-.199],[0,2.484,.199],.106,8,.57)
    shield(b,'iron',0,2.485,-.205,.258,.293,.034)
    shell(b,0,2.499,-.227,.077,-1)
    socket(b,'backSign',[0,2.48,-.231],[0,0,-1],'marker')
  }
}
