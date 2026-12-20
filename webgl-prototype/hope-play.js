// Open-world layer for the island explorer: a guide trail to the next station, pink ribbons to collect,
// rideable scooters, residents to chat with, a full-island map with badges, and the "light of hope" reward.
import * as THREE from 'three';
import {playSound,showBanner} from './hope-arrival.js?v=2';
import {STATION_HOSTS,LANDMARK_HOSTS} from './hope-hosts.js?v=2';

const RIBBONS=12,PARKING=12,TRAIL_SPACING=.9,TRAIL_MAX=160;
const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function seeded(seed){return()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

function ribbonGeometry(){
 const curve=new THREE.CatmullRomCurve3([[-.34,-.78],[-.16,-.45],[0,-.16],[.26,.3],[.2,.58],[0,.66],[-.2,.58],[-.26,.3],[0,-.16],[.16,-.45],[.34,-.78]].map(([x,y])=>new THREE.Vector3(x,y,0)));
 return new THREE.TubeGeometry(curve,64,.075,8,false).scale(.32,.32,.32);
}
const VEHICLES={
 scooter:{name:'滑板車',speed:2.5,lift:.11,color:'#7fd0bd'},
 bike:{name:'腳踏車',speed:2.1,lift:.3,color:'#f0b94a'},
 cart:{name:'電動小車',speed:3.2,lift:.24,color:'#9cb8e8'}
};
function vehicleModel(type){
 const group=new THREE.Group(),mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.55}),dark=mat('#2b2f33'),pink=mat('#e9799f'),cream=mat('#fff4df');
 const add=(geometry,material,x,y,z,rx=0,rz=0)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.set(rx,0,rz);m.castShadow=true;group.add(m);return m;};
 const bar=(a,b,r,material)=>{const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,from.distanceTo(to),8),material);m.position.copy(from).add(to).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to.clone().sub(from).normalize());m.castShadow=true;group.add(m);};
 if(type==='scooter'){
  const deck=mat('#3f8577');
  add(new THREE.BoxGeometry(.17,.03,.62),deck,0,.095,0);add(new THREE.BoxGeometry(.15,.006,.46),cream,0,.112,-.03);
  for(const z of [-.27,.27])add(new THREE.CylinderGeometry(.065,.065,.045,18),dark,0,.065,z,0,Math.PI/2);
  add(new THREE.BoxGeometry(.09,.02,.16),pink,0,.14,-.29,-.25);bar([0,.1,.3],[0,1,.36],.018,dark);bar([-.22,1,.36],[.22,1,.36],.016,dark);
  for(const x of [-.2,.2])add(new THREE.CylinderGeometry(.024,.024,.1,10),pink,x,1.0,.36,0,Math.PI/2);
 }else if(type==='bike'){
  const frame=mat('#f0b94a'),wheel=new THREE.TorusGeometry(.26,.03,8,28).rotateY(Math.PI/2);
  for(const z of [-.42,.42]){const w=new THREE.Mesh(wheel,dark);w.position.set(0,.29,z);w.castShadow=true;group.add(w);add(new THREE.CylinderGeometry(.03,.03,.08,10),cream,0,.29,z,0,Math.PI/2);}
  bar([0,.29,-.42],[0,.3,0],.022,frame);bar([0,.3,0],[0,.62,-.12],.022,frame);bar([0,.62,-.12],[0,.66,.32],.022,frame);bar([0,.3,0],[0,.66,.32],.022,frame);bar([0,.29,.42],[0,.98,.3],.02,frame);
  bar([-.26,.98,.3],[.26,.98,.3],.016,dark);add(new THREE.BoxGeometry(.13,.04,.22),dark,0,.66,-.14);add(new THREE.BoxGeometry(.28,.025,.1),dark,0,.3,0);
  add(new THREE.BoxGeometry(.24,.13,.18),pink,0,.86,.47);
 }else{
  const body=mat('#9cb8e8'),seat=mat('#fff4df');
  add(new THREE.BoxGeometry(.82,.16,1.3),body,0,.2,0);add(new THREE.BoxGeometry(.78,.32,.16),body,0,.42,.6);add(new THREE.BoxGeometry(.7,.06,.36),seat,0,.42,.22);
  for(const [x,z] of [[-.4,-.42],[.4,-.42],[-.4,.42],[.4,.42]])add(new THREE.CylinderGeometry(.13,.13,.1,18),dark,x,.13,z,0,Math.PI/2);
  const roof=group.children.length;for(const [x,z] of [[-.36,-.6],[.36,-.6],[-.36,.52],[.36,.52]])bar([x,.28,z],[x,1.95,z],.018,cream);
  add(new THREE.BoxGeometry(.9,.06,1.36),pink,0,1.97,-.04);group.userData.roof=group.children.slice(roof);bar([0,.5,.5],[0,.72,.38],.02,dark);add(new THREE.TorusGeometry(.11,.02,8,20),dark,0,.74,.37,-1.1);
 }
 return group;
}

export function createPlay({scene,camera,grid,crowd,heightAt,stations,radii,themes,visited,islandOutlines,getPerson,getAvatar,origin,goal,getWaypoint,setWaypoint,tips,explore,onReward,getStation,openStation,makeHost,landmarks,places=[],peopleScale=1,notify=()=>{}}){
 // explore: true for the desktop explorer, 'phone' for a participant's first-person frame (no vehicles or map;
 // the controller page shows prompts and chats through notify).
 const phone=explore==='phone';
 const banner=document.querySelector('#arrival-banner'),hud=document.querySelector('#hud-stats'),prompt=document.querySelector('#interact'),bubble=document.querySelector('#talk-bubble'),mapDialog=document.querySelector('#island-map');
 const ground=(x,z)=>(heightAt(x,z)??.7);

 // -- Guide trail: flowing chevrons along the walk-grid route to the current goal --
 const chevron=new THREE.ShapeGeometry(new THREE.Shape([[0,.26],[.32,-.09],[.17,-.09],[0,.08],[-.17,-.09],[-.32,-.09]].map(([x,y])=>new THREE.Vector2(x,y)))).rotateX(-Math.PI/2);
 const trail=new THREE.InstancedMesh(chevron,new THREE.MeshBasicMaterial({color:'#ff4f86',transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide}),TRAIL_MAX);
 trail.frustumCulled=false;trail.renderOrder=2;trail.count=0;scene.add(trail);
 let route=null,routeGoal=-2,routeFrom=null,routeAge=0;const dummy=new THREE.Object3D();
 function planRoute(o,index){
  routeGoal=index;routeFrom=[o.x,o.z];routeAge=0;route=null;if(index<0)return;
  const s=stations[index],from=grid.nearest(o.x,o.z),to=grid.nearest(s.point[0],s.point[1]);if(from<0||to<0)return;
  const points=[[o.x,o.z],...grid.route(from,to).map(k=>grid.point(k))],cut=[];
  for(const p of points){cut.push(p);if(gap(p,s.point)<radii[index]-.3)break;}
  route=cut;
 }
 function drawTrail(time){
  const o=origin(),index=goal();
  if(!o||index<0){trail.count=0;return;}
  routeAge+=1/60;if(index!==routeGoal||!routeFrom||gap(routeFrom,[o.x,o.z])>1||routeAge>2)planRoute(o,index);
  if(!route||route.length<2||gap([o.x,o.z],stations[index].point)<radii[index]){trail.count=0;return;}
  let n=0,walked=0;const offset=(time*1.3)%TRAIL_SPACING;
  for(let i=0;i<route.length-1&&n<TRAIL_MAX;i++){
   const a=route[i],b=route[i+1],len=gap(a,b);if(len<1e-4)continue;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
   for(let d=Math.ceil((walked-offset)/TRAIL_SPACING)*TRAIL_SPACING+offset-walked;d<len&&n<TRAIL_MAX;d+=TRAIL_SPACING){
    if(walked+d<1.1)continue;const x=a[0]+dx*d,z=a[1]+dz*d;
    dummy.position.set(x,ground(x,z)+.045,z);dummy.rotation.set(0,Math.atan2(-dx,-dz),0);const fade=Math.min(1,(walked+d-1.1)/1.5);dummy.scale.setScalar(.6+.4*fade);dummy.updateMatrix();trail.setMatrixAt(n++,dummy.matrix);
   }
   walked+=len;
  }
  trail.count=n;trail.instanceMatrix.needsUpdate=true;trail.material.opacity=.8+.15*Math.sin(time*4);
 }

 if(!explore)return {update:(dt,time)=>drawTrail(time),handleKey:()=>false,speed:()=>1,riding:false,lift:0,markers:()=>({ribbons:[],vehicles:[],hosts:[]}),check(){},audit:()=>({trail:trail.count})};

 // -- Pink ribbons scattered away from the stations, the same spots on every device --
 const random=seeded(2026),pool=[...grid.nodes];for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 const spots=[];
 for(const k of pool){const p=grid.point(k);if(stations.every((s,i)=>gap(p,s.point)>radii[i]+1.4)&&spots.every(q=>gap(p,q)>4.5))spots.push(p);if(spots.length===RIBBONS)break;}
 const parking=[],types=Object.keys(VEHICLES);
 for(const k of pool){const p=grid.point(k);if(stations.every((s,i)=>gap(p,s.point)>radii[i]+2.5)&&spots.every(q=>gap(p,q)>1.5)&&parking.every(q=>gap(p,q)>6.5))parking.push(p);if(parking.length===PARKING)break;}
 const collected=new Set(load('hopeRibbons',[]).filter(i=>Number.isInteger(i)&&i<spots.length));
 const ribbonMaterial=new THREE.MeshStandardMaterial({color:'#f07aa0',emissive:'#ff8fb1',emissiveIntensity:.35,roughness:.4}),ribbonShape=ribbonGeometry();
 const glow=new THREE.MeshBasicMaterial({color:'#ff9fbe',transparent:true,opacity:.38,depthWrite:false,blending:THREE.AdditiveBlending}),glowShape=new THREE.RingGeometry(.12,.42,32).rotateX(-Math.PI/2);
 const ribbons=spots.map((p,i)=>{if(collected.has(i))return null;const group=new THREE.Group(),mesh=new THREE.Mesh(ribbonShape,ribbonMaterial),halo=new THREE.Mesh(glowShape,glow);mesh.castShadow=true;halo.position.y=.03;group.add(mesh,halo);group.position.set(p[0],ground(...p),p[1]);scene.add(group);return {i,p,group,mesh};});

 // -- Scooters, bikes and little carts parked around the island; ride one to cross it faster --
 const scooters=phone?[]:parking.map((p,i)=>{const type=types[i%types.length],kind=VEHICLES[type],model=vehicleModel(type),ring=new THREE.Mesh(new THREE.RingGeometry(type==='cart'?.85:.48,type==='cart'?.95:.56,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:kind.color,transparent:true,opacity:.7,depthWrite:false}));ring.position.y=.03;model.add(ring);model.position.set(p[0],ground(...p),p[1]);model.rotation.y=i*2.1;scene.add(model);return {type,kind,model,ring,p};});
 let riding=null,rider=null;
 function mount(s){riding=s;rider=getPerson();s.ring.visible=false;for(const m of s.model.userData.roof||[])m.visible=false;rider.add(s.model);s.model.position.set(0,0,0);s.model.rotation.set(0,0,0);playSound('ride');showBanner(banner,'按 F 下車','騎上'+s.kind.name);}
 function dismount(){const s=riding;if(!s)return;const person=rider;riding=null;rider=null;scene.add(s.model);s.model.position.copy(person.position);s.model.position.y=ground(person.position.x,person.position.z);s.model.rotation.set(0,person.rotation.y,0);s.p=[person.position.x,person.position.z];s.ring.visible=true;for(const m of s.model.userData.roof||[])m.visible=true;playSound('ride');}

 // -- Residents to chat with: they stop, face the player and share a line from the station articles --
 const centre=stations.reduce((m,s)=>[m[0]+s.point[0]/stations.length,m[1]+s.point[1]/stations.length],[0,0]),taken=[...spots,...parking];
 function hostSpot(c,min,max){
  let best=null,score=Infinity;
  for(const k of grid.nodes){const p=grid.point(k),d=gap(p,c);if(d<min||d>max||taken.some(q=>gap(p,q)<1.3)||stations.some((st,i)=>gap(p,st.point)<radii[i]+.4))continue;const s=d*2+gap(p,centre)*.15;if(s<score){score=s;best=p;}}
  return best;
 }
 const markerTexture=(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const g=canvas.getContext('2d');g.fillStyle='#fffdf5';g.strokeStyle='#d6557f';g.lineWidth=8;g.beginPath();g.roundRect(10,14,108,76,30);g.fill();g.stroke();g.beginPath();g.moveTo(44,86);g.lineTo(38,116);g.lineTo(68,88);g.fill();g.fillStyle='#d6557f';for(const x of [40,64,88]){g.beginPath();g.arc(x,52,8,0,Math.PI*2);g.fill();}return new THREE.CanvasTexture(canvas);})();
 const hosts=[];
 function addHost(spec,p,avatar=null){
  if(!p)return;const own=!avatar;avatar??=makeHost(spec.style,{...spec.look,style:undefined});const heading=Math.atan2(p[0]-(spec.face?.[0]??centre[0]),p[1]-(spec.face?.[1]??centre[1]))+Math.PI;
  if(own){avatar.person.position.set(p[0],ground(...p),p[1]);avatar.person.rotation.y=heading;scene.add(avatar.person);}
  const marker=new THREE.Sprite(new THREE.SpriteMaterial({map:markerTexture,depthWrite:false}));marker.scale.set(.42*peopleScale,.42*peopleScale,1);scene.add(marker);
  taken.push(p);hosts.push({...spec,p,avatar,own,heading,marker,said:0,phase:hosts.length*.9});
 }
 STATION_HOSTS.forEach((spec,i)=>{const s=stations[i];if(s)addHost({...spec,face:s.point},hostSpot(s.point,radii[i]+.45,radii[i]+2.2));});
 for(const spec of LANDMARK_HOSTS){const l=landmarks[spec.anchor];if(!l)continue;l.avatar?addHost(spec,l.point,l.avatar):addHost({...spec,face:l.point},hostSpot(l.point,l.min,l.max));}
 let nearby=null,nearScooter=null,talk=null,scanAge=1;
 function line(sample){
  const reading=sample.state==='reading'&&Number.isInteger(sample.station)?sample.station:-1,station=reading>=0?reading:Math.floor(random()*stations.length),items=tips[station]||[];
  const item=items[Math.floor(random()*items.length)],next=goal();
  const opening=item?(reading>=0?`我剛在${themes[station].name}讀到「${item.title}」：${item.summary}`:`聽說${themes[station].name}有一篇「${item.title}」：${item.summary}`):`歡迎來到希望島，慢慢逛，累了就休息一下。`;
  return opening+(next>=0?`\n要去${themes[next].name}的話，跟著地上的粉紅箭頭走就到了。`:'');
 }
 function hostLine(h){const text=h.lines[h.said%h.lines.length],next=goal();h.said++;return text+(h.said===1&&next>=0&&h.role!==themes[next]?.name?`\n下一站是${themes[next].name}，跟著粉紅箭頭走就到了。`:'');}
 function startTalk(target){
  const person=getPerson();
  advance(1);if(target.host){const h=target.host;person.rotation.y=Math.atan2(h.p[0]-person.position.x,h.p[1]-person.position.z);h.turnTo=Math.atan2(person.position.x-h.p[0],person.position.z-h.p[1]);h.avatar.wave?.();getAvatar().wave?.();playSound('talk');
   talk={host:h,x:h.p[0],z:h.p[1],until:performance.now()+9000};showTalk(`${h.role}・${h.name}`,hostLine(h));return;}
  startResidentTalk(target);
 }
 function startResidentTalk(sample){
  if(!crowd.talkTo(sample.id))return;const person=getPerson();person.rotation.y=Math.atan2(sample.x-person.position.x,sample.z-person.position.z);getAvatar().wave?.();playSound('talk');
  talk={id:sample.id,x:sample.x,z:sample.z,until:performance.now()+8000};showTalk(sample.name||'島民',line(sample));
 }
 function showTalk(title,text){bubble.querySelector('strong').textContent=title;bubble.querySelector('p').textContent=text;bubble.hidden=false;notify('talk',{title,text});}
 function placeBubble(){
  if(!talk)return;const person=getPerson();
  if(performance.now()>talk.until||Math.hypot(person.position.x-talk.x,person.position.z-talk.z)>3.5){if(talk.host)talk.host.turnTo=null;talk=null;bubble.hidden=true;notify('talk',null);return;}
  const p=new THREE.Vector3(talk.x,ground(talk.x,talk.z)+(talk.host?.own===false?2.4:2.05)*peopleScale,talk.z).project(camera);
  if(p.z>1){bubble.style.visibility='hidden';return;}bubble.style.visibility='';
  const w=bubble.offsetWidth,h=bubble.offsetHeight;bubble.style.left=`${Math.min(innerWidth-w/2-12,Math.max(w/2+12,(p.x+1)/2*innerWidth))}px`;bubble.style.top=`${Math.min(innerHeight-140,Math.max(h+150,(1-p.y)/2*innerHeight))}px`;
 }

 // -- Interaction prompts (also tappable on touch screens) --
 let promptKey='';
 function renderPrompt(){
  const actions=[],station=getStation();if(station>=0)actions.push(['e','E',`閱讀${themes[station].name}衛教`]);if(riding)actions.push(['f','F','下車']);else if(nearScooter)actions.push(['f','F','騎上'+nearScooter.kind.name]);if(nearby&&!talk)actions.push(['t','T',`和 ${nearby.name||'島民'} 聊聊`]);
  const key=actions.map(a=>a.join()).join('|');if(key===promptKey)return;promptKey=key;notify('near',nearby&&!talk?{name:nearby.name||'島民'}:null);prompt.replaceChildren();prompt.hidden=!actions.length;
  for(const [action,label,text] of actions){const button=document.createElement('button');button.type='button';button.innerHTML='<kbd></kbd><span></span>';button.querySelector('kbd').textContent=label;button.querySelector('span').textContent=text;button.onclick=()=>handleKey(action);prompt.append(button);}
 }

 // -- Badges, the island map and the reward --
 let rewarded=!!load('hopeLightReward',false);
 const aura=new THREE.Group();{const ring=new THREE.Mesh(new THREE.RingGeometry(.36,.5,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffd98a',transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));ring.position.y=.04;aura.add(ring);}
 function renderStats(){notify('ribbons',{count:collected.size,total:spots.length});hud.textContent=`粉紅絲帶 ${collected.size}／${spots.length}　徽章 ${visited.size}／${stations.length}${rewarded?'　希望之光 ✦':''}`;}
 function check(){
  renderStats();if(step===3&&visited.size>visitedAtStep)advance(3);if(rewarded||visited.size<stations.length||collected.size<spots.length)return;
  rewarded=true;save('hopeLightReward',true);renderStats();showBanner(banner,'十站徽章與十二條絲帶全數集滿','希望之光已點亮');playSound('complete');onReward();
 }
 function collect(r){
  collected.add(r.i);save('hopeRibbons',[...collected]);scene.remove(r.group);ribbons[r.i]=null;playSound('collect');
  showBanner(banner,collected.size===spots.length?'全部粉紅絲帶收集完成':'收集粉紅絲帶',`${collected.size}／${spots.length}`);check();
 }
 const SVG='http://www.w3.org/2000/svg',svg=mapDialog.querySelector('svg');
 function el(name,attrs,parent){const node=document.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);parent?.append(node);return node;}
 function renderMap(){
  svg.replaceChildren();const next=goal(),waypoint=getWaypoint(),person=getPerson().position;
  for(const outline of islandOutlines)el('polygon',{points:outline.map(p=>p.join(',')).join(' '),class:'map-land'},svg);
  for(const p of places){el('circle',{cx:p.point[0],cy:p.point[1],r:.4,class:'map-place-dot'},svg);const t=el('text',{x:p.point[0],y:p.point[1]+1.5,class:'map-place'},svg);t.textContent=p.name;}
  for(const r of ribbons)if(r)el('circle',{cx:r.p[0],cy:r.p[1],r:.32,class:'map-ribbon'},svg);
  for(const h of hosts){const t=el('text',{x:h.p[0],y:h.p[1]+.35,class:'map-host'},svg);t.textContent='💬';}
  for(const s of scooters){if(riding===s)continue;el('rect',{x:s.p[0]-.42,y:s.p[1]-.42,width:.84,height:.84,rx:.22,class:'map-vehicle',fill:s.kind.color},svg);}
  stations.forEach((s,i)=>{
   const g=el('g',{class:`map-station${visited.has(i)?' is-visited':''}${i===next?' is-goal':''}`,tabindex:'0',role:'button','aria-label':`${themes[i].name}${visited.has(i)?'，已探索':''}${i===waypoint?'，導航中':''}。設為導航目的地`},svg);
   el('circle',{cx:s.point[0],cy:s.point[1],r:i===next?1.15:.85},g);const t=el('text',{x:s.point[0],y:s.point[1]-1.5},g);t.textContent=themes[i].name;
   const pick=()=>{setWaypoint(i===waypoint?-1:i);renderMap();};g.onclick=pick;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick();}};
  });
  const me=el('g',{transform:`translate(${person.x} ${person.z}) rotate(${(180-getPerson().rotation.y*180/Math.PI).toFixed(1)})`},svg);el('path',{d:'M0,-1.3 L1,1 L0,.45 L-1,1Z',class:'map-me'},me);
  const badges=mapDialog.querySelector('.map-badges');badges.replaceChildren();
  stations.forEach((s,i)=>{const li=document.createElement('li');li.textContent=themes[i].name;li.dataset.earned=String(visited.has(i));badges.append(li);});
  mapDialog.querySelector('.map-ribbons').textContent=`粉紅絲帶 ${collected.size}／${spots.length}`;
  mapDialog.querySelector('.map-reward').textContent=rewarded?'希望之光已點亮 ✦':'集滿十站徽章與十二條絲帶，點亮希望之光';
  mapDialog.querySelector('.map-route').textContent=waypoint>=0?`導航中：${themes[waypoint].name}（再點一次取消）`:next>=0?`建議下一站：${themes[next].name}。點選站點可改設導航目的地。`:'十站都探索過了，自由散步吧！';
 }
 mapDialog.querySelector('.map-close').onclick=()=>mapDialog.close();
 document.querySelector('#map-open').onclick=()=>handleKey('m');

 // -- First-visit tutorial: 阿珠姨 walks over and teaches walking, chatting, the map and the stations --
 const guide=document.querySelector('#tutorial'),guideHost=hosts.find(h=>h.anchor==='start'&&h.own);
 const touch=matchMedia('(pointer:coarse)').matches;
 const STEPS=[
  ['走走看',touch?'按住左下方的方向鍵，帶島民往前走。':'按方向鍵或 W A S D 走路，按住 Shift 可以跑步。'],
  ['打個招呼',touch?'靠近阿珠姨，點選「和 阿珠姨 聊聊」。':'阿珠姨走過來了！靠近她，按 T 和她聊聊。'],
  ['看看地圖',touch?'點選「島嶼地圖」查看站點與粉紅絲帶，按右上角的 × 關閉。':'按 M 打開島嶼地圖，十個站點和粉紅絲帶都在上面，再按一次 M 關閉。'],
  ['出發闖關',touch?'跟著粉紅箭頭走進光圈，點選閱讀衛教的按鈕。':'跟著地上的粉紅箭頭走到下一站，走進光圈後按 E 閱讀衛教。']
 ];
 let step=phone||!guide||load('hopeTutorialDone',false)?-1:0,tutorialStart=null,visitedAtStep=visited.size,walkAge=0;
 function showStep(){
  if(step<0){if(guide)guide.hidden=true;return;}
  const [title,text]=STEPS[step];guide.querySelector('.tutorial-step').textContent=`新手教學 ${step+1}／${STEPS.length}・${title}`;guide.querySelector('p').textContent=text;guide.hidden=false;
 }
 function endTutorial(done){step=-1;save('hopeTutorialDone',true);showStep();if(done){playSound('complete');showBanner(banner,'祝你在希望島玩得開心','新手教學完成');}}
 function advance(from){
  if(step!==from)return;step++;if(step>=STEPS.length){endTutorial(true);return;}
  playSound('collect');if(step===1&&guideHost)walkHost(guideHost);if(step===3)visitedAtStep=visited.size;showStep();
 }
 // Walk a host along the walk grid until they stand about an arm's length from the player.
 function walkHost(h){
  const me=getPerson().position,from=grid.nearest(...h.p),to=grid.nearest(me.x,me.z);if(from<0||to<0)return;
  const path=[];for(const k of grid.route(from,to)){const q=grid.point(k);path.push(q);if(gap(q,[me.x,me.z])<1.1)break;}
  h.walk=path.length?{path,i:0}:null;
 }
 function stepHost(h,dt){
  const w=h.walk,target=w.path[w.i],d=gap(h.p,target),move=Math.min(d,1.1*dt);
  if(d>1e-3){h.avatar.person.rotation.y=Math.atan2(target[0]-h.p[0],target[1]-h.p[1]);h.p=[h.p[0]+(target[0]-h.p[0])/d*move,h.p[1]+(target[1]-h.p[1])/d*move];}
  if(gap(h.p,target)<.02&&++w.i>=w.path.length){h.walk=null;const me=getPerson().position;h.heading=Math.atan2(me.x-h.p[0],me.z-h.p[1]);}
  h.avatar.person.position.set(h.p[0],ground(...h.p),h.p[1]);h.avatar.update(dt,h.walk?1.1:0,'idle',h.phase);
 }
 guide?.querySelector('.tutorial-skip').addEventListener('click',()=>endTutorial(false));
 showStep();

 function handleKey(key){
  if(key==='m'){if(mapDialog.open)mapDialog.close();else{renderMap();mapDialog.showModal();advance(2);}return true;}
  if(key==='f'&&(riding||nearScooter)){riding?dismount():mount(nearScooter);promptKey='';return true;}
  if(key==='t'&&nearby&&!talk){startTalk(nearby);promptKey='';return true;}
  if(key==='e'&&getStation()>=0){openStation(getStation());advance(3);return true;}
  return false;
 }
 function update(dt,time){
  drawTrail(time);const person=getPerson(),p=[person.position.x,person.position.z];
  if(riding&&person!==rider)dismount();
  for(const r of ribbons){if(!r)continue;r.mesh.rotation.y+=dt*1.8;r.mesh.position.y=.62+.08*Math.sin(time*2.2+r.i);if(gap(r.p,p)<.75)collect(r);}
  for(const s of scooters)if(s!==riding)s.ring.material.opacity=.45+.3*Math.sin(time*3);
  for(const h of hosts){
   const busy=talk?.host===h;
   if(h.own&&h.walk)stepHost(h,dt);
   else if(h.own){const want=h.turnTo??h.heading,r=h.avatar.person.rotation;r.y+=Math.atan2(Math.sin(want-r.y),Math.cos(want-r.y))*Math.min(1,dt*6);h.avatar.update(dt,0,busy?'talk':'idle',h.phase);}
   h.marker.visible=!busy&&gap(h.p,p)<14;h.marker.position.set(h.p[0],ground(...h.p)+(h.own?2.05:2.45)*peopleScale+.06*Math.sin(time*2.4+h.phase),h.p[1]);
  }
  if(rewarded){if(aura.parent!==person)person.add(aura);aura.rotation.y+=dt;aura.children[0].material.opacity=.5+.25*Math.sin(time*2.5);}
  if(step===0){tutorialStart??=[...p];if(gap(tutorialStart,p)>1.5)advance(0);}
  if(step===1&&guideHost&&!guideHost.walk&&(walkAge+=dt)>2){walkAge=0;if(gap(guideHost.p,p)>2.5)walkHost(guideHost);}
  scanAge+=dt;if(scanAge>.2){scanAge=0;
   nearScooter=riding?null:scooters.find(s=>gap(s.p,p)<(s.type==='cart'?1.5:1.1))||null;
   let best=null,distance=1.9;for(const a of crowd.samples()){if(a.controlled)continue;const d=gap([a.x,a.z],p);if(d<distance){best=a;distance=d;}}
   for(const h of hosts){const d=gap(h.p,p)-.4;if(d<distance){best={host:h,name:h.name};distance=d;}}nearby=best;
   renderPrompt();
  }
  placeBubble();
 }
 renderStats();
 return {update,handleKey,check,speed:()=>riding?riding.kind.speed:1,get riding(){return !!riding;},get lift(){return riding?riding.kind.lift:0;},
  markers:()=>{const me=getPerson().position;return {hosts:hosts.map(h=>h.p),ribbons:ribbons.filter(Boolean).map(r=>r.p),vehicles:scooters.map(s=>({p:s===riding?[me.x,me.z]:s.p,color:s.kind.color,riding:s===riding}))};},
  audit:()=>({trail:trail.count,ribbons:spots.length,collected:collected.size,scooters:scooters.map(s=>s.p),types:scooters.map(s=>s.type),riding:!!riding,nearby:nearby?.name||null,hosts:hosts.map(h=>({name:h.name,role:h.role,p:h.p})),talking:!!talk,rewarded,ribbonSpots:spots,tutorial:step,guide:guideHost?.p})};
}
