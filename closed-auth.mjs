import {isRecoveryUser} from './recovery-ui.mjs?v=code-1';
import {googleLogin,isVerifiedGoogleUser} from './google-auth.mjs';
import {closedPasswordLogin,isClosedPasswordUser} from './password-login.mjs';

export const liveAuthOptions=Object.freeze({flowType:'pkce',detectSessionInUrl:true});
export const googleMarker='7vik-game-google-return';
const uuid=/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

export function accountKeys(user,{direct=false,password=false}={}){
 if(!uuid.test(user?.id??''))return null;
 const method=isClosedPasswordUser(user)?'password':!direct&&isVerifiedGoogleUser(user)?'google':!direct&&password&&isRecoveryUser(user)?'verified-password':null;
 if(!method)return null;
 const id=user.id.toLowerCase();
 return {method,online:'online_'+id,legacy:(method==='google'?'google:':'player:')+id};
}

export async function assertAdmission(client,user,policy,passwordFlow){
 const account=accountKeys(user,policy);
 if(!account)throw Error('Этот аккаунт пока не допущен к закрытому тесту.');
 if(account.method==='verified-password'){
  const login=await passwordFlow?.who();
  if(!login)throw Error('Аккаунт не найден.');
  return {...account,login};
 }
 if(account.method==='password'){
  const {data,error}=await client.rpc('r7vik_arena_weekly_board');
  if(error||data?.result!=='ready')throw Error('Этот аккаунт пока не допущен к закрытому тесту.');
 }
 return account;
}

function readMarker(storage,key){
 try{return JSON.parse(storage.getItem(key))?.key??null;}catch{return null;}
}

export function wantsResume(account,localStorage,{googleReturn=false}={}){
 if(!account)return false;
 return (account.method==='google'&&googleReturn)||
  readMarker(localStorage,'7vik_online_preview_local_session')===account.online||
  readMarker(localStorage,'7vik_session_v12')===account.legacy;
}

export function useClosedAuth(client,api,policy,passwordFlow){
 const {register:_register,login:_login,exchange:_exchange,...safe}=api;
 return Object.freeze({...safe,
  login:(name,password)=>passwordFlow?passwordFlow.login(name,password):closedPasswordLogin(client,name,password),
  verifyAdmission:user=>assertAdmission(client,user,policy,passwordFlow)
 });
}

export function bindGoogle(client,button,{location,sessionStorage,logoutPending,onError}){
 const signIn=googleLogin(client,new URL('./',location.href).href);
 button.hidden=false;
 button.addEventListener('click',async()=>{
  if(button.disabled)return;
  button.disabled=true;
  try{
   if(logoutPending())await logoutPending();
   try{sessionStorage.setItem(googleMarker,'1');}catch{}
   await signIn();
  }catch(error){
   try{sessionStorage.removeItem(googleMarker);}catch{}
   onError(error.message);
  }finally{button.disabled=false;}
 });
}

export function googleReturnState(location,sessionStorage){
 const url=new URL(location.href);
 let marked=false;
 try{marked=sessionStorage.getItem(googleMarker)==='1';}catch{}
 return {attempted:marked||url.searchParams.has('code')||url.searchParams.has('error')||url.searchParams.has('error_description'),
  failed:url.searchParams.has('error')||url.searchParams.has('error_description')};
}
