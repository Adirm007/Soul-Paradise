// 从磁盘装载三套独立清单，逐个实建 Three 网格。浏览器 /three.module.js 对应安装的同一 Three 包。
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildWorldRegistry} from '../../src/world/components.ts';
import {atlas,cityManifest,cityHooks,projectCityScene,landing,journal,validateAtlas} from '../../src/world/cities/index.ts';
import {traveler} from './v2-world.ts';
import {cityInterior} from '../../src/world/interior.ts';
import {hookIdForRoom} from '../../src/world/contracts.ts';

registerHooks({resolve(spec,ctx,next) {
  return spec.endsWith('/three.module.js')?{shortCircuit:true,url:import.meta.resolve('three')}:next(spec,ctx);
}});
const base=new URL('../../web/world/scene-assets/',import.meta.url);
const p1=await import(new URL('city-kit-base.js',base));
const {cityPlan}=await import(new URL('layout.js',base));
const {commonCityRoom}=await import(new URL('building.js',base));
const {Vector3,Group}=await import('three');
const {terrainSkin,releaseSkin}=await import(new URL('terrain-skin.js',base));
const supportCounts={};
const errors=[];
const check=(condition,label)=>{if(!condition) errors.push(label);};
const unique=(a,label)=>check(new Set(a).size===a.length,label+' 有重复编号');
const difference=(a,b)=>a.filter(id=>!b.includes(id));
const doc=readFileSync(new URL('../../docs/V2-P1-套件图元表.md',import.meta.url),'utf8');
const dimensions=new Map();
for(const [,key,x,y,z] of doc.matchAll(/\x60(\w+)\x60(?:\s*\|\s*|（)([\d.]+)\s*×\s*([\d.]+)\s*×\s*([\d.]+)/g))
  dimensions.set(key,[+x,+y,+z]);
for (const [key,xyz] of Object.entries(p1.cityPartDimensions))
  check(JSON.stringify(dimensions.get(key))===JSON.stringify(xyz),'名义尺寸不符 '+key+' '+JSON.stringify([dimensions.get(key),xyz]));
check(dimensions.size===69 && p1.cityParts.length===69 && p1.cityParts.every(s=>dimensions.has(s)),'图元总数或命名不符');
check(p1.cityMaterials.length===46 && p1.cityMaterials.every(s=>doc.includes('\x60'+s+'\x60')),'材质登记不符');
check(Object.keys(p1.cityLightingPresets).length>=11 && Object.keys(p1.cityLightingPresets).every(s=>doc.includes('\x60'+s+'\x60')),'光照登记不符');
console.log('P1',dimensions.size,'图元',p1.cityMaterials.length,'材质',Object.keys(p1.cityLightingPresets).length,'预设');
const reg=buildWorldRegistry(),stats={hooks:0,landmarks:0,facades:0,interiors:0,shells:0,props:0,materials:0,meshes:0,vertices:0,disposed:0};
const landmarkShape=new Map();
function inspectRoot(root,label) {
  const signature=createHash('sha256');
  const resources=new Set(),events=[];
  let local=0;
  root.traverse(node=>{
    if(!node.isMesh) return;
    const {geometry,material}=node;
    local++; stats.meshes++;
    resources.add(geometry);resources.add(material);
    if(node.isInstancedMesh) resources.add(node);
    for(const item of Object.values(material)) if(item?.isTexture) resources.add(item);
    for(const attr of [geometry.attributes.position,geometry.attributes.normal,node.instanceMatrix].filter(Boolean)) {
      check(attr.count>0 && attr.array.every(Number.isFinite),label+' 顶点或变换矩阵异常');
      signature.update(attr.array);
    }
    stats.vertices+=geometry.attributes.position.count*(node.isInstancedMesh?node.count:1);
  });
  check(local>0,label+' 空网格');
  for(const item of resources) item.addEventListener('dispose',()=>events.push(item));
  p1.disposeCityKit(root);
  p1.disposeCityKit(root);
  check(events.length===resources.size&&new Set(events).size===resources.size,label+' 资源未恰好释放一次 '+events.length+'/'+resources.size);
  stats.disposed+=events.length;
  return signature.digest('hex');
}
for(const part of p1.cityParts) {
  const k=p1.createCityKit({seed:1219,lod:2});
  try {k.add(part);inspectRoot(k.finish(),'P1.'+part);} catch(e) {errors.push('P1.'+part+' '+e.message);}
}
// F4 的独立让视件可能只有 GLB。保留上面的纯图元检查，随后从本地读入实件。
// 无 WebGL 环境仍走程序材质，逐根核对几何、材质和纹理的释放事件。
const {loadKits,disposeKits}=await import(new URL('models.js',base));
globalThis.window=globalThis;
globalThis.__soulMap={resource(path,expected){
  if(path==='/scene-assets/textures/manifest.json')return {};
  const bytes=readFileSync(new URL(path.slice('/scene-assets/'.length),base));
  if(path.endsWith('/manifest.json'))return JSON.parse(bytes.toString('utf8'));
  check(createHash('sha256').update(bytes).digest('hex')===expected,path+' GLB 摘要不符');
  return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
}};
try {
  const kits=await loadKits();
  check(kits.models===1069,'GLB 主件载入不全 '+kits.models);
} finally {
  delete globalThis.__soulMap;
  delete globalThis.window;
}
for(const {id,module} of cityManifest.cities) {
  const city=atlas(reg,id);
  validateAtlas(city);
  const rows=JSON.parse(readFileSync(new URL(city.assetManifestPath,base),'utf8'));
  const art=await import(new URL(module,base));
  const map=cityHooks(city),model=rows.map(r=>r.id),runtime=Object.keys(art.hooks);
  const diff={缺件:difference(map,model),多余:difference(model,map),缺注册:difference(model,runtime),多注册:difference(runtime,model)};
  unique(map,id+' 蓝图');unique(model,id+' 模型');unique(runtime,id+' 模块');
  check(Object.values(diff).every(a=>!a.length),id+' 差集不为空');
  check(art.cityId===id,id+' 入口别名不符');
  const counts=Object.fromEntries(Object.entries(Object.groupBy(rows,h=>h.module?.slice(2,-3)??'shells')).map(([k,v])=>[k,v.length]));
  counts.props=Object.keys(art.props).length;
  counts.materials=Object.keys(art.materials).length;
  for(const [key,n] of Object.entries({landmarks:3,facades:12,props:40,materials:10})) check(counts[key]>=n,id+' '+key+' 数量不足');
  const full=[...city.buildings.filter(b=>b.interior==='full'),...city.properties].flatMap(b=>b.rooms.map(hookIdForRoom));
  const state=traveler(id),ledger=journal(state,20);
  const jobsById=new Map(),infill=[],outdoors=new Map();
  function snapshot(district,building){
    ledger.visit=landing(city,district,building);
    const scene=projectCityScene(state,reg);
    const plan=cityPlan(scene,2,'clear',true);
    for(const job of plan.jobs) if(job.kind!=='infill') jobsById.set(job.model,job);
    return scene;
  }
  for(const d of city.districts) {
    const scene=snapshot(d.id);
    outdoors.set(d.id,scene);
    for(const lot of scene.infill) infill.push({scene,lot});
  }
  const rooms=new Map([...city.buildings,...city.properties].filter(place=>place.rooms?.length).map(place=>{
    const room=cityInterior(place);
    const scene=snapshot(place.district,place.id);
    check(scene.room?.planV4?.owner===place.id&&room.subRooms.length&&room.corridors.length&&
      room.partitions.length===room.planV4.openings.length,place.id+' 缺少分室蓝图');
    return [room.model,{room,owner:place.id,district:place.district,building:place.id,shellKit:room.shellKit,
      interiorTheme:place.interiorTheme,cityId:id,at:room.door}];
  }));
  check(rooms.size===rows.filter(r=>!r.module||r.module==='./interiors.js').length,id+' 室内数量不符');
  const actual=rows.filter(x=>x.module==='./interiors.js').map(x=>x.id);
  check(!difference(full,actual).length&&!difference(actual,full).length,id+' 精装内景不符');
  const dawn=parseInt(city.sky.dawn),dusk=parseInt(city.sky.dusk);
  const lights=[['dawn',dawn+.25],['noon',12],['dusk',dusk-.25],['cityNight',23]].map(([phase,h])=>
    art.lightingPreset(phase,{localHour:h,localMinuteOfDay:h*60,civic:true,beam:true}));
  check(lights.every(x=>x && Number.isFinite(x.keyIntensity) && Number.isFinite(x.ambientIntensity)),id+' 光照参数缺失');
  counts.lighting=new Set(lights.map(s=>JSON.stringify(s))).size;
  check(counts.lighting===4,id+' 未形成晨昼昏夜四套灯光 '+counts.lighting);
  for(const row of rows) {
    const hook=art.hooks[row.id];
    if(!hook||typeof hook.build!=='function'){errors.push(row.id+' 无法装配'); continue;}
    if(row.module) {
      check(/^\.\/(landmarks|districts|facades|interiors)\.js$/.test(row.module),row.id+' 非法模块');
      const part=await import(new URL(row.module,new URL(module,base)));
      check(typeof part[row.export]==='function',row.id+' 缺失入口 '+row.export);
      if(row.module==='./interiors.js') {
        check(hook.zones?.length>=3,row.id+' 缺少交互区');
        for(const zone of hook.zones??[]) check(zone.label && zone.front?.length===3 && zone.front.every(Number.isFinite),row.id+' 交互面无效');
      }
    } else check(hook.shell===row.shell && row.shell?.startsWith('shell') && dimensions.has(row.shell),row.id+' 通用内景缺失');
    const k=p1.createCityKit({seed:1219,lod:2}),dynamic=[];
    try {
      const interior=rooms.get(row.id);
      if(!row.module||row.module==='./interiors.js') check(!!interior,row.id+' 无室内蓝图');
      const job=jobsById.get(row.id);
      check(!!job?.ctx.districtLayout&&job.ctx.layoutVersion===4,row.id+' 未经过正式街区装配');
      if(job?.kind==='front'||interior) check(!!job?.lot,row.id+' 缺少地块');
      const ctx={...job.ctx,localHour:12,localMinuteOfDay:720,light(){},addLight(){},
        beaconOn:true,cableRunning:true,tramRunning:true,heatOn:true,beam:true,motion:m=>dynamic.push(m)};
      const built=art.buildHook(k,row.id,ctx);
      check(built!==false,row.id+' 构造器拒绝');
      // 电车挂点只注册运动件，静态根允许为空，但运动件必须实际绘制并随根回收。
      const root=k.finish();
      const outside=new Set();
      const verifyBridges=row.module==='./districts.js'&&['sylvane','blackwell','mornhall'].includes(id);
      const stage=new Group();
      const skin=verifyBridges&&terrainSkin(stage,ctx);
      if(skin)stage.add(root);
      for(const part of dynamic) {
        const d=p1.createCityKit({seed:1219,lod:2});
        part.draw(d);
        const child=d.finish();
        check(child.children.length>0,row.id+'/'+part.id+' 运动件空网格');
        root.add(child);
        if(skin)part.update?.(child,0,child);
        if(part.id==='room-street-bed'||part.id.startsWith('room-outside/')) {
          part.update(child,0,child);
          const data=child.userData,label=row.id+'/'+part.id;
          check(!outside.has(part.id),label+' 重复装配');
          outside.add(part.id);
          if(part.id==='room-street-bed')check(data.streetBed&&Number.isFinite(data.streetTone),label+' 街底色');
          else check(data.cutKind==='roomWall'&&data.wall===part.id.at(-1),label+' 未跟随同向墙面');
          child.traverse(node=>{
            if(node.isMesh)check(node.userData.noPick&&!node.castShadow&&!node.receiveShadow,label+' 拾取或投影');
          });
        }
      }
      if(skin){
        const bridges=new Set(skin.children.filter(n=>n.userData.cutKind==='bridge'&&n.getObjectByProperty('isMesh',true)).map(n=>n.name));
        stage.traverse(n=>{
          const owner=n.userData.bridgeSupport;
          if(!owner)return;
          check(bridges.has('bridge/'+owner),row.id+' 附件缺承载桥组 '+n.name+' → '+owner);
          const key=n.name.startsWith('abutment/')?'站板桥台':n.name.startsWith('pier/')?'桥墩':'街景附件';
          supportCounts[key]=(supportCounts[key]??0)+1;
        });
        stage.remove(root);
        releaseSkin(skin);
        p1.disposeCityKit(skin);
      }
      if(interior)check(['room-street-bed',...'NESW'.split('').map(s=>'room-outside/'+s)].every(id=>outside.has(id)),
        row.id+' 缺少墙外四向组或路基');
      const shape=inspectRoot(root,row.id);
      if(row.module==='./landmarks.js'){
        check(!landmarkShape.has(shape),row.id+' 与 '+landmarkShape.get(shape)+' 地标几何完全相同');
        landmarkShape.set(shape,row.id);
      }
    } catch(e){errors.push(row.id+' '+e.stack.split('\n').slice(0,3).join(' '));}
  }
  check(typeof art.buildInfill==='function',id+' 缺失连续街屋 buildInfill');
  // 05:10 俯瞰，玩家没有开提灯。组装街段、整排立面和子件后，按相机焦点复核五灯分配。
  if(id==='blackwell') {
    const district='blackwell.d.span5_bookstreet';
    const scene={...outdoors.get(district),localHour:310/60,localMinuteOfDay:310,light:'night'};
    const {jobs,context}=cityPlan(scene,1,'rain',true);
    const kit=p1.createCityKit({seed:context.seed,lod:1}),lights=[];
    for(const {model,transform,ctx,kind} of jobs) {
      if(kind==='infill')continue;
      const addLight=spec=>{
        const point=new Vector3(...spec.position).applyAxisAngle(new Vector3(0,1,0),transform.yaw).add(transform);
        if(spec.main&&spec.surface===district+'.s.folio')lights.push({...spec,point});
      };
      kit.withTransform(transform,()=>art.buildHook(kit,model,{...ctx,addLight,light:addLight,motion(){}}));
    }
    inspectRoot(kit.finish(),district+' 05:10');
    const frames=scene.districtLayout.framing.filter(f=>f.kind==='folio');
    const {assets}=JSON.parse(readFileSync(new URL('models/street/manifest.json',base)));
    check(lights.length===5&&frames.length===5,district+' 桥面五灯数量不符');
    for(const [i,{asset,at,yaw}] of frames.entries()){
      const point=new Vector3(...assets[asset].lights[0].point).applyAxisAngle(new Vector3(0,1,0),yaw).add(at);
      const light=lights.find(l=>l.id.endsWith('.folio'+(i+1)));
      check(light&&light.point.distanceTo(point)<.001,district+' 桥面灯锚点 '+i);
    }
    console.log('俯瞰五灯',district,JSON.stringify(lights.map(l=>l.id)));
  }
  if(typeof art.buildInfill==='function') {
    check(infill.length>0,id+' 缺街屋地块');
    for(const {scene,lot} of infill.slice(0,3)) {
      const k=p1.createCityKit({seed:1219,lod:2});
      try {
        art.buildInfill(k,lot,{...scene,lot:lot.lot,seed:1219,lod:2,localHour:12,localMinuteOfDay:720,light(){},addLight(){},motion(){}});
        inspectRoot(k.finish(),lot.id);
      } catch(e){errors.push(lot.id+' '+e.stack.split('\n').slice(0,3).join(' '));}
    }
  }
  // 不加载城市专件时，房间仍须能从同一份多板蓝图装配。
  const fallback=p1.createCityKit({seed:1219,lod:2});
  const ctx=jobsById.get(rooms.keys().next().value).ctx;
  commonCityRoom(fallback,{...ctx,light(){},addLight(){},motion(){}});
  inspectRoot(fallback.finish(),id+' 内景回退');
  stats.hooks+=map.length;
  for(const p of ['landmarks','facades','interiors','shells','props','materials'])stats[p]+=counts[p];
  console.log(city.name,id,map.length,JSON.stringify(diff),JSON.stringify(counts));
}
disposeKits();
console.log('桥组归属',supportCounts);
for(const key of ['站板桥台','桥墩','街景附件'])check(supportCounts[key]>0,key+' 未实建');
console.log('实建统计',JSON.stringify(stats));
check(cityManifest.cities.length===8&&stats.hooks===910,'预装八城应为 910 个唯一挂点，实际 '+stats.hooks);
console.log('问题数',errors.length);
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
