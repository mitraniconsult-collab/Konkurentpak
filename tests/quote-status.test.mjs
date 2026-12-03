import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quoteStatusInput} from '../lib/quote-status.ts';
test('enquiry updates allow only a record ID and supported status, preserving customer data',()=>{
  assert.deepEqual(quoteStatusInput({id:'quote-123',status:'REVIEWING',email:'changed@example.com',customerName:'Changed'}),{id:'quote-123',status:'REVIEWING'});
  for(const input of [null,[],{id:'quote-123',status:'PAID'},{id:'',status:'NEW'},{id:42,status:'NEW'}])assert.equal(quoteStatusInput(input),null);
});
