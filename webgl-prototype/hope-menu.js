// One cross-page menu. On the island page it gathers the page's own controls into labeled groups
// (the elements are moved, not copied, so their handlers keep working). It closes after inactivity,
// but never during form entry.
if(new URLSearchParams(location.search).get('projection')!=='1'){
 if(document.querySelector('.join-main'))document.body.dataset.readingPage='true';
 const style=document.createElement('style');style.textContent=`
#hope-menu-toggle{position:fixed;right:20px;bottom:22px;z-index:120;min-height:48px;padding:12px 20px;border:1px solid #658476;border-radius:24px;background:#345e4f;color:#fff;font:600 14px system-ui;cursor:pointer;box-shadow:0 6px 24px #183b4329;transition:background .14s,transform .14s}
#hope-menu-toggle:active{transform:scale(.97)}
#hope-menu-toggle:focus-visible,#hope-drawer a:focus-visible,#hope-drawer button:focus-visible,#hope-drawer summary:focus-visible{outline:3px solid #bc6a87;outline-offset:2px}
#hope-drawer[hidden]{display:none}
#hope-drawer{position:fixed;right:20px;bottom:82px;width:min(360px,calc(100vw - 28px));max-height:calc(100dvh - 112px);overflow:auto;z-index:119;background:#fffdf5;color:#304d45;border:1px solid #a9bcae;border-radius:18px;padding:16px 18px 14px;box-shadow:0 12px 35px #183b4333;font:14px/1.5 system-ui}
#hope-drawer:not([hidden]){animation:hope-drawer-in .24s cubic-bezier(.22,1,.36,1)}
@keyframes hope-drawer-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#hope-drawer h2{font:600 17px system-ui;margin:0 0 4px}
#hope-drawer .menu-group{padding:12px 0;border-top:1px solid #dfe6dc}#hope-drawer .menu-group:first-of-type{border-top:0}
#hope-drawer h3,#hope-drawer summary{font:600 12px system-ui;letter-spacing:.06em;color:#6a7f75;margin:0 0 8px}
#hope-drawer summary{cursor:pointer;margin:0;padding:2px 0}#hope-drawer details[open] summary{margin-bottom:8px}
#hope-drawer .menu-buttons{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#hope-drawer .menu-buttons.two{grid-template-columns:1fr 1fr}
#hope-drawer .menu-buttons button,#hope-drawer .menu-buttons a{position:static;margin:0;width:100%;min-height:40px;padding:8px 6px;border:1px solid #cbd6c9;border-radius:10px;background:#fff;color:#304d45;font:13px system-ui;text-align:center;text-decoration:none;cursor:pointer;box-shadow:none;display:flex;align-items:center;justify-content:center}
#hope-drawer .menu-buttons button:hover,#hope-drawer .menu-buttons a:hover{background:#e7efe4}
#hope-drawer .menu-buttons [aria-pressed=true]{background:#974d65;border-color:#974d65;color:#fff}
#hope-drawer .menu-buttons a[aria-current=page]{background:#e3ecdf;font-weight:600}
#hope-drawer .menu-buttons .main{background:#345e4f;border-color:#345e4f;color:#fff}
#hope-drawer .menu-buttons .wish{background:#974d65;border-color:#974d65;color:#fff}
#hope-drawer .menu-buttons [hidden]{display:none}
#hope-drawer label{display:grid;gap:4px;margin:0 0 8px;font-size:12px;font-weight:600;color:#304d45}
#hope-drawer select{width:100%;padding:8px;border:1px solid #a9bcae;border-radius:8px;background:white;color:#304d45;font:13px system-ui}
#hope-drawer output{display:block;font-size:12px;color:#52685e!important}
#hope-drawer small{display:block;color:#7a8b83;font-size:11px;margin-top:8px}
body>header .kicker{display:none}
@media(prefers-reduced-motion:reduce){#hope-drawer,#hope-menu-toggle{animation:none!important;transition:none!important}}
@media(max-width:650px){body[data-reading-page=true]{padding-bottom:76px}body[data-reading-page=true]:after{content:'';position:fixed;bottom:0;left:0;right:0;height:76px;background:#edf1e8;border-top:1px solid #cbd6c9;z-index:118}body[data-reading-page=true] #hope-menu-toggle{bottom:12px;min-height:44px}#hope-menu-toggle{right:14px;bottom:18px}#hope-drawer{right:14px;bottom:78px}}`;
 document.head.append(style);
 const $=id=>document.getElementById(id),el=(tag,props={})=>Object.assign(document.createElement(tag),props);
 const toggle=el('button',{id:'hope-menu-toggle',type:'button',textContent:'功能選單'});toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','hope-drawer');
 const drawer=el('section',{id:'hope-drawer',hidden:true});drawer.setAttribute('aria-label','功能選單');drawer.append(el('h2',{textContent:'希望島功能'}));
 // A titled group of buttons/links/fields; missing elements are skipped, and an empty group is not shown.
 function group(title,items,{collapsed=false,columns=3}={}){
  items=items.filter(Boolean);if(!items.length)return;
  const box=collapsed?el('details',{className:'menu-group'}):el('div',{className:'menu-group'});
  box.append(collapsed?el('summary',{textContent:title}):el('h3',{textContent:title}));
  const buttons=items.filter(x=>x.matches('button,a')),fields=items.filter(x=>!x.matches('button,a'));
  if(buttons.length){const grid=el('div',{className:'menu-buttons'+(columns===2?' two':'')});grid.append(...buttons);box.append(grid);}
  box.append(...fields);drawer.append(box);
 }
 function link(url,text,className=''){const a=el('a',{href:url,textContent:text,className});if(location.pathname.endsWith('/'+url)||(url==='index.html'&&location.pathname.endsWith('/')))a.setAttribute('aria-current','page');if(/admin|projection/.test(url)){a.target='_blank';a.rel='noopener';}return a;}
 const field=id=>$(id)?.closest('label')||$(id);
 const nav=document.querySelector('nav[aria-label="觀看與光線"]'),detail=document.querySelector('.detail-controls');
 if(nav){
  const sound=$('sound-toggle');if(sound&&!sound.textContent.trim())sound.textContent='音效';
  $('education-open')?.classList.add('main');$('wish-open')?.classList.add('wish');
  group('島上活動',[$('education-open'),$('wish-open'),$('station-open'),$('station-enter'),$('reset'),$('night'),sound]);
  group('換個視角',[...nav.querySelectorAll('[data-view]'),$('camera-pan')]);
  group('探索臺灣',[field('sight'),field('zone')]);
  group('我的角色',[field('character'),field('avatar-action'),$('avatar-wave')],{collapsed:true});
  group('願望星空回放',[$('replay-start'),$('replay-record'),$('replay-stop'),field('replay-kind'),field('replay-seconds'),field('replay-source')],{collapsed:true});
  group('展示設定（模擬島民）',[field('population'),field('resident-follow'),$('crowd-status')],{collapsed:true});
  nav.hidden=true;if(detail)detail.hidden=true;
 }
 group('其他入口',[link('index.html','入口首頁'),link('wish.html','許願'),link('wish.html?mode=fulfil','還願'),link('resident-setup.html','角色設定'),link('island-projection.html','大螢幕投影'),link('taiwan-study.html','自由逛島')],{collapsed:!!nav});
 group('工作人員',[link('event-join.html','參加今日活動'),link('mobile-controller.html','手機搖桿'),link('education-admin.html','衛教與活動管理')],{collapsed:true});
 drawer.append(el('small',{textContent:'閒置 8 秒會自動收起；正在填寫或選擇時會保持開啟。'}));
 document.body.append(drawer,toggle);
 let timer;function close(){drawer.hidden=true;toggle.setAttribute('aria-expanded','false');if(drawer.contains(document.activeElement))toggle.focus();clearTimeout(timer);}
 function schedule(){clearTimeout(timer);timer=setTimeout(()=>{if(drawer.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select,[contenteditable]'))schedule();else close();},8000);}
 toggle.onclick=()=>{if(!drawer.hidden){close();return;}drawer.hidden=false;toggle.setAttribute('aria-expanded','true');schedule();};
 for(const event of ['pointermove','keydown','input','change','toggle'])drawer.addEventListener(event,schedule,true);
 document.addEventListener('pointerdown',e=>{if(!drawer.contains(e.target)&&e.target!==toggle)close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
}
