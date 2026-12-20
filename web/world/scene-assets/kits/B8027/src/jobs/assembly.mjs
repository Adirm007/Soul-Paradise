import {T,Kit,NY,Y,Z,X,O,socket} from './detail.mjs';
import {areas} from './workplaces.mjs';
import {tools} from './implements.mjs';
import {stock} from './stock.mjs';
export const trades=[1,10,13,16,19,28,37];
const makeKey=(id,n)=>(id<28?'KIL_':'FOD_')+String(id).padStart(2,'0')+'_'+n;
export function makeJob(name,id,n,opt){
 const trade=trades.find(t=>id>=t&&id<t+3),index=id-trade;
 const k=new Kit(id*771+1051*n+opt.variant*71),p=[];
 const meta={trade,far:opt.far,kind:['area','tool','stock'][index],blocks:index===0,collision:index?'detail':'fixture',operable:false};
 if(index===0)areas[trade](k,n,p,meta);
 else if(index===1)tools(k,trade,n,p,meta);
 else stock(k,trade,n,p,meta);
 const root=k.finish(name,p,meta);
 const extent=new T.Box3().setFromObject(root,true);
 // 工具按最低实面贴合工位。轴向物件的原点和部件挂点一起提升。
 const shift=-extent.min.y;
 if(Math.abs(shift)>1e-7){
   for(const o of root.children){
     o.position.y+=shift;
     if(o.userData.motion)o.userData.motion.origin[1]+=shift;
   }
   for(const pin of p)pin.p[1]+=shift;
 }
 const add=port=>{
   const a=new T.Object3D();a.name='@'+port.name;a.position.set(...port.p);
   a.userData={normal:port.n,role:port.kind};root.add(a);p.push(port);
 };
 add(socket('foot',O,NY,index?'支承面':'地面'));
 if(!index){
   const front=extent.max.z,standing=front+(meta.action?.includes('门')?1.18:.61);
   add(socket('front',[0,Math.min(.82,(extent.max.y+shift)*.63),front],Z,'操作正面'));
   add(socket('stand',[0,0,standing],Z,'建议站位'));
   if(!p.some(a=>a.name==='work'))add(socket('lay',[extent.max.x+.399,0,0],Y,'旁置工具位，使用地面或另备承台'));
   root.userData.action??='静置。避让前方操作面。';
 }else{
   add(socket('take',[0,extent.max.y+shift,0],Y,'提取参考点'));
 }
 return root;
}
// 取放分离。各站默认朝向 +Z，两排之间留足面向设备的操作空间。
// 工具和物料优先落到对应工位。其余均为单件并保留取放圈，切勿烘入工位。
export function shopLayout(trade,{variant=0,far=false,reverse=false,factory,turn=0}={}){
 if(!trades.includes(trade))throw Error('未登记的工作区 '+trade);
 const root=new T.Group();root.name='workshop.'+trade;
 const get=(id,n)=>{
   const key=makeKey(id,n),opt={variant,far};
   const node=factory?factory(key,opt):makeJob(key,id,n,opt);
   return node;
 };
 const stations=[];
 const pairs=[];
 const put=(o,x,y,z,t=0,seat='ground')=>{
   root.add(o);o.position.set(x,y,z);o.rotation.y=-t*Math.PI/2;
   pairs.push({name:o.name,on:seat,point:[x,y,z],turn:t});
 };
 const dir=reverse?-1:1;
 for(let j=0;j<4;j++){
   const node=get(trade,j+1);
   let x=(j%2-.5)*2.42*dir,z=j<2?-1.789:1.43;
   if(trade===16&&j<2){x=(j%2-.5)*1.57*dir;z=-1.79;}
   put(node,x,0,z);stations.push(node);
 }
 function work(node,index,key,yaw=0){
   const base=stations[index],a=base.getObjectByName('@'+key),v=a.position.clone().add(base.position);
   put(node,...v.toArray(),yaw,base.name+':'+key);
 }
 for(let j=0;j<4;j++){
   const tool=get(trade+1,j+1),part=get(trade+2,j+1),x=(j-1.5)*1.63*dir;
   let placed=false;
   if(trade===1&&j===1){work(part,0,'work');placed=true;}
   if(trade===1&&j===2){work(part,3,'tier1');placed=true;}
   if(trade===10&&j===0){work(part,0,'work',1);placed=true;}
   if(trade===19&&j===2){work(part,3,'work');placed=true;}
   if(trade===28&&j===1){work(part,3,'work');placed=true;}
   if(trade===37&&j===0){work(part,1,'work');placed=true;}
   if(trade===37&&j===1){work(part,3,'work');placed=true;}
   if(!placed)put(part,x,0,-3.424,reverse?2:0);
   if(trade===19&&j===0){
     // 实际外径 .022，托辊顶 .984。调整根的支承原点使管轴位于托辊正上方。
     const axis=tool.getObjectByName('@mouth'),pt=stations[1].getObjectByName('@pipe').position.clone().add(stations[1].position);
     pt.y-=axis.position.y;put(tool,...pt.toArray(),0,stations[1].name+':pipe');
   }else put(tool,x,0,3.963,[1,3].includes(j)?1:0);
 }
 root.rotation.y=-turn*Math.PI/2;
 root.userData={trade,contacts:pairs};return root;
}
