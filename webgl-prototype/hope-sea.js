import * as THREE from 'three';
// Stylised sea: shore-distance colour (baked coastline distance field), fragment-level ripple normals, soft animated
// foam along the coast, and a sun/moon glitter path. Stays a MeshStandardMaterial so fog, lights, shadows and post still work.
// Shallow water near the coast is see-through (the seabed and its life live in hope-underwater.js); it turns
// opaque with distance from shore and at grazing angles, as real water does.
export const RANGE=68,SIZE=512,MAXD=14;
function distanceField(coastline){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;const c=canvas.getContext('2d',{willReadFrequently:true});
 c.fillStyle='#000';c.fillRect(0,0,SIZE,SIZE);c.fillStyle='#fff';c.beginPath();
 coastline.forEach(([x,z],i)=>{const px=(x+RANGE)/(RANGE*2)*SIZE,py=(z+RANGE)/(RANGE*2)*SIZE;i?c.lineTo(px,py):c.moveTo(px,py);});c.closePath();c.fill();
 const src=c.getImageData(0,0,SIZE,SIZE).data,d=new Float32Array(SIZE*SIZE),INF=1e4;
 for(let i=0;i<d.length;i++)d[i]=src[i*4]>127?0:INF;
 const S2=1.4142;
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const i=y*SIZE+x;let v=d[i];if(x>0)v=Math.min(v,d[i-1]+1);if(y>0){v=Math.min(v,d[i-SIZE]+1);if(x>0)v=Math.min(v,d[i-SIZE-1]+S2);if(x<SIZE-1)v=Math.min(v,d[i-SIZE+1]+S2);}d[i]=v;}
 for(let y=SIZE-1;y>=0;y--)for(let x=SIZE-1;x>=0;x--){const i=y*SIZE+x;let v=d[i];if(x<SIZE-1)v=Math.min(v,d[i+1]+1);if(y<SIZE-1){v=Math.min(v,d[i+SIZE]+1);if(x<SIZE-1)v=Math.min(v,d[i+SIZE+1]+S2);if(x>0)v=Math.min(v,d[i+SIZE-1]+S2);}d[i]=v;}
 const cell=RANGE*2/SIZE,out=new Uint8Array(SIZE*SIZE);
 // Light blur hides the chamfer metric's octagonal artefacts.
 const tmp=new Float32Array(d.length);for(let i=0;i<d.length;i++)d[i]=Math.min(d[i]*cell,MAXD);
 for(let pass=0;pass<3;pass++){
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const i=y*SIZE+x;tmp[i]=(d[x>0?i-1:i]+d[i]+d[x<SIZE-1?i+1:i])/3;}
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){const i=y*SIZE+x;d[i]=(tmp[y>0?i-SIZE:i]+tmp[i]+tmp[y<SIZE-1?i+SIZE:i])/3;}
 }
 for(let i=0;i<d.length;i++)out[i]=Math.round(d[i]/MAXD*255);
 // Same field on the CPU (world units), for placing things on the seabed.
 const distanceAt=(x,z)=>{const fx=Math.min(SIZE-1.001,Math.max(0,(x+RANGE)/(RANGE*2)*SIZE-.5)),fy=Math.min(SIZE-1.001,Math.max(0,(z+RANGE)/(RANGE*2)*SIZE-.5)),x0=fx|0,y0=fy|0,tx=fx-x0,ty=fy-y0,i=y0*SIZE+x0;
  return (d[i]*(1-tx)+d[i+1]*tx)*(1-ty)+(d[i+SIZE]*(1-tx)+d[i+SIZE+1]*tx)*ty;};
 const tex=new THREE.DataTexture(out,SIZE,SIZE,THREE.RedFormat,THREE.UnsignedByteType);tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;tex.needsUpdate=true;
 return {tex,distanceAt};
}
export function createSeaLook({sea,coastline,time,lite=false}){
 const material=sea.material,{tex:coast,distanceAt}=distanceField(coastline);
 const uniforms={uSeaTime:time,uCoast:{value:coast},uCoastBox:{value:new THREE.Vector4(-RANGE,-RANGE,RANGE*2,MAXD)},
  uSunDir:{value:new THREE.Vector3(0,.14,-.99)},uGlintCol:{value:new THREE.Color('#fff0cf')},uGlint:{value:1},uDay:{value:1},
  uShallow:{value:new THREE.Color('#8fdccf')},uDeep:{value:new THREE.Color('#2f7d9c')},uFoam:{value:new THREE.Color('#f4fbf6')},uSkyTint:{value:new THREE.Color('#cfe6ee')},uSkyAmount:{value:.2}};
 material.roughness=.3;material.transparent=true;sea.renderOrder=-1;
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uSeaTime; varying vec3 vSeaW;').replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z += sin(position.x*.46+uSeaTime*.9)*.035 + sin(position.y*.32+position.x*.17-uSeaTime*.65)*.025; vSeaW=(modelMatrix*vec4(transformed,1.0)).xyz;');
  const waves=lite?`g+=wv(q,vec2(.80,.60),1.10,.050,.9,t)+wv(q,vec2(-.55,.84),2.30,.030,-1.1,t)+wv(q,vec2(.30,-.95),3.70,.020,1.3,t)*fade;`:
   `g+=wv(q,vec2(.80,.60),1.10,.050,.9,t)+wv(q,vec2(-.55,.84),1.90,.036,-1.1,t)+wv(q,vec2(.30,-.95),3.10,.024,1.3,t)+wv(q,vec2(-.92,-.38),4.90,.015,-1.6,t)*fade+wv(q,vec2(.62,-.78),7.30,.010,1.9,t)*fade;`;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform float uSeaTime; uniform sampler2D uCoast; uniform vec4 uCoastBox; uniform vec3 uSunDir,uGlintCol,uShallow,uDeep,uFoam,uSkyTint; uniform float uGlint,uDay,uSkyAmount; varying vec3 vSeaW;
float sHash(vec2 p){return fract(sin(dot(mod(p,512.),vec2(127.1,311.7)))*43758.5453);}
float sNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sHash(i),sHash(i+vec2(1.,0.)),f.x),mix(sHash(i+vec2(0.,1.)),sHash(i+vec2(1.,1.)),f.x),f.y);}
float seaDist(vec2 xz){return texture2D(uCoast,(xz-uCoastBox.xy)/uCoastBox.z).r*uCoastBox.w;}
vec2 wv(vec2 q,vec2 dir,float k,float a,float sp,float t){float phase=dot(q,dir)*k+t*sp;
 // Fade waves that are too fine to resolve at the horizon.
 return dir*k*a*cos(phase)*(1.-smoothstep(.65,2.6,fwidth(phase)));}
vec2 seaSlope(vec2 p,float t,float fade){vec2 q=p+vec2(sin(p.y*.21+t*.13),cos(p.x*.17-t*.11))*1.8;
 q+=vec2(sNoise(p*.63+t*.06),sNoise(p*.49-t*.08))*.85;
 vec2 g=vec2(0.);${waves}return g*mix(.14,.85,fade);}
varying float vSeaDummy;`.replace('varying float vSeaDummy;',''))
  .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 sp=vSeaW.xz; float st=uSeaTime; float viewD=length(vSeaW-cameraPosition); float fadeD=1.-smoothstep(12.,88.,viewD);
  float sd=seaDist(sp); float nz=sNoise(sp*1.7+vec2(st*.12,-st*.08))*.6+sNoise(sp*4.3+vec2(-st*.15,st*.1))*.4;
  float depthT=pow(smoothstep(0.,9.5,sd),.75); vec3 seaCol=mix(uShallow,uDeep,depthT);
  seaCol*=.94+.12*sNoise(sp*.045+3.7)+.04*(sNoise(sp*.4-st*.02)-.5);
  seaCol=mix(seaCol,vec3(dot(seaCol,vec3(.3333)))*vec3(.85,1.0,1.1),(1.-uDay)*.6);seaCol*=mix(.62,1.,uDay);
  float caust=pow(.5+.5*sin(sp.x*2.3+sin(sp.y*1.9+st*.7)*1.6+st*.5),6.)*pow(.5+.5*sin(sp.y*2.6-sin(sp.x*2.1-st*.6)*1.4),6.);
  seaCol+=vec3(.10,.16,.12)*caust*(1.-smoothstep(1.5,5.5,sd))*fadeD;
  float fd=max(sd-.30,0.); float rim=1.-smoothstep(.05,.55+.35*nz,fd);
  float ph=fract(fd*.51+st*.085+nz*.17); float band=smoothstep(.03,.09,ph)*(1.-smoothstep(.09,.19,ph));
  band*=(1.-smoothstep(1.4,4.6,fd))*smoothstep(.30,.72,nz)*smoothstep(.1,.5,fd);
  float foam=clamp(rim*.82+band*.55,0.,1.); foam*=.78+.22*sin(st*.9+sp.x*.7+sp.y*.4);
  diffuseColor.rgb=mix(seaCol,uFoam,foam);
  float grazing=pow(1.-abs(normalize(cameraPosition-vSeaW).y),4.);
  float clarity=(1.-smoothstep(.3,8.5,sd))*mix(.62,.8,uDay);
  diffuseColor.a=clamp(1.-clarity*(1.-grazing)*(1.-foam),0.,1.);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  { vec2 sl=seaSlope(vSeaW.xz,uSeaTime,fadeD)*(.6-foam*.4); vec3 nw=normalize(vec3(-sl.x*1.5,1.,-sl.y*1.5)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  { vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 V=normalize(cameraPosition-vSeaW); vec3 R=reflect(-V,wn);
    float sunDot=max(dot(R,normalize(uSunDir)),0.);
    float glint=pow(sunDot,300.)*2.2+pow(sunDot,60.)*.30+pow(sunDot,8.)*.05;
    float sparkle=.55+.45*sNoise(vSeaW.xz*9.+uSeaTime*vec2(.6,.4));
    totalEmissiveRadiance+=uGlintCol*glint*sparkle*uGlint*(1.-foam);
    float fres=pow(1.-clamp(dot(wn,V),0.,1.),4.);
    totalEmissiveRadiance+=uSkyTint*fres*uSkyAmount*(1.-foam); }`);
 };
 material.customProgramCacheKey=()=>'hope-ocean-v5'+(lite?'-lite':'');material.needsUpdate=true;
 return {uniforms,distanceAt,coastBox:uniforms.uCoastBox.value,coast};
}
