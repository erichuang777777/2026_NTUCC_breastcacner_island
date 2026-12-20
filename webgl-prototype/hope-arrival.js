// Arrival-checkpoint feedback shared by the island page and the phone controller:
// synthesized chimes (no audio files) and the big "arrived / stage clear" banner.
const KEY='hopeSound',tunes={
 arrive:[[659,0,.18],[880,.12,.32]],
 pass:[[523,0,.16],[659,.1,.16],[784,.2,.16],[1047,.3,.5]],
 wrong:[[220,0,.18],[185,.14,.3]],
 complete:[[523,0,.18],[659,.14,.18],[784,.28,.18],[1047,.42,.24],[784,.62,.14],[1047,.74,.8]],
 collect:[[1047,0,.12],[1319,.08,.12],[1568,.16,.34]],
 ride:[[392,0,.1],[523,.08,.22]],
 talk:[[784,0,.08],[988,.07,.14]]
};
let context=null,bannerTimer=0;
export function soundEnabled(){try{return localStorage.getItem(KEY)!=='off';}catch{return true;}}
// Browsers only allow audio after a gesture, so the first tap or key press unlocks it.
function unlock(){if(!soundEnabled())return;try{context??=new AudioContext();if(context.state==='suspended')context.resume().then(syncAmbience);else syncAmbience();}catch{}}
for(const type of ['pointerdown','keydown'])addEventListener(type,unlock,{capture:true,passive:true});
export function playSound(name){
 if(!soundEnabled()||context?.state!=='running')return;
 const start=context.currentTime+.02;
 for(const [frequency,at,length] of tunes[name]){
  const osc=context.createOscillator(),gain=context.createGain();osc.type='triangle';osc.frequency.value=frequency;
  gain.gain.setValueAtTime(0,start+at);gain.gain.linearRampToValueAtTime(.16,start+at+.015);gain.gain.exponentialRampToValueAtTime(.001,start+at+length);
  osc.connect(gain).connect(context.destination);osc.start(start+at);osc.stop(start+at+length+.02);
 }
}
export function bindSoundToggle(button){
 const render=()=>{button.textContent=soundEnabled()?'音效：開':'音效：關';button.setAttribute('aria-pressed',String(soundEnabled()));};
 button.onclick=()=>{try{localStorage.setItem(KEY,soundEnabled()?'off':'on');}catch{}render();unlock();syncAmbience();};render();
}
// The banner is a manual popover so it also shows above an open modal dialog; browsers without popovers skip it.
export function showBanner(element,kicker,title){
 if(!element?.showPopover)return;
 element.querySelector('span').textContent=kicker;element.querySelector('strong').textContent=title;
 clearTimeout(bannerTimer);if(element.matches(':popover-open'))element.hidePopover();element.showPopover();
 bannerTimer=setTimeout(()=>element.hidePopover(),2600);
}
// Island ambience for the explorer page: a slow sea wash and a sparse pentatonic melody, both synthesized.
let ambienceWanted=false,ambience=null;
export function startAmbience(){ambienceWanted=true;syncAmbience();}
function syncAmbience(){
 if(!context||context.state!=='running')return;
 const on=ambienceWanted&&soundEnabled();
 if(on&&!ambience)ambience=buildAmbience();
 ambience?.master.gain.setTargetAtTime(on?1:0,context.currentTime,.8);
}
function noiseBuffer(seconds,brown){
 const buffer=context.createBuffer(1,context.sampleRate*seconds,context.sampleRate),data=buffer.getChannelData(0);let last=0;
 for(let i=0;i<data.length;i++){const white=Math.random()*2-1;last=brown?(last+.02*white)/1.02:white;data[i]=brown?last*3.5:white;}
 return buffer;
}
function buildAmbience(){
 const master=context.createGain();master.gain.value=0;master.connect(context.destination);
 const sea=context.createBufferSource(),filter=context.createBiquadFilter(),swell=context.createGain(),lfo=context.createOscillator(),depth=context.createGain();
 sea.buffer=noiseBuffer(6,true);sea.loop=true;filter.type='lowpass';filter.frequency.value=480;swell.gain.value=.05;lfo.frequency.value=.09;depth.gain.value=.03;
 lfo.connect(depth).connect(swell.gain);sea.connect(filter).connect(swell).connect(master);sea.start();lfo.start();
 const scale=[392,440,523,587,659,784,880],music=context.createGain();music.gain.value=.022;music.connect(master);let beat=0;
 const timer=setInterval(()=>{
  if(document.hidden||context.state!=='running')return;beat++;
  if(Math.random()<.55||beat%8===0){
   const t=context.currentTime+.02,osc=context.createOscillator(),gain=context.createGain(),f=scale[Math.floor(Math.random()*scale.length)];
   osc.type='sine';osc.frequency.value=beat%8===0?f/2:f;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+.08);gain.gain.exponentialRampToValueAtTime(.001,t+2.4);
   osc.connect(gain).connect(music);osc.start(t);osc.stop(t+2.5);
  }
 },720);
 return {master,timer};
}
let stepBuffer=null;
export function footstep(soft=false){
 if(!soundEnabled()||context?.state!=='running')return;
 stepBuffer??=noiseBuffer(.08,false);
 const t=context.currentTime,src=context.createBufferSource(),band=context.createBiquadFilter(),gain=context.createGain();
 src.buffer=stepBuffer;band.type='bandpass';band.frequency.value=soft?520:760+Math.random()*240;band.Q.value=1.4;
 gain.gain.setValueAtTime(soft?.025:.05,t);gain.gain.exponentialRampToValueAtTime(.001,t+.07);
 src.connect(band).connect(gain).connect(context.destination);src.start(t);
}
