// 桥上与桥侧。跨心沿 X 延展，桥头接板从本地 x=0 向 +X 接岸。
// 端坡在下岸一端低 0.12。沟渠双线净宽与平桥分开登记。
import {S,O,X,NX,Y,NY,Z,NZ,steps,socket,add,mul,rect,chamfer,circle,TAU} from './kit.mjs';
import {PI,even,drawLayer,rock,tube,studs,planks,cords,lace} from './common.mjs';
export const approach=.68,rampRun=.72;
export const lanes=id=>id===14?[-.573,.573]:[0];
export const deckWidth=id=>id===14?.52:1.58;
export function edgePorts(id,x,dir,name,y=0){
  const v=dir>0?X:NX;
  const p=lanes(id).map(z=>({...socket(name+(z?(z>0?'.S':'.N'):''),[x,y,z],v,'可走接面轴线'),width:deckWidth(id)}));
  if(id===14)p.push({...socket('flume.'+name,[x,y-.197,0],v,'引水槽底，不作脚点'),width:.376});
  return p;
}
function stonework(k,id,a,b,far){
  const L=b-a,x=(a+b)/2,drain=id===14;
  if(drain){
    k.block('shale',x,-.213,0,L,.032,.407,0,[.68,.87,1.16]);
    for(const side of S){
      k.block('stone',x,-.105,.223*side,L,.248,.07,.005,.96);
      k.block('shale',x,-.089,.188*side,L,.035,.009,0,[.48,.75,.93]);
      k.block('stone',x,-.096,.622*side,L,.085,.743,0,.78);
      for(const q of even(Math.ceil(L/.42),L,x)){
        const w=L/Math.ceil(L/.42);
        k.slab('stone',q,-.065,.623*side,w-.002,.065,.739,far?0:.006,k.random(.93,1.25));
        if(!far)k.block('stone',q,.015,.224*side,w-.008,.044,.094,.006,1.37);
      }
    }
  }else{
    k.block('shale',x,-.085,0,L,.162,1.89,.003,.76);
    for(let j=0;j<4;j++){
      const lo=-.957+j*.4785;
      const pts=[[lo,a],[lo+.4785,a],[lo+.4785,b],[lo,b]];
      k.cut('shale',pts,-.029,0,k.random(.89,1.29),1);
    }
    for(const side of S){
      const n=Math.ceil(L*3.2);
      for(const u of even(n,L,x)){
        rock(k,'shale',[u,-.188,side*.913],L/n*1.11,.198,.196,k.random(.71,1.22),6,far);
        if(!far)k.cut('stone',[[.8*side,u-.037],[.916*side,u+.062],[.73*side,u]],-.013,.003,.7,1);
      }
    }
  }
}
function timberDeck(k,id,a,b,far){
  const L=b-a,x=(a+b)/2,root=id===9,high=id===16;
  k.block(root?'bark':id===12?'iron':'oak',x,-.102,0,L,.07,1.904,0,root?.64:.66,0);
  if(root){
    // 五股大根用削平的上缘承托，两端小楔嵌进真实的拼缝。
    for(const z of even(5,1.85)){
      const path=steps(8,i=>[a+L*i/7,-.112+.017*Math.sin(i*1.8),z+.024*Math.sin(i*2.3+z),1+.088*Math.sin(i*.987+z)]);
      k.sweep('bark',path,chamfer(.36,.132,.041),1.1,Y);
    }
    const n=Math.ceil(L/.285);
    for(const u of even(n,L,x)){
      const skew=k.random(-.039,.039);
      k.block('oak',u,-.038,skew,L/n-.014,.076,1.52+k.random(-.121,.13),.009,k.random(.93,1.31),2);
      for(const e of S)k.cut('oak',[[e*.671,u-.037],[e*.869,u-.029],[e*.835,u+.039],[e*.614,u+.015]],-.088,.013,1.46,1);
    }
  }else{
    const n=Math.ceil(L/(id===12?.313:high?.218:.173));
    planks(k,x,0,0,L-(high?.024:.004),1.904,.08,n,id===11?1.14:id===12?.79:.99,2,far);
    if(!far)for(const u of even(n,L,x))for(const sign of S)
      k.bolt(u,0,sign*.748,.016,Y,id===11?'copper':'iron',1.63);
    if(high)for(const u of [a+.024,b-.024]){
      k.block('iron',u,-.003,0,.025,.016,1.82,.002,1.61,2);
      for(const z of [-.724,0,.724])k.bolt(u,.004,z,.013,Y);
    }
    if(id===12)for(const z of [-.72,.72]){
      k.block('iron',x,.001,z,L,.015,.102,.002,1.11,0);
      if(!far)for(const u of even(5,L,x))k.bolt(u,.009,z,.013,Y,'copper');
    }
  }
}
function catwalk(k,a,b,far){
  const L=b-a,x=(a+b)/2,n=Math.ceil(L/.092);
  for(const z of [-.87,-.303,.303,.87])k.block('iron',x,-.091,z,L,.086,.059,.005,.95);
  for(const v of even(n,L,x)){
    k.block('iron',v,-.031,0,L/n*.613,.062,1.88,.004,k.random(.99,1.44),2);
    if(!far)for(const z of [-.87,.87])k.bolt(v,-.001,z,.013,Y,'iron');
  }
  // 一条铜色防滑条，靠下的支承和管道可透过格栅看见。
  k.block('copper',x,-.011,-.67,L,.025,.032,.002,.84);
  for(const z of even(6,1.41))k.block('iron',x,-.061,z,L,.032,.021,.002,1.1);
}
function tread(k,id,a,b,far){
  if(id===14||id===15)stonework(k,id,a,b,far);
  else if(id===13)catwalk(k,a,b,far);
  else timberDeck(k,id,a,b,far);
}
function bind(k,id,far){
  if(id===9){
    const pts=steps(11,i=>[i*.2-1,-.047+.019*Math.sin(i*1.882),.964+.014*Math.cos(i*1.91)]);
    tube(k,'bark',pts,.098,1.12,far?6:9);
    if(!far)tube(k,'leaf',steps(49,i=>{
      const a=TAU*i/9;return [-1+i/24,-.03+.107*Math.cos(a),.964+.105*Math.sin(a)];
    }),.011,[.38,.52,.18],4);
  }else if(id===14||id===15){
    for(const x of even(id===14?4:5))k.slab(id===14?'stone':'shale',x,-.17,.959,id===14?.495:.395,.22,.132,.012,k.random(.86,1.23));
  }else{
    const m=id===16?'oak':'iron';
    k.block(m,0,-.065,.951,2,.215,.112,.009,1.21);
    if(id===12||id===13)k.block('copper',0,-.018,1.012,2,.038,.02,.003,.84);
    for(const x of even(5))k.bolt(x,-.089,1.008,.029,Z,id===11?'copper':'iron',1.59);
  }
}
export function deck(k,id,n,far,ports){
  if(n===4){
    bind(k,id,far);ports.push(socket('mount',[0,-.056,.909],NZ,'+Z 侧封边，另侧水平转半周'),socket('rail',[0,.042,.956],Y,'护件基准'));
    return;
  }
  const a=n===1?-1:0,b=n===1?1:n===2?approach:rampRun;
  const rise=x=>n===3?-.12*x/rampRun:0;
  k.map(([x,y,z])=>[x,y+rise(x),z],()=>tread(k,id,a,b,far));
  if(n===2){
    for(const sign of S)k.block(id===9||id===16?'oak':id===14||id===15?'stone':'iron',b/2,-.136,sign*.943,b,.282,.114,.012,1.03);
    if(id===11||id===12){
      for(const sign of S)k.block('iron',.051,-.009,sign*.62,.1,.031,.45,.003,1.38,2);
      for(const sign of S)k.bolt(.043,.006,sign*.68,.019,Y,'copper');
      if(id===11)for(const sign of S){
        // 塔侧短护栏平移时柱脚被铜色导槽承托。两端接板可互换朝向。
        k.block('iron',.61,-.007,sign*.838,.135,.019,.376,.003,1.19,2);
        for(const x of [.565,.655])k.block('copper',x,.001,sign*.838,.014,.008,.356,.002,.97,2);
      }
    }
  }
  if(n===3){
    // 楔底直达岸面，渠底两旁各一块，保留出水截面。
    for(const z of id===14?[-.605,.605]:[0]){
      const h=id===14?.36:.942;
      k.cut(id===14||id===15?'stone':'shale',[[0,-.327],[b,-.327],[b,-.238],[0,-.118]],z-h,z+h,.74);
    }
  }
  ports.push(...edgePorts(id,a,-1,'W'),...edgePorts(id,b,1,'E',rise(b)));
  if(n===1)ports.push(socket('bear',[0,-.134,0],NY,'桥腹承托'),socket('rim',[0,0,.95],Z,'封边位置'));
}
function railPost(k,id,x,far,tall=false){
  const h=id===15?.316:id===14?.678:id===9?.793:id===13?.914:.877;
  const z=.961,H=h+(tall?.109:0);
  if(id===15){
    rock(k,'shale',[x,.013,z],.202,H,.17,.98,6,far);
    rock(k,'stone',[x,.247,z],.154,.097,.141,1,6,true);
  }else if(id===9){
    tube(k,'bark',[[x,-.064,z],[x+.024,.327,z+.024],[x-.028,H,z]],[.086,.061,.037],1.12,7);
    cords(k,x-.016,H-.126,z,.073,.1,3);
  }else{
    const m=id===16?'oak':id===14?'stone':'iron',u=id===14?.139:.092;
    k.block(m,x,H/2,z,u,H,u,.007,1.23,1);
    k.slab(m,x,.002,z,u+.053,.119,u+.059,.009,.96);
    k.slab(id===11||id===12?'copper':m,x,H-.018,z,u+.052,.053,u+.05,.008,1.31);
    if(id!==14&&!far){
      k.block('iron',x,H-.137,z,.105,.075,.112,.006,1.47);
      k.bolt(x,H-.14,z+.055,.022,Z,'copper');
    }
    if(tall&&(id===11||id===12)){
      k.loop('iron',[x,H+.069,z],.06,.063,.016,1.7,12);
      k.rod('copper',[x,H+.046,z-.05],[x,H+.046,z+.05],.027,1,8);
    }
  }
}
function railing(k,id,x0,x1,broken,far){
  const L=x1-x0,x=(x0+x1)/2,z=.961;
  if(id===15){
    const n=Math.max(1,Math.round(L/.38));
    for(const u of even(n,L,x))rock(k,'shale',[u,.01,z],L/n*.872,k.random(.135,.28),.173,k.random(.91,1.38),6,far);
    return;
  }
  if(id===9){
    const end=broken?.505:.693;
    const points=steps(8,i=>[x0+i*L/7,.693+Math.sin(i*PI/7)*.072+(end-.693)*i/7,z+.031*Math.sin(i*1.74)]);
    tube(k,'bark',points,points.map((_,i)=>.047+.008*Math.sin(i*.731)),1.34,7);
    tube(k,'leaf',[[x0,.47,z],[x,.32,z-.013],[x1,end-.18,z]],.024,[.39,.54,.21],5);
    for(const u of even(Math.ceil(L/.48),L,x))tube(k,'bark',[[u,0,z],[u-.081,.244,z-.011],[u,.56,z],[u+.041,broken?.586:.745,z]],[.058,.039,.031,.017],1.01,5);
    return;
  }
  if(id===14){
    const n=Math.ceil(L/.34);
    for(const u of even(n,L,x)){
      const d=L/n;
      k.block('stone',u,.147,z,d-.004,.213,.126,.007,1.18);
      k.cut('stone',rect(u-d/2,.232,d,.367),z-.056,z+.056,1.07,2,
        [[[u-.059,.309],[u+.059,.309],[u+.059,.45],[u,.541],[u-.059,.45]]]);
    }
    k.block('stone',x,.617,z,L,.092,.154,.009,1.29);
    return;
  }
  if(id===13){
    for(const y of [.37,.852])tube(k,'iron',[[x0,y,z],[x1,y,z]],.035,1.68,8);
    for(const u of even(Math.ceil(L/.66),L,x)){
      k.rod('iron',[u,.019,z],[u,.858,z],.033,1.24,8);
      for(const y of [.37,.852])k.rod('copper',[u-.048,y,z],[u+.048,y,z],.052,.87,9);
    }
    return;
  }
  const m=id===16?'oak':'iron',h=.803,d=broken?.077:0;
  k.bar(m,[x0,h,z],[x1,h-d,z],.077,.082,.006,1.29);
  k.block(m,x,.233,z,L,.064,.061,.005,.9);
  const n=Math.ceil(L/(id===16?.729:.437));
  for(const u of even(n,L,x)){
    const a=L/n/2;
    k.bar(m,[u-a,.233,z],[u+a,h-d,z],.051,.047,.004,1.03);
    if(id===16)k.bar('oak',[u-a,h,z-.035],[u+a,.233,z-.035],.05,.044,.004,.81);
    else{
      k.bar('iron',[u-a,.233,z],[u-a,h,z],.041,.04,.003,1.25);
      if(!far&&id===12)k.loop('copper',[u,.509,z+.021],.094,.116,.015,.89,9);
      if(!far&&id===11)k.bolt(u-a,.239,z+.033,.028,Z,'copper');
    }
  }
}
export function side(k,id,n,far,ports){
  if(n===2){
    railPost(k,id,0,far);ports.push(socket('base',[0,.042,.961],NY,'跨间柱脚'),socket('join',[0,.543,.961],X,'护杆中心'));
  }else{
    const draw=u=>{
      if(n===1)railing(u,id,-.964,.964,false,far);
      if(n===3){
        railing(u,id,id===11||id===12?.089:.03,approach-.066,false,far);railPost(u,id,approach-.07,far,true);
      }
      if(n===4){
        // 两只截头都有实底。朝 +Z 看左侧较长，缺口由两只短桩界定。
        railing(u,id,-.964,-.271,true,far);
        u.map(([x,y,z])=>[-x,y,z],()=>railing(u,id,-.964,-.486,true,far),true);
        railPost(u,id,-.338,far);railPost(u,id,.527,far);
      }
    };
    if(id===13)drawLayer(k,'panel',draw);else draw(k);
    const start=n===3?0:-1,end=n===3?approach:1;
    ports.push(socket('left',[start,.043,.961],NX,'护件起点'),socket('right',[end,.043,.961],X,'护件终点'));
    if(n===3&&(id===11||id===12))ports.push(socket('pivot',[approach-.07,.002,.961],Y,id===12?'向内平转四分之一圈':'西岸柱向路内退让 0.246'));
    if(n===4)ports.push(socket('break',[.106,.04,.961],Z,'临边断截，禁止作出口'));
  }
}
