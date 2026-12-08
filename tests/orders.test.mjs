import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cartItems,orderInput,orderTotals,orderEmail,maxLines,guessCarrier,trackingLink,shipInput,pickedDay} from '../lib/orders.ts';

const valid={clientId:'6f1c2a10-0000-4000-8000-000000000001',items:[{productId:'cmabc123',quantity:200}],locale:'bg',customerName:'Мария Петрова',email:'maria@example.bg',phone:'0888 412 905',
  deliveryMethod:'ECONT_OFFICE',city:'Пловдив',address:'Офис Пловдив Център',paymentMethod:'BANK_TRANSFER',terms:true,expectedTotalCents:14880};

test('a cart is a short list of distinct products with whole, positive quantities',()=>{
  assert.deepEqual(cartItems([{productId:'a1',quantity:2},{productId:'b2',quantity:100000}]),[{productId:'a1',quantity:2},{productId:'b2',quantity:100000}]);
  for(const bad of [[],null,{},[{productId:'a1',quantity:0}],[{productId:'a1',quantity:1.5}],[{productId:'a1',quantity:100001}],[{productId:'a1',quantity:'2'}],
    [{productId:"a1' OR 1=1",quantity:1}],[{productId:'a1',quantity:1},{productId:'a1',quantity:2}],Array.from({length:maxLines+1},(_,i)=>({productId:`p${i}`,quantity:1}))])
    assert.equal(cartItems(bad),null,JSON.stringify(bad)?.slice(0,60));
});

test('prices are without VAT; 20% VAT is added once on the whole order and rounded to the cent',()=>{
  assert.deepEqual(orderTotals([{unitCents:62,quantity:200},{unitCents:3,quantity:1}]),{subtotalCents:12403,vatCents:2481,totalCents:14884});
  assert.deepEqual(orderTotals([]),{subtotalCents:0,vatCents:0,totalCents:0});
});

test('the checkout accepts a complete order and names the first wrong field otherwise',()=>{
  const ok=orderInput(valid);
  assert.equal(typeof ok,'object'); assert.equal(ok.companyName,null); assert.equal(ok.notes,null); assert.equal(ok.city,'Пловдив');
  const pickup=orderInput({...valid,deliveryMethod:'PICKUP',city:'',address:''});
  assert.equal(pickup.city,null); assert.equal(pickup.address,null);
  const firm=orderInput({...valid,asCompany:true,companyName:'Медена къща ЕООД',companyEik:'204512345',companyVat:'BG204512345'});
  assert.equal(firm.companyEik,'204512345'); assert.equal(firm.companyVat,'BG204512345');
  assert.equal(orderInput({...valid,companyName:'ignored'}).companyName,null);
  assert.equal(orderInput({...valid,notes:'ред 1\nред 2'}).notes,'ред 1\nред 2');
  for(const [change,field] of [[{clientId:'x'},'clientId'],[{items:[]},'items'],[{customerName:' '},'customerName'],[{email:'maria@'},'email'],[{phone:'abc'},'phone'],
    [{asCompany:true},'companyName'],[{asCompany:true,companyName:'ACME',companyEik:'12345'},'companyEik'],[{asCompany:true,companyName:'ACME',companyEik:'204512345',companyVat:'DE123'},'companyVat'],
    [{deliveryMethod:'DRONE'},'deliveryMethod'],[{city:''},'city'],[{address:''},'address'],[{paymentMethod:'CARD'},'paymentMethod'],[{notes:'x'.repeat(2001)},'notes'],
    [{terms:'yes'},'terms'],[{expectedTotalCents:0},'expectedTotalCents'],[{customerName:'Мария\nBcc: x@evil.test'},'customerName'],[{address:'ул. 1\u0000'},'address']])
    assert.equal(orderInput({...valid,...change}),field,JSON.stringify(change).slice(0,60));
});

const order={...orderInput(valid),number:1001,status:'NEW',subtotalCents:12400,vatCents:2480,totalCents:14880,lines:[{sku:'KP-0201-300',name:'Кашон 0201, 300×200×150',unitCents:62,quantity:200}]};
test('the customer gets the order in their language with totals, delivery and how to pay',()=>{
  const placed=orderEmail(order,'placed');
  assert.equal(placed.subject,'Получихме поръчка № 1001');
  for(const part of ['Здравейте, Мария Петрова','Кашон 0201, 300×200×150 (KP-0201-300) — 200 ×','Общо с ДДС','До офис на Еконт, Пловдив, Офис Пловдив Център','проформа фактура','на куриера по неговата тарифа'])
    assert.ok(placed.text.includes(part),part);
  const en=orderEmail({...order,locale:'en',deliveryMethod:'PICKUP',paymentMethod:'CASH_ON_DELIVERY'},'placed');
  assert.equal(en.subject,'We have received order № 1001'); assert.ok(en.text.includes('Collection from the warehouse (41 Iliyantsi Blvd'));
  assert.ok(!en.text.includes('courier at their rate'),'no courier fee for collection');
});
test('staff are notified in Bulgarian, and status changes have their own subject',()=>{
  const staff=orderEmail({...order,locale:'en',companyName:'ACME Ltd',companyEik:'204512345',companyVat:null},'staff');
  assert.ok(staff.subject.startsWith('Нова поръчка № 1001: ACME Ltd')); assert.ok(staff.text.includes('Фактура към: ACME Ltd, ЕИК 204512345'));
  assert.equal(orderEmail(order,'SHIPPED').subject,'Поръчка № 1001: изпратена');
  assert.equal(orderEmail({...order,locale:'en'},'CANCELLED').subject,'Order № 1001: cancelled');
});

test('the courier is recognised from the shape of the tracking number',()=>{
  assert.equal(guessCarrier('1051602139445'),'ECONT'); assert.equal(guessCarrier('617 0845 3210'),'SPEEDY'); assert.equal(guessCarrier('1onbln542403427'),'SAMEDAY');
  assert.equal(guessCarrier('1234577890'),'DHL'); assert.equal(guessCarrier('0123456789'),'BOXNOW');
  for(const n of ['','abc','51602139445','CP004148151BG']) assert.equal(guessCarrier(n),null,n);
});
test('tracking links go to the courier\'s own page; own delivery has none; "other" uses the address staff typed',()=>{
  assert.equal(trackingLink('ECONT','1051602139445'),'https://www.econt.com/services/track-shipment/1051602139445');
  assert.equal(trackingLink('SPEEDY','61708453210'),'https://www.speedy.bg/bg/track-shipment?shipmentNumber=61708453210');
  assert.equal(trackingLink('OWN','x'),null); assert.equal(trackingLink('OTHER','x','https://track.example/1'),'https://track.example/1'); assert.equal(trackingLink(null,'x'),null);
});
const now=new Date('2026-12-09T09:00:00Z');
test('a picked day is today (now), an earlier day up to 60 days back, never the future',()=>{
  assert.equal(pickedDay('2026-12-09',now),now); assert.equal(pickedDay('2026-12-01',now).toISOString(),'2026-12-01T10:00:00.000Z');
  for(const d of ['2026-12-10','2026-09-01','09.12.2026','',null]) assert.equal(pickedDay(d,now),null,String(d));
});
test('shipping needs a courier and a clean tracking number; own delivery needs none; "other" accepts only a web address',()=>{
  const ok=shipInput({carrier:'econt'.toUpperCase(),numbers:[' 1051 6021 39445 ','1051602139445'],shippedOn:'2026-12-09',notify:true},now);
  assert.deepEqual(ok.numbers,['1051602139445']); assert.equal(ok.notify,true); assert.equal(ok.shippedAt,now);
  assert.deepEqual(shipInput({carrier:'OWN',numbers:['ignored'],shippedOn:'2026-12-09'},now).numbers,[]);
  assert.equal(shipInput({carrier:'OTHER',numbers:['AB12'],trackingUrl:'https://track.example/AB12',shippedOn:'2026-12-09'},now).trackingUrl,'https://track.example/AB12');
  for(const [raw,field] of [[{carrier:'POST',numbers:['1']},'carrier'],[{carrier:'ECONT',numbers:[]},'numbers'],[{carrier:'ECONT',numbers:['<script>']},'numbers'],[{carrier:'ECONT',numbers:Array(6).fill('12345')},'numbers'],
    [{carrier:'OTHER',numbers:['AB12'],trackingUrl:'javascript:alert(1)'},'trackingUrl'],[{carrier:'ECONT',numbers:['1051602139445'],shippedOn:'2026-12-31'},'shippedOn']])
    assert.equal(shipInput({shippedOn:'2026-12-09',...raw},now),field,JSON.stringify(raw));
});
test('the shipping email carries every tracking link and the order status link; pickup gets its own message',()=>{
  const shipped=orderEmail({...order,status:'SHIPPED',carrier:'ECONT',trackingNumbers:['1051602139445','1051602139446'],statusUrl:'https://shop.test/bg/order/abc'},'SHIPPED');
  assert.equal(shipped.subject,'Поръчка № 1001: изпратена');
  for(const part of ['изпратена с Еконт','Товарителница 1051602139445: https://www.econt.com/services/track-shipment/1051602139445','Товарителница 1051602139446','Състояние на поръчката: https://shop.test/bg/order/abc'])
    assert.ok(shipped.text.includes(part),part);
  const own=orderEmail({...order,locale:'en',carrier:'OWN',trackingNumbers:[],paymentMethod:'CASH_ON_DELIVERY'},'SHIPPED');
  assert.ok(own.text.includes('has been shipped with our own delivery.'),own.text); assert.ok(own.text.includes('Please pay €148.80 on delivery.'),own.text); assert.ok(!own.text.includes('Tracking number'));
  const ready=orderEmail({...order,deliveryMethod:'PICKUP',paidAt:null},'READY');
  assert.equal(ready.subject,'Поръчка № 1001 е готова за вземане'); assert.ok(ready.text.includes('бул. Илиянци 41') && ready.text.includes('Сума за плащане: 148,80'));
  assert.ok(orderEmail(order,'placed').text.includes('Основание: Поръчка 1001'));
});
