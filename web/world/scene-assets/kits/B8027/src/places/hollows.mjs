// 沉积异常，功能和剧情留给现场。负空间用贯穿切口和独立内壁。
import {T,Kit,X,Y,Z,NX,NY,NZ,S,O,TAU,mul,steps,socket,polar,add,sub,at,circle,rect,unit,cross,dye,tone as c,moving,ring,vessel,pebble,conduit} from '../jobs/detail.mjs';
const {cos,sin,PI}=Math;
const rim=(k,m,x,y,z,r,depth,wall,t,n=13)=>conduit(k,m,[x,y,z-depth],[x,y,z],r,wall,t,n);
function droplet(k,o,h,cold){
 vessel(k,'wet',o,[[0,0,.78],[h*.136,.051*h,.83],[h*.193,.21*h,1.12],[h*.124,.434*h,1.03],[h*.036,.79*h,.88],[0,h,.8]],cold,8);
}
function reverse(k,n,p,meta){
 meta.blocks=false;meta.collision='detail';
 if(n===1){
   p.push(socket('source',O,NY,'地面积水'),socket('drain',[0,1.39,0],Y,'倒流收口'));
   for(let j=0;j<3;j++){
     const x=(j-1)*.089;
     for(let i=0;i<5;i++){
       const pos=[x+.028*sin(i*1.93+j),.018+i*.263+j*.042,.042*cos(i+j)],h=.168+.03*sin(i*1.69+j);
       droplet(k,pos,h,c.water);
       k.rod('slip',add(pos,[h*.09,.028,.024]),add(pos,[h*.065,.062,.019]),.006,c.salt,5,.002);
     }
   }
   moving(k,'flow',O,Y,0,q=>{
     for(let i=0;i<8;i++)droplet(q,[.106*sin(i*2.39),.073+i*.139,.104*cos(i*2.39)],.072,c.sea);
   },[0,.106,0]);
 }else if(n===2){
   p.push(socket('mount',O,NZ,'立壁'),socket('tip',[.028,1.42,0],Y,'收窄端'));
   for(let j=0;j<4;j++){
     const path=steps(13,i=>[(j-1.5)*.096*(1-i/13)+.02*sin(.8*i+j),i*.117,.012]);
     k.sweep('wet',path.map((o,i)=>[...o,1-.96*i/12,1]),circle(0,0,.064,8,0,.012),j%2?c.sea:c.blue,Z);
   }
   moving(k,'flow',O,Y,0,q=>{for(let i=0;i<6;i++)droplet(q,[(i%3-1)*.049,.079+i*.188,.026],.139,c.water);},[0,.193,0]);
 }else if(n===3){
   p.push(socket('mount',O,Y,'天花底面'),socket('droplet',[0,-.043,0],NY,'倒流终点'));
   pebble(k,'wet',[0,-.047,0],.492,.047,.366,c.blue,19,0);
   for(let i=0;i<4;i++){
     const r=.084+i*.069;k.loop('wet',[0,-.041+i*.004,0],r,r*.74,.007,i%2?c.sea:c.water,21,Y);
   }
   moving(k,'flow',O,Y,0,q=>{droplet(q,[0,-.28,0],.253,c.water);},[0,.121,0]);
 }else{
   p.push(socket('lower',O,NY,'下端'),socket('upper',[0,1.12,0],Y,'上端'));
   const sheet=(q,d,mode)=>{
     const edge=(i,j)=>[.042*sin(i*.63)+(j-.5)*(.574-i*.026),i*.093+.005,d+.032*cos(i*.53+j*2)];
     for(let i=0;i<12;i++)q.face(mode,[edge(i,0),edge(i+1,0),edge(i+1,1),edge(i,1)],[[0,i/12],[0,(i+1)/12],[1,(i+1)/12],[1,i/12]],c.water);
     for(const side of [0,1])q.pipe('wet',steps(13,i=>edge(i,side)),.012,Z,5,c.sea);
   };
   sheet(k,0,'glass');moving(k,'flow',O,Y,0,q=>{
     for(let i=0;i<7;i++)droplet(q,[.094*sin(i*1.47),i*.132+.036,.034],.102,c.ash);
   },[0,.096,0]);
 }
}
function doorShape(rad,h,sections=20){
 return [[-rad,0],...steps(sections+1,i=>[-rad*cos(PI*i/sections),h+rad*sin(PI*i/sections)]),[rad,0]];
}
function tide(k,n,p,meta){
 if(n===1){
   const inner=doorShape(.823,1.87),outer=doorShape(1.257,1.87,20);
   k.cut('cave',[...outer,...inner.reverse()],-.384,.384,.97);
   for(const side of S)for(let i=0;i<15;i++){
     const f=(j,r)=>[r*cos(j*PI/15),1.87+r*sin(j*PI/15)];
     const t=.044*sin(i*.774);
     k.cut('calc',[f(i+.004,.824),f(i+.992,.824),f(i+.771,1.224+t),f(i-.203,1.221+t)],side*.398-.083,side*.398+.083,.72+.28*(i%3)/2);
   }
   for(const side of S){
     for(let j=0;j<3;j++){
       const pts=steps(27,i=>{const a=2.29*PI*i/26+.169*j,r=1.14-i*.0095;
         return [cos(a)*r,1.87+sin(a)*r,.487*side];});
       // 刻纹只在券拱上方；侧壁的水线从正面延到内壁。
       const upper=pts.filter((v,i)=>i<12);k.pipe('calc',upper,.018,Z,6,.78+j*.15);
     }
     for(const y of [.378,.407,.48])k.sweep('calc',[[-1.25,y,side*.385],[-.821,y,side*.385],[-.82,y,0]],circle(0,0,.012,5),1.05,Y);
     for(const y of [.378,.407,.48])k.sweep('calc',[[1.25,y,side*.385],[.821,y,side*.385],[.82,y,0]],circle(0,0,.012,5),1.05,Y);
   }
   p.push(socket('in',[0,0,-.384],NZ,'陆路'),socket('out',[0,0,.384],Z,'陆路'));
   Object.assign(meta,{walk:1.6,clearance:2.05,collision:'portal',logic:'follow-path'});
 }else if(n===2){
   p.push(socket('mount',O,NZ,'洞壁水痕'),socket('W',[-.5,.407,0],NX,'水准'),socket('E',[.5,.407,0],X,'水准'));
   for(const [j,y] of [.378,.407,.48].entries()){
     const path=steps(18,i=>[i/17-.5,y+.019*sin(i*TAU/17),.013]);
     k.pipe('calc',path,j===1?.019:.011,Z,6,.78+j*.16);
     for(let i=1;i<17;i+=2)k.rod('calc',path[i],add(path[i],[0,-k.random(.036,.172),.005]),.016,.96,6,.003);
   }
   meta.blocks=false;meta.collision='detail';
 }else if(n===3){
   vessel(k,'cave',O,[[.667,-.82,.63],[.716,0,.81],[.641,.23,.93],[.521,.25,1.07],[.441,.156,.94],[.444,0,.77],[.387,-.82,.57],[.667,-.82,.63]],1,22);
   for(const y of [-.19,-.22,-.24])ring(k,'calc',[0,y,0],.444,.016,.042,.84,22);
   moving(k,'cover',[0,.268,-.503],X,-1.72,q=>{
     q.rod('iron',[0,.251,0],[0,.313,0],.574,.92,16);
     for(const t of S)q.block('copper',t*.17,.326,0,.036,.021,.997,.004,.81);
     q.loop('iron',[0,.337,.254],.121,.062,.011,1.16);
   });
   for(const x of S)k.rod('iron',[x*.031,.268,-.503],[x*.263,.268,-.503],.043);
   p.push(socket('lip',[0,.25,0],Y,'井口半径 .441'),socket('pit',[0,-.82,0],NY,'需预留井道'));
   meta.gap=[-.444,.444,-.444,.444];meta.collision='reserve';
 }else{
   // 半球双壳按环带递减，上口贯通。安装基面沿洞顶，内部不设悬挂障碍。
   const profile=[];
   for(let i=0;i<10;i++)profile.push([1.6*cos(i*.137),.92*sin(i*.137),.88+i*.032]);
   for(let i=9;i>=0;i--)profile.push([1.46*cos(i*.137),.79*sin(i*.137),.51+i*.026]);
   vessel(k,'cave',O,[...profile,profile[0]],1,24);
   ring(k,'calc',[0,0,0],1.614,.088,.158,.83,24);
   for(let j=0;j<13;j++){
     const o=polar(j*TAU/13,1.513,0);
     k.rod('calc',o,add(o,[.012,-k.random(.071,.177),-.012]),.049,.96,6,.009);
   }
   p.push(socket('ceiling',O,Y,'洞顶环形安装'),socket('oculus',[0,.865,0],Y,'通气孔'));
   meta.collision='overhead';
 }
}
function salt(k,n,p,meta){
 if(n===1){
   const shape=rect(-.217,0,.434,1.464,.062);
   const holes=steps(5,i=>circle(.026*sin(i*1.73),.226+i*.236,.043+.006*i,13));
   k.cut('salt',shape,-.13,.104,.84,2,holes);
   for(let i=0;i<5;i++){
     const x=.026*sin(i*1.73),y=.226+i*.236;
     rim(k,'calc',x,y,.127,.064+i*.006,.059,.021,.88);
     const depth=.076+.039*i;
     if(i<4)k.rod('cave',[x,y,.091-depth],[x,y,.095-depth],.043+i*.006,.46,12);
     p.push(socket('bore'+i,[x,y,.127],Z,'孔深 '+(i===4?'贯通':depth.toFixed(3))));
   }
   k.slab('calc',0,0,0,.582,.116,.479,.019,.92,.077);
 }else if(n===2){
   for(let i=0;i<3;i++){
     const holes=steps(4,j=>circle(-.417+j*.276,.144+i*.25,.052+((i+j)%3)*.019,9));
     k.cut('salt',rect(-.561,.021+i*.25,1.122,.249,.039),-.173+i*.034,.136-i*.037,.83+i*.081,2,holes);
   }
   for(const s of S)k.slab('calc',s*.481,0,0,.163,.057,.396,.011,.97,.019);
   p.push(socket('seat',O,NY,'叠层底面'));
 }else if(n===3){
   k.cut('salt',rect(-.446,0,.892,1.147,.09),-.11,0,.74,2,steps(3,j=>circle(0,.238+j*.338,.151-j*.021,6)));
   for(let j=0;j<7;j++){
     const x=(j-3)*.142;
     k.rod('ice',[x,.084,.051],[x,.812+.213*sin(j*1.253),.051],.061,[1.08,.93,.96],6,.029);
     k.rod('slip',[x,.812+.213*sin(j*1.253),.051],[x,.86+.213*sin(j*1.253),.051],.029,c.milk,6,.006);
   }
   for(const y of [.104,.623])k.block('calc',0,y,.022,.877,.052,.091,.006);
   p.push(socket('mount',[0,.574,-.11],NZ,'壁板背面'));meta.collision='wall';
 }else{
   p.push(socket('ceiling',O,Y,'顶面'),socket('fall',[0,-1.492,0],NY,'末粒'));
   for(let j=0;j<5;j++){
     const v=polar(2.39*j,.062,0);
     k.rod('salt',v,add(v,[0,-.189-j*.037,0]),.049,1.12,6,.007);
   }
   moving(k,'saltFall',O,Y,0,q=>{
     for(let i=0;i<58;i++){
       const v=polar(i*2.39,k.random(.013,.098),-.214-1.171*((i*13)%58)/58);
       const s=k.random(.006,.021);
       pebble(q,'slip',v,s,s*1.72,s,c.salt,4);
     }
   },[0,-.103,0]);meta.blocks=false;meta.collision='detail';
 }
}
function threads(k,n,p,meta){
 meta.blocks=false;meta.collision=n===2?'overhead':n===3?'detail':'wall';
 if(n===1){
   const fork=(a,v,level)=>{
     const b=add(a,v),m=add(at(a,b,.5),[k.random(-.046,.044),.013,.028]);
     k.pipe('silk',[a,m,b],[.013*level,.012*level,.01*level],Z,6,1.62);
     if(level===1)return;
     for(const s of S)fork(b,[.085*s*level,.091*level,.009],level-1);
   };
   fork([0,0,.041],[0,.239,.016],3);
   for(const x of S)rim(k,'calc',.24*x,.525,.15,.039,.074,.021,.78,8);
   p.push(socket('mount',O,NZ,'石壁'));
 }else if(n===2){
   const outline=[[-.692,0],[.692,0],[.688,-.309],[.503,-.481],[.28,-.276],[0,-.191],[-.17,-.286],[-.445,-.377],[-.583,-.512],[-.683,-.348]];
   const holes=[[-.451,-.188,.119],[-.217,-.106,.061],[.097,-.11,.044],[.31,-.153,.062],[.53,-.254,.098]];
   k.cut('weave',outline,-.051,.044,dye('b9a58e'),2,holes.map(([x,y,r])=>circle(x,y,r,10)));
   for(const [x,y,r] of holes)rim(k,'silk',x,y,.061,r+.021,.13,.026,1.22,10);
   for(const s of S)k.pipe('calc',[[s*.53,-.246,.049],[s*.627,-.094,.058],[s*.651,0,.018]],[.026,.045,.031],Z,6,.94);
   p.push(socket('ceiling',O,Y,'拱下挂面'));
 }else if(n===3){
   const nodes=[];
   for(let j=0;j<7;j++){
     const x=j/6-.5;
     nodes.push([x,.039,.041*sin(j*1.618)]);
     if(j<6){
       const t=[x+.091,.023,.148+.047*cos(j)];
       k.pipe('silk',[nodes[j],t,add(t,[.057,-.015,.031])],[.044,.022,.006],Y,6,1.45);
       rim(k,'calc',x+.046,.067,.062,.041,.081,.018,.96,9);
     }
   }
   k.pipe('silk',nodes,.04,Y,6,1.51);
   p.push(socket('W',[-.5,.039,0],NX,'地被'),socket('E',[.5,.039,.041*sin(6*1.618)],X,'地被'));
 }else{
   for(let j=0;j<14;j++){
     const x=(j%5-2)*.179+(j>4&&j<10?.069:0),y=.116+.161*Math.floor(j/5),r=.067+.029*(.5+.5*cos(j*1.6));
     rim(k,'calc',x,y,.139+.056*sin(j*1.35),r,.137+.056*sin(j*1.35),r*.32,.99,8);
     k.rod('silk',[x,y,0],[x,y,.023],r*.74,.74,8);
   }
   p.push(socket('mount',[0,.23,0],NZ,'石壁'));
 }
}
function drowned(k,n,p,meta){
 meta.collision='backdrop';meta.blocks=false;
 if(n===1){
   k.map(([x,y,z])=>[x,y-.246*(x+.52)-.041*z,z],()=>{
     for(let i=0;i<3;i++)k.slab('stone',0,-.312+i*.184,0,1.031,.182,.471,.021,.8+i*.14,.062);
   });
   p.push(socket('west',[-.5,.23,0],NX,'旧基础'),socket('mud',[.458,0,0],Y,'沉入泥面'));
 }else if(n===2){
   for(let j=0;j<6;j++)k.slab('stone',-.835+j*.334,-.149-j*.037,.024*cos(j),.332,.264,.336,.019,.95,.027);
   for(let j=0;j<13;j++)pebble(k,'sludge',[k.random(-.77,.82),-.066,k.random(-.21,.23)],.123,.091,.172,.75,6);
   p.push(socket('old',[-1,.115,0],NX,'旧路沿'),socket('submerged',[1,-.07,0],X,'水下路沿'));
 }else if(n===3){
   k.cut('stone',rect(-.5,-.5,1,1),-.37,0,1,1,[circle(0,0,.326,20)]);
   vessel(k,'iron',O,[[.329,.004,1.22],[.248,-.069,.78],[.138,-.186,.63],[.092,-.361,.46],[.1,-.368,.48],[.335,-.017,.78],[.329,.004,1.22]],1,20);
   for(let j=0;j<9;j++){
     const a=TAU*j/9;k.pipe('iron',[polar(a,.32,.004),polar(a+.274,.196,-.084),polar(a+.672,.098,-.236)],.014,Y,5);
   }
   p.push(socket('throat',[0,-.36,0],NY,'落水口'));meta.gap=[-.326,.326,-.326,.326];meta.blocks=true;meta.collision='reserve';
 }else{
   // 北侧保留齐平的陆路，南侧整片均为背景。
   k.cut('stone',[[-.5,-.5],[-.5,.5],[0,.5],[0,-.5]],-.186,0,.93,1);
   for(let i=0;i<3;i++)for(let j=0;j<4;j++)k.slab('stone',-.375+j*.25,-.124-i*.041,.084+.163*i,.243,.119,.161,.009,.82-i*.16,.016);
   k.slab('sludge',0,-.14,.273,1,.111,.454,.011,.8,.012);
   p.push(socket('land',[0,0,-.25],Y,'平面 z=-.50 至 0'),socket('sink',[0,-.029,.368],Y,'背景'));
   meta.solid=[-.5,.5,-.5,0];
 }
}
const jobs={8:reverse,13:tide,15:salt,18:threads,21:drowned};
export function abyss(name,id,n,opt){
 const k=new Kit(2413+131*id+n*31+opt.variant*271),p=[],meta={blocks:true,collision:'reserve',light:false};
 jobs[id](k,n,p,meta);return k.finish(name,p,meta);
}
