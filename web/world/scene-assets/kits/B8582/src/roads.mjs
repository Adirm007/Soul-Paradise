// B5589 的二格拼口、坡高与缺口范围。路权一律随现场通路。
import {Kit,S,O,NX,X,Y,Z,NZ,NY,socket,rect,steps,mul,clamp,add,TAU} from './kit.mjs';
import {PI,even,drawLayer,rock,studs,tube,planks} from './common.mjs';
import {gauge,railTop,rails} from './rail.mjs';
const axes={W:NX,E:X,N:NZ,S:Z};
const origins={3:'brick',4:'crystal',5:'earth',10:'crystal',11:'salt',12:'mud',15:'felt',16:'tessera',17:'stone',18:'oak'};
const gaps=[null,[-.4,.4,.2,1],[-.4,.4,.2,1],[-.2,.2,-1,1],[-.2,.2,-.6,.6]];
function profile(id,phase,index,turn=0){
  const shoulder=phase==='A'&&index===3,thin=phase==='A'&&index===2,ramp=phase==='A'&&index===4;
  const taper=phase==='B'&&index===5,branch=phase==='B'&&!taper;
  const cut=phase==='C'?index:0,exits=phase==='B'?['','WS','WES','WENS','W','WE'][index]:'WE';
  const w=shoulder?.5:thin?1:2;
  const width=x=>taper?1.5-x*.5:w,rise=x=>ramp?(x+1)*.18:0;
  const gap=gaps[cut];
  // 所有地基都分开切到缺面边界。塌边和补板共用几何种子。
  const areas=!cut?[[-1,1,-w/2,w/2]]:[
    [-1,gap[0],-1,1],[gap[1],1,-1,1],...(cut===3?[]:[[gap[0],gap[1],-1,gap[2]]]),
    ...(cut===4?[[gap[0],gap[1],gap[3],1]]:[])];
  const distance=(x,z)=>branch?Math.min(...[...exits].map(a=>{
    const [u,,v]=axes[a],q=Math.max(0,x*u+z*v);return Math.hypot(x-u*q,z-v*q);
  })):Math.abs(z)*2/w;
  const wear=(x,z)=>.8+.44*Math.exp(-3.4*distance(x,z)**2.0);
  // 拼格旋转时将两条沟的横移分别换回局部坐标。保持同一走向的沟在同一侧。
  const offset=id===17?-.746:.753,offX=offset*[1,-1,-1,1][turn],offZ=offset*[1,1,-1,-1][turn];
  const bank=id===12&&!shoulder?(x,z)=>-.107*clamp((distance(x,z)-.6)/.4):()=>0;
  return {id,phase,index,shoulder,thin,ramp,taper,branch,cut,exits,w,width,rise,gap,areas,wear,distance,bank,offX,offZ};
}
function ground(k,m,a,b,p,q,top,t,low=-.181){
  k.block(m,(a+b)/2,(low+top)/2,(p+q)/2,b-a,top-low,q-p,0,t);
}
function blocks(k,s,a,b,p,q,far,brick){
  ground(k,brick?'salt':'shale',a,b,p,q,-.013,brick?.74:.68);
  const h=brick?.135:.42,l=brick?.38:.52,rows=Math.ceil((q-p)/h);
  for(let j=0;j<rows;j++){
    const u=p+j*(q-p)/rows,v=p+(j+1)*(q-p)/rows;
    const w=(b-a)/Math.max(1,Math.round((b-a)/l)),offset=j%2?w*.5:0;
    for(let t=a-offset;t<b-.0001;t+=w){
      const i=Math.max(a,t),e=Math.min(t+w,b),x=(i+e)/2,z=(u+v)/2;
      const warm=brick?[1.17,1.05,.91]:[1.05,1.02,1.09],ink=mul(warm,k.random(.78,1.22)*s.wear(x,z));
      if(e-i<.026)continue;
      if(far)k.block(brick?'brick':'stone',x,-.023,z,e-i-.008,.046,v-u-.007,0,ink);
      else{
        k.slab(brick?'brick':'stone',x,-.063,z,e-i-.006,.063,v-u-.005,.005,ink,.012);
        if(brick&&k.random()<.21)k.cut('tessera',[[u+.025,i+.016],[u+.033,e-.028],
          [u+.057,e-.061],[u+.072,i+.04]],-.005,.002,[1.94,.93,.46],1);
      }
    }
  }
}
function gravel(k,s,a,b,p,q,far){
  const {id}=s,m=id===12?'mud':id===11?'salt':id===4?'crystal':'earth';
  const top=id===4?-.078:0;
  if(id===12){
    // 埂顶持平，向路外放坡。岔口在四个正交方向加剖面，避免跨过路心削平。
    const sections=(lo,hi,scale)=>[lo,...[-.8,-.6,-.4,0,.4,.6,.8].map(x=>x*scale).filter(x=>x>lo&&x<hi),hi];
    const X=s.branch?sections(a,b,1):[a,b],Z=sections(p,q,s.w/2);
    for(let i=1;i<X.length;i++)for(let j=1;j<Z.length;j++){
      const d=s.distance((X[i-1]+X[i])/2,(Z[j-1]+Z[j])/2);
      ground(k,m,X[i-1],X[i],Z[j-1],Z[j],top,.99-.31*clamp(d));
    }
  }else ground(k,m,a,b,p,q,top,id===11?.66:1);
  const count=Math.round((b-a)*(q-p)*(far?6:19));
  for(let j=0;j<count;j++){
    const x=k.random(a+.038,b-.038),z=k.random(p+.036,q-.036);
    const d=s.distance(x,z);
    if(id===4&&Math.abs(Math.abs(z)-.34)<.08)continue;
    if(id!==4&&d>.14&&d<.67&&k.random()<.85)continue;
    const r=k.random(.033,.088),stone=id===5?['stone','earth','mud'][j%3]:m;
    rock(k,stone,[x,top-.009,z],r,id===4?.03:.011+r*.19,r*k.random(.5,.98),
      k.random(.76,id===11?1.59:1.29),far?4:5,true);
  }
}
function wheelTracks(k,s,far){
  if(s.shoulder||![5,11,12].includes(s.id))return;
  const {id,w}=s,clay=id===12;
  const pigment=id===11?'salt':clay?'earth':'mud';
  function stripes(u,path){
    const scale=w/2;
    const track=clay?[0]:[-.423,.423];
    for(const z of track){
      const line=path(z*scale);
      const tint=id===11?1.24:clay?.86:.84;
      const h=clay?.34*scale:.133*scale;
      const points=line.length>2?line:steps(far?5:10,i=>line[0].map((n,j)=>n+(line[1][j]-n)*i/(far?4:9)));
      const rough=points.map((p,i)=>[...p,i===0||i===points.length-1?1:u.random(.74,1.23),1]);
      if(id===11){
        // 卤水冲口打断结晶轮线。两侧边缘厚，中间磨薄，余盐以不连续颗粒保留。
        const cut=Math.max(1,Math.floor(rough.length*u.random(.28,.63)));
        for(const run of [rough.slice(0,cut+1),rough.slice(cut+1)])if(run.length>1)
          u.sweep(pigment,run,rect(-h/2,-.006,h,.011),u.random(1.08,1.38),Y);
        if(!far)for(const j of [cut,cut+1])for(let i=0;i<4;i++){
          const [x,y,v]=rough[j];
          rock(u,'salt',[x+u.random(-.041,.041),y-.002,v+u.random(-.047,.047)],u.random(.019,.049),.017,.033,u.random(.92,1.58),4,true);
        }
      }else u.sweep(pigment,rough,rect(-h/2,-.006,h,.009),tint,Y);
      if(id===5){
        for(const sign of S){
          const pathEdge=rough.map(([x,y,v,q],i)=>{
            const a=rough[Math.max(i-1,0)],b=rough[Math.min(i+1,rough.length-1)];
            const dx=b[0]-a[0],dz=b[2]-a[2],offset=sign*q*.077*scale/Math.hypot(dx,dz);
            return [x+dz*offset,y,v-dx*offset,q,far?1:u.random(.7,1.65)];
          });
          u.sweep('earth',pathEdge,rect(-.018*scale,-.007,.036*scale,.016),sign>0?1.32:1.03,Y);
        }
      }
    }
  }
  const spans=s.cut?(s.cut<3?[[-1,-.4],[.4,1]]:[[-1,-.2],[.2,1]]):[[-1,1]];
  if(!s.branch)for(const [a,b] of spans)stripes(k,z=>[[a,0,z],[b,0,z]]);
  else if(s.index===1)stripes(k,z=>steps(9,i=>{
    const a=PI*i/16,r=1-z;return [-1+r*Math.sin(a),0,1-r*Math.cos(a)];
  }));
  else{
    stripes(k,z=>[[-1,0,z],[s.index===4?.64:1,0,z]]);
    for(const d of S)if(s.exits.includes(d===1?'S':'N'))
      stripes(k,x=>[[x,.0005,d*(clay?.17:.49)],[x,.0005,d]]);
  }
}
function ties(k,s,a,b,p,q,far,wood){
  const n=Math.max(1,Math.round((b-a)/(wood?.44:.25))),dz=q-p;
  ground(k,wood?'oak':'crystal',a,b,p,q,wood?-.065:-.023,wood?.46:.86,wood?-.132:-.19);
  if(wood){
    for(const z of [p+.088,q-.088])k.block('oak',(a+b)/2,-.197,z,b-a,.149,.106,.009,.77,0);
    const rows=Math.max(1,Math.round(dz/.22));
    for(const z of even(rows,dz,(p+q)/2)){
      const d=dz/rows,span=(b-a)/n;
      for(const x of even(n,b-a,(a+b)/2)){
        const t=mul([1.06,1.04,.98],k.random(.79,1.34)*s.wear(x,z));
        k.block('oak',x,-.037,z,span-.007,.074,d-.006,far?0:.006,t,0);
        if(!far)for(const side of S)k.bolt(x+side*(span*.5-.033),0,z+side*d*.18,.012,Y,'iron',1.29);
      }
    }
  }else{
    for(const x of even(n,b-a,(a+b)/2)){
      const span=(b-a)/n*.71;
      k.block('oak',x,-.042,(q+p)*.5,span,.084,dz-.016,.007,k.random(.81,1.19),2);
      if(!far){
        for(const z of [p+.064,q-.064])k.bolt(x,0,z,.017,Y,'iron',1.29);
        const loose=Math.round(dz*7);
        for(const z of even(loose,dz,(p+q)/2))rock(k,'crystal',[x+span*.594,-.032,z],.053,.028,.088,k.random(.78,1.45),4,true);
      }
    }
  }
}
// 切石导水槽、运料滑槽。沟底和立壁连续，盖石的承座与盖板是两组。
// 四边节点靠侧井转向。被切到的沟端随地基一起收口。
function branchGutter(k,s,far){
  const stone=s.id===17,m=stone?'stone':'oak',half=.107;
  const X=[-1,s.offX-half,s.offX+half,1],Z=[-1,s.offZ-half,s.offZ+half,1],wet=(x,z)=>
    z===1&&(x===1||s.exits.includes(x===0?'W':'E'))||
    x===1&&(z===1||s.exits.includes(z===0?'N':'S'));
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const a=X[i],b=X[i+1],p=Z[j],q=Z[j+1],x=(a+b)/2,z=(p+q)/2;
    if(!wet(i,j)){
      if(stone)blocks(k,s,a,b,p,q,far,false);
      else ties(k,s,a,b,p,q,far,false);
      continue;
    }
    ground(k,stone?'shale':'iron',a,b,p,q,-.107,[.45,.56,.71]);
    for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const u=i+dx,v=j+dz;
      if(u<0||u>2||v<0||v>2||wet(u,v))continue;
      k.block(m,x+dx*((b-a)/2-.012),-.071,z+dz*((q-p)/2-.012),dx?.024:b-a,.084,dz?.024:q-p,.003,.87);
    }
    if(stone)drawLayer(k,'lid',g=>{
      const cols=Math.ceil((b-a)/.389),lines=Math.ceil((q-p)/.389);
      for(const xx of even(cols,b-a,x))for(const zz of even(lines,q-p,z))
        g.slab('stone',xx,-.033,zz,(b-a)/cols-.008,.033,(q-p)/lines-.008,.005,[.74,.89,1.12]);
    });
  }
}
function gutter(k,s,a,b,p,q,far){
  const stone=s.id===17,m=stone?'stone':'oak';
  const center=s.offZ*s.w*.5,d=(s.thin?.0535:.107),u=center-d,v=center+d;
  const fill=(f,g)=>{if(g-f>.02)stone?blocks(k,s,a,b,f,g,far,false):ties(k,s,a,b,f,g,far,false);};
  if(v<=p||u>=q){fill(p,q);return;}
  fill(p,Math.max(p,u));fill(Math.min(q,v),q);
  ground(k,stone?'shale':'iron',a,b,u,v,-.107,[.45,.56,.71]);
  for(const z of [u+.014,v-.014])k.block(m,(a+b)*.5,-.071,z,b-a,.084,.028,.003,.86,0);
  if(stone){
    drawLayer(k,'lid',u0=>{
      const n=Math.max(1,Math.floor((b-a)/.341));
      for(const x of even(n,b-a,(a+b)*.5))u0.slab('stone',x,-.033,center,(b-a)/n-.012,.033,2*d-.007,.005,[.74,.89,1.12]);
    });
    k.block('shale',(a+b)/2,-.001,center+d+.012,b-a,.009,.023,.003,[.5,.72,.98]);
  }else{
    for(const z of [u+.007,v-.007])k.block('iron',(a+b)*.5,-.013,z,b-a,.046,.032,.003,1.4,0);
    if(!far)for(const x of even(Math.ceil((b-a)/.46),b-a,(a+b)/2))k.block('shale',x,.002,u-.036,.18,.007,.042,.002,.61);
  }
}
function carpet(k,s,a,b,p,q,far){
  ground(k,'earth',a,b,p,q,-.021,1.03);
  const rows=Math.max(1,Math.round((b-a)/.59)),w=(b-a)/rows;
  for(const x of even(rows,b-a,(a+b)/2)){
    const t=k.random(.86,1.19);
    k.block('felt',x,-.012,(p+q)/2,w-.006,.024,q-p-.008,.004,t,2);
    for(const sign of S)k.block('canvas',x+sign*(w*.5-.023),-.001,(p+q)/2,.015,.008,q-p-.016,.001,
      [1.04,.62,.43],2);
    if(!far)for(let j=0;j<7;j++){
      const z=k.random(p+.043,q-.043);
      k.block('canvas',x+w*.5-.014,.002,z,k.random(.024,.065),.007,.008,.001,[.67,.52,.53]);
    }
  }
}
function glassRoad(k,s,a,b,p,q,far){
  ground(k,'shale',a,b,p,q,-.011,.43);
  const nx=Math.ceil((b-a)/.27),nz=Math.ceil((q-p)/.24),w=(b-a)/nx,d=(q-p)/nz;
  for(const x of even(nx,b-a,(a+b)/2))for(const z of even(nz,q-p,(p+q)/2)){
    const edge=steps(6,i=>{
      const a0=i*TAU/6+k.random(-.14,.14);
      return [z+Math.sin(a0)*d*k.random(.35,.49),x+Math.cos(a0)*w*k.random(.39,.485)];
    });
    const t=mul([[.82,1,1.04],[1.27,.83,1.05],[1,1.08,.88],[1.14,.86,.56]][Math.floor(k.random(0,4))],s.wear(x,z));
    k.cut('tessera',edge,-.024,0,t,1);
    if(!far){
      const [[u,v],[f,g]]=edge;
      k.cut('tessera',[[u,v],[f,g],[(f+z*2)*.333333,(g+x*2)*.333333]],-.001,.0018,mul(t,1.38),1);
    }
  }
}
function border(k,s,far){
  const {id,w,shoulder,branch,cut}=s;
  for(let i=0;i<4;i++){
    const dir='SENW'[i];
    if((!branch&&i%2)||(branch&&s.exits.includes(dir))||(shoulder&&dir!=='S'))continue;
    k.turn(i*PI/2,O,()=>{
      const z=w*.5-.063;
      const spans=cut===3?[[-1,-.2],[.2,1]]:cut===1||cut===2?i===0?[[-1,-.4],[.4,1]]:[[-1,1]]:[[-1,1]];
      for(const [a,b] of spans){
        const x=(a+b)/2,h=b-a;
        if(branch||shoulder)k.block(id===18||id===10?'oak':id===3?'brick':id===15?'canvas':id===12?'mud':'shale',x,.023,z,h,.053,.102,.006,.91,0);
        if(id===15){
          k.block('canvas',x,.004,z-.025,h,.012,.064,.003,[1.32,.75,.43]);
          for(const u of even(Math.ceil(h/.38),h,x)){
            k.bolt(u,.012,z-.031,.031,Y,'iron',1.6);
            if(!far)for(let j=-2;j<=2;j++)k.bar('canvas',[u+j*.033,.006,z],[u+j*.033+k.random(-.012,.012),-.002,z+.058],.009,.009,0,.91,Y);
          }
        }
        if(id===12){
          k.bar('mud',[a,-.008,z],[b,-.008,z],.048,.12,.009,1.22);
          for(const u of even(Math.ceil(h/.41),h,x))k.rod('bark',[u,-.135,z],[u,.148+k.random(-.03,.08),z+.021],.042,.97,7,.038);
        }
        if(id===5||id===11){
          k.block(id===5?'mud':'salt',x,-.004,z,h,.014,.086,.002,id===5?.71:1.2,0);
          if(!far)for(const u of even(Math.ceil(h/.14),h,x))rock(k,id===5?'earth':'salt',[u,-.011,z-.021],.095,k.random(.027,.066),.093,k.random(.9,1.38),5);
        }
        if(id===16||id===18||id===4){
          k.block(id===18?'oak':id===4?'shale':'stone',x,.004,z,h,.032,.071,.003,id===18?.82:1.13,0);
          for(const u of even(Math.max(1,Math.round(h/.54)),h,x))k.bolt(u,.02,z,.022,Y,id===16?'stone':'iron',1.44);
        }
      }
    });
  }
}
function repair(k,s,far){
  const {cut,id}=s,track=id===4;
  if(cut===1||cut===2){
    // 侧边断口露出层芯，保留前后完整承托。C2 隐去补板回到 C1。
    for(const i of S)k.block(id===18?'oak':'shale',i*.415,-.107,.609,.042,.076,.774,.006,.82,2);
    if(cut===2)drawLayer(k,'repair',u=>{
      const y=track?-.064:0;
      for(const z of [.284,.881])u.block('oak',0,y-.081,z,.871,.081,.086,.005,.78,0);
      planks(u,0,y,.6,.793,.796,.053,5,[1.44,1.17,.88],2,far);
      for(const z of [.25,.897]){
        u.block('iron',0,y+.004,z,.79,.012,.051,.002,1.15,0);
        if(!far)for(const x of [-.321,-.16,.16,.321])u.bolt(x,y+.01,z,.013,Y);
      }
    });
  }else if(cut===3){
    k.block('shale',0,-.187,0,.397,.062,2,.009,.61);
    for(const side of S)k.block('iron',side*.18,-.097,0,.035,.132,2,.005,.89);
    drawLayer(k,'grate',u=>{
      const top=track?-.065:0;
      for(const z of even(18))u.block('iron',0,top-.018,z,.396,.036,.066,.004,1.59);
      for(const x of [-.139,.139])u.block('iron',x,top-.049,0,.036,.037,2,.004,.86);
    });
    if(track)drawLayer(k,'fishplate',u=>{for(const z of [-.34,.34])u.block('iron',0,railTop-.051,z,.399,.102,.066,.004,1.5);});
  }else if(cut===4){
    for(const i of S){
      k.block('iron',i*.196,-.091,0,.028,.158,1.21,.003,1.38,2);
      k.block('iron',0,-.091,i*.591,.373,.158,.019,.003,.97,0);
      if(!far)for(const j of S)k.bolt(i*.197,-.012,j*.558,.014,Y,'iron');
    }
  }
}
export function road(name,id,phase,index,opt){
  const s=profile(id,phase,index,opt.grooveTurn),{shoulder,thin,ramp,taper,cut,exits,gap,w,width,rise}=s;
  const k=new Kit(id*913+phase.charCodeAt(0)*67+(cut===2?1:index)*289+opt.variant*787),far=opt.far;
  const ports=[...exits].map(d=>{
    const [x,,z]=axes[d];return {...socket(d,[x,rise(x),z],axes[d],shoulder?'侧肩端':'路心端面'),width:width(x)};
  });
  if(shoulder)ports.push(socket('inner',[0,0,-.25],NZ,'靠路侧'));
  if(gap)ports.push(socket('gap',[0,0,cut<=2?.2:0],cut<=2?Z:Y,['','塌边断口','补板位置','横向水沟','检修槽口'][cut]));
  k.map(([x,y,z])=>[x,y+rise(x)+s.bank(x,z),z*width(x)/w],()=>{
    if(s.branch&&(id===10||id===17))branchGutter(k,s,far);
    else for(const [a,b,p,q] of s.areas){
      if(shoulder&&id!==3&&id!==15&&id!==18){ground(k,origins[id],a,b,p,q,0,.83);continue;}
      if(id===3)blocks(k,s,a,b,p,q,far,true);
      else if([4,5,11,12].includes(id))gravel(k,s,a,b,p,q,far);
      else if(id===10||id===17)gutter(k,s,a,b,p,q,far);
      else if(id===15)carpet(k,s,a,b,p,q,far);
      else if(id===16)glassRoad(k,s,a,b,p,q,far);
      else if(id===18)ties(k,s,a,b,p,q,far,true);
    }
    wheelTracks(k,s,far);border(k,s,far);repair(k,s,far);
  });
  if(id===4&&!shoulder){
    k.map(([x,y,z])=>[x,y+rise(x),z],()=>rails(k,s,far,ports));
    for(const d of exits)for(const sign of S){
      const [x,,z]=axes[d],u=x+sign*Math.abs(z)*gauge*.5,v=z+sign*Math.abs(x)*gauge*.5;
      ports.push({...socket('track.'+d+(sign<0?'−':'+'),[u,rise(u)+railTop,v],axes[d],'轨顶中心'),gauge});
    }
  }
  if(!shoulder&&(id===10||id===17))for(const d of exits){
    const [x,,z]=axes[d];
    ports.push({...socket('groove.'+d,z?[s.offX,-.107,z]:[x,rise(x)-.107,s.offZ*width(x)*.5],axes[d],id===17?'槽底':'滑槽底'),width:.107*width(x)});
  }
  const walk=shoulder||cut===4?0:cut===1?.94:thin||taper?.76:id===10||id===17?1.2:1.6;
  return k.finish(name,ports,{width:w,thickness:id===18?.272:id===12&&!shoulder?.288:.19,step:2,dy:ramp?.36:0,exits,
    ...(opt.grooveTurn===undefined?{}:{grooveTurn:opt.grooveTurn}),
    walk,routeOffset:cut===1?-.4:0,logic:'follow-path',gap,material:origins[id],
    gauge:id===4&&!shoulder?gauge:null,kind:'road',
    conditions:cut===2?'补板可卸，拆后改用内侧避让线':cut===3?'横沟须带盖，缺面另判':cut===4?'槽口不落脚':shoulder?'只供路外收边':'按现场节点核准'});
}
