import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const root=process.cwd(),{hashPassword}=await import(root+'/server/validation.mjs'),password=randomUUID();
const dataDir=await mkdtemp(join(tmpdir(),'hope-benchmark-'));
const proc=spawn(process.execPath,['scripts/dev-api.mjs'],{cwd:root,env:{PATH:process.env.PATH,HOPE_ADMIN_PASSWORD_HASH:await hashPassword(password),HOPE_DEV_DATA:dataDir,PORT:'0'},stdio:['ignore','pipe','inherit']});
const now=()=>performance.now(),percentile=(a,p=.95)=>Math.round([...a].sort((a,b)=>a-b)[Math.ceil(a.length*p)-1]??0),range=n=>Array.from({length:n},(_,i)=>i);
try{
const base=(await once(proc.stdout,'data'))[0].toString().trim().split(' ').pop();assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/);
let cookie;
async function request(path,data,token,method){
 const t=now(),headers={Origin:base,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(cookie&&path.startsWith('admin/'))headers.Cookie=cookie;
 const r=await fetch(base+'/api/'+path,{headers,method:method||(data?'POST':'GET'),body:JSON.stringify(data),signal:AbortSignal.timeout(20000)});
 if(path==='admin/login')cookie=r.headers.get('set-cookie')?.split(';')[0];
 const v=await r.json();if(!r.ok&&r.status!==409)throw Error(path+' '+r.status+JSON.stringify(v).slice(0,160));
 return {v,status:r.status,ms:now()-t}
}
await request('admin/login',{password});const {today}= (await request('admin/session')).v;
const eventId=(await request('admin/events',{title:'隔離測試',date:today})).v.id;
const users=[];
for(const n of [100,200,200]){
 const t=now(),joins=await Promise.all(range(n).map(i=>request('events/join',{eventId,name:'測試'+(users.length+i)})));
 assert(joins.every(j=>j.status===201));users.push(...joins.map(j=>j.v.token));assert.equal(new Set(users).size,users.length);
 console.log({join:n,total:users.length,ms:Math.round(now()-t),p95:percentile(joins.map(j=>j.ms))});
}
const control='participant/control',slots=await Promise.all(users.slice(0,28).map(token=>request(control,undefined,token)));
const active=users.slice(0,28).filter((_,i)=>slots[i].status===200),waiting=users.slice(0,28).filter((_,i)=>slots[i].status===409);
assert.equal(active.length,20);assert.equal(waiting.length,8);
const feed=async()=>(await request('events/residents')).v.profiles;
const initial=await feed();assert.equal(initial.length,30);assert.equal(initial.filter(x=>x.position).length,20);
console.log({accepted:active.length,rejected:waiting.length,reason:slots.find(r=>r.status===409).v,profiles:initial.length});
const seq=active.map(()=>0);
for(const n of [21,150]){
 const abort=new AbortController(),samples=[],frames=range(n).map(()=>[]),latency=[],fail=[];
 const opens=range(n).map(()=>0);
 const connections=range(n).map(async i=>{
 try{
 while(!abort.signal.aborted){
 const r=await fetch(base+'/api/events/resident-stream',{signal:abort.signal});assert.equal(r.status,200);
 opens[i]++;let buf='';
 for await(const piece of r.body.pipeThrough(new TextDecoderStream())){
 buf+=piece;const events=buf.split('\n\n');buf=events.pop();
 for(const e of events)if(e.includes('event: residents')){const v=JSON.parse(e.split('data: ')[1]);assert.equal(v.profiles.length,30);frames[i].push(now())}
 }
 if(!abort.signal.aborted)await sleep(500);
 }
 }catch(e){if(!abort.signal.aborted)fail.push(e.message)}
 });
 const t0=now();while(!frames.every(a=>a.length)&&now()-t0<6000)await sleep(40);
 const start=now(),duration=n===150?25000:6500;
 await Promise.all(active.map(async(token,i)=>{
 while(now()-start<duration){
 const t=now(),angle=(now()-start)/700+i;
 const r=await request(control,{dx:Math.cos(angle),dz:Math.sin(angle),sequence:++seq[i]},token);
 assert.equal(r.v.position.sequence,seq[i]);latency.push(r.ms);
 await sleep(Math.max(0,60-(now()-t)));
 }
 }));
 abort.abort();await Promise.allSettled(connections);
 const rates=frames.map(a=>a.filter(f=>f>=start&&f<start+duration).length/(duration/1000));
 for(const a of frames)for(let i=1;i<a.length;i++)if(a[i]>=start)samples.push(a[i]-a[i-1]);
 console.log({streams:n,reconnected:opens.filter(v=>v>=2).length,connected:frames.filter(a=>a.length).length,errors:fail.length,commands:latency.length,hz:+(latency.length/active.length/(duration/1000)).toFixed(1),p95ms:percentile(latency),p99ms:percentile(latency,.99),frameP95:percentile(samples),minHz:+Math.min(...rates).toFixed(1)});
 assert.deepEqual(fail,[]);assert(frames.every(a=>a.at(-1)>start+duration-1500));
 if(duration>20000)assert(opens.every(v=>v>=2));
}
const end=await feed();console.log({moved:end.filter(a=>{const b=initial.find(b=>b.id===a.id);return a.position&&(a.position.x!==b.position.x||a.position.z!==b.position.z)}).length});
const poll=token=>request(control+'/queue',{eventId},token);
for(const [i,token] of waiting.entries())assert.equal((await poll(token)).v.queue.ahead,i);
await request(control+'/release',{},active[0]);
const race=await Promise.all([...waiting].reverse().map(poll));
assert(race.slice(0,-1).every(r=>r.status===202));
assert.equal(race.at(-1).status,200);
assert.equal((await feed()).filter(x=>x.position).length,20);
console.log('handover OK: 8 queued, only first admitted');

// Reopening must not revive released slots or displace the second event.
const toggle=status=>request('admin/events/'+eventId,{status},null,'PATCH');
await toggle('closed');
const other=(await request('admin/events',{title:'第二場',date:today})).v.id;
const tokens=[];
for(let i=0;i<20;i++){
 const {token}=(await request('events/join',{eventId:other,name:'參加者'+i})).v;
 assert.equal((await request(control,undefined,token)).status,200);
 tokens.push(token);
}
await toggle('open');
const leases=[...active.slice(1),waiting[0],...tokens];
const renewals=await Promise.all(leases.map(token=>request(control,undefined,token)));
assert(renewals.slice(0,20).every(r=>r.status===409));
assert(renewals.slice(20).every(r=>r.status===200));
await request(control+'/release',{},tokens[0]);
assert.equal((await request(control,undefined,leases[0])).status,200);
console.log({reopened:leases.length,blocked:renewals.filter(r=>r.status===409).length});
}finally{
 if(proc.exitCode===null&&proc.signalCode===null){
  const exited=once(proc,'exit');proc.kill();await exited;
 }
 await rm(dataDir,{recursive:true,force:true});
}
