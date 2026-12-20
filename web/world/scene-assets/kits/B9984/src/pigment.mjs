// B9984 · 雪屋与钟港。直接生成可重做的色图，材质不依赖网络或图片解码。
import * as T from '/three.module.js';

// 暗缝、冷面、本色、受光面、磨痕。数字表示金属度和粗糙度。
// 密度是每格的纹素数。色板以 sRGB 标定，顶点调节使用线性空间。
export const paints={
 oak:    ['grain','342022 57312a 794332 a56240 d49c69',.02,.81,96],
 pine:   ['grain','3b2928 744432 965f37 bf8a53 ebc483',0,.76,96],
 nut:    ['grain','211921 39252a 50352d 71462f a76941',0,.86,96],
 bark:   ['bark', '221b22 35222a 50352d 785041 a47751',0,.9,48],
 end:    ['end',  '392024 6a392a 935634 ce8957 e3b574',0,.8,96],
 iron:   ['forge','1c1b29 373748 505163 717184 a5a5ad',.32,.59,96],
 lead:   ['forge','323040 54515f 737789 9f9eaa d5d2cd',.27,.55,96],
 gold:   ['forge','542b28 8e4e2d c88a42 e3aa51 f8dca2',.39,.49,96],
 rust:   ['scale','3f2028 66312a 994332 c27040 d99558',.12,.82,96],
 green:  ['scale','23313a 3b535a 4f7a78 76a094 b8c89f',.1,.8,96],
 chalk:  ['stone','453746 75646b 998579 c6ab91 e8d6af',0,.86,48],
 stone:  ['stone','2a2735 46414c 635d66 837979 ada093',0,.84,48],
 slate:  ['stone','171827 2d2e40 424455 686777 998b8a',0,.83,48],
 brick:  ['stone','40232b 743631 9b4e39 c1704d e3a370',0,.9,48],
 loam:   ['crack','573332 865040 ac7557 d19d71 ebc39a',0,.95,48],
 sand:   ['dune', '674437 956241 c69765 e4bf89 f0d7a1',0,.97,48],
 seam:   ['stone','0c0c17 14131e 282331 38323b 58444b',0,1,48],
 marble: ['band', '5e4f58 928188 b5aaa3 d6cbba f1e1cc',0,.71,48],
 salt:   ['crack','474552 81747b b9a4a0 e1c9b5 f5ead4',.04,.52,48],
 snow:   ['dune', '8294af a8bdd1 d1dfeb e3eff5 faf8eb',0,.94,48],
 pack:   ['band', '364560 65799c 8a9fbc b0c7dc d4ecf1',0,.78,48],
 ice:    ['crack','2b354f 416083 638cac 8eb6c9 dcebf0',.09,.34,48],
 water:  ['flow', '141c37 233a56 325878 60879a 94b3b6',.12,.38,48],
 froth:  ['flow', '537893 8cb6c8 b0d0d7 d4e8eb fcf7df',.01,.64,48],
 hemp:   ['cord', '482c2b 775039 a07b4f c89a61 e7c088',0,.96,96],
 ivory:  ['glaze','724137 a06844 d09b62 f6deaf fff0c9',.05,.4,96],
 cloth:  ['weave','3f2730 734238 9e6a4a c28b5b deb680',0,.99,96],
 claret: ['weave','251924 431d2f 742937 9a4144 ca7052',0,.96,96],
 blue:   ['weave','191929 292943 434768 596381 9888a0',0,.95,96],
 flax:   ['weave','5a4842 998067 baa487 e8c99e f5e6bd',0,.97,96],
 leaf:   ['leaf', '16232b 253c34 45573c 737443 a6a560',0,.94,48],
 moss:   ['leaf', '232635 344536 636740 939549 d3bf66',0,.99,48],
 straw:  ['leaf', '54312c 935134 b57736 d7a254 f0cf79',0,.91,48],
 violet: ['glaze','332239 573858 825881 ae87a0 e1cbd2',.04,.57,96],
 glass:  ['glass','24304b 3b5575 7796af a8bfd3 f9e7c4',.06,.47,96,.265],
 film:   ['flow', '223349 445268 63778a 95a5a9 cbccd1',.13,.31,48,.58],
 amber:  ['glaze','8e4425 b94f23 e78a39 f7c162 fff0a2',.02,.49,96],
};
const pool=new Map(),n=96,wrap=i=>(i%n+n)%n,pi=Math.PI;
export function hash(x,y=0,s=1){
 let a=Math.imul(~~x,0x239b961b)^Math.imul(~~y,0xab0e9789)^Math.imul(~~s,0x67a19d63);
 a=Math.imul(a^a>>>16,0x21f0aaad);a=Math.imul(a^a>>>15,0x735a2d97);
 return ((a^a>>>15)>>>0)/4294967296;
}
function sample(kind,x,y,s){
 const h=(i,j,q=1)=>hash(Math.floor(wrap(i)/q),Math.floor(wrap(j)/q),s+q);
 const u=x*Math.PI/48,v=y*Math.PI/48,grain=h(x,y);
 const clouds=(h(x,y,8)+h(x+3,y-1,4)+h(x+1,y+2,2)+grain-2);
 const dir=y+1.9*Math.sin(2*u+.6*Math.sin(v))+1.43*Math.sin(u-v*3)+.4*Math.sin(4*u+2*v);
 const a=h(x,dir,4),b=h(x,dir,2),streak=h(x/12,dir),d=h(x+8,y-17,12);
 const seam=Math.abs(Math.sin(dir*pi/12));
 let k=2+.73*clouds;
 if(kind==='grain'||kind==='bark'){
   const ring=Math.hypot((x-51)*.49,y-44);
   k=1.9+.87*(a-.5)+.67*(b-.5)+.72*(streak-.5)+1.45*(h(0,dir)-.5);
   if(kind==='grain'&&ring<9)k=ring<2?0:Math.sin(ring*2.2)+1.68;
   if(kind==='bark')k+=.68*(h(x+3,y+1,6)-.5)+.39*(grain-.5);
   if(seam<.11&&b<.81)k-=1;
   if(h(x,dir,3)>.96&&grain>.25)k+=1.04;
 }else if(kind==='end')k=1.9+.91*Math.sin(Math.hypot(x-48,y-49)*1.73+clouds)+.47*clouds;
 else if(kind==='weave')k=1.95+(((x%3)+(y%3)*2)%4===0?.7:-.14)+.52*clouds+(y%12===0?.23:0);
 else if(kind==='cord')k=1.98+((x+y*2)%8<2?-.93:.22)+.51*clouds;
 else if(kind==='dune'||kind==='band'){
   const e=Math.cos(v*4+1.4*Math.sin(2*u)+.72*Math.sin(u+v*3));
   k=2+.58*clouds+e*(kind==='band'?.48:.26);
   if(e>.91&&a>.65)k+=.78;
   if(grain<.012)k-=.95;
 }else if(kind==='flow')k=1.97+.54*Math.cos(dir*pi/6)+.8*(a-.5)+.45*(b-.5)+(seam<.19&&streak>.67?.78:0);
 else if(kind==='crack'||kind==='stone'||kind==='scale'){
   k=2+.89*clouds+.55*(d-.5)+(grain<.053?-.8:0);
   if(kind==='crack'||kind==='scale'){
     let near=9,next=9;
     for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
       const X=Math.floor(x/16)+i,Y=Math.floor(y/16)+j;
       const dx=x/16-X-.15-.7*hash((X+6)%6,(Y+6)%6,s+22);
       const dy=y/16-Y-.15-.7*hash((Y+6)%6,(X+6)%6,s+35);
       const t=dx*dx+dy*dy;
       if(t<near){next=near;near=t}else if(t<next)next=t;
     }
     if(next-near<.048&&a>.24)k-=1.31;
     if(next-near<.095&&next-near>=.048&&a>.6)k+=.9;
   }
 }else if(kind==='forge')k=1.94+.69*clouds+(grain>.98?.86:0)+(seam<.1&&a<.38?.67:0);
 else if(kind==='glass'||kind==='glaze')k=2+.49*clouds+.26*Math.sin(u+v*3)+(grain<.02?-.65:0);
 else if(kind==='leaf')k=1.93+.92*clouds+(grain>.93?.64:0);
 return Math.min(4,Math.max(0,Math.round(k)));
}
export function pixels(key){
 const [kind,hex]=paints[key],buf=new Uint8Array(n*n*4),s=Object.keys(paints).indexOf(key)+19;
 const colors=hex.split(' ').map(x=>parseInt(x,16));
 for(let y=0,j=0;y<n;y++)for(let x=0;x<n;x++){
   const c=colors[sample(kind,x,y,s)];buf[j++]=c>>16;buf[j++]=c>>8;buf[j++]=c;buf[j++]=255;
 }
 return buf;
}
export function material(key){
 if(!paints[key])throw Error('未登记材质 '+key);
 if(pool.has(key))return pool.get(key);
 const [,,metalness,roughness,,opacity=1]=paints[key],map=new T.DataTexture(pixels(key),n,n,T.RGBAFormat);
 map.name='B9984-'+key;map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
 map.magFilter=T.NearestFilter;map.minFilter=T.NearestMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 const m=new T.MeshStandardMaterial({name:key,map,vertexColors:true,metalness,roughness,opacity,emissiveIntensity:0,
   transparent:opacity<1,depthWrite:opacity===1,side:T.DoubleSide,flatShading:true});
 pool.set(key,m);return m;
}
export function releasePaint(){
 for(const m of pool.values()){m.map.dispose();m.dispose()}
 pool.clear();
}
