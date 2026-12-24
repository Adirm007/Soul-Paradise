// 只在 Playwright 隔离页观测 Three 场景，不向生产包导出调试开关。
// 同一材质可跨块引用。用对象身份、真实 dispose 事件和当前挂载树三方核账。
export async function observeCity() {
  const T=await import('/three.module.js');
  const {kitRevision}=await import('/scene-assets/models.js');
  const {resourceUsage}=await import('/scene-assets/library.js');
  // evaluate 会把函数单独送到页面。等待导入后再判重，并发调用也只能安装一组观察器。
  if(window.readPngProbe) return;
  const history=new WeakMap(),detachedUploads=[],invalidStorage=[];
  let tracked=0,closedPng=0;
  globalThis.trackPng=(image,file)=>{
    if(history.has(image)) return;
    history.set(image,{file,rev:kitRevision(),closedAt:null,closeStack:null});
    tracked++;
  };
  window.readPngProbe=()=>({tracked,closed:closedPng,
    detachedUploads:structuredClone(detachedUploads),invalidStorage:structuredClone(invalidStorage)});
  const bitmap=globalThis.ImageBitmap?.prototype;
  if(bitmap) {
    const close=bitmap.close;
    bitmap.close=function(...args) {
      const record=history.get(this);
      if(record && record.closedAt===null) {
        record.closedAt=kitRevision();
        record.closeStack=new Error().stack;
        closedPng++;
      }
      return close.apply(this,args);
    };
  }
  // 仅在异常时复制元数据。图源、画布和上下文本身都不写入历史，驱动错误留给帧验收读取。
  function report(list,gl,details) {
    const entry={...details,canvas:gl.canvas?.id,shot:window.shot,pass:window.pass,
      revision:kitRevision(),usage:resourceUsage(),stack:new Error().stack};
    list.push(entry);
    console.error('detached bitmap',entry);
  }
  const gl=globalThis.WebGL2RenderingContext?.prototype;
  if(gl) {
    const upload=gl.texSubImage2D,storage=gl.texStorage2D;
    gl.texSubImage2D=function(...args) {
      const src=args.at(-1);
      if(bitmap && src instanceof ImageBitmap && (!src.width || !src.height))
        report(detachedUploads,this,{...history.get(src),method:'texSubImage2D',width:src.width,height:src.height});
      return upload.apply(this,args);
    };
    gl.texStorage2D=function(...args) {
      const [,,,width,height]=args;
      if(width<=0 || height<=0) report(invalidStorage,this,{method:'texStorage2D',width,height});
      return storage.apply(this,args);
    };
  }
  const active=new Set(),seen=new WeakSet(),roots=new Set(),duplicates=[];
  let mounted=0,maxBlocks=0,created=0,closed=0;
  const attach=T.Scene.prototype.add;
  const previous=T.Scene.prototype.onAfterRender;
  let cityScene,worldScene;
  function resources(node,collect) {
    if(node.isInstancedMesh) {
      collect(node);
      if(node.morphTexture) collect(node.morphTexture);
    }
    if(node.geometry) collect(node.geometry);
    for(const mat of [node.material].flat()) if(mat) {
      collect(mat);
      for(const texture of Object.values(mat)) if(texture?.isTexture) collect(texture);
    }
  }
  const watch=obj=>{
    if(seen.has(obj)) return;
    seen.add(obj);created++;active.add(obj);
    obj.addEventListener('dispose',()=>{
      if(!active.delete(obj)) duplicates.push(obj.uuid);
      else closed++;
    });
  };
  T.Scene.prototype.add=function(...nodes) {
    const out=attach.apply(this,nodes);
    for(const node of nodes) {
      if(!node.isGroup || !node.name || !node.getObjectByName('城市环境件') || roots.has(node)) continue;
      roots.add(node);mounted++;
      maxBlocks=Math.max(roots.size,maxBlocks);
      node.addEventListener('removed',()=>roots.delete(node));
      node.traverse(child=>resources(child,watch));
    }
    return out;
  };
  T.Scene.prototype.onAfterRender=function(renderer,...rest) {
    previous?.call(this,renderer,...rest);
    if(renderer.domElement.id==='cityView') cityScene=this;
    if(renderer.domElement.id==='world') worldScene=this;
  };
  // 比较同一房间装修前后的实装顶点。只统计槽位内高于地板的网格，排除角色与投影。
  window.slotVertices=({x,y,z})=>{
    const q=new T.Vector3(),m=new T.Matrix4();
    let n=0;
    for(const root of roots) root.traverse(o=>{
      if(!o.isMesh||o.userData.contact)return;
      const pos=o.geometry.attributes.position;
      for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
        if(o.isInstancedMesh)o.getMatrixAt(j,m);
        for(let i=0;i<pos.count;i++){
          q.fromBufferAttribute(pos,i);
          if(o.isInstancedMesh)q.applyMatrix4(m);
          q.applyMatrix4(o.matrixWorld);
          if(q.y>y+.15&&q.y<y+2.55&&Math.abs(q.x-x)<.54&&Math.abs(q.z-z)<.54)n++;
        }
      }
    });
    return n;
  };
  window.renderGroups=()=>{
    const groups=[];
    for(const root of roots)root.traverse(o=>{
      if(!o.isMesh)return;
      groups.push([o.name,o.geometry.type,o.isInstancedMesh?o.count:0,o.castShadow,o.geometry.attributes.position.count]);
    });
    return groups;
  };
  window.readArt=()=>{
    const scene=document.querySelector('#cityView').hidden?worldScene:cityScene;
    const actors=[],bad=[],moves=[],lighting=[],attached=new Set();
    scene?.traverse(o=>{
      if(o.isDirectionalLight||o.isHemisphereLight)lighting.push([o.type,o.color.getHex(),o.intensity,
        ...(o.isDirectionalLight?o.position.clone().sub(o.target.position).normalize().toArray():[])]);
      if(o.userData.actor) {
        actors.push(o.name);
        if(!o.isSprite||!o.material.isSpriteMaterial||!o.material.map) bad.push(o.name);
      }
      if(o.userData.sprite) o.traverse(part=>{
        if(part.isMesh||part.isSkinnedMesh) bad.push(part.uuid);
      });
    });
    for(const root of roots) root.traverse(node=>{
      resources(node,o=>attached.add(o));
      if(node!==root&&node.isGroup&&node.name&&node.name!=='城市环境件') {
        moves.push({name:node.name,position:node.position.toArray(),quaternion:node.quaternion.toArray()});
      }
    });
    return {actors,bad,lighting,mounted,maxBlocks,blocks:roots.size,moves,created,closed,duplicates,live:active.size,
      orphan:[...active].filter(o=>!attached.has(o)).map(o=>o.uuid),
      early:[...attached].filter(o=>!active.has(o)).map(o=>o.uuid),
      geometries:[...active].filter(o=>o.isBufferGeometry).length,materials:[...active].filter(o=>o.isMaterial).length,
      textures:[...active].filter(o=>o.isTexture).length};
  };
}

export function readPngProbe() {return window.readPngProbe();}
export function readArt() {
  return window.readArt();
}
export function renderGroups() {return window.renderGroups();}
export function slotVertices(at) {
  return window.slotVertices(at);
}
