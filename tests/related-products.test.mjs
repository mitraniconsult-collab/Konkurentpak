import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseRelatedIds,combineRelated} from '../lib/related-products.ts';

test('related selections reject self-links, duplicates, malformed input and oversized lists',()=>{
 assert.deepEqual(parseRelatedIds([],'self'),[]);
 assert.deepEqual(parseRelatedIds(['one','two'],'self'),['one','two']);
 for(const ids of [null,'one',{},['self'],['one','one'],['one',2],['<script>'],['a','b','c','d','e']])assert.equal(parseRelatedIds(ids,'self'),null);
});
test('manual priority survives unordered database results and excludes missing/archived records',()=>{
 const p=id=>({id});
 // The public query returns ACTIVE records only; a selected archived record is absent.
 const related=combineRelated('self',['archived','second','first'],[p('first'),p('second')],[p('self'),p('second'),p('same')],[p('same'),p('other'),p('overflow')]);
 assert.deepEqual(related.map(p=>p.id),['second','first','same','other']);
 assert.equal(related.some(p=>p.id==='archived'),false);
});
test('automatic recommendations fill categories with only one product and never repeat self',()=>{
 assert.deepEqual(combineRelated('self',[],[],[],[{id:'self'},{id:'a'},{id:'a'},{id:'b'}]).map(p=>p.id),['a','b']);
 assert.deepEqual(combineRelated('self',['missing'],[],[],[]),[]);
});
