import * as T from '../three.module.js';
import {construction,sceneKits,sceneOrders,sceneUses} from '../scene-catalog.js';
import {loadKits,disposeKits,kitRevision,modelSpec,loadStreamMaps} from './models.js';
import {setSurfaceWeather} from '../hd2d/surface.js';

const mounted=new Set(Object.values(sceneUses).flat());

// 批次入口不同。只在本场确实要用时导入。材质未就绪时仍可操作原有简化几何。
async function prepare(batch) {
  if(batch==='hd2d') return {art:await loadKits(),release:disposeKits};
  if(batch==='stream') return loadStreamMaps();
  if(batch==='timber-wall') return {art:await import('./kits/B1033/source/walls.mjs'),release(){}};
  const spec=sceneKits[batch];
  const art=await import(new URL('../'+spec.entry,import.meta.url));
  let kit,release;
  switch (batch) {
    case 'OBJ-01': kit=await art.createCounterKit(T);break;
    case 'WAY-01':
      kit=await art.loadStone(T,'setts');
      release=()=>art.disposeStone(kit);break;
    case 'LIT-01': kit=await art.prepareLamp(T);break;
    case 'B337':case 'B1033':case 'B3165':case 'B4057':
      await art.prepare();release=art.release;break;
    case 'B349': kit=await art.prepare(T);break;
    case 'B505':case 'B6173': await art.prepare();release=art.disposeMaterials;break;
    case 'B5933': kit=await art.prepare(T);break;
    case 'B6633': release=art.release;break;
    case 'B6923': release=art.dispose;break;
    case 'B529':
      kit=await art.loadMasonry(T);
      release=()=>art.disposeMasonry(kit);break;
    case 'B541':
      kit=art.createRoofKit(T,await art.loadRoofMaterial(T));
      release=()=>{kit.dispose();art.disposeRoofMaterial(kit.material);};break;
    case 'B649': release=art.disposeLibrary;break;
    case 'B709': kit=await art.loadKit(T);break;
    case 'B43': release=()=>{
      const m=art.clothMaterial;
      for (const v of new Set(Object.values(m))) if (v?.isTexture) v.dispose();
      m.dispose();
    };break;
    case 'B55': release=art.disposeBatch;break;
    case 'B1785': release=art.disposeAtlas;break;
    default: release=art.releaseResources;
  }
  return {art,kit,release:release??(()=>kit?.dispose())};
}

// ES 模块内有共用的工厂缓存。跨视图计数，最后一个使用者离场后再释放。
// 切分支后才到的加载只可交给当前仍有需求的视图，绝不回调原快照。
const shared=new Map();
const snapshots=new WeakMap();
// 仅在收件时求世界外包。平时不遍历顶点或把整份场景写入 DOM。
// 读取当前提交的实例，不从路径推断“已出现”，也不保留已切走的布局。
export function mountedScene(canvas) {
  return snapshots.get(canvas)?.()??null;
}
// 合批前只记工厂真正收到的具名件。验收按两列读取，合并输入不能当作画面可辨的独立节点。
export function fromPieces(node,keys) {
  node.userData.builtFrom=[...new Set(keys)].sort();
  return node;
}
function specimens(nodes) {
  const named=new Set(),inputs=new Set();
  const key=value=>typeof value==='string' && /^([A-Z]{2,3}_\d{2}[A-D]?_\d+)(?:$|\/)/.exec(value)?.[1];
  for(const n of nodes) n.traverseVisible(o=>{
    // 梯档按实际序号重命名，原厂键仍在 node。B349 合批保存三角区间，B529 保存排墙表。
    // 后两种只作为输入。不能从订单或相邻部件推断某个变体已出现。
    const id=key(o.name) || key(o.userData.node);
    if(id) named.add(id);
    if(Array.isArray(o.userData.members)) for(const m of o.userData.members) if(m.count>0 && key(m.node)) inputs.add(key(m.node));
    if(o.userData.zones && Array.isArray(o.userData.parts)) for(const p of o.userData.parts)
      if(key(p.node)) inputs.add(key(p.node));
    for(const name of o.userData.builtFrom??[]) inputs.add(name);
  });
  return {named:[...named].sort(),inputs:[...inputs].sort()};
}
function boundsOf(nodes) {
  const bounds=new T.Box3(),at=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();
  for(const n of nodes) {
    n.updateWorldMatrix(true,true);
    bounds.expandByObject(n);
  }
  if(bounds.isEmpty()) return null;
  nodes[0].matrixWorld.decompose(at,rotation,scale);
  return {position:at.toArray(),rotation:rotation.toArray(),scale:scale.toArray(),
    lo:bounds.min.toArray(),hi:bounds.max.toArray()};
}
// 供同一页面的联验记录持有者。卸载中尚未读完的资源也列出，避免提前宣称已回收。
export function resourceUsage() {
  return Array.from(shared,([batch,entry])=>({batch,users:entry.users,pending:!!entry.pending}));
}

function retain(batch) {
  let entry=shared.get(batch);
  if (!entry) {
    // B4057 的克隆材质仍采样 B337 的两张图集，林场叶片也引用 B31 画笔。
    // 依赖随实际持有者释放，切场时即使仍在读图，也不会提前销毁底图。
    const pins=batch==='B4057'?['B337','B31'].map(retain):[];
    entry={batch,users:0,pins};
    shared.set(batch,entry);
    const start=async()=>{
      if (pins.length) {
        await Promise.all(pins.map(p=>p.pending));
        const failed=pins.find(p=>p.error);
        if (failed) throw failed.error;
      }
      return prepare(batch);
    };
    entry.pending=start().then(value=>{entry.value=value;},error=>{
      entry.error=error;
      console.warn('场景资源未能载入',batch,error);
    }).finally(()=>{
      entry.pending=null;
      collect(entry);
    });
  }
  entry.users++;
  return entry;
}
function collect(entry) {
  if (entry.users || entry.pending || shared.get(entry.batch)!==entry) return;
  shared.delete(entry.batch);
  try {entry.value?.release();}
  catch(error) {console.error('无法释放场景工厂',entry.batch,error);}
  finally {for (const pin of entry.pins) drop(pin);}
}
function drop(entry) {entry.users--;collect(entry);}

// 简图接管期间跨过旧街区与新街区之间的空档，沿用同一份批次计数。
export function holdBatch(batch) {
  let entry=retain(batch);
  return ()=>{
    if(!entry) return;
    const held=entry;
    entry=null;
    drop(held);
  };
}

export function discardGeometry(root) {
  const shapes=new Set();
  root.traverse(m=>{if (m.isMesh) shapes.add(m.geometry);});
  for(const shape of shapes) shape.dispose();
}

// 同一档下，朝向、近看和画质只影响显示。可见信息和交互目标来自快照。
export function detailFor(width,near,combat,quality='auto') {
  const limited=quality==='compact' || quality==='auto' &&
    (width<560 || navigator.deviceMemory<=4 || navigator.hardwareConcurrency<=4);
  const compact=limited || combat;
  const close=near && !combat;
  return {
    id:combat?'battle':close?'close':limited?'compact':'normal',
    far:compact && !close,decor:!combat && (!limited || close),
    pixels:limited?1.25:1.65,shadow:limited?512:1024,compact:limited,combat,
    focus:!compact,reflection:!compact,
  };
}

export function createLibrary(canvas) {
  const held=new Map(),objects=new Map(),sheets=new Map();
  let epoch=0;
  function retire(item) {
    item.node.removeFromParent();
    try {item.dispose?.();}
    catch(error) {console.error('无法释放场景部件',item.node.userData.mount,error);}
  }
  function clear() {
    epoch++;
    snapshots.delete(canvas);
    for (const item of objects.values()) retire(item);
    objects.clear();
    sheets.clear();
    for (const entry of held.values()) drop(entry);
    held.clear();
    canvas.dataset.artState='idle';
    canvas.dataset.artOrders=canvas.dataset.artKits=canvas.dataset.artErrors='';
    delete canvas.dataset.artSites;
    delete canvas.dataset.artComponents;
    delete canvas.dataset.artCost;
  }
  function begin(detail,context=[]) {
    const generation=++epoch;
    const requested=new Set(),errors=new Set(),kept=new Set(),sites=[],components=[];
    const split=new Map();
    const usedSheets=new Set();
    const occurrences=new Map();
    function unique(scope,site,codes,reuse) {
      if (reuse===undefined) return Symbol();
      const id=JSON.stringify([scope,site,codes,reuse]);
      const index=occurrences.get(id)??0;
      occurrences.set(id,index+1);
      // 同一墙面、同一门型或树种也可有多个挂点，永远不从本帧前一处移走实例。
      return id+'/'+index;
    }
    function get(batch) {
      requested.add(batch);
      if (!held.has(batch)) held.set(batch,retain(batch));
      const entry=held.get(batch);
      if (entry.error) errors.add(batch);
      return entry.value;
    }
    // 现场位置用于验收和复用。素材名只接受清单中的常量，不能让玩家文本成为模块名。
    function make(scope,order,site,build,{also=[],reuse,free}={}) {
      if (generation!==epoch) return null;
      const codes=[order,...also];
      const sources=codes.map(id=>sceneOrders.get(id));
      if (sources.includes(undefined) || codes.some(code=>!mounted.has(code))) {
        errors.add(order);return null;
      }
      const handles=sources.map(({batch})=>get(batch));
      const wall=sources[0].batch==='B1033' && order.startsWith('WAL-');
      if(wall) handles.unshift(get('timber-wall'));
      if (handles.includes(undefined)) return null;
      const {art,kit}=handles[0];
      const key=unique(scope,site,codes,reuse);
      let item=objects.get(key);
      if (!item) {
        try {
          const node=build(art,kit,handles);
          if (!node) return null;
          if(!node.isObject3D) throw new Error('工厂未返回场景部件');
          const release=free??(sources[0].batch==='B9984'?art.discard:
            ['B8027','B8582'].includes(sources[0].batch)?art.releaseInstance:undefined);
          const dispose=release?()=>release(node,art,kit):undefined;
          item={node,dispose,reusable:reuse!==undefined};
          objects.set(key,item);
        } catch(error) {
          console.warn('场景采用简化件',order,site,error);
          errors.add(order);
          return null;
        }
      }
      const {node}=item;
      node.removeFromParent();
      const refs=codes.map((code,i)=>code+'@'+sources[i].version);
      node.userData.orders=refs;
      node.userData.mount=site;
      node.userData.scope=scope;
      kept.add(key);
      sites.push({node,slot:{site,orders:refs,scope}});
      return node;
    }
    // 原创组件与原票分列。只复用无活动层、且资源完全由自身持有的静态分块。
    function fixed(scope,site,reuse,build,free) {
      if (generation!==epoch) return null;
      const key=unique(scope,site,['fixed'],reuse);
      let item=objects.get(key);
      if (!item) {
        const node=build();
        if (!node?.isObject3D) throw new Error('静态分块未返回几何根 '+site);
        item={node,dispose:()=>free(node),reusable:true};
        objects.set(key,item);
      }
      item.node.removeFromParent();
      kept.add(key);
      return item.node;
    }
    function record(scope,node,part,site,at,material) {
      if (!node || generation!==epoch) return node;
      const spec=construction[part];
      if (!spec) throw new Error('未登记的场景组件 '+part);
      const {x,y,z}=at;
      const slot={part,site,scope,at:{x,y,z},version:spec.version,material};
      components.push({node,slot});
      Object.assign(node.userData,{component:slot,finish:material});
      return node;
    }
    // 地表缓存只收数值、点和纯数组，不能在这里持有旧快照、命中函数或三维节点。
    function memo(scope,site,reuse,build) {
      if (generation!==epoch) return null;
      const key=JSON.stringify([scope,site,reuse]);
      usedSheets.add(key);
      if(!sheets.has(key)) sheets.set(key,build());
      return sheets.get(key);
    }
    // 城镇由场景订单装配桥、岸和街屋。水层单独持有贴图，加载时只用程序水面。
    // undefined 表示沿用完整套件的水面，null 表示这一帧还在等待城镇贴图。
    function waterMaps() {
      const env=frame.environment;
      if(env?.kind==='town' && env.stream && !env.wildV4) return get('stream')?.maps??null;
    }
    function commit(redraw) {
      if (generation!==epoch) return;
      const env=frame.environment;
      if(typeof window!=='undefined' && (env?.kind==='wild' || env?.wildV4 ||
         env?.stream && env.kind!=='town')) get('hd2d');
      // 先放掉各实例独有的几何，再回收上个地点不用的共享材质。
      for (const [key,item] of objects) if (!kept.has(key)) {
        retire(item);objects.delete(key);
      }
      for(const key of sheets.keys()) if(!usedSheets.has(key)) sheets.delete(key);
      for (const [batch,entry] of held) if (!requested.has(batch)) {
        held.delete(batch);drop(entry);
      }
      const wait=[...held.values()].map(v=>v.pending).filter(Boolean);
      canvas.dataset.artState=wait.length?'loading':errors.size?'fallback':'ready';
      canvas.dataset.artErrors=[...errors].sort().join(' ');
      const kits=new Set();
      for (const entry of held.values()) {
        if(sceneKits[entry.batch]) kits.add(entry.batch);
        for (const pin of entry.pins) kits.add(pin.batch);
      }
      canvas.dataset.artKits=[...kits].sort().join(' ');
      const prepareRows=list=>list.map(({node,slot})=>({slot,nodes:(split.get(node)??[node]).filter(n=>n.parent)}))
        .filter(row=>row.nodes.length);
      const fitted=prepareRows(sites),built=prepareRows(components);
      const rows=fitted.map(row=>row.slot);
      canvas.dataset.artOrders=[...new Set(rows.flatMap(row=>row.orders))].sort().join(' ');
      canvas.dataset.artSites=JSON.stringify(rows);
      canvas.dataset.artComponents=JSON.stringify(built.map(row=>row.slot));
      snapshots.set(canvas,()=>{
        if(generation!==epoch) return null;
        const actual=list=>list.map(({nodes,slot})=>({...slot,world:boundsOf(nodes),...specimens(nodes)}));
        return {generation,detail:detail.id,sites:actual(fitted),components:actual(built),resources:resourceUsage()};
      });
      canvas.dataset.detail=detail.id;
      if (wait.length) void Promise.all(wait).then(()=>{
        if (generation===epoch) redraw();
      });
    }
    function scoped(scope) {
      return {detail,commit,scope,
        fork:(...keys)=>scoped([...scope,...keys]),
        bind:(node,instances)=>split.set(node,instances),
        make:(...args)=>make(scope,...args),
        memo:(...args)=>memo(scope,...args),
        fixed:(...args)=>fixed(scope,...args),
        record:(...args)=>record(scope,...args)};
    }
    const frame=scoped(Array.isArray(context)?context:[context]);
    frame.waterMaps=waterMaps;
    return frame;
  }
  function detach() {
    // 这些根各有回收入口。留在舞台上会随全场清理一并回收实例缓冲。
    snapshots.delete(canvas);
    epoch++;
    for (const item of objects.values()) if(item.reusable) item.node.removeFromParent();
  }
  function usage() {
    return {generation:epoch,holds:held.size,objects:objects.size,sheets:sheets.size};
  }
  return {begin,clear,detach,usage};
}

// 读的是当前绘制提交和显存对象计数。帧率、峰值显存及实机开销在统一联验记录。
export function recordCost(canvas,renderer,extra={}) {
  const {render,memory}=renderer.info;
  const cost={calls:render.calls,triangles:render.triangles,
    geometries:memory.geometries,textures:memory.textures,...extra};
  const report=JSON.stringify(cost);
  if(canvas.dataset.artCost!==report) canvas.dataset.artCost=report;
  return cost;
}

import {SHADOW_LAYER} from '../hd2d/sprite.js';
import {createCityKit,disposeCityKit,settleCityKit,batchCityShadows,getLightingPreset} from './city-kit-base.js';
import {terrainSkin,releaseSkin} from './terrain-skin.js';
import {cityPlan} from './layout.js';
import {cityStreetBed,commonCityFront,commonCityInfill} from './streets.js';
import {commonCityRoom,commonCityFurniture} from './building.js';

// Three 复用点光距离材质和日光深度材质。无贴图的静态投影不会覆盖旧的 map uniform，
// 下个街区就可能重传已归还的底色图。实心投影只需轮廓，在写入 uniform 前去掉贴图。
function solidCityShadow(renderer,object,camera,shadowCamera,geometry,depth) {
  if(depth.alphaTest || depth.displacementMap || depth===object.customDepthMaterial || depth===object.customDistanceMaterial) return;
  depth.map=depth.alphaMap=null;
}

// 每个动态件自有一个可运动的子批次。父节点只承担门槛的平移、朝向，避免 update 重写世界变换。
export function cityChunk(scene,assets,lod,weather,reducedMotion,old,refresh) {
  const plan=cityPlan(scene,lod,weather,reducedMotion);
  if(old && old.key===plan.key && old.assets===assets && !old.outdated()) return old;
  const {seed,timeOfDay}=plan.context;
  const root=new T.Group(),lights=[],motions=[],built=[];
  // 室内投影单独挂到光照层，不给家具槽位增加第二套实体顶点。
  const roomShadow=scene.room&&lod>0?new T.Group():null;
  const fallback=timeOfDay==='night'?'cityNight':timeOfDay;
  const preset=timeOfDay==='eternal'?getLightingPreset('eternalNight'):
    assets?.mod.lightingPreset?.(timeOfDay,plan.context)??
      getLightingPreset(scene.lightingPreset==='noon'?fallback:scene.lightingPreset,fallback);
  const known=id=>!!assets?.hooks.has(id) && !!assets.mod.hooks[id];
  const revision=kitRevision(),entry=typeof window==='undefined'?null:retain('hd2d');
  const outdated=()=>revision!==kitRevision();
  let released=false;
  if(refresh && entry?.pending) void entry.pending.then(()=>{
    if(!released && outdated()) refresh();
  });
  function release() {
    if(released) return;
    released=true;
    root.removeFromParent();
    if(roomShadow) {
      roomShadow.removeFromParent();
      disposeCityKit(roomShadow);
      roomShadow.clear();
    }
    releaseSkin(root);
    disposeCityKit(root);
    root.clear();
    for(const light of lights) if(light.ownerNode) light.ownerNode=null;
    motions.length=lights.length=0;
    if(entry) drop(entry);
  }
  // 显隐随所属组，避免在灯光参数的序列化结果里包含整棵几何树。
  function registerLight(light,ownerNode) {
    Object.defineProperty(light,'ownerNode',{value:ownerNode,writable:true});
    lights.push(light);
  }
  function batchInto(parent,draw) {
    const k=createCityKit({seed,lod,city:scene.cityId,scope:root.id});
    try {draw(k);} finally {parent.add(k.finish());}
    return parent.children.at(-1);
  }
  try {
    setSurfaceWeather({...weather,indoor:!!scene.room});
    const layout=scene.districtLayout;
    // 俯瞰覆盖整区，放大投影分格以减少两级日照重复提交。
    const cellSize=lod===1?32:16;
    if(layout && !scene.room) terrainSkin(root,plan.context,{lights});
    batchInto(root,k=>{
      if(!layout&&!scene.room) cityStreetBed(k,plan.context,known(scene.landmarkModel),assets?.mod?.ownsStreetBed===true);
      for(const job of plan.jobs) {
        const {kind,model,transform}=job;
        const {x,y,z,yaw}=transform;
        const local=new T.Group();
        // 动态件的注册与装配都可能抛错，先把容器纳入批次的释放树。
        root.add(local);
        local.position.set(x,y,z);
        local.rotation.y=yaw;
        local.updateMatrix();
        function addLight(spec) {
          const point=new T.Vector3().fromArray(spec.position).applyMatrix4(local.matrix);
          registerLight({...spec,point},local);
        }
        function motion({id,pivot,draw,update,articulated=false}) {
          // 复合运动分开承载轨道坡度与车身转向，灯和挂点跟随最终车身。
          const group=articulated?new T.Group():batchInto(local,draw);
          if(articulated) local.add(group);
          const body=articulated?batchInto(group,draw):group;
          group.name=id;
          group.position.fromArray(pivot);
          update(group,0,body);
          settleCityKit(body);
          // 桥跨和岸屋随镜头独立显隐。实心投影在组内合批，随组移动或退出。
          if(lod>0 && !scene.room && !articulated && ['bridge','lot'].includes(group.userData.cutKind))
            batchCityShadows(group,SHADOW_LAYER,{localToRoot:true,cellSize});
          // 墙和夹层借此接口分组，剖切只改材质覆盖率，实体轮廓固定。
          group.userData.moving=!['roomWall','upper','beam','fixture','partition'].includes(group.userData.cutKind);
          if(!reducedMotion&&group.userData.moving) motions.push(seconds=>update(group,seconds,body));
        }
        const ctx={...job.ctx,motion,addLight,light:typeof scene.light==='string'?scene.light:addLight};
        const custom=known(model);
        function drawJob(k) {
          if(kind==='infill') {commonCityFront(k,ctx);return;}
          if(custom) {
            const made=assets.mod.buildHook(k,model,ctx);
            if(made===false && kind==='front' && ctx.lot) commonCityFront(k,ctx);
            else if(made===false) throw Error('未知挂点 '+model);
            built.push(model);
          } else if(kind==='front') commonCityFront(k,ctx);
          else if(kind==='room') commonCityRoom(k,ctx);
          if(kind==='room' && !(custom && assets.mod.rendersFurniture===true)) commonCityFurniture(k,ctx);
        }
        if(job.lot && !scene.room) {
          local.name=job.lot.owner;
          local.userData.cutKind='lot';local.userData.lot=job.lot;
          batchInto(local,k=>{
            drawJob(k);
            if(!job.lot.door) return;
            const id='street.streetLight.doorLamp',fixture=modelSpec(id)?.lights?.[0];
            const [u,v,w]=fixture?.point??fixture?.at??[0,.2,0];
            const x=-1.1,z=.35;
            addLight({kind:'door',position:[x+u,2.05+v,z+w],id:job.lot.owner+'/lamp',drop:2.05+v,
              surface:job.lot.door.surface,main:job.lot.stories>=3});
            if(k.hasModel(id)) k.addModel(id,{x,y:2.05,z,lights:false});
            else k.add('lantern',{x,y:2.25,z,scale:.65});
          });
        } else k.withTransform(transform,()=>drawJob(k));
        if(!local.children.length) root.remove(local);
      }
      if(!layout && !scene.room && Array.isArray(scene.infill)) {
        const customInfill=typeof assets?.mod?.buildInfill==='function'?assets.mod.buildInfill:null;
        for(const lot of scene.infill) {
          k.withTransform({x:lot.at.x,y:lot.at.y,z:lot.at.z,yaw:lot.yaw},()=>{
            if(customInfill) customInfill(k,lot,plan.context);
            else commonCityInfill(k,lot,plan.context);
          });
        }
      }
    });
    root.name=scene.room?.id??scene.district;
    if(roomShadow) {
      roomShadow.matrixAutoUpdate=false;
      roomShadow.matrix=root.matrix;
      batchCityShadows(root,SHADOW_LAYER,roomShadow);
    } else if(layout&&lod>0) batchCityShadows(root,SHADOW_LAYER,{cellSize});
    const pivots=[];
    root.updateMatrixWorld();
    root.traverse(node=>{
      if(node.isMesh && node.castShadow && node.onBeforeShadow===T.Object3D.prototype.onBeforeShadow)
        node.onBeforeShadow=solidCityShadow;
      if(!node.userData.cityBatch) return;
      for(const p of node.userData.pivots??[]) pivots.push({...p,parent:node});
      for(const spec of node.userData.lights??[]) {
        const point=spec.point.clone().applyMatrix4(node.matrixWorld);
        const id=spec.id??root.name+'/model/'+lights.length;
        registerLight({...spec,id,point},node);
        if(node.parent!==root && node.userData.moving!==false && !reducedMotion) motions.push(()=>{
          node.updateWorldMatrix(true,false);
          point.copy(spec.point).applyMatrix4(node.matrixWorld);
        });
      }
    });
    return {root,roomShadow,lights,pivots,built,preset,timeOfDay,release,key:plan.key,assets,outdated,
      animate(seconds){for(const update of motions) update(seconds);},
      animated:motions.length>0||lights.some(l=>l.pulse)};
  } catch(e) {release();throw e;}
}
