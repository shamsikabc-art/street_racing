// Release candidate: same form API, no UI, auth storage or game-save changes.
const fail=code=>Object.assign(new Error(code),{code});
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const mail=value=>{
 const e=typeof value==='string'?value.trim().toLowerCase():'';
 if(e.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))throw fail('invalid_credentials');
 return e;
};
const nick=value=>{
 const n=typeof value==='string'?value.trim():'';
 if(!/^[A-Za-z0-9_]{3,24}$/.test(n)||/^(admin|racer_)/i.test(n)||
 /^(support|moderator|vikimanager|viki_manager)$/i.test(n))throw fail('nickname_invalid');
 return n;
};
const password=(p,fresh)=>{if(typeof p!=='string'||p.length<(fresh?6:1)||p.length>128)throw fail('invalid_credentials');return p;};
const data=async p=>{const r=await p;if(r?.error)throw r.error;if(!r?.data)throw fail('request_failed');return r.data;};

export function makeNativeEmailRegistration({account,issue,claim,enter,old,storage,guest=null,storageKey='vik7-native-signup-v1',now=Date.now}) {
 if(!account||!storage||!old||[issue,claim,enter,old.login,old.recover,old.reset].some(f=>typeof f!=='function'))
  throw new TypeError('Expected guarded registration bridge');
 if(guest&&[guest.prepare,guest.transfer].some(f=>typeof f!=='function'))throw new TypeError('Incomplete guest bridge');
 let busy=false;
 const run=async f=>{if(busy)throw fail('request_in_progress');busy=true;try{return await f();}finally{busy=false;}};
 const write=p=>storage.setItem(storageKey,JSON.stringify(p));
 const clear=()=>storage.removeItem(storageKey);
 const pending=()=>{
  try{
   const p=JSON.parse(storage.getItem(storageKey));
   if(!p||!uuid.test(p.intent)||p.until<=now()||!['sending','sent','confirmed'].includes(p.phase))return null;
   return {...p,email:mail(p.email),nickname:nick(p.nickname)};
  }catch{return null;}
 };
 const requirePending=email=>{const p=pending();if(!p||p.email!==email)throw fail('otp_expired');return p;};
 const finish=async(p,session)=>{
  try{
   const {user}=await data(account.getUser());
   if(!uuid.test(user?.id)||user.id!==session?.user?.id||user.is_anonymous!==false||!user.email_confirmed_at||
    typeof user.email!=='string'||user.email.toLowerCase()!==p.email||!user.identities?.some(i=>i.provider==='email'))
    throw fail('email_not_confirmed');
   // Keep the intent if the request times out after the one-time Auth code
   // has been consumed. The existing sign-in form can retry the same claim.
   write({...p,phase:'confirmed'});
   const reply=await claim(p.intent);
   if(reply?.result!=='claimed'||reply.nickname!==p.nickname)throw fail(reply?.result||'account_not_admitted');
   if(p.guest===true){
    if(!guest||!uuid.test(reply.guestTicket))throw fail('guest_transfer_pending');
    // Keep the original local save and retry if proof was not accepted.
    const moved=await guest.transfer(user,reply.guestTicket);
    if(moved!==true)throw fail('guest_transfer_pending');
   }else if(reply.guestTicket!==undefined)throw fail('guest_transfer_pending');
   await enter(user,'signup',reply.nickname,p.guest===true);
   if(p.guest===true)guest.finish?.(user);
   clear();
  }catch(e){try{await account.signOut({scope:'local'});}catch{}throw e;}
 };
 return Object.freeze({
  otpDigits:6,
  get pendingRegistrationEmail(){return pending()?.email??null;},
  ownsGuestAttempt:e=>{const p=pending();return p?.guest===true&&typeof e==='string'&&p.email===e.trim().toLowerCase();},

  register:(e,p,n,asGuest=false)=>run(async()=>{
   const email=mail(e), secret=password(p,true), nickname=nick(n);
   const item=pending();
   if(item?.email===email)throw fail('request_in_progress');
   const reply=await issue({email,nickname});
   if(reply?.result!=='ready'||!uuid.test(reply.intent))throw fail(reply?.result||'account_not_admitted');
   if(asGuest&&(!guest||await guest.prepare(email,reply.intent)!==true))throw fail('guest_transfer_pending');
   const attempt={email,nickname,intent:reply.intent,phase:'sending',guest:asGuest===true,until:now()+(asGuest?28:55)*60*1000};
   write(attempt);
   const auth=await data(account.signUp({email,password:secret}));
   if(auth.session){clear();await account.signOut({scope:'local'});throw fail('email_confirmation_required');}
   write({...attempt,phase:'sent'});
  }),
  resend:e=>run(async()=>{
   const email=mail(e),p=requirePending(email);
   if(p.phase==='confirmed')throw fail('otp_expired');
   await data(account.resend({type:'signup',email}));
   write({...p,phase:'sent'});
  }),
  verify:(e,v)=>run(async()=>{
   const email=mail(e),p=requirePending(email),token=typeof v==='string'?v.trim():'';
   if(!/^[0-9]{6}$/.test(token)||p.phase==='confirmed')throw fail('otp_expired');
   const {session}=await data(account.verifyOtp({type:'email',email,token}));
   await finish(p,session);
  }),
  login:(e,p)=>run(async()=>{
   const email=mail(e),secret=password(p,false), saved=pending();
   if(saved?.email!==email)return old.login(email,secret);
   const {session}=await data(account.signInWithPassword({email,password:secret}));
   await finish(saved,session);
  }),
  recover:e=>run(()=>old.recover(e)),
  reset:(...args)=>run(()=>old.reset(...args))
 });
}
