// WAY-01 / v1 · 制坯坐标用近景纹素，x 向东、z 向南。纹理与几何共用轮廓。
export const N = 96, COUNT = 12, SLOT = 128, PAD = 16, SIZE = 512;
export const BED = -.023, BOTTOM = -.125;
export const lerp = (a,b,t) => a+(b-a)*t;
export const mix = (a,b,t) => a.map((v,i)=>lerp(v,b[i],t));
export const add = (a,b,s=1) => a.map((v,i)=>v+b[i]*s);
export const diff = (a,b) => add(a,b,-1);
export const unit = a => a.map(v=>v/Math.hypot(...a));
export const dot = (a,b) => a[0]*b[0]+a[1]*b[1];
export const clamp = (n,lo=0,hi=1) => Math.min(hi,Math.max(lo,n));
export function random(seed) {
  let x=seed|0;
  return () => {
    x=(x+0x6D2B79F5)|0;
    let t=Math.imul(x^(x>>>15),1|x);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
export function hash(x,z,seed=0) {
  let n=Math.imul(x,0x1f1f1f1f)^Math.imul(z,0x372c5d75)^Math.imul(seed,0x9e3779b9);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export const rim = ([x,z])=>Math.min(x,z,N-x,N-z);
export const cut = (a,b) => (a[0]===b[0] && (a[0]===0 || a[0]===N)) ||
  (a[1]===b[1] && (a[1]===0 || a[1]===N));

// 石块跨格截开。边口转角只在内侧切，接口的截面完全相同。
function dress(poly,r) {
  const outline=[];
  for(let i=0;i<poly.length;i++){
    const a=poly.at(i-1), p=poly[i], b=poly[(i+1)%poly.length];
    const u=diff(a,p),v=diff(b,p);
    if(rim(p)<4.5||dot(unit(u),unit(v))<-.94) {
      outline.push(p); continue;
    }
    const chip=r()<.14?1.55:1;
    const h=Math.min(Math.hypot(...u)*.29,chip*(1+r()*2.3));
    const k=Math.min(Math.hypot(...v)*.29,chip*(1+r()*2.3));
    outline.push(add(p,unit(u),h),add(p,unit(v),k));
  }
  const foot=[], crown=[];
  for(let i=0;i<outline.length;i++) {
    const a=outline.at(i-1), p=outline[i], b=outline[(i+1)%outline.length];
    const normal=([x,z])=>[-z,x];
    const l=normal(unit(diff(p,a))), h=normal(unit(diff(b,p)));
    const m=cut(a,p)?h:cut(p,b)?l:add(l,h).map(v=>v/(1+dot(l,h)));
    if(cut(a,p)&&cut(p,b)) m.fill(0);
    const fixed=rim(p)<4.5;
    const w=fixed?.44:.27+r()*.39;
    // 尖角限制斜切量，防止内圈翻面。边界处保持统一截面。
    const maxInset=d=>dot(m,d)>0?.43*dot(d,d)/dot(m,d):Infinity;
    const limit=Math.min(maxInset(diff(a,p)),maxInset(diff(b,p)));
    foot.push(add(p,m,Math.min(w,.54*limit)));
    crown.push(add(p,m,fixed?1.69:Math.min(limit,w+(.72+r()*1.15))));
  }
  // 很窄的切角两端共用倒角比例，留足坡面。不改拼口。
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length;
    if(rim(outline[i])<=4||rim(outline[j])<=4||Math.hypot(...diff(outline[i],outline[j]))>6.7) continue;
    const d=Math.min(...[i,j].map(k=>Math.hypot(...diff(crown[k],outline[k]))));
    for(const k of [i,j]){
      const m=unit(diff(crown[k],outline[k]));
      crown[k]=add(outline[k],m,d);
      foot[k]=add(outline[k],m,Math.min(d*.44,.47));
    }
  }
  return {outline,foot,crown};
}

// 每一行的灰缝有自己的斜率。内层错缝，边界三处交点固定，所有方向能互换。
const courses = [
  [[.56],[.32,.74],[.46]], [[.34,.69],[.53],[.26,.65]],
  [[.45],[.68],[.30,.59]], [[.29,.71],[.52]],
  [[.31,.65],[.43],[.59]], [[.52],[.25,.6],[.43]],
  [[.42],[.23,.68]], [[.30,.62],[.46],[.36,.74]],
  [[.54],[.33,.73],[.57]], [[.66],[.39],[.21,.69]],
  [[.55],[.29,.72]], [[.33,.73],[.58],[.27,.69]]
];
export function layout(index) {
  if(!Number.isInteger(index)||index<0||index>=COUNT) throw RangeError('版型 0–11');
  const r=random(39107+index*9769), jitter=(n)=>n*(r()*2-1);
  const corner=[[14+jitter(3),14+jitter(3)],[82+jitter(3),14+jitter(3)],
    [82+jitter(3),82+jitter(3)],[14+jitter(3),82+jitter(3)]];
  const list=[];
  const push = (poly,kind) => list.push({...dress(poly,r),kind,id:list.length});
  const spin = ([x,z],i) => [[x,z],[N-z,x],[N-x,N-z],[z,N-x]][i];
  for(let i=0;i<4;i++){
    const p=(x,z)=>spin([x,z],i);
    const a=corner[i], b=corner[(i+1)%4], mid=mix(a,b,.5+jitter(.086));
    push([p(0,0),p(14,0),p(14,4),a,p(4,14),p(0,14)],'corner');
    push([p(14,0),p(48,0),p(48,4),mid,a,p(14,4)],'outer');
    push([p(48,0),p(82,0),p(82,4),b,mid,p(48,4)],'outer');
  }
  const rows=courses[index], L=[corner[0]], R=[corner[1]];
  for(let j=1;j<rows.length;j++){
    const f=j/rows.length;
    L.push(mix(corner[0],corner[3],f+jitter(.055)));
    R.push(mix(corner[1],corner[2],f+jitter(.055)));
  }
  L.push(corner[3]); R.push(corner[2]);
  for(let j=0;j<rows.length;j++){
    const line=(k)=>[L[k],...rows[j].map(t=>mix(L[k],R[k],t+jitter(.037))),R[k]];
    const top=line(j),base=line(j+1);
    for(let c=0;c<top.length-1;c++) push([top[c],top[c+1],base[c+1],base[c]],'core');
  }
  return list;
}
