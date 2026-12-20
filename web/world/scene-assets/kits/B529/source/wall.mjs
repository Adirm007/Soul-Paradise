import {hash,mix} from '../surface.mjs';
import {aggregate} from './fracture.mjs';
import {add,sub,mul,dot,frame,rect,top,turn} from './mesh.mjs';
import {H,D,CAP,TOE,SILL,close,uncovered} from './profile.mjs';
import {bed,dressed,facing,fill,rolling,edges,courses,rough,red,lime} from './blocks.mjs';

const zero=[0,0,0],up=[0,1,0];
// 依次绕南东、东北、西北、西南布边。每个接头只有一条闭合外轮廓，不堆叠直墙或柱子。
export function boundary(c){
  const {junction,w,axis,mask}=c;
  let p=[];
  if(junction){
    for(const [i,s] of ['S','E','N','W'].entries()){
      const limb=mask.includes(s);
      const a=limb?.5:D;
      const tx=point=>add(axis,turn([point[0],0,point[1]],(4-i)%4));
      p.push(tx([-D,D]));
      if(limb)p.push(tx([-D,a]),tx([D,a]));
    }
    p=p.filter((x,i)=>{
      const a=sub(x,p.at(i-1)),b=sub(p[(i+1)%p.length],x);
      return Math.abs(a[0]*b[2]-a[2]*b[0])>1e-6;
    });
  }else{
    const end=w/2-(c.key==='B5'?.046:0);
    p=[[-w/2,0,D],[end,0,D],[end,0,-D],[-w/2,0,-D]];
  }
  const list=p.map((a,i)=>{
    const b=p[(i+1)%p.length],v=sub(b,a),len=Math.hypot(...v);
    const u=mul(v,1/len),n=[-u[2],0,u[0]],origin=mul(add(a,b),.5);
    const side=['W','E','N','S'].find(s=>{
      const port=c.ports.find(q=>q.side===s);
      return port&&Math.hypot(...sub(origin,port.at))<1e-6;
    });
    return {a,b,u,n,len,origin,side,f:frame(origin,u,up,n)};
  });
  for(let j=0;j<list.length;j++){
    const a=list[j],prev=list.at(j-1),next=list[(j+1)%list.length];
    a.inDir=add(a.side?zero:a.n,prev.side?zero:prev.n);
    a.outDir=add(a.side?zero:a.n,next.side?zero:next.n);
    a.insideStart=!prev.side&&dot(a.u,prev.n)>.99;
    a.insideEnd=!next.side&&dot(a.u,next.n)<-.99;
    a.rightCorner=!next.side&&!a.insideEnd;
    a.leftCorner=!prev.side&&!a.insideStart;
    a.left=-a.len*.5+(a.insideStart?.041:0);
    a.right=a.len*.5-(a.insideEnd?.041:0);
  }
  return list;
}
function facePoint(p,d,y,s){
  return add(add(p,mul(d,s)),[0,y,0]);
}
function section(o,list,y,extrude,tile,ink,k,bottom=false){
  const f=bottom?frame([0,y,0],[1,0,0],[0,0,1]):top(y);
  // 每个平面只留一个三角网，凹角同样适用。
  const q=list.map(({a,inDir})=>{
    const p=add(a,mul(inDir,extrude));
    return [p[0],bottom?p[2]:-p[2]];
  });
  o.cap(f,q,tile,ink,k);
}
function skin(o,c,list,rows,k){
  // 斜接转角，拼口处不超出截面。所有压顶边共用相同的收放线。
  for(let j=1;j<rows.length;j++){
    const [b,s]=rows[j-1],[t,r,id,ink]=rows[j];
    for(let i=0;i<list.length;i++){
      const {a,b:end,inDir,outDir,side,len}=list[i];
      if(side&&(!uncovered(c,side,Math.min(b,t),Math.max(b,t)+1e-7).length))continue;
      const p=[facePoint(a,inDir,b,s),facePoint(end,outDir,b,s),facePoint(end,outDir,t,r),facePoint(a,inDir,t,r)];
      const n=Math.ceil(len-1e-5);
      for(let m=0;m<n;m++){
        const a0=m/n,a1=(m+1)/n;
        const pt=(u,v,q)=>add(u,mul(sub(v,u),q));
        const tile=id??c.mat.cap;
        o.quad([pt(p[0],p[1],a0),pt(p[0],p[1],a1),pt(p[3],p[2],a1),pt(p[3],p[2],a0)],
          tile,ink??1,rolling(k,j*251+i*19+m));
      }
    }
  }
}
function foot(o,c,list,k){
  const {mat,kind}=c;
  o.band(1);
  section(o,list,0,.033,mat.mortar,.43,k,true);
  const stoneId=kind===red?56:mat.foot+4;
  // 压脚石折边。粗石留水迹，砖墙坐在紫灰色石础上。
  skin(o,c,list,[[0,.033],[.034,.039,stoneId,.66],[.132,.039,stoneId,.8],
    [.157,.029,stoneId,.89],[.167,.022,56,.67],[TOE,0,mat.heart,.84]],k);
  for(const [j,a] of list.entries()){
    if(a.side)continue;
    const delta=dot(a.u,a.inDir)*.039,delta2=dot(a.u,a.outDir)*.039;
    const cuts=edges(kind,-a.len/2+delta,a.len/2+delta2,1,k+j,.52,.76);
    for(let i=1;i<cuts.length;i++)
      dressed(o,a.f,rect(cuts[i-1],.013,cuts[i],.133),kind===red?56:mat.foot+(i*3+j)%8,k+i*7+j,
        {z:.039,h:.006,ink:.94,bevel:.007,chip:.01,gap:.004});
  }
  o.band('t1');
  section(o,list,TOE,0,mat.cap,.9,k+30);
}
function openEnd(o,c,a,b,t,k){
  // 截面不允许越过拼口。端面薄片从墙内浅床起，到恰好对接的平面结束。
  const {kind,mat,key}=c;
  const jamb=(key==='C1'&&a.side==='E')||(key==='C2'&&a.side==='W');
  for(const [l,r] of uncovered(c,a.side,b,t)){
    // 灰床与砖面共用边界，端部实际坐标恰好等于拼口坐标。
    function endTile(left,bottom,right,top,id,key){
      const g=Math.min(.004,(top-bottom)*.2,(right-left)*.2);
      const inner=rect(left+g,bottom+g,right-g,top-g);
      const outer=rect(left,bottom,right,top);
      for(let j=0;j<4;j++){
        const next=(j+1)%4;
        o.patch(a.f,[outer[j],outer[next],inner[next],inner[j]],mat.mortar,.8,key);
      }
      o.patch(a.f,inner,id,.92,key);
    }
    if(jamb){
      // 取向内的横纹，侧面不装门框和门叶。
      for(const {bottom,top,index} of courses(kind,l,r)){
        endTile(-D,bottom,D,top,kind===red?mat.foot+index%8:mat.face+index%8,k+index);
      }
    }else{
      const num=Math.max(1,Math.round((r-l)/(kind===red?.18:.19)));
      for(let i=0;i<num;i++){
        const y=mix(l,r,i/num),Y=mix(l,r,(i+1)/num);
        const cuts=kind===rough?[-D,-.069,.073,D]:kind===red&&i%2===0?[-D,0,D]:[-D,D];
        for(let j=1;j<cuts.length;j++){
          const tile=kind===rough&&j===2?mat.heart:kind===red?mat.foot+(i+j)%8:mat.face+(i*3+j)%8;
          endTile(cuts[j-1],y,cuts[j],Y,tile,k+i*17+j);
        }
      }
    }
  }
}
function mould(o,c,list,b,t,k){
  const {kind,mat}=c;
  const rows=kind===lime?[[b,0],[b+.016,.036,mat.face+2,.92],[t-.034,.046,mat.cap,1],
    [t-.012,.045,mat.cap,1],[t,0,mat.face+4,.85]]:
    [[b,0],[b+.028,.031,mat.foot+3,.84],[t-.026,.036,mat.cap,1],[t,0,mat.heart,.9]];
  skin(o,c,list,rows,k);
}
export function coping(o,c,list,k,base=H){
  o.band(4);
  const {mat,kind}=c;
  const row=kind===lime?
    [[0,0],[.026,.024,mat.face,.75],[.042,.026,mat.face,.88],[.063,.062,mat.cap,1],
      [.097,.062,mat.cap,1],[.109,.051,mat.face,.83],[.152,.051,mat.cap,1],[.18,.029,mat.cap,1.06]]:
    kind===red?[[0,0],[.024,.039,mat.foot+3,.87],[.049,.05,mat.cap,1],[.071,.048,mat.cap,.95],
      [.08,.03,56,.91],[.109,.059,56,1.07],[.157,.059,56,1.1],[.18,.036,56,1.16]]:
    [[0,0],[.033,.035,mat.face+3,.86],[.061,.042,mat.cap,.84],[.148,.053,mat.cap,1],[.18,.021,mat.cap,1]];
  const plate=kind===red?56:mat.cap;
  if(c.coping&&!c.options.mounted)section(o,list,base,0,mat.mortar,.55,k,true);
  skin(o,c,list,row.map(([v,...rest])=>[base+(close(v,CAP)?CAP-.009:v),...rest]),k);
  const over=row.at(-1)[1];
  section(o,list,base+CAP-.009,over,plate,.90,k);
  // 压顶块在交汇处只留一枚整心，支臂在心外起铺。
  const d=D+over;
  const f=top(base+CAP-.009);
  function tile(l,b,r,t,id){
    dressed(o,f,rect(l,b,r,t),plate,k+id,
      {h:.009,hard:true,ink:.99+.12*hash(k,id),gap:.007,bevel:.011,chip:kind===rough?.025:.011});
  }
  const [x,,z]=c.axis;
  if(c.junction){
    tile(x-d,-z-d,x+d,-z+d,60);
    for(const port of c.ports){
      const a=port.normal[0],b=port.normal[2];
      const u=x+a*(d+.5)/2,v=-z-b*(d+.5)/2;
      const w=a?(.5-d)/2:d,h=b?(.5-d)/2:d;
      tile(u-w,v-h,u+w,v+h,a+b*6+8);
    }
  }else{
    const end=c.key==='B5'?over-.046:0;
    const count=Math.max(1,Math.round(c.w/(kind===red?.5:.67)));
    for(let i=0;i<count;i++)tile(c.w*(i/count-.5),-d,c.w*((i+1)/count-.5)+(i===count-1?end:0),d,i);
  }
}
export function crossSection(o,c,list,y,key,k){
  o.band(key);
  const plane=y-.008;
  const {kind,mat}=c;
  // 面石略高于灰缝。沿局部外轮廓回折一条窄边，接长处不额外封口。
  const recess=list.map(a=>a.side&&!uncovered(c,a.side,plane,y).length?0:-.003);
  const lip=list.map((a,i)=>{
    const prev=list.at(i-1);
    return add(add(a.a,mul(a.n,recess[i])),mul(prev.n,recess.at(i-1)));
  });
  o.cap(top(plane),lip.map(v=>[v[0],-v[2]]),mat.mortar,.88,k);
  for(let i=0;i<list.length;i++){
    if(!recess[i])continue;
    const a=list[i],next=(i+1)%list.length;
    o.quad([add(a.a,[0,y,0]),add(a.b,[0,y,0]),add(lip[next],[0,plane,0]),add(lip[i],[0,plane,0])],
      mat.mortar,.82,k+i);
  }
  function cutStrip(f,l,r,key){
    if(kind===red){
      fill(o,f,c,l,r,-D,D,key,{h:.007,ink:.96});
    }else{
      for(const s of [-1,1]){
        const cuts=edges(kind,l,r,2+s,key);
        for(let j=1;j<cuts.length;j++)
          dressed(o,f,rect(cuts[j-1],s<0?-D:.07,cuts[j],s<0?-.07:D),mat.face+(j*5+key+s)%8,
            rolling(key+s,j),{h:.006,bevel:.006,chip:.009,ink:1});
      }
      if(!o.far&&kind===rough)aggregate(o,c,f,rect(l,-.07,r,.07),key+21,{h:.006,size:.115,ink:.94});
      else fill(o,f,c,l,r,-.07,.07,key+20,{h:.005});
    }
  }
  if(c.junction){
    const start=[c.axis[0],plane,c.axis[2]];
    cutStrip(frame(start,[1,0,0],[0,0,-1]),-D,D,k);
    for(let j=0;j<c.ports.length;j++){
      const u=c.ports[j].normal;
      cutStrip(frame(start,u,[u[2],0,-u[0]]),D,.5,k+j*96);
    }
  }else cutStrip(top(plane),-c.w/2,c.w/2-(c.key==='B5'?.046:0),k);
}
export function solid(o,c,k,handlers={}){
  const list=boundary(c);
  if(c.coping){coping(o,c,list,k,0);return}
  const {kind,mat,key}=c;
  foot(o,c,list,k);
  for(const [b,t,band] of [[TOE,SILL,2],[SILL,H,3]]){
    o.band(band);
    if(b>=c.height-1e-5)continue;
    const dado=kind===lime&&band===2;
    const topBand=kind===lime&&band===3;
    const sill=c.skirt&&band===2;
    const lower=sill?.747:dado?.82:topBand?2.548:t;
    for(let j=0;j<list.length;j++){
      const a=list[j],seed=rolling(k,416+j);
      if(a.side){openEnd(o,c,a,b,lower,seed);continue;}
      bed(o,a.f,-a.len/2,a.len/2,b,lower,mat.mortar,seed,kind===red?1:.86);
      const quoin=(i,n)=>key==='B5'||key==='C1'||key==='C2'||
        (a.leftCorner&&i===1||a.rightCorner&&i===n-1)&&key==='B2';
      const params={quoin};
      if(c.coat&&c.coat.skip)continue;
      if(handlers.surface?.(o,c,a,b,lower,seed,params)===false)continue;
      const left=c.coat&&a.n[2]<0?a.left-c.coat.more:a.left;
      const right=c.coat&&a.n[2]>0?a.right+c.coat.more:a.right;
      facing(o,a.f,c,left,right,b,lower,seed,params);
    }
    if(sill)handlers.sill(o,c,lower,t,k);
    else if(lower<t-1e-5)mould(o,c,list,lower,t,k+71);
    if(!sill)crossSection(o,c,list,t,band===2?'t2':c.cap||c.covered?'t3':'3',k+band*6);
  }
  if(c.cap)coping(o,c,list,k+51);
}
export {section,skin,openEnd,foot};
