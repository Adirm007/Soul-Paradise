import {T} from '../jobs/kit.mjs';
import {iceBridge,spec} from './bridge.mjs';
import {road} from './road.mjs';
// 只组装几何和接面。坡底与桥头高度相差 .36，桥下水位由外部场地给出。
function place(root,key,opt,x,y,z,turn=0){
 const [type,g,n]=key.split('_'),make=type==='BRG'?iceBridge:road;
 const o=opt.factory?opt.factory(key,{...opt,turn:0}):make(key,g.at(-1),+n,opt);
 o.position.set(x,y,z);o.rotation.y=-turn*Math.PI/2;root.add(o);return o;
}
export function bridge({spans=1,approaches=true,breach=false,turn=0,variant=0,far=false,factory}={}){
 if(!Number.isInteger(spans)||spans<1||spans>64)throw Error('冰桥需 1 至 64 个完整中跨');
 const o=new T.Group(),opt={variant,far,factory},L=2*spans;
 o.name='BRG_10';o.rotation.y=-turn*Math.PI/2;
 const add=(key,x,y=0,z=0,t=0)=>place(o,'BRG_10'+key,opt,x,y,z,t);
 for(let i=0;i<spans;i++){
   const c=-L+4*i+2;
   add('A_1',c);add('B_2',c);
   for(const x of spec.stays)add('B_3',c+x);
   if(i>0)add('B_1',c-2);
   for(const s of [-1,1]){
     for(const x of [-1,1]){
       add('A_4',c+x,0,s,s<0?2:0);
       const damaged=breach&&i===0&&s===1&&x===-1;
       add(damaged?'C_4':'C_1',c+x,.08,s,s<0?2:0);
     }
     add('C_2',c,.08,s);
     if(i>0)add('C_2',c-2,.08,s);
   }
 }
 for(const t of [-1,1]){
   const end=t*L;
   add('B_4',end,0,0,t<0?2:0);add('A_2',end+t*.5);
   for(const z of [-1,1]){
     add('C_3',end+t*.5,.08,z);
     add('C_2',end,.08,z);
   }
   if(approaches)add('A_3',end+t*2,-.36,0,t===1?2:0);
 }
 o.userData={length:L*2+(approaches?6:2),clear:1.8,rise:approaches?.36:0,water:null,spans};
 return o;
}
export function roadRun({turn=0,variant=0,far=false,factory,repair=true}={}){
 const root=new T.Group(),opt={variant,far,factory};
 root.rotation.y=-turn*Math.PI/2;root.name='RTE_14';
 const add=(g,x,y,z,t=0)=>place(root,'RTE_14'+g,opt,x,y,z,t);
 add('A_4',-4,-.36,0);add('A_1',-2,0,0);add('A_3',-2,0,1.25);
 add('B_2',0,0,0);add('B_5',2,0,0);add('A_2',4,0,0);
 add(repair?'C_2':'C_1',0,0,2,1);add('B_1',0,0,4,1);add('B_4',-2,0,4,2);
 return root;
}
