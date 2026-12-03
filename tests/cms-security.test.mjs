import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contentInput,legalNeedsReview} from '../lib/content-input.ts';
import {productAttributes} from '../lib/product-attributes.ts';
import {parseCatalogQuery} from '../lib/catalog-query.ts';
import {boundedJson} from '../lib/request-body.ts';
import {allowedOrigin} from '../lib/request-origin.ts';
import {consentInput} from '../lib/consent-input.ts';

test('attributes preserve unspecified fields, allow explicit clearing and reject invented enum values or invalid dimensions',()=>{
 assert.equal(productAttributes({}).lengthMm,undefined);
 assert.equal(productAttributes({material:'corrugated',lengthMm:200}).lengthMm,200);
 assert.equal(productAttributes({material:null,lengthMm:''}).lengthMm,null);
 for(const input of [{material:'steel'},{flute:'X'},{colour:'green'},{lengthMm:0},{widthMm:10001},{heightMm:1.2},{lengthMm:'200'}])assert.equal(productAttributes(input),null);
 for(const query of ['material=steel','flute=X','lengthMm=0','heightMm=1.5','widthMm=10001'])assert.equal(parseCatalogQuery(new URLSearchParams(query)),null);
 const query=parseCatalogQuery(new URLSearchParams('category=diecut&material=corrugated&flute=E&colour=white&lengthMm=200&widthMm=100&heightMm=50'));
 assert.equal(query.lengthMm,200);assert.equal(query.material,'corrugated');
});
test('CMS limits editable routes and legal approval cannot be forged by an editor',()=>{
 const page={slug:'about',titleBg:'За нас',titleEn:'About',bodyBg:'<script>alert(1)</script>',bodyEn:'Text',published:false};
 assert.equal(contentInput(page).bodyBg,page.bodyBg); // Stored text is rendered escaped, not as HTML.
 for(const invalid of [{...page,slug:'../../admin'},{...page,bodyEn:''},{...page,published:'true'},{...page,titleBg:'x'.repeat(201)}])assert.equal(contentInput(invalid),null);
 assert.equal(legalNeedsReview('privacy','editor',true),true);
 assert.equal(legalNeedsReview('privacy','admin',false),true);
 assert.equal(legalNeedsReview('privacy','admin',true),false);
 assert.equal(legalNeedsReview('about','editor',false),false);
});
test('origin guard rejects foreign websites, malformed origins and cross-site browser requests',()=>{
 const req=headers=>new Request('https://shop.example/api/quotes',{headers});
 assert.equal(allowedOrigin(req({origin:'https://shop.example'})),true);
 assert.equal(allowedOrigin(req({origin:'https://evil.example'})),false);
 assert.equal(allowedOrigin(req({origin:'null'})),false);
 assert.equal(allowedOrigin(req({'sec-fetch-site':'cross-site'})),false);
 assert.equal(allowedOrigin(req({})),true);
});
test('streamed body bounds cannot be bypassed with a missing content-length',async()=>{
 const request=body=>new Request('https://shop.example',{method:'POST',body});
 assert.deepEqual(await boundedJson(request('{"ok":true}'),100),{ok:true});
 await assert.rejects(boundedJson(request('x'.repeat(101)),100),/body_too_large/);
 await assert.rejects(boundedJson(request('{'),100));
 const unicode=JSON.stringify({name:'Б'.repeat(50)});await assert.rejects(boundedJson(request(unicode),80),/body_too_large/);
});
test('consent receipts accept only a current version and explicit boolean purposes',()=>{
 const input={consentId:'43ced3f6-352a-4492-b339-4182c7dc6d43',version:3,analytics:false,marketing:false,chat:false,email:'must-not-be-saved@example.com'};
 const parsed=consentInput(input);assert.equal('email'in parsed,false);assert.equal(parsed.analytics,false);
 for(const invalid of [{...input,version:1},{...input,consentId:'bad'},{...input,analytics:'yes'},{...input,chat:undefined}])assert.equal(consentInput(invalid),null);
});
