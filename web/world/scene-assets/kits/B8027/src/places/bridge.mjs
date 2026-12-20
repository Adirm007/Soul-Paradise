// 冰拱桥。一个中跨以桥心为原点，向两侧延长 4。无常驻反光、倒影与水位。
import {Kit,TAU,steps,add,socket,X,NX,Y,NY,Z,NZ,O,S,circle} from '../jobs/kit.mjs';
const {sin,cos}=Math;
export const spec={length:4,clear:1.8,deck:-.16,tie:-.33,spring:-1.49,base:-2.12,parapet:.08,bearers:[-.62,.62],stays:[-1.71,-.854,0,.854,1.71]};
const ends=(l,h,role)=>[socket('W',[-l/2,0,0],NX,role),socket('E',[l/2,h,0],X,role)];
function frost(k,x,y,z,sign,far){
 const count=far?2:6;
 for(let j=0;j<count;j++){
   const a=[x+k.random(-.103,.109),y+k.random(-.029,.049),z],r=k.random(.006,.021);
   k.rod('slip',a,add(a,[0,0,sign*.005]),r,[.66,.87,.98],6,r*.64);
 }
}
function deck(k,l,far){
 // 厚度由承压底板和防滑面共同组成。冰楔的齿槽只切入 0.009，不凸出脚底。
 k.block('ice',0,-.11,0,l,.1,1.82,.004,.74);
 const count=l*2;
 for(let j=0;j<count;j++){
   const x=(j+.5)*.5-l*.5;
   for(const side of S){
     const cuts=[];
     for(let g=0;g<(far?2:4);g++){
       const u=x-.204+g*(far?.229:.114);
       cuts.push([[side*.055,u],[side*.421,u+.063],[side*.826,u+.005],[side*.79,u+.034],[side*.412,u+.089],[side*.055,u+.023]]);
     }
     const v=.91*side;
     k.cut('ice',[[0,x-.25],[v,x-.25],[v,x+.25],[0,x+.25]],-.061,0,k.random(1.01,1.24),1,cuts);
     for(const slot of cuts)k.cut('ice',slot,-.015,-.006,.48,1);
   }
 }
}
function edge(k,far){
 for(let j=0;j<4;j++){
   const x=(j+.5)/2-1;
   k.slab('ice',x,-.16,0,.499,.24,.18,.008,.93,.021);
   for(const side of S)frost(k,x,-.061,side*.09,side,far);
 }
}
function abut(k,anchor,far){
 // 半墩从拱圈退到桥头一侧。中墩为整墩，两跨同用。
 const x=anchor?.107:0,w=anchor?.788:.714;
 for(let i=0;i<3;i++){
   const d=.075*(2-i);
   k.slab('ice',x,spec.base+i*.21,0,w+d,.21,1.926+d,.019,.68+.13*i,.062);
   for(const side of S)frost(k,x,spec.base+.086+i*.21,side*(.963+d/2),side,far);
 }
 if(anchor){
   for(let j=0;j<4;j++)k.slab('ice',.512,-1.49+j*.3325,0,.942,.3325,1.816,.014,.81+.07*j,.058);
   for(const side of S){
     k.cut('ice',[[.059,-1.39],[.75,-.516],[.75,-.316],[.059,-1.195]],side*.918-.044,side*.918+.044,1.26);
     k.block('iron',.596,-.438,side*.919,.147,.32,.075,.01,.96);
     for(const y of [-.516,-.351])k.bolt(.596,y,side*.962,.025,[0,0,side]);
   }
 }else{
   // 支点上每一侧都有清晰的拱脚挤压块。
   for(const s of S)for(const z of S)for(let i=0;i<3;i++){
     const x0=s*(.082+i*.094),z0=z*(.823+i*.043);
     k.slab('ice',x0,-1.59,z0,.128,.146+k.random(.054,.28),.133,.01,.8+i*.12,.024);
   }
 }
}
function arch(k,far){
 // 两片完整冰腹梁。上缘承横向拉结，开孔穿透厚度，内弧按每块相邻的同一截面分块。
 for(const z of spec.bearers){
   const ring=(i,outer=false)=>{
      const t=(i/18-.5)*Math.PI;
      return [(1.584+(outer?.243:0))*sin(t),spec.spring+(.833+(outer?.238:0))*cos(t)];
   };
   const web=[[-2,spec.spring],...steps(19,i=>ring(i,true)),[2,spec.spring],[2,spec.tie],[-2,spec.tie]];
   const windows=S.map(s=>circle(1.565*s,-.586,.127,far?9:16));
   k.cut('ice',web,z-.197,z+.197,.85,2,windows);
   for(let i=0;i<18;i++){
     const p=[ring(i),ring(i+1),ring(i+1,true),ring(i,true)];
     k.cut('ice',p,z-.221,z+.221,.91+.152*(i%2));
     if(!far){
       const [x,y]=ring(i+.5,true);frost(k,x,y-.091,z+Math.sign(z)*.221,Math.sign(z),false);
     }
   }
   // 下口在完整的承台上找平。曲脚和直腹梁共用同一条水平压力面。
   for(const side of S)k.block('ice',side*1.834,-1.44,z,.332,.1,.45,.011,1.21);
 }
}
function brace(k,far){
 k.slab('ice',0,-.33,0,.239,.17,1.816,.008,1.08,.027);
 for(const z of spec.bearers){
   k.block('iron',0,-.245,z,.254,.14,.097,.009,.78);
   for(const t of S)k.bolt(t*.127,-.24,z,.019,[t,0,0],'copper');
 }
}
function post(k,x,h,far){
 k.slab('ice',x,0,0,.137,.111,.139,.009,.79,.017);
 k.slab('ice',x,.106,0,.092,h-.107,.1,.008,1.11,.018);
 k.slab('ice',x,h-.042,0,.123,.075,.122,.015,1.34,.026);
 if(!far)for(const s of S)frost(k,x,h*.51,s*.05,s,false);
}
function rail(k,n,far){
 const h=.739;
 if(n===2){
   // 护梁端头穿过上下扣板之间。局部 X 为护件延伸轴。
   for(const y of [.229,.671]){
     for(const z of S)k.block('iron',0,y,z*.061,.163,.105,.022,.006,.88);
     for(const s of S)k.block('iron',0,y+s*.056,0,.162,.022,.143,.006,.79);
     for(const t of S)for(const s of S)k.bolt(s*.049,y,t*.073,.013,[0,0,t]);
   }
   return;
 }
 const half=n===3?.5:1;
 const ends=n===4?[[-1,-.36],[.51,1]]:[[-half,half]];
 for(const [a,b] of ends){
   const middle=(a+b)/2;
   for(const y of [.229,.671])k.slab('ice',middle,y-.041,0,b-a,.082,.103,.007,y>.4?1.25:.86,.008);
   for(const x of [a+.146,b-.146])post(k,x,h,far);
   if(b-a>1.25)post(k,0,h,far);
   if(n===4){
     const x=a<0?b:a,d=a<0?1:-1;
     for(const y of [.229,.671]){
       k.cut('ice',[[x,y-.036],[x+d*.083,y-.014],[x+d*.027,y+.012],[x+d*.059,y+.034],[x,y+.041]],-.048,.048,1.41);
       k.bar('iron',[x,y-.023,0],[x+d*.087,y-.126,.011],.017,.018,.003,.65);
     }
   }
 }
}
export function iceBridge(name,g,n,opt){
 const k=new Kit(2137+n*343+97*opt.variant),far=opt.far,ports=[];
 const tread=g==='A'&&n<=3,dy=tread&&n===3?.36:0;
 if(g==='A'){
   const l=[0,4,1,2,2][n];
   if(n===4)edge(k,far);
   else if(n===3){
     k.map(([x,y,z])=>[x,y+.18*(x+1),z],()=>deck(k,l,far));
     k.cut('ice',[[-1,-.52],[1,-.52],[1,.2],[-1,-.16]],-.907,.907,.79);
   }else deck(k,l,far);
   ports.push(...ends(l,dy,n===4?'封边端':'桥面轴线'));
   if(n===1){
     for(const x of spec.stays)ports.push(socket('tie'+x,[x,-.16,0],NY,'拉结座'));
     for(const z of S)for(const x of S)ports.push(socket('edge'+x+','+z,[x,0,z*.91],[0,0,z],'封边内线'));
   }
   if(n===4)ports.push(socket('rim',[0,.08,0],Y,'护件支面'),socket('inner',[0,0,-.09],NZ,'桥板边'));
   if(n===2)for(const z of S)k.slab('ice',0,-.16,z,.999,.24,.18,.007,1.04,.017);
   if(n===2)ports.push(socket('anchor',[0,-.16,0],NY,'岸座承口'));
 }else if(g==='B'){
   if(n===1||n===4){
     abut(k,n===4,far);
     ports.push(socket('bed',[0,spec.base,0],NY,'基础'),socket('seat',[0,spec.spring,0],Y,'拱脚承面'));
     if(n===4)ports.push(socket('head',[.5,-.16,0],Y,'承板面'));
   }else if(n===2){
     arch(k,far);
     for(const x of S)ports.push(socket(x<0?'west':'east',[2*x,spec.spring,0],NY,'拱脚'));
     for(const x of spec.stays)for(const z of spec.bearers)ports.push(socket('tie'+x+','+z,[x,spec.tie,z],Y,'拉结梁承面'));
   }else{
     brace(k,far);
     for(const z of spec.bearers)ports.push(socket('beam'+z,[0,spec.tie,z],NY,'拉结底'));
     ports.push(socket('top',[0,spec.deck,0],Y,'承板面'));
   }
 }else{
   rail(k,n,far);
   if(n!==2)ports.push(socket('base',O,NY,'护脚'));
   if(n===2)ports.push(socket('clamp',[0,.671,0],X,'护梁套口'));
   else ports.push(...ends(n===3?1:2,0,'护栏轴线'));
 }
 return k.finish(name,ports,{width:tread?2:0,walk:tread?1.8:0,water:null,dy,gap:g==='C'&&n===4?[-.36,.51]:null,blocks:!tread,collision:tread?'path':'reserve',logic:'follow-path'});
}
