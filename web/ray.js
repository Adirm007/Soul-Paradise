import * as T from './three.module.js';
import { random } from './materials.js';

// 普通降雪仍留在栈桥外。板缝里的晶粒沿三股螺旋升起，帧率不改变流速。
export function updraft(parent) {
  const rng=random(83);
  const drops=Array.from({length:97},(_,i)=>[rng(),rng()*6.28,.25+rng()*.64,.17+rng()*.12,i%3]);
  const geometry=new T.BufferGeometry();
  const buffer=new T.Float32BufferAttribute(new Float32Array(drops.length*3),3);
  geometry.setAttribute('position',buffer);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(.56,2,.52),3);
  const flakes=new T.Points(geometry,new T.PointsMaterial({
    color:0xe7edff,transparent:true,opacity:.94,sizeAttenuation:false,depthWrite:false,toneMapped:false,
  }));
  flakes.userData.temporary=true;
  flakes.userData.pixels=3.8;
  const motion=t=>{
    for(let i=0;i<drops.length;i++) {
      const [start,angle,r,speed,stream]=drops[i];
      const h=(start+t*speed)%1;
      const a=angle+h*5.7, radius=.13+r*Math.sin(Math.PI*h);
      buffer.setXYZ(i,-.56+stream*.643+radius*Math.sin(a)+h*1.38,.056+h*3.97,1.83-h*2.8+radius*Math.cos(a));
    }
    buffer.needsUpdate=true;
  };
  motion.freeze=()=>motion(0);
  flakes.userData.motion=motion;
  motion.freeze();
  parent.add(flakes);
  return flakes;
}
