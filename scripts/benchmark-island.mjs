// Run from the checkout under test. No database credentials or network requests.
import assert from 'node:assert/strict';
import {createApp} from '../server/app.mjs';
const start=performance.now();
const {routeClearance,mapPoint}=await import('../webgl-prototype/taiwan-layout.js');
const importMs=performance.now()-start;

const points=Array.from({length:4096},(_,i)=>mapPoint((i%64+.5)/64,(Math.floor(i/64)+.5)/64));
function scan(){
 let sum=0;
 for(const [x,z] of points)sum+=routeClearance(x,z);
 return sum;
}
const first=performance.now(),checksum=scan(),firstMs=performance.now()-first,times=[];
for(let i=0;i<7;i++){
 const t=performance.now();
 assert.equal(scan(),checksum);
 times.push(performance.now()-t);
}
console.log(JSON.stringify({queries:points.length,checksum,importMs,firstMs,medianMs:times.sort((a,b)=>a-b)[3]}));

// Count actual query calls for one simultaneous subscription burst, excluding seeding.
let queries=0;
const db={transaction:fn=>fn(async()=>({rows:[{}]})),query:async()=>{queries++;return {rows:[]};}};
const app=createApp({db});
const readers=await Promise.all(Array.from({length:128},async()=>{
 const res=await app(new Request('http://localhost/api/events/resident-stream'));
 return res.body.getReader();
}));
await Promise.all(readers.map(async r=>{
 await r.read();
 assert.match(new TextDecoder().decode((await r.read()).value),/^event: residents/);
 await r.cancel();
}));
console.log({subscribers:readers.length,queries});
