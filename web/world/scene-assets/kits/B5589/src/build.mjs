import {disposePaints} from './materials.mjs';
import {column} from './columns.mjs';
import {border} from './borders.mjs';
import {road} from './roads.mjs';
import {bridge} from './bridges.mjs';
const make={COL:column,BDR:border,RTE:road,BRG:bridge};
const stock=new Map();
export function build(name,opts={}){
  const match=/^(COL|BDR|RTE|BRG)_(\d\d)([ABC])_([1-5])$/.exec(name);
  if(!match)throw Error('无此导出 '+name);
  const [,line,no,step,slot]=match;
  const variant=opts.variant??0;
  if(!Number.isInteger(variant)||variant<0||variant>3)throw RangeError('variant 取 0、1、2 或 3');
  const options={variant,far:Boolean(opts.far)};
  const key=name+JSON.stringify(options);
  if(!stock.has(key)){
    const g=make[line](name,Number(no),step,Number(slot),options);
    if(!g?.isGroup||!g.userData.ports?.length)throw Error('无构造或拼口 '+name);
    g.name=name;Object.assign(g.userData,{node:name,variant,far:options.far});
    stock.set(key,g);
  }
  const root=stock.get(key).clone(true);
  for(const layer of opts.hide??[])setLayer(root,layer,false);
  return root;
}
export function setLayer(root,layer,visible){
  if(!root.userData.layers.includes(layer))throw RangeError('此件没有该拆层 '+layer);
  const g=root.getObjectByName(layer);
  g.visible=Boolean(visible);return g;
}
export function releaseResources(){
  for(const g of stock.values())g.traverse(m=>{if(m.isMesh)m.geometry.dispose();});
  stock.clear();disposePaints();
}
