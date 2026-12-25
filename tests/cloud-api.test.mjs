import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../server/app.mjs';
import {hashPassword} from '../server/validation.mjs';
import {IslandWorld} from '../server/world.mjs';
import seed from '../webgl-prototype/education-seed.json' with {type:'json'};
import map from '../webgl-prototype/server-assets/walkable-v23.json' with {type:'json'};
import checkpoints from '../webgl-prototype/station-points.json' with {type:'json'};

test('cloud API preserves publishing, authorization, events, controls, uploads and shared wishes',async t=>{
 const pg=new PGlite();for(const file of ['202611150001_initial.sql','202611150002_quiz_analytics.sql','202612210001_control_queue.sql'])await pg.exec(await readFile('netlify/database/migrations/'+file,'utf8'));
 let tail=Promise.resolve();const serial=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};const wrap=r=>({...r,rowCount:r.affectedRows??r.rows.length});
 const db={query:(s,a=[])=>serial(async()=>wrap(await pg.query(s,a))),transaction:fn=>serial(()=>pg.transaction(tx=>fn(async(s,a=[])=>wrap(await tx.query(s,a)))))};
 const blobs=new Map(),store=()=>({set:async(k,d)=>blobs.set(k,Buffer.from(d)),get:async(k,{type})=>{const d=blobs.get(k);return !d?null:type==='stream'?new Blob([d]).stream():d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength);},delete:async k=>blobs.delete(k)});
 const env={HOPE_ADMIN_PASSWORD_HASH:await hashPassword('test-only-password')};let clock=Date.now(),cookie='',bearer='';const app=createApp({db,store,seed,world:new IslandWorld(map),checkpoints,env,clock:()=>clock});
 // Stand the current participant's character inside the ring for question `index` (or far away), as walking would.
 const stand=async(participantId,index,inside=true)=>{await ok('participant/control');const s=checkpoints.stations[checkpoints.checkpoints[index]];await pg.query('UPDATE player_positions SET x=$1,z=$2 WHERE profile_id=(SELECT profile_id FROM participants WHERE id=$3)',[s.x+(inside?0:s.r+3),s.z,participantId]);};
 async function call(path,method='GET',data,options={}){const headers={...(method==='GET'?{}:{Origin:'https://hope.example'}),...(cookie&&!options.noCookie?{Cookie:cookie}:{}),...(bearer?{Authorization:'Bearer '+bearer}:{}),...(data?{'Content-Type':'application/json'}:{}),...options.headers};const req=new Request('https://hope.example/api/'+path,{method,headers,...(data?{body:JSON.stringify(data)}:{})});const response=await app(req,{ip:options.ip||'test-ip'});if(response.headers.get('set-cookie')&&!options.noCookie)cookie=response.headers.get('set-cookie').split(';')[0];let body;try{body=await response.json();}catch{body=null;}return {status:response.status,body,headers:response.headers};}
 const ok=async(...args)=>{const r=await call(...args);assert(r.status<300,JSON.stringify(r));return r.body;};
 await t.test('login cannot be bootstrapped publicly; cookies are secure; cross-origin rejected',async()=>{assert.equal((await call('admin/setup','POST',{password:'test-only-password'})).status,403);assert.equal((await call('admin/articles')).status,401);assert.equal((await call('admin/login','POST',{password:'test-only-password'},{headers:{Origin:'https://evil.example'}})).status,403);const login=await call('admin/login','POST',{password:'test-only-password'});assert.equal(login.status,200);assert.match(login.headers.get('set-cookie'),/HttpOnly.*Secure/);});
 let a,agentKey,event,user,secondUser,version;
 const article={title:'測試文章',category:1,body:'已核對內文',references:'參考來源'};
 await t.test('published version stays stable while draft changes; optimistic write conflict',async()=>{a=await ok('admin/articles','POST',article);a=await ok(`admin/articles/${a.id}/publish`,'POST',{version:a.version});assert.equal((await ok('education')).articles.find(x=>x.id===a.id).body,article.body);a=await ok(`admin/articles/${a.id}`,'PATCH',{...article,body:'新草稿',version:a.version});assert.equal((await ok('education')).articles.find(x=>x.id===a.id).body,article.body);assert.equal((await call(`admin/articles/${a.id}`,'PATCH',{...article,version:a.version-1})).status,409);const revisions=await ok(`admin/articles/${a.id}/revisions`);assert(revisions.revisions.length>=2);});
 await t.test('agent key, idempotency and revocation',async()=>{agentKey=await ok('admin/api-keys','POST',{label:'測試 agent'});bearer=agentKey.key;const headers={'Idempotency-Key':'create-one',Origin:''},first=await call('agent/articles','POST',{...article,publish:true},{noCookie:true,headers});assert.equal(first.status,201);const retry=await call('agent/articles','POST',{...article,publish:true},{noCookie:true,headers});assert.equal(retry.body.id,first.body.id);assert.equal((await call('agent/articles','POST',{...article,title:'不同內容'},{noCookie:true,headers})).status,409);assert.equal((await ok('agent/categories')).categories.length,10);bearer='';await ok('admin/api-keys/'+agentKey.id,'DELETE');bearer=agentKey.key;assert.equal((await call('agent/articles')).status,401);bearer='';});
 await t.test('chunked attachment > 6 MB; private until published, correct content served',async()=>{const data=Buffer.alloc(7*1024*1024,65);data.write('%PDF-1.7');const upload=await ok(`admin/articles/${a.id}/uploads`,'POST',{name:'large.pdf',size:data.length});assert.equal((await call(`admin/uploads/${upload.id}/complete`,'POST',{})).status,409);for(let i=0;i<upload.chunks;i++)await ok(`admin/uploads/${upload.id}/${i}`,'POST',{data:data.subarray(i*upload.chunkSize,(i+1)*upload.chunkSize).toString('base64')});const f=await ok(`admin/uploads/${upload.id}/complete`,'POST',{});assert.equal(f.size,data.length);assert.equal((await call('files/'+f.id,'GET',undefined,{noCookie:true})).status,404);a=await ok(`admin/articles/${a.id}`,'PATCH',{version:a.version,attachments:[f.id]});a=await ok(`admin/articles/${a.id}/publish`,'POST',{version:a.version});const response=await app(new Request('https://hope.example/api/files/'+f.id),{ip:'reader'});assert.equal(response.status,200);assert.equal((await response.arrayBuffer()).byteLength,data.length);assert.match(response.headers.get('Content-Security-Policy'),/sandbox/);assert.equal((await ok(`admin/uploads/${upload.id}/complete`,'POST',{})).id,f.id);assert.equal([...blobs.keys()].filter(k=>k.startsWith('chunks')).length,0);});
 await t.test('activity joins are idempotent; correct answers required for all three stages',async()=>{const session=await ok('admin/session');event=await ok('admin/events','POST',{title:'今日活動',date:session.today});assert((await ok('events/today')).events.some(e=>e.id===event.id));const b={eventId:event.id,name:'測試島民',joinToken:'a'.repeat(40)};user=await ok('events/join','POST',b);assert.equal((await ok('events/join','POST',b)).id,user.id);assert(!('answer'in user.question));bearer=user.token;assert.equal((await call('participant/answer','POST',{index:9,choice:0})).status,409);assert.equal(user.checkpoint.name,checkpoints.stations[checkpoints.checkpoints[0]].name);assert.equal(user.arrived,false);const first={index:0,choice:seed.questions[0].answer};assert.equal((await call('participant/answer','POST',first)).status,403);await stand(user.id,0,false);assert.equal((await call('participant/answer','POST',first)).status,403);assert.equal((await ok('participant')).progress,0);for(let i=0;i<3;i++){await stand(user.id,i);assert.equal((await ok('participant')).arrived,true);const r=await ok('participant/answer','POST',{index:i,choice:seed.questions[i].answer});assert.equal(r.progress,i+1);}assert((await ok('participant')).completedAt);await ok('participant/control/release','POST',{});bearer='';});
 await t.test('four options, answer retries and per-question/first-answer statistics',async()=>{
  const u=await ok('events/join','POST',{eventId:event.id,name:'統計島民'});bearer=u.token;assert.equal(u.question.choices.length,4);
  await stand(u.id,0);const payload={index:0,choice:3,attemptId:'wrong-answer-request-001'};
  assert.equal((await ok('participant/answer','POST',payload)).correct,false);assert.equal((await ok('participant/answer','POST',payload)).correct,false);
  assert.equal((await call('participant/answer','POST',{...payload,choice:2})).status,409);
  const correct={index:0,choice:seed.questions[0].answer,attemptId:'correct-answer-request-001'};
  assert.equal((await ok('participant/answer','POST',correct)).progress,1);assert.equal((await ok('participant/answer','POST',correct)).progress,1);
  assert.equal((await call('participant/answer','POST',{index:1,choice:4})).status,400);
  await ok('participant/control/release','POST',{});bearer='';const stats=await ok('admin/events/'+event.id+'/stats'),q=stats.questions[0];
  assert.equal(q.attempts,3);assert.equal(q.people,2);assert.equal(q.correct,2);assert.equal(q.accuracy,66.7);assert.equal(q.firstCount,2);assert.equal(q.firstAccuracy,50);assert.equal(q.choices[3].count,1);
  assert.equal((await call('admin/events/'+event.id+'/stats','GET',undefined,{noCookie:true})).status,401);
  const empty=await ok('admin/events','POST',{title:'未作答的統計',date:(await ok('admin/session')).today});const e=await ok('admin/events/'+empty.id+'/stats');assert.equal(e.accuracy,null);assert.equal(e.firstAccuracy,null);assert.equal(e.questions.length,3);
 });
 await t.test('server-authoritative movement, duplicate sequence, capacity and release',async()=>{bearer=user.token;const control=await ok('participant/control');version=control.position.sequence;const start=control.position;secondUser=await ok('events/join','POST',{eventId:event.id,name:'第二位'});bearer=secondUser.token;const other=await ok('participant/control');bearer=user.token;await ok('participant/control','POST',{dx:1,dz:0,sequence:version+1});clock+=150;const moved=await ok('participant/control','POST',{dx:1,dz:0,sequence:version+2,x:9999,profileId:other.profileId});assert(Math.hypot(moved.position.x-start.x,moved.position.z-start.z)<=.31);assert.deepEqual((await ok('participant/control','POST',{dx:0,dz:1,sequence:version+2})).position,moved.position);assert.equal((await call('participant/control','POST',{dx:2,dz:0,sequence:5})).status,400);const users=[user,secondUser];for(let i=0;i<19;i++){const u=await ok('events/join','POST',{eventId:event.id,name:'名額'+i});users.push(u);bearer=u.token;assert.equal((await call('participant/control')).status,i<18?200:409);}const feed=await ok('events/residents');assert(feed.profiles.every(p=>Number.isInteger(p.progress)));assert.equal(feed.profiles.filter(x=>x.position).length,20);bearer=user.token;await ok('participant/control/release','POST',{});assert.equal((await call('participant/control','POST',{dx:0,dz:0,sequence:10})).status,409);bearer=users.at(-1).token;await ok('participant/control');bearer='';});
 await t.test('SSE includes shared positions and can be cancelled',async()=>{const abort=new AbortController(),res=await app(new Request('https://hope.example/api/events/resident-stream',{signal:abort.signal}));assert.match(res.headers.get('content-type'),/text\/event-stream/);const reader=res.body.getReader();const first=await reader.read();assert.match(new TextDecoder().decode(first.value),/retry/);const next=await reader.read();assert.match(new TextDecoder().decode(next.value),/event: residents/);await reader.cancel();abort.abort();});
 await t.test('wishes are shared; text and mutation rights remain with owner',async()=>{const adminCookie=cookie;cookie='';const first=await ok('wishes'),ownerCookie=cookie;assert.equal(first.wishes.length,0);const id='wish-'+'b'.repeat(32);await ok('wishes','POST',{id,text:'私人願望',island:2});const second=await call('wishes','GET',undefined,{noCookie:true});assert.equal(second.body.wishes[0].text,'');assert.equal(second.body.wishes[0].canEdit,false);assert.equal((await call('wishes/'+id,'PATCH',{status:'completed'},{noCookie:true})).status,403);cookie=ownerCookie;await ok('wishes/'+id,'PATCH',{status:'completed'});await ok('wishes/'+id,'PATCH',{status:'archived'});assert.equal((await ok('wishes')).wishes[0].status,'archived');cookie=adminCookie;});
 await t.test('還願碼 moves wishes to another phone without personal data',async()=>{const adminCookie=cookie;cookie='';const {key}=await ok('wishes/key','POST',{});assert.match(key,/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);assert.equal((await ok('wishes/key','POST',{})).key,key);const id='wish-'+'c'.repeat(32);await ok('wishes','POST',{id,text:'換手機也找得到',island:1});
  cookie='';const before=(await ok('wishes')).wishes.find(w=>w.id===id);assert.equal(before.canEdit,false);const otherId='wish-'+'d'.repeat(32);await ok('wishes','POST',{id:otherId,text:'新手機的願望',island:3});
  assert.equal((await call('wishes/key','POST',{key:'ABC'})).status,400);assert.equal((await call('wishes/key','POST',{key:'ABCD-EFGH-JKMN'})).status,404);
  assert.equal((await ok('wishes/key','POST',{key:key.toLowerCase().replaceAll('-',' ')})).key,key);const mine=(await ok('wishes')).wishes.filter(w=>w.canEdit).map(w=>w.text).sort();assert.deepEqual(mine,['換手機也找得到','新手機的願望'].sort());
  cookie='hope_wisher='+'x'.repeat(40);const legacy='wish-'+'e'.repeat(32);await ok('wishes','POST',{id:legacy,text:'舊版願望',island:0});const upgraded=await ok('wishes/key','POST',{});assert.notEqual(upgraded.key,key);assert.equal((await ok('wishes')).wishes.find(w=>w.id===legacy).canEdit,true);cookie=adminCookie;});
 await t.test('admin backup includes every page without exposing owner credentials',async()=>{
  for(const path of ['admin/wishes','admin/wishes?after='])
   assert.equal((await call(path,'GET',undefined,{noCookie:true})).status,401);
  assert.equal((await call('admin/wishes?after=invalid')).status,400);
  await pg.exec(`INSERT INTO wishes SELECT 'wish-'||lpad(i::text,32,'0'),'backup-test','備份',0,'completed','2026-01-01','2026-01-02' FROM generate_series(1,10001) AS i`);
  const counts=await ok('admin/wishes');
  assert(counts.lit>0&&counts.archived>0&&counts.completed>=10001);
  const exported=[];
  let after='';
  do{
   const page=await ok('admin/wishes?after='+after);
   assert(page.wishes.length<=1000);
   exported.push(...page.wishes);
   after=page.next;
  }while(after);
  assert.equal(exported.length,Object.values(counts).reduce((a,b)=>a+b,0));
  assert.equal(new Set(exported.map(w=>w.id)).size,exported.length);
  assert.deepEqual(Object.keys(exported[0]).sort(),['completedAt','createdAt','id','island','status','text']);
  const archived=exported.find(w=>w.status==='archived');
  assert.equal(archived.text,'私人願望');
  assert(archived.completedAt);
  await pg.exec("DELETE FROM wishes WHERE owner='backup-test'");
 });
 await t.test('only a signed-in admin with the exact phrase can clear every wish',async()=>{const adminCookie=cookie;cookie='';assert.equal((await call('admin/wishes','DELETE',{confirm:'清空所有願望'})).status,401);cookie=adminCookie;assert.equal((await call('admin/wishes','DELETE',{confirm:'清空'})).status,400);const total=(await ok('wishes')).wishes.length;cookie=adminCookie;assert(total>0);assert.equal((await ok('admin/wishes','DELETE',{confirm:'清空所有願望'})).deleted,total);assert.equal((await ok('wishes')).wishes.length,0);cookie=adminCookie;});
 await t.test('closed activity rejects movement and answers',async()=>{await ok('admin/events/'+event.id,'PATCH',{status:'closed'});bearer=secondUser.token;assert.equal((await call('participant/control')).status,409);bearer='';});
 await t.test('reopening discards only that event’s leases, retaining participants and progress',async()=>{
  const path='admin/events/'+event.id;
  await ok(path,'PATCH',{status:'open'});
  assert.equal((await ok('events/residents')).profiles.filter(p=>p.position).length,0);
  bearer=user.token;
  assert.equal((await ok('participant')).progress,3);
  assert.equal((await call('participant/control','POST',{dx:1,dz:0,sequence:10})).status,409);
  await ok('participant/control');
  await ok(path,'PATCH',{status:'open'});
  assert.equal((await ok('events/residents')).profiles.filter(p=>p.position).length,1);
  await ok(path,'PATCH',{status:'closed'});bearer='';
 });
 await t.test('for each quiz choice, retries preserve progress, identity and first-attempt totals',async()=>{
  const e=await ok('admin/events','POST',{title:'重送測試',date:(await ok('admin/session')).today});
  for(let choice=0;choice<4;choice++){
   const body={eventId:e.id,name:'重送'+choice,joinToken:'retry_'+String(choice).repeat(32)};
   const u=await ok('events/join','POST',body);
   bearer=u.token;
   await stand(u.id,0);
   const answer={index:0,choice,attemptId:'answer-retry-test-'+choice};
   const first=await ok('participant/answer','POST',answer);
   assert.equal(first.progress,Number(choice===seed.questions[0].answer));
   for(let retry=0;retry<=choice;retry++){
    assert.equal((await ok('events/join','POST',body)).id,u.id);
    assert.deepEqual(await ok('participant/answer','POST',answer),first);
    assert.equal((await call('participant/answer','POST',{...answer,choice:(choice+1)%4})).status,409);
   }
   await ok('participant/control/release','POST',{});
   bearer='';
  }
  const stats=(await ok('admin/events/'+e.id+'/stats')).questions[0];
  assert.equal(stats.firstCount,4);assert.equal(stats.correct,1);assert.equal(stats.accuracy,25);
 });
 await t.test('out-of-order control packets retain the greatest sequence and expire at 90s',async()=>{
  const e=await ok('admin/events','POST',{title:'位置測試',date:(await ok('admin/session')).today});
  bearer=(await ok('events/join','POST',{eventId:e.id,name:'位置測試'})).token;
  const {profileId}=await ok('participant/control');
  let high=0;
  for(let i=1;i<=40;i++){
   const sequence=i*17%41;
   const {position}=await ok('participant/control','POST',{sequence,dx:i%2,dz:0});
   high=Math.max(high,sequence);assert.equal(position.sequence,high);
  }
  const guest=async()=>(await ok('events/residents')).profiles.find(p=>p.id===profileId);
  clock+=89999;assert.equal((await guest()).position.sequence,high);
  clock+=1;assert.equal((await guest()).position,null);
  assert.equal((await call('participant/control','POST',{dx:0,dz:0,sequence:high+1})).status,409);
  assert.equal((await ok('participant/control')).position.sequence,high);
  bearer='';
 });
 await t.test('queue reserves slots, expires stale tickets and estimates from actual handovers',async()=>{
  clock+=91000;
  const e=await ok('admin/events','POST',{title:'候補',date:(await ok('admin/session')).today});
  const tokens=[],control='participant/control',queue=control+'/queue';
  assert.equal((await call(queue,'POST',{})).status,401);
  for(let i=0;i<24;i++){
   bearer=(await ok('events/join','POST',{eventId:e.id,name:'候補'+i})).token;
   tokens.push(bearer);
   if(i<20)assert((await ok(queue,'POST',{eventId:e.id})).position);
  }
  const poll=i=>{bearer=tokens[i];return ok(queue,'POST',{eventId:e.id});};
  const release=i=>{bearer=tokens[i];return ok(control+'/release','POST',{});};
  assert.equal((await call(queue,'POST',{eventId:'wrong'})).status,409);
  for(let i=20;i<23;i++)assert.deepEqual((await poll(i)).queue,{ahead:i-20,estimatedSeconds:null});
  await release(0);
  bearer=tokens[23];assert.equal((await call(control)).status,409);
  assert.equal((await poll(23)).queue.ahead,3);
  assert.equal((await poll(21)).queue.ahead,1);
  assert((await poll(20)).position);
  clock+=5000;
  await release(1);assert((await poll(21)).participant);
  assert.deepEqual((await poll(23)).queue,{ahead:1,estimatedSeconds:10});
  clock+=25000;
  assert.equal((await poll(23)).queue.ahead,0);
  assert.equal((await poll(22)).queue.ahead,1);
  await release(23);assert.equal((await poll(22)).queue.ahead,0);
  bearer='';
  for(const status of ['closed','open'])await ok('admin/events/'+e.id,'PATCH',{status});
  assert.equal((await pg.query('SELECT * FROM control_queue WHERE profile_id IS NOT NULL')).rows.length,0);
  assert((await poll(22)).position);
 });
 await t.test('tree totals include off-screen guests and exclude closed sessions',async()=>{
  bearer='';
  const before=(await ok('events/residents')).treeSteps;
  const e=await ok('admin/events','POST',{title:'希望樹',date:(await ok('admin/session')).today});
  for(let i=0;i<34;i++)await ok('events/join','POST',{name:'樹苗'+i,eventId:e.id});
  await pg.query('UPDATE participants SET progress=1 WHERE event_id=$1',[e.id]);
  const feed=await ok('events/residents');
  assert.equal(feed.profiles.length,30);
  assert.equal(feed.treeSteps,before+34);
  await ok('admin/events/'+e.id,'PATCH',{status:'closed'});
  assert.equal((await ok('events/residents')).treeSteps,before);
 });
 await t.test('permanent island works without a host, keeps its queue at midnight and shares event capacity',async()=>{
  clock=Date.parse('2030-01-01T23:59:55+08:00');
  cookie='';bearer='';
  assert.deepEqual((await ok('events/today')).events,[]);
  assert.equal((await ok('events/open')).active,true);
  const join=async(name,eventId='open')=>(await ok('events/join','POST',{name,eventId})).token;
  const queue=async(token,eventId='open')=>{
   bearer=token;
   return ok('participant/control/queue','POST',{eventId});
  };
  const first=await join('常駐一號');
  const {profileId,participant}=await queue(first);
  assert.equal(participant.active,true);
  assert.equal((await ok('events/residents')).profiles[0].id,profileId);
  assert.deepEqual((await ok('events/today')).events,[]);
  await ok('admin/login','POST',{password:'test-only-password'});
  assert(!(await ok('admin/events')).events.some(e=>e.id==='open'));
  assert.equal((await call('admin/events/open','PATCH',{status:'closed'})).status,404);
  const event=await ok('admin/events','POST',{date:'2030-01-01',title:'跨日測試'});
  const guest=await join('指定場次',event.id);
  assert((await queue(guest,event.id)).position);
  for(let i=0;i<18;i++)assert((await queue(await join('島民'+i))).position);
  const waiting=await join('候補');
  assert.equal((await queue(waiting)).queue.ahead,0);
  const next=await join('下一位');
  clock+=6000;
  assert.equal((await queue(next)).queue.ahead,1);
  assert((await queue(waiting)).position);
  bearer=guest;
  assert.equal((await call('participant/control')).status,409);
  bearer=first;
  assert.equal((await ok('participant')).active,true);
  assert.equal((await ok('participant/control','POST',{dx:1,dz:0,sequence:1})).position.sequence,1);
  assert.equal((await ok('events/residents')).profiles.length,20);
  await ok('participant/control/release','POST',{});
  assert(!(await ok('events/residents')).profiles.some(p=>p.id===profileId));
  clock+=91000;
  assert.deepEqual((await ok('events/residents')).profiles,[]);
 });
 await pg.close();
});
