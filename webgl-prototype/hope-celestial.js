import * as THREE from 'three';
export function createCelestial(scene,{encode=null,spriteBoost={sun:1,moon:1}}={}){
 function texture(moon){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');
  const glow=c.createRadialGradient(128,128,40,128,128,125);glow.addColorStop(0,moon?'#e5efff80':'#ffd98aa0');glow.addColorStop(.5,moon?'#c9dcff20':'#ffd08a30');glow.addColorStop(1,'#ffffff00');c.fillStyle=glow;c.fillRect(0,0,256,256);
  const disk=c.createRadialGradient(108,104,0,128,128,63);disk.addColorStop(0,moon?'#fff9e5':'#ffffff');disk.addColorStop(.7,moon?'#d9e2ec':'#fff0b8');disk.addColorStop(1,moon?'#b9c9d9':'#ffc866');c.fillStyle=disk;c.beginPath();c.arc(128,128,62,0,Math.PI*2);c.fill();
  if(moon){c.save();c.clip();for(const [x,y,r] of [[100,109,13],[144,91,8],[151,141,18],[112,156,9],[87,142,6],[135,174,5]]){c.fillStyle='#8295ab35';c.beginPath();c.ellipse(x,y,r,r*.8,-.4,0,Math.PI*2);c.fill();}c.restore();}
  return new THREE.CanvasTexture(canvas);
 }
 const sun=new THREE.Sprite(new THREE.SpriteMaterial({map:texture(false),transparent:true,depthWrite:false,depthTest:true,fog:false,toneMapped:false}));
 const moon=new THREE.Sprite(new THREE.SpriteMaterial({map:texture(true),transparent:true,depthWrite:false,depthTest:true,fog:false,toneMapped:false}));
 sun.material.color.setScalar(spriteBoost.sun);moon.material.color.setScalar(spriteBoost.moon);
 sun.name='day-cycle-sun';moon.name='day-cycle-moon';scene.add(sun,moon);
 const uniforms={zenith:{value:new THREE.Color('#76b6d0')},mid:{value:new THREE.Color('#9fd0e6')},horizon:{value:new THREE.Color('#d9eaf0')},bodyDir:{value:new THREE.Vector3(0,.14,-.99)},duskDir:{value:new THREE.Vector3(0,.14,-.99)},glowCol:{value:new THREE.Color('#ffe2a8')},duskCol:{value:new THREE.Color('#ff9f7d')},glowAmt:{value:0},duskAmt:{value:0}};
 const dome=new THREE.Mesh(new THREE.SphereGeometry(440,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms,vertexShader:'varying vec3 direction; void main(){direction=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`varying vec3 direction; uniform vec3 zenith,mid,horizon,bodyDir,duskDir,glowCol,duskCol; uniform float glowAmt,duskAmt;
void main(){vec3 d=normalize(direction);float t1=smoothstep(-.03,.12,d.y),t2=smoothstep(.06,.55,d.y);vec3 col=mix(mix(horizon,mid,t1),zenith,t2);
float sd=max(dot(d,normalize(bodyDir)),0.);col=mix(col,glowCol,clamp(glowAmt*(pow(sd,5.)*.42+pow(sd,48.)*.55),0.,1.));
vec2 duskAxis=normalize(vec2(duskDir.x,duskDir.z)),az=normalize(d.xz+1e-5);float band=exp(-pow(max(d.y,0.)/.30,2.))*(.22+.78*pow(max(dot(az,duskAxis),0.),3.));col=mix(col,duskCol,clamp(duskAmt*band,0.,1.));
gl_FragColor=vec4(mix(horizon,col,smoothstep(0.,.095,d.y)),1.0);\n#include <colorspace_fragment>\n}`,fog:false,toneMapped:false}));
 dome.name='world-sky-dome';dome.renderOrder=-10;scene.add(dome);
 const dayTop=new THREE.Color('#3f8fd0'),nightTop=new THREE.Color('#071326'),dayMid=new THREE.Color('#86c4e8'),nightMid=new THREE.Color('#10253d'),duskTop=new THREE.Color('#4d63a8'),duskMid=new THREE.Color('#a893c4'),dayHorizon=new THREE.Color('#c4e0ee'),nightHorizon=new THREE.Color('#29445b'),dusk=new THREE.Color('#f5bd9c'),glowSun=new THREE.Color('#ffe2a8'),glowMoon=new THREE.Color('#b4ccff'),bandDusk=new THREE.Color('#ff9a72');
 const sunDirV=new THREE.Vector3(),moonDirV=new THREE.Vector3();
 let projections={};const target=new THREE.Color(),skyZenith=new THREE.Color(),skyHorizon=new THREE.Color(),horizonOut=new THREE.Color();
 // Authored (display) colours; `encode` optionally pre-compensates them for a tone-mapping post pipeline.
 function setEncoded(out,source){out.copy(source);if(encode)encode(out);return out;}
 function horizonFor(state,out=new THREE.Color()){target.copy(nightHorizon).lerp(dayHorizon,state.daylight).lerp(dusk,state.twilight*.7);return setEncoded(out,target);}
 function update(state,camera){
  skyZenith.copy(nightTop).lerp(dayTop,state.daylight).lerp(duskTop,state.twilight*.8);uniforms.zenith.value.copy(setEncoded(horizonOut,skyZenith));skyZenith.copy(nightMid).lerp(dayMid,state.daylight).lerp(duskMid,state.twilight*.7);uniforms.mid.value.copy(setEncoded(horizonOut,skyZenith));horizonFor(state,uniforms.horizon.value);horizonOut.copy(uniforms.horizon.value);
  for(const [object,isMoon] of [[sun,false],[moon,true]]){
   const elevation=state.elevation*(isMoon?-1:1),a=state.angle+(isMoon?Math.PI:0);
   object.material.opacity=Math.max(0,Math.min(1,elevation/.12));object.visible=elevation>0;
   // World-space orbit on the far dome. Camera changes never reposition the bodies.
   object.position.set(Math.sin(a)*.10,Math.cos(a)*.13,-.9).normalize().multiplyScalar(410);
   object.scale.setScalar(isMoon?23:34);(isMoon?moonDirV:sunDirV).copy(object.position).normalize();
   if(camera){camera.updateMatrixWorld();const p=object.position.clone().project(camera);projections[isMoon?"moonScreen":"sunScreen"]={x:p.x,y:p.y,inFrame:object.visible&&Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>-1&&p.z<1};}
  }
  {const b=spriteBoost.sun,w=state.twilight;sun.material.color.setRGB(b,b*(1-.3*w),b*(1-.55*w));}
  const useSun=state.elevation>-.1;uniforms.bodyDir.value.copy(useSun?sunDirV:moonDirV);uniforms.duskDir.value.copy(sunDirV);
  uniforms.glowCol.value.copy(setEncoded(horizonOut,useSun?glowSun:glowMoon));uniforms.glowAmt.value=useSun?.8*Math.max(0,Math.min(1,(state.elevation+.1)/.3)):.12*Math.max(0,Math.min(1,(-state.elevation-.1)/.25));
  uniforms.duskCol.value.copy(setEncoded(horizonOut,bandDusk));uniforms.duskAmt.value=Math.min(1,state.twilight*1.1);horizonOut.copy(uniforms.horizon.value);
 }
 return {update,horizonFor,horizonColor:()=>horizonOut,sunDirection:()=>sun.position.clone().normalize(),moonDirection:()=>moon.position.clone().normalize(),audit:()=>({worldSpace:true,...projections,domeRadius:440,sunVisible:sun.visible,moonVisible:moon.visible,sunPosition:sun.position.toArray(),moonPosition:moon.position.toArray()})};
}
