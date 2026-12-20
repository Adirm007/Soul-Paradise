import * as T from './three.module.js';

// 道具共用几何和材质。细纹固定到物件的局部 UV，移动、旋转和读档都不会重新抽样。
export function random(seed = 47) {
  let n = seed;
  return () => ((n = Math.imul(1664525, n) + 1013904223 >>> 0) / 4294967296);
}
export function painted(draw, width = 256, height = width) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  draw(surface.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(surface);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
const rand = random();
function patina(wood) {
  return painted((ctx, w, h) => {
    const img = ctx.createImageData(w,h);
    const noise = new Float32Array(256 * 256).map(() => rand() - .5);
    const sample = (x,y) => noise[(x&255) + (y&255)*256];
    const smooth = (x,y) => {
      const i = Math.floor(x), j = Math.floor(y), dx = x - i, dy = y - j;
      return (sample(i,j)*(1-dx) + sample(i+1,j)*dx)*(1-dy)
        + (sample(i,j+1)*(1-dx) + sample(i+1,j+1)*dx)*dy;
    };
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const vein = wood ? y + Math.sin(x*.029+y*.06)*3 + smooth(x/50,y/26)*6 : y;
      const u = wood ? x*.13 : x;
      const n = 210 + smooth(u/35,vein/26)*46 + smooth(u/10,vein/7)*28 +
        smooth(u/3,vein/2)*20 + (rand()-.5)*24 + (wood ? Math.cos(vein*.95)*12 : 0);
      const i = (y*w+x)*4;
      img.data[i]=n; img.data[i+1]=n; img.data[i+2]=n; img.data[i+3]=255;
    }
    ctx.putImageData(img,0,0);
    if (wood) {
      for (let i=0;i<35;i++) {
        const x=rand()*w, y=rand()*h;
        ctx.strokeStyle = i%2 ? '#27180c44' : '#ffffff55';
        ctx.beginPath(); ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+37,y+rand()*6,x+rand()*136,y+rand()*2);
        ctx.stroke();
      }
    }
  });
}
const wood = patina(true), stone = patina(false);
// 全部是本项目补做件的中性基底。纹色随部件，在衣布上保留经纬，铜铁留锤痕与边蚀。
function finishMap(loom) {
  const rng=random(loom?131:8117);
  return painted((ctx,w,h)=>{
    const img=ctx.createImageData(w,h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const i=(y*w+x)*4,r=rng(),u=x%4,v=y%4;
      const weave=((x>>2)+(y>>2))%2?u:v;
      const grain=loom?([201,238,222,191][weave]+r*17):
        227+7*Math.cos(y*1.571)+9*Math.sin((x+y)*.19635)+r*11-(r<.04?44:0);
      img.data[i]=grain;img.data[i+1]=grain;img.data[i+2]=grain+(loom?-4:3);img.data[i+3]=255;
    }
    ctx.putImageData(img,0,0);
  },128);
}
const woven=finishMap(true),hammered=finishMap(false);
for(const texture of [wood,stone,woven,hammered]) {
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.NearestFilter;
}
function bloomMap(hard) {
  return painted((ctx,w,h) => {
    const glow = ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    glow.addColorStop(0,'#fff'); glow.addColorStop(.28,hard?'#ffffffda':'#ffffff50');
    glow.addColorStop(.66,hard?'#ffffff50':'#ffffff12'); glow.addColorStop(1,'#ffffff00');
    ctx.fillStyle = glow; ctx.fillRect(0,0,w,h);
  },128);
}
const haze=bloomMap(false), shadow=bloomMap(true);
export const sky = painted((ctx,w,h) => {
  const g=ctx.createLinearGradient(0,0,0,h);
  for (const [t,color] of [[0,'#8996b3'],[.4,'#58657a'],[.52,'#24272f'],[1,'#151115']]) g.addColorStop(t,color);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  for (const x of [33,189,219,400,480]) {
    ctx.fillStyle = x===189 ? '#ffe5b7' : '#cbd4e0';
    ctx.fillRect(x,58,x===189?28:11,75);
  }
},512,256);
sky.mapping = T.EquirectangularReflectionMapping;

const mats = new Map(), geo = new Map();
// 共用的小道具图集损坏时保留可辨识的木纹和石纹，不能让整套三维入口一起载入失败。
const maps=await Promise.all(['/surfaces.png','/artisan.png'].map(async(path,i)=>{
  try {return await new T.TextureLoader().loadAsync(path);}
  catch(error) {
    console.warn('道具图集未能载入，使用备用纹理',path,error);
    return (i?stone:wood).clone();
  }
}));
for(const atlas of maps) { atlas.colorSpace=T.SRGBColorSpace; atlas.anisotropy=8; }
export function surface(tile, tint='#ffffff', sheen=.82) {
  return cached(mats,'tile'+tile+tint+sheen,()=>{
    const texture=maps[tile>>2].clone();
    texture.offset.set((tile%2)*.5+.003,tile%4<2?.503:.003);
    texture.repeat.set(.494,.494);
    texture.needsUpdate=true;
    return new T.MeshStandardMaterial({map:texture,color:tint,roughness:sheen,
      userData:{finish:tile===4?'metal':'wood'},
      bumpMap:texture,bumpScale:tile===4?.004:.018,metalness:tile===4?.72:.055,envMapIntensity:tile===4?1.73:.53});
  });
}
function cached(map, id, fn) {
  if (!map.has(id)) map.set(id,fn());
  return map.get(id);
}
export function material(tint, finish='matte') {
  if (tint?.isMaterial) return tint;
  return cached(mats,finish+tint,() => {
    if (finish === 'lit') return new T.MeshBasicMaterial({ color:tint, toneMapped:false });
    const surface = {wood,stone,cloth:woven,metal:hammered,rock:stone}[finish];
    const metal = finish === 'metal';
    const ceramic = finish === 'glaze';
    return new T.MeshStandardMaterial({
      color:tint, metalness:metal ? .62 : .02, roughness:metal ? .31 : ceramic ? .21 : .91,
      userData:{finish:ceramic?'glass':finish==='rock'?'stone':finish},
      flatShading:finish === 'rock', envMapIntensity:metal ? 2.15 : ceramic ? 1.15 : .38,
      ...(surface ? { map:surface, bumpMap:surface, bumpScale:finish === 'wood'||metal ? .002 : .009 } : {}),
    });
  });
}
export function group(parent, x=0, y=0, z=0, yaw=0) {
  const obj=new T.Group();
  obj.position.set(x,y,z); obj.rotation.y=yaw; parent.add(obj);
  return obj;
}
function mesh(parent, geometry, color, x,y,z, w,h,d, finish) {
  const obj = new T.Mesh(geometry,material(color,finish));
  obj.position.set(x,y,z);
  obj.scale.set(w,h,d);
  obj.castShadow = finish !== 'lit' && !obj.material.transparent;
  obj.receiveShadow = obj.castShadow;
  parent.add(obj);
  return obj;
}
const cube = new T.BoxGeometry();
const ball = new T.SphereGeometry(1,16,10);
const plane = new T.PlaneGeometry();
const flap=new T.BufferGeometry();
flap.setAttribute('position',new T.Float32BufferAttribute([
  0,1,0, .236,.434,.078, .417,.016,.04, .673,.031,.009, .994,0,0,
],3));
flap.setAttribute('uv',new T.Float32BufferAttribute([0,1,.236,.434,.417,.016,.673,.031,.994,0],2));
flap.setIndex([0,1,3,3,1,2,0,3,4]);
flap.computeVertexNormals();
export function curtain(parent,color,x,y,z,w,h,d) {
  const cloth=cached(mats,'drape'+color,()=>{
    const mat=material(color,'cloth').clone();
    mat.side=T.DoubleSide;
    return mat;
  });
  return mesh(parent,flap,cloth,x,y,z,w,h,d);
}
// 只给本厂按色号生成的平面材质合并实例色。外来图集、开合件和独立材质仍按原身份分批。
const dyeable=new WeakMap();
// 同一根梁换跨度只增加重复数。由对象或实例矩阵取真实长宽，不为每个尺寸复制一张图。
function boxFinish(color,finish) {
  const source=material(color,finish);
  if(color?.isMaterial || !source.map) return source;
  return cached(mats,'box/'+source.id,()=>{
    const mat=source.clone(),timber=finish==='wood';
    mat.customProgramCacheKey=()=>timber?'grain-long-1':'grain-planar-1';
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',/* glsl */`
        #include <uv_vertex>
        mat4 spBasis=modelMatrix;
        #ifdef USE_INSTANCING
          spBasis=spBasis*instanceMatrix;
        #endif
        vec3 spLen=vec3(length(spBasis[0].xyz),length(spBasis[1].xyz),length(spBasis[2].xyz));
        vec2 spTile=abs(normal.x)>.5?spLen.zy:(abs(normal.y)>.5?spLen.xz:spLen.xy);
        vec2 spGrain=(uv-.5)*spTile*.63;
        ${timber?'if(spTile.y>spTile.x) spGrain=spGrain.yx;':''}
        spGrain+=vec2(.5)+fract(spLen.xy*vec2(2.7,1.9)+spLen.z*.73);
        #ifdef USE_MAP
          vMapUv=spGrain;
        #endif
        #ifdef USE_BUMPMAP
          vBumpMapUv=spGrain;
        #endif
      `);
    };
    dyeable.set(mat,finish);
    return mat;
  });
}
export const box = (parent,color,x,y,z,w,h,d,finish) => mesh(parent,cube,boxFinish(color,finish),x,y,z,w,h,d,finish);
export const orb = (parent,color,x,y,z,rx,ry,rz,finish) => mesh(parent,ball,color,x,y,z,rx,ry,rz,finish);
export function cylinder(parent,color,x,y,z,top,base,h,finish,segments=16) {
  const ratio = top / base;
  const shape=cached(geo,'c'+segments+'/'+ratio,() => new T.CylinderGeometry(ratio,1,1,segments));
  return mesh(parent,shape,color,x,y,z,base,h,base,finish);
}
// 剖面按半径、高度排序，器物内外壁可沿同一条曲线回转成形。
export function lathe(parent,color,x,y,z,profile,finish,segments=40) {
  const shape=cached(geo,'l'+segments+'/'+profile.flat().join(','),() =>
    new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments));
  return mesh(parent,shape,color,x,y,z,1,1,1,finish);
}
export function rock(parent,color,x,y,z,w,h,d) {
  return mesh(parent,cached(geo,'rock',()=>new T.DodecahedronGeometry(1)),color,x,y,z,w,h,d,'rock');
}
export function torus(parent,color,x,y,z,radius,thickness,finish='metal') {
  const shape=cached(geo,'t'+thickness/radius,() => new T.TorusGeometry(1,thickness/radius,6,24));
  return mesh(parent,shape,color,x,y,z,radius,radius,radius,finish);
}
export function ring(parent,color,x,y,z,radius,thickness,finish='metal') {
  const obj=torus(parent,color,x,y,z,radius,thickness,finish);
  obj.rotation.x=Math.PI/2;
  return obj;
}
export function rod(parent,color,a,b,width,finish) {
  const from=new T.Vector3(...a),to=new T.Vector3(...b),v=to.clone().sub(from);
  const obj=box(parent,color,...from.addScaledVector(v,.5).toArray(),width,v.length(),width,finish);
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  return obj;
}
export function shade(parent,x,z,w,d,y=.012) {
  const mat=cached(mats,'shadow',()=>new T.MeshBasicMaterial({
    color:0x090415,map:shadow,transparent:true,opacity:.77,depthWrite:false,
  }));
  const obj=mesh(parent,plane,mat,x,y,z,w,d,1);
  obj.rotation.x=-Math.PI/2;
  obj.raycast=()=>{};
  obj.userData.contact=true;
  return obj;
}
export function glow(parent,x,y,z,radius,color='#ffad46',opacity=.64) {
  const mat=cached(mats,'h'+color+opacity,()=>new T.SpriteMaterial({
    map:haze,transparent:true,depthWrite:false,color,opacity,blending:T.AdditiveBlending,toneMapped:false,
  }));
  const sprite=new T.Sprite(mat);
  // 光晕没有实体。让点选和遮挡检测射线落在后面的真实物件上。
  sprite.raycast=()=>{};
  sprite.scale.set(radius,radius,1); sprite.position.set(x,y,z); parent.add(sprite);
  return sprite;
}
export function point(parent,x,y,z,power,dist,color=0xffaf50) {
  const light=new T.PointLight(color,power,dist,1.6);
  light.position.set(x,y,z);
  parent.add(light);
  return light;
}

// 同材质、同形状的静态部件合批。可转动的整件家具和可开合的盖子分别保留坐标系。
export function batch(root) {
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  const batches=new Map();
  root.traverse(obj=>{
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh || Array.isArray(obj.material) ||
        obj.material.transparent || obj.userData.temporary || obj.children.length) return;
    // 合批会把物件移到根下，不能拆走活动件的子网格或把隐藏件重新显示。
    for(let n=obj;n && n!==root;n=n.parent)
      if(!n.visible || n.userData.moving || n.userData.wind || n.userData.worldPick) return;
    const dye=obj.geometry===cube && dyeable.get(obj.material);
    const key=obj.geometry.id+'/'+(dye?'dye-'+dye:obj.material.id);
    if (!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(obj);
  });
  for (const list of batches.values()) {
    if (list.length < 2) continue;
    const first=list[0],mixed=list.some(item=>item.material!==first.material);
    const mat=mixed?boxFinish('#ffffff',dyeable.get(first.material)):first.material;
    const inst=new T.InstancedMesh(first.geometry,mat,list.length);
    inst.castShadow=first.castShadow;inst.receiveShadow=first.receiveShadow;
    list.forEach((item,i)=>{
      inst.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,item.matrixWorld));
      if(mixed) inst.setColorAt(i,item.material.color);
      item.removeFromParent();
    });
    root.add(inst);
  }
}
export function release(root) {
  root.traverse(child=>{
    if (child.isInstancedMesh) child.dispose();
    if (child.isLight) child.dispose();
    if (child.userData.temporary) {
      if (!child.isSprite) child.geometry?.dispose();
      if(Array.isArray(child.material)) child.material.forEach(m=>m.dispose());
      else child.material?.dispose();
    }
  });
  root.clear();
}
