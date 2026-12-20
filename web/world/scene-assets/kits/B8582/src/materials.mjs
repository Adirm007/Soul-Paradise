// 所有源画笔在本地生成，载入无需 DOM。DataTexture 的 0 行始终在左下。
import * as T from '/three.module.js';
import {paint, ramp as oakTones} from './oak.mjs';
import {quarry, strata} from './stone.mjs';
import {forge,forgeColors} from './metal.mjs';
import {bark,rings} from './bark.mjs';
import {Paint,rand,field,clamp,mod,ramp,mix} from './pixel.mjs';
import {dyed,dyeCards} from './dyes.mjs';

export const palettes={
  ...dyeCards,
  glass:['厚玻璃',...forgeColors.glass.slice(1)],
  oak:['油橡木',...([2,4,7,10].map(k=>oakTones[k]))],
  stone:['凿面灰岩',strata.shade,strata.body,strata.cleft,strata.worn],
  iron:['锻铁',...forgeColors.iron.slice(1)],
  copper:['黄铜与旧铜',...forgeColors.copper.slice(1)],
  bark:['老橡树皮','#301f27','#50352d','#8a5741','#bf8860'],
  end:['树芯切口','#713932','#b16a3d','#d99b5d','#f4cf8e'],
  brick:['烟熏熟砖','#532e34','#934f3e','#bd7653','#dfaf80'],
  rope:['浸油麻缆','#503331','#91613d','#c28c58','#f4d497'],
  shale:['盐蚀页岩','#302c42','#514e68','#7c8094','#c6bea7']
};
function baked(){
  // 窑灰沿砖的长边堆积。小面积剥壳露出浅色胎土。
  const p=new Paint(96,96),r=rand(2986);
  const c=ramp('492832 62313b 743e39 934f3e 9f5940 b46945 c5835b e3b78c');
  p.fill((x,y)=>{
    const X=x>>1,Y=y>>1;
    const tint=field(X/8,Y/3,529,6,16)*3.1+field(X/3,Y/2,751,16,24)*1.6;
    const pore=field(x/2,y,978,48,96);
    return c[clamp(Math.floor(1.1+tint+(pore>.88?1:pore<.08?-2:0)),0,6)];
  });
  for(let j=0;j<100;j++){
    const x=r(0,96),y=r(0,96),l=r(1,5);
    p.dash(x,y,x+l,y-1,c[1],.67);
    if(j%3===0)p.dash(x+1,y+1,x+l*.83,y,c[7],.69);
  }
  return p;
}
function cable(){
  const p=new Paint(48,96),r=rand(3741),c=ramp('3c2a26 583730 7d4936 976844 b98050 d49963 edbe81 fce1ab');
  p.fill((x,y)=>{
    const i=mod(x+y*.75,16);
    const b=i<1.55?0:i<3?2:i<8?4:i<11?5:i<13?4:3;
    return c[clamp(b+Math.round(1.9*(field((x+y*.75)/2,y/8,169,12,12)-.43)),0,7)];
  });
  for(let i=0;i<85;i++){
    const x=r(0,48),y=r(0,96),v=r(3,16);
    p.dash(x,y,x-v*.75+r(-1,1),y+v,c[i%3===0?7:1],.48);
  }
  return p;
}
function brine(){
  const p=new Paint(96,96),r=rand(8627),c=ramp('211f32 302c42 45415a 514e68 62617a 7c8094 98a1af c6bea7');
  p.fill((x,y)=>{
    const a=field((x>>1)/12,(y>>1)/3,37,4,16),t=field(x/3,y/2,45,32,48);
    const z=mod(y+Math.floor(field(x/24,y/24,128,4,4)*14)+x*.125,12);
    return c[clamp(Math.round(1.32+2.55*a+1.1*t+(z<1?-1.75:z<2?.91:0)),0,6)];
  });
  // 潮痕逆着层理，只在断续位置出现。没有自发光和固定阴影。
  for(const [u,v] of [[7,34],[64,72],[75,67]]){
    for(let i=0;i<17;i++){
      const x=u+i,y=v+Math.floor(1.7*Math.sin(i*.32));
      if(r()<.77)p.px(x,y,c[7],.81);
      if(r()>.78)p.dash(x,y+1,x-1,y+r(2,6),c[6],.6);
    }
  }
  return p;
}
function convert(a,w,h,stride=3){
  const p=new Paint(w,h);
  for(let i=0;i<h;i++)for(let x=0;x<w;x++){
    const j=((h-i-1)*w+x)*stride;
    p.px(x,i,[a[j],a[j+(stride===1?0:1)],a[j+stride-1]]);
  }
  return p;
}
const pixels=new Map(),mats=new Map(),textures=new Map();
function prepare(id){
  if(pixels.has(id))return;
  let color,data;
  if(id==='oak'){
    const [a,b]=paint();color=convert(a,512,256);data=convert(b,512,256,1);
  }else if(id==='stone'){
    const s=quarry();color=convert(s.color,96,96);data=convert(s.data,96,96);
  }else if(id==='iron'||id==='copper'||id==='glass'){
    const [a,b]=forge(id);color=convert(a,96,96);data=convert(b,96,96);
  }else{
    const f=Object.hasOwn(dyeCards,id)?()=>dyed(id):{brick:baked,bark,end:rings,shale:brine,rope:cable}[id];
    if(!f)throw Error('无此材质 '+id);
    color=f();
    if(id!=='bark'&&id!=='end'){
      data=new Paint(color.w,color.h).fill((x,y)=>{
        const l=color.get(x,y)[0];
        const base={rope:243,mud:192,tessera:157,crystal:199,sap:129,salt:222,leaf:245}[id]??255;
        return [l,clamp(Math.round(base-l*.235),72,249),0];
      });
    }
  }
  pixels.set(id,color);if(data)pixels.set(id+'-data',data);
}
export function rawPaint(id){
  prepare(id.replace(/-data$/,''));
  if(!pixels.has(id))throw Error('无此纹理 '+id);
  return pixels.get(id);
}
export function texture(id){
  if(textures.has(id))return textures.get(id);
  const p=rawPaint(id),data=id.endsWith('-data'),key=id.replace(/-data$/,'');
  const map=new T.DataTexture(p.data,p.w,p.h,T.RGBAFormat,T.UnsignedByteType);
  map.name='B8582/'+id;map.colorSpace=data?T.NoColorSpace:T.SRGBColorSpace;
  map.magFilter=data?T.LinearFilter:T.NearestFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;
  map.wrapS=map.wrapT=key==='oak'||key==='end'?T.ClampToEdgeWrapping:T.RepeatWrapping;
  map.needsUpdate=true;textures.set(id,map);return map;
}
export function material(id){
  if(mats.has(id))return mats.get(id);
  const map=texture(id),data=pixels.has(id+'-data')?texture(id+'-data'):null;
  const metal=id==='iron'||id==='copper';
  const mat=new T.MeshStandardMaterial({name:'B8582/'+id,map,vertexColors:true,
    roughness:data?1:.91,roughnessMap:data,metalnessMap:metal?data:null,metalness:metal?.79:0,
    bumpMap:id==='oak'?null:data,bumpScale:id==='stone'?.004:.0028,envMapIntensity:.68});
  if(id==='leaf'||id==='bloom')mat.side=T.DoubleSide;
  if(id==='glass'||id==='sap'){
    mat.transparent=true;mat.opacity=id==='glass'?.42:.78;mat.depthWrite=false;
    mat.side=T.DoubleSide;mat.forceSinglePass=true;
  }
  if(id==='wick'){
    mat.emissive.setHex(0xff9c42);mat.emissiveIntensity=1.46;mat.emissiveMap=map;
  }
  mats.set(id,mat);return mat;
}
export function surfaces(ids){return Object.fromEntries([...ids].map(key=>[key,material(key)]));}
export function usedPaints(){return [...pixels.keys()].sort()}
export function disposePaints(){
  for(const m of mats.values())m.dispose();for(const t of textures.values())t.dispose();
  mats.clear();textures.clear();pixels.clear();
}
