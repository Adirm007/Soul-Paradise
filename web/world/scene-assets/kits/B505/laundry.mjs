// MRK-01。绳在两个悬点之间受两块布的重量，衣物和夹子取同一条曲线。
import {Build,add,clamp,piece,points,circle,TAU,S,tone} from './geom.mjs';
const {abs,sin,cos,PI}=Math;
export const wire=x=>{
  const t=x/.412;
  const drop=.067*(1-t*t)+.038*(1-abs(t));
  return [x,1.627-drop,-.061+.008*cos(t*PI*.5)];
};
export function MRK_01_1(){
  return piece('MRK_01_1',{foot:[0,0,0],line:[wire(-.412),wire(0),wire(.412)],basin:[0,0,.099],front:[0,0,1]},b=>{
    for(const s of S){
      const x=s*.412;
      b.beam('oak',[x,.091,-.365],[x,.091,.323],.127,.116,.69,{bevel:.019});
      for(const z of [-.294,.249]){
        b.box('rock',[x,.029,z],[.151,.058,.14],.85);
        b.box('iron',[x,.103,z],[.134,.115,.046],1.12);
        b.beam('oak',[x,.148,z],[x,.44,-.065],.057,.064,.86,{face:[1,0,0]});
        b.rod('copper',[x,.149,z],[x,.169,z],.014,1.24,7);
      }
      b.beam('oak',[x,.126,-.063],[x,1.716,-.063],.087,.096,.7);
      b.box('iron',[x,.19,-.063],[.105,.135,.108],.97);
      for(const y of [.135,.251,1.498,1.694]){
        b.box(y===1.498?'iron':'bronze',[x,y,-.063],[.113,.021,.117],1.31);
      }
      for(const y of [.195,.403,1.516]){
        b.rod('copper',[x,y,-.022],[x,y,.001],.015,1.4,6);
      }
      b.turn('oak',[x,1.704,-.063],[[0,.078],[.03,.078],[.052,.045],[.097,.035]],8,.92);
      b.turn('bronze',[x,1.793,-.063],[[0,.043],[.012,.052],[.024,.038],[.067,.007]],8,1.63);
      for(let i=0;i<4;i++)b.loop('twine',[x,1.589+i*.021,-.063],.063,.065,.011,1.13,'y',12,5);
      b.path('twine',[[x,1.655,-.006],[x-s*.041,1.626,.009],[x-s*.042,1.566,.011],[x-s*.006,1.537,.014],[x+s*.025,1.419,.009],[x+s*.023,1.38,.033]],.009,1,6);
      b.orb('twine',[x+s*.024,1.42,.012],[.018,.02,.016],.91,7,4);
    }
    b.beam('oak',[-.407,.214,-.21],[.407,.214,-.21],.065,.071,.65);
    for(const s of S)b.beam('oak',[s*.407,.182,-.211],[s*.407,.186,-.057],.076,.071,.76);
    b.path('twine',points(32,u=>wire(.824*u-.412)),.012,(i,j)=>.84+.26*((i+j)%2),8);
  });
}
const towelX=u=>-.352+.32*u;
export function towel(u,v,back=false){
  const x=towelX(u),[_,y,z]=wire(x);
  const frill=.013*sin(u*PI*5+v*.91)+.007*sin(u*PI*11-v*2.55);
  const hem=.026*sin(PI*u*1.7)+.006*cos(u*TAU*3);
  const high=back?.584:.82;
  return [x+v*(.012*sin(u*TAU+v*2)-.009),y-.003-v*(high+hem),
    z+(back?-1:1)*(.021+v*.041+frill*(.14+.86*sin(v*1.9)))+v*.021];
}
export const dripSites=[[.48,.022],[.72,.073],[.74,.213],[.45,.304]];
export function MRK_01_2(){
  return piece('MRK_01_2',{rail:[wire(-.352),wire(-.032)],hem:[towel(.2,1),towel(.76,1)]},(b,root)=>{
    for(const back of [true,false]){
      const cloth=new Build();
      cloth.grid('towel',18,12,(u,v)=>towel(u,v,back),(u,v)=>.88+.09*cos(PI*u*5+v)+.06*sin(v*PI),
        {flip:back,st:(u,v)=>[back?1-u:u,back?.29+.71*v:v]});
      cloth.mesh(root,back?'fold.return':'fold.front','thin');
    }
    b.grid('ivory',18,6,(u,v)=>{
      const [x,y,z]=wire(towelX(u));
      return [x,y-.003+.022*sin(v*PI),z+.021*cos(v*PI)+.14*(.013*sin(u*PI*5)+.007*sin(u*PI*11))];
    },.95);
    for(let i=0;i<16;i++){
      const p=towel((i+.5)/16,1);
      const k=.024+.012*sin(i*14);
      b.path(i%4?'flax':'twine',[add(p,[0,.008,0]),p,add(p,[.003,-k,.002])],.0037,.79,4);
    }
    // 冷色水珠为可撤层，不附光、不占格。
    const drops=new Build();
    for(const [u,h] of dripSites){
      const [x,y,z]=towel(u,1);
      drops.turn('sea',[x,y-h,z],[[0,0],[.005,.009],[.013,.012],[.023,.008],[.042,0]],7,[1.29,1.64,1.75],{cap:false});
    }
    drops.mesh(root,'drops','drops');
  });
}
const shirtX=u=>.18+(u-.5)*.234;
function shirt(u,v,back=false){
  const x=shirtX(u),[_,y,z]=wire(x),s=u*2-1;
  const fold=sin(u*22.8+v*2.3)*.01+sin(u*12+v*1.6)*.01;
  const width=1+v*.2-.105*sin(v*PI);
  const neck=clamp(1-abs(s)*2.6)*(back?.02:.062);
  const top=abs(s)*.016+.034*sin(u*PI)+neck;
  return [.18+(x-.18)*width+.014*sin(v*PI)-v*.009,
    y-.681*v-.014*sin(u*6.1+v*3)*v-top*(1-v),
    z+(back?-1:1)*(.018+.026*v+.015*sin(PI*u)+fold*(.27+.71*v))+.016*v];
}
function peg(b,p,ang) {
  b.local(p,[0,0,ang],()=>{
    for(const s of S)b.local([0,.008,s*.023],[s*.09,0,0],()=>{
      b.beam('oak',[0,-.042,0],[0,.063,0],.025,.017,1.75,{bevel:.004});
    });
    b.loop('iron',[0,.017,0],.021,.021,.004,1.45,'x',8,5);
    b.rod('copper',[0,.018,-.033],[0,.018,.033],.008,1.52,7);
  });
}
export function MRK_01_3(){
  return piece('MRK_01_3',{pins:[wire(.071),wire(.289)],hem:[shirt(0,1),shirt(1,1)]},(b,root)=>{
    for(const back of [true,false]){
      const body=new Build();
      body.grid('smock',20,14,(u,v)=>shirt(u,v,back),(u,v)=>.89+.097*sin(u*23+v*2),
        {flip:back,st:(u,v)=>back?[.12+u*.19,.32+v*.68]:[u,v]});
      body.mesh(root,back?'tunic.back':'tunic.front','thin');
    }
    for(const s of S){
      const edge=s<0?0:1;
      b.grid('lake',4,12,(u,v)=>{
        const a=shirt(edge,v,true),q=shirt(edge,v);
        return [a[0]+s*.009*sin(u*PI),a[1],a[2]+(q[2]-a[2])*u];
      },.97);
      b.grid('lake',5,4,(u,v)=>{
        const t=s<0?.33*u:1-.33*u;
        const a=shirt(t,0),d=shirt(t,0,true);
        return [a[0],a[1]+(d[1]-a[1])*v,a[2]+(d[2]-a[2])*v];
      },1.23);
      b.grid('cuff',12,7,(u,v)=>{
        const a=u*TAU,r=.051-.021*v;
        const [x,y,z]=wire(s<0?.084:.276);
        return [x+s*(.012+.052*v+r*cos(a)),y-.061-.233*v+r*.36*cos(a),z+.007+r*sin(a)+v*.009];
      },(u,v)=>1.06-.13*v+.058*cos(TAU*3*u));
      b.path('hem',points(9,t=>shirt(.5+s*(.188+(.003-.188)*t),0)),.0052,1,4);
      peg(b,wire(.18+s*.109),s*.11);
    }
    for(let i=0;i<3;i++){
      const y=1.396-i*.033;
      b.path('twine',[[.159,y,.005],[.187,y-.008,.014],[.207,y-.023,.005]],.0042,1.17,4);
      b.path('twine',[[.158,y-.022,.006],[.183,y-.014,.016],[.209,y,.004]],.004,1.13,4);
    }
  });
}
export function MRK_01_4(){
  const z=.099;
  return piece('MRK_01_4',{base:[0,0,z],rim:[0,.272,z],water:[0,.213,z]},(b,root)=>{
    b.turn('oak',[0,0,z],[[0,.236],[.027,.241]],16,.61,{scale:[1.11,.92]});
    const n=18;
    const stave=(i,d,y,r)=>{const a=TAU*(i+d)/n;return [1.11*r*cos(a),y,z+.92*r*sin(a)]};
    for(let i=0;i<n;i++){
      const k=.271+.005*sin(i*2)+(i===0||i===9?.046:0),c=.72+.22*cos(i*13.42);
      const a=stave(i,-.487,.012,.232),d=stave(i,.487,.012,.232),e=stave(i,.487,k,.282),f=stave(i,-.487,k,.282);
      const q=stave(i,-.487,k,.258),r=stave(i,.487,k,.258);
      const u=stave(i,-.487,.02,.215),v=stave(i,.487,.02,.215);
      const st=[[.11,.137],[.11,.227],[.225,.227],[.225,.137]].map(([x,y])=>[x+.05*(i%11),y+.105*(i%5)]);
      b.face('oak',[a,d,e,f],c,st);
      b.face('oak',[q,r,v,u],c*.67,st);
      b.face('end',[f,e,r,q],c*1.27,undefined,[0,1,0]);
      b.face('oak',[a,f,q,u],c*.36,st);b.face('oak',[d,e,r,v],c*.36,st);
    }
    for(const y of [.06,.218]){
      const r=.242+.191*y;
      b.turn('iron',[0,y,z],[[-.014,r-.008],[-.011,r+.001],[.011,r+.006],[.014,r-.002]],18,1.02,{cap:false,scale:[1.11,.92],angle:PI/n});
      for(let i=0;i<6;i++){
        const a=i*TAU/6+PI/6;
        b.orb('copper',[(r+.003)*1.11*cos(a),y,z+(r+.003)*.92*sin(a)],[.009,.009,.009],1.4,6,3);
      }
    }
    for(const s of S)b.loop('bronze',[.311*s,.241,z],.047,.046,.009,1.55,'x',12,5);
    const water=new Build();
    const rim=circle(18,a=>[.271*cos(a),.213,z+.225*sin(a)]);
    const st=circle(18,a=>[.5+.5*cos(a),.5+.5*sin(a)]);
    water.face('sea',rim,1.24,st,[0,1,0]);
    for(const r of [.027,.064,.086]){
      water.path('sea',points(16,u=>[-.128+r*cos(u*5.2),.214,.024+r*.85*sin(u*5.2)]),.0019,2.06,4);
    }
    water.mesh(root,'water');
  });
}
