/* First-party chat and minimal consent-gated aggregate analytics. Never record form contents.
   Chat needs no cookie consent: the visitor starts it, and its key is stored only once they send a message. */
(()=>{
 'use strict';if(location.pathname.startsWith('/admin'))return;
 const version=3,consent=()=>window.kpConsent,allowed=purpose=>consent()?.version===version&&consent().allows(purpose);
 const lang=()=>/^\/en(\/|$)/.test(location.pathname)?'en':/^\/bg(\/|$)/.test(location.pathname)?'bg':(new URLSearchParams(location.search).get('lang')||document.documentElement.lang)==='en'?'en':'bg';
 const texts={bg:{chat:'Чат с екипа',close:'Затвори',hello:'Напишете въпроса си. Отговорът ще се появи в този разговор, когато екипът е наличен. Работно време: понеделник–петък, 9:00–17:00.',privacy:'Не изпращайте пароли или платежни данни. Разговорът се изтрива 30 дни след последното съобщение.',policy:'Поверителност',unavailable:'Чатът временно не е достъпен. Пишете ни на office@konkurentpack.com или се обадете на 02 925 1335.',input:'Вашето съобщение',send:'Изпрати',sending:'Изпращане…',failed:'Няма потвърждение за изпращане. Текстът е запазен; опитайте отново.',closed:'Този разговор е затворен или вече не е достъпен.',newChat:'Нов разговор',visitor:'Вие',staff:'Екип',loading:'Проверяване за отговор…'},en:{chat:'Chat with our team',close:'Close',hello:'Send your question. A reply will appear in this conversation when our team is available. Hours: Monday–Friday, 09:00–17:00.',privacy:'Do not send passwords or payment details. The conversation is deleted 30 days after its last message.',policy:'Privacy',unavailable:'Chat is not available right now. Email office@konkurentpack.com or call +359 2 925 1335.',input:'Your message',send:'Send',sending:'Sending…',failed:'Sending was not confirmed. Your text is preserved; please retry.',closed:'This conversation is closed or no longer available.',newChat:'New conversation',visitor:'You',staff:'Team',loading:'Checking for a reply…'}};
 const t=key=>texts[lang()][key];
 const get=(store,key)=>{try{return JSON.parse(store.getItem(key)||'null');}catch{return null;}};
 const put=(store,key,value)=>{try{value===null?store.removeItem(key):store.setItem(key,JSON.stringify(value));}catch{}};
 let panel=null,chatOpen=false,poll=null,session=null,posting=false,pending=null,generation=0,checked=false;
 let analyticsActive=false,pageview=false,clicks=0;const analyticsControllers=new Set(),chatControllers=new Set();
 const chatKey='kp_chat';
 const launcher=document.createElement('button');launcher.type='button';launcher.id='kp-chat-launcher';launcher.textContent=t('chat');launcher.setAttribute('aria-expanded','false');document.body.append(launcher);
 function analyticsSession(){let value=get(sessionStorage,'kp_analytics');if(!value||value.until<Date.now())value={id:crypto.randomUUID()};value.until=Date.now()+30*60000;put(sessionStorage,'kp_analytics',value);return value.id;}
 function track(type,extra={}){
  if(!allowed('analytics'))return;
  const path=location.pathname;if(!(path==='/'||/^\/(bg|en)(\/(products(\/[a-z0-9][a-z0-9-]{0,119})?|pages\/(about|contact|privacy|cookies|terms|delivery)|cart))?$/.test(path)))return;
  const controller=new AbortController();analyticsControllers.add(controller);
  fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId:analyticsSession(),consentId:consent().id(),version,path,locale:lang(),type,...extra}),signal:controller.signal}).catch(()=>{}).finally(()=>analyticsControllers.delete(controller));
 }
 function close(){chatOpen=false;if(panel)panel.hidden=true;clearInterval(poll);poll=null;launcher.setAttribute('aria-expanded','false');launcher.focus();}
 function makePanel(){
  if(panel)return;
  panel=document.createElement('section');panel.id='kp-chat-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',t('chat'));panel.hidden=true;
  const head=document.createElement('div');head.className='kp-chat-head';const title=document.createElement('h2');title.textContent=t('chat');const exit=document.createElement('button');exit.type='button';exit.textContent='×';exit.setAttribute('aria-label',t('close'));exit.addEventListener('click',close);head.append(title,exit);panel.append(head);
  for(const key of ['hello','privacy']){const p=document.createElement('p');p.textContent=t(key);p.dataset.chatText=key;panel.append(p);}
  const policy=document.createElement('a');policy.className='kp-chat-policy';policy.href=`/${lang()}/pages/privacy`;policy.textContent=t('policy');panel.lastElementChild.append(' ',policy);
  const log=document.createElement('div');log.id='kp-chat-log';log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.setAttribute('aria-label',t('chat'));panel.append(log);
  const status=document.createElement('p');status.id='kp-chat-status';status.setAttribute('role','status');panel.append(status);
  const form=document.createElement('form');const label=document.createElement('label');label.textContent=t('input');const input=document.createElement('textarea');input.name='message';input.maxLength=2000;input.required=true;input.rows=3;label.append(input);const button=document.createElement('button');button.type='submit';button.textContent=t('send');form.append(label,button);form.addEventListener('submit',send);panel.append(form);
  const reset=document.createElement('button');reset.type='button';reset.className='kp-chat-reset';reset.textContent=t('newChat');reset.addEventListener('click',()=>{if(posting)return;generation++;session=null;pending=null;put(localStorage,chatKey,null);log.replaceChildren();status.textContent='';input.disabled=false;button.disabled=false;input.focus();});panel.append(reset);
  panel.addEventListener('keydown',event=>{if(event.key==='Escape')close();});document.body.append(panel);
 }
 function render(messages){if(!panel)return;const log=panel.querySelector('#kp-chat-log');const atBottom=log.scrollHeight-log.scrollTop-log.clientHeight<70;const before=log.lastElementChild?.dataset.id;log.replaceChildren();for(const message of messages){const item=document.createElement('div');item.className=message.author==='STAFF'?'kp-message staff':'kp-message';item.dataset.id=message.id;const author=document.createElement('strong');author.textContent=t(message.author==='STAFF'?'staff':'visitor');const body=document.createElement('p');body.textContent=message.body;const time=document.createElement('small');time.textContent=new Date(message.createdAt).toLocaleTimeString(lang(),{hour:'2-digit',minute:'2-digit'});item.append(author,body,time);log.append(item);}if(atBottom&&log.lastElementChild?.dataset.id!==before)log.scrollTop=log.scrollHeight;}
 async function request(url,options={}){const controller=new AbortController();chatControllers.add(controller);try{return await fetch(url,{...options,signal:controller.signal});}finally{chatControllers.delete(controller);}}
 async function refresh(){
  if(!chatOpen||!session?.confirmed||document.hidden||posting)return;const ownGeneration=generation;
  try{const response=await request('/api/chat',{headers:{Authorization:`Chat ${session.token}`},cache:'no-store'});const data=await response.json();if(ownGeneration!==generation||!panel)return;if(!response.ok){panel.querySelector('#kp-chat-status').textContent=response.status===401?t('closed'):response.status===503?t('unavailable'):t('failed');return;}render(data.messages);panel.querySelector('#kp-chat-status').textContent=data.status==='CLOSED'?t('closed'):'';panel.querySelector('textarea').disabled=data.status==='CLOSED';panel.querySelector('[type=submit]').disabled=data.status==='CLOSED';}catch{if(ownGeneration===generation&&panel)panel.querySelector('#kp-chat-status').textContent=t('failed');}
 }
 async function send(event){
  event.preventDefault();if(posting||!panel)return;const input=panel.querySelector('textarea'),body=input.value.trim();if(!body)return;
  const ownGeneration=generation,button=panel.querySelector('[type=submit]'),status=panel.querySelector('#kp-chat-status');posting=true;input.disabled=true;button.disabled=true;button.textContent=t('sending');status.textContent='';
  if(!pending||pending.body!==body)pending={body,id:crypto.randomUUID()};
  const starting=!session?.confirmed;
  if(!session){const bytes=crypto.getRandomValues(new Uint8Array(32));session={token:[...bytes].map(value=>value.toString(16).padStart(2,'0')).join(''),confirmed:false,expiresAt:Date.now()+30*86400000};put(localStorage,chatKey,session);}
  try{
   const response=await request('/api/chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Chat ${session.token}`},body:JSON.stringify({message:body,clientId:pending.id,start:starting,locale:lang()})});const data=await response.json();if(ownGeneration!==generation||!panel)return;if(!response.ok)throw Error(response.status===503?t('unavailable'):data.error||t('failed'));
   session.confirmed=true;session.expiresAt=new Date(data.expiresAt).getTime();put(localStorage,chatKey,session);input.value='';pending=null;
  }catch(error){if(ownGeneration===generation&&panel)status.textContent=error instanceof Error?error.message:t('failed');}
  finally{if(ownGeneration===generation)posting=false;if(ownGeneration===generation&&panel){input.disabled=false;button.disabled=false;button.textContent=t('send');input.focus();void refresh();}}
 }
 launcher.addEventListener('click',()=>{
  makePanel();if(chatOpen){close();return;}chatOpen=true;panel.hidden=false;launcher.setAttribute('aria-expanded','true');const stored=get(localStorage,chatKey);if(stored?.expiresAt>Date.now()&&/^[a-f0-9]{64}$/.test(stored.token))session=stored;panel.querySelector('textarea').focus();track('chat_open');void refresh();clearInterval(poll);poll=setInterval(refresh,10000);
  if(!checked&&!session){checked=true;void available();}
 });
 // Once per page: if the server cannot take messages (no database yet), say so and offer other ways to reach the team.
 async function available(){try{const response=await request('/api/chat',{cache:'no-store'});if(response.status===503&&panel){panel.querySelector('#kp-chat-status').textContent=t('unavailable');panel.querySelector('textarea').disabled=true;panel.querySelector('[type=submit]').disabled=true;}}catch{}}
 function sync(){
  if(!consent())return;
  if(allowed('analytics')){if(!analyticsActive){analyticsActive=true;pageview=false;}if(!pageview){pageview=true;track('pageview');if(new URLSearchParams(location.search).has('quote'))track('quote_open');}}
  else{analyticsActive=false;pageview=false;clicks=0;for(const controller of analyticsControllers)controller.abort();analyticsControllers.clear();put(sessionStorage,'kp_analytics',null);}
 }
 window.addEventListener('kp-consent-ready',sync);window.addEventListener('kp-consent-change',sync);window.addEventListener('kp-quote-success',()=>track('quote_sent'));
 // The shop announces its steps as 'kp-track'; they are sent only with consent, like every other event.
 window.addEventListener('kp-track',event=>{if(['add_to_cart','checkout_start','order_placed'].includes(event.detail))track(event.detail);});
 document.addEventListener('click',event=>{const target=event.target instanceof Element?event.target:null;if(!target)return;if(target.closest('[data-lang]')){launcher.textContent=t('chat');if(panel){panel.setAttribute('aria-label',t('chat'));panel.querySelector('h2').textContent=t('chat');panel.querySelector('.kp-chat-head button').setAttribute('aria-label',t('close'));panel.querySelectorAll('[data-chat-text]').forEach(p=>{p.firstChild.textContent=t(p.dataset.chatText);});const policy=panel.querySelector('.kp-chat-policy');if(policy){policy.textContent=t('policy');policy.href=`/${lang()}/pages/privacy`;}panel.querySelector('textarea').parentElement.firstChild.textContent=t('input');panel.querySelector('[type=submit]').textContent=t(posting?'sending':'send');panel.querySelector('.kp-chat-reset').textContent=t('newChat');}}if(!allowed('analytics')||target.closest('#consent-panel,#consent-launcher,#kp-chat-panel,#kp-chat-launcher')||target.closest('input,textarea'))return;if(clicks++<30)track('click',{x:Math.min(9,Math.max(0,Math.floor(event.clientX/innerWidth*10))),y:Math.min(9,Math.max(0,Math.floor(event.clientY/innerHeight*10)))});if(target.closest('[data-quote]')||target.closest('a[href*="quote="]'))track('quote_open');});
 window.addEventListener('pagehide',()=>{clearInterval(poll);for(const controller of chatControllers)controller.abort();});
 sync();
})();
