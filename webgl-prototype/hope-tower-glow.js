import * as THREE from 'three';

// Every ten fulfilled wishes add one floating lantern around the Tower of Hope and strengthen its light.
export const WISHES_PER_LEVEL=10;
export const towerLevel=n=>Math.floor(Math.max(0,n)/WISHES_PER_LEVEL);
export function towerLabel(n,{short=false}={}){
 const level=towerLevel(n),left=WISHES_PER_LEVEL-Math.max(0,n)%WISHES_PER_LEVEL;
 return short?`希望之塔 第 ${level} 級`:`希望之塔 第 ${level} 級・再 ${left} 個願望實現，就多亮一盞燈`;
}

export function createTowerGlow({scene,base,groundY=.7,topY=6.2,lite=false}){
 const MAX=lite?60:120,group=new THREE.Group();group.name='hope-tower-lanterns';scene.add(group);
 const glowTexture=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,226,160,.6)');r.addColorStop(1,'rgba(255,210,140,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);})();
 const bodies=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshBasicMaterial({color:'#ffffff'}),MAX);bodies.count=0;bodies.frustumCulled=false;group.add(bodies);
 const tones=[new THREE.Color('#ffd27c'),new THREE.Color('#ffb3c8'),new THREE.Color('#fff0c2')];for(let i=0;i<MAX;i++)bodies.setColorAt(i,tones[i%3]);
 const haloPositions=new Float32Array(MAX*3),haloGeometry=new THREE.BufferGeometry();haloGeometry.setAttribute('position',new THREE.BufferAttribute(haloPositions,3));haloGeometry.setDrawRange(0,0);
 const haloMaterial=new THREE.PointsMaterial({map:glowTexture,color:'#ffd9a0',size:1.1,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.3});
 const halos=new THREE.Points(haloGeometry,haloMaterial);halos.frustumCulled=false;group.add(halos);
 const crown=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color:'#ffe0a6',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}));crown.position.set(base[0],topY,base[1]);group.add(crown);
 // Golden-angle spiral: early lanterns gather near the lamp room, later ones fill the lower rings.
 const slots=Array.from({length:MAX},(_,k)=>({angle:k*2.39996,radius:1.75+Math.floor(k/30)*.38+(k%3)*.1,y:topY-.2-((k*.618)%1)*4.3,spin:(Math.floor(k/30)%2?-1:1)*(.10+(k%5)*.012),born:-1}));
 let level=0,shown=0,clock=0;const m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3();
 function set(count,{instant=false}={}){
  const next=towerLevel(count),target=Math.min(MAX,next);
  for(let i=shown;i<target;i++)slots[i].born=instant?-99:clock+(i-shown)*.12;
  shown=target;bodies.count=shown;haloGeometry.setDrawRange(0,shown);
  const raised=next>level;level=next;return {level,raised};
 }
 function boost(){return 1+.07*Math.min(level,40)+.01*Math.max(0,level-40);}
 function update(dt,night){
  clock+=dt;
  for(let i=0;i<shown;i++){
   const o=slots[i],age=clock-o.born,grow=o.born<-50?1:Math.max(0,Math.min(1,age/.8)),pop=grow<1?1+Math.sin(grow*Math.PI)*.6:1;
   const a=o.angle+clock*o.spin,y=o.y+Math.sin(clock*1.2+i)*.07;
   p.set(base[0]+Math.cos(a)*o.radius,y,base[1]+Math.sin(a)*o.radius);
   const sc=grow*pop;m.compose(p,q,s.set(.085*sc,.12*sc,.085*sc));bodies.setMatrixAt(i,m);haloPositions.set([p.x,p.y,p.z],i*3);
  }
  bodies.instanceMatrix.needsUpdate=true;haloGeometry.attributes.position.needsUpdate=true;
  // Past the lantern limit the tower keeps brightening, so thousands of wishes still read as progress.
  const extra=Math.min(1,Math.max(0,level-MAX)/200);
  haloMaterial.opacity=(.22+.6*night)*(1+extra);haloMaterial.size=1.1+extra*.8;
  crown.material.opacity=Math.min(.95,(.06+.018*Math.min(level,40)+.2*extra)*(.4+.6*night));crown.scale.setScalar(level?2+Math.min(level,60)*.09+extra*3:0);
 }
 return {set,update,boost,get level(){return level;},audit:()=>({level,lanterns:shown,max:MAX})};
}
