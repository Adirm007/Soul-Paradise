import * as T from './three.module.js';
import { random, painted } from './materials.js';

const mote=painted((ctx,w)=>{
  const g=ctx.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);
  g.addColorStop(0,'#fff');g.addColorStop(.19,'#ffffffdf');g.addColorStop(.42,'#ffffff4f');g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,w);
},32);
const mist=painted((ctx,w,h)=>{
  const rng=random(93);
  for (let i=0;i<540;i++) {
    const t=rng()*Math.PI*2, r=Math.pow(rng(),.61)*.378;
    const x=w*(.5+r*Math.sin(t)), y=h*(.5+r*Math.cos(t));
    const g=ctx.createRadialGradient(x,y,0,x,y,4+rng()*25);
    g.addColorStop(0,'#ffffff37');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }
});
const shaft=painted((ctx,w,h)=>{
  const rng=random(11);
  const img=ctx.createImageData(w,h);
  const bands=Array.from({length:w},()=>.88+rng()*.12);
  for (let i=0;i<w;i++) for (let j=0;j<h;j++) {
    const offset=(i+j*w)*4;
    const x=i/w, y=j/h;
    const alpha=bands[i]*Math.pow(Math.sin(x*Math.PI),1.9)*Math.pow(1-y,1.52);
    img.data.set([255,255,255,Math.round(alpha*255)],offset);
  }
  ctx.putImageData(img,0,0);
});

// 在世界坐标里从窗洞向地面铺开。深度测试让物件挡住背后的雾和光束。
export function beam(p,a,b,start,end,color='#ffc77e',opacity=.19) {
  const g = new T.BufferGeometry();
  const [x,y,z] = a, [u,v,w] = b;
  g.setAttribute('position',new T.Float32BufferAttribute([
    x-start/2,y,z,x+start/2,y,z,u-end/2,v,w,u+end/2,v,w,
  ],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,0,0,1,0],2));
  g.setIndex([0,1,2,2,1,3]);
  const m=new T.MeshBasicMaterial({ color,map:shaft,transparent:true,opacity,depthWrite:false,
    toneMapped:false,side:T.DoubleSide,blending:T.AdditiveBlending });
  const obj=new T.Mesh(g,m);
  obj.userData.temporary=true;
  p.add(obj);
}
export function dust(p,center,range,count,scale=3.2,color=0xffdc8a) {
  const g = new T.BufferGeometry(), rand=random(count);
  const attr=new Float32Array(count*3);
  for(let i=0;i<attr.length;i++) attr[i]=center[i%3]+(rand()-.5)*range[i%3];
  g.setAttribute('position',new T.BufferAttribute(attr,3));
  const m = new T.PointsMaterial({color,size:scale,sizeAttenuation:false,map:mote,
    transparent:true,opacity:.96,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
  const obj=new T.Points(g,m);
  obj.userData.temporary=true;
  obj.userData.pixels=scale;
  obj.userData.motion=t=>{
    obj.position.y=Math.sin(t*.56)*.083;
    obj.position.x=Math.cos(t*.39)*.1;
    m.opacity=.81+Math.sin(t*2)*.12;
  };
  p.add(obj);
}
export function plume(p,x,y,z,size=1,tint='#ffe4be',opacity=.16,count=10) {
  for (let i=0;i<count;i++) {
    const mat=new T.SpriteMaterial({color:tint,map:mist,depthWrite:false,toneMapped:false,
      rotation:i*1.35,blending:T.AdditiveBlending,transparent:true});
    const s=new T.Sprite(mat);
    s.userData.motion=t=>{
      const a=(i/count+t*.175)%1;
      const dia=size*(.243+a*.854);
      s.position.set(x+size*(Math.sin(i*23+a*7)*.114-a*.155),y+a*size*1.3,z+Math.cos(i*4)*.17*size);
      s.scale.set(dia*.69,dia,1);
      mat.opacity=Math.sin(a*Math.PI)*opacity;
      mat.rotation=i*1.35+.3*t;
    };
    s.userData.motion(0);
    s.userData.temporary=true;
    p.add(s);
  }
}
export function waver(light,strength=.08) {
  const {intensity}=light;
  light.userData.motion=t=>light.intensity=intensity*(1+strength*(Math.sin(t*6)+.76*Math.sin(t*9.3)));
  return light;
}
