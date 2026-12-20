import {Build,group,put,T,port,add,sub,mul,abs,min,max,round,ceil,clamp,PI,S,X,Y,Z,O,block,stud,poly,diamond,rivetBand,layer,hang,rng} from './workshop.mjs';
import {faceBand,hub,profiles,core,extent,edgeSeal,coping} from './skins.mjs';
export const wallProfile=Object.freeze({step:.5,depth:core*2,axis:'X',face:'+Z',body:2.7,coping:.18,jamb:.33,gap:1.34,lintel:2.2,sill:.9,hub:.2});
const sides={W:[-1,0,0],E:X,N:[0,0,-1],S:Z};
const angles={E:0,N:PI/2,W:PI,S:-PI/2};
const levels=[0,.9,2.2,2.7,2.88];
const bounds={A1:1,A2:2,A3:.5,A4:1,B5:.5,C1:.33,C2:.33,C3:1.34,C4:1.34,C5:1.34,D1:1.5,D2:2,D3:1.5,D4:2};
const masks={B1:'ES',B2:'WN',B3:'WEN',B4:'WENS',B5:'W'};
export function describeWall(id,i,o={}){
  const type=id.slice(4,6),family=id.slice(-1),key=family+i,mask=masks[key]??'WE';
  const cross=family==='B'&&i<5;
  if(!profiles[type]||!cross&&!Object.hasOwn(bounds,key)||type==='15'&&'CD'.includes(family))throw RangeError('本批无此墙件 '+id+' '+i);
  if(o.length!=null&&family!=='A')throw RangeError('只裁 A 墙段');
  const w=o.length??bounds[key]??1;
  if(!Number.isFinite(w)||w<.25||w>9)throw RangeError('单节长度范围 0.25～9 格');
  const damaged=family==='D'&&o.damaged!==false;
  const size=(a,b)=>Number(mask.includes(a))-Number(mask.includes(b));
  const axis=cross?[-.15*size('E','W'),0,-.15*size('S','N')]:[0,0,0];
  const raised=key==='C3'||key==='C5',base=raised?2.2:key==='A4'?2.7:0;
  const low=key==='C4'||damaged&&key==='D2';
  const high=low?.9:key==='A4'?2.88:2.7;
  const ports={};
  for(const s of mask){
    const n=sides[s];
    ports[s]={...port(add(axis,mul(n,cross?.5:w/2)),n),span:[0,damaged&&key==='D1'&&s==='E'?.9:high-base]};
  }
  if(key==='C1')ports.jamb=port([w/2,0,0],X);
  if(key==='C2')ports.jamb=port([-w/2,0,0],[-1,0,0]);
  if(raised)ports.lintel=port(O,[0,-1,0]);
  if(key==='C4')ports.sill=port([0,.9,0],Y);
  if(key==='A4')ports.bed=port(O,[0,-1,0]);
  const target=({A1:[-1.5,0,0],A2:[0,0,0],A3:[1.25,0,0],A4:[-.423,2.7,0],
    B1:[-2.28,0,0],B2:[-1.136,0,0],B3:[.051,0,0],B4:[1.342,0,0],B5:[2.393,0,0],
    C1:[-1.833,0,0],C2:[-.163,0,0],C3:[-.998,2.2,0],C4:[1.271,0,0],C5:[1.271,2.2,0],
    D1:[-2.905,0,0],D2:[-1.054,0,0],D3:[.849,0,0],D4:[2.732,0,0]})[key];
  return {type,family,key,mask,cross,axis,w,base,low,high,damaged,ports,target};
}
// 合并面以前，去掉相邻件内的封面；保留沿边小倒角和落差处裸露的截面。
function omit(b,planes){
  if(!planes.length)return;
  const keep=[];
  outer:for(let j=0;j<b.idx.length;j+=3){
    for(const [axis,value,lower=-30,upper=30] of planes){
      let discard=true;
      for(let k=0;k<3;k++){
        const q=b.idx[j+k]*3;
        if(abs(b.p[q+axis]-value)>.000002||b.p[q+1]<lower-.000002||b.p[q+1]>upper+.000002){discard=false;break}
      }
      if(discard)continue outer;
    }
    keep.push(b.idx[j],b.idx[j+1],b.idx[j+2]);
  }
  // 端盖裁去后同步紧缩顶点。否则未用顶点会带入旧边界和零法线。
  if(keep.length===b.idx.length)return;
  const remap=new Int32Array(b.p.length/3).fill(-1),p=[],uv=[],c=[];
  for(let j=0;j<keep.length;j++){
    const k=keep[j];
    if(remap[k]===-1){
      remap[k]=p.length/3;
      p.push(b.p[3*k],b.p[3*k+1],b.p[3*k+2]);
      c.push(b.c[3*k],b.c[3*k+1],b.c[3*k+2]);
      uv.push(b.uv[2*k],b.uv[2*k+1]);
    }
    keep[j]=remap[k];
  }
  b.p=p;b.c=c;b.uv=uv;b.idx=keep;
}
function bake(root,b,k,name,planes=[]){
  omit(b,planes);
  if(!b.idx.length)return;
  const mesh=b.mesh(root,name);
  mesh.userData.band=k+1;
  for(const [i,p] of b.panes.entries()){
    const q=p.mesh(root,name+'.'+p.mode+'.'+i,p.mode);q.userData.band=k+1;
  }
}
function buffer(seed){
  const b=new Build(seed);b.panes=[];
  b.pane=mode=>{const q=new Build(b.seed++);q.mode=mode;q.matrix=b.matrix.clone();b.panes.push(q);return q};
  return b;
}
function corner(b,c,k,a,d,o){
  const {axis,mask,type}=c;
  b.local(axis,O,()=>{
    hub(b,type,a,d,k,mask);
    for(const dir of mask)b.local(O,[0,angles[dir],0],()=>{
      faceBand(b,type,.20,.5,a,d,k,{...o,slim:true,seed:o.seed+dir.charCodeAt(0)*41});
      // 核心退缝处由单条短芯搭接，封住转角倒棱底下的空隙。
      b.box('coal',[.193,(a+d)/2,0],[.056,d-a-.002,.104],.86);
    });
  });
}
function trimOpening(b,c,k,a,d){
  const {key,w,type}=c,[,skin,edge,heart,cap]=profiles[type];
  const timber=type==='08',metal=['10','11','14'].includes(type);
  const mat=timber?'oak':metal?edge:skin;
  if(key==='C1'||key==='C2'){
    const s=key==='C1'?1:-1,x=s*(w/2-.036);
    for(const t of S){
      b.box(mat,[x,(a+d)/2,t*.175],[.069,d-a,.048],1.28);
      if(k!==1||metal||timber)stud(b,x,a+.109,t*.199,.017,t,metal?'brass':'iron');
    }
  }else if(key==='C4'){
    block(b,cap,[0,d-.049,.008],[w,.098,.423],1.33,.014);
    for(const s of S)b.box(edge,[0,d-.097,s*.191],[w,.029,.032],1.24);
  }else{
    const door=key==='C3',thick=door?.129:.076;
    b.box(mat,[0,a+thick/2,0],[w,thick,door?.394:.372],1.21);
    for(const s of S){
      if(door){
        poly(b,edge,[[-.082,a+.009],[.082,a+.009],[.121,a+.206],[-.121,a+.206]],s*.197,.027,1.23);
        stud(b,0,a+.124,.211*s,.024,s,timber||metal?'brass':'iron');
      }else{
        b.beam(cap,[-w/2,a+.109,.186*s],[w/2,a+.109,.186*s],.044,.036,1.4);
        for(const q of S)rivetBand(b,[q*.51,a+.096,s*.205],[.069,.167,.021],2,'iron','copper',s);
      }
    }
  }
}
function scars(b,c,k,a,d,o){
  const {w,key,type}=c;
  const metal=['10','11','14'].includes(type);
  if(key==='D3'&&k===1&&['09','12','13'].includes(type)){
    // 崩边留在裸露的夹层里，和内部填心相交。
    for(let j=0;j<6;j++){
      const x=-.467+j*.157,y=a+.066+.055*abs(j-2);
      block(b,j%2?'foot':'coal',[x,y,.102],[.096+j*.009,.078,.087],1.16,.013,.004,j+67);
    }
  }
  if(key==='D4'&&k<2){
    const beam=metal?'lead':'oak',wire=metal?'copper':'iron';
    for(const s of S){
      // 在墙腰的受损区上压多条参差横板并拉十字扣。从原墙脚和原墙顶能读出原有墙线。
      const boards=[[-.75,.573,.787],[-.822,.682,1.019],[-.578,.771,1.227],[-.749,.589,1.439],[-.596,.68,1.659],[-.64,.511,1.871]];
      for(const [j,[u,v,y]] of boards.entries()){
        if((y<.9)!==(k===0))continue;
        const endY=y+(j%3-1)*.031;
        b.beam(beam,[u,y,s*.218],[v,endY,s*.218],.177,.054,metal?.857+.13*(j%3):.972+.154*(j%3));
        for(const x of [u+.058,v-.058])stud(b,x,x<0?y:endY,s*.246,.016,s,wire,1.4);
      }
      for(const q of S){
        b.box('plate',[q*.396,.5*(a+d)+.25*(1-k),s*.202],[.097,k===0?.424:1.253,.067],1.39);
      }
      for(const q of S){
        const A=[-.584*q,.708],B=[.478*q,1.973],mid=[A[0]+(B[0]-A[0])*(.9-A[1])/(B[1]-A[1]),.9];
        const z=(.274+q*.015)*s;
        b.beam(wire,[...(k===0?A:mid),z],[...(k===0?mid:B),z],.068,.023,1.42);
        for(const p of k===0?[A]:[B])stud(b,p[0],p[1],z+.012*s,.026,s,metal?'brass':'lead');
      }
      if(k===1)stud(b,-.047,1.337,.301*s,.049,s,'brass',1.24);
    }
  }
}
function damage(b,c,k,a,d,o,planes){
  const {w,key,type}=c;
  const collapsed=key==='D2';
  const stone=['09','12','13'].includes(type);
  const xs=collapsed?[-1,-.737,-.48,-.093,.184,.39,.762,1]:stone?[-.75,-.463,-.242,-.096,.189,.389,.57,.75]:[-.75,-.41,-.106,.232,.478,.75];
  const tops=collapsed?[.9,.537,.581,.279,.404,.68,.9]:stone?[2.7,2.395,1.861,1.414,1.587,1.087,.9]:[2.7,2.293,1.388,1.674,.9];
  for(let j=0;j<tops.length;j++){
    const u=xs[j],v=xs[j+1],high=min(d,tops[j]);
    if(high<=a)continue;
    faceBand(b,type,u,v,a,high,k,{...o,breakEnd:true,peel:j===1,seed:o.seed+127*j});
    if(j>0)planes.push([0,u,a,min(high,tops[j-1])]);
    if(high===tops[j]&&high<2.7){
      const R=rng(o.seed+j*271);
      if(high===.9)continue;
      const count=stone?max(1,round((v-u)/.14)):2;
      for(let s=0;s<count;s++){
        const x=u+(s+.5)*(v-u)/count,z=(R()-.5)*.112,tx=profiles[type][s%2?2:1];
        const H=min(.063+R()*(stone?.107:.196),d-high-.018);
        if(stone){
          const L=(v-u)/count;
          for(const q of S)b.local([x,high-.027,.097*q],[.122*q,0,(R()-.5)*.49],()=>{
            block(b,q<0?'foot':tx,[0,H*.442,0],[L*.873,H,.119],.93+R()*.45,.014,.019,j*10+s+q);
          });
          for(let m=0;m<3;m++)block(b,'foot',[x+(m-1)*L*.26,high+.022,.006],[L*.318,.064+R()*.072,.088],1.23,.008,.004,m+13);
        }else{
          const t=type==='08'?'bark':type==='11'?'copper':'rust';
          b.beam(t,[x,high-.081,z],[x+(R()-.5)*.081,high+H,z+.036],.043,.073,1.28);
          if(type==='08')b.rod('willow',[x,high+.015,z],[x-.054,high+H+.042,z-.051],.011,.82,5);
          else b.local([x,high-.041,.129],[.173,0,(R()-.5)*.46],()=>{
            const l=(v-u)/count*.452;
            poly(b,t,[[-l,0],[l,0],[l*.71,H*.796],[0,H*.47],[-l,H+.032]],0,.026,1.18);
          });
        }
      }
    }
  }
}
export function wall(id,i,o={}){
  const c=describeWall(id,i,o),{key,ports,type,w,mask,high,base,damaged}=c;
  const name=id.replace('-','_')+'_'+i;
  if(o.seed!=null&&!Number.isSafeInteger(o.seed))throw TypeError('seed 应为整数');
  const seed=o.seed??1725;
  const detail=key==='A4'?'压条底面接墙身 y=2.70。':c.cross?'中心仅一处承托，按 axis 对齐交点。':
    c.family==='C'?'按独立门窗开口放置，净宽 1.34。':c.family==='D'?'破损仅改外观，仍按原墙线阻挡。':'全高墙，半格步距。';
  const root=group(name,ports,{seed,wall:true,axis:c.axis,kind:type,mask,width:w,damaged,
    mount:profiles[type][5]+detail,place:{position:c.target,rotation:0},base});
  for(let k=0;k<4;k++){
    const start=levels[k],end=levels[k+1];
    if(start<base||end>high)continue;
    const b=buffer(seed+i*17+k*43),planes=[];
    const a=start-base,d=end-base;
    const config={seed:seed+k*137+Number(type)*97};
    if(c.cross)corner(b,c,k,a,d,config);
    else if(key==='A4')coping(b,type,-w/2,w/2,0,config);
    else if(damaged&&(key==='D1'||key==='D2'))damage(b,c,k,a,d,config,planes);
    else{
      let l=-w/2,r=w/2;
      const left=key==='C2',right=key==='C1'||key==='B5';
      if(left)l+=.045;
      if(right)r-=.045;
      faceBand(b,type,l,r,a,d,k,{...config,peel:damaged&&key==='D3'});
      if(left)edgeSeal(b,type,-w/2,a,d,-1);
      if(right)edgeSeal(b,type,w/2,a,d,1);
      if(c.family==='C')trimOpening(b,c,k,a,d);
      if(damaged)scars(b,c,k,a,d,config);
    }
    if(c.cross)for(const s of mask){
      const axis='WE'.includes(s)?0:2;
      planes.push([axis,c.axis[axis]+sides[s][axis]*extent]);
    }
    for(const s of mask){
      const axis='WE'.includes(s)?0:2;
      for(const interval of o.contacts?.[s]??[])planes.push([axis,ports[s].p[axis],...interval]);
    }
    if(k>0&&start>base)planes.push([1,a]);
    bake(root,b,k,['plinth','field','brow','coping'][k],planes);
  }
  root.setCut=level=>{
    if(!Number.isInteger(level)||level<0||level>4)throw RangeError('墙体 cut 为 0～4');
    root.userData.cut=level;
    for(const m of root.children)m.visible=m.userData.band<=level;
    return root;
  };
  return root.setCut(o.cut??4);
}
export function walls(id,i,o={}){return wall(id,i,o)}

// 与游戏方向一致，南、西、北、东为 0、1、2、3。turn 对应 Three.js 负四分之一圈。
const rotated=([x,y,z],turn)=>[[x,y,z],[-z,y,x],[-x,y,-z],[z,y,-x]][turn];
const close=(a,b)=>abs(a-b)<1e-6;
export function wallSet(type,entries,{seed=1725,cut=4}={}){
  const list=entries.map((e,j)=>{
    const letter=e.part[0],i=Number(e.part.slice(1)),id='WAL-'+type+letter;
    const meta=describeWall(id,i,e),turn=e.turn??0,at=e.at??O;
    if(!Number.isInteger(turn)||turn<0||turn>3||!Array.isArray(at)||at.length!==3||!at.every(Number.isFinite))throw RangeError('墙位 at 或 turn 错误');
    const p=e.pivot==='root'?at:sub(at,rotated(meta.axis,turn));
    const ports=[...meta.mask].map(key=>{
      const a=meta.ports[key],q=add(p,rotated(a.p,turn));
      return {key,p:q,n:rotated(a.n,turn),span:a.span.map(v=>v+q[1])};
    });
    return {entry:e,id,i,turn,p,ports,contacts:{},seed:e.seed??seed+j*117};
  });
  const links=[];
  for(let i=0;i<list.length;i++)for(let j=0;j<i;j++){
    const A=list[i],B=list[j];
    for(const u of A.ports)for(const v of B.ports){
      if(!close(u.p[0],v.p[0])||!close(u.p[2],v.p[2]))continue;
      const low=max(u.span[0],v.span[0]),high=min(u.span[1],v.span[1]);
      if(high-low<1e-6)continue;
      if(!u.n.every((c,k)=>close(c,-v.n[k])))throw Error('接缝法线同向或交错 '+i+' × '+j);
      for(const [piece,port] of [[A,u],[B,v]]){
        const spans=piece.contacts[port.key]??=[];
        const l=low-piece.p[1],h=high-piece.p[1];
        if(spans.some(([a,d])=>min(h,d)-max(l,a)>1e-6))throw Error('墙线有重叠拼口');
        spans.push([l,h]);
      }
      links.push({i,j,u:u.key,v:v.key,p:u.p,n:u.n,low,high});
    }
  }
  const root=group('wallSet-'+type,{},{links,plan:entries,seed});
  for(const a of list){
    const part=wall(a.id,a.i,{...a.entry,seed:a.seed,contacts:a.contacts,cut:a.entry.cut??cut});
    put(root,part,a.p,-PI*a.turn/2);
  }
  root.setCut=n=>{for(const child of root.children)child.setCut(n);return root};
  return root;
}
export function linePlan(length,{opening='',offset=0,cap=true}={}){
  if(!Number.isFinite(length)||length<.25||length>64||!['','door','window'].includes(opening))throw RangeError('检查墙长和开口类型');
  if(opening&&(!Number.isFinite(offset)||abs(offset)>length/2-1))throw RangeError('开口越过端点');
  const out=[],mid=length/2;
  function fill(l,r){
    while(r-l>1e-6){
      let width=min(2,r-l);
      if(r-l-width>1e-6&&r-l-width<.25)width-=.25;
      if(width<.25-1e-6)throw RangeError('余墙不足 0.25，需调整门位');
      const len=max(.25,width);
      out.push({part:len>1?'A2':len>.5?'A1':'A3',length:len,at:[l+len/2,0,0]});
      l+=len;
    }
  }
  if(!opening)fill(-mid,mid);
  else{
    fill(-mid,offset-1);
    out.push({part:'C1',at:[offset-.835,0,0]});
    if(opening==='window')out.push({part:'C4',at:[offset,0,0]});
    out.push({part:opening==='door'?'C3':'C5',at:[offset,2.2,0]},{part:'C2',at:[offset+.835,0,0]});
    fill(offset+1,mid);
  }
  if(cap){
    const n=ceil(length/2);
    for(let i=0;i<n;i++)out.push({part:'A4',length:length/n,at:[length*(i+.5)/n-mid,2.7,0]});
  }
  return out;
}
export function wallRun(type,length,options={}){
  if(type==='15'&&options.opening)throw RangeError('WAL-15 本批只交 A/B');
  return wallSet(type,linePlan(length,options),options);
}
export function junctionPlan(key,turn=0){
  const mask=masks[key];
  if(!mask||key==='B5')throw RangeError('选 B1 至 B4');
  const specs=[{part:key,at:O,turn}];
  for(const s of mask){
    const n=rotated(sides[s],turn);
    const angle=n[2]===1?1:n[2]===-1?3:n[0]===1?0:2;
    specs.push({part:'A3',at:mul(n,.75),turn:angle},{part:'B5',at:mul(n,1.25),turn:angle});
  }
  return specs;
}
export function wallStudy(id,o={}){
  const t=id.slice(4,6),family=id.slice(-1);
  if(family==='A')return wallSet(t,[{part:'A1',at:[-1.25,0,0]},{part:'A2',at:[.25,0,0]},{part:'A3',at:[1.5,0,0]},
    {part:'A4',length:1,at:[-1.25,2.7,0]},{part:'A4',length:2,at:[.25,2.7,0]},{part:'A4',length:.5,at:[1.5,2.7,0]}],o);
  if(family==='C'){
    const entries=[];
    for(const opening of ['door','window']){
      const dx=opening==='door'?-1:1;
      for(const step of linePlan(2,{opening,cap:false}))entries.push({...step,at:add(step.at,[dx,0,0])});
    }
    return wallSet(t,entries,o);
  }
  const root=group(id);
  for(let j=1;j<=(family==='D'?4:5);j++)hang(root,wall(id,j,o));
  root.setCut=n=>{for(const m of root.children)m.setCut(n);return root};return root;
}
