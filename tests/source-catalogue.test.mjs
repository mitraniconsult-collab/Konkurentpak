import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {storefront} from './storefront-fixture.mjs';
const ranges=JSON.parse(readFileSync(new URL('../data/source-catalogue.json',import.meta.url)));
test('all 59 source images are local WebP files with original provenance',()=>{
 assert.deepEqual(ranges.map(r=>r.images.length),[17,24,11,7]);
 for(const range of ranges) for(const img of range.images){
  assert.equal(new URL(img.source).hostname,'konkurentpack.com');
  const file=readFileSync(new URL('../public'+img.src,import.meta.url));
  assert.equal(file.subarray(8,12).toString(),'WEBP');
 }
});
test('homepage contains four real ranges with no sample prices, stock or unsupported dimensions',()=>{
 const {dom,document}=storefront();
 try{
  assert.equal(document.querySelectorAll('#grid .card').length,4);
  assert.equal(document.querySelectorAll('#grid [data-add]').length,0);
  assert.equal(document.querySelectorAll('#grid .tag--sample').length,0);
  assert.equal(document.querySelectorAll('#grid a[href^="/bg/products/"]').length,4);
  for(const img of document.querySelectorAll('#grid img'))assert.ok(existsSync(new URL('../public'+img.getAttribute('src'),import.meta.url)));
 } finally {dom.window.close();}
});
