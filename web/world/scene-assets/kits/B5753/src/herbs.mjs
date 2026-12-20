import {TAU,range,rand,clamp,lerp} from './pixel.mjs';
import {Pen,group,port,add,sub,scale,unit,cross,dot,at,offset,radial,up,color,lerpColor,plusY,rail,leaf,pick,clod,capsule} from './builder.mjs';
import {O,X,Z,pi,stalk,span,curved,blade,spear,saw,whorl,plume,pinHead} from './botany.mjs';

// 两种林下植株。孢子位于羽片几何背面，沿下表面略微错开。
function fern({p,f,r,a,young,thin,dry,far}){
  const fans=young?3:thin?4:6;
  for(let j=0;j<fans;j++){
    const dir=a+j*TAU/fans+r(-.17,.17),l=r(.275,.396),h=r(.29,.491),v=radial(dir+pi*.5);
    const pt=t=>span(O,dir,l*(.3*t+.7*t*t),h*(1.96*t-1.48*t*t));
    const count=far?4:young?4:6;
    stalk(p,range(7,i=>pt(i/6)),.009,'#97a947',.24,4);
    for(let i=0;i<count;i++)for(const sign of [-1,1]){
      const t=.152+.687*i/count+(sign>0?.035:0),w=l*(.054+.195*Math.sin(pi*(t+.081)));
      const b=pt(t),tip=offset(plusY(pt(t+.118),r(.008,.044)),v,w*sign);
      const c=color(pick(r,['#96b850','#669849','#76a947','#8da649']),.65+.58*t);
      const dir=unit(sub(tip,b)),lat=unit(cross(dir,up)),width=(far?.019:.0145)*(.53+.63*Math.sin(pi*t));
      const q=at(b,tip,.42),k=plusY(q,width*.24);
      for(const e of [-1,1]){
        const d=offset(q,lat,e*width);
        p.quad(b,d,tip,k,[color(c,.46),color(c,.87),color(c,1.4),c],'leaf',[[.5,0],[e<0?0:1,.49],[.5,1],[.5,.45]]);
        if(!young&&!far&&i%2===1){
          const o=plusY(at(at(d,k,.48),tip,.14),-.0013);
          const s=width*.205;
          f.tri(offset(o,lat,s),offset(o,dir,s*1.3),offset(offset(o,lat,-s),dir,-s*.6),'#c27931');
        }
      }
    }
    leaf(p,pt(.83),span(pt(1),dir,.035,-.009),.019,'#a6c958',up,.44,'leaf');
  }
  for(let i=0;i<(young?2:1);i++){
    const axis=a+i*2.37,d=.048,h=i?.298:.397;
    const q=[O,span(O,axis,-.023,h*.44),span(O,axis,-d,h*.83)];
    for(let j=0;j<=17;j++){
      const s=j/17,t=pi*(1-2.67*s),scl=(1-s*.855)*d;
      q.push(span(O,axis,scl*Math.cos(t),h+scl*Math.sin(t)));
    }
    stalk(p,q,.0094,dry?'#b68943':'#b5c558',.48,5);
    for(let n=4;n<11;n+=2)leaf(p,q[n],span(q[n],axis+1.1,.022,.02),.008,'#c1c562');
  }
}
function grass({p,f,r,a,thin,young,dry,far}){
  const count=far?9:thin?13:young?12:19;
  for(let i=0;i<count;i++){
    const t=a+2.39996*i,d=radial(t,r(.005,.059)),inward=i%4===0;
    const h=inward?r(.303,.414):r(.114,.34);
    spear(p,d,t,r(.009,.017),inward?r(.043,.098):r(.104,.246),h,-h*r(.094,.7),
      pick(r,['#d2b95e','#a1ae57','#758543','#94a451','#b8af53']),r(-.41,.51),.486);
  }
  if(young)return;
  const wind=pi*.53;
  for(let j=0;j<(thin?2:4);j++){
    const b=radial(a+j*1.96,r(.011,.053)),tip=span(b,wind,r(.071,.169),r(.315,.488));
    stalk(p,[b,span(b,wind,.021,.193),tip],.0048,'#bb9f53',.59);
    plume(f,tip,radial(wind,r(.088,.13),r(.071,.117)),.028,far?7:14,r,pick(r,['#ecd487','#fff1b4','#e8b65b']),.625);
    for(let j=0;j<3;j++){
      const q=span(tip,wind,.062,.073);
      f.tri(plusY(q,.004),q,span(q,wind+.15*j,.074,.03+j*.018),'#efdaab');
    }
  }
}
// 湿地用窄叶，根部另加深。鸢尾以两列叶鞘托起上举的旗瓣和反卷的垂瓣。
function iris({p,f,r,a,young,thin,dry}){
  for(let i=0;i<(thin?7:10);i++){
    const j=~~(i/2),s=i%2?1:-1,dir=a+(s<0?pi:0)+r(-.142,.142),b=span(O,dir,.011*j,0);
    spear(p,b,dir,r(.018,.031),.054+.055*j,.616-.081*j+r(-.047,.04),i<3?.065:-.041*j,
      pick(r,['#648d5c','#77a15c','#83af75','#519071']),r(-.31,.31));
  }
  if(young)return;
  const end=span(O,a,-.044,.706);
  stalk(p,[O,span(O,a,.039,.314),span(O,a,.026,.547),end],.012,'#83a161',.69);
  const off=span(O,a,.101,.608);
  stalk(p,[span(O,a,.028,.468),off],.0088,'#7e9c63');
  capsule(f,plusY(off,.031),[.019,.057,.019],dry?'#896745':'#6c62ae',r,{mat:'petal'});
  for(let j=0;j<3;j++){
    const t=a+TAU*j/3;
    leaf(p,plusY(end,-.074),span(end,t,.029,.022),.022,'#83a14e',up,.35,'leaf');
    if(dry)continue;
    const pt=(d,y)=>span(end,t,d,y);
    const c=pick(r,['#7771e6','#9292ff','#9776de']);
    blade(f,[end,pt(.043,.036),pt(.102,.023),pt(.117,-.034),pt(.094,-.066)],
      [.009,.031,.055,.055,0],t,c,{mat:'petal',fold:-.22,twist:.22,tones:['#f7deb0','#f9dc9e','#ada2ff',c,'#6546ae']});
    blade(f,[pt(.012,.014),pt(.044,.049),pt(.078,.043)],[.003,.012,0],t,'#ffd169',{mat:'petal'});
    const q=(d,y)=>span(end,t+pi/3,d,y);
    blade(f,[end,q(.032,.044),q(.064,.102),q(.052,.137),q(.027,.152)],
      [.008,.026,.043,.024,0],t+pi/3,'#c9b5ff',{mat:'petal',twist:-.28,fold:.47});
  }
  if(!dry)pinHead(f,plusY(end,.036),.022,r,'#ffbc5e');
}
function rush({p,f,r,a,young,thin,dry,pressed,far,rank}){
  for(let i=0;i<(thin?7:11);i++){
    const dir=a+i*2.399,h=r(.327,.685);
    spear(p,radial(dir,.032),dir,r(.012,.022),r(.051,.193),h,i%3===0?-.25*h:r(.036,.147),
      pick(r,['#638c63','#77904e','#91a858','#8da459']),r(-.23,.19));
  }
  for(let i=0;i<3;i++){
    const q=radial(a+i*2.38,.022);
    rail(p,[q,plusY(q,.151)],[.017,.011],'#484535','chalk',5);
  }
  if(young)return;
  const broken=dry||pressed||rank%3===2;
  for(let j=0;j<(thin?1:2);j++){
    const dir=a+pi*j,b=radial(dir,.045),o=span(b,dir,.036,.643+j*.129),l=broken&&j===0?.131:.204;
    rail(p,[b,plusY(b,.16),o,plusY(o,l+.052)],[.011,.009,.007,.0037],'#8c823e','chalk',5,
      {ringTint:['#34282d','#625333','#b49e66','#e1c584']});
    whorl(f,o,[[.017,0,'#63432d'],[.031,.022,'#764532'],[.033,l-.021,'#a05931'],[.024,l,'#bb7239']],
      'husk',8);
    if(broken&&j===0)for(let i=0;i<7;i++){
      const q=plusY(o,l-.005),pt=span(q,i*2.4,r(.018,.051),r(.011,.052));
      leaf(f,q,pt,.012,'#f8e7bc',up,.18,'petal');
      if(!far)pinHead(f,pt,.009,r,'#f4eac7');
    }
  }
}
function reed({p,f,r,a,young,dry,thin,far}){
  const count=young?2:thin?2:3;
  for(let j=0;j<count;j++){
    const dir=a+j*2.4,b=radial(dir,r(.016,.086)),h=r(.624,.963)*(j===1?.78:1);
    const pos=t=>span(b,dir,.135*t*t,h*t),m=range(6,i=>pos(i/5));
    rail(p,m,[.012,.011,.01,.009,.008,.0064],'#bdab64','chalk',6,{cap:false,ringTint:['#594d33','#827944','#8b8d43','#ab9855','#bfad69','#d4b862']});
    for(let n=1;n<5;n++){
      const o=m[n],angle=dir+(n%2?pi:0);
      rail(p,[plusY(o,-.012),o,plusY(o,.011)],[.012,.014,.011],'#7a663d','husk',5,{base:false});
      if(n===1)continue;
      const stretch=r(.133,.23);
      spear(p,o,angle,.021,stretch,r(.052,.132),r(-.084,-.018),pick(r,['#9a9c54','#839e59','#aaa246']),.17);
    }
    if(young||dry&&j===0){
      whorl(p,m[5],[[.009,0,'#b5a265'],[.011,.024,'#d6bd80'],[.006,.024,'#60432a'],[.006,.009,'#382d27']],'husk',7,undefined,'none');
      continue;
    }
    const tip=span(m[5],1.39,.094,.147);
    stalk(p,[m[5],tip],.0056,'#b79a61');
    for(let k=0;k<(far?4:8);k++){
      const t=k/(far?4:8),q=at(m[5],tip,t),u=1-t*.6;
      plume(f,q,radial(k*2.4,.044*u,.113*u),.024*u,far?5:9,r,k%2?'#e5c8a9':'#ba8a78');
    }
  }
}

// 睡莲的零面是水面。根须向下，不随岸坡掀起叶面。
function pad(p,o,t,radius,r,far){
  const n=far?13:23,angle=i=>t+.178+(TAU-.356)*i/n;
  const ring=(i,s,low=false)=>{
    const a=angle(i),d=radius*s*(1+.041*Math.sin(7*a)+.038*Math.sin(12*a));
    return span(o,a,d,Math.max(0,s-.72)*radius*(.21+.17*Math.sin(5*a))+.014*radius*s*Math.sin(a*9)-(low?.008:0));
  };
  const low=plusY(o,-.008),top=pick(r,['#70a365','#60935d','#759c53']);
  for(let i=0;i<n;i++){
    const j=i+1,q=ring(i,.72),u=ring(j,.72),s=ring(i,1),b=ring(j,1),k=ring(i,1,true),l=ring(j,1,true);
    p.tri(o,q,u,['#a1a650',top,color(top,.88)],'leaf',[[.49,0],[.1,.73],[.89,.73]]);
    p.quad(q,s,b,u,[top,'#a6b664','#94a55e',top],'leaf',[[.11,.73],[.11,1],[.9,1],[.9,.73]]);
    p.quad(s,k,l,b,'#a0954e');
    const q0=plusY(q,-.008),u0=plusY(u,-.008);
    p.tri(low,u0,q0,i%2?'#714759':'#845054','leaf');
    p.quad(u0,l,k,q0,'#904b50','leaf');
    if(i%2===0){
      const x=plusY(at(o,q,.81),.0014),c=radial(angle(i)+pi*.5,.0022);
      p.tri(offset(plusY(o,.0017),c,.71),x,offset(plusY(o,.0016),c,-.71),'#adbf60');
    }
  }
  for(const i of [0,n]){
    const m=ring(i,.72);
    p.quad(o,low,plusY(m,-.008),m,'#95604d');
    p.quad(m,plusY(m,-.008),ring(i,1,true),ring(i,1),'#95604d');
  }
}
function lily({p,f,r,a,young,thin,far,dry}){
  const bottom=[0,-.31,0],count=young||thin?1:2;
  for(let j=0;j<count;j++){
    const o=span(O,a+pi*j,j?.158:.125,.014+j*.009),m=at(bottom,o,.55);
    rail(p,[bottom,offset(m,X,.025),o],[.008,.009,.011],'#754045','chalk',5);
    pad(p,o,a+pi*j+pi*.71,j?.121:.154,r,far);
  }
  if(young)return;
  const b=span(O,a-1.68,.104,.066);
  rail(p,[bottom,plusY(bottom,.153),b],[.011,.009,.013],'#657d43','chalk',6);
  const stands=thin?[8,6]:[10,8,6];
  stands.forEach((n,j)=>{
    for(let i=0;i<n;i++){
      const t=TAU*i/n+.435*j+a,s=.114-j*.023,y=.063+j*.026,q=(x,h)=>span(b,t,s*x,y*h);
      blade(f,[b,q(.37,.18),q(.8,.59),q(1,1)],[.005,.027-j*.003,.021-j*.002,0],t,'#ffebea',
        {mat:'petal',fold:.48,tones:['#c37658','#fff5cc',j?'#fff7eb':'#f6d3e0',j?'#fffdf0':'#be7fa0']});
    }
  });
  pinHead(f,plusY(b,.048),.028,r,'#ffbe42');
  for(let i=0;i<9&&!far;i++)leaf(f,b,span(b,i*2.399,.027,.083),.007,'#ffd15e');
}

export const forms={1:fern,2:grass,9:iris,10:rush,11:reed,12:lily,5:sorrel,6:berries,7:briar,8:bell,13:moss,17:bracket,18:mushroom};

// 酸浆的三出叶与带五条纵肋的薄荚。根旁保留低叶，不把果梗实心加粗。
function sorrel({p,f,r,a,young,thin,dry,far}){
  for(let j=0;j<(thin?4:6);j++){
    const dir=a+j*2.399,base=span(O,dir,r(.083,.197),r(.091,.201));
    stalk(p,[O,plusY(at(O,base,.56),.041),base],.005,'#85833d');
    for(let i=0;i<3;i++){
      const t=dir+i*TAU/3,col=pick(r,['#67954e','#87ab47','#80a040','#97b357']);
      const l=r(.086,.123),v=radial(t+pi*.5);
      const o=span(base,t,l*.67,l*.106),tip=span(base,t,l*.87,l*.171);
      for(const s of [-1,1]){
        const q=offset(span(base,t,l*.54,l*.266),v,s*l*.422),u=offset(span(base,t,l*.907,l*.18),v,s*.347*l);
        const t2=offset(span(base,t,l,l*.24),v,s*.209*l);
        p.quad(base,q,u,o,[color(col,.49),col,col,color(col,1.24)],'leaf',[[.5,0],[s<0?0:1,.46],[s<0?0:1,.82],[.5,.64]]);
        p.quad(o,u,t2,tip,[col,color(col,1.24),color(col,1.36),col],'leaf',[[.5,.57],[.88,.81],[.79,1],[.5,1]]);
      }
    }
  }
  if(young)return;
  for(let j=0;j<(thin?1:2);j++){
    const d=a+.819+pi*j,b=span(O,d,.062,.326+j*.063),h=span(b,d,.071,-.029);
    stalk(p,[O,span(O,d,.015,.241),b,span(b,d,.043,.018),h],.0058,'#ad7944',.53);
    const col=j?'#f09a37':'#dc562d';
    whorl(f,h,[[.004,-.139,'#79363a'],[.046,-.095,'#c14426'],[.063,-.04,col],
      [.046,-.009,'#ffac40'],[.011,0,'#a76f2e']],'fruit',10,
      t=>[.93+.143*Math.cos(t*5),0]);
    for(let k=0;k<5;k++){
      const t=k*TAU/5;
      const path=[span(h,t,.01,0),span(h,t,.05,-.009),span(h,t,.069,-.04),span(h,t,.051,-.095),span(h,t,.002,-.139)];
      blade(f,path,[.002,.004,.003,.002,0],t,'#ffd071',{mat:'petal',fold:.12});
      leaf(f,h,span(h,t,.028,.021),.009,'#98a14e');
    }
  }
}
function berries({p,f,r,a,young,thin,dry,far}){
  const count=young?3:thin?4:7;
  for(let j=0;j<count;j++){
    const dir=a+j*TAU/count,l=r(.22,.308),h=r(.33,.508),stem=t=>span(O,dir,l*(1-(1-t)**2.1),h*t);
    stalk(p,range(6,i=>stem(i/5)),.014,'#855543',.42,5);
    for(let i=2;i<=5;i++){
      const o=stem(i/5),d=dir+(i%2===0?1:-1)*1.28,branch=span(o,d,r(.056,.099),.046);
      stalk(p,[o,branch],.0039,'#605539');
      saw(p,o,span(branch,d,.055,.014),.046,pick(r,['#568657','#598655','#699350','#93a440']),r,far?2:3);
      saw(p,branch,span(branch,d-1.53,.096,.047),.034,'#779c54',r,far?2:3);
    }
    if(young||dry&&j%2===0||!thin&&j%3===2)continue;
    const base=stem(.756),neck=span(base,dir,.043,-.056);
    stalk(f,[base,plusY(at(base,neck,.61),.011),neck],.0041,'#ae874d');
    for(let i=0;i<(far?3:5);i++){
      const o=span(neck,i*2.4,.036*(i>3?.35:1),-.023-i*.016);
      stalk(f,[neck,o],.0034,'#764236');
      pinHead(f,o,i%2?.03:.033,r,pick(r,['#be3748','#ec6748','#9d2945','#c43a38']),'fruit');
      if(!far){
        const t=span(o,dir,.022,-.019);
        for(let n=0;n<3;n++)leaf(f,t,span(t,n*2.09,.014,-.006),.004,'#48243a');
      }
    }
  }
}
function roseHead(f,b,a,r,far,pale){
  for(let j=0;j<5;j++){
    const t=a+j*TAU/5;
    leaf(f,plusY(b,-.018),span(b,t+.49,.089,.008),.019,'#869550',up,.32,'leaf');
    const col=pale?'#ffdfc6':j%2?'#ef8090':'#f48889';
    const q=(d,h)=>span(b,t,d,h);
    blade(f,[b,q(.034,.022),q(.077,.039),q(.104,.047),q(.116,.039)],
      [.006,.037,.058,.044,0],t,col,{mat:'petal',twist:.286,fold:.36,
      tones:['#8b3647','#c14562',col,pale?'#ffead2':'#f7a59d','#ffd3bc']});
  }
  pinHead(f,plusY(b,.027),.025,r,'#ea9a3a');
  if(!far)for(let i=0;i<11;i++){
    const q=span(b,i*2.399,.028,.054+r(-.007,.01));
    leaf(f,b,q,.004,'#ffab3e');pinHead(f,q,.0046,r,'#ffdf7d');
  }
}
function briar({p,f,r,a,young,thin,far,dry,rank}){
  const count=thin?3:5;
  for(let j=0;j<count;j++){
    const dir=a+j*2.4,l=r(.32,.46),h=r(.39,.603),branch=t=>{
      const b=span(O,dir,l*(.36*t+.64*t*t),h*(1.94*t-1.191*t*t));
      return offset(b,radial(dir+pi/2),Math.sin(3.22*t)*.113*(j%2?1:-1));
    };
    stalk(p,range(8,i=>branch(i/7)),.013,'#83413a',.42,6);
    for(let i=2;i<=6;i++){
      const t=i/7,o=branch(t),d=dir+(i%2?1:-1)*1.38;
      const end=span(o,d,.117,r(.026,.078));
      saw(p,o,end,.034,pick(r,['#679451','#5a754a','#659862','#7a9145']),r,far?2:4);
      if(i%2===0){
        const mid=at(o,end,.39);
        saw(p,mid,span(mid,d-1.32,.087,.016),.029,'#748044',r,3);
        saw(p,mid,span(mid,d+1.32,.083,.018),.027,'#558256',r,3);
      }
      p.tri(o,branch(t-.04),span(o,d+pi,.031,-.028),'#d38758');
    }
    const tip=branch(1);
    if(young||dry)continue;
    if(j===0||!thin&&j===3){
      const q=plusY(tip,.075);
      stalk(p,[tip,q],.005,'#a26940');roseHead(f,q,dir,r,far,rank%3===2);
      if(!far){
        const h=span(tip,dir+.63,.098,.079);
        stalk(p,[tip,h],.005,'#7a6a3f');capsule(f,h,[.023,.039,.023],'#dc5462',r,{mat:'petal'});
        for(let i=0;i<3;i++)leaf(f,plusY(h,-.038),span(h,i*2.1,.022,.01),.012,'#678045');
      }
    }
  }
}
function bell({p,f,r,a,young,thin,dry,far}){
  for(let j=0;j<(thin?5:8);j++){
    const d=j*2.4+a,l=r(.155,.284),h=r(.114,.216);
    blade(p,[O,span(O,d,.056,h*.72),span(O,d,l*.65,h),span(O,d,l,h*.37)],
      [.009,.048,.071,0],d,pick(r,['#426e50','#6c9b5b','#6f9f61']),{fold:.483,twist:r(.155,.37)});
  }
  if(young)return;
  const t0=1.21+.31*Math.sin(a*2.11),s=t=>span(O,t0,-.144*Math.sin(2.03*t)+.401*t**3,.809*t*(1.437-.638*t));
  stalk(p,range(11,i=>s(i/10)),.008,'#647344',.531,5);
  for(let j=0;j<(thin?5:7);j++){
    const t=.43+j*(thin?.137:.094),o=s(t),d=t0+(j%2?-.87:.67);
    const tip=span(o,d,.067-j*.002,-.033);
    stalk(p,[o,span(o,d,.038,.006),tip],.0035,'#938843');
    for(let i=0;i<4;i++)leaf(p,tip,span(tip,i*pi/2,.022,-.023),.009,'#8fa753');
    if(dry&&j%3===0)continue;
    const glow=pick(r,['#a99af2','#9991ed','#afaefc']);
    const layers=[[.004,0,'#454692'],[.026,-.022,'#7874d9'],[.029,-.056,glow],[.046,-.083,'#dfd5fc'],
      [.041,-.081,glow],[.024,-.059,'#6051ac'],[.015,-.023,'#3d285d']];
    whorl(f,tip,layers,'petal',far?8:12,(a,k)=>[1+(k===3||k===4?.164:.021)*Math.cos(6*a),k===3||k===4?.008*Math.cos(6*a):0],'top');
    stalk(f,[tip,plusY(tip,-.091)],.0039,'#fff3bf');
    pinHead(f,plusY(tip,-.09),.0053,r,'#fab258');
  }
}

// 低层孢子体。苔丘轮廓由短叶簇打散，红褐蒴柄以真实细管出芽。
function moss({p,f,r,a,thin,young,dry,far}){
  const n=thin?5:8;
  for(let j=0;j<n;j++){
    const t=a+j*2.4,d=j===0?0:r(.059,.144),b=radial(t,d,.014),s=.123-.282*d;
    clod(p,b,[s,s*.79,s*r(.74,1.11)],j%2?'#95a542':'#9cac5a',r,
      {mat:'moss',n:7,profile:[[-.23,.98],[.33,.953],[.63,.694],[.832,.289]],rough:.107});
    for(let i=0;i<(far?3:12);i++){
      const phi=i*2.399,t=r(.39,.89),o=span(b,phi,s*t,s*(.621-.629*t*t));
      for(let j=0;j<(far?1:3);j++)leaf(p,o,span(o,phi+j*1.76,.019,r(.018,.044)),.008,
        pick(r,['#7d922e','#bcc749','#aabc57','#5b823a']),up,.34,'leaf');
    }
    if(young||j%2===1||thin&&j===4)continue;
    const o=plusY(b,.031),tip=span(o,t,.038,r(.122,.224));
    stalk(f,[o,span(o,t+.68,.021,.085),tip],.00285,'#ac5230',.71,4);
    rail(f,[tip,span(tip,t,.009,.017),span(tip,t,.031,.019),span(tip,t,.042,.023)],
      [.004,.011,.009,.0027],dry?'#7f6036':'#e08b38','husk',6,
      {ringTint:['#873923','#ba4e2b','#e9a042','#ddc680']});
  }
}
// 半圆层孔菌紧贴 z=0，边沿有厚度。直边也封面，侧后不出现空壳。
function bracket({p,f,r,young,thin,far,dry,rank}){
  const count=young||thin?1:3;
  for(let j=0;j<count;j++){
    const size=(thin?.193:.222)*r(.884,1.06)*(1-.171*j);
    const o=[j===0?0:j===1?-.101:.064,j*.091,0],n=far?12:22,phase=r(-.31,.34);
    const q=(i,s)=>{
      const a=pi*(i/n-.5),k=1+.043*Math.sin(a*6+phase)+.031*Math.cos(a*11);
      return add(o,[Math.sin(a)*s*size*k,(.137*Math.sin(3.15*s)-.026*s+.042*Math.cos(a*8+phase)*s)*size,
        Math.max(0,Math.cos(a)*s*size*k*.901)]);
    };
    const shade=dry?'#997868':rank%3===2?'#c99368':'#ffecbe',under=plusY(o,-.054);
    const levels=[.142,.38,.619,.812,1];
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n,u=q(i,1),v=q(i+1,1),x=plusY(u,-size*.114),y=plusY(v,-size*.114);
      p.tri(o,q(i,.142),q(i+1,.142),'#70322e');
      for(let k=1;k<levels.length;k++){
        const l=levels[k-1],m=levels[k];
        p.quad(q(i,l),q(i,m),q(i+1,m),q(i+1,l),shade,'oak.fan',[[a,l],[a,m],[b,m],[b,l]]);
      }
      p.quad(u,x,y,v,['#ffeba6','#dfbb7f','#e6c691','#ffe2a9'],'husk');
      p.tri(under,y,x,i%2?'#be9461':'#d6b57d','petal',[[.5,.01],[.68,.87],[.47,.81]]);
      if(!far&&i%2===0)for(let m=1;m<4;m++){
        const o1=plusY(at(under,at(x,y,.5),.24+m*.143),-.0018);
        f.tri(offset(o1,X,-.0025),offset(o1,Z,.0037),offset(o1,X,.0025),'#754731');
      }
    }
    for(const i of [0,n]){
      p.tri(under,o,q(i,levels[0]),'#783932');
      for(let k=1;k<levels.length;k++)p.tri(under,q(i,levels[k-1]),q(i,levels[k]),'#884024');
      p.tri(under,q(i,1),plusY(q(i,1),-.114*size),'#da8c46');
    }
  }
}
function mushroom({p,f,r,a,rank,young,far,dry,thin}){
  const h=r(.207,.297),stem=span(O,a,.046,h),top=young?.098:.15,open=young?.55:rank%3===1?.122:.369;
  rail(p,[O,span(O,a,.009,.051),span(O,a,.024,h*.61),stem],[.041,.029,.019,.026],'#ffdfaa','husk',7,
    {ringTint:['#76503b','#c89f72','#ebdba8','#b07f57'],u:.77,v:1.9});
  const ring=span(O,a,.027,h*.674);
  whorl(p,ring,[[.047,-.021,'#b9916b'],[.044,-.012,'#f5db9e'],[.019,.004,'#ffe8b3']],'petal',12,
    t=>[1+.067*Math.cos(t*6),.003*Math.sin(5*t)],'none');
  const n=far?12:20,slope=rank%2?.149:.04,phase=r(0,TAU);
  const q=(i,s,y)=>{
    const b=TAU*i/n,edge=1+.062*Math.cos(5*b+phase)+.043*Math.sin(7*b-phase);
    return span(stem,b,top*edge*s,y+top*s*(Math.sin(b+phase)*slope+.054*Math.cos(6*b+phase)));
  };
  const bright=rank%3===0?'#ea7a31':rank%3===1?'#e0a240':'#c04627',rise=top*open;
  const crown=plusY(stem,rise+.048);
  for(let i=0;i<n;i++){
    const j=i+1,pts=t=>[q(t,.419,.044+rise*.832),q(t,.81,.033+rise*.45),q(t,1,.012),q(t,.968,-.002),q(t,.202,-.014)];
    const a=pts(i),b=pts(j);
    p.tri(crown,a[0],b[0],['#ffd68d',bright,bright],'fruit');
    const c=[bright,rank%2?'#d06428':'#c54727','#f1b255','#ffdaa4'];
    for(let k=0;k<3;k++)p.quad(a[k],a[k+1],b[k+1],b[k],[c[k],c[k+1],c[k+1],c[k]],k===2?'husk':'fruit',
      [[i/n,k*.3],[i/n,(k+1)*.3],[j/n,(k+1)*.3],[j/n,k*.3]]);
    // 菌褶用两折放射带，低机位时能读到暗沟。
    const x=plusY(at(a[3],b[3],.5),-.009),y=plusY(at(a[4],b[4],.5),-.018);
    p.quad(a[3],a[4],y,x,'#e4b578','petal');
    p.quad(x,y,b[4],b[3],'#a87859','petal');
    p.tri(plusY(stem,-.017),a[4],b[4],'#b08464');
    if(!young&&i%3===0&&!dry){
      const o=plusY(at(at(a[0],b[0],.42),crown,r(.02,.77)),.002);
      capsule(f,o,[.01,.004,.009],'#fce1a7',r,{n:5,profile:[[-1,.58],[.48,1],[1,.67]]});
    }
  }
}
