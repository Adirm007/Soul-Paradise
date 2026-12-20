// LIT-01 v1 · 每个材质可单独取用。颜色图 sRGB，配对数据图为线性 RGB。
export const forgeColors=Object.freeze({
  iron:['#242332','#39394a','#505163','#717888','#a0a8b4'],
  copper:['#4b2b2c','#844532','#b36c3b','#e3aa51','#f7d58b'],
  glass:['#283148','#394964','#627b96','#91b8cb','#c1d9de']
});
export const finish=Object.freeze({
  iron:{rough:[.86,.77,.69,.57,.43],metal:[.45,.56,.67,.76,.83]},
  copper:{rough:[.91,.75,.61,.49,.37],metal:[.29,.53,.72,.81,.88]},
  glass:{rough:[.41,.36,.29,.25,.18],metal:[0,0,0,0,0]}
});
const N=96, mod=(v,n=N)=>(v%n+n)%n;
const sat=x=>Math.min(Math.max(x,0),1);
const rgb=h=>h.slice(1).match(/../g).map(n=>parseInt(n,16));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const byte=x=>Math.round(sat(x/255)*255);
function stream(seed){
  let v=seed;
  return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};
}
const gen=stream(485);
const g=Array.from({length:N*N},gen);
function rock(x,y,step,offset){
  const ix=Math.floor(x/step),iy=Math.floor(y/step);
  const u=x/step-ix,v=y/step-iy;
  const f=(a,b)=>g[mod(ix+a,N/step)+N*mod(iy+b,N/step)+offset];
  return (f(0,0)*(1-u)+f(1,0)*u)*(1-v)+(f(0,1)*(1-u)+f(1,1)*u)*v;
}
function facetField(seed){
  const r=stream(seed),plane=new Float32Array(N*N);
  for(let i=0;i<115;i++){
    const x0=Math.floor(r()*N),y0=Math.floor(r()*N);
    const W=2+Math.floor(r()*7),H=2+Math.floor(r()*6),a=r()-.5;
    for(let z=-H;z<=H;z++)for(let x=-W;x<=W;x++){
      const u=Math.abs((x+z*a)/W),v=Math.abs(z/H);
      if(u+v>1.52||u>=1||v>=1)continue;
      const p=mod(x+x0)+N*mod(z+y0);
      plane[p]=(Math.max(u,v)>.74?.44:-.21)+(i%3-1)*.22;
    }
  }
  return plane;
}
function scars(seed,gl){
  const r=stream(seed),cuts=new Int8Array(N*N);
  const line=(x,y,kind)=>cuts[mod(Math.floor(x))+N*mod(Math.floor(y))]=kind;
  for(let j=0;j<(gl?23:76);j++){
    let x=r()*N,y=r()*N;
    const n=gl?1+r()*2:1+r()*8;
    const ang=r()>.6?-.5:.1;
    for(let i=0;i<n;i++){
      if(r()>.15)line(x,y,gl?3:1);
      if(r()>.56)line(x,y+1,2);
      x+=1;y+=ang;
    }
  }
  return cuts;
}
export function forge(kind){
  const copper=kind==='copper',gl=kind==='glass',seed=copper?2144:gl?3674:601;
  const hammers=facetField(seed),cuts=scars(seed+811,gl);
  const color=new Uint8Array(N*N*3),hrm=new Uint8Array(N*N*3);
  const colors=forgeColors[kind].map(rgb);
  const r=stream(seed);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=x+y*N,X=x&~1,Y=y&~1;
    const broad=rock(X,Y,16,seed),cloud=rock(X-Y,Y,8,seed+616);
    const roll=rock(X,Y*6,24,seed+1274),flint=rock(x,y,4,seed+3180);
    const bubbles=rock(X,Y,6,seed+1486);
    let tone=2+.86*(broad-.5)+.72*(cloud-.5)+.65*(roll-.5)+.33*(flint-.5);
    if(gl){
      const vein=rock(x*2+y,y,24,seed+1215);
      tone+=vein>.78?.89:vein<.26?-.32:0;
    }else tone+=hammers[i]*.76;
    const stain=(!gl&&cloud<.35&&bubbles<.33&&flint<.64);
    if(stain)tone-=.62;
    const mark=cuts[i];
    if(mark===1)tone-=.56;
    if(mark===2)tone+=.52;
    if(mark===3)tone+=.96;
    const pit=!gl&&flint<.22&&broad<.53;
    if(pit)tone-=.75;
    const t=Math.min(3.99,Math.max(.01,Math.round(tone*3)/3));
    const index=Math.floor(t),ratio=t-index;
    const interp=L=>L[index]+(L[index+1]-L[index])*ratio;
    let c=mix(colors[index],colors[index+1],ratio);
    if(stain)c=mix(c,copper?[63,82,86]:[91,64,57],.67);
    // 金属表面散落少许开裂，玻璃留成片的深浅色，不画自发光。
    if(gl&&cloud>.69)c=mix(c,[135,172,182],.31);
    for(let j=0;j<3;j++)color[3*i+j]=byte(c[j]);
    hrm[3*i]=byte(128+(tone-2)*(gl?13:28)+(mark===1?-13:0));
    hrm[3*i+1]=byte(255*(interp(finish[kind].rough)+(stain?.11:0)));
    hrm[3*i+2]=byte(255*interp(finish[kind].metal)*(stain?.53:1));
  }
  return [color,hrm];
}
