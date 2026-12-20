// WIN-06 · 薄钢腹板、顶翻式气扇与室内独立卷闸。支撑不跨越活动扇。
import {pi,signs,seq,mix,noise,rad} from './carve.mjs';
import {hue} from '../surfaces.mjs';
import {liner,band,rivet} from './socket.mjs';
import {squareLights} from './glazier.mjs';
import {flashing} from './hardware.mjs';
const rail=1.536,level=.137;
function frame(b,s){
  const {b:y,t,r}=s;
  band(b,s,'lead',-.004,.081,.096,.17);
  band(b,s,'steel',.007,.028,.156,.19);
  band(b,s,'blueiron',.053,.088,.134,.211);
  for(const k of signs){
    const x=k*(r+.061);
    b.block('blueiron',x,(y+t)/2,.191,.092,t-y+.178,.066,.007);
    b.block('steel',x-k*.031,(y+t)/2,.228,.018,t-y+.16,.024,.002);
    b.block('iron',x+k*.046,(y+t)/2,.186,.023,t-y+.138,.077,.003);
    for(const h of [y+.025,.61,1.075,rail,1.968]){
      b.block('iron',x,h,.224,.091,.116,.02,.005);
      for(const v of signs)rivet(b,x,h+v*.032,.235,.009);
    }
  }
  for(const y0 of [y,rail,t]){
    b.block('blueiron',0,y0,.142,1.573,.055,.118,.006);
    b.block('steel',0,y0-.014,.201,1.566,.012,.017,.002);
  }
  // 气扇合拢时压住独立的三边钢止口。
  for(const k of signs)b.block('lead',k*.751,1.776,.179,.04,.474,.04,.003);
  b.block('lead',0,1.995,.178,1.527,.042,.041,.003);
  // 交错斜撑停在横梁下。薄钢角材与玻璃不在同一平面。
  for(const k of signs){
    const a=[k*(r-.021),y+.041,.198],c=[0,rail-.045,.198];
    b.beam('iron',a,c,.035,.039,.003);
    b.beam('steel',a.map((v,i)=>v+(i===2?.022:0)),c.map((v,i)=>v+(i===2?.022:0)),.015,.011,.001);
    b.poly('iron',[[k*r,y+.011],[k*(r-.17),y+.011],[k*r,y+.264]],.178,.222,.004);
    if(!b.far)for(let i=0;i<3;i++)rivet(b,k*(r-.04-.035*i),y+.153-.05*i,.226,.009);
  }
  b.poly('iron',[[-.109,rail],[.109,rail],[0,rail-.182]],.181,.229,.005);
  for(const [x,dy] of [[0,-.114],[-.058,-.033],[.058,-.033]])rivet(b,x,rail+dy,.232,.011);
  b.block('blueiron',0,(y+rail)*.5,.174,.041,rail-y,.068,.003);
  for(const k of signs){
    const x=k*.532;
    b.block('iron',x,2.057,.184,.207,.063,.056,.005);
    for(const side of signs){
      b.rod('copper',[x+side*.061,s.vent[0],s.vent[1]],[x+side*.092,s.vent[0],s.vent[1]],.038,9);
      b.block('iron',x+side*.076,2.052,.219,.028,.04,.079,.002);
    }
  }
}
function glazing(b,s){
  const {r,b:y,t}=s;
  squareLights(b,[-r,y,r,rail],level,4,3,{d:.027,width:.025,metal:'steel',depth:.053,hues:['cloud','smoke','water','dusk','ice']});
  // 底层两道煤灰附在玻璃外表，独立关闭。厚度比压条小。
  if(!b.far)b.branch('ash.line',[0,0,0],v=>{
    for(let i=0;i<4;i++){
      const x0=-r+i*r/2+.016,x1=x0+r/2-.032;
      for(const row of [0,1]){
        const p=seq(17,j=>[mix(x0,x1,j/16),y+.026+Math.pow(Math.abs(j/8-1),3)*.051+
          noise(37*i+j,19)*.023+(row?.001:.013)]);
        v.poly(row?'soot':'shale',[[x0,y+.01],[x1,y+.01],...p.reverse()],.15055+row*.001,.1514+row*.001);
      }
      for(let j=0;j<9;j++){
        const x=mix(x0,x1,noise(i*9+j,78));
        v.block(j%3?'soot':'ashlar',x,y+.056+noise(j*2,i)*.062,.1519,.005+.009*noise(i,j),.006,.0018);
      }
    }
  },{type:'wear'});
  b.branch('top.vent',[0,...s.vent],v=>{
    const h=s.vent[0]-rail-.024,w=r*2-.036;
    squareLights(v,[-w/2+.014,-h+.015,w/2-.014,-.069],0,4,1,
      {d:.029,width:.027,metal:'iron',depth:.048,hues:['cloud','foam','ice','water']});
    for(const k of signs){
      v.block('blueiron',k*(w/2-.013),-h/2-.023,0,.043,h-.062,.069,.005);
      v.block('iron',0,k===1?-.072:-h+.008,0,w,.045,.072,.004);
      v.block('steel',0,k===1?-.077:-h+.023,.037,w-.028,.011,.021,.002);
      const x=k*.532;
      v.rod('iron',[x-.059,0,0],[x+.059,0,0],.038,9);
      v.block('rust',x,-.069,.029,.064,.132,.025,.004);
      rivet(v,x,-.092,.043,.009);
      v.poly('rust',[[k*(w/2-.118),-h+.006],[k*(w/2-.008),-h+.111],[k*(w/2-.008),-h+.006]],.033,.048,.002);
      rivet(v,k*(w/2-.041),-h+.034,.051);
    }
    v.block('brass',0,-h+.034,-.04,.114,.043,.047,.004);
    v.pin('iron',0,-h+.033,-.068,.015,.019,6);
  },{type:'vent',span:s.limit*rad});
}
function trough(b,s){
  b.block('shale',0,.026,.057,1.792,.052,.462,.007);
  b.block('iron',0,.064,.075,1.82,.058,.537,.006);
  b.block('blueiron',0,.084,-.092,1.834,.044,.193,.004);
  b.at([0,.079,.213],[.127,0,0],v=>{
    v.block('steel',0,0,0,1.834,.019,.35,.003);
    v.block('copper',0,-.009,.171,1.858,.041,.022,.003);
    if(!v.far)v.branch('soot.drift',[0,0,0],a=>{
      for(let i=0;i<36;i++){
        const x=noise(i,81)*1.69-.845,z=noise(i+9,44)*.213-.078;
        a.block(i%3?'soot':'shale',x,.011+noise(i+2,66)*.002,z,.012+noise(i,9)*.063,.004,.013);
      }
    },{type:'wear'});
  });
  for(const k of signs)b.block('iron',k*.9,.081,.261,.031,.095,.27,.005);
}
function hood(b,s){
  flashing(b,0,2.245,.097,1.942,.286,'steel',.195);
  b.block('iron',0,2.138,.163,1.85,.109,.135,.008);
  b.block('rust',0,2.172,.21,1.879,.044,.152,.005);
  for(const side of signs) {
    b.block('blueiron',.86*side,2.135,.276,.082,.069,.176,.007);
    rivet(b,.86*side,2.135,.37);
  }
}
export const count=16,pitch=.12;
function rolling(b,s){
  const z=-.294;
  // 双壁罩箱。闸片上移进位后才隐藏，过槽与卷筒分处两条深度带。
  b.block('blueiron',0,2.134,-.397,1.724,.241,.039,.012);
  b.block('iron',0,2.135,-.143,1.724,.241,.039,.012);
  b.block('blueiron',0,2.26,-.267,1.729,.038,.298,.008);
  b.block('lead',0,2.021,-.397,1.707,.037,.046,.005);
  b.block('rust',0,2.042,-.419,1.685,.016,.013,.002);
  for(const k of signs){
    b.block('iron',k*.836,2.137,-.268,.061,.234,.257,.008);
    b.rod('copper',[k*.858,2.186,-.218],[k*.909,2.186,-.218],.033,9);
  }
  b.branch('drum',[0,2.186,-.218],v=>{
    v.rod('steel',[-.79,0,0],[.79,0,0],.042,12);
    v.rod('copper',[-.8054,0,0],[.8054,0,0],.021,8);
  },{type:'roll',span:7*pi});
  for(let i=0;i<count;i++){
    const y=.102+pitch*(i+.5);
    b.branch('fold.'+(i+1),[0,y,z],v=>{
      v.block(hue('blueiron',i%2?.87:1.08),0,0,0,1.569,pitch-.00012,.023,.003);
      v.block('steel',0,-.04,-.013,1.566,.021,.018,.003);
      v.block('lead',0,.054,.016,1.566,.024,.008,.001);
      if(!i){
        v.block('iron',0,-.037,-.013,1.568,.041,.053,.004);
        v.rod('brass',[-.109,0,-.061],[.109,0,-.061],.013,8);
        for(const k of signs)v.pin('brass',k*.105,0,-.037,.014,.059,6);
      }
    },{type:'slat',y,h:pitch*count,max:(count-i)/count});
  }
}
function brackets(b,s){
  for(const k of signs){
    const x=.874*k;
    b.rod('blueiron',[x,.16,.309],[x,2.174,.309],.031,9);
    b.rod('copper',[x,.12,.309],[x,.18,.309],.044,9);
    b.rod('rust',[x,2.126,.309],[x,2.188,.309],.044,9);
    for(const h of [.396,1.337,2.101]){
      b.block('iron',x,h-.097,.122,.102,.305,.079,.009);
      b.block('steel',x,h,.218,.067,.052,.269,.005);
      b.beam('blueiron',[x,h-.226,.158],[x,h-.023,.314],.052,.052,.004);
      b.block('rust',x,h,.34,.093,.066,.047,.004);
      rivet(b,x,h,.366,.013);
      b.rod('brass',[x-.044,h-.183,.189],[x+.044,h-.183,.189],.015,7);
    }
    b.block('blueiron',k*.725,-.049,.145,.133,.157,.081,.008);
    b.beam('iron',[k*.725,-.093,.156],[k*.725,.02,.294],.069,.062,.004);
    rivet(b,k*.725,-.089,.192);
  }
}
function inside(b,s){
  band(b,s,'iron',.056,.124,-.173,-.09);
  band(b,s,'steel',.086,.106,-.189,-.13);
  for(const k of signs){
    const x=k*.831;
    b.block('steel',x,1.045,-.221,.067,1.956,.139,.005);
    b.block('iron',x,1.062,-.326,.084,1.935,.043,.006);
    b.block('rust',k*.848,1.062,-.35,.021,1.921,.012,.003);
    if(!b.far)for(let j=0;j<7;j++)rivet(b,x,.18+j*.293,-.351,.01,-1);
  }
  b.block('iron',0,.072,-.263,1.792,.058,.208,.005);
  const x=-.897;
  b.rod('rust',[x,.63,-.246],[x,2.18,-.246],.009,7);
  b.block('iron',x,.663,-.214,.086,.158,.163,.009);
  b.pin('brass',x,.675,-.312,.056,.043,10,.005);
  b.beam('copper',[x,.675,-.35],[x+.064,.562,-.35],.029,.035,.002);
  b.pin('dark',x+.064,.562,-.396,.022,.117,8,.005);
}
export default [frame,glazing,(b,s)=>liner(b,s,'shale','steel'),trough,hood,rolling,brackets,inside];
