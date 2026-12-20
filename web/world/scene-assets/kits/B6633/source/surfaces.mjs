// B6633 从 B55 v1 扩展 · 局部可平铺的像素釉、年轮、金属锤纹等。无 DOM、随机数或异步加载依赖。
import * as T from '/three.module.js';
import {samples} from './relief.mjs';

export const recipes = {
  cork:   ['老树皮',     96,.94,.01,1],
  humus:  ['林地腐土',   48,.97,0,1],
  mire:   ['泥炭与湿泥', 48,.81,0,1],
  canvas: ['旧风帆',     96,.96,0,1],
  tile:   ['氧化红陶',   96,.76,.01,1],
  staves: ['湿桶板',     96,.83,.015,1],
  crust:  ['面包外壳',   96,.72,0,1],
  crumb:  ['气孔与切面', 96,.94,0,1],
  leaf:   ['叶脉',       96,.83,0,1],
  syrup:  ['半透糖渍层', 96,.34,0,.81],
  wax:    ['蜂蜡',       96,.48,.01,1],
  slip:   ['锡釉',       96, .27, .035, 1],
  biscuit:['露胎',       96, .93, 0, 1],
  grain:  ['顺纹木',     48, .78, .015, 1],
  end:    ['端面木',     48, .91, .01, 1],
  alloy:  ['锻造金属',   96, .43, .61, 1],
  burnish:['磨亮金属',   96, .25, .74, 1],
  honed:  ['磨光石',     48, .39, .01, 1],
  rock:   ['石料',       48, .92, 0, 1],
  weave:  ['粗织物',     96, .98, 0, 1],
  glass:  ['厚彩玻',     96, .18, .04, .193],
  frost:  ['磨砂玻璃',   96, .59, .02, .69],
  wet:    ['液面',       96, .24, .045, 1],
  pulp:   ['根菜与香叶', 96, .8, .005, 1],
};
// 参数为漫反射基色，几何分区和釉层沉积另用顶点色调节。
const families = {
  cork:{pine:'#543531',rough:'#80533e',twig:'#9c6842',sprout:'#a68a49'},
  humus:{loam:'#704b3c',soil:'#493336',turf:'#887040',lightSoil:'#bc8e62'},
  mire:{mud:'#423037',peat:'#6b4942',silt:'#96756a',ochreMud:'#bea073'},
  canvas:{sea:'#315474',sky:'#567ca1',band:'#ba6737',lining:'#e4c192',bleach:'#efd7aa'},
  tile:{brick:'#af4433',redClay:'#cc6039',russet:'#88332b',tangerine:'#ed8d56',scorch:'#542834',unfired:'#c08b6c'},
  staves:{cask:'#ab6235',stain:'#472432',porter:'#773d2e',brand:'#d69252'},
  crust:{toastDark:'#7c321f',baked:'#bd5625',honeys:'#d77a2d',blush:'#eaa64b',roast:'#99411e',cereal:'#e7b84e'},
  crumb:{crumb:'#ffde9d',paste:'#f0bf88',grainGold:'#efb844',saltRock:'#e4d9c5',fresh:'#fff4d5',curd:'#ffe4a5',rind:'#ec9c35'},
  leaf:{pineShade:'#1a3336',pineLight:'#426350',cedar:'#587348',spring:'#88a551',sage:'#b8c76c',mint:'#63926b',parsley:'#35614b',russetLeaf:'#b04b38'},
  syrup:{cherryJam:'#d83430',honeyJam:'#ef9728',jelly:'#ff632f',berry:'#8b192d'},
  wax:{wax:'#ffc256',comb:'#da782d',melt:'#ffefa3',seal:'#b03732',waxDark:'#854320'},
  slip:{ snow:'#fffaf0', milk:'#fff1db', bone:'#edd6b1', honey:'#d5a15b', toast:'#975a39',
    pearl:'#d5d7cf', butter:'#f4e8d6',
    pool:'#a3aca5', celadon:'#83b6af', tide:'#477b80', trench:'#295165', salt:'#c0e0ce',
    wine:'#a84940', madder:'#752d37', amber:'#eda345', ochre:'#ac642f', plum:'#694056',
    lilac:'#aca7ce', plumDark:'#443348', olive:'#91934f' },
  biscuit:{ clay:'#c27a52', foot:'#c9936a', fire:'#954931', flour:'#ffeecc', pale:'#e6ba8b', ember:'#612f28', marl:'#b8947b', mineral:'#88bbc5', chalk:'#e9dfcb' },
  grain:{ bark:'#664437', dark:'#472c29', pitch:'#2e2024', walnut:'#95563a', oak:'#bb7946', light:'#d99859', ash:'#ffcb80', cherry:'#914334', teak:'#a96642', cut:'#df995e' },
  alloy:{ iron:'#626074', wrought:'#3c3948', coal:'#282633', steel:'#89909d', lead:'#514852',
    brass:'#e3aa51', old:'#a36236', copper:'#ca6f43', bronze:'#884634', rust:'#834535', tin:'#adb2b6', zinc:'#698497', pewter:'#7e8796' },
  burnish:{ gold:'#ffcd71', edge:'#bbc7d4', silver:'#e9edf2', rose:'#ffae72', bright:'#fff0ba' },
  honed:{veinDark:'#645361',veinBase:'#ac9688',veinLime:'#e3c590',veinChalk:'#f1e1b5'},
  rock:{ slate:'#585366', stone:'#8c7c79', lime:'#baaa94', granite:'#756970', coalstone:'#353245', ashlar:'#665868', pumice:'#cba582', soot:'#302834', grit:'#9b8586' },
  weave:{ linen:'#efd6a3', sack:'#bc884c', red:'#a74135', green:'#537263', indigo:'#454862', rope:'#dba665' },
  glass:{ blueGlass:'#538bd5', roseGlass:'#f25150', seaGlass:'#6abbd5', goldGlass:'#ffb639', whiteGlass:'#aed3f4', petalGlass:'#b384ec', rubyGlass:'#a83157' },
  frost:{ quartz:'#bde1df', silverGlass:'#e2eff9', fog:'#829ab7' },
  wet:{ soup:'#c06729', stock:'#f6b03f', oil:'#ffda73', tea:'#863d20', rinse:'#54838f', slipWet:'#89bbb0', lees:'#b5886e', cream:'#ffe5af', water:'#8fc5c7' },
  pulp:{ peel:'#973927', carrot:'#ff7731', carrotLight:'#ffad43', turnip:'#ffe09a', beet:'#bb3949', beetLight:'#f47061', celery:'#8ba649', leaf:'#508143', stem:'#b7c867', herb:'#506440', heart:'#fff5c0' }
};
export const pigments = Object.freeze(Object.fromEntries(Object.entries(families).flatMap(([key,group])=>
  Object.entries(group).map(([name,value])=>[name,{key,value,color:new T.Color(value)}]))));
export const strips = {
  cork:['pine','rough','twig','cut'], humus:['soil','loam','turf','lightSoil'],
  mire:['mud','peat','silt','ochreMud'],canvas:['sea','sky','lining','bleach'],
  tile:['scorch','brick','redClay','tangerine'],staves:['stain','porter','cask','brand'],
  crust:['toastDark','baked','honeys','blush'],crumb:['paste','crumb','curd','fresh'],
  leaf:['pineShade','cedar','spring','sage'],syrup:['berry','cherryJam','jelly','honeyJam'],
  wax:['waxDark','comb','wax','melt'],slip:['trench','tide','celadon','snow'], biscuit:['ember','clay','foot','pale'],
  grain:['dark','walnut','oak','cut'], end:['bark','teak','light','ash'],
  alloy:['wrought','iron','steel','tin'], burnish:['old','brass','gold','bright'],
  honed:['veinDark','veinBase','veinLime','veinChalk'],
  rock:['coalstone','slate','stone','lime'], weave:['indigo','sack','linen','snow'],
  glass:['rubyGlass','blueGlass','seaGlass','whiteGlass'], frost:['fog','quartz','silverGlass','snow'],
  wet:['tea','soup','stock','oil'], pulp:['peel','carrot','carrotLight','heart']
};

const pi2 = Math.PI*2;
function hash(x,y,s=31) {
  let n=Math.imul(x,0x937c21bd)^Math.imul(y,0x6c8e9cf5)^Math.imul(s,0xa9b75441);
  n=Math.imul(n^(n>>>15),0x788ba513);
  return ((n^(n>>>16))>>>0)/4294967296;
}
const blend=(a,b,t)=>a+(b-a)*t;
const tune=t=>t*t*(3-2*t);
function field(x,y,a,b,k=9) {
  const u=x*a, v=y*b, i=Math.floor(u), j=Math.floor(v);
  const g=(m,n)=>hash(((i+m)%a+a)%a,((j+n)%b+b)%b,k);
  return blend(blend(g(0,0),g(1,0),tune(u-i)),blend(g(0,1),g(1,1),tune(u-i)),tune(v-j));
}
const step=(v,n)=>Math.round(v/n)*n;
const mod=n=>n-Math.floor(n);
const size=128;

function paint(key,x,y) {
  const u=(x+.5)/size, v=(y+.5)/size;
  const f=(a,b,k)=>field(u,v,a,b,k);
  const cloud=f(6,7,22), patch=f(17,19,15), spot=hash(x,y,77);
  let d=0, r=0,g=0,b=0;
  if(key==='grain'||key==='end'){
    const bend=f(4,9,3);
    let w=v+(bend-.5)*.055+Math.sin(pi2*(u+2*v))*.009;
    let dx=mod(u+.18)-.5, dy=(mod(v+.23)-.5)*3.2, rad=Math.hypot(dx,dy);
    let a;
    if(key==='grain') {
      w+=Math.sign(dy)*Math.max(0,.21-rad)**2*.97;
      a=mod(w*28);
      d=step(11+25*f(4,26,4)+17*(f(6,71,7)-.5),6);
      if (a<.19 && f(3,25,5)>.28) d+=22;
      if (a>.82 && f(3,25,5)>.54) d-=17;
      if (rad<.115) d+=mod(rad*22)>.66?42:5;
      if (rad<.039) d+=66;
      if (f(13,83,6)>.83) d+=27;
    } else {
      const X=mod(u)-.5, Y=mod(v)-.5;
      const R=Math.hypot(X*1.18,Y)+.035*(bend-.5);
      a=mod(R*14);
      d=step(11+25*f(14,14,21),6)+(a<.22?32:a>.85?-9:0);
      if(Math.abs(X-Y*.27)<.007 && Y>.18&&Y<.42)d+=43;
      if(Math.abs(Y+X*.42)<.006 && X>.23&&X<.39)d+=35;
    }
    g=-d*.19;b=-d*.32;
  } else if(key==='slip') {
    const drift=f(19,3,4), line=mod(15*v+cloud*.41);
    d=step(5+17*(1-cloud)+12*(drift-.5),5);
    if(line<.14&&patch>.54) d+=9;
    if(line>.88&&patch>.54) d-=5;
    if(spot>.995&&drift>.61) {d+=37;r+=10;b-=6;}
    r= r+step(10*(drift-.46),5); b+=step(16*(cloud-.57),6);
  } else if(key==='biscuit'||key==='rock'){
    const lo=f(5,11,16), flake=f(21,28,5);
    d=step(12+lo*25+(patch-.5)*35+(flake-.5)*17,8);
    if(key==='rock') {
      const k=mod(v*6+lo*.45+u*3+cloud*.76);
      if(k<.05&&patch>.44)d+=33;
      if(k>.91&&patch>.44)d-=14;
      if(flake<.18)d+=19;
    } else {
      if(spot<.028&&lo>.54) d+=41;
      if(spot>.96&&patch>.65)d-=19;
      b-=7;
    }
  } else if(key==='alloy'||key==='burnish') {
    const gloss=key==='burnish', cut=f(8,40,18), pit=f(33,33,31);
    d=step((gloss?11:25)+(patch-.5)*25+(cloud-.5)*29+(pit-.5)*18,7);
    if(cut<.13&&cloud<.46) d+=gloss?12:34;
    if(cut>.74) d-=16;
    if(!gloss&&pit<.22&&cloud>.66){d+=32;g+=12;r-=13;}
    b+=step(13*(.48-patch),5);
  } else if(key==='glass'||key==='frost') {
    const whorl=mod(u*4+v*3+cloud*.4+f(5,7,8)*.37);
    d=step(10+27*cloud+17*(patch-.5),8)+(whorl<.15?-18:whorl<.25?12:0);
    if (key==='frost') d+=step((spot-.5)*19,7);
    if(patch<.18&&spot>.94)d-=24;
    b+=7;g+=4;
  } else if(key==='weave') {
    d=step(18+cloud*24,6)+((x+y)%4<2?(x%2?15:-12):(y%2?19:-11));
    if(x%16===2||y%21===0)d+=6;
  } else if(key==='wet'){
    const curve=mod(11*v+2*u+2.3*cloud);
    d=step(12+22*cloud+15*(patch-.5),7)+(curve<.13&&patch>.44?-16:0);
    b-=step(12*cloud,5);
  } else {
    d=step(12+18*cloud+22*(patch-.5)+13*(f(8,22,6)-.5),7);
    if(spot>.96&&patch<.21)d+=22;
  }
  return [255-d+r,255-d+g,255-d+b,255];
}
const slots=new Map();
const values=new Map();
// 在局部坐标中读取已验明度。非周期裁片用镜像折返，端面完整映射到方形。
function detail(key,x,y) {
  const v=samples[key];if(!v)return 0;
  if(!values.has(key))values.set(key,Uint8Array.from(atob(v.pixels),c=>c.charCodeAt(0)));
  const [,,w,h]=v.rect;
  const mirrored=(u,n)=>Math.floor(Math.min(u,127-u)*Math.min(1,n/64))%n;
  let i=mirrored(x,w),j=mirrored(y,h);
  if(['rock','alloy','cork','end','canvas','humus','mire'].includes(key)){
    i=Math.floor(x*w/128);j=Math.floor(y*h/128);
  }
  if(key==='grain'||key==='staves')i=Math.floor(x*w/128);
  const q=(values.get(key)[j*w+i]-v.mean);
  return Math.min(35,Math.max(-96,q*({alloy:1.22,rock:1.52,tile:1.23,cork:1.56,grain:1.35}[key]||1.1)));
}
function texturePixel(key,x,y) {
  if(key==='honed'){
    const a=texturePixel('rock',x,y);
    return [0,1,2].map(i=>114+a[i]*.574).concat(255);
  }
  let [r,g,b]=paint(key,x,y);
  let q=detail(key,x,y),m=0;
  const a=field(x/128,y/128,22,23,56),k=hash(x,y,339);
  if(key==='crust'||key==='crumb'){
    const pore=field(x/128,y/128,41,49,18);
    q+=a<.31&&pore<.4?-56:a>.68&&pore>.61?16:0;
    if(key==='crust')m=Math.round((a-.5)*55)+(k>.96?21:0);
  } else if(key==='leaf'){
    q+=Math.abs(((y+(x%16)*.55)%17)-7)<1.1?15:a<.28?-26:0;
  } else if(key==='canvas'){
    q+=((y^x)&1)?11:-9;
  } else if(key==='wax'||key==='syrup'){
    q+=(a>.7?21:0)+(a<.32?-10:0);
  }
  return [r+q+m*.3,g+q+m*.82,b+q+m,255];
}
export function surface(key='slip') {
  if(slots.has(key))return slots.get(key);
  const [label,px,roughness,metalness,opacity]=recipes[key];
  const data=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++)data.set(texturePixel(key,x,y),(x+y*size)*4);
  const map=new T.DataTexture(new Uint8Array(data.buffer),size,size,T.RGBAFormat);
  map.name='B6633/'+key;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.NearestFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4; map.generateMipmaps=true;
  map.colorSpace=T.SRGBColorSpace; map.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({
    name:'B6633/'+key, map, vertexColors:true, roughness, metalness,
    opacity, transparent:opacity<1, depthWrite:opacity===1||key==='syrup',
    side:opacity<1?T.DoubleSide:T.FrontSide,
    envMapIntensity:key==='burnish'?1.24:key==='alloy'?1.06:.73,
  });
  // 厚壁已经包含内、外两层。果胶先写最近深度，避免将后壁算在浓稠液体的前面。
  if(key==='glass'){
    mat.side=T.FrontSide;
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'diffuseColor.a *= .32 + 1.87 * pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.);\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey=()=> 'B6633-thick-glass';
  }
  mat.userData={key,label,px,period:size/px};
  if(['alloy','rock','tile','staves','cork','grain','burnish','biscuit','crust'].includes(key)){
    const micro=new Uint8ClampedArray(data.length);
    for(let i=0;i<data.length;i+=4){
      const c=data[i+1];micro[i]=c;micro[i+1]=roughness*255+(221-c)*.62;
      micro[i+2]=255;micro[i+3]=255;
    }
    const rough=new T.DataTexture(new Uint8Array(micro.buffer),size,size,T.RGBAFormat);
    rough.name='B6633/'+key+'-rg';rough.wrapS=rough.wrapT=T.RepeatWrapping;
    rough.colorSpace=T.NoColorSpace;rough.magFilter=T.LinearFilter;rough.minFilter=T.LinearMipmapLinearFilter;
    rough.anisotropy=4;rough.generateMipmaps=true;rough.needsUpdate=true;
    mat.roughness=1;mat.roughnessMap=mat.bumpMap=rough;mat.bumpScale=['alloy','burnish'].includes(key)?.0012:.0028;
  }
  slots.set(key,mat);
  return mat;
}
// 自备几何不带顶点色时，复制材质，保留共享色图。
export function tinGlaze(tint='milk') {
  const m=surface('slip').clone();
  m.vertexColors=false; m.color.copy(pigments[tint].color);
  m.name='OBJ-03/v1/'+tint;
  return m;
}
export function disposeSurfaces() {
  for (const m of slots.values()) {m.map.dispose();m.roughnessMap?.dispose();m.dispose();}
  slots.clear();
}
