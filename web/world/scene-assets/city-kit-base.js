import * as T from '../three.module.js';
import {stableCode} from './layout.js';
import {applySurface} from '../hd2d/surface.js';
import {acquireSurface,baseMaterial as fallback,kitRevision,instantiate,disposeModel,modelFor,modelSpec} from './models.js';

/**
 * 主城环境件。局部 Y 向上，正面 +Z，角度一律弧度，单位与现有渲染网格相同。
 * 只交静态模型，不改可走面、脚点或光源配额。需独立让视、拾取或旋转的部件单独建 kit。
 * const node=frame.fixed('street/lamps',[street,seed],()=>{
 *   const k=createCityKit({seed});
 *   for(const {x,y,z} of sockets) k.add('gasLamp',{x,y,z});
 *   return k.finish();
 * },disposeCityKit);
 * root.add(node); sections.push(node);
 */
const {sin,cos,PI,hypot,abs,floor}=Math,TAU=2*PI,both=[-1,1];
const clamp=x=>Math.max(0,Math.min(1,x));
const circle=(i,n,r,y=0,a=0)=>[r*cos(a+i*TAU/n),y,r*sin(a+i*TAU/n)];
const white=0xffffff;
const materials={
  // 底色、天气响应、粗糙度、金属度、起伏、重复周期（前 19 项严格保持 P1 首版不变，后 27 项为增量扩充）
  stone:[0xb9a792,'stone',.91,0,.046,2], basalt:[0x534f58,'stone',.84,0,.047,2],
  brick:[0xbf6248,'stone',.89,0,.038,2], marble:[0xf6e2c4,'stone',.39,0,.013,2],
  tile:[0x404556,'tile',.52,.12,.032,1.5], wood:[0xa36640,'wood',.73,0,.027,1.4],
  bark:[0x754333,'wood',.95,0,.09,2], leaf:[0x639065,'leaf',.82,0,.036,1.4],
  copper:[0xd7824c,'metal',.39,.83,.016,1], iron:[0x555460,'metal',.55,.78,.018,1],
  gold:[0xffc469,'metal',.28,.87,.01,.7], glass:[0xb8eaf1,'glass',.18,.19,.004,1],
  light:[0xffebaf,'glass',.24,.06,.009,.6], paper:[0xffe3b1,'cloth',.84,0,.009,.65],
  velvet:[0xfff5ed,'cloth',.93,0,.014,.9], water:[0x6fc3bd,'glass',.19,.2,.013,1.6],
  lacquer:[0xde3822,'wood',.31,.13,.009,1],
  daylight:[0xc0e5f8,'glass',.42,.03,.019,1.2],
  crystal:[0xdeebff,'glass',.17,.19,.006,.8],
  // 扩充材质（共 46 种，统一挂载 finishResponse 天气干/湿/雪响应，另含显式雪/冰/苔/泥/湿石/灰烬/彩璃等变体）
  snow:[0xeaf1f7,'earth',.88,0,.03,1.6], ice:[0xaed9eb,'glass',.14,.12,.012,1.2],
  frost:[0xd3e6f2,'stone',.56,.05,.022,1.5], moss:[0x4b6e49,'leaf',.91,0,.052,1.4],
  mud:[0x5b4636,'earth',.96,0,.06,1.6], slate:[0x5b6472,'tile',.64,.08,.034,1.6],
  thatch:[0xc6a15e,'wood',.95,0,.068,1.5], plaster:[0xe6dccb,'stone',.86,0,.018,1.8],
  soot:[0x2f2d32,'stone',.94,0,.042,1.6], mortar:[0x9c9284,'stone',.92,0,.032,1.5],
  stainedGlass:[0xd07ab8,'glass',.2,.16,.008,.9], rust:[0x8c472d,'metal',.82,.42,.044,1.2],
  brass:[0xd8ad56,'metal',.32,.86,.012,.9], bronze:[0x8c6d42,'metal',.46,.76,.02,1.1],
  sandstone:[0xd4b687,'stone',.9,0,.044,2], granite:[0x818389,'stone',.82,0,.05,2],
  cedarWood:[0x8b4c32,'wood',.78,0,.034,1.5], bamboo:[0xb7a663,'wood',.54,0,.022,1.1],
  parchment:[0xf0dfb8,'cloth',.86,0,.012,.8], obsidian:[0x25242d,'glass',.22,.28,.014,1.4],
  cinder:[0x493b37,'earth',.93,0,.062,1.5], ash:[0x7e7975,'earth',.95,0,.036,1.6],
  darkWood:[0x563928,'wood',.76,0,.03,1.4], weatheredStone:[0x888177,'stone',.93,0,.058,2],
  copperPatina:[0x589485,'metal',.68,.46,.028,1.2], snowRoof:[0xdfe9f2,'tile',.78,0,.036,1.6],
  wetCobble:[0x646269,'stone',.36,.16,.042,1.8]
};
export const cityMaterials=Object.freeze(Object.keys(materials));

function randomFor(seed) {
  let state=stableCode(seed);
  return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
}

// 离散色阶、磨损和起伏共用同一张周期高度场。红通道浮雕，绿粗糙度，蓝金属度。
function surfaceMaps(kind,size,seed) {
  const [base,,rough]=materials[kind],rng=randomFor(kind+'/'+seed);
  const color=new Uint8Array(size*size*4),relief=new Uint8Array(size*size*4);
  const noise=Float32Array.from({length:4096},rng);
  const n=(x,y)=>noise[(floor(x)&63)+64*(floor(y)&63)];
  const rgb=[base>>16,(base>>8)&255,base&255];
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=i*64/size,y=j*64/size,k=4*(i+j*size),a=x*TAU/64,b=y*TAU/64;
    const fine=n(x,y),fleck=n(x/2,y/2),patina=sin(a*2+cos(b*3))+cos(b*4+sin(a*3));
    let shade=.9+.12*fine,h=.47+.09*fleck,wear=0,stain=0;
    if(['brick','stone','basalt','tile','slate','sandstone','granite','weatheredStone','wetCobble','snowRoof','mortar'].includes(kind)) {
      const roof=kind==='tile' || kind==='slate' || kind==='snowRoof',w=roof?8:16,d=kind==='brick'?8:roof?16:64/6;
      const row=floor(y/d),offset=roof?0:(row&1)*w/2;
      const u=(x+offset)%w,v=y-row*d;
      const grit=n(floor((x+offset)/w)%(64/w),row);
      const edge=Math.min(u,v,w-u,d-v);
      const gap=edge<.76+(fine<.11?.74:0);
      h=gap?.12:.54+.1*grit+.04*fleck;
      shade=gap?(kind==='brick'?.69:.51):.78+.24*grit+.12*fine+.061*patina;
      if(!gap && (v<2 || u<2)) shade+=.19;
      if(!gap && (v>d-2 || u>w-2)) shade-=.14;
      if(roof) {
        h+=.25*cos(TAU*u/w)+.14*v/d;
        shade+=.26*cos(TAU*(u-1)/w)+(v<2?.31:0);
      }
      if(kind==='snowRoof') {shade+=.16;h+=.12*fleck;}
      if(kind==='wetCobble' && !gap) shade+=patina>.4?.14:-.08;
      if(gap && kind==='brick') stain=.44;
    } else if(['wood','bark','lacquer','cedarWood','darkWood','bamboo','thatch'].includes(kind)) {
      const bark=kind==='bark' || kind==='thatch',u=bark?b:a,v=bark?a:b;
      const grain=sin(v*9+1.3*sin(u*2+v)+.48*cos(5*u+4*v));
      const knot=sin(3*v+2*sin(u)+.55*sin(3*u+v));
      h=.52+.18*grain+.11*knot+.05*fine;
      shade+=((grain<-.75?-.25:grain*.12)+.13*knot+.04*patina)*(kind==='lacquer'?.27:1);
      if(kind==='bamboo' && y%16<2) {shade*=.72;h+=.16;}
      if(bark && grain<-.86) {h=.13;shade*=.6;}
    } else if(['copper','iron','gold','brass','bronze','rust','copperPatina'].includes(kind)) {
      wear=clamp((patina+.57*fleck-.94)*.84);
      stain=kind==='copper'?wear*.88:kind==='copperPatina'?.65:kind==='rust'?.52:0;
      shade+=.07*patina-.22*wear+(n(x/8,y)>.95?.24:0);
      h+=.09*wear;
      if((kind==='iron' || kind==='bronze') && (x%32<1 || y%32<1)) {shade*=.62;h=.23;}
    } else if(['leaf','moss'].includes(kind)) {
      const v=y%8,u=(x+floor(y/8)*4)%8;
      const vein=abs(u-4)+abs(v-4)*.64;
      shade+=vein>3?-.29:.18-.04*vein;
      shade+=.16*patina+.19*(fleck-.5);h+=shade*.22;
    } else if(['marble','plaster','obsidian'].includes(kind)) {
      const vein=abs(sin(2*a+3*b+1.6*sin(b*3)+.47*sin(a*4-b)+.09*fine));
      shade+=vein<.065?-.33:vein<.19?-.13:.036*patina;
    } else if(['glass','water','light','daylight','crystal','ice','stainedGlass'].includes(kind)) {
      const wave=kind==='water'?cos(9*b+sin(4*a+b)+.54*sin(a*3)):sin(3*a+2*b);
      h+=.22*wave;shade+=wave>.89?.21:.051*patina;
      if(kind==='stainedGlass' && (x%16<1 || y%16<1)) {shade*=.45;h=.2;}
      if(kind==='daylight' || kind==='ice') {
        const seam=sin(4*a+cos(5*b)+sin(a+3*b)+.2*fleck);
        shade+=seam<-.92?-.44:seam>.66?.16:0;
        h+=seam*.18;
      }
    } else if(['snow','frost','mud','cinder','ash','soot'].includes(kind)) {
      const drift=sin(2*a+cos(2*b))+cos(3*b+sin(2*a));
      shade+=.14*(fleck-.5)+.09*drift+(kind==='snow'?.08:0);
      h+=.24*fleck+.12*drift;
      if(kind==='cinder' && fine>.93) {shade+=.35;h+=.18;}
    } else {
      const thread=(floor(x)+floor(y))%2;
      shade+=.062*thread+.035*patina;
      h+=.091*thread;
      if(kind==='velvet') {
        const diamond=abs(x%16-8)+abs(y%16-8);
        shade+=diamond===8?-.19:diamond===7?.093:0;
        if(diamond===0) {shade*=.61;h=.21;}
      }
      if((kind==='paper' || kind==='parchment') && y%8<1) shade*=.84;
    }
    shade=Math.round(shade*14)/14;
    for(let c=0;c<3;c++) {
      const oxide=kind==='brick'?[189,151,115]:[67,137,116];
      color[k+c]=Math.min(255,Math.max(0,shade*((1-stain)*rgb[c]+stain*oxide[c])));
    }
    relief[k]=255*clamp(h);
    relief[k+1]=255*clamp(rough+.12*(fine-.5)+wear*.29);
    relief[k+2]=255*(1-.78*wear);
    color[k+3]=relief[k+3]=255;
  }
  const texture=data=>{
    const tex=new T.DataTexture(data,size,size);
    tex.magFilter=T.NearestFilter;tex.minFilter=T.NearestMipmapLinearFilter;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  };
  const map=texture(color);map.colorSpace=T.SRGBColorSpace;
  return [map,texture(relief)];
}

const glassOpacity={glass:.4,stainedGlass:.68,ice:.76,frostedGlass:.65,stainedAmber:.68};
const translucent=(kind,spec)=>!!spec?.transparent || Object.hasOwn(glassOpacity,kind);
// 整条贴图链不可用时仍按原材质响应天气。这里只列 finish 与基础材质不同的项。
const finishOverrides={
  wallpaper:'cloth',shoji:'glass',mossJoint:'stone',sandRipple:'earth',cedarShingle:'tile',
  washiPanel:'glass',terrazzo:'stone',ropeHemp:'cloth',sylvaneRoofBark:'tile',
  blackwellShale:'stone',mornhallOreVein:'stone',mornhallFloorShale:'stone'
};

/**
 * @param {string} kind cityMaterials 或 extras 中的材料名。
 * @param {{size?:number,seed?:string|number}} options 32–256 像素方形周期图。独立创建，归调用者。
 * @returns {T.MeshStandardMaterial} 可用实例色染色，释放调用 disposeCityMaterial。
 */
export function cityMaterial(kind,options={}) {
  return hd2dMaterial(kind,options);
}

const surfaceLeases=new WeakMap(),disposed=new WeakSet();
export function hd2dMaterial(kind,options={}) {
  const original=fallback(kind);
  if(!Object.hasOwn(materials,original)) throw new RangeError('未知城市材质 '+kind);
  const lease=acquireSurface(kind);
  if(!lease) {
    const mat=proceduralMaterial(original,options,kind);
    if(options.glb) {
      // 即便该材质包损坏，GLB 的 COLOR_0 依然是间接光遮蔽，不是漫反射颜色。
      mat.vertexColors=true;
      mat.customProgramCacheKey=()=>'city-glb-fallback';
      mat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','')
          .replace('#include <aomap_fragment>',[
            '#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)',
            'reflectedLight.indirectDiffuse*=vColor.r; reflectedLight.indirectSpecular*=vColor.r;',
            '#endif'].join('\n'));
      };
    }
    return mat;
  }
  const {spec,maps,shared}=lease;
  const glass=translucent(kind,spec),emit=!!maps.emissive;
  const mat=new T.MeshStandardMaterial({
    name:kind==='leaf'?'spruce':'city/'+kind,
    map:maps.albedo,normalMap:maps.normal,normalScale:new T.Vector2().setScalar(spec.normalScale??1),
    aoMap:maps.orm,roughnessMap:maps.orm,metalnessMap:maps.orm,roughness:1,metalness:spec.metalness??0,
    transparent:glass,opacity:glass?spec.opacity??1:1,depthWrite:!glass,alphaTest:kind==='grass'?.5:0,
    vertexColors:!!options.glb,
    side:glass || ['daylight','grass','leaf'].includes(kind)?T.DoubleSide:T.FrontSide,
    emissiveMap:maps.emissive??null,emissive:emit?white:0,emissiveIntensity:emit?spec.emissiveIntensity??1:0
  });
  mat.userData.finish=spec.finish??materials[original][1];
  surfaceLeases.set(mat,lease);
  return applySurface(mat,{...spec,kind,baseColor:spec.baseColor??materials[original][0],
    glb:options.glb,bands:options.bands,tint:options.tint},shared);
}

function proceduralMaterial(kind,{size=64,seed=1}={},requested=kind) {
  if(!Object.hasOwn(materials,kind)) throw new RangeError('未知城市材质 '+kind);
  const [,finish,,metalness,bumpScale]=materials[kind];
  const [map,relief]=surfaceMaps(kind,Math.min(256,Math.max(32,Math.round(size)||64)),seed);
  const glass=translucent(requested);
  const mat=new T.MeshStandardMaterial({
    // 现场依据材质名识别常绿枝叶，依据金属度区分漆器、瓦和金属。
    name:kind==='leaf'?'spruce':'city/'+kind,map,bumpMap:relief,bumpScale,roughnessMap:relief,metalnessMap:relief,
    roughness:1,metalness,
    transparent:glass,opacity:glassOpacity[requested]??1,depthWrite:!glass,
    side:glass || kind==='daylight'?T.DoubleSide:T.FrontSide,
    emissive:({light:0xffaf4c,paper:0xe57838,water:0x275858,daylight:0xc2e7ff,crystal:0x8bbde0,stainedGlass:0x7e426c,cinder:0x882c12})[kind]??0,
    emissiveIntensity:kind==='light'?.83:kind==='daylight'?.57:kind==='cinder'?.32:.23
  });
  mat.userData.finish=finishOverrides[requested]??finish;
  return mat;
}

/** @param {T.Material} mat 独立生成的材质。打包通道只释放一次。 */
export function disposeCityMaterial(mat) {
  if(!mat || disposed.has(mat)) return;
  disposed.add(mat);
  const lease=surfaceLeases.get(mat);
  if(lease) {
    surfaceLeases.delete(mat);
    lease.release();
  } else {
    for(const t of new Set([mat.map,mat.bumpMap,mat.normalMap,mat.aoMap,mat.roughnessMap,mat.metalnessMap,mat.emissiveMap]))
      t?.dispose();
  }
  mat.dispose();
}

function shadowMaterial() {
  const mask=new Uint8Array(32*32*4);
  for(let i=0;i<1024;i++) {
    const d=hypot(i%32-15.5,(i>>5)-15.5)/16;
    mask[i*4+3]=Math.round(109*clamp(1-d*d)**2);
  }
  const map=new T.DataTexture(mask,32,32);map.needsUpdate=true;
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
}

const shared=new Map(),owners=new WeakMap(),borrowed=new WeakMap();
function take(key,make) {
  if(!shared.has(key)) shared.set(key,{value:make(),refs:0});
  const item=shared.get(key);item.refs++;return item.value;
}
function giveBack(key) {
  const entry=shared.get(key);
  if(!--entry.refs) {disposeCityMaterial(entry.value);shared.delete(key);}
}

// 同一材质的环饰、锥度不同的柱件经常共用索引和纹理坐标。实例各选一套原始
// 顶点和法线，颜色、阴影和投影都使用同一几何。组数有界，避免大纹理和过长的着色器循环。
function appendProfiles(mat,groups,append) {
  for(const family of groups.values()) {
    for(let start=0;start<family.length;) {
      let count=0,end=start;
      while(end<family.length && end<start+8 && count+family[end].length<=2048)count+=family[end++].length;
      if(end<start+2) {
        const batch=family[start++];
        append(mat,batch[0].shape,batch);
        continue;
      }
      const sets=family.slice(start,end);
      const shape=sets[0][0].shape.clone();
      for(const key of ['position','normal']) {
        shape.morphAttributes[key]=sets.slice(1).map(items=>items[0].shape.attributes[key].clone());
      }
      // 包围球包含所有轮廓。实例使用独热权重，不在两种图元之间插值。
      shape.computeBoundingBox();
      shape.computeBoundingSphere();
      const list=sets.flatMap((items,i)=>{
        const weights=sets.slice(1).map((_,j)=>Number(i===j+1));
        for(const item of items)item.morphTargetInfluences=weights;
        return items;
      });
      append(mat,shape,list);
      start=end;
    }
  }
}

/** @param {T.Group} root finish() 返回的根或其父组。供 frame.fixed 回收，避免触碰旁支材质。 */
export function disposeCityKit(root) {
  root.traverse(node=>{
    disposeModel(node);
    const release=owners.get(node);
    if(release) {owners.delete(node);release();}
  });
}

/**
 * 像素人等动态件装配后会永久改挂自己的材质。在首次挂载前退还已无网格使用的共享材质，
 * 免得上一街区的贴图被这份空引用留到整城退出。仍在使用的材质和其他持有者不受影响。
 * @param {T.Group} root finish() 返回的根。
 */
export function settleCityKit(root) {
  const refs=borrowed.get(root);
  if(!refs) return;
  const used=new Set();
  root.traverse(node=>{for(const mat of [node.material].flat()) if(mat) used.add(mat);});
  const idle=refs.filter(key=>!used.has(shared.get(key).value));
  if(!idle.length) return;
  const kept=refs.filter(key=>!idle.includes(key));
  refs.splice(0,refs.length,...kept);
  for(const key of idle) giveBack(key);
}

// 两级日照和灯的六个面只读实体轮廓。按空间格与剔面方式合并深度网格，
// 街区投影保留每个剖切组的连续索引段。引用随深度网格释放，不进入 userData 或存档。
const shadowRanges=new WeakMap();
export const cityShadowRanges=batch=>shadowRanges.get(batch);

// 不跨运动节点。透明、镂空、变形和自定义深度件继续使用各自的投影路径。
// 第三参仍接受旧版独立投影根。已定位的场景用 {localToRoot:true,parent:root}。
export function batchCityShadows(root,shadowLayer,options={}) {
  const parent=options.isObject3D?options:options.parent??root;
  const localToRoot=!options.isObject3D && options.localToRoot;
  const cellSize=options.cellSize??16;
  let inverse;
  if(localToRoot) {
    root.updateWorldMatrix(true,true,true);
    if(!root.matrixWorld.determinant()) return;
    inverse=root.matrixWorld.clone().invert();
  } else root.updateMatrixWorld(true);
  const cells=new Map(),materials=new Map(),group=new T.Group(),sources=[];
  const pos=new T.Vector3(),instance=new T.Matrix4();
  const street=parent===root&&!localToRoot;
  const collect=(node,owner=root)=>{
    if(node.userData.moving||!node.visible) return;
    if(street&&(node.userData.cutKind||node.name.startsWith('far-bank/'))) owner=node;
    for(const child of node.children) collect(child,owner);
    if(!node.isMesh||!node.castShadow) return;
    const m=node.material,g=node.geometry;
    if(node.layers.mask===8 && !localToRoot) {node.castShadow=false;return;}
    if(node.layers.mask!==1||!m.isMeshStandardMaterial||m.transparent||m.alphaTest||m.alphaMap||
       m.displacementMap||node.customDepthMaterial||node.customDistanceMaterial||
       g.morphAttributes.position||node.isSkinnedMesh||g.drawRange.count!==Infinity) return;
    if(!g.boundingSphere) g.computeBoundingSphere();
    const side=m.shadowSide??m.side;
    const base=node.matrixWorld.clone();
    if(inverse) base.premultiply(inverse);
    for(let i=0;i<(node.isInstancedMesh?node.count:1);i++) {
      let matrix=base;
      if(node.isInstancedMesh) {node.getMatrixAt(i,instance);matrix=base.clone().multiply(instance);}
      pos.copy(g.boundingSphere.center).applyMatrix4(matrix);
      const key=[side,Math.floor(pos.x/cellSize),Math.floor(pos.z/cellSize)].join('/');
      if(!cells.has(key)) cells.set(key,{side,parts:[],vertices:0,indices:0});
      const cell=cells.get(key);
      cell.parts.push({g,matrix,owner});
      cell.vertices+=g.attributes.position.count;
      cell.indices+=(g.index??g.attributes.position).count;
    }
    sources.push(node);
  };
  collect(root);
  if(!cells.size) return;
  group.name='静态投影';
  owners.set(group,()=>{
    for(const source of sources) source.castShadow=true;
    for(const mesh of group.children) mesh.geometry.dispose();
    for(const material of materials.values()) material.dispose();
  });
  for(const {side,parts,vertices,indices} of cells.values()) {
    const points=new Float32Array(vertices*3),faces=vertices>=65535?new Uint32Array(indices):new Uint16Array(indices);
    let base=0,offset=0;
    const ranges=[];
    for(const {g,matrix,owner} of parts) {
      if(street&&ranges.at(-1)?.node!==owner) ranges.push({node:owner,start:offset});
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++) pos.fromBufferAttribute(p,i).applyMatrix4(matrix).toArray(points,(base+i)*3);
      for(let i=0;i<(g.index??p).count;i++) faces[offset++]=base+(g.index?g.index.getX(i):i);
      base+=p.count;
    }
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.BufferAttribute(points,3));
    shape.setIndex(new T.BufferAttribute(faces,1));
    shape.computeBoundingSphere();
    if(!materials.has(side)) materials.set(side,new T.MeshBasicMaterial({side}));
    const mesh=new T.Mesh(shape,materials.get(side));
    if(ranges.some(r=>r.node!==root)) shadowRanges.set(mesh,ranges);
    mesh.layers.set(shadowLayer);
    mesh.castShadow=true;
    mesh.raycast=()=>{};
    mesh.userData.noPick=true;
    group.add(mesh);
  }
  parent.add(group);
  for(const source of sources) source.castShadow=false;
  return group;
}

function bake(entries) {
  const pos=[],uv=[],normal=[],color=[],indices=[],bands=[];
  const p=new T.Vector3(),n=new T.Vector3(),basis=new T.Matrix3();
  const box=new T.Box3(),pbr=kitRevision()>0;
  for(const {shape,matrix,dye,repeat} of entries) {
    const a=shape.attributes,base=pos.length/3;
    basis.getNormalMatrix(matrix);
    if(pbr) {
      if(!shape.boundingBox) shape.computeBoundingBox();
      box.copy(shape.boundingBox).applyMatrix4(matrix);
    }
    for(let i=0;i<a.position.count;i++) {
      if(pbr) bands.push(box.min.y,box.max.y);
      p.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
      n.fromBufferAttribute(a.normal,i).applyNormalMatrix(basis);
      pos.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);color.push(dye.r,dye.g,dye.b);
      const [u,v]=repeat?repeat(a.normal.getX(i),a.normal.getY(i)):[1,1];
      uv.push(a.uv.getX(i)*u,a.uv.getY(i)*v);
    }
    if(shape.index) for(const index of shape.index.array) indices.push(base+index);
    else for(let j=0;j<a.position.count;j++) indices.push(base+j);
  }
  const g=new T.BufferGeometry();
  if(pbr) g.setAttribute('hdBands',new T.Float32BufferAttribute(bands,2));
  for(const [name,data,stride] of [['position',pos,3],['uv',uv,2],['normal',normal,3],['color',color,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,stride));
  g.setIndex(indices);g.computeBoundingSphere();
  return g;
}

// 旧城市蓝图按角色指定主体、收边的用料，GLB 的槽位使用裸材质名。
const palette={
  arch:['stone','marble'],vaultRib:['stone','gold'],column:['marble','stone'],
  straightStair:['stone','iron'],switchbackStair:['stone','iron'],spiralStair:['iron','wood'],
  railing:['iron','stone'],pitchedRoof:['tile','wood'],hipRoof:['slate','copper'],pagodaRoof:['tile','lacquer'],
  stainedWindow:['stone'],paperWindow:['darkWood'],glassWindow:['wood','stone'],doorFrame:['stone','darkWood'],
  cableCar:['lacquer'],balcony:['stone','iron'],signboard:['wood','iron'],marketStall:['velvet'],stoneArchway:['stone']
};

// Three 对整个 InstancedMesh 做一次视锥测试。只拆昂贵且跨街的队列，
// 让主相机和灯光各自剔除远处的副本。小批次、局部构件仍合在一起。
function spatialBatches(shape,list) {
  const unit=(shape.index??shape.attributes.position).count/3;
  const batches=[];
  function split(items) {
    if(items.length>1 && items.length*unit>16384) {
      let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
      for(const {matrix} of items) {
        const x=matrix.elements[12],z=matrix.elements[14];
        x0=Math.min(x0,x);x1=Math.max(x1,x);
        z0=Math.min(z0,z);z1=Math.max(z1,z);
      }
      if(Math.max(x1-x0,z1-z0)>18) {
        const alongX=x1-x0>z1-z0,axis=alongX?12:14;
        const mid=alongX?(x0+x1)/2:(z0+z1)/2,left=[],right=[];
        for(const item of items) (item.matrix.elements[axis]<mid?left:right).push(item);
        if(left.length && right.length) {
          split(left);split(right);
          return;
        }
      }
    }
    batches.push(items);
  }
  split(list);
  return batches;
}

// 一次放置对应一件灯具。只合并光源，灯罩和每个发光芯的几何均保留。
function placeLights(lights,specs,{matrix,groupLights,slab,drop}) {
  const position=s=>s.point??s.position??s.at;
  function emit(spec,point) {
    const light={...spec,point:point.applyMatrix4(matrix)};
    if(slab!==undefined) light.slab=slab;
    if(drop!==undefined) light.drop=drop;
    lights.push(light);
  }
  if(groupLights) {
    const center=new T.Vector3(),p=new T.Vector3();
    for(const spec of specs) center.add(p.fromArray(position(spec)));
    center.divideScalar(specs.length);
    const fixture={...specs[0],...groupLights};
    if(fixture.at) fixture.at=center.toArray();
    if(fixture.position) fixture.position=center.toArray();
    emit(fixture,center);
  } else for(const spec of specs) emit(spec,new T.Vector3().fromArray(position(spec)));
}

// 各挂点保留独立变换和光源。空间分批只分实例缓冲，仍共享同一套材质和几何。
function placeModels(root,models,instances) {
  const lights=[],pivots=[],slots=new Map();
  for(const {group,placements} of models.values()) {
    const {model,noPick,layer}=group.userData;
    for(const placement of placements) {
      const {matrix,lit}=placement;
      if(lit && group.userData.lights.length) placeLights(lights,group.userData.lights,placement);
      for(const pivot of group.userData.pivots) pivots.push({model,pivot,matrix});
    }
    const batch=new T.Group();
    batch.name=model;
    batch.layers.mask=group.layers.mask;
    batch.userData={model,noPick,layer};
    // 同一 GLB 的多种换色方案常共用其余材质槽。只在这个静态 kit 内按实际槽合批，
    // 保留透明排序和框景边界。动态件、各户剖切都在独立的 kit 内。
    for(const src of group.children) {
      src.updateMatrix();
      const key=[src.geometry.id,src.material.id,src.layers.mask,noPick,src.castShadow,
        src.material.transparent||layer===2?group.id:0].join('/');
      let slot=slots.get(key);
      if(!slot) {
        slot={src,batch,list:[]};
        slots.set(key,slot);
        if(!batch.parent) root.add(batch);
      }
      for(const {matrix} of placements)
        slot.list.push({matrix:new T.Matrix4().multiplyMatrices(matrix,src.matrix)});
    }
  }
  for(const {src,batch,list} of slots.values()) {
    for(const items of spatialBatches(src.geometry,list)) {
      let mesh;
      if(items.length===1) {
        mesh=new T.Mesh(src.geometry,src.material);
        mesh.matrixAutoUpdate=false;
        mesh.matrix.copy(items[0].matrix);
      } else {
        mesh=new T.InstancedMesh(src.geometry,src.material,items.length);
        items.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix));
        mesh.computeBoundingSphere();
        instances.push(mesh);
      }
      mesh.layers.mask=src.layers.mask;
      mesh.name=src.name;
      mesh.userData={...src.userData};
      mesh.castShadow=src.castShadow;mesh.receiveShadow=src.receiveShadow;
      if(src.userData.noPick) mesh.raycast=()=>{};
      batch.add(mesh);
    }
  }
  root.userData.lights=lights;
  root.userData.cityBatch=true;
  root.userData.pivots=pivots;
}

/**
 * @param {{seed?:string|number,detail?:boolean}} options 分块种子。detail=false 时省略铆钉、花饰等细部。
 * @returns {object} 每组建模完毕调用 finish 一次。box,cylinder,ring 均以中心为原点。
 * box(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,tint=0xffffff)，欧拉角 XYZ。
 * rod(mat,[x,y,z],[x,y,z],radius,tint)，cylinder(mat,x,y,z,topR,bottomR,h,sides=12,tint) 沿 Y 轴。
 * ring(mat,x,y,z,r,tube,rx=0,ry=0,rz=0,tint) 默认 XY 面。contact(x,y,z,w,d) 接触影。
 * ball(mat,x,y,z,rx,ry,rz,tint) 椭球，vault(mat,x,y,z,riseRadius,height) 上半球壳，原点在起拱面。
 * add(kind,{x,y,z,yaw,scale,seed,tier}) 参见 cityParts，scale 可为正数或三轴数组。
 * hasModel(id) 查询完整清单键。addModel(id,{x,y,z,yaw,scale,w,h,d,lod,tint,lights,remap,fallback})
 * groupLights 为 true 或灯光参数对象时取灯芯中心，slab、drop 按放置透传。lights:false 始终禁灯。
 * 缺件时可提供 fallback(k) 在当前父坐标系自行搭建，或在调用前用 hasModel 分支。
 * withTransform({x,y,z,yaw,scale},k=>...) 在局部坐标装配一组图元。所有颜色为 sRGB。
 */
export function createCityKit({seed=1,detail=true,lod=detail?2:0,city,cityId=city,scope}={}) {
  const effectiveDetail=detail && lod>0;
  const shapes=new Map(),bins=new Map(),models=new Map();
  let basis=new T.Matrix4(),closed=false;
  function withTransform({x=0,y=0,z=0,yaw=0,scale=1},draw) {
    const previous=basis;
    const size=Array.isArray(scale)?scale:[scale,scale,scale];
    basis=previous.clone().multiply(new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(...size)).setPosition(x,y,z));
    try {draw(kit);} finally {basis=previous;}
    return kit;
  }
  function piece(mat,id,make,point,scale,rotation,tint=white,repeat) {
    if(closed) throw new Error('城市分块已经合批');
    if(mat!=='shadow' && !Object.hasOwn(materials,fallback(mat))) throw new RangeError('未知城市材质 '+mat);
    if(!shapes.has(id)) shapes.set(id,make());
    const q=rotation.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...rotation));
    const matrix=new T.Matrix4().compose(new T.Vector3(...point),q,new T.Vector3(...scale)).premultiply(basis);
    // 按变换后的竖向跨度区分立柱与贴地件。高架宽板仍需向下投影。
    const shape=shapes.get(id),e=matrix.elements;
    if(!shape.boundingBox) shape.computeBoundingBox();
    const {min,max}=shape.boundingBox;
    const height=abs(e[1])*(max.x-min.x)+abs(e[5])*(max.y-min.y)+abs(e[9])*(max.z-min.z);
    const cast=lod===2 && mat!=='shadow' && !translucent(mat) && !['light','water','daylight'].includes(mat) &&
      (height>=.65 || (height>=.12 && e[13]>.65 && matrix.getMaxScaleOnAxis()>2.5));
    const key=cast?mat:mat+'/flat';
    if(!bins.has(key)) bins.set(key,{mat,cast,groups:new Map()});
    const {groups}=bins.get(key);
    if(!groups.has(id)) groups.set(id,[]);
    groups.get(id).push({shape,matrix,dye:new T.Color(tint),repeat});
    return kit;
  }
  const box=(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,tint=white)=>{
    const pitch=materials[fallback(mat)]?.[5]??1;
    const tile=(nx,ny)=>[Math.max(.2,(nx?d:w)/pitch),Math.max(.2,(ny?d:h)/pitch)];
    return piece(mat,'box',()=>new T.BoxGeometry(),[x,y,z],[w,h,d],[rx,ry,rz],tint,tile);
  };
  const cylinder=(mat,x,y,z,top,bottom,h,sides=12,tint=white)=>{
    const radius=Math.max(top,bottom);
    if(!radius || !h) return kit;
    const a=top/radius,b=bottom/radius,pitch=materials[fallback(mat)]?.[5]??1;
    return piece(mat,'c/'+[a,b,sides],()=>new T.CylinderGeometry(a,b,1,sides),
      [x,y,z],[radius,h,radius],[],tint,()=>[Math.max(1,Math.round(TAU*radius/pitch)),Math.max(.3,h/pitch)]);
  };
  const rod=(mat,a,b,r,tint=white)=>{
    const start=new T.Vector3(...a),dir=new T.Vector3(...b).sub(start),length=dir.length();
    if(length<.00001) return kit;
    const center=start.addScaledVector(dir,.5);
    const turn=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    return piece(mat,'rod',()=>new T.CylinderGeometry(1,1,1,8),center.toArray(),[r,length,r],turn,tint);
  };
  const ring=(mat,x,y,z,r,tube,rx=0,ry=0,rz=0,tint=white)=>{
    const ratio=tube/r,segments=r>.6?32:16;
    return piece(mat,'r/'+[ratio,segments],()=>new T.TorusGeometry(1,ratio,6,segments),
      [x,y,z],[r,r,r],[rx,ry,rz],tint);
  };
  const ball=(mat,x,y,z,w,h,d,tint=white)=>piece(mat,'orb',()=>new T.SphereGeometry(1,10,6),
    [x,y,z],[w,h,d],[],tint);
  const vault=(mat,x,y,z,radius,height)=>piece(mat,'vault',
    ()=>new T.SphereGeometry(1,48,16,0,TAU,0,PI/2),[x,y,z],[radius,height,radius],[],white,
    ()=>[Math.max(1,Math.round(radius*PI/2)),Math.max(1,Math.round(height*.75))]);
  const contact=(x,y,z,w,d)=>piece('shadow','shadow',()=>new T.PlaneGeometry(),
    [x,y+.012,z],[w,d,1],[-PI/2]);
  const hasModel=id=>!!modelSpec(id);
  function queueModel(id,opt) {
    if(closed) throw new Error('城市分块已经合批');
    const spec=modelSpec(id);
    if(!spec) return false;
    const {part}=spec;
    const level=opt.lod??(lod===2?0:1);
    const [body,trim]=palette[part]??[];
    const remap={...opt.remap};
    if(body && opt.mat) remap[body]=opt.mat;
    if(trim && opt.trim) remap[trim]=opt.trim;
    const dim=cityPartDimensions[part]??spec.dimensions;
    const radial=({column:.28,spiralStair:1.5,sundial:2.2,clockFace:1.1})[part];
    const radius=radial && opt.r?opt.r/radial:1;
    const sizes=[opt.w,opt.h,opt.d].map((n,i)=>n!=null && dim?.[i]?n/dim[i]:i===1?1:radius);
    if(part==='giantBell' && opt.scaleBell) for(let i=0;i<3;i++) sizes[i]*=opt.scaleBell;
    let matrix;
    withTransform(opt,()=>{matrix=basis.clone().scale(new T.Vector3(...sizes));});
    const low=spec.dimensions?.[1]*abs(matrix.elements[5])<.65;
    const key=JSON.stringify([id,level,opt.tint,remap,low]);
    let row=models.get(key);
    if(!row) {
      const group=instantiate(id,level,{tint:opt.tint,remap,low,scope});
      if(!group) return false;
      row={group,placements:[]};
      models.set(key,row);
    }
    row.placements.push({matrix,lit:opt.lights!==false,groupLights:opt.groupLights,slab:opt.slab,drop:opt.drop});
    return true;
  }
  const addModel=(id,opt={})=>{
    if(!queueModel(id,opt) && typeof opt.fallback==='function') opt.fallback(kit);
    return kit;
  };
  const add=(kind,opt={})=>{
    if(!Object.hasOwn(parts,kind)) throw new RangeError('未知城市构件 '+kind);
    const tier=Math.max(1,Math.min(3,Math.round(opt.tier??2)));
    const id=modelFor(kind,{tier,city:opt.city??cityId});
    // 自定义步数必须与蓝图逐级对齐，不能把非标准梯段拉伸成固定步数。
    if(id && (opt.steps==null || opt.steps===({straightStair:12,spiralStair:16})[kind]) && queueModel(id,opt))
      return kit;
    const rng=randomFor(opt.seed??[seed,kind,opt.x??0,opt.y??0,opt.z??0].join('/'));
    return withTransform(opt,()=>parts[kind](kit,tier,rng,opt));
  };
  function finish() {
    if(closed) throw new Error('同一城市分块只能提交一次');
    closed=true;
    const root=new T.Group(),geometry=new Set(),refs=[],instances=[];
    root.name='城市环境件';
    const append=(kind,shape,list,cast)=>{
      const shadow=kind==='shadow',key=[scope,kitRevision(),kind].join('/')+(list?'/instance':'/mesh');
      geometry.add(shape);
      const material=take(key,()=>{
        const m=shadow?shadowMaterial():cityMaterial(kind,{bands:!list});
        m.vertexColors=!list;
        return m;
      });
      refs.push(key);
      const mesh=list?new T.InstancedMesh(shape,material,list.length):new T.Mesh(shape,material);
      if(list) {
        list.forEach((item,i)=>{
          mesh.setMatrixAt(i,item.matrix);mesh.setColorAt(i,item.dye);
          if(item.morphTargetInfluences)mesh.setMorphAt(i,item);
        });
        if(mesh.morphTexture)mesh.morphTexture.needsUpdate=true;
        mesh.computeBoundingSphere();instances.push(mesh);
      }
      mesh.name='city/'+kind;
      mesh.userData.finish=material.userData.finish;
      mesh.castShadow=cast;
      mesh.receiveShadow=!shadow;
      if(shadow) {mesh.userData.contact=true;mesh.raycast=()=>{};}
      root.add(mesh);
    };
    function buildBin({mat,cast,groups}) {
      const singles=[],profiles=new Map(),small=[];
      // 同材质的短实例队列会各占一次绘制和投影。限制展开的顶点量，
      // 保留透明件的排序、接触影及带多套轮廓的实例纹理。
      const submit=(kind,shape,list)=>{
        if(kind!=='shadow' && !translucent(kind) && !list[0].morphTargetInfluences &&
           list.length*shape.attributes.position.count<=4096) small.push(list);
        else for(const batch of spatialBatches(shape,list)) append(kind,shape,batch,cast);
      };
      for(const [id,items] of groups) {
        // 大墙面和树干保留真实纹理尺度。金属扣件与短梁等重复件复用单位网格。
        const repeated=[];
        for(const item of items) {
          const large=item.repeat && item.matrix.getMaxScaleOnAxis()>materials[fallback(mat)][5]*1.4;
          (large?singles:repeated).push(item);
        }
        if(repeated.length<6 && id!=='shadow') {singles.push(...repeated);continue;}
        const shape=items[0].shape,p=shape.parameters;
        const profile=shape.type==='CylinderGeometry'?['c',p.radialSegments,p.radiusTop===0,p.radiusBottom===0].join('/'):
          shape.type==='TorusGeometry'?['r',p.radialSegments,p.tubularSegments].join('/'):null;
        if(!profile)submit(mat,shape,repeated);
        else {
          if(!profiles.has(profile))profiles.set(profile,[]);
          profiles.get(profile).push(repeated);
        }
      }
      appendProfiles(mat,profiles,submit);
      if(!singles.length && small.length===1) append(mat,small[0][0].shape,small[0],cast);
      else for(const list of small) for(const item of list) {
        // 实例件原来使用单位 UV，不能在合批后套用大墙面的平铺尺度。
        item.repeat=undefined;
        singles.push(item);
      }
      if(singles.length) append(mat,bake(singles),null,cast);
    }
    function release() {
      for(const mesh of instances) mesh.dispose();
      for(const {group} of models.values()) disposeModel(group);
      models.clear();
      for(const g of geometry) g.dispose();
      for(const key of refs) giveBack(key);
    }
    try {
      for(const bin of bins.values()) buildBin(bin);
      placeModels(root,models,instances);
    } catch(error) {
      // 取图失败时根尚未交给街区，已借到的模型、材质和几何在这里退还。
      release();
      throw error;
    } finally {
      for(const g of shapes.values()) if(!geometry.has(g)) g.dispose();
      shapes.clear();bins.clear();
    }
    owners.set(root,release);
    borrowed.set(root,refs);
    return root;
  }
  const kit={box,cylinder,rod,ring,ball,vault,contact,add,addModel,hasModel,withTransform,finish,detail:effectiveDetail,lod};
  return kit;
}

// 玫瑰窗中心是挂点。双圈石窗套夹住琉璃，铅条收束在十二瓣交点。
function roseWindow({rod,ring,ball,detail}) {
  ring('stone',0,0,0,.946,.09);
  ring('gold',0,0,.081,.915,.021);
  ring('basalt',0,0,.027,.81,.041);
  ring('gold',0,0,.075,.24,.027);
  ball('light',0,0,0,.207,.207,.063);
  for(let j=0;j<12;j++) {
    const a=j*TAU/12,x=cos(a),y=sin(a);
    const color=[0xd04453,0x4b8ddd,0x339f99,0xc091eb][j%4];
    ring('iron',x*.59,y*.59,.037,.18,.027);
    ball('crystal',x*.59,y*.59,0,.191,.191,.05,color);
    ball('crystal',x*.34,y*.34,0,.127,.127,.042,color);
    rod('iron',[x*.23,y*.23,.04],[x*.81,y*.81,.04],.021);
    for(const s of both) {
      const b=a+s*PI/12;
      rod('gold',[x*.21,y*.21,.062],[cos(b)*.54,sin(b)*.54,.062],.015);
    }
    if(detail) ball('light',x*.76,y*.76,.056,.034,.034,.03);
  }
}
function spire(k) {
  const {cylinder,rod,ring,ball,detail}=k;
  cylinder('stone',0,1,0,.85,1,2,8);
  for(const y of [.1,1.84,2.05]) cylinder('basalt',0,y,0,1.03,.99,.17,8);
  cylinder('tile',0,3.74,0,.055,1.07,3.36,8);
  for(let j=0;j<8;j++) {
    const p=(r,h,offset=0)=>circle(j,8,r,h,offset);
    rod('gold',p(1.065,2.09),p(.046,5.43),.026);
    rod('stone',p(1,.1),p(.94,2.32),.094);
    cylinder('copper',...p(.94,2.53),.015,.156,.61,6);
    if(detail) {
      for(const s of both) {
        const apex=p(.89,1.79,PI/8),mid=p(.91,1.43,PI/8+s*.18);
        rod('gold',apex,mid,.022);rod('basalt',mid,p(.97,.38,PI/8+s*.18),.035);
      }
      rod('light',p(.93,.41,PI/8),p(.894,1.56,PI/8),.085);
    }
  }
  ring('gold',0,2.13,0,1,.039,PI/2);
  ball('gold',0,5.44,0,.147,.18,.147);
  cylinder('gold',0,5.77,0,0,.076,.56,8);
}

function gasLamp({cylinder,ring,rod,ball,contact,detail}) {
  contact(0,0,0,.98,.98);
  cylinder('iron',0,.31,0,.111,.19,.62,8);
  cylinder('iron',0,1.39,0,.057,.091,1.7,10);
  for(const [y,r] of [[.08,.216],[.49,.151],[.65,.124],[2.02,.106],[2.21,.207],[2.77,.274]])
    cylinder('gold',0,y,0,r,r*.93,.054,10);
  cylinder('light',0,2.49,0,.228,.147,.51,6);
  cylinder('iron',0,2.857,0,.049,.335,.17,6);
  ball('gold',0,2.972,0,.066,.088,.066);
  for(let i=0;i<6;i++) rod('iron',circle(i,6,.168,2.21),circle(i,6,.255,2.78),.019);
  if(detail) for(const s of both) {
    ring('copper',s*.17,2.02,0,.117,.019);
    rod('iron',[0,1.73,0],[s*.26,2.05,0],.026);
  }
}

// 拱腹跨满桥宽，外券、拱肩与水线下的扩大基础分开。跨径沿 X，桥面 y=0。
function archBridge(k) {
  const {box,rod,ring,detail}=k;
  box('basalt',0,-.15,0,8,.3,2.6);
  for(const s of both) {
    box('basalt',s*3.48,-1.57,0,1.04,2.84,2.56);
    box('stone',s*3.48,-2.84,0,1.16,.32,2.77);
    box('stone',s*3.48,-1.99,0,1.13,.2,2.69);
    const z=s*1.24;
    box('stone',0,-.12,z,8,.147,.24);
    box('iron',0,.45,z,8,.056,.07);
    box('gold',0,.966,z,8,.072,.113);
    for(let i=-4;i<=4;i++) {
      const pier=i%4===0;
      box(pier?'stone':'iron',i,.48,z,pier?.31:.076,1.04,pier?.33:.072);
      if(pier) {
        box('basalt',i,1.065,z,.389,.141,.39);
        box('gold',i,.774,z,.192,.192,.359,0,0,PI/4);
      }
      if(i===4) continue;
      ring('iron',i+.5,.677,z,.207,.03);
      for(const t of both) rod('iron',[i+.5,.12,z],[i+.5+t*.329,.92,z],.026);
      if(detail) box('gold',i+.5,.677,z,.117,.117,.06,0,0,PI/4);
    }
  }
  for(let j=0;j<25;j++) {
    const a=(j+.5)*PI/25,x=3*cos(a),y=-2.23+1.72*sin(a);
    const length=hypot(3*sin(a),1.72*cos(a))*PI/25;
    const angle=-Math.atan2(1.72*cos(a),3*sin(a));
    const left=3*cos((j+1)*PI/25),right=3*cos(j*PI/25);
    box('basalt',(left+right)/2,(y-.21)/2,0,right-left+.018,-.21-y,2.51);
    box('basalt',x,y,0,length+.036,.324,2.654,0,0,angle);
    for(const s of both) box(j===12?'gold':'stone',x,y,s*1.344,length-.01,j===12?.48:.273,.135,0,0,angle);
  }
}

// 两段铜管经法兰接入阀箱。手轮、阀杆与管轴垂直，表盘面向 +Z。
function pipes({rod,ball,ring,detail}) {
  rod('copper',[-1,.54,0],[.96,.54,0],.092);
  rod('copper',[.96,.54,0],[.96,1.81,0],.092);
  ball('copper',.96,.54,0,.102,.102,.102);
  for(const x of [-.94,-.24,.24,.79])
    rod('iron',[x-.037,.54,0],[x+.037,.54,0],.146);
  ball('copper',0,.54,0,.24,.19,.19);
  rod('gold',[0,.54,.06],[0,.54,.44],.045);
  ring('lacquer',0,.54,.412,.24,.037);
  for(let i=0;i<6;i++) rod('lacquer',[0,.54,.412],[cos(i*PI/3)*.24,.54+sin(i*PI/3)*.24,.412],.019);
  for(const y of [.8,1.72]) ring('gold',.96,y,0,.104,.023,PI/2);
  if(detail) {
    rod('copper',[-.54,.54,0],[-.54,1.03,0],.032);
    rod('marble',[-.54,1.03,0],[-.54,1.03,.09],.15);
    ring('gold',-.54,1.03,.096,.151,.021);
    rod('iron',[-.54,1.03,.101],[-.47,1.126,.101],.014);
    for(let i=0;i<=8;i++) ball('iron',-.54+.118*cos(i*PI/8),1.03+.118*sin(i*PI/8),.1,.01,.01,.01);
  }
}
function boiler(k) {
  const {cylinder,ring,ball,rod,contact,detail}=k;
  contact(0,0,0,3,3);
  cylinder('basalt',0,.24,0,1,1.09,.48,16);
  cylinder('copper',0,1.46,0,.92,.92,2.05,20);
  ball('copper',0,2.44,0,.92,.443,.92);
  cylinder('iron',0,2.9,0,.197,.228,.245);
  for(const y of [.48,1.3,2.42]) {
    cylinder('iron',0,y,0,.962,.962,.127,20);
    if(detail) for(let j=0;j<20;j++) ball('gold',...circle(j,20,.962,y),.032,.032,.032);
  }
  rod('basalt',[0,.877,.766],[0,.877,.99],.364);
  ring('gold',0,.877,1,.339,.041);
  rod('light',[0,.877,.985],[0,.877,1.008],.251);
  for(let i=-2;i<=2;i++) rod('iron',[i*.088,.632,1.02],[i*.088,1.121,1.02],.023);
  k.add('pipes',{y:1.38,z:.969,scale:.77});
  for(const s of both) {
    rod('copper',[s*.734,.39,.634],[s*.734,2.704,.634],.076);
    rod('copper',[s*.734,2.704,.634],[s*.29,2.704,.137],.076);
  }
}
function chimney({cylinder,ring,rod,contact,detail}) {
  contact(0,0,0,2.55,2.55);
  cylinder('basalt',0,.49,0,.752,.89,.98,8);
  cylinder('brick',0,3.81,0,.447,.71,5.98,18);
  for(let i=0;i<=6;i++) {
    const r=.723-i*.043;
    cylinder(i===0?'stone':'iron',0,.954+i*.94,0,r,r+.018,i===0?.25:.073,18);
  }
  ring('brick',0,6.867,0,.439,.115,PI/2);
  cylinder('basalt',0,6.819,0,.352,.352,.048,18,0x484142);
  if(detail) for(let i=0;i<18;i++) {
    const y=1+i*.3,z=.76-.014*i;
    rod('iron',[-.166,y,z],[.166,y,z],.022);
    for(const s of both) rod('iron',[s*.166,y,z],[s*.166,y,z-.171],.022);
  }
}

// 百米杉。枝序固定，细节档只改变枝梢密度。根盘、纵向皮脊和侧枝都和主干咬合。
function cedar({cylinder,ball,rod,contact,detail},tier,rng) {
  contact(0,0,0,23,23);
  cylinder('bark',0,46,0,.67,5.3,92,18);
  for(let j=0;j<14;j++) {
    const t=j*TAU/14,d=8+4*rng(),h=12+17*rng();
    const p=(r,y,da=0)=>[r*cos(t+da),y,r*sin(t+da)];
    rod('bark',p(4,6),p(d,.02,.14),1.07);
    rod('bark',p(4.84,1),p(5.13-.052*h,h,.1),.616,0xccb2a1);
    if(detail) rod('bark',p(d,.21,.14),p(d+2.6,.08,.31),.47);
  }
  for(let j=0;j<42;j++) {
    const a=j*2.39996,y=32+1.46*j,r=(10+10*rng())*(1-.64*j/42);
    const p=(u,lift,turn=0)=>[u*r*cos(a+turn),y+lift,u*r*sin(a+turn)];
    rod('bark',p(0,0),p(.79,4),.67-j*.009);
    for(const s of both) {
      rod('wood',p(.49,2.52),p(.94,4.72,s*.216),.24);
      const tint=[0x78998b,0x9bc77b,0xb0cf91,0x83b2ab][j%4];
      ball('leaf',...p(.91,4.54,.225*s),r*.43,2.7,r*.38,tint);
      if(detail) for(let i=0;i<4;i++)
        cylinder('leaf',...p(.65+i*.117,5.31+i*.39,s*(.12+i*.057)),.13,r*.214,5.18,7,tint);
    }
  }
  cylinder('leaf',0,94,0,.04,7.24,12,10);
}
function gallery({box,rod,ring,detail}) {
  box('wood',0,-.094,0,6,.183,2);
  for(const s of both) {
    const z=s*.939;
    box('wood',0,2.33,z,6,.196,.154);
    box('wood',0,.838,z,6,.103,.124);
    box('wood',0,.246,z,6,.092,.1);
    for(let j=-3;j<=3;j+=2) {
      box('wood',j,1.16,z,.16,2.46,.16);
      for(const y of [.14,.88,2.17]) box('gold',j,y,z,.194,.061,.194);
      for(const t of both) if(abs(j+t)<3.1)
        rod('wood',[j,1.83,z],[j+t*.55,2.31,z],.071);
    }
    for(let i=0;i<12;i++) {
      const x=-2.75+.5*i;
      ring('wood',x,.53,z,.204,.035);
      if(detail) for(const t of both) rod('gold',[x,.315,z],[x+t*.22,.739,z],.016);
    }
    box('tile',0,2.686,s*.589,6.24,.144,1.414,s*.49);
    box('copper',0,2.353,s*1.208,6.26,.109,.122);
  }
  box('wood',0,3.034,0,6.36,.155,.205);
}
function greenhouse({box,rod,ring,contact,ball,detail}) {
  for(const s of both) {
    box('stone',0,.222,s*1.96,6,.444,.201);
    box('glass',0,1.47,s*1.96,6,2.112,.067);
    box('glass',0,3.218,s*.98,6,.061,2.514,s*.675);
    box('copper',0,2.444,s*1.96,6,.098,.117);
    box('wood',0,.65,s*1.46,5.83,.109,.61);
    for(let i=-2;i<=2;i++) {
      const x=i*1.135;
      box('brick',x,.844,s*1.46,.579,.302,.463);
      for(let j=-1;j<=1;j++) ball('leaf',x+.166*j,1.205+(j===0?.239:0),s*1.46,.157,.373,.212);
    }
    for(const t of both) {
      box('glass',3*s,1.456,t*1.32,.054,2.09,1.28);
      rod('iron',[3*s,0,t*.68],[3*s,3.445,t*.68],.06);
    }
    ring('copper',3*s,3.093,0,.35,.04,0,PI/2);
    contact(0,0,s*1.6,7,1.49);
  }
  for(let i=-3;i<=3;i++) for(const s of both) {
    rod('iron',[i,0,s*1.96],[i,2.47,s*1.96],.06);
    rod('iron',[i,2.47,s*1.96],[i,4.02,0],.065);
    if(detail) rod('copper',[i,1.89,s*1.96],[i,2.9,s*1.39],.031);
  }
  rod('copper',[-3.1,4,0],[3.1,4,0],.086);
}

// 无源白昼穹顶从内侧观看，片面朝内。环形矿脉与钟乳围出冷白天井，无新增点光。
function dome({ring,rod,ball,cylinder,detail,vault}) {
  vault('daylight',0,0,0,6.062,4.062);
  for(let j=0;j<8;j++) {
    const a=j*PI/16,b=(j+1)*PI/16;
    const r=6*cos(a);
    ring('marble',0,4*sin(a),0,r,.079,PI/2);
    for(let i=0;i<16;i++) {
      const p=circle(i,16,r,4*sin(a)),q=circle(i,16,6*cos(b),4*sin(b));
      rod('marble',p,q,.083);
      const center=circle(i+.5,16,5.998*cos((a+b)/2),4*sin((a+b)/2));
      ball('daylight',...center,.16+.203*cos(a),.155,.16+.203*cos(a));
      if(j===0 && detail) cylinder('marble',...circle(i,16,5.8,-.45),.228,.007,.9+(i%3)*.32,6);
    }
  }
  ball('daylight',0,3.99,0,1.22,.37,1.22);
}
function lift({box,rod,ring,detail,contact}) {
  for(const s of both) for(const t of both) {
    box('iron',1.43*s,4,1.43*t,.187,8,.187);
    for(let j=0;j<=4;j++) {
      box('copper',1.43*s,j*1.96,1.43*t,.25,.201,.25);
      if(j===4) continue;
      rod('iron',[s*1.43,j*1.96,t*1.43],[s*1.43,(j+1)*1.96,-t*1.43],.056);
      if(s===-1) rod('iron',[t*1.43,j*1.96,-1.43],[-t*1.43,(j+1)*1.96,-1.43],.056);
    }
  }
  box('wood',0,.071,0,2.55,.14,2.55);
  box('iron',0,2.54,0,2.52,.15,2.52);
  box('basalt',0,7.89,0,3,.22,3);
  contact(0,0,0,4.3,4.3);
  for(const s of both) {
    ring('copper',s*.66,7.16,0,.572,.093);
    rod('iron',[s*.66,7.16,-1.41],[s*.66,7.16,1.41],.106);
    rod('iron',[s*.113,2.61,0],[s*.113,7.17,0],.049);
    rod('iron',[s*1.22,4.33,0],[s*1.22,7.17,0],.049);
    box('basalt',s*1.22,3.86,0,.29,1.03,.788);
    for(let i=-4;i<=4;i++) {
      rod('iron',[s*1.199,.12,i*.29],[s*1.199,2.47,i*.29],.028);
      if(detail) rod('gold',[s*.66,7.16,0],[s*.66+.54*cos(i*PI/4),7.16+.54*sin(i*PI/4),0],.025);
    }
  }
}

// 两坡屋面沿 X 方向起脊。山墙从檐底填至屋脊，封檐板与中柱从两边均可见。
function gable(k,material,halfDepth,base,peak) {
  const {box,rod,detail}=k;
  const bands=detail?18:8,step=(peak-base)/bands;
  for(const s of both) {
    for(let j=0;j<bands;j++) {
      const w=2*halfDepth*(1-j/bands);
      box(material,2.914*s,base+(j+.5)*step,0,.137,step+.002,w);
    }
    box('wood',3.021*s,(peak+base)/2,0,.09,peak-base,.12);
    box('wood',3.018*s,base,0,.088,.136,2*halfDepth);
    for(const t of both) {
      rod('wood',[3.036*s,base,t*halfDepth],[3.036*s,peak,0],.074);
      if(detail) rod('wood',[3.042*s,base,0],[3.042*s,(base+peak)/2,t*halfDepth*.5],.05);
    }
  }
}

// 和洋折衷街屋，临街面留出门洞，后墙不放交互标记。
function redBrick(k) {
  const {box,rod,ring,detail,contact}=k;
  gable(k,'brick',2,5.298,6.262);
  contact(0,0,0,8.3,5.85);
  box('brick',0,2.65,-1.91,6,5.3,.18);
  for(const s of both) {
    box('brick',s*2.91,2.65,0,.18,5.3,3.84);
    box('brick',s*1.82,2.65,1.91,2.36,5.3,.18);
    box('stone',s*1.84,.234,2,2.381,.469,.17);
    box('tile',0,5.83,s*1.09,6.46,.184,2.456,s*.417);
    for(const t of both) {
      box('stone',s*2.91,2.67,t*1.91,.293,5.38,.311);
      for(const y of [.18,2.55,5.13]) box('marble',s*2.91,y,t*1.91,.355,.3,.369);
    }
    for(const y of [1.51,4.03]) for(const z of [-.957,.957]) {
      box('basalt',s*3.008,y,z,.076,1.377,.933);
      box('paper',s*3.054,y,z,.038,1.218,.778);
      box('wood',s*3.09,y,z,.061,1.291,.063);
    }
  }
  box('brick',0,3.736,1.91,1.28,3.128,.18);
  for(const y of [2.531,5.241]) box('stone',0,y,0,6.189,.165,4.216);
  box('copper',0,6.317,0,6.61,.128,.17);
  for(const x of [-1.83,0,1.83]) for(const y of [1.477,4.038]) {
    if(!x && y<2) continue;
    box('basalt',x,y,2.024,1.18,1.442,.072);
    box('paper',x,y,2.072,1.01,1.317,.036);
    for(const j of [-1,0,1]) box('wood',x+j*.483,y,2.109,.064,1.356,.068);
    box('wood',x,y+.23,2.117,1.033,.057,.057);
    box('marble',x,y-.739,2.053,1.31,.119,.251);
    if(detail) for(let i=-4;i<=4;i++)
      box('stone',x+sin(i*.22)*.687,y+.477+cos(i*.22)*.32,2.081,.158,.14,.169,0,0,-i*.14);
  }
  box('copper',0,2.433,2.39,1.87,.113,1.07,.19);
  for(const s of both) {
    rod('iron',[s*.726,1.92,2],[s*.726,2.346,2.82],.04);
    ring('gold',s*.726,2.185,2.239,.156,.023,0,PI/2);
  }
}
function lantern({ball,cylinder,ring,rod,detail},tier) {
  rod('iron',[0,0,0],[0,-.147,0],.018);
  ball('paper',0,-.401,0,.255,.33,.255,tier===1?0xff7052:0xffeed4);
  for(const y of [-.13,-.681]) cylinder('basalt',0,y,0,.15,.15,.067);
  if(detail) for(let i=-4;i<=4;i++)
    ring('wood',0,-.401+i*.06,0,.255*Math.sqrt(1-(i*.06/.33)**2),.006,PI/2);
  for(const s of both) {
    ring('iron',0,-.403,s*.239,.112,.014);
    for(let i=0;i<tier+2;i++) {
      const a=TAU*i/(tier+2);
      ball('iron',cos(a)*.056,-.403+sin(a)*.056,s*.25,.026,.026,.014);
    }
  }
  cylinder('gold',0,-.757,0,.018,.061,.108);
}
function nagaya(k) {
  const {box,rod,contact,detail}=k;
  gable(k,'wood',1.5,2.37,3.063);
  contact(0,0,0,7.43,4.78);
  box('wood',0,1.19,-1.44,6,2.38,.12);
  for(const s of both) {
    box('wood',s*2.935,1.21,0,.13,2.42,3);
    box('tile',0,2.661,s*.969,6.51,.146,2.144,s*.398);
    box('wood',0,2.194,s*1.855,6.488,.147,.149);
    if(detail) for(let i=-19;i<=19;i++)
      rod('tile',[i*.165,3.16,0],[i*.165,2.332,2*s],.051,0xcad1ee);
    box('paper',s*1.81,1.368,1.447,2.322,1.788,.077);
    box('wood',s*1.811,.286,1.43,2.346,.561,.138);
    for(let j=0;j<=13;j++) box('wood',s*(.67+.175*j),1.157,1.531,.049,2.235,.081);
    for(const y of [.55,1.68,2.14]) box('wood',s*1.81,y,1.577,2.373,.075,.126);
    k.add('lantern',{x:s*.881,y:2.141,z:1.824,tier:s===1?3:1});
  }
  box('tile',0,3.147,0,6.706,.157,.195);
  for(let i=-2;i<=2;i++)
    box('velvet',i*.256,1.966,1.6,.246,.441,.03,0,0,0,0x364160);
}
function torii(k) {
  const {box,cylinder,contact,rod}=k;
  for(const s of both) {
    const x=1.237*s;
    cylinder('lacquer',x,1.84,0,.146,.19,3.68);
    cylinder('basalt',x,.291,0,.211,.266,.582);
    cylinder('gold',x,.611,0,.209,.209,.068);
    cylinder('iron',x,3.542,0,.237,.177,.221);
    contact(x,0,0,1.31,1.31);
    rod('wood',[x,2.974,0],[0,2.67,.015],.032);
    k.add('lantern',{x:1.581*s,y:2.938,tier:1,scale:.79});
  }
  box('lacquer',0,3.023,0,3.74,.211,.161);
  box('gold',0,3.331,0,.388,.612,.2);
  box('basalt',0,3.331,0,.341,.569,.219);
  for(let i=-5;i<=5;i++) {
    const x=i*.401,h=.047*x*x,rz=.094*x;
    box('lacquer',x,3.693+h,0,.424,.166,.34,0,0,rz);
    box('tile',x,3.837+h,0,.434,.144,.469,0,0,rz);
  }
}
function tram({box,detail}) {
  for(let i=0;i<12;i++) {
    const x=(i+.5)*.5-3;
    box('wood',x,-.135,0,.214,.129,2.07);
    if(detail) for(const s of both) for(const t of both)
      box('gold',x,-.049,s*.656+t*.112,.084,.053,.074);
  }
  for(const s of both) {
    box('iron',0,-.075,.656*s,6,.115,.139);
    box('marble',0,-.012,.656*s,6,.024,.061,0,0,0,0xa7afb9);
  }
}

// 内装。吊灯从天花板向下，壁炉与柜类沿墙放置。
function chandelier({rod,ring,ball,cylinder,detail}) {
  rod('gold',[0,0,0],[0,-1.371,0],.047);
  for(const [r,y,n] of [[.856,-.896,10],[.47,-1.284,6]]) {
    ring('gold',0,y,0,r,.045,PI/2);
    for(let i=0;i<n;i++) {
      const p=(radius,lift)=>circle(i,n,radius,lift);
      rod('gold',[0,y+.551,0],p(r,y),.024);
      rod('copper',p(r,y),p(r+.134,y+.088),.029);
      cylinder('marble',...p(r+.134,y+.166),.043,.055,.203);
      ball('light',...p(r+.134,y+.338),.061,.106,.061);
      const d=i%2?.28:.167;
      cylinder('glass',...p(r,y-d*.5),.069,0,d,6);
      if(detail) for(let j=1;j<5;j++) {
        const t=j/5;
        ball('marble',...p(r*t,y+.551*(1-t)),.047,.047,.047);
      }
    }
  }
  ball('light',0,-1.48,0,.117,.171,.117);
}
function fireplace({box,rod,cylinder,ring,ball,contact}) {
  contact(0,0,0,3.34,1.7);
  box('basalt',0,.84,-.254,2.23,1.68,.172);
  box('stone',0,.098,.173,2.398,.196,1.01);
  box('marble',0,1.639,0,2.469,.194,.867);
  box('basalt',0,1.393,0,2.215,.333,.589);
  for(const s of both) {
    box('stone',s*.91,.777,0,.349,1.262,.629);
    cylinder('marble',s*.899,.835,.351,.123,.144,1.17,8);
    for(const y of [.306,1.356]) cylinder('gold',s*.899,y,.351,.17,.17,.104);
    rod('wood',[-.62,.235,s*.098+.096],[.62,.347,-s*.086+.088],.097);
  }
  ring('gold',0,1.389,.316,.132,.021);
  for(let j=-3;j<=3;j++) {
    ball('light',j*.135,.477,.122,.087,.127+.203*(1-abs(j)/4),.139);
    rod('iron',[j*.2,.194,.43],[j*.2,.59,.43],.02);
  }
  rod('iron',[-.7,.474,.43],[.7,.474,.43],.034);
}

function casinoTable({box,cylinder,ring,contact,detail}) {
  contact(0,0,0,3.87,2.25);
  for(const s of both) {
    cylinder('wood',s*.94,.414,0,.168,.209,.734,8);
    for(const y of [.091,.683]) cylinder('gold',s*.94,y,0,.289,.321,.104);
  }
  box('wood',0,.767,0,3,.179,1.5);
  box('velvet',0,.865,0,2.93,.051,1.433,0,0,0,0x105445);
  for(const s of both) {
    box('gold',0,.89,s*.711,3,.05,.047);
    box('wood',s*1.481,.89,0,.071,.092,1.5);
  }
  for(let i=-2;i<=2;i++) {
    ring('gold',i*.527,.898,.36,.141,.011,PI/2);
    box('marble',i*.527,.91,.033,.151,.019,.21,0,i*.16);
    box('lacquer',i*.527,.922,.033,.052,.006,.052,0,PI/4);
    if(detail) for(let j=0;j<=i+3;j++) cylinder(i%2?'lacquer':'gold',i*.227,.906+j*.026,-.366,.071,.071,.025,12);
  }
}
function roulette({box,ring,rod,cylinder,ball,contact,detail}) {
  contact(0,0,0,2.23,2.23);
  cylinder('wood',0,.409,0,.372,.537,.818);
  cylinder('gold',0,.762,0,.834,.581,.177,32);
  cylinder('wood',0,.871,0,.82,.806,.125,36);
  ring('gold',0,.936,0,.793,.047,PI/2);
  ring('iron',0,.936,0,.372,.037,PI/2);
  // 内齿圈与上弦棘爪。轮轴留在中心，外盘能按现场的朝向独立装配。
  ring('copper',0,.964,0,.277,.027,PI/2);
  for(let j=0;j<24;j++) {
    const a=TAU*j/24;
    box('gold',...circle(j,24,.301,.965),.062,.054,.036,0,-a);
  }
  rod('iron',[.336,.994,.17],[.25,.99,.143],.016);
  for(let j=0;j<37;j++) {
    const a=TAU*j/37,p=(r,y)=>circle(j,37,r,y);
    cylinder(j===0?'velvet':j%2?'lacquer':'basalt',...p(.606,.951),.048,.05,.03,8,j?white:0x22a377);
    if(detail) {
      const pin=r=>[r*cos(a+PI/37),.941,r*sin(a+PI/37)];
      rod('gold',pin(.4),pin(.72),.009);
    }
    if(j%6===0 && j!==36) rod('copper',p(.119,.965),p(.276,.965),.026);
  }
  cylinder('gold',0,1.051,0,.071,.21,.217);
  for(let j=0;j<4;j++) {
    const p=circle(j,4,.268,1.147);
    rod('gold',[0,1.147,0],p,.022);ball('gold',...p,.042,.042,.042);
  }
  ball('marble',.049,.998,.678,.048,.048,.048);
}

function lecture({box,contact,detail}) {
  contact(0,0,0,7.1,5.9);
  box('wood',0,1.341,-2.396,4.66,2.413,.117);
  box('basalt',0,1.435,-2.324,4.38,1.892,.054,0,0,0,0x5d8a79);
  box('gold',0,.459,-2.26,4.495,.064,.191);
  for(let i=0;i<3;i++) box('marble',i*.22,.511,-2.21,.168,.042,.033,0,i*.13);
  box('wood',0,.527,-1.369,1.103,1.054,.51);
  box('wood',0,1.086,-1.369,1.239,.104,.716,-.185);
  box('paper',0,1.148,-1.369,.731,.019,.42,-.185);
  for(let i=0;i<3;i++) {
    const z=-.4+i*1.145,y=.257*(i+1);
    box('stone',0,y/2,z,5.935,y,1.145);
    box('wood',0,y+.018,z,5.973,.036,1.143);
    for(const s of both) {
      const x=s*1.69;
      for(const t of both) {
        box('iron',x+t*.93,y+.39,z-.302,.069,.773,.083);
        box('iron',x+t*.93,y+.21,z+.281,.069,.418,.096);
      }
      box('wood',x,y+.757,z-.302,2.212,.082,.467,-.089);
      box('wood',x,y+.422,z+.284,2.164,.086,.296);
      if(detail) for(const j of [-1,0,1]) {
        box('paper',x+j*.677,y+.809,z-.31,.389,.012,.274,-.089,0,j*.061);
        box('iron',x+j*.677+.257,y+.823,z-.265,.018,.018,.257,-.089,.22);
      }
    }
  }
}

function anatomy({box,cylinder,rod,ring,contact}) {
  contact(0,0,0,2.82,1.54);
  for(const s of both) for(const t of both) {
    cylinder('iron',s*.813,.461,t*.336,.061,.077,.881);
    cylinder('copper',s*.813,.051,t*.336,.094,.094,.102);
  }
  box('marble',0,.914,0,2.05,.13,1.017);
  for(const t of both) {
    box('iron',0,.988,.483*t,2.049,.069,.056);
    box('iron',t*.992,.988,0,.056,.069,.984);
    box('iron',0,.984,t*.346,1.668,.008,.021);
  }
  ring('iron',.764,.986,0,.076,.018,PI/2);
  box('basalt',-.497,.991,0,.736,.029,.406);
  for(let i=-1;i<=1;i++) {
    rod('iron',[-.765,1.028,.109*i],[-.557,1.028,.109*i],.023);
    rod('marble',[-.557,1.028,.109*i],[-.321,1.03,.109*i],.012);
  }
  rod('copper',[.887,.96,-.433],[.887,1.407,-.433],.035);
  rod('copper',[.887,1.391,-.433],[.713,1.391,-.239],.035);
  rod('copper',[.713,1.391,-.239],[.713,1.31,-.239],.035);
}

function shelving({box,ball,cylinder,rod,contact,detail},tier,rng,specimens) {
  const trim=tier===3?'gold':tier===2?'copper':'wood';
  contact(0,0,0,2.81,1.111);
  box('wood',0,1.208,-.215,2,2.416,.064,0,0,0,0x8d7361);
  for(const s of both) {
    box('wood',s*.967,1.212,0,.094,2.424,.554);
    box(trim,s*.967,1.213,.289,.059,2.421,.048);
    if(tier===3) ball('gold',s*.924,2.527,0,.095,.115,.095);
    if(specimens) {
      box('glass',s*.471,1.245,.252,.909,2.27,.024);
      box(trim,s*.047,1.245,.291,.051,2.27,.043);
      ball('gold',s*.072,1.13,.344,.045,.045,.057);
    }
  }
  for(let j=0;j<=5;j++) {
    const y=.098+j*.461;
    box('wood',0,y,0,j===0 || j===5?2.147:1.91,.069,.536);
    if(j===5 || j===0) box(trim,0,y+.042,0,2.178,.036,.57);
    if(j===5) break;
    const base=y+.04+(j===0?.039:0);
    if(specimens) for(let i=-2;i<=2;i++) {
      const x=i*.339,h=.22+.093*rng();
      cylinder('glass',x,base+h/2,0,.13,.13,h);
      cylinder(trim,x,base+h,0,.142,.142,.044);
      ball(j%2?'leaf':'copper',x,base+.117,0,.074,.092,.067,[0xffcca4,0x8fa9bb,0xd9895a][(i+j+2)%3]);
      if(detail) {
        rod('iron',[x,base,0],[x,base+.193,0],.012);
        box('paper',x,base+.059,.139,.122,.06,.014);
      }
    } else {
      let x=-.898;
      while(x<.833) {
        const w=.067+rng()*.101,h=.201+rng()*.141;
        if(x+w>.91) break;
        const dye=[0x6b3033,0x354967,0x456443,0xb57935,0x56314f,0x775645][floor(rng()*6)];
        box('velvet',x+w/2,base+h/2,0,w-.006,h,.337,0,0,0,dye);
        if(detail) {
          box(trim,x+w/2,base+h*.73,.174,w*.878,.021,.014);
          box('paper',x+w/2,base+h*.55,.174,w*.578,.029,.012);
        }
        x+=w;
      }
    }
  }
}
function bath({box,rod,cylinder,ring,contact,detail}) {
  contact(0,0,0,5.724,4.421);
  box('basalt',0,.084,0,4,.168,3);
  box('water',0,.372,0,3.59,.029,2.58);
  for(const s of both) {
    box('stone',0,.27,s*1.381,4,.483,.267);
    box('stone',s*1.872,.27,0,.267,.483,2.583);
    for(let j=0;j<8;j++) box('marble',-1.75+j*.5,.534,s*1.381,.488,.091,.357);
    for(let j=0;j<5;j++) box('marble',s*1.872,.534,(j-2)*.48,.352,.091,.468);
    box('wood',s*.178,.86,-1.254,.074,.138,.767);
    box('wood',s*.86,.185,1.689,1.649,.16,.326);
  }
  box('wood',0,.795,-1.254,.342,.054,.765);
  box('basalt',0,.65,-1.428,.48,.257,.226);
  rod('glass',[0,.815,-.874],[0,.377,-.739],.082);
  for(const r of [.147,.277,.387]) ring('glass',0,.392,-.739,r,.014,PI/2);
  if(detail) {
    cylinder('wood',1.719,.757,1.23,.209,.17,.346);
    for(const y of [.64,.864]) ring('copper',1.719,y,1.23,.197,.02,PI/2);
    for(let i=0;i<3;i++) box('paper',-1.393,.624+i*.09,1.38,.589,.084,.327,0,i*.037);
  }
}

function piano({box,rod,cylinder,contact,detail},tier) {
  const casing=tier===1?'wood':'basalt',trim=tier===3?'gold':'copper';
  contact(0,0,0,2.61,2.61);
  for(const [x,z] of [[-.809,.549],[.809,.549],[-.51,-.781]]) {
    cylinder(casing,x,.427,z,.086,.043,.799,8);
    cylinder(trim,x,.071,z,.072,.07,.081,8);
  }
  // 琴腹由直边、弧尾与弦列组成，支棍顶住上翻琴盖。
  box(casing,0,.899,.326,1.919,.294,.627);
  cylinder(casing,-.333,.897,-.354,.625,.625,.295,28);
  box(casing,-.337,.899,-.185,1.246,.293,.375);
  box(trim,0,.782,.861,1.904,.082,.446);
  box(casing,-.215,1.433,-.056,1.664,.077,1.521,0,0,.498);
  rod(trim,[.507,1.043,.317],[.441,1.769,.317],.027);
  const n=detail?35:21;
  for(let i=0;i<n;i++) {
    const x=(i-(n-1)/2)*1.806/n;
    box('marble',x,.851,.869,1.74/n,.069,.377);
    if(![2,6].includes(i%7)) box('basalt',x+.901/n,.907,.787,1.121/n,.073,.203);
    if(detail && i%2===0) rod(trim,[x,1.062,.317],[x*.596-.32,1.062,-.716],.008);
  }
  box(casing,0,.411,.39,.106,.769,.126);
  for(const i of [-1,0,1]) box('gold',i*.076,.089,.545,.054,.056,.337);
}

function furnishing(k,tier,kind) {
  const {box,cylinder,contact,ball}=k;
  const bed=kind==='bed',seat=kind==='chair',w=bed?1.57:seat?.61:1.673;
  const d=bed?2.17:seat?.62:.94,y=bed?.405:seat?.461:.841;
  const trim=['wood','copper','gold'][tier-1],dye=[0xad917d,0x376171,0x8e2546][tier-1];
  contact(0,0,0,w+.674,d+.634);
  for(const s of both) for(const t of both) {
    const x=s*(w/2-.072),z=t*(d/2-.069);
    cylinder('wood',x,y/2,z,.061,tier===1?.061:.039,y,8);
    if(tier>1) for(const h of [.064,y-.098]) cylinder(trim,x,h,z,.074,.072,.061,8);
    if(bed && tier===3) {
      cylinder('wood',x,1.291,z,.041,.067,1.897);
      ball('gold',x,2.23,z,.091,.12,.091);
      box('velvet',x,1.452,z,.147,1.51,.157,0,0,0,dye);
    }
  }
  box('wood',0,y,0,w,.133,d);
  if(tier>1) box(trim,0,y+.044,0,w+.02,.022,d+.02);
  if(seat || bed) {
    const back=bed?1.06:1.12;
    box('wood',0,(back+y)/2,-d*.45,w,back-y,.086);
    if(tier>1) box('velvet',0,.843,-d*.45+.066,w-.132,.369,.089,0,0,0,dye);
    if(tier===3) for(let i=-1;i<=1;i++) ball(trim,i*w*.258,.859,-d*.45+.111,.022,.022,.019);
  }
  if(bed) {
    box('paper',0,y+.154,0,w-.081,.199,d-.092);
    box('velvet',0,y+.249,.291,w-.049,.11,d-.671,0,0,0,dye);
    for(const s of both) {
      box('paper',s*.372,y+.318,-.652,.619,.163,.421,0,s*.076);
      box(trim,0,y+.309,.717+s*.077,w-.057,.012,.039);
    }
    if(tier===3) box('velvet',0,2.16,0,w+.111,.115,d+.122,0,0,0,dye);
  } else if(seat && tier>1) box('velvet',0,.572,0,w-.044,.119,d-.037,0,0,0,dye);
  else if(!seat && tier>1) {
    box('velvet',0,.916,0,.447,.02,d+.013,0,0,0,dye);
    for(const s of both) {
      cylinder('marble',s*.524,.926,.074,.196,.182,.036,16);
      cylinder(trim,s*.563,1.024,-.232,.066,.044,.22);
    }
  }
}

// ===== 增量扩充：26 个参数化建筑原语与 12 套通用 shell 内景（满足 A1 总纲 5.1 底线，完全兼容首版签名）=====
function arch({box,detail},tier,_rng,opt={}) {
  const w=opt.w??3.2,h=opt.h??3.6,d=opt.d??.7,mat=opt.mat??'stone',trim=opt.trim??'marble';
  const pierW=Math.max(.32,w*.18),spring=h*.62,rx=w/2-pierW/2,ry=h-spring;
  for(const s of both) {
    box(mat,s*(w/2-pierW/2),spring/2,0,pierW,spring,d);
    box(trim,s*(w/2-pierW/2),.12,0,pierW+.14,.24,d+.12);
    box(trim,s*(w/2-pierW/2),spring,0,pierW+.14,.16,d+.12);
  }
  const segs=detail?13:7;
  for(let i=0;i<segs;i++) {
    const a=(i+.5)*PI/segs,x=rx*cos(a),y=spring+ry*sin(a);
    const len=hypot(rx*sin(a),ry*cos(a))*PI/segs,ang=-Math.atan2(ry*cos(a),rx*sin(a));
    box(i===floor(segs/2)?trim:mat,x,y,0,len+.04,.28,d+.04,0,0,ang);
  }
}
function vaultRib({box,rod,detail},tier,_rng,opt={}) {
  const w=opt.w??4.8,h=opt.h??5.2,d=opt.d??4.8,mat=opt.mat??'stone',trim=opt.trim??'gold';
  const spring=h*.52;
  for(const sx of both) for(const sz of both) {
    box(mat,sx*w/2,spring/2,sz*d/2,.34,spring,.34);
    rod(mat,[sx*w/2,spring,sz*d/2],[0,h,0],.12);
    if(detail) rod(trim,[sx*w/2,spring,sz*d/2],[sx*w/2,h*.82,0],.08);
  }
  box(trim,0,h,0,.44,.22,.44);
}
function column({box,cylinder,detail},tier,_rng,opt={}) {
  const h=opt.h??4.2,r=opt.r??.28,mat=opt.mat??'marble',trim=opt.trim??(tier===3?'gold':'stone');
  box(trim,0,.16,0,r*2.8,.32,r*2.8);
  cylinder(mat,0,h/2,0,r*.92,r,h-.64,detail?16:10);
  box(trim,0,h-.16,0,r*3,.32,r*3);
  if(detail) for(const y of [.36,h-.36]) cylinder(trim,0,y,0,r*1.16,r*1.16,.12,12);
}
function straightStair({box,rod,contact},tier,_rng,opt={}) {
  const w=opt.w??2.2,h=opt.h??3,d=opt.d??3.8,steps=opt.steps??12,mat=opt.mat??'stone',rail=opt.trim??'iron';
  contact(0,0,0,w+.6,d+.6);
  const sh=h/steps,sd=d/steps;
  for(let i=0;i<steps;i++) {
    const ch=(i+1)*sh,z=-d/2+(i+.5)*sd;
    box(mat,0,ch/2,z,w,ch,sd+.01);
  }
  for(const s of both) {
    rod(rail,[s*(w/2-.08),.92,-d/2],[s*(w/2-.08),h+.92,d/2],.045);
    for(const t of [0,.5,1]) rod(rail,[s*(w/2-.08),t*h,-d/2+t*d],[s*(w/2-.08),t*h+.92,-d/2+t*d],.04);
  }
}
function switchbackStair(k,tier,_rng,opt={}) {
  const w=opt.w??3.4,h=opt.h??3.6,d=opt.d??4.2,mat=opt.mat??'stone',rail=opt.trim??'iron';
  const fw=w/2-.12,mid=h/2;
  k.add('straightStair',{x:-w/4,y:0,z:.4,w:fw,h:mid,d:d-1.2,steps:7,mat,trim:rail});
  k.box(mat,0,mid-.14,d/2-.55,w,.28,1.1);
  k.add('straightStair',{x:w/4,y:mid,z:.4,yaw:PI,w:fw,h:mid,d:d-1.2,steps:7,mat,trim:rail});
}
function spiralStair({box,cylinder,rod,contact},tier,_rng,opt={}) {
  const h=opt.h??4.2,r=opt.r??1.5,steps=opt.steps??16,mat=opt.mat??'iron',tread=opt.trim??'wood';
  contact(0,0,0,r*2.4,r*2.4);
  cylinder(mat,0,h/2,0,.18,.22,h+.6,12);
  let prev=null;
  for(let i=0;i<steps;i++) {
    const a=i*TAU/steps,y=(i+.5)*h/steps,px=cos(a)*r*.58,pz=sin(a)*r*.58;
    box(tread,px,y,pz,r*.92,.09,.44,0,-a,0);
    const top=[cos(a)*r*.96,y+.92,sin(a)*r*.96];
    rod(mat,[cos(a)*r*.96,y,sin(a)*r*.96],top,.026);
    if(prev) rod(mat,prev,top,.034);
    prev=top;
  }
}
function railing({box,rod,detail},tier,_rng,opt={}) {
  const w=opt.w??4,h=opt.h??1,mat=opt.mat??'iron',trim=opt.trim??'stone';
  box(trim,0,.08,0,w,.16,.16);
  box(mat,0,h-.04,0,w,.08,.1);
  const count=Math.max(4,Math.round(w*(detail?3:1.8)));
  for(let i=0;i<=count;i++) {
    const x=-w/2+i*w/count,end=i===0 || i===count;
    box(end?trim:mat,x,h/2,0,end?.18:.05,h,end?.18:.05);
  }
  if(detail) rod(mat,[-w/2,h*.45,0],[w/2,h*.45,0],.025);
}
function pitchedRoof({box},tier,_rng,opt={}) {
  const w=opt.w??6,h=opt.h??1.8,d=opt.d??4.4,mat=opt.mat??'tile',trim=opt.trim??'wood';
  const slope=Math.atan2(h,d/2),len=hypot(h,d/2)+.25;
  for(const s of both) box(mat,0,h/2,s*d/4,w+.3,.16,len,s*slope);
  box(trim,0,h+.04,0,w+.42,.16,.2);
}
function hipRoof({box,cylinder},tier,_rng,opt={}) {
  const w=opt.w??6,h=opt.h??2.2,d=opt.d??5,mat=opt.mat??'slate',trim=opt.trim??'copper';
  const steps=5;
  for(let i=0;i<steps;i++) {
    const t=i/steps,next=(i+1)/steps,cw=w*(1-t*.78),cd=d*(1-t*.78);
    box(mat,0,(t+next)*h/2,0,cw,h/steps+.04,cd);
  }
  cylinder(trim,0,h+.24,0,.05,.18,.48,8);
}
function pagodaRoof({box,detail},tier,_rng,opt={}) {
  const w=opt.w??5.4,h=opt.h??1.6,d=opt.d??4.4,mat=opt.mat??'tile',trim=opt.trim??'lacquer';
  for(let i=0;i<5;i++) {
    const t=i/4,cw=w*(1.12-t*.42),cd=d*(1.12-t*.42),y=t*h;
    box(mat,0,y,0,cw,.16,cd);
  }
  for(const sx of both) for(const sz of both)
    box(trim,sx*(w*.54),.14,sz*(d*.54),.46,.14,.46,0,0,sx*-.24);
  if(detail) box('gold',0,h+.16,0,w*.66,.12,.14);
}
function stainedWindow({box,rod,ball},tier,_rng,opt={}) {
  const w=opt.w??1.4,h=opt.h??2.8,mat=opt.mat??'stone';
  box(mat,0,h/2,0,w+.22,h+.22,.16);
  box('stainedGlass',0,h/2,.06,w-.08,h-.16,.05);
  for(const x of [-w*.24,0,w*.24]) rod('iron',[x,.12,.09],[x,h-.18,.09],.022);
  for(const y of [h*.33,h*.66]) rod('iron',[-w*.45,y,.09],[w*.45,y,.09],.022);
  ball('light',0,h*.78,.08,.18,.22,.05);
}
function paperWindow({box},tier,_rng,opt={}) {
  const w=opt.w??1.8,h=opt.h??1.5,mat=opt.mat??'darkWood';
  box(mat,0,h/2,0,w+.14,h+.14,.12);
  box('paper',0,h/2,.04,w-.04,h-.04,.04);
  for(let i=-2;i<=2;i++) box(mat,i*w*.19,h/2,.07,.04,h,.04);
  for(let j=1;j<=3;j++) box(mat,0,j*h/4,.07,w,.04,.04);
}
function glassWindow({box},tier,_rng,opt={}) {
  const w=opt.w??1.3,h=opt.h??1.7,mat=opt.mat??'wood',trim=opt.trim??'stone';
  box(trim,0,h/2,0,w+.2,h+.2,.14);
  box('glass',0,h/2,.05,w-.06,h-.06,.04);
  box(mat,0,h/2,.08,.05,h,.05);
  box(mat,0,h*.56,.08,w,.05,.05);
  box(trim,0,-.06,.12,w+.32,.12,.26);
}
function doorFrame({box,ball},tier,_rng,opt={}) {
  const w=opt.w??1.5,h=opt.h??2.4,mat=opt.mat??'stone',leaf=opt.trim??'darkWood';
  for(const s of both) box(mat,s*(w/2+.12),h/2,0,.24,h,.28);
  box(mat,0,h+.12,0,w+.56,.26,.34);
  box(leaf,0,h/2,-.04,w-.04,h-.04,.1);
  ball('brass',w*.3,h*.46,.08,.06,.06,.06);
}
function drawbridge({box,rod,contact},tier,_rng,opt={}) {
  const w=opt.w??6.4,d=opt.d??3.2;
  contact(0,0,0,w+1.4,d+1.2);
  box('wood',0,-.12,0,w,.24,d);
  for(const s of both) {
    box('iron',0,.04,s*(d/2-.12),w,.12,.14);
    box('stone',-w/2-.5,2.2,s*(d/2+.3),1,4.4,1);
    rod('iron',[-w/2-.2,3.9,s*(d/2+.1)],[w*.35,.1,s*(d/2-.1)],.045);
  }
}
function cableCar({box,rod,ring},tier,_rng,opt={}) {
  const w=opt.w??3.2,h=opt.h??2.3,d=opt.d??1.9,mat=opt.mat??'lacquer';
  box(mat,0,h/2,0,w,h*.55,d);
  box('glass',0,h*.72,0,w-.16,h*.36,d-.14);
  box('iron',0,h,0,w+.12,.14,d+.12);
  for(const s of both) {
    rod('iron',[s*.7,h,0],[s*.4,h+1.35,0],.05);
    ring('iron',s*.4,h+1.45,0,.18,.04);
  }
  rod('iron',[-w,h+1.58,0],[w,h+1.58,0],.035);
}
function winch({box,rod,ring,contact},tier,_rng,opt={}) {
  contact(0,0,0,3.4,2.8);
  for(const s of both) {
    box('wood',s*1.1,1.3,0,.28,2.6,.42);
    rod('wood',[s*1.1,0,-.9],[s*1.1,2.2,0],.12);
    rod('wood',[s*1.1,0,.9],[s*1.1,2.2,0],.12);
  }
  box('wood',0,2.52,0,2.8,.24,.46);
  rod('cedarWood',[-.95,1.15,0],[.95,1.15,0],.36);
  ring('iron',1.28,1.15,0,.55,.06,0,PI/2);
  rod('iron',[0,1.15,0],[0,2.45,.8],.04);
}
function giantBell({box,cylinder,ring,ball,contact},tier,_rng,opt={}) {
  const s=opt.scaleBell??1;
  contact(0,0,0,4.2*s,4.2*s);
  for(const sx of both) for(const sz of both) box('basalt',sx*1.5*s,2.1*s,sz*1.5*s,.44*s,4.2*s,.44*s);
  box('wood',0,4.1*s,0,3.6*s,.38*s,3.6*s);
  cylinder('bronze',0,2.2*s,0,.62*s,1.25*s,2.1*s,20);
  ring('bronze',0,1.18*s,0,1.26*s,.12*s,PI/2);
  ball('iron',0,1.08*s,0,.26*s,.3*s,.26*s);
}
function sundial({cylinder,box,rod,ring,contact},tier,_rng,opt={}) {
  const r=opt.r??2.2;
  contact(0,0,0,r*2.6,r*2.6);
  cylinder('stone',0,.25,0,r*1.15,r*1.25,.5,16);
  cylinder('marble',0,.62,0,r,r*1.04,.26,24);
  ring('bronze',0,.78,0,r*.92,.07,PI/2);
  box('gold',0,1.45,0,.1,1.35,r*.88,.42,0,0);
  for(let i=0;i<12;i++) rod('brass',circle(i,12,r*.72,.78),circle(i,12,r*.9,.78),.022);
}
function balcony({box,rod},tier,_rng,opt={}) {
  const w=opt.w??3.2,d=opt.d??1.3,mat=opt.mat??'stone',rail=opt.trim??'iron';
  box(mat,0,0,0,w,.2,d);
  for(const s of [-1,0,1]) rod(mat,[s*(w*.38),-.55,-d/2],[s*(w*.38),-.08,d*.35],.09);
  box(rail,0,.95,d/2-.06,w,.08,.08);
  for(let i=-4;i<=4;i++) box(rail,i*w/9,.5,d/2-.06,.04,.9,.04);
}
function signboard({box,rod},tier,_rng,opt={}) {
  const mat=opt.mat??'wood',trim=opt.trim??'iron';
  rod(trim,[0,2.8,0],[0,2.8,1.35],.045);
  rod(trim,[0,2.25,0],[0,2.8,.82],.032);
  box(mat,0,2.34,.82,.09,.62,.96);
  box('gold',0,2.34,.82,.11,.5,.82);
}
function crates({box,contact},tier,_rng,opt={}) {
  contact(0,0,0,2.4,2);
  box('wood',-.48,.42,0,.84,.84,.84);
  box('wood',.44,.36,.12,.72,.72,.72,0,.22);
  box('cedarWood',-.1,1.14,-.06,.66,.66,.66,0,-.18);
  box('iron',-.48,.42,0,.87,.1,.87);
}
function barrelStack({cylinder,ring,contact},tier,_rng,opt={}) {
  contact(0,0,0,2.2,1.8);
  for(const [x,y,z] of [[-.44,.46,0],[.44,.46,0],[0,1.26,0]]) {
    cylinder('wood',x,y,z,.32,.34,.86,12);
    for(const dy of [-.26,.26]) ring('iron',x,y+dy,z,.35,.022,PI/2);
  }
}
function marketStall({box,rod,contact},tier,_rng,opt={}) {
  const w=opt.w??3.2,d=opt.d??1.8,cloth=opt.mat??'velvet';
  contact(0,0,0,w+.8,d+.8);
  box('wood',0,.48,0,w,.96,d*.65);
  for(const sx of both) for(const sz of both) box('wood',sx*(w/2-.1),1.25,sz*(d/2-.1),.12,2.5,.12);
  box(cloth,0,2.52,0,w+.32,.14,d+.4,.18,0,0,opt.tint??0xa83b32);
  rod('wood',[-w/2,2.45,d/2],[w/2,2.45,d/2],.04);
}
function clockFace({ball,ring,box,rod},tier,_rng,opt={}) {
  const r=opt.r??1.1;
  ball('marble',0,0,0,r,r,.08);
  ring('gold',0,0,.07,r,.07);
  for(let i=0;i<12;i++) {
    const a=i*TAU/12;
    box('basalt',cos(a)*r*.78,sin(a)*r*.78,.08,.07,.16,.04,0,0,a-PI/2);
  }
  rod('iron',[0,0,.09],[0,r*.62,.09],.032);
  rod('iron',[0,0,.1],[r*.42,r*.14,.1],.028);
}
function stoneArchway(k,tier,_rng,opt={}) {
  const w=opt.w??5.4,h=opt.h??5.2,d=opt.d??1.6,mat=opt.mat??'stone';
  k.add('arch',{w,h,d,mat,trim:'basalt'});
  k.box(mat,0,h+.45,0,w+1.2,.9,d+.2);
  for(let i=-3;i<=3;i++) k.box('basalt',i*.75,h+1.06,0,.42,.36,d+.24);
  for(let i=-2;i<=2;i++) k.rod('iron',[i*.68,h*.55,0],[i*.68,h*.88,0],.045);
}

// 12 套通用 shell 内景（供 interior:'shell' 建筑在 hooks.json 直接映射）
function shellBase(k,w,h,d,floorMat,wallMat,trimMat) {
  k.box(floorMat,0,-.08,0,w,.16,d);
  k.box(wallMat,0,h/2,-d/2,.18+w,h,.18);
  for(const s of both) {
    k.box(wallMat,s*w/2,h/2,0,.18,h,d);
    k.box(wallMat,s*(w*.31),h/2,d/2,w*.38,h,.18);
  }
  k.box(trimMat,0,h-.1,0,w,.2,.22);
  k.add('chandelier',{x:0,y:h-.1,z:0,scale:.75});
}
function shellShop(k) {
  shellBase(k,7.2,3.4,5.6,'wood','plaster','darkWood');
  k.box('wood',0,.52,-1.1,4.2,1.04,.76);
  k.add('cabinet',{x:-2.1,y:0,z:-2.35,tier:2});
  k.add('cabinet',{x:2.1,y:0,z:-2.35,tier:2});
  k.add('crates',{x:-2.3,y:0,z:1.2,scale:.8});
}
function shellTavern(k) {
  shellBase(k,8.4,3.6,6.4,'darkWood','brick','wood');
  k.box('cedarWood',0,.56,-1.8,5.2,1.12,.82);
  k.add('barrelStack',{x:-2.9,y:0,z:-2.2,scale:.85});
  k.add('fireplace',{x:3.1,y:0,z:-2.4,scale:.82});
  k.add('furniture',{x:-1.8,y:0,z:1.1,tier:1});
  k.add('furniture',{x:1.8,y:0,z:1.1,tier:1});
}
function shellResidence(k) {
  shellBase(k,6.8,3.2,5.6,'wood','plaster','cedarWood');
  k.add('bed',{x:-1.9,y:0,z:-1.4,tier:2});
  k.add('fireplace',{x:2.1,y:0,z:-2.2,scale:.75});
  k.add('table',{x:1.2,y:0,z:.9,tier:2});
  k.add('chair',{x:1.2,y:0,z:1.7,yaw:PI,tier:2});
  k.add('bookcase',{x:-2.4,y:0,z:1.2,yaw:PI/2,tier:1});
}
function shellOffice(k) {
  shellBase(k,7.4,3.5,5.8,'marble','stone','darkWood');
  k.add('table',{x:0,y:0,z:-1.1,tier:3});
  k.add('chair',{x:0,y:0,z:-1.9,tier:3});
  k.add('bookcase',{x:-2.5,y:0,z:-2.4,tier:2});
  k.add('bookcase',{x:2.5,y:0,z:-2.4,tier:2});
  k.add('fireplace',{x:0,y:0,z:-2.5,scale:.72});
}
function shellWarehouse(k) {
  shellBase(k,8.8,4.2,7.2,'stone','basalt','iron');
  k.add('crates',{x:-2.6,y:0,z:-1.8});
  k.add('crates',{x:2.4,y:0,z:-1.6,yaw:.4});
  k.add('barrelStack',{x:-2.5,y:0,z:1.5});
  k.add('winch',{x:2.3,y:0,z:1.4,scale:.72});
}
function shellShrine(k) {
  shellBase(k,7.4,4.2,6.4,'marble','stone','gold');
  k.box('marble',0,.55,-2.2,2.6,1.1,1.1);
  k.box('gold',0,1.26,-2.2,.9,.34,.5);
  k.add('stainedWindow',{x:0,y:1.1,z:-3.1,w:1.8,h:2.6});
  for(const s of both) k.add('column',{x:s*2.4,y:0,z:-1,h:4,r:.26});
}
function shellClinic(k) {
  shellBase(k,7.4,3.4,5.8,'marble','plaster','iron');
  k.add('anatomy',{x:0,y:0,z:-.8});
  k.add('bed',{x:-2.3,y:0,z:1.1,tier:1});
  k.add('cabinet',{x:2.3,y:0,z:-2.4,tier:2});
  k.add('cabinet',{x:-2.3,y:0,z:-2.4,tier:2});
}
function shellGuild(k) {
  shellBase(k,8.6,3.8,6.6,'stone','brick','brass');
  k.add('table',{x:0,y:0,z:0,scale:[1.4,1,1.2],tier:2});
  k.add('fireplace',{x:-3.1,y:0,z:-2.6,scale:.85});
  k.add('bookcase',{x:2.6,y:0,z:-2.8,tier:2});
  k.box('wood',0,1.8,-3.12,2.4,1.3,.1);
}
function shellWorkshop(k) {
  shellBase(k,8,3.8,6.2,'basalt','brick','iron');
  k.add('boiler',{x:-2.4,y:0,z:-1.6,scale:.78});
  k.add('pipes',{x:-.2,y:1.1,z:-2.6,scale:1.1});
  k.box('wood',2,.48,-1.2,2.4,.96,.9);
  k.add('crates',{x:2.4,y:0,z:1.5,scale:.82});
}
function shellPress(k) {
  shellBase(k,7.8,3.6,6,'wood','brick','iron');
  k.box('iron',-1.4,.75,-1.2,2.4,1.5,1.4);
  k.box('paper',-1.4,1.55,-1.2,1.2,.08,.9);
  k.add('table',{x:2,y:0,z:-.8,tier:1});
  k.add('bookcase',{x:2.4,y:0,z:-2.5,tier:1});
}
function shellPost(k) {
  shellBase(k,7.4,3.4,5.8,'stone','wood','brass');
  k.box('wood',0,.56,-1.1,4.6,1.12,.72);
  k.add('cabinet',{x:0,y:0,z:-2.45,tier:2});
  k.add('crates',{x:-2.4,y:0,z:1.2,scale:.78});
  k.add('table',{x:2.2,y:0,z:1.2,tier:1});
}
function shellBank(k) {
  shellBase(k,8,3.8,6.2,'marble','granite','gold');
  k.box('marble',0,.58,-1.2,5.2,1.16,.78);
  k.add('railing',{x:0,y:1.16,z:-1.1,w:5.2,h:.9,mat:'brass',trim:'marble'});
  k.add('cabinet',{x:-2.6,y:0,z:-2.5,tier:3});
  k.add('cabinet',{x:2.6,y:0,z:-2.5,tier:3});
}

const parts={
  spire,roseWindow,archBridge,gasLamp,boiler,pipes,chimney,cedar,gallery,greenhouse,dome,lift,
  redBrick,nagaya,torii,lantern,tram,chandelier,fireplace,casinoTable,roulette,lecture,anatomy,
  cabinet:(k,t,r)=>shelving(k,t,r,true),bath,bookcase:(k,t,r)=>shelving(k,t,r,false),piano,
  chair:(k,t)=>furnishing(k,t,'chair'),table:(k,t)=>furnishing(k,t,'table'),bed:(k,t)=>furnishing(k,t,'bed'),
  furniture:(k,tier)=>{
    k.add('table',{tier});
    for(const s of both) for(const t of both)
      k.add('chair',{tier,x:s*.47,z:t*.884,yaw:t>0?PI:0});
  },
  // 参数化建筑原语（26）
  arch,vaultRib,column,straightStair,switchbackStair,spiralStair,railing,pitchedRoof,hipRoof,pagodaRoof,
  stainedWindow,paperWindow,glassWindow,doorFrame,drawbridge,cableCar,winch,giantBell,sundial,
  balcony,signboard,crates,barrelStack,marketStall,clockFace,stoneArchway,
  // 通用 shell 内景套件（12）
  shellShop,shellTavern,shellResidence,shellOffice,shellWarehouse,shellShrine,
  shellClinic,shellGuild,shellWorkshop,shellPress,shellPost,shellBank
};
/**
 * k.add(kind,{x=0,y=0,z=0,yaw=0,scale=1,tier=2,seed}) 的全部有效名称（共 69 项）。
 * tier 1/2/3 分别为朴素、精工、豪华。默认地面中心，roseWindow 圆心、lantern/chandelier 顶挂点、
 * archBridge/tram 路面中心，dome 起拱中心。桥、轨、木廊沿 X。cedar 原高 100，按场景缩放。
 */
export const cityParts=Object.freeze(Object.keys(parts));

/** 各图元名义尺寸 [宽, 高, 深] 与挂点参考（供 S4 蓝图与 C1–C4 挂点对齐）。 */
export const cityPartDimensions=Object.freeze({
  spire:[2,6,2],roseWindow:[2,2,.2],archBridge:[8,3,2.6],gasLamp:[.7,3,.7],boiler:[2,3,2],pipes:[2,1.8,.6],
  chimney:[1.8,7,1.8],cedar:[20,100,20],gallery:[6,3,2],greenhouse:[6,4,4],dome:[12,4,12],lift:[3,8,3],
  redBrick:[6,6,4],nagaya:[6,3.2,3],torii:[4,4,1],lantern:[.5,.8,.5],tram:[6,.2,2],chandelier:[2,1.5,2],
  fireplace:[2.4,1.7,1],casinoTable:[3,.95,1.5],roulette:[1.6,1.2,1.6],lecture:[6,2.6,5],anatomy:[2,1.4,1],
  cabinet:[2,2.5,.6],bath:[4,.9,3],bookcase:[2,2.5,.6],piano:[2,1.8,2],chair:[.6,1.1,.6],table:[1.7,.9,1],
  bed:[1.6,1.1,2.2],furniture:[2.6,1.1,2.6],
  arch:[3.2,3.6,.7],vaultRib:[4.8,5.2,4.8],column:[.8,4.2,.8],straightStair:[2.2,3,3.8],
  switchbackStair:[3.4,3.6,4.2],spiralStair:[3,4.2,3],railing:[4,1,.2],pitchedRoof:[6,1.8,4.4],
  hipRoof:[6,2.2,5],pagodaRoof:[5.4,1.6,4.4],stainedWindow:[1.6,3,.2],paperWindow:[1.9,1.6,.2],
  glassWindow:[1.5,1.9,.3],doorFrame:[1.8,2.6,.3],drawbridge:[7.4,4.4,3.8],cableCar:[3.2,3.9,1.9],
  winch:[2.8,2.6,1.8],giantBell:[3.6,4.3,3.6],sundial:[4.8,2.1,4.8],balcony:[3.2,1.1,1.3],
  signboard:[.2,2.8,1.4],crates:[1.8,1.5,1.4],barrelStack:[1.6,1.7,.9],marketStall:[3.5,2.6,2.2],
  clockFace:[2.2,2.2,.2],stoneArchway:[6.6,6.3,1.8],
  shellShop:[7.2,3.4,5.6],shellTavern:[8.4,3.6,6.4],shellResidence:[6.8,3.2,5.6],shellOffice:[7.4,3.5,5.8],
  shellWarehouse:[8.8,4.2,7.2],shellShrine:[7.4,4.2,6.4],shellClinic:[7.4,3.4,5.8],shellGuild:[8.6,3.8,6.6],
  shellWorkshop:[8,3.8,6.2],shellPress:[7.8,3.6,6],shellPost:[7.4,3.4,5.8],shellBank:[8,3.8,6.2]
});

/** 开放式城市光照预设表（11 套内置预设，后续新城市/国家可经 registerLightingPreset 动态扩展）。 */
const lightingPresets=new Map(Object.entries({
  dawn:{id:'dawn',sky:0xd99b72,fog:0xc6967a,fogNear:18,fogFar:88,ambient:0x7e6870,ambientIntensity:.62,key:0xffc387,keyIntensity:1.15,dir:[.65,.42,.63],lampBoost:.4},
  noon:{id:'noon',sky:0xaed3ec,fog:0xb8d0df,fogNear:24,fogFar:112,ambient:0x95a8b8,ambientIntensity:.78,key:0xfff4d6,keyIntensity:1.45,dir:[.25,.92,.29],lampBoost:0},
  dusk:{id:'dusk',sky:0x8e5347,fog:0x6a4344,fogNear:16,fogFar:78,ambient:0x5b4250,ambientIntensity:.54,key:0xff8f52,keyIntensity:1.05,dir:[-.72,.32,.61],lampBoost:.65},
  cityNight:{id:'cityNight',sky:0x141b2c,fog:0x161d2e,fogNear:10,fogFar:56,ambient:0x2a3552,ambientIntensity:.38,key:0x8da6d6,keyIntensity:.42,dir:[-.3,.74,-.6],lampBoost:1.15},
  eternalNight:{id:'eternalNight',sky:0x06070c,fog:0x07080e,fogNear:5,fogFar:26,ambient:0x101320,ambientIntensity:.16,key:0x323b54,keyIntensity:.12,dir:[0,1,0],lampBoost:1.35},
  gaslampFog:{id:'gaslampFog',sky:0x526068,fog:0x4b5861,fogNear:8,fogFar:42,ambient:0x4c5a63,ambientIntensity:.48,key:0x9db0b8,keyIntensity:.55,dir:[.18,.68,.71],lampBoost:1.25},
  velkNoonBeam:{id:'velkNoonBeam',sky:0xc7deee,fog:0xb8cddb,fogNear:16,fogFar:76,ambient:0x8da4ba,ambientIntensity:.74,key:0xfffbe6,keyIntensity:1.75,dir:[.04,.99,.12],lampBoost:.15,shaft:true},
  mornhallSourceless:{id:'mornhallSourceless',sky:0x9eb8c9,fog:0x4f6170,fogNear:14,fogFar:72,ambient:0x9eb8c9,ambientIntensity:.92,key:0xd6ebf7,keyIntensity:.72,dir:[0,1,0],lampBoost:.3,sourceless:true},
  kalmorAshDay:{id:'kalmorAshDay',sky:0x8c5c3b,fog:0x6d4732,fogNear:12,fogFar:58,ambient:0x6c4c3a,ambientIntensity:.58,key:0xe89654,keyIntensity:1.02,dir:[.44,.58,.68],lampBoost:.72},
  yoimiRainLantern:{id:'yoimiRainLantern',sky:0x222c3c,fog:0x2a3444,fogNear:10,fogFar:48,ambient:0x3d485c,ambientIntensity:.44,key:0x9db4cc,keyIntensity:.38,dir:[.2,.7,.68],lampBoost:1.3,rainMist:true},
  sylvaneCanopyDapple:{id:'sylvaneCanopyDapple',sky:0x6e9378,fog:0x3e5647,fogNear:14,fogFar:68,ambient:0x537059,ambientIntensity:.64,key:0xd9efc2,keyIntensity:1.12,dir:[.32,.84,.44],lampBoost:.48}
}));
export const cityLightingPresets=Object.freeze(Object.fromEntries(lightingPresets));
export function registerLightingPreset(id,preset) {
  if(typeof id!=='string' || !id) throw new TypeError('光照预设 ID 无效');
  lightingPresets.set(id,{...preset,id});
}
export function getLightingPreset(id,fallback='noon') {
  return lightingPresets.get(id) ?? lightingPresets.get(fallback) ?? lightingPresets.get('noon');
}
