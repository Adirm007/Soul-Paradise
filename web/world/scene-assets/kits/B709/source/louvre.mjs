// WIN-04 · 八扇顺水叶。玻璃、叶片俯角与上翻护盖分别控制。
import {signs,noise,pi,rad,arc} from './carve.mjs';
import {hue} from '../surfaces.mjs';
import {casing,liner,moulding,rosette,rivet} from './socket.mjs';
import {flashing,corbel} from './hardware.mjs';
import {squareLights} from './glazier.mjs';

const n=8,slatY=i=>.226+i*.103;
function frame(b,s){
  casing(b,s,'dark','ash',.103,.216);
  b.block('blue',0,1.08,.212,1.488,.097,.053,.008);
  b.block('tar',0,.092,.244,1.497,.071,.084,.008);
  for(const k of signs){
    const x=k*.69;
    b.block('blue',x,.58,.221,.09,.967,.124,.008);
    b.block('ash',x+k*.039,.58,.274,.016,.938,.035,.003);
    b.block('lead',x-k*.043,.58,.154,.034,.871,.137,.005);
    for(const h of [.187,.959]){
      b.block('rust',x,h,.286,.086,.06,.024,.006);
      rivet(b,x,h,.302);
    }
    if(!b.far)for(let i=0;i<n;i++){
      b.pin('copper',x,slatY(i),.285,.012,.01,6);
    }
  }
  b.block('iron',0,1.029,.199,1.264,.025,.158,.004);
}
function louvres(b,s){
  squareLights(b,[-s.r,s.b,s.r,s.t],.035,3,1,{metal:'tar',width:.026,depth:.046,hues:['cloud','foam','water']});
  for(let i=0;i<n;i++){
    b.branch('blade.'+(i+1),[0,slatY(i),.165],v=>{
      v.block(hue('blue',.77+.41*noise(i,18)),0,0,0,1.223,.027,.118,.005);
      v.block('tar',0,-.007,.055,1.228,.017,.015,.002);
      v.block('bonewood',0,.007,.055,1.226,.011,.014,.002);
      v.rod('iron',[-.62996,0,0],[.62996,0,0],.009,6);
      if(!v.far)v.branch('weather.'+(i+1),[0,0,0],p=>{
        const side=i%2?1:-1;
        for(let j=0;j<5;j++){
          const x=side*(.21+noise(i,j)*.325),z=.047-noise(j,33)*.023;
          const size=.011+.048*noise(i*31,j-65);
          p.block(j%2?'ash':'slatewood',x,.0137,z,size,.0015,.006);
        }
        if(i===n-1){
          p.block('verdigris',0,.012,-.022,1.222,.01,.049,.002);
          for(const k of signs)p.block('brass',k*.556,.018,-.022,.018,.008,.059,.001);
        }
      },{type:'wear'});
    },{type:'louver',max:65,min:13});
  }
  // 拉手下缘避开窗台前端，柄与底梁之间留出手指间隙。
  b.block('blue',0,.136,.221,1.267,.055,.078,.006);
  for(const k of signs) {
    b.pin('rust',k*.125,.135,.267,.03,.021,8,.003);
    b.rod('brass',[k*.125,.135,.268],[k*.125,.135,.315],.013,8);
  }
  b.rod('brass',[-.133,.135,.313],[.133,.135,.313],.018,10);
  b.rod('dark',[-.076,.135,.313],[.076,.135,.313],.021,8);
}
function sill(b,s){
  b.block('dark',0,.031,.061,1.55,.062,.471,.009);
  b.block('oak',0,.07,.066,1.597,.048,.527,.007);
  b.block('ash',0,.072,.32,1.612,.039,.046,.005);
  b.block('blue',0,.08,-.162,1.618,.057,.072,.007);
  for(const k of signs){
    b.block('iron',k*.739,.049,.332,.065,.072,.04,.006);
    rivet(b,k*.739,.048,.354,.013);
  }
}
function hood(b,s){
  flashing(b,0,1.307,.104,1.734,.417,'blueiron',.206);
  b.block('dark',0,1.168,.179,1.607,.094,.154,.01);
  b.block('ash',0,1.216,.159,1.666,.046,.118,.006);
  if(!b.far){
    for(const k of signs)b.block('verdigris',k*.735,1.209,.26,.084,.06,.237,.007);
  }
}
function panel(b,s){
  const [y,z]=s.hinge;
  b.branch('awning',[0,y,z],p=>{
    const w=1.439,h=.965;
    p.block('dark',0,-h/2,0,w-.012,h,.039,.006);
    for(let i=0;i<6;i++){
      const y0=-h*(i+.5)/6;
      p.block(hue('oak',i%2?.93:1.12),0,y0,.018,w,h/6-.006,.036,.006);
      if(!p.far)p.block('ash',0,y0-h/12+.008,.037,w-.043,.01,.005,.001);
    }
    for(const side of signs){
      const x=side*.61;
      p.block('tar',x,-h*.51,-.036,.094,h-.014,.052,.006);
      p.block('iron',x,-.187,.039,.049,.36,.021,.005);
      p.poly('iron',[[x,-.43],[x-.054,-.354],[x,-.3],[x+.054,-.354]],.037,.053,.003);
      for(const more of [-.086,-.235,-.354])rivet(p,x,more,.055,.011);
      p.rod('rust',[side*.714,0,0],[side*.74195,0,0],.034);
      p.rod('iron',[side*.55,0,0],[side*.721,0,0],.036,10);
    }
    p.block('blue',0,-h+.041,.04,w+.021,.085,.042,.006);
    p.block('rust',0,-h+.012,.064,w+.037,.028,.018,.003);
    p.block('blue',0,-.028,.038,w,.051,.03,.006);
    if(!p.far){
      p.beam('ash',[-.534,-.083,-.033],[.536,-.881,-.033],.073,.029,.005);
      for(const k of signs)rosette(p,k*.61,-h+.045,.067,.034);
      p.block('iron',0,-h+.065,.047,.228,.057,.051,.007);
      p.rod('brass',[-.103,-h+.067,.087],[.103,-h+.067,.087],.012);
      for(const k of signs)p.pin('brass',.082*k,-h+.066,.075,.014,.029,6);
    }
  },{type:'swing',axis:'x',span:-s.limit*rad});
}
function stays(b,s){
  const [y,z]=s.hinge;
  for(const side of signs){
    const x=side*.783;
    b.block('dark',x,.968,.126,.067,.352,.078,.008);
    b.at([x,y,z],[0,-pi/2,0],v=>{
      const a=arc(0,0,.135,-pi*.48,.29,8);
      v.poly('iron',[[-.26,.049],[-.255,-.198],[-.19,-.169],[-.12,-.061],[-.089,.049]],-.025,.025,.004);
      v.poly('rust',[[0,.042],[-.199,.044],[-.199,-.041],[0,-.041]],-.026,.026,.005);
      v.line('copper',a,.025,.041);
      if(!v.far)for(let j=1;j<8;j+=2)v.pin('iron',...a[j],0,.009,.052,6);
      v.beam('iron',[0,0,0],[...a[0],0],.029,.044);
      v.beam('iron',[0,0,0],[...a.at(-1),0],.026,.042);
      v.pin('brass',0,0,0,.047,.071,10,.004);
      v.pin('iron',0,0,0,.021,.082,6,.004);
    });
    corbel(b,side*.635,0,.10,.205,.169,.108,'dark');
  }
}
function inside(b,s){
  moulding(b,s,'blue','tar','ash');
  b.block('oak',0,.107,-.185,1.667,.068,.194,.007);
  for(const k of signs){
    const x=k*.742;
    b.block('iron',x,.513,-.179,.048,.179,.036,.005);
    b.pin('rust',x,.559,-.205,.046,.04,8,.004);
    b.beam('brass',[x,.559,-.232],[x+k*.04,.424,-.232],.022,.025,.004);
    b.pin('brass',x+k*.04,.424,-.249,.021,.06,8,.003);
  }
}
export default [frame,louvres,(b,s)=>liner(b,s,'dark','blue'),sill,hood,panel,stays,inside];
