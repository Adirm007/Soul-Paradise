import * as T from './three.module.js';
import { box, group, orb, cylinder, lathe, rod, ring, torus, rock, shade, glow, surface, point, batch, random } from './materials.js';
import { brass, gilt, iron, cream, bark, walnut, oak, bowl, bottle, barrel, basket, books } from './models.js';
import { beam, plume, dust, waver } from './atmosphere.js';

const tau=2*Math.PI, sides=[-1,1];
const rim='#e8b670', pewter='#b5b1a5';
const bronze=()=>surface(4,'#ffcfaa',.36);

// 壶中流动的魂光固定在玻璃的局部坐标。瓶颈、提环和护带是各自独立的几何。
const glass=new T.ShaderMaterial({
  vertexShader:`
    varying vec3 vP;
    varying vec3 vN;
    void main() {
      vP=position; vN=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  uniforms:{ time:{value:0} },
  fragmentShader:`
    varying vec3 vP;
    varying vec3 vN;
    uniform float time;
    float swirl(vec3 p) {
      float f=0.;
      for (int i=0; i<4; ++i) {
        p+=cos(p.yzx*1.13+time*.38)*.75;
        f+=sin(p.z+p.x+sin(p.y))*.38;
        p=p.yzx*1.75;
      }
      return f;
    }
    void main() {
      vec3 n=normalize(vN);
      float fresnel=pow(1.-max(n.z,0.),3.);
      float vein=pow(max(.0,1.-abs(swirl(vP*8.))),8.);
      float center=exp(-4.7*length(vP-vec3(.025,.22,.204)));
      vec3 core=mix(vec3(.005,.11,.155),vec3(.0,.87,.87),center*1.78);
      core+=vec3(.18,.49,.48)*(vein*center*2.+fresnel);
      core+=vec3(.9,.84,.64)*pow(max(dot(n,normalize(vec3(.47,.52,.71))),0.),65.);
      core+=vec3(.42,.95,1.)*pow(max(dot(n,normalize(vec3(-.72,.37,.6))),0.),80.);
      gl_FragColor=vec4(core,1.);
      #include <colorspace_fragment>
    }`,
});
function flask(p) {
  shade(p,0,0,1,.83);
  lathe(p,glass,0,0,0,[[.001,.017],[.21,.017],[.291,.064],[.356,.174],[.365,.285],[.334,.401],[.26,.51],[.137,.635],[.097,.717],[.097,.893]]);
  p.userData.motion=t=>glass.uniforms.time.value=t;
  for (const [h,r,w] of [[.041,.27,.023],[.077,.304,.013],[.716,.116,.026],[.763,.114,.013],[.889,.127,.031]])
    ring(p,rim,0,h,0,r,w);
  cylinder(p,bronze(),0,.814,0,.126,.123,.157,'metal',32);
  cylinder(p,oak,0,.969,0,.105,.084,.133,'wood');
  torus(p,brass,-.221,.672,0,.188,.024).scale.x*=.81;
  for(let j=0;j<4;j++) ring(p,'#ffdc7d',0,.788+.026*j,0,.126,.006);
  const sash=group(p,0,.302,0,.13);
  sash.rotation.z=.631;
  const strap=lathe(sash,walnut,0,0,0,[[.37,-.035],[.37,.035]],'wood',48);
  strap.scale.x=.91;
  for(const s of sides) ring(sash,brass,0,.034*s,0,.371,.005).scale.x*=.91;
  for(let i=-4;i<=5;i++) {
    const a=i*.292;
    orb(sash,brass,Math.sin(a)*.339,0,Math.cos(a)*.371,.011,.011,.011,'metal');
  }
  box(sash,rim,0,0,.369,.136,.12,.018,'metal');
  box(sash,bark,0,0,.382,.106,.086,.015);
  box(sash,brass,.023,0,.399,.057,.012,.013,'metal');
  glow(p,0,.224,.371,.71,'#37ffff',.31);
  point(p,0,.122,.249,.54,1.16,0x32ffe8);
}
function stockpot(p) {
  const rng=random(71);
  shade(p,0,0,2.45,1.98);
  cylinder(p,'#451d14',0,.076,0,.619,.676,.153,'stone',14);
  for(let j=0;j<14;j++) {
    const fire=group(p,0,0,0,(j+.5)*tau/14);
    if (j>0 && j<13) box(fire,j%3?'#6f5850':'#675851',0,.148,.647,.288,.292,.146,'stone').rotation.x=-.156;
    else {
      for(let k=-1;k<=1;k++) rock(fire,k===0?'#ffe473':'#f24c1d',k*.091,.103,.615,.06,.047,.074,'lit');
      glow(fire,0,.139,.675,.48,'#ff6b15',.68);
    }
  }
  ring(p,iron,0,.292,0,.619,.047);
  lathe(p,bronze(),0,.278,0,[[.001,.005],[.414,.001],[.54,.033],[.617,.091],[.674,.197],[.701,.358],
    [.691,.502],[.668,.592],[.691,.624],[.7,.65],[.66,.65],[.639,.58],[.657,.412],[.004,.382]],'metal',56);
  for (const [h,r,w] of [[.371,.613,.014],[.82,.683,.014],[.898,.691,.013],[.935,.694,.023]]) ring(p,rim,0,h,0,r,w);
  for (const s of sides) {
    const ear=torus(p,brass,.753*s,.791,0,.137,.035);
    ear.scale.x*=.89;
    orb(p,brass,.681*s,.681,0,.065,.072,.091,'metal');
  }
  for (let i=0;i<24;i++) {
    const a=i*tau/24;
    orb(p,brass,.683*Math.sin(a),.768,.683*Math.cos(a),.015,.018,.015,'metal');
  }
  const broth=group(p,0,.864,0);
  cylinder(broth,'#b76221',0,0,0,.651,.646,.034,'glaze',48);
  ring(broth,'#dc9142',0,.016,0,.615,.011,'glaze');
  for(let i=0;i<67;i++) {
    const a=rng()*tau,r=Math.sqrt(rng())*.572;
    const size=.011+rng()*.025;
    const color=['#fdab38','#5b7936','#f1da85','#83ad47','#dd732d'][i%5];
    orb(broth,color,Math.sin(a)*r,.014,Math.cos(a)*r,size*1.51,size*.55,size,'glaze').rotation.y=rng()*4;
  }
  for (let j=0;j<5;j++) {
    const a=j*1.63;
    ring(broth,'#e0b459',Math.sin(a)*.431,.02,Math.cos(a)*.431,.052,.005,'glaze');
  }
  rod(p,oak,[.256,.815,.000],[.603,1.365,-.225],.056,'wood');
  orb(p,oak,.588,1.344,-.219,.057,.112,.042,'wood').rotation.z=-.583;
  torus(p,brass,.614,1.38,-.18,.024,.008);
  plume(p,-.074,.905,0,1.17,'#fff0d4',.177,14);
  waver(point(p,0,.134,.707,.88,1.45,0xff5f16),.13);
}
function tableLamp(p) {
  shade(p,0,0,1,.87);
  for(const y of [.061,.803]) {
    cylinder(p,bronze(),0,y,0,.288,.325,.062,'metal',10);
    ring(p,gilt,0,y+.033,0,.288,.014);
    ring(p,rim,0,y-.032,0,.316,.016);
  }
  cylinder(p,brass,0,.142,0,.253,.289,.109,'metal',10);
  cylinder(p,'#ffb443',0,.483,0,.221,.219,.566,'lit',10);
  cylinder(p,bronze(),0,.906,0,.137,.303,.153,'metal',10);
  for (let j=0;j<10;j++) {
    const bar=group(p,0,0,0,j*tau/10);
    box(bar,brass,0,.475,.25,.027,.648,.028,'metal');
    for (const s of sides) rod(bar,brass,[0,.631,.249],[s*.074,.714,.227],.018,'metal');
    box(bar,brass,0,.301,.251,.058,.058,.031,'metal').rotation.z=.785;
    orb(bar,gilt,0,.829,.31,.016,.016,.014,'metal');
    rod(bar,brass,[0,.843,.297],[0,.985,.142],.014,'metal');
  }
  for(const y of [.201,.233,.746,.781]) ring(p,brass,0,y,0,.247,.012);
  ring(p,brass,0,.987,0,.154,.017);
  cylinder(p,brass,0,1.037,0,.058,.12,.105,'metal');
  torus(p,brass,0,1.214,0,.147,.021);
  glow(p,0,.463,.256,1.66,'#ffa42e',.93);
  glow(p,0,.457,.25,.72,'#ffe686',.65);
  waver(point(p,-.21,.52,.26,1.89,2.82,0xffa33a));
}
function pastry(p) {
  const rand=random(18);
  shade(p,0,0,1.63,1.49);
  lathe(p,pewter,0,.01,0,[[.001,.0],[.38,0],[.568,.085],[.579,.119],[.452,.072],[.304,.041],[.001,.041]],'metal',48);
  for(const r of [.45,.514,.57]) ring(p,brass,0,.09+(r-.5)*.46,0,r,.008);
  for(let j=0;j<36;j++){
    const a=tau*j/36;
    orb(p,pewter,Math.sin(a)*.562,.105,Math.cos(a)*.562,.035,.019,.035,'metal');
  }
  for (const [x,z,s] of [[-.187,.039,1.02],[.179,-.075,.95],[.118,.232,.76]]) {
    const cake=group(p,x,.052,z);
    cake.scale.setScalar(s);
    cylinder(cake,'#994a1d',0,.119,0,.119,.167,.232,'glaze');
    for (let j=0;j<12;j++) {
      const rib=group(cake,0,0,0,j*tau/12);
      orb(rib,j%3?'#cd6821':'#b95c24',0,.131,.119,.043,.135,.047,'glaze').rotation.x=-.177;
      orb(rib,'#ffbb4b',0,.238,.097,.035,.029,.044,'glaze');
    }
    for (let j=0;j<14;j++) {
      const a=rand()*tau,r=rand()*.115;
      rock(cake,cream,Math.cos(a)*r,.262,Math.sin(a)*r,.011,.009,.013);
    }
  }
}

function provisions(p) {
  const floor=group(p);
  for(const s of sides) {
    box(floor,surface(1,'#c2ab95',.57),s*2.24,-.154,-.218,4.485,.303,3.754);
    box(floor,bark,s*2.24,-.286,1.646,4.47,.085,.113,'wood');
  }
  for(let j=-5;j<=5;j++) {
    box(floor,walnut,j*.737,-.105,1.65,.732,.153,.042,'wood');
    for (const s of sides) orb(floor,brass,j*.737+s*.276,-.111,1.673,.013,.013,.008,'metal');
  }
  const runner=group(floor,-1.971,.003,.22,-.142);
  box(runner,surface(5,'#cca797'),0,0,0,1.269,.013,2.915);
  box(floor,surface(5,'#bd9476'),-2.19,-.467,1.691,1.244,.961,.023);
  for(let i=0;i<20;i++) rod(floor,cream,[-2.754+i*.06,-.91,1.705],[-2.748+i*.06,-1.05,1.713],.013,'cloth');
  bowl(floor,-.66,.005,1.098,1.619);
  shade(floor,-.66,1.098,.86,.89);
  for(const [x,z,a] of [[-.074,1.172,.113],[-1.086,-.327,-.664]]) {
    const s=group(floor,x,.019,z,a);
    orb(s,brass,0,0,-.245,.069,.019,.106,'metal');
    rod(s,walnut,[0,.01,-.192],[0,.01,.287],.036,'wood');
    ring(s,brass,0,0,.29,.035,.009);
  }
  const rand=random(42);
  for(let i=0;i<33;i++) {
    const x=.247+rand()*1.842,z=.832+rand()*.642;
    rock(floor,i%2?'#bb7437':cream,x,.012,z,.012,.009,.011);
  }
  for (const [x,z,rot] of [[-1.218,.671,.898],[.792,.813,-.641],[2.215,.401,1.451],[-2.416,-.273,-1.822]]) {
    const sprig=group(floor,x,.017,z,rot);
    rod(sprig,'#789046',[0,0,-.223],[0,0,.231],.008);
    for(let i=0;i<11;i++) {
      const s=i%2?1:-1;
      orb(sprig,i%3?'#607445':'#8ca651',s*.044,.012,-.187+i*.031,.033,.011,.095,'cloth').rotation.y=-s*.78;
    }
    for(let j=0;j<6;j++) orb(sprig,j%2?'#de571b':'#921d1a',rand()*.17,.036,.176+rand()*.17,.046,.042,.046,'glaze');
  }
  books(floor,-2.921,.011,.99,4).scale.setScalar(1.57);
  basket(floor,-2.821,.015,-.651,1.31);
  bottle(floor,-2.834,.011,.038,1.47);
  bottle(floor,-2.517,.011,-.111,1.1,'#452639');
  basket(floor,2.945,.007,.628,1.36);
  bottle(floor,2.756,.007,-.289,1.57,'#41654f');
  bottle(floor,2.566,.007,.081,1.06,'#70452c');
  for(let i=0;i<4;i++) bowl(floor,2.671,.02+i*.082,1.243);
  batch(floor);
}

function pantry(p,day) {
  const background=group(p);
  const masonry=surface(2,'#929097');
  for(let i=-3;i<4;i++) {
    box(background,masonry,i*2.997,.47,-3.269,3,3.7,.245);
    box(background,bark,i*2.997-1.47,.52,-3.078,.171,3.913,.168,'wood');
    box(background,walnut,i*2.997,1.674,-3.061,3.032,.18,.19,'wood');
  }
  const pantry=group(background,-1.987,-.255,-2.89);
  for(let j=-1;j<=2;j++) {
    const y=.569*j;
    box(pantry,walnut,0,y,.265,3.573,.074,.502,'wood');
    for (const x of [-1.56,1.56]) rod(pantry,bark,[x,y-.341,.039],[x,y,.432],.077,'wood');
    for (let i=0;i<9;i++) {
      const x=(i-4)*.376;
      if((i+j*2)%4===0) {
        for(let k=0;k<3;k++) bowl(pantry,x,y+.043+k*.074,.255,.827,i%2?'#9db8ad':cream);
      } else if(i%3) {
        bottle(pantry,x,y+.043,.248,.614+.126*((i+j*3+9)%3),['#734334','#327777','#986138','#7a6838'][i%4]);
      } else {
        lathe(pantry,bronze(),x,y+.035,.25,[[.002,0],[.122,.01],[.167,.18],[.094,.289],[.09,.326],[.113,.341]],'metal',24);
        ring(pantry,brass,x,y+.371,.25,.117,.013);
      }
    }
  }
  for (let i=0;i<10;i++) {
    const x=-3.79+.357*i,h=.37+.216*Math.cos(i*5);
    rod(background,bark,[x,1.787,-2.24],[x,1.577-h,-2.24],.016);
    torus(background,brass,x,1.527-h,-2.23,.064,.012);
    if(i%3===0) {
      rod(background,iron,[x,1.52-h,-2.23],[x,1.27-h,-2.23],.025,'metal');
      cylinder(background,bronze(),x,1.14-h,-2.216,.182,.145,.091,'metal',24).rotation.x=1.34;
      torus(background,brass,x,1.14-h,-2.166,.178,.008);
    } else for(let j=-3;j<=3;j++) {
      const herb=orb(background,['#565d2b','#666b2e','#9e8142','#889457'][Math.abs(j)],x+j*.029,1.272-h,-2.194+Math.cos(j)*.051,.031,.222,.033,'cloth');
      herb.rotation.z=j*.174;
    }
  }
  barrel(background,3.818,-1.04,-2.43,1.47);
  basket(background,3.819,.364,-2.416,1.34);
  barrel(background,4.278,-1.04,-1.53);
  // 凹窗外的塔楼和拱桥做成远景浅浮雕，室内的窗棂、窗台和光束单独投影。
  const window=group(background,1.623,.023,-3.013);
  box(window,day?'#476681':'#132643',0,.96,0,3.26,2.134,.096,'lit');
  for(let i=0;i<14;i++) {
    const x=(i-6.5)*.233,h=.32+.42*(1+Math.cos(i*8.43));
    const color=i%3?'#142b43':'#27445e';
    box(window,color,x,h/2,.068,.219,h,.042,'lit');
    cylinder(window,color,x,h+.17,.072,0,.144,.35,'lit',6).scale.z*=.292;
    for(let j=1;j<5;j++) if((i+j)%4===0 && j*.143<h)
      box(window,'#ecac60',x,j*.143,.094,.036,.065,.015,'lit');
  }
  box(window,'#28344a',0,.237,.119,3.16,.091,.104,'lit');
  for(let i=-4;i<=4;i++) {
    const x=i*.396;
    box(window,'#28344a',x+.198,.1,.119,.078,.229,.084,'lit');
    torus(window,'#28344a',x,.001,.119,.186,.036,'lit');
  }
  for (let i=-2;i<=2;i++) {
    const x=i*.781;
    cylinder(window,iron,x,1.05,.184,.045,.058,2.113,'metal',10);
    for(const h of [.106,1.049,1.487]) {
      cylinder(window,brass,x,h,.182,.085,.097,.062,'metal');
      ring(window,gilt,x,h+.056,.182,.075,.009);
    }
    if(i<2) {
      box(window,iron,x+.39,.836,.188,.78,.034,.029,'metal');
      for(const s of sides) rod(window,bark,[x+.39,1.56,.178],[x+.39+s*.389,.928,.178],.053,'wood');
    }
  }
  for(const s of sides) box(window,walnut,s*1.68,.928,.144,.202,2.33,.317,'wood');
  box(window,masonry,0,-.069,.19,3.586,.159,.433);
  for(let i=0;i<3;i++) bottle(window,1.41-i*.29,.003,.206,.65+i*.133,i%2?'#37674a':'#356751');
  if(day) {
    for(const [x,w,a] of [[.466,.95,.29],[.981,.438,.17],[1.217,.179,.26],[1.461,.283,.13],[2.114,.683,.105]]) {
      beam(p,[x,1.61,-2.73],[x-2.507,-.145,1.39],w,w*1.9,'#ffd793',a);
    }
    glow(window,-.909,1.055,.22,3.32,'#ffc368',.72);
    dust(p,[-.256,1.275,-.887],[3.326,1.907,3.962],178,3.8);
  }
  batch(background);
}

export function kitchen(scene,root) {
  const day=scene.here.source==='sun';
  const props=new Map(), spots=new Map();
  pantry(root,day);
  provisions(root);
  for (const [id,build,x,z,scale,top,width] of [
    ['jug',flask,-1.867,.452,1.287,1.144,.875],
    ['pot',stockpot,0,-.219,1,1.132,1.634],
    ['lamp',tableLamp,1.942,-.532,1.136,1.504,.741],
    ['cake',pastry,1.436,.939,1.052,.478,1.187],
  ]) {
    const prop=group(root,x,.016,z);
    prop.scale.setScalar(scale);
    prop.userData.pick=id;
    build(prop);
    batch(prop);
    props.set(id,prop);
    spots.set(id,{ pos:new T.Vector3(x,top*scale,z),width,height:top*scale });
  }
  if(day) point(root,.742,1.73,-1.953,6.3,5.42,0xffb157);
  point(root,-1.406,1.801,1.681,1.44,4.52,0xffcf94);
  point(root,2.561,1.951,1.561,1.07,3.75,0xffaf69);
  return { props,spots,target:new T.Vector3(0,.675,0),span:5.94,height:3.226,elev:.402,az:.092,
    lens:{ focus:[1.45,2.1,1.08,2.81],blur:4.91,bloom:.38 } };
}
