import {cats,collect,bloomState,bloomGoal} from './hope-exploration.js?v=1';

function element(tag,parent,text='',cls=''){
 const node=document.createElement(tag);node.className=cls;node.textContent=text;parent.append(node);return node;
}
function downloadCard(photo,name){
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=910;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff9ea';ctx.fillRect(0,0,1200,910);
 ctx.drawImage(photo,35,35,1130,750);
 ctx.fillStyle='#244e46';ctx.font='bold 46px system-ui';ctx.fillText(name,52,861);
 ctx.textAlign='right';ctx.fillStyle='#a04462';ctx.font='bold 29px system-ui';ctx.fillText('希望之島  /  TAIWAN',1140,840);
 ctx.font='22px system-ui';ctx.fillText(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date()),1140,875);
 const link=document.createElement('a');link.download='希望之島-'+name+'.png';link.href=canvas.toDataURL();link.click();
}
export function createPassport({host,stations=[],sights=[],visited=new Set(),identity='',onOpen}){
 const key='hopePassport:'+identity;
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key))||{};}catch{}
 const restore=(name,max)=>new Set(Array.isArray(saved[name])?saved[name].filter(i=>Number.isInteger(i)&&i>=0&&i<max):[]);
 const found=restore('cats',cats.length),cards=restore('cards',sights.length);
 if(identity)visited=restore('stamps',stations.length);
 const toast=element('div',document.body);toast.id='passport-toast';toast.hidden=true;toast.setAttribute('role','status');
 let timer,last,local=false,position,level=0,canSave=true;
 function notify(message){
  clearTimeout(timer);toast.textContent=message;toast.hidden=false;timer=setTimeout(()=>toast.hidden=true,3600);
 }
 function bloom(){
  notify(local?'十站集章完成！希望樹開花了':'希望樹開花了！謝謝大家一起完成 '+bloomGoal+' 關');
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(let i=0;i<68;i++){
   const petal=element('i',document.body,'','hope-petal'),size=9+Math.random()*13;
   Object.assign(petal.style,{width:size+'px',height:size*.68+'px',left:(Math.random()*112-12)+'vw',background:['#ffb2cc','#fff2de','#fc84ad'][i%3],animationDelay:Math.random()*2+'s',animationDuration:3+Math.random()*3+'s'});
   setTimeout(()=>petal.remove(),8200);
  }
 }
 let button,dialog,treeText,meter;
 function summary(){
  if(!button)return;
  button.textContent='希望護照　'+visited.size+'／10 站';
  if(meter){meter.value=level;treeText.textContent=(local?'我的探索':'今日全島')+' · 希望樹 '+level+'／'+bloomGoal+'　累計 '+(last??0)+(local?' 站':' 關');}
 }
 function progress(count,personal=false){
  if(count===last&&local===personal)return;
  const state=bloomState(count,local===personal?last:null);local=personal;level=state.level;last=count;summary();
  if(state.celebrate)bloom();
 }
 function open(){
  onOpen?.();dialog.replaceChildren();
  const head=element('div',dialog,'','book-head');
  element('h2',head,'希望之島護照');
  element('button',head,'關閉').onclick=()=>dialog.close();
  const panel=element('div',dialog,'','tree-panel');
  treeText=element('strong',panel);meter=element('progress',panel);meter.max=bloomGoal;meter.setAttribute('aria-label','希望樹成長');summary();
  element('p',panel,local?'走訪十座照護站，讓院前的希望樹開花。':'今天每答對一關就能幫希望樹成長。全島每累積 10 關，花瓣就會飄落。');
  element('h3',dialog,'照護足跡　'+visited.size+'／10');
  const grid=element('div',dialog,'','stamp-grid');
  stations.forEach((s,i)=>element('div',grid,(visited.has(i)?'✓ ':'')+s.name,'seal'+(visited.has(i)?' earned':'')));
  element('h3',dialog,'尋找島貓　'+found.size+'／5');
  element('p',dialog,'走到貓咪身旁就能收集腳印。方向以地圖上方為北。');
  const list=element('div',dialog,'','cat-list');
  const distance=([x,z])=>position?Math.hypot(x-position.x,z-position.z):0;
  cats.forEach(({name,hint,point},i)=>{
   const row=element('div',list,'','cat-row');element('b',row,name);
   element('span',row,found.has(i)?'✓ 已相遇':hint+' · '+Math.ceil(distance(point))+' 公尺');
  });
  element('h3',dialog,'地標明信片　'+cards.size+'／5');
  element('p',dialog,'靠近地標自動收藏，點選已收藏的照片即可下載。');
  const deck=element('div',dialog,'','card-grid');
  sights.forEach(({name,point},i)=>{
   const b=element('button',deck);b.disabled=true;
   if(cards.has(i)){
    const img=element('img',b);img.alt=name;
    img.onload=()=>{b.disabled=false;};img.onerror=()=>{b.textContent='照片載入失敗，請重新開啟護照';};img.src='assets/postcards/'+i+'.png';
    b.onclick=()=>downloadCard(img,name);element('span',b,'下載 '+name);
   }else b.textContent=name+' · '+Math.ceil(distance(point))+' 公尺';
  });
  element('p',dialog,canSave?'收藏保存在這個瀏覽器。':'瀏覽器無法儲存，關閉後可能失去收藏。');
  dialog.showModal();
 }
 if(host){
  button=element('button',host);button.id='passport-open';button.type='button';button.onclick=open;
  dialog=element('dialog',document.body);dialog.id='passport';dialog.setAttribute('aria-label','希望之島護照');summary();
 }
 function visit(p){
  if(!button||!p)return;
  position=p;
  const stamps=[];
  if(identity)stations.forEach(({x,z,r},i)=>{if(!visited.has(i)&&Math.hypot(x-p.x,z-p.z)<=r){visited.add(i);stamps.push(i);}});
  const kittens=collect(p,cats,1.65,found),photos=collect(p,sights,3.1,cards);
  if(!kittens.length&&!photos.length&&!stamps.length)return;
  try{localStorage.setItem(key,JSON.stringify({cats:[...found],cards:[...cards],stamps:identity?[...visited]:undefined}));}catch{canSave=false;}
  summary();
  const message=[...stamps.map(i=>stations[i].name+' 集章成功'),...kittens.map(i=>'找到島貓「'+cats[i].name+'」'),...photos.map(i=>'收到「'+sights[i].name+'」明信片')];
  notify(message.join('・'));
 }
 return {progress,visit,summary,active:()=>!!dialog?.open};
}
