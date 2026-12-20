import * as THREE from 'three';
import {accessorySlots,accessoryColors} from './hope-accessory-catalog.js?v=1';

// Procedural accessories for the big-head v09 cast. Coordinates are in the character's rest pose
// (metres, +z is the face side, head centre about y 1.10, hair radius about .35); each piece is then
// attached to a bone so it follows the shared animations.
const geometries=new Map();
const G=(key,make)=>{if(!geometries.has(key))geometries.set(key,make());return geometries.get(key);};
const dome=r=>G('dome'+r,()=>new THREE.SphereGeometry(r,28,12,0,Math.PI*2,0,Math.PI/2));
const ball=r=>G('ball'+r,()=>new THREE.SphereGeometry(r,16,12));
const ring=(r,t,radial=8,tubular=32,arc=Math.PI*2)=>G(`ring${r}:${t}:${radial}:${tubular}:${arc}`,()=>new THREE.TorusGeometry(r,t,radial,tubular,arc));
const tube=(key,points,r,closed=false)=>G(key,()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed),48,r,6,closed));
const HEAD=new THREE.Vector3(0,1.10,0);
// The hope ribbon outline also used for the chest pin.
const RIBBON=[[-.014,-.027],[.006,.009],[0,.025],[-.006,.009],[.014,-.027]];

function mesh(group,geometry,material,[x=0,y=0,z=0]=[],[rx=0,ry=0,rz=0]=[],scale){
 const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);if(scale)m.scale.set(...scale);m.castShadow=true;group.add(m);return m;
}
function group(parent,[x,y,z],[rx=0,ry=0,rz=0]=[]){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.set(rx,ry,rz);parent.add(g);return g;}
// Faces a decoration outward from the head centre at the given point.
function onHead(parent,point){const g=group(parent,point),dir=new THREE.Vector3(...point).sub(HEAD).normalize();g.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),dir);return g;}
function stick(parent,from,to,radius,material){
 const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),m=mesh(parent,G('stick'+radius,()=>new THREE.CylinderGeometry(radius,radius,1,8)),material);
 m.position.copy(a).lerp(b,.5);m.scale.y=a.distanceTo(b);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());return m;
}

const builders={
 hat:{
  sunhat(o,c){const g=group(o,[0,1.17,-.01],[-.25]);mesh(g,dome(.37),c.straw,[0,0,0],[],[1,.9,1]);mesh(g,G('brim',()=>new THREE.CylinderGeometry(.57,.59,.02,40)),c.straw,[0,.03,0]);mesh(g,ring(.365,.026,8,40),c.accent,[0,.06,0],[Math.PI/2]);},
  beanie(o,c){const g=group(o,[0,1.14,-.01],[-.18]);mesh(g,dome(.375),c.accent,[0,0,0],[],[1,.95,1]);mesh(g,ring(.36,.045,8,36),c.accentDark,[0,.02,0],[Math.PI/2]);mesh(g,ball(.085),c.light,[0,.40,0]);},
  beret(o,c){const g=group(o,[.02,1.36,-.03],[-.12,0,-.22]);mesh(g,ball(.385),c.accent,[0,0,0],[],[1,.27,1]);mesh(g,G('beret-stem',()=>new THREE.CylinderGeometry(.012,.018,.05,8)),c.accentDark,[0,.12,0]);},
  cap(o,c){const g=group(o,[0,1.12,-.01],[-.12]);mesh(g,dome(.372),c.accent,[0,0,0],[],[1,.92,1]);mesh(g,G('visor',()=>new THREE.CylinderGeometry(.23,.23,.022,24,1,false,-Math.PI/2,Math.PI)),c.accentDark,[0,.05,.27],[.12],[1.1,1,1.15]);mesh(g,ball(.03),c.accentDark,[0,.345,0]);},
  bucket(o,c){const g=group(o,[0,1.24,-.01],[-.15]);mesh(g,G('bucket-crown',()=>new THREE.CylinderGeometry(.30,.37,.26,28)),c.accent,[0,.13,0]);mesh(g,G('bucket-brim',()=>new THREE.CylinderGeometry(.37,.51,.07,32,1,true)),c.accentDark,[0,-.01,0]);mesh(g,ring(.355,.012,6,32),c.light,[0,.03,0],[Math.PI/2]);}
 },
 glasses:{
  round(o,c){glasses(o,c,ring(.082,.011,8,28),c.frame);},
  square(o,c){glasses(o,c,ring(.098,.011,6,4),c.frame,[0,0,Math.PI/4],[1,.78,1]);},
  sun(o,c){glasses(o,c,ring(.082,.012,8,28),c.dark,undefined,undefined,G('lens',()=>new THREE.CircleGeometry(.08,24)));}
 },
 hairpiece:{
  flower(o,c){const g=onHead(o,[.25,1.34,.17]);for(let i=0;i<5;i++){const a=i/5*Math.PI*2;mesh(g,ball(.034),c.accent,[Math.cos(a)*.042,Math.sin(a)*.042,0],[],[1,1,.45]);}mesh(g,ball(.026),c.yellow,[0,0,.012]);},
  bow(o,c){const g=onHead(o,[.21,1.39,.14]);for(const s of [-1,1])mesh(g,G('bow-loop',()=>new THREE.ConeGeometry(.055,.1,12)),c.accent,[s*.052,0,0],[0,0,s*Math.PI/2],[1,1,.5]);mesh(g,ball(.028),c.accentDark);},
  band(o,c){mesh(group(o,[0,1.10,.02],[.35]),ring(.36,.022,8,40,Math.PI),c.accent);}
 },
 neck:{
  scarf(o,c){mesh(o,ring(.17,.062,10,28),c.accent,[0,.80,-.01],[Math.PI/2],[1.05,1,.95]);mesh(o,G('scarf-tail',()=>new THREE.CapsuleGeometry(.045,.15,4,10)),c.accentDark,[.09,.67,.15],[.18,0,.15],[1,1,.55]);},
  necklace(o,c){mesh(o,ring(.16,.007,6,40),c.gold,[0,.79,-.01],[Math.PI/2+.45]);mesh(o,ball(.024),c.ribbon,[0,.70,.155]);},
  bowtie(o,c){for(const s of [-1,1])mesh(o,G('tie-wing',()=>new THREE.ConeGeometry(.045,.075,10)),c.accent,[s*.042,.745,.15],[0,0,s*Math.PI/2],[1,1,.5]);mesh(o,ball(.02),c.accentDark,[0,.745,.158]);}
 },
 bag:{
  crossbody(o,c){mesh(o,tube('crossbody-strap',[[.17,.82,0],[.10,.70,.158],[-.08,.55,.163],[-.2,.46,.07],[-.21,.47,-.07],[-.08,.56,-.205],[.10,.72,-.19]],.011,true),c.accentDark);mesh(o,G('pouch',()=>new THREE.BoxGeometry(.15,.12,.05)),c.accent,[-.14,.45,.165]);mesh(o,G('flap',()=>new THREE.BoxGeometry(.152,.05,.054)),c.accentDark,[-.14,.49,.167]);},
  backpack(o,c){mesh(o,G('pack',()=>new THREE.CapsuleGeometry(.12,.12,4,12)),c.accent,[0,.60,-.26],[0,0,Math.PI/2],[1.05,1.25,.55]);mesh(o,G('pack-pocket',()=>new THREE.BoxGeometry(.18,.1,.04)),c.accentDark,[0,.53,-.33]);for(const s of [-1,1])mesh(o,tube('pack-strap'+s,[[s*.1,.46,-.19],[s*.13,.70,-.17],[s*.12,.82,-.04],[s*.11,.72,.14],[s*.1,.56,.15]],.012),c.accentDark);}
 },
 held:{
  bouquet(o,c){const g=group(o,[.20,.33,.08]);g.scale.setScalar(1.7);mesh(g,G('wrap',()=>new THREE.ConeGeometry(.055,.17,12,1,true)),c.paper,[0,-.01,0],[Math.PI]);for(const [x,y,z,k] of [[0,.09,0,'accent'],[.03,.08,.025,'ribbon'],[-.03,.08,.02,'yellow'],[.02,.10,-.025,'light'],[-.02,.10,-.02,'accent']])mesh(g,ball(.03),c[k],[x,y,z]);mesh(g,ball(.02),c.leaf,[.04,.06,0]);},
  balloon(o,c){mesh(o,ball(.15),c.accent,[.32,1.74,-.05],[],[1,1.18,1]);mesh(o,G('knot',()=>new THREE.ConeGeometry(.025,.04,8)),c.accent,[.32,1.55,-.05]);stick(o,[.21,.36,.04],[.32,1.54,-.05],.004,c.string);},
  parasol(o,c){stick(o,[.21,.30,.05],[.47,1.50,-.08],.009,c.dark);const g=group(o,[.47,1.50,-.08],[0,0,-.21]);mesh(g,G('canopy',()=>new THREE.ConeGeometry(.48,.26,16,1,true)),c.accent,[0,0,0]);mesh(g,ball(.025),c.light,[0,.1,0]);},
  flag(o,c){const g=group(o,[.20,.31,.07]);g.scale.setScalar(1.5);stick(g,[0,0,0],[0,.42,0],.006,c.dark);mesh(g,G('flag',()=>new THREE.BoxGeometry(.17,.115,.006)),c.light,[.09,.35,0]);mesh(g,tube('flag-ribbon',RIBBON.map(([x,y])=>[x*2.2,y*2.2,0]),.006),c.ribbon,[.09,.35,.006]);}
 }
};
function glasses(o,c,lens,material,rotation,scale,fill){
 const g=group(o,[0,1.058,.312]);
 for(const s of [-1,1]){mesh(g,lens,material,[s*.13,0,0],rotation,scale);if(fill)mesh(g,fill,c.lens,[s*.13,0,-.002]);mesh(g,G('temple',()=>new THREE.BoxGeometry(.012,.012,.26)),material,[s*.25,.005,-.12],[0,s*.25,0]);}
 mesh(g,G('bridge',()=>new THREE.CylinderGeometry(.008,.008,.1,6)),material,[0,.012,.005],[0,0,Math.PI/2]);
}
// Which bone each slot rides on; held items that reach far above the head stay on the spine so they do not swing.
const boneFor=(slot,id)=>slot==='hat'||slot==='glasses'||slot==='hairpiece'?'head':slot==='held'&&(id==='bouquet'||id==='flag')?'hand.R':'spine';

// Adds the accessories named in appearance to a cloned character in its rest pose.
// Returns what was added and a dispose for the materials (geometries are shared between characters).
export function dressAvatar(model,bones,appearance={},{hairStyle='short'}={}){
 const accent=new THREE.Color(appearance.accent||accessoryColors[0][2]),materials=[];
 const mat=(color,options={})=>{const m=new THREE.MeshStandardMaterial({color,roughness:.62,...options});materials.push(m);return m;};
 const c={accent:mat(accent),accentDark:mat(accent.clone().multiplyScalar(.78)),light:mat('#fffaf0'),straw:mat('#e8cf93',{roughness:.8}),frame:mat('#3a3330',{roughness:.35}),dark:mat('#2b2f36',{roughness:.3}),lens:mat('#3b4a55',{roughness:.15,metalness:.2}),gold:mat('#d8b45a',{roughness:.3,metalness:.5}),ribbon:mat(appearance.ribbon||'#dd7f9b'),yellow:mat('#f6d36b'),leaf:mat('#7fae7a'),paper:mat('#fff5df',{roughness:.85}),string:mat('#f4f1ea')};
 const worn=[];
 for(const slot of accessorySlots){
  const id=appearance[slot.key],build=builders[slot.key]?.[id];
  // Hats sit on hair; a headscarf, surgical cap or mask already covers the head.
  if(!build||(slot.key==='hat'&&!['short','bob','ponytail'].includes(hairStyle)))continue;
  const name=boneFor(slot.key,id),bone=bones[name]||bones[name.replace('.','')];if(!bone)continue;
  const piece=new THREE.Group();piece.name='accessory-'+slot.key+'-'+id;build(piece,c);model.add(piece);model.updateMatrixWorld(true);bone.attach(piece);worn.push(slot.key+':'+id);
 }
 return {worn,dispose:()=>materials.forEach(m=>m.dispose())};
}
