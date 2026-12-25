import test from 'node:test';
import assert from 'node:assert/strict';
import {cats,treePoint,bloomState,collect} from '../webgl-prototype/hope-exploration.js';
import {pieces,routes,routeClearance,mapPoint} from '../webgl-prototype/taiwan-layout.js';
import {createControlPump} from '../webgl-prototype/hope-control-pump.js';
import {phaseOffset,sampleDayCycle,DAY_CYCLE_MS} from '../webgl-prototype/hope-day-cycle.js';
import {movePredicted} from '../webgl-prototype/hope-movement-prediction.js';
import {IslandWorld} from '../server/world.mjs';
import map from '../webgl-prototype/server-assets/walkable-v23.json' with {type:'json'};
import {createApp} from '../server/app.mjs';
import {createWishStore} from '../webgl-prototype/hope-wish-store.js';

import points from '../webgl-prototype/station-points.json' with {type:'json'};
import controller from '../webgl-prototype/controller-map.json' with {type:'json'};

test('Taipei campus surrounds the hospital and keeps its entrance accessible',()=>{
 const world=new IslandWorld(map);
 const [hx,hz]=controller.campus.find(p=>p.name==='臺大癌醫中心').point;
 const tower=controller.campus.find(p=>p.name==='希望燈塔').point;
 const taipei=controller.sights.find(p=>p.name==='臺北 101').point;
 assert(hz<-30&&world.distance([hx,hz],taipei)<10);
 assert(world.distance([hx,hz],tower)<10);
 assert(!world.allowed(hx,hz)&&!world.allowed(...tower));
 assert(world.allowed(hx,hz+3.75)&&world.allowed(...map.spawn));
 assert(world.distance([hx,hz],map.director)<6&&world.distance([hx,hz],map.spawn)<10);
});

test('expanded Taiwan has connected stations, sights and 20 spaced arrivals',()=>{
 const world=new IslandWorld(map),arrivals=[];
 assert.deepEqual(controller.islands,pieces.map(p=>p.points));
 assert.equal(controller.sights.length,5);
 const cells=Array.from(world.cells,k=>world.point(k));
 assert(cells.length*map.step**2>1594.75*1.44,'expanded walkable area');
 const [gx,gz]=controller.sights.find(s=>s.name==='太魯閣牌樓').point;
 for(let dz=-1.5;dz<=1.5;dz+=map.step/2)assert(world.allowed(gx,gz+dz),'gate passage');
 for(const {name,x,z,r} of points.stations){
  assert(cells.some(p=>world.distance(p,[x,z])<r),name);
 }
 for(const {name,point} of controller.sights){
  assert(cells.some(p=>world.distance(p,point)<2),name);
 }
 for(let i=0;i<20;i++){
  const p=world.spawn(arrivals);
  assert(world.allowed(...p));
  assert(world.distance(p,map.director)>=2.5);
  assert(arrivals.every(q=>world.distance(p,q)>=1.8));
  assert(points.stations.every(({x,z,r})=>world.distance(p,[x,z])>r));
  arrivals.push(p);
 }
});

function generator(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
}

test('indexed clearance equals exhaustive distance, including seams and near ties',()=>{
 const points=routes.flat(),random=generator(50);
 function check(x,z){
  let expected=Infinity;
  for(const [a,b] of points)expected=Math.min(expected,Math.hypot(x-a,z-b));
  assert.equal(routeClearance(x,z),expected,`${x},${z}`);
 }
 for(const route of routes)for(const [i,[x,z]] of route.entries()){
  assert.equal(routeClearance(x,z),0);
  if(i)check((x+route[i-1][0])/2,(z+route[i-1][1])/2);
 }
 for(let i=0;i<2048;i++)check(...mapPoint(2*random()-.5,random()));
 for(const n of [NaN,Infinity,-Infinity,1e200])check(n,0);
});

test('movement stays connected, bounded and consistent with phone prediction',()=>{
 const world=new IslandWorld(map),random=generator(87);
 for(let i=0;i<4096;i++){
  const [x,z]=world.point(world.spawnCells[Math.floor(random()*world.spawnCells.length)]);
  const dx=random()*2-1,dz=random()*2-1,t=random()*.6-.1;
  const a=random()*2*Math.PI,other=[x+.65*Math.cos(a),z+.65*Math.sin(a)];
  const [u,v]=world.move(x,z,dx,dz,t,[other]);
  assert(world.allowed(u,v));
  assert(Math.hypot(u-x,v-z)<=Math.max(0,Math.min(.25,t))*2+1e-12);
  assert(Math.hypot(u-other[0],v-other[1])>=.58);
  assert.deepEqual(movePredicted({x,z},{dx,dz},t,world.allowed.bind(world),[{x:other[0],z:other[1]}]),{x:u,z:v});
 }
});

test('daylight repeats after whole cycles and manual preview never freezes it',()=>{
 const random=generator(72);
 for(let i=0;i<2000;i++){
  const t=Math.floor(random()*2e12),night=random()<.5,offset=phaseOffset(t,night);
  assert.equal(sampleDayCycle(t,offset).night,night);
  assert.equal(sampleDayCycle(t+DAY_CYCLE_MS/2,offset).night,!night);
  const a=sampleDayCycle(t),b=sampleDayCycle(t+DAY_CYCLE_MS*Math.floor(random()*100));
  assert(Math.abs(a.daylight-b.daylight)<1e-7);
  assert(a.daylight>=0&&a.daylight<=1);
 }
});

test('pointer bursts never overlap a pending send or lose the final stop',async()=>{
 const random=generator(21);
 for(let i=0;i<128;i++){
  let release,job,value=1;const sent=[];
  const pump=createControlPump({send:()=>new Promise(resolve=>{release=resolve;sent.push(value);}),
   schedule:(fn,ms)=>{assert(!job);job={fn,ms};return 1;},cancel:()=>{job=null;}});
  pump.request();const start=job.fn;job=null;start();
  const count=Math.floor(random()*120);
  for(let j=0;j<count;j++){value=random();pump.request();}
  value=0;pump.request(true);assert.equal(job,null);
  release();await Promise.resolve();assert.equal(job.ms,0);job.fn();
  release();await Promise.resolve();assert.deepEqual(sent,[1,0]);assert.equal(pump.audit().busy,false);
 }
});

test('one feed read per batch, cancellations and failures stay isolated',async()=>{
 let calls=0,finish,started;
 const db={transaction:fn=>fn(async()=>({rows:[{}]})),query:()=>new Promise((resolve,reject)=>{
  calls++;finish={resolve,reject};started.resolve();
 })};
 const app=createApp({db});
 async function subscribe(){
  const abort=new AbortController();
  const response=await app(new Request('http://localhost/api/events/resident-stream',{signal:abort.signal}));
  const reader=response.body.getReader();await reader.read();return {reader,abort};
 }
 for(const size of [1,7,31,128]){
  started=Promise.withResolvers();
  const before=calls,clients=await Promise.all(Array.from({length:size},subscribe));
  await started.promise;
  assert.equal(calls,before+1);
  for(let i=1;i<size;i+=3)clients[i].abort.abort();
  for(let i=2;i<size;i+=3)await clients[i].reader.cancel();
  if(size===7)finish.reject(Error('offline'));else finish.resolve({rows:[]});
  for(const [i,{reader}] of clients.entries()){
   const {done,value}=await reader.read();
   assert.equal(done,i%3!==0||size===7);
   if(!done){assert.match(new TextDecoder().decode(value),/^event: residents/);value.fill(0);await reader.cancel();}
  }
 }
});

test('wish lifecycle is idempotent across save, reload, duplicate and reordered actions',()=>{
 const random=generator(19),values=new Map();
 const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const model=new Map();
 let store=createWishStore(storage);
 for(let i=0;i<500;i++){
  const id='wish-'+Math.floor(random()*15);
  const action=['add','complete','archive'][Math.floor(random()*3)],prior=model.get(id);
  const valid=action==='add'?!prior:action==='complete'?prior==='lit':prior==='completed';
  assert.equal(Boolean(action==='add'?store.add('希望',2,id):store[action](id)),valid);
  if(valid)model.set(id,{add:'lit',complete:'completed',archive:'archived'}[action]);
  if(random()<.08){
   store=createWishStore(storage);
   for(const [key,state] of model)if(state==='completed')model.set(key,'archived');
  }
  assert.deepEqual(store.wishes.map(w=>[w.id,w.status]),[...model]);
 }
});

test('each collection is reachable, unique and stays collected on return',()=>{
 const world=new IslandWorld(map);
 assert.equal(world.allowed(...treePoint),false);
 assert.equal(cats.length,5);
 for(const [items,r] of [[cats,1.65],[controller.sights,3.1]]){
  const owned=new Set();
  for(const [i,{point}] of items.entries()){
   const k=world.spawnCells.find(k=>world.distance(world.point(k),point)<r);
   assert.notEqual(k,undefined);
   const [x,z]=world.point(k);
   assert.deepEqual(collect({x,y:0,z},items,r,owned),[i]);
   assert.deepEqual(collect({x,z},items,r,owned),[]);
  }
  assert.equal(owned.size,5);
 }
});
test('bloom triggers on crossing each ten, never on joins, repeats or decreases',()=>{
 for(let n=0;n<1500;n++){
  const {level,celebrate}=bloomState(n,n-1);
  assert(level>=0&&level<=10);
  if(n>0)assert.equal(celebrate,n%10===0);
  for(const previous of [null,n,n+10])assert.equal(bloomState(n,previous).celebrate,false);
 }
 assert.equal(bloomState(11,9).celebrate,true);
 assert.equal(bloomState(10,9).level,10);
});

test('server keeps v76 slide and player clearance, and excludes disconnected cells',()=>{
 const world=new IslandWorld({origin:[0,0],width:4,height:2,step:1,walkable:[0,1,3,4,5],spawn:[.5,.5]});
 assert.equal(world.allowed(3.5,.5),false);
 // Independent baseline now that prediction and server movement share the same implementation.
 const [x,z]=world.move(1.9,.5,1,1,1,[]);
 assert.ok(Math.abs(x-1.9785674201318386)<1e-12);
 assert.ok(Math.abs(z-.8535533905932742)<1e-12);
 const [stopX,stopZ]=world.move(.5,.5,1,0,.25,[[1.2,.5]]);
 assert.ok(Math.abs(stopX-.6111111111111112)<1e-12);
 assert.equal(stopZ,.5);
});
