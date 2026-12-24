import * as T from '../three.module.js';
import {box,group,rod,rock,cylinder,batch} from '../materials.js';
import {archRing,axes,bracketProfile,causewayBays,contains,firMask,firSprays,grain,gridFor,keyOf,ridgeCuts,rise,stableCode,supportFrame,terraceBays} from './layout.js';
import {finishResponse} from '../scene-catalog.js';
import {soil} from './soil.js';
import {discardGeometry,fromPieces} from './library.js';

// 土石、坡壁和路肩共用一组有厚度的连续剖面。每种表面一次提交，不在格缝里塞第二道墙。
const rockColors=[0x504a51,0x74676a,0x69616a,0x594f56];
const paving=[0x877875,0x8b817b,0x897875,0x81767a,0x94837a];
const backgrounds={forest:[0x354237,0x414838,0x4d5037,0x494636],
  clay:[0x814e39,0x966547,0x9c754e,0x86543e],slate:[0x474856,0x555361,0x525465,0x424456]};
const both=[-1,1];

// 从世界坐标连续取样，纹理跨过接缝。图案只作为环境材质，不承载角色或叙事信息。
function grainMap(kind) {
  const cliff=kind==='cliff',size=cliff?128:64,data=new Uint8Array(size*size*4);
  for (let z=0;z<size;z++) for (let x=0;x<size;x++) {
    const code=grain({x:0,z:0},x,z,71),k=(z*size+x)*4;
    const band=kind==='wood'?Math.floor(z/8):Math.floor(z/16);
    const u=(x+band*16)%32,v=z%16;
    let value=191+code%44;
    if (cliff) {
      // 每四格一个循环。沉积层沿断面横向延续，竖向裂隙随层位错开。
      const a=x*Math.PI/64,b=z*Math.PI/64;
      const h=(z+128+Math.round(3*Math.sin(a)+1.5*Math.sin(3*a+b)+Math.sin(7*a)))%128;
      const row=h>>4,step=h%16;
      const fissure=(x+row*17+Math.round(3*Math.cos(2*b)+Math.sin(11*b))+128)%32;
      // 同一处露头有明暗碎面、矿脉和水痕，劈理不能在整片山壁上等宽贯通。
      const chip=Math.sin(3*a+2*b)+Math.cos(7*a-b)+.51*Math.sin(14*a+3*b);
      const fold=Math.cos(h*Math.PI/8+chip);
      const crack=(x+row*13+128+Math.round(6*Math.sin(b+2*a)+Math.cos(22*b)))%64;
      value+=19*fold+22*chip+((row*13)%19)-13;
      if(!step && chip<.13 || !fissure && step<11 && chip>.22 || crack<2) value-=92;
      else if(step===1 && chip<.51 || fissure===1 && step<10 || crack===2) value+=34;
      else if((h+Math.floor(2*Math.cos(a)))%5===0 && fold>.12) value-=26;
      if(code%9===0) value-=34;
      if(chip<-.72 && step>8) {
        data[k]=Math.min(255,Math.max(35,value*.74));data[k+1]=Math.min(255,Math.max(39,value*.96));
        data[k+2]=Math.min(255,Math.max(26,value*.63));data[k+3]=255;continue;
      }
    } else if (kind==='limestone') {
      // 墙脚的灰缝由石块外形给出。料面只留断续矿纹、锤点和沁色，不再套第二层砖缝。
      const a=x*Math.PI/32,b=z*Math.PI/32;
      const lamina=Math.cos(3*b+1.75*Math.sin(2*a+b))+Math.cos(4*a-b)*.55;
      const fossil=Math.cos(11*b+Math.sin(2*a+3*b)*2.4+2*Math.sin(a));
      value+=16*lamina+(fossil>.72?14:0);
      if(code%31<2) value-=55;
      const iron=Math.max(0,lamina-.62);
      data[k]=Math.min(255,value+iron*19);
      data[k+1]=Math.min(255,value-iron*9);
      data[k+2]=Math.min(255,value-iron*25);
      data[k+3]=255;continue;
    } else if (kind==='stone' || kind==='tile') {
      value+=((band*7+(x+band*16>>5)*11)%21);
      if (!u || !v) value-=72;
      else if (v===1 || u===1) value+=20;
      else if (v===15 || u===31) value-=26;
    } else if (kind==='wood') {
      value+=10*Math.sin((z+Math.sin(x*.196)*.63)*1.7);
      if (!(z%8)) value-=64;
    } else if(kind==='cloth') {
      // 经纬交错的粗麻布。织线在同一组局部 UV 上跨过所有曲面小片。
      value+=((x+z)%2?13:-8)+(x%7===0?15:0)-(z%5===2?21:0);
      if(code%71===0) value-=39;
    } else {
      value+=10*Math.cos((x+z*.5)*.19);
      if (code%17===0) value-=36;
    }
    data[k]=data[k+1]=data[k+2]=Math.max(0,Math.min(255,value));
    data[k+3]=255;
  }
  return surfaceMap(data,size);
}

function surfaceMap(data,size,repeat=true) {
  const texture=new T.DataTexture(data,size,size);
  if(repeat) texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.NearestFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

// 单个分块独占几何和材质。不会改动图集工厂或相邻楼层的共用材质。
export function skin(origin,kind) {
  const positions=[],uv=[],colors=[],indices=[];
  const sprig=kind==='sprig';
  const period=kind==='cliff'?4:2,finishKind=sprig?'leaf':kind==='cliff'||kind==='limestone'?'stone':kind;
  const color=new T.Color();
  function quad(a,b,c,d,tint,projection='y',gain=1,from=0,to=1) {
    const start=positions.length/3;
    color.set(tint).multiplyScalar(gain);
    for (const p of [a,b,c,d]) {
      positions.push(...p);
      if(!sprig) uv.push((projection==='x'?p[2]+origin.z:p[0]+origin.x)/period,
        (projection==='y'?p[2]+origin.z:p[1]+origin.y*rise)/period);
      colors.push(color.r,color.g,color.b);
    }
    if(sprig) uv.push(0,from,1,from,1,to,0,to);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  function flat(x,y,z,w,d,tint) {
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2;
    quad([l,y,a],[l,y,b],[r,y,b],[r,y,a],tint);
  }
  function wall(x,z,dx,dz,top,bottom,length,tint,lip=0,gain=1) {
    if (bottom>=top) return;
    const u=-dz*length/2,v=dx*length/2;
    quad([x-u,top,z-v],[x+u,top,z+v],[x+u+lip*dx,bottom,z+v+lip*dz],[x-u+lip*dx,bottom,z-v+lip*dz],
      tint,dx?'x':'z',gain);
  }
  function finish(root) {
    if (!indices.length) return;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const map=sprig?surfaceMap(firMask(),64,false):grainMap(kind);
    const material=new T.MeshStandardMaterial({name:'地层/'+kind,map,bumpMap:sprig?null:map,bumpScale:.033,alphaTest:sprig?.36:0,
      roughness:finishResponse[finishKind].roughness,vertexColors:true,side:T.DoubleSide});
    const mesh=new T.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    Object.assign(mesh.userData,{finish:finishKind,ownedSurface:true});
    root.add(mesh);
    return mesh;
  }
  return {quad,flat,wall,finish};
}
export function disposeSkin(root) {
  root.traverse(o=>{
    if (o.isInstancedMesh) o.dispose();
    if (!o.userData.ownedSurface) return;
    o.geometry.dispose();
    o.material.map.dispose();
    o.material.dispose();
  });
}

// 沿弯曲的树心逐枝铺针叶。枝条有各自的出枝角、落差和扭转，近坡与失载远坡共用。
function fir(bark,leaves,p,h,w,code,compact) {
  const {lean,skew,branches}=firSprays(code,compact);
  const axis=(t,x,z,y=0)=>p(h*lean*t*t+x,h*t+y,h*skew*t+z);
  const peg=(i,t)=>{
    const a=i*Math.PI*.5,r=h*(.019-.016*t);
    return axis(t,r*Math.cos(a),r*Math.sin(a));
  };
  for(let i=0;i<4;i++) for(const [a,b] of [[0,.48],[.48,1]]) {
    bark.quad(peg(i,a),peg(i+1,a),peg(i+1,b),peg(i,b),0x624941,i%2?'x':'z',i%2?.86:1.1);
  }
  const hue=[0x496857,0x3b625f,0x647750,0x48646b,0x486b55][code%5];
  for(const {t,angle,radius,fall,width,twist,bend,gain} of branches) {
    const r=w*radius,dx=Math.cos(angle),dz=Math.sin(angle);
    const section=(q,k)=>{
      const side=k*width*(.15+.85*Math.sin(q*2.18));
      const spread=side+bend*q*q;
      return axis(t,r*(dx*q-dz*spread),r*(dz*q+dx*spread),
        r*(side*twist-fall*q+.11*Math.sin(Math.PI*q)));
    };
    const l=section(0,-1),r0=section(0,1),a=section(1,1),b=section(1,-1);
    if(compact) leaves.quad(l,r0,a,b,hue,'y',gain);
    else {
      const mid=section(.56,1),end=section(.56,-1);
      leaves.quad(l,r0,mid,end,hue,'y',gain*.86,0,.56);
      leaves.quad(end,mid,a,b,hue,'y',gain*1.14,.56,1);
    }
  }
}

export function forestBackup(width,variant,seed) {
  const root=new T.Group(),origin={x:0,y:0,z:0};
  const bark=skin(origin,'wood'),leaves=skin(origin,'sprig');
  const count=Math.ceil(width/1.06),span=width/count;
  for(let j=0;j<count;j++) {
    const u=(j+.5)/count-.5;
    if(variant===4 && Math.abs(u)<.19) continue;
    const code=grain(origin,j,variant,seed),z=(code%9-4)*.11;
    const h=(variant===3?3.76:variant===2?1.91:1.58)*(.73+.59*((code>>>6)%17)/16);
    fir(bark,leaves,(x,y,v)=>[x+width*u,y-.04,z+v],h,Math.min(span*.78,h*.32),code,true);
  }
  bark.finish(root);leaves.finish(root);
  return root;
}

// 在近岸和天际线之间补低层屋顶、林簇。每个位置使用固定的世界种子，一次提交，
// 路口、屋身、水位及上下层通路均按原有轮廓整块避开。无门、标记、灯或可选对象。
export function lowerDistrict(env,plots,town,compact) {
  const root=new T.Group(),face=skin(env.origin,town?'stone':'cliff');
  const needles=town?null:skin(env.origin,'sprig');
  const foundation=env.base-.055;
  for(const [x,z,code] of plots) {
    let n=code;
    const random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
    const phase=(code%4)*Math.PI/2,dx=Math.cos(phase),dz=Math.sin(phase);
    const p=(u,y,v)=>[x+dx*u+dz*v,y,z+dx*v-dz*u];
    const yard=((town?-8.1:-6)-env.origin.y)*(env.rise??rise)-.45+random()*.48;
    const solid=(u,v,base,top,w,d,tint)=>{
      const l=u-w/2,r=u+w/2,b=v-d/2,f=v+d/2;
      for(const [a,c,e,g] of [[l,b,l,f],[l,f,r,f],[r,f,r,b],[r,b,l,b]]) {
        face.quad(p(a,top,c),p(a,base,c),p(e,base,g),p(e,top,g),tint,a===e?'x':'z',.93);
      }
      face.quad(p(l,top,b),p(l,top,f),p(r,top,f),p(r,top,b),tint);
    };
    if(town) {
      // 土台的内缝接到基座，山墙收尖。脊瓦、压檐石和烟囱在转角可以看见背面。
      solid(0,0,foundation,yard,4.52,4.52,0x534854);
      const count=code%5<=2?1:2,step=4.1/count;
      for(let i=0;i<count;i++) {
        const u=step*(i+.5-count/2),v=(random()-.5)*.71;
        const base=yard+1.12+random()*1.69,peak=base+.49+random()*.77;
        const w=step*.448,d=1.02+random()*.71;
        const roof=[0x774c49,0x514756,0x565468,0x945747,0x656071][(i+code)%5];
        const wall=[0x967365,0x806663,0xae8b6e,0x886457][(i+code)%4];
        solid(u,v,yard-.09,base,2*w,2*d,wall);
        for(const sign of both) {
          const g=u+sign*w;
          face.quad(p(g,base,v-d),p(g,peak,v),p(g,base,v+d),p(g,base,v+d),wall,'x');
          const end=v+sign*(d+.145);
          const edge=(q,t)=>p(u+q,(base-.065)*t+peak*(1-t),end*t+v*(1-t));
          const bands=compact?3:6;
          for(let j=0;j<bands;j++) {
            const from=j/bands,to=(j+1)/bands,l=-w-.073,r=w+.073;
            face.quad(edge(l,to),edge(r,to),edge(r,from),edge(l,from),roof,'y',.87+((code+i+j*7)%9)*.023);
            const a=edge(l,to),b=edge(r,to);
            face.quad(a,b,[b[0],b[1]-.055,b[2]],[a[0],a[1]-.055,a[2]],0x382f3b,'z');
          }
          solid(u,end,base-.141,base-.054,2*w+.154,.076,0x463844);
          const beam=g+sign*.037;
          solid(beam,v,yard,peak,.076,.075,0x503941);
          solid(beam,v,base-.14,base-.038,.082,2*d+.08,0x604044);
          for(const k of both) {
            const v0=v+k*(d-.103);
            solid(beam,v0,yard,base,.076,.092,0x503941);
            if(!compact) face.quad(p(beam+sign*.04,base+.022,v0),p(beam+sign*.04,base-.15,v0),
              p(beam+sign*.04,base-.75,v),p(beam+sign*.04,base-.61,v),0x63474b,'x');
          }
          if(!compact) {
            const count=Math.ceil(w/.49);
            for(let k=0;k<=count;k++) {
              const b=u-w+2*w*k/count;
              solid(b,v+sign*d,yard,base,.078,.082,0x59424a);
            }
            solid(u,v+sign*d,base-.79,base-.736,2*w,.087,0x59424a);
          }
        }
        solid(u,v,peak-.053,peak+.042,2*w+.21,.132,0x453c48);
        const stack=u+w*.4,offset=v-.4;
        if((code+i)%3) {
          solid(stack,offset,base,peak+.41,.283,.284,0x78524b);
          solid(stack,offset,peak+.35,peak+.47,.35,.352,0x9a7865);
        }
      }
    } else {
      // 低丘从根盘向外分成苔土、风化肩和碎石嵌脚。石缘接到最低地层，藏进相邻坡脚。
      const crest=yard+.53+random()*.85;
      const dome=(u,v)=>crest-.17*(u*u+v*v);
      const ring=Array.from({length:12},(_,i)=>{
        const a=(i+random()*.32)*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a);
        const mid=1.12+random()*.51,edge=2.01+random()*.45;
        const shelf=crest-.52-random()*.58;
        const outer=2.62+random()*.25;
        return [p(dx*mid,crest-.15*mid*mid+random()*.12,dz*mid),
          p(dx*edge,shelf,dz*edge),p(dx*outer,shelf-.23-random()*.41,dz*outer),
          p(dx*outer,Math.min(foundation,shelf-.79),dz*outer)];
      });
      const top=p(0,crest,0);
      for(let i=0;i<ring.length;i++) {
        const [a,b,c,d]=ring[i],[e,f,g,k]=ring[(i+1)%ring.length];
        const moss=[0x495743,0x4a5441,0x424e3a][(i+code)%3];
        face.quad(a,top,e,e,moss);
        face.quad(a,e,f,b,0x42503c,'y',.75+.24*random());
        const plane=Math.abs(b[0]-f[0])>Math.abs(b[2]-f[2])?'z':'x';
        face.quad(b,f,g,c,random()<.42?0x454b42:0x49454a,plane);
        face.quad(c,g,k,d,0x35373f,plane);
      }
      // 鲜蕨和矮松顺着实际坡面落根，掩住相邻林簇的接缝。独立取种，不挪动树心。
      for(let i=0;i<ring.length;i++) {
        const k=grain(env.origin,x,z,code^Math.imul(i+1,97));
        if(k%6===0) continue;
        const [m,l]=ring[i],r=ring[(i+1)%ring.length][1];
        const a=.16+.56*((k>>>7)%11)/10,b=(1-a)*.59;
        const base=m.map((v,j)=>v*a+l[j]*b+r[j]*(1-a-b));
        const size=.32+.41*((k>>>3)%19)/18;
        for(let j=0;j<(compact?4:8);j++) {
          const f=k%73+j*2.39996,d=size*(.49+.51*Math.sin(f)**2);
          const dx=d*Math.cos(f),dz=d*Math.sin(f),w=.32+.21*Math.cos(f+1);
          const at=(t,s)=>[base[0]+t*dx-s*dz,base[1]+(t*(j%3*.31+.48)-.14)*d,base[2]+t*dz+s*dx];
          needles.quad(at(0,-.06),at(0,.06),at(1,w),at(1,-w),j%2?0x718051:0x586c45,'y',.84+j%4*.16);
        }
      }
      const trees=3+(code>>>6)%3;
      for(let j=0;j<(compact?3:trees);j++) {
        const a=2.4*j+phase,r=j===0?0:.92+random()*.76,u=r*Math.cos(a),v=r*Math.sin(a);
        const base=dome(u,v)-.24,h=(j===0?2.69:1.37)+random()*(j===0?1.44:1.81);
        const w=h*(.254+.096*random());
        fir(face,needles,(x,y,z)=>p(u+x,base+y,v+z),h,w,grain(env.origin,x,z,code^j),compact);
      }
    }
  }
  for(const mesh of [face.finish(root),needles?.finish(root)]) if(mesh) mesh.castShadow=false;
  root.userData.farGround=true;
  root.userData.essential=true;
  return root;
}

// 分砌拱与石柱。拱面局部 X 沿跨度，正负 Z 各有一道楔石，拱腹一直砌到背面。
// 弓矢和墩脚由调用处按真实留地给出。成排接合只共用砂浆缝，灯光仍逐面计算。
export function stonework(env,warm=false) {
  const cuts=skin(env.origin,'stone');
  const palette=warm?[0x946858,0x735453,0x8f6557,0x835e59,0x9d7964]:
    [0x746875,0x655e6a,0x696574,0x786d72,0x887972];
  const edge=warm?0xc08b63:0xb19a7f;
  function pier(x,z,bottom,top,w,d,salt=0) {
    if(top<=bottom+.012) return;
    const height=top-bottom,n=Math.max(1,Math.round(height/.38));
    const ledge=(y,offset)=>{
      const a=w*.5*offset,b=d*.5*offset,r=Math.min(.126,a*.27,b*.27);
      return [[-a+r,-b],[-a,-b+r],[-a,b-r],[-a+r,b],[a-r,b],[a,b-r],[a,-b+r],[a-r,-b]]
        .map(([u,v])=>[x+u,y,z+v]);
    };
    let base=ledge(bottom,.9);
    cuts.quad(base[1],base[2],base[5],base[6],palette[1]);
    for(let k=0;k<n;k++) {
      const y=bottom+height*(k+1)/n;
      const rim=k===0 || k===n-1 || k===n-2 && n>=7;
      const s=grain(env.origin,x+k,z,salt),f=rim?1:.79+(s%7)*.009;
      const c=rim && k===n-1?edge:palette[s%5];
      const h=Math.min(.046,height/n*.21);
      for(const [v,r,light] of [[y-height/n+h,f,.6],[y-h,f,.97],[y,f*.88,1.22]]) {
        const next=ledge(v,r);
        for(let j=0;j<8;j++) {
          const e=(j+1)%8;
          cuts.quad(base[j],base[e],next[e],next[j],c,j===1 || j===5?'x':'z',light*(j%2?1:.88));
        }
        base=next;
      }
    }
    for(let i=1;i<7;i++) cuts.quad(base[0],base[i],base[i+1],base[i+1],edge);
  }
  function arch(x,y,z,width,depth,drop,salt=0,angle=0) {
    if(width<=.52 || drop<.18) return;
    const n=2*Math.ceil(width/.98)+1,cs=Math.cos(angle),sn=Math.sin(angle);
    const point=(u,h,v)=>[x+u*cs+v*sn,y+h,z-u*sn+v*cs];
    const t=archRing(width,drop);
    const curve=(i,r,v)=>{
      const a=Math.PI*i/n;
      return point(-Math.cos(a)*(width*.5+r),-drop+(drop-t+r)*Math.sin(a),v);
    };
    const face=Math.abs(cs)>.5?'z':'x';
    for(let i=0;i<n;i++) {
      const key=i===(n-1)/2;
      const l=i+.018,r=i+.982;
      const s=grain(env.origin,x+i,z,salt);
      const tint=key?edge:palette[s%5];
      const inner=key?-t*.25:0,lip=.02+(s%5)*.006+(key?.047:0);
      const a=depth/2;
      const wedge=(u,c,v)=>curve(u,c,v);
      cuts.quad(wedge(i,inner,-a),wedge(i,inner,a),wedge(i+1,inner,a),wedge(i+1,inner,-a),
        palette[1],'y',.62);
      for(const side of both) {
        const b=side*a,v=b+side*lip;
        // 背层封住楔缝，拱肩上接连续承压带。
        const p=curve(i,0,b),q=curve(i+1,0,b);
        const high=pt=>[pt[0],y,pt[2]];
        cuts.quad(p,q,high(q),high(p),palette[1],face,.72);
        const top=curve(l,t*.93,v),end=curve(r,t*.93,v);
        cuts.quad(curve(l,inner,v),curve(r,inner,v),end,top,tint,face,1.04);
        cuts.quad(curve(l,inner,b),curve(r,inner,b),curve(r,inner,v),curve(l,inner,v),tint,face,.63);
        cuts.quad(top,end,curve(r,t,b),curve(l,t,b),edge,face,1.09);
        for(const u of [l,r]) cuts.quad(curve(u,inner,b),curve(u,inner,v),curve(u,t*.93,v),curve(u,t,b),
          palette[1],face,.64);
      }
    }
  }
  return {pier,arch,finish:cuts.finish};
}

// 路肩延展只在没有可走面的格里进行。低层可走时让出上层实体的整个投影，不把桥洞填满。
function fringeFor(env,far) {
  if (env.fringe) return env.fringe;
  const {edges,column}=gridFor(env),fringe=new Map();
  // 野地视宽约 26 格，站在边上的透视斜视能看到原先第 11 格外的谷底。
  // 用同一张角点表把坡脚延伸到近景之外，避免另挂一圈与土坡错缝的竖墙。
  const wild=env.kind==='wild';
  const radius=wild?17:far?9:11;
  const water=env.stream;
  const heights=new Map();
  for (const edge of edges) {
    const {x,z,p,stair}=edge;
    if (stair || column(p.x,p.z).some(q=>q.y<p.y)) continue;
    for(let u=-radius;u<=radius;u++) for(let v=-radius;v<=radius;v++) {
      const a=x+u,b=z+v,dist2=(a-p.x)**2+(b-p.z)**2;
      if (dist2>(radius+.45)**2) continue;
      const key=a+','+b,prior=fringe.get(key);
      const dist=Math.sqrt(dist2);
      if (prior && (prior.distance<dist || prior.distance===dist && prior.level<=p.y)) continue;
      if (!prior && (column(a,b).length || water && contains(water,{x:a,z:b},-.001))) continue;
      fringe.set(key,{x:a,z:b,level:p.y,distance:dist});
    }
  }
  function corner(x,z) {
    const key=x+','+z;
    if (heights.has(key)) return heights.get(key);
    let height=Infinity,floor=Infinity,nearest=Infinity;
    for (const u of both) for (const v of both) {
      const a=x+u*.5,b=z+v*.5,t=fringe.get(a+','+b);
      for (const p of column(a,b)) floor=Math.min(floor,p.y*rise-(env.kind==='wild'?0:.069));
      if (t) {
        nearest=Math.min(nearest,t.distance);
        const r=Math.max(0,t.distance-1.42);
        const u=x+env.origin.x,v=z+env.origin.z;
        const wave=.18*Math.sin(u*1.89+v*.52)+.23*Math.cos(v*1.33-u*.36);
        const shoulder=wild?(r*.128-wave*Math.min(.77,r*.29)):.092+r*.126;
        height=Math.min(height,t.level*rise-shoulder);
      }
    }
    // 码头看回桥头时低岸步道不公开。不要用码头街台的高度把桥下空洞填死。
    if (water && env.kind==='town' && contains(water.crossing,{x,z},-.001) && !Number.isFinite(floor))
      height=Math.min(height,water.y*rise+.065);
    // 自然滩地压到水线。城镇高岸沿地基的共边砌直墙，不把桥台四角拖成尖山。
    if (water && contains(water,{x,z},.001) && env.kind!=='town') height=Math.min(height,water.y*rise+.065);
    for(const e of env.trailheads) {
      const u=x-e.x,v=z-e.z,t=u*e.dx+v*e.dz;
      if(t>.48 && t<3.36 && Math.abs(u*e.dz-v*e.dx)<1.22 && Math.abs(height-e.y*rise)<.63)
        height=e.y*rise-.019*Math.min(1,t*.43);
    }
    let h=Math.max(env.base+.06,Math.min(floor,env.kind==='wild' && Number.isFinite(floor) &&
      (!water || !contains(water,{x,z},.001))?floor:height));
    // 隐到地平线下的背坡收为连续斜面。桥下和溪岸仍由水位、岸砖确定，不能压成边框。
    if(nearest>5.48 && !Number.isFinite(floor) && !(water && contains(water,{x,z},1))) {
      const t=Math.min(1,(nearest-5.48)/(radius-6.24));
      const u=x+env.origin.x,v=z+env.origin.z;
      // 打散与格轴平行的落差线。坡顶、坡脚的扰动都归零，只有侧裙穿过谷底雾面。
      const bend=wild?.31*Math.sin(u*.51-v*.48)+.25*Math.cos(v*.73+u*.32):0;
      const s=t+bend*t*(1-t);
      h+=(env.base+.045-h)*s*s*(3-2*s);
    }
    heights.set(key,h);
    return h;
  }
  for (const t of fringe.values()) {
    const {x,z}=t;
    t.corners=[corner(x-.5,z-.5),corner(x-.5,z+.5),corner(x+.5,z+.5),corner(x+.5,z-.5)];
    t.y=(t.corners[0]+t.corners[2])/2;
    t.slope=Math.max(...t.corners)-Math.min(...t.corners);
  }
  return env.fringe={fringe};
}

function banking(env,ground,far) {
  const {fringe}=fringeFor(env,far);
  const earth=soil(env,ground),rocky=skin(env.origin,env.kind==='wild'?'cliff':'stone'),root=new T.Group();
  const wild=env.kind==='wild';
  const channel=env.kind==='town' && env.stream;
  // 河堤由同一水位和街基给出。压顶、错缝石、湿痕和分水墩沿堤身出挑，避开桥下步道。
  function quay(q,r,dx,dz,seed) {
    const x=(q[0]+r[0])/2,z=(q[2]+r[2])/2;
    const low=channel.y*rise-.09,top=Math.min(q[1],r[1])-.018;
    if(top-low<1.42 || !contains(channel,{x:x+dx*.5,z:z+dz*.5},-.001)) return;
    const pt=(u,h,v)=>[x+u*dz+dx*v,h,z-u*dx+dz*v];
    const face=dx?'x':'z';
    function block(l,h,a,b,c,v) {
      const nw=pt(l,b,v),ne=pt(h,b,v);
      rocky.quad(nw,ne,pt(h,a,v),pt(l,a,v),c,face);
      rocky.quad(nw,pt(l,b+.016,-.074),pt(h,b+.016,-.074),ne,c,'y',1.27);
      for(const u of [l,h]) rocky.quad(pt(u,a,v),pt(u,b,v),pt(u,b,-.052),pt(u,a,-.052),c,dx?'z':'x',.71);
    }
    const n=Math.ceil((top-low-.21)/.371),step=(top-low-.21)/n;
    const tones=[0x806c64,0x776365,0x816964,0x716069,0x867466];
    const bay=Math.round(dx?z+env.origin.z:x+env.origin.x);
    for(let i=0;i<n;i++) {
      const a=low+i*step,b=a+step-.017;
      const split=(i&1)?[-.5,0,.5]:[-.5,.5];
      for(let k=0;k<split.length-1;k++) {
        const shade=grain(env.origin,x+i,z+k,seed);
        const c=i===0?0x454844:i===1?0x595a50:tones[shade%5];
        block(split[k]+.006,split[k+1]-.006,a,b,c,.017+.006*(shade%5));
      }
    }
    block(-.5,.5,top-.22,top-.154,0x504349,.043);
    block(-.492,.492,top-.148,top,0xa3876c,.094);
    if(bay%4===0) {
      for(let i=0;i<n;i++) block(-.19,.19,low+i*step,low+(i+1)*step-.016,
        i===0?0x4f5551:0x896957,.261-i*.115/n);
      block(-.23,.23,top-.212,top+.014,0xb79a77,.205);
    }
  }
  for (const t of fringe.values()) {
    const {x,z,corners:[a,b,c,d]}=t;
    const seed=grain(env.origin,x,z),points=[[x-.5,a,z-.5],[x-.5,b,z+.5],[x+.5,c,z+.5],[x+.5,d,z-.5]];
    // 背坡延续原土纹理。只在真正的断层上切换立面岩纹，避免陡缓交界逐格跳色。
    if(t.slope<(wild && t.distance>5.1?1.18:.81)) earth.patch(points);
    else {
      // 陡坡在水平方向上不足一格，用四瓣断岩接齐四个真实标高，纹理沿立面展开。
      const h=(a+b+c+d)/4,center=[x+(seed%9-4)*.032,h+t.slope*.069,z+((seed>>5)%9-4)*.032];
      for(let j=0;j<4;j++) {
        const p=points[j],q=points[(j+1)%4];
        const mx=(p[0]+q[0]+center[0])/3,mz=(p[2]+q[2]+center[2])/3;
        const my=(p[1]+q[1]+center[1])/3;
        const mid=[mx,my+t.slope*((seed>>>(j*3))%7-3)*.033,mz];
        for(const [f,g] of [[p,q],[q,center],[center,p]]) {
          const ax=(g[1]-f[1])*(mid[2]-f[2])-(mid[1]-f[1])*(g[2]-f[2]);
          const az=(g[0]-f[0])*(mid[1]-f[1])-(mid[0]-f[0])*(g[1]-f[1]);
          const projection=Math.abs(ax)+Math.abs(az)<.11?'y':Math.abs(ax)>Math.abs(az)?'x':'z';
          rocky.quad(f,g,mid,mid,rockColors[(seed+j)%4],projection,.92+Math.min(.3,Math.abs(az)));
        }
      }
    }
    for (const [i,[dx,dz]] of [[-1,0],[0,1],[1,0],[0,-1]].entries()) {
      if (fringe.has((x+dx)+','+(z+dz))) continue;
      const q=points[i],r=points[(i+1)%4];
      // 水岸和缺口的侧裙从坡面共边向下咬入河床及谷底，不在水线或底板处留缝。
      const foot=wild?env.base-.16:env.base;
      rocky.quad(q,r,[r[0],foot,r[2]],[q[0],foot,q[2]],rockColors[seed%4],dx?'x':'z',.72);
      if(channel) quay(q,r,dx,dz,seed);
    }
  }
  // 地层一直延伸到近景之外。背坡只用低对比表面，不增加足点或远处出口。
  // 界外的旧铺石随坡散入土里。只沿已有出口延伸，不新增可走格或操作面。
  for(const g of env.trailheads) {
    const code=grain(env.origin,g.x,g.z);
    for(let i=0;i<19;i++) {
      const t=2.57+i*.207,skew=.38*Math.sin(t*.64)*Math.min(1,(t-2.4)*.47);
      for(let j=-2;j<=2;j++) {
        const h=grain(env.origin,g.x+i,g.z+j,code);
        if(h%19<i*.85+Math.abs(j)*3) continue;
        const side=skew+j*.239;
        const x=g.x+t*g.dx+side*g.dz,z=g.z+t*g.dz-side*g.dx;
        const a=fringe.get(Math.round(x)+','+Math.round(z));
        if(!a || a.slope>.55 || Math.abs(a.y-g.y*rise)>1.13) continue;
        const r=.72+(h%9)*.034;
        const p=(l,v,q)=>[x+r*(l*g.dx+v*g.dz),onSlope(a,x,z)+q,z+r*(l*g.dz-v*g.dx)];
        const b=[p(-.113,-.105,.027),p(-.101,.117,.041),p(.096,.092,.052),p(.106,-.111,.036)];
        rocky.quad(...b,[0x86715e,0x776562,0x726867,0x957d63][h%4]);
        for(let k=0;k<4;k++) {
          const m=b[k],n=b[(k+1)%4];
          rocky.quad(m,n,[n[0],n[1]-.16,n[2]],[m[0],m[1]-.16,m[2]],0x584848);
        }
      }
    }
  }
  const xs=env.springs.map(s=>s.x),zs=env.springs.map(s=>s.z);
  const lo=Math.min(...xs),hi=Math.max(...xs),back=Math.min(...zs),front=Math.max(...zs);
  // 陡缓坡共边共雾，只有独立的远端谷底随雾淡出。
  rocky.finish(root);
  const basin=skin(env.origin,wild?'cliff':'stone');
  if (xs.length) basin.flat((lo+hi)/2,env.base,(back+front)/2,hi-lo+72,front-back+72,wild?'#26242b':'#342e35');
  const backdrop=basin.finish(root);
  if(backdrop) backdrop.material.userData.valley=true;
  earth.finish(root);
  return root;
}

// 与土坡 0-1-2 / 0-2-3 两个三角面的对角线完全相同，草根、散石不用格心高度。
export function onSlope(cell,x,z) {
  const [a,b,c,d]=cell.corners;
  const u=Math.max(0,Math.min(1,x-cell.x+.5)),v=Math.max(0,Math.min(1,z-cell.z+.5));
  return u<v?a+(b-a)*v+(c-b)*u:a+(d-a)*u+(c-d)*v;
}

// 连接带按等宽连续行拼接。石料从整座城的世界坐标取样，两端抵达时仍是同一排石头。
// 仅铺已公开的实际街格。桥面和厅廊使用各自的结构，换料中的街格保留原承载面。
function pavedStreets(root,env,scene,frame,sections) {
  const deck=scene.space.deck;
  const over=env.decks.filter(p=>deck && p.section===env.section && p.style==='town' && p.y>deck.y && contains(p,deck));
  const cells=env.springs.filter(p=>p.kind==='street' && !p.bridge);
  if(over.length) cells.push(...[...gridFor(env).cells.values()].filter(p=>over.includes(p.sheet)));
  const covered=new Set();
  if(!cells.length) return covered;
  const seed=stableCode((scene.frame?.scene??scene.here.id)+'/town');
  const remainingCells=new Set(cells.map(keyOf));
  const rows=[...cells].sort((a,b)=>a.y-b.y || a.z-b.z || a.x-b.x);
  for(const p of rows) {
    if(!remainingCells.has(keyOf(p))) continue;
    const key=(a,b)=>[p.x+a,p.y,p.z+b].join(',');
    let w=1,d=0;
    // 覆层和引道在同高的街口相接，分开成批以保留下层视角的真实断面。
    const cap=over.includes(p.sheet)?p.sheet:null;
    const available=(i,j)=>remainingCells.has(key(i,j)) && (!over.length ||
      (over.find(s=>s.y===p.y && contains(s,{x:p.x+i,z:p.z+j}))??null)===cap);
    while(available(w,0)) w++;
    // 宁可在分岔口多一批，也不让铺面越过跨街的桥洞或上覆石板。
    search:for(;;) {
      for(let i=0;i<w;i++) if(!available(i,d)) break search;
      for(let i=0;i<w;i++) remainingCells.delete(key(i,d));
      d++;
    }
    const first=env.world(p),origin=[first.x,first.z];
    const mesh=frame.make('WAY-01','deck/street/'+keyOf(first),(art,kit)=>
      fromPieces(art.layCourse(T,kit,{width:w,depth:d,seed,origin,base:false,far:true}),['createPaver']),
      {reuse:[origin,w,d,seed],free:discardGeometry});
    if(!mesh) continue;
    mesh.position.set(p.x+(w-1)/2,p.y*rise,p.z+(d-1)/2);
    mesh.name='街带/'+keyOf(first);
    if(cap) mesh.userData.cutaway={kind:'ceiling',planes:[cap]};
    else if(env.kind==='town' && deck && p.y>deck.y && scene.frame?.abutments?.some(a=>keyOf(p)===keyOf(a)))
      mesh.userData.cutaway={kind:'span',span:env.stream.crossing};
    else delete mesh.userData.cutaway;
    root.add(mesh);
    if(p.y>scene.space.foot.y) sections.push(mesh);
    for(let i=0;i<w;i++) for(let j=0;j<d;j++) covered.add(key(i,j));
  }
  return covered;
}

function retaining(env,ground,level,accept,streets) {
  const root=new T.Group();
  const stone=skin(env.origin,env.kind==='wild'?'cliff':'stone'),earth=soil(env,ground),board=skin(env.origin,'wood');
  const {cells,column,edges,stairs}=gridFor(env);
  const terrace=new Set(env.kind==='wild'?env.decks.filter(d=>d.y===level && d.style==='wild' &&
    env.decks.some(q=>q.y<d.y && contains(q,d))):[]);
  const courses=stonework(env);
  const terminals=env.links.flatMap(l=>[l.path[0],l.path.at(-1)]).concat(env.doors.map(q=>q.front));
  // 沟槽、压边石和篦子全在铺装的外侧半格内。平接行走面，转角两道排水沟留一个共用的落口。
  function streetRim(p,edge,dx,dz,y,seed) {
    if(env.kind!=='town' || p.sheet.style!=='town' || p.sheet.bridge || p.sheet.kind==='hall') return;
    if(terminals.some(q=>q.y===level && Math.hypot(q.x-edge.x,q.z-edge.z)<.98)) return;
    const start=column(p.x-dz,p.z+dx).some(n=>n.y===level)?-.5:-.195;
    const end=column(p.x+dz,p.z-dx).some(n=>n.y===level)?.5:.195;
    const rect=(a,b,c,d,h,tint)=>{
      if(b<=a) return;
      const u=(a+b)*.5,v=(c+d)*.5;
      stone.flat(edge.x+dz*u-dx*v,y+h,edge.z-dx*u-dz*v,dx?d-c:b-a,dx?b-a:d-c,tint);
    };
    rect(start,end,0,.39,.008,0x594b4c);
    rect(start+.005,end-.005,.018,.187,.013,seed%3?0x9b856e:0xa99580);
    rect(start,end,.204,.329,.011,0x53454a);
    rect(start,end,.353,.394,.014,0xb49a7e);
    if(seed%7===1) {
      rect(start,end,.196,.34,.014,0x322e39);
      for(let i=start+.035;i<end-.014;i+=.096) rect(i,i+.029,.188,.349,.018,0x776158);
    } else {
      rect(start+.027,end-.021,.302,.333,.017,0x776653);
      for(let i=0;i<4;i++) {
        const q=start+.02+(end-start-.114)*((seed>>>(i*4))%15)/15;
        const v=.239+.13*((seed>>>(i*3))%13)/13;
        rect(q,q+.055,v,v+.041,.019,ground==='forest'?0x67603d:0x90744e);
      }
    }
  }
  // 高台由低路上方的承托决定。压顶只占原断面外沿，桥口、井口和门前留出整段。
  function coping(p,edge,dx,dz,y,seed) {
    const shoulder=env.kind==='wild' && level>0 && p.sheet.kind==='hall' && !p.sheet.bridge;
    if(!terrace.has(p.sheet) && !shoulder) return;
    if(terminals.some(q=>q.y===level && Math.hypot(q.x-edge.x,q.z-edge.z)<1.38) ||
       stairs.some(q=>Math.abs(q.y-level)<3 && contains(q,edge,.58)) ||
       env.spans.some(q=>q.y===level && contains(q,edge,.47))) return;
    const {x,z}=edge;
    const h=.16+(seed%3)*.015;
    const c=seed%5;
    const course=(out,l,w,b,t,tint)=>{
      const a=x+dx*out,v=z+dz*out,side=1-2*c*.007;
      stone.flat(a,t,v,dx?w:l,dz?w:l,tint);
      for(const s of both) {
        stone.wall(a+s*dx*w/2,v+s*dz*w/2,s*dx,s*dz,t,b,l,tint,0,s>0?.86:.72);
        stone.wall(a+s*dz*l/2,v+s*dx*l/2,s*dz,s*dx,t,b,w,tint,0,side*.76);
      }
    };
    course(-.095,1,.353,y-.242,y+.043,0x776466);
    course(-.132,.992,.435,y+.041,y+h,[0xb3a183,0x968677,0x927c65,0x8b7a67,0xa4937c][c]);
    const u=(dz?x+env.origin.x:z+env.origin.z);
    if(shoulder || env.kind==='wild' && ground==='forest') {
      if(Math.round(u)%3===0) {
        courses.pier(x-dx*.093,z-dz*.093,y+h-.019,y+.71,.296,.296,seed);
        course(-.093,.345,.345,y+.703,y+.78,0x9f8a6c);
      } else course(-.093,.112,.145,y+h-.011,y+.661,0x705246);
      // 木枕只沿无相邻脚点的外边缘续接，保持土路、台阶和层间通道开放。
      const a=x-dx*.089,b=z-dz*.089;
      for(const top of [y+.361,y+.62]) {
        board.flat(a,top,b,dx?.12:1,dz?.12:1,0x926041);
        board.flat(a,top-.091,b,dx?.12:1,dz?.12:1,0x493337);
        for(const s of both) board.wall(a+dx*s*.059,b+dz*s*.059,s*dx,s*dz,top,top-.091,1,0x6d483a);
        for(const s of both) board.wall(a+dz*s*.499,b+dx*s*.499,s*dz,s*dx,top,top-.091,.119,0x995f42);
      }
      if(!shoulder) {
        // 木廊菱形编条，单元在截口内闭合，不跨越梯口。
        const peg=(u,h)=>[a+dz*u,y+h,b+dx*u];
        for(const s of both) for(const t of both)
          board.quad(peg(0,.478+t*.116),peg(s*.445,.49),peg(s*.445,.456),
            peg(0,.444+t*.116),0xb08152,dx?'x':'z');
      }
      return;
    }
    if(ground==='clay' && env.kind==='wild') {
      course(-.09,.966,.276,y+h-.01,y+.318,0x974e39);
      course(-.09,.976,.32,y+.318,y+.371,0xc68e60);
      if(Math.round(u)%2===0) {
        course(-.09,.53,.278,y+.37,y+.586,0x76443b);
        course(-.09,.58,.33,y+.586,y+.646,0xd4a974);
      }
      return;
    }
    if(Math.round(u)%3===0) {
      const height=y+.65+(seed%4)*.09;
      courses.pier(x-dx*.11,z-dz*.11,y+h-.015,height,.407,.407,seed);
      course(-.11,.442,.442,height-.01,height+.065,0xb49572);
    } else if(seed%5!==0) {
      course(-.102,.975,.261,y+h-.013,y+.403,0x796c6a);
      course(-.102,.948,.314,y+.403,y+.467,0x9c8876);
    }
  }
  for (const p of cells.values()) {
    if(p.y!==level || !accept(p.sheet)) continue;
    const s=p.sheet,y=p.y*rise,seed=grain(env.origin,p.x,p.z);
    const mesh=s.style==='timber'?board:stone;
    // 当前楼面的原装铺装另接。已交给实体通廊的踏面不再叠第二层。
    const hall=s.kind==='hall' && env.pathKeys.has(keyOf(p)) && env.kind!=='wild';
    if ((s.current || s.terrace) && s.kind==='floor' || hall) continue;
    if(s.style==='wild') earth.cell(p.x,y,p.z);
    else if(!streets.has(keyOf(p))) mesh.flat(p.x,y,p.z,1,1,mesh===board?0x745444:paving[seed%paving.length]);
    // 同高表面在侧边处封底。上下通行时保留板底与下面的净距。
    if (column(p.x,p.z).some(b=>b.y<p.y)) mesh.flat(p.x,y-.25,p.z,1,1,0x514754);
  }
  for (const {edge,p,dx,dz,lower,stair} of edges) {
    if(p.y!==level || !accept(p.sheet)) continue;
    const s=p.sheet,y=p.y*rise;
    const overhead=column(p.x,p.z).some(t=>t.y<p.y) ||
      env.layer.some(t=>t.y<p.y && contains(t,p,.001));
    const bottom=overhead || stair?y-.25:lower?lower.y*rise:env.base;
    const seed=grain(env.origin,edge.x,edge.z);
    const material=s.style==='timber'?board:stone;
    if(!stair) {
      coping(p,edge,dx,dz,y,seed);
      streetRim(p,edge,dx,dz,y,seed);
    }
    const top=(s.current || s.terrace) && s.kind==='floor' && s.style!=='wild'?y-.12:y;
    const rim=Math.max(bottom,y-.245);
    material.wall(edge.x,edge.z,dx,dz,top,rim,1,s.style==='timber'?0x6c4d43:rockColors[seed%4]);
    if(overhead && !stair && s.kind==='floor' && env.kind==='town') {
      // 整道挑台都有压边和阴缝，包含角柱须绕开街屋、不能起拱的那一跨。所有线脚止于板底。
      const band=(a,b,w,t,v)=>stone.wall(edge.x+dx*v,edge.z+dz*v,dx,dz,y-a,y-b,w,t);
      band(.014,.081,1,0xb79c7a,.019);
      band(.081,.183,.985,seed%2?0x876f5f:0x776467,.012);
      band(.179,.239,1,0x51444a,.022);
      band(.064,.213,.133,0xa58767,.035);
    }
    if (rim<=bottom) continue;
    // 只绘真实断面。边角用同一端点闭合，坡面顶缘另外压一层窄石。
    stone.wall(edge.x,edge.z,dx,dz,rim,bottom,1,rockColors[seed%4],0,.78);
    if (bottom<y-.49) stone.wall(edge.x+dx*.008,edge.z+dz*.008,dx,dz,rim,rim-.11,1,0x9d8570);
  }
  for(const b of causewayBays(env)) if(b.y===level && accept(b.source))
    courses.arch(b.x,level*rise-.248,b.z,b.width+.041,b.depth,b.drop,96,b.alongZ?Math.PI/2:0);
  earth.finish(root);stone.finish(root);board.finish(root);courses.finish(root);
  return root;
}

// 低街上方有整片街台时，沿低街的实际外缘砌承重廊壁。通往水边的走道、
// 真实梯口和跳出的临水平台没有这样的边，不能拿四堵整墙把它们封住。
function arcade(env,wall,courses) {
  const {column,edges,stairs}=gridFor(env);
  const colors=[0x756463,0x8c7060,0x776568,0x92755d,0x806862];
  for(const {p,edge,x,z,dx,dz,stair} of edges) {
    if(stair || p.sheet.section!==env.section || stairs.some(s=>contains(s,edge,.41))) continue;
    const plate=column(x,z).find(q=>q.sheet.kind==='floor' && q.sheet.style==='town' && q.y>p.y);
    if(!plate || !contains(plate.sheet,p)) continue;
    const base=p.y*rise,top=plate.y*rise-.243;
    const code=grain(env.origin,p.x,p.z);
    const pos=(u,v,h)=>[edge.x+u*dz+v*dx,h,edge.z-u*dx+v*dz];
    const face=dx?'x':'z';
    const band=(a,b,l,r,v,c)=>{
      const near=pos(l,v,b),far=pos(r,v,b);
      wall.quad(near,far,pos(r,v,a),pos(l,v,a),c,face);
      wall.quad(near,pos(l,.27,b),pos(r,.27,b),far,c,'y',1.24);
      for(const t of [l,r]) wall.quad(pos(t,v,a),pos(t,v,b),pos(t,.27,b),pos(t,.27,a),c,dx?'z':'x',.77);
    };
    const [cx,,cz]=pos(0,.24,0);
    wall.wall(cx,cz,-dx,-dz,top,base-.08,1,0x433b42);
    band(base-.06,base+.26,-.5,.5,.014,0x685251);
    band(base+.26,base+.322,-.5,.5,.004,0xb08666);
    const n=Math.round((top-base-.54)/.41);
    for(let j=0;j<n;j++) {
      const stride=(top-base-.54)/n,h=base+.322+stride*j;
      const split=j%2?[-.5,0,.5]:[-.5,.5];
      for(let k=1;k<split.length;k++) band(h,h+stride-.016,split[k-1]+.006,split[k]-.006,
        .145+((code>>j)%3)*.007,colors[(code+j+k)%5]);
    }
    band(top-.221,top-.164,-.5,.5,.079,0x4f4145);
    band(top-.164,top,-.5,.5,.012,0xa58064);
    const u=(dx?p.z+env.origin.z:p.x+env.origin.x);
    if(u%3===0) {
      courses.pier(cx,cz,base-.035,top,.448,.448,code);
    } else if(code%4===1) {
      // 排气口始终是封闭装饰，低于立柱斗拱，不表示另一道门。
      const y=base+1.14;
      band(y,y+.65,-.34,.34,.101,0x282531);
      for(const s of [-.29,-.145,0,.145,.29]) band(y,y+.65,s-.017,s+.017,.055,0x796156);
      for(const j of [0,.65]) band(y+j-.048,y+j+.048,-.394,.394,.025,0x9c795a);
    }
  }
}

// 梯井和两跑的底座跟随 buildPassage。转台的四个钢脚只向下延长到本层地基。
function foundations(env,steps,ground) {
  const root=new T.Group();
  const anchors=[],bays=[],courses=stonework(env,env.kind==='town');
  const gallery=!steps && env.kind==='town' && env.decks.some(p=>p.current &&
    env.decks.some(d=>d.y>p.y && d.section===p.section && contains(d,p)));
  const masonry=steps || gallery?skin(env.origin,'stone'):null;
  if(gallery) arcade(env,masonry,courses);
  if(steps) for (const l of env.links) {
    const art=l.structure;
    if (!art) continue;
    const lower=Math.min(l.path[0].y,l.path.at(-1).y);
    const floor=lower*rise;
    const level=(p)=>{
      const below=env.layer.filter(q=>q.y<lower && contains(q,p,.08));
      return below.length?null:env.base;
    };
    const runs=new Map();
    for (const p of art.surfaces) {
      // 室外石阶两侧按每一级收边。下层、桥、水和其他踏段所占的整列保持通透。
      if (p.part==='tread' && (env.kind==='town'||env.kind==='wild')) {
        const overlaps=q=>Math.abs(q.x-p.x)<(q.width+p.width)/2-.001 &&
          Math.abs(q.z-p.z)<(q.depth+p.depth)/2-.001;
        const top=p.y*rise-p.thickness;
        if (top<=env.base || env.layer.some(q=>q.y<p.y && overlaps(q)) ||
            env.spans.some(overlaps) || env.stream && overlaps(env.stream)) continue;
        const wide=p.width>=p.depth;
        const i=(wide?p.z:p.x),width=wide?p.depth:p.width;
        const run=runs.get(p.section)??[];
        run.push({p,top,i,width,wide});
        runs.set(p.section,run);
        // 按实际轴向排序后统一封端。上行、下行与避开低路后断开的几段都要有背墙。
        for(const s of both) {
          const x=p.x+(wide?s*(p.width/2-.067):0),z=p.z+(wide?0:s*(p.depth/2-.067));
          box(root,'#ab8d70',x,top-.039,z,wide?.152:p.width,.09,wide?p.depth:.152,'stone');
          box(root,'#685353',x,top-.122,z,wide?.148:p.width,.078,wide?p.depth:.148,'stone');
        }
        continue;
      }
      if (p.y!==lower || !['landing','base'].includes(p.part)) continue;
      const bottom=level(p),top=floor-p.thickness;
      if (bottom==null || top<=bottom) continue;
      box(root,'#5e5152',p.x,(bottom+top)/2,p.z,p.width,top-bottom,p.depth,'stone');
      box(root,'#92785d',p.x,top-.055,p.z,p.width+.028,.11,p.depth+.028,'stone');
    }
    for(const run of runs.values()) {
      run.sort((a,b)=>a.i-b.i);
      for(const [index,{p,wide,i,width,top}] of run.entries()) {
        const span=(wide?p.width:p.depth)-.036;
        for(const sign of both) {
          const next=run[index+sign];
          const joined=next && Math.abs(next.i-i)<=(width+next.width)*.5+.001;
          const base=joined?next.top:env.base;
          if(base>=top) continue;
          const dx=wide?0:sign,dz=wide?sign:0;
          const x=p.x+dx*width*.5,z=p.z+dz*width*.5;
          masonry.wall(x,z,dx,dz,top,base,span,0x564953);
          if(joined) continue;
          const rows=Math.max(1,Math.ceil((top-base)/.36));
          for(let j=0;j<rows;j++) {
            const y=base+(top-base)*j/rows,h=base+(top-base)*(j+1)/rows;
            const count=Math.max(2,Math.ceil(span/.74))+(j&1),w=span/count;
            for(let k=0;k<count;k++) {
              const u=(k+.5)*w-span*.5;
              const a=x+dx*.011+dz*u,b=z+dz*.011+dx*u;
              masonry.wall(a,b,dx,dz,h-.009,y,w-.013,[0x80706a,0x796467,0x8b7466][(j+k)%3]);
              masonry.wall(a+dx*.003,b+dz*.003,dx,dz,h-.01,h-.038,w-.014,0xb39875);
            }
          }
        }
      }
    }
    for(const run of runs.values()) for(const s of both) {
      const {p,wide}=run[0],dx=wide?s:0,dz=wide?0:s;
      const x=p.x+dx*(p.width*.5-.018),z=p.z+dz*(p.depth*.5-.018);
      const wall=(center,w,top,bottom,c,offset=0,gain=1)=>masonry.wall(
        (wide?x:center)+dx*offset,(wide?center:z)+dz*offset,dx,dz,top,bottom,w,c,0,gain);
      const inks=[0x7f6c68,0x776568,0x866b60,0x8d786d,0x735f64,0x917466];
      for(const {i,width,top} of run) {
        wall(i,width,top-.06,env.base,0x473e48);
        const start=i-width*.5,end=i+width*.5;
        for(let j=0;env.base+j*.36<top-.167;j++) {
          const y=env.base+j*.36,h=Math.min(y+.353,top-.164);
          if(h<y+.02) continue;
          // 整跨每三步一皮长石，世界标高处换缝。法线方向的接缝不随视角改变。
          const shift=j%2*.42;
          for(let u=Math.floor((start+shift)/.84);u*.84-shift<end-.0001;u++) {
            const a=Math.max(start,u*.84-shift+.007),b=Math.min(end,(u+1)*.84-shift-.007);
            if(b-a<.001) continue;
            const seed=grain(env.origin,u,j,s+7);
            wall((a+b)/2,b-a,h,y,inks[seed%6],.012+(seed%3)*.002);
            wall((a+b)/2,b-a,h,h-.032,0xb09474,.019,.93);
          }
        }
      }
    }
    const turn=[];
    for(const r of art.rails) if (r.section==='turn' && r.part==='support') {
      const p=r.a,bottom=level(p);
      if (bottom==null || bottom>=floor) continue;
      courses.pier(p.x,p.z,bottom,floor+.035,.356,.356,turn.length);
      turn.push(p);
    }
    for(let i=0;i<turn.length;i++) for(let j=i+1;j<turn.length;j++) {
      const a=turn[i],b=turn[j],x=(a.x+b.x)/2,z=(a.z+b.z)/2;
      const w=Math.abs(a.x-b.x),d=Math.abs(a.z-b.z);
      if(w>.01 && d>.01 || w+d<.67) continue;
      const bottom=level({x,z});
      if(bottom==null) continue;
      box(root,'#a28a73',x,floor-.058,z,w+.332,.139,d+.332,'stone');
      const drop=Math.min((w+d)*.38,floor-.144-bottom);
      if(drop>=.22) courses.arch(x,floor-.127,z,w+d-.19,.284,drop,101+i,d>.01?Math.PI*.5:0);
    }
  }
  if(!steps) for (const d of env.decks) {
    const y=d.y*rise;
    const piers=supportFrame(env,d);
    if(!piers.length) continue;
    const spans=terraceBays(env,d,piers);
    for(const b of spans) {
      const {x,z,angle,width,depth,drop}=b;
      const beam=group(root,x,y,z,angle);
      box(beam,'#615056',0,-.158,0,width,.182,depth,'stone');
      box(beam,'#a78869',0,-.057,0,width,.09,depth+.076,'stone');
      box(beam,'#493e44',0,-.20,0,width,.047,depth+.054,'stone');
      if(drop) courses.arch(x,y-.249,z,width-.09,depth,drop,88+bays.length,angle);
      bays.push(b);
    }
    for (const [index,p] of piers.entries()) {
      const {x,z}=p.anchor,bottom=p.foot.y*rise;
      const dx=p.corner.x-x,dz=p.corner.z-z;
      const reach=spans.filter(b=>b.ends.includes(index));
      const drop=Math.max(0,...reach.map(b=>b.drop));
      const outside=p.span>.05;
      courses.pier(x,z,bottom,y-(outside?.247:.012),p.size,p.size,77+anchors.length);
      if(outside) {
        const returnBeam=group(root,x,y,z,-Math.atan2(dz,dx));
        // 先锁住柱顶，再把每一皮挑石逐层收回柱身。侧面压暗缝，露出的挑头加铜箍和铆钉。
        box(returnBeam,'#716266',(p.span-.04)*.5,-.172,0,p.span+.62,.155,.67,'stone');
        box(returnBeam,'#ac916f',(p.span-.04)*.5,-.073,0,p.span+.68,.058,.71,'stone');
        for(const u of p.span>.82?[.03,p.span*.79]:[.03]) {
          box(returnBeam,'#4e4142',u,-.149,0,.152,.194,.72,'metal');
          for(const s of both) box(returnBeam,'#c8975c',u,-.158,s*.367,.078,.078,.029,'metal').rotation.z=Math.PI/4;
        }
        const profile=bracketProfile(env,d,p,drop);
        // 三类结构共用真实承点与净高包络。木斜撑、红砂岩叠涩与铁桁架不会改变低路边界。
        const timber=env.kind==='wild' && ground==='forest';
        const truss=env.kind==='wild' && !timber && ground!=='clay';
        if((timber || truss) && profile.length) {
          const foot=profile.at(-1).bottom+.09,tip=p.span*.94;
          const mat=timber?'wood':'metal',color=timber?'#975836':'#534753';
          for(const sign of both) {
            const z=sign*.195;
            rod(returnBeam,color,[0,foot,z],[tip,-.24,z],timber?.156:.092,mat);
            if(truss) {
              const n=Math.max(2,Math.ceil(tip/.58));
              for(let j=1;j<n;j++) {
                const u=j*tip/n,h=foot+(-.24-foot)*j/n;
                rod(returnBeam,'#9b7051',[u,h,z],[u,-.19,z],.062,mat);
                rod(returnBeam,color,[u,h,z],[u-tip/n,-.19,z],.061,mat);
              }
            } else {
              rod(returnBeam,'#b17b50',[.13,-.2,z],[tip*.62,foot*.38-.149,z],.094,mat);
              box(returnBeam,'#70412e',tip*.47,-.185,z,tip+.33,.121,.215,'wood');
            }
          }
        } else for(const [i,c] of profile.entries()) {
          const w=c.reach+c.back,h=c.top-c.bottom,x=(c.reach-c.back)*.5;
          const hot=env.kind==='wild' && ground==='clay';
          box(returnBeam,hot?(i%2?'#954f3c':'#b06b4d'):(i%2?'#706066':'#8d7771'),x,c.top-h*.395,0,w,h*.79,c.depth,'stone');
          box(returnBeam,'#50434b',x-.028,c.bottom+h*.105,0,w-.061,h*.21,c.depth-.037,'stone');
          box(returnBeam,'#aa8a6d',c.reach-.072,c.top-h*.259,0,.174,h*.438,c.depth+.024,'stone');
        }
      }
      anchors.push(p);
    }
  }
  batch(root);
  masonry?.finish(root);
  courses.finish(root);
  root.userData.supports=anchors;
  root.userData.bays=bays;
  return root;
}

// 每道岩脊只交一张带世界纹理的网。错台和断口由同一组挡光、承雪的外沿向内切出。
function escarpment(env,ridge,ground) {
  const root=new T.Group(),mesh=skin(env.origin,'cliff');
  const moss=backgrounds[ground]??backgrounds.slate;
  const tint=ground==='clay'?[0x905a4c,0x975e4b,0xa47258,0x875051]:[0x5f5761,0x6f6366,0x766d68,0x635f69];
  const {box}=ridge,[dx,dz]=axes[box.side];
  const point=(u,v,y)=>[box.x-dz*u+dx*v,y,box.z+dx*u+dz*v];
  const face=dx?'x':'z',end=dx?'z':'x';
  const mix=(a,b,t)=>a.map((v,r)=>v+(b[r]-v)*t);
  // 顺断层剥落的石片和从上沿垂下的苔舌。根部沿该三角面的边走，不另铺一张贯通全崖的色带。
  function spall(a,b,c,code,dir,wet) {
    const p=mix(b,c,.03+(code%6)*.036),q=mix(b,c,.63+(code>>>6)%8*.045);
    const heel=mix(mix(p,q,.15+((code>>>3)%7)*.11),a,.25+((code>>>7)%7)*.067);
    const ledge=t=>{
      const lip=mix(p,q,t),reach=wet?.061:.115;
      lip[0]+=dir*dx*reach;lip[2]+=dir*dz*reach;
      lip[1]-=.024+((code>>>12)%7)*.012;
      return lip;
    };
    const l=ledge(.11),r=ledge(.81);
    const base=wet?moss[(code>>>6)%4]:tint[(code>>>11)%4];
    mesh.quad(p,q,r,l,wet?base:0x95806e,'y',1.18);
    mesh.quad(q,heel,r,r,base,face,.84);
    mesh.quad(heel,p,l,l,base,face,1.13);
    mesh.quad(heel,l,r,r,base,face,.94);
    if(!wet || ground!=='forest') return;
    // 只从湿石片的外唇出枝。用同一张网铺相互错开的藤叶，避免逐列重复的倒三角。
    for(let i=0;i<4;i++) {
      const h=.15+((code>>>(i*4))%11)*.048;
      const root=mix(l,r,(i+.5)*.25);
      for(let j=0;j<3;j++) {
        const leaf=(t,s)=>[root[0]-dz*s+dx*dir*t*.046,root[1]-t*h,root[2]+dx*s+dz*dir*t*.046];
        const w=.083-j*.018,lean=((code>>>(i+j))%3-1)*.042;
        mesh.quad(leaf(j/3,0),leaf((j+.48)/3,-w),leaf((j+1)/3,lean),leaf((j+.38)/3,w),
          [0x56703e,0x516543,0x74814b,0x667739][(code+i+3*j)%4],face,1.17-.15*j);
      }
    }
  }
  for(let k=0;k<3;k++) {
    const run=ridgeCuts(ridge,k);
    const n=Math.max(3,Math.round(Math.max(...run.map(p=>p.high-p.low))/1.36));
    // 露头的斜层、风化凹带和碎裂的台唇在相邻岩块上连续，谷底较深，岩尖吃光。
    const contour=(p,i,f)=>{
      const {u,front,back,high,low,code}=p;
      const salt=grain(env.origin,i,k,code),t=(i+f)/n;
      const drift=((code>>>9)%11-5)*.032+.22*Math.sin(u*.71+i*.51);
      const y=low+(high-low)*(t+drift*Math.sin(t*Math.PI)/n);
      const inset=Math.min(.48,(back-front)*.21);
      const lip=f===.26?1:f===.91?.14:.56;
      const a=front+inset*(.23+lip*.29+.028*(salt%9)+t*t*.22);
      const b=back-inset*(.19+lip*.28+.035*((salt>>>8)%9)+t*.24);
      // 岩顶随走向倾斜，尖峰的两侧高低错开。下一级用原留地标高与上一级相接。
      const drop=k===2?t*t*Math.min(.64,(high-low)*.28):0;
      return [point(u,a,y-drop*(.4+((code>>>5)%9)/15)),point(u,b,y-drop*(.4+((code>>>9)%8)/14))];
    };
    let previous=run.map(p=>contour(p,0,0));
    if(k===0) {
      // 与最下排岩壁用完全相同的端点。底盖沉入谷底，避免与独立雾面共面闪烁。
      for(const pair of previous) for(const p of pair) p[1]=env.base-.16;
      for(let j=1;j<previous.length;j++) {
        const [a,b]=previous[j-1],[c,d]=previous[j];
        mesh.quad(a,b,d,c,tint[run[j].code%4],'y',.73);
      }
    }
    for(let i=0;i<n;i++) for(const f of [.26,.91,1]) {
      const row=run.map(p=>contour(p,i,f));
      const edge=f===1,cap=i===n-1 && edge;
      for(let j=1;j<row.length;j++) {
        const code=run[j].code;
        const stratum=grain(env.origin,j,i,code);
        const token=(stratum>>>4)%4;
        const color=cap && code%5<3?moss[(code>>>7)%4]:tint[token];
        const gain=(.76+.11*k+.13*i/n)*(edge?1.07:f<.4?.87:.94+.029*(stratum%7));
        const [a,b]=previous[j-1],[c,d]=previous[j],[e,g]=row[j-1],[h,m]=row[j];
        mesh.quad(a,c,h,e,color,face,gain);
        mesh.quad(b,g,m,d,tint[token],face,gain*.81);
        if(f===.91 && (i===n-1?stratum%5<2:stratum%10===0)) {
          spall(a,e,h,stratum,-1,i===n-1 && code%3!==1);
          spall(b,g,m,stratum>>>5,1,i===n-1 && code%3!==0);
        }
        if(j===1) mesh.quad(a,e,g,b,tint[token],end,gain*.92);
        if(j===row.length-1) mesh.quad(c,d,m,h,tint[token],end,gain*.85);
        if(!cap) continue;
        const top=moss[(code>>>8)%4];
        mesh.quad(e,h,m,g,top,'y',.8+.067*(code%7));
        // 露头的碎石棱线与山壁共边，只从岩帽内侧起伏。
        if(k<2 || code%5===1) continue;
        const x=mix(e,h,.11),z=mix(e,h,.93),y=mix(g,m,.45);
        const crest=mix(mix(x,z,.3+(code%11)*.04),y,.36);
        crest[1]=Math.min(box.y*rise+box.height,crest[1]+.065+.023*((code>>>3)%8));
        mesh.quad(x,z,crest,crest,top,'y',1.39);
        mesh.quad(z,y,crest,crest,top,'y',.82);
        mesh.quad(y,x,crest,crest,tint[token],'y',.86);
      }
      previous=row;
    }
  }
  mesh.finish(root);
  return root;
}

// 溪谷共用的四面风标。大基座在标记后方，标记、操作面和高桥下的步道仍各占原位。
function signalTower(env,p) {
  const root=new T.Group(),h=p.height,foot=p.y*rise-env.base;
  root.position.set(p.x,p.y*rise,p.z);
  const slate='#62565b',trim='#aa9276',iron='#423b49';
  box(root,slate,0,-foot/2,0,3,foot,3,'stone');
  for(let i=0;i<3;i++) box(root,i===2?trim:slate,0,(i+.5)*.23,0,3-i*.22,.23,3-i*.22,'stone');
  const shaft=h-3.18,n=Math.ceil(shaft/.49);
  for(let i=0;i<n;i++) {
    const r=1.31-.23*i/n;
    cylinder(root,i%3?slate:'#776b66',0,.69+shaft*(i+.5)/n,0,r-.23/n,r,shaft/n-.005,'stone',8);
  }
  for(const y of [1.03,h-2.66,h-2.45,h-.42]) {
    const r=y<2?1.36:1.245;
    cylinder(root,trim,0,y,0,r,r-.037,.169,'stone',8);
  }
  for(let i=0;i<4;i++) {
    const face=group(root,0,0,0,i*Math.PI/2);
    for(const s of both) {
      rod(face,trim,[s*.62,.76,1.03],[s*.49,h-2.5,.91],.17,'stone');
      rod(face,iron,[s*.61,h-2.48,.73],[s*.61,h-.43,.73],.142,'metal');
      rod(face,trim,[s*.61,h-1.03,.73],[0,h-.46,.73],.107,'metal');
    }
    box(face,'#906846',0,h-2.08,.89,1.3,.128,.14,'metal');
    const facePlate=box(face,iron,0,h-3.79,1.17,.68,.68,.07,'metal');
    facePlate.rotation.z=Math.PI/4;
    box(face,trim,0,h-3.79,1.216,.34,.34,.052,'metal').rotation.z=Math.PI/4;
  }
  cylinder(root,'#b18152',0,h-1.45,0,.48,.58,.81,'metal',12);
  cylinder(root,iron,0,h-.83,0,.085,.085,.55,'metal',8);
  cylinder(root,slate,0,h-.183,0,.37,1.14,.366,'stone',8);
  batch(root);
  return root;
}

export function groundWorks(root,scene,env,frame,sections) {
  if (!env.allowed || !env.layer.length) return;
  const {ground}=scene,{far}=frame.detail,at=env.decks[0]??env.layer[0];
  const key=[ground,env.kind,env.origin,far,env.stream,env.spans,env.trailheads,env.links.map(l=>[l.from,l.to,l.side,l.access,l.closed]),
    env.layer.map(p=>[p.section,p.deck,p.link,p.kind,p.x,p.y,p.z,p.width,p.depth,p.current,p.terrace,p.material])];
  function build(id,label,make,finish,anchor=at) {
    const body=frame.fixed(label,key,make,disposeSkin);
    body.name=label;
    if(body.children.length) frame.record(body,id,label,anchor,finish);
    root.add(body);
    return body;
  }
  const active=scene.space.deck;
  const streets=env.kind==='town'?pavedStreets(root,env,scene,frame,sections):new Set();
  key.push([...streets]);
  for(const y of new Set(env.springs.map(s=>s.y))) {
    // 同址上层属于近景剖面。只拆出房间与城街的正上方楼板，不影响异址台面或桥梁。
    const sheets=env.springs.filter(p=>p.y===y);
    const caps=new Set(active && env.kind!=='wild' && y>active.y?sheets.filter(q=>
      q.kind==='floor' && q.section===env.section && contains(q,active)):[]);
    for(const cap of [false,true]) {
      const accept=p=>caps.has(p)===cap,s=sheets.find(accept);
      if(!s) continue;
      const layer=build('grade','楼面和断面/'+y+(cap?'/覆层':''),
        ()=>retaining(env,ground,y,accept,streets),s.material,s);
      if(cap) layer.userData.cutaway={kind:'ceiling',planes:[...caps]};
      else if(env.kind==='town' && active && y>active.y && scene.frame?.abutments?.length)
        layer.userData.cutaway={kind:'span',span:env.stream.crossing};
      // 贴脚的踏面由片元高度保护，同层高台边的压顶和栏柱仍会挡住靴子。
      if (y>scene.space.foot.y || y===scene.space.foot.y && env.kind==='wild') sections.push(layer);
    }
  }
  if (env.kind==='wild' || env.kind==='town') {
    env.fringe=frame.memo('路肩棱线',key,()=>fringeFor(env,far));
    const bank=build('apron','路肩和岸坡',()=>banking(env,ground,far),'earth');
    if(env.kind==='town' && scene.frame?.abutments?.length)
      bank.userData.cutaway={kind:'span',span:env.stream.crossing};
    sections.push(bank);
  }
  for(const ridge of env.ridges) {
    const site='ridge/'+keyOf(ridge.box);
    const mass=frame.fixed(site,[env.origin,env.base,ground,ridge.box,ridge.seed],
      ()=>escarpment(env,ridge,ground),disposeSkin);
    mass.name=site;
    frame.record(mass,'ridge',site,ridge.box,'stone');
    root.add(mass);
    sections.push(mass);
  }
  if(env.tower) {
    const p=env.tower,site='monument/'+keyOf(p);
    const tower=frame.fixed(site,[env.base,p],()=>signalTower(env,p),disposeSkin);
    tower.name=site;
    frame.record(tower,'monument',site,p,'stone');
    root.add(tower);
    sections.push(tower);
  }
  if (env.links.some(l=>l.structure) || env.decks.length>1) {
    const stair=build('trestle','梯下支承',()=>foundations(env,true,ground),'stone');
    if(stair.children.length) sections.push(stair);
    const trestle=build('trestle','梁下支承',()=>foundations(env,false,ground),'stone');
    // 当前内景剖开上层楼板时，同步拿走只承托该上层的拱与横枕，留下本层脚下的承台。
    if(env.kind==='interior' && active) trestle.userData.cutaway={kind:'above'};
    else if(env.kind!=='wild' && active) trestle.userData.cutaway={kind:'frame'};
    else delete trestle.userData.cutaway;
    if(trestle.children.length) sections.push(trestle);
  }
}

export function edgePlots(env,far) {
  const {fringe}=fringeFor(env,far);
  const plots=[];
  const {stairs}=gridFor(env);
  for(const t of fringe.values()) {
    const {x,y,z,distance,slope}=t,code=grain(env.origin,x,z,stableCode(env.kind));
    if (distance<1.4 || slope>.65 || distance>5.1) continue;
    if (stairs.some(s=>contains(s,t,.95)) || env.spans.some(s=>contains(s,t,.94))) continue;
    if (env.solids.some(s=>contains(s,t,.65)) || env.doors.some(d=>Math.hypot(d.front.x-x,d.front.z-z)<4)) continue;
    if (env.springs.some(p=>p.y*rise>y+.8 && contains(p,t,.94))) continue;
    const wet=env.stream && contains(env.stream,t,1.75);
    plots.push({...t,wet:!!wet,code});
  }
  return plots.sort((a,b)=>a.code-b.code);
}

export function edgeRocks(root,plots,far) {
  const cluster=group(root);
  for (const p of plots.slice(0,far?14:34)) {
    const h=.16+(p.code%43)/80;
    const stone=rock(cluster,p.wet?'#5c5963':'#605754',p.x,p.y-.024,p.z,h+.16,h,h+.11);
    stone.rotation.y=p.code%11;
    if(p.code%3===1) for(const i of [-1,0,1])
      rod(cluster,'#887343',[p.x,p.y,p.z],[p.x+i*.12,p.y+h+.18,p.z+.1*i],.035,'cloth');
  }
  batch(cluster);
  return cluster;
}

// 以已裁过梯井、台口和天井的单块板为边界，不往净空多铺一层，也不占用行走格。
import {bindInteriorFinish} from './building.js';
function roomFloorDetail(k,p,b,s,kind,plan) {
  const w=b.x1-b.x0,d=b.z1-b.z0;
  if(w<1.22||d<1.22)return;
  const x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2,y=s.y;
  const japan=plan.owner.startsWith('yoimi.')||plan.family==='N08';
  const metal=kind==='pit'?'bronze':p.metal;
  if(japan&&kind==='stage') {
    const nx=Math.max(1,Math.round(w/.91)),nz=Math.max(1,Math.round(d/1.82));
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){
      const u=b.x0+(i+.5)*w/nx,v=b.z0+(j+.5)*d/nz;
      k.box('bamboo',u,y+.006,v,w/nx-.026,.012,d/nz-.024,0,0,0,(i+j)%2?0xdec587:0xc4c396);
      for(const sign of [-1,1])k.box(p.trim,u+sign*(w/nx/2-.019),y+.012,v,.037,.009,d/nz);
    }
    return;
  }
  if(kind==='pit') {
    for(const side of [-1,1]){
      k.box('basalt',x+side*(w/2-.09),y+.007,z,.17,.014,d);
      for(let i=0;i<d-.23;i+=.29)k.box(metal,x+side*(w/2-.09),y+.016,b.z0+.124+i,.14,.01,.038);
    }
    return;
  }
  if(kind==='mezzanine') {
    const count=Math.ceil(w/2.1);
    for(let i=0;i<count;i++){
      const u=x+w*((i+.5)/count-.5);
      k.box(p.trim,u,y-.139,z,.115,.04,d);
      for(const sign of [-1,1])k.box(metal,u,y-.134,z+sign*d*.36,.132,.052,.075);
    }
  }
  if(kind==='stage'||w*d>22)for(const sign of [-1,1]){
    const u=sign*(w/2-.15),v=sign*(d/2-.15);
    k.box(p.trim,x+u,y+.005,z,.083,.01,d-.24);
    k.box(metal,x,y+.006,z+v,w-.25,.012,.035);
    for(const t of [-1,1])k.box(metal,x+t*u,y+.014,z+v,.091,.008,.091,0,Math.PI/4);
  }
}
function roomPanel(k,p,x,w,base,top,glazed,variant){
  if(w<1.2)return;
  const mid=base+(top-base)*.54;
  if(glazed){
    const ledge=base+(top-base)*.345;
    k.box(p.trim,x,ledge,.069,w*.83,.094,.18);
    for(const side of [-1,1]){
      const u=x+side*w*.356;
      k.rod(p.metal,[u,ledge-.22,.04],[u,ledge,.145],.025);
      if(variant===2||variant===4){
        k.box('velvet',u,mid,.082,.14,(top-base)*.48,.071,0,0,0,p.runner);
        k.box(p.metal,u,mid-.09,.088,.156,.056,.09);
      }
    }
  }else if(w>2.15){
    k.box(p.trim,x,mid,.046,w*.38,.8,.076);
    k.box('velvet',x,mid,.092,w*.34,.705,.034,0,0,0,p.runner);
    for(const t of [-1,1])k.box(p.metal,x,mid+t*.241,.123,w*.26,.023,.027);
    k.ring(p.metal,x,mid,.127,.152,.023);
    k.box('gold',x,mid,.137,.124,.124,.029,0,0,Math.PI/4);
  }
}
bindInteriorFinish({floor:roomFloorDetail,panel:roomPanel});
