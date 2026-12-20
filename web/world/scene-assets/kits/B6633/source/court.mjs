// CRY-01 · 空白椭圆铭位与少量逆向盐蚀。入口前一格无构件。
import {sides,PI,half,tau,cos,sin,row,range,radial,pick,port,O,X,Y,Z,hinge,veil,strap,pin,bolt,
  stoneSlab,panel,loopTube,vine,leaf,spanPorts} from './kit.mjs';
import {archRing} from './ceramics.mjs';
import {scroll} from './borders.mjs';
function blank(s,x,y,z,w,h){
  s.pose([x,y,z],[half,0,0],t=>t.pose(O,O,b=>{
    b.cyl('ashlar',0,0,0,w,.018,14);
    b.cyl('grit',0,.014,0,w*.826,.019,14);
    b.ring('bronze',0,.014,0,w*.9,.01,16,4);
  },[1,1,h/w]));
}
export function court(s,code,i,rng){
  const meta={kind:'court',fixed:true};
  if(i===1){
    s.box('slate',0,.045,0,2,.09,.347,.008);
    row(5,2,(x,j,w)=>stoneSlab(s,j%3?'granite':'stone',x,.136,0,w-.006,.14,.286,.029,.91+.063*(j%4)));
    row(3,2,(x,j,w)=>s.box(j===1?'grit':'stone',x,.224,0,w-.006,.064,.33,.009));
    s.box('ashlar',0,.087,-.147,2,.061,.066,.005);
    return {...meta,detail:'石缘沿墓地格边，−Z 为围地内侧。两端不带柱。',ports:spanPorts()};
  }
  if(i===2){
    for(const k of sides){
      const x=.723*k;
      s.box('slate',x,.066,0,.189,.132,.246,.016);
      s.cyl('iron',x,.623,0,.064,1.086,8,.057);
      for(const y of [.169,.384,.985,1.127])s.cyl('old',x,y,0,.077,.046,8);
      s.egg('bronze',x,1.192,0,.061,.094,.063,8,5,true);
      hinge(s,k<0?'left':'right',[k*.633,0,0],'y',-k*half,t=>{
        for(const y of [.218,.815])t.box('wrought',-k*.311,y,0,.631,.063,.061,.006);
        for(const y of [.28,.761])t.box('steel',-k*.313,y,0,.625,.021,.035,.003);
        row(5,.607,(u,j,w)=>{
          const z=-k*(u+.31),h=.943+.143*(j/4)**2;
          t.rod('iron',[z,.192,0],[z,h,0],.017,6);
          t.cyl('bronze',z,.834,0,.027,.069,7);
          t.egg('old',z,h,0,.024,.048,.023,6,4,true);
          if(j<4){
            vine(t,'iron',[[z,.303,0],[z-w*k*.61,.444,.012],[z-w*k,.598,0]],.012,5,6);
            leaf(t,'bronze',[z,.463,.018],[z-w*k*.74,.659,.02],[.036,.011,.014],.19);
          }
        });
        for(const y of [.334,.751])t.box('old',k*.038,y,0,.121,.061,.075,.007);
        t.box('iron',-k*.585,.675,.025,.067,.131,.049);
        pin(t,-k*.584,.686,.054,.02);
      });
    }
    return {...meta,detail:'两扇低铁门向内打开，门前 +Z 保留一格。双扇全开后测净宽。',ports:{left:port([-.633,0,0],Y),right:port([.633,0,0],Y),entry:port([0,0,1]),exit:port([0,0,-1],[0,0,-1])}};
  }
  if(i===3){
    for(const k of sides){
      const x=k*1.054;
      stoneSlab(s,'slate',x,.08,0,.463,.16,.662,.052);
      for(let j=0;j<6;j++)s.box(pick(['stone','granite','ashlar','grit','granite'],j),x,.297+j*.238,0,.396,.231,.529,.014);
      for(const y of [.233,1.536,1.635])s.box(y===1.635?'lime':'slate',x,y,0,.471,.094,.628,.013);
      s.cyl('ashlar',x,.916,.246,.101,1.199,9,.101);
      s.cyl('grit',x,1.43,.248,.127,.097,9,.149);
      s.cyl('granite',x,.328,.248,.138,.091,9,.122);
      scroll(s,x,.609,.348,.149,.459,'stone');
      for(let j=0;j<4;j++)s.egg('saltRock',x+.129*k,1.171+j*.041,.269,.021-.003*j,.016,.007,6,4);
    }
    archRing(s,0,1.68,0,.844,1.257,.563,['slate','stone','granite','grit','ashlar','stone'],17);
    for(const a of sides){
      archRing(s,0,1.68,a*.282,.817,.896,.074,['grit','stone','lime'],17,0,PI,false);
      archRing(s,0,1.68,a*.279,1.185,1.285,.077,['ashlar','granite','stone'],17,0,PI,false);
    }
    blank(s,0,2.731,.336,.163,.217);
    return {...meta,detail:'双条基承楔石券，门框装在两脚之间。外侧椭圆铭位空白。',ports:{gate:port(O,Z),entry:port([0,0,1.37]),exit:port([0,0,-1.37],[0,0,-1]),cartouche:port([0,2.731,.361])}};
  }
  stoneSlab(s,'slate',0,.043,0,.311,.086,.336,.041);
  s.cyl('granite',0,.332,0,.151,.531,8,.121);
  s.cyl('grit',0,.592,0,.146,.077,8,.141);
  s.cyl('ashlar',0,.658,0,.161,.083,8,.089);
  blank(s,0,.379,.143,.081,.122);
  for(let j=0;j<5;j++)s.egg('grit',.086,.124+j*.032,.116,.026-.003*j,.018,.009,6,4);
  return {...meta,detail:'空白标记朝墓路，柱脚放在净道之外。',ports:{face:port([0,.379,.174]),foot:port(O,Y)}};
}
