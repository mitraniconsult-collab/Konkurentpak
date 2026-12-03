/* One consent mechanism for the homepage, catalogue and content pages. No trackers are loaded here. */
(()=>{
 'use strict';if(location.pathname.startsWith('/admin'))return;
 const storageGet=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 const selected=new URLSearchParams(location.search).get('lang');
 let en=location.pathname.startsWith('/en/')?true:location.pathname.startsWith('/bg/')?false:selected?selected==='en':storageGet('kp_lang')==='"en"';
 const texts={en:{title:'Cookie preferences',body:'Necessary storage keeps your language and preferences. Optional analytics, marketing and chat are currently inactive. You can change or withdraw your choice at any time.',necessary:'Necessary (always on)',analytics:'Analytics',marketing:'Marketing',chat:'Live chat',all:'Accept all',reject:'Necessary only / withdraw',save:'Save preferences',open:'Cookie settings',policy:'Cookie policy',pending:'Preferences apply on this device. The receipt could not be saved; we will retry on your next visit.'},bg:{title:'Настройки за бисквитки',body:'Необходимото съхранение пази езика и избора ви. Анализът, маркетингът и чатът в момента не са активни. Можете да промените или оттеглите избора по всяко време.',necessary:'Необходими (винаги активни)',analytics:'Анализ на посещенията',marketing:'Маркетинг',chat:'Чат',all:'Приеми всички',reject:'Само необходими / оттегли',save:'Запази избора',open:'Настройки за бисквитки',policy:'Политика за бисквитки',pending:'Изборът важи на това устройство. Записът на потвърждението е неуспешен; ще опитаме отново при следващо посещение.'}};
 let text=texts[en?'en':'bg'];
 const key='kp_consent',version=2;let current=null;
 try{const value=JSON.parse(storageGet(key)||'null');if(value?.v===version&&value.expiresAt>Date.now())current=value;}catch{}
 const box=document.createElement('section');box.id='consent-panel';box.setAttribute('aria-label',text.title);box.setAttribute('role','region');
 const heading=document.createElement('h2');heading.textContent=text.title;box.append(heading);const body=document.createElement('p');body.textContent=text.body;box.append(body);
 const inputs={};
 for(const name of ['necessary','analytics','marketing','chat']){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=name==='necessary'||!!current?.[name];input.disabled=name==='necessary';input.name=name;label.append(input,document.createTextNode(' '+text[name]));box.append(label);inputs[name]=input;
 }
 const controls=document.createElement('div');controls.className='consent-controls';box.append(controls);const status=document.createElement('p');status.setAttribute('role','status');box.append(status);
 async function receipt(value){try{const response=await fetch('/api/consent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consentId:value.id,version,analytics:value.analytics,marketing:value.marketing,chat:value.chat})});if(!response.ok||!(await response.json()).reference)throw Error();if(current===value){current.recorded=true;localStorage.setItem(key,JSON.stringify(current));}}catch{status.textContent=text.pending;}}
 async function save(analytics,marketing,chat){const id=current?.id||crypto.randomUUID();current={id,v:version,analytics,marketing,chat,at:new Date().toISOString(),expiresAt:Date.now()+180*86400000,recorded:false};try{localStorage.setItem(key,JSON.stringify(current));}catch{}box.hidden=true;window.dispatchEvent(new CustomEvent('kp-consent-change',{detail:{analytics,marketing,chat}}));await receipt(current);}
 for(const [label,action]of [[text.all,()=>save(true,true,true)],[text.reject,()=>save(false,false,false)],[text.save,()=>save(inputs.analytics.checked,inputs.marketing.checked,inputs.chat.checked)]]){const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',action);controls.append(button);}
 const policy=document.createElement('a');policy.href=`/${en?'en':'bg'}/pages/cookies`;policy.textContent=text.policy;box.append(policy);box.hidden=!!current;document.body.append(box);
 function open(){for(const name of ['analytics','marketing','chat'])inputs[name].checked=!!current?.[name];box.hidden=false;heading.tabIndex=-1;heading.focus();}
 document.addEventListener('click',event=>{const language=event.target.closest('[data-lang]');if(language){en=language.dataset.lang==='en';text=texts[en?'en':'bg'];heading.textContent=text.title;body.textContent=text.body;box.setAttribute('aria-label',text.title);for(const name of ['necessary','analytics','marketing','chat'])inputs[name].parentElement.lastChild.textContent=' '+text[name];[...controls.children].forEach((button,index)=>button.textContent=[text.all,text.reject,text.save][index]);policy.textContent=text.policy;policy.href=`/${en?'en':'bg'}/pages/cookies`;launcher.textContent=text.open;}if(event.target.closest('[data-cookie-settings],#cookieLink')){event.preventDefault();open();}});
 const launcher=document.createElement('button');launcher.type='button';launcher.id='consent-launcher';launcher.textContent=text.open;launcher.addEventListener('click',open);document.body.append(launcher);
 window.kpConsent={open,allows:name=>!!current?.[name]&&current?.v===version&&current.expiresAt>Date.now()};
 if(current&&!current.recorded)void receipt(current);
})();
