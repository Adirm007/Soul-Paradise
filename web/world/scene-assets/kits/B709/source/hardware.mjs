// 铰链、板带和随窗形裁出的护板，轴套固定段与活动段交错。
import {pi,rad,signs,rect,seq,trim,noise,curve,mix} from './carve.mjs';
import {hue} from '../surfaces.mjs';
import {profile,head,brow,rivet,rosette} from './socket.mjs';
export function lockHeights(s){
  return s.id==='02'?[s.b+.176,s.t-.075]:[s.b+.186,s.t-.175];
}
const hingeSides=s=>s.id==='02'?[-1]:signs;
export function hingeFeet(b,s){
  const [h,z]=s.hinge;
  for(const side of hingeSides(s)){
    const x=h*side;
    for(const y of lockHeights(s)){
      const st=s.c?.292:.192;
      b.block('iron',x+side*.051,y,st+.009,.119,.156,.034,.013);
      for(const dy of [-.052,.052])rivet(b,x+.074*side,y+dy,st+.028);
      for(const k of signs){
        b.block('lead',x+side*.02,y+k*.049,(st+z)/2,.078,.029,z-st+.017,.005);
        b.rod('iron',[x,y+k*.032,z],[x,y+k*.066,z],.031,10);
        b.rod('brass',[x,y+k*.065,z],[x,y+k*.08,z],.023,8);
      }
    }
  }
}
function strap(b,side,width,y,back=false){
  const k=back?-1:1,x=-side*width;
  const p=[[0,-.024],[x*.64,-.018],[x*.77,-.045],[x,0],[x*.77,.045],[x*.64,.018],[0,.024]].map(([x,t])=>[x,y+t]);
  b.poly(back?'rust':'iron',p,k*.039-.01,k*.039+.01,.002);
  if(!b.far)for(const u of [.16,.52,.77])rivet(b,x*u,y,k*.052,.009,k);
}
function hardware(b,s,side,w){
  for(const y of lockHeights(s)) {
    b.rod('iron',[0,y-.03,0],[0,y+.03,0],.029,10);
    b.block('iron',-side*.033,y,.023,.061,.046,.043,.005);
    strap(b,side,w*.81,y);
    if(!b.far)strap(b,side,w*.51,y,true);
  }
  const yy=(s.t+s.b)*.5,x=-side*(w-.082);
  b.poly('iron',[[x-.041,yy-.053],[x,yy-.08],[x+.041,yy-.053],[x+.041,yy+.053],[x,yy+.08],[x-.041,yy+.053]],.032,.045,.002);
  b.pin('brass',x,yy+.025,.056,.017,.032,8);
  if(!b.far){
    const loop=seq(11,i=>[x+.03*Math.sin(i*pi/5),yy-.013+.041*Math.cos(i*pi/5),.066]);
    b.line('brass',loop,.01);
    rivet(b,x,yy-.054,.048,.007);
  }
}
export function leaves(b,s,paint='mahogany'){
  const [h,z]=s.hinge,one=s.id==='02';
  for(const side of hingeSides(s)){
    const w=(one?2:1)*h-(one?.042:.0025);
    const y0=s.b-(s.c?.006:.023), y1=s.t+.036;
    const crown=s.c?profile(s,.048,8,y0):rect(0,(y0+y1)/2,2*h-.008,y1-y0);
    const low=side<0?-h+.072:.0025, high=side<0?(one?h-.042:-.0025):h-.072;
    b.branch(side<0?'shutter.L':'shutter.R',[side*h,0,z],v=>{
      const shift=p=>p.map(([x,y])=>[x-side*h,y]);
      const slab=shift(trim(crown,[low,-1,high,4]));
      v.poly('dark',slab,-.021,.017,.002,{grain:1});
      const n=one?5:4;
      for(let i=0;i<n;i++){
        const a=mix(low,high,i/n)+.002,d=mix(low,high,(i+1)/n)-.002;
        const p=shift(trim(crown,[a,-1,d,4]));
        v.poly(hue(paint,.85+.33*noise(i+7,11)),p,-.029,.031,.005,{grain:1});
        if(!v.far&&i===1){
          const x=(a+d)*.5-side*h;
          v.poly('dark',[[x,y0+.003],[x+.01,y0+.11],[x+.009,y0+.027],[x+.021,y0+.032],[x+.019,y0+.003]],.03,.032);
        }
      }
      for(const k of signs){
        const y=k===-1?y0+.046:y1-.046;
        v.block('dark',-side*(w+.066)*.5,y,-.039,w-.094,.063,.026,.005);
      }
      if(!s.c||one){
        v.beam(one?'tar':'oak',[-side*.091,y0+.096,-.042],[-side*(w-.049),y1-.095,-.042],.077,.022,.003);
      }else{
        // 彩窗护板外侧的卷叶铁件，合拢时形成一对相向的蕨芽。
        const p=curve([.11,s.t-.033],[.17,s.t+.315],[.464,s.t+.449],6);
        const q=p.map(([x,y])=>[-side*x,y]);
        v.line('rust',q,.029,.018,.04);
        for(const i of [1,3,5]){
          const [x,y]=q[i];
          v.poly('brass',[[x,y],[x+side*.068,y+.011],[x+side*.079,y+.089],[x+side*.017,y+.066]],.035,.048,.002);
        }
        rosette(v,...q.at(-1),.044,.046);
      }
      if(s.c&&!v.far){
        // 展开后能看到的背面窄压条，跟随拱顶，不复用正面把手与花饰。
        const rim=brow(s,-.038,7);
        const pts=(one?rim:(side<0?rim.slice(8):rim.slice(0,7))).map(([x,y])=>[x-side*h,y,-.037]);
        v.line('dark',pts,.026,.02);
        for(let i=1;i<pts.length;i+=3)rivet(v,pts[i][0],pts[i][1],-.048,.009,-1);
        if(!one) {
          const x=-side*.277;
          v.block('dark',x,.676,-.034,.043,.443,.019,.005);
          v.poly('rust',[[x,.481],[x-.062,.659],[x,.869],[x+.062,.659]],-.052,-.039,.004);
          v.poly('copper',[[x,.551],[x-.023,.665],[x,.787],[x+.023,.665]],-.055,-.051,.001);
          rosette(v,x,.659,-.058,.029,-1);
          for(const y of [.473,.889])rivet(v,x,y,-.047,.009,-1);
        }
      }
      if(!one){
        // 护板向外开的接合边，挡光舌只在轴线前侧，旋转时彼此让开。
        const upper=s.c?head(s,.047):y1;
        v.block('tar',-side*(h-.001253),(upper+y0)/2,.0128,.002502,upper-y0,.025);
      }
      hardware(v,s,side,w);
    },{type:'swing',axis:'y',span:side*s.limit*rad,side:side<0?'left':'right'});
  }
}
// 窗楣上的折板雨披及向下翻出的滴边，螺栓压在卷边上。
export function flashing(b,x,y,z0,w,reach,color='verdigris',slope=.21){
  const p=z0+reach,q=y-reach*slope;
  const zRoof=z=>y-(z-z0)*slope;
  b.block('rust',x,y+.024,z0,w-.033,.086,.033,.004);
  b.at([x,y-(reach*slope)/2,z0+reach/2],[Math.atan(slope),0,0],v=>{
    v.block(color,0,0,0,w,.037,Math.hypot(reach,reach*slope),.007);
    const n=Math.ceil(w/.327);
    for(let i=0;i<=n;i++){
      const u=w*(i/n-.5);
      v.block(i===0||i===n?'copper':'steel',u,.02,0,.017,.024,Math.hypot(reach,reach*slope)+.018,.003);
    }
  });
  b.block('lead',x,q-.017,p-.003,w+.027,.058,.035,.007);
  b.block(color,x,q-.008,p+.016,w+.044,.03,.016,.003);
  b.rod('copper',[x-w/2-.018,q-.037,p+.021],[x+w/2+.018,q-.037,p+.021],.012,8);
  if(!b.far)for(const k of signs){
    b.block('iron',x+k*(w/2-.076),zRoof(p-.045)-.039,p-.036,.072,.05,.103,.007);
    rivet(b,x+k*(w/2-.076),q-.011,p+.028,.011);
  }
}
export function corbel(b,x,y,z,depth,height,w,tone='ashlar'){
  const a=y-height;
  b.at([x,0,z],[0,pi/2,0],v=>{
    const path=[[0,a],[0,y],[-depth,y],[-depth,y-.07],[-depth*.77,y-.093],
      [-depth*.54,y-.114],[-depth*.36,a+.087],[-depth*.31,a+.025],[-depth*.18,a]];
    v.poly(tone,path,-w/2,w/2,.006,{grain:1});
  });
  b.block(tone,x,y-.032,z+depth*.51,w+.047,.075,depth+.014,.008);
  if(!b.far){
    b.block('shale',x,y-.075,z+depth*.44,w+.013,.017,depth*.91,.003);
    b.poly('copper',[[x-.029,y-.034],[x,y+.003],[x+.029,y-.034],[x,y-.064]],z+depth+.005,z+depth+.015,.003);
  }
}
