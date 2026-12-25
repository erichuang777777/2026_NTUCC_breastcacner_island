import {wishCSV} from './hope-wish-export.js';
import qrcode from './vendor/qrcode.mjs';
import {educationStations} from './hope-education.js?v=17';
const $=id=>document.getElementById(id),statuses={draft:'草稿',review:'待審閱',published:'已發布',archived:'已下架'};
let articles=[],selected=null,files=[],dirty=false,configured=false,cloud=false,chunkedUploads=false;
function message(text,error=false){$('message').textContent=text;$('message').dataset.error=String(error);}
async function api(path,method='GET',data){const r=await fetch('/api/'+path,{method,headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const b=await r.json();if(!r.ok)throw Error(b.error||'服務暫時無法使用。');return b;}
async function run(fn){document.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();}catch(e){message(e.message,true);}finally{document.querySelectorAll('button').forEach(b=>b.disabled=false);}}
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function canLeave(){return !dirty||confirm('還有尚未儲存的變更。要放棄這些變更嗎？');}
function payload(){return {title:$('title').value,category:$('category').value==='__multiple__'?selected.stations:Number($('category').value),body:$('body').value,references:$('references').value,attachments:files.map(f=>f.id),version:selected?.version};}
function list(){const query=$('search').value.trim().toLowerCase(),station=$('filter-station').value,status=$('filter-status').value;
 const filtered=articles.filter(a=>(!query||(a.title+' '+a.body).toLowerCase().includes(query))&&(!station||a.stations.includes(Number(station)))&&(!status||a.status===status));
 $('article-list').replaceChildren();$('list-count').textContent=`${filtered.length} 篇文章`;
 for(const a of filtered){const button=node('button');button.type='button';button.setAttribute('aria-current',String(selected?.id===a.id));button.append(node('strong',a.title),node('small',`${statuses[a.status]}${a.hasPublished&&a.status!=='published'?'・另有線上版本':''} · ${a.stations.map(i=>educationStations[i].name).join('、')}`));button.onclick=()=>{if(canLeave())edit(a);};$('article-list').append(button);}
 if(!filtered.length)$('article-list').append(node('p','沒有符合條件的文章。可調整篩選，或新增一篇文章。','hint'));
}
function fileList(){$('file-list').replaceChildren();for(const f of files){const row=node('div',undefined,'file-row'),a=node('a',`${f.name}（${Math.ceil(f.size/1024)} KB）`);a.href='/api/files/'+f.id;a.target='_blank';a.rel='noopener';const remove=node('button','移除');remove.type='button';remove.setAttribute('aria-label','移除附件 '+f.name);remove.onclick=()=>{files=files.filter(x=>x.id!==f.id);dirty=true;fileList();};row.append(a,remove);$('file-list').append(row);}}
function edit(a=null){selected=a?structuredClone(a):null;files=a?.files?structuredClone(a.files):[];dirty=false;$('editor-empty').hidden=true;$('article-form').hidden=false;$('editor-heading').textContent=a?'編輯衛教文章':'新增衛教文章';$('article-status').textContent=a?`${statuses[a.status]} · 版本 ${a.version}`:'尚未儲存';$('publication-note').textContent=a?.hasPublished?'島上保留已發布版本；儲存草稿不會直接更動線上文章。':'這篇文章尚未發布到島上。';for(const id of ['title','body','references'])$(id).value=a?.[id]||'';$('category').querySelector('[value="__multiple__"]')?.remove();if(a?.stations.length>1){$('category').add(new Option(a.stations.map(i=>educationStations[i].name).join('、')+'（既有類別）','__multiple__'));$('category').value='__multiple__';}else $('category').value=a?.stations.length?String(a.stations[0]):'';$('attachment-details').open=false;$('unpublish').hidden=!a?.hasPublished;$('history').hidden=!a;$('history').open=false;$('revision-list').replaceChildren();fileList();list();}
async function reload(){articles=(await api('admin/articles')).articles;list();}
async function save(){if(!$('article-form').reportValidity())throw Error('請完成標題與類別。');const a=await api('admin/articles'+(selected?'/'+selected.id:''),selected?'PATCH':'POST',{...payload(),status:'draft'});await reload();edit(a);message('草稿已儲存。');return a;}
async function auth(){const state=await api('admin/session');configured=state.configured;cloud=!!state.cloud;chunkedUploads=!!state.chunkedUploads;$('login-panel').hidden=state.authenticated;$('workspace').hidden=!state.authenticated;$('logout').hidden=!state.authenticated;$('login-form').hidden=state.authenticated;$('login-title').textContent=configured?'登入管理介面':'設定管理密碼';$('login-copy').textContent=configured?'登入後即可管理衛教文章與當日活動。':cloud?'請由部署管理者完成管理登入設定。':'首次使用，請在這台電腦設定管理密碼。';$('login-submit').textContent=configured?'登入':'設定密碼並開始';$('password').autocomplete=configured?'current-password':'new-password';$('event-date').value=state.today;if(state.authenticated)await reload();}
$('login-form').onsubmit=e=>{e.preventDefault();run(async()=>{await api('admin/'+(configured?'login':'setup'),'POST',{password:$('password').value});$('password').value='';message('已登入管理介面。');await auth();});};
$('logout').onclick=()=>{if(canLeave())run(async()=>{await api('admin/logout','POST',{});dirty=false;selected=null;hideKey();await auth();message('已登出。');});};
for(const station of educationStations){$('filter-station').add(new Option(station.name,String(station.id)));$('category').add(new Option(station.name,String(station.id)));}
for(const id of ['search','filter-station','filter-status'])$(id).addEventListener('input',list);
$('new-article').onclick=()=>{if(canLeave()){edit();$('title').focus();}};
$('article-form').addEventListener('input',()=>dirty=true);$('article-form').onsubmit=e=>{e.preventDefault();run(()=>save());};
$('publish').onclick=()=>run(async()=>{if(dirty||!selected)await save();const a=await api(`admin/articles/${selected.id}/publish`,'POST',{version:selected.version});await reload();edit(a);message('已發布。病人開啟科別清單時會讀到這個版本。');});
$('unpublish').onclick=()=>run(async()=>{if(!canLeave()||!confirm('下架後，病人將無法從科別清單讀到這篇文章。確定下架嗎？'))return;const a=await api(`admin/articles/${selected.id}/unpublish`,'POST',{version:selected.version});await reload();edit(a);message('文章已下架，內容仍保留在管理介面。');});
$('attachment').onchange=()=>run(async()=>{const input=$('attachment'),file=input.files[0];if(!file)return;try{if(file.size>12*1024*1024)throw Error('附件超過 12 MB，請先縮小檔案。');if(dirty||!selected)await save();let attachment;const read=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('無法讀取檔案。'));reader.readAsDataURL(blob);});if(chunkedUploads){const upload=await api(`admin/articles/${selected.id}/uploads`,'POST',{name:file.name,size:file.size});for(let i=0;i<upload.chunks;i++){message(`附件上傳中 ${i+1}/${upload.chunks}`);await api(`admin/uploads/${upload.id}/${i}`,'POST',{data:await read(file.slice(i*upload.chunkSize,(i+1)*upload.chunkSize))});}attachment=await api(`admin/uploads/${upload.id}/complete`,'POST',{});}else attachment=await api(`admin/articles/${selected.id}/attachments`,'POST',{name:file.name,data:await read(file)});files.push(attachment);dirty=true;await save();message('附件已加入草稿，發布後才會對病人開放。');}finally{input.value='';}});
$('history').ontoggle=()=>{if($('history').open&&selected)run(async()=>{const {revisions}=await api(`admin/articles/${selected.id}/revisions`);$('revision-list').replaceChildren();for(const r of revisions){const row=node('div',undefined,'revision-row'),button=node('button','還原為草稿');button.type='button';row.append(node('span',`版本 ${r.version} · ${new Date(r.created_at).toLocaleString('zh-TW')}`),button);button.onclick=()=>{if(canLeave())run(async()=>{const a=await api(`admin/articles/${selected.id}/restore`,'POST',{version:selected.version,revision:r.id});await reload();edit(a);message('已還原為草稿；發布後才會更新島上內容。');});};$('revision-list').append(row);}if(!revisions.length)$('revision-list').append(node('p','目前沒有更早的版本。','hint'));});};
$('preview').onclick=()=>{const p=payload();$('preview-content').replaceChildren(node('h3',p.title||'尚未命名'),node('p',p.body,'article-body'),node('h3','參考資料'),node('p',p.references,'article-body'));for(const f of files){const a=node('a',f.name);a.href='/api/files/'+f.id;a.target='_blank';a.rel='noopener';$('preview-content').append(a,document.createElement('br'));}$('preview-dialog').showModal();};$('close-preview').onclick=()=>$('preview-dialog').close();
let entryURL='';
function makeQR(url){const qr=qrcode(0,'M');qr.addData(url);qr.make();return qr.createSvgTag({cellSize:6,margin:24,scalable:true});}
async function events(){
 const entry=await api('admin/entry');entryURL=entry.url||'';$('entry-url').value=entryURL;
 $('entry-note').textContent=entry.cloud?'使用手機掃描活動 QR Code 即可加入，不必連上展示電腦的 Wi-Fi。':entry.localOnly?'服務目前僅接受本機連線，請先啟用區域網路服務再讓手機掃描。':'手機請與展示電腦連上同一個 Wi-Fi；使用院內公開網址時，請在下方更新入口位址。';
 const {events:items}=await api('admin/events');$('event-list').replaceChildren();
 for(const e of [{id:'open',title:'常駐希望島'},...items]){
  const permanent=e.id==='open';
  const section=node('article',undefined,'event-item');
  section.append(node('h3',e.title),node('p',permanent?'全天開放，固定 QR Code 可重複使用。參加人數與答題紀錄不列入指定場次。':`${e.date} · ${e.status==='open'?'開放':'已關閉'} · ${e.joined} 人參加／${e.completed} 人通關`));
  if(entryURL){const url=new URL('/resident-setup.html',entryURL);url.searchParams.set('event',e.id);const svg=makeQR(url.href),qr=node('div',undefined,'event-qr');qr.innerHTML=svg;qr.setAttribute('role','img');qr.setAttribute('aria-label',e.title+'：掃描設定角色');
   const a=node('a','開啟角色設定','button');a.href=url.href;a.target='_blank';a.rel='noopener';
   const enlarge=node('button','放大 QR Code');enlarge.onclick=()=>{$('qr-title').textContent=e.title;$('qr-image').innerHTML=svg;$('qr-link').href=url.href;$('qr-link').textContent=url.href;$('qr-dialog').showModal();};
   const download=node('button','下載 QR Code');download.onclick=()=>{const blob=new Blob([svg],{type:'image/svg+xml'}),href=URL.createObjectURL(blob),link=node('a');link.href=href;link.download=permanent?'hope-island-open.svg':'hope-island-'+e.date+'-'+e.id.slice(0,8)+'.svg';link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);};
   section.append(qr,node('p','掃描 → 設定角色 → 加入希望島 → 三題闖關','hint'),a,enlarge,download);
  }else section.append(node('p','請先設定手機可連線的入口網址。','hint'));
  $('event-list').append(section);
  if(permanent)continue;
  const toggle=node('button',e.status==='open'?'結束活動':'重新開放');toggle.onclick=()=>run(async()=>{await api('admin/events/'+e.id,'PATCH',{status:e.status==='open'?'closed':'open'});await events();message('活動狀態已更新。');});section.append(toggle,quizStatistics(e));
 }
}
$('entry-form').onsubmit=e=>{e.preventDefault();run(async()=>{await api('admin/entry','PATCH',{url:$('entry-url').value});await events();message('入口網址已更新，請重新下載活動 QR Code。');});};
$('close-qr').onclick=()=>$('qr-dialog').close();
function tab(name){if(!canLeave())return;dirty=false;for(const id of ['articles','events','api','wishes']){$(id+'-panel').hidden=id!==name;$(id+'-tab').setAttribute('aria-pressed',String(id===name));}if(name!=='api')hideKey();if(name==='events')run(events);if(name==='api')run(loadKeys);if(name==='wishes')run(loadWishes);if(name==='articles'&&selected)edit(articles.find(a=>a.id===selected.id));}
$('events-tab').onclick=()=>tab('events');$('wishes-tab').onclick=()=>tab('wishes');$('articles-tab').onclick=()=>tab('articles');$('api-tab').onclick=()=>tab('api');
function hideKey(){$('key-value').value='';$('new-key').hidden=true;}
async function loadKeys(){const {keys}=await api('admin/api-keys');$('key-list').replaceChildren();for(const key of keys){const row=node('div',undefined,'file-row');row.append(node('span',key.label+' · '+key.prefix+'…'+(key.revoked_at?' · 已撤銷':'')));if(!key.revoked_at){const revoke=node('button','撤銷');revoke.type='button';revoke.onclick=()=>run(async()=>{await api('admin/api-keys/'+key.id,'DELETE');hideKey();await loadKeys();message('金鑰已撤銷，該 Agent 將無法再存取。');});row.append(revoke);}$('key-list').append(row);}if(!keys.length)$('key-list').textContent='尚未建立 Agent 金鑰。';}
$('key-form').onsubmit=e=>{e.preventDefault();run(async()=>{const result=await api('admin/api-keys','POST',{label:$('key-label').value});$('key-value').value=result.key;$('new-key').hidden=false;$('key-label').value='';await loadKeys();message('金鑰已建立，只會顯示這一次。');});};
$('hide-key').onclick=hideKey;$('copy-key').onclick=()=>run(async()=>{if(navigator.clipboard){await navigator.clipboard.writeText($('key-value').value);message('金鑰已複製。');}else{$('key-value').focus();$('key-value').select();message('已選取金鑰，請按複製。');}});
$('api-example').textContent='POST '+location.origin+'/api/agent/articles\nAuthorization: Bearer YOUR_API_KEY\nContent-Type: application/json\n\n'+JSON.stringify({title:'文章標題',category:educationStations[0].name,body:'衛教內文',references:'來源名稱或網址'},null,2);
$('event-form').onsubmit=e=>{e.preventDefault();run(async()=>{const event=await api('admin/events','POST',{title:$('event-title').value,date:$('event-date').value});message(`「${event.title}」入口 QR Code 已建立，掃描後即可設定角色。`);$('event-title').value='';await events();});};$('refresh-events').onclick=()=>run(events);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});run(auth);
function quizStatistics(event){
 const details=node('details',undefined,'quiz-stats'),summary=node('summary','答題統計'),content=node('div'),refresh=node('button','更新答題統計');refresh.type='button';details.append(summary,content,refresh);let loading=false;
 const percent=n=>n===null?'尚無紀錄':n+'%';
 async function load(){if(loading)return;loading=true;refresh.disabled=true;content.textContent='正在取得答題統計…';try{
 const data=await api('admin/events/'+event.id+'/stats');content.replaceChildren();const overview=node('div',undefined,'quiz-stat-summary');
 for(const [label,value] of [['作答正確率',percent(data.accuracy)],['首次作答正確率',percent(data.firstAccuracy)],['通關人數',data.completed+' / '+data.joined]]){const p=node('p',label);p.append(node('strong',value));overview.append(p);}content.append(overview,node('p',`正確率：${data.correct} 次答對 ÷ ${data.attempts} 次有效作答（含重試）。首次作答：${data.firstCorrect} 次答對 ÷ ${data.firstCount} 筆首次紀錄。同一筆網路重送只計一次。`,'hint'));
 if(data.untrackedAttempts)content.append(node('p',`有 ${data.untrackedAttempts} 次舊版作答未記錄題目明細，不納入正確率；舊參加者的首次作答若無法確認，也不推算。`,'hint'));
 for(const item of data.questions){const section=node('section',undefined,'quiz-stat-question');section.append(node('h4',`第 ${item.index+1} 題｜${item.prompt}`),node('p',`${item.people} 人作答 · ${item.attempts} 次作答 · 正確率 ${percent(item.accuracy)} · 首次 ${percent(item.firstAccuracy)}`));if(item.accuracy!==null){const bar=node('progress');bar.max=100;bar.value=item.accuracy;bar.setAttribute('aria-label',`第 ${item.index+1} 題正確率 ${item.accuracy}%`);section.append(bar);}const options=node('ul',undefined,'quiz-stat-options');for(const option of item.choices){const li=node('li');li.append(node('strong',`${option.label} · ${option.count} 次${option.correct?' · 正解':''}`),document.createTextNode(option.text));options.append(li);}section.append(options);content.append(section);}
 }catch(error){content.textContent=error.message;}finally{loading=false;refresh.disabled=false;}}
 details.addEventListener('toggle',()=>{if(details.open)load();});refresh.onclick=load;return details;
}

async function loadWishes(){
 const {lit=0,completed=0,archived=0}=await api('admin/wishes');
 const total=lit+completed+archived;
 $('wish-stats').textContent=`共 ${total.toLocaleString()} 筆，點亮中 ${lit} 筆，已還願 ${completed+archived} 筆（含已封存 ${archived} 筆）。`;
 return {lit,completed,archived};
}
$('refresh-wishes').onclick=()=>run(loadWishes);
async function backupWishes(format){
 const status=$('backup-status');
 status.textContent='正在準備備份…';
 try{
  const counts=await loadWishes(),rows=[];
  let after='';
  do{
   const page=await api('admin/wishes?after='+encodeURIComponent(after));
   rows.push(...page.wishes);
   after=page.next;
   status.textContent=`已讀取 ${rows.length.toLocaleString()} 筆…`;
  }while(after);
  const current=await loadWishes();
  for(const key of Object.keys(counts)){
   if(current[key]!==counts[key]||rows.filter(w=>w.status===key).length!==counts[key])
    throw Error('備份期間願望有異動，請重新下載。');
  }
  const now=new Date(),date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(now);
  const csv=format==='csv';
  const content=csv?wishCSV(rows):JSON.stringify({exportedAt:now.toISOString(),wishes:rows},null,2);
  const a=node('a');
  a.href=URL.createObjectURL(new Blob([content],{type:csv?'text/csv;charset=utf-8':'application/json'}));
  a.download=`希望島願望備份-${date}.${format}`;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  status.textContent=`已送出 ${rows.length.toLocaleString()} 筆紀錄的下載要求，請到下載資料夾確認檔案。`;
 }catch(error){status.textContent='未產生備份。'+error.message;throw error;}
}
$('backup-wishes').onclick=()=>run(()=>backupWishes('csv'));
$('backup-json').onclick=()=>run(()=>backupWishes('json'));
$('clear-wishes').onsubmit=e=>{e.preventDefault();const phrase=$('clear-confirm').value.trim();if(phrase!=='清空所有願望'){message('請完整輸入「清空所有願望」。',true);return;}
 if(!confirm('確定要清空所有願望嗎？這個動作無法復原。'))return;
 run(async()=>{const {deleted}=await api('admin/wishes','DELETE',{confirm:phrase});$('clear-confirm').value='';await loadWishes();message(`已清空 ${deleted.toLocaleString()} 個願望。島上的星空會在幾秒內同步。`);});};
