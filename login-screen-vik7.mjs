import {css,html} from './assets/account/screen.mjs';
export const cars=Object.freeze({
 'supra-7vik':Object.freeze(['Toyota GR Supra 7VIK','supra.webp']),
 'porsche-911-neon':Object.freeze(['Porsche 911 Neon Edition','porsche-neon.webp']),
 'kamaz-master':Object.freeze(['КамАЗ-Мастер','kamaz.webp'])
});
const fallback='supra-7vik', key='vik7.login-car.local-v1';
const isCar=id=>typeof id==='string'&&Object.hasOwn(cars,id);
const asset=i=>new URL('./assets/account/'+i,import.meta.url).href;
const loopback=location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
const localReview=loopback&&new URL(location.href).searchParams.get('accountReview')==='1';
function readLocal(){try{const id=localStorage.getItem(key);return isCar(id)?id:fallback;}catch{return fallback;}}
let chosen=readLocal(), hero=null, seq=0, api=null, readPending=null, ready=false;
function paint(img,id=chosen){if(!img)return;const [name,file]=cars[isCar(id)?id:fallback];img.src=asset(file);img.alt=name;}
function apply(id){if(!isCar(id))return false;chosen=id;paint(hero);return true;}
async function refresh(){
 if(!api)return false;
 if(readPending)return readPending;
 const n=seq;
 const run=Promise.resolve().then(()=>api.read()).then(id=>n===seq&&apply(id)).catch(()=>false);
 readPending=run;
 try{return await run;}finally{if(readPending===run)readPending=null;}
}
window.r7vikInstallLoginCarService=options=>{if(typeof options?.read==='function'&&typeof options?.write==='function'){api=options;void refresh();}};
window.r7vikMountLoginCarEditor=(body,isAdmin)=>{
 if(!body||!isAdmin()||(!localReview&&!api)||body.querySelector('#r7vikLoginCarEdit'))return;
 const box=document.createElement('div');box.className='vsd-box';box.id='r7vikLoginCarEdit';body.append(box);
 const head=document.createElement('div');head.style.cssText='font-weight:800;color:#38bdf8;margin-bottom:6px';head.textContent='Машина на экране входа';box.append(head);
 const img=document.createElement('img');img.width=800;img.height=284;img.style.cssText='display:block;width:100%;height:auto;max-height:105px;object-fit:contain;';box.append(img);
 const label=document.createElement('label');label.textContent='Машина из каталога';label.htmlFor='r7vikLoginCarChoice';box.append(label);
 const picker=document.createElement('select');picker.id='r7vikLoginCarChoice';picker.className='vsd-input';box.append(picker);
 for(const [id,[name]] of Object.entries(cars))picker.add(new Option(name,id));
 const controls=document.createElement('div');controls.className='vsd-row';box.append(controls);
 const save=document.createElement('button');save.type='button';save.className='vsd-btn vsd-btn-green';save.textContent='Сохранить';controls.append(save);
 const reset=document.createElement('button');reset.type='button';reset.className='vsd-btn';reset.textContent='Вернуть Supra 7VIK';controls.append(reset);
 const status=document.createElement('p');status.setAttribute('role','status');box.append(status);
 const current=()=>{picker.value=chosen;paint(img,chosen);};current();
 let busy=false, changed=false;
 if(api)void refresh().then(ok=>{if(ok&&!changed&&box.isConnected)current();});
 picker.onchange=()=>{changed=true;paint(img,picker.value);status.textContent='Предпросмотр. Нажми «Сохранить», чтобы применить.';};
 async function update(id){
  if(busy||!box.isConnected||!isAdmin()||!isCar(id))return;
  busy=save.disabled=reset.disabled=picker.disabled=true;const n=++seq;status.textContent='Сохраняем…';
  try{
   if(api){const result=await api.write(id);if(result!==id)throw Error('Сервер не подтвердил сохранение.');}
   else if(localReview){localStorage.setItem(key,id);if(readLocal()!==id)throw Error('Браузер не сохранил выбор.');}
   else return;
   if(n!==seq||!isAdmin())return;
   apply(id);changed=false;current();status.textContent=api?'Сохранено для всех игроков.':'Сохранено в тестовом браузере.';
  }catch{status.textContent='Не удалось сохранить выбор.';}finally{busy=save.disabled=reset.disabled=picker.disabled=false;}
 }
 save.onclick=()=>void update(picker.value);reset.onclick=()=>void update(fallback);
};
const host=document.getElementById('r7vikEmailScreen');
const authRoot=document.getElementById('authScreen');
let auth=null, viewMode='login', mounted=false;
function mount(){
 if(mounted||!host||!authRoot)return;
 mounted=true;host.hidden=false;authRoot.classList.add('r7vik-email-view');document.body.classList.add('r7vik-email-design');
 const d=host.attachShadow({mode:'open'});d.innerHTML='<style>'+css+'</style>'+html;
 hero=d.querySelector('#auth-hero-car');paint(hero);
 hero.onerror=()=>{if(!hero.src.endsWith('/supra.webp'))paint(hero,fallback);};
 let guestRoot=null, inSettings=false;
 const q=s=>d.querySelector(s)||guestRoot?.querySelector(s)||null;
 const find=s=>[...d.querySelectorAll(s),...(guestRoot?.querySelectorAll(s)||[])];
 const settingsMount=document.getElementById('guestEmailSettingsMount');
 const settingsHint=document.getElementById('guestEmailSettingsHint');
 if(auth?.loginOnly)for(const e of find('[data-go="register"]'))e.hidden=true;
 if(auth?.recoveryEnabled===false||(auth?.loginOnly&&auth?.recoveryEnabled!==true))for(const e of find('[data-go="recovery"]'))e.hidden=true;
 const status=q('#status'), guest=q('#guest'), p1=q('#register-pass'), p2=q('#register-pass-confirm'), hint=q('#password-match');
 const nicknameField=document.createElement('label');nicknameField.className='field';
 const nicknameLabel=document.createElement('span');nicknameLabel.textContent='Игровой ник';
 const nicknameInput=document.createElement('input');nicknameInput.type='text';nicknameInput.id='register-nickname';
 nicknameInput.name='nickname';nicknameInput.minLength=3;nicknameInput.maxLength=24;nicknameInput.pattern='[A-Za-z0-9_]{3,24}';
 nicknameInput.placeholder='Латинские буквы, цифры и _';nicknameInput.autocomplete='nickname';
 nicknameField.append(nicknameLabel,nicknameInput);
 const nickAvailability=document.createElement('p');nickAvailability.className='hint';
 nickAvailability.id='register-nickname-status';nickAvailability.setAttribute('role','status');
 nicknameInput.setAttribute('aria-describedby',nickAvailability.id);
 if(auth?.namedSignup){nicknameInput.required=true;nicknameField.append(nickAvailability);q('[data-flow="register"] .primary').before(nicknameField);}
 const registerForm=q('[data-flow="register"]'), registerMail=registerForm.querySelector('input[type="email"]');
 const nicknameGate=auth?.namedSignup===true;
 let checkedPair='',checkSequence=0,checkTimer=0;
 const pair=()=>JSON.stringify([registerMail.value.trim().toLowerCase(),nicknameInput.value.trim()]);
 function queueNickCheck(){
  clearTimeout(checkTimer);checkedPair='';const seq=++checkSequence;setForms();
  const email=registerMail.value.trim(),nick=nicknameInput.value.trim(),pendingPair=pair();
  if(!nick){nickAvailability.textContent='';return;}
  if(!nicknameInput.checkValidity()||!registerMail.checkValidity()){
   nickAvailability.textContent='Укажи почту и ник из 3–24 латинских букв, цифр или _.';return;
  }
  if(typeof auth.checkNickname!=='function'){nickAvailability.textContent='Проверка ника недоступна.';return;}
  nickAvailability.textContent='Проверяем ник…';
  checkTimer=setTimeout(async()=>{
   let outcome;
   try{outcome=await auth.checkNickname(email,nick);}catch{}
   if(seq!==checkSequence||pair()!==pendingPair)return;
   if(outcome==='available')checkedPair=pendingPair;
   nickAvailability.textContent=outcome==='available'?'Ник свободен.':outcome==='nickname_taken'?'Этот ник уже занят.':
    outcome==='nickname_invalid'?'Этот ник недоступен.':outcome==='account_not_admitted'?'Проверь почту и приглашение.':'Не удалось проверить ник. Измени его или попробуй ещё раз.';
   setForms();
  },300);
 }
 if(nicknameGate)for(const field of [registerMail,nicknameInput]){
  field.addEventListener('input',queueNickCheck);
  field.addEventListener('change',queueNickCheck);
 }
 const nickPanel=document.createElement('section');nickPanel.dataset.panel='nickname';nickPanel.hidden=true;
 const nickTitle=document.createElement('h1');nickTitle.textContent='Выбери игровой ник';nickTitle.tabIndex=-1;
 const nickForm=document.createElement('form');nickForm.className='stack';nickForm.dataset.flow='nickname';
 const nickLabel=document.createElement('label');nickLabel.className='field';nickLabel.textContent='Игровой ник для шапки и мирового чата';
 const nickEdit=nicknameInput.cloneNode();nickEdit.id='finish-nickname';nickEdit.required=true;
 const nickOk=document.createElement('button');nickOk.className='primary';nickOk.textContent='Продолжить';
 const nickCancel=document.createElement('button');nickCancel.type='button';nickCancel.textContent='Выйти';
 nickLabel.append(nickEdit);nickForm.append(nickLabel,nickOk,nickCancel);nickPanel.append(nickTitle,nickForm);
 q('[data-panel="register"]').after(nickPanel);
 let finishNickname=null;
 let action=null,email=null,issuedAt=0, viewEpoch=0;
 for(const field of find('input.code')){
  const digits=auth?.otpDigits??6;
  field.maxLength=digits;field.pattern='[0-9]{'+digits+'}';field.placeholder='0'.repeat(digits);
 }
 const announce=msg=>{status.textContent=msg;status.hidden=!msg;};
 const registerPanel=q('[data-panel="register"]'), verifyPanel=q('[data-panel="verify"]');
 const movable=[registerPanel,verifyPanel,status].map(el=>{
  const anchor=document.createComment('auth attachment');el.before(anchor);return {el,anchor};
 });
 window.r7vikGuestEmailSettings=show=>{
  if(!settingsMount||!settingsHint)return;
  if(!show){
   if(inSettings){for(const {el,anchor} of movable)anchor.after(el);inSettings=false;}
   return;
  }
  if(!auth?.guestRegistration){settingsHint.hidden=false;settingsHint.textContent='Для регистрации по почте открой действующую ссылку закрытого теста.';return;}
  if(inSettings)return;
  if(!guestRoot){
   guestRoot=settingsMount.attachShadow({mode:'open'});
   const style=document.createElement('style');style.textContent=css+
    ':host{font-size:14px} h1{font-size:20px;margin-block:0 10px} [data-panel][hidden],#status[hidden]{display:none!important}';
   guestRoot.append(style);
  }
  settingsHint.hidden=true;
  for(const {el} of movable)guestRoot.append(el);
  inSettings=true;
  if(viewMode!=='verify')switchView('register');
 };
 window.r7vikEmailReportError=announce;
 const match=()=>{
  const text=p2.value,ok=!!text&&text===p1.value;hint.hidden=!text;
  hint.dataset.state=ok?'ok':'error';hint.textContent=text?(ok?'Пароли совпадают':'Пароли не совпадают'):'';
  if(text&&!ok)p2.setAttribute('aria-invalid','true');else p2.removeAttribute('aria-invalid');return ok;
 };
 for(const x of [p1,p2])x.oninput=match;
 const setForms=()=>{q('.availability').hidden=!!auth;
 for(const b of find('form .primary,#resend-code'))b.disabled=!auth||!!action||
  (nicknameGate&&b.closest('form')===registerForm&&checkedPair!==pair());};
 const switchView=(v,clear=true)=>{
  if(inSettings&&!['register','verify'].includes(v))return;
  if(clear){announce('');viewEpoch++;}
  viewMode=v;for(const p of find('[data-panel]'))p.hidden=p.dataset.panel!==v;
  for(const b of find('.tabs button'))b.setAttribute('aria-current',String(b.dataset.go===(v==='verify'?'register':v==='recovery'||v==='reset'?'login':v)));
  guest.hidden=!['login','register'].includes(v);q('.tabs').hidden=v==='nickname';setForms();q('[data-panel="'+v+'"] h1')?.focus({preventScroll:true});
 };
 window.r7vikEmailAuthTab=mode=>switchView(mode==='register'&&!auth?.loginOnly?'register':'login');
 window.r7vikAskEmailNickname=(value,message)=>new Promise(resolve=>{
  window.r7vikEndEmailEntry?.();
  finishNickname=resolve;nickEdit.value=value||'';switchView('nickname');announce(message||'');nickEdit.focus();
 });
 const leaveNickname=value=>{const done=finishNickname;finishNickname=null;if(done)done(value);};
 nickCancel.onclick=()=>{switchView('login');leaveNickname(null);};
 if(typeof auth?.pendingRegistrationEmail==='string' && auth.pendingRegistrationEmail){
  email=auth.pendingRegistrationEmail;issuedAt=Date.now();switchView('verify',false);
  announce('Введи полный код из уже полученного письма.');
 }
 find('[data-go]').forEach(b=>b.onclick=()=>{if(action)return;switchView(b.dataset.go);});
 find('.eye').forEach(b=>{b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.7"/></svg>';
 b.onclick=()=>{const i=b.previousElementSibling,show=i.type==='password';i.type=show?'text':'password';b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',(show?'Скрыть ':'Показать ')+(i===p2?'повторный пароль':'пароль'));};});
 async function run(fn){
  if(!auth||action)return;
  const epoch=viewEpoch;action=Symbol();setForms();announce('');
  try{await fn(()=>epoch===viewEpoch);}
  catch(e){if(epoch===viewEpoch){if(['nickname_taken','nickname_invalid'].includes(e?.code)){checkedPair='';nickAvailability.textContent='Выбери другой ник.';}const message={
   nickname_taken:'Этот ник уже занят. Выбери другой.',nickname_invalid:'Выбери другой ник: 3–24 латинские буквы, цифры или _.',invalid_credentials:'Неверная почта или пароль.',email_not_confirmed:'Сначала подтверди почту.',otp_expired:'Код неверный или уже истёк.',account_not_admitted:'Для этого почтового аккаунта закрытый тест недоступен.',over_email_send_rate_limit:'Слишком много запросов. Попробуй немного позже.',guest_transfer_pending:'Гостевой прогресс пока сохранён на устройстве. Сервер не подтвердил перенос.'
  }[e?.code];announce(typeof message==='string'?message:'Сервер не подтвердил действие. Попробуй ещё раз.');}}
  finally{action=null;setForms();}
 }
 for(const f of find('form'))f.onsubmit=e=>{
  e.preventDefault();if(!auth||action||!f.reportValidity())return;
  if(f.dataset.flow==='nickname'){leaveNickname(nickEdit.value.trim());return;}
  const inputs=[...f.querySelectorAll('input')],v=inputs[0].value.trim(),pass=inputs[1]?.value,kind=f.dataset.flow;
  if(kind==='register'&&nicknameGate&&checkedPair!==pair())return;
  if(kind==='register'&&!match()){p2.focus();return;}
  void run(async current=>{
   if(kind==='login'){await auth.login(v,pass);if(current())inputs[1].value='';}
   if(kind==='register'){
    await auth.register(v,pass,nicknameInput.value.trim());if(!current())return;email=v;issuedAt=Date.now();p1.value=p2.value='';match();switchView('verify',false);
   }
   if(kind==='verify'&&email){await auth.verify(email,v);if(current())inputs[0].value='';}
   if(kind==='recovery'){
    await auth.recover(v);if(!current())return;email=v;switchView('reset',false);announce('Если почта привязана к аккаунту, на неё придёт код.');
   }
   if(kind==='reset'&&email){await auth.reset(email,v,pass);if(!current())return;for(const i of inputs)i.value='';switchView('login',false);announce('Пароль изменён. Войди с новым паролем.');}
  });
 };
 q('#resend-code').onclick=()=>{
  if(!email||!auth||action)return;
  if(Date.now()-issuedAt<60000){announce('Повторный код можно запросить через минуту.');return;}
  void run(async current=>{await auth.resend(email);if(current()){issuedAt=Date.now();announce('Запросили новый код. Проверь почту.');}});
 };
 q('#guest-button').onclick=()=>{if(!action)void window.quickGuestPlay?.();};
 setForms();void refresh();addEventListener('online',()=>void refresh());
}
window.r7vikInstallEmailLogin=controller=>{
 if(!['login','register','verify','recover','reset','resend'].every(k=>typeof controller?.[k]==='function'))return false;
 auth=controller;mount();
 if(document.getElementById('settingsModal')?.classList.contains('active'))
  window.r7vikGuestEmailSettings?.(!document.getElementById('guestEmailSettingsBox')?.hidden);
 return true;
};
if(localReview)mount();
