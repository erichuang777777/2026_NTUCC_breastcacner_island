import * as THREE from 'three';
import {MAP_RATIO,onLand,routeClearance} from './taiwan-layout.js?v=17';

export function buildSights({island,material,mesh,ball,box,cylinder,colliders}){
 const porcelain=material('sight-porcelain','#fff4d9'),jade=material('sight-jade','#438c86',.32),
  slate=material('sight-slate','#345563'),gold=material('sight-gold','#efb657'),
  red=material('sight-vermilion','#bb4938'),glass=material('sight-glass','#558699',.3),
  stone=material('sight-stone','#baa792');
 const sights=[];
 function site(name,cx,cz,r,height,passage=false){
  // Find a footprint near the geographic anchor without blocking a path or a station.
  for(let d=0;d<=8;d+=.25)for(let k=0;k<32;k++){
   const a=k*Math.PI/16,x=cx*MAP_RATIO+d*Math.sin(a),z=cz*MAP_RATIO+d*Math.cos(a);
   if(routeClearance(x,z)<.65||colliders.some(c=>Math.hypot(x-c.x,z-c.z)<r+c.r+.3))continue;
   if(!Array.from({length:16},(_,i)=>onLand(x+(r+.2)*Math.sin(i*Math.PI/8),z+(r+.2)*Math.cos(i*Math.PI/8))).every(Boolean))continue;
   const g=new THREE.Group();g.name=name;g.position.set(x,.7,z);island.add(g);
   cylinder(g,stone,0,.055,0,r-.04,r,.11);
   sights.push({name,point:[x,z],height});if(!passage)colliders.push({x,z,r});
   return g;
  }
  throw Error('地標缺少可用腹地：'+name);
 }
 const taipei=site('臺北 101',10,-35,1.26,7.4);
 function tier(g,m,y,top,base,h){
  const o=mesh(new THREE.CylinderGeometry(top,base,h,4),m,g,0,y,0);o.rotation.y=Math.PI/4;
 }
 tier(taipei,slate,.8,.72,1.15,1.45);
 for(let i=0;i<8;i++){
  const y=1.52+i*.59;
  tier(taipei,jade,y+.27,.89,.69,.55);
  tier(taipei,slate,y+.56,.92,.92,.055);
  for(const side of [-1,1])for(const face of [-1,1]){
   const fin=box(taipei,porcelain,side*.55,y+.29,face*.55,.034,.61,.034,.006);
   fin.rotation.z=-side*.23;fin.rotation.x=face*.23;
  }
 }
 for(const side of [-1,1])cylinder(taipei,gold,0,1.46,side*.56,.18,.18,.05).rotation.x=Math.PI/2;
 tier(taipei,slate,6.44,.26,.5,.46);
 cylinder(taipei,gold,0,7,0,.018,.07,.78);
 const gate=site('太魯閣牌樓',14,-16,1.65,2.65,true);
 for(const x of [-1.28,-.72,.72,1.28]){
  box(gate,porcelain,x,.91,0,.17,1.65,.28);
  box(gate,stone,x,.24,0,.26,.4,.36);
  colliders.push({x:x+gate.position.x,z:gate.position.z,r:.16});
 }
 for(const x of [-1,0,1]){
  const y=x?1.55:2,w=x?.75:1.76;
  box(gate,porcelain,x,y-.15,0,w,.4,.32);
  box(gate,red,x,y+.05,0,w,.08,.47);
  for(const side of [-1,1]){
   box(gate,slate,x,y+.19,side*.16,w+.15,.09,.46,.02).rotation.x=side*.56;
   ball(gate,gold,x+side*w/2,y+.34,0,.06);
  }
  box(gate,slate,x,y+.33,0,w+.14,.08,.1);
 }
 const plaque=document.createElement('canvas');plaque.width=512;plaque.height=160;
 const ctx=plaque.getContext('2d');ctx.fillStyle='#96372c';ctx.fillRect(0,0,512,160);
 ctx.fillStyle='#ffe4a3';ctx.textAlign='center';ctx.font='bold 106px sans-serif';ctx.fillText('太 魯 閣',256,118);
 const sign=new THREE.CanvasTexture(plaque);sign.colorSpace=THREE.SRGBColorSpace;
 mesh(new THREE.PlaneGeometry(.93,.285),new THREE.MeshStandardMaterial({map:sign}),gate,0,1.85,.165);

 const pagoda=site('日月潭慈恩塔',-4,-6,1.22,5.25);
 cylinder(pagoda,porcelain,0,.3,0,.82,.95,.45,8);
 for(let i=0;i<9;i++){
  const y=.5+i*.45,r=.66-i*.035;
  cylinder(pagoda,red,0,y+.17,0,r,r,.35,8);
  cylinder(pagoda,gold,0,y+.31,0,r+.23,r+.23,.055,8);
  cylinder(pagoda,slate,0,y+.41,0,r-.03,r+.26,.17,8);
  for(let j=0;j<8;j++){const a=(j+.5)*Math.PI/4;box(pagoda,porcelain,.93*r*Math.sin(a),y+.16,.93*r*Math.cos(a),.085,.2,.035,.012).rotation.y=a;}
 }
 cylinder(pagoda,gold,0,4.9,0,.025,.23,.72,8);
 const kaohsiung=site('高雄 85 大樓',-15,21,1.37,5.6);
 for(const side of [-1,1]){
  box(kaohsiung,glass,side*.68,1.56,0,.7,3,.97);
  for(let i=0;i<12;i++)box(kaohsiung,slate,side*.68,.26+i*.24,0,.74,.055,1,.01);
 }
 box(kaohsiung,jade,0,3.62,0,.94,3.16,1.02);
 for(let i=0;i<13;i++)box(kaohsiung,slate,0,2.2+i*.24,0,.97,.05,1.06,.01);
 for(const x of [-.4,0,.4])box(kaohsiung,porcelain,x,3.65,.54,.035,3.18,.04,.01);
 cylinder(kaohsiung,slate,0,5.43,0,.02,.06,.55);
 const light=site('鵝鑾鼻燈塔',-6,38,1,3.8);
 cylinder(light,porcelain,0,1.37,0,.42,.67,2.55);
 for(const y of [.65,1.35,2.05])box(light,slate,0,y,.67-y*.09,.14,.24,.09);
 cylinder(light,porcelain,0,2.71,0,.7,.52,.22);
 cylinder(light,slate,0,2.85,0,.69,.69,.09);
 cylinder(light,gold,0,3.12,0,.36,.36,.5,12);
 for(let i=0;i<12;i++)cylinder(light,slate,.63*Math.sin(i*Math.PI/6),3, .63*Math.cos(i*Math.PI/6),.018,.018,.29,8);
 mesh(new THREE.TorusGeometry(.63,.023,6,24),slate,light,0,3.15,0).rotation.x=Math.PI/2;
 ball(light,slate,0,3.4,0,.49,.31,.49);
 cylinder(light,slate,0,3.75,0,.01,.05,.27);
 return sights;
}
