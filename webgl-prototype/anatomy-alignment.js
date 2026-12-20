import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const $=id=>document.getElementById(id), canvas=$('alignment');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene();scene.background=new THREE.Color('#e0e7df');
scene.add(new THREE.HemisphereLight('#fffaf2','#9da9a4',2.8));
for(const [color,intensity,position] of [['#fff6eb',1.1,[-3,4,5]],['#e5efff',1.1,[3,2,3]]]){const light=new THREE.DirectionalLight(color,intensity);light.position.set(...position);scene.add(light);}
// Similarity fit from the unmodified reference: ear canal, eye corner and chin.
const half=.38978043294468473;
const camera=new THREE.OrthographicCamera(-half*1920/1047,half*1920/1047,half,-half,.01,20);
camera.position.set(.04637312015860565,1.200318519083417,4);camera.rotation.z=.1905057020199325;
let model,clay=false,mode='overlay',original=false,ticket=0;
const clayMaterial=new THREE.MeshStandardMaterial({color:'#c9b6a0',roughness:.9});
function render(){renderer.render(scene,camera);}
function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);render();}
new ResizeObserver(resize).observe(canvas.parentElement);
function applyMode(){if(model)model.visible=mode!=='reference';$('reference').hidden=mode==='model';$('reference').style.opacity=mode==='reference'?1:Number($('opacity').value)/100;for(const [id,value] of [['overlay','overlay'],['model-only','model'],['reference-only','reference']])$(id).setAttribute('aria-pressed',String(mode===value));render();}
for(const [id,value] of [['overlay','overlay'],['model-only','model'],['reference-only','reference']])$(id).onclick=()=>{mode=value;applyMode();};
$('opacity').oninput=()=>{$('opacity-value').value=`${$('opacity').value}%`;applyMode();};
$('original').onclick=()=>{original=!original;$('reference').src=`assets/character-study/anatomy/reference${original?'':'-cutout'}.${original?'jpg':'png'}`;$('original').setAttribute('aria-pressed',String(original));$('original').textContent=original?'使用去背參考':'查看未去背原圖';};
$('guides').onchange=()=>{$('landmarks').hidden=!$('guides').checked;};
$('clay').onclick=()=>{if(!model)return;clay=!clay;model.traverse(o=>{if(o.name.startsWith('detail_')||o.name.startsWith('feature_')||o.name.startsWith('portrait_hair_strands'))o.visible=!clay;if(o.isMesh)o.material=clay?clayMaterial:o.userData.material;});$('clay').setAttribute('aria-pressed',String(clay));$('clay').textContent=clay?'顯示五官材質':'檢查素模';render();};
$('capture').onclick=async()=>{render();const out=document.createElement('canvas');out.width=1920;out.height=1047;const ctx=out.getContext('2d');ctx.drawImage(canvas,0,0,1920,1047);const ref=$('reference');if(!ref.hidden){await ref.decode();ctx.globalAlpha=Number(ref.style.opacity);ctx.drawImage(ref,0,0,1920,1047);ctx.globalAlpha=1;}if($('guides').checked){const svg=new XMLSerializer().serializeToString($('landmarks'));const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));try{const img=new Image();img.src=url;await img.decode();ctx.drawImage(img,0,0,1920,1047);}finally{URL.revokeObjectURL(url);}}out.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${$('version').value}-anatomy-alignment.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');};
function dispose(root){root.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();for(const m of (Array.isArray(o.userData.material)?o.userData.material:[o.userData.material])){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}});scene.remove(root);}
async function load(){const current=++ticket;$('capture').disabled=true;$('status').textContent='正在載入頭部…';
try{const gltf=await new GLTFLoader().loadAsync(`assets/characters/${$('version').value}/director_wu.glb`);const next=gltf.scene;
next.traverse(o=>{if(o.isMesh)o.userData.material=o.material;});if(current!==ticket){dispose(next);return;}
if(model)dispose(model);model=next;clay=false;$('clay').setAttribute('aria-pressed','false');$('clay').textContent='檢查素模';
camera.position.y=['director-v23','director-v24'].includes($('version').value)?1.175318519083417:1.200318519083417;model.rotation.y=-1.57;model.traverse(o=>{if(o.name.startsWith('cast_'))o.visible=false;if(o.isMesh)o.frustumCulled=false;});scene.add(model);applyMode();resize();$('status').textContent='已依耳道、眼角、下巴做等比例對位；標點為人工量測。';$('capture').disabled=false;
}catch(e){if(current!==ticket)return;$('status').textContent='頭部載入失敗，請重新整理後再試。';$('status').classList.add('error');console.error(e);}}
$('version').onchange=load;load();
const points=[{label:'耳道',reference:[925,418],model:[915.19,426.96]},{label:'眼角',reference:[677,346],model:[678.15,332.63]},{label:'下巴',reference:[663,677],model:[671.66,681.41]}];
$('landmarks').innerHTML=points.map(({label,reference:[x,y],model:[a,b]})=>`<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="#ad516b" stroke-width="3"/><circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#007d84" stroke-width="4"/><circle cx="${a}" cy="${b}" r="4" fill="#ad516b"/><text x="${x+20}" y="${y-15}" font-size="25" fill="#24443c" stroke="#fffdf5" stroke-width="4" paint-order="stroke">${label}</text>`).join('');

window.hopeAnatomy={audit:()=>({ready:!!model&&!$('capture').disabled,version:$('version').value,mode,clay,original,angle:model?.rotation.y}),setView:({angle,half,x,y,roll=0})=>{if(angle!==undefined)model.rotation.y=angle;if(half){camera.left=-half*1920/1047;camera.right=half*1920/1047;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();}if(x!==undefined){camera.position.x=x;}if(y!==undefined){camera.position.y=y;}camera.rotation.z=roll;render();},capture:()=>canvas.toDataURL('image/png')};
