import * as T from '../three.module.js';
import {grain,gridFor,contains} from './layout.js';

// 一幅底纹跨十二米。斑块、裂缝、苔毯和风化砾石均环绕采样，所在区段只决定世界坐标。
// 底纹保存为像素，纹理和网格由当前装配件持有，回收时不依赖另一个舞台。
const size=384,period=12,paints=new Map();
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const tones={
  clay:[0x58363b,0x7d4941,0x985941,0xb4774f,0xc99163,0xe0b77c,0xf9d798],
  slate:[0x282834,0x454253,0x585562,0x706974,0x8a8080,0xb3a598,0xe0c5a0],
  forest:[0x232530,0x323335,0x414437,0x566040,0x747b41,0x939852,0xc3bd79],
  lane:[0x382b30,0x4b3f41,0x5c5451,0x776358,0x957e64,0xb79975,0xe3bc80],
};
const rgb=color=>[color>>16&255,color>>8&255,color&255];
const xy=(x,y)=>(((y+size)%size)*size+(x+size)%size)*4;

function paint(kind) {
  const data=new Uint8ClampedArray(size*size*4);
  const wood=kind==='forest',clay=kind==='clay',slate=kind==='slate';
  const colors=tones[kind].map(rgb),salt=tones[kind][2];
  let seed=salt;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const octave=(n,m=n)=>{
    const layer=Float32Array.from({length:n*m},rand);
    const read=(i,j)=>layer[(j%m)*n+i%n];
    return (x,y)=>{
      const u=x*n/size,v=y*m/size,i=u|0,j=v|0;
      const a=smooth(u-i),b=smooth(v-j);
      return mix(mix(read(i,j),read(i+1,j),a),mix(read(i,j+1),read(i+1,j+1),a),b);
    };
  };
  const low=octave(4,6),mid=octave(11,15),grainy=octave(45,slate?94:49),fine=octave(122,154);
  function ink(x,y,col,a=1,factor=1) {
    const k=xy(Math.round(x),Math.round(y));
    for(let j=0;j<3;j++) data[k+j]=mix(data[k+j],col[j]*factor,a);
    data[k+3]=255;
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const a=low(x,y),b=mid(x,y),c=grainy(x,y),d=fine(x,y);
    const g=(a-.5)*1.45+(b-.5)*1.53+(c-.5)*1.22+(d-.5)*1.11+rand()*.47;
    const tone=clamp(Math.floor(3.35+g),0,5);
    const k=xy(x,y);
    for(let j=0;j<3;j++) data[k+j]=mix(colors[tone][j],colors[tone+1][j],.28+g*.14);
    data[k+3]=255;
  }
  // 避开等距棋盘。大石群多数沿短轴断开，邻近的小石沿相同方向散开。
  function stone(x,y,w,h,light) {
    const slope=rand()*.69-.34,taper=rand()*.8+.3;
    const pitch=slate?.42:.15;
    const color=colors[clamp((light*4)|0,0,3)+1],rim=colors[light>.71?6:5];
    for(let i=-w;i<=w;i++) {
      const span=Math.sqrt(Math.max(0,1-i*i/(w*w+.1)))*h;
      const t=i*slope+pitch*(i>0?i:0);
      const from=Math.round(t-span*(i<0?taper:1)+rand()*.96);
      const to=Math.round(t+span*(i>0?taper:1));
      for(let j=to;j<to+2;j++) ink(x+i+1,y+j+1,colors[0],.66);
      for(let j=from;j<=to;j++) {
        const chip=rand();
        if(j===to && to>from) ink(x+i,y+j,colors[1],.89);
        else if(j===from && chip>.2) ink(x+i,y+j,rim,.74);
        else ink(x+i,y+j,color,.92,.9+chip*.21+(i<0?.13:0));
      }
    }
  }
  for(let i=0;i<(slate?212:wood?110:154);i++) {
    const u=rand()*size,v=rand()*size;
    for(let j=0;j<9;j++) {
      const r=(1-j/10)*(slate?10:wood?4:7)*(.53+.72*rand());
      const a=j*2.399;
      stone(u+Math.cos(a)*j*1.67,v+Math.sin(a)*j*1.31,Math.max(1,Math.round(r)),
        r*(slate?.33:.57),rand());
    }
  }
  // 黏土龟裂，板岩劈理，松针和枯叶交错。画在同一张图内，脚下没有浮空薄膜。
  if(clay || slate) for(let i=0;i<(clay?159:313);i++) {
    let x=rand()*size,y=rand()*size,angle=slate?rand()*.45-.39:rand()*Math.PI*2;
    const length=5+rand()*24;
    for(let k=0;k<length;k++) {
      ink(x,y+1,colors[5],rand()*.42);
      ink(x,y,colors[0],.26+rand()*.43);
      if(k%5===0) angle+=(rand()-.5)*(slate?.4:1.63);
      x+=Math.cos(angle);y+=Math.sin(angle)+rand()*.68-.34;
    }
  }
  for(let j=0;j<(wood?2750:1100);j++) {
    const u=rand()*size,v=rand()*size;
    const a=rand()*Math.PI*2,s=Math.cos(a),t=Math.sin(a);
    const spread=wood?rand()*5:rand()*2.3;
    const leaf=wood && rand()>.49;
    const c=leaf?rgb([0x996739,0xc69249,0x735038,0x994630][j%4]):colors[(rand()*5+1)|0];
    for(let i=0;i<spread;i++) {
      ink(u+s*i,v+t*i+1,colors[0],.53);
      ink(u+s*i,v+t*i,c,.54+rand()*.33,i===0?1.38:1);
    }
    if(leaf) ink(u+s-t,v+t+s,c,.65);
  }
  return new Uint8Array(data.buffer);
}

function mapFor(kind) {
  if(!paints.has(kind)) paints.set(kind,paint(kind));
  const map=new T.DataTexture(paints.get(kind),size,size);
  map.name='坡土/'+kind;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=true;map.anisotropy=4;
  map.magFilter=T.NearestFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

// 路端连到本层中央的行迹只取公开的通路。上层跨谷桥与下方的岸地分别采样。
export function wearing(env) {
  const rise=env.rise??.36;
  const revision=[env.layoutVersion,env.fingerprint].join('/');
  if(env.track&&env.trackRevision===revision) return env.track;
  env.trackRevision=revision;
  const tracks=[],grid=gridFor(env);
  for(const q of env.decks) {
    if(q.style!=='wild') continue;
    const ends=[];
    for(const e of env.trailheads) if(e.y===q.y && contains(q,e)) ends.push(e);
    for(const l of env.links) {
      for(const p of [l.path[0],l.path.at(-1)]) {
        if(q.y===p.y && contains(q,p)) ends.push(p);
      }
    }
    for(const e of grid.edges) if(e.p.sheet===q && e.stair) ends.push(e.p);
    for(const p of ends) {
      const u=p.x-q.x,v=p.z-q.z;
      if(u*u+v*v>.09) tracks.push({q,u,v});
    }
  }
  const dist=(p,x,z)=>Math.abs(p.x-x)+Math.abs(p.z-z);
  return env.track=(x,y,z)=>{
    let track=0,rim=0;
    for(const e of env.trailheads) {
      const u=x-e.x,v=z-e.z,t=u*e.dx+v*e.dz;
      if(t>=0 && t<8 && Math.abs(e.y*rise-y)<1.3) {
        const off=Math.abs(u*e.dz-v*e.dx-.44*Math.sin(t*.73)*Math.min(1,t*.21));
        track=Math.max(track,(1.17-.67*off)*clamp(1.65-.18*t));
      }
    }
    for(const {q,u,v} of tracks) {
      if(Math.abs(q.y*rise-y)>.23 || !contains(q,{x,z},1)) continue;
      const a=x-q.x,b=z-q.z;
      const r=clamp((u*a+v*b)/(u*u+v*v));
      // 两端对准真实脚点，途中绕过一小段草根。地表颜色和草丛空隙共用这条曲线。
      const length=Math.hypot(u,v);
      const bend=Math.sin(r*Math.PI)*Math.min(.47,length*.104)*Math.sin(q.x+q.z+r*3.6);
      const d=Math.hypot(a-r*u+bend*v/length,b-r*v-bend*u/length);
      track=Math.max(track,1-d*.64);
    }
    for(let i=Math.floor(x);i<=Math.ceil(x);i++) for(let k=Math.floor(z);k<=Math.ceil(z);k++) {
      for(const t of grid.column(i,k)) if(Math.abs(t.y*rise-y)<.22) {
        if(t.sheet.kind!=='floor') track=Math.max(track,1.22-.34*dist(t,x,z));
        rim++;
      }
    }
    return [clamp(track),rim];
  };
}

// 所有地表都从同一世界点求光色，格边两侧的颜色相等。大范围深浅另由真实岸线与高差决定。
export function soil(env,ground,offset={x:0,y:0,z:0}) {
  const rise=env.rise??.36;
  const kind=env.kind==='town'?'lane':Object.hasOwn(tones,ground)?ground:'slate';
  const color=new T.Color();
  const positions=[],uv=[],colors=[],indices=[];
  const paths=wearing(env);
  const {origin}=env;
  const light=kind==='forest'?new T.Color(2.48,1.48,1.22):new T.Color(1.69,1.46,1.26);
  const shade=kind==='forest'?new T.Color(.37,.71,.73):new T.Color(.55,.67,.86);
  const fog=new T.Color(.46,.6,.85);
  function vertex(x,y,z,gain=1) {
    positions.push(x,y,z);
    x+=offset.x;z+=offset.z;y+=offset.y*rise;
    const u=x+origin.x,v=z+origin.z;
    uv.push(u/period,v/period);
    const [track,rim]=paths(x,y,z);
    const wash=grain(origin,x,z,7181)%256/255;
    const shift=.5+.19*Math.sin(.83*u+v*.59)+.21*Math.cos(.72*v-.11*u)+.1*Math.sin(u*1.68+v*.94);
    const t=clamp(.03+.29*shift+.17*wash+track*.96+(rim===4?.03:0));
    color.lerpColors(shade,light,smooth(t));
    if(env.stream && contains(env.stream,{x,z},1.62) && y<env.stream.y*rise+1.3) color.lerp(fog,.38);
    color.multiplyScalar(gain*(.79+.29*shift+.18*wash));
    colors.push(color.r,color.g,color.b);
  }
  function patch(points,gain=1) {
    const i=positions.length/3;
    for(const p of points) vertex(...p,gain);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function cell(x,y,z) {
    patch([[x-.5,y,z-.5],[x-.5,y,z+.5],[x+.5,y,z+.5],[x+.5,y,z-.5]]);
  }
  // 沿用原生土坯的实际顶点与端口，单独重铺顶面。背板和碎石仍保留各自的原生材质。
  function dress(root) {
    root.updateMatrixWorld(true);
    const pt=new T.Vector3();
    const replaced=[];
    root.traverseVisible(o=>{
      if(!o.isMesh) return;
      const g=o.geometry;
      if(!g.boundingBox) g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      if(Math.abs(min.y)>.0001 || Math.abs(max.y)>.0001 || max.x-min.x<.99 || max.z-min.z<.99) return;
      const start=positions.length/3,attr=g.attributes.position;
      for(let i=0;i<attr.count;i++) {
        pt.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
        vertex(pt.x,pt.y,pt.z);
      }
      if(g.index) for(const j of g.index.array) indices.push(j+start);
      else for(let i=0;i<attr.count;i++) indices.push(i+start);
      replaced.push(o);
    });
    for(const o of replaced) o.removeFromParent();
    return replaced.length;
  }
  function finish(parent) {
    if(!positions.length) return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    const map=mapFor(kind);
    const mat=new T.MeshStandardMaterial({name:'earth/'+kind,map,bumpMap:map,bumpScale:.064,
      roughness:.86,vertexColors:true,side:T.DoubleSide});
    const mesh=new T.Mesh(g,mat);
    mesh.castShadow=mesh.receiveShadow=true;
    Object.assign(mesh.userData,{finish:'earth',ownedSurface:true});
    parent.add(mesh);
    return mesh;
  }
  return {cell,patch,dress,finish};
}
