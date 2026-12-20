// WIN-02 与 WIN-03 共用双圆心放线。拱券按放射缝单独切石，塞石另取出。
import {signs,mix,lerp,noise,seq,dist} from './carve.mjs';
import {hue} from '../surfaces.mjs';
import {head,brow,band,liner,moulding,rivet,rosette} from './socket.mjs';
import {hingeFeet,leaves,corbel} from './hardware.mjs';
import {mosaic} from './glazier.mjs';

export function voussoirs(b,s,d0,d1,z0,z1,n=5,material='ashlar',joint=.003,shallow=false){
  const outer=brow(s,d1,n),inner=brow(s,d0,n);
  for(let i=0;i<n*2;i++){
    const a=inner[i],c=inner[i+1],e=outer[i],f=outer[i+1];
    const t=joint/dist(a,c),u=joint/dist(e,f);
    const delta=noise(i,n)*.012;
    const shape=[lerp(a,c,t),lerp(c,a,t),lerp(f,e,u),lerp(e,f,u)];
    b.poly(hue(material,.85+.295*noise(i+11,n)),shape,z0,z1+delta,shallow?.003:.009);
    if(!b.far&&!shallow&&i%3===1){
      const j=lerp(shape[0],shape[3],.44);
      const k=lerp(shape[1],shape[2],.43);
      b.poly('shale',[lerp(j,k,.02),lerp(j,k,.28),lerp(lerp(j,k,.11),shape[3],.088)],z1+delta-.001,z1+delta+.001);
    }
  }
}
export function pier(b,s,d0,d1,z0,z1,n,tone){
  const y0=s.b-.033,y1=s.t-.045;
  for(const side of signs)for(let i=0;i<n;i++){
    const dz=noise(i,side)*.011;
    const y=mix(y0,y1,(i+.5)/n),h=(y1-y0)/n;
    const x=side*(s.r+(d1+d0)*.5),w=d1-d0;
    b.block(hue(tone,.83+.38*noise(i*3+6,side)),x,y,(z0+z1+dz)*.5,w,h-.005,z1-z0+dz,.012);
    if(!b.far&&i%2===0){
      const dx=side*w*.5;
      const p=[[x+dx-side*.009,y+h*.28],[x+dx-side*.042,y+h*.22],[x+dx-side*.021,y+h*.21],
        [x+dx-side*.025,y+h*.15],[x+dx-side*.009,y+h*.22]];
      b.poly('shale',p,z1+dz-.001,z1+dz+.001);
    }
  }
}
export function springKeys(b,s,d0,d1,z,stone='ivory'){
  for(const side of signs){
    const x=side*(s.r+(d0+d1)*.5);
    b.branch(side<0?'spring.key.L':'spring.key.R',[x,s.t,0],v=>{
      const r=(d1-d0)/2;
      v.poly(stone,[[-r+.011,-.083],[r-.011,-.083],[r+.009,.029],[r,.048],[-r,.048],[-r-.009,.029]],
        .159,z,.009);
      v.block('shale',0,.034,(z+.16)/2,2*r+.052,.023,z-.139,.004);
      v.block(stone,0,.051,(z+.16)/2,2*r+.069,.022,z-.128,.004);
      v.poly('shale',[[-.026,-.017],[0,-.059],[.026,-.017],[0,.019]],z-.001,z+.004);
      if(!v.far)v.pin('copper',0,-.016,z+.005,.012,.009,6);
    });
  }
}
function frame(b,s){
  band(b,s,'mortar',-.004,.144,.154,.223);
  band(b,s,'shale',-.009,.009,.145,.257);
  band(b,s,'limestone',.01,.033,.207,.263);
  pier(b,s,.036,.207,.155,.271,5,'ashlar');
  voussoirs(b,s,.034,.19,.162,.277,5,'limestone');
  springKeys(b,s,.023,.208,.296);
  for(const k of signs){
    b.block('shale',.368*k,s.b+.04,.216,.208,.124,.135,.012);
    b.block('limestone',.368*k,s.b+.086,.225,.233,.05,.156,.006);
  }
  const y=head(s);
  b.poly('ivory',[[-.086,y+.105],[-.038,y-.018],[0,y-.044],[.038,y-.018],[.086,y+.105],[0,y+.177]],.184,.304,.008);
  if(!b.far){
    // 残留在拱顶石上的偏心螺壳，开口朝上。
    const path=seq(20,i=>{
      const r=.006+.0021*i,t=i*.53-.59;
      return [r*Math.cos(t),y+.071+r*Math.sin(t),.306];
    });
    b.line('shale',path,.006,.005);
    for(let i=12;i<19;i+=2){
      const [x,h]=path[i];b.pin('salt',x+.003,h,.31,.005,.004,5);
    }
  }
}
function light(b,s){
  const r=s.r,t=s.t,y=s.b;
  const rows=4,step=(t-y)/rows,tiles=[];
  for(let j=0;j<rows;j++) {
    const low=y+j*step,top=low+step,cy=(low+top)*.5;
    const left=[-r,cy],right=[r,cy],a=[0,low],d=[0,top],lt=[-r,top],lb=[-r,low],rt=[r,top],rb=[r,low];
    const v=j===1?'moon':j%2?'water':'foam';
    tiles.push([[left,a,right,d],v],[[left,lb,a],'dusk'],[[a,rb,right],'water'],
      [[left,d,lt],'cloud'],[[d,right,rt],'storm']);
  }
  const arc=brow(s,0,8);
  const center=[0,t+.138],c=[0,t];
  tiles.push([[[-r,t],c,center],'storm'],[[center,c,[r,t]],'water']);
  for(let j=0;j<16;j+=2){
    tiles.push([[center,...arc.slice(j,j+3)],['smoke','ice','water','moon','honey','cloud','water','dusk'][j/2]]);
  }
  mosaic(b,tiles,.135,{depth:.034,gauge:.013});
  for(const j of [1,3,4]){
    const y0=y+step*j;
    b.block('iron',0,y0,.159,2*r+.023,.026,.032,.004);
    for(const i of signs)rivet(b,i*(r-.04),y0,.178,.008);
  }
  rosette(b,0,t+.138,.167,.041);
}
function tunnel(b,s){
  liner(b,s,'ashlar','shale');
  if(!b.far)for(const k of signs){
    const plane=z=>k*(s.r+.003+(s.splay*(.162-z)/.325)-.001);
    for(let j=1;j<5;j++){
      const y0=mix(s.b,s.t,j/5);
      b.beam('shale',[plane(.152),y0,.152],[plane(-.155),y0,-.155],.008,.006);
    }
  }
}
function sill(b,s){
  b.block('shale',0,.024,.037,.979,.048,.602,.009);
  b.block('ashlar',0,.075,.051,1.075,.082,.647,.011);
  b.block('limestone',0,.129,-.051,1.12,.049,.485,.009);
  b.at([0,.11,.292],[.115,0,0],v=>v.block('limestone',0,0,0,1.119,.058,.236,.008));
  b.block('shale',0,.053,.358,1.066,.023,.057,.004);
  b.block('ivory',0,.081,.383,1.111,.026,.059,.006);
  if(!b.far)for(const k of signs){
    for(let j=0;j<5;j++) {
      const x=k*(.24+noise(j,k)*.057);
      b.block('salt',x,.094+noise(j,18)*.012,.41,.006,.022,.004);
    }
  }
}
export function cap(b,s,rich=false){
  const z=rich?.32:.31;
  band(b,s,'mortar',.136,.241,.156,.247,true);
  band(b,s,'shale',.168,.236,.233,z,true);
  voussoirs(b,s,.181,.242,z-.033,z+.037,6,rich?'ivory':'ashlar',.002,true);
  band(b,s,rich?'verdigris':'shale',.242,.267,.159,z+.061,true);
  band(b,s,rich?'brass':'limestone',.231,.253,z+.04,z+.071,true);
  for(const k of signs){
    const x=k*(s.r+.217);
    b.block('shale',x,s.t+.024,.26,.124,.097,.229,.012);
    b.block(rich?'brass':'limestone',x,s.t+.058,.273,.153,.028,.242,.005);
    if(!b.far)b.pin(rich?'worn':'iron',x,s.t+.011,.378,.021,.022,7,.003);
  }
  const y=head(s,.254);
  b.poly(rich?'rust':'shale',[[-.073,y-.047],[0,y+.063],[.073,y-.047],[0,y-.114]],.237,z+.076,.006);
  if(rich)rosette(b,0,y-.026,z+.083,.058);
  else b.poly('ivory',[[-.03,y-.037],[0,y+.013],[.03,y-.037],[0,y-.08]],z+.071,z+.086,.003);
}
function braces(b,s){
  hingeFeet(b,s);
  for(const k of signs) {
    corbel(b,k*.365,0,.16,.2,.245,.144);
    corbel(b,k*.481,s.t-.012,.16,.158,.21,.078,'limestone');
    b.block('ashlar',k*.463,s.t-.19,.212,.095,.17,.094,.011);
  }
}
function trimInside(b,s){
  moulding(b,s,'limestone','shale','ashlar');
  for(const k of signs){
    const x=k*.494;
    b.block('ivory',x,s.t-.055,-.23,.141,.153,.081,.01);
    b.block('shale',x,s.t+.009,-.241,.152,.033,.097,.004);
    b.pin('copper',x,s.t-.068,-.268,.022,.015,8);
  }
  b.block('ashlar',0,.107,-.257,1.134,.069,.145,.012);
}
export default [frame,light,tunnel,sill,(b,s)=>cap(b,s),(b,s)=>leaves(b,s,'slatewood'),braces,trimInside];
