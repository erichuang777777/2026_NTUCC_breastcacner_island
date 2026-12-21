import * as THREE from 'three';
import {MAP_RATIO,onLand,routeClearance,routes} from './taiwan-layout.js?v=17';

// The narrow southern tip is mostly walking corridor. Low flower fields line the corridors
// (making the trails readable), taller pieces sit in the few open pockets, and a pier with a
// viewing deck extends the walkable land past the tip.
export function createSouthPark({island,material,mesh,ball,box,cylinder,colliders,phonePOV=false}){
 const SOUTH=20.7*MAP_RATIO,lite=phonePOV;
 const ivory=material('south-ivory','#f4ecdc'),timber=material('south-timber','#b08a63'),plank=material('south-plank','#c9a47a'),stone=material('south-stone','#d9cfb9'),
  leaf=material('south-leaf','#6f9a5f'),palmLeaf=material('south-palm','#5f9a63'),bark=material('south-bark','#a48262'),pink=material('south-pink','#e58aa5'),rope=material('south-rope','#6c7a78');
 const glow=[],spinners=[],places=[];let nightAmount=0;
 const lampMat=new THREE.MeshStandardMaterial({color:'#fff3d6',emissive:'#ffcf86',emissiveIntensity:0});glow.push({material:lampMat,strength:2.2});
 const ribbonMat=pink.clone();ribbonMat.emissive.set('#ff9fbd');ribbonMat.emissiveIntensity=0;glow.push({material:ribbonMat,strength:.55});
 const occupied=(x,z,r)=>colliders.some(c=>c.halfX?Math.abs(x-c.x)<c.halfX+r+.12&&Math.abs(z-c.z)<c.halfZ+r+.12:Math.hypot(x-c.x,z-c.z)<c.r+r+.12);
 const margin=(x,z,r)=>Array.from({length:12},(_,i)=>onLand(x+Math.cos(i*Math.PI/6)*r,z+Math.sin(i*Math.PI/6)*r)).every(Boolean);
 const safe=(x,z,r,lane=.3)=>z>SOUTH&&routeClearance(x,z)>lane+r&&!occupied(x,z,r)&&margin(x,z,r+.15);
 let seed=2026;const random=()=>(seed=seed*16807%2147483647)/2147483647;
 const group=new THREE.Group();group.name='south-park';island.add(group);

 // -- Pier and viewing deck past the southern tip --
 const PIER_X=-5.85*MAP_RATIO,PIER_FROM=40.35*MAP_RATIO,PIER_TO=43.2*MAP_RATIO+2.6,DECK=[PIER_X,PIER_TO+1.1],DECK_R=1.25,HALF=.46;
 const pier=new THREE.Group();pier.name='south-pier';group.add(pier);
 box(pier,plank,PIER_X,.64,(PIER_FROM+PIER_TO)/2,HALF*2+.12,.08,PIER_TO-PIER_FROM,.02);
 for(let z=PIER_FROM+.2;z<PIER_TO;z+=.36)box(pier,timber,PIER_X,.685,z,HALF*2+.12,.012,.04,.004);
 for(let z=PIER_FROM+.9;z<=PIER_TO;z+=1.1)for(const s of [-1,1]){
  cylinder(pier,timber,PIER_X+s*(HALF+.02),-.45,z,.06,.07,2.2,10);
  cylinder(pier,timber,PIER_X+s*(HALF+.02),.92,z,.035,.035,.5,8);
 }
 for(const s of [-1,1]){const rail=box(pier,timber,PIER_X+s*(HALF+.02),1.15,(PIER_FROM+.9+PIER_TO)/2,.06,.05,PIER_TO-PIER_FROM-.9,.015);rail.castShadow=false;}
 cylinder(pier,plank,DECK[0],.64,DECK[1],DECK_R+.12,DECK_R+.12,.08,40);
 for(let k=0;k<8;k++){const a=k*Math.PI/4;cylinder(pier,timber,DECK[0]+Math.cos(a)*DECK_R,-.45,DECK[1]+Math.sin(a)*DECK_R,.07,.08,2.2,10);}
 // Railing ring with an opening towards the pier.
 const ringRail=mesh(new THREE.TorusGeometry(DECK_R+.04,.03,6,48,Math.PI*2-.82),timber,pier,DECK[0],1.15,DECK[1]);ringRail.rotation.set(Math.PI/2,0,-Math.PI/2+.41);ringRail.castShadow=false;
 for(let k=0;k<14;k++){const a=-Math.PI/2+.48+k*(Math.PI*2-.96)/13;cylinder(pier,timber,DECK[0]+Math.cos(a)*(DECK_R+.04),.92,DECK[1]+Math.sin(a)*(DECK_R+.04),.03,.03,.5,8);}
 // Ribbon sculpture: our own looped hope ribbon on a limestone plinth.
 cylinder(pier,stone,DECK[0],.8,DECK[1]+.15,.3,.34,.3,24);
 const loop=[[-.32,.96,0],[.18,1.6,0],[.14,2.05,0],[-.14,2.05,0],[-.18,1.6,0],[.32,.96,.06]].map(([x,y,z])=>new THREE.Vector3(DECK[0]+x,y,DECK[1]+.15+z));
 mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop),48,.075,10,false),ribbonMat,pier);
 colliders.push({x:DECK[0],z:DECK[1]+.15,r:.36});
 // Two coin-free viewers look out to sea.
 for(const s of [-1,1]){
  const x=DECK[0]+s*.72,z=DECK[1]+.55;cylinder(pier,rope,x,.9,z,.035,.05,.5,8);
  const head=box(pier,rope,x,1.2,z,.16,.12,.26,.04);head.rotation.y=s*.35;
  for(const d of [-.045,.045])cylinder(pier,ivory,x+d,1.22,z+.15,.035,.035,.05,10).rotation.x=Math.PI/2;
  colliders.push({x,z,r:.12});
 }
 // A lantern at the pier head and a bench facing the sea.
 cylinder(pier,rope,DECK[0]-.9,1.15,DECK[1]-.62,.025,.035,1.0,8);ball(pier,lampMat,DECK[0]-.9,1.7,DECK[1]-.62,.09,.12,.09);colliders.push({x:DECK[0]-.9,z:DECK[1]-.62,r:.08});
 box(pier,timber,DECK[0]+.62,.9,DECK[1]-.45,.7,.06,.25,.02);box(pier,timber,DECK[0]+.62,1.05,DECK[1]-.55,.7,.24,.04,.02);colliders.push({x:DECK[0]+.62,z:DECK[1]-.45,r:.32});
 function walkable(x,z){return (Math.abs(x-PIER_X)<HALF-.06&&z>PIER_FROM-.6&&z<PIER_TO+.3)||Math.hypot(x-DECK[0],z-DECK[1])<DECK_R-.18;}
 places.push({name:'南端觀景台',point:[PIER_X,PIER_FROM-.5]});// the map ends at the coast, so mark the pier entrance

 // Sign at the pier entrance.
 const sign=(()=>{const c=document.createElement('canvas');c.width=512;c.height=160;const g=c.getContext('2d');g.fillStyle='#3f6466';g.fillRect(0,0,512,160);g.fillStyle='#fff4db';g.textAlign='center';g.font='600 54px sans-serif';g.fillText('南端觀景台',256,72);g.font='26px sans-serif';g.fillStyle='#d5e7dc';g.fillText('走到海上，看看希望的海',256,122);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.75,emissiveMap:t,emissive:'#ffffff',emissiveIntensity:.08});})();
 const sx=PIER_X-.95,sz=PIER_FROM-.1;
 for(const d of [-.36,.36])cylinder(group,timber,sx+d,.95,sz,.03,.03,.5,8);
 box(group,timber,sx,1.27,sz,.86,.3,.05,.02);const face=mesh(new THREE.PlaneGeometry(.8,.25),sign,group,sx,1.27,sz-.03);face.rotation.y=Math.PI;face.castShadow=false;glow.push({material:sign,strength:.35});
 colliders.push({x:sx,z:sz,r:.3});

 // -- Windmills in the open pockets of the south: a breezy, own-design landmark --
 const blade=new THREE.Shape();blade.moveTo(0,.06);blade.quadraticCurveTo(.16,.5,.07,1.05);blade.lineTo(-.06,1.05);blade.quadraticCurveTo(-.08,.5,0,.06);
 const bladeGeo=new THREE.ExtrudeGeometry(blade,{depth:.025,bevelEnabled:false});
 const windmills=[];
 for(let k=0;k<400&&windmills.length<(lite?2:3);k++){
  const x=(-19.5+random()*18)*MAP_RATIO,z=SOUTH+.4+random()*6.5;
  if(!safe(x,z,.42,.2)||windmills.some(w=>Math.hypot(w[0]-x,w[1]-z)<3.2))continue;
  const g=new THREE.Group();g.position.set(x,.7,z);g.rotation.y=-.6+random()*1.2;group.add(g);
  cylinder(g,ivory,0,1.05,0,.17,.3,2.1,16);ball(g,pink,0,2.2,0,.22,.2,.22);
  box(g,timber,0,.28,.3,.18,.32,.04,.02);
  const hub=new THREE.Group();hub.position.set(0,2.2,.25);g.add(hub);ball(hub,ivory,0,0,0,.08);
  for(let b=0;b<4;b++){const m=mesh(bladeGeo,b%2?ivory:pink,hub);m.rotation.z=b*Math.PI/2;m.castShadow=true;}
  spinners.push({hub,speed:.7+random()*.5,phase:random()*6});windmills.push([x,z]);colliders.push({x,z,r:.34});
 }
 places.push(...windmills.slice(0,1).map(point=>({name:'希望風車',point})));

 // -- Picnic lawns: blanket, parasol and basket --
 const gingham=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#fff7f2';g.fillRect(0,0,64,64);g.fillStyle='#ef9fb6aa';for(let i=0;i<8;i+=2){g.fillRect(i*8,0,8,64);g.fillRect(0,i*8,64,8);}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;return new THREE.MeshStandardMaterial({map:t,roughness:.95});})();
 let picnics=0;
 for(let k=0;k<400&&picnics<2;k++){
  const x=(-19.5+random()*16.5)*MAP_RATIO,z=SOUTH+.3+random()*6;if(!safe(x,z,.5,.15))continue;
  const g=new THREE.Group();g.position.set(x,.7,z);g.rotation.y=random()*Math.PI;group.add(g);
  const cloth=box(g,gingham,0,.015,0,.9,.02,.7,.01);cloth.castShadow=false;
  box(g,timber,.22,.1,-.12,.22,.16,.15,.03);ball(g,material('south-fruit','#f0a64a'),-.2,.07,.15,.07);ball(g,material('south-fruit','#f0a64a'),-.1,.06,.2,.06);
  cylinder(g,rope,-.3,.55,-.2,.015,.015,1.1,6);
  const top=mesh(new THREE.ConeGeometry(.62,.28,12,1,true),picnics?material('south-parasol-b','#8fc0c2'):pink,g,-.3,1.12,-.2);top.material.side=THREE.DoubleSide;
  colliders.push({x,z,r:.48});picnics++;
 }

 // -- Fruit trees (a small southern orchard) --
 const fruit=material('south-fruit','#f0a64a');let orchard=0;
 for(let k=0;k<500&&orchard<(lite?3:5);k++){
  const x=(-19.5+random()*18)*MAP_RATIO,z=SOUTH+random()*7;if(!safe(x,z,.36,.15))continue;
  const t=new THREE.Group();t.position.set(x,.7,z);t.scale.setScalar(.5+random()*.1);group.add(t);
  cylinder(t,bark,0,.55,0,.1,.15,1.1,10);
  for(const [a,b,c,r] of [[0,1.45,0,.7],[-.45,1.25,.1,.5],[.42,1.3,-.08,.5]])ball(t,leaf,a,b,c,r,r*.85,r);
  for(let f=0;f<6;f++){const a=f*1.1;ball(t,fruit,Math.cos(a)*.6,1.1+(f%3)*.18,Math.sin(a)*.6,.1,.12,.1);}
  colliders.push({x,z,r:.18});orchard++;
 }

 // -- Coconut palms trace the southern shore --
 let palms=0;const palmTrunk=new THREE.CylinderGeometry(.06,.1,1,8);const frond=new THREE.SphereGeometry(1,10,6);
 for(let z=SOUTH+.4;z<42*MAP_RATIO;z+=lite?1.6:1.05)for(const side of [-1,1]){
  // Walk inward from the shore on this side until there is room.
  let x=null;for(let t=0;t<21*MAP_RATIO;t+=.1){const tx=side<0?-21*MAP_RATIO+t:6*MAP_RATIO-t;if(onLand(tx,z)){x=tx-side*.55;break;}}
  if(x===null)continue;x+=(random()-.5)*.25;
  if(!margin(x,z,.25)||routeClearance(x,z)<.4||occupied(x,z,.18))continue;
  const p=new THREE.Group();p.position.set(x,.7,z);p.scale.setScalar(.75+random()*.25);p.rotation.y=random()*6;group.add(p);
  let px=0,py=0;for(let s=0;s<5;s++){const seg=mesh(palmTrunk,bark,p);seg.scale.set(1-s*.1,.36,1-s*.1);seg.position.set(px,py+.18,0);seg.rotation.z=-.08*s;px+=.03*s;py+=.34;}
  for(let f=0;f<7;f++){const a=f*Math.PI*2/7,o=mesh(frond,palmLeaf,p);o.scale.set(.55,.035,.13);o.position.set(px+Math.cos(a)*.42,py+.04,Math.sin(a)*.42);o.rotation.set(0,-a,-.35);}
  for(let c=0;c<3;c++)ball(p,material('south-coconut','#7c5a3c'),px+Math.cos(c*2.1)*.09,py-.06,Math.sin(c*2.1)*.09,.06);
  colliders.push({x,z,r:.14});palms++;
 }

 // -- Path lamps alternate along the southern corridors --
 let lamps=0;
 for(const route of routes){let since=99,side=1;
  for(let i=1;i<route.length;i++){
   const [x0,z0]=route[i-1],[x1,z1]=route[i];since+=Math.hypot(x1-x0,z1-z0);if(z1<SOUTH+.3||since<(lite?3.4:2.3))continue;
   const len=Math.hypot(x1-x0,z1-z0)||1,x=x1-(z1-z0)/len*.5*side,z=z1+(x1-x0)/len*.5*side;
   if(!margin(x,z,.15)||occupied(x,z,.08))continue;
   cylinder(group,rope,x,1.1,z,.022,.032,.8,8);box(group,rope,x,1.52,z,.13,.04,.13,.01);
   const bulb=ball(group,lampMat,x,1.44,z,.06,.08,.06);bulb.castShadow=false;
   colliders.push({x,z,r:.07});lamps++;since=0;side=-side;
  }
 }

 // -- Flower fields fill the remaining ground and leave the corridors as trails --
 const palette=['#e98aa6','#f6bccb','#fff4ef','#c9a6dd','#f3cf86'].map(c=>new THREE.Color(c));
 const cells=[],step=lite?.42:.3;
 for(let z=SOUTH+.2;z<42.6*MAP_RATIO;z+=step)for(let x=-21*MAP_RATIO;x<6*MAP_RATIO;x+=step){
  const jx=x+(random()-.5)*step*.7,jz=z+(random()-.5)*step*.7;
  if(!onLand(jx,jz)||!margin(jx,jz,.28)||routeClearance(jx,jz)<.42||occupied(jx,jz,.1)||walkable(jx,jz))continue;
  cells.push([jx,jz]);
 }
 const bushGeo=new THREE.SphereGeometry(1,8,6),headGeo=new THREE.SphereGeometry(1,6,4);
 const bushes=new THREE.InstancedMesh(bushGeo,material('south-bush','#729b62'),cells.length),heads=new THREE.InstancedMesh(headGeo,new THREE.MeshStandardMaterial({roughness:.8}),cells.length*3);
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3(),up=new THREE.Euler();
 cells.forEach(([x,z],i)=>{
  const r=.13+random()*.05;m.compose(p.set(x,.72,z),q.setFromEuler(up.set(0,random()*6,0)),s.set(r,r*.75,r));bushes.setMatrixAt(i,m);
  // Colour bands read as planted rows, with a little mixing at the edges.
  const band=Math.floor(z*.9+Math.sin(x*.8)*1.4),color=palette[((band%5)+5)%5],alt=palette[(((band+(random()<.18?1:0))%5)+5)%5];
  for(let j=0;j<3;j++){const a=j*2.1+random(),d=r*.55;m.compose(p.set(x+Math.cos(a)*d,.72+r*.72,z+Math.sin(a)*d),q.identity(),s.set(.055,.04,.055));heads.setMatrixAt(i*3+j,m);heads.setColorAt(i*3+j,j===2?alt:color);}
 });
 bushes.castShadow=!lite;bushes.receiveShadow=true;heads.receiveShadow=true;group.add(bushes,heads);

 function update(t){for(const w of spinners)w.hub.rotation.z=w.phase+t*w.speed;}
 function setNightAmount(v){nightAmount=Math.max(0,Math.min(1,v));for(const g of glow)g.material.emissiveIntensity=g.strength*nightAmount;}
 return {update,setNightAmount,walkable,places,landmark:{point:[PIER_X,PIER_FROM-1.2],min:.7,max:2.6},
  audit:()=>({flowers:cells.length,windmills:windmills.length,picnics,orchard,palms,lamps,pier:true,nightAmount})};
}
