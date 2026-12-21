import * as THREE from 'three';
import {treePoint,cats,bloomState,bloomGoal} from './hope-exploration.js?v=1';

// Cats share the island's static batches. Their coat, ears and curled tails are visible at ground level.
export function addCats({island,mesh,ball,material}){
 const cream=material('cat-cream','#fff2d8'),ink=material('cat-ink','#382e3a'),rose=material('cat-rose','#ed8291');
 cats.forEach(({point:[x,z],color},i)=>{
  const g=new THREE.Group(),fur=material('cat-'+i,color);island.add(g);
  g.position.set(x,.71,z);g.rotation.y=i%2?.48:-.38;
  ball(g,fur,0,.27,0,.23,.28,.21);
  ball(g,cream,0,.25,.14,.15,.2,.09);
  ball(g,fur,0,.57,.05,.29,.24,.24);
  for(const s of [-1,1]){
   const ear=mesh(new THREE.ConeGeometry(.122,.26,4),fur,g,s*.176,.778,.05);ear.rotation.z=-s*.31;
   mesh(new THREE.ConeGeometry(.069,.15,4),rose,g,s*.176,.77,.108).rotation.z=-s*.31;
   ball(g,cream,s*.09,.515,.26,.088,.064,.038);
   ball(g,ink,s*.123,.606,.267,.032,.044,.021);
   ball(g,cream,s*.117,.622,.286,.011);
   ball(g,cream,s*.116,.066,.137,.098,.066,.114);
  }
  ball(g,rose,0,.542,.304,.032,.022,.018);
  const path=new THREE.CatmullRomCurve3([[0,.12,-.1],[.3,.09,-.18],[.41,.29,-.12],[.34,.4,-.07]].map(p=>new THREE.Vector3(...p)));
  mesh(new THREE.TubeGeometry(path,12,.053,7,false),fur,g);
  ball(g,cream,.34,.4,-.07,.055);
 });
}

export function createTree(scene){
 const root=new THREE.Group();scene.add(root);root.position.set(treePoint[0],.7,treePoint[1]);
 const trunk=new THREE.MeshStandardMaterial({color:'#946548'}),foliage=new THREE.MeshStandardMaterial({color:'#679e76',flatShading:true});
 const bark=new THREE.CylinderGeometry(.145,.31,2.12,10),crown=new THREE.IcosahedronGeometry(1,1);
 function add(geometry,mat,x,y,z){
  const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=true;root.add(m);return m;
 }
 add(bark,trunk,0,1.06,0);
 const flowers=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.1,1),new THREE.MeshStandardMaterial({color:'#ffadc2',emissive:'#8b345e',emissiveIntensity:.45}),120);
 const matrix=new THREE.Matrix4();
 for(let i=0;i<6;i++){
  const a=i*2.4,d=i===5?0:.87,x=Math.cos(a)*d,z=Math.sin(a)*d,y=i===5?3.27:2.35+.24*(i%3);
  const branch=add(bark,trunk,x*.48,1.74,z*.48);
  branch.scale.set(.56,.68,.56);branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,1.15,z).normalize());
  add(crown,foliage,x,y,z).scale.set(1.03,.88,1.03);
  for(let j=0;j<20;j++){
   const u=j*2.4+i,v=(j+.5)/10-1,r=Math.sqrt(1-v*v);
   flowers.setMatrixAt(j*6+i,matrix.makeTranslation(x+r*Math.cos(u),y+.87*v,z+r*Math.sin(u)));
  }
 }
 root.add(flowers);
 let last,level=0;
 function update(count){
  if(count===last)return;
  level=bloomState(count,last).level;last=count;
  const size=.38+.062*level;root.scale.setScalar(size);
  flowers.count=level*12;
  foliage.color.set('#60a479').lerp(new THREE.Color('#ed8fb0'),level/bloomGoal);
 }
 update(0);
 return {update,level:()=>level};
}
