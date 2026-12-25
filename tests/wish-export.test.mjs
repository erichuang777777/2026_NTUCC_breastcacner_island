import test from 'node:test';
import assert from 'node:assert/strict';
import {wishCSV} from '../webgl-prototype/hope-wish-export.js';

test('wish CSV preserves quotes, multiline text, timestamps and status while neutralizing formulas',()=>{
 const w={id:'w1',text:'=1+1,"平安"\n順利',status:'archived',createdAt:'2026-01-01',completedAt:'2026-01-02',island:0};
 const csv=wishCSV([w]);
 assert(csv.startsWith('\ufeff'));
 assert(csv.endsWith(`"'=1+1,""平安""\n順利","病理科","已還願（已封存）","2026-01-01","2026-01-02","w1"`));
 assert.equal(w.text,'=1+1,"平安"\n順利');
 assert.match(wishCSV([{...w,status:'lit',completedAt:null}]),/"點亮中","2026-01-01","","w1"/);
});
