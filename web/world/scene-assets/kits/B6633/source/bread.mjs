// FOD-04/05/06 · 炉口、发面柜、冷架与手持件。
import {sides,PI,tau,half,abs,sin,cos,range,row,pick,port,O,Y,Z,work,hand,goods,slide,hinge,veil,
  planks,plankTable,strap,bolt,pin,stoneSlab,panel,loopTube,arc,vine,oval,seeds,cavity} from './kit.mjs';
import {shelf} from './pantry.mjs';
import {archRing} from './ceramics.mjs';
function oven(s){
  for(const a of sides){
    s.box('slate',a*.631,.068,0,.312,.136,1.441,.009);
    for(let i=0;i<4;i++)s.box(i%2?'ashlar':'granite',a*.619,.183+i*.13,0,.254,.124,1.328,.011);
    s.box('scorch',a*.582,.889,-.051,.201,.277,1.112,.008);
  }
  s.box('coalstone',0,.361,-.542,1.016,.57,.134,.011);
  stoneSlab(s,'stone',0,.692,0,1.633,.149,1.59,.056);
  s.box('fire',0,.781,0,1.035,.031,1.348,.003);
  for(let i=0;i<4;i++)archRing(s,0,.971,-.468+.302*i,.496,.694,.293,['brick','fire','russet','brick'],13,0,PI,false);
  for(const a of sides)s.box('grit',a*.554,.909,.632,.184,.248,.171,.009);
  archRing(s,0,1.026,.636,.457,.662,.176,['granite','grit','lime','stone'],11);
  panel(s,'ember',[[-.531,.763],[.531,.763],[.531,1.099],[.318,1.429],[0,1.543],[-.319,1.429],[-.531,1.099]],-.605,.111);
  s.box('slate',0,1.571,-.389,.539,.117,.432,.011);
  for(let j=0;j<3;j++)for(const a of sides){
    s.box(j%2?'brick':'russet',a*.147,1.684+j*.143,-.389,.084,.137,.34,.006);
    s.box(j%2?'russet':'fire',0,1.684+j*.143,-.389+a*.131,.217,.137,.078,.006);
  }
  s.box('granite',0,2.055,-.389,.436,.087,.395,.008);
  s.box('soot',0,2.1,-.389,.269,.008,.24,.002);
  s.box('iron',0,.699,.79,1.633,.084,.034);
  for(const x of [-.678,-.56,.56,.678])pin(s,x,.698,.809,.019);
  s.rod('bronze',[-.664,.569,.82],[.664,.569,.82],.023,8);
  for(const a of sides)s.box('wrought',a*.602,.624,.807,.043,.142,.069,.005);
  return work([0,.7965,.53],'双侧石基承炉台，前面是开放炉口，开口下方横杆挂布。无烘焙亮光。',{deck:port([0,.7965,0],Y),handle:port([.25,.57,.817])});
}
function doughTable(s){
  plankTable(s,2.167,1.036,.83,6);
  for(const a of sides){
    s.box('dark',a*1.041,.882,0,.078,.122,1.019);
    s.box('walnut',a*1.039,.945,0,.084,.022,1.018);
  }
  s.box('teak',0,.89,-.469,2.014,.118,.086);
  s.box('cut',-.264,.849,.018,1.295,.038,.726,.007);
  for(const a of sides)s.box('oak',-.264,.846,a*.357+.018,1.301,.033,.027,.005);
  planks(s,0,.304,0,1.828,.648,.057,5);
  slide(s,'drawer',[.54,.551,.229],[0,0,.365],t=>{
    t.box('bark',0,0,0,.689,.131,.473,.01);
    t.box('teak',0,0,.255,.748,.157,.043,.007);
    t.rod('bronze',[0,0,.273],[0,0,.33],.021,8);
    t.egg('brass',0,0,.335,.048,.04,.03,9,4);
  });
  return work([-.264,.868,.046],'长台前方站立，台板与揉面板分高。右侧抽屉向南拉出。',{roll:port([.659,.83,.039],Y),dough:port([-.442,.868,.066],Y),lower:port([0,.304,0],Y)});
}
function proofer(s){
  for(const k of sides){
    s.box('bark',k*.478,.071,0,.135,.142,.751,.008);
    s.box('walnut',k*.511,.783,0,.092,1.352,.718,.008);
    s.box('teak',k*.523,.801,.305,.084,1.281,.079,.006);
  }
  s.box('dark',0,.785,-.33,.977,1.322,.06,.004);
  for(const y of [.185,.469,.751,1.04,1.335])planks(s,0,y,0,.965,.642,.06,4);
  planks(s,0,1.493,0,1.209,.848,.086,5);
  hinge(s,'door',[-.499,.774,.401],'y',-PI*.565,t=>{
    for(const a of sides){
      t.box('bark',.492+a*.438,0,0,.109,1.241,.083);
      t.box('teak',.491,a*.566,0,.784,.115,.08);
      strap(t,.145,a*.419,.046,.273,.072);
      t.cyl('old',0,a*.417,0,.049,.213,9);
    }
    row(5,.787,(x,i,w)=>t.box(i%2?'teak':'walnut',.491+x,0,0,w-.004,1.026,.058,.004));
    for(let i=0;i<3;i++)t.box('pitch',.493,.291+.082*i,.032,.418,.029,.011,.003);
    t.box('bronze',.799,0,.068,.068,.224,.056);
    loopTube(t,'brass',[.803,0,.105],[.06,0,.023],[0,.086,.005],.012);
  });
  return work([0,.751,.264],'木柜单门绕左轴外开。装取后合门，无附赠食物。',{batch:port([0,.751,.044],Y),pull:port([.803,0,.106],Z,{parent:'door'})});
}
function rack(s){
  shelf(s,1.572,.886,[.212,.626,1.039,1.452],'teak',{slats:14,cross:true});
  for(const a of sides)s.rod('bronze',[a*.716,1.515,-.361],[a*.716,1.515,.358],.021,8);
  return work([0,1.039,.161],'木格条分层通风，交叉斜撑在背面。',{loaf:port([.282,.626,.041],Y),slices:port([-.284,1.039,.01],Y)});
}
function tools(s,i){
  if(i===1){
    s.tile('cut',[[-.236,-.487],[-.187,-.562],[.181,-.562],[.237,-.486],[.235,-.167],[.057,-.063],[-.057,-.063],[-.235,-.167]],.018,.036);
    s.rod('teak',[0,.029,-.176],[0,.035,.941],.032,9,.023);
    s.rod('old',[0,.029,-.094],[0,.031,-.026],.037,8);
    s.rod('sack',[0,.036,.721],[0,.035,.936],.031,8);
    s.box('oak',0,.018,-.536,.343,.027,.053);
    return hand([0,.035,.827],'薄木铲面朝 −Z，长柄留在炉外。',{loaf:port([0,.036,-.338],Y)});
  }
  if(i===2){
    s.tile('steel',[[-.116,-.09],[.116,-.09],[.113,.061],[-.107,.061]],.023,.008);
    s.box('edge',0,.022,-.09,.228,.008,.012,.001);
    s.rod('walnut',[-.114,.024,.054],[.117,.024,.054],.028,10);
    for(const k of sides)bolt(s,k*.073,.053,.054,.01);
    return hand([0,.049,.054],'短柄与薄钢刮板连成一件。');
  }
  if(i===3){
    s.rod('cut',[-.215,.058,0],[.215,.058,0],.058,14);
    for(const k of sides){
      s.rod('bronze',[k*.199,.058,0],[k*.232,.058,0],.059,12,.038);
      s.rod('teak',[k*.226,.058,0],[k*.352,.058,0],.021,10,.029);
      s.egg('walnut',k*.354,.058,0,.023,.033,.033,9,4);
    }
    return hand([.293,.058,0],'筒身端部收窄到两端握把。',{second:port([-.293,.058,0],Y)});
  }
  s.rod('teak',[0,.02,.153],[0,.02,-.06],.017,7,.009);
  s.rod('brass',[0,.02,-.019],[0,.02,-.076],.014,8);
  s.tile('edge',[[-.021,-.135],[.014,-.137],[.026,-.068],[-.015,-.052]],.019,.006);
  s.box('old',.002,.025,-.091,.012,.008,.047,.002);
  return hand([0,.02,.091],'割纹薄片在短木柄端，可从刮片和炉铲中分辨。');
}
function cuts(s,raw=false){
  // 割口沿团面的实际弧高铺开。两条焦壳夹住窄而略低的面芯，端点收细。
  const height=(x,z)=>{
    if(raw)return .063+.103*Math.sqrt(Math.max(.001,1-(x/.192)**2-(z/.288)**2));
    const r=Math.hypot(x,z);
    return r<=.128?.223-.022*r/.128:.201-(r-.128)*.04/.084;
  };
  for(const j of [-1,0,1]){
    const at=(i,side)=>{
      const a=i/5-1,x=.121*a-j*.029,z=.096*j+.037*a+side*.022*(1-a*a);
      return [x,height(x,z)+(side===0?.002:.003),z];
    };
    for(let k=0;k<10;k++){
      for(const side of [-1,1]){
        const pts=[at(k,0),at(k+1,0),at(k+1,side),at(k,side)];
        if(k===0)pts.pop();
        if(k===9)pts.splice(2,1);
        s.face(raw?'fresh':side===1?'blush':'crumb',pts,Y);
      }
    }
    for(const side of [-1,1]) {
      const pts=range(11,i=>at(i,side));
      s.tube(raw?'paste':side===1?'toastDark':'baked',pts,range(11,i=>.002+.004*sin(PI*i/10)),5);
    }
  }
}
function stock(s,i,rng){
  if(i===1){
    s.egg('paste',0,.093,0,.25,.135,.226,14,7);
    s.egg('crumb',-.051,.073,.084,.178,.104,.158,11,5);
    seeds(s,rng,'fresh',0,.115,0,.153,.123,16,.008);
    return goods([0,.213,0],'两块松软的生面团，撒粉局部聚集。','在制');
  }
  if(i===2){
    s.egg('crumb',0,.063,0,.192,.103,.288,16,7);
    cuts(s,true);
    return goods([0,.169,0],'浅色长坯，斜收的割口露面芯。','在制');
  }
  if(i===3){
    s.lathe(0,0,0,[[0,0,'roast'],[.182,0,'baked'],[.228,.049,'honeys'],[.244,.098],[.212,.161,'baked'],[.128,.201,'roast'],[0,.223]],22,{blend:true});
    cuts(s);
    return goods([0,.194,.124],'隆起处有焦褐色，割口内部保留麦色。','成品');
  }
  const pts=[[-.147,0],[.144,0],[.157,.084],[.147,.127],[.111,.161],[.043,.176],[-.055,.172],[-.136,.144],[-.161,.083]];
  for(let j=0;j<3;j++)s.pose([.027*j,.022+j*.046,0],[-half,0,.126*j],t=>{
    panel(t,'baked',pts,0,.044,'roast');
    const cut=pts.map(([x,y])=>[x*.91,y*.865+.011]),holes=[];
    for(let k=0;holes.length<21&&k<384;k++){
      const x=rng(-.109,.11),y=rng(.026,.122),r=rng(.0024,.013);
      if(holes.some(([a,b,q])=>Math.hypot(a-x,(b-y)*1.31)<r+q+.004))continue;
      holes.push([x,y,r,r*rng(.51,.89),7]);
    }
    cavity(t,'crumb',cut,.024,holes,1,.0018,'paste','toast');
    for(let k=0;k<cut.length;k++){
      const a=cut[k],b=cut[(k+1)%cut.length];
      t.face('honey',[[...a,.022],[...a,.024],[...b,.024],[...b,.022]],[b[1]-a[1],a[0]-b[0],0]);
    }
  });
  return goods([0,.138,-.084],'三片错开，断面独立于外皮，孔隙疏密不同。','成品');
}
export function bread(s,code,i,rng){return code===4?[oven,doughTable,proofer,rack][i-1](s):code===5?tools(s,i):stock(s,i,rng)}
