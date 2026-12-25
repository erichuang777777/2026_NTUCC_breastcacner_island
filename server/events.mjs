import {randomUUID,randomBytes} from 'node:crypto';
import {requireValue as need,digest,bearer,secret,profile,publicProfile} from './validation.mjs';
import {position} from './world.mjs';
import {recordAnswer,quizStats} from './quiz.mjs';
const stamp=()=>new Date().toISOString();
const taipeiCalendar=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
export function taipeiDate(ms=Date.now()){return taipeiCalendar.format(new Date(ms));}
const publicIsland={id:'open',title:'常駐希望島',date:'',status:'open'};
const isActive=(e,today)=>e?.status==='open'&&(e.id===publicIsland.id||e.date===today);
function active(e,today){need(isActive(e,today),'活動尚未開始或已結束，請洽現場工作人員。',409);}
// Arrival checkpoints: each question belongs to a station ring the participant's character must stand in.
const ARRIVAL_SLACK=.8;
function checkpointFor(points,index){return points?points.stations[points.checkpoints[index]??index%points.stations.length]||null:null;}
async function arrived(q,profileId,point,now){const p=(await q('SELECT x,z FROM player_positions WHERE profile_id=$1 AND updated_at>$2',[profileId,now-90])).rows[0];return !!p&&Math.hypot(p.x-point.x,p.z-point.z)<=point.r+ARRIVAL_SLACK;}
async function progress(row,q,today,points=null,now=0){const e=(await q('SELECT * FROM events WHERE id=$1',[row.event_id])).rows[0],p=(await q('SELECT * FROM resident_profiles WHERE id=$1',[row.profile_id])).rows[0],questions=JSON.parse(e.questions),i=row.progress;const result={id:row.id,eventId:e.id,role:p.role,appearance:JSON.parse(p.appearance_json),title:e.title,date:e.date,active:isActive(e,today),progress:i,total:questions.length,completedAt:row.completed_at,name:p.display_name};if(i<questions.length){result.question={prompt:questions[i].prompt,choices:questions[i].choices};const point=checkpointFor(points,i);if(point){result.checkpoint={name:point.name,x:point.x,z:point.z,r:point.r};result.arrived=await arrived(q,row.profile_id,point,now);}}return result;}
export async function activePositions(q,today,now){return (await q("SELECT w.* FROM player_positions w JOIN participants p ON p.profile_id=w.profile_id JOIN events e ON e.id=p.event_id WHERE (e.date=$1 OR e.id='open') AND e.status='open' AND w.updated_at>$2",[today,now-90])).rows;}
export async function residentFeed(q,today,now){
 const {rows}=await q(`SELECT r.*,p.completed_at,p.progress,SUM(p.progress) OVER () AS tree_steps,w.x,w.z,w.heading,w.sequence,
  w.input_dx,w.input_dz,w.updated_at AS moved_at
  FROM resident_profiles r JOIN participants p ON p.profile_id=r.id
  JOIN events e ON e.id=p.event_id
  LEFT JOIN player_positions w ON w.profile_id=r.id AND w.updated_at>$2
  WHERE (e.date=$1 OR (e.id='open' AND w.profile_id IS NOT NULL)) AND e.status='open'
  ORDER BY w.profile_id IS NULL,p.created_at DESC,p.id LIMIT 30`,[today,now-90]);
 return {serverTime:now,treeSteps:Number(rows[0]?.tree_steps||0),profiles:rows.map(r=>({...publicProfile(r),completed:!!r.completed_at,
  progress:Number(r.progress)||0,position:r.moved_at==null?null:position({...r,updated_at:r.moved_at})}))};
}
// Called only under the admission lock. Earlier tickets reserve the available slots.
async function waitForControl(q,id,today,day,now,free,enqueue){
 await q(`DELETE FROM control_queue WHERE day NOT IN ($1,'') OR
  last_seen <= $2 OR (profile_id IS NOT NULL AND last_seen <= $3)`,[today,now-300,now-30]);
 const {rows:[row]}=await q(`SELECT count(*) AS ahead FROM control_queue
  WHERE profile_id IS NOT NULL AND ticket < COALESCE(
   (SELECT ticket FROM control_queue WHERE profile_id=$1),ticket+1)`,[id]);
 const ahead=Number(row.ahead);
 if(ahead<free){
  await q('UPDATE control_queue SET profile_id=NULL,last_seen=$2 WHERE profile_id=$1',[id,now]);
  return null;
 }
 need(enqueue,'操控名額已滿或有人候補，請開啟手機搖桿排隊。',409);
 await q(`INSERT INTO control_queue(profile_id,day,last_seen) VALUES($1,$2,$3)
  ON CONFLICT(profile_id) DO UPDATE SET last_seen=EXCLUDED.last_seen`,[id,day,now]);
 const {rows:[sample]}=await q(`SELECT (max(last_seen)-min(last_seen))/NULLIF(count(*)-1,0) AS seconds
  FROM control_queue WHERE profile_id IS NULL`);
 return {ahead,estimatedSeconds:sample.seconds>0?Math.ceil(sample.seconds*(ahead+1-free)):null};
}
export async function eventRoutes(ctx){const {req,path,method,q,json,body,seed,world,today,now}=ctx,points=ctx.checkpoints,state=row=>progress(row,q,today,points,now);
 if(path==='/api/admin/events'){if(method==='GET'){const events=(await q('SELECT e.id,e.code,e.title,e.date,e.status,COUNT(p.id) joined,COUNT(p.completed_at) completed FROM events e LEFT JOIN participants p ON p.event_id=e.id WHERE e.id<>$1 GROUP BY e.id ORDER BY e.date DESC',[publicIsland.id])).rows.map(r=>({...r,joined:Number(r.joined),completed:Number(r.completed)}));return json({events});}if(method==='POST'){const b=await body();need(typeof b.title==='string'&&b.title.trim().length>0&&b.title.trim().length<=100,'請填寫活動名稱。');need(typeof b.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(b.date)&&!Number.isNaN(Date.parse(b.date))&&new Date(b.date).toISOString().slice(0,10)===b.date,'活動日期錯誤。');const e={id:randomUUID(),code:randomBytes(4).toString('hex').toUpperCase(),title:b.title.trim(),date:b.date,status:'open'};await q('INSERT INTO events VALUES($1,$2,$3,$4,$5,$6,$7)',[e.id,e.code,e.title,e.date,e.status,JSON.stringify(seed.questions),stamp()]);return json(e,201);}}
 const stats=path.match(/^\/api\/admin\/events\/([a-f0-9-]{36})\/stats$/);if(stats&&method==='GET')return json(await quizStats(q,stats[1]));
 if(path.startsWith('/api/admin/events/')&&method==='PATCH'){
  const {status}=await body(),id=path.split('/').at(-1);
  need(id!==publicIsland.id,'常駐入口不屬於活動。',404);
  need(['open','closed'].includes(status),'活動狀態錯誤。');
  await q('SELECT pg_advisory_xact_lock(20971115)');
  const event=(await q('SELECT status FROM events WHERE id=$1',[id])).rows[0];
  need(event,'找不到活動。',404);
  if(event.status!==status){
   // Clear only temporary leases, including those left by pre-upgrade closed events.
   await q('DELETE FROM control_queue WHERE profile_id IN (SELECT profile_id FROM participants WHERE event_id=$1)',[id]);
   await q('DELETE FROM player_positions WHERE profile_id IN (SELECT profile_id FROM participants WHERE event_id=$1)',[id]);
   await q('UPDATE events SET status=$1 WHERE id=$2',[status,id]);
  }
  return json({ok:true});
 }
 if(path==='/api/events/open'&&method==='GET')return json({...publicIsland,active:true});
 if(path==='/api/events/today'&&method==='GET')return json({events:(await q("SELECT id,title,date FROM events WHERE date=$1 AND status='open'",[today])).rows});
 if(path==='/api/events/join'&&method==='POST'){const b=await body(),token=b.joinToken||secret();need(typeof token==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(token),'加入識別資料不正確。');await q('SELECT pg_advisory_xact_lock(hashtext($1))',['join:'+digest(token)]);
  // A single undated room keeps the same token, quiz and admission rules across midnight.
  if(b.eventId===publicIsland.id){
   await q("INSERT INTO events(id,code,title,date,status,questions,created_at) VALUES('open','OPEN',$1,'','open',$2,$3) ON CONFLICT(id) DO NOTHING",
    [publicIsland.title,JSON.stringify(seed.questions),stamp()]);
  }
  const e=(b.eventId?await q('SELECT * FROM events WHERE id=$1 FOR SHARE',[b.eventId]):await q('SELECT * FROM events WHERE code=$1 FOR SHARE',[String(b.code||'').trim().toUpperCase()])).rows[0];active(e,today);const previous=(await q('SELECT * FROM participants WHERE token=$1',[digest(token)])).rows[0];if(previous){need(previous.event_id===e.id,'加入紀錄屬於另一場活動。',409);return json({...await state(previous),token});}need(typeof b.name==='string'&&b.name.trim().length>0,'請輸入暱稱。');const role=b.role||'visitor',appearance=b.appearance||{style:role==='visitor'?'scarf':'short',shirt:b.color||'#b97c87',pants:'#657a8d',skin:'#edc6a7',hair:'#654738'},p=profile({role,appearance,displayName:b.name}),rid=randomUUID(),pid=randomUUID();await q('INSERT INTO resident_profiles(id,status,display_name,role,appearance_json,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$6)',[rid,'joined',p.displayName,p.role,JSON.stringify(p.appearance),stamp()]);const row=(await q('INSERT INTO participants(id,event_id,profile_id,token,created_at) VALUES($1,$2,$3,$4,$5) RETURNING *',[pid,e.id,rid,digest(token),stamp()])).rows[0];return json({...await state(row),token},201);}
 if(path==='/api/events/residents'&&method==='GET')return json(await residentFeed(q,today,now));
 if(path==='/api/events/navigation'&&method==='GET')return json({...world.data,walkable:[...world.cells].sort((a,b)=>a-b)});
 if(/^\/api\/events\/[a-f0-9-]{36}$/.test(path)&&method==='GET'){const e=(await q('SELECT id,title,date,status FROM events WHERE id=$1',[path.split('/').at(-1)])).rows[0];need(e,'找不到活動。',404);return json({...e,active:isActive(e,today)});}
 if(path.startsWith('/api/participant')){const participant=(await q('SELECT * FROM participants WHERE token=$1 FOR UPDATE',[digest(bearer(req))])).rows[0];need(participant,'請重新掃描活動 QR Code 加入。',401);
  if(path==='/api/participant'&&method==='GET')return json(await state(participant));
  if(path==='/api/participant/answer'&&method==='POST'){const input=await body(),e=(await q('SELECT * FROM events WHERE id=$1',[participant.event_id])).rows[0];active(e,today);const point=checkpointFor(points,participant.progress),gate=point&&(async()=>need(await arrived(q,participant.profile_id,point,now),`請先讓角色走進「${point.name}」的光圈，再回答這一關。`,403));return json(await recordAnswer({q,participant,event:e,input,progress:state,today,gate}));}
  const enqueue=path==='/api/participant/control/queue';
  if(path==='/api/participant/control'||path==='/api/participant/control/release'||enqueue){
   if(enqueue){
    need(method==='POST','請使用 POST。',405);
    const {eventId}=await body();
    need(eventId==null||eventId===participant.event_id,'參加紀錄不屬於這場活動。',409);
   }
   await q('SELECT pg_advisory_xact_lock(20971115)');
   const time=ctx.clock(),now=time/1000,today=taipeiDate(time),id=participant.profile_id;
   const e=(await q('SELECT * FROM events WHERE id=$1',[participant.event_id])).rows[0];
   active(e,today);
   if(path.endsWith('/release')){
    need(method==='POST','請使用 POST。',405);await body();
    await q('DELETE FROM control_queue WHERE profile_id=$1',[id]);
    await q('DELETE FROM player_positions WHERE profile_id=$1',[id]);return json({ok:true});
   }
   need(['GET','POST'].includes(method),'請使用 GET 或 POST。',405);
   const positions=await activePositions(q,today,now);
   const others=positions.filter(r=>r.profile_id!==id).map(r=>[r.x,r.z]);
   const acquiring=method==='GET'||enqueue;
   let p=positions.find(r=>r.profile_id===id);
   if(!p){
    need(acquiring,'請重新開啟手機搖桿取得操控權。',409);
    const queue=await waitForControl(q,id,today,e.date,now,20-others.length,enqueue);
    if(queue)return json({queue},202);
    p=(await q('SELECT * FROM player_positions WHERE profile_id=$1',[id])).rows[0];
   }
   if(!p){const [x,z]=world.spawn(others);p=(await q('INSERT INTO player_positions(profile_id,x,z,updated_at) VALUES($1,$2,$3,$4) RETURNING *',[id,x,z,now])).rows[0];}
   if(acquiring){let x=p.x,z=p.z;if(!world.allowed(x,z)||(p.updated_at<=now-90&&others.some(o=>Math.hypot(x-o[0],z-o[1])<.7)))[x,z]=world.spawn(others);p=(await q('UPDATE player_positions SET x=$1,z=$2,updated_at=$3,input_dx=0,input_dz=0 WHERE profile_id=$4 RETURNING *',[x,z,now,id])).rows[0];}
   else{const b=await body();need([b.dx,b.dz].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=-1&&n<=1),'方向不正確。');need(Number.isSafeInteger(b.sequence)&&b.sequence>0,'序號不正確。');if(b.sequence>p.sequence){const elapsed=now-p.updated_at,[x,z]=world.move(p.x,p.z,p.input_dx,p.input_dz,elapsed<.5?elapsed:0,others),heading=Math.hypot(b.dx,b.dz)>.05?Math.atan2(b.dx,b.dz):p.heading;p=(await q('UPDATE player_positions SET x=$1,z=$2,heading=$3,sequence=$4,updated_at=$5,input_dx=$6,input_dz=$7 WHERE profile_id=$8 RETURNING *',[x,z,heading,b.sequence,now,b.dx,b.dz,id])).rows[0];}}
   return json({position:position(p),profileId:id,...(acquiring?{participant:await state(participant)}:{})});
  }
 }
 return null;
}
