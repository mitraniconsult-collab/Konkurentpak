import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePrice,priceInput,quotedSku,notesWithoutProduct,weekStart} from '../app/admin/_lib/model.ts';

test('staff can type prices with a comma or a dot; anything else is not a price',()=>{
  assert.equal(parsePrice('0,62'),62); assert.equal(parsePrice('0.62'),62); assert.equal(parsePrice('1 200,5'),120050); assert.equal(parsePrice('3'),300);
  for(const bad of ['','abc','-1','1,2,3','1000001']) assert.equal(parsePrice(bad),null,bad);
  assert.equal(priceInput(58),'0,58');
});
test('the product a visitor asked about is read from the quote notes and hidden from the note shown to staff',()=>{
  assert.equal(quotedSku('Product: KP-0201-300\nТрябват до 18 декември.'),'KP-0201-300');
  assert.equal(quotedSku('Без продукт'),null); assert.equal(quotedSku(null),null);
  assert.equal(notesWithoutProduct('Product: KP-0201-300\nТрябват до 18 декември.'),'Трябват до 18 декември.');
});
test('a week starts on Monday at midnight in Sofia',()=>{
  assert.equal(weekStart(new Date('2026-12-08T09:00:00Z')).toISOString(),'2026-12-06T22:00:00.000Z');
  assert.equal(weekStart(new Date('2026-12-06T21:30:00Z')).toISOString(),'2026-11-29T22:00:00.000Z');
});
