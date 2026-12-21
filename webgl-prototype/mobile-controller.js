import {createPassport} from './hope-passport.js?v=1';
import {treePoint,cats} from './hope-exploration.js?v=1';
import {connectResidentFeed} from './hope-resident-feed.js?v=25';
import {gridAllows,createMovementPredictor} from './hope-movement-prediction.js?v=24';
import {createControlPump} from './hope-control-pump.js?v=23';
import {showQuizFeedback,clearQuizFeedback,labelQuizChoice} from './hope-quiz-feedback.js?v=1';
import {playSound,showBanner,bindSoundToggle} from './hope-arrival.js?v=2';
const $=id=>document.getElementById(id),eventId=new URLSearchParams(location.search).get('event'),token=sessionStorage.getItem(eventId?'hopeEventParticipant:'+eventId:'hopeEventParticipantV1');
let passport,treeSteps=0;
let position=null,profileId=null,vector={dx:0,dz:0},sequence=0,ready=false,lastSent=0,stopped=false,pointer=null,povFrame=null,povHeading=0,viewMode='map',predictor=null,displayPosition=null,residents=[],residentFeed=null;
async function api(path,data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),2500);
 try{const response=await fetch('/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined,cache:'no-store',signal:controller.signal});const body=await response.json();if(!response.ok)throw Object.assign(Error(body.error||'連線暫時中斷。'),{status:response.status});return body;}
 catch(error){if(error.name==='AbortError')throw Error('連線較慢，正在重新連線。');throw error;}
 finally{clearTimeout(timeout);}
}
// Arrival checkpoints: walking into the ring of the station that holds the current question opens it.
let stations=[],checkpoints=[],journey=null,arrivedAt=-1,wrongAnswers=0,quizBusy=false,pendingAnswer=null;
const quizDialog=$('quiz-dialog'),compass=['北','東北','東','東南','南','西南','西','西北'];
function targetIndex(){if(!journey?.active||journey.completedAt||!stations.length)return -1;return checkpoints[journey.progress]??journey.progress%stations.length;}
function target(){return stations[targetIndex()]||null;}
function renderCheckpoint(){
 const t=target(),ring=$('map-target');$('checkpoint').hidden=!journey;ring.toggleAttribute('hidden',!t);$('checkpoint-open').hidden=true;
 if(!journey)return;
 if(t){ring.setAttribute('cx',t.x);ring.setAttribute('cy',t.z);ring.setAttribute('r',t.r);$('checkpoint-title').textContent=`第 ${journey.progress+1}／${journey.total} 關：${t.name}`;}
 else{$('map-label').textContent='你的所在位置';$('checkpoint-title').textContent=journey.completedAt?'三關全數完成，恭喜通關！':'活動目前已結束';$('checkpoint-hint').textContent=journey.completedAt?'可以繼續在島上散步，或回到希望島點亮願望。':'已完成的進度仍會保留。';}
 checkArrival();
}
function checkArrival(){
 const t=target(),index=targetIndex(),p=displayPosition||position;if(!t||!p)return;
 const dx=t.x-p.x,dz=t.z-p.z,distance=Math.hypot(dx,dz),inside=distance<=t.r+(arrivedAt===index?.4:0);
 const hint=inside?'已抵達光圈，題目會自動出現。':`往${compass[Math.round(Math.atan2(dx,-dz)/(Math.PI/4)+8)%8]}方走進${viewMode==='pov'?'粉紅光柱下':'地圖上'}的光圈，題目會自動出現。`;
 if($('checkpoint-hint').textContent!==hint)$('checkpoint-hint').textContent=hint;
 const label=inside?'已在光圈內':`距離目標約 ${Math.max(1,Math.round(distance-t.r))} 公尺`;if($('map-label').textContent!==label)$('map-label').textContent=label;
 if(inside&&arrivedAt!==index&&!quizDialog.open)openQuiz();
 arrivedAt=inside?index:-1;$('checkpoint-open').hidden=!inside;
}
function openQuiz(){
 const t=target();if(!t||!journey.question||quizDialog.open)return;
 stop();navigator.vibrate?.(80);playSound('arrive');pendingAnswer=null;
 $('quiz-station').textContent=`抵達 ${t.name}・第 ${journey.progress+1}／${journey.total} 關`;$('quiz-title').textContent=journey.question.prompt;$('quiz-message').textContent='';clearQuizFeedback($('quiz-feedback'));$('quiz-continue').hidden=true;$('quiz-later').hidden=false;$('quiz-choices').replaceChildren();
 journey.question.choices.forEach((choice,i)=>{const button=document.createElement('button');button.type='button';labelQuizChoice(button,choice,i);button.onclick=()=>answer(i,button);$('quiz-choices').append(button);});
 quizDialog.showModal();$('quiz-title').focus();
}
async function answer(choice,button){
 if(quizBusy)return;quizBusy=true;const buttons=[...$('quiz-choices').querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
 if(!pendingAnswer||pendingAnswer.index!==journey.progress||pendingAnswer.choice!==choice)pendingAnswer={index:journey.progress,choice,attemptId:crypto.randomUUID()};
 try{
  const result=await api('participant/answer',pendingAnswer);pendingAnswer=null;showQuizFeedback($('quiz-feedback'),result,button);
  if(!result.correct){wrongAnswers++;playSound('wrong');$('quiz-message').textContent='可以再選一次；每次作答會納入活動統計。';buttons.forEach(b=>b.disabled=false);return;}
  const cleared=target().name;journey=result;const next=target();$('quiz-station').textContent=`第 ${result.answeredIndex+1} 關完成！`;playSound(next?'pass':'complete');navigator.vibrate?.(next?[60,60,120]:[80,60,80,60,240]);showBanner($('arrival-banner'),next?`第 ${result.answeredIndex+1}／${result.total} 關完成`:'三關全數完成',next?cleared:'希望旅程通關');$('quiz-message').textContent=next?'答對了，進度已儲存。':`三關全數完成！本次答錯 ${wrongAnswers} 次，進度已儲存。`;$('quiz-later').hidden=true;$('quiz-continue').textContent=next?`前往下一關：${next.name}`:'完成闖關，回到島上';$('quiz-continue').hidden=false;$('quiz-continue').focus();
 }catch(error){
  $('quiz-message').textContent=error.message;buttons.forEach(b=>b.disabled=false);
  if(error.status===403){quizDialog.close();$('message').textContent=error.message;}
  if(error.status===409){try{journey=await api('participant');}catch{}quizDialog.close();}
 }finally{quizBusy=false;}
}
quizDialog.addEventListener('close',renderCheckpoint);bindSoundToggle($('sound-toggle'));
// Mini-map: follows the character up close like a game radar; the target ring, a guide line and an edge arrow show where to go.
let mapFollow=true;const mapSvg=$('mini-map'),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function applyMapMode(){const k=mapFollow?.8:1;$('my-marker').setAttribute('r',k);$('my-marker').setAttribute('stroke-width',.45*k);for(const dot of $('map-stations').children)dot.setAttribute('r',mapFollow?.34:.55);$('map-zoom').textContent=mapFollow?'看全島':'跟隨角色';$('map-zoom').setAttribute('aria-pressed',String(!mapFollow));}
$('map-zoom').onclick=()=>{mapFollow=!mapFollow;applyMapMode();if(displayPosition||position)renderMap(displayPosition||position);};
function renderMap(p){
 const box=mapSvg.getBoundingClientRect(),aspect=box.height>24?(box.width-24)/(box.height-24):2.4,h=mapFollow?20:114,w=mapFollow?h*aspect:60,x=mapFollow?p.x-w/2:-30,y=mapFollow?p.z-h/2:-55,view=`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h}`;
 if(mapSvg.getAttribute('viewBox')!==view)mapSvg.setAttribute('viewBox',view);
 const t=target(),route=$('map-route'),pointer=$('map-pointer');route.toggleAttribute('hidden',!t);
 if(!t){pointer.setAttribute('hidden','');return;}
 route.setAttribute('x1',p.x);route.setAttribute('y1',p.z);route.setAttribute('x2',t.x);route.setAttribute('y2',t.z);
 const edge=h*.09,cx=clamp(t.x,x+edge,x+w-edge),cy=clamp(t.z,y+edge,y+h-edge),off=cx!==t.x||cy!==t.z;pointer.toggleAttribute('hidden',!off);
 if(off)pointer.setAttribute('transform',`translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${(Math.atan2(t.x-p.x,p.z-t.z)*180/Math.PI).toFixed(1)}) scale(${(h*.055).toFixed(2)})`);
}$('quiz-continue').onclick=$('quiz-later').onclick=()=>quizDialog.close();$('checkpoint-open').onclick=openQuiz;
function showPosition(p,sentAt=performance.now()){position=p;passport?.visit(p);predictor?.acknowledge(p,sentAt);if(!predictor)displayPosition=p;$('position-text').textContent='● 這是你的位置';publishView();}
function setVector(dx,dz){const length=Math.hypot(dx,dz);if(length>1){dx/=length;dz/=length;}vector={dx,dz};const world=worldVector();predictor?.input(world.dx,world.dz);$('stick').style.transform=`translate(${dx*47}px,${dz*47}px)`;}
function stop(){pointer=null;setVector(0,0);send(true);}
function worldVector(){if(viewMode!=='pov')return {...vector};return {dx:-Math.cos(povHeading)*vector.dx-Math.sin(povHeading)*vector.dz,dz:Math.sin(povHeading)*vector.dx-Math.cos(povHeading)*vector.dz};}
const pump=createControlPump({send:async()=>{
 if(!ready||stopped)return;
 const sentAt=performance.now();lastSent=sentAt;
 try{const data=await api('participant/control',{...worldVector(),sequence:++sequence});sequence=Math.max(sequence,data.position.sequence);showPosition(data.position,sentAt);$('connection').textContent='操控已連線';$('message').textContent='';}
 catch(error){$('connection').textContent='等待重新連線';$('message').textContent=error.message;if(error.status===401||error.status===409){ready=false;setVector(0,0);closePOV();$('controls').hidden=true;$('join-prompt').hidden=false;$('join-link').textContent='重新連線';$('join-link').href=location.href;}}
}});
function send(force=false){if(!ready||stopped||document.hidden&&!force)return;const idle=vector.dx===0&&vector.dz===0;if(!force&&idle&&performance.now()-lastSent<1000)return;pump.request(force&&idle);}
function publishView(){if(povFrame&&position)povFrame.contentWindow?.postMessage({type:'hope-pov-state',profileId,position:displayPosition||position,checkpoint:targetIndex()},location.origin);}
function publishResidents(){povFrame?.contentWindow?.postMessage({type:'hope-pov-residents',profiles:residents,treeSteps},location.origin);}
function closePOV(){povFrame?.remove();povFrame=null;viewMode='map';$('pov-card').hidden=true;$('pov-play').hidden=true;$('pov-talk').hidden=true;$('pov-chat').hidden=true;$('map-card').hidden=false;}
function setView(mode){stop();closePOV();viewMode=mode;
 document.querySelectorAll('[data-controller-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.controllerView===mode)));
 $('movement-hint').textContent=mode==='pov'?'往上推前進、往下推後退；拖曳風景轉頭。':'方向依上方地圖：上北、下南。放開就停止。';
 if(mode==='pov'){$('map-card').hidden=true;$('pov-card').hidden=false;$('pov-play').hidden=false;$('pov-loading').hidden=false;povHeading=position?.heading||0;povFrame=document.createElement('iframe');povFrame.title='我的角色第一人稱視角';povFrame.src='taiwan-study.html?phone-pov=1';povFrame.onload=publishView;$('pov-card').prepend(povFrame);}
 const labels=mode==='pov'?['前進','向左移動','後退','向右移動']:['向北走','向西走','向南走','向東走'];document.querySelectorAll('[data-dx]').forEach((b,i)=>b.setAttribute('aria-label',labels[i]));
}
for(const button of document.querySelectorAll('[data-controller-view]'))button.onclick=()=>setView(button.dataset.controllerView);
addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==povFrame?.contentWindow)return;if(event.data?.type==='hope-pov-play')showPlay(event.data.kind,event.data.data);if(event.data?.type==='hope-pov-ready'){$('pov-loading').hidden=true;publishView();publishResidents();}if(event.data?.type==='hope-pov-heading'&&Number.isFinite(event.data.heading)){povHeading=event.data.heading;const world=worldVector();predictor?.input(world.dx,world.dz);send(true);}});
// Chats and ribbons happen inside the first-person frame; the controller shows them at a readable size.
function showPlay(kind,data){
 if(kind==='near'){$('pov-talk').hidden=!data?.name;if(data?.name)$('pov-talk').querySelector('span').textContent=String(data.name).slice(0,20);}
 if(kind==='talk'){$('pov-chat').hidden=!data;if(data){$('pov-chat').querySelector('strong').textContent=String(data.title);$('pov-chat').querySelector('p').textContent=String(data.text);$('pov-talk').hidden=true;}}
 if(kind==='ribbons'&&Number.isInteger(data?.count)){const done=data.count>=data.total;$('pov-ribbons').textContent=done?`粉紅絲帶全數收集完成 ${data.count}／${data.total}`:`粉紅絲帶 ${data.count}／${data.total}・走到絲帶旁就能收集`;if(ribbonCount>=0&&data.count>ribbonCount)navigator.vibrate?.(60);ribbonCount=data.count;}
}
let ribbonCount=-1;
$('pov-talk').onclick=()=>povFrame?.contentWindow?.postMessage({type:'hope-pov-action',action:'t'},location.origin);
function point(event){const r=$('joystick').getBoundingClientRect();setVector((event.clientX-r.left-r.width/2)/55,(event.clientY-r.top-r.height/2)/55);send(true);}
$('joystick').onpointerdown=event=>{if(!ready||quizDialog.open)return;pointer=event.pointerId;$('joystick').setPointerCapture(pointer);point(event);};
$('joystick').onpointermove=event=>{if(event.pointerId===pointer)point(event);};
for(const name of ['pointerup','pointercancel','lostpointercapture'])$('joystick').addEventListener(name,stop);
for(const button of document.querySelectorAll('[data-dx]')){button.onpointerdown=event=>{button.setPointerCapture(event.pointerId);setVector(Number(button.dataset.dx),Number(button.dataset.dz));send(true);};for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,stop);}
const directions={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
window.addEventListener('keydown',event=>{if(!passport?.active()&&directions[event.key]&&ready&&!quizDialog.open){event.preventDefault();setVector(...directions[event.key]);send();}});window.addEventListener('keyup',event=>{if(directions[event.key])stop();});window.addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
$('release-control').onclick=async()=>{ready=false;stopped=true;setVector(0,0);try{await api('participant/control/release',{});location.href='event-join.html'+(eventId?'?event='+encodeURIComponent(eventId):'');}catch(error){stopped=false;ready=true;$('message').textContent=error.message;}};
let queueRequest,queueTimer;
$('cancel-queue').onclick=async()=>{
 stopped=true;
 clearTimeout(queueTimer);
 $('cancel-queue').disabled=true;
 try{
  await queueRequest.catch(()=>{});
  await api('participant/control/release',{});
  location.replace('event-join.html'+(eventId?'?event='+encodeURIComponent(eventId):''));
 }catch(error){
  $('connection').textContent='取消尚未確認';
  $('message').textContent='請重新取消。若未連線，順位會在 30 秒後失效，已取得的操控權會在 90 秒後釋出。';
  $('cancel-queue').disabled=false;
 }
};
async function init(){
 if(!token){$('join-prompt').hidden=false;$('connection').textContent='尚未加入';if(eventId)$('join-link').href='resident-setup.html?event='+encodeURIComponent(eventId);return;}
 if(stopped)return;
 if(document.hidden){
  document.addEventListener('visibilitychange',init,{once:true});
  return;
 }
 try{
  queueRequest=api('participant/control/queue',{eventId});
  const data=await queueRequest;
  if(stopped)return;
  $('message').textContent='';
  if(data.queue){
   const {ahead,estimatedSeconds}=data.queue;
   $('connection').textContent='排隊中';
   $('queue').hidden=false;
   $('ahead').textContent=ahead?'前方還有 '+ahead+' 人':'下一位就是你';
   $('estimate').textContent=estimatedSeconds==null?'等待時間估算中':estimatedSeconds<60?'預估等候不到 1 分鐘':'預估等候約 '+Math.ceil(estimatedSeconds/60)+' 分鐘';
   queueTimer=setTimeout(init,5000);
   return;
  }
  $('queue').hidden=true;
  if(eventId&&data.participant.eventId!==eventId)throw Error('參加紀錄不屬於這場活動。');profileId=data.profileId;sequence=data.position.sequence;showPosition(data.position);$('resident-name').textContent=data.participant.name;$('event-title').textContent=data.participant.title;$('my-marker').setAttribute('fill',data.participant.appearance.shirt);$('challenge-link').href='event-join.html?event='+encodeURIComponent(data.participant.eventId);$('controls').hidden=false;ready=true;$('connection').textContent='操控已連線';journey=data.participant;
 const navigation=await fetch('/api/events/navigation').then(r=>{if(!r.ok)throw Error('導航資料載入失敗');return r.json();}).catch(()=>null);
 if(navigation){predictor=createMovementPredictor({allowed:gridAllows(navigation),others:()=>residents.filter(r=>r.id!==profileId&&r.position).map(r=>r.position)});predictor.acknowledge(position);}
 residentFeed=connectResidentFeed((profiles,count)=>{residents=profiles;treeSteps=count;passport?.progress(count);publishResidents();});
 const points=await fetch('station-points.json').then(r=>r.json()).catch(()=>null);
 if(points){stations=points.stations;checkpoints=points.checkpoints;for(const s of stations){const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx',s.x);dot.setAttribute('cy',s.z);dot.setAttribute('r','.55');$('map-stations').append(dot);}}
 applyMapMode();renderCheckpoint();
 const map=await fetch('controller-map.json').then(r=>r.json());
 passport=createPassport({host:$('controls'),stations,sights:map.sights,identity:profileId,onOpen:stop});
 $('map-card').after($('passport-open'));
 passport.visit(position);passport.progress(treeSteps);
 for(const point of [treePoint,...cats.map(c=>c.point)]){
  const [x,z]=point;
  const marker=document.createElementNS(mapSvg.namespaceURI,'text');
  marker.setAttribute('x',x);marker.setAttribute('y',z);marker.setAttribute('font-size','1.3');marker.setAttribute('text-anchor','middle');
  marker.textContent=point===treePoint?'🌳':'🐾';$('map-campus').append(marker);
 }
 if(map.campus){
  for(const marker of $('map-campus').querySelectorAll('g')){
   const place=map.campus.find(p=>p.name===marker.querySelector('title').textContent);
   if(place)marker.setAttribute('transform',`translate(${place.point.join(' ')})`);
  }
  $('map-campus').removeAttribute('hidden');
 }
 for(const {name,point:[x,z]} of map.sights||[]){
  const marker=document.createElementNS(mapSvg.namespaceURI,'path');
  marker.setAttribute('d','M0 -.72 L.56 0 L0 .72 L-.56 0Z');
  marker.setAttribute('transform',`translate(${x} ${z})`);
  marker.setAttribute('fill','#956019');
  const title=document.createElementNS(mapSvg.namespaceURI,'title');title.textContent=name;
  marker.append(title);mapSvg.insertBefore(marker,$('map-stations'));
 }
 for(const points of map.islands){const path=document.createElementNS('http://www.w3.org/2000/svg','polygon');path.setAttribute('points',points.map(p=>p.join(',')).join(' '));path.setAttribute('fill','#c7d5b4');path.setAttribute('stroke','#8fac95');path.setAttribute('stroke-width','.12');$('map-islands').append(path);}
 }catch(error){
  if(stopped)return;
  if(!ready&&(!error.status||error.status>=500||error.status===429)){
   $('connection').textContent='重新連線中';
   $('message').textContent='連線不穩，5 秒後自動重試。';
   queueTimer=setTimeout(init,5000);
   return;
  }
  $('queue').hidden=true;
  $('connection').textContent='尚未連線';$('message').textContent=error.message;$('join-prompt').hidden=false;if(error.status===401&&eventId)$('join-link').href='resident-setup.html?event='+encodeURIComponent(eventId);else if(error.status===409){$('join-link').textContent='重新連線';$('join-link').href=location.href;}}
}
function renderController(){requestAnimationFrame(renderController);if(document.hidden||!ready)return;displayPosition=predictor?.sample()||position;if(displayPosition){$('my-marker').setAttribute('cx',displayPosition.x);$('my-marker').setAttribute('cy',displayPosition.z);publishView();renderMap(displayPosition);checkArrival();}}
requestAnimationFrame(renderController);setInterval(send,60);init();
window.hopeController={audit:()=>({ready,eventId,profileId,position,displayPosition,prediction:!!predictor,transport:residentFeed?.audit(),vector:{...vector},viewMode,povHeading,pump:pump.audit(),checkpoint:{target:target()?.name||null,inside:arrivedAt>=0,mapFollow,progress:journey?.progress??null,quizOpen:quizDialog.open}})};
