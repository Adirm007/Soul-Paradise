// HME-08 / 10 · 经向磨耗的羊毛地毯和门旁的静物。
import {T,part,bake,group,box,grid,plate,mesh,ball,cyl,turn,rod,ring,cord,stud,prism,thread,
  TAU,PI,max,min,sin,cos,abs,lerp,both,clamp} from './loom.mjs';
export const rugs=[[.948,2.81],[.965,.643],[1.412,1.155],[1.364,1.364]];
function rectangularRug(index) {
  const [w,d]=rugs[index],g=part('HME_08_'+(index+1),{entry:[0,.018,d/2],exit:[0,.018,-d/2]});
  const n=index===2?25:18,m=index===0?42:18;
  const surface=(u,v,top=true)=>{
    const x=u-.5,z=.5-v;
    const lift=.017+.0016*sin(19*u+13*v)+.0014*cos(47*v-14*u)
      +.004*(u===0||u===1||v===0||v===1)-.004*max(0,1-5*abs(x+.054*sin(z*10)));
    return [x*w+.002*sin(37*v+u),top?lift:0,z*d+.0021*cos(35*u+v)];
  };
  grid(g,'rug'+index,n,m,(u,v)=>surface(u,v));
  grid(g,'port',n,m,(u,v)=>surface(u,v,false),{flip:true,gain:.68});
  for(const s of [0,1])for(const along of [0,1]) {
    const edge=t=>along?[s,t]:[t,s],count=along?m:n;
    grid(g,index===1?'lake':'port',count,1,(u,v)=>surface(...edge(u),!!v),{flip:along?!s:!!s,uv:(u,v)=>[u,v*.08]});
    const points=Array.from({length:count+1},(_,i)=>surface(...edge(i/count)));
    cord(g,along?'twine':'hem',points,.0043,count+2,5);
  }
  if(index!==1)for(const s of both) {
    const count=index===0?23:31;
    for(let i=0;i<count;i++){
      const x=w*(.473-.946*i/(count-1)),z=d/2*s,twist=.009*sin(i*3.26+s);
      const end=(index===0?.077:.062)+.008*sin(17*i+3*s);
      const base=[x,.015,z-.005*s],tip=[x+twist,.009,z+s*.025];
      rod(g,i%3?'twine':'port',base,tip,.009,5,.007);
      for(const f of both) {
        const far=[x+twist+f*.009+.006*cos(i*8),.0062,z+s*(end+.004*f)];
        rod(g,i%4===0?'twine':'flax',tip,far,.0052,4,.0043);
      }
    }
  }
  if(index===1)for(const s of both){
    for(const t of both) {
      const a=.426*s,b=.272*t;
      rod(g,'hem',[a,.024,b],[a-.038*s,.024,b],.0045,4);
      rod(g,'hem',[a,.024,b],[a,.024,b-.038*t],.0045,4);
    }
  }
  g.userData.entryAxis=[0,0,1];g.userData.walkable=true;
  return bake(g);
}
export const HME_08_1=()=>rectangularRug(0);
export const HME_08_2=()=>rectangularRug(1);
export const HME_08_3=()=>rectangularRug(2);
export function HME_08_4() {
  const g=part('HME_08_4',{entry:[0,.018,.68],exit:[0,.018,-.68]});
  const r=rugs[3][0]/2;
  cyl(g,'indigo',0,.0085,0,r,r,.017,64);
  mesh(g,new T.CircleGeometry(r,64),'rug3',0,.0178,0).rotation.x=-PI/2;
  for(const [a,id] of [[r-.006,'twine'],[r-.022,'port']])ring(g,id,0,.017,0,a,.007,64,TAU,'y');
  for(let i=0;i<48;i++) {
    const a=i*TAU/48,k=i%4===0?.042:.024;
    rod(g,i%3?'twine':'hem',[r*cos(a),.016,r*sin(a)],[(r+k)*cos(a+.014),.008,(r+k)*sin(a+.014)],.008,5,.005);
  }
  g.userData.entryAxis=[0,0,1];g.userData.walkable=true;
  return bake(g);
}

// 水平围线随高度偏心，靴头、靴筒、翻口和内壁共用同一轮廓。
function last(g,id,rows,n=20,gain=1) {
  const get=(u,[y,rx,rz,z,x=0,wave=0])=>{
    const a=TAU*u;
    return [x+rx*sin(a),y+wave*(.55*sin(2*a)+.45*cos(a)),z+rz*cos(a)];
  };
  grid(g,id,n,rows.length-1,(u,v,i,j)=>get(u,rows[j]),{wrap:true,gain});
  return (idx,u)=>get(u,rows[idx]);
}
function boot(g,s) {
  const shell=group(g,s*.113,0,s*.031,s*.196);
  const sole=last(shell,'pitch',[[.005,.094,.217,.027],[.023,.104,.226,.025],[.046,.105,.225,.026],[.052,.099,.218,.026]]);
  cyl(shell,'pitch',0,.007,.026,.098,.094,.014,20).scale.z=2.31;
  cyl(shell,'fell',0,.016,-.125,.086,.083,.032,14).scale.z=.88;
  const form=last(shell,'hide',[[.046,.099,.218,.026],[.076,.098,.217,.026],[.113,.097,.206,.026],
    [.135,.093,.172,.009],[.147,.088,.124,-.047],[.183,.078,.099,-.079],
    [.212,.083,.102,-.083],[.228,.078,.091,-.082],[.272,.085,.097,-.084,.004*s],
    [.301,.08,.093,-.085],[.366,.092,.109,-.086,.006*s,.018]]);
  last(shell,'fell',[[.335,.094,.107,-.085,0,.013],[.355,.109,.116,-.086,.004*s,.014],
    [.406,.102,.115,-.086,.009*s,.022],[.41,.079,.092,-.086,.009*s,.022],
    [.365,.071,.088,-.085,.007*s,.017],[.201,.056,.068,-.083]],18);
  cyl(shell,'pitch',0,.205,-.083,.069,.064,.022,16,.53);
  cord(shell,'oak',Array.from({length:20},(_,i)=>sole(2,i/20)),.0047,20,5,true);
  cord(shell,'twine',Array.from({length:9},(_,i)=>form(3,(i-4)/24)),.0035,11,5);
  cord(shell,'fell',Array.from({length:9},(_,i)=>form(4,(i-4)/24)),.0038,12);
  for(const k of both) {
    cord(shell,'fell',[[k*.087,.062,-.082],[k*.08,.17,-.093],[k*.081,.25,-.081],[k*.081,.359,-.082]],.005,10);
    for(let i=0;i<4;i++) {
      const y=.181+.041*i,z=i===0?.018:.012;
      stud(shell,k*.036,y,z,.012,'bronze');
      if(i<3)cord(shell,'twine',[[k*.036,y,z+.004],[0,y+.019,.026],[-k*.036,y+.041,.017]],.0041,6,5);
    }
  }
  cord(shell,'twine',[[-.036,.31,.016],[0,.326,.029],[.043,.311,.019],[.056,.268,.033]],.0045,8);
  // 潮湿的泥沿鞋底边缘沾上，集中在脚尖和外踵。
  grid(shell,'mud',42,3,(u,v)=>{
    const a=u*TAU,t=clamp(.36+.26*cos(a)+.39*sin(a*3+s)+.13*cos(5*a)+.19*cos(19*a));
    const y=.018+v*(.019+.052*t),r=(.006+.003*sin(a*23))*(1-v);
    return [(.106+r-.005*v*v)*sin(a),y,.025+(.228+r-.008*v*v)*cos(a)];
  },{wrap:true,gain:(u,v)=>.77+.33*v+.09*sin(34*u)});
  for(const j of [0,1,3,7,12,17,18]) {
    const a=j*TAU/20+.08*s,stain=group(shell,.101*sin(a),.064+.008*sin(j*7),.025+.218*cos(a),Math.atan2(2.1*sin(a),cos(a)));
    ball(stain,'mud',0,0,0,.016+.008*sin(a*3),.012,.004,7);
    if(j%2)ball(stain,'mud',-.011,.012,-.003,.0055,.007,.003,6);
  }
}
export function HME_10_1() {
  const g=part('HME_10_1',{toes:[0,0,.27]});
  for(const s of both)boot(g,s);
  return bake(g);
}

export function HME_10_2() {
  const g=part('HME_10_2',{hook:[0,1.079,.095]},'hook');
  // 空披肩以中点吊挂，两角长短错开，背片折向前侧。
  const back=(u,v)=>{
    const a=2*u-1,f=sin(PI*v),edge=abs(a);
    return [a*(.258-.228*v+.107*f),.185+v*.82-(1-v)*(.174*(1-edge)+.047*a)+.016*sin(7*u)*f,
      .075+.024*cos(a*16+v*3)+.026*f+.019*edge-.012*v];
  };
  grid(g,'shawl',32,16,back);
  for(const s of both){
    const front=(u,v)=>{
      const a=back(s<0?0:1,v),sag=sin(v*PI),top=u*.036*v;
      const x=a[0]*(1-u)+s*(.029+.012*cos(4*v)-.062*s*v)*u;
      const y=a[1]+(.026+s*.083)*u*(1-v)-.197*u*(1-v)+top;
      const z=a[2]+(.044+.049*sag)*sin(PI*u)+.108*u*(1-v*.39)+.017*sin(12*u+4*v)*u;
      return [x,y,z];
    };
    grid(g,'shawl',18,16,front,{flip:s>0,gain:(u,v)=>.92+.081*cos(12*u+v*4)});
    cord(g,'twine',Array.from({length:17},(_,j)=>front(1,j/16)),.005,19);
    for(let i=0;i<7;i++) {
      const [x,y,z]=front(i/7,0);
      rod(g,'twine',[x,y+.003,z],[x+s*.008,y-.028-.013*sin(i),z+.004],.004,4,.0023);
    }
    cord(g,'moss',[front(.08,.9),[s*.082,.943,.174],[s*.075,.979,.13],back(.5,.979)],.023,9);
  }
  ring(g,'hide',0,1.06,.095,.05,.009,14);
  rod(g,'hide',[-.032,1.03,.095],[-.035,.97,.123],.013,6);
  rod(g,'hide',[.032,1.03,.095],[.035,.97,.123],.013,6);
  for(const k of both)rod(g,'hide',[k*.079,.874,.158],[0,.877,.264],.012,6);
  ring(g,'bronze',0,.877,.263,.036,.007);
  plate(g,'brass',0,.877,.268,[[0,.043],[.027,0],[0,-.043],[-.027,0]],.009,.001);
  stud(g,0,.878,.277,.012,'blue');
  return bake(g);
}
export function HME_10_3(){
  const g=part('HME_10_3',{hook:[0,.313,.048]},'hook');
  // 挂置时帽顶朝外，帽檐有前后厚度、起伏和反折。
  ring(g,'hide',0,.298,.048,.031,.0058,14);
  for(const s of both)rod(g,'hide',[s*.019,.274,.048],[s*.022,.255,.099],.006,5);
  const cap=group(g,0,0,.049);cap.rotation.x=PI/2;
  const brim=(u,v,side)=>{
    const r=.138+v*.144,a=TAU*u;
    return [1.08*r*sin(a),.026+v*v*(.031*cos(a*2+.7)+.019*sin(a*3)+.046*sin(a))+.013*side,r*cos(a)];
  };
  for(const s of both)grid(cap,s>0?'lilac':'port',32,5,(u,v)=>brim(u,v,s),{flip:s<0,wrap:true});
  grid(cap,'port',32,1,(u,v)=>brim(u,1,v*2-1),{wrap:true});
  cord(cap,'twine',Array.from({length:32},(_,j)=>brim(j/32,1,.5)),.005,36,5,true);
  last(cap,'lilac',[[.016,.148,.155,0],[.07,.165,.169,0],[.164,.145,.146,.003,-.014,.014],
    [.202,.138,.13,0,-.023,.014],[.221,.106,.098,0,-.031,.012],[.216,.085,.078,0,-.028,.019],
    [.204,.039,.029,-.001,-.027,.007],[.201,.003,.002,-.001,-.022]],24);
  cyl(cap,'lilac',-.022,.2,-.001,.005,.012,.003);
  last(cap,'fell',[[.048,.167,.168,0],[.101,.169,.172,0,0,.018]],24);
  cord(cap,'bronze',Array.from({length:24},(_,i)=>[.169*sin(i*TAU/24),.099+.01*cos(i*TAU/24),.172*cos(i*TAU/24)]),.004,27,5,true);
  const pin=group(cap,.117,.118,-.132,2.38);pin.rotation.order='YXZ';pin.rotation.x=-.64;
  ring(pin,'brass',0,0,0,.033,.006);
  ring(pin,'hem',0,0,.005,.024,.003);
  stud(pin,0,0,.002,.024,'wax');
  // 斜插的两片压制铜叶
  for(const k of both) {
    const leaf=group(pin,.005,.034,.005);
    leaf.rotation.z=.42*k+.56;
    plate(leaf,'bronze',0,0,0,[[0,-.014],[-.018,.047],[-.008,.089],[0,.114],[.014,.062],[.019,.032]],.004);
    rod(leaf,'brass',[0,-.02,.005],[0,.091,.005],.0025,4);
  }
  return bake(g);
}
function buckle(g,x,y,z,w=.057,h=.044) {
  const u=w/2,v=h/2;
  for(const s of both){
    rod(g,'brass',[x+s*u,y-v,z],[x+s*u,y+v,z],.0048,6);
    rod(g,'brass',[x-u,y+s*v,z],[x+u,y+s*v,z],.0048,6);
  }
  rod(g,'brass',[x,y-v,z],[x+.003,y+.005,z+.008],.0039,5);
}
export function HME_10_4(){
  const g=part('HME_10_4',{hook:[0,.774,.092]},'hook');
  const profile=[[.037,.19,.064,.11],[.051,.236,.094,.113],[.156,.26,.104,.116],
    [.294,.246,.097,.113],[.349,.226,.068,.094],[.354,.209,.019,.091]];
  // 软皮龟背包体，两侧装折叠风琴褶
  grid(g,'hide',28,5,(u,v,i,j)=>{
    const [y,w,d,z]=profile[j],a=TAU*u;
    const curve=n=>Math.sign(n)*abs(n)**.46;
    return [curve(sin(a))*w,y+.007*sin(a*3),z+curve(cos(a))*d];
  },{wrap:true});
  box(g,'fell',0,.049,.109,.409,.041,.149,.019);
  for(const s of both) {
    const side=group(g,s*.224,.186,.116,s*PI/2);
    prism(side,'fell',0,0,.01,.149,.247,.027,.026,.004);
    cord(side,'nut',[[-.052,-.112,.026],[.009,-.075,.033],[-.023,.063,.033],[.057,.121,.025]],.008,10);
    ring(g,'bronze',s*.238,.329,.093,.038,.0069,12,TAU,'x');
    rod(g,'hide',[s*.219,.246,.107],[s*.239,.325,.107],.017,6);
    stud(g,s*.228,.277,.14,.012);
  }
  const flap=(u,v)=>{
    const x=(u-.5)*.475,b=abs(2*u-1);
    const y=.362-.195*v+.021*sin(v*PI)+.045*b**4*v;
    return [x,y,.082+.151*(1-(1-min(1,v*2.6))**3)-.021*b**3+.004*cos(4*u)];
  };
  grid(g,'hide',18,10,flap,{flip:true,gain:1.18});
  cord(g,'fell',Array.from({length:19},(_,i)=>flap(i/18,1)),.009,20,6);
  for(let i=0;i<22;i++) {
    const point=t=>{const [x,y,z]=flap((i+t)/22,.935);return [x,y,z+.004]};
    rod(g,'twine',point(.1),point(.7),.0024,4);
  }
  for(const s of both) {
    const x=s*.146;
    prism(g,'fell',x,.183,.229,.045,.198,.012,.013,.003);
    buckle(g,x,.159,.243);
    for(let j=0;j<2;j++)stud(g,x,.105+j*.022,.236,.004,'nut');
    stud(g,x,.257,.236,.007);
  }
  plate(g,'bronze',0,.213,.244,[[0,.036],[.047,0],[0,-.036],[-.047,0]],.007,.001);
  stud(g,0,.213,.25,.014,'brass');
  const handle=u=>[-.238*cos(PI*u),.338+.448*sin(PI*u)**.82,.095+.01*sin(2*PI*u)];
  grid(g,'hide',28,1,(u,v)=>{
    const [x,y,z]=handle(u);
    return [x+(v-.5)*.038*cos(PI*u),y-(v-.5)*.039*sin(PI*u),z];
  });
  for(const s of both) {
    const pts=Array.from({length:29},(_,i)=>{
      const [x,y,z]=handle(i/28);
      return [x+s*.019*cos(PI*i/28),y-s*.019*sin(PI*i/28),z];
    });
    cord(g,'fell',pts,.0049,30,5);
  }
  return bake(g);
}
export function hang(parent,item,hook=[0,1.6,.116]) {
  const anchor=item.userData.anchors.hook;
  if(!anchor)throw Error('该部件没有背挂点');
  parent.add(item);
  item.position.set(...hook).sub(new T.Vector3(...anchor).applyQuaternion(item.quaternion));
  return item;
}
