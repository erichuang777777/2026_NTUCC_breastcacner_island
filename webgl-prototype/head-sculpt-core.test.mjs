import test from 'node:test';import assert from 'node:assert/strict';import {buildAdjacency,brushWeights,grabBrush,smoothBrush,createHistory} from './head-sculpt-core.js';
test('grab is local, symmetric, bounded and does not accumulate within a stroke',()=>{
 const base=new Float32Array([.2,.6,.1,-.2,.6,.1,0,.9,.1,.2,.6,-.2]),normals=new Float32Array([0,0,1,0,0,1,0,0,1,0,0,-1]);const w=brushWeights(base,normals,[.2,.6,.1],.1,[0,0,1],true),out=base.slice();grabBrush(base,out,w,[1,.1,0],.1,1);assert(out[0]>base[0]);assert.equal(out[0],-out[3]);assert(Math.abs(out[0]-base[0])<=.060001);assert.deepEqual(out.slice(6),base.slice(6));const once=out.slice();grabBrush(base,out,w,[1,.1,0],.1,1);assert.deepEqual(out,once);
});
test('smoothing reduces a local spike and history restores exact coordinates',()=>{
 const p=new Float32Array([0,0,1,-1,0,0,1,0,0,0,1,0,0,-1,0]);const before=p.slice(),adj=buildAdjacency([0,1,3,0,3,2,0,2,4,0,4,1],5);const w={primary:new Float32Array([1,0,0,0,0]),mirror:new Float32Array(5)};smoothBrush(p,adj,w,1);assert(p[2]<1&&p[2]>0);assert.deepEqual(p.slice(3),before.slice(3));const h=createHistory(2);assert(h.record(before,p));assert.deepEqual(h.undo(p),before);assert.deepEqual(h.redo(before),p);assert(!h.record(p,p));
});
