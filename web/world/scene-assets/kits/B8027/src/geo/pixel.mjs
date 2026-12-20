// B1545 根据已验 B31（GEO-03A@270、GEO-13A@274 v1）的共用工具适配。
// 整数像素画笔。原点位于左下，直接供 Three.DataTexture 和无头检查使用。
export const TAU = 2 * Math.PI;
export const range = (n, f) => Array.from({length:n}, (_, i) => f(i));
export const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x));
export const mod = (x, n) => (x % n + n) % n;
export const lerp = (a,b,t) => a+(b-a)*t;
export const mix = (a,b,t) => [0,1,2].map(i => Math.round(lerp(a[i],b[i],clamp(t))));
export const tint = (a,k) => a.slice(0,3).map(c => clamp(Math.round(c*k),0,255));
export const rgb = hex => typeof hex==='string' ? [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)) : hex;
export const ramp = colors => colors.split(' ').map(c => rgb('#'+c));
export function rand(seed) {
  let n = seed|0;
  return (lo=0,hi=1) => {
    n = (Math.imul(n,1664525)+1013904223)>>>0;
    return lo + n*(hi-lo)/4294967296;
  };
}
export function grain(x,y,seed=123) {
  let n=Math.imul(x|0,1597334677)^Math.imul(y|0,3812015801)^Math.imul(seed,1013904223);
  n=Math.imul((n>>>16)^n,0x7feb352d);
  n=Math.imul((n>>>15)^n,0x846ca68b);
  return ((n>>>16)^n)>>>0;
}
export function field(x,y,seed=0,w=0,h=0) {
  const a=Math.floor(x), b=Math.floor(y);
  let u=x-a,v=y-b;
  u*=u*(3-2*u);v*=v*(3-2*v);
  const f=(i,j)=>grain(w?mod(i,w):i,h?mod(j,h):j,seed)/4294967296;
  return lerp(lerp(f(a,b),f(a+1,b),u),lerp(f(a,b+1),f(a+1,b+1),u),v);
}

export class Paint {
  constructor(w,h,base,repeat=true) {
    this.w=w;this.h=h;this.repeat=repeat;this.data=new Uint8Array(w*h*4);
    if(base) this.fill(()=>base);
  }
  px(x,y,ink,opacity=1) {
    x=Math.round(x);y=Math.round(y);
    if(this.repeat){x=mod(x,this.w);y=mod(y,this.h);}
    if(x<0||y<0||x>=this.w||y>=this.h||opacity<=0)return;
    const i=4*(x+y*this.w),c=rgb(ink),b=this.data;
    if(opacity>=1){b[i]=c[0];b[i+1]=c[1];b[i+2]=c[2];b[i+3]=c[3]??255;return;}
    for(let k=0;k<3;k++)b[i+k]=Math.round(lerp(b[i+k],c[k],opacity));
    b[i+3]=Math.max(b[i+3],Math.round(opacity*255));
  }
  get(x,y) {
    const i=4*(mod(Math.round(x),this.w)+mod(Math.round(y),this.h)*this.w);
    return this.data.slice(i,i+4);
  }
  fill(f) {
    for(let j=0;j<this.h;j++)for(let i=0;i<this.w;i++)this.px(i,j,f(i,j));
    return this;
  }
  dash(x1,y1,x2,y2,c,o=1) {
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(x2-x1),Math.abs(y2-y1))));
    for(let i=0;i<=n;i++)this.px(lerp(x1,x2,i/n),lerp(y1,y2,i/n),c,o);
  }
  oval(x,y,a,b,c,o=1) {
    for(let j=Math.floor(y-b);j<=y+b;j++)for(let i=Math.floor(x-a);i<=x+a;i++)
      if(((i-x)/a)**2+((j-y)/b)**2<=1)this.px(i,j,c,o);
  }
  // 顺着受力方向下笔，保留断开的亮边和少量反色。
  flecks(r,n,w,h,palette) {
    for(let i=0;i<n;i++){
      const x=r(0,this.w), y=r(0,this.h), u=r(.6,w), v=r(.55,h);
      const c=palette[Math.floor(r(0,palette.length))];
      this.oval(x,y,u,v,c,r(.14,.48));
      if(i%4===0)this.dash(x-u*.4,y-v,x+u*.3,y-v,c,.55);
    }
    return this;
  }
}
