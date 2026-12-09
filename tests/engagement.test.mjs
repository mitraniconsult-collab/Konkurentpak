import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {analyticsInput,analyticsPath,chatInput} from '../lib/engagement-input.ts';
const id='43ced3f6-352a-4492-b339-4182c7dc6d43';
const code=readFileSync(new URL('../public/engagement.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function page(initial={},fetcher){
 const dom=new JSDOM('<body><button id="target" data-quote>Quote</button><input value="private@example.com"></body>',{url:'https://preview.example.com/bg/products?email=private@example.com',runScripts:'outside-only',pretendToBeVisual:true});
 const preferences={analytics:false,chat:false,...initial},requests=[];
 dom.window.kpConsent={version:3,id:()=>id,chosen:purpose=>!!preferences[purpose],allows:purpose=>!!preferences[purpose],open:()=>{}};
 dom.window.fetch=async(url,options={})=>{requests.push({url,options,body:options.body?JSON.parse(options.body):null});return fetcher?fetcher(url,options):{ok:true,status:204,json:async()=>({})};};
 dom.window.eval(code);return {dom,document:dom.window.document,preferences,requests};
}
test('analytics validates paths and coarse cells; no query strings, administration or free text is stored',()=>{
 const raw={consentId:id,sessionId:id,version:3,path:'/bg/products/test-box',locale:'bg',type:'click',x:3,y:9,email:'private@example.com',text:'not stored'};
 const parsed=analyticsInput(raw);assert.equal('email'in parsed.event,false);assert.equal('text'in parsed.event,false);
 for(const path of ['/admin','/api/quotes','/bg/products?email=test@example.com','/bg/products/test%20box','https://other.example'])assert.equal(analyticsPath(path),false);
 for(const invalid of [{...raw,x:10},{...raw,y:-1},{...raw,x:1.5},{...raw,version:2},{...raw,type:'keystroke'},{...raw,sessionId:'bad'}])assert.equal(analyticsInput(invalid),null);
 const message=chatInput({message:'  Hello  ',clientId:id,author:'STAFF',conversationId:'someone-else'});assert.deepEqual(message,{clientId:id,body:'Hello'});
 for(const input of [null,{message:' ',clientId:id},{message:'x'.repeat(2001),clientId:id},{message:'ok',clientId:'invalid'}])assert.equal(chatInput(input),null);
});
test('no requests or chat storage before permission; analytics stops and clears its session on withdrawal',async()=>{
 const p=page();try{
 assert.equal(p.requests.length,0);assert.equal(p.document.querySelector('#kp-chat-panel'),null);assert.equal(p.dom.window.sessionStorage.getItem('kp_analytics'),null);
 p.preferences.analytics=true;p.dom.window.dispatchEvent(new p.dom.window.Event('kp-consent-change'));await tick();
 assert.equal(p.requests[0].body.type,'pageview');assert.equal(p.requests[0].body.path,'/bg/products');assert.equal(JSON.stringify(p.requests).includes('private@example.com'),false);
 p.document.querySelector('#target').click();await tick();assert.ok(p.requests.some(r=>r.body?.type==='quote_open'));
 p.preferences.analytics=false;p.dom.window.dispatchEvent(new p.dom.window.Event('kp-consent-change'));const count=p.requests.length;p.document.querySelector('#target').click();await tick();assert.equal(p.requests.length,count);assert.equal(p.dom.window.sessionStorage.getItem('kp_analytics'),null);
 }finally{p.dom.window.close();}
});
test('chat needs no cookie consent: it sends, renders text safely and survives consent changes',async()=>{
 const messages=[{id:'m1',author:'VISITOR',body:'<script>private</script>',createdAt:new Date().toISOString()}];
 const p=page({},async(url,options)=>({ok:true,status:options.method==='POST'?201:200,json:async()=>({messages,status:'OPEN',expiresAt:new Date(Date.now()+86400000).toISOString()})}));try{
 p.document.querySelector('#kp-chat-launcher').click();const form=p.document.querySelector('#kp-chat-panel form');assert.ok(form,'the chat opens on the first click without consent');
 assert.equal(p.dom.window.localStorage.getItem('kp_chat'),null,'no key is stored before the visitor sends a message');
 form.querySelector('textarea').value='<script>private</script>';form.dispatchEvent(new p.dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();await tick();
 assert.equal(form.querySelector('textarea').value,'');assert.equal(p.document.querySelectorAll('#kp-chat-log script').length,0);assert.match(p.document.querySelector('#kp-chat-log').textContent,/<script>private<\/script>/);
 const sent=p.requests.find(r=>r.options.method==='POST');assert.match(sent.options.headers.Authorization,/^Chat [a-f0-9]{64}$/);assert.equal(sent.body.start,true);assert.equal('consentId' in sent.body,false);
 p.dom.window.dispatchEvent(new p.dom.window.Event('kp-consent-change'));assert.ok(p.document.querySelector('#kp-chat-panel'));assert.ok(p.dom.window.localStorage.getItem('kp_chat'));
 }finally{p.dom.window.close();}
});
test('when the server cannot take messages, the chat says so and gives other ways to reach the team',async()=>{
 const p=page({},async()=>({ok:false,status:503,json:async()=>({error:'Unavailable'})}));try{
 p.document.querySelector('#kp-chat-launcher').click();await tick();await tick();
 assert.match(p.document.querySelector('#kp-chat-status').textContent,/office@konkurentpack\.com/);assert.equal(p.document.querySelector('#kp-chat-panel textarea').disabled,true);
 }finally{p.dom.window.close();}
});
test('unconfirmed initial chat retries preserve the text, capability and message id',async()=>{
 const p=page({},async()=>{throw Error('offline');});try{
 p.document.querySelector('#kp-chat-launcher').click();const form=p.document.querySelector('#kp-chat-panel form'),input=form.querySelector('textarea');input.value='Keep this text';
 for(let i=0;i<2;i++){form.dispatchEvent(new p.dom.window.Event('submit',{bubbles:true,cancelable:true}));await tick();}
 const sends=p.requests.filter(r=>r.options.method==='POST');
 assert.equal(input.value,'Keep this text');assert.equal(sends[0].options.headers.Authorization,sends[1].options.headers.Authorization);assert.equal(sends[0].body.clientId,sends[1].body.clientId);assert.equal(sends[1].body.start,true);
 }finally{p.dom.window.close();}
});
test('loading engagement before consent initializes never clears an existing chat capability',()=>{
 const dom=new JSDOM('<body></body>',{url:'https://preview.example.com/',runScripts:'outside-only',pretendToBeVisual:true});try{dom.window.localStorage.setItem('kp_chat',JSON.stringify({token:'a'.repeat(64),expiresAt:Date.now()+1000}));dom.window.eval(code);assert.ok(dom.window.localStorage.getItem('kp_chat'));}finally{dom.window.close();}
});

test('the shop steps are recorded on public pages only, never on a buyer\'s private order page',()=>{
  for(const path of ['/bg','/en','/bg/cart','/en/cart','/bg/products/kp-0201-300']) assert.equal(analyticsPath(path),true,path);
  for(const path of ['/bg/order/4ebe8c7f21804cc0a41d8caeb782c06b','/en/order/x','/bg/cart/extra','/bgx']) assert.equal(analyticsPath(path),false,path);
  const base={sessionId:'11111111-1111-4111-8111-111111111111',consentId:'22222222-2222-4222-8222-222222222222',version:3,path:'/bg/cart',locale:'bg'};
  for(const type of ['add_to_cart','checkout_start','order_placed']) assert.equal(analyticsInput({...base,type}).event.type,type);
  assert.equal(analyticsInput({...base,type:'order_total'}),null);
});
