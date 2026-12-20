import {S,X,Y,Z,NY,NZ,O,TAU,add,mul,rect,steps} from './kit.mjs';
import {even,rock} from './common.mjs';
export const ridgeY=.115,rows=[-.75,-.25,.25,.75],wheatTint=[1.34,.83,.262];
function channel(k,z,w,depth){
  k.block('mud',0,-depth-.037,z,2,.074,w,0,[.61,.83,.99]);
  for(const side of S)k.block('mud',0,-depth*.5,z+(w/2-.041)*side,2,depth,.082,.009,.96);
  k.layerAt('water',O,u=>{
    u.block('tessera',0,-depth+.024,z,2,.04,w-.154,.002,[.32,.57,.693]);
    for(const x of even(6))u.block('tessera',x,-depth+.044,z+u.random(-.028,.028),.162,.008,.011,.001,.91);
  });
}
export function field(k,n){
  const {far}=k;
  if(n===1||n===3){
    k.block('mud',0,-.099,0,2,.198,2,0,[.83,.91,.94]);
    for(const [i,z] of rows.entries()){
      const profile=[[-.013,z-.233],[.036,z-.217],[ridgeY,z-.105],[ridgeY,z+.105],[.034,z+.214],[-.013,z+.231]];
      // 沿 X 的土垄在两端取同一截面。中心上沿的 0.21 格是真实平顶。
      k.cut('earth',profile,-1,1,[.74,.671,.533],0);
      if(!far)for(const x of even(11,1.896)){
        const sign=k.random()<.5?-1:1;
        rock(k,'mud',[x,.044,z+sign*.168],.104,k.random(.033,.067),.08,k.random(.83,1.26),5,true);
      }
      k.port('ridge'+i,[0,ridgeY,z],Y,'作物根系承托');
    }
    if(n===3)k.layerAt('stubble',O,u=>{
      for(const z of rows)for(const x of even(far?9:18,1.949)){
        const a=[x,ridgeY,z+u.random(-.071,.071)];
        u.rod('straw',a,add(a,[u.random(-.023,.027),u.random(.049,.107),.014]),.011,u.random(.73,1.13),4,.008);
      }
    });
    k.info.ridges=rows;k.info.pitch=.5;
  }else if(n===2){
    k.block('earth',0,-.097,-.145,2,.191,.671,0,.81);
    for(const x of even(12))rock(k,'mud',[x,-.019,-.139],.187,k.random(.112,.227),.579,k.random(.77,1.31),6,far);
    channel(k,.335,.33,.156);
    k.port('seam',[0,0,-.48],NZ,'贴田面外沿');
  }else channel(k,0,.33,.156);
  for(const s of S)k.port(s===1?'E':'W',[s,n===2||n===4?-.156:0,n===2?.335:0],mul(X,s),
    n===2||n===4?'沟底接面，宽 0.33':'垄面接线');
  return '东西长 2，四垄间距 0.5。沟底 y=−0.156。水和残茬为独立层，作物使用垄顶挂点。';
}
