// KIL-04/05/06 · 开放窑床、独立封砖和尾烟道。拱墙没有贴图假洞。
import {mound,sides,PI,half,tau,sin,cos,abs,min,max,range,pick,row,loop,radial,port,O,X,Y,Z,hinge,slide,veil,
  panel,stoneSlab,loopTube,vine,bolt,lip,strap,pin,hand,goods,work,oval,seeds,pot} from './kit.mjs';
const fired=['brick','russet','redClay','ember','brick','fire'];
export function archRing(s,x,y,z,inner,outer,depth,palette=fired,n=13,start=0,end=PI,keystone=true){
  // 拱脚在左右。每块楔砖内外可读，冠部收一块锁石。
  for(let k=0;k<n;k++){
    const middle=k===(n-1)*.5&&keystone;
    const a=start+(end-start)*(k+.021)/n,b=start+(end-start)*(k+.979)/n;
    const v=(r,t)=>[x+cos(t)*r,y+sin(t)*r];
    const r=inner-(middle?.014:0),R=outer+(middle?.023:0);
    panel(s,middle?'lime':pick(palette,k),[v(r,a),v(R,a),v(R,b),v(r,b)],z,depth+(middle?.017:0),pick(palette,k+1));
  }
}
function furnace(s){
  // 明确分体。窑床独立进入下部，不在空腔内重复放置地砖。
  for(const a of sides){
    const layer=a===1?'right-shell':'left-shell';
    veil(s,layer,t=>{
      const x=.784*a;
      t.box('slate',x,.083,0,.346,.166,1.76,.012);
      t.box('coalstone',x,.542,0,.292,.8,1.673,.004);
      for(let j=0;j<5;j++){
        row(j%2===0?4:5,1.69,(z,i,d)=>t.box(pick(fired,i+j*3),x,.241+j*.154,z,.32,.149,d-.006,.011));
      }
      t.box('granite',x,.95,0,.352,.096,1.743,.008);
      for(let k=0;k<4;k++){
        const l=a>0?0:half;
        archRing(t,0,.983,(k-1.5)*.424,.621,.893,.418,fired.slice(k%3),7,l,l+half,false);
      }
      for(const z of [-.713,.661]){
        t.box('wrought',a*.947,.569,z,.036,.861,.078,.004);
        t.box('bronze',a*.952,.683,z,.055,.077,.139,.007);
        for(const y of [.32,.724])t.rod('brass',[a*.946,y,z],[a*.975,y,z],.023,7);
        const pts=range(13,j=>[a*.915*cos(half*j/12),.984+.915*sin(half*j/12),z]);
        t.tube('iron',pts,.032,6);
      }
      archRing(t,0,.983,.886,.591,.921,.103,['slate','granite','stone','grit'],8,a>0?0:half,a>0?half:PI,false);
      for(let k=0;k<4;k++)t.box(k%2?'granite':'grit',a*.769,.121+k*.244,.891,.345,.239,.112,.012);
      // 末端烟喉留 0.36 宽、0.63 高孔，正对独立烟囱底部。
      t.box('scorch',a*.404,.698,-.803,.448,1.38,.089,.008);
    });
  }
  s.box('scorch',0,.213,-.803,.364,.426,.089,.003);
  s.box('ember',0,1.202,-.803,.363,.278,.094,.003);
  panel(s,'scorch',[[-.62,1.19],[-.51,1.434],[-.276,1.616],[0,1.686],[.276,1.616],[.51,1.434],[.62,1.19]],-.802,.084);
  // 中缝外部耐火压条。
  s.box('slate',0,1.879,0,.084,.082,1.708,.013);
  return work([0,.425,.917],'两侧条基支承。+Z 进窑，抽掉右半拱可看火道。封口前先撤长柄钳。',{
    bed:port([0,0,.039],Y),seal:port([0,0,1.059],Z),flue:port([0,0,-1.174],[0,0,-1]),throat:port([0,.742,-.845],[0,0,-1]),
    charge:port([0,.432,.054],Y),peephole:port([0,1.1625,1.11334],Z)});
}
function firebed(s){
  const L=1.493;
  s.box('coalstone',0,.036,0,1.155,.072,L,.004);
  for(const a of [-1,0,1]){
    row(5,L,(z,j,d)=>s.box(j%2?'ember':'russet',a*.505,.214,z,.122,.286,d-.011,.008));
  }
  row(8,L,(z,i,d)=>s.box(i%3===0?'fire':'brick',0,.389,z,1.148,.086,d-.045,.008));
  for(const a of sides)for(let j=0;j<6;j++){
    const z=(j-2.5)*.226;
    s.egg(j%2?'soot':'scorch',a*.233,.081,z,.103,.035,.085,7,4,true);
  }
  return work([0,.432,.294],'三道托梗承托窑板。两条低火道从南向北送入，板间留缝。',{exit:port([0,.197,-L/2],[0,0,-1]),sagger:port([0,.432,-.164],Y)});
}
function seal(s){
  // 每层随拱腹收窄。后部泥封只在观火孔留口，薄灰缝也有真实衬面。
  const width=y=>Math.sqrt(.616**2-max(0,y-.983)**2);
  for(let j=0;j<10;j++){
    const bot=.155*j,top=bot+.155,b=width(bot),a=width(top),n=j%2===1?4:3;
    const quad=(l,r,h=0)=>[[l*b+h,bot+h],[r*b-h,bot+h],[r*a-h,top-h],[l*a+h,top-h]];
    if(j===7){
      for(const k of sides){
        const q=(u,v,h=0)=>[[k*(u+h),bot+h],[k*(v*b-h),bot+h],[k*(v*a-h),top-h],[k*(u+h),top-h]];
        panel(s,'scorch',q(.072,1),-.073,.032);
        panel(s,'brick',[[k*.072,bot+.003],[k*.304,bot+.003],[k*.304,top-.003],[k*.072,top-.003]],.008,.155);
        panel(s,k===1?'ember':'russet',q(.31,1,.003),.008,.155);
      }
    }else{
      panel(s,'scorch',quad(-1,1),-.073,.032);
      if(j<6)row(n,2*b,(x,i,d)=>s.box(pick(fired,j+i),x,bot+.0775,.008,d-.006,.15,.155,.008));
      else for(let i=0;i<n;i++)panel(s,pick(fired,j+i),quad(-1+2*i/n,-1+2*(i+1)/n,.003),.008,.155,'ember');
    }
  }
  panel(s,'fire',[[-width(1.55),1.55],[width(1.55),1.55],[.137,1.584],[0,1.6],[-.137,1.584]],-.002,.174);
  s.box('iron',0,.714,.093,1.1,.064,.028);
  for(const a of sides){
    pin(s,a*.419,.712,.116,.026);
    s.pose([a*.324,.683,.138],[half,0,0],t=>t.ring('bronze',0,0,0,.071,.014,14,5));
  }
  return work([0,.714,.115],'封砖独立落在门前石面，整组沿 +Z 拆出。上缘随拱收窄，观火孔用独立盖。',{pull:port([0,.686,.154]),eye:port([0,1.1625,.0855])});
}
function chimney(s){
  s.box('slate',0,.094,0,.675,.188,.642,.016);
  for(let j=0;j<13;j++){
    const y=.274+.179*j;
    const w=j<6?.61:j<10?.508:.455;
    for(const a of sides){
      s.box(pick(fired,j+(a>0?0:1)),a*(w-.113)/2,y,0,.113,.173,w,.008);
      if(a<0||j<1||j>4)s.box(j%2?'fire':'russet',0,y,a*(w-.114)/2,w-.209,.175,.117,.006);
    }
    if(j===5||j===9||j===12)for(const a of sides){
      s.box('slate',0,y+.062,a*(w-.042)/2,w+.045,.077,.087,.007);
      s.box('granite',a*(w-.042)/2,y+.062,0,.087,.077,w-.135,.007);
    }
  }
  s.lathe(0,2.527,0,[[.226,0,'brick'],[.209,.162,'scorch'],[.238,.225],[.236,.283,'soot'],[.142,.283],[.123,.214],[.132,0],[.226,0]],12,{flat:true});
  return work([0,.689,.306],'四壁中空，底部迎烟口向 +Z。顶端只留暗色耐火衬里。',{socket:port([0,.727,.305]),smoke:port([0,2.81,0],Y)});
}
export function clampTool(s,L=.69,gap=.057,wood=false){
  const w=wood?'oak':'wrought',r=L*.023;
  for(const a of sides){
    const j=a>0?.021:.051;
    const pts=[[a*gap,j,-L*.52],[a*gap*1.45,j,-L*.428],[a*gap*.98,j,-L*.346],[0,j,-L*.194],[-a*gap*1.31,j,L*.426]];
    vine(s,w,pts,r,6,12);
    s.rod(wood?'teak':'walnut',[-a*gap*1.1,j,L*.254],[-a*gap*1.44,j,L*.5],r*1.58,7,r*1.39);
    s.box(wood?'cut':'steel',a*gap,j,-L*.5,r*2,.033,L*.094,.004);
  }
  bolt(s,0,.071,-L*.194,r*1.12);
}
function pad(s,r=.267,h=.077,p='pale'){
  s.lathe(0,0,0,[[r*.721,0,'ember'],[r*.941,0,p],[r,h*.225],[r,h*.82,'pale'],[r*.945,h],[r*.702,h,'fire'],[r*.663,h*.83],[r*.663,h*.16],[r*.721,0]],18,{flat:true});
  for(let i=0;i<3;i++)s.cyl('foot',...radial(r*.826,tau*i/3,h+.012),r*.101,.024,7);
}
function kilnTools(s,i){
  if(i===1){
    stoneSlab(s,'ember',0,.023,0,.298,.046,.14,.027);
    for(const k of [-1,0,1]){
      const p=['pale','chalk','fire'][k+1],a=k<0?.86:k===0?.34:.046;
      s.pose([k*.09,.045,0],[a,0,0],t=>t.cyl(p,0,.081,0,.032,.162,4,.003));
    }
    return hand([0,.028,.059],'锥托落在窑板，三锥弯曲程度各异。');
  }
  if(i===2){clampTool(s,1.086,.079);return hand([0,.044,.441],'两柄分高错接，夹口朝 −Z。静置态按整根外包取放。',{jaw:port([0,.04,-.56],[0,0,-1])})}
  if(i===3){pad(s);return hand([.208,.074,0],'三点支承隔开上下匣钵，中孔透气。',{top:port([0,.101,0],Y)})}
  pad(s,.172,.063,'iron');
  s.cyl('granite',0,.037,0,.137,.062,14);
  s.cyl('bronze',0,.085,0,.073,.05,10);
  loopTube(s,'brass',[0,.121,0],[.068,0,0],[0,.051,0],.014);
  return hand([0,.172,0],'厚石内衬与铜提环分面。提起后移出观察位。');
}
function kilnStock(s,i,rng){
  if(i===1){
    for(let j=0;j<3;j++){
      pot(s,0,j*.168,0,.253,.171,j===1?'clay':'foot','ember','fire',{foot:.856,mouth:1,belly:1,thick:.13,n:16});
      for(let k=0;k<3;k++)s.cyl('pale',...radial(.217,k*tau/3,j*.168+.174),.025,.013,7);
    }
    return goods([0,.509,.2],'三只厚壁匣钵靠外圈垫钉分层，开口朝上。','在制');
  }
  if(i===2){
    pot(s,0,0,0,.194,.174,'russet','scorch','fire',{mouth:.771});
    for(let j=0;j<8;j++){
      const a=j*tau/9,q=rng(.021,.112);
      s.pose(radial(.14,a,.17),[.08,a,.173],b=>panel(b,j%3?'brick':'scorch',[[-.064,-.016],[.041,-.016],[.053,q*.58],[-.021,q]],0,.031));
    }
    s.egg('trench',.096,.156,.108,.077,.022,.052,8,4);
    return goods([0,.153,.131],'口缘烧歪，残片高度不一，保留一处积釉。','废坯');
  }
  if(i===3){
    for(const a of sides)s.box(a===1?'brick':'russet',0,.056,a*.084,.366,.112,.164,.011);
    s.pose([.016,.167,0],[0,.33,.021],b=>b.box('scorch',0,0,0,.349,.112,.182,.009));
    for(let k=0;k<6;k++)s.egg(k%2?'honey':'toast',rng(-.131,.101),.12,rng(-.043,.113),.039,.038,.062,6,4);
    return goods([.013,.225,0],'熔剂流挂粘住两层耐火砖。','废料');
  }
  mound(s,'grit',0,0,0,.345,.11,.202,13);
  mound(s,'slate',-.049,.003,-.027,.243,.151,.156,11);
  seeds(s,rng,['soot','grit','chalk'],0,0,0,.421,.284,51,.036);
  return goods([0,.143,0],'冷灰夹少量焦渣，沿边缘摊开。','余料');
}
export function firing(s,code,i,rng){
  if(code===4)return [furnace,firebed,seal,chimney][i-1](s);
  if(code===5)return kilnTools(s,i);
  return kilnStock(s,i,rng);
}
