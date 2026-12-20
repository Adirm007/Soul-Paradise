import {S,X,NX,Y,Z,O,NY,NZ,steps,add,mul,rect,circle,TAU} from './kit.mjs';
import {PI,even,cloth,lace,rock,tube,studs,halfArc,planks,polarAt,cords,vessel,upright} from './common.mjs';
import {basket,bench,crock,cushion,sack,wheel,hoopX} from './props.mjs';
import {green,cream,stem,blade,ring,seed,gold} from './botany.mjs';
export function wagon(k,small=false){
  const r=small?.324:.369,w=small?.81:1.057,d=small?1.141:1.812;
  const base=r+.17,rim=base+(small?.241:.368);
  const axles=small?[0]:[-.603,.603];
  for(const z of axles){
    k.rod('iron',[-w/2-.244,r,z],[w/2+.244,r,z],.049,1.39,10);
    for(const side of S){
      const x=side*(w/2+.137);
      wheel(k,x,r,z,r,.102,k.far);
      k.block('iron',side*(w/2-.103),r+.038,z,.149,.148,.151,.012,.95);
    }
    k.port('axle'+z,[0,r,z],X,'轮轴中心线');
  }
  planks(k,0,base,0,w,d,.089,small?6:9,.89,0,k.far);
  for(const s of S){
    k.block('oak',s*(w/2-.103),base-.123,.047,.112,.119,d+.172,.008,.92,2);
    const x=s*(w/2-.032),h=(rim-base)/(small?2:3);
    for(const z of [-d*.5+.037,0,d*.5-.037]){
      k.block('oak',x,base+.155,z,.083,rim-base+.098,.086,.005,1.12,1);
      k.block('iron',x,rim-.014,z,.103,.064,.101,.004,1.21);
    }
    for(const y of even(small?2:3,rim-base,(base+rim)/2)){
      k.block('oak',x,y,0,.046,h-.011,d,.005,k.random(.83,1.14),2);
      k.block('oak',0,y,s*(d*.5-.025),w-.072,h-.009,.043,.005,k.random(.97,1.27),0);
      if(!k.far)for(const z of [-d*.5+.044,0,d*.5-.043])k.bolt(x+s*.043,y,z,.017,mul(X,s),'iron');
    }
    k.bar('oak',[s*.29,r+.082,d*.42],[s*.339,.396,d*.5+1.056],.073,.069,.006,1.22,X);
    k.rod('canvas',[s*.339,.396,d*.5+.866],[s*.339,.396,d*.5+1.062],.047,.94,7);
  }
  if(small)for(const x of S)k.rod('oak',[x*.301,0,.426],[x*.323,.404,.314],.032,1.11,7);
  k.port('goods',[0,base,0],Y,'货厢内底，独立装载');
  k.port('tow',[0,.396,d*.5+1.056],Z,'辕端');
  if(!small){
    k.port('canopy',[0,rim,0],Y,'篷座');
    k.port('brace',[0,0,d*.5+.817],Y,'辕杆支脚基点');
    k.info.goodsBox=[.91,1.64,.739];
  }
}
function convoy(k,n){
  if(n===1)wagon(k);
  if(n===2){
    const at=(a,v)=>[.555*Math.cos(a*PI),.09+.619*Math.sin(a*PI)-.038*Math.sin(v*4*PI)**2,(v-.5)*1.92];
    for(const z of [-.92,-.472,0,.472,.92]){
      halfArc(k,'oak',[0,.055,z],.54,.605,.032,1.26,12);
      for(const x of S)k.block('iron',x*.537,.026,z,.059,.109,.089,.005,1.26);
    }
    k.layerAt('roof',O,u=>{
      cloth(u,'canvas',at,14,12,[0,-.019,0],[1.05,.94,.82],1);
      for(const v of [0,.25,.5,.75,1])tube(u,'canvas',steps(15,j=>at(j/14,v)),.022,[.67,.38,.29],5);
      for(const s of S){
        u.block('felt',s*.558,.058,0,.023,.132,1.937,.006,1.26);
        for(const z of even(8,1.78))u.bolt(s*.57,.052,z,.014,mul(X,s),'copper');
      }
    });
    k.port('canopy',O,NY,'装在车厢篷座');k.port('opening',[0,.31,.96],Z,'车尾开口');
  }
  if(n===3){
    for(const s of S){
      k.bar('oak',[.197*s,0,0],[.06*s,.365,0],.089,.374,.008,.95);
      k.block('iron',s*.181,.034,0,.12,.069,.419,.007,.87);
    }
    // V 口承轴，不封死轴向。
    k.cut('iron',[[.264,-.147],[.264,.147],[.414,.147],[.414,.073],[.32,0],[.414,-.073],[.414,-.147]],-.174,.174,1.28,0);
    k.port('axle',[0,.37,0],X,'V 形座托轴');k.stand(.514);
  }
  if(n===4){
    for(const x of [-.336,.336]){
      k.slab('iron',x,0,0,.18,.041,.266,.007,.95);
      upright(k,x,.04,0,.323,.081);
      k.block('iron',x,.341,0,.113,.043,.138,.004,1.42);
    }
    k.block('oak',0,.126,0,.757,.061,.067,.008,.96,0);
    k.port('pole',[0,.363,0],Y,'双辕下缘，中心距 0.672');
  }
  return '停放状态，车头 +Z。车篷与载荷独立，不附人物或牲畜。轮轴座避让车轮，支脚放在双辕下。';
}
function refuge(k,n){
  if(n===1){
    for(const x of [-1.064,1.064]){
      k.rod('bark',[x,0,.649],[x,1.903,.649],.061,1.12,8,.049);
      k.bar('oak',[x,1.351,-.741],[x,1.974,.824],.089,.091,.007,1.09,X);
      k.rod('bark',[x,1.447,.649],[x,1.743,.298],.043,.96,7);
      cords(k,x,1.783,.649,.073,.123,4);
    }
    for(const z of [-.673,.65])k.rod('oak',[-1.16,1.641+z*.401,z],[1.16,1.641+z*.401,z],.061,.99,8);
    k.layerAt('roof',O,u=>{
      for(const x of even(12,2.454))u.bar('oak',[x,1.427,-.762],[x,2.079,.856],.065,.208,.006,u.random(.7,1.23),X);
      for(const x of [-1.182,1.182])u.bar('bark',[x,1.46,-.77],[x,2.117,.86],.077,.074,.009,.83,X);
    });
    k.port('back',[0,1.353,-.682],NY,'木墙承托');k.port('entry',[0,0,.651],Z,'前面敞开');
    k.stand(1.158);
  }
  if(n===2){
    for(const x of [-1.063,1.063])upright(k,x,0,0,1.359,.123,'bark',1.09);
    for(const y of even(8,1.337,.676))k.block('oak',0,y,0,2.104,.165,.088,.006,k.random(.63,1.08),0);
    k.bar('oak',[-1.046,.099,-.073],[1.014,1.263,-.073],.093,.076,.006,.927);
    k.port('back',[0,1.353,0],Y,'后沿接顶');k.port('hill',[0,.676,-.115],NZ,'背坡侧');
  }
  if(n===3){
    for(const x of [-.786,.786])k.rod('bark',[x,.092,-.434],[x,.092,.434],.096,.99,8);
    for(const z of even(k.far?10:17,.783))k.rod('bark',[-.927,.203,z],[.927,.212,z],k.far?.041:.027,k.random(.84,1.42),6);
    for(const s of S)k.rod('rope',[s*.777,.243,-.43],[s*.777,.243,.43],.021,1.23,6);
    k.port('bed',[0,.248,0],Y,'卧具安装面，沿 X');k.stand(1);
  }
  if(n===4){
    const at=(u,v)=>[(u-.5)*1.383,1.331*v,.032*Math.sin(PI*9*u)*(.35+v*.65)];
    cloth(k,'felt',at,18,5,[0,0,-.021],[1.33,1.18,1.077]);
    for(const y of [.07,1.277])k.rod('oak',[-.751,y,0],[.741,y,0],.032,1.22,8);
    for(const x of [-.676,.676])k.loop('rope',[x,1.31,0],.059,.08,.011,1,10);
    k.port('top',[0,1.318,0],Y,'侧挂沿轴');k.port('face',[0,.636,.026],Z,'背风面');
  }
  return '前口保持敞开，背墙沿 X。顶板、背墙、卧台和侧苫分件，不授予通行或露宿状态。';
}
function collection(k,n){
  if(n===1){
    sack(k,0,0,0,.227,.324,[1.36,.971,.48],'canvas',k.far);
    halfArc(k,'rope',[0,.294,0],.129,.184,.021,1.17);
    k.loop('copper',[0,.192,.176],.034,.042,.01,1.35,9);
    k.port('grip',[0,.478,0],Y,'兜带');
  }
  if(n===2){
    for(const x of [-.636,.636]){
      for(const t of S)k.rod('bark',[x,0,.319*t],[x,1.128,-.041*t],.032,1.11,6);
      cords(k,x,.992,0,.063,.094,3);
    }
    k.rod('oak',[-.749,1.019,0],[.749,1.019,0],.036,1.19,8);
    k.layerAt('stock',O,u=>{
      for(const x of even(4,1.08)){
        u.loop('rope',[x,.963,0],.042,.106,.011,1.16,9,X);
        for(const z of even(k.far?4:8,.12))blade(u,[x,.898,z],u.random(0,TAU),.14,-u.random(.217,.438),.025,
          u.random()>.42?green:gold,{bend:.02,far:true});
        cords(u,x,.852,0,.061,.049,2);
      }
    });
    k.port('hang',[0,.983,0],NY,'悬束轴线');k.stand(.715);
  }
  if(n===3){
    crock(k,'canvas',0,0,0,.132,.364,[1.36,1.37,1.22],'tub',k.far);
    for(const y of [.034,.298])k.band('bark',y,.032,.139,.029,1.11,12);
    k.block('bark',0,.174,.128,.052,.336,.017,.004,1.23,1);
    for(const y of even(8,.288,.174))k.bar('rope',[-.029,y,.141],[.029,y+.014,.141],.011,.009,0,1.57);
    k.port('mouth',[0,.364,0],Y,'筒口');
  }
  if(n===4){
    basket(k,0,0,0,.323,.137,k.far,true);
    k.layerAt('stock',O,u=>{
      for(const a of even(5,TAU)){
        const p=polarAt(O,.169,a,.041);
        u.rod('canvas',p,add(p,[0,.126,0]),.032,1.22,6);
        seed(u,add(p,[0,.136,0]),.089,.045,.09,[1.03,.431,.27],'bloom',7);
      }
    },false);
    k.port('goods',[0,.021,0],Y,'筐内底');k.port('grip',[0,.366,0],Y,'柳条提梁');
  }
  return '容具独立，采集表现由 stock 或外置陈列控制。画面不记录采集数量或结算。';
}
function desert(k,n){
  if(n===1){
    const at=(u,v)=>[(u-.5)*2.37,.986-.519*u+.11*(2*v-1)**2-.084*Math.sin(PI*u),(v-.5)*1.723];
    for(const u of [0,1])for(const v of [0,1]){
      const a=at(u,v),b=[a[0]+(u-.5)*.61,.028,a[2]*1.24];
      k.rod('bark',[a[0],0,a[2]],add(a,[0,.034,0]),.034,.94,7);
      lace(k,a,b,.029,.013);
      k.port('anchor.'+u+'.'+v,b,Y,'绷绳接砂锚');
    }
    k.layerAt('roof',O,u=>{
      cloth(u,'canvas',at,12,9,[0,-.019,0],[1.17,.852,.577],-1);
      for(const j of [0,.5,1])tube(u,'canvas',steps(13,i=>at(i/12,j)),.021,[.96,.379,.22],5);
    });
    k.port('wind',O,X,'沿 +X 压低背风端');k.stand(1.322);
  }
  if(n===2){
    crock(k,'brick',0,-.298,0,.247,.604,1.21);
    k.band('canvas',.112,.042,.236,.04,[1.1,1.01,.79],15);
    for(const s of S)k.loop('rope',[s*.199,.161,0],.062,.076,.018,1.15);
    k.port('mouth',[0,.306,0],Y,'壶口，砂面上方保留至少 0.1');k.port('depth',[0,-.298,0],NY,'埋砂底');
    k.stand(.549);k.info.burial=[.16,.41];
  }
  if(n===3){
    for(const z of [-.362,.362]){
      k.sweep('oak',[[-.911,.233,z],[-.82,.072,z],[-.603,.047,z],[.828,.047,z]],rect(-.05,-.043,.1,.086,.009),1.22,Z);
      for(const x of [-.506,.506])upright(k,x,.073,z,.187,.076);
    }
    planks(k,0,.32,0,1.46,.891,.079,7,1.06,2,k.far);
    for(const x of [-.656,.656])for(const z of [-.391,.391])upright(k,x,.301,z,.339,.061,'oak',1.25);
    for(const z of [-.391,.391])lace(k,[-.656,.578,z],[.656,.578,z],.057,.021);
    k.port('goods',[0,.32,0],Y,'货架底');k.port('wind',O,X,'橇鼻朝 −X');
  }
  if(n===4){
    k.rod('oak',[0,-.09,-.318],[0,-.09,.319],.054,1.13,7);
    k.rod('iron',[-.099,-.392,0],[.035,.132,0],.032,1.33,7);
    k.loop('iron',[.034,.124,0],.067,.071,.017,1.41,10);
    for(const z of [-.198,.198])lace(k,[.027,.113,0],[0,-.079,z],.034,.016);
    k.port('ring',[.034,.123,0],X,'受力环');k.port('bar',[0,-.09,0],NY,'横埋木');k.info.burial=[.34,.451];
  }
  return '正风向 +X，低顶和砂橇共同迎风。营具根对砂面，埋深依据具体砂层调整，水罐留开口。';
}
export const outpost={6:convoy,7:refuge,8:collection,16:desert};
