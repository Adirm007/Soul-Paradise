import {S,X,Y,Z,O,port,fitting,block,poly,ring,cyl,rivetBand,wedge,stud,layer,toggle,joint,motor,chain,
 line,sweep,bez,atZ,atY,oval,diamond,cos,sin,PI,TAU,points,circle,lerp,add,mul,clamp,max,min,sqrt,atan2,rng,sprig} from './workshop.mjs';
import {gable} from './frontage.mjs';
// 低面数远景。用 STR-01 的坡线缩尺建双坡实体；无雾色、灯芯、固定世界坐标或角色。
function roof(b,w,d,h,t='slate',c=1){
  const {h:peak}=gable(3),g=peak*w/3;
  b.box('rock',[0,h/2,0],[w,h,d],c);
  poly(b,'lime',[[-w/2,h],[w/2,h],[0,h+g]],0,d,c*.76);
  for(const s of S){
    const x=s*(w*.5+.048);
    b.face(t,[[x,h-.047,-d*.54],[x,h-.047,d*.54],[0,h+g,d*.54],[0,h+g,-d*.54]],c,undefined,[s,1,0]);
    for(const z of S)b.beam('oak',[x,h-.047,z*d*.539],[0,h+g,z*d*.539],.048,.051,c,{bevel:0});
    b.box('oak',[s*(w/2-.045),h*.5,0],[.062,h,d+.029],.86*c);
    b.box('plate',[0,h*.935,s*d*.5],[w,.056,.064],c);
  }
  b.box('lead',[0,h+g,0],[.049,.043,d*1.1],c);
}
function chimney(b,x,y,z,h,wide=.24,t='foot'){
  b.box(t,[x,y+h*.48,z],[wide,h*.96,wide*.84],1.04);
  b.box('slate',[x,y+h-.073,z],[wide*1.22,.109,wide],1.18);
  for(const s of S)b.turn('fired',[x+s*wide*.261,y+h-.039,z],[[0,wide*.224],[.136,wide*.174],[.16,wide*.252]],7,.89);
}
function skyline(i,o){
  const f=fitting('FAR-01',i,o),r=rng(o.seed??1725);
  if(i===1)return f('近层双坡屋脊，沿 X 留出不规则天际缝。轮廓无贴面人物。',{base:port(O,Y)},b=>{
    for(const x of [-3.127,-1.81,-.36,1.504,2.886]){
      const w=.84+r()*.407,h=1.12+r()*.784;
      b.local([x,0,r()*.423],[0,r()*.227-.118,0],()=>{
        roof(b,w,.937,h,x<0?'slate':'oxide',.94+r()*.242);
        if(x<-.7||x>2)chimney(b,.239,h-.08,.018,.785,.177);
      });
    }
  },[0,0,.441]);
  if(i===2)return f('后层烟囱独立错位，烟管开口上无固定烟气。',{base:port(O,Y)},b=>{
    for(let j=0;j<6;j++){
      const x=j*.959-2.704,y=1.243+r()*.746;
      b.box('rock',[x,y/2,0],[.822,y,.914],.82);
      chimney(b,x,y-.069,0,.694+r()*1.23,.301+r()*.144,j%3?'foot':'fired');
      if(j%2)b.box('iron',[x+.325,y+.172,0],[.301,.18,.392],1.31);
    }
  },[-.621,0,-1.259]);
  if(i===3)return f('远层小钟塔壳。塔窗是四面可见的真空隙，轮廓高于屋脊。',{ground:port(O,Y)},b=>{
    b.box('ashlar',[0,1.501,0],[1.107,3.002,1.107],1.09);
    for(let j=0;j<4;j++)b.local(O,[0,PI*j/2,0],()=>{
      b.box('rock',[.512,1.826,.512],[.154,3.652,.154],1.18);
      b.box('slate',[0,2.922,.587],[1.112,.112,.109],1.38);
      poly(b,'rock',[[-.456,3.666],[-.456,3.264],[0,3.526],[.456,3.264],[.456,3.666]],.504,.101,1.36);
      b.rod('plate',[0,2.467,.539],[0,2.467,.583],.339,1.17,16);
      b.loop('copper',[0,2.467,.591],.308,.308,.036,1.14,'z',14,4);
      b.face('slate',[[-.703,3.611,.703],[.703,3.611,.703],[0,5.006,0]],1.39,[[0,1],[1,1],[.5,0]]);
      b.beam('oxide',[.703,3.611,.703],[0,5.006,0],.047,.048,1.33,{bevel:0});
    });
    b.box('plate',[0,3.629,0],[1.397,.091,1.397],1.19);
    cyl(b,'brass',0,4.913,0,.027,.372,1.12,6);
    b.orb('brass',[0,5.132,0],[.076,.082,.076],1.21,7,3);
  },[1.466,0,-2.628]);
  return f('双侧檐坡在中央断开，空档保留天光，可插在前后层之间。',{gap:port([0,1.021,0],Y)},b=>{
    for(const s of S){
      b.local([1.078*s,0,0],[0,PI/2,0],()=>roof(b,.776,1.29,s<0?1.247:1.687,'slate',1.26));
      b.beam('oak',[s*.49,1.014,0],[s*.232,1.414,.09],.069,.06,1.19);
    }
    b.box('rock',[0,.446,0],[1.017,.892,.721],1);
  },[-.517,0,2.312]);
}
function pine(b,needles,x,y,z,h,r,phase,near=true){
  const p=[x,y,z],dir=sin(phase)*h*.087;
  const pos=t=>add(p,[dir*t*t,h*t,.031*cos(phase)*h*t]);
  b.beam('bark',p,pos(.923),.048*h,.039*h,.82,{bevel:0});
  const N=near?11:7;
  for(let k=0;k<(near?4:3);k++){
    const j=k/(near?4:3),R=r*(1-.671*j),base=.165+j*.853;
    const top=pos(min(1.03,base+(near?.392:.446)));
    const row=circle(N,(a,i)=>{
      const u=a+phase+k*.745,l=R*(.97+.251*sin(4.141*i+k));
      return add(pos(base),[l*cos(u),l*(.05+.15*cos(i*13.34+k)),l*sin(u)]);
    });
    for(let m=0;m<N;m++){
      const A=row[m],B=row[(m+1)%N],q=lerp(A,B,.508),mid=add(lerp(q,top,.131),[0,-R*.318,0]);
      const c=.87+.66*j+.17*sin(m*15+phase);
      b.face('leaf',[A,top,B],c,[[.046,.96],[.491,0],[.964,.935]]);
      b.face('leaf',[A,B,mid],c*.83,[[.106,.162],[.936,.162],[.51,.981]]);
      if(near){
        const tip=add(A,[(A[0]-x)*.29,-.119*h,(A[2]-z)*.274]);
        const start=lerp(A,top,.55);
        const width=mul([A[2]-z,0,x-A[0]],.481);
        needles.face('needle',[add(start,width),add(start,mul(width,-1)),add(tip,mul(width,-1)),add(tip,width)],c*1.69);
      }
    }
  }
}
function forest(i,o){
  const f=fitting('FAR-03',i,o),r=rng((o.seed??1725)+i*617),near=i===1||i===3;
  const lines=[
    ['近层高冠，针束与三维锯齿枝骨共用已验 FOR-03 松针。',9,6.4,.691],
    ['远层针林，用两层交错树干留出视差。',17,8.1,-2.823],
    ['高出现场雾带的三组树梢。雾色、雾高均由现场决定。',5,2.91,-1.001],
    ['谷口中央留出缺隙，谷底只接远坡，不表示可行走。',8,6.67,2.382]
  ][i-1];
  return f(lines[0],{base:port(O,Y)},(b,root)=>{
    const n=lines[1],w=lines[2],q=new b.constructor();
    const hill=u=>.35+(i===4?.913*abs2(2*u-1):i===2?.497*(1+cos(4.75*u)):.22*sin(u*5.32+1));
    const fn=(u,v)=>[(u-.5)*w,hill(u)*(1-.77*(v*2-1)**2),1.587*(v-.5)];
    b.grid('leaf',16,4,fn,(u,v)=>.731+.326*sin(PI*v));
    for(const s of [0,1])b.grid('bark',16,1,(u,v)=>lerp(fn(u,s),[(u-.5)*w,0,1.587*(s-.5)],v),.732);
    for(const u of [0,1])b.grid('bark',4,1,(v,t)=>lerp(fn(u,v),[(u-.5)*w,0,1.587*(v-.5)],t),.72);
    for(let j=0;j<n;j++){
      const u=(j+.25+r()*.473)/n,v=.276+(j%2)*.39+r()*.069;
      if(i===4&&Math.abs(u-.5)<.205)continue;
      const [x,y,z]=fn(u,v);
      const h=(i===3?3.46:i===2?1.72:i===4?.913:1.463)*(.66+.684*r());
      pine(b,q,x,y-.05,z,h,(near?.437:.336)*(.69+.792*r()),r()*TAU,near);
    }
    if(q.idx.length)q.mesh(root,'sprays','needle');
  },[i===3?-1.45:0,0,lines[3]]);
}
const abs2=x=>x*x;
export function distance(id,i,o={}){return (id==='FAR-01'?skyline:forest)(i,o)}
