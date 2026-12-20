// 复用三份 P0 定稿的未改动色图与数据图。颜色变体用线性顶点乘色。
export const library={
  oak:    ['OBJ-01 v1','-rough',512,256,'#794332'],
  rock:   ['WAY-01 v1','-rg',96,96,'#686573'],
  iron:   ['LIT-01 v1','-hrm',96,96,'#505163'],
  copper: ['LIT-01 v1','-hrm',96,96,'#e3aa51'],
  glass:  ['LIT-01 v1','-hrm',96,96,'#627b96'],
  wool:   ['WIN-05B v1','-hrm',96,96,'#7c3141']
};
export const files=Object.entries(library).flatMap(([k,[,tag]])=>[k+'.png',k+tag+'.png']);

// 主面色取样与变色层。木材含染色层，石材有低饱和铁质浸染。
export const dyes={
  oak:['oak',1,.95,.93], dark:['oak',.41,.38,.42], ash:['oak',1.32,1.50,1.46],
  tar:['oak',.16,.28,.41], mahogany:['oak',.7,.392,.48], wine:['oak',.34,.133,.272],
  blue:['oak',.126,.792,2.36], slatewood:['oak',.206,.887,2.174], bonewood:['oak',1.25,2.25,2.57],
  rock:['rock',1,.98,.94], shale:['rock',.41,.435,.51], ivory:['rock',2.05,1.89,1.49],
  limestone:['rock',1.58,1.44,1.18], ashlar:['rock',1.23,1.16,1.06],
  mortar:['rock',.21,.22,.24], coal:['rock',.15,.155,.187], salt:['rock',2.28,2.52,2.45],
  iron:['iron',1,1,1], lead:['iron',.53,.58,.63], steel:['iron',1.6,1.83,1.9],
  leadLight:['iron',1.12,1.21,1.28], blueiron:['iron',.66,1.31,1.65],
  copper:['copper',1,1,1], brass:['copper',1.34,1.52,1.37], worn:['copper',1.65,1.97,1.95],
  rust:['copper',.54,.47,.45], verdigris:['copper',.142,.91,2.18],
  tin:['iron',2.31,2.49,2.25], soot:['rock',.57,.455,.366], cloth:['wool',1,1,1],
};
export const hue=(dye,scale=1)=>{const [k,r,g,b]=typeof dye==='string'?dyes[dye]:dye;return [k,r*scale,g*scale,b*scale]};
// 在原始冷玻璃上染色。运行时仍由现场光决定亮度，没有自发光或固定背景。
export function stained(hex,strength=1) {
  const lin=n=>(n/=255,n<.04045?n/12.92:((n+.055)/1.055)**2.4);
  return ['glass',...[16,8,0].map((shift,i)=>strength*lin((hex>>shift)&255)/[.14,.206,.315][i])];
}
export function materials(T,textures={}){
  const m={};
  for(const [kind,[,tag]] of Object.entries(library)){
    const glass=kind==='glass', metal=['iron','copper','wool'].includes(kind);
    const map=textures[kind+'.png']??null, data=textures[kind+tag+'.png']??null;
    for(const t of [map,data])if(t){
      t.colorSpace=t===map?T.SRGBColorSpace:T.NoColorSpace;
      t.minFilter=T.LinearMipmapLinearFilter;
      t.magFilter=t===map||kind==='oak'?T.NearestFilter:T.LinearFilter;
      t.wrapS=t.wrapT=kind==='oak'?T.ClampToEdgeWrapping:T.RepeatWrapping;
      t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    }
    m[kind]=new T.MeshStandardMaterial({
      name:'B709/'+kind,vertexColors:true,map,roughnessMap:data,roughness:data?1:(glass?.28:.7),
      metalnessMap:metal?data:null,metalness:metal ? (data?.isTexture ? .87 : .52) : 0,
      bumpMap:kind==='oak'?null:data,bumpScale:glass?.001:kind==='rock'?.0036:.0022,
      envMapIntensity:glass?.7:metal?.86:.5,
      transparent:glass,opacity:glass?.42:1,depthWrite:!glass,side:glass?T.DoubleSide:T.FrontSide,
      forceSinglePass:false
    });
  }
  m.blocked=m.glass.clone();
  Object.assign(m.blocked,{name:'B709/smoked',transparent:false,opacity:1,side:T.FrontSide,depthWrite:true});
  m.blocked.color.setRGB(.145,.17,.2);
  m.blocked.roughnessMap=null;m.blocked.roughness=.63;
  return m;
}
export async function loadMaterials(T,base=new URL('./maps/',import.meta.url),loader=new T.TextureLoader()){
  const entries=await Promise.all(files.map(async name=>{
    const tex=await loader.loadAsync(new URL(name,base).href);
    tex.name=name;
    return [name,tex];
  }));
  return materials(T,Object.fromEntries(entries));
}
