import {newRecoveryCode,validCode,validLogin,loginName,validNewPassword} from './recovery.mjs?v=code-2-pw6';
export function isRecoveryUser(user){
 return user?.app_metadata?.r7vik_code_account===true&&user.is_anonymous!==true&&!!user.email_confirmed_at;
}
export function attachRecoveryUI(client, doc, { request,enter,passwordTicket,error:report,success }) {
 const id=k=>doc.getElementById(k);
 const fn=async (action,body)=>{
  const x=await request({action,...body});
  if(x?.error){
   const lines={invalid:'Не удалось войти или восстановить доступ. Проверь введённые данные.',not_available:'Логин недоступен или достигнут лимит. Попробуй позже.',keep_replacement:'Пароль не изменён. Сохрани оба кода: если прежний уже не подходит, используй новый.',retry_same_code:'Попробуй ещё раз с тем же показанным кодом.',guest_not_bound:'Гостевой прогресс не перенесён и остался на устройстве.'};
   throw Error(lines[x.error]||'Действие не подтверждено сервером. Сохрани показанный код и попробуй позже.');
  }
  return x;
 };
 const storeSession=async x=>{
  if(!x?.access_token||!x?.refresh_token)throw Error('Не удалось открыть сессию.');
  const {error}=await client.auth.setSession({access_token:x.access_token,refresh_token:x.refresh_token});
  if(error)throw Error('Не удалось открыть сессию.');
 };
 const controls=['r7vikRegister','r7vikReset'];
 let bundle=null,busy=false;
 const open=key=>{
  if(busy)return;
  if(bundle?.key!==key)bundle={key,code:undefined};
  for(const k of controls)id(k).hidden=k!==key;
 };
 const prepare=key=>{
  if(busy||bundle?.key!==key)return;
  bundle.code||=newRecoveryCode();
  id(key+'Code').textContent=bundle.code;
  id(key+'Generated').hidden=false;
 };

 id('r7vikResetOpen').addEventListener('click',()=>open('r7vikReset'));
 for(const key of controls){
  id(key+'Prepare').addEventListener('click',()=>prepare(key));
  id(key+'Copy').addEventListener('click',async()=>{
   try{await navigator.clipboard.writeText(bundle.code);success('Код скопирован. Храни его отдельно от пароля.');}
   catch{report('Скопируй или запиши код вручную.');}
  });
  id(key).addEventListener('submit',async e=>{
   e.preventDefault();
   const n=loginName(id(key+'Name').value),pw=id(key+'Pass').value;
   if(busy)return;
   if(!validLogin(n))return report('Логин: от 3 до 20 латинских букв, цифр или знаков _.');
   if(!validNewPassword(pw))return report(`Пароль: не менее ${PASSWORD_MIN_LENGTH} символов и не более 72 байт.`);
   if(bundle?.key!==key||!bundle.code||!id(key+'Saved').checked)return report('Сначала сохрани показанный код восстановления.');
   const old=key==='r7vikReset'?id(key+'Previous').value:undefined;
   if(key==='r7vikReset'&&!validCode(old))return report('Проверь прежний код восстановления.');
   busy=true;
   const submit=id(key+'Submit');submit.disabled=true;
   try{
    if(key==='r7vikRegister'){
     const guest_ticket=await passwordTicket?.(n);
     const x=await fn('register',{login:n,password:pw,code:bundle.code,...(guest_ticket?{guest_ticket}:{})});
     if(x?.result==='created'){
      success('Аккаунт создан. Войди со своим логином и паролем.');
      doc.getElementById('authTabLogin').click();
      success('Аккаунт создан. Войди со своим логином и паролем.');
     }else{await storeSession(x);await enter();}
    }else{
     const x=await fn('reset',{login:n,password:pw,previous:old,next:bundle.code});
     if(x?.result!=='changed')throw Error('Смена пароля не подтверждена.');
     await client.auth.signOut({scope:'local'});
     success('Пароль изменён. Старый код больше не действует. Войди с новым паролем.');
    }
    id(key).hidden=true;id(key+'Saved').checked=false;id(key+'Generated').hidden=true;id(key+'Code').textContent='';
    if(key==='r7vikReset')id(key+'Previous').value='';
    bundle=null;
   }catch(e){report(e.message);}
   finally{busy=false;submit.disabled=false;id(key+'Pass').value='';}
  });
 }
 id('r7vikPublicAccount').hidden=false;
 return {
  view(login){
   if(busy)return;
   id('r7vikResetOpen').hidden=!login;
   if(login){for(const k of controls)id(k).hidden=true;}
   else open('r7vikRegister');
  },
  async login(n,pw){await storeSession(await fn('login',{login:loginName(n),password:pw}));},
  async who(){const {data,error}=await client.rpc('r7vik_code_my_login');
   if(error||!validLogin(data))throw Error('Этот аккаунт пока не допущен к игре.');
   return data;
  }
 };
}
