// 颗粒、卷口和离体大块使用相同材种的近景底纹。灰阶调制顶点色，不把明暗光照写入模型。
import {canvas,noise,bands,pit,helix} from './brushes.mjs';
import {tilePaint} from './surface.mjs';
import {rand,clamp,field,tint,mix,ramp,lerp,mod} from './pixel.mjs';

export function detailMap(f){
  const c=canvas(48,48,f,f.seed+17137,true);
  const {p,rg,put,r,dash,oval}=c;
  const src=tilePaint(f,'A1',2),key=f.key;
  const tones=ramp('918994 b3a5a2 c1b6b6 d2cbd1 e3dede f0ebe3 f9f1e9 fffdfa');
  c.fill((x,y)=>{
    const [h,d]=src.rg.get(x,y),[u,v,w]=src.p.get(x,y);
    const [u1,v1,w1]=src.p.get(x+1,y+1);
    let t=5.57+noise(x/4,y/4,1482)*1.49+(h-138)/38+(u+v+w-u1-v1-w1)/146;
    if(key==='ash'||key==='dune')t+=.49;
    return [bands(tones,t),81+h*.44,clamp(d*.78+f.rough*.22,124,247)];
  });
  for(let j=0;j<15;j++){
    const x=r(0,48),y=r(0,48);
    const tilt=key==='slate'?-.58:key==='prism'?4.62:r(-.51,.53);
    const d=key==='slate'||key==='cullet'?r(2.43,9):r(1.3,4.8);
    for(let k=0;k<r(2,5);k++){
      const u=x+r(-1.73,1.7),v=y+r(-2.71,2.69),t=d*r(.41,.96);
      if(key==='prism'&&j%2)continue;
      dash(u,v,u+t,v+tilt*t,tones[k%3+1],103,207,.67);
      if(k%2===1)dash(u,v-.95,u+t,v-.95+tilt*t,tones[7],152,162,.81);
    }
  }
  if(['tuff','clinker','travertine','ash'].includes(key))for(let i=0;i<39;i++){
    const x=r(0,48),y=r(0,48),s=r(.58,1.57);
    oval(x,y+.57,s+.17,s*.88,tones[7],160,203);
    oval(x,y,s,s*.81,tones[0],78,221,.82);
    if(i%4===2)put(x,y,'#605566',42,192,.87);
  }
  if(key==='slate'||key==='prism'||key==='clay'){
    for(let j=0;j<3;j++){
      let x=r(0,48),y=r(0,48);
      for(let k=0;k<16;k++){
        if(k%7===0)x+=r(-1.3,1);
        const u=x+(key==='slate'?1:.386),v=y+(key==='slate'?-.55:1);
        if(r()>.094){
          dash(x,y,u,v,key==='slate'&&j===0?'#e59a62':'#857885',76,189,.91);
          put(x+1,y,tones[7],160,193);
        }
        x=u;y=v;
      }
    }
  }
  if(key==='peat'||key==='silt'||key==='granite'){
    for(let i=0;i<112;i++){
      const x=r(0,48),y=r(0,48),u=r(-2,2),v=r(0,4);
      dash(x,y,x+u,y+v,tones[i%3],87,196,.88);
      dash(x+.9,y,x+u+.9,y+v,tones[7],168,182,.89);
    }
  }
  if(key==='dune'){
    for(let i=0;i<168;i++){
      const x=r(0,48),y=r(0,48);put(x,y,tones[i%6],117,242,.74);
    }
  }
  return {p,rg};
}
// 分片投影贴地的大块矿物，UV 步距不因切片长短改变。大颗粒用 48，近看镶嵌物用 96。
export function coat(p,key,scale=1){
  const f=p.parts.get('grain');
  if(!f)return;
  const pos=f.pos,uv=f.uv;
  const done=new Set();
  for(let i=0;i<f.ix.length;i+=3){
    const a=3*f.ix[i],b=3*f.ix[i+1],c=3*f.ix[i+2];
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
    const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
    const X=Math.abs(y*w-z*v),Y=Math.abs(z*u-x*w),Z=Math.abs(x*v-y*u);
    const s=X>Y&&X>Z?2:0,t=Y>=Math.max(X,Z)?2:1;
    for(const j of [a,b,c]){
      if(done.has(j))continue;
      done.add(j);const k=2*j/3;
      uv[k]=pos[j+s]*scale+.427;uv[k+1]=pos[j+t]*scale+.413;
    }
  }
  p.parts.delete('grain');p.parts.set(key,f);
}
