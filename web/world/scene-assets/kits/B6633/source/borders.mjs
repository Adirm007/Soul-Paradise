// BDR · 每套先定义直段和端柱。阴角、阳角、上坡及收平都用同一截面。
import {sides,tau,PI,half,sin,cos,sqrt,hypot,abs,min,max,stop,curve,arc,radial,pick,row,range,loop,port,X,Y,Z,O,spanPorts,
  loopTube,leaf,vine,bolt,panel,stoneSlab,pin,clean,oval,lerp} from './kit.mjs';
export const borders={
  '03':[1.02,.29,.142,'三叶尖券中空，扶手连续。立柱两侧蚀叶，盲孔只在外面。'],
  '06':[1.12,.52,.205,'背面靠土，外面下宽上窄，底层排水孔贯穿。'],
  '04':[1.14,.19,.083,'下缘空至 0.215，双弯叶形锻铁透光。'],
  '07':[1.03,.62,.192,'透过缝隙可见枝网，叶幕按遮挡处理。'],
  '12':[.39,.61,.234,'砂、泥层分段收分，顶部中央浅槽容盐。'],
  '14':[.92,.34,.158,'陶筒横穿正背，黏结泥在交接处挤出。'],
  '09':[.92,.22,.102,'柱间双排垂链，环口透光，角柱加重。'],
  '10':[.86,.51,.137,'枯枝压在前后木桩之间，残茬伸向外侧。'],
  '11':[1.39,.32,.102,'双弧帆布受压偏向外侧，底口离地并有松须。'],
  '13':[1.47,.75,.133,'芦杆与束带遮挡，向内侧另留背撑余量。']
};
const stones=['granite','grit','stone','ashlar','granite'];
// 两瓣卷叶共用一根贴着柱面的真茎，留出毫无图案的圆心供自然风化。
export function scroll(s,x,y,z,w,h,paint='lime'){
  for(const k of sides){
    const at=(a,b,d=0)=>[x+k*w*a,y+h*b,z+d*w];
    const rise=h*.672;
    const pts=arc(at(0,0,.055),at(.876,.308,.065),at(.876,.672,.075),9);
    for(let i=1;i<=17;i++){
      const a=tau*.884*i/17,r=w*(.336-.193*i/17);
      pts.push([x+k*(w*.54+r*cos(a)),y+rise+r*sin(a),z+w*.075]);
    }
    s.tube(paint,pts,pts.map((p,j)=>w*(.068-j*.0014)),6);
    for(const i of [0,1,2]){
      const q=.29+i*.135;
      leaf(s,paint,at(q-.1,q-.09,.03),at(q+.38,q+.12,.081),[-k*w*.132,h*.079,.004],.12,1-i*.08);
    }
  }
}
export function gothic(s,w,h=.79,base=.12,depth=.172,paint='grit'){
  // 三叶内轮廓从一侧起拱到另一侧，不封中央。
  const a=w/2,t=min(w*.13,.073),e=a-t;
  const crown=base+h;
  for(const k of sides){
    const pts=[[1,.51],[.98,.59],[.78,.666],[.54,.669],[.617,.721],[.58,.8],[.454,.841],[.21,.895],[0,.966]];
    const line=pts.map(([u,v])=>[e*u*k,base+h*v]);
    panel(s,paint,[[0,crown],[k*a,crown],[k*a,base+h*.51],...line],0,depth,'slate');
    s.box('stone',k*(a-t/2),base+h*.258,0,t,h*.516,depth*.82,.009);
    for(const y of [base+.045,base+h*.476]){
      s.box('lime',k*(a-t*.605),y,0,t*1.21,.037,depth,.005);
      s.box('slate',k*(a-t*.536),y-.028,0,t*1.075,.024,depth*.92,.004);
    }
    for(const j of sides){
      s.tube('lime',line.map(([x,y])=>[x,y,j*depth*.5]),min(w*.026,.014),5);
      s.box('grit',k*(a-t*.72),base+h*.253,j*depth*.419,.017,h*.36,.028,.003);
      const x=k*e*.84;
      s.pose([x,crown-.108,j*(depth*.5+.002)],[half,0,0],b=>{
        b.cyl('slate',0,0,0,.035,.005,7);
        b.ring('stone',0,.004,0,.034,.006,7,4);
      });
    }
  }
  s.box('lime',0,crown-.024,0,t*.88,.072,depth+.032,.005);
}
function tracer(s,w){
  const n=max(1,Math.round(w/.5));
  row(n,w,(x,i,d)=>s.pose([x,0,0],O,b=>gothic(b,d,.776,.127,.172,i%2?'stone':'grit')));
  for(const [p,y,h,d] of [['ashlar',.052,.104,.246],['grit',.112,.041,.219],['slate',.901,.055,.229],['stone',.938,.045,.252],['lime',.986,.068,.269]])
    s.box(p,0,y,0,w,h,d,.007);
}
function batter(s,w,rng){
  const h=.243,layers=4;
  for(let j=0;j<layers;j++){
    const n=max(1,Math.round(w/.52)),step=w/n;
    let points=range(n+2,i=>Math.min(w,(i-(j%2)*.49)*step)).filter(x=>x>0&&x<w-.001);
    if(j===0)points=[w*.5-.079,w*.5+.079];
    const xs=[0,...points,w],front=.31-j*.047,back=-.19;
    for(let i=1;i<xs.length;i++){
      const l=xs[i-1]-w/2,r=xs[i]-w/2;
      if(j===0&&i===2){
        for(const [y,d] of [[.032,.064],[.206,.074]])s.box('slate',0,y,.052,r-l,d,.493,.004);
        for(const a of sides)s.box('ashlar',a*.07,.118,.051,.023,.111,.495,.005);
        s.box('lime',0,.197,.307,.19,.037,.03,.005);
        continue;
      }
      const x=(l+r)/2,y=j*h;
      const z=front+rng(-.009,.009);
      const outline=[[back,y+.003],[z,y+.003],[z-.044,y+h-.003],[back,y+h-.003]];
      s.pose([x,0,0],[0,-half,0],b=>panel(b,pick(stones,i+j*2),outline,0,r-l-.006,'slate',rng(.89,1.14)));
      if(j>0&&i===1)s.rod('grit',[l+.03,y+.027,z],[l+.1,y+.027,z],.009,5);
    }
    if(j>0)s.box('coalstone',0,h*(j+.5),-.024,w-.006,h+.01,.306-.042*j,0);
  }
  s.box('ashlar',0,.984,-.019,w,.042,.365,.005);
  row(max(1,Math.round(w/.65)),w,(x,i,a)=>s.box(i%2?'grit':'stone',x,1.061,-.018,a-.004,.118,.393,.012));
}
function wrought(s,w){
  for(const y of [.235,.31,.931,1.02]){
    s.box(y===.235?'iron':'wrought',0,y,0,w,.042,.061,.006);
    if(y>.9)s.box('steel',0,y+.021,0,w,.009,.058,.002);
  }
  row(max(1,Math.round(w/.345)),w,(x,i,d)=>{
    s.rod('wrought',[x,.223,0],[x,1.103,0],.019,6);
    for(const j of [.31,.929,1.027])s.cyl('old',x,j,0,.034,.056,6);
    for(const k of sides){
      const points=[[0,.325],[.15,.462],[.397,.582],[.38,.728],[.146,.836],[0,.907]].map(([u,y])=>[x+k*u*d,y,.004]);
      vine(s,'iron',points,.015,5,10);
      vine(s,'wrought',[[x+k*d*.46,.926,0],[x+k*d*.394,.83,0],[x+k*d*.277,.837,0],[x+k*d*.288,.881,0]],.012,5,6);
      leaf(s,i%2?'bronze':'brass',[x,.601,.019],[x+k*.275*d,.769,.014],[k*.024,-.023,.005]);
    }
    s.egg('bronze',x,1.083,0,.033,.057,.033,7,4,true);
    pin(s,x,.308,.029,.012);
  });
}
function bush(s,w,rng){
  const count=max(2,Math.round(w/.25));
  row(count,w,(x,i,d)=>{
    const q=rng(-.036,.036);
    s.rod('rough',[x,0,q],[x+.025,.85,-q],.042,6,.019);
    for(const a of sides){
      for(let j=0;j<3;j++){
        const y=.153+.226*j;
        vine(s,'pine',[[x,y-.06,q],[x-.046,y+.076,a*.119],[x+.023,y+.205,a*.176]],[.024,.009],5,4);
        s.rod('twig',[x-d/2,y+.085,a*.083],[x+d/2,y+.126,a*.099],.014,5);
      }
    }
    for(let j=0;j<4;j++)for(const a of sides){
      const y=.208+j*.213+rng(-.018,.026),z=a*rng(.079,.149);
      // 每团老叶错半枝距，向外翻出两层较浅的新梢。
      const offset=(i===0||i===count-1?0:.037)*cos(i*1.3+j*3.1);
      s.egg(pick(['pineShade','parsley','pineLight','cedar'],j),x+offset,y,z,d*.645,rng(.146,.169),.125,7,4,true);
      for(let k=0;k<6;k++){
        const xx=x+(k%3-1)*d*.291+rng(-.021,.021),zz=z+a*rng(.091,.133),yy=y+(k>2?.052:-.043)+rng(-.035,.026);
        const sign=rng()>.5?1:-1;
        leaf(s,pick(['pineLight','cedar','spring','sage'],max(0,min(3,j+(k%2)-1))),[xx-.028*sign,yy-.072,zz],[xx+.061*sign,yy+.061,zz+a*.066],[.057,-.018*sign,a*.019],.33,rng(.75,1.21));
      }
    }
    for(let k=0;k<6;k++){
      const z=rng(-.167,.167);
      leaf(s,k%3?'spring':'cedar',[x-.044,.977,z+.053],[x+.09,rng(1.01,1.065),z-.053],[.044,.014,.068]);
    }
    if(i%3===1)for(const j of [0,1,2])s.egg('wine',x+.032*j,.62+.023*(j%2),.291,.021,.022,.018,6,4);
  });
}
function saltBank(s,w,rng){
  for(const [p,y,h,d] of [['mud',.046,.092,.596],['ochreMud',.122,.061,.562],['peat',.192,.086,.532],['silt',.263,.068,.497],['saltRock',.313,.047,.458]]){
    row(max(1,Math.round(w/.55)),w,(x,i,u)=>s.box(p,x,y,0,u,h,d+rng(-.009,.008),.012,null,rng(.88,1.07)));
  }
  for(const a of sides)s.box('chalk',0,.36,a*.141,w,.062,.164,.012);
  s.box('pumice',0,.335,0,w,.012,.126,.001);
  for(let i=0;i<w*21;i++){
    const x=rng(-w/2+.027,w/2-.027),z=rng(-.053,.053),q=rng(.009,.031);
    s.pose([x,.347,z],[rng(-.3,.3),rng(0,PI),.17],t=>t.box(i%3?'fresh':'saltRock',0,0,0,q*1.6,q*1.35,q,.002));
  }
  for(const a of sides)for(let i=0;i<w*8;i++){
    const x=rng(-w*.48,w*.48);
    s.egg('ochreMud',x,.132,a*.28,.029,.017,.016,5,3,true);
  }
}
function pottery(s,w){
  s.box('ashlar',0,.046,0,w,.092,.337,.008);
  s.box('marl',0,.1,0,w,.04,.284,.004);
  const n=max(2,Math.round(w/.25)),u=w/n,r=min(.123,u*.512);
  for(let j=0;j<3;j++){
    const y=.239+j*.239;
    row(n,w,(x,i)=>{
      const p=pick(['redClay','brick','russet','brick'],i+j*3);
      s.pose([x,y,0],[half,0,0],b=>b.lathe(0,0,0,[[r,-.134,p],[r,.134],[r-.008,.15,'tangerine'],[r-.028,.15,'russet'],[r-.033,.132,'scorch'],[r-.033,-.128,'russet'],[r-.028,-.148,'redClay'],[r-.006,-.148],[r,-.134]],14,{flat:true}));
      if(i<n-1)s.box('marl',x+u/2,y,0,max(.035,u-2*r+.024),.135,.241,.012);
      if(j<2&&i<n-1)s.pose([x+u/2,y+.119,0],[0,0,PI/4],a=>a.box('foot',0,0,0,.122,.122,.237,.018));
    });
    if(j<2)s.box('marl',0,y+.119,0,w,.029,.249,.004);
  }
  s.box('ember',0,.859,0,w,.049,.276,.005);s.box('redClay',0,.9,0,w,.042,.314,.006);
}
function chains(s,w){
  for(let k=0;k<2;k++){
    const n=max(5,Math.round(w/.118)|1),a=k?.843:.48;
    const at=t=>[w*(t-.5),a-(k?.137:.183)*4*t*(1-t)*min(1,w*.74),0];
    for(let i=0;i<n;i++){
      const A=at(i/n),B=at((i+1)/n),u=(B[0]-A[0])*.593,v=(B[1]-A[1])*.593,c=lerp(A,B,.5);
      const twist=(i%2?1.24:-.32);
      const r=.038,q=sin(twist)*r,b=cos(twist)*r;
      loopTube(s,i%4?'iron':'steel',c,[u,v,0],[-v/u*b,b,q],.0115,10,5);
      if(i%3===0)s.egg('edge',c[0]+u-.009,c[1]+v+.006,.003,.014,.009,.01,5,3);
    }
  }
}
function deadwood(s,w,rng){
  s.box('loam',0,.045,0,w,.09,.402,.017);
  row(max(1,Math.round(w/.22)),w,(x,i,d)=>s.egg(i%3?'soil':'lightSoil',x,.082,.048,d*.57,.079,.162,7,4,true));
  for(let i=0;i<22;i++){
    const z=(i%3-1)*.081,y=.16+Math.floor(i/3)*.078;
    const pts=range(6,j=>[-w/2+w*j/5,y+rng(-.031,.036),z+rng(-.043,.032)]);
    s.tube(pick(['twig','pine','bark','rough'],i),pts,[.041,.042,.037,.039,.036,.023],6);
    if(i%4===0){
      const p=pts[2+i%3],b=[p[0]-.09,p[1]+.113,.229];
      s.rod('twig',p,b,.024,6,.015);
      s.rod('cut',b,[b[0]-.004,b[1]+.009,.235],.0153,6);
    }
  }
  row(max(1,Math.round(w/.78)),w,(x,i)=>{
    for(const a of sides)s.rod('rough',[x-.026,0,a*.162],[x+.021,.827+(a>0?.036:0),a*.166],.053,7,.042);
    for(const y of [.238,.588,.622])loopTube(s,'sack',[x,y,0],[.069,0,0],[0,0,.222],.015,12,5);
    s.rod('rope',[x,.62,.224],[x-.054,.474,.232],.011,5);
  });
}
function sail(s,w){
  for(const y of [.258,1.309])s.rod('rope',[-w/2,y,0],[w/2,y,0],.021,7);
  const f=(u,v,a=0)=>[(u-.5)*w,.24+v*1.052-(.063+.029*(1-v))*abs(sin(2*PI*u))+.029*sin(10*PI*u)*(1-v)**4,
    .036+.186*sin(v*PI)*(.32+.68*abs(sin(2*PI*u)))+.04*abs(sin(2*PI*u))+.011*sin(10*PI*u)+a*.006];
  const N=20,vs=[0,.048,.12,.18,.36,.59,.78,.866,.894,.945,1];
  for(const a of sides)for(let i=0;i<N;i++){
    const l=i/N,r=(i+1)/N;
    for(let j=1;j<vs.length;j++){
      const p=vs[j-1],q=vs[j];
      const c=j===1||j===10||i===0||i===N-1?'lining':j===3?'band':j===8?'bleach':a===1?'sea':'sky';
      const uv=[[l,p],[r,p],[r,q],[l,q]];
      s.face(c,uv.map(([u,v])=>f(u,v,a)),[0,0,a],uv.map(([u,v])=>[u*w*.75,v*.82]),i%5===0?.93:1);
    }
  }
  for(const a of sides){
    const u=a===1?1:0;
    for(let i=0;i<N;i++)s.face('lining',[f(i/N,u,1),f((i+1)/N,u,1),f((i+1)/N,u,-1),f(i/N,u,-1)],[0,a,0]);
    for(let i=1;i<vs.length;i++)s.face('lining',[f(u,vs[i-1],1),f(u,vs[i],1),f(u,vs[i],-1),f(u,vs[i-1],-1)],[a,0,0]);
  }
  for(const j of [0,1])for(let i=0;i<=N;i+=2){
    const [x,y,z]=f(i/N,j);
    const b=x*(1-.045);
    s.pose([b,y+(j?-.018:.021),z+.007],[half,0,0],t=>t.ring('old',0,0,0,.019,.0065,8,4));
    const hem=y+(j?-.019:.019),rope=j?1.31:.258;
    loopTube(s,'rope',[b,(hem+rope)/2,z/2],[0,(rope-hem)/2,-z/2],[.017,.003,.013],.0063,9,5);
  }
  for(let i=1;i<N;i++){
    const [x,y,z]=f(i/N,0,0);
    s.tube(i%4?'lining':'band',arc([x,y+.005,z],[x-.012,y-.035,z+.006],[x+.014,y-.062-.014*cos(i*8),z+.019],3),.005,4);
  }
  s.rod('pine', [0,0,-.04],[0,1.381,-.04],.044,7,.037);
}
function reeds(s,w,rng){
  for(const y of [.234,.81,1.246]){
    s.box('bark',0,y,-.068,w,.093,.081,.006);
    s.rod('rope',[-w/2,y,.079],[w/2,y,.079],.012,6);
  }
  row(max(5,Math.round(w/.061)),w,(x,i,d)=>{
    const y=rng(1.314,1.47),z=rng(.013,.042),q=min(d*.49,.032);
    s.lathe(x,0,z,[[0,0,'twig'],[q,0,pick(['cereal','sack','oak','light'],i)],[q*.77,y-.03,'light'],[q*.8,y,'pale'],[q*.5,y,'dark'],[q*.5,y-.068],[0,y-.068]],7,{flat:true});
    for(const h of [.38,.97])s.cyl('twig',x,h+rng(-.064,.044),z,q*1.06,.018,7);
    if(i%4===2)for(const h of [.234,.81,1.246]){
      loopTube(s,'red',[x,h,-.01],[.016,.073,0],[0,0,.122],.014,10,5);
      s.rod('sack',[x-.031,h-.036,.086],[x+.017,h+.028,.092],.011,5);
    }
  });
  s.rod('walnut',[0,0,-.12],[0,1.398,-.12],.05,7);
  s.beam('teak',[0,.025,-.628],[0,1.02,-.124],.081,.075);
  s.box('bark',0,.035,-.591,.133,.07,.155,.005);
  for(const y of [.86,.893])loopTube(s,'rope',[0,y,-.153],[.065,0,0],[0,0,.136],.013,10,5);
}
export const spans={'03':tracer,'06':batter,'04':wrought,'07':bush,'12':saltBank,'14':pottery,'09':chains,'10':deadwood,'11':sail,'13':reeds};
