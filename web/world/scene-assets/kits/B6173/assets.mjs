// B6173 只依赖 three。浏览器在第一次取件前 await prepare()；坐标为 +X 东、+Z 南、+Y 上。
import {tickets} from './parts.mjs';
import {wallStudy} from './walls.mjs';
import {group,hang,put,clamp,PI} from './workshop.mjs';
import {wellGeometry} from './waterfront.mjs';
import {hanger} from './signs.mjs';
export * from './parts.mjs';
export {materials,prepare,bindTextures,disposeMaterials,atlas,tile,uv} from './materials.mjs';
export {size,disposeGeometry,fade,portWorld,hang,put} from './workshop.mjs';
export {fixedCopies} from './reuse.mjs';
export {wall,describeWall,wallProfile,wallSet,wallRun,junctionPlan,linePlan,wallStudy} from './walls.mjs';
export {profiles} from './skins.mjs';
export {wellGeometry,canopy} from './waterfront.mjs';
export {channel,gutterLine} from './street.mjs';
export {scalePose,crateSize} from './yard.mjs';
export {beaconProfile} from './lanterns.mjs';
export {millProfile,rampartProfile} from './outskirts.mjs';
export {gable} from './frontage.mjs';
export {hanger} from './signs.mjs';
export function create(node,options={}){
  const match=/^([A-Z]{3})_(\d{2}[A-D]?)_(\d+)$/.exec(node);
  const f=match&&tickets[match[1]+'-'+match[2]]?.[+match[3]-1];
  if(!f)throw RangeError('不在 B6173 的导出清单内 '+node);
  return f(options);
}
export function assemble(id,o={}){
  if(!tickets[id])throw RangeError('不在 B6173 的委托清单内 '+id);
  if(id.startsWith('WAL'))return wallStudy(id,o);
  const scene=group(id),parts=tickets[id].map(f=>hang(scene,f(o)));
  if(id==='STR-22')for(const j of [2,3])put(scene,tickets[id][j](o),[1.12,0,0],PI);
  if(id==='STR-25')put(scene,tickets[id][3]({...o,seed:(o.seed??1725)+1}),[0,0,-.555]);
  if(id==='STR-11'){
    const {stroke,raised}=wellGeometry;
    scene.wind=t=>{parts[2].wind(t);parts[3].position.y=raised-stroke*(1-clamp(t));return scene};
  }
  if(id==='STR-27')scene.spin=t=>{parts[0].controls.rotor(t);parts[1].controls.hub(t);return scene};
  if(id==='STR-10')scene.wet=v=>{parts[0].controls.pool(+v);parts[2].controls.jets(+v);return scene};
  if(id==='LIT-10')scene.filled=v=>{parts[0].controls.fill(+v);parts[2].controls.gauge(+(v&&(o.fill??.7)>0));return scene};
  if(id==='LIT-08'||id==='LIT-09')scene.lit=v=>{(parts[0].controls?.flame??parts[1].controls.core)(+v);return scene};
  return scene;
}
export function signRack(id,index=1,o={}){
  if(!['STR-06','STR-07','STR-08'].includes(id)||!tickets[id][index-1])throw Error('先选 STR-06、07、08 和 1～4');
  const rack=group('rack');
  for(const j of [0,1,3])hang(rack,tickets['STR-05'][j](o));
  put(rack,tickets[id][index-1](o),[hanger.center,0,0]);
  return rack;
}
