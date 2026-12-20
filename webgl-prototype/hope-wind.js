// Gentle vertex-shader wind for foliage. Island meshes are merged into static batches by material, so the sway is
// driven by world position (phase) and world height (weight) rather than per-object transforms.
export const windTime={value:0};
const MODES={tree:{base:1.0,gain:.7,amp:.055},flower:{base:.72,gain:2.6,amp:.022}};
export function applySway(material,mode='tree'){
 if(!material||material.userData.sway)return material;const m=MODES[mode]||MODES.tree;material.userData.sway=mode;
 const previous=material.onBeforeCompile;
 material.onBeforeCompile=(shader,renderer)=>{
  previous?.call(material,shader,renderer);
  shader.uniforms.uWindTime=windTime;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uWindTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
  { vec4 sw=modelMatrix*vec4(transformed,1.0); float wh=clamp((sw.y-${m.base.toFixed(2)})*${m.gain.toFixed(2)},0.0,1.0); wh*=wh; float ph=sw.x*.83+sw.z*.61;
    float gust=.65+.35*sin(uWindTime*.23+sw.x*.05);
    transformed.x+=(sin(uWindTime*1.35+ph)+.45*sin(uWindTime*2.7+ph*1.7))*${m.amp.toFixed(3)}*wh*gust;
    transformed.z+=cos(uWindTime*1.1+ph*1.2)*${(m.amp*.7).toFixed(3)}*wh*gust; transformed.y-=abs(sin(uWindTime*1.35+ph))*${(m.amp*.25).toFixed(3)}*wh; }`);
 };
 const key=material.customProgramCacheKey?material.customProgramCacheKey():'';material.customProgramCacheKey=()=>key+'|hope-sway-'+mode;material.needsUpdate=true;return material;
}
