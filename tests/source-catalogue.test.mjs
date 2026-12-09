import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ranges=JSON.parse(readFileSync(new URL('../data/source-catalogue.json',import.meta.url)));
test('all 59 source images are local WebP files with original provenance',()=>{
 assert.deepEqual(ranges.map(r=>r.images.length),[17,24,11,7]);
 for(const range of ranges) for(const img of range.images){
  assert.equal(new URL(img.source).hostname,'konkurentpack.com');
  const file=readFileSync(new URL('../public'+img.src,import.meta.url));
  assert.equal(file.subarray(8,12).toString(),'WEBP');
 }
});
