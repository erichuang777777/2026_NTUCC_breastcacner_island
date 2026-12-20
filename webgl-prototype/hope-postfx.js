import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

// With an EffectComposer the scene is rendered un-tonemapped into a float target and OutputPass applies ACES to
// everything, including toneMapped:false materials (sky dome). To keep sky/fog colours exactly as authored, colours
// meant to be seen "as is" are pre-inverted through the same ACES curve.
const IN=[[.59719,.35458,.04823],[.07600,.90834,.01566],[.02840,.13383,.83777]],OUT=[[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]];
const mul=(m,v)=>[m[0][0]*v[0]+m[0][1]*v[1]+m[0][2]*v[2],m[1][0]*v[0]+m[1][1]*v[1]+m[1][2]*v[2],m[2][0]*v[0]+m[2][1]*v[1]+m[2][2]*v[2]];
const fit=x=>{const a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081;return a/b;};
function aces(v,exposure=1){const s=exposure/.6,c=mul(IN,[v[0]*s,v[1]*s,v[2]*s]).map(fit);return mul(OUT,c).map(x=>Math.min(1,Math.max(0,x)));}
export function inverseAces(target,exposure=1){
 let x=[target[0],target[1],target[2]];
 for(let i=0;i<14;i++){
  const f=aces(x,exposure),e=[f[0]-target[0],f[1]-target[1],f[2]-target[2]];if(Math.abs(e[0])+Math.abs(e[1])+Math.abs(e[2])<1e-5)break;
  const h=1e-3,J=[0,1,2].map(j=>{const p=x.slice();p[j]+=h;const g=aces(p,exposure);return [(g[0]-f[0])/h,(g[1]-f[1])/h,(g[2]-f[2])/h];});
  // J[j] is the derivative column of input j; solve J*d=e with Cramer's rule.
  const a=[[J[0][0],J[1][0],J[2][0]],[J[0][1],J[1][1],J[2][1]],[J[0][2],J[1][2],J[2][2]]];
  const det=a[0][0]*(a[1][1]*a[2][2]-a[1][2]*a[2][1])-a[0][1]*(a[1][0]*a[2][2]-a[1][2]*a[2][0])+a[0][2]*(a[1][0]*a[2][1]-a[1][1]*a[2][0]);
  if(Math.abs(det)<1e-9)break;
  const solve=(col)=>{const m=a.map((r,i)=>r.slice());for(let i=0;i<3;i++)m[i][col]=e[i];return (m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]))/det;};
  const d=[solve(0),solve(1),solve(2)];
  x=x.map((v,i)=>Math.min(8,Math.max(0,v-d[i]*.9)));
 }
 return x;
}

const GradeShader={
 uniforms:{tDiffuse:{value:null},saturation:{value:1.05},vignette:{value:.22},coolShadow:{value:.05}},
 vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:`uniform sampler2D tDiffuse; uniform float saturation; uniform float vignette; uniform float coolShadow; varying vec2 vUv;
 void main(){vec4 c=texture2D(tDiffuse,vUv);float l=dot(c.rgb,vec3(.2126,.7152,.0722));
  c.rgb=mix(vec3(l),c.rgb,saturation);
  c.rgb*=mix(vec3(1.0-coolShadow,1.0,1.0+coolShadow*1.4),vec3(1.0),smoothstep(.0,.32,l));
  vec2 d=vUv-.5;d.x*=1.1;float r=length(d);c.rgb*=1.0-vignette*smoothstep(.32,.85,r);
  gl_FragColor=c;}`
};

export function createPostFX({renderer,scene,camera,width,height}){
 const size=new THREE.Vector2(width,height),composer=new EffectComposer(renderer);
 composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(width,height);
 if(renderer.capabilities.isWebGL2)composer.renderTarget2.samples=4;
 const renderPass=new RenderPass(scene,camera);composer.addPass(renderPass);
 const ao=new GTAOPass(scene,camera,width,height);
 ao.output=GTAOPass.OUTPUT.Default;ao.blendIntensity=.6;
 ao.updateGtaoMaterial({radius:.4,distanceExponent:1.4,thickness:1.2,scale:1.1,samples:12,distanceFallOff:1,screenSpaceRadius:false});
 ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,radiusExponent:1,rings:2,samples:12});
 // Sprites and non-depth-writing glass skip the AO g-buffer; characters only join when close to the camera (distant crowd would cost a whole extra pass of their triangles).
 const hidden=[],skinPosition=new THREE.Vector3();
 ao.overrideVisibility=function(){hidden.length=0;scene.traverse(o=>{if(o.visible&&(o.isPoints||o.isLine||o.isSprite||(o.isSkinnedMesh&&camera.position.distanceToSquared(skinPosition.setFromMatrixPosition(o.matrixWorld))>180)||o.name==='world-sky-dome'||o.userData.noAO||(o.isMesh&&o.material&&o.material.transparent&&o.material.depthWrite===false))){o.visible=false;hidden.push(o);}});};
 ao.restoreVisibility=function(){for(const o of hidden)o.visible=true;hidden.length=0;};
 composer.addPass(ao);
 const bloom=new UnrealBloomPass(size,.32,.55,1.05);composer.addPass(bloom);
 const grade=new ShaderPass(GradeShader);composer.addPass(grade);
 const output=new OutputPass();composer.addPass(output);
 const state={ao:true,bloom:true,enabled:true};
 const api={
  enabled:true,composer,ao,bloom,grade,
  setAO(value){state.ao=!!value;ao.enabled=state.ao;},
  setBloom(value){state.bloom=!!value;bloom.enabled=state.bloom;},
  setSize(w,h){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h);},
  render(dt){composer.render(dt);},
  audit:()=>({composer:true,ao:state.ao,bloom:state.bloom,msaaSamples:composer.renderTarget2.samples,passes:composer.passes.filter(p=>p.enabled).length})
 };
 return api;
}
