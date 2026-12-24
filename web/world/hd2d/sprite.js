import * as T from '../three.module.js';
import {chainCompile} from './volume.js';

/*
 * 角色精灵受光（3.8 节）。
 * - litSpriteMaterial：仍是 SpriteMaterial（保持图集、拾取与观测接口不变），注入
 *   竖直公告板（脚点贴地、身体竖直，屏幕高度不变）、受光乘子与 1 px 受光边缘光。
 * - spriteDepthMaterial：alphaTest 0.5 的深度材质，挂在朝主光的阴影代理面片上，只进阴影层。
 * - litActor：为单个角色维护受光材质、阴影代理与柔边接触影；受光按最近 4 盏点光 + 半球光 + 主光（含遮挡查询）计算。
 */
export const SHADOW_LAYER=1;

export function litSpriteMaterial(map) {
  const material=new T.SpriteMaterial({map,alphaTest:.5,transparent:false,depthWrite:true,toneMapped:false});
  const uniforms={hdLight:{value:new T.Color(1,1,1)},hdRim:{value:new T.Color(0,0,0)},
    hdRimDir:{value:new T.Vector2(1,0)},hdEdge:{value:new T.Color(0,0,0)},hdTexel:{value:new T.Vector2(1/64,1/64)},hdUpright:{value:1},hdDepthBias:{value:0}};
  material.userData.hd2d=uniforms;
  material.userData.hd2dLit=true;
  chainCompile(material,'hd2d-sprite',shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='uniform float hdUpright;\nuniform float hdDepthBias;\n'+shader.vertexShader.replace('mvPosition.xy += rotatedPosition;',`
      // 竖直公告板：沿世界上方向立起，按视角补偿高度，屏幕上的像素比例不变。
      vec3 hdUp=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);
      float hdK=1.0/max(0.5,hdUp.y);
      mvPosition.x+=rotatedPosition.x;
      mvPosition.xyz+=mix(vec3(0.0,1.0,0.0),hdUp*hdK,hdUpright)*rotatedPosition.y;
    `).replace('gl_Position = projectionMatrix * mvPosition;',`
      gl_Position = projectionMatrix * mvPosition;
      // 楼梯护靴：只把深度朝镜头前移 hdDepthBias 米，屏幕 xy 与世界坐标不变，越过紧邻高阶立面。
      if(hdDepthBias>0.0) {
        vec4 hdNear=projectionMatrix*vec4(mvPosition.xy,min(-0.1,mvPosition.z+hdDepthBias),1.0);
        gl_Position.z=hdNear.z/hdNear.w*gl_Position.w;
      }
    `);
    shader.fragmentShader='uniform vec3 hdLight;\nuniform vec3 hdRim;\nuniform vec3 hdEdge;\nuniform vec2 hdRimDir;\nuniform vec2 hdTexel;\n'+
      shader.fragmentShader.replace('outgoingLight = diffuseColor.rgb;',`
      outgoingLight = diffuseColor.rgb*hdLight;
      #ifdef USE_MAP
        // 朝光一侧的相邻纹素透明时，本纹素就是受光轮廓，加 1 px 边缘光。
        float hdOut=texture2D(map,vMapUv+hdRimDir*hdTexel).a;
        outgoingLight+=hdRim*(1.0-step(0.5,hdOut));
        // 暗街与强背光：肩侧、靴外缘的左右轮廓纹素借邻灯色微补，深衣双靴与暗地分开；上下边不补，足下接触影不受影响。
        float hdSide=step(0.5,texture2D(map,vMapUv+vec2(hdTexel.x,0.0)).a)+step(0.5,texture2D(map,vMapUv-vec2(hdTexel.x,0.0)).a);
        outgoingLight+=hdEdge*min(1.0,2.0-hdSide);
      #endif
    `);
  });
  return material;
}

export function spriteDepthMaterial(map) {
  return new T.MeshDepthMaterial({map,alphaTest:.5,depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
}
function spriteDistanceMaterial(map) {
  return new T.MeshDistanceMaterial({map,alphaTest:.5,side:T.DoubleSide});
}

// 接触影：径向渐变柔边（中心 0.55 → 边缘 0），0.9×0.45 m。
let contactMap=null,contactUsers=0;
function contactTexture() {
  if(contactMap) return contactMap;
  const n=32,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++) {
    const x=(i%n+.5)/n*2-1,y=((i/n|0)+.5)/n*2-1;
    const d=Math.min(1,Math.hypot(x,y));
    data[i*4]=data[i*4+1]=data[i*4+2]=255;
    data[i*4+3]=Math.round(255*(1-d*d)**1.6);
  }
  contactMap=new T.DataTexture(data,n,n);
  contactMap.needsUpdate=true;
  return contactMap;
}
const contactGeometry=()=>new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);

const v=new T.Vector3(),w=new T.Vector3(),sunDir=new T.Vector3(),toLight=new T.Vector3();
const sky=new T.Color(),ground=new T.Color(),sum=new T.Color(),c=new T.Color(),tint=new T.Color();
const caster=new T.Raycaster();
const project=(p,camera,out)=>{out.copy(p).project(camera);return out;};

/**
 * @param {T.Object3D} unit figures.js 的 figure() 返回值
 * @param {T.Object3D} holder 放置阴影代理与接触影的容器（通常是 people 组）
 */
export function litActor(unit,holder) {
  const sprite=unit.userData.sprite;
  const lit=litSpriteMaterial(null);
  const depth=spriteDepthMaterial(null),distance=spriteDistanceMaterial(null);
  const plane=new T.PlaneGeometry(1,1);
  const proxy=new T.Mesh(plane,depth);
  proxy.castShadow=true;proxy.receiveShadow=false;
  proxy.customDepthMaterial=depth;proxy.customDistanceMaterial=distance;
  proxy.layers.set(SHADOW_LAYER);
  proxy.name='hd2d.spriteShadow';
  proxy.raycast=()=>{};
  contactUsers++;
  const ink=new T.MeshBasicMaterial({map:contactTexture(),color:0x080a14,transparent:true,opacity:.55,depthWrite:false,toneMapped:false});
  const contact=new T.Mesh(contactGeometry(),ink);
  contact.scale.set(.9,1,.45);
  const up=new T.Vector3(0,1,0),normal=new T.Vector3();
  contact.renderOrder=-1;
  contact.raycast=()=>{};
  contact.name='hd2d.contact';
  holder.add(proxy,contact);
  let shadowed=0,probeAt=-1;
  // 图集按帧切换材质：每帧把当前帧的贴图搬到本角色的受光材质上。
  function bind() {
    const base=sprite.material;
    if(base===lit) return;
    const map=base.map;
    lit.map=map;depth.map=map;distance.map=map;
    if(lit.userData.mapReady!==!!map) {lit.needsUpdate=depth.needsUpdate=distance.needsUpdate=true;lit.userData.mapReady=!!map;}
    lit.userData.sheet=base.userData.sheet;
    lit.color.copy(base.color);
    sprite.material=lit;
  }
  /**
   * @param {{camera:T.Camera,sun:T.DirectionalLight,hemi:T.HemisphereLight,lights:T.PointLight[],look:object,occluders?:T.Object3D[],seconds?:number,floor?:number}} o
   */
  function update(o) {
    bind();
    const map=lit.map;
    if(map?.image) lit.userData.hd2d.hdTexel.value.set(1/(map.image.width||64),1/(map.image.height||64));
    sprite.updateWorldMatrix(true,false);
    const foot=w.setFromMatrixPosition(sprite.matrixWorld);
    const chest=v.copy(foot);chest.y+=1;
    // 扁平法线朝向镜头（水平分量）。
    const n=new T.Vector3().subVectors(o.camera.position,chest);n.y=0;n.normalize();
    sky.copy(o.hemi.color);ground.copy(o.hemi.groundColor);
    sum.copy(ground).lerp(sky,.5).multiplyScalar(o.hemi.intensity);
    let best=0,back=0;const rim=lit.userData.hd2d.hdRim.value.setRGB(0,0,0);
    const rimDir=lit.userData.hd2d.hdRimDir.value;
    tint.setRGB(0,0,0);
    for(const l of o.lights.slice(0,4)) {
      toLight.subVectors(l.position,chest);
      const d=toLight.length();
      if(l.distance>0 && d>l.distance) continue;
      const window=l.distance>0?Math.max(0,1-(d/l.distance)**4)**2:1;
      // 胸前的点代表整张精灵。用有限受光面积软化贴身点光，远处仍按距离平方衰减。
      let flux=l.intensity*window;
      if(l.isSpotLight) {
        const axis=new T.Vector3().subVectors(l.position,l.target.position).normalize();
        const cosine=toLight.dot(axis)/Math.max(d,.001);
        flux*=T.MathUtils.smoothstep(cosine,Math.cos(l.angle),Math.cos(l.angle*(1-l.penumbra)));
      }
      const e=flux/(d*d+1.44+flux/6);
      const facing=n.dot(toLight.normalize());
      const lambert=.5+.5*facing;
      c.copy(l.color).multiplyScalar(e*lambert);
      sum.add(c);
      tint.add(c.copy(l.color).multiplyScalar(e));
      if(e>best) {
        best=e;back=Math.max(0,-facing);
        const a=project(chest,o.camera,new T.Vector3()),b=project(l.position,o.camera,new T.Vector3());
        rimDir.set(b.x-a.x,b.y-a.y);
        if(rimDir.lengthSq()<1e-8) rimDir.set(0,1);
        rimDir.normalize();
        if(map && map.repeat.x<0) rimDir.x*=-1;
        rim.copy(l.color).multiplyScalar(Math.min(1.4,e*.35)*(o.look?.rim??.55));
      }
    }
    // 主光：每 0.4 s 对场景做一次遮挡查询（脚点上方 1 m 朝主光）。
    sunDir.copy(o.sun.position).sub(o.sun.target.position).normalize();
    const seconds=o.seconds??0;
    if(o.occluders?.length && o.sun.intensity>0 && (probeAt<0 || seconds-probeAt>.4 || seconds<probeAt)) {
      probeAt=seconds;
      caster.set(chest,sunDir);caster.far=60;
      shadowed=caster.intersectObjects(o.occluders,true).some(h=>h.object.visible && !h.object.userData.contact && h.object.material?.transparent!==true)?1:0;
    }
    const sunLambert=.5+.5*Math.max(0,n.dot(sunDir));
    sum.add(c.copy(o.sun.color).multiplyScalar(o.sun.intensity*sunLambert*(1-.8*shadowed)));
    sum.multiplyScalar(1/Math.PI);
    // 暗部微补：照度低于 0.42 时按差额借邻灯色（无灯借天光）抬一小截，强背光再加一点；
    // 门口等已亮处差额为 0，不会洗白。主光遮挡、足下接触影仍照常。
    const lum=.2126*sum.r+.7152*sum.g+.0722*sum.b;
    const tintMax=Math.max(tint.r,tint.g,tint.b);
    if(tintMax>1e-4) tint.multiplyScalar(1/tintMax);
    else tint.copy(sky).lerp(ground,.3).multiplyScalar(1/Math.max(1e-4,sky.r,sky.g,sky.b));
    const dark=Math.min(1,Math.max(0,(.42-lum)/.32));
    // 背光补边只在中暗处生效，明亮门口整体照度高，背光项归零。
    back*=Math.min(1,Math.max(0,(.9-lum)/.5));
    sum.add(c.copy(tint).multiplyScalar(Math.max(0,.42-lum)*.42*(1+.6*back)));
    lit.userData.hd2d.hdEdge.value.copy(tint).multiplyScalar((.03+.08*Math.max(dark,back*.8))*Math.max(dark,back)*((o.look?.rim??.55)/.55));
    // 精灵不经材质色调映射。叠灯后按最亮通道等比收光，峰值渐近 1.40，保留灯色和独立描边。
    const peak=Math.max(sum.r,sum.g,sum.b);
    if(peak>1.02) sum.multiplyScalar((1.02+.38*(1-Math.exp((1.02-peak)/.38)))/peak);
    const floor=o.floor??.2;
    lit.userData.hd2d.hdLight.value.setRGB(Math.max(floor,sum.r),Math.max(floor,sum.g),Math.max(floor*1.05,sum.b));
    if(o.sun.intensity>.4 && best<o.sun.intensity*.6) {
      // 白天无近灯时，边缘光来自主光，强度减弱到 0.2。
      const a=project(chest,o.camera,new T.Vector3()),b=project(v.copy(chest).addScaledVector(sunDir,5),o.camera,new T.Vector3());
      rimDir.set(b.x-a.x,b.y-a.y).normalize();
      if(map && map.repeat.x<0) rimDir.x*=-1;
      rim.copy(o.sun.color).multiplyScalar(.2*(o.look?.day?1:.6));
    }
    // 阴影代理：竖直面片朝向主光水平方向，尺寸与锚点与精灵一致。
    const sx=sprite.scale.x,sy=sprite.scale.y*(1/Math.max(.5,Math.cos(o.elevation??.54)));
    proxy.scale.set(sx,sy,1);
    proxy.rotation.set(0,Math.atan2(sunDir.x,sunDir.z),0);
    const right=new T.Vector3(1,0,0).applyEuler(proxy.rotation);
    proxy.position.copy(foot).addScaledVector(right,(.5-sprite.center.x)*sx);
    proxy.position.y+=(.5-sprite.center.y)*sy;
    proxy.visible=sprite.visible && !!map;
    const support=o.support;
    normal.copy(support?.normal??up).normalize();
    contact.quaternion.setFromUnitVectors(up,normal);
    contact.position.set(foot.x,support?.y??foot.y,foot.z).addScaledVector(normal,.012);
    contact.visible=sprite.visible && support!==null;
    contact.userData.surface=support?.surface;
    // 高架踏面只保留贴地的接触影，避免在下层路面投出第二个身影。
    proxy.visible &&= !support?.elevated;
  }
  return {
    lit,update,
    dispose() {
      proxy.removeFromParent();contact.removeFromParent();
      plane.dispose();lit.dispose();depth.dispose();distance.dispose();
      contact.geometry.dispose();ink.dispose();
      if(--contactUsers<=0 && contactMap) {contactMap.dispose();contactMap=null;contactUsers=0;}
    }
  };
}
