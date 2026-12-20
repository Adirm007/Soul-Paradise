import * as T from './three.module.js';
import { group, box, cylinder, rock, rod, ring, torus, glow, surface, random, batch } from './materials.js';
import { brass, iron, walnut, bark, cream, oak, lantern, barrel } from './models.js';
const sides=[-1,1];
const plaster=()=>surface(6,'#c3c3be'), masonry=()=>surface(2,'#aeaebe');
const slate=()=>surface(3,'#999eb4'), roof=()=>surface(7,'#c3998a');

export function ivy(p,x,y,z,n,seed=31,w=.33) {
  const rng=random(seed);
  let h=0;
  for(let i=0;i<n;i++) {
    const a=Math.sin(i*.51)*w*.33;
    const b=Math.sin(i*.51+.51)*w*.33;
    rod(p,'#423a24',[x+a,y-h,z],[x+b,y-h-.139,z+.032],.023);
    for(let j=0;j<4;j++) {
      const r=.053+rng()*.091;
      const leaf=rock(p,['#616d31','#879244','#465e37','#ab7c34','#476445'][Math.floor(rng()*5)],
        x+a+(rng()-.5)*w,y-h+rng()*.144,z+.09+rng()*.122,r,r*1.17,r*.52);
      leaf.rotation.z=(rng()-.5)*1.957;
    }
    h+=.139;
  }
}
function windowFrame(parent,x,y,z,w,h,lit=true) {
  const p=group(parent,x,y,z);
  box(p,bark,0,0,0,w+.18,h+.126,.088,'wood');
  box(p,lit?'#ffb363':'#24334c',0,0,.053,w,h,.042,lit?'lit':'matte');
  for (let j=-1;j<=1;j++) box(p,walnut,j*w*.48,0,.091,.04,h+.046,.054,'wood');
  for(const v of [-.51,.001,.51]) box(p,walnut,0,h*v,.094,w+.113,.033,.056,'wood');
  box(p,oak,0,-h*.512,.098,w+.247,.1,.269,'wood');
  if (lit) glow(p,0,0,.121,w*2.53,'#ffae47',.66);
}
function house(parent,x,y,z,seed,w,h,d,red) {
  const rng=random(seed);
  const p=group(parent,x,y,z,(rng()-.5)*.09);
  box(p,masonry(),0,.83,0,w,1.78,d);
  box(p,plaster(),0,1.65+(h-1.65)/2,0,w+.118,h-1.65,d+.184);
  const front=d/2+.11;
  for (const side of sides) {
    box(p,bark,side*w/2,h/2,front,.152,h,.179,'wood');
    box(p,walnut,side*w/2,h/2,-d/2,.121,h,.151,'wood');
    for (const y of [1.65,h-.069]) box(p,bark,side*w/2,y,0,.228,.151,d+.27,'wood');
    const wall=group(p,side*(w/2+.058),2.55,0,side*Math.PI/2);
    for (const i of sides) windowFrame(wall,i*.784,0,0,.44,.72,rng()>.27);
  }
  for (const y of [1.65,h-.069]) box(p,bark,0,y,front,w+.28,.16,.171,'wood');
  for(const s of sides) {
    windowFrame(p,s*w*.266,1.66+(h-1.63)*.46,front,.558,.854,rng()>.15);
    rod(p,walnut,[0,1.684,front],[s*w*.487,h-.01,front],.118,'wood');
    box(p,bark,s*w*.42,.819,front,.104,1.61,.155,'wood');
  }
  box(p,bark,0,.759,front,1.032,1.508,.123,'wood');
  for(let j=-2;j<=2;j++) box(p,walnut,j*.168,.683,front+.078,.155,1.366,.065,'wood');
  for (const y of [.33,1.18]) box(p,iron,0,y,front+.13,.89,.064,.029,'metal');
  torus(p,brass,.251,.768,front+.176,.075,.015);
  for(const s of sides) {
    const shutter=group(p,s*.94,.051,front);
    if(rng()>.35) {
      windowFrame(shutter,0,.95,0,.448,.563,true);
      box(shutter,iron,0,.54,.161,.746,.193,.384,'metal');
      for(let j=0;j<8;j++) rock(shutter,j%2?'#668334':'#8d4d39',rng()*.571-.287,.734,.213,.095,.114,.102);
    } else barrel(p,.965*s,.0,front+.423,.935);
  }
  // 两片坡屋面在檐口相接，瓦片沿局部 UV 排列。
  const peak=w*.575;
  for(const s of sides) {
    const material=red?roof():slate();
    box(p,material,s*w*.284,h+peak*.46,0,w*.817,.122,d+.61).rotation.z=-s*.79;
    rod(p,bark,[0,h+peak+.01,front+.225],[s*w*.58,h-.056,front+.225],.143,'wood');
    box(p,bark,s*w*.581,h-.013,0,.146,.152,d+.57,'wood');
  }
  for (let i=0;i<12;i++) {
    const width=.994*(12-i)/12*w;
    box(p,plaster(),0,h+peak*(i+.5)/12,front-.12,width,peak/12+.009,.22);
  }
  box(p,bark,0,h+peak/2,front+.024,.123,peak,.131,'wood');
  windowFrame(p,0,h+.52,front+.137,.38,.555,rng()>.2);
  box(p,bark,0,h+peak,0,.17,.161,d+.76,'wood');
  const flue=group(p,.77,h+.982,-.66);
  box(flue,masonry(),0,.577,0,.454,1.585,.444);
  box(flue,iron,0,1.391,0,.542,.107,.527,'stone');
  if(seed%3) ivy(p,-w*.419,h-.186,front+.102,8+seed%13,seed,.601);
}
export function tree(parent,x,y,z,seed,size=1,autumn=false) {
  const p=group(parent,x,y,z);
  p.scale.setScalar(size);
  const rng=random(seed);
  const palette=autumn?['#99411e','#bb6127','#d8922b','#e4a534','#c04d25']:['#324d47','#3e6154','#597443','#7e8945','#2c443d'];
  cylinder(p,bark,0,1.26,0,.064,.194,2.56,'wood',8);
  for(let i=0;i<11;i++) {
    const a=i*2.395,r=.368+rng()*.601,height=1.931+rng()*1.379;
    const tip=[Math.sin(a)*r,height,Math.cos(a)*r];
    rod(p,bark,[0,1.242+rng()*.451,0],tip,.093,'wood');
    for(let j=0;j<11;j++) {
      const t=rng()*6.28,s=rng()*.484, radius=.167+rng()*.253;
      const leaf=rock(p,palette[(i+j*3)%5],tip[0]+s*Math.sin(t),tip[1]+rng()*.725,tip[2]+s*Math.cos(t),radius,radius*.82,radius);
      leaf.rotation.y=t;
    }
  }
}
function bell(parent,x,y,z,r,h) {
  const p=group(parent,x,y,z);
  cylinder(p,masonry(),0,h/2,0,r,r*1.13,h,'stone',8);
  for(const v of [.37,.85,1.02]) cylinder(p,slate(),0,h*v,0,r*1.21,r*1.21,.18,'stone',8);
  for(let i=0;i<8;i++) {
    const face=group(p,0,h-.701,0,i*Math.PI/4+.393);
    windowFrame(face,0,0,r*.939,.308,.716,i%3!==1);
  }
  cylinder(p,slate(),0,h+r*1.38,0,.045,r*1.42,r*2.61,'stone',8);
  cylinder(p,brass,0,h+r*2.9,0,.011,.072,.677,'metal',8);
  torus(p,brass,0,h+r*2.96,0,.211,.026);
}

export function town(parent) {
  const root=group(parent);
  for(let i=-1;i<5;i++) {
    const x=i*3.571;
    const z=-10.523+Math.sin(i*13.411)*.516;
    const y=-3.724;
    box(root,masonry(),x,y-1.168,z+.92,3.613,2.3,5.211);
    box(root,surface(0,'#ada099'),x,y-.13,z+2.487,3.693,.255,2.051);
    for(const s of sides) {
      box(root,walnut,x+1.025*s,y-.324,z+3.544,.161,1.629,.182,'wood');
      for(let j=0;j<3;j++) ring(root,cream,x+1.025*s,y+.267+j*.034,z+3.544,.124,.021,'cloth');
    }
    house(root,x,y,z,i+56,3.081,3.398+(i%3)*.4,3.283,i%3!==2);
    if(i%2===0) tree(root,x+1.615,y,z+2.864,6+i,.826,i<2);
    if(i%2!==0) {
      lantern(root,x-.668,y,z+2.983,.927);
      barrel(root,x+1.052,y,z+2.834);
    }
    for(let j=0;j<4;j++) {
      box(root,masonry(),x+1.213,y-.171*j,z+3.531+j*.279,1.013,.203,.307);
    }
  }
  for(const [x,z,h] of [[-1.3,-15.6,7.3],[4.2,-16.6,6.985],[9.62,-17,8.623],[14,-8,6.6],[18,-2,5.9]])
    bell(root,x,-4.52,z,1.143,h);
  for(let i=0;i<22;i++) tree(root,12.142+i*.315,-4.28,-10+i*.552,i,.726+.124*(i%4));
  batch(root);
}

// 远处的水只反射零碎的窗火，涟漪随世界坐标变化，切换地点时河面不会跟着镜头移动。
const river=new T.ShaderMaterial({
  uniforms:{time:{value:0}},
  vertexShader:`varying vec3 wp;
    void main() { vec4 world=modelMatrix*vec4(position,1.); wp=world.xyz; gl_Position=projectionMatrix*viewMatrix*world; }`,
  fragmentShader:`
    varying vec3 wp;
    uniform float time;
    float wave(vec2 p) {
      return sin(p.y*28.4+p.x*10.3+time*2.2+sin(p.x*8.+time*.36)*1.6)
        +sin(p.y*14.8+p.x*6.6+time*.58)+.36*cos(p.x*59.-p.y*48.+time*.77);
    }
    void main() {
      vec2 p=wp.xz;
      float rip=wave(p);
      float glow=pow(abs(sin((p.x+p.y*.727)*1.118)),22.);
      float sky=clamp(.54+sin(p.x*.925+cos(p.y*.972))*.26+rip*.056,0.,1.);
      vec3 c=mix(vec3(.001,.004,.012),vec3(.023,.083,.118),sky*.791);
      c+=vec3(.116,.234,.28)*smoothstep(1.88,2.46,rip)*.64;
      c+=vec3(.95,.385,.104)*glow*smoothstep(1.187,2.28,rip)*smoothstep(1.65,4.94,-p.y)*.992;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
export function water(parent,h) {
  const lake=box(parent,river,0,h-.065,0,80,.13,80,'lit');
  lake.userData.motion=t=>river.uniforms.time.value=t;
}
