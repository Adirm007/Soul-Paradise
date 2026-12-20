// 单件同步工厂。端口和活动件按实例持有，离散模板共用缓存，连续坡度和弧度只归当前实例。
import {T,Kit,Y,O,add,mul} from './kit.mjs';
import {PI,rangeCheck,group,place} from './common.mjs';
import {road} from './roads.mjs';
import {bridgePart,assembly,spanCount,setBridge} from './bridges.mjs';
import {herb} from './herbs.mjs';
import {Prop} from './props.mjs';
import {personal} from './camp.mjs';
import {outpost} from './outpost.mjs';
import {farming,grapeHooks} from './farm.mjs';
import {mining,cageHeight} from './mine.mjs';
import {repairs} from './repair.mjs';
import {fade} from './batch.mjs';
import {disposePaints,usedPaints} from './materials.mjs';
import {gauge,railTop} from './rail.mjs';
import {rows,ridgeY} from './rows.mjs';
const stock=new Map(),choices={CMP:{...personal,...outpost,...farming},MIN:{...mining,...repairs}};
const book=new Map();
export function register(name){
  const [,line,num,phase,slot]=/^([A-Z]{3})_(\d{2})([ABC]?)_(\d)$/.exec(name);
  book.set(name,[line,Number(num),phase,Number(slot)]);
  return opts=>build(name,opts);
}
const objects=(root,fn)=>root.traverse(o=>{if(o.isMesh)fn(o);});
function config(name,line,opt){
  const {far=false,variant=0}=opt;
  if(!Number.isInteger(variant)||variant<0||variant>3)throw RangeError('variant 取 0 至 3 的整数');
  const shape={far:!!far,variant};
  if(line==='RTE'&&/^RTE_(10|17)/.test(name)){
    const turn=opt.grooveTurn??0;
    if(!Number.isInteger(turn)||turn<0||turn>3)throw RangeError('grooveTurn 取 0 至 3 的整数');
    shape.grooveTurn=turn;
  }
  if(line==='HER'){
    const grade=opt.grade??[0,0];
    if(!Array.isArray(grade)||grade.length!==2)throw RangeError('grade 需要 [gx,gz]');
    shape.grade=[rangeCheck(grade[0],-.36,.36,'gx'),rangeCheck(grade[1],-.36,.36,'gz')];
    shape.bend=rangeCheck(opt.bend??0,-PI/2,PI/2,'bend');
  }
  if(line==='BRG'){
    shape.side=name.endsWith('C_3')&&opt.side===-1?-1:1;
    shape.spans=name==='BRG_11B_1'?spanCount(opt.spans??2,11):2;
  }
  return shape;
}
function single(name,line,id,phase,n,config){
  if(line==='RTE')return road(name,id,phase,n,config);
  if(line==='BRG')return bridgePart(name,id,phase,n,config);
  if(line==='HER')return herb(name,id,phase,n,config);
  const k=new Prop(name,id,n,config);
  return k.complete(choices[line][id](k,n));
}
export function setLayer(root,layer,visible){
  let count=0;
  root.traverse(g=>{
    const connected=(layer==='repair'||layer==='grate')&&g.name==='fishplate'&&
      g.parent?.userData.layers?.includes(layer);
    if(g.isGroup&&(g.name===layer||connected)){g.visible=!!visible;count++;}
  });
  return count;
}
function motions(root,state,initial){
  const moves=root.userData.moves??[];
  for(const m of moves){
    const t=state[m.key]??(initial?m.initial:undefined);
    if(t===undefined)continue;
    rangeCheck(t,0,1,m.key);
    const node=root.getObjectByName(m.layer);
    node[m.property][m.axis]=m.from+(m.to-m.from)*t;
    (root.userData.state??={})[m.key]=t;
  }
}
export function setState(root,state={}){
  if(root.userData.kind==='bridge-set'&&state.open!==undefined)setBridge(root,state.open);
  if(root.userData.kind==='shaft-set'&&state.lift!==undefined)setLift(root,state.lift);
  root.traverse(g=>{
    if(g.userData.moves)motions(g,state,false);
    if(g.name==='switch'&&state.switch!==undefined)g.position.z=.065*rangeCheck(state.switch,0,1,'switch');
  });
  for(const key of ['stock','water','cover','grate','repair','screen','lid','panel','stubble','roof'])
    if(key in state)setLayer(root,key,state[key]);
  if('lit' in state)setLayer(root,'flame',state.lit);
  return root;
}
export function build(name,opt={}){
  if(!book.has(name))throw RangeError('未登记的部件 '+name);
  const [line,id,phase,n]=book.get(name),cfg=config(name,line,opt);
  const custom=line==='HER'&&(cfg.bend!==0||cfg.grade.some(x=>x!==0));
  const key=name+JSON.stringify(cfg);
  let root;
  if(custom){
    root=single(name,line,id,phase,n,cfg);objects(root,m=>m.userData.owned=true);
  }else{
    if(!stock.has(key))stock.set(key,single(name,line,id,phase,n,cfg));
    root=stock.get(key).clone(true);
  }
  Object.assign(root.userData,{node:name,variant:cfg.variant,far:cfg.far});
  if(name==='CMP_16_2'||name==='CMP_16_4'){
    const ref=name==='CMP_16_2'?.298:.392;
    root.position.y=ref-rangeCheck(opt.burial??ref,...root.userData.burial,'burial');
  }
  motions(root,opt,true);setState(root,opt);
  if(opt.hide)for(const a of opt.hide)setLayer(root,a,false);
  return root;
}
export const bridge=(id,options)=>assembly(build,id,options);
export function joinPorts(parent,base,from,item,to,yaw=0){
  const a=base.getObjectByName('@'+from),b=item.getObjectByName('@'+to);
  if(!a||!b)throw Error('缺装配口 '+from+' / '+to);
  // 两个口变换到同一父坐标系后再对齐。底层网格无需改写。
  item.rotation.y=yaw;item.position.set(0,0,0);parent.add(item);
  const local=q=>parent.worldToLocal(q.getWorldPosition(new T.Vector3()));
  item.position.copy(local(a).sub(local(b)));item.updateMatrixWorld(true);
  return item;
}
export function kit(kind,opt={}){
  const root=group(kind);
  const part=(name,pos=O,extra={},yaw=0)=>place(root,build(name,{variant:opt.variant,far:opt.far,...extra}),pos,yaw);
  const fit=(base,from,name,to='foot',extra={})=>joinPorts(root,base,from,build(name,{variant:opt.variant,far:opt.far,...extra}),to);
  if(kind==='tent'){
    const tent=part('CMP_01_1');
    part('CMP_01_2');fit(tent,'curtain','CMP_01_3','curtain',{open:opt.open??1});
    const mat=fit(tent,'mat','CMP_01_4');
    const cushion=fit(mat,'bed',opt.pad===false?'CMP_02_1':'CMP_02_3');
    if(opt.pad!==false)part('CMP_02_1',[0,.149,-.161]);
    part('CMP_02_4',[.771,.023,.545]);
  }else if(kind==='cook'){
    const hearth=part('CMP_03_1'),ash=part('CMP_03_4'),rack=fit(hearth,'tripod','CMP_04_1');
    const hot=opt.lit??false;
    if(hot)fit(ash,'fuel','CMP_03_2','foot',{lit:true});
    else{
      fit(ash,'fuel','CMP_03_3');
      part('CMP_03_5',[0,.039,0]);
    }
    fit(rack,'hook','CMP_04_2','hook');
  }else if(kind==='wagon'){
    const wagon=part('CMP_06_1');
    if(opt.canopy!==false)fit(wagon,'canopy','CMP_06_2','canopy');
    fit(wagon,'brace','CMP_06_4');
    if(opt.stock)for(const x of [-.216,.216])for(const z of [-.502,0,.496])part('CMP_04_4',[x,.539,z]);
  }else if(kind==='shelter'){
    const roof=part('CMP_07_1');
    fit(roof,'back','CMP_07_2','back');
    const bed=part('CMP_07_3',[0,0,-.109]);
    fit(bed,'bed','CMP_02_2');
    if(opt.side!==false)part('CMP_07_4',[-1.036,0,.006],{},PI/2);
  }else if(kind==='vine'){
    part('CMP_12_1');const vine=part('CMP_12_2');
    if(opt.stock!==false)for(let i=0;i<grapeHooks.length;i++)fit(vine,'fruit'+i,'CMP_12_3','fruit');
  }else if(kind==='field'){
    const ground=part(opt.stubble?'CMP_09_3':'CMP_09_1');
    const plants=opt.rows??['CMP_10_1','CMP_11_1','CMP_11_3','CMP_11_4'];
    if(opt.stock!==false)for(const [i,crop] of plants.entries())if(crop)fit(ground,'ridge'+i,crop,'ridge');
    part('CMP_09_4',[0,0,1.165]);
  }else if(kind==='silo'){
    const store=part('CMP_13_3');fit(store,'vent','CMP_13_4','vent');
  }else if(kind==='shaft'){
    const rig=part('MIN_01_2');fit(rig,'hoist','MIN_01_1','hoist');
    const rope=new Kit(191);rope.rod('rope',[0,-1,0],O,.012,1.21,6);
    const cable=rope.finish('tackle');objects(cable,m=>m.userData.owned=true);
    root.add(cable);cable.position.y=2;
    part('MIN_02_1');root.userData.kind='shaft-set';setLift(root,opt.lift??0);
  }else if(kind==='screen'){
    const screen=part('MIN_04_1',O,{stock:opt.stock??true});
    const wash=fit(screen,'out','MIN_04_2','in',{water:opt.water??true});
    fit(wash,'out','MIN_04_4','in',{stock:opt.stock??true});
  }else if(kind==='sorting'){
    const table=part('MIN_04_3');
    if(opt.stock!==false)for(let j=0;j<3;j++)fit(table,'fraction'+j,'MIN_06_'+(j+1));
  }else if(kind==='pit'){
    part('MIN_28_1',O,{cover:opt.cover??true});
    for(const d of [-1,1])part('RTE_04A_1',[d*2,0,0]);
    if(opt.stock!==false)part('MIN_30_1',[.183,railTop,0]);
  }else throw RangeError('未知装配 '+kind);
  return root;
}
export function setLift(root,lift){
  if(root.userData.kind!=='shaft-set')throw Error('需要井口装配');
  rangeCheck(lift,0,1,'吊笼行程');
  // 前 1/5 只开盖，吊眼位于盖下。之后升笼，反向收回时先落笼再合盖。
  const travel=Math.max(0,(lift-.2)/.8);
  const gate=root.getObjectByName('MIN_01_1'),cage=root.getObjectByName('MIN_02_1');
  motions(gate,{open:Math.min(1,lift*5)},false);
  motions(root.getObjectByName('MIN_01_2'),{phase:travel},false);
  cage.position.y=-1.687+travel*1.944;
  root.getObjectByName('tackle').scale.y=2-cage.position.y-cageHeight;
  root.userData.lift=lift;root.updateMatrixWorld(true);return root;
}
export function releaseInstance(root){
  if(!root||root.userData.released)return;
  root.removeFromParent();fade(root);
  const owned=new Set();
  objects(root,m=>{
    if(m.isInstancedMesh||m.isBatchedMesh)m.dispose();
    if(m.userData.owned)owned.add(m.geometry);
  });
  for(const geo of owned)geo.dispose();
  root.userData.released=true;
}
export const cacheInfo=()=>({templates:stock.size,textures:usedPaints().length});
export function releaseResources(){
  for(const g of stock.values())objects(g,m=>m.geometry.dispose());
  stock.clear();disposePaints();
}
