import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const script=readFileSync(new URL('../public/consent.js',import.meta.url),'utf8');
function page(stored){
 const requests=[];const dom=new JSDOM('<body><button data-cookie-settings>Preferences</button></body>',{url:'https://preview.example.com/bg/products',runScripts:'outside-only'});
 if(stored)dom.window.localStorage.setItem('kp_consent',JSON.stringify(stored));
 dom.window.fetch=async(url,options)=>{requests.push({url,body:JSON.parse(options.body)});return{ok:true,json:async()=>({reference:'receipt'})};};dom.window.eval(script);return{dom,document:dom.window.document,requests};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('no initial optional scripts, reject and withdrawal are one action and shared across pages',async()=>{
 const p=page();try{
 assert.equal(p.document.querySelectorAll('script').length,0);
 assert.equal(p.document.querySelector('#consent-panel').hidden,false);
 const buttons=[...p.document.querySelectorAll('#consent-panel button')];buttons[0].click();await tick();
 assert.equal(p.dom.window.kpConsent.allows('analytics'),true);assert.equal(p.requests.length,1);
 p.document.querySelector('[data-cookie-settings]').click();buttons[1].click();await tick();
 assert.equal(p.dom.window.kpConsent.allows('analytics'),false);assert.equal(p.dom.window.kpConsent.allows('chat'),false);
 assert.equal(p.requests.length,2);assert.equal(p.requests[1].body.consentId,p.requests[0].body.consentId);
 assert.equal(p.requests[1].body.marketing,false);assert.equal(p.document.querySelector('#consent-panel').hidden,true);
 }finally{p.dom.window.close();}
});
test('chat is not a cookie purpose: the banner offers analytics and marketing only and records chat as false',async()=>{
 const p=page();try{
 assert.deepEqual([...p.document.querySelectorAll('#consent-panel input')].map(i=>i.name),['necessary','analytics','marketing']);
 [...p.document.querySelectorAll('#consent-panel button')][0].click();await tick();assert.equal(p.requests[0].body.chat,false);assert.equal(p.requests[0].body.analytics,true);
 }finally{p.dom.window.close();}
});
test('old or expired choices cannot enable optional purposes',()=>{
 for(const stored of [{v:1,analytics:true,expiresAt:Date.now()+1000},{v:3,analytics:true,expiresAt:Date.now()-1}]){const p=page(stored);try{assert.equal(p.dom.window.kpConsent.allows('analytics'),false);assert.equal(p.document.querySelector('#consent-panel').hidden,false);}finally{p.dom.window.close();}}
});
test('homepage language buttons update consent text without losing the choice',async()=>{
 const p=page();try{const button=p.document.createElement('button');button.dataset.lang='en';p.document.body.append(button);button.click();assert.equal(p.document.querySelector('#consent-panel h2').textContent,'Cookie preferences');assert.equal(p.document.querySelector('#consent-panel a').getAttribute('href'),'/en/pages/cookies');}finally{p.dom.window.close();}
});
