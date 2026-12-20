// B649 · 退潮钟。局部 UV 原点在左上。颜色和物性使用同一套裁区。
import * as T from '/three.module.js'
import bank from './bank.mjs'

const {min,max,round,floor,hypot,sin,cos,abs,PI}=Math
const byte=n=>min(255,max(0,round(n)))
const clamp=x=>min(1,max(0,x))
const hex=n=>[n>>16,(n>>8)&255,n&255]
const mix=(a,b,t)=>a.map((v,i)=>byte(v+(b[i]-v)*t))
const scale=(a,t)=>a.map((v,i)=>i<3?byte(v*t):v)
const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
function noise(x,y,k=1) {
  let h=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(k,83492791)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  return ((h^(h>>>15))>>>0)/4294967296
}
const tiles={}
function tile(name,w,h,pixel) {
  const data=new Uint8Array(w*h*5)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set(pixel(x,y),(y*w+x)*5)
  tiles[name]={w,h,data,get(x,y) {
    const offset=(Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x)))*5
    return data.slice(offset,offset+5)
  }}
}
for(const [key,b] of Object.entries(bank)) {
  const palette=unpack(b.palette),ix=unpack(b.indices)
  tile(key,b.w,b.h,(x,y)=>{
    const i=(y*b.w+x)*b.n,k=5*(ix[i]+(b.n===1?0:256*ix[i+1]))
    return palette.subarray(k,k+5)
  })
}
// 木纹按受力面补磨痕。长轴 x，横断方向 y。掉漆露出同一条橡木纹。
function worn(color,x,y) {
  const a=tiles.oak.get(x,y), streak=y+round(sin(x*.052+y*.46)*.87)
  const chip=noise(floor((x+3)/11),floor(streak/2),14)
  const dent=Math.min(x,255-x)<(noise(2,y)*7)?1:0
  const dent2=noise(floor(x/5),streak,10)>.945&&noise(floor(x/16),y>>2,25)>.49
  const f=.72+.32*(a[0]-113)/54+noise(floor(x/17),floor(streak/3))*.13
  const under=scale([...hex(color),201,1],f)
  if((chip>.946&&noise(x,y)>.21)||dent||dent2)return mix(under,a,dent2?.85:.64)
  return under
}
tile('blue',256,96,(x,y)=>worn(0x38616c,x,y))
tile('red',256,96,(x,y)=>worn(0x923e35,x,y))
tile('hand',224,24,(x,y)=>{
  const a=tiles.oak.get(x+8,y+54),d=hypot((x-122)/32,(y-7)/19)
  const wear=clamp(1.05-d+.38*(noise(x>>2,y)-.5))
  return mix(a,[239,171,89,93,0],wear*.72)
})
// 向上爬的盐蚀线只落在一块指定的框料上，不随长木件重复。
tile('salt',228,20,(x,y)=>{
  const base=scale(tiles.oak.get(x+16,y+24),.85)
  const stem=round(9+sin(.2*x)*3.1+sin(.051*x)*3+sin(.42*x)*.8)
  const eddy=abs(hypot((x-163)*.52,y-8)-5)
  if(x>112&&x<196&&(((y===stem||y===stem+1)&&noise(x>>1,y,199)>.24)||eddy<.62)){
    return mix(base,[192,206,182,222,0],.45+.4*noise(x,y))
  }
  return base
})
tile('stone',144,96,(x,y)=>{
  const z=y+round(1.7*sin(x*.07)+.89*sin(.33*x+y*.078))
  const band=noise(x>>4,z>>2,49)
  const split=abs((x*.35+y*.83+7*sin(x*.11))%61-20)
  let shade=1+.19*(band-.55)+.095*(noise(x>>2,y>>2)-.5)
  if(split<1.1&&band<.52)shade-=.18
  if(noise(x>>1,z,3)>.963)shade+=.15
  if(noise(x>>2,z>>1,217)<.032)shade-=.11
  return scale([124,113,119,231,0],shade)
})
tile('brass',96,96,(x,y)=>{
  const [r,g,b,q,m]=tiles.copper.get(x,y)
  return [byte(87+.76*r),byte(44+1.05*g),byte(19+1.11*b),byte(.8*q),byte(.84*m)]
})
tile('steel',96,96,(x,y)=>{
  const [r,g,b,q,m]=tiles.iron.get(x,y)
  return [byte(1.38*r+12),byte(1.41*g+16),byte(1.35*b+15),byte(.73*q),byte(m*.9)]
})
tile('lead',96,96,(x,y)=>{
  const [r,g,b,q,m]=tiles.iron.get(x,y)
  return [byte(r*.65),byte(g*.62),byte(b*.64),byte(.89*q),byte(m*.67)]
})
// 织稿中部的开口海螺与破角星为本批用针。反面改用接线和稀疏回针。
const stitch=(x,y,back)=>{
  const p=tiles.drape.get(x,y)
  let ground=back?mix(p,tiles.port.get(x%48,y%48),.55):p
  if(x<9||x>70||y<9||y>181)return ground
  let dx=x-39.5,dy=y-70.5,d=hypot(dx,dy),a=Math.atan2(dy,dx)
  const ray=abs(cos(4*a)),thread=noise(x,y,87)
  const spiral=abs((d+1.6*a+5)%10-4.9)<.88&&d<11
  const broken=d>13.7&&d<15.1&&!(a>.13&&a<.72)
  const petals=d>15&&d<19+powRay(ray)*9&&ray>.9&&!(a>.14&&a<.68)
  const fin=dy>28&&dy<54&&abs(dx)<1.15&&y%5!==0
  const pearl=abs(dx)+abs(dy-55)<4 || abs(dx)+abs(dy+29)<3
  const gold=[244,177,72,204,9],silver=[246,212,151,218,5]
  if(spiral||broken||petals||fin||pearl){
    if(back&&(x+y)%3===0)return ground
    ground=mix(ground,thread>.68||pearl?silver:gold,back?.49:.69+thread*.26)
  } else if(d>12&&d<25&&thread>.78) ground=scale(ground,1.15)
  if(back&&y>136&&y<159&&x>20&&x<34){
    const edge=x===21||x===33||y===137||y===158
    ground=edge&&(x+y)%3?mix(ground,silver,.55):scale(ground,.76)
  }
  return ground
}
function powRay(r){return r*r*r*r*r*r*r*r*r*r*r*r}
tile('face',80,192,(x,y)=>stitch(x,y,false))
tile('lining',80,192,(x,y)=>stitch(x,y,true))
delete tiles.drape

export const padding=12, width=1024
const regions={}
let xx=0,yy=0,row=0
for(const [id,t] of Object.entries(tiles).sort((a,b)=>b[1].h-a[1].h)){
  if(xx+t.w+2*padding>width){ yy+=row;xx=row=0 }
  regions[id]={x:xx+padding,y:yy+padding,w:t.w,h:t.h}
  xx+=t.w+padding*2
  row=max(row,t.h+2*padding)
}
export const height=Math.ceil((yy+row)/16)*16
export const atlas={width,height,padding,regions}
export const albedo=new Uint8Array(width*height*4)
export const surface=new Uint8Array(width*height*4)
for(const [id,{x,y,w,h}] of Object.entries(regions)){
  const t=tiles[id]
  for(let v=-padding;v<h+padding;v++)for(let u=-padding;u<w+padding;u++){
    const i=((v+y)*width+u+x)*4, src=(max(0,min(h-1,v))*w+max(0,min(w-1,u)))*5
    albedo[i]=t.data[src]; albedo[i+1]=t.data[src+1]; albedo[i+2]=t.data[src+2]
    surface[i]=0;surface[i+1]=t.data[src+3];surface[i+2]=t.data[src+4]
    surface[i+3]=albedo[i+3]=255
  }
}
function texture(bytes,name,colorspace) {
  const map=new T.DataTexture(bytes,width,height,T.RGBAFormat)
  map.name=name; map.colorSpace=colorspace; map.magFilter=T.NearestFilter
  map.generateMipmaps=true; map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=4;map.flipY=false;map.needsUpdate=true
  return map
}
const colorMap=texture(albedo,'B649 · 色图',T.SRGBColorSpace)
const rm=texture(surface,'B649 · G 粗糙度 / B 金属度',T.NoColorSpace)
const properties={map:colorMap,roughnessMap:rm,metalnessMap:rm,vertexColors:true,roughness:1,metalness:1}
export const solid=new T.MeshStandardMaterial({name:'B649 · 门料',...properties})
// 每片均为闭合厚壳。双面材质按先背后正分两遍，不写透明深度。
export const clear=new T.MeshStandardMaterial({...properties,name:'B649 · 厚彩玻',side:T.DoubleSide,
  transparent:true,opacity:.51,depthWrite:false,forceSinglePass:false})
export function releaseMaps(){
  for(const a of [solid,clear,colorMap,rm])a.dispose()
}
export function uvOf(k,u,v){
  const r=regions[k]
  return [(r.x+.5+(r.w-1)*u)/width,(r.y+.5+(r.h-1)*v)/height]
}
// 单块不平铺。对长边先按目标密度裁样，超长构件从开料接缝处分段。
export function cut(key,w,h,seed=0,full=false) {
  const r=regions[key]
  if(!r)throw Error('未知料号 '+key)
  if(full)return (u,v)=>uvOf(key,u,v)
  const density=key==='stone'||key==='iron'||key==='lead'?48:96
  const W=min(r.w-1,max(2,w*density)),H=min(r.h-1,max(2,h*density))
  const x=r.x+.5+floor((r.w-1-W)*noise(seed,9,81))
  const y=r.y+.5+floor((r.h-1-H)*noise(24,seed,191))
  const rev=(seed%2)===1
  return (u,v)=>[(x+(rev?1-u:u)*W)/width,(y+v*H)/height]
}
export const palette={
  oak:['油橡木','3b2427','a7603c','cb8951','edbc7e'],end:['端面','50352d','a45f3d','cb8951','dea366'],
  hand:['掌痕','67382d','a7603c','d39252','efab59'],salt:['盐蚀','50352d','8b4f36','d19356','c0ceb6'],
  red:['红漆板','512a29','923e35','c46043','d4965b'],blue:['蓝漆板','1b3543','38616c','5d8585','c18453'],
  stone:['石灰岩','484053','7c7177','a79c98','cac1b3'],iron:['锻铁','242332','505163','717888','a0a8b4'],
  copper:['旧铜','4b2b2c','b36c3b','e3aa51','f7d58b'],steel:['抛磨铁','454557','7c8292','b7bfd0','e6e1de'],
  brass:['黄铜','905435','d99458','f7c97e','ffe69e'],lead:['铅条','181824','34323f','535669','868695'],
  glass:['厚彩玻底色','92aaba','b8cbd7','cedce1','ecf1f3'],slip:['锡釉','975a39','edd6b1','fff1db','fffaf0'],
  face:['正织面','321a37','812f42','cb564d','f4b148'],lining:['压缝里衬','321a37','671f3b','ab4249','dea578'],
  port:['呢料','321a37','671f3b','92334c','cb564d'],hem:['金线','77422e','d49347','f3bf68','ffe2a1'],
  hide:['皮带','341d2b','7b3a2a','ac5c34','dc9756'],twine:['编绳','624131','b97b42','dea761','f1d292']
}
