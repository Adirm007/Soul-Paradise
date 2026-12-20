import * as T from '/three.module.js';
import {rand,range,clamp,lerp,TAU} from './pixel.mjs';
import {Pen,group,anchor,leaf,fern,tube,clod,fan,at,add,scale,offset,unit,len,sub,color,radial,pick} from './builder.mjs';
import {soilPaint,directions} from './soil.mjs';
import {earthUV,wallPanel,fieldTile,litter,tuft,tilePorts} from './tiles.mjs';

// 悬挑、下凹和土坨均在外轮廓内完成。剖面为盲穴，背壁有实体。
const banks=['fir.bank','bog.bank'];
const soil=(bog)=>banks[bog?1:0];
const peatRag=['#271f2b','#332634','#463331','#3e3137','#533438'];
const rootLoam=['#583a36','#78513e','#805139','#55383a','#905f43'];
const lime=['#707c35','#9ea644','#bec657','#876d31','#667f40'];
const crown=['#556937','#7c8c39','#7e8e51','#9d9b48'];
const palettes=b=>b?peatRag:rootLoam;
const dims=(a,k)=>[...a,k];
const noShadow='#fff5db';
const east=[1,0,0];

function flakes(p,bog,position,unitSize,r,thin=false){
  const palette=bog?lime:crown;
  const n=thin?3:6;
  for(let i=0;i<n;i++){
    const v=add(position,radial(i*2.31,r(.12,.74)*unitSize,r(-.24,.19)*unitSize));
    const s=r(.38,.75)*unitSize;
    clod(p,v,[s,s*r(.46,.89),s*.77],pick(r,palette),r,{n:5,profile:[[-1,.64],[.47,1],[1,.43]]});
  }
}
function filament(p,base,r,length,thickness,bog,dx){
  const z=r(-.011,.009),w=r(-.041,.041),c=bog?pick(r,['#1b1825','#312431','#714938','#502e2a','#292029']):pick(r,['#512e2c','#885236','#9e6940']);
  const curve=[[...base,thickness],[...add(base,[dx*.39,-length*.37,z]),thickness*.72],
    [...add(base,[w,-length*.74,-.002]),thickness*.42],[...add(base,[dx,-length,z*.41]),thickness*.114]];
  tube(p,curve,c,{n:3,cap:false});
}
function archSection(p,bog,r,variant) {
  const n=20;
  const field=range(n+1,i=>{
    const x=.5-i/n,k=i/n,s=clamp(Math.min(k,1-k)*6),m=clamp(1-Math.abs(x)*2.64);
    const hollow=Math.sqrt(m);
    const sig=(v)=>.5+v*s;
    const lip=-.141+.019*Math.sin(i*1.47);
    const mouth=bog?-.279+.035*Math.sin(1.16*i):-.515+.284*hollow+.012*Math.cos(i);
    // 剖面最深处可达界面以内 0.36 格，隐在悬根后的暗壁不通向别格。
    return [[x,0,.5],[x,-.049-r(.001,.021),sig(-.051)],[x,lip,sig(-.088-r(.004,.015))],
      [x,mouth,sig(-.095-.026*hollow)],[x,mouth-.037,sig(-.125-.226*hollow)],
      [x,-.586,sig(-.101-.26*hollow)],[x,-.624-r(.001,.023),sig(-.025-r(.021,.055))],[x,-.72,.5]];
  });
  const shades=bog?['#bbbd81','#c5ce85','#777280','#998183','#5f5566','#514554','#78666d','#7a6464']:
    ['#ffedc5','#fbddb8','#c8aba0','#b9a295','#736366','#544552','#ad8c88','#897876'];
  for(let i=0;i<n;i++){
    for(let j=1;j<field[i].length;j++){
      const a=field[i][j-1],b=field[i+1][j-1],c=field[i+1][j],d=field[i][j];
      const uv=pt=>[(.5-pt[0])*.5+variant*.12,.99+pt[1]];
      p.quad(a,b,c,d,[shades[j-1],shades[j-1],shades[j],shades[j]],soil(bog),[a,b,c,d].map(uv));
    }
  }
  if(!bog){
    for(const side of [-1,1]){
      for(let j=0;j<6;j++){
        const x=side*r(.279,.363),y=r(-.592,-.25),z=r(.405,.437),k=r(.045,.08);
        clod(p,[x,y,z],[k,k*.88,.04],pick(r,rootLoam),r,{n:6,mat:'chalk'});
      }
      const loop=[[-.405,-.67,.403,.037],[-.386,-.448,.428,.048],[-.317,-.317,.422,.07],
        [-.212,-.226,.422,.056],[-.063,-.155,.411,.062],[.177,-.126,.423,.049],[.29,-.035,.396,.039]];
      tube(p,loop.map(([x,y,z,w])=>[x*side,y,z+(side>0?-.023:.005),w]),'#dbb394',
        {n:8,mat:'oak.bark',u:.245,v:1,off:r(),base:false,tip:'oak.end'});
      tube(p,[[.40*side,-.195,.421,.027],[.291*side,-.301,.436,.036],[.266*side,-.461,.408,.026],
        [.327*side,-.587,.411,.014],[.242*side,-.63,.408,.006]],'#e4b488',
        {n:6,mat:'oak.bark',u:.14,off:r()});
    }
    for(const [x,y,s] of [[-.367,-.252,.066],[-.401,-.298,.04],[.316,-.392,.069]]){
      fan(p,[x,y,.415],.21,s,r);
    }
    for(let i=0;i<12;i++){
      const x=r(-.216,.216);
      filament(p,[x,-.163,.415],r,r(.076,.254),r(.004,.011),false,r(-.03,.03));
    }
  }else{
    // 泥炭的浮毯有两道被压低的泥缝。细丝倒悬，内层冷黑。
    for(let j=0;j<3;j++){
      const path=range(12,i=>{
        const x=-.432+.864*i/11;
        const y=-.174-j*.153-.056*Math.cos(x*5.2)+r(-.026,.018);
        return [x,y,.397-j*.051+.072*Math.abs(x),r(.038,.058),.033];
      });
      tube(p,path,['#604039','#493136','#332534'][j],{n:6,mat:'bog.bank',u:.27,axis:[0,1,0]});
    }
    for(let i=0;i<21;i++) {
      const x=r(-.442,.442),y=r(-.271,-.164),w=r(.036,.073),d=r(.068,.161);
      clod(p,[x,y,.418],[w,d,.041],pick(r,peatRag),r,{n:5,profile:[[-1,.27],[-.04,.86],[.6,1],[1,.77]]});
      for(let j=0;j<3;j++){
        const pos=[x+r(-.016,.016),y,.461];
        filament(p,pos,r,r(.096,.311),r(.004,.012),true,r(-.036,.036));
      }
    }
  }
  for(let i=0;i<14;i++){
    const x=-.435+.87*(i+.4)/14,y=r(-.68,-.635),s=r(.032,.062);
    clod(p,[x,y,.422],[s*1.06,.571*s,s*.66],pick(r,palettes(bog)),r,{n:5});
    if(i%3===0||(bog&&i%5!==1))flakes(p,bog,[x+.015*Math.cos(i),bog?-.059-.017*Math.cos(i*1.35):-.064,.449],bog?.033:.031,r,true);
  }
}
const perimeter=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
const atY=(xz,y)=>[xz[0],y,xz[1]];
// 满格地基的安装面四边保留直线，在其下凿出侧壁并嵌入根段。
function fullShell(bog,open,variant,faces) {
  const r=rand(529+variant*341+(bog?67:0));
  return (p,_,yAt,depth,ramp=false)=>{
    const base=perimeter.map(([x,z])=>[x,yAt(x,z),z]);
    for(let i=0;i<4;i++){
      const a=base[i],b=base[(i+1)%4];
      if(ramp&&i%2)continue;
      if(i===2&&open){archSection(p,bog,r,variant);continue;}
      if(!faces.includes(directions[i])){
        wallPanel(p,a,b,depth,bog);continue;
      }
      const normal=radial((2-i)*Math.PI/2);
      const point=(t,y,d=0)=>add(offset(at(a,b,t),normal,d),[0,-y,0]);
      const n=7;
      const rows=range(n+1,j=>{
        const t=j/n,d=j===0||j===n?0:1;
        return [[0,0],[.116,-.014],[.218+r(0,.066),-.052],[.67,-.075],[.883,-.024],[1,0]].map(
          ([v,w])=>point(t,v*depth,w*d));
      });
      for(let j=0;j<n;j++)for(let k=1;k<6;k++){
        const a1=rows[j][k-1],b1=rows[j+1][k-1],c1=rows[j+1][k],d1=rows[j][k];
        const uv=([x,y,z])=>[(i%2?z:x)*.5+.5,.984+y-yAt(x,z)];
        const c=bog?'#c6b4a3':'#fbe1cc';
        p.quad(a1,b1,c1,d1,k===3?[c,c,'#b39992','#b39992']:c,soil(bog),[a1,b1,c1,d1].map(uv));
      }
      if(!bog){
        const path=range(7,j=>[...point(.137+j*.119,.24+j*.039+.036*Math.sin(j*1.28),-.049),
          .028+.008*Math.sin(j)]);
        tube(p,path,'#e6c5aa',{mat:'oak.bark',n:6,u:.14,tip:'oak.end',off:r()});
        for(let j=1;j<6;j+=2){
          const t=.137+j*.119,side=r(-.07,.09);
          tube(p,[dims(path[j].slice(0,3),.018),dims(point(t+side,.337+.025*j,-.041),.015),
            dims(point(t-side*.41,r(.471,.59),-.046),.008),dims(point(t-.069,.592,-.066),.003)],'#97613e',{n:4,cap:false});
          if(j===3||j===5)clod(p,point(t-.114,.24+j*.034,-.073),[.068,.072,.067],
            pick(r,rootLoam),r,{n:5,rough:.066});
        }
        tube(p,[dims(point(.19,.49,-.047),.012),dims(point(.28,.403,-.023),.018),
          dims(point(.47,.398,-.031),.024),dims(point(.65,.323,-.051),.014),
          dims(point(.74,.169,-.049),.009)],'#bf9274',{mat:'oak.bark',n:5,u:.095});
      }else{
        for(let j=0;j<6;j++){
          const t=r(.13,.85),h=r(.131,.225);
          clod(p,point(t,h,-.056),[.046,r(.072,.143),.044],pick(r,peatRag),r,{n:5,rough:.09});
          for(let k=0;k<3;k++){
            const s=t+r(-.044,.041),d=r(-.04,.045);
            tube(p,[dims(point(s,h,-.038),.013),dims(point(s+d,h+.09,-.025),.011),
              dims(point(s-d*.28,h+.136,-.022),.006),dims(point(s+d,r(.392,.501),-.042),.002)],
              pick(r,peatRag),{n:3,cap:false});
          }
        }
        for(let j=1;j<6;j++)flakes(p,true,point(j/6,.072,-.039),.028,r,true);
      }
    }
    if(!ramp)p.face(soil(bog),base.map(([x,y,z])=>[x,y-depth,z]),'#65535d');
  };
}
export function foundation(n,bog,{variant=0,scatter=true,faces='NESW'}={}) {
  const node=(bog?'GEO_13A_':'GEO_03A_')+n;
  if(n===4){
    const g=group(node),y=()=>0;
    const part=litter(g,bog,bog?'reed':'duff',variant,y,true);
    const q=new Pen(),r=rand(833+variant*111);
    if(!bog){
      const o=[-.312,.021,.241];
      tube(q,[[...o,.019],[-.174,.018,.312,.014],[-.092,.009,.363,.009]],'#c9a17f',
        {mat:'oak.bark',n:5,tip:'oak.end',u:.069});
      tube(q,[[-.191,.016,.308,.009],[-.109,.006,.286,.005]],'#955e38',{n:4,cap:false});
    }
    if(bog){
      // 泥炭地的低莎草与熟褐色穗，单独附在细碎层。不承担路障。
      for(const s of [-1,1]){
        const a=variant*.844+(s===1?1.12:4.21);
        const x=.343*s,z=.307*(variant%2?s:-s);
        tuft(q,[x,0,z],.131,r,true,8);
        for(let j=0;j<3;j++){
          const o=add([x,0,z],radial(a+j*2.39,r(.008,.031)));
          const h=r(.141,.216),stem=add(o,radial(a+j*2.391,r(.022,.064),h));
          tube(q,[[...o,.0045],[...add(at(o,stem,.56),[.009,0,-.003]),.0039],[...stem,.0026]],'#b49b48',{n:3,cap:false});
          clod(q,stem,[.012,.034,.012],j===2?'#e6cf90':'#a56533',r,{n:5,profile:[[-1,.52],[-.44,1],[.53,.83],[1,.28]]});
        }
      }
    }else{
      for(const s of [-1,1]){
        const o=[s*.348,.022,s*.17];
        clod(q,o,[.022,.025,.046],'#855032',r,{n:6});
        for(let j=0;j<3;j++)for(const t of [-1,1]){
          const b=add(o,[0,.009,(j-1)*.025]);
          leaf(q,b,add(b,[.021*t,.017,.018]),.012,'#bc803e');
        }
      }
    }
    for(const [u,v,amount] of [[-.286,.237,8],[.301,-.286,13],[-.19,-.29,4],[.245,.23,5]]){
      for(let i=0;i<amount;i++){
        const a=r(0,TAU),d=r(.012,.133),x=u+Math.sin(a)*d,z=v+Math.cos(a)*d*.77,s=r(.024,.064);
        if(bog||i%3===0)leaf(q,[x,.006,z],[x+Math.cos(a)*s,.024,z-Math.sin(a)*s],s*.25,pick(r,bog?lime:['#a25427','#dac360','#cd8842']));
        else clod(q,[x,.009,z],[s*.426,.014,s*.32],pick(r,rootLoam),r,{n:5,profile:[[-.63,.87],[.28,1],[1,.54]]});
      }
    }
    q.attach(part,bog?'bog-fronds':'cones');
    // 可拆贴片本身落平，独立预览时不依赖厚地表遮住埋入部分。
    for(const mesh of part.children){
      const geo=mesh.geometry,v=geo.attributes.position;
      for(let i=0;i<v.count;i++)if(v.getY(i)<0)v.setY(i,0);
      geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
    }
    part.visible=scatter;
    tilePorts(g,{detail:true,bank:0,biome:bog?'peat':'forest'});
    g.userData.variant=variant;
    return g;
  }
  return fieldTile(node,n===3?'slope':'mat',bog,{variant,scatter,depth:.72,
    shell:fullShell(bog,n===2,variant,faces)});
}

// B 组。原向的直边向南，端点固定在 z = .30。凸角、凹角都是实体多边形。
function coastline(kind,r){
  if(kind===4){
    const arc=range(18,i=>{
      const a=i*TAU/18,d=r(.341,.406);
      return [d*Math.cos(a),d*Math.sin(a)];
    });
    return {arc:[...arc,arc[0]],closed:true,outline:arc,ports:[]};
  }
  if(kind===3){
    const arc=[[.5,.3],[.399,.274],[.308,.204],[.209,.106],[.113,.073],[.028,.102],
      [.016,.179],[.099,.248],[.203,.302],[.279,.385],[.3,.5]];
    return {arc,outline:[perimeter[0],perimeter[1],...arc,perimeter[3]],
      ports:[['N',-.5,.5],['E',-.5,.3],['S',-.5,.3],['W',-.5,.5]]};
  }
  if(kind===2){
    const arc=range(11,i=>{
      if(i===0)return [.3,-.5];
      if(i===10)return [-.5,.3];
      const a=i*Math.PI/20,rr=.80+r(-.031,.031);
      return [-.5+rr*Math.cos(a),-.5+rr*Math.sin(a)];
    });
    return {arc,outline:[perimeter[0],...arc],ports:[['N',-.5,.3],['W',-.5,.3]]};
  }
  const arc=range(11,i=>[.5-i/10,.3+(i===0||i===10?0:r(-.04,.027))]);
  return {arc,outline:[perimeter[0],perimeter[1],...arc],
    ports:[['N',-.5,.5],['E',-.5,.3],['W',-.5,.3]]};
}
function sideEnds(side,a,b) {
  const i=directions.indexOf(side),h=i%2,w=i<2?1:-1;
  const point=t=>h?[w*.5,0,t]:[t,0,-w*.5];
  return [point(a),point(b)];
}
function strokeBank(p,extras,arc,bog,depth,kind,r,closed) {
  const n=arc.length-1;
  const v=arc.map(([x,z])=>[x,0,z]);
  const norms=v.map((pt,i)=>{
    const a=v[i===0?closed?n-1:0:i-1],b=v[i===n?closed?1:n:i+1];
    return unit([b[2]-a[2],0,a[0]-b[0]]);
  });
  const lengths=[0];
  for(let i=0;i<n;i++)lengths.push(lengths[i]+len(sub(v[i+1],v[i])));
  const point=(t,y,w=0)=>{
    const i=clamp(Math.floor(t*n),0,n-1),k=t*n-i;
    return add(offset(at(v[i],v[i+1],k),unit(at(norms[i],norms[i+1],k)),w),[0,y,0]);
  };
  const walls=range(n+1,i=>{
    const inset=closed||i!==0&&i!==n?1:0;
    const ds=kind===3?.36:1;
    return [[0,0],[.084,.003],[.196,-.026],[.303,-.07],[.609,-.082],[.827,-.035],[1,0]].map(
      ([t,w],j)=>point(i/n,-depth*(t+(j===0||j===6?0:r(-.039,.037))),ds*inset*(w+(j===0||j===6?0:r(-.014,.013)))));
  });
  if(closed)walls[n]=walls[0];
  const scaleY=[1,.92,.87,.72,.58,.8,.67];
  for(let i=0;i<n;i++)for(let j=1;j<7;j++){
    const a=walls[i][j-1],b=walls[i+1][j-1],c=walls[i+1][j],d=walls[i][j];
    const uv=(pt,k)=>[lengths[k]*.5,.995+pt[1]],ink=t=>color(bog?'#f5eadf':'#fff1dc',scaleY[t]);
    p.quad(a,b,c,d,[ink(j-1),ink(j-1),ink(j),ink(j)],soil(bog),[uv(a,i),uv(b,i+1),uv(c,i+1),uv(d,i)]);
  }
  const short=kind===3,low=kind===5;
  const count=closed?3:short?1:kind===2?2:1;
  for(let i=0;i<count;i++) {
    const start=i/count,end=(i+1)/count;
    const pt=(t,h,d)=>point(lerp(start,end,t),-h*depth,d*(short?.49:1));
    if(!bog){
      // 沿断面伸展的大根和回钩的次根，中央留空气层。
      const twist=r(-.49,.68);
      const sweep=range(8,j=>{
        const t=.116+j*.108,k=1.5*t+i*1.38+twist;
        return [...pt(t,.392+.169*Math.cos(k*4)+.062*t,-.012-.019*Math.sin(k*4)),(short?.032:low?.029:.051)*(1.14-.55*t)];
      });
      tube(p,sweep,'#f0d8af',{mat:'oak.bark',n:7,u:.185,v:1.19,off:r(),base:'oak.end',tip:'oak.end'});
      for(let j=0;j<3;j++){
        const t=.2+j*.24;
        const q=pt(t+.07,.76,.008),e=pt(t-.027,.809,-.026);
        const l=[dims(sweep[1+j*2].slice(0,3),.027),dims(pt(t-.042,.562,.024),.023),dims(q,.018),dims(e,.007)];
        tube(p,l,'#e7bc94',{n:5,u:.118,mat:'oak.bark',cap:false});
        const b=pt(t+.061,.63,-.027);
        clod(p,b,[.054,depth*.132,.057],pick(r,rootLoam),r,{n:6});
      }
      if(!short&&!low&&twist<.42){
        const j=twist<0?4:3,tip=sweep[j];
        const m=norms[Math.round(n*lerp(start,end,.116+j*.108))];
        fan(p,offset(tip,m,.026),Math.atan2(m[0],m[2]),.065,r);
      }
    }else{
      for(let j=0;j<3;j++){
        tube(p,range(8,k=>[...pt(.114+.11*k,.29+j*.217+r(-.058,.061),-.019+r(-.034,.026)),
          depth*r(.041,.08),short?.018:.026]),pick(r,['#6a4a42','#3b2932','#864d38']),
          {n:5,mat:'bog.bank',u:.15,axis:[0,1,0]});
      }
      for(let j=0;j<8;j++){
        const t=r(.141,.858),y=r(.207,.38),s=r(.034,.061);
        clod(p,pt(t,y,-.006),[s,depth*r(.097,.196),s*.89],pick(r,peatRag),r,{n:5,profile:[[-1,.16],[-.22,.82],[.38,1],[1,.54]]});
        for(let k=0;k<3;k++) {
          const f=t+r(-.028,.028),d=r(-.041,.036);
          tube(p,[dims(pt(f,y,.022),.009),dims(pt(f+d,y+.116,.052),.006),
            dims(pt(f-.014,y+.224,.062),.004),dims(pt(f+.022,y+r(.293,.532),.026),.0016)],
            pick(r,peatRag),{n:3,cap:false});
        }
      }
    }
    for(let j=0;j<(bog?8:4);j++){
      const t=bog?.15+j*.10:.176+j*.2;
      const v=pt(t,.091+r(-.031,.032),-.012);
      flakes(p,bog,v,r(.032,.057)*(low?.68:1),r,true);
      if(j%3===1&&!short){
        const base=pt(t,0,-.041);
        tuft(extras,base,r(.081,.115),r,bog,7);
      }
    }
  }
  return {upper:v,lower:v.map(q=>add(q,[0,-depth,0])),normals:norms};
}

export function cut(n,bog,{variant=0,scatter=true}={}){
  const g=group((bog?'GEO_13B_':'GEO_03B_')+n),p=new Pen(),q=new Pen(),r=rand(4678+variant*911+113*n+(bog?91:0));
  const {arc,closed,outline,ports}=coastline(n,r),depth=n===5?.36:.72;
  const top=outline.map(pt=>atY(pt,0)),ink=soilPaint(bog,'mat',variant);
  const face=T.ShapeUtils.triangulateShape(outline.map(([x,z])=>new T.Vector2(x,z)),[]);
  for(const [a,b,c] of face){
    const pts=[top[a],top[c],top[b]];
    p.face(ink,pts,'#ffffff',pts.map(earthUV));
    p.face(soil(bog),pts.map(v=>add(v,[0,-depth,0])).reverse(),'#816d67');
  }
  const join=ports.map(([side,a,b])=>{
    const [v,w]=sideEnds(side,a,b),point=at(v,w,.5),normal=radial((2-directions.indexOf(side))*Math.PI*.5);
    wallPanel(p,v,w,depth,bog);
    anchor(g,'rim.'+side,point,normal).userData.profile=[0,0];
    return {edge:side,normal,point,line:[0,0],kind:'earth',span:[a,b]};
  });
  const cliff=strokeBank(p,q,arc,bog,depth,n,r,closed);
  const idx=Math.floor(cliff.upper.length/2);
  for(const key of ['upper','lower'])anchor(g,key,cliff[key][idx],cliff.normals[idx]);
  p.attach(g,'bank');
  if(n===3)tuft(q,[-.316,0,.302],.105,r,bog);
  q.attach(group('scatter',g),'fringe').visible=scatter;
  g.userData={kind:'edge',biome:bog?'peat':'forest',bank:depth,step:1,variant,
    footprint:[1,1],ports:join,cliff,outline,paint:ink,blocks:true};
  return g;
}
export function way(n,bog,options={}){
  const id=['path','verge','ascent','landing','fork'][n-1];
  return fieldTile((bog?'GEO_13C_':'GEO_03C_')+n,id,bog,{...options,
    shell:fullShell(bog,false,options.variant??0,options.faces??'S')});
}
