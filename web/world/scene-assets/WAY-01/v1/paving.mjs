// WAY-01 / v1 · 右手系。固定踏面 y=0，倒角与灰缝都只向下切。
import {layout,N,COUNT,SLOT,SIZE,PAD,BED,BOTTOM,cut,hash,random} from './layout.mjs';
export {loadStone,disposeStone,strata,swatches} from './stone.mjs';
export const profile=Object.freeze({x:1,z:1,top:0,bed:BED,bottom:BOTTOM,
  joints:[14/N,48/N,82/N],axis:'+Y',turn:-Math.PI/2});
export const mouths=Object.freeze([[0,0,-.5],[.5,0,0],[0,0,.5],[-.5,0,0]]);
const forms=Array.from({length:COUNT},(_,i)=>layout(i));

// 以世界格定位，切小区重新生成也不重排。每个对齐的 3×3 列表里不会抽到相同的石纹。
export function choose(x,z,seed=4719){
  if(![x,z,seed].every(Number.isSafeInteger)) throw TypeError('格与种子须为整数');
  const slot=(x%3+3)%3+3*((z%3+3)%3);
  const r=random(Math.floor(hash(Math.floor(x/3),Math.floor(z/3),seed)*4294967296));
  const deck=Array.from({length:COUNT},(_,i)=>i);
  for(let n=COUNT-1;n>0;n--){
    const i=Math.floor(r()*(n+1));
    [deck[i],deck[n]]=[deck[n],deck[i]];
  }
  const spin=Math.floor(r()*4);
  return {variant:deck[slot],turn:((slot<4?slot:Math.floor(hash(x,z,seed)*4))+spin)%4};
}

function build(T,material,tiles,far=false){
  const position=[],uv=[],color=[],indices=[];
  if(!material?.isMeshStandardMaterial)throw TypeError("请传入 loadStone(T,'setts') 的材质");
  // 所有三角形指向外侧。坐标按东、南绘制，进 Three.js 后反转绕序。
  function vertex(x,y,z,u,v,i,ink){
    position.push(x,y,z);
    uv.push(((i%4)*SLOT+PAD+u)/SIZE,1-((i>>2)*SLOT+PAD+v)/SIZE);
    color.push(ink,ink,ink);
    return position.length/3-1;
  }
  const tri=(a,b,c)=>indices.push(a,c,b);
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
  for(const {variant:k,turn,x:cx,z:cz,sides,base,patina} of tiles){
    if(!forms[k]||!Number.isInteger(k)||!Number.isInteger(turn)||turn<0||turn>3)
      throw RangeError('variant 0–11，turn 0–3');
    const cos=[1,0,-1,0][turn],sin=[0,1,0,-1][turn];
    let value=1;
    function at([u,v],y=0,ink=1,i=k,U=u,V=v){
      const x=u/N-.5,z=v/N-.5;
      return vertex(cx+x*cos-z*sin,y,cz+x*sin+z*cos,U,V,i,ink*value);
    }
    const corners=[[0,0],[N,0],[N,N],[0,N]];
    if(!far)quad(...corners.map(p=>at(p,BED,.74)));
    if(base)quad(...corners.slice().reverse().map(p=>at(p,BOTTOM,.36,12+k%4,p[0],44+p[1]/16)));
    const enabled=edge=>sides&(1<<((edge+turn)%4));
    function skirt(edge,points){
      const i=12+(k+edge)%4;
      const side=([p,h],ink)=>at(p,h,ink,i,[p[0],p[1],N-p[0],N-p[1]][edge],40-h*N);
      quad(side(points[0],.65),side(points[1],.65),side(points[2],.94),side(points[3],.94));
    }
    for(let e=0;e<4;e++){
      const a=corners[e],b=corners[(e+1)%4];
      const upper=far?0:BED;
      if(enabled(e)) skirt(e,[[a,BOTTOM],[b,BOTTOM],[b,upper],[a,upper]]);
    }
    if(far){
      // 整片远切。保留切面与 4×4 个着色点，缝的深度交给原有颜色与微表面图。
      const pivots=[0,31,65,96],ids=[];
      for(let z=0;z<4;z++)for(let x=0;x<4;x++){
        if(patina){
          const [gx,gz,seed]=patina,ax=[-2,-1,1,2][x],az=[-2,-1,1,2][z];
          value=.73+.42*hash(4*gx+2+ax*cos-az*sin,4*gz+2+ax*sin+az*cos,seed+29);
        }
        ids.push(at([pivots[x],pivots[z]]));
      }
      for(let z=0;z<3;z++)for(let x=0;x<3;x++){
        const a=z*4+x;quad(ids[a],ids[a+1],ids[a+5],ids[a+4]);
      }
      continue;
    }
    for(const {foot,crown,kind,id} of forms[k]){
      if(patina){
        // 同一块跨格石使用同一色偏，四分之一块按交点、半块按边与方向索引。
        const [gx,gz,seed]=patina;
        const u=kind==='corner'?0:id%3===1?1:3;
        const edge=(Math.floor(id/3)+turn)%4;
        const [dx,dz]=[[u,0],[4,u],[4-u,4],[0,4-u]][edge];
        const weather=kind==='core'?hash(gx,gz,seed+id*97):hash(4*gx+dx,4*gz+dz,seed+29);
        value=.73+weather*.42;
      }
      const top=crown.map(p=>at(p));
      const face=T.ShapeUtils.triangulateShape(crown.map(p=>new T.Vector2(...p)),[]);
      for(const [a,b,c] of face)tri(top[a],top[b],top[c]);
      for(let j=0;j<crown.length;j++){
        const l=(j+1)%crown.length;

        const a=foot[j], b=foot[l], c=crown[l], d=crown[j];
        if(cut(a,b)) {
          const e=a[1]===0&&b[1]===0?0:a[0]===N&&b[0]===N?1:a[1]===N&&b[1]===N?2:3;
          if(enabled(e))skirt(e,[[a,BED],[b,BED],[c,0],[d,0]]);
        } else {
          quad(at(a,BED,.64),at(b,BED,.64),at(c),at(d));
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.setIndex(indices);
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,material);
  mesh.receiveShadow=true;mesh.castShadow=true;
  mesh.userData.placement=tiles;
  return mesh;
}

// 单件。sides 位掩码按北、东、南、西为 1、2、4、8。传入 0 可去掉隐藏的切面。
export function createPaver(T,material,{variant=0,turn=0,sides=15,base=true}={}){
  const mesh=build(T,material,[{variant,turn,x:0,z:0,sides,base}]);
  mesh.name='WAY-01.砌石路面标准块';
  return mesh;
}

// 连铺合批。根在整片顶面中心，origin 是左上角的整数世界格，独立于根的三维位置。
export function layCourse(T,material,{width=3,depth=3,seed=4719,origin=[0,0],base=true,far=false}={}){
  if(![width,depth].every(n=>Number.isSafeInteger(n)&&n>0))throw RangeError('宽深请用正整数');
  const cells=[];
  for(let z=0;z<depth;z++) for(let x=0;x<width;x++){
    const sides=(z===0?1:0)|(x===width-1?2:0)|(z===depth-1?4:0)|(x===0?8:0);
    const patina=[x+origin[0],z+origin[1],seed];
    cells.push({...choose(...patina),x:x-(width-1)/2,z:z-(depth-1)/2,sides,base,patina});
  }
  const mesh=build(T,material,cells,far);
  mesh.name='WAY-01.连铺';return mesh;
}
