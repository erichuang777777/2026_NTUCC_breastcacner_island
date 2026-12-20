// Pick character colours by tapping a photo. The photo is decoded into a canvas on this device only:
// it is never uploaded or stored, and closing the panel clears it from the page.
export function attachPhotoPicker({button,panel,targets,onPick}){
 const input=document.createElement('input');input.type='file';input.accept='image/*';input.hidden=true;panel.before(input);
 const hint=document.createElement('p'),chips=document.createElement('div'),canvas=document.createElement('canvas'),close=document.createElement('button');
 hint.className='photo-hint';chips.className='photo-targets';canvas.className='photo-canvas';canvas.setAttribute('aria-label','你的照片，點一下要取色的位置');close.type='button';close.textContent='完成，移除照片';
 panel.append(hint,chips,canvas,close);
 const g=canvas.getContext('2d',{willReadFrequently:true});let base=null,active=0,picks=[];
 const chipFor=targets.map(([,label],i)=>{const chip=document.createElement('button');chip.type='button';chip.className='photo-chip';chip.textContent=label;chip.onclick=()=>{active=i;refresh();};chips.append(chip);return chip;});
 function refresh(){
  chipFor.forEach((chip,i)=>{chip.setAttribute('aria-pressed',String(i===active));const pick=picks.find(p=>p.i===i);chip.style.setProperty('--swatch',pick?.color||'transparent');chip.classList.toggle('picked',!!pick);});
  hint.textContent=`點一下照片上的「${targets[active][1]}」位置。`;
  if(!base)return;g.putImageData(base,0,0);
  const r=Math.max(10,canvas.width/60);
  for(const p of picks){g.lineWidth=r/3;g.strokeStyle='#fff';g.fillStyle=p.color;g.beginPath();g.arc(p.x,p.y,r,0,7);g.fill();g.stroke();g.font=`600 ${r*1.3}px system-ui,sans-serif`;g.lineWidth=r/2.5;g.strokeStyle='#0008';g.strokeText(targets[p.i][1],p.x+r*1.4,p.y+r*.45);g.fillStyle='#fff';g.fillText(targets[p.i][1],p.x+r*1.4,p.y+r*.45);}
 }
 // Median of a small square around the tap, so a stray highlight or shadow pixel does not decide the colour.
 function sample(x,y){
  const s=Math.max(3,Math.round(canvas.width/90)),x0=Math.max(0,x-s),y0=Math.max(0,y-s),w=Math.min(canvas.width,x+s+1)-x0,h=Math.min(canvas.height,y+s+1)-y0;
  const d=base.data,ch=[[],[],[]];
  for(let j=y0;j<y0+h;j++)for(let i=x0;i<x0+w;i++){const k=(j*canvas.width+i)*4;ch[0].push(d[k]);ch[1].push(d[k+1]);ch[2].push(d[k+2]);}
  return '#'+ch.map(v=>v.sort((a,b)=>a-b)[v.length>>1].toString(16).padStart(2,'0')).join('');
 }
 canvas.onclick=event=>{
  if(!base)return;const rect=canvas.getBoundingClientRect(),x=Math.round((event.clientX-rect.left)*canvas.width/rect.width),y=Math.round((event.clientY-rect.top)*canvas.height/rect.height);
  const color=sample(x,y);picks=picks.filter(p=>p.i!==active).concat({i:active,x,y,color});onPick(targets[active][0],color);
  const next=targets.findIndex((_,i)=>!picks.some(p=>p.i===i));if(next>=0)active=next;refresh();
 };
 function clear(){base=null;picks=[];active=0;canvas.width=canvas.height=0;input.value='';panel.hidden=true;button.hidden=false;}
 close.onclick=clear;
 button.onclick=()=>input.click();
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return;const url=URL.createObjectURL(file),img=new Image();
  try{img.src=url;await img.decode();}catch{URL.revokeObjectURL(url);input.value='';alert('這張照片無法讀取，請換一張 JPG 或 PNG 照片。');return;}
  const scale=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
  g.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);input.value='';base=g.getImageData(0,0,canvas.width,canvas.height);
  picks=[];active=0;panel.hidden=false;button.hidden=true;refresh();panel.scrollIntoView({behavior:'smooth',block:'nearest'});
 };
 return {clear,audit:()=>({open:!panel.hidden,picks:picks.map(p=>({target:targets[p.i][0],color:p.color}))})};
}
