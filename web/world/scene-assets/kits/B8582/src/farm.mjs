import {S,X,NX,Y,NY,Z,NZ,O,TAU,steps,add,mul,rect,circle} from './kit.mjs';
import {PI,even,lace,planks,rock,studs,cords,tube,vessel,halfArc,polarAt,cloth,upright} from './common.mjs';
import {wheatTint} from './rows.mjs';
import {crock,hoopX,trough,bench} from './props.mjs';
import {green,lime,pine,dry,cream,gold,mauve,stem,seed,head,runners,ring,rosette,blade,beanPod,plus} from './botany.mjs';
import {wagon} from './outpost.mjs';
import {ridgeY,rows,field} from './rows.mjs';
function grain(k,n){
  // 以垄中心的实际支撑面为 0。多株带沿 X，收割时整件撤去。
  const count=n===2?7:n===3?5:k.far?10:17;
  const stations=even(count,n===2?.322:n===3?.421:1.94);
  for(const x of stations){
    const z=k.random(-.049,.049),p=[x,0,z],h=n===3?k.random(.178,.315):k.random(.463,.758);
    const fallen=n===4;
    const dir=fallen?x*PI*.71:.04;
    const end=plus(p,dir,fallen?.346:.046,fallen?.112:h);
    const knee=[x,h*(fallen?.112:.55),z];
    stem(k,[p,knee,end],[.009,.008,.004],n===3?green:wheatTint,4);
    for(const a of [dir-1.113,dir+1.077]){
      blade(k,add(p,[0,.043,0]),a,n===3?.09:.137,n===3?h:.039,.012,n===3?lime:dry,{bend:.069,far:true,shape:'spike'});
    }
    if(n!==3){
      for(let j=0;j<(k.far?3:6);j++){
        const v=j*(k.far?.031:.021),side=j%2?1:-1;
        const b=plus(end,dir,fallen?v:.005,fallen?.02:v);
        if(n===2){
          const q=add(b,[side*(.051+v*.24),.019,j%3*.015]);
          stem(k,[b,q],.004,gold,3);seed(k,q,.012,.029,.011,[.94,.732,.323],'bloom',4);
        }else{
          const q=plus(b,dir+PI*.5,.013*side);
          seed(k,q,.016,.024,.014,wheatTint,'bloom',4);
          if(!k.far)stem(k,[q,plus(q,dir+side*.886,.036,.058)],[.003,.0011],cream,3);
        }
      }
      stem(k,[end,plus(end,dir,fallen?.105:.011,fallen?.017:.122)],[.006,.002],gold,3);
    }
  }
  k.port('ridge',O,NY,'叠在垄顶或茬地');k.info.rowPitch=.5;
  if(n===1)for(const s of S)k.port(s===1?'E':'W',[s,0,0],mul(X,s),'麦带延长线');
  return '整件为作物上层，可从保留残茬的 CMP-09 撤下。麦带、燕麦、幼苗和倒伏区域分别取用。';
}
function vegetables(k,n){
  if(n===1){
    seed(k,[0,.149,0],.162,.145,.148,[.66,.86,.39],'leaf',10);
    for(let j=0;j<(k.far?8:16);j++){
      const a=j*2.39996,t=j/(k.far?8:16),r=.235-.19*t;
      blade(k,[0,.019,0],a,r,.09+t*.178,.084-.043*t,j%2?green:lime,
        {shape:'lobed',bend:.123,twist:.489,fold:.64,far:k.far});
    }
  }
  if(n===2){
    for(const x of [-.158,.013,.17]){
      seed(k,[x,.007,0],.058,.046,.061,[1.47,.471,.081],'bloom',7);
      ring(k.far?4:6,(a,i)=>{
        const p=[x,.032,0],q=plus(p,a,k.random(.054,.143),k.random(.127,.28));
        stem(k,[p,q],[.006,.003],green,4);
        for(const s of S)for(let j=0;j<(k.far?1:3);j++){
          const b=add(q,[(x-q[0])*j*.194,-j*.041,-q[2]*j*.25]);
          blade(k,b,a+s*.86,.064,.034,.016,lime,{bend:.012,far:true,shape:'lobed'});
        }
      });
    }
  }
  if(n===3){
    for(const x of [-.316,.316]){
      for(const z of S)k.rod('bark',[x,0,.148*z],[x,1.123,-.025*z],.023,1.01,6);
      cords(k,x,.995,0,.052,.081,3);
      const path=steps(17,i=>{
        const p=polarAt(O,.049,i*TAU/7);
        return [x+p[0],i*.063,p[2]+.148*(1-i/16)];
      });stem(k,path,.012,green,4);
      for(let i=3;i<=15;i+=3)blade(k,path[i],2.399*i,.113,.032,.047,i%2?green:lime,{shape:'heart',bend:.04,far:k.far});
    }
    k.rod('oak',[-.457,1.032,0],[.457,1.032,0],.026,.99,7);
    k.layerAt('stock',O,u=>{for(const s of S)for(const t of S)beanPod(u,[.316*s,.736,.093],t,k.far);});
  }
  if(n===4){
    const p=steps(12,i=>[i*.102-.548,.038,.113*Math.sin(i*1.18)]);
    stem(k,p,.015,green,5);
    for(let i=1;i<11;i+=2)blade(k,p[i],i*2.168,.17,.07,.076,pine,{bend:.074,shape:'lobed',twist:.29,far:k.far});
    k.layerAt('stock',O,u=>{
      for(const x of [-.246,.277]){
        ring(k.far?6:9,a=>seed(u,polarAt([x,.139,0],.099,a),.087,.128,.085,
          u.random()<.36?[1.46,.53,.097]:[1.16,.39,.086],'bloom',5));
        stem(u,[[x,.192,0],[x,.273,0],[x+.035,.31,.039]],[.019,.016,.009],green,5);
      }
    });
  }
  k.port('ridge',O,NY,'垄顶中心，避开两侧水沟');k.info.rowPitch=.5;
  return '沿 X 放在独立垄顶。叶盘和果实使用分色与不同俯视轮廓。豆荚与南瓜可切换 stock。';
}
export const grapeHooks=[[-.536,.991,.113],[.065,.895,.116],[.604,1.007,.123]];
function vines(k,n){
  if(n===1){
    for(const x of [-.893,.893]){
      upright(k,x,0,0,1.396,.083,'oak',1.03);
      cords(k,x,1.238,0,.061,.066,3);
      k.bar('oak',[x,1.063,-.144],[x,1.063,.153],.06,.056,.006,1.19,Y);
    }
    for(const y of [.426,.836,1.273])lace(k,[-1,y,0],[1,y,0],.027,.011,'iron',1.46,12);
  }else if(n===2){
    const path=[[-.806,0,.034],[-.788,.368,.061],[-.839,.616,.067],[-.639,.932,.043],[-.386,1.129,.053],[.297,.956,.041],[.731,1.159,.041],[1,1.265,0]];
    tube(k,'bark',path,[.047,.039,.042,.031,.027,.021,.014,.008],1.14,6);
    stem(k,[path[3],[-.942,1.231,.078],[-1,1.265,0]],.012,pine,5);
    for(let i=3;i<path.length-1;i++){
      const p=path[i],q=path[i+1];
      for(let j=0;j<(k.far?3:6);j++){
        const u=j/(k.far?3:6),pt=add(mul(p,1-u),q,u);
        const a=i*2.38+j*1.067;
        const base=plus(pt,a,.067,.062);
        stem(k,[pt,base],.007,green,3);
        blade(k,base,a,.139,-.056,.075,i%2?green:lime,{bend:.069,shape:'lobed',fold:.26,far:k.far,twist:.19});
      }
    }
    for(const [i,p] of grapeHooks.entries()){
      stem(k,[path[[4,5,6][i]],p],[.01,.006],green,4);
      k.port('fruit'+i,p,NY,'独立果穗挂点');
    }
  }else if(n===3){
    stem(k,[O,[.013,-.077,0],[0,-.304,0]],[.008,.006,.003],green,4);
    for(let j=0;j<4;j++)ring(6-j,(a,i)=>{
      const center=polarAt([0,-.087-j*.055,0],.083-j*.022,a+j*.73);
      seed(k,center,.044,.047,.044,i%2?[.38,.193,.48]:[.254,.172,.53],'bloom',k.far?5:7);
    });
    seed(k,[0,-.307,0],.039,.044,.042,[.31,.169,.45]);
    k.port('fruit',O,Y,'穗柄，向下悬挂');
  }else{
    tube(k,'bark',[[-.086,0,0],[-.079,.244,.037],[.079,.373,0],[.088,.594,.031]],[.044,.041,.032,.024],1.1,7);
    for(const s of S)k.rod('bark',[.016,.319,.021],[s*.192,.45,.064*s],.023,1.19,7,.013);
    k.port('prune',[.088,.594,.031],Y,'可见修枝面');
  }
  if(n<3)for(const s of S)k.port(s===1?'E':'W',[s,n===1?1.273:1.265,0],mul(X,s),'葡萄架延长线');
  return '双柱棚架和藤蔓沿 X 每 2 格续接。果穗对准藤上的独立挂点，修枝后可改放残梗。';
}
function granary(k,n){
  if(n===1){
    const slope=trough(k,.646,2.24,.161,1.264,.286,'oak',1.08);
    for(const x of [-.898,.872])for(const s of S){
      upright(k,x,0,s*.306,slope(x)-.049,.087);
      k.bar('oak',[x,0,s*.306],[x+.207,slope(x+.207)-.091,s*.306],.063,.056,.006,.91);
    }
    k.port('in',[-1.12,1.55,0],NX,'草捆入口');k.port('out',[1.12,.286,0],X,'卸料端');
  }else if(n===2){
    vessel(k,'iron',0,0,0,[[.139,.01],[.179,.01],[.179,1.676],[.371,2.03],[.339,2.063],[.146,1.72],[.139,.01]],1.26,14);
    for(const y of [.071,.691,1.526])k.band('copper',y,.072,.206,.046,1.12,12);
    for(const y of [.362,1.296])k.block('iron',0,y,-.233,.14,.082,.238,.005,1.12);
    k.port('in',[0,2.063,0],Y,'上漏斗');k.port('out',[0,.01,0],NY,'下料口');k.port('wall',[0,.842,-.352],NZ,'墙托板');
  }else if(n===3){
    k.rod('stone',[0,0,0],[0,.193,0],.812,1.09,18);
    for(const a of even(22,TAU))k.turn(a,O,()=>k.block('oak',0,1.184,.717,.209,2.013,.079,.005,k.random(.84,1.18),1));
    for(const y of [.24,.827,1.478,2.062]){
      k.band('iron',y,.092,.787,.043,1.48,22);
      if(!k.far)for(const a of even(11,TAU))k.turn(a,O,()=>k.bolt(0,y+.047,.785,.018,Z,'copper'));
    }
    vessel(k,'shale',0,0,0,[[.733,2.142],[.836,2.16],[.831,2.21],[.162,2.784],[.124,2.784],[.713,2.161]],1.14,18);
    k.port('vent',[0,2.784,0],Y,'帽口');k.port('base',O,NY,'独立仓底');
  }else{
    k.band('iron',0,.101,.15,.024,1.4,12);
    for(const a of even(6,TAU))k.turn(a,O,()=>k.block('iron',0,.133,.139,.027,.174,.026,.002,1.6));
    vessel(k,'copper',0,0,0,[[0,.192],[.264,.192],[.269,.222],[.03,.374],[0,.371]],.91,12);
    k.port('vent',O,NY,'通风帽安装环');
  }
  return '滑槽只作送料件。上口和低端分开。筒仓可独立扣通风帽，粮流与库存由调用端控制。';
}
function yard(k,n){
  if(n===1){
    for(const x of [-.693,.691])for(const s of S)k.rod('bark',[x,0,s*.371],[x,1.243,-s*.067],.042,1.22,7);
    k.rod('oak',[-.772,1.094,0],[.778,1.094,0],.047,1.1,7);
    k.layerAt('stock',O,u=>{
      for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
        const z=(j-1+i*.5)*.327,y=.183+.313*i;
        u.rod('straw',[-.634,y,z],[.641,y,z],.19,u.random(.86,1.22),10);
        for(const x of [-.271,.269])hoopX(u,'rope',x,y,z,.198,.033,.015,.87,12);
      }
    });
  }else if(n===2)wagon(k,true);
  else if(n===3){
    crock(k,'stone',0,0,0,.357,.181,1.08,'pan',k.far);
    k.layerAt('water',O,u=>u.rod('tessera',[0,.081,0],[0,.112,0],.245,[.43,.71,.93],15),false);
    k.port('mouth',[0,.181,0],Y,'浅盆开口');
  }else{
    bench(k,1.09,.438,.787,5,k.far,false);
    for(const x of [-.477,.477]){
      for(const z of [-.331,.331])upright(k,x,.433,z,.661,.067);
      for(const z of even(4,.55))upright(k,x,.438,z,.579,.031);
    }
    for(const y of even(5,.53,.722))k.block('oak',0,y,-.349,1.034,.097,.057,.005,1.02,0);
    for(const x of [-.437,-.316,-.203,.203,.316,.437])upright(k,x,.447,.336,.598,.037);
    for(const s of S)k.bar('oak',[0,1.319,.017],[s*.651,.97,.017],.067,.949,.007,1.21,Z);
    k.block('bark',0,1.324,0,.088,.089,.982,.006,1.11,2);
    k.port('entry',[0,.438,.337],Z,'空架开口，宽 0.369');
  }
  k.stand(n===2?2.009:.811);
  return '院内空设施，无三维生物。草捆与浅水可撤，架车按停放占地避让辕杆。';
}
export const farming={9:field,10:grain,11:vegetables,12:vines,13:granary,14:yard};
