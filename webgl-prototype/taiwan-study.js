import {createTree,addCats} from './hope-grove.js?v=1';
import {createPassport} from './hope-passport.js?v=1';
import {treePoint,cats} from './hope-exploration.js?v=1';
import {showQuizFeedback,labelQuizChoice} from './hope-quiz-feedback.js?v=1';
import * as THREE from 'three';
import {connectResidentFeed} from './hope-resident-feed.js?v=25';
import {DAY_CYCLE_MS,sampleDayCycle,phaseOffset} from './hope-day-cycle.js?v=23';
import {createCelestial} from './hope-celestial.js?v=29';
import {createNightFX} from './hope-night.js?v=3';
import {applySway} from './hope-wind.js?v=1';
import {createPostFX,inverseAces} from './hope-postfx.js?v=1';
import {pieces,joins,mapPoint,seamAt,onLand,bandV,routeClearance,MAP_RATIO,WORLD_SCALE,SHORE_JOIN_RADIUS,insidePolygon} from './taiwan-layout.js?v=17';
import {characterStyles,filmCharacterStyles} from './hope-characters.js?v=22';
import {loadAvatarLibrary,createAvatar} from './hope-avatar.js?v=51';
import {randomAccessories} from './hope-accessory-catalog.js?v=1';
// Everyone on the island is drawn smaller so the same land feels larger and holds a bigger crowd.
const PEOPLE=.72,EYE=.8*PEOPLE;
import {createLandmarkGardens} from './hope-landmark-gardens.js?v=21';
import {buildSights} from './taiwan-sights.js?v=2';
import {createSouthPark} from './hope-south.js?v=4';
import {createTowerGlow,towerLabel} from './hope-tower-glow.js?v=1';
import {buildLandscapes,themes} from './hope-landscapes.js?v=28';
import {createCrowd} from './hope-crowd.js?v=31';
import {createEnvironment} from './hope-environment.js?v=27';
import {createWishSky} from './hope-wishes.js?v=32';
import {educationStations,challengeQuestions} from './hope-education.js?v=17';
import {loadPublishedEducation,readingKey,appendArticle} from './hope-education-live.js?v=21';
educationStations.forEach(s=>s.items=[]);
if(new URLSearchParams(location.search).get('projection')==='1')document.body.dataset.projection='true';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {playSound,showBanner,bindSoundToggle,startAmbience,footstep} from './hope-arrival.js?v=2';
import {createPlay} from './hope-play.js?v=12';

const phonePOV=new URLSearchParams(location.search).get('phone-pov')==='1'&&parent!==window;
if(phonePOV)document.body.dataset.phonePov='true';
const scene=new THREE.Scene();scene.background=new THREE.Color('#c8dfdc');scene.fog=new THREE.Fog('#c8dfdc',110,250);
const renderer=new THREE.WebGLRenderer({antialias:!phonePOV});renderer.setPixelRatio(Math.min(devicePixelRatio,phonePOV?1:1.5));renderer.shadowMap.enabled=!phonePOV;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;document.body.prepend(renderer.domElement);
const camera=new THREE.PerspectiveCamera(38,1,.1,900);camera.position.set(11,10,16);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.5,0);controls.enableDamping=true;controls.minDistance=2.5;controls.maxDistance=235;controls.maxPolarAngle=Math.PI*.47;controls.enablePan=true;controls.screenSpacePanning=true;controls.enableZoom=true;controls.touches.ONE=THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;controls.enabled=!phonePOV;
let cameraPanMode=false,cameraPanPointer=null;const cameraPanButton=document.querySelector('#camera-pan');cameraPanButton.onclick=()=>{cameraPanMode=!cameraPanMode;controls.mouseButtons.LEFT=cameraPanMode?null:THREE.MOUSE.ROTATE;cameraPanButton.setAttribute('aria-pressed',String(cameraPanMode));cameraPanButton.textContent=cameraPanMode?'平移中・點此結束':'平移鏡頭';renderer.domElement.style.cursor=cameraPanMode?'grab':'';};renderer.domElement.addEventListener('pointerdown',e=>{if(!cameraPanMode||e.button!==0)return;cameraPanPointer={id:e.pointerId,x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);renderer.domElement.style.cursor='grabbing';e.preventDefault();});renderer.domElement.addEventListener('pointermove',e=>{if(!cameraPanPointer||cameraPanPointer.id!==e.pointerId)return;const dx=e.clientX-cameraPanPointer.x,dy=e.clientY-cameraPanPointer.y;cameraPanPointer.x=e.clientX;cameraPanPointer.y=e.clientY;const scale=2*controls.target.distanceTo(camera.position)*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/renderer.domElement.clientHeight,right=new THREE.Vector3().setFromMatrixColumn(camera.matrix,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrix,1),shift=right.multiplyScalar(-dx*scale).add(up.multiplyScalar(dy*scale));camera.position.add(shift);controls.target.add(shift);e.preventDefault();});function finishCameraPan(e){if(cameraPanPointer&&cameraPanPointer.id===e.pointerId){cameraPanPointer=null;renderer.domElement.style.cursor=cameraPanMode?'grab':'';}}renderer.domElement.addEventListener('pointerup',finishCameraPan);renderer.domElement.addEventListener('pointercancel',finishCameraPan);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
// Image-based ambient light + reflections (skipped for the lightweight phone POV frame).
let envMaterials=[],envFrame=0;
if(!phonePOV){const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment(renderer);room.traverse(o=>{if(o.isMesh&&o.material.side===THREE.BackSide)o.material.color.set('#c9d9f0');});scene.environment=pmrem.fromScene(room,.04).texture;pmrem.dispose();room.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.();});}
function refreshEnvMaterials(){const set=new Set();scene.traverse(o=>{if(!o.material)return;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.isMeshStandardMaterial)set.add(m);});envMaterials=[...set];}
const hemi=new THREE.HemisphereLight('#d4e6ff','#9aa283',phonePOV?1.65:.8);scene.add(hemi);
const sun=new THREE.DirectionalLight('#ffe9c6',2.6);scene.add(sun.target);sun.position.set(-24,38,27);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-39,right:39,top:42,bottom:-42,near:1,far:170});sun.shadow.normalBias=.02;scene.add(sun);
const fill=new THREE.DirectionalLight('#c4dcff',.85);fill.position.set(7,5,-7);scene.add(fill);
const mats={};const material=(key,color,rough=.8)=>mats[key]??(mats[key]=new THREE.MeshStandardMaterial({color,roughness:rough}));
const grass=material('grass','#98ae78'),rock=material('rock','#9c9d8f'),sand=material('sand','#ddc7a4'),wood=material('wood','#a97d59'),leaf=applySway(material('leaf','#7e9a65')),pink=applySway(material('blossom','#e5b0bd'));
function mesh(geo,mat,parent=scene,x=0,y=0,z=0){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const geometryCache=new Map(),cachedGeometry=(key,make)=>geometryCache.get(key)??(geometryCache.set(key,make()),geometryCache.get(key));
function ball(parent,mat,x,y,z,sx,sy=sx,sz=sx){const w=sx<.12?6:sx<.3?9:sx<.6?12:14,h=sx<.12?4:sx<.3?6:sx<.6?8:10,o=mesh(cachedGeometry('ball'+w+'x'+h,()=>new THREE.SphereGeometry(1,w,h)),mat,parent,x,y,z);o.scale.set(sx,sy,sz);return o;}
function box(parent,mat,x,y,z,w,h,d,r=.05){const seg=r<.06?1:2;return mesh(cachedGeometry(['box',w,h,d,seg,r].join('|'),()=>new RoundedBoxGeometry(w,h,d,seg,r)),mat,parent,x,y,z);}
function cylinder(parent,mat,x,y,z,top,bottom,h,n=64){const seg=Math.max(8,Math.min(n,32,Math.round(10+12*Math.max(top,bottom))));return mesh(cachedGeometry(['cyl',top,bottom,h,seg].join('|'),()=>new THREE.CylinderGeometry(top,bottom,h,seg)),mat,parent,x,y,z);}
const island=new THREE.Group();island.name='taiwan-ten-islands';scene.add(island);
const baseY=.7,topY=.7;
const hospitalPoint=[8,-40],hospitalWidth=10.5,hospitalRadius=6.2;
const towerPoint=[.6,-39.4],[towerX,towerZ]=towerPoint;
const directorPoint=[hospitalPoint[0],hospitalPoint[1]+4.6],spawn=[8,-32];
const campusPlaces=[{name:'臺大癌醫中心',point:hospitalPoint},{name:'希望燈塔',point:towerPoint}];
const colliders=[{x:towerX,z:towerZ,r:1.44},
 {x:hospitalPoint[0],z:hospitalPoint[1],r:hospitalRadius,halfX:hospitalWidth/2,halfZ:3.23},
 {x:directorPoint[0],z:directorPoint[1],r:.26}],lamps=[];
const islandLabels=[];
const hospitalNightMaterials=[],hospitalLights=[];let illuminatedHospitalWindows=0;
const islandColors=['#a5b68c','#c2bd98','#9fb9a1','#c7b0b3','#a7b880','#aab8c2','#c3bd8b','#a9bcb0','#bab393','#bdc79b'];
const lawns=[];
function terrain(points,mat,bottom,height,bevel=.035){
 const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,bevelSize:bevel,bevelThickness:.025,bevelSegments:1,steps:1,curveSegments:1});geo.rotateX(-Math.PI/2);
 return mesh(geo,mat,island,0,bottom,0);
}
for(const p of pieces){
 terrain(p.points,rock,-1.6,1.8,.03);// rock reaches the seabed, now visible through shallow water
 terrain(p.points,sand,.20,.36,.045);
 lawns.push(terrain(p.points,material('island-'+p.id,islandColors[p.id-1]),.56,.12,.025));
 // A subdued numbered marker identifies the ten land pieces without naming medical stages.
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff9e8';ctx.beginPath();ctx.arc(64,64,43,0,Math.PI*2);ctx.fill();ctx.fillStyle='#65756b';ctx.font='500 42px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.id).padStart(2,'0'),64,65);
 const label=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthTest:true}));label.position.set(p.center[0],.95,p.center[1]+.65);label.scale.set(1,1,1);scene.add(label);islandLabels.push(label);
}
for(const j of joins){const [x,z]=j.point;cylinder(island,sand,x,.40,z,j.r,j.r+.04,.52,32);cylinder(island,grass,x,.606,z,j.r,j.r,.14,32);}
// Navigation corridors remain reserved, but no path meshes cover the natural terrain.

// Trees sit inside the curved coast; their trunks share the same collision map as walking.
for(const p of pieces)for(let k=0;k<6;k++){
 const v=bandV(p.row,.13+k*.14),u=p.col?seamAt(v)+(1-seamAt(v))*.76:seamAt(v)*.20;
 const [x,z]=mapPoint(u,v);if(!onLand(x,z)||routeClearance(x,z)<.72||colliders.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+.7))continue;
 const tree=new THREE.Group();tree.position.set(x,.7,z);tree.scale.setScalar(.48+(p.id%3)*.06);island.add(tree);
 cylinder(tree,wood,0,.6,0,.10,.15,1.2,10);
 for(const [a,b,c,r] of [[0,1.55,0,.62],[-.42,1.34,.04,.48],[.4,1.45,.06,.48],[.03,1.9,-.05,.41]])ball(tree,p.id%3===0?pink:leaf,a,b,c,r,r*.88,r);
 colliders.push({x,z,r:.17});
}
for(const p of pieces){const [x,z]=p.center;if(colliders.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+.2))continue;const m=new THREE.MeshStandardMaterial({color:'#fff0ba',emissive:'#ffc76e',emissiveIntensity:1});cylinder(island,wood,x,1.0,z,.025,.035,.6,8);box(island,m,x,1.36,z,.13,.18,.13,.02);lamps.push(m);}
const sea=mesh(new THREE.PlaneGeometry(640,640,100,100),material('sea','#60a8b3',.42),scene,0,-.59,0);sea.rotation.x=-Math.PI/2;sea.castShadow=false;

const characterTools={material,ball,box,mesh,cylinder};
const landscape=buildLandscapes({island,material,mesh,box,ball,cylinder,colliders,createCharacter:()=>null,towerX,towerZ});
const environment=createEnvironment({scene,island,sea,mesh,ball,box,cylinder,material,colliders,phonePOV});
const sights=buildSights({island,material,mesh,ball,box,cylinder,colliders});
const nightFX=createNightFX({scene,towerPosition:new THREE.Vector3(towerX,6.2,towerZ),pixelRatio:renderer.getPixelRatio(),phonePOV});
const loading=document.querySelector('#loading'),progress=document.createElement('span'),retry=document.createElement('button');
progress.textContent='正在載入島民與地標…';
retry.textContent='重新載入';retry.hidden=true;retry.onclick=()=>location.reload();
loading.replaceChildren(progress,retry);
const slowLoad=setTimeout(()=>{
 retry.hidden=false;
 if(!progress.dataset.started)progress.textContent='模型仍在下載，網路較慢時可能需要一兩分鐘。';
},15000);
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const [gltf,campus]=await Promise.all([
 loader.loadAsync('assets/poster-lighthouse-tower-v01.glb'),
 loader.loadAsync('assets/ntucc-blender-v07.glb'),
 loadAvatarLibrary({includeFilm:true,onProgress(done,total){
  if(progress.dataset.failed)return;
  progress.dataset.started='true';
  progress.textContent=done===total?'正在準備地標…':`正在載入島民　${done}／${total}`;
 }})
]).catch(error=>{
 progress.dataset.failed='true';progress.textContent='模型載入失敗，請確認網路後重試。';retry.hidden=false;throw error;
}).finally(()=>clearTimeout(slowLoad));
let avatarActivity='idle';
document.querySelector('#avatar-action').onchange=e=>{avatarActivity=e.target.value;setView('person');};
let activeCharacter=0,avatar=createAvatar(0,{}, {scale:PEOPLE}),person=avatar.person;
scene.add(person);person.position.set(spawn[0],.7,spawn[1]);
function changeCharacter(index,moveCamera=true){
 const position=person.position.clone(),heading=person.rotation.y;avatar.dispose();
 activeCharacter=index;avatar=createAvatar(index,{}, {scale:PEOPLE});person=avatar.person;person.position.copy(position);person.rotation.y=heading;scene.add(person);avatar.update(0);
 if(moveCamera)setView('person');
}
const gardens=createLandmarkGardens({scene,island,material,mesh,ball,box,cylinder,colliders,hospitalPoint,towerX,towerZ});
const hopeTree=createTree(scene);
addCats({island,mesh,ball,material});
colliders.push({x:treePoint[0],z:treePoint[1],r:.31});
const south=createSouthPark({island,material,mesh,ball,box,cylinder,colliders,phonePOV});
// Bake one continuous meadow and soft contact shadows across the ten ground meshes.
function shadeLawns(){
 const canvas=document.createElement('canvas'),density=phonePOV?16:32;
 canvas.width=32*density;canvas.height=64*density;
 const ctx=canvas.getContext('2d');
 const w=48*MAP_RATIO,h=2*w;
 ctx.scale(canvas.width/w,canvas.height/h);ctx.translate(w/2,h/2);
 ctx.fillStyle='#fff';ctx.fillRect(-w/2,-h/2,w,h);
 let seed=1729;
 function random(){seed=seed*16807%2147483647;return seed/2147483647;}
 function shade(x,z,w,h,color){
  ctx.save();ctx.translate(x,z);ctx.scale(w,h);
  const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,color);gradient.addColorStop(1,color.slice(0,7)+'00');
  ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 for(let i=0;i<2550*MAP_RATIO**2;i++){
  const x=(random()-.5)*w,z=(random()-.5)*h;
  shade(x,z,.5+random()*1.6,.4+random(),i%2?'#67955c44':'#ffc67740');
  ctx.fillStyle='#52764960';
  for(let j=0;j<9;j++){
   ctx.beginPath();ctx.ellipse(x+random()-.5,z+random()-.5,.025,.065,random()*3,0,Math.PI*2);ctx.fill();
  }
 }
 for(const {x,z,r,halfX,halfZ} of colliders){
  shade(x,z,(halfX??r)*1.45+.34,(halfZ??r)*1.45+.34,'#263933bb');
 }
 const map=new THREE.CanvasTexture(canvas);map.flipY=false;
 for(const {geometry,material} of lawns){
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/w+.5,position.getZ(i)/h+.5);
  material.map=map;
 }
}
shadeLawns();
// Physical footprint uses the same shapes as visible geometry.
function heightAt(x,z){return onLand(x,z)||south.walkable(x,z)?.7:null;}
const directorAvatar=createAvatar(0,{}, {director:true,scale:PEOPLE});directorAvatar.person.position.set(directorPoint[0],.7,directorPoint[1]);directorAvatar.person.rotation.y=.12;scene.add(directorAvatar.person);
let directorGreetingAt=-20;
const directorStrands=[];directorAvatar.person.traverse(o=>{if(o.isMesh&&o.name==='detail_short_silver_groom')directorStrands.push(o);});
function allowed(x,z,y){const h=heightAt(x,z);return h!==null&&Math.abs(h-y)<.14&&!colliders.some(c=>c.halfX?Math.abs(x-c.x)<c.halfX+.24&&Math.abs(z-c.z)<c.halfZ+.24:Math.hypot(x-c.x,z-c.z)<c.r+.24);}
// People have bodies: the player can walk up to a resident, host or the director but not through them
// (stepping away is always allowed, so nobody gets stuck).
const BODY_GAP=.56*PEOPLE/.72;let bodies=[];
function gatherBodies(){bodies=crowd.samples().map(a=>[a.x,a.z]);for(const h of play?.markers().hosts||[])bodies.push(h);bodies.push(directorPoint);}
function bumps(nx,nz){for(const [x,z] of bodies){const d=Math.hypot(nx-x,nz-z);if(d<BODY_GAP&&d<Math.hypot(person.position.x-x,person.position.z-z))return true;}return false;}
function move(dx,dz,dt,face=true){const n=Math.hypot(dx,dz);if(n<.01)return false;dx/=n;dz/=n;gatherBodies();const parts=Math.max(1,Math.ceil(dt*1.6/.04));let moved=false;
 for(let i=0;i<parts;i++){const nx=person.position.x+dx*1.6*dt/parts,nz=person.position.z+dz*1.6*dt/parts;
 if(allowed(nx,person.position.z,person.position.y)&&!bumps(nx,person.position.z)){person.position.x=nx;person.position.y=heightAt(nx,person.position.z);moved=true;}
 if(allowed(person.position.x,nz,person.position.y)&&!bumps(person.position.x,nz)){person.position.z=nz;person.position.y=heightAt(person.position.x,nz);moved=true;}}
 if(moved&&face){const angle=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-person.rotation.y),Math.cos(angle-person.rotation.y));person.rotation.y+=delta*Math.min(1,dt*12);}return moved;
}
let tower,hospital,hospitalHeight=0,wishSky,night=false,view='campus',followedResident=null,lanternPulse=0;const lantern=new THREE.PointLight('#ffc577',0,7,2);lantern.position.set(towerX,6.2,towerZ);scene.add(lantern);

try{
 tower=gltf.scene;tower.name='hope-lighthouse';
 // KHR transmission makes three.js re-render the whole opaque scene into a second target; use plain alpha glass instead.
 tower.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.transmission>0){m.transmission=0;m.transparent=true;m.opacity=Math.min(m.opacity,.38);m.depthWrite=false;m.needsUpdate=true;}});tower.scale.setScalar(1.1);tower.position.set(towerX,topY,towerZ);scene.add(tower);
 const bounds=new THREE.Box3().setFromObject(campus.scene),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),scale=hospitalWidth/Math.max(size.x,size.z);
 hospital=new THREE.Group();hospital.name='ntu-cancer-center';campus.scene.position.set(-center.x,-bounds.min.y,-center.z);hospital.add(campus.scene);hospital.scale.setScalar(scale);hospital.position.set(hospitalPoint[0],.7,hospitalPoint[1]);hospitalHeight=size.y*scale;scene.add(hospital);
 const {signMaterial,overview}=gardens.addIdentity(hospitalHeight);
 hospitalNightMaterials.push({material:signMaterial,strength:1.15});
 islandLabels.push(overview);
 // Reuse a few night materials so window lighting survives static mesh batching.
 const nightVariants=new Map();
 campus.scene.traverse(o=>{
  if(!o.isMesh||Array.isArray(o.material))return;
  const name=o.name,mat=o.material;
  let color=null,strength=0;
  if(name.includes('wing-glass')||name.includes('core-window')){
   const hash=[...name].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
   if(hash%5<3){color='#ffd797';strength=1.4;illuminatedHospitalWindows++;}
  }else if(mat.name.includes('canopy-glass')){color='#ffe0a8';strength=.7;}
  else if(mat.name.endsWith('-sign')||mat.name.endsWith('-identity-mark')){color='#fff0d0';strength=1.8;}
  else if(name.includes('main-curved-tower')){color='#83a7b5';strength=.16;}
  if(!color)return;
  const key=mat.uuid+color+strength;
  if(!nightVariants.has(key)){const copy=mat.clone();copy.emissive.set(color);copy.emissiveIntensity=0;nightVariants.set(key,copy);hospitalNightMaterials.push({material:copy,strength});}
  o.material=nightVariants.get(key);
 });
 for(const [dx,dz,power] of [[-3.15,3.45,9],[1.5,3.15,8]]){const light=new THREE.PointLight('#ffd6a0',0,5,2);light.position.set(hospitalPoint[0]+dx,1.5,hospitalPoint[1]+dz);light.userData.nightIntensity=power;scene.add(light);hospitalLights.push(light);}
 for(const root of [tower,hospital])root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 // The plaza is at ground level; it is not a bridge or a separate scene.
 // The detailed hospital asset includes its own paved arrival plaza.
 document.querySelector('#loading').hidden=true;
}catch(e){document.querySelector('#loading').textContent='模型載入失敗，請重新整理。';throw e;}
// Keep authoring parts separate above; batch static meshes by material for WebGL.
scene.updateMatrixWorld(true);
const batches=new Map(),originals=[],staticTriangles={};
for(const root of [island,tower,hospital])root.traverse(o=>{
 if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material))return;staticTriangles[root.name]=(staticTriangles[root.name]||0)+(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3;
 let g=o.geometry.clone();if(!g.index){const n=g.attributes.position.count,ix=new Uint32Array(n);for(let i=0;i<n;i++)ix[i]=i;g.setIndex(new THREE.BufferAttribute(ix,1));}g.applyMatrix4(o.matrixWorld);
 for(const key of Object.keys(g.attributes))if(!['position','normal','uv'].includes(key))g.deleteAttribute(key);
 if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
 const key=o.material.uuid+':'+o.castShadow+':'+o.receiveShadow,group=batches.get(key)||{material:o.material,cast:o.castShadow,receive:o.receiveShadow,geometries:[]};group.geometries.push(g);batches.set(key,group);originals.push(o);
});
for(const {material:mat,cast,receive,geometries} of batches.values()){const merged=mergeGeometries(geometries);if(!merged)throw new Error('Static mesh merge failed');const batch=mesh(merged,mat);batch.castShadow=cast;batch.receiveShadow=receive;geometries.forEach(g=>g.dispose());}
originals.forEach(o=>o.removeFromParent());
const keys=new Set(),keyName=e=>e.key.length===1?e.key.toLowerCase():e.key;window.addEventListener('keydown',e=>{if(document.querySelector('#passport')?.open||e.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector('#wish-dialog').open||educationDialog.open)return;if(document.querySelector('#island-map').open){if(keyName(e)==='m'){e.preventDefault();play?.handleKey('m');}return;}const key=keyName(e);if(key==='v'&&soloExplorer){e.preventDefault();toggleFirstPerson();return;}if(['e','f','m','t'].includes(key)&&play?.handleKey(key)){e.preventDefault();keys.clear();return;}if(key==='e'&&stationIndexNearPlayer()>=0){e.preventDefault();openEducation(stationIndexNearPlayer());return;}if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','Shift'].includes(key)){if(key!=='Shift')e.preventDefault();keys.add(key);}});window.addEventListener('keyup',e=>keys.delete(keyName(e)));window.addEventListener('blur',()=>keys.clear());
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys.delete(b.dataset.key));}
// V (or the HUD button) switches the walking camera between following behind and the character's own eyes.
function toggleFirstPerson(){
 firstPerson=!firstPerson;moveBasis=null;
 const button=document.querySelector('#pov-toggle');if(button){button.querySelector('span').textContent=firstPerson?'第三人稱':'第一人稱';button.setAttribute('aria-pressed',String(firstPerson));}
 if(firstPerson){cancelCameraTween();if(view!=='person')setView('person',{instant:true});}
 else{const back=new THREE.Vector3(-Math.sin(person.rotation.y)*3.8,2.1,-Math.cos(person.rotation.y)*3.8);controls.target.copy(person.position).add(new THREE.Vector3(0,EYE,0));camera.position.copy(controls.target).add(back);}
}
document.querySelector('#pov-toggle')?.addEventListener('click',toggleFirstPerson);
function characterCameraOffset(){
 const target=person.position.clone().add(new THREE.Vector3(0,EYE,0)),ray=new THREE.Raycaster(),obstacles=scene.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&o!==sea);
 for(const height of [1.3,2.1,2.9])for(const angle of [.15,-.6,.65,-1.2,1.2,Math.PI]){
  const offset=new THREE.Vector3(Math.sin(angle)*3.8,height,Math.cos(angle)*3.8),end=target.clone().add(offset);
  const clear=[.3,1.2].every(y=>{const from=person.position.clone().add(new THREE.Vector3(0,y,0)),direction=end.clone().sub(from),distance=direction.length();ray.set(from,direction.normalize());ray.far=distance;return !ray.intersectObjects(obstacles,false).some(hit=>hit.distance<distance-.15);});
  if(clear){person.rotation.y=angle;return offset;}
 }return new THREE.Vector3(0,3.2,3.4);
}
function overviewOffset(fov){
 const direction=new THREE.Vector3(camera.aspect<.8?.04:.08,1.42,1).normalize(),right=new THREE.Vector3(direction.z,0,-direction.x).normalize(),up=new THREE.Vector3().crossVectors(direction,right),target=new THREE.Vector3(-.4,1,10*MAP_RATIO);
 const tanV=Math.tan(THREE.MathUtils.degToRad(fov/2));let distance=0;
 for(const p of pieces)for(const [x,z] of p.points)for(const y of [0,6.8]){const v=new THREE.Vector3(x,y,z).sub(target),depth=v.dot(direction);distance=Math.max(distance,depth+Math.abs(v.dot(up))/tanV,depth+Math.abs(v.dot(right))/(tanV*camera.aspect));}
 return direction.multiplyScalar(distance*1.32);
}
// Eased camera transitions (position + target + fov). Cancelled by any user interaction; instant on first view, resize and reduced motion.
let cameraTween=null,firstViewDone=false,firstPerson=false,moveBasis=null,orbitHeld=false,orbitReleased=0;const TWEEN_MS=900,tweenEase=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function cancelCameraTween(){if(!cameraTween)return;controls.maxPolarAngle=cameraTween.maxPolar;if(camera.fov!==cameraTween.toFov){camera.fov=cameraTween.toFov;camera.updateProjectionMatrix();}cameraTween=null;}
controls.addEventListener('start',()=>{cancelCameraTween();orbitHeld=true;});controls.addEventListener('end',()=>{orbitHeld=false;orbitReleased=performance.now();});for(const type of ['pointerdown','wheel','touchstart'])renderer.domElement.addEventListener(type,cancelCameraTween,{passive:true});
function moveCamera(toTarget,toOffset,{fov=camera.fov,maxPolar=controls.maxPolarAngle,instant=false,live=null}={}){
 const instantly=instant||!firstViewDone||reducedMotion.matches||phonePOV;
 cameraTween=null;
 if(instantly){controls.maxPolarAngle=maxPolar;controls.target.copy(toTarget);camera.position.copy(toTarget).add(toOffset);if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}controls.update();return;}
 cameraTween={start:performance.now(),fromTarget:controls.target.clone(),fromOffset:camera.position.clone().sub(controls.target),toTarget:toTarget.clone(),toOffset:toOffset.clone(),fromFov:camera.fov,toFov:fov,maxPolar,live};
 controls.maxPolarAngle=Math.max(maxPolar,1.94);
}
const tweenOffset=new THREE.Vector3(),tweenTarget=new THREE.Vector3();
function updateCameraTween(now){
 const t=cameraTween;if(!t)return false;const p=Math.min(1,(now-t.start)/TWEEN_MS),e=tweenEase(p);
 if(t.live)t.live(t.toTarget);
 tweenTarget.lerpVectors(t.fromTarget,t.toTarget,e);
 const lenA=t.fromOffset.length(),lenB=t.toOffset.length();tweenOffset.copy(t.fromOffset).normalize().lerp(t.toOffset.clone().normalize(),e);
 if(tweenOffset.lengthSq()<1e-6)tweenOffset.copy(t.toOffset).normalize();tweenOffset.normalize().multiplyScalar(lenA+(lenB-lenA)*e);
 controls.target.copy(tweenTarget);camera.position.copy(tweenTarget).add(tweenOffset);
 if(t.fromFov!==t.toFov){camera.fov=t.fromFov+(t.toFov-t.fromFov)*e;camera.updateProjectionMatrix();}
 if(p>=1){controls.maxPolarAngle=t.maxPolar;cameraTween=null;}
 return true;
}
function setView(name,{instant=false}={}){const fov=['campus','island'].includes(name)?58:38,maxPolar=name==='sky'?1.94:Math.PI*.47;followedResident=null;document.querySelector('#stop-follow').hidden=true;document.querySelector('#sight').value='';view=name;islandLabels.forEach(label=>label.visible=name==='island');document.querySelector('#zone').value='';document.querySelector('#status').textContent=name==='person'?characterStyles[activeCharacter].name:['campus','hospital'].includes(name)?'臺北・臺大癌醫中心｜希望燈塔':'十座照護小島，沿著相接的岸邊自由探索。';const target=name==='sky'?new THREE.Vector3(0,45,-70):name==='wish'?new THREE.Vector3(0,10,-10):name==='director'?new THREE.Vector3(directorPoint[0],1.65*PEOPLE,directorPoint[1]):name==='person'?person.position.clone().add(new THREE.Vector3(0,EYE,0)):name==='campus'?new THREE.Vector3(hospitalPoint[0],3.6,hospitalPoint[1]):name==='tower'?new THREE.Vector3(towerX,4.0,towerZ):name==='hospital'?new THREE.Vector3(hospitalPoint[0],hospitalHeight*.45+.7,hospitalPoint[1]):new THREE.Vector3(-.4,1,10*MAP_RATIO);const offset=name==='sky'?new THREE.Vector3(16,-38,102):name==='wish'?new THREE.Vector3(20,8,70):name==='director'?new THREE.Vector3(-1.0,1.1,2.5):name==='campus'?new THREE.Vector3(2.8,6,15).multiplyScalar(Math.max(1,1.09/camera.aspect)):name==='person'?characterCameraOffset():name==='tower'?new THREE.Vector3(5,4,11):name==='hospital'?new THREE.Vector3(6,4.5,14).multiplyScalar(Math.max(1,1.18/camera.aspect)):overviewOffset(fov);
 moveCamera(target,offset,{fov,maxPolar,instant,live:name==='person'?t=>t.copy(person.position).add(new THREE.Vector3(0,EYE,0)):null});document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
const zoneSelect=document.querySelector('#zone'),characterSelect=document.querySelector('#character');
for(const [i,theme] of themes.entries()){const option=document.createElement('option');option.value=i;option.textContent=String(i+1).padStart(2,'0')+' '+theme.name;zoneSelect.append(option);}
for(const [i,spec] of characterStyles.entries()){const option=document.createElement('option');option.value=i;option.textContent=spec.name;characterSelect.append(option);}
const educationDialog=document.querySelector('#education-dialog'),educationStationSelect=document.querySelector('#education-station'),educationList=document.querySelector('#education-list'),educationDetail=document.querySelector('#education-detail'),educationProgress=document.querySelector('#education-progress'),educationDone=(()=>{try{return new Set(JSON.parse(localStorage.getItem('hopeIslandEducationDoneV1')||'[]'));}catch{return new Set();}})();
educationStations.forEach((station,i)=>{const o=document.createElement('option');o.value=i;o.textContent=String(i+1).padStart(2,'0')+' '+station.name;educationStationSelect.append(o);});
function stationIndexNearPlayer(){let best=-1,distance=Infinity;landscape.anchors.forEach((a,i)=>{const d=Math.hypot(person.position.x-a.point[0],person.position.z-a.point[1]);if(d<distance){best=i;distance=d;}});return distance<4.4?best:-1;}
let challengeIndex=0;const challengeKey='hopeIslandThreeQuestionChallengeV1',challengeComplete=localStorage.getItem(challengeKey)==='true';
function updateStationProgress(){const station=educationStations[Number(educationStationSelect.value)],read=station.items.filter(item=>educationDone.has(readingKey(station,item))).length;educationProgress.textContent=`已閱讀 ${read}／${station.items.length} 篇文章・自由瀏覽，不計活動闖關進度`;}
function renderEducationList(){const index=Number(educationStationSelect.value),station=educationStations[index];educationDetail.hidden=true;educationList.hidden=false;educationList.replaceChildren();updateStationProgress();if(!station.items.length){const empty=document.createElement('p');empty.textContent='本科目前尚無已發布文章，請稍後再來，或選擇其他科別。';educationList.append(empty);}station.items.forEach((item,i)=>{const button=document.createElement('button'),title=document.createElement('span'),meta=document.createElement('small');button.type='button';title.textContent=item.title;meta.textContent=educationDone.has(readingKey(station,item))?'已閱讀・可再次查看':'閱讀衛教文章';button.append(title,meta);button.onclick=()=>openEducationLesson(index,i);educationList.append(button);});}
function openEducationLesson(index,itemIndex){educationStationSelect.value=String(index);renderEducationList();const station=educationStations[index],item=station.items[itemIndex];educationList.hidden=true;educationDetail.hidden=false;educationDetail.replaceChildren();appendArticle(educationDetail,item);const read=document.createElement('button');read.type='button';read.textContent=educationDone.has(readingKey(station,item))?'已讀，返回清單':'標記已讀並返回清單';read.onclick=()=>{educationDone.add(readingKey(station,item));try{localStorage.setItem('hopeIslandEducationDoneV1',JSON.stringify([...educationDone]));}catch{}renderEducationList();};educationDetail.append(read);}
function renderChallenge(index=challengeIndex){challengeIndex=index;educationList.hidden=true;educationDetail.hidden=false;educationDetail.replaceChildren();const title=document.createElement('h3'),copy=document.createElement('p');if(index>=challengeQuestions.length){try{localStorage.setItem(challengeKey,'true');}catch{}title.textContent='三題全數答對，闖關完成';copy.className='education-copy';copy.textContent='你已完成三題理解闖關。這些題目用來幫助整理討論方向，不代表個人篩檢或治療建議。';const back=document.createElement('button');back.type='button';back.textContent='返回自由瀏覽';back.onclick=renderEducationList;educationDetail.append(title,copy,back);document.querySelector('#challenge-progress').textContent='三題理解闖關：已通關';return;}const question=challengeQuestions[index];title.textContent=`三題理解闖關・第 ${index+1}／${challengeQuestions.length} 題`;copy.className='education-copy';copy.textContent=question.prompt+'（自由練習，不計入活動統計）';const options=document.createElement('div');options.className='quiz-options';const feedback=document.createElement('p');feedback.className='quiz-feedback';feedback.setAttribute('role','status');question.choices.forEach((choice,i)=>{const button=document.createElement('button');button.type='button';labelQuizChoice(button,choice,i);button.onclick=()=>{if(i!==question.answer){showQuizFeedback(feedback,{correct:false,explanation:'這次還沒答對，請再想一想。'},button);return;}showQuizFeedback(feedback,{correct:true,explanation:question.explanation,sources:question.sources},button);options.querySelectorAll('button').forEach(option=>option.disabled=true);const next=document.createElement('button');next.type='button';next.textContent=index+1===challengeQuestions.length?'完成闖關':'前往下一題';next.onclick=()=>renderChallenge(index+1);educationDetail.append(next);};options.append(button);});document.querySelector('#challenge-progress').textContent=challengeComplete?'三題理解闖關：已通關，可重新作答':`三題理解闖關：第 ${index+1}／${challengeQuestions.length} 題・三題都答對才通關`;educationDetail.append(title,copy,options,feedback);}
async function openEducation(index=stationIndexNearPlayer()){if(index<0)index=Number(zoneSelect.value||0);educationStationSelect.value=String(index);educationDetail.hidden=true;educationList.hidden=false;educationList.textContent='正在載入已發布文章…';if(!educationDialog.open)educationDialog.showModal();keys.clear();try{await loadPublishedEducation(educationStations);if(educationDialog.open)renderEducationList();}catch(error){educationList.textContent=error.message;}}

educationStationSelect.onchange=renderEducationList;document.querySelector('#quiz-start').textContent=challengeComplete?'重新練習三題':'三題練習';document.querySelector('#quiz-start').onclick=()=>renderChallenge(0);document.querySelector('#education-open').onclick=()=>openEducation(0);document.querySelector('#station-open').onclick=()=>openEducation(Number(zoneSelect.value||Math.max(0,stationIndexNearPlayer())));document.querySelector('#station-enter').onclick=()=>openEducation(stationIndexNearPlayer());document.querySelector('#education-close').onclick=()=>educationDialog.close();
function updateEducationButton(){const index=stationIndexNearPlayer(),button=document.querySelector('#station-enter');button.hidden=index<0;if(index>=0){button.textContent='閱讀本站';button.title='自由瀏覽'+themes[index].name+'衛教內容';document.querySelector('#station-enter').onclick=()=>openEducation(index);document.querySelector('#station-open').textContent=themes[index].name+'清單';}else document.querySelector('#station-open').textContent=zoneSelect.value===''?'全部衛教':'本站衛教';}
const sightSelect=document.querySelector('#sight');
sights.forEach(({name},i)=>sightSelect.add(new Option(name,String(i))));
sightSelect.onchange=()=>{
 if(!sightSelect.value)return setView('island');
 const {name,point:[x,z],height}=sights[Number(sightSelect.value)];
 followedResident=null;document.querySelector('#stop-follow').hidden=true;
 zoneSelect.value='';view='sight';islandLabels.forEach(label=>label.visible=false);
 moveCamera(new THREE.Vector3(x,.7+height*.45,z),new THREE.Vector3(.38,.55,1).multiplyScalar(Math.max(5,height*1.82)),{fov:38});
 document.querySelector('#status').textContent=name;
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));
};
zoneSelect.onchange=()=>{sightSelect.value='';followedResident=null;document.querySelector('#stop-follow').hidden=true;if(zoneSelect.value===''){setView('island');updateEducationButton();return;}const index=Number(zoneSelect.value),anchor=landscape.anchors[index];view='zone';islandLabels.forEach(label=>label.visible=false);moveCamera(new THREE.Vector3(anchor.point[0],.7+anchor.scale*1.2,anchor.point[1]),new THREE.Vector3(3.5,4.4,6).multiplyScalar(Math.max(1,anchor.scale/1.1)));document.querySelector('#status').textContent=themes[index].name+'｜點擊建築或開啟衛教清單';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));updateEducationButton();};
characterSelect.onchange=()=>changeCharacter(Number(characterSelect.value));
educationDialog.addEventListener('close',updateEducationButton);
// Arrival checkpoints: every station has a glowing ground ring and a light column; walking into the ring opens that station.
const stationPoints=await fetch('station-points.json').then(r=>r.json()).catch(()=>null),projectionMode=document.body.dataset.projection==='true',soloExplorer=!phonePOV&&!projectionMode;
const haloTexture=(()=>{const c=document.createElement('canvas');c.width=4;c.height=64;const g=c.getContext('2d'),fade=g.createLinearGradient(0,64,0,0);fade.addColorStop(0,'rgba(255,255,255,.9)');fade.addColorStop(.35,'rgba(255,255,255,.28)');fade.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=fade;g.fillRect(0,0,4,64);return new THREE.CanvasTexture(c);})();
const checkpointMarkers=landscape.anchors.map((a,i)=>{
 const saved=stationPoints?.stations[i],r=saved?.r??1.08*a.scale+1.6,group=new THREE.Group();
 if(saved&&Math.hypot(saved.x-a.point[0],saved.z-a.point[1])>.02)console.warn('station-points.json 與場景站點位置不一致：'+a.name);
 const light=opacity=>new THREE.MeshBasicMaterial({map:haloTexture,color:'#ffd98a',transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
 const ringMaterial=new THREE.MeshBasicMaterial({color:'#ffd98a',transparent:true,opacity:.8,depthWrite:false}),glow=light(.5),beamMaterial=light(phonePOV?.5:.25);
 const ring=new THREE.Mesh(new THREE.RingGeometry(r-.13,r,72).rotateX(-Math.PI/2),ringMaterial),halo=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.9,72,1,true),glow),beam=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,11,12,1,true),beamMaterial);
 if(phonePOV)beam.scale.set(2.2,3,2.2);
 halo.position.y=.45;beam.position.y=5.5+2.2*a.scale;group.add(ring,halo,beam);group.position.set(a.point[0],.76,a.point[1]);scene.add(group);return {r,ringMaterial,glow,beamMaterial,beam};
});
function stationIndexInside(previous=-1){let best=-1,distance=Infinity;landscape.anchors.forEach((a,i)=>{const d=Math.hypot(person.position.x-a.point[0],person.position.z-a.point[1])-checkpointMarkers[i].r-(i===previous?.4:0);if(d<distance){best=i;distance=d;}});return distance<=0?best:-1;}
// The player starts a few steps outside every ring, so the first trigger is a deliberate walk.
const playerStart=(()=>{for(let radius=0;radius<=8;radius+=.5)for(let k=0;k<(radius?16:1);k++){const angle=k/16*Math.PI*2,x=spawn[0]+Math.sin(angle)*radius,z=spawn[1]+Math.cos(angle)*radius;if(allowed(x,z,.7)&&landscape.anchors.every((p,i)=>Math.hypot(x-p.point[0],z-p.point[1])>checkpointMarkers[i].r+2.5))return [x,z];}return spawn;})();
person.position.set(playerStart[0],.7,playerStart[1]);
// Explored stations are remembered on this device; the tenth one completes the island.
const visitedStations=new Set((()=>{try{return JSON.parse(localStorage.getItem('hopeVisitedStations'))||[];}catch{return [];}})().filter(i=>Number.isInteger(i)&&i>=0&&i<checkpointMarkers.length));
const passport=phonePOV?null:createPassport({host:soloExplorer?document.querySelector('#play-hud'):null,stations:stationPoints?.stations||themes,sights,visited:visitedStations,onOpen:()=>keys.clear()});
let sharedSteps=0;
function refreshTree(){
 const local=soloExplorer&&!guestProfiles.length;
 const count=local?visitedStations.size:sharedSteps;
 hopeTree.update(count);passport?.progress(count,local);passport?.summary();
}
const arrivalBanner=document.querySelector('#arrival-banner'),dialogBusy=()=>passport?.active()||educationDialog.open||document.querySelector('#wish-dialog').open;
let insideStation=stationIndexInside(),povCheckpoint=-1,arrivalOpen=null;
function arrive(index){
 const first=!visitedStations.has(index),total=checkpointMarkers.length;visitedStations.add(index);try{localStorage.setItem('hopeVisitedStations',JSON.stringify([...visitedStations]));}catch{}
 refreshTree();
 const finished=first&&visitedStations.size===total;if(index===waypoint)waypoint=-1;play?.check();
 showBanner(arrivalBanner,finished?'十站全數探索完成・按 E 閱讀衛教':`抵達站點・已探索 ${visitedStations.size}／${total}・按 E 閱讀衛教`,themes[index].name);playSound(finished?'complete':'arrive');
 document.querySelector('#status').textContent=`抵達 ${themes[index].name}｜已探索 ${visitedStations.size}／${total} 站`;
}
// Leaving a station that was entered on foot returns the camera to the character and points to the next one.
let waypoint=-1;
function nextStation(){if(waypoint>=0)return waypoint;let best=-1,nearest=Infinity;landscape.anchors.forEach((a,i)=>{if(visitedStations.has(i))return;const d=Math.hypot(a.point[0]-person.position.x,a.point[1]-person.position.z);if(d<nearest){nearest=d;best=i;}});return best;}
// Play HUD: a heading-up radar and the next-station objective, as in an open-world game.
const radar=document.querySelector('#radar'),radarContext=radar.getContext('2d'),objective=document.querySelector('#objective'),hudForward=new THREE.Vector3();
const islandOutlines=soloExplorer?await fetch('controller-map.json').then(r=>r.json()).then(d=>d.islands).catch(()=>[]):[];
document.querySelector('#play-hud').hidden=!soloExplorer;
function updateHud(time){
 if(!soloExplorer)return;
 const size=radar.width,c=size/2,range=20,scale=(c-8)/range,g=radarContext,goal=nextStation(),p=person.position;
 camera.getWorldDirection(hudForward);const heading=Math.atan2(hudForward.x,-hudForward.z),cos=Math.cos(heading),sin=Math.sin(heading),turn=(dx,dz)=>[dx*cos+dz*sin,-dx*sin+dz*cos];
 g.clearRect(0,0,size,size);g.save();g.beginPath();g.arc(c,c,c-3,0,Math.PI*2);g.clip();g.fillStyle='#a9d5d8';g.fillRect(0,0,size,size);
 g.translate(c,c);g.rotate(-heading);g.scale(scale,scale);g.translate(-p.x,-p.z);
 g.fillStyle='#e3ebcd';g.strokeStyle='#8fac95';g.lineWidth=.14;for(const outline of islandOutlines){g.beginPath();outline.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill();g.stroke();}
 for(const {point:[x,z]} of cats)if(Math.hypot(x-p.x,z-p.z)<6){g.font='2.3px system-ui';g.fillText('🐾',x-1,z+.7);}
 const marks=play?.markers()||{ribbons:[],vehicles:[]};for(const r of marks.ribbons){g.beginPath();g.arc(r[0],r[1],.42,0,Math.PI*2);g.fillStyle='#ff6f9c';g.fill();}
 for(const h of marks.hosts||[]){g.beginPath();g.arc(h[0],h[1],.38,0,Math.PI*2);g.fillStyle='#fffdf5';g.fill();g.strokeStyle='#d6557f';g.lineWidth=.14;g.stroke();}
 for(const v of marks.vehicles){if(v.riding)continue;g.fillStyle=v.color;g.strokeStyle='#2f4f46';g.lineWidth=.12;g.fillRect(v.p[0]-.45,v.p[1]-.45,.9,.9);g.strokeRect(v.p[0]-.45,v.p[1]-.45,.9,.9);}
 landscape.anchors.forEach((a,i)=>{const isGoal=i===goal;if(isGoal){g.beginPath();g.arc(a.point[0],a.point[1],checkpointMarkers[i].r*(1+.12*Math.sin(time*4)),0,Math.PI*2);g.fillStyle='#e9799f55';g.fill();g.strokeStyle='#d6557f';g.lineWidth=.22;g.stroke();}g.beginPath();g.arc(a.point[0],a.point[1],isGoal?.85:.65,0,Math.PI*2);g.fillStyle=isGoal?'#d6557f':visitedStations.has(i)?'#6fae8b':'#f0b94a';g.fill();g.strokeStyle='#fffdf5';g.lineWidth=.16;g.stroke();});
 g.restore();
 const unit=size/240,rim=c-12*unit,mark=(x,y,draw)=>{g.save();g.translate(c+x,c+y);g.scale(unit,unit);draw();g.restore();};
 if(goal>=0){const a=landscape.anchors[goal],[rx,ry]=turn(a.point[0]-p.x,a.point[1]-p.z),far=Math.hypot(rx,ry)*scale;if(far>rim)mark(rx*scale*rim/far,ry*scale*rim/far,()=>{g.rotate(Math.atan2(rx,-ry));g.beginPath();g.moveTo(0,-8);g.lineTo(6,6);g.lineTo(0,2);g.lineTo(-6,6);g.closePath();g.fillStyle='#d6557f';g.fill();g.strokeStyle='#fffdf5';g.lineWidth=1.5;g.stroke();});}
 const [nx,ny]=turn(0,-1);mark(nx*(c-13*unit),ny*(c-13*unit),()=>{g.fillStyle='#fffdf5';g.beginPath();g.arc(0,0,8,0,Math.PI*2);g.fill();g.fillStyle='#345e4f';g.font='700 10px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('北',0,.5);});
 const [fx,fy]=turn(Math.sin(person.rotation.y),Math.cos(person.rotation.y));mark(0,0,()=>{g.rotate(Math.atan2(fx,-fy));g.beginPath();g.moveTo(0,-9);g.lineTo(6.5,7);g.lineTo(0,3.5);g.lineTo(-6.5,7);g.closePath();g.fillStyle='#345e4f';g.fill();g.strokeStyle='#fffdf5';g.lineWidth=2;g.stroke();});
 g.beginPath();g.arc(c,c,c-3,0,Math.PI*2);g.strokeStyle='#fffdf5';g.lineWidth=4*unit;g.stroke();
 const text=goal<0?'十站全數探索完成':insideStation===goal?`已抵達 ${themes[goal].name}`:`下一站　${themes[goal].name}　${Math.max(1,Math.round(Math.hypot(landscape.anchors[goal].point[0]-p.x,landscape.anchors[goal].point[1]-p.z)-checkpointMarkers[goal].r))} 公尺`;
 if(objective.textContent!==text)objective.textContent=text;
}
function updateCheckpoints(time){
 const index=phonePOV?-1:stationIndexInside(insideStation),pulse=.5+.5*Math.sin(time*2.6);
 const destination=soloExplorer?nextStation():povCheckpoint;
 checkpointMarkers.forEach((m,i)=>{
  const active=i===index,goal=i===destination,seen=soloExplorer&&visitedStations.has(i),dim=povCheckpoint>=0&&!goal;
  m.ringMaterial.color.set(goal?'#ff5f93':active?'#9fe6b8':seen?'#bfe3d0':'#ffd98a');m.glow.color.copy(m.ringMaterial.color);m.beamMaterial.color.copy(m.ringMaterial.color);
  m.ringMaterial.opacity=dim?.22:active||goal?1:(seen?.38:.55)+.3*pulse;m.glow.opacity=dim?.08:active?.75:goal?.22+.14*pulse:(seen?.14:.28)+.2*pulse;m.beam.visible=goal;
 });
 if(index!==insideStation&&index>=0&&soloExplorer&&!dialogBusy())arrive(index);
 if(arrivalOpen&&performance.now()>=arrivalOpen.at){if(arrivalOpen.index===index&&!dialogBusy())openEducation(index);else if(view==='arrival')setView('person');arrivalOpen=null;}
 insideStation=index;
}
let stationPointer=null;renderer.domElement.addEventListener('pointerdown',e=>{if(phonePOV||cameraPanMode){stationPointer=null;return;}stationPointer=[e.clientX,e.clientY];});renderer.domElement.addEventListener('pointerup',e=>{if(cameraPanMode||e.button!==0||!stationPointer||Math.hypot(e.clientX-stationPointer[0],e.clientY-stationPointer[1])>7){stationPointer=null;return;}stationPointer=null;const r=renderer.domElement.getBoundingClientRect(),ndc=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(ndc,camera);const hit=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.7),new THREE.Vector3());const resident=crowd.samples().map(a=>{const p=new THREE.Vector3(a.x,1.15,a.z).project(camera),sx=r.left+(p.x+1)*r.width/2,sy=r.top+(-p.y+1)*r.height/2;return {...a,screenDistance:Math.hypot(e.clientX-sx,e.clientY-sy),depth:p.z};}).filter(a=>a.depth>=-1&&a.depth<=1).sort((a,b)=>a.screenDistance-b.screenDistance).find(a=>a.screenDistance<42);if(resident){followResident(resident);return;}if(!hit)return;let best=-1,distance=Infinity;landscape.anchors.forEach((a,i)=>{const d=Math.hypot(hit.x-a.point[0],hit.z-a.point[1]);if(d<distance){best=i;distance=d;}});if(best>=0&&distance<Math.max(2.4,landscape.anchors[best].scale*2.1)){zoneSelect.value=String(best);zoneSelect.dispatchEvent(new Event('change'));openEducation(best);return;}if(followedResident!==null)setView('island');});
document.querySelector('#stop-follow').onclick=()=>{residentFollowSelect.value='';setView('island');};

bindSoundToggle(document.querySelector('#sound-toggle'));document.querySelector('#reset').onclick=()=>{keys.clear();person.position.set(playerStart[0],.7,playerStart[1]);person.rotation.y=0;setView('island');};
const encodeSky=phonePOV?null:c=>{const x=inverseAces([c.r,c.g,c.b],renderer.toneMappingExposure);c.setRGB(x[0],x[1],x[2]);},celestial=createCelestial(scene,{encode:encodeSky,spriteBoost:phonePOV?{sun:1,moon:1}:{sun:3.2,moon:2.2}}),fogTarget=new THREE.Color(),dayColor=new THREE.Color('#c8dfdc'),nightColor=new THREE.Color('#243f52'),duskColor=new THREE.Color('#cda997');
const moonKey=new THREE.Color('#aabfe6'),moonSky=new THREE.Color('#8fa8e8'),duskSun=new THREE.Color('#ffb98a'),sunOffset=new THREE.Vector3(-24,38,27);
let cycleOffset=0,dayState=sampleDayCycle(Date.now()),lastNight=null;
function updateDaylight(time=Date.now()){
 dayState=sampleDayCycle(time,cycleOffset);night=dayState.night;const d=dayState.daylight,n=1-d;
 if(phonePOV){scene.background.copy(nightColor).lerp(dayColor,d).lerp(duskColor,dayState.twilight*.35);scene.fog.color.copy(scene.background);hemi.intensity=.58+1.07*d;sun.intensity=.2+2.4*d;fill.intensity=.4+.45*d;}
 else{
  // Fog, clear colour and the sky dome horizon share one colour so the horizon has no band.
  renderer.toneMappingExposure=1.12-.12*d;celestial.horizonFor(dayState,fogTarget);scene.fog.color.copy(fogTarget);scene.background.copy(fogTarget);
  // Warm key light, cool sky/fill: shadows pick up the blue sky colour instead of grey.
  hemi.intensity=.5+.12*d;sun.intensity=.2+2.65*d+.3*n*n;fill.intensity=.4-.1*d;sun.color.set('#ffe9c6').lerp(duskSun,dayState.twilight*.55).lerp(moonKey,n*n);hemi.color.set('#d4e6ff').lerp(moonSky,n*.7);
  if(post)post.bloom.threshold=1.0+1.3*d;const env=.2+.1*d;for(const m of envMaterials)m.envMapIntensity=m===sea.material?env*.5:env;
 }
 environment.setLighting({state:dayState,sunDir:celestial.sunDirection(),moonDir:celestial.moonDirection(),horizon:celestial.horizonColor()});
 sunOffset.set(-24*Math.sin(dayState.angle+.7),20+18*Math.abs(dayState.elevation),27);if(phonePOV)sun.position.copy(sunOffset);
 landscape.setNightAmount(n);south.setNightAmount(n);lamps.forEach(m=>m.emissiveIntensity=1+2*n);hospitalNightMaterials.forEach(({material,strength})=>material.emissiveIntensity=strength*n);hospitalLights.forEach(light=>light.intensity=light.userData.nightIntensity*n);
 if(lastNight!==night){lastNight=night;document.body.dataset.night=String(night);document.querySelector('#night').setAttribute('aria-pressed',String(night));document.querySelector('#night').textContent=night?'月夜・自動輪替':'日光・自動輪替';environment.setNight(night);gardens.setNight(night);wishSky?.setNight(night);}
}
// Manual preview changes the phase, then continues the ten-minute cycle.
function setNight(value){cycleOffset=phaseOffset(Date.now(),value);updateDaylight();}
document.querySelector('#night').onclick=()=>setNight(!night);
document.querySelector('#avatar-wave').onclick=()=>{setView('person');avatar.wave();crowd.greet();};
const residentEvents=[];
function logResidentEvent(event){const station=themes[event.station];if(!station||!Number.isInteger(event.resident))return;const verb=event.type==='conversation'?'與身旁島民交流':event.type==='arrived'?'抵達並開始衛教':'結束閱讀，繼續散步',totalMinutes=(8*60+event.simMinute)%1440,hour=Math.floor(totalMinutes/60),minute=totalMinutes%60,row=document.createElement('p');row.textContent=`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}・${crowd.samples().find(a=>a.id===event.resident)?.name||'島民'} ${verb}：${station.name}`;residentEvents.unshift(row.textContent);if(residentEvents.length>8)residentEvents.length=8;const panel=document.querySelector('#resident-log');panel.replaceChildren(...residentEvents.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));}
const crowd=createCrowd({scene,allowed,spawn,stations:landscape.anchors,onStationEvent:logResidentEvent,makeCharacter:(index,appearance={},options={})=>createAvatar(index,options.film||Object.keys(appearance).length?appearance:randomAccessories(), {...options,castShadow:false,scale:PEOPLE}),getPlayer:()=>person.position});
// Open-world layer: guide trail (also on the phone's first-person view), ribbons, scooters, chats, island map and badges.
let stepDistance=0;
const stationTips=await fetch('education-seed.json').then(r=>r.json()).then(d=>d.stations.map(s=>s.items.map(({title,summary})=>({title,summary})))).catch(()=>[]);
const play=createPlay({scene,camera,grid:crowd.grid,crowd,heightAt,stations:landscape.anchors,radii:checkpointMarkers.map(m=>m.r),themes,visited:visitedStations,islandOutlines,
 getPerson:()=>person,getAvatar:()=>avatar,explore:soloExplorer||(phonePOV&&'phone'),tips:stationTips,
 notify:phonePOV?(kind,data)=>parent.postMessage({type:'hope-pov-play',kind,data},location.origin):undefined,
 origin:()=>phonePOV?povPosition:soloExplorer&&['person','arrival'].includes(view)?person.position:null,
 goal:()=>phonePOV?povCheckpoint:soloExplorer?nextStation():-1,getWaypoint:()=>waypoint,setWaypoint:i=>{waypoint=i;},
getStation:()=>soloExplorer?insideStation:-1,openStation:i=>openEducation(i),
 makeHost:(style,look={})=>{
  // Each host keeps the same accessories every visit: the random look is seeded from their own outfit.
  let seed=[...style+JSON.stringify(look)].reduce((h,ch)=>(h*31+ch.charCodeAt(0))%2147483647,7)||1;
  return createAvatar(style,{...randomAccessories(()=>(seed=seed*16807%2147483647)/2147483647),...look},{scale:PEOPLE});
 },peopleScale:PEOPLE,
 landmarks:{director:{point:directorPoint,avatar:directorAvatar},start:{point:playerStart,min:1.6,max:3.2},tower:{point:[towerX,towerZ],min:2.2,max:3.8},hospital:{point:hospitalPoint,min:hospitalRadius+.4,max:hospitalRadius+2.4},south:south.landmark},places:[...campusPlaces,{name:'希望樹',point:treePoint},...sights,...south.places],
 onReward:()=>{lanternPulse=Math.max(lanternPulse,1.6);}});
if(soloExplorer){passport.visit(person.position);startAmbience();}
const liveBoard=document.querySelector('#live-board'),seenProgress=new Map(),STAGES=stationPoints?.checkpoints.length||3;let feedPrimed=false;
function announceProgress(profiles){
 for(const p of profiles){
  const progress=p.completed?STAGES:Math.min(STAGES,p.progress||0),before=seenProgress.get(p.id);seenProgress.set(p.id,progress);
  if(!feedPrimed||before===undefined||progress<=before)continue;
  const name=p.displayName||'島民',text=progress>=STAGES?`${name} 完成${STAGES}關，通關！`:`${name} 完成第 ${progress} 關`;
  if(projectionMode){showBanner(arrivalBanner,'闖關快報',text);playSound(progress>=STAGES?'complete':'pass');}
  else{residentEvents.unshift('闖關快報・'+text);residentEvents.length=Math.min(residentEvents.length,8);document.querySelector('#resident-log').replaceChildren(...residentEvents.map(t=>{const row=document.createElement('p');row.textContent=t;return row;}));}
 }
 feedPrimed=true;
 if(!projectionMode)return;
 const ranked=profiles.map(p=>({name:p.displayName||'島民',progress:seenProgress.get(p.id)||0})).sort((a,b)=>b.progress-a.progress).slice(0,8);
 liveBoard.hidden=!ranked.length;liveBoard.querySelector('ol').replaceChildren(...ranked.map(r=>{const li=document.createElement('li'),name=document.createElement('span'),stars=document.createElement('b');name.textContent=r.name;stars.textContent='●'.repeat(r.progress)+'○'.repeat(STAGES-r.progress);stars.setAttribute('aria-label',`完成 ${r.progress}／${STAGES} 關`);li.append(name,stars);return li;}));
}
let followOptionsSignature='';const residentFollowSelect=document.querySelector('#resident-follow');function updateResidentFollowOptions(){const residents=crowd.samples(),count=residents.length,signature=JSON.stringify(residents.map(a=>[a.id,a.name,a.kind]));if(signature===followOptionsSignature)return;followOptionsSignature=signature;residentFollowSelect.replaceChildren(new Option('選擇島民',''));for(let i=0;i<count;i++)residentFollowSelect.add(new Option((residents[i].name||'島民 '+String(i+1).padStart(2,'0'))+(residents[i].kind==='film'?'・專屬人物':''),String(i)));if(followedResident!==null&&followedResident>=count){followedResident=null;document.querySelector('#stop-follow').hidden=true;view='island';}}function followResident(resident){if(!resident)return;followedResident=resident.id;residentFollowSelect.value=String(resident.id);view='resident';islandLabels.forEach(label=>label.visible=false);document.querySelector('#stop-follow').hidden=false;document.querySelector('#status').textContent='正在跟隨 '+(resident.name||'島民 '+String(resident.id+1).padStart(2,'0'));const target=new THREE.Vector3(resident.x,1.35,resident.z),obstacles=scene.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&o!==sea),ray=new THREE.Raycaster(),candidates=[[5,4.5,7],[-5,4.5,7],[5,4.5,-7],[-5,4.5,-7],[0,5.5,9],[9,5.5,0],[-9,5.5,0]];let offset=new THREE.Vector3(0,6,10);for(const values of candidates){const candidate=new THREE.Vector3(...values),distance=candidate.length();ray.set(target,candidate.clone().normalize());ray.far=distance-.35;if(!ray.intersectObjects(obstacles,false).length){offset=candidate;break;}}moveCamera(target,offset,{live:t=>{const r=crowd.samples().find(a=>a.id===followedResident);if(r)t.set(r.x,1.45,r.z);}});}residentFollowSelect.onchange=()=>{const resident=crowd.samples().find(a=>a.id===Number(residentFollowSelect.value));if(resident)followResident(resident);else if(followedResident!==null)setView('island');};updateResidentFollowOptions();document.querySelector('#population').onchange=()=>applyResidents();
const filmResidents=filmCharacterStyles.map(spec=>({id:'film-'+spec.id,displayName:spec.name.split('・')[0],role:spec.id,kind:'film',appearance:{}}));
let guestProfiles=[],povProfile=null,povPosition=null,povYaw=0,povPitch=0,povPointer=null,povLocated=false;const povTouches=new Map();let povPinchDistance=0;
function applyResidents(){
 // Five unique story characters stay present; the remaining capacity uses the original cast.
 const guests=guestProfiles.filter(p=>!phonePOV||p.id!==povProfile).slice(0,30);crowd.setCount(Math.max(Number(document.querySelector('#population').value),filmResidents.length+guests.length));
 crowd.setGuests([...filmResidents,...guests]);updateResidentFollowOptions();
}
let residentFeed=null;
applyResidents();if(!phonePOV)residentFeed=connectResidentFeed((profiles,count)=>{const changed=sharedSteps!==count||!!guestProfiles.length!==!!profiles.length;guestProfiles=profiles;sharedSteps=count;if(changed||!feedPrimed)refreshTree();applyResidents();announceProgress(profiles);});
const towerGlow=createTowerGlow({scene,base:[towerX,towerZ],topY:6.2,lite:phonePOV});let towerPrimed=false;
// The first count after loading is the baseline; later level-ups (outside replays) are celebrated.
function towerFulfilled(count,{replay}){const r=towerGlow.set(count,{instant:!towerPrimed});if(towerPrimed&&r.raised&&!replay){showBanner(arrivalBanner,'希望之塔更亮了',`第 ${r.level} 級・已實現 ${count} 個願望`);playSound('complete');lanternPulse=Math.max(lanternPulse,2);}towerPrimed=true;}
wishSky=createWishSky({scene,renderer,onFulfilled:towerFulfilled,towerLabel,towerPosition:new THREE.Vector3(towerX,6.2,towerZ),getPlayer:()=>person.position,showNight:()=>{setNight(true);setView('wish');},screenPoint:(x,y,distance)=>{camera.updateMatrixWorld();const p=new THREE.Vector3(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(camera);return camera.position.clone().add(p.sub(camera.position).normalize().multiplyScalar(distance));},setPresentation:value=>{controls.enabled=!value&&!phonePOV;keys.clear();if(value&&!document.querySelector('#hope-drawer')?.hidden)document.querySelector('#hope-menu-toggle')?.click();if(!value)document.querySelector('#hope-menu-toggle')?.focus();},pulse:strength=>{lanternPulse=Math.max(lanternPulse,strength);}});
// Staff replay of the whole wish sky (menu group 願望星空回放; the projection page calls hopeStudy.wishReplay).
for(const [id,record] of [['replay-start',false],['replay-record',true]])document.getElementById(id)?.addEventListener('click',()=>{const source=document.getElementById('replay-source').value;wishSky.replay({seconds:Number(document.getElementById('replay-seconds').value),demo:source==='real'?0:Number(source),record,kind:document.getElementById('replay-kind').value});});
document.getElementById('replay-stop')?.addEventListener('click',()=>wishSky.stopReplay());
document.querySelector('#wish-open').addEventListener('click',()=>keys.clear());
let post=null;if(!phonePOV){try{post=createPostFX({renderer,scene,camera,width:document.documentElement.clientWidth,height:document.documentElement.clientHeight});}catch(error){console.warn('postprocessing unavailable',error);post=null;}}
if(post)renderer.info.autoReset=false;refreshEnvMaterials();
function resize(){const width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);post?.setSize(width,height);if(['island','campus'].includes(view)&&tower)setView(view,{instant:true});}addEventListener('resize',resize);resize();
const initialView=new URLSearchParams(location.search).get('view');
setView(initialView==='island'?'island':'campus');
firstViewDone=true;
if(phonePOV){
 person.visible=false;islandLabels.forEach(label=>label.visible=false);camera.fov=65;camera.near=.08;camera.updateProjectionMatrix();
 addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==parent)return;
  if(event.data?.type==='hope-pov-residents'&&Array.isArray(event.data.profiles)){guestProfiles=event.data.profiles;hopeTree.update(event.data.treeSteps??0);applyResidents();return;}
  if(event.data?.type==='hope-pov-action'&&event.data.action==='t'){play.handleKey('t');return;}
  if(event.data?.type!=='hope-pov-state')return;
  const p=event.data.position;if(!p||![p.x,p.z,p.heading].every(Number.isFinite))return;
  if(povProfile!==event.data.profileId){povProfile=event.data.profileId;povYaw=p.heading;applyResidents();}
  povPosition=p;povCheckpoint=Number.isInteger(event.data.checkpoint)?event.data.checkpoint:-1;
 });
 const pinchDistance=()=>{const [a,b]=[...povTouches.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
 renderer.domElement.addEventListener('pointerdown',e=>{povTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});povPointer={id:e.pointerId,x:e.clientX,y:e.clientY};povPinchDistance=pinchDistance();renderer.domElement.setPointerCapture(e.pointerId);});
 renderer.domElement.addEventListener('pointermove',e=>{
  if(!povTouches.has(e.pointerId))return;povTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(povTouches.size>1){const distance=pinchDistance();if(distance>0&&povPinchDistance>0){camera.fov=THREE.MathUtils.clamp(camera.fov*povPinchDistance/distance,40,85);camera.updateProjectionMatrix();}povPinchDistance=distance;return;}
  if(povPointer?.id!==e.pointerId)return;povYaw-=(e.clientX-povPointer.x)*.006;povPitch=THREE.MathUtils.clamp(povPitch-(e.clientY-povPointer.y)*.005,-.65,.7);povPointer.x=e.clientX;povPointer.y=e.clientY;parent.postMessage({type:'hope-pov-heading',heading:povYaw},location.origin);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(type,e=>{povTouches.delete(e.pointerId);const next=povTouches.entries().next().value;povPointer=next?{id:next[0],...next[1]}:null;povPinchDistance=pinchDistance();});
 parent.postMessage({type:'hope-pov-ready'},location.origin);play.check();
}
function updatePOV(dt){if(!phonePOV||!povPosition)return;
 // The hidden player body follows the phone so chats, ribbons and resident avoidance use the real spot.
 person.position.set(povPosition.x,heightAt(povPosition.x,povPosition.z)??.7,povPosition.z);person.rotation.y=povYaw;
 // Anyone walking through the eye point would fill the whole frame, so hide people closer than arm's length.
 for(const o of scene.children)if(o!==person&&o.name.startsWith('hope-avatar-'))o.visible=Math.hypot(o.position.x-povPosition.x,o.position.z-povPosition.z)>.6;
 const target=new THREE.Vector3(povPosition.x,heightAt(povPosition.x,povPosition.z)+1.35*PEOPLE,povPosition.z);
 camera.position.lerp(target,povLocated?1-Math.exp(-30*dt):1);povLocated=true;
 camera.lookAt(camera.position.x+Math.sin(povYaw)*Math.cos(povPitch),camera.position.y+Math.sin(povPitch),camera.position.z+Math.cos(povYaw)*Math.cos(povPitch));
}
let last=performance.now(),phase=0,frames=0,frameTime=0,fps=0,worldTime=0,lastShadow=0,slowFrames=0,renderQuality=phonePOV?'mobile':'full';
const lockQuality=new URLSearchParams(location.search).get('quality')==='full';
function adjustRenderBudget(){
 if(document.hidden||phonePOV||lockQuality)return;slowFrames=fps<28?slowFrames+1:0;
 if(slowFrames<3)return;degradeRenderQuality();
}
function degradeRenderQuality(){
 // Degrade in steps: ambient occlusion first, then bloom plus resolution/shadow size.
 if(renderQuality==='full'){slowFrames=0;if(post&&post.audit().ao){post.setAO(false);renderQuality='no-ao';return;}renderQuality='no-ao';}
 if(renderQuality!=='no-ao')return;
 renderQuality='balanced';post?.setBloom(false);renderer.setPixelRatio(Math.min(devicePixelRatio,1));post?.setSize(document.documentElement.clientWidth,document.documentElement.clientHeight);sun.shadow.mapSize.set(1024,1024);sun.shadow.map?.dispose();sun.shadow.map=null;renderer.shadowMap.needsUpdate=true;
}
const shadowCenter=new THREE.Vector3(),shadowCam=new THREE.Vector3();let shadowHalf=0;
// Shadow frustum follows what the camera looks at: close cameras get a tight, sharp map, overviews fit the whole archipelago.
function updateShadowRig(){
 const far=['sky','wish'].includes(view),distance=camera.position.distanceTo(controls.target);
 const half=far?64:Math.min(64,Math.max(14,Math.ceil(distance*.8/4)*4));
 if(far)shadowCenter.set(0,.7,0);else{shadowCenter.set(controls.target.x,.7,controls.target.z);shadowCam.set(camera.position.x,.7,camera.position.z);shadowCenter.lerp(shadowCam,half<64?.18:0);if(half>=64)shadowCenter.multiplyScalar(.5);shadowCenter.y=.7;}
 const texel=half*2/sun.shadow.mapSize.x;shadowCenter.x=Math.round(shadowCenter.x/texel)*texel;shadowCenter.z=Math.round(shadowCenter.z/texel)*texel;
 sun.target.position.copy(shadowCenter);sun.position.copy(shadowCenter).add(sunOffset);sun.target.updateMatrixWorld();
 if(half!==shadowHalf){shadowHalf=half;Object.assign(sun.shadow.camera,{left:-half,right:half,top:half,bottom:-half});sun.shadow.camera.updateProjectionMatrix();}
}
function animate(now){requestAnimationFrame(animate);if(document.hidden){last=now;return;}if(phonePOV&&now-last<1000/30)return;const elapsed=(now-last)/1000,dt=Math.max(0,Math.min(elapsed,.1));last=now;frameTime+=elapsed;frames++;if(frameTime>=1){fps=frames/frameTime;adjustRenderBudget();frames=0;frameTime=0;const a=crowd.audit();document.querySelector('#crowd-status').textContent=`${a.count} 位島民・${a.moving} 位移動中`;}
 let x=Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft')),z=Number(keys.has('s')||keys.has('ArrowDown'))-Number(keys.has('w')||keys.has('ArrowUp'));
 if(passport?.active()||document.querySelector('#island-map').open)x=z=0;if((x||z)&&soloExplorer&&['campus','island','sight'].includes(view)&&!cameraTween)setView('person');
 // Third person: the direction keys keep the camera heading they started with, so holding ↓ walks toward
 // the camera while the camera swings round behind; let go and press again, and ↑ is the new way ahead.
 // First person: ←/→ turn, ↑/↓ walk along the gaze.
 const pov=firstPerson&&view==='person',previousPosition=person.position.clone(),pace=dt*(keys.has('Shift')?1.75:1)*(play?.speed()??1);
 if(pov){person.rotation.y-=x*dt*2.2;const ahead=Math.sin(person.rotation.y),side=Math.cos(person.rotation.y);move(-ahead*z,-side*z,pace,false);}
 else{if(!x&&!z)moveBasis=null;else if(!moveBasis){moveBasis=new THREE.Vector3();camera.getWorldDirection(moveBasis);moveBasis.y=0;moveBasis.normalize();}
  const forward=moveBasis||new THREE.Vector3(0,0,-1),right=new THREE.Vector3(-forward.z,0,forward.x);move(right.x*x-forward.x*z,right.z*x-forward.z*z,pace);}
 const stepped=person.position.distanceTo(previousPosition);if(play&&!play.riding&&stepped>0){stepDistance+=stepped;if(stepDistance>(keys.has('Shift')?.8:.62)){stepDistance=0;footstep();}}
 avatar.update(dt,person.position.distanceTo(previousPosition)/Math.max(dt,.001),play?.riding?'ride-'+play.rideType:document.querySelector('#wish-dialog').open?'wish':avatarActivity);if(play?.riding)avatar.model.position.y+=play.lift;
 const tweening=updateCameraTween(now);
 if(view==='person'&&!tweening){const next=person.position.clone().add(new THREE.Vector3(0,EYE,0)),delta=next.clone().sub(controls.target);controls.target.copy(next);camera.position.add(delta);
  // While walking, the camera drifts round behind the character so the road ahead stays in view (not while the player is dragging it).
  const walked=person.position.distanceTo(previousPosition)>.0005;
  if(!pov&&walked&&!orbitHeld&&now-orbitReleased>1200){const off=camera.position.clone().sub(controls.target),reach=Math.hypot(off.x,off.z),from=Math.atan2(off.x,off.z),want=person.rotation.y+Math.PI,turn=Math.atan2(Math.sin(want-from),Math.cos(want-from)),angle=from+turn*(1-Math.exp(-dt*2.4));off.x=Math.sin(angle)*reach;off.z=Math.cos(angle)*reach;camera.position.copy(controls.target).add(off);}
  if(pov){const eye=person.position.clone();eye.y+=(1.02+(play?.riding?play.lift:0))*PEOPLE;const look=new THREE.Vector3(Math.sin(person.rotation.y),0,Math.cos(person.rotation.y));camera.position.copy(eye).addScaledVector(look,.12);controls.target.copy(eye).addScaledVector(look,3).add(new THREE.Vector3(0,-.42,0));}}
 avatar.model.visible=!pov;
 if(view==='resident'&&followedResident!==null&&!tweening){const resident=crowd.samples().find(a=>a.id===followedResident);if(resident){const next=new THREE.Vector3(resident.x,1.45,resident.z),delta=next.clone().sub(controls.target);controls.target.copy(next);camera.position.add(delta);}}
 {const near=camera.position.distanceTo(directorAvatar.person.position)<18;for(const o of directorStrands)o.visible=near;}
 worldTime+=dt;if(worldTime-directorGreetingAt>14){directorAvatar.wave();directorGreetingAt=worldTime;}{const dp=directorAvatar.person,near=Math.hypot(person.position.x-directorPoint[0],person.position.z-directorPoint[1])<2.6,want=near?Math.atan2(person.position.x-directorPoint[0],person.position.z-directorPoint[1]):.12;dp.rotation.y+=Math.atan2(Math.sin(want-dp.rotation.y),Math.cos(want-dp.rotation.y))*Math.min(1,dt*5);}directorAvatar.update(dt);crowd.update(dt,worldTime);updateEducationButton();updateCheckpoints(worldTime);if(soloExplorer&&stepped>0)passport.visit(person.position);updateHud(worldTime);play?.update(dt,worldTime);environment.update(dt,worldTime);gardens.update(dt,worldTime,lanternPulse);south.update(worldTime);wishSky.update(dt);lanternPulse=Math.max(0,lanternPulse-dt*.8);towerGlow.update(dt,1-dayState.daylight);lantern.intensity=(1-dayState.daylight)*8*towerGlow.boost()+lanternPulse*5;lantern.distance=7+Math.min(towerGlow.level,30)*.25;
 updateDaylight();nightFX.update(dt,worldTime,1-dayState.daylight,camera);if(!phonePOV)controls.update();
 // In first person, dragging the view turns the character's head and body.
 if(firstPerson&&view==='person'&&!phonePOV){const gaze=controls.target.clone().sub(camera.position);person.rotation.y=Math.atan2(gaze.x,gaze.z);}updatePOV(dt);celestial.update(dayState,camera);
 if(!phonePOV){updateShadowRig();if(++envFrame%90===0)refreshEnvMaterials();}
 if(now-lastShadow>(phonePOV?(keys.size?50:200):renderQuality==='balanced'?100:0)){renderer.shadowMap.needsUpdate=true;lastShadow=now;}
 if(post){renderer.info.reset();post.render(dt);}else renderer.render(scene,camera);
}
requestAnimationFrame(animate);
window.hopeStudy={wishReplay:options=>wishSky.replay(options),stopWishReplay:()=>wishSky.stopReplay(),staticTriangles,sun,player:()=>person,play:()=>play.audit(),post:()=>post,scene,renderer,camera,controls,audit:()=>({ready:!!tower&&!!hospital,singleScene:true,towerGlow:towerGlow.audit(),south:south.audit(),director:{title:'院長',position:[...directorPoint],model:directorAvatar.audit()},treeLevel:hopeTree.level(),sights,campusPlaces,spawn,worldScale:WORLD_SCALE,areaMultiplier:WORLD_SCALE**2,hospital:{present:!!hospital,position:hospitalPoint,height:hospitalHeight,nightLighting:night,illuminatedWindows:night?illuminatedHospitalWindows:0},crowd:crowd.audit(),education:{stations:educationStations.length,units:educationStations.reduce((n,s)=>n+s.items.length,0),completedReadings:[...educationDone].filter(id=>id.includes(':read:')).length,completedChallenges:[...educationDone].filter(id=>id.endsWith(':quiz')).length,visibleResidentEvents:residentEvents.length},environment:{...environment.audit(),nightFX:nightFX.audit(),carnationBeds:environment.audit().carnationBeds+gardens.audit().carnationBeds,gardens:gardens.audit()},avatar:avatar.audit(),wishes:wishSky.audit(),islands:pieces.length,bridges:0,shoreJoins:joins.length,person:person.position.toArray(),heading:person.rotation.y,view,night,phonePOV,povProfile,residentFeed:residentFeed?.audit()||{transport:'parent'},dayCycle:{periodMs:DAY_CYCLE_MS,...dayState,...celestial.audit()},camera:{fov:camera.fov,position:camera.position.toArray(),target:controls.target.toArray(),distance:camera.position.distanceTo(controls.target),touchZoom:controls.touches.TWO===THREE.TOUCH.DOLLY_PAN},fps:Math.round(fps),renderQuality,pixelRatio:renderer.getPixelRatio(),shadowSize:sun.shadow.mapSize.x,shadowHalfExtent:shadowHalf,postfx:post?post.audit():{composer:false},drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,colliders:colliders.length,checkpoints:{count:checkpointMarkers.length,inside:insideStation,visited:[...visitedStations],povTarget:povCheckpoint,start:playerStart,radii:checkpointMarkers.map(m=>m.r)},departmentLighting:landscape.audit(),landmarks:landscape.anchors,npcModels:landscape.npcModels,character:characterStyles[activeCharacter].id,walkable:allowed(person.position.x,person.position.z,person.position.y)}),move,heightAt,allowed,pieces,joins,onLand,changeCharacter,crowd,wishSky,setNight,setPhase:phase=>{cycleOffset=phase-Date.now()/DAY_CYCLE_MS;updateDaylight();},getAvatar:()=>avatar,degradeRenderQuality,setView:name=>setView(name,{instant:true}),setViewAnimated:setView,makeCharacter:index=>createAvatar(index).person};
