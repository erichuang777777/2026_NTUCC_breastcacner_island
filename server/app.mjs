import {randomUUID,randomBytes} from 'node:crypto';
import {ApiError,requireValue as need,digest,secret,cookie,verifyPassword,profile,publicProfile} from './validation.mjs';
import {articleRoutes} from './articles.mjs';
import {eventRoutes,residentFeed,taipeiDate} from './events.mjs';
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const stamp=()=>new Date().toISOString();
// 還願碼: 12 characters without look-alikes (0/O, 1/I/L), about 59 random bits.
const wishAlphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789',isWishKey=v=>/^[A-HJKMNP-Z2-9]{12}$/.test(v),showWishKey=k=>k.match(/.{4}/g).join('-');
function wishKey(){let key='';while(key.length<12)for(const b of randomBytes(16))if(b<248&&key.length<12)key+=wishAlphabet[b%31];return key;}
export function createApp({db,store,seed,world,checkpoints=null,env=process.env,clock=()=>Date.now()}){
 async function ensureSeed(){await db.transaction(async q=>{await q('SELECT pg_advisory_xact_lock(20971114)');if((await q("SELECT key FROM content_settings WHERE key='seeded'")).rows.length)return;for(const station of seed.stations)for(const [i,item] of station.items.entries()){const p={title:item.title,body:item.body,summary:item.summary||'',stations:[station.id],stage:'一般衛教',author:'',reviewer:'',source:item.source||'',order:i,attachments:[]};await q('INSERT INTO articles VALUES($1,$2,NULL,$3,1,$4)',[randomUUID(),JSON.stringify(p),'draft',stamp()]);}await q("INSERT INTO content_settings VALUES('seeded','1')");});}
 let seeded;async function seedOnce(){if(!seeded)seeded=ensureSeed().catch(e=>{seeded=null;throw e;});return seeded;}
 async function handler(req,context={}){const url=new URL(req.url),path=url.pathname,method=req.method,now=clock()/1000,today=taipeiDate(clock());let parsed;
  async function body(limit=512000){need((req.headers.get('content-type')||'').startsWith('application/json'),'需要 JSON 格式。',415);if(parsed)return parsed;const length=Number(req.headers.get('content-length'));need(!length||length<=limit,'資料過大。',413);const reader=req.body?.getReader();need(reader,'沒有資料。');const chunks=[];let total=0;while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>limit){await reader.cancel();throw new ApiError(413,'資料過大。');}chunks.push(value);}try{parsed=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ApiError(400,'JSON 格式錯誤。');}need(parsed&&typeof parsed==='object'&&!Array.isArray(parsed),'需要物件格式。');return parsed;}
  try{
   if(!path.startsWith('/api/'))return json({error:'找不到服務。'},404);
   if(method!=='GET'&&!path.startsWith('/api/agent/')){need(req.headers.get('origin')===url.origin,'請從希望島頁面操作。',403);need(['same-origin','none'].includes(req.headers.get('sec-fetch-site')||'same-origin'),'不接受跨網站操作。',403);}
   if(path==='/api/health'){await db.query('SELECT 1');return json({ok:true,backend:'netlify-postgres',features:['articles','attachments','agent-api','events','profiles','controller','shared-wishes']});}
   await seedOnce();
   if(path==='/api/events/resident-stream'&&method==='GET')return stream(req);
   if(path==='/api/admin/login'&&method==='POST'){
    const b=await body();need(typeof b.password==='string'&&b.password.length>=8&&b.password.length<=128,'密碼長度須為 8 至 128 字元。');const ip=context.ip||'unknown',key=digest(ip),bucket=(await db.query('INSERT INTO login_limits VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN login_limits.reset_at<$3 THEN 1 ELSE login_limits.attempts+1 END,reset_at=CASE WHEN login_limits.reset_at<$3 THEN $2 ELSE login_limits.reset_at END RETURNING attempts',[key,now+300,now])).rows[0];need(bucket.attempts<=8,'嘗試過多，請五分鐘後再試。',429);const saved=(await db.query("SELECT value FROM content_settings WHERE key='password'")).rows[0];const hash=env.HOPE_ADMIN_PASSWORD_HASH||saved?.value;need(hash,'管理登入尚未完成部署設定。',503);need(await verifyPassword(b.password,hash),'密碼不正確。',401);const token=secret();await db.query('DELETE FROM admin_sessions WHERE expires<$1',[now]);await db.query('INSERT INTO admin_sessions VALUES($1,$2)',[digest(token),now+28800]);return json({authenticated:true},200,{'Set-Cookie':`hope_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${url.protocol==='https:'?'; Secure':''}`});
   }
   if(path==='/api/admin/setup')throw new ApiError(403,'雲端管理密碼需由部署環境設定，不能公開註冊管理員。');
   return await db.transaction(async q=>{const session=cookie(req,'hope_admin'),adminToken=digest(session),authenticated=!!session&&!!(await q('SELECT token FROM admin_sessions WHERE token=$1 AND expires>$2',[adminToken,now])).rows.length;
    if(path==='/api/admin/session'&&method==='GET')return json({authenticated,configured:!!env.HOPE_ADMIN_PASSWORD_HASH||!!(await q("SELECT key FROM content_settings WHERE key='password'")).rows.length,today,cloud:true,chunkedUploads:true});
    if(path==='/api/admin/logout'&&method==='POST'){await q('DELETE FROM admin_sessions WHERE token=$1',[adminToken]);return json({ok:true},200,{'Set-Cookie':`hope_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${url.protocol==='https:'?'; Secure':''}`});}
    if(path.startsWith('/api/admin/'))need(authenticated,'請先登入管理介面。',401);
    if(path==='/api/admin/wishes'&&method==='GET'){
     const after=url.searchParams.get('after');
     if(after===null){
      const {rows}=await q('SELECT status, COUNT(*) AS n FROM wishes GROUP BY status');
      return json(Object.fromEntries(rows.map(r=>[r.status,Number(r.n)])));
     }
     need(after===''||/^wish-[a-f0-9]{32}$/.test(after),'願望分頁識別碼錯誤。');
     // Keep each response below the function payload limit. Never export owner credentials.
     const {rows}=await q(`SELECT id,text,island,status,created_at AS "createdAt",completed_at AS "completedAt"
       FROM wishes WHERE id > $1 ORDER BY id LIMIT 1001`,[after]);
     return json({wishes:rows.slice(0,1000),next:rows.length>1000?rows[999].id:null});
    }
    // Clearing every wish is irreversible, so the request must carry the exact confirmation phrase.
    if(path==='/api/admin/wishes'){need(method==='DELETE','請重新整理頁面。',405);const b=await body();need(b.confirm==='清空所有願望','請輸入「清空所有願望」確認。');const deleted=Number((await q('SELECT COUNT(*) n FROM wishes')).rows[0].n);await q('DELETE FROM wishes');return json({deleted});}
    if(path==='/api/admin/entry'){if(method==='PATCH'){const b=await body();let u;try{u=new URL(b.url);}catch{throw new ApiError(400,'網址格式錯誤。');}need(u.protocol==='https:'&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash,'請輸入 HTTPS 網站根網址。');await q("INSERT INTO content_settings VALUES('entry_url',$1) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[u.origin]);}else need(method==='GET','操作不支援。',405);const entry=(await q("SELECT value FROM content_settings WHERE key='entry_url'")).rows[0];return json({url:env.HOPE_PUBLIC_URL||entry?.value||url.origin,localOnly:false,cloud:true});}
    const ctx={req,path,method,q,json,body,seed,world,checkpoints,authenticated,adminToken,store,today,now,clock};const response=await articleRoutes(ctx)||await eventRoutes(ctx);if(response)return response;
    if(path==='/api/profiles'&&method==='GET')return json({profiles:(await q("SELECT * FROM resident_profiles WHERE status='draft' ORDER BY updated_at DESC LIMIT 100")).rows.map(publicProfile)});
    if(path==='/api/profiles'&&method==='POST'){const p=profile(await body()),row=(await q('INSERT INTO resident_profiles(id,status,display_name,role,appearance_json,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$6) RETURNING *',[randomUUID(),'draft',p.displayName,p.role,JSON.stringify(p.appearance),stamp()])).rows[0];return json({profile:publicProfile(row)},201);}
    const match=path.match(/^\/api\/profiles\/([a-f0-9-]{36})$/);if(match){const id=match[1];if(method==='GET'){const r=(await q('SELECT * FROM resident_profiles WHERE id=$1',[id])).rows[0];need(r,'找不到角色。',404);return json({profile:publicProfile(r)});}if(method==='PATCH'){const p=profile(await body()),r=(await q("UPDATE resident_profiles SET role=$1,appearance_json=$2,display_name=$3,updated_at=$4 WHERE id=$5 AND status='draft' RETURNING *",[p.role,JSON.stringify(p.appearance),p.displayName,stamp(),id])).rows[0];need(r,'找不到可編輯角色。',404);return json({profile:publicProfile(r)});}if(method==='DELETE'){const r=await q("DELETE FROM resident_profiles WHERE id=$1 AND status='draft'",[id]);need(r.rowCount,'找不到可刪除角色。',404);return json({deleted:true});}}
    if(path==='/api/wishes'||path==='/api/wishes/key'||/^\/api\/wishes\/wish-[a-f0-9]{32}$/.test(path)){let token=cookie(req,'hope_wisher');if(!isWishKey(token)&&!/^[A-Za-z0-9_-]{32,128}$/.test(token))token=wishKey();let owner=digest(token);const wisher=t=>({'Set-Cookie':`hope_wisher=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000${url.protocol==='https:'?'; Secure':''}`}),headers=wisher(token);
     // The wisher cookie doubles as a short 還願碼 people can write down and type on another phone.
     if(path==='/api/wishes/key'){need(method==='POST','請重新整理頁面。',405);const b=await body();
      if(b.key===undefined){if(!isWishKey(token)){const fresh=wishKey();await q('UPDATE wishes SET owner=$1 WHERE owner=$2',[digest(fresh),owner]);token=fresh;}return json({key:showWishKey(token)},200,wisher(token));}
      const key=String(b.key).toUpperCase().replace(/[\s-]/g,'');need(isWishKey(key),'還願碼是 12 個英文字母或數字。');const target=digest(key);
      need((await q('SELECT 1 FROM wishes WHERE owner=$1 LIMIT 1',[target])).rows.length,'找不到這組還願碼的願望，請再核對一次。',404);
      if(target!==owner)await q('UPDATE wishes SET owner=$1 WHERE owner=$2',[target,owner]);return json({key:showWishKey(key)},200,wisher(key));}
     if(method==='GET'&&path==='/api/wishes'){const rows=(await q('SELECT * FROM wishes ORDER BY created_at DESC LIMIT 10000')).rows;return json({wishes:rows.map(w=>({id:w.id,text:w.owner===owner||authenticated?w.text:'',island:w.island,status:w.status,createdAt:w.created_at,completedAt:w.completed_at,canEdit:w.owner===owner||authenticated}))},200,headers);}
     const b=await body();if(method==='POST'&&path==='/api/wishes'){need(typeof b.id==='string'&&/^wish-[a-f0-9]{32}$/.test(b.id),'願望識別碼錯誤。');need(typeof b.text==='string'&&b.text.trim().length>0&&b.text.trim().length<=200,'願望須為 1 至 200 字。');need(Number.isInteger(b.island)&&b.island>=0&&b.island<10,'島嶼不正確。');const row=(await q('SELECT * FROM wishes WHERE id=$1',[b.id])).rows[0];if(row){need(row.owner===owner,'願望識別碼已存在。',409);need(row.text===b.text.trim()&&row.island===b.island,'識別碼內容不同。',409);return json({id:row.id},200,headers);}await q('INSERT INTO wishes VALUES($1,$2,$3,$4,$5,$6,NULL)',[b.id,owner,b.text.trim(),b.island,'lit',stamp()]);return json({id:b.id},201,headers);}
     if(method==='PATCH'&&path!=='/api/wishes'){const id=path.split('/').at(-1),w=(await q('SELECT * FROM wishes WHERE id=$1 FOR UPDATE',[id])).rows[0];need(w&&(w.owner===owner||authenticated),'無法修改此願望。',403);need(['completed','archived'].includes(b.status),'狀態錯誤。');need(w.status===b.status||(w.status==='lit'&&b.status==='completed')||(w.status==='completed'&&b.status==='archived'),'願望狀態已更新。',409);await q('UPDATE wishes SET status=$1,completed_at=COALESCE(completed_at,$2) WHERE id=$3',[b.status,stamp(),id]);return json({ok:true},200,headers);}
    }
    throw new ApiError(404,'找不到這項服務。');
   });
  }catch(e){if(e instanceof ApiError)return json({error:e.message},e.status);console.error('Hope API failure',{code:e.code||e.name});return json({error:'雲端服務暫時無法使用，請稍後重試。'},503);}
 }
 // All streams in this app instance subscribe to the same public feed.
 const subscribers=new Set(),encoder=new TextEncoder();
 let timer,reading=false;
 async function broadcast(){
  timer=null;
  reading=true;
  const batch=[...subscribers];
  try{
   const time=clock(),state=await residentFeed((s,a)=>db.query(s,a),taipeiDate(time),time/1000);
   const frame=encoder.encode('event: residents\ndata: '+JSON.stringify(state)+'\n\n');
   for(const client of batch)if(subscribers.has(client))client.controller.enqueue(frame.slice());
  }catch{
   for(const client of batch)client.close();
  }finally{
   reading=false;
   if(subscribers.size)timer=setTimeout(broadcast,250);
  }
 }
 function stream(req){
  let expiry;
  const client={close};
  function close(){
   if(!subscribers.delete(client))return;
   clearTimeout(expiry);
   req.signal.removeEventListener('abort',close);
   client.controller?.close();
   if(!subscribers.size){clearTimeout(timer);timer=null;}
  }
  return new Response(new ReadableStream({
   start(controller){
    client.controller=controller;
    subscribers.add(client);
    controller.enqueue(encoder.encode('retry: 500\n\n'));
    if(req.signal.aborted)return close();
    req.signal.addEventListener('abort',close,{once:true});
    expiry=setTimeout(close,20000);
    if(!reading&&!timer)timer=setTimeout(broadcast,0);
   },
   cancel(){client.controller=null;close();}
  }),{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'}});
 }
 return handler;
}
