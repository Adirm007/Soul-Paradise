import {T,Kit,S,O,X,NX,Y,Z,NY,socket,mul,clamp,steps} from './kit.mjs';
import {PI,rangeCheck,group,place,addPort} from './common.mjs';
import {approach,rampRun,deck,side,lanes,edgePorts,deckWidth} from './decks.mjs';
import {drawAngle,shaftZ,mastHeight,support} from './supports.mjs';

export function spanCount(value,id){
  const max=id===11?3:12;
  if(!Number.isInteger(value)||value<1||value>max)throw RangeError('跨数须为 1 至 '+max+' 的整数');
  return value;
}
export function bridgePart(name,id,phase,n,opt){
  const k=new Kit(id*71+opt.variant*107+phase.charCodeAt(0)*491+n*1463),ports=[];
  const flip=phase==='C'&&n===3&&opt.side<0;
  const draw=()=>({A:deck,B:support,C:side}[phase])(k,id,n,opt.far,ports,opt.spans);
  if(flip){
    k.map(([x,y,z])=>[x,y,-z],draw,true);
    for(const a of ports){a.p[2]*=-1;a.n[2]*=-1;}
  }else draw();
  const tread=phase==='A'&&n<4;
  const mobile=id===11||id===12;
  return k.finish(name,ports,{
    kind:'bridge',type:id,step:2,thickness:tread?id===14?.229:id===13?.134:.137:null,
    material:({9:'bark',11:'iron',12:'iron',13:'iron',14:'stone',15:'shale',16:'oak'})[id],
    walk:tread?deckWidth(id):0,lanes:tread?lanes(id):[],logic:'follow-path',
    mounting:phase==='A'?['','跨心','沿 +X 接岸','外端低 0.12','跨心原点，侧面 +Z'][n]:
      phase==='B'?['',id===11?'左岸固定塔':id===12?'转盘中轴':'分跨支点','每跨一对主梁',id===11?'活动端吊耳':id===12?'回转轴座':'跨间横撑','沿 +X 固定岸座'][n]:
        ['','单跨外侧','跨间共用一柱','岸侧短护杆','临边不通行'][n],
    conditions:mobile?(id===11?'西岸短栏内退后桥组绕西端 +Z 轴 0 至 62°':'先退锁销、回摆短栏与降舌板，再绕 +Y 轴 0 至 90°'):'支点须另验地基和水位'
  });
}
// 链环只绘制一份几何。每次转动对当前两端重新排环，多余部分由卷筒收回。
function chains(parent,spans){
  const k=new Kit(11);
  k.loop('iron',O,.036,.065,.011,1.51,10,Z);
  const template=k.finish('link').children[0];
  const capacity=Math.ceil((spans*4+2.4)/.09);
  for(const s of S){
    const mesh=new T.InstancedMesh(template.geometry,template.material,capacity);
    mesh.name='chain'+s;mesh.userData={...template.userData,owned:true,capacity};
    mesh.castShadow=mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(mesh);
  }
}
function setChain(root,spans,side,theta){
  const c=root.getObjectByName('chain'+side),z=side*shaftZ;
  const first=new T.Vector3(-spans-.253,mastHeight(spans),z);
  const d=2*spans-.134;
  const last=new T.Vector3(-spans+d*Math.cos(theta)-.18*Math.sin(theta),d*Math.sin(theta)+.18*Math.cos(theta),z);
  const delta=last.clone().sub(first),count=Math.max(2,Math.ceil(delta.length()/.1));
  if(count>c.userData.capacity)throw RangeError('链长超出收卷长度');
  c.count=count;
  const frame=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());
  const twist=frame.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),PI/2));
  const m=new T.Matrix4(),scale=new T.Vector3(1,1,1);
  for(let i=0;i<count;i++){
    const p=first.clone().addScaledVector(delta,(i+.5)/count);
    c.setMatrixAt(i,m.compose(p,i%2?twist:frame,scale));
  }
  c.instanceMatrix.needsUpdate=true;c.computeBoundingBox();c.computeBoundingSphere();
}
export function setBridge(root,open){
  const {type:id,spans}=root.userData;
  rangeCheck(open,0,1,'开度');
  const motion=root.getObjectByName('moving');
  if(id===11){
    // 西岸短栏沿接板导槽内退，避免主跨升起时护柱扫过岸栏。
    for(const rail of root.getObjectByName('fold-1').children){
      const sign=Math.sign(rail.getObjectByName('@pivot').position.z);
      rail.position.z=-sign*.246*clamp(open/.14);
    }
    motion.rotation.z=drawAngle*clamp((open-.14)/.86);
    for(const s of S)setChain(root,spans,s,motion.rotation.z);
  }else if(id===12){
    // 用固定柱轴回摆短栏，保留真实杆长。接板下降后再转主梁。
    const lock=clamp(open*10),swing=clamp(open/.18),retreat=clamp((open-.18)/.12);
    root.traverse(g=>{if(g.name==='pin')g.position.y=-.47*lock;});
    for(const s of S){
      root.getObjectByName('tongue'+s).position.y=-.436*retreat;
      const wing=root.getObjectByName('fold'+s);
      for(const rail of wing.children){
        const pivot=rail.getObjectByName('@pivot').position;
        rail.rotation.y=-Math.sign(pivot.z)*PI*.5*swing;
        rail.position.copy(pivot).sub(pivot.clone().applyQuaternion(rail.quaternion));
      }
    }
    motion.rotation.y=PI*.5*clamp((open-.3)/.7);
  }else if(open!==0)throw RangeError('该桥是固定桥');
  root.userData.open=open;root.userData.closed=open===0;
  root.userData.walk=open===0?deckWidth(id):0;
  root.updateMatrixWorld(true);return root;
}
export function assembly(build,id,opt={}){
  const spans=spanCount(opt.spans??2,id),moving=id===11||id===12;
  const name='BRG_'+String(id).padStart(2,'0'),root=group(name);
  // 外侧接岸口优先于子跨同名口，保证从整桥查找 @W、@E 返回最外缘。
  const east=spans+approach+rampRun;
  const ports=[...edgePorts(id,-east,-1,'W',-.12),...edgePorts(id,east,1,'E',-.12)];
  for(const port of ports)addPort(root,port);
  const bank=group('bank',root);
  const motion=group('moving',root,id===11?[-spans,0,0]:O);
  const bed=group('deck',motion,id===11?[spans,0,0]:O);
  const low=group('under',bed),sides=group('guards',bed);
  const entry=(suffix,o={})=>build(name+suffix,{spans,far:opt.far,variant:opt.variant,...o});
  const add=(parent,suffix,x,yaw=0,o={})=>place(parent,entry(suffix,o),[x,0,0],yaw);
  for(let j=0;j<spans;j++){
    const x=2*j-spans+1;
    add(bed,'A_1',x);
    add(low,'B_2',x);
    if(id===13||id===15)add(low,'B_3',x);
    for(const d of S){
      const angle=d<0?PI:0;
      add(sides,'A_4',x,angle);
      add(sides,opt.damage&&j===0&&d===1?'C_4':'C_1',x,angle);
    }
  }
  for(let j=0;j<=spans;j++){
    const x=2*j-spans;
    if(!moving){
      add(low,'B_1',x);
      if(id!==13&&id!==15)add(low,'B_3',x);
    }
    for(const d of S)add(sides,'C_2',x,d<0?PI:0);
  }
  if(id===11){
    add(bank,'B_1',-spans);
    add(low,'B_3',spans-.134);
    chains(root,spans);
    const hinge=socket('hinge',[-spans,0,0],Z,'提升轴 0 至 62°');
    addPort(root,hinge);ports.push(hinge);
  }else if(id===12){
    add(bank,'B_1',0);add(low,'B_3',0);
    const pivot=socket('pivot',[0,-.534,0],Y,'旋转轴 0 至 90°');
    addPort(root,pivot);ports.push(pivot);
  }
  for(const d of S){
    const shore=group('shore'+d,bank,[d*spans,0,0]);shore.rotation.y=d<0?PI:0;
    const tongue=group('tongue'+d,shore),wing=group('fold'+d,shore);
    add(shore,'B_4',0);add(tongue,'A_2',0);add(shore,'A_3',approach);
    for(const side of S)add(wing,'C_3',0,0,{side});
  }
  if(id===14)for(const x of [-spans,spans])add(low,'B_3',x+(x<0?.54:-.54));
  root.userData={kind:'bridge-set',type:id,spans,ports,lanes:lanes(id),logic:'follow-path',
    damage:Boolean(opt.damage),open:0,closed:true,step:2,
    sweep:id===11?{axis:'Z',degrees:62,base:[-spans,0,0],radius:2*spans+.5}:
      id===12?{axis:'Y',degrees:90,base:O,radius:Math.hypot(spans+.115,1.075)}:null};
  if(opt.section==='deck'){low.visible=false;sides.visible=false;bank.visible=false;}
  if(opt.section==='under')sides.visible=false;
  if(opt.rail===false)sides.visible=false;
  return setBridge(root,opt.open??0);
}
