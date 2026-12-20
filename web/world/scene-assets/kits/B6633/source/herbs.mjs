// FOD-12 · FOD-10 v1 沥杯架前排与罐柜操作面均可取用。
import {sides,PI,tau,half,sin,cos,range,loop,radial,port,Y,Z,goods,leaf,pot,lip,oval,vine} from './kit.mjs';
import {bundle,liquid} from './pantry.mjs';
export function herbs(s,code,i,rng){
  if(i===1){
    s.pose([0,.081,0],[half-.079,0,-.179],t=>bundle(t,rng,13,.344,'parsley'));
    const info=goods([0,.042,.123],'薄荷柄扎成束，可握缚带。沿沥杯架前排横置。');
    // 干叶搭在架条上，靠下的部分压平，杆端与束腰同落一面。
    info.deform=(x,y,z)=>[x,y<.051?(y-.051)*.079:y-.051,z];
    return info;
  }
  if(i===2){
    pot(s,0,0,0,.124,.187,'trench','pool','brass',{mouth:.794,foot:.692,belly:1});
    lip(s,.118,.081,'celadon',18,.005);
    loop(12,(a,j)=>{
      const p=radial(rng(.024,.072),a,rng(.162,.194));
      s.rod('bark',[p[0]*.71,.106,p[2]*.65],p,.004,5,.007);
      s.egg(j%2?'dark':'pitch',...p,.011,.014,.011,6,4);
    });
    return goods([.09,.178,0],'罐壁有内衬和独立亮口，短梗丁香可见。');
  }
  if(i===3){
    for(let k=0;k<3;k++)s.pose([.086*(k-1),.014+k*.019,.057*cos(k*3)],[0,k*.377,.042],b=>{
      b.cyl('carrot',0,0,0,.096,.017,16);
      b.cyl('heart',0,.009,0,.09,.0026,16);
      loop(8,(a,j)=>{
        const f=t=>[.079*sin(t),.079*cos(t)];
        b.tile(j%2?'carrotLight':'amber',[[.009*sin(a+.38),.009*cos(a+.38)],f(a+.035),f(a+.38),f(a+.741)],.0106,.0018);
      });
    });
    return goods([0,.061,0],'可见橙皮、浅色中果皮和放射状果肉。','备料');
  }
  pot(s,0,0,0,.167,.081,'bone','celadon','tide',{foot:.621,mouth:1,belly:.939,thick:.066});
  veilTea(s);
  return goods([.159,.078,0],'茶水和泡软的卷叶同置于有厚度的浅碟。','在制');
}
function veilTea(s){
  s.layer('infusion',[0,0,0],b=>{
    liquid(b,.145,.065,'tea','stock');
    loop(7,(a,j)=>leaf(b,j%2?'herb':'cedar',radial(.031,a,.067),radial(.128,a+.37,.067),[.029*cos(a),.003,-.029*sin(a)]));
    vine(b,'sprout',[[-.073,.066,-.03],[.019,.072,.019],[.111,.067,.04]],.003,4);
  },[0,0,0],{switchable:true});
}
