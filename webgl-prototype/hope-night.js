import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pieces,insidePolygon} from './taiwan-layout.js?v=15';
// Night-only atmosphere: layered twinkling starfield with a faint milky-way band, fireflies, cheap additive lamp pools
// on the ground (no extra real lights) and a slow lighthouse beam. Everything fades with the night amount and is skipped
// in the lightweight phone POV frame.
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function radial(inner='rgba(255,255,255,1)'){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,inner);g.addColorStop(.35,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
export function createNightFX({scene,towerPosition,pixelRatio=1,phonePOV=false}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),group=new THREE.Group();group.name='hope-night-fx';scene.add(group);
 if(phonePOV)return {update(){},audit:()=>({skipped:true})};
 const uTime={value:0},uNight={value:0},uPx={value:pixelRatio},rand=rng(20260514);
 // Starfield: sizes/brightness are layered (rare bright stars, many faint ones, a dense dim milky-way band).
 const pos=[],data=[];
 const dir=()=>{const u=rand()*2-1,a=rand()*Math.PI*2,r=Math.sqrt(1-u*u);return new THREE.Vector3(r*Math.cos(a),u,r*Math.sin(a));};
 const push=(v,size,bright)=>{if(v.y<.025)return;pos.push(v.x*425,v.y*425,v.z*425);data.push(size,bright,rand());};
 for(let i=0;i<650;i++){const k=rand();push(dir(),1.8+k*k*1.8,.45+rand()*.5);}
 for(let i=0;i<70;i++)push(dir(),4.2+rand()*2.8,.85+rand()*.15);
 const normal=new THREE.Vector3(.55,.5,-.67).normalize(),ax=new THREE.Vector3().crossVectors(normal,new THREE.Vector3(0,1,0)).normalize(),bx=new THREE.Vector3().crossVectors(normal,ax).normalize();
 const gauss=()=>(rand()+rand()+rand()+rand()-2)/2;
 for(let i=0;i<1500;i++){const a=rand()*Math.PI*2,v=ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(bx,Math.sin(a)).addScaledVector(normal,gauss()*.22).normalize();push(v,1.3+rand()*1.5,.18+rand()*.25);}
 for(let i=0;i<46;i++){const a=rand()*Math.PI*2,v=ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(bx,Math.sin(a)).addScaledVector(normal,gauss()*.12).normalize();push(v,26+rand()*30,.035+rand()*.03);}
 const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));starGeo.setAttribute('aData',new THREE.Float32BufferAttribute(data,3));
 const stars=new THREE.Points(starGeo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{uTime,uNight,uPx},
  vertexShader:'attribute vec3 aData; uniform float uTime,uNight,uPx; varying float vB; varying float vH; void main(){float tw=.78+.22*sin(uTime*(.7+aData.z*1.6)+aData.z*60.); vB=aData.y*(aData.x>20.?1.:tw)*uNight; vH=aData.z; gl_PointSize=aData.x*uPx*(aData.x>20.?1.:.85+.15*tw); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float vB; varying float vH; void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.2);vec3 c=mix(vec3(.72,.83,1.),vec3(1.,.92,.78),fract(vH*7.));gl_FragColor=vec4(c*vB*a,1.);}'}));
 stars.frustumCulled=false;stars.renderOrder=-9;stars.name='night-stars';group.add(stars);
 // Fireflies drift over the walkable ground.
 const flyPos=[],flyData=[];
 for(let tries=0;flyData.length<70*2&&tries<4000;tries++){const p=pieces[Math.floor(rand()*pieces.length)],xs=p.points.map(q=>q[0]),zs=p.points.map(q=>q[1]),x=Math.min(...xs)+rand()*(Math.max(...xs)-Math.min(...xs)),z=Math.min(...zs)+rand()*(Math.max(...zs)-Math.min(...zs));if(!insidePolygon(x,z,p.points))continue;flyPos.push(x,.95+rand()*2.4,z);flyData.push(rand(),.7+rand()*.6);}
 const flyGeo=new THREE.BufferGeometry();flyGeo.setAttribute('position',new THREE.Float32BufferAttribute(flyPos,3));flyGeo.setAttribute('aData',new THREE.Float32BufferAttribute(flyData,2));
 const flies=new THREE.Points(flyGeo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime,uNight,uPx},
  vertexShader:'attribute vec2 aData; uniform float uTime,uNight,uPx; varying float vB; void main(){float t=uTime,p=aData.x*6.2831; vec3 q=position+vec3(sin(t*.31+p*3.)*.7+sin(t*.8+p)*.15,sin(t*.5+p*2.)*.28,cos(t*.27+p*5.)*.7+cos(t*.9+p)*.15); vB=pow(.5+.5*sin(t*(1.1+aData.y)+p*17.),2.)*.85+.15; vB*=uNight; vec4 mv=modelViewMatrix*vec4(q,1.); gl_PointSize=(7.+5.*aData.y)*uPx*clamp(14./-mv.z,.4,1.6); gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying float vB; void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.);gl_FragColor=vec4(vec3(1.0,.9,.52)*1.6*vB*a,1.);}'}));
 flies.frustumCulled=false;group.add(flies);
 // Lamp pools: one merged additive mesh, no real lights.
 const poolGeos=[];for(const p of pieces){if(p.id===5)continue;const g=new THREE.CircleGeometry(2.1,28);g.rotateX(-Math.PI/2);g.translate(p.center[0],.722,p.center[1]);poolGeos.push(g);}
 const poolTex=radial(),poolMat=new THREE.MeshBasicMaterial({map:poolTex,color:'#ffd08c',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,fog:false});
 const pools=new THREE.Mesh(mergeGeometries(poolGeos),poolMat);poolGeos.forEach(g=>g.dispose());pools.renderOrder=3;pools.name='night-lamp-pools';group.add(pools);
 // Lighthouse beam: two additive cones that rotate slowly; the soft rim comes from a view-angle falloff.
 const BEAM=38,cone=new THREE.ConeGeometry(1.7,BEAM,24,1,true);cone.translate(0,-BEAM/2,0);cone.rotateZ(Math.PI/2);
 const beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,uniforms:{uStrength:{value:0},uColor:{value:new THREE.Color('#ffe4ad')}},
  vertexShader:`varying vec3 vN; varying vec3 vV; varying float vAlong; void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);vAlong=position.x/${BEAM.toFixed(1)};gl_Position=projectionMatrix*mv;}`,
  fragmentShader:'uniform float uStrength; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying float vAlong; void main(){float e=pow(abs(dot(normalize(vN),normalize(vV))),1.6);float a=e*pow(1.-clamp(vAlong,0.,1.),2.0)*smoothstep(0.,.05,vAlong)*uStrength;gl_FragColor=vec4(uColor*a,1.);}'});
 const beams=new THREE.Group();beams.position.copy(towerPosition);for(const s of [1,-1]){const b=new THREE.Mesh(cone,beamMat);b.rotation.y=s>0?0:Math.PI;b.frustumCulled=false;b.renderOrder=4;beams.add(b);}group.add(beams);
 function update(dt,time,night,camera){
  const t=reduced.matches?0:time;uTime.value=t;uNight.value=night;group.visible=night>.01;if(!group.visible)return;
  poolMat.opacity=.5*night;beamMat.uniforms.uStrength.value=.1*night;beams.rotation.y=t*.42;
 }
 return {update,audit:()=>({stars:pos.length/3,fireflies:flyData.length/2,lampPools:poolGeos.length,lighthouseBeam:true,nightAmount:uNight.value})};
}
