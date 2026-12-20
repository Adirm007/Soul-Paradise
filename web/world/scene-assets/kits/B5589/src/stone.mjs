// WAY-01 / v1 · 其他砖、墙、岩块可只导入此模块和 rock*.png，传入项目的 THREE。
export const strata=Object.freeze({
  mortar:'#302d39', wet:'#454353', shade:'#575462', body:'#686573',
  cold:'#77798a', cleft:'#9196a3', worn:'#aaa9ac', salt:'#beb9ae'
});
export const swatches=Object.freeze([
  ['缝底',strata.mortar,.99],['暗层',strata.shade,.93],
  ['中灰',strata.body,.86],['亮层',strata.cleft,.75],['磨面',strata.worn,.51]
]);
export const N = 96, COUNT = 12, SLOT = 128, PAD = 16, SIZE = 512;
export const lerp = (a,b,t) => a+(b-a)*t;
export const mix = (a,b,t) => a.map((v,i)=>lerp(v,b[i],t));
export const clamp = (n,lo=0,hi=1) => Math.min(hi,Math.max(lo,n));
export function hash(x,z,seed=0) {
  let n=Math.imul(x,0x1f1f1f1f)^Math.imul(z,0x372c5d75)^Math.imul(seed,0x9e3779b9);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
const rgb=s=>s.slice(1).match(/../g).map(n=>parseInt(n,16));
const [mortar,wet,shade,body,cold,cleft,worn,salt]=Object.values(strata).map(rgb);
const gain=(col,n)=>col.map(v=>v+n);
const smooth=t=>t*t*(3-2*t);
const mod=(x,p)=>(x%p+p)%p;
function field(x,z,s,k) {
  const X=Math.floor(x/s),Z=Math.floor(z/s),u=smooth(x/s-X),v=smooth(z/s-Z);
  const sample=(i,j)=>hash(mod(X+i,N/s),mod(Z+j,N/s),k);
  return lerp(lerp(sample(0,0),sample(1,0),u),lerp(sample(0,1),sample(1,1),u),v);
}
function cutStone(x,z,k){
  const X=(x>>1)*2,Z=(z>>1)*2;
  const broad=field(X,Z,16,k), bed=field(X+Z,Z*3,24,k+23), small=field(X,Z,6,k-3);
  const quartz=field(x+z*2,z*3,24,k+41), grit=field(x,z,3,k+2);
  const ink=Math.round((broad*2+bed*1.9+small*1.65+grit*.75-3.2)*1.45);
  let tone=ink*7;
  if(quartz<.19 && bed<.6) tone-=12;
  if(quartz>.79 && broad>.43) tone+=15;
  if(grit<.14) tone-=13;
  return [tone,bed,small,grit];
}
const toByte=v=>Math.round(clamp(v,0,255));
function surface(n){
  const color=new Uint8Array(n*n*3), data=new Uint8Array(n*n*3);
  function put(x,z,[c,h,r]){
    const i=(x+z*n)*3;
    for(let j=0;j<3;j++) color[i+j]=toByte(c[j]);
    data[i]=toByte(h);data[i+1]=toByte(255*r);data[i+2]=0;
  }
  return {n,color,data,put};
}
export function quarry(){
  const s=surface(N);
  for(let z=0;z<N;z++) for(let x=0;x<N;x++){
    const [t,b,grain,fleck]=cutStone(x,z,114);
    const split=field(x+2*z,z*2,32,89);
    const veins=split>.655&&split<=.697&&b>.39;
    const col=mix(body,cold,Math.round(grain*3)/3);
    s.put(x,z,[gain(col,t+(veins?19:0)),124+t*1.6+(veins?9:0),.89-.105*grain+.06*(fleck<.24)]);
  }
  return s;
}
