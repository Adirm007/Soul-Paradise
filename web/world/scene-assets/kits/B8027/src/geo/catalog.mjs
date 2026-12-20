import {family} from './strata.mjs';

import {mod,clamp,lerp} from './pixel.mjs';
import {mask,qturn} from './joins.mjs';
import {foundation,cut,path} from './ground.mjs';
import {relief} from './relief.mjs';
import {period} from './surface.mjs';
import {disposePaints} from './materials.mjs';

const makers={A:foundation,B:cut,C:path,D:relief};
const cache=new Map(),catalog=new Map();
export function register(name) {
  const m=/^GEO_(\d{2})([ABCD])_([1-5])$/.exec(name);
  if(!m||catalog.has(name))throw Error('部件编号错误或重复 '+name);
  const [,zone,group,n]=m;
  if(group!=='A'&&zone!=='15'&&!catalog.has('GEO_'+zone+'A_4'))throw Error('尚缺 A 组地基 '+zone);
  catalog.set(name,{f:family(zone),maker:makers[group],group,n:+n});
  return options=>build(name,options);
}
export const nodes=()=>Object.freeze([...catalog.keys()]);
// 新建根和挂点，共享不可变的几何和材质。方向按主线约定绕 Y 的负角。
// 连铺时传 grid:[整数X,整数Z]。改变 turn 不会重抽脚下矿脉。
export function build(name,{variant=0,scatter=true,arms='NES',faces,turn=0,grid,far=false}={}){
  if(!catalog.has(name))throw Error('本批无此部件 '+name);
  if(!Number.isInteger(variant)||variant<0||variant>3)throw Error('variant 可取 0 至 3');
  if(!Number.isInteger(turn))throw Error('turn 是整四分之一圈数');
  if(grid!=null&&(!Array.isArray(grid)||grid.length!==2||!grid.every(Number.isSafeInteger)))throw Error('grid 应为两个整数');
  const {maker,f,n,group}=catalog.get(name);
  turn=mod(turn,4);
  const loose=(group==='A'||group==='D')&&n===4;
  const opts={
    variant,arms:group==='C'?n===5?mask(arms,2):'NS':'',
    faces:loose||group==='B'?'':mask(faces??(group==='C'?'S':'NESW')),
    grid:!loose&&grid?[mod(grid[0],period),mod(grid[1],period),turn]:undefined,
    far:Boolean(far)&&!loose,turn:0
  };
  const id=name+JSON.stringify(opts);
  if(!cache.has(id))cache.set(id,maker(name,f,n,opts));
  const root=cache.get(id).clone(true);
  root.rotation.y=turn*qturn;
  root.userData.turn=turn;
  if(!loose&&grid)root.userData.grid=grid.slice();
  if(!scatter)setLayer(root,'scatter',false);
  return root;
}
export function setLayer(root,layer,visible){
  if(layer!=='scatter')throw Error('只有 scatter 层可撤');
  const node=root.getObjectByName(layer);
  if(node)node.visible=Boolean(visible);
  return Boolean(node);
}
export function heightAt(root,x=0,z=0){
  const meta=root.userData;
  if(!catalog.has(meta.node)||meta.blocks||meta.kind==='overlay'||!Number.isFinite(x+z)||Math.max(Math.abs(x),Math.abs(z))>.5)return null;
  const grid=meta.surface;
  if(!grid)return 0;
  const a=grid[0].length-1,b=grid.length-1;
  const u=(x+.5)*a,v=(z+.5)*b,i=Math.min(a-1,Math.floor(u)),j=Math.min(b-1,Math.floor(v));
  const s=u-i,t=v-j;
  const lo=grid[j][i][1],hi=grid[j+1][i+1][1];
  return s>t?lo+(hi-lo)*t+(grid[j][i+1][1]-lo)*(s-t):lo+(hi-lo)*s+(grid[j+1][i][1]-lo)*(t-s);
}
export function releaseResources(){
  for(const o of cache.values())o.traverse(m=>{if(m.isMesh)m.geometry.dispose();});
  cache.clear();disposePaints();
}
