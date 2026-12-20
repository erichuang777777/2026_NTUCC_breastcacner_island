import {createCloudWishStore} from './hope-wish-cloud.js';

// Phone entry for making a wish and for fulfilling (還願) one. Wishes belong to the server's wisher cookie,
// which is also a short 還願碼: typing it (or opening a link with #key=) on another phone brings the wishes along.
// No name, phone number or e-mail is asked for; the card image and calendar file are made on the phone.
const $=id=>document.getElementById(id);
const islands=[['病理科','微觀花園'],['影像醫學','光影觀察所'],['腫瘤內科','陪伴庭院'],['腫瘤外科','綠蔭照護站'],['整形外科','重建花園'],['放射腫瘤科','星光庭院'],['心臟科','心律水庭'],['家庭醫學科','日常小屋'],['復健科','活力步道'],['生育保存','種子溫室']];
const mode=new URLSearchParams(location.search).get('mode')==='fulfil'?'fulfil':'make';
const message=$('message'),say=text=>{message.textContent=text;};
const store=createCloudWishStore(localStorage,{onChange:render});

for(const a of document.querySelectorAll('[data-mode]'))if(a.dataset.mode===mode)a.setAttribute('aria-current','page');
$(mode).hidden=false;
if(mode==='fulfil'){$('title').textContent='願望實現了嗎？';$('subtitle').textContent='還願的星星會化成流星，劃過大螢幕的夜空。';document.title='還願｜臺大癌醫・希望之島';}

$('wish-island').append(...islands.map(([name,place],i)=>new Option(`${name}・${place}`,i)));
$('wish-island').value=String(Math.floor(Math.random()*islands.length));
$('wish-text').oninput=()=>{$('count').textContent=$('wish-text').value.length;};
let saving=false;
$('wish-form').onsubmit=async event=>{
 event.preventDefault();if(saving)return;
 const text=$('wish-text').value.trim();if(!text)return;
 const id='wish-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 saving=true;say('正在把願望送上天空…');const submit=event.submitter;if(submit)submit.disabled=true;
 try{
  const wish=await store.add(text,Number($('wish-island').value),id);
  if(!wish)throw Error('願望尚未保存成功，請稍後再試；文字仍為你保留。');
  $('wish-text').value='';$('count').textContent='0';$('wish-form').hidden=true;$('made').hidden=false;say('');
  if(store.mode==='cloud')showKey(await loadKey(),'key-card');
 }catch(error){say(error.message);}finally{saving=false;if(submit)submit.disabled=false;}
};
$('again').onclick=()=>{$('made').hidden=true;$('wish-form').hidden=false;$('wish-text').focus();};

let wishKey='';
async function keyRequest(data={}){const r=await fetch('/api/wishes/key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});const b=await r.json().catch(()=>({}));if(!r.ok)throw Error(b.error||'還願碼暫時無法使用，請稍後再試。');return b.key;}
async function loadKey(){try{wishKey||=await keyRequest();}catch{}return wishKey;}
function showKey(key,id){if(!key)return;for(const el of document.querySelectorAll('[data-key]'))el.textContent=key;$(id).hidden=false;}
const fulfilLink=key=>`${location.origin}${location.pathname}?mode=fulfil#key=${key}`;

$('claim-form').onsubmit=async event=>{event.preventDefault();await claim($('claim-key').value);};
async function claim(raw){
 say('正在找回願望…');
 try{wishKey=await keyRequest({key:raw});$('claim-key').value='';$('claim').open=false;await store.refresh();say('找到了！這支手機現在也能還願了。');}
 catch(error){say(error.message);}
}
const hashKey=new URLSearchParams(location.hash.slice(1)).get('key');
if(hashKey){history.replaceState(null,'',location.pathname+location.search);if(mode==='fulfil')claim(hashKey);}

// Reminder: an .ics file the phone's own calendar opens; nothing is sent anywhere.
$('add-calendar').onclick=()=>{
 const months=Number($('remind-after').value),day=new Date();day.setMonth(day.getMonth()+months);
 const date=d=>d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0'),esc=t=>t.replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');
 const link=fulfilLink(wishKey),text=`願望實現了嗎？打開希望之島「還願」，讓你的星星化成流星。\n${link}\n還願碼：${wishKey}`;
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NTUCC Hope Island//ZH-TW','BEGIN:VEVENT',`UID:${Date.now()}-${crypto.getRandomValues(new Uint32Array(1))[0]}@hope-island`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').slice(0,15)}Z`,`DTSTART;VALUE=DATE:${date(day)}`,'SUMMARY:回希望島看看我的願望星 🌟',`DESCRIPTION:${esc(text)}`,`URL:${link}`,'BEGIN:VALARM','TRIGGER:PT10H','ACTION:DISPLAY','DESCRIPTION:回希望島看看我的願望星','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
 save(new Blob([ics],{type:'text/calendar'}),'希望島還願提醒.ics');say(`已建立 ${months===12?'一年':months===6?'半年':months+' 個月'}後的行事曆提醒，請在行事曆裡按「加入」。`);
};
$('copy-link').onclick=async()=>{const link=fulfilLink(wishKey);try{await navigator.clipboard.writeText(link);say('已複製還願連結，可以貼到備忘錄或傳給自己。');}catch{prompt('請複製這個還願連結：',link);}};
$('save-card').onclick=async()=>{const blob=await cardImage(wishKey),file=new File([blob],'希望島願望小卡.png',{type:'image/png'});
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'希望島願望小卡'});return;}catch(error){if(error.name==='AbortError')return;}}
 save(blob,file.name);say('願望小卡已存好。');};
function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
function cardImage(key){
 const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d'),font='"PingFang TC","Noto Sans TC",system-ui,sans-serif';
 const sky=g.createLinearGradient(0,0,0,1350);sky.addColorStop(0,'#1b2d3f');sky.addColorStop(1,'#4d7083');g.fillStyle=sky;g.fillRect(0,0,1080,1350);
 let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;g.fillStyle='#fff8e8';for(let i=0;i<90;i++){g.globalAlpha=.3+rnd()*.6;g.beginPath();g.arc(rnd()*1080,rnd()*820,1+rnd()*2.6,0,7);g.fill();}g.globalAlpha=1;
 g.textAlign='center';g.fillStyle='#fdf6e3';g.font=`500 40px ${font}`;g.fillText('臺大癌醫・希望之島',540,150);g.font='150px serif';g.fillText('🌟',540,380);
 g.font=`700 64px ${font}`;g.fillText('我的願望星',540,500);
 g.fillStyle='#fffdf5';g.beginPath();g.roundRect(110,580,860,300,36);g.fill();g.fillStyle='#71827d';g.font=`500 38px ${font}`;g.fillText('還願碼',540,660);
 g.fillStyle='#2f4744';g.font='700 92px ui-monospace,Menlo,monospace';g.fillText(key,540,800);
 g.fillStyle='#fdf6e3';g.font=`400 38px ${font}`;['願望實現的那天','打開希望之島「還願」，輸入這組碼，','讓星星化成流星。'].forEach((t,i)=>g.fillText(t,540,990+i*58));
 g.font=`400 30px ${font}`;g.globalAlpha=.8;g.fillText(location.host+location.pathname.replace(/[^/]*$/,'')+'wish.html?mode=fulfil',540,1250);
 return new Promise(r=>c.toBlob(r,'image/png'));
}

function render(){
 if(mode!=='fulfil')return;
 const list=$('wish-list'),mine=store.wishes.filter(w=>w.canEdit!==false&&w.text).reverse();list.replaceChildren();
 if(store.mode==='connecting'){list.innerHTML='<p class="hint">正在連接希望星空…</p>';return;}
 if(!store.persistent&&store.mode==='cloud'){const p=document.createElement('p');p.className='hint';p.textContent='希望星空暫時連不上，請稍後再試。';list.append(p);}
 if(!mine.length){$('my-key').hidden=true;$('claim').open=store.mode==='cloud';const p=document.createElement('p');p.className='hint';p.innerHTML='這支手機還沒有願望。換過手機的話，請在下方輸入還願碼；或是<a href="wish.html">先去許一個願望</a>。';list.append(p);return;}
 if(store.mode==='cloud')loadKey().then(key=>showKey(key,'my-key'));
 for(const w of mine){
  const row=document.createElement('article'),text=document.createElement('p');row.className='wish-row';text.textContent=w.text;row.append(text);
  if(w.status==='lit'){
   const button=document.createElement('button');button.type='button';button.textContent='還願';
   button.onclick=async()=>{button.disabled=true;try{if(await store.complete(w.id)){say('謝謝你回來分享！你的星星正化成流星劃過夜空。');render();}}catch(error){say(error.message);button.disabled=false;}};
   row.append(button);
  }else{const done=document.createElement('small');done.textContent=w.status==='completed'?'🌠 已還願':'已留在星空';row.append(done);}
  list.append(row);
 }
}
setInterval(()=>{if(!document.hidden&&mode==='fulfil')store.refresh();},5000);
window.hopeWishPage={audit:()=>({mode,storeMode:store.mode,key:wishKey,wishes:store.wishes.filter(w=>w.canEdit!==false).map(w=>({id:w.id,status:w.status}))})};
