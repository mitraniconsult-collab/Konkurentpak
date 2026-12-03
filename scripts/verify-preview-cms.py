import urllib.request,urllib.error,urllib.parse,json,concurrent.futures,ssl
# Read-only checks plus six invalid enquiries to verify rate limiting; no customer records are created.
base='https://konkurentpak-git-feat-admin-catalog-panel-mitraniconsult.vercel.app'
results=[]
def fetch(path,method='GET',body=None,headers=None):
 request=urllib.request.Request(base+path,data=json.dumps(body).encode() if body is not None else None,method=method,headers={'Content-Type':'application/json',**(headers or {})})
 try:
  r=urllib.request.urlopen(request,timeout=30);return r.status,r.read().decode(),{k.lower():v for k,v in r.headers.items()}
 except urllib.error.HTTPError as e:return e.code,e.read().decode(),{k.lower():v for k,v in e.headers.items()}
for path,total in [('/api/products?material=corrugated',4),('/api/products?material=paper',0),('/api/products?lengthMm=200',0)]:
 status,body,_=fetch(path);assert status==200 and json.loads(body)['total']==total;results.append({'path':path,'status':status,'total':total})
for query in ['material=steel','flute=X','widthMm=0','heightMm=1.5']:
 status,_,_=fetch('/api/products?'+query);assert status==400;results.append({'query':query,'status':status})
def page_check(item):
 locale,slug=item;status,body,headers=fetch('/'+locale+'/pages/'+slug);assert status==200
 if slug in ['privacy','cookies','terms','delivery']:assert 'Preview draft' in body or 'Проект за преглед' in body
 assert "frame-ancestors 'none'" in headers.get('content-security-policy','')
 return {'page':locale+'/'+slug,'status':status}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:results+=list(pool.map(page_check,[(l,s) for l in ['bg','en'] for s in ['about','contact','privacy','cookies','terms','delivery']]))
for path,method,body in [('/api/admin/pages','GET',None),('/api/admin/pages','PUT',{}),('/api/admin/audit','GET',None),('/api/admin/privacy','POST',{'email':'qa@example.com','action':'export'})]:
 status,_,_=fetch(path,method,body);assert status==401;results.append({'path':path,'method':method,'status':status})
status,_,_=fetch('/api/quotes','POST',{},headers={'Origin':'https://unrelated.example'});assert status==403;results.append({'foreign_origin':status})
status,_,_=fetch('/api/consent','POST',{});assert status==400;results.append({'invalid_consent':status})
status,body,headers=fetch('/');assert status==200;assert "'sha256-" in headers.get('content-security-policy','');assert 'fonts.googleapis.com' not in body;results.append({'homepage_csp':'hashes','external_fonts':False})
# Test rejection limits using invalid enquiries, creating no customer records.
limits=[]
for i in range(6):
 status,_,headers=fetch('/api/quotes','POST',{},headers={'Origin':base});limits.append(status)
assert limits[-1]==429 and 'retry-after' in headers
results.append({'quote_rate_limit':limits,'retry_after':headers['retry-after']})
json.dump(results,open('/tmp/konkurent-live-verification.json','w'),ensure_ascii=False,indent=2)
print(json.dumps({'checks':len(results),'rate_limit':limits,'status':'passed'}))
