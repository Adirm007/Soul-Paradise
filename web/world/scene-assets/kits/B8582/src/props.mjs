import {Kit,S,X,Y,Z,NX,NZ,NY,O,socket,steps,TAU,add,mul,rect,circle,sub,len} from './kit.mjs';
import {PI,drawLayer,tube,rock,studs,planks,halfArc,vessel,cords,even,polarAt} from './common.mjs';
export class Prop extends Kit{
  constructor(name,id,n,opt){
    super(8582+id*127+n*4711+opt.variant*1987);
    this.name=name;this.id=id;this.index=n;this.far=opt.far;
    this.ports=[];this.moves=[];this.info={kind:name.startsWith('MIN')?'industry':'camp',walk:0,logic:'fixture',type:id};
  }
  port(label,p,normal=Y,role='安装点'){
    this.ports.push(socket(label,p,normal,role));return p;
  }
  stand(depth,x=0){this.port('operator',[x,0,depth],NZ,'正面试站位，留半径 0.24');}
  motion(layer,key,property,axis,from,to,initial=0){
    this.moves.push({layer,key,property,axis,from,to,initial});
  }
  layerAt(layer,base,paint,visible=true,rotation=O){return drawLayer(this,layer,paint,base,rotation,visible);}
  complete(description){
    this.info.conditions=description;
    if(!this.ports.some(p=>p.name==='foot'))this.port('foot',O,NY,'支撑或装配基准');
    return this.finish(this.name,this.ports,{...this.info,moves:this.moves});
  }
}
export function hoopX(k,m,x,y,z,r,width=.08,thick=.023,t=1,n=16){
  k.map(([u,v,w])=>[x+v,y-u,z+w],()=>k.band(m,-width/2,width,r,thick,t,n));
}
export function wheel(k,x,y,z,r,w,far,metal=false){
  const m=metal?'iron':'oak';
  hoopX(k,m,x,y,z,r-.018,w,.057,1.13,far?10:16);
  hoopX(k,'iron',x,y,z,r,w*.81,.024,1.61,far?10:16);
  k.rod(m,[x-w*.93,y,z],[x+w*.93,y,z],r*.201,1.3,10);
  for(const a of even(far?6:10,TAU)){
    const p=[x,y+Math.cos(a)*(r-.041),z+Math.sin(a)*(r-.041)];
    k.bar(m,[x,y,z],p,.04,w*.417,.003,metal?1.48:1.07,X);
  }
  for(const d of S)k.rod('copper',[x+d*w*.88,y,z],[x+d*w,y,z],r*.15,.86,8);
}
// 有内底的容具。口沿对外扩，杯壁连到内侧，层次独立于可撤的内容物。
export function crock(k,m,x,y,z,r,h,t=1,style='jar',far=false){
  const profile=style==='pan'?[[0,0,.71],[.52,0,.83],[.89,.72],[1,.91],[1,1,1.42],[.93,1,1.26],[.47,.18,.69],[0,.18,.52]]:
    style==='tub'?[[0,0],[.84,0,.68],[1,.93],[1,1,1.21],[.89,1,1.16],[.75,.12,.61],[0,.12,.54]]:
    [[0,0,.67],[.61,0,.7],[.895,.21],[1,.52],[.926,.722],[.61,.846],[.58,.954],[.66,.96],[.66,1,1.22],
      [.481,1,1.32],[.475,.894,.89],[.78,.713,.82],[.88,.492,.69],[.63,.11,.48],[0,.11,.52]];
  vessel(k,m,x,y,z,profile.map(([a,b,c])=>[a*r,b*h,c??1]),t,far?9:16);
}
export function sack(k,x,y,z,r,h,t=1,m='canvas',far=false){
  const n=far?8:12;
  const at=(v,radius,shift)=>steps(n,i=>{
    const a=TAU*i/n,u=radius*(i%2?1:.91);
    return [x+r*(u*Math.cos(a)+shift),y+h*v,z-r*u*.836*Math.sin(a+.17*v)];
  });
  k.loft(m,[at(0,.714,0),at(.27,1,.045),at(.556,.93,-.057),at(.851,.396,.084),
    at(.886,.245,.068),at(1,.48,.132)],t,{tones:[.62,.93,1.12,.81,.65,1.25]});
  cords(k,x+r*.074,y+.817*h,z,r*.48,h*.075,3,'rope',.83);
  tube(k,'rope',[[x,y+h*.89,z+r*.39],[x+r*.48,y+h*.795,z+r*.31],[x+r*.39,y+h*.66,z+r*.83]],.012,.97,4);
}
export function basket(k,x,y,z,r,h,far=false,handle=false){
  crock(k,'straw',x,y,z,r,h,[.73,.68,.72],'tub',far);
  for(const a of even(far?8:14,TAU)){
    const low=polarAt([x,y,z],r*.842,a),high=polarAt([x,y+h,z],r,a);
    k.rod('straw',low,high,.013,1.11,5);
  }
  const rows=far?3:6;
  for(let i=0;i<rows;i++){
    const u=i/(rows-1);
    k.band('straw',y+(h-.026)*u,.031,r*(.834+.16*u)+.014,.016,i%2?1.32:.83,far?10:16,[x,0,z]);
  }
  if(handle)halfArc(k,'rope',[x,y+h,z],r,r*.71,.022,1.26,11,Z);
}
export function cushion(k,x,y,z,w,h,d,key,t=1,far=false){
  const pts=rect(-w/2,-d/2,w,d,Math.min(.083,d*.231,w*.25));
  const ring=(level,s)=>pts.map(([u,v])=>[x+u*s,y+h*level,z-v*s]);
  k.loft(key,[ring(0,.874),ring(.36,1),ring(.711,.99),ring(1,.872)],t,{tones:[.62,.98,.932,1.16]});
  if(!far){
    const path=ring(.46,1);tube(k,'canvas',[...path,path[0]],.01,[1.08,.95,.82],4,Y,{loop:true});
  }
}
export function bench(k,w,h,d,n=5,far=false,braces=true){
  planks(k,0,h,0,w,d,.093,n,.95,0,far);
  for(const x of S){
    for(const z of S){
      const p=x*(w*.5-.102),q=z*(d*.5-.081);
      k.block('oak',p,(h-.086)*.5,q,.097,h-.086,.096,.007,.87,1);
      k.block('iron',p,.039,q,.116,.072,.113,.007,.981);
      if(braces)k.bar('oak',[p,h*.46,q],[p-x*.316,h-.106,q],.068,.056,.004,.81);
    }
    k.block('oak',x*(w*.5-.102),h-.118,0,.113,.093,d,.006,1.17,2);
  }
  for(const z of S)k.block('oak',0,h-.151,z*(d*.5-.081),w-.073,.124,.082,.007,1.19,0);
}
export function pinWheel(k,base,r,handle=true){
  const [x,y,z]=base;
  k.loop('iron',base,r,r,.017,1.65,14,Z);
  for(const a of even(5,TAU))k.rod('iron',base,[x+r*Math.cos(a),y+r*Math.sin(a),z],.013,1.34,5);
  k.rod('copper',[x,y,z-.055],[x,y,z+.037],.041,1.18,8);
  if(handle)k.rod('oak',[x+r,y,z],[x+r,y,z+.118],.027,1.44,8);
}
export function trough(k,w,l,h,d,base,m='oak',t=1){
  // 沿 X 送料，+X 比 −X 低 d。槽内宽 w，净长 l，base 为低端底。
  const slope=x=>base+d*(.5-x/l);
  k.map(([x,y,z])=>[x,y+slope(x),z],()=>{
    k.block(m,0,-.038,0,l,.076,w+.086,.006,t,0);
    for(const side of S){
      k.block(m,0,h/2-.007,(w/2+.025)*side,l,h+.014,.05,.004,t,0);
      k.block('iron',0,h-.008,(w/2+.025)*side,l,.032,.069,.004,1.21,0);
    }
    for(const x of [-.382*l,.012*l,.382*l]){
      k.block('iron',x,-.071,0,.069,.062,w+.174,.005,1.34);
      for(const side of S){
        k.block('iron',x,h*.46-.024,side*(w/2+.068),.059,h+.091,.032,.004,1.33);
        k.bolt(x,h*.69,side*(w*.5+.084),.015,mul(Z,side),'copper');
      }
    }
  });
  return slope;
}
