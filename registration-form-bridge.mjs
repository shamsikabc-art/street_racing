// Candidate for the original 7VIK email screen. Never enabled solely by a browser flag.
const id=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const nick=/^[A-Za-z0-9_]{3,24}$/;
const mail=v=>String(v||'').trim().toLowerCase();
export function makeFirstFiftyForm({client,request,verifyAllowed,install,enter,storage,now=Date.now,enabled=false}){
 if(enabled!==true)return false;
 if(!client?.auth||!storage||[request,verifyAllowed,install,enter].some(x=>typeof x!=='function'))throw TypeError();
 const key='7vik-first-fifty-otp-seat-v1';
 const fail=code=>Object.assign(Error(code),{code});
 const pending=()=>{
  try{
   const p=JSON.parse(storage.getItem(key));if(!p||p.expires<=now()||!id.test(p.intent)||mail(p.email)!==p.email||!p.email)return null;
   return p;
  }catch{return null;}
 };
 const clear=()=>storage.removeItem(key);
 let busy=false;
 const action=async fn=>{if(busy)throw fail('request_in_progress');busy=true;try{return await fn();}finally{busy=false;}};
 const error=code=>{throw fail(code);};
 const authData=async call=>{const {data,error}=await call;if(error||!data)throw fail(error?.code||'invalid_credentials');return data;};
 const leave=async()=>{try{await client.auth.signOut({scope:'local'});}catch{}};
 async function open(session,email){
  try{
   const p=pending();
   let admission=null;
   if(p?.email===email){
    const r=await request('/signup/finish',{intent:p.intent},session.access_token);
    if(r?.result!=='admitted'){if(['full','closed','nickname_taken','otp_expired','account_unavailable'].includes(r?.result))clear();error(r?.result||'request_failed');}
    if(!Number.isInteger(r.seat)||r.seat<1||r.seat>50||typeof r.nickname!=='string'||!nick.test(r.nickname))
     error('request_failed');
    admission={seat:r.seat,nickname:r.nickname};
   }
   if(await verifyAllowed()!==true)error('account_not_admitted');
   await enter(admission?{flow:'signup',...admission}:{flow:'login'});
   if(admission)clear();
  }catch(e){await leave();throw e;}
 }
 const unsupported=async()=>error('account_not_admitted');
 install({
  otpDigits:6,namedSignup:true,recoveryEnabled:false,guestRegistration:false,
  pendingRegistrationEmail:pending()?.email??null,
  checkNickname:async(email,nickname)=> (await request('/signup/check',{email:mail(email),nickname})).result,
  register:(email,password,nickname)=>action(async()=>{
   const e=mail(email);
   const out=await request('/signup/send',{email:e,password,nickname});
   if(out?.result!=='ready'||!id.test(out.intent))error(out?.result||'request_failed');
   storage.setItem(key,JSON.stringify({email:e,intent:out.intent,expires:now()+15*60*1000}));
  }),
  verify:(email,otp)=>action(async()=>{
   const e=mail(email), token=String(otp||'').trim();
   if(pending()?.email!==e||!/^\d{6}$/.test(token))error('otp_expired');
   const {session}=await authData(client.auth.verifyOtp({type:'email',email:e,token}));
   if(!session?.access_token)error('email_not_confirmed');
   await open(session,e);
  }),
  login:(email,password)=>action(async()=>{
   const e=mail(email);
   const {session}=await authData(client.auth.signInWithPassword({email:e,password}));
   if(!session?.access_token)error('invalid_credentials');
   await open(session,e);
  }),
  // Do not use uncontrolled provider resend. A durable, rate-limited reissue route is still required.
  resend:async()=>error('repeat_registration'), recover:unsupported, reset:unsupported
 });
 return true;
}
