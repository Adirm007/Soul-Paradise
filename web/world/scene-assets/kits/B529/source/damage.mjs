import {hash,mix,lerp,trim} from '../surface.mjs';
import {frame,top,front,mid,span} from './mesh.mjs';
import {clip,sound,aggregate,reveal,shard} from './fracture.mjs';
import {D,H,TOE,SILL} from './profile.mjs';
import {bed,facing,chip,dressed,stone,courses,rough,red,lime,rolling} from './blocks.mjs';
import {boundary,crossSection,foot,solid,openEnd} from './wall.mjs';

// 剥面与拆修沿砌缝走，内皮不断开。去掉破损时可无痕重建同种子完整件。
function scar(o,c,a,_b,_t,_k,params){
  const repaired=c.index===4;
  const {kind,mat}=c;
  const front=a.n[2]===1;
  params.visit=(p,id,row)=>{
    const [x,y]=mid(p);
    const drift=repaired?(y-1.33)*.26:.13*Math.sin(3.85*y);
    const across=(x-drift)/(repaired?.59:.48);
    const r=across*across+((y-1.38)/(repaired?1.16:.96))**2;
    if(r>(front?1:.49)+hash(id,33)*.17||y>2.46||y<.24)return;
    const [a0,a1,a2,a3]=p;
    const tile=mat.heart;
    const width=span(p,0),height=span(p,1);
    if(repaired){
      const fresh=kind===red?(id%3===0?17:20):kind===rough?3+id%2:35+id%5;
      dressed(o,a.f,p,kind===red?50:48,id,{h:.009,ink:1.27,gap:.002,bevel:.004,chip:.007});
      const u=kind===red?(width>.29?2:1):2;
      const v=kind===rough&&height>.23?2:1;
      for(let l=0;l<u;l++)for(let m=0;m<v;m++){
        const left=lerp(a0,a1,l/u),right=lerp(a0,a1,(l+1)/u);
        const lt=lerp(a3,a2,l/u),rt=lerp(a3,a2,(l+1)/u);
        const q=[lerp(left,lt,m/v),lerp(right,rt,m/v),lerp(right,rt,(m+1)/v),lerp(left,lt,(m+1)/v)];
        dressed(o,a.f,q,(row+l+m)%3===0?mat.cap:fresh,id+l+23*m,
          {h:.024,z:.009,bevel:.009,chip:.015,gap:.009,
            ink:(kind===lime?.78:kind===red?1.24:1.17)+.23*hash(id,l,m)});
      }
    }else{
      // 在灰床上露出填心的碎石与背层。残留面石有断崖状的厚度。
      const pos=(u,v)=>lerp(lerp(a0,a1,u),lerp(a3,a2,u),v);
      if(kind===red){
        const left=pos(.42,0),right=pos(.56,1);
        const cuts=width>.22?[[a0,left,right,a3],[left,a1,a2,right]]:[p];
        for(const [i,v] of cuts.entries())dressed(o,a.f,v,id%5?mat.foot+(i+id)%8:mat.mark,id+i,
          {h:.013,chip:.026,bevel:.009,ink:.74,gap:.006});
      }else aggregate(o,c,a.f,p,id,{size:.125,h:.018,ink:.77});
      if(r>.46||hash(id,17)<.22){
        const q=x<drift?[a0,pos(.63,0),pos(.25,.48),pos(.36,1),a3]:
          [pos(.64,0),a1,a2,pos(.53,1),pos(.81,.51)];
        const q2=chip(q,id,.008);
        const bottom=q2.map(([u,v])=>[u,v,.008]),face=q2.map(([u,v])=>[u,v,.036]);
        const tid=mat.face+id%8;
        o.ring(a.f,bottom,face,tile,1,id);
        o.cap(a.f,q2,tid,1,id,.036);
      }
    }
    return false;
  };
}
// 旧式鱼尾铁扒钉，螺帽是钝方头。其内侧沉入补石，避免悬在灰缝上。
function strap(o,f,x,y,angle,length,k){
  const cs=Math.cos(angle),sn=Math.sin(angle);
  const coord=([a,b])=>[x+cs*a-sn*b,y+sn*a+cs*b];
  const half=length/2;
  const p=[[-half,-.069],[-.086,-.032],[.086,-.032],[half,-.069],
    [half,.069],[.086,.032],[-.086,.032],[-half,.069]].map(coord);
  const q=chip(p,k,.012);
  o.ring(f,q.map(a=>[...a,.006]),q.map(a=>[...a,.057]),trim.iron,.82,k);
  o.cap(f,q,trim.iron,1.06,k,.057);
  for(const s of [-1,1]){
    const [u,v]=coord([s*(half-.048),0]);
    const bolt=Array.from({length:6},(_,i)=>[u+.024*Math.cos(i*Math.PI/3),v+.024*Math.sin(i*Math.PI/3)]);
    o.relief(f,bolt,s===1?trim.copper:trim.gilt,{k:k+s,h:.018,z:.057,hard:true,bevel:.009,ink:s===1?1.19:.64});
  }
}
function crown(o,c,f,len,k,h){
  bed(o,f,0,len,-D,D,c.mat.mortar,k,.84);
  reveal(o,c,f,2*D,len,k,{h});
}
function fractured(o,c,k){
  const {w,mat,kind}=c;
  const x0=-w/2,x1=w/2;
  const list=boundary(c);
  foot(o,c,list,k);
  const ends=list.filter(p=>p.side);
  // 完整底皮以及仍可和 A 接合的一端。
  for(const end of ends)openEnd(o.band(2),c,end,TOE,SILL,k+6);
  for(const side of [1,-1]){
    const f=front(side,D);
    bed(o,f,x0,x1,TOE,SILL,mat.mortar,k,.86);
    facing(o,f,c,x0,x1,TOE,SILL,k+side);
  }
  crossSection(o,c,list,SILL,'t2',k+81);
  o.band(3);
  const rows=courses(kind,SILL,H),xBreak=[x1-.10];
  for(const {top:y,index:i} of rows){
    const phase=(y-SILL)/(H-SILL);
    const r=hash(i,733,k);
    const fall=kind===red?.79*phase+.119*Math.sin(phase*10.3)+(r-.5)*.095:
      kind===lime?.84*phase-.082*Math.sin(phase*14.5)+(r-.5)*.117:
      .83*phase+.077*Math.sin(phase*12.7)+.052*Math.sin(phase*20.5)+(r-.5)*.077;
    xBreak.push(Math.min(x1-.15,Math.max(x0+.20,x1-w*fall)));
  }
  xBreak[xBreak.length-1]=x0+.256+.10*hash(k,60);
  bed(o,top(SILL),xBreak[0],x1,-D,D,mat.heart,k);
  for(const [j,{bottom:b,top:t}] of rows.entries()){
    const xb=xBreak[j],xt=xBreak[j+1];
    const key=rolling(k,j);
    const bound=y=>mix(xb,xt,(y-b)/(t-b));
    for(const side of [1,-1]){
      const f=front(side,D);
      const p=side===1?[[x0,b],[xb,b],[xt,t],[x0,t]]:[[-xb,b],[-x0,b],[-x0,t],[-xt,t]];
      o.patch(f,p,mat.mortar,.84,key);
      facing(o,f,c,x0,x1,b,t,key+side,{
        visit:(p,id)=>{
          if(p.every(([x,y])=>x*side<bound(y)-.005))return;
          const fragment=clip(p,([x,y])=>bound(y)-x*side);
          if(sound(fragment)){
            stone(o,f,c,fragment,id,{chip:.024,bevel:.013,tile:kind===red?mat.foot+id%8:mat.face+id%8});
          }
          return false;
        }
      });
    }
    openEnd(o,c,ends.find(q=>q.side==='W'),b,t,key);
    const len=Math.hypot(t-b,xt-xb);
    const f=frame([xb,b,0],[0,0,-1],[(xt-xb)/len,(t-b)/len,0]);
    bed(o,f,-D,D,0,len,mat.mortar,key);
    reveal(o,c,f,D*2,len,key,{vertical:true,h:.058});
  }
  const end=xBreak.at(-1);
  const f=frame([x0,H,0],[1,0,0],[0,0,-1]);
  crown(o,c,f,end-x0,k,.041);
  if(!o.far)shard(o,c,f,.144,.021,.179,.145,.073,-.29,k);
}
function collapsed(o,c,k){
  const {w,kind,mat}=c;
  const left=-w/2,right=w/2;
  const list=boundary(c);
  foot(o,c,list,k);
  o.band(2);
  for(const end of list)if(end.side)openEnd(o,c,end,TOE,SILL,k+6);
  const ledge=kind===red?.54:kind===rough?.48:.5;
  for(const side of [1,-1]){
    const f=front(side,D);
    bed(o,f,left,right,TOE,ledge,mat.mortar,k,.86);
    facing(o,f,c,left,right,TOE,ledge,rolling(k,side));
  }
  // 端头保留两处可接驳的低截面，中间沿旧灰床下陷。
  const cuts=kind===lime?[[-1,.9],[-.78,.847],[-.53,.665],[-.32,.60],[-.08,.637],[.23,.746],[.38,.726],[.54,.815],[.81,.77],[1,.9]]:
    kind===red?[[-1,.9],[-.79,.82],[-.61,.784],[-.35,.779],[-.15,.688],[.17,.653],[.37,.59],[.6,.688],[.78,.868],[1,.9]]:
    [[-1,.9],[-.82,.88],[-.66,.712],[-.38,.733],[-.21,.604],
    [.12,.579],[.40,.732],[.54,.694],[.81,.884],[1,.9]];
  const nodes=cuts.map(([x,y],j)=>Math.abs(x)===1?[x,y]:
    [x+(hash(k,j,26)-.5)*.074,y+(hash(k,j,28)-.5)*.054]);
  for(let i=1;i<nodes.length;i++){
    const [a,b]=nodes[i-1],[d,e]=nodes[i],id=rolling(k,i);
    for(const side of [1,-1]){
      const f=front(side,D);
      const p=side===1?[[a,ledge],[d,ledge],[d,e],[a,b]]:
        [[-d,ledge],[-a,ledge],[-a,b],[-d,e]];
      o.patch(f,p,mat.mortar,.83,id);
      const split=kind===red&&Math.min(b,e)>.739;
      const left=lerp(p[0],p[3],.18/(p[3][1]-ledge)),right=lerp(p[1],p[2],.18/(p[2][1]-ledge));
      const pieces=split?[[p[0],p[1],right,left],[left,right,p[2],p[3]]]:[p];
      for(const [j,q] of pieces.entries())stone(o,f,c,q,id+side+j,
        {chip:kind===red?.023:.045,bevel:.012,tile:mat.face+(id+j)%8,h:.028});
    }
    const len=Math.hypot(d-a,e-b);
    const f=frame([a,b,0],[(d-a)/len,(e-b)/len,0],[0,0,-1]);
    crown(o,c,f,len,id,.025+.014*hash(id,60));
    if(i===3||i===5||i===8){
      const r=hash(k,19,i);
      // 松动的上层大石压在沉积料之上，保留断口方向的倾斜。
      shard(o,c,f,len*.49,(r-.5)*.08,len*.92,kind===red?.159:.204,.09+.053*r,(r-.5)*.42,id);
    }
  }
}
export function broken(o,c,k){
  if(c.options.damaged===false){solid(o,c,k);return}
  if(c.ruined){(c.index===1?fractured:collapsed)(o,c,k);return}
  solid(o,c,k,{surface:scar});
  if(c.index===4){
    o.band(3);
    const f=front(1,D);
    strap(o,f,-.27,1.165,-.124,.52,k+650);
    strap(o,f,.34,1.76,-.26,.49,k+740);
    strap(o,front(-1,D),-.08,1.42,.21,.54,k+890);
  }
}
