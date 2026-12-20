import test from 'node:test';import assert from 'node:assert/strict';
import {deformFaceContour,cheekWeight,clampStrength} from './face-contour-edit.js';
test('cheek moves inward, temple fills outward; ear, lobe, centre and neck remain unchanged',()=>{
 const base=new Float32Array([.22,.60,.13,-.22,.60,.13,.22,.76,.13,-.22,.76,.13,.245,.565,.08,.25,.72,.09,0,.6,.2,.2,.4,.1]);const out=new Float32Array(base.length);
 deformFaceContour(base,out,100,100);assert(out[0]<base[0]);assert(out[6]>base[6]);assert.equal(out[0],-out[3]);assert.equal(out[6],-out[9]);assert.deepEqual(out.slice(12),base.slice(12));
 const once=out.slice();deformFaceContour(base,out,100,100);assert.deepEqual(out,once);deformFaceContour(base,out,0,0);assert.deepEqual(out,base);assert.throws(()=>deformFaceContour(base,base,50,50));assert.equal(clampStrength(Infinity),0);
});
test('ear-facing vertices stay fixed and maximum cheek inset retains lateral order',()=>{
 for(const y of [.53,.6,.68,.76])for(const z of [-.1,0,.04])assert.equal(cheekWeight(.25,y,z),0);
 let last=-Infinity;for(let x=.1;x<.3;x+=.0001){const mapped=x-.03*cheekWeight(x,.6,.13);assert(mapped>last);last=mapped;}
});
