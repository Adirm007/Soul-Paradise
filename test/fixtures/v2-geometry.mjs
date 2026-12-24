// 在实际画帧上检查桥体。保持原渲染器、投影、点选与碰撞判定完整。
export async function measureBridge() {
  const T=await import('/three.module.js');
  const {inspectView}=await import('/view.js');
  const prior=T.Scene.prototype.onAfterRender;
  T.Scene.prototype.onAfterRender=function(renderer,scene,camera,...rest) {
    prior.call(this,renderer,scene,camera,...rest);
    const canvas=renderer.domElement,bank=this.getObjectByName('路肩和岸坡');
    if(canvas.id!=='world')return;
    // 曲线山径按本地截面取三条采样线。用相机实际绘制的场景检查每一点下方的路面。
    if(camera.isPerspectiveCamera&&camera.userData.hd2d) window.trailFrame=probes=>{
      const meshes=[];
      let foreground=0;
      this.traverseVisible(o=>{
        if(!o.isMesh)return;
        if(o.userData.noPick) {foreground++;return;}
        if(!o.isInstancedMesh&&o.geometry?.attributes.position?.count)meshes.push(o);
      });
      const ray=new T.Raycaster();
      ray.near=0;ray.far=.34;
      const misses=probes.filter(p=>{
        ray.set(new T.Vector3(p.x,p.y+.18,p.z),new T.Vector3(0,-1,0));
        return !ray.intersectObjects(meshes,false).some(hit=>Math.abs(hit.point.y-p.y)<.11);
      });
      return {meshes:meshes.length,foreground,misses};
    };
    if(!bank)return;
    window.ridgeFrame=()=>{
      const groves=[],ridges=[],banks=[];
      this.traverse(o=>{
        const grove=o.userData.silhouette;
        if(grove?.order==='FAR-03')groves.push({...grove,x:o.position.x,z:o.position.z});
        if(o.name.startsWith('ridge/'))ridges.push(o.name);
      });
      bank.traverse(o=>{
        if(!o.isMesh)return;
        const mat=o.userData.original??o.material;
        o.geometry.computeBoundingBox();
        const size=o.geometry.boundingBox.getSize(new T.Vector3());
        banks.push({name:mat.name,valley:!!mat.userData.valley,height:size.y});
      });
      return {groves,ridges,banks};
    };
    window.bridgeFrame=key=>{
      const {targets,actors}=inspectView(canvas);
      const tile=targets.find(p=>p.key===key);
      if(!tile)throw Error('目标格未显露 '+key);
      const ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2(2*tile.x/canvas.clientWidth-1,1-2*tile.y/canvas.clientHeight),camera);
      const profiles=[],slopes=[];
      this.traverse(o=>{
        const cut=o.userData.cutaway;
        if(!cut?.profile)return;
        const size=new T.Box3().setFromObject(o).getSize(new T.Vector3());
        profiles.push({part:cut.profile,mode:o.userData.faded||0,volume:size.x*size.y*size.z,
          hits:ray.intersectObject(o,true).length});
      });
      bank.traverse(o=>{
        if(!o.isMesh)return;
        const material=o.userData.original??o.material;
        o.geometry.computeBoundingBox();
        const box=o.geometry.boundingBox,size=box.getSize(new T.Vector3());
        slopes.push({name:material.name,valley:!!material.userData.valley,y:box.min.y,
          w:size.x,h:size.y,d:size.z,count:o.geometry.attributes.position.count});
      });
      return {profiles,slopes,tile,actors:actors.length};
    };
  };
}
export function bridgeFrame(key) { return window.bridgeFrame(key); }
export function trailFrame(probes) { return window.trailFrame(probes); }
export function ridgeFrame() { return window.ridgeFrame(); }

export async function measureProfiles() {
  const T=await import('/three.module.js');
  const {createCityKit,disposeCityKit}=await import('/scene-assets/city-kit-base.js');
  const kit=createCityKit({seed:'檐扣'}),samples={CylinderGeometry:[],TorusGeometry:[]};
  for(const r of [.5,.75,1]) {
    for(let i=0;i<6;i++) {
      kit.cylinder('brass',i,0,0,r*.3,.3,1,10);
      kit.ring('brass',i,0,2,.5,r*.05);
    }
    samples.CylinderGeometry.push(new T.CylinderGeometry(r,1,1,10));
    samples.TorusGeometry.push(new T.TorusGeometry(1,r*.1,6,16));
  }
  const root=kit.finish(),faults=[],freed=[];
  let instances=0;
  for(const mesh of root.children) {
    const geo=mesh.geometry;
    if(!mesh.isInstancedMesh||!mesh.morphTexture||!mesh.castShadow)throw Error(mesh.name+' 未复用投影轮廓');
    mesh.morphTexture.addEventListener('dispose',()=>freed.push(geo.type));
    const presets=samples[geo.type];
    for(let i=0;i<mesh.count;i++) {
      const ref=presets[Math.floor(i/6)];
      const probe={morphTargetInfluences:[0,0]};
      mesh.getMorphAt(i,probe);
      const weights=probe.morphTargetInfluences;
      const which=weights.indexOf(1);
      if(weights.some(x=>x!==0&&x!==1)||which+1!==Math.floor(i/6))faults.push('实例轮廓 '+i);
      for(const key of ['position','normal','uv','index']) {
        const source=key==='index'?geo.index:geo.morphAttributes[key]?.[which]??geo.attributes[key];
        const target=key==='index'?ref.index:ref.attributes[key];
        if(source.count!==target.count||source.array.some((x,n)=>Math.abs(x-target.array[n])>.000001))
          faults.push(geo.type+' '+i+' '+key);
      }
      instances++;
    }
  }
  for(const items of Object.values(samples)) for(const geometry of items)geometry.dispose();
  disposeCityKit(root);
  return {instances,draws:root.children.length,freed:freed.sort(),faults};
}

// 真实 Three 网格取样。用同一对高低台面强制对照三套护栏与支承，逐面测梯背闭口。
export async function sampleFoundations(inputs) {
  const T=await import('/three.module.js');
  const {groundWorks,disposeSkin}=await import('/scene-assets/fabric.js');
  const {environmentFor,rise}=await import('/scene-assets/layout.js');
  const build=(_,key,make)=>make();
  const frame={fixed:build,memo:build,record(){},detail:{far:false}};
  const histogram=group=>{
    const counts={};
    group.traverse(o=>{
      if(!o.geometry)return;
      const key=o.material.name||o.userData.finish||(o.material.metalness>.5?'metal':'matt');
      counts[key]=(counts[key]??0)+o.geometry.attributes.position.count*(o.isInstancedMesh?o.count:1);
    });
    return counts;
  };
  return inputs.map(scene=>{
    const root=new T.Group(),env=environmentFor(scene);
    groundWorks(root,scene,env,frame,[]);
    const under=root.getObjectByName('梁下支承'),floor=root.getObjectByName('楼面和断面/10');
    const rock=root.getObjectByName('梯下支承').children.find(o=>o.material?.name==='地层/stone');
    const walls=[],ends=[];
    if(rock) {
      const p=rock.geometry.attributes.position;
      for(let i=0;i<p.count;i+=4) {
        const x=(p.getX(i)+p.getX(i+1))/2,z=(p.getZ(i)+p.getZ(i+1))/2;
        const span=Math.hypot(p.getX(i)-p.getX(i+1),p.getZ(i)-p.getZ(i+1));
        if(Math.abs(p.getY(i+2)-env.base)<.0001)walls.push({x,z,span,top:p.getY(i)});
      }
    }
    for(const link of env.links) {
      const steps=link.structure.surfaces.filter(p=>p.part==='tread');
      for(const p of steps) {
        const axis=p.width<p.depth?'x':'z',width=Math.min(p.width,p.depth);
        const overlap=q=>Math.abs(q.x-p.x)<(q.width+p.width)/2-.001 && Math.abs(q.z-p.z)<(q.depth+p.depth)/2-.001;
        if(env.layer.some(q=>q.y<p.y&&overlap(q)))continue;
        for(const sign of [-1,1]) {
          const edge=p[axis]+sign*width/2;
          if(steps.some(q=>q!==p&&q.section===p.section&&Math.abs(q[axis]-edge-sign*Math.min(q.width,q.depth)/2)<.001))continue;
          const x=axis==='x'?edge:p.x,z=axis==='z'?edge:p.z;
          const match=walls.some(w=>Math.hypot(w.x-x,w.z-z)<.001&&w.span>=Math.max(p.width,p.depth)-.04&&
            Math.abs(w.top-p.y*rise+p.thickness)<.001);
          ends.push({axis,sign,edge,match});
        }
      }
    }
    const data={ground:scene.ground,anchors:under.userData.supports,bays:under.userData.bays.length,
      beams:histogram(under),rails:histogram(floor),ends};
    disposeSkin(root);
    return data;
  });
}
