import {RANGE} from './hope-sea.js?v=6';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// What lies under the shallow, see-through water: a sandy shelf that deepens away from the coast with
// moving caustic light, and the island's own stylised sea life — coral in the island's pinks, swaying
// seaweed, rocks, starfish and small fish schools. Every kind is one InstancedMesh, so it stays cheap.
// The seabed depth comes from the same shore-distance field the sea surface uses.
export const seabedDepth=sd=>.3+4.4*Math.pow(THREE.MathUtils.smoothstep(sd,0,10),.85);
const DEPTH_GLSL='float bedDepth(float sd){return .3+4.4*pow(smoothstep(0.,10.,sd),.85);}';

export function createUnderwater({scene,seaLook,seaY,time,lite=false}){
 const {distanceAt,coast,coastBox}=seaLook,root=new THREE.Group();root.name='hope-underwater';scene.add(root);
 const uniforms={uCoast:{value:coast},uCoastBox:{value:coastBox},uSeaTime:time,uDay:{value:1},uSeaY:{value:seaY}};
 let seed=20261220;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;

 // Seabed: a grid whose height and normal are read from the shore-distance texture in the vertex shader.
 const bedGeo=new THREE.PlaneGeometry(2*RANGE,2*RANGE,lite?120:200,lite?120:200);bedGeo.rotateX(-Math.PI/2);
 const bedMat=new THREE.MeshLambertMaterial({color:'#ffffff'});
 bedMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  const head=`uniform sampler2D uCoast;uniform vec4 uCoastBox;uniform float uSeaTime,uDay,uSeaY;varying vec3 vBedW;varying float vBedSd;
float bedSd(vec2 xz){return texture2D(uCoast,(xz-uCoastBox.xy)/uCoastBox.z).r*uCoastBox.w;}
${DEPTH_GLSL}
float bedH(vec2 xz){float sd=bedSd(xz);return uSeaY-bedDepth(sd)+.12*sin(xz.x*1.3+xz.y*.7)*smoothstep(.5,3.,sd);}`;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+head)
   .replace('#include <beginnormal_vertex>',`vec2 bxz=(modelMatrix*vec4(position,1.)).xz;float e=.35;
    vec3 objectNormal=normalize(vec3(bedH(bxz-vec2(e,0.))-bedH(bxz+vec2(e,0.)),2.*e,bedH(bxz-vec2(0.,e))-bedH(bxz+vec2(0.,e))));
    #ifdef USE_TANGENT
    vec3 objectTangent=vec3(1.,0.,0.);
    #endif`)
   .replace('#include <begin_vertex>','vec3 transformed=position;transformed.y=bedH(bxz);vBedW=(modelMatrix*vec4(transformed,1.)).xyz;vBedSd=bedSd(bxz);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform float uSeaTime,uDay;varying vec3 vBedW;varying float vBedSd;`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    float bt=smoothstep(0.,7.,vBedSd);vec3 sand=vec3(.93,.86,.68),shelf=vec3(.55,.74,.68),deep=vec3(.16,.36,.45);
    vec3 bed=mix(mix(sand,shelf,smoothstep(.15,.75,bt)),deep,smoothstep(.65,1.,bt));
    float ripple=.5+.5*sin(vBedW.x*3.1+sin(vBedW.z*2.3)*1.4);bed*=.93+.07*ripple;
    diffuseColor.rgb=bed;`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    { vec2 p=vBedW.xz;float t=uSeaTime;
      float c=pow(.5+.5*sin(p.x*2.1+sin(p.y*1.7+t*.8)*1.8+t*.6),5.)*pow(.5+.5*sin(p.y*2.4-sin(p.x*1.9-t*.7)*1.6+t*.4),5.);
      totalEmissiveRadiance+=vec3(.55,.62,.48)*c*uDay*(1.-smoothstep(1.,7.,vBedSd))*.55; }`);
 };
 bedMat.customProgramCacheKey=()=>'hope-seabed-v2';
 const bed=new THREE.Mesh(bedGeo,bedMat);bed.receiveShadow=true;bed.frustumCulled=false;bed.name='seabed';root.add(bed);

 // Find seabed spots between two shore distances.
 function spots(n,min,max){const out=[];for(let tries=0;out.length<n&&tries<n*400;tries++){const x=(rnd()-.5)*84,z=(rnd()-.5)*84,sd=distanceAt(x,z);if(sd>min&&sd<max)out.push({x,z,sd,y:seaY-seabedDepth(sd)});}return out;}
 const dummy=new THREE.Object3D(),color=new THREE.Color();
 function scatter(geometry,material,list,{scale=[.7,1.3],tilt=0,palette=null,sink=0}={}){
  const mesh=new THREE.InstancedMesh(geometry,material,list.length);
  list.forEach((p,i)=>{const s=scale[0]+rnd()*(scale[1]-scale[0]);dummy.position.set(p.x,p.y-sink*s,p.z);dummy.rotation.set((rnd()-.5)*tilt,rnd()*Math.PI*2,(rnd()-.5)*tilt);dummy.scale.setScalar(s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   if(palette){color.set(palette[Math.floor(rnd()*palette.length)]).offsetHSL((rnd()-.5)*.03,0,(rnd()-.5)*.06);mesh.setColorAt(i,color);}});
  mesh.castShadow=false;mesh.receiveShadow=false;root.add(mesh);return mesh;
 }
 const k=lite?.45:1;

 // Branching coral: a few capsules fanning out, each tipped with a soft bulb.
 const branches=[];for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.4,lean=.35+(i%3)*.12,h=.34+(i%3)*.1;const g=new THREE.CapsuleGeometry(.045,h,3,6);g.translate(0,h/2,0);g.rotateZ(lean);g.rotateY(a);branches.push(g);
  const tip=new THREE.SphereGeometry(.07,8,6);tip.translate(0,h+.05,0);tip.rotateZ(lean);tip.rotateY(a);branches.push(tip);}
 const stem=new THREE.CapsuleGeometry(.06,.22,3,6);stem.translate(0,.12,0);branches.push(stem);
 const coralMat=new THREE.MeshLambertMaterial({color:'#ffffff',emissive:'#3a2630'});
 scatter(mergeGeometries(branches),coralMat,spots(Math.round(150*k),.35,6.5),{scale:[1.1,2.1],tilt:.3,palette:['#f27a9b','#e85d86','#f79a6b','#f59ab8','#d36fb0']});
 // Mound coral: a bumpy squashed sphere.
 const mound=new THREE.IcosahedronGeometry(.32,2),mp=mound.attributes.position;for(let i=0;i<mp.count;i++){const v=new THREE.Vector3().fromBufferAttribute(mp,i),n=1+.09*Math.sin(v.x*28)*Math.sin(v.y*26)*Math.sin(v.z*30);mp.setXYZ(i,v.x*n,Math.max(-.05,v.y*.62*n),v.z*n);}mound.computeVertexNormals();
 scatter(mound,coralMat,spots(Math.round(90*k),.3,6.5),{scale:[.9,1.9],palette:['#f7b27a','#f2c75c','#ef8f6f','#b79be8']});
 // Tube sponges: a small cluster of open tubes, readable from any angle.
 const tubes=[];for(const [x,z,h,r] of [[0,0,.55,.085],[.13,.05,.4,.07],[-.08,.12,.34,.065],[.05,-.13,.28,.06]]){const g=new THREE.CylinderGeometry(r,r*1.25,h,10,1,true);g.translate(x,h/2,z);tubes.push(g);
  const rim=new THREE.TorusGeometry(r,.018,5,12);rim.rotateX(Math.PI/2);rim.translate(x,h,z);tubes.push(rim);}
 const tubeMat=new THREE.MeshLambertMaterial({color:'#ffffff',side:THREE.DoubleSide});
 scatter(mergeGeometries(tubes.map(g=>g.toNonIndexed())),tubeMat,spots(Math.round(55*k),.5,6.5),{scale:[1,1.8],tilt:.2,palette:['#a27ee0','#c487e0','#7f9ff0','#e48fbf']});
 // Rocks and starfish.
 const rockGeo=new THREE.DodecahedronGeometry(.32,0);rockGeo.scale(1,.55,1);
 scatter(rockGeo,new THREE.MeshLambertMaterial({color:'#ffffff'}),spots(Math.round(55*k),.2,6),{scale:[.5,1.6],tilt:.6,palette:['#9aa49c','#8a948f','#b3b1a2'],sink:.08});
 const star=new THREE.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,r=i%2?.055:.16;i?star.lineTo(Math.cos(a)*r,Math.sin(a)*r):star.moveTo(Math.cos(a)*r,Math.sin(a)*r);}star.closePath();
 const starGeo=new THREE.ExtrudeGeometry(star,{depth:.03,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2});starGeo.rotateX(-Math.PI/2);starGeo.translate(0,.03,0);
 scatter(starGeo,new THREE.MeshLambertMaterial({color:'#ffffff'}),spots(Math.round(55*k),.2,3.5),{scale:[1.1,1.8],palette:['#f08a6c','#f4a259','#ec7f9c']});

 // Seaweed: tall strips that sway; the sway is in the vertex shader, phased by each instance's position.
 const weedGeo=new THREE.PlaneGeometry(.09,1,1,6);weedGeo.translate(0,.5,0);
 const weedMat=new THREE.MeshLambertMaterial({color:'#ffffff',side:THREE.DoubleSide});
 weedMat.onBeforeCompile=shader=>{shader.uniforms.uSeaTime=time;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uSeaTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
  float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*1.3;float bend=position.y*position.y;
  transformed.x+=sin(uSeaTime*1.3+ph+position.y*2.2)*.18*bend;transformed.z+=cos(uSeaTime*1.1+ph)*.10*bend;`);};
 weedMat.customProgramCacheKey=()=>'hope-seaweed-v1';
 const weedSpots=[];for(const p of spots(Math.round(34*k),.6,5.5))for(let j=0;j<5;j++)weedSpots.push({...p,x:p.x+(rnd()-.5)*.5,z:p.z+(rnd()-.5)*.5});
 const weeds=scatter(weedGeo,weedMat,weedSpots,{scale:[.6,1.6],palette:['#5f9a6e','#77ad74','#4f8a72','#8fbf7f']});weeds.frustumCulled=false;

 // Fish schools: each school circles its own patch of shallow water; fish keep loose formation and wiggle.
 const body=new THREE.SphereGeometry(.09,10,8);body.scale(1.7,.95,.62);
 const tail=new THREE.ConeGeometry(.075,.13,4);tail.rotateZ(Math.PI/2);tail.scale(1,1,.35);tail.translate(-.2,0,0);
 const fishGeo=mergeGeometries([body.toNonIndexed(),tail.toNonIndexed()]);
 const fishMat=new THREE.MeshLambertMaterial({color:'#ffffff',emissive:'#202020'});
 const schools=[],palette=['#f6c453','#f28a7b','#7fc7e8','#f3a6c2','#ffd9a0'];
 for(const p of spots(lite?6:14,1,6.5)){const n=lite?8:14;schools.push({x:p.x,z:p.z,y:p.y,depth:p.y+.35+rnd()*Math.min(1.2,seaY-p.y-.6),radius:1.1+rnd()*1.4,speed:(rnd()<.5?-1:1)*(.25+rnd()*.25),phase:rnd()*7,color:palette[schools.length%palette.length],fish:Array.from({length:n},()=>({a:rnd()*.9,r:(rnd()-.5)*.6,h:(rnd()-.5)*.35,w:rnd()*7}))});}
 const fishCount=schools.reduce((s,x)=>s+x.fish.length,0),fish=new THREE.InstancedMesh(fishGeo,fishMat,Math.max(1,fishCount));fish.frustumCulled=false;fish.castShadow=false;root.add(fish);
 {let i=0;for(const sc of schools)for(const f of sc.fish){color.set(sc.color).offsetHSL(0,0,(f.w-3.5)*.012);fish.setColorAt(i++,color);}}
 function swim(t){let i=0;
  for(const sc of schools)for(const f of sc.fish){const a=sc.phase+t*sc.speed+f.a,r=sc.radius+f.r,dir=Math.sign(sc.speed);
   dummy.position.set(sc.x+Math.cos(a)*r,Math.min(seaY-.12,sc.depth+f.h+Math.sin(t*1.7+f.w)*.05),sc.z+Math.sin(a)*r);
   dummy.rotation.set(0,-a-dir*Math.PI/2,0);dummy.rotateY(Math.sin(t*9+f.w)*.22);dummy.scale.setScalar(1.3+(f.w%1)*.45);dummy.updateMatrix();fish.setMatrixAt(i++,dummy.matrix);}
  fish.instanceMatrix.needsUpdate=true;}
 swim(0);

 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 return {
  update(t){if(!reduced.matches)swim(t);},
  setDaylight(daylight){uniforms.uDay.value=daylight;},
  audit:()=>({seabed:true,coral:root.children.filter(o=>o.isInstancedMesh).reduce((s,m)=>s+m.count,0)-fishCount-weedSpots.length,seaweed:weedSpots.length,fishSchools:schools.length,fish:fishCount})
 };
}
