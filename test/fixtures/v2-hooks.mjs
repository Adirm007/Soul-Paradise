// 从磁盘装载三套独立清单，逐个实建 Three 网格。浏览器 /three.module.js 对应安装的同一 Three 包。
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildWorldRegistry} from '../../src/world/components.ts';
import {atlas,cityManifest,cityHooks,projectCityScene,validateAtlas} from '../../src/world/cities/index.ts';
import {start} from './v2-world.ts';
import {cityInterior} from '../../src/world/interior.ts';
import {hookIdForDistrict,hookIdForRoom} from '../../src/world/contracts.ts';

registerHooks({resolve(spec,ctx,next) {
  return spec.endsWith('/three.module.js')?{shortCircuit:true,url:import.meta.resolve('three')}:next(spec,ctx);
}});
const base=new URL('../../web/world/scene-assets/',import.meta.url);
const p1=await import(new URL('city-kit-base.js',base));
const {cityPlan}=await import(new URL('layout.js',base));
const {commonCityRoom}=await import(new URL('building.js',base));
const {Vector3}=await import('three');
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
  const rooms=new Map([...city.buildings,...city.properties].filter(place=>place.rooms?.length).map(place=>{
    const room=cityInterior(place);
    check(room.subRooms.length>=2&&room.corridors.length&&room.partitions.length,place.id+' 缺少分室蓝图');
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
    const dist=row.module==='./districts.js'?city.districts.find(d=>hookIdForDistrict(d.id)===row.id):null;
    try {
      const interior=rooms.get(row.id);
      if(!row.module||row.module==='./interiors.js') check(!!interior,row.id+' 无室内蓝图');
      const ctx={...interior,id:row.id,seed:1219,lod:2,localHour:12,localMinuteOfDay:720,light(){},addLight(){},
        beaconOn:true,cableRunning:true,tramRunning:true,heatOn:true,beam:true,doors:[],floor:0,furniture:[],motion:m=>dynamic.push(m),
        ...(dist?{width:dist.width,depth:dist.depth,terrainProfile:dist.terrainProfile??city.terrainProfile,
          streetLayout:dist.streetLayout,pavingStyle:dist.pavingStyle??city.pavingStyle,span:dist.span,neck:dist.neck,stops:dist.stops}:{})};
      // 与 scene-assets/library.js 的室内派发一致，两个沿用旧样品的挂点组使用共享装配。
      const built=hook.shell&&(id==='alden'||id==='ashport')?commonCityRoom(k,ctx):art.buildHook(k,row.id,ctx);
      check(built!==false,row.id+' 构造器拒绝');
      // 电车挂点只注册运动件，静态根允许为空，但运动件必须实际绘制并随根回收。
      const root=k.finish();
      for(const part of dynamic) {
        const d=p1.createCityKit({seed:1219,lod:2});
        part.draw(d);
        const child=d.finish();
        check(child.children.length>0,row.id+'/'+part.id+' 运动件空网格');
        root.add(child);
      }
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
    const state=start(id).v2;
    for(const district of ['blackwell.d.clock_spire','blackwell.d.span5_bookstreet']){
      state.cities.visit.district=district;
      const scene={...projectCityScene(state,reg),localHour:310/60,localMinuteOfDay:310};
      const {jobs,context}=cityPlan(scene,1,'rain',true);
      const kit=p1.createCityKit({seed:context.seed,lod:1}),lights=[];
      const aim=new Vector3(0,scene.at.y+3.5,0);
      for(const {model,transform,ctx} of jobs) {
        const addLight=({id,position})=>{
          const point=new Vector3(...position).applyAxisAngle(new Vector3(0,1,0),transform.yaw).add(transform);
          lights.push({id:id.split('.').at(-1),range:aim.distanceToSquared(point)});
        };
        kit.withTransform(transform,()=>art.buildHook(kit,model,{...ctx,addLight}));
      }
      p1.disposeCityKit(kit.finish());
      const nearest=lights.sort((a,b)=>a.range-b.range).slice(0,5).map(l=>l.id);
      check([...nearest].sort().join(',')==='north-20,north20,south-28,south0,south28',district+' 前五盏灯不全在桥上');
      console.log('俯瞰五灯',district,JSON.stringify(nearest));
    }
  }
  if(typeof art.buildInfill==='function') {
    for(let v=0;v<3;v++) {
      const k=p1.createCityKit({seed:1219+v,lod:2});
      try {
        art.buildInfill(k,{id:id+'.infill.'+v,at:{x:0,y:0,z:0},yaw:0,solid:{x:0,z:-7,width:18,depth:14},variant:v,stories:2,overlook:id==='blackwell'&&v===2},
          {seed:1219+v,lod:2,localHour:12,localMinuteOfDay:720,cityId:id,district:city.entry,terrainProfile:city.terrainProfile,light(){},addLight(){},motion(){}});
        inspectRoot(k.finish(),id+'.infill.'+v);
      } catch(e){errors.push(id+'.infill.'+v+' '+e.stack.split('\n').slice(0,3).join(' '));}
    }
  }
  stats.hooks+=map.length;
  for(const p of ['landmarks','facades','interiors','shells','props','materials'])stats[p]+=counts[p];
  console.log(city.name,id,map.length,JSON.stringify(diff),JSON.stringify(counts));
}
console.log('实建统计',JSON.stringify(stats));
check(cityManifest.cities.length===8&&stats.hooks===910,'预装八城应为 910 个唯一挂点，实际 '+stats.hooks);
console.log('问题数',errors.length);
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
