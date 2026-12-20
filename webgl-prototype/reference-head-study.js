import {prepareEars,transformEars,relaxEarRoots} from './ear-transform.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildAdjacency,brushWeights,grabBrush,smoothBrush,createHistory} from './head-sculpt-core.js';
const $=id=>document.getElementById(id),canvas=$('model'),scene=new THREE.Scene();
scene.background=new THREE.Color('#dce1dc');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
scene.add(new THREE.HemisphereLight(0xffffff,0x85877c,2));
for(const [xyz,intensity] of [[[-2,3,4],2],[[3,1,-2],1]]){const light=new THREE.DirectionalLight(0xffffff,intensity);light.position.set(...xyz);scene.add(light);}
const camera=new THREE.OrthographicCamera(-1,1,.6,-.6,.01,30),controls=new OrbitControls(camera,canvas);
controls.minZoom=.4;controls.maxZoom=8;controls.mouseButtons={LEFT:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.ROTATE,RIGHT:THREE.MOUSE.PAN};
const revision=['r04','r05','r06'].includes(new URLSearchParams(location.search).get('version'))?new URLSearchParams(location.search).get('version'):'r03',portrait=revision!=='r03',bust=['r05','r06'].includes(revision),history=createHistory(20),raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
let earSession=null;
let model,head,positions,baseline,adjacency,fingerprint,db,stroke=null,tool='orbit',view='front',dirty=false,exporting=false,saveSerial=0,saveQueue=Promise.resolve();
const render=()=>renderer.render(scene,camera);
controls.addEventListener('change',render);
controls.addEventListener('start',()=>{$('brush-cursor').hidden=true;view='free';$('view-label').textContent='自由視角';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));});
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight,half=bust?.88:.6;camera.top=half;camera.bottom=-half;camera.left=-half*w/h;camera.right=half*w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);render();}
new ResizeObserver(resize).observe(canvas);
const directions={front:[0,0,4],left:[4,0,0],right:[-4,0,0],quarter:[2.7,.3,3],back:[0,0,-4],top:[0,4,.001],bottom:[0,-4,.001]};
function setView(name){view=name;camera.up.set(0,1,0);controls.target.set(0,bust?.34:.55,0);camera.position.copy(controls.target).add(new THREE.Vector3(...directions[name]));controls.update();document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));$('view-label').textContent=document.querySelector(`[data-view="${name}"]`).textContent;const ref={front:'01',left:'08',quarter:'04',back:'06'}[name];if(ref){$('reference-view').value=ref;reference();}render();}

$('switch-version').href=`?version=${portrait?'r03':'r06'}`;
$('switch-version').textContent=portrait?'回到可編輯素模':'查看完整胸像';
const portraitMaps=new WeakMap();
$('portrait-clay').onchange=()=>{model?.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!portraitMaps.has(m))portraitMaps.set(m,{map:m.map,color:m.color.clone()});m.map=$('portrait-clay').checked?null:portraitMaps.get(m).map;m.color.copy($('portrait-clay').checked?new THREE.Color('#c8bba5'):portraitMaps.get(m).color);m.needsUpdate=true;}});render();};

function reference(){if(portrait)return;$('photo').src=`assets/character-study/anatomy/multiview/gallery-${$('reference-view').value}.jpg`;}
$('reference-view').onchange=reference;
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setView(b.dataset.view);
function zoom(factor){camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,.4,8);camera.updateProjectionMatrix();render();}
$('zoom-in').onclick=()=>zoom(1.25);$('zoom-out').onclick=()=>zoom(.8);
$('frame-model').onclick=()=>{camera.zoom=1;camera.updateProjectionMatrix();setView(directions[view]?view:'front');};
$('wireframe').onchange=()=>{model?.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.wireframe=$('wireframe').checked;});render();};
function setTool(value){tool=portrait?'orbit':value;document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));$('tool-help').textContent={orbit:'拖曳旋轉模型，滾輪縮放，右鍵拖曳平移。',grab:'在表面按住左鍵拖拉。從俯視調整耳前凸起；大筆刷、低強度較自然。',smooth:'在凹凸表面輕輕刷過。每次放開滑鼠是一筆，可立即復原。'}[tool];$('brush-cursor').hidden=true;canvas.style.cursor=tool==='orbit'?'grab':'crosshair';}
for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>setTool(b.dataset.tool);
$('brush-radius').oninput=()=>{$('radius-value').value=`${$('brush-radius').value} px`;};
$('brush-strength').oninput=()=>{$('strength-value').value=`${$('brush-strength').value}%`;};
function refreshGeometry(){head.geometry.attributes.position.needsUpdate=true;head.geometry.computeVertexNormals();head.geometry.computeBoundingBox();head.geometry.computeBoundingSphere();render();}
function buttons(){ earButtons(); $('undo').disabled=!!earSession||!!stroke||!history.undoCount;$('redo').disabled=!!earSession||!!stroke||!history.redoCount;for(const id of ['save-draft','download-model','reset-model','repair-roots'])$(id).disabled=!positions||!!earSession||!!stroke||exporting||(portrait&&id!=='download-model');}
function changed(message){dirty=true;$('save-state').textContent='尚未儲存';$('status').textContent=message;buttons();void saveDraft();}
function travel(action){if(earSession||stroke||!positions)return;const next=history[action](positions);if(next){positions.set(next);refreshGeometry();changed(action==='undo'?'已復原上一筆修改。':'已重做修改。');}}
$('undo').onclick=()=>travel('undo');$('redo').onclick=()=>travel('redo');
$('reset-model').onclick=()=>{if(history.record(positions,baseline)){positions.set(baseline);refreshGeometry();changed('已回到原始素模；可按復原恢復修改。');}};
const earFields=['tilt','open','roll','inset'];
function earButtons(){
 for(const field of earFields)$(`ear-${field}`).disabled=!positions||!!stroke||exporting;
 $('ear-side').disabled=!!earSession||!!stroke||exporting;
 $('ear-apply').disabled=$('ear-cancel').disabled=!earSession;
 for(const b of document.querySelectorAll('[data-tool]'))b.disabled=!!earSession;
}
function previewEars(){
 if(!positions||stroke||exporting)return;
 if(!earSession){earSession={before:positions.slice(),regions:prepareEars(baseline,positions),side:$('ear-side').value};saveSerial++;}
 const values={side:earSession.side};
 for(const field of earFields){values[field]=Number($(`ear-${field}`).value);$(`ear-${field}-value`).value=`${values[field]}${field==='inset'?'%':'°'}`;}
 transformEars(earSession.before,positions,earSession.regions,values);dirty=true;
 $('save-state').textContent='耳朵調整預覽中，尚未套用';$('status').textContent='可旋轉、縮放檢查。按「套用調整」儲存，或 Esc 取消。';refreshGeometry();buttons();
}
function finishEars(apply){
 if(!earSession)return;const before=earSession.before;earSession=null;
 if(apply)history.record(before,positions);else{positions.set(before);refreshGeometry();}
 for(const field of earFields){$(`ear-${field}`).value='0';$(`ear-${field}-value`).value=field==='inset'?'0%':'0°';}
 changed(apply?'已套用耳朵調整，可整筆復原。':'已取消耳朵預覽，保留先前修改。');
}
for(const field of earFields)$(`ear-${field}`).oninput=previewEars;
$('ear-apply').onclick=()=>finishEars(true);$('ear-cancel').onclick=()=>finishEars(false);
$('repair-roots').onclick=()=>{if(!positions||earSession||stroke||exporting)return;const before=positions.slice();relaxEarRoots(baseline,positions,adjacency);history.record(before,positions);refreshGeometry();changed('已局部修順耳根折痕，保留耳廓；可按復原比較。');};
function ray(event){const rect=canvas.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);return head?raycaster.intersectObject(head,false)[0]:null;}
function radius(){return Number($('brush-radius').value)*(camera.top-camera.bottom)/(canvas.clientHeight*camera.zoom);}
function weights(hit,r){const inverse=head.matrixWorld.clone().invert();const center=head.worldToLocal(hit.point.clone());const toward=camera.getWorldDirection(new THREE.Vector3()).negate().transformDirection(inverse);return brushWeights(positions,head.geometry.attributes.normal.array,center.toArray(),r,toward.toArray(),$('symmetry').checked);}
function cursor(event,hit){const circle=$('brush-cursor'),rect=canvas.getBoundingClientRect();circle.hidden=!!earSession||tool==='orbit'||!hit||event.altKey;if(!circle.hidden){circle.style.left=`${event.clientX-rect.left}px`;circle.style.top=`${event.clientY-rect.top}px`;circle.style.width=circle.style.height=`${Number($('brush-radius').value)*2}px`;}}
function smoothAt(event){const hit=ray(event);if(!hit)return;smoothBrush(positions,adjacency,weights(hit,stroke.radius),stroke.strength);refreshGeometry();}
canvas.addEventListener('pointerdown',event=>{
 if(event.button!==0||event.altKey||tool==='orbit'||!head||exporting||earSession||portrait)return;
 const hit=ray(event);if(!hit)return;event.preventDefault();event.stopImmediatePropagation();canvas.focus();
 stroke={id:event.pointerId,kind:event.shiftKey?'smooth':tool,before:positions.slice(),radius:radius(),strength:Number($('brush-strength').value)/100,origin:hit.point.clone(),plane:new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),hit.point),lastX:event.clientX,lastY:event.clientY};
 stroke.weights=weights(hit,stroke.radius);controls.enabled=false;canvas.setPointerCapture(event.pointerId);saveSerial++;dirty=true;buttons();if(stroke.kind==='smooth')smoothAt(event);
},true);
canvas.addEventListener('pointermove',event=>{
 const hit=ray(event);cursor(event,hit);if(!stroke||event.pointerId!==stroke.id)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(stroke.kind==='grab'){const target=raycaster.ray.intersectPlane(stroke.plane,new THREE.Vector3());if(target){const delta=head.worldToLocal(target).sub(head.worldToLocal(stroke.origin.clone()));grabBrush(stroke.before,positions,stroke.weights,delta.toArray(),stroke.radius,stroke.strength);refreshGeometry();}}
 else if(Math.hypot(event.clientX-stroke.lastX,event.clientY-stroke.lastY)>=3){smoothAt(event);stroke.lastX=event.clientX;stroke.lastY=event.clientY;}
},true);
function finishStroke(cancel=false){if(!stroke)return;const current=stroke;stroke=null;controls.enabled=true;if(canvas.hasPointerCapture(current.id))canvas.releasePointerCapture(current.id);if(cancel){positions.set(current.before);refreshGeometry();changed('已取消這一筆。');}else{history.record(current.before,positions);changed('已完成一筆修改；可切換角度檢查或復原。');}buttons();}
canvas.addEventListener('pointerup',event=>{if(stroke?.id===event.pointerId){event.stopImmediatePropagation();finishStroke();}},true);
canvas.addEventListener('pointercancel',()=>finishStroke(true),true);
canvas.addEventListener('lostpointercapture',()=>finishStroke(true));
canvas.addEventListener('pointerleave',()=>{$('brush-cursor').hidden=true;});
canvas.addEventListener('contextmenu',event=>event.preventDefault());
document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(earSession)finishEars(false);finishStroke(true);return;}if(/INPUT|SELECT|TEXTAREA/.test(event.target.tagName))return;const key=event.key.toLowerCase();if((event.ctrlKey||event.metaKey)&&['z','y'].includes(key)){event.preventDefault();travel(key==='y'||event.shiftKey?'redo':'undo');}else if(!earSession&&!stroke&&!event.ctrlKey&&!event.metaKey&&{v:1,g:1,s:1}[key]){event.preventDefault();setTool({v:'orbit',g:'grab',s:'smooth'}[key]);}});
function openDrafts(){return new Promise((resolve,reject)=>{const request=indexedDB.open('hope-head-sculpt',1);request.onupgradeneeded=()=>request.result.createObjectStore('drafts');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('草稿資料庫被其他分頁占用'));});}
function draftTransaction(mode,value){return new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),store=tx.objectStore('drafts'),request=mode==='readonly'?store.get(revision):store.put(value,revision);tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('草稿儲存中斷'));});}
function saveDraft(){if(!positions||stroke||earSession)return Promise.resolve();const serial=++saveSerial,snapshot=positions.slice();$('save-state').textContent='儲存中…';saveQueue=saveQueue.then(async()=>{try{if(!db)db=await openDrafts();await draftTransaction('readwrite',{fingerprint,positions:snapshot});if(serial===saveSerial){dirty=false;$('save-state').textContent='草稿已儲存在此瀏覽器';}}catch(error){dirty=true;$('save-state').textContent='儲存失敗，請下載模型';$('status').textContent=`草稿儲存失敗：${error.message}`;}});return saveQueue;}
$('save-draft').onclick=()=>void saveDraft();
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
$('download-model').onclick=async()=>{exporting=true;buttons();try{const materials=[];model.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.push([m,m.wireframe]);m.wireframe=false;}});let binary;try{binary=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:false});}finally{for(const [m,w]of materials)m.wireframe=w;}
 const url=URL.createObjectURL(new Blob([binary],{type:'model/gltf-binary'})),a=document.createElement('a');a.href=url;a.download=`reference-head-${revision}-${portrait?'portrait':'sculpt'}.glb`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);$('status').textContent='已下載修改後模型，原始素模檔案保留。';}catch(error){$('status').textContent=`下載失敗：${error.message}`;}finally{exporting=false;buttons();}};
try{
 model=(await new GLTFLoader().loadAsync(`assets/characters/reference-head-${revision}/reference_head.glb`)).scene;scene.add(model);model.updateMatrixWorld(true);head=model.getObjectByName('reference_head_neck');if(!head?.isMesh||!head.geometry.index)throw new Error('找不到可雕塑的頭部網格');
 positions=head.geometry.attributes.position.array;baseline=positions.slice();adjacency=buildAdjacency(head.geometry.index.array,positions.length/3);
 fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',baseline))).map(n=>n.toString(16).padStart(2,'0')).join('');
 try{if(!portrait){db=await openDrafts();const draft=await draftTransaction('readonly');if(draft){if(draft.fingerprint!==fingerprint||!(draft.positions instanceof Float32Array)||draft.positions.length!==positions.length||!draft.positions.every(Number.isFinite))throw new Error('草稿與目前素模不相容，已保留草稿並載入原始素模');positions.set(draft.positions);refreshGeometry();$('save-state').textContent='已還原此瀏覽器的草稿';$('status').textContent='已保留先前修改，可使用耳朵整體調整。';}else $('save-state').textContent='原始素模';}}catch(error){$('save-state').textContent='未載入草稿';$('status').textContent=error.message;}
 $('loading').hidden=true;setView('front');resize();buttons();if(portrait){document.body.classList.add('portrait-preview');$('revision-label').textContent=revision==='r06'?'第 20 版人臉整合 r06':revision==='r05'?'院長完整胸像 r05':'院長人臉對位 r04';$('save-state').textContent='獨立預覽，原草稿保留';$('status').textContent=revision==='r06'?'沿用第 20 版實際人臉、眼睛與頭髮，接合已修整頭頸與新服裝。':revision==='r05'?'灰白短髮、白袍、淺藍襯衫與深藍領帶；保留修好的頭頸。側後外觀為推估。':'照片對位至目前素模；側後膚色為推估，尚未加入頭髮。';$('save-draft').hidden=true;for(const section of document.querySelectorAll('aside section'))section.hidden=!section.contains($('photo'));$('reference-view').hidden=true;$('photo').src='assets/character-study/reference.jpg';$('photo').alt='院長原始肖像參考';$('portrait-clay-control').hidden=false;}
}catch(error){$('loading').textContent=`載入失敗：${error.message}。請重新整理重試。`;}
window.referenceHead={audit:()=>({ready:!!baseline,earPreview:!!earSession,revision,tool,view,zoom:camera.zoom,camera:camera.position.toArray(),target:controls.target.toArray(),undo:history.undoCount,redo:history.redoCount,changed:positions?positions.reduce((n,v,i)=>n+(v!==baseline[i]),0):0,checksum:positions?positions.reduce((n,v,i)=>n+v*((i%97)+1),0):0,dirty,saveState:$('save-state').textContent}),capture:()=>{render();return canvas.toDataURL('image/png');}};
