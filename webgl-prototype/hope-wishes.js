import * as THREE from 'three';
import {pieces} from './taiwan-layout.js?v=17';
import {createCloudWishStore} from './hope-wish-cloud.js';

// Wish constellation. Every wish is one point of a single Points cloud (thousands stay one draw call), and every
// flight — a new wish rising from its island, a fulfilled wish falling to the lighthouse — is a few points of a
// second cloud, so many can fly at once. Stars stay visible by day (normal blending, deeper gold); the decorative
// sky stars and ambient meteors remain night-only. replay() re-lives all wishes in order and can record a video.
export function createWishSky({scene,renderer,towerPosition,getPlayer,showNight,pulse,screenPoint,setPresentation=()=>{},onFulfilled=()=>{},towerLabel=()=>''}){
 let storage;try{storage=localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw new Error('Storage unavailable');}};}
 const store=createCloudWishStore(storage,{onChange:()=>sync(),onCompleted:id=>{const w=store.wishes.find(w=>w.id===id);if(!w)return;if(!replay.active)fall(w);}}),group=new THREE.Group();group.name='hope-wish-constellation';scene.add(group);
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d');
 const glow=ctx.createRadialGradient(64,64,2,64,64,62);glow.addColorStop(0,'rgba(255,255,255,1)');glow.addColorStop(.18,'rgba(255,245,208,.85)');glow.addColorStop(.48,'rgba(255,232,167,.24)');glow.addColorStop(1,'rgba(255,232,167,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,128,128);
 ctx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?12:30;const x=64+Math.cos(a)*r,y=64+Math.sin(a)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.fillStyle='#ffffff';ctx.fill();
 const starTexture=new THREE.CanvasTexture(canvas),archivedMat=new THREE.SpriteMaterial({map:starTexture,color:'#b6dcff',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
 const LIT=new THREE.Color('#ffe4a6'),ARCHIVED=new THREE.Color('#b6dcff'),LIT_SIZE=2.1,ARCHIVED_SIZE=1.5;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');

 // One shader for both clouds. aBorn makes a star pop when it arrives; aSeed>=0 twinkles; size is in world units.
 const uniforms={uMap:{value:starTexture},uTime:{value:0},uScale:{value:600},uDay:{value:1},uTwinkle:{value:reduced.matches?0:1}};
 const pointMaterial=()=>new THREE.ShaderMaterial({uniforms:{...uniforms,uCrowd:{value:1}},transparent:true,depthWrite:false,blending:THREE.NormalBlending,
  vertexShader:`attribute vec3 aColor;attribute float aSize,aAlpha,aBorn,aSeed;uniform float uTime,uScale,uTwinkle,uDay,uCrowd;varying vec3 vColor;varying float vAlpha;
   void main(){float age=uTime-aBorn,pop=1.+1.1*exp(-max(age,0.)*2.4)*step(0.,age);float tw=aSeed<0.?0.:uTwinkle*pow(max(0.,sin(uTime*1.1+aSeed*6.2832)),8.);
    vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*uCrowd*pop*(1.+tw*.35)*mix(1.,.9,uDay)*uScale/max(.1,-mv.z);gl_Position=projectionMatrix*mv;vColor=aColor;vAlpha=aAlpha*(.72+tw*.28);}`,
  fragmentShader:`uniform sampler2D uMap;uniform float uDay;varying vec3 vColor;varying float vAlpha;
   void main(){vec4 t=texture2D(uMap,gl_PointCoord);float l=dot(vColor,vec3(.299,.587,.114));vec3 day=clamp(mix(vec3(l),vColor,1.2),0.,1.)*.92;
    gl_FragColor=vec4(mix(vColor,day,uDay)*mix(t.rgb,vec3(1.),uDay*.35),t.a*vAlpha*mix(1.,.56,uDay));}`});
 function cloud(capacity){
  const geo=new THREE.BufferGeometry(),attrs={position:3,aColor:3,aSize:1,aAlpha:1,aBorn:1,aSeed:1};
  for(const [name,n] of Object.entries(attrs))geo.setAttribute(name,new THREE.BufferAttribute(new Float32Array(capacity*n),n).setUsage(THREE.DynamicDrawUsage));
  const points=new THREE.Points(geo,pointMaterial());points.frustumCulled=false;points.renderOrder=3;
  points.onBeforeRender=(r,s,camera)=>{uniforms.uScale.value=r.getDrawingBufferSize(scratch).y/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2));};
  return {geo,points,capacity,get:name=>geo.attributes[name]};
 }
 const scratch=new THREE.Vector2();

 // Star field: index per wish id; grows by doubling.
 let field=cloud(1024),count=0;const index=new Map(),position=new Map();scene.add(field.points);
 function grow(){const next=cloud(field.capacity*2);for(const name of Object.keys(field.geo.attributes))next.get(name).array.set(field.get(name).array);scene.remove(field.points);field.geo.dispose();field.points.material.dispose();field=next;scene.add(field.points);}
 function hash(id){let h=2166136261;for(const c of id){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
 // Stars gather in the sky above the island the wish was placed on.
 function skyPoint(w){const h=hash(w.id),c=pieces[w.island]?.center||[0,0];return new THREE.Vector3(c[0]*2.4+((h%1000)/1000-.5)*22,20+((h>>>10)%1000)/1000*16,-62-((h>>>20)%1000)/1000*36+c[1]*.35);}
 function ensureStar(w){
  if(index.has(w.id))return index.get(w.id);if(count===field.capacity)grow();const i=count++,p=skyPoint(w);index.set(w.id,i);position.set(w.id,p);
  field.get('position').setXYZ(i,p.x,p.y,p.z);field.get('aSeed').setX(i,(hash(w.id)%997)/997);field.get('aBorn').setX(i,-1000);field.get('aAlpha').setX(i,1);
  paint(w);return i;
 }
 function paint(w,visible=true){const i=index.get(w.id),lit=w.status==='lit',c=lit?LIT:ARCHIVED;field.get('aColor').setXYZ(i,c.r,c.g,c.b);field.get('aSize').setX(i,visible?(lit?LIT_SIZE:ARCHIVED_SIZE):0);dirty=true;}
 function show(id,visible,pop=false){const i=index.get(id);if(i===undefined)return;const lit=field.get('aColor').getX(i)>.9;field.get('aSize').setX(i,visible?(lit?LIT_SIZE:ARCHIVED_SIZE):0);if(pop)field.get('aBorn').setX(i,clock);dirty=true;}
 let dirty=false;function flush(){if(!dirty)return;
  // Thousands of stars would merge into one glow: shrink each star as the sky fills up.
  field.points.material.uniforms.uCrowd.value=Math.min(1,Math.max(.32,Math.sqrt(400/Math.max(1,count))));for(const name of Object.keys(field.geo.attributes))field.get(name).needsUpdate=true;field.geo.setDrawRange(0,count);dirty=false;}
 function rebuild(list){index.clear();position.clear();count=0;for(const w of list)ensureStar(w);dirty=true;}

 // Flights: head + trail points per flight, several in the air at once.
 const TRAIL=12,MAX_FLIGHTS=160,flightCloud=cloud(MAX_FLIGHTS*(TRAIL+1));scene.add(flightCloud.points);const flights=[];
 function fly({from,to,arc=3,duration=2.6,color=LIT,size=2.4,onDone=()=>{},curve=null}){
  if(flights.length>=MAX_FLIGHTS)finish(flights[0]);
  const path=curve?(u=>curve.getPoint(u)):(u=>new THREE.Vector3().lerpVectors(from,to,u).add(new THREE.Vector3(0,Math.sin(u*Math.PI)*arc,0)));
  const f={path,time:0,duration:reduced.matches?Math.min(duration,.6):duration,color,size,onDone};flights.push(f);return f;
 }
 function finish(f){const i=flights.indexOf(f);if(i>=0)flights.splice(i,1);f.onDone();}
 let launched=0,risen=0,falling=0;
 // The tower counts a wish once its star has landed; live counts come from the store, replays count landings.
 const fulfilledCount=()=>replay.active?replay.landed:Math.max(0,store.wishes.filter(w=>w.status!=='lit').length-falling);
 function reportFulfilled(){if(store.mode==='connecting'&&!replay.active)return;onFulfilled(fulfilledCount(),{replay:replay.active});}
 function rise(w){const i=ensureStar(w),p=position.get(w.id),c=pieces[w.island]?.center||[0,0];show(w.id,false);risen++;
  return fly({from:new THREE.Vector3(c[0],1.2,c[1]),to:p,arc:6,duration:replay.active?replay.flight:3,onDone:()=>{show(w.id,true,true);pulse(.25);}});}
 function fall(w){ensureStar(w);paint(w);const from=position.get(w.id).clone();launched++;falling++;pulse(.6);
  return fly({from,to:towerPosition,arc:3,duration:replay.active?replay.flight*1.1:3.2,color:new THREE.Color('#fff1bc'),size:2.8,onDone:()=>{pulse(1.4);falling--;if(replay.active)replay.landed++;reportFulfilled();if(!replay.active&&w.status==='completed')store.archive(w.id).then(()=>sync()).catch(()=>{note.textContent='完成狀態已保存，正在等待星空同步。';});}});}
 function drawFlights(dt){
  const pos=flightCloud.get('position'),col=flightCloud.get('aColor'),size=flightCloud.get('aSize'),alpha=flightCloud.get('aAlpha'),born=flightCloud.get('aBorn'),seed=flightCloud.get('aSeed');
  for(const f of [...flights]){f.time+=dt;if(f.time>=f.duration)finish(f);}
  for(let k=0;k<MAX_FLIGHTS;k++){const f=flights[k];
   for(let j=0;j<=TRAIL;j++){const i=k*(TRAIL+1)+j;born.setX(i,-1000);seed.setX(i,-1);
    if(!f){size.setX(i,0);continue;}
    const u=Math.min(1,f.time/f.duration),t=1-Math.pow(1-u,2),lag=Math.max(0,t-j*.012),p=f.path(lag);pos.setXYZ(i,p.x,p.y,p.z);col.setXYZ(i,f.color.r,f.color.g,f.color.b);
    size.setX(i,j?f.size*(1-j/(TRAIL+1))*.7:f.size*(1+.3*Math.sin(u*Math.PI)));alpha.setX(i,j?(1-j/(TRAIL+1))*.8:1);}
  }
  for(const name of Object.keys(flightCloud.geo.attributes))flightCloud.get(name).needsUpdate=true;
 }

 // Decorative night sky (unchanged look): twinkling sprites, dust and an occasional ambient meteor.
 const skyStars=[];for(let i=0;i<28;i++){const star=new THREE.Sprite(archivedMat.clone());star.position.set(-31+(i*17%63),12+(i%5)*1.3,-30+(i*11%39));star.scale.setScalar(.75+(i%3)*.18);star.userData.base=star.scale.x;group.add(star);skyStars.push(star);}
 const streakSegments=20,streakPositions=new Float32Array((streakSegments+1)*2*3),streakFade=new Float32Array((streakSegments+1)*2),streakIndices=[];
 for(let i=0;i<streakSegments;i++){const a=i*2;streakIndices.push(a,a+1,a+2,a+1,a+3,a+2);}
 const streakGeometry=new THREE.BufferGeometry();streakGeometry.setAttribute('position',new THREE.BufferAttribute(streakPositions,3));streakGeometry.setAttribute('aFade',new THREE.BufferAttribute(streakFade,1));streakGeometry.setIndex(streakIndices);
 const streakMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uColor:{value:new THREE.Color('#ffe4a6')}},vertexShader:'attribute float aFade; varying float vFade; void main(){vFade=aFade; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform vec3 uColor; varying float vFade; void main(){gl_FragColor=vec4(uColor,vFade);}',side:THREE.DoubleSide});
 const skyStreak=new THREE.Mesh(streakGeometry,streakMaterial);skyStreak.frustumCulled=false;skyStreak.visible=false;group.add(skyStreak);
 const skyHead=new THREE.Sprite(new THREE.SpriteMaterial({map:starTexture,color:'#ffe4a6',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));skyHead.visible=false;skyHead.scale.setScalar(1.25);group.add(skyHead);
 let skyFlight=null,skyCountdown=3,skyLaunched=0;
 const dustPositions=[];for(let i=0;i<240;i++){const a=i*2.39996,r=18+(i%17)*2;dustPositions.push(Math.cos(a)*r,15+(i%19)*.55,Math.sin(a)*r);}
 const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dustPositions,3));group.add(new THREE.Points(dustGeo,new THREE.PointsMaterial({map:starTexture,color:'#ecf2ff',size:2.2,transparent:true,opacity:.65,sizeAttenuation:false,depthWrite:false,blending:THREE.AdditiveBlending})));
 let isNight=false,clock=0,launching=false,saving=false,litFlights=0,launchStage='idle',known=null;

 // New wishes from phones rise from their island; the very first load only places the existing stars.
 const ownLaunch=new Set();
 // During a replay the field shows the replay; the live sky is rebuilt from the store when it ends.
 function sync(){
  if(!replay.active){
   const fresh=[];
   const ids=new Set(store.wishes.map(w=>w.id));if([...index.keys()].some(id=>!ids.has(id))){rebuild(store.wishes);falling=0;flights.length=0;}
   for(const w of store.wishes){const isNew=!index.has(w.id);ensureStar(w);paint(w,isNew?!known:field.get('aSize').getX(index.get(w.id))>0);if(isNew&&known&&!ownLaunch.has(w.id))fresh.push(w);}
   if(store.mode!=='connecting')known=true;fresh.forEach(rise);reportFulfilled();
  }
  renderList();
 }
 const dialog=document.querySelector('#wish-dialog'),list=document.querySelector('#wish-list'),summary=document.querySelector('#wish-summary'),note=document.querySelector('#wish-note');
 function renderList(){list.replaceChildren();const lit=store.wishes.filter(w=>w.status==='lit').length;summary.textContent=[`${lit} 顆點亮中・${store.wishes.length-lit} 顆已完成`,towerLabel(fulfilledCount())].filter(Boolean).join('　');note.textContent=store.mode==='cloud'?(store.persistent?'願望已與希望星空同步；其他人看不到你的願望文字。':'雲端暫時離線，請等待恢復後再操作。'):store.mode==='local'?'願望保存在這個瀏覽器；星空不顯示願望文字。':'正在連接希望星空…';
  for(const w of [...store.wishes].filter(w=>w.canEdit!==false).reverse()){const row=document.createElement('article'),text=document.createElement('p');text.textContent=w.text;row.append(text);if(w.status==='lit'){const button=document.createElement('button');button.textContent='願望完成';button.onclick=async()=>{button.disabled=true;try{if(!await store.complete(w.id))return;fall(w);sync();dialog.close();showNight();}catch(e){note.textContent=e.message;}finally{button.disabled=false;}};row.append(button);}else{const done=document.createElement('small');done.textContent=w.status==='completed'?'化作流星中':'已留在希望星空';row.append(done);}list.append(row);}
 }
 document.querySelector('#wish-open').onclick=()=>{renderList();dialog.showModal();document.querySelector('#wish-text').focus();};document.querySelector('#wish-close').onclick=()=>dialog.close();
 const form=document.querySelector('#wish-form'),submit=form.querySelector('[type=submit]');
 function finishIgnition(id){
  show(id,true,true);launching=false;launchStage='idle';submit.disabled=false;document.querySelector('#wish-open').disabled=false;document.querySelector('#wish-close').disabled=false;setPresentation(false);pulse(1.3);
  document.querySelector('#status').textContent='你的希望星已飛上天空，願望已保存。';
 }
 dialog.addEventListener('cancel',event=>{if(launching)event.preventDefault();});
 form.onsubmit=async e=>{
  e.preventDefault();if(launching||saving)return;
  const input=document.querySelector('#wish-text');if(!input.value.trim())return;const player=getPlayer();let island=0,best=Infinity;
  pieces.forEach((p,i)=>{const d=Math.hypot(player.x-p.center[0],player.z-p.center[1]);if(d<best){best=d;island=i;}});
  const id='wish-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');ownLaunch.add(id);
  let w;saving=true;submit.disabled=true;try{w=await store.add(input.value,island,id);}catch(error){note.textContent=error.message;note.setAttribute('role','alert');submit.disabled=false;return;}finally{saving=false;}submit.disabled=false;
  if(!w){note.textContent='願望尚未保存成功，請確認瀏覽器儲存空間後再試；文字仍為你保留。';note.setAttribute('role','alert');return;}
  launching=true;launchStage='card';submit.disabled=true;document.querySelector('#wish-open').disabled=true;document.querySelector('#wish-close').disabled=true;setPresentation(true);
  ensureStar(w);paint(w,false);const rect=dialog.getBoundingClientRect();
  try{
   await dialog.animate(reduced.matches?[{opacity:1},{opacity:0}]:[{transform:'scale(1)',opacity:1,filter:'brightness(1)'},{transform:'scale(.22)',opacity:.8,filter:'brightness(1.6)',offset:.8},{transform:'scale(.04)',opacity:0,filter:'brightness(2)'}],{duration:reduced.matches?160:650,easing:'cubic-bezier(.45,0,.25,1)'}).finished;
   dialog.close();input.value='';showNight();setPresentation(true);
   const from=screenPoint(rect.left+rect.width/2,rect.top+rect.height/2,24),to=position.get(id);
   launchStage='rising';litFlights++;pulse(.5);document.querySelector('#status').textContent='願望正在化成星星，飛向希望星空…';
   fly({curve:new THREE.CubicBezierCurve3(from,from.clone().add(new THREE.Vector3(-3,9,-8)),to.clone().add(new THREE.Vector3(5,-4,14)),to),duration:2.2,size:2.6,onDone:()=>finishIgnition(id)});
  }catch{dialog.close();input.value='';showNight();finishIgnition(id);}
 };
 document.querySelector('#wish-demo').onclick=()=>{dialog.close();showNight();const p=pieces[1].center;fly({from:new THREE.Vector3(p[0],10,p[1]),to:towerPosition,duration:3.2,color:new THREE.Color('#fff1bc'),size:2.8,onDone:()=>pulse(1.4)});};
 function setNight(value){isNight=value;group.visible=value;uniforms.uDay.value=value?0:1;for(const m of [field.points.material,flightCloud.points.material])m.blending=value?THREE.AdditiveBlending:THREE.NormalBlending;
  if(!value){skyFlight=null;skyCountdown=3;skyStreak.visible=false;skyHead.visible=false;skyStars.forEach(s=>s.visible=true);}}

 // ---- Replay: every wish rises, then fulfilled ones fall, in the order they happened, over a set duration.
 const replay={active:false,kind:'all',flight:2.6,events:[],next:0,time:0,seconds:0,lit:0,done:0,landed:0,recorder:null,overlay:null,date:''};
 function demoWishes(n){const start=Date.parse('2026-01-01T09:00:00+08:00'),span=330*864e5,out=[];
  for(let i=0;i<n;i++){const created=start+span*Math.pow(i/n,1.15)+((i*7919)%3600)*1000,fulfilled=(i*2654435761>>>0)%100<38;
   out.push({id:'demo-'+i.toString(36)+'-'+((i*40503)>>>0).toString(16),island:(i*7+(i>>3))%10,status:fulfilled?'archived':'lit',createdAt:new Date(created).toISOString(),completedAt:fulfilled?new Date(Math.min(start+span,created+(20+(i*31)%200)*864e5)).toISOString():null});}
  return out;}
 function startReplay({seconds=120,demo=0,record=false,kind='all'}={}){
  if(replay.active)stopReplay(false);
  const wishes=demo?demoWishes(demo):store.wishes.map(w=>({...w}));if(!wishes.length){status('還沒有願望可以回放。');return false;}
  // 'fulfil' replays only the 還願 journeys: every star starts lit in the sky and falls into the tower in order.
  const fulfilOnly=kind==='fulfil';if(fulfilOnly&&!wishes.some(w=>w.status!=='lit')){status('還沒有已實現的願望可以回放。');return false;}
  const events=[];for(const w of wishes){const born=Date.parse(w.createdAt)||0;if(!fulfilOnly)events.push({t:born,kind:'rise',w});if(w.status!=='lit')events.push({t:Math.max(born+1,Date.parse(w.completedAt)||born+1),kind:'fall',w});}
  events.sort((a,b)=>a.t-b.t);
  // Even rhythm: the n-th event lands at n/N of the duration (after a 2 s intro), whatever the real gaps were.
  Object.assign(replay,{active:true,kind:fulfilOnly?'fulfil':'all',events,next:0,time:-2,seconds:Math.max(10,seconds),lit:fulfilOnly?wishes.length:0,done:0,landed:0,flight:Math.min(3,Math.max(1.1,seconds/events.length*28)),demo:!!demo,date:''});
  rebuild(wishes.map(w=>({...w,status:'lit'})));if(!fulfilOnly)for(let i=0;i<count;i++)field.get('aSize').setX(i,0);flights.length=0;falling=0;reportFulfilled();
  showNight();overlay(true);if(record)startRecording();return true;
 }
 function stepReplay(dt){
  replay.time+=dt;const span=replay.seconds*.9;
  while(replay.next<replay.events.length&&replay.time>=replay.next/replay.events.length*span){
   const e=replay.events[replay.next++],w=e.w;replay.date=new Date(e.t).toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric'});
   if(e.kind==='rise'){replay.lit++;rise({...w,status:'lit'});}
   else{replay.done++;w.status='archived';fall(w);}
  }
  updateOverlay();
  if(replay.next>=replay.events.length&&!flights.length&&replay.time>span+3)stopReplay(true);
 }
 function stopReplay(completed){
  if(!replay.active)return;replay.active=false;flights.length=0;
  const finishUp=()=>{overlay(false);rebuild(store.wishes);falling=0;reportFulfilled();};
  if(replay.recorder){const recorder=replay.recorder;replay.recorder=null;setTimeout(()=>{recorder.stop();finishUp();},completed?1500:0);}else finishUp();
  status(completed?'願望回放結束。':'已停止願望回放。');
 }
 function overlay(on){
  if(!on){replay.overlay?.remove();replay.overlay=null;return;}
  const box=document.createElement('div');box.id='wish-replay-overlay';box.setAttribute('role','status');
  box.style.cssText='position:fixed;left:50%;top:22px;transform:translateX(-50%);z-index:90;padding:12px 24px;border-radius:22px;background:#13243299;color:#fff8e8;font:600 18px/1.5 system-ui,"PingFang TC",sans-serif;text-align:center;pointer-events:none;backdrop-filter:blur(6px);white-space:nowrap';
  document.body.append(box);replay.overlay=box;updateOverlay();
 }
 const overlayLines=()=>[replay.kind==='fulfil'?`🌠 ${replay.done.toLocaleString()}／${replay.events.length.toLocaleString()} 個願望實現`:`🌟 ${replay.lit.toLocaleString()} 個願望點亮　🌠 ${replay.done.toLocaleString()} 個願望實現`,[replay.date+(replay.demo?'（示範資料）':''),towerLabel(replay.landed,{short:true})].filter(Boolean).join('　')];
 function updateOverlay(){if(!replay.overlay)return;const [a,b]=overlayLines();replay.overlay.textContent=a;const small=document.createElement('small');small.style.cssText='display:block;font-weight:400;font-size:14px;opacity:.85';small.textContent=b;replay.overlay.append(small);}
 function status(text){const el=document.querySelector('#status');if(el)el.textContent=text;}

 // Recording copies each rendered frame (plus the counter) onto a 2D canvas and records that stream on this computer.
 function startRecording(){
  const source=renderer?.domElement;if(!source||!window.MediaRecorder){status('這個瀏覽器不支援錄影，請改用螢幕錄影。');return;}
  const w=Math.min(1920,source.width),h=Math.round(source.height*w/source.width),out=document.createElement('canvas');out.width=w;out.height=h;const g=out.getContext('2d');
  const type=['video/mp4;codecs=avc1.640028','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  const recorder=new MediaRecorder(out.captureStream(30),{mimeType:type,videoBitsPerSecond:16e6}),chunks=[];
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`希望星空回放-${new Date().toISOString().slice(0,10)}.${recorder.mimeType.includes('mp4')?'mp4':'webm'}`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);status('回放影片已下載。');};
  const copy=()=>{if(replay.recorder!==recorder)return;g.drawImage(source,0,0,w,h);const [a,b]=overlayLines(),s=h/1080;g.textAlign='center';g.fillStyle='#13243299';g.beginPath();g.roundRect(w/2-330*s,22*s,660*s,84*s,40*s);g.fill();g.fillStyle='#fff8e8';g.font=`600 ${30*s}px system-ui,"PingFang TC",sans-serif`;g.fillText(a,w/2,58*s);g.font=`${22*s}px system-ui,"PingFang TC",sans-serif`;g.fillText(b,w/2,92*s);requestAnimationFrame(copy);};
  replay.recorder=recorder;recorder.start(1000);requestAnimationFrame(copy);status('正在錄影，回放結束後會自動下載影片。');
 }

 function update(dt){
  clock+=dt;uniforms.uTime.value=clock;
  if(replay.active)stepReplay(dt);
  drawFlights(dt);flush();
  skyStars.forEach((star,i)=>{const twinkle=reduced.matches?0:Math.pow(Math.max(0,Math.sin(clock*.8-i*.73)),10);star.scale.setScalar(star.userData.base*(1+twinkle*.65));star.material.opacity=.42+twinkle*.58;});
  if(isNight&&!reduced.matches){
   skyCountdown-=dt;
   if(!skyFlight&&skyCountdown<=0){const source=skyStars[(skyLaunched*7+3)%skyStars.length];source.visible=false;skyFlight={source,from:source.position.clone(),time:0};skyLaunched++;}
   if(skyFlight){
    skyFlight.time+=dt;const t=skyFlight.time/2.8;
    const center=u=>skyFlight.from.clone().add(new THREE.Vector3(34*u,-4*u+2*Math.sin(Math.PI*u),12*u));
    const direction=new THREE.Vector3(34,-4,12).normalize(),side=new THREE.Vector3(-direction.z,0,direction.x).normalize();
    for(let i=0;i<=streakSegments;i++){
     const lag=(streakSegments-i)/streakSegments*.13,u=t-lag,clamped=Math.max(0,Math.min(1,u)),p=center(clamped),along=i/streakSegments;
     const endFade=Math.max(0,Math.min(1,u*10,(1-u)*8)),edge=.13+.87*Math.sin(Math.PI*along);
     const halfWidth=(.025+.09*along)*Math.max(.1,endFade);
     for(let edgeIndex=0;edgeIndex<2;edgeIndex++){
      const vertex=(i*2+edgeIndex),sign=edgeIndex?1:-1;
      streakPositions.set([p.x+side.x*halfWidth*sign,p.y+side.y*halfWidth*sign,p.z+side.z*halfWidth*sign],vertex*3);
      streakFade[vertex]=edge*Math.max(0,endFade)*(u<0?0.01:1)*(edgeIndex===0?.78:1);
     }
    }
    streakGeometry.attributes.position.needsUpdate=true;streakGeometry.attributes.aFade.needsUpdate=true;streakGeometry.computeBoundingSphere();
    skyStreak.visible=true;skyHead.position.copy(center(Math.min(1,t)));skyHead.material.opacity=Math.max(0,Math.min(1,(1-t)*8));skyHead.visible=t<=1.08;
    if(t>1.32){skyFlight.source.visible=true;skyFlight=null;skyCountdown=5+(skyLaunched%3)*2;skyStreak.visible=false;skyHead.visible=false;}
   }
  }else if(skyFlight){skyFlight.source.visible=true;skyFlight=null;skyStreak.visible=false;skyHead.visible=false;}
 }

 // URL rehearsal: ?replay=120 (seconds) &demo=3000 (synthetic wishes) &record=1 starts once the sky has loaded.
 const params=new URLSearchParams(location.search);
 if(params.has('replay')){const wait=setInterval(()=>{if(store.mode==='connecting')return;clearInterval(wait);startReplay({seconds:Number(params.get('replay'))||120,demo:Math.min(20000,Number(params.get('demo'))||0),record:params.get('record')==='1',kind:params.get('kind')==='fulfil'?'fulfil':'all'});},300);}
 setInterval(()=>{if(!document.hidden)store.refresh();},2500);sync();setNight(false);
 return {setNight,update,replay:startReplay,stopReplay:()=>stopReplay(false),
  audit:()=>({total:store.wishes.length,lit:store.wishes.filter(w=>w.status==='lit').length,archived:store.wishes.filter(w=>w.status==='archived').length,persistent:store.persistent,ignition:launching,launchStage,litFlights,stars:count,visibleStars:Array.from({length:count},(_,i)=>field.get('aSize').getX(i)>0).filter(Boolean).length,flights:flights.length,risen,launched,night:isNight,dayVisible:true,twinkling:!reduced.matches,ambientMeteor:!!skyFlight,ambientLaunched:skyLaunched,wishStarSize:LIT_SIZE,fulfilled:fulfilledCount(),replay:{active:replay.active,kind:replay.kind,landed:replay.landed,events:replay.events.length,next:replay.next,lit:replay.lit,done:replay.done,recording:!!replay.recorder}})};
}
