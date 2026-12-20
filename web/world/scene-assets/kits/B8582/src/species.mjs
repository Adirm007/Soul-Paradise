// 形态来自各委托描述。不同菌体、茎节和果荚用不同的空间拓扑。
import {Y,Z,S,O,TAU,steps,add,mul} from './kit.mjs';
import {PI,rock,even,tube} from './common.mjs';
import {green,blue,lime,wine,pine,cream,gold,mauve,dry,stem,plus,ring,seed,blade,head,rosette,hollow,runners,beanPod} from './botany.mjs';
function stipa(k,{fine,young,dried}){
  const q=k.random;
  rock(k,'earth',[0,-.011,0],.156,.041,.126,.92,5,true);
  ring(fine?20:10,(a,i)=>{
    const h=q(.29,.638),r=q(.073,.264),p=plus(O,a,r,h);
    blade(k,O,a,r,h,.013,i%3?[.91,.71,.28]:[.72,.46,.16],{shape:'spike',bend:.044,far:true});
    if(i%3===0&&!young){
      const tip=plus(p,a,.026,.078);
      stem(k,[p,tip],[.009,.004],gold,4);
      for(const s of S)stem(k,[tip,plus(tip,a+s*.92,.043,.072)],[.005,.0018],cream,3);
    }
  });
}
function ash(k,{fine,young}){
  for(let i=0;i<(fine?12:8);i++){
    const a=i*2.39,x=k.random(.083,.175),h=k.random(.127,.25);
    const tip=blade(k,[0,.012,0],a,x,h,.041,[.45,.65,.46],{shape:'sword',thick:fine?.012:0,bend:.057,far:!fine});
    if(fine&&i%2)seed(k,add(tip,[0,-.009,0]),.012,.009,.013,[.83,.86,.8],'leaf',4);
  }
  for(const u of S)blade(k,O,u*.68,.036,.268,.029,[.76,1,.48],{bend:.008,shape:'spike'});
  if(fine)ring(8,(a,i)=>rock(k,'crystal',plus(O,a,.082),.041,.042,.041,.72,4,true));
}
function sedum(k,{fine,young}){
  ring(fine?8:4,(a,i)=>rock(k,i%2?'shale':'stone',plus(O,a,.126,-.011),.088,.043,.073,.69,5,true));
  rosette(k,[0,.02,0],16,.227,.155,[.31,.74,.54],!fine,'petal');
  if(!young)for(const s of S)blade(k,[.065*s,.048,0],s*1.13,.174,-.014,.028,[.87,.51,.38],{bend:.012,shape:'sword',far:true});
}
function agave(k,{fine,young,dried}){
  rock(k,'bark',[0,-.009,0],.168,.118,.154,1.1,7,true);
  ring(fine?15:9,(a,i)=>{
    const t=k.random(.13,1),r=.319-.218*t,h=.118+t*.369;
    const tip=blade(k,[0,.052,0],a,r,h,.044,[.29,.62,.61],{bend:.066,shape:'sword',fold:.73,far:!fine});
    stem(k,[tip,plus(tip,a,r*.093,.056)],[.008,.0018],dry,4);
  });
  if(!young&&!dried){
    stem(k,[O,[.018,.507,0],[.029,.957,.037]],[.025,.019,.008],lime,6);
    ring(fine?10:5,(a,i)=>{
      const u=[.021,.612+i*(fine?.031:.061),.016],end=plus(u,a,.121-i*.007,.039);
      stem(k,[u,end],[.009,.004],lime,4);seed(k,end,.025,.049,.025,gold);
    });
  }
}
function tumble(k,{fine,young}){
  stem(k,[O,[.021,.133,0]],[.012,.019],dry,5);
  ring(fine?13:8,(a,i)=>{
    const q=plus(O,a,.117,.111),p=plus(O,a+.17,.206,.244),u=plus(O,a+.313,.14,.391);
    const v=plus(O,a+.714,.052,.428);
    stem(k,[[.021,.079,0],q,p,u,v],[.011,.01,.008,.005,.002],i%2?dry:gold,4);
    if(fine||i%3===0)for(const s of S){
      const j=plus(p,a+s*1.28,.105,.046);
      stem(k,[p,j,plus(u,a+s*1.67,.067,.026)],[.005,.004,.0015],dry,3);
    }
  });
}
function cup(k,{fine,young,dried}){
  const red=dried?dry:[1.12,.25,.29],inside=[.25,.054,.103];
  hollow(k,O,[[0,.044,0,[.41,.16,.14]],[.052,.054,.006,red],[.107,.106,.013,red,.008],
    [.177,.132,.021,[1.4,.48,.29],.033],[.181,.117,.021,[1.32,.709,.429],.032],
    [.139,.103,.018,[.671,.168,.194],.017],[.076,.056,.007,inside],[.067,.044,.007,inside]],fine?15:9,k.random(0,TAU));
  if(fine)ring(5,(a,i)=>seed(k,plus(O,a,.081,.087),.009,.013,.009,[1.1,.588,.339],'bloom',4));
}
function curtain(k,{fine}){
  // Z=0 贴墙，分层菌盖包裹岩缝，须沿重力下垂。
  for(let j=0;j<3;j++){
    const p=[(j-1)*.114,.046*(j%2),.054],h=k.random(.179,.39);
    seed(k,p,.137,.072,.098,[.97,1.18,1.36],'bloom',fine?9:6);
    for(const x of even(fine?10:6,.205,p[0])){
      const z=.107+k.random(-.032,.031),l=h*k.random(.64,1.21);
      stem(k,[[x,p[1],z],[x+.009,-.094,z+.018],[x-.004,-l,z+.033]],[.016,.011,.002],
        k.random()<.27?[.59,.63,.79]:cream,4,'bloom');
    }
  }
}
function glasswort(k,{fine,young,dried}){
  const branch=(base,a,h,r,joints,depth)=>{
    let start=base;
    for(let j=0;j<joints;j++){
      const p=plus(start,a,r,h),mid=plus(start,a,r*.65,h*.65);
      const tint=j===joints-1?[.98,.31,.29]:j%2?[.48,.81,.33]:green;
      stem(k,[start,mid,p],[.009,.025,.013],tint,fine?6:4);
      if(depth===0&&(fine||j===1)&&j>0&&j<joints-1)branch(mid,a+j*2.12,h*.71,.046,2,1);
      if(dried)stem(k,[mid,plus(mid,a+.79,.034,.019)],[.008,.002],dry,3);
      start=p;
    }
  };
  ring(4,(a,i)=>branch(O,a,.082,.039,3+i%2,0));branch(O,.4,.094,.007,5,0);
  if(fine)ring(7,(a,i)=>rock(k,'salt',plus(O,a,.09,-.005),.034,.036,.047,1.13,4,true));
}
function ivy(k,{fine,young}){
  let last=O;
  for(let i=0;i<7;i++){
    const p=[Math.sin(i*.766)*.068,.095+i*.099,.012],s=i%2?1:-1;
    stem(k,[last,p],[.012,.009],pine,5);last=p;
    const f=1-i*.081,tip=add(p,[s*.074*f,.044,.032]);
    stem(k,[p,tip],[.006,.003],green,4);
    // 三枚连叶沿正面铺开，根须留在背面。
    for(const j of fine?[-1,0,1]:[0]){
      blade(k,tip,PI/2+j*.73,.049*f,-(j?.073:.105)*f,.059*f,
        j?green:lime,{shape:'heart',fold:.09,bend:.022*f,far:!fine,twist:j*.17});
    }
    if(i%2)stem(k,[p,add(p,[-.044,.039,-.024])],[.009,.002],dry,4);
  }
}
function dodder(k,{fine}){
  for(const s of S){
    const start=[s*.067,0,.047],path=runners(k,start,.703,.053,s===1?[1.48,.51,.094]:[1.1,.33,.15],!fine,s);
    for(let i=2;i<path.length;i+=fine?4:3){
      const p=path[i],q=[p[0],p[1]+.007,.004];
      stem(k,[p,q],[.006,.011],gold,4);seed(k,q,.018,.014,.009,wine);
    }
  }
  tube(k,'leaf',[[-.074,.071,.035],[.133,.252,.058],[.043,.52,.034],[-.086,.72,.115]],.007,gold,4);
}
function nectar(k,{fine,young,dried}){
  rosette(k,O,7,.171,.282,pine,true,'sword',true);
  if(young)return;
  for(const s of fine?[-1,0,1]:[0,1]){
    const h=s?.51:.813;
    const at=t=>[s*t*t*.119+.058*t*t*t,t*h,.074*s*t];
    stem(k,[O,at(.4),at(.75),at(1)],[.015,.012,.009,.005],green,4);
    for(let i=0;i<(fine?13:7);i++){
      const u=i/(fine?12:6),a=i*2.381,p=at(.634+.366*(1-(1-u)**1.63));
      const f=1-.54*u,tip=plus(p,a,.041*f,-.007);
      stem(k,[p,tip],.004,green,3);
      seed(k,tip,.024*f,.037*f,.022*f,i%4?mauve:[1.12,.73,.42],'bloom',fine?6:4);
    }
  }
}
function pitcher(k,{fine,young,dried}){
  ring(6,(a,i)=>blade(k,O,a,.144,.069,.025,i%2?dry:green,{bend:.034,far:true}));
  const q=fine?3:2;
  ring(q,(a,i)=>{
    const h=.414-.071*i,o=plus(O,a,.034);
    hollow(k,o,[[0,.021,0,pine],[h*.42,.046,.034,green],[h*.81,.057,.088,lime],
      [h*.971,.087,.121,wine,.006],[h,.083,.121,[1.24,.39,.23],.006],
      [h,.066,.121,[1.51,.71,.26],.006],[h*.912,.057,.115,[.54,.16,.21]],
      [h*.543,.038,.059,[.073,.095,.062]]],fine?12:8,a,'leaf');
    const stalk=plus(o,a,.051,h-.005),hinge=plus(o,a,.032,h+.052);
    stem(k,[stalk,hinge],[.011,.009],wine,4);
    blade(k,hinge,a,.137,.046,.06,[.55,.81,.29],{bend:.038,shape:'petal',far:!fine});
  });
}
function cleft(k,{fine,young,dried}){
  for(const s of S){
    rock(k,'shale',[s*.126,-.009,.02],.136,.074,.26,.87,6,true);
    seed(k,[s*.057,.073,0],.062,.083,.096,[.62,.74,.58],'leaf',8,s*.014);
    if(fine)for(let j=0;j<6;j++)seed(k,[s*(.055+k.random(-.021,.021)),.151,k.random(-.043,.048)],.009,.004,.007,pine,'leaf',4);
  }
  if(!young&&!dried){stem(k,[O,[0,.206,0]],.012,lime);head(k,[0,.206,0],.095,cream,.17,!fine);}
}
function plantain(k,{fine,young}){
  ring(fine?9:6,(a,i)=>{
    const p=blade(k,O,a,.271,.067,.078,i%2?green:pine,{bend:.096,fold:.44,twist:.106,shape:'oval',far:!fine});
    if(fine)for(const j of S){
      const mid=plus(O,a,.137,.105),off=plus(mid,a+PI/2,.038*j);
      stem(k,[O,off,p],[.003,.004,.0012],lime,3);
    }
  });
  if(!young)for(const s of S){
    const p=[.039*s,.413,.063*s];
    stem(k,[O,p],[.011,.005],green,4);
    for(let i=0;i<7;i++)seed(k,add(p,[s*.006*i,.019*i,0]),.016,.022,.017,i%2?dry:gold,'bloom',4);
  }
}
function balm(k,{fine,young,dried}){
  const end=[.044,.493,.012];
  stem(k,[O,[.017,.213,0],end],[.022,.018,.015],green,6);
  for(let j=0;j<4;j++)for(const s of S){
    const a=j*1.429+(s===1?PI:0),p=[.008*j,.084+.108*j,.004*j],r=.187-j*.019;
    const tip=blade(k,p,a,r,.071,.064-.006*j,[.34,.77,.39],{bend:.063,shape:'oval',thick:fine?.009:0,far:!fine});
    if(fine)for(let i=1;i<5;i++){
      const h=i/5,base=plus(plus(p,a,h*r,.071*h+.252*h*(1-h)-.009),a+PI/2,s*.052*Math.sin(h*PI));
      stem(k,[base,add(base,[.002,.013,.002])],[.002,.0007],cream,3);
    }
  }
  if(!dried&&!young)seed(k,add(end,[.012,.012,.006]),.021,.036,.024,[1.15,1.34,1.1],'sap',7);
}
function daisy(k,{fine,pressed,dried,young}){
  rosette(k,O,8,.133,.084,green,true,'oval',true);
  if(young||dried)return;
  const p=[.033,.181,.021];
  stem(k,[O,[.036,.094,.016],p],[.008,.006,.005],green,4);
  head(k,p,.099,cream,pressed?1.39:.212,!fine);
}
function bean(k,{fine,young,dried}){
  const line=runners(k,[0,0,.038],.807,.046,green,!fine);
  for(const i of fine?[4,10,15,20]:[2,5,7]){
    const p=line[i],a=i%2?.34:2.87;
    const joint=plus(p,a,.076,.042);stem(k,[p,joint],.007,green,3);
    for(const d of [-1,0,1])blade(k,joint,a+d*.93,.112,-.033,.048,d?green:lime,{bend:.047,shape:'heart',far:!fine});
    if(!young&&!dried&&p[1]>.37)for(const s of S)beanPod(k,joint,s,!fine);
  }
}
function roots(k,{fine,young}){
  ring(fine?13:7,(a,i)=>{
    const base=plus(O,a,k.random(.024,.162),.022),h=k.random(.24,.737);
    const p=plus(base,a,.043,-.09),q=plus(p,a-.63,.052,-h*.49),tip=plus(q,a+.41,.034,-h*.41);
    stem(k,[base,p,q,tip],[.021,.015,.008,.002],i%3?cream:dry,4,'bloom');
    for(const s of S)stem(k,[q,plus(q,a+s*1.44,.046,-.073),plus(tip,a+s*1.61,.091,.023)],[.006,.003,.001],cream,3,'bloom');
  });
}
export const forms={3:stipa,4:ash,14:sedum,15:agave,16:tumble,19:cup,20:curtain,21:glasswort,25:ivy,26:dodder,
  27:nectar,28:pitcher,29:cleft,31:plantain,32:balm,33:daisy,34:bean,35:roots};
