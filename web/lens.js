import * as T from './three.module.js';

// 正交相机下，深度缓冲与视距成线性关系。主体前后分别设置焦外距离，HUD 始终在此通道之外。
const vertex=`
  varying vec2 tex;
  void main() {
    gl_Position=vec4(position.xy,0.,1.);
    tex=uv;
  }`;
const filter=`
  varying vec2 tex;
  uniform sampler2D source;
  uniform vec2 pixel;
  uniform float pass;
  void main() {
    vec3 col=vec3(0.);
    if(pass<.5) {
      for(int j=0; j<4; ++j) {
        vec2 xy=vec2(j%2,j/2)-.5;
        vec3 c=texture2D(source,tex+xy*pixel).rgb;
        float brightness=dot(c,vec3(.26,.58,.16));
        col+=clamp(c,vec3(0.),vec3(7.))*smoothstep(.58,1.87,brightness)*.25;
      }
    } else {
      col=texture2D(source,tex).rgb*.227027;
      for(int i=0;i<2;i++) {
        float f=(float(i)*2.-1.);
        col+=texture2D(source,tex+pixel*f*1.384615).rgb*.316216;
        col+=texture2D(source,tex+pixel*f*3.230769).rgb*.070270;
      }
    }
    gl_FragColor=vec4(col,1.);
  }`;
const finish=`
  varying vec2 tex;
  uniform sampler2D hdr;
  uniform sampler2D bloom;
  uniform sampler2D depth;
  uniform vec2 pixel;
  uniform vec2 limits;
  uniform vec4 focus;
  uniform float radius;
  uniform float strength;
  uniform float unit;
  float distanceAt(vec2 p) {
    return mix(limits.x,limits.y,texture2D(depth,p).x)-35.;
  }
  void main() {
    float z=distanceAt(tex);
    vec4 col=texture2D(hdr,tex);
    float coc=max(smoothstep(focus.z,focus.w,z),smoothstep(focus.x,focus.y,-z));
    // 以实际距离衰减近邻接触阴影，焦外取圆盘采样。避免远处的亮点盖过近景轮廓。
    float occlusion=0.;
    vec2 rot=vec2(.866,.5);
    float weight=1.;
    for(int j=0;j<12;j++) {
      rot=mat2(-.737,.676,-.676,-.737)*rot;
      float scale=sqrt((float(j)+.5)/12.);
      float dz=z-distanceAt(tex+rot*pixel*(1.5+.108*scale*unit));
      occlusion+=smoothstep(.014,.083,dz)*(1.-smoothstep(.12,.5,dz));
      if(coc>.04) {
        vec2 uv=tex+rot*pixel*scale*coc*radius;
        vec4 next=texture2D(hdr,uv);
        float w=mix(.14,1.,next.a);
        col+=next*w;
        weight+=w;
      }
    }
    col/=weight;
    col.rgb*=1.-.035*occlusion;
    vec3 bright=texture2D(bloom,tex).rgb;
    col.rgb+=bright*strength;
    float edge=smoothstep(.228,.78,length(tex-.5));
    col.rgb*=1.-.4*edge;
    gl_FragColor=col;
    #include <tonemapping_fragment>
    float l=dot(gl_FragColor.rgb,vec3(.24,.65,.11));
    gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,.898);
    gl_FragColor.rgb+=vec3(.004,.0095,.021)*(1.-smoothstep(.0,.27,l))*col.a;
    #include <colorspace_fragment>
    float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)-.5;
    gl_FragColor.rgb+=grain*.019*col.a;
  }`;

export function createLens(renderer) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null;
  const common={ type:T.HalfFloatType,depthBuffer:false };
  const base=new T.WebGLRenderTarget(1,1,{...common,depthBuffer:true,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:Math.min(4,renderer.capabilities.maxSamples) });
  const first=new T.WebGLRenderTarget(1,1,common),second=new T.WebGLRenderTarget(1,1,common);
  const view=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const plane=new T.Mesh(new T.PlaneGeometry(2,2));
  plane.frustumCulled=false;
  const blur=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:filter,depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:{source:{value:null},pixel:{value:new T.Vector2()},pass:{value:0}}});
  const preset={hdr:{value:base.texture},bloom:{value:first.texture},depth:{value:base.depthTexture},
    pixel:{value:new T.Vector2()},limits:{value:new T.Vector2()},focus:{value:new T.Vector4()},
    radius:{value:3},strength:{value:.27},unit:{value:80}};
  const output=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:finish,depthWrite:false,depthTest:false,uniforms:preset});
  const pass=(a,b,i,x,y)=>{
    plane.material=blur;
    blur.uniforms.source.value=a.texture;
    blur.uniforms.pass.value=i;
    blur.uniforms.pixel.value.set(x/a.width,y/a.height);
    renderer.setRenderTarget(b);
    renderer.render(plane,view);
  };
  return (scene,camera,lens={})=>{
    const {width:w,height:h}=renderer.domElement;
    base.setSize(w,h);
    first.setSize(Math.ceil(w/4),Math.ceil(h/4));
    second.setSize(first.width,first.height);
    renderer.setRenderTarget(base);
    renderer.render(scene,camera);
    const calls=renderer.info.render.calls;
    pass(base,first,0,2,2);
    pass(first,second,1,1.21,0);
    pass(second,first,2,0,1.21);
    preset.pixel.value.set(1/w,1/h);
    preset.limits.value.set(camera.near,camera.far);
    preset.focus.value.fromArray(lens.focus??[4.7,10,5.6,11]);
    preset.radius.value=(lens.blur??3.5)*Math.min(1.7,w/920);
    preset.strength.value=lens.bloom??.29;
    preset.unit.value=h/(camera.top-camera.bottom);
    plane.material=output;
    renderer.setRenderTarget(null);
    renderer.render(plane,view);
    return calls;
  };
}
