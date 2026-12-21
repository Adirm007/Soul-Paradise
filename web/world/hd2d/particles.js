import * as T from '../three.module.js';

// 粒子（3.6 节）：浮尘、雨溅、余烬、雪、萤火、孢子、浪沫。全部由顶点着色器按时间推算，CPU 不逐帧更新。
// 加法混合输出 HDR 值，亮度 >1 的颗粒被辉光拾取（等效写入自发光遮罩）。单场景总量 ≤600，compact ≤200。
const kinds={
  dust:{count:120,box:[10,5,10],size:.03,color:[1.0,.86,.62],gain:.45,mode:0},
  rain:{count:200,box:[18,.05,18],size:.045,color:[.75,.85,1.0],gain:.32,mode:1},
  ember:{count:160,box:[12,7,12],size:.05,color:[2.6,.95,.32],gain:1,mode:2},
  snow:{count:300,box:[20,10,20],size:.06,color:[.92,.95,1.0],gain:.85,mode:3},
  firefly:{count:60,box:[16,3,16],size:.07,color:[1.6,2.2,.6],gain:1,mode:4},
  spore:{count:120,box:[14,5,14],size:.04,color:[.7,1.0,.55],gain:.55,mode:0},
  spray:{count:80,box:[14,.8,14],size:.05,color:[1.2,1.3,1.35],gain:1,mode:5}
};

const vertex=/* glsl */`
  attribute vec4 seed;
  uniform float time,size,pointScale;
  uniform vec3 center,box,clipMin,clipMax;
  uniform float clip;
  uniform int mode;
  varying float vFade;
  varying float vPulse;
  void main() {
    vec3 p=seed.xyz*box;
    float t=time;
    vFade=1.0;vPulse=1.0;
    if(mode==0) {
      p+=vec3(sin(t*0.21+seed.w*6.3)*0.6+t*0.05,t*0.04,cos(t*0.17+seed.w*4.1)*0.6);
      vPulse=0.6+0.4*sin(t*1.7+seed.w*40.0);
    } else if(mode==1) {
      float phase=fract(t*1.6+seed.w);
      p.y=0.02;
      vFade=1.0-phase;vPulse=0.5+phase*1.5;
      p.xz+=floor(t*1.6+seed.w)*vec2(3.7,5.3);
    } else if(mode==2) {
      p.y+=t*(0.5+seed.w*0.7);
      p.x+=sin(t*1.3+seed.w*9.0)*0.35;
      vPulse=0.55+0.45*sin(t*9.0+seed.w*30.0);
    } else if(mode==3) {
      p.y-=t*(0.45+seed.w*0.3);
      p.xz+=vec2(sin(t*0.7+seed.w*7.0),cos(t*0.5+seed.w*5.0))*0.5+vec2(t*0.12,0.0);
    } else if(mode==4) {
      p+=vec3(sin(t*0.4+seed.w*9.0),sin(t*0.9+seed.w*3.0)*0.4,cos(t*0.33+seed.w*5.0))*1.3;
      vPulse=pow(0.5+0.5*sin(t*2.1+seed.w*25.0),3.0);
    } else {
      float phase=fract(t*0.9+seed.w);
      p.y+=phase*0.9-phase*phase*0.9;
      vFade=1.0-phase;
      p.xz+=floor(t*0.9+seed.w)*vec2(2.3,4.1);
    }
    vec3 local=mod(p-center+box*0.5,box)-box*0.5;
    if(mode==1||mode==5) local.y=p.y;
    vec3 world=center+local;
    vec4 mv=viewMatrix*vec4(world,1.0);
    // 箱体边缘淡出，跟随镜头平移时不出现跳变。
    vec3 edge=abs(local)/(box*0.5+1e-3);
    vFade*=1.0-smoothstep(0.75,1.0,max(edge.x,edge.z));
    gl_Position=projectionMatrix*mv;
    // 室内限域：房壳外（地板外包盒内缩、地板至墙顶之外）的颗粒移出裁剪空间，不画房外浮尘。
    if(clip>0.5 && (any(lessThan(world,clipMin)) || any(greaterThan(world,clipMax)))) {
      gl_Position=vec4(2.0,2.0,2.0,1.0);vFade=0.0;
    }
    gl_PointSize=clamp(size*pointScale/max(0.1,-mv.z),1.0,8.0);
  }
`;
const fragment=/* glsl */`
  uniform vec3 color;
  uniform float gain;
  uniform int mode;
  varying float vFade;
  varying float vPulse;
  void main() {
    vec2 q=gl_PointCoord-0.5;
    // 像素风：方形颗粒；萤火与浪沫用柔边圆点。
    float shape=(mode==4||mode==5)?smoothstep(0.5,0.1,length(q)):1.0;
    gl_FragColor=vec4(color*gain*vFade*vPulse*shape,1.0);
  }
`;

/**
 * @param {string} kind dust|rain|ember|snow|firefly|spore|spray
 * @param {{quality?:string,budget?:number,y?:number,reduced?:boolean,bounds?:{min:number[],max:number[]}}} opts
 *   bounds 为室内限域（世界坐标外包盒）：颗粒箱收进盒内，盒外颗粒不画。
 */
export function createParticles(kind,opts={}) {
  const spec=kinds[kind];
  if(!spec) return null;
  const scale=opts.quality==='compact'?.33:1;
  const count=Math.max(8,Math.min(opts.budget??600,Math.round(spec.count*scale)));
  const seeds=new Float32Array(count*4);
  let s=(kind.length*7919)>>>0;
  const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  for(let i=0;i<seeds.length;i++) seeds[i]=rnd();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));
  geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3),3));
  const uniforms={time:{value:0},size:{value:spec.size},pointScale:{value:800},center:{value:new T.Vector3()},
    box:{value:new T.Vector3(...spec.box)},mode:{value:spec.mode},color:{value:new T.Vector3(...spec.color)},gain:{value:spec.gain},
    clip:{value:opts.bounds?1:0},clipMin:{value:new T.Vector3(...(opts.bounds?.min??[0,0,0]))},clipMax:{value:new T.Vector3(...(opts.bounds?.max??[0,0,0]))}};
  const lo=uniforms.clipMin.value,hi=uniforms.clipMax.value,size=uniforms.box.value;
  // 室内：颗粒箱不超过房间尺寸，密度保持在房内而不是被裁掉大半。
  if(opts.bounds) size.set(Math.min(spec.box[0],hi.x-lo.x),Math.min(spec.box[1],hi.y-lo.y),Math.min(spec.box[2],hi.z-lo.z)).max(new T.Vector3(.1,.05,.1));
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;
  points.name='hd2d.particles.'+kind;
  points.userData.hd2dOwned=true;
  return {
    kind,count,points,
    /** center 为主角脚点（雨溅、浪沫贴在该高度，其余向上铺开）。 */
    update(seconds,center,pointScale) {
      uniforms.time.value=opts.reduced?0:seconds;
      uniforms.center.value.copy(center);
      if(spec.mode!==1 && spec.mode!==5) uniforms.center.value.y+=size.y*.5-.4;
      if(opts.bounds) for(const k of ['x','y','z']) {
        // 箱心夹在房内，箱体整个落在限域盒里。
        const a=lo[k]+size[k]*.5,b=hi[k]-size[k]*.5;
        uniforms.center.value[k]=a>b?(lo[k]+hi[k])/2:Math.min(b,Math.max(a,uniforms.center.value[k]));
      }
      if(pointScale) uniforms.pointScale.value=pointScale;
    },
    dispose() {points.removeFromParent();geometry.dispose();material.dispose();}
  };
}

export const particleKinds=Object.keys(kinds);
