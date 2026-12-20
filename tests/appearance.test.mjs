import test from 'node:test';
import assert from 'node:assert/strict';
import {profile} from '../server/validation.mjs';
import {randomAccessories,isAccessory} from '../webgl-prototype/hope-accessory-catalog.js';

const base={role:'visitor',displayName:'小島旅人',appearance:{style:'short',skin:'#edc6a7',hair:'#654738',shirt:'#cc8a9e',pants:'#e6dcc7'}};

test('profiles without accessories stay valid',()=>{
 assert.deepEqual(profile(base).appearance,base.appearance);
});
test('accessories and their colours are kept, unknown ones refused',()=>{
 const look={...base.appearance,hat:'sunhat',held:'flag',glasses:'none',accent:'#f2c46d',shoe:'#ffffff',ribbon:'#dd7f9b',headscarf:'#cc8a9e',extra:'x'};
 const result=profile({...base,appearance:look}).appearance;
 assert.equal(result.hat,'sunhat');assert.equal(result.held,'flag');assert.equal(result.glasses,undefined);assert.equal(result.accent,'#f2c46d');assert.equal(result.extra,undefined);
 assert.throws(()=>profile({...base,appearance:{...base.appearance,hat:'crown'}}),/配件不正確/);
 assert.throws(()=>profile({...base,appearance:{...base.appearance,accent:'red'}}),/顏色格式錯誤/);
});
test('random island looks only use catalog accessories',()=>{
 let seed=1;const random=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let i=0;i<200;i++){const look=randomAccessories(random);for(const [k,v] of Object.entries(look))if(k!=='accent')assert.ok(isAccessory(k,v),k+':'+v);assert.doesNotThrow(()=>profile({...base,appearance:{...base.appearance,...look}}));}
});
