import {Shop,group,cached,mount,both,rect,sin,cos,PI,TAU,roll,clamp,min,max,abs,X,Y,Z} from './craft.mjs';
export const sides={N:[0,0,-1],E:[1,0,0],S:[0,0,1],W:[-1,0,0]};
export const variants=8;
function flat(b,tex,x,z,w,d,lo,hi,shade,c=.015,edge=.005,along=0){
 b.shape(tex,rect(x,z,w,d,c),1,lo,hi,edge,shade,along);
}
function patch(b,tex,x,z,w,d,grain,shade,seed,lo=-.028,hi=0){
 // 灰缝和龙骨始终有底。切边只到竖边，磕口不穿底，也不改变脚下高度。
 const a=w*.5-.002,c=d*.5-.002;
 const k=(grain?.009:.016)*(roll(seed,5)+.67),j=(grain?.008:.024)*(roll(seed,11)+.6);
 const path=[[-a+k,-c],[a-j,-c],[a,-c+j],[a,c-k],[a-k,c]];
 if(roll(seed,6)<.32&&w>.27){
    const q=(roll(seed,80)-.5)*a;
    path.push([q+.034,c],[q+.012,c-(grain?.013:.027)],[q-.027,c]);
 }
 path.push([-a+j,c],[-a,c-j],[-a,-c+k]);
 b.seq=grain?seed:Math.floor(roll(seed,47,5)*2003);
 b.shape(tex,path.map(([u,v])=>[u+x,v+z]),1,lo,hi,grain?.003:.006,shade,0);
}
function floorboards(b,kind,v){
 b.box('nut',[0,-.073,0],[1,.104,1],0,.43,0);
 const row=(z,d,index,x0,x1,bolt=false)=>{
   const seed=37*v+index*11+104;
   patch(b,'walk',(x0+x1)/2,z,x1-x0,d,true,.77+roll(seed,7)*.42,seed,-.024,kind>=3?-.00095:bolt?-.0004:0);
   if(bolt)for(const s of both){
     const x=(s<0?x0:x1)-s*.048;
     b.cyl('iron',[x,-.006,z+.052],.011,.012,7,.73,1);
     b.cyl('iron',[x,-.006,z-.052],.01,.012,7,.83,1);
   }
 };
 if(kind<4){
   for(let j=0;j<4;j++){
     const z=(j-1.5)*.25,edge=kind===3?.332:.5;
     if(kind===2&&j%2===0){
       const x=(j===0?1:-1)*(.11+.068*roll(v+17,j));
       row(z,.25,j,-.5,x,true);row(z,.25,7+j,x,.5,true);
     }else row(z,.25,j,-.5,edge,kind===3||j===v%4&&v%3===0);
   }
   if(kind===3){
     flat(b,'nut',.415,0,.163,.996,-.026,-.0009,1.19,.012,.004,2);
     for(const z of [-.365,.365]){
       for(const s of both)b.cyl('nut',[.407,-.008,z+.034*s],.018,.016,9,.97,1);
       b.box('iron',[.332,-.0087,z],[.236,.0164,.05],.006,.93,0);
       for(const x of [.24,.419])b.cyl('bronze',[x,-.0045,z],.011,.009,8,.96,1);
     }
   }
 }else{
   // 检修盖只有压紧状态。吊环嵌在凹槽中，整块可从地板阵列中抽出。
   for(const s of both){
     flat(b,'nut',s*.443,0,.11,.994,-.031,-.00062,1.2,.01,.004,2);
     flat(b,'nut',0,s*.443,.77,.11,-.031,0,1.35);
     for(let i=-1;i<=1;i++)b.cyl('iron',[s*.442,-.005,i*.438],.016,.01,8,1.1,1);
   }
   for(let j=0;j<4;j++){
     const z=(j-1.5)*.188;
     if(j===2){row(z,.188,9+j,-.378,-.108);row(z,.188,14+j,.108,.378)}
     else row(z,.188,9+j,-.378,.378);
   }
   for(const s of both){
     b.box('iron',[s*.272,-.0097,0],[.055,.0184,.75],.004,1.03);
     for(let j=0;j<4;j++)b.cyl('bronze',[s*.272,-.00425,(j-1.5)*.188],.012,.0085,7,1.08,1);
   }
   flat(b,'iron',0,.094,.214,.183,-.024,-.0175,.61,.011,.002);
   b.ring('bronze',[0,-.009,.107],.063,.058,.0085,1,16,1.55);
   b.box('bronze',[0,-.008,.046],[.079,.016,.025],.003,1.54);
   for(const x of both)b.box('iron',[x*.099,-.008,.094],[.012,.015,.17],.003,1.09);
 }
}
function paving(b,kind,v,terrace=false){
 const g=kind===3,channel=g?-.059:-.027;
 b.box('slab',[0,(-.125+channel)*.5,0],[1,channel+.125,1],0,.375);
 const slab=(x,z,w,d,j)=>{
   const k=211+v*47+j*17;
   const shade=(terrace?1.23:.89)+roll(k,2)*.32;
   patch(b,roll(k,3)>.72?'flag':'slab',x,z,w,d,false,shade,k,channel-.001);
 };
 if(kind===1){
   for(const i of both)for(const j of both)slab(i*.25,j*.25,.5,.5,i*2+j);
 }else if(kind===2){
   for(let j=0;j<3;j++){
     const z=(j-1)/3;
     if(j===1){
       slab(-.375,z,.25,1/3,1);slab(0,z,.5,1/3,2);slab(.375,z,.25,1/3,3);
     }else for(const s of both)slab(.25*s,z,.5,1/3,j*7+s+7);
   }
 }else if(kind===3){
   for(const s of both){
     for(const j of both)slab(s*.307,j*.25,.386,.5,s+2*j);
     b.box('slab',[s*.093,-.038,0],[.038,.049,1],.004,.78,2);
     b.box('iron',[s*.073,-.024,0],[.016,.036,1],.003,.83,2);
   }
   // 有底的真槽，最深 0.059。窄铁篦低于踏面，沿 Z 贯通。
   for(let i=0;i<8;i++)b.box('iron',[0,-.018,(i-3.5)*.125],[.172,.025,.039],.004,i%2?1.39:1.17);
 }else{
   for(const s of both){
     slab(.25*s,-.179,.5,.642,s+1);slab(.25*s,.348,.5,.301,s+4);
   }
   b.box('slab',[0,-.015,.17],[1,.028,.056],.003,.65);
   for(const d of both)b.box('flag',[0,-.01,.17+d*.016],[1,.019,.008],.002,1.36);
   for(const x of [-.375,-.125,.125,.375])b.frame([x,0,.17],[0,PI/4,0],()=>b.box('slab',[0,-.007,0],[.031,.014,.031],.003,1.83));
 }
}
const parapet={1:'S',2:'ES',3:'ES',4:'S'};
function terrace(root,b,k,v){
 paving(b,k===3?1:4,v,true);
 root.userData.rim=parapet[k];
 const make=(side,angle,sign)=>{
   // 外角共用方榫，内角仅封相邻两沿的短回头，内侧保持开阔。
   const edge=group('rim-'+side);root.add(edge);edge.rotation.y=angle;
   const a=new Shop(90+v),isGate=k===4;
   const pieces=k===1?[[-.5,0],[0,.5]]:k===2?[[-.5,-.084],[-.084,.308]]:
      k===3?[[.066,.308]]:[[-.5,-.103],[.103,.5]];
   for(const [x0,x1] of pieces){
     const width=x1-x0,x=(x0+x1)*.5*sign;
     flat(a,'slab',x,.412,width-.003,.148,-.021,.141,.84,.011,.007);
     flat(a,'flag',x,.399,width-.003,.193,.129,.191,1.29,.014,.008);
     a.box('slab',[x,.1,.489],[width-.015,.024,.012],.003,1.25);
   }
   if(isGate){
     // 泄水口上方是一块过梁，内侧低槽有后衬和两支铜楔，口宽不够作为通路。
     flat(a,'flag',0,.403,.197,.19,.114,.185,1.47,.014,.006);
     for(const x of [-.062,.062])a.cyl('bronze',[x,.06,.456],.01,.122,8,.97,1);
     a.box('iron',[0,.003,.411],[.211,.009,.178],0,.72);
     a.box('slab',[0,.152,.498],[.126,.029,.004],.001,.91);
   }
   a.finish(edge,'coping-'+side);
 };
 make('S',0,1);
 if(k===2||k===3){
   make('E',PI/2,-1);
   const pier=group('corner');root.add(pier);
   const t=new Shop(71+v);
   flat(t,'slab',.404,.404,.167,.167,-.014,k===3?.133:.181,.87,.017,.006);
   flat(t,'flag',.404,.404,.189,.189,k===3?.128:.173,k===3?.18:.236,1.36,.018,.006);
   if(k===2){
     t.box('slab',[.404,.237,.404],[.114,.004,.114],.001,.9);
     t.cyl('bronze',[.404,.241,.404],.026,.012,8,1.08,1,.002);
   }
   t.finish(pier,'corner-cap');
 }
}
function tile(family,kind,{variant=0,turn=0,low='',cut=''}={}){
 if(!Number.isInteger(variant)||variant<0||variant>=variants||!Number.isInteger(turn)||turn<0||turn>3)throw RangeError('variant 0…7，turn 0…3');
 const name='WAY_0'+family+'_'+kind;
 const r=cached(name,variant,root=>{
   Object.assign(root.userData,{variant,style:family===2?'timber':family===3?'stone':'terrace',step:1,top:0});
   for(const [key,normal] of Object.entries(sides))mount(root,key,normal.map(v=>v*.5),normal);
   const b=new Shop(19*variant+kind);
   if(family===2)floorboards(b,kind,variant);
   else if(family===3)paving(b,kind,variant);
   else terrace(root,b,kind,variant);
   b.finish(root,'tread');
 });
 r.rotation.y=-turn*PI/2;r.userData.turn=turn;
 if(family===4)trim(r,{low,cut});
 return r;
}
export function trim(root,{low='',cut=''}={}){
 const faces=root.userData.rim;
 if(!faces||/[^NESW]/.test(low+cut))throw Error('仅露台沿可按本地 NESW 裁低或隐去');
 for(const s of faces){
   const edge=root.getObjectByName('rim-'+s);
   edge.visible=!cut.includes(s);edge.scale.y=low.includes(s)?.195:1;
 }
 const post=root.getObjectByName('corner');
 if(post){
   const heights=[...faces].map(s=>root.getObjectByName('rim-'+s)).filter(x=>x.visible).map(x=>x.scale.y);
   post.visible=heights.length>0;post.scale.y=heights.length?min(...heights):1;
 }
 root.userData.low=low;root.userData.cut=cut;return root;
}
export const WAY_02_1=o=>tile(2,1,o),WAY_02_2=o=>tile(2,2,o),WAY_02_3=o=>tile(2,3,o),WAY_02_4=o=>tile(2,4,o);
export const WAY_03_1=o=>tile(3,1,o),WAY_03_2=o=>tile(3,2,o),WAY_03_3=o=>tile(3,3,o),WAY_03_4=o=>tile(3,4,o);
export const WAY_04_1=o=>tile(4,1,o),WAY_04_2=o=>tile(4,2,o),WAY_04_3=o=>tile(4,3,o),WAY_04_4=o=>tile(4,4,o);
// 同一个世界格重新打开得到同一个版本。turn 只施加在模型上。
export function patchwork({family=2,kind=1,width=3,depth=3,seed=3371,choose,origin=[0,0]}={}){
 const root=group('patchwork');
 for(let j=0;j<depth;j++)for(let i=0;i<width;i++){
   const x=i-(width-1)*.5,z=j-(depth-1)*.5;
   const v=Math.floor(roll(i+origin[0],j+origin[1],seed)*variants);
   const options=choose?.(i,j,v)??{};
   const item=tile(options.family??family,options.kind??kind,{variant:v,...options});
   item.position.set(x,0,z);root.add(item);
 }
 return root;
}
