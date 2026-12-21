import * as T from '../../three.module.js';

// 全屏三角形与后期通道的共用工具。所有后期材质关闭深度，按 GLSL ES 1 写法交给 three 转译到 WebGL2。
export const quadVertex=/* glsl */`
  varying vec2 vUv;
  void main() {
    vUv=uv;
    gl_Position=vec4(position.xy,0.0,1.0);
  }
`;

// 线性视深 → 视空间坐标。tanHalf=(tan(fovx/2),tan(fovy/2))，适用于无偏心透视。
export const viewGLSL=/* glsl */`
  uniform sampler2D tLinear;
  uniform vec2 tanHalf;
  float viewDepth(vec2 uv) { return textureLod(tLinear,uv,0.0).r; }
  vec3 viewAt(vec2 uv,float z) { return vec3((uv*2.0-1.0)*tanHalf*z,-z); }
  vec3 viewAt(vec2 uv) { return viewAt(uv,viewDepth(uv)); }
`;

export function createQuad() {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0, 2,0, 0,2],2));
  const mesh=new T.Mesh(geometry);
  mesh.frustumCulled=false;
  const camera=new T.Camera();
  return {
    render(renderer,material,target) {
      mesh.material=material;
      renderer.setRenderTarget(target??null);
      renderer.render(mesh,camera);
    },
    dispose() {geometry.dispose();}
  };
}

export function passMaterial(fragmentShader,uniforms={},extra={}) {
  return new T.ShaderMaterial({
    vertexShader:quadVertex,fragmentShader,uniforms,
    depthTest:false,depthWrite:false,toneMapped:false,...extra
  });
}

export function target(w,h,{type=T.HalfFloatType,format=T.RGBAFormat,filter=T.LinearFilter,depth=false,samples=0,name}={}) {
  const rt=new T.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{
    type,format,minFilter:filter,magFilter:filter,generateMipmaps:false,depthBuffer:depth,stencilBuffer:false,samples
  });
  rt.texture.name=name??'hd2d';
  return rt;
}

// 统一的 sRGB / 亮度辅助函数，供多个通道拼接。
export const commonGLSL=/* glsl */`
  float luma(vec3 c) { return dot(c,vec3(0.2126,0.7152,0.0722)); }
  float hash12(vec2 p) {
    vec3 p3=fract(vec3(p.xyx)*0.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
`;
