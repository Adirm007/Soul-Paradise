import * as T from '/three.module.js';
import {factory,sides,tau,arc,curve,radial} from './bench.mjs';
import {post,planks,tableFrame,pin,strap,apronGem,lip,spoked,moving,flatTray} from './joinery.mjs';
import {tongs} from './kiln.mjs';

// 铅条和玻片互相独立。板面在局部 XZ 上，由两面加侧壁构成。每块共享边只出一条铅槽。
function cutwork(s,cells,y,t,width) {
  const edges=new Map();
  s.layer('panes',[0,y,0],p=>{
    for(const [ink,...points] of cells){
      p.tile(ink,points,0,t);
      points.forEach((a,i)=>{
        const b=points[(i+1)%points.length];
        const key=[a,b].map(q=>q.map(n=>n.toFixed(5)).join('/')).sort().join('|');
        if(!edges.has(key))edges.set(key,[a,b]);
      });
    }
  });
  s.layer('lead',[0,y,0],p=>{
    for(const [[x1,z1],[x2,z2]] of edges.values()){
      const dx=x2-x1,dz=z2-z1;
      p.pose([(x1+x2)/2,0,(z1+z2)/2],[0,-Math.atan2(dz,dx),0],a=>{
        a.box('lead',0,0,0,Math.hypot(dx,dz)+width*.42,t+width*.45,width,0);
        a.box('pewter',0,t/2+width*.24,-width*.16,Math.hypot(dx,dz),width*.093,width*.28,0);
      });
    }
  });
}
// 七瓣内海花。指向缺一瓣的副轮，第七瓣使用反色的尖片。
function rose(s,r,t,rail,small=false) {
  const n=7,step=tau/n,cells=[];
  const point=(k,dist)=>[r*dist*Math.sin((k-.5)*step),r*dist*Math.cos((k-.5)*step)];
  const ring=dist=>Array.from({length:n},(_,j)=>point(j,dist));
  const core=ring(.183),rim=ring(1),waist=ring(.493);
  cells.push(['goldGlass',...core]);
  for(let i=0;i<n;i++){
    const j=(i+1)%n,a=core[i],b=core[j],u=waist[i],v=waist[j],w=rim[i],e=rim[j],
      bud=point(i+.5,.345),tip=point(i+.5,.848),o=point(i+.5,1);
    cells.push([i===6?'whiteGlass':'roseGlass',a,b,bud],
      ['goldGlass',a,u,bud],['goldGlass',b,v,bud],
      [i===6?'petalGlass':'seaGlass',u,tip,bud],['blueGlass',bud,tip,v],
      ['rubyGlass',u,w,tip],['roseGlass',v,e,tip],['whiteGlass',w,o,tip],['goldGlass',o,e,tip]);
  }
  cutwork(s,cells,0,t,rail);
  s.layer('bezel',[0,0,0],b=>{
    const h=t*.55+rail*.5;
    b.lathe(0,0,0,[[r-rail,-h,'lead'],[r+rail*1.57,-h,'old'],[r+rail*1.67,h*.61,'gold'],[r+rail*1.22,h,'brass'],[r-rail,h,'wrought'],[r-rail,-h]],14,{flat:true});
    for(const [i,[x,z]] of waist.entries()){
      b.cyl(i===6?'silver':'brass',x,h*.92,z,rail*1.11,rail*.51,8);
      if(!small)b.cyl('gold',x,h+rail*.21,z,rail*.59,rail*.29,7);
    }
    if(!small){
      for(const [x,z] of core)b.cyl('tin',x,h*.73,z,rail*.75,rail*.73,6);
    }
  });
}
function lancet(s,w,h,i){
  const a=w/2,b=h*.53,c=h*.78;
  const peak=[0,h],heel=[0,0],heart=[0,b*.69],neck=[0,b*1.07],left=[-a,b],right=[a,b],
  l=[-a*.78,c],r=[a*.78,c],tip=[0,h*.844],u=[-a,0],v=[a,0],
  p=[-a,b*.37],q=[a,b*.37];
  const colors=[['roseGlass','goldGlass','rubyGlass'],['seaGlass','blueGlass','goldGlass'],['blueGlass','petalGlass','whiteGlass']][i];
  const [A,B,C]=colors;
  cutwork(s,[[B,u,heel,p],[B,v,heel,q],[A,heel,heart,p],[A,heel,heart,q],
    [C,p,heart,left],[C,q,heart,right],[B,left,heart,neck],[B,right,heart,neck],
    [A,left,l,neck],[A,right,r,neck],[C,l,tip,neck],[C,r,tip,neck],
    [B,l,peak,tip],[B,r,peak,tip]],0,.022,.019);
  for(const z of [b*.69,b*1.07]){
    s.cyl('brass',0,.017,z,.028,.017,7);s.cyl('gold',0,.026,z,.012,.011,7);
  }
}

// KIL-22 · 工作面。芯层可拿走，不留下图案或光源。
export const KIL_22_1=factory('KIL_22_1',s=>{
  tableFrame(s,1.968,1.19,.876,{depth:.1,paint:'dark'});
  for(const k of sides){
    s.box('walnut',k*.743,.827,0,.474,.098,1.181,.009,2);
    for(const j of sides){
      s.box(j===1?'oak':'teak',k*(.743+j*.116),.88,0,.223,.022,1.159,.005,2);
      s.box('old',k*.915,.887,j*.524,.109,.024,.119,.008);
      s.cyl('gold',k*.915,.902,j*.524,.024,.016,8);
    }
    s.box('bark',0,.826,k*.544,1.061,.101,.095,.009);
    s.box('brass',0,.869,k*.526,1.07,.028,.04,.004);
    s.box('wrought',k*.523,.882,0,.042,.036,1.124);
    s.box('gold',k*.523,.9,0,.015,.004,1.123,0);
    s.box('iron',0,.805,k*.489,.13,.037,.14);
    s.box('iron',k*.476,.805,0,.12,.037,.125);
    for(const j of sides){
      const X=k*.51,Z=j*.52;
      s.tile('iron',[[X,Z],[X,j*.162],[k*.15,Z]],.813,.036);
      s.tile('brass',[[k*.492,j*.49],[k*.492,j*.306],[k*.31,j*.49]],.847,.027);
      s.cyl('old',k*.436,.864,j*.438,.031,.013,7);
    }
  }
  apronGem(s,0,.714,.529,.115,'celadon');
  s.layer('roundel',[0,.853,0],b=>rose(b,.483,.035,.018));
});

export const KIL_22_2=factory('KIL_22_2',s=>{
  for(const k of sides){
    const x=k*.872;
    s.box('dark',x,.065,0,.15,.13,.882,.012,2);
    s.box('teak',x,.613,-.246,.118,1.15,.125,.009,1);
    s.beam('walnut',[x,.087,.357],[x,.954,-.238],.087,.105,.007);
    s.box('old',x,1.151,-.246,.146,.104,.153,.011);
    s.box('brass',x,1.212,-.246,.162,.03,.171);
    s.box('iron',x,.092,.337,.175,.125,.06);
    s.box('dark',0,.21,k*.25,1.884,.164,.124,.012);
    strap(s,x,.197,k*.317,.095,.181);
  }
  s.box('walnut',0,.92,-.241,1.85,.148,.112);
  s.box('oak',0,.995,-.24,1.901,.042,.151);
  s.box('teak',0,.31,0,1.701,.066,.643,.008);
  for(const z of [-.182,-.107,.101,.181])s.box('bark',0,.378,z,1.758,.077,.038);
  // 两道独立支槽，前道放尖券拼纹，后道放磨砂坯片。
  for(const k of [-1,0,1]){
    s.layer('lancet'+(k+2),[k*.527,.343,.141],a=>lancet(a,.472,k===0?1.384:1.113,k+1),[-Math.PI/2,0,0]);
    s.layer('blank'+(k+2),[k*.527,.343,-.145],a=>{
      a.box(k===0?'quartz':'fog',0,.426,0,.473,.85,.021,.004);
    });
    for(const d of sides){
      const x=k*.527+d*.251;
      s.box('iron',x,.542,.153,.026,.419,.047);
      s.box('brass',x,.746,.153,.034,.031,.057);
    }
  }
  s.box('teak',0,.437,.241,1.827,.116,.074);
  for(const x of [-.792,-.262,.262,.792]){
    s.box('wrought',x,.411,.238,.069,.197,.133);
    pin(s,x,.458,.312,.018);
  }
  // Three 按包围球中心排透明层。让同排玻片共用取样轴，避免矮坯在斜后方先于高片绘制。
  // 放大球半径以完整覆盖实际顶点，仍按距离排序，不固定正反面的 renderOrder。
  s.group.updateMatrixWorld(true);
  s.group.traverse(m=>{
    if(!m.material?.transparent)return;
    const center=m.worldToLocal(new T.Vector3(0,.92,m.name==='glass'?.141:-.145));
    const p=m.geometry.attributes.position,v=new T.Vector3();
    let radius=0;
    for(let j=0;j<p.count;j++)radius=Math.max(radius,v.fromBufferAttribute(p,j).distanceTo(center));
    m.geometry.boundingSphere=new T.Sphere(center,radius+.0001);
  });
});

export const KIL_22_3=factory('KIL_22_3',s=>{
  for(const k of sides) {
    for(const j of sides){
      s.beam('walnut',[k*.645,.044,j*.413],[k*.523,.595,j*.305],.112,.123,.009);
      s.box('iron',k*.645,.038,j*.413,.151,.076,.153,.01);
    }
    s.box('teak',k*.553,.558,0,.134,.116,.955);
    s.box('bark',0,.543,k*.347,1.18,.135,.093);
    pin(s,k*.5,.547,.413);
  }
  s.box('oak',0,.274,0,1.222,.082,.116);
  for(const k of sides)s.box('dark',k*.595,.268,0,.075,.094,.775);
  planks(s,0,.705,0,1.602,1.004,.1,5,['walnut','oak','teak','oak']);
  for(const k of sides) {
    s.box('iron',k*.731,.714,0,.061,.027,1.001);
    s.box('old',0,.719,k*.456,1.42,.029,.052);
    for(let i=-6;i<=6;i++){
      s.cyl('brass',i*.101,.735,k*.457,.011,.009,7);
      s.box('gold',i*.101,.737,k*.447,.008,.007,i%2?.016:.034,.001);
    }
  }
  // 内外两道弧槽压出铅条，右端留出未定形直段。
  for(let j=0;j<3;j++){
    const z=(j-1)*.265;
    const pts=curve([[-.629,.74,z+.05],[-.399,.74,z-.072],[-.153,.74,z+.041],[.117,.74,z-.062],[.396,.74,z+.026],[.632,.74,z+.026]],22);
    s.tube('lead',pts,.024,6);
    s.tube('tin',pts.map(([x,y,z])=>[x,y+.022,z-.006]),.008,5);
    for(let i=1;i<22;i+=3) {
      const [x,,v]=pts[i],Z=v+(i%2===1?1:-1)*.048;
      s.cyl('wrought',x,.714,Z,.035,.018,8);
      s.cyl('brass',x,.761,Z,.022,.104,8);
      s.cyl('gold',x,.815,Z,.026,.012,8);
    }
  }
});

export const KIL_22_4=factory('KIL_22_4',s=>{
  tableFrame(s,1.586,.932,.854,{brace:false,paint:'bark'});
  planks(s,0,.854,0,1.611,.939,.098,4,['walnut','teak','walnut']);
  for(const k of sides){
    s.box('iron',.017,.876,k*.206,1.371,.051,.067,.006);
    s.box('tin',.017,.901,k*.206,1.364,.014,.027,.002);
    s.box('brass',k*.618,.885,0,.074,.071,.572,.006);
    for(const t of sides)s.cyl('old',k*.618,.923,t*.249,.021,.017,6);
  }
  s.box('wrought',.62,.956,0,.091,.138,.155,.014);
  function jaw(b,k) {
    b.box('iron',0,.025,0,.127,.083,.54,.01);
    b.box('steel',0,.099,0,.099,.14,.461,.009);
    b.box('sack',-k*.057,.072,0,.024,.131,.463,.006);
    for(const t of sides)b.cyl('gold',0,.173,t*.189,.022,.014,7);
  }
  s.pose([-.314,.902,0],null,b=>jaw(b,-1));
  moving(s,'jaw',[.121,.902,0],{channel:'clamp',axis:'x',start:.121,end:.436},b=>{
    jaw(b,1);
    b.rod('iron',[.02,.075,0],[.777,.075,0],.034,12);
    for(let j=0;j<16;j++)b.rod('pewter',[.088+j*.04,.075,0],[.101+j*.04,.075,0],.041,9,.036);
    moving(b,'feed',[.781,.075,0],{channel:'clamp',field:'rotation',axis:'x',start:0,end:tau*3.5},a=>{
      a.rod('brass',[-.054,0,0],[.056,0,0],.052,10);
      a.rod('steel',[0,0,-.144],[0,0,.144],.014);
      for(const k of sides)a.egg('walnut',0,0,k*.148,.029,.029,.045,8,5);
    });
  });
});

// KIL-23 · 手持件的支承面平放，轮缘可独立转动。
export const KIL_23_1=factory('KIL_23_1',s=>{
  s.pose([-.043,.059,0],[0,0,-Math.PI/2],a=>{
    a.lathe(0,0,0,[[0,-.324,'gold'],[.03,-.318,'brass'],[.043,-.291,'old'],
      [.048,-.268,'dark'],[.052,-.23,'walnut'],[.058,-.148,'teak'],[.051,-.087,'walnut'],
      [.034,.064,'dark'],[.035,.078,'brass'],[.037,.103,'old'],[.042,.147,'gold'],[.024,.167,'brass'],[0,.167]],14);
    for(const y of [-.25,-.231,.047,.062,.116])a.ring(y<0?'brass':'old',0,y,0,y<0?.051:y>.1?.04:.034,.0048,14,4);
    a.cyl('steel',0,.212,0,.021,.11,9);
  });
  s.box('old',.211,.058,0,.084,.08,.084,.009);
  for(const k of sides)s.box('brass',.282,.055,k*.029,.101,.069,.027,.008);
  s.rod('silver',[.314,.055,-.049],[.314,.055,.049],.017);
  moving(s,'wheel',[.314,.055,0],{field:'rotation',axis:'z',channel:'roll',start:0,end:tau},a=>{
    a.pose([0,0,0],[Math.PI/2,0,0],b=>{
      b.lathe(0,0,0,[[.0175,-.014,'wrought'],[.045,-.014,'edge'],[.055,0,'silver'],[.046,.014,'iron'],[.0175,.014],[.0175,-.014]],20);
    });
  });
});
export const KIL_23_2=factory('KIL_23_2',s=>tongs(s,true));
export const KIL_23_3=factory('KIL_23_3',s=>{
  s.box('dark',-.027,.031,0,.518,.062,.39,.008);
  s.box('tide',-.027,.081,0,.458,.04,.314,.01);
  for(const k of sides){
    s.box('celadon',-.027,.113,k*.141,.46,.069,.033,.007);
    s.box('tide',-.027+k*.214,.112,0,.031,.069,.273,.006);
    s.box('teak',-.027,.201,k*.169,.084,.307,.053,.007);
    s.box('iron',-.027,.35,k*.169,.091,.071,.066);
    s.box('brass',-.027,.391,k*.169,.101,.016,.073);
    s.beam('walnut',[-.211,.067,k*.172],[-.031,.262,k*.172],.044,.041);
    s.beam('walnut',[.15,.061,k*.172],[-.032,.256,k*.172],.041,.04);
    pin(s,-.027,.338,k*.202,.021,k);
  }
  s.layer('coolant',[-.027,.135,0],a=>a.box('rinse',0,-.004,0,.392,.009,.253,.001));
  moving(s,'grinder',[-.027,.341,0],{field:'rotation',axis:'z',channel:'turn',start:0,end:tau},a=>{
    a.pose([0,0,0],[Math.PI/2,0,0],b=>{
      b.lathe(0,0,0,[[0,-.049,'slate'],[.185,-.049,'stone'],[.209,-.043,'lime'],
        [.217,-.035,'grit'],[.217,.035,'lime'],[.208,.047,'stone'],[.184,.049,'granite'],[.094,.049,'stone'],[0,.049]],26);
      for(const j of sides){
        b.cyl('iron',0,j*.057,0,.073,.024,14);
        b.cyl('brass',0,j*.072,0,.053,.016,10);
        for(let i=0;i<4;i++)b.cyl('gold',.039*Math.sin(i*tau/4),j*.082,.039*Math.cos(i*tau/4),.008,.014,6);
      }
    });
    a.rod('iron',[0,0,-.207],[0,0,.249],.022,10);
    a.box('brass',.069,0,.235,.184,.039,.031,.008);
    a.rod('old',[.142,0,.232],[.142,0,.356],.017,8);
    a.rod('walnut',[.142,0,.263],[.142,0,.37],.028,9,.025);
    a.rod('gold',[.142,0,.366],[.142,0,.38],.022,8);
  });
});
export const KIL_23_4=factory('KIL_23_4',s=>{
  s.pose([-.026,.047,0],[0,0,-Math.PI/2],b=>{
    b.lathe(0,0,0,[[0,-.253,'old'],[.039,-.253,'walnut'],[.047,-.209],[.042,-.126,'oak'],
      [.036,.058,'teak'],[.044,.137,'walnut'],[.041,.184,'old'],[.045,.19,'brass'],[.041,.211,'bone'],[0,.211]],12);
    for(const y of [-.202,-.187,.168,.183])b.ring('old',0,y,0,y<0?.046:.043,.0045,12,4);
    b.cyl('milk',0,-.287,0,.021,.092,9,.032);
    b.egg('bone',0,-.335,0,.024,.031,.024,9,5);
  });
  s.tile('bone',[[.181,-.032],[.273,-.067],[.365,-.058],[.331,.043],[.276,.074],[.181,.036]],.043,.067);
  s.tile('milk',[[.198,-.028],[.284,-.057],[.359,-.052],[.325,.037],[.281,.063],[.198,.028]],.079,.01);
  for(const k of sides){
    s.rod('honey',[.26,.086,k*.016],[.336,.086,k*.018],.004,5);
  }
});

// KIL-24 · 光芯、铅槽、整花与磨砂坯独立取放。
export const KIL_24_1=factory('KIL_24_1',s=>{
  flatTray(s,.802,.538);
  for(const z of sides)s.box('bark',0,.088,z*.252,.786,.097,.037);
  for(const x of [-.382,-.13,.13,.382])s.box('oak',x,.082,0,.026,.112,.486);
  s.box('teak',0,.086,0,.766,.1,.021);
  for(let j=0;j<6;j++){
    const x=(j%3-1)*.251,z=(Math.floor(j/3)-.5)*.237,p=['blueGlass','goldGlass','roseGlass','seaGlass','petalGlass','whiteGlass'][j];
    s.layer('cuts'+(j+1),[x,.034,z],a=>{
      a.box('indigo',0,.018,0,.209,.036,.2);
      for(let i=0;i<3;i++){
        const h=.046+i*.021;
        a.pose([0,h,0],[0,(i-1)*.096,0],b=>{
          b.tile(p,[[-.091,-.091],[.088,-.091],[-.091,.075]],0,.018);
          b.tile(p,[[.088,-.068],[.089,.086],[-.08,.086]],0,.018);
        });
      }
    });
  }
  for(const k of sides)s.box('brass',k*.253,.078,.268,.072,.065,.013);
});
export const KIL_24_2=factory('KIL_24_2',s=>{
  // 卷成盘的 H 形铅槽。上下唇之间保留凹线，外尾延伸到取放面。
  const points=[];
  const total=4.22;
  for(let i=0;i<=96;i++){
    const u=total*i/96;
    points.push(radial(.066+.044*u,tau*u+.172,.042));
  }
  const end=points.at(-1);
  points.push([end[0]-.021,.042,end[2]-.121],[end[0]+.031,.042,end[2]-.239]);
  s.tube('lead',points,.013,5);
  for(const j of sides)s.tube('pewter',points.map(([x,y,z])=>[x,y+j*.023,z]),.019,6);
  s.tube('tin',points.map(([x,y,z])=>[x,y+.039,z]),.0043,4);
  for(const a of [-.68,2.44]){
    s.pose([0,0,0],[0,a,0],b=>{
      b.box('sack',0,.091,.159,.038,.014,.252,.004);
      b.box('rope',0,.043,.282,.039,.106,.017,.004);
      b.box('rope',0,.043,.04,.039,.106,.017,.004);
      b.box('sack',0,-.005,.159,.038,.01,.252,.003);
      b.box('old',0,.099,.183,.054,.012,.042);
    });
  }
});
export const KIL_24_3=factory('KIL_24_3',s=>rose(s,.334,.025,.012,true));
export const KIL_24_4=factory('KIL_24_4',s=>{
  for(const i of [0,1,2]){
    s.layer('sheet'+(i+1),[0,.022+i*.046,0],b=>{
      b.box(['fog','quartz','silverGlass'][i],0,0,0,.427,.044,.427,.006);
      for(const k of sides){
        b.box('quartz',k*.212,0,0,.007,.043,.413,.002);
        b.box('quartz',0,0,k*.212,.413,.043,.007,.002);
      }
    },[0,(i-1)*.171,0]);
  }
});
