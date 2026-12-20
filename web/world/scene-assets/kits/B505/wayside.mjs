import {Build,group,piece,rng,clamp,TAU,S,add,mul,lerp,tone,points,circle} from './geom.mjs';
import {cap,cliff,rock,vein,scrap,rim} from './stones.mjs';
const {PI,sin,cos,abs,max,min,sqrt,pow,atan2}=Math;

export const crown=.919,capPoint=[.008,1.04,.402];
export function MRK_04_1(){
  return piece('MRK_04_1',{foot:[0,0,0],front:[0,0,1],bed:[.008,crown,0]},b=>{
    const courses=[
      ['schist',[-.029,0,-.034],[.395,.245,.362],12,1.03,11],
      ['travertine',[.025,.245,-.031],[.382,.159,.297],56,.89,9],
      ['rock',[-.042,.404,.012],[.298,.224,.244],45,1.26,10],
      ['marl',[.014,.628,.004],[.265,.122,.209],68,1.14,8],
      ['schist',[.008,.75,-.041],[.198,.169,.165],85,1.26,9],
    ];
    for(const [tex,p,r,seed,c,n] of courses){
      const rings=rock(b,tex,p,r,seed,c,n);
      const side=rings[2].reduce((j,v,i,row)=>v[2]>row[j][2]?i:j,0);
      const j=(side+1)%n;
      if(tex!=='marl')vein(b,[rings[1][side],rings[2][side],rings[2][j]],seed,7,'travertine',1.55);
    }
    rock(b,'marl',[.294,0,.214],[.152,.161,.137],53,.91,8);
    rock(b,'rock',[.292,.161,.206],[.097,.084,.101],71,1.29,7);
    rock(b,'schist',[-.264,0,.268],[.153,.091,.119],49,1.07,7);
    for(let i=0;i<7;i++){
      const a=TAU*(i+.12)/7;
      scrap(b,i%2?'travertine':'rock',[.397*cos(a),0,.373*sin(a)], [.052,.036+.039*sin(3*i)**2,.064],28+i,.84);
    }
  });
}
const capOutline=[[-.109,-.325],[.112,-.321],[.118,-.042],[.234,-.028],[.198,.084],[.053,.351],[.008,.402],[-.057,.361],[-.218,.046],[-.234,-.024],[-.103,-.049]];
function capstone(coef,y,dy){
  return capOutline.map(([x,z],i)=>[x*coef,y+dy*(.2*cos(i*4.11)+.34*sin(i*8.7)),z*coef]);
}
export function MRK_04_2(){
  return piece('MRK_04_2',{base:[.008,crown,0],tip:capPoint,direction:[0,0,1],tie:[0,1.031,-.181]},b=>{
    const rings=[capstone(.88,crown,0),capstone(1,.947,.017),capstone(.98,1.012,.037),capstone(.84,1.049,.007)];
    cliff(b,'travertine',rings,{c:(i,k)=>[1,.89,1.15,1.55][k],height:.8,y0:.586,seed:17});
    cap(b,'rock',rings[0],[0,crown,0],.47,.81,.97,false);
    cap(b,'travertine',rings[3],[0,1.067,.016],.47,.81,1.27);
    // 不是文字指示牌，削出的方向与残存赭色条带一致。
    for(const s of S){
      b.face('ochre',[[s*.163,1.054,.006],[s*.114,1.06,.006],[s*.005,1.063,.21],[s*.009,1.062,.252]],.82,undefined,[0,1,0]);
    }
    rock(b,'rock',[.001,1.067,.008],[.093,.091,.082],81,1.04,8);
  });
}
function ribbon(u,v){
  const x=.152+.179*sin(min(1,v/.43)*PI*.5)+.017*sin(10*v);
  const y=1.004-v*(.514+.077*abs(2*u-1))+.017*sin(u*4);
  return [x+(u-.5)*.076+.009*sin(6*u+v*11),y,-.171+.464*v+.037*cos(v*6+u*1.6)];
}
export function MRK_04_3(){
  return piece('MRK_04_3',{wrap:[0,.994,-.181],knot:[.152,1,-.17],tip:ribbon(.5,1)},b=>{
    for(let i=0;i<3;i++){
      const z=-.212+.024*i;
      b.path('cord',[[-.082,.916,z],[-.118,.942,z],[-.12,1.009,z],[-.087,1.057,z],[0,1.066,z],[.096,1.053,z],[.121,1.009,z],[.121,.943,z],[.084,.916,z]],.013,1.35,6,true);
    }
    b.orb('rose',[.134,1.006,-.174],[.047,.039,.05],1.3,9,5);
    b.grid('pennant',6,20,ribbon,(u,v)=>1.29+.16*cos(7*u+v*12));
    for(const u of [0,1])b.path('hem',points(18,v=>ribbon(u,v)),.0033,1.1,4);
    b.loop('bronze',[.172,.964,-.143],.052,.058,.0096,1.65,'x',14,6);
    // 断开的短带向背面飘，转向时仍能区分箭头和带尾。
    b.grid('pennant',4,10,(u,v)=>[.121+.19*v+.049*sin(v*4)+.036*u,1-.203*v+.033*sin(4*v)+u*.046,-.191-.19*v+.02*u],1.11);
  });
}

// MRK-05。风从 -X 吹向 +X。迎风面有两道被掏空的凹槽，背面保留棱状岩片。
const outline=[[-1,-.24],[-.8,-.73],[-.23,-.94],[.58,-.76],[.91,-.35],[1,.07],[.73,.64],[.37,.82],[-.14,.98],[-.72,.83],[-1,.41]];
const spireCourses=[
  [0,-.045,.337,.271,0],[.16,-.047,.374,.317,0],[.38,-.066,.317,.272,.017],
  [.625,-.037,.278,.235,.03],[.79,-.014,.233,.207,.098],[.898,.006,.237,.207,.041],
  [.931,-.003,.252,.227,.013],[1.024,-.005,.247,.221,.016],[1.29,.027,.227,.198,.058],
  [1.442,.06,.203,.159,.09],[1.552,.089,.192,.152,.098],[1.606,.086,.2,.178,.017],
  [1.708,.091,.197,.167,.008],[1.892,.137,.139,.124,.006],[2.09,.183,.09,.086,0],[2.164,.211,.039,.05,0]
];
export function spireShape(){
  const R=rng(509);
  return spireCourses.map(([h,x,w,d,erosion],k)=>outline.map(([a,e],i)=>{
    const lift=k===0?0:(a*.077+e*.041)*min(1,k/2)+(R()-.5)*(a<0?.025:.055);
    const step=(a>.35?(R()-.5)*.039:0)*(k===15?.3:1);
    return [x+a*w+max(0,-a)*erosion+step,h+lift,-.052+e*d+.009*sin(k*1.17+i*1.4)];
  }));
}
function splinter(b,base,h,w,d,k,tex='schist'){
  const R=rng(k);
  const levels=[[0,1],[.25,1.04],[.65,.87],[.91,.54],[1,.23]];
  const ring=levels.map(([v,r])=>circle(7,(a,i)=>[
    base[0]+v*v*h*.132+cos(a)*w*r,
    base[1]+v*h*(.91+.08*R()+.064*cos(a)),
    base[2]+d*sin(a)*r+.022*v*sin(i)
  ],.34));
  cliff(b,tex,ring,{c:(i,j)=>.75+j*.129,seed:k,height:1.6,y0:-.24});
  cap(b,tex,ring[0],base,w*2,d*2,.74,false);
  cap(b,'travertine',ring[4],add(base,[.132*h,h,0]),w,d,1.12);
}
export function MRK_05_1(){
  const rings=spireShape();
  return piece('MRK_05_1',{foot:[0,0,0],front:[0,0,1],wind:[1,0,0],notches:[rings[4][0],rings[9][0]]},b=>{
    const n=outline.length;
    for(let k=1;k<rings.length;k++){
      for(let i=0;i<n;i++){
        const j=(i+1)%n,v=[rings[k-1][i],rings[k][i],rings[k][j],rings[k-1][j]];
        const uv=[[i/n,0],[i/n,0],[(i+1)/n,0],[(i+1)/n,0]].map(([u],p)=>[u,clamp(1-v[p][1]/2.3)]);
        const wind=outline[i][0]<-.18;
        const texture=k===1?'schist':k===6||k===11?'travertine':i>=4&&i<=5?'schist':'marl';
        const c=(.82+.12*(i%3))*(wind?1.15:.91)*(k===5||k===10?.56:k===11||k===6?1.19:1);
        b.face(texture,v,c,uv);
        if(wind&&(k===2||k===7||k===12))vein(b,v.slice(0,3),46+i+k,9,'travertine',1.65);
      }
    }
    cap(b,'schist',rings[0],[-.045,0,-.052],.74,.69,1,false);
    cap(b,'travertine',rings.at(-1),[.211,2.241,-.052],.22,.24,1.2);
    splinter(b,[.243,0,.038],1.16,.098,.138,79);
    splinter(b,[-.245,0,-.192],.714,.139,.103,84,'marl');
    splinter(b,[.089,0,.184],.594,.131,.106,97);
    splinter(b,[.268,0,-.231],.803,.071,.082,52,'marl');
  });
}
export function MRK_05_2(){
  return piece('MRK_05_2',{foot:[0,0,0],wind:[1,0,0]},b=>{
    const R=rng(704);
    for(let i=0;i<24;i++){
      const a=TAU*(i+.28)/24,r=.334+.083*R();
      const p=[r*cos(a),0,r*sin(a)-.012];
      const size=.048+.079*R();
      if(i%4===0)rock(b,i%3?'marl':'rock',p,[size,.09+R()*.126,size*.8],34+i,.91,7);
      else scrap(b,['schist','travertine','marl'][i%3],p,[size*.63,size*(.48+R()),size*.42],605+i,.92);
    }
  });
}
export const meadow=[[-.427,.122,.34],[-.255,.34,.282],[-.048,.391,.258],[.151,.299,.202],[-.419,-.228,.245],[.114,-.359,.231]];
export function grassBlade(t,i,k){
  const [x,z,s]=meadow[k],r=rng(549+k*379+i*27);
  const lean=s*(.67+r()*.55),h=s*(.62+.77*r());
  const drift=(r()-.5)*.126;
  return [x+r()*.053+lean*(.25*t+.75*t*t),h*(t+.224*sin(PI*t)),z+(r()-.5)*.083+drift*t];
}
export function MRK_05_3(){
  return piece('MRK_05_3',{wind:[1,0,0],roots:meadow.map(([x,z])=>[x,0,z])},b=>{
    for(let k=0;k<meadow.length;k++)for(let i=0;i<16;i++){
      const a=i*2.41,d=(.014+.017*abs(sin(i*34)));
      const blade=(u,v)=>{
        const t=1-v;
        const p=grassBlade(t,i,k);
        const size=d*(u-.5)*(.08+.92*v);
        return add(p,[size*cos(a),-size*.56*t,size*sin(a)]);
      };
      b.grid('rush',1,4,blade,(u,v)=>tone([1.36,1.22,.92],(.66+.087*(i%5))*(1.41-v*.77)));
      if(i%4===1){
        const p=grassBlade(.93,i,k);
        b.path('rush',[p,grassBlade(1,i,k),add(grassBlade(1,i,k),[.024,.003,.002])],v=>.004+.0049*sin(v*PI),1.39,4);
      }
    }
  });
}
