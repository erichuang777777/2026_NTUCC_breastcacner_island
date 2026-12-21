import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {characterStyles,filmCharacterStyles} from './hope-characters.js?v=22';
import {dressAvatar} from './hope-accessories.js?v=1';

// The director is drawn from the same white-coat doctor model as the film cast, so he shares everyone's
// proportions and face; silver hair and no glasses keep him distinct from 林醫師.
const directorLook={hair:'#cdc9c2'};
// The island cast is the big-head v09-chibi set; ?cast=v07 still shows the previous proportions for comparison.
const CAST=new URLSearchParams(location.search).get('cast')==='v07'?'v07':'v09-chibi';
const templates=new Map(),loads=new Map(),loader=new GLTFLoader();
export function loadAvatarLibrary({includeFilm=false,onProgress}={}){
 const groups=[{styles:characterStyles,version:CAST,kind:'resident'},...(includeFilm?[{styles:filmCharacterStyles,version:CAST+'-film',kind:'film'}]:[])];
 let done=0;const total=groups.reduce((sum,g)=>sum+g.styles.length,0);
 return Promise.all(groups.flatMap(({styles,version,kind})=>styles.map(spec=>{
  const key=kind+':'+spec.id;
  if(!loads.has(key))loads.set(key,loader.loadAsync(`assets/characters/${version}/${spec.id}.glb`).then(gltf=>templates.set(key,gltf)).catch(error=>{loads.delete(key);throw error;}));
  return loads.get(key).then(result=>{onProgress?.(++done,total);return result;});
 })));
}
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=64;shadowCanvas.height=64;
const ctx=shadowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,3,32,32,31);gradient.addColorStop(0,'rgba(25,45,37,.28)');gradient.addColorStop(.5,'rgba(25,45,37,.13)');gradient.addColorStop(1,'rgba(25,45,37,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
const shadowTexture=new THREE.CanvasTexture(shadowCanvas),shadowGeometry=new THREE.PlaneGeometry(.70,.52);shadowGeometry.rotateX(-Math.PI/2);
const shadowMaterial=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false});
const solePosition=new THREE.Vector3(),actorPosition=new THREE.Vector3();

// Procedural poses layered over the authored clips (degrees, in each bone's own frame: -x swings a limb
// forward, +x bends a knee, +z lifts the left arm outward). Riding, sitting, cheering and dancing all reuse
// the shared skeleton, so every cast member and accessory follows along.
const POSE_BONES=['hips','spine','head','upper_arm.L','forearm.L','upper_arm.R','forearm.R','thigh.L','shin.L','thigh.R','shin.R','foot.L','foot.R'];
const poseEuler=new THREE.Euler(),poseQuat=new THREE.Quaternion();
const limbs=(arm,fore,leg,shin,mirror=0)=>({'upper_arm.L':[arm[0],0,arm[1]],'upper_arm.R':[arm[0],0,-arm[1]],'forearm.L':[fore,0,0],'forearm.R':[fore,0,0],'thigh.L':[leg[0],0,leg[1]],'thigh.R':[leg[0]+mirror,0,-leg[1]],'shin.L':[shin,0,0],'shin.R':[shin,0,0]});
const POSES={
 // Seated on the saddle, leaning to the handlebar; the cycle drives two opposite pedal strokes.
 'ride-bike':(t,c,m)=>({...limbs([-72,8],-18,[0,4],0),spine:[16,0,0],head:[-14,0,0],
  'thigh.L':[-42+26*Math.sin(c),0,5],'shin.L':[48-30*Math.cos(c),0,0],'thigh.R':[-42-26*Math.sin(c),0,-5],'shin.R':[48+30*Math.cos(c),0,0],
  hips:[0,0,2*Math.sin(c)*m],y:0,z:-.1}),
 // One foot on the deck; the other kicks back while moving.
 'ride-scooter':(t,c,m)=>({...limbs([-100,6],-12,[-8,3],16),spine:[8,0,0],head:[-8,0,0],
  'thigh.R':[-8+m*(10+26*Math.sin(c)),0,-3],'shin.R':[16+m*(18+18*Math.cos(c)),0,0],y:0,z:-.06}),
 // Seated in the cart with both hands on the steering wheel.
 'ride-cart':(t,c,m)=>({...limbs([-68,-12],-22,[-84,7],80),spine:[-4,0,0],head:[-4,0,0],'forearm.L':[-22,0,-10],'forearm.R':[-22,0,10],y:0,z:.18}),
 // Sitting on the ground, hands propped behind.
 sit:t=>({...limbs([28,18],-6,[-88,10],6),spine:[-8,0,0],head:[6,8*Math.sin(t*.7),0],y:-.31,z:0}),
 // Both arms up with a little hop.
 cheer:t=>{const hop=Math.abs(Math.sin(t*Math.PI*2.2));return {...limbs([-150+12*Math.sin(t*9),48],-14,[-18*hop,4],30*hop),spine:[-6,0,0],head:[-14,0,0],y:.11*hop,z:0};},
 // A cheerful side-step dance.
 dance:t=>{const s=Math.sin(t*5),b=Math.abs(Math.sin(t*5));return {...limbs([-90+50*s,40],-50,[-12*b,6],18*b),'upper_arm.R':[-90-50*s,0,-40],
  hips:[0,16*s,6*s],spine:[4,-10*s,-6*s],head:[0,8*s,6*s],y:.035*b,z:0};},
 // Glance left and right while waiting.
 look:t=>({head:[-4,38*Math.sin(t*1.9)*Math.min(1,t,2.6-t),0],spine:[0,8*Math.sin(t*1.9)*Math.min(1,t,2.6-t),0],y:0,z:0})
};
const FIDGETS=['stretch','nod','look','wave','look','nod'];

export function createAvatar(index=0,appearance={},options={}){
 if(options.director){options={...options,film:true};appearance={...directorLook,...appearance};index=filmCharacterStyles.findIndex(s=>s.id==='doctor');}
 const styles=options.film?filmCharacterStyles:characterStyles,spec=styles[index]||styles[0],template=templates.get((options.film?'film:':'resident:')+spec.id);
 if(!template)throw new Error('角色模型尚未載入：'+spec.id);
 const person=new THREE.Group();person.name='hope-avatar-'+spec.id;const size=options.scale||1;person.scale.setScalar(size);
 const model=clone(template.scene);person.add(model);person.userData.sharedAvatar=true;
 const style=appearance.style||spec.style,headStyle=style==='mask'?'cap':style==='doctor'?'short':style;
 const ownMaterials=new Map(),bones={},visibleParts=[];
 model.traverse(o=>{
  if(o.isBone)bones[o.name]=o;
  // glTF material groups may be exported as child meshes under the named object.
  if(o.name.startsWith('cast_')){const part=o.name.replace(/^cast_/, '').replace(/_\d+$/,'');o.visible=part==='body'||part===headStyle||(part==='mask'&&style==='mask');if(o.visible)visibleParts.push(part);}
  if(!o.isMesh)return;o.castShadow=options.castShadow!==false;o.receiveShadow=false;o.frustumCulled=false;
  const recolor=m=>{
   if(ownMaterials.has(m.uuid))return ownMaterials.get(m.uuid);
   const copy=m.clone(),key=copy.name.replace(/\.\d+$/,'');
   const color=appearance[key]||(key==='headscarf'?(options.film?appearance.hair:appearance.shirt):null);
   if(color)copy.color.set(color);if(options.director&&key==='glasses')copy.visible=false;ownMaterials.set(m.uuid,copy);return copy;
  };
  o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
 });
 const outfit=dressAvatar(model,bones,appearance,{hairStyle:headStyle});
 const shadow=new THREE.Mesh(shadowGeometry,shadowMaterial);shadow.position.y=.012;person.add(shadow);
 const booklet=new THREE.Group();booklet.name='education-booklet';booklet.position.set(0,.70,.25);booklet.rotation.x=.45;model.add(booklet);
 const paperMaterial=new THREE.MeshStandardMaterial({color:'#fff5df',roughness:.85}),coverMaterial=new THREE.MeshStandardMaterial({color:'#71998c',roughness:.85});
 const cover=new THREE.Mesh(new THREE.BoxGeometry(.35,.024,.17),coverMaterial),paper=new THREE.Mesh(new THREE.BoxGeometry(.33,.016,.15),paperMaterial);paper.position.y=.017;booklet.add(cover,paper);booklet.visible=false;
 const mixer=new THREE.AnimationMixer(model),actions={};
 for(const clip of template.animations){const name=clip.name.toLowerCase().split('|').at(-1);if(['idle','walk','wave','read','talk','nod','stretch','wish'].includes(name))actions[name]=mixer.clipAction(clip);}
 if(!actions.idle||!actions.walk)throw new Error('角色缺少共用動作');
 let current='idle',gesture=0,gestureType='wave',elapsed=0,lastSpeed=0;
 actions.idle.play();
 model.updateMatrixWorld(true);
 const soles=['L','R'].map(side=>{
  const bone=bones['foot'+side]||bones['foot.'+side]||model.getObjectByName('foot_'+side);
  if(!bone)return null;
  const marker=new THREE.Object3D();marker.position.copy(bone.worldToLocal(new THREE.Vector3(side==='L'?-.092:.092,0,.04)));bone.add(marker);return marker;
 }).filter(Boolean);
 const eyes=['L','R'].map(s=>bones['eye'+s]||bones['eye.'+s]||model.getObjectByName('eye_'+s)).filter(Boolean);
 const rig={},rest={};
 for(const name of POSE_BONES){const bone=bones[name]||bones[name.replace('.','')];if(bone){rig[name]=bone;rest[name]=bone.quaternion.clone();}}
 // Each avatar fidgets on its own rhythm so a waiting crowd never moves in lockstep.
 let pose=null,poseWeight=0,poseTime=0,cycle=0,idleFor=0,nextFidget=5+(index*7.3)%6,fidgets=0;
 const boneQuat=new THREE.Quaternion();
 function setBone(name,deg,weight){
  const bone=rig[name];if(!bone||!deg)return;
  boneQuat.setFromEuler(poseEuler.set(deg[0]*THREE.MathUtils.DEG2RAD,deg[1]*THREE.MathUtils.DEG2RAD,deg[2]*THREE.MathUtils.DEG2RAD));
  bone.quaternion.slerp(poseQuat.copy(rest[name]).multiply(boneQuat),weight);
 }
 function update(dt,speed=0,activity='idle',phase=0){
  elapsed+=dt;lastSpeed=speed;gesture=Math.max(0,gesture-dt);
  const riding=activity.startsWith('ride-'),moving=!riding&&speed>.025;
  // Ride, sit, cheer and dance are procedural; a gesture (wave, cheer, a fidget) briefly overrides the rest.
  const gesturePose=gesture>0&&POSES[gestureType]?gestureType:null;
  const wanted=riding?activity:moving?null:gesturePose||(POSES[activity]?activity:null);
  if(wanted&&wanted!==pose){pose=wanted;poseTime=0;}
  poseWeight=THREE.MathUtils.clamp(poseWeight+(wanted?dt:-dt)*6,0,1);if(!poseWeight&&!wanted)pose=null;
  poseTime+=dt;
  // Idle fidgets: after a few still seconds, stretch, nod, glance around or wave.
  if(!moving&&!riding&&activity==='idle'&&gesture<=0){idleFor+=dt;if(idleFor>nextFidget){idleFor=0;fidgets++;nextFidget=6+(index*3.7+fidgets*5.3+phase*11)%7;gestureType=FIDGETS[(index+fidgets)%FIDGETS.length];gesture=gestureType==='look'?2.6:2.2;}}
  else idleFor=0;
  const clip=moving?'walk':riding||(pose&&pose!=='look'&&poseWeight>0)?'idle':gesture>0&&actions[gestureType]?gestureType:activity==='reading'?'read':actions[activity]?activity:'idle';
  if(clip!==current&&actions[clip]){actions[current]?.fadeOut(.18);actions[clip].reset().fadeIn(.18).play();current=clip;}
  // The same authored stride and measured movement drive both players and residents.
  actions.walk.timeScale=THREE.MathUtils.clamp(speed/(.64*size),.25,2.8);
  mixer.update(dt);booklet.visible=current==='read';
  // Pedal and kick cycles follow the real ground speed.
  const pace=riding?THREE.MathUtils.clamp(speed/(1.2*size),0,1):0;cycle+=riding?dt*speed/size*3.2:0;
  const shape=pose?POSES[pose](poseTime,cycle,pace):null;
  if(shape)for(const name of POSE_BONES)setBone(name,shape[name],poseWeight);
  // Running leans the body into the stride.
  const lean=moving?THREE.MathUtils.clamp((speed/size-1.1)*9,0,12):0;
  if(lean&&rig.spine)rig.spine.quaternion.multiply(boneQuat.setFromEuler(poseEuler.set(lean*THREE.MathUtils.DEG2RAD,0,0)));
  const blinkTime=(elapsed+phase)%4.7,blink=blinkTime>4.48?Math.max(.07,Math.abs(blinkTime-4.59)/.11):1;
  for(const eye of eyes)eye.scale.y=blink;
  model.position.set(0,0,0);model.updateMatrixWorld(true);person.getWorldPosition(actorPosition);
  let ground=0;if(soles.length){const footY=Math.min(...soles.map(s=>s.getWorldPosition(solePosition).y));ground=THREE.MathUtils.clamp(actorPosition.y-footY,-.2,.2);}
  // Riding, sitting and hopping place the body by the pose instead of planting the feet.
  const placed=shape&&pose!=='look';
  model.position.y=placed?THREE.MathUtils.lerp(ground,shape.y,poseWeight):ground;model.position.z=placed?shape.z*poseWeight:0;
 }
 function wave(){gesture=2.5;gestureType='wave';}
 function cheer(){gesture=1.8;gestureType='cheer';}
 function dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);ownMaterials.forEach(m=>m.dispose());outfit.dispose();paperMaterial.dispose();coverMaterial.dispose();cover.geometry.dispose();paper.geometry.dispose();person.removeFromParent();}
 update(0);
 return {person,model,update,wave,cheer,dispose,audit:()=>({pose:pose&&poseWeight>.5?pose:null,asset:options.director?'blender-film-v07-director':options.film?'blender-film-v07':'blender-cast-v07',kind:options.director?'director':options.film?'film':'resident',role:spec.id,style,visibleParts,accessories:outfit.worn,appearance:{...appearance},action:current,speed:+lastSpeed.toFixed(3),bones:Object.keys(bones).length,footMarkers:soles.length,blinkBones:eyes.length,groundCorrection:model.position.y,animations:Object.keys(actions)})};
}
