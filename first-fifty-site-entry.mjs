import {makeFirstFiftyForm} from './registration-form-bridge.mjs';

export const mainSite='https://shamsikabc-art.github.io/street_racing/';
export const tatNet='https://271d10880c76439db7da2417e40cf53b.supa.tatnet.cloud';
const routes=new Set(['/signup/check','/signup/send','/signup/finish']);
const outcomes=new Set(['available','ready','admitted','closed','full','nickname_taken',
 'nickname_invalid','email_invalid','invalid_request','confirmation_required',
 'otp_expired','account_unavailable','rate_limited','request_failed']);
const exactGateway='https://d5dthjuekshd7a1i74bl.ql6wied2.apigw.yandexcloud.net';
function origin(value){
 const u=new URL(value);
 if(u.origin!==exactGateway||u.username||u.password||u.pathname!=='/'||u.search||u.hash)
  throw Error('registration_gateway_not_configured');
 return exactGateway;
}
export function firstFiftyConfig(value,href){
 try{
  if(new URL('./',href).href!==mainSite||value?.publicFirstFifty!==true||
     value.url!==tatNet||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(value.key??'')||
     value.releaseProtocol!=='7vik-r1'||value.emailRegistrationProtocol!=='7vik-first-fifty-r1')return null;
  return {gateway:origin(value.registrationGateway)};
 }catch{return null;}
}
export function makeSiteRegistrationTransport(gateway,fetcher=globalThis.fetch){
 const server=origin(gateway),fail=()=>({result:'request_failed'});
 return async(path,body,accessToken)=>{
  if(!routes.has(path)||!body||typeof body!=='object'||Array.isArray(body))return fail();
  if(path==='/signup/finish'?(typeof accessToken!=='string'||accessToken.length>4096||!/^[A-Za-z0-9_.-]+$/.test(accessToken)):(accessToken!==undefined))return fail();
  try{
   const json=JSON.stringify(body);
   if(new TextEncoder().encode(json).length>1536)return fail();
   const headers={'Content-Type':'application/json'};
   if(path==='/signup/finish')headers.Authorization='Bearer '+accessToken;
   const response=await fetcher(server+path,{method:'POST',headers,body:json,
    credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    signal:AbortSignal.timeout(23000)});
   if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))return fail();
   const x=await response.json();
   if(!outcomes.has(x?.result)||response.ok!==['available','ready','admitted'].includes(x.result))return fail();
   if((x.result==='available'&&path!=='/signup/check')||(x.result==='ready'&&path!=='/signup/send')||
      (x.result==='admitted'&&path!=='/signup/finish'))return fail();
   if(x.result==='ready')return {result:x.result,intent:x.intent};
   if(x.result==='admitted')return {result:x.result,seat:x.seat,nickname:x.nickname};
   return {result:x.result};
  }catch{return fail();}
 };
}
export function installFirstFiftySite({config,ready,client,verify,enter,window,fetcher}){
 if(ready!==true||!config||typeof verify!=='function'||typeof enter!=='function'||
    typeof window?.r7vikInstallEmailLogin!=='function')return false;
 let verified=null;
 return makeFirstFiftyForm({
  enabled:true,client,storage:window.sessionStorage,
  install:controller=>{if(window.r7vikInstallEmailLogin(controller)!==true)throw Error('registration_form_unavailable');},
  request:makeSiteRegistrationTransport(config.gateway,fetcher),
  verifyAllowed:async()=>{try{verified=await verify();return !!verified;}catch{verified=null;return false;}},
  enter:async ({flow,nickname})=>{
   const user=verified;verified=null;
   if(!user?.id)throw Error('account_not_admitted');
   await enter(user,flow,nickname,false);
  }
 });
}
